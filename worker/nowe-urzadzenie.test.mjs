// Pierwsze spotkanie przeglądarki z jego stanem w domu (twarz/jaskinia/15-store.js: startowy, pierwszyPrzodek, mergeStores z zDomu).
// Opus czatu, 23 XII 2026, z audytu Fable: po pierwszym wejściu z telefonu układ na komputerze był startowy. Ręką: proby/reka/nowe-urzadzenie.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8');
const clone = (x) => structuredClone(x);
const S = new Function('localStorage', 'R', 'FRESH', 'clone',
  T('10-model.js') + '\n' + T('15-store.js') + '\nreturn { freshStore, mergeStores, pierwszyPrzodek, startowy, partsOf };')(
  { getItem: () => null, setItem() {}, removeItem() {} }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone);
const swiezy = () => { const s = S.freshStore(); s.cur = 'przeglad'; return s; };
const u = (st, id) => st.spaces.find((x) => x.id === id);
const okna = (st, id) => Object.keys(u(st, id).L.wins).sort();
const bezOkna = (st, id) => { const sp = u(st, id), a = sp.L.tree.a, w = Object.keys(sp.L.wins).filter((k) => JSON.stringify(sp.L.tree.b).includes(k)); sp.L.tree = a; for (const k of w) delete sp.L.wins[k]; return st; };
const spotkanie = (nasz, ich) => S.mergeStores(S.pierwszyPrzodek(nasz, ich), nasz, ich, true);

test('NU1. przeglądarka, w której nikt nic nie ruszył, bierze jego układ z domu bez słowa i niczego mu nie nadpisuje', () => {
  const nasz = swiezy(), ich = bezOkna(swiezy(), 'przeglad'), m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(ich, 'przeglad'));
  assert.deepEqual(okna(m.st, 'projekt'), okna(ich, 'projekt'), 'także układ startowy po obu stronach: okna z domu, więc drugie urządzenie nie widzi zmiany');
  assert.equal(m.lost.length, 0);
});

test('NU2. zakładka zamknięta na komputerze nie wraca z nowej przeglądarki, a jego własne i ich kolejność stoją jak w domu', () => {
  const nasz = swiezy(), ich = swiezy();
  ich.spaces = ich.spaces.filter((s) => s.id !== 'statystyki').reverse();
  ich.spaces.push({ ...clone(u(ich, 'projekt')), id: 'moj', name: 'Mój pulpit', preset: null });
  assert.deepEqual(spotkanie(nasz, ich).st.spaces.map((s) => s.id), ich.spaces.map((s) => s.id));
});

test('NU3. coś przestawił jako gość, a w domu ma swój układ: stoi ten z domu, tamten jest zgłoszony do kopii', () => {
  const nasz = bezOkna(swiezy(), 'granie'), ich = bezOkna(swiezy(), 'przeglad');
  u(ich, 'granie').L.tree.r = 0.5; // on też ruszył „Granie”
  const m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'granie'), okna(ich, 'granie'));
  assert.deepEqual(m.lost.map((x) => [x.kind, x.side, x.k]), [['space', 'ours', 'granie']]);
  assert.deepEqual(Object.keys(JSON.parse(m.lost[0].v).L.wins).sort(), okna(nasz, 'granie'), 'w kopii leży dokładnie to, co miał');
});

test('NU4. w domu układ startowy, a w tej przeglądarce jego własny: zostaje jego własny, bez pytania', () => {
  const nasz = bezOkna(swiezy(), 'przeglad'), ich = swiezy(), m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(nasz, 'przeglad'));
  assert.equal(m.lost.length, 0);
});

test('NU5. notatki i własne zakładki z tej przeglądarki nie giną przy pierwszym spotkaniu', () => {
  const nasz = swiezy(), ich = swiezy();
  nasz.notes = { n1: { text: 'z telefonu', upd: 5 } }; ich.notes = { n2: { text: 'z komputera', upd: 3 } };
  nasz.spaces.push({ ...clone(u(nasz, 'projekt')), id: 'telefon', name: 'Telefon', preset: null });
  const m = spotkanie(nasz, ich);
  assert.deepEqual(Object.keys(m.st.notes).sort(), ['n1', 'n2']);
  assert.ok(u(m.st, 'telefon'));
  assert.equal(m.lost.length, 0);
});

test('NU6. dwie karty, które się już znają, scalają się jak dotąd: ruszone po obu stronach zostaje w tej karcie, a druga idzie do kopii', () => {
  const baza = swiezy(), nasz = clone(baza), ich = clone(baza);
  bezOkna(nasz, 'przeglad'); u(ich, 'przeglad').L.tree.r = 0.3;
  const m = S.mergeStores(S.partsOf(baza), nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(nasz, 'przeglad'));
  assert.deepEqual(m.lost.map((x) => [x.kind, x.side]), [['space', 'theirs']]);
});

test('NU7. układ startowy poznaje się po miejscu okien, nie po ich numerach; przesunięta szczelina albo inna nazwa to już jego układ', () => {
  const s = swiezy(); for (const sp of s.spaces) assert.ok(S.startowy(sp), sp.id);
  const a = clone(u(s, 'przeglad')); a.L.tree.r = 0.61; assert.equal(S.startowy(a), false);
  const b = clone(u(s, 'przeglad')); b.name = 'Dom'; assert.equal(S.startowy(b), false);
  const c = clone(u(s, 'przeglad')); c.preset = null; assert.equal(S.startowy(c), false);
});
