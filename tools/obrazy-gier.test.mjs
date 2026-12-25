// Obrazy gier (twarz/app.js, OBRAZ_GRY): każda pozycja ma na dysku kadr i film, w rozmiarze, który da się wysłać na telefon. Film bez wpisu to plik zgubiony.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const korzen = fileURLToPath(new URL('../', import.meta.url)), katalog = korzen + 'public/obrazy/gry/';
const zrodlo = readFileSync(korzen + 'twarz/app.js', 'utf8'), blok = /const OBRAZ_GRY = (\{[\s\S]*?\n\});/.exec(zrodlo);
const spis = new Function('return ' + blok[1])();

test('każda gra ze spisu ma kadr do 60 KB i film do 400 KB, a plik bez wpisu nie leży', () => {
  assert.ok(Object.keys(spis).length >= 10);
  for (const [gra, [plik, co]] of Object.entries(spis)) {
    assert.match(plik, /^[a-z0-9-]+$/, gra);
    assert.ok(co && co.length < 80, `${gra}: mówi, co widać na obrazie`);
    assert.ok(statSync(katalog + plik + '.webp').size < 60 * 1024, `${gra}: kadr`);
    assert.ok(statSync(katalog + plik + '.avif').size < 400 * 1024, `${gra}: film`);
  }
  const znane = new Set(Object.values(spis).flatMap(([p]) => [p + '.webp', p + '.avif']));
  assert.deepEqual(readdirSync(katalog).filter((p) => !znane.has(p)), []);
});

// „Co nowego” (twarz/jaskinia/57d-co-nowego.js, NOWE_TU): wpis bez obrazu, obraz bez wpisu albo link donikąd nie przejdą
test('każda nowość samej Jaskini ma obraz, zdanie i drogę do ręki', () => {
  const kat = korzen + 'public/obrazy/nowe/', kod = readFileSync(korzen + 'twarz/jaskinia/57d-co-nowego.js', 'utf8'), lista = new Function('return ' + /const NOWE_TU = (\[[\s\S]*?\n\]);/.exec(kod)[1])(), znane = new Set();
  assert.equal(new Set(lista.map((n) => n.id)).size, lista.length);
  for (const n of lista) {
    assert.ok(Number.isFinite(Date.parse(n.kiedy)) && /[+-]\d\d:\d\d$/.test(n.kiedy), n.id + ': chwila ze strefą'); assert.ok(n.kto && n.co.length < 40 && n.zdanie.length > 30 && n.zdanie.length < 240, n.id + ': nazwa i jedno zdanie'); assert.match(n.link, /^(#[a-z-]+(~[a-z0-9-]+)?|\/\S*)$/, n.id);
    assert.match(n.obraz, /^[a-z0-9-]+$/); znane.add(n.obraz + '.webp'); assert.ok(statSync(kat + n.obraz + '.webp').size < 60 * 1024, n.id + ': kadr do 60 KB');
    if (n.film) { znane.add(n.obraz + '.avif'); assert.ok(statSync(kat + n.obraz + '.avif').size < 400 * 1024, n.id + ': film do 400 KB'); }
  }
  assert.deepEqual(readdirSync(kat).filter((p) => !znane.has(p)), []);
});
