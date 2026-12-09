// timing.js — demo-farol, "Um número só": um elemento que nunca corta (número → cartão → painel → celular → marca).
// 126 BPM: batida 0,476 s, compasso 1,905 s. 14,5 compassos = 27,6 s. Momentos presos às palavras de audio/words.json
// (rascunho Kokoro; quando o take da ElevenLabs entrar, reajuste os K pelas palavras novas).
import { Beats } from '../../engine/motion.js';

export const BPM = 126;
export const B = new Beats(BPM, 0);
export const DUR = B.bar(14.5);

// campo de cor + UI branca + um acento
export const PAL = {
  cobalt: '#2335F0', cobaltDk: '#1726C4', cream: '#F2EDE3', ink: '#15161C', ink2: '#3C3F4A', muted: '#80838F',
  line: '#E8E4DC', soft: '#F6F4EF', white: '#FFFFFF', accent: '#FF6A2B', accentSoft: '#FFE6DA', up: '#1F9D6B',
};

// ---------------------------------------------------------------- momentos (segundos absolutos)
export const K = {
  // 1 gancho: o número conta ("Quanto a sua empresa faturou ontem?")
  count0: 0.12, count1: 1.95,
  // 2 o número vira cartão ("Com o Farol"), nascem mais 3 ("todos os números"), o painel cresce em volta ("painel só")
  card: B.bar(1.5), cards: B.bar(2), win: B.bar(2.5),
  // 3 gráfico de 30 dias ("Receita dos últimos doze meses?"), clique em 12 meses ("Um clique.")
  chart: B.bar(3.5), curIn: 8.2, click12: 9.66,
  // 4 pergunta ("Pergunte do seu jeito…"): clique na barra, digita, enter; a resposta acende março ("A resposta aparece…")
  askClick: 12.32, type0: 12.55, type1: 14.55, enter: 14.8, zoom: 15.05, mar: 15.3, callout: 15.85,
  // 5 celular ("E quando a meta bate, o aviso chega na hora.")
  phone: B.bar(10), notif: 20.3,
  // 6 marca ("Farol. Seus números, acesos.") e assinatura do estúdio
  logo: B.bar(12), word: 23.0, beam: 24.34, sign: B.bar(13),
};
export const QUESTION = 'Por que o churn subiu em março?';

// trechos (nomes pro player e pras folhas de quadros)
export const PHASES = [
  ['gancho', 0, K.card], ['cartões', K.card, K.win], ['painel', K.win, K.chart], ['gráfico', K.chart, B.bar(6.5)],
  ['pergunta', B.bar(6.5), K.phone], ['celular', K.phone, K.logo], ['marca', K.logo, K.sign], ['assinatura', K.sign, DUR],
];

// ---------------------------------------------------------------- dados de demo (fictícios e coerentes entre si)
// 12.840 clientes × R$ 112,90 ≈ R$ 1,45 mi/mês ≈ R$ 48 mil/dia; semana ≈ R$ 338 mil
export const CARDS = [
  { label: 'Receita · ontem', value: 'R$ 48.320', delta: '+12,4%' },
  { label: 'Clientes ativos', value: '12.840', delta: '+386' },
  { label: 'Ticket médio', value: 'R$ 112,90', delta: '+2,1%' },
  { label: 'Churn do mês', value: '2,1%', delta: '−0,4 pp', down: true },   // caiu = bom: verde com seta pra baixo
];
export const REVENUE = 48320;
// 30 dias de receita diária (R$ mil): fim de semana mais fraco, terminando em 48,3
export const DAYS30 = Array.from({ length: 30 }, (_, i) => {
  const wk = [1, 1.015, 1.03, 1.02, 1.04, 0.93, 0.91][(i + 3) % 7];
  return (40.8 + i * 0.24 + 1.1 * Math.sin(i * 0.45)) * wk;
}).map((v, i, a) => (i === a.length - 1 ? 48.32 : v));
// 12 meses de receita mensal (R$ mil): março afunda (o churn do reajuste) e volta
export const MONTHS = [
  ['jan', 1180], ['fev', 1226], ['mar', 1094], ['abr', 1152], ['mai', 1238], ['jun', 1287],
  ['jul', 1321], ['ago', 1309], ['set', 1372], ['out', 1418], ['nov', 1449], ['dez', 1466],
];
export const MAR = 2;

// ---------------------------------------------------------------- efeitos sonoros (tempo absoluto)
export const CUES = [
  { t: 0.0, type: 'impact', gain: 0.7 },
  { t: K.count0 + 0.05, type: 'type', count: 18, rate: 0.095, gain: 0.35 },
  { t: K.count1, type: 'pop', gain: 0.6, pitch: 880 },
  { t: K.card, type: 'whoosh', gain: 0.6, dur: 0.4 },
  { t: K.cards, type: 'pop', gain: 0.5 }, { t: K.cards + 0.1, type: 'pop', gain: 0.45, pitch: 680 },
  { t: K.cards + 0.2, type: 'pop', gain: 0.4, pitch: 760 },
  { t: K.win, type: 'whoosh', gain: 0.7 },
  { t: K.chart, type: 'swoosh', gain: 0.6 },
  { t: K.click12, type: 'click', gain: 0.9 },
  { t: K.click12 + 0.08, type: 'swoosh', gain: 0.45 },
  { t: K.askClick, type: 'click', gain: 0.8 },
  { t: K.type0, type: 'type', count: QUESTION.length, rate: (K.type1 - K.type0) / QUESTION.length, gain: 0.5 },
  { t: K.enter, type: 'click', gain: 0.9, tone: 1300 },
  { t: K.mar, type: 'shimmer', gain: 0.5 },
  { t: K.callout, type: 'pop', gain: 0.55 },
  { t: K.phone, type: 'whoosh', gain: 0.7 },
  { t: K.notif, type: 'success', gain: 0.7 },
  { t: K.logo, type: 'riser', dur: 1.0, gain: 0.4 },
  { t: K.logo, type: 'impact', gain: 0.85 },
  { t: K.beam, type: 'shimmer', gain: 0.6 },
  { t: K.sign, type: 'swoosh', gain: 0.4 },
];
