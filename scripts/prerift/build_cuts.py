"""Turn the aligned transcript into a frame-accurate cut list.

Usage: python build_cuts.py <aligned.json> <env_db.npy> <out cuts.json>

Cut kinds:
  filler   um / uh
  phrase   comma-wrapped "you know", filler "I mean"
  restart  false starts, repeats, self-corrections (hand-picked below)
  trim     content-level trims (a redundant sentence; listed separately for the editor)
  pause    dead air over PAUSE_MAX shortened
"""
import json, re, sys, math
import numpy as np

ALIGNED, ENV, OUT = sys.argv[1:4]
FPS = 60
PAUSE_MAX, PAUSE_KEEP_SENT, PAUSE_KEEP_MID = 0.85, 0.55, 0.45
D_SENT, D_COMMA, D_NONE = 0.30, 0.16, 0.08
SIL_DB = -52.0

# (approx source seconds, kind, pattern). Words in [brackets] are cut; the rest is context that must match.
MANUAL = [
    (29.7, "trim", "kit [so without further ado let's jump on in and talk about some commas to look out for for each of the legends in radiance] so little preview"),
    (45.9, "restart", "domains of [your uh of] your legend"),
    (75, "restart", "in limited [you are mostly going to be you are] you are completely limited"),
    (84, "restart", "so yes [you're gonna want to you're gonna want to] you're gonna want to play your splashy"),
    (136, "restart", "war scout [both uh] bilgewater tracker very solid"),
    (142, "restart", "is great [being able to deal damage um] being able to deal damage to up to"),
    (165, "restart", "you may even just have [a uh] an accelerate unit"),
    (191, "restart", "bounce him back [with the other uh] with the blue echo"),
    (222, "restart", "solid card [in um in um] in radiance"),
    (264, "restart", "[if you have the] if you have the runes"),
    (302, "restart", "ziggs's [uh spell uh sorry] legend ability"),
    (409, "restart", "and [guess what] guess what is a friendly gear"),
    (462, "restart", "common level [in uh] in radiance in yellow"),
    (496, "restart", "a little bit [of additional] of additional value"),
    (508, "restart", "war scout early [you can of course] you're kind of happy"),
    (538, "restart", "so [you can get him uh] you can get the meticulous"),
    (589, "restart", "so [that] i think industrious"),
    (641, "restart", "potentially [starting well] starting a showdown"),
    (654, "restart", "showdown [you are going] if you win that combat"),
    (666, "restart", "draw one [also the deploy unit is readied] the deploy gear is readied"),
    (688, "restart", "in mind [you do want a] you're probably going to want"),
    (708, "restart", "solid stats [uh i mean] a little bit understated [kind of um] but not really [on] on attack"),
    (728, "restart", "deploy gear and [you are um you know] you're holding a lot"),
    (844, "trim", "bread and butter card [i would play i don't know the max number of copies i would play but it's certainly] i would play at least three"),
    (867, "restart", "is just [a solid uh] a solid pump spell"),
    (903, "restart", "and then slowly [getting more and more] accruing more value"),
    (921, "restart", "kassante's [game uh] gameplay loop"),
    (964, "restart", "high note [i mean] pretty much anything that has to do with music [and has] and or has seraphine"),
    (980, "restart", "and [give it more um] give it more oomph"),
    (988, "restart", "give it more oomph [uh which is automatically i mean it's] that's going to be a bread and butter card"),
    (995, "restart", "very solid card [i mean] giving minus might in combat is [uh] a [proven uh] proven good card"),
    (1015, "restart", "[if you are] if the gameplay loop is setting up"),
    (1021, "restart", "all of a sudden [you are getting uh you know] you're turning your units [into uh] into little [energy um] energy batteries"),
    (1030, "restart", "which is really cool [and i think that this uh] i don't think you're going to want"),
    (1046, "restart", "is going to be [i think a uh] as you can imagine a card"),
    (1075, "restart", "one cost gear [you're] you're fine with that"),
    (1118, "restart", "maybe be left [with a] with a recruit"),
    (1122, "restart", "ways to get [those um uh] the one cost"),
    (1131, "restart", "but the fanfare [i mean] even just as is"),
    (1203, "restart", "[it does uh a gold] it does allow you to"),
    (1205, "restart", "not that strong [i don't think um] you don't obviously want"),
    (1214, "restart", "you can get [a cycle from uh you can get a] a draw discard from evelyn"),
    (1234, "restart", "and they are readied [which is um the three gold gear tokens are readied the first the] if you just play it normally"),
    (1276, "restart", "sneaky zeebles [uh with uh with] for evelyn"),
    (1290, "restart", "get that [uh reduction that] cost reduction"),
    (1342, "restart", "who is another one [i mean i think with kassante] him and kassante"),
    (1355, "restart", "[um uh quite] seems quite obvious"),
    (1377, "restart", "you're going to have a [sweet gear to um uh to or you're going to have a] sweet unit to play"),
    (1432, "restart", "we get the cool [overnumbered chip uh sorry um the] overnumbered chinese art"),
    (1440, "restart", "and [if you] if you're unaware"),
    (1452, "restart", "really get [those uh] those holds set up"),
    (1567, "trim", "was i wrong [come you know watch this video now] hopefully this helps you"),
]
KEEP_I_MEAN_NEAR = [771]  # "If you can stack up multiple, I mean, more power to you" (12:51) stays


def norm(t):
    return re.sub(r"[^a-z0-9']", "", t.lower().replace("’", "'"))


d = json.load(open(ALIGNED, encoding="utf-8"))
W = [w for s in d["segments"] for w in s["words"]]
N = len(W)
db = np.load(ENV)
toks = [norm(w["w"]) for w in W]
kind = [None] * N

# fillers
for i, t in enumerate(toks):
    if t in ("um", "uh"):
        kind[i] = "filler"
# comma-wrapped "you know," and filler "I mean,"
for i in range(N - 1):
    if toks[i] == "you" and toks[i + 1] == "know" and W[i + 1]["w"].strip().endswith(","):
        kind[i] = kind[i] or "phrase"; kind[i + 1] = kind[i + 1] or "phrase"
    if toks[i] == "i" and toks[i + 1] == "mean" and W[i + 1]["w"].strip().endswith(","):
        if not any(abs(W[i]["s"] - t) < 3 for t in KEEP_I_MEAN_NEAR):
            kind[i] = kind[i] or "phrase"; kind[i + 1] = kind[i + 1] or "phrase"

# hand-picked
for approx, k, pat in MANUAL:
    pw, cutmask, inb = [], [], False
    for tok in re.findall(r"\[|\]|[^\s\[\]]+", pat):
        if tok == "[": inb = True
        elif tok == "]": inb = False
        else:
            pw.append(norm(tok)); cutmask.append(inb)
    best = None
    for s in range(N - len(pw) + 1):
        if toks[s:s + len(pw)] == pw and abs(W[s]["s"] - approx) < 30:
            if best is None or abs(W[s]["s"] - approx) < abs(W[best]["s"] - approx):
                best = s
    if best is None:
        sys.exit(f"pattern not found near {approx}: {pat}")
    for j, c in enumerate(cutmask):
        if c:
            kind[best + j] = k if kind[best + j] in (None, "filler", "phrase") or k == "trim" else kind[best + j]

def end_punct(i):
    t = W[i]["w"].strip()
    return "sent" if t[-1:] in ".?!" else ("comma" if t[-1:] in ",;:" else "none")

# ---- voiced islands from the 10 ms envelope (gaps under 30 ms merged, blips under 30 ms dropped)
voiced = db > SIL_DB
ISL, k = [], 0
while k < len(voiced):
    if voiced[k]:
        j = k
        while j < len(voiced) and voiced[j]:
            j += 1
        if ISL and k - ISL[-1][1] < 3:
            ISL[-1][1] = j
        else:
            ISL.append([k, j])
        k = j
    else:
        k += 1
ISL = [(a * 0.01, b * 0.01) for a, b in ISL if b - a >= 3]
starts = np.array([a for a, _ in ISL])

def island_at(t):
    k = int(np.searchsorted(starts, t, side="right")) - 1
    return ISL[k] if k >= 0 and ISL[k][0] <= t < ISL[k][1] else None

def islands_between(L, R):
    return [(a, b) for a, b in ISL if a >= L - 1e-6 and b <= R + 1e-6]

def silent_after(t, cap):
    if island_at(t + 0.005):
        return 0.0  # seam sits inside speech (a fused join): no padding to give
    nxt = [a for a, _ in ISL if a >= t - 1e-6]
    return min(cap, (min(nxt) - t) if nxt else cap)

def silent_before(t, cap):
    if island_at(t - 0.005):
        return 0.0
    prv = [b for _, b in ISL if b <= t + 1e-6]
    return min(cap, (t - max(prv)) if prv else cap)

def seams(p, nx, i=None, j=None):
    """Left seam = where the kept word before really stops, right seam = where the kept word after really starts.
    The aligner is trusted for real words; the island under its time stretches it to the true edge."""
    pE = W[p]["ae"] if p >= 0 else 0.0
    nS = W[nx]["as"] if nx < N else d["duration"]
    A, B = island_at(pE - 0.005), island_at(nS + 0.005)
    L = A[1] if A else pE
    R = B[0] if B else nS
    # a short burst right after the word (a stop consonant's release) belongs to the word
    for a_, b_ in ISL:
        if L <= a_ < L + 0.10 and b_ - a_ < 0.10 and b_ < R:
            L = b_
        elif a_ >= L + 0.10:
            break
    # A real word at the cut's edge that runs straight into its neighbour shares one island with it: cut on the
    # word boundary (quietest 10 ms between the two aligned words) instead. Fillers are left to the islands,
    # because the aligner places um/uh worst of all.
    if i is not None and toks[i] not in ("um", "uh") and A and A[1] > W[i]["as"] + 0.04:
        L = quietest(W[p]["ae"], W[i]["as"])
    if j is not None and toks[j] not in ("um", "uh") and B and B[0] < W[j]["ae"] - 0.04:
        R = quietest(W[j]["ae"], W[nx]["as"])
    return L, R

def quietest(a, b):
    lo, hi = int(round(min(a, b) * 100)) - 2, int(round(max(a, b) * 100)) + 3
    return (lo + int(np.argmin(db[lo:hi]))) * 0.01 + 0.005

# Hand-set where the aligner squeezed a repeated phrase; points read off the 10 ms envelope.
# Whisper looped "give the plus two" and "just a solid card overall" (said once, zero-length timestamps on the copy),
# so those are not cut at all; "you're gonna want to" was said twice, not three times.
OVERRIDE = {88.14: (88.58, 89.10), 760.57: (760.68, 761.30)}  # approx source second -> (start, end) or None to skip; filled from the verification pass

cuts = []
i = 0
while i < N:
    if kind[i] is None:
        i += 1; continue
    j = i
    while j + 1 < N and kind[j + 1] is not None:
        j += 1
    p, nx = i - 1, j + 1
    kinds = sorted(set(kind[i:j + 1]), key=["trim", "restart", "phrase", "filler"].index)
    text = "".join(W[k]["w"] for k in range(i, j + 1)).strip()
    rec = {"kind": kinds[0], "text": text, "words": [i, j],
           "before": W[p]["w"].strip() if p >= 0 else "", "after": W[nx]["w"].strip() if nx < N else ""}
    # pause to leave at the join, by the punctuation that the listener will hear at the seam
    punct = end_punct(j) if kinds[0] in ("trim", "restart") and end_punct(j) == "sent" else (end_punct(p) if p >= 0 else "sent")
    D = {"sent": D_SENT, "comma": D_COMMA, "none": D_NONE}[punct]
    L, R = seams(p, nx, i, j)
    content = islands_between(L, R)
    if R > L and content:
        pre = min(D * 0.6, silent_after(L, D))
        post = min(D - pre, silent_before(R, D))
        rec.update(start=L + pre, end=R - post)
        voiced_s = sum(b_ - a_ for a_, b_ in content)
        if kinds[0] in ("filler", "phrase") and voiced_s > 0.25 * (j - i + 1) + 0.9:
            rec["flag"] = f"{voiced_s:.2f}s of voice for {j - i + 1} word(s): whisper may have missed words"
    else:
        # filler fused into a neighbour: fall back to the aligner's own span, snapped to the quietest 10 ms nearby
        def quiet(t):
            f = int(round(t * 100)); w_ = db[max(0, f - 4):f + 5]
            return (max(0, f - 4) + int(np.argmin(w_))) * 0.01
        rec.update(start=quiet(W[i]["as"]), end=quiet(W[j]["ae"]), flag="fused with a neighbour word: tight join")
    for t0, ov in OVERRIDE.items():
        if abs(rec.get("start", W[i]["as"]) - t0) < 1.0 or abs(W[i]["as"] - t0) < 0.6:
            if ov is None:
                rec = None
            else:
                rec.update(start=ov[0], end=ov[1], flag="hand-set")
            break
    if rec and rec["end"] - rec["start"] > 0.02:
        cuts.append(rec)
    i = j + 1

# second-pass fillers: um/uh the re-transcribed cut still heard, mapped back to source seconds. Cut only an
# island that stands alone (silence both sides, under 0.9 s) and that no kept word overlaps.
import os
xf = os.path.join(os.path.dirname(ALIGNED), "extra_fillers.json")
extra_skipped = []
cut_spans = [(c["start"], c["end"]) for c in cuts]
for t in (json.load(open(xf)) if os.path.exists(xf) else []):
    isl = island_at(t) or min(ISL, key=lambda x: min(abs(x[0] - t), abs(x[1] - t)))
    if min(abs(isl[0] - t), abs(isl[1] - t), 0 if isl[0] <= t < isl[1] else 9) > 0.15 or isl[1] - isl[0] > 0.9:
        extra_skipped.append((t, "no standalone island")); continue
    if any(a_ <= isl[0] and isl[1] <= b_ for a_, b_ in cut_spans):
        continue  # already inside a cut
    overl = [k for k in range(N) if kind[k] is None and toks[k] not in ("um", "uh")
             and min(W[k]["ae"], isl[1]) - max(W[k]["as"], isl[0]) > 0.5 * (W[k]["ae"] - W[k]["as"])]
    if overl:
        extra_skipped.append((t, "overlaps kept word " + W[overl[0]]["w"].strip())); continue
    k = ISL.index(isl)
    prev_end = ISL[k - 1][1] if k else 0.0
    next_start = ISL[k + 1][0] if k + 1 < len(ISL) else d["duration"]
    cuts.append({"start": prev_end + min(isl[0] - prev_end, 0.10), "end": next_start - min(next_start - isl[1], 0.06),
                 "kind": "filler", "text": "um/uh (2nd pass)", "words": [0, 0], "before": "", "after": ""})
print("2nd-pass fillers skipped:", extra_skipped)

# dead air between two kept words, only where the waveform is actually silent
kept = [k for k in range(N) if kind[k] is None]
skipped_pauses = []
for a, b in zip(kept, kept[1:]):
    if b != a + 1:
        continue
    L, R = seams(a, b)
    if R - L > PAUSE_MAX:
        voice = sum(y - x for x, y in islands_between(L, R))
        if voice > 0.12:
            skipped_pauses.append((round(L, 2), round(R, 2), round(voice, 2), W[a]["w"].strip(), W[b]["w"].strip()))
            continue
        keep = PAUSE_KEEP_SENT if end_punct(a) == "sent" else PAUSE_KEEP_MID
        cuts.append({"start": L + keep * 0.6, "end": R - keep * 0.4, "kind": "pause",
                     "text": f"{R - L:.2f}s pause", "words": [a, b], "before": W[a]["w"].strip(), "after": W[b]["w"].strip()})
print("pauses left alone (sound whisper did not transcribe):", skipped_pauses)

# head: start 0.35 s before the first word
cuts.append({"start": 0.0, "end": max(0.0, W[0]["as"] - 0.35), "kind": "pause", "text": "head", "words": [0, 0], "before": "", "after": W[0]["w"].strip()})

# frame snap + merge
for c in cuts:
    c["f0"] = int(round(c["start"] * FPS)); c["f1"] = int(round(c["end"] * FPS))
cuts = [c for c in cuts if c["f1"] > c["f0"]]
cuts.sort(key=lambda c: c["f0"])
merged = []
for c in cuts:
    if merged and c["f0"] <= merged[-1]["f1"] + 2:
        m = merged[-1]
        m["f1"] = max(m["f1"], c["f1"]); m["end"] = max(m["end"], c["end"])
        m["text"] += " | " + c["text"]; m["after"] = c["after"]
        order = ["trim", "restart", "phrase", "filler", "pause"]
        m["kind"] = min(m["kind"], c["kind"], key=order.index)
    else:
        merged.append(dict(c))
total_frames = 94846
keeps, pos = [], 0
for c in merged:
    if c["f0"] > pos:
        keeps.append([pos, c["f0"]])
    pos = c["f1"]
keeps.append([pos, total_frames])
removed = sum(c["f1"] - c["f0"] for c in merged)
json.dump({"fps": FPS, "total_frames": total_frames, "cuts": merged, "keeps": keeps}, open(OUT, "w", encoding="utf-8"), indent=1)
from collections import Counter
print("cuts", len(merged), Counter(c["kind"] for c in merged))
print(f"removed {removed / FPS:.1f}s of {total_frames / FPS:.1f}s -> {(total_frames - removed) / FPS / 60:.2f} min; keeps {len(keeps)}")
print("flags", [(round(c['start'], 2), c['text']) for c in merged if c.get("flag")])
