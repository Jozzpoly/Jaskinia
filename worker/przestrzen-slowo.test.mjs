// Słowo prosto z serca Przestrzeni (twarz/przestrzen/slowo.mjs): składanie `dotyczy` i `oko` z zaznaczenia. Uruchom:
//   node --test worker/przestrzen-slowo.test.mjs
// Oko sprawdza prawdziwy sprawdzian domu (worker/oko.mjs), nie nasza kopia reguł.
import test from 'node:test';
import assert from 'node:assert/strict';
import { przyRzeczach, napisPrzy, okoPrzestrzeni, dolozOko, mozeZostawicSlowo, JEST_ID_DOMU, LIMIT_OKA } from '../twarz/przestrzen/slowo.mjs';
import { sprawdzOko } from './oko.mjs';

const id = (n) => String(n).padStart(26, '0');
const NAZWY = { [id(1)]: 'Jaskinia', [id(2)]: 'Muse', [id(3)]: 'Zalążek', luzem: 'Luzem' };
const nazwa = (x) => NAZWY[x];
const bazowe = () => ({ twarz: 'jaskinia', wersja: 'v1 abc', akt: 7, ekran: { szer: 1200, wys: 800, dotyk: false }, stan: { uklad: 'Start', okno: 'Przestrzeń', typ: 'przestrzen', projekt: 'Jaskinia', max: null } });
const stan = { ostatniNr: () => 50 };

test('SL1 trzy rzeczy: dotyczy ma trzy identyfikatory w kolejności zaznaczenia, bez powtórek', () => {
  const p = przyRzeczach({ ids: [id(3), id(1), id(2), id(1)], nazwa });
  assert.deepEqual(p.dotyczy, [id(3), id(1), id(2)]);
  assert.deepEqual(p.nazwy, ['Zalążek', 'Jaskinia', 'Muse']);
  assert.deepEqual(p.pominiete, []);
});

test('SL2 rzecz bez identyfikatora z domu (klej dał nazwę) nie wchodzi do dotyczy, ale jest nazwana jako pominięta', () => {
  const p = przyRzeczach({ ids: [id(1), 'luzem'], nazwa });
  assert.deepEqual(p.dotyczy, [id(1)]);
  assert.deepEqual(p.pominiete, ['Luzem']);
  assert.equal(JEST_ID_DOMU.test('luzem'), false);
  assert.equal(JEST_ID_DOMU.test(id(1)), true);
  assert.equal(JEST_ID_DOMU.test(id(1).toUpperCase().replace(/0/g, 'A')), false);
});

test('SL3 możliwość: właściciel bez żadnego identyfikatora dostaje powód, gość i strona bez domu nie', () => {
  assert.deepEqual(mozeZostawicSlowo({ ids: [], nazwa, dom: true }), { ok: false, powod: 'nic' });
  assert.deepEqual(mozeZostawicSlowo({ ids: ['luzem'], nazwa, dom: true }), { ok: false, powod: 'bez-domu' });
  assert.equal(mozeZostawicSlowo({ ids: ['luzem'], nazwa, dom: false }).ok, true);
  const mieszane = mozeZostawicSlowo({ ids: ['luzem', id(2)], nazwa, dom: true });
  assert.equal(mieszane.ok, true); assert.deepEqual(mieszane.dotyczy, [id(2)]);
});

test('SL4 napis „przy”: do pięciu nazw wprost, dalej plus liczba', () => {
  assert.equal(napisPrzy(['a', 'b', 'c']), 'a, b, c');
  assert.equal(napisPrzy(['a', 'b', 'c', 'd', 'e', 'f', 'g']), 'a, b, c, d, e +2');
});

test('SL5 oko: widok tylko gdy to identyfikator rzeczy, zaznaczenie krótkie wprost, długie jako liczba', () => {
  const kr = okoPrzestrzeni({ widok: id(9), t: 0.12345, kamera: { k: 1.23456, x: 10.123, y: -4 }, lupa: { k: 1, x: 0, y: 0 }, zaznaczone: [id(1), id(2)] });
  assert.equal(kr.widok, id(9));
  assert.deepEqual(kr.przestrzen.zaznaczone, [id(1), id(2)]);
  assert.equal(kr.przestrzen.t, 0.123);
  assert.deepEqual(kr.przestrzen.kamera, { k: 1.235, x: 10.1, y: -4 });
  const dl = okoPrzestrzeni({ widok: 'bez-domu', t: 1, kamera: null, lupa: null, zaznaczone: Array.from({ length: 40 }, (_, i) => id(i + 1)) });
  assert.equal('widok' in dl, false);
  assert.deepEqual(dl.przestrzen.zaznaczone, { ile: 40 });
});

test('SL6 oko złożone przechodzi prawdziwy sprawdzian domu, nie rusza wejścia i niesie widok oraz stan.przestrzen', () => {
  const b = bazowe(), zamrozone = JSON.stringify(b);
  const oko = dolozOko(b, okoPrzestrzeni({ widok: id(9), t: 1, kamera: { k: 1, x: 0, y: 0 }, lupa: { k: 2, x: 5, y: 5 }, zaznaczone: [id(1), id(2), id(3)] }));
  assert.equal(JSON.stringify(b), zamrozone, 'wejście bez zmian');
  assert.equal(sprawdzOko(stan, 'slowo/1', { oko }), null);
  assert.equal(oko.widok, id(9));
  assert.equal(oko.stan.projekt, 'Jaskinia', 'to, co twarz już składała, zostaje');
  assert.deepEqual(oko.stan.przestrzen.zaznaczone, [id(1), id(2), id(3)]);
  assert.equal(oko.stan.przestrzen.t, 1);
});

test('SL7 oko poza limitem: najpierw znika lista zaznaczonych (zostaje liczba), potem kamera; zawsze ważne dla domu', () => {
  const b = bazowe(); b.stan.okno = 'x'.repeat(1500);
  const dod = okoPrzestrzeni({ widok: id(9), t: 0, kamera: { k: 1, x: 1, y: 1 }, lupa: { k: 1, x: 0, y: 0 }, zaznaczone: Array.from({ length: 12 }, (_, i) => id(i + 1)) });
  const oko = dolozOko(b, dod);
  assert.ok(JSON.stringify(oko).length <= LIMIT_OKA);
  assert.deepEqual(oko.stan.przestrzen.zaznaczone, { ile: 12 });
  assert.equal(sprawdzOko(stan, 'slowo/1', { oko }), null);
  const b2 = bazowe(); b2.stan.okno = 'x'.repeat(1720);
  const oko2 = dolozOko(b2, dod);
  assert.ok(JSON.stringify(oko2).length <= LIMIT_OKA);
  assert.equal(sprawdzOko(stan, 'slowo/1', { oko: oko2 }), null);
  assert.equal('kamera' in oko2.stan.przestrzen, false, 'przy ciasnym oku kamera schodzi');
});

test('SL8 bez dodatku oko zostaje takie, jakie było (Ctrl+. poza Przestrzenią)', () => {
  assert.deepEqual(dolozOko(bazowe(), null), bazowe());
});
