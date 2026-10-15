// Layout mocks for the 1080p rebuild of Blevins' Radiance Pre-Rift guide. One settled frame per
// layout and moment, so Sam can pick a direction before the timed comp is built. The cam is the
// real 116x77 PIP from the OBS recording, upscaled as it would be in the edit, so softness shows.
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import "../fonts";

export const MOCK_W = 1920;
export const MOCK_H = 1080;

const FONT = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const BLUE = "#11b6fb";
const GREEN = "#1bef19";
const GOLD = "#c9a45c";
const GRAD = `linear-gradient(90deg, ${BLUE}, ${GREEN})`;
const CARD_RATIO = 1039 / 744;

export type Layout = "row" | "rail" | "wash";
export type Moment = "commons" | "legend" | "intro";

export interface PreRiftMockProps {
  layout: Layout;
  moment: Moment;
  /** Rail only: "gold" = SS Riftbound house look (navy Origins plate), "tes" = TES black plate with the arrows. */
  theme?: "gold" | "tes";
  /** Rail only: the background plate under prerift-mock/. */
  plate?: string;
}

interface Theme { plate: string; ground: string; panel: string; edge: string; label: string; accent: string; ring: string }
const THEMES: Record<"gold" | "tes", Theme> = {
  gold: { plate: "origins-plate.webp", ground: "#0b1a2b", panel: "linear-gradient(90deg, rgba(5,12,22,0.85), rgba(5,12,22,0.55))",
    edge: `${GOLD}55`, label: GOLD, accent: `linear-gradient(90deg, ${GOLD}, #f1d79a)`, ring: GOLD },
  // a lighter panel so the plate's arrows still glow through behind the rail
  tes: { plate: "review-plate.jpg", ground: "#0d0d0d", panel: "linear-gradient(90deg, rgba(0,0,0,0.55), rgba(0,0,0,0.2))",
    edge: `${GREEN}44`, label: GREEN, accent: GRAD, ring: GREEN },
};

interface Scene {
  legend: { champion: string; title: string; card: string };
  cards: string[];
  focus: number;
  tag: string;
  cam: string;
}

const SCENES: Record<"commons" | "legend", Scene> = {
  commons: {
    legend: { champion: "Ekko", title: "Boy Who Shattered Time", card: "RAD-139" },
    cards: ["RAD-003", "RAD-008"],
    focus: 1,
    tag: "COMMON 2 OF 4",
    cam: "pip_140.png",
  },
  legend: {
    legend: { champion: "Ziggs", title: "Hexplosives Expert", card: "RAD-141" },
    cards: ["RAD-141"],
    focus: 0,
    tag: "SEEDED LEGEND 2 OF 9",
    cam: "pip_905.png",
  },
};

const card = (id: string) => staticFile(`deck-cards/${id}.webp`);
const mock = (f: string) => staticFile(`prerift-mock/${f}`);

/** One card, SS card-row style: the focused card grows, lifts and glows; the others step back. */
const Card: React.FC<{ id: string; h: number; focus: boolean; dim: boolean; ring?: string }> = ({ id, h, focus, dim, ring = GREEN }) => {
  const w = h / CARD_RATIO;
  const s = focus ? 1.12 : dim ? 0.88 : 1;
  return (
    <div style={{ position: "relative", width: w, height: h, flex: "none", transform: `translateY(${focus ? -22 : 0}px) scale(${s})`, zIndex: focus ? 10 : 1,
      filter: dim ? "brightness(0.62) blur(5px)" : undefined }}>
      {focus && <div style={{ position: "absolute", inset: -6, borderRadius: w * 0.05, background: ring, filter: "blur(22px)", opacity: 0.55 }} />}
      <Img src={card(id)} style={{ position: "absolute", inset: 0, width: w, height: h, borderRadius: w * 0.045,
        boxShadow: `0 18px 44px rgba(0,0,0,0.6)${focus ? `, 0 0 0 4px ${ring}` : ""}` }} />
    </div>
  );
};

/** The corner cam: the OBS PIP crop in a rounded window; the name tag covers the old overlay's baked arrow. */
const Cam: React.FC<{ src: string; x: number; y: number; w: number; accent?: string }> = ({ src, x, y, w, accent = GRAD }) => {
  const h = w * 77 / 116;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h }}>
      <div style={{ position: "absolute", inset: -4, borderRadius: 20, background: accent }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: 16, overflow: "hidden", boxShadow: "0 16px 40px rgba(0,0,0,0.55)" }}>
        <Img src={mock(src)} style={{ width: w, height: h, objectFit: "cover" }} />
      </div>
      <div style={{ position: "absolute", right: -4, bottom: -4, width: w * 0.46, height: h * 0.36, borderRadius: "18px 0 20px 0", background: accent,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: FONT, fontWeight: 800, fontSize: 30, letterSpacing: 2, color: "#0d0d0d" }}>BLEVINS</div>
    </div>
  );
};

const Logo: React.FC<{ x: number; y: number; h: number }> = ({ x, y, h }) => (
  <Img src={staticFile("brand/tes-logo.png")} style={{ position: "absolute", left: x, top: y, height: h }} />
);

const Chip: React.FC<{ x: number; y: number; top: string; main: string; accent?: string; align?: "left" | "right" }> = ({ x, y, top, main, accent = GRAD, align = "left" }) => (
  <div style={{ position: "absolute", [align]: x, top: y, fontFamily: FONT, color: "#fff", textAlign: align }}>
    <div style={{ fontWeight: 500, fontSize: 24, letterSpacing: 4, opacity: 0.8 }}>{top}</div>
    <div style={{ fontWeight: 800, fontSize: 46, lineHeight: 1.1 }}>{main}</div>
    <div style={{ height: 6, width: 160, marginTop: 12, background: accent, borderRadius: 3, marginLeft: align === "right" ? "auto" : 0 }} />
  </div>
);

const Row: React.FC<{ s: Scene; h: number; ring?: string }> = ({ s, h, ring }) => (
  <div style={{ display: "flex", gap: 56, alignItems: "center" }}>
    {s.cards.map((id, i) => <Card key={id} id={id} h={h} focus={s.cards.length > 1 && i === s.focus} dim={s.cards.length > 1 && i !== s.focus} ring={ring} />)}
  </div>
);

/** A: the SS card row as-is. TES plate, cards centred, corner cam. */
const RowLayout: React.FC<{ s: Scene; legendMoment: boolean }> = ({ s, legendMoment }) => (
  <AbsoluteFill>
    <Img src={mock("review-plate.jpg")} style={{ width: MOCK_W, height: MOCK_H }} />
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingRight: legendMoment ? 0 : 260, paddingTop: 40 }}>
      <Row s={s} h={legendMoment ? 800 : 680} />
    </AbsoluteFill>
    <Chip x={60} y={60} align="right" top={s.tag} main={legendMoment ? `${s.legend.champion}, ${s.legend.title}` : `${s.legend.champion} commons`} />
    <Cam src={s.cam} x={1920 - 380 - 48} y={1080 - 252 - 48} w={380} />
  </AbsoluteFill>
);

/** B: the seeded legend pinned on a left rail for its whole section; commons fly into the right. */
const RailLayout: React.FC<{ s: Scene; legendMoment: boolean; t: Theme }> = ({ s, legendMoment, t }) => (
  <AbsoluteFill style={{ background: t.ground }}>
    <Img src={mock(t.plate)} style={{ width: MOCK_W, height: MOCK_H, opacity: 0.9 }} />
    <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 600, background: t.panel, borderRight: `2px solid ${t.edge}` }} />
    <div style={{ position: "absolute", left: 70, top: 56, fontFamily: FONT, color: t.label, fontWeight: 500, fontSize: 24, letterSpacing: 5 }}>SEEDED LEGEND</div>
    <div style={{ position: "absolute", left: 70, top: 100 }}>
      <Card id={s.legend.card} h={560} focus={false} dim={false} />
    </div>
    <div style={{ position: "absolute", left: 70, top: 684, width: 460, fontFamily: FONT, color: "#fff" }}>
      <div style={{ fontWeight: 800, fontSize: 48, lineHeight: 1 }}>{s.legend.champion}</div>
      <div style={{ fontWeight: 400, fontSize: 28, opacity: 0.8, marginTop: 6 }}>{s.legend.title}</div>
    </div>
    <Cam src={s.cam} x={70} y={800} w={340} accent={t.accent} />
    <div style={{ position: "absolute", left: 600, right: 0, top: 0, bottom: 0, display: "flex", justifyContent: "center", alignItems: "center" }}>
      {legendMoment ? (
        <div style={{ fontFamily: FONT, color: "#fff", textAlign: "center" }}>
          <div style={{ fontWeight: 500, fontSize: 30, letterSpacing: 6, color: t.label }}>NEXT UP</div>
          <div style={{ fontWeight: 800, fontSize: 120, lineHeight: 1.05 }}>{s.legend.champion}</div>
          <div style={{ fontWeight: 400, fontSize: 44, opacity: 0.85 }}>{s.legend.title}</div>
          <div style={{ height: 8, width: 240, margin: "28px auto 0", background: t.accent, borderRadius: 4 }} />
          <div style={{ fontWeight: 500, fontSize: 28, letterSpacing: 4, marginTop: 28, opacity: 0.7 }}>4 COMMONS + A WILD CARD</div>
        </div>
      ) : (
        <div style={{ paddingTop: 150 }}><Row s={s} h={640} ring={t.ring} /></div>
      )}
    </div>
    {!legendMoment && <Chip x={60} y={56} align="right" top={s.tag} main="Commons to look out for" accent={t.accent} />}
  </AbsoluteFill>
);

/** C: the focused card's own art, blown up and blurred, as the ground; a big section title. */
const WashLayout: React.FC<{ s: Scene; legendMoment: boolean }> = ({ s, legendMoment }) => {
  const hero = s.cards[s.focus];
  return (
    <AbsoluteFill style={{ background: "#0d0d0d", overflow: "hidden" }}>
      <Img src={card(hero)} style={{ position: "absolute", left: -160, top: -760, width: 2240, height: 2240 * CARD_RATIO, objectFit: "cover",
        filter: "blur(46px) brightness(0.5) saturate(1.25)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(0,0,0,0.6) 100%)" }} />
      <div style={{ position: "absolute", left: 64, top: 52, fontFamily: FONT, color: "#fff" }}>
        <div style={{ fontWeight: 500, fontSize: 26, letterSpacing: 5, opacity: 0.85 }}>RADIANCE PRE-RIFT GUIDE</div>
        <div style={{ fontWeight: 800, fontSize: 92, lineHeight: 1, marginTop: 6 }}>{s.legend.champion.toUpperCase()}</div>
        <div style={{ height: 8, width: 220, marginTop: 14, background: GRAD, borderRadius: 4 }} />
        <div style={{ fontWeight: 500, fontSize: 28, letterSpacing: 3, marginTop: 14, opacity: 0.85 }}>{s.tag}</div>
      </div>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", paddingLeft: 380, paddingTop: 40 }}>
        <Row s={s} h={legendMoment ? 840 : 760} />
      </AbsoluteFill>
      <Cam src={s.cam} x={64} y={1080 - 252 - 56} w={380} />
    </AbsoluteFill>
  );
};

/** Shared intro: the full-frame cam from the first 32 s, framed beside the title. */
const Intro: React.FC = () => (
  <AbsoluteFill>
    <Img src={mock("review-plate.jpg")} style={{ width: MOCK_W, height: MOCK_H }} />
    <div style={{ position: "absolute", left: 110, top: 150, width: 1100, height: 1100 * 336 / 496 }}>
      <div style={{ position: "absolute", inset: -5, borderRadius: 26, background: GRAD }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: 22, overflow: "hidden" }}>
        {/* the cam fills x 72..568, y 0..336 of the 640x360 intro frame */}
        <Img src={mock("intro_12.png")} style={{ position: "absolute", width: 1100 * 640 / 496, left: -72 * 1100 / 496, top: 0 }} />
      </div>
    </div>
    <div style={{ position: "absolute", left: 1290, top: 300, width: 560, fontFamily: FONT, color: "#fff" }}>
      <div style={{ fontWeight: 500, fontSize: 30, letterSpacing: 6, opacity: 0.85 }}>LIMITED GUIDE</div>
      <div style={{ fontWeight: 800, fontSize: 100, lineHeight: 0.98, marginTop: 10 }}>RADIANCE PRE-RIFT</div>
      <div style={{ height: 8, width: 240, marginTop: 22, background: GRAD, borderRadius: 4 }} />
      <div style={{ fontWeight: 400, fontSize: 40, marginTop: 22, opacity: 0.9 }}>Commons to look out for, for all 9 seeded legends</div>
    </div>
    <Logo x={1290} y={860} h={120} />
  </AbsoluteFill>
);

export const PreRiftMock: React.FC<PreRiftMockProps> = ({ layout, moment, theme = "gold", plate }) => {
  if (moment === "intro") return <Intro />;
  const s = SCENES[moment];
  const legendMoment = moment === "legend";
  if (layout === "rail") {
    const t = THEMES[theme];
    return <RailLayout s={s} legendMoment={legendMoment} t={plate ? { ...t, plate } : t} />;
  }
  if (layout === "wash") return <WashLayout s={s} legendMoment={legendMoment} />;
  return <RowLayout s={s} legendMoment={legendMoment} />;
};
