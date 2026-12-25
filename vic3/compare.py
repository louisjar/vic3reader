"""A limited static evaluator for the interest-group setup in Victoria 3."""
from __future__ import annotations

from .dlc import CHECKS, positive_checks
from .script import parse, substitute

EFFECTS = {"set_interest_group_name", "add_ideology", "remove_ideology", "set_ig_trait",
           "add_ruling_interest_group", "remove_ruling_interest_group"}
SLOTS = ("loyal", "happy", "unhappy")
STANCES = {"strongly_approve", "approve", "neutral", "disapprove", "strongly_disapprove"}


def tail(value):
    return value.rsplit(":", 1)[-1]


def combine(op, values):
    """Never turn an unresolved trigger into a match just because it is negated."""
    if op in ("OR", "NOR"):
        value = True if True in values else None if None in values else False
    else:
        value = False if False in values else None if None in values else True
    if op in ("NOT", "NOR", "NAND") and value is not None:
        return not value
    return value


class Model:
    def __init__(self, lib, tag, dlc=True, variables=()):
        self.lib, self.tag, self.dlc = lib, tag, dlc
        self.variables = set(variables)
        self.notes, self.unresolved = [], set()
        self.country = lib.lookup("country_definitions", tag)
        self.history = lib.row("history/countries", "c:" + tag)
        if not self.country or not self.history:
            raise KeyError("没有该国家的开局历史")
        self.cultures = {}
        for key in self.country.items("cultures"):
            data = lib.lookup("cultures", key)
            if data:
                self.cultures[key] = data
        main = next(iter(self.cultures.values()), None)
        self.religion = self.country.get("religion") or (main.get("religion") if main else "")
        self.capital = self.country.get("capital")
        self.laws, self.law_sources, self.tech = {}, {}, set()
        self.groups, self.baseline = {}, {}
        self.traces = {}
        self.defs = {}
        self.all_groups = list(lib.query("SELECT * FROM entry WHERE cat='interest_groups' ORDER BY id"))
        self._regions = {}

    def slot(self, key):
        node = self.lib.lookup("interest_group_traits", key)
        return (node.get("min_approval") or node.get("max_approval") or key) if node else key

    def initialize(self):
        for row in self.all_groups:
            key = row["key"]
            node = self.lib.node(row["id"])
            # The old traits field is deprecated. Use on_enable's fallback branch
            # for the generic country, and keep the field for older versions.
            enable = node.child("on_enable")
            scope = enable.child("ig:" + key) if enable else None
            otherwise = scope.child("else") if scope else None
            traits = [tail(n.value) for n in otherwise.children if n.key == "set_ig_trait"] if otherwise else []
            slots = {self.slot(t): t for t in traits or node.items("traits")}
            ideologies = node.items("ideologies")
            self.baseline[key] = dict(name=key, ideologies=ideologies, traits=slots)
            self.groups[key] = dict(name=key, ideologies=ideologies.copy(), traits=slots.copy(), ruling=False)
            self.traces[key] = []

    def in_region(self, key):
        if key in self._regions:
            return self._regions[key]
        region = self.lib.lookup("geographic_regions", key)
        if not region or not self.capital:
            return None
        states = set(region.items("state_regions"))
        for sr in region.items("strategic_regions"):
            data = self.lib.lookup("strategic_regions", tail(sr))
            if data:
                states.update(data.items("states"))
        result = (self.capital in states) if states else None
        self._regions[key] = result
        return result

    def matches(self, node, ig="", culture="", stack=()):
        k, v = node.key, tail(node.value)
        def inner(group=ig, cu=culture):
            return combine(k, [self.matches(n, group, cu, stack) for n in node.children or ()])

        if k in {"AND", "OR", "NOR", "NOT", "NAND", "owner", "limit", "ROOT", "root", "trigger"}:
            return inner()
        if k == "always":
            return v == "yes"
        if k.startswith("c:"):
            return self.tag == tail(k) and (inner() if node.children is not None else v.lower() in {"root", "this"})
        if k.startswith("cu:"):
            return tail(k) == culture
        if k.startswith("ig:"):
            return tail(k) in self.groups and inner(tail(k))
        if k == "country_has_primary_culture":
            return v in self.cultures
        if k == "country_has_state_religion":
            return v == self.religion if self.religion else None
        if k == "any_primary_culture":
            return combine("OR", [inner(ig, cu) for cu in self.cultures])
        if k in {"has_discrimination_trait", "has_discrimination_trait_group"} and culture:
            cu = self.cultures[culture]
            traits = [cu.get("heritage"), cu.get("language"), *cu.items("traditions")]
            if k == "has_discrimination_trait":
                return v in traits
            return any(t and t.get("trait_group") == v
                       for t in (self.lib.lookup("discrimination_traits", k) for k in traits))
        if k in {"has_law", "has_law_or_variant"}:
            if v in self.laws.values():
                return True
            if k == "has_law_or_variant":
                for active in self.laws.values():
                    law = self.lib.lookup("laws", active)
                    if law and tail(law.get("parent")) == v:
                        return True
            return False
        if k == "has_technology_researched":
            return v in self.tech
        if k == "has_ideology" and ig in self.groups:
            return v in self.groups[ig]["ideologies"]
        if k in CHECKS:
            return self.dlc
        if k in {"has_variable", "has_global_variable"}:
            return v in self.variables
        if k == "is_country_type":
            return self.country.get("country_type") == v
        if k == "is_in_geographic_region":
            return self.in_region(v)
        if k == "was_formed_from":
            return False
        if k == "exists" and node.value.startswith("c:"):
            return bool(self.lib.row("history/countries", node.value))
        if k not in stack and len(stack) < 8 and v in {"yes", "no"}:
            trigger = self.lib.lookup("scripted_triggers", k)
            if trigger:
                result = combine("AND", [self.matches(n, ig, culture, stack + (k,)) for n in trigger.children or ()])
                return result if v == "yes" or result is None else not result
        return None

    def reason(self, node):
        k, v = node.key, tail(node.value)
        if node.children is not None:
            parts = [self.reason(n) for n in node.children]
            if k == "NOT" and len(parts) == 1:
                if parts[0].startswith("已设置"):
                    return "未设置" + parts[0][3:]
                if parts[0].startswith("实行"):
                    return "未" + parts[0]
            result = (" 或 " if k in {"OR", "NOR"} else " 且 ").join(parts)
            if k in {"NOT", "NOR"}:
                return "非（" + result + "）"
            return result
        if k.startswith("c:"):
            return "国家为" + self.lib.label(tail(k))
        if k.startswith("cu:"):
            return "文化为" + self.lib.label(tail(k))
        if k in CHECKS:
            return "启用《" + self.lib.pack_name(v) + "》"
        names = {"country_has_primary_culture": "主流文化包含", "country_has_state_religion": "国教为",
                 "has_ideology": "拥有", "has_law": "实行", "has_law_or_variant": "实行",
                 "has_discrimination_trait": "文化特质为", "has_discrimination_trait_group": "文化特质组为",
                 "has_variable": "已设置 ", "has_technology_researched": "已研究",
                 "is_in_geographic_region": "首都位于", "is_country_type": "国家类型为"}
        if k == "country_has_monarchy_law":
            return "实行君主制" if v == "yes" else "未实行君主制"
        return names[k] + self.lib.label(v) if k in names else f"{k} {node.op} {node.value}"

    def source(self, row, n):
        file = self.lib.file(row["fid"])
        return dict(fid=row["fid"], path=file["path"], line=n.line, last=n.last, id=row["id"])

    def apply(self, n, row, ig, conditions):
        k, value = n.key, tail(n.value)
        group = self.groups[ig]
        if k == "add_ideology":
            if value in group["ideologies"]:
                return
            group["ideologies"].append(value)
        elif k == "remove_ideology":
            if value not in group["ideologies"]:
                return
            group["ideologies"].remove(value)
        elif k == "set_interest_group_name":
            if value == group["name"]:
                return
            group["name"] = value
        elif k == "set_ig_trait":
            slot = self.slot(value)
            if group["traits"].get(slot) == value:
                return
            group["traits"][slot] = value
        else:
            group["ruling"] = k == "add_ruling_interest_group" and value == "yes"
        trace = dict(self.source(row, n), action=k, key=value, stage=row["cat"],
                     reason="，".join(self.reason(c) for c in conditions))
        trace["dlc"] = list(dict.fromkeys(self.lib.pack_name(feature)
                                           for c in conditions for feature in positive_checks(c)))
        trace["laws"] = [dict(self.law_sources[tail(t.value)], name=self.lib.label(tail(t.value)))
                         for limit in conditions for t in limit.walk()
                         if t.key in {"has_law", "has_law_or_variant"} and tail(t.value) in self.laws.values()
                         and tail(t.value) in self.law_sources]
        self.traces[ig].append(trace)

    def execute(self, nodes, row, phase, ig="", conditions=(), stack=()):
        """Follow a true if/else_if branch once, preserving subsequent independent if blocks."""
        taken = False
        for n in nodes or ():
            k, v = n.key, tail(n.value)
            if k == "limit":
                continue
            if k in {"if", "else_if", "else"}:
                if k == "if":
                    taken = False
                if taken:
                    continue
                limit = n.child("limit")
                found = self.matches(limit, ig) if limit else True
                if found is None:
                    taken = True
                    self.unresolved.add(self.reason(limit))
                elif found:
                    taken = True
                    self.execute(n.children, row, phase, ig, conditions + ((limit,) if limit else ()), stack)
            elif phase == "setup" and k == "activate_law":
                law = self.lib.lookup("laws", v)
                if law:
                    self.laws[tail(law.get("group", v))] = v
                    self.law_sources[v] = self.source(row, n)
            elif phase == "setup" and k == "add_technology_researched":
                self.tech.add(v)
            elif phase == "setup" and k == "set_state_religion":
                self.religion = v
            elif phase == "setup" and k == "set_variable":
                self.variables.add(n.get("name") or v)
            elif k.startswith("ig:") and tail(k) in self.groups and phase != "setup":
                self.execute(n.children, row, phase, tail(k), conditions, stack)
            elif k == "every_interest_group" and phase != "setup":
                limit = n.child("limit")
                for group in self.groups:
                    if not limit or self.matches(limit, group):
                        self.execute(n.children, row, phase, group, conditions + ((limit,) if limit else ()), stack)
            elif k in EFFECTS and ig and phase != "setup":
                self.apply(n, row, ig, conditions)
            elif phase in {"setup", "country"} and k not in stack and len(stack) < 8:
                target = self.lib.row("scripted_effects", k)
                if not target:
                    continue
                text = self.lib.raw(target)
                if not any(x in text for x in (EFFECTS if phase == "country" else
                            ("activate_law", "add_technology_researched", "set_state_religion"))):
                    continue
                params = {p.key: p.value for p in n.children or ()}
                call = parse(substitute(text, params, {}), line=target["line"])[0]
                self.execute(call.children, target, phase, ig, conditions, stack + (k,))

    def evaluate(self):
        self.initialize()
        history = self.lib.node(self.history["id"])
        self.execute(history.children, self.history, "setup")
        if "lawgroup_slavery" not in self.laws and self.lib.row("laws", "law_slavery_banned"):
            self.laws["lawgroup_slavery"] = "law_slavery_banned"
            self.notes.append("开局未指定奴隶制法律，按禁止奴隶制推算。")
        for row in self.all_groups:
            on_enable = self.lib.node(row["id"]).child("on_enable")
            if on_enable:
                self.execute(on_enable.children, row, "enable")
        self.execute(history.children, self.history, "country")
        for row in self.lib.query("SELECT * FROM entry WHERE cat='history/global' ORDER BY id"):
            for n in self.lib.node(row["id"]).children or ():
                if n.key not in {"every_country", "c:" + self.tag}:
                    continue
                if not any(c.key in EFFECTS for c in n.walk()):
                    continue
                limit = n.child("limit")
                matched = self.matches(limit) if limit else True
                if matched:
                    self.execute(n.children, row, "global", conditions=(limit,) if limit else ())
                elif matched is None:
                    self.unresolved.add(self.reason(limit))
        return self.result()

    def definition(self, key, cat=None):
        if key not in self.defs:
            self.defs[key] = self.lib.info(key, cat)
        return key

    def stances(self, key):
        node = self.lib.lookup("ideologies", key)
        return {n.key: n.value for n in node.walk() if n.key.startswith("law_") and n.value in STANCES} if node else {}

    def result(self):
        groups = []
        for row in self.all_groups:
            key = row["key"]
            before, after = self.baseline[key], self.groups[key]
            changes = []
            for kind in ("name", "ideologies", "traits"):
                x, y = before[kind], after[kind]
                if kind == "name":
                    x, y = [x], [y]
                elif kind == "traits":
                    slots = list(dict.fromkeys((*SLOTS, *x, *y)))
                    x = [x[s] for s in slots if s in x]
                    y = [y[s] for s in slots if s in y]
                for part in x + y:
                    self.definition(part)
                minus = [p for p in x if p not in y]
                plus = [p for p in y if p not in x]
                if minus or plus:
                    # Tag the affected field only. One IG can have a base-game
                    # ideology change and a DLC trait change at the same time.
                    origins = {t["key"]: t["dlc"] for t in self.traces[key]}
                    packs = list(dict.fromkeys(p for k in minus + plus for p in origins.get(k, ())))
                    changes.append(dict(kind=kind, minus=minus, plus=plus, dlc=packs))
            # Compare individual ideology scripts, without assuming an engine-specific
            # way of combining multiple ideologies into one IG opinion.
            opinions = []
            removed = [k for k in before["ideologies"] if k not in after["ideologies"]]
            added = [k for k in after["ideologies"] if k not in before["ideologies"]]
            for old, new in zip(removed, added):
                a, b = self.stances(old), self.stances(new)
                diffs = [[self.definition(law, "laws"), a.get(law), b.get(law)]
                         for law in dict.fromkeys((*a, *b)) if a.get(law) != b.get(law)]
                if diffs:
                    opinions.append(dict(old=old, new=new, laws=diffs))
            groups.append(dict(key=key, before=before, after=after, changes=changes,
                               sources=self.traces[key], opinions=opinions))
        groups.sort(key=lambda g: (-len(g["changes"]), -sum(len(c["plus"]) + len(c["minus"]) for c in g["changes"])))
        return dict(country=self.lib.info(self.tag, "country_definitions"), history=self.lib.brief(self.history),
                    cultures=[self.lib.info(k, "cultures") for k in self.cultures],
                    religion=self.lib.info(self.religion, "religions"), groups=groups, defs=self.defs,
                    laws=[dict(self.lib.info(k, "laws"), source=self.law_sources.get(k)) for k in self.laws.values()],
                    notes=self.notes + ["无法静态判断，已跳过该分支：" + r for r in sorted(self.unresolved)])
