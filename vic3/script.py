"""Small, order-preserving parser for Paradox script. All offsets refer to the input."""
from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(slots=True)
class Node:
    key: str
    op: str
    value: str
    children: list[Node] | None
    line: int
    last: int
    start: int
    end: int

    def child(self, key):
        return next((n for n in self.children or () if n.key == key), None)

    def get(self, key, default=""):
        item = self.child(key)
        return item.value if item else default

    def items(self, key):
        item = self.child(key)
        return [n.value for n in item.children or () if not n.key] if item else []

    def walk(self):
        yield self
        for item in self.children or ():
            yield from item.walk()


# Quoted hashes and braces are data. At index time only scan deeply enough to
# identify each definition. The complete tree is built when the reader needs it.
_QUOTE = r'"(?:[^"\\]|\\.)*"'
_BRACE = re.compile(_QUOTE + r'|#[^\n]*|[{}]')
_TOKEN = re.compile(_QUOTE + r'|@\[[^\]]*\]|\?=|[!<>=]=?|[{}]|[^\s"#{}=<>!?]+|.')
_SPACE = re.compile(r'(?:\s+|#[^\n]*)*')
_OP = re.compile(r'\?=|[!<>=]=?')
_COLORS = {"rgb", "hsv", "hsv360", "rgba", "hsv255"}


def parse(text: str, *, line=1, depth=100):
    pos, length = 0, len(text)

    def advance(end):
        nonlocal line, pos
        line += text.count("\n", pos, end)
        pos = end

    def space():
        advance(_SPACE.match(text, pos).end())

    def token():
        match = _TOKEN.match(text, pos)
        if not match:
            return ""
        advance(match.end())
        s = match[0]
        return s[1:-1] if s.startswith('"') and len(s) > 1 else s

    def skip_block():
        level = 1
        for match in _BRACE.finditer(text, pos):
            if match[0] == "{":
                level += 1
            elif match[0] == "}":
                level -= 1
                if not level:
                    advance(match.end())
                    return
        advance(length)

    def group(remaining, top=False):
        rows = []
        while True:
            space()
            if pos >= length:
                return rows
            if text[pos] == "}":
                advance(pos + 1)
                if top:
                    continue
                return rows
            start, first = pos, line
            key = op = value = ""
            children = None
            if text[pos] != "{":
                value = token()
                end, last = pos, line
                space()
                operator = _OP.match(text, pos)
                if not operator:
                    rows.append(Node("", "", value, None, first, last, start, end))
                    continue
                op, key, value = operator[0], value, ""
                advance(operator.end())
                space()
                if pos < length and text[pos] not in "{}":
                    value = token()
                    if value in _COLORS:
                        space()
                    else:
                        rows.append(Node(key, op, value, None, first, line, start, pos))
                        continue
            if pos < length and text[pos] == "{":
                advance(pos + 1)
                if remaining <= 1:
                    skip_block()
                    children = []
                else:
                    children = group(remaining - 1)
            rows.append(Node(key, op, value, children, first, line, start, pos))

    return group(depth, True)


def substitute(text, params, variables):
    """Expand only literal script parameters and known file-local constants."""
    def repl(m):
        token = m[0]
        if token.startswith("$"):
            name, _, default = token[1:-1].partition("|")
            return params.get(name, default or token)
        return variables.get(token, token)

    return re.sub(r'\$[\w]+(?:\|[^$\n]*)?\$|@[\w.]+(?![\w.!])', repl, text)
