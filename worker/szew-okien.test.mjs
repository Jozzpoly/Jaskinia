// Granica dwóch okien na pulpicie i miejsce, które zostaje obok (twarz/jaskinia/10-model.js: szewOkien, miejsceWolne; 25 XII 2026, Opus czatu). Ręka: proby/reka/szew-okien.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kod = readFileSync(new URL('../twarz/jaskinia/10-model.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const { szewOkien, miejsceWolne, naMiejsce, MIEJSCA } = new Function(kod + '\nreturn { szewOkien, miejsceWolne, naMiejsce, MIEJSCA };')();
const o = (id, x, y, w, h) => ({ id, x, y, w, h }), W = 1600, H = 800, naKrawedzi = (id, m) => { const f = { id, x: 0.2, y: 0.2, w: 0.3, h: 0.4 }; naMiejsce(f, m); return f; };

test('SZ1. dwie połowy mają wspólną granicę z obu stron i wiedzą, jak daleko może pójść', () => {
  const l = [o('gra', 0, 0, 800, H), o('edytor', 800, 0, 800, H)], s = szewOkien(l, 'gra', 'e'); assert.deepEqual([s.linia, s.przed, s.po, s.od, s.dok, s.c, s.d], [800, ['gra'], ['edytor'], 260, 1340, 0, H]); assert.deepEqual(szewOkien(l, 'edytor', 'w'), s, 'z drugiej strony ta sama');
  assert.equal(szewOkien(l, 'gra', 'w'), null); assert.equal(szewOkien(l, 'gra', 's'), null);
});
test('SZ2. połowa i dwie ćwiartki: pionowa granica rusza wszystkie trzy, pozioma tylko ćwiartki', () => {
  const l = [o('gra', 0, 0, 800, H), o('a', 800, 0, 800, 400), o('b', 800, 400, 800, 400)]; for (const [id, k] of [['gra', 'e'], ['a', 'w'], ['b', 'w']]) { const s = szewOkien(l, id, k); assert.deepEqual([s.przed, s.po.sort()], [['gra'], ['a', 'b']], id); }
  const p = szewOkien(l, 'a', 's'); assert.deepEqual([p.linia, p.przed, p.po, p.od, p.dok], [400, ['a'], ['b'], 150, 650]);
});
test('SZ3. cztery w jednym punkcie: bok rusza swoją parę, róg wszystkie cztery', () => {
  const l = [o('lg', 0, 0, 800, 400), o('pg', 800, 0, 800, 400), o('ld', 0, 400, 800, 400), o('pd', 800, 400, 800, 400)]; const s = szewOkien(l, 'lg', 'e'); assert.deepEqual([s.przed, s.po], [['lg'], ['pg']]);
  const r = szewOkien(l, 'lg', 'e', 260, 150, true); assert.deepEqual([r.przed.sort(), r.po.sort()], [['ld', 'lg'], ['pd', 'pg']]);
});
test('SZ4. okna, które tylko się stykają, nie są parą: różna długość, sam róg, odstęp; dwa na tym samym miejscu idą razem', () => {
  assert.equal(szewOkien([o('a', 0, 0, 500, 600), o('b', 500, 0, 500, 300)], 'a', 'e'), null, 'jedno krótsze: zostałaby dziura'); assert.equal(szewOkien([o('a', 0, 0, 500, 300), o('b', 500, 300, 500, 300)], 'a', 'e'), null, 'sam róg'); assert.equal(szewOkien([o('a', 0, 0, 500, 300), o('b', 520, 0, 500, 300)], 'a', 'e'), null, 'odstęp');
  const s = szewOkien([o('a', 0, 0, 800, H), o('pod', 0, 0, 800, H), o('b', 800, 0, 800, H)], 'b', 'w'); assert.deepEqual(s.przed.sort(), ['a', 'pod']); assert.equal(szewOkien([o('a', 0, 0, 200, H), o('b', 200, 0, 200, H)], 'a', 'e'), null, 'nie ma dokąd');
});
test('SZ5. obok okna, któremu zmienił szerokość, następne bierze resztę; ćwiartka dopasowuje się w pionie', () => {
  const gra = naKrawedzi('gra', 'lewa'); gra.w = 0.65; assert.deepEqual(miejsceWolne('prawa', [gra], 'nowe').map((v) => +v.toFixed(3)), [0.65, 0, 0.35, 1]); assert.deepEqual(miejsceWolne('pg', [gra], 'nowe').map((v) => +v.toFixed(3)), [0.65, 0, 0.35, 0.5]); assert.deepEqual(miejsceWolne('lewa', [gra], 'nowe'), MIEJSCA.lewa, 'na tym samym miejscu połowa jest połową');
  const g = naKrawedzi('g', 'pg'); Object.assign(g, { x: 0.65, w: 0.35, h: 0.3 }); assert.deepEqual(miejsceWolne('pd', [gra, g], 'nowe').map((v) => +v.toFixed(3)), [0.65, 0.3, 0.35, 0.7]); assert.deepEqual(miejsceWolne('prawa', [{ ...gra, w: 0.95 }], 'nowe'), MIEJSCA.prawa, 'gdy prawie nic nie zostaje, bierze połowę');
  assert.deepEqual(miejsceWolne('prawa', [{ id: 'x', x: 0, y: 0, w: 0.7, h: 1 }], 'nowe'), MIEJSCA.prawa, 'okno, które nikt nie postawił na krawędzi, nic nie zmienia'); const f = { id: 'n', x: 0.1, y: 0.1, w: 0.4, h: 0.4 }; naMiejsce(f, 'prawa', undefined, [gra, f]); assert.deepEqual([+f.x.toFixed(2), +f.w.toFixed(2), f.przed.w], [0.65, 0.35, 0.4]);
});
