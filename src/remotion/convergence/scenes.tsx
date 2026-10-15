// The eight scenes of the Convergence #2 format explainer. Each scene is
// mounted inside its own <Sequence>, so `useCurrentFrame()` here is always
// scene-local (frame 0 = the scene's first frame).
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BAD, INK, INK_2, MUTED, TES_BLUE, TES_GREEN } from "../../lib/social/tokens";
import type { ConvergenceProps, Payout } from "./props";
import { groupOfCell, mixHex } from "./timeline";
import {
  Chip,
  Footnote,
  GRADIENT,
  GROUP_COLORS,
  GROUP_LETTERS,
  gradientText,
  money,
  ramp,
  SceneHead,
  Split,
  useCountUp,
  useExit,
  useLayout,
  usePop,
  useRise,
} from "./ui";

const SURFACE = "rgba(255,255,255,0.045)";
const HAIRLINE = "rgba(255,255,255,0.12)";

/** Every scene shares the same padded, vertically-centred column. */
const Scene: React.FC<{ duration: number; children: React.ReactNode; justify?: string }> = ({
  duration,
  children,
  justify = "center",
}) => {
  const { padX, padTop, padBottom } = useLayout();
  return (
    <AbsoluteFill
      style={{
        padding: `${padTop}px ${padX}px ${padBottom}px`,
        justifyContent: justify,
        ...useExit(duration),
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// ── 1. Title ────────────────────────────────────────────────────────────────

export const TitleScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const { landscape } = useLayout();
  // Portrait sets the wordmark flush left; landscape centres the whole card,
  // which is why the divider and logo need their alignment switched too.
  const align = landscape ? "center" : "flex-start";
  return (
    <Scene duration={duration}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: align, textAlign: landscape ? "center" : "left" }}>
        {/* 106px is the largest size at which "CONVERGENCE" still fits the
            portrait type column; landscape has room for more. */}
        <div
          style={{
            ...useRise(5),
            fontSize: landscape ? 150 : 106,
            fontWeight: 800,
            lineHeight: 1.04,
            ...gradientText,
          }}
        >
          {data.eventName}
        </div>
        <div style={{ ...useRise(11), fontSize: 44, fontWeight: 500, color: INK, marginTop: 30, letterSpacing: 1 }}>
          {data.tagline}
        </div>
        <div
          style={{
            ...useRise(17, 26),
            height: 8,
            width: 320,
            marginTop: 44,
            borderRadius: 999,
            background: GRADIENT,
          }}
        />
        <div style={{ ...useRise(24), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: 52 }}>
          The whole format, start to finish
        </div>
        <div style={{ ...useRise(30, 20), marginTop: 56, display: "flex", flexDirection: "column", alignItems: align }}>
          <Img src={staticFile("brand/tes-logo.png")} style={{ width: 300, display: "block" }} />
          <div style={{ fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 14 }}>
            Live broadcast by {data.broadcastPartner}
          </div>
        </div>
      </div>
    </Scene>
  );
};

// ── 2. The field: 256 players → four groups of 64 ───────────────────────────

const SIDE = 16;
const SPLIT_IN = 168;
const SPLIT_OUT = 214;

/** Grid metrics shrink in landscape — 1080px of height is the tight dimension. */
function useGrid() {
  const { landscape } = useLayout();
  return landscape
    ? { cell: 32, dot: 20, gapX: 48, gapY: 60, labelSize: 22 }
    : { cell: 40, dot: 24, gapX: 60, gapY: 78, labelSize: 26 };
}

const FieldDot: React.FC<{ index: number; row: number; col: number; split: number }> = ({
  index,
  row,
  col,
  split,
}) => {
  const frame = useCurrentFrame();
  const { cell, dot, gapX, gapY } = useGrid();
  const appear = ramp(frame, 12 + index * 0.3, 12 + index * 0.3 + 8);
  const group = groupOfCell(row, col, SIDE);
  return (
    <div
      style={{
        position: "absolute",
        left: col * cell + (col < SIDE / 2 ? 0 : split * gapX),
        top: row * cell + (row < SIDE / 2 ? 0 : split * gapY),
        width: dot,
        height: dot,
        borderRadius: 6,
        opacity: appear,
        transform: `scale(${0.4 + 0.6 * appear})`,
        backgroundColor: mixHex("#7f7e78", GROUP_COLORS[group], split),
      }}
    />
  );
};

const GroupLabel: React.FC<{ index: number; split: number }> = ({ index, split }) => {
  const { cell, gapX, gapY, labelSize } = useGrid();
  const qx = index % 2;
  const qy = index < 2 ? 0 : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: qx * ((SIDE / 2) * cell + split * gapX),
        top: qy * ((SIDE / 2) * cell + split * gapY) - labelSize - 14,
        width: (SIDE / 2) * cell,
        opacity: split,
        fontSize: labelSize,
        fontWeight: 800,
        letterSpacing: 4,
        color: GROUP_COLORS[index],
      }}
    >
      GROUP {GROUP_LETTERS[index]} · 64
    </div>
  );
};

export const FieldScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  const { cell, gapX, gapY } = useGrid();
  const count = useCountUp(data.playerCap, 12, 100);
  const split = interpolate(frame, [SPLIT_IN, SPLIT_OUT], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const cells = Array.from({ length: SIDE * SIDE }, (_, i) => i);

  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="STEP 01 · THE FIELD" title="Double the field." />
            <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginTop: -18 }}>
              <div style={{ fontSize: 128, fontWeight: 800, lineHeight: 1, ...gradientText }}>{count}</div>
              <div style={{ fontSize: 40, fontWeight: 500, color: INK_2 }}>
                players · {money(data.entryFeeUsd)} entry
              </div>
            </div>
          </>
        }
        body={
          <>
            <div style={{ display: "flex", justifyContent: "center", marginTop: landscape ? 26 : 74 }}>
              <div
                style={{
                  position: "relative",
                  width: SIDE * cell + split * gapX,
                  height: SIDE * cell + split * gapY,
                }}
              >
                {cells.map((i) => (
                  <FieldDot key={i} index={i} row={Math.floor(i / SIDE)} col={i % SIDE} split={split} />
                ))}
                {[0, 1, 2, 3].map((g) => (
                  <GroupLabel key={g} index={g} split={split} />
                ))}
              </div>
            </div>

            <div
              style={{
                ...useRise(SPLIT_OUT + 6),
                fontSize: 54,
                fontWeight: 800,
                color: INK,
                marginTop: landscape ? 44 : 86,
                textAlign: "center",
              }}
            >
              {data.groupCount} groups of {data.groupSize}
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", justifyContent: "center", marginTop: 30 }}>
              {data.cardPool.map((set, i) => (
                <Chip key={set} delay={112 + i * 5}>
                  {set}
                </Chip>
              ))}
            </div>
            <div style={{ textAlign: "center" }}>
              <Footnote delay={132}>Legal card pool</Footnote>
            </div>
          </>
        }
      />
    </Scene>
  );
};

// ── 3. Swiss inside your group ──────────────────────────────────────────────

const RoundChip: React.FC<{ n: number; delay: number }> = ({ n, delay }) => {
  const frame = useCurrentFrame();
  const fill = ramp(frame, delay, delay + 10);
  return (
    <div
      style={{
        flex: 1,
        height: 132,
        borderRadius: 18,
        border: `2px solid ${HAIRLINE}`,
        backgroundColor: SURFACE,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: GRADIENT,
          opacity: fill * 0.9,
          transform: `translateY(${(1 - fill) * 100}%)`,
        }}
      />
      <div style={{ position: "relative", fontSize: 46, fontWeight: 800, color: fill > 0.5 ? "#07120a" : INK }}>
        R{n}
      </div>
      <div
        style={{
          position: "relative",
          fontSize: 22,
          fontWeight: 500,
          marginTop: 4,
          color: fill > 0.5 ? "rgba(7,18,10,0.75)" : MUTED,
        }}
      >
        Bo3
      </div>
    </div>
  );
};

const TiebreakRow: React.FC<{ n: number; code: string; name: string; delay: number }> = ({
  n,
  code,
  name,
  delay,
}) => (
  <div style={{ ...useRise(delay, 26), display: "flex", alignItems: "center", gap: 20 }}>
    <div
      style={{
        width: 42,
        height: 42,
        borderRadius: 999,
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
      {n}
    </div>
    <div style={{ fontSize: 34, fontWeight: 800, color: INK, width: 130 }}>{code}</div>
    <div style={{ fontSize: 30, fontWeight: 500, color: INK_2 }}>{name}</div>
  </div>
);

export const SwissScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => (
  <Scene duration={duration}>
    <Split
      copy={
        <>
          <SceneHead eyebrow="STEP 02 · GROUP STAGE" title={`${data.swissRounds} rounds of Swiss`} />
          <div style={{ ...useRise(6), fontSize: 34, fontWeight: 500, color: INK_2, marginTop: -20, marginBottom: 34 }}>
            You only play inside your own group of {data.groupSize}.
          </div>
        </>
      }
      body={
        <>
          <div style={{ display: "flex", gap: 18 }}>
            {Array.from({ length: data.swissRounds }, (_, i) => (
              <RoundChip key={i} n={i + 1} delay={22 + i * 12} />
            ))}
          </div>

          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 38 }}>
            <Chip delay={92}>Best-of-3</Chip>
            <Chip delay={98}>{data.roundMinutes}-minute rounds</Chip>
            <Chip delay={104}>Decklists locked at R1</Chip>
          </div>

          <div
            style={{
              ...useRise(120, 30),
              marginTop: 44,
              padding: 34,
              borderRadius: 24,
              border: `2px solid ${HAIRLINE}`,
              backgroundColor: SURFACE,
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5, color: TES_BLUE, marginBottom: 26 }}>
              SAME RECORD? TIEBREAK IN THIS ORDER
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              {data.tiebreakers.map((t, i) => (
                <TiebreakRow key={t.code} n={i + 1} code={t.code} name={t.name} delay={132 + i * 8} />
              ))}
            </div>
          </div>
          <Footnote delay={168}>Tiebreakers set final Swiss standings, prize placement, and who advances.</Footnote>
        </>
      }
    />
  </Scene>
);

// ── 4. Who advances, who gets paid ──────────────────────────────────────────

const StandingRow: React.FC<{ place: number; advances: boolean; delay: number }> = ({ place, advances, delay }) => {
  const accent = advances ? TES_GREEN : INK_2;
  return (
    <div
      style={{
        ...useRise(delay, 30),
        display: "flex",
        alignItems: "center",
        gap: 22,
        height: 74,
        padding: "0 26px",
        borderRadius: 14,
        backgroundColor: advances ? "rgba(27,239,25,0.09)" : SURFACE,
        borderLeft: `6px solid ${advances ? TES_GREEN : "rgba(255,255,255,0.18)"}`,
      }}
    >
      <div style={{ fontSize: 32, fontWeight: 800, color: accent, width: 56, fontVariantNumeric: "tabular-nums" }}>
        {place}
      </div>
      <div style={{ flex: 1, height: 12, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)" }} />
      <div style={{ fontSize: 26, fontWeight: 800, color: accent, letterSpacing: 2, whiteSpace: "nowrap" }}>
        {advances ? "TOP 16 →" : "PRIZE $"}
      </div>
    </div>
  );
};

export const AdvanceScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => (
  <Scene duration={duration}>
    <Split
      copy={
        <>
          <SceneHead eyebrow="STEP 03 · CUTTING THE GROUP" title="Top 4 advance. Top 8 get paid." />
          <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: MUTED, marginTop: -22, marginBottom: 30 }}>
            Final standings in every group of {data.groupSize}
          </div>
        </>
      }
      body={
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {Array.from({ length: data.paidPerGroup }, (_, i) => (
              <StandingRow key={i} place={i + 1} advances={i < data.advancePerGroup} delay={18 + i * 7} />
            ))}
          </div>
          <div
            style={{
              ...useRise(96, 30),
              marginTop: 40,
              padding: "26px 34px",
              borderRadius: 22,
              border: `2px solid ${HAIRLINE}`,
              backgroundColor: SURFACE,
              display: "flex",
              alignItems: "center",
              gap: 22,
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              {GROUP_COLORS.map((c) => (
                <div key={c} style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: c }} />
              ))}
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, color: INK }}>
              {data.groupCount} groups × top {data.advancePerGroup} ={" "}
              <span style={gradientText}>16 qualifiers</span>
            </div>
          </div>
          <Footnote delay={112}>Finish 5th–8th and you still take home group-stage prize money.</Footnote>
        </>
      }
    />
  </Scene>
);

// ── 5. The Top 16 Championship bracket ──────────────────────────────────────

// Rows narrow as the field does, so the shape itself reads as a converging
// bracket rather than five full-width bars.
const BRACKET_ROWS = [
  { count: 16, w: 48, gap: 8, label: "TOP 16" },
  { count: 8, w: 96, gap: 14, label: "TOP 8" },
  { count: 4, w: 154, gap: 22, label: "TOP 4" },
  { count: 2, w: 260, gap: 40, label: "FINAL" },
  { count: 1, w: 360, gap: 0, label: "CHAMPION" },
];
const NODE_H = 32;
const ROW_GAP = 78;

/** Centre-x of node `i` in bracket row `r`, inside a column `bracketW` wide. */
function nodeX(r: number, i: number, bracketW: number): number {
  const { count, w, gap } = BRACKET_ROWS[r];
  const rowW = count * w + (count - 1) * gap;
  return (bracketW - rowW) / 2 + i * (w + gap) + w / 2;
}

const BracketRow: React.FC<{ rowIndex: number; y: number; appear: number; bracketW: number }> = ({
  rowIndex,
  y,
  appear,
  bracketW,
}) => {
  const { count, w } = BRACKET_ROWS[rowIndex];
  const last = rowIndex === BRACKET_ROWS.length - 1;
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={nodeX(rowIndex, i, bracketW) - w / 2}
          y={y - (1 - appear) * 14}
          width={w}
          height={NODE_H}
          rx={8}
          opacity={appear}
          fill={
            last
              ? "url(#convChampion)"
              : rowIndex === 0
                ? GROUP_COLORS[i % 4]
                : mixHex(TES_BLUE, TES_GREEN, i / Math.max(1, count - 1))
          }
        />
      ))}
    </>
  );
};

const BracketLinks: React.FC<{
  rowIndex: number;
  yTop: number;
  yBottom: number;
  appear: number;
  bracketW: number;
}> = ({ rowIndex, yTop, yBottom, appear, bracketW }) => {
  const mid = (yTop + yBottom) / 2;
  return (
    <>
      {Array.from({ length: BRACKET_ROWS[rowIndex].count }, (_, i) => {
        const x = nodeX(rowIndex, i, bracketW);
        const tx = nodeX(rowIndex + 1, Math.floor(i / 2), bracketW);
        return (
          <path
            key={i}
            d={`M ${x} ${yTop} L ${x} ${mid} L ${tx} ${mid} L ${tx} ${yBottom}`}
            stroke="rgba(255,255,255,0.3)"
            strokeWidth={2}
            fill="none"
            opacity={appear}
          />
        );
      })}
    </>
  );
};

export const BracketScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { bodyWidth } = useLayout();
  const height = (BRACKET_ROWS.length - 1) * ROW_GAP + NODE_H;
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="STEP 04 · THE CHAMPIONSHIP" title="Overall Top 16 bracket" />
            <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 44 }}>
              The top {data.advancePerGroup} from all {data.groupCount} groups meet in one bracket.
            </div>
          </>
        }
        body={
          <>
            <svg width={bodyWidth} height={height} style={{ display: "block", overflow: "visible" }}>
              <defs>
                <linearGradient id="convChampion" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor={TES_BLUE} />
                  <stop offset="100%" stopColor={TES_GREEN} />
                </linearGradient>
              </defs>
              {BRACKET_ROWS.map((row, r) => {
                const y = r * ROW_GAP;
                const appear = ramp(frame, 22 + r * 20, 22 + r * 20 + 12);
                return (
                  <g key={row.label}>
                    {r > 0 && (
                      <BracketLinks
                        rowIndex={r - 1}
                        yTop={(r - 1) * ROW_GAP + NODE_H}
                        yBottom={y}
                        appear={ramp(frame, 14 + r * 20, 14 + r * 20 + 12)}
                        bracketW={bodyWidth}
                      />
                    )}
                    <BracketRow rowIndex={r} y={y} appear={appear} bracketW={bodyWidth} />
                  </g>
                );
              })}
            </svg>

            <div
              style={{
                ...usePop(126),
                marginTop: 44,
                padding: "26px 40px",
                borderRadius: 24,
                background: GRADIENT,
                color: "#07120a",
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 6, opacity: 0.7 }}>THE TITLE</div>
              <div style={{ fontSize: 52, fontWeight: 800, marginTop: 8 }}>CONVERGENCE CHAMPION</div>
            </div>
            <div style={{ display: "flex", gap: 14, marginTop: 26, justifyContent: "center", flexWrap: "wrap" }}>
              <Chip delay={140}>Top 16 → Top 8 → Top 4 → Final</Chip>
              <Chip delay={146}>All 16 earn championship prizes</Chip>
            </div>
            <div style={{ textAlign: "center" }}>
              <Footnote delay={156}>
                Every node in the top row is a group qualifier — 4 apiece, colour-coded by group.
              </Footnote>
            </div>
          </>
        }
      />
    </Scene>
  );
};

// ── 6. Prize pool ───────────────────────────────────────────────────────────

const PayoutRow: React.FC<{ payout: Payout; delay: number }> = ({ payout, delay }) => (
  <div
    style={{
      ...useRise(delay, 20),
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      padding: "12px 0",
      borderBottom: `1px solid ${HAIRLINE}`,
      fontSize: 30,
    }}
  >
    <span style={{ fontWeight: 500, color: INK_2 }}>{payout.place}</span>
    <span style={{ fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>{money(payout.amount)}</span>
  </div>
);

const PrizePanel: React.FC<{
  title: string;
  total: string;
  subtitle: string;
  payouts: Payout[];
  delay: number;
  accent: string;
}> = ({ title, total, subtitle, payouts, delay, accent }) => (
  <div
    style={{
      ...useRise(delay, 34),
      flex: 1,
      padding: 32,
      borderRadius: 24,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: SURFACE,
    }}
  >
    <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 4, color: accent }}>{title}</div>
    <div style={{ fontSize: 66, fontWeight: 800, color: INK, marginTop: 10, lineHeight: 1 }}>{total}</div>
    <div style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 8, marginBottom: 18 }}>{subtitle}</div>
    {payouts.map((p, i) => (
      <PayoutRow key={p.place} payout={p} delay={delay + 10 + i * 5} />
    ))}
  </div>
);

export const PrizeScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const pool = useCountUp(data.prizePoolUsd, 10, 60);
  const barIn = ramp(frame, 46, 76);
  const groupShare = data.groupPoolTotalUsd / (data.groupPoolTotalUsd + data.championshipPoolUsd);
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="THE MONEY" title="Prize pool" />
            <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: -20, flexWrap: "wrap" }}>
              <div style={{ fontSize: 132, fontWeight: 800, lineHeight: 1, ...gradientText }}>{money(pool)}</div>
              <div style={{ fontSize: 32, fontWeight: 500, color: MUTED }}>up to · scales with attendance</div>
            </div>

            <div style={{ display: "flex", height: 26, borderRadius: 999, overflow: "hidden", marginTop: 34, gap: 6 }}>
              <div style={{ width: `${groupShare * 100 * barIn}%`, backgroundColor: TES_BLUE, borderRadius: 999 }} />
              <div
                style={{ width: `${(1 - groupShare) * 100 * barIn}%`, backgroundColor: TES_GREEN, borderRadius: 999 }}
              />
            </div>
          </>
        }
        body={
          <>
            <div style={{ display: "flex", gap: 24, marginTop: 34 }}>
              <PrizePanel
                title="GROUP STAGE"
                total={money(data.groupPoolTotalUsd)}
                subtitle={`${money(data.groupPoolPerGroupUsd)} in each of ${data.groupCount} groups`}
                payouts={data.groupPayouts}
                delay={62}
                accent={TES_BLUE}
              />
              <PrizePanel
                title="TOP 16 CHAMPIONSHIP"
                total={money(data.championshipPoolUsd)}
                subtitle="One shared bracket"
                payouts={data.championshipPayouts}
                delay={86}
                accent={TES_GREEN}
              />
            </div>
            <Footnote delay={150}>
              Amounts shown are the full payout structure at the {data.playerCap}-player cap.
            </Footnote>
          </>
        }
      />
    </Scene>
  );
};

// ── 7. Prizes stack ─────────────────────────────────────────────────────────

const StackPill: React.FC<{ label: string; amount: number; delay: number; accent: string }> = ({
  label,
  amount,
  delay,
  accent,
}) => (
  <div
    style={{
      ...usePop(delay),
      flex: 1,
      padding: "26px 20px",
      borderRadius: 20,
      border: `2px solid ${accent}`,
      backgroundColor: "rgba(255,255,255,0.05)",
      textAlign: "center",
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 500, color: MUTED }}>{label}</div>
    <div style={{ fontSize: 54, fontWeight: 800, color: accent, marginTop: 6 }}>{money(amount)}</div>
  </div>
);

const ExampleRow: React.FC<{ label: string; total: number; delay: number }> = ({ label, total, delay }) => (
  <div
    style={{
      ...useRise(delay, 20),
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      padding: "14px 0",
      borderBottom: `1px solid ${HAIRLINE}`,
    }}
  >
    <span style={{ fontSize: 30, fontWeight: 500, color: INK_2 }}>{label}</span>
    <span style={{ fontSize: 34, fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>
      {money(total)}
    </span>
  </div>
);

export const StackingScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const groupWin = data.groupPayouts[0];
  const champ = data.championshipPayouts[0];
  const best = groupWin.amount + champ.amount;
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="STACKING" title="Both payouts stack." />
            <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 36 }}>
              Advance and you keep your group prize on top of anything you win in the bracket.
            </div>
          </>
        }
        body={
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <StackPill label="Group winner" amount={groupWin.amount} delay={16} accent={TES_BLUE} />
              <div style={{ ...usePop(24), fontSize: 48, fontWeight: 800, color: MUTED }}>+</div>
              <StackPill label="Champion" amount={champ.amount} delay={22} accent={TES_GREEN} />
              <div style={{ ...usePop(32), fontSize: 48, fontWeight: 800, color: MUTED }}>=</div>
              <div style={{ ...usePop(38), flex: 1.1, textAlign: "center" }}>
                <div style={{ fontSize: 24, fontWeight: 500, color: MUTED }}>Top payout</div>
                <div style={{ fontSize: 76, fontWeight: 800, marginTop: 4, ...gradientText }}>{money(best)}</div>
              </div>
            </div>

            <div style={{ marginTop: 44 }}>
              {data.stackExamples.map((e, i) => (
                <ExampleRow key={e.label} label={e.label} total={e.total} delay={56 + i * 7} />
              ))}
            </div>
          </>
        }
      />
    </Scene>
  );
};

// ── 8. Check-in, rules, CTA ─────────────────────────────────────────────────

const TimeMarker: React.FC<{ time: string; label: string; hard?: boolean; delay: number }> = ({
  time,
  label,
  hard,
  delay,
}) => (
  <div style={{ ...usePop(delay), flex: 1, textAlign: "center" }}>
    <div
      style={{
        width: 22,
        height: 22,
        borderRadius: 999,
        margin: "0 auto 16px",
        backgroundColor: hard ? BAD : TES_BLUE,
      }}
    />
    <div style={{ fontSize: 40, fontWeight: 800, color: hard ? BAD : INK }}>{time}</div>
    <div style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 6 }}>{label}</div>
  </div>
);

export const LogisticsScene: React.FC<{ data: ConvergenceProps; duration: number }> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const rail = ramp(frame, 16, 64);
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="EVENT DAY" title="Check in. Lock in." />
            <div style={{ position: "relative", marginTop: 14 }}>
              <div
                style={{
                  position: "absolute",
                  left: "16%",
                  right: "16%",
                  top: 10,
                  height: 4,
                  backgroundColor: "rgba(255,255,255,0.14)",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: "16%",
                  width: `${68 * rail}%`,
                  top: 10,
                  height: 4,
                  background: GRADIENT,
                }}
              />
              <div style={{ display: "flex", position: "relative" }}>
                <TimeMarker time={data.checkInOpens} label="Check-in opens" delay={18} />
                <TimeMarker time={data.checkInCloses} label="Check-in CLOSES" hard delay={34} />
                <TimeMarker time={data.roundOneStarts} label="Round 1 begins" delay={50} />
              </div>
              <div
                style={{
                  ...useRise(58, 18),
                  textAlign: "center",
                  fontSize: 26,
                  fontWeight: 500,
                  color: MUTED,
                  marginTop: 18,
                }}
              >
                All times {data.timezone}
              </div>
            </div>

            <div
              style={{
                ...useRise(68, 26),
                marginTop: 36,
                padding: "24px 30px",
                borderRadius: 18,
                border: `2px solid rgba(208,59,59,0.5)`,
                backgroundColor: "rgba(208,59,59,0.1)",
                fontSize: 30,
                fontWeight: 500,
                color: INK,
              }}
            >
              Miss check-in and your seat may go to a waitlisted player. All entries are final and non-refundable.
            </div>
          </>
        }
        body={
          <>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 34 }}>
              <Chip delay={84}>{money(data.entryFeeUsd)} entry</Chip>
              <Chip delay={90}>Decklists required</Chip>
              <Chip delay={96}>Platform: {data.platformPartner}</Chip>
            </div>

            <div style={{ ...useRise(110), marginTop: 48 }}>
              <div style={{ fontSize: 56, fontWeight: 800, ...gradientText }}>{data.communityCta}</div>
              <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, marginTop: 12 }}>
                Pairings, standings, judge calls and player support all live there.
              </div>
            </div>

            <div style={{ ...useRise(124, 20), display: "flex", alignItems: "center", gap: 28, marginTop: 44 }}>
              <Img src={staticFile("brand/tes-logo.png")} style={{ width: 250, display: "block" }} />
              <div style={{ fontSize: 24, fontWeight: 500, color: MUTED, lineHeight: 1.5 }}>
                Live broadcast by
                <br />
                {data.broadcastPartner}
              </div>
            </div>
          </>
        }
      />
    </Scene>
  );
};
