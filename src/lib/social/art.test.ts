import { describe, expect, it } from "vitest";
import { championKey, isSupportedImageType, productIdFromUrl, toDataUri } from "./art";

describe("isSupportedImageType", () => {
  it("accepts the raster types resvg can embed", () => {
    expect(isSupportedImageType("image/png")).toBe(true);
    expect(isSupportedImageType("image/jpeg")).toBe(true);
    expect(isSupportedImageType("IMAGE/PNG; charset=binary")).toBe(true);
  });

  it("rejects unsupported or missing types", () => {
    expect(isSupportedImageType("image/webp")).toBe(false);
    expect(isSupportedImageType("image/avif")).toBe(false);
    expect(isSupportedImageType("text/html")).toBe(false);
    expect(isSupportedImageType(null)).toBe(false);
    expect(isSupportedImageType(undefined)).toBe(false);
  });
});

describe("toDataUri", () => {
  it("builds a normalized base64 data URI", () => {
    expect(toDataUri(Buffer.from("hi"), "IMAGE/PNG; charset=binary")).toBe("data:image/png;base64,aGk=");
  });
});

describe("championKey", () => {
  it("collapses both champion naming forms to the same key", () => {
    // The bug this guards: "Champion, Title" (comma) must key like
    // "Champion - Epithet" (dash) so a scanless promo can borrow base art.
    expect(championKey("Lux - Crownguard")).toBe("lux");
    expect(championKey("Lux - Lady of Luminosity")).toBe("lux");
    expect(championKey("Lux, Crownguard")).toBe("lux");
    expect(championKey("Sett, Brawler")).toBe("sett");
    expect(championKey("Ahri, Inquisitive")).toBe("ahri");
  });

  it("strips alt-art / finish parentheticals", () => {
    expect(championKey("Annie - Dark Child (Metal) (Prize Wall)")).toBe("annie");
    expect(championKey("Kennen, Storm of Shuriken (Alternate Art)")).toBe("kennen");
  });

  it("leaves non-champion cards intact", () => {
    expect(championKey("Seal of Discord")).toBe("seal of discord");
    expect(championKey("Mystic Poro (Overnumbered)")).toBe("mystic poro");
  });
});

describe("productIdFromUrl", () => {
  it("extracts the TCGplayer productId from an image URL", () => {
    expect(productIdFromUrl("https://tcgplayer-cdn.tcgplayer.com/product/680296_400w.jpg")).toBe("680296");
    expect(productIdFromUrl(null)).toBe(null);
    expect(productIdFromUrl("https://example.com/no-id.png")).toBe(null);
  });
});
