#!/usr/bin/env bash
# player.sh — página pra ele assistir no navegador/TV: out/index.html (tela cheia, botões 16:9 / 9:16, ▶ Assistir)
# + servidor com Range em 0.0.0.0. Roda em primeiro plano: o agente chama em segundo plano.
#   tools/player.sh films/x "Título da página" [porta]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILM="$1"; TITLE="${2:-$(basename "$FILM")}"; PORT="${3:-}"
OUT="$ROOT/$FILM/out"
[ -f "$OUT/final_16x9.mp4" ] || [ -f "$OUT/final_9x16.mp4" ] || { echo "sem final_*.mp4 em $OUT (renderize com --fmt all antes)" >&2; exit 1; }
sed "s#__TITLE__#${TITLE//#/\\#}#" "$ROOT/templates/player.html" > "$OUT/index.html"
if [ -z "$PORT" ]; then for p in $(seq 8780 8799); do ss -ltn "sport = :$p" | grep -q LISTEN || { PORT=$p; break; }; done; fi
IP=$(hostname -I | awk '{print $1}')
echo "▶ http://127.0.0.1:$PORT/   (TV/celular na mesma rede: http://$IP:$PORT/)"
exec python3 -I "$ROOT/tools/rangeserve.py" "$OUT" "$PORT"
