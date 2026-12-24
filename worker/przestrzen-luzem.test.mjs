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
