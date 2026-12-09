#!/usr/bin/env bash
# testar.sh — roda no computador do Claude (claude.ai) e diz, passo a passo, o que funciona antes de tentar um filme.
# Cada passo imprime ✓ ou ✗ com o motivo; um ✗ não para os outros, pra o relatório sair inteiro.
cd "$(dirname "$0")/.."
ok()  { printf '✓ %-34s %s\n' "$1" "$2"; }
nao() { printf '✗ %-34s %s\n' "$1" "$2"; }
passo() {  # passo "<nome>" <segundos> <comando...>
  local nome="$1" lim="$2"; shift 2
  local t0=$SECONDS
  if timeout "$lim" "$@" >/tmp/motion-teste.log 2>&1; then ok "$nome" "$((SECONDS - t0)) s"
  else nao "$nome" "$((SECONDS - t0)) s — $(tail -3 /tmp/motion-teste.log | tr '\n' ' ' | cut -c1-220)"; return 1; fi
}

echo "== máquina"
ok "processadores" "$(nproc)"
ok "memória" "$(free -h 2>/dev/null | awk '/Mem:/{print $2}')"
for p in node npm ffmpeg python3; do
  if command -v "$p" >/dev/null; then ok "$p" "$("$p" --version 2>&1 | head -1 | cut -c1-60)"; else nao "$p" "não instalado"; fi
done

echo "== instalação"
passo "pacotes do Node (npm ci)" 300 npm ci --no-audit --no-fund
rm -f .motion-chrome
if ! passo "navegador de render (Chromium)" 400 npx playwright install chromium; then
  # plano B: download bloqueado (claude.ai) → Chromium que vem dentro de um pacote npm; o render lê .motion-chrome
  passo "Chromium pelo npm (plano B)" 400 bash -c 'npm i --no-save --no-audit --no-fund @sparticuz/chromium && node claude-ai/chromium.mjs > .motion-chrome && test -x "$(cat .motion-chrome)"' \
    && ok "  usando" "$(cat .motion-chrome)"
fi
passo "Python (numpy, librosa)" 400 bash -c 'python3 -m venv .venv && .venv/bin/pip install -q numpy librosa soundfile matplotlib'

echo "== render"
rm -rf films/_teste && mkdir -p films && cp -r templates/film films/_teste
passo "quadros parados" 300 node tools/render.mjs films/_teste --stills scenes --workers 2
passo "som sintetizado" 300 bash tools/sound.sh films/_teste
passo "vídeo de 12 s (rascunho)" 600 node tools/render.mjs films/_teste --draft --workers 2
ls films/_teste/out/*.mp4 films/_teste/out/review/*.png 2>/dev/null | sed 's/^/  arquivo: /'
