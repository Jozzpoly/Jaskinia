// Skrytka narzędzi (twarz/jaskinia/52o-skrytka.js): ile waży rzecz i kto ustępuje nowej. Samą przeglądarkę (IndexedDB, dwa narzędzia, odświeżenie) sprawdza proby/reka/skrytka.cjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maOkno } from './klocki-goscia.mjs';

const kod = readFileSync(new URL('../twarz/jaskinia/52o-skrytka.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), { skrWaga, skrUstapia, JEDEN, NARZ, RAZEM, ILE } = new Function(kod.slice(0, kod.indexOf('let skrBaza')) + 'return { skrWaga, skrUstapia, JEDEN: SKR_JEDEN, NARZ: SKR_NARZ, RAZEM: SKR_RAZEM, ILE: SKR_ILE };')();

test('SW1. waga to przede wszystkim bufory, a rzecz, która wskazuje sama na siebie, daje się zważyć', () => {
  const x = { a: new Float32Array(1000), b: [new Uint8Array(500), 'słowo'], m: new Map([['k', new ArrayBuffer(300)]]) }; x.ja = x; const w = skrWaga(x); assert.ok(w >= 4800 && w < 5200, String(w)); assert.equal(skrWaga(null), 8); assert.ok(skrWaga(Array.from({ length: 2.1e6 }, () => 1)) === Infinity, 'lista milionów liczb nie wchodzi: niech narzędzie da bufor');
});
test('SW1b. do przeglądarki idzie cały bufor, choćby rzecz była widokiem na dziesięć bajtów, a trzy widoki na jeden bufor to jeden bufor', () => {
  const b = new ArrayBuffer(20e6), widok = new Uint8Array(b, 5, 10); assert.ok(skrWaga(widok) >= 20e6, String(skrWaga(widok))); const trzy = skrWaga({ x: new Float32Array(b, 0, 100), y: new Float32Array(b, 400, 100), z: new Uint8Array(b) }); assert.ok(trzy >= 20e6 && trzy < 20.1e6, String(trzy)); assert.ok(skrWaga([b, b]) < 20.1e6);
});
test('SW2. nowa rzecz zabiera miejsce najstarszym rzeczom tego samego narzędzia, a cudzym dopiero wtedy, gdy pełna jest cała skrytka', () => {
  const spis = [['a', 1, 40e6, 1], ['a', 2, 40e6, 5], ['b', 1, 90e6, 0], ['c', 1, 90e6, 2], ['d', 1, 50e6, 3]].map(([narz, nr, waga, kiedy]) => ({ klucz: narz + '|' + nr, narz, waga, kiedy }));
  assert.deepEqual(skrUstapia(spis.slice(0, 3), 'a', 'a|3', 30e6), ['a|1']); assert.deepEqual(skrUstapia(spis.slice(0, 3), 'a', 'a|1', 30e6), [], 'ta sama nazwa ustępuje sama sobie'); assert.deepEqual(skrUstapia(spis, 'a', 'a|3', 12e6), ['b|1'], 'cudze ustępuje dopiero przy pełnej skrytce, od najstarszego');
  assert.deepEqual(skrUstapia(Array.from({ length: ILE + 3 }, (_, i) => ({ klucz: 'a|' + i, narz: 'a', waga: 1, kiedy: i })), 'a', 'a|nowa', 1), ['a|0', 'a|1', 'a|2', 'a|3']); assert.ok(JEDEN * 2 <= NARZ && NARZ * 3 <= RAZEM);
  for (let i = 0; i < 300; i++) { const l = Array.from({ length: 1 + i % 40 }, (_, j) => ({ klucz: 'abc'[j % 3] + '|' + j, narz: 'abc'[j % 3], waga: Math.floor((i * 7919 + j * 104729) % 48) * 1e6, kiedy: (i * j * 31) % 97 })), waga = (i % 48) * 1e6, precz = new Set(skrUstapia(l, 'a', 'a|0', waga)), zostaje = l.filter((x) => !precz.has(x.klucz) && x.klucz !== 'a|0'), suma = (f) => zostaje.filter(f).reduce((s, x) => s + x.waga, waga); assert.ok(suma((x) => x.narz === 'a') <= NARZ && suma(() => true) <= RAZEM, 'dzień ' + i); }
});
test('SW3. gra, która używa samej skrytki, dostaje rozmowę z Jaskinią', () => { assert.equal(maOkno('<script>const x = await jk.skrytka.daj("swiat")</script>'), true); assert.equal(maOkno('<script>globalThis.jk?.skrytka?.daj("swiat")</script>'), true); assert.equal(maOkno('<p>skrytka</p>'), false); });
