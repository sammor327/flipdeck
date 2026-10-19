#!/usr/bin/env python3
"""Place a legend cut-out on the First 40 cover.

The cover is a tight portrait: the head fills roughly the top 40% of the
1080x1350 canvas and the body bleeds off every edge. Getting there by eye is
unreliable, because the cut-outs are tight to their own bounding boxes and the
poses differ wildly. On the Vendetta batch, estimating Zed's face position off a
small contact sheet put it at 39%/18% when it is actually 57%/27%, and that crop
framed his shoulder.

So: measure on a grid overlay of the full-resolution PNG, then let this do the
arithmetic.

    # 1. print a grid overlay to measure against
    python cover_crop.py public/legends/Zed.png --grid /tmp/zed-grid.jpg

    # 2. read the head box off it as fractions, then get the cover line
    python cover_crop.py public/legends/Zed.png         --face 0.50 0.197 0.645 0.348 --head-fraction 0.45

That second command reproduces Zed's shipped placement exactly, so it doubles as
a self-test if you ever suspect the arithmetic.

--face takes left top right bottom as fractions of the PNG, bounding the head
from the top of the skull or helmet to the chin.

Requires Pillow, which is already used elsewhere in this repo's tooling.
"""

import argparse
import sys

try:
    from PIL import Image, ImageDraw
except ImportError:  # pragma: no cover
    sys.exit("Pillow is required: pip install Pillow")

# The canvas every First 40 slide renders at.
CANVAS_W, CANVAS_H = 1080, 1350

# Where the framing wants the head to land, as a share of canvas height, and
# where the face centre should sit.
#
# 0.42 is a middle ground, not a law. The four shipped Vendetta covers landed
# between roughly 0.28 and 0.45 depending on how much headgear and hair the
# measurement swept in — Zed's helmet reads as "head", Akali's hair plume does
# not. Expect this to get you within a few percent and to need one look at the
# render. Use --head-fraction to bias it.
#
# Calibration, for reference (these shipped and look right):
#   Zed      height 298%  left -142%  top -55%
#   Akali    height 354%  left -216%  top -63%
#   Ambessa  height 560%  left -169%  top -139%
#   Kennen   height 233%  left -162%  top -21%
DEFAULT_HEAD_FRACTION = 0.42
TARGET_FACE_X = 0.46
TARGET_FACE_Y = 0.26


def grid(path: str, out: str, step: int = 5, longest: int = 900) -> None:
    """Write a labelled percentage grid over the cut-out, for measuring."""
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGB", im.size, (26, 26, 30))
    bg.paste(im, (0, 0), im)

    w, h = bg.size
    draw = ImageDraw.Draw(bg)
    line = max(2, min(w, h) // 600)
    for pct in range(step, 100, step):
        x, y = w * pct / 100, h * pct / 100
        draw.line([(x, 0), (x, h)], fill=(0, 255, 0), width=line)
        draw.line([(0, y), (w, y)], fill=(255, 90, 0), width=line)

    scale = longest / max(w, h)
    bg = bg.resize((int(w * scale), int(h * scale)))
    draw = ImageDraw.Draw(bg)
    sw, sh = bg.size
    for pct in range(step, 100, step):
        draw.text((sw * pct / 100 + 3, 3), str(pct), fill=(150, 255, 150))
        draw.text((3, sh * pct / 100 + 3), str(pct), fill=(255, 170, 110))

    bg.save(out, quality=93)
    print(f"grid → {out}  (source {w}x{h})")
    print("Read the head box off it: left top right bottom, as percentages.")


def place(
    path: str,
    face: tuple[float, float, float, float],
    head_fraction_target: float,
    flip: bool = False,
) -> None:
    """Print the cover placement for a measured head box."""
    im = Image.open(path)
    src_w, src_h = im.size
    aspect = src_w / src_h

    left_f, top_f, right_f, bottom_f = face
    # The renderer mirrors with `transform: scaleX(-1)`, which flips about the
    # element's own centre. So a feature at fraction f from the left of the
    # source lands at (1 - f) of the rendered box, and the head box has to be
    # mirrored BEFORE the offset arithmetic or the face lands off-canvas.
    if flip:
        left_f, right_f = 1.0 - right_f, 1.0 - left_f
    head_fraction = bottom_f - top_f
    if head_fraction <= 0:
        sys.exit("--face bottom must be greater than top")

    # Scale so the head lands at TARGET_HEAD_FRACTION of the canvas height.
    rendered_h = head_fraction_target * CANVAS_H / head_fraction
    rendered_w = rendered_h * aspect

    # Then offset so the face centre lands on the target point.
    face_x = (left_f + right_f) / 2 * rendered_w
    face_y = (top_f + bottom_f) / 2 * rendered_h
    left_px = TARGET_FACE_X * CANVAS_W - face_x
    top_px = TARGET_FACE_Y * CANVAS_H - face_y

    height_pct = rendered_h / CANVAS_H * 100
    left_pct = left_px / CANVAS_W * 100
    top_pct = top_px / CANVAS_H * 100
    upscale = rendered_w / src_w

    print(f"source {src_w}x{src_h} (aspect {aspect:.3f})")
    print(f"renders at {rendered_w:.0f}x{rendered_h:.0f}  ({upscale:.2f}x)")
    if upscale > 1.25:
        print(f"  NOTE upscaling {upscale:.2f}x, check this cover for softness")
    print()
    print("Paste into the deck's entry in src/lib/decks/first40.ts:")
    print(
        f'    cover: {{ file: "{path.split("/")[-1]}", '
        f'height: "{height_pct:.0f}%", left: "{left_pct:.0f}%", top: "{top_pct:.0f}%"'
        f'{", flip: true" if flip else ""} }},'
    )
    print()
    print("Then render and LOOK at it. The arithmetic is only as good as the")
    print("measurement, and a face box read off a thumbnail will be wrong.")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("legend", help="path to the cut-out, e.g. public/legends/Zed.png")
    ap.add_argument("--grid", metavar="OUT", help="write a measuring grid here instead")
    ap.add_argument(
        "--face",
        nargs=4,
        type=float,
        metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"),
        help="head box as fractions of the source PNG",
    )
    ap.add_argument(
        "--head-fraction",
        type=float,
        default=DEFAULT_HEAD_FRACTION,
        help=f"share of canvas height the head should fill (default {DEFAULT_HEAD_FRACTION})",
    )
    ap.add_argument(
        "--flip",
        action="store_true",
        help="mirror the cut-out horizontally (for legends who face the wrong way); "
        "measure the head box on the UNFLIPPED grid and this does the rest",
    )
    args = ap.parse_args()

    if args.grid:
        grid(args.legend, args.grid)
    elif args.face:
        place(args.legend, tuple(args.face), args.head_fraction, args.flip)
    else:
        ap.error("pass --grid to measure, or --face to compute the placement")


if __name__ == "__main__":
    main()
