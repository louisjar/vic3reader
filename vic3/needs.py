"""Join wealth packages to the goods listed under each pop need."""
from __future__ import annotations

import math
import re

from .library import GLYPH


def _number(value):
    """Keep omitted weights and supply bounds distinct from explicit zeroes."""
    try:
        n = float(value)
    except ValueError:
        return None
    if not math.isfinite(n):
        return None
    return int(n) if n.is_integer() else n


def _levels(lib):
    levels = {}
    for row in lib.query("SELECT * FROM entry WHERE cat='buy_packages' ORDER BY id"):
        match = re.fullmatch(r"wealth_(\d+)", row["key"])
        if not match:
            continue
        level = int(match[1])
        package = lib.node(row["id"]).child("goods")
        amounts = {}
        if package:
            for need in package.children or ():
                value = _number(need.value)
                if need.key and value is not None:
                    amounts[need.key] = value

        # Most levels reuse the label and inline icon of an earlier level.
        loc = lib.word(f"STANDARD_OF_LIVING_LEVEL_{level}")
        title = ""
        if loc:
            lang = "zh" if loc["zh"] else "en"
            title = lib.expand(loc[lang], lang)
        glyph = GLYPH.search(title)
        levels[level] = dict(level=level, label=GLYPH.sub("", title).strip(),
                             icon=lib.icons.get(glyph[1], "") if glyph else "",
                             key=row["key"], fid=row["fid"], line=row["line"], last=row["last"],
                             path=lib.file(row["fid"])["path"], amounts=amounts)
    return [levels[level] for level in sorted(levels)]


def guide(lib):
    levels = _levels(lib)
    # Keep script order, then append any references without a matching definition.
    keys = dict.fromkeys(key for key, in lib.query(
        "SELECT key FROM entry WHERE cat='pop_needs' AND key NOT LIKE '@%' ORDER BY id"))
    for level in levels:
        for key in level["amounts"]:
            keys[key] = None

    needs, good_keys = [], {}
    for key in keys:
        node = lib.lookup("pop_needs", key)
        default = node.get("default") if node else ""
        if default:
            good_keys[default] = None
        entries = []
        children = node.children if node else ()
        for entry in children or ():
            good = entry.get("goods")
            if entry.key != "entry" or not good:
                continue
            good_keys[good] = None
            entries.append(dict(goods=good, weight=_number(entry.get("weight")),
                                min=_number(entry.get("min_supply_share")),
                                max=_number(entry.get("max_supply_share"))))
        needs.append(dict(lib.info(key, "pop_needs"), english=lib.label(key, "en"),
                          default=default, entries=entries))
    goods = {key: dict(lib.info(key, "goods"), english=lib.label(key, "en")) for key in good_keys}
    return dict(levels=levels, needs=needs, goods=goods)
