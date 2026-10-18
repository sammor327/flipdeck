"""Run the lav sync pipeline for one manifest (one ATEM session), step by step, re-runnable.

Usage: py -3.11 run_pipeline.py <manifest.json> <work dir> <out dir>
                                [--continuous-dir <dir> | --skip-continuous] [--steps a,b,...] [--force]
Steps (default all, in this order):
  align     align.py for every lav whose align_<stem>_<lav>.json is missing (all of them with --force)
  render    render_sync.py: continuous + SYNCED files, sync_report.json
  host      render_host.py: the host handheld on the cam clock (no-op without a manifest "host")
  automix   automix.py over every SYNCED file (lavs + host): ISOLATED stems + "ALL LAVS - SYNCED - automix sum"
  hostfilter hostfilter.py: rewrites the host's ISOLATED stem with the bleed-predicting gate (owner-wins leaves
            5-15 dB of the players on a handheld), sum_stems.py re-sums the automix sum from the stems, then
            measure_bleed.py reports what is left on the handheld (no-op without a host)
  pad       pad_fix.py: automix outputs padded to the exact reference length
  delivery  make_delivery.py: premiere_spec.json + README.txt (paths point at the manifest's "dest")
  xml       build_xml.py: "<title>.xml" in the out dir
  bleed     measure_all.py: the raw vs ISOLATED bleed matrix (target: every ISOLATED cell -25 dB or lower)
  verify    verify_sync.py: every SYNCED file against the reference on the wearer's own loudest windows
<work dir> holds the align JSONs (keep it beside the manifests); <out dir> is the local staging copy of one delivery
folder, robocopy it to the manifest's "dest" when verify is clean.
"""
import sys, os, json, glob, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PY = [sys.executable]


def run(script, *a):
    cmd = PY + [os.path.join(HERE, script), *a]
    print("\n$", " ".join(f'"{c}"' if " " in c else c for c in cmd), flush=True)
    subprocess.run(cmd, check=True)


def main():
    args = sys.argv[1:]
    cont_args = []
    if "--continuous-dir" in args:
        i = args.index("--continuous-dir"); cont_args = args[i:i + 2]; del args[i:i + 2]
    if "--skip-continuous" in args:
        cont_args = ["--skip-continuous"]; args.remove("--skip-continuous")
    force = "--force" in args
    if force:
        args.remove("--force")
    steps = "align,render,host,automix,hostfilter,pad,delivery,xml,bleed,verify"
    if "--steps" in args:
        i = args.index("--steps"); steps = args[i + 1]; del args[i:i + 2]
    steps = steps.split(",")
    man_path, work, out = (os.path.abspath(a) for a in args[:3])
    man = json.load(open(man_path, encoding="utf-8"))
    stem = os.path.splitext(os.path.basename(man_path))[0]
    os.makedirs(work, exist_ok=True)
    os.makedirs(out, exist_ok=True)

    if "align" in steps:
        todo = [l for l in man["lavs"] if force or not os.path.exists(os.path.join(work, f"align_{stem}_{l}.json"))]
        if todo:
            run("align.py", man_path, work, *todo)
        else:
            print("align: all align JSONs present (use --force to redo)")
    if "render" in steps:
        run("render_sync.py", man_path, work, out, *cont_args)
    if "host" in steps:
        run("render_host.py", man_path, out)
    rep_path = os.path.join(out, "sync_report.json")
    if any(s in steps for s in ("automix", "hostfilter", "pad", "bleed")):
        rep = json.load(open(rep_path, encoding="utf-8"))
        time_ref = str(rep["bwf_time_reference"])
    if "automix" in steps:
        tracks = [f"{l['label']}={os.path.join(out, l['synced'])}" for l in rep["lavs"] if l.get("synced")]
        host = (man.get("host") or {}).get("name")
        if host:
            hf = glob.glob(os.path.join(out, f"{host} - SYNCED to cam TC *.wav"))
            if hf:
                tracks.append(f"{host}={hf[0]}")
        if len(tracks) < 2:
            print("automix: fewer than two synced tracks, skipping")
        else:
            run("automix.py", out, time_ref, man["table"], *tracks)
    if "hostfilter" in steps:
        host = (man.get("host") or {}).get("name")
        if host:
            players = ",".join(l["label"] for l in rep["lavs"] if l.get("synced"))
            run("hostfilter.py", out, host, players, time_ref, man["table"])
            run("sum_stems.py", out, time_ref, man["table"])          # the automix sum must use the rewritten host stem
            run("measure_bleed.py", out, host, players)
        else:
            print("hostfilter: no host in the manifest, skipping")
    if "pad" in steps:
        run("pad_fix.py", out, man["ref"], time_ref, man["table"])
    if "delivery" in steps:
        run("make_delivery.py", man_path, out)
    if "xml" in steps:
        run("build_xml.py", os.path.join(out, "premiere_spec.json"), os.path.join(out, f"{man['title']}.xml"))
    if "bleed" in steps:
        names = [l["label"] for l in rep["lavs"] if l.get("synced")] + ([host] if (host := (man.get("host") or {}).get("name")) else [])
        run("measure_all.py", out, ",".join(names))
    if "verify" in steps:
        run("verify_sync.py", out, man["ref"])
    print("\npipeline done:", out)


if __name__ == "__main__":
    main()
