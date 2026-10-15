// The Instagram carousel: same August 2026 announcements as the landscape
// plates, wearing TES brand colours instead of Winning Point gold.
//
// This is a still format, so there is no motion vocabulary here: every slide
// renders at frame 0 and `renderStill` samples it. That is the one structural
// difference from the landscape set, whose components animate in.
//
// Brand chrome follows the First 40 carousels: the supplied `f40/background.png`
// plate on content slides, `f40/cover-background.png` on the cover, and no arrow
// plates on content slides. It does NOT use `cover-foreground.png`, which has
// the FIRST 40 lockup baked in and belongs to that series alone. This is a news
// carousel, so it carries the plain TES wordmark instead.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { INK, INK_2, MUTED, PAGE, TES_BLUE, TES_GREEN, VIDEO_FONT } from "../../../lib/social/tokens";
import "../../fonts";
import { art } from "../art";
import type { ArtId } from "../art";
import type { SetSpec } from "../props";
import {
  COVER,
  type ContentSlide,
  LINEUP,
  OUTRO,
  PACKS,
  DRAFT,
  PLAY,
  PRODUCTS,
  SET_SLIDES,
  type SlideId,
  COLUMN,
  contentArtHeight,
  KICKER_SIZE,
  setArtHeight,
  TITLE_SIZE,
} from "./slides";

const GRADIENT = `linear-gradient(100deg, ${TES_BLUE}, ${TES_GREEN})`;
const PAD = 88;

/**
 * One vertical rhythm for every slide.
 *
 * These used to be `marginTop: "auto"`, which pinned the art block to the
 * bottom and dumped ALL the leftover height into a single gap between the
 * bullets and the image. Because the bullet count varies per slide, that gap
 * varied too, so the images sat at a different height on every slide and the
 * spacing read as accidental. Fixed gaps instead: the copy, the art and the
 * standfirst keep a constant relationship, and whatever height is left over
 * falls at the bottom of the slide where the footer already lives.
 */
const GAP = {
  /** Head to the body block. */
  head: 44,
  /** Body block to the art. */
  art: 52,
  /** Art to the standfirst. */
  kicker: 30,
} as const;

const gradientText: React.CSSProperties = {
  background: GRADIENT,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  WebkitTextFillColor: "transparent",
  color: "transparent",
};

/**
 * Every layer is an AbsoluteFill so paint order follows JSX order.
 *
 * This is not a stylistic choice: an in-flow <Img> inside an AbsoluteFill paints
 * *beneath* a positioned sibling, which is how the First 40 background silently
 * stopped rendering for an entire batch while still looking like a plausible
 * dark background. See the skill's gotchas, entry 1.
 */
const Backdrop: React.FC<{ cover?: boolean; transparent?: boolean }> = ({ cover = false, transparent = false }) => {
  if (transparent) return null;
  return (
    <>
      <AbsoluteFill style={{ backgroundColor: PAGE }} />
      <AbsoluteFill>
        <Img
          src={staticFile(cover ? "brand/f40/cover-background.png" : "brand/f40/background.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    </>
  );
};

/** Corner wordmark. Replaces the First 40 lockup, which is that series' mark. */
const TesMark: React.FC<{ width?: number }> = ({ width = 168 }) => (
  <Img
    src={staticFile("brand/tes-logo.png")}
    style={{ position: "absolute", left: PAD, bottom: 58, width, opacity: 0.92 }}
  />
);

/** Slide counter, so a reader knows there is more to swipe to. */
const Pager: React.FC<{ n: number; total: number }> = ({ n, total }) => (
  <div
    style={{
      position: "absolute",
      right: PAD,
      bottom: 66,
      fontSize: 26,
      fontWeight: 800,
      letterSpacing: 3,
      color: MUTED,
      fontVariantNumeric: "tabular-nums",
    }}
  >
    {String(n).padStart(2, "0")} / {String(total).padStart(2, "0")}
  </div>
);

/**
 * Framed article image. Sized from the recorded aspect so nothing letterboxes.
 *
 * Left-aligned, not centred: the frames vary in width because they keep their
 * source aspect, and centring made every slide's image start at a different x
 * while all the type started at the same one. Flush left puts them on the same
 * margin as the eyebrow, title, bullets and standfirst.
 */
const ArtFrame: React.FC<{ id: ArtId; width: number; maxHeight?: number }> = ({ id, width, maxHeight }) => {
  const item = art(id);
  const w = maxHeight && width / item.aspect > maxHeight ? maxHeight * item.aspect : width;
  const h = w / item.aspect;
  return (
    <div
      style={{
        width: w,
        height: h,
        borderRadius: 18,
        overflow: "hidden",
        border: `2px solid ${TES_BLUE}55`,
        backgroundColor: "#0b0b0b",
        alignSelf: "flex-start",
      }}
    >
      <Img
        src={staticFile(`riftbound-news/${item.file}`)}
        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
      />
    </div>
  );
};

const Head: React.FC<{ eyebrow: string; title: string; size?: number }> = ({
  eyebrow,
  title,
  size = TITLE_SIZE.content,
}) => (
  <div>
    <div style={{ fontSize: 27, fontWeight: 800, letterSpacing: 6, ...gradientText }}>{eyebrow}</div>
    <div style={{ fontSize: size, fontWeight: 800, color: INK, lineHeight: 1.04, marginTop: 16 }}>{title}</div>
    <div style={{ height: 7, width: 128, borderRadius: 4, background: GRADIENT, marginTop: 22 }} />
  </div>
);

const BulletRow: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
    <div
      style={{
        flex: "none",
        width: 13,
        height: 13,
        borderRadius: 999,
        background: GRADIENT,
        marginTop: 15,
      }}
    />
    <div style={{ fontSize: 34, fontWeight: 500, color: INK_2, lineHeight: 1.34 }}>{text}</div>
  </div>
);

/**
 * The line the slide wants remembered.
 *
 * Deliberately NOT a rounded box with a coloured left bar. That shape is the
 * default "callout" every UI framework ships, it reads as generated rather than
 * designed, and it was the first thing called out on review. This is a
 * standfirst instead: a hairline, then the line itself set larger and heavier
 * than the bullets above it. The emphasis comes from type, not from chrome.
 */
const Kicker: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ borderTop: "2px solid rgba(255,255,255,0.16)", paddingTop: 28 }}>
    <div style={{ fontSize: KICKER_SIZE, fontWeight: 800, color: INK, lineHeight: 1.28 }}>{children}</div>
  </div>
);

/**
 * The padded column every content slide lays out in.
 *
 * Top-aligned rather than `space-between`: with only four short bullets, a
 * distributed layout opened a band of dead grain between the copy and the art.
 * Slides pin their art block to the bottom with `marginTop: auto` instead, so
 * there is one deliberate gap rather than two accidental ones.
 */
const Slide: React.FC<{ children: React.ReactNode; n: number; total: number; center?: boolean }> = ({
  children,
  n,
  total,
  center = false,
}) => (
  <AbsoluteFill
    style={{
      padding: `${PAD}px ${PAD}px 150px`,
      display: "flex",
      flexDirection: "column",
      justifyContent: center ? "center" : "flex-start",
    }}
  >
    {children}
    <TesMark />
    <Pager n={n} total={total} />
  </AbsoluteFill>
);

// ── Slide types ─────────────────────────────────────────────────────────────

const CoverSlide: React.FC = () => (
  <AbsoluteFill style={{ padding: `${PAD}px`, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
    {/* Scrim under the copy: the arrow cluster sits top-left and the headline
        has to hold over the grain without it. */}
    <AbsoluteFill
      style={{
        background: "linear-gradient(to bottom, rgba(13,13,13,0) 34%, rgba(13,13,13,0.86) 62%, rgba(13,13,13,0.97) 100%)",
      }}
    />
    <div style={{ position: "relative", paddingBottom: 30 }}>
      <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 8, ...gradientText }}>{COVER.eyebrow}</div>
      <div style={{ fontSize: TITLE_SIZE.cover, fontWeight: 800, color: INK, lineHeight: 1.0, marginTop: 22 }}>
        {COVER.title}
      </div>
      <div style={{ height: 8, width: 168, borderRadius: 4, background: GRADIENT, margin: "34px 0 26px" }} />
      <div style={{ fontSize: 36, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>{COVER.hook}</div>
      <Img src={staticFile("brand/tes-logo.png")} style={{ width: 200, marginTop: 46, opacity: 0.95 }} />
    </div>
  </AbsoluteFill>
);

const ContentSlideView: React.FC<{ slide: ContentSlide; n: number; total: number }> = ({ slide, n, total }) => (
  <Slide n={n} total={total}>
    <Head eyebrow={slide.eyebrow} title={slide.title} />
    <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: GAP.head }}>
      {slide.bullets.map((b) => (
        <BulletRow key={b} text={b} />
      ))}
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: GAP.kicker, marginTop: GAP.art }}>
      {slide.art ? (
        <ArtFrame id={slide.art} width={COLUMN} maxHeight={contentArtHeight(slide.bullets, Boolean(slide.kicker))} />
      ) : null}
      {slide.kicker ? <Kicker>{slide.kicker}</Kicker> : null}
    </div>
  </Slide>
);

/** Set slide: the counts and dates as a board, plus one piece of the set's art. */
const SetSlideView: React.FC<{ spec: SetSpec; eyebrow: string; artId: ArtId; n: number; total: number }> = ({
  spec,
  eyebrow,
  artId,
  n,
  total,
}) => (
  <Slide n={n} total={total}>
    <Head eyebrow={`${eyebrow} · ${spec.code}`} title={spec.name} size={TITLE_SIZE.set} />
    <div style={{ display: "flex", gap: 54, margin: "38px 0 34px" }}>
      {[
        { v: String(spec.cards), l: "CARDS" },
        { v: String(spec.showcase), l: "SHOWCASE" },
      ].map((s) => (
        <div key={s.l}>
          <div style={{ fontSize: 88, fontWeight: 800, lineHeight: 1, ...gradientText }}>{s.v}</div>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 5, color: MUTED, marginTop: 10 }}>{s.l}</div>
        </div>
      ))}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 5, color: MUTED }}>RELEASE</div>
        <div style={{ fontSize: 40, fontWeight: 800, color: INK, marginTop: 10, lineHeight: 1.12 }}>{spec.release}</div>
      </div>
    </div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 34 }}>
      {spec.legends.map((legend) => (
        <div
          key={legend}
          style={{
            padding: "11px 22px",
            borderRadius: 999,
            border: `2px solid ${TES_BLUE}`,
            backgroundColor: "rgba(17,182,251,0.10)",
            fontSize: 27,
            fontWeight: 500,
            color: INK,
          }}
        >
          {legend}
        </div>
      ))}
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: GAP.kicker, marginTop: 18 }}>
      <ArtFrame id={artId} width={COLUMN} maxHeight={setArtHeight(spec.legends.length)} />
      <Kicker>{spec.hook}</Kicker>
    </div>
  </Slide>
);

const OutroSlide: React.FC<{ n: number; total: number }> = ({ n, total }) => (
  <Slide n={n} total={total} center>
    <div>
      <div style={{ fontSize: TITLE_SIZE.content, fontWeight: 800, color: INK, lineHeight: 1.02 }}>{OUTRO.title}</div>
      <div style={{ height: 8, width: 168, borderRadius: 4, background: GRADIENT, margin: "32px 0 30px" }} />
      {OUTRO.lines.map((line) => (
        <div key={line} style={{ fontSize: 38, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginBottom: 14 }}>
          {line}
        </div>
      ))}
      <div style={{ fontSize: 34, fontWeight: 800, marginTop: 34, ...gradientText }}>{OUTRO.cta}</div>
    </div>
  </Slide>
);

// ── Root ────────────────────────────────────────────────────────────────────

const TOTAL = 10;

export interface CarouselSlideProps {
  id: SlideId;
  /** Drop the plates for a true-alpha render, matching f40:transparent. */
  transparent?: boolean;
}

export const CarouselSlide: React.FC<CarouselSlideProps> = ({ id, transparent = false }) => {
  const body = () => {
    switch (id) {
      case "cover":
        return <CoverSlide />;
      case "packs":
        return <ContentSlideView slide={PACKS} n={2} total={TOTAL} />;
      case "draft":
        return <ContentSlideView slide={DRAFT} n={3} total={TOTAL} />;
      case "lineup":
        return <ContentSlideView slide={LINEUP} n={4} total={TOTAL} />;
      case "radiance":
        return <SetSlideView {...setProps(0)} n={5} total={TOTAL} />;
      case "legacy":
        return <SetSlideView {...setProps(1)} n={6} total={TOTAL} />;
      case "reckoning":
        return <SetSlideView {...setProps(2)} n={7} total={TOTAL} />;
      case "products":
        return <ContentSlideView slide={PRODUCTS} n={8} total={TOTAL} />;
      case "play":
        return <ContentSlideView slide={PLAY} n={9} total={TOTAL} />;
      case "outro":
        return <OutroSlide n={10} total={TOTAL} />;
    }
  };
  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: transparent ? undefined : PAGE }}>
      <Backdrop cover={id === "cover"} transparent={transparent} />
      {body()}
    </AbsoluteFill>
  );
};

function setProps(i: number) {
  const entry = SET_SLIDES[i];
  return { spec: entry.spec, eyebrow: entry.eyebrow, artId: entry.art };
}
