// Dual Queue-specific chrome. The shared motion vocabulary (rise-ins, pops,
// scene exits, Split layout, brand plates) comes from ../kit/ui and is
// re-exported so this piece's scenes keep importing from one place.
import React from "react";
import { AbsoluteFill } from "remotion";
import { INK } from "../../lib/social/tokens";
import { useExit, useLayout, usePop, useRise } from "../kit/ui";
import type { Domain } from "./props";

export * from "../kit/ui";

/**
 * Display hues for the six domains, tuned to read apart from each other at
 * thumbnail size on the dark plate. Deliberately pushed off the brand
 * BlueGreen and off the twos set's YOU/PARTNER pair so a domain token is never
 * mistaken for a team colour — the legends themselves stay neutral, and only
 * their domains carry hue.
 */
export const DOMAIN_COLORS: Record<Domain, string> = {
  Body: "#4ecb71",
  Calm: "#5b8cff",
  Chaos: "#ff5fb0",
  Fury: "#ff5a4d",
  Mind: "#9d7bff",
  Order: "#ffc94d",
};

/** Near-opaque panel fill — the brand plate eats text through a light wash. */
export const PANEL = "rgba(10,10,10,0.86)";

/** Every scene shares the same padded, vertically-centred column. */
export const Scene: React.FC<{ duration: number; children: React.ReactNode; justify?: string }> = ({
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

/**
 * One domain, as a rounded token. `state` says how it is participating:
 * `idle` for the unclaimed pool, `claimed` when a legend has taken it,
 * `clash` when both legends reached for it, and `spent` for the domains a
 * legal team gives up.
 */
export const DomainToken: React.FC<{
  domain: Domain;
  delay: number;
  state?: "idle" | "claimed" | "clash" | "spent";
  size?: number;
}> = ({ domain, delay, state = "idle", size = 34 }) => {
  const color = DOMAIN_COLORS[domain];
  const pop = usePop(delay);
  const lit = state === "claimed" || state === "clash";
  const border = state === "clash" ? "#ff3b30" : lit ? color : "rgba(255,255,255,0.16)";
  return (
    <div
      style={{
        ...pop,
        display: "inline-flex",
        alignItems: "center",
        gap: size * 0.42,
        padding: `${size * 0.38}px ${size * 0.7}px`,
        borderRadius: 999,
        border: `3px solid ${border}`,
        backgroundColor: lit ? `${color}22` : "rgba(255,255,255,0.03)",
        opacity: state === "spent" ? 0.32 : 1,
        whiteSpace: "nowrap",
      }}
    >
      <div
        style={{
          width: size * 0.5,
          height: size * 0.5,
          borderRadius: 999,
          backgroundColor: color,
          flex: "none",
          boxShadow: lit ? `0 0 0 ${size * 0.16}px ${color}33` : "none",
        }}
      />
      <div style={{ fontSize: size, fontWeight: 800, color: lit ? INK : "rgba(255,255,255,0.55)" }}>
        {domain.toUpperCase()}
      </div>
    </div>
  );
};

/** Surface card used for callouts, grouped lists and comparison columns. */
export const Panel: React.FC<{
  children: React.ReactNode;
  delay: number;
  accent?: string;
  pad?: number;
}> = ({ children, delay, accent, pad = 32 }) => (
  <div
    style={{
      ...useRise(delay, 30),
      padding: pad,
      borderRadius: 24,
      border: `2px solid ${accent ?? "rgba(255,255,255,0.12)"}`,
      backgroundColor: accent ? `${accent}14` : PANEL,
    }}
  >
    {children}
  </div>
);

/** Big verdict stamp — the ✓ / ✗ that lands on a legend pairing. */
export const Verdict: React.FC<{ ok: boolean; label: string; delay: number }> = ({ ok, label, delay }) => {
  const pop = usePop(delay);
  const color = ok ? "#2fd45f" : "#ff3b30";
  return (
    <div
      style={{
        ...pop,
        display: "inline-flex",
        alignItems: "center",
        gap: 18,
        padding: "18px 34px",
        borderRadius: 999,
        border: `3px solid ${color}`,
        backgroundColor: `${color}1a`,
      }}
    >
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: 999,
          backgroundColor: color,
          color: "#07120a",
          fontSize: 32,
          fontWeight: 800,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
        }}
      >
        {ok ? "✓" : "✕"}
      </div>
      <div style={{ fontSize: 38, fontWeight: 800, color, letterSpacing: 1 }}>{label}</div>
    </div>
  );
};
