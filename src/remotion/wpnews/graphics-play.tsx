// The organized-play half of the set: the European Regional, the prize pool,
// the Showdown calendar, the 2027 event-type rebuild, the platform move, the
// creator program, the State of the Game pull quotes, and the full roadmap.
import React from "react";
import { INK, INK_2, MUTED } from "../../lib/social/tokens";
import { money, useLayout, useRise } from "../kit/ui";
import type { OpChange } from "./props";
import type { G } from "./graphics-sets";
import type { ArtId } from "./art";
import {
  ArtFrame,
  Callout,
  Chip,
  FactRow,
  FRESH,
  GOLD,
  Head,
  Note,
  Panel,
  PanelHead,
  RETIRE,
  Row,
  Scene,
  SLATE,
  Stack,
  blend,
  goldText,
} from "./ui";

// ── European Regional ───────────────────────────────────────────────────────

export const EuRegionalGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="ORGANIZED PLAY" title="European Regional Championship" size={64} />
    <Row gap={28} align="flex-start">
      <Panel delay={16} grow>
        <Stack gap={16}>
          {data.euRegional.map((fact, i) => (
            <FactRow key={fact.label} label={fact.label} value={fact.value} delay={22 + i * 6} labelWidth={210} />
          ))}
        </Stack>
      </Panel>
      <Panel delay={30} accent={GOLD} grow>
        <PanelHead title="The weekend" accent={GOLD} />
        <Stack gap={18}>
          {data.euSchedule.map((row, i) => (
            <div key={row.day} style={{ ...useRise(38 + i * 7, 18) }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: GOLD }}>{row.day}</div>
              <div style={{ fontSize: 27, fontWeight: 500, color: INK_2, marginTop: 4 }}>{row.detail}</div>
            </div>
          ))}
        </Stack>
      </Panel>
    </Row>
    <Row gap={30} align="flex-start">
      <Stack gap={12} style={{ marginTop: 26, flex: 1, minWidth: 0 }}>
        {data.euRewards.map((reward, i) => (
          <Note key={reward} delay={66 + i * 7} size={26}>
            {reward}
          </Note>
        ))}
      </Stack>
      {/* Uncaptioned: this frame sits in the bottom-right corner, where a
          two-line caption runs straight into the wordmark. The rc-rewards
          plate labels these promos properly. */}
      <div style={{ flex: "0 0 auto", marginTop: 26 }}>
        <ArtFrame id="rc-first-look" delay={72} height={252} caption={false} />
      </div>
    </Row>
  </Scene>
);

// ── What every finish actually takes home ───────────────────────────────────

// `art: null` is the Champion tier: Riot published a blank silhouette for it
// rather than a reveal, so we say that in our own words instead of printing an
// empty white slab that reads as a broken image.
const REWARD_TIERS: { art: ArtId | null; title: string; detail: string }[] = [
  { art: "rc-participation", title: "Every competitor", detail: "Participation package: commemorative playmat and a promo card." },
  { art: "rc-day2", title: "Day 2", detail: "12+ match points, plus additional exclusive promo cards." },
  { art: "rc-top8", title: "Top 8", detail: "Exclusive playmat and promo, plus an invite to Riftbound Worlds." },
  { art: null, title: "Champion", detail: "Exclusive playmat and promo. Riot showed a silhouette and nothing else." },
];

/** Stand-in for a tier Riot has not revealed. */
const Unrevealed: React.FC<{ delay: number; height: number }> = ({ delay, height }) => (
  <div
    style={{
      ...useRise(delay, 24),
      width: height * 1.35,
      height,
      borderRadius: 14,
      border: `2px dashed ${SLATE}88`,
      backgroundColor: blend(SLATE, 0.06),
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      padding: 20,
    }}
  >
    <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 2, color: SLATE, lineHeight: 1.3 }}>
      NOT REVEALED
      <br />
      YET
    </div>
  </div>
);

export const RcRewardsGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow="REGIONAL CHAMPIONSHIP" title="What every finish takes home" size={70} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "repeat(4, 1fr)" : "1fr",
          gap: 20,
        }}
      >
        {REWARD_TIERS.map((tier, i) => (
          <div key={tier.title}>
            {/* The reward shots are wildly different shapes: portrait promo
                cards for the first two tiers, letterbox playmat renders for the
                other two. A fixed band bottom-aligns them so the titles below
                still form a row. */}
            <div style={{ height: 250, display: "flex", alignItems: "flex-end" }}>
              {tier.art ? (
                <ArtFrame id={tier.art} delay={16 + i * 7} height={250} maxWidth={370} caption={false} />
              ) : (
                <Unrevealed delay={16 + i * 7} height={210} />
              )}
            </div>
            <div style={{ ...useRise(28 + i * 7, 18), marginTop: 14 }}>
              <div style={{ fontSize: 29, fontWeight: 800, color: GOLD, lineHeight: 1.12 }}>{tier.title}</div>
              <div style={{ fontSize: 23, fontWeight: 500, color: INK_2, marginTop: 8, lineHeight: 1.32 }}>
                {tier.detail}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 28 }}>
        <Callout delay={68}>Rewards are per Regional Championship, not per Regional Qualifier.</Callout>
      </div>
    </Scene>
  );
};

// ── Prize pool ──────────────────────────────────────────────────────────────

const PayoutBar: React.FC<{ place: string; amount: number; max: number; delay: number }> = ({
  place,
  amount,
  max,
  delay,
}) => {
  const rise = useRise(delay, 18);
  const top = amount === max;
  return (
    <div style={{ ...rise, display: "flex", alignItems: "center", gap: 20 }}>
      <div style={{ flex: "0 0 200px", fontSize: 27, fontWeight: 800, color: top ? GOLD : INK_2 }}>{place}</div>
      <div style={{ flex: 1, minWidth: 0, height: 34, borderRadius: 6, backgroundColor: "rgba(255,255,255,0.06)" }}>
        <div
          style={{
            width: `${(amount / max) * 100}%`,
            height: "100%",
            borderRadius: 6,
            background: top ? `linear-gradient(100deg, ${GOLD}, #ffd98a)` : blend(GOLD, 0.45),
          }}
        />
      </div>
      <div
        style={{
          flex: "0 0 150px",
          textAlign: "right",
          fontSize: 30,
          fontWeight: 800,
          color: top ? GOLD : INK,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {money(amount)}
      </div>
    </div>
  );
};

export const PrizePoolGraphic: G = ({ data, duration }) => {
  const max = Math.max(...data.payouts.map((p) => p.amount));
  return (
    <Scene duration={duration}>
      <Head eyebrow="STUTTGART · NOV 6 TO 8" title="Where the $50,000 goes" size={72} />
      <Stack gap={14}>
        {data.payouts.map((payout, i) => (
          <PayoutBar key={payout.place} place={payout.place} amount={payout.amount} max={max} delay={16 + i * 7} />
        ))}
      </Stack>
      <div style={{ marginTop: 30 }}>
        <Callout delay={66}>Top 8 at every Regional Championship earn an invite to Riftbound Worlds.</Callout>
      </div>
      <Row gap={20}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 22 }}>
          {data.otherRegionals.map((region, i) => (
            <Chip key={region.name} delay={78 + i * 6} accent={SLATE}>
              {region.name}: {region.detail}
            </Chip>
          ))}
        </div>
      </Row>
    </Scene>
  );
};

// ── Showdown calendar ───────────────────────────────────────────────────────

export const ShowdownsGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  const half = Math.ceil(data.events.length / 2);
  const columns = landscape ? [data.events.slice(0, half), data.events.slice(half)] : [data.events];
  return (
    <Scene duration={duration}>
      <Head eyebrow="AUGUST TO OCTOBER" title="Tons more Showdown dates" size={72} />
      <Row gap={44} align="flex-start">
        {columns.map((column, c) => (
          <Stack key={c} gap={11} style={{ flex: 1, minWidth: 0 }}>
            {column.map((event, i) => {
              const delay = 16 + (c * half + i) * 4;
              return (
                <div
                  key={`${event.date}-${event.name}`}
                  style={{
                    ...useRise(delay, 16),
                    display: "flex",
                    gap: 18,
                    alignItems: "baseline",
                    paddingBottom: 9,
                    borderBottom: "2px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <div
                    style={{
                      // Wide enough for the longest string in the set,
                      // "Oct 30 to Nov 1": a wrap here makes the row two lines
                      // tall and overflows the scene into the corner logo.
                      flex: "0 0 212px",
                      fontSize: 23,
                      fontWeight: 800,
                      letterSpacing: 1,
                      color: event.major ? GOLD : MUTED,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {event.date}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 27, fontWeight: 800, color: event.major ? GOLD : INK, lineHeight: 1.15 }}>
                      {event.name}
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 500, color: MUTED, marginTop: 2 }}>{event.place}</div>
                  </div>
                </div>
              );
            })}
          </Stack>
        ))}
      </Row>
      <div style={{ marginTop: 26 }}>
        <Callout delay={90} code="SEP 25 TO 27">
          RQ Los Angeles is the last Regional Qualifier before the Championships.
        </Callout>
      </div>
    </Scene>
  );
};

// ── 2027 organized play rebuild ─────────────────────────────────────────────

const TONE_COLOR: Record<OpChange["tone"], string> = {
  new: FRESH,
  renamed: GOLD,
  retired: RETIRE,
  same: SLATE,
};

const TONE_LABEL: Record<OpChange["tone"], string> = {
  new: "NEW",
  renamed: "RENAMED",
  retired: "RETIRED",
  same: "UNCHANGED",
};

export const Op2027Graphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow="STATE OF PLAY" title="Organized play gets rebuilt for 2027" size={64} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "1fr 1fr" : "1fr",
          columnGap: 26,
          rowGap: 18,
        }}
      >
        {data.opChanges.map((change, i) => {
          const accent = TONE_COLOR[change.tone];
          return (
            <div
              key={change.name}
              style={{
                ...useRise(16 + i * 7, 24),
                padding: "20px 24px",
                borderRadius: 18,
                borderLeft: `7px solid ${accent}`,
                backgroundColor: blend(accent, 0.11),
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                <div style={{ fontSize: 30, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{change.name}</div>
                <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: 2, color: accent }}>
                  {TONE_LABEL[change.tone]}
                </div>
              </div>
              <div style={{ fontSize: 24, fontWeight: 500, color: INK_2, marginTop: 8, lineHeight: 1.3 }}>
                {change.detail}
              </div>
            </div>
          );
        })}
      </div>
      <Row gap={26} align="center">
        <div style={{ flex: 1, minWidth: 0, marginTop: 24 }}>
          <Callout delay={70}>
            Riftbound World Championship still closes the season and crowns the world champion.
          </Callout>
        </div>
        <div style={{ flex: "0 0 auto", marginTop: 24 }}>
          <ArtFrame id="sop-premier-ladder" delay={76} height={172} />
        </div>
      </Row>
    </Scene>
  );
};

// ── Platform move and byes ──────────────────────────────────────────────────

export const PlatformGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="HOUSEKEEPING" title="The bits that affect you next month" size={66} />
    <Row gap={30} align="flex-start">
      <Stack gap={18} style={{ flex: 1, minWidth: 0 }}>
        {data.opNotes.map((note, i) => (
          <Callout key={note} delay={16 + i * 12} accent={i === 0 ? GOLD : SLATE}>
            {note}
          </Callout>
        ))}
      </Stack>
      <div style={{ flex: "0 0 auto" }}>
        <ArtFrame id="sop-local" delay={30} height={236} />
      </div>
    </Row>
    <div style={{ ...useRise(70, 20), fontSize: 26, fontWeight: 500, color: MUTED, marginTop: 24 }}>
      Compensation plans for unused byes are still to be announced.
    </div>
  </Scene>
);

// ── Creators ────────────────────────────────────────────────────────────────

export const CreatorsGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="CREATORS IN 2027" title="How Riot says it will work with you" size={64} />
    <Stack gap={16}>
      {data.creatorTiers.map((tier, i) => (
        <div
          key={tier.name}
          style={{
            ...useRise(16 + i * 9, 24),
            display: "flex",
            gap: 22,
            alignItems: "flex-start",
            padding: "18px 24px",
            borderRadius: 18,
            backgroundColor: blend(GOLD, 0.09),
            borderLeft: `7px solid ${GOLD}`,
          }}
        >
          <div style={{ flex: "0 0 340px", fontSize: 29, fontWeight: 800, color: GOLD, lineHeight: 1.16 }}>
            {tier.name}
          </div>
          <div style={{ flex: 1, minWidth: 0, fontSize: 25, fontWeight: 500, color: INK_2, lineHeight: 1.32 }}>
            {tier.detail}
          </div>
        </div>
      ))}
    </Stack>
    <Stack gap={12} style={{ marginTop: 26 }}>
      {data.creatorNotes.map((note, i) => (
        <Note key={note} delay={60 + i * 7} size={25}>
          {note}
        </Note>
      ))}
    </Stack>
  </Scene>
);

// ── State of the Game pull quotes ───────────────────────────────────────────

export const QuotesGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow="STATE OF THE GAME" title="Straight from the design team" size={70} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "1fr 1fr" : "1fr",
          columnGap: 26,
          rowGap: 20,
        }}
      >
        {data.quotes.map((row, i) => (
          <div
            key={row.topic}
            style={{
              ...useRise(16 + i * 8, 26),
              padding: "22px 26px",
              borderRadius: 18,
              backgroundColor: "rgba(12,12,12,0.88)",
              border: "2px solid rgba(255,255,255,0.1)",
            }}
          >
            <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: 4, color: GOLD, textTransform: "uppercase" }}>
              {row.topic}
            </div>
            <div style={{ fontSize: 27, fontWeight: 500, color: INK, marginTop: 10, lineHeight: 1.34 }}>
              &ldquo;{row.quote}&rdquo;
            </div>
            <div style={{ fontSize: 21, fontWeight: 800, color: MUTED, marginTop: 10 }}>{row.who}</div>
          </div>
        ))}
      </div>
      <Row gap={26} align="center">
        <div style={{ ...useRise(76, 20), flex: 1, fontSize: 25, fontWeight: 500, color: MUTED, marginTop: 24 }}>
          State of the Game now runs twice a year, in February and August.
        </div>
        <div style={{ flex: "0 0 auto", marginTop: 24 }}>
          <ArtFrame id="sop-future" delay={80} height={136} caption={false} />
        </div>
      </Row>
    </Scene>
  );
};

// ── The whole roadmap ───────────────────────────────────────────────────────

const TONE_DOT: Record<string, string> = { set: GOLD, op: SLATE, product: FRESH };

export const RoadmapGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  let n = 0;
  return (
    <Scene duration={duration}>
      <Head eyebrow="AUGUST AND ONWARDS" title="Every date that matters" size={70} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "repeat(5, 1fr)" : "1fr",
          gap: 20,
          alignItems: "start",
        }}
      >
        {data.roadmap.map((month, m) => (
          <div key={month.month}>
            <div
              style={{
                ...useRise(14 + m * 6, 20),
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: 2,
                ...goldText,
                paddingBottom: 10,
                borderBottom: `3px solid ${GOLD}`,
                marginBottom: 16,
              }}
            >
              {month.month.toUpperCase()}
            </div>
            <Stack gap={13}>
              {month.entries.map((entry) => {
                n += 1;
                return (
                  <div key={`${entry.date}-${entry.text}`} style={{ ...useRise(24 + n * 2.4, 14) }}>
                    <div
                      style={{
                        display: "flex",
                        gap: 9,
                        alignItems: "center",
                        fontSize: 20,
                        fontWeight: 800,
                        letterSpacing: 1,
                        color: TONE_DOT[entry.tone ?? "op"],
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          backgroundColor: TONE_DOT[entry.tone ?? "op"],
                          flex: "none",
                        }}
                      />
                      {entry.date}
                    </div>
                    <div style={{ fontSize: 22, fontWeight: 500, color: INK, marginTop: 4, lineHeight: 1.26 }}>
                      {entry.text}
                    </div>
                  </div>
                );
              })}
            </Stack>
          </div>
        ))}
      </div>
      <div style={{ ...useRise(96, 18), display: "flex", gap: 26, marginTop: 30 }}>
        {[
          { label: "Set release", color: GOLD },
          { label: "Organized play", color: SLATE },
          { label: "Product", color: FRESH },
        ].map((key) => (
          <div key={key.label} style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ width: 12, height: 12, borderRadius: 999, backgroundColor: key.color }} />
            <span style={{ fontSize: 23, fontWeight: 500, color: MUTED }}>{key.label}</span>
          </div>
        ))}
      </div>
    </Scene>
  );
};
