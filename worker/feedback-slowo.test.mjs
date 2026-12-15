// Słowo z twarzy /jaskinia/ (twarz/jaskinia/55-feedback.js, R2 15 XII 2026): adres przyrządu w oku słowa nie niesie
// zapytania ani skrótu, bo słowa w domu czyta każdy gość. 55-feedback.js to zwykły skrypt sklejany w jaskinia.js, więc
// sprawdzian wycina z niego samą funkcję i woła ją w Node.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zrodlo = readFileSync(new URL('../twarz/jaskinia/55-feedback.js', import.meta.url), 'utf8');
const m = /function adresBezSekretow\(a\) \{[\s\S]*?\n\}/.exec(zrodlo);
const adresBezSekretow = m ? new Function(`${m[0]}; return adresBezSekretow;`)() : null;

test('FS1. adres przyrządu w słowie traci zapytanie i skrót (token z adresu nie staje się jawny w domu)', () => {
  assert.ok(adresBezSekretow, 'funkcja adresBezSekretow jest w 55-feedback.js');
  assert.equal(adresBezSekretow('https://lab.example/gra/?token=tajne&x=1'), 'https://lab.example/gra/');
  assert.equal(adresBezSekretow('https://lab.example/gra#klucz=tajne'), 'https://lab.example/gra');
  assert.equal(adresBezSekretow('https://lab.example/a?b#c'), 'https://lab.example/a');
  assert.equal(adresBezSekretow('https://lab.example/czysty'), 'https://lab.example/czysty');
  assert.equal(adresBezSekretow('?tylko-zapytanie'), null);
  assert.equal(adresBezSekretow(null), null);
  assert.equal(adresBezSekretow(''), null);
});

test('FS2. oko słowa bierze adres przyrządu tylko przez adresBezSekretow (także wynik liveAdres)', () => {
  const wiersz = zrodlo.split('\n').find((w) => /przyrzad: ctx\.przyrzad\.nazwa \|\|/.test(w)) || '';
  assert.match(wiersz, /adresBezSekretow\(/);
  assert.doesNotMatch(wiersz, /\|\| ctx\.przyrzad\.adres \|\|/);
});
