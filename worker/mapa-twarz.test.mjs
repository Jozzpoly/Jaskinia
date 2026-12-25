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

// Plan mapy (25 XII 2026, Opus czatu): mapa jest ułożona raz, według jednego zamkniętego dnia, a dzisiejsza robota zmienia tylko wielkości. Jozz, 19 XII: „nigdy nie może moja głowa zrobić standardu że wie gdzie patrzeć”.
const kod = t.slice(a, b), { planMapy, rzedyPlanu, ulozRzedy, wagaDnia, blokiMapy } = new Function('parcelValue', 'const s = null;' + kod + 'return { planMapy, rzedyPlanu, ulozRzedy, wagaDnia, blokiMapy };')((r) => Math.sqrt(r.commits || 0) + 4);
const los = (n) => { let x = n * 2654435761 >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }, waga = (c) => Math.sqrt(c) + 4;
const swiat = (L) => { const r = {}; for (let i = 0; i < 30; i++) { const c = Math.floor(L() ** 3 * 2600); r['p' + i] = { v: waga(c), v0: waga(c), f0: 'f' + Math.floor(L() * 8), c }; } return r; };
const rodziny = (r, gdzie = {}) => { const m = new Map(); for (const [n, x] of Object.entries(r)) { const f = gdzie[n] || x.f0; if (!m.has(f)) m.set(f, []); m.get(f).push(n); } return [...m].map(([id, repos]) => ({ id, repos })); };
const caly = (l, r, W1, H1) => { // każda działka raz, w swojej rodzinie, nic na sobie i nic poza mapą
  const n = l.flatMap((f) => f.dzialki.map((d) => d.n)).sort(); assert.deepEqual(n, Object.keys(r).sort()); assert.equal(new Set(l.map((f) => f.id)).size, l.length);
  for (const f of l) { assert.ok(f.x > -1e-6 && f.y > -1e-6 && f.x + f.w < W1 + 1e-6 && f.y + f.h < H1 + 1e-6); for (const d of f.dzialki) assert.ok(Number.isFinite(d.x + d.y + d.w + d.h) && d.w >= 0 && d.h >= 0 && d.x > f.x - 1e-6 && d.y > f.y - 1e-6 && d.x + d.w < f.x + f.w + 1e-6 && d.y + d.h < f.y + f.h + 1e-6, d.n); }
  for (const L1 of [l, ...l.map((f) => f.dzialki)]) for (let i = 0; i < L1.length; i++) for (let j = i + 1; j < L1.length; j++) { const p = L1[i], q = L1[j]; assert.ok(Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) < 1e-6 || Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) < 1e-6); }
}, lewo = (p, q) => p.x + p.w <= q.x + 1e-6, nad = (p, q) => p.y + p.h <= q.y + 1e-6;
// kto stał z lewej, ten nigdy nie stanie z prawej, a kto był wyżej, nie będzie niżej
const odwroceni = (l0, l1, id) => { const m = new Map(l1.map((p) => [p[id], p])), zle = []; for (const p of l0) for (const q of l0) { const a1 = m.get(p[id]), b1 = m.get(q[id]); if (p !== q && a1 && b1 && ((lewo(p, q) && lewo(b1, a1)) || (nad(p, q) && nad(b1, a1)))) zle.push(p[id] + ' i ' + q[id]); } return zle; };
const wn = (l, id) => l.find((f) => f.id === id).dzialki;
const O = (r) => (n) => r[n], ROZM = [[1300, 700], [820, 800], [420, 900], [300, 160]];

test('robota nie przestawia mapy: po dowolnych commitach kto stał z lewej, stoi z lewej, a pole rośnie z robotą', () => {
  let bezPlanu = 0; for (let z = 1; z <= 60; z++) { const L = los(z), r = swiat(L), l0 = planMapy(rodziny(r), O(r), 1300, 700); caly(l0, r, 1300, 700); const dawny = porzadek(squarify(rodziny(r).map((f) => ({ id: f.id, v: f.repos.reduce((s, n) => s + r[n].v, 0) })).sort((p, q) => q.v - p.v), 0, 0, 1300, 700, PLAN));
    for (let k = 0; k < 6; k++) { const x = r['p' + Math.floor(L() * 30)]; x.c += Math.floor(L() * 900); x.v = waga(x.c); }
    const l1 = planMapy(rodziny(r), O(r), 1300, 700); caly(l1, r, 1300, 700); assert.deepEqual(odwroceni(l0, l1, 'id'), []); for (const f of l0) assert.deepEqual(odwroceni(f.dzialki, wn(l1, f.id), 'n'), []);
    const pole = l1.reduce((s, f) => s + f.w * f.h, 0), razem = Object.values(r).reduce((s, x) => s + x.v, 0), wP = (n) => Math.max(r[n].v, razem / 100) /* pusty projekt ma setną część mapy, żeby zmieściła się nazwa */, wagi = Object.keys(r).reduce((s, n) => s + wP(n), 0); for (const f of rodziny(r)) { const q = l1.find((y) => y.id === f.id), w = f.repos.reduce((s, n) => s + wP(n), 0); assert.ok(Math.abs(q.w * q.h / pole - w / wagi) < 1e-6); }
    if (porzadek(squarify(rodziny(r).map((f) => ({ id: f.id, v: f.repos.reduce((s, n) => s + r[n].v, 0) })).sort((p, q) => q.v - p.v), 0, 0, 1300, 700, PLAN)) !== dawny) bezPlanu++; }
  console.log(`bez planu rodziny przestawiły się w ${bezPlanu} z 60 światów`); assert.ok(bezPlanu > 20, `bez planu przestawiła się w ${bezPlanu} z 60 światów`);
});
test('projekt przeniesiony do innej rodziny rusza tylko te dwie: reszta rodzin stoi przy swoich, a ich wnętrza się nie zmieniają', () => {
  for (let z = 1; z <= 60; z++) { const L = los(z + 900), r = swiat(L), l0 = planMapy(rodziny(r), O(r), 1300, 700), gdzie = {}, n = 'p' + Math.floor(L() * 30), do_ = 'f' + Math.floor(L() * 8); if (do_ === r[n].f0 || !l0.find((f) => f.id === do_)) continue; gdzie[n] = do_;
    const l1 = planMapy(rodziny(r, gdzie), O(r), 1300, 700); caly(l1, r, 1300, 700); assert.deepEqual(odwroceni(l0, l1, 'id'), []); assert.ok(l1.find((f) => f.id === do_).dzialki.some((d) => d.n === n));
    for (const f of l0) if (f.id !== do_) assert.deepEqual(odwroceni(f.dzialki, (l1.find((y) => y.id === f.id) || { dzialki: [] }).dzialki, 'n'), []); }
});
test('nowy projekt i nowa rodzina stają na końcu planu, a kto odszedł, nie przestawia reszty', () => {
  for (let z = 1; z <= 40; z++) { const L = los(z + 4000), r = swiat(L), l0 = planMapy(rodziny(r), O(r), 1300, 700); r.nowy = { v: waga(300), v0: null, f0: 'f' + Math.floor(L() * 8) }; r.swoj = { v: waga(40), v0: null, f0: 'moja:x' }; const l1 = planMapy(rodziny(r), O(r), 1300, 700); caly(l1, r, 1300, 700);
    const mala = [...l0].sort((p, q) => p.w * p.h - q.w * q.h)[0].id; assert.deepEqual(odwroceni(l0.filter((f) => f.id !== mala), l1, 'id'), []);
    delete r.nowy; delete r.swoj; delete r['p' + Math.floor(L() * 30)]; caly(planMapy(rodziny(r), O(r), 1300, 700), r, 1300, 700); }
});
test('miejsca z ustawień, także ze śmieciami: każdy stoi dokładnie raz, w każdym kształcie okna', () => {
  for (let z = 1; z <= 120; z++) { const L = los(z + 7000), r = swiat(L), nazwy = Object.keys(r), m = {}, mr = {}, gdzie = {}; for (let k = 0; k < 14; k++) { m[nazwy[Math.floor(L() * 30)]] = L() < 0.15 ? 'nie-ma-mnie' : nazwy[Math.floor(L() * 30)]; mr['f' + Math.floor(L() * 9)] = 'f' + Math.floor(L() * 9); if (L() < 0.3) gdzie[nazwy[Math.floor(L() * 30)]] = L() < 0.5 ? 'moja:a' : 'f' + Math.floor(L() * 8); }
    const [W1, H1] = ROZM[z % 4]; caly(planMapy(rodziny(r, gdzie), O(r), W1, H1, (id) => mr[id], (n) => m[n]), r, W1, H1); }
});
test('zamiana dwóch działek i dwóch rodzin zamienia tylko je', () => {
  const r = swiat(los(5)), f = rodziny(r), l0 = planMapy(f, O(r), 1300, 700), duza = l0.find((x) => x.dzialki.length >= 3), [p, q] = [duza.dzialki[0], duza.dzialki.at(-1)], l1 = planMapy(f, O(r), 1300, 700, () => null, (n) => (n === p.n ? q.n : n === q.n ? p.n : null)), po = (n) => l1.flatMap((x) => x.dzialki).find((d) => d.n === n), rog = (d) => [d.x, d.y, d.w, d.h].map((v) => +v.toFixed(6)).join();
  assert.equal(rog(po(p.n)), rog(q)); assert.equal(rog(po(q.n)), rog(p)); for (const d of l0.flatMap((x) => x.dzialki)) if (d !== p && d !== q) assert.equal(rog(po(d.n)), rog(d));
  const [g, h1] = [l0[0], l0.at(-1)], l2 = planMapy(f, O(r), 1300, 700, (id) => (id === g.id ? h1.id : id === h1.id ? g.id : null)), rr = (l, id) => rog(l.find((x) => x.id === id)); assert.equal(rr(l2, g.id), rr(l0, h1.id)); assert.equal(rr(l2, h1.id), rr(l0, g.id)); for (const x of l0) if (x !== g && x !== h1) assert.equal(rr(l2, x.id), rr(l0, x.id));
});
test('waga z tamtego dnia liczy tylko dni do niego, a kogo jeszcze nie było, tego nie ma w planie', () => {
  const r = { days: { '2026-12-20': 9, '2026-12-24': 7, '2026-12-25': 100 }, created: '2026-12-20T10:00:00Z' }; assert.equal(wagaDnia(r, '2026-12-24'), 8); assert.equal(wagaDnia({ days: { '2026-12-25': 3 }, created: '2026-12-25T01:00:00Z' }, '2026-12-24'), null); assert.equal(wagaDnia({ created: '2026-11-01T01:00:00Z' }, '2026-12-24'), 4); assert.equal(wagaDnia({}, '2026-12-24'), null);
});
test('kto nie ma rodziny, stoi na mapie sam: własne pole tak wielkie jak on, bez wspólnej ramki, a rodziny dalej stoją razem', () => {
  const r = { a: { v: 30, v0: 30, f0: 'f1' }, b: { v: 20, v0: 20, f0: 'f1' }, x: { v: 40, v0: 40, f0: 'luz:x' }, y: { v: 10, v0: 10, f0: 'luz:y' } }, bloki = blokiMapy([{ id: 'f1', name: 'Pojazdy', repos: ['a', 'b'] }, { id: 'inne', name: 'Bez rodziny', repos: ['x', 'y'] }]);
  assert.deepEqual(bloki.map((q) => [q.id, q.repos.length, !!q.luz]), [['f1', 2, false], ['luz:x', 1, true], ['luz:y', 1, true]]); const l = planMapy(bloki, (n) => r[n], 1000, 600), z = (id) => l.find((q) => q.id === id); caly(l, r, 1000, 600);
  for (const n of ['x', 'y']) { const q = z('luz:' + n), d = q.dzialki[0]; assert.ok(q.luz); assert.deepEqual([d.x, d.y, d.w, d.h], [q.x, q.y, q.w, q.h], 'cały swój kawałek mapy, bez paska z nazwą'); assert.ok(Math.abs(d.w * d.h / (1000 * 600) - r[n].v / 100) < 1e-6); }
  const po = planMapy(bloki, (n) => r[n], 1000, 600, (id) => ({ f1: 'luz:x', 'luz:x': 'f1' })[id]), q = (l1, id) => { const e = l1.find((w) => w.id === id); return [e.x, e.y, e.w, e.h].map(Math.round).join(); }; assert.equal(q(po, 'f1'), q(l, 'luz:x')); assert.equal(q(po, 'luz:x'), q(l, 'f1')); assert.equal(q(po, 'luz:y'), q(l, 'luz:y'), 'rodzina zamienia się miejscem z samotnym, a reszta stoi');
});
