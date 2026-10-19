"""Force-align the whisper words (fillers included) with torchaudio MMS_FA.

Usage: python align_words.py <words.json> <16k mono wav> <env_db.npy> <out aligned.json>
Windows are cut at real silences (>= 0.3 s in the 10 ms energy envelope), never at whisper's segment
edges, so no window starts inside a neighbour's word; star tokens at both ends absorb any stray audio.
Each word gets as/ae (aligned start/end, seconds); whisper's s/e are kept for comparison.
"""
import json, re, sys, wave
import numpy as np
import torch, torchaudio

WORDS, WAV, ENV, OUT = sys.argv[1:5]
SIL_DB, MIN_SIL, TARGET = -52.0, 0.30, 25.0
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split()


def spell(n):
    n = int(n)
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10 - 2] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + spell(n % 100))
    return ' '.join(ONES[int(d)] for d in str(n))


def pieces_of(word):
    w = word.lower().replace('’', "'")
    w = re.sub(r'\d+', lambda m: ' ' + spell(m.group()) + ' ', w)
    return [p for p in (re.sub(r"[^a-z']", '', x) for x in re.split(r"[\s\-]+", w)) if p and p != "'"]


d = json.load(open(WORDS, encoding='utf-8'))
W = [w for s in d['segments'] for w in s['words']]
db = np.load(ENV)
with wave.open(WAV) as wf:
    sr = wf.getframerate()
    audio = torch.frombuffer(bytearray(wf.readframes(wf.getnframes())), dtype=torch.int16).float() / 32768.0
dur = audio.numel() / sr

# silence centres usable as window edges
quiet = db < SIL_DB
gaps, k = [], 0
while k < len(quiet):
    if quiet[k]:
        j = k
        while j < len(quiet) and quiet[j]:
            j += 1
        if (j - k) * 0.01 >= MIN_SIL:
            gaps.append(((k + j) / 2) * 0.01)
        k = j
    else:
        k += 1
edges, last = [0.0], 0.0
for g in gaps:
    if g - last >= TARGET:
        edges.append(g); last = g
edges.append(dur)

bundle = torchaudio.pipelines.MMS_FA
model = bundle.get_model(with_star=True)
tokenizer, aligner = bundle.get_tokenizer(), bundle.get_aligner()

for ci, (a, b) in enumerate(zip(edges, edges[1:])):
    idx = [i for i, w in enumerate(W) if a <= (w['s'] + w['e']) / 2 < b]
    if not idx:
        continue
    chunk = audio[int(a * sr):int(b * sr)].unsqueeze(0)
    pieces, owner = ['*'], [-1]
    for i in idx:
        for p in pieces_of(W[i]['w']):
            pieces.append(p); owner.append(i)
    pieces.append('*'); owner.append(-1)
    with torch.inference_mode():
        emission, _ = model(chunk)
    spans = aligner(emission[0], tokenizer(pieces))
    ratio = chunk.size(1) / emission.size(1) / sr
    times = {}
    for k, sp in enumerate(spans):
        i = owner[k]
        if i < 0:
            continue
        s, e = a + sp[0].start * ratio, a + sp[-1].end * ratio
        times[i] = (times[i][0], e) if i in times else (s, e)
    prev = a
    for i in idx:
        s, e = times.get(i, (prev, prev))
        W[i]['as'], W[i]['ae'] = round(s, 3), round(e, 3)
        prev = e
    if ci % 10 == 0:
        print(f'window {ci}/{len(edges) - 1} {a:.1f}-{b:.1f}s, {len(idx)} words', flush=True)

json.dump(d, open(OUT, 'w', encoding='utf-8'), indent=1)
print('aligned', len(W), 'words in', len(edges) - 1, 'windows')
