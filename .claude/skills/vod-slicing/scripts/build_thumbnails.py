"""Rebuild a layered PSD thumbnail template, one thumbnail per match.

    python build_thumbnails.py --psd SAMPLE.psd --calibrate
    python build_thumbnails.py --psd SAMPLE.psd --manifest matches.json \\
        --cards cards/ --out Thumbnails/ [--subtitle "CN VS THE WORLD PLAYOFFS"]

Why rebuild instead of editing exports: flattened piece exports usually lack
alpha, and white type exported on white is literally a blank frame. The PSD
still holds the truth — layer alpha, and a text engine recording font, size,
tracking and baseline. --calibrate prints all of it so the rebuild matches the
template instead of approximating it.

Compositing follows PSD layer order. Anything the template stacks above the
artwork (a VS mark, an event logo) must stay above it, which is why a
flattened background export cannot be used as the base.

Requires: pillow, numpy, psd-tools.
"""
import argparse
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Layer names in the reference template. Adapt per PSD — --calibrate lists them.
CARD_LAYERS = ("Layer 17", "Layer 17 copy")
TEXT_LAYERS = ("LEFTPLAYER", "RIGHTPLAYER", "ROUND", "TOURNAMETNNAME")
SUPERSAMPLE = 4


def fit_rect(alpha, origin):
    """Solve a rotated rectangle's angle/size/centre from its alpha mask.

    Corner extremes sit on rounded corners and over-measure, so instead sweep
    the rotation that minimises the axis-aligned bounding area — that lands on
    the true card angle and dimensions.
    """
    ys, xs = np.nonzero(alpha > 128)
    pts = np.stack([xs, ys]).astype(float)
    best = None
    for deg in np.arange(-20, 20.001, 0.05):
        th = np.radians(deg)
        rot = np.array([[np.cos(th), -np.sin(th)], [np.sin(th), np.cos(th)]])
        r = rot @ pts
        w = r[0].max() - r[0].min()
        h = r[1].max() - r[1].min()
        if best is None or w * h < best[0]:
            cx, cy = (r[0].max() + r[0].min()) / 2, (r[1].max() + r[1].min()) / 2
            back = np.linalg.inv(rot) @ np.array([cx, cy])
            best = (w * h, deg, w, h, back[0] + origin[0], back[1] + origin[1])
    _, deg, w, h, cx, cy = best
    return dict(deg=round(deg, 2), w=round(w), h=round(h),
                cx=round(cx, 1), cy=round(cy, 1))


def read_psd(psd_path):
    from psd_tools import PSDImage
    psd = PSDImage.open(psd_path)
    info = {"size": psd.size, "layers": [], "cards": {}, "text": {}}
    for lyr in psd.descendants():
        info["layers"].append((lyr.name, lyr.kind, lyr.bbox, lyr.opacity,
                               str(lyr.blend_mode) +
                               ("" if lyr.visible else "  [HIDDEN]")))
        if lyr.name in CARD_LAYERS:
            a = np.asarray(lyr.composite().convert("RGBA"))[..., 3]
            info["cards"][lyr.name] = fit_rect(a, (lyr.bbox[0], lyr.bbox[1]))
        if lyr.kind == "type" and lyr.name in TEXT_LAYERS:
            ed = lyr.engine_dict
            sd = ed["StyleRun"]["RunArray"][0]["StyleSheet"]["StyleSheetData"]
            fonts = [f.get("Name") for f in lyr.resource_dict.get("FontSet", [])]
            tr = lyr.transform
            info["text"][lyr.name] = {
                "text": lyr.text,
                "font": fonts[sd.get("Font", 0)] if fonts else None,
                # PSD stores the em size before the layer transform scales it
                "size_px": round(float(sd.get("FontSize", 0)) * tr[0], 2),
                "tracking_em": float(sd.get("Tracking", 0)) / 1000.0,
                "anchor_x": round(tr[4], 2),
                "baseline_y": round(tr[5], 2),
                "bbox": lyr.bbox,
            }
    return psd, info


def cache_plates(psd, out_dir, skip):
    """Every layer except the cards and text, in PSD order (bottom to top)."""
    os.makedirs(out_dir, exist_ok=True)
    plates = []
    for idx, lyr in enumerate(psd.descendants()):
        # Templates accumulate hidden alternates (spare card slots, old text
        # takes). They are still in the file and will composite if you let them.
        if lyr.name in skip or lyr.kind == "type" or lyr.is_group() or not lyr.visible:
            continue
        safe = "".join(ch if ch.isalnum() else "_" for ch in lyr.name)
        p = os.path.join(out_dir, f"{idx:02d}_{safe}.png")
        if not os.path.exists(p):
            lyr.composite().save(p)
        plates.append({"i": idx, "path": p, "off": (lyr.bbox[0], lyr.bbox[1]),
                       "opacity": lyr.opacity})
    return plates


def corner_radius(im):
    px = im.convert("L").load()
    for x in range(im.width // 4):
        if px[x, 0] < 200:
            return max(1, x)
    return max(1, round(im.width * 0.0556))


def card_plate(path, geom, right):
    """Scale a card to the solved size and tilt it into place.

    The right slot mirrors the *tilt*, not the artwork: templates that flip the
    card usually only look symmetric because both slots hold the same card, and
    a flipped real card reads as backwards text.
    """
    im = Image.open(path).convert("RGBA")
    r = corner_radius(im)
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.width - 1, im.height - 1], r, fill=255)
    im.putalpha(mask)
    im = im.resize((geom["w"], geom["h"]), Image.LANCZOS)
    return im.rotate(-geom["deg"] if right else geom["deg"], Image.BICUBIC, expand=True)


def tracked_text(text, font_path, size_px, tracking_em, max_width):
    """Render tracked type; shrink to fit. Returns (image, baseline_offset)."""
    size = size_px
    while True:
        font = ImageFont.truetype(font_path, max(8, round(size * SUPERSAMPLE)))
        track = tracking_em * size * SUPERSAMPLE
        widths = [font.getlength(c) for c in text]
        total = sum(widths) + track * (len(text) - 1)
        if total / SUPERSAMPLE <= max_width or size <= 9:
            break
        size *= (max_width / (total / SUPERSAMPLE)) * 0.995
    asc, desc = font.getmetrics()
    pad = round(size * SUPERSAMPLE * 0.3)
    tile = Image.new("RGBA", (math.ceil(total) + 2 * pad, asc + desc + 2 * pad), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    x = float(pad)
    for c, adv in zip(text, widths):
        d.text((x, pad), c, font=font, fill=(255, 255, 255, 255), anchor="la")
        x += adv + track
    small = tile.resize((round(tile.width / SUPERSAMPLE), round(tile.height / SUPERSAMPLE)),
                        Image.LANCZOS)
    return small, (pad + asc) / SUPERSAMPLE


def put_text(canvas, spec, text, font_path, max_width, shadow=False):
    img, base = tracked_text(text.upper(), font_path, spec["size_px"],
                             spec["tracking_em"], max_width)
    x, y = round(spec["anchor_x"] - img.width / 2), round(spec["baseline_y"] - base)
    if shadow:
        # Player names overlap the card art, which is bright on some cards.
        pad = 12
        sh = Image.new("RGBA", (img.width + 2 * pad, img.height + 2 * pad), (0, 0, 0, 0))
        sh.paste((0, 0, 0, 190), (pad, pad), img.getchannel("A"))
        canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(5)), (x - pad, y - pad + 3))
    canvas.alpha_composite(img, (x, y))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--psd", required=True)
    ap.add_argument("--calibrate", action="store_true")
    ap.add_argument("--manifest")
    ap.add_argument("--cards", help="dir of <champ>.jpg card art")
    ap.add_argument("--out", default="Thumbnails")
    ap.add_argument("--subtitle", default="")
    ap.add_argument("--font-bold", default="C:/Windows/Fonts/ariblk.ttf")
    ap.add_argument("--font-regular", default="C:/Windows/Fonts/arial.ttf")
    ap.add_argument("--plates", default=".thumb-plates")
    a = ap.parse_args()

    psd, info = read_psd(a.psd)
    if a.calibrate:
        print(f"canvas {info['size']}\n\nLAYERS (compositing order):")
        for name, kind, bbox, op, blend in info["layers"]:
            print(f"  {kind:6s} {name!r:26s} bbox={bbox} opacity={op} {blend}")
        print("\nCARD PLACEMENT (solved from layer alpha):")
        for k, v in info["cards"].items():
            print(f"  {k:16s} angle={v['deg']:+.2f}  size={v['w']}x{v['h']}  "
                  f"centre=({v['cx']},{v['cy']})")
        print("\nTYPOGRAPHY (from the PSD text engine):")
        for k, v in info["text"].items():
            print(f"  {k:16s} {v['font']}  {v['size_px']}px  "
                  f"tracking={v['tracking_em']:+.3f}em  "
                  f"anchor_x={v['anchor_x']}  baseline_y={v['baseline_y']}")
            print(f"                   sample text: {v['text']!r}")
        return

    if not (a.manifest and a.cards):
        sys.exit("--manifest and --cards are required unless --calibrate")

    W, H = info["size"]
    plates = cache_plates(psd, a.plates, skip=set(CARD_LAYERS))
    geom_l = info["cards"][CARD_LAYERS[0]]
    geom_r = info["cards"][CARD_LAYERS[1]]
    txt = info["text"]

    # Plates below the cards form the reusable base; plates above the cards go
    # back on top of every thumbnail, which is what keeps a VS mark or an event
    # logo in front of the artwork the way the template has it.
    names = [n for n, *_ in info["layers"]]
    card_at = min(names.index(CARD_LAYERS[0]), names.index(CARD_LAYERS[1]))
    below = [p for p in plates if p["i"] < card_at]
    above = [p for p in plates if p["i"] > card_at]

    def paste(canvas, plate):
        im = Image.open(plate["path"]).convert("RGBA")
        if plate["opacity"] != 255:
            im.putalpha(im.getchannel("A").point(
                lambda v: round(v * plate["opacity"] / 255)))
        # Decorative layers often extend well past the canvas, so clip both the
        # source rect and the destination rect into range before compositing.
        ox, oy = plate["off"]
        sx, sy = max(0, -ox), max(0, -oy)
        dx, dy = max(0, ox), max(0, oy)
        w, h = min(im.width - sx, W - dx), min(im.height - sy, H - dy)
        if w > 0 and h > 0:
            canvas.alpha_composite(im.crop((sx, sy, sx + w, sy + h)), (dx, dy))

    base = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    for p in below:
        paste(base, p)

    os.makedirs(a.out, exist_ok=True)
    for m in json.load(open(a.manifest, encoding="utf-8")):
        c = base.copy()
        for side, geom, right in (("left", geom_l, False), ("right", geom_r, True)):
            art = os.path.join(a.cards, f"{m[side]['champ']}.jpg")
            if not os.path.exists(art):
                sys.exit(f"missing card art: {art} (run fetch_card_art.py)")
            cp = card_plate(art, geom, right)
            c.alpha_composite(cp, (round(geom["cx"] - cp.width / 2),
                                   round(geom["cy"] - cp.height / 2)))
        put_text(c, txt["LEFTPLAYER"], m["left"]["name"], a.font_bold, 470, shadow=True)
        put_text(c, txt["RIGHTPLAYER"], m["right"]["name"], a.font_bold, 470, shadow=True)
        put_text(c, txt["ROUND"], m["round"], a.font_bold, 900)
        if a.subtitle:
            put_text(c, txt["TOURNAMETNNAME"], a.subtitle, a.font_regular, 780)
        for p in above:
            paste(c, p)

        dst = os.path.join(a.out, f"{m['n']:02d} - {m['round'].title()} - "
                                  f"{m['left']['name'].title()} vs "
                                  f"{m['right']['name'].title()}.jpg")
        c.convert("RGB").save(dst, quality=92, subsampling=0)
        print(f"{os.path.getsize(dst) / 1e6:.2f} MB  {os.path.basename(dst)}")


if __name__ == "__main__":
    main()
