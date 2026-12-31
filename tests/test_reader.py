"""Run with python -B -m unittest discover -s tests -v."""
import http.client
import json
import os
import tempfile
import threading
import unittest
from collections import Counter
from pathlib import Path

from reader import api, game_root, icon_path, DEFAULT, Server, existing_reader
from vic3 import dds
from vic3.dlc import references
from vic3.compare import Model, combine
from vic3.ideologies import guide, theme_for
from vic3.index import Index, Changed, definitions
from vic3.library import Library
from vic3.names import NameEdits
from vic3.script import parse, substitute
from vic3.spectra import build_axes, relative


class ScriptTests(unittest.TestCase):
    def test_order_locations_and_quoted_content(self):
        source = '# ignored }\nroot={\n c:ZZZ ?= { name="} # {" x=one x=two }\n n>=2\n color=hsv{ .4 .5 .6 }\n}'
        root = parse(source)[0]
        self.assertEqual(root.last, 6)
        scope = root.child("c:ZZZ")
        self.assertEqual((scope.line, scope.op), (3, "?="))
        self.assertEqual(scope.get("name"), "} # {")
        self.assertEqual([x.value for x in scope.children if x.key == "x"], ["one", "two"])
        self.assertEqual(root.child("n").op, ">=")
        self.assertEqual(root.items("color"), [".4", ".5", ".6"])
        self.assertEqual(parse(source, depth=1)[0].end, len(source))

    def test_no_code_execution(self):
        output = substitute("k=$K$ def=$D|2$ a=@rate $UNKNOWN$ @food!", {"K": "one"}, {"@rate": "5"})
        self.assertEqual(output, "k=one def=2 a=5 $UNKNOWN$ @food!")

    def test_party_names_and_icons(self):
        text = """demo_party = {
            name = { first_valid = {
                triggered_desc = { desc = local_name trigger = { c:XYZ ?= THIS } }
                triggered_desc = { desc = not_generic trigger = { always = yes has_variable = example } }
                triggered_desc = { desc = generic_name trigger = { always = yes } }
            } }
            icon = { default = "/gfx/demo.dds" }
        }
        other_party = { name = { desc = direct_name } icon = "gfx/direct.dds" }
        unknown_party = { name = { first_valid = {
            triggered_desc = { desc = another trigger = { always = no } }
        } } }"""
        entries = list(definitions("common/parties/demo.txt", text))
        self.assertEqual([(r[2], r[-1]) for r in entries], [
            ("generic_name", "gfx/demo.dds"), ("direct_name", "gfx/direct.dds"), ("unknown_party", "")])
        self.assertEqual(text[entries[0][5]:entries[0][6]], text.split("\n        other_party")[0])

    def test_three_valued_conditions(self):
        self.assertIsNone(combine("NOT", [None]))
        self.assertTrue(combine("OR", [False, True, None]))
        self.assertFalse(combine("AND", [None, False]))

    def test_theme_families(self):
        self.assertEqual(theme_for("ideology_carlist"), theme_for("ideology_carlist_movement_2"))
        self.assertEqual(theme_for("ideology_unknown_after_update"), "other")

    def test_axis_uses_order_without_imputing_missing_positions(self):
        pos = {"a": ["disapprove", 1], "b": ["strongly_disapprove", 2],
               "c": ["disapprove", 3], "d": ["neutral", 4]}
        self.assertEqual(relative(pos,"a","b"), "left")
        self.assertEqual(relative(pos,"a","d"), "right")
        self.assertEqual(relative(pos,"a","c"), "same")
        self.assertIsNone(relative(pos,"a","absent"))
        self.assertIsNone(relative(pos,"absent","d"))
        items = [{"key":"ideology_new", "positions":{"law_monarchy":["approve",1]}}]
        axes = build_axes(items, {"lawgroup_governance_principles":{"name":"治理原则",
            "laws":["law_monarchy","law_presidential_republic"]}})
        self.assertIn("governance_principles", axes)
        self.assertFalse(items[0]["axes"])

    def test_dlc_scopes(self):
        script = """sample = {
            # dlc = dlc016
            if = { limit = { has_dlc_feature = rp1_content } add_ideology = ideology:a }
            else = { add_ideology = b }
            if = { limit = { NOT = { has_dlc_feature = ip4_content } } remove_ideology = c }
            if = { limit = { OR = { has_dlc_feature = ip4_content always = yes } } set_ideology = d }
            if = { limit = { has_dlc_feature = future_feature } set_ig_trait = ig_trait:future }
            remove_ideology = e
        }"""
        refs = list(references(script, 0, len(script), 20))
        self.assertEqual([(r[0], r[3], r[5]) for r in refs if r[5]],
                         [("dlc008", 22, "a"), ("future_feature", 26, "future")])
        self.assertEqual([r[2] for r in refs].count("check"), 4)
        script = 'event = { dlc = { "dlc010" dlc019 } option = { add_ideology = test } }'
        refs = list(references(script, 0, len(script), 1))
        self.assertEqual({r[0] for r in refs if r[2] == "tag"}, {"dlc010", "dlc019"})
        self.assertEqual({r[0] for r in refs if r[5] == "test"}, {"dlc010", "dlc019"})

    def test_dlc_names_follow_original_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = Path(tmp)
            group = game / "common/interest_groups/test.txt"
            group.parent.mkdir(parents=True)
            group.write_text("test = { has_dlc_feature = rp1_content }", encoding="utf8")
            loc = game / "localization/simp_chinese/test_l_simp_chinese.yml"
            loc.parent.mkdir(parents=True)
            metadata = game / "dlc_metadata/pack.txt"
            metadata.parent.mkdir(parents=True)
            metadata.write_text('dlc008 = { name = "Metadata name" }', encoding="utf8")
            index = Index(game)
            lib = Library(index.refresh(), game)
            self.addCleanup(lib.db.close)
            self.assertEqual(lib.pack_name("rp1_content"), "Metadata name")
            for name in ("Old", "Updated title"):
                loc.write_text(f'l_simp_chinese:\n dlc008: "{name}"\n', encoding="utf8")
                lib = Library(index.refresh(), game)
                self.addCleanup(lib.db.close)
                item = lib.search("test", "interest_groups", 0)["items"][0]
                self.assertEqual(item["dlc"], [{"name":name, "kind":"check", "pack":"dlc008"}])
                self.assertEqual(lib.pack_name("unknown_feature"), "unknown_feature")

    def test_needs_incomplete_definitions(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = Path(tmp)
            for cat in ("interest_groups", "buy_packages", "pop_needs", "goods"):
                (game / "common" / cat).mkdir(parents=True)
            (game / "common/buy_packages/test.txt").write_text(
                "wealth_10 = { goods = { popneed_missing = 7 } }\n"
                "wealth_2 = { goods = { popneed_food = 1.5 } }", encoding="utf8")
            (game / "common/pop_needs/test.txt").write_text(
                "popneed_food = { default = grain entry = { goods = grain } "
                "entry = { goods = missing weight = 0.8 min_supply_share = 0 } }", encoding="utf8")
            (game / "common/goods/test.txt").write_text("grain = {}", encoding="utf8")
            lib = Library(Index(game).refresh(), game)
            self.addCleanup(lib.db.close)
            data = api(lib, "/api/needs", {})
            self.assertEqual([(x["level"], x["amounts"]) for x in data["levels"]],
                             [(2, {"popneed_food": 1.5}), (10, {"popneed_missing": 7})])
            needs = {n["key"]: n for n in data["needs"]}
            self.assertEqual(needs["popneed_missing"]["entries"], [])
            self.assertEqual(needs["popneed_food"]["entries"], [
                dict(goods="grain", weight=None, min=None, max=None),
                dict(goods="missing", weight=0.8, min=0, max=None)])
            self.assertEqual(data["goods"]["missing"]["name"], "missing")

    def test_movement_optional_fields_and_source_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = Path(tmp)
            for cat in ("interest_groups", "political_movements", "political_movement_pop_support"):
                (game / "common" / cat).mkdir(parents=True)
            path = "common/political_movements/test.txt"
            (game / path).write_text(
                "@base = 5\nmovement_test = {\n creation_trigger = {}\n"
                " pop_support_factors = { hint hint }\n}", encoding="utf8")
            (game / "common/political_movement_pop_support/test.txt").write_text(
                "hint = { name = hint_text }", encoding="utf8")
            loc = game / "localization/simp_chinese/test_l_simp_chinese.yml"
            loc.parent.mkdir(parents=True)
            loc.write_text('l_simp_chinese:\n hint_text: "条件提示"\n', encoding="utf8")
            lib = Library(Index(game).refresh(), game)
            self.addCleanup(lib.db.close)
            data = api(lib, "/api/movements", {})
            self.assertEqual(data["categories"], [])
            self.assertEqual(data["factors"][0]["label"], "条件提示")
            movement, = data["movements"]
            self.assertEqual((movement["path"], movement["line"], movement["last"]), (path, 2, 5))
            self.assertEqual((movement["short"], movement["alias"], movement["english"]), ("", "", ""))
            self.assertEqual(movement["tree"][0], ["creation_trigger", "=", "", 3, 3, []])
            self.assertEqual([item[2] for item in movement["tree"][1][5]], ["hint", "hint"])

    def test_single_listener(self):
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / "common/interest_groups").mkdir(parents=True)
            index = Index(Path(tmp))
            with Server(index, 0) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                try:
                    with self.assertRaises(OSError):
                        with Server(index, server.server_port):
                            pass
                    self.assertTrue(existing_reader(server.server_port, index.game))
                finally:
                    server.shutdown()

    def test_personal_names_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = Path(tmp) / "game"
            definitions = game / "common/interest_groups/names.txt"
            definitions.parent.mkdir(parents=True)
            definitions.write_text("group_one = {} group_two = {}", encoding="utf8")
            loc = game / "localization/simp_chinese/names_l_simp_chinese.yml"
            loc.parent.mkdir(parents=True)
            loc.write_text('l_simp_chinese:\n group_one: "同名"\n group_two: "同名"\n group_one_desc: "原描述"\n',
                           encoding="utf8")
            original = loc.read_bytes()
            names = Path(tmp) / "我的译名.json"
            index = Index(game)
            lib = Library(index.refresh(), game)
            self.addCleanup(lib.db.close)
            entry = lib.detail(lib.row("interest_groups", "group_one")["id"])
            with Server(index, 0, names_path=names) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()
                def save(key, value, previous="", origin=server.url):
                    client = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=4)
                    try:
                        payload = dict(id=entry["id"], key=key, value=value, previous=previous,
                                       v=lib.meta()["signature"])
                        client.request("POST", "/api/name", json.dumps(payload),
                                       {"Content-Type":"application/json","Origin":origin})
                        response = client.getresponse()
                        response.read()
                        return response.status
                    finally:
                        client.close()
                try:
                    self.assertEqual(save("group_one_desc", "不应写入"), 400)
                    self.assertEqual(save("group_two", "不应写入"), 400)
                    self.assertEqual(save("group_one", "不应写入", origin="null"), 403)
                    self.assertFalse(names.exists())
                    self.assertEqual(save("group_one", "甲组"), 200)
                    self.assertEqual(save("group_one", "旧页面"), 409)
                    lib.names = NameEdits(names).read()
                    self.assertEqual(lib.names, {"group_one": "甲组"})
                    self.assertEqual(lib.search("甲组", "", 0)["items"][0]["loc"], "group_one")
                    self.assertEqual(lib.search_words("甲组", 0)["count"], 1)
                    self.assertEqual(lib.search("同名", "", 0)["count"], 2)
                    self.assertEqual(lib.detail(entry["id"])["desc"]["text"], "原描述")
                    self.assertEqual(save("group_one", "新名称", "甲组"), 200)
                    self.assertEqual(save("group_one", "", "新名称"), 200)
                    self.assertEqual(NameEdits(names).read(), {})
                    self.assertEqual(loc.read_bytes(), original)
                finally:
                    server.shutdown()

    def test_personal_variant_bindings(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            game = root / "game"
            group = game / "common/interest_groups/test.txt"
            ideas = game / "common/ideologies/00_ig_test.txt"
            group.parent.mkdir(parents=True)
            ideas.parent.mkdir(parents=True)
            group.write_text("ig_a = { ideologies = { base_a base_b person } }", encoding="utf8")
            ideas.write_text('base_a = {} base_b = {} person = { character_ideology = yes } '
                             'extra = { icon = "gfx/unique.dds" } other = {}', encoding="utf8")
            original = ideas.read_bytes()
            names, variants = root / "我的译名.json", root / "我的变体.json"
            index = Index(game)
            lib = Library(index.refresh(), game)
            self.addCleanup(lib.db.close)
            ids = {r["key"]:r["id"] for r in lib.query("SELECT * FROM entry")}
            signature = lib.meta()["signature"]
            with Server(index, 0, names_path=names, variants_path=variants) as server:
                threading.Thread(target=server.serve_forever, daemon=True).start()

                def request(payload=None, origin=server.url):
                    client = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=4)
                    try:
                        if payload is None:
                            client.request("GET", "/api/meta")
                        else:
                            client.request("POST", "/api/variant", json.dumps(payload),
                                           {"Content-Type":"application/json", "Origin":origin})
                        response = client.getresponse()
                        return response.status, json.loads(response.read())
                    finally:
                        client.close()

                def save(target, previous="", source="extra", origin=server.url, **changes):
                    payload = dict(id=ids[source], key=source, value=target, previous=previous, v=signature)
                    return request({**payload, **changes}, origin)

                try:
                    self.assertEqual(request()[1]["variantBindings"], {})
                    self.assertEqual(save("base_a", origin="null")[0], 403)
                    self.assertEqual(save("base_a", v="old")[0], 409)
                    self.assertEqual(save("base_a", id=ids["other"])[0], 400)
                    self.assertEqual(save("base_a", source="ig_a")[0], 400)
                    self.assertEqual(save("base_a", source="base_b")[0], 400)
                    for target in ("extra", "other", "person", "ig_a", "missing", None):
                        self.assertEqual(save(target)[0], 400, target)
                    self.assertFalse(variants.exists())
                    self.assertEqual(save("base_a"), (200, {"variantBindings":{"extra":"base_a"}}))
                    self.assertEqual(request()[1]["variantBindings"], {"extra":"base_a"})
                    self.assertEqual(save("base_b")[0], 409)
                    self.assertEqual(save("base_b", "base_a")[0], 200)
                    self.assertEqual(json.loads(variants.read_text("utf8")), {"extra":"base_b"})
                    self.assertEqual(save("", "base_b"), (200, {"variantBindings":{}}))
                    variants.write_text('{"extra":"removed"}', encoding="utf8")
                    self.assertEqual(save("", "removed")[0], 200)
                    for bad in ("{", '["extra"]', '{"extra":42}'):
                        variants.write_text(bad, encoding="utf8")
                        status, meta = request()
                        self.assertEqual(status, 200)
                        self.assertEqual(meta["variantBindings"], {})
                        self.assertIn("我的变体.json", meta["variantsError"])
                        self.assertEqual(save("base_a")[0], 400)
                        self.assertEqual(variants.read_text("utf8"), bad)
                    self.assertFalse(names.exists())
                    self.assertEqual(ideas.read_bytes(), original)
                finally:
                    server.shutdown()

    def test_source_reload_and_no_files_written(self):
        with tempfile.TemporaryDirectory() as tmp:
            game = Path(tmp)
            group = game / "common/interest_groups/demo.txt"
            group.parent.mkdir(parents=True)
            group.write_text("demo = { test = first }", encoding="utf8")
            loc = game / "localization/simp_chinese/a_l_simp_chinese.yml"
            loc.parent.mkdir(parents=True)
            loc.write_text('l_simp_chinese:\n a: "$b$"\n b: "标签"\n c: "$d$"\n d: "$c$"\n', encoding="utf8")
            index = Index(game)
            db = index.refresh()
            self.addCleanup(db.close)
            self.assertEqual(db.execute("PRAGMA database_list").fetchone()[2], "")
            self.assertEqual(set(db.execute("select * from file").fetchone().keys()), {"id","path","mtime","size"})
            lib = Library(db, game)
            self.assertEqual(lib.label("a"), "标签")
            self.assertIn("$", lib.label("c"))
            row = lib.row("interest_groups", "demo")
            group.write_text("# changed\ndemo = { test = second }", encoding="utf8")
            with self.assertRaises(Changed):
                lib.raw(row)
            fresh = Library(index.refresh(), game)
            self.addCleanup(fresh.db.close)
            self.assertEqual(fresh.lookup("interest_groups","demo").get("test"),"second")
            self.assertEqual(fresh.row("interest_groups", "demo")["line"], 2)
            self.assertEqual({p for p in game.rglob("*") if p.is_file()}, {loc, group})
            with self.assertRaises(KeyError):
                icon_path(game, "gfx/../../other.dds")


GAME = game_root(os.environ.get("VIC3_PATH", DEFAULT))


@unittest.skipUnless((GAME / "common/interest_groups").is_dir(), "未安装游戏")
class ClientTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = Index(GAME)
        cls.db = cls.index.refresh()
        cls.addClassCleanup(cls.db.close)
        cls.lib = Library(cls.db, GAME)
        cls.meta = cls.lib.meta()

    def test_all_starting_countries(self):
        for tag, _, _ in self.meta["countries"]:
            with self.subTest(tag=tag):
                data = Model(self.lib, tag).evaluate()
                self.assertEqual(len(data["groups"]), self.meta["cats"]["interest_groups"])
                self.assertTrue(all(g["after"]["traits"] for g in data["groups"]))

    def test_game_icons(self):
        for kind, key in [("interest_groups", "ig_landowners"), ("laws", "law_monarchy")]:
            path = self.lib.info(key, kind)["icon"]
            self.assertTrue(dds.png(icon_path(GAME, path)).startswith(b"\x89PNG"))
        self.assertIn("landowners", self.meta["icons"])

    def test_pop_needs_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        data = api(self.lib, "/api/needs", {})
        levels = {x["level"]: x for x in data["levels"]}
        needs = {n["key"]: n for n in data["needs"]}
        goods = data["goods"]
        self.assertEqual(list(levels), list(range(1, 100)))
        self.assertEqual((len(needs), len(goods), sum(len(n["entries"]) for n in needs.values())),
                         (15, 35, 52))
        self.assertEqual({k for x in levels.values() for k in x["amounts"]}, set(needs))
        self.assertEqual({e["goods"] for n in needs.values() for e in n["entries"]}, set(goods))
        self.assertEqual([sum(levels[i]["amounts"].values()) for i in (1, 17, 20, 99)],
                         [151, 694, 921, 1708352])
        self.assertEqual(levels[21]["label"], "安稳")
        self.assertEqual(levels[21]["icon"], self.meta["icons"]["secure"])
        self.assertEqual(levels[1]["amounts"]["popneed_basic_food"], 90)
        food = needs["popneed_basic_food"]
        self.assertEqual(food["default"], "grain")
        self.assertEqual([goods[e["goods"]]["name"] for e in food["entries"]],
                         ["谷物", "鱼类", "肉类", "水果", "加工食品"])

    def test_political_movements_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        data = api(self.lib, "/api/movements", {})
        movements = {m["key"]: m for m in data["movements"]}
        categories = {c["key"] for c in data["categories"]}
        factors = {f["key"]: f["label"] for f in data["factors"]}
        self.assertEqual((len(movements), len(categories), len(factors)), (41, 5, 61))
        self.assertEqual(factors["movement_support_high_literacy"], "高识字率")
        self.assertEqual(movements["movement_meiji_restorationist"]["alias"], "尊王攘夷运动")
        self.assertEqual(movements["movement_royalist_absolutist"]["short"], "专制")
        self.assertEqual(movements["movement_carlist"]["short"], "")
        for m in movements.values():
            with self.subTest(key=m["key"]):
                fields = {r[0]: r for r in m["tree"]}
                self.assertIn(fields["category"][2], categories)
                self.assertEqual(m["links"][fields["ideology"][2]]["cat"], "ideologies")
                self.assertTrue(all(row[2] in factors for row in fields["pop_support_factors"][5]))
                self.assertTrue(fields["pop_support_weight"][5])

    def test_party_index_and_guide_sources_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        parties = self.lib.search("", "parties", 0)["items"]
        self.assertEqual(len(parties), 12)
        for p in parties:
            with self.subTest(party=p["key"]):
                self.assertNotEqual(p["name"], p["key"])
                self.assertEqual(self.lib.search(p["name"], "parties", 0)["items"][0]["key"], p["key"])
                self.assertTrue(dds.png(icon_path(GAME, p["icon"])).startswith(b"\x89PNG"))
                detail = self.lib.detail(p["id"])
                self.assertFalse(detail["partial"])
                fields = {r[0] for r in detail["tree"]}
                self.assertTrue({"available_for_interest_group", "join_weight"} <= fields)
        politics = self.lib.lookup("defines", "NPolitics")
        self.assertEqual(politics.get("MIN_AFFILIATION_TO_JOIN_PARTY"), "1")
        self.assertEqual(politics.get("MIN_AFFILIATION_TO_STAY_IN_PARTY"), "0.5")

    def test_dlc_starting_overrides_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        for tag, pack, count in [("FRA", "Voice of the People", 4), ("BRZ", "Colossus of the South", 5),
                                 ("PRU", "National Awakening", 1), ("BIC", "Pivot of Empire", 2),
                                 ("SPA", "", 0)]:
            with self.subTest(tag=tag):
                on = api(self.lib, "/api/compare", {"tag":tag})["groups"]
                off = api(self.lib, "/api/compare", {"tag":tag, "dlc":"0"})["groups"]
                base = {g["key"]: g["after"] for g in off}
                changed = {g["key"] for g in on if g["after"] != base[g["key"]]}
                labelled = {g["key"] for g in on if any(c["dlc"] for c in g["changes"])}
                self.assertEqual(len(changed), count)
                self.assertEqual(changed, labelled)
                self.assertFalse(any(c["dlc"] for g in off for c in g["changes"]))
                for g in on:
                    for c in g["changes"]:
                        if c["dlc"]:
                            self.assertEqual((c["kind"], c["dlc"]), ("traits", [pack]))
                            self.assertTrue(any(pack in s["reason"] for s in g["sources"]))

    def test_dlc_event_effects_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        event = self.lib.detail(self.lib.row("events", "two_spains.2")["id"])
        self.assertEqual(event["dlc"], [{"name":"Iberian Twilight", "pack":"dlc016", "kind":"tag"}])
        key = "ideology_liberal_praetorian"
        self.assertIn(key, {r["key"] for r in self.lib.search("Iberian Twilight", "ideologies", 0)["items"]})
        self.assertEqual(self.lib.search("dlc016", "events", 0)["count"],
                         self.lib.search("Iberian Twilight", "events", 0)["count"])
        self.assertGreater(self.lib.search("dlc016", "events", 0)["count"], 0)
        item = self.lib.detail(self.lib.row("ideologies", key)["id"])
        self.assertEqual(item["dlc"], [{"name":"Iberian Twilight", "pack":"dlc016", "kind":"effect"}])
        self.assertEqual(Counter(r["kind"] for r in item["dlcSources"]), {"add_ideology":2, "remove_ideology":2})
        for ref in item["dlcSources"]:
            code = self.lib.source(ref["fid"], ref["line"])
            actual = code["lines"][ref["line"] - code["start"]]
            self.assertIn(ref["kind"], actual)
            self.assertIn(key, actual)
        self.assertEqual(next(i for i in guide(self.lib)["items"] if i["key"] == key)["dlc"], item["dlc"])

    def test_ideology_guide(self):
        data = guide(self.lib)
        items = data["items"]
        self.assertEqual(len(items), self.meta["cats"]["ideologies"])
        self.assertEqual(len({x["id"] for x in items}), len(items))
        self.assertTrue(all(x["theme"] in {t["key"] for t in data["themes"]} for x in items))
        for x in items:
            for key, (level, line) in x["positions"].items():
                self.assertIn(key, data["laws"])
                self.assertTrue(x["line"] <= line <= x["last"])
        if self.meta["version"] != "1.15.3":
            return
        self.assertEqual(Counter(x["role"] for x in items),
                         {"base": 24, "extra": 68, "person": 48, "movement": 50})
        self.assertTrue(all(x["theme"] != "other" for x in items))
        self.assertTrue(all(x["note"] and x["owners"] for x in items if x["role"] == "base"))
        by_key = {x["key"]: x for x in items}
        self.assertEqual(len({x["name"] for x in items}), 124)
        self.assertEqual(sum(x["name"] == "卡洛斯派" for x in items), 6)
        for key in ("carlist_ig_2", "carlist_2", "carlist_movement_2"):
            item = by_key["ideology_" + key]
            effect = item["effects"][0]
            self.assertEqual(effect["name"], "法团主义")
            code = self.lib.source(effect["fid"], effect["line"])
            self.assertIn(item["key"], code["lines"][effect["line"] - code["start"]])
        normal = by_key["ideology_pro_slavery"]["positions"]
        colonial = by_key["ideology_pro_slavery_colonial"]["positions"]
        self.assertEqual(normal["law_colonial_slavery"][0], "disapprove")
        self.assertEqual(colonial["law_colonial_slavery"][0], "approve")
        self.assertEqual(colonial["law_debt_slavery"][0], "neutral")
        self.assertNotIn("law_free_trade", colonial)

    def test_leader_rules(self):
        data = guide(self.lib)
        rules = data["leaderRules"]
        people = {x["key"] for x in data["items"] if x["role"] == "person"}
        candidates = people.intersection(rules)
        for key in candidates:
            root = rules[key]
            fields = {n[0]: n for n in root["tree"]}
            self.assertLessEqual(fields.keys(), {"interest_group_leader_trigger", "country_trigger",
                                                 "interest_group_leader_weight"})
            weight = fields["interest_group_leader_weight"]
            self.assertEqual(len(weight), 5)
            lines = self.lib.file(root["fid"])["body"].split("\n")
            self.assertIn(weight[0], lines[weight[3] - 1])
        if self.meta["version"] != "1.15.3":
            return
        self.assertEqual(len(candidates), 47)
        self.assertEqual(people - candidates, {"ideology_child"})
        self.assertIn("ideology_moderate", candidates)

        def called(name):
            fields = rules["ideology_" + name]["tree"]
            trigger = next(n for n in fields if n[0] == "interest_group_leader_trigger")
            return rules[trigger[5][0][0]]

        self.assertIs(called("carlist"), called("carlist_2"))
        self.assertIs(called("mitogaku"), called("modernizer_leader"))
        self.assertEqual(called("fascist")["tree"], [])
        self.assertEqual(called("pacifist")["tree"][0][0], "NOT")
        communists = called("communist_leader")
        self.assertIn("ideology_communist_leader_valid_trigger",
                      self.lib.file(communists["fid"])["body"].split("\n")[communists["line"] - 1])
        branch = next(n for n in communists["tree"][0][5] if n[0] == "AND")
        self.assertEqual([(n[0], n[2]) for n in branch[5]],
                         [("is_interest_group_type", "ig_armed_forces"),
                          ("has_ideology", "ideology:ideology_militant")])

    def test_ideology_changes(self):
        data = guide(self.lib)
        scopes = {}

        def walk(tree):
            block = []
            for node in tree:
                key, op, value, line, last = node[:5]
                self.assertNotIn(key, {"limit", "trigger", "show_as_tooltip"})
                self.assertIn(key, lines[line - 1])
                if len(node) > 5:
                    yield from walk(node[5])
                else:
                    block.append((key, value))
            if block:
                yield block

        for root in data["ideologyChanges"]:
            lines = self.lib.file(root["fid"])["body"].split("\n")
            scopes[root["key"]] = list(walk(root["tree"]))
        if self.meta["version"] != "1.15.3":
            return
        self.assertIn([("remove_ideology", "ideology_paternalistic"),
                       ("add_ideology", "ideology_moderantist")], scopes["ig_landowners"])
        for event in ("rlit.015", "rlit.036"):
            commands = {c for block in scopes[event] for c in block}
            self.assertIn(("ig_ideology_towards_autocratic", "yes"), commands)
            self.assertIn(("ig_ideology_towards_republican", "yes"), commands)
            self.assertIn(("add_ideology", "ideology_spiritual"), commands)
        roles = {x["key"]: x["role"] for x in data["items"]}
        for faction in ("orlean", "bonapart", "legitim"):
            commands = {c for block in scopes["sway_to_" + faction + "ism"] for c in block}
            key = "ideology_" + faction + "ist"
            self.assertIn(("has_journal_entry", "je_divided_monarchists"), commands)
            self.assertIn(("set_ideology", "ideology:" + key), commands)
            self.assertEqual(roles[key], "person")

    def test_law_catalog(self):
        data = guide(self.lib)
        groups, laws = data["topics"], data["laws"]
        listed = [key for g in groups.values() for key in g["laws"]]
        self.assertCountEqual(listed, laws.keys())
        for key, g in groups.items():
            self.assertIn(g["category"], data["lawCategories"])
            self.assertTrue(all(laws[k]["group"] == key for k in g["laws"]))
        if self.meta["version"] != "1.15.3":
            return
        self.assertEqual(list(data["lawCategories"].values()), ["权力结构", "经济", "人权"])
        self.assertEqual(Counter(g["category"] for g in groups.values()),
                         {"POWER_STRUCTURE": 10, "ECONOMY": 8, "HUMAN_RIGHTS": 8})
        self.assertEqual(list(groups)[:3], ["lawgroup_governance_principles", "lawgroup_distribution_of_power",
                                          "lawgroup_citizenship"])
        self.assertEqual(len(laws), 148)
        self.assertEqual(sum(bool(law["parent"]) for law in laws.values()), 22)
        self.assertIn("law_sakoku", groups["lawgroup_trade_policy"]["laws"])
        self.assertEqual(laws["law_sakoku"]["parent"], "law_isolationism")
        self.assertFalse(laws["law_chiefdom"]["parent"])
        self.assertFalse(any("law_sakoku" in x["positions"] for x in data["items"]))

    def test_spain_1153(self):
        if self.meta["version"] != "1.15.3":
            self.skipTest("这一组回归断言专用于 1.15.3")
        result = Model(self.lib, "SPA").evaluate()
        self.assertFalse(result["notes"])
        groups = {g["key"]:g for g in result["groups"] if g["changes"]}
        self.assertEqual(set(groups), {"ig_landowners", "ig_armed_forces", "ig_devout"})
        landed = groups["ig_landowners"]
        self.assertEqual(landed["changes"][0]["minus"], ["ideology_paternalistic"])
        self.assertEqual(landed["changes"][0]["plus"], ["ideology_moderantist", "ideology_pro_slavery_colonial"])
        self.assertEqual(landed["sources"][-1]["stage"], "history/global")
        self.assertEqual(landed["sources"][-1]["laws"][0]["name"], "殖民地奴隶制")
        self.assertEqual(groups["ig_devout"]["after"]["name"], "ig_catholic_church")
        self.assertIn("ideology_liberal_praetorian", groups["ig_armed_forces"]["after"]["ideologies"])
        for tag, variables in (("SPC", []), ("SPA", ["spain_carlist_victory"])):
            d = Model(self.lib, tag, variables=variables).evaluate()
            ideologies = next(g for g in d["groups"] if g["key"] == "ig_landowners")["after"]["ideologies"]
            self.assertIn("ideology_carlist_ig", ideologies)
            self.assertNotIn("ideology_moderantist", ideologies)
        source = landed["sources"][0]
        code = self.lib.source(source["fid"], source["line"])
        self.assertIn("remove_ideology", code["lines"][source["line"] - code["start"]])
        hits = self.lib.search("蓄奴主义者", "ideologies", 0)["items"]
        self.assertIn("ideology_pro_slavery_colonial", [h["key"] for h in hits])
        row = self.lib.row("history/characters", "c:SPA")
        call = next(n for n in self.lib.node(row["id"]).walk() if n.key == "designate_character_as_regent")
        self.assertIn("value = 3", self.lib.expand_call(row["id"], call.line)["expanded"])

    def test_ideology_spectra(self):
        data = guide(self.lib)
        ideas = {i["key"]: i for i in data["items"]}
        levels = {"strongly_approve", "approve", "neutral", "disapprove", "strongly_disapprove"}
        seen_groups, seen_levels = set(), set()
        for x in ideas.values():
            # Every displayed law must match an explicit stance in the source group.
            expected = [(group.key, law.key, law.value, law.line)
                        for group in self.lib.node(x["id"]).children or () if group.key.startswith("lawgroup_")
                        for law in group.children or () if law.key.startswith("law_") and law.value in levels]
            actual = [(group, key, *x["positions"][key])
                      for group, topic in data["topics"].items()
                      for key in topic["laws"] if key in x["positions"]]
            self.assertCountEqual(actual, expected, x["key"])
            for group, _, level, _ in actual:
                seen_groups.add(group)
                seen_levels.add(level)
            for k, side in x["axes"].items():
                a = data["axes"][k]
                self.assertIn(a["left"], x["positions"])
                self.assertIn(a["right"], x["positions"])
                self.assertIn(side, {"left", "same", "right"})
        if self.meta["version"] != "1.15.3":
            return
        self.assertEqual(seen_groups, set(data["topics"]))
        self.assertEqual(seen_levels, levels)
        self.assertEqual({k for k, x in ideas.items() if not x["positions"]}, {"ideology_child", "ideology_moderate"})
        self.assertEqual(len(data["axes"]), 26)
        self.assertEqual({k for k,x in ideas.items() if not x["axes"]}, {"ideology_child", "ideology_moderate"})
        rule = ["ideology_paternalistic", "ideology_republican_paternalistic",
                "ideology_constitutionalist", "ideology_republican"]
        axes = ["governance_principles", "distribution_of_power"]
        self.assertEqual([tuple(ideas[k]["axes"][a] for a in axes) for k in rule],
                         [("left","left"), ("right","left"), ("same","right"), ("right","right")])
        self.assertEqual(ideas["ideology_constitutionalist"]["axes"]["governance_principles"], "same")
        self.assertNotIn("distribution_of_power", ideas["ideology_republican_leader"]["axes"])
        self.assertEqual(ideas["ideology_scholar_paternalistic"]["axes"]["governance_principles"], "left")


if __name__ == "__main__":
    unittest.main()
