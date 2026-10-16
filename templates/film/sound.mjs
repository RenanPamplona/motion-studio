// sound.mjs — trilha e efeitos, sintetizados na mesma grade do filme (timing.js).
// Roda via tools/sound.sh (cwd = pasta do filme). Se você tiver uma faixa pronta,
// ponha em audio/track.wav: ela substitui a música daqui (os efeitos continuam).
import { writeFileSync, existsSync } from 'node:fs';
import { Song } from '../../tools/audio/synth.mjs';
import { BPM, DUR, CUES } from './timing.js';

const s = new Song({ bpm: BPM, dur: DUR, seed: 3 });
const bars = Math.round(DUR / (4 * s.spb));

s.bus('drums', { reverb: 0.05 });
s.bus('bass', { duck: 0.55, gain: 0.9 });
s.bus('pad', { reverb: 0.35, duck: 0.5, gain: 0.75, lowpass: 5000 });
s.bus('keys', { reverb: 0.25, delay: 0.16, duck: 0.3, gain: 0.8 });
s.bus('sfx', { reverb: 0.12 });

const prog = ['Am9', 'Fmaj9', 'Cmaj7', 'G6'];
const roots = ['A1', 'F1', 'C2', 'G1'];

// compasso 0 = gancho: só pad + impacto. A batida entra no corte pra UI.
s.chords('pad', 'pad', prog, { bars, beatsEach: 4, oct: 3, attack: 0.3 });
s.seq('drums', 'kick', 'x...x...x...x...', { from: 1, bars: bars - 1 });
s.seq('drums', 'hat', '..x...x...x.o.x.', { from: 1, bars: bars - 1, gain: 0.8 });
s.seq('drums', 'clap', '....x.......x...', { from: 2, bars: bars - 2, gain: 0.8 });
s.seq('drums', 'hat', 'x.x.x.x.x.x.x.x.', { from: 3, bars: 1, gain: 0.35 });
for (let b = 1; b < bars; b++) {
  const r = roots[b % 4];
  s.play('bass', 'bass', [[b * 4, r, 0.4], [b * 4 + 1.5, r, 0.4], [b * 4 + 2.5, r, 0.3], [b * 4 + 3, r, 0.4]]);
}
s.arp('keys', 'pluck', prog, { from: 1, bars: bars - 2, oct: 4, pattern: '0123 2130'.replace(/ /g, ''), rate: 0.5, bright: 0.6, gain: 0.7 });
s.play('keys', 'keys', [[(bars - 1) * 4, 'A4', 3], [(bars - 1) * 4, 'E5', 3], [(bars - 1) * 4, 'C5', 3]]);

s.sfx('sfx', CUES);

const music = existsSync('audio/track.wav') ? {} : { 'audio/music.wav': ['drums', 'bass', 'pad', 'keys'] };
s.write({ ...music, 'audio/sfx.wav': ['sfx'] });
writeFileSync('audio/cues.json', JSON.stringify(CUES));
