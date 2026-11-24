// 30 s end card for tournament VOD slices (first used on the Gen.G Showdown Series, 2026-11-23).
// Three looks behind one `layout` prop so the approved mock is already the real comp:
//   a = Studio: TES grain + arrow plate, title left, two slots stacked right
//   b = Broadcast: the show's own "See y'all soon" screen, two slots along the bottom (house pick)
//   c = Matchup: this match's two legend cards on the left, two slots stacked right
// The empty frames mark where YouTube's end screen elements go (a video element and the
// event playlist; a and c also mark a subscribe circle). Square geometry only.
//
// 2026-11-24 fix: the first render (Gen.G VODs, layout b) drew 400 px slots, but YouTube's
// smallest element is ~618 px wide, so the elements could not sit in the frames. Every slot is
// now 640x360 and every layout keeps its slots inside YT_END. The Gen.G VODs keep the old card.
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import "../fonts";

export const END_W = 1920;
export const END_H = 1080;
export const END_FPS = 30;
export const END_SECONDS = 30;

// YouTube end screen limits on a 1920x1080 frame, measured in Studio's end screen editor
// on 2026-11-24 (479x269 preview, scaled up):
// - video and playlist elements are 16:9 and cannot shrink below ~618x348 (32.2% of width);
// - elements must stay inside x 46..1874 and y 141..915 (the bottom 15% is the control bar);
// - Studio refuses to save two elements that are too close: a ~4 px gap failed, ~44 px saved.
// The subscribe circle's minimum size was not measured.
export const YT_END = { minW: 618, minH: 348, left: 46, right: 1874, top: 141, bottom: 915, gap: 48 } as const;

// Slots are a little larger than the minimum element, so an element at its smallest size
// drops inside the frame with ~11 px of border showing, and a hand-dragged element has room.
export const SLOT_W = 640;
export const SLOT_H = 360;

export type VodEndCardProps = {
  layout: "a" | "b" | "c";
  event: string;
  round: string;
  left: { name: string; champ: string };
  right: { name: string; champ: string };
  // Draws YouTube's element zone and a minimum-size element in each slot. For checking only.
  guides?: boolean;
};

const FONT = "Akzidenz-Grotesk Next, Segoe UI, sans-serif";
const BLUE = "#11b6fb";
const GREEN = "#1bef19";

// Slot positions that fit YT_END: two stacked at the right edge, or two side by side on the bottom.
const STACK_X = YT_END.right - SLOT_W; // 1234
const STACK_Y1 = 144;
const STACK_Y2 = STACK_Y1 + SLOT_H + YT_END.gap; // 552, ends at 912
const ROW_Y = YT_END.bottom - SLOT_H; // 555
const ROW_X2 = YT_END.right - SLOT_W; // 1234
const ROW_X1 = ROW_X2 - YT_END.gap - SLOT_W; // 546

const Slot: React.FC<{ x: number; y: number; label?: string; labelBelow?: boolean; guides?: boolean }> = ({ x, y, label, labelBelow, guides }) => (
  <div style={{ position: "absolute", left: x, top: y, width: SLOT_W, height: SLOT_H }}>
    <div style={{ position: "absolute", inset: 0, border: "2px solid rgba(255,255,255,0.35)", background: "rgba(0,0,0,0.35)" }} />
    {guides ? (
      <div
        style={{
          position: "absolute",
          left: (SLOT_W - YT_END.minW) / 2,
          top: (SLOT_H - YT_END.minH) / 2,
          width: YT_END.minW,
          height: YT_END.minH,
          background: "rgba(30,144,255,0.55)",
        }}
      />
    ) : null}
    {label ? (
      <div
        style={{
          position: "absolute",
          left: 0,
          top: labelBelow ? SLOT_H + 16 : -40,
          fontFamily: FONT,
          fontWeight: 800,
          fontSize: 24,
          letterSpacing: 2,
          color: "#fff",
        }}
      >
        {label}
      </div>
    ) : null}
  </div>
);

const Guides: React.FC<{ on?: boolean }> = ({ on }) =>
  on ? (
    <div
      style={{
        position: "absolute",
        left: YT_END.left,
        top: YT_END.top,
        width: YT_END.right - YT_END.left,
        height: YT_END.bottom - YT_END.top,
        border: "3px dashed rgba(255,60,60,0.9)",
      }}
    />
  ) : null;

const Sub: React.FC<{ x: number; y: number; d: number }> = ({ x, y, d }) => (
  <div style={{ position: "absolute", left: x, top: y, width: d, height: d, borderRadius: d / 2, border: "2px solid rgba(255,255,255,0.35)", background: "rgba(0,0,0,0.35)" }} />
);

const useIn = (delay = 0) => {
  const f = useCurrentFrame();
  return interpolate(f, [delay, delay + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
};

const Grain: React.FC<{ src: string; scale?: number }> = ({ src, scale = 1 }) => (
  <Img
    src={staticFile(src)}
    style={{
      position: "absolute",
      inset: 0,
      width: END_W,
      height: END_H,
      objectFit: "cover",
      transform: scale === 1 ? undefined : `scale(${scale})`,
      transformOrigin: "100% 100%",
    }}
  />
);

const Title: React.FC<{ lines: string[]; size: number; x: number; y: number }> = ({ lines, size, x, y }) => {
  const o = useIn(4);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: o, transform: `translateY(${(1 - o) * 16}px)` }}>
      {lines.map((l, i) => (
        <div key={i} style={{ fontFamily: FONT, fontWeight: 800, fontStyle: "italic", fontSize: size, lineHeight: 0.95, color: "#fff", textTransform: "uppercase" }}>
          {l}
        </div>
      ))}
    </div>
  );
};

const Kicker: React.FC<{ text: string; x: number; y: number }> = ({ text, x, y }) => (
  <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 16 }}>
    <Img src={staticFile("brand/tes-logo.png")} style={{ height: 54 }} />
    <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 26, letterSpacing: 2, color: "#0b0b0b", background: GREEN, padding: "6px 12px" }}>COVERAGE</div>
    <div style={{ fontFamily: FONT, fontWeight: 500, fontStyle: "italic", fontSize: 34, color: "#fff" }}>{text}</div>
  </div>
);

const LayoutA: React.FC<VodEndCardProps> = ({ guides }) => (
  <AbsoluteFill style={{ background: "#0b0b0b" }}>
    <Grain src="brand/bg/GenericBG2.png" />
    <Kicker text="RIFTBOUND" x={120} y={250} />
    <Title lines={["More from the", "Gen.G Showdown", "Series"]} size={76} x={120} y={350} />
    <div style={{ position: "absolute", left: 124, top: 600, width: 560, height: 6, background: `linear-gradient(90deg, ${BLUE}, ${GREEN})` }} />
    <Sub x={124} y={680} d={220} />
    <Slot x={STACK_X} y={STACK_Y1} label="WATCH NEXT" guides={guides} />
    <Slot x={STACK_X} y={STACK_Y2} label="EVERY MATCH" guides={guides} />
    <Guides on={guides} />
  </AbsoluteFill>
);

// The stream's screen has its title baked in, ending at y=582. A minimum element (348 tall)
// must end by y=915, so it cannot fit under the title as shot. Scaling the screen 1.12x from
// the bottom-right corner lifts the title to end at y=522 (kicker starts at y=130) and leaves
// a clean band for a row of two slots, with their labels below them.
const SEEYALL_SCALE = 1.12;

const LayoutB: React.FC<VodEndCardProps> = ({ guides }) => (
  <AbsoluteFill style={{ background: "#0b0b0b" }}>
    <Grain src="vodend/seeyall.jpg" scale={SEEYALL_SCALE} />
    <Slot x={ROW_X1} y={ROW_Y} label="WATCH NEXT" labelBelow guides={guides} />
    <Slot x={ROW_X2} y={ROW_Y} label="EVERY MATCH" labelBelow guides={guides} />
    <Guides on={guides} />
  </AbsoluteFill>
);

const Card: React.FC<{ champ: string; name: string; x: number; y: number; rot: number; delay: number }> = ({ champ, name, x, y, rot, delay }) => {
  const o = useIn(delay);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `rotate(${rot}deg) translateY(${(1 - o) * 30}px)`, opacity: o }}>
      <Img src={staticFile(`vodend/${champ}.jpg`)} style={{ width: 330, height: 461, display: "block", boxShadow: "0 24px 60px rgba(0,0,0,0.6)" }} />
      <div style={{ marginTop: 18, fontFamily: FONT, fontWeight: 800, fontSize: 34, color: "#fff", textTransform: "uppercase", textAlign: "center", transform: `rotate(${-rot}deg)` }}>{name}</div>
    </div>
  );
};

const LayoutC: React.FC<VodEndCardProps> = ({ event, round, left, right, guides }) => (
  <AbsoluteFill style={{ background: "#0b0b0b" }}>
    <Grain src="brand/bg/GenericBG2.png" />
    <Kicker text="RIFTBOUND" x={110} y={90} />
    <Card champ={left.champ} name={left.name} x={110} y={250} rot={-5} delay={6} />
    <Card champ={right.champ} name={right.name} x={500} y={250} rot={5} delay={10} />
    <div style={{ position: "absolute", left: 110, top: 900, fontFamily: FONT, fontWeight: 800, fontStyle: "italic", fontSize: 54, color: "#fff", textTransform: "uppercase" }}>{round}</div>
    <div style={{ position: "absolute", left: 112, top: 966, fontFamily: FONT, fontWeight: 500, fontSize: 28, letterSpacing: 2, color: "rgba(255,255,255,0.8)", textTransform: "uppercase" }}>{event}</div>
    <Slot x={STACK_X} y={STACK_Y1} label="WATCH NEXT" guides={guides} />
    <Slot x={STACK_X} y={STACK_Y2} label="EVERY MATCH" guides={guides} />
    <Sub x={990} y={700} d={190} />
    <Guides on={guides} />
  </AbsoluteFill>
);

export const VodEndCard: React.FC<VodEndCardProps> = (p) =>
  p.layout === "a" ? <LayoutA {...p} /> : p.layout === "b" ? <LayoutB {...p} /> : <LayoutC {...p} />;

export const VOD_END_SAMPLE: VodEndCardProps = {
  layout: "b",
  event: "Gen.G Showdown Series",
  round: "Grand Final",
  left: { name: "ASC Evansrhim", champ: "Kennen" },
  right: { name: "TM2", champ: "Riven" },
};
