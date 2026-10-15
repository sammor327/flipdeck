// The standalone 1920×1080 decklist plate — the web tool's output format,
// matching the owner's hand-built video deck plates: cards, not card names.
//
// Layout: big floating legend card left; main deck as a grid of card scans
// with white quantity overlays right; a bottom strip with vertical green
// labels for BATTLEFIELDS (art pills), CHAMPION (small floating card) and
// SIDEBOARD (slot rack), and rune icon counts in the corner. Deliberately no
// wordmark, title or credit — this plate is an insert, its chrome comes from
// the video around it.
//
// Fully prop-driven with the cards already resolved inline (no
// pieces.generated lookup), and deliberately static: the Player preview on
// the tool page and the server-rendered still are the same frame. With
// `background: false` nothing paints behind the content, so the PNG comes
// out transparent for compositing.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Img,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { brandFontsReady } from "../fonts";
import {
  CHAMPION_W,
  gridColumns,
  MARGIN,
  PILL_FONT,
  PILL_H,
  PILL_TRACKING,
  PILL_W,
  PILL_WEIGHT,
  pillNameScale,
  PLATE_H,
  PLATE_W,
  plateIntroDelays,
  RAIL_W,
  RUNE_FONT,
  RUNE_GAP,
  RUNE_ICON,
  RUNE_WEIGHT,
  RUNES_GAP,
  runeNeed,
  runeRoom,
  runeScale,
  sideboardSlots,
  SLOT_GAP,
  SLOT_W,
  STRIP_GAP,
  STRIP_H,
  STRIP_TOP,
  STRIP_W,
  type PlateCard,
  type PlateProps,
} from "../../lib/decks/plate";
import { RUNE_DOMAINS } from "../../lib/decks/parse";
import { INK, MUTED, TES_GREEN, VIDEO_FONT } from "../../lib/social/tokens";
import { DOMAIN_COLOR } from "./ui";

// The plate's pixel numbers live in src/lib/decks/plate.ts (one place for the
// composition, the strip-fitting math and its tests); the canvas size is
// re-exported for the compositions and Player wrappers that size by it.
export { PLATE_H, PLATE_W };

/** Riftbound card aspect (portrait scans are 744×1039). */
const CARD_RATIO = 744 / 1039;

const TOP = 40;
const LEGEND_W = 600;
const GRID_X = 655;
const GRID_W = PLATE_W - GRID_X - MARGIN; // 1233
const GRID_GAP = 14;

/** Big white quantity number floating over a card scan. */
const Qty: React.FC<{ n: number; size: number }> = ({ n, size }) => (
  <div
    style={{
      position: "absolute",
      left: "9%",
      top: "10%",
      fontSize: size,
      fontWeight: 800,
      color: INK,
      lineHeight: 1,
      textShadow: "0 4px 16px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.85), 0 2px 4px rgba(0,0,0,0.9)",
    }}
  >
    {n}
  </div>
);

/** A card scan at a given width; a named dark panel when art never resolved. */
const CardImg: React.FC<{ card: PlateCard; width: number; radius: number; qtySize?: number }> = ({
  card,
  width,
  radius,
  qtySize,
}) => {
  const height = width / CARD_RATIO;
  return (
    <div
      style={{
        position: "relative",
        width,
        height,
        borderRadius: radius,
        overflow: "hidden",
        flex: "none",
        boxShadow: "0 14px 34px rgba(0,0,0,0.55)",
        backgroundColor: "rgba(16,16,16,0.92)",
      }}
    >
      {card.art ? (
        <Img src={staticFile(`deck-cards/${card.art}`)} style={{ width, height, display: "block" }} />
      ) : (
        <div
          style={{
            width,
            height,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: width * 0.08,
            fontSize: Math.max(16, width * 0.11),
            fontWeight: 500,
            color: MUTED,
          }}
        >
          {card.name}
        </div>
      )}
      {qtySize ? <Qty n={card.qty} size={qtySize} /> : null}
    </div>
  );
};

/**
 * Vertical green section label — sliced verbatim from the owner's own plate
 * template (video review/7-31 F40 Instagram/RESOURCES/Kennen, autodeck-v2)
 * into public/brand/labels, so the type matches the reference exactly rather
 * than approximating its justified vertical setting in CSS.
 */
const RailLabel: React.FC<{ label: "battlefields" | "champion" | "sideboard" }> = ({ label }) => (
  <Img
    src={staticFile(`brand/labels/${label}.png`)}
    style={{ width: RAIL_W, height: STRIP_H, flex: "none", display: "block" }}
  />
);

// ── Text measurement ─────────────────────────────────────────────────────────
// Two things in the strip are text, so their width depends on the face: the
// battlefield names and the rune counts. Both are measured with a canvas gauge
// in the plate's own font and shrunk to fit (plate.ts pillNameScale /
// runeScale) rather than clipped. The gauge only tells the truth once the
// brand face is in, so the plate holds the render until then and measures
// again when it lands; the Player preview and the still render both go
// through this, so they agree.

let gauge: CanvasRenderingContext2D | null | undefined;

/** Text width in design pixels, with CSS-style tracking after every character. */
function measureText(text: string, px: number, weight: number, tracking = 0): number {
  try {
    if (gauge === undefined) gauge = document.createElement("canvas").getContext("2d");
    if (!gauge) return 0;
    gauge.font = `${weight} ${px}px ${VIDEO_FONT}`;
    return gauge.measureText(text).width + text.length * tracking;
  } catch {
    // No DOM (server render of the page): 0 keeps the designed size, and the
    // ellipsis covers a name that turns out too long.
    return 0;
  }
}

/**
 * A gauge that reports 0 until the brand fonts are in, then re-measures. The
 * render is held (delayRender) across the wait so a still never captures the
 * fallback face's widths.
 */
function useTextGauge(): typeof measureText {
  const [ready, setReady] = useState(false);
  const readyRef = useRef(false);
  const handle = useRef<number | null>(null);
  useEffect(() => {
    let live = true;
    const h = delayRender("decklist plate: measuring text in the brand font");
    brandFontsReady.then(() => {
      if (!live || readyRef.current) {
        continueRender(h);
        return;
      }
      readyRef.current = true;
      handle.current = h;
      setReady(true);
    });
    return () => {
      live = false;
      if (handle.current !== null) {
        continueRender(handle.current);
        handle.current = null;
      }
    };
  }, []);
  // Release the hold only after the re-measured tree has committed.
  useEffect(() => {
    if (ready && handle.current !== null) {
      continueRender(handle.current);
      handle.current = null;
    }
  }, [ready]);
  return useCallback(
    (text: string, px: number, weight: number, tracking = 0) =>
      ready ? measureText(text, px, weight, tracking) : 0,
    [ready]
  );
}

/**
 * Battlefield row: art sliver + name in a green-bordered pill. `fit` scales
 * the name's size and tracking together so a long name ("HEISHO, SHELL OF
 * THE WORLD") fits its run; the ellipsis is only reached at the 11px floor.
 */
const BattlefieldPill: React.FC<{ card: PlateCard | null; width: number; fit: number }> = ({
  card,
  width,
  fit,
}) => (
  <div
    style={{
      width,
      height: PILL_H,
      borderRadius: 999,
      border: `2px solid ${card ? TES_GREEN : "rgba(255,255,255,0.16)"}`,
      backgroundColor: "rgba(10,10,10,0.72)",
      display: "flex",
      alignItems: "center",
      gap: 12,
      paddingLeft: 6,
      paddingRight: 16,
      overflow: "hidden",
    }}
  >
    {card ? (
      <>
        <div style={{ width: 56, height: 32, borderRadius: 999, overflow: "hidden", flex: "none", position: "relative" }}>
          {card.art ? (
            // Battlefield scans are stored portrait, turned 90° (see
            // BattlefieldArt in ui.tsx) — rotate back to landscape, then zoom
            // so the pill shows an art sliver rather than the whole card.
            <Img
              src={staticFile(`deck-cards/${card.art}`)}
              style={{
                position: "absolute",
                width: 32,
                height: 56,
                left: 12,
                top: -12,
                transform: "rotate(90deg) scale(2.4)",
              }}
            />
          ) : (
            <div style={{ width: "100%", height: "100%", backgroundColor: "rgba(255,255,255,0.1)" }} />
          )}
        </div>
        <div
          style={{
            fontSize: PILL_FONT * fit,
            fontWeight: PILL_WEIGHT,
            letterSpacing: PILL_TRACKING * fit,
            color: INK,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {card.name.toUpperCase()}
        </div>
      </>
    ) : null}
  </div>
);

/** The owner's plate background, native 1920×1080 (public/decklist-bg.jpg). */
const Backdrop: React.FC = () => (
  <Img
    src={staticFile("decklist-bg.jpg")}
    style={{ position: "absolute", inset: 0, width: PLATE_W, height: PLATE_H }}
  />
);

/**
 * One domain's icon and count. `scale` shrinks icon, gap and count together
 * when the block would run past the strip (plate.ts runeScale).
 */
const RuneCount: React.FC<{ domain: string; count: number; scale: number }> = ({ domain, count, scale }) => {
  const known = RUNE_DOMAINS.find((d) => d.toLowerCase() === domain.toLowerCase());
  return (
    <div style={{ display: "flex", alignItems: "center", gap: RUNE_GAP * scale }}>
      {known ? (
        // The owner's official flat glyphs, copied from public/runes-icons/
        // Domains to bracket-free names — Next.js refuses to serve public
        // paths containing "[...]" (they read as route syntax), so the
        // originals can't be referenced directly.
        <Img
          src={staticFile(`brand/runes/${known.toLowerCase()}.png`)}
          style={{
            width: RUNE_ICON * scale,
            height: RUNE_ICON * scale,
            // The tool page's CSS reset caps every img at max-width 100%;
            // pinned, or the Player squeezes the icon where the still would not.
            maxWidth: "none",
            flex: "none",
            filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))",
          }}
        />
      ) : (
        <div
          style={{
            width: (RUNE_ICON - 2) * scale,
            height: (RUNE_ICON - 2) * scale,
            borderRadius: 999,
            backgroundColor: DOMAIN_COLOR[domain] ?? MUTED,
          }}
        />
      )}
      <div
        style={{
          fontSize: RUNE_FONT * scale,
          fontWeight: RUNE_WEIGHT,
          color: INK,
          lineHeight: 1,
          textShadow: "0 4px 14px rgba(0,0,0,0.9)",
        }}
      >
        {count}
      </div>
    </div>
  );
};

export const DecklistPlate: React.FC<PlateProps> = (props) => {
  const cols = gridColumns(props.main.length);
  const cardW = (GRID_W - (cols - 1) * GRID_GAP) / cols;
  const qtySize = Math.round(cardW * 0.4);

  // ── Build-in ──────────────────────────────────────────────────────────────
  // Progress helpers return the SETTLED state unless props.animate — so the
  // still pipeline (frame 0, animate unset) renders exactly what it always
  // did, and only the live stream page pays for motion. Delays and the
  // build-in length come from plate.ts, so the page's clock and the
  // choreography can't drift apart.
  const delays = plateIntroDelays(props.main.length, props.runes.length);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const at = (delay: number) =>
    props.animate ? spring({ frame: frame - delay, fps, config: { damping: 200 } }) : 1;
  /** Fade + rise from below — the house entrance. */
  const rise = (delay: number): React.CSSProperties => {
    const s = at(delay);
    return s === 1 ? {} : { opacity: s, transform: `translateY(${(1 - s) * 26}px)` };
  };
  /** Legend slides in from the left edge. */
  const slideLeft = (delay: number): React.CSSProperties => {
    const s = at(delay);
    return s === 1 ? {} : { opacity: s, transform: `translateX(${(1 - s) * -48}px)` };
  };
  /** Grid cards pop: fade, rise and settle from 94% scale. */
  const pop = (delay: number): React.CSSProperties => {
    const s = at(delay);
    return s === 1 ? {} : { opacity: s, transform: `translateY(${(1 - s) * 18}px) scale(${0.94 + s * 0.06})` };
  };

  const slots = sideboardSlots(props.sideboard.length);

  // Three battlefield pills always; unlisted slots render as empty outlines,
  // and an illegal 4th+ battlefield still shows up rather than vanishing.
  const battlefields: (PlateCard | null)[] = [0, 1, 2].map((i) => props.battlefields[i] ?? null);
  const extraBattlefields = props.battlefields.slice(3);

  // ── Fitting the strip ─────────────────────────────────────────────────────
  // Names and counts are measured in the brand face once it is in (the gauge
  // reports 0 before then, which keeps the designed size) and shrunk to fit:
  // each pill's name to its run, the rune block to the room the fixed items
  // leave beside a full sideboard rack.
  const measure = useTextGauge();
  const pillFit = useCallback(
    (card: PlateCard | null) =>
      card ? pillNameScale(measure(card.name.toUpperCase(), PILL_FONT, PILL_WEIGHT, PILL_TRACKING)) : 1,
    [measure]
  );
  const runeWidths = useMemo(
    () => props.runes.map(([, count]) => measure(String(count), RUNE_FONT, RUNE_WEIGHT)),
    [measure, props.runes]
  );
  const runeFit = runeScale(runeWidths, runeRoom(props.showSideboard, props.sideboard.length));
  // The block's width, stated outright as the runes item's flex basis: the
  // two spacer divs are what give way, in the Player and the still alike,
  // rather than whatever the flex algorithm squeezes first.
  const runeBlock = runeNeed(runeWidths) * runeFit;

  return (
    <AbsoluteFill style={{ fontFamily: VIDEO_FONT, color: INK }}>
      {props.background ? <Backdrop /> : null}

      {/* Legend, floating */}
      {props.legend ? (
        <div style={{ position: "absolute", left: MARGIN, top: TOP, ...slideLeft(delays.legend) }}>
          <CardImg card={props.legend} width={LEGEND_W} radius={28} />
        </div>
      ) : (
        <div
          style={{
            position: "absolute",
            left: MARGIN,
            top: TOP,
            width: LEGEND_W,
            height: LEGEND_W / CARD_RATIO,
            borderRadius: 28,
            border: "3px dashed rgba(255,255,255,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 30,
            fontWeight: 500,
            color: MUTED,
          }}
        >
          no legend listed
        </div>
      )}

      {/* Main deck grid */}
      <div
        style={{
          position: "absolute",
          left: GRID_X,
          top: TOP,
          width: GRID_W,
          display: "flex",
          flexWrap: "wrap",
          gap: GRID_GAP,
          alignContent: "flex-start",
        }}
      >
        {props.main.map((card, i) => (
          <div key={card.name} style={{ flex: "none", ...pop(delays.cards[i]) }}>
            <CardImg card={card} width={cardW} radius={12} qtySize={qtySize} />
          </div>
        ))}
      </div>

      {/* Bottom strip */}
      <div
        style={{
          position: "absolute",
          left: MARGIN,
          top: STRIP_TOP,
          width: STRIP_W,
          height: STRIP_H,
          display: "flex",
          gap: STRIP_GAP,
          alignItems: "center",
          ...rise(delays.strip),
        }}
      >
        <RailLabel label="battlefields" />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 8 }}>
          {battlefields.map((b, i) => (
            <BattlefieldPill key={b?.name ?? `empty-${i}`} card={b} width={PILL_W} fit={pillFit(b)} />
          ))}
          {extraBattlefields.map((b) => (
            <BattlefieldPill key={b.name} card={b} width={PILL_W} fit={pillFit(b)} />
          ))}
        </div>

        <div style={{ width: 4 }} />
        <RailLabel label="champion" />
        {props.champion ? (
          <CardImg card={props.champion} width={CHAMPION_W} radius={8} />
        ) : (
          <div
            style={{
              width: CHAMPION_W,
              height: CHAMPION_W / CARD_RATIO,
              borderRadius: 8,
              border: "2px dashed rgba(255,255,255,0.18)",
              flex: "none",
            }}
          />
        )}

        {props.showSideboard ? (
          <>
            <div style={{ width: 26 }} />
            <RailLabel label="sideboard" />
            <div style={{ display: "flex", gap: SLOT_GAP, alignItems: "center" }}>
              {Array.from({ length: slots }, (_, i) => {
                const card = props.sideboard[i];
                return card ? (
                  <CardImg key={card.name} card={card} width={SLOT_W} radius={8} qtySize={30} />
                ) : (
                  <div
                    key={`slot-${i}`}
                    style={{
                      width: SLOT_W,
                      height: SLOT_W / CARD_RATIO,
                      borderRadius: 8,
                      backgroundColor: "rgba(255,255,255,0.06)",
                      flex: "none",
                    }}
                  />
                );
              })}
            </div>
          </>
        ) : null}

        {/* Rune counts, right-aligned, popping in last; the block shrinks as one */}
        <div
          style={{
            flex: `1 0 ${runeBlock}px`,
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: RUNES_GAP * runeFit,
          }}
        >
          {props.runes.map(([domain, count], i) => (
            <div key={domain} style={pop(delays.runes[i])}>
              <RuneCount domain={domain} count={count} scale={runeFit} />
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Empty-but-valid defaults so the composition registers cleanly in Studio. */
export const SAMPLE_PLATE_PROPS: PlateProps = {
  legend: null,
  champion: null,
  battlefields: [],
  runes: [],
  main: [],
  sideboard: [],
  background: true,
  showSideboard: true,
};
