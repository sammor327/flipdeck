"""Assemble the delivery for one or more cuts of a project: the preview MP4, the Premiere package (assets + two XML
twins), notes, the packaging file if one exists, plus the shared stems, transcripts and the toolchain, under the
project's local delivery folder (project.json "delivery.local"). Then (--drive) robocopy to "delivery.drive".

Usage: py -3.14 package.py <project dir> v1 [v2 v3] [--drive] [--skip-overlay]
  <project dir> holds project.json, game.json, v1.json ... (cut lists), out/<cut>.mp4 (from render_cut + relevel
  [+ add_music]), optional finishing_<cut>.md (appended to the notes) and PACKAGING <cut>.md.
Short names on purpose (Windows path limit on deep Drive folders): V1/, V1.mp4, V1 F.xml, V1 Drive.xml, V1 NOTES.md,
V1 PACKAGING.md, V1.prproj, a/ov/s000.mov ...
"""
import argparse, json, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

TOOLS = ["overlay.py", "cards.py", "cutlib.py", "render_cut.py", "export.py", "build_xml.py", "build_prep_xml.py", "notes.py",
         "readme.py", "cuts_template.py", "relevel.py", "qc.py", "add_music.py", "verify.py", "make_sfx.py", "make_proxies.py",
         "merge.py", "transcribe.py", "raw.py", "scan_cards.py", "survey.py", "face_calib.py", "test_overlay.py",
         "package.py", "rename_short.py"]


def run(args, **kw):
    print("+", " ".join(str(a) for a in args)[:200], flush=True)
    r = subprocess.run(args, **kw)
    if r.returncode:
        raise SystemExit(f"failed: {args[:3]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("project_dir"); ap.add_argument("cuts", nargs="+")
    ap.add_argument("--drive", action="store_true"); ap.add_argument("--skip-overlay", action="store_true")
    A = ap.parse_args()
    pdir = os.path.abspath(A.project_dir)
    os.environ["CUT_PROJECT"] = os.path.join(pdir, "project.json")
    import cutlib as C
    LOCAL, DRIVE = C.DELIVERY_LOCAL, C.DELIVERY_DRIVE
    if not LOCAL:
        raise SystemExit("project.json needs delivery.local")
    os.makedirs(LOCAL, exist_ok=True)
    # shared: stems (local only), the project files, the toolchain, transcripts
    stems = os.path.join(LOCAL, "stems"); os.makedirs(stems, exist_ok=True)
    for n in C.SPEAKERS:
        dst = os.path.join(stems, n + ".wav")
        if not os.path.exists(dst):
            src = os.path.join(C.STEMS_LOCAL, n + ".wav")
            if not os.path.exists(src):
                src = os.path.join(C.STEMS_LOCAL, C.STEM_FILES[n])
            shutil.copy2(src, dst)
    tools = os.path.join(LOCAL, "tools"); os.makedirs(tools, exist_ok=True)
    for f in TOOLS:
        if os.path.exists(os.path.join(HERE, f)):
            shutil.copy2(os.path.join(HERE, f), os.path.join(tools, f))
    for f in ["project.json", "game.json", "cuts.py", "INFERRED.md"] + [v + ".json" for v in A.cuts]:
        if os.path.exists(os.path.join(pdir, f)):
            shutil.copy2(os.path.join(pdir, f), os.path.join(tools, f))
    sfx_src = os.path.join(HERE, "sfx")
    if os.path.isdir(sfx_src):
        os.makedirs(os.path.join(tools, "sfx"), exist_ok=True)
        for f in os.listdir(sfx_src):
            shutil.copy2(os.path.join(sfx_src, f), os.path.join(tools, "sfx", f))
    tx_src = os.path.join(pdir, "transcripts")
    if os.path.isdir(tx_src):
        tx = os.path.join(LOCAL, "tx"); os.makedirs(tx, exist_ok=True)
        for f in os.listdir(tx_src):
            if f.endswith((".txt", ".json")) and not f.startswith(("partial_", "MERGED")):
                shutil.copy2(os.path.join(tx_src, f), os.path.join(tx, f))
    for f in ("README.md", "PREMIERE NOTES.md"):
        if os.path.exists(os.path.join(pdir, f)):
            shutil.copy2(os.path.join(pdir, f), os.path.join(LOCAL, f))
    env = dict(os.environ, STEMS_LOCAL_DIR=stems, PYTHONIOENCODING="utf-8")
    for v in A.cuts:
        cut = os.path.join(pdir, v + ".json")
        cj = json.load(open(cut, encoding="utf-8"))
        V = cj.get("short") or v.upper()
        title = cj.get("name", V)
        pkg = os.path.join(LOCAL, V); os.makedirs(pkg, exist_ok=True)
        mp4 = os.path.join(pdir, "out", v + ".mp4")
        if os.path.exists(mp4):
            dst = os.path.join(pkg, V + ".mp4")
            if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(mp4):
                shutil.copy2(mp4, dst)
        args = ["py", "-3.14", "-X", "utf8", os.path.join(HERE, "export.py"), cut, pkg]
        if A.skip_overlay:
            args.append("--no-overlay")
        run(args, env=env)
        run(["py", "-3.14", "-X", "utf8", os.path.join(HERE, "build_xml.py"), cut, pkg, os.path.join(pkg, f"{V} F.xml"),
             "--media", "local", "--name", f"{C.TITLE} - {title}"], env=env)
        if DRIVE:
            run(["py", "-3.14", "-X", "utf8", os.path.join(HERE, "build_xml.py"), cut, os.path.join(DRIVE, V), os.path.join(pkg, f"{V} Drive.xml"),
                 "--media", "drive", "--name", f"{C.TITLE} - {title}"], env=env)
        extra = os.path.join(pdir, f"finishing_{v}.md")
        run(["py", "-3.14", "-X", "utf8", os.path.join(HERE, "notes.py"), cut, os.path.join(pkg, f"{V} NOTES.md"),
             "--title", f"{C.TITLE} - {title}", "--extra", extra], env=env)
        pk = os.path.join(pdir, f"PACKAGING {v}.md")
        if os.path.exists(pk):
            shutil.copy2(pk, os.path.join(pkg, f"{V} PACKAGING.md"))
    if A.drive and DRIVE:
        os.makedirs(DRIVE, exist_ok=True)
        r = subprocess.run(["robocopy", LOCAL, DRIVE, "/E", "/Z", "/R:2", "/W:5", "/XD", "stems", "tools", "__pycache__",   # tools stay on the local copy (Drive paths are long)
                            "Adobe Premiere Pro Audio Previews", "Adobe Premiere Pro Auto-Save", "Adobe Premiere Pro Video Previews",
                            "/NFL", "/NDL", "/NP"])
        print("robocopy exit", r.returncode, "(0-7 is fine)")


if __name__ == "__main__":
    main()
