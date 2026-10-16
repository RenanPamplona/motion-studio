#!/usr/bin/env bash
# setup.sh — instala o Motion Studio nesta máquina (Linux ou macOS; no Windows, use o WSL).
#
#   ./setup.sh          # estúdio + skill /motion no Claude Code + render de teste
#   ./setup.sh --voz    # idem + narração em português (Kokoro; baixa ~1 GB a mais)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
VOZ=0; [ "${1:-}" = "--voz" ] && VOZ=1
ok() { printf '  \033[32m✓\033[0m %s\n' "$1"; }
die() { printf '\n  \033[31m✗ %s\033[0m\n\n' "$1"; exit 1; }
OS="$(uname -s)"
hint() { if [ "$OS" = Darwin ]; then echo "brew install $1"; else echo "sudo apt install $2"; fi; }

echo "▸ conferindo programas"
command -v node >/dev/null || die "falta o Node.js 20+ → $(hint node nodejs) (ou https://nodejs.org)"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 20 ] || die "Node $NODE_MAJOR é velho demais; precisa do 20 ou mais novo (https://nodejs.org)"
ok "node $(node -v)"
command -v ffmpeg >/dev/null || die "falta o ffmpeg → $(hint ffmpeg ffmpeg)"
ok "ffmpeg"
command -v python3 >/dev/null || die "falta o Python 3.10+ → $(hint python python3)"
PYV="$(python3 -c 'import sys;print(f"{sys.version_info[0]}.{sys.version_info[1]}")')"
python3 -c 'import sys;assert (3,10)<=sys.version_info[:2]<=(3,13)' 2>/dev/null \
  || die "Python $PYV: use 3.10 a 3.13 (o librosa ainda não roda no 3.14) → $(hint python@3.12 python3.12)"
python3 -m venv --help >/dev/null 2>&1 || die "falta o venv do Python → sudo apt install python3-venv"
ok "python $PYV"

echo "▸ pacotes do Node e navegador de render"
npm ci --silent --no-audit --no-fund
npx playwright install chromium >/dev/null
ok "playwright + chromium"

echo "▸ ambiente Python (análise de áudio, folhas de quadros)"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q numpy librosa soundfile matplotlib
ok "numpy, librosa, soundfile, matplotlib"

if [ "$VOZ" = 1 ]; then
  echo "▸ narração (Kokoro, PT-BR) — demora um pouco"
  if [ "$OS" = Linux ]; then .venv/bin/pip install -q --index-url https://download.pytorch.org/whl/cpu torch
  else .venv/bin/pip install -q torch; fi
  .venv/bin/pip install -q kokoro "misaki[en]" faster-whisper "av==18.1.0"
  ok "kokoro + faster-whisper (os modelos baixam sozinhos no primeiro uso)"
fi

echo "▸ skill /motion no Claude Code"
# grava num temporário e só troca no fim: se algo falhar, a skill instalada continua inteira
SKILL_SRC="$ROOT/skill/motion/SKILL.md"; SKILL_DST="$HOME/.claude/skills/motion/SKILL.md"
[ -s "$SKILL_SRC" ] || die "não achei $SKILL_SRC"
mkdir -p "$(dirname "$SKILL_DST")"
sed "s#~/motion-studio#$ROOT#g" "$SKILL_SRC" > "$SKILL_DST.tmp" && [ -s "$SKILL_DST.tmp" ] \
  && mv "$SKILL_DST.tmp" "$SKILL_DST" || die "falhou ao instalar a skill"
ok "~/.claude/skills/motion/SKILL.md (aponta pra $ROOT)"

echo "▸ teste: renderizando quadros do filme-modelo"
rm -rf films/_teste && cp -r templates/film films/_teste
if ! node tools/render.mjs films/_teste --stills scenes 2>/tmp/motion-setup-err.log | tail -1; then
  cat /tmp/motion-setup-err.log
  [ "$OS" = Linux ] && echo "  dica: faltam bibliotecas do sistema pro Chromium → sudo npx playwright install-deps chromium"
  die "o render de teste falhou"
fi
bash tools/sound.sh films/_teste >/dev/null && ok "som do teste (films/_teste/audio/mix.wav)"
ok "folha de quadros em films/_teste/out/review/stills_9x16.png"

cat <<EOF

  Pronto! Abra o Claude Code em qualquer pasta e peça, por exemplo:
     /motion vídeo de 20 s pro Instagram apresentando <produto>, <url>
  Ver o filme-modelo no navegador:  node tools/preview.mjs films/_teste
  Guia: README.md · regras: CLAUDE.md · o que funciona: docs/conhecimento.md
EOF
