"""Check the replacement stems: same length as the original chunk, A and B land on the cam clock where they should,
and A keeps the original's timing. Then write the folder README.

Usage: py -3.11 verify_variants.py <dest root> <ref cam wav> <host atem wav>
"""
import sys, os, json, numpy as np, soundfile as sf
from scipy.signal import correlate, butter, sosfiltfilt

SR = 48000
SOS = butter(4, [300, 3000], btype='band', fs=SR, output='sos')
dest, ref_path, host_src = sys.argv[1:4]
rows = json.load(open(os.path.join(dest, "replacements.json")))
A_DIR = [d for d in os.listdir(dest) if d.startswith("A - ")][0]
B_DIR = [d for d in os.listdir(dest) if d.startswith("B - ")][0]


def lag(a_path, a_t, b_path, b_t, W=8.0, search=0.5):
    with sf.SoundFile(a_path) as fa, sf.SoundFile(b_path) as fb:
        s0, r0 = int(a_t * SR), int((b_t - search) * SR)
        if s0 < 0 or r0 < 0 or s0 + int(W * SR) > fa.frames or r0 + int((W + 2 * search) * SR) > fb.frames:
            return None
        fa.seek(s0); a = fa.read(int(W * SR), dtype='float32', always_2d=True)[:, 0]
        fb.seek(r0); b = fb.read(int((W + 2 * search) * SR), dtype='float32', always_2d=True)[:, 0]
        if np.sqrt(np.mean(a ** 2)) < 1e-4:
            return None
        aa, bb = sosfiltfilt(SOS, a).astype(np.float32), sosfiltfilt(SOS, b).astype(np.float32)
        c = correlate(bb, aa, mode='valid', method='fft'); j = int(np.argmax(c))
        conf = float(c[j] / (np.linalg.norm(aa) * np.linalg.norm(bb[j:j + len(aa)]) + 1e-12))
        return (j - int(search * SR)) / SR * 1000, conf


with sf.SoundFile(ref_path) as r:
    REF = r.frames / SR
bad = 0
for row in rows:
    if not row.get("A"):
        continue
    if row["source"].startswith("C9-Game1-Aram MIC"):
        pa = os.path.join(dest, A_DIR, row["A"])
        with sf.SoundFile(pa) as f, sf.SoundFile(host_src) as g:
            same = f.frames == g.frames and f.channels == g.channels and f.subtype == g.subtype
        res = [lag(pa, t, host_src, t) for t in (900, 2400, 4200)]
        res = [x for x in res if x and x[1] > 0.3]
        print(f"HOST {row['A'][:48]:48} same length/layout as original: {same}  vs original ATEM wav: "
              + (f"{np.median([x[0] for x in res]):+.3f} ms" if res else "no voiced window"))
        bad += 0 if same else 1
        continue
    src_dir = None
    for cand in ("LAV1 - Cas Mic\uf028/Yamato", "LAV2 - Pastry Mic/Kangas", "LAV3 - Nack Mic/Nack Game 1", "LAV4 - Prismat Mic/Prismat 1"):
        p = os.path.join("G:/Shared drives/TES-CONTENT/Live Streams + Events/2026/2026-09 Riftbound RQ Los Angeles/Footage/"
                         "C9 Aram - Game 2 (Nack, Yamato, Cas, Kangas, Prismat)/C9 Game 2 Audio Sources (Cleaned)", cand, row["source"])
        if os.path.exists(p):
            src_dir = p
    pa, pb = os.path.join(dest, A_DIR, row["A"]), os.path.join(dest, B_DIR, row["B"])
    with sf.SoundFile(pa) as fa, sf.SoundFile(pb) as fb, sf.SoundFile(src_dir) as fs:
        same = fa.frames == fs.frames == fb.frames
    bad += 0 if same else 1
    start_cam = row["chunk_start_vs_cam_s"]
    c_s = start_cam - (start_cam - 0)  # placeholder
    # A: file time t <-> cam time start_cam + t ; also compare with the original chunk at the same file time
    # the wearer's three loudest 8 s windows inside the clean part of the file
    x, _ = sf.read(pa, dtype='float32', start=int(row["A_clean_from_s"] * SR), stop=int(row["A_clean_to_s"] * SR))
    e = (x[:len(x) // SR * SR].reshape(-1, SR) ** 2).mean(axis=1); del x
    e8 = np.convolve(e, np.ones(8), mode='valid'); seg = max(1, len(e8) // 3)
    ts = [row["A_clean_from_s"] + k * seg + int(np.argmax(e8[k * seg:(k + 1) * seg])) for k in range(3) if (k + 1) * seg <= len(e8)]
    a_cam = [lag(pa, t, ref_path, start_cam + t) for t in ts]
    a_org = [lag(pa, t, src_dir, t) for t in ts]
    a_cam = [x for x in a_cam if x and x[1] > 0.1]; a_org = [x for x in a_org if x and x[1] > 0.1]
    # B: file time t <-> cam time (chunk position in chain) + t
    chain_pos = start_cam - (start_cam - (row["chunk_start_vs_cam_s"]))  # start_cam already includes a; chain pos = start_cam - a
    rec_pos = None
    b_cam = []
    if row["B_audio_to_s"] > 0:
        # cam time of B file sample 0 = cum_start / SR = chunk_start_vs_cam - a ; recover a from the first chunk of this lav
        pass
    # B: file sample 0 is cam time cum_start / SR; cum_start = (chunk start vs cam) - a, with a from the lav's first chunk
    first = [r for r in rows if r.get("lav") == row["lav"] and r.get("A") and not r["source"].startswith("C9-Game1")][0]
    chain_pos = row["chunk_start_vs_cam_s"] - first["chunk_start_vs_cam_s"]
    b_cam = []
    if row["B_audio_to_s"] > 60:
        xb, _ = sf.read(pb, dtype='float32', stop=int(row["B_audio_to_s"] * SR))
        eb = (xb[:len(xb) // SR * SR].reshape(-1, SR) ** 2).mean(axis=1); del xb
        e8b = np.convolve(eb, np.ones(8), mode='valid'); segb = max(1, len(e8b) // 3)
        tb = [k * segb + int(np.argmax(e8b[k * segb:(k + 1) * segb])) for k in range(3) if (k + 1) * segb <= len(e8b)]
        b_cam = [lag(pb, t, ref_path, chain_pos + t) for t in tb]
        b_cam = [x_ for x_ in b_cam if x_ and x_[1] > 0.1]
    print(f"{row['A'][:44]:44} len==orig: {same}  B vs cam: " + (f"{np.median([x_[0] for x_ in b_cam]):+.3f} ms" if b_cam else "silent file") + "  A vs cam: "
          + (f"{np.median([x[0] for x in a_cam]):+.3f} ms ({len(a_cam)} win)" if a_cam else "n/a")
          + "  A vs original chunk: " + (f"{np.median([x[0] for x in a_org]):+.2f} ms" if a_org else "n/a"))
print("ALL LENGTHS MATCH" if not bad else f"{bad} LENGTH MISMATCHES")
