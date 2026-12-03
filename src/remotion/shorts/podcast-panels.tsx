// Inserts added for WP72 round 2 (Sam's Desk notes, 2026-12-02): data panels
// (top 8, ban count, player plate, end card), a face-down card that flips, cards
// that land on a pile, a cut-out head that talks in a speech bubble, and an
// event graphic that flies up. TES look: grain + arrow ground, square plates on
// a 1px frame, white numbers, green names, no rounded accent-edged boxes.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile } from "remotion";
import type { CardInsert, PanelData } from "./podcast-props";

const W = 1080;
const H = 1920;
const FAMILY = "'Akzidenz-Grotesk Next', 'Segoe UI', sans-serif";
const TES_BLUE = "#11b6fb";
const TES_GREEN = "#1bef19";
const TES_GRAD = `linear-gradient(120deg, ${TES_BLUE}, ${TES_GREEN})`;
const PLATE = "#10151d";
const FRAME = "#26303c";
const BAN_RED = "#ff4b4b";

const ease = (frame: number, from: number, len: number) =>
  interpolate(frame, [from, from + len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });

/** One cluster of the TES arrows (GenericBG2's left edge) faded into the grain. */
const Arrows: React.FC<{ top: number; flip?: boolean }> = ({ top, flip }) => {
  const fadeV = "linear-gradient(180deg, transparent 0%, #000 22%, #000 72%, transparent 100%)";
  const fadeH = "linear-gradient(90deg, #000 35%, transparent 92%)";
  return (
    <div style={{ position: "absolute", top, left: flip ? W - 760 : 0, width: 760, height: 1080, opacity: 0.55,
      transform: flip ? "scale(-1, -1)" : undefined, WebkitMaskImage: fadeV, maskImage: fadeV }}>
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", WebkitMaskImage: fadeH, maskImage: fadeH }}>
        <Img src={staticFile("brand/bg/GenericBG2.png")} style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080, maxWidth: "none" }} />
      </div>
    </div>
  );
};

/** The ground the TES thumbs use: grain plate, two arrow clusters, a soft green centre. */
export const TesGround: React.FC = () => (
  <>
    <AbsoluteFill style={{ backgroundColor: "#0b0c0d" }} />
    <Img src={staticFile("brand/bg/GenericBG3.png")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }} />
    <Arrows top={330} />
    <Arrows top={860} flip />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 65% 40% at 50% 55%, rgba(27,239,25,0.08), rgba(0,0,0,0) 70%)" }} />
  </>
);

const Kicker: React.FC<{ text: string; size?: number }> = ({ text, size = 40 }) => (
  <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: size, letterSpacing: 6, backgroundImage: TES_GRAD,
    WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{text}</div>
);

// ---------------------------------------------------------------- panels

const Top8: React.FC<{ d: Extract<PanelData, { kind: "top8" }>; frame: number }> = ({ d, frame }) => {
  const rowH = 104;
  const top = 640;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <div style={{ position: "absolute", top: 140, left: 70, right: 70, opacity: ease(frame, 0, 10) }}>
        <Kicker text={d.kicker} />
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 96, lineHeight: 1, color: "#fff", marginTop: 6, textShadow: "0 6px 24px rgba(0,0,0,0.8)" }}>{d.title}</div>
      </div>
      {d.rows.map((r, i) => {
        const p = ease(frame, 4 + i * 3, 12);
        const dim = r.hl ? 1 : interpolate(frame, [40, 52], [1, 0.42], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={r.rank} style={{ position: "absolute", left: 70, right: 70, top: top + i * rowH, height: rowH - 12,
            transform: `translateX(${(1 - p) * 140}px)`, opacity: p * dim, display: "flex", alignItems: "center",
            background: r.hl ? "rgba(27,239,25,0.13)" : PLATE, border: `1px solid ${r.hl ? "rgba(27,239,25,0.55)" : FRAME}` }}>
            <div style={{ width: 96, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 52, color: "#fff" }}>{r.rank}</div>
            <Img src={staticFile(r.icon)} style={{ width: rowH - 12, height: rowH - 12, objectFit: "cover" }} />
            <div style={{ marginLeft: 26, display: "flex", flexDirection: "column", justifyContent: "center", minWidth: 0 }}>
              <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 40, lineHeight: 1.05, color: "#fff", whiteSpace: "nowrap" }}>{r.tag}</div>
              <div style={{ fontFamily: FAMILY, fontWeight: 700, fontSize: 26, letterSpacing: 2, lineHeight: 1.2, textTransform: "uppercase",
                color: r.hl ? TES_GREEN : "#9fb0c0", whiteSpace: "nowrap" }}>{r.legend}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Bans: React.FC<{ d: Extract<PanelData, { kind: "bans" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const cols = 6;
  const cw = 156;
  const ch = Math.round(cw * (1039 / 744));
  const gap = 14;
  const gridW = cols * cw + (cols - 1) * gap;
  const left0 = (W - gridW) / 2;
  const top0 = 880;
  const focus = interpolate(frame, [34, 46], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const count = Math.round(interpolate(frame, [6, 30], [0, Number(d.count) || 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <Img src={staticFile(d.logo)} style={{ position: "absolute", top: 130, left: "50%", width: 440, transform: `translateX(-50%) scale(${0.9 + 0.1 * ease(frame, 0, 12)})`,
        opacity: ease(frame, 0, 10), filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.85))" }} />
      <div style={{ position: "absolute", top: 590, left: 0, right: 0, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, color: "#fff",
        lineHeight: 1, textShadow: "0 6px 24px rgba(0,0,0,0.9)" }}>
        <div style={{ fontSize: 170, color: BAN_RED }}>{count}</div>
        <div style={{ fontSize: 64, letterSpacing: 2, marginTop: 4 }}>{d.label}</div>
      </div>
      {d.cards.map((c, i) => {
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, d.cards.length - row * cols);
        const rowLeft = left0 + ((cols - inRow) * (cw + gap)) / 2;
        const x = rowLeft + (i - row * cols) * (cw + gap);
        const y = top0 + row * (ch + gap);
        const p = spring({ frame: frame - 4 - i * 1.5, fps, config: { damping: 16, stiffness: 160 }, durationInFrames: 18 });
        const hl = d.hl.includes(i);
        const s = hl ? 1 + 0.5 * focus : 1;
        return (
          <div key={c} style={{ position: "absolute", left: x, top: y, width: cw, height: ch, zIndex: hl ? 20 : 1,
            transform: `translateY(${(1 - p) * 60}px) scale(${(0.85 + 0.15 * p) * s})`, opacity: Math.min(1, p * 1.5) * (hl ? 1 : 1 - 0.4 * focus),
            filter: hl ? `drop-shadow(0 0 ${22 * focus}px rgba(27,239,25,0.65))` : `grayscale(${0.7 * focus})` }}>
            <Img src={staticFile(c)} style={{ width: cw, height: ch, display: "block" }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Player: React.FC<{ d: Extract<PanelData, { kind: "player" }>; frame: number }> = ({ d, frame }) => {
  const p = ease(frame, 0, 14);
  return (
    <AbsoluteFill style={{ isolation: "isolate", overflow: "hidden" }}>
      <TesGround />
      <Img src={staticFile(d.photo)} style={{ position: "absolute", left: -150 + (1 - p) * -120, top: 600, height: 1320, opacity: p,
        filter: "drop-shadow(0 20px 50px rgba(0,0,0,0.7))" }} />
      <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 72%)" }} />
      <div style={{ position: "absolute", top: 640, right: 60, width: 660, textAlign: "right", opacity: ease(frame, 4, 12),
        transform: `translateX(${(1 - ease(frame, 4, 12)) * 80}px)` }}>
        {d.team ? <Kicker text={d.team} size={30} /> : null}
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 74, lineHeight: 0.98, color: "#fff", marginTop: 8, textShadow: "0 6px 24px rgba(0,0,0,0.9)",
          whiteSpace: "nowrap" }}>{d.name}</div>
      </div>
      {d.lines.map((l, i) => {
        const q = ease(frame, 12 + i * 6, 12);
        return (
          <div key={i} style={{ position: "absolute", right: 40, top: 900 + i * 220, width: 640, height: 196, display: "flex", alignItems: "center", overflow: "hidden",
            background: PLATE, border: `1px solid ${FRAME}`, opacity: q, transform: `translateX(${(1 - q) * 120}px)` }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 5, background: TES_GRAD }} />
            {l.icon ? <Img src={staticFile(l.icon)} style={{ width: 140, height: 140, objectFit: "cover", marginLeft: 20, flexShrink: 0 }} /> : null}
            <div style={{ marginLeft: 24, marginRight: 20, display: "flex", flexDirection: "column", minWidth: 0 }}>
              <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 84, lineHeight: 0.95, color: "#fff" }}>{l.big}</div>
              <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 30, letterSpacing: 1, color: TES_GREEN, textTransform: "uppercase", marginTop: 6, whiteSpace: "nowrap" }}>{l.event}</div>
              <div style={{ fontFamily: FAMILY, fontWeight: 700, fontSize: 24, letterSpacing: 1, color: "#9fb0c0", textTransform: "uppercase", marginTop: 2, whiteSpace: "nowrap" }}>{l.sub}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const End: React.FC<{ d: Extract<PanelData, { kind: "end" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const words = d.question.split(" ");
  const cards = d.cards ?? [];
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <div style={{ position: "absolute", top: 240, left: 60, right: 60, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 104,
        lineHeight: 1.02, letterSpacing: -1, textTransform: "uppercase", color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,0.85)",
        opacity: ease(frame, 0, 8), transform: `scale(${0.92 + 0.08 * ease(frame, 0, 12)})` }}>
        {words.map((w, i) => (
          <span key={i} style={{ color: d.accent && w.toUpperCase().replace(/[^A-Z0-9]/g, "") === d.accent.toUpperCase() ? TES_GREEN : "#fff" }}>{(i ? " " : "") + w}</span>
        ))}
      </div>
      {cards.map((c, i) => {
        const p = spring({ frame: frame - 4 - i * 5, fps, config: { damping: 14, stiffness: 120 }, durationInFrames: 24 });
        const n = cards.length;
        const x = W / 2 + (i - (n - 1) / 2) * 470;
        const tilt = (i - (n - 1) / 2) * 9;
        return (
          <div key={c} style={{ position: "absolute", left: x, top: 1050, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * p}) rotate(${tilt * p}deg)`, opacity: Math.min(1, p * 1.6) }}>
            <Img src={staticFile(c)} style={{ height: 640, borderRadius: 22, boxShadow: "0 30px 70px rgba(0,0,0,0.7)", display: "block" }} />
            {d.labels?.[i] ? (
              <div style={{ marginTop: 22, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 54, letterSpacing: 4, color: TES_GREEN,
                textShadow: "0 4px 16px rgba(0,0,0,0.9)" }}>{d.labels[i]}</div>
            ) : null}
          </div>
        );
      })}
      {d.image ? (
        <Img src={staticFile(d.image)} style={{ position: "absolute", left: 40, top: 620, width: W - 80, boxShadow: "0 30px 70px rgba(0,0,0,0.7)",
          opacity: ease(frame, 3, 10), transform: `translateY(${(1 - ease(frame, 3, 14)) * 120}px)` }} />
      ) : null}
      {(d.lines ?? []).map((l, i) => (
        <div key={i} style={{ position: "absolute", left: 60, right: 60, top: (d.image ? 1250 : 1500) + i * 96, textAlign: "center", fontFamily: FAMILY,
          fontWeight: 800, fontSize: i === 0 ? 72 : 46, letterSpacing: i === 0 ? 0 : 4, color: i === 0 ? TES_GREEN : "#fff", textTransform: "uppercase",
          opacity: ease(frame, 10 + i * 5, 10), textShadow: "0 4px 16px rgba(0,0,0,0.9)" }}>{l}</div>
      ))}
    </AbsoluteFill>
  );
};

/** A plain token plate for tokens with no published art (WP72: Sand Soldier). */
export const TokenCard: React.FC<{ name: string; h: number }> = ({ name, h }) => {
  const w = h * (744 / 1039);
  return (
    <div style={{ width: w, height: h, borderRadius: h * 0.035, background: "linear-gradient(160deg, #6b5330, #3a2b16)", position: "relative",
      boxShadow: "0 20px 40px rgba(0,0,0,0.6)", border: `${Math.max(2, h * 0.012)}px solid #d4ad55`, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FAMILY }}>
      <div style={{ fontWeight: 800, fontSize: h * 0.06, letterSpacing: 3, color: "#e9d29a" }}>TOKEN</div>
      <div style={{ fontWeight: 800, fontSize: h * 0.11, lineHeight: 1, color: "#fff", marginTop: h * 0.03, padding: "0 8%" }}>{name.toUpperCase()}</div>
    </div>
  );
};
const CardOrToken: React.FC<{ src: string; h: number }> = ({ src, h }) =>
  src.startsWith("token:") ? <TokenCard name={src.slice(6)} h={h} /> : <Img src={staticFile(src)} style={{ height: h, borderRadius: h * 0.035, display: "block", boxShadow: "0 20px 40px rgba(0,0,0,0.6)" }} />;

const SetCards: React.FC<{ d: Extract<PanelData, { kind: "set" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const n = d.cards.length;
  const h = n > 2 ? 520 : 640;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <Img src={staticFile(d.logo)} style={{ position: "absolute", top: 610, left: "50%", width: 600, transform: `translateX(-50%) scale(${0.9 + 0.1 * ease(frame, 0, 12)})`,
        opacity: ease(frame, 0, 10), filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.85))" }} />
      {d.cards.map((c, i) => {
        const p = spring({ frame: frame - 5 - i * 5, fps, config: { damping: 14, stiffness: 130 }, durationInFrames: 22 });
        // wide enough that a card never covers its neighbour's tag (WP72 01: Riven's BANNED tag)
        const x = W / 2 + (i - (n - 1) / 2) * (n > 2 ? 340 : 520);
        const tilt = (i - (n - 1) / 2) * 7;
        return (
          <div key={c + i} style={{ position: "absolute", left: x, top: 1180, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * p}) rotate(${tilt * p}deg)`,
            opacity: Math.min(1, p * 1.6), zIndex: 10 + i, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <CardOrToken src={c} h={h} />
            {d.tags?.[i] ? (
              <div style={{ marginTop: 18, padding: "10px 22px", background: PLATE, border: `1px solid ${FRAME}`, fontFamily: FAMILY, fontWeight: 800, fontSize: 34,
                letterSpacing: 5, color: BAN_RED, whiteSpace: "nowrap" }}>{d.tags[i]}</div>
            ) : null}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Boards: React.FC<{ d: Extract<PanelData, { kind: "boards" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const rowTop = [600, 1090];
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      {d.rows.map((r, ri) => {
        const at = Math.round(((r.atMs ?? ri * 500) / 1000) * fps);
        if (frame < at) return null;
        const f = frame - at;
        const top = rowTop[ri] ?? 600 + ri * 490;
        const lp = spring({ frame: f, fps, config: { damping: 14, stiffness: 130 }, durationInFrames: 22 });
        return (
          <div key={ri} style={{ position: "absolute", left: 0, right: 0, top, height: 470 }}>
            <div style={{ position: "absolute", left: 40, top: 0, padding: "8px 18px", background: PLATE, border: `1px solid ${FRAME}`, fontFamily: FAMILY,
              fontWeight: 800, fontSize: 30, letterSpacing: 4, color: TES_GREEN, opacity: lp, zIndex: 30 }}>{r.label}</div>
            <div style={{ position: "absolute", left: 50, top: 50, transform: `scale(${0.75 + 0.25 * lp})`, transformOrigin: "50% 50%", opacity: Math.min(1, lp * 1.6), zIndex: 20 }}>
              <CardOrToken src={r.legend} h={400} />
            </div>
            {(() => {
              // tokens pile up first (offset 30 px each), then the other cards follow in a row
              const toks = r.cards.filter((c) => c.startsWith("token:")).length;
              const h = 290;
              const w = h * (744 / 1039);
              let x = 390;
              return r.cards.map((c, i) => {
                const tok = c.startsWith("token:");
                const left = x;
                x = tok && i < toks - 1 ? x + 30 : x + w + (tok ? 18 : -22);
                const p = spring({ frame: f - 6 - i * 4, fps, config: { damping: 14, stiffness: 150 }, durationInFrames: 20 });
                return (
                  <div key={c + i} style={{ position: "absolute", left, top: 100 + (tok ? i * 14 : 0) - (1 - p) * 120, zIndex: 21 + i,
                    transform: `rotate(${tok ? -4 + i * 3 : 3}deg)`, opacity: Math.min(1, p * 1.8) }}>
                    <CardOrToken src={c} h={h} />
                  </div>
                );
              });
            })()}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Stat: React.FC<{ d: Extract<PanelData, { kind: "stat" }>; frame: number; fps: number }> = ({ d, frame, fps }) => (
  <AbsoluteFill style={{ isolation: "isolate" }}>
    <TesGround />
    <div style={{ position: "absolute", top: 150, left: 70, right: 70, opacity: ease(frame, 0, 10) }}>
      <Kicker text={d.kicker} />
      <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 62, lineHeight: 1.05, color: "#fff", marginTop: 6, textShadow: "0 6px 24px rgba(0,0,0,0.8)" }}>{d.title}</div>
    </div>
    <div style={{ position: "absolute", top: 640, left: 50, right: 50, display: "flex", gap: 30 }}>
      {d.cols.map((c, i) => {
        const p = spring({ frame: frame - 6 - i * 6, fps, config: { damping: 14, stiffness: 140 }, durationInFrames: 22 });
        const n = Math.round(interpolate(frame, [8 + i * 6, 34 + i * 6], [0, Number(c.big) || 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
        return (
          <div key={i} style={{ flex: 1, height: 760, background: c.hl ? "rgba(27,239,25,0.12)" : PLATE, border: `1px solid ${c.hl ? "rgba(27,239,25,0.55)" : FRAME}`,
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: Math.min(1, p * 1.5),
            transform: `translateY(${(1 - p) * 80}px)` }}>
            <Img src={staticFile(c.icon)} style={{ width: 240, height: 240, objectFit: "contain", filter: c.hl ? "drop-shadow(0 0 26px rgba(27,239,25,0.55))" : "none" }} />
            <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 190, lineHeight: 1, color: "#fff", marginTop: 30 }}>{Number.isNaN(Number(c.big)) ? c.big : n}</div>
            <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 40, letterSpacing: 4, color: c.hl ? TES_GREEN : "#9fb0c0", marginTop: 14, textAlign: "center",
              padding: "0 16px" }}>{c.label}</div>
          </div>
        );
      })}
    </div>
    {d.foot ? (
      <div style={{ position: "absolute", top: 1440, left: 60, right: 60, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 44, color: "#fff",
        letterSpacing: 2, opacity: ease(frame, 30, 10), textShadow: "0 4px 16px rgba(0,0,0,0.9)" }}>{d.foot}</div>
    ) : null}
  </AbsoluteFill>
);

export const PanelInsert: React.FC<{ insert: CardInsert; frame: number; fps: number }> = ({ insert, frame, fps }) => {
  const d = insert.panel;
  if (!d) return null;
  if (d.kind === "top8") return <Top8 d={d} frame={frame} />;
  if (d.kind === "bans") return <Bans d={d} frame={frame} fps={fps} />;
  if (d.kind === "player") return <Player d={d} frame={frame} />;
  if (d.kind === "set") return <SetCards d={d} frame={frame} fps={fps} />;
  if (d.kind === "boards") return <Boards d={d} frame={frame} fps={fps} />;
  if (d.kind === "stat") return <Stat d={d} frame={frame} fps={fps} />;
  if (d.kind === "wall") return <Wall d={d} frame={frame} fps={fps} />;
  if (d.kind === "hero") return <Hero d={d} frame={frame} fps={fps} />;
  if (d.kind === "augment") return <Augment d={d} frame={frame} fps={fps} />;
  if (d.kind === "comments") return <Comments d={d} frame={frame} fps={fps} />;
  if (d.kind === "roster") return <Roster d={d} frame={frame} fps={fps} />;
  return <End d={d} frame={frame} fps={fps} />;
};

// ---------------------------------------------------------------- card tricks

/** A main-deck card back: solid blue with the gold frame. No clean scan of the printed
 * back (League of Legends wordmark) was on hand, so Sam asked for this plain version. */
export const CardBack: React.FC<{ h: number }> = ({ h }) => {
  const w = h * (744 / 1039);
  const gold = "#d4ad55";
  return (
    <svg width={w} height={h} viewBox="0 0 744 1039" style={{ display: "block" }}>
      <defs>
        <radialGradient id="cbfill" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#173a63" />
          <stop offset="100%" stopColor="#0c1f38" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="744" height="1039" rx="34" fill="url(#cbfill)" />
      <rect x="26" y="26" width="692" height="987" rx="16" fill="none" stroke={gold} strokeWidth="5" />
      <rect x="46" y="46" width="652" height="947" rx="8" fill="none" stroke={gold} strokeWidth="1.6" opacity="0.6" />
    </svg>
  );
};

/** Speaker panel at the bottom for split layouts (the caller passes the live speaker layer). */
const SplitFrame: React.FC<{ speaker: React.ReactNode; children: React.ReactNode; panelH?: number }> = ({ speaker, children, panelH = 660 }) => (
  <AbsoluteFill style={{ isolation: "isolate" }}>
    <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: H - panelH, overflow: "hidden" }}>
      <TesGround />
      {children}
    </div>
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: panelH, overflow: "hidden", borderTop: `6px solid ${TES_GREEN}` }}>{speaker}</div>
  </AbsoluteFill>
);

export const FlipInsert: React.FC<{ insert: CardInsert; frame: number; fps: number; speaker: React.ReactNode }> = ({ insert, frame, fps, speaker }) => {
  const split = insert.layout === "split";
  const h = split ? 760 : 1120;
  const cy = split ? (H - 660) / 2 + 60 : 1060;
  const enter = spring({ frame, fps, config: { damping: 14, stiffness: 120 }, durationInFrames: 24 });
  const flipAt = Math.round(((insert.flipAtMs ?? 1200) / 1000) * fps);
  const turn = interpolate(frame, [flipAt, flipAt + Math.round(0.38 * fps)], [0, 180], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const lift = Math.sin((turn / 180) * Math.PI) * 0.12;
  const float = Math.sin(frame / 26) * 6;
  const card = (
    <div style={{ position: "absolute", left: W / 2, top: cy + float, perspective: 2400, transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * enter) * (1 + lift)})`,
      opacity: Math.min(1, enter * 1.6) }}>
      <div style={{ position: "relative", width: h * (744 / 1039), height: h, transformStyle: "preserve-3d", transform: `rotateY(${turn}deg) rotateZ(${-4 + turn / 45}deg)` }}>
        <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", filter: "drop-shadow(0 30px 60px rgba(0,0,0,0.7))" }}><CardBack h={h} /></div>
        <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}>
          <Img src={staticFile(insert.cards[0])} style={{ width: "100%", height: "100%", borderRadius: 26, boxShadow: "0 30px 70px rgba(0,0,0,0.7)" }} />
        </div>
      </div>
    </div>
  );
  return split ? <SplitFrame speaker={speaker}>{card}</SplitFrame> : <AbsoluteFill style={{ isolation: "isolate" }}><TesGround />{card}</AbsoluteFill>;
};

export const StackInsert: React.FC<{ insert: CardInsert; frame: number; fps: number; speaker: React.ReactNode }> = ({ insert, frame, fps, speaker }) => {
  const split = insert.layout !== "full";
  const areaH = split ? H - 660 : H;
  const h = split ? 640 : 900;
  const spots = [
    { x: -190, y: -10, r: -9 },
    { x: 20, y: 30, r: 4 },
    { x: 170, y: 110, r: -3 },
    { x: -40, y: 150, r: 7 },
  ];
  const cards = insert.cards.map((c, i) => {
    const at = Math.round(((insert.cardTimesMs?.[i] ?? i * 600) / 1000) * fps);
    if (frame < at) return null;
    const p = spring({ frame: frame - at, fps, config: { damping: 13, stiffness: 150, mass: 0.8 }, durationInFrames: 22 });
    const s = spots[i % spots.length];
    const land = insert.landscape?.[i];
    return (
      <div key={c} style={{ position: "absolute", left: W / 2 + s.x, top: areaH / 2 + 170 + s.y - (1 - p) * 420, zIndex: 10 + i,
        transform: `translate(-50%, -50%) rotate(${(land ? 90 : 0) + s.r * p + (1 - p) * 14}deg) scale(${1.15 - 0.15 * p})`, opacity: Math.min(1, p * 2) }}>
        <Img src={staticFile(c)} style={{ height: land ? h * 0.92 : h, borderRadius: 24, boxShadow: "0 30px 60px rgba(0,0,0,0.75)", display: "block" }} />
      </div>
    );
  });
  return split ? <SplitFrame speaker={speaker}>{cards}</SplitFrame> : <AbsoluteFill style={{ isolation: "isolate" }}><TesGround />{cards}</AbsoluteFill>;
};

/** Cut-out head that talks by flapping its top half (cut-out animation, at 12 steps a
 * second) with a speech bubble beside it. Sits over the live speaker, not full screen. */
export const BubbleOverlay: React.FC<{ insert: CardInsert; frame: number; fps: number }> = ({ insert, frame, fps }) => {
  const size = 430;
  // mouth line (between the lips) as a share of the head image's height: 0.68 on
  // KnightinGale's Registry square (0.585 is the bottom of his nose)
  const split = 0.68;
  const step = Math.floor((frame / fps) * 12) / 12; // hold each pose 1/12 s
  const idx = Math.floor((step * 1000) / 40);
  const m = insert.mouth ?? [];
  const raw = m.length ? Math.max(m[idx] ?? 0, m[idx + 1] ?? 0) : 0;
  const open = raw < 0.18 ? 0 : Math.min(1, raw);
  const enter = spring({ frame, fps, config: { damping: 12, stiffness: 170 }, durationInFrames: 18 });
  const outF = Math.round((insert.durationMs / 1000) * fps);
  const exit = interpolate(frame, [outF - 8, outF], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const s = enter * exit;
  const left = 40;
  const top = 1090;
  const head = insert.head ? staticFile(insert.head) : "";
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 52, pointerEvents: "none" }}>
      <div style={{ position: "absolute", left, top, width: size, height: size, transform: `scale(${s})`, transformOrigin: "30% 100%" }}>
        <div style={{ position: "absolute", left: size * 0.28, top: size * (split - 0.09), width: size * 0.44, height: size * 0.1, borderRadius: "45%",
          background: "#2b0b0d", opacity: open ? 1 : 0 }} />
        <Img src={head} style={{ position: "absolute", inset: 0, width: size, height: size, clipPath: `inset(${split * 100}% 0 0 0)`,
          filter: "drop-shadow(0 16px 30px rgba(0,0,0,0.6))" }} />
        <Img src={head} style={{ position: "absolute", inset: 0, width: size, height: size, clipPath: `inset(0 0 ${(1 - split) * 100}% 0)`,
          transformOrigin: `22% ${split * 100}%`, transform: `translateY(${-open * 26}px) rotate(${-open * 8}deg)`,
          filter: "drop-shadow(0 16px 30px rgba(0,0,0,0.6))" }} />
      </div>
      <div style={{ position: "absolute", left: 390, top: 950, width: 660, transform: `scale(${s})`, transformOrigin: "0% 100%" }}>
        <div style={{ position: "relative", background: "#fff", borderRadius: 60, padding: "34px 40px", border: "6px solid #000",
          fontFamily: FAMILY, fontWeight: 800, fontSize: 62, lineHeight: 1.04, color: "#000", textTransform: "uppercase", textAlign: "center",
          boxShadow: "0 18px 40px rgba(0,0,0,0.5)", whiteSpace: "pre-line" }}>
          {insert.text}
          <div style={{ position: "absolute", left: 30, bottom: -58, width: 0, height: 0, borderLeft: "26px solid transparent", borderRight: "50px solid transparent",
            borderTop: "62px solid #000" }} />
          <div style={{ position: "absolute", left: 38, bottom: -44, width: 0, height: 0, borderLeft: "18px solid transparent", borderRight: "38px solid transparent",
            borderTop: "48px solid #fff" }} />
        </div>
      </div>
    </div>
  );
};

/** An event graphic (16:9) that flies up from the bottom over the speaker and holds. */
export const FlyInsert: React.FC<{ insert: CardInsert; frame: number; fps: number }> = ({ insert, frame, fps }) => {
  const up = spring({ frame, fps, config: { damping: 15, stiffness: 110 }, durationInFrames: 28 });
  const outF = Math.round((insert.durationMs / 1000) * fps);
  const down = interpolate(frame, [outF - 10, outF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const w = W - 60;
  const y = 900 + (1 - up) * 1100 + down * 1100;
  return (
    <div style={{ position: "absolute", left: 30, top: y, width: w, zIndex: 45, transform: `rotate(${(1 - up) * 6 - 1.5}deg)` }}>
      {insert.text ? (
        <div style={{ display: "inline-block", marginBottom: 14, padding: "10px 22px", background: PLATE, border: `1px solid ${FRAME}`,
          fontFamily: FAMILY, fontWeight: 800, fontSize: 38, letterSpacing: 4, color: TES_GREEN, textTransform: "uppercase" }}>{insert.text}</div>
      ) : null}
      <Img src={staticFile(insert.image ?? insert.cards[0])} style={{ width: w, display: "block", boxShadow: "0 30px 70px rgba(0,0,0,0.75)", border: `1px solid ${FRAME}` }} />
    </div>
  );
};

// ---------------------------------------------------------------- C9 ARAM G2 Shorts round 2 (Sam's Desk notes, 2026-12-03)

/** deterministic 0..1 noise per index, so a "random" layout renders the same every frame */
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 12.9898 * salt + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const FALL_S = 0.3;

/** The picture's shake after a dropped object lands (px), for the frame `f` of the drop insert. */
export const dropShake = (f: number, fps: number) => {
  const land = Math.round(FALL_S * fps);
  const len = Math.round(0.45 * fps);
  if (f < land || f > land + len) return { x: 0, y: 0 };
  const k = 1 - (f - land) / len;
  const a = 26 * k * k;
  return { x: a * Math.sin(f * 2.7), y: a * 0.8 * Math.cos(f * 3.3) };
};

/** An object (a transparent PNG) that falls onto the table, squashes on impact with a dust puff,
 * and rides the picture's shake. Sits over the live speaker, not full screen. */
export const DropOverlay: React.FC<{ insert: CardInsert; frame: number; fps: number; shake: { x: number; y: number } }> = ({ insert, frame, fps, shake }) => {
  const land = Math.round(FALL_S * fps);
  const x = insert.dropX ?? W / 2;
  const y = insert.dropY ?? 1250;
  const w = insert.dropW ?? 520;
  const fall = interpolate(frame, [0, land], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.quad) });
  const top = -900 + (y + 900) * fall;
  const hit = frame >= land ? spring({ frame: frame - land, fps, config: { damping: 7, stiffness: 260, mass: 0.7 }, durationInFrames: 20 }) : 0;
  const squash = frame >= land ? 1 - hit : 0; // 1 at impact, back to 0
  const sy = 1 - 0.2 * squash;
  const sx = 1 + 0.12 * squash;
  const outF = Math.round((insert.durationMs / 1000) * fps);
  const fade = interpolate(frame, [outF - 6, outF], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dustP = frame >= land ? interpolate(frame - land, [0, Math.round(0.6 * fps)], [0, 1], { extrapolateRight: "clamp" }) : 0;
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 46, pointerEvents: "none", opacity: fade, transform: `translate(${shake.x}px, ${shake.y}px)` }}>
      {frame >= land
        ? Array.from({ length: 8 }).map((_, i) => {
            const dir = (i / 7) * 2 - 1;
            const r = 70 + 50 * rnd(i, 3);
            return (
              <div key={i} style={{ position: "absolute", left: x + dir * w * 0.45 + dir * 160 * dustP - r, top: y - r * 0.6 - 40 * dustP * rnd(i, 7),
                width: r * 2, height: r * 1.2, borderRadius: "50%", background: "rgba(205,195,180,0.55)", filter: "blur(18px)",
                opacity: (1 - dustP) * 0.9 }} />
            );
          })
        : null}
      <Img src={staticFile(insert.image ?? insert.cards[0])} style={{ position: "absolute", left: x - w / 2, top: top, width: w,
        transform: `translateY(-100%) scale(${sx}, ${sy}) rotate(${(1 - fall) * -8}deg)`, transformOrigin: "50% 100%",
        filter: "drop-shadow(0 24px 30px rgba(0,0,0,0.55))" }} />
    </div>
  );
};

/** A set logo over a wall of many small cards that cascade in, slightly askew. */
const Wall: React.FC<{ d: Extract<PanelData, { kind: "wall" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const cols = d.cols ?? (d.landscape ? 4 : 9);
  const gap = d.landscape ? 12 : 8;
  const w = (W - 60 - (cols - 1) * gap) / cols;
  const h = d.landscape ? w * 0.716 : w / 0.716;
  const top = d.logo ? 470 : 440;
  const stepF = Math.max(0.35, (0.75 * fps) / Math.max(1, d.cards.length)); // the whole wall lands in about 0.75 s
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      {d.logo ? (
        <Img src={staticFile(d.logo)} style={{ position: "absolute", top: 70, left: "50%", width: 520, transform: `translateX(-50%) scale(${1.25 - 0.25 * ease(frame, 0, 8)})`,
          opacity: ease(frame, 0, 6), filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.85))" }} />
      ) : null}
      <div style={{ position: "absolute", top: d.logo ? 330 : 190, left: 40, right: 40, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: d.logo ? 84 : 76, lineHeight: 1,
        color: "#fff", textTransform: "uppercase", opacity: ease(frame, 2, 8), textShadow: "0 6px 24px rgba(0,0,0,0.8)" }}>
        {d.count ? <span style={{ color: TES_GREEN }}>{d.count} </span> : null}{d.title}
      </div>
      {d.cards.map((c, i) => {
        const at = 4 + i * stepF;
        if (frame < at) return null;
        const p = spring({ frame: frame - at, fps, config: { damping: 13, stiffness: 220, mass: 0.6 }, durationInFrames: 14 });
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rot = (rnd(i) - 0.5) * 9;
        return (
          <Img key={c + i} src={staticFile(c)} style={{ position: "absolute", left: 30 + col * (w + gap) + (rnd(i, 5) - 0.5) * 10, top: top + row * (h + gap) + (rnd(i, 9) - 0.5) * 10,
            width: w, height: h, objectFit: "cover", transform: `scale(${1.6 - 0.6 * p}) rotate(${rot * p}deg)`, opacity: Math.min(1, p * 2.5),
            boxShadow: "0 8px 18px rgba(0,0,0,0.7)", zIndex: 10 + i }} />
        );
      })}
    </AbsoluteFill>
  );
};

/** One full-bleed image that judders and flickers like the long-form thumbnail's lightning, big text over it. */
const Hero: React.FC<{ d: Extract<PanelData, { kind: "hero" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const step = Math.floor(frame / 2); // the judder moves every other frame
  const jx = (rnd(step, 2) - 0.5) * 16;
  const jy = (rnd(step, 4) - 0.5) * 16;
  const flash = [0.0, 0.18, 0.5, 0.82, 1.3].some((t) => Math.abs(frame - t * fps) < 2) ? 1 : 0;
  const zoom = 1.04 + 0.08 * (frame / (2.5 * fps));
  const words = (d.text ?? "").split(" ");
  return (
    <AbsoluteFill style={{ isolation: "isolate", backgroundColor: "#000", overflow: "hidden" }}>
      <Img src={staticFile(d.image)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
        transform: `translate(${jx}px, ${jy}px) scale(${zoom})`, filter: `brightness(${1 + 0.55 * flash}) saturate(${1.15 + 0.3 * flash})` }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.75) 100%)" }} />
      {d.text ? (
        <div style={{ position: "absolute", left: 40, right: 40, bottom: 330, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 150, lineHeight: 0.95,
          color: "#fff", textTransform: "uppercase", transform: `scale(${1.3 - 0.3 * spring({ frame, fps, config: { damping: 10, stiffness: 200 }, durationInFrames: 14 })})`,
          textShadow: "0 10px 30px rgba(0,0,0,0.9)" }}>
          {words.map((wd, i) => (
            <span key={i} style={{ color: d.accent && wd.toUpperCase().includes(d.accent.toUpperCase()) ? TES_GREEN : "#fff" }}>{wd} </span>
          ))}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const TIER = {
  silver: { frame: "#b9c4cf", glow: "rgba(185,196,207,0.55)", label: "SILVER" },
  gold: { frame: "#f2c35b", glow: "rgba(242,195,91,0.6)", label: "GOLD" },
  prismatic: { frame: "linear-gradient(135deg, #ff5fd2, #7c6cff, #3fe0ff, #5dff9a, #ffd34d)", glow: "rgba(160,120,255,0.75)", label: "PRISMATIC" },
} as const;

/** An augment-selection screen in the spirit of League's ARAM: tiered option cards
 * flip in one after another, then one is picked and the rest dim. */
const Augment: React.FC<{ d: Extract<PanelData, { kind: "augment" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const n = d.options.length;
  const cw = n > 3 ? 236 : 310;
  const ch = n > 3 ? 560 : 640;
  const gap = 18;
  const total = n * cw + (n - 1) * gap;
  const pickF = d.pickAtMs !== undefined ? Math.round((d.pickAtMs / 1000) * fps) : undefined;
  const picked = pickF !== undefined && frame >= pickF;
  return (
    <AbsoluteFill style={{ isolation: "isolate", background: d.ground === "tes" ? undefined : "radial-gradient(ellipse 80% 55% at 50% 45%, #13324a 0%, #08131f 60%, #04080d 100%)" }}>
      {d.ground === "tes" ? <TesGround /> : null}
      <div style={{ position: "absolute", top: 380, left: 40, right: 40, textAlign: "center", opacity: ease(frame, 0, 8) }}>
        {(d.sub ?? "ARAM MAYHEM") ? (
          <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 30, letterSpacing: 10, color: "#c8aa6e", marginBottom: 10 }}>{d.sub ?? "ARAM MAYHEM"}</div>
        ) : null}
        <div style={{ fontFamily: FAMILY, fontWeight: 800, fontSize: 78, lineHeight: 1.05, color: "#f0e6d2", textTransform: "uppercase", textShadow: "0 8px 26px rgba(0,0,0,0.85)" }}>{d.header}</div>
      </div>
      {d.options.map((o, i) => {
        const t = TIER[o.tier];
        const inP = spring({ frame: frame - 6 - i * 5, fps, config: { damping: 14, stiffness: 160 }, durationInFrames: 18 });
        const isPick = picked && d.pick === i;
        const pickP = isPick ? spring({ frame: frame - (pickF ?? 0), fps, config: { damping: 11, stiffness: 180 }, durationInFrames: 16 }) : 0;
        const dim = picked && !isPick ? 0.35 : 1;
        const left = W / 2 - total / 2 + i * (cw + gap);
        return (
          <div key={i} style={{ position: "absolute", left, top: 640, width: cw, height: ch, transform: `perspective(1400px) rotateY(${(1 - inP) * 90}deg) scale(${1 + 0.1 * pickP}) translateY(${-30 * pickP}px)`,
            opacity: Math.min(1, inP * 1.5) * dim, zIndex: isPick ? 20 : 10, padding: 4, background: t.frame,
            boxShadow: `0 0 ${40 + 40 * pickP}px ${t.glow}, 0 24px 50px rgba(0,0,0,0.7)` }}>
            <div style={{ position: "absolute", inset: 4, background: "linear-gradient(180deg, #0f2233 0%, #091522 100%)", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ position: "relative", marginTop: 34, width: cw * 0.66, height: cw * 0.66, borderRadius: "50%", overflow: "hidden", border: `4px solid ${o.tier === "prismatic" ? "#cbb8ff" : t.frame}` }}>
                {o.face ? (
                  // the card scaled so `size` of its width fills the circle, its face point at the centre
                  (() => {
                    const dia = cw * 0.66 - 8;
                    const cardW = dia / o.face.size;
                    const cardH = cardW * (1040 / 744);
                    return <Img src={staticFile(o.image)} style={{ position: "absolute", width: cardW, height: cardH, maxWidth: "none",
                      left: dia / 2 - o.face.x * cardW, top: dia / 2 - o.face.y * cardH }} />;
                  })()
                ) : (
                  <Img src={staticFile(o.image)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 22%", transform: "scale(1.55)" }} />
                )}
              </div>
              <div style={{ marginTop: 28, padding: "0 16px", textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: n > 3 ? 34 : 40, lineHeight: 1.08, color: "#f0e6d2", textTransform: "uppercase" }}>{o.name}</div>
              <div style={{ marginTop: 14, fontFamily: FAMILY, fontWeight: 800, fontSize: 22, letterSpacing: 5, color: o.tier === "prismatic" ? "#d9c8ff" : t.frame }}>{t.label}</div>
              <div style={{ position: "absolute", bottom: 26, padding: "10px 26px", border: "1px solid #3b5a73", fontFamily: FAMILY, fontWeight: 700, fontSize: 22, letterSpacing: 3, color: "#8fb3cc" }}>NEW LEGEND</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Viewer comments slam onto the screen one by one, askew, under a big title. */
const Comments: React.FC<{ d: Extract<PanelData, { kind: "comments" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const gapF = ((d.gapMs ?? 280) / 1000) * fps;
  const words = d.title.split(" ");
  const colors = ["#e0593e", "#3e8fe0", "#3ec46d", "#b05ee0", "#e0b13e", "#3ec4c4"];
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <div style={{ position: "absolute", top: 150, left: 50, right: 50, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 98, lineHeight: 1,
        textTransform: "uppercase", transform: `scale(${1.25 - 0.25 * spring({ frame, fps, config: { damping: 11, stiffness: 190 }, durationInFrames: 14 })})`,
        textShadow: "0 8px 26px rgba(0,0,0,0.85)" }}>
        {words.map((wd, i) => (
          <span key={i} style={{ color: d.accent && wd.toUpperCase().includes(d.accent.toUpperCase()) ? TES_GREEN : "#fff" }}>{wd} </span>
        ))}
      </div>
      {d.comments.map((c, i) => {
        const at = 6 + i * gapF;
        if (frame < at) return null;
        const p = spring({ frame: frame - at, fps, config: { damping: 12, stiffness: 260, mass: 0.6 }, durationInFrames: 12 });
        const rot = (rnd(i, 11) - 0.5) * 8;
        const x = 60 + (rnd(i, 13) - 0.5) * 70;
        const y = 640 + i * 148 + (rnd(i, 17) - 0.5) * 30;
        return (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: W - 120, padding: "22px 28px", background: PLATE, border: `1px solid ${FRAME}`,
            display: "flex", gap: 22, alignItems: "flex-start", transform: `scale(${1.5 - 0.5 * p}) rotate(${rot}deg)`, opacity: Math.min(1, p * 2.5),
            boxShadow: "0 18px 40px rgba(0,0,0,0.65)", zIndex: 10 + i }}>
            <div style={{ flex: "0 0 auto", width: 70, height: 70, borderRadius: "50%", background: colors[i % colors.length], display: "flex", alignItems: "center",
              justifyContent: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 36, color: "#fff" }}>{c.handle.replace(/^@/, "").charAt(0).toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: FAMILY, fontWeight: 700, fontSize: 28, color: "#9fb0c0" }}>{c.handle}</div>
              <div style={{ fontFamily: FAMILY, fontWeight: 700, fontSize: 40, lineHeight: 1.15, color: "#fff", marginTop: 4 }}>{c.text}</div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** Players in rows (C9 ARAM G2 round 3): portrait in a circle, a name tag, then their legends
 * with a green plus between them. Each row slides in at its own time (as the legends are read out). */
const Roster: React.FC<{ d: Extract<PanelData, { kind: "roster" }>; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const n = d.rows.length;
  const top = 340;
  const rowH = (H - top - 150) / Math.max(n, 1);
  const cardH = Math.min(300, rowH - 40);
  const cardW = cardH * 0.716;
  // the rows are centered: portrait column (260) + the widest row's cards and gaps
  const most = Math.max(1, ...d.rows.map((r) => r.cards.length));
  const shift = Math.max(0, (W - (260 + most * cardW + (most - 1) * 56)) / 2 - 40);
  const words = d.title.split(" ");
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <TesGround />
      <div style={{ position: "absolute", top: 140, left: 50, right: 50, textAlign: "center", fontFamily: FAMILY, fontWeight: 800, fontSize: 78, lineHeight: 1,
        textTransform: "uppercase", opacity: ease(frame, 0, 8), textShadow: "0 8px 26px rgba(0,0,0,0.85)" }}>
        {words.map((wd, i) => (
          <span key={i} style={{ color: d.accent && wd.toUpperCase().includes(d.accent.toUpperCase()) ? TES_GREEN : "#fff" }}>{wd} </span>
        ))}
      </div>
      {d.rows.map((r, i) => {
        const at = Math.round(((r.atMs ?? i * 300) / 1000) * fps);
        // faceDown: the rows slide in together at the start (face down), and `at` is when this row turns over
        const inAt = d.faceDown ? Math.round(i * 0.08 * fps) : at;
        if (frame < inAt) return null;
        const p = spring({ frame: frame - inAt, fps, config: { damping: 14, stiffness: 170 }, durationInFrames: 16 });
        const y = top + i * rowH;
        return (
          <div key={r.name} style={{ position: "absolute", left: shift, width: W, top: y, height: rowH, transform: `translateX(${(1 - p) * 260}px)`, opacity: Math.min(1, p * 2) }}>
            <div style={{ position: "absolute", left: 50, top: rowH / 2 - 120, width: 210, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ width: 180, height: 180, borderRadius: "50%", overflow: "hidden", border: `5px solid ${TES_GREEN}`, boxShadow: "0 12px 30px rgba(0,0,0,0.7)" }}>
                <Img src={staticFile(r.portrait)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </div>
              <div style={{ marginTop: 12, padding: "6px 16px", background: PLATE, border: `1px solid ${FRAME}`, fontFamily: FAMILY, fontWeight: 800, fontSize: 30,
                letterSpacing: 2, color: "#fff", textTransform: "uppercase", whiteSpace: "nowrap" }}>{r.name}</div>
            </div>
            {r.cards.map((c, k) => {
              const x = 300 + k * (cardW + 56);
              const shadow = "drop-shadow(0 14px 24px rgba(0,0,0,0.75))";
              if (d.faceDown) {
                // lands face down with the row, then turns over (left card first) at the row's time
                const cp = spring({ frame: frame - inAt - 2 - k * 3, fps, config: { damping: 13, stiffness: 190 }, durationInFrames: 14 });
                const fp = interpolate(frame, [at + k * 5, at + k * 5 + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
                const up = fp >= 0.5;
                const rot = up ? (1 - fp) * 180 : fp * 180; // 0 -> 90 shows the back, 90 -> 0 the face
                const lift = Math.sin(fp * Math.PI);
                return (
                  <React.Fragment key={c + k}>
                    {k > 0 ? (
                      <div style={{ position: "absolute", left: x - 46, top: rowH / 2 - 30, fontFamily: FAMILY, fontWeight: 800, fontSize: 60, lineHeight: 1, color: TES_GREEN,
                        opacity: Math.min(cp, interpolate(fp, [0.5, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })) }}>+</div>
                    ) : null}
                    <div style={{ position: "absolute", left: x, top: rowH / 2 - cardH / 2, width: cardW, height: cardH, opacity: Math.min(1, cp * 2), filter: shadow,
                      transform: `perspective(1200px) scale(${(1.25 - 0.25 * cp) * (1 + 0.1 * lift)}) rotateY(${rot}deg)` }}>
                      {up ? (
                        <Img src={staticFile(c)} style={{ width: cardW, height: cardH, objectFit: "cover", display: "block" }} />
                      ) : (
                        <CardBack h={cardH} />
                      )}
                    </div>
                  </React.Fragment>
                );
              }
              const cp = spring({ frame: frame - at - 3 - k * 4, fps, config: { damping: 13, stiffness: 190 }, durationInFrames: 14 });
              return (
                <React.Fragment key={c + k}>
                  {k > 0 ? (
                    <div style={{ position: "absolute", left: x - 46, top: rowH / 2 - 30, fontFamily: FAMILY, fontWeight: 800, fontSize: 60, lineHeight: 1, color: TES_GREEN,
                      opacity: cp }}>+</div>
                  ) : null}
                  <Img src={staticFile(c)} style={{ position: "absolute", left: x, top: rowH / 2 - cardH / 2, height: cardH, width: cardW, objectFit: "cover",
                    transform: `scale(${1.25 - 0.25 * cp})`, opacity: Math.min(1, cp * 2), filter: shadow }} />
                </React.Fragment>
              );
            })}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

/** A red grade that builds over the insert's length (C9 ARAM G2 round 4, Sam on #150: "the screen get a
 * little more red gradually"): a red multiply over the picture plus a dark red vignette. Sits under the captions. */
export const GradeOverlay: React.FC<{ insert: CardInsert; frame: number; fps: number }> = ({ insert, frame, fps }) => {
  const total = Math.max(1, Math.round((insert.durationMs / 1000) * fps));
  const a = interpolate(frame, [0, total], [0, insert.strength ?? 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.sin) });
  return (
    <>
      <AbsoluteFill style={{ background: `rgba(255, 36, 24, ${0.42 * a})`, mixBlendMode: "multiply" }} />
      <AbsoluteFill style={{ background: `rgba(255, 40, 20, ${0.12 * a})`, mixBlendMode: "screen" }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 72% 58% at 50% 36%, rgba(0,0,0,0) 45%, rgba(70,0,0,${0.7 * a}) 100%)` }} />
    </>
  );
};
