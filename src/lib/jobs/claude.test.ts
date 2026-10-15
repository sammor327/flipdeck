// extractJsonBlock is the seam between free-form Claude output and the zod
// contract — the failure modes worth pinning are fence preference, last-fence
// wins (models often show a draft then the final), and the bare-braces
// fallback for fence-less replies.

import { describe, expect, it } from "vitest";
import { extractJsonBlock } from "./claude";

describe("extractJsonBlock", () => {
  it("pulls a fenced json block", () => {
    const text = 'Here you go:\n```json\n{"a": 1}\n```\nDone.';
    expect(JSON.parse(extractJsonBlock(text))).toEqual({ a: 1 });
  });

  it("takes the LAST fence when several appear", () => {
    const text = '```json\n{"draft": true}\n```\nActually, corrected:\n```json\n{"final": true}\n```';
    expect(JSON.parse(extractJsonBlock(text))).toEqual({ final: true });
  });

  it("accepts unlabeled fences", () => {
    const text = '```\n{"a": 2}\n```';
    expect(JSON.parse(extractJsonBlock(text))).toEqual({ a: 2 });
  });

  it("falls back to outermost braces without fences", () => {
    const text = 'The result is {"segments": [{"x": 1}]} as requested.';
    expect(JSON.parse(extractJsonBlock(text))).toEqual({ segments: [{ x: 1 }] });
  });

  it("throws when there is no JSON at all", () => {
    expect(() => extractJsonBlock("no json here")).toThrow();
  });
});
