// Sprawdziany suwaków świata na Starcie, krok 1 (public/start/suwaki.mjs): czyste rachunki, bez przeglądarki. 2 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nazwyZPytania, sciezkaUstawien, etykietaPokretla, grupuj, skadWartosci, ruchWartosci, wartoscZPola, odpowiedzJa, kubelek } from '../public/start/suwaki.mjs';

const ID = 'a'.repeat(26), INNE = 'b'.repeat(26);

test('SU1. pytanie świata: tylko poprawne nazwy, bez powtórzeń, najwyżej 200; zasięg tylko jako identyfikator rzeczy', () => {
  assert.deepEqual(nazwyZPytania({ nazwy: ['jv.moc', 'jv.moc', 'ZŁE', 'x', 42, 'jv.hamulec'] }), ['jv.moc', 'jv.hamulec']);
  assert.deepEqual(nazwyZPytania({}), []);
  assert.equal(nazwyZPytania({ nazwy: Array.from({ length: 300 }, (_, i) => 'p.n' + i) }).length, 200);
  assert.equal(sciezkaUstawien(['jv.moc'], ID), '/api/srodowisko/ustawienia?nazwy=jv.moc&dla=' + ID);
  assert.equal(sciezkaUstawien(['jv.moc'], '../../x'), '/api/srodowisko/ustawienia?nazwy=jv.moc');
});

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

test('SU6. ja: gość z rzeczy okna, pisze zawsze false; kubełek: 20 pytań na 2 s, potem odmowa', () => {
  assert.deepEqual(odpowiedzJa({ imie: 'jozz' }, { id: ID, cechy: { nazwa: 'JV Web', umowa: 'okno/2' } }), { uczestnik: { imie: 'jozz' }, gosc: { rzecz: ID, nazwa: 'JV Web', umowa: 'okno/2', imie: 'gosc-' + ID }, pisze: false });
  assert.deepEqual(odpowiedzJa(null, null), { uczestnik: null, gosc: null, pisze: false });
  let stan = [];
  let wolne = 0;
  for (let i = 0; i < 25; i++) { const k = kubelek(stan, 1000 + i); stan = k.stan; if (k.wolno) wolne++; }
  assert.equal(wolne, 20);
  assert.equal(kubelek(stan, 1000 + 2100).wolno, true, 'po 2 s znowu wolno');
});

test('SU7. ogromne pytanie świata o pokrętła: granica przed przeglądem, bez trzymania strony (atak na #123, F1)', async () => {
  const { nazwyZPytania } = await import('../public/start/suwaki.mjs');
  const nazwy = Array.from({ length: 199 }, (_, i) => 'jv.p' + i).concat(Array(400_000).fill('abc.def'));
  const t0 = performance.now();
  const wynik = nazwyZPytania({ nazwy });
  assert.ok(performance.now() - t0 < 50, 'trwało ' + Math.round(performance.now() - t0) + ' ms');
  assert.equal(new Set(wynik).size, wynik.length, 'bez powtórek');
  assert.ok(wynik.length <= 200 && wynik[0] === 'jv.p0');
});
