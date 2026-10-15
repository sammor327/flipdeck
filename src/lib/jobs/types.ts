// Shared contract for the TES Tools job queue: job types, payload schemas, and
// the schemas the headless Claude steps must satisfy. Everything that crosses a
// boundary (API route ↔ pipeline ↔ Claude output) is validated here with zod,
// matching the repo's no-enums/JSON-as-String convention (see schema.prisma).

import { z } from "zod";

export const JOB_TYPES = ["movers_video", "compile_walls", "packaging", "audit", "shorts"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const JOB_STATUSES = ["queued", "running", "done", "error"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** A file a friend uploaded through the store (R2 or local). */
export const UploadRefSchema = z.object({
  key: z.string().min(1),
  filename: z.string().min(1),
  bytes: z.number().int().nonnegative(),
});
export type UploadRef = z.infer<typeof UploadRefSchema>;

const WhisperModelSchema = z.enum(["base.en", "small.en"]);

// ── Payloads (what the tool pages POST to /api/jobs) ─────────────────────────

export const MoversVideoPayloadSchema = z.object({
  gameSlug: z.string().default("riftbound"),
});

export const CompileWallsPayloadSchema = z.object({
  gameSlug: z.string().default("riftbound"),
});

export const PackagingPayloadSchema = z.object({
  source: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("upload"), upload: UploadRefSchema }),
    z.object({ kind: z.literal("transcript"), text: z.string().min(50) }),
  ]),
  notes: z.string().max(2000).default(""),
  whisperModel: WhisperModelSchema.default("small.en"),
});

export const AuditPayloadSchema = z.object({
  focus: z.string().max(2000).default(""),
});

export const ShortsPayloadSchema = z.object({
  upload: UploadRefSchema,
  style: z.enum(["crop", "blurpad"]).default("crop"),
  maxClips: z.number().int().min(1).max(6).default(5),
  whisperModel: WhisperModelSchema.default("small.en"),
});

export const PAYLOAD_SCHEMAS: Record<JobType, z.ZodTypeAny> = {
  movers_video: MoversVideoPayloadSchema,
  compile_walls: CompileWallsPayloadSchema,
  packaging: PackagingPayloadSchema,
  audit: AuditPayloadSchema,
  shorts: ShortsPayloadSchema,
};

// ── AI results (what the headless Claude step must return) ───────────────────

/** `mm:ss` or `h:mm:ss`, the format YouTube chapter lists accept. */
const TimestampSchema = z.string().regex(/^\d{1,2}:\d{2}(:\d{2})?$/);

export const PackagingResultSchema = z.object({
  titles: z.array(z.string().min(4).max(120)).min(3).max(8),
  thumbnails: z
    .array(z.object({ concept: z.string().min(10), overlayText: z.string().max(40).optional() }))
    .min(2)
    .max(5),
  description: z.string().min(100),
  tags: z.array(z.string().min(2).max(60)).min(5).max(35),
  chapters: z.array(z.object({ time: TimestampSchema, label: z.string().min(2).max(100) })).min(2),
  pinnedComment: z.string().min(10),
});
export type PackagingResult = z.infer<typeof PackagingResultSchema>;

export const ShortsSegmentsSchema = z.object({
  segments: z
    .array(
      z
        .object({
          startSec: z.number().nonnegative(),
          endSec: z.number().positive(),
          title: z.string().min(3).max(80),
          hook: z.string().min(3).max(120),
        })
        .refine((s) => s.endSec - s.startSec >= 15 && s.endSec - s.startSec <= 90, {
          message: "each segment must run 15–90 seconds",
        })
    )
    .min(1)
    .max(6),
});
export type ShortsSegments = z.infer<typeof ShortsSegmentsSchema>;

export const AuditResultSchema = z.object({
  reportMarkdown: z.string().min(300),
});
export type AuditResult = z.infer<typeof AuditResultSchema>;

// ── Outputs ──────────────────────────────────────────────────────────────────

export const JobOutputSchema = z.object({
  key: z.string(),
  label: z.string(),
  bytes: z.number().int().nonnegative(),
  contentType: z.string(),
});
export type JobOutput = z.infer<typeof JobOutputSchema>;

/** The wire shape `/api/jobs/[id]` returns and the UI polls. */
export interface JobView {
  id: string;
  type: JobType;
  status: JobStatus;
  payload: unknown;
  aiResult: unknown | null;
  outputs: JobOutput[];
  progress: string | null;
  error: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
