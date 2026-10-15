// The 60-second vertical explainer. Same argument as the carousel, same blocks
// from ui.tsx, paced across nine beats (see timeline.ts) — so a viewer who sees
// the Reel and then the carousel gets one guide told twice, not two guides.
import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import "../fonts";
import type { BeginnerPiece } from "../../lib/decks/shape";
import { INK, INK_2, MUTED, PAGE, VIDEO_FONT } from "../../lib/social/tokens";
import { PIECE_BY_SLUG } from "./pieces.generated";
import { BEATS, sequenceWindow, SHORT_H, SHORT_W } from "./timeline";
import {
  accentOf,
  Backdrop,
  Badge,
  CardArt,
  Credit,
  DomainChips,
  GroupHeading,
  HAIRLINE,
  Head,
  ListRow,
  money,
  PANEL,
  Pip,
  RulesPlate,
  Step,
  Wordmark,
} from "./ui";

const PAD = 84;
/** Frames a beat spends fading/drifting out at its tail. */
const OUT = 12;

/** Fade + rise on a no-overshoot spring — the house motion for every piece. */
function useRise(delay: number, distance = 44): React.CSSProperties {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return { opacity: s, transform: `translateY(${(1 - s) * distance}px)` };
}

/** Count-up, so a number lands rather than simply appearing. */
function useCountUp(target: number, from: number, to: number): number {
  const frame = useCurrentFrame();
  return target * interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
}

const Beat: React.FC<{ duration: number; children: React.ReactNode; justify?: string }> = ({
  duration,
  children,
  justify = "center",
}) => {
  const frame = useCurrentFrame();
  const opts = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
  return (
    <AbsoluteFill
      style={{
        padding: `${PAD}px ${PAD}px ${PAD + 40}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: justify,
        opacity: interpolate(frame, [duration - OUT, duration - 1], [1, 0], opts),
        transform: `translateY(${interpolate(frame, [duration - OUT, duration - 1], [0, -34], opts)}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const Hook: React.FC<{ piece: BeginnerPiece; accent: string; duration: number }> = ({ piece, accent, duration }) => (
  <Beat duration={duration}>
    <div style={useRise(0, 30)}>
      <Badge text="BEGINNER'S GUIDE" color={accent} size={34} />
    </div>
    <div style={{ ...useRise(4), fontSize: 190, fontWeight: 800, lineHeight: 0.92, marginTop: 28, letterSpacing: -3 }}>
      {piece.name}
    </div>
    <div style={{ ...useRise(8), marginTop: 26 }}>
      <DomainChips domains={piece.domains} size={34} />
    </div>
    {piece.tagline ? (
      <div style={{ ...useRise(13), fontSize: 52, fontWeight: 800, color: INK, lineHeight: 1.22, marginTop: 48 }}>
        {piece.tagline}
      </div>
    ) : null}
    <div style={{ ...useRise(18), display: "flex", gap: 44, marginTop: 46 }}>
      {piece.difficulty ? (
        <div>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5, color: MUTED }}>DIFFICULTY</div>
          <div style={{ fontSize: 66, fontWeight: 800, color: accent }}>{piece.difficulty}</div>
        </div>
      ) : null}
      <div>
        <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5, color: MUTED }}>COST TO BUILD</div>
        <div style={{ fontSize: 66, fontWeight: 800, color: accent }}>{money(piece.price.total)}</div>
      </div>
    </div>
  </Beat>
);

const LegendBeat: React.FC<{ piece: BeginnerPiece; accent: string; duration: number }> = ({ piece, accent, duration }) => (
  <Beat duration={duration}>
    <div style={useRise(0, 26)}>
      <Head eyebrow="Your legend" title={piece.legend.card} accent={accent} size={62} />
    </div>
    <div style={{ ...useRise(5), display: "flex", justifyContent: "center", marginBottom: 34 }}>
      <CardArt art={piece.legend.art} name={piece.legend.card} height={620} />
    </div>
    <div style={{ ...useRise(11), fontSize: 40, fontWeight: 500, color: INK, lineHeight: 1.32 }}>
      {piece.legendPlain}
    </div>
  </Beat>
);

const PlanBeat: React.FC<{ piece: BeginnerPiece; accent: string; duration: number }> = ({ piece, accent, duration }) => (
  <Beat duration={duration}>
    <div style={useRise(0, 26)}>
      <Head eyebrow="How it wins" title={`Playing ${piece.name}`} accent={accent} size={72} />
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 44 }}>
      {piece.plan.map((step, i) => (
        <div key={step} style={useRise(6 + i * 8)}>
          <Step n={i + 1} accent={accent} size={42}>
            {step}
          </Step>
        </div>
      ))}
    </div>
  </Beat>
);

const KeyCard: React.FC<{ piece: BeginnerPiece; accent: string; index: number; duration: number }> = ({
  piece,
  accent,
  index,
  duration,
}) => {
  const card = piece.keyCards[index];
  if (!card) return null;
  return (
    <Beat duration={duration}>
      <div style={useRise(0, 26)}>
        <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 7, color: accent }}>
          KEY CARD {index + 1} / {piece.keyCards.length}
        </div>
      </div>
      <div style={{ ...useRise(3), display: "flex", justifyContent: "center", marginTop: 28 }}>
        <CardArt art={card.art} name={card.card} height={700} />
      </div>
      <div style={{ ...useRise(8), display: "flex", alignItems: "center", gap: 18, marginTop: 34 }}>
        <Pip value={card.energy} size={52} accent={accent} />
        <div style={{ fontSize: 50, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{card.card}</div>
      </div>
      {card.note ? (
        <div style={{ ...useRise(13), fontSize: 37, fontWeight: 500, color: INK_2, lineHeight: 1.34, marginTop: 20 }}>
          {card.note}
        </div>
      ) : null}
    </Beat>
  );
};

const ListBeat: React.FC<{ piece: BeginnerPiece; accent: string; duration: number }> = ({ piece, accent, duration }) => {
  const groups = piece.list;
  const half = Math.ceil(groups.reduce((t, g) => t + g.cards.length + 2, 0) / 2);
  const left: typeof groups = [];
  const right: typeof groups = [];
  let acc = 0;
  for (const g of groups) {
    (acc < half ? left : right).push(g);
    acc += g.cards.length + 2;
  }
  const Column: React.FC<{ groups: typeof left; delay: number }> = ({ groups, delay }) => (
    <div style={{ ...useRise(delay), flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 26 }}>
      {groups.map((g) => (
        <div key={g.group}>
          <GroupHeading count={g.cards.reduce((t, c) => t + c.qty, 0)} accent={accent}>
            {g.group}
          </GroupHeading>
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {g.cards.map((c) => (
              <ListRow key={c.card} card={c} size={27} accent={accent} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <Beat duration={duration}>
      <div style={useRise(0, 26)}>
        <Head eyebrow="The full list" title={`${piece.mainCount} cards`} accent={accent} size={62} />
      </div>
      <div style={{ display: "flex", gap: 34 }}>
        <Column groups={left} delay={5} />
        <Column groups={right} delay={9} />
      </div>
    </Beat>
  );
};

const Outro: React.FC<{ piece: BeginnerPiece; accent: string; duration: number }> = ({ piece, accent, duration }) => (
  <Beat duration={duration}>
    <div style={useRise(0, 26)}>
      <Head eyebrow="Cost to build" title="Cheapest printing, every card" accent={accent} size={56} />
    </div>
    <div style={{ ...useRise(4), fontSize: 168, fontWeight: 800, lineHeight: 1, color: accent }}>
      {money(useCountUp(piece.price.total, 6, 34))}
    </div>
    {piece.tips[0] ? (
      <div
        style={{
          ...useRise(14),
          marginTop: 46,
          padding: 32,
          borderRadius: 24,
          border: `2px solid ${HAIRLINE}`,
          backgroundColor: PANEL,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 5, color: MUTED, marginBottom: 12 }}>
          FIRST-GAME TIP
        </div>
        <div style={{ fontSize: 36, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{piece.tips[0]}</div>
      </div>
    ) : null}
    <div style={{ ...useRise(22), marginTop: 54, display: "flex", flexDirection: "column", gap: 16 }}>
      <Wordmark size={34} />
      <div style={{ fontSize: 32, fontWeight: 500, color: INK_2 }}>Full guide and prices in the carousel</div>
      <Credit size={24} />
    </div>
  </Beat>
);

export interface DeckShortProps {
  slug: string;
}

export const DeckShort: React.FC<DeckShortProps> = ({ slug }) => {
  const piece = PIECE_BY_SLUG[slug];
  if (!piece) throw new Error(`no built deck guide for "${slug}" — run npm run decks:build`);
  const accent = accentOf(piece.domains);

  return (
    <AbsoluteFill style={{ backgroundColor: PAGE, fontFamily: VIDEO_FONT, color: INK }}>
      <Backdrop width={SHORT_W} height={SHORT_H} />
      {BEATS.map((beat, i) => {
        // Windows overlap by BEAT_OVERLAP so each boundary cross-fades.
        const { from, durationInFrames: duration } = sequenceWindow(i);
        return (
          <Sequence key={beat.id} from={from} durationInFrames={duration}>
            {beat.id === "hook" ? <Hook piece={piece} accent={accent} duration={duration} /> : null}
            {beat.id === "legend" ? <LegendBeat piece={piece} accent={accent} duration={duration} /> : null}
            {beat.id === "plan" ? <PlanBeat piece={piece} accent={accent} duration={duration} /> : null}
            {beat.keyIndex != null ? (
              <KeyCard piece={piece} accent={accent} index={beat.keyIndex} duration={duration} />
            ) : null}
            {beat.id === "list" ? <ListBeat piece={piece} accent={accent} duration={duration} /> : null}
            {beat.id === "outro" ? <Outro piece={piece} accent={accent} duration={duration} /> : null}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
