// Packaging report: the validated AI result rendered as copy-ready sections.
import Link from "next/link";
import { notFound } from "next/navigation";
import { getJob } from "@/lib/jobs/store";
import { PackagingResultSchema } from "@/lib/jobs/types";
import { CopyButton } from "../../_components/CopyButton";

export const dynamic = "force-dynamic";

function Section({ title, copyText, children }: { title: string; copyText: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-lg border p-4" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>
          {title}
        </h2>
        <CopyButton text={copyText} />
      </div>
      <div className="mt-2 text-sm leading-relaxed">{children}</div>
    </section>
  );
}

export default async function PackagingReport({ params }: { params: { jobId: string } }) {
  const job = await getJob(params.jobId);
  if (!job || job.type !== "packaging") notFound();

  const parsed = PackagingResultSchema.safeParse(job.aiResult);
  if (!parsed.success) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <h1 className="text-xl font-extrabold tracking-wide">PACKAGING REPORT</h1>
        <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>
          {job.status === "error"
            ? `This run failed: ${job.error}`
            : "This run hasn't produced a report yet — check back when the job is done."}
        </p>
        <Link href="/tools/packaging" className="mt-4 inline-block text-sm underline" style={{ color: "var(--accent)" }}>
          ← back to packaging
        </Link>
      </main>
    );
  }
  const r = parsed.data;

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-extrabold tracking-wide">PACKAGING REPORT</h1>
        <div className="flex gap-3 text-sm">
          {job.outputs.map((o, i) => (
            <a key={o.key} href={`/api/jobs/${job.id}/output/${i}`} className="underline" style={{ color: "var(--accent)" }}>
              {o.label}
            </a>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
        run {new Date(job.createdAt).toLocaleString()} · by {job.createdBy}
      </p>

      <Section title="Titles (best first)" copyText={r.titles.join("\n")}>
        <ol className="list-decimal space-y-1 pl-5">
          {r.titles.map((t, i) => (
            <li key={i} className="pl-1">
              <span className="mr-2">{t}</span>
              <CopyButton text={t} />
            </li>
          ))}
        </ol>
      </Section>

      <Section
        title="Thumbnail concepts"
        copyText={r.thumbnails.map((t) => `${t.concept}${t.overlayText ? ` [overlay: ${t.overlayText}]` : ""}`).join("\n\n")}
      >
        <ul className="list-disc space-y-2 pl-5">
          {r.thumbnails.map((t, i) => (
            <li key={i}>
              {t.concept}
              {t.overlayText ? (
                <div className="text-xs" style={{ color: "var(--muted)" }}>
                  overlay text: &ldquo;{t.overlayText}&rdquo;
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Description" copyText={r.description}>
        <pre className="whitespace-pre-wrap font-sans">{r.description}</pre>
      </Section>

      <Section title="Tags" copyText={r.tags.join(", ")}>
        <div className="flex flex-wrap gap-1.5">
          {r.tags.map((t) => (
            <span key={t} className="rounded-full border px-2.5 py-0.5 text-xs" style={{ borderColor: "var(--border)", color: "var(--ink-2)" }}>
              {t}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Chapters" copyText={r.chapters.map((c) => `${c.time} ${c.label}`).join("\n")}>
        <pre className="whitespace-pre-wrap font-sans">{r.chapters.map((c) => `${c.time} ${c.label}`).join("\n")}</pre>
      </Section>

      <Section title="Pinned comment" copyText={r.pinnedComment}>
        <pre className="whitespace-pre-wrap font-sans">{r.pinnedComment}</pre>
      </Section>

      <Link href="/tools/packaging" className="mt-6 inline-block text-sm underline" style={{ color: "var(--accent)" }}>
        ← back to packaging
      </Link>
    </main>
  );
}
