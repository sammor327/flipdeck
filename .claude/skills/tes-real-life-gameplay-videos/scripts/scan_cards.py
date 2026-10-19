"""List every card-name mention in GAME.txt (names of 2+ words, or single-word names that are unique
and not everyday words), with the speaker and time, as candidates for the play log."""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cards as cardlib

ix = cardlib.index()
names = {}
STOP = {"abandon", "focus", "ready", "hold", "conquer", "boots", "gold", "bird", "demon", "ghost", "recruit",
        "support", "ambush", "shield", "rally", "charge", "strike", "capture", "defend", "retreat", "raid", "scout",
        "flash", "ignite", "heal", "smite", "ghost", "cleanse", "barrier", "exhaust", "teleport", "clarity", "mark",
        "dash", "fury", "calm", "mind", "body", "chaos", "order", "hero", "herald", "scuttlecrab"}
for key, recs in ix["by_name"].items():
    rec = recs[0]
    words = key.split()
    if len(words) >= 2 or (len(key) >= 6 and key not in STOP and len(recs) == 1):
        names[key] = rec
# longest names first so "sentinel of the sands" wins over "sentinel"
order = sorted(names, key=lambda k: -len(k))
pat = re.compile(r"\b(" + "|".join(re.escape(k) for k in order) + r")\b")


def norm(s):
    s = s.lower().replace("’", "'")
    s = re.sub(r"[^a-z0-9' ]+", " ", s)
    return " ".join(s.split())


out = []
for line in open(sys.argv[1], encoding="utf-8"):
    m = re.match(r"\[(\d+):(\d+)\] (\w+)\s+(.*)", line)
    if not m:
        continue
    t = int(m.group(1)) * 60 + int(m.group(2))
    txt = norm(m.group(4))
    hits = pat.findall(txt)
    for h in hits:
        rec = names[h]
        out.append((t, m.group(3), rec["id"], rec["name"], rec["type"]))
for t, spk, pid, name, typ in out:
    print(f"[{t//60:02d}:{t%60:02d}] {spk:8s} {pid:8s} {name}  ({typ})")
print(len(out), "mentions", file=sys.stderr)
