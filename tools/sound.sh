#!/usr/bin/env bash
# sound.sh — monta todo o som de um filme.
#
#   tools/sound.sh films/x
#
# 1. se existir audio/track.(wav|mp3|m4a): mede batidas → audio/beats.json
# 2. se existir sound.mjs no filme: sintetiza música/efeitos → audio/music.wav, audio/sfx.wav, audio/cues.json
# 3. mixa música + efeitos + narração (audio/voice.wav) → audio/mix.wav em -14 LUFS
# 4. desenha out/review/sync.png (onda + batidas + cortes) pra conferir a sincronia
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FILM="$(realpath "${1:?uso: tools/sound.sh films/<nome>}")"
PY="$ROOT/.venv/bin/python"
cd "$FILM"
mkdir -p audio out

# meta (duração, cenas, bpm) direto do filme
node "$ROOT/tools/render.mjs" "$FILM" --meta >/dev/null

track="$(ls audio/track.wav audio/track.mp3 audio/track.m4a 2>/dev/null | head -1 || true)"
if [ -n "$track" ]; then
  "$PY" -I "$ROOT/tools/beats.py" "$track" > audio/beats.json
  echo "  ✓ audio/beats.json ($(python3 -c "import json;d=json.load(open('audio/beats.json'));print(d['bpm'],'bpm,',len(d['beats']),'batidas')"))"
fi

if [ -f sound.mjs ]; then node sound.mjs; fi

"$PY" -I "$ROOT/tools/mix.py" "$FILM"
"$PY" -I "$ROOT/tools/sync.py" "$FILM"
