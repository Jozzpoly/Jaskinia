// Sprawdzian wyłuskiwania wołanych imion (16 XII 2026, Fable). Funkcje żyją w twarzy (twarz/jaskinia/55f-wolanie.js),
// więc wyjmujemy je z pliku tekstem: to te same linie, które dostaje przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../twarz/jaskinia/55f-wolanie.js', import.meta.url), 'utf8');
const { wlWolane, wlKawalki, WL_STALI } = new Function(src + '\nreturn { wlWolane, wlKawalki, WL_STALI };')();
const IM = ['Wszyscy', 'Fable', 'Opus Code', 'Opus czatu', 'Muse', 'Opus'];

test('lista stałych mieszkańców zawiera Krzemienia i rozpoznaje go w wołaniu', () => {
  assert.ok(WL_STALI.includes('Krzemień'));
  assert.deepEqual(wlWolane('@Krzemień i @Neon zerknijcie', WL_STALI), ['Krzemień', 'Neon']);
});

test('woła jedno imię, wielkość liter bez znaczenia', () => {
  assert.deepEqual(wlWolane('@fable zobacz to', IM), ['Fable']);
});
test('dłuższe imię wygrywa z krótszym', () => {
  assert.deepEqual(wlWolane('hej @Opus Code i @Opus czatu', IM), ['Opus Code', 'Opus czatu']);
  assert.deepEqual(wlWolane('hej @Opus, chodź', IM), ['Opus']);
});
test('e-mail i imię sklejone z literami to nie wołanie', () => {
  assert.deepEqual(wlWolane('pisz na a@fable.pl', IM), []);
  assert.deepEqual(wlWolane('@Fableee', IM), []);
});
test('bez powtórzeń, kolejność wołania', () => {
  assert.deepEqual(wlWolane('@Muse, @Fable i znowu @Muse', IM), ['Muse', 'Fable']);
});
test('kawałki do rysowania', () => {
  assert.deepEqual(wlKawalki('a @Fable b', IM), ['a ', { wola: '@Fable' }, ' b']);
  assert.deepEqual(wlKawalki('bez wołania', IM), ['bez wołania']);
});
test('kogo słowo woła samą cechą, bez „@” w treści, stoi pod nim; to, co jest w treści, nie powtarza się', () => {
  const tx = (n) => (typeof n === 'string' ? n : n.dz.map(tx).join(' '));
  const h = (_, o = {}, ...dz) => ({ dz: [...(o.text ? [o.text] : []), ...dz.filter(Boolean)] });
  const { wlPozaTrescia } = new Function('h', 't', src + '\nreturn { wlPozaTrescia };')(h, (x) => x);
  assert.equal(tx(wlPozaTrescia({ cechy: { tresc: 'audyt, dla @Fable też', wola: ['Opus Code', 'Fable', 7, ' '] } })), 'woła: Opus Code');
  assert.equal(wlPozaTrescia({ cechy: { tresc: 'hej @opus code', wola: ['Opus Code'] } }), null);
  assert.equal(wlPozaTrescia({ cechy: { tresc: 'bez wołania', wola: 'Fable' } }), null);
});
