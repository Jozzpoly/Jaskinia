// Wątki okna „Rozmowa” (twarz/jaskinia/55c-rozmowa.js): wycinamy kawałek między znacznikami i sprawdzamy w Node, dokąd
// trafia słowo. Powód: 15 XII Jozz pisał do wszystkich, a jego słowo leżało przy GIF Makerze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const plik = readFileSync(new URL('../twarz/jaskinia/55c-rozmowa.js', import.meta.url), 'utf8');
const od = plik.indexOf('/* <rozmowa-watki>'), doK = plik.indexOf('/* </rozmowa-watki> */');
assert.ok(od > 0 && doK > od, 'znaczniki <rozmowa-watki> stoją w pliku');
const { rzZloz, rzKlucz } = new Function(plik.slice(od, doK) + '\nreturn { rzZloz, rzKlucz };')();
let n = 0;
const slowo = (id, dotyczy, inne = {}) => ({ id, utworzono: '2026-12-15T20:' + String(10 + n++).padStart(2, '0') + ':00Z', cechy: { tresc: id, dotyczy, ...inne } });
const mapa = (w) => Object.fromEntries(w.map((x) => [x.k, x.slowa.map((s) => s.id)]));

test('rozmowa „Wszyscy” jest zawsze, także bez słów, i nie dubluje się, gdy słowa przy Jaskini już leżą', () => {
  assert.deepEqual(mapa(rzZloz([], 'dom', [])), { dom: [] });
  assert.deepEqual(mapa(rzZloz([slowo('a', ['dom'])], 'dom', [])), { dom: ['a'] });
  assert.deepEqual(mapa(rzZloz([], null, [])), {}, 'strona bez domu nie udaje rozmowy');
});
test('słowo z tytułem zaczyna wątek, a odpowiedzi na nie (i na odpowiedzi) leżą w tym wątku, nie przy rzeczy', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { watek: 'Palety kolorów' }), slowo('c', ['gif'], { odpowiada_na: 'b' }), slowo('d', ['gif'], { odpowiada_na: 'c' }), slowo('e', ['gif'])], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a', 'e'], 'w:b': ['b', 'c', 'd'], dom: [] });
  assert.equal(w.find((x) => x.k === 'w:b').tytul, 'Palety kolorów');
});
test('wątek założony z cudzego słowa jest osobny i pamięta, z którego wyszedł', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { watek: 'Osobno', odpowiada_na: 'a' }), slowo('c', ['gif'], { odpowiada_na: 'b' })], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a'], 'w:b': ['b', 'c'], dom: [] });
  assert.equal(w.find((x) => x.k === 'w:b').zeSlowa, 'a');
});
test('słowo przy rodzinie ma własną rozmowę niezależnie od kolejności rzeczy; pusty tytuł nie robi wątku', () => {
  assert.equal(rzKlucz(['b', 'a']), rzKlucz(['a', 'b']));
  assert.deepEqual(mapa(rzZloz([slowo('a', ['x', 'y']), slowo('b', ['y', 'x']), slowo('c', ['x'], { watek: '  ' })], 'dom', [])), { 'x+y': ['a', 'b'], x: ['c'], dom: [] });
});
test('miejsce otwarte do pisania istnieje przed pierwszym słowem i ustępuje prawdziwej rozmowie', () => {
  const p = [{ k: 'nowy:1', tytul: 'Nowy', dotyczy: ['gif'], nowy: true }, { k: 'gif', dotyczy: ['gif'] }];
  const w = rzZloz([slowo('a', ['gif'])], 'dom', p);
  assert.deepEqual(mapa(w), { gif: ['a'], dom: [], 'nowy:1': [] });
  assert.equal(w.find((x) => x.k === 'nowy:1').nowy, true);
});
test('reakcja (słowo z reakcja: true) nie stoi w wątku i nie zmienia ostatniego słowa ani nie zakłada rozmowy', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { odpowiada_na: 'a', reakcja: true, tresc: '👍' }), slowo('c', ['inne'], { reakcja: true })], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a'], dom: [] });
});
