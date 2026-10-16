#!/usr/bin/env node
// preview.mjs — abre o filme no navegador como player (com barra de tempo e som).
//
//   node tools/preview.mjs films/x          → http://127.0.0.1:5577/films/x/
//   node tools/preview.mjs                  → lista todos os filmes
// Espaço = play/pause · ←/→ = 1 quadro (shift: 1 s) · [ ] = cenas · F = formato · M = som.
// Edite film.js e recarregue a página (F5): não tem cache.

import { spawn } from 'node:child_process';
import { readdirSync, existsSync } from 'node:fs';
import { join, resolve, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 5577);
const arg = process.argv[2];
let srv;
try { srv = await serve(ROOT, PORT); }
catch { console.log(`porta ${PORT} ocupada — o preview provavelmente já está rodando.`); }
const base = `http://127.0.0.1:${PORT}`;
if (arg) {
  const film = resolve(existsSync(arg) ? arg : join(ROOT, 'films', arg));
  const url = `${base}/${relative(ROOT, film)}/`;
  console.log('▸', url);
  const opener = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  if (!process.env.NO_OPEN) spawn(opener[0], opener[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
} else {
  for (const f of readdirSync(join(ROOT, 'films'))) if (existsSync(join(ROOT, 'films', f, 'index.html'))) console.log(`▸ ${base}/films/${f}/`);
}
if (srv) console.log('(Ctrl+C pra parar o servidor)');
