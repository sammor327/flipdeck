// The Winning Point podcast short: active-speaker vertical crops with hard
// cuts between isolated feeds, WP logo top-left, uppercase captions on a soft
// dark band with the active word in WP gold, and card inserts (full-screen
// takeover / bottom sheet / split collage / meme graphic) mimicking the
// reference shorts. Layout respects Shorts UI safe zones: nothing text-
// critical in the bottom ~360px or top ~140px.
import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import "../fonts";
import type {
  CardInsert,
  PodcastFeed,
  PodcastShortProps,
  SpeakerCut,
  ThumbCard,
} from "./podcast-props";

const GOLD = "#F2A93B";
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const W = 1080;
const H = 1920;
const SRC_W = 1920;
const SRC_H = 1080;
/** Title-card frames at the start — the feed/grid thumbnail (a flash cut). */
const THUMB_FRAMES = 3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Cover-crop a 1920x1080 feed into a panel so (cropX, cropY) sits at the
 * panel center. zoom 1 = source height fills panel height. */
const cropStyle = (
  cropX: number,
  cropY: number,
  zoom: number,
  panelW: number,
  panelH: number
): React.CSSProperties => {
  const displayH = Math.max(panelH, SRC_H * ((panelH * zoom) / SRC_H));
  const displayW = displayH * (SRC_W / SRC_H);
  const left = clamp(panelW / 2 - cropX * (displayW / SRC_W), panelW - displayW, 0);
  const top = clamp(panelH / 2 - cropY * (displayH / SRC_H), panelH - displayH, 0);
  return { position: "absolute", width: displayW, height: displayH, left, top };
};

/** Base layer: one Sequence per speaker cut, each showing that feed's
 * time-aligned mezzanine (hard cuts, exactly like the reference shorts).
 * Per-cut crop overrides beat the feed defaults (faces drift over 45 min). */
const SpeakerLayer: React.FC<{
  feeds: PodcastFeed[];
  cuts: SpeakerCut[];
  fps: number;
  panelW?: number;
  panelH?: number;
  panelZoom?: number;
}> = ({ feeds, cuts, fps, panelW = W, panelH = H, panelZoom }) => (
  <>
    {cuts.map((cut, i) => {
      const feed = feeds.find((f) => f.name === cut.feed);
      if (!feed) return null;
      const from = Math.round((cut.fromMs / 1000) * fps);
      const durationInFrames = Math.max(1, Math.round((cut.toMs / 1000) * fps) - from);
      return (
        <Sequence key={i} from={from} durationInFrames={durationInFrames}>
          <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <OffthreadVideo
              src={staticFile(feed.src)}
              muted
              startFrom={from}
              style={cropStyle(
                cut.cropX ?? feed.cropX,
                cut.cropY ?? feed.cropY,
                panelZoom ?? cut.zoom ?? feed.zoom,
                panelW,
                panelH
              )}
            />
          </div>
        </Sequence>
      );
    })}
  </>
);

/** One tilted card with a staggered pop-in spring and a gentle idle float. */
const FloatingCard: React.FC<{
  src: string;
  index: number;
  count: number;
  frame: number;
  fps: number;
  height: number;
  centerY: number;
}> = ({ src, index, count, frame, fps, height, centerY }) => {
  const enter = spring({
    frame: frame - index * 6,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.9 },
    durationInFrames: 26,
  });
  const tilts = [-7, 8, -5, 6];
  const tilt = tilts[index % tilts.length];
  const x = (index - (count - 1) / 2) * (count > 2 ? 210 : 260);
  const y = (index % 2 === 0 ? -1 : 1) * (count > 1 ? 36 : 0);
  const float = Math.sin((frame + index * 17) / 26) * 7;
  const floatR = Math.sin((frame + index * 31) / 34) * 1.4;
  return (
    <div
      style={{
        position: "absolute",
        left: W / 2 + x,
        top: centerY + y + float,
        transform:
          `translate(-50%, -50%) scale(${0.65 + 0.35 * enter}) ` +
          `rotate(${tilt * enter + floatR}deg)`,
        opacity: Math.min(1, enter * 1.6),
        zIndex: 10 + index,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          height,
          borderRadius: 26,
          boxShadow: "0 30px 70px rgba(0,0,0,0.65)",
        }}
      />
    </div>
  );
};

const InsertLayer: React.FC<{
  insert: CardInsert;
  frame: number;
  fps: number;
  feeds: PodcastFeed[];
  cuts: SpeakerCut[];
}> = ({ insert, frame, fps, feeds, cuts }) => {
  const defaultBg = "brand/bg/GenericBG2.png";
  if (insert.type === "takeover") {
    // isolation keeps the cards' z-indexes inside this layer so the caption
    // block (a later sibling) always stacks above them
    return (
      <AbsoluteFill style={{ isolation: "isolate" }}>
        <Img
          src={staticFile(insert.bg ?? defaultBg)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        {insert.cards.map((c, i) => (
          <FloatingCard
            key={i}
            src={c}
            index={i}
            count={insert.cards.length}
            frame={frame}
            fps={fps}
            height={insert.cards.length > 1 ? 980 : 1150}
            centerY={1030}
          />
        ))}
      </AbsoluteFill>
    );
  }
  if (insert.type === "sheet") {
    const up = spring({ frame, fps, config: { damping: 15, stiffness: 100 }, durationInFrames: 30 });
    const panelH = 1010;
    return (
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: panelH,
          transform: `translateY(${(1 - up) * panelH}px)`,
          background: "linear-gradient(180deg, rgba(7,16,24,0.0), rgba(7,16,24,0.88) 120px)",
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
        }}
      >
        {insert.cards.slice(0, 1).map((c) => (
          <Img
            key={c}
            src={staticFile(c)}
            style={{
              width: 920,
              marginBottom: -30,
              borderRadius: 30,
              transform: "rotate(1.6deg)",
              boxShadow: "0 -20px 60px rgba(0,0,0,0.7)",
            }}
          />
        ))}
      </div>
    );
  }
  if (insert.type === "split") {
    const panelH = 660;
    return (
      <AbsoluteFill style={{ isolation: "isolate" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: H - panelH, overflow: "hidden" }}>
          <Img
            src={staticFile(insert.bg ?? defaultBg)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          {insert.cards.map((c, i) => (
            <FloatingCard
              key={i}
              src={c}
              index={i}
              count={insert.cards.length}
              frame={frame}
              fps={fps}
              height={insert.cards.length > 2 ? 640 : 760}
              centerY={(H - panelH) / 2 + 60}
            />
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: panelH,
            overflow: "hidden",
            borderTop: `6px solid ${GOLD}`,
          }}
        >
          <SpeakerLayer feeds={feeds} cuts={cuts} fps={fps} panelW={W} panelH={panelH} panelZoom={1} />
        </div>
      </AbsoluteFill>
    );
  }
  // graphic
  const pop = spring({ frame, fps, config: { damping: 11, stiffness: 140 }, durationInFrames: 22 });
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", alignItems: "center", justifyContent: "center" }}>
      {insert.cards.map((c, i) => (
        <Img
          key={i}
          src={staticFile(c)}
          style={{
            maxHeight: 900,
            maxWidth: 860,
            transform: `scale(${0.7 + 0.3 * pop}) rotate(-4deg)`,
            borderRadius: 26,
            boxShadow: "0 30px 70px rgba(0,0,0,0.8)",
          }}
        />
      ))}
      {insert.text ? (
        <div
          style={{
            marginTop: insert.cards.length ? 60 : 0,
            fontFamily: FAMILY,
            fontWeight: 800,
            fontSize: 150,
            lineHeight: 1.1,
            textAlign: "center",
            textTransform: "uppercase",
            color: GOLD,
            transform: `scale(${0.8 + 0.2 * pop})`,
            textShadow: "0 8px 26px rgba(0,0,0,0.9)",
            padding: "0 60px",
          }}
        >
          {insert.text}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

/** Captions re-paginate at every speaker cut: a new voice always starts a
 * fresh page (the pagination window never spans two speakers). */
const CaptionBlock: React.FC<{
  captions: PodcastShortProps["captions"];
  cuts: SpeakerCut[];
  tMs: number;
  centerY: number;
  windowMs: number;
}> = ({ captions, cuts, tMs, centerY, windowMs }) => {
  const pages = useMemo(
    () =>
      cuts.flatMap((cut) => {
        const tokens = captions.filter((c) => c.startMs >= cut.fromMs && c.startMs < cut.toMs);
        if (!tokens.length) return [];
        return createTikTokStyleCaptions({
          captions: tokens,
          combineTokensWithinMilliseconds: windowMs,
        }).pages;
      }),
    [captions, cuts, windowMs]
  );
  const page = pages.find((p) => tMs >= p.startMs && tMs < p.startMs + p.durationMs);
  if (!page) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 70,
        right: 70,
        top: centerY - 200,
        height: 400,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(0,0,0,0.55)",
          borderRadius: 18,
          padding: "18px 34px",
          textAlign: "center",
          fontFamily: FAMILY,
          fontWeight: 800,
          fontSize: 64,
          lineHeight: 1.3,
          textTransform: "uppercase",
          whiteSpace: "pre-wrap",
        }}
      >
        {page.tokens.map((token, i) => {
          const active = tMs >= token.fromMs && tMs < token.toMs;
          return (
            <span
              key={i}
              style={
                active
                  ? {
                      color: GOLD,
                      textShadow: "0 4px 12px rgba(0,0,0,0.9)",
                    }
                  : {
                      color: "#ffffff",
                      textShadow: "0 4px 10px rgba(0,0,0,0.85)",
                    }
              }
            >
              {token.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** First-frames thumbnail: near-black grain, WP logo, circle headshot and/or
 * tilted card, big gold text. Follows the TES thumbnail laws — one clean
 * field, a real face, text that escalates the title instead of repeating it. */
const ThumbLayer: React.FC<{ thumb: ThumbCard; logoSrc: string }> = ({ thumb, logoSrc }) => (
  <AbsoluteFill style={{ isolation: "isolate", backgroundColor: "#0a0a0a", zIndex: 60 }}>
    <Img
      src={staticFile("brand/bg/GenericBG3.png")}
      style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }}
    />
    <Img
      src={staticFile(logoSrc)}
      style={{
        position: "absolute",
        top: 90,
        left: "50%",
        transform: "translateX(-50%)",
        width: 470,
        filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.8))",
      }}
    />
    {thumb.cardSrc ? (
      <Img
        src={staticFile(thumb.cardSrc)}
        style={{
          position: "absolute",
          top: thumb.headshotSrc ? 400 : 380,
          left: thumb.headshotSrc ? 540 : "50%",
          transform: thumb.headshotSrc ? "rotate(9deg)" : "translateX(-50%) rotate(9deg)",
          height: 760,
          borderRadius: 24,
          boxShadow: "0 30px 70px rgba(0,0,0,0.8)",
        }}
      />
    ) : null}
    {thumb.headshotSrc ? (
      <Img
        src={staticFile(thumb.headshotSrc)}
        style={{
          position: "absolute",
          top: 490,
          left: thumb.cardSrc ? 60 : "50%",
          transform: thumb.cardSrc ? undefined : "translateX(-50%)",
          width: 600,
          height: 600,
          objectFit: "cover",
          borderRadius: "50%",
          border: `10px solid ${GOLD}`,
          boxShadow: "0 30px 80px rgba(0,0,0,0.85)",
        }}
      />
    ) : null}
    <div
      style={{
        position: "absolute",
        left: 50,
        right: 50,
        top: 1240,
        textAlign: "center",
        fontFamily: FAMILY,
        fontWeight: 800,
        fontSize: 128,
        lineHeight: 1.08,
        textTransform: "uppercase",
        color: GOLD,
        textShadow: "0 10px 30px rgba(0,0,0,0.95)",
      }}
    >
      {thumb.text}
    </div>
  </AbsoluteFill>
);

export const PodcastShort: React.FC<PodcastShortProps> = ({
  audioSrc,
  feeds,
  cuts,
  captions,
  inserts = [],
  logoSrc = "brand/wp-logo.png",
  captionY = 440,
  captionWindowMs = 1500,
  thumb,
  music,
  sfx = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  const activeInsert = inserts.find((n) => tMs >= n.startMs && tMs < n.startMs + n.durationMs);
  const fullScreenInsert = activeInsert && activeInsert.type !== "sheet";

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <Audio src={staticFile(audioSrc)} />
      {music ? <Audio src={staticFile(music.src)} volume={music.volume ?? 0.12} loop /> : null}
      {sfx.map((s, i) => (
        <Sequence key={`sfx-${i}`} from={Math.round((s.startMs / 1000) * fps)}>
          <Audio src={staticFile(s.src)} volume={s.volume ?? 0.5} />
        </Sequence>
      ))}

      {/* Active-speaker base — kept mounted (video seeks stay warm); hidden
          behind full-screen inserts via the layers above it. */}
      <SpeakerLayer feeds={feeds} cuts={cuts} fps={fps} />

      {/* No Sequence wrapper here: split inserts nest the absolute-timeline
          SpeakerLayer, so the insert gets its local frame as a plain prop. */}
      {activeInsert ? (
        <InsertLayer
          insert={activeInsert}
          frame={frame - Math.round((activeInsert.startMs / 1000) * fps)}
          fps={fps}
          feeds={feeds}
          cuts={cuts}
        />
      ) : null}

      <CaptionBlock
        captions={captions}
        cuts={cuts}
        tMs={tMs}
        centerY={captionY}
        windowMs={captionWindowMs}
      />

      {!fullScreenInsert ? (
        <Img
          src={staticFile(logoSrc)}
          style={{
            position: "absolute",
            left: 38,
            top: 44,
            width: 290,
            filter: "drop-shadow(0 4px 14px rgba(0,0,0,0.7))",
            zIndex: 55,
          }}
        />
      ) : null}

      {thumb && frame < THUMB_FRAMES ? <ThumbLayer thumb={thumb} logoSrc={logoSrc} /> : null}
    </AbsoluteFill>
  );
};
