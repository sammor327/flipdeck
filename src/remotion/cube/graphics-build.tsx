// Graphics for the lead and the "how you run one" stretch of the script: what's
// in the box, singleton, the pack recipe, the draft, the deck you build, the
// domain-identity rule and the pod sizes.
//
// Copy rule for this set: plain spoken English, no em dashes, nothing a first-
// time drafter would have to look up. Where a card type or a cost is easier to
// show than to describe, show the real card.
import React from "react";
import { Img, staticFile } from "remotion";
import { INK, INK_2, MUTED, TES_BLUE } from "../../lib/social/tokens";
import { Callout, Chip, Panel, Scene, StepRow, Tick, gradientText, useLayout, useRise } from "../kit/ui";
import { DECK, DOMAINS, DOMAIN_COLORS, PER_DOMAIN, RUNES_PER_TYPE, SECTIONS } from "./props";
import {
  ASSORTED_POOL,
  CUBE_TOTAL,
  PACK,
  PACKS_PER_PLAYER,
  POD_SIZES,
  TOTAL_RUNES,
  excess,
  packSize,
  planPod,
} from "./timeline";
import {
  CardFan,
  CardImg,
  CostPip,
  DomainChip,
  DomainDots,
  PackStack,
  SceneHead,
  StackBar,
  StatBlock,
  cardDomains,
} from "./ui";

type G = React.FC<{ duration: number }>;

const pod = (players: number) => planPod(players, DECK.main, DECK.battlefields);

/** Top-end cards from across the box. Decorative, so deliberately unlabelled. */
const HERO_FAN = ["volibear", "master-yi", "time-warp", "baron-nashor", "the-ruination"];

// ── Title ───────────────────────────────────────────────────────────────────

export const TitleGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <Img
        src={staticFile("brand/tes-logo.png")}
        style={{ ...useRise(0, 30), width: landscape ? 280 : 320, marginBottom: 28 }}
      />
      <div style={{ ...useRise(4, 40), fontSize: landscape ? 136 : 122, fontWeight: 800, lineHeight: 0.95, ...gradientText }}>
        RIFTBOUND
        <br />
        CUBE
      </div>
      <div
        style={{
          ...useRise(10, 30),
          fontSize: landscape ? 38 : 40,
          fontWeight: 500,
          color: INK_2,
          marginTop: 24,
          maxWidth: landscape ? 1000 : undefined,
          lineHeight: 1.28,
        }}
      >
        Build the box once. Draft it forever. Never open a card you didn&rsquo;t pick.
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 30, flexWrap: "wrap" }}>
        <Chip delay={16}>{CUBE_TOTAL} cards</Chip>
        <Chip delay={19}>{DOMAINS.length} domains</Chip>
        <Chip delay={22}>{packSize()}-card packs</Chip>
        <Chip delay={25} accent={TES_BLUE}>
          One of each
        </Chip>
      </div>
      {/* Cards sit bottom-right in landscape, where the arrow plates leave the
          frame quietest; portrait stacks them under the chips instead. */}
      <div
        style={{
          position: landscape ? "absolute" : "relative",
          right: landscape ? -40 : undefined,
          bottom: landscape ? 40 : undefined,
          marginTop: landscape ? 0 : 40,
        }}
      >
        <CardFan slugs={HERO_FAN} width={landscape ? 210 : 176} delay={20} overlap={landscape ? 92 : 78} />
      </div>
    </Scene>
  );
};

// ── What's in the box ───────────────────────────────────────────────────────

export const CompositionGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="WHAT'S IN THE BOX" title={`${CUBE_TOTAL} cards, six equal domains`} size={72} />

    <StackBar
      delay={8}
      segments={[
        ...DOMAINS.map((d) => ({ label: d.toUpperCase(), count: PER_DOMAIN, color: DOMAIN_COLORS[d] })),
        { label: "SIGNATURE", short: "SIG", count: SECTIONS.signature },
        { label: "LEGEND", short: "LGD", count: SECTIONS.legend },
        { label: "BATTLEFIELD", short: "FIELD", count: SECTIONS.battlefield },
      ]}
    />

    <div style={{ display: "flex", gap: 20, marginTop: 44 }}>
      <div style={{ flex: 1 }}>
        <Panel delay={30}>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3, color: TES_BLUE, marginBottom: 12 }}>
            THE SAME IN ALL SIX
          </div>
          <div style={{ fontSize: 30, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>
            {PER_DOMAIN} cards each. Not 52 in one and 60 in another. If one domain is stronger than the rest, everyone
            just fights over it every week.
          </div>
        </Panel>
      </div>
      <div style={{ flex: 1 }}>
        <Panel delay={34} accent={TES_BLUE}>
          <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3, color: TES_BLUE, marginBottom: 12 }}>
            PLUS {TOTAL_RUNES} RUNES
          </div>
          <div style={{ fontSize: 30, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>
            {RUNES_PER_TYPE} of each type, on top of the {CUBE_TOTAL}. You never draft runes. They sit in a shared pool
            and you take what you need once your deck is done.
          </div>
        </Panel>
      </div>
    </div>
  </Scene>
);

// ── Singleton ───────────────────────────────────────────────────────────────

export const SingletonGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="THE ONE RULE YOU BORROW" title="One copy. Of everything." size={78} />

      <div style={{ display: "flex", gap: 26, alignItems: "center" }}>
        {/* Two real cards, each shown once, with their printed cost. The rule is
            easier to see than to state. */}
        <div style={{ display: "flex", gap: 18, flex: "none" }}>
          {["blood-rush", "petal-pixie"].map((slug, i) => (
            <div key={slug} style={{ textAlign: "center" }}>
              <CardImg slug={slug} width={landscape ? 150 : 168} rotate={i ? 4 : -4} delay={10 + i * 5} />
              <div style={{ marginTop: 14, display: "flex", justifyContent: "center", gap: 10, alignItems: "center" }}>
                <CostPip slug={slug} delay={18 + i * 4} size={32} />
                <DomainDots domains={cardDomains(slug)} size={13} />
              </div>
              <div style={{ marginTop: 8, fontSize: 22, fontWeight: 800, letterSpacing: 2, color: TES_BLUE }}>x1</div>
            </div>
          ))}
        </div>

        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 18 }}>
          <Panel delay={14}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
              <Tick size={32} color={TES_BLUE} />
              <div style={{ fontSize: 32, fontWeight: 800, color: INK }}>Pass a card and it&rsquo;s gone</div>
            </div>
            <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, lineHeight: 1.32 }}>
              No second copy is coming back around the table. So every pick you make actually matters.
            </div>
          </Panel>
          <Panel delay={18}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
              <Tick size={32} color={TES_BLUE} />
              <div style={{ fontSize: 32, fontWeight: 800, color: INK }}>No two drafts are the same</div>
            </div>
            <div style={{ fontSize: 28, fontWeight: 500, color: INK_2, lineHeight: 1.32 }}>
              What lands in your seat this week won&rsquo;t be what lands there next week, even from the same box.
            </div>
          </Panel>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <Callout delay={26} tone="deny">
          <strong style={{ fontWeight: 800 }}>The catch:</strong> you can&rsquo;t stack four copies of anything. That is
          what stops the box turning into one best deck everybody already knows.
        </Callout>
      </div>
    </Scene>
  );
};

// ── The pack recipe ─────────────────────────────────────────────────────────

/**
 * Names the card type next to an actual example of it. Fixed flex so the two
 * examples always sit side by side: letting them wrap pushes the callout down
 * into the corner the wordmark occupies.
 */
const TypeExample: React.FC<{
  slug: string;
  label: string;
  note: string;
  accent: string;
  width: number;
  delay: number;
}> = ({ slug, label, note, accent, width, delay }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 18, flex: 1, minWidth: 0 }}>
    <CardImg slug={slug} width={width} delay={delay} accent={accent} />
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 3, color: accent }}>{label}</div>
      <div style={{ ...useRise(delay + 4, 14), fontSize: 23, fontWeight: 500, color: INK_2, marginTop: 6, lineHeight: 1.28 }}>
        {note}
      </div>
    </div>
  </div>
);

export const PackRecipeGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="BUILDING A PACK" title="Fifteen cards, never random" size={74} />

      <div style={{ ...useRise(8, 20), display: "flex", justifyContent: "center", marginBottom: 26 }}>
        <PackStack counts={{ assorted: PACK.assorted, legend: PACK.legend, battlefield: PACK.battlefield }} delay={10} />
      </div>

      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 26, marginBottom: 28 }}>
        <StatBlock delay={40} value={PACK.assorted} label="assorted" size={70} />
        <div style={{ ...useRise(42, 12), fontSize: 42, color: MUTED, fontWeight: 500 }}>+</div>
        <StatBlock delay={44} value={PACK.legend} label="legend" accent={TES_BLUE} size={70} />
        <div style={{ ...useRise(46, 12), fontSize: 42, color: MUTED, fontWeight: 500 }}>+</div>
        <StatBlock delay={48} value={PACK.battlefield} label="battlefields" accent="#f2c53d" size={70} />
        <div style={{ ...useRise(50, 12), fontSize: 42, color: MUTED, fontWeight: 500 }}>=</div>
        <StatBlock delay={52} value={packSize()} label="cards" size={70} />
      </div>

      {/* New drafters often have not seen a legend or a battlefield card, and a
          battlefield is printed landscape, which no amount of copy conveys. */}
      <div style={{ display: "flex", gap: landscape ? 34 : 22, marginBottom: 22 }}>
        <TypeExample
          slug="sett"
          label="A LEGEND"
          note="Your champion. One in every pack, so you always get three."
          accent={TES_BLUE}
          width={landscape ? 118 : 124}
          delay={54}
        />
        {/* Wider than the legend on purpose: a battlefield is printed landscape,
            and at the legend's width the art is too small to see that. */}
        <TypeExample
          slug="dragon-roost"
          label="A BATTLEFIELD"
          note="Printed sideways. Two per pack, and you keep three at the end."
          accent="#f2c53d"
          width={landscape ? 210 : 196}
          delay={58}
        />
      </div>

      {/* No `code` tag: with the card examples in, this scene's body reaches far
          enough down that a right-aligned tag lands under the wordmark. */}
      <Callout delay={64}>
        Same recipe every time, so everyone ends up with{" "}
        <strong style={{ fontWeight: 800 }}>
          {PACK.legend * PACKS_PER_PLAYER} legends and {PACK.battlefield * PACKS_PER_PLAYER} battlefields
        </strong>
        , however the picks fall. Real packs promise you neither.
      </Callout>
    </Scene>
  );
};

// ── How the draft runs ──────────────────────────────────────────────────────

const PassArrow: React.FC<{ label: string; dir: "L" | "R"; delay: number }> = ({ label, dir, delay }) => (
  <div
    style={{
      ...useRise(delay, 22),
      flex: 1,
      padding: "22px 26px",
      borderRadius: 18,
      border: `2px solid ${TES_BLUE}55`,
      backgroundColor: `${TES_BLUE}12`,
      textAlign: "center",
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 3, color: MUTED }}>{label}</div>
    <div style={{ fontSize: 92, fontWeight: 800, color: TES_BLUE, lineHeight: 1.05 }}>{dir === "L" ? "←" : "→"}</div>
    <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 3, color: INK }}>
      PASS {dir === "L" ? "LEFT" : "RIGHT"}
    </div>
  </div>
);

export const DraftFlowGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="RUNNING THE DRAFT" title="Take one. Pass the rest." size={76} />

    <div style={{ display: "flex", gap: 18, marginBottom: 32 }}>
      <PassArrow label="PACK 1" dir="L" delay={10} />
      <PassArrow label="PACK 2" dir="R" delay={14} />
      <PassArrow label="PACK 3" dir="L" delay={18} />
    </div>

    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <StepRow
        n={1}
        title="Shuffle each section on its own"
        detail={`${ASSORTED_POOL} assorted, ${SECTIONS.legend} legend slots, ${SECTIONS.battlefield} battlefields`}
        delay={26}
      />
      <StepRow
        n={2}
        title={`Deal ${PACK.assorted} plus ${PACK.legend} plus ${PACK.battlefield} into a face-down pile`}
        detail="They are piles, not sealed packs. Put a die on top so nobody peeks."
        delay={31}
      />
      <StepRow
        n={3}
        title="Everyone opens together, takes one, passes"
        detail="When a pack runs out, open the next one and swap direction"
        delay={36}
      />
    </div>
  </Scene>
);

// ── What you build ──────────────────────────────────────────────────────────

const DeckPiece: React.FC<{
  value: string;
  label: string;
  detail: string;
  accent: string;
  delay: number;
}> = ({ value, label, detail, accent, delay }) => (
  <div
    style={{
      ...useRise(delay, 28),
      flex: 1,
      padding: "24px 22px 26px",
      borderRadius: 20,
      border: `2px solid ${accent}55`,
      backgroundColor: `${accent}10`,
    }}
  >
    <div style={{ fontSize: 76, fontWeight: 800, color: accent, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>
      {value}
    </div>
    <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 2, color: INK, marginTop: 10 }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 500, color: MUTED, marginTop: 8, lineHeight: 1.3 }}>{detail}</div>
  </div>
);

export const DeckBuildGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="AFTER THE DRAFT" title="What you actually build" size={74} />

    <div style={{ display: "flex", gap: 18, marginBottom: 28 }}>
      <DeckPiece
        value={String(DECK.main)}
        label="MAIN DECK"
        detail={`The minimum is ${DECK.officialMin}. This box is built to feed ${DECK.main}.`}
        accent={TES_BLUE}
        delay={10}
      />
      <DeckPiece
        value={String(DECK.runes)}
        label="RUNES"
        detail={`Taken from the shared pool of ${TOTAL_RUNES}. You never draft these.`}
        accent="#35c46a"
        delay={14}
      />
      <DeckPiece
        value={String(DECK.battlefields)}
        label="BATTLEFIELDS"
        detail="All different. You drafted six, so you get to choose."
        accent="#f2c53d"
        delay={18}
      />
      <DeckPiece value="1" label="LEGEND" detail="Or none, and draw an extra card instead." accent="#b06cff" delay={22} />
    </div>

    <Callout delay={30}>
      Skipping your legend is allowed, and sometimes it is the better deck. If the three you opened don&rsquo;t fit the
      cards you drafted, take the extra card.
    </Callout>
  </Scene>
);

// ── Domain identity ─────────────────────────────────────────────────────────

export const DomainIdentityGraphic: G = ({ duration }) => {
  const { landscape } = useLayout();
  const settDomains = cardDomains("sett");
  return (
    <Scene duration={duration}>
      <SceneHead eyebrow="THE RULE PEOPLE FORGET" title="In Limited you get a splash" size={72} />

      <div style={{ display: "flex", gap: 22, alignItems: "stretch", marginBottom: 26 }}>
        <div style={{ flex: 1 }}>
          <Panel delay={10} accent={TES_BLUE}>
            <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 3, color: TES_BLUE, marginBottom: 18 }}>
              OPTION A
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 18 }}>
              <DomainChip domain="Fury" delay={14} solid />
              <DomainChip domain="Calm" delay={16} solid />
              <DomainChip domain="Mind" delay={18} solid />
            </div>
            <div style={{ fontSize: 30, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>
              Any three domains you like. Your legend doesn&rsquo;t have to be in them at all.
            </div>
          </Panel>
        </div>
        <div style={{ flex: 1.15 }}>
          <Panel delay={14} accent={TES_BLUE}>
            <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 3, color: TES_BLUE, marginBottom: 18 }}>
              OPTION B
            </div>
            <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
              {/* A real legend, so "your legend's two domains" is a thing you can
                  point at on the card rather than a phrase. */}
              <CardImg slug="sett" width={landscape ? 104 : 118} delay={18} />
              <div>
                <div style={{ display: "flex", gap: 9, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
                  {settDomains.map((d, i) => (
                    <DomainChip key={d} domain={d} delay={20 + i * 2} solid size={22} />
                  ))}
                  <div style={{ fontSize: 24, fontWeight: 800, color: MUTED }}>+</div>
                  <DomainChip domain="Chaos" delay={26} size={22} />
                </div>
                <div style={{ fontSize: 29, fontWeight: 500, color: INK_2, lineHeight: 1.3 }}>
                  Your legend&rsquo;s two, plus one more that you pick.
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Callout delay={32} code="LIMITED ONLY">
        In constructed you are stuck with your legend&rsquo;s two domains. In draft and sealed you are not, and your
        runes follow whichever three you land on.
      </Callout>
    </Scene>
  );
};

// ── Pod sizes ───────────────────────────────────────────────────────────────

const HEAD = ["PLAYERS", "PACKS", "CARDS DEALT", "DECKS NEED", "SPARE"];

export const PodSizesGraphic: G = ({ duration }) => (
  <Scene duration={duration}>
    <SceneHead eyebrow="SMALLER TABLES" title="Only the count changes" size={74} />

    <div style={{ ...useRise(8, 24), borderRadius: 22, border: "2px solid rgba(255,255,255,0.14)", overflow: "hidden" }}>
      <div style={{ display: "flex", padding: "18px 30px", backgroundColor: "rgba(255,255,255,0.06)" }}>
        {HEAD.map((h, i) => (
          <div
            key={h}
            style={{
              flex: i === 0 ? 0.8 : 1,
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: 3,
              color: MUTED,
              textAlign: i === 0 ? "left" : "center",
            }}
          >
            {h}
          </div>
        ))}
      </div>
      {POD_SIZES.map((players, r) => {
        const plan = pod(players);
        const cells = [plan.packs, plan.assorted.dealt, plan.assorted.need, excess(plan.assorted)];
        return (
          <div
            key={players}
            style={{
              ...useRise(14 + r * 5, 20),
              display: "flex",
              alignItems: "center",
              padding: "24px 30px",
              borderTop: "1px solid rgba(255,255,255,0.09)",
              backgroundColor: r === 0 ? `${TES_BLUE}12` : "transparent",
            }}
          >
            <div style={{ flex: 0.8, fontSize: 46, fontWeight: 800, color: r === 0 ? TES_BLUE : INK }}>{players}</div>
            {cells.map((c, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  fontSize: 40,
                  fontWeight: i === 3 ? 800 : 500,
                  textAlign: "center",
                  color: i === 3 ? TES_BLUE : INK_2,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {c}
              </div>
            ))}
          </div>
        );
      })}
    </div>

    <div style={{ marginTop: 26 }}>
      <Callout delay={32}>
        Four players feels a bit thin. Keep the same cards and just cut them into more packs:{" "}
        <strong style={{ fontWeight: 800 }}>four packs of eleven</strong>, or five packs of nine.
      </Callout>
    </div>
  </Scene>
);
