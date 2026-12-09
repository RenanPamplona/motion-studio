#!/usr/bin/env bash
# montar-plugin.sh — o mesmo estúdio do motion.zip, no formato de plugin (Plugins → Adicionar → Fazer upload de plugin):
# motion-studio/.claude-plugin/plugin.json + motion-studio/skills/motion/ (SKILL.md e o estúdio inteiro).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
T="$(mktemp -d)"; P="$T/motion-studio"; S="$P/skills/motion"; mkdir -p "$P/.claude-plugin" "$S"
git ls-files | grep -v '^skill/' | tar -cf - -T - | tar -xf - -C "$S"
mkdir -p "$S/claude-ai" && cp claude-ai/testar.sh claude-ai/chromium.mjs "$S/claude-ai/" && cp claude-ai/SKILL.md "$S/SKILL.md"
cat > "$P/.claude-plugin/plugin.json" <<'J'
{
  "name": "motion-studio",
  "version": "1.0.0",
  "description": "Vídeos animados de produto escritos em código e entregues em MP4 (16:9 e 9:16), com trilha, efeitos e legenda.",
  "author": { "name": "Base de Clientes" },
  "license": "MIT"
}
J
rm -f claude-ai/motion-studio-plugin.zip && (cd "$T" && zip -qr "$ROOT/claude-ai/motion-studio-plugin.zip" motion-studio)
rm -rf "$T"
echo "✓ claude-ai/motion-studio-plugin.zip ($(du -h claude-ai/motion-studio-plugin.zip | cut -f1))"
