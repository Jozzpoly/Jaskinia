// Kto nie ma rodziny, nie jest z nikim sklejony (jego 24 XII, 18:15: „bez rodziny, też jest jebana rodziną, grupą sklejona ze sobą”). Opus czatu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as uklad from '../public/start/uklad.mjs';
import * as reka from '../public/reka-silnik.mjs';
import * as drabina from '../public/start/drabina.mjs';
import { utworzModel } from '../twarz/przestrzen/model.mjs';

const M = utworzModel({ uklad, reka, drabina }), okno = { w: 1400, h: 800 };
const F = ['a', 'a', 'a', 'b', 'b', 'nowe', 'nowe', 'nowe', 'c'], dawne = F.map((f, i) => ({ id: 'r' + i, nazwa: 'P' + i, rodzina: f, miary: { a28: 10 + i * 7, a90: 1, c: 1, br: 1 } })), rzeczy = dawne.map((r) => (r.rodzina === 'nowe' ? { ...r, luzem: true } : r));
const dz = (u) => u.dzielnice.map((d) => d.klucz).sort(), kom = (u, id) => { const p = u.komorki.get(id); return [p.x, p.y, p.w, p.h].map(Math.round); };
const start = () => M.stanCiekly({ v: 1, miara: 'a28' }, { rzeczy, okno });

test('LZ1. luźni nie mają wspólnej dzielnicy, nazwy ani tacy; rodziny stoją jak dotąd', () => {
  const u = start().uklad; assert.deepEqual(dz(u), ['luzem:r5', 'luzem:r6', 'luzem:r7', 'r:a', 'r:b', 'r:c']); assert.ok(u.dzielnice.every((d) => /^luzem:/.test(d.klucz) === !d.naglowek)); assert.equal(u.komorki.size, 9);
});
test('LZ2. układ zapisany, gdy „Bez rodziny” było grupą, rozkleja się w miejscu: nikt nie zmienia sąsiedztwa ani szerokości', () => {
  const st0 = M.stanCiekly({ v: 1, miara: 'a28' }, { rzeczy: dawne, okno }), st1 = M.stanCiekly({ ...st0.regula, z: 'reka' }, { rzeczy, okno }); assert.ok(dz(st0.uklad).includes('r:nowe')); assert.ok(!dz(st1.uklad).includes('r:nowe'));
  for (const r of rzeczy) { const [x0, y0, w0, h0] = kom(st0.uklad, r.id), [x1, y1, w1, h1] = kom(st1.uklad, r.id); if (!r.luzem) assert.deepEqual([x1, y1, w1, h1], [x0, y0, w0, h0]); else { assert.equal(x1, x0); assert.equal(w1, w0); assert.ok(Math.abs(y1 - y0) <= 24 && Math.abs(h1 - h0) <= 24); } }
});
test('LZ3. przy krawędzi tacy kafel staje obok całej rodziny, a przy krawędzi okna obok wszystkiego; podgląd pokazuje to samo, co zostaje', () => {
  const { regula, uklad: u } = start(), K = { rzeczy, okno }, A = u.dzielnice.find((d) => d.klucz === 'r:a').prostokat;
  for (const [punkt, rodz] of [[{ x: A.x + A.w - 3, y: A.y + A.h * 0.6 }, 'D:e'], [{ x: 3, y: 400 }, 'K:w'], [{ x: 700, y: 797 }, 'K:s']]) {
    if (rodz === 'D:e' && A.x + A.w > 1385) continue; const c = M.celUpuszczenia(u, punkt, 'r6', regula); assert.equal(c.strefa, rodz);
    const pod = M.podgladUpuszczenia(regula, 'r6', c.cel, c.strefa, K), po = M.stanCiekly(M.ruchMozaiki(regula, { co: 'wstawObok', id: 'r6', cel: c.cel, strona: c.strefa }, K).regula, K).uklad; assert.deepEqual(kom(po, 'r6'), kom(pod, 'r6')); const p = po.komorki.get('r6');
    assert.ok(dz(po).includes('luzem:r6')); assert.ok(!po.dzielnice.find((d) => d.klucz === 'r:a').czlonkowie.includes('r6')); if (rodz === 'K:w') assert.ok(p.x === 0 && Math.round(p.h) === 800); if (rodz === 'K:s') assert.ok(Math.round(p.y + p.h) === 800 && Math.round(p.w) === 1400);
  }
});
test('LZ4. dwaj luźni postawieni obok siebie dalej są osobno, a członek rodziny wyniesiony poza tacę stoi sam', () => {
  const K = { rzeczy, okno }, { regula } = start(), po = M.stanCiekly(M.ruchMozaiki(regula, { co: 'wstawObok', id: 'r5', cel: 'r7', strona: 'e' }, K).regula, K).uklad; assert.ok(['luzem:r5', 'luzem:r6', 'luzem:r7'].every((k) => dz(po).includes(k)));
  const wyn = M.stanCiekly(M.ruchMozaiki(regula, { co: 'wstawObok', id: 'r0', cel: 'r1', strona: 'K:e' }, K).regula, K).uklad; assert.deepEqual(wyn.dzielnice.find((d) => d.klucz === 'r:a').czlonkowie, ['r1', 'r2']); assert.ok(dz(wyn).includes('luzem:r0')); assert.equal(wyn.komorki.size, 9);
});
test('LZ5. nowy projekt bez rodziny staje osobno, a nie w cudzej tacy', () => {
  const { regula } = start(), nowy = { id: 'n1', nazwa: 'Nowy', rodzina: 'nowe', luzem: true, miary: { a28: 0, a90: 0, c: 0, br: 0 } }, u = M.stanCiekly({ ...regula, z: 'reka' }, { rzeczy: [...rzeczy, nowy], okno }).uklad; assert.ok(dz(u).includes('luzem:n1')); assert.ok(u.dzielnice.filter((d) => /^r:/.test(d.klucz)).every((d) => !d.czlonkowie.includes('n1')));
});
// 24 XII, 20:05: próba z myszą na innym ziarnie pokazała, że duży projekt bez rodziny puszczony przy kaflu małej rodziny przestawiał wszystkie 27 pozostałych i sam robił się
// paskiem 38 px. Rodzina zmieniała się przed ruchem, więc plansza liczyła pola od nowa z wag. Teraz ruch jest pierwszy, a rodzina idzie za miejscem.
test('LZ6. kto staje między kaflami innej rodziny, należy do niej, a rusza się najwyżej rodzina, która bierze po nim puste pole; podgląd = wynik', () => {
  const { regula, uklad: u } = start(), K = { rzeczy, okno }, dzS = new Map(u.dzielnice.flatMap((d) => d.czlonkowie.map((i) => [i, d.klucz]))); let ruchow = 0, najw = 0;
  for (const X of rzeczy) for (const C of rzeczy) { if (X === C) continue; for (const co of ['n', 's', 'e', 'w', 'srodek']) {
    const zm = co === 'srodek', pod = M.podgladUpuszczenia(regula, X.id, C.id, co, K), w = M.ruchMozaiki(regula, zm ? { co: 'zamien', a: X.id, b: C.id } : { co: 'wstawObok', id: X.id, cel: C.id, strona: co }, K).regula, rod = (r) => (r.luzem ? { rodzina: 'nowe', luzem: true } : { rodzina: r.rodzina });
    const po = rzeczy.map((r) => { const { luzem: _l, ...b } = r; return r === X ? { ...b, ...rod(C) } : zm && r === C ? { ...b, ...rod(X) } : r; }), st = M.stanCiekly(w, { rzeczy: po, okno }).uklad; ruchow++;
    for (const r of rzeczy) for (const [i, v] of kom(st, r.id).entries()) assert.ok(Math.abs(v - kom(pod, r.id)[i]) <= 24, `podgląd = wynik: ${X.id} ${co} ${C.id}, ${r.id}`); // pasek nazwy rodziny ma 24 px
    for (const d of st.dzielnice) assert.ok(d.czlonkowie.every((i) => { const r = po.find((x) => x.id === i); return d.klucz === (r.luzem ? 'luzem:' + i : 'r:' + r.rodzina); }), 'każdy stoi w tacy swojej rodziny');
    const ruszeni = rzeczy.filter((r) => r !== X && r !== C && kom(st, r.id).some((v, i) => Math.abs(v - kom(u, r.id)[i]) > 24)).map((r) => dzS.get(r.id)); if (zm) assert.deepEqual(ruszeni, [], `zamiana ${X.id} ${C.id}`); najw = Math.max(najw, new Set(ruszeni).size);
    const [, , a, b] = kom(st, X.id), [, , c, d] = kom(u, C.id); if (!zm && dzS.get(X.id) !== dzS.get(C.id)) assert.ok(a >= 0.3 * c && b >= 0.3 * d, `nie pasek: ${X.id} ${co} ${C.id} ${a}×${b} w polu ${c}×${d}`); } }
  console.log(`[rodzina za miejscem] ${ruchow} ruchów, najwięcej ruszonych cudzych rodzin ${najw}`); assert.ok(najw <= 2, String(najw));
});
test('LZ7. rodzina zmieniona z menu w mozaice też rusza tylko sąsiadów, a z pulpitu plansza liczy się jak dotąd', () => {
  const { regula, uklad: u } = start(), K = { rzeczy, okno }, po = rzeczy.map((r) => { const { luzem: _l, ...b } = r; return r.id === 'r7' ? { ...b, rodzina: 'c' } : r; }), ile = (x) => rzeczy.filter((r) => r.id !== 'r7' && kom(x, r.id).some((v, i) => Math.abs(v - kom(u, r.id)[i]) > 24)).length;
  const reka = M.stanCiekly(M.wyjmijZDrzew(regula, ['r7'], K), { rzeczy: po, okno }), wagi = M.stanCiekly(M.wyjmijZDrzew(regula, ['r7']), { rzeczy: po, okno }); assert.equal(reka.regula.z, 'reka'); assert.notEqual(wagi.regula.z, 'reka'); assert.ok(ile(reka.uklad) <= 4 && ile(reka.uklad) < ile(wagi.uklad), `${ile(reka.uklad)} i ${ile(wagi.uklad)}`);
});
// Jego żywy układ z 24 XII, 20:43: pięć projektów bez rodziny w słupku 90 px, „Jaskinia” 22 × 575. Na świeżym domu nikt tego nie widział, bo słupek zrobiła ręka przez tygodnie.
test('LZ8. słupek luźnych, ściśnięty kiedyś ręką, kroi się na pełne kafle, a rodziny ustępują tylko tyle, ile trzeba; linia pociągnięta potem ręką zostaje', () => {
  const luz = ['r5', 'r6', 'r7'], K = { rzeczy, okno }, blok = { d: 'x', a: { g: 'luzem:r5', nag: false, w: { r: 'r5' } }, b: { d: 'x', a: { g: 'luzem:r6', nag: false, w: { r: 'r6' } }, b: { g: 'luzem:r7', nag: false, w: { r: 'r7' } } } };
  const rodz = { d: 'x', a: { g: 'r:a', n: 'a', w: { d: 'y', a: { r: 'r0' }, b: { d: 'y', a: { r: 'r1' }, b: { r: 'r2' } } } }, b: { d: 'y', a: { g: 'r:b', n: 'b', w: { d: 'x', a: { r: 'r3' }, b: { r: 'r4' } } }, b: { g: 'r:c', n: 'c', w: { r: 'r8' } } } };
  const R = { v: 1, miara: 'eq', z: 'reka', drzewa: { poziom: { korzen: { d: 'x', a: { ...blok, m: 0.13 }, b: rodz } } } }, surowy = M.ukladCiekly({ ...K, drzewo: R.drzewa.poziom, miara: 'eq', bezPotrzeb: true }), st = M.stanCiekly(R, K), u = st.uklad;
  assert.ok(luz.every((i) => kom(surowy, i)[2] < 30), 'przed: paski'); for (const i of luz) { const [, , w, h] = kom(u, i); assert.ok(w >= 120 && h >= 100, `${i} ${w}×${h}`); }
  for (const i of ['r0', 'r3', 'r8']) { const [, , w0, h0] = kom(surowy, i), [, , w1, h1] = kom(u, i); assert.ok(w1 / w0 > 0.88 && h1 / h0 > 0.95, `${i} ${w0}→${w1}`); } assert.deepEqual(dz(u), dz(surowy));
  const c = u.ciecia.find((x) => x.sciezka === ''), po = M.stanCiekly(M.przesunCiecie(st.regula, '', 40 / 1400, K), K).uklad; assert.ok(c && kom(po, 'r5')[2] < 60, `linia z ręki: ${kom(po, 'r5')}`); assert.ok(M.stanCiekly(M.przesunCiecie(st.regula, '', 40 / 1400, K), K).uklad.komorki.size === 9);
});
