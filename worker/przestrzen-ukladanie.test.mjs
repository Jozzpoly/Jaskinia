import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../twarz/przestrzen/ukladanie.mjs';

const r = (id, x, y, w = 100, h = 80) => ({ id, x, y, w, h });
const mapa = (L) => new Map(L.map((q) => [q.id, q]));
const nach = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('ramka obejmuje zaznaczone z nagłówkiem, a należy do niej ten, czyj środek w niej leży', () => {
  const L = [r('a', 100, 100), r('b', 220, 100), r('c', 600, 600)], rama = U.ramkaWokol(L.slice(0, 2));
  assert.ok(rama.y < 100 - U.NAGLOWEK + 1 && rama.x < 100 && rama.x + rama.w > 320);
  const cz = U.czlonkowieRam([{ id: 'g', rama }], mapa(L));
  assert.deepEqual(cz.get('g'), ['a', 'b']);
  assert.deepEqual(U.czlonkowieRam([{ id: 'g', rama, zwinieta: true, czlonkowie: ['c'] }], mapa(L)).get('g'), ['c']);
});

test('dwie ramki jedna w drugiej: kafel należy do mniejszej', () => {
  const cz = U.czlonkowieRam([{ id: 'duza', rama: { x: 0, y: 0, w: 900, h: 900 } }, { id: 'mala', rama: { x: 50, y: 50, w: 200, h: 200 } }], mapa([r('a', 80, 80), r('b', 500, 500)]));
  assert.deepEqual([cz.get('mala'), cz.get('duza')], [['a'], ['b']]);
});

test('układanie w kolumny: porządek, łamanie kolumny, przeszkody, bez nachodzenia', () => {
  const L = [r('c', 0, 0), r('a', 5, 5), r('b', 9, 9), r('d', 1, 1)], przeszkoda = { x: 0, y: 100, w: 100, h: 60 };
  const p = U.ulozWKolumny(L, { x: 0, y: 0, wys: 400, porownaj: (a, b) => (a.id < b.id ? -1 : 1), przeszkody: [przeszkoda] });
  const po = L.map((q) => ({ ...q, ...p.get(q.id) }));
  assert.deepEqual(p.get('a'), { x: 0, y: 0 });
  assert.ok(p.get('b').y >= 160);
  for (const a of po) { assert.ok(!nach(a, przeszkoda), a.id); for (const b of po) if (a !== b) assert.ok(!nach(a, b), a.id + b.id); }
});

test('układanie według rodzaju zaczyna nową kolumnę dla każdej grupy', () => {
  const p = U.ulozWKolumny([r('a', 0, 0), r('b', 0, 0), r('c', 0, 0)], { x: 0, y: 0, wys: 900, grupa: (q) => (q.id === 'b' ? 'z' : 'a') });
  assert.equal(p.get('a').x, p.get('c').x); assert.ok(p.get('b').x > p.get('a').x);
});

test('rozsuń rusza tylko nachodzące i kończy bez nachodzenia', () => {
  const L = [r('a', 0, 0, 200, 150), r('b', 50, 40), r('c', 600, 600)], p = U.rozsun(L);
  assert.deepEqual([...p.keys()], ['b']);
  const po = L.map((q) => ({ ...q, ...(p.get(q.id) || {}) }));
  assert.ok(!nach(po[0], po[1]));
  assert.ok(Math.hypot(po[1].x - 50, po[1].y - 40) <= 170);
  assert.equal(U.rozsun([r('a', 0, 0), r('b', 200, 0)]).size, 0);
});

test('siatka i równe odstępy trzech w rzędzie', () => {
  assert.deepEqual(U.doSiatki({ x: 35, y: 37 }), { x: 24, y: 48 });
  const inne = [r('a', 0, 0), r('b', 130, 0)];
  const e = U.rowneOdstepy(r('n', 263, 2), inne, { tol: 7 });
  assert.equal(263 + e.dx, 260); assert.equal(e.odstepy.length, 2); assert.equal(e.dy, null);
  const s = U.rowneOdstepy(r('n', 175, 0, 40), [r('a', 0, 0), r('b', 300, 0)], { tol: 7 });
  assert.equal(175 + s.dx, 180);
});

test('strzałki idą do najbliższego w pasie, a litery skaczą po nazwach', () => {
  const M = mapa([r('a', 0, 0), r('b', 120, 0), r('c', 110, 300), r('d', 400, 0)]);
  assert.equal(U.najblizszy(M, 'a', 1, 0), 'b'); assert.equal(U.najblizszy(M, 'b', 0, 1), 'c'); assert.equal(U.najblizszy(M, 'a', -1, 0), null);
  const L = [{ id: 1, nazwa: 'Łódź' }, { id: 2, nazwa: 'Anvil' }, { id: 3, nazwa: 'Antek' }];
  assert.equal(U.skokPoLiterach(L, null, 'l'), 1); assert.equal(U.skokPoLiterach(L, null, 'anv'), 2);
  assert.equal(U.skokPoLiterach(L, 3, 'a'), 2); assert.equal(U.skokPoLiterach(L, 2, 'aa'), 3); assert.equal(U.skokPoLiterach(L, null, 'q'), null);
});
