import { test } from 'node:test';
import assert from 'node:assert/strict';
import { werdykt, ciezar } from './sprzataj-galezie.mjs';

const g = (o) => ({ nazwa: 'x/y', wiekGodzin: 1000, nowych: 0, scalonePr: false, otwartePr: false, ...o });

test('SG1 main, lista ZOSTAJA i otwarte zgłoszenie zostają zawsze', () => {
  assert.equal(werdykt(g({ nazwa: 'main' })).co, 'zostaje');
  assert.equal(werdykt(g({ nazwa: 'opus-code/drzwi' })).co, 'zostaje');
  assert.equal(werdykt(g({ otwartePr: true, nowych: 5, wiekGodzin: 9999 })).co, 'zostaje');
});

test('SG2 scalona kasuje się dopiero po 36 godzinach', () => {
  assert.equal(werdykt(g({ wiekGodzin: 35 })).co, 'zostaje');
  assert.equal(werdykt(g({ wiekGodzin: 36 })).co, 'kasuj');
  // scalona zgnieceniem: zmiany są w main pod innym commitem, a zgłoszenie scalono dokładnie z tego
  assert.equal(werdykt(g({ nowych: 4, scalonePr: true })).co, 'kasuj');
});

test('SG3 niescalona praca: po 14 dniach tag archiwum, wcześniej zostaje', () => {
  assert.equal(werdykt(g({ nowych: 3, wiekGodzin: 14 * 24 - 1 })).co, 'zostaje');
  assert.equal(werdykt(g({ nowych: 3, wiekGodzin: 14 * 24 })).co, 'archiwizuj');
});

test('SG4 ciężar dla właściciela: chroniona, pusta i stara; main nigdy', () => {
  assert.equal(ciezar(g({ nazwa: 'opus-code/drzwi' })), true);
  assert.equal(ciezar(g({ nazwa: 'opus-code/drzwi', nowych: 2 })), false);
  assert.equal(ciezar(g({ nazwa: 'main' })), false);
  assert.equal(ciezar(g({ nazwa: 'fable/granica' })), false);
});
