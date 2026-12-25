"""Ordinal law preferences derived from the live scripts."""
from __future__ import annotations

# These pairs name two laws to compare. The client supplies both attitudes.
PAIRS = {
    "governance_principles": ("monarchy", "presidential_republic"),
    "distribution_of_power": ("landed_voting", "universal_suffrage"),
    "bureaucracy": ("hereditary_bureaucrats", "elected_bureaucrats"),
    "economic_system": ("laissez_faire", "command_economy"),
    "trade_policy": ("isolationism", "free_trade"),
    "taxation": ("land_based_taxation", "graduated_taxation"),
    "land_reform": ("serfdom", "peasant_proprietorship"),
    "labor_rights": ("no_workers_rights", "worker_protections"),
    "labour_associations": ("combination_acts", "right_to_associate"),
    "childrens_rights": ("child_labor_allowed", "compulsory_primary_school"),
    "education_system": ("religious_schools", "public_schools"),
    "health_system": ("private_health_insurance", "public_health_insurance"),
    "welfare": ("no_social_security", "old_age_pension"),
    "church_and_state": ("state_religion", "state_atheism"),
    "rights_of_women": ("no_womens_rights", "womens_suffrage"),
    "citizenship": ("national_supremacy", "multicultural"),
    "migration": ("closed_borders", "no_migration_controls"),
    "slavery": ("slave_trade", "slavery_banned"),
    "internal_security": ("secret_police", "guaranteed_liberties"),
    "free_speech": ("outlawed_dissent", "protected_speech"),
    "policing": ("local_police", "militarized_police"),
    "army_model": ("professional_army", "national_militia"),
    "navy_model": ("professional_navy", "merchant_navy"),
    "colonization": ("colonial_exploitation", "no_colonial_affairs"),
    "caste_hegemony": ("hindu_caste_enforced", "affirmative_action"),
    "edo_social_system": ("strict_edo_system", "lax_edo_system"),
}

ORDER = ("strongly_disapprove", "disapprove", "neutral", "approve", "strongly_approve")


def relative(positions, left, right):
    """Compare only ordinal ranks. Neither missing data nor a tie means neutrality."""
    if left not in positions or right not in positions:
        return None
    a, b = (ORDER.index(positions[k][0]) for k in (left, right))
    return "left" if a > b else "right" if a < b else "same"


def build_axes(items, topics):
    axes = {}
    for slug, pair in PAIRS.items():
        group = topics.get("lawgroup_" + slug)
        left, right = ("law_" + suffix for suffix in pair)
        if not group or not {left, right} <= set(group["laws"]):
            continue
        axes[slug] = dict(name=group["name"], left=left, right=right)
    for item in items:
        item["axes"] = {}
        for slug, axis in axes.items():
            side = relative(item["positions"], axis["left"], axis["right"])
            if side:
                item["axes"][slug] = side
    return axes
