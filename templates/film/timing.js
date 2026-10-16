// timing.js — a fonte única do tempo. A imagem (film.js) e o som (sound.mjs) importam daqui,
// então corte e batida nunca se desencontram. Mude o BPM e tudo acompanha.
import { Beats } from '../../engine/motion.js';

export const BPM = 120;
export const B = new Beats(BPM, 0);          // B.beat(n), B.bar(n) → segundos
export const DUR = B.bar(6);                  // 6 compassos de 4 tempos a 120 BPM = 12 s

// cenas trocam em tempo forte
export const T = {
  hook: [0, B.bar(1)],
  ui: [B.bar(1), B.bar(3.5)],
  grid: [B.bar(3.5), B.bar(4.5)],
  lockup: [B.bar(4.5), DUR],
};

// paleta: um fundo, uma tinta, UM acento
export const PAL = { bg: '#0F0F11', ink: '#F2EFE8', muted: '#8C8880', accent: '#FF5A36', soft: '#2C2C33' };

// momentos do roteiro de UI (segundos dentro da cena ui) — usados pela imagem E pelo som
export const UI = { click: 0.55, loader: 0.62, check: 1.55, card: 2.55 };

// efeitos sonoros no tempo absoluto
export const CUES = [
  { t: 0.0, type: 'impact', gain: 0.8 },
  { t: B.beat(0.5), type: 'swoosh', gain: 0.5 },
  { t: T.ui[0], type: 'whoosh', gain: 0.8 },
  { t: T.ui[0] + UI.click, type: 'click', gain: 1 },
  { t: T.ui[0] + UI.check, type: 'success', gain: 0.8 },
  { t: T.ui[0] + UI.card, type: 'pop', gain: 0.7 },
  { t: T.ui[0] + UI.card + 0.15, type: 'type', count: 7, rate: 0.06, gain: 0.6 },
  { t: T.grid[0], type: 'whoosh', gain: 0.8 },
  { t: T.lockup[0], type: 'riser', dur: 1.0, gain: 0.45 },   // riser termina no t (sobe até o impacto)
  { t: T.lockup[0], type: 'impact', gain: 0.9 },
  { t: T.lockup[0] + 0.6, type: 'shimmer', gain: 0.6 },
];
