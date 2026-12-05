// Sprawdziany suwaków świata na Starcie, krok 1 (public/start/suwaki.mjs): czyste rachunki, bez przeglądarki. 2 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
// SU1, SU6 i SU7 (pytanie świata o pokrętła, `ja`, kubełek, ogromne pytanie) sprawdzały rachunki, które od 6 XII robi
// wspólny moduł gospodarza okna (#129); te same granice sprawdzają GO4 i GO5 w worker/gospodarz-okna.test.mjs.
import { etykietaPokretla, grupuj, skadWartosci, ruchWartosci, wartoscZPola } from '../public/start/suwaki.mjs';

const ID = 'a'.repeat(26), INNE = 'b'.repeat(26);

test('SU2. zapis tylko dla jednej rzeczy (wartosc/1 w zasięgu), jak strona gospodarza; bez zasięgu Start nie pisze', () => {
  assert.deepEqual(ruchWartosci('jv.moc', ID, 3), { co: 'poloz', rodzaj: 'wartosc/1', wersja: 'dowolna', cechy: { pokretlo: 'jv.moc', zasieg: ID, wartosc: 3 } });
  assert.equal(ruchWartosci('jv.moc', null, 3), null);
  assert.equal(ruchWartosci('Zła nazwa', ID, 3), null);
});

test('SU3. wartość z pola: liczba skończona, tak-nie, wybór tylko z listy deklaracji', () => {
  assert.equal(wartoscZPola({ typ: 'liczba' }, '2.5'), 2.5);
  assert.equal(wartoscZPola({ typ: 'liczba' }, ''), undefined);
  assert.equal(wartoscZPola({ typ: 'czas' }, 'abc'), undefined);
  assert.equal(wartoscZPola({ typ: 'tak-nie' }, true), true);
  assert.equal(wartoscZPola({ typ: 'wybor', wartosci: ['a', 'b'] }, 'b'), 'b');
  assert.equal(wartoscZPola({ typ: 'wybor', wartosci: ['a', 'b'] }, 'c'), undefined);
});

test('SU4. grupy w kolejności, w jakiej świat pytał; etykieta z opisu „Nazwa: co robi”', () => {
  const d = [{ nazwa: 'jv.hamulec', grupa: 'Jazda' }, { nazwa: 'jv.moc', grupa: 'Jazda' }, { nazwa: 'jv.kamera', grupa: 'Widok' }, { nazwa: 'obce', grupa: 'X' }];
  const g = grupuj(d, new Set(['jv.moc', 'jv.kamera', 'jv.hamulec']));
  assert.deepEqual([...g.keys()], ['Jazda', 'Widok']);
  assert.deepEqual(g.get('Jazda').map((x) => x.nazwa), ['jv.moc', 'jv.hamulec']);
  assert.deepEqual(etykietaPokretla({ nazwa: 'jv.moc', opis: 'Moc: mnożnik momentu napędu' }), { nazwa: 'Moc', opis: 'mnożnik momentu napędu' });
  assert.equal(etykietaPokretla({ nazwa: 'jv.sila_tarcia' }).nazwa, 'sila tarcia');
});

test('SU5. skąd wartość: własna tego świata, z presetu, wspólna, domyślna', () => {
  const d = { domyslna: 1 };
  assert.match(skadWartosci({ skad: 'wartosc', zasieg: ID }, ID, d), /^ustawione dla tego świata/);
  assert.match(skadWartosci({ skad: 'wartosc', zasieg: INNE }, ID, d), /^wspólne/);
  assert.match(skadWartosci({ skad: 'zestaw', zestaw: 'JV Web: domyślny' }, ID, d), /z presetu „JV Web: domyślny”/);
  assert.equal(skadWartosci({ skad: 'domyslna' }, ID, d), 'domyślne');
});

