// Kawałek wyspy jako pędzel (polka.mjs), bez ekranu. 26 XII 2026, Opus czatu. Ręka: proby/reka/polka-na-wyspie.cjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { zapiszDroge, czytajDroge, PX } from './ruchy.mjs'; import { drzewa, LASY } from './stoja.mjs'; import { RZECZY } from './rzeczy.mjs'; import { wczytajDrzewa } from './drzewa/drzewo.mjs';
import { wKole, wezKawalek, odbij, odbijDo, przestaw, rozlacz, wyrzucGrupe, grupaZ, zasieg, STAWIANE, SADZONE } from './polka.mjs';
await wczytajDrzewa(readFileSync(new URL('./drzewa/drzewa.bin', import.meta.url)));
const m = (v) => Math.round(v * PX), lad = { id: 'lad', co: 'gora', v: 1, r: m(40), m: 60, t: zapiszDroge([m(64), m(64), 14]) }, rowno = { id: 'pl', co: 'rowno', v: 1, r: m(5), cel: m(11), m: 80, t: zapiszDroge([m(50), m(60), 20]) }, chata = { id: 'ch', co: 'rzecz', v: 1, wz: 'chata', x: m(50), z: m(60), kat: 10 }, las = { id: 'la', co: 'las', v: 2, g: 'sosny', r: m(5), m: 80, ziarno: 3, t: zapiszDroge([m(54), m(60), 1]) }, L = [lad, rowno, chata, las];
test('koło bierze to, co się w nim mieści, a lądu pod spodem nie', () => { assert.deepEqual(wKole(L, m(51), m(60), m(8)), ['pl', 'ch', 'la']); assert.deepEqual(wKole(L, m(90), m(90), m(8)), []); assert.deepEqual(wKole([{ ...chata, ukryty: true }], m(50), m(60), m(8)), []); assert.ok(zasieg(lad).d > m(20)); });
const st = wezKawalek(L, ['pl', 'ch', 'la'], { id: 's1', nazwa: 'Zagroda', x: m(50), z: m(60), y: m(11) });
test('odbity bez obrotu ma te same drzewa przesunięte o tyle samo, a równina bierze wysokość nowego miejsca', () => {
  const o = odbij(st, { x: m(80), z: m(70), y: m(14), kat: 0 }, 'g1'); assert.deepEqual(o.map((r) => [r.id, r.gr]), [['g1-0', 'g1'], ['g1-1', 'g1'], ['g1-2', 'g1']]); assert.equal(o[0].cel, m(14)); assert.deepEqual([o[1].x, o[1].z, o[1].kat], [m(80), m(70), 10]);
  const a = drzewa(las).map((s) => [s.wz, s.odm, +(s.x + 30).toFixed(3), +(s.z + 10).toFixed(3)]), b = drzewa(o[2]).map((s) => [s.wz, s.odm, +s.x.toFixed(3), +s.z.toFixed(3)]); assert.ok(a.length > 3); assert.deepEqual(a, b);
});
test('obrót obraca całość wokół środka: chata, jej kąt i droga ręki; cztery ćwierci wracają', () => {
  const daleko = { ...st, ruchy: [...st.ruchy, { id: 'd', co: 'rzecz', v: 1, wz: 'latarnia', x: m(50), z: m(66), kat: 0 }] }, o = odbij(daleko, { x: m(80), z: m(70), y: m(11), kat: 90 }, 'g'), d = o[3]; assert.deepEqual([d.x, d.z, d.kat], [m(86), m(70), 90], 'co stało na południu, stoi na wschodzie, tak jak kąt rzeczy'); const t = czytajDroge(o[2].t); assert.ok(Math.abs(t[0] - m(50)) < 2 && Math.abs(t[1] - m(56)) < 2, [...t].join());
  let q = daleko; for (let i = 0; i < 4; i++) q = { ...daleko, ruchy: odbij(q, { x: m(50), z: m(60), y: m(11), kat: 90 }, 'g').map((r) => r) }; assert.ok(Math.abs(q.ruchy[3].x - m(50)) <= 2 && Math.abs(q.ruchy[3].z - m(66)) <= 2 && q.ruchy[1].kat === 10);
});
test('grupa: przestawiona stoi w tym samym miejscu listy, rozłączona zostaje jako zwykłe ruchy, wyrzucona znika cała', () => {
  const s = { ruchy: [...L], stemple: [st] }; odbijDo(s, st, { x: m(80), z: m(70), y: m(12), kat: 0 }, 'g1'); s.ruchy.push({ ...chata, id: 'po' }); assert.equal(s.ruchy.length, 8); assert.equal(grupaZ(s, s.ruchy[5]).st, 's1');
  assert.ok(przestaw(s, 'g1', { kat: 45, x: m(82) })); assert.deepEqual(s.ruchy.map((r) => r.id), ['lad', 'pl', 'ch', 'la', 'g1-0', 'g1-1', 'g1-2', 'po']); assert.equal(s.ruchy[5].x, m(82)); assert.equal(s.ruchy[5].kat, 55); const r2 = JSON.stringify(s.ruchy); przestaw(s, 'g1', { kat: 45 }); assert.equal(JSON.stringify(s.ruchy), r2, 'to samo położenie daje te same ruchy');
  const k = JSON.parse(JSON.stringify(s)); rozlacz(k, 'g1'); assert.equal(k.ruchy.length, 8); assert.ok(k.ruchy.every((r) => !r.gr) && !k.grupy.length); wyrzucGrupe(s, 'g1'); assert.deepEqual(s.ruchy.map((r) => r.id), ['lad', 'pl', 'ch', 'la', 'po']); assert.equal(przestaw({ ruchy: [], grupy: [{ id: 'g', st: 'nie-ma' }] }, 'g', {}), false);
});
test('każda rzecz na półce istnieje i ma swój obrazek', () => { const mini = JSON.parse(readFileSync(new URL('./miniatury.json', import.meta.url), 'utf8')); assert.deepEqual(mini, [...SADZONE.map((g) => 'g-' + g), ...STAWIANE], 'node tools/wyspa-miniatury.mjs'); for (const n of STAWIANE) assert.ok(RZECZY[n], n); for (const g of SADZONE) assert.ok(LASY[g], g); });
