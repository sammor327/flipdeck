// One-time setup: download whisper.cpp + the base.en model into .whisper/
// (gitignored). Used by transcribe.ts to caption the Vendetta shorts.
import path from "path";
import { installWhisperCpp, downloadWhisperModel } from "@remotion/install-whisper-cpp";

const WHISPER_DIR = path.join(process.cwd(), ".whisper");
// Override with WHISPER_MODEL=small.en etc. small.en has noticeably better
// word-level timing (DTW) than base.en — worth it for beat-synced captions.
const MODEL = (process.env.WHISPER_MODEL ?? "base.en") as "base.en" | "small.en" | "medium.en";

async function main() {
  await installWhisperCpp({ to: WHISPER_DIR, version: "1.5.5", printOutput: true });
  await downloadWhisperModel({ model: MODEL, folder: WHISPER_DIR, printOutput: true });
  console.log(`whisper ready at ${WHISPER_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
