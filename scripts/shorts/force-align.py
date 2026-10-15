"""Word captions that sit on the voice: whisper for the words, MMS for the times.

    py -3.14 scripts/shorts/force-align.py <video> <startSec> <endSec> <out.captions.json>

whisper.cpp's token timestamps drift by up to half a second (a word can start in
the silence before it), and small.en quietly drops fillers, so "um" can't be
cut if it was never transcribed. This re-transcribes the window with a prompt
that keeps disfluencies, then force-aligns every word against the audio with
torchaudio's MMS_FA aligner (wav2vec2 CTC), which places word onsets to ~20 ms.

Output matches transcribe.ts: {videoPath, offsetSec, captions:[{text, startMs,
endMs, timestampMs, confidence}]}, one token per word with a leading space, ms
relative to offsetSec.
"""
import json, os, re, subprocess, sys, tempfile

import torch
import torchaudio

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FFMPEG = os.path.join(REPO, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')
WHISPER = os.path.join(REPO, '.whisper', 'main.exe')
MODEL = os.path.join(REPO, '.whisper', 'ggml-small.en.bin')
PAD = float(os.environ.get("ALIGN_PAD", "0.5"))
# Priming whisper with disfluent text makes it transcribe the ums it would drop.
PROMPT = "Um, so, uh, I think, um, like, this card is, uh, you know, pretty good. Hmm."

ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split()


def spell(n):
    n = int(n)
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10 - 2] + ('' if n % 10 == 0 else ' ' + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + spell(n % 100))
    return ' '.join(ONES[int(d)] for d in str(n))


def aligner_words(word):
    """Characters the MMS dictionary knows (a-z and '), digits spelled out."""
    w = word.lower().replace('’', "'")
    w = re.sub(r'\d+', lambda m: ' ' + spell(m.group()) + ' ', w)
    return [p for p in (re.sub(r"[^a-z']", '', x) for x in w.split()) if p]


def main():
    video, start, end, out = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4]
    a = max(0.0, start - PAD)
    tmp = tempfile.mkdtemp(dir=os.path.join(REPO, '.whisper'))
    wav = os.path.join(tmp, 'w.wav')
    subprocess.run([FFMPEG, '-hide_banner', '-loglevel', 'error', '-y', '-ss', str(a), '-to', str(end + PAD),
                    '-i', video, '-ac', '1', '-ar', '16000', wav], check=True)
    subprocess.run([WHISPER, '-m', MODEL, '-t', '12', '-ojf', '-of', os.path.join(tmp, 'w'), '-f', wav,
                    '--prompt', PROMPT], check=True, capture_output=True)
    j = json.load(open(os.path.join(tmp, 'w.json'), encoding='utf-8', errors='replace'))
    words = []
    for seg in j['transcription']:
        for t in seg['tokens']:
            text = t['text']
            if text.startswith('[_') or text.startswith('[BLANK') or '<|' in text:
                continue
            if words and not text.startswith(' '):
                words[-1] += text  # BPE continuation or punctuation
            else:
                words.append(text)
    words = [w for w in words if w.strip()]

    # torchaudio.load needs torchcodec now; a 16 kHz mono PCM wav reads fine with the stdlib
    import wave as wavemod
    with wavemod.open(wav, 'rb') as wf:
        sr = wf.getframerate()
        pcm = wf.readframes(wf.getnframes())
    wave = (torch.frombuffer(bytearray(pcm), dtype=torch.int16).float() / 32768.0).unsqueeze(0)
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False)
    tokenizer, align = bundle.get_tokenizer(), bundle.get_aligner()
    with torch.inference_mode():
        emission, _ = model(wave)
    pieces, owner = [], []
    for i, w in enumerate(words):
        for p in aligner_words(w):
            pieces.append(p)
            owner.append(i)
    spans = align(emission[0], tokenizer(pieces))
    ratio = wave.size(1) / emission.size(1) / sr
    times = {}
    for k, sp in enumerate(spans):
        s, e = sp[0].start * ratio, sp[-1].end * ratio
        i = owner[k]
        if i in times:
            times[i] = (times[i][0], e)
        else:
            times[i] = (s, e)
    # words with nothing alignable (pure punctuation) borrow the previous end
    caps, prev = [], 0.0
    for i, w in enumerate(words):
        s, e = times.get(i, (prev, prev))
        prev = e
        caps.append({'text': w if w.startswith(' ') else ' ' + w, 'startMs': round(s * 1000),
                     'endMs': round(e * 1000), 'timestampMs': round((s + e) * 500), 'confidence': 1})
    json.dump({'videoPath': video, 'offsetSec': a, 'aligned': 'mms_fa', 'captions': caps},
              open(out, 'w', encoding='utf-8'), indent=1)
    print(f'{len(caps)} words aligned -> {out}')


if __name__ == '__main__':
    main()
