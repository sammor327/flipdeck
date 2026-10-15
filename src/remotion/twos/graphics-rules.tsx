// The rules half of the 2v2 set — everything from the cold open through the
// winning point. Each graphic is mounted in its own <Sequence>, so
// `useCurrentFrame()` here is graphic-local (frame 0 = its first frame).
import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { BAD, GOOD, INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Chip, Footnote, GRADIENT, gradientText, HAIRLINE, ramp, Split, useLayout, usePop, useRise } from "../kit/ui";
import type { TwosProps } from "./props";
import { seatAt } from "./timeline";
import {
  BattlefieldTile,
  Callout,
  CardFan,
  Chevron,
  CompareColumn,
  Panel,
  PARTNER,
  RuleRow,
  Scene,
  SceneHead,
  ScoreTrack,
  SeatToken,
  StepRow,
  SURFACE,
  YOU,
} from "./ui";

type G = React.FC<{ data: TwosProps; duration: number }>;

// ── Title ───────────────────────────────────────────────────────────────────

export const TitleGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: landscape ? "center" : "flex-start", textAlign: landscape ? "center" : "left" }}>
        <div style={{ ...useRise(4, 24), fontSize: 36, fontWeight: 800, letterSpacing: 12, color: TES_BLUE }}>
          HOW TO PLAY
        </div>
        <div style={{ ...useRise(9), fontSize: landscape ? 280 : 220, fontWeight: 800, lineHeight: 1, marginTop: 8, ...gradientText }}>
          {data.showTitle}
        </div>
        <div style={{ ...useRise(16), fontSize: 46, fontWeight: 500, color: INK, marginTop: 18, letterSpacing: 3 }}>
          {data.showSubtitle}
        </div>
        <div style={{ ...useRise(22, 26), height: 8, width: 320, marginTop: 42, borderRadius: 999, background: GRADIENT }} />
        <Img src={staticFile("brand/tes-logo.png")} style={{ ...useRise(30, 20), width: 280, marginTop: 46, display: "block" }} />
      </div>
    </Scene>
  );
};

// ── 1v1 vs 2v2 cheat sheet ──────────────────────────────────────────────────

const DiffRowView: React.FC<{
  label: string;
  solo: string;
  duo: string;
  changed: boolean;
  delay: number;
}> = ({ label, solo, duo, changed, delay }) => (
  <div
    style={{
      ...useRise(delay, 22),
      display: "flex",
      alignItems: "center",
      height: 76,
      padding: "0 26px",
      borderRadius: 14,
      backgroundColor: changed ? "rgba(17,182,251,0.08)" : SURFACE,
      borderLeft: `6px solid ${changed ? TES_BLUE : "rgba(255,255,255,0.14)"}`,
    }}
  >
    <div style={{ flex: 1.4, fontSize: 30, fontWeight: 500, color: INK_2 }}>{label}</div>
    <div style={{ flex: 1, fontSize: 32, fontWeight: 500, color: MUTED, textAlign: "center" }}>{solo}</div>
    <div style={{ width: 46, textAlign: "center", fontSize: 26, color: changed ? TES_BLUE : "rgba(255,255,255,0.25)" }}>
      →
    </div>
    <div
      style={{
        flex: 1,
        fontSize: 32,
        fontWeight: 800,
        color: changed ? INK : MUTED,
        textAlign: "center",
      }}
    >
      {duo}
    </div>
  </div>
);

export const CheatSheetGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="AT A GLANCE" title="What actually changes" size={68} />
    <div style={{ display: "flex", alignItems: "center", padding: "0 26px", marginBottom: 14 }}>
      <div style={{ flex: 1.4 }} />
      <div style={{ flex: 1, textAlign: "center", fontSize: 26, fontWeight: 800, letterSpacing: 6, color: MUTED }}>1V1</div>
      <div style={{ width: 46 }} />
      <div style={{ flex: 1, textAlign: "center", fontSize: 26, fontWeight: 800, letterSpacing: 6, color: TES_BLUE }}>2V2</div>
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {data.diff.map((row, i) => (
        <DiffRowView key={row.label} {...row} delay={16 + i * 7} />
      ))}
    </div>
    <Footnote delay={90}>Every other rule of Riftbound is untouched.</Footnote>
  </Scene>
);

// ── What you need ───────────────────────────────────────────────────────────

const NeedCard: React.FC<{ count: string; label: string; detail: string; delay: number }> = ({
  count,
  label,
  detail,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 34),
      flex: 1,
      padding: "40px 32px",
      borderRadius: 24,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: SURFACE,
      textAlign: "center",
    }}
  >
    <div style={{ fontSize: 120, fontWeight: 800, lineHeight: 1, ...gradientText }}>{count}</div>
    <div style={{ fontSize: 38, fontWeight: 800, color: INK, marginTop: 14 }}>{label}</div>
    <div style={{ fontSize: 26, fontWeight: 500, color: INK_2, marginTop: 12, lineHeight: 1.32 }}>{detail}</div>
  </div>
);

export const WhatYouNeedGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="BEFORE YOU SIT DOWN" title="What your team brings" size={70} />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        {data.needs.map((need, i) => (
          <NeedCard key={need.label} {...need} delay={16 + i * 10} />
        ))}
      </div>
      <Footnote delay={60}>Everything else is the Riftbound you already know.</Footnote>
    </Scene>
  );
};

// ── Three battlefields ──────────────────────────────────────────────────────

export const ThreeBattlefieldsGraphic: G = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Split
        copy={
          <>
            <SceneHead eyebrow="RULE 01 · THE BOARD" title={`${data.battlefieldCount} battlefields`} />
            <div style={{ ...useRise(6), fontSize: 34, fontWeight: 500, color: INK_2, marginTop: -22 }}>
              Just like FFA, one more battlefield joins the mix.
            </div>
          </>
        }
        body={
          <>
            <div style={{ display: "flex", gap: 20, marginTop: landscape ? 0 : 50 }}>
              <BattlefieldTile label="BF 1" delay={18} width={landscape ? 240 : 280} />
              <BattlefieldTile label="BF 2" delay={26} width={landscape ? 240 : 280} />
              <BattlefieldTile
                label="BF 3"
                caption="new in 2v2"
                state={frame > 56 ? "new" : "open"}
                delay={50}
                width={landscape ? 240 : 280}
              />
            </div>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 40 }}>
              <Chip delay={78}>More places to attack</Chip>
              <Chip delay={86} accent={TES_BLUE}>Up to {data.pointsPerTurn} points a turn</Chip>
            </div>
            <div style={{ marginTop: 32 }}>
              <Callout delay={104}>
                Winning by conquer means scoring <strong>all {data.battlefieldCount}</strong> on the same turn.
              </Callout>
            </div>
            <Footnote delay={122}>
              Or every battlefield you could score. Your teammate's are exempt. More on that later.
            </Footnote>
          </>
        }
      />
    </Scene>
  );
};

// ── Play to 11 ──────────────────────────────────────────────────────────────

export const PlayTo11Graphic: G = ({ data, duration }) => {
  const frame = useCurrentFrame();
  // The track fills only to the 1v1 target, then the extra pips reveal beyond
  // it — so the still says "8 used to be the finish line" rather than showing a
  // solid row of 11 that hides the whole point.
  const filled = Math.round(data.soloPointsToWin * ramp(frame, 40, 120));
  const extraReveal = ramp(frame, 132, 162);
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 02 · THE SCORE" title="Play to 11, not 8" size={74} />
      <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: -18, marginBottom: 40 }}>
        <div style={{ ...useRise(6), fontSize: 34, fontWeight: 500, color: INK_2 }}>
          Teammates share points, so they pile up fast.
        </div>
      </div>
      <ScoreTrack
        total={data.pointsToWin}
        soloTarget={data.soloPointsToWin}
        filled={filled}
        delay={22}
        extraReveal={extraReveal}
        extraLabel={`+${data.pointsToWin - data.soloPointsToWin} MORE`}
      />
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 42 }}>
        <Chip delay={168}>
          <span style={{ color: MUTED, textDecoration: "line-through" }}>{data.soloPointsToWin} to win</span>
        </Chip>
        <Chip delay={176} accent={TES_BLUE}>
          {data.pointsToWin} to win
        </Chip>
        <Chip delay={184}>Points are shared</Chip>
      </div>
      <Footnote delay={200}>
        Without the bump, the game would end before it really began.
      </Footnote>
    </Scene>
  );
};

// ── How to start ────────────────────────────────────────────────────────────

export const SetupGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="HOW TO START" title="Five steps, in order" size={70} />
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      {data.setupSteps.map((step, i) => (
        <StepRow key={step.title} n={i + 1} title={step.title} detail={step.detail} delay={18 + i * 16} />
      ))}
    </div>
    <Footnote delay={126}>Four players bring three battlefields each, and three make it into the game.</Footnote>
  </Scene>
);

// ── Turn order ──────────────────────────────────────────────────────────────

const CYCLE_START = 46;
const CYCLE_HOLD = 22;

export const TurnOrderGraphic: G = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  const step = frame < CYCLE_START ? -1 : Math.floor((frame - CYCLE_START) / CYCLE_HOLD);
  const active = step < 0 ? -1 : step % data.seats.length;
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 03 · TURN ORDER" title="Always alternating" size={74} />
      <div style={{ ...useRise(6), fontSize: 34, fontWeight: 500, color: INK_2, marginTop: -24, marginBottom: 44 }}>
        No team ever takes two turns in a row.
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: landscape ? 14 : 10,
          flexWrap: landscape ? "nowrap" : "wrap",
        }}
      >
        {data.seats.map((seat, i) => (
          <React.Fragment key={`${seat.team}${seat.slot}`}>
            <SeatToken seat={seat} active={active === i} delay={18 + i * 8} />
            <Chevron delay={24 + i * 8} />
          </React.Fragment>
        ))}
        <div style={{ ...usePop(58), fontSize: 26, fontWeight: 800, letterSpacing: 4, color: MUTED }}>
          REPEAT
        </div>
      </div>
      <div style={{ marginTop: 40 }}>
        <Callout delay={92}>This holds no matter how the four of you are seated at the table.</Callout>
      </div>
      <Footnote delay={112}>
        Order: {data.seats.map((s) => `Team ${s.team} ${s.slot}`).join(" → ")} → {`Team ${seatAt(data.seats, 0).team} ${seatAt(data.seats, 0).slot}`}
      </Footnote>
    </Scene>
  );
};

// ── First and last turn ─────────────────────────────────────────────────────

export const FirstTurnGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 04 · THE OPENING" title="First draws less. Last channels more." size={62} />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        {data.firstTurn.map((entry, i) => {
          const accent = entry.tone === "allow" ? GOOD : BAD;
          return (
            <CompareColumn
              key={entry.seat}
              heading={entry.seat}
              items={[entry.effect]}
              accent={accent}
              delay={18 + i * 12}
              icon={entry.tone === "allow" ? "tick" : "cross"}
            />
          );
        })}
      </div>
      <Footnote delay={64}>Same trade-off as the base game, carried into four players.</Footnote>
    </Scene>
  );
};

// ── Open information ────────────────────────────────────────────────────────

export const OpenInfoGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="RULE 05 · INFORMATION" title="Your hands are open to each other" size={62} />
    <Panel delay={20} accent={TES_BLUE} pad={40}>
      <div style={{ fontSize: 44, fontWeight: 800, color: INK, lineHeight: 1.2 }}>
        Share private information with your teammate at any time.
      </div>
      <div style={{ fontSize: 32, fontWeight: 500, color: INK_2, marginTop: 20, lineHeight: 1.3 }}>
        Talk through your hands together. There is no restriction on when.
      </div>
    </Panel>
    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 34 }}>
      <Chip delay={54} accent={YOU}>YOUR HAND</Chip>
      <Chip delay={60}>↔</Chip>
      <Chip delay={66} accent={PARTNER}>THEIR HAND</Chip>
    </div>
    <Footnote delay={82}>Opponents still see nothing.</Footnote>
  </Scene>
);

// ── Playing on your teammate's turn ─────────────────────────────────────────

export const TeammatePriorityGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="RULE 06 · PRIORITY" title="You can act on their turn" size={70} />
    <Panel delay={16} accent={TES_BLUE} pad={34}>
      <div style={{ fontSize: 34, fontWeight: 500, color: INK, lineHeight: 1.3 }}>{data.invitationRule}</div>
    </Panel>
    <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 6, color: MUTED, margin: "30px 0 16px" }}>
      SO THESE CAN HAPPEN ON YOUR TEAMMATE'S TURN
    </div>
    <div style={{ display: "flex", alignItems: "flex-start", gap: 26 }}>
      <CardFan slugs={data.invitedPlayCards} width={168} delay={54} accent={TES_BLUE} />
      <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 10 }}>
        {data.invitedPlays.map((play, i) => (
          <Chip key={play} delay={62 + i * 8} accent={TES_BLUE}>
            {play}
          </Chip>
        ))}
      </div>
    </div>
    <div style={{ marginTop: 30 }}>
      <Callout delay={92} tone="deny">
        <strong>One exception:</strong> {data.invitationException.toLowerCase()}
      </Callout>
    </div>
  </Scene>
);

// ── Scoring disqualification ────────────────────────────────────────────────

const TAKEN = 54;
const LOCKED = 92;

export const ScoringDqGraphic: G = ({ data, duration }) => {
  const frame = useCurrentFrame();
  const { landscape } = useLayout();
  const partnerState = frame < TAKEN ? "open" : "partner";
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 07 · SCORING" title="You can't score their battlefield" size={62} />
      <div style={{ display: "flex", gap: 20, margin: `${landscape ? 10 : 40}px 0 40px` }}>
        <BattlefieldTile label="BF 1" caption="you can score" state="you" delay={16} width={landscape ? 250 : 280} />
        <BattlefieldTile
          label="BF 2"
          caption={frame < TAKEN ? "open" : frame < LOCKED ? "teammate controls" : "you can't score"}
          state={partnerState}
          struck={frame >= LOCKED}
          delay={24}
          width={landscape ? 250 : 280}
        />
        <BattlefieldTile label="BF 3" caption="you can score" state="you" delay={32} width={landscape ? 250 : 280} />
      </div>
      <Callout delay={104} tone="deny" code={data.scoringDqCode}>
        {data.scoringDqRule}
      </Callout>
      <Footnote delay={124}>Checked at the start of your beginning phase, not when you go to score.</Footnote>
    </Scene>
  );
};

// ── Friendly vs Your ────────────────────────────────────────────────────────

export const FriendlyVsYourGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 08 · WORDING" title={`"Friendly" is not "your"`} size={70} />
      <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -24, marginBottom: 36 }}>
        One word decides whether a card can touch your partner's board.
      </div>
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 24 }}>
        <CompareColumn
          heading="FRIENDLY"
          sub={data.friendlyDefinition}
          items={data.friendlyExamples}
          cards={data.friendlyCards}
          accent={PARTNER}
          delay={20}
        />
        <CompareColumn
          heading="YOUR"
          sub={data.yourDefinition}
          items={data.yourExamples}
          cards={data.yourCards}
          accent={YOU}
          delay={30}
        />
      </div>
    </Scene>
  );
};

// ── Control is not shared ───────────────────────────────────────────────────

export const ControlNotSharedGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="RULE 09 · CONTROL" title="Control is not shared" size={74} />
    <div style={{ ...useRise(6), fontSize: 32, fontWeight: 500, color: INK_2, marginTop: -24, marginBottom: 42 }}>
      Being allies does not make their board yours. You cannot:
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      {data.controlRules.map((rule, i) => (
        <RuleRow key={rule.text} rule={rule} delay={22 + i * 14} size={36} />
      ))}
    </div>
    <Footnote delay={92}>Read every card as if your teammate were a third opponent for targeting.</Footnote>
  </Scene>
);

// ── The winning point ───────────────────────────────────────────────────────

const RouteCard: React.FC<{ n: number; name: string; detail: string; delay: number }> = ({
  n,
  name,
  detail,
  delay,
}) => (
  <div
    style={{
      ...useRise(delay, 30),
      flex: 1,
      padding: "30px 28px",
      borderRadius: 22,
      border: `2px solid ${HAIRLINE}`,
      backgroundColor: SURFACE,
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 4, color: TES_BLUE }}>ROUTE {n}</div>
    <div style={{ fontSize: 40, fontWeight: 800, color: INK, marginTop: 12, lineHeight: 1.08 }}>{name}</div>
    <div style={{ fontSize: 26, fontWeight: 500, color: INK_2, marginTop: 14, lineHeight: 1.3 }}>{detail}</div>
  </div>
);

export const WinningPointGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="RULE 10 · CLOSING" title="Three ways to take the winning point" size={60} />
      <div style={{ display: "flex", flexDirection: landscape ? "row" : "column", gap: 22 }}>
        {data.winningPointRoutes.map((route, i) => (
          <RouteCard key={route.name} n={i + 1} name={route.name} detail={route.detail} delay={18 + i * 12} />
        ))}
      </div>
      <div style={{ marginTop: 36 }}>
        <Callout delay={70}>{data.winningPointNote}</Callout>
      </div>
      <Footnote delay={92}>
        In four-player games the hold has to survive all the way around the table, so plan for the alternative.
      </Footnote>
    </Scene>
  );
};
