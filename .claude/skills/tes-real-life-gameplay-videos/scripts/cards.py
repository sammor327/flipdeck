"""The Sideways Fly-In card library (H:\\Riftbound\\sideways-flyin\\index.json): name -> base printing.
Also bakes the fly-in look (TES blue outline + glow + soft shadow) the way the F40 first slice does.
"""
import json, os, re, difflib
from PIL import Image, ImageFilter

LIB = os.environ.get("FLYIN_LIB", r"H:\Riftbound\sideways-flyin")  # Sideways Fly-In card library
_index = None
PAD = 40
GLOW_RGB = (53, 200, 245)


def _norm(s):
    s = s.lower().replace("’", "'")
    s = re.sub(r"[^a-z0-9' ]+", " ", s)
    return " ".join(s.split())


def index():
    global _index
    if _index is None:
        d = json.load(open(os.path.join(LIB, "index.json"), encoding="utf-8"))
        by_name, by_id = {}, {}
        for c in d["cards"]:
            base = next((p for p in c["printings"] if p.get("isBase") and p.get("art")), None) or \
                   next((p for p in c["printings"] if p.get("art")), None)
            if not base:
                continue
            rec = dict(key=c["key"], name=c["cardName"], type=c["type"], domains=c.get("domains", []),
                       id=base["printId"], png=base["png"], w=base["w"], h=base["h"], rotated=base.get("rotated", False),
                       set=base.get("setLabel", ""))
            by_id[base["printId"]] = rec
            for p in c["printings"]:
                by_id.setdefault(p["printId"], rec)
            names = {c["cardName"]} | set(c.get("aliases", []))
            # "Ahri, Nine-Tailed Fox" also answers to "Ahri" when unique
            for n in list(names):
                if "," in n:
                    names.add(n.split(",")[0])
            for n in names:
                by_name.setdefault(_norm(n), []).append(rec)
        _index = dict(by_name=by_name, by_id=by_id, all=list(by_id.values()))
    return _index


def find(name):
    """Best card for a spoken/printed name: exact (normalised) first, then fuzzy over all names."""
    ix = index()
    n = _norm(name)
    if n in ix["by_name"]:
        recs = ix["by_name"][n]
        # prefer the record whose full name matches, else the first
        for r in recs:
            if _norm(r["name"]) == n:
                return r
        return recs[0]
    keys = list(ix["by_name"].keys())
    m = difflib.get_close_matches(n, keys, n=1, cutoff=0.75)
    return ix["by_name"][m[0]][0] if m else None


def by_id(pid):
    return index()["by_id"].get(pid)


_glow_cache = {}


def glow_card(pid, cache_dir):
    """Card PNG with the fly-in look baked in; cached on disk under cache_dir/<pid>.png."""
    os.makedirs(cache_dir, exist_ok=True)
    out = os.path.join(cache_dir, pid + ".png")
    if os.path.exists(out):
        return out
    rec = by_id(pid)
    card = Image.open(rec["png"]).convert("RGBA")
    w, h = card.size
    canvas = Image.new("RGBA", (w + 2 * PAD, h + 2 * PAD), (0, 0, 0, 0))
    a = Image.new("L", canvas.size, 0)
    a.paste(card.split()[3], (PAD, PAD))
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
    return out


if __name__ == "__main__":
    import sys
    for q in sys.argv[1:]:
        r = find(q)
        print(q, "->", (r["id"], r["name"], r["type"], r["domains"]) if r else None)
