// TES Tools hub: the landing page friends see. Five tool cards + recent jobs.
import type { Metadata } from "next";
import Link from "next/link";
import { startJobLoop } from "@/lib/jobs/loop";
import { RecentJobs } from "./RecentJobs";

export const metadata: Metadata = {
  title: "TES Tools — Turn'em Sideways",
};

export const dynamic = "force-dynamic";

// Landing here (the page every friend hits first) also boots the job loop.
startJobLoop();

const TOOLS = [
  {
    href: "/tools/decklist",
    title: "Decklist Plate",
    desc: "Paste a Riftbound decklist, get the TES 1920×1080 broadcast plate as a PNG.",
    instant: true,
  },
  {
    href: "/tools/prices",
    title: "Prices & Social Graphics",
    desc: "Look up real Riftbound prices, and generate the daily movers board, the 20s movers video, or the monthly compilation walls.",
    instant: true,
  },
  {
    href: "/tools/packaging",
    title: "YouTube Packaging",
    desc: "Upload a video (or paste a transcript) and get TES-style titles, thumbnail concepts, description, tags, chapters, and a pinned comment.",
    instant: false,
  },
  {
    href: "/tools/audit",
    title: "Riftbound Space Audit",
    desc: "A fresh researched report on the Riftbound content space vs TES: who's active, what's working, and where the openings are.",
    instant: false,
  },
  {
    href: "/tools/shorts",
    title: "Long-form → Shorts",
    desc: "Upload a long video; get back vertical Shorts with TES captions, cut from the strongest self-contained moments.",
    instant: false,
  },
];

export default function ToolsHub() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="text-2xl font-extrabold tracking-wide">TURN&rsquo;EM SIDEWAYS TOOLS</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        Shared tools for the crew. Heavy jobs run on the TES machine; you can close the tab and come
        back — job history keeps your downloads.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="rounded-xl border p-4 transition-transform hover:-translate-y-0.5"
            style={{ borderColor: "var(--border)", background: "var(--surface)" }}
          >
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold">{t.title}</span>
              {!t.instant ? (
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest"
                  style={{ borderColor: "var(--border)", color: "var(--muted)" }}
                >
                  queued job
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm" style={{ color: "var(--ink-2)" }}>
              {t.desc}
            </p>
          </Link>
        ))}
      </div>

      <h2 className="mt-8 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
        Recent jobs
      </h2>
      <div className="mt-2">
        <RecentJobs />
      </div>
    </main>
  );
}
