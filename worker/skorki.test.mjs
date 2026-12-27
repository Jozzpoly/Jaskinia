// Skórki modelu, bez ekranu (twarz/skorki.mjs). 27 XII 2026, Opus czatu. Ręka: proby/reka/skorki.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as SK from '../twarz/skorki.mjs';
import * as R from '../twarz/warsztat-tekstur.mjs';
import * as Z from '../twarz/zywe-warstwy.mjs';
import { naHsl } from '../twarz/barwa.mjs';
import { gdzieModelu } from '../twarz/blockbench.mjs';
import { kafel, piksele, barwyKafla, rgba, maluj, znakBarwy, klatkiZ } from '../twarz/tekstury.mjs';
const W = 16, wiersze = (f) => Object.fromEntries(Array.from({ length: W }, (_, y) => [String(y).padStart(2, '0'), Array.from({ length: W }, (_v, x) => f(x, y)).join('')]));
// nadwozie: drewno w trzech odcieniach, zielony pas, czarna rama i białe światło; koło: szara opona, stalowa felga
const praca = () => ({ format: 'tekstury/1', bok: W, kafle: [
  { id: 'nad', nazwa: 'nadwozie', w: W, h: W, barwy: { a: '#96623a', b: '#4a2e1a', c: '#b48048', d: '#607a4a', e: '#0a0a0c', f: '#ffffff' }, px: wiersze((x, y) => (y === 0 ? 'e' : y === 1 && x < 2 ? 'f' : y > 12 ? 'd' : (x + y) % 7 === 0 ? 'c' : y % 5 === 4 ? 'b' : 'a')) },
  { id: 'kolo', nazwa: 'koło', w: W, h: W, barwy: { a: '#2c2c32', b: '#aaacb4' }, px: wiersze((x, y) => (Math.hypot(x - 7.5, y - 7.5) < 4 ? 'b' : 'a')) },
  { id: 'inny', nazwa: 'inny', w: W, h: W, barwy: { a: '#335577' }, px: wiersze(() => 'a') }], modele: [{ id: 'woz', nazwa: 'Wóz', tekstury: [{ i: 0, kafel: 'nad' }, { i: 1, kafel: 'kolo' }] }] });
const kop = (x) => JSON.parse(JSON.stringify(x)), px = (s, id) => Buffer.from(piksele(s, kafel(s, id))).toString('hex'), ma = (s, id, x, y) => [...piksele(s, kafel(s, id)).slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
const odTonu = (a, b) => Math.abs(((a - b + 0.5) % 1 + 1) % 1 - 0.5);

test('SK1. lakier idzie za jego malowaniem: główna barwa dostaje ton lakieru, dodatek swój, a kolejność jasności, czerń, biel i stal zostają', () => {
  const s = praca(), g = SK.rodziny(s, ['nad', 'kolo']); assert.equal(g.a.t, 'ton'); assert.ok(odTonu(g.a.h, naHsl('#96623a')[0]) < 0.03); assert.ok(odTonu(g.b.h, naHsl('#607a4a')[0]) < 0.03);
  for (const l of Object.keys(SK.LAKIERY)) { const prz = { l, g }, [, gl, dod] = SK.LAKIERY[l], q = ['#4a2e1a', '#96623a', '#b48048'].map((b) => naHsl(SK.przebarw(b, prz))), d = naHsl(SK.przebarw('#607a4a', prz));
    if (naHsl(gl)[1] > 0.3) for (const v of q) assert.ok(odTonu(v[0], naHsl(gl)[0]) < 0.04, l + ' główna'); if (naHsl(dod)[1] > 0.3) assert.ok(odTonu(d[0], naHsl(dod)[0]) < 0.04, l + ' dodatek');
    assert.ok(q[0][2] < q[1][2] && q[1][2] < q[2][2], l + ': cień zostaje cieniem, a światło światłem'); for (const b of ['#0a0a0c', '#ffffff', '#aaacb4', '#2c2c32']) assert.equal(SK.przebarw(b, prz), b, l + ' nie rusza ' + b); }
  assert.equal(SK.przebarw('#96623a80', { l: 'granat', g }).length, 9, 'przezroczystość zostaje'); assert.equal(SK.rodziny({ kafle: [] }, ['x']), null);
});
test('SK2. model bez barw (stal) dostaje lakier na szarości, a barwny dodatek zostaje dodatkiem', () => {
  const s = praca(); s.kafle[0].barwy = { a: '#8a8c90', b: '#54565a', c: '#a8aaae', d: '#b03020', e: '#0a0a0c', f: '#ffffff' }; const g = SK.rodziny(s, ['nad']); assert.equal(g.a.t, 'szare'); assert.ok(g.b); const b = naHsl(SK.przebarw('#8a8c90', { l: 'las', g })); assert.ok(odTonu(b[0], naHsl(SK.LAKIERY.las[1])[0]) < 0.04 && b[1] > 0.3); assert.equal(SK.przebarw('#0a0a0c', { l: 'las', g }), '#0a0a0c');
});
test('SK3. osiem propozycji to osiem różnych lakierów, za każdym razem te same dla tego samego losu; na modelu, w którym piksel leży na wielu ścianach, bez błota i śniegu', () => {
  const l = SK.proponuj(5, 8), nazwy = l.map(SK.nazwa); assert.equal(new Set(l.map((q) => q.l)).size, 8); assert.equal(new Set(nazwy).size, 8); assert.deepEqual(SK.proponuj(5, 8), l); assert.notDeepEqual(SK.proponuj(6, 8).map(SK.nazwa), nazwy); assert.ok(new Set(l.map((q) => q.z)).size >= 7);
  assert.ok(SK.proponuj(5, 8, { plaskie: true }).every((q) => !SK.PRZEJSCIA[q.z][2])); assert.ok(SK.proponuj(5, 8, { zuzycie: false }).every((q) => q.z === null && q.l)); const bez = SK.proponuj(5, 8, { barwy: false }); assert.ok(bez.length === 7 && bez.every((q) => !q.l) && new Set(bez.map((q) => q.z)).size === 7);
  for (const [, [slowo, w]] of Object.entries(SK.PRZEJSCIA)) for (const [r, u] of w) { assert.ok(Z.REGULY[r], slowo + ' ' + r); for (const k in u) { const [, a, b] = Z.REGULY[r].suwaki[k] || []; for (const v of [].concat(u[k])) assert.ok(v >= a && v <= b, slowo + ' ' + r + '.' + k); } }
});
test('SK4. skórka to odmiana każdej tekstury modelu: pierwsza się nie zmienia, cudzy kafel też, a gdzieModelu umie w nią ubrać', () => {
  const s = praca(), przed = kop(s), g = SK.rodziny(s, ['nad', 'kolo']), q = SK.zrob(s, 'woz', { l: 'granat', z: 'bloto', los: 7, g }); assert.deepEqual(Object.keys(q.na), ['nad', 'kolo']); for (const id of ['nad', 'kolo', 'inny']) assert.equal(px(s, id), px(przed, id)); assert.equal(q.nazwa, 'Granat, w błocie');
  assert.ok(odTonu(naHsl('#' + Buffer.from(ma(s, q.na.nad, 3, 3)).toString('hex'))[0], naHsl(SK.LAKIERY.granat[1])[0]) < 0.04); const zywe = kafel(s, q.na.nad).warstwy.filter((l) => l.zywa); assert.deepEqual(zywe.map((l) => l.zywa.r), ['katy', 'przetarcia', 'bloto']); assert.deepEqual(zywe.map((l) => l.zywa.g), kafel(s, q.na.kolo).warstwy.filter((l) => l.zywa).map((l) => l.zywa.g), 'błoto ma jedną wysokość na wszystkich obrazach modelu');
  const m = s.modele[0]; assert.deepEqual(gdzieModelu(m), { 0: 'nad', 1: 'kolo' }); assert.deepEqual(gdzieModelu(m, null, 0, q.id), { 0: q.na.nad, 1: q.na.kolo }); assert.deepEqual(gdzieModelu(m, s, 0, 'Granat, w błocie'), { 0: q.na.nad, 1: q.na.kolo }); assert.deepEqual(gdzieModelu(m, s, 0, 'nie ma takiej'), { 0: 'nad', 1: 'kolo' }); assert.equal(SK.czyja(m, q.na.kolo).id, q.id); assert.equal(SK.czyja(m, 'nad'), null);
  const r = SK.zrob(s, 'woz', { l: 'granat', z: 'bloto', los: 9, g }); assert.notEqual(r.nazwa, q.nazwa); assert.ok(SK.nazwij(s, 'woz', r.id, 'Straż')); assert.equal(kafel(s, r.na.kolo).nazwa, 'koło: Straż'); assert.ok(SK.usun(s, 'woz', r.id) && SK.usun(s, 'woz', q.id)); assert.deepEqual(s, przed, 'po usunięciu obu praca jest co do znaku taka, jak była');
});
test('SK5. co domaluje na pierwszej, przechodzi na skórki w ich barwach, a to, co skórka ma od ręki, zostaje', () => {
  const s = praca(), g = SK.rodziny(s, ['nad', 'kolo']), q = SK.zrob(s, 'woz', { l: 'granat', g }), k = SK.zrob(s, 'woz', {}), n = q.na.nad; maluj(s, n, [[5, 5, znakBarwy(s, n, '#ff00ff')]]); assert.equal(k.nazwa, 'Moja'); assert.equal(px(s, k.na.nad), px(s, 'nad'));
  let przed = kop(s); maluj(s, 'nad', [[5, 5, 'b'], [6, 5, 'f'], [7, 5, znakBarwy(s, 'nad', '#a06030')]]); assert.ok(SK.zaWzorem(przed, s) > 0); assert.deepEqual(ma(s, n, 5, 5), [255, 0, 255], 'jego własny piksel na skórce'); assert.deepEqual(ma(s, n, 6, 5), [255, 255, 255]); assert.deepEqual(ma(s, k.na.nad, 5, 5), rgba('#4a2e1a').slice(0, 3)); assert.deepEqual(ma(s, k.na.nad, 7, 5), rgba('#a06030').slice(0, 3), 'kopia bez lakieru ma tę samą barwę'); assert.ok(odTonu(naHsl('#' + Buffer.from(ma(s, n, 7, 5)).toString('hex'))[0], naHsl(SK.LAKIERY.granat[1])[0]) < 0.04, 'nowa barwa ma w granacie swój odpowiednik');
  // inny odcień na palecie pierwszej: granat zostaje granatem
  przed = kop(s); kafel(s, 'nad').barwy.a = '#7a4a2a'; const b0 = barwyKafla(s, kafel(s, n)).a; SK.zaWzorem(przed, s); const b1 = barwyKafla(s, kafel(s, n)).a; assert.notEqual(b0, b1); assert.ok(naHsl(b1)[2] < naHsl(b0)[2] && odTonu(naHsl(b1)[0], naHsl(SK.LAKIERY.granat[1])[0]) < 0.04);
  przed = kop(s); assert.equal(SK.zaWzorem(przed, s), 0); assert.deepEqual(s, przed, 'bez zmiany nic się nie rusza');
});
test('SK6. nowa warstwa na pierwszej staje pod błotem skórki, choć numery warstw się powtarzają, i razem z nią znika', () => {
  const s = praca(), q = SK.zrob(s, 'woz', { z: 'bloto', los: 3 }), n = q.na.nad; R.nowaWarstwa(s, n, { n: 'moja na skórce' }); let przed = kop(s); const w = R.nowaWarstwa(s, 'nad', { n: 'Napis' }); assert.equal(SK.zaWzorem(przed, s), 1); let l = kafel(s, n).warstwy; assert.deepEqual(l.map((x) => x.n), ['Baza', 'Napis', 'Cień w kątach', 'Przetarcia', 'Błoto od dołu', 'moja na skórce']); assert.equal(new Set(l.map((x) => x.id)).size, l.length); assert.ok(l.filter((x) => x.zywa).length === 3);
  przed = kop(s); maluj(s, 'nad', [[2, 6, 'f']], w); SK.zaWzorem(przed, s); assert.equal(kafel(s, n).warstwy[1].px['06'][2], 'f'); assert.ok(!Object.values(kafel(s, n).warstwy.at(-1).px).some((t) => /f/.test(t)));
  przed = kop(s); R.usunWarstwe(s, 'nad', w); SK.zaWzorem(przed, s); l = kafel(s, n).warstwy; assert.deepEqual(l.map((x) => x.n), ['Baza', 'Cień w kątach', 'Przetarcia', 'Błoto od dołu', 'moja na skórce']); assert.equal(l[0].px['06'], kafel(s, 'nad').px['06']);
});
test('SK7. kopia skórki wygląda jak ona i też słucha pierwszej; klatki przechodzą po kolei; przeskalowana pierwsza ciągnie za sobą skórki, a błoto zostaje', () => {
  const s = praca(); R.nowaKlatka(s, 'kolo'); const g = SK.rodziny(s, ['nad', 'kolo']), q = SK.zrob(s, 'woz', { l: 'zolc', z: 'uzywana', los: 4, g }), k = SK.zrob(s, 'woz', { od: q.id }); assert.equal(px(s, k.na.nad), px(s, q.na.nad)); assert.equal(k.prz.l, 'zolc'); assert.equal(klatkiZ(s, k.na.kolo).length, 2); assert.equal(new Set(s.kafle.map((x) => x.id)).size, s.kafle.length);
  let przed = kop(s); const kl = klatkiZ(s, 'kolo')[1]; maluj(s, kl, [[1, 1, 'b']]); SK.zaWzorem(przed, s); const druga = kafel(s, klatkiZ(s, q.na.kolo)[1]); assert.equal(druga.warstwy[0].px['01'][1], 'b'); assert.equal(kafel(s, q.na.kolo).warstwy[0].px['01'][1], 'a', 'pierwsza klatka zostaje');
  przed = kop(s); const t = kafel(s, 'nad'); t.w = t.h = 8; t.px = Object.fromEntries(Object.entries(t.px).slice(0, 8).map(([y, r]) => [y, r.slice(0, 8)])); SK.zaWzorem(przed, s); const n = kafel(s, q.na.nad); assert.deepEqual([n.w, n.h], [8, 8]); assert.deepEqual(n.warstwy.filter((x) => x.zywa).map((x) => x.zywa.r), ['katy', 'przetarcia']); assert.equal(n.warstwy[0].px['03'], t.px['03']);
});
