"""Download Riftbound legend card art from tcgcsv (TCGplayer's daily mirror).

    python fetch_card_art.py --champions Annie Kennen Diana Lux --out cards/
    python fetch_card_art.py --list-legends            # every legend printing

Saves <Champion>.jpg at the largest resolution the CDN serves (1432x2000).

Two things that bite: tcgcsv 401s the default user-agent, and not every
printing has a CDN image — the standard-frame Annie and Lux both 404, while
their starter-deck printings resolve fine. So candidates are tried largest-URL
first and the script falls back across printings rather than giving up.

Which printing is "right" is a content question, not a technical one: check
what the broadcast's own decklist screen shows before assuming.
"""
import argparse
import io
import json
import os
import sys
import urllib.request

CATEGORY = 89  # Riftbound: League of Legends TCG
BASE = "https://tcgcsv.com/tcgplayer"
UA = {"User-Agent": "vod-slicing/1.0 (+https://tcgcsv.com)"}


def get_json(url):
    return json.loads(urllib.request.urlopen(
        urllib.request.Request(url, headers=UA), timeout=60).read())


def legends():
    """Every Legend-type product across all sets, newest sets first."""
    groups = get_json(f"{BASE}/{CATEGORY}/groups")["results"]
    out = []
    for g in groups:
        try:
            products = get_json(f"{BASE}/{CATEGORY}/{g['groupId']}/products")["results"]
        except Exception as exc:
            print(f"  ! group {g['groupId']} ({g['name']}): {exc}", file=sys.stderr)
            continue
        for p in products:
            ed = {x["name"]: x["value"] for x in p.get("extendedData", [])}
            if ed.get("Card Type", "").lower() != "legend":
                continue
            out.append({"pid": p["productId"], "name": p["name"],
                        "set": g.get("abbreviation") or g["name"],
                        "number": ed.get("Number", "")})
    return out


def image_urls(pid):
    return [f"https://product-images.tcgplayer.com/fit-in/2000x2000/{pid}.jpg",
            f"https://product-images.tcgplayer.com/{pid}.jpg",
            f"https://tcgplayer-cdn.tcgplayer.com/product/{pid}_in_1000x1000.jpg"]


def download(pid):
    for url in image_urls(pid):
        try:
            body = urllib.request.urlopen(
                urllib.request.Request(url, headers=UA), timeout=60).read()
            return body, url
        except Exception:
            continue
    return None, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--champions", nargs="*", default=[])
    ap.add_argument("--out", default="cards")
    ap.add_argument("--list-legends", action="store_true")
    ap.add_argument("--prefer", default="",
                    help="substring that wins when several printings match, "
                         "e.g. 'Starter'")
    a = ap.parse_args()

    legs = legends()
    if a.list_legends:
        for lg in sorted(legs, key=lambda x: x["name"]):
            print(f"{lg['pid']:>7}  {lg['set']:<5} {lg['number']:>9}  {lg['name']}")
        return
    if not a.champions:
        sys.exit("pass --champions, or --list-legends to browse")

    os.makedirs(a.out, exist_ok=True)
    from PIL import Image
    for champ in a.champions:
        hits = [lg for lg in legs if champ.lower() in lg["name"].lower()]
        # Prefer the plain printing: skip foils and alt-arts unless asked for.
        def rank(lg):
            n = lg["name"].lower()
            bonus = -5 if a.prefer and a.prefer.lower() in n else 0
            penalty = sum(k in n for k in ("overnumbered", "signature", "metal",
                                           "prize wall"))
            return (bonus + penalty, len(lg["name"]))
        hits.sort(key=rank)
        if not hits:
            print(f"{champ}: NO LEGEND FOUND")
            continue
        for lg in hits:
            body, url = download(lg["pid"])
            if not body:
                print(f"  {champ}: {lg['name']} has no CDN image, trying next")
                continue
            dst = os.path.join(a.out, f"{champ}.jpg")
            open(dst, "wb").write(body)
            size = Image.open(io.BytesIO(body)).size
            print(f"{champ:<10} {size[0]}x{size[1]}  {lg['name']} [{lg['set']} "
                  f"{lg['number']}]")
            break
        else:
            print(f"{champ}: no printing had a downloadable image")


if __name__ == "__main__":
    main()
