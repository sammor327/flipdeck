// The Judge's Corner Instagram carousel — 1080×1350 slides, PNG only.
//
// Same slide grammar as First40.tsx (cover, at-a-glance board, payoff at slide
// 3, art-only collapse, outro) because that order was earned from per-slide
// engagement on the First 40 launch and nothing about a rules explainer argues
// against it. What changes is the subject: a deck becomes an episode, a card
// group becomes a ruling, and the hero on the cover is the judge rather than a
// legend cut-out. A real face in a faceless niche is the whole point of the
// franchise, so the cover is built around it.
//
// The accent is TES BlueGreen rather than the First 40 green, so the two series
// read as siblings rather than as the same post. Everything else about the
// chrome (grain plate, lockup shape, swipe prompt) is deliberately shared.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import "../fonts";
import type { JudgeNote, JudgePiece, JudgeRuling, JudgeSlideId } from "../../lib/decks/judge-shape";
import { CARD_ASPECT, fitRulings, rulingForSlide } from "../../lib/decks/judge-shape";
import { CAROUSEL_H, CAROUSEL_W } from "./timeline";
import { INK, INK_2, MUTED, TES_BLUE, VIDEO_FONT } from "../../lib/social/tokens";
import { JUDGE_PIECES_BY_SLUG } from "./judge.generated";
import { BattlefieldArt, CardArt, GRADIENT, HAIRLINE, Head, PANEL, Wordmark } from "./ui";

const PAD = 76;
/** Eyebrow + headline + its bottom margin, as laid out by Head. */
const HEAD_HEIGHT = 190;
/** The lockup row plus the padding above it. */
const FOOT_HEIGHT = 102;

const JUDGE_BG = "#0d0d0d";
const ACCENT = TES_BLUE;

/**
 * Whether the slide paints its own background. `false` drops the fill and the
 * grain so nothing opaque is drawn behind the content, which is what makes
 * renderStill emit a true-alpha PNG for compositing. Carried on context because
 * every slide renders through Frame.
 */
const BackgroundContext = React.createContext(true);

/**
 * The same 1080×1350 grain plate the First 40 slides use. It carries no First
 * 40 marks of its own (those live in logo.png and cover-foreground.png), so it
 * is the series-neutral TES plate and re-using it keeps the two carousels
 * looking like one channel.
 */
const Backdrop: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: JUDGE_BG }} />
    {/* Absolutely positioned, not just sized 100%: an in-flow <Img> paints
        BENEATH an absolutely-positioned sibling fill, which is how a whole
        batch once rendered on flat black and looked plausible. */}
    <AbsoluteFill>
      <Img src={staticFile("brand/f40/background.png")} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  </>
);

/** The TES mark is 582.6×1000 in its own viewBox. */
const ICON_ASPECT = 582.6 / 1000;

/**
 * The series lockup: the TES mark, the series name, the standing swipe prompt,
 * and the long gradient rule the First 40 lockup runs on every content slide.
 * Drawn rather than composited because Judge's Corner has no supplied lockup
 * art the way FIRST|40 does.
 */
const Lockup: React.FC<{ series: string; size?: number; arrow?: boolean }> = ({
  series,
  size = 72,
  arrow = false,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, width: "100%" }}>
    <Img
      src={staticFile("brand/tes-icon.svg")}
      style={{ height: size, width: size * ICON_ASPECT, flex: "none" }}
    />
    <div style={{ lineHeight: 1.04 }}>
      <div style={{ fontSize: size * 0.34, fontWeight: 800, color: INK, letterSpacing: 1 }}>
        {series.toUpperCase()}
      </div>
      <div style={{ fontSize: size * 0.34, fontWeight: 800, color: ACCENT, letterSpacing: 1 }}>SWIPE RIGHT</div>
    </div>
    {arrow ? (
      <div style={{ flex: 1, display: "flex", alignItems: "center", minWidth: 0, paddingLeft: size * 0.24 }}>
        <div style={{ flex: 1, height: 4, background: GRADIENT }} />
        <svg width={26} height={26} viewBox="0 0 26 26" style={{ marginLeft: -2, flex: "none" }}>
          <path d="M2 3l20 10L2 23z" fill="#1bef19" />
        </svg>
      </div>
    ) : null}
  </div>
);

/**
 * `head` is pinned to the top of the slide; `children` justify inside whatever
 * height is left, so every slide starts its title at the same height however
 * short its body is.
 */
const Frame: React.FC<{
  children: React.ReactNode;
  head?: React.ReactNode;
  footer?: React.ReactNode;
  justify?: React.CSSProperties["justifyContent"];
}> = ({ children, head, footer, justify = "flex-start" }) => {
  const background = React.useContext(BackgroundContext);
  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK }}>
      {background ? <Backdrop /> : null}
      <AbsoluteFill style={{ padding: PAD, display: "flex", flexDirection: "column" }}>
        {head ?? null}
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: justify }}>
          {children}
        </div>
        {footer ? <div style={{ paddingTop: 30 }}>{footer}</div> : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** The credential stamp. A chip, not a headline: the face is the headline. */
const Credential: React.FC<{ name: string; credential: string; size?: number }> = ({
  name,
  credential,
  size = 26,
}) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: size * 0.5, alignSelf: "flex-start" }}>
    <div
      style={{
        padding: `${size * 0.42}px ${size * 0.8}px`,
        borderRadius: 999,
        background: GRADIENT,
        color: "#07120a",
        fontSize: size,
        fontWeight: 800,
        letterSpacing: 3,
      }}
    >
      {credential.toUpperCase()}
    </div>
    <div style={{ fontSize: size * 1.1, fontWeight: 800, color: INK, letterSpacing: 1 }}>{name}</div>
  </div>
);

/**
 * A card, or a battlefield drawn the way it sits on the table. Battlefields are
 * landscape and a rules slide names them alongside normal cards, so the slot
 * has to handle both without the battlefield rendering on its side or running
 * wider than the column it sits in.
 *
 * The slot is a FIXED-WIDTH box with the art centred inside it, so a row of
 * mixed card and battlefield art still puts every copy column on the same left
 * edge. Sizing each to its own art left the two round-up rows starting their
 * text 90px apart.
 */
const ArtSlot: React.FC<{ card: JudgeNote["card"]; height: number; width: number }> = ({ card, height, width }) => (
  <div style={{ width, flex: "none", display: "flex", justifyContent: "center" }}>
    {card.type === "Battlefield" ? (
      <BattlefieldArt
        art={card.art}
        name={card.card}
        // Landscape, so the width is what binds: a battlefield drawn at a card's
        // height is half again as wide as the slot.
        height={Math.min(height * 0.72, (width * 744) / 1039)}
        rotate={!card.landscape}
        radius={12}
      />
    ) : (
      <CardArt art={card.art} name={card.card} height={height} radius={14} />
    )}
  </div>
);

// ── Slides ──────────────────────────────────────────────────────────────────

/**
 * The cover, layer by layer:
 *
 *   1. cover-background.png   the brand's arrow cluster on dark grain
 *   2. the hero image, placed per episode
 *   3. a scrim that turns opaque under the copy band
 *   4. the credential chip, the title and the hook
 *
 * A `legend` or `cutout` hero already carries its own alpha and needs nothing
 * done to it: it is drawn exactly the way a First 40 cover draws its legend,
 * sized so the body bleeds off every edge and the scrim takes the legs. The two
 * differ only in which folder they live in.
 *
 * A `portrait` hero is a rectangular still, so it gets a left-edge feather
 * doing the job the alpha does, and a near-greyscale grade so BlueGreen stays
 * the only colour on the slide.
 */
const Hero: React.FC<{ cover: JudgePiece["cover"] }> = ({ cover }) => {
  const placement: React.CSSProperties = {
    position: "absolute",
    height: cover.height,
    left: cover.left,
    top: cover.top,
    // Mirrors about the element's own centre, which is the assumption
    // cover_crop.py --flip bakes into `left`. Do not add a transform-origin
    // here without redoing that arithmetic.
    ...(cover.flip ? { transform: "scaleX(-1)" } : null),
  };
  if (cover.kind === "legend" || cover.kind === "cutout") {
    const dir = cover.kind === "legend" ? "legends" : "judge";
    return <Img src={staticFile(`${dir}/${cover.file}`)} style={placement} />;
  }
  return (
    <Img
      src={staticFile(`judge/${cover.file}`)}
      style={{
        ...placement,
        filter: "grayscale(0.82) contrast(1.06) brightness(0.92)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent 0%, #000 26%), linear-gradient(to bottom, #000 62%, transparent 100%)",
        WebkitMaskComposite: "source-in",
        maskComposite: "intersect",
      }}
    />
  );
};

const Cover: React.FC<{ piece: JudgePiece }> = ({ piece }) => (
  <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK, backgroundColor: JUDGE_BG }}>
    <AbsoluteFill>
      <Img src={staticFile("brand/f40/cover-background.png")} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Hero cover={piece.cover} />
    </AbsoluteFill>
    {/* Bottom grade. Hard enough by the copy band that white type is safe over
        whatever the webcam frame happens to contain there. */}
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg, rgba(13,13,13,0) 34%, rgba(13,13,13,0.72) 52%, rgba(13,13,13,0.97) 63%, #0d0d0d 72%)",
      }}
    />
    <AbsoluteFill
      style={{
        padding: `0 ${PAD}px ${PAD}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
        gap: 22,
      }}
    >
      <Credential name={piece.guest.name} credential={piece.guest.credential} />
      <div style={{ fontSize: 88, fontWeight: 800, lineHeight: 0.98, letterSpacing: -2 }}>{piece.title}</div>
      <div style={{ fontSize: 34, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>{piece.hook}</div>
      <div style={{ marginTop: 12 }}>
        <Lockup series={piece.series} size={68} arrow />
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

/**
 * Slide 2, the at-a-glance board. Same job as the First 40 identity slide:
 * answer "what is this and is it for me" in about a second, in fragments
 * rather than prose.
 */
const Board: React.FC<{ piece: JudgePiece }> = ({ piece }) => {
  const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
    <div
      style={{
        flex: 1,
        padding: "26px 28px",
        borderRadius: 22,
        border: `2px solid ${HAIRLINE}`,
        backgroundColor: PANEL,
      }}
    >
      <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: 4, color: MUTED }}>{label}</div>
      <div style={{ fontSize: 46, fontWeight: 800, color: ACCENT, lineHeight: 1.1, marginTop: 4 }}>{value}</div>
    </div>
  );

  return (
    <Frame footer={<Lockup series={piece.series} arrow />} justify="center">
      <div style={{ display: "flex", flexDirection: "column", gap: 62 }}>
        <div>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 7, color: ACCENT }}>
            {piece.scope.toUpperCase()}
          </div>
          <div style={{ fontSize: 100, fontWeight: 800, color: INK, lineHeight: 1, letterSpacing: -2, marginTop: 14 }}>
            {piece.board.headline}
          </div>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {piece.board.stats.map((s) => (
            <Stat key={s.label} label={s.label} value={s.value} />
          ))}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 38 }}>
          {piece.board.short.map((line) => (
            <div key={line} style={{ display: "flex", alignItems: "center", gap: 24 }}>
              <svg width={44} height={44} viewBox="0 0 24 24" style={{ flex: "none" }}>
                <path
                  d="M4 12.5l5.5 5.5L20 6.5"
                  stroke={ACCENT}
                  strokeWidth={3.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
              <div style={{ fontSize: 46, fontWeight: 800, color: INK, lineHeight: 1.16 }}>{line}</div>
            </div>
          ))}
        </div>
        {/* The credit block. Named people go on the slide rather than only in
            the caption: the credential IS the format, and Grenton credits the
            same crew twice on camera unprompted. It sits under a rule instead
            of in a panel so it reads as a footer to the board, not as a fourth
            stat. */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ height: 3, width: "100%", background: GRADIENT, opacity: 0.85 }} />
          {piece.board.credits.map((c) => (
            <div key={c.label}>
              <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: 4, color: MUTED }}>
                {c.label.toUpperCase()}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, color: INK, lineHeight: 1.24, marginTop: 5 }}>
                {c.names}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

/**
 * One ruling. The verdict is the screenshot: it sits on its own, in the accent,
 * above the explanation rather than buried in it.
 *
 * Measures and shrinks rather than trusting fixed sizes. How much a ruling
 * needs to say varies a lot between "you can steal it" and three sentences of
 * layer order, and the overflow lands on the lockup where it is easy to miss.
 */
const Ruling: React.FC<{ piece: JudgePiece; ruling: JudgeRuling; index: number }> = ({ piece, ruling, index }) => {
  const width = CAROUSEL_W - PAD * 2;
  // Solved across every ruling in the episode, not just this one, so the cards
  // do not change size as the reader swipes.
  const { artHeight, bodySize } = fitRulings(piece.rulings, {
    width,
    available: CAROUSEL_H - PAD * 2 - HEAD_HEIGHT - FOOT_HEIGHT,
    maxArt: 480,
    maxBody: 30,
  });
  // Shrink again if the row itself is wider than the slide, the same guard the
  // First 40 group block carries.
  const gap = 22;
  const perCard = (width - gap * (ruling.cards.length - 1)) / ruling.cards.length;
  const height = Math.min(artHeight, perCard / CARD_ASPECT);

  return (
    <Frame
      head={
        <Head
          eyebrow={`Ruling ${String(index + 1).padStart(2, "0")}`}
          title={ruling.question}
          accent={ACCENT}
          size={60}
        />
      }
      footer={<Lockup series={piece.series} arrow />}
      justify="space-evenly"
    >
      <div style={{ display: "flex", gap, justifyContent: "center" }}>
        {ruling.cards.map((c) => (
          <ArtSlot key={c.card} card={c} height={height} width={height * CARD_ASPECT} />
        ))}
      </div>
      <div>
        <div style={{ fontSize: 44, fontWeight: 800, color: ACCENT, lineHeight: 1.16 }}>{ruling.verdict}</div>
        {/* A quoted body is set in italic behind an accent rule and carries its
            attribution, so a reader can tell at a glance which words are Riot's
            and which are ours. Nothing else on the slide is italic. */}
        <div
          style={{
            fontSize: bodySize,
            fontWeight: 500,
            color: INK_2,
            lineHeight: 1.36,
            marginTop: 18,
            ...(ruling.source
              ? { fontStyle: "italic", borderLeft: `4px solid ${ACCENT}`, paddingLeft: 24 }
              : null),
          }}
        >
          {ruling.body}
        </div>
        {ruling.source ? (
          <div
            style={{
              fontSize: 21,
              fontWeight: 800,
              letterSpacing: 3,
              color: MUTED,
              marginTop: 16,
              paddingLeft: 28,
            }}
          >
            {ruling.source.toUpperCase()}
          </div>
        ) : null}
      </div>
    </Frame>
  );
};

/** Art column on the round-up. Wide enough for a 360px card scan. */
const ROUNDUP_ART_W = Math.round(360 * CARD_ASPECT);

/**
 * The round-up. Two rulings that each need one line, collapsed onto one slide
 * rather than given a thin slide each: the First 40 evidence is that the
 * text-heavy interior slides are the floor, and a ruling that fits in a
 * sentence does not earn a swipe of its own.
 */
const Roundup: React.FC<{ piece: JudgePiece }> = ({ piece }) => (
  <Frame
    head={<Head eyebrow={piece.roundup.eyebrow} title={piece.roundup.title} accent={ACCENT} size={58} />}
    footer={<Lockup series={piece.series} arrow />}
    justify="space-evenly"
  >
    {piece.roundup.notes.map((n) => (
      <div key={n.card.card} style={{ display: "flex", gap: 34, alignItems: "center" }}>
        <ArtSlot card={n.card} height={360} width={ROUNDUP_ART_W} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 34, fontWeight: 800, color: INK, lineHeight: 1.12 }}>{n.card.card}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: ACCENT, lineHeight: 1.2, marginTop: 12 }}>
            {n.verdict}
          </div>
          <div style={{ fontSize: 26, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginTop: 12 }}>{n.body}</div>
        </div>
      </div>
    ))}
  </Frame>
);

/**
 * The outro. The ask is the point of the whole franchise: a Level 3 judge
 * answering rules questions in the comments personally is the thing no other
 * channel in the niche can offer, so it gets the slide rather than a generic
 * follow prompt.
 */
const Outro: React.FC<{ piece: JudgePiece }> = ({ piece }) => (
  <Frame justify="center">
    <div style={{ fontSize: 46, fontWeight: 800, color: INK, lineHeight: 1.26 }}>{piece.outro.line}</div>
    <div style={{ height: 4, background: GRADIENT, margin: "40px 0", width: 220 }} />
    <div style={{ fontSize: 34, fontWeight: 500, color: INK_2, lineHeight: 1.34 }}>{piece.outro.ask}</div>
    <div style={{ marginTop: 74, display: "flex", flexDirection: "column", gap: 14 }}>
      <Wordmark size={28} />
      <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, lineHeight: 1.35 }}>
        Full breakdown on the channel · every rules update, usually within 48 hours
      </div>
      <div style={{ fontSize: 22, fontWeight: 500, color: MUTED, marginTop: 8 }}>
        {piece.series} · {piece.scope}
      </div>
    </div>
  </Frame>
);

// ── Composition ─────────────────────────────────────────────────────────────

export interface JudgeProps {
  slug: string;
  slide: JudgeSlideId;
  /** false renders the slide on a transparent canvas for compositing. */
  background?: boolean;
}

export const JudgeCarousel: React.FC<JudgeProps> = ({ slug, slide, background = true }) => {
  const piece = JUDGE_PIECES_BY_SLUG[slug];
  if (!piece) throw new Error(`no built Judge's Corner piece for "${slug}" — run npm run judge:build`);
  return (
    <BackgroundContext.Provider value={background}>
      <Slide piece={piece} slide={slide} />
    </BackgroundContext.Provider>
  );
};

const Slide: React.FC<{ piece: JudgePiece; slide: JudgeSlideId }> = ({ piece, slide }) => {
  if (slide === "cover") return <Cover piece={piece} />;
  if (slide === "board") return <Board piece={piece} />;
  if (slide === "roundup") return <Roundup piece={piece} />;
  if (slide === "outro") return <Outro piece={piece} />;
  const ruling = rulingForSlide(piece, slide);
  if (ruling) {
    return <Ruling piece={piece} ruling={ruling} index={Number(slide.split("-")[1])} />;
  }
  throw new Error(`unknown Judge's Corner slide "${slide}"`);
};
