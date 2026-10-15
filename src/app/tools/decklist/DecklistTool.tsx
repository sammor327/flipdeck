"use client";
// Paste → parse → resolve → preview → render, all around one source of truth:
// the textarea's text. The structured view is a lens on the parse of that text
// — its edits serialize back into the textarea, so the two can never disagree
// and an undo is always "fix the text".
//
// Resolution results are cached by raw name for the life of the page; typing
// a quantity never refetches, and only genuinely new names hit the API.
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  checkLegality,
  parseDecklist,
  serializeDecklist,
  RUNE_DOMAINS,
  type ParsedDeck,
} from "@/lib/decks/parse";
import type { PanelState, SavedDeck } from "@/lib/decks/panel";
import { plateFromParsed, type PlateProps, type ResolvedCard, type ResolveResponse } from "@/lib/decks/plate";

const PlatePreview = dynamic(() => import("./PlatePreview"), {
  ssr: false,
  loading: () => (
    <div className="flex aspect-video w-full items-center justify-center text-sm" style={{ color: "var(--muted)" }}>
      loading preview…
    </div>
  ),
});

const EXAMPLE = `Legend: Diana, Scorn of the Moon
Champion: Diana, Lunari

Battlefields:
Rockfall Path
Veiled Temple
Abandoned Hall

Runes:
7 Chaos
5 Mind

Main:
3 Stupefy
3 Ravenbloom Student
3 Ride the Wind
3 Stacked Deck
3 Tideturner
3 Hwei, Brooding Painter
3 Moonfall
3 Patched Porobot
3 Temporal Breach
3 Swain, Visionary
2 Gust
2 Morbid Return
2 Fizz, Trickster
2 Star-Crossed
1 Eclipse

Sideboard:
2 Abandon
2 Kha'Zix, Mutating Horror
2 Ravenbloom Prefect
1 Decree of Insight
1 Vex, Apathetic
`;

type Cache = Record<string, ResolvedCard | null>;

export function DecklistTool() {
  const [text, setText] = useState("");
  const [withBackground, setWithBackground] = useState(true);
  const [showSideboard, setShowSideboard] = useState(true);
  const [cache, setCache] = useState<Cache>({});
  const [suggestions, setSuggestions] = useState<Record<string, string[]>>({});
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [savedTo, setSavedTo] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [panel, setPanel] = useState<PanelState>({ decks: [], live: null });
  const [saveName, setSaveName] = useState("");

  const deck = useMemo(() => parseDecklist(text), [text]);

  const allNames = useMemo(() => {
    const names = [
      ...(deck.legend ? [deck.legend] : []),
      ...(deck.champion ? [deck.champion] : []),
      ...deck.battlefields,
      ...deck.main.map((e) => e.name),
      ...deck.sideboard.map((e) => e.name),
    ];
    return [...new Set(names)];
  }, [deck]);

  // Debounced resolution of anything the cache doesn't know; the server
  // vendors art for every hit, so a resolved name is a renderable card.
  useEffect(() => {
    const ask = allNames.filter((n) => !(n in cache));
    if (ask.length === 0) return;

    const timer = setTimeout(async () => {
      setResolving(true);
      setResolveError(null);
      try {
        const res = await fetch("/api/decklist/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ names: ask }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(body?.error ?? `resolve failed (HTTP ${res.status})`);
        }
        const data = (await res.json()) as ResolveResponse;
        setCache((c) => ({ ...c, ...data.cards }));
        setSuggestions((s) => ({ ...s, ...data.suggestions }));
      } catch (err) {
        setResolveError((err as Error).message);
      } finally {
        setResolving(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [allNames, cache]);

  const unresolved = allNames.filter((n) => cache[n] === null);
  const pending = allNames.filter((n) => !(n in cache));
  const warnings = useMemo(() => [...deck.warnings, ...checkLegality(deck)], [deck]);

  /** The plates are known by the legend's given name — used for filenames only. */
  const slug = deck.legend
    ? (cache[deck.legend]?.name ?? deck.legend).split(",")[0].trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")
    : "decklist";
  /** Default panel name for the current deck: the legend's given name. */
  const autoName = deck.legend ? (cache[deck.legend]?.name ?? deck.legend).split(",")[0].trim() : "Untitled";

  // ── Control panel: saved decks + the live push ────────────────────────────
  useEffect(() => {
    fetch("/api/decklist/decks")
      .then((r) => (r.ok ? r.json() : null))
      .then((s: PanelState | null) => s && setPanel(s))
      .catch(() => undefined);
  }, []);

  const panelPost = async (body: unknown) => {
    try {
      const res = await fetch("/api/decklist/decks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) setPanel((await res.json()) as PanelState);
    } catch {
      // Local tool; a failed panel write shows up as the chip not appearing.
    }
  };

  const currentAsDeck = () => ({
    name: saveName.trim() || autoName,
    list: text,
    transparent: !withBackground,
    showSideboard,
  });

  const loadSaved = (d: SavedDeck) => {
    setText(d.list);
    setWithBackground(!d.transparent);
    setShowSideboard(d.showSideboard);
    setSaveName(d.name);
  };

  const plate: PlateProps = useMemo(
    () => plateFromParsed(deck, (name) => cache[name], { background: withBackground, showSideboard }),
    [deck, cache, withBackground, showSideboard]
  );

  const hasContent = deck.main.length > 0 || !!deck.legend;
  const canGenerate = hasContent && !rendering && unresolved.length === 0 && pending.length === 0;

  /** Apply a structured edit by rewriting the canonical text. */
  const update = (fn: (d: ParsedDeck) => void) => {
    const copy = structuredClone(deck);
    fn(copy);
    setText(serializeDecklist(copy));
  };

  const rename = (from: string, to: string) =>
    update((d) => {
      if (d.legend === from) d.legend = to;
      if (d.champion === from) d.champion = to;
      d.battlefields = d.battlefields.map((b) => (b === from ? to : b));
      for (const list of [d.main, d.sideboard]) {
        for (const e of list) if (e.name === from) e.name = to;
      }
    });

  const generate = async () => {
    setRendering(true);
    setRenderError(null);
    setSavedTo(null);
    try {
      const res = await fetch("/api/decklist/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plate),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `render failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}${withBackground ? "" : "-transparent"}${showSideboard ? "" : "-mainboard"}-1920x1080.png`;
      a.click();
      URL.revokeObjectURL(url);
      setSavedTo(res.headers.get("X-Output-Path"));
    } catch (err) {
      setRenderError((err as Error).message);
    } finally {
      setRendering(false);
    }
  };

  const nameColor = (name: string) =>
    cache[name] === null ? "var(--bad)" : cache[name] === undefined ? "var(--muted)" : "var(--ink)";

  const SuggestionChips = ({ name }: { name: string }) =>
    cache[name] === null && suggestions[name]?.length ? (
      <div className="mt-1 flex flex-wrap gap-1.5">
        {suggestions[name].map((s) => (
          <button
            key={s}
            onClick={() => rename(name, s)}
            className="rounded-full border px-2.5 py-0.5 text-xs"
            style={{ borderColor: "var(--accent)", color: "var(--accent)" }}
          >
            → {s}
          </button>
        ))}
      </div>
    ) : null;

  const QtyRow = ({
    section,
    name,
    qty,
  }: {
    section: "main" | "sideboard";
    name: string;
    qty: number;
  }) => (
    <li className="py-0.5">
      <div className="flex items-center gap-2">
        <span className="flex items-center gap-1">
          <button
            className="h-5 w-5 rounded border text-xs leading-none"
            style={{ borderColor: "var(--border)" }}
            onClick={() =>
              update((d) => {
                const list = d[section];
                const e = list.find((x) => x.name === name);
                if (!e) return;
                if (e.qty <= 1) d[section] = list.filter((x) => x.name !== name);
                else e.qty -= 1;
              })
            }
          >
            −
          </button>
          <span className="w-5 text-center font-semibold" style={{ color: "var(--ink-2)" }}>
            {qty}
          </span>
          <button
            className="h-5 w-5 rounded border text-xs leading-none"
            style={{ borderColor: "var(--border)" }}
            onClick={() =>
              update((d) => {
                const e = d[section].find((x) => x.name === name);
                if (e) e.qty += 1;
              })
            }
          >
            +
          </button>
        </span>
        <span style={{ color: nameColor(name) }}>{cache[name]?.name ?? name}</span>
      </div>
      <SuggestionChips name={name} />
    </li>
  );

  const NameRow = ({ label, name }: { label: string; name: string | null }) =>
    name ? (
      <div className="py-0.5">
        <span className="mr-2 text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
          {label.toUpperCase()}
        </span>
        <span style={{ color: nameColor(name) }}>{cache[name]?.name ?? name}</span>
        <SuggestionChips name={name} />
      </div>
    ) : null;

  return (
    <div className="min-h-screen px-6 py-6" style={{ background: "var(--page)" }}>
      <header className="mb-4 flex items-baseline gap-4">
        <h1 className="text-xl font-extrabold tracking-wide">DECKLIST PLATE</h1>
        <span className="text-sm" style={{ color: "var(--muted)" }}>
          paste a Riftbound list → TES-styled 1920×1080 PNG
        </span>
      </header>

      {/* ── Control panel: saved decks drive the stable OBS URL ── */}
      <div
        className="mb-5 rounded-lg border p-3"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
            CONTROL PANEL
          </span>
          <span className="text-xs" style={{ color: "var(--ink-2)" }}>
            OBS source: <code style={{ color: "var(--accent)" }}>/tools/decklist/render</code> — shows whatever is ▶
            LIVE, auto-updates
          </span>
          <button
            className="rounded border px-2 py-0.5 text-xs"
            style={{ borderColor: "var(--border)", color: "var(--ink-2)" }}
            onClick={() => navigator.clipboard.writeText(`${location.origin}/tools/decklist/render`)}
          >
            copy url
          </button>
          {panel.live ? (
            <span className="text-xs" style={{ color: "var(--good)" }}>
              ● live: {panel.live.name}
            </span>
          ) : (
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              ○ nothing live yet
            </span>
          )}
        </div>

        {panel.decks.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {panel.decks.map((d) => {
              const isLive = panel.live?.name === d.name;
              return (
                <span
                  key={d.name}
                  className="inline-flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-xs"
                  style={{
                    borderColor: isLive ? "var(--good)" : "var(--border)",
                    color: "var(--ink)",
                    background: "var(--surface-2)",
                  }}
                >
                  <button onClick={() => loadSaved(d)} title="load into the editor">
                    {d.name}
                  </button>
                  <button
                    onClick={() => panelPost({ action: "live", live: d })}
                    title="put this deck on the stream"
                    className="rounded-full px-1.5 py-0.5 font-extrabold"
                    style={{ color: isLive ? "var(--good)" : "var(--accent)" }}
                  >
                    {isLive ? "LIVE" : "▶"}
                  </button>
                  <button
                    onClick={() => panelPost({ action: "delete", name: d.name })}
                    title="delete"
                    className="rounded-full px-1 text-xs"
                    style={{ color: "var(--muted)" }}
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        {/* ── Input side ── */}
        <div className="w-full shrink-0 lg:w-[440px]">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
              DECKLIST
            </span>
            <button
              className="rounded border px-2 py-0.5 text-xs"
              style={{ borderColor: "var(--border)", color: "var(--ink-2)" }}
              onClick={() => setText(EXAMPLE)}
            >
              load example
            </button>
          </div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={"Legend: …\nChampion: …\n\nRunes:\n7 Chaos\n5 Mind\n\nMain:\n3 Card Name\n…"}
            className="h-72 w-full resize-y rounded-lg border p-3 font-mono text-xs leading-relaxed"
            style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--ink)" }}
          />

          {/* Resolution status */}
          <div className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
            {resolving ? (
              <span>resolving against the catalog… {pending.length ? `(first load fetches the whole catalog — up to ~30s)` : ""}</span>
            ) : resolveError ? (
              <span style={{ color: "var(--bad)" }}>{resolveError}</span>
            ) : allNames.length === 0 ? (
              <span>waiting for a list</span>
            ) : unresolved.length ? (
              <span style={{ color: "var(--bad)" }}>
                {unresolved.length} name{unresolved.length === 1 ? "" : "s"} not in the catalog — fix below to unlock
                Generate
              </span>
            ) : pending.length ? (
              <span>checking {pending.length} name{pending.length === 1 ? "" : "s"}…</span>
            ) : (
              <span style={{ color: "var(--good)" }}>all {allNames.length} names resolved</span>
            )}
          </div>

          {/* Structured view */}
          {hasContent ? (
            <div
              className="mt-3 rounded-lg border p-3 text-sm"
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}
            >
              <NameRow label="Legend" name={deck.legend} />
              <NameRow label="Champion" name={deck.champion} />
              {deck.battlefields.length ? (
                <div className="mt-2">
                  <div className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
                    BATTLEFIELDS
                  </div>
                  {deck.battlefields.map((b) => (
                    <div key={b} className="py-0.5">
                      <span style={{ color: nameColor(b) }}>{cache[b]?.name ?? b}</span>
                      <SuggestionChips name={b} />
                    </div>
                  ))}
                </div>
              ) : null}
              {deck.runes.length ? (
                <div className="mt-2">
                  <div className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
                    RUNES
                  </div>
                  <div className="flex flex-wrap gap-x-4">
                    {deck.runes.map(([domain, n]) => (
                      <span
                        key={domain}
                        style={{
                          color: RUNE_DOMAINS.some((d) => d.toLowerCase() === domain.toLowerCase())
                            ? "var(--ink)"
                            : "var(--bad)",
                        }}
                      >
                        {n} {domain}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
              {(["main", "sideboard"] as const).map((section) =>
                deck[section].length ? (
                  <div key={section} className="mt-2">
                    <div className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
                      {section.toUpperCase()} · {deck[section].reduce((t, e) => t + e.qty, 0)}
                    </div>
                    <ul>
                      {deck[section].map((e) => (
                        <QtyRow key={e.name} section={section} name={e.name} qty={e.qty} />
                      ))}
                    </ul>
                  </div>
                ) : null
              )}
            </div>
          ) : null}

          {/* Warnings — never blocking */}
          {warnings.length ? (
            <ul className="mt-3 space-y-1 text-xs" style={{ color: "var(--warn)" }}>
              {warnings.map((w) => (
                <li key={w}>⚠ {w}</li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* ── Preview + generate side ── */}
        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-4">
            <span className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
              PREVIEW · 1920×1080
            </span>
            <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--ink-2)" }}>
              <input
                type="checkbox"
                checked={!withBackground}
                onChange={(e) => setWithBackground(!e.target.checked)}
              />
              transparent background
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: "var(--ink-2)" }}>
              <input
                type="checkbox"
                checked={!showSideboard}
                onChange={(e) => setShowSideboard(!e.target.checked)}
              />
              hide sideboard
            </label>
          </div>
          <div
            className="overflow-hidden rounded-lg border"
            style={{
              borderColor: "var(--border)",
              // Checkerboard shows through wherever the plate is transparent.
              background: withBackground
                ? undefined
                : "repeating-conic-gradient(#2a2a28 0% 25%, #1c1c1b 0% 50%) 0 0 / 24px 24px",
            }}
          >
            <PlatePreview plate={plate} />
          </div>

          <div className="mt-4 flex items-center gap-4">
            <button
              onClick={generate}
              disabled={!canGenerate}
              className="rounded-lg px-6 py-2.5 text-sm font-extrabold tracking-widest text-black disabled:opacity-40"
              style={{ background: "linear-gradient(100deg, #11b6fb, #1bef19)" }}
            >
              {rendering ? "RENDERING…" : "GENERATE PNG"}
            </button>
            <button
              onClick={() => panelPost({ action: "live", live: currentAsDeck() })}
              disabled={!hasContent}
              className="rounded-lg border px-4 py-2.5 text-sm font-extrabold tracking-widest disabled:opacity-40"
              style={{ borderColor: "var(--good)", color: "var(--good)" }}
            >
              ▶ PUSH LIVE
            </button>
            <input
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              placeholder={`save as: ${autoName}`}
              className="w-40 rounded border px-2 py-2 text-xs"
              style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--ink)" }}
            />
            <button
              onClick={() => panelPost({ action: "save", deck: currentAsDeck() })}
              disabled={!hasContent}
              className="rounded-lg border px-4 py-2.5 text-sm font-extrabold tracking-widest disabled:opacity-40"
              style={{ borderColor: "var(--border)", color: "var(--ink-2)" }}
            >
              SAVE
            </button>
            <button
              onClick={() => {
                // The whole decklist rides in the URL, so the OBS/vMix scene
                // is self-contained — no tool tab to keep open.
                const params = new URLSearchParams({ list: text });
                if (!withBackground) params.set("transparent", "1");
                if (!showSideboard) params.set("sideboard", "0");
                navigator.clipboard.writeText(`${location.origin}/tools/decklist/render?${params}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              disabled={!hasContent}
              className="rounded-lg border px-4 py-2.5 text-sm font-extrabold tracking-widest disabled:opacity-40"
              style={{ borderColor: "var(--border)", color: "var(--ink-2)" }}
            >
              {copied ? "COPIED ✓" : "COPY STREAM URL"}
            </button>
            <span className="text-xs" style={{ color: "var(--muted)" }}>
              {rendering
                ? "server render in progress — the first one bundles the project and can take a minute"
                : !hasContent
                  ? "paste a decklist to begin"
                  : unresolved.length || pending.length
                    ? "every name must resolve before generating"
                    : "renders through Remotion — pixel-identical to the video pipeline"}
            </span>
          </div>
          {savedTo ? (
            <div className="mt-2 text-xs" style={{ color: "var(--good)" }}>
              downloaded, and saved to {savedTo}
            </div>
          ) : null}
          {renderError ? (
            <div className="mt-2 text-xs" style={{ color: "var(--bad)" }}>
              {renderError}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
