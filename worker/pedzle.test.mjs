// Pędzle bez ekranu (twarz/pedzle.mjs): odcienie, odciski, ręka, rozsypanie i „więcej takich”. 26 XII 2026, Opus czatu. Ręka: proby/reka/pedzle.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEDZLE, odcien, rampaOd, lab, losuj, ruszPedzel, rozsyp, wiecejTakich, pedzelZ, jedenOdcisk, kraty } from '../twarz/pedzle.mjs';
import { przepiszZ } from '../twarz/warsztat-tekstur.mjs';

const TRAWA = ['#6b6257', '#857a6c', '#a3978a', '#998d7d', '#e9dcc9', '#4c744b', '#4e954d', '#43c63f', '#425842']; // paleta z jego kafla „Grass_Test”: beże i zielenie obok siebie
const L = (b) => lab(b)[0], hue = (b) => { const [, a, u] = lab(b); return Math.atan2(u, a); };

test('odcień zieleni to zieleń z jego palety, a nie beż o podobnej jasności', () => {
  assert.deepEqual([-1, 1, 3].map((k) => odcien(TRAWA, '#4c744b', k)), ['#425842', '#4e954d', '#43c63f']); assert.equal(odcien(TRAWA, '#4c744b', 0), '#4c744b');
});
test('czego w palecie nie ma, dorabia: ciemniejsze jest ciemniejsze, jaśniejsze jaśniejsze, a barwa zostaje sobą', () => {
  for (const b of ['#8a8378', '#5f7a3a', '#a4553f', '#2f7fa6', '#ffffff', '#000000', '#808080']) { const r = rampaOd(b, 3); assert.equal(r[3], b); for (let i = 1; i < 7; i++) assert.ok(L(r[i]) >= L(r[i - 1]) - 1e-6, b + ' ' + r); for (const q of r) assert.match(q, /^#[0-9a-f]{6}$/); }
  assert.ok(Math.abs(hue(odcien([], '#5f7a3a', -3)) - hue('#5f7a3a')) < 0.35);
});
test('ta sama ręka i to samo ziarno dają te same piksele, a inne ziarno inne', () => {
  for (const [n, p] of Object.entries(PEDZLE)) { const idz = (los) => { const r = ruszPedzel(p, { los }), o = []; for (let i = 0; i < 20; i++) o.push(...r.dalej([i, Math.round(Math.sin(i) * 3)])); return JSON.stringify(o); }; assert.equal(idz(5), idz(5), n); assert.notEqual(idz(5), idz(6), n); assert.equal(JSON.stringify(rozsyp(p, { w: 32, h: 32, los: 9 })), JSON.stringify(rozsyp(p, { w: 32, h: 32, los: 9 })), n); }
});
test('pierwszy odcisk pociągnięcia jest tym, który stał pod kursorem', () => {
  const o = { los: 41, kat: -0.4, duzy: 7 }, pod = ruszPedzel(PEDZLE.zdzbla, o).dalej([10, 10]), r = ruszPedzel(PEDZLE.zdzbla, o), pierwszy = r.dalej([10, 10]); r.dalej([20, 10]); assert.deepEqual(pierwszy, pod);
});
test('źdźbła kładą się tam, dokąd idzie ręka', () => {
  const os = (dx, dy) => { const r = ruszPedzel(PEDZLE.zdzbla, { los: 3, rozrzut: 0, duzy: 9, gestosc: 60, wahanie: 0 }), l = []; for (let i = 0; i <= 60; i++) l.push(r.dalej([i * dx, i * dy])); let xx = 0, yy = 0; for (const s of l.slice(20)) { if (!s.length) continue; const g = s.filter((q) => q[2] > -2), mx = g.reduce((a, q) => a + q[0], 0) / g.length, my = g.reduce((a, q) => a + q[1], 0) / g.length; for (const q of g) { xx += (q[0] - mx) ** 2; yy += (q[1] - my) ** 2; } } return xx / yy; };
  assert.ok(os(1, 0) > 2.5, 'w poziomie ' + os(1, 0)); assert.ok(os(0, 1) < 0.4, 'w pionie ' + os(0, 1));
});
test('jeden ruch niesie barwę i relief; plamy reliefu nie ruszają', () => {
  for (const [n, p] of Object.entries(PEDZLE)) { const l = rozsyp(p, { w: 32, h: 32, los: 2 }); assert.ok(l.length > 5, n); assert.ok(l.every((q) => Number.isInteger(q[0]) && Number.isInteger(q[1]) && Math.abs(q[2]) <= 4 && Math.abs(q[3]) <= 8), n); assert.equal(l.some((q) => q[3] !== 0), !p.bezReliefu, n); }
});
test('gęściej znaczy więcej, a zaznaczenie trzyma środki odcisków', () => {
  const ile = (g) => rozsyp(PEDZLE.kamyki, { w: 32, h: 32, gestosc: g, los: 4 }).length; assert.ok(ile(80) > ile(30) * 1.5 && ile(30) > ile(5)); const maska = new Uint8Array(1024); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) maska[y * 32 + x] = 1; const l = rozsyp(PEDZLE.ziarno, { w: 32, h: 32, duzy: 1, los: 4, maska }); assert.ok(l.every(([x, y]) => x > -3 && y > -3 && x < 11 && y < 11));
});
test('suwak spoza zakresu nie psuje pędzla', () => { assert.deepEqual(kraty(PEDZLE.mech, { duzy: 999, gestosc: -4, rozrzut: 400, wahanie: 9 }), { duzy: 24, gestosc: 1, rozrzut: 100, wahanie: 3 }); });

const KAW = { w: 6, h: 4, px: ['......', '.ab...', '..ab..', '......'], barwy: { a: '#4c744b', b: '#43c63f' }, wys: ['777777', '779777', '777a77', '777777'] };
test('kawałek kafla staje się pędzlem bez pustego brzegu, z reliefem, i oddaje swoje barwy', () => {
  const p = pedzelZ(KAW, { id: 'm', nazwa: 'Mój' }), [o] = p.odciski; assert.deepEqual([o.w, o.h, o.px, o.wys], [3, 2, ['ab.', '.ab'], ['797', '77a']]); assert.equal(pedzelZ({ ...KAW, px: ['......', '......', '......', '......'] }), null);
  const l = jedenOdcisk(p, losuj(1), 0.6, 5); assert.equal(l.length, 4); assert.deepEqual(new Set(l.map((q) => q[4])), new Set(['#4c744b', '#43c63f'])); assert.ok(l.some((q) => q[3] === 3)); const t = jedenOdcisk(p, losuj(1), 0.6, 5, 0, { barwy: false }); assert.ok(t.every((q) => q[4] === 0) && new Set(t.map((q) => q[2])).size === 2, 'bez swoich barw zostają same tony');
});
test('długi kawałek obraca się za ręką', () => { const p = pedzelZ({ w: 5, h: 1, px: ['aaaaa'], barwy: { a: '#335533' } }, { id: 'k' }), osie = (kat) => { const l = jedenOdcisk(p, losuj(3), kat, 5); return [new Set(l.map((q) => q[0])).size, new Set(l.map((q) => q[1])).size]; }; assert.deepEqual(osie(0), [5, 1]); assert.deepEqual(osie(Math.PI / 2), [1, 5]); });

test('więcej takich: te same kreski w innych miejscach, brzeg bez zmian, a barwa, relief i warstwy z tego samego piksela', () => {
  const w = 32, h = 32, l = losuj(8), px = Array.from({ length: h }, () => Array.from({ length: w }, () => (l() < 0.3 ? 'b' : l() < 0.2 ? 'c' : 'a')).join('')), rz = (t) => Object.fromEntries(t.map((r, y) => [String(y).padStart(2, '0'), r])), wys = px.map((t) => [...t].map((z) => ({ a: '7', b: '3', c: 'c' })[z]).join(''));
  const C = { a: [1, 0, 0, 0.4], b: [2, 0, 0, 0.2], c: [0, 1, 0, 0.8] }, cecha = (i) => C[px[Math.floor(i / w)][i % w]], S = wiecejTakich(w, h, cecha, { los: 1 }), S2 = wiecejTakich(w, h, cecha, { los: 2 }); assert.deepEqual([...S], [...wiecejTakich(w, h, cecha, { los: 1 })]); assert.notDeepEqual([...S], [...S2]);
  let obcy = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x < 2 || y < 2 || x > w - 3 || y > h - 3) assert.equal(S[i], i); else if (S[i] !== i) obcy++; } assert.equal(obcy, 28 * 28, 'w środku nic nie stoi tam, gdzie stało');
  const k = przepiszZ({ id: 'n', px: {} }, { px: rz(px), wys: rz(wys) }, S, w, h); for (let y = 0; y < h; y++) { const q = String(y).padStart(2, '0'); assert.equal(k.wys[q], [...k.px[q]].map((z) => ({ a: '7', b: '3', c: 'c' })[z]).join(''), 'relief idzie za barwą'); }
  const z = przepiszZ({ id: 'n', px: {}, wys: rz(wys) }, { warstwy: [{ id: 'w1', n: 'Baza', px: rz(px) }, { id: 'w2', n: 'Cień', moc: 40, px: {} }] }, S, w, h); assert.equal(z.px, undefined); assert.equal(z.wys, undefined); assert.deepEqual(z.warstwy.map((q) => [q.id, q.moc]), [['w1', undefined], ['w2', 40]]); assert.deepEqual(z.warstwy[0].px, k.px);
});
