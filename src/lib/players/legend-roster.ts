// The legends that get a Best Of race card, with where their art's head sits.
//
// `focal` is the head anchor from the Registry art pipeline
// (riftregistry/Legend Art/_pipeline/focal_points.json): cx/cy as fractions of
// the image, head as the head's height as a fraction of the image height. The
// builder turns that into a placement that puts the head where a player's
// headshot has it on the player cards. `headTarget` and `anchor` override the
// defaults when a pose needs it.

export interface LegendCardConfig {
  slug: string;
  /** Full legend name as the Registry spells it. */
  legend: string;
  hero: {
    /** File under public/legends/. */
    file: string;
    focal: { cx: number; cy: number; head: number };
    /** Head height on the card, px. Default 210. */
    headTarget?: number;
    /** Where the head's centre lands on the card. Default (330, 260). */
    anchor?: { x: number; y: number };
  };
}

export const LEGEND_CARDS: LegendCardConfig[] = [
  {
    slug: "master-yi-wuju-bladesman",
    legend: "Master Yi, Wuju Bladesman",
    // Anchor pushed right of the default 330 (Sam: "helmet centred more").
    hero: { file: "MasterYi.png", focal: { cx: 0.47, cy: 0.44, head: 0.075 }, anchor: { x: 600, y: 260 } },
  },
  {
    slug: "kennen-heart-of-the-tempest",
    legend: "Kennen, Heart of the Tempest",
    // Default anchor (330) clipped the hood at the left edge; pushed right as for Master Yi.
    hero: { file: "Kennen.png", focal: { cx: 0.8, cy: 0.2, head: 0.2 }, anchor: { x: 600, y: 260 } },
  },
  {
    slug: "irelia-blade-dancer",
    legend: "Irelia, Blade Dancer",
    // No entry in focal_points.json for this file; head read off the art (2498x3712):
    // face centre at (0.475, 0.17), head about 11% of the height. Blades fan out either
    // side, so the anchor sits right of the default to keep the left blades on the card.
    hero: { file: "Irelia_Base_Riftbound_Final.png", focal: { cx: 0.475, cy: 0.17, head: 0.11 }, anchor: { x: 520, y: 260 } },
  },
  {
    slug: "azir-emperor-of-the-sands",
    legend: "Azir, Emperor of the Sands",
    // Focal from focal_points.json (Azir_Base_Riftbound_Final). The staff fills the left
    // third of the art, so the default anchor would crop it; pushed right as for Master Yi.
    hero: { file: "Azir_Base_Riftbound_Final.png", focal: { cx: 0.53, cy: 0.3, head: 0.115 }, anchor: { x: 600, y: 280 } },
  },
];
