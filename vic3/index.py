"""In-memory search index. All script bodies and textures stay in the installation."""
from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import threading
from pathlib import Path

from .dlc import references
from .script import parse

SCHEMA_SQL = """
CREATE TABLE file(id INTEGER PRIMARY KEY, path TEXT UNIQUE, mtime INTEGER, size INTEGER);
CREATE TABLE entry(id INTEGER PRIMARY KEY, cat TEXT, key TEXT, loc TEXT, fid INTEGER,
    line INTEGER, last INTEGER, start INTEGER, stop INTEGER, icon TEXT);
CREATE TABLE words(key TEXT PRIMARY KEY, zh TEXT, en TEXT, path TEXT, line INTEGER) WITHOUT ROWID;
CREATE TABLE alias(key TEXT PRIMARY KEY, target TEXT) WITHOUT ROWID;
CREATE TABLE glyph(key TEXT PRIMARY KEY, icon TEXT) WITHOUT ROWID;
CREATE TABLE dlc_ref(origin INTEGER, pack TEXT, feature TEXT, kind TEXT, line INTEGER, cat TEXT, target TEXT);
CREATE TABLE meta(signature TEXT, version TEXT);
"""
INDEX_SQL = """
CREATE INDEX by_key ON entry(key);
CREATE INDEX by_cat ON entry(cat, key);
CREATE INDEX by_file ON entry(fid, line);
CREATE INDEX by_target ON alias(target);
CREATE INDEX by_dlc_origin ON dlc_ref(origin, target);
CREATE INDEX by_dlc_effect ON dlc_ref(cat, target);
"""
WORD = re.compile(r'^\s*([^\s#"]+?):\d*\s*"((?:[^"\\]|\\.)*)"')
ICON = re.compile(r'(?m)^[ \t]*(?:texture|icon|building_icon|portrait)\s*=\s*"?((?:gfx/)[^"\s{}#]+?\.dds)\b', re.I)
TITLE = re.compile(r'(?m)^[ \t]*title\s*=\s*"?([\w.]+)')


def paths(game):
    """Only game script roots, two languages and the inline icon dictionaries."""
    for root in (game / "common", game / "events", game / "localization", game / "dlc_metadata"):
        for folder, dirs, files in os.walk(root):
            if root.name == "localization" and Path(folder) == root:
                dirs[:] = [d for d in dirs if d in {"simp_chinese", "english", "modifiers", "jomini"}]
            dirs.sort()
            for name in sorted(files):
                if root.name == "localization":
                    if not name.endswith(("_l_simp_chinese.yml", "_l_english.yml")):
                        continue
                elif not name.endswith(".txt"):
                    continue
                yield Path(folder) / name
    yield from sorted((game / "gui").glob("*texticons.gui"))


class Changed(Exception):
    """The game changed after the line numbers were calculated."""


def source_text(game, row):
    path = game / row["path"]
    try:
        stat = path.stat()
        if stat.st_mtime_ns != row["mtime"] or stat.st_size != row["size"]:
            raise Changed()
        return path.read_text("utf-8-sig", errors="replace")
    except FileNotFoundError:
        raise Changed() from None


def party_identity(node):
    """Index the generic name, never the first country-specific name."""
    name, icon = node.child("name"), node.child("icon")
    loc = (name.get("desc") or name.value) if name else ""
    choices = name.child("first_valid") if name else None
    variants = choices.children if choices else None
    for choice in variants or ():
        trigger = choice.child("trigger")
        if choice.key == "desc":
            loc = choice.value
            break
        conditions = trigger.children if trigger else None
        if choice.key == "triggered_desc" and (
                not conditions or (len(conditions) == 1 and trigger.get("always") == "yes")):
            loc = choice.get("desc")
            break
    texture = (icon.get("default") or icon.value) if icon else ""
    return loc or node.key, texture.lstrip("/")


def definitions(path, text):
    parts = path.split("/")
    cat = parts[0] if parts[0] != "common" or len(parts) < 3 else parts[1]
    if cat == "history":
        cat += "/" + parts[2]
    elif cat == "technology":
        cat = parts[2]
    nested = cat.startswith("history/") and cat != "history/global"
    # A party's generic name sits below name / first_valid / triggered_desc / trigger.
    depth = 6 if cat == "parties" else (2 if nested else 1)
    rows = parse(text, depth=depth)
    for root in rows:
        if not root.key:
            continue
        # History files usually wrap country/state scopes in a single container.
        entries = [n for n in root.children or () if ":" in n.key] if nested else []
        for n in entries or [root]:
            if cat == "events" and n.key == "namespace":
                continue
            loc = n.key.partition(":")[2] if ":" in n.key else n.key
            match = ICON.search(text, n.start, min(n.end, n.start + 4096))
            icon = match[1] if match else ""
            if cat == "events":
                title = TITLE.search(text, n.start, n.end)
                loc = title[1] if title else n.key + ".t"
            elif cat == "parties":
                loc, icon = party_identity(n)
            yield cat, n.key, loc, n.line, n.last, n.start, n.end, icon


def add_words(db, path, data):
    lang = "zh" if path.endswith("simp_chinese.yml") else "en"
    # On conflict prefer the Chinese file location, even if English loads later.
    update = "zh=excluded.zh, path=excluded.path, line=excluded.line" if lang == "zh" else "en=excluded.en"
    rows = []
    for line, string in enumerate(data.splitlines(), 1):
        m = WORD.match(string)
        if m:
            value = m[2].replace(r'\"', '"').replace(r"\n", "\n")
            rows.append((m[1], value, path, line))
    db.executemany(f"""INSERT INTO words(key,{lang},path,line) VALUES(?,?,?,?)
        ON CONFLICT(key) DO UPDATE SET {update}""", rows)


def build(db, game, sources, sig, version):
    db.executescript("PRAGMA temp_store=MEMORY;" + SCHEMA_SQL)
    for path, modified, size in sources:
        relative = path.relative_to(game).as_posix()
        body = path.read_text("utf-8-sig", errors="replace")
        if relative.startswith("localization/"):
            add_words(db, relative, body)
        elif relative.startswith("gui/"):
            for n in parse(body):
                if n.key == "texticon":
                    icon = next((x.value for x in n.walk() if x.key == "texture"), "")
                    if n.get("icon") and icon:
                        db.execute("INSERT OR IGNORE INTO glyph VALUES(?,?)", (n.get("icon"), icon))
        else:
            fid = db.execute("INSERT INTO file(path,mtime,size) VALUES(?,?,?)", (relative, modified, size)).lastrowid
            with_dlc = "dlc" in body
            for cat, key, loc, line, last, start, end, icon in definitions(relative, body):
                eid = db.execute("""INSERT INTO entry(cat,key,loc,fid,line,last,start,stop,icon)
                    VALUES(?,?,?,?,?,?,?,?,?)""", (cat, key, loc, fid, line, last, start, end, icon)).lastrowid
                if with_dlc:
                    refs = references(body, start, end, line)
                    db.executemany("INSERT INTO dlc_ref VALUES(?,?,?,?,?,?,?)", ((eid, *ref) for ref in refs))
    # Search pure $key$ aliases under the translated name as well as the script id.
    db.execute("""INSERT INTO alias(key,target) SELECT key,substr(zh,2,length(zh)-2)
        FROM words WHERE zh GLOB '$*$' AND instr(substr(zh,2,length(zh)-2),'$')=0""")
    db.executescript(INDEX_SQL)
    db.execute("INSERT INTO meta VALUES(?,?)", (sig, version))
    db.commit()


def game_version(game):
    try:
        return json.loads((game.parent / "launcher/launcher-settings.json").read_text("utf-8-sig"))["rawVersion"]
    except (OSError, ValueError, KeyError):
        return "本地"


class Index:
    def __init__(self, game):
        self.game = game.resolve()
        if not (self.game / "common/interest_groups").is_dir():
            raise ValueError(f"未找到游戏脚本目录 {self.game / 'common/interest_groups'}")
        self.lock = threading.Lock()
        self.signature = self.db = None

    def refresh(self, force=False):
        with self.lock:
            game = self.game
            version = game_version(game)
            h = hashlib.sha256(version.encode())
            sources = []
            for path in paths(game):
                stat = path.stat()
                item = path, stat.st_mtime_ns, stat.st_size
                sources.append(item)
                h.update(str(item).encode())
            sig = h.hexdigest()
            if sig == self.signature and not force:
                return self.db
            print(f"正在读取 {len(sources)} 个游戏原文件…", flush=True)
            db = sqlite3.connect(":memory:", check_same_thread=False)
            db.row_factory = sqlite3.Row
            build(db, game, sources, sig, version)
            db.execute("PRAGMA query_only=ON")
            self.db, self.signature = db, sig
            return db
