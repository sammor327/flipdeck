// Endgame TCG sponsor read (2026-09 Endgame Ad Read): the original webcam take
// plays untouched underneath, trimmed only at the head and tail (endgame-timing.ts); sleeve products and the offer fly in
// over the open left third of the frame (the face sits right of centre) as
// they are mentioned. Cue times are whisper.cpp small.en word starts in SOURCE
// time (the whole take sits in a Sequence shifted by the trim), pulled ~0.2 s
// early so each spring lands on the word.
//
// Assets: product cutouts are endgametcg.ca store photos run through rembg
// (birefnet-general), logo is the store's own white wordmark. The mezzanine
// is a video-only CFR 30 re-encode of the .mkv (crf 8; a stream copy keeps
// OBS millisecond timestamps that Remotion cannot seek); the audio is muxed back
// in after the render as a packet copy (see the render script).
import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import "../fonts";
import { ENDGAME_W, TRIM_IN_F } from "./endgame-timing";

export { ENDGAME_FPS, ENDGAME_FRAMES, ENDGAME_H, ENDGAME_W } from "./endgame-timing";

export type EndgameAdReadProps = {
  /** Drop the footage for a transparent overlay pass (ProRes 4444). */
  overlayOnly?: boolean;
};

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const GRAD = `linear-gradient(90deg, ${BLUE}, ${GREEN})`;
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const ASSET = (f: string) => staticFile(`adreads/endgame/${f}`);

/** Left edge of every left-zone graphic. */
const X0 = 64;

// --- cues (seconds) ---------------------------------------------------------
const CUE = {
  logo: 2.2, // "partnered up with Endgame Sleeves"
  toronto: [5.75, 9.9], // "a small sleeve company out of Toronto"
  prism: [7.45, 10.1], // "was sponsoring Prismaticism"
  genesis: [10.45, 17.9], // "Prism gave me some sleeves"
  genesisB: 11.75, // "I tried them out"
  genesisC: 12.3, // "I absolutely loved them"
  url: [22.25, 29.75], // "go to their site, endgametcg.ca"
  code: [25.5, 29.75], // "use the code TURN10"
  tenOff: 27.45, // "to get 10% off your entire sleeve order"
  ship: [29.95, 37.0], // "They ship to Canada and the US with ease"
  world: 34.2, // "elsewhere in the world"
  omega: [37.55, 44.0], // "I really can't recommend them enough"
  omegaB: 39.75, // "a very good sleeve brand"
  omegaC: 40.3,
  prices: [42.95, 47.7], // "The prices seem fair" (tags right, held into the lineup)
  fan: [44.2, 50.9], // "if you don't know what sleeves to pick up"
  fanTry: 48.45, // "might as well try Endgame"
  endProducts: 50.95, // "So reminder"
  endUrl: 51.8, // "endgametcg.ca"
  endCode: 54.2, // "use the code TURN10"
} as const;

// --- motion ------------------------------------------------------------------
type Side = "left" | "right";

/**
 * Thrown-card entrance (overshooting spring from off the side, tilted) and a
 * quicker slide back out the same side. `out` undefined = holds to the end.
 */
function useFly(inS: number, out: number | undefined, side: Side = "left", dist = 680, tilt = 14) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inF = Math.round(inS * fps);
  const outF = out === undefined ? Infinity : Math.round(out * fps);
  const EXIT_F = 14;
  const visible = frame >= inF && frame <= outF + EXIT_F;
  const enter = spring({
    frame: frame - inF,
    fps,
    config: { damping: 13, stiffness: 110, mass: 0.9 },
    durationInFrames: 28,
  });
  const exit =
    frame > outF
      ? spring({ frame: frame - outF, fps, config: { damping: 26, stiffness: 160 }, durationInFrames: EXIT_F })
      : 0;
  const dir = side === "left" ? -1 : 1;
  const x = dir * ((1 - enter) * dist + exit * dist);
  const rot = dir * -1 * (1 - enter) * tilt + dir * exit * tilt;
  const opacity = Math.min(1, enter * 1.6) * (1 - exit);
  return { visible, enter, exit, x, rot, opacity, frame, fps, inF };
}

/** Slow idle bob so held products don't sit dead still. */
const bob = (frame: number, fps: number, phase: number) => Math.sin((frame / fps) * Math.PI * 0.7 + phase) * 5;

// --- building blocks -----------------------------------------------------------

const Kicker: React.FC<{ children: React.ReactNode; size?: number }> = ({ children, size = 20 }) => (
  <div
    style={{
      fontFamily: FAMILY,
      fontWeight: 500,
      fontSize: size,
      letterSpacing: "0.2em",
      textTransform: "uppercase",
      background: GRAD,
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      lineHeight: 1.1,
    }}
  >
    {children}
  </div>
);

/** Dark glass plate with the TES gradient spine down its left edge. */
const Plate: React.FC<{ children: React.ReactNode; width?: number; pad?: string }> = ({
  children,
  width = 500,
  pad = "20px 26px 22px 32px",
}) => (
  <div
    style={{
      position: "relative",
      width,
      padding: pad,
      boxSizing: "border-box",
      background: "linear-gradient(180deg, rgba(14,18,25,0.9), rgba(7,9,13,0.9))",
      border: "1px solid rgba(255,255,255,0.09)",
      borderRadius: 16,
      boxShadow: "0 18px 40px rgba(0,0,0,0.55)",
      overflow: "hidden",
    }}
  >
    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 7, background: `linear-gradient(180deg, ${BLUE}, ${GREEN})` }} />
    {children}
  </div>
);

/** Positioned wrapper that applies a useFly result. */
const Flying: React.FC<{
  fly: ReturnType<typeof useFly>;
  left: number;
  top: number;
  rotate?: number;
  float?: number;
  z?: number;
  children: React.ReactNode;
}> = ({ fly, left, top, rotate = 0, float, z, children }) => {
  if (!fly.visible) return null;
  const y = float === undefined ? 0 : bob(fly.frame, fly.fps, float);
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        zIndex: z,
        transform: `translate(${fly.x}px, ${y}px) rotate(${rotate + fly.rot}deg)`,
        opacity: fly.opacity,
      }}
    >
      {children}
    </div>
  );
};

const Product: React.FC<{ file: string; width: number; glow?: boolean }> = ({ file, width, glow }) => (
  <div style={{ position: "relative", width }}>
    {glow ? (
      <div
        style={{
          position: "absolute",
          left: "-30%",
          top: "-30%",
          width: "160%",
          height: "160%",
          background: `radial-gradient(closest-side, rgba(17,182,251,0.32), rgba(27,239,25,0.12) 55%, rgba(0,0,0,0) 100%)`,
        }}
      />
    ) : null}
    <Img
      src={ASSET(file)}
      style={{ position: "relative", width: "100%", filter: "drop-shadow(0 22px 30px rgba(0,0,0,0.72))" }}
    />
  </div>
);

// --- scenes ----------------------------------------------------------------------

/** Left-third darkening so white type reads over the cluttered desk. */
const Scrims: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const left = Math.min(1, Math.max(0, (frame - CUE.logo * fps) / 14));
  const ramp = (from: number) => Math.min(1, Math.max(0, (frame - from * fps) / 14));
  const right = Math.max(ramp(CUE.endProducts), ramp(CUE.prices[0]) * (1 - ramp(CUE.prices[1])));
  return (
    <>
      <AbsoluteFill
        style={{
          opacity: left,
          background:
            "linear-gradient(90deg, rgba(0,0,0,0.66) 0%, rgba(0,0,0,0.5) 18%, rgba(0,0,0,0.22) 28%, rgba(0,0,0,0) 36%)",
        }}
      />
      <AbsoluteFill
        style={{
          opacity: right,
          background:
            "linear-gradient(270deg, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.42) 14%, rgba(0,0,0,0) 26%)",
        }}
      />
    </>
  );
};

/** Partner mark, top-left, from the first "Endgame" to the last frame. */
const LogoBug: React.FC = () => {
  const fly = useFly(CUE.logo, undefined, "left", 560, 8);
  return (
    <Flying fly={fly} left={X0} top={58}>
      <Kicker size={19}>Sleeve partner</Kicker>
      <Img src={ASSET("endgame-logo.png")} style={{ width: 400, marginTop: 12, display: "block", filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.6))" }} />
    </Flying>
  );
};

const PinIcon: React.FC = () => (
  <svg width="22" height="28" viewBox="0 0 22 28" style={{ display: "block" }}>
    <defs>
      <linearGradient id="pinGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={BLUE} />
        <stop offset="1" stopColor={GREEN} />
      </linearGradient>
    </defs>
    <path d="M11 0C4.9 0 0 4.8 0 10.8 0 18.6 11 28 11 28s11-9.4 11-17.2C22 4.8 17.1 0 11 0zm0 15a4.2 4.2 0 1 1 0-8.4 4.2 4.2 0 0 1 0 8.4z" fill="url(#pinGrad)" />
  </svg>
);

const TorontoChip: React.FC = () => {
  const fly = useFly(CUE.toronto[0], CUE.toronto[1], "left", 520, 6);
  return (
    <Flying fly={fly} left={X0} top={206}>
      <Plate width={400} pad="12px 20px 12px 26px">
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <PinIcon />
          <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 28, color: "white", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
            TORONTO, CANADA
          </div>
        </div>
      </Plate>
    </Flying>
  );
};

/**
 * "Was sponsoring Prismaticism": the player's Rift Registry cut-out (player
 * 98709, gamertag "DSG Prismaticism") rises from the bottom-left with a
 * nameplate, then drops away just before the GENESIS boxes fly in.
 */
const PrismPopup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [inS, outS] = CUE.prism;
  const inF = Math.round(inS * fps);
  const outF = Math.round(outS * fps);
  const EXIT_F = 16;
  // hook before the early return so the hook order never changes
  const plate = useFly(inS + 0.15, outS, "left", 560, 8);
  if (frame < inF || frame > outF + EXIT_F) return null;
  const rise = spring({ frame: frame - inF, fps, config: { damping: 14, stiffness: 120, mass: 0.9 }, durationInFrames: 26 });
  const drop = frame > outF ? spring({ frame: frame - outF, fps, config: { damping: 26, stiffness: 160 }, durationInFrames: EXIT_F }) : 0;
  const H = 700; // cut-out height; bleeds ~70 px off the bottom
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 1080 - H + 70,
          width: (H * 700) / 1080 + 80,
          height: H,
          transform: `translateY(${(1 - rise) * (H + 40) + drop * (H + 40)}px)`,
          opacity: Math.min(1, rise * 2) * (1 - drop * 0.5),
        }}
      >
        <div
          style={{
            position: "absolute",
            left: "-20%",
            top: "-6%",
            width: "140%",
            height: "80%",
            background: `radial-gradient(closest-side, rgba(17,182,251,0.22), rgba(17,182,251,0.06) 60%, rgba(0,0,0,0) 100%)`,
          }}
        />
        <Img
          src={ASSET("prismaticism-tall.png")}
          style={{ position: "absolute", left: 40, top: 0, height: H, filter: "drop-shadow(0 18px 30px rgba(0,0,0,0.6))" }}
        />
      </div>
      <Flying fly={plate} left={X0} top={846} z={2}>
        <Plate width={420} pad="12px 22px 14px 30px">
          <Kicker size={17}>DSG</Kicker>
          <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 46, color: "white", lineHeight: 1.05, letterSpacing: "0.03em" }}>
            PRISMATICISM
          </div>
        </Plate>
      </Flying>
    </>
  );
};

/** Product line label chip under a product trio. */
const LineChip: React.FC<{ line: string; sub: string }> = ({ line, sub }) => (
  <Plate width={400} pad="12px 22px 14px 30px">
    <Kicker size={17}>Endgame</Kicker>
    <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 46, color: "white", lineHeight: 1.05, letterSpacing: "0.03em" }}>
      {line}
    </div>
    <div style={{ fontFamily: FAMILY, fontWeight: 400, fontSize: 19, color: "rgba(255,255,255,0.72)", marginTop: 4 }}>{sub}</div>
  </Plate>
);

/** Hero box in front, two more colours tossed in behind it. */
const ProductTrio: React.FC<{
  window: readonly [number, number];
  bIn: number;
  cIn: number;
  hero: string;
  back: [string, string];
  line: string;
  sub: string;
}> = ({ window: [inS, outS], bIn, cIn, hero, back, line, sub }) => {
  const heroFly = useFly(inS, outS, "left", 720, 16);
  const bFly = useFly(bIn, outS, "left", 720, 18);
  const cFly = useFly(cIn, outS, "left", 760, 18);
  const chipFly = useFly(inS + 0.25, outS, "left", 600, 6);
  return (
    <>
      <Flying fly={bFly} left={34} top={292} rotate={-13} float={1.3}>
        <Product file={back[0]} width={290} />
      </Flying>
      <Flying fly={cFly} left={262} top={276} rotate={11} float={2.6}>
        <Product file={back[1]} width={290} />
      </Flying>
      <Flying fly={heroFly} left={92} top={368} rotate={-3} float={0}>
        <Product file={hero} width={400} glow />
      </Flying>
      <Flying fly={chipFly} left={X0} top={782}>
        <LineChip line={line} sub={sub} />
      </Flying>
    </>
  );
};

const UrlPlate: React.FC<{ inS: number; outS?: number }> = ({ inS, outS }) => {
  const fly = useFly(inS, outS, "left", 620, 8);
  return (
    <Flying fly={fly} left={X0} top={318}>
      <Plate>
        <Kicker>Shop at</Kicker>
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 46, color: "white", letterSpacing: "0.01em", marginTop: 6, whiteSpace: "nowrap" }}>
          ENDGAMETCG.CA
        </div>
      </Plate>
    </Flying>
  );
};

const CodeTicket: React.FC<{ inS: number; outS?: number; tenOffS: number }> = ({ inS, outS, tenOffS }) => {
  const fly = useFly(inS, outS, "left", 640, 10);
  const { frame, fps } = fly;
  const bar = spring({ frame: frame - Math.round(tenOffS * fps), fps, config: { damping: 16, stiffness: 130 }, durationInFrames: 22 });
  return (
    <Flying fly={fly} left={X0} top={466}>
      <Plate pad="18px 26px 0 32px">
        <Kicker>Use code</Kicker>
        <div
          style={{
            fontFamily: FAMILY,
            fontWeight: 800,
            fontSize: 98,
            lineHeight: 1,
            marginTop: 4,
            letterSpacing: "0.01em",
            background: GRAD,
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
            filter: "drop-shadow(0 0 18px rgba(27,239,25,0.25))",
          }}
        >
          TURN10
        </div>
        <div style={{ height: 22 }} />
        {/* 10% off bar wipes in on "10% off" */}
        <div
          style={{
            margin: "0 -26px 0 -32px",
            height: 86 * bar,
            overflow: "hidden",
            background: GRAD,
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: "0 26px 0 32px",
          }}
        >
          <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 50, color: "#05080b", whiteSpace: "nowrap", opacity: bar }}>
            10% OFF
          </div>
          <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 19, color: "#05080b", lineHeight: 1.15, letterSpacing: "0.06em", opacity: bar }}>
            YOUR ENTIRE
            <br />
            SLEEVE ORDER
          </div>
        </div>
      </Plate>
    </Flying>
  );
};

const ShipPlate: React.FC = () => {
  const fly = useFly(CUE.ship[0], CUE.ship[1], "left", 620, 8);
  const { frame, fps } = fly;
  const world = spring({ frame: frame - Math.round(CUE.world * fps), fps, config: { damping: 16, stiffness: 130 }, durationInFrames: 22 });
  return (
    <Flying fly={fly} left={X0} top={318}>
      <Plate>
        <Kicker>Ships with ease to</Kicker>
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 56, color: "white", marginTop: 6, whiteSpace: "nowrap" }}>
          CANADA + USA
        </div>
        <div style={{ height: 58 * world, overflow: "hidden" }}>
          <div
            style={{
              marginTop: 8,
              fontFamily: FAMILY,
              fontWeight: 800,
              fontSize: 34,
              letterSpacing: "0.03em",
              opacity: world,
              transform: `translateX(${(1 - world) * -40}px)`,
              background: GRAD,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
              whiteSpace: "nowrap",
            }}
          >
            + WORLDWIDE
          </div>
        </div>
      </Plate>
    </Flying>
  );
};

/**
 * "Not sure which sleeves?": seven boxes, GENESIS and OMEGA alternating, dealt
 * up into a row along the bottom (below the face) one after another.
 */
const LINEUP = [
  "genesis-arctic-blue_0.png",
  "omega-lilac_0.png",
  "genesis-nightshade-purple_0.png",
  "omega-cabernet-red_0.png",
  "genesis-poppy-red_0.png",
  "omega-kyanite-blue_0.png",
  "genesis-sakura-pink_0.png",
];

const SleeveLineup: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const [inS, outS] = CUE.fan;
  const inF = Math.round(inS * fps);
  const outF = Math.round(outS * fps);
  const EXIT_F = 18;
  if (frame < inF || frame > outF + EXIT_F + LINEUP.length * 2) return null;
  const ITEM_W = 222;
  const STEP = 238;
  const X_START = (ENDGAME_W - (LINEUP.length - 1) * STEP - ITEM_W) / 2;
  const BOTTOM = 1046;
  const tryF = Math.round(CUE.fanTry * fps);
  const swap = spring({ frame: frame - tryF, fps, config: { damping: 18, stiffness: 140 }, durationInFrames: 18 });
  const labelIn = spring({ frame: frame - inF - 8, fps, config: { damping: 13, stiffness: 110, mass: 0.9 }, durationInFrames: 28 });
  const exit =
    frame > outF ? spring({ frame: frame - outF, fps, config: { damping: 26, stiffness: 160 }, durationInFrames: EXIT_F }) : 0;
  const scrimIn = Math.min(1, Math.max(0, (frame - inF) / 10));
  return (
    <AbsoluteFill>
      <AbsoluteFill
        style={{
          opacity: scrimIn * (1 - exit),
          background: "linear-gradient(0deg, rgba(0,0,0,0.62) 0%, rgba(0,0,0,0.38) 14%, rgba(0,0,0,0) 32%)",
        }}
      />
      {LINEUP.map((file, i) => {
        const s = spring({ frame: frame - inF - i * 4, fps, config: { damping: 13, stiffness: 120, mass: 0.8 }, durationInFrames: 26 });
        const drop =
          frame > outF + i * 2
            ? spring({ frame: frame - outF - i * 2, fps, config: { damping: 26, stiffness: 160 }, durationInFrames: EXIT_F })
            : 0;
        const tilt = i % 2 === 0 ? -3 : 3;
        return (
          <div
            key={file}
            style={{
              position: "absolute",
              left: X_START + i * STEP,
              top: 0,
              // left boxes on top, so each sleeve overlaps the next box spine
              zIndex: LINEUP.length - i,
              height: BOTTOM,
              width: ITEM_W,
              display: "flex",
              alignItems: "flex-end",
              transform:
                `translateY(${(1 - s) * 340 + drop * 360 + bob(frame, fps, i * 0.9)}px) ` +
                `rotate(${tilt + (1 - s) * (i % 2 === 0 ? -14 : 14)}deg)`,
              opacity: Math.min(1, s * 1.8) * (1 - drop),
            }}
          >
            <Product file={file} width={ITEM_W} />
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: X0,
          top: 318,
          transform: `translateX(${(1 - labelIn) * -600 - exit * 700}px)`,
          opacity: Math.min(1, labelIn * 1.6) * (1 - exit),
        }}
      >
        <Plate>
          <div style={{ position: "relative", height: 112 }}>
            <div style={{ position: "absolute", inset: 0, opacity: 1 - swap, transform: `translateY(${swap * -20}px)` }}>
              <Kicker>Not sure which</Kicker>
              <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 58, color: "white", marginTop: 6 }}>SLEEVES?</div>
            </div>
            <div style={{ position: "absolute", inset: 0, opacity: swap, transform: `translateY(${(1 - swap) * 20}px)` }}>
              <Kicker>Might as well</Kicker>
              <div
                style={{
                  fontFamily: FAMILY,
                  fontWeight: 800,
                  fontSize: 58,
                  marginTop: 6,
                  background: GRAD,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                  whiteSpace: "nowrap",
                }}
              >
                TRY ENDGAME
              </div>
            </div>
          </div>
        </Plate>
      </div>
    </AbsoluteFill>
  );
};

/**
 * "The prices seem fair": three hanging price tags tossed in from the right,
 * each pointing at its pack. Store prices (CAD, 100 sleeves) as of 2026-10-14.
 */
const PRICES = [
  { line: "PERFECT FIT", price: "$4.99", thumb: "perfect-fit-sleeves_1.png", tilt: -2 },
  { line: "GENESIS", price: "$11.99", thumb: "genesis-poppy-red_0.png", tilt: 1.5 },
  { line: "OMEGA", price: "$14.99", thumb: "omega-kyanite-blue_0.png", tilt: -1.5 },
] as const;

const TAG_W = 300;
const TAG_H = 108;
const TAG_POINT = 28;
const tagShape = (inset: number) =>
  `polygon(${TAG_POINT + inset}px ${inset}px, calc(100% - ${inset}px) ${inset}px, ` +
  `calc(100% - ${inset}px) calc(100% - ${inset}px), ${TAG_POINT + inset}px calc(100% - ${inset}px), ` +
  `${inset * 1.4}px 50%)`;

const PriceTag: React.FC<{ line: string; price: string }> = ({ line, price }) => (
  <div style={{ position: "relative", width: TAG_W, height: TAG_H, filter: "drop-shadow(0 16px 26px rgba(0,0,0,0.6))" }}>
    {/* gradient rim, then the dark body inset 3px inside it */}
    <div style={{ position: "absolute", inset: 0, clipPath: tagShape(0), background: `linear-gradient(135deg, ${BLUE}, ${GREEN})` }} />
    <div
      style={{
        position: "absolute",
        inset: 0,
        clipPath: tagShape(3),
        background: "linear-gradient(180deg, rgba(16,21,29,0.97), rgba(7,9,13,0.97))",
      }}
    />
    {/* punched hole */}
    <div
      style={{
        position: "absolute",
        left: 22,
        top: TAG_H / 2 - 8,
        width: 16,
        height: 16,
        borderRadius: 8,
        background: "#020304",
        boxShadow: "inset 0 0 0 2px rgba(255,255,255,0.28)",
      }}
    />
    <div style={{ position: "absolute", left: 58, top: 16 }}>
      <Kicker size={17}>{line}</Kicker>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 4 }}>
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 52, color: "white", lineHeight: 1 }}>{price}</div>
        <div style={{ fontFamily: FAMILY, fontWeight: 500, fontSize: 18, color: "rgba(255,255,255,0.7)", letterSpacing: "0.08em" }}>
          CAD
        </div>
      </div>
    </div>
  </div>
);

const PriceRow: React.FC<{ i: number }> = ({ i }) => {
  const p = PRICES[i];
  const fly = useFly(CUE.prices[0] + i * 0.3, CUE.prices[1] - (PRICES.length - 1 - i) * 0.08, "right", 620, 12);
  return (
    <Flying fly={fly} left={1466} top={232 + i * 140} rotate={p.tilt} float={i * 1.1}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <div style={{ width: 104, height: 112, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Img
            src={ASSET(p.thumb)}
            style={{ maxWidth: "100%", maxHeight: "100%", filter: "drop-shadow(0 12px 18px rgba(0,0,0,0.7))" }}
          />
        </div>
        <PriceTag line={p.line} price={p.price} />
      </div>
    </Flying>
  );
};

const PriceTags: React.FC = () => (
  <>
    {PRICES.map((_, i) => (
      <PriceRow key={i} i={i} />
    ))}
  </>
);

/** End card, right third: one GENESIS and one OMEGA box over the mic arm. */
const EndProducts: React.FC = () => {
  const omega = useFly(CUE.endProducts, undefined, "right", 640, 16);
  const genesis = useFly(CUE.endProducts + 0.2, undefined, "right", 640, 16);
  return (
    <>
      <Flying fly={omega} left={1500} top={250} rotate={7} float={0.8}>
        <Product file="omega-kyanite-blue_0.png" width={330} />
      </Flying>
      <Flying fly={genesis} left={1522} top={548} rotate={-5} float={2.1}>
        <Product file="genesis-poppy-red_0.png" width={330} glow />
      </Flying>
    </>
  );
};

/**
 * The cut runs TRIM_IN_F..TRIM_OUT_F of the take. Everything sits in one
 * Sequence started TRIM_IN_F frames early, so the footage and every CUE stay
 * in source time and changing the trim never moves a graphic off its word.
 */
export const EndgameAdRead: React.FC<EndgameAdReadProps> = ({ overlayOnly = false }) => (
  <AbsoluteFill style={{ backgroundColor: overlayOnly ? "transparent" : "black" }}>
    <Sequence from={-TRIM_IN_F}>
    {overlayOnly ? null : <OffthreadVideo src={staticFile("shorts-src/endgame-adread.mp4")} muted />}
    <Scrims />
    <LogoBug />
    <TorontoChip />
    <PrismPopup />
    <ProductTrio
      window={CUE.genesis}
      bIn={CUE.genesisB}
      cIn={CUE.genesisC}
      hero="genesis-poppy-red_0.png"
      back={["genesis-arctic-blue_0.png", "genesis-nightshade-purple_0.png"]}
      line="GENESIS"
      sub="Standard size · 100 sleeves"
    />
    <UrlPlate inS={CUE.url[0]} outS={CUE.url[1]} />
    <CodeTicket inS={CUE.code[0]} outS={CUE.code[1]} tenOffS={CUE.tenOff} />
    <ShipPlate />
    <ProductTrio
      window={CUE.omega}
      bIn={CUE.omegaB}
      cIn={CUE.omegaC}
      hero="omega-kyanite-blue_0.png"
      back={["omega-cabernet-red_0.png", "omega-lilac_0.png"]}
      line="OMEGA"
      sub="Standard size · 100 sleeves"
    />
    <PriceTags />
    <SleeveLineup />
    <EndProducts />
    <UrlPlate inS={CUE.endUrl} />
    <CodeTicket inS={CUE.endCode} tenOffS={CUE.endCode + 0.45} />
    </Sequence>
  </AbsoluteFill>
);
