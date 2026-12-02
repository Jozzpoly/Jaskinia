// Sprawdziany twarzy skrzynki na Starcie (public/start/skrzynka.mjs): czyste rachunki, bez przeglądarki. 1 XII 2026.
// Drogę przez drzwi (kto dostaje którą wiadomość) sprawdza worker/skrzynka.test.mjs; tu tylko to, co liczy twarz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scal, nieprzeczytana, ileNowych, naglowek, ruchOdpowiedzi, ruchNowej, adresaci, tytulZLiczba, nowePilne, doPrzeczytania, dopiszWyslane, mojaOdpowiedz } from '../public/start/skrzynka.mjs';

const w = (n, cechy = {}) => ({ rzecz: 'w' + n, akt: n, od: 'opus-code', kiedy: '2026-12-01T22:0' + (n % 10) + ':00.000Z', do: ['jozz'], tresc: 'treść ' + n, odpowiedzi: 0, pilnosc: 'czeka', ...cechy });

test('K1. lista: bez powtórzeń, najnowsze najpierw; późniejszy odczyt tej samej wiadomości odświeża tylko pola z odczytu', () => {
  const l1 = scal([], [w(1), w(3)]);
  assert.deepEqual(l1.map((x) => x.rzecz), ['w3', 'w1']);
  const l2 = scal(l1, [w(2), { ...w(3), odpowiedzi: 2 }]);
  assert.deepEqual(l2.map((x) => x.rzecz), ['w3', 'w2', 'w1']);
  assert.equal(l2[0].odpowiedzi, 2);
  assert.equal(scal(l2, [null, { bez: 'rzeczy' }]).length, 3);
});

test('K2. nowe: pole przeczytana z Miejsca (krok 1b) wygrywa, bez niego liczy pamięć przeglądarki', () => {
  const lista = [w(1), w(2), { ...w(3), przeczytana: true }, { ...w(4), przeczytana: false }];
  const przeczytane = new Set(['w1', 'w4']);
  assert.deepEqual(lista.map((x) => nieprzeczytana(x, przeczytane)), [false, true, false, true]);
  assert.equal(ileNowych(lista, przeczytane), 2);
  assert.equal(ileNowych([], przeczytane), 0);
});

test('K3. nagłówek: temat, a bez niego początek treści w jednej linii, ucięty wielokropkiem', () => {
  assert.equal(naglowek(w(1, { temat: '  112: druga linia  ' })), '112: druga linia');
  assert.equal(naglowek(w(1, { tresc: 'jedna\n\ndruga   linia' })), 'jedna druga linia');
  const dluga = naglowek(w(1, { tresc: 'x'.repeat(200) }), 70);
  assert.equal(dluga.length, 70);
  assert.ok(dluga.endsWith('…'));
});

test('K4. odpowiedź: nowa wiadomość do autora, w jego wątku, temat z jednym „Odp.:”; pusta nie idzie', () => {
  const r = ruchOdpowiedzi(w(5, { temat: 'Odp.: scalić 112?', wybory: ['tak', 'nie'] }), ' tak ');
  assert.deepEqual(r, { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['opus-code'], tresc: 'tak', odpowiada_na: 'w5', temat: 'Odp.: scalić 112?' } });
  assert.deepEqual(ruchOdpowiedzi(w(6), 'ok').cechy, { do: ['opus-code'], tresc: 'ok', odpowiada_na: 'w6' }, 'bez tematu bez tematu');
  assert.equal(ruchOdpowiedzi(w(6), '   '), null);
  assert.equal(ruchOdpowiedzi({ rzecz: 'w7' }, 'ok'), null, 'bez autora nie ma do kogo');
  // pola z aktu (od, kiedy, akt, odpowiedzi) nie idą w cechach: Miejsce odrzuca je jako podszycie (SK10 w skrzynka.test.mjs)
  for (const pole of ['od', 'kiedy', 'akt', 'rzecz', 'odpowiedzi']) assert.ok(!(pole in r.cechy), pole);
});

test('K5. nowa wiadomość i adresaci: do wszystkich albo do tych, którzy już pisali, bez siebie', () => {
  assert.deepEqual(ruchNowej('wszyscy', ' Neon, sprawdź 112 '), { co: 'poloz', rodzaj: 'wiadomosc/1', cechy: { do: ['wszyscy'], tresc: 'Neon, sprawdź 112' } });
  assert.equal(ruchNowej('wszyscy', ''), null);
  assert.equal(ruchNowej('', 'x'), null);
  assert.deepEqual(adresaci([w(1), w(2, { od: 'neon' }), w(3, { od: 'jozz' }), w(4)], 'jozz'), ['wszyscy', 'neon', 'opus-code']);
});

test('K6. tytuł karty z liczbą nowych bez nawarstwiania; pilne to tylko nowe z pilnością budzi', () => {
  assert.equal(tytulZLiczba('Jaskinia: Start', 2), '(2) Jaskinia: Start');
  assert.equal(tytulZLiczba('(2) Jaskinia: Start', 3), '(3) Jaskinia: Start');
  assert.equal(tytulZLiczba('(3) Jaskinia: Start', 0), 'Jaskinia: Start');
  const lista = [w(1, { pilnosc: 'budzi' }), w(2, { pilnosc: 'budzi' }), w(3)];
  assert.deepEqual(nowePilne(lista, new Set(['w1'])).map((x) => x.rzecz), ['w2']);
  assert.deepEqual(nowePilne(lista, new Set(['w1', 'w2', 'w3'])), []);
});

test('K7. do oznaczenia: tylko nieprzeczytane (znacznik z Miejsca albo pamięć przeglądarki), najwyżej 200', () => {
  const lista = [{ ...w(1), przeczytana: true }, { ...w(2), przeczytana: false }, w(3), w(4)];
  assert.deepEqual(doPrzeczytania(lista, new Set(['w4'])), ['w2', 'w3']);
  const duzo = Array.from({ length: 250 }, (_, i) => ({ ...w(i + 1), przeczytana: false }));
  assert.equal(doPrzeczytania(duzo, new Set()).length, 200);
});

test('K8. wysłane stąd: najnowsze najpierw, bez powtórzeń, najwyżej 50; moja odpowiedź czyta też starszy zapis (sam tekst)', () => {
  let l = [];
  for (let i = 1; i <= 55; i++) l = dopiszWyslane(l, { rzecz: 'm' + i, tresc: 't' + i });
  assert.equal(l.length, 50);
  assert.equal(l[0].rzecz, 'm55');
  l = dopiszWyslane(l, { rzecz: 'm40', tresc: 'znowu' });
  assert.equal(l[0].tresc, 'znowu');
  assert.equal(l.filter((x) => x.rzecz === 'm40').length, 1);
  assert.deepEqual(dopiszWyslane(null, { rzecz: 'a', tresc: 'x' }), [{ rzecz: 'a', tresc: 'x' }]);
  assert.deepEqual(mojaOdpowiedz('tak, scalaj'), { tresc: 'tak, scalaj', kiedy: null });
  assert.deepEqual(mojaOdpowiedz({ tresc: 'ok', kiedy: '2026-12-01T23:00:00.000Z' }), { tresc: 'ok', kiedy: '2026-12-01T23:00:00.000Z' });
  assert.equal(mojaOdpowiedz(42), null);
});

test('K9. po ataku na #115: temat odpowiedzi z granicą, wybory bez znaków niewidocznych, treść ucięta do pokazania', async () => {
  const { ruchOdpowiedzi: ro, widocznyWybor, doPokazania, DL_TEMATU, DL_TRESCI } = await import('../public/start/skrzynka.mjs');
  const r = ro(w(9, { temat: 'x'.repeat(199_999) }), 'tak');
  assert.ok(r.cechy.temat.length <= DL_TEMATU && r.cechy.temat.startsWith('Odp.: '));
  assert.equal(widocznyWybor('‮tak'), 'tak');
  assert.equal(widocznyWybor('nie​'), 'nie');
  assert.equal(widocznyWybor('​​​'), '');
  assert.equal(widocznyWybor(42), '');
  const dluga = doPokazania('a'.repeat(DL_TRESCI + 10));
  assert.ok(dluga.startsWith('a'.repeat(DL_TRESCI)) && /dalej 10 znaków/.test(dluga));
  assert.equal(doPokazania('krótka'), 'krótka');
});
