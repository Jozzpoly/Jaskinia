// Kawałek wyspy jako pędzel (polka.mjs), bez ekranu. 26 XII 2026, Opus czatu. Ręka: proby/reka/polka-na-wyspie.cjs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { rodzinaDoReki, znajdzKopie, kafleNaZiemi, zapiszDroge, czytajDroge, PX, MORZE, Ziemia, zrobOdlew, ustawOdlewy, zOdlewem, nrKafla } from './ruchy.mjs'; import { drzewa, LASY } from './stoja.mjs'; import { RZECZY } from './rzeczy.mjs'; import { wczytajDrzewa } from './drzewa/drzewo.mjs';
import { wKole, wezKawalek, odbij, odbijDo, przestaw, rozlacz, wyrzucGrupe, grupaZ, zasieg, stoiWKole, wezZZiemia, posprzatajOdlewy, STAWIANE, SADZONE } from './polka.mjs';
await wczytajDrzewa(readFileSync(new URL('./drzewa/drzewa.bin', import.meta.url)));
test('kopia zachowuje całą rodzinę po zmianie id, także klatki odmiany', () => {
  const a = [
    { id: 'a', px: 'x' }, { id: 'b', odmiana: 'a', px: 'y' },
    { id: 'c', klatkaZ: 'b', px: 'z', trwa: 2 },
  ];
  const b = [
    { id: 'a-2', px: 'x' }, { id: 'b-2', odmiana: 'a-2', px: 'y' },
    { id: 'c-2', klatkaZ: 'b-2', px: 'z', trwa: 2 },
  ];
  const obok = [{ id: 'inne', px: 'z' }, ...b];
  assert.deepEqual(rodzinaDoReki(obok, 'b-2'), b);
  assert.deepEqual(rodzinaDoReki(obok, 'c-2'), b);
  assert.equal(znajdzKopie(obok, a), b[0]);
  assert.equal(znajdzKopie(b, [a[0]]), undefined);
  assert.equal(znajdzKopie(b, [{id: 'nowy', px: 'y'}]), undefined);
  for (const [i, dane] of [[1, { px: 'x' }], [2, { klatkaZ: 'a' }], [2, { trwa: 5 }], [0, { w: 12 }]]) {
    const zmiana = structuredClone(a);
    Object.assign(zmiana[i], dane);
    assert.equal(znajdzKopie(obok, zmiana), undefined);
  }
});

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
// Kawałek z ziemią: to, co widać w kole, a nie ruchy, które się w nim mieszczą (obca ręka, 26 XII: „kopie to chaty stojące w morzu”)
const bor = { id: 'bo', co: 'las', v: 2, g: 'sosny', r: m(16), m: 90, ziarno: 5, t: zapiszDroge([m(56), m(62), 1]) }, kafel = { id: 'fa', co: 'farba', v: 1, r: m(2.5), kaf: 'zestaw/cegla', t: zapiszDroge([m(48), m(58), 1]) }, W = [lad, rowno, kafel, chata, bor], zrodlo = () => { const z = new Ziemia(); ustawOdlewy({}); z.ustaw(W); return z; };
const zdejmij = (r = 8) => { const z = zrodlo(), od = zrobOdlew(z, 50, 60, r); return { z, od, st: wezZZiemia(W, stoiWKole(W, m(50), m(60), m(r)), { id: 's2', nazwa: 'Brzeg', x: m(50), z: m(60), y: od.y, r: m(r), od: 'o1' }) }; };
test('kawałek z ziemią bierze ląd większy od koła, dom na nim i tylko te drzewa, które tu rosły', () => {
  const { od, st: k } = zdejmij(); assert.deepEqual(k.ruchy.map((r) => r.co), ['odlew', 'rzecz', 'las']); assert.ok(JSON.stringify(od).length < 16000, 'odlew jest mały: ' + JSON.stringify(od).length); const wsz = drzewa(bor), tu = drzewa(k.ruchy[2]); assert.ok(tu.length > 1 && tu.length < wsz.length, tu.length + ' z ' + wsz.length); assert.ok(tu.every((t) => Math.hypot(t.x - 50, t.z - 60) <= 8.01));
  const z = new Ziemia(), o = odbij(k, { x: m(100), z: m(30), y: k.y, kat: 0 }, 'g'), drz = drzewa(o[2]); assert.deepEqual(drz.map((t) => [+(t.x - 50).toFixed(3), +(t.z + 30).toFixed(3)]), tu.map((t) => [+t.x.toFixed(3), +t.z.toFixed(3)]), 'te same drzewa'); ustawOdlewy({ o1: od }); z.ustaw(o); const zr = zrodlo(); ustawOdlewy({ o1: od });
  for (const [a, b] of [[0, 0], [2, 1], [-3, 2], [0, -4], [4, 0]]) assert.ok(Math.abs(z.wys(100 + a, 30 + b) - zr.wys(50 + a, 60 + b)) < 0.06, `w ${a},${b}: ${z.wys(100 + a, 30 + b)} zamiast ${zr.wys(50 + a, 60 + b)}`); assert.ok(z.wys(100, 30) > MORZE + 1, 'w morzu stoi ląd'); assert.ok(z.wys(112, 30) < MORZE, 'a za brzegiem jest dalej morze'); assert.equal(z.farba(98, 28), nrKafla('zestaw/cegla')); assert.equal(z.farba(103, 33), 0);
});
test('obrócony o ćwierć ma na wschodzie to, co było na południu, i jest co do bitu ten sam za drugim razem', () => {
  const { od, st: k } = zdejmij(), z = new Ziemia(), zr = zrodlo(); ustawOdlewy({ o1: od }); const o = odbij(k, { x: m(90), z: m(90), y: k.y, kat: 90 }, 'g'); z.ustaw(o); for (const [a, b] of [[0, 3], [2, 4], [-3, 1]]) assert.ok(Math.abs(z.wys(90 + b, 90 - a) - zr.wys(50 + a, 60 + b)) < 0.06, `${a},${b}`); const d = new Ziemia(); d.ustaw(o); assert.deepEqual(d.H, z.H);
  const q = { ...k, ruchy: odbij(k, { x: m(50), z: m(60), y: k.y, kat: 90 }, 'g') }, w = odbij(q, { x: m(90), z: m(90), y: k.y, kat: 270 }, 'h'), e = new Ziemia(), f = new Ziemia(); e.ustaw(w); f.ustaw(odbij(k, { x: m(90), z: m(90), y: k.y, kat: 0 }, 'g')); assert.ok(Math.abs(e.wys(92, 91) - f.wys(92, 91)) < 0.05, 'odbicie z odbicia');
});
test('na lądzie kawałek schodzi do zastanej ziemi, a duch stoi już na swojej', () => { const { od, st: k } = zdejmij(), z = zrodlo(); ustawOdlewy({ o1: od }); const cel = [74, 74], y = Math.round(z.wys(...cel) * PX), o = odbij(k, { x: m(74), z: m(74), y, kat: 0 }, 'g'), d = zOdlewem(z, o[0]), przed = z.wys(84, 74); z.ustaw([...W, ...o]); for (const [a, b] of [[74, 74], [76, 73], [80, 74]]) assert.ok(Math.abs(d.wys(a, b) - z.wys(a, b)) < 0.05); assert.equal(z.wys(84, 74), przed); });
test('ostatni ślad kafla zostaje w odlewie, nawet bez pociągnięcia i wzoru na półce', () => {
  const { od, st } = zdejmij(), ruchy = odbij(st, { x: m(100), z: m(30), y: st.y, kat: 0 }, 'g');
  const odlewy = { o1: od, nieuzyty: { ...od, kaf: ['cudzy'] } };
  assert.deepEqual([...kafleNaZiemi(ruchy, odlewy)], ['zestaw/cegla']);
  assert.deepEqual([...kafleNaZiemi([{ co: 'farba', kaf: 'darn' }, ...ruchy, ...ruchy], odlewy)], ['darn', 'zestaw/cegla']);
  assert.equal(kafleNaZiemi(ruchy, {}).size, 0);
  assert.equal(kafleNaZiemi(ruchy.map((r) => ({ ...r, ukryty: true })), odlewy).size, 0);
});

test('ten sam ruch po zmianie, wyjęciu i powrocie odlewu daje to samo co świeża ziemia', () => {
  const { od, st } = zdejmij(), ruchy = odbij(st, { x: m(100), z: m(30), y: st.y, kat: 0 }, 'g'), z = new Ziemia();
  ustawOdlewy({ o1: od }); z.ustaw(ruchy);
  assert.equal(z.farba(98, 28), nrKafla('zestaw/cegla'));
  const kopia = structuredClone(od);
  ustawOdlewy({ o1: kopia }); assert.equal(z.ustaw(ruchy), null, 'bez zmiany treści nie licz ziemi od nowa');
  kopia.kaf[0] = 'darn'; z.ustaw(ruchy); assert.equal(z.farba(98, 28), nrKafla('darn'));
  const swieza = new Ziemia();
  ustawOdlewy({ o1: zrobOdlew(swieza, 50, 60, 8) }); z.ustaw(ruchy); swieza.ustaw(ruchy);
  assert.ok(z.H.every((h, i) => h === swieza.H[i])); assert.equal(z.farba(98, 28), 0);
  ustawOdlewy({}); z.ustaw(ruchy); assert.equal(z.obce, 1); assert.equal(z.farba(98, 28), 0);
  ustawOdlewy({ o1: od }); z.ustaw(ruchy); swieza.ustaw(ruchy);
  assert.equal(z.obce, 0); assert.ok(z.H.every((h, i) => h === swieza.H[i])); assert.equal(z.farba(98, 28), nrKafla('zestaw/cegla'));
});

test('odlew zdjętego kawałka znika, gdy nic na nim nie stoi, a ruch bez odlewu niczego nie psuje', () => { const { od, st: k } = zdejmij(), s = { ruchy: [...W], stemple: [k], odlewy: { o1: od, obcy: od } }; odbijDo(s, k, { x: m(90), z: m(90), y: k.y, kat: 0 }, 'g1'); s.stemple = []; posprzatajOdlewy(s, ['o1', undefined]); assert.deepEqual(Object.keys(s.odlewy), ['o1', 'obcy'], 'odbity dalej na nim stoi'); wyrzucGrupe(s, 'g1'); posprzatajOdlewy(s, ['o1']); assert.deepEqual(Object.keys(s.odlewy), ['obcy'], 'cudzego nie rusza'); posprzatajOdlewy(s, ['obcy']); assert.equal(s.odlewy, undefined);
  ustawOdlewy({}); const z = new Ziemia(); z.ustaw(odbij(k, { x: m(90), z: m(90), y: k.y, kat: 0 }, 'g')); assert.equal(z.obce, 1); ustawOdlewy({ o1: { ...od, h: 'x' } }); z.ustaw(odbij(k, { x: m(91), z: m(90), y: k.y, kat: 0 }, 'g')); assert.equal(z.obce, 1); });
test('każda rzecz na półce istnieje i ma swój obrazek', () => { const mini = JSON.parse(readFileSync(new URL('./miniatury.json', import.meta.url), 'utf8')); assert.deepEqual(mini, [...SADZONE.map((g) => 'g-' + g), ...STAWIANE], 'node tools/wyspa-miniatury.mjs'); for (const n of STAWIANE) assert.ok(RZECZY[n], n); for (const g of SADZONE) assert.ok(LASY[g], g); });
