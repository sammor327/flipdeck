// Tournament-match short: the 16:9 broadcast board cropped out of its overlay
// chrome and stacked on a TES plate — round + matchup chips above, board in the
// middle, BlueGreen word captions below. A 3-frame title card at the head gives
// the upload a thumbnail frame with a hook on it.
//
// Layout respects the Shorts UI safe zones: nothing text-critical in the top
// ~140px or the bottom ~360px.
import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import "../fonts";
import type { MatchPlayer, MatchShortProps } from "./match-props";

const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";

/** Board plate: the mezzanine is pre-cropped to the play area and 1080 wide. */
const BOARD_TOP = 430;
const BOARD_H = 722;

const gradient = `linear-gradient(120deg, ${BLUE}, ${GREEN})`;

const CaptionBlock: React.FC<{
  captions: MatchShortProps["captions"];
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

/** One competitor chip: name over champion, tinted rail on the inner edge. */
const PlayerChip: React.FC<{ player: MatchPlayer; align: "left" | "right" }> = ({
  player,
  align,
}) => (
  <div
    style={{
      display: "flex",
      flexDirection: "column",
      alignItems: align === "left" ? "flex-start" : "flex-end",
      maxWidth: 430,
      [align === "left" ? "borderLeft" : "borderRight"]: `6px solid transparent`,
      borderImage: `${gradient} 1`,
      padding: align === "left" ? "0 0 0 18px" : "0 18px 0 0",
    }}
  >
    <div
      style={{
        fontFamily: FAMILY,
        fontWeight: 800,
        // Long handles (ROWAN WHITETHORN) wrap and push the champion line out
        // of alignment with the opposite chip — step down instead.
        fontSize: player.name.length > 13 ? 34 : 44,
        lineHeight: 1.05,
        color: "#fff",
        textTransform: "uppercase",
        letterSpacing: -1,
        textAlign: align,
        whiteSpace: "nowrap",
        textShadow: "0 3px 12px rgba(0,0,0,0.8)",
      }}
    >
      {player.name}
    </div>
    <div
      style={{
        fontFamily: FAMILY,
        fontWeight: 500,
        fontSize: 34,
        marginTop: 6,
        textTransform: "uppercase",
        letterSpacing: 1,
        backgroundImage: gradient,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
      }}
    >
      {player.champ}
    </div>
  </div>
);

/** Thumbnail beat: hook + round, held for a few frames before the clip runs. */
const TitleCard: React.FC<{ hook: string; round: string }> = ({ hook, round }) => (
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
        {round}
      </div>
      <div
        style={{
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 122,
          lineHeight: 1.02,
          color: "#fff",
          textTransform: "uppercase",
          letterSpacing: -2,
          textShadow: "0 8px 30px rgba(0,0,0,0.85)",
        }}
      >
        {hook}
      </div>
    </div>
  </AbsoluteFill>
);

export const MatchShort: React.FC<MatchShortProps> = ({
  clipSrc,
  captions,
  round,
  hook,
  left,
  right,
  titleFrames = 3,
  captionY = 1370,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  if (frame < titleFrames) return <TitleCard hook={hook} round={round} />;

  // Board eases up into place over the first beat so the cut off the title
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

      {/* Header: round label above the two competitor chips */}
      <div
        style={{
          position: "absolute",
          top: 176,
          left: 56,
          right: 56,
          textAlign: "center",
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 52,
          letterSpacing: 6,
          textTransform: "uppercase",
          backgroundImage: gradient,
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {round}
      </div>
      <div
        style={{
          position: "absolute",
          top: 262,
          left: 56,
          right: 56,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <PlayerChip player={left} align="left" />
        <div
          style={{
            fontFamily: FAMILY,
            fontWeight: 800,
            fontSize: 40,
            color: "rgba(255,255,255,0.45)",
            marginTop: 8,
          }}
        >
          VS
        </div>
        <PlayerChip player={right} align="right" />
      </div>

      {/* Board */}
      <div
        style={{
          position: "absolute",
          top: BOARD_TOP + settle,
          left: 0,
          width: 1080,
          height: BOARD_H,
          overflow: "hidden",
          borderTop: "3px solid rgba(255,255,255,0.10)",
          borderBottom: "3px solid rgba(255,255,255,0.10)",
          boxShadow: "0 30px 70px rgba(0,0,0,0.6)",
        }}
      >
        {/* "contain", not "cover": board-cropped mezzanines are 1080x722 and
            fill the plate exactly, while shorts whose window includes a
            full-frame broadcast graphic (victory card, caster cam) are encoded
            at the native 16:9 and letterbox inside it rather than losing an
            edge. */}
        <OffthreadVideo
          src={staticFile(clipSrc)}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      </div>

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
