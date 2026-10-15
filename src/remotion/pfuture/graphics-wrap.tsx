// The wrap half of the Promising Future set: the strategy matrix, the tl;dr
// cheat card, the FAQ and the "judge's nightmare" closer.
import React from "react";
import { BAD, GOOD, INK, INK_2, TES_BLUE } from "../../lib/social/tokens";
import { Footnote, GRADIENT, gradientText, useLayout, useRise } from "../kit/ui";
import type { PFProps, StrategyColumn, TldrColumn } from "./props";
import { Bullet, Callout, CardFan, Cross, PANEL, Scene, SceneHead, Tick } from "./ui";

type G = React.FC<{ data: PFProps; duration: number }>;

// ── Strategy ────────────────────────────────────────────────────────────────

const StrategyColumnView: React.FC<{ column: StrategyColumn; accent: string; delay: number }> = ({
  column,
  accent,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 32),
      flex: 1,
      minWidth: 0,
      padding: 32,
      borderRadius: 24,
      border: `2px solid ${accent}55`,
      backgroundColor: PANEL,
    }}
  >
    <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: 4, color: accent }}>{column.heading}</div>
    <div style={{ fontSize: 26, fontWeight: 500, color: INK_2, marginTop: 8 }}>{column.sub}</div>
    <div style={{ height: 2, backgroundColor: `${accent}44`, margin: "22px 0" }} />
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {column.rows.map((row, i) => {
        const Icon = row.tone === "allow" ? Tick : Cross;
        return (
          <div key={row.text} style={{ ...useRise(delay + 10 + i * 6, 18), display: "flex", gap: 14, alignItems: "flex-start" }}>
            <div style={{ marginTop: 4 }}>
              <Icon size={28} color={row.tone === "allow" ? GOOD : BAD} />
            </div>
            <div style={{ fontSize: 27, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{row.text}</div>
          </div>
        );
      })}
    </div>
  </div>
);

export const StrategyGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="STRATEGY" title="Who controls what" />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        <StrategyColumnView column={data.strategy[0]} accent={TES_BLUE} delay={16} />
        <StrategyColumnView column={data.strategy[1]} accent="#b06cff" delay={26} />
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 30, marginTop: 32 }}>
        <CardFan slugs={data.strategyCards} width={132} overlap={44} delay={54} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 6, minWidth: 0 }}>
          {data.strategyNotes.map((note, i) => (
            <div key={note} style={{ ...useRise(60 + i * 8, 18), display: "flex", gap: 12, alignItems: "flex-start" }}>
              <div style={{ marginTop: 3 }}>
                <Bullet size={24} />
              </div>
              <div style={{ fontSize: 25, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>{note}</div>
            </div>
          ))}
        </div>
      </div>
      <Footnote delay={92}>The only time a judge will give you strategic advice.</Footnote>
    </Scene>
  );
};

// ── Tl;dr ───────────────────────────────────────────────────────────────────

const TldrColumnView: React.FC<{ column: TldrColumn; accent: string; delay: number }> = ({ column, accent, delay }) => (
  <div
    style={{
      ...useRise(delay, 32),
      flex: 1,
      minWidth: 0,
      borderRadius: 24,
      border: `2px solid ${accent}55`,
      backgroundColor: PANEL,
      overflow: "hidden",
    }}
  >
    <div style={{ padding: "16px 28px", backgroundColor: accent, color: "#07120a" }}>
      <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: 3 }}>{column.heading}</span>
      <span style={{ fontSize: 24, fontWeight: 800, marginLeft: 18, opacity: 0.8 }}>{column.sub}</span>
    </div>
    <div style={{ padding: "26px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
      {column.rows.map((row, i) => (
        <div key={row} style={{ ...useRise(delay + 10 + i * 6, 18), display: "flex", gap: 12, alignItems: "flex-start" }}>
          <div style={{ marginTop: 4 }}>
            <Bullet size={24} color={accent} />
          </div>
          <div style={{ fontSize: 29, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{row}</div>
        </div>
      ))}
    </div>
  </div>
);

export const TldrGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="TL;DR" title="The whole article on one card" />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        <TldrColumnView column={data.tldr[0]} accent={TES_BLUE} delay={16} />
        <TldrColumnView column={data.tldr[1]} accent="#b06cff" delay={26} />
      </div>
      <div style={{ marginTop: 34 }}>
        <Callout delay={58}>{data.tldrCallout}</Callout>
      </div>
    </Scene>
  );
};

// ── FAQ ─────────────────────────────────────────────────────────────────────

export const FaqGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="FAQ" title="Table questions, judge answers" />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "1fr 1fr" : "1fr",
          gap: 22,
        }}
      >
        {data.faqs.map((faq, i) => (
          <div
            key={faq.q}
            style={{
              ...useRise(16 + i * 9, 26),
              padding: "26px 28px",
              borderRadius: 22,
              border: `2px solid rgba(255,255,255,0.12)`,
              backgroundColor: PANEL,
            }}
          >
            <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: GRADIENT,
                  color: "#07120a",
                  fontSize: 24,
                  fontWeight: 800,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: "none",
                }}
              >
                Q
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 29, fontWeight: 800, color: INK, lineHeight: 1.22 }}>{faq.q}</div>
                <div style={{ fontSize: 25, fontWeight: 500, color: INK_2, marginTop: 10, lineHeight: 1.32 }}>{faq.a}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <Footnote delay={64}>{data.faqFootnote}</Footnote>
    </Scene>
  );
};

// ── Super tl;dr ─────────────────────────────────────────────────────────────

export const NightmareGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div style={{ ...useRise(4, 24), fontSize: 32, fontWeight: 800, letterSpacing: 9, color: TES_BLUE }}>
          {data.nightmareEyebrow}
        </div>
        <div
          style={{
            ...useRise(10),
            fontSize: landscape ? 128 : 100,
            fontWeight: 800,
            lineHeight: 1.04,
            marginTop: 16,
            maxWidth: landscape ? 1500 : undefined,
            ...gradientText,
          }}
        >
          {data.nightmareTitle}
        </div>
        <div style={{ ...useRise(20), fontSize: 36, fontWeight: 500, color: INK, marginTop: 24, letterSpacing: 1 }}>
          {data.nightmareSub}
        </div>
      </div>
    </Scene>
  );
};
