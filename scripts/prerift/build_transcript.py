"""Transcript, captions and chapters for the cut, from the aligned words that survived it.

Usage: python build_transcript.py <workdir> <timeline .ts> <out dir>
Writes Transcript.txt (clean, by chapter and slide, card names corrected), Captions.srt,
Transcript - source verbatim.txt (every word incl. fillers, source timecodes) and chapters.json.
"""
import json, os, re, sys

WD, TL, OUT = sys.argv[1:4]
os.makedirs(OUT, exist_ok=True)
FPS = 60
cj = json.load(open(os.path.join(WD, "cuts.json"), encoding="utf-8"))
aw = json.load(open(os.path.join(WD, "aligned.json"), encoding="utf-8"))
W = [w for s in aw["segments"] for w in s["words"]]
cuts = cj["cuts"]
src = open(TL, encoding="utf-8").read()
slides = json.loads(src[src.index("PR_SLIDES: PRSlide[] = ") + len("PR_SLIDES: PRSlide[] = "):src.index("];", src.index("PR_SLIDES")) + 1])
legends = json.loads(src[src.index("PR_LEGENDS: PRLegend[] = ") + len("PR_LEGENDS: PRLegend[] = "):src.index(";", src.index("PR_LEGENDS: PRLegend[] = "))])


def out_s(t):
    f = int(round(t * FPS)); removed = 0
    for c in cuts:
        if c["f1"] <= f: removed += c["f1"] - c["f0"]
        elif c["f0"] < f: return (c["f0"] - removed) / FPS
    return (f - removed) / FPS


def kept(t):
    f = int(round(t * FPS))
    return not any(c["f0"] <= f < c["f1"] for c in cuts)


norm = lambda t: re.sub(r"[^a-z']", "", t.lower())
# Card, champion and set names, checked 2026-10-15 against Riot's card gallery (playriftbound.com
# __NEXT_DATA__, every printing): spellings, punctuation ("For Demacia!", "Hold 'Em") and capitals as printed.
# These also run on the verbatim transcript, which keeps every spoken word but spells names right.
NAMES = [
    (r"\bEcho('s)?\b", r"Ekko\1"), (r"\b[KC]assante('s)?\b", r"K'Sante\1"), (r"\bEvelyn\b", "Evelynn"), (r"\bOriana\b", "Orianna"),
    (r"\bthe boy who shattered time\b", "the Boy Who Shattered Time"),
    (r"\b[Kk]ey [Bb]urst\b", "Ki Burst"), (r"\b(?:[Bb]lossoming [Dd]ream [Rr]oot|Bossman Dreamroot|[Bb]lossoming [Dd]reamroot)\b", "Blossoming Dreamroot"),
    (r"\b[Mm]ech [Ss]mith(s)?\b", r"Mechsmith\1"), (r"\b[Ss]ky ?[Ss]trike [Ss]quadron\b", "Skystrike Squadron"), (r"\bSiren Song\b", "Siren's Song"),
    (r"\ba pride of a Nazuma\b", "Pride of Nazumah"), (r"\b[Hh]old ?(?:them|'em)\b", "Hold 'Em"), (r"\b[Cc]onsult the [Hh]eavens\b", "Consult the Heavens"),
    (r"\b[Ff]or Demacia\b(?!!)", "For Demacia!"), (r"\b[Hh]igh note\b", "High Note"), (r"\b[Tt]he water's wage\b", "The Waters' Wage"),
    (r"\b[Mm]omentary companion\b", "Momentary Companion"), (r"\b[Rr]ally for war\b", "Rally for War"), (r"\bfanfare\b", "Fanfare"),
    (r"\b[Cc]oncert [Pp]oster\b", "Concert Poster"), (r"\b[Dd]ragon form\b", "Dragon Form"), (r"\b[Pp]rogress day\b", "Progress Day"),
    (r"\b[Oo]ne[- ][Tt]wo [Pp]unch(es)?\b", r"One-Two Punch\1"), (r"\brecruit(s?)\b", r"Recruit\1"),
    (r"\bIncidental Bomb Tokens\b", "incidental Bomb tokens"), (r"\bBomb Token(s?)\b", r"Bomb token\1"),
    (r"\bfirst mate\b", "First Mate"), (r"\bRasa\b", "Rhasa"), (r"\bunleashed\b", "Unleashed"),
]
FIX = NAMES + [
    (r"\bOpen Battlefield\b", "open battlefield"), (r"\bEkko's Colors\b", "Ekko's colors"), (r"\b[Cc]onstructors?\b", "Constructed"),
    (r"\b[Cc]onstructed\b", "Constructed"), (r"\b([Ii]n|for|of|a) limited\b", r"\1 Limited"),
    (r"\blimited (formats?|games?|cards?)\b", r"Limited \1"), (r"\b[Pp]re-?[Rr]ift(s)?\b", r"Pre-Rift\1"),
    (r"\bgood on commons\b", "good uncommons"), (r"\bhuge blood\b", "huge blowout"), (r"\bhuge blow and\b", "huge blowout and"),
    (r"\bJarvan for old J4\b", "Jarvan, or old J4"), (r"\bwhen I move real top card\b", "when I move, reveal the top card"),
    (r"\bgear deployed by Battlefield IF plus one\b", "gear with Deploy at my battlefield, I have plus one"),
    (r"\bsee common So\b", "see commons. So"), (r"\bseeded\b", "Seeded"), (r"\bSeeded Legend Pack\b", "Seeded Legend pack"),
]


def fix(t, cap=True):
    for a, b in FIX:
        t = re.sub(a, b, t)
    t = re.sub(r"\s+([,.?!])", r"\1", t)
    t = re.sub(r",\s*,", ",", t)
    # captions are fragments of sentences, so only a real sentence start is capitalised there
    # ("For Demacia!" ends in a "!" that doesn't end the sentence)
    t = re.sub(r"(^|(?<!Demacia)[.?!]\s+)([a-z])" if cap else r"((?<!Demacia)[.?!]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), t)
    return t.strip()


# A word survives the cut if its middle does (a fused join can clip the first few ms of a kept word).
FILLER = {"um", "uh", "you", "know", "i", "mean"}
words, skipped = [], []
for w in W:
    t = w["w"].strip()
    if not t:
        continue
    if not kept((w["as"] + w["ae"]) / 2) or norm(t) in ("um", "uh"):
        skipped.append(t); continue
    if words and (t.startswith("'") or t.startswith("-")):
        words[-1]["w"] += t; words[-1]["e"] = out_s(w["ae"]); skipped = []; continue
    # "players, um, love" reads "players love": when only fillers were dropped, their comma goes with them
    if skipped and words and words[-1]["w"].endswith(",") and skipped[-1].endswith(",") and all(norm(x) in FILLER for x in skipped):
        words[-1]["w"] = words[-1]["w"][:-1]
    skipped = []
    words.append({"w": t, "s": out_s(w["as"]), "e": out_s(w["ae"]), "src": w["as"]})
# whisper loops repeat a phrase it heard once ("just a solid card overall, just a solid card overall");
# real restarts of 3+ words were cut, so a back-to-back repeat left here is a loop: drop the copy
k = 0
while k < len(words):
    for n in range(8, 2, -1):
        a = [norm(x["w"]) for x in words[k:k + n]]
        b = [norm(x["w"]) for x in words[k + n:k + 2 * n]]
        if len(b) == n and a == b:
            del words[k + n:k + 2 * n]
            break
    k += 1

# Glue each multi-word card name into one token, so a caption break can't land inside it and leave a
# half-name ("Key / Burst") that the per-caption fix can't see. Names come from Riot's gallery if the
# check folder is there (cardcheck/names.json), otherwise from what NAMES writes.
_nj = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cardcheck", "names.json")
OFFICIAL = set(json.load(open(_nj, encoding="utf-8"))["names"]) if os.path.exists(_nj) else {b for _, b in NAMES if " " in b}
OFFICIAL = {n for n in OFFICIAL if " " in n}
def _name_of(span):
    t = re.sub(r"[,.?!;:]+$", "", span)
    for a, b in NAMES:
        t = re.sub(a, b, t)
    t = re.sub(r"^the (?=[A-Z])", "", t)
    return t if t in OFFICIAL else None
k = 0
while k < len(words):
    for n in range(5, 1, -1):
        span = words[k:k + n]
        if len(span) == n and _name_of(" ".join(x["w"] for x in span)):
            words[k:k + n] = [{"w": " ".join(x["w"] for x in span), "s": span[0]["s"], "e": span[-1]["e"], "src": span[0]["src"]}]
            break
    k += 1

def ts(t, ms=False):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f"{h:02d}:{m:02d}:{s:06.3f}".replace(".", ",") if ms else (f"{h}:{m:02d}:{int(s):02d}" if h else f"{m}:{int(s):02d}")


# chapters: each legend from the moment he names it, close to its reveal
names = {"Ekko": ["echo"], "Ziggs": ["ziggs"], "Mordekaiser": ["mordekaiser"], "Orianna": ["orianna", "oriana"], "K'Sante": ["kassante", "cassante"],
         "Seraphine": ["seraphine"], "Evelynn": ["evelyn", "evelynn"], "Jarvan IV": ["jarvan"], "Riven": ["riven"]}
chapters = [{"t": 0.0, "title": "Why commons win Pre-Rifts"}]
for s in slides:
    if s["kind"] == "legend":
        L = legends[s["legend"]]
        t0 = s["start"] / FPS
        hit = next((w["s"] for w in words if t0 - 12 <= w["s"] <= t0 + 3 and norm(w["w"]) in names[L["champion"]]), t0)
        chapters.append({"t": max(0.0, hit - 1.5), "title": f"{L['champion']}, {L['title']}"})
    if s["kind"] == "end":
        chapters.append({"t": s["start"] / FPS, "title": "How did your Pre-Rift go?"})
json.dump(chapters, open(os.path.join(OUT, "chapters.json"), "w", encoding="utf-8"), indent=1)

# clean transcript: chapter headings, one paragraph per slide
lines = ["Blevins: Radiance Pre-Rift Guide, commons to look out for (Turn'em Sideways)",
         "Transcript of the edit (fillers removed). Timecodes match the edited video.", ""]
bounds = [c["t"] for c in chapters] + [1e9]
# A chapter starts 1.5 s before the legend is named, which can land inside a sentence. Keep that sentence
# whole: if it names the new legend ("And start with Ekko, the Boy Who Shattered Time.") it opens the new
# chapter's text; otherwise ("So really liking For Demacia! | for K'Sante.") it closes the old one.
# Only the text moves; the chapter's own timecode stays as published.
ends = lambda w: re.search(r"[.?!]$", w["w"])
for bi in range(1, len(bounds) - 1):
    i = next((j for j, w in enumerate(words) if w["s"] >= bounds[bi]), len(words))
    if i == 0 or ends(words[i - 1]):
        continue
    a = i
    while a > 0 and not ends(words[a - 1]):
        a -= 1
    b = i
    while b < len(words) - 1 and not ends(words[b]):
        b += 1
    champ = chapters[bi]["title"].split(",")[0]
    is_champ = lambda w: norm(w["w"]) in names.get(champ, []) or champ.lower() in w["w"].lower()
    m = next((j for j in range(a, b + 1) if is_champ(words[j])), None)
    new = None
    if m is not None:
        # names the new legend: open its chapter at the sentence start, or failing that (the recognizer
        # can run a minute without a full stop) at the last comma before the name, within 8 s either way
        if bounds[bi] - words[a]["s"] <= 8:
            new = words[a]["s"] - 0.001
        else:
            c = next((j for j in range(m - 1, a - 1, -1) if re.search(r"[,.?!;]$", words[j]["w"])), None)
            if c is not None and bounds[bi] - words[c + 1]["s"] <= 8:
                new = words[c + 1]["s"] - 0.001
    elif words[b]["s"] - bounds[bi] <= 6:
        new = words[b]["s"] + 0.001
    if new is None:
        continue
    print(f"  chapter {ts(bounds[bi])}: text break at {ts(new)} so it opens {' '.join(w['w'] for w in words if w['s'] > new)[:60]!r}")
    bounds[bi] = new
for ci, c in enumerate(chapters):
    lines.append(f"## [{ts(c['t'])}] {c['title']}")
    cw = [w for w in words if bounds[ci] <= w["s"] < bounds[ci + 1]]
    cuts_at = sorted({s["start"] / FPS for s in slides if bounds[ci] < s["start"] / FPS < bounds[ci + 1]})
    para, start = [], None
    for w in cw:
        if cuts_at and w["s"] >= cuts_at[0] and para and re.search(r"[.?!]$", para[-1]):
            lines.append(f"[{ts(start)}] " + fix(" ".join(para))); para = []
            while cuts_at and w["s"] >= cuts_at[0]:
                cuts_at.pop(0)
        if not para:
            start = w["s"]
        para.append(w["w"])
    if para:
        lines.append(f"[{ts(start)}] " + fix(" ".join(para)))
    lines.append("")
open(os.path.join(OUT, "Transcript.txt"), "w", encoding="utf-8").write("\n".join(lines))

# captions: 2 lines of 42 at most, 6 s at most, broken at punctuation where possible
cues, cur = [], []
def flush():
    if cur:
        cues.append((cur[0]["s"], cur[-1]["e"], " ".join(w["w"] for w in cur))); cur.clear()
for i, w in enumerate(words):
    cur.append(w)
    text = " ".join(x["w"] for x in cur)
    nxt = words[i + 1] if i + 1 < len(words) else None
    long = len(text) > 70 or (cur[-1]["e"] - cur[0]["s"]) > 5.5
    gap = nxt and nxt["s"] - w["e"] > 0.6
    if (re.search(r"[.?!]$", w["w"]) and len(text) > 25) or long or gap or (re.search(r",$", w["w"]) and len(text) > 55):
        flush()
flush()
srt = []
for k, (a, b, t) in enumerate(cues):
    nb = cues[k + 1][0] if k + 1 < len(cues) else b + 2
    b = min(max(b, a + 0.8), nb - 0.02)
    t = fix(t, cap=False)
    if len(t) > 42:
        mid = len(t) // 2
        sp = min((m.start() for m in re.finditer(" ", t)), key=lambda x: abs(x - mid))
        t = t[:sp] + "\n" + t[sp + 1:]
    srt.append(f"{k + 1}\n{ts(a, True)} --> {ts(b, True)}\n{t}\n")
open(os.path.join(OUT, "Captions.srt"), "w", encoding="utf-8").write("\n".join(srt))

# verbatim source transcript, fillers and all, at source timecodes
vl = ["Blevins Radiance Prerift video.mov: verbatim (fillers kept), timecodes of the ORIGINAL recording.",
      "Card and champion names are spelled as printed (the speech recognizer heard Ekko as \"Echo\", K'Sante as \"Kassante\", ...).", ""]
segs = [[seg["words"][0]["as"], [w["w"].strip() for w in seg["words"] if w["w"].strip()]] for seg in aw["segments"] if seg["words"]]
# a name the recognizer split across two segments ("consult the" | "heavens") moves whole onto the first line
for i in range(len(segs) - 1):
    tail, head = segs[i][1], segs[i + 1][1]
    hit = next(((t, k) for k in range(1, 4) for t in range(1, 4)
                if len(tail) >= t and len(head) > k and _name_of(" ".join(tail[-t:] + head[:k]))), None)
    if hit:
        segs[i][1] = tail + head[:hit[1]]
        segs[i + 1][1] = head[hit[1]:]
for start, ws in segs:
    line = " ".join(ws)
    for a, b in NAMES:
        line = re.sub(a, b, line)
    vl.append(f"[{ts(start)}] " + line)
open(os.path.join(OUT, "Transcript - source verbatim.txt"), "w", encoding="utf-8").write("\n".join(vl))
print(len(words), "words,", len(cues), "captions")
for c in chapters:
    print(ts(c["t"]), c["title"])
