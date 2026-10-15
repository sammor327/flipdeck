# Align the cleaned Premiere transcript onto whisper's word timings.
#
#   py -3 -I align-captions.py "<clean premiere txt>" "<whisper captions.json>" "<out captions.json>"
#
# Premiere's export is the better TEXT (punctuated, cased, and now name-corrected)
# but its timing is one range per 20-30 s paragraph. Whisper's captions.json is
# the better TIMING (per word) but half of it came out lowercase with no
# punctuation, which wrecks sentence-end cue breaks. So: for each Premiere block,
# take the whisper words inside its time range, match the two word lists with
# difflib, borrow timings from matched words, and interpolate the rest. The
# output has the same shape as transcribe.ts writes, so scripts/shorts/
# subtitles.ts turns it into .srt/.sbv with the house cue rules unchanged.
import io, json, re, sys
from difflib import SequenceMatcher

SRC, WHISPER, OUT = sys.argv[1:4]
FPS = 60

def tc_ms(tc):
    h, m, s, f = (int(x) for x in tc.split(":"))
    return ((h * 60 + m) * 60 + s) * 1000 + round(f * 1000 / FPS)

def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())

# --- Premiere blocks ---------------------------------------------------------
TC = re.compile(r"^(\d\d:\d\d:\d\d:\d\d) - (\d\d:\d\d:\d\d:\d\d)\s*$")
blocks, cur = [], None
for line in io.open(SRC, encoding="utf-8-sig").read().splitlines():
    m = TC.match(line.strip())
    if m:
        cur = {"start": tc_ms(m.group(1)), "end": tc_ms(m.group(2)), "words": []}
        blocks.append(cur)
    elif cur is not None and line.strip():
        cur["words"].extend(line.split())

# --- whisper words (same merge rule as subtitles.ts) --------------------------
d = json.load(io.open(WHISPER, encoding="utf-8"))
offset = round((d.get("offsetSec") or 0) * 1000)
ww = []
for t in d["captions"]:
    raw = t["text"]
    if not raw.strip():
        continue
    s, e = t["startMs"] + offset, max(t["endMs"] + offset, t["startMs"] + offset + 50)
    if ww and not raw[0].isspace() and not re.match(r"^[,.!?;:]", raw) and not re.search(r"[,.!?;:]$", ww[-1]["text"]):
        ww[-1]["text"] += raw
        ww[-1]["end"] = max(ww[-1]["end"], e)
        continue
    if re.match(r"^[,.!?;:]", raw) and ww:
        ww[-1]["text"] += raw.strip()
        ww[-1]["end"] = max(ww[-1]["end"], e)
        continue
    ww.append({"text": raw.strip(), "start": s, "end": e})

# --- align block by block ----------------------------------------------------
out = []
stats = {"matched": 0, "total": 0}
for bi, b in enumerate(blocks):
    lo = b["start"] - 400
    hi = b["end"] + 400
    cand = [w for w in ww if lo <= w["start"] <= hi]
    pw = b["words"]
    pn = [norm(w) for w in pw]
    cn = [norm(w["text"]) for w in cand]
    times = [None] * len(pw)
    sm = SequenceMatcher(None, pn, cn, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                times[i1 + k] = (cand[j1 + k]["start"], cand[j1 + k]["end"])
    stats["matched"] += sum(1 for t in times if t)
    stats["total"] += len(pw)
    # interpolate the unmatched words between their nearest anchors, by character count
    anchors = [(i, t) for i, t in enumerate(times) if t]
    if not anchors:
        anchors = [(-1, (b["start"], b["start"])), (len(pw), (b["end"], b["end"]))]
    else:
        if anchors[0][0] > 0:
            anchors.insert(0, (-1, (b["start"], b["start"])))
        if anchors[-1][0] < len(pw) - 1:
            anchors.append((len(pw), (b["end"], b["end"])))
    for (ia, ta), (ib, tb) in zip(anchors, anchors[1:]):
        gap = list(range(ia + 1, ib))
        if not gap:
            continue
        t0 = ta[1]
        t1 = tb[0]
        if t1 <= t0:
            t1 = t0 + 120 * len(gap)
        chars = [len(pw[i]) + 1 for i in gap]
        total = sum(chars)
        acc = 0
        for i, c in zip(gap, chars):
            s = t0 + (t1 - t0) * acc / total
            acc += c
            e = t0 + (t1 - t0) * acc / total
            times[i] = (round(s), round(e))
    # monotonic clean-up
    last = b["start"] - 1
    for i, w in enumerate(pw):
        s, e = times[i]
        if s <= last:
            s = last + 1
        if e <= s:
            e = s + 60
        times[i] = (s, e)
        last = s
        out.append({"text": " " + w, "startMs": s, "endMs": e})

json.dump({"videoPath": d.get("videoPath"), "offsetSec": 0, "captions": out, "source": "premiere text aligned to whisper timing"},
          io.open(OUT, "w", encoding="utf-8"), indent=1)
print(f"{len(blocks)} blocks, {stats['total']} words, {stats['matched']} timed by whisper ({100*stats['matched']//max(1,stats['total'])}%), rest interpolated")
