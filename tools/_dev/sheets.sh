#!/usr/bin/env bash
# sheets.sh <dir de stills> <saida-prefixo> <cols> <rows> [largura do quadro]
# monta folhas legíveis (cols×rows) a partir de out/review/stills_<fmt>/t*.png, com o tempo escrito
set -e
D="$1"; OUT="$2"; C="$3"; R="$4"; W="${5:-360}"
TMP=$(mktemp -d); i=0
for f in $(ls "$D"/t*.png | sort); do
  t=$(basename "$f" .png | sed 's/^t0*//'); [ "${t:0:1}" = "." ] && t="0$t"
  ffmpeg -v error -y -i "$f" -vf "scale=$W:-2,drawtext=text='$t':x=6:y=6:fontsize=$((W/14)):fontcolor=red:box=1:boxcolor=white@0.85" "$TMP/$(printf %04d $i).png"; i=$((i+1))
done
n=$((C*R)); k=0
for ((s=0; s<i; s+=n)); do
  ffmpeg -v error -y -start_number $s -i "$TMP/%04d.png" -vf "tile=${C}x${R}:padding=4:color=black" -frames:v 1 "${OUT}_$k.png"; k=$((k+1))
done
rm -rf "$TMP"; echo "$k folhas"
