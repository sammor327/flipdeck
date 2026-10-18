"""Stitch each lav's chunks and write (1) a continuous file and (2) a camera-locked SYNCED file.

Usage: py -3.11 render_sync.py <manifest.json> <work dir> <out dir>
                               [--continuous-dir <dir> | --skip-continuous] [--no-knots] [lav ...]
Reads <work dir>/align_<manifest stem>_<lav>.json (from align.py). Manifest keys used: ref, table, tc, fps, date, lavs.

continuous : the recorder chunks butt-joined (they are gapless), the recorder's own clock, 32-bit float, one file per
             recorder run. Written to --continuous-dir when given (use that when several ATEM sessions share one
             recorder run, so the continuous files are written once), skipped with --skip-continuous.
synced     : the recorder run warped onto the reference clock and cut to exactly the reference's extent [0, ref length):
             drop it at the cam's first frame and it lines up. Silence where the lav was not running.
             The warp is piecewise linear through KNOTS = every window align.py measured and kept (about one per
             150 s of chunk, each good to 0.01-0.03 ms): between two knots the lav is resampled (python-soxr VHQ) so
             that it starts on one knot's reference time and ends on the next, so a wandering reference clock
             (the ATEM's moved +-0.4 ms within 30 min on 2026-09-23) is followed and every join is continuous.
             Before the first knot and after the last the group slope b continues the line. A knot whose two
             segment rates both sit more than 3 ppm off the group slope is a bad window and is dropped.
             With --no-knots (or fewer than 3 knots) each chunk sits on its anchor and is stretched to the next
             chunk's anchor (group slope where there is none).
             BWF time_reference = the cam's first-frame TC in samples, so Premiere's "Sync by Timecode" also lands it.
Every WAV also gets a 320 kbps MP3 (listening / transcript copy).
Writes <out dir>/sync_report.json, which make_delivery.py and the automix step read.
"""
import sys, os, json, subprocess, datetime, numpy as np, soundfile as sf, soxr

SR = 48000
MAX_DEV_PPM = 1.0            # anchor-to-anchor rate this far from the group slope means a bad anchor: use the slope
KNOT_DEV_PPM = 3.0           # knot-to-knot rate this far from the group slope on both sides means a bad knot: drop it
args = sys.argv[1:]
cont_dir, skip_cont, use_knots = None, False, True
if "--continuous-dir" in args:
    i = args.index("--continuous-dir"); cont_dir = args[i + 1]; del args[i:i + 2]
if "--skip-continuous" in args:
    skip_cont = True; args.remove("--skip-continuous")
if "--no-knots" in args:
    use_knots = False; args.remove("--no-knots")
man_path, work, out_dir = args[0], args[1], args[2]
only = args[3:]
man = json.load(open(man_path, encoding="utf-8"))
stem = os.path.splitext(os.path.basename(man_path))[0]
tc, fps = man["tc"], float(man.get("fps", 59.94))
os.makedirs(out_dir, exist_ok=True)
cont_dir = cont_dir or out_dir
os.makedirs(cont_dir, exist_ok=True)
with sf.SoundFile(man["ref"]) as r:
    REF_LEN = r.frames
hh, mm, ss, ff = (int(v) for v in tc.replace(";", ":").split(":"))
tc_seconds = hh * 3600 + mm * 60 + ss + ff / round(fps)      # nominal: frames counted at the integer base
TIME_REF = int(round(tc_seconds * SR))
tc_disp = f"{hh:02d}:{mm:02d}:{ss:02d};{ff:02d}" if abs(fps - round(fps)) > 1e-6 else f"{hh:02d}:{mm:02d}:{ss:02d}:{ff:02d}"
tc_file = tc_disp.replace(":", "-").replace(";", "-")
ORIGINATOR = f"TES lav sync {datetime.date.today().isoformat()}"
ORIG_DATE = man.get("date", "")


def bwf(src, dst, desc, time_ref=None, mp3=True):
    """Stream-copy a WAV through ffmpeg adding a bext chunk; also a 320k MP3."""
    meta = ["-metadata", f"description={desc}", "-metadata", f"originator={ORIGINATOR}"]
    if ORIG_DATE and not ORIG_DATE.startswith("<"):
        meta += ["-metadata", f"origination_date={ORIG_DATE}"]
    if time_ref is not None:
        meta += ["-metadata", f"time_reference={time_ref}"]
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", src, "-c:a", "copy",
                    "-write_bext", "1", "-rf64", "auto", *meta, dst], check=True)
    if mp3:
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", dst, "-c:a", "libmp3lame",
                        "-b:a", "320k", "-id3v2_version", "3", "-metadata", f"title={desc}",
                        os.path.splitext(dst)[0] + ".mp3"], check=True)


def read_mono(p):
    x, sr = sf.read(p, dtype='float32', always_2d=True)
    assert sr == SR, (p, sr)
    return x[:, 0]


class LavRun:
    """The gapless lav timeline of one recorder run, read by sample range straight from the chunk files."""

    def __init__(self, paths, chunks):
        self.paths, self.starts, self.sizes = paths, [c["cum_start"] for c in chunks], [c["samples"] for c in chunks]
        self.total = self.starts[-1] + self.sizes[-1]

    def read(self, s0, s1):
        s0, s1 = max(0, s0), min(self.total, s1)
        out = np.empty(max(0, s1 - s0), np.float32)
        for p, st, n in zip(self.paths, self.starts, self.sizes):
            lo, hi = max(s0, st), min(s1, st + n)
            if hi <= lo:
                continue
            with sf.SoundFile(p) as f:
                f.seek(lo - st)
                x = f.read(hi - lo, dtype='float32', always_2d=True)
            out[lo - s0:hi - s0] = x[:, 0]
        return out


def place(out, y, start):
    """Write y into out at sample `start`, clipped to the reference extent. Returns (lo, hi) covered, or None."""
    src_lo, src_hi = max(0, -start), min(len(y), REF_LEN - start)
    if src_hi <= src_lo:
        return None
    out[start + src_lo:start + src_hi] = y[src_lo:src_hi]
    return (start + src_lo) / SR, (start + src_hi) / SR


def fit_length(y, n):
    """Trim or pad (repeat the last sample) a resampled segment to exactly n samples."""
    if len(y) > n:
        return y[:n]
    if len(y) < n:
        return np.concatenate([y, np.repeat(y[-1:] if len(y) else np.zeros(1, np.float32), n - len(y))])
    return y


def render_segment(run, out, s0, s1, start_ref_s, end_ref_s):
    """Lav samples [s0, s1) -> reference [start_ref_s, end_ref_s). Skips segments outside the reference."""
    if end_ref_s <= 0 or start_ref_s >= REF_LEN / SR or s1 <= s0:
        return None
    start = int(round(start_ref_s * SR))
    n_out = int(round(end_ref_s * SR)) - start
    if n_out <= 0:
        return None
    x = run.read(s0, s1)
    rate = n_out / len(x)
    y = fit_length(soxr.resample(x, SR, SR * rate, quality='VHQ') if abs(rate - 1) > 1e-12 else x, n_out)
    del x
    return place(out, y, start), (rate - 1) * 1e6


def knots_for(group_fit, b):
    """Sorted (t_lav, t_ref) knots from the used windows; bad knots (both adjacent rates > KNOT_DEV_PPM off b) dropped."""
    k = sorted({(round(r["t_lav"], 4), r["t_ref"]) for r in group_fit["windows"] if r.get("used")})
    dropped = 0
    while len(k) >= 3:
        rates = [(k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]) for i in range(len(k) - 1)]
        dev = [abs(r - b) * 1e6 for r in rates]
        bad = [i for i in range(len(k)) if (i == 0 or dev[i - 1] > KNOT_DEV_PPM) and (i == len(k) - 1 or dev[i] > KNOT_DEV_PPM)
               and ((i > 0 and dev[i - 1] > KNOT_DEV_PPM) or (i < len(k) - 1 and dev[i] > KNOT_DEV_PPM))]
        if not bad:
            break
        worst = max(bad, key=lambda i: max(dev[i - 1] if i > 0 else 0, dev[i] if i < len(k) - 1 else 0))
        del k[worst]
        dropped += 1
    return k, dropped


report = []
tmp = os.path.join(out_dir, "_render_tmp.wav")
for lav, spec in man["lavs"].items():
    if only and lav not in only:
        continue
    al = json.load(open(os.path.join(work, f"align_{stem}_{lav}.json")))
    labels = spec.get("group_labels") or [lav] * len(spec["groups"])
    for gi, (group, fit) in enumerate(zip(spec["groups"], al["groups"])):
        tag = labels[gi]
        chunks = fit["chunks"]
        run = LavRun(group, chunks)
        first = os.path.basename(group[0]).split("_")[1]
        cont_name = f"{tag} - continuous (recorder clock, starts {first[:2]}-{first[2:]}).wav"
        total_s = run.total / SR
        row = dict(lav=lav, part=gi + 1, label=tag, chunks=[os.path.basename(p) for p in group], continuous=cont_name,
                   continuous_dir=cont_dir, seconds=total_s)
        # ---- 1. continuous: butt-join the chunks (recorder's own clock)
        if not skip_cont:
            cont = np.concatenate([read_mono(p) for p in group])
            sf.write(tmp, cont, SR, subtype='FLOAT')
            del cont
            bwf(tmp, os.path.join(cont_dir, cont_name), f"{man['table']} | {tag} | continuous, recorder clock")
            print(f"{tag}: continuous {total_s / 60:.1f} min written", flush=True)
        # ---- 2. synced to the cam clock
        a, b = fit["a"], fit["b"]
        if a is None:
            print(f"{tag}: no alignment (not on the reference), continuous only", flush=True)
            row["synced"] = None
            report.append(row)
            continue
        out = np.zeros(REF_LEN, dtype=np.float32)
        covered = []
        rates = []
        knots, dropped = knots_for(fit, b) if use_knots else ([], 0)
        if len(knots) >= 3:
            # segments: [start of run .. first knot] at slope b, knot to knot, [last knot .. end of run] at slope b
            t0, r0 = knots[0]
            segs = [(0, int(round(t0 * SR)), r0 - b * t0, r0)]
            for (ta, ra), (tb, rb) in zip(knots, knots[1:]):
                segs.append((int(round(ta * SR)), int(round(tb * SR)), ra, rb))
            tl, rl = knots[-1]
            segs.append((int(round(tl * SR)), run.total, rl, rl + b * (run.total / SR - tl)))
            for s0, s1, ra, rb in segs:
                res = render_segment(run, out, s0, s1, ra, rb)
                if res and res[0]:
                    covered.append(res[0]); rates.append(res[1])
            how = f"{len(knots)} knots ({dropped} dropped), {len(rates)} segments on the cam, rates {min(rates):+.2f}..{max(rates):+.2f} ppm"
            row["warp"] = dict(mode="knots", knots=len(knots), dropped=dropped, segments=len(rates))
        else:
            # per-chunk anchors (few windows: a short overlap, or --no-knots)
            for k, c in enumerate(chunks):
                anchor = c["anchor"] if c.get("anchor") is not None else a + b * c["cum_start"] / SR
                nxt = chunks[k + 1] if k + 1 < len(chunks) else None
                rate = b
                if nxt is not None and c.get("anchor_from") not in (None, "group line") and nxt.get("anchor_from") not in (None, "group line"):
                    cand = (nxt["anchor"] - anchor) / (c["samples"] / SR)
                    if abs(cand - b) * 1e6 <= MAX_DEV_PPM:
                        rate = cand
                    else:
                        print(f"  !! {os.path.basename(c['path'])}: anchor-to-anchor rate {(cand - 1) * 1e6:+.1f} ppm is "
                              f"{abs(cand - b) * 1e6:.1f} ppm off the group slope: using the slope", flush=True)
                res = render_segment(run, out, c["cum_start"], c["cum_start"] + c["samples"], anchor, anchor + c["samples"] / SR * rate)
                if res and res[0]:
                    covered.append(res[0]); rates.append(res[1])
            how = f"anchors: {len(rates)} chunk(s) on the cam, rates {min(rates):+.2f}..{max(rates):+.2f} ppm" if rates else "nothing on the cam"
            row["warp"] = dict(mode="anchors", segments=len(rates))
        sync_name = f"{tag} - SYNCED to cam TC {tc_file}.wav"
        sf.write(tmp, out, SR, subtype='FLOAT')
        del out
        bwf(tmp, os.path.join(out_dir, sync_name), f"{man['table']} | {tag} | synced, starts at cam TC {tc_disp}",
            time_ref=TIME_REF)
        lo = min(c[0] for c in covered) if covered else 0.0
        hi = max(c[1] for c in covered) if covered else 0.0
        row.update(synced=sync_name, offset_s=a, rate=b, drift_ppm=(b - 1) * 1e6, covers_cam_s=[lo, hi])
        print(f"{tag}: synced: lav starts at cam {a:+.3f}s, drift {(b - 1) * 1e6:+.2f} ppm, covers cam {lo:.1f}s..{hi:.1f}s; {how}", flush=True)
        report.append(row)
if os.path.exists(tmp):
    os.remove(tmp)
json.dump(dict(table=man["table"], ref=man["ref"], ref_seconds=REF_LEN / SR, cam_tc=tc_disp, fps=fps,
               bwf_time_reference=TIME_REF, originator=ORIGINATOR, lavs=report),
          open(os.path.join(out_dir, "sync_report.json"), "w", encoding="utf-8"), indent=1)
print("done")
