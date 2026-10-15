"use client";
// The live preview IS the composition: the Remotion Player mounts the same
// DecklistPlate the server still-renders, so what you see on the page is the
// pixel layout you download — not a lookalike rebuilt in page CSS.
import { Player } from "@remotion/player";
import type { PlateProps } from "@/lib/decks/plate";
import { DecklistPlate, PLATE_H, PLATE_W } from "@/remotion/decks/Plate";

export default function PlatePreview({ plate }: { plate: PlateProps }) {
  return (
    <Player
      component={DecklistPlate}
      inputProps={plate}
      durationInFrames={1}
      fps={30}
      compositionWidth={PLATE_W}
      compositionHeight={PLATE_H}
      style={{ width: "100%", aspectRatio: "16 / 9" }}
      controls={false}
      clickToPlay={false}
    />
  );
}
