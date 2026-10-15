// Deck-guide short: the 16:9 First 40 deck tech letterboxed on a TES plate —
// series + topic chips above, clip in the middle, BlueGreen word captions
// below, and the discussed card springing in tilted over the clip when the
// caster names it (the clip's own card renders are unreadable at 608px tall,
// the fly-in is what makes the card legible). A 3-frame title card at the head
// gives the upload a thumbnail frame with a hook on it.
//
// Layout respects the Shorts UI safe zones: nothing text-critical in the top
// ~140px or the bottom ~360px.
import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import "../fonts";
import type { GuideCardFlyin, GuideShortProps } from "./guide-props";

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";

/** Clip plate: the mezzanine is 1080x608 (native 16:9 at canvas width). */
const CLIP_TOP = 430;
const CLIP_H = 608;

const gradient = `linear-gradient(120deg, ${BLUE}, ${GREEN})`;

const CaptionBlock: React.FC<{
  captions: GuideShortProps["captions"];
  tMs: number;
  centerY: number;
}> = ({ captions, tMs, centerY }) => {
  const { pages } = useMemo(
    () => createTikTokStyleCaptions({ captions, combineTokensWithinMilliseconds: 1100 }),
    [captions]
  );
  const page = pages.find((p) => tMs >= p.startMs && tMs < p.startMs + p.durationMs);
  if (!page) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 56,
        right: 56,
        top: centerY - 150,
        height: 300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        fontFamily: FAMILY,
        fontWeight: 800,
        fontSize: 62,
        lineHeight: 1.14,
        textTransform: "uppercase",
        whiteSpace: "pre-wrap",
      }}
    >
      <div>
        {page.tokens.map((token, i) => {
          const active = tMs >= token.fromMs && tMs < token.toMs;
          // The gradient is painted through the glyphs, so a textShadow would
          // bleed through the transparent fill — the active word uses a
          // drop-shadow filter on a wrapper instead.
          return active ? (
            <span key={i} style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.9))" }}>
              <span
                style={{
                  display: "inline-block",
                  transform: "scale(1.07)",
                  backgroundImage: gradient,
                  WebkitBackgroundClip: "text",
                  backgroundClip: "text",
                  color: "transparent",
                }}
              >
                {token.text}
              </span>
            </span>
          ) : (
            <span
              key={i}
              style={{
                color: "#ffffff",
                textShadow: "0 4px 10px rgba(0,0,0,0.9), 0 0 34px rgba(0,0,0,0.55)",
              }}
            >
              {token.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/**
 * A card render tossed in over the clip when the caster names it: springs in
 * from its side tilted like a thrown card, hangs for the mention, then drops
 * away off the bottom. Full-card JPGs (not transparent cut-outs), so the frame
 * gets rounded corners and a heavy shadow to sit on the plate.
 */
const CardFlyinLayer: React.FC<{ flyins: GuideCardFlyin[]; frame: number; fps: number }> = ({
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
      const fromRight = f.side === "right";
      const tilt = fromRight ? 7 : -7;
      const off = (1 - enter) * 1200 * (fromRight ? 1 : -1);
      return (
        <div
          key={`${f.name}-${i}`}
          style={{
            position: "absolute",
            left: fromRight ? 572 : 28,
            top: 424,
            width: 480,
            height: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform:
              `translateX(${off}px) ` +
              `translateY(${exit * 1100}px) ` +
              `rotate(${tilt * enter + exit * tilt * 3}deg)`,
            opacity: Math.min(1, enter * 1.5) * (1 - exit * 0.6),
          }}
        >
          <Img
            src={staticFile(f.src)}
            style={{
              maxWidth: "100%",
              maxHeight: "100%",
              borderRadius: 24,
              boxShadow: "0 26px 60px rgba(0,0,0,0.8)",
            }}
          />
        </div>
      );
    })}
  </>
);

/** Thumbnail beat: series, hook, and the featured card, held for a few frames. */
const TitleCard: React.FC<{ series: string; topic: string; hook: string; cardSrc?: string }> = ({
  series,
  topic,
  hook,
  cardSrc,
}) => (
  <AbsoluteFill
    style={{
      backgroundColor: "#07131a",
      alignItems: "center",
      justifyContent: "center",
      padding: "0 90px",
    }}
  >
    <Img
      src={staticFile("brand/bg/GenericBG3.png")}
      style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", opacity: 0.9 }}
    />
    <div style={{ position: "relative", textAlign: "center" }}>
      <div
        style={{
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 46,
          letterSpacing: 4,
          textTransform: "uppercase",
          backgroundImage: gradient,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
          marginBottom: 34,
        }}
      >
        {series} · {topic}
      </div>
      <div
        style={{
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 116,
          lineHeight: 1.02,
          color: "#fff",
          textTransform: "uppercase",
          letterSpacing: -2,
          textShadow: "0 8px 30px rgba(0,0,0,0.85)",
        }}
      >
        {hook}
      </div>
      {cardSrc ? (
        <Img
          src={staticFile(cardSrc)}
          style={{
            width: 430,
            marginTop: 60,
            borderRadius: 22,
            transform: "rotate(6deg)",
            boxShadow: "0 30px 70px rgba(0,0,0,0.8)",
          }}
        />
      ) : null}
    </div>
  </AbsoluteFill>
);

export const GuideShort: React.FC<GuideShortProps> = ({
  clipSrc,
  captions,
  series,
  topic,
  hook,
  thumbCardSrc,
  flyins = [],
  titleFrames = 3,
  captionY = 1370,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  if (frame < titleFrames)
    return <TitleCard series={series} topic={topic} hook={hook} cardSrc={thumbCardSrc} />;

  // Clip eases up into place over the first beat so the cut off the title
  // card doesn't read as a jump.
  const settle = interpolate(frame, [titleFrames, titleFrames + 14], [26, 0], {
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#07131a" }}>
      <Img
        src={staticFile("brand/bg/GenericBG3.png")}
        style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }}
      />

      {/* Header: series line above the topic */}
      <div
        style={{
          position: "absolute",
          top: 180,
          left: 56,
          right: 56,
          textAlign: "center",
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 56,
          letterSpacing: 8,
          textTransform: "uppercase",
          backgroundImage: gradient,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {series}
      </div>
      <div
        style={{
          position: "absolute",
          top: 262,
          left: 56,
          right: 56,
          textAlign: "center",
          fontFamily: FAMILY,
          fontWeight: 500,
          fontSize: 38,
          letterSpacing: 3,
          textTransform: "uppercase",
          color: "#fff",
          textShadow: "0 3px 12px rgba(0,0,0,0.8)",
        }}
      >
        {topic}
      </div>

      {/* Clip */}
      <div
        style={{
          position: "absolute",
          top: CLIP_TOP + settle,
          left: 0,
          width: 1080,
          height: CLIP_H,
          overflow: "hidden",
          borderTop: "3px solid rgba(255,255,255,0.10)",
          borderBottom: "3px solid rgba(255,255,255,0.10)",
          boxShadow: "0 30px 70px rgba(0,0,0,0.6)",
        }}
      >
        <OffthreadVideo
          src={staticFile(clipSrc)}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </div>

      <CardFlyinLayer flyins={flyins} frame={frame} fps={fps} />
      <CaptionBlock captions={captions} tMs={tMs} centerY={captionY} />

      <Img
        src={staticFile("brand/tes-logo.png")}
        style={{
          position: "absolute",
          bottom: 96,
          left: "50%",
          transform: "translateX(-50%)",
          width: 250,
          opacity: 0.85,
        }}
      />
    </AbsoluteFill>
  );
};
