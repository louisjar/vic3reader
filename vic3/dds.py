"""Decode the first DDS mip to an in-memory PNG. No external image libraries."""
import struct
import zlib


def _chunk(kind, data):
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def _rgb565(v):
    return ((v >> 11) * 255 // 31, (v >> 5 & 63) * 255 // 63, (v & 31) * 255 // 31)


def _blend(x, y, i, d):
    return tuple(((d - i) * a + i * b) // d for a, b in zip(x, y))


def _blocks(src, height, width, fmt):
    out = bytearray(width * height * 4)
    pos = 0
    for by in range(0, height, 4):
        for bx in range(0, width, 4):
            if fmt == b"DXT5":
                a, b = src[pos:pos + 2]
                steps = 7 if a > b else 5
                alpha = [a, b] + [((steps - i) * a + i * b) // steps for i in range(1, steps)] + [0, 255]
                bits = int.from_bytes(src[pos + 2:pos + 8], "little")
                pos += 8
            elif fmt == b"DXT3":
                bits = int.from_bytes(src[pos:pos + 8], "little")
                pos += 8
            a, b, colors = struct.unpack_from("<HHI", src, pos)
            pos += 8
            x, y = _rgb565(a), _rgb565(b)
            transparent = fmt == b"DXT1" and a <= b
            table = [x, y, _blend(x, y, 1, 2), (0, 0, 0)] if transparent else [
                x, y, _blend(x, y, 1, 3), _blend(x, y, 2, 3)]
            for i in range(16):
                px, py = bx + i % 4, by + i // 4
                if px >= width or py >= height:
                    continue
                color = (colors >> (2 * i)) & 3
                if fmt == b"DXT5":
                    opacity = alpha[bits >> (3 * i) & 7]
                elif fmt == b"DXT3":
                    opacity = (bits >> (4 * i) & 15) * 17
                else:
                    opacity = 0 if transparent and color == 3 else 255
                j = (py * width + px) * 4
                out[j:j + 4] = bytes((*table[color], opacity))
    return out


def png(path):
    with path.open("rb") as f:
        header = f.read(128)
        if len(header) != 128 or header[:4] != b"DDS ":
            raise ValueError("无效 DDS")
        h, w = struct.unpack_from("<II", header, 12)
        if not 0 < w <= 2048 or not 0 < h <= 2048 or w * h > 1024 * 1024:
            raise ValueError("图标尺寸过大")
        fmt = header[84:88]
        depth, red, _, _, alpha = struct.unpack_from("<5I", header, 88)
        if fmt == b"DX10":
            dxgi = struct.unpack("<I", f.read(20)[:4])[0]
            if dxgi in (28, 29, 87, 91):
                fmt, depth, red, alpha = bytes(4), 32, (255 if dxgi < 80 else 0xff0000), 0xff000000
            else:
                fmt = {71:b"DXT1", 72:b"DXT1", 74:b"DXT3", 75:b"DXT3", 77:b"DXT5", 78:b"DXT5"}.get(dxgi)
        if fmt in (b"DXT1", b"DXT3", b"DXT5"):
            size = ((w + 3) // 4) * ((h + 3) // 4) * (8 if fmt == b"DXT1" else 16)
            raw = f.read(size)
            if len(raw) != size:
                raise ValueError("DDS 数据不完整")
            rgba = _blocks(raw, h, w, fmt)
        elif fmt == bytes(4) and depth == 32 and red in (255, 0xff0000):
            raw = f.read(w * h * 4)
            if len(raw) != w * h * 4:
                raise ValueError("DDS 数据不完整")
            rgba = bytearray(raw)
            if red != 255:
                rgba[::4], rgba[2::4] = raw[2::4], raw[::4]
            if not alpha:
                rgba[3::4] = b"\xff" * (w * h)
        else:
            raise ValueError("暂不支持这种 DDS 编码")
    stride = w * 4
    scans = b"".join(b"\0" + rgba[i:i + stride] for i in range(0, len(rgba), stride))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + _chunk(b"IHDR", ihdr) + _chunk(b"IDAT", zlib.compress(scans, 2)) + _chunk(b"IEND", b"")
