"""Erzeugt die App- und Tray-Symbole (ohne Zusatzbibliotheken).

Motiv: dunkelgrüner Grund, goldener Ring und ein achtzackiger Stern (Rub al-Hizb).
Aufruf: python3 scripts/make_icons.py
"""
import math, os, struct, zlib

OUT = os.path.join(os.path.dirname(__file__), "..", "build")
BG = (26, 39, 41)
GOLD = (214, 188, 114)


def png(path, w, h, px):
    raw = b"".join(b"\x00" + bytes(px[y * w * 4:(y + 1) * w * 4]) for y in range(h))
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
    data += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(data)


def star_dist(x, y, r):
    """Abstand zum Rand eines achtzackigen Sterns aus zwei Quadraten (negativ = innen)."""
    d1 = max(abs(x), abs(y)) - r
    c, s = math.cos(math.pi / 4), math.sin(math.pi / 4)
    xr, yr = x * c - y * s, x * s + y * c
    d2 = max(abs(xr), abs(yr)) - r
    return min(d1, d2)


def render(size, background, color, line):
    """line: Strichstärke relativ zur Größe."""
    ss = 4
    px = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            acc_bg = acc_fg = 0
            for sy in range(ss):
                for sx in range(ss):
                    u = (x + (sx + .5) / ss) / size * 2 - 1
                    v = (y + (sy + .5) / ss) / size * 2 - 1
                    inside = True
                    if background:
                        # abgerundetes Quadrat
                        q = .82
                        dx, dy = max(abs(u) - q, 0), max(abs(v) - q, 0)
                        inside = math.hypot(dx, dy) <= .18
                    if not inside:
                        continue
                    acc_bg += 1
                    rr = math.hypot(u, v)
                    ring = abs(rr - .74) < line
                    st = abs(star_dist(u, v, .40)) < line * .9
                    dot = rr < .09
                    if ring or st or dot:
                        acc_fg += 1
            n = ss * ss
            i = (y * size + x) * 4
            if background:
                a = acc_bg / n
                f = acc_fg / max(acc_bg, 1)
                col = [round(BG[k] * (1 - f) + color[k] * f) for k in range(3)]
                px[i:i + 4] = bytes(col + [round(a * 255)])
            else:
                a = acc_fg / n
                px[i:i + 4] = bytes(list(color) + [round(a * 255)])
    return px


os.makedirs(OUT, exist_ok=True)
png(os.path.join(OUT, "icon.png"), 512, 512, render(512, True, GOLD, .035))
png(os.path.join(OUT, "tray.png"), 32, 32, render(32, False, GOLD, .07))
png(os.path.join(OUT, "trayTemplate.png"), 22, 22, render(22, False, (0, 0, 0), .08))
png(os.path.join(OUT, "trayTemplate@2x.png"), 44, 44, render(44, False, (0, 0, 0), .07))
print("Symbole erzeugt in", os.path.abspath(OUT))
