// Kładzie okno w domu u siebie tą samą drogą co agent: kod, potem rzecz gosc/1 z cechą okno. Drugi raz: nowa wersja tej samej rzeczy.
// node proby/zywa-praca/poloz.mjs <adres domu> <plik z wydrukiem domu (klucz agenta)> <plik.html> "<Nazwa>" ["<opis>"] ["<znak>"]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const [, , DOM, WYDRUK, PLIK, NAZWA, OPIS = 'Okno zrobione w Jaskini.', ZNAK = ''] = process.argv;
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], naglowki = { authorization: 'Bearer ' + klucz };
const STAN = WYDRUK + '.polozone.json', stan = existsSync(STAN) ? JSON.parse(readFileSync(STAN, 'utf8')) : {};
const op = (p) => (p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).replace(/[^A-Za-z0-9_-]/g, '');
const json = async (u, o = {}) => (await fetch(DOM + u, { ...o, headers: { ...naglowki, ...o.headers } })).json();
const t0 = performance.now();
const k = await json('/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { 'content-type': 'text/html' }, body: readFileSync(PLIK, 'utf8') });
if (!k.zapis) { console.log('kod:', k); process.exit(1); }
const byla = stan[NAZWA] ? (await json('/api/srodowisko/rzecz?id=' + stan[NAZWA])).rzecz : null; // dom postawiony od nowa jej nie zna: wtedy to nowa rzecz
const w = await json('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: op('okno'), co: 'poloz', rodzaj: 'gosc/1',
  cechy: { nazwa: NAZWA, opis: OPIS, kod: k.zapis, umowa: 'okno/3', okno: { nazwa: NAZWA, opis: OPIS, grupa: 'tworz', ...(ZNAK ? { znak: ZNAK } : {}) } }, ...(byla ? { rzecz: byla.id, wersja: byla.wersja } : {}) }) });
if (w.ok === false) { console.log('ruch:', w); process.exit(1); }
stan[NAZWA] = w.rzecz; writeFileSync(STAN, JSON.stringify(stan, null, 1));
console.log(JSON.stringify({ okno: NAZWA, rzecz: w.rzecz, wersja: w.wersja, skutek: w.skutek, uwaga: w.uwaga || null, ms: Math.round(performance.now() - t0) }));
