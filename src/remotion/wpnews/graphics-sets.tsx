// The products half of the set: the agenda board, the booster pack change,
// draft, the four announced sets, and the three standalone products.
import React from "react";
import { INK, INK_2, MUTED } from "../../lib/social/tokens";
import { useLayout, usePop, useRise } from "../kit/ui";
import type { SetSpec, WPNewsProps } from "./props";
import type { ArtId } from "./art";
import {
  ArtFrame,
  ArtRow,
  Callout,
  Chip,
  FactRow,
  FRESH,
  GOLD,
  Head,
  Note,
  Panel,
  PanelHead,
  Row,
  Scene,
  SLATE,
  Stack,
  Stat,
  goldText,
} from "./ui";

export type G = React.FC<{ data: WPNewsProps; duration: number }>;

// ── Agenda ──────────────────────────────────────────────────────────────────

const AgendaCard: React.FC<{ n: number; title: string; detail: string; delay: number }> = ({
  n,
  title,
  detail,
  delay,
}) => {
  const rise = useRise(delay, 26);
  const pop = usePop(delay + 4);
  return (
    <div style={{ ...rise, display: "flex", gap: 20, alignItems: "flex-start" }}>
      <div
        style={{
          ...pop,
          flex: "none",
          width: 54,
          height: 54,
          borderRadius: 999,
          background: `linear-gradient(100deg, ${GOLD}, #ffd98a)`,
          color: "#141005",
          fontSize: 28,
          fontWeight: 800,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {n}
      </div>
      <div style={{ minWidth: 0, paddingTop: 2 }}>
        <div style={{ fontSize: 36, fontWeight: 800, color: INK, lineHeight: 1.14 }}>{title}</div>
        <div style={{ fontSize: 25, fontWeight: 500, color: INK_2, marginTop: 6, lineHeight: 1.3 }}>{detail}</div>
      </div>
    </div>
  );
};

export const AgendaGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow="THE WINNING POINT" title="Riot dropped six articles in one week" size={68} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "1fr 1fr" : "1fr",
          columnGap: 60,
          rowGap: 26,
        }}
      >
        {data.agenda.map((item, i) => (
          <AgendaCard key={item.n} n={item.n} title={item.title} detail={item.detail} delay={16 + i * 7} />
        ))}
      </div>
      <div style={{ marginTop: 30 }}>
        <ArtRow ids={["sets-2027-lineup", "more-to-come-2026"]} delay={62} height={188} />
      </div>
    </Scene>
  );
};

// ── Booster pack contents ───────────────────────────────────────────────────

const SlotRow: React.FC<{ label: string; value: string; delay: number; accent?: string; strong?: boolean }> = ({
  label,
  value,
  delay,
  accent,
  strong = false,
}) => (
  <div
    style={{
      ...useRise(delay, 18),
      display: "flex",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 20,
      paddingBottom: 12,
      borderBottom: "2px solid rgba(255,255,255,0.08)",
    }}
  >
    <div style={{ fontSize: 29, fontWeight: strong ? 800 : 500, color: strong ? (accent ?? INK) : INK_2 }}>
      {label}
    </div>
    <div
      style={{
        fontSize: 34,
        fontWeight: 800,
        color: strong ? (accent ?? INK) : INK,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {value}
    </div>
  </div>
);

export const PacksGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="PRODUCTS AND SETS" title="Boosters get a Legend slot" size={70} />
    <Row gap={28}>
      <Panel delay={16} grow accent={SLATE}>
        <PanelHead title="Through Radiance" sub="Set 5 and earlier" accent={SLATE} />
        <Stack gap={12}>
          {data.packBefore.map((f, i) => (
            <SlotRow key={f.label} label={f.label} value={f.value} delay={22 + i * 5} />
          ))}
        </Stack>
      </Panel>
      <Panel delay={26} grow accent={GOLD}>
        <PanelHead title="From Legacy on" sub="Set 6 and later" accent={GOLD} />
        <Stack gap={12}>
          {data.packAfter.map((f, i) => (
            <SlotRow
              key={f.label}
              label={f.label}
              value={f.value}
              delay={32 + i * 5}
              accent={GOLD}
              strong={f.label !== "Uncommons" && f.label !== "Rares"}
            />
          ))}
        </Stack>
      </Panel>
    </Row>
    <Row gap={30} align="flex-start">
      <Stack gap={14} style={{ marginTop: 30, flex: 1, minWidth: 0 }}>
        {data.packNotes.map((note, i) => (
          <Note key={note} delay={62 + i * 7}>
            {note}
          </Note>
        ))}
      </Stack>
      <div style={{ flex: "0 0 430px", marginTop: 30 }}>
        <ArtFrame id="legacy-products" delay={70} height={196} />
      </div>
    </Row>
  </Scene>
);

// ── Draft ───────────────────────────────────────────────────────────────────

export const DraftGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="SET 6: LEGACY" title="The first set built for drafting" size={72} />
    <div
      style={{
        ...useRise(16, 26),
        fontSize: 36,
        fontWeight: 800,
        lineHeight: 1.28,
        ...goldText,
        marginBottom: 28,
      }}
    >
      &ldquo;{data.draftQuote}&rdquo;
    </div>
    <Row gap={34} align="flex-start">
      <Stack gap={17} style={{ flex: 1, minWidth: 0 }}>
        {data.draftPoints.map((point, i) => (
          <Note key={point} delay={30 + i * 9} size={29}>
            {point}
          </Note>
        ))}
      </Stack>
      <div style={{ flex: "0 0 500px" }}>
        <ArtFrame id="legacy-regions" delay={40} height={262} />
      </div>
    </Row>
    <div style={{ marginTop: 26 }}>
      <Callout delay={72} code="JAN 29, 2027">
        Riot says draft support was a design priority, not a side effect.
      </Callout>
    </div>
  </Scene>
);

// ── Card templating changes ─────────────────────────────────────────────────

const TEMPLATING_ART: ArtId[] = ["the-arrow", "grey-backing", "templating-unit", "minion-card"];

export const TemplatingGraphic: G = ({ data, duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow="ALSO IN LEGACY" title="Cards start reading differently" size={70} />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: landscape ? "repeat(4, 1fr)" : "1fr",
          gap: 20,
        }}
      >
        {data.templating.map((row, i) => (
          <div key={row.name}>
            {/* Fixed band so the four card reveals line up on a common baseline
                even though the trimmed crops differ slightly in aspect. */}
            <div style={{ height: 300, display: "flex", alignItems: "flex-end" }}>
              <ArtFrame id={TEMPLATING_ART[i]} delay={16 + i * 6} height={300} maxWidth={370} caption={false} />
            </div>
            <div style={{ ...useRise(26 + i * 6, 18), marginTop: 14 }}>
              <div style={{ fontSize: 27, fontWeight: 800, color: GOLD, lineHeight: 1.14 }}>{row.name}</div>
              <div style={{ fontSize: 22, fontWeight: 500, color: INK_2, marginTop: 7, lineHeight: 1.32 }}>
                {row.detail}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 28 }}>
        <Callout delay={62}>
          Riot calls these clarity fixes, not rules changes. Nothing about how the cards work is moving.
        </Callout>
      </div>
    </Scene>
  );
};

// ── The 2027 lineup ─────────────────────────────────────────────────────────

export const Lineup2027Graphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="PRODUCTS AND SETS" title="Four sets, mapped through 2027" size={70} />
    <div style={{ display: "flex", justifyContent: "center" }}>
      <ArtFrame id="sets-2027-lineup" delay={16} height={452} maxWidth={1000} caption={false} />
    </div>
    <div style={{ display: "flex", gap: 16, marginTop: 26 }}>
      {data.lineup2027.map((set, i) => (
        <Panel key={set.name} delay={34 + i * 7} grow accent={i < 2 ? GOLD : SLATE} pad={20}>
          <div style={{ fontSize: 30, fontWeight: 800, color: INK, lineHeight: 1.1 }}>{set.name}</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: i < 2 ? GOLD : SLATE, marginTop: 8 }}>{set.date}</div>
        </Panel>
      ))}
    </div>
  </Scene>
);

// ── Set plates ──────────────────────────────────────────────────────────────

const SetPlate: React.FC<{ spec: SetSpec; eyebrow: string; duration: number; art: ArtId[] }> = ({
  spec,
  eyebrow,
  duration,
  art,
}) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Head eyebrow={eyebrow} title={spec.name} size={78} />
      <Row gap={30} align="flex-start">
        <div style={{ flex: landscape ? "0 0 560px" : undefined }}>
          <div style={{ display: "flex", gap: 44, marginBottom: 28 }}>
            <Stat value={String(spec.cards)} label="CARDS" delay={16} />
            <Stat value={String(spec.showcase)} label="SHOWCASE" delay={22} accent={INK} />
          </div>
          <Stack gap={14}>
            <FactRow label="Code" value={spec.code} delay={28} labelWidth={190} />
            <FactRow label="Pre-Rift" value={spec.prerift} delay={33} labelWidth={190} />
            <FactRow label="Release" value={spec.release} delay={38} labelWidth={190} />
          </Stack>
        </div>
        <Panel delay={44} grow>
          <PanelHead title="New Legends" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            {spec.legends.map((legend, i) => (
              <Chip key={legend} delay={50 + i * 4}>
                {legend}
              </Chip>
            ))}
          </div>
          {spec.legendsMore ? (
            <div style={{ ...useRise(52 + spec.legends.length * 4, 16), fontSize: 25, fontWeight: 500, color: MUTED, marginTop: 16 }}>
              {spec.legendsMore}
            </div>
          ) : null}
          <div style={{ height: 2, backgroundColor: "rgba(255,255,255,0.1)", margin: "22px 0 18px" }} />
          <Stack gap={10}>
            {spec.products.map((product, i) => (
              <Note key={product} delay={62 + i * 5} size={25}>
                {product}
              </Note>
            ))}
          </Stack>
        </Panel>
      </Row>
      <Row gap={26} align="center">
        <div style={{ flex: 1, minWidth: 0, marginTop: 26 }}>
          <Callout delay={84}>{spec.hook}</Callout>
        </div>
        {/* No captions here: the plate is already titled with the set, and a
            caption on the rightmost frame wraps into the corner wordmark. */}
        <div style={{ flex: "0 0 auto", marginTop: 26 }}>
          <ArtRow ids={art} delay={70} height={186} gap={16} captions={false} />
        </div>
      </Row>
    </Scene>
  );
};

export const Set5Graphic: G = ({ data, duration }) => (
  <SetPlate
    spec={data.set5}
    eyebrow="SET 5 · OUT THIS OCTOBER"
    duration={duration}
    art={["radiance-products", "radiance-card-tease"]}
  />
);
export const Set6Graphic: G = ({ data, duration }) => (
  <SetPlate spec={data.set6} eyebrow="SET 6 · JANUARY 2027" duration={duration} art={["league-classic-art"]} />
);
export const Set7Graphic: G = ({ data, duration }) => (
  <SetPlate
    spec={data.set7}
    eyebrow="SET 7 · APRIL 2027"
    duration={duration}
    art={["reckoning-hero", "reckoning-champions", "reckoning-card"]}
  />
);

// ── Sets 8 and 9 ────────────────────────────────────────────────────────────

export const Sets89Graphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="LOOKING PAST THE RECKONING" title="What Riot would only tease" size={70} />
    <Row gap={28} align="stretch">
      {data.laterSets.map((set, i) => (
        <Panel key={set.name} delay={16 + i * 12} grow accent={i === 0 ? GOLD : SLATE}>
          <PanelHead title={set.name} sub={set.window} accent={i === 0 ? GOLD : SLATE} />
          <div style={{ fontSize: 32, fontWeight: 800, color: INK, lineHeight: 1.2, marginBottom: 18 }}>
            {set.theme}
          </div>
          <ArtRow
            ids={i === 0 ? ["set8-concept-a", "set8-concept-b"] : ["set9-teaser-a", "set9-teaser-b"]}
            delay={26 + i * 12}
            height={156}
            gap={14}
            captions={false}
          />
          <Stack gap={11} style={{ marginTop: 18 }}>
            {set.notes.map((note, j) => (
              <Note key={note} delay={38 + i * 12 + j * 6} accent={i === 0 ? GOLD : SLATE} size={24}>
                {note}
              </Note>
            ))}
          </Stack>
        </Panel>
      ))}
    </Row>
    <div style={{ marginTop: 30 }}>
      <Callout delay={70}>
        That is four sets a year, mapped out through the end of 2027.
      </Callout>
    </div>
  </Scene>
);

// ── Proving Grounds 2nd Edition ─────────────────────────────────────────────

export const ProvingGroundsGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="THE NEW ON-RAMP" title="Proving Grounds, 2nd Edition" size={70} />
    <Row gap={30} align="flex-start">
      <Panel delay={16} grow>
        <Stack gap={16}>
          {data.provingGrounds.map((fact, i) => (
            <FactRow key={fact.label} label={fact.label} value={fact.value} delay={24 + i * 7} labelWidth={250} />
          ))}
        </Stack>
      </Panel>
      <div style={{ flex: "0 0 auto" }}>
        <ArtFrame id="proving-grounds-2" delay={30} height={330} maxWidth={640} />
      </div>
    </Row>
    <div style={{ marginTop: 26 }}>
      <Callout delay={70} accent={FRESH}>
        Four champion decks in the box, three weeks after Legacy lands.
      </Callout>
    </div>
  </Scene>
);

// ── Secret Garden ───────────────────────────────────────────────────────────

export const SecretGardenGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="EVENT EXCLUSIVE" title="Secret Garden" size={80} />
    <Row gap={34} align="flex-start">
      <div style={{ flex: "0 0 auto" }}>
        <Stat value={data.secretGarden.price} label="ENGLISH" delay={16} />
      </div>
      <Panel delay={22} grow>
        <PanelHead title="In the box" />
        <Stack gap={12}>
          {data.secretGarden.contents.map((item, i) => (
            <Note key={item} delay={30 + i * 6} size={27}>
              {item}
            </Note>
          ))}
        </Stack>
      </Panel>
    </Row>
    <div style={{ marginTop: 26 }}>
      <ArtRow ids={["secret-garden-hero", "secret-garden-cards"]} delay={58} height={230} />
    </div>
    <div style={{ ...useRise(72, 22), marginTop: 24 }}>
      <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: 4, color: MUTED, marginBottom: 14 }}>
        WHERE YOU CAN GET IT
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        {data.secretGarden.events.map((event, i) => (
          <Chip key={event} delay={78 + i * 5}>
            {event}
          </Chip>
        ))}
      </div>
    </div>
  </Scene>
);

// ── T1 bundle ───────────────────────────────────────────────────────────────

export const T1BundleGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="COLLECTOR'S ITEM" title="Riftbound x T1 2025 Worlds Champion" size={62} />
    <Row gap={28} align="flex-start">
      <Panel delay={16} accent={GOLD} grow>
        <Stack gap={16}>
          {data.t1Bundle.map((fact, i) => (
            <FactRow key={fact.label} label={fact.label} value={fact.value} delay={24 + i * 8} labelWidth={280} />
          ))}
        </Stack>
      </Panel>
      <div style={{ flex: "0 0 auto" }}>
        <ArtRow ids={["t1-collection", "t1-player-bundle"]} delay={32} height={206} gap={14} />
      </div>
    </Row>
    <div style={{ marginTop: 26 }}>
      <Callout delay={62} code="AUG 14 TO 17">
        {data.t1Note}
      </Callout>
    </div>
  </Scene>
);

// ── Gift of the Rift ────────────────────────────────────────────────────────

export const GiftOfTheRiftGraphic: G = ({ data, duration }) => (
  <Scene duration={duration}>
    <Head eyebrow="HOLIDAY PRODUCT" title="Gift of the Rift Bundle" size={72} />
    <Row gap={34} align="flex-start">
      <div style={{ flex: "0 0 auto" }}>
        <Stat value="16" label="BOOSTERS" delay={16} />
      </div>
      <Panel delay={22} grow>
        <PanelHead title="Everything inside" />
        <Stack gap={12}>
          {data.giftOfTheRift.contents.map((item, i) => (
            <Note key={item} delay={30 + i * 6} size={27}>
              {item}
            </Note>
          ))}
        </Stack>
      </Panel>
    </Row>
    <div style={{ marginTop: 26 }}>
      <ArtRow ids={["gift-of-the-rift", "gift-akali-promo"]} delay={58} height={228} />
    </div>
    <div style={{ marginTop: 24 }}>
      <Callout delay={74} code={data.giftOfTheRift.release.toUpperCase()}>
        {data.giftOfTheRift.note}
      </Callout>
    </div>
  </Scene>
);
