"""Reader-local dictionaries, stored separately from the game's scripts."""
from __future__ import annotations

import json
import os
import tempfile
import threading
from pathlib import Path


class EditConflict(Exception):
    pass


class PersonalEdits:
    def __init__(self, path):
        self.path = Path(path)
        self.lock = threading.Lock()

    def read(self):
        try:
            entries = json.loads(self.path.read_text("utf-8-sig"))
        except FileNotFoundError:
            return {}
        except (OSError, ValueError) as exc:
            raise ValueError(f"无法读取{self.path.name}，请检查文件后刷新。") from exc
        if not isinstance(entries, dict) or not all(isinstance(t, str) for t in entries.values()):
            raise ValueError(f"{self.path.name} 的格式有误，请检查后刷新。")
        return entries

    def _save(self, key, value, previous):
        with self.lock:
            entries = self.read()
            if entries.get(key, "") != previous:
                raise EditConflict("此条目已在其他窗口修改。请刷新页面后再编辑。")
            if value:
                entries[key] = value
            else:
                entries.pop(key, None)
            # Write beside the destination so replacement stays on the same volume.
            body = (json.dumps(entries, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")
            output = tempfile.NamedTemporaryFile(dir=self.path.parent, prefix=".vic3-names-", delete=False)
            try:
                with output:
                    output.write(body)
                    output.flush()
                    os.fsync(output.fileno())
                os.replace(output.name, self.path)
            finally:
                Path(output.name).unlink(missing_ok=True)
            return entries


class NameEdits(PersonalEdits):
    def update(self, db, eid, key, value, previous):
        if not isinstance(eid, int) or not all(isinstance(v, str) for v in (key, value, previous)):
            raise ValueError("请指定条目和名称。")
        row = db.execute("SELECT e.loc FROM entry e JOIN words w ON w.key=e.loc WHERE e.id=?", (eid,)).fetchone()
        if not row or row[0] != key:
            raise ValueError("名称与当前条目不匹配，请刷新后重试。")
        value = value.strip()
        if len(value) > 120 or any(ord(c) < 32 or c in "\u2028\u2029" for c in value):
            raise ValueError("请输入不超过 120 字的单行名称。")
        return self._save(key, value, previous)
