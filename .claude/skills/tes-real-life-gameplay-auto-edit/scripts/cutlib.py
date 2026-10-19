"""Shared facts for one real-life gameplay project, read from its project.json (the manifest the prep skill writes):
angles, stems, speakers, teams, face and closeup windows, audio focus, grades, delivery folders.
Every time in a cut is SOURCE time (seconds on the cam clock; the synced stems share it).

The manifest is found, in order: $CUT_PROJECT, project.json beside the cut/game JSON a script was given,
project.json in the current folder, project.json beside this file.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def find_project(hint=None):
    cands = [os.environ.get("CUT_PROJECT")]
    if hint:
        cands.append(os.path.join(os.path.dirname(os.path.abspath(hint)), "project.json"))
    cands += [os.path.join(os.getcwd(), "project.json"), os.path.join(HERE, "project.json")]
    for c in cands:
        if c and os.path.exists(c):
            return c
    raise SystemExit("no project.json found (set CUT_PROJECT or put project.json beside the cut)")


# a script may pass its first path-like argument so the manifest beside it wins
_hint = next((a for a in sys.argv[1:] if a.endswith(".json") and os.path.exists(a)), None)
PROJECT_PATH = find_project(_hint)
P = json.load(open(PROJECT_PATH, encoding="utf-8"))
PROJECT_DIR = os.path.dirname(PROJECT_PATH)

FPS = float(P.get("fps", 59.94))
if abs(FPS - 59.94) < 0.01:
    FPS = 60000 / 1001
elif abs(FPS - 29.97) < 0.01:
    FPS = 30000 / 1001
TITLE = P.get("title", "Gameplay")
SHORT = P.get("short", "GAME")
DURATION = float(P.get("duration", 0))

ANGLES = {k: dict(v) for k, v in P["angles"].items()}
for k, v in ANGLES.items():
    v.setdefault("label", k); v.setdefault("kind", "cam"); v.setdefault("short", k[:3].upper())
TOP_ANGLE = next((k for k, v in ANGLES.items() if v["kind"] == "top"), None)

STEMS_LOCAL = P["stems"]["local_dir"]
STEMS_DRIVE = P["stems"].get("drive_dir", STEMS_LOCAL)
STEM_FILES = P["stems"]["files"]
SPEAKERS = P["speakers"]
HOST = P.get("host")
TEAMS = P["teams"]
TEAM_OF = {pid: t for t, tm in TEAMS.items() for pid in tm["players"]}

# ffmpeg grades (tested on the C9 studio footage 2026-10-18): cams get lifted blacks, a gentle S, warmer mids;
# the overhead gets more lift, contrast and sharpening so the cards read. A project may override either.
GRADE_CAM = P.get("grade", {}).get("cam") or ("curves=master='0/0.012 0.25/0.235 0.5/0.52 0.75/0.775 1/1',"
                                               "eq=contrast=1.06:brightness=0.01:saturation=1.10,"
                                               "colorbalance=rm=0.03:gm=0.0:bm=-0.03:rs=0.0:bs=0.01,"
                                               "unsharp=3:3:0.25")
GRADE_TOP = P.get("grade", {}).get("top") or ("curves=master='0/0.0 0.25/0.26 0.5/0.55 0.75/0.79 1/1',"
                                               "eq=contrast=1.10:brightness=0.03:saturation=1.14,"
                                               "colorbalance=rm=0.02:bm=-0.02,"
                                               "unsharp=5:5:0.45")

# Face windows for the SS "webcam mode" holders: name -> (angle, (x, y, w, h)) in the 1920x1080 cam, 187:173 aspect.
FACES = {k: (v[0], tuple(v[1])) for k, v in P.get("faces", {}).items()}
# Closeups for the prep timeline: name -> (angle, (x, y, w, h)) 16:9 boxes the editor can cut to as punch-ins.
CLOSEUPS = {k: (v[0], tuple(v[1])) for k, v in P.get("closeups", {}).items()}
# Holder slots in the SS igo2v2 sidebar, in team order: top team p1 p2, bottom team p3 p4.
_slots = [(1530, 19), (1723, 19), (1530, 887), (1723, 887)]
HOLDER_POS = {}
for t, tm in sorted(TEAMS.items()):
    for pid in tm["players"]:
        if _slots:
            HOLDER_POS[pid] = _slots.pop(0)

# Audio focus: linear gains per stem for a segment's focus key.
_default_focus = {}
_players = [s for s in SPEAKERS if s != HOST]
for t, tm in TEAMS.items():
    _default_focus[t] = {s: (1.0 if s in tm["players"] else 0.35) for s in _players}
    if HOST: _default_focus[t][HOST] = 0.9
_default_focus["all"] = {s: 1.0 for s in SPEAKERS}
_default_focus["host"] = {s: 0.6 for s in _players}
_default_focus["table"] = {s: 0.85 for s in _players}
if HOST:
    _default_focus["host"][HOST] = 1.0; _default_focus["table"][HOST] = 1.0
FOCUS = dict(_default_focus)
FOCUS.update(P.get("focus", {}))
if HOST and "cas" not in FOCUS and HOST.lower() == "cas":
    FOCUS["cas"] = FOCUS["host"]

# music beds live outside the repo (licensed tracks): $TES_MUSIC_DIR, project.json "music_dir", or <project>/assets/music
MUSIC_DIR = os.environ.get("TES_MUSIC_DIR") or P.get("music_dir") or os.path.join(PROJECT_DIR, "assets", "music")
def music_path(name):
    """A cue's file: an absolute path as given, a bare name looked up in MUSIC_DIR."""
    return name if os.path.isabs(name) else os.path.join(MUSIC_DIR, name)


SFX_WHOOSH = os.path.join(HERE, "sfx", "whoosh.wav")
SFX_PIP = os.path.join(HERE, "sfx", "pip.wav")
SFX_GAIN = {"whoosh": 0.9, "pip": 0.55}
DELIVERY_LOCAL = P.get("delivery", {}).get("local")
DELIVERY_DRIVE = P.get("delivery", {}).get("drive")


def load_cut(path):
    cut = json.load(open(path, encoding="utf-8"))
    segs = []
    for i, s in enumerate(cut["segments"]):
        a, b = float(s["in"]), float(s["out"])
        if b <= a:
            raise SystemExit(f"segment {i}: out <= in ({a}, {b})")
        angle = s["angle"]
        if angle not in ANGLES:
            raise SystemExit(f"segment {i}: unknown angle {angle!r}; project has {list(ANGLES)}")
        mode = s.get("mode") or ("top" if ANGLES[angle]["kind"] == "top" else "cam")
        focus = s.get("focus") or ("all" if mode != "cam" else "table")
        if focus not in FOCUS:
            raise SystemExit(f"segment {i}: unknown focus {focus!r}; have {list(FOCUS)}")
        segs.append(dict(i=i, a=a, b=b, dur=b - a, angle=angle, mode=mode, focus=focus,
                         levels=s.get("levels"), note=s.get("note", ""), flySide=s.get("flySide"),
                         flyins=s.get("flyins", True)))
    cut["segs"] = segs
    cut["total"] = sum(s["dur"] for s in segs)
    return cut


def gains(seg):
    g = dict(FOCUS[seg["focus"]])
    if seg.get("levels"):
        g.update(seg["levels"])
    return g


def mmss(t):
    t = max(0, t)
    return f"{int(t // 60):02d}:{int(t % 60):02d}"


def mmss_f(t):
    return f"{int(t // 60):02d}:{t % 60:05.2f}"
