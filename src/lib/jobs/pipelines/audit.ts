// Riftbound-space audit: pure AI job. Headless Claude researches the current
// Riftbound YouTube landscape (web search allowed), reads the prior audit
// baseline from the tes-video-packaging skill references, and returns a
// markdown report comparing the space against TES.

import { runClaudeJson } from "../claude";
import { buildAuditPrompt } from "../prompts";
import { setAiResult } from "../store";
import { AuditPayloadSchema, AuditResultSchema } from "../types";
import type { Pipeline } from "./index";
import { saveTextOutput } from "./util";

export const run: Pipeline = async (job, ctx) => {
  const { focus } = AuditPayloadSchema.parse(job.payload);

  await ctx.progress("Claude is researching the Riftbound space (can take 15–30 minutes)");
  const result = await runClaudeJson(AuditResultSchema, buildAuditPrompt(focus), {
    allowedTools: ["WebSearch", "WebFetch", "Read", "Glob", "Grep", "Skill"],
    timeoutMs: 45 * 60 * 1000,
  });
  await setAiResult(job.id, result);

  const stamp = new Date().toISOString().slice(0, 10);
  await ctx.progress("writing report");
  await saveTextOutput(
    job.id,
    `riftbound-audit-${stamp}.md`,
    "Audit report (.md)",
    result.reportMarkdown,
    "text/markdown; charset=utf-8"
  );
};
