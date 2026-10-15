// Pure arithmetic + manifest for the Winning Point news graphics set.
// Remotion-free (same rationale as src/remotion/pfuture/timeline.ts) so the
// running order and the still-frame maths stay unit-testable without a renderer.
import { SCENE_OUT } from "../kit/timing";

export const WPN_FPS = 30;

/** Primary aspect: overlays for the landscape podcast edit. */
export const WPN_W = 1920;
export const WPN_H = 1080;

/** Same components, portrait cut, for the shorts pulled off the episode. */
export const WPN_PORTRAIT_W = 1080;
export const WPN_PORTRAIT_H = 1920;

export { SCENE_OUT };

/** Frames between a graphic's last landing element and its exit fade. */
export const SETTLE_PAD = 8;

export type GraphicId =
  | "agenda"
  | "packs"
  | "draft"
  | "templating"
  | "lineup-2027"
  | "set5"
  | "set6"
  | "set7"
  | "sets89"
  | "proving-grounds"
  | "secret-garden"
  | "t1-bundle"
  | "gift-of-the-rift"
  | "eu-regional"
  | "rc-rewards"
  | "prize-pool"
  | "showdowns"
  | "op-2027"
  | "platform"
  | "creators"
  | "quotes"
  | "roadmap";

export type Section = "open" | "sets" | "products" | "play" | "wrap";

export interface GraphicSpec {
  id: GraphicId;
  section: Section;
  /** Shown in Remotion Studio and used for output filenames. */
  label: string;
  seconds: number;
  /** Override the settled-frame formula when a graphic's best still is earlier. */
  stillFrame?: number;
}

/** The running order. One independent composition per entry. */
export const GRAPHICS: GraphicSpec[] = [
  { id: "agenda", section: "open", label: "Tons of news", seconds: 12 },

  { id: "packs", section: "sets", label: "Pack contents change", seconds: 13 },
  { id: "draft", section: "sets", label: "Draft is the focus", seconds: 12 },
  { id: "templating", section: "sets", label: "Card templating changes", seconds: 13 },
  { id: "lineup-2027", section: "sets", label: "The 2027 lineup", seconds: 11 },
  { id: "set5", section: "sets", label: "Set 5: Radiance", seconds: 12 },
  { id: "set6", section: "sets", label: "Set 6: Legacy", seconds: 13 },
  { id: "set7", section: "sets", label: "Set 7: The Reckoning", seconds: 12 },
  { id: "sets89", section: "sets", label: "Sets 8 and 9", seconds: 11 },
  { id: "proving-grounds", section: "sets", label: "Proving Grounds 2nd Ed", seconds: 11 },

  { id: "secret-garden", section: "products", label: "Secret Garden", seconds: 12 },
  { id: "t1-bundle", section: "products", label: "T1 Worlds bundle", seconds: 12 },
  { id: "gift-of-the-rift", section: "products", label: "Gift of the Rift", seconds: 11 },

  { id: "eu-regional", section: "play", label: "EU Regional", seconds: 13 },
  { id: "rc-rewards", section: "play", label: "What you take home", seconds: 12 },
  { id: "prize-pool", section: "play", label: "Prize pool", seconds: 12 },
  { id: "showdowns", section: "play", label: "Showdown calendar", seconds: 14 },
  { id: "op-2027", section: "play", label: "OP rebuild for 2027", seconds: 14 },
  { id: "platform", section: "play", label: "Platform move and byes", seconds: 11 },

  { id: "creators", section: "wrap", label: "Creators in 2027", seconds: 13 },
  { id: "quotes", section: "wrap", label: "State of the Game", seconds: 14 },
  { id: "roadmap", section: "wrap", label: "The whole roadmap", seconds: 14 },
];

export function frames(spec: GraphicSpec, fps = WPN_FPS): number {
  return Math.round(spec.seconds * fps);
}

/** The frame a still export samples: past every rise-in, before the exit fade. */
export function settledFrame(spec: GraphicSpec, fps = WPN_FPS): number {
  return spec.stillFrame ?? frames(spec, fps) - SCENE_OUT - SETTLE_PAD;
}

export function graphicById(id: GraphicId): GraphicSpec {
  const spec = GRAPHICS.find((g) => g.id === id);
  if (!spec) throw new Error(`unknown Winning Point news graphic: ${id}`);
  return spec;
}

/** Running order grouped for the render log and the episode rundown. */
export function bySection(): { section: Section; graphics: GraphicSpec[] }[] {
  const order: Section[] = ["open", "sets", "products", "play", "wrap"];
  return order.map((section) => ({
    section,
    graphics: GRAPHICS.filter((g) => g.section === section),
  }));
}
