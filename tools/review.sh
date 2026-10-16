#!/usr/bin/env bash
# review.sh — material pra autocrítica de um vídeo já renderizado. O Claude abre essas imagens e se dá nota.
#
#   tools/review.sh films/x [9x16] [--at 4.2]
#
# out/review/contact_<fmt>.png  2 quadros por segundo, com o tempo em cada um
# out/review/phone_<fmt>.png    1 quadro por segundo no tamanho real de um celular (360 px de largura)
# out/review/strip_<fmt>.png    (com --at) 12 quadros seguidos a partir de t: pega pulos, sobreposição, texto piscando
# out/review/loop_<fmt>.mp4     o vídeo 2x seguido, pra ver a emenda do loop
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILM="$(realpath "${1:?uso: tools/review.sh films/<nome> [fmt] [--at t]}")"
FMT="${2:-}"; [[ "$FMT" == --* ]] && FMT=""
AT=""; args=("$@"); for i in "${!args[@]}"; do [[ "${args[$i]}" == "--at" ]] && AT="${args[$((i+1))]}"; done
PY="$ROOT/.venv/bin/python"
cd "$FILM"
[ -z "$FMT" ] && FMT="$(python3 -c "import json;print(json.load(open('out/meta.json'))['formats'][0])")"
V=""; for c in "out/final_$FMT.mp4" "out/$FMT/silent.mp4" "out/draft_$FMT.mp4" "out/$FMT/draft.mp4"; do [ -f "$c" ] && { V="$c"; break; }; done
[ -z "$V" ] && { echo "nenhum vídeo renderizado em $FMT"; exit 1; }
R=out/review; mkdir -p "$R"
echo "▸ revisando $V"

sheet() { # $1=fps $2=largura do quadro $3=nome $4=largura da folha [$5 -ss $6 -frames]
  local d="$R/.frames_$3"; rm -rf "$d"; mkdir -p "$d"
  if [ -n "${5:-}" ]; then ffmpeg -loglevel error -ss "$5" -i "$V" -vf "scale=$2:-2" -frames:v "$6" "$d/f%04d.png"
  else ffmpeg -loglevel error -i "$V" -vf "fps=$1,scale=$2:-2" "$d/f%04d.png"; fi
  local i=0; : > "$d/list.tsv"
  for f in "$d"/f*.png; do
    if [ -n "${5:-}" ]; then t=$(python3 -c "print(f'{$5 + $i/60:.3f}s')"); else t=$(python3 -c "print(f'{$i/$1:.1f}s')"); fi
    printf '%s\t%s\n' "$f" "$t" >> "$d/list.tsv"; i=$((i+1))
  done
  "$PY" -I "$ROOT/tools/sheet.py" "$d/list.tsv" "$R/$3.png" --width "$4" ${7:+--cols $7}
  rm -rf "$d"; echo "  ✓ $R/$3.png"
}
sheet 2 480 "contact_$FMT" 2400
sheet 1 360 "phone_$FMT" 1880 "" "" 5
[ -n "$AT" ] && sheet 0 400 "strip_$FMT" 2400 "$AT" 12 6
ffmpeg -loglevel error -y -stream_loop 1 -i "$V" -c copy "$R/loop_$FMT.mp4" && echo "  ✓ $R/loop_$FMT.mp4"
