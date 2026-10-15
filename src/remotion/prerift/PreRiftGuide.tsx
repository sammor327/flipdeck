// Blevins' Radiance Pre-Rift guide, rebuilt at 1920x1080 (Sam picked the legend rail on the TES arrow
// plate, arrows left, 2026-10-15). Everything runs on the filler-cut edit's clock: the cam is cropped out of
// that cut (first_pass.mp4), the audio is its -14 LUFS mix, and the slides, cards and highlights come from
// timeline.generated.ts (build_timeline.py: the recording's own slide changes + who Blevins is naming).
//
// Motion follows the Sideways Studio card row: cards rise ~60 px and scale up from 0.92 as they fade in;
// the card being talked about grows, lifts and glows green while the others dim and blur.
import React from "react";
import { AbsoluteFill, Audio, Easing, Img, interpolate, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import { useBrandFonts } from "./fonts";
import { INTRO_END, PR_LEGENDS, PR_SLIDES, RIVEN_NOTE, type PRSlide } from "./timeline.generated";

export const PR_W = 1920;
export const PR_H = 1080;

const FONT = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const GRAD = `linear-gradient(90deg, ${BLUE}, ${GREEN})`;
const RATIO = 1039 / 744;
const IN = 27; // SS card row: 450 ms at 60 fps
const OUT = 12;
const DOCK = 36;
const STAGGER = 7;

// Rail geometry (left 600 px) and the right-hand card area.
const RAIL_W = 600;
const SLOT = { x: 70, y: 100, h: 560 };
const BIG = { x: 690, y: 170, h: 740 };
const CAM = { x: 70, y: 806, w: 380 };
const CAM_H = (CAM.w * 9) / 16;
// Crops of the 640x360 OBS frame. PIP: tight 16:9 on the face, clear of the old overlay's baked arrow
// (bottom-right) and its green border. Intro: the full-frame cam of the first 28 s.
const PIP = { x: 536, y: 264, w: 93 };
const INTRO_CROP = { x: 72, y: 0, w: 496 };
const INTRO_WIN = { x: 100, y: 225, w: 1120 };

const ease = Easing.out(Easing.cubic);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ramp = (f: number, a: number, len: number) => interpolate(f, [a, a + len], [0, 1], { ...clamp, easing: ease });
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const card = (id: string) => staticFile(`deck-cards/${id}.webp`);

const slideAt = (f: number) => PR_SLIDES.find((s) => f >= s.start && f < s.end) ?? PR_SLIDES[PR_SLIDES.length - 1];

/** The cam: a window onto the cut's own frames, cropped to one region of the 640x360 picture. */
const Cam: React.FC<{ x: number; y: number; w: number; h: number; crop: { x: number; y: number; w: number }; radius?: number }> = ({ x, y, w, h, crop, radius = 16 }) => {
  const k = w / crop.w;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h }}>
      <div style={{ position: "absolute", inset: -4, borderRadius: radius + 4, background: GRAD }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", background: "#000", boxShadow: "0 16px 40px rgba(0,0,0,0.55)" }}>
        <OffthreadVideo src={staticFile("prerift/first_pass.mp4")} muted
          style={{ position: "absolute", width: 640 * k, height: 360 * k, left: -crop.x * k, top: -crop.y * k, maxWidth: "none" }} />
      </div>
    </div>
  );
};

/** One card. t: in/out clock, f: highlight, d: set back behind the highlight. */
const Card: React.FC<{ id: string; h: number; t: number; f: number; d: number; breath: number; style?: React.CSSProperties }> = ({ id, h, t, f, d, breath, style }) => {
  const w = h / RATIO;
  const s = (0.92 + 0.08 * t) * (1 + 0.12 * f - 0.12 * d);
  return (
    <div style={{ position: "relative", width: w, height: h, flex: "none", opacity: t, zIndex: f > 0.5 ? 10 : 1,
      transform: `translateY(${(1 - t) * 60 - 22 * f}px) scale(${s})`,
      filter: d > 0.01 ? `brightness(${1 - 0.38 * d}) blur(${5 * d}px)` : undefined, ...style }}>
      {f > 0.01 && <div style={{ position: "absolute", inset: -6, borderRadius: w * 0.05, background: GREEN, filter: "blur(22px)", opacity: f * (0.4 + 0.2 * breath) }} />}
      <Img src={card(id)} style={{ position: "absolute", inset: 0, width: w, height: h, borderRadius: w * 0.045,
        boxShadow: `0 18px 44px rgba(0,0,0,0.6), 0 0 0 ${4 * f}px ${GREEN}` }} />
    </div>
  );
};

/** Highlight state of every card on a slide at frame fr: [focus, dim] per card. */
function focusState(s: PRSlide, fr: number): Array<[number, number]> {
  const n = s.cards.length;
  if (n === 1) return [[1, 0]];
  const state = (e: number) => s.cards.map((_, i) => [e === i ? 1 : 0, e !== -1 && e !== i ? 1 : 0] as [number, number]);
  const evs = s.focus.filter((e) => e.frame <= fr);
  if (!evs.length) return state(-1);
  const cur = evs[evs.length - 1];
  const prev = evs.length > 1 ? evs[evs.length - 2].idx : -1;
  const p = ramp(fr, cur.frame, IN);
  const a = state(prev), b = state(cur.idx);
  return a.map(([f0, d0], i) => [lerp(f0, b[i][0], p), lerp(d0, b[i][1], p)]);
}

const roleLabel = (s: PRSlide, focusIdx: number) => {
  if (s.role === "wild") return s.cards.length > 1 ? "WILD CARDS" : "WILD CARD";
  const base = s.role === "commons12" ? 1 : 3;
  return focusIdx >= 0 ? `COMMON ${base + focusIdx} OF 4` : `COMMONS ${base}-${base + 1} OF 4`;
};

const Chip: React.FC<{ top: string; main: string; o: number }> = ({ top, main, o }) => (
  <div style={{ position: "absolute", right: 60, top: 56, fontFamily: FONT, color: "#fff", textAlign: "right", opacity: o }}>
    <div style={{ fontWeight: 500, fontSize: 24, letterSpacing: 4, opacity: 0.8 }}>{top}</div>
    <div style={{ fontWeight: 800, fontSize: 46, lineHeight: 1.1 }}>{main}</div>
    <div style={{ height: 6, width: 160, marginTop: 12, background: GRAD, borderRadius: 3, marginLeft: "auto" }} />
  </div>
);

/** The cards of one slide, centred in the right-hand area. */
const CardRow: React.FC<{ s: PRSlide; fr: number; delay: number; breath: number }> = ({ s, fr, delay, breath }) => {
  const st = focusState(s, fr);
  const h = s.cards.length > 1 ? 640 : 700;
  const out = interpolate(fr, [s.end - OUT, s.end], [1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: RAIL_W, right: 0, top: 0, bottom: 0, display: "flex", justifyContent: "center", alignItems: "center", paddingTop: 150 }}>
      <div style={{ display: "flex", gap: 56, alignItems: "center" }}>
        {s.cards.map((id, i) => (
          <Card key={id + i} id={id} h={h} breath={breath} f={st[i][0]} d={st[i][1]}
            t={Math.min(ramp(fr, s.start + delay + i * STAGGER, IN), out)} />
        ))}
      </div>
    </div>
  );
};

export interface PreRiftGuideProps {
  /** Play the mix in Studio. Renders leave it off: six tabs each holding the 400 MB WAV open use up
   *  Chrome's six connections to the bundle server and a tab's font request then never completes
   *  (2026-10-15: every chunk died ~3 min in, at the font delayRender timeout). render.ts lays the
   *  audio on with ffmpeg instead. */
  audio?: boolean;
}

export const PreRiftGuide: React.FC<PreRiftGuideProps> = ({ audio = false }) => {
  useBrandFonts();
  const fr = useCurrentFrame();
  const breath = 0.5 + 0.5 * Math.sin((fr / (2.4 * 60)) * Math.PI * 2);
  const s = slideAt(fr);
  const legendSlides = PR_SLIDES.filter((x) => x.kind === "legend");
  const endSlide = PR_SLIDES[PR_SLIDES.length - 1];
  const firstLegend = legendSlides[0].start;

  // intro -> rail: the big cam shrinks into the rail's cam slot over the last half second of the intro,
  // while the full-frame cam is still on screen (after INTRO_END the recording is on its slides)
  const shrink = interpolate(fr, [INTRO_END - 30, INTRO_END], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const railOn = interpolate(fr, [INTRO_END - 30, INTRO_END], [0, 1], clamp);
  const inIntro = fr < INTRO_END;

  // which section (legend) we are in, and where its card is: big on the reveal, docking, or in the rail
  const secIdx = legendSlides.filter((x) => x.start <= fr && fr < endSlide.start).length - 1;
  const sec = secIdx >= 0 ? legendSlides[secIdx] : null;
  const secEnd = sec ? (legendSlides[secIdx + 1]?.start ?? endSlide.start) : 0;
  const firstCards = sec ? PR_SLIDES.find((x) => x.kind === "cards" && x.legend === sec.legend) : undefined;
  const dockAt = firstCards?.start ?? secEnd;

  let legendCard: React.ReactNode = null;
  let railName = 0;
  if (sec) {
    const L = PR_LEGENDS[sec.legend];
    const tIn = ramp(fr, sec.start, IN);
    const tOut = interpolate(fr, [secEnd - 15, secEnd], [1, 0], clamp);
    const dock = interpolate(fr, [dockAt, dockAt + DOCK], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
    const x = lerp(BIG.x, SLOT.x, dock), y = lerp(BIG.y, SLOT.y, dock), h = lerp(BIG.h, SLOT.h, dock);
    railName = Math.min(ramp(fr, dockAt + DOCK - 6, 18), tOut);
    legendCard = (
      <div style={{ position: "absolute", left: x, top: y, zIndex: 20 }}>
        <Card id={L.card} h={h} t={Math.min(tIn, tOut)} f={0} d={0} breath={breath} />
      </div>
    );
  }

  const L = sec ? PR_LEGENDS[sec.legend] : null;
  const revealText = s.kind === "legend" ? Math.min(ramp(fr, s.start + 10, IN), interpolate(fr, [s.end - OUT, s.end], [1, 0], clamp)) : 0;
  const overview = PR_SLIDES[0];
  const ovOut = interpolate(fr, [firstLegend - OUT, firstLegend], [1, 0], clamp);
  const endIn = ramp(fr, endSlide.start, IN);

  const curFocus = s.kind === "cards" ? (() => { const evs = s.focus.filter((e) => e.frame <= fr); return evs.length ? evs[evs.length - 1].idx : -1; })() : -1;
  const chipO = s.kind === "cards" ? Math.min(ramp(fr, s.start, IN), interpolate(fr, [s.end - OUT, s.end], [1, 0], clamp)) : 0;
  const isFirstCards = s.kind === "cards" && firstCards && s.start === firstCards.start;

  const camW = lerp(INTRO_WIN.w, CAM.w, shrink);
  const camX = lerp(INTRO_WIN.x, CAM.x, shrink), camY = lerp(INTRO_WIN.y, CAM.y, shrink);

  return (
    <AbsoluteFill style={{ background: "#0d0d0d" }}>
      {audio && <Audio src={staticFile("prerift/cut_audio_norm.wav")} />}
      <Img src={staticFile("prerift-mock/review-plate.jpg")} style={{ width: PR_W, height: PR_H, opacity: 0.9 }} />

      {/* the rail */}
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: RAIL_W, opacity: railOn,
        background: "linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.2))", borderRight: `2px solid ${GREEN}44` }} />
      <div style={{ position: "absolute", left: 70, top: 56, fontFamily: FONT, color: GREEN, fontWeight: 500, fontSize: 24, letterSpacing: 5, opacity: railOn }}>
        {fr >= endSlide.start ? "THANKS FOR WATCHING" : sec ? `SEEDED LEGEND ${sec.legend + 1} OF 9` : "LIMITED GUIDE"}
      </div>
      {/* overview rail: the guide's title until the first legend */}
      {fr < firstLegend && (
        <div style={{ position: "absolute", left: 70, top: 110, width: 470, fontFamily: FONT, color: "#fff", opacity: Math.min(railOn, ovOut) }}>
          <div style={{ fontWeight: 800, fontSize: 84, lineHeight: 0.98 }}>RADIANCE PRE-RIFT</div>
          <div style={{ height: 8, width: 220, marginTop: 22, background: GRAD, borderRadius: 4 }} />
          <div style={{ fontWeight: 400, fontSize: 34, marginTop: 22, opacity: 0.9 }}>Commons to look out for</div>
          <Img src={staticFile("brand/tes-logo.png")} style={{ height: 120, marginTop: 70 }} />
        </div>
      )}
      {sec && L && (
        <div style={{ position: "absolute", left: 70, top: 684, width: 470, fontFamily: FONT, color: "#fff", opacity: railName }}>
          <div style={{ fontWeight: 800, fontSize: 48, lineHeight: 1 }}>{L.champion}</div>
          <div style={{ fontWeight: 400, fontSize: 28, opacity: 0.8, marginTop: 6 }}>{L.title}</div>
        </div>
      )}
      {fr >= endSlide.start && (
        <div style={{ position: "absolute", left: 70, top: 130, width: 470, opacity: endIn }}>
          <Img src={staticFile("brand/tes-logo.png")} style={{ width: 400 }} />
        </div>
      )}

      {/* overview: the nine seeded legends */}
      {!inIntro && fr < firstLegend && (
        <div style={{ position: "absolute", left: RAIL_W, right: 0, top: 0, bottom: 0, fontFamily: FONT, color: "#fff" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", opacity: Math.min(ramp(fr, INTRO_END, IN), ovOut) }}>
            <div style={{ fontWeight: 500, fontSize: 28, letterSpacing: 6, color: GREEN }}>9 SEEDED LEGENDS</div>
            <div style={{ fontWeight: 800, fontSize: 56, marginTop: 6 }}>4 commons + a wild card for each</div>
          </div>
          {[PR_LEGENDS.slice(0, 5), PR_LEGENDS.slice(5)].map((row, r) => (
            <div key={r} style={{ position: "absolute", left: 0, right: 0, top: 260 + r * 360, display: "flex", justifyContent: "center", gap: 28 }}>
              {row.map((l, i) => (
                <Card key={l.card} id={l.card} h={330} f={0} d={0} breath={breath}
                  t={Math.min(ramp(fr, INTRO_END + 20 + (r * 5 + i) * STAGGER, IN), ovOut)} />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* legend reveal text beside the big card */}
      {s.kind === "legend" && L && (
        <div style={{ position: "absolute", left: 1250, right: 40, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center",
          alignItems: "center", textAlign: "center", fontFamily: FONT, color: "#fff", opacity: revealText }}>
          <div style={{ fontWeight: 500, fontSize: 30, letterSpacing: 6, color: GREEN }}>NEXT UP</div>
          <div style={{ fontWeight: 800, fontSize: L.champion.length > 8 ? 92 : 112, lineHeight: 1.05 }}>{L.champion}</div>
          <div style={{ fontWeight: 400, fontSize: 40, opacity: 0.85 }}>{L.title}</div>
          <div style={{ height: 8, width: 240, margin: "28px auto 0", background: GRAD, borderRadius: 4 }} />
          <div style={{ fontWeight: 500, fontSize: 26, letterSpacing: 4, marginTop: 28, opacity: 0.7 }}>4 COMMONS + A WILD CARD</div>
          {fr >= RIVEN_NOTE.start && fr < RIVEN_NOTE.end && sec?.legend === 8 && (
            <div style={{ marginTop: 40, padding: "12px 26px", borderRadius: 30, background: "rgba(0,0,0,0.6)", border: `2px solid ${GREEN}`, fontSize: 26, fontWeight: 500,
              opacity: Math.min(ramp(fr, RIVEN_NOTE.start, IN), interpolate(fr, [RIVEN_NOTE.end - OUT, RIVEN_NOTE.end], [1, 0], clamp)) }}>
              Update: The Exile's English art is out now
            </div>
          )}
        </div>
      )}

      {s.kind === "cards" && <CardRow s={s} fr={fr} delay={isFirstCards ? 24 : 0} breath={breath} />}
      {s.kind === "cards" && <Chip o={chipO} top={roleLabel(s, curFocus)} main={s.role === "wild" ? (s.cards.length > 1 ? "The wild cards" : "The wild card") : "Commons to look out for"} />}
      {legendCard}

      {/* end card */}
      {fr >= endSlide.start && (
        <div style={{ position: "absolute", left: RAIL_W, right: 0, top: 0, bottom: 0, display: "flex", flexDirection: "column", justifyContent: "center",
          alignItems: "center", textAlign: "center", fontFamily: FONT, color: "#fff", opacity: endIn, transform: `translateY(${(1 - endIn) * 40}px)` }}>
          <div style={{ fontWeight: 500, fontSize: 32, letterSpacing: 6, color: GREEN }}>YOUR TURN</div>
          <div style={{ fontWeight: 800, fontSize: 104, lineHeight: 1.05, marginTop: 10 }}>How did you do in<br />your Pre-Rift?</div>
          <div style={{ height: 8, width: 260, margin: "34px auto 0", background: GRAD, borderRadius: 4 }} />
          <div style={{ fontWeight: 400, fontSize: 40, marginTop: 30, opacity: 0.9 }}>Tell us in the comments</div>
        </div>
      )}

      {/* intro title, beside the big cam */}
      {fr < INTRO_END && (
        <div style={{ position: "absolute", left: 1290, top: 300, width: 560, fontFamily: FONT, color: "#fff", opacity: 1 - shrink,
          transform: `translateX(${shrink * 60}px)` }}>
          <div style={{ fontWeight: 500, fontSize: 30, letterSpacing: 6, opacity: 0.85 }}>LIMITED GUIDE</div>
          <div style={{ fontWeight: 800, fontSize: 100, lineHeight: 0.98, marginTop: 10 }}>RADIANCE PRE-RIFT</div>
          <div style={{ height: 8, width: 240, marginTop: 22, background: GRAD, borderRadius: 4 }} />
          <div style={{ fontWeight: 400, fontSize: 40, marginTop: 22, opacity: 0.9 }}>Commons to look out for, for all 9 seeded legends</div>
          <Img src={staticFile("brand/tes-logo.png")} style={{ height: 120, marginTop: 60 }} />
        </div>
      )}

      {/* the cam: full frame during the intro, the tight PIP crop after */}
      {inIntro ? (
        <Cam x={camX} y={camY} w={camW} h={(camW * 9) / 16} crop={INTRO_CROP} radius={lerp(22, 16, shrink)} />
      ) : (
        <Cam x={CAM.x} y={CAM.y} w={CAM.w} h={CAM_H} crop={PIP} />
      )}
    </AbsoluteFill>
  );
};
