// Price lookup + one-click social generation. Search hits real tcgcsv-backed
// data in the local DB; the three generate buttons map to: a synchronous PNG
// route (seconds), and two queued jobs (Remotion video, compilation walls).
"use client";

import { useEffect, useRef, useState } from "react";
import { JobProgress } from "../_components/JobProgress";
import { Spark } from "../_components/Spark";

interface Row {
  cardId: string;
  name: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  rarity: string;
  finish: string;
  imageUrl: string | null;
  price: number;
  delta24hPct: number | null;
  delta7dPct: number | null;
  delta30dPct: number | null;
  spark: number[];
}

interface History {
  card: Row & { cardId: string };
  stat: {
    price: number;
    delta7dPct: number | null;
    delta30dPct: number | null;
    low90d: number | null;
    high90d: number | null;
    median90d: number | null;
  } | null;
  series: { t: number; p: number }[];
}

function pct(v: number | null | undefined): string {
  if (v == null) return "—";
  const s = v >= 0 ? "+" : "";
  return `${s}${v.toFixed(1)}%`;
}

function pctColor(v: number | null | undefined): string {
  if (v == null) return "var(--muted)";
  return v >= 0 ? "var(--good)" : "var(--bad)";
}

function BigChart({ series }: { series: { t: number; p: number }[] }) {
  if (series.length < 2) return <div style={{ color: "var(--muted)" }}>not enough history yet</div>;
  const W = 640;
  const H = 160;
  const min = Math.min(...series.map((s) => s.p));
  const max = Math.max(...series.map((s) => s.p));
  const span = max - min || 1;
  const t0 = series[0].t;
  const t1 = series[series.length - 1].t;
  const pts = series
    .map((s) => `${(((s.t - t0) / (t1 - t0 || 1)) * (W - 4) + 2).toFixed(1)},${(H - 6 - ((s.p - min) / span) * (H - 12) + 3).toFixed(1)}`)
    .join(" ");
  const up = series[series.length - 1].p >= series[0].p;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxWidth: W }}>
      <polyline points={pts} fill="none" stroke={up ? "var(--good)" : "var(--bad)"} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}

export function PricesTool() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<History | null>(null);
  const [boardBusy, setBoardBusy] = useState(false);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [videoJob, setVideoJob] = useState<string | null>(null);
  const [wallsJob, setWallsJob] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => {
      fetch(`/api/tools/prices/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setRows(d.rows ?? []))
        .catch(() => setRows([]));
    }, 350);
    return () => debounce.current && clearTimeout(debounce.current);
  }, [q]);

  const openCard = (cardId: string) => {
    setSelected(null);
    fetch(`/api/tools/prices/history?cardId=${encodeURIComponent(cardId)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSelected(d))
      .catch(() => {});
  };

  const downloadBoard = async () => {
    setBoardBusy(true);
    setBoardError(null);
    try {
      const res = await fetch("/api/tools/prices/movers-board", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? `failed (${res.status})`);
      }
      const blob = await res.blob();
      const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? "movers.png";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      setBoardError((err as Error).message);
    } finally {
      setBoardBusy(false);
    }
  };

  const startJob = async (type: "movers_video" | "compile_walls", set: (id: string) => void) => {
    const res = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, payload: {} }),
    });
    const data = await res.json();
    if (res.ok) set(data.id);
  };

  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="text-xl font-extrabold tracking-wide">PRICES &amp; SOCIAL GRAPHICS</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        Real TCGplayer market prices for Riftbound (via tcgcsv), refreshed by the TES machine.
      </p>

      <section className="mt-5 rounded-lg border p-3" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold tracking-widest" style={{ color: "var(--muted)" }}>
            GENERATE
          </span>
          <button
            type="button"
            onClick={() => void downloadBoard()}
            disabled={boardBusy}
            className="rounded border px-3 py-1 text-sm font-semibold"
            style={{ borderColor: "var(--border)" }}
          >
            {boardBusy ? "rendering…" : "Today's movers board (PNG)"}
          </button>
          <button
            type="button"
            onClick={() => void startJob("movers_video", setVideoJob)}
            disabled={!!videoJob}
            className="rounded border px-3 py-1 text-sm font-semibold"
            style={{ borderColor: "var(--border)" }}
          >
            Movers video (20s MP4)
          </button>
          <button
            type="button"
            onClick={() => void startJob("compile_walls", setWallsJob)}
            disabled={!!wallsJob}
            className="rounded border px-3 py-1 text-sm font-semibold"
            style={{ borderColor: "var(--border)" }}
          >
            Compilation walls (6 PNGs)
          </button>
        </div>
        {boardError ? (
          <div className="mt-2 text-sm" style={{ color: "var(--bad)" }}>
            {boardError}
          </div>
        ) : null}
        {videoJob ? <div className="mt-3"><JobProgress jobId={videoJob} /></div> : null}
        {wallsJob ? <div className="mt-3"><JobProgress jobId={wallsJob} /></div> : null}
      </section>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="search a card… (empty = most valuable)"
        className="mt-6 w-full rounded-lg border bg-transparent px-3 py-2 text-sm"
        style={{ borderColor: "var(--border)" }}
      />

      {selected ? (
        <section className="mt-4 rounded-lg border p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
          <div className="flex items-start gap-4">
            {selected.card.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={selected.card.imageUrl} alt="" className="w-24 rounded" />
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-3">
                <h2 className="truncate text-lg font-extrabold">{selected.card.name}</h2>
                <button type="button" className="text-xs underline" style={{ color: "var(--muted)" }} onClick={() => setSelected(null)}>
                  close
                </button>
              </div>
              <div className="text-xs" style={{ color: "var(--muted)" }}>
                {selected.card.setName} · #{selected.card.collectorNumber} · {selected.card.rarity} · {selected.card.finish}
              </div>
              {selected.stat ? (
                <div className="mt-1 flex flex-wrap gap-x-4 text-sm">
                  <span className="font-bold">${selected.stat.price.toFixed(2)}</span>
                  <span style={{ color: pctColor(selected.stat.delta7dPct) }}>7d {pct(selected.stat.delta7dPct)}</span>
                  <span style={{ color: pctColor(selected.stat.delta30dPct) }}>30d {pct(selected.stat.delta30dPct)}</span>
                  {selected.stat.low90d != null && selected.stat.high90d != null ? (
                    <span style={{ color: "var(--muted)" }}>
                      90d range ${selected.stat.low90d.toFixed(2)}–${selected.stat.high90d.toFixed(2)}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-3">
                <BigChart series={selected.series} />
              </div>
            </div>
          </div>
        </section>
      ) : null}

      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-widest" style={{ color: "var(--muted)" }}>
            <th className="py-1 font-semibold">Card</th>
            <th className="py-1 font-semibold">Price</th>
            <th className="py-1 font-semibold">24h</th>
            <th className="py-1 font-semibold">7d</th>
            <th className="py-1 font-semibold">30d</th>
            <th className="py-1 font-semibold">2wk</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.cardId}
              className="cursor-pointer border-t hover:bg-white/5"
              style={{ borderColor: "var(--border)" }}
              onClick={() => openCard(r.cardId)}
            >
              <td className="py-1.5 pr-2">
                <div className="font-semibold">{r.name}</div>
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  {r.setCode} #{r.collectorNumber} · {r.rarity}
                </div>
              </td>
              <td className="py-1.5 pr-2 font-semibold">${r.price.toFixed(2)}</td>
              <td className="py-1.5 pr-2" style={{ color: pctColor(r.delta24hPct) }}>{pct(r.delta24hPct)}</td>
              <td className="py-1.5 pr-2" style={{ color: pctColor(r.delta7dPct) }}>{pct(r.delta7dPct)}</td>
              <td className="py-1.5 pr-2" style={{ color: pctColor(r.delta30dPct) }}>{pct(r.delta30dPct)}</td>
              <td className="py-1.5"><Spark values={r.spark} /></td>
            </tr>
          ))}
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-4 text-center" style={{ color: "var(--muted)" }}>
                no cards found
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </main>
  );
}
