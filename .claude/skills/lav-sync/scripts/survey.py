"""Survey a folder of lav recorder chunks and write a manifest skeleton for align.py / render_sync.py.

Usage: py -3.11 survey.py <lavs root> <out manifest.json> [--names LAV1=Jimmy LAV2=Crim ...]
                           [--ref <ref wav>] [--table "<one-line description>"] [--tc HH:MM:SS;FF] [--fps 59.94]

Expects <root>/<recorder folder>/<any depth>/YYYYMMDD_HHMM_NNNN_32Float.wav. The recorder folder is a direct child
of root; its name carries the recorder id (LAV1..LAV9) and usually the wearer ("LAV1-JIMMY", "LAV3 - Nack Mic").
--names overrides the wearer per recorder. Chunks that do not match the name pattern are listed and left out.

For every chunk: recorder clock (HHMM), take number (NNNN), length, header size, sample rate, channels, subtype.
Grouping (one group = one gapless recorder run, which is what align.py fits one clock line through):
  chunk k+1 continues chunk k when its take number is k's + 1, chunk k is a full-length chunk (>= 1799.5 s) and
  its clock stamp is 29-31 minutes after k's. A short chunk ends a run; the next take starts a new group.
Measured facts behind this (C9 ARAM, RQ LA 2026-09-22, four recorders): full chunks are exactly 1800.15 s
(345,628,844 bytes = 44-byte header + 1800.15 s x 48000 x 4), 48 kHz mono 32-bit float, and runs are gapless to
0.05 ms. Check it on new material anyway: align.py prints a mean residual per chunk; a chunk 1 ms or more off
its neighbours means the run is not gapless there, so split the group at that chunk.

The manifest skeleton has every field render_sync.py / make_delivery.py need; the operator fills "ref", "table",
"tc", "title", "cams", "host" and "dest" (see SKILL.md). Paths are written with forward slashes.
"""
import sys, os, re, json, argparse, soundfile as sf

PAT = re.compile(r"^(\d{8})_(\d{4})_(\d{4})_32Float\.wav$", re.I)
FULL_S = 1799.5


def wearer_from_folder(name):
    s = re.sub(r"LAV\s*\d+", "", name, flags=re.I)
    s = re.sub(r"\b(mic|lav|audio)\b", "", s, flags=re.I)
    s = re.sub(r"[-_()\[\]]+", " ", s).strip()
    return s.title() if s else name


def recorder_id(name):
    m = re.search(r"LAV\s*(\d+)", name, re.I)
    return f"LAV{m.group(1)}" if m else name


def minutes(hhmm):
    return int(hhmm[:2]) * 60 + int(hhmm[2:])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("root")
    ap.add_argument("out")
    ap.add_argument("--names", nargs="*", default=[], help="LAV1=Jimmy LAV2=Crim ...")
    ap.add_argument("--ref", default="<reference cam audio wav, 48 kHz, extracted with ffmpeg>")
    ap.add_argument("--table", default="<one line: which session, who hosts, who wears which lav>")
    ap.add_argument("--tc", default="<cam first-frame timecode HH:MM:SS;FF>")
    ap.add_argument("--fps", type=float, default=59.94)
    a = ap.parse_args()
    names = dict(kv.split("=", 1) for kv in a.names)
    root = os.path.abspath(a.root)
    lavs, skipped = {}, []
    for rec in sorted(os.listdir(root)):
        rdir = os.path.join(root, rec)
        if not os.path.isdir(rdir):
            continue
        rid = recorder_id(rec)
        wearer = names.get(rid) or wearer_from_folder(rec)
        chunks = []
        for dp, _, files in os.walk(rdir):
            for fn in files:
                if fn.startswith("._"):
                    continue
                m = PAT.match(fn)
                p = os.path.join(dp, fn).replace("\\", "/")
                if not m:
                    skipped.append(p)
                    continue
                with sf.SoundFile(p) as f:
                    sec = f.frames / f.samplerate
                    info = (f.samplerate, f.channels, f.subtype)
                hdr = os.path.getsize(p) - f.frames * f.channels * 4
                chunks.append(dict(path=p, date=m.group(1), clock=m.group(2), take=int(m.group(3)), seconds=sec,
                                   header_bytes=hdr, fmt=info))
        chunks.sort(key=lambda c: (c["date"], c["clock"], c["take"]))
        groups, labels = [], []
        for c in chunks:
            prev = groups[-1][-1] if groups else None
            cont = (prev is not None and c["take"] == prev["take"] + 1 and prev["seconds"] >= FULL_S
                    and c["date"] == prev["date"] and 29 <= minutes(c["clock"]) - minutes(prev["clock"]) <= 31)
            if cont:
                groups[-1].append(c)
            else:
                groups.append([c])
        print(f"{rec}  ->  recorder {rid}, wearer {wearer}: {len(chunks)} chunks, {len(groups)} run(s)")
        for gi, g in enumerate(groups):
            tot = sum(c["seconds"] for c in g)
            print(f"   run {gi + 1}: recorder clock {g[0]['date']} {g[0]['clock'][:2]}:{g[0]['clock'][2:]}, "
                  f"takes {g[0]['take']:04d}-{g[-1]['take']:04d}, {tot / 60:.1f} min")
            for c in g:
                flag = "" if c["fmt"] == (48000, 1, "FLOAT") else f"  !! {c['fmt']}"
                full = "full " if c["seconds"] >= FULL_S else "short"
                print(f"      {os.path.basename(c['path'])}  {c['seconds']:8.2f} s {full}  header {c['header_bytes']} B{flag}")
            labels.append(wearer if gi == 0 else f"{wearer} - run {gi + 1} (recorder restart at {g[0]['clock'][:2]}-{g[0]['clock'][2:]})")
        lavs[wearer] = dict(recorder=rid, groups=[[c["path"] for c in g] for g in groups], group_labels=labels)
    if skipped:
        print("\nnot recorder chunks (left out of the manifest):")
        for p in skipped:
            print("   ", p)
    man = dict(ref=a.ref, table=a.table, tc=a.tc, fps=a.fps,
               date="<recording date YYYY-MM-DD, goes into the BWF origination_date>",
               title="<delivery title, e.g. '2v2 Gameplay - LAV SYNC'; also the XML and README name>",
               people="<one sentence: who hosts on what, who wears the four lavs>",
               cams=[dict(name="<Table cam>", path="<full path to the reference ISO mp4>", enabled=True),
                     dict(name="<other angle>", path="<...>", enabled=False)],
               host=None,
               host_example=dict(name="Kangas HOST handheld (ATEM MIC 1)", atem_wav="<ATEM MIC n WAV>", channel=0,
                                 lag_ms=0.0, note="measure lag_ms with probe_mics.py; delete host_example when done"),
               dest="<final folder the files will live in (Drive path), used for the XML and README>",
               notes=["<free-text lines for the README NOTES section>"],
               lavs=lavs)
    json.dump(man, open(a.out, "w", encoding="utf-8"), indent=1)
    print(f"\nmanifest skeleton -> {a.out}  ({sum(len(g) for l in lavs.values() for g in l['groups'])} chunks, "
          f"{len(lavs)} lavs). Fill ref / table / tc / date / title / people / cams / host / dest, then run align.py.")


if __name__ == "__main__":
    main()
