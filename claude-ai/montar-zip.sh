#!/usr/bin/env bash
# montar-zip.sh — empacota o estúdio como skill do claude.ai: motion.zip com motion/SKILL.md na raiz da pasta.
# Vai só o que está no git (sem node_modules, .venv, films), mais o teste do ambiente.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
T="$(mktemp -d)"; mkdir "$T/motion"
git ls-files | grep -v '^skill/' | tar -cf - -T - | tar -xf - -C "$T/motion"
mkdir -p "$T/motion/claude-ai" && cp claude-ai/testar.sh claude-ai/chromium.mjs "$T/motion/claude-ai/"
cp claude-ai/SKILL.md "$T/motion/SKILL.md"
rm -f claude-ai/motion.zip && (cd "$T" && zip -qr "$ROOT/claude-ai/motion.zip" motion)
rm -rf "$T"
echo "✓ claude-ai/motion.zip ($(du -h claude-ai/motion.zip | cut -f1))"
