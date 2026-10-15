// ffprobe-static ships no types; it exports the vendored binary's path.
declare module "ffprobe-static" {
  const ffprobe: { path: string };
  export default ffprobe;
}
