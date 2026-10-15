"use client";
// The stream-facing plate, two modes:
//
//   ?list=…   fixed deck from the URL — a self-contained scene source.
//   no list   LIVE mode — polls the control panel's store and swaps to
//             whatever deck was last pushed live, so OBS keeps ONE stable URL
//             (/tools/decklist/render) forever and the panel drives it.
//
// Either way the plate draws at a fixed 1920×1080 scaled to fit the viewport
// (1:1 pixels in a full-HD browser source), and unresolved names never block —
// a broadcast graphic must show SOMETHING, so misses render as named panels.
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseDecklist } from "@/lib/decks/parse";
import type { PanelState } from "@/lib/decks/panel";
import { plateFromParsed, type ResolvedCard, type ResolveResponse } from "@/lib/decks/plate";

const AnimatedPlate = dynamic(() => import("./AnimatedPlate"), { ssr: false });

const POLL_MS = 2000;

export function LivePlate({
  list,
  transparent,
  showSideboard,
}: {
  list: string;
  transparent: boolean;
  showSideboard: boolean;
}) {
  const liveMode = list.trim() === "";
  const [live, setLive] = useState<{ list: string; transparent: boolean; showSideboard: boolean } | null>(null);
  const [cache, setCache] = useState<Record<string, ResolvedCard | null>>({});
  const [scale, setScale] = useState(1);
  const lastPush = useRef(0);

  // In live mode the store's settings drive everything, URL params are unused.
  const effective = liveMode
    ? (live ?? { list: "", transparent: true, showSideboard: true })
    : { list, transparent, showSideboard };

  const deck = useMemo(() => parseDecklist(effective.list), [effective.list]);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // Live mode: poll the panel store and swap when a new push lands.
  useEffect(() => {
    if (!liveMode) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/decklist/decks", { cache: "no-store" });
        if (!res.ok) return;
        const state = (await res.json()) as PanelState;
        if (cancelled || !state.live || state.live.updatedAt === lastPush.current) return;
        lastPush.current = state.live.updatedAt;
        setLive({
          list: state.live.list,
          transparent: state.live.transparent,
          showSideboard: state.live.showSideboard,
        });
      } catch {
        // Server restarting — keep the last plate on screen.
      }
    };
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [liveMode]);

  useEffect(() => {
    const names = [
      ...(deck.legend ? [deck.legend] : []),
      ...(deck.champion ? [deck.champion] : []),
      ...deck.battlefields,
      ...deck.main.map((e) => e.name),
      ...deck.sideboard.map((e) => e.name),
    ];
    const missing = [...new Set(names)].filter((n) => !(n in cache));
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/decklist/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ names: missing }),
        });
        if (!res.ok) return; // fallback panels are better than a blank scene
        const data = (await res.json()) as ResolveResponse;
        if (!cancelled) setCache((c) => ({ ...c, ...data.cards }));
      } catch {
        // Offline or mid-restart: leave the un-arted plate standing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [deck, cache]);

  const plate = useMemo(
    () =>
      plateFromParsed(deck, (name) => cache[name], {
        background: !effective.transparent,
        showSideboard: effective.showSideboard,
      }),
    [deck, cache, effective.transparent, effective.showSideboard]
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        background: effective.transparent ? "transparent" : "#0d0d0d",
      }}
    >
      {/* OBS keys off the page background; the app's body paint must go. */}
      <style>{`html, body { background: transparent !important; overflow: hidden; }`}</style>
      <div style={{ width: 1920, height: 1080, flex: "none", transform: `scale(${scale})` }}>
        {effective.list.trim() === "" ? null : (
          // Keyed on the push stamp: every live swap remounts the Player,
          // which replays the build-in from frame 0.
          <AnimatedPlate key={lastPush.current} plate={plate} />
        )}
      </div>
    </div>
  );
}
