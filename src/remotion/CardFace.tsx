import React from "react";
import { Img } from "remotion";
import { BORDER, INK, MUTED } from "../lib/social/tokens";
import type { VideoMover } from "./props";

// Card art for the video: real art (pre-inlined data URI) when present, else
// the generated FlipDeck card face — same policy as the app's CardArt.tsx and
// the static graphic's cardArtSvg.

export const CardFace: React.FC<{ mover: VideoMover; accent: string; width: number }> = ({
  mover,
  accent,
  width,
}) => {
  const height = Math.round((width * 88) / 63);
  const frame: React.CSSProperties = {
    width,
    height,
    borderRadius: 20,
    border: `2px solid ${BORDER}`,
    overflow: "hidden",
    position: "relative",
    backgroundColor: "#1d1d1c",
  };

  if (mover.artDataUri) {
    return (
      <div style={frame}>
        <Img src={mover.artDataUri} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    );
  }

  const gem = Math.round(width * 0.24);
  return (
    <div
      style={{
        ...frame,
        display: "flex",
        flexDirection: "column",
        padding: Math.round(width * 0.05),
        background: `radial-gradient(120% 80% at 30% 20%, ${accent}66, ${accent}1f 55%, transparent), #1d1d1c`,
      }}
    >
      <div style={{ fontSize: Math.round(width * 0.055), fontWeight: 800, color: INK, lineHeight: 1.25 }}>
        {mover.name}
      </div>
      <div style={{ flex: 1, display: "grid", placeItems: "center" }}>
        <div
          style={{
            width: gem,
            height: gem,
            borderRadius: Math.round(gem * 0.12),
            transform: "rotate(45deg)",
            backgroundColor: accent,
            opacity: 0.9,
          }}
        />
      </div>
      <div
        style={{
          fontSize: Math.round(width * 0.042),
          color: MUTED,
          display: "flex",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <span>{mover.setCode}</span>
        <span>{mover.rarity}</span>
      </div>
    </div>
  );
};
