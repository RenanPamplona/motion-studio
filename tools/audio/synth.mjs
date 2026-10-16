// synth.mjs — música e efeitos sintetizados em código, na mesma grade de tempo do filme.
//
//   import { Song } from '../../tools/audio/synth.mjs';
//   const s = new Song({ bpm: 120, dur: 16 });
//   s.bus('drums', { reverb: 0.06 });  s.bus('bass', { duck: 0.6 });  s.bus('pad', { reverb: 0.35, duck: 0.5 });
//   s.seq('drums', 'kick',  'x...x...x...x...', { bars: 8 });
//   s.seq('drums', 'hat',   '..x...x...x...x.', { bars: 8 });
//   s.chords('pad', 'pad', ['Am7', 'Fmaj7', 'C', 'G'], { beatsEach: 4, bars: 8 });
//   s.sfx('sfx', [{ t: 0.5, type: 'whoosh' }, { t: 2, type: 'impact' }]);
//   s.write({ 'audio/music.wav': ['drums', 'bass', 'pad'], 'audio/sfx.wav': ['sfx'] });
//
// Tudo é determinístico (ruído com semente). Instrumentos: kick snare clap hat openhat rim tom
// bass sub pluck keys pad piano bell lead. Efeitos: whoosh swoosh riser impact boom click pop
// tick thump type ding success glitch shimmer.

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const SR = 48000;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- notas e acordes
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(n) {
  if (typeof n === 'number') return n;
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
  if (!m) throw new Error('nota inválida: ' + n);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const hz = (n) => (typeof n === 'number' && n > 127 ? n : 440 * Math.pow(2, (midi(n) - 69) / 12));
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  dim: [0, 3, 6], 5: [0, 7, 12], 9: [0, 4, 7, 10, 14] };
// chord('F#m7', 3) → números MIDI. Inversões suaves: notas ficam perto de oct*12+12.
export function chord(name, oct = 3) {
  const m = /^([A-G])(#|b)?(.*)$/.exec(name);
  const root = 12 * (oct + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const iv = QUAL[m[3]] ?? QUAL[''];
  return iv.map((i) => root + i);
}
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], pentaMinor: [0, 3, 5, 7, 10], pentaMajor: [0, 2, 4, 7, 9] };

// ---------------------------------------------------------------- ruído com semente
function noiseGen(seed = 1) { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648 - 1); }

// ---------------------------------------------------------------- filtros (RBJ biquad)
export class Biquad {
  constructor(type = 'lowpass', f = 1000, q = 0.707, gainDb = 0) { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(type, f, q, gainDb); }
  set(type, f, q = 0.707, gainDb = 0) {
    f = Math.min(Math.max(f, 10), SR * 0.45);
    const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, gainDb / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'lowpass') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'highpass') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bandpass') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
    else if (type === 'lowshelf' || type === 'highshelf') {
      const sq = 2 * Math.sqrt(A) * al, sg = type === 'lowshelf' ? 1 : -1;
      b0 = A * ((A + 1) - sg * (A - 1) * c + sq); b1 = sg * 2 * A * ((A - 1) - sg * (A + 1) * c); b2 = A * ((A + 1) - sg * (A - 1) * c - sq);
      a0 = (A + 1) + sg * (A - 1) * c + sq; a1 = -sg * 2 * ((A - 1) + sg * (A + 1) * c); a2 = (A + 1) + sg * (A - 1) * c - sq;
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; this.type = type;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y;
  }
}

// ---------------------------------------------------------------- reverb (Freeverb)
class Comb { constructor(n) { this.b = new Float32Array(n); this.i = 0; this.f = 0; } run(x, fb, damp) { const o = this.b[this.i]; this.f = o * (1 - damp) + this.f * damp; this.b[this.i] = x + this.f * fb; this.i = (this.i + 1) % this.b.length; return o; } }
class Allp { constructor(n) { this.b = new Float32Array(n); this.i = 0; } run(x) { const o = this.b[this.i]; this.b[this.i] = x + o * 0.5; this.i = (this.i + 1) % this.b.length; return o - x; } }
function freeverb(L, R, { size = 0.82, damp = 0.35, width = 1 } = {}) {
  const sc = SR / 44100, C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], A = [556, 441, 341, 225];
  const cl = C.map((n) => new Comb(Math.round(n * sc))), cr = C.map((n) => new Comb(Math.round((n + 23) * sc)));
  const al = A.map((n) => new Allp(Math.round(n * sc))), ar = A.map((n) => new Allp(Math.round((n + 23) * sc)));
  const oL = new Float32Array(L.length), oR = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) {
    const x = (L[i] + R[i]) * 0.015;
    let l = 0, r = 0;
    for (let k = 0; k < 8; k++) { l += cl[k].run(x, size, damp); r += cr[k].run(x, size, damp); }
    for (let k = 0; k < 4; k++) { l = al[k].run(l); r = ar[k].run(r); }
    const w1 = width / 2 + 0.5, w2 = (1 - width) / 2;
    oL[i] = l * w1 + r * w2; oR[i] = r * w1 + l * w2;
  }
  return [oL, oR];
}

// ---------------------------------------------------------------- barramento
class Bus {
  constructor(n, o = {}) {
    this.L = new Float32Array(n); this.R = new Float32Array(n);
    Object.assign(this, { gain: 1, reverb: 0, delay: 0, delayBeats: 0.75, duck: 0, lowpass: 0, highpass: 0, width: 1 }, o);
  }
  add(i, v, pan = 0) {
    if (i < 0 || i >= this.L.length) return;
    const a = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
    this.L[i] += v * Math.cos(a) * Math.SQRT2; this.R[i] += v * Math.sin(a) * Math.SQRT2;
  }
}

// ---------------------------------------------------------------- a música
export class Song {
  constructor({ bpm = 120, dur = 15, offset = 0, seed = 7, tail = 2 } = {}) {
    this.bpm = bpm; this.dur = dur; this.offset = offset; this.n = Math.ceil((dur + tail) * SR);
    this.buses = {}; this.kicks = []; this.rand = noiseGen(seed); this.seed = seed;
  }
  get spb() { return 60 / this.bpm; }
  b(beat) { return this.offset + beat * this.spb; }           // batida → segundos
  bar(n) { return this.b(n * 4); }
  bus(name, o = {}) { if (!this.buses[name]) this.buses[name] = new Bus(this.n, o); else Object.assign(this.buses[name], o); return this.buses[name]; }
  _bus(b) { return typeof b === 'string' ? this.bus(b) : b; }

  // dispara um instrumento ou efeito pelo nome, em t segundos
  hit(bus, inst, t, o = {}) {
    const fn = this[inst] || this['_' + inst];
    if (!fn) throw new Error('instrumento/efeito desconhecido: ' + inst);
    fn.call(this, this._bus(bus), t, o);
  }

  // sequenciador em semicolcheias: 16 passos por compasso. x=batida X=acento o=fantasma .=pausa
  seq(bus, inst, steps, { from = 0, bars = 1, gain = 1, swing = 0, skip = [], ...o } = {}) {
    steps = steps.replace(/\s|\|/g, '');
    const per = steps.length / 16;                         // aceita padrão de vários compassos
    for (let bar = 0; bar < bars; bar += per) {
      if (skip.includes(bar)) continue;
      [...steps].forEach((ch, i) => {
        if (ch === '.' || ch === '-') return;
        const v = ch === 'X' ? 1.25 : ch === 'o' ? 0.55 : 1;
        const sw = i % 2 === 1 ? swing * this.spb / 4 : 0;
        const t = this.b((from + bar) * 4 + i / 4) + sw;
        if (t < this.dur + 1) this.hit(bus, inst, t, { ...o, gain: gain * v });
      });
    }
  }
  // notas: [[batida, nota, duraçãoEmBatidas, vel], ...]
  play(bus, inst, notes, o = {}) { for (const [bt, n, len = 1, vel = 1] of notes) this.hit(bus, inst, this.b(bt), { ...o, note: n, len: len * this.spb, gain: (o.gain ?? 1) * vel }); }
  // acordes em loop
  chords(bus, inst, prog, { from = 0, bars = 4, beatsEach = 4, oct = 3, ...o } = {}) {
    let bt = from * 4, k = 0;
    while (bt < (from + bars) * 4) {
      for (const n of chord(prog[k % prog.length], oct)) this.hit(bus, inst, this.b(bt), { ...o, note: n, len: beatsEach * this.spb });
      bt += beatsEach; k++;
    }
  }
  // arpejo de um acorde por vez: padrão de índices ('0123' / '0121'), em semicolcheias
  arp(bus, inst, prog, { from = 0, bars = 4, beatsEach = 4, oct = 4, pattern = '0123', rate = 0.5, ...o } = {}) {
    let bt = from * 4, k = 0, step = 0;
    while (bt < (from + bars) * 4) {
      const ns = chord(prog[Math.floor(k / (beatsEach / rate)) % prog.length], oct);
      const idx = Number(pattern[step % pattern.length]);
      this.hit(bus, inst, this.b(bt), { ...o, note: ns[idx % ns.length] + 12 * Math.floor(idx / ns.length), len: rate * this.spb * 0.9 });
      bt += rate; k++; step++;
    }
  }
  // efeitos sonoros: [{t, type, ...opções}]
  sfx(bus, cues) { for (const c of cues) this.hit(bus, c.type, c.t, c); }

  // ============================================================ bateria
  kick(bus, t, { gain = 1, pitch = 48, punch = 1, decay = 0.42, click = 0.5 } = {}) {
    this.kicks.push(t);
    const i0 = Math.round(t * SR), n = Math.round(decay * 2.5 * SR), rnd = noiseGen(this.seed + i0);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const s = i / SR, f = pitch + pitch * 3.2 * punch * Math.exp(-s * 38);
      ph += TAU * f / SR;
      const amp = Math.exp(-s / decay * 2.4);
      let v = Math.tanh(Math.sin(ph) * amp * 1.8) * 0.9;
      if (s < 0.004) v += rnd() * click * (1 - s / 0.004) * 0.5;
      bus.add(i0 + i, v * gain);
    }
  }
  snare(bus, t, { gain = 1, tone = 185, decay = 0.17, snap = 1 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.45 * SR), rnd = noiseGen(this.seed + i0 * 3);
    const hp = new Biquad('highpass', 1200, 0.7), bp = new Biquad('peak', 4000, 1, 4);
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      const body = Math.sin(TAU * tone * s * (1 + 0.4 * Math.exp(-s * 60))) * Math.exp(-s * 28) * 0.55;
      const nz = bp.run(hp.run(rnd())) * Math.exp(-s / decay * 2.2) * 0.6 * snap;
      bus.add(i0 + i, Math.tanh((body + nz) * 1.3) * gain * 0.8);
    }
  }
  clap(bus, t, { gain = 1, decay = 0.16 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.4 * SR), rnd = noiseGen(this.seed + i0 * 5);
    const bp = new Biquad('bandpass', 1400, 1.4);
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      let env = Math.exp(-s / decay * 2.5);
      for (const o of [0, 0.011, 0.022]) if (s >= o && s < o + 0.009) env = Math.max(env, Math.exp(-(s - o) * 260));
      bus.add(i0 + i, bp.run(rnd()) * env * gain * 2.2, (i % 2 ? 0.08 : -0.08));
    }
  }
  hat(bus, t, { gain = 1, decay = 0.045, open = false, pan = 0.25, tone = 7500 } = {}) {
    const d = open ? 0.28 : decay;
    const i0 = Math.round(t * SR), n = Math.round(d * 4 * SR), rnd = noiseGen(this.seed + i0 * 7);
    const hp = new Biquad('highpass', tone, 0.8), pk = new Biquad('peak', 10000, 1.2, 5);
    for (let i = 0; i < n; i++) { const s = i / SR; bus.add(i0 + i, pk.run(hp.run(rnd())) * Math.exp(-s / d * 2.3) * gain * 0.32, pan); }
  }
  openhat(bus, t, o = {}) { this.hat(bus, t, { ...o, open: true }); }
  rim(bus, t, { gain = 1 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.06 * SR);
    for (let i = 0; i < n; i++) { const s = i / SR; bus.add(i0 + i, (Math.sin(TAU * 1700 * s) + 0.5 * Math.sin(TAU * 820 * s)) * Math.exp(-s * 90) * gain * 0.35, -0.2); }
  }
  tom(bus, t, { gain = 1, pitch = 110 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.5 * SR); let ph = 0;
    for (let i = 0; i < n; i++) { const s = i / SR; ph += TAU * pitch * (1 + 0.6 * Math.exp(-s * 25)) / SR; bus.add(i0 + i, Math.sin(ph) * Math.exp(-s * 8) * gain * 0.7); }
  }

  // ============================================================ tonais
  // baixo: serra + sub, filtro com envelope
  bass(bus, t, { note = 'A1', len = 0.4, gain = 1, cutoff = 900, env = 1800, res = 1.1, glide = 0 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 0.12) * SR);
    const lp = new Biquad('lowpass', cutoff, res); let ph = 0, ps = 0;
    for (let i = 0; i < n; i++) {
      const s = i / SR, rel = s > len ? Math.exp(-(s - len) * 40) : 1;
      if (i % 16 === 0) lp.set('lowpass', cutoff + env * Math.exp(-s * 14), res);
      const ff = glide ? f * (1 + glide * Math.exp(-s * 30)) : f;
      ph = (ph + ff / SR) % 1; ps += TAU * ff / SR;
      const saw = 2 * ph - 1;
      const v = lp.run(saw) * 0.5 + Math.sin(ps) * 0.55;
      bus.add(i0 + i, Math.tanh(v * 1.4) * Math.min(1, s * 400) * rel * gain * 0.7);
    }
  }
  // 808 / sub longo com saturação
  sub(bus, t, { note = 'A1', len = 0.8, gain = 1, drive = 1.6 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 0.2) * SR); let ph = 0;
    for (let i = 0; i < n; i++) {
      const s = i / SR; ph += TAU * f * (1 + 0.5 * Math.exp(-s * 40)) / SR;
      const env = Math.exp(-s / (len + 0.1) * 1.5) * (s > len ? Math.exp(-(s - len) * 25) : 1);
      bus.add(i0 + i, Math.tanh(Math.sin(ph) * drive) * env * gain * 0.75);
    }
  }
  // pluck: Karplus-Strong (corda), brilhante e orgânico
  pluck(bus, t, { note = 'A4', len = 0.6, gain = 1, bright = 0.5, pan = 0, decay = 0.996 } = {}) {
    const f = hz(note), N = Math.max(2, Math.round(SR / f)), buf = new Float32Array(N), rnd = noiseGen(this.seed + Math.round(t * 1000) + N);
    for (let k = 0; k < N; k++) buf[k] = rnd();
    const lp = new Biquad('lowpass', 1500 + bright * 7000, 0.6);
    const i0 = Math.round(t * SR), n = Math.round((len + 1.2) * SR); let p = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const s = i / SR, cur = buf[p];
      const nx = buf[(p + 1) % N];
      buf[p] = (cur + nx) * 0.5 * decay;
      p = (p + 1) % N;
      const rel = s > len ? Math.exp(-(s - len) * 6) : 1;
      bus.add(i0 + i, lp.run(cur * 0.7 + prev * 0.3) * rel * gain * 0.6, pan);
      prev = cur;
    }
  }
  // piano elétrico FM (tipo Rhodes/DX)
  keys(bus, t, { note = 'C4', len = 1, gain = 1, pan = 0, bell = 1 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 1) * SR);
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      const idx = (1.6 * bell) * Math.exp(-s * 5) + 0.25;
      const mod = Math.sin(TAU * f * s) * idx + Math.sin(TAU * f * 14 * s) * 0.15 * Math.exp(-s * 40) * bell;
      const env = Math.exp(-s * 1.6) * (s > len ? Math.exp(-(s - len) * 9) : 1) * Math.min(1, s * 300);
      const trem = 1 + 0.06 * Math.sin(TAU * 4.5 * s);
      bus.add(i0 + i, Math.sin(TAU * f * s + mod) * env * trem * gain * 0.28, pan + 0.15 * Math.sin(TAU * 4.5 * s));
    }
  }
  // pad: 5 serras desafinadas, abertas no estéreo, filtro que respira
  pad(bus, t, { note = 'A3', len = 4, gain = 1, attack = 0.5, release = 1.2, cutoff = 1600, detune = 12, wobble = 0.25 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + release) * SR);
    const V = [-1, -0.5, 0, 0.5, 1];
    const ph = V.map((_, k) => (k * 0.37) % 1), fl = V.map(() => new Biquad('lowpass', cutoff, 0.6));
    for (let i = 0; i < n; i++) {
      const s = i / SR;
      const env = Math.min(1, s / attack) * (s > len ? Math.exp(-(s - len) / release * 3) : 1);
      if (i % 32 === 0) { const c = cutoff * (1 + wobble * Math.sin(TAU * 0.25 * s)); fl.forEach((q) => q.set('lowpass', c, 0.6)); }
      V.forEach((d, k) => {
        ph[k] = (ph[k] + (f * Math.pow(2, (d * detune) / 1200)) / SR) % 1;
        bus.add(i0 + i, fl[k].run(2 * ph[k] - 1) * env * gain * 0.06, d * 0.8);
      });
    }
  }
  // piano: parciais com inarmonicidade, cada uma decai no seu ritmo
  piano(bus, t, { note = 'C4', len = 1.5, gain = 1, pan = 0 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 1.5) * SR), B = 0.0004, rnd = noiseGen(this.seed + i0);
    const parts = Array.from({ length: 10 }, (_, k) => { const m = k + 1; return { f: f * m * Math.sqrt(1 + B * m * m), a: 1 / Math.pow(m, 1.15) * (m === 1 ? 1 : 0.7), d: 1.2 + m * 0.9 + f / 500 }; })
      .filter((p) => p.f < SR * 0.45);
    for (let i = 0; i < n; i++) {
      const s = i / SR; let v = 0;
      for (const p of parts) v += Math.sin(TAU * p.f * s) * p.a * Math.exp(-s * p.d);
      const rel = s > len ? Math.exp(-(s - len) * 8) : 1;
      if (s < 0.01) v += rnd() * 0.25 * (1 - s / 0.01);
      bus.add(i0 + i, v * rel * Math.min(1, s * 800) * gain * 0.18, pan);
    }
  }
  bell(bus, t, { note = 'E6', len = 1.5, gain = 1, pan = 0 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 1) * SR);
    for (let i = 0; i < n; i++) {
      const s = i / SR, idx = 3 * Math.exp(-s * 3);
      bus.add(i0 + i, Math.sin(TAU * f * s + Math.sin(TAU * f * 3.5 * s) * idx) * Math.exp(-s * 2.2) * gain * 0.2, pan);
    }
  }
  // lead: serra quadrada com vibrato atrasado
  lead(bus, t, { note = 'A4', len = 0.5, gain = 1, pan = 0, cutoff = 2800 } = {}) {
    const f = hz(note), i0 = Math.round(t * SR), n = Math.round((len + 0.3) * SR), lp = new Biquad('lowpass', cutoff, 0.9); let a = 0, b = 0.25;
    for (let i = 0; i < n; i++) {
      const s = i / SR, vib = 1 + 0.006 * Math.sin(TAU * 5.5 * s) * Math.min(1, Math.max(0, s - 0.15) * 4);
      a = (a + f * vib / SR) % 1; b = (b + f * vib * 1.004 / SR) % 1;
      const env = Math.min(1, s * 120) * (s > len ? Math.exp(-(s - len) * 18) : 1) * (0.8 + 0.2 * Math.exp(-s * 6));
      bus.add(i0 + i, lp.run((2 * a - 1) * 0.5 + (b < 0.5 ? 0.4 : -0.4)) * env * gain * 0.22, pan);
    }
  }

  // ============================================================ efeitos de UI e transição
  // whoosh: ruído com filtro varrendo e pan atravessando. t = instante central do corte
  whoosh(bus, t, { gain = 1, dur = 0.5, from = 250, to = 3500, pan = 0.7 } = {}) {
    const i0 = Math.round((t - dur * 0.6) * SR), n = Math.round(dur * SR), rnd = noiseGen(this.seed + i0), bp = new Biquad('bandpass', from, 1.2);
    for (let i = 0; i < n; i++) {
      const p = i / n;
      if (i % 16 === 0) bp.set('bandpass', from * Math.pow(to / from, p), 1.2);
      const env = Math.pow(Math.sin(Math.PI * Math.pow(p, 0.8)), 1.6);
      bus.add(i0 + i, bp.run(rnd()) * env * gain * 1.6, -pan + 2 * pan * p);
    }
  }
  swoosh(bus, t, o = {}) { this.whoosh(bus, t, { dur: 0.22, from: 900, to: 6000, pan: 0.4, gain: 0.7, ...o }); }
  // riser: termina em t (o momento do impacto)
  riser(bus, t, { gain = 1, dur = 2, pan = 0 } = {}) {
    const i0 = Math.round((t - dur) * SR), n = Math.round(dur * SR), rnd = noiseGen(this.seed + i0 * 11), hp = new Biquad('highpass', 300, 0.9); let ph = 0;
    for (let i = 0; i < n; i++) {
      const p = i / n;
      if (i % 16 === 0) hp.set('highpass', 300 * Math.pow(25, p), 0.9);
      ph = (ph + (180 * Math.pow(4, p)) / SR) % 1;
      const env = Math.pow(p, 2.2) * (p > 0.97 ? (1 - p) / 0.03 : 1);
      bus.add(i0 + i, (hp.run(rnd()) * 0.8 + (2 * ph - 1) * 0.12) * env * gain, pan);
    }
  }
  impact(bus, t, { gain = 1, pitch = 70 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(2.2 * SR), rnd = noiseGen(this.seed + i0 * 13), lp = new Biquad('lowpass', 3000, 0.7); let ph = 0;
    for (let i = 0; i < n; i++) {
      const s = i / SR; ph += TAU * pitch * (0.45 + 0.9 * Math.exp(-s * 6)) / SR;
      if (i % 32 === 0) lp.set('lowpass', 300 + 4000 * Math.exp(-s * 10), 0.7);
      const v = Math.tanh(Math.sin(ph) * 2) * Math.exp(-s * 1.8) * 0.8 + lp.run(rnd()) * Math.exp(-s * 5) * 0.6;
      bus.add(i0 + i, v * gain);
    }
  }
  boom(bus, t, o = {}) { this.impact(bus, t, { pitch: 45, ...o }); }
  thump(bus, t, { gain = 1 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.5 * SR);
    for (let i = 0; i < n; i++) { const s = i / SR; bus.add(i0 + i, Math.sin(TAU * (90 - 60 * s) * s) * Math.exp(-s * 9) * gain * 0.9); }
  }
  click(bus, t, { gain = 1, pan = 0, tone = 1800 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.05 * SR), rnd = noiseGen(this.seed + i0);
    for (let i = 0; i < n; i++) { const s = i / SR; bus.add(i0 + i, (Math.sin(TAU * tone * s) * Math.exp(-s * 90) * 0.5 + rnd() * Math.exp(-s * 900) * 0.4) * gain, pan); }
  }
  pop(bus, t, { gain = 1, pan = 0, pitch = 600 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.15 * SR); let ph = 0;
    for (let i = 0; i < n; i++) { const s = i / SR; ph += TAU * (pitch + pitch * 1.6 * Math.min(1, s * 12)) / SR; bus.add(i0 + i, Math.sin(ph) * Math.exp(-s * 30) * gain * 0.45, pan); }
  }
  tick(bus, t, { gain = 1, pan = 0 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(0.02 * SR);
    for (let i = 0; i < n; i++) { const s = i / SR; bus.add(i0 + i, Math.sin(TAU * 3500 * s) * Math.exp(-s * 300) * gain * 0.3, pan); }
  }
  // digitação: count teclas espaçadas por rate (s), com variação determinística
  type(bus, t, { gain = 1, count = 8, rate = 0.075 } = {}) {
    const r = noiseGen(this.seed + Math.round(t * 1000));
    for (let k = 0; k < count; k++) this.click(bus, t + k * rate + (r() * 0.5) * rate * 0.4, { gain: gain * (0.45 + 0.25 * Math.abs(r())), tone: 2600 + r() * 600, pan: r() * 0.3 });
  }
  ding(bus, t, { gain = 1 } = {}) { this.bell(bus, t, { note: 'E6', gain: gain * 0.9, len: 0.6 }); this.bell(bus, t + 0.09, { note: 'B6', gain: gain * 0.7, len: 0.8 }); }
  success(bus, t, { gain = 1 } = {}) { this.pluck(bus, t, { note: 'C6', gain, bright: 0.8, len: 0.3 }); this.pluck(bus, t + 0.08, { note: 'G6', gain, bright: 0.8, len: 0.6 }); this.bell(bus, t + 0.08, { note: 'G6', gain: gain * 0.4 }); }
  glitch(bus, t, { gain = 1, dur = 0.25 } = {}) {
    const i0 = Math.round(t * SR), n = Math.round(dur * SR), rnd = noiseGen(this.seed + i0); let hold = 0, v = 0;
    for (let i = 0; i < n; i++) { if (hold-- <= 0) { v = rnd() * (Math.abs(rnd()) > 0.6 ? 1 : 0.1); hold = 40 + Math.floor(Math.abs(rnd()) * 900); } bus.add(i0 + i, Math.round(v * 6) / 6 * gain * 0.35, rnd() * 0.5); }
  }
  shimmer(bus, t, { gain = 1, note = 'E6', count = 6 } = {}) { for (let k = 0; k < count; k++) this.bell(bus, t + k * 0.06, { note: midi(note) + [0, 7, 12, 16, 19, 24][k % 6], gain: gain * 0.35 * (1 - k / count), pan: k % 2 ? 0.4 : -0.4 }); }

  // ============================================================ mixagem
  _duckEnv() {
    const env = new Float32Array(this.n).fill(1), rel = 0.16;
    for (const k of this.kicks) {
      const i0 = Math.round(k * SR), m = Math.round(rel * 2.5 * SR);
      for (let i = 0; i < m && i0 + i < this.n; i++) { const s = i / SR; const v = 1 - Math.exp(-s / rel * 2.2) * (s < 0.004 ? s / 0.004 : 1); if (v < env[i0 + i]) env[i0 + i] = v; }
    }
    return env;
  }
  mixdown(names) {
    const L = new Float32Array(this.n), R = new Float32Array(this.n);
    const sendL = new Float32Array(this.n), sendR = new Float32Array(this.n);
    const duck = this._duckEnv(), spb = this.spb;
    for (const name of names) {
      const b = this.buses[name]; if (!b) continue;
      const lpL = b.lowpass ? new Biquad('lowpass', b.lowpass) : null, lpR = b.lowpass ? new Biquad('lowpass', b.lowpass) : null;
      const hpL = b.highpass ? new Biquad('highpass', b.highpass) : null, hpR = b.highpass ? new Biquad('highpass', b.highpass) : null;
      const dN = Math.round(b.delayBeats * spb * SR);
      for (let i = 0; i < this.n; i++) {
        let l = b.L[i], r = b.R[i];
        if (lpL) { l = lpL.run(l); r = lpR.run(r); }
        if (hpL) { l = hpL.run(l); r = hpR.run(r); }
        const g = b.gain * (b.duck ? 1 - b.duck * (1 - duck[i]) : 1);
        l *= g; r *= g;
        L[i] += l; R[i] += r;
        if (b.reverb) { sendL[i] += l * b.reverb; sendR[i] += r * b.reverb; }
        if (b.delay && i + dN < this.n) { L[i + dN] += r * b.delay; R[i + dN] += l * b.delay; } // ping-pong simples
      }
    }
    if (sendL.some((v) => v !== 0)) {
      const hp1 = new Biquad('highpass', 250), hp2 = new Biquad('highpass', 250);
      for (let i = 0; i < this.n; i++) { sendL[i] = hp1.run(sendL[i]); sendR[i] = hp2.run(sendR[i]); }
      const [rL, rR] = freeverb(sendL, sendR);
      for (let i = 0; i < this.n; i++) { L[i] += rL[i] * 1.0; R[i] += rR[i] * 1.0; }
    }
    // saturação suave; só abaixa se passar de -1 dBFS (nunca sobe: os níveis relativos ficam como compostos,
    // a loudness final é feita no mix)
    let peak = 1e-9;
    for (let i = 0; i < this.n; i++) { L[i] = Math.tanh(L[i] * 0.9); R[i] = Math.tanh(R[i] * 0.9); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
    const k = Math.min(1, 0.891 / peak);
    for (let i = 0; i < this.n; i++) { L[i] *= k; R[i] *= k; }
    return [L, R];
  }
  // write({ 'audio/music.wav': ['drums','bass'], 'audio/sfx.wav': ['sfx'] }) — caminhos relativos ao cwd
  write(map) {
    for (const [path, names] of Object.entries(map)) {
      const [L, R] = this.mixdown(names);
      writeWav(path, L, R, Math.ceil(this.dur * SR) + Math.round(0.05 * SR));
      console.log('  ✓', path, `(${names.join(', ')})`);
    }
  }
}

export function writeWav(path, L, R, frames = L.length) {
  frames = Math.min(frames, L.length);
  const b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + frames * 4, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4);
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, b);
}
