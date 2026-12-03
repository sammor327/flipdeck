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
  Easing,
  Img,
  interpolate,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { createTikTokStyleCaptions } from "@remotion/captions";
import "../fonts";
import { BubbleOverlay, CardBack, DropOverlay, dropShake, FlipInsert, FlyInsert, GradeOverlay, PanelInsert, StackInsert } from "./podcast-panels";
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

/** One cut's feed. A cut with zoomFrom opens wider and pushes in over ~0.25 s
 * (the face zoom Sam asked for on WP72 07); every other cut is a plain crop. */
const FeedShot: React.FC<{
  src: string;
  startFrom: number;
  cropX: number;
  cropY: number;
  zoom: number;
  zoomFrom?: number;
  zoomEaseMs?: number;
  panelW: number;
  panelH: number;
}> = ({ src, startFrom, cropX, cropY, zoom, zoomFrom, zoomEaseMs, panelW, panelH }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  // default: a 0.25 s punch-in; a long zoomEaseMs is a slow push-in (eased in and out)
  const easeMs = zoomEaseMs ?? 250;
  const z =
    zoomFrom === undefined
      ? zoom
      : interpolate(f, [0, Math.max(1, Math.round((easeMs / 1000) * fps))], [zoomFrom, zoom], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: easeMs > 600 ? Easing.inOut(Easing.sin) : Easing.out(Easing.cubic),
        });
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <OffthreadVideo src={staticFile(src)} muted startFrom={startFrom} style={cropStyle(cropX, cropY, z, panelW, panelH)} />
    </div>
  );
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
  /** split panels: one crop for every cut in the panel (WP72 03: Blevins reframed under a card) */
  panelCrop?: { cropX?: number; cropY?: number };
}> = ({ feeds, cuts, fps, panelW = W, panelH = H, panelZoom, panelCrop }) => (
  <>
    {cuts.map((cut, i) => {
      const feed = feeds.find((f) => f.name === cut.feed);
      if (!feed) return null;
      const from = Math.round((cut.fromMs / 1000) * fps);
      const durationInFrames = Math.max(1, Math.round((cut.toMs / 1000) * fps) - from);
      return (
        <Sequence key={i} from={from} durationInFrames={durationInFrames}>
          <FeedShot
            src={feed.src}
            startFrom={from}
            cropX={panelCrop?.cropX ?? cut.cropX ?? feed.cropX}
            cropY={panelCrop?.cropY ?? cut.cropY ?? feed.cropY}
            zoom={panelZoom ?? cut.zoom ?? feed.zoom}
            zoomFrom={panelZoom === undefined ? cut.zoomFrom : undefined}
            zoomEaseMs={cut.zoomEaseMs}
            panelW={panelW}
            panelH={panelH}
          />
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
  /** a small square tag under the card ("BANNED NOV 23") */
  tag?: string;
  /** CSS filter on the card art (the hue turn) */
  filter?: string;
  /** horizontal distance between card centres (default by count) */
  spread?: number;
}> = ({ src, index, count, frame, fps, height, centerY, tag, filter, spread }) => {
  const enter = spring({
    frame: frame - index * 6,
    fps,
    config: { damping: 14, stiffness: 120, mass: 0.9 },
    durationInFrames: 26,
  });
  const tilts = [-7, 8, -5, 6];
  const tilt = tilts[index % tilts.length];
  const x = (index - (count - 1) / 2) * (spread ?? (count > 2 ? 210 : count === 2 ? 290 : 0));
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
          filter,
        }}
      />
      {tag ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: height + 22,
            transform: "translateX(-50%)",
            padding: "12px 26px",
            background: "#10151d",
            border: "1px solid #26303c",
            fontFamily: FAMILY,
            fontWeight: 800,
            fontSize: 40,
            letterSpacing: 5,
            color: "#ff4b4b",
            whiteSpace: "nowrap",
          }}
        >
          {tag}
        </div>
      ) : null}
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
  const speaker = (
    <SpeakerLayer feeds={feeds} cuts={cuts} fps={fps} panelW={W} panelH={660} panelZoom={insert.speakerCrop?.zoom ?? 1} panelCrop={insert.speakerCrop} />
  );
  if (insert.type === "panel") return <PanelInsert insert={insert} frame={frame} fps={fps} />;
  if (insert.type === "flip") return <FlipInsert insert={insert} frame={frame} fps={fps} speaker={speaker} />;
  if (insert.type === "stack") return <StackInsert insert={insert} frame={frame} fps={fps} speaker={speaker} />;
  if (insert.type === "takeover") {
    // isolation keeps the cards' z-indexes inside this layer so the caption
    // block (a later sibling) always stacks above them
    const pop = spring({ frame: frame - 6, fps, config: { damping: 10, stiffness: 150 }, durationInFrames: 22 });
    // the hue turn (WP72 04: Punch First goes from orange to green)
    const hueAt = Math.round(((insert.hueAtMs ?? 600) / 1000) * fps);
    const hue = insert.hueShift
      ? interpolate(frame, [hueAt, hueAt + Math.round(0.6 * fps)], [0, insert.hueShift], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) })
      : 0;
    const tagged = (insert.tags ?? []).some(Boolean);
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
            height={insert.cards.length > 1 ? (tagged ? 640 : 800) : insert.label ? 1020 : insert.text ? 980 : 1150}
            spread={tagged && insert.cards.length === 2 ? 520 : undefined}
            centerY={tagged ? 960 : insert.label ? 1000 : insert.text ? 980 : 1030}
            tag={insert.tags?.[i] || undefined}
            filter={hue ? `hue-rotate(${hue}deg) saturate(${1 + hue / 300})` : undefined}
          />
        ))}
        {insert.text ? (
          // a stat on the card (WP72 04: "+7" on Irelia, Fervent)
          <div
            style={{
              position: "absolute",
              right: 30,
              top: 1270,
              zIndex: 30,
              fontFamily: FAMILY,
              fontWeight: 800,
              fontSize: 380,
              lineHeight: 1,
              color: "#1bef19",
              transform: `scale(${0.4 + 0.6 * pop}) rotate(-6deg)`,
              opacity: Math.min(1, pop * 2),
              textShadow: "0 0 30px rgba(27,239,25,0.45), 0 14px 40px rgba(0,0,0,0.95)",
            }}
          >
            {insert.text}
          </div>
        ) : null}
        {insert.label ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 1560,
              zIndex: 30,
              transform: `translateX(-50%) scale(${0.8 + 0.2 * pop})`,
              opacity: Math.min(1, pop * 2),
              padding: "14px 30px",
              background: "#10151d",
              border: "1px solid #26303c",
              fontFamily: FAMILY,
              fontWeight: 800,
              fontSize: 46,
              letterSpacing: 6,
              color: "#ff4b4b",
              whiteSpace: "nowrap",
            }}
          >
            {insert.label}
          </div>
        ) : null}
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
              width: insert.sheetW ?? 920,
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
          <SpeakerLayer feeds={feeds} cuts={cuts} fps={fps} panelW={W} panelH={panelH} panelZoom={insert.speakerCrop?.zoom ?? 1} panelCrop={insert.speakerCrop} />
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
  boost?: { fromMs: number; toMs: number; scale: number }[];
}> = ({ captions, cuts, tMs, centerY, windowMs, boost }) => {
  const pages = useMemo(() => {
    // a boosted line also starts (and ends) a page, so it stands alone (C9 ARAM G2 03: Nack's line lands on the
    // tail of Kangas's sentence inside the same camera cut)
    const edges = (boost ?? []).flatMap((b) => [b.fromMs, b.toMs]);
    return cuts.flatMap((cut) => {
      const bounds = [cut.fromMs, ...edges.filter((e) => e > cut.fromMs && e < cut.toMs).sort((a, b) => a - b), cut.toMs];
      return bounds.slice(1).flatMap((to, i) => {
        const tokens = captions.filter((c) => c.startMs >= bounds[i] && c.startMs < to);
        if (!tokens.length) return [];
        return createTikTokStyleCaptions({
          captions: tokens,
          combineTokensWithinMilliseconds: windowMs,
        }).pages;
      });
    });
  }, [captions, cuts, windowMs, boost]);
  // where two pages overlap (a last word held over a new line), the newer page wins
  const page = pages.filter((p) => tMs >= p.startMs && tMs < p.startMs + p.durationMs).pop();
  if (!page) return null;
  // a line Sam wants played up gets bigger captions (C9 ARAM G2 03: Nack's "I have subtitles on me"); chosen by the
  // page's start, so the tail of the line before it never flashes big
  const scale = boost?.find((b) => page.startMs >= b.fromMs && page.startMs < b.toMs)?.scale ?? 1;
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
          fontSize: 64 * scale,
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

const TES_BLUE = "#11b6fb";
const TES_GREEN = "#1bef19";
const TES_GRAD = `linear-gradient(120deg, ${TES_BLUE}, ${TES_GREEN})`;

/** One cluster of the TES arrows (GenericBG2's left edge), faded into the grain, as on the Pre-Rift shorts. */
const TesArrows: React.FC<{ top: number; flip?: boolean }> = ({ top, flip }) => {
  const fadeV = "linear-gradient(180deg, transparent 0%, #000 22%, #000 72%, transparent 100%)";
  const fadeH = "linear-gradient(90deg, #000 35%, transparent 92%)";
  return (
    <div style={{ position: "absolute", top, left: flip ? W - 760 : 0, width: 760, height: 1080, opacity: 0.6,
      transform: flip ? "scale(-1, -1)" : undefined, WebkitMaskImage: fadeV, maskImage: fadeV }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", WebkitMaskImage: fadeH, maskImage: fadeH }}>
        <Img src={staticFile("brand/bg/GenericBG2.png")} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, maxWidth: "none" }} />
      </div>
    </div>
  );
};

/** An image with the green glow and edge the card-review shorts give their hero card. */
const TesGlow: React.FC<{ src: string; x: number; y: number; w: number; h?: number; r: number; rot?: number }> = ({ src, x, y, w, h, r, rot = 0 }) => (
  <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `rotate(${rot}deg)` }}>
    <div style={{ position: "absolute", inset: -8, borderRadius: r, background: TES_GREEN, filter: "blur(28px)", opacity: 0.45 }} />
    <Img src={staticFile(src)} style={{ position: h ? "absolute" : "relative", inset: 0, display: "block", width: w, height: h,
      objectFit: "cover", borderRadius: r, boxShadow: `0 26px 60px rgba(0,0,0,0.7), 0 0 0 4px ${TES_GREEN}` }} />
  </div>
);

/** The card-review thumbnail (WP69 mocks B and C): hook on top and the card
 * below with the host in a circle, or the host's face as the hero when there
 * is no card. White text, one green word, TES and WP logos at the foot. */
const TesThumbLayer: React.FC<{ thumb: ThumbCard; logoSrc: string }> = ({ thumb, logoSrc }) => {
  const card = thumb.cardSrc;
  // long hooks shrink so they keep clear of the logos at the foot (C9 ARAM G2 03: 53 characters)
  const fit = (size: number) => (thumb.text.length > 44 ? size * 0.66 : thumb.text.length > 32 ? size * 0.82 : size);
  const hook = (size: number, top: number) => (
    <div style={{ position: "absolute", top, left: 60, right: 60, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: fit(size),
      lineHeight: 1.02, letterSpacing: -1, textTransform: "uppercase", color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,0.85)" }}>
      {thumb.text.split(" ").map((w, i) => (
        <span key={i} style={{ color: thumb.accent && w.toUpperCase() === thumb.accent.toUpperCase() ? TES_GREEN : "#fff" }}>{(i ? " " : "") + w}</span>
      ))}
    </div>
  );
  return (
    <AbsoluteFill style={{ isolation: "isolate", backgroundColor: "#0b0c0d", zIndex: 60 }}>
      <Img src={staticFile("brand/bg/GenericBG3.png")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
      {/* round 4 (Sam, #150/#151/#153): the arrows sit behind the long-form layouts too */}
      {thumb.noArrows ? null : <TesArrows top={330} />}
      {thumb.noArrows ? null : <TesArrows top={760} flip />}
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 60% 38% at 50% 44%, rgba(27,239,25,0.10), rgba(0,0,0,0) 70%), linear-gradient(180deg, rgba(0,0,0,0.35), rgba(0,0,0,0) 22%, rgba(0,0,0,0) 70%, rgba(0,0,0,0.45))" }} />
      <div style={{ position: "absolute", top: 156, left: 64, right: 64, textAlign: card ? "center" : "left", fontFamily: FAMILY }}>
        <div style={{ fontWeight: 800, fontSize: 40, letterSpacing: 6, backgroundImage: TES_GRAD, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          {thumb.kicker ?? "THE WINNING POINT"}
        </div>
        {!card && thumb.topic ? (
          <div style={{ marginTop: 10, fontWeight: 800, fontSize: 40, lineHeight: 1.1, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,0.8)" }}>{thumb.topic}</div>
        ) : null}
      </div>
      {thumb.longform || thumb.heroBare ? (
        // C9 ARAM G2 round 3 (Sam): the long-form's thumbnail as a plain frame, the faces or cut-out
        // cards over its lower edge (no mat, no glow frame), no arrows; or a cut-out graphic on its own
        <>
          {thumb.longform ? (
            <Img src={staticFile(thumb.longform)} style={{ position: "absolute", left: 60, top: 330, width: 960, height: 540, objectFit: "cover",
              border: "1px solid #26303c", boxShadow: "0 30px 70px rgba(0,0,0,0.75)" }} />
          ) : null}
          {thumb.faces?.length
            ? thumb.faces.map((f, i) => (
                <Img key={f} src={staticFile(f)} style={{ position: "absolute", left: i === 0 ? 90 : 570, top: i === 0 ? 700 : 730, width: 420, height: 480, objectFit: "cover",
                  border: "6px solid #fff", boxShadow: "0 24px 60px rgba(0,0,0,0.75)", transform: `rotate(${i === 0 ? -4 : 4}deg)` }} />
              ))
            : null}
          {thumb.cards?.length
            ? thumb.cards.map((c, i, all) => {
                const n = all.length;
                const h = n > 2 ? 470 : 520;
                const off = i - (n - 1) / 2;
                return (
                  <Img key={c + i} src={staticFile(c)} style={{ position: "absolute", left: W / 2 + off * (n > 2 ? 300 : 360), top: 1010 + Math.abs(off) * 24, height: h,
                    transform: `translate(-50%, -50%) rotate(${off * 7}deg)`, filter: "drop-shadow(0 26px 40px rgba(0,0,0,0.8))", zIndex: 10 + i }} />
                );
              })
            : null}
          {thumb.heroBare ? (
            <Img src={staticFile(thumb.heroBare)} style={{ position: "absolute", left: 20, top: thumb.longform ? 640 : 360, width: W - 40,
              filter: "drop-shadow(0 26px 50px rgba(0,0,0,0.7))" }} />
          ) : null}
          {hook(104, thumb.longform ? 1330 : 1260)}
        </>
      ) : card ? (
        <>
          {hook(124, 270)}
          <TesGlow src={card} x={W / 2 - 250} y={720} w={500} r={24} rot={6} />
          {thumb.headshotSrc ? (
            <div style={{ position: "absolute", left: 90, top: 1270, width: 230, height: 230 }}>
              <div style={{ position: "absolute", inset: -5, borderRadius: "50%", background: TES_GRAD }} />
              <Img src={staticFile(thumb.headshotSrc)} style={{ position: "absolute", inset: 0, width: 230, height: 230, objectFit: "cover", borderRadius: "50%" }} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          {thumb.logos?.length === 2 ? (
            // two set logos with VS between them (WP72 01, Sam round 2)
            <>
              <Img src={staticFile(thumb.logos[0])} style={{ position: "absolute", left: W / 2 - 340, top: 380, width: 680, filter: "drop-shadow(0 10px 30px rgba(0,0,0,0.9))" }} />
              <div style={{ position: "absolute", left: 0, right: 0, top: 735, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 150,
                lineHeight: 1, color: TES_GREEN, textShadow: "0 0 30px rgba(27,239,25,0.45), 0 10px 30px rgba(0,0,0,0.9)" }}>VS</div>
              <Img src={staticFile(thumb.logos[1])} style={{ position: "absolute", left: W / 2 - 340, top: 860, width: 680, filter: "drop-shadow(0 10px 30px rgba(0,0,0,0.9))" }} />
            </>
          ) : thumb.chitOnBack ? (
            // a face-down card with a HIDDEN chit on it (WP72 06, Sam round 2)
            <>
              <div style={{ position: "absolute", left: W / 2, top: 790, transform: "translate(-50%, -50%) rotate(-6deg)", filter: "drop-shadow(0 30px 60px rgba(0,0,0,0.8))" }}>
                <CardBack h={760} />
              </div>
              <Img src={staticFile(thumb.chitOnBack)} style={{ position: "absolute", left: W / 2, top: 800, width: 640, transform: "translate(-50%, -50%) rotate(8deg)",
                filter: "drop-shadow(0 18px 26px rgba(0,0,0,0.75))" }} />
            </>
          ) : thumb.faces?.length ? (
            // the hosts side by side (a duo)
            <>
              {thumb.faces.map((f, i) => (
                <TesGlow key={f} src={f} x={i === 0 ? 70 : 560} y={i === 0 ? 470 : 520} w={450} h={560} r={30} rot={i === 0 ? -3 : 3} />
              ))}
            </>
          ) : thumb.heroImage ? (
            <TesGlow src={thumb.heroImage} x={50} y={560} w={980} h={551} r={20} rot={-2} />
          ) : thumb.headshotSrc ? (
            <TesGlow src={thumb.headshotSrc} x={W / 2 - 360} y={420} w={720} h={720} r={34} />
          ) : null}
          {hook(112, 1250)}
        </>
      )}
      <Img src={staticFile("brand/tes-logo.png")} style={{ position: "absolute", bottom: 96, left: 64, width: 200, opacity: 0.9 }} />
      {logoSrc !== "brand/tes-logo.png" ? (
        <Img src={staticFile(logoSrc)} style={{ position: "absolute", bottom: 92, right: 64, width: 190, opacity: 0.9 }} />
      ) : null}
    </AbsoluteFill>
  );
};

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
  captionBoost,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tMs = (frame / fps) * 1000;

  // bubble and fly sit over the picture and may overlap another insert; the rest
  // take the frame one at a time
  const live = inserts.filter((n) => tMs >= n.startMs && tMs < n.startMs + n.durationMs);
  const isOverlay = (n: { type: string }) => n.type === "bubble" || n.type === "fly" || n.type === "drop" || n.type === "grade";
  const overlays = live.filter(isOverlay);
  const activeInsert = live.find((n) => !isOverlay(n));
  const fullScreenInsert = activeInsert && activeInsert.type !== "sheet";
  const localFrame = (n: { startMs: number }) => frame - Math.round((n.startMs / 1000) * fps);
  // a dropped object shakes the whole picture for a moment when it lands
  const shake = overlays.filter((n) => n.type === "drop").reduce((acc, n) => {
    const s = dropShake(localFrame(n), fps);
    return { x: acc.x + s.x, y: acc.y + s.y };
  }, { x: 0, y: 0 });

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
      <AbsoluteFill style={{ transform: shake.x || shake.y ? `translate(${shake.x}px, ${shake.y}px) scale(1.03)` : undefined }}>
        <SpeakerLayer feeds={feeds} cuts={cuts} fps={fps} />
      </AbsoluteFill>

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

      {overlays.map((n, i) =>
        n.type === "bubble" ? (
          <BubbleOverlay key={`ov-${i}`} insert={n} frame={localFrame(n)} fps={fps} />
        ) : n.type === "drop" ? (
          <DropOverlay key={`ov-${i}`} insert={n} frame={localFrame(n)} fps={fps} shake={shake} />
        ) : n.type === "grade" ? (
          <GradeOverlay key={`ov-${i}`} insert={n} frame={localFrame(n)} fps={fps} />
        ) : (
          <FlyInsert key={`ov-${i}`} insert={n} frame={localFrame(n)} fps={fps} />
        )
      )}

      {live.some((n) => n.hideCaptions) ? null : <CaptionBlock
        captions={captions}
        cuts={cuts}
        tMs={tMs}
        centerY={captionY}
        windowMs={captionWindowMs}
        boost={captionBoost}
      />}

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

      {thumb && frame < THUMB_FRAMES ? (
        thumb.style === "tes" ? <TesThumbLayer thumb={thumb} logoSrc={logoSrc} /> : <ThumbLayer thumb={thumb} logoSrc={logoSrc} />
      ) : null}
    </AbsoluteFill>
  );
};
