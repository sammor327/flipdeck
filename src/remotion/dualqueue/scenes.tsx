// The ten scenes of the Dual Queue 2v2 format explainer. Each scene is mounted
// inside its own <Sequence>, so `useCurrentFrame()` here is always scene-local
// (frame 0 = the scene's first frame).
//
// A note on what these scenes will and won't assert: the announcement names
// exactly one legend pairing (Master Yi + Yasuo, both Calm). Every other
// legend→domain mapping is absent from the source, so the legal-team scene is
// built from bare domains and labelled LEGEND A / LEGEND B rather than naming
// legends we'd be guessing at — a wrong mapping here would send someone to the
// event with an illegal team.
import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { INK, INK_2, MUTED, TES_BLUE, TES_GREEN } from "../../lib/social/tokens";
import { DOMAINS, type DualQueueProps, type Payout, type TimingColumn } from "./props";
import { cutLadder, legalDomainConfigurations, uncoveredDomains } from "./timeline";
import {
  Chip,
  DOMAIN_COLORS,
  DomainToken,
  Footnote,
  GRADIENT,
  Panel,
  Scene,
  SceneHead,
  Split,
  Verdict,
  gradientText,
  money,
  ramp,
  useCountUp,
  useLayout,
  usePop,
  useRise,
} from "./ui";

type SceneProps = { data: DualQueueProps; duration: number };

const HAIRLINE = "rgba(255,255,255,0.12)";

// ── 1. Title ────────────────────────────────────────────────────────────────

export const TitleScene: React.FC<SceneProps> = ({ data, duration }) => {
  const { landscape } = useLayout();
  const align = landscape ? "center" : "flex-start";
  return (
    <Scene duration={duration}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: align,
          textAlign: landscape ? "center" : "left",
        }}
      >
        <div style={{ ...useRise(3, 24), fontSize: 30, fontWeight: 800, letterSpacing: 7, color: TES_BLUE }}>
          {data.host}
        </div>
        {/* 132px is the largest size at which "DUAL QUEUE" still holds one
            line in the portrait type column. */}
        <div
          style={{
            ...useRise(6),
            fontSize: landscape ? 170 : 132,
            fontWeight: 800,
            lineHeight: 1.02,
            marginTop: 18,
            ...gradientText,
          }}
        >
          {data.eventName}
        </div>
        <div style={{ ...useRise(12), fontSize: 40, fontWeight: 500, color: INK, marginTop: 26, letterSpacing: 1 }}>
          {data.tagline}
        </div>
        <div
          style={{ ...useRise(18, 26), height: 8, width: 320, marginTop: 42, borderRadius: 999, background: GRADIENT }}
        />
        <div
          style={{
            display: "flex",
            gap: 14,
            marginTop: 46,
            flexWrap: "wrap",
            justifyContent: landscape ? "center" : "flex-start",
          }}
        >
          <Chip delay={26} accent={TES_GREEN}>{money(data.prizePoolUsd)} GUARANTEED</Chip>
          <Chip delay={32}>{data.teamCap} TEAMS</Chip>
          <Chip delay={38}>{data.dateLine}</Chip>
        </div>
        <div style={{ ...useRise(46, 20), marginTop: 52, display: "flex", flexDirection: "column", alignItems: align }}>
          <Img src={staticFile("brand/tes-logo.png")} style={{ width: 280, display: "block" }} />
          <div style={{ fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 14 }}>Format explainer</div>
        </div>
      </div>
    </Scene>
  );
};

// ── 2. The basics: when, how much, how many ─────────────────────────────────

const ClockCell: React.FC<{ city: string; time: string; host?: boolean; delay: number }> = ({
  city,
  time,
  host,
  delay,
}) => (
  <div style={{ ...useRise(delay, 24), flex: 1, minWidth: 0 }}>
    {/* "LOS ANGELES" is the width-setting label — keep it off the panel edge. */}
    <div
      style={{
        fontSize: 19,
        fontWeight: 800,
        letterSpacing: 2,
        color: host ? TES_BLUE : MUTED,
        whiteSpace: "nowrap",
      }}
    >
      {city}
    </div>
    <div
      style={{
        fontSize: 46,
        fontWeight: 800,
        color: host ? TES_BLUE : INK,
        marginTop: 6,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {time}
    </div>
  </div>
);

export const BasicsScene: React.FC<SceneProps> = ({ data, duration }) => (
  <Scene duration={duration}>
    <Split
      copy={
        <>
          <SceneHead eyebrow="THE EVENT" title={data.dateLine} />
          <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 40 }}>
            One start time, five clocks. Helsinki is the host.
          </div>
        </>
      }
      body={
        <>
          <Panel delay={12} pad={30}>
            <div style={{ display: "flex", gap: 16 }}>
              {data.clocks.map((c, i) => (
                <ClockCell key={c.city} city={c.city} time={c.time} host={c.host} delay={18 + i * 5} />
              ))}
            </div>
          </Panel>

          <div style={{ display: "flex", gap: 14, marginTop: 34, flexWrap: "wrap" }}>
            <Chip delay={54}>{data.teamCap} TEAMS · {data.playerCap} PLAYERS</Chip>
            <Chip delay={60}>{money(data.entryFeeUsd)} PER TEAM</Chip>
            <Chip delay={66} accent={TES_GREEN}>{money(data.prizePoolUsd)} GUARANTEED</Chip>
            <Chip delay={72}>{data.matchFormat}</Chip>
            <Chip delay={78}>SETS THROUGH {data.latestSet}</Chip>
          </div>

          <Footnote delay={92}>
            Entry is non-refundable and non-transferable. Cap is {data.teamCap} teams.
          </Footnote>
        </>
      }
    />
  </Scene>
);

// ── 3. The rule: four unique domains ────────────────────────────────────────

/** A legend's plate — a neutral slab that its two domains sit inside. */
const LegendPlate: React.FC<{
  label: string;
  domains: readonly string[];
  delay: number;
  tokenDelay: number;
}> = ({ label, domains, delay, tokenDelay }) => (
  <div
    style={{
      ...useRise(delay, 26),
      flex: 1,
      padding: 26,
      borderRadius: 22,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: "rgba(10,10,10,0.86)",
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 5, color: MUTED }}>{label}</div>
    <div style={{ display: "flex", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
      {domains.map((d, i) => (
        <DomainToken
          key={d}
          domain={d as never}
          delay={tokenDelay + i * 8}
          state="claimed"
          size={30}
        />
      ))}
    </div>
  </div>
);

export const DomainsScene: React.FC<SceneProps> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const claimed = new Set<string>([...data.legalExample.aDomains, ...data.legalExample.bDomains]);
  const spent = uncoveredDomains(data.legalExample.aDomains, data.legalExample.bDomains);
  // The pool dims to "spent" only once both legends have taken their domains.
  const settled = frame > 150;

  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="THE SPECIAL RULESET" title="Four unique domains" size={74} />
      <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 32 }}>
        Your team&apos;s two legends must cover {data.requiredDomains} different domains, with no overlap.
      </div>

      {/* The pool of six. Each token lights when a legend claims it. Laid on a
          fixed 3×2 grid rather than left to wrap — the domain names are
          different enough in length that flex-wrap breaks them 5+1. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          justifyItems: "center",
          gap: 14,
          marginBottom: 34,
        }}
      >
        {DOMAINS.map((d, i) => (
          <DomainToken
            key={d}
            domain={d}
            delay={20 + i * 5}
            state={claimed.has(d) ? (settled ? "claimed" : "idle") : settled ? "spent" : "idle"}
            size={34}
          />
        ))}
      </div>

      <div style={{ display: "flex", gap: 20 }}>
        <LegendPlate label="LEGEND A" domains={data.legalExample.aDomains} delay={72} tokenDelay={84} />
        <LegendPlate label="LEGEND B" domains={data.legalExample.bDomains} delay={104} tokenDelay={116} />
      </div>

      <div style={{ display: "flex", justifyContent: "center", marginTop: 34 }}>
        <Verdict ok label={`${data.requiredDomains} UNIQUE DOMAINS`} delay={158} />
      </div>

      <div
        style={{
          ...useRise(180, 20),
          marginTop: 26,
          textAlign: "center",
          fontSize: 30,
          color: INK_2,
          lineHeight: 1.36,
        }}
      >
        A legal team always gives up two domains. Here, that&apos;s{" "}
        <span style={{ color: INK, fontWeight: 800 }}>{spent.map((d) => d.toUpperCase()).join(" and ")}</span>.
      </div>

      <div style={{ opacity: ramp(frame, 200, 214), textAlign: "center" }}>
        <Footnote delay={200}>Choosing which two you give up is the whole puzzle.</Footnote>
      </div>
    </Scene>
  );
};

// ── 4. The counterexample: a shared domain breaks the team ──────────────────

export const ClashScene: React.FC<SceneProps> = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { shared, aName, bName } = data.clashExample;
  const configs = legalDomainConfigurations(DOMAINS.length, data.domainsPerLegend);
  const shownConfigs = useCountUp(configs, 128, 156);
  const converge = ramp(frame, 40, 66);

  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="WHY IT MATTERS" title="One shared domain is fatal" size={70} />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          marginTop: 12,
          marginBottom: 30,
        }}
      >
        <div style={{ ...useRise(14, 26), flex: 1, textAlign: "right" }}>
          <div style={{ fontSize: 44, fontWeight: 800, color: INK }}>{aName}</div>
        </div>
        {/* Both names pull toward the same token as `converge` runs. */}
        <div style={{ transform: `scale(${0.9 + 0.1 * converge})`, flex: "none" }}>
          <DomainToken domain={shared} delay={34} state="clash" size={34} />
        </div>
        <div style={{ ...useRise(20, 26), flex: 1, textAlign: "left" }}>
          <div style={{ fontSize: 44, fontWeight: 800, color: INK }}>{bName}</div>
        </div>
      </div>

      <div style={{ ...useRise(70), textAlign: "center", fontSize: 32, color: INK_2, marginBottom: 28 }}>
        Both legends bring <span style={{ color: DOMAIN_COLORS[shared], fontWeight: 800 }}>{shared.toUpperCase()}</span>,
        so the pair covers three domains, not {data.requiredDomains}.
      </div>

      <div style={{ display: "flex", justifyContent: "center" }}>
        <Verdict ok={false} label="NOT A LEGAL TEAM" delay={88} />
      </div>

      <div style={{ marginTop: 34 }} />
      <Panel delay={120} pad={30}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 70, fontWeight: 800, ...gradientText, fontVariantNumeric: "tabular-nums" }}>
            {shownConfigs}
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, marginTop: 6 }}>
            legal domain configurations exist. Which legends produce them is your brew to find.
          </div>
        </div>
      </Panel>
    </Scene>
  );
};

// ── 5. Swiss ────────────────────────────────────────────────────────────────

const RoundChip: React.FC<{ n: number; minutes: number; delay: number }> = ({ n, minutes, delay }) => {
  const pop = usePop(delay);
  return (
    <div
      style={{
        ...pop,
        flex: 1,
        padding: "24px 12px",
        borderRadius: 20,
        border: `2px solid ${HAIRLINE}`,
        backgroundColor: "rgba(10,10,10,0.86)",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 4, color: MUTED }}>ROUND</div>
      <div style={{ fontSize: 58, fontWeight: 800, ...gradientText, lineHeight: 1.1 }}>{n}</div>
      <div style={{ fontSize: 22, fontWeight: 500, color: INK_2, marginTop: 4 }}>{minutes} MIN</div>
    </div>
  );
};

export const SwissScene: React.FC<SceneProps> = ({ data, duration }) => (
  <Scene duration={duration}>
    <Split
      copy={
        <>
          <SceneHead eyebrow="STEP 01 · SWISS" title={`${data.swissRounds} rounds, everyone plays`} size={72} />
          <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 38 }}>
            No one is eliminated before the cut. Play all {data.swissRounds}.
          </div>
        </>
      }
      body={
        <>
          <div style={{ display: "flex", gap: 12 }}>
            {Array.from({ length: data.swissRounds }, (_, i) => (
              <RoundChip key={i} n={i + 1} minutes={data.roundMinutes} delay={20 + i * 9} />
            ))}
          </div>
          <div style={{ display: "flex", gap: 14, marginTop: 34, flexWrap: "wrap", justifyContent: "center" }}>
            <Chip delay={78}>{data.matchFormat}</Chip>
            <Chip delay={84}>{data.roundMinutes}-MINUTE ROUNDS</Chip>
            <Chip delay={90}>SETS THROUGH {data.latestSet}</Chip>
          </div>
          <div style={{ textAlign: "center" }}>
            <Footnote delay={102}>Pairings and standings run on {data.standingsPlatform}.</Footnote>
          </div>
        </>
      }
    />
  </Scene>
);

// ── 6. The cut ──────────────────────────────────────────────────────────────

const LadderRung: React.FC<{
  label: string;
  teams: number;
  fraction: number;
  delay: number;
  accent: string;
}> = ({ label, teams, fraction, delay, accent }) => {
  const frame = useCurrentFrame();
  const grow = ramp(frame, delay, delay + 16);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 20, marginBottom: 14 }}>
      <div style={{ width: 230, fontSize: 24, fontWeight: 800, letterSpacing: 3, color: MUTED, flex: "none" }}>
        {label}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Percentage of the flexible column, not of bodyWidth — the landscape
            cut has far more room here than the graphic column implies. */}
        <div
          style={{
            width: `${Math.max(1.4, 96 * fraction * grow)}%`,
            height: 40,
            borderRadius: 8,
            background: accent,
            opacity: grow,
          }}
        />
      </div>
      <div
        style={{
          width: 90,
          textAlign: "right",
          fontSize: 40,
          fontWeight: 800,
          color: INK,
          opacity: grow,
          fontVariantNumeric: "tabular-nums",
          flex: "none",
        }}
      >
        {teams}
      </div>
    </div>
  );
};

export const CutScene: React.FC<SceneProps> = ({ data, duration }) => {
  const rungs = cutLadder(data.teamCap, data.cutTo);
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="STEP 02 · THE CUT" title={`${data.teamCap} teams in, one team out`} size={70} />
      <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 40 }}>
        Top {data.cutTo} by Swiss record advance to single elimination. One loss ends your night.
      </div>

      <div>
        {rungs.map((rung, i) => (
          <LadderRung
            key={rung.label}
            label={rung.label}
            teams={rung.teams}
            fraction={rung.teams / data.teamCap}
            delay={24 + i * 16}
            accent={i === rungs.length - 1 ? GRADIENT : "rgba(255,255,255,0.22)"}
          />
        ))}
      </div>

      <div style={{ display: "flex", gap: 14, marginTop: 26, flexWrap: "wrap" }}>
        <Chip delay={130}>SINGLE ELIMINATION</Chip>
        <Chip delay={136}>3RD & 4TH BY SWISS SEED</Chip>
      </div>
      <Footnote delay={148}>
        There is no third-place match. The higher Swiss seed of the two semifinal losers takes 3rd.
      </Footnote>
    </Scene>
  );
};

// ── 7. End-of-round timing ──────────────────────────────────────────────────

const TurnPip: React.FC<{ n: number; delay: number }> = ({ n, delay }) => {
  const pop = usePop(delay);
  return (
    <div
      style={{
        ...pop,
        width: 62,
        height: 62,
        borderRadius: 999,
        border: `3px solid ${TES_BLUE}`,
        backgroundColor: `${TES_BLUE}22`,
        color: INK,
        fontSize: 30,
        fontWeight: 800,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
      }}
    >
      {n}
    </div>
  );
};

const TimingColumnView: React.FC<{ col: TimingColumn; delay: number }> = ({ col, delay }) => (
  <div
    style={{
      ...useRise(delay, 26),
      flex: 1,
      padding: 26,
      borderRadius: 22,
      border: `2px solid ${col.final ? TES_GREEN : HAIRLINE}`,
      backgroundColor: col.final ? `${TES_GREEN}14` : "rgba(10,10,10,0.86)",
    }}
  >
    {/* Fixed two-line box: "QUARTERS & SEMIS" wraps and the others don't, and
        without this the turn counts below sit at three different heights. */}
    <div
      style={{
        fontSize: 22,
        fontWeight: 800,
        letterSpacing: 3,
        lineHeight: 1.25,
        minHeight: 55,
        color: col.final ? TES_GREEN : TES_BLUE,
        marginBottom: 12,
      }}
    >
      {col.stage}
    </div>
    <div style={{ fontSize: 34, fontWeight: 800, color: INK, marginBottom: 14 }}>
      {col.extraTurns === null ? "NO CLOCK" : `+${col.extraTurns} TURNS`}
    </div>
    {col.lines.map((line) => (
      <div key={line} style={{ fontSize: 26, fontWeight: 500, color: INK_2, lineHeight: 1.42 }}>
        {line}
      </div>
    ))}
  </div>
);

export const TimingScene: React.FC<SceneProps> = ({ data, duration }) => {
  const extra = data.timing[0].extraTurns ?? 3;
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="WHEN TIME IS CALLED" title="Finish the turn, then three more" size={66} />
      <div style={{ ...useRise(6), fontSize: 30, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 30 }}>
        The active player finishes their turn, then {extra} additional player turns are played, individual
        turns, not full cycles.
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16, justifyContent: "center", marginBottom: 34 }}>
        <div style={{ ...useRise(24, 20), fontSize: 26, fontWeight: 800, letterSpacing: 3, color: MUTED }}>
          ACTIVE TURN ENDS
        </div>
        <div style={{ ...useRise(28, 20), fontSize: 34, color: MUTED }}>→</div>
        {Array.from({ length: extra }, (_, i) => (
          <TurnPip key={i} n={i + 1} delay={36 + i * 10} />
        ))}
      </div>

      <div style={{ display: "flex", gap: 16, alignItems: "stretch" }}>
        {data.timing.map((col, i) => (
          <TimingColumnView key={col.stage} col={col} delay={78 + i * 14} />
        ))}
      </div>

      <Footnote delay={140}>Only the Swiss rounds can end in a draw.</Footnote>
    </Scene>
  );
};

// ── 8. Prizing ──────────────────────────────────────────────────────────────

const PayoutRow: React.FC<{
  payout: Payout;
  topUsd: number;
  entryUsd: number;
  delay: number;
}> = ({ payout, topUsd, entryUsd, delay }) => {
  const frame = useCurrentFrame();
  const grow = ramp(frame, delay, delay + 14);
  const gold = payout.place === "1st";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 12, opacity: grow }}>
      <div style={{ width: 140, fontSize: 32, fontWeight: 800, color: gold ? TES_GREEN : INK, flex: "none" }}>
        {payout.place}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* See LadderRung — percentage of the flexible column, not bodyWidth. */}
        <div
          style={{
            width: `${Math.max(1.2, 78 * (payout.teamUsd / topUsd) * grow)}%`,
            height: 34,
            borderRadius: 8,
            background: gold ? GRADIENT : "rgba(255,255,255,0.22)",
          }}
        />
      </div>
      <div
        style={{
          width: 120,
          textAlign: "right",
          fontSize: 34,
          fontWeight: 800,
          color: INK,
          fontVariantNumeric: "tabular-nums",
          flex: "none",
        }}
      >
        {money(payout.teamUsd)}
      </div>
      <div
        style={{
          width: 110,
          textAlign: "right",
          fontSize: 26,
          fontWeight: 500,
          color: TES_GREEN,
          fontVariantNumeric: "tabular-nums",
          flex: "none",
        }}
      >
        +{money(payout.teamUsd - entryUsd)}
      </div>
    </div>
  );
};

export const PrizeScene: React.FC<SceneProps> = ({ data, duration }) => {
  const pool = useCountUp(data.prizePoolUsd, 16, 44);
  const top = data.payouts[0].teamUsd;
  const smallest = data.payouts[data.payouts.length - 1].teamUsd;

  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="STEP 03 · PRIZING" title="Every top 8 team profits" size={70} />

      <div style={{ ...useRise(10), textAlign: "center", marginTop: -16, marginBottom: 26 }}>
        <div style={{ fontSize: 96, fontWeight: 800, ...gradientText, fontVariantNumeric: "tabular-nums" }}>
          {money(pool)}
        </div>
        <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: 5, color: MUTED }}>GUARANTEED PRIZE POOL</div>
      </div>

      {/* Column header, so the third number reads as "net of entry" without a
          sentence underneath pointing at it. Widths mirror PayoutRow. */}
      <div
        style={{
          ...useRise(48, 18),
          display: "flex",
          alignItems: "center",
          gap: 18,
          paddingBottom: 12,
          marginBottom: 14,
          borderBottom: `2px solid ${HAIRLINE}`,
          fontSize: 19,
          fontWeight: 800,
          letterSpacing: 2,
          color: MUTED,
          whiteSpace: "nowrap",
        }}
      >
        <div style={{ width: 140, flex: "none" }}>PLACE</div>
        <div style={{ flex: 1, minWidth: 0 }} />
        <div style={{ width: 120, textAlign: "right", flex: "none" }}>PER TEAM</div>
        <div style={{ width: 110, textAlign: "right", flex: "none" }}>NET</div>
      </div>

      <div>
        {data.payouts.map((p, i) => (
          <PayoutRow
            key={p.place}
            payout={p}
            topUsd={top}
            entryUsd={data.entryFeeUsd}
            delay={54 + i * 14}
          />
        ))}
      </div>

      <Footnote delay={140}>
        The smallest payout is {money(smallest)} against a {money(data.entryFeeUsd)} entry, a top {data.cutTo}{" "}
        finish always clears it.
      </Footnote>
    </Scene>
  );
};

// ── 9. How a match runs ─────────────────────────────────────────────────────

const StepCard: React.FC<{ n: number; title: string; detail: string; delay: number }> = ({
  n,
  title,
  detail,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 26),
      flex: 1,
      padding: 24,
      borderRadius: 20,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: "rgba(10,10,10,0.86)",
    }}
  >
    <div style={{ fontSize: 46, fontWeight: 800, ...gradientText, lineHeight: 1 }}>{n}</div>
    <div style={{ fontSize: 26, fontWeight: 800, color: INK, marginTop: 10, letterSpacing: 2 }}>{title}</div>
    <div style={{ fontSize: 24, fontWeight: 500, color: INK_2, marginTop: 6, lineHeight: 1.35 }}>{detail}</div>
  </div>
);

export const MatchScene: React.FC<SceneProps> = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="HOW MATCHES WORK" title="Three platforms, one round" size={70} />
      <div style={{ ...useRise(6), fontSize: 30, fontWeight: 500, color: INK_2, marginTop: -22, marginBottom: 30 }}>
        Pairings on {data.standingsPlatform}, games on {data.gamePlatform}, everything else on {data.commsPlatform}.
      </div>

      {/* Four across only in landscape. Portrait halves the column width, which
          left the step detail wrapping every three words. */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "repeat(4, 1fr)" : "repeat(2, 1fr)",
          gap: 16,
          alignItems: "stretch",
        }}
      >
        {data.matchSteps.map((step, i) => (
          <StepCard key={step.title} n={i + 1} title={step.title} detail={step.detail} delay={26 + i * 12} />
        ))}
      </div>

      <Footnote delay={96}>Detailed {data.gamePlatform} setup instructions go up before the event.</Footnote>
    </Scene>
  );
};

// ── 10. Requirements + CTA ──────────────────────────────────────────────────

const RequirementRow: React.FC<{ text: string; delay: number }> = ({ text, delay }) => (
  <div style={{ ...useRise(delay, 22), display: "flex", gap: 18, alignItems: "flex-start", marginBottom: 16 }}>
    <div
      style={{
        width: 16,
        height: 16,
        borderRadius: 4,
        background: GRADIENT,
        marginTop: 10,
        flex: "none",
      }}
    />
    <div style={{ fontSize: 30, fontWeight: 500, color: INK, lineHeight: 1.32 }}>{text}</div>
  </div>
);

export const LogisticsScene: React.FC<SceneProps> = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="BEFORE YOU REGISTER" title="What you're agreeing to" size={70} />

    <div style={{ marginTop: 6, marginBottom: 30 }}>
      {data.requirements.map((r, i) => (
        <RequirementRow key={r} text={r} delay={18 + i * 10} />
      ))}
    </div>

    <div
      style={{
        ...usePop(80),
        padding: "28px 40px",
        borderRadius: 24,
        background: GRADIENT,
        color: "#07120a",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 6, opacity: 0.7 }}>{data.dateLine}</div>
      <div style={{ fontSize: 48, fontWeight: 800, marginTop: 8 }}>{data.communityCta}</div>
    </div>

    <div style={{ textAlign: "center" }}>
      <Footnote delay={100}>
        {data.eventName} · {data.teamCap} teams · {money(data.prizePoolUsd)} guaranteed
      </Footnote>
    </div>
  </Scene>
);
