// Które napisy twarzy nie mają angielskiej pary (twarz/jaskinia/05-i18n.js). Bez argumentów: ile i gdzie; z `lista`: same napisy, po jednym w wierszu jako JSON, do oddania
// komuś, kto je przetłumaczy (25 XII: 683 zrobił tani pomocnik w trzy minuty).   node tools/angielskie-braki.mjs [lista]
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const T = new URL('../twarz/', import.meta.url), czytaj = (p) => readFileSync(new URL(p, T), 'utf8').replace(/\r\n/g, '\n');
const en = czytaj('jaskinia/05-i18n.js');
export const EN = new Function('return ' + en.slice(en.indexOf('const EN = {') + 'const EN = '.length, en.lastIndexOf('\n};') + 2))();
export function napisyTwarzy() {
  const zrodla = [...readdirSync(new URL('jaskinia', T)).filter((f) => f.endsWith('.js') && !f.startsWith('05-')).map((f) => 'jaskinia/' + f), ...readdirSync(new URL('przestrzen', T)).filter((f) => f.endsWith('.mjs')).map((f) => 'przestrzen/' + f), 'app.js'];
  const brak = new Map(); let ile = 0;
  for (const f of zrodla) for (const m of czytaj(f).matchAll(/(?<![\w.$])t_?\(\s*'((?:[^'\\]|\\.)*)'/g)) { ile++; const k = new Function("return '" + m[1] + "'")(); if (!Object.hasOwn(EN, k)) brak.set(k, f); }
  return { ile, brak };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ile, brak } = napisyTwarzy(); if (process.argv[2] === 'lista') for (const k of brak.keys()) console.log(JSON.stringify(k));
  else { const po = {}; for (const f of brak.values()) po[f] = (po[f] || 0) + 1; console.log(`napisów ${ile}, bez angielskiej pary ${brak.size}`); for (const [f, n] of Object.entries(po).sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(4), f); }
}
