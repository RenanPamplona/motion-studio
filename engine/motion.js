// motion.js — primitivas de movimento. Tudo aqui é função pura do tempo:
// nada guarda estado entre quadros, então qualquer quadro pode ser desenhado direto.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, p) => a + (b - a) * p;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const remap = (x, a, b, c, d) => lerp(c, d, invLerp(a, b, x));

// ---------------------------------------------------------------- molas
// Resposta ao degrau de uma mola amortecida, de 0 a 1. k = rigidez, d = amortecimento.
// Forma fechada: spring(t) não depende de quadros anteriores.
export function spring(t, k = 170, d = 26) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(k), z = d / (2 * w0);
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t));
  }
  if (z === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const s = w0 * Math.sqrt(z * z - 1), r1 = -z * w0 + s, r2 = -z * w0 - s;
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

// Presets (os mesmos do artigo). Use pelo nome: spring(t, ...SPRINGS.snappy)
export const SPRINGS = {
  snappy:  [320, 30],  // botões, toggles, borda que lidera
  default: [170, 26],  // cards, containers, câmera
  heavy:   [90, 20],   // tipo grande, objetos 3D, logo
  playful: [220, 14],  // mascote, sticker (overshoot visível)
  silk:    [120, 22],  // movimentos longos de câmera
};
const kd = (p) => (typeof p === 'string' ? SPRINGS[p] : p) || SPRINGS.default;
export const sp = (t, preset = 'default') => spring(t, ...kd(preset));

// Valor que muda de alvo várias vezes: soma uma mola por mudança.
// keys: [[tempo, valor], ...] em ordem. Contínuo, e o quadro 812 não precisa simular 0..811.
export function track(t, keys, preset = 'default') {
  const [k, d] = kd(preset);
  let v = keys[0][1];
  for (let i = 1; i < keys.length; i++) v += (keys[i][1] - keys[i - 1][1]) * spring(t - keys[i][0], k, d);
  return v;
}

// track para vetores/arrays (posição [x,y], cor [r,g,b], retângulo [x,y,w,h,raio]...)
export function trackN(t, keys, preset = 'default') {
  const n = keys[0][1].length, out = new Array(n);
  for (let j = 0; j < n; j++) out[j] = track(t, keys.map(([tk, v]) => [tk, v[j]]), preset);
  return out;
}

// Indicador que estica: a borda da frente numa mola mais dura que a de trás.
export function indicator(t, stops, width = 120, lead = 'snappy', trail = [140, 22]) {
  const a = track(t, stops, lead), b = track(t, stops, trail);
  return { left: Math.min(a, b), right: Math.max(a, b) + width };
}

// Texto dentro de container que se transforma: entra depois do morph começar, sai antes do próximo.
export function swapAlpha(t, tIn, tOut, fadeIn = 0.12, fadeOut = 0.1, delay = 0.08) {
  return Math.min(clamp((t - tIn - delay) / fadeIn), clamp((tOut - fadeOut - t) / fadeOut));
}

// Progresso local de um trecho: 0 antes de start, 1 depois de start+dur.
export const seg = (t, start, dur) => clamp((t - start) / dur);

// Easings (prefira molas; use isso só pra coisa mecânica: barra de progresso, contador)
export const ease = {
  linear: (p) => p,
  outCubic: (p) => 1 - Math.pow(1 - p, 3),
  inOutCubic: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
  outExpo: (p) => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
  inOutExpo: (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p < 0.5 ? Math.pow(2, 20 * p - 10) / 2 : (2 - Math.pow(2, -20 * p + 10)) / 2),
  outBack: (p, s = 1.4) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
};

// Loop sem emenda: último quadro = primeiro
export const loopT = (t, dur) => ((t % dur) + dur) % dur;

// ---------------------------------------------------------------- aleatório com semente
// Nunca Math.random: o render tem que ser idêntico toda vez.
export function rng(seed = 1) {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// hash determinístico de inteiros → [0,1)
export function hash(...n) {
  let h = 2166136261;
  for (const v of n) { h ^= Math.floor(v) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  return ((h >>> 0) % 1e6) / 1e6;
}
// ruído de valor 1D/2D suave (tremor de mão, grão, câmera respirando)
const smooth = (p) => p * p * (3 - 2 * p);
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  return lerp(hash(i, seed), hash(i + 1, seed), smooth(f)) * 2 - 1;
}
export function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy) * 2 - 1;
}
// tremor "desenhado à mão" que troca em passos (boiling lines), n trocas por segundo
export const boil = (t, fps = 8, seed = 0) => Math.floor(t * fps) + seed * 9973;

// ---------------------------------------------------------------- tempo musical
// Grade de batidas. Com beats.json medido de uma faixa, use Beats.fromJSON(json).
export class Beats {
  constructor(bpm = 120, offset = 0, perBar = 4) { this.bpm = bpm; this.offset = offset; this.perBar = perBar; this.list = null; }
  static fromJSON(j) { const b = new Beats(j.bpm, j.beats?.[0] ?? 0); b.list = j.beats; b.hits = j.hits || []; b.downbeats = j.downbeats; return b; }
  get spb() { return 60 / this.bpm; }
  beat(n) { // tempo da batida n (fracionária vale: beat(2.5))
    if (this.list && n >= 0 && n < this.list.length - 1) { const i = Math.floor(n); return lerp(this.list[i], this.list[i + 1], n - i); }
    return this.offset + n * this.spb;
  }
  bar(n) { return this.beat(n * this.perBar); }
  at(t) { return (t - this.offset) / this.spb; } // em que batida estamos
  // pulso que sobe na batida e decai (para "respirar" no ritmo)
  pulse(t, decay = 8) { const b = this.at(t); const f = b - Math.floor(b); return b < 0 ? 0 : Math.exp(-f * this.spb * decay); }
}

// ---------------------------------------------------------------- layout por formato
// Escreva as cenas contra L, nunca contra pixels fixos: o mesmo filme sai em 9:16, 1:1 e 16:9.
export function Layout(W, H) {
  const u = Math.min(W, H) / 100;           // 1u = 1% do lado menor
  const portrait = H > W * 1.2, landscape = W > H * 1.2;
  return {
    W, H, u, cx: W / 2, cy: H / 2, portrait, landscape, square: !portrait && !landscape,
    safe: { x: W * 0.07, y: H * (portrait ? 0.12 : 0.08) }, // margem segura (UI de Reels/TikTok embaixo)
    pick: (o) => (portrait ? o.portrait ?? o.default : landscape ? o.landscape ?? o.default : o.square ?? o.default),
  };
}

// ---------------------------------------------------------------- cor
export function hexToRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mixColor = (a, b, p) => { a = typeof a === 'string' ? hexToRgb(a) : a; b = typeof b === 'string' ? hexToRgb(b) : b; return [lerp(a[0], b[0], p), lerp(a[1], b[1], p), lerp(a[2], b[2], p)]; };
