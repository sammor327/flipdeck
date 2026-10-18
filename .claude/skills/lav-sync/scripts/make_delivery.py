"""Write the Premiere XML spec and the README for one synced session, pointing at the final (Drive) paths.

Usage: py -3.11 make_delivery.py <manifest.json> <local out dir>
Reads <local out dir>/sync_report.json (render_sync.py) and the manifest's title, people, cams, host, dest, notes.
Writes <local out dir>/premiere_spec.json (feed it to build_xml.py) and <local out dir>/README.txt.
Audio paths in the spec point at <dest> (where the files will live after the copy to Drive) but are probed locally.
"""
import sys, os, json, glob

man = json.load(open(sys.argv[1], encoding="utf-8"))
local = sys.argv[2]
rep = json.load(open(os.path.join(local, "sync_report.json"), encoding="utf-8"))
dest, title = man["dest"], man["title"]
host = (man.get("host") or {}).get("name")
cams = man["cams"]
fps = float(man.get("fps", 59.94))

names = sorted(os.path.basename(p) for p in glob.glob(os.path.join(local, "*.wav")))
is_host = lambda n: host is not None and n.startswith(host)
synced = [n for n in names if " - SYNCED to cam TC " in n and not is_host(n)]
host_f = [n for n in names if is_host(n) and " - SYNCED to cam TC " in n]
iso = [n for n in names if "ISOLATED" in n]
summ = [n for n in names if n.startswith("ALL LAVS")]
cont_rows = [l for l in rep["lavs"]]
A = lambda n, label, en, ch=1: dict(name=label, path=os.path.join(dest, n), probe=os.path.join(local, n), enabled=en, channels=ch)
iso_players = [n for n in iso if not is_host(n)]
iso_host = [n for n in iso if is_host(n)]
# clean stems on top and ON; the raw synced tracks below and OFF (they stack into slap-echo when all open); the cam's
# own audio stays inside the cam master clip: Premiere rejects a video file placed again as stereo audio clipitems
audio = ([A(n, n.split(" - SYNCED")[0] + " ISOLATED", True) for n in iso_players]
         + [A(n, host + " ISOLATED", True) for n in iso_host]
         + [A(n, n.split(" - SYNCED")[0] + " lav RAW (synced)", False) for n in synced]
         + [A(n, host + " RAW (synced)", False) for n in host_f]
         + [A(n, "ALL LAVS automix sum", False) for n in summ])
markers = []
for l in rep["lavs"]:
    if l.get("synced"):
        a, b = l["covers_cam_s"]
        if a > 0.5:
            markers.append(dict(name=f"{l['label']} lav starts", sec=a))
        if b < rep["ref_seconds"] - 0.5:
            markers.append(dict(name=f"{l['label']} lav ends", sec=b))
spec = dict(name=title, fps=fps, width=1920, height=1080,
            video=[dict(name=c["name"], path=c["path"], probe=c.get("probe", c["path"]), enabled=c.get("enabled", True)) for c in cams],
            audio=audio, markers=markers)
json.dump(spec, open(os.path.join(local, "premiere_spec.json"), "w", encoding="utf-8"), indent=1)

rows = []
for l in rep["lavs"]:
    chunks = ", ".join(c.split("_")[1] for c in l["chunks"])
    if l.get("synced"):
        a, b = l["covers_cam_s"]
        rows.append(f"  {l['label']:<42} recorder starts at cam {l['offset_s']:+9.3f} s   drift {l['drift_ppm']:+.2f} ppm   "
                    f"covers cam {a / 60:5.1f} - {b / 60:5.1f} min   chunks: {chunks}")
    else:
        rows.append(f"  {l['label']:<42} not on the cam (continuous file only)   chunks: {chunks}")
n_lav = len(synced) + len(host_f)
n_iso = len(iso)
tc_tag = rep["cam_tc"]
fps_tag = f"{fps:g} DF" if abs(fps - round(fps)) > 1e-6 else f"{fps:g}"
host_lines = (f'  * "{host} - SYNCED ...": the host\'s handheld from the ATEM\'s own audio recording, on the same clock.\n'
              if host_f else "")
cont_where = rep["lavs"][0].get("continuous_dir", local) if rep["lavs"] else local
cont_note = ("    (in this folder)" if os.path.normcase(os.path.abspath(cont_where)) == os.path.normcase(os.path.abspath(local))
             else f"    These live in \"{os.path.basename(cont_where)}\" one level up, written once for the whole recorder run.")
notes = "\n".join(f"  * {n}" for n in man.get("notes", []))
readme = f"""{title}
{'=' * len(title)}
{rep['table']}
{man.get('people', '')}.
Reference: {cams[0]['name']}, first frame TC {tc_tag} ({fps_tag}), {rep['ref_seconds'] / 60:.2f} min.
Every file in this folder whose name says SYNCED starts at that first frame and is exactly as long as the cam.

HOW TO USE IN PREMIERE
  1. Import "{title}.xml" (File > Import). It is a sequence with the reference cam on V1, the other ISO angles on
     V2-V{len(cams)} (disabled), the ISOLATED stems ({n_iso} lavs{' incl. the host handheld' if iso_host else ''}, bleed removed) on A1-A{n_iso} and ON,
     the raw synced lavs{' and handheld' if host_f else ''} on A{n_iso + 1}-A{n_iso + n_lav} OFF, and the automix sum on A{n_iso + n_lav + 1} OFF. Everything sits at 0:
     nothing to line up. Play it as is and you hear the clean table. Do not open the raw tracks together: {n_lav} open
     mics a few milliseconds apart are the slap-echo. The cams come in video-only; their own audio (the ATEM
     program mix) is still on the master clips in the Project panel. This XML layout imported clean in Premiere Pro 2026.
  2. Or: drop the reference cam at 0 and drop every *SYNCED* WAV at 0. Same result.
  3. Or: select the cam + the *SYNCED* WAVs and Create Multi-Camera Source Sequence > Timecode. The WAVs carry a
     BWF start timecode equal to the cam's first-frame TC ({tc_tag}); if Premiere lands them a few
     frames off because of how it reads drop-frame TC, use method 1 or 2, those are exact.
  Use the WAVs for the edit. The MP3s are listening/transcript copies (same content, 320 kbps).

WHAT THE FILES ARE
  * "<name> - continuous (recorder clock, starts HH-MM).wav/.mp3"
    All of that lav's recorder chunks butt-joined. The chunks are gapless (every join checked by the alignment's
    per-chunk residual), so this is the recorder's own clock, untouched, 32-bit float like the sources.
{cont_note}
  * "<name> - SYNCED to cam TC ....wav/.mp3"
    The continuous file put on the cam's clock: the recorder's clock drift resampled out (about +1 ppm, i.e.
    a few ms over the recording), shifted to the cam, cut to the cam's extent, silence where the lav was not
    running. BWF time_reference = cam start TC.
{host_lines}  * "<name> - SYNCED - ISOLATED (own voice, bleed ducked)": the synced lav with everybody else's voice pushed
    down (owner-wins automix, 10 ms frames: whichever mic hears a talker loudest keeps 0 dB, the others are
    attenuated by the square of the level ratio, floored at -35 dB, 5 ms open / 30 ms close). This is what
    removes the slap-echo you get when all lavs play together.
  * "ALL LAVS - SYNCED - automix sum": the isolated stems summed, a clean table mix for reference.

ALIGNMENT (measured by cross-correlating each chunk against the cam audio, 48 kHz)
{chr(10).join(rows)}

NOTES
{notes}
"""
open(os.path.join(local, "README.txt"), "w", encoding="utf-8").write(readme)
print(f"{title}: spec with {len(spec['video'])} video + {len(audio)} audio tracks, {len(markers)} markers; README written")
