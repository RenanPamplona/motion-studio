// film.js — as cenas. Cada cena recebe (g, lt, ctx, t): lt = tempo local da cena, t = tempo absoluto.
// Regras (ver CLAUDE.md): tudo função do tempo, molas em vez de easing, medidas em L.u (1% do lado menor).
import { film, text, chars, rrect, grain } from '/engine/runtime.js';
import { sp, track, trackN, seg, clamp, lerp, swapAlpha, hash, rng, rgb, hexToRgb, ease } from '/engine/motion.js';
import { B, DUR, T, PAL, UI } from './timing.js';

const F = { display: 'Geist', serif: 'Instrument Serif', mono: 'Geist Mono' };
const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, hexToRgb(v)]));

film({
  dur: DUR, bpm: B.bpm, fps: 60, bg: PAL.bg,
  formats: ['9x16', '1x1', '16x9'],
  fonts: ['800 100px Geist', '500 100px Geist', 'italic 400 100px "Instrument Serif"', '500 100px "Geist Mono"'],
  scenes: [
    { name: 'gancho', from: T.hook[0], to: T.hook[1], draw: hook },
    { name: 'ui', from: T.ui[0], to: T.ui[1], draw: ui },
    { name: 'grade', from: T.grid[0], to: T.grid[1], draw: grid },
    { name: 'assinatura', from: T.lockup[0], to: T.lockup[1], draw: lockup },
  ],
  over(g, t, { W, H }) {
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    grain(g, t, W, H, 0.06);
  },
});

// ---------------------------------------------------------------- 1. gancho: tipo cinético nascendo de uma máscara
function hook(g, lt, { L }) {
  const size = L.pick({ portrait: L.u * 21, default: L.u * 17 });
  const font = `800 ${size}px ${F.display}`;
  const cs = chars(g, 'MOTION', font, -size * 0.03);
  const total = cs.at(-1).x + cs.at(-1).w;
  const x0 = L.cx - total / 2, y0 = L.cy + size * 0.3;
  const out = sp(lt - 1.62, 'snappy');                       // sai antes do corte, nunca no corte

  g.save();
  g.beginPath(); g.rect(0, y0 - size * 0.95, L.W, size * 1.15); g.clip();
  g.font = font; g.fillStyle = PAL.ink;
  cs.forEach((c, i) => {
    const p = sp(lt - 0.05 - i * 0.045, 'heavy');
    g.fillText(c.ch, x0 + c.x, y0 + (1 - p) * size * 1.05 - out * size * 1.1);
  });
  g.restore();

  const bw = total * sp(lt - 0.4, 'snappy') * (1 - out);
  g.fillStyle = PAL.accent; g.fillRect(x0, y0 + size * 0.14, bw, size * 0.065);

  const a = clamp((lt - 0.7) / 0.25) * (1 - out);
  text(g, 'feito em código, quadro a quadro', L.cx, y0 + size * 0.62 + (1 - a) * L.u * 2,
    { font: `italic 400 ${size * 0.28}px "${F.serif}"`, color: PAL.muted, align: 'center', alpha: a });
}

// ---------------------------------------------------------------- 2. ui: um elemento só, nunca corta
function ui(g, lt, { L }, t) {
  const u = L.u, cw = L.pick({ portrait: 80, default: 64 }), ch = 50, END = T.ui[1] - T.ui[0] - 0.45;
  const k = [[0, 0], [UI.loader, 1], [UI.check, 2], [UI.card, 3], [END, 4]];
  const at = (vals) => k.map(([tk], i) => [tk, vals[i]]);
  const w = track(lt, at([46, 15, 17, cw, 3]), 'default') * u;
  const h = track(lt, at([13, 15, 17, ch, 3]), 'default') * u;
  const r = track(lt, at([6.5, 7.5, 8.5, 4, 1.5]), 'snappy') * u;
  const col = trackN(lt, at([C.ink, C.soft, C.accent, C.ink, C.accent]), 'snappy');
  const press = Math.exp(-(((lt - UI.click) / 0.07) ** 2)) * 0.07;
  const s = sp(lt, 'snappy') * (1 - press);

  g.save();
  g.translate(L.cx, L.cy); g.scale(s, s);
  g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = u * 6; g.shadowOffsetY = u * 1.5;
  rrect(g, -w / 2, -h / 2, w, h, r); g.fillStyle = rgb(col); g.fill();
  g.shadowColor = 'transparent';

  // conteúdo: entra depois do morph começar, sai antes do próximo
  const aBtn = swapAlpha(lt, -1, UI.loader);
  if (aBtn > 0) text(g, 'Começar', 0, u * 1.6, { font: `500 ${u * 4.6}px ${F.display}`, color: PAL.bg, align: 'center', alpha: aBtn });

  const aSpin = swapAlpha(lt, UI.loader, UI.check);
  if (aSpin > 0) {
    g.save(); g.globalAlpha = aSpin; g.rotate(lt * 7); g.lineCap = 'round';
    g.strokeStyle = PAL.accent; g.lineWidth = u * 1.1;
    g.beginPath(); g.arc(0, 0, u * 3.4, 0, Math.PI * (1.0 + 0.4 * Math.sin(lt * 5))); g.stroke(); g.restore();
  }

  const aChk = swapAlpha(lt, UI.check, UI.card), pc = ease.outCubic(seg(lt, UI.check + 0.1, 0.28));
  if (aChk > 0) {
    g.save(); g.globalAlpha = aChk; g.strokeStyle = PAL.ink; g.lineWidth = u * 1.4; g.lineCap = 'round'; g.lineJoin = 'round';
    const pts = [[-3.2, 0.2], [-0.9, 2.5], [3.6, -2.6]].map(([x, y]) => [x * u, y * u]);
    const L1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), L2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
    g.setLineDash([L1 + L2]); g.lineDashOffset = (1 - pc) * (L1 + L2);
    g.beginPath(); g.moveTo(...pts[0]); g.lineTo(...pts[1]); g.lineTo(...pts[2]); g.stroke(); g.restore();
  }

  const aCard = swapAlpha(lt, UI.card, END + 0.08, 0.15, 0.1);
  if (aCard > 0) {
    g.save(); g.globalAlpha = aCard;
    const x = -w / 2 + u * 5, y = -h / 2 + u * 7;
    text(g, 'RECEITA DO MÊS', x, y, { font: `500 ${u * 2.4}px "${F.mono}"`, color: PAL.muted, track: u * 0.3 });
    const val = 48320 * ease.outExpo(seg(lt, UI.card + 0.15, 1.1));
    text(g, 'R$ ' + Math.round(val).toLocaleString('pt-BR'), x, y + u * 9, { font: `800 ${u * 8.5}px ${F.display}`, color: PAL.bg });
    // gráfico que se desenha
    const r0 = rng(11), n = 14, gx = x, gy = h / 2 - u * 7, gw = w - u * 10, gh = u * 18;
    const ys = Array.from({ length: n }, (_, i) => 0.15 + 0.7 * (i / (n - 1)) * 0.8 + r0() * 0.18);
    const pd = ease.inOutCubic(seg(lt, UI.card + 0.3, 1.2));
    g.beginPath();
    let last = [gx, gy];
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1); if (f > pd) break;
      last = [gx + f * gw, gy - ys[i] * gh]; i ? g.lineTo(...last) : g.moveTo(...last);
    }
    g.strokeStyle = PAL.accent; g.lineWidth = u * 0.8; g.lineJoin = 'round'; g.stroke();
    if (pd > 0.02) { g.fillStyle = PAL.accent; g.beginPath(); g.arc(...last, u * (1.1 + 0.5 * B.pulse(t)), 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  g.restore();

  // cursor: dirige cada mudança
  const cur = trackN(lt, [[0, [36, 55]], [0.05, [9, 3]], [UI.click + 0.25, [24, 22]], [UI.card + 0.6, [cw / 2 - 8, 12]], [END - 0.3, [45, 60]]], 'default');
  const cp = 1 - press * 3;
  g.save(); g.translate(L.cx + cur[0] * u, L.cy + cur[1] * u); g.scale(cp * u * 0.42, cp * u * 0.42);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.2, 13.2); g.lineTo(7.2, 19.8); g.lineTo(9.6, 18.8); g.lineTo(6.7, 12.4); g.lineTo(12, 12.2); g.closePath();
  g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 1.3; g.fill(); g.stroke(); g.restore();
}

// ---------------------------------------------------------------- 3. grade: o ponto explode no ritmo
function grid(g, lt, { L }, t) {
  const cols = L.pick({ portrait: 7, landscape: 13, square: 9 }), rows = L.pick({ portrait: 12, landscape: 7, square: 9 });
  const cell = Math.min(L.W / (cols + 1), L.H / (rows + 1));
  const maxd = Math.hypot(cols / 2, rows / 2), pulse = 1 + 0.12 * B.pulse(t, 10), len = T.grid[1] - T.grid[0];
  g.save(); g.translate(L.cx, L.cy); g.rotate(lerp(-0.08, 0.04, sp(lt, 'silk')));
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * cell, y = (j - (rows - 1) / 2) * cell, d = Math.hypot(x, y) / cell;
    const p = sp(lt - d * 0.035, 'playful'), q = sp(lt - (len - 0.42) - (maxd - d) * 0.012, 'snappy');
    const sz = cell * 0.56 * p * (1 - q) * pulse;
    if (sz <= 0.5) continue;
    g.save(); g.translate(x, y); g.rotate((1 - p) * 1.2);
    g.fillStyle = hash(i, j, 3) < 0.1 ? PAL.accent : PAL.ink;
    rrect(g, -sz / 2, -sz / 2, sz, sz, sz * 0.22); g.fill(); g.restore();
  }
  g.restore();
}

// ---------------------------------------------------------------- 4. assinatura: lockup + chamada
function lockup(g, lt, { L }) {
  const u = L.u;
  // anel do impacto
  const rp = seg(lt, 0, 0.9);
  if (rp < 1) { g.save(); g.globalAlpha = 1 - rp; g.strokeStyle = PAL.accent; g.lineWidth = u * (1.6 - rp); g.beginPath(); g.arc(L.cx, L.cy, u * (4 + 60 * ease.outExpo(rp)), 0, Math.PI * 2); g.stroke(); g.restore(); }

  const size = L.pick({ portrait: u * 15, default: u * 13 });
  const stacked = L.portrait;
  const f1 = `800 ${size}px ${F.display}`, f2 = `italic 400 ${size * 1.05}px "${F.serif}"`;
  g.font = f1; const w1 = g.measureText('motion').width;
  g.font = f2; const w2 = g.measureText('studio').width;
  const gap = size * 0.25;
  const p1 = sp(lt - 0.02, 'heavy'), p2 = sp(lt - 0.16, 'heavy');
  let x1, y1, x2, y2;
  if (stacked) { x1 = L.cx - w1 / 2; y1 = L.cy - size * 0.1; x2 = L.cx - w2 / 2; y2 = L.cy + size * 0.85; }
  else { const tw = w1 + gap + w2; x1 = L.cx - tw / 2; y1 = L.cy + size * 0.32; x2 = x1 + w1 + gap; y2 = y1; }
  const reveal = (x, y, w, p, draw) => { g.save(); g.beginPath(); g.rect(x - size * 0.2, y - size * 0.95, w + size * 0.6, size * 1.25); g.clip(); g.translate(0, (1 - p) * size * 1.1); draw(); g.restore(); };
  reveal(x1, y1, w1, p1, () => text(g, 'motion', x1, y1, { font: f1, color: PAL.ink }));
  reveal(x2, y2, w2, p2, () => text(g, 'studio', x2, y2, { font: f2, color: PAL.ink }));
  const dp = sp(lt - 0.42, 'playful');
  g.fillStyle = PAL.accent; g.beginPath(); g.arc(x2 + w2 + size * 0.16, y2 - size * 0.05, size * 0.09 * dp, 0, Math.PI * 2); g.fill();

  // chamada (CTA) em pílula
  const cp = sp(lt - 0.7, 'default'), cy = (stacked ? y2 + size * 0.95 : y1 + size * 0.85);
  const label = 'seek(t)  →  mp4';
  g.font = `500 ${u * 3.4}px "${F.mono}"`;
  const pw = g.measureText(label).width + u * 8, ph = u * 8.5;
  g.save(); g.globalAlpha = clamp(cp * 1.4); g.translate(L.cx, cy + (1 - cp) * u * 4);
  rrect(g, -pw / 2, -ph / 2, pw, ph, ph / 2); g.strokeStyle = PAL.muted; g.lineWidth = u * 0.25; g.stroke();
  text(g, label, 0, u * 1.2, { font: `500 ${u * 3.4}px "${F.mono}"`, color: PAL.ink, align: 'center' });
  g.restore();
}
