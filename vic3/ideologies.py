"""Reader annotations are separate from the game's names, descriptions and law stances."""
from __future__ import annotations

import re
from collections import defaultdict

from .compare import STANCES, tail
from .names import PersonalEdits
from .spectra import build_axes

# One primary reading theme per family. These are editorial cross-references to
# identifiers, never the source of a law preference, localized name or assignment.
THEMES = [
    ("power", "王权与统治", "谁有资格统治，王朝、贵族还是地方精英？", """
        paternalistic republican_paternalistic scholar_paternalistic junker_paternalistic
        papal_paternalistic japan_paternalistic magnatial oligarchic autocratic
        absolutist royalist carlist carlist_ig miguelist orleanist legitimist bonapartist
        tsarist tsarist_constitutional bakufu tokugawa_loyalist despotic_utopian
    """),
    ("vote", "宪政与选举", "谁能投票，政府要向谁负责？", """
        constitutionalist republican liberal_republican radical reformer populist
        meritocratic plutocratic moderantist cartist jacksonian_democrat
    """),
    ("rights", "自由与平权", "哪些人享有公民权、言论自由和家庭自主权？", """
        liberal liberal_modern egalitarian egalitarian_modern humanitarian humanitarian_royalist
        feminist feminist_ig patriarchal patriarchal_suffrage anti_slavery pro_slavery
        pro_slavery_colonial abolitionist slaver slave_revolt universalist universalist_modern
    """),
    ("trade", "市场与贸易", "市场由谁调节，公共服务由谁付费？", """
        laissez_faire interventionist individualist market_liberal protectionist mercantile
        malthusian isolationist
    """),
    ("land", "土地与等级", "土地归谁，谁承担劳役和赋税？", """
        agrarian agrarian_jeffersonian particularist land_reformer hierarchical hierarchic
        japan_hierarchic russian_patriarchal spiritual
    """),
    ("labor", "劳工与社会主义", "工人如何组织，生产资料由谁掌握？", """
        proletarian communist state_socialist socialist revolutionary_socialist labor
        internationalist anarchist vanguardist utopian luddite anti_communist
    """),
    ("faith", "宗教与公共生活", "宗教应在政府、学校和医院中扮演什么角色？", """
        pious moralist montenegrin_moralist papal_moralist confucian shinto_moralist
        russian_patriarch orthodox_patriarch buddhist_moralist hindu_moralist
        hindu_moralist_british_india sikh_moralist oriental_orthodox_patriarch
        heavenly_kingdom_theocratic ibadi_shura ibadi_imamate theocrat anti_clerical
        materialist corporatist integralist traditionalist traditionalist_minoritarian
    """),
    ("force", "军队与治安", "军队怎么组织，政府可以用多大力量维护秩序？", """
        jingoist loyalist militarist patriotic pacifist disciplinarian militant defensist
        caudillismo sikh_militancy military_absolutist liberal_praetorian
        conservative_praetorian authoritarian fascist
    """),
    ("nation", "民族与自治", "谁属于这个国家，哪些群体要求自治？", """
        reactionary austrian_hegemony colonialist sovereignist enclavist ethno_nationalist
        national_liberal pluralist cossack mitogaku shojoi
        meiji_restorationist_movement_shojoi meiji_restorationist_movement_daijoi
    """),
    ("reform", "改革与治国", "社会该怎样改革，官员和专家应有多少决定权？", """
        managerial technocratic positivist utilitarian utilitarian_millian modernizer
        regenerator ilustrado rangaku nihilist
    """),
    ("none", "无独立立场", "这些人物定义没有单独列出法律态度。", "child moderate"),
]

FAMILIES = {key: slug for slug, _, _, keys in THEMES for key in keys.split()}

# Short memory aids, identified as reader notes in the UI. Detailed judgments
# are always displayed from the current game files, including explicit neutral.
NOTES = {
    "paternalistic": "谁来治国？让地主和贵族掌权",
    "republican_paternalistic": "把政体和选民分开看。缙绅主义者支持总统共和制，也希望把选票留给地主。和主张君主制的士绅主义者只差一个字。",
    "republican": "在政体上最偏好总统共和制，在选举上同时支持资格性选举制和普选制。人物版并没有直接列出这些选举态度。",
    "hierarchic": "谁交税、谁种地？维持旧等级",
    "patriarchal": "谁在家中说了算？限制女性权利",
    "jingoist": "对外扩张，偏好职业军队",
    "loyalist": "让国家有税可收、有官可用",
    "militarist": "靠强军、警察和审查维持秩序",
    "pious": "让教会办学，让慈善组织办医",
    "moralist": "让国教和君主维护道德秩序",
    "plutocratic": "让财产决定政治话语权",
    "laissez_faire": "让市场做主，促进自由贸易",
    "individualist": "教育、医疗和养老更多靠个人",
    "liberal": "保障公民自由，限制秘密警察",
    "anti_clerical": "政教分离，削弱教会办学的影响",
    "constitutionalist": "扩大选举，也能接受君主制",
    "anti_slavery": "反对蓄奴，也反对农奴制",
    "reactionary": "维护旧秩序，限制移民",
    "meritocratic": "凭资格参政，反对官职世袭",
    "patriotic": "用国民警卫队和专职警察保秩序",
    "agrarian": "让农民拥有自己耕种的土地",
    "particularist": "地方自治，偏好民兵",
    "isolationist": "限制外贸和移民，减少海外扩张",
    "egalitarian": "打破身份壁垒，让儿童接受教育",
    "populist": "扩大选举权，让工人参与决策",
    "proletarian": "争取劳动保障、养老金和工人所有权",
    "moderantist": "西班牙地主可以既拥护君主，又支持地产投票。和家长式主义者相比，尤其留意自由贸易与独裁制。",
    "moderate": "这是人物的温和立场。西班牙地主的“温和派”另有一套法律主张。",
    "carlist_ig": "与温和派都拥护君主。区分两者时，看看谁更支持独裁制，谁更支持地产投票。",
    "pro_slavery": "对照同名的殖民地版本，重点看奴隶贸易和殖民地奴隶制。",
    "pro_slavery_colonial": "西班牙开局地主获得的版本。它支持殖民地奴隶制，却反对奴隶贸易。",
    "liberal_praetorian": "把干预政治的军人放到选举问题上看。它支持资格性选举制，却反对普选制。",
    "liberal_leader": "人物版明确表态支持普选制。集团版的自由主义者主要谈公民自由。",
    "jingoist_leader": "和军队的基础版比较，两者对职业军队和大规模征兵的偏好顺序不同。",
    "anti_slavery_movement": "与集团版对比，运动版还明确写了坚决支持禁止蓄奴。",
}

VARIANTS = {
    "pro_slavery": "常规",
    "pro_slavery_colonial": "殖民地",
    "pro_slavery_movement": "常规",
    "pro_slavery_colonial_movement": "殖民地",
    "anti_slavery_movement": "废奴运动",
    "slave_revolt_movement": "奴隶起义",
    "hindu_moralist": "常规",
    "hindu_moralist_british_india": "英属印度",
    "tsarist_constitutional_movement": "立宪",
}


def technology_effects(lib):
    """Direct actions only. A reference is not proof its enclosing limits are met."""
    actions = {"set_ideology", "set_core_ideology", "add_ideology", "remove_ideology"}
    effects = defaultdict(list)
    for row in lib.query("SELECT * FROM entry WHERE cat='technologies' ORDER BY id"):
        if "ideology" not in lib.raw(row):
            continue
        on_researched = lib.node(row["id"]).child("on_researched")
        if not on_researched:
            continue
        for n in on_researched.walk():
            if n.key in actions:
                effects[tail(n.value)].append(dict(id=row["id"], name=lib.label(row["key"]),
                    line=n.line, fid=row["fid"], path=lib.file(row["fid"])["path"], action=n.key))
    return effects


def theme_for(key):
    root = re.sub(r"_\d+$", "", key.removeprefix("ideology_"))
    root = re.sub(r"_(?:movement|leader)$", "", root)
    return FAMILIES.get(root, "other")


def ideology_changes(lib):
    """Keep the execution scopes of ideology changes, in the same tree format as entry details."""
    markers = ("add_ideology", "ig_ideology_towards_", "interest_group_transform_into_nomenklatura")
    actions = {"add_ideology", "remove_ideology", "has_journal_entry", "set_ideology",
               "interest_group_transform_into_nomenklatura"}

    def changes(node):
        for child in node.children or ():
            if child.key in {"show_as_tooltip", "limit", "trigger"}:
                continue
            if child.children is not None:
                branch = list(changes(child))
                if branch:
                    yield [child.key, child.op, child.value, child.line, child.last, branch]
            elif child.key in actions or child.key.startswith("ig_ideology_towards_"):
                yield [child.key, child.op, child.value, child.line, child.last]

    rows = lib.query("""SELECT e.*, f.path FROM entry e JOIN file f ON f.id=e.fid
                        WHERE cat IN ('interest_groups','history/countries','history/global','technologies',
                            'journal_entries','events','scripted_effects','decisions','scripted_buttons',
                            'laws','amendments','character_interactions','on_actions') ORDER BY e.id""")
    for row in rows:
        raw = lib.raw(row)
        if row["cat"] == "character_interactions":
            if "je_divided_monarchists" not in raw or "set_ideology" not in raw:
                continue
        elif not any(m in raw for m in markers):
            continue
        tree = list(changes(lib.node(row["id"])))
        if tree:
            yield dict(lib.brief(row), path=row["path"], tree=tree)


def leader_rules(lib, items):
    """Read only leader eligibility and the location of the weight, in the entry tree format."""
    rules = {}

    def packed(node):
        field = [node.key, node.op, node.value, node.line, node.last]
        if node.children is not None and node.key != "interest_group_leader_weight":
            field.append([packed(child) for child in node.children])
        return field

    def include(row):
        root = lib.node(row["id"])
        fields = root.children or ()
        if row["cat"] == "ideologies":
            if root.child("interest_group_leader_weight") is None:
                return
            fields = [n for n in fields if n.key in {"country_trigger", "interest_group_leader_trigger",
                                                     "interest_group_leader_weight"}]
            trigger = root.child("interest_group_leader_trigger")
        else:
            trigger = root
        rules[root.key] = dict(fid=row["fid"], path=lib.file(row["fid"])["path"],
                               line=root.line, last=root.last, tree=[packed(n) for n in fields])
        if trigger:
            for n in trigger.walk():
                if n.value in ("yes", "no") and n.key not in rules:
                    target = lib.row("scripted_triggers", n.key)
                    if target:
                        include(target)

    for item in items:
        if item["role"] == "person":
            include(item)
    return rules


def law_catalog(lib):
    """Preserve the order and memberships declared by the game, including special laws."""
    topics, laws = {}, {}
    for row in lib.query("SELECT * FROM entry WHERE cat='law_groups' ORDER BY id"):
        category = lib.node(row["id"]).get("law_group_category") or "other"
        topics[row["key"]] = dict(lib.brief(row), category=category.upper(), laws=[])
    for row in lib.query("SELECT * FROM entry WHERE cat='laws' ORDER BY id"):
        node = lib.node(row["id"])
        group = node.get("group")
        if not group:
            continue
        if group not in topics:
            topics[group] = dict(key=group, name=lib.label(group), category="OTHER", laws=[])
        laws[row["key"]] = dict(lib.brief(row), group=group, parent=node.get("parent"))
    for key, law in laws.items():
        topics[law["group"]]["laws"].append(key)
    return topics, laws


def ideology_groups(lib):
    groups = []
    owners = defaultdict(list)
    for row in lib.query("SELECT * FROM entry WHERE cat='interest_groups' ORDER BY id"):
        group = lib.brief(row)
        group["base"] = lib.node(row["id"]).items("ideologies")
        for key in group["base"]:
            owners[key].append(group["key"])
        groups.append(group)
    return groups, owners


def is_group_base(node, owners):
    return node.key in owners and node.get("character_ideology") != "yes"


class VariantBindings(PersonalEdits):
    """Only non-base ideologies can point to game-defined group bases."""

    def update(self, lib, eid, key, value, previous):
        if type(eid) is not int or not all(isinstance(v, str) for v in (key, value, previous)):
            raise ValueError("请指定要绑定的意识形态和集团基础。")
        source = lib.row("ideologies", key)
        if not source or source["id"] != eid:
            raise ValueError("意识形态与当前条目不匹配，请刷新后重试。")
        _, owners = ideology_groups(lib)
        if is_group_base(lib.node(eid), owners):
            raise ValueError("集团基础不能绑定到其他意识形态。")
        if value:
            target = lib.lookup("ideologies", value)
            if not target or not is_group_base(target, owners):
                raise ValueError("请选择游戏中已有的集团基础意识形态。")
        return self._save(key, value, previous)


def guide(lib):
    effects = technology_effects(lib)
    groups, owners = ideology_groups(lib)

    items = []
    topics, laws = law_catalog(lib)
    rows = lib.query("""SELECT e.*,f.path FROM entry e JOIN file f ON f.id=e.fid
                        WHERE e.cat='ideologies' ORDER BY e.id""")
    for row in rows:
        node = lib.node(row["id"])
        key = node.key
        filename = row["path"].rsplit("/", 1)[-1].lower()
        if is_group_base(node, owners):
            role = "base"
        elif node.get("character_ideology") == "yes":
            role = "person"
        elif "movement" in filename or "_movement" in key:
            role = "movement"
        elif "_ig_" in filename or "_rlit_" in filename:
            role = "extra"
        else:
            role = "other"
        positions = {}
        for block in node.children or ():
            if not block.key.startswith("lawgroup_"):
                continue
            if block.key not in topics:
                topics[block.key] = dict(key=block.key, name=lib.label(block.key), category="OTHER", laws=[])
            for law in block.children or ():
                if law.value not in STANCES or not law.key.startswith("law_"):
                    continue
                if law.key not in laws:
                    laws[law.key] = dict(lib.info(law.key, "laws"), group=block.key, parent="")
                    topics[block.key]["laws"].append(law.key)
                positions[law.key] = [law.value, law.line]
        items.append(dict(lib.brief(row, labels=True), role=role, theme=theme_for(key),
                          owners=owners.get(key, []), positions=positions,
                          variant=VARIANTS.get(key.removeprefix("ideology_"), ""),
                          effects=effects.get(key, []),
                          note=NOTES.get(key.removeprefix("ideology_"), ""),
                          english=lib.label(key, "en"), filename=filename))
    themes = [dict(key=k, name=title, question=q) for k, title, q, _ in THEMES]
    themes.append(dict(key="other", name="待归类", question="这条定义还没有阅读备注，可直接查看脚本。"))
    axes = build_axes(items, topics)
    categories = dict.fromkeys(t["category"] for t in topics.values())
    return dict(items=items, groups=groups, laws=laws, topics=topics, themes=themes,
                ideologyChanges=list(ideology_changes(lib)), leaderRules=leader_rules(lib, items),
                lawCategories={key: lib.label(key) for key in categories}, axes=axes)
