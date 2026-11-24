// Standalone Remotion entry for the Gen.G Showdown VOD thumbnails, kept apart
// from src/remotion/Root.tsx so it can be rendered without touching the shared root:
//   npx remotion still src/remotion/vodthumb/entry.tsx GenGThumb out.png --props=props.json
// Pass props as a file path: inline JSON breaks on an apostrophe in a name (Kai'Sa).
import React from "react";
import { registerRoot, Still } from "remotion";
import { GENG_THUMB_SAMPLE, GenGThumb, THUMB_H, THUMB_W } from "./GenGThumb";

const Root: React.FC = () => (
  <Still id="GenGThumb" component={GenGThumb} width={THUMB_W} height={THUMB_H} defaultProps={GENG_THUMB_SAMPLE} />
);

registerRoot(Root);
