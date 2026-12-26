// Wyspa, od której się zaczyna: kilkanaście ruchów agenta, a nie generator. Leżą na tej samej liście co ruchy Jozza, więc każdy da się złapać, przesunąć i wyrzucić.
import { zapiszDroge } from './ruchy.mjs';
const m = 32, z = (v) => Math.round(v * m), r = (id, co, prom, sila, d, x = {}) => ({ id, co, v: 1, r: z(prom), m: z(sila), kto: 'Opus czatu', t: zapiszDroge(d.flatMap(([a, b, n]) => [a * m, b * m, n])), ...x }), s = (id, wz, x, y, kat, o) => ({ id, co: 'rzecz', v: 1, wz, x: z(x), z: z(y), kat, ...(o === undefined ? {} : { odm: o }), kto: 'Opus czatu' });
export const STARTOWE = [
  r('o1', 'gora', 27, 2.0, [[58, 66, 7], [66, 62, 6], [74, 68, 4]]), r('o2', 'gora', 11, 3.2, [[52, 56, 6], [57, 53, 5], [62, 52, 4]]), r('o3', 'dziko', 10, 3.4, [[53, 55, 7], [59, 52, 5]], { ziarno: 11 }),
  r('o4', 'gora', 9, -2.2, [[80, 58, 6], [73, 61, 6], [67, 62, 4]]), r('o5', 'rowno', 8, 0, [[63, 72, 9], [69, 74, 7]], { cel: z(10.4), m: 50 }), r('o6', 'gora', 4.2, 3.4, [[91, 80, 16]]), r('o7', 'gora', 3, 2.6, [[96, 74, 12]]),
  r('o8', 'las', 8.5, 0, [[55, 58, 1], [60, 62, 1]], { v: 2, g: 'sosny', m: 74, ziarno: 3 }), r('o9', 'las', 6, 0, [[76, 71, 1]], { g: 'glazy', m: 60, ziarno: 5 }),
  s('o10', 'chata', 66, 71, 12), { ...s('o11', 'dab', 74.5, 74, 0, 1), v: 2 }, s('o16', 'brzozaZ', 57.6, 71.4, 40, 1), s('o17', 'leszczynaZ', 71.8, 67.2, 0, 1), s('o12', 'latarnia', 64.4, 78.4, 0), s('o13', 'strach', 60.2, 76.4, 10), s('o14', 'pomost', 67.4, 84.4, 4), s('o15', 'lodka', 60.5, 83.6, 65),
];
