// Tematy w szerokim oknie „Rozmowa” (24 XII 2026, Opus czatu): jak ze słów jednej rozmowy powstają tematy, na co odpowiada słowo wpisane pod tematem i jak brzmi
// słowo w dwóch liniach. Te same linie, które dostaje przeglądarka (twarz/jaskinia/55c-rozmowa.js); ręka: proby/reka/rozmowa-szeroka.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const plik = readFileSync(new URL('../twarz/jaskinia/55c-rozmowa.js', import.meta.url), 'utf8');
const czesc = (n) => { const m = new RegExp(`/\\* <${n}>[\\s\\S]*?</${n}> \\*/`).exec(plik); assert.ok(m, `znaczniki <${n}> stoją w pliku`); return m[0]; };
const { rzTematy, rzCelOdpowiedzi, rzCzyste } = new Function(czesc('rozmowa-watki') + czesc('rozmowa-tematy') + '\nreturn { rzTematy, rzCelOdpowiedzi, rzCzyste };')();
let n = 0;
const slowo = (id, inne = {}, kto = 'agent-muse') => ({ id, utworzyl: kto, utworzono: '2026-12-24T10:' + String(10 + n++).padStart(2, '0') + ':00Z', cechy: { tresc: id, dotyczy: ['dom'], ...inne } });
const na = (id, r, kto) => slowo(id, { odpowiada_na: r }, kto);
const mapa = (l) => l.map((m) => [m.id, m.slowa.map((s) => s.id).join(' ')]);

test('T1. temat to słowo, które na nic nie odpowiada, ze wszystkim, co odpowiada na nie i na jego odpowiedzi', () => {
  assert.deepEqual(mapa(rzTematy([slowo('a'), slowo('b'), na('a1', 'a'), na('a2', 'a1'), na('a3', 'a')])), [['b', 'b'], ['a', 'a a1 a2 a3']]);
  assert.deepEqual(rzTematy([]), []);
});
test('T2. tematy idą po ostatnim słowie, najnowszy na końcu, więc odpowiedź w starym temacie przenosi go na dół', () => {
  const l = [slowo('a'), slowo('b'), slowo('c')]; assert.deepEqual(rzTematy(l).map((m) => m.id), ['a', 'b', 'c']);
  const t = rzTematy([...l, na('a1', 'a')]); assert.deepEqual(t.map((m) => m.id), ['b', 'c', 'a']); assert.equal(t[2].ost.id, 'a1');
});
test('T3. słowo odpowiadające na coś, czego tu nie ma, zaczyna własny temat', () => {
  assert.deepEqual(mapa(rzTematy([na('x', 'gdzie-indziej'), na('y', 'x')])), [['x', 'x y']]);
});
test('T4. słowo położone przy słowie (dotyczy, bez odpowiada_na) odpowiada na nie, tak samo jak w liście rozmów', () => {
  assert.deepEqual(mapa(rzTematy([slowo('a'), slowo('b', { dotyczy: ['a'] })])), [['a', 'a b']]);
  assert.deepEqual(mapa(rzTematy([slowo('a'), slowo('b', { dotyczy: ['a'], odpowiada_na: 'brak' })])), [['a', 'a'], ['b', 'b']]);
});
test('T5. odpowiedzi w kółko i słowo odpowiadające samo na siebie nie wieszają strony: kółko zaczyna jego najwcześniejsze słowo', () => {
  assert.deepEqual(mapa(rzTematy([na('p', 'q'), na('q', 'p'), na('r', 'q')])), [['p', 'p q r']]);
  assert.deepEqual(mapa(rzTematy([na('s', 'u'), na('t', 's'), na('u', 't'), na('w', 't')])), [['s', 's t u w']]);
  assert.deepEqual(mapa(rzTematy([na('v', 'v')])), [['v', 'v']]);
});
test('T6. odpowiedź ze stemplem wcześniejszym niż słowo, na które odpowiada, stoi pod nim, a nie przed nim', () => {
  const pozna = slowo('k'), wczesna = { ...na('o', 'k'), utworzono: '2026-12-24T09:00:00Z' };
  assert.deepEqual(mapa(rzTematy([wczesna, pozna])), [['k', 'k o']]); assert.equal(rzTematy([wczesna, pozna])[0].ost.id, 'k');
});
test('T7. każde słowo rozmowy stoi w dokładnie jednym temacie, także przy tysiącu słów', () => {
  const l = [slowo('s0')]; for (let i = 1; i < 1000; i++) l.push(i % 7 ? na('s' + i, 's' + Math.floor(i * 0.8)) : slowo('s' + i));
  const wsz = rzTematy(l).flatMap((m) => m.slowa.map((s) => s.id)); assert.equal(wsz.length, 1000); assert.equal(new Set(wsz).size, 1000);
});
test('T8. słowo wpisane pod tematem odpowiada na ostatnie cudze słowo; gdy mówił tylko on, na pierwsze', () => {
  const jego = (s) => s.utworzyl === 'jozz', l = [slowo('a', {}, 'jozz'), na('b', 'a'), na('c', 'b', 'agent-neon'), na('d', 'c', 'jozz')];
  assert.equal(rzCelOdpowiedzi(l, jego).id, 'c'); assert.equal(rzCelOdpowiedzi([l[0], l[3]], jego).id, 'a');
});
test('T9. słowo w dwóch liniach: bez znaków dokumentu, a linie bez kropki rozdziela kropka w środku', () => {
  assert.equal(rzCzyste('# Audyt\nStoi. **Trzy** rzeczy:\n\n- pierwsza\n- `druga`\n---\nkoniec'), 'Audyt · Stoi. Trzy rzeczy: pierwsza · druga · koniec');
  assert.equal(rzCzyste('@Opus Code  Małe   oko na #412'), '@Opus Code Małe oko na #412'); assert.equal(rzCzyste('😀'), '😀', 'sam znak zostaje sobą');
});
