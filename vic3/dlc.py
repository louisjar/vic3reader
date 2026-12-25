"""DLC provenance. Only explicit tags, conditions and scoped effects are indexed."""
from __future__ import annotations

import re

from .script import parse

# Script feature switches are engine identifiers, not localization keys.
# Keep IDs here, and read display names from the client's localization.
FEATURES = {
    "dlc004": ("voice_of_the_people_content", "agitators", "regional_exile_pools"),
    "dlc006": ("voice_of_the_people_preorder",),
    "dlc008": ("rp1_content",),
    "dlc010": ("ep1_content", "ep1_cosmetics", "power_bloc_features", "lobbies",
               "subject_and_bloc_actions", "foreign_investment"),
    "dlc011": ("ip2_content",),
    "dlc013": ("mp1_content", "mp1_treaties", "mp1_charter_companies", "mp1_prestige_goods"),
    "dlc014": ("ip3_content",),
    "dlc016": ("ip4_content",),
    "dlc018": ("ep2_content", "ship_designer"),
    "dlc019": ("ip5_content", "IP5"),
}
PACK = {feature: key for key, features in FEATURES.items() for feature in features}
CHECKS = {"has_dlc_feature", "has_gameplay_dlc", "has_cosmetic_dlc", "has_dlc"}
SCAN = re.compile(r"\b(?:dlc|has_dlc_feature|has_gameplay_dlc|has_cosmetic_dlc|has_dlc)\s*=")
TARGETS = {
    "add_ideology": "ideologies", "remove_ideology": "ideologies",
    "set_ideology": "ideologies", "set_core_ideology": "ideologies",
    "set_ig_trait": "interest_group_traits", "activate_law": "laws",
    "add_technology_researched": "technologies",
}


def positive_checks(node):
    """Only propagate direct positive conditions, never NOT or alternatives."""
    if node.key in CHECKS and node.value and node.op == "=":
        yield node.value
    elif node.key in {"limit", "trigger", "AND", "owner", "ROOT", "root", "is_shown", "possible"}:
        for child in node.children or ():
            yield from positive_checks(child)


def references(text, start, end, line):
    """Yield (pack, feature, kind, line, target category, target key) within one definition."""
    if not SCAN.search(text, start, end):
        return
    root = parse(text[start:end], line=line)[0]
    tags = {}
    for item in root.children or ():
        if item.key == "dlc":
            for key in [item.value] if item.value else [x.value for x in item.children or ()]:
                if key:
                    tags[key] = key
                    yield key, key, "tag", item.line, "", ""
        elif item.key in {"trigger", "is_shown", "possible"}:
            for feature in positive_checks(item):
                key = PACK.get(feature, feature)
                tags.setdefault(key, feature)

    def visit(node, scope):
        if node.key in CHECKS and node.value:
            yield PACK.get(node.value, node.value), node.value, "check", node.line, "", ""
        if scope and node.key in TARGETS and node.value:
            target = node.value.rsplit(":", 1)[-1]
            for key, feature in scope.items():
                yield key, feature, node.key, node.line, TARGETS[node.key], target
        if node.children:
            limit = node.child("limit")
            if limit:
                scope = dict(scope)
                for feature in positive_checks(limit):
                    scope.setdefault(PACK.get(feature, feature), feature)
            for child in node.children:
                yield from visit(child, scope)

    yield from visit(root, tags)
