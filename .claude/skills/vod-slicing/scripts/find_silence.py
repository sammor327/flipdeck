"""Find the quietest moment in a window, to place a cut that does not clip speech.

    python find_silence.py "<vod.mp4>" <fromSec> <toSec> [--win 0.4] [--step 0.1]

Whisper's word timings are the right tool for *finding* a line and the wrong one
for *placing the cut*: they drift by up to a second, and whisper drops
non-speech entirely, so a "gap" between two tokens can be full of laughter, a
high-five, or cards hitting the table. On the reference batch one boundary sat a
full second inside a -29 dB speech burst while the timings showed a 3.8s gap.

The window is decoded ONCE to mono PCM and measured in-process. Do not call
ffmpeg per window with `-ss` before `-i`: that seeks to a keyframe, so several
adjacent requests collapse onto the same audio and the readings are wrong by
tens of dB. That mistake produced -37 dB and -72 dB for the same nominal
timestamp on the reference batch.

Prints RMS per window and names the quietest. If nothing drops far below the
surrounding speech there is no silence to cut on — take the sentence boundary
instead and accept ending on a word.
"""
import argparse
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import ffmpeg, hhmmss  # noqa: E402

SR = 16000


def load(video, start, end):
    """Decode [start, end) to mono float32 in one pass."""
    raw = subprocess.run(
        [ffmpeg(), "-hide_banner", "-loglevel", "error",
         "-ss", f"{start}", "-i", video, "-t", f"{end - start}",
         "-ac", "1", "-ar", str(SR), "-f", "s16le", "-"],
        capture_output=True).stdout
    return np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("start", type=float)
    ap.add_argument("end", type=float)
    ap.add_argument("--win", type=float, default=0.4)
    ap.add_argument("--step", type=float, default=0.1)
    ap.add_argument("--quiet", action="store_true", help="only print the verdict")
    a = ap.parse_args()

    x = load(a.video, a.start, a.end)
    if x.size < a.win * SR:
        sys.exit("decoded window shorter than --win")

    n, hop = int(a.win * SR), int(a.step * SR)
    rows = []
    for i in range(0, x.size - n + 1, hop):
        rms = float(np.sqrt(np.mean(x[i:i + n] ** 2)))
        db = 20 * np.log10(rms) if rms > 0 else -120.0
        rows.append((a.start + i / SR, db))

    quiet = min(rows, key=lambda r: r[1])
    loud = max(db for _, db in rows)

    if not a.quiet:
        for t, db in rows:
            print(f"  {hhmmss(t)}  {t:10.2f}s {db:7.1f} dB "
                  f"{'#' * max(0, int((db + 90) / 3))}")
        print()

    cut = quiet[0] + a.win / 2
    print(f"quietest {quiet[1]:.1f} dB at {quiet[0]:.2f}s -> cut at {cut:.2f}s "
          f"({hhmmss(cut)});  loudest in window {loud:.1f} dB")
    if quiet[1] > loud - 20:
        print("NOTE: no real silence here — they talk straight through.\n"
              "      Cut on the sentence boundary and accept ending on a word.")


if __name__ == "__main__":
    main()
