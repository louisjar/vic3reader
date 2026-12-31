"""Loopback-only Victoria 3 resource reader."""
from __future__ import annotations

import argparse
import http.client
import json
import os
import re
import socket
import sys
import threading
import time
import traceback
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from vic3.compare import Model
from vic3.dds import png
from vic3.ideologies import VariantBindings, guide
from vic3.index import Changed, Index
from vic3.library import Library
from vic3.movements import guide as movement_guide
from vic3.names import EditConflict, NameEdits
from vic3.needs import guide as needs_guide

ROOT = Path(__file__).resolve().parent
DEFAULT = r"F:\steam\steamapps\common\Victoria 3"
STATIC = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"),
          "/ideas.js": ("ideas.js", "text/javascript"), "/ideas.css": ("ideas.css", "text/css"),
          "/app.css": ("app.css", "text/css"), "/mark.svg": ("mark.svg", "image/svg+xml"),
          "/facade.svg": ("facade.svg", "image/svg+xml")}


def game_root(path):
    root = Path(path).expanduser().resolve()
    return root / "game" if (root / "game/common").is_dir() else root


def icon_path(game, name):
    if not re.fullmatch(r"gfx/[\w .()/+'-]+\.dds", name, re.I):
        raise KeyError("图标路径无效")
    path = (game / name).resolve()
    if not path.is_relative_to(game / "gfx") or not path.is_file():
        raise KeyError("图标不存在")
    return path


def api(lib, route, args):
    def number(key):
        return min(max(0, int(args.get(key, 0))), 10000000)

    q = args.get("q", "").strip()[:240]
    cat = args.get("cat", "")[:120]
    page = number("page")
    if route == "/api/meta":
        return dict(lib.meta(), needsApi=True, movementsApi=True)
    if route == "/api/ideas":
        return guide(lib)
    if route == "/api/needs":
        return needs_guide(lib)
    if route == "/api/movements":
        return movement_guide(lib)
    if route == "/api/compare":
        tag = args.get("tag", "SPA").upper()
        variables = re.findall(r"\w+", args.get("vars", "")[:400])
        return Model(lib, tag, args.get("dlc", "1") == "1", variables).evaluate()
    if route == "/api/search":
        mode = args.get("mode", "")
        if mode == "text":
            return lib.fulltext(q, cat, page)
        if mode == "loc":
            return lib.search_words(q, page)
        return lib.search(q, cat, page)
    if route == "/api/entry":
        return lib.detail(number("id"))
    if route == "/api/source":
        return lib.source(number("fid"), number("line"))
    if route == "/api/call":
        return lib.expand_call(number("id"), number("line"), args.get("key"))
    if route == "/api/refs":
        row = lib.by_id(number("id"))
        return lib.fulltext(row["key"], "", page, row)
    if route == "/api/loc":
        key = args.get("key", "")
        entry = lib.row(None, key)
        return dict(value=lib.translation(key), desc=lib.translation(key + "_desc"),
                    entry=lib.brief(entry) if entry else None)
    if route == "/api/resolve":
        saved = json.loads(args.get("items", "[]"))
        if not isinstance(saved, list) or len(saved)>50:
            raise ValueError("收藏项无效")
        result = []
        for item in saved:
            if not isinstance(item, list) or len(item)!=2 or not all(isinstance(x,str) for x in item):
                raise ValueError("收藏项无效")
            cat, key = item
            row = lib.row(cat, key)
            if row:
                result.append(lib.brief(row, labels=True))
            else:
                result.append(dict(cat=cat, key=key, name=lib.label(key) if cat=="loc" else "定义已移除"))
        return result
    raise KeyError("没有这个接口")


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64
    # SO_REUSEADDR can let two Windows listeners share the same address.
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()

    def __init__(self, index, port, names_path=ROOT / "我的译名.json", variants_path=ROOT / "我的变体.json"):
        super().__init__(("127.0.0.1", port), Request)
        self.index = index
        self.names = NameEdits(names_path)
        self.variants = VariantBindings(variants_path)
        self.last_activity = time.monotonic()
        self.url = f"http://127.0.0.1:{self.server_port}"


class Request(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data, mime="application/json; charset=utf-8", status=200):
        if not isinstance(data, bytes):
            data = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        # Only the reader's personal dictionaries are writable.
        host = self.headers.get("Host")
        port = self.server.server_port
        if self.path not in ("/api/name", "/api/variant"):
            return self.reply({"error": "没有这个接口"}, status=404)
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}") or self.headers.get("Origin") != "http://" + host:
            return self.reply({"error": "仅允许阅读器页面保存修改"}, status=403)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8192 or self.headers.get_content_type() != "application/json":
                raise ValueError("保存请求格式有误。")
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                raise ValueError("保存请求格式有误。")
            db = self.server.index.db
            if db is None or payload.get("v") != db.execute("SELECT signature FROM meta").fetchone()[0][:12]:
                raise EditConflict("游戏文件已变化，请刷新后重试。")
            args = (payload.get("id"), payload.get("key"), payload.get("value"), payload.get("previous"))
            if self.path == "/api/variant":
                lib = Library(db, self.server.index.game)
                try:
                    result = {"variantBindings": self.server.variants.update(lib, *args)}
                finally:
                    lib.clear_caches()
            else:
                result = {"names": self.server.names.update(db, *args)}
            self.server.last_activity = time.monotonic()
            self.reply(result)
        except Changed:
            self.reply({"error": "游戏文件已更新，请重新扫描。"}, status=409)
        except EditConflict as error:
            self.reply({"error": str(error)}, status=409)
        except (ValueError, OverflowError) as error:
            self.reply({"error": str(error)}, status=400)
        except OSError:
            self.reply({"error": "未能保存，请检查阅读器目录的写入权限。"}, status=500)

    def do_GET(self):
        try:
            self.dispatch()
        except (ConnectionError, TimeoutError):
            pass
        except Changed:
            self.reply({"error": "游戏文件已更新，请重新扫描。"}, status=409)
        except (KeyError, FileNotFoundError) as error:
            self.reply({"error": str(error)}, status=404)
        except (ValueError, OverflowError) as error:
            self.reply({"error": str(error)}, status=400)
        except Exception:
            traceback.print_exc()
            self.reply({"error": "无法读取该资源，请重新扫描后再试。"}, status=500)

    def dispatch(self):
        port = self.server.server_port
        if self.headers.get("Host") not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return self.reply({"error": "仅允许本机访问"}, status=403)
        if self.headers.get("Sec-Fetch-Site") == "cross-site" and self.path != "/":
            return self.reply({"error": "仅允许同源读取"}, status=403)
        self.server.last_activity = time.monotonic()
        url = urlsplit(self.path)
        route = url.path
        if route in STATIC:
            path, mime = STATIC[route]
            return self.reply((ROOT / "web" / path).read_bytes(), mime + "; charset=utf-8")
        args = {k: v[0] for k, v in parse_qs(url.query, max_num_fields=16).items()}
        index = self.server.index
        if route == "/api/status":
            return self.reply({"vic3reader": str(index.game), "root": str(ROOT)})
        if route == "/api/icon":
            return self.reply(png(icon_path(index.game, args.get("path", ""))), "image/png")
        db = index.refresh(force=args.get("rescan")=="1") if route == "/api/meta" or index.db is None else index.db
        if args.get("v") and args["v"] != db.execute("SELECT signature FROM meta").fetchone()[0][:12]:
            raise Changed()
        lib = Library(db, index.game)
        names_error = ""
        if route in ("/api/meta", "/api/search"):
            try:
                lib.names = self.server.names.read()
            except ValueError as error:
                names_error = str(error)
        try:
            data = api(lib, route, args)
            if route == "/api/meta":
                data.update(nameEdits=lib.names, namesError=names_error)
                try:
                    data.update(variantBindings=self.server.variants.read(), variantsError="")
                except ValueError as error:
                    data.update(variantBindings={}, variantsError=str(error))
        finally:
            lib.clear_caches()
        return self.reply(data)


def existing_reader(port, game):
    client = http.client.HTTPConnection("127.0.0.1", port, timeout=1)
    try:
        client.request("GET", "/api/status")
        return json.loads(client.getresponse().read(4096)) == {"vic3reader": str(game), "root": str(ROOT)}
    except (OSError, ValueError, http.client.HTTPException):
        return False
    finally:
        client.close()


def main():
    parser = argparse.ArgumentParser(description="维多利亚 3 本地脚本阅读器")
    parser.add_argument("--game", default=os.environ.get("VIC3_PATH", DEFAULT), help="游戏安装目录或 game 目录")
    parser.add_argument("--port", type=int, default=18360, help="本机端口，0 为自动选择")
    parser.add_argument("--no-browser", action="store_true", help="不自动打开浏览器")
    parser.add_argument("--idle", type=int, default=0, help="闲置多少分钟后退出，默认一直运行")
    args = parser.parse_args()
    index = Index(game_root(args.game))
    try:
        server = Server(index, args.port)
    except OSError:
        if existing_reader(args.port, index.game):
            url = f"http://127.0.0.1:{args.port}/"
            print("阅读器已在运行", url)
            if not args.no_browser:
                webbrowser.open(url)
            return
        server = Server(index, 0)
    print("本地阅读器", server.url, "\n游戏目录", index.game, "\n按 Ctrl+C 停止服务。", flush=True)
    if not args.no_browser:
        webbrowser.open(server.url)
    if args.idle > 0:
        def stop_if_idle():
            while time.monotonic() - server.last_activity < args.idle * 60:
                time.sleep(15)
            server.shutdown()
        threading.Thread(target=stop_if_idle, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        sys.exit(str(error))
