"use client";
// The live page's Player: plays the plate's build-in once and then holds the
// settled plate. The parent remounts it (React key) on every live push,
// which is what restarts the animation per deck swap.
//
// Playback is a TIME-BASED SEEK CLOCK, not Player autoplay: Remotion drives
// playback with requestAnimationFrame, and embedded/occluded browser surfaces
// (a backgrounded tab, some capture setups) starve rAF entirely — observed
// frozen at frame 0. A setInterval clock computing the frame from elapsed
// time advances wherever timers fire, lands the right frame even when ticks
// are throttled, and needs no user-gesture autoplay exemption.
//
// The clock runs as long as THIS deck's build-in (a long list starts the
// runes late), and once it lands the plate re-renders with `animate` off, so
// the held image is exactly the settled still rather than a spring that
// never quite reaches 1.
import { Player, type PlayerRef } from "@remotion/player";
import { useEffect, useMemo, useRef, useState } from "react";
import { PLATE_FPS, plateIntroFrames, type PlateProps } from "@/lib/decks/plate";
import { DecklistPlate, PLATE_H, PLATE_W } from "@/remotion/decks/Plate";

export default function AnimatedPlate({ plate }: { plate: PlateProps }) {
  const ref = useRef<PlayerRef>(null);
  const [settled, setSettled] = useState(false);
  const durationInFrames = plateIntroFrames(plate.main.length, plate.runes.length);
  const lastFrame = durationInFrames - 1;

  useEffect(() => {
    const t0 = performance.now();
    const tick = () => {
      const frame = Math.min(lastFrame, Math.round(((performance.now() - t0) / 1000) * PLATE_FPS));
      ref.current?.seekTo(frame);
      if (frame >= lastFrame) {
        clearInterval(timer);
        setSettled(true);
      }
    };
    const timer = setInterval(tick, 1000 / PLATE_FPS);
    tick();
    return () => clearInterval(timer);
  }, [lastFrame]);

  const inputProps = useMemo(() => ({ ...plate, animate: !settled }), [plate, settled]);

  return (
    <Player
      ref={ref}
      component={DecklistPlate}
      inputProps={inputProps}
      durationInFrames={durationInFrames}
      fps={PLATE_FPS}
      compositionWidth={PLATE_W}
      compositionHeight={PLATE_H}
      style={{ width: "100%", height: "100%" }}
      loop={false}
      controls={false}
      clickToPlay={false}
    />
  );
}
