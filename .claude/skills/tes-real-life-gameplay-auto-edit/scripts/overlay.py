"""C9 ARAM 2v2 broadcast overlay, drawn in the Sideways Studio "In-Game Overlay 2v2" geometry.

Everything is in 1920x1080 design pixels and in SOURCE time (the cam clock = the stems' clock), so
one game log drives every cut. draw(t, mode) returns an RGBA frame:

  mode "top"    the overhead: the camera sits in the 1508x848 game window at (0,116); the 412 px SS
                sidebar on the right (two holders + names + legend per team, team row with 11 point
                pips and the score, battlefields panel, last-played panel, event line in the bottom
                band). The SS chrome is the igo2v2 PSD masks painted with the TES look (ink #0c0f12,
                plate #0a0a0a, green edge for the top team, blue for the bottom team).
  mode "faces"  the same, but the four holders are left transparent so live cam crops show through
                (SS "webcam mode").
  mode "cam"    a full-frame camera: the SS score bug top-centre (name plate | score | bar | score | name).

Fly-ins (card PNGs with the F40 glow baked in) spring in from the side, hold, and in the sidebar
modes shrink into the LAST PLAYED slot. Score changes bump the number, fill a pip and float a "+N";
battlefield control changes flash the row. All of it is a pure function of (t, game log).
"""
import json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

import cards as cardlib

HERE = os.path.dirname(os.path.abspath(__file__))
FLIP = os.environ.get("FLIPDECK_DIR", r"C:\Users\sammo\source\repos\sammor327\flipdeck")  # fonts, logo, legend art
FONTS = os.path.join(FLIP, "public", "brand", "fonts")
SS = os.environ.get("SS_IGO2V2_DIR", r"C:\Users\sammo\source\repos\sammor327\sidewaysstudio\sideways-studio\web\scenes\igo2v2")  # the igo2v2 mask webps
LEGEND_ART = os.path.join(FLIP, "public", "players", "legends")
W, H = 1920, 1080
# SS game window for igo2v2 is x 0..1508; the 16:9 cam letterboxes inside it
WIN = dict(x=0, y=116, w=1508, h=848)
INK, PLATE, TEXT, MUTED = (12, 15, 18), (10, 10, 10), (255, 255, 255), (200, 210, 220)
BLUE, GREEN = (17, 182, 251), (27, 239, 25)
TEAM_COLOR = {"A": GREEN, "B": BLUE}
POINTS_TO_WIN = 11
import cutlib as _cl
CARD_CACHE = os.path.join(_cl.PROJECT_DIR, "cache", "cards")  # glow-baked cards, per project

_fonts = {}


def font(style, size):
    f = {"xbi": "AkzidGrtskNext-ExtraBoldIt.ttf", "xb": "AkzidGrtskNext-ExtraBold.ttf",
         "med": "AkzidGrtskNext-Med.ttf", "reg": "AkzidGrtskNext-Regular.ttf",
         "bi": "AkzidGrtskNext-BlackIt.ttf", "li": "AkzidGrtskNext-LightItalic.ttf"}[style]
    k = (style, size)
    if k not in _fonts:
        _fonts[k] = ImageFont.truetype(os.path.join(FONTS, f), size)
    return _fonts[k]


def ease_out(u):
    return 1 - (1 - u) ** 3


def ease_in_out(u):
    return u * u * (3 - 2 * u)


def spring(t, damping=14.0, stiffness=100.0, mass=1.0):
    w0 = math.sqrt(stiffness / mass)
    z = damping / (2 * math.sqrt(stiffness * mass))
    if z < 1:
        wd = w0 * math.sqrt(1 - z * z)
        return 1 - math.exp(-z * w0 * t) * (math.cos(wd * t) + z * w0 / wd * math.sin(wd * t))
    return 1 - math.exp(-w0 * t) * (1 + w0 * t)


def pulse(age, dur=0.5):
    """0 -> 1 -> 0 over dur seconds (the SS --bump)."""
    if age < 0 or age > dur:
        return 0.0
    return math.sin(math.pi * age / dur)


def fit_cover(im, w, h):
    s = max(w / im.width, h / im.height)
    im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def ellipsize(d, text, f, maxw):
    if d.textlength(text, font=f) <= maxw:
        return text
    while text and d.textlength(text + "…", font=f) > maxw:
        text = text[:-1]
    return text + "…"


def wrap(d, text, f, maxw, maxlines=3):
    words, lines, cur = text.split(), [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d.textlength(t, font=f) <= maxw or not cur:
            cur = t
        else:
            lines.append(cur); cur = w_
    if cur:
        lines.append(cur)
    if len(lines) > maxlines:
        lines = lines[:maxlines]
        lines[-1] = ellipsize(d, lines[-1] + " " + " ".join(words[len(" ".join(lines).split()):]), f, maxw)
    return lines


# ----------------------------------------------------------------------------------------------- game log

class Game:
    """The game log: config + events. Events are dicts with t (source seconds) and type:
       play   {player, card (printId), name?, flyin (bool, default True), hold?}
       score  {team, points, note?}
       bf     {bf (index), team ('A'|'B'|None), note?}
       turn   {team}
       note   {text}            just the bottom-band event line
    """

    def __init__(self, path):
        self.cfg = json.load(open(path, encoding="utf-8"))
        self.players = {p["id"]: p for p in self.cfg["players"]}
        self.teams = self.cfg["teams"]
        self.team_of = {pid: t for t, tm in self.teams.items() for pid in tm["players"]}
        self.bfs = self.cfg["battlefields"]
        self.events = sorted(self.cfg["events"], key=lambda e: e["t"])
        for e in self.events:
            if e["type"] == "play":
                rec = cardlib.by_id(e["card"]) if e.get("card") else None
                e["_card"] = rec
                e.setdefault("name", rec["name"] if rec else "")
                e.setdefault("flyin", True)
                e["team"] = self.team_of[e["player"]]

    def state(self, t):
        s = dict(score={"A": 0, "B": 0}, score_t={"A": -1e9, "B": -1e9}, score_pts={"A": 0, "B": 0},
                 bf=[dict(team=b.get("start"), t=-1e9, name=b["name"]) for b in self.bfs], last_play=None, turn=None,
                 line=None, line_t=-1e9, line_team=None,
                 legend={pid: p.get("legend", "") for pid, p in self.players.items()},
                 legend_t={pid: -1e9 for pid in self.players})
        for e in self.events:
            if e["t"] > t:
                break
            k = e["type"]
            if k == "score":
                s["score"][e["team"]] += e["points"]
                s["score_t"][e["team"]] = e["t"]
                s["score_pts"][e["team"]] = e["points"]
                s["line"], s["line_t"], s["line_team"] = e.get("note") or f"+{e['points']}", e["t"], e["team"]
            elif k == "bf":
                prev = s["bf"][e["bf"]]
                s["bf"][e["bf"]] = dict(team=e.get("team", prev["team"]) if "team" in e else prev["team"],
                                        t=e["t"], name=e.get("name", prev["name"]))
                if e.get("note"):
                    s["line"], s["line_t"], s["line_team"] = e["note"], e["t"], e.get("team")
            elif k == "play":
                s["last_play"] = e
                if e.get("note"):
                    s["line"], s["line_t"], s["line_team"] = e["note"], e["t"], e["team"]
            elif k == "turn":
                s["turn"] = e["team"]
            elif k == "legend":
                s["legend"][e["player"]] = e["legend"]
                s["legend_t"][e["player"]] = e["t"]
                if e.get("note"):
                    s["line"], s["line_t"], s["line_team"] = e["note"], e["t"], self.team_of[e["player"]]
            elif k == "note":
                s["line"], s["line_t"], s["line_team"] = e["text"], e["t"], e.get("team")
        return s

    def flyins(self, t0, t1, mode):
        """Play events whose fly-in overlaps [t0, t1): list of (event, start, end)."""
        out = []
        for e in self.events:
            if e["type"] != "play" or not e.get("flyin") or not e.get("_card"):
                continue
            hold = e.get("hold", 3.4 if mode != "cam" else 4.2)
            a, b = e["t"], e["t"] + hold
            if b > t0 and a < t1:
                out.append((e, a, b))
        return out


# ----------------------------------------------------------------------------------------------- renderer

class Overlay:
    def __init__(self, game, faces_mode=False):
        self.g = game
        self._chrome = {}
        self._art = {}
        self._cards = {}
        self._logo = None
        rng = np.random.default_rng(3)
        self._grain = rng.integers(-7, 8, size=(H, W), dtype=np.int16)

    # ---- assets
    def legend_art(self, pid, w, h):
        k = (pid, w, h)
        if k not in self._art:
            p = self.g.players[pid]
            path = os.path.join(LEGEND_ART, p["legendArt"]) if p.get("legendArt") else None
            if path and os.path.exists(path):
                im = fit_cover(Image.open(path).convert("RGBA"), w, h)
            elif p.get("headshot") and os.path.exists(p["headshot"]):
                im = fit_cover(Image.open(p["headshot"]).convert("RGBA"), w, h)
            else:
                im = Image.new("RGBA", (w, h), (16, 21, 27, 255))
            # a quiet bottom shade so the name row under it reads as one piece
            sh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            dd = ImageDraw.Draw(sh)
            for i in range(40):
                dd.line([(0, h - 40 + i), (w, h - 40 + i)], fill=(0, 0, 0, int(140 * i / 40)))
            im = Image.alpha_composite(im, sh)
            self._art[k] = im
        return self._art[k]

    def card_img(self, pid, height):
        k = (pid, height)
        if k not in self._cards:
            path = cardlib.glow_card(pid, CARD_CACHE)
            im = Image.open(path).convert("RGBA")
            s = height / (im.height - 2 * cardlib.PAD)  # height means the card body, pad scales with it
            im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
            self._cards[k] = im
        return self._cards[k]

    def card_thumb(self, pid, box):
        """Plain card (no glow) fitted inside a square box, rounded corners kept from the PNG alpha."""
        k = ("thumb", pid, box)
        if k not in self._cards:
            rec = cardlib.by_id(pid)
            im = Image.open(rec["png"]).convert("RGBA")
            s = min(box / im.width, box / im.height)
            self._cards[k] = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
        return self._cards[k]

    def logo(self, h):
        if self._logo is None or self._logo.height != h:
            im = Image.open(os.path.join(FLIP, "public", "brand", "tes-logo.png")).convert("RGBA")
            self._logo = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
        return self._logo

    def mask(self, name):
        return Image.open(os.path.join(SS, name)).convert("L")

    # ---- static chrome per mode
    def chrome(self, mode):
        if mode in self._chrome:
            return self._chrome[mode]
        if mode == "cam":
            self._chrome[mode] = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            return self._chrome[mode]
        base = Image.new("RGBA", (W, H), (0, 0, 0, 0))

        def paint(rgb, m, alpha=1.0):
            layer = Image.new("RGBA", (W, H), rgb + (255,))
            if alpha < 1:
                m = m.point(lambda v: int(v * alpha))
            layer.putalpha(m)
            return layer

        ground = self.mask("m-ground.webp")
        # extend the ground over the letterbox bands left of the sidebar
        gd = ImageDraw.Draw(ground)
        gd.rectangle([0, 0, WIN["x"] + WIN["w"], WIN["y"] - 1], fill=255)
        gd.rectangle([0, WIN["y"] + WIN["h"], WIN["x"] + WIN["w"], H], fill=255)
        ink = np.full((H, W, 3), INK, np.int16) + self._grain[..., None]
        ink_im = Image.fromarray(ink.clip(0, 255).astype(np.uint8), "RGB").convert("RGBA")
        ink_im.putalpha(ground)
        base = Image.alpha_composite(base, ink_im)
        base = Image.alpha_composite(base, paint((34, 44, 56), self.mask("m-shards.webp"), 0.9))
        base = Image.alpha_composite(base, paint((0, 0, 0), self.mask("m-shards-shade.webp"), 0.5))
        base = Image.alpha_composite(base, paint((90, 170, 215), self.mask("m-shards-glint.webp"), 0.45))
        if mode != "faces":
            base = Image.alpha_composite(base, paint(PLATE, self.mask("m-holder-a.webp")))
            base = Image.alpha_composite(base, paint(PLATE, self.mask("m-holder-b.webp")))
        else:
            # webcam mode: the holder plates stay, the four windows are punched out below
            base = Image.alpha_composite(base, paint(PLATE, self.mask("m-holder-a.webp")))
            base = Image.alpha_composite(base, paint(PLATE, self.mask("m-holder-b.webp")))
            a = base.split()[3]
            ad = ImageDraw.Draw(a)
            for (x, y) in ((1530, 19), (1723, 19), (1530, 887), (1723, 887)):
                ad.rectangle([x, y, x + 187 - 1, y + 173 - 1], fill=0)
            base.putalpha(a)
        base = Image.alpha_composite(base, paint(GREEN, self.mask("m-edge-a.webp")))
        base = Image.alpha_composite(base, paint(BLUE, self.mask("m-edge-b.webp")))
        # thin rules closing the bands against the game window
        d = ImageDraw.Draw(base)
        d.line([(0, WIN["y"] - 1), (WIN["w"], WIN["y"] - 1)], fill=(40, 48, 58, 255), width=1)
        d.line([(0, WIN["y"] + WIN["h"]), (WIN["w"], WIN["y"] + WIN["h"])], fill=(40, 48, 58, 255), width=1)
        # top band: show title + format; TES mark on the right of the band
        d.text((40, 30), self.g.cfg.get("title", "RIFTBOUND ARAM").upper(), font=font("xbi", 30), fill=TEXT)
        d.text((40, 70), self.g.cfg.get("subtitle", "2V2 · FIRST TO 11 POINTS").upper(), font=font("med", 17), fill=MUTED)
        lg = self.logo(46)
        base.alpha_composite(lg, (WIN["w"] - 40 - lg.width, 35))
        d.text((WIN["w"] - 60 - lg.width, 44), self.g.cfg.get("venue", "").upper(), font=font("med", 17), fill=MUTED, anchor="ra")
        # middle panels (static plates)
        for (y0, y1) in ((346, 512), (526, 736)):
            self.plate(base, (1536, y0, 1904, y1))
        self._chrome[mode] = base
        return base

    def plate(self, im, box, radius=10, trim=True):
        x0, y0, x1, y1 = box
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle(box, radius=radius, fill=PLATE + (235,))
        im.alpha_composite(layer)
        if trim:
            self.gradient_bar(im, (x0 + radius, y1 - 3, x1 - radius, y1), GREEN, BLUE)

    def gradient_bar(self, im, box, c0, c1):
        x0, y0, x1, y1 = box
        w_ = max(1, x1 - x0)
        arr = np.zeros((y1 - y0, w_, 4), np.uint8)
        for i in range(w_):
            u = i / max(1, w_ - 1)
            arr[:, i, :3] = [round(c0[k] * (1 - u) + c1[k] * u) for k in range(3)]
            arr[:, i, 3] = 255
        im.alpha_composite(Image.fromarray(arr, "RGBA"), (x0, y0))

    def frame_key(self, t, mode, flyins):
        """Hashable key of everything that can change the frame; equal keys => identical frames.
        Animations run up to 8.1 s after an event (the band line fades at 8 s), fly-ins while active."""
        st = self.g.state(t)
        last_ev = max([e["t"] for e in self.g.events if e["t"] <= t] or [-1e9])
        age = t - last_ev
        anim = round(age * 30) if age < 8.15 else None
        fly = tuple((e["t"], round((t - s) * 60)) for e, s, _ in flyins)
        return (mode, tuple(sorted(st["score"].items())), tuple((b["team"], b["name"]) for b in st["bf"]),
                st["last_play"]["t"] if st["last_play"] else None, tuple(sorted(st["legend"].items())),
                st["line"], st["turn"], anim, fly)

    # ---- dynamic parts
    def draw(self, t, mode="top", extra_flyins=None):
        """RGBA frame at source time t. extra_flyins: list of (event, start, end) to draw now."""
        st = self.g.state(t)
        im = self.chrome(mode).copy()
        d = ImageDraw.Draw(im)
        if mode == "cam":
            self.scorebug(im, d, st, t)
        else:
            self.sidebar(im, d, st, t, mode)
        for e, a, b in (extra_flyins or []):
            self.flyin(im, t, e, a, b, mode)
        return im

    def team_block(self, im, d, st, t, team, mode):
        tm = self.g.teams[team]
        col = TEAM_COLOR[team]
        top = team == "A"
        hy = 19 if top else 887
        ny = 201 if top else 831
        ly = 226 if top else 856
        row_y = 262 if top else 754  # team row area: 64 px tall
        for i, pid in enumerate(tm["players"]):
            x = 1530 + i * 193
            p = self.g.players[pid]
            if mode != "faces":
                im.alpha_composite(self.legend_art(pid, 187, 173), (x, hy))
            d.text((x + 2, ny), p["display"].upper(), font=font("xbi", 24), fill=TEXT)
            lage = t - st["legend_t"][pid]
            lcol = tuple(int(MUTED[i] + (col[i] - MUTED[i]) * pulse(lage, 1.2)) for i in range(3)) if 0 <= lage < 1.2 else MUTED
            ltxt = st["legend"][pid].upper()
            lf = next((font("med", sz) for sz in (17, 16, 15, 14, 13, 12) if d.textlength(ltxt, font=font("med", sz)) <= 183), font("med", 12))
            d.text((x + 2, ly + (17 - lf.size) // 2), ellipsize(d, ltxt, lf, 183), font=lf, fill=lcol)
        # team row: name + pips left, score right
        age = t - st["score_t"][team]
        d.text((1532, row_y + 2), tm["name"].upper(), font=font("xbi", 22), fill=TEXT)
        score = st["score"][team]
        py = row_y + 38
        for i in range(POINTS_TO_WIN):
            cx = 1532 + i * 22 + 8
            won = i < score
            bump = 0.35 * pulse(age) if (won and i == score - 1) else 0.0
            r = 7 * (1 + bump)
            if won:
                d.ellipse([cx - r, py - r, cx + r, py + r], fill=col)
            else:
                d.ellipse([cx - r, py - r, cx + r, py + r], outline=col + (110,), width=2, fill=PLATE)
        sf = font("xb", 46)
        sz = 1 + 0.22 * pulse(age)
        txt = str(score)
        if sz > 1.001:
            tw = d.textlength(txt, font=sf)
            layer = Image.new("RGBA", (int(tw * 1.6) + 20, 80), (0, 0, 0, 0))
            ImageDraw.Draw(layer).text((layer.width // 2, 40), txt, font=sf, fill=TEXT, anchor="mm")
            layer = layer.resize((round(layer.width * sz), round(layer.height * sz)), Image.LANCZOS)
            im.alpha_composite(layer, (1864 - layer.width // 2, row_y + 32 - layer.height // 2))
        else:
            d.text((1864, row_y + 32), txt, font=sf, fill=TEXT, anchor="mm")
        # "+N" floater
        if 0 <= age < 1.3 and st["score_pts"][team]:
            u = age / 1.3
            fy = row_y + 32 - 44 * ease_out(u)
            alpha = int(255 * (1 - u * u))
            layer = Image.new("RGBA", (120, 60), (0, 0, 0, 0))
            ImageDraw.Draw(layer).text((60, 30), f"+{st['score_pts'][team]}", font=font("xbi", 30), fill=col + (alpha,), anchor="mm")
            im.alpha_composite(layer, (1800 - 60, int(fy) - 30 - 30))
        # edge flash on a score: a soft glow along the team's edge mask
        if 0 <= age < 0.7:
            k = pulse(age, 0.7)
            glow = Image.new("RGBA", (W, H), col + (0,))
            m = self.mask("m-edge-a.webp" if top else "m-edge-b.webp").filter(ImageFilter.GaussianBlur(6)).point(lambda v: int(v * 0.9 * k))
            glow.putalpha(m)
            im.alpha_composite(glow)

    def sidebar(self, im, d, st, t, mode):
        self.team_block(im, d, st, t, "A", mode)
        self.team_block(im, d, st, t, "B", mode)
        # battlefields panel
        d.text((1552, 356), "BATTLEFIELDS", font=font("med", 13), fill=MUTED)
        for i, b in enumerate(self.g.bfs):
            y = 380 + i * 42
            c = st["bf"][i]
            age = t - c["t"]
            col = TEAM_COLOR.get(c["team"]) if c["team"] else None
            k = pulse(age, 0.8)
            if col:
                d.rectangle([1552, y + 4, 1564, y + 16], fill=col)
                if k > 0:
                    d.rounded_rectangle([1546, y - 4, 1894, y + 26], radius=6, outline=col + (int(200 * k),), width=2)
            else:
                d.rectangle([1552, y + 4, 1564, y + 16], outline=(80, 92, 104), width=2)
            d.text((1576, y - 1), ellipsize(d, c["name"].upper(), font("med", 18), 250), font=font("med", 18), fill=TEXT if col else MUTED)
            tag = (self.g.teams[c["team"]]["short"] if c["team"] else "OPEN")
            d.text((1890, y + 1), tag, font=font("xbi", 14), fill=(col or (110, 122, 134)), anchor="ra")
        # last played panel
        lp = st["last_play"]
        d.text((1552, 536), "LAST PLAYED", font=font("med", 13), fill=MUTED)
        if lp:
            col = TEAM_COLOR[lp["team"]]
            d.text((1890, 536), self.g.players[lp["player"]]["display"].upper(), font=font("xbi", 14), fill=col, anchor="ra")
            age = t - lp["t"]
            hold = lp.get("hold", 3.4)
            # while the fly-in is in flight the slot waits; once it lands the thumb sits here
            if age >= hold or not lp.get("flyin"):
                th = self.card_thumb(lp["card"], 168)
                u = min(1.0, max(0.0, (age - hold) / 0.25)) if lp.get("flyin") else 1.0
                im.alpha_composite(th, (1550 + (168 - th.width) // 2, 552 + (168 - th.height) // 2 + int((1 - u) * 10)))
            f1 = font("xb", 17)
            lines = wrap(d, lp.get("name", ""), f1, 150, 3)
            for i, ln in enumerate(lines):
                d.text((1736, 556 + i * 21), ln, font=f1, fill=TEXT)
            rec = lp.get("_card")
            if rec:
                sub = rec["type"] + (" · " + " / ".join(rec["domains"]) if rec["domains"] else "")
                for i, ln in enumerate(wrap(d, sub, font("med", 13), 150, 2)):
                    d.text((1736, 560 + len(lines) * 21 + 4 + i * 17), ln, font=font("med", 13), fill=MUTED)
            if lp.get("note") is None and age < 6:
                pass
        else:
            d.text((1552, 600), "—", font=font("med", 18), fill=MUTED)
        # bottom band: event line for 8 s, then the footer
        age = t - st["line_t"]
        bx, by = 40, WIN["y"] + WIN["h"] + 36
        if st["line"] and age < 8:
            a = 255 if age < 7 else int(255 * (8 - age))
            col = TEAM_COLOR.get(st["line_team"]) if st["line_team"] else MUTED
            lay = Image.new("RGBA", (WIN["w"], 116), (0, 0, 0, 0))
            dl = ImageDraw.Draw(lay)
            dl.rectangle([bx, 22, bx + 10, 44], fill=col + (a,))
            dl.text((bx + 26, 18), ellipsize(dl, st["line"].upper(), font("xbi", 26), WIN["w"] - 120), font=font("xbi", 26), fill=TEXT + (a,))
            im.alpha_composite(lay, (0, WIN["y"] + WIN["h"]))
        else:
            d.text((bx, by - 10), self.g.cfg.get("footer", "TURN'EM SIDEWAYS × CLOUD9").upper(), font=font("med", 17), fill=MUTED)
        if st["turn"]:
            tm = self.g.teams[st["turn"]]
            d.text((WIN["w"] - 40, by - 10), f"TURN · {tm['name'].upper()}", font=font("xbi", 17), fill=TEAM_COLOR[st["turn"]], anchor="ra")

    def scorebug(self, im, d, st, t):
        """SS score bug, top centre: [name A][score A] bar [score B][name B]."""
        fA, fS = font("xbi", 28), font("xb", 40)
        nA, nB = self.g.teams["A"]["name"].upper(), self.g.teams["B"]["name"].upper()
        wA = max(280, int(d.textlength(nA, font=fA)) + 52)
        wB = max(280, int(d.textlength(nB, font=fA)) + 52)
        total = wA + 8 + 78 + 10 + 12 + 10 + 78 + 8 + wB
        x = (W - total) // 2
        y = 36
        boxes = {}
        boxes["nA"] = (x, y, x + wA, y + 64); x += wA + 8
        boxes["sA"] = (x, y, x + 78, y + 64); x += 78 + 10
        boxes["mid"] = (x, y, x + 12, y + 64); x += 12 + 10
        boxes["sB"] = (x, y, x + 78, y + 64); x += 78 + 8
        boxes["nB"] = (x, y, x + wB, y + 64)
        for k, b in boxes.items():
            if k == "mid":
                self.gradient_bar(im, b, GREEN, BLUE)
                continue
            d.rectangle(b, fill=PLATE + (240,) if k[0] == "n" else INK + (245,))
            col = GREEN if k.endswith("A") else BLUE
            d.rectangle([b[0], b[3] - 4, b[2], b[3]], fill=col)
        d.text((boxes["nA"][2] - 26, y + 32), nA, font=fA, fill=TEXT, anchor="rm")
        d.text((boxes["nB"][0] + 26, y + 32), nB, font=fA, fill=TEXT, anchor="lm")
        for team, k in (("A", "sA"), ("B", "sB")):
            b = boxes[k]
            age = t - st["score_t"][team]
            sz = 1 + 0.22 * pulse(age)
            txt = str(st["score"][team])
            cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
            if sz > 1.001:
                layer = Image.new("RGBA", (120, 80), (0, 0, 0, 0))
                ImageDraw.Draw(layer).text((60, 40), txt, font=fS, fill=TEXT, anchor="mm")
                layer = layer.resize((round(120 * sz), round(80 * sz)), Image.LANCZOS)
                im.alpha_composite(layer, (cx - layer.width // 2, cy - layer.height // 2))
            else:
                d.text((cx, cy), txt, font=fS, fill=TEXT, anchor="mm")
            if 0 <= age < 1.3 and st["score_pts"][team]:
                u = age / 1.3
                lay = Image.new("RGBA", (120, 60), (0, 0, 0, 0))
                ImageDraw.Draw(lay).text((60, 30), f"+{st['score_pts'][team]}", font=font("xbi", 28),
                                         fill=TEAM_COLOR[team] + (int(255 * (1 - u * u)),), anchor="mm")
                im.alpha_composite(lay, (cx - 60, int(cy + 40 + 36 * ease_out(u)) - 30))
        # the last-played line under the bug for 6 s after a play
        lp = st["last_play"]
        if lp and t - lp["t"] < 6.5:
            a = 255 if t - lp["t"] < 5.5 else int(255 * (6.5 - (t - lp["t"])))
            txt = f"{self.g.players[lp['player']]['display'].upper()} PLAYS  {lp.get('name', '').upper()}"
            f = font("med", 18)
            tw = int(d.textlength(txt, font=f))
            lay = Image.new("RGBA", (tw + 40, 34), (0, 0, 0, 0))
            dl = ImageDraw.Draw(lay)
            dl.rounded_rectangle([0, 0, tw + 39, 33], radius=6, fill=PLATE + (int(220 * a / 255),))
            dl.rectangle([0, 0, 6, 33], fill=TEAM_COLOR[lp["team"]] + (a,))
            dl.text((20, 17), txt, font=f, fill=TEXT + (a,), anchor="lm")
            im.alpha_composite(lay, ((W - lay.width) // 2, y + 64 + 10))

    def flyin(self, im, t, e, a, b, mode):
        """Spring in from the side, hold, then leave: sidebar modes shrink into the LAST PLAYED slot,
        cam mode eases back out. Rest: top/faces centre (1338, 540) 420 px tall; cam (320|1600, 538) 648 px."""
        if t < a or t > b:
            return
        side = e.get("side") or ("L" if e["team"] == "A" else "R")
        if mode == "cam":
            h = 648; rest = (320 if side == "L" else 1600, 538)
        else:
            h = 420; rest = (1338, 540)
        rec = e["_card"]
        if rec.get("rotated") or rec["w"] > rec["h"]:
            h = int(h * 0.78)  # landscape battlefields: keep the footprint similar
        card = self.card_img(e["card"], h)
        cw, ch = card.size
        age = t - a
        left = b - t
        x_off = -cw if side == "L" else W + cw
        x, y, scale = rest[0], rest[1], 1.0
        if age < 0.9:
            p = spring(age)
            x = x_off + (rest[0] - x_off) * p
        if mode == "cam":
            if left < 0.35:
                u = 1 - left / 0.35
                x = rest[0] + (x_off - rest[0]) * u * u
        else:
            if left < 0.45:
                u = ease_in_out(1 - left / 0.45)
                slot = (1550 + 84, 552 + 84)
                x = rest[0] + (slot[0] - rest[0]) * u
                y = rest[1] + (slot[1] - rest[1]) * u
                scale = 1 + (168 / h - 1) * u
        if scale != 1.0:
            card = card.resize((max(1, round(cw * scale)), max(1, round(ch * scale))), Image.BILINEAR)
            cw, ch = card.size
        im.alpha_composite(card, (int(x - cw / 2), int(y - ch / 2)))


def scale_for(mode):
    """Where the camera goes under this mode's overlay: (scale, x, y) of the full-frame camera."""
    if mode in ("top", "faces"):
        return WIN["w"] / W, WIN["x"], WIN["y"]
    return 1.0, 0, 0
