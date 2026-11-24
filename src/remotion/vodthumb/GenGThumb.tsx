// Gen.G Riftbound Showdown Series (LA, 2026-11-21/22) match thumbnails, 1920x1080.
// Five looks behind one `layout` prop so the approved mock is already the real comp
// (same pattern as vodend/VodEndCard.tsx). The look comes from the event key art
// (`Downloads/LA Riftbound GenG 2026 (1).psd`): black, Gen.G gold, the LA skyline
// with gold light rays, the orange Riftbound / Showdown Series mark.
//   a = Key Art: skyline + rays behind, cards angled left/right, mark in the middle
//   b = Editorial: names stacked left, cards fanned right in a gold-ruled window
//   c = Split: two legend art windows, black VS spine with the rays
//   d = Poster: gold double frame, cards upright, gold name bars, mark on top
//   e = Broadcast: today's TES thumbnail geometry re-skinned on the key art
// Spoiler-free by construction: names, legends and the round only.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import "../fonts";

export const THUMB_W = 1920;
export const THUMB_H = 1080;

export type Side = { name: string; champ: string };
export type GenGThumbProps = {
  layout: "a" | "b" | "c" | "d" | "e";
  round: string;
  left: Side;
  right: Side;
};

export const GENG_THUMB_SAMPLE: GenGThumbProps = {
  layout: "a",
  round: "Grand Final",
  left: { name: "ASC Evansrhim", champ: "Kennen" },
  right: { name: "TM2", champ: "Riven" },
};

const FONT = "Akzidenz-Grotesk Next, Segoe UI, sans-serif";
const GOLD = "#cdaf72";
const GOLD_DIM = "#8a7547";
const ORANGE = "#e67523";
const INK = "#0a0a0a";

const cardSrc = (champ: string) => staticFile(`vodend/${champ}.jpg`);
const geng = (f: string) => staticFile(`vodthumb/geng/${f}`);

// Legend card: the printed card has rounded corners (white in the JPG), so clip them.
const Card: React.FC<{ champ: string; x: number; y: number; w: number; rot?: number; z?: number }> = ({ champ, x, y, w, rot = 0, z = 1 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      height: (w * 2000) / 1432,
      transform: `rotate(${rot}deg)`,
      borderRadius: w * 0.035,
      overflow: "hidden",
      boxShadow: "0 30px 60px rgba(0,0,0,0.65)",
      zIndex: z,
    }}
  >
    <Img src={cardSrc(champ)} style={{ width: "100%", height: "100%", display: "block" }} />
  </div>
);

// The art window of a legend card (upper part of the printed card), cover-cropped.
const Art: React.FC<{ champ: string; x: number; y: number; w: number; h: number; dx?: number }> = ({ champ, x, y, w, h, dx = 0 }) => {
  const s = h / 1050; // card px -> window px: the art band (y 120..1170 of 2000) fills the height
  const cw = 1432 * s;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden" }}>
      <Img src={cardSrc(champ)} style={{ position: "absolute", left: (w - cw) / 2 + dx, top: -120 * s, width: cw, height: 2000 * s }} />
    </div>
  );
};

const Text: React.FC<{
  children: React.ReactNode;
  x?: number;
  y: number;
  w?: number;
  size: number;
  color?: string;
  align?: "left" | "center" | "right";
  weight?: number;
  track?: number;
  italic?: boolean;
  shadow?: boolean;
}> = ({ children, x = 0, y, w = THUMB_W, size, color = "#fff", align = "left", weight = 800, track = 0, italic = false, shadow = false }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      textAlign: align,
      fontFamily: FONT,
      fontWeight: weight,
      fontStyle: italic ? "italic" : "normal",
      fontSize: size,
      lineHeight: 1,
      letterSpacing: track,
      color,
      textTransform: "uppercase",
      whiteSpace: "nowrap",
      textShadow: shadow ? "0 4px 18px rgba(0,0,0,0.85)" : undefined,
      zIndex: 10,
    }}
  >
    {children}
  </div>
);

// Gold bar with black type: the "2026 GEN.G" bar from the key art.
const GoldBar: React.FC<{ text: string; cx: number; y: number; w: number; h: number; size: number }> = ({ text, cx, y, w, h, size }) => (
  <div
    style={{
      position: "absolute",
      left: cx - w / 2,
      top: y,
      width: w,
      height: h,
      background: GOLD,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: FONT,
      fontWeight: 800,
      fontSize: size,
      letterSpacing: 4,
      color: INK,
      textTransform: "uppercase",
      zIndex: 8,
    }}
  >
    {text}
  </div>
);

const Mark: React.FC<{ cx: number; y: number; w: number }> = ({ cx, y, w }) => (
  <Img src={geng("logo_showdown.png")} style={{ position: "absolute", left: cx - w / 2, top: y, width: w, zIndex: 8 }} />
);

// Event lockup as on the TES broadcast header (Sam's screenshot 11-23): TES logo + green
// COVERAGE tag, the key art's gold "2026 GEN.G" bar, then the Riftbound Showdown Series mark.
// Proportions measured off that screenshot, as fractions of the mark width `w`.
const COVERAGE_GREEN = "#1bef19"; // TES brand green, same as vodend/VodEndCard.tsx
const EventStack: React.FC<{ cx: number; y: number; w: number }> = ({ cx, y, w }) => {
  const rowH = Math.round(w * 0.1);
  return (
    <div style={{ position: "absolute", left: cx - w / 2, top: y, width: w, display: "flex", flexDirection: "column", alignItems: "center", zIndex: 8 }}>
      <div style={{ height: rowH, display: "flex", alignItems: "center", gap: rowH * 0.25 }}>
        <Img src={geng("tes-logo-white.svg")} style={{ height: rowH }} />
        <div
          style={{
            height: rowH * 0.72,
            padding: `0 ${rowH * 0.22}px`,
            display: "flex",
            alignItems: "center",
            background: COVERAGE_GREEN,
            fontFamily: FONT,
            fontWeight: 800,
            fontSize: rowH * 0.46,
            letterSpacing: 2,
            color: INK,
          }}
        >
          COVERAGE
        </div>
      </div>
      <Img src={geng("bar_2026.png")} style={{ width: w * 0.76, marginTop: w * 0.07 }} />
      <Img src={geng("logo_showdown.png")} style={{ width: w, marginTop: w * 0.025 }} />
    </div>
  );
};

// RIFTBOUND League of Legends | Gen.G lockup from the key art footer.
const Lockup: React.FC<{ x: number; y: number; h: number }> = ({ x, y, h }) => (
  <div style={{ position: "absolute", left: x, top: y, height: h, display: "flex", alignItems: "center", gap: h * 0.35 }}>
    <Img src={geng("rfb_logo.png")} style={{ height: h }} />
    <div style={{ width: 2, height: h * 0.85, background: GOLD_DIM }} />
    <Img src={geng("geng_mark.png")} style={{ height: h * 0.9 }} />
  </div>
);

// Skyline + gold rays plate from the key art (transparent PNG, 1920 wide).
const Skyline: React.FC<{ y?: number; scale?: number; opacity?: number }> = ({ y = 0, scale = 1, opacity = 1 }) => (
  <Img
    src={geng("skyline.png")}
    style={{ position: "absolute", left: (THUMB_W - THUMB_W * scale) / 2, top: y, width: THUMB_W * scale, opacity }}
  />
);

// Key art frame: a gold double rule with chamfered corners (the poster's border, opened to 16:9).
const Frame: React.FC<{ inset?: number; gap?: number; cut?: number }> = ({ inset = 26, gap = 12, cut = 34 }) => {
  const path = (i: number, c: number) => {
    const l = i;
    const t = i;
    const r = THUMB_W - i;
    const b = THUMB_H - i;
    return `M${l + c},${t} H${r - c} L${r},${t + c} V${b - c} L${r - c},${b} H${l + c} L${l},${b - c} V${t + c} Z`;
  };
  return (
    <svg width={THUMB_W} height={THUMB_H} style={{ position: "absolute", inset: 0 }}>
      <path d={path(inset, cut)} fill="none" stroke={GOLD} strokeWidth={4} />
      <path d={path(inset + gap, cut - 5)} fill="none" stroke={GOLD_DIM} strokeWidth={2} />
    </svg>
  );
};

const Fade: React.FC<{ from: number; to: number; dir?: "down" | "up" }> = ({ from, to, dir = "down" }) => (
  <div
    style={{
      position: "absolute",
      left: 0,
      top: from,
      width: THUMB_W,
      height: to - from,
      background: dir === "down" ? `linear-gradient(180deg, rgba(10,10,10,0) 0%, ${INK} 100%)` : `linear-gradient(0deg, rgba(10,10,10,0) 0%, ${INK} 100%)`,
    }}
  />
);

// A — Key Art
const LayoutA: React.FC<GenGThumbProps> = ({ round, left, right }) => (
  <AbsoluteFill style={{ background: INK }}>
    <Skyline y={-40} />
    <Fade from={520} to={1080} />
    <Card champ={left.champ} x={150} y={150} w={470} rot={-7} />
    <Card champ={right.champ} x={THUMB_W - 150 - 470} y={150} w={470} rot={7} />
    <GoldBar text={round} cx={960} y={92} w={560} h={74} size={44} />
    <Text y={330} size={230} align="center" color="#fff" shadow>
      VS
    </Text>
    <Mark cx={960} y={800} w={430} />
    <Text x={60} y={880} w={700} size={58} align="center" shadow>
      {left.name}
    </Text>
    <Text x={60} y={948} w={700} size={30} align="center" color={GOLD} weight={500} track={4}>
      {left.champ}
    </Text>
    <Text x={THUMB_W - 760} y={880} w={700} size={58} align="center" shadow>
      {right.name}
    </Text>
    <Text x={THUMB_W - 760} y={948} w={700} size={30} align="center" color={GOLD} weight={500} track={4}>
      {right.champ}
    </Text>
    <Frame />
  </AbsoluteFill>
);

// B — Editorial
const LayoutB: React.FC<GenGThumbProps> = ({ round, left, right }) => {
  const win = { x: 1010, y: 70, w: 840, h: 940 };
  return (
    <AbsoluteFill style={{ background: INK }}>
      <div style={{ position: "absolute", left: win.x, top: win.y, width: win.w, height: win.h, overflow: "hidden", background: "#15120c" }}>
        <Img src={geng("skyline.png")} style={{ position: "absolute", left: -560, top: -120, width: 1960 }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 420, background: `linear-gradient(180deg, rgba(10,10,10,0), ${INK})` }} />
      </div>
      <div style={{ position: "absolute", left: win.x, top: win.y, width: win.w, height: win.h, border: `3px solid ${GOLD}` }} />
      <Card champ={left.champ} x={1060} y={200} w={430} rot={-9} />
      <Card champ={right.champ} x={1370} y={250} w={430} rot={6} z={2} />
      <GoldBar text={round} cx={70 + 230} y={90} w={460} h={66} size={38} />
      <Text x={70} y={250} w={920} size={left.name.length > 11 ? 100 : 128}>
        {left.name}
      </Text>
      <Text x={74} y={390} w={900} size={38} color={GOLD} weight={500} track={6}>
        {left.champ}
      </Text>
      <Text x={70} y={470} w={900} size={80} color={GOLD} italic>
        VS
      </Text>
      <Text x={70} y={580} w={920} size={right.name.length > 11 ? 100 : 128}>
        {right.name}
      </Text>
      <Text x={74} y={720} w={900} size={38} color={GOLD} weight={500} track={6}>
        {right.champ}
      </Text>
      <Mark cx={70 + 230} y={830} w={460} />
    </AbsoluteFill>
  );
};

// C — Split
const LayoutC: React.FC<GenGThumbProps> = ({ round, left, right }) => {
  const spine = 300;
  const half = (THUMB_W - spine) / 2;
  return (
    <AbsoluteFill style={{ background: INK }}>
      <Art champ={left.champ} x={0} y={0} w={half} h={THUMB_H} />
      <Art champ={right.champ} x={half + spine} y={0} w={half} h={THUMB_H} dx={-120} />
      <Fade from={560} to={1080} />
      <Fade from={0} to={420} dir="up" />
      <div style={{ position: "absolute", left: half, top: 0, width: spine, height: THUMB_H, background: INK, overflow: "hidden" }}>
        <Img src={geng("skyline.png")} style={{ position: "absolute", left: -810, top: -30, width: 1920 }} />
        <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 560, background: `linear-gradient(180deg, rgba(10,10,10,0), ${INK} 70%)` }} />
      </div>
      <div style={{ position: "absolute", left: half - 3, top: 0, width: 3, height: THUMB_H, background: GOLD }} />
      <div style={{ position: "absolute", left: half + spine, top: 0, width: 3, height: THUMB_H, background: GOLD }} />
      <Text x={half} y={590} w={spine} size={150} align="center" shadow>
        VS
      </Text>
      <Mark cx={960} y={40} w={520} />
      <GoldBar text={round} cx={960} y={300} w={520} h={66} size={40} />
      <Text x={60} y={850} w={half - 100} size={84} shadow>
        {left.name}
      </Text>
      <Text x={64} y={950} w={half - 100} size={36} color={GOLD} weight={500} track={6}>
        {left.champ}
      </Text>
      <Text x={half + spine + 40} y={850} w={half - 100} size={84} align="right" shadow>
        {right.name}
      </Text>
      <Text x={half + spine + 40} y={950} w={half - 100} size={36} align="right" color={GOLD} weight={500} track={6}>
        {right.champ}
      </Text>
    </AbsoluteFill>
  );
};

// D — Poster
const LayoutD: React.FC<GenGThumbProps> = ({ round, left, right }) => (
  <AbsoluteFill style={{ background: INK }}>
    <Skyline y={-260} opacity={0.55} />
    <Fade from={200} to={760} />
    <div style={{ position: "absolute", left: 0, top: 759, width: THUMB_W, height: THUMB_H - 759, background: INK }} />
    <Frame inset={30} gap={14} cut={40} />
    <EventStack cx={960} y={60} w={440} />
    <GoldBar text={round} cx={960} y={398} w={400} h={58} size={34} />
    <Card champ={left.champ} x={190} y={160} w={480} />
    <Card champ={right.champ} x={THUMB_W - 190 - 480} y={160} w={480} />
    <Text y={520} size={170} align="center" color={GOLD}>
      VS
    </Text>
    <GoldBar text={left.name} cx={430} y={870} w={560} h={86} size={left.name.length > 12 ? 40 : 52} />
    <GoldBar text={right.name} cx={THUMB_W - 430} y={870} w={560} h={86} size={right.name.length > 12 ? 40 : 52} />
    <Lockup x={830} y={1000} h={40} />
  </AbsoluteFill>
);

// E — Broadcast re-skin: same geometry as the current TES VOD thumbnails
// (cards angled out, big VS, names on the card tops, round + event line at the foot).
const LayoutE: React.FC<GenGThumbProps> = ({ round, left, right }) => (
  <AbsoluteFill style={{ background: INK }}>
    <Img src={geng("keyart_top.jpg")} style={{ position: "absolute", inset: 0, width: THUMB_W, height: THUMB_H, opacity: 0.9 }} />
    <Fade from={560} to={1080} />
    <Card champ={left.champ} x={120} y={70} w={560} rot={-10} />
    <Card champ={right.champ} x={1180} y={70} w={560} rot={5} />
    <Text y={330} size={260} align="center" shadow>
      VS
    </Text>
    <Text x={420} y={570} w={720} size={62} align="right" shadow>
      {left.name}
    </Text>
    <Text x={1040} y={260} w={640} size={56} align="left" shadow>
      {right.name}
    </Text>
    <Text y={870} size={120} align="center" shadow>
      {round}
    </Text>
    <Mark cx={960} y={985} w={200} />
  </AbsoluteFill>
);

export const GenGThumb: React.FC<GenGThumbProps> = (props) => {
  switch (props.layout) {
    case "b":
      return <LayoutB {...props} />;
    case "c":
      return <LayoutC {...props} />;
    case "d":
      return <LayoutD {...props} />;
    case "e":
      return <LayoutE {...props} />;
    default:
      return <LayoutA {...props} />;
  }
};
