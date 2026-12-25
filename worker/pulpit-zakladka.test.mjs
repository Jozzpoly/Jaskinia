// Pulpit pod oknami zakładki (twarz/jaskinia/10-model.js: L.podloga; 25 XII 2026, Opus czatu). Ręka: proby/reka/pulpit-zakladka.cjs.
// Pilnuje tego, czego ręka nie zobaczy od razu: stare układy zostają co do znaku, śmieci nie zabierają okien, siatka puszcza okna co do piksela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), J = (x) => JSON.parse(JSON.stringify(x));
const M = new Function('clamp', 'clone', 'R', czytaj('10-model.js') + '\nreturn { validLayout, closeWin, floatOut, puscSiatke, zlozWSiatke, wolneMiejsceOkna, czystaPodloga, nowaPodloga, layoutRects, leafIds, przyLinii, PODLOGA_ZNAKOW };')((x, a, b) => Math.min(b, Math.max(a, x)), (x) => structuredClone(x), {});
const lisc = (id) => ({ t: 'w', id }), row = (r, a, b) => ({ t: 's', d: 'row', r, a, b }), col = (r, a, b) => ({ t: 's', d: 'col', r, a, b }), okno = (type = 'mapa', st = {}) => ({ type, z: 1, pin: null, st }), ZNANE = { mapa: 1, puls: 1, karta: 1, kataster: 1, wybor: 1 };
const przeglad = () => ({ tree: row(0.6, col(0.74, lisc('a'), lisc('b')), col(0.5, lisc('c'), lisc('d'))), wins: { a: okno(), b: okno('puls'), c: okno('kataster'), d: okno('karta') }, floats: [], closed: [], max: null, focus: 'a', stats: {} }), W = 1918, H = 808;

test('PZ1. układ sprzed pulpitu przechodzi bez jednej zmiany i nie dostaje pulpitu', () => {
  const L = przeglad(); assert.ok(M.validLayout(L, ZNANE)); const po = J(L); assert.ok(!('podloga' in po)); const drugi = J(po); assert.ok(M.validLayout(drugi, ZNANE)); assert.deepEqual(J(drugi), po);
  assert.equal(M.validLayout({ wins: {}, floats: [] }, ZNANE), false, 'układ bez drzewa i bez słowa o pulpicie jest zepsuty, jak dotąd');
});

test('PZ2. zamknięcie i puszczenie ostatniego okna odsłania pulpit, a zepsuty pulpit nie zabiera okien', () => {
  const L = { tree: lisc('a'), wins: { a: okno() }, floats: [], closed: [], max: null, focus: 'a', stats: {} }, L2 = J(L); assert.ok(M.closeWin(L, 'a')); assert.equal(L.tree, null); assert.equal(L.podloga.sama, 1); assert.ok(M.validLayout(L, ZNANE));
  assert.ok(M.floatOut(L2, 'a', { x: 0.1, y: 0.1, w: 0.5, h: 0.5 })); assert.equal(L2.tree, null); assert.ok(L2.podloga && L2.floats.length === 1);
  for (const zla of [7, 'x', [], { d: 5 }, { d: { uklad: 3, regula: null } }, { d: { uklad: { miejsca: { __proto__: null, a: { x: 'x' }, b: { x: 5, y: 1e9 } } }, regula: { dodane: { q: 7 }, tylko: [] } } }]) { const q = J(L2); q.podloga = zla; const przeszedl = M.validLayout(q, ZNANE); if (przeszedl) assert.ok(q.podloga && q.floats.length === 1, JSON.stringify(zla)); else assert.ok(!zla || typeof zla !== 'object' || Array.isArray(zla), JSON.stringify(zla)); }
  const zSiatka = przeglad(); zSiatka.podloga = 'śmieć'; assert.ok(M.validLayout(zSiatka, ZNANE)); assert.ok(!zSiatka.podloga, 'przy siatce zepsuty pulpit po prostu odpada');
});

test('PZ3. wskazanie na pulpit w domu zostaje całe; dwie strony, które rozminęły się o siatkę i pulpit, dają pusty pulpit z oknami, nie zgubioną zakładkę', () => {
  const w = '0123456789abcdefghjkmnpqrs'; for (const p of [{ v: 1, w, h: 'k-1', a: 4 }, { v: 1, h: 'k-1', czeka: 1 }, { v: 1, w, h: 'k-1', a: 4, czeka: 1 }]) { const L = { tree: null, wins: {}, floats: [], podloga: J(p) }; assert.ok(M.validLayout(L, ZNANE)); assert.deepEqual(J(L.podloga), p); }
  const L = { tree: null, wins: { a: okno() }, floats: [{ id: 'a', x: 0.1, y: 0.1, w: 0.4, h: 0.4, anchor: null }] }; assert.ok(M.validLayout(L, ZNANE)); assert.ok(L.podloga && L.wins.a && L.floats.length === 1);
  const S = { tree: null, wins: {}, floats: [], podloga: { v: 1, start: 1, st: { t: 0.4, zle: 9, krok: 12 } } }; assert.ok(M.validLayout(S, ZNANE)); assert.deepEqual(J(S.podloga), { v: 1, start: 1, st: { t: 0.4, krok: 12 } });
});

test('PZ4. granice: czterysta rzeczy, wielkość i śmieszne liczby', () => {
  const miejsca = {}, dodane = {}; for (let i = 0; i < 900; i++) { miejsca['d:' + i] = { x: i, y: i * 1e7, w: 1e9 }; dodane['d:' + i] = { r: 'notatka', tekst: 'x'.repeat(400) }; }
  const p = M.czystaPodloga({ v: 1, d: { uklad: { miejsca, grupy: 'x', t: 5 }, regula: { dodane } } }); assert.ok(Object.keys(p.d.uklad.miejsca).length <= 400); assert.ok(JSON.stringify(p.d).length <= M.PODLOGA_ZNAKOW * 1.5); assert.equal(p.d.uklad.t, 1); assert.deepEqual(p.d.uklad.grupy, []); for (const m of Object.values(p.d.uklad.miejsca)) assert.ok(Math.abs(m.y) <= 2e4 && m.w <= 6000);
});

test('PZ5. siatka puszcza okna co do piksela, także nad paskiem pulpitu, i składa je z powrotem w tych samych sąsiadach', () => {
  for (const [siatka, pole] of [[H, H], [H - 30, H]]) { const L = przeglad(), R = M.layoutRects(L.tree, W, siatka).wins; assert.ok(M.puscSiatke(L, W, siatka, pole)); assert.equal(L.tree, null); for (const f of L.floats) { const px = [f.x * W, f.y * pole, f.w * W, f.h * pole].map(Math.round), r = R[f.id]; assert.deepEqual(px, [r.x, r.y, r.w, r.h].map(Math.round)); assert.equal(M.przyLinii(f), false, 'nie przeskakuje na połówkę'); } assert.ok(M.validLayout(L, ZNANE)); }
  const L = przeglad(), a = M.layoutRects(L.tree, W, H).wins; M.puscSiatke(L, W, H); assert.ok(M.zlozWSiatke(L, W, H)); const b = M.layoutRects(L.tree, W, H).wins; for (const id in a) for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[id][k] - b[id][k]) <= 4, id + k); assert.ok(!L.podloga && !L.floats.length);
});

test('PZ6. okna otwierane po kolei stają obok siebie, omijają ikony i mieszczą się w polu; gdy miejsca nie ma, żadne nie leży dokładnie na innym', () => {
  const nach = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [w, h] of [[1918, 778], [2560, 1300]]) { const pole = { w, h }, stoja = []; for (const c of [{ w: w * 0.54, h: h * 0.88, prop: 0.66 }, { w: w * 0.54, h: h * 0.88, prop: 0.66 }, { w: 400, h: h * 0.62 }, { w: 450, h: Math.min(h * 0.86, 720) }]) { const r = M.wolneMiejsceOkna(c, pole, stoja); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h && r.w >= 300 && r.h >= 220, JSON.stringify(r)); assert.ok(!stoja.some((s) => nach(s, r)), JSON.stringify([w, r, stoja])); stoja.push(r); } }
  const ikony = [{ x: 20, y: 20, w: 120, h: 100 }, { x: 20, y: 140, w: 120, h: 100 }], r = M.wolneMiejsceOkna({ w: 700, h: 600 }, { w: 1600, h: 800 }, [], ikony); assert.ok(!ikony.some((i) => nach(i, r)), JSON.stringify(r));
  const l = []; for (let i = 0; i < 14; i++) { const q = M.wolneMiejsceOkna({ w: 800, h: 600 }, { w: 1366, h: 700 }, l); assert.ok(!l.some((s) => s.x === q.x && s.y === q.y), 'nie dokładnie na innym: ' + i); l.push(q); }
});
