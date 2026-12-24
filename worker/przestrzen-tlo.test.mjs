// Tło Startu (twarz/przestrzen/tlo.mjs, 24 XII 2026, Opus czatu): co wolno zapisać w układzie i czy widok za oknem mówi prawdę o dniu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { czysteTlo, toSamoTlo, slonce, ksiezyc, ileNocy, malujZaOknem, BARWY_TLA, PRZYGASZENIE_MAX } from '../twarz/przestrzen/tlo.mjs';

process.env.TZ = 'Europe/Warsaw';
const ID = '0123456789abcdefghjkmnpqrs';
test('TL1. układ przyjmuje tylko tło, które umie pokazać, a przygaszenie nigdy nie zakrywa go całego', () => {
  assert.deepEqual(czysteTlo({ r: 'barwa', b: 2, p: 0.333 }), { r: 'barwa', b: 2, p: 0.33 }); assert.deepEqual(czysteTlo({ r: 'okno' }), { r: 'okno' }); assert.deepEqual(czysteTlo({ r: 'wzor', w: 'kratka', p: 0.5 }), { r: 'wzor', w: 'kratka' });
  assert.deepEqual(czysteTlo({ r: 'rzecz', id: ID, p: 7, obce: 1 }), { r: 'rzecz', id: ID, p: PRZYGASZENIE_MAX }); assert.deepEqual(czysteTlo({ r: 'gra', repo: 'X' }), { r: 'gra', repo: 'X' });
  for (const zle of [null, undefined, 'okno', {}, { r: 'barwa', b: BARWY_TLA.length }, { r: 'barwa', b: 1.5 }, { r: 'wzor', w: 'kropki' }, { r: 'wzor', w: 'x' }, { r: 'rzecz', id: 'javascript:1' }, { r: 'gra', repo: '' }, { r: 'link', url: 'https://x' }]) assert.equal(czysteTlo(zle), null, JSON.stringify(zle));
  assert.ok(toSamoTlo({ r: 'okno', p: 0.2 }, { r: 'okno' })); assert.ok(!toSamoTlo({ r: 'barwa', b: 1 }, { r: 'barwa', b: 2 })); assert.ok(toSamoTlo(null, { r: 'wzor', w: 'kropki' }));
});
test('TL2. wschód i zachód zgadzają się z dokładnym rachunkiem dla Warszawy co do dziesięciu minut, także po zmianie czasu', () => {
  // godziny policzone osobno algorytmem NOAA (Meeus) dla 52,23 N 21,01 E
  for (const [m, d, w, z] of [[11, 24, 7 + 44 / 60, 15 + 27 / 60], [5, 21, 4 + 14 / 60, 21 + 1 / 60], [2, 20, 5 + 39 / 60, 17 + 49 / 60], [8, 23, 6 + 23 / 60, 18 + 32 / 60]]) { const s = slonce(new Date(2026, m, d, 12)); assert.ok(Math.abs(s.wschod - w) < 0.17, `${d}.${m + 1} wschód ${s.wschod.toFixed(2)} i ${w.toFixed(2)}`); assert.ok(Math.abs(s.zachod - z) < 0.17, `${d}.${m + 1} zachód ${s.zachod.toFixed(2)} i ${z.toFixed(2)}`); }
  const s = slonce(new Date(2026, 11, 24)); assert.equal(ileNocy(s, 12), 0); assert.equal(ileNocy(s, 22), 1); assert.equal(ileNocy(s, 3), 1); assert.ok(ileNocy(s, 15.9) > 0 && ileNocy(s, 15.9) < 1);
});
test('TL3. faza księżyca: w Wigilię 2026 pełnia, dwa tygodnie wcześniej nów', () => {
  assert.ok(Math.abs(ksiezyc(new Date(Date.UTC(2026, 11, 24, 1, 28))) - 0.5) < 0.03); const n = ksiezyc(new Date(Date.UTC(2026, 11, 9, 0, 52))); assert.ok(n < 0.03 || n > 0.97, String(n));
});
test('TL4. widok rysuje się dla każdej godziny i pory roku bez błędu, a światło w chacie pali się od zmierzchu', () => {
  const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : /Gradient/.test(String(k)) ? (...a) => { assert.ok(a.every(Number.isFinite), String(k)); return { addColorStop() {} }; } : (...a) => { for (const x of a) if (typeof x === 'number') assert.ok(Number.isFinite(x), String(k)); }), set: (o, k, v) => { if (typeof v === 'string' && /^rgb/.test(v)) assert.ok(!/NaN|undefined/.test(v), v); o[k] = v; return true; } });
  for (let m = 0; m < 12; m++) for (let h = 0; h < 24; h += 1.5) for (const [W, H] of [[1400, 860], [112, 70], [360, 640]]) malujZaOknem(g, W, H, new Date(2026, m, 1 + ((m * 7) % 27), Math.floor(h), (h % 1) * 60));
  assert.equal(malujZaOknem(g, 100, 60, new Date(2026, 11, 24, 21)).swieci, true); assert.equal(malujZaOknem(g, 100, 60, new Date(2026, 11, 24, 12)).swieci, false); assert.equal(malujZaOknem(g, 100, 60, new Date(2026, 11, 24, 3)).swieci, false);
});
