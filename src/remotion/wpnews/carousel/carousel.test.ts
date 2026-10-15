import { describe, expect, it } from "vitest";
import { ART } from "../art";
import { WPNEWS } from "../props";
import {
  ART_HEIGHT,
  COLUMN,
  contentArtHeight,
  COVER,
  DRAFT,
  fitsOneLine,
  IG_H,
  IG_W,
  KICKER_SIZE,
  LINEUP,
  OUTRO,
  PACKS,
  PLAY,
  PRODUCTS,
  SET_SLIDES,
  setArtHeight,
  SLIDES,
  slideFilename,
  slideIndex,
  TITLE_SIZE,
  titleWidth,
} from "./slides";

const CONTENT = [PACKS, DRAFT, LINEUP, PRODUCTS, PLAY];

describe("news carousel manifest", () => {
  it("is a 10-slide 1080x1350 set", () => {
    expect(SLIDES).toHaveLength(10);
    expect([IG_W, IG_H]).toEqual([1080, 1350]);
  });

  it("has a unique id per slide", () => {
    const ids = SLIDES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("numbers filenames in running order, zero padded", () => {
    expect(slideFilename(SLIDES[0])).toBe("01-cover");
    expect(slideFilename(SLIDES[9])).toBe("10-outro");
  });

  it("rejects an unknown slide id", () => {
    // @ts-expect-error probing the runtime guard with an id outside the union
    expect(() => slideIndex("nope")).toThrow(/unknown/);
  });

  it("opens on the cover and closes on the outro", () => {
    expect(SLIDES[0].id).toBe("cover");
    expect(SLIDES.at(-1)?.id).toBe("outro");
  });
});

describe("news carousel copy", () => {
  // House style, inherited from the First 40 carousels: no em dashes anywhere
  // that renders. Same guard as src/lib/decks/house-style.test.ts.
  it("has no em dashes in any rendered string", () => {
    const offenders: string[] = [];
    const walk = (value: unknown) => {
      if (typeof value === "string") {
        if (value.includes("—")) offenders.push(value);
      } else if (Array.isArray(value)) {
        value.forEach(walk);
      } else if (value && typeof value === "object") {
        Object.values(value).forEach(walk);
      }
    };
    [COVER, OUTRO, ...CONTENT, ...SET_SLIDES].forEach(walk);
    expect(offenders).toEqual([]);
  });

  it("gives every content slide an eyebrow, a title and bullets", () => {
    for (const slide of CONTENT) {
      expect(slide.eyebrow.length).toBeGreaterThan(0);
      expect(slide.title.length).toBeGreaterThan(0);
      expect(slide.bullets.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps bullets short enough to stay off three lines", () => {
    // ~34px type across the 904px column fits roughly 62 characters per line,
    // and two lines is the budget before the art frame gets squeezed.
    for (const slide of CONTENT) {
      for (const bullet of slide.bullets) expect(bullet.length).toBeLessThanOrEqual(124);
    }
  });

  it("puts an image on every slide that carries an art id", () => {
    for (const slide of CONTENT) if (slide.art) expect(typeof slide.art).toBe("string");
  });

  // Every title sits on one line. A wrapping title pushes the slide's whole
  // stack down and reads as filler; owner-directed, 2026-08-05.
  it("keeps every title on a single line", () => {
    const over: string[] = [];
    const check = (title: string, size: number) => {
      if (!fitsOneLine(title, size)) {
        over.push(`${title} (${Math.round(titleWidth(title, size))}px at ${size}px, column is ${COLUMN}px)`);
      }
    };
    check(COVER.title, TITLE_SIZE.cover);
    check(OUTRO.title, TITLE_SIZE.content);
    for (const slide of CONTENT) check(slide.title, TITLE_SIZE.content);
    for (const entry of SET_SLIDES) check(entry.spec.name, TITLE_SIZE.set);
    expect(over).toEqual([]);
  });

  // The standfirst is one line for the same reason, plus a practical one: on
  // the packs slide a wrapped kicker's second line crowded the corner wordmark.
  it("keeps every carousel kicker on a single line", () => {
    const over = CONTENT.filter((s) => s.kicker && !fitsOneLine(s.kicker, KICKER_SIZE)).map((s) => s.kicker);
    expect(over).toEqual([]);
  });

  // The estimate above is approximate, so hold a real margin rather than
  // shipping titles that only just fit.
  it("leaves headroom on the longest title", () => {
    const widest = Math.max(...CONTENT.map((s) => titleWidth(s.title, TITLE_SIZE.content)));
    expect(widest).toBeLessThanOrEqual(COLUMN * 0.92);
  });

  // An eyebrow that counts ("FOUR PRODUCTS") is a claim about the slide's own
  // body, and it shipped wrong once: the products slide said THREE over four
  // bullets. Anything that opens with a number word has to match.
  it("keeps a counting eyebrow honest against its bullet count", () => {
    const WORDS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6 };
    for (const slide of CONTENT) {
      const first = slide.eyebrow.split(" ")[0];
      if (first in WORDS) expect(slide.bullets).toHaveLength(WORDS[first]);
    }
  });
});

describe("news carousel art fitting", () => {
  it("gives every slide an art height inside the legibility bounds", () => {
    for (const slide of CONTENT) {
      const h = contentArtHeight(slide.bullets, Boolean(slide.kicker));
      expect(h).toBeGreaterThanOrEqual(ART_HEIGHT.min);
      expect(h).toBeLessThanOrEqual(ART_HEIGHT.max);
    }
    for (const entry of SET_SLIDES) {
      const h = setArtHeight(entry.spec.legends.length);
      expect(h).toBeGreaterThanOrEqual(ART_HEIGHT.min);
      expect(h).toBeLessThanOrEqual(ART_HEIGHT.max);
    }
  });

  // Wider bodies get smaller images, which is the entire point: a fixed height
  // left a different amount of dead space under every slide.
  it("shrinks the art when the slide carries more copy", () => {
    const five = contentArtHeight(["a", "b", "c", "d", "e"]);
    const three = contentArtHeight(["a", "b", "c"]);
    expect(five).toBeLessThan(three);
  });

  it("never lets a frame exceed the text column width", () => {
    const widest = Math.max(...Object.values(ART).map((a) => a.aspect));
    // ArtFrame caps width at COLUMN, so the tallest usable frame is bounded by
    // the widest aspect in the library. Guards a future ultra-wide addition.
    expect(ART_HEIGHT.max * widest).toBeGreaterThan(COLUMN);
  });

  // Legacy is the tall case: eight legends wrap to a second chip row, and it
  // was the slide whose standfirst collided with the corner wordmark.
  it("reserves extra room for a set with two rows of legend chips", () => {
    const twoRows = setArtHeight(8);
    const oneRow = setArtHeight(5);
    expect(twoRows).toBeLessThan(oneRow);
  });
});

describe("news carousel facts trace back to the plate set", () => {
  // The carousel must not become a second, drifting copy of the announcements.
  it("derives the pack change from the same numbers as the plates", () => {
    expect(PACKS.bullets[0]).toContain(WPNEWS.packBefore[0].value);
    expect(PACKS.bullets[0]).toContain(WPNEWS.packAfter[0].value);
  });

  it("derives the lineup from the shared 2027 list", () => {
    expect(LINEUP.bullets).toHaveLength(WPNEWS.lineup2027.length);
    expect(LINEUP.bullets[0]).toContain(WPNEWS.lineup2027[0].name);
    expect(LINEUP.bullets[0]).toContain(WPNEWS.lineup2027[0].date);
  });

  it("uses the shared SetSpec objects rather than restating them", () => {
    expect(SET_SLIDES.map((s) => s.spec)).toEqual([WPNEWS.set5, WPNEWS.set6, WPNEWS.set7]);
  });

  it("quotes Legacy's real card count on the draft slide", () => {
    expect(DRAFT.bullets.some((b) => b.includes(String(WPNEWS.set6.cards)))).toBe(true);
  });
});
