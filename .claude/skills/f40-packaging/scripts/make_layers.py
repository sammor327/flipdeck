"""Build the still layers the F40 first slice stacks in Premiere.

Usage: py -3.14 make_layers.py <out dir> --bg <background png> --legend <legend card png>
            --title-bg <thumbnail BG png> --title-top <thumbnail Top png> --cards <id> [<id> ...]

Writes into <out dir>:
  frame.png        the arrow background with the cam window cut out (rounded corners) and the
                   window's drop shadow baked onto the background. It sits ABOVE the cam track,
                   so the cam shows only through the hole: same look as the old nest's Roughen
                   Edges + Drop Shadow, with no effects to rebuild.
  title.png        the 1 s intro title card (thumbnail BG + legend card + FIRST 40 / set top layer).
  cards/<id>.png   each card with the fly-in look baked in (TES blue outline + glow + soft shadow),
                   padded by PAD px so a 62.37% scale gives a 648 px tall card (60% of 1080).

The numbers below were measured off the shipped Mordekaiser F40 (2026-10-11):
window (306,69)-(1731,994), corner radius ~118, shadow 75% black, distance 20 at 135 degrees,
softness 30; cards 648 px tall, centred at x 320 (left) / 1600 (right), y 538.
"""
import argparse, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

WIN = (306, 69, 1731, 994)
RADIUS = 118
SHADOW = dict(opacity=0.75, dx=14, dy=14, blur=10)
PAD = 40
GLOW_RGB = (53, 200, 245)  # TES blue, as on the Mordekaiser cards
LIB = r"H:\Riftbound\sideways-flyin\cards"


def rounded_mask(size, box, r, ss=4):
    W, H = size
    m = Image.new("L", (W * ss, H * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle([c * ss for c in box], radius=r * ss, fill=255)
    return m.resize((W, H), Image.LANCZOS)


def frame(bg_path, out):
    bg = Image.open(bg_path).convert("RGB")
    W, H = bg.size
    win = np.asarray(rounded_mask((W, H), WIN, RADIUS), np.float32) / 255.0
    sh = Image.fromarray((win * 255).astype(np.uint8)).transform(
        (W, H), Image.AFFINE, (1, 0, -SHADOW["dx"], 0, 1, -SHADOW["dy"]))
    sh = np.asarray(sh.filter(ImageFilter.GaussianBlur(SHADOW["blur"])), np.float32) / 255.0
    rgb = np.asarray(bg, np.float32) * (1 - SHADOW["opacity"] * sh)[..., None]
    alpha = (1 - win) * 255
    Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8), "RGBA").save(out)


def glow_card(src, out):
    card = Image.open(src).convert("RGBA")
    w, h = card.size
    canvas = Image.new("RGBA", (w + 2 * PAD, h + 2 * PAD), (0, 0, 0, 0))
    a = Image.new("L", canvas.size, 0)
    a.paste(card.split()[3], (PAD, PAD))
    # soft dark shadow, then a colour glow, then a crisp 3 px outline, then the card
    shadow = a.filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * 0.35))
    glow = a.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * 0.8))
    edge = a.filter(ImageFilter.MaxFilter(7))
    for layer, rgb in ((shadow, (0, 0, 0)), (glow, GLOW_RGB), (edge, GLOW_RGB)):
        fill = Image.new("RGBA", canvas.size, rgb + (0,))
        fill.putalpha(layer)
        canvas = Image.alpha_composite(canvas, fill)
    top = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    top.paste(card, (PAD, PAD))
    Image.alpha_composite(canvas, top).save(out)


def title(bg_path, legend_path, top_path, out):
    bg = Image.open(bg_path).convert("RGBA").resize((1920, 1080))
    leg = Image.open(legend_path).convert("RGBA")
    # Mordekaiser's title card: legend card 1000 px tall, top-left at (96, 30)
    s = 1000 / leg.height
    leg = leg.resize((round(leg.width * s), 1000), Image.LANCZOS)
    bg.alpha_composite(leg, (96, 30))
    bg.alpha_composite(Image.open(top_path).convert("RGBA").resize((1920, 1080)))
    bg.convert("RGB").save(out)


ap = argparse.ArgumentParser()
ap.add_argument("out")
ap.add_argument("--bg", required=True)
ap.add_argument("--legend", required=True)
ap.add_argument("--title-bg", required=True)
ap.add_argument("--title-top", required=True)
ap.add_argument("--cards", nargs="*", default=[])
a = ap.parse_args()
os.makedirs(os.path.join(a.out, "cards"), exist_ok=True)
frame(a.bg, os.path.join(a.out, "frame.png"))
title(a.title_bg, a.legend, a.title_top, os.path.join(a.out, "title.png"))
for cid in a.cards:
    glow_card(os.path.join(LIB, cid + ".png"), os.path.join(a.out, "cards", cid + ".png"))
print("frame.png, title.png and", len(a.cards), "cards in", a.out)
