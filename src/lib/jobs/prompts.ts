// Prompt builders for the headless Claude steps. Each prompt ends with the
// exact JSON contract the zod schema in types.ts enforces, and the TES house
// rule (no em dashes in published copy) rides along wherever the output is
// copy a viewer might see.

const JSON_ONLY =
  "When you are done, respond with ONLY a single ```json code block matching the schema — no prose before or after it.";

const NO_EM_DASH = "House style: never use em dashes in any of the copy; use colons, commas, or periods instead.";

export function buildPackagingPrompt(transcript: string, notes: string): string {
  return [
    "You are packaging a TES (Turn'em Sideways) Riftbound YouTube video for upload.",
    "Use the tes-video-packaging skill (invoke it with the Skill tool) and follow its packaging laws and references.",
    notes ? `Notes from the uploader: ${notes}` : "",
    "",
    "Full transcript of the video, with [mm:ss] markers:",
    "<transcript>",
    transcript,
    "</transcript>",
    "",
    "Produce: title options (best first), thumbnail concepts, a ready-to-paste description, tags, chapters derived from the transcript timestamps, and a pinned first comment.",
    NO_EM_DASH,
    JSON_ONLY,
    "Schema:",
    `{
  "titles": ["5-7 options, best first"],
  "thumbnails": [{ "concept": "what the image shows and why it works", "overlayText": "optional, max 40 chars" }],
  "description": "full description text",
  "tags": ["tag", "..."],
  "chapters": [{ "time": "0:00", "label": "chapter label" }],
  "pinnedComment": "pinned first comment text"
}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildAuditPrompt(focus: string): string {
  return [
    "Produce a fresh, current audit of the Riftbound TCG content space on YouTube, compared against TES (Turn'em Sideways), for the TES team.",
    "Use web search and page fetches to gather CURRENT data: which channels are active in the Riftbound space, their upload cadence, recent view performance, formats that are working, and anything new since the last audit.",
    "Read the previous audit baseline at .claude/skills/tes-video-packaging/references/channel-audit-2026-08.md (and the other references in that skill) so the report calls out what CHANGED since then, not just a snapshot.",
    focus ? `The requester asked for special focus on: ${focus}` : "",
    "",
    "The report should cover: the competitive landscape (channels, sizes, cadence, formats), where TES stands, what changed since the last audit, format/white-space opportunities, and 3-5 concrete recommendations for TES with reasoning.",
    "Write it as well-structured markdown (## sections, tables where useful).",
    NO_EM_DASH,
    JSON_ONLY,
    "Schema:",
    `{ "reportMarkdown": "the complete markdown report as one string" }`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildShortsPrompt(transcript: string, maxClips: number, durationSec: number): string {
  return [
    `Below is a word-timed transcript of a ${Math.round(durationSec / 60)} minute video, with [mm:ss] line markers.`,
    `Pick the ${maxClips} strongest self-contained segments to become vertical Shorts. Fewer is fine if the material only supports fewer strong ones.`,
    "",
    "Rules for each segment:",
    "- 20 to 75 seconds long.",
    "- Starts at the natural start of a sentence or thought and ends at a natural close — never mid-word, never mid-sentence.",
    "- Self-contained: a viewer with no context must understand it.",
    "- Prefer strong hooks, spicy claims, payoffs, clear tips, or complete mini-stories.",
    "- Segments must not overlap.",
    "- Convert the [mm:ss] markers to seconds for startSec/endSec. Timestamps mark line starts, so pad your endSec generously enough to include the final sentence (lines cover ~8s of speech).",
    "",
    "For each segment also write a short internal title and an on-screen hook line (max ~8 words, punchy, no em dashes).",
    "",
    "<transcript>",
    transcript,
    "</transcript>",
    "",
    JSON_ONLY,
    "Schema:",
    `{ "segments": [{ "startSec": 123, "endSec": 168, "title": "internal title", "hook": "on-screen hook line" }] }`,
  ].join("\n");
}
