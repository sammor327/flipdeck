import { describe, expect, it } from "vitest";
import { localDateStamp, msUntil } from "./schedule";

describe("localDateStamp", () => {
  it("zero-pads month and day", () => {
    expect(localDateStamp(new Date(2026, 6, 9))).toBe("2026-07-09");
    expect(localDateStamp(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("msUntil", () => {
  const nineAm = new Date(2026, 6, 10, 9, 0, 0, 0);

  it("targets later today when the time is still ahead", () => {
    expect(msUntil("21:30", nineAm)).toBe(12.5 * 3600 * 1000);
  });

  it("rolls to tomorrow when the time already passed (or is exactly now)", () => {
    expect(msUntil("09:00", nineAm)).toBe(24 * 3600 * 1000);
    expect(msUntil("08:00", nineAm)).toBe(23 * 3600 * 1000);
  });

  it("falls back to 09:00 on malformed or out-of-range input", () => {
    const noon = new Date(2026, 6, 10, 12, 0, 0, 0);
    expect(msUntil("banana", noon)).toBe(21 * 3600 * 1000); // next 09:00
    expect(msUntil("25:99", noon)).toBe(21 * 3600 * 1000);
  });
});
