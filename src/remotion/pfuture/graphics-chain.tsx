// The preface and chain-mechanics half of the Promising Future set: title,
// errata, who's who, the six steps, and the step-by-step chain machinery.
// Each graphic mounts in its own composition, so `useCurrentFrame()` is
// graphic-local (frame 0 = its first frame).
import React from "react";
import { INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Footnote, GRADIENT, gradientText, Split, useLayout, useRise } from "../kit/ui";
import type { PFProps } from "./props";
import { pendingPile } from "./timeline";
import {
  Callout,
  CardImg,
  ChainStack,
  Chip,
  DirectionPanel,
  OrderStrip,
  Panel,
  Scene,
  SceneHead,
  SeatChip,
  StepRow,
} from "./ui";

type G = React.FC<{ data: PFProps; duration: number }>;

// ── Title ───────────────────────────────────────────────────────────────────

export const TitleGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <div
        style={{
          display: "flex",
          flexDirection: landscape ? "row" : "column",
          alignItems: "flex-start",
          gap: landscape ? 90 : 40,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
          <div style={{ ...useRise(4, 24), fontSize: 32, fontWeight: 800, letterSpacing: 9, color: TES_BLUE }}>
            {data.titleEyebrow}
          </div>
          {data.titleLines.map((line, i) => (
            <div
              key={line}
              style={{ ...useRise(9 + i * 4), fontSize: landscape ? 128 : 110, fontWeight: 800, lineHeight: 1.02, marginTop: i ? 0 : 14, ...gradientText }}
            >
              {line}
            </div>
          ))}
          <div style={{ ...useRise(20), fontSize: 36, fontWeight: 500, color: INK, marginTop: 20, letterSpacing: 3 }}>
            {data.titleSub}
          </div>
          <div style={{ ...useRise(26, 26), height: 8, width: 320, marginTop: 36, borderRadius: 999, background: GRADIENT }} />
        </div>
        <CardImg slug={data.heroCard} width={landscape ? 340 : 300} rotate={5} delay={16} />
      </div>
    </Scene>
  );
};

// ── The errata ──────────────────────────────────────────────────────────────

export const ErrataGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="PREFACE · OFFICIAL TEXT" title="Read the card again" />
            <Panel delay={14} accent={TES_BLUE} pad={38}>
              <div style={{ fontSize: 33, fontWeight: 500, color: INK, lineHeight: 1.42 }}>
                “{data.errata}”
              </div>
            </Panel>
            <Footnote delay={44}>{data.errataNote}</Footnote>
          </>
        }
        body={
          <div style={{ display: "flex", justifyContent: "center", marginTop: landscape ? 0 : 40 }}>
            <CardImg slug={data.heroCard} width={landscape ? 400 : 320} rotate={-4} delay={22} />
          </div>
        }
      />
    </Scene>
  );
};

// ── Who's who ───────────────────────────────────────────────────────────────

export const WhoGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="PREFACE · THE CAST" title="Who's who" />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        {data.players.map((player, i) => (
          <Panel key={player.seat} delay={14 + i * 10} pad={30}>
            <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
              <SeatChip seat={player.seat} delay={16 + i * 10} size={84} />
              <div>
                <div style={{ fontSize: 40, fontWeight: 800, color: INK, lineHeight: 1.05 }}>{player.title}</div>
                <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, marginTop: 8 }}>{player.sub}</div>
                <div style={{ fontSize: 23, fontWeight: 500, color: MUTED, marginTop: 4 }}>{player.detail}</div>
              </div>
            </div>
          </Panel>
        ))}
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 36 }}>
        {data.acronyms.map((a, i) => (
          <Chip key={a.key} delay={44 + i * 8}>
            <span style={{ color: TES_BLUE, fontWeight: 800, marginRight: 12 }}>{a.key}</span>
            {a.value}
          </Chip>
        ))}
      </div>
      <div style={{ marginTop: 36, display: "flex", flexDirection: "column", gap: 18 }}>
        {data.modes.map((mode, i) => (
          <OrderStrip
            key={mode.mode}
            label={mode.mode}
            seats={mode.turnOrder}
            note={mode.note}
            delay={70 + i * 12}
            chipSize={52}
          />
        ))}
      </div>
      <Footnote delay={112}>Turn order per mode: everything below runs on it.</Footnote>
    </Scene>
  );
};

// ── The six steps ───────────────────────────────────────────────────────────

export const SixStepsGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="THE CHAIN" title="Six steps, every time" />
    <div style={{ display: "flex", flexDirection: "column", gap: 21 }}>
      {data.steps.map((step, i) => (
        <StepRow key={step.title} n={i + 1} title={step.title} detail={step.detail} delay={16 + i * 13} />
      ))}
    </div>
  </Scene>
);

// ── Step 2: banishing is revealing ──────────────────────────────────────────

export const RevealGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="STEP 2 · THE PICK" title={data.revealClaim} />
    <div style={{ ...useRise(6), fontSize: 31, fontWeight: 500, color: INK_2, marginTop: -20, marginBottom: 38, lineHeight: 1.3 }}>
      {data.revealDetail}
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {data.modes.map((mode, i) => (
        <OrderStrip key={mode.mode} label={mode.mode} seats={mode.turnOrder} delay={20 + i * 12} />
      ))}
    </div>
    <div style={{ marginTop: 36 }}>
      <Callout delay={64}>
        The Turn Player commits first, <strong>blind</strong>. Everyone after answers with that information.
      </Callout>
    </div>
    <Footnote delay={84}>Reveal order is turn order. Recycle the four you didn't pick.</Footnote>
  </Scene>
);

// ── Step 3: build the chain ─────────────────────────────────────────────────

export const BuildChainGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="STEP 3 · PENDING" title="Build the chain first" />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: landscape ? 40 : 30 }}>
        {data.modes.map((mode, i) => {
          const pile = pendingPile(mode.turnOrder);
          return (
            <div key={mode.mode} style={{ ...useRise(16 + i * 12, 28), flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 4, color: MUTED, marginBottom: 14 }}>
                {mode.mode}
              </div>
              <ChainStack items={pile} width={landscape ? 440 : 560} barHeight={56} fontScale={0.95} />
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 36 }}>
        <Callout delay={62} tone="deny">
          {data.buildChainWarning}
        </Callout>
      </div>
      <Footnote delay={82}>{data.buildChainTip}</Footnote>
    </Scene>
  );
};

// ── Step 4: triggers stack on top ───────────────────────────────────────────

export const TriggersGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="STEP 4 · PLAY-TRIGGERS" title="Triggers stack on top" />
            <div style={{ ...useRise(8), fontSize: 31, fontWeight: 500, color: INK_2, lineHeight: 1.35, marginTop: -16 }}>
              {data.triggersClaim}
            </div>
            <Footnote delay={70}>In 1v1 with the Turn Player on Lux: [B~, A~, A-Lux~]</Footnote>
          </>
        }
        body={
          <div style={{ display: "flex", alignItems: "center", gap: 44, marginTop: landscape ? 0 : 40 }}>
            <div style={{ ...useRise(24, 30), flex: 1, minWidth: 0 }}>
              <ChainStack items={data.triggersChain} width={landscape ? 520 : 560} barHeight={64} rails />
            </div>
            {data.triggersCards.map((slug) => (
              <CardImg key={slug} slug={slug} width={190} rotate={4} delay={40} />
            ))}
          </div>
        }
      />
    </Scene>
  );
};

// ── Steps 5 + 6: finalize vs resolve ────────────────────────────────────────

export const FinalizeResolveGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="STEPS 5 + 6 · THE TWO PASSES" title="Finalize up. Resolve down." />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", alignItems: "center", gap: landscape ? 36 : 30 }}>
        <DirectionPanel
          heading={data.finalize.heading}
          direction={data.finalize.direction}
          rows={data.finalize.rows}
          dir="up"
          accent={TES_BLUE}
          delay={16}
        />
        {landscape ? (
          <div style={{ ...useRise(30, 26), flex: "none" }}>
            <ChainStack items={data.directionsChain} width={380} barHeight={62} rails />
          </div>
        ) : null}
        <DirectionPanel
          heading={data.resolve.heading}
          direction={data.resolve.direction}
          rows={data.resolve.rows}
          dir="down"
          accent="#b06cff"
          delay={24}
        />
      </div>
      <div style={{ marginTop: 34 }}>
        <Callout delay={70}>{data.directionsPunch}</Callout>
      </div>
    </Scene>
  );
};
