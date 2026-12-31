// „Próby do oceny” w „Co nowego” (31 XII 2026): co jest próbą i kiedy jest oceniona. Reguła z twarz/jaskinia/57g-proby-do-oceny.js, te same linie, które dostaje przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const plik = readFileSync(new URL('../twarz/jaskinia/57g-proby-do-oceny.js', import.meta.url), 'utf8'), czesc = /\/\* <proby-regula>[\s\S]*?<\/proby-regula> \*\//.exec(plik)[0];
const { cpProby, cpNazwa, cpPytanie, cpOpis } = new Function(czesc + '\nreturn { cpProby, cpNazwa, cpPytanie, cpOpis };')();
const F = (n) => String(n).padStart(26, '0'), TYPY = { [F(1)]: 'image/avif', [F(2)]: 'video/webm', [F(3)]: 'application/octet-stream', [F(4)]: 'audio/ogg' };
let nr = 0; const slowo = (id, kto, tresc, cechy = {}) => ({ id, utworzyl: kto, utworzono: new Date(Date.UTC(2026, 11, 30, 12, nr++)).toISOString(), cechy: { tresc, dotyczy: ['dom'], ...cechy } });
const licz = (slowa, tematy = [slowa], o = {}) => { const w = cpProby({ slowa, tematy, jego: (s) => s.utworzyl === 'gospodarz', wolaJego: (i) => i === 'Gospodarz', imie: 'Gospodarz', typ: (id) => TYPY[id], ...o }); return { ...w, cz: w.czekaja.map((p) => p.s.id), oc: w.ocenione.map((p) => p.s.id) }; };
const klip = { pliki: [F(1)] }, wola = { ...klip, wola: ['Gospodarz'] };

test('PO1. próba to słowo agenta z obrazem albo filmem, które woła właściciela, zaczyna się od zwrotu do niego albo nosi znacznik w nazwie wątku', () => {
  const l = [slowo('wola', 'a', 'Popatrz.', wola), slowo('film', 'a', 'Popatrz.', { pliki: [F(2)], wola: ['Gospodarz'] }), slowo('zwrot', 'a', '**Gospodarzu, woda płynie.**', klip), slowo('malpa', 'a', '@Gospodarz woda', klip), slowo('dla', 'a', 'Dla Gospodarza: woda', klip), slowo('znak', 'a', 'Woda.', { ...klip, watek: 'Woda (próba: krok)' }), slowo('nieznany', 'a', 'Popatrz.', { pliki: [F(9)], wola: ['Gospodarz'] }),
    slowo('bez-pliku', 'a', '@Gospodarz, gotowe.', { wola: ['Gospodarz'] }), slowo('model', 'a', 'Model.', { pliki: [F(3), F(4)], wola: ['Gospodarz'] }), slowo('do-agenta', 'a', '@Neon popatrz', { ...klip, wola: ['Neon'] }), slowo('o-nim', 'a', 'Gospodarz chciał wody.', klip), slowo('jego', 'gospodarz', 'Mój obrazek', wola), slowo('usuniete', 'a', '', { ...wola, usuniete: 'x' }), slowo('rysunek', 'a', 'Wykres.', { rysunek: '<svg></svg>', wola: ['Gospodarz'] })];
  assert.deepEqual(licz(l, l.map((s) => [s])).cz, ['nieznany', 'znak', 'dla', 'malpa', 'zwrot', 'film', 'wola'], 'od najnowszej');
  assert.deepEqual(licz([slowo('miks', 'a', 'x', { pliki: [F(3), F(1)], wola: ['Gospodarz'] })]).czekaja[0].pliki, [F(1)], 'na karcie stoi tylko to, co się ogląda');
});
test('PO2. odpowiedź na próbę ocenia tę jedną, także przez słowo agenta pod nią; dwie próby obok siebie czekają każda na swoje słowo', () => {
  const l = [slowo('k', 'a', 'Próby wody'), slowo('A', 'a', 'raz', { ...wola, odpowiada_na: 'k' }), slowo('B', 'a', 'dwa', { ...wola, odpowiada_na: 'k' }), slowo('u', 'b', 'uwaga', { odpowiada_na: 'B' }), slowo('x', 'gospodarz', 'ta lepsza', { odpowiada_na: 'u' })], w = licz(l);
  assert.deepEqual([w.cz, w.oc], [['A'], ['B']]); assert.deepEqual(w.ocenione[0].odp.map((x) => x.id), ['x']);
  assert.deepEqual(licz([...l, slowo('y', 'a', 'dzięki', { odpowiada_na: 'x' })]).oc, ['B'], 'słowo agenta po ocenie niczego nie zmienia');
});
test('PO3. poprawka położona jako odpowiedź na wcześniejszą próbę: jedno słowo zamyka obie, a następna próba po jego słowie czeka znowu', () => {
  const l = [slowo('A', 'a', 'raz', wola), slowo('B', 'a', 'poprawiona', { ...wola, odpowiada_na: 'A' }), slowo('x', 'gospodarz', 'lepiej', { odpowiada_na: 'B' }), slowo('C', 'a', 'jeszcze raz', { ...wola, odpowiada_na: 'x' })];
  const w = licz(l); assert.deepEqual([w.cz, w.oc], [['C'], ['B', 'A']]);
});
test('PO4. słowo, które nie wskazuje próby, ocenia te, które stały przed nim w tym samym temacie, i tylko w nim', () => {
  const t1 = [slowo('A', 'a', 'raz', wola), slowo('x', 'gospodarz', 'no nie wiem'), slowo('B', 'a', 'dwa', wola)], t2 = [slowo('C', 'a', 'trzy', wola)], w = licz([...t1, ...t2], [t1, t2]);
  assert.deepEqual([w.cz, w.oc], [['C', 'B'], ['A']]); assert.equal(w.ocenione[0].dalej.id, 'x'); assert.deepEqual(w.ocenione[0].odp, []);
});
test('PO5. jego emotka ocenia tylko to słowo, przy którym leży; cudza niczego nie ocenia', () => {
  const l = [slowo('A', 'a', 'raz', wola), slowo('B', 'a', 'dwa', wola), slowo('e', 'gospodarz', '🔥', { reakcja: true, odpowiada_na: 'A' }), slowo('f', 'b', '👍', { reakcja: true, odpowiada_na: 'B' })], w = licz(l, [[l[0]], [l[1]]]);
  assert.deepEqual([w.cz, w.oc], [['B'], ['A']]); assert.equal(w.ocenione[0].znaki[0].cechy.tresc, '🔥');
});
test('PO6. starsze niż granica nie stoją na liście, a słowo do nich nie ocenia nowszych; odpowiedzi w kółko nie zatrzymują strony', () => {
  const l = [slowo('stara', 'a', 'raz', wola), slowo('N', 'a', 'dwa', wola), slowo('x', 'gospodarz', 'o starej', { odpowiada_na: 'stara' })]; assert.deepEqual(licz(l, [l], { od: l[1].utworzono }).cz, ['N']);
  const k = [slowo('p', 'a', 'p', { ...wola, odpowiada_na: 'q' }), slowo('q', 'gospodarz', 'q', { odpowiada_na: 'p' })]; assert.deepEqual(licz(k).oc, ['p']);
});
test('PO7. nazwa wątku: bez nawiasu, a z niego tylko „porażka” i „krok”', () => {
  assert.deepEqual(cpNazwa('Woda na skale (próba: porażka)'), { tytul: 'Woda na skale', proba: true, znak: 'porażka' }); assert.deepEqual(cpNazwa('Most (Próba: Krok) '), { tytul: 'Most', proba: true, znak: 'krok' });
  assert.deepEqual(cpNazwa('Most (próba)'), { tytul: 'Most', proba: true, znak: '' }); assert.deepEqual(cpNazwa('Most (próba: cud)'), { tytul: 'Most', proba: true, znak: '' }); assert.deepEqual(cpNazwa('Most (stary)'), { tytul: 'Most (stary)', proba: false, znak: '' }); assert.deepEqual(cpNazwa(undefined), { tytul: '', proba: false, znak: '' });
});
test('PO8. „Jedno pytanie” wychodzi z treści osobno, a reszta zostaje cała', () => {
  assert.deepEqual(cpPytanie('@G\n\nCo to jest: woda.\n\nJedno pytanie: Czy płynie?'), { pytanie: 'Czy płynie?', reszta: '@G\n\nCo to jest: woda.' });
  assert.deepEqual(cpPytanie('**Jedno pytanie:** Czy\npłynie?\nCo to jest: woda.'), { pytanie: 'Czy\npłynie?', reszta: 'Co to jest: woda.' });
  assert.deepEqual(cpPytanie('Mam jedno pytanie: czy?'), { pytanie: '', reszta: 'Mam jedno pytanie: czy?' });
});
test('PO9. na karcie nie stoi zawołanie po imieniu ani puste wiersze, a imię w zdaniu zostaje', () => {
  assert.equal(cpOpis('@Gospodarz\n\nCo to jest: woda.\n\nCzego tu nie ma: ryb.', 'Gospodarz'), 'Co to jest: woda.\nCzego tu nie ma: ryb.'); assert.equal(cpOpis('Gospodarzu, woda płynie.', 'Gospodarz'), 'Woda płynie.');
  assert.equal(cpOpis('Gospodarz chciał wody.', 'Gospodarz'), 'Gospodarz chciał wody.'); assert.equal(cpOpis('@Gospodarz', 'Gospodarz'), '');
});
