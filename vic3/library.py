"""Queries and safe, partial substitution of static localization & script references."""
from __future__ import annotations

import json
import re
from functools import lru_cache

from .dlc import PACK
from .script import parse, substitute
from .index import source_text

WORD_REF = re.compile(r"\$([\w.:-]+)(?:\|[^$\n]*)?\$")
CONCEPT = re.compile(r"""\[Concept\(\s*'([\w.]+)'\s*,\s*'([^']*)'\s*\)\]""")
LOOKUP = re.compile(r"""\[(?:(concept_\w+)(?:\|[\w]+)?|Get\w+\(\s*'([\w.]+)'[^\]]*?\)\.GetName(?:NoFormatting)?)\]""")
FORMAT = re.compile(r"#(?:!|(?:[a-zA-Z_0-9;:,.+\-]+)\s)")
GLYPH = re.compile(r"@([\w.]+)!")
ID = re.compile(r"@?[\w-]+(?:\.[\w-]+)*")
PRIORITY = ("country_definitions", "interest_groups", "ideologies", "interest_group_traits",
            "laws", "technologies", "goods", "cultures", "buildings", "events",
            "scripted_effects", "scripted_triggers", "script_values", "game_concepts")
ORDER = "CASE e.cat " + " ".join(f"WHEN '{c}' THEN {i}" for i, c in enumerate(PRIORITY)) + " ELSE 99 END"
PAGE_SIZE = 45


def literal(value):
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


class Library:
    """Per-request access to a read-only in-memory index."""
    def __init__(self, db, game):
        self.game = game
        self.db = db
        self.names = {}
        self.query = db.execute
        self.word = lru_cache(maxsize=3000)(self._word)
        self.file = lru_cache(maxsize=12)(self._file)
        self.row = lru_cache(maxsize=1024)(self._row)
        self.node = lru_cache(maxsize=350)(self._node)
        self.pack_name = lru_cache(maxsize=128)(self._pack_name)
        self.icons = dict(db.execute("SELECT key,icon FROM glyph"))

    def clear_caches(self):
        for cache in (self.word, self.file, self.row, self.node, self.pack_name):
            cache.cache_clear()

    def _word(self, key):
        return self.query("SELECT * FROM words WHERE key=?", (key,)).fetchone()

    def _file(self, fid):
        row = self.query("SELECT * FROM file WHERE id=?", (fid,)).fetchone()
        if row is None:
            raise KeyError("找不到源文件")
        return dict(row, body=source_text(self.game, row))

    def _row(self, cat, key):
        if cat:
            return self.query("SELECT * FROM entry WHERE cat=? AND key=? ORDER BY id DESC LIMIT 1",
                              (cat, key)).fetchone()
        return self.query(f"SELECT e.* FROM entry e WHERE key=? ORDER BY {ORDER},id DESC LIMIT 1",
                          (key,)).fetchone()

    def by_id(self, eid):
        row = self.query("SELECT * FROM entry WHERE id=?", (eid,)).fetchone()
        if not row:
            raise KeyError("未找到该条目，可能需要重新搜索")
        return row

    def raw(self, row):
        return self.file(row["fid"])["body"][row["start"]:row["stop"]]

    def _node(self, eid):
        row = self.by_id(eid)
        return parse(self.raw(row), line=row["line"])[0]

    def lookup(self, cat, key):
        row = self.row(cat, key)
        return self.node(row["id"]) if row else None

    def expand(self, string, lang="zh", seen=(), budget=None):
        # Do not execute game bindings. Unknown keys, cycles and dynamic text stay readable.
        if not string or len(seen) >= 10:
            return string or ""
        if budget is None:
            budget = [100]

        def resolve(key, default):
            if key in seen or budget[0] <= 0:
                return default
            row = self.word(key)
            if not row or not row[lang]:
                return default
            budget[0] -= 1
            return self.expand(row[lang], lang, seen + (key,), budget)

        string = CONCEPT.sub(lambda m: m[2] or resolve(m[1], m[0]), string)
        string = WORD_REF.sub(lambda m: resolve(m[1], m[0]), string)
        string = LOOKUP.sub(lambda m: resolve(m[1] or m[2], m[0]), string)
        return FORMAT.sub("", string)[:50000]

    def label(self, key, lang="zh"):
        word = self.word(key)
        if not word:
            return key
        value = self.expand(word[lang] or word["en"], lang, (key,))
        return GLYPH.sub("", value).strip() or key

    def _pack_name(self, feature):
        key = PACK.get(feature, feature)
        if not re.fullmatch(r"dlc\d+", key):
            return feature
        name = self.label(key)
        if name == key:
            metadata = self.lookup("dlc_metadata", key)
            if metadata:
                name = metadata.get("name") or key
        return " ".join(name.split())

    def dlc_sources(self, row):
        """Separate a script's own markers from the actions other scripts take on it."""
        refs = self.query("""SELECT d.pack,d.feature,d.kind,d.line,e.key,e.cat,e.fid,f.path
            FROM dlc_ref d JOIN entry e ON e.id=d.origin JOIN file f ON f.id=e.fid
            WHERE (d.origin=? AND d.target='') OR (d.cat=? AND d.target=?)
            ORDER BY d.pack,e.id,d.line""", (row["id"], row["cat"], row["key"]))
        return [dict(r, name=self.pack_name(r["pack"])) for r in refs]

    def dlc_labels(self, row):
        refs = self.query("""SELECT DISTINCT pack,kind FROM dlc_ref
            WHERE (origin=? AND target='') OR (cat=? AND target=?) ORDER BY pack""",
            (row["id"], row["cat"], row["key"]))
        labels = {}
        for key, kind in refs:
            if kind == "tag" or key not in labels:
                labels[key] = kind if kind in {"tag", "check"} else "effect"
        return [dict(pack=k, name=self.pack_name(k), kind=v) for k, v in labels.items()]

    def brief(self, row, *, labels=False):
        key = row["key"]
        label = self.label(row["loc"])
        if label == row["loc"] and key != row["loc"] and not self.word(row["loc"]):
            label = key
        result = dict(id=row["id"], cat=row["cat"], key=key, loc=row["loc"], name=label[:140], icon=row["icon"],
                      line=row["line"], last=row["last"], fid=row["fid"])
        if labels:
            result["dlc"] = self.dlc_labels(row)
        return result

    def info(self, key, cat=None):
        row = self.row(cat, key)
        if row:
            return self.brief(row)
        return dict(key=key, name=self.label(key), icon=self.icons.get(key, ""), cat="loc")

    def translation(self, key):
        row = self.word(key)
        if not row:
            return None
        refs = dict.fromkeys(WORD_REF.findall(row["zh"] or ""))
        return dict(row, text=self.expand(row["zh"] or row["en"], seen=(key,)),
                    english=self.expand(row["en"], "en", (key,)), aliases=list(refs)[:100])

    def meta(self):
        counts = dict(self.query("SELECT cat,count(*) FROM entry GROUP BY cat"))
        approval, stances = {}, {}
        for key in ("happy", "loyal", "unhappy"):
            if self.word("ig_approval_" + key):
                approval[key] = self.label("ig_approval_" + key)
        for key in ("approve", "strongly_approve", "neutral", "disapprove", "strongly_disapprove"):
            word = self.word("IDEOLOGY_LAW_STANCE_" + key.upper())
            if word and word["zh"]:
                stances[key] = self.expand(word["zh"].replace("$LAWS$", "")).strip()
        countries = []
        for r in self.query("""SELECT e.*,EXISTS(SELECT 1 FROM entry h WHERE h.cat='history/countries'
            AND h.key='c:'||e.key) AS has_history FROM entry e WHERE e.cat='country_definitions' ORDER BY e.key"""):
            if r["has_history"]:
                countries.append([r["key"], self.label(r["key"]), self.label(r["key"], "en")])
        return dict(version=self.query("SELECT version FROM meta").fetchone()[0], game=str(self.game),
                    dlcFeatures={k: self.pack_name(k) for k in PACK},
                    signature=self.query("SELECT signature FROM meta").fetchone()[0][:12],
                    files=self.query("SELECT count(*) FROM file").fetchone()[0],
                    words=self.query("SELECT count(*) FROM words").fetchone()[0],
                    cats=counts, countries=countries, icons=self.icons, approval=approval, stances=stances)

    def matching_names(self, q):
        return json.dumps([k for k, v in self.names.items() if q.casefold() in v.casefold()])

    def search(self, q, cat, page):
        skip = page * PAGE_SIZE
        args = []
        conditions = []
        if cat:
            conditions.append("e.cat=?")
            args.append(cat)
        if q:
            term = "%" + literal(q) + "%"
            # Only a full title or pack ID broadens a normal definition search.
            # For instance, searching "of" shouldn't match every DLC with "of".
            needle = " ".join(q.casefold().split())
            packs = [k for k, in self.query("SELECT DISTINCT pack FROM dlc_ref")
                     if needle in (k.casefold(), self.pack_name(k).casefold())]
            pack_filter = ""
            if packs:
                marks = ",".join("?" for _ in packs)
                pack_filter = f""" OR e.id IN (
                    SELECT origin FROM dlc_ref WHERE target='' AND pack IN ({marks})
                    UNION SELECT t.id FROM dlc_ref d JOIN entry t ON t.cat=d.cat AND t.key=d.target
                    WHERE d.target<>'' AND d.pack IN ({marks}))"""
            conditions.append(r"""(e.key LIKE ? ESCAPE '\' OR e.loc IN (
                WITH RECURSIVE matched(key) AS (
                    SELECT key FROM words WHERE zh LIKE ? ESCAPE '\' OR en LIKE ? ESCAPE '\'
                    UNION SELECT a.key FROM alias a JOIN matched m ON a.target=m.key
                ) SELECT key FROM matched) OR e.loc IN (SELECT value FROM json_each(?)) OR
                e.fid IN (SELECT id FROM file WHERE path LIKE ? ESCAPE '\')""" + pack_filter + ")")
            args.extend([term] * 3 + [self.matching_names(q), term] + packs * 2)
        where = (" WHERE " + " AND ".join(conditions)) if conditions else ""
        count = self.query("SELECT count(*) FROM entry e" + where, args).fetchone()[0]
        if q:
            order = """CASE WHEN e.key=? COLLATE NOCASE OR e.loc IN
                (SELECT key FROM words WHERE zh=? OR en=? COLLATE NOCASE) THEN 0
                WHEN e.key LIKE ? ESCAPE '\\' THEN 1 ELSE 2 END, """
            args.extend([q, q, q, literal(q) + "%"])
        else:
            order = ""
        order += ORDER + ", e.id"
        rows = self.query(f"SELECT e.* FROM entry e {where} ORDER BY {order} LIMIT ? OFFSET ?",
                          [*args, PAGE_SIZE, skip])
        results = [self.brief(r, labels=True) for r in rows]
        return dict(items=results, count=count, more=skip + len(results) < count)

    def search_words(self, q, page):
        args = ["%" + literal(q) + "%"] * 3 if q else []
        where = r"WHERE key LIKE ? ESCAPE '\' OR zh LIKE ? ESCAPE '\' OR en LIKE ? ESCAPE '\'" if q else ""
        if q and self.names:
            where += " OR key IN (SELECT value FROM json_each(?))"
            args.append(self.matching_names(q))
        count = self.query("SELECT count(*) FROM words " + where, args).fetchone()[0]
        skip = page * PAGE_SIZE
        order = "CASE WHEN key=? COLLATE NOCASE OR zh=? THEN 0 ELSE 1 END, " if q else ""
        if q:
            args += [q, q]
        rows = self.query(f"SELECT * FROM words {where} ORDER BY {order} key LIMIT ? OFFSET ?",
                          [*args, PAGE_SIZE, skip])
        items = [dict(key=r["key"], name=self.expand(r["zh"] or r["en"])[:180], cat="loc",
                      path=r["path"], line=r["line"]) for r in rows]
        return dict(items=items, count=count, more=skip + len(items) < count)

    def fulltext(self, q, cat, page, exclude=None):
        if not q:
            return dict(items=[], count=0, more=False)
        # Read the game files, never a persisted text snapshot.
        where = "1"
        args = []
        if cat:
            where += " AND id IN (SELECT fid FROM entry WHERE cat=?)"
            args.append(cat)
        pat = re.compile(r"(?<![\w])" + re.escape(q) + r"(?![\w]|\.\d)") if exclude else re.compile(re.escape(q), re.I)
        items, skip = [], page * PAGE_SIZE
        needle = q.lower()
        for f in self.query("SELECT * FROM file WHERE " + where + " ORDER BY id", args):
            body = source_text(self.game, f)
            if needle not in body.lower():
                continue
            for i, s in enumerate(body.split("\n"), 1):
                if exclude:
                    if f["id"] == exclude["fid"] and exclude["line"] <= i <= exclude["last"]:
                        continue
                    s = s.partition("#")[0]
                match = pat.search(s)
                if not match:
                    continue
                if skip:
                    skip -= 1
                    continue
                if len(items) == PAGE_SIZE:
                    return dict(items=items, count=None, more=True)
                start = max(0, match.start() - 90)
                entry = self.query("""SELECT * FROM entry WHERE fid=? AND line<=? AND last>=?
                    ORDER BY line DESC LIMIT 1""", (f["id"], i, i)).fetchone()
                items.append(dict(fid=f["id"], path=f["path"], line=i, text=s[start:start + 260].strip(),
                                  entry=self.brief(entry) if entry else None))
        return dict(items=items, count=page * PAGE_SIZE + len(items), more=False)

    def links(self, text):
        tokens = list(dict.fromkeys(ID.findall(text)))[:1800]
        links = {}
        for i in range(0, len(tokens), 400):
            values = tokens[i:i + 400]
            fields = ",".join("?" * len(values))
            for r in self.query(f"SELECT e.* FROM entry e WHERE key IN ({fields}) ORDER BY {ORDER},e.id DESC",
                                values):
                if r["key"] not in links:
                    links[r["key"]] = self.brief(r)
        return links

    def source(self, fid, line):
        f = self.file(fid)
        lines = f["body"].split("\n")
        index = min(max(0, line - 1), len(lines) - 1)
        start = max(0, index - 80)
        end = min(len(lines), index + 180)
        code = lines[start:end]
        return dict(fid=fid, path=f["path"], start=start + 1, total=len(lines), lines=code,
                    links=self.links("\n".join(code)))

    def detail(self, eid):
        row = self.by_id(eid)
        f = self.file(row["fid"])
        raw = self.raw(row)
        node = parse(raw, line=row["line"], depth=3 if len(raw) > 130000 else 100)[0]
        desc = node.get("desc") if row["cat"] == "events" else ""
        desc = desc or (row["key"] + ".d" if row["cat"] == "events" else row["loc"] + "_desc")
        definitions = [self.brief(r) for r in self.query("SELECT * FROM entry WHERE key=? AND id<>? LIMIT 40",
                                                          (row["key"], eid))]
        if row["cat"] == "country_definitions":
            definitions += [self.brief(r) for r in self.query("SELECT * FROM entry WHERE key=?", ("c:" + row["key"],))]
        seen = 0
        def fields(n):
            nonlocal seen
            rows = []
            for c in n.children or ():
                if seen >= 4500:
                    break
                seen += 1
                item = [c.key, c.op, c.value, c.line, c.last]
                if c.children is not None:
                    item.append(fields(c))
                rows.append(item)
            return rows
        tree = fields(node)
        variables = {n.key: n.value for n in parse(f["body"], depth=1)
                     if n.key.startswith("@") and n.value and n.line <= row["last"]} if "@" in raw else {}
        return dict(self.brief(row, labels=True), dlcSources=self.dlc_sources(row),
                    path=f["path"], text=self.translation(row["loc"]),
                    desc=self.translation(desc), related=definitions, tree=tree, variables=variables,
                    links=self.links(raw[:135000]), partial=seen >= 4500 or len(raw) > 130000,
                    scalar=node.value, params=sorted(set(re.findall(r"\$([\w]+)(?:\|[^$\n]*)?\$", raw))))

    def expand_call(self, eid, line, key=""):
        row = self.by_id(eid)
        node = self.node(eid)
        for c in node.walk():
            if c.line != line or not c.key or (key and c.key != key):
                continue
            target = self.row("scripted_effects", c.key) or self.row("scripted_triggers", c.key)
            if not target or target["id"] == eid:
                continue
            call_text = self.raw(row)
            params = {p.key: (call_text[p.start:p.end].partition(p.op)[2].strip() if p.children is not None
                              else p.value) for p in c.children or () if p.key}
            variables = {n.key: n.value for n in parse(self.file(row["fid"])["body"], depth=1)
                         if n.key.startswith("@") and n.value and n.line <= line}
            value = substitute(self.raw(target), params, variables)
            return dict(target=self.brief(target), params=params, expanded=value[:120000])
        raise KeyError("这一行没有可展开的脚本调用")
