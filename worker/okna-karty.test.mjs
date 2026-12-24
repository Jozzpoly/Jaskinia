// Okna tej jednej karty przeglądarki (twarz/jaskinia/15-store.js: oknoZLinku, bezOkienKarty, oknaKarty, zOknamiKarty). Opus czatu, 24 XII 2026.
// Ręka Fable: osiem linków po kolei zostawiło czternaście żywych okien na układzie Jozza. Ręką w przeglądarce: proby/reka/linki-po-kolei.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const S15 = T('15-store.js'), klon = (x) => structuredClone(x), sesja = new Map();
const X = new Function('clamp', 'clone', 'arr', 'obj', 'sessionStorage', 'store', T('10-model.js') + S15.slice(S15.indexOf('const znakLinku'), S15.indexOf('function loadStore')) + '\nreturn { znakLinku, oknoZLinku, bezOkienKarty, oknaKarty, zOknamiKarty, oknaKartyWczytaj, bezZnakuLinku };')(
  (x, a, b) => Math.min(b, Math.max(a, x)), klon, (x) => (Array.isArray(x) ? x : []), (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), { getItem: (k) => sesja.get(k) ?? null, setItem: (k, v) => void sesja.set(k, v), removeItem: (k) => void sesja.delete(k) }, null);
const okno = (type, st = {}, reszta = {}) => ({ type, z: 1, pin: null, st, ...reszta }), lisc = (id) => ({ t: 'w', id });
const uklad = () => ({ tree: { t: 's', d: 'row', r: 0.6, a: lisc('a'), b: lisc('b') }, wins: { a: okno('mapa'), b: okno('karta') }, floats: [], max: null, focus: 'a', stats: {} });
function zLinkiem({ boczne = false } = {}) {
  const L = uklad(), f = { id: 'l', x: 0.14, y: 0.1, w: 0.72, h: 0.8, anchor: null }; L.wins.l = okno('g-auto', { zywaDom: 'praca' }); L.floats.push(f); L.wins.l.link = X.znakLinku(L.wins.l, f); L.focus = 'l';
  if (boczne) { L.wins.s = okno('g-pod-reka'); L.floats.push({ id: 's', przy: 'l', szer: 300, x: 0, y: 0, w: 0.4, h: 0.4 }); }
  return { cur: 'u', views: { l: { z: 2 } }, spaces: [{ id: 'u', L }, { id: 'inny', L: uklad() }] };
}

test('OK1. okna z linku nie ma w tym, co się zapisuje, razem z panelem przy nim; ekran się nie zmienia, a z powrotem stoi to samo', () => {
  const st = zLinkiem({ boczne: true }), przed = JSON.stringify(st), z = X.bezOkienKarty(st), L = z.spaces[0].L;
  assert.deepEqual([Object.keys(L.wins), L.floats, L.focus], [['a', 'b'], [], null]); assert.equal(JSON.stringify(st), przed); assert.equal(X.bezOkienKarty(z), z, 'bez takich okien nic nie kopiuje'); assert.equal(z.spaces[1], st.spaces[1]);
  const wrocone = X.zOknamiKarty(klon({ ...z, views: {} }), X.oknaKarty(st)); assert.deepEqual(wrocone.spaces, st.spaces); assert.deepEqual(wrocone.views, st.views);
});
test('OK2. pierwszy ruch ręki robi z niego zwykłe okno: przesunięte, rozciągnięte, dokowane, nazwane, z inną grą albo innym narzędziem', () => {
  const ruchy = { przesunięte: (L) => { L.floats[0].x = 0.2; }, rozciągnięte: (L) => { L.floats[0].w = 0.5; }, zakotwiczone: (L) => { L.floats[0].anchor = { side: 'right', leaves: ['a'] }; }, dokowane: (L) => { L.tree = { t: 's', d: 'row', r: 0.5, a: L.tree, b: lisc('l') }; L.floats = []; }, nazwane: (L) => { L.wins.l.title = 'Moje auto'; }, 'inna gra': (L) => { L.wins.l.pin = 'JV'; }, 'inne narzędzie': (L) => { L.wins.l.st.gosc = { id: 'x' }; } };
  for (const [n, f] of Object.entries(ruchy)) { const st = zLinkiem(); f(st.spaces[0].L); assert.equal(X.oknoZLinku(st.spaces[0].L, 'l'), false, n); assert.equal(X.bezOkienKarty(st), st, n + ': zapisuje się jak każde'); }
  const st = zLinkiem(); st.spaces[0].L.max = 'l'; assert.ok(X.oknoZLinku(st.spaces[0].L, 'l'), 'na cały ekran to jeszcze nie ustawianie'); assert.equal(X.bezOkienKarty(st).spaces[0].L.max, null);
});
test('OK3. telefon wkłada okno w drzewo: zapisany układ zostaje taki, jaki jest na komputerze, a jedyne okno układu nigdy nie znika', () => {
  const st = { cur: 'u', views: {}, spaces: [{ id: 'u', L: uklad() }] }, L = st.spaces[0].L, przed = JSON.stringify(L.tree); L.wins.l = okno('g-auto'); L.wins.l.link = X.znakLinku(L.wins.l, null); L.tree = { ...L.tree, a: { t: 's', d: 'col', r: 0.5, a: lisc('a'), b: lisc('l') } };
  assert.equal(JSON.stringify(X.bezOkienKarty(st).spaces[0].L.tree), przed); assert.deepEqual(X.zOknamiKarty(klon(X.bezOkienKarty(st)), X.oknaKarty(st)).spaces, st.spaces);
  const samo = { cur: 'u', spaces: [{ id: 'u', L: { ...uklad(), tree: lisc('l'), wins: { l: klon(L.wins.l) } } }] }; assert.equal(X.bezOkienKarty(samo), samo);
});
test('OK4. po odświeżeniu wracają tylko okna z linków, oglądana praca nie; popsuty zapis karty nic nie psuje, a kopia układu ma je jako zwykłe', () => {
  const st = zLinkiem(), L = st.spaces[0].L; L.wins.o = okno('przyrzad', { oglad: { z: 'a', max: false } }); L.floats.push({ id: 'o', x: 0.1, y: 0.1, w: 0.5, h: 0.5, anchor: null });
  assert.deepEqual(X.oknaKarty(st).map((x) => x.id).sort(), ['l', 'o']); assert.deepEqual(X.oknaKarty(st, true).map((x) => x.id), ['l']);
  sesja.set('jaskinia:okna-karty', JSON.stringify(X.oknaKarty(st, true))); assert.equal(X.oknaKartyWczytaj().length, 1);
  for (const zly of ['', '{', '{}', 'null', '[1,null,{"id":7}]', '[{"id":"l","w":{"type":"mapa"},"f":{"id":"inne"}}]', '[{"id":"l","w":null,"f":null}]']) { sesja.set('jaskinia:okna-karty', zly); assert.deepEqual(X.oknaKartyWczytaj(), [], zly); }
  assert.equal(X.oknoZLinku(X.bezZnakuLinku(klon(L)), 'l'), false);
});
