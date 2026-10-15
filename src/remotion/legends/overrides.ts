// Hand-tuned palette corrections, by legend slug.
//
// The sampler in palette.ts gets the great majority of the 49 right on its own.
// This is the escape hatch for the rest, because no scoring function is going to
// win on every illustration and over-fitting it to the last few cards regresses
// the ones that already work. Each entry says what it is correcting and why, so
// a future sampler change can be checked against the reason rather than guessed
// at.
//
// Only the listed channels are replaced; anything omitted stays sampled.
import type { Palette } from "./palette";

export const PALETTE_OVERRIDES: Record<string, Partial<Palette>> = {
  // The card is a violet field lit by teal energy. Teal wins the patch search
  // because it is the flatter and more saturated of the two, but violet is the
  // colour the illustration actually reads as.
  "nasus-curator-of-the-sands": { deep: "#241832", mid: "#6b4a94", accent: "#3fd2c7" },
};
