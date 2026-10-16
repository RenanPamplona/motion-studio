import { chromium } from 'playwright';
// prof.mjs — mede quanto cada quadro leva pra desenhar: node tools/_dev/prof.mjs films/x 9x16 0.5 2 4 …
import { serve } from '../server.mjs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [film, fmt, ...ts] = process.argv.slice(2);
const srv = await serve(ROOT);
const b = await chromium.launch({ args: ['--disable-gpu-vsync', '--force-color-profile=srgb', '--font-render-hinting=none'] });
const [W, H] = fmt === '16x9' ? [1920, 1080] : [1080, 1920];
const p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', (e) => console.log('ERRO', e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/${film.replace(/^\.?\/?/, '')}/index.html?render=1&fmt=${fmt}`);
await p.evaluate(() => window.__ready);
for (const t of ts.map(Number)) {
  const ms = await p.evaluate(async (tt) => { const a = performance.now(); await window.seek(tt); await new Promise((r) => requestAnimationFrame(r)); return performance.now() - a; }, t);
  console.log(`t=${t}\t${ms.toFixed(0)} ms`);
}
await b.close(); srv.close(); process.exit(0);
