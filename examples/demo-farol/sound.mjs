// sound.mjs — demo-farol. 126 BPM, na grade do timing.js.
// Gancho só com pad + contador; a batida entra no cartão; para enquanto a pergunta é digitada (a "parada" antes da
// resposta) e volta quando março acende; riser + impacto na marca; acorde aberto na assinatura.
import { writeFileSync, existsSync } from 'node:fs';
import { Song } from '../../tools/audio/synth.mjs';
import { BPM, DUR, CUES, B, K } from './timing.js';

const s = new Song({ bpm: BPM, dur: DUR, seed: 11 });
const bars = Math.ceil(DUR / (4 * s.spb));
const barOf = (t) => B.at(t) / 4;

s.bus('drums', { reverb: 0.05 });
s.bus('bass', { duck: 0.55, gain: 0.85 });
s.bus('pad', { reverb: 0.35, duck: 0.45, gain: 0.7, lowpass: 5200 });
s.bus('keys', { reverb: 0.25, delay: 0.17, duck: 0.3, gain: 0.75 });
s.bus('sfx', { reverb: 0.12 });

const prog = ['Fmaj9', 'Am9', 'Dm9', 'G6'];
const roots = ['F1', 'A1', 'D2', 'G1'];
s.chords('pad', 'pad', prog, { bars, beatsEach: 4, oct: 3, attack: 0.25 });

// janelas de bateria (em compassos): entra no cartão (1,5), para na pergunta (6,5 → 8), para antes da marca (11,5 → 12)
const qStop = barOf(K.type0) | 0, qBack = Math.ceil(barOf(K.mar));
const drumBars = [];
for (let b = 2; b < 12; b++) if (b < qStop || b >= qBack) drumBars.push(b);
for (const b of drumBars) {
  s.seq('drums', 'kick', b % 4 === 3 ? 'x.....x.x...x...' : 'x.....x...x.....', { from: b, bars: 1 });
  s.seq('drums', 'clap', '....x.......x...', { from: b, bars: 1, gain: 0.75 });
  s.seq('drums', 'hat', '..x...x...x.x.x.', { from: b, bars: 1, gain: 0.7 });
}
// meia batida no fim do cartão (1,5 → 2) pra puxar a entrada
s.seq('drums', 'hat', 'x.x.x.x.', { from: 1.5, bars: 0.5, gain: 0.45 });
// na parada da pergunta: só um hat fechado bem baixo segurando o tempo
for (let b = qStop; b < qBack; b++) s.seq('drums', 'hat', 'x...x...x...x...', { from: b, bars: 1, gain: 0.25 });
// marca e assinatura: kick no impacto + um compasso cheio
s.seq('drums', 'kick', 'x.......x.......', { from: 12, bars: 1 });
s.seq('drums', 'clap', '........x.......', { from: 12, bars: 1, gain: 0.6 });

for (let b = 2; b < 13; b++) {
  if (b >= qStop && b < qBack) continue;
  const r = roots[b % 4];
  s.play('bass', 'bass', [[b * 4, r, 0.45], [b * 4 + 1.5, r, 0.3], [b * 4 + 2.5, r, 0.3], [b * 4 + 3, r, 0.45]]);
}
s.arp('keys', 'pluck', prog, { from: 2, bars: qStop - 2, oct: 4, pattern: '0213', rate: 0.5, bright: 0.55, gain: 0.6 });
s.arp('keys', 'pluck', prog, { from: qBack, bars: 12 - qBack, oct: 4, pattern: '0213', rate: 0.5, bright: 0.65, gain: 0.65 });
s.play('keys', 'keys', [[13 * 4, 'F4', 5], [13 * 4, 'A4', 5], [13 * 4, 'C5', 5], [13 * 4, 'E5', 5]]);

s.sfx('sfx', CUES);

const music = existsSync('audio/track.wav') ? {} : { 'audio/music.wav': ['drums', 'bass', 'pad', 'keys'] };
s.write({ ...music, 'audio/sfx.wav': ['sfx'] });
writeFileSync('audio/cues.json', JSON.stringify(CUES));
