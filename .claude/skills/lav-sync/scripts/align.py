"""Measure where each lav recorder chunk sits on the reference (camera) audio clock.

Usage: py -3.11 align.py <manifest.json> <work dir> [lav name ...]
       py -3.11 align.py --refit <manifest.json> <work dir> [lav name ...]
Writes <work dir>/align_<manifest stem>_<lav>.json for every lav in the manifest (or only the ones named).
manifest: {"ref": "<ref wav, 48 kHz>", "lavs": {"<name>": {"groups": [[chunk paths in order], ...]}}}
A group is a run of chunks the recorder wrote back to back (gapless); separate groups have real gaps between them.

Stage 1 (coarse): 100 Hz log-envelope cross-correlation of the whole chunk against the whole reference.
Stage 2 (fine):   48 kHz band-passed (300-3000 Hz) waveform correlation on the 12 loudest 8 s windows of the chunk,
                  each searched +-0.5 s around the coarse offset. Windows that fall outside the reference are skipped,
                  so a chunk that does not overlap the reference simply contributes nothing.
Stage 3 (fit):    per group, ref_time = a + b * lav_time with lav_time counted as if the chunks were gapless: windows
                  whose plain offset is more than 100 ms from the median offset are dropped first (a confident-looking
                  window from a chunk that is not on the reference), then robust (6 MAD, never tighter than 2 ms)
                  weighted least squares over the confident windows (corr > 0.12). Bleed windows (the wearer's lav
                  hearing a neighbour, 3-20 ms off) fall out here.
                  Then per chunk: an anchor = the reference time of the chunk's first sample, from the chunk's own
                  windows (its own robust line when it has 4+ good windows spanning 5+ min, else the median offset at
                  the group slope, else the group line). render_sync.py places each chunk on its anchor and stretches
                  it to end on the next chunk's anchor, so the SYNCED file follows a clock that wanders (the ATEM's
                  did by +-0.4 ms over 105 min on 2026-09-23) and the joins stay continuous.
The per-chunk mean residual it prints is the gapless check: a chunk 1 ms or more off its neighbours when the
others agree means the recorder dropped or repeated samples there; the anchors absorb it, but say so in the README.
Audio is streamed in 60 s blocks, so memory stays near one mono copy of the reference plus one chunk.
--refit recomputes stage 3 from the windows stored in an existing align JSON (no audio is read).
"""
import sys, os, json, time, numpy as np, soundfile as sf
from scipy.signal import correlate, butter, sosfilt, sosfilt_zi, sosfiltfilt

SR, ENV_HZ = 48000, 100
HOP = SR // ENV_HZ
SOS = butter(4, [300, 3000], btype='band', fs=SR, output='sos')
BLOCK = SR * 60


def mono(path):
    """Whole file as float32 mono, read in blocks (a stereo cam track is averaged)."""
    with sf.SoundFile(path) as f:
        assert f.samplerate == SR, (path, f.samplerate)
        out = np.empty(f.frames, np.float32)
        pos = 0
        while pos < f.frames:
            x = f.read(min(BLOCK, f.frames - pos), dtype='float32', always_2d=True)
            out[pos:pos + len(x)] = x.mean(axis=1) if x.shape[1] > 1 else x[:, 0]
            pos += len(x)
    return out


def envelope(x):
    """100 Hz log envelope of the band-passed signal, causal filter run in blocks (the same group delay on both
    sides cancels in the coarse lag; the fine stage is zero-phase anyway)."""
    n = len(x) // HOP
    e = np.empty(n, np.float32)
    zi = sosfilt_zi(SOS) * 0.0
    pos = 0
    while pos < n * HOP:
        m = min(BLOCK, n * HOP - pos)
        y, zi = sosfilt(SOS, x[pos:pos + m], zi=zi)
        e[pos // HOP:(pos + m) // HOP] = np.abs(y).reshape(-1, HOP).mean(axis=1)
        pos += m
    e = np.log1p(e / (np.median(e) + 1e-9))
    return (e - e.mean()) / (e.std() + 1e-9)


def coarse(ref_env, ch_env):
    c = correlate(ref_env, ch_env, mode='full', method='fft')
    i = int(np.argmax(c))
    lag = i - (len(ch_env) - 1)
    z = (c[i] - c.mean()) / (c.std() + 1e-9)
    m = np.ones(len(c), bool)
    m[max(0, i - 2 * ENV_HZ): i + 2 * ENV_HZ] = False
    z2 = (c[m].max() - c.mean()) / (c.std() + 1e-9)
    return lag / ENV_HZ, float(z), float(z2)


def fine(ref, ch, start_ref, n_win=12, W=8.0, search=0.5):
    """start_ref: coarse ref time (s) of chunk sample 0. Returns [(t_chunk, ref_time_of_window, conf, rms)]."""
    Wn, Sn = int(W * SR), int(search * SR)
    seg = len(ch) // n_win
    out = []
    for k in range(n_win):
        lo, hi = k * seg, (k + 1) * seg - Wn
        if hi <= lo:
            continue
        cands = np.arange(lo, hi, SR)
        rms = np.array([np.sqrt(np.mean(ch[c:c + Wn] ** 2)) for c in cands])
        s0 = int(cands[int(np.argmax(rms))])
        tc = s0 / SR
        r0 = int(round((start_ref + tc - search) * SR))
        r1 = r0 + Wn + 2 * Sn
        if r0 < 0 or r1 > len(ref):
            continue
        a = sosfiltfilt(SOS, ch[s0:s0 + Wn]).astype(np.float32)
        b = sosfiltfilt(SOS, ref[r0:r1]).astype(np.float32)
        c = correlate(b, a, mode='valid', method='fft')
        j = int(np.argmax(c))
        bb = b[j:j + Wn]
        conf = float(c[j] / (np.linalg.norm(a) * np.linalg.norm(bb) + 1e-12))
        ref_t = (r0 + j) / SR
        out.append((tc, ref_t, conf, float(rms.max())))
    return out


def theil_sen(x, y, min_dx=30.0):
    """Median of pairwise slopes (pairs at least min_dx apart) and the median intercept: a line that one bad window
    in five cannot bend."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    slopes = [(y[j] - y[i]) / (x[j] - x[i]) for i in range(len(x)) for j in range(i + 1, len(x)) if x[j] - x[i] > min_dx]
    b = float(np.median(slopes)) if slopes else 1.0
    return float(np.median(y - b * x)), b


def robust_line(x, y, w, floor_s):
    """Theil-Sen start, MAD rejection around it (threshold never below floor_s), then weighted least squares on the
    survivors. Returns a, b, residuals (s) for every point, keep mask."""
    x, y, w = (np.asarray(v, float) for v in (x, y, w))
    a0, b0 = theil_sen(x, y)
    res = y - (a0 + b0 * x)
    med = np.median(res)
    mad = np.median(np.abs(res - med))
    keep = np.abs(res - med) < max(6 * 1.4826 * mad, floor_s)
    if keep.sum() >= 2 and np.ptp(x[keep]) > 1.0:
        A = np.vstack([np.ones(keep.sum()), x[keep]]).T * np.sqrt(w[keep])[:, None]
        a, b = (float(v) for v in np.linalg.lstsq(A, y[keep] * np.sqrt(w[keep]), rcond=None)[0])
        res = y - (a + b * x)
    else:
        a, b = a0, b0
        keep = np.ones(len(x), bool)
    return a, b, res, keep


def fit_group(rows, chunks, cum_total):
    """Stage 3 for one group. rows: window dicts (all), chunks: chunk dicts with cum_start/samples. Returns the group
    dict (a, b, anchors per chunk) and prints the summary. Mutates rows (resid_ms, used) and chunks (anchor...).
    1. confident windows (corr > 0.12) within 100 ms of the median plain offset;
    2. a Theil-Sen group slope b0 over all of them (long baselines across chunks make it precise);
    3. per chunk, outlier rejection: its own robust line when it has 4+ windows spanning 5+ min (floor 0.3 ms), else
       the offsets at slope b0 within 0.5 ms of their median; survivors are 'used';
    4. the group line a + b * lav by weighted least squares over every used window (the README numbers);
    5. anchor per chunk = median over its used windows of (t_ref - b * t_chunk), i.e. the reference time of the
       chunk's first sample using the precise group slope (no extrapolation with a noisy chunk slope); chunks
       without a used window take the group line and are marked so."""
    for c in chunks:
        c.update(anchor=None, anchor_rate=None, anchor_from=None)
    g = [r for r in rows if r["conf"] > 0.12]
    if len(g) >= 2:
        d = np.array([r["t_ref"] - r["t_lav"] for r in g])
        g = [r for r, dd in zip(g, d) if abs(dd - np.median(d)) < 0.1]
    if len(g) < 2:
        print(f"    too few confident windows ({len(g)}): this run is not on the reference")
        return dict(a=None, b=None, chunks=chunks, windows=rows, total_samples=cum_total)
    a0, b0 = theil_sen([r["t_lav"] for r in g], [r["t_ref"] for r in g])
    for r in rows:
        r["used"] = False
    for c in chunks:
        mine = [r for r in g if r["chunk"] == c["path"]]
        if not mine:
            continue
        if len(mine) >= 4 and (max(r["t_chunk"] for r in mine) - min(r["t_chunk"] for r in mine)) >= 300:
            _, _, _, kk = robust_line([r["t_chunk"] for r in mine], [r["t_ref"] for r in mine], [r["conf"] for r in mine], 0.0003)
        else:
            dd = np.array([r["t_ref"] - b0 * r["t_chunk"] for r in mine])
            kk = np.abs(dd - np.median(dd)) < 0.0005
        for r, k in zip(mine, kk):
            r["used"] = bool(k)
    used = [r for r in g if r["used"]]
    x, y, w = (np.array([r[k] for r in used]) for k in ("t_lav", "t_ref", "conf"))
    if len(used) >= 2 and np.ptp(x) > 1.0:
        A = np.vstack([np.ones(len(x)), x]).T * np.sqrt(w)[:, None]
        a, b = (float(v) for v in np.linalg.lstsq(A, y * np.sqrt(w), rcond=None)[0])
    else:
        a, b = a0, b0
    for r in g:
        r["resid_ms"] = float((r["t_ref"] - (a + b * r["t_lav"])) * 1000)
    res_used = np.array([r["resid_ms"] for r in used])
    print(f"    ref = {a:+.4f} + {b:.9f} * lav   drift {(b - 1) * 1e6:+.1f} ppm "
          f"({(b - 1) * cum_total / SR * 1000:+.1f} ms over {cum_total / SR / 60:.1f} min)  "
          f"resid sd {res_used.std() if len(res_used) else float('nan'):.2f} ms on {len(used)}/{len(g)} windows "
          f"(Theil-Sen slope {(b0 - 1) * 1e6:+.1f} ppm)", flush=True)
    for c in chunks:
        mine = [r for r in g if r["chunk"] == c["path"] and r["used"]]
        t0 = c["cum_start"] / SR
        anchor = float(np.median([r["t_ref"] - b * r["t_chunk"] for r in mine])) if mine else None
        if mine and (len(mine) >= 2 or abs(anchor - (a + b * t0)) < 0.0005):
            c.update(anchor=anchor, anchor_rate=b, anchor_from=f"{len(mine)} windows")
        else:                       # no window, or a lone window more than 0.5 ms off the line (bleed): not trusted
            c.update(anchor=a + b * t0, anchor_rate=b, anchor_from="group line")
        dev = (c["anchor"] - (a + b * t0)) * 1000
        rr = [r["resid_ms"] for r in mine]
        n_all = sum(1 for r in g if r["chunk"] == c["path"])
        print(f"    {os.path.basename(c['path'])}: resid mean {np.mean(rr) if rr else float('nan'):+.2f} sd "
              f"{np.std(rr) if rr else float('nan'):.2f} ms over {len(rr)}/{n_all} windows; anchor {c['anchor']:+.4f} s "
              f"({dev:+.2f} ms off the line, {c['anchor_from']})")
    return dict(a=a, b=b, chunks=chunks, windows=rows, total_samples=cum_total)


def align_lav(man, name, ref, ref_env):
    lav = man["lavs"][name]
    result = {"ref": man["ref"], "lav": name, "groups": []}
    for gi, group in enumerate(lav["groups"]):
        rows, cum, chunks = [], 0, []
        for path in group:
            t1 = time.time()
            ch = mono(path)
            n = len(ch)
            c_off, z, z2 = coarse(ref_env, envelope(ch))
            f = fine(ref, ch, c_off)
            del ch
            good = [r for r in f if r[2] > 0.12]
            for tc, rt, conf, rms in f:
                rows.append(dict(chunk=path, t_chunk=tc, t_lav=cum / SR + tc, t_ref=rt, conf=conf, rms=rms))
            med = np.median([rt - tc for tc, rt, cf, _ in good]) if good else float('nan')
            print(f"  {os.path.basename(path)}: {n / SR:.2f}s coarse {c_off:+.3f}s (z {z:.1f} vs {z2:.1f})  "
                  f"fine {len(good)}/{len(f)} good, median start {med:+.4f}s  ({time.time() - t1:.0f}s)", flush=True)
            chunks.append(dict(path=path, samples=n, coarse=c_off, z=z, z2=z2, cum_start=cum))
            cum += n
        print(f"  group {gi}:", flush=True)
        result["groups"].append(fit_group(rows, chunks, cum))
    return result


def refit(man, stem, work, only):
    for name in man["lavs"]:
        if only and name not in only:
            continue
        path = os.path.join(work, f"align_{stem}_{name}.json")
        res = json.load(open(path))
        print(f"== {name} (refit from {os.path.basename(path)})", flush=True)
        for gi, grp in enumerate(res["groups"]):
            for r in grp["windows"]:
                r.pop("resid_ms", None)
                r.pop("used", None)
            print(f"  group {gi}:", flush=True)
            res["groups"][gi] = fit_group(grp["windows"], grp["chunks"], grp["total_samples"])
        json.dump(res, open(path, "w"), indent=1)


def main():
    args = sys.argv[1:]
    do_refit = "--refit" in args
    if do_refit:
        args.remove("--refit")
    man_path, work = args[0], args[1]
    only = args[2:]
    man = json.load(open(man_path, encoding="utf-8"))
    stem = os.path.splitext(os.path.basename(man_path))[0]
    os.makedirs(work, exist_ok=True)
    if do_refit:
        refit(man, stem, work, only)
        return
    t0 = time.time()
    ref = mono(man["ref"])
    ref_env = envelope(ref)
    print(f"ref {man['ref']}: {len(ref) / SR:.1f}s  ({time.time() - t0:.0f}s)", flush=True)
    for name in man["lavs"]:
        if only and name not in only:
            continue
        print(f"== {name}", flush=True)
        res = align_lav(man, name, ref, ref_env)
        out = os.path.join(work, f"align_{stem}_{name}.json")
        json.dump(res, open(out, "w"), indent=1)
        print(f"-> {out}", flush=True)
    print(f"done {time.time() - t0:.0f}s")


if __name__ == "__main__":
    main()
