// Strona otwarta wczoraj żyje dniami (telefon, druga karta, dawna strona pod /dom/) i nie zna pulpitów pod oknami. Zakładkę bez okien uznaje za zepsutą,
// wrzuca do kosza i mówi to domowi, więc pulpit znikałby Jozzowi także na nowej. Dlatego to, co wychodzi z pamięci strony, dawna twarz umie przeczytać.
// (25 XII 2026, Opus czatu) Uruchom: node --test worker/dawna-twarz.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8'), wytnij = (t, od, po) => { const a = t.indexOf(od), b = t.indexOf(po, a); assert.ok(a >= 0 && b > a, od); return t.slice(a, b); };
const kod = wytnij(czytaj('10-model.js'), 'const oknoDlaDawnych', '/* every window of the grid lets go') + wytnij(czytaj('15-store.js'), 'const asMap =', 'function synced(');
const { naDrut, zDrutu, partsOf } = new Function('obj', 'arr', 'leaf', kod + 'return { naDrut, zDrutu, partsOf };')((x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), (x) => (Array.isArray(x) ? x : []), (id) => ({ t: 'w', id }));
// początek validLayout z f3071f8 (24 XII), ostatniej twarzy sprzed pulpitów: po tym sądzi, czy układ jest cały
const liscie = (n) => (n.t === 'w' ? [n.id] : [...liscie(n.a), ...liscie(n.b)]);
const dawnaPrzyjmie = (L, TYPES) => { if (!L || typeof L !== 'object' || !L.tree || !L.wins || typeof L.wins !== 'object') return false; const ids = liscie(L.tree); return [...ids, ...L.floats.filter((f) => L.wins[f.id] && !ids.includes(f.id)).map((f) => f.id)].every((id) => L.wins[id] && TYPES[L.wins[id].type]); };
const TYPES = { wybor: 1, rozmowa: 1, karta: 1 }, okno = (type) => ({ type, z: 1, pin: null, st: {} }), pulpit = { v: 1, d: { uklad: { v: 1, miejsca: { JV: { x: 1, y: 2 } }, grupy: [], t: 0 }, regula: { v: 1, tylko: { JV: 1 } } } };
const stan = () => ({ v: 2, cur: 'a', spaces: [
  { id: 'a', name: 'Statek', L: { tree: null, wins: { w1: okno('rozmowa') }, floats: [{ id: 'w1', x: 0.1, y: 0.1, w: 0.3, h: 0.4, anchor: null }], closed: [], max: null, focus: 'w1', stats: {}, podloga: pulpit } },
  { id: 'b', name: 'Przegląd', L: { tree: { t: 'w', id: 'w2' }, wins: { w2: okno('karta') }, floats: [], closed: [], max: null, focus: null, stats: {} } }], notes: {}, views: {}, saved: [], trash: [] });

test('DT1. zakładka bez okna w siatce wychodzi z tej strony tak, że dawna twarz jej nie wyrzuci, i niczego w niej nie gubi', () => {
  const s = stan(), d = naDrut(s); assert.equal(dawnaPrzyjmie(s.spaces[0].L, TYPES), false, 'próba nie jest pusta: surowy pulpit dawna twarz wyrzuca');
  for (const sp of d.spaces) assert.ok(dawnaPrzyjmie(sp.L, TYPES), sp.name);
  assert.deepEqual(d.spaces[0].L.podloga, pulpit); assert.equal(d.spaces[1], s.spaces[1], 'zwykłego układu nie rusza'); assert.equal(s.spaces[0].L.tree, null, 'ani stanu w pamięci');
});

test('DT2. wracając, okno na zastępstwo znika co do znaku; dwie strony porównują to samo', () => {
  const s = stan(), d = JSON.parse(JSON.stringify(naDrut(s)));
  assert.equal(JSON.stringify(zDrutu(d.spaces[0])), JSON.stringify(s.spaces[0])); assert.deepEqual(partsOf(d).spaces, partsOf(s).spaces);
  d.spaces[0].L.focus = d.spaces[0].L.max = d.spaces[0].L.tree.id; const w = zDrutu(d.spaces[0]).L; assert.deepEqual([w.tree, w.focus, w.max], [null, null, null], 'dawna twarz mogła je zaznaczyć albo powiększyć');
});

test('DT3. co wstawił w to miejsce ręką w dawnej twarzy, zostaje oknem', () => {
  const d = JSON.parse(JSON.stringify(naDrut(stan()))), sp = d.spaces[0]; sp.L.wins[sp.L.tree.id] = okno('karta'); assert.equal(zDrutu(sp), sp);
  const pol = JSON.parse(JSON.stringify(naDrut(stan()))).spaces[0]; pol.L.tree = { t: 's', d: 'row', r: 0.5, a: pol.L.tree, b: { t: 'w', id: 'w9' } }; pol.L.wins.w9 = okno('karta'); assert.equal(zDrutu(pol), pol, 'podzielił je: układ jest już jego');
});
