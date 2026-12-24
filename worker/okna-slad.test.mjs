// Miejsce po zamkniętym oknie (twarz/jaskinia/10-model.js: zostawSlad, naSlad). Opus czatu, 24 XII 2026.
// Jego nagranie z 24 XII, 16:18, „Granie”: zamknięta gra oddała całe okno liście, a następna stanęła nad nią jako pływająca; 13 sekund układania od nowa ręką.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const S = readFileSync(new URL('../twarz/jaskinia/10-model.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const M = new Function('clamp', 'clone', 'R', S + '\nreturn { zostawSlad, naSlad, closeWin, validLayout, leafIds, layoutRects, SLADOW };')((x, a, b) => Math.min(b, Math.max(a, x)), (x) => structuredClone(x), {});
const lisc = (id) => ({ t: 'w', id }), row = (r, a, b) => ({ t: 's', d: 'row', r, a, b }), col = (r, a, b) => ({ t: 's', d: 'col', r, a, b }), okno = (type, st = {}) => ({ type, z: 1, pin: null, st });
const [W, H] = [1900, 900], ZNANE = { zagraj: 1, gra: 1, spis: 1, przyrzad: 1, karta: 1, wybor: 1 };
const granie = () => ({ tree: row(0.2, lisc('lista'), lisc('g1')), wins: { lista: okno('zagraj'), g1: okno('gra') }, floats: [], closed: [], max: null, focus: 'g1', stats: {} });
const zamknij = (L, id) => { M.zostawSlad(L, id); assert.ok(M.closeWin(L, id)); };
const otworz = (L, id, type, st) => { L.wins[id] = okno(type, st); return M.naSlad(L, id, W, H); };
const miejsce = (L, id) => { const r = M.layoutRects(L.tree, W, H).wins[id]; return r && [r.x, r.y, r.w, r.h].map(Math.round); };

test('SL1. następna gra staje tam, gdzie stała zamknięta, tej samej szerokości; lista wraca do swojej', () => {
  const L = granie(), g = miejsce(L, 'g1'), l = miejsce(L, 'lista'); zamknij(L, 'g1'); assert.deepEqual(miejsce(L, 'lista')[2], W, 'bez gry lista ma całe okno');
  assert.ok(otworz(L, 'g2', 'gra')); assert.deepEqual([miejsce(L, 'g2'), miejsce(L, 'lista'), L.floats.length], [g, l, 0]);
});
test('SL2. to samo w układzie z trzema oknami i gdy w międzyczasie ruszył inną granicę: ona zostaje, gdzie ją dał', () => {
  const L = granie(); L.tree = row(0.31, col(0.62, lisc('lista'), lisc('sp')), lisc('g1')); L.wins.sp = okno('spis'); const g = miejsce(L, 'g1'); zamknij(L, 'g1'); L.tree.r = 0.4; assert.ok(otworz(L, 'g2', 'gra'));
  assert.deepEqual(miejsce(L, 'g2'), g); const a = miejsce(L, 'lista'), b = miejsce(L, 'sp'); assert.equal(Math.round((a[3] / (a[3] + b[3])) * 10), 4, 'jego granica między listą a spisem');
});
test('SL3. okno pływające wraca pływające, w tym samym miejscu; narzędzia mają każde swoje', () => {
  const L = granie(); L.wins.p = okno('przyrzad', { url: '/a' }); L.floats.push({ id: 'p', x: 0.6, y: 0.1, w: 0.3, h: 0.5, anchor: null }); zamknij(L, 'p');
  assert.equal(otworz(L, 'q', 'przyrzad', { url: '/b' }), false, 'inne narzędzie nie bierze cudzego miejsca'); delete L.wins.q; assert.ok(otworz(L, 'p2', 'przyrzad', { url: '/a' })); assert.deepEqual(L.floats, [{ id: 'p2', x: 0.6, y: 0.1, w: 0.3, h: 0.5, anchor: null }]);
});
test('SL4. gdy przebudował wszystko od tamtej pory, nikt nie zgaduje; jedyne okno, puste i panel przy oknie śladu nie zostawiają', () => {
  const L = granie(); zamknij(L, 'g1'); L.tree = row(0.5, lisc('x'), lisc('y')); L.wins = { x: okno('spis'), y: okno('karta') }; assert.equal(otworz(L, 'g2', 'gra'), false); assert.equal(L.floats.length, 0);
  const J = { ...granie(), tree: lisc('g1'), wins: { g1: okno('gra') } }; M.zostawSlad(J, 'g1'); assert.equal(J.slady, undefined); const P = granie(); P.wins.g1.type = 'wybor'; M.zostawSlad(P, 'g1'); assert.equal(P.slady, undefined);
  const Q = granie(); Q.wins.b = okno('karta'); Q.floats.push({ id: 'b', przy: 'g1', szer: 300, x: 0, y: 0, w: 0.4, h: 0.4 }); M.zostawSlad(Q, 'b'); assert.equal(Q.slady, undefined);
});
test('SL5. ślad przeżywa zapis i naprawę układu, popsuty odpada, a mapa nie rośnie bez końca', () => {
  const L = granie(); zamknij(L, 'g1'); const L2 = JSON.parse(JSON.stringify(L)); L2.slady.zly = { id: 'z', before: { t: 's' } }; L2.slady.pusty = null; assert.ok(M.validLayout(L2, ZNANE)); assert.deepEqual(Object.keys(L2.slady), ['gra']); assert.ok(otworz(L2, 'g2', 'gra'));
  const D = granie(); for (let i = 0; i < 40; i++) { D.wins['p' + i] = okno('przyrzad', { url: '/' + i }); D.floats.push({ id: 'p' + i, x: 0, y: 0, w: 0.3, h: 0.3, anchor: null }); zamknij(D, 'p' + i); } assert.equal(Object.keys(D.slady).length, M.SLADOW); assert.ok(D.slady['przyrzad /39'] && !D.slady['przyrzad /0']);
});
