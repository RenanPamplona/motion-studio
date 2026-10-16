#!/usr/bin/env bash
# voice.sh — narração PT-BR local (Kokoro). Repassa os argumentos pro tools/voice.py.
#   tools/voice.sh films/x --voice pf_dora|pm_alex|pm_santa [--speed 0.95]
# Usa o Python do estúdio (.venv), com o Kokoro instalado por ./setup.sh --voz.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
for PY in "$ROOT/.venv/bin/python"; do
  if [ -x "$PY" ] && "$PY" -c "import kokoro" 2>/dev/null; then
    exec "$PY" -I "$ROOT/tools/voice.py" "$@" 2> >(grep -v -i -E "warn|super\(\)\.__init__|WeightNorm" >&2)
  fi
done
echo "Kokoro não instalado. Rode: ./setup.sh --voz" >&2; exit 1
