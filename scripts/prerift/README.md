# Blevins' Radiance Pre-Rift guide: filler cut + 1080p rebuild (2026-10-15)

Source: `G:\Shared drives\TES-CONTENT\Footage and Video Catchall\2026\2026-10 Blevins Prerift\Blevins Radiance Prerift video.mov`
(640x360 60 fps OBS, two identical audio tracks). Deliverables went to `Edit/` beside it.

Order the scripts ran in, all on a work folder holding `src.mov`, `audio16k.wav` (mono 16 kHz) and `audio48k.wav` (24-bit stereo):

1. `transcribe_verbatim.py` (tes-media-library venv, large-v3-turbo on the GPU): word timestamps with the ums kept
   (a disfluent prompt + "Um, uh" hotwords, re-sent every window).
2. `align_words.py` (py -3.14, torchaudio MMS_FA on CPU): every word force-aligned. Windows are cut at real
   silences, never at whisper's segment edges, or neighbouring speech squeezes the edge words.
3. `build_cuts.py`: the cut list. um/uh, comma-wrapped "you know", filler "I mean", plus the hand-picked
   restarts in MANUAL. Cut edges come from the waveform's voiced islands; the aligner is trusted only for
   real words (it places um/uh worst of all). Dead air is cut only where the waveform is silent.
4. `render_cut.py`: the 360p first-pass cut (frame-accurate, audio cut on the same frames, -14 LUFS).
5. `verify_cut.py`: transcribes every removed piece (should be fillers only) and re-transcribes the cut
   to diff against the words meant to stay. `leftover_fillers.py` maps ums still heard back to the source.
6. `build_timeline.py` -> `src/remotion/prerift/timeline.generated.ts` (slides, cards, highlight cues).
7. `npx tsx scripts/prerift/render.ts <assets folder>` renders PreRiftGuide in per-process chunks.
8. `build_transcript.py`: Transcript.txt, Captions.srt, verbatim source transcript, chapters.json.

Traps hit: whisper large-v3-turbo loops a phrase it heard once (zero-length timestamps on the copy), so a
"repeat" in the transcript is not proof of a restart; check the waveform. Remotion bundling flipdeck's
whole public/ copies 12 GB to %TEMP% per run (35 leftovers filled C:), hence the slim assets folder.
Paths inside the scripts are this run's; edit them for the next video.
