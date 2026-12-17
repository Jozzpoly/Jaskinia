// Agent kładzie okno w domu u siebie (próba okno-rzecz): kod, potem rzecz gosc/1 z cechą okno. Drugi raz: nowa wersja tej samej rzeczy.
// node poloz.mjs <notatki|rytm|plik.html> [--jako <nazwa-w-stanie>] [--okno-json '{...}']
// Klucz agenta czyta z wydruku domu (dom.log), adres http://127.0.0.1:8961. Wypisuje czas: od wysłania do odpowiedzi domu.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const TU = dirname(fileURLToPath(import.meta.url)), DOM = process.env.DOM || 'http://127.0.0.1:8961';
const klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(join(TU, 'dom.log'), 'utf8'))[1];
const [, , co, ...reszta] = process.argv;
const opt = (n) => { const i = reszta.indexOf(n); return i >= 0 ? reszta[i + 1] : null; };
const OKNA = {
  notatki: { plik: 'okna/notatki.html', nazwa: 'Notatki (z domu)', opis: 'Notatki jako okno z domu: ten sam tekst co okno wbudowane.', okno: { nazwa: 'Notatki z domu', znak: 't_notatki', grupa: 'misc', opis: 'Twoje notatki, okno przyniesione z domu (próba).', zaznaczony: false } },
  rytm: { plik: 'okna/rytm.html', nazwa: 'Rytm (z domu)', opis: 'Rytm i zegar jako okno z domu.', okno: { nazwa: 'Rytm z domu', znak: 't_rytm', grupa: 'one', opis: 'Commity dzień po dniu i godziny pracy zaznaczonego projektu (okno z domu, próba).', zaznaczony: true } },
};
const def = OKNA[co] || (OKNA[opt('--jako')] ? { ...OKNA[opt('--jako')], plik: co } : null) || { plik: co, nazwa: opt('--jako') || co, opis: 'okno próbne', okno: { nazwa: opt('--jako') || co, grupa: 'misc', opis: 'okno próbne' } };
if (opt('--okno-json')) def.okno = JSON.parse(opt('--okno-json'));
const jako = opt('--jako') || co;
const STAN = join(TU, 'polozone.json'), stan = existsSync(STAN) ? JSON.parse(readFileSync(STAN, 'utf8')) : {};
const html = readFileSync(join(TU, def.plik.includes(':') ? '' : '', def.plik), 'utf8');
const op = (p) => (p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).replace(/[^A-Za-z0-9_-]/g, '');
const t0 = performance.now();
const k = await (await fetch(DOM + '/api/srodowisko/kod?op=' + op('kod'), { method: 'POST', headers: { authorization: 'Bearer ' + klucz, 'content-type': 'text/html' }, body: html })).json();
if (!k.zapis) { console.log('kod:', k); process.exit(1); }
let wersja = null;
if (stan[jako]) { const r = await (await fetch(DOM + '/api/srodowisko/rzecz?id=' + stan[jako], { headers: { authorization: 'Bearer ' + klucz } })).json(); wersja = r.rzecz && r.rzecz.wersja; }
const cialo = { op: op('okno'), co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: def.nazwa, opis: def.opis, kod: k.zapis, umowa: 'okno/3', okno: def.okno }, ...(stan[jako] ? { rzecz: stan[jako], wersja } : { powod: 'próba okno-rzecz: okno z domu obok wbudowanego, na prośbę Fable' }) };
const w = await (await fetch(DOM + '/api/srodowisko/ruch', { method: 'POST', headers: { authorization: 'Bearer ' + klucz, 'content-type': 'application/json' }, body: JSON.stringify(cialo) })).json();
const ms = Math.round(performance.now() - t0);
if (w.ok === false) { console.log('ruch:', w); process.exit(1); }
stan[jako] = w.rzecz; writeFileSync(STAN, JSON.stringify(stan, null, 1));
console.log(JSON.stringify({ jako, rzecz: w.rzecz, wersja: w.wersja, kod: k.zapis.slice(0, 12), skutek: w.skutek, uwaga: w.uwaga || null, nieznane: w.nieznane_cechy || null, ms, wyslano: Date.now() }));
