"""Write the delivery README.md for a project: the cuts (from each cut json's "name", "short", "blurb", "audio"
fields), the highlights on each cut's clock, what the overlay shows, how to touch things up in Premiere, the
project's own "inferred" notes (an optional INFERRED.md beside project.json), and the folder layout.

Usage: py -3.14 readme.py <project dir> v1 [v2 v3]     -> <project dir>/README.md (package.py copies it)
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

pdir = os.path.abspath(sys.argv[1]); cuts = sys.argv[2:]
os.environ["CUT_PROJECT"] = os.path.join(pdir, "project.json")
import cutlib as C
import overlay as ov


def timeline(v):
    cut = C.load_cut(os.path.join(pdir, v + ".json"))
    pos = cut["slate"]["seconds"] if cut.get("slate") else 0.0
    rows = []
    for s in cut["segs"]:
        s = dict(s); s["t0"] = pos; pos += s["dur"]; rows.append(s)
    return cut, rows, pos


game = ov.Game(os.path.join(pdir, "game.json"))
tl = {v: timeline(v) for v in cuts}
first = min(s["a"] for v in cuts for s in tl[v][1]); last = max(s["b"] for v in cuts for s in tl[v][1])
top = C.ANGLES[C.TOP_ANGLE]["label"] if C.TOP_ANGLE else "the overhead"
teamA, teamB = (list(C.TEAMS) + ["", ""])[:2]
delivery = os.path.basename(C.DELIVERY_LOCAL or "EDIT")
L = [f"# {C.TITLE}: the cuts\n",
     f"Source: {len(C.ANGLES)} ATEM ISO angles ({C.DURATION / 60:.1f} min, TC {C.P.get('tc', '?')}, {C.P.get('fps', 59.94)} fps) and the SYNCED LAVS isolated "
     f"stems. Every time in this folder is either on a cut's own clock (the MP4) or on the source clock (the cam clock the stems "
     f"and the Premiere XMLs share). The cuts use source {C.mmss(first)} to {C.mmss(last)}.\n",
     "## The cuts\n", "| cut | length | what it is | audio |", "|---|---|---|---|"]
for v in cuts:
    cut, rows, total = tl[v]
    L.append(f"| **{cut.get('short', v.upper())} {cut.get('name', '')}** | {C.mmss(total)} | {cut.get('blurb', '')} | {cut.get('audio', '')} |")
L.append("")
L.append("## Portions to watch first (each cut's own clock)\n")
for v in cuts:
    cut, rows, total = tl[v]
    hl = {float(k): t for k, t in cut.get("highlights", {}).items()}
    if not hl:
        continue
    L.append(f"**{cut.get('short', v.upper())} {cut.get('name', '')}**\n")
    for s in rows:
        if s["a"] in hl:
            L.append(f"- {C.mmss(s['t0'])}  {hl[s['a']]}  (source {C.mmss(s['a'])}, {C.ANGLES[s['angle']]['label']})")
    L.append("")
L.append("## What is on screen\n")
L.append(f"- **Overhead segments**: {top} scaled into the Sideways Studio 2v2 game window (1508x848 at 0,116) with the igo2v2 sidebar on the "
         "right, built from the SS igo2v2 PSD masks painted in the TES look: ink #0c0f12, plates #0a0a0a, green edge for the top team "
         f"({C.TEAMS[teamA]['name']}, the team at the top of the overhead), blue for the bottom team. Each team block: two holders with the "
         "legend art, player names, the legend line (it grows at each augment), the team name, eleven point pips and the score. Middle: "
         "BATTLEFIELDS (name, who controls it, flash on a change, rename on a swap) and LAST PLAYED (card thumb, name, type and domain, "
         "the player in team colour). Top band: title, format, venue, TES mark. Bottom band: the event line for 8 s after every score, "
         "swap or named play, then the footer.")
L.append("- **Camera segments**: the SS score bug top-centre (name plate, score, gradient bar, score, name plate) with a 'NAME PLAYS CARD' "
         "chip under it for 6 s after a play.")
L.append("- **Score changes**: the number bumps (SS --bump, 22%), the new pip fills with a 35% pulse, a '+1' floats up in team colour, the "
         "team's edge glows for 0.7 s, and a soft pip sounds (-13 dB under the whoosh).")
L.append("- **Card fly-ins**: the Sideways Fly-In library PNG with the F40 glow baked (TES blue outline + glow + shadow) springs in from the "
         "side (damping 14, stiffness 100, 0.9 s), holds, then on the overhead shrinks into the LAST PLAYED slot (0.45 s); on a camera shot "
         "it eases back out. Every fly-in starts with a 0.55 s synthesized whoosh (peaks -12 dBFS, `tools/make_sfx.py`).")
L.append("- **Audio**: the isolated stems mixed per segment with the focus in the notes, then every segment levelled to a common dialogue "
         "loudness (-18 LUFS, at most +9 dB up or -8 dB down, `tools/relevel.py`), a gentle 2:1 compressor, and the whole cut at -14 LUFS "
         "integrated with a true-peak ceiling of -1.9 dBFS. Hard cuts carry 20 ms fades. Music beds, where a cut has them, sit on their "
         "own tracks (`tools/add_music.py`).")
L.append("- **Grade**: cams get lifted blacks, a gentle S, +6% contrast, +10% saturation and a warmer midtone; the overhead gets more "
         "lift, +10% contrast, +14% saturation and a touch of sharpening so the cards read (`tools/cutlib.py` GRADE_CAM / GRADE_TOP, "
         "overridable per project).\n")
L.append("## Editing in Premiere\n")
L.append(f"Names are short on purpose (deep Drive folders hit the Windows 260-character path limit): the folder is `{delivery}`, the cuts are "
         "`V1` `V2` ..., and the files are `V1.mp4`, `V1 F.xml`, `V1 Drive.xml`, `V1 NOTES.md`, `V1 PACKAGING.md`, `V1 CHECK.txt`, "
         "`V1.prproj`, with assets under `a/` (`a/ov/s000.mov` sidebar, `b000.mov` band, `t000.mov` score-bug strip, `top.png`, "
         "`a/cards`, `a/sfx`, `a/music/bed.mp3`, `a/slate.png`).\n")
L.append("Each cut folder has two XMLs: `Vn F.xml` points at the ISOs on the local drive and the stems in `..\\stems`, `Vn Drive.xml` points "
         "at the Drive copies. When a `Vn.prproj` sits beside them it is a Premiere Pro 2026 project imported from the F XML and checked "
         "clip by clip against it (`Vn CHECK.txt`; the checker is `tools/verify.py <prproj> <xml>`). Open the .prproj to start; import the "
         "XML into a NEW project only if you rebuild it (Premiere reuses media by name). Two conventions Premiere applies on import: an "
         "exploded stereo pair of tracks comes back as one stereo track, and sequence markers are stored twice but shown once.\n")
L.append("Track map: V1 the overhead, V2 the wide, V3.. the team cams, all cut on every segment with only the used angle enabled (switch "
         "angles by toggling clips; the overhead clip already carries the 78.54% window transform); then the SS sidebar strip (412x1080 "
         "ProRes 4444 with alpha, live faces baked in for a faces cut) or the score-bug strip (1920x150) on camera segments; the event "
         "line band; the top band still; the fly-in cards left/right as PNG clips with Center + Scale keyframes (the Sideways Fly-In plugin "
         "can replace any of them clip for clip); the slate. A1.. the isolated stems with each segment's level, then the whoosh and pip "
         "pair, then music beds if any. Markers: one per segment with its note and the source range; CHECK markers on score calls that "
         "were inferred from the talk.\n")
L.append("Touch-ups that stay cheap: roll a cut up to 1.5 s either way (the overlay strips carry 1.5 s handles each side); swap an angle; "
         "re-level a speaker (Audio Levels on the stem clip); move or delete a fly-in; mute the SFX or bed tracks. Anything that changes "
         "WHEN a card was played or a point scored is a one-line edit in `tools/game.json` followed by `tools/export.py` (new strips) and "
         "`tools/build_xml.py` (new XML); the MP4 is `tools/render_cut.py` then `tools/relevel.py` (and `tools/add_music.py` if the cut has beds).\n")
inf = os.path.join(pdir, "INFERRED.md")
if os.path.exists(inf):
    L.append(open(inf, encoding="utf-8").read().rstrip() + "\n")
L.append("## Folder\n")
L.append("- `V1/`, `V2/`, ...: the MP4 (1080p H.264 NVENC, -14 LUFS), the two XMLs, `Vn NOTES.md` (the full timeline with source times, "
         "angles, audio focus and overlay events), `Vn PACKAGING.md` when the cut was packaged for YouTube, `a/` (cards, sfx, slate, "
         "overlay strips + index.json).")
L.append("- `stems/` (local copy only): the isolated stems, for the `Vn F.xml` files; the Drive XMLs point at the SYNCED LAVS originals.")
L.append("- `tx/`: per-stem whisper JSON (word times), GAME.txt (speaker-attributed by stem loudness), DROPPED.txt (the bleed copies), "
         "CARDS.txt (every card name heard, with time and speaker).")
L.append("- `tools/` (F: copy only; the Drive paths are too long for it): the pipeline with this project's json files. `game.json` is the game log the overlay renders from; `v1.json` ... are "
         "the cut lists; `overlay.py` draws the SS 2v2 frame; `render_cut.py` makes the MP4; `export.py` + `build_xml.py` make the Premiere "
         "package; `build_prep_xml.py` makes the all-angles prep timeline; `notes.py` / `readme.py` write the notes.\n")
open(os.path.join(pdir, "README.md"), "w", encoding="utf-8").write("\n".join(L))
print(os.path.join(pdir, "README.md"))
