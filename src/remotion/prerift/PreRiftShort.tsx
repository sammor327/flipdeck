// Vertical Shorts cut from Blevins' Radiance Pre-Rift guide (1080x1920, 60 fps). The card is the hero:
// Blevins' cam came from a 640x360 recording, so it stays small (no name tag), and the full-res card art
// carries the frame. A "stage" of one or two cards follows what he is talking about: one card big and
// centred, or the legend beside the common when he explains how they work together. Captions are the
// shared single-line BlueGreen grammar (CaptionBlock). Props come from scripts/prerift/build_shorts.py.
//
// Shorts UI safe zones: nothing text-critical in the top ~140 px or the bottom ~360 px, and the right
// edge from about y 900 down carries the like/comment buttons.
import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Caption } from "@remotion/captions";
import { CaptionBlock } from "../shorts/CaptionBlock";
import { useBrandFonts } from "./fonts";

export type PRShortLayout = "corner" | "bubble";

export interface PRShortProps {
  /** staticFile()-relative 640x360 cam mezzanine: the first pass's frames for this short's segments */
  camSrc: string;
  durationSec: number;
  /** word tokens, ms on the short's clock */
  captions: Caption[];
  kicker: string;
  topic: string;
  /** title-card hook: escalates the upload title, never repeats it */
  hook: string;
  thumbCard: string;
  /** which cards are on stage from atMs on (the last one listed is the focus) */
  stage: { atMs: number; cards: string[] }[];
  layout: PRShortLayout;
  titleFrames?: number;
}

export const PRS_W = 1080;
export const PRS_H = 1920;

const FONT = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const GRAD = `linear-gradient(120deg, ${BLUE}, ${GREEN})`;
const RATIO = 1039 / 744;
const HERO_TOP = 340;
const HERO_W = 720;
const CY = HERO_TOP + (HERO_W * RATIO) / 2;
const PAIR_W = 476;
// the pair sits a little lower than the hero, centred between the header and the captions
const PAIR_CY = 880;
const CAPTION_Y = 1468;
// The cam's region of the 640x360 OBS frame (same crop as the long-form's PIP) and a square around his face.
const PIP = { x: 536, y: 264, w: 93, h: 52.3 };
const FACE = { x: 567, y: 268, w: 52, h: 52 };

type Pose = { cx: number; cy: number; w: number; rot: number; op: number };

const slots = (n: number): Pose[] =>
  n === 1
    ? [{ cx: 540, cy: CY, w: HERO_W, rot: 0, op: 1 }]
    : [
        { cx: 292, cy: PAIR_CY, w: PAIR_W, rot: -4, op: 1 },
        { cx: 788, cy: PAIR_CY, w: PAIR_W, rot: 4, op: 1 },
      ];
const offstage = (p: Pose, left: boolean): Pose => ({ cx: left ? -480 : 1560, cy: p.cy + 140, w: p.w, rot: left ? -24 : 24, op: 1 });
const mix = (a: Pose, b: Pose, t: number): Pose => ({
  cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, w: a.w + (b.w - a.w) * t,
  rot: a.rot + (b.rot - a.rot) * t, op: a.op + (b.op - a.op) * t,
});

const Card: React.FC<{ id: string; pose: Pose; glow: number; push: number; breath: number }> = ({ id, pose, glow, push, breath }) => {
  const h = pose.w * RATIO;
  return (
    <div style={{ position: "absolute", left: pose.cx - pose.w / 2, top: pose.cy - h / 2, width: pose.w, height: h, opacity: pose.op,
      transform: `rotate(${pose.rot}deg) scale(${push})` }}>
      {glow > 0.01 && <div style={{ position: "absolute", inset: -8, borderRadius: pose.w * 0.05, background: GREEN, filter: "blur(28px)", opacity: glow * (0.36 + 0.18 * breath) }} />}
      <Img src={staticFile(`deck-cards/${id}.webp`)} style={{ position: "absolute", inset: 0, width: pose.w, height: h, borderRadius: pose.w * 0.045,
        boxShadow: `0 26px 60px rgba(0,0,0,0.7), 0 0 0 ${4 * glow}px ${GREEN}` }} />
    </div>
  );
};

/** The cam: a window onto the mezzanine's frames, cropped to one region of the 640x360 picture. */
const Cam: React.FC<{ src: string; x: number; y: number; w: number; h: number; crop: typeof PIP; radius: number }> = ({ src, x, y, w, h, crop, radius }) => {
  const k = w / crop.w;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h }}>
      <div style={{ position: "absolute", inset: -4, borderRadius: radius + 4, background: GRAD }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: radius, overflow: "hidden", background: "#000", boxShadow: "0 16px 40px rgba(0,0,0,0.6)" }}>
        <OffthreadVideo src={staticFile(src)} muted
          style={{ position: "absolute", width: 640 * k, height: 360 * k, left: -crop.x * k, top: -crop.y * k, maxWidth: "none" }} />
      </div>
    </div>
  );
};

const Header: React.FC<{ kicker: string; topic: string; align: "left" | "center" }> = ({ kicker, topic, align }) => (
  <div style={{ position: "absolute", top: 156, left: 64, right: align === "left" ? 400 : 64, textAlign: align, fontFamily: FONT }}>
    <div style={{ fontWeight: 800, fontSize: 40, letterSpacing: 6, backgroundImage: GRAD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{kicker}</div>
    <div style={{ marginTop: 10, fontWeight: 800, fontSize: 40, lineHeight: 1.1, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.8)" }}>{topic}</div>
    <div style={{ marginTop: 16, height: 5, width: 120, borderRadius: 3, background: GRAD, marginLeft: align === "center" ? "auto" : 0, marginRight: align === "center" ? "auto" : 0 }} />
  </div>
);

/** One cluster of the TES arrows (the left edge of GenericBG2 at native scale), faded into the grain. */
const Arrows: React.FC<{ top: number; flip?: boolean }> = ({ top, flip }) => {
  const fadeV = "linear-gradient(180deg, transparent 0%, #000 22%, #000 72%, transparent 100%)";
  const fadeH = "linear-gradient(90deg, #000 35%, transparent 92%)";
  return (
    <div style={{ position: "absolute", top, left: flip ? 1080 - 760 : 0, width: 760, height: 1080, opacity: 0.6,
      transform: flip ? "scale(-1, -1)" : undefined, WebkitMaskImage: fadeV, maskImage: fadeV }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", WebkitMaskImage: fadeH, maskImage: fadeH }}>
        <Img src={staticFile("brand/bg/GenericBG2.png")} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, maxWidth: "none" }} />
      </div>
    </div>
  );
};

/** Dark grain plate with arrow clusters left (behind the cards) and right (lower), like the long-form's rail. */
const Plate: React.FC = () => (
  <>
    <Img src={staticFile("brand/bg/GenericBG3.png")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
    <Arrows top={330} />
    <Arrows top={760} flip />
  </>
);

/** Thumbnail beat: kicker, hook and the featured card, held for a few frames. */
const TitleCard: React.FC<{ kicker: string; hook: string; card: string }> = ({ kicker, hook, card }) => (
  <AbsoluteFill style={{ backgroundColor: "#0b0c0d", alignItems: "center", justifyContent: "center", padding: "0 80px" }}>
    <Plate />
    <div style={{ position: "relative", textAlign: "center", fontFamily: FONT }}>
      <div style={{ fontWeight: 800, fontSize: 46, letterSpacing: 6, backgroundImage: GRAD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", marginBottom: 30 }}>{kicker}</div>
      <div style={{ fontWeight: 800, fontSize: 112, lineHeight: 1.02, letterSpacing: -2, color: "#fff", whiteSpace: "pre-line", textShadow: "0 8px 30px rgba(0,0,0,0.85)" }}>{hook}</div>
      <Img src={staticFile(`deck-cards/${card}.webp`)} style={{ width: 470, marginTop: 60, borderRadius: 22, transform: "rotate(6deg)", boxShadow: "0 30px 70px rgba(0,0,0,0.8)" }} />
    </div>
  </AbsoluteFill>
);

export const PreRiftShort: React.FC<PRShortProps> = ({ camSrc, captions, kicker, topic, hook, thumbCard, stage, layout, titleFrames = 3 }) => {
  useBrandFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;
  if (frame < titleFrames) return <TitleCard kicker={kicker} hook={hook} card={thumbCard} />;

  // stage clock: stage 0 settles in right after the title card
  const starts = stage.map((s, i) => (i === 0 ? titleFrames : Math.round((s.atMs / 1000) * fps)));
  let si = 0;
  for (let i = 0; i < stage.length; i++) if (frame >= starts[i]) si = i;
  const p = spring({ frame: frame - starts[si], fps, config: { damping: 16, stiffness: 120, mass: 0.9 }, durationInFrames: 32 });
  const cur = stage[si].cards;
  const prev = si > 0 ? stage[si - 1].cards : [];
  const curSlots = slots(cur.length);
  const prevSlots = slots(Math.max(1, prev.length));
  const breath = 0.5 + 0.5 * Math.sin(frame / 38);
  const push = 1 + Math.min(0.03, ((frame - starts[si]) / fps) * 0.0012);
  // cards that are on stage now or were a moment ago, drawn in stage order
  const ids = [...prev.filter((c) => !cur.includes(c)), ...cur];
  const cards = ids.map((id) => {
    const ci = cur.indexOf(id), pi = prev.indexOf(id);
    const to = ci >= 0 ? curSlots[ci] : offstage(prevSlots[pi], prevSlots[pi].cx <= 540);
    const from = pi >= 0 ? prevSlots[pi]
      : si === 0 ? { ...to, cy: to.cy + 70, w: to.w * 0.92, op: 0 }
      : offstage(to, to.cx < 540);
    const glowTo = ci === cur.length - 1 ? 1 : 0;
    const glowFrom = pi >= 0 && pi === prev.length - 1 ? 1 : 0;
    return { id, pose: mix(from, to, p), glow: glowFrom + (glowTo - glowFrom) * p };
  });

  const corner = layout === "corner";
  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0c0d" }}>
      <Plate />
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 38% at 50% 44%, rgba(27,239,25,0.10), rgba(0,0,0,0) 70%), linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.45))" }} />

      <Header kicker={kicker} topic={topic} align={corner ? "left" : "center"} />
      {corner && <Cam src={camSrc} x={724} y={150} w={292} h={(292 * PIP.h) / PIP.w} crop={PIP} radius={16} />}

      {cards.map((c) => <Card key={c.id} id={c.id} pose={c.pose} glow={c.glow} push={push} breath={breath} />)}

      {!corner && <Cam src={camSrc} x={104} y={1196} w={200} h={200} crop={FACE} radius={100} />}

      <CaptionBlock captions={captions} tMs={tMs} centerY={CAPTION_Y} singleLine wordGapEm={0.15} />

      <Img src={staticFile("brand/tes-logo.png")} style={{ position: "absolute", bottom: 96, left: "50%", transform: "translateX(-50%)", width: 230, opacity: 0.85 }} />
    </AbsoluteFill>
  );
};
