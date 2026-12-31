"""Read political movements, their categories and the game's support hints."""
from __future__ import annotations


def guide(lib):
    def optional_label(key):
        word = lib.word(key)
        return lib.label(key) if word and word["zh"] else ""

    def entries(category):
        for row in lib.query("SELECT * FROM entry WHERE cat=? AND key NOT LIKE '@%' ORDER BY id", (category,)):
            # Use the same ordered tree and source lines as the script panel.
            detail = lib.detail(row["id"])
            item = dict(lib.brief(row), path=detail["path"], tree=detail["tree"])
            if category == "political_movements":
                item.update(links=detail["links"], english=(detail["text"] or {}).get("english", ""),
                            short=optional_label(row["key"] + "_short"),
                            alias=optional_label(row["key"] + "_name"))
            elif category == "political_movement_pop_support":
                # These are UI hints. Support triggers and weights live on the movement.
                label = next((f[2] for f in detail["tree"] if f[0] == "name"), "")
                item["label"] = lib.label(label) if label else item["name"]
            yield item

    return dict(movements=list(entries("political_movements")),
                categories=list(entries("political_movement_categories")),
                factors=list(entries("political_movement_pop_support")))
