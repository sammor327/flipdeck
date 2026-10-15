// Vendetta card-rating short: full-frame talking-head clip, card art pinned
// top-right with a TES-gradient rating badge, TikTok-style word captions in
// Akzidenz ExtraBold. Layout numbers respect the Shorts UI safe zones: nothing
// text-critical in the bottom ~360px (title/buttons) or top ~140px.
import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import "../fonts";
import { CaptionBlock } from "./CaptionBlock";
import type { CardShortProps, CardThumb, LegendFlyin } from "./props";

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";

/** Frames before the card pops in — lets the cold open breathe for a beat. */
const CARD_IN = 36;
const BADGE_IN = CARD_IN + 12;

/**
 * A champion render tossed in over the baked-in card when the caster names
 * them: springs in from the right edge tilted like a thrown card ("turn 'em
 * sideways"), hangs for the mention, then drops away off the bottom.
 */
const FlyinLayer: React.FC<{ flyins: LegendFlyin[]; frame: number; fps: number }> = ({
  flyins,
  fps,
  frame,
}) => (
  <>
    {flyins.map((f, i) => {
      const inF = Math.round((f.startMs / 1000) * fps);
      const outF = Math.round(((f.startMs + f.durationMs) / 1000) * fps);
      const EXIT_F = 22;
      if (frame < inF || frame > outF + EXIT_F) return null;
      const enter = spring({
        frame: frame - inF,
        fps,
        config: { damping: 13, stiffness: 110, mass: 0.9 },
        durationInFrames: 28,
      });
      const exit =
        frame > outF
          ? spring({
              frame: frame - outF,
              fps,
              config: { damping: 26, stiffness: 140 },
              durationInFrames: EXIT_F,
            })
          : 0;
      const tilt = f.lane === 0 ? -9 : 8;
      const left = f.lane === 0 ? 40 : 540;
      return (
        <div
          key={`${f.name}-${i}`}
          style={{
            position: "absolute",
            left,
            top: 1100,
            width: 500,
            height: 760,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            transform:
              `translateX(${(1 - enter) * 1150}px) ` +
              `translateY(${exit * 1000}px) ` +
              `rotate(${tilt * enter + exit * tilt * 3}deg)`,
            opacity: Math.min(1, enter * 1.5) * (1 - exit * 0.6),
          }}
        >
          <Img
            src={staticFile(f.src)}
            style={{
              maxWidth: "100%",
              maxHeight: "100%",
              filter: "drop-shadow(0 26px 44px rgba(0,0,0,0.75))",
            }}
          />
        </div>
      );
    })}
  </>
);

/** Frames the title card holds at t=0: long enough to be the feed thumbnail,
 * short enough to read as a flash cut into the cold open. */
const THUMB_FRAMES = 3;

/**
 * First-frames title card in the TES look: dark grain plate, TES mark, the
 * caster's face in a BlueGreen ring, the card tossed in tilted, and one line of
 * gradient text that escalates the title rather than repeating it.
 */
const ThumbLayer: React.FC<{ thumb: CardThumb }> = ({ thumb }) => (
  <AbsoluteFill style={{ backgroundColor: "#0a0a0a", zIndex: 60 }}>
    <Img
      src={staticFile("brand/bg/GenericBG2.png")}
      style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", opacity: 0.55 }}
    />
    <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,10,10,0.2) 0%, rgba(10,10,10,0.85) 70%)" }} />
    <Img
      src={staticFile("brand/tes-logo.png")}
      style={{
        position: "absolute",
        top: 110,
        left: "50%",
        transform: "translateX(-50%)",
        width: 300,
        filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.8))",
      }}
    />
    {thumb.cardSrc ? (
      <Img
        src={staticFile(thumb.cardSrc)}
        style={{
          position: "absolute",
          top: 400,
          left: thumb.headshotSrc ? 470 : "50%",
          transform: thumb.headshotSrc ? "rotate(8deg)" : "translateX(-50%) rotate(7deg)",
          height: 700,
          borderRadius: 26,
          boxShadow: "0 30px 70px rgba(0,0,0,0.85)",
        }}
      />
    ) : null}
    {thumb.headshotSrc ? (
      <div
        style={{
          position: "absolute",
          top: 690,
          left: thumb.cardSrc ? 40 : "50%",
          transform: thumb.cardSrc ? "rotate(-4deg)" : "translateX(-50%)",
          width: 520,
          height: 520,
          borderRadius: "50%",
          padding: 12,
          backgroundImage: `linear-gradient(135deg, ${BLUE}, ${GREEN})`,
          boxShadow: "0 30px 80px rgba(0,0,0,0.85)",
        }}
      >
        <Img
          src={staticFile(thumb.headshotSrc)}
          style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
        />
      </div>
    ) : null}
    <div
      style={{
        position: "absolute",
        left: 50,
        right: 50,
        top: 1290,
        textAlign: "center",
        fontFamily: FAMILY,
        fontWeight: 800,
        fontSize: 124,
        lineHeight: 1.04,
        textTransform: "uppercase",
        filter: "drop-shadow(0 10px 26px rgba(0,0,0,0.95))",
      }}
    >
      <span
        style={{
          backgroundImage: `linear-gradient(120deg, ${BLUE}, ${GREEN})`,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {thumb.text}
      </span>
    </div>
  </AbsoluteFill>
);

export const CardShort: React.FC<CardShortProps> = ({
  clipSrc,
  cardSrc,
  rating,
  captions,
  showCardOverlay = false,
  captionY = 690,
  flyins = [],
  singleLineCaptions = false,
  thumb,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const cardPop = spring({
    frame: frame - CARD_IN,
    fps,
    config: { damping: 13, stiffness: 130, mass: 0.8 },
    durationInFrames: 30,
  });
  const badgePop = spring({
    frame: frame - BADGE_IN,
    fps,
    config: { damping: 12, stiffness: 150, mass: 0.7 },
    durationInFrames: 30,
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo src={staticFile(clipSrc)} style={{ width: "100%", height: "100%" }} />

      {/* Card + rating badge, top-right. Badge overlaps the card's bottom edge. */}
      {showCardOverlay ? (
        <div
        style={{
          position: "absolute",
          top: 160,
          right: 40,
          width: 430,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          opacity: frame < CARD_IN ? 0 : Math.min(1, cardPop * 1.4),
          transform: `scale(${0.6 + 0.4 * cardPop}) translateY(${(1 - cardPop) * -40}px)`,
          transformOrigin: "top center",
        }}
      >
        <Img
          src={staticFile(cardSrc)}
          style={{
            width: "100%",
            borderRadius: 22,
            boxShadow: "0 18px 50px rgba(0,0,0,0.65)",
          }}
        />
        <div
          style={{
            marginTop: -28,
            padding: "10px 30px",
            borderRadius: 999,
            backgroundImage: `linear-gradient(135deg, ${BLUE}, ${GREEN})`,
            color: "#071018",
            fontFamily: FAMILY,
            fontWeight: 800,
            fontSize: 42,
            letterSpacing: 1,
            boxShadow: "0 10px 28px rgba(0,0,0,0.55)",
            opacity: frame < BADGE_IN ? 0 : 1,
            transform: `scale(${badgePop})`,
          }}
        >
          {rating}/5
          </div>
        </div>
      ) : null}

      <FlyinLayer flyins={flyins} frame={frame} fps={fps} />
      <CaptionBlock captions={captions} tMs={tMs} centerY={captionY} singleLine={singleLineCaptions} />
      {thumb && frame < THUMB_FRAMES ? <ThumbLayer thumb={thumb} /> : null}
    </AbsoluteFill>
  );
};
