// The deckbuilding and strategy half of the 2v2 set: the carry + support
// philosophy, the worked Yi/Yasuo example, the support and pairing menus,
// double-down, and the closing tips.
import React from "react";
import { BAD, GOOD, INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Chip, Footnote, gradientText, HAIRLINE, useLayout, useRise } from "../kit/ui";
import type { LegendRef, TwosProps } from "./props";
import {
  Callout,
  CardImg,
  CompareColumn,
  hasCard,
  LegendPlate,
  Panel,
  PARTNER,
  Scene,
  SceneHead,
  SURFACE,
  YOU,
} from "./ui";

type G = React.FC<{ data: TwosProps; duration: number }>;

// ── Carry + support ─────────────────────────────────────────────────────────

const RoleCard: React.FC<{ role: string; body: string; accent: string; delay: number }> = ({
  role,
  body,
  accent,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 34),
      flex: 1,
      minWidth: 0,
      borderRadius: 24,
      border: `2px solid ${accent}66`,
      backgroundColor: `${accent}12`,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        padding: "16px 28px",
        backgroundColor: accent,
        color: "#07120a",
        fontSize: 28,
        fontWeight: 800,
        letterSpacing: 6,
      }}
    >
      {role}
    </div>
    <div style={{ padding: "30px 30px 34px", fontSize: 30, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{body}</div>
  </div>
);

export const AdcSupportGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="DECKBUILDING · PHILOSOPHY 01" title={`The "ADC" + support pairing`} size={64} />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", alignItems: "center", gap: 22 }}>
        <RoleCard role="SUPPORT" body={data.supportBrief} accent={PARTNER} delay={18} />
        <div style={{ ...useRise(30, 16), fontSize: 56, fontWeight: 800, color: MUTED, flex: "none" }}>+</div>
        <RoleCard role="CARRY" body={data.carryBrief} accent={YOU} delay={26} />
      </div>
      <Footnote delay={54}>{data.philosophyCaveat}</Footnote>
    </Scene>
  );
};

// ── Worked example: Yi + Yasuo ──────────────────────────────────────────────

const Beat: React.FC<{ text: string; delay: number }> = ({ text, delay }) => (
  <div style={{ ...useRise(delay, 22), display: "flex", gap: 16, alignItems: "flex-start" }}>
    <div style={{ width: 10, height: 10, borderRadius: 999, backgroundColor: TES_BLUE, marginTop: 13, flex: "none" }} />
    <div style={{ fontSize: 29, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{text}</div>
  </div>
);

export const YiYasuoGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  const w = landscape ? 168 : 200;
  // The four cards the pairing actually turns on, labelled by the job each does.
  const cards: { slug?: string; caption: string; accent?: string }[] = [
    { slug: data.exampleSupport.card, caption: "SUPPORT", accent: PARTNER },
    { slug: data.exampleCarry.card, caption: "CARRY", accent: YOU },
    { slug: data.exampleEnablerCard, caption: "ENABLER" },
    { slug: data.exampleFinisherCard, caption: "FINISHER" },
  ];
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="DECKBUILDING · WORKED EXAMPLE" title="Yi + Yasuo" size={70} />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 36, alignItems: "flex-start" }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(2, ${w}px)`, gap: 18, flex: "none" }}>
          {cards.map((c, i) =>
            c.slug && hasCard(c.slug) ? (
              <CardImg
                key={c.caption}
                slug={c.slug}
                width={w}
                rotate={i % 2 ? 4 : -4}
                delay={16 + i * 7}
                accent={c.accent}
                caption={c.caption}
              />
            ) : null
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: 1, minWidth: 0, paddingTop: 4 }}>
          {data.exampleBeats.map((beat, i) => (
            <Beat key={beat} text={beat} delay={50 + i * 12} />
          ))}
          <div style={{ marginTop: 14 }}>
            <Callout delay={108}>{data.exampleFinisher}</Callout>
          </div>
          <Footnote delay={132}>{data.exampleProof}</Footnote>
        </div>
      </div>
    </Scene>
  );
};

// ── Support menu ────────────────────────────────────────────────────────────

/** A support legend as its real card, with the script's role tags beneath. */
const SupportCard: React.FC<{ legend: LegendRef; index: number; width: number }> = ({ legend, index, width }) => (
  <div style={{ flex: "none", width }}>
    <CardImg slug={legend.card as string} width={width} rotate={index % 2 ? 3 : -3} delay={18 + index * 10} />
    <div style={{ ...useRise(30 + index * 10, 18), marginTop: 16 }}>
      <div style={{ fontSize: 30, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{legend.name}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 10 }}>
        {legend.tags.map((tag) => (
          <div
            key={tag}
            style={{
              padding: "5px 12px",
              borderRadius: 999,
              border: `1.5px solid ${PARTNER}66`,
              fontSize: 19,
              fontWeight: 500,
              color: INK_2,
              whiteSpace: "nowrap",
            }}
          >
            {tag}
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const SupportMenuGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="DECKBUILDING · THE SUPPORT SEAT" title="Who does this job well" size={66} />
      <div
        style={{
          display: "flex",
          flexWrap: landscape ? "nowrap" : "wrap",
          gap: landscape ? 18 : 20,
        }}
      >
        {data.supports.map((legend, i) =>
          legend.card && hasCard(legend.card) ? (
            <SupportCard key={legend.name} legend={legend} index={i} width={landscape ? 268 : 300} />
          ) : (
            <LegendPlate key={legend.name} legend={legend} accent={PARTNER} delay={18 + i * 10} width={landscape ? 268 : 300} />
          )
        )}
      </div>
      <div style={{ marginTop: 36 }}>
        <Callout delay={68}>{data.supportDomainNote}</Callout>
      </div>
    </Scene>
  );
};

// ── Carry pairings ──────────────────────────────────────────────────────────

const PairingRow: React.FC<{ carry: string; support: string; payoff: string; card?: string; delay: number }> = ({
  carry,
  support,
  payoff,
  card,
  delay,
}) => {
  const { landscape } = useLayout();
  return (
    <div
      style={{
        ...useRise(delay, 24),
        display: "flex",
        flexDirection: landscape ? "row" : "column",
        alignItems: landscape ? "center" : "flex-start",
        gap: landscape ? 20 : 10,
        padding: "14px 26px",
        borderRadius: 18,
        border: `2px solid ${HAIRLINE}`,
        backgroundColor: SURFACE,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, flex: "none", width: landscape ? 560 : "auto" }}>
        {card && hasCard(card) ? <CardImg slug={card} width={94} delay={delay + 4} /> : null}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 29, fontWeight: 800, color: YOU, whiteSpace: "nowrap" }}>{carry}</div>
          <div style={{ fontSize: 24, fontWeight: 500, color: MUTED }}>+</div>
          <div style={{ fontSize: 29, fontWeight: 800, color: PARTNER, whiteSpace: "nowrap" }}>{support}</div>
        </div>
      </div>
      <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, lineHeight: 1.28 }}>{payoff}</div>
    </div>
  );
};

export const PairingsGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="DECKBUILDING · CARRIES" title="Pairings to steal" size={72} />
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {data.pairings.map((p, i) => (
        <PairingRow key={p.carry} {...p} delay={18 + i * 12} />
      ))}
    </div>
    <Footnote delay={80}>The carry completes a gameplan the support enables or protects.</Footnote>
  </Scene>
);

// ── Double down ─────────────────────────────────────────────────────────────

export const DoubleDownGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="DECKBUILDING · PHILOSOPHY 02" title="Double down" size={70} />
      <div style={{ ...useRise(6), fontSize: 30, fontWeight: 500, color: INK_2, marginTop: -26, marginBottom: 30 }}>
        {data.doubleDownBrief}
      </div>
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 22 }}>
        <CompareColumn heading="UPSIDE" items={data.doubleDownUpside} accent={GOOD} delay={20} icon="tick" />
        <CompareColumn heading="DOWNSIDE" items={data.doubleDownDownside} accent={BAD} delay={28} icon="cross" />
      </div>
      <div style={{ marginTop: 26 }}>
        <Panel delay={70} pad={24}>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ display: "flex", gap: 10, flex: "none" }}>
              {data.doubleDownExample.cardSlugs.filter(hasCard).map((slug, i) => (
                <CardImg key={slug} slug={slug} width={92} rotate={i % 2 ? 3 : -3} delay={80 + i * 6} />
              ))}
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 30, fontWeight: 800, ...gradientText }}>{data.doubleDownExample.name}</div>
              <div style={{ fontSize: 26, fontWeight: 500, color: INK_2, marginTop: 10, lineHeight: 1.3 }}>
                {data.doubleDownExample.how}
              </div>
            </div>
          </div>
        </Panel>
      </div>
      <Footnote delay={110}>{data.doubleDownExample.weakness}</Footnote>
    </Scene>
  );
};

// ── We ball ─────────────────────────────────────────────────────────────────

export const WeBallGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <div style={{ textAlign: landscape ? "center" : "left" }}>
        <div style={{ ...useRise(4, 24), fontSize: 32, fontWeight: 800, letterSpacing: 10, color: TES_BLUE }}>
          DECKBUILDING · PHILOSOPHY 03
        </div>
        <div
          style={{
            ...useRise(10),
            fontSize: landscape ? 132 : 96,
            fontWeight: 800,
            lineHeight: 1.02,
            marginTop: 22,
            ...gradientText,
          }}
        >
          {data.weBallHeadline}
        </div>
        <div
          style={{
            ...useRise(22),
            fontSize: 36,
            fontWeight: 500,
            color: INK,
            marginTop: 34,
            lineHeight: 1.32,
            maxWidth: landscape ? 1200 : "100%",
            marginLeft: landscape ? "auto" : 0,
            marginRight: landscape ? "auto" : 0,
          }}
        >
          {data.weBallBody}
        </div>
      </div>
    </Scene>
  );
};

// ── Tips and tricks ─────────────────────────────────────────────────────────

const TipCard: React.FC<{ n: number; title: string; detail: string; cards?: string[]; delay: number }> = ({
  n,
  title,
  detail,
  cards,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 28),
      flex: "1 1 46%",
      minWidth: 0,
      padding: "24px 30px",
      borderRadius: 22,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: SURFACE,
    }}
  >
    <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 4, color: TES_BLUE }}>0{n}</div>
    <div style={{ fontSize: 33, fontWeight: 800, color: INK, marginTop: 8, lineHeight: 1.12 }}>{title}</div>
    <div style={{ fontSize: 25, fontWeight: 500, color: INK_2, marginTop: 10, lineHeight: 1.3 }}>{detail}</div>
    {cards?.some(hasCard) ? (
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        {cards.filter(hasCard).map((slug, i) => (
          <CardImg key={slug} slug={slug} width={116} rotate={i % 2 ? 3 : -3} delay={delay + 14 + i * 5} />
        ))}
      </div>
    ) : null}
  </div>
);

export const TipsGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="BEFORE YOU PLAY" title="Four things that win games" size={68} />
    <div style={{ display: "flex", flexWrap: "wrap", gap: 18 }}>
      {data.tips.map((tip, i) => (
        <TipCard key={tip.title} n={i + 1} title={tip.title} detail={tip.detail} cards={tip.cards} delay={18 + i * 12} />
      ))}
    </div>
  </Scene>
);
