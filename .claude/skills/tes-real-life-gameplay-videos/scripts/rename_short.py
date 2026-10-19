"""Rename a delivered EDIT tree to the short scheme IN PLACE (no copies; on Drive this is metadata only).
Usage: py -3.14 rename_short.py <EDIT root> [--title "C9 ARAM Game 2"] [--cuts "V1 Broadcast,V2 Tight"] [--dry]
  --title  the long title the first packages used in file names (default: project.json "title" if one is found)
  --cuts   the long cut folder names (default: every "Vn <name>" folder under the root); the short name is the first word
Idempotent: anything already short is left alone. Rewrites a/ov/index.json to the new strip names."""
import argparse, json, os, re, sys

ap = argparse.ArgumentParser()
ap.add_argument("root"); ap.add_argument("--title"); ap.add_argument("--cuts"); ap.add_argument("--dry", action="store_true")
A = ap.parse_args()
root, dry, log = A.root, A.dry, []

title = A.title
if not title:
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import cutlib as C
        title = C.TITLE
    except SystemExit:
        title = None
if A.cuts:
    longs = [c.strip() for c in A.cuts.split(",") if c.strip()]
else:
    longs = sorted(f for f in os.listdir(root) if os.path.isdir(os.path.join(root, f)) and re.match(r"^V\d+ \S", f))
LONG = {l: l.split()[0] for l in longs}


def mv(a, b):
    if a == b or not os.path.exists(a):
        return
    if os.path.exists(b):
        log.append(f"SKIP (exists) {b}"); return
    log.append(f"{os.path.relpath(a, root)}  ->  {os.path.relpath(b, root)}")
    if not dry:
        os.rename(a, b)


for long, short in LONG.items():
    d = os.path.join(root, long)
    if os.path.isdir(d):
        mv(d, os.path.join(root, short))
    d = os.path.join(root, short)
    if not os.path.isdir(d):
        d = os.path.join(root, long)  # dry run: the folder was not really renamed
    if not os.path.isdir(d):
        continue
    T = title or ""
    for f in os.listdir(d):
        p = os.path.join(d, f)
        new = None
        if f == f"{T} - {long}.mp4": new = f"{short}.mp4"
        elif f == f"{T} - {long} (F local).xml": new = f"{short} F.xml"
        elif f == f"{T} - {long} (F local).map.json": new = f"{short} F.map.json"
        elif f == f"{T} - {long} (Drive).xml": new = f"{short} Drive.xml"
        elif f == f"{T} - {long} (Drive).map.json": new = f"{short} Drive.map.json"
        elif f == f"EDIT NOTES - {long}.md": new = f"{short} NOTES.md"
        elif f == f"PACKAGING - {T} ({long}).md": new = f"{short} PACKAGING.md"
        elif f == f"PREMIERE IMPORT CHECK - {long}.txt": new = f"{short} CHECK.txt"
        elif f == f"{T} - {long}.prproj": new = f"{short}.prproj"
        elif f == f"{T} - {long}.prin": new = f"{short}.prin"
        elif f == "assets": new = "a"
        if new:
            mv(p, os.path.join(d, new))
    a = os.path.join(d, "a")
    if not os.path.isdir(a) and os.path.isdir(os.path.join(d, "assets")):
        a = os.path.join(d, "assets")  # dry run
    if os.path.isdir(a):
        mv(os.path.join(a, "overlay"), os.path.join(a, "ov"))
        ov = os.path.join(a, "ov")
        if os.path.isdir(ov):
            ixp = os.path.join(ov, "index.json")
            index = json.load(open(ixp)) if os.path.exists(ixp) else {}
            new_index = {}
            for f in os.listdir(ov):
                m = re.match(r"(sidebar|band|strip)_(\d{3})\.mov$", f)
                if m:
                    nf = {"sidebar": "s", "band": "b", "strip": "t"}[m.group(1)] + m.group(2) + ".mov"
                    mv(os.path.join(ov, f), os.path.join(ov, nf))
                    if f in index:
                        new_index[nf] = index[f]
                elif f == "topband.png":
                    mv(os.path.join(ov, f), os.path.join(ov, "top.png"))
                elif f in index:
                    new_index[f] = index[f]
            if index and new_index != index and not dry:
                json.dump(new_index or index, open(ixp, "w"), indent=0)
                log.append("index.json rewritten")
        sfx = os.path.join(a, "sfx")
        if os.path.isdir(sfx):
            mv(os.path.join(sfx, "flyin-whoosh.wav"), os.path.join(sfx, "whoosh.wav"))
            mv(os.path.join(sfx, "score-pip.wav"), os.path.join(sfx, "pip.wav"))
        mus = os.path.join(a, "music")
        if os.path.isdir(mus):
            for f in os.listdir(mus):
                if f.lower().endswith(".mp3") and f != "bed.mp3":
                    mv(os.path.join(mus, f), os.path.join(mus, "bed.mp3"))
for f in os.listdir(root):
    m = re.match(r"^PREMIERE IMPORT NOTES( \d{4}-\d{2}-\d{2})?\.md$", f)
    if m:
        mv(os.path.join(root, f), os.path.join(root, "PREMIERE NOTES.md"))
    if f == "transcripts" and os.path.isdir(os.path.join(root, f)):
        mv(os.path.join(root, f), os.path.join(root, "tx"))
tx = os.path.join(root, "tx")
if os.path.isdir(tx):
    mv(os.path.join(tx, "CARD_MENTIONS.txt"), os.path.join(tx, "CARDS.txt"))
print("\n".join(log) if log else "nothing to rename")
print(f"{'DRY ' if dry else ''}{len([l for l in log if '->' in l])} renames under {root}")
