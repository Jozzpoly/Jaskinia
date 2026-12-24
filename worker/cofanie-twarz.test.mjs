// Ctrl+Z po przeładowaniu strony (twarz/jaskinia/50-shell.js: cofanieTekst, cofanieZTekstu). Sprawdzian uruchamia prawdziwe kawałki kodu; ręka w przeglądarce:
// proby/reka/cofanie-po-przeladowaniu.cjs. Pilnuje tego, czego ręka nie zobaczy od razu: cudzej zmiany, podglądu, kroku Startu i braku miejsca.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const wytnij = (t, od, po) => { const a = t.indexOf(od), b = t.indexOf(po, a); assert.ok(a >= 0 && b > a, 'kawałek kodu: ' + od); return t.slice(a, b); };
const kod = wytnij(czytaj('15-store.js'), 'function bezOgladania(', 'function loadStore(') + wytnij(czytaj('50-shell.js'), 'const KEY_COF =', 'function cofanieZapisz(');
const { cofanieTekst, cofanieZTekstu, COF_ZNAKOW } = new Function('arr', kod + 'return { cofanieTekst, cofanieZTekstu, COF_ZNAKOW };')((x) => (Array.isArray(x) ? x : []));
const okno = (type = 'mapa', st = {}) => ({ type, z: 1, pin: null, st });
const U = (r, wins = { a: okno(), b: okno('karta') }, floats = []) => ({ tree: { t: 's', d: 'row', r, a: { t: 'w', id: 'a' }, b: { t: 'w', id: 'b' } }, floats, wins, max: null, focus: 'a' });
const sklep = (...sp) => JSON.stringify({ spaces: sp });

test('kroki wracają w swojej kolejności, ale tylko do układu, do którego prowadziły', () => {
  const uklady = [{ id: 'x', L: U(0.7) }, { id: 'y', L: U(0.2) }], hist = { x: { undo: [{ label: 'pierwszy', t: 1, L: U(0.5) }, { label: 'drugi', t: 2, L: U(0.6) }], redo: [{ label: 'trzeci', L: U(0.8) }], redoT: 5 }, y: { undo: [{ label: 'inny', t: 3, L: U(0.1) }], redo: [] } };
  const tx = cofanieTekst(uklady, hist, false), z = cofanieZTekstu(tx, sklep(uklady[0], { id: 'y', L: U(0.3) }));
  assert.deepEqual(z.x.undo.map((k) => [k.label, k.t, k.L.tree.r]), [['pierwszy', 1, 0.5], ['drugi', 2, 0.6]]); assert.deepEqual([z.x.redo[0].L.tree.r, z.x.redoT], [0.8, 5]);
  assert.equal(z.y, undefined, 'układ y zmienił w tym czasie ktoś inny: jego ruchu nie cofamy');
});

test('nic do zapamiętania, popsuty zapis i układ, którego nie ma: pusto, bez błędu', () => {
  assert.equal(cofanieTekst([{ id: 'x', L: U(0.5) }], {}, false), null); assert.equal(cofanieTekst([{ id: 'x', L: U(0.5) }], { x: { undo: [], redo: [] } }, false), null);
  for (const zly of ['', '{', 'null', '7', '[]', '{"x":null}', '{"x":{"teraz":7}}']) assert.deepEqual(cofanieZTekstu(zly, sklep({ id: 'x', L: U(0.5) })), {});
  const tx = cofanieTekst([{ id: 'x', L: U(0.7) }], { x: { undo: [{ label: 'a', t: 1, L: U(0.5) }], redo: [] } }, false); assert.deepEqual(cofanieZTekstu(tx, sklep()), {}); assert.deepEqual(cofanieZTekstu(tx, '{zepsute'), {});
  const z = JSON.parse(cofanieTekst([{ id: 'x', L: U(0.7) }], { x: { undo: [{ label: 'a', t: 1, L: U(0.4) }, { label: 'b', t: 2, L: U(0.5) }, { label: 'c', t: 3, L: U(0.6) }], redo: [] } }, false)); z.x.undo[1].L = '{"tree":';
  assert.deepEqual(cofanieZTekstu(JSON.stringify(z), sklep({ id: 'x', L: U(0.7) })).x.undo.map((k) => k.label), ['c'], 'krok nie do odczytania ucina to, co przed nim, zamiast cofać dwa ruchy pod nazwą jednego');
});

test('okno, przez które tylko patrzy, nie zostawia kroku', () => {
  const zPodgladem = (r, x) => ({ ...U(r, { a: okno(), b: okno('karta'), o: okno('przyrzad', { oglad: { z: 'a' } }) }, [{ id: 'o', x, y: 0.1, w: 0.4, h: 0.4 }]) });
  const tx = cofanieTekst([{ id: 'x', L: zPodgladem(0.5, 0.3) }], { x: { undo: [{ label: 'granica', t: 1, L: U(0.4) }, { label: 'podgląd', t: 2, L: U(0.5) }, { label: 'przesunięcie podglądu', t: 3, L: zPodgladem(0.5, 0.1) }], redo: [] } }, false);
  const z = cofanieZTekstu(tx, sklep({ id: 'x', L: U(0.5) })); assert.deepEqual(z.x.undo.map((k) => k.label), ['granica']); assert.equal(z.x.undo[0].L.wins.o, undefined);
});

test('krok Startu zostaje jako nazwa dla domu, a układy okien mówią o kroku, na którym Start stoi teraz', () => {
  const S = (r, krok) => U(r, { a: okno('przestrzen', { krok }), b: okno('karta') }), L = S(0.6, 9);
  const hist = { x: { undo: [{ label: 'granica', t: 1, L: S(0.5, 7) }, { label: 'kafel', t: 2, start: 'a', L: S(0.6, 7) }, { label: 'dawny kafel', t: 3, start: 'a' }, { label: 'drugi kafel', t: 4, start: 'a', L: S(0.6, 8) }], redo: [{ label: 'kafel dalej', start: 'a', L: S(0.6, 10) }] } };
  const z = cofanieZTekstu(cofanieTekst([{ id: 'x', L }], hist, false), sklep({ id: 'x', L })).x;
  assert.deepEqual(z.undo.map((k) => [k.label, !!k.L, k.start]), [['granica', true, undefined], ['kafel', false, 'a'], ['dawny kafel', false, 'a'], ['drugi kafel', false, 'a']]); assert.equal(z.undo[0].L.wins.a.st.krok, 9); assert.deepEqual(z.redo, []);
  const gosc = cofanieZTekstu(cofanieTekst([{ id: 'x', L }], hist, true), sklep({ id: 'x', L })).x; assert.deepEqual(gosc.undo.map((k) => k.label), ['granica'], 'u gościa kafle wracają same po odświeżeniu, więc nie ma czego cofać');
});

test('brak miejsca: odchodzą najstarsze', () => {
  const duze = (r) => U(r, { a: okno('notatki', { t: 'x'.repeat(60000) }), b: okno('karta') }), undo = Array.from({ length: 60 }, (_, i) => ({ label: 'krok ' + i, t: i, L: duze(0.1 + i / 1000) }));
  const tx = cofanieTekst([{ id: 'x', L: duze(0.9) }], { x: { undo, redo: [] } }, false), z = cofanieZTekstu(tx, sklep({ id: 'x', L: duze(0.9) })).x; assert.ok(tx.length < COF_ZNAKOW * 1.3, tx.length); assert.equal(z.undo.at(-1).label, 'krok 59'); assert.ok(z.undo.length > 15 && z.undo.length < 60, z.undo.length);
});
