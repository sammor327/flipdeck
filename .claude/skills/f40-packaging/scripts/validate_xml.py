"""Structural check of a first-slice xmeml before anyone opens it in Premiere.

Usage: py -3.14 validate_xml.py <slice.xml>

Per track: clips in order and non-overlapping, length > 0, in >= 0, out inside the file's
duration, out - in == end - start, nothing past the sequence end; prints each track's clip count
and enabled / disabled seconds. Exits 1 on any problem.
"""
import sys, xml.etree.ElementTree as ET

r = ET.parse(sys.argv[1]).getroot()
seq = r.find("sequence")
total = int(seq.findtext("duration"))
fps = int(seq.find("rate").findtext("timebase"))
fdur = {f.get("id"): int(f.findtext("duration")) for f in r.iter("file") if f.find("duration") is not None}
probs = 0
for kind in ("video", "audio"):
    for ti, tr in enumerate(seq.find("media").find(kind).findall("track")):
        clips, prev, on, off, names = tr.findall("clipitem"), -1, 0, 0, set()
        for c in clips:
            st, en, i, o = (int(c.findtext(k)) for k in ("start", "end", "in", "out"))
            d = fdur.get(c.find("file").get("id"))
            names.add(c.findtext("name")[:30])
            if st < prev or en <= st or i < 0 or (d and o > d) or o - i != en - st or en > total:
                probs += 1
                print("PROBLEM", kind, ti + 1, c.get("id"), st, en, i, o, d)
            prev = en
            if c.findtext("enabled") == "TRUE":
                on += en - st
            else:
                off += en - st
        print(f"{kind[0].upper()}{ti + 1}: {len(clips):3d} clips, on {on / fps:7.1f}s off {off / fps:7.1f}s  {sorted(names)[:2]}")
print(f"sequence {total / fps:.2f}s, {len(r.findall('.//marker'))} markers, problems {probs}")
sys.exit(1 if probs else 0)
