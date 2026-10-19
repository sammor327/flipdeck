#!/usr/bin/env bash
# Hears the first and last 2.5 s of every segment of each short (program audio) so a clipped or
# leaked word at a cut shows up before rendering. Run after --cuts-only.
#   bash scripts/wp/bounds-check.sh "<batch>" <id>...
B="$1"; shift; FF=node_modules/ffmpeg-static/ffmpeg.exe
for id in "$@"; do
  P=$(node -e "console.log(JSON.parse(require(\"fs\").readFileSync(process.argv[1],\"utf8\")).programVideo)" "$B/props/$id.json")
  node -e 'const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));c.segments.forEach((s,i)=>console.log(i,s.startSec,s.endSec))' "$B/props/$id.json" | while read i a b; do
    $FF -nostdin -v error -y -ss $a -t 2.5 -i "$P" -vn -ac 1 -ar 16000 -c:a pcm_s16le .whisper/bc.wav
    h=$(./.whisper/main.exe -m .whisper/ggml-small.en.bin -f .whisper/bc.wav -t 8 -nt 2>/dev/null | tr -s '\n ' ' ')
    s=$(node -e "console.log(Math.max(0,$b-2.5))")
    $FF -nostdin -v error -y -ss $s -to $b -i "$P" -vn -ac 1 -ar 16000 -c:a pcm_s16le .whisper/bc.wav
    t=$(./.whisper/main.exe -m .whisper/ggml-small.en.bin -f .whisper/bc.wav -t 8 -nt 2>/dev/null | tr -s '\n ' ' ')
    echo "$id #$i [$a]>${h} ...${t}<[$b]"
  done
done; rm -f .whisper/bc.wav
