"""Timeline for the 1080p Pre-Rift rebuild, in frames of the filler-cut edit (60 fps).

Usage: python build_timeline.py <workdir> <out .ts>
workdir: cuts.json (the cut), aligned.json (word times), scenes_u.txt (slide changes in the OBS recording).
Slides come from the recording's own slide changes, read off the frames; the highlight follows the
card Blevins is naming, from the word times.
"""
import json, re, sys, os

WD, OUT = sys.argv[1], sys.argv[2]
FPS = 60
cj = json.load(open(os.path.join(WD, "cuts.json"), encoding="utf-8"))
aw = json.load(open(os.path.join(WD, "aligned.json"), encoding="utf-8"))
W = [w for s in aw["segments"] for w in s["words"]]
scenes = [float(x) for x in open(os.path.join(WD, "scenes_u.txt")).read().split()]
cuts = cj["cuts"]
TOTAL = sum(b - a for a, b in cj["keeps"])


def out_frame(t):
    """Source seconds -> frame of the cut. A time inside a cut lands where the cut closes."""
    f = int(round(t * FPS))
    removed = 0
    for c in cuts:
        if c["f1"] <= f:
            removed += c["f1"] - c["f0"]
        elif c["f0"] < f:
            return c["f0"] - removed
    return f - removed


def kept(t):
    f = int(round(t * FPS))
    return not any(c["f0"] <= f < c["f1"] for c in cuts)


LEGENDS = [
    ("Ekko", "Boy Who Shattered Time", "RAD-139"), ("Ziggs", "Hexplosives Expert", "RAD-141"),
    ("Mordekaiser", "Iron Revenant", "RAD-143"), ("Orianna", "Lady of Clockwork", "RAD-145"),
    ("K'Sante", "Pride of Nazumah", "RAD-147"), ("Seraphine", "Starry-Eyed Songstress", "RAD-151"),
    ("Evelynn", "Agony's Embrace", "RAD-153"), ("Jarvan IV", "Exemplar of Demacia", "RAD-155"),
    ("Riven", "The Exile", "RAD-149"),
]
# slide number in scenes_u.txt (1-based) -> what it shows. Read off the recording's slides.
# ("legend", i) | ("cards", legend, [ids]) | "overview" | "end" | None (Blevins' mis-click at 23:58, dropped)
SLIDES = {
    1: "overview",
    2: ("legend", 0), 3: ("cards", 0, ["RAD-003", "RAD-008"]), 4: ("cards", 0, ["RAD-049", "RAD-051"]), 5: ("cards", 0, ["RAD-077"]),
    6: ("legend", 1), 7: ("cards", 1, ["RAD-001", "RAD-096"]), 8: ("cards", 1, ["RAD-098", "RAD-006"]), 9: ("cards", 1, ["RAD-075"]),
    10: ("legend", 2), 11: ("cards", 2, ["RAD-121", "RAD-008"]), 12: ("cards", 2, ["RAD-120", "RAD-119"]), 13: ("cards", 2, ["RAD-049"]),
    14: ("legend", 3), 15: ("cards", 3, ["RAD-024", "RAD-052"]), 16: ("cards", 3, ["RAD-050", "RAD-028"]), 17: ("cards", 3, ["RAD-002"]),
    18: ("legend", 4), 19: ("cards", 4, ["RAD-031", "RAD-025"]), 20: ("cards", 4, ["RAD-070", "RAD-027"]), 21: ("cards", 4, ["RAD-117"]),
    22: ("legend", 5), 23: ("cards", 5, ["RAD-048", "RAD-122"]), 24: ("cards", 5, ["RAD-116", "RAD-118"]), 25: ("cards", 5, ["RAD-007", "RAD-047"]),
    26: ("legend", 6), 27: ("cards", 6, ["RAD-095", "RAD-100"]), 28: ("cards", 6, ["RAD-076", "RAD-070"]), 29: ("cards", 6, ["RAD-028", "RAD-051"]),
    30: ("legend", 7), 31: ("cards", 7, ["RAD-073", "RAD-075"]), 32: ("cards", 7, ["RAD-072", "RAD-116"]), 33: ("cards", 7, ["RAD-024"]),
    34: ("legend", 8), 35: None, 36: None, 37: ("cards", 8, ["RAD-027", "RAD-031"]), 38: ("cards", 8, ["RAD-028", "RAD-097"]), 39: ("cards", 8, ["RAD-074"]),
    40: "end",
}
# how each card is spoken (normalised words), whisper's spellings included
ALIASES = {
    "RAD-003": ["bilgewater tracker", "bilgewater"], "RAD-008": ["war scout"], "RAD-049": ["mech smith", "mechsmith", "industrious"],
    "RAD-051": ["parallel convergence"], "RAD-077": ["wrath of the freljord"], "RAD-001": ["amateur demolitionist", "demolitionist"],
    "RAD-096": ["satchel charge", "satchel"], "RAD-098": ["siren song", "siren's song"], "RAD-006": ["scorched earth"],
    "RAD-075": ["sky strike", "skystrike"], "RAD-121": ["onetwo punch", "one two punch"], "RAD-120": ["meticulous", "restorationist"],
    "RAD-119": ["hunting dog", "the dog"], "RAD-024": ["blossoming dream", "blossoming dreamroot", "bossman dreamroot"],
    "RAD-052": ["resource extractor"], "RAD-050": ["chronomancer"], "RAD-028": ["key burst", "ki burst"], "RAD-002": ["banner of conquest"],
    "RAD-031": ["ferryman"], "RAD-025": ["consult the heavens"], "RAD-070": ["hold them", "hold 'em", "hold em", "hold'em"],
    "RAD-027": ["iridescent", "avian"], "RAD-117": ["for demacia"], "RAD-048": ["high note"], "RAD-122": ["party crasher"],
    "RAD-116": ["concert poster"], "RAD-118": ["herald of the emperor", "herald"], "RAD-007": ["rally for war"], "RAD-047": ["fanfare"],
    "RAD-095": ["momentary companion"], "RAD-100": ["water's wage", "waters wage", "waters' wage"], "RAD-076": ["zeebles"],
    "RAD-073": ["pillaged armory"], "RAD-072": ["overloaded traveler"], "RAD-097": ["siren of the shallows"], "RAD-074": ["raving witness"],
}
norm = lambda t: re.sub(r"[^a-z0-9']", "", t.lower().replace("’", "'"))
words = [(out_frame(w["as"]), norm(w["w"])) for w in W if kept(w["as"]) and norm(w["w"])]
toks = [t for _, t in words]


def mentions(card, f0, f1):
    hits = []
    for alias in ALIASES[card]:
        a = alias.split()
        for k in range(len(words) - len(a) + 1):
            if f0 <= words[k][0] < f1 and toks[k:k + len(a)] == a:
                hits.append(words[k][0])
    return sorted(set(hits))


starts = [(i + 1, out_frame(t)) for i, t in enumerate(scenes)]
starts = [(n, f) for n, f in starts if SLIDES[n] is not None]
slides, pair_seen = [], {}
for k, (n, f) in enumerate(starts):
    end = starts[k + 1][1] if k + 1 < len(starts) else TOTAL
    spec = SLIDES[n]
    s = {"n": n, "start": 0 if spec == "overview" else f, "end": end}
    if spec == "overview":
        s.update(kind="overview", legend=-1, cards=[], role="", focus=[])
    elif spec == "end":
        s.update(kind="end", legend=-1, cards=[], role="", focus=[])
    elif spec[0] == "legend":
        s.update(kind="legend", legend=spec[1], cards=[LEGENDS[spec[1]][2]], role="", focus=[])
    else:
        _, leg, ids = spec
        nth = pair_seen.get(leg, 0) + 1
        pair_seen[leg] = nth
        role = "commons12" if nth == 1 else "commons34" if nth == 2 else "wild"
        focus = [{"frame": f, "idx": 0}] if len(ids) == 1 else []
        if len(ids) > 1:
            ev = sorted((m, i) for i, c in enumerate(ids) for m in mentions(c, f, end))
            last, cur = -10 ** 9, -1
            for m, i in ev:
                # a name dropped within 4 s of the last switch is the intro list ("Tracker and War Scout") or a comparison
                # ("not quite as good as Blossoming Dreamroot"), not a switch
                if i != cur and (cur == -1 or m - last >= 4 * FPS):
                    focus.append({"frame": m, "idx": i}); last, cur = m, i
        s.update(kind="cards", legend=leg, cards=ids, role=role, focus=focus)
    slides.append(s)

# the intro: the full-frame cam runs until the recording cuts to the title slide
intro_end = out_frame(scenes[0])
# Riven's legend: he apologises that only the Chinese art is out; the English card is shown, so say why
ap = next(i for i, w in enumerate(W) if norm(w["w"]) == "apologies" and w["as"] > 1400)
here = next(i for i in range(ap, ap + 40) if norm(W[i]["w"]) == "here" and norm(W[i - 1]["w"]) == "art")
note = {"start": out_frame(W[ap]["as"]), "end": out_frame(W[here]["ae"]) + 2 * FPS}

ts = ["// GENERATED by build_timeline.py from the filler cut + the OBS recording's slide changes. Frames at 60 fps.",
      f"export const PR_FPS = {FPS};", f"export const PR_FRAMES = {TOTAL};", f"export const INTRO_END = {intro_end};",
      "export interface PRLegend { champion: string; title: string; card: string }",
      "export const PR_LEGENDS: PRLegend[] = " + json.dumps([{"champion": a, "title": b, "card": c} for a, b, c in LEGENDS]) + ";",
      'export type PRRole = "" | "commons12" | "commons34" | "wild";',
      'export interface PRSlide { n: number; kind: "overview" | "legend" | "cards" | "end"; start: number; end: number; legend: number; cards: string[]; role: PRRole; focus: { frame: number; idx: number }[] }',
      "export const PR_SLIDES: PRSlide[] = " + json.dumps(slides, indent=1) + ";",
      f"export const RIVEN_NOTE = {{ start: {note['start']}, end: {note['end']} }};", ""]
open(OUT, "w", encoding="utf-8").write("\n".join(ts))
print("total", TOTAL, "intro_end", intro_end, "slides", len(slides), "note", note)
for s in slides:
    print(f"  {s['n']:2d} {s['kind']:8s} {s['start'] / 60:7.1f}-{s['end'] / 60:7.1f} leg={s['legend']} {s['role']:9s} {s['cards']} focus={[(round(e['frame'] / 60, 1), e['idx']) for e in s['focus']]}")
