# Touch up a Premiere Pro transcript export with an ordered list of regex fixes.
#
#   py -3 -I scripts/shorts/clean-premiere-transcript.py <premiere.txt> <fixes.json> <out clean.txt> <out plain.txt>
#
# Premiere exports one block per paragraph: a timecode range (HH:MM:SS:FF at the
# sequence frame rate), a speaker line ("Unknown"), the text. This keeps that
# layout in the clean file (speaker line dropped) and writes a second, plain
# file with the paragraphs only, which YouTube Studio accepts under Subtitles,
# Upload file, "Without timing" and auto-syncs. For timed captions, feed the
# clean file to align-captions.py and then subtitles.ts.
#
# fixes.json is an ordered list of [pattern, replacement] pairs, applied to each
# block's text as case-SENSITIVE regular expressions (card names need their
# capitals, and a pattern can target a lowercase mishear specifically). Anchors
# ^ and $ match the block, so a name Premiere split across two paragraphs can be
# repaired with one pattern on each side. Keep the file beside the transcript so
# the corrections stay reviewable. Every replacement count is printed, plus the
# patterns that never matched, which is how a stale fix shows up.
import io, json, re, sys

if len(sys.argv) != 5:
    sys.exit(__doc__)
SRC, FIXES_PATH, OUT_CLEAN, OUT_PLAIN = sys.argv[1:5]

TC = re.compile(r"^(\d\d:\d\d:\d\d:\d\d) - (\d\d:\d\d:\d\d:\d\d)\s*$")

fixes = json.load(io.open(FIXES_PATH, encoding="utf-8"))
compiled = [(re.compile(p), r) for p, r in fixes]

raw = io.open(SRC, "r", encoding="utf-8-sig").read()
blocks, cur = [], None
for line in raw.splitlines():
    m = TC.match(line.strip())
    if m:
        cur = {"start": m.group(1), "end": m.group(2), "text": []}
        blocks.append(cur)
        continue
    if cur is None or line.strip() == "Unknown" or not line.strip():
        continue
    cur["text"].append(line.strip())

log = {}
clean = []
for b in blocks:
    text = " ".join(b["text"])
    for pat, rep in compiled:
        text, n = pat.subn(rep, text)
        if n:
            log[pat.pattern] = log.get(pat.pattern, 0) + n
    clean.append({"start": b["start"], "end": b["end"], "text": text})

with io.open(OUT_CLEAN, "w", encoding="utf-8", newline="\r\n") as f:
    for b in clean:
        f.write(f"{b['start']} - {b['end']}\n{b['text']}\n\n")
with io.open(OUT_PLAIN, "w", encoding="utf-8", newline="\r\n") as f:
    f.write("\n\n".join(b["text"] for b in clean) + "\n")

print(f"{len(blocks)} blocks, {sum(log.values())} replacements")
for p, n in log.items():
    print(f"{n:3d}  {p}")
unused = [p for p, _ in fixes if p not in log]
print(f"\n{len(unused)} patterns never matched:")
for p in unused:
    print("   ", p)
