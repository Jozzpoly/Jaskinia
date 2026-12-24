// Mapa działek (twarz/app.js: squarify z planem): zmiana rozmiaru okna rozciąga mapę, a nie przestawia jej. Obca ręka, 24 XII: „gdy zmieni się rozmiar okna, rodziny same zmieniają miejsca”.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const t = readFileSync(new URL('../twarz/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), a = t.indexOf('function squarify('), b = t.indexOf('/* ---------------- the parcel map', a); assert.ok(a > 0 && b > a);
const squarify = new Function(t.slice(a, b) + 'return squarify;')();
const W = [2045, 2026, 1870, 1486, 1200, 900, 480, 470, 300, 120, 60, 14].map((v, i) => ({ id: 'p' + i, v })), suma = W.reduce((s, x) => s + x.v, 0), PLAN = { w: 1000, h: 625 };
// kto stoi na lewo od kogo i nad kim: to jest porządek, który oko pamięta
const porzadek = (l) => l.flatMap((p) => l.filter((q) => q !== p).map((q) => `${p.id}${p.x + p.w <= q.x + 1e-6 ? '←' : p.y + p.h <= q.y + 1e-6 ? '↑' : '·'}${q.id}`)).sort().join(' ');

test('pola są proporcjonalne do wag, wypełniają okno i nie nachodzą na siebie, z planem i bez', () => {
  for (const [w, h, plan] of [[1300, 700, PLAN], [900, 700, PLAN], [620, 400, null], [300, 900, { w: 480, h: 780 }]]) {
    const l = squarify(W, 10, 20, w, h, plan); assert.equal(l.length, W.length);
    for (const p of l) { assert.ok(Math.abs(p.w * p.h - (w * h * p.v) / suma) < 1e-6 * w * h, `${p.id} w ${w}×${h}`); assert.ok(p.x >= 10 - 1e-6 && p.y >= 20 - 1e-6 && p.x + p.w <= 10 + w + 1e-6 && p.y + p.h <= 20 + h + 1e-6); }
    for (const p of l) for (const q of l) if (p !== q) assert.ok(Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) < 1e-6 || Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) < 1e-6, `${p.id} i ${q.id}`);
  }
});
test('z planem sąsiedzi zostają sąsiadami przy każdej szerokości; bez planu się przestawiali', () => {
  const zPlanem = [[1300, 700], [1100, 700], [1000, 780], [1900, 700]].map(([w, h]) => porzadek(squarify(W, 0, 0, w, h, PLAN))); assert.equal(new Set(zPlanem).size, 1);
  const bez = [[1300, 700], [1100, 700], [1000, 780], [1900, 700]].map(([w, h]) => porzadek(squarify(W, 0, 0, w, h))); assert.ok(new Set(bez).size > 1);
});
test('przy rozmiarze planu wynik jest ten sam co bez niego', () => { assert.deepEqual(squarify(W, 0, 0, 1000, 625, PLAN).map((p) => [p.id, +p.x.toFixed(4), +p.y.toFixed(4), +p.w.toFixed(4)]), squarify(W, 0, 0, 1000, 625).map((p) => [p.id, +p.x.toFixed(4), +p.y.toFixed(4), +p.w.toFixed(4)])); });
