#!/usr/bin/env node
// render.mjs — transforma films/<nome>/index.html em MP4, quadro a quadro, via window.seek(t).
//
//   node tools/render.mjs films/meu-filme                 # formato padrão, 60fps, 4 subquadros (motion blur)
//   node tools/render.mjs films/meu-filme --fmt all       # todos os formatos do filme
//   node tools/render.mjs films/meu-filme --draft         # rascunho rápido: 30fps, sem blur, meia resolução
//   node tools/render.mjs films/meu-filme --from 4 --to 7 # re-renderiza só esses segundos e remonta o filme
//   node tools/render.mjs films/meu-filme --stills scenes # um quadro por cena → out/review/stills_<fmt>.png
//        --stills beats | every:0.5 | 1.2,3.4,5
//   node tools/render.mjs films/meu-filme --mux          # só troca o som: reaproveita a imagem já renderizada
//   --tag x (com --stills): grava stills_<fmt>_x.png, pra rodar vários ao mesmo tempo
//   outras: --fps N --sub N --shutter 0.5 --workers N --crf 14
//
// O filme é cortado em pedaços de 1 s (out/<fmt>/chunks-*/NNNN.mp4). Uma faixa --from/--to só refaz
// os pedaços que tocam nela. Se audio/mix.wav existir, sai também out/final_<fmt>.mp4 com som.

import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { join, resolve, relative, extname, dirname } from 'node:path';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (k) => argv.includes('--' + k);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const filmArg = argv.find((a) => !a.startsWith('--') && !argv[argv.indexOf(a) - 1]?.startsWith('--'));
if (!filmArg) { console.error('uso: node tools/render.mjs films/<nome> [--fmt 9x16|all] [--draft] [--from s --to s] [--stills scenes]'); process.exit(1); }
const FILM = resolve(existsSync(filmArg) ? filmArg : join(ROOT, 'films', filmArg));
if (!existsSync(join(FILM, 'index.html'))) { console.error('não achei', join(FILM, 'index.html')); process.exit(1); }
if (relative(ROOT, FILM).startsWith('..')) { console.error('o filme precisa estar dentro de', ROOT); process.exit(1); }

import { serve } from './server.mjs';

const sh = (cmd, args) => { const r = spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] }); if (r.status) throw new Error(`${cmd} falhou:\n${r.stderr}`); return r.stdout.toString(); };
const fmtTime = (s) => (s < 60 ? `${s.toFixed(0)}s` : `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`);

// ---------------------------------------------------------------- main
const srv = await serve(ROOT);
const BASE = `http://127.0.0.1:${srv.address().port}/${relative(ROOT, FILM).split('\\').join('/')}/index.html`;
// outro Chromium: MOTION_CHROME ou o arquivo .motion-chrome na raiz (ex.: o do pacote @sparticuz/chromium,
// onde o download do Playwright é bloqueado, como no claude.ai). Arquivo porque lá cada comando é um shell novo.
const CHROME = process.env.MOTION_CHROME || (existsSync(join(ROOT, '.motion-chrome')) ? readFileSync(join(ROOT, '.motion-chrome'), 'utf8').trim() : '');
const LAUNCH = { args: ['--disable-gpu-vsync', '--force-color-profile=srgb', '--font-render-hinting=none', ...(CHROME ? ['--no-sandbox'] : [])], ...(CHROME && { executablePath: CHROME }) };
const browser = await chromium.launch(LAUNCH);

async function openPage(fmt, W, H, scale = 1, own = false) {
  // own = navegador próprio: cada worker com seu processo de GPU (senão eles disputam um só)
  const b = own ? await chromium.launch(LAUNCH) : browser;
  const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
  if (own) page.on('close', () => b.close().catch(() => {}));
  page.on('pageerror', (e) => console.error('  [erro no filme]', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.error('  [console]', m.text()); });
  await page.goto(`${BASE}?render=1&fmt=${fmt}`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 30000 });
  await page.evaluate(() => window.__ready);
  const cdp = await page.context().newCDPSession(page);
  return { page, cdp };
}
async function shot({ cdp }, format = 'png') {
  const r = await cdp.send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? 92 : undefined, optimizeForSpeed: true, captureBeyondViewport: false });
  return Buffer.from(r.data, 'base64');
}

// metadados do filme (formato padrão)
const probe = await openPage(opt('fmt', 'x') !== 'all' && opt('fmt') ? opt('fmt') : '', 400, 400);
const META = await probe.page.evaluate(() => window.__film);
await probe.page.close();
const fmts = opt('fmt') === 'all' ? META.formats : [opt('fmt') || META.formats[0]];
mkdirSync(join(FILM, 'out'), { recursive: true });
writeFileSync(join(FILM, 'out', 'meta.json'), JSON.stringify(META, null, 1));
if (flag('meta')) { console.log(`  ✓ out/meta.json (${META.dur}s, ${META.scenes.length} cenas)`); await browser.close(); srv.close(); process.exit(0); }

const DRAFT = flag('draft');
const FPS = Number(opt('fps', DRAFT ? 30 : META.fps || 60));
const SUB = Number(opt('sub', DRAFT ? 1 : 4));
const SHUTTER = Number(opt('shutter', 0.5));
const SCALE = DRAFT ? 0.5 : Number(opt('scale', 1));
const CRF = opt('crf', DRAFT ? '23' : '14');
const WORKERS = Number(opt('workers', Math.max(2, Math.min(8, Math.floor(cpus().length / 2)))));
const sizes = { '9x16': [1080, 1920], '4x5': [1080, 1350], '1x1': [1080, 1080], '16x9': [1920, 1080] };

try {
  for (const fmt of fmts) {
    const [W, H] = sizes[fmt] || [META.W, META.H];
    if (opt('stills')) await stills(fmt, W, H);
    else await video(fmt, W, H);
  }
} finally {
  await browser.close(); srv.close();
}

// ---------------------------------------------------------------- vídeo em pedaços
async function video(fmt, W, H) {
  const totalFrames = Math.round(META.dur * FPS);
  const CH = Math.round(FPS / 2); // meio segundo por pedaço
  const nChunks = Math.ceil(totalFrames / CH);
  const profile = `${FPS}fps-${SUB}sub-${SCALE}x`;
  const dir = join(FILM, 'out', fmt, `chunks-${profile}`);
  mkdirSync(dir, { recursive: true });
  const stamp = join(dir, 'film.json');
  // se a duração mudou, os pedaços antigos não servem
  const sig = JSON.stringify({ dur: META.dur, W, H, SHUTTER, CRF });
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') !== sig) for (const f of readdirSync(dir)) rmSync(join(dir, f));
  writeFileSync(stamp, sig);

  const from = Number(opt('from', 0)), to = Number(opt('to', META.dur));
  const partial = argv.includes('--from') || argv.includes('--to');
  const todo = [];
  for (let c = 0; c < nChunks; c++) {
    const a = (c * CH) / FPS, b = Math.min(totalFrames, (c + 1) * CH) / FPS;
    const exists = existsSync(join(dir, `${String(c).padStart(4, '0')}.mp4`));
    if (flag('mux') ? !exists : partial ? b > from && a < to : true) todo.push(c); // --mux: só o que falta
    else if (!exists) todo.push(c); // pedaço que nunca foi feito
  }
  const oW = Math.round((W * SCALE) / 2) * 2, oH = Math.round((H * SCALE) / 2) * 2;
  console.log(`▸ ${fmt} ${oW}×${oH} · ${FPS}fps · ${SUB} subquadros · ${todo.length}/${nChunks} pedaços · ${WORKERS} workers`);

  const t0 = Date.now();
  let done = 0;
  const queue = [...todo];
  const imgFmt = DRAFT ? 'jpeg' : 'png';
  const worker = async () => {
    const pg = await openPage(fmt, W, H, 1, true);
    while (queue.length) {
      const c = queue.shift();
      const f0 = c * CH, f1 = Math.min(totalFrames, f0 + CH);
      const out = join(dir, `${String(c).padStart(4, '0')}.mp4`);
      const vf = [];
      if (SCALE !== 1) vf.push(`scale=${oW}:${oH}:flags=lanczos`);
      const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', imgFmt === 'png' ? 'png' : 'mjpeg', '-framerate', String(FPS), '-i', '-'];
      if (vf.length) args.push('-vf', vf.join(','));
      args.push('-r', String(FPS), '-c:v', 'libx264', '-preset', DRAFT ? 'veryfast' : 'medium', '-crf', CRF, '-pix_fmt', 'yuv420p',
        '-g', String(FPS), '-movflags', '+faststart', out);
      const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = new Promise((ok, ko) => ff.on('close', (code) => (code ? ko(new Error('ffmpeg ' + code)) : ok())));
      for (let f = f0; f < f1; f++) {
        // subquadros espalhados em SHUTTER do intervalo (0.5 = obturador de 180°), média feita no navegador
        const ts = Array.from({ length: SUB }, (_, s) => (f + (SUB > 1 ? (SHUTTER * s) / SUB : 0)) / FPS);
        await pg.page.evaluate((tt) => window.seekBlur(tt), ts);
        const img = await shot(pg, imgFmt);
        if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r));
      }
      ff.stdin.end();
      await closed;
      done++;
      const el = (Date.now() - t0) / 1000, eta = (el / done) * (todo.length - done);
      process.stdout.write(`\r  ${done}/${todo.length} pedaços · ${fmtTime(el)} · faltam ~${fmtTime(eta)}   `);
    }
    await pg.page.close();
  };
  await Promise.all(Array.from({ length: Math.min(WORKERS, todo.length || 1) }, worker));
  if (todo.length) process.stdout.write('\n');

  // junta os pedaços
  const list = join(dir, 'list.txt');
  writeFileSync(list, Array.from({ length: nChunks }, (_, c) => `file '${String(c).padStart(4, '0')}.mp4'`).join('\n'));
  const name = DRAFT ? 'draft' : 'silent';
  const silent = join(FILM, 'out', fmt, `${name}.mp4`);
  sh('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', silent]);
  console.log(`  ✓ ${relative(ROOT, silent)}`);

  // com som, se houver mix
  const mix = join(FILM, 'audio', 'mix.wav');
  if (existsSync(mix)) {
    const fin = join(FILM, 'out', DRAFT ? `draft_${fmt}.mp4` : `final_${fmt}.mp4`);
    sh('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-t', String(META.dur), '-movflags', '+faststart', fin]);
    console.log(`  ✓ ${relative(ROOT, fin)} (com som)`);
  } else console.log('  (sem audio/mix.wav — rode tools/sound.sh pra ter o final com som)');
}

// ---------------------------------------------------------------- stills pra autocrítica
async function stills(fmt, W, H) {
  const mode = opt('stills');
  let times = [];
  if (mode === 'scenes') {
    for (const s of META.scenes) { const len = s.to - s.from; times.push(s.from + Math.min(0.35, len * 0.25), s.from + len * 0.7); }
  } else if (mode === 'beats') {
    const bj = join(FILM, 'audio', 'beats.json');
    if (existsSync(bj)) times = JSON.parse(readFileSync(bj, 'utf8')).beats.filter((b) => b < META.dur).map((b) => b + 0.05);
    else { const bpm = META.bpm || 120; for (let b = 0.05; b < META.dur; b += 60 / bpm) times.push(b); }
  } else if (mode.startsWith('every:')) {
    const step = Number(mode.slice(6)); for (let t = 0; t < META.dur; t += step) times.push(t);
  } else times = mode.split(',').map(Number);
  times = times.filter((t) => t >= 0 && t < META.dur);
  const tag = opt('tag', '') ? '_' + opt('tag') : '';   // --tag x: folha própria (vários agentes ao mesmo tempo)
  const dir = join(FILM, 'out', 'review', `stills_${fmt}${tag}`);
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const pg = await openPage(fmt, W, H, 1);
  const files = [];
  for (const t of times) {
    await pg.page.evaluate((tt) => window.seek(tt), t);
    const f = join(dir, `t${t.toFixed(2).padStart(6, '0')}.png`);
    writeFileSync(f, await shot(pg, 'png'));
    const scene = META.scenes.filter((s) => t >= s.from && t < s.to).map((s) => s.name).join('+');
    files.push(`${f}\t${t.toFixed(2)}s ${scene}`);
  }
  await pg.page.close();
  const sheet = join(FILM, 'out', 'review', `stills_${fmt}${tag}.png`);
  writeFileSync(join(dir, 'list.tsv'), files.join('\n'));
  sh(join(ROOT, '.venv/bin/python'), ['-I', join(ROOT, 'tools', 'sheet.py'), join(dir, 'list.tsv'), sheet, '--width', fmt === '16x9' ? '2400' : '2000']);
  console.log(`  ✓ ${times.length} quadros → ${relative(ROOT, sheet)}`);
}
