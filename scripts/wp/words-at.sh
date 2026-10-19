#!/usr/bin/env bash
# Word-level Whisper for a short window around a raw time, plus a 20 ms energy map
# (# speech, . quiet, _ silence). The long-form transcript's word starts drift up to ~1.3 s in
# fast talk (WP67 bonus); set every short boundary from this, then prove it with bounds-check.sh.
#   bash scripts/wp/words-at.sh <program.mp4> <rawSec> [halfWidth=3]
P="$1"; T="$2"; H="${3:-3}"; FF=node_modules/ffmpeg-static/ffmpeg.exe
S=$(node -e "console.log(Math.max(0,$T-$H).toFixed(2))")
$FF -nostdin -v error -y -ss $S -t $(node -e "console.log(2*$H)") -i "$P" -vn -ac 1 -ar 16000 -c:a pcm_s16le .whisper/wa.wav
./.whisper/main.exe -m .whisper/ggml-small.en.bin -f .whisper/wa.wav -t 8 -ml 1 -sow 2>/dev/null | node -e '
const S=+process.argv[1];let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{const out=[];for(const l of d.split("\n")){const m=/\[(\d+):(\d+):([\d.]+) --> (\d+):(\d+):([\d.]+)\]\s*(.*)/.exec(l);if(!m||!m[7].trim())continue;const a=S+ +m[1]*3600+ +m[2]*60+ +m[3],b=S+ +m[4]*3600+ +m[5]*60+ +m[6];out.push(`${a.toFixed(2)}-${b.toFixed(2)} ${m[7].trim()}`)}console.log(out.join(" | "))})' $S
$FF -nostdin -v error -ss $S -t $(node -e "console.log(2*$H)") -i "$P" -vn -ac 1 -ar 8000 -f s16le - | node -e 'const s=+process.argv[1];const c=[];process.stdin.on("data",d=>c.push(d)).on("end",()=>{const b=Buffer.concat(c);const a=new Int16Array(b.buffer,b.byteOffset,b.length>>1);const hop=160;let o=[];for(let i=0;i+hop<=a.length;i+=hop){let e=0;for(let j=i;j<i+hop;j++)e+=a[j]*a[j];const db=10*Math.log10(e/hop+1);o.push(db<35?"_":db<55?".":"#")}let line="";for(let i=0;i<o.length;i+=50)line+="   "+(s+i*0.02).toFixed(1)+" "+o.slice(i,i+50).join("")+"\n";process.stdout.write(line)})' $S
rm -f .whisper/wa.wav
