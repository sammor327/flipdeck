// Daily movers MP4 on demand: same board + renderer as the scheduled social
// post (src/lib/social/{board,video}.ts), rendered through the shared Chrome
// queue and delivered to the store instead of Twitter.

import path from "path";
import { assertGameSlug, buildHydratedBoard } from "@/lib/social/board";
import { renderMoversVideo } from "@/lib/social/video";
import { enqueueRender } from "@/lib/remotion-render";
import { MoversVideoPayloadSchema } from "../types";
import type { Pipeline } from "./index";
import { saveFileOutput } from "./util";

export const run: Pipeline = async (job, ctx) => {
  const { gameSlug } = MoversVideoPayloadSchema.parse(job.payload);
  const slug = assertGameSlug(gameSlug);
  const now = new Date();

  await ctx.progress("gathering movers and card art");
  const { board, metaEvents } = await buildHydratedBoard(slug);

  await ctx.progress("rendering the 20s vertical video (Remotion — takes a few minutes)");
  const outPath = path.join(ctx.scratch, "movers.mp4");
  await enqueueRender(() => renderMoversVideo(board, { gameSlug: slug, now, outPath, metaEvents }));

  const stamp = now.toISOString().slice(0, 10);
  await ctx.progress("uploading result");
  await saveFileOutput(job.id, outPath, `${slug}-movers-${stamp}.mp4`, "Daily movers video (MP4)", "video/mp4");
};
