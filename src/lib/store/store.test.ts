// Key sanitation is the store's security boundary — keys come from client
// requests and land in filesystem paths (local mode) and R2 object names.

import { describe, expect, it } from "vitest";
import { safeFilename, sanitizeKey } from "./index";

describe("sanitizeKey", () => {
  it("accepts normal keys and normalizes backslashes", () => {
    expect(sanitizeKey("jobs/abc/outputs/report.md")).toBe("jobs/abc/outputs/report.md");
    expect(sanitizeKey("uploads\\x\\video.mp4")).toBe("uploads/x/video.mp4");
  });

  it("rejects traversal and empty segments", () => {
    expect(() => sanitizeKey("uploads/../secrets")).toThrow();
    expect(() => sanitizeKey("uploads//x")).toThrow();
    expect(() => sanitizeKey("")).toThrow();
    expect(() => sanitizeKey("./x")).toThrow();
  });
});

describe("safeFilename", () => {
  it("strips directories and hostile characters", () => {
    expect(safeFilename("C:\\Users\\evil\\..\\video.mp4")).toBe("video.mp4");
    expect(safeFilename("my clip (final) [v2].mp4")).toBe("my clip (final) [v2].mp4");
    expect(safeFilename('a<b>:"c|d?.mp4')).toBe("a_b_c_d_.mp4");
  });

  it("never returns an empty name", () => {
    expect(safeFilename("///")).toBe("file");
  });
});
