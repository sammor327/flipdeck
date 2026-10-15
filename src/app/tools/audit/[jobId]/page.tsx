// Rendered audit report. The markdown comes from our own pipeline's Claude
// step (not from arbitrary users), so marked-rendered HTML is acceptable here.
import { marked } from "marked";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getJob } from "@/lib/jobs/store";
import { AuditResultSchema } from "@/lib/jobs/types";

export const dynamic = "force-dynamic";

export default async function AuditReport({ params }: { params: { jobId: string } }) {
  const job = await getJob(params.jobId);
  if (!job || job.type !== "audit") notFound();

  const parsed = AuditResultSchema.safeParse(job.aiResult);
  const html = parsed.success ? await marked.parse(parsed.data.reportMarkdown) : null;

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-extrabold tracking-wide">RIFTBOUND SPACE AUDIT</h1>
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

      {html ? (
        <article
          className="report-md mt-6 text-sm leading-relaxed"
          // Produced by our own pipeline; see header comment.
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <p className="mt-6 text-sm" style={{ color: "var(--muted)" }}>
          {job.status === "error"
            ? `This run failed: ${job.error}`
            : "No report yet — the audit is still running."}
        </p>
      )}

      <Link href="/tools/audit" className="mt-6 inline-block text-sm underline" style={{ color: "var(--accent)" }}>
        ← back to audits
      </Link>
    </main>
  );
}
