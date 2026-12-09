// film.js — demo-farol, "Um número só". Um elemento que nunca corta:
// número gigante → cartão → 4 cartões → painel → gráfico (30 dias → 12 meses) → pergunta → março acende
// → o painel vira celular com o aviso → o ícone do aviso vira a marca → assinatura do estúdio.
// Tudo é função de t (absoluto). Medidas em L.u. Produto e dados fictícios (Farol não existe).
import { film, text, rrect, grain } from '/engine/runtime.js';
import { sp, track, trackN, seg, clamp, lerp, swapAlpha, rgb, hexToRgb, mixColor, ease, indicator } from '/engine/motion.js';
import { B, DUR, PAL, K, PHASES, CARDS, REVENUE, DAYS30, MONTHS, MAR, QUESTION } from './timing.js';

const SG = '"Schibsted Grotesk"', IN = 'Inter', MONO = '"JetBrains Mono"';
const fd = (w, px) => `${w} ${px}px ${SG}`;
const fu = (w, px) => `${w} ${px}px ${IN}`;
const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, hexToRgb(v)]));
const MC = document.createElement('canvas').getContext('2d');
const mw = (s, font) => { MC.font = font; return MC.measureText(s).width; };
// fonte que cabe: reduz o tamanho até o texto caber em maxW
const fit = (s, w, px, maxW, fam = SG) => { const f = (p) => `${w} ${p}px ${fam}`; const k = Math.min(1, maxW / mw(s, f(px))); return px * k; };
const pressAt = (t, ts) => ts.reduce((m, tc) => Math.max(m, Math.exp(-(((t - tc) / 0.07) ** 2))), 0);
const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));

film({
  dur: DUR, bpm: B.bpm, fps: 60, bg: PAL.cobalt,
  formats: ['16x9', '9x16', '1x1'],
  fonts: [fd(800, 100), fd(700, 100), fd(600, 100), fu(400, 100), fu(500, 100), fu(600, 100), fu(700, 100), `500 100px ${MONO}`],
  json: { words: 'audio/words.json' },
  scenes: PHASES.map(([name, from, to]) => ({ name, from, to, draw: (g, lt, ctx, t) => main(g, t, ctx) })),
  over(g, t, ctx) { captions(g, t, ctx); grain(g, t, ctx.W, ctx.H, 0.022); },
});

// ================================================================ layout (por formato, em pixels do quadro)
let LY = null;
function layout(L) {
  if (LY && LY.W === L.W && LY.H === L.H) return LY;
  const P = L.portrait, S = L.square;
  const u = L.u * (P ? 1.3 : 1);                       // unidade da UI: maior no vertical (assiste no celular)
  const win = P ? { x: L.W * 0.05, y: L.H * 0.05, w: L.W * 0.9, h: L.H * 0.685 }
    : S ? { x: L.W * 0.05, y: L.H * 0.05, w: L.W * 0.9, h: L.H * 0.78 }
      : { x: L.W * 0.075, y: L.H * 0.065, w: L.W * 0.85, h: L.H * 0.79 };
  const pad = u * (P ? 3 : 2.8), side = !P && !S;
  const sw = side ? u * 21 : 0;
  const cx0 = win.x + sw + pad, cw = win.x + win.w - pad - cx0;
  const gap = u * (P ? 1.8 : 2);
  let ask, cards, title, head = null, cardH;
  if (side) {
    title = { x: cx0, y: win.y + pad + u * 4, size: u * 3.2 };
    ask = { w: cw * 0.46, h: u * 5.4 }; ask.x = cx0 + cw - ask.w; ask.y = win.y + pad;
    cardH = u * 15;
    const y = ask.y + ask.h + u * 2.6, w = (cw - 3 * gap) / 4;
    cards = [0, 1, 2, 3].map((i) => ({ x: cx0 + i * (w + gap), y, w, h: cardH }));
  } else {
    head = { y: win.y + pad, h: u * 4.6 };
    title = { x: cx0, y: head.y + head.h + u * (S ? 4.6 : 5.6), size: u * (S ? 3.4 : 3.8) };
    ask = { x: cx0, y: title.y + u * 2.2, w: cw, h: u * 6 };
    cardH = u * (S ? 11.5 : 11.8);
    const y0 = ask.y + ask.h + u * 2.4, w = (cw - gap) / 2;
    cards = [0, 1, 2, 3].map((i) => ({ x: cx0 + (i % 2) * (w + gap), y: y0 + Math.floor(i / 2) * (cardH + gap), w, h: cardH }));
  }
  const cb = cards[3].y + cards[3].h;
  const chart = { x: cx0, y: cb + gap, w: cw, h: win.y + win.h - pad - cb - gap };
  // cartões centralizados no campo de cor (antes do painel existir): o bloco todo vai pro centro
  const bx0 = cards[0].x, bx1 = cards[3].x + cards[3].w, by0 = cards[0].y, by1 = cb;
  const off = { x: L.cx - (bx0 + bx1) / 2, y: L.cy - (by0 + by1) / 2 };
  // cartão herói: o número grande dentro, no centro
  const heroH = L.u * (P ? 26 : 30), heroFs = heroH * 0.3;
  const heroW = Math.max(mw(CARDS[0].value, fd(800, heroFs)) + heroH * 0.5, heroH * 2.1);
  const hero = { x: L.cx - heroW / 2, y: L.cy - heroH / 2, w: heroW, h: heroH };
  // celular
  const ph = P ? L.H * 0.6 : L.H * 0.8, pw = ph * 0.482;          // iPhone 15 Pro: 70,6 × 146,6 mm
  const phone = { x: L.cx - pw / 2, y: L.cy - ph / 2 - (P ? L.H * 0.04 : 0), w: pw, h: ph };
  // contorno do número gigante do gancho (mesmas contas do heroCard)
  const big = fit(CARDS[0].value, 800, L.pick({ portrait: L.u * 16, default: L.u * 23 }), L.W * 0.84);
  const wBig = mw(CARDS[0].value, fd(800, big)), bp = big * 0.28;
  const bigBox = { x: L.cx - wBig / 2 - bp, y: L.cy + big * 0.34 - big * 1.3, w: wBig + bp * 2, h: big * 1.62 };
  LY = { W: L.W, H: L.H, u: L.u, uu: u, win, bigBox, pad, sw, side, cx0, cw, gap, ask, cards, title, head, chart, off, hero, phone };
  return LY;
}

// ================================================================ quadro
function main(g, t, ctx) {
  const { L } = ctx, u = L.u, Y = layout(L), uu = Y.uu;

  // campo de cor: cobalto → creme (círculo que abre do painel) → cobalto (círculo que abre do celular)
  const diag = Math.hypot(L.W, L.H);
  g.fillStyle = PAL.cobalt; g.fillRect(0, 0, L.W, L.H);
  const w1 = sp(t - K.win, 'default'), w2 = sp(t - K.phone - 0.05, 'default');
  if (w1 > 0 && w2 < 1) { g.fillStyle = PAL.cream; g.beginPath(); g.arc(L.cx, L.cy, diag * 0.6 * w1, 0, Math.PI * 2); g.fill(); }
  if (w2 > 0) { g.fillStyle = PAL.cobalt; g.beginPath(); g.arc(L.cx, L.cy, diag * 0.6 * w2, 0, Math.PI * 2); g.fill(); }

  // câmera [zoom, ponto que vai pro centro]: perto do seletor no clique, da barra na pergunta, do gráfico na resposta
  const [z, px, py] = camera(t, Y, L);
  g.save();
  g.translate(L.cx, L.cy); g.scale(z, z); g.translate(-px, -py);

  if (t < K.logo + 0.45) {
    const out = sp(t - K.logo, 'snappy');                     // o celular sai opaco quando o ícone vira marca
    g.save();
    if (out > 0) { g.globalAlpha = clamp(1 - out * 1.6); const s = 1 - out * 0.12; g.translate(L.cx, L.cy); g.scale(s, s); g.translate(-L.cx, -L.cy); }
    if (t >= K.win) windowAndPhone(g, t, Y, uu);
    cardsLayer(g, t, Y, uu, L);
    cursorLayer(g, t, Y, uu);
    g.restore();
  }
  g.restore();

  if (t >= K.logo) brand(g, t, Y, u, L);
}

function camera(t, Y, L) {
  const P = L.portrait, uu = Y.uu, A = Y.ask, c = Y.chart, tg = chartTarget(Y, uu);
  const home = [1, L.cx, L.cy];
  // no vertical a câmera só respira (a UI já é grande) e nunca corta o topo do painel
  const onChart = P ? [1.06, L.cx, L.cy + L.u * 2] : [1.16, c.x + c.w * 0.55, c.y + c.h * 0.42];
  const onAsk = P ? [1.08, L.cx, A.y + L.H * 0.3] : [1.6, A.x + A.w * 0.42, A.y + A.h * 5];
  const onAns = [P ? 1.18 : 1.3, P ? c.x + c.w / 2 : tg.x, tg.y];
  // o aviso chega e a câmera chega junto (no 16:9 o aviso em tamanho real é pequeno pra ler)
  const N = notifIconPos(Y);
  const onNotif = P ? [1.14, L.cx, lerp(L.cy, N.ry, 0.5)] : [1.65, N.rx, N.ry - L.u * 1.5];
  return trackN(t, [[0, home], [K.curIn - 0.4, onChart], [K.askClick - 0.9, onAsk], [K.zoom, onAns], [K.phone - 0.1, home],
    [K.notif - 0.15, home], [K.notif + 0.65, onNotif]], 'silk');
}

// ---------------------------------------------------------------- janela do app (cresce em volta dos cartões) e vira celular
function winRect(t, Y) {
  const c = Y.cards, o = Y.off;
  const bbox = { x: c[0].x + o.x - Y.u * 2, y: c[0].y + o.y - Y.u * 2, w: c[3].x + c[3].w - c[0].x + Y.u * 4, h: c[3].y + c[3].h - c[0].y + Y.u * 4 };
  const a = (r, rad) => [r.x, r.y, r.w, r.h, rad];
  return trackN(t, [[0, a(bbox, Y.u * 2)], [K.win, a(Y.win, Y.u * 1.6)], [K.phone, a(Y.phone, Y.phone.w * 0.16)]], 'default');
}
function windowAndPhone(g, t, Y, u) {
  const [x, y, w, h, r] = winRect(t, Y);
  const grow = sp(t - K.win, 'default');
  const fill = mixColor(C.white, C.ink, clamp((t - K.phone - 0.12) / 0.16));
  g.save();
  g.globalAlpha *= clamp(grow * 8);
  g.shadowColor = 'rgba(20,24,60,0.16)'; g.shadowBlur = u * 5; g.shadowOffsetY = u * 1.6;
  rrect(g, x, y, w, h, r); g.fillStyle = rgb(fill); g.fill();
  g.shadowColor = 'transparent';
  g.restore();

  // conteúdo do painel: aparece com o crescimento (recorte), sai antes do celular terminar
  const aIn = clamp((t - K.win - 0.12) / 0.3), aOut = clamp((K.phone + 0.06 - t) / 0.12);
  const a = Math.min(aIn, aOut);
  if (a > 0) {
    g.save(); rrect(g, x, y, w, h, r); g.clip(); g.globalAlpha *= a;
    panel(g, t, Y, u);
    g.restore();
  }
  if (t >= K.phone) phoneScreen(g, t, x, y, w, h, r, u);
}

// ---------------------------------------------------------------- o painel (fundo, menu, título, pergunta, gráfico)
function panel(g, t, Y, u) {
  const { win, side, sw, title, ask } = Y;
  if (side) {
    g.fillStyle = PAL.soft; g.fillRect(win.x, win.y, sw, win.h);
    g.fillStyle = PAL.line; g.fillRect(win.x + sw - 1, win.y, 1, win.h);
    const lx = win.x + u * 2.6, ly = win.y + u * 5;
    farolIcon(g, lx + u * 1.9, ly, u * 3.8, 1);
    text(g, 'Farol', lx + u * 4.8, ly + u * 1.15, { font: fd(800, u * 3), color: PAL.ink });
    const nav = ['Visão geral', 'Receita', 'Clientes', 'Assinaturas', 'Relatórios'];
    nav.forEach((n, i) => {
      const ny = ly + u * 7.5 + i * u * 5.2, act = i === 0;
      if (act) { rrect(g, win.x + u * 1.4, ny - u * 2.4, sw - u * 2.8, u * 4.4, u * 1.1); g.fillStyle = PAL.white; g.fill(); g.strokeStyle = PAL.line; g.lineWidth = 1; g.stroke(); }
      navIcon(g, i, win.x + u * 3.6, ny - u * 0.2, u * 1.7, act ? PAL.cobalt : PAL.muted);
      text(g, n, win.x + u * 6, ny + u * 0.55, { font: fu(act ? 600 : 500, u * 1.65), color: act ? PAL.ink : PAL.ink2 });
    });
    const ay = win.y + win.h - u * 4.6;
    g.fillStyle = PAL.accentSoft; g.beginPath(); g.arc(win.x + u * 3.6, ay, u * 1.6, 0, Math.PI * 2); g.fill();
    text(g, 'AL', win.x + u * 3.6, ay + u * 0.55, { font: fu(700, u * 1.25), color: PAL.accent, align: 'center' });
    text(g, 'Ana Lima', win.x + u * 6, ay + u * 0.55, { font: fu(500, u * 1.6), color: PAL.ink2 });
  } else {
    const hy = Y.head.y + Y.head.h / 2;
    farolIcon(g, Y.cx0 + u * 2.1, hy, u * 4.2, 1);
    text(g, 'Farol', Y.cx0 + u * 5.2, hy + u * 1.25, { font: fd(800, u * 3.3), color: PAL.ink });
    const ax = Y.cx0 + Y.cw - u * 2.1;
    g.fillStyle = PAL.accentSoft; g.beginPath(); g.arc(ax, hy, u * 2.1, 0, Math.PI * 2); g.fill();
    text(g, 'AL', ax, hy + u * 0.6, { font: fu(700, u * 1.5), color: PAL.accent, align: 'center' });
  }
  text(g, 'Visão geral', title.x, title.y, { font: fd(700, title.size), color: PAL.ink });
  if (side) text(g, 'Atualizado agora', title.x + mw('Visão geral', fd(700, title.size)) + u * 1.6, title.y, { font: fu(500, u * 1.55), color: PAL.muted });
  askBar(g, t, ask, u, Y);
  chartCard(g, t, Y, u);
}

function askBar(g, t, A, u, Y) {
  const focus = sp(t - K.askClick, 'snappy') * (1 - sp(t - K.phone + 0.3, 'snappy'));
  rrect(g, A.x, A.y, A.w, A.h, A.h * 0.28);
  g.fillStyle = PAL.white; g.fill();
  if (focus > 0.01) { g.save(); g.globalAlpha *= focus * 0.35; g.strokeStyle = PAL.cobalt; g.lineWidth = u * 0.9; g.stroke(); g.restore(); }
  g.strokeStyle = rgb(mixColor(C.line, C.cobalt, focus)); g.lineWidth = Math.max(1, u * 0.18 * (1 + focus)); g.stroke();
  const ix = A.x + A.h * 0.5, iy = A.y + A.h / 2, fs = A.h * (Y.side ? 0.3 : 0.34);
  searchIcon(g, ix, iy, A.h * 0.36, rgb(mixColor(C.muted, C.cobalt, focus)), u * 0.22);
  const tx = A.x + A.h * 0.95, ty = iy + fs * 0.36;
  const n = Math.floor(clamp((t - K.type0) / (K.type1 - K.type0)) * QUESTION.length);
  if (t < K.type0) {
    text(g, 'Pergunte ao Farol…', tx, ty, { font: fu(500, fs), color: PAL.muted });
  } else {
    const s = QUESTION.slice(0, n), sw = mw(s, fu(500, fs));
    text(g, s, tx, ty, { font: fu(500, fs), color: PAL.ink });
    const blink = t < K.enter ? (Math.floor(t * 2.4) % 2 === 0 || t < K.type1 ? 1 : 0) : 0;
    if (blink) { g.fillStyle = PAL.cobalt; g.fillRect(tx + sw + u * 0.25, iy - fs * 0.62, u * 0.22, fs * 1.24); }
  }
  // direita: ⌘K → girando → "resposta no gráfico"
  const rx = A.x + A.w - A.h * 0.35;
  const aK = 1 - clamp((t - K.enter) / 0.1);
  if (aK > 0) {
    const kw = mw('⌘K', fu(600, fs * 0.85)) + u * 1.4;
    g.save(); g.globalAlpha *= aK;
    rrect(g, rx - kw, iy - fs * 0.85, kw, fs * 1.7, u * 0.6); g.fillStyle = PAL.soft; g.fill(); g.strokeStyle = PAL.line; g.lineWidth = 1; g.stroke();
    text(g, '⌘K', rx - kw / 2, iy + fs * 0.3, { font: fu(600, fs * 0.85), color: PAL.muted, align: 'center' });
    g.restore();
  }
  const aSp = swapAlpha(t, K.enter, K.mar, 0.08, 0.08, 0);
  if (aSp > 0) {
    g.save(); g.globalAlpha *= aSp; g.translate(rx - fs * 0.6, iy); g.rotate(t * 9); g.lineCap = 'round';
    g.strokeStyle = PAL.cobalt; g.lineWidth = u * 0.3; g.beginPath(); g.arc(0, 0, fs * 0.5, 0, Math.PI * 1.3); g.stroke(); g.restore();
  }
  const aR = clamp((t - K.mar) / 0.2);
  if (aR > 0) {
    const lab = 'resposta no gráfico ↓', f = fu(600, fs * 0.82), lw = mw(lab, f) + u * 2;
    g.save(); g.globalAlpha *= aR;
    rrect(g, rx - lw, iy - fs * 0.85, lw, fs * 1.7, fs * 0.85); g.fillStyle = PAL.accentSoft; g.fill();
    text(g, lab, rx - lw / 2, iy + fs * 0.3, { font: f, color: PAL.accent, align: 'center' });
    g.restore();
  }
}

// ---------------------------------------------------------------- gráfico: 30 dias → 12 meses, março acende
const NS = 72;
const resample = (vals, lo, hi) => Array.from({ length: NS }, (_, k) => {
  const f = (k / (NS - 1)) * (vals.length - 1), i = Math.min(vals.length - 2, Math.floor(f));
  return (lerp(vals[i], vals[i + 1], f - i) - lo) / (hi - lo);
});
const S30 = resample(DAYS30, 28, 52), S12 = resample(MONTHS.map((m) => m[1]), 1000, 1500);
function plotRect(Y, u) {
  const c = Y.chart, p = Y.pad;
  return { x: c.x + p + u * 6.2, y: c.y + u * 10.5, w: c.w - p * 2 - u * 6.2, h: c.h - u * 10.5 - p - u * 2.6 };
}
const monthPt = (Pr, i) => ({ x: Pr.x + (i / 11) * Pr.w, y: Pr.y + Pr.h * (1 - (MONTHS[i][1] - 1000) / 500) });
function chartTarget(Y, u) {
  const Pr = plotRect(Y, u), m = monthPt(Pr, MAR);
  return { x: lerp(m.x, Pr.x + Pr.w, Y.side ? 0.45 : 0.5), y: Pr.y + Pr.h * (Y.side ? 0.55 : 0.5) };
}
function chartCard(g, t, Y, u) {
  const c = Y.chart, gr = sp(t - K.chart, 'default');
  if (gr <= 0.001) return;
  const h = c.h * gr;
  g.save();
  rrect(g, c.x, c.y, c.w, h, u * 1.4); g.fillStyle = PAL.white; g.fill(); g.strokeStyle = PAL.line; g.lineWidth = 1; g.stroke();
  rrect(g, c.x, c.y, c.w, h, u * 1.4); g.clip();
  const p = Y.pad, m12 = sp(t - K.click12, 'default');
  text(g, 'Receita', c.x + p, c.y + p + u * 2, { font: fd(700, u * 2.5), color: PAL.ink });
  const sub = m12 < 0.5 ? 'últimos 30 dias · R$ 1,32 mi' : 'últimos 12 meses · R$ 15,5 mi';
  const sa = m12 < 0.5 ? 1 - m12 * 2 : m12 * 2 - 1;
  text(g, sub, c.x + p, c.y + p + u * 5.2, { font: fu(500, u * 1.6), color: PAL.muted, alpha: sa });

  // seletor 30 dias | 12 meses (indicador que estica)
  const tg = toggleRect(Y, u), segs = toggleSegs(tg, u);
  rrect(g, tg.x, tg.y, tg.w, tg.h, tg.h / 2); g.fillStyle = PAL.soft; g.fill(); g.strokeStyle = PAL.line; g.lineWidth = 1; g.stroke();
  const ind = indicator(t, [[0, segs[0].x], [K.click12, segs[1].x]], 0);
  const iw = track(t, [[0, segs[0].w], [K.click12, segs[1].w]], 'snappy');
  const ix0 = ind.left, ix1 = ind.right + iw;
  rrect(g, ix0, tg.y + u * 0.45, ix1 - ix0, tg.h - u * 0.9, (tg.h - u * 0.9) / 2); g.fillStyle = PAL.white; g.fill();
  g.strokeStyle = PAL.line; g.stroke();
  segs.forEach((s, i) => text(g, s.label, s.x + s.w / 2, tg.y + tg.h / 2 + u * 0.55, { font: fu(600, u * 1.55), color: (i === 0 ? 1 - m12 : m12) > 0.5 ? PAL.ink : PAL.muted, align: 'center' }));

  const Pr = plotRect(Y, u);
  // grade e rótulos (trocam junto com a série)
  const yl30 = [['30 mil', 30], ['40 mil', 40], ['50 mil', 50]].map(([s, v]) => [s, (v - 28) / 24]);
  const yl12 = [['1,0 mi', 1000], ['1,25 mi', 1250], ['1,5 mi', 1500]].map(([s, v]) => [s, (v - 1000) / 500]);
  for (const [set, al] of [[yl30, 1 - m12], [yl12, m12]]) {
    if (al < 0.02) continue;
    for (const [s, f] of set) {
      const yy = Pr.y + Pr.h * (1 - f);
      g.save(); g.globalAlpha *= al; g.fillStyle = PAL.line; g.fillRect(Pr.x, yy, Pr.w, 1);
      text(g, s, Pr.x - u * 1.2, yy + u * 0.5, { font: fu(500, u * 1.35), color: PAL.muted, align: 'right' }); g.restore();
    }
  }
  const xl30 = ['10 nov', '17 nov', '24 nov', '1 dez', '9 dez'];
  xl30.forEach((s, i) => text(g, s, Pr.x + (i / (xl30.length - 1)) * Pr.w, Pr.y + Pr.h + u * 2.4, { font: fu(500, u * 1.35), color: PAL.muted, align: i === 0 ? 'left' : i === xl30.length - 1 ? 'right' : 'center', alpha: 1 - m12 }));
  MONTHS.forEach(([s], i) => {
    if (!Y.side && i % 2 === 1 && i !== MAR) return;
    text(g, s, Pr.x + (i / 11) * Pr.w, Pr.y + Pr.h + u * 2.4, { font: fu(i === MAR && t > K.mar ? 700 : 500, u * 1.35), color: i === MAR && t > K.mar ? PAL.accent : PAL.muted, align: i === 0 ? 'left' : i === 11 ? 'right' : 'center', alpha: m12 });
  });

  // faixa de março (a resposta)
  const mk = sp(t - K.mar, 'snappy');
  const mp = monthPt(Pr, MAR), bw = Pr.w / 11;
  if (mk > 0.01) {
    g.save(); g.globalAlpha *= mk;
    g.fillStyle = PAL.accentSoft; rrect(g, mp.x - bw * 0.42, Pr.y - u * 0.6, bw * 0.84, (Pr.h + u * 0.6) * mk, u * 0.8); g.fill();
    g.restore();
  }

  // a linha: desenha da esquerda (30 dias), depois reflui pros 12 meses
  const draw = ease.inOutCubic(seg(t, K.chart + 0.25, 1.0));
  const pts = S30.map((a, k) => [Pr.x + (k / (NS - 1)) * Pr.w, Pr.y + Pr.h * (1 - lerp(a, S12[k], m12))]);
  const nVis = Math.max(2, Math.ceil(draw * NS));
  g.beginPath(); g.moveTo(pts[0][0], Pr.y + Pr.h);
  for (let k = 0; k < nVis; k++) g.lineTo(...pts[k]);
  g.lineTo(pts[nVis - 1][0], Pr.y + Pr.h); g.closePath();
  g.fillStyle = rgb(C.cobalt, 0.07); g.fill();
  g.beginPath(); for (let k = 0; k < nVis; k++) k ? g.lineTo(...pts[k]) : g.moveTo(...pts[k]);
  g.strokeStyle = PAL.cobalt; g.lineWidth = u * 0.42; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
  // pontos dos meses
  const dA = clamp((m12 - 0.85) / 0.15);
  if (dA > 0) MONTHS.forEach((_, i) => {
    const q = monthPt(Pr, i), isM = i === MAR && mk > 0;
    const r = u * (0.55 + (isM ? 0.45 * mk + 0.25 * bump(t, K.mar + 0.2, 0.25) : 0));
    g.save(); g.globalAlpha *= dA;
    g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fillStyle = PAL.white; g.fill();
    g.lineWidth = u * 0.32; g.strokeStyle = isM ? rgb(mixColor(C.cobalt, C.accent, mk)) : PAL.cobalt; g.stroke();
    if (isM) { g.fillStyle = PAL.accent; g.globalAlpha *= mk; g.beginPath(); g.arc(q.x, q.y, r * 0.5, 0, Math.PI * 2); g.fill(); }
    g.restore();
  });
  // anel na hora que acende
  const rp = seg(t, K.mar, 0.8);
  if (rp > 0 && rp < 1) { g.save(); g.globalAlpha *= (1 - rp) * 0.8; g.strokeStyle = PAL.accent; g.lineWidth = u * 0.3; g.beginPath(); g.arc(mp.x, mp.y, u * (1 + 4 * ease.outCubic(rp)), 0, Math.PI * 2); g.stroke(); g.restore(); }
  callout(g, t, Y, Pr, mp, u);
  g.restore();
}
function toggleRect(Y, u) {
  const c = Y.chart, h = u * 4, f = fu(600, u * 1.55);
  const w = mw('30 dias', f) + mw('12 meses', f) + u * 6.4;
  return { x: c.x + c.w - Y.pad - w, y: c.y + Y.pad - u * 0.3, w, h };
}
function toggleSegs(tg, u) {
  const f = fu(600, u * 1.55), w0 = mw('30 dias', f) + u * 2.8, w1 = mw('12 meses', f) + u * 2.8;
  return [{ label: '30 dias', x: tg.x + u * 0.4, w: w0 }, { label: '12 meses', x: tg.x + u * 0.4 + w0, w: w1 }];
}

// a resposta: cartão no canto de baixo à direita do gráfico, ligado ao ponto de março
function callout(g, t, Y, Pr, mp, u) {
  const p = sp(t - K.callout, 'default');
  if (p <= 0.001) return;
  const cw = Math.min(Pr.w * (Y.side ? 0.46 : 0.62), u * (Y.side ? 52 : 58));
  const pd = u * 2.2, tf = fd(700, u * 2.25), bf = fu(500, u * 1.65), lh = u * 2.35;
  const lines = wrap('64% dos cancelamentos vieram do Plano Básico, logo depois do reajuste de preço.', bf, cw - pd * 2 - u * 1);
  const ch = pd * 2 + u * 2.4 + u * 1.4 + lines.length * lh;
  const x = Pr.x + Pr.w - cw - u * 0.5, y = Pr.y + Pr.h - ch - u * 1.2;
  // traço do ponto até o cartão (termina com folga antes da caixa)
  const ly = Math.min(y + ch * 0.5, Math.max(y + u * 2, mp.y));
  const lx0 = mp.x + u * 1.6, lx1 = x - u * 1.2, lp = ease.outCubic(seg(t, K.callout, 0.35));
  g.save(); g.strokeStyle = PAL.accent; g.lineWidth = u * 0.28; g.setLineDash([u * 0.9, u * 0.7]);
  g.beginPath(); g.moveTo(lx0, mp.y); g.lineTo(lerp(lx0, lx1, lp), lerp(mp.y, ly, lp)); g.stroke(); g.restore();
  g.save();
  g.globalAlpha *= clamp(p * 2); const s = lerp(0.92, 1, p);
  g.translate(x, y + ch / 2); g.scale(s, s); g.translate(-x, -(y + ch / 2));
  g.shadowColor = 'rgba(20,24,60,0.14)'; g.shadowBlur = u * 3; g.shadowOffsetY = u * 0.8;
  rrect(g, x, y, cw, ch, u * 1.2); g.fillStyle = PAL.white; g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = PAL.line; g.lineWidth = 1; g.stroke();
  g.fillStyle = PAL.accent; rrect(g, x, y, u * 0.55, ch, u * 0.27); g.fill();
  text(g, 'Churn de 4,8% em março', x + pd + u * 0.4, y + pd + u * 1.9, { font: tf, color: PAL.ink });
  lines.forEach((ln, i) => text(g, ln, x + pd + u * 0.4, y + pd + u * 2.4 + u * 1.4 + lh * (i + 0.75), { font: bf, color: PAL.ink2 }));
  g.restore();
}
function wrap(s, font, maxW) {
  const out = []; let cur = '';
  for (const w of s.split(' ')) { const tt = cur ? cur + ' ' + w : w; if (mw(tt, font) > maxW && cur) { out.push(cur); cur = w; } else cur = tt; }
  if (cur) out.push(cur);
  return out;
}

// ---------------------------------------------------------------- os cartões: número gigante → herói → 4 cartões → no painel
function cardRect(i, t, Y) {
  const s = Y.cards[i], o = Y.off, h = Y.hero;
  const A = (r) => [r.x, r.y, r.w, r.h];
  const cen = { x: s.x + o.x, y: s.y + o.y, w: s.w, h: s.h };
  // o herói nasce do contorno do número gigante (o número nunca sai do cartão)
  const k0 = i ? [[0, A(h)]] : [[0, A(Y.bigBox)], [K.card, A(h)]];
  return trackN(t, [...k0, [K.cards + (i ? (i - 1) * 0.08 : 0), A(cen)], [K.win, A(s)]], i ? 'snappy' : 'default');
}
function cardsLayer(g, t, Y, u, L) {
  const aOut = clamp((K.phone + 0.06 - t) / 0.12);
  if (aOut <= 0) return;
  g.save(); g.globalAlpha *= aOut;
  // 3, 2, 1 saem de trás do herói
  for (let i = 3; i >= 1; i--) {
    if (t < K.cards) continue;
    const [x, y, w, h] = cardRect(i, t, Y);
    const e = clamp((t - K.cards - (i - 1) * 0.08) / 0.12);
    card(g, t, i, x, y, w, h, u, e, 1);
  }
  heroCard(g, t, Y, u, L);
  g.restore();
}
function card(g, t, i, x, y, w, h, u, alpha, inside) {
  const d = CARDS[i];
  g.save(); g.globalAlpha *= alpha;
  const onPanel = sp(t - K.win, 'default');
  g.shadowColor = `rgba(20,24,60,${lerp(0.18, 0.06, onPanel)})`; g.shadowBlur = u * lerp(4, 1.6, onPanel); g.shadowOffsetY = u * lerp(1.2, 0.4, onPanel);
  rrect(g, x, y, w, h, u * 1.4); g.fillStyle = PAL.white; g.fill(); g.shadowColor = 'transparent';
  g.strokeStyle = rgb(C.line, onPanel); g.lineWidth = 1; g.stroke();
  g.globalAlpha *= inside;
  cardText(g, d, x, y, w, h, u);
  g.restore();
}
function cardText(g, d, x, y, w, h, u, skipValue = false) {
  const pd = Math.min(h * 0.17, u * 2.6);
  text(g, d.label, x + pd, y + h * 0.27, { font: fu(500, h * 0.105), color: PAL.muted });
  if (!skipValue) { const fs = fit(d.value, 800, h * 0.28, w - pd * 2); text(g, d.value, x + pd, y + h * 0.62, { font: fd(800, fs), color: PAL.ink }); }
  const df = fu(600, h * 0.095), dw = mw(d.delta, df) + h * 0.16 + h * 0.1;
  rrect(g, x + pd, y + h * 0.73, dw + h * 0.1, h * 0.15, h * 0.075); g.fillStyle = 'rgba(31,157,107,0.12)'; g.fill();
  arrowUp(g, x + pd + h * 0.11, y + h * 0.805, h * 0.075, PAL.up, Math.max(1, h * 0.012), d.down);
  text(g, d.delta, x + pd + h * 0.2, y + h * 0.84, { font: df, color: PAL.up });
}
// o herói: no gancho é só o número gigante no campo; depois ganha o cartão em volta e encolhe pro lugar dele
function heroCard(g, t, Y, u, L) {
  const pc = sp(t - K.card, 'default');
  const [x, y, w, h] = cardRect(0, t, Y);
  const d = CARDS[0];
  const n = Math.round(REVENUE * ease.outExpo(seg(t, K.count0, K.count1 - K.count0)));
  const val = 'R$ ' + n.toLocaleString('pt-BR');
  // fundo do cartão: nasce do campo (cobalto escuro → branco)
  if (pc > 0.001) {
    const bgc = mixColor(C.cobaltDk, C.white, clamp(pc * 3));
    g.save(); g.globalAlpha *= clamp(pc * 5);
    const onPanel = sp(t - K.win, 'default');
    g.shadowColor = `rgba(20,24,60,${lerp(0.2, 0.06, onPanel)})`; g.shadowBlur = u * lerp(5, 1.6, onPanel); g.shadowOffsetY = u * lerp(1.6, 0.4, onPanel);
    rrect(g, x, y, w, h, u * lerp(2.2, 1.4, sp(t - K.cards))); g.fillStyle = rgb(bgc); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = rgb(C.line, onPanel); g.lineWidth = 1; g.stroke();
    g.restore();
  }
  // número: do gigante centralizado até o lugar do valor no cartão
  const big = fit('R$ 48.320', 800, L.pick({ portrait: L.u * 16, default: L.u * 23 }), L.W * 0.84);
  const pd = Math.min(h * 0.17, u * 2.6);
  const fsCard = fit(d.value, 800, h * 0.28, w - pd * 2);
  const fs = lerp(big, fsCard, pc);
  // posição relativa ao cartão (que nasce do contorno do número): o número nunca sai dele
  const B0 = Y.bigBox, bp = B0.x - (L.cx - mw(CARDS[0].value, fd(800, big)) / 2);
  const xHook = B0.x - bp, yHook = L.cy + big * 0.34;
  const nx = x + lerp(xHook - B0.x, pd, pc);
  const ny = y + lerp(yHook - B0.y, h * 0.62, pc);
  const col = rgb(mixColor(C.white, C.ink, clamp((pc - 0.15) * 2)));
  // entra por máscara no gancho
  const mIn = sp(t - 0.02, 'heavy');
  g.save();
  if (pc < 0.01) { g.beginPath(); g.rect(0, yHook - big * 0.95, L.W, big * 1.2); g.clip(); }
  text(g, val, nx, ny + (1 - mIn) * big * 1.05, { font: fd(800, fs), color: col });
  g.restore();
  // rótulo: em cima do número no gancho, canto do cartão depois
  const lfH = L.u * L.pick({ portrait: 3.6, default: 3.2 }), lfC = h * 0.105;
  const lf = lerp(lfH, lfC, pc);
  const lx = x + lerp(xHook - B0.x, pd, pc), ly = y + lerp(yHook - big * 0.95 - B0.y, h * 0.27, pc);
  const la = clamp((t - 0.35) / 0.25);
  text(g, 'Receita · ontem', lx, ly, { font: fu(500, lf), color: rgb(mixColor(C.white, C.muted, clamp(pc * 1.5)), lerp(0.75, 1, pc)), alpha: la });
  // variação: só no cartão
  const da = clamp((t - K.card - 0.35) / 0.2);
  if (da > 0) {
    g.save(); g.globalAlpha *= da;
    const df = fu(600, h * 0.095), dw = mw(d.delta, df) + h * 0.26;
    rrect(g, x + pd, y + h * 0.73, dw + h * 0.1, h * 0.15, h * 0.075); g.fillStyle = 'rgba(31,157,107,0.12)'; g.fill();
    arrowUp(g, x + pd + h * 0.11, y + h * 0.805, h * 0.075, PAL.up, Math.max(1, h * 0.012));
    text(g, d.delta, x + pd + h * 0.2, y + h * 0.84, { font: df, color: PAL.up });
    g.restore();
  }
}

// ---------------------------------------------------------------- cursor: 12 meses → barra de pergunta → sai
function cursorLayer(g, t, Y, u) {
  if (t < K.curIn || t > K.mar + 0.8) return;
  const tg = toggleRect(Y, u), s1 = toggleSegs(tg, u)[1], A = Y.ask;
  const pTog = [s1.x + s1.w * 0.55, tg.y + tg.h * 0.6];
  const pAsk = [A.x + A.w * (Y.side ? 0.3 : 0.55), A.y + A.h * 0.62];
  const rest = Y.side ? [A.x + A.w + u * 2.5, A.y + A.h * 1.1] : [A.x + A.w * 0.86, A.y - u * 7];
  const out = [Y.W + u * 4, Y.H * 0.8];
  const [cx, cy] = trackN(t, [[0, [Y.W + u * 6, Y.H * 0.85]], [K.curIn, pTog], [K.click12 + 0.5, [pTog[0] - u * 6, pTog[1] + u * 9]],
    [K.askClick - 0.75, pAsk], [K.type0 + 0.2, rest], [K.enter + 0.1, out]], 'default');
  cursor(g, cx, cy, u, pressAt(t, [K.click12, K.askClick]));
}

// ---------------------------------------------------------------- celular: tela de bloqueio e o aviso
// medidas de um iPhone 15 Pro (393 × 852 pt), em fração da tela: borda fina, Dynamic Island, tela de bloqueio do iOS 17
const BZ = 0.03;
function phoneScreen(g, t, x, y, w, h, r, u) {
  const a = clamp((t - K.phone - 0.12) / 0.16);        // o painel já sumiu: um cartão branco encolhendo, depois a tela
  if (a <= 0) return;
  const bz = w * BZ;
  const sx = x + bz, sy = y + bz, sw = w - bz * 2, sh = h - bz * 2, sr = Math.max(0, r - bz);
  const pt = sw / 393;                                   // 1 ponto do iOS
  g.save(); g.globalAlpha *= a;
  // botões laterais (ação e volume à esquerda, lateral à direita) e o aro de titânio
  g.fillStyle = '#3B3B40';
  for (const [by, bh] of [[0.185, 0.04], [0.255, 0.075], [0.345, 0.075]]) rrect(g, x - w * 0.011, y + h * by, w * 0.016, h * bh, w * 0.006), g.fill();
  rrect(g, x + w - w * 0.005, y + h * 0.29, w * 0.016, h * 0.115, w * 0.006); g.fill();
  rrect(g, x + w * 0.003, y + h * 0.002, w * 0.994, h * 0.996, r); g.strokeStyle = '#5A5A60'; g.lineWidth = w * 0.007; g.stroke();
  rrect(g, sx, sy, sw, sh, sr); g.fillStyle = PAL.cobaltDk; g.fill(); g.clip();
  // papel de parede: dois círculos de luz (o farol), sem gradiente
  g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.arc(sx + sw * 0.85, sy + sh * 0.88, sw * 0.75, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(sx + sw * 0.85, sy + sh * 0.88, sw * 0.45, 0, Math.PI * 2); g.fill();
  // Dynamic Island
  rrect(g, sx + sw / 2 - 63 * pt, sy + 11 * pt, 126 * pt, 37 * pt, 18.5 * pt); g.fillStyle = '#000'; g.fill();
  // barra de status: hora no ombro esquerdo; sinal, wi-fi e bateria no direito
  const by = sy + 34 * pt;
  text(g, '9:41', sx + 66 * pt, by, { font: fu(600, 17 * pt), color: '#fff', align: 'center' });
  g.fillStyle = '#fff';
  for (let k = 0; k < 4; k++) { const bh = (4 + k * 2) * pt; rrect(g, sx + 288 * pt + k * 4.6 * pt, by - bh, 3 * pt, bh, 0.9 * pt); g.fill(); }
  g.save(); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 2 * pt;
  const wx = sx + 315 * pt, wy = by + 0.5 * pt;
  for (const rr of [4, 8, 12]) { g.beginPath(); g.arc(wx, wy, rr * pt, -Math.PI * 0.74, -Math.PI * 0.26); g.stroke(); }
  g.beginPath(); g.arc(wx, wy - 0.6 * pt, 1.3 * pt, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  g.globalAlpha *= 0.4; rrect(g, sx + 334 * pt, by - 11.5 * pt, 25 * pt, 12 * pt, 3.8 * pt); g.lineWidth = 1 * pt; g.stroke();
  rrect(g, sx + 360 * pt, by - 7.5 * pt, 1.6 * pt, 4 * pt, 0.8 * pt); g.fill();
  g.restore();
  rrect(g, sx + 336 * pt, by - 9.5 * pt, 21 * pt, 8 * pt, 2.4 * pt); g.fillStyle = '#fff'; g.fill();
  // data e relógio da tela de bloqueio
  text(g, 'quinta-feira, 10 de dezembro', sx + sw / 2, sy + 103 * pt, { font: fu(600, 19 * pt), color: 'rgba(255,255,255,0.88)', align: 'center' });
  text(g, '9:41', sx + sw / 2, sy + 196 * pt, { font: fu(700, 96 * pt), color: '#fff', align: 'center', track: -2.5 * pt });
  // lanterna e câmera, barra de início
  for (const cx of [sx + 72 * pt, sx + sw - 72 * pt]) { g.beginPath(); g.arc(cx, sy + sh - 82 * pt, 25 * pt, 0, Math.PI * 2); g.fillStyle = 'rgba(8,10,40,0.32)'; g.fill(); }
  lockGlyphs(g, sx, sy, sw, sh, pt);
  rrect(g, sx + sw / 2 - 67 * pt, sy + sh - 13 * pt, 134 * pt, 5 * pt, 2.5 * pt); g.fillStyle = '#fff'; g.fill();
  // o aviso
  const np = sp(t - K.notif, 'default');
  if (np > 0.001) notification(g, t, sx, sy, sw, sh, np);
  g.restore();
}
function lockGlyphs(g, sx, sy, sw, sh, pt) {
  g.save(); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 1.8 * pt; g.lineJoin = 'round';
  // lanterna: cabeça trapézio + corpo
  const lx = sx + 72 * pt, ly = sy + sh - 82 * pt;
  g.beginPath(); g.moveTo(lx - 5.5 * pt, ly - 9 * pt); g.lineTo(lx + 5.5 * pt, ly - 9 * pt); g.lineTo(lx + 3.5 * pt, ly - 3 * pt); g.lineTo(lx - 3.5 * pt, ly - 3 * pt); g.closePath(); g.stroke();
  rrect(g, lx - 3.5 * pt, ly - 3 * pt, 7 * pt, 12 * pt, 1.5 * pt); g.stroke();
  g.beginPath(); g.arc(lx, ly + 1.5 * pt, 1.1 * pt, 0, Math.PI * 2); g.fill();
  // câmera: corpo + lente
  const cx = sx + sw - 72 * pt, cy = sy + sh - 82 * pt;
  rrect(g, cx - 10 * pt, cy - 6 * pt, 20 * pt, 14 * pt, 3 * pt); g.stroke();
  rrect(g, cx - 4 * pt, cy - 9 * pt, 8 * pt, 3.5 * pt, 1 * pt); g.fill();
  g.beginPath(); g.arc(cx, cy + 1 * pt, 3.6 * pt, 0, Math.PI * 2); g.stroke();
  g.restore();
}
// aviso do iOS 17 na tela de bloqueio: material claro translúcido, ícone do app, título em negrito, "agora" à direita.
// Um pouco maior que o real (1,2×) pra ler no 16:9; chega por baixo, como no iPhone.
const NOTIF_K = 1.2;
function notifGeom(sx, sy, sw, sh) {
  const pt = sw / 393, k = pt * NOTIF_K, w = sw - 16 * pt, h = 70 * k;
  const R = { x: sx + 8 * pt, y: sy + sh - 128 * pt - h, w, h };
  const ic = 38 * k;
  return { R, k, ic, ix: R.x + 14 * k + ic / 2, iy: R.y + h / 2 };
}
function notification(g, t, sx, sy, sw, sh, np) {
  const { R, k, ic, ix, iy } = notifGeom(sx, sy, sw, sh);
  const dy = (1 - np) * R.h * 0.9, s = lerp(0.94, 1, np);
  g.save(); g.globalAlpha *= clamp(np * 2.5);
  g.translate(R.x + R.w / 2, R.y + R.h / 2 + dy); g.scale(s, s); g.translate(-(R.x + R.w / 2), -(R.y + R.h / 2));
  rrect(g, R.x, R.y, R.w, R.h, 22 * k); g.fillStyle = 'rgba(244,245,250,0.80)'; g.fill();
  if (t < K.logo) farolIcon(g, ix, iy, ic, 1);
  const tx = ix + ic / 2 + 10 * k, right = R.x + R.w - 14 * k;
  text(g, 'agora', right, R.y + 29 * k, { font: fu(400, 13 * k), color: 'rgba(60,60,67,0.6)', align: 'right' });
  text(g, 'Meta da semana batida', tx, R.y + 29 * k, { font: fu(600, 15 * k), color: '#000' });
  const body = 'R$ 338 mil em receita · 104% da meta';
  text(g, body, tx, R.y + 49 * k, { font: fu(400, fit(body, 400, 15 * k, right - tx, IN)), color: '#000' });
  g.restore();
}
// onde está o ícone do aviso (pra ele virar a marca)
function notifIconPos(Y) {
  const p = Y.phone, bz = p.w * BZ, sw = p.w - bz * 2, sh = p.h - bz * 2;
  const { ix, iy, ic, R } = notifGeom(p.x + bz, p.y + bz, sw, sh);
  return { x: ix, y: iy, s: ic, rx: R.x + R.w / 2, ry: R.y + R.h / 2 };
}

// ---------------------------------------------------------------- marca: o ícone do aviso cresce, o creme se abre, "Farol."
function brand(g, t, Y, u, L) {
  const lt = t - K.logo;
  const f0 = notifIconPos(Y), [cz, cpx, cpy] = camera(K.logo, Y, L);   // o ícone está sob a câmera: leva pra tela
  const from = { x: L.cx + (f0.x - cpx) * cz, y: L.cy + (f0.y - cpy) * cz, s: f0.s * cz };
  // o campo creme abre em círculo a partir do ícone
  const wp = sp(lt - 0.05, 'heavy');
  const pk = sp(lt, 'default');
  const big = L.pick({ portrait: u * 24, default: u * 21 });
  const wf = fd(800, big * 0.95), ww = mw('Farol', wf), gap = big * 0.3;
  const stacked = L.portrait;
  const lift = sp(t - K.sign, 'default') * L.pick({ portrait: u * 9, default: u * 7 });
  const icF = stacked ? { x: L.cx, y: L.cy - big * 0.55 - lift } : { x: L.cx - (big + gap + ww) / 2 + big / 2, y: L.cy - lift };
  const ix = lerp(from.x, icF.x, pk), iy = lerp(from.y, icF.y, pk), is = lerp(from.s, big, pk);
  g.save();
  g.beginPath(); g.arc(from.x, from.y, Math.hypot(L.W, L.H) * wp, 0, Math.PI * 2); g.fillStyle = PAL.cream; g.fill();
  g.restore();
  const beam = lerp(0.35, 1, sp(t - K.beam, 'playful')) * (pk > 0.5 ? 1 : 1);
  farolIcon(g, ix, iy, is, t < K.beam ? lerp(1, 0.35, clamp(lt / 0.3)) : beam);
  // anel quando acende
  const rp = seg(t, K.beam, 0.9);
  if (rp > 0 && rp < 1) { g.save(); g.globalAlpha = (1 - rp) * 0.6; g.strokeStyle = PAL.accent; g.lineWidth = u * 0.35; g.beginPath(); g.arc(ix, iy, big * (0.62 + 0.3 * ease.outCubic(rp)), 0, Math.PI * 2); g.stroke(); g.restore(); }
  // "Farol" por máscara
  const wx = stacked ? L.cx - ww / 2 : icF.x + big / 2 + gap, wy = stacked ? icF.y + big * 0.55 + big * 0.85 : icF.y + big * 0.33;
  const wpp = sp(t - K.word, 'heavy');
  g.save(); g.beginPath(); g.rect(wx - big * 0.1, wy - big * 0.95, ww + big * 0.3, big * 1.2); g.clip();
  text(g, 'Farol', wx, wy + (1 - wpp) * big * 1.1, { font: wf, color: PAL.ink }); g.restore();
  // "Seus números, acesos." palavra por palavra, presa na voz
  const tf = fu(500, L.pick({ portrait: u * 4.6, default: u * 3.6 }));
  const words = [['Seus', 23.45], ['números,', 23.77], ['acesos.', 24.34]];
  const full = words.map((w) => w[0]).join(' '), fw = mw(full, tf);
  let tx = L.cx - fw / 2; const ty = stacked ? wy + big * 0.5 : icF.y + big * 0.5 + u * 6.5;
  for (const [w, tw] of words) {
    const p = sp(t - tw + 0.04, 'snappy'), last = w === 'acesos.';
    text(g, w, tx, ty + (1 - p) * u * 2, { font: tf, color: last ? PAL.accent : PAL.ink2, alpha: clamp(p * 1.5) });
    tx += mw(w + ' ', tf);
  }
  // assinatura do estúdio
  const sa = sp(t - K.sign - 0.15, 'default');
  if (sa > 0.01) {
    const sy = ty + L.pick({ portrait: u * 12, default: u * 9.5 });
    text(g, 'Este filme foi feito em código, quadro a quadro, com o Motion Studio.', L.cx, sy + (1 - sa) * u * 2,
      { font: fu(500, L.pick({ portrait: u * 2.6, default: u * 2.1 })), color: PAL.muted, align: 'center', alpha: clamp(sa * 1.4) });
    const lab = 'github.com/RenanPamplona/motion-studio', mf = `500 ${L.pick({ portrait: u * 2.7, default: u * 2.2 })}px ${MONO}`;
    const pa = sp(t - K.sign - 0.35, 'default'), pw = mw(lab, mf) + u * 5, phh = u * L.pick({ portrait: 6.4, default: 5.4 });
    g.save(); g.globalAlpha = clamp(pa * 1.4); g.translate(L.cx, sy + u * 5.8 + (1 - pa) * u * 2);
    rrect(g, -pw / 2, -phh / 2, pw, phh, phh / 2); g.fillStyle = PAL.ink; g.fill();
    text(g, lab, 0, u * 0.8, { font: mf, color: PAL.cream, align: 'center' });
    g.restore();
  }
}

// ================================================================ peças
// ícone do Farol: quadrado cobalto, lâmpada branca e o facho laranja (beam 0..1)
function farolIcon(g, cx, cy, s, beam = 1) {
  g.save();
  rrect(g, cx - s / 2, cy - s / 2, s, s, s * 0.26); g.fillStyle = PAL.cobalt; g.fill(); g.clip();
  const lx = cx - s * 0.2, ly = cy;
  if (beam > 0.01) {
    const len = s * 0.9 * beam, ang = 0.36 + 0.08 * beam;
    g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + len * Math.cos(-ang), ly + len * Math.sin(-ang)); g.lineTo(lx + len * Math.cos(ang), ly + len * Math.sin(ang)); g.closePath();
    g.fillStyle = PAL.accent; g.fill();
  }
  g.beginPath(); g.arc(lx, ly, s * 0.13, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  g.restore();
}
function navIcon(g, i, x, y, s, col) {
  g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = s * 0.13; g.lineJoin = 'round'; g.lineCap = 'round';
  const h = s / 2;
  if (i === 0) { for (const [a, b] of [[-1, -1], [0.12, -1], [-1, 0.12], [0.12, 0.12]]) { rrect(g, x + a * h, y + b * h, h * 0.88, h * 0.88, h * 0.2); g.stroke(); } }
  else if (i === 1) { g.beginPath(); g.moveTo(x - h, y + h * 0.7); g.lineTo(x - h * 0.3, y - h * 0.1); g.lineTo(x + h * 0.2, y + h * 0.35); g.lineTo(x + h, y - h * 0.7); g.stroke(); }
  else if (i === 2) { g.beginPath(); g.arc(x, y - h * 0.35, h * 0.42, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(x, y + h * 1.05, h * 0.85, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  else if (i === 3) { g.beginPath(); g.arc(x, y, h * 0.85, -Math.PI * 0.35, Math.PI * 1.45); g.stroke(); g.beginPath(); g.moveTo(x + h * 0.45, y - h * 0.95); g.lineTo(x + h * 0.62, y - h * 0.55); g.lineTo(x + h * 0.2, y - h * 0.5); g.stroke(); }
  else { rrect(g, x - h * 0.8, y - h, h * 1.6, h * 2, h * 0.25); g.stroke(); g.beginPath(); g.moveTo(x - h * 0.4, y - h * 0.3); g.lineTo(x + h * 0.4, y - h * 0.3); g.moveTo(x - h * 0.4, y + h * 0.25); g.lineTo(x + h * 0.2, y + h * 0.25); g.stroke(); }
  g.restore();
}
function searchIcon(g, x, y, s, col, lw) {
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round';
  g.beginPath(); g.arc(x - s * 0.08, y - s * 0.08, s * 0.32, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(x + s * 0.16, y + s * 0.16); g.lineTo(x + s * 0.42, y + s * 0.42); g.stroke(); g.restore();
}
function arrowUp(g, x, y, s, col, lw, down = false) {
  g.save(); g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
  if (down) { g.translate(x, y); g.scale(1, -1); g.translate(-x, -y); }
  g.beginPath(); g.moveTo(x, y + s * 0.6); g.lineTo(x, y - s * 0.6); g.moveTo(x - s * 0.5, y - s * 0.1); g.lineTo(x, y - s * 0.6); g.lineTo(x + s * 0.5, y - s * 0.1); g.stroke(); g.restore();
}
function cursor(g, x, y, u, press = 0) {
  const k = u * 0.5 * (1 - press * 0.18);
  g.save(); g.translate(x, y); g.scale(k, k);
  g.shadowColor = 'rgba(15,20,60,0.28)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 17); g.lineTo(4.2, 13.2); g.lineTo(7.2, 19.8); g.lineTo(9.6, 18.8); g.lineTo(6.7, 12.4); g.lineTo(12, 12.2); g.closePath();
  g.fillStyle = PAL.ink; g.fill(); g.shadowColor = 'transparent'; g.strokeStyle = '#fff'; g.lineWidth = 1.4; g.stroke(); g.restore();
}

// ================================================================ legendas: uma linha, palavra por palavra (audio/words.json)
// Sem legenda quando a tela já escreve a frase: a pergunta sendo digitada e a marca.
const NO_CAP = [[13.6, 15.6], [K.logo - 0.05, DUR]];
let CAP = null;
function capGroups(words, maxC) {
  const out = []; let cur = [];
  const len = () => cur.reduce((s, x) => s + x.w.length + 1, 0);
  const flush = () => { if (cur.length) out.push(cur); cur = []; };
  for (const w of words) {
    if (cur.length && (len() + w.w.length > maxC || w.t - cur.at(-1).e > 0.3)) flush();
    cur.push(w);
    if (/[.?!]$/.test(w.w) || (/[,:]$/.test(w.w) && len() > maxC * 0.45)) flush();
  }
  flush();
  // grupo curto que só fecha a frase (ex.: "painel só.") volta pro anterior
  for (let i = out.length - 1; i > 0; i--) {
    const g1 = out[i], g0 = out[i - 1], n1 = g1.reduce((s, x) => s + x.w.length + 1, 0);
    if (n1 <= 12 && !/[.?!]$/.test(g0.at(-1).w) && g1[0].t - g0.at(-1).e < 0.3) { g0.push(...g1); out.splice(i, 1); }
  }
  return out.map((ws) => ({ ws, start: ws[0].t - 0.06 }));
}
// quebra em até duas linhas equilibradas quando não cabe
function capLines(ws, maxW, gap) {
  const total = ws.reduce((s, w) => s + w.wd, 0) + gap * (ws.length - 1);
  if (total <= maxW || ws.length < 2) return [ws];
  let best = 1, bd = 1e9;
  for (let k = 1; k < ws.length; k++) {
    const a = ws.slice(0, k).reduce((s, w) => s + w.wd + gap, -gap), b = ws.slice(k).reduce((s, w) => s + w.wd + gap, -gap);
    if (Math.abs(a - b) < bd) { bd = Math.abs(a - b); best = k; }
  }
  return [ws.slice(0, best), ws.slice(best)];
}
function captions(g, t, ctx) {
  const { L } = ctx, u = L.u, words = ctx.data.words; if (!words) return;
  const maxC = L.pick({ portrait: 34, landscape: 60, square: 40 });
  CAP ||= {};
  const groups = (CAP[maxC] ||= capGroups(words, maxC));
  if (NO_CAP.some(([a, b]) => t > a && t < b)) return;
  const i = groups.findIndex((gr, k) => t >= gr.start && t < Math.min(groups[k + 1]?.start ?? 1e9, gr.ws.at(-1).e + 0.6));
  if (i < 0) return;
  const gr = groups[i];
  if (NO_CAP.some(([a, b]) => gr.start > a - 0.1 && gr.start < b)) return;
  const end = Math.min(groups[i + 1]?.start ?? 1e9, gr.ws.at(-1).e + 0.6);
  const a = Math.min(clamp((t - gr.start) / 0.1), clamp((end - t) / 0.1));
  const fs = L.pick({ portrait: u * 5.2, landscape: u * 3.4, square: u * 4.2 });
  const f = fu(700, fs), sp_ = mw(' ', f) * 1.2;
  const ws = gr.ws.map((w) => ({ ...w, wd: mw(w.w, f) }));
  const lines = capLines(ws, L.W * 0.84, sp_);
  const lh = fs * 1.3, y0 = L.pick({ portrait: L.H * 0.8, landscape: L.H * 0.935, square: L.H * 0.92 }) - (lines.length - 1) * lh;
  g.save(); g.globalAlpha *= a;
  const pad = fs * 0.55;
  lines.forEach((ln, j) => {
    const total = ln.reduce((s, w) => s + w.wd, 0) + sp_ * (ln.length - 1), y = y0 + j * lh;
    rrect(g, L.cx - total / 2 - pad, y - fs * 0.98, total + pad * 2, fs * 1.38, fs * 0.36);
    g.fillStyle = PAL.ink; g.fill();
    let x = L.cx - total / 2;
    for (const w of ln) {
      text(g, w.w, x, y, { font: f, color: '#fff', alpha: t >= w.t - 0.03 ? 1 : 0.42 });
      x += w.wd + sp_;
    }
  });
  g.restore();
}
