#!/usr/bin/env bash
# new.sh — cria um filme novo a partir do modelo.   tools/new.sh <nome>
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="${1:?uso: tools/new.sh <nome-do-filme>}"
SLUG="$(node -e 'console.log(process.argv[1].normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""))' "$NAME")"
DEST="$ROOT/films/$SLUG"
[ -e "$DEST" ] && { echo "já existe: $DEST"; exit 1; }
cp -r "$ROOT/templates/film" "$DEST"
NAME="$NAME" node -e 'const f=process.argv[1],fs=require("fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace("<title>filme</title>","<title>"+process.env.NAME+"</title>"))' "$DEST/index.html"
echo "✓ films/$SLUG"
echo "  preview:  node tools/preview.mjs films/$SLUG"
echo "  som:      tools/sound.sh films/$SLUG"
echo "  quadros:  node tools/render.mjs films/$SLUG --stills scenes"
echo "  final:    node tools/render.mjs films/$SLUG --fmt all"
