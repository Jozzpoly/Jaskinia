// Wyspa, od której się zaczyna: kilka ruchów agenta, a nie generator. Leżą na tej samej liście co ruchy Jozza, więc każdy da się złapać, przesunąć i wyrzucić.
import { zapiszDroge } from './ruchy.mjs';
const m = 32, r = (id, co, prom, sila, d, x = {}) => ({ id, co, v: 1, r: Math.round(prom * m), m: Math.round(sila * m), kto: 'Opus czatu', t: zapiszDroge(d.flatMap(([a, b, n]) => [a * m, b * m, n])), ...x });
export const STARTOWE = [
  r('o1', 'gora', 27, 2.0, [[58, 66, 7], [66, 62, 6], [74, 68, 4]]), r('o2', 'gora', 11, 3.2, [[52, 56, 6], [57, 53, 5], [62, 52, 4]]), r('o3', 'dziko', 10, 3.4, [[53, 55, 7], [59, 52, 5]], { ziarno: 11 }),
  r('o4', 'gora', 9, -2.2, [[80, 58, 6], [73, 61, 6], [67, 62, 4]]), r('o5', 'rowno', 8, 0.5 * 100 / 32, [[63, 72, 9], [69, 74, 7]], { cel: Math.round(10.4 * m), m: 50 }), r('o6', 'gora', 4.2, 3.4, [[91, 80, 16]]), r('o7', 'gora', 3, 2.6, [[96, 74, 12]]),
];
