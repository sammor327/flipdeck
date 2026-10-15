// Remotion CLI config (studio / manual renders). The daily poster renders
// programmatically via src/lib/social/video.ts and passes options directly.
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("src/remotion/index.ts");
Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
