"""Summarise the Basic Motion Position values Premiere stored after importing a first slice.

Usage: gzip -dc < "<project>.prproj" > work/x.xml ; py -3.14 prproj_motion.py work/x.xml
Expect: static cam (865, 486) on every V1 clip; cards first key x -330 / 2250, hold ~320 / 1600, y 538.
"""
import re, sys
from collections import Counter
x = open(sys.argv[1], encoding='utf-8').read()
W, H = 1920, 1080
statics, keyed = Counter(), []
for m in re.finditer(r'<PointComponentParam[^>]*>\s*<Name>Position</Name>(.*?)</PointComponentParam>', x, re.S):
    body = m.group(1)
    kf = re.search(r'<Keyframes>(.*?)</Keyframes>', body, re.S)
    sk = re.search(r'<StartKeyframe>[^,]*,([-\d.e]+):([-\d.e]+)', body)
    if kf:
        pts = [(float(a), float(b)) for a, b in re.findall(r',([-\d.e]+):([-\d.e]+),', ';' + kf.group(1).replace(';', ',;'))]
        if pts:
            keyed.append(pts)
    elif sk:
        statics[(round(float(sk.group(1)) * W), round(float(sk.group(2)) * H))] += 1
print('static positions (px):', dict(statics))
xs0 = Counter(round(p[0][0] * W) for p in keyed); xs1 = Counter(round(p[-1][0] * W) for p in keyed)
inside = Counter()
for p in keyed:
    xsp = [round(a * W) for a, _ in p]
    hold = Counter(xsp).most_common(1)[0][0]
    inside[hold] += 1
ys = Counter(round(b * H) for p in keyed for _, b in p)
print('keyed params:', len(keyed))
print('first key x:', dict(xs0)); print('last key x:', dict(xs1)); print('hold x:', dict(inside)); print('y values:', dict(ys))
