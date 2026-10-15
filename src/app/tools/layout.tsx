// Shared shell for the TES Tools surface (the friends-facing platform).
// Deliberately outside the (app) group: no FlipDeck auth, no app chrome —
// Cloudflare Access is the gate on the public hostname.
//
// Client component only because the OBS capture page (/tools/decklist/render)
// must stay chromeless and transparent, and pathname-conditional layouts need
// usePathname.
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/tools/decklist", label: "Decklist" },
  { href: "/tools/prices", label: "Prices" },
  { href: "/tools/packaging", label: "Packaging" },
  { href: "/tools/audit", label: "Audit" },
  { href: "/tools/shorts", label: "Shorts" },
];

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/tools/decklist/render")) return <>{children}</>;

  return (
    <div className="min-h-screen" style={{ background: "var(--page)", color: "var(--ink)" }}>
      <nav
        className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b px-6 py-3"
        style={{ borderColor: "var(--border)", background: "var(--surface)" }}
      >
        <Link href="/tools" className="text-base font-extrabold tracking-widest">
          <span
            style={{
              backgroundImage: "linear-gradient(120deg, #11b6fb, #1bef19)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            TES
          </span>{" "}
          TOOLS
        </Link>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm" style={{ color: "var(--ink-2)" }}>
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="hover:underline">
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
      {children}
    </div>
  );
}
