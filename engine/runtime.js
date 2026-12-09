// runtime.js — o contrato de render de todo filme.
//
//   import { film } from '/engine/runtime.js';
//   film({ dur: 15, formats: ['9x16','16x9'], fonts: ['700 10px Geist'], scenes: [...] });
//
// - window.seek(t) desenha o quadro exato do tempo t (o render chama isso quadro a quadro).
// - No navegador normal vira um player: espaço = play/pause, ←/→ = 1 quadro (shift = 1 s),
//   [ e ] = cena anterior/próxima, F = alterna formato, M = som. ?t=3.2 congela num tempo, ?fmt=1x1 troca formato.
// - Cenas podem se sobrepor (transições): todas as ativas são desenhadas, na ordem da lista.

import { Layout } from './motion.js';

export const FORMATS = { '9x16': [1080, 1920], '4x5': [1080, 1350], '1x1': [1080, 1080], '16x9': [1920, 1080] };

const q = new URLSearchParams(location.search);
const RENDER = navigator.webdriver || q.has('render');

export function film(def) {
  const formats = def.formats || ['9x16'];
  const fmt = q.get('fmt') && FORMATS[q.get('fmt')] ? q.get('fmt') : formats[0];
  const [W, H] = def.size || FORMATS[fmt];
  const L = Layout(W, H);
  const fps = def.fps || 60;
  const dur = def.dur;
  const scenes = (def.scenes || []).map((s, i) => ({ name: s.name || `cena ${i + 1}`, ...s }));

  // ---- palco: canvas + camada DOM do mesmo tamanho (pra SVG/HTML, se o filme quiser)
  document.body.style.cssText = `margin:0;background:${RENDER ? def.bg || '#000' : '#0b0b0c'};overflow:hidden`;
  const wrap = document.createElement('div');
  wrap.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0;overflow:hidden;background:${def.bg || '#000'}`;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H; canvas.id = 'c';
  canvas.style.cssText = 'position:absolute;inset:0;display:block';
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  wrap.append(canvas, stage);
  document.body.append(wrap);
  const g = canvas.getContext('2d');

  const ctx = { g, L, W, H, fmt, fps, dur, canvas, stage, img: {}, data: {}, scenes, film: def };

  // ---- pré-carregamento: fontes, imagens, json. seek espera tudo.
  const loads = [];
  for (const f of def.fonts || []) loads.push(document.fonts.load(f));
  for (const [k, src] of Object.entries(def.images || {})) {
    const im = new Image(); im.src = src; ctx.img[k] = im;
    loads.push(im.decode().catch(() => console.warn('imagem não carregou:', src)));
  }
  for (const [k, src] of Object.entries(def.json || {})) {
    loads.push(fetch(src).then((r) => (r.ok ? r.json() : null)).then((j) => (ctx.data[k] = j)).catch(() => (ctx.data[k] = null)));
  }
  const ready = Promise.all(loads).then(() => document.fonts.ready).then(() => def.setup?.(ctx));

  function draw(t) {
    ctx.t = t;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none';
    g.fillStyle = def.bg || '#000'; g.fillRect(0, 0, W, H);
    def.under?.(g, t, ctx);
    for (const s of scenes) {
      if (t >= s.from && t < s.to) {
        g.save();
        s.draw(g, t - s.from, ctx, t);
        g.restore();
      }
    }
    def.over?.(g, t, ctx); // grão, vinheta, legenda fixa...
  }

  window.seek = async (t) => { await ready; await def.prefetch?.([t], ctx); draw(Math.min(t, dur - 1e-6)); return true; };
  // motion blur: desenha vários subquadros e deixa no canvas a média deles (um print só por quadro)
  let acc = null;
  window.seekBlur = async (ts) => {
    await ready;
    await def.prefetch?.(ts, ctx);   // filme com quadros sob demanda (ex.: clipes em JPG) carrega o que este quadro usa
    if (ts.length === 1) { draw(Math.min(ts[0], dur - 1e-6)); return true; }
    if (!acc) { acc = document.createElement('canvas'); acc.width = W; acc.height = H; }
    const a = acc.getContext('2d');
    ts.forEach((tt, i) => { draw(Math.min(tt, dur - 1e-6)); a.globalAlpha = 1 / (i + 1); a.drawImage(canvas, 0, 0); });
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.filter = 'none';
    g.drawImage(acc, 0, 0); g.globalCompositeOperation = 'source-over';
    return true;
  };
  window.__film = {
    dur, fps, fmt, W, H, formats, bg: def.bg || '#000', bpm: def.bpm || null,
    scenes: scenes.map(({ name, from, to }) => ({ name, from, to })),
    cues: def.cues || [],
  };
  window.__ready = ready.then(() => true);

  if (RENDER) return ctx;
  preview(ctx, draw, ready, wrap);
  return ctx;
}

// ---------------------------------------------------------------- player de preview
function preview(ctx, draw, ready, wrap) {
  const { W, H, dur, fps, scenes, film: def } = ctx;
  const BAR = 64;
  const fit = () => {
    const s = Math.min((innerWidth - 24) / W, (innerHeight - BAR - 24) / H);
    wrap.style.transform = `translate(${(innerWidth - W * s) / 2}px, 12px) scale(${s})`;
  };
  addEventListener('resize', fit); fit();

  const ui = document.createElement('div');
  ui.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${BAR}px;display:flex;align-items:center;gap:12px;padding:0 16px;
    font:13px/1 'Geist Mono',ui-monospace,monospace;color:#ddd;background:#141416;border-top:1px solid #2a2a2e;box-sizing:border-box`;
  ui.innerHTML = `<button id="pp" style="all:unset;cursor:pointer;width:28px;text-align:center;font-size:18px">▶</button>
    <span id="tc" style="min-width:150px"></span>
    <div id="track" style="position:relative;flex:1;height:28px;cursor:pointer">
      <div style="position:absolute;left:0;right:0;top:13px;height:2px;background:#333"></div>
      <div id="marks"></div>
      <div id="head" style="position:absolute;top:4px;width:2px;height:20px;background:#ff6a3d"></div>
    </div>
    <span id="sc" style="min-width:140px;color:#999;text-align:right"></span>
    <select id="fm" style="background:#222;color:#ddd;border:1px solid #333;font:inherit"></select>
    <button id="mu" style="all:unset;cursor:pointer;width:24px">🔈</button>`;
  document.body.append(ui);
  const $ = (id) => ui.querySelector('#' + id);
  for (const s of scenes) {
    const m = document.createElement('div');
    m.title = s.name;
    m.style.cssText = `position:absolute;top:8px;height:12px;left:${(s.from / dur) * 100}%;width:${((s.to - s.from) / dur) * 100}%;
      border-left:1px solid #666;background:rgba(255,255,255,.05);font-size:9px;color:#777;overflow:hidden;white-space:nowrap;padding-left:3px;box-sizing:border-box`;
    m.textContent = s.name;
    $('marks').append(m);
  }
  for (const f of window.__film.formats) $('fm').append(new Option(f, f, false, f === ctx.fmt));
  $('fm').onchange = () => { const u = new URL(location); u.searchParams.set('fmt', $('fm').value); location = u; };

  // som: tenta o mix final, depois a música
  let audio = null, muted = false;
  const tryAudio = async (srcs) => {
    for (const s of srcs) { try { const r = await fetch(s, { method: 'HEAD' }); if (r.ok) { audio = new Audio(s); audio.preload = 'auto'; return; } } catch {} }
  };
  tryAudio(def.audio ? [def.audio] : ['audio/mix.wav', 'audio/music.wav', 'audio/track.wav']);

  let t = Number(q.get('t') || 0), playing = false, t0 = 0, c0 = 0;
  const setT = (v) => { t = Math.max(0, Math.min(dur - 1e-6, v)); if (audio) audio.currentTime = t; c0 = performance.now(); t0 = t; };
  const play = (on) => {
    playing = on; $('pp').textContent = on ? '❚❚' : '▶';
    c0 = performance.now(); t0 = t;
    if (audio && !muted) on ? audio.play().catch(() => {}) : audio.pause();
  };
  $('pp').onclick = () => play(!playing);
  $('mu').onclick = () => { muted = !muted; $('mu').textContent = muted ? '🔇' : '🔈'; if (audio) muted ? audio.pause() : playing && audio.play(); };
  const scrub = (e) => { const r = $('track').getBoundingClientRect(); setT(((e.clientX - r.left) / r.width) * dur); };
  $('track').onpointerdown = (e) => { scrub(e); const mv = (ev) => scrub(ev); addEventListener('pointermove', mv); addEventListener('pointerup', () => removeEventListener('pointermove', mv), { once: true }); };
  addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); play(!playing); }
    if (e.code === 'ArrowRight') setT(t + (e.shiftKey ? 1 : 1 / fps));
    if (e.code === 'ArrowLeft') setT(t - (e.shiftKey ? 1 : 1 / fps));
    if (e.code === 'Home') setT(0);
    if (e.key === ']') { const n = scenes.find((s) => s.from > t + 1e-3); if (n) setT(n.from); }
    if (e.key === '[') { const p = [...scenes].reverse().find((s) => s.from < t - 0.05); setT(p ? p.from : 0); }
    if (e.key === 'f' || e.key === 'F') { const fs = window.__film.formats; $('fm').value = fs[(fs.indexOf(ctx.fmt) + 1) % fs.length]; $('fm').onchange(); }
    if (e.key === 'm' || e.key === 'M') $('mu').onclick();
  });

  ready.then(() => {
    const loop = () => {
      try {
        if (playing) {
          let nt = audio && !muted && !audio.paused ? audio.currentTime : t0 + (performance.now() - c0) / 1000;
          if (nt >= dur) { nt = 0; setT(0); if (audio && !muted) audio.play().catch(() => {}); }
          t = nt;
        }
        def.prefetch?.([t, t + 0.25], ctx);   // no player não espera: desenha o que já chegou
        draw(t);
        $('head').style.left = (t / dur) * 100 + '%';
        const f = Math.floor(t * fps);
        $('tc').textContent = `${t.toFixed(2)}s / ${dur}s  #${f}`;
        const cur = scenes.filter((s) => t >= s.from && t < s.to).map((s) => s.name).join(' + ');
        $('sc').textContent = cur;
      } catch (err) { console.error(err); }
      requestAnimationFrame(loop);
    };
    loop();
  });
}

// ---------------------------------------------------------------- utilitários de desenho
// Texto com tracking (espaçamento) e alinhamento, retorna a largura.
export function text(g, str, x, y, { font, color = '#fff', align = 'left', base = 'alphabetic', track = 0, alpha = 1 } = {}) {
  g.save();
  if (font) g.font = font;
  g.fillStyle = color; g.textBaseline = base; g.globalAlpha *= alpha;
  let total;
  if (!track) { g.textAlign = align; g.fillText(str, x, y); total = g.measureText(str).width; }
  else {
    g.textAlign = 'left';
    const ws = [...str].map((c) => g.measureText(c).width);
    total = ws.reduce((a, b) => a + b, 0) + track * (ws.length - 1);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    [...str].forEach((c, i) => { g.fillText(c, cx, y); cx += ws[i] + track; });
  }
  g.restore();
  return total;
}

// Mede caracteres pra animar letra por letra: devolve [{ch, x, w}] com x relativo ao início.
export function chars(g, str, font, track = 0) {
  g.font = font;
  let x = 0;
  return [...str].map((ch) => { const w = g.measureText(ch).width; const o = { ch, x, w }; x += w + track; return o; });
}

// Retângulo arredondado (path). Use g.fill() / g.stroke() depois.
export function rrect(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h);
}

// Desenha imagem no modo "cover" dentro de um retângulo (como background-size: cover)
export function cover(g, im, x, y, w, h, ax = 0.5, ay = 0.5) {
  if (!im || !im.naturalWidth) return;
  const s = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / s, sh = h / s;
  g.drawImage(im, (im.naturalWidth - sw) * ax, (im.naturalHeight - sh) * ay, sw, sh, x, y, w, h);
}

// Grão de filme determinístico (por quadro), sobre o quadro inteiro. amount ~0.04–0.08
export function grain(g, t, W, H, amount = 0.05, fps = 24) {
  const f = Math.floor(t * fps);
  if (!grain.cache) grain.cache = {};
  const key = f % 12;
  let c = grain.cache[key];
  if (!c) {
    c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const x = c.getContext('2d'), d = x.createImageData(256, 256);
    let s = 1234 + key * 7919;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 1664525 + 1013904223) >>> 0; const v = s >>> 24; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); grain.cache[key] = c;
  }
  g.save(); g.globalAlpha = amount; g.globalCompositeOperation = 'overlay';
  g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
}
