"""A Battlefield Breakdown style ground: flat show red with dark dry-brush
strokes raking up from the corners at the show's angle, plus film grain.
Drawn at 2x and reduced for clean edges.

    py -I brush_bg.py <out.png> [seed] [mode]
mode: full (strokes top-left and bottom-right), rail (strokes kept to the
left 640 px, like the decklist plates' rail), corner (bottom-right only).
"""
import math
import random
import sys

from PIL import Image, ImageDraw, ImageFilter

out = sys.argv[1]
seed = int(sys.argv[2]) if len(sys.argv) > 2 else 7
mode = sys.argv[3] if len(sys.argv) > 3 else 'full'
rnd = random.Random(seed)

S = 2
W, H = 1920 * S, 1080 * S
RED = (150, 40, 40)
DARK = (73, 14, 14)
MID = (104, 22, 24)

img = Image.new('RGB', (W, H), RED)
d = ImageDraw.Draw(img)
ANG = math.radians(-32)  # strokes rise to the right
ux, uy = math.cos(ANG), math.sin(ANG)
nx, ny = -uy, ux


def stroke(cx, cy, length, width, color, ragged=0.35, bristles=26):
    # Main body: a long band with jittered long edges.
    pts_a, pts_b = [], []
    steps = 40
    for i in range(steps + 1):
        t = (i / steps - 0.5) * length
        taper = 1 - abs(i / steps - 0.5) * 2
        wv = width * (0.55 + 0.45 * math.sqrt(max(taper, 0))) * (1 + rnd.uniform(-ragged, ragged) * 0.3)
        px, py = cx + ux * t, cy + uy * t
        pts_a.append((px + nx * wv / 2, py + ny * wv / 2))
        pts_b.append((px - nx * wv / 2 + rnd.uniform(-1, 1) * width * 0.04, py - ny * wv / 2))
    d.polygon(pts_a + pts_b[::-1], fill=color)
    # Dry-brush bristles trailing off both ends.
    for _ in range(bristles):
        off = rnd.uniform(-0.5, 0.5) * width
        end = rnd.choice((-1, 1))
        start = end * length * rnd.uniform(0.3, 0.5)
        blen = length * rnd.uniform(0.08, 0.35)
        bw = width * rnd.uniform(0.02, 0.09)
        sx = cx + ux * start + nx * off
        sy = cy + uy * start + ny * off
        ex, ey = sx + ux * blen * end, sy + uy * blen * end
        d.polygon([
            (sx + nx * bw, sy + ny * bw), (ex + nx * bw * 0.2, ey + ny * bw * 0.2),
            (ex - nx * bw * 0.2, ey - ny * bw * 0.2), (sx - nx * bw, sy - ny * bw),
        ], fill=color)
    # Chips knocked out of the body, for the torn-paint look.
    for _ in range(int(bristles * 0.6)):
        t = rnd.uniform(-0.45, 0.45) * length
        off = rnd.choice((-1, 1)) * width * rnd.uniform(0.25, 0.5)
        px, py = cx + ux * t + nx * off, cy + uy * t + ny * off
        cl = length * rnd.uniform(0.03, 0.12)
        cw = width * rnd.uniform(0.02, 0.06)
        d.polygon([
            (px - ux * cl + nx * cw, py - uy * cl + ny * cw), (px + ux * cl, py + uy * cl),
            (px - ux * cl - nx * cw, py - uy * cl - ny * cw),
        ], fill=RED)


def cluster(ox, oy, n, spread, scale):
    for _ in range(n):
        cx = ox + rnd.uniform(-spread, spread)
        cy = oy + rnd.uniform(-spread, spread) * 0.6
        L = rnd.uniform(500, 1500) * S * scale
        Wd = rnd.uniform(40, 190) * S * scale
        stroke(cx, cy, L, Wd, rnd.choice((DARK, DARK, MID)))


if mode in ('full', 'rail'):
    cluster(320 * S, 90 * S, 12, 460 * S, 1.0)
    cluster(150 * S, 520 * S, 5, 260 * S, 0.9)
if mode in ('full', 'corner'):
    cluster(1720 * S, 980 * S, 11, 400 * S, 1.0)
    cluster(1500 * S, 1080 * S, 4, 260 * S, 0.8)
if mode == 'rail':
    # Keep the strokes on the rail: everything right of 640 goes flat dark.
    d.rectangle([640 * S, 0, W, H], fill=DARK)

img = img.resize((1920, 1080), Image.LANCZOS)
# Grain: soft monochrome noise at low strength.
noise = Image.effect_noise((1920, 1080), 28).convert('L').filter(ImageFilter.GaussianBlur(0.6))
grain = Image.merge('RGB', (noise, noise, noise))
img = Image.blend(img, Image.composite(grain, img, Image.new('L', (1920, 1080), 255)), 0.06)
img.save(out, quality=92)
print('wrote', out)
