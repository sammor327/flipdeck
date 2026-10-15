// Convergence-specific chrome. The shared motion vocabulary (rise-ins, pops,
// scene exits, Split layout, brand plates) moved to ../kit/ui when the 2v2
// graphics set needed the same voice; it is re-exported here so this piece's
// scenes keep importing from one place, unchanged.
import { TES_BLUE, TES_GREEN } from "../../lib/social/tokens";
import { mixHex } from "../kit/color";

export * from "../kit/ui";

/** The four group accents, sampled along the brand gradient. */
export const GROUP_COLORS = [0, 1, 2, 3].map((i) => mixHex(TES_BLUE, TES_GREEN, i / 3));
export const GROUP_LETTERS = ["A", "B", "C", "D"];
