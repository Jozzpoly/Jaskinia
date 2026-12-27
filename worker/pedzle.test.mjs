// Pędzle bez ekranu (twarz/pedzle.mjs): odcienie, odciski, ręka, rozsypanie i „więcej takich”. 26 XII 2026, Opus czatu. Ręka: proby/reka/pedzle.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PEDZLE, odcien, rampaOd, lab, losuj, ruszPedzel, rozsyp, wiecejTakich, krata, spokojnyBrzeg, uklad, pedzelZ, jedenOdcisk, kraty, GENY, KEPY, pokolenie, dziecko, losoweGeny, kafelZGenow, pedzelZGenow, wygladKafla, krataKafla, wygladObrazu, genyZWygladu } from '../twarz/pedzle.mjs';
import { przepiszZ, zPrzepisu, PRZEPISY } from '../twarz/warsztat-tekstur.mjs';
import { piksele, mapa, barwaZ } from '../twarz/tekstury.mjs';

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
test('źdźbła kładą się tam, dokąd idzie ręka, a kępka rośnie w górę i tylko się pochyla', () => {
  // dokąd od ciemnej nasady (ton -1) sięgają jasne czubki (ton 1 i więcej), średnio po odciskach
  const ku = (id, dx, dy) => { const r = ruszPedzel(PEDZLE[id], { los: 3, rozrzut: 0, duzy: 9, gestosc: 60, wahanie: 0 }), l = []; for (let i = 0; i <= 60; i++) l.push(...r.dalej([i * dx, i * dy])); const sr = (f) => { const q = l.filter(f); return [q.reduce((a, x) => a + x[0], 0) / q.length, q.reduce((a, x) => a + x[1], 0) / q.length]; }, a = sr((q) => q[5] > 5 && q[2] === -1), b = sr((q) => q[5] > 5 && q[2] > 0), v = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(...v); return v.map((x) => x / d); };
  for (const [id, x] of [['zdzbla', 0.5], ['kepka', 0.2]]) { const w = ku(id, 1, 0), z = ku(id, -1, 0), g = ku(id, 0, -1); assert.ok(w[0] > x && w[1] < -0.3, id + ' w prawo ' + w); assert.ok(z[0] < -x && z[1] < -0.3, id + ' w lewo ' + z); assert.ok(Math.abs(g[0]) < 0.35 && g[1] < -0.9, id + ' w górę ' + g); }
  assert.ok(ku('kepka', 0, 1)[1] < -0.8, 'kępka rośnie w górę także, gdy ręka idzie w dół');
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

test('spokojny brzeg: plama z rogu schodzi z krawędzi, środek zostaje, a odmiany z takiego wzoru nie stają w kracie', () => {
  const w = 32, h = 32, l = losuj(5), at = (v, m) => ((v % m) + m) % m, wz = Array.from({ length: w * h }, (_, i) => { const x = i % w, y = Math.floor(i / w), d = Math.hypot(Math.min(x, w - x), Math.min(y, h - y)); return d < 5 ? 0.35 : 0.6 + (l() - 0.5) * 0.12; }), c = (t) => (i) => [t[i] * 3, 0, 0, 0.5];
  const k0 = krata(w, h, c(wz)); assert.ok(k0.tu > k0.naj * 1.5, JSON.stringify(k0)); assert.ok(k0.dx > 5 && k0.dx < 27 && k0.dy > 5 && k0.dy < 27, 'krawędź omija plamę ' + JSON.stringify(k0));
  const S = spokojnyBrzeg(w, h, c(wz), { los: 3 }), po = [...S].map((i) => wz[i]); assert.deepEqual([...S], [...spokojnyBrzeg(w, h, c(wz), { los: 3 })]); for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) assert.equal(S[y * w + x], y * w + x);
  assert.ok(krata(w, h, c(po)).tu < k0.tu * 0.6, krata(w, h, c(po)).tu + ' wobec ' + k0.tu);
  // mur z ośmiu odmian: co widać w tym samym miejscu każdego kafla. Średnia z ośmiu w punkcie, a potem to, jak bardzo te średnie odstają od siebie
  const mur = (t) => { const od = Array.from({ length: 8 }, (_, n) => [...wiecejTakich(w, h, c(t), { los: n + 1 })].map((i) => t[i])), s = t.map((_, i) => od.reduce((a, o) => a + o[i], 0) / 8), g = s.map((_, i) => { const x = i % w, y = Math.floor(i / w); let v = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) v += s[at(y + b, h) * w + at(x + a, w)]; return v / 25; }), m = g.reduce((a, v) => a + v, 0) / g.length; return Math.max(...g.map((v) => Math.abs(v - m))); };
  const a = mur(wz), b = mur(po); assert.ok(b < a * 0.6, `krata ${a.toFixed(3)} → ${b.toFixed(3)}`);
});
test('każdy piksel wie, z którego jest odcisku', () => { const r = ruszPedzel(PEDZLE.kamyki, { los: 2, gestosc: 80 }), l = []; for (let i = 0; i < 30; i++) l.push(...r.dalej([i, 5])); const nr = new Set(l.map((q) => q[5])); assert.ok(nr.size > 4 && [...nr].every(Number.isInteger)); const z = rozsyp(PEDZLE.kamyki, { w: 32, h: 32, los: 2 }); assert.ok(new Set(z.map((q) => q[5])).size > 4); });

const zKafla = (n, los = 2) => { const k = zPrzepisu(n, { los }), st = { bok: 32, kafle: [k] }, d = piksele(st, k), v = mapa(st, k, 'wys'), t = Array.from({ length: 1024 }, (_, i) => [...lab('#' + [0, 1, 2].map((j) => d[i * 4 + j].toString(16).padStart(2, '0')).join('')).map((x) => x * 3), (v ? v[i] : 7) / 15]); return (i) => t[i]; };
test('cegły, deski, płytki, bruk, dachówki i krata zachowują układ, trawa i ziemia biorą zewsząd, a szyba i lampa są jedną rzeczą', () => {
  for (const n of ['cegla', 'deski', 'plytki', 'bruk', 'krata', 'dachowka']) { const u = uklad(32, 32, zKafla(n)); assert.ok(u.kroki.length > 0 && !u.rama, n + ' ' + JSON.stringify(u.kroki.slice(0, 4)) + u.rama); } for (const n of ['darn', 'ziemia', 'kamien', 'strzecha']) { const u = uklad(32, 32, zKafla(n)); assert.deepEqual([u.kroki.length, u.rama], [0, false], n); } for (const n of ['szklo', 'lampa', 'blacha']) assert.equal(uklad(32, 32, zKafla(n)).rama, true, n);
  // fuga zostaje fugą: średnia każdego wiersza odmiany jest taka jak we wzorze. Bez układu cegły rozsypywały się w gruz (wersja z 26 XII, 19:04)
  const c = zKafla('cegla'), wiersze = (S) => Math.max(...Array.from({ length: 32 }, (_, y) => { let a = 0, b = 0; for (let x = 0; x < 32; x++) { a += c(S[y * 32 + x])[3] / 32; b += c(y * 32 + x)[3] / 32; } return Math.abs(a - b); })), S = wiecejTakich(32, 32, c, { los: 4 }), gruz = wiecejTakich(32, 32, c, { los: 4, kroki: [] });
  assert.ok(wiersze(S) < 0.06, 'z układem ' + wiersze(S)); assert.ok(wiersze(gruz) > 0.15, 'bez układu ' + wiersze(gruz)); assert.ok([...S].filter((q, i) => q !== i).length > 300, 'a cegły i tak zamieniają się miejscami');
});
test('trawa ma pięć tonów, a z pięciu metrów nie widać kratki co metr', () => { // na nagraniu z 26 XII jego trawa, a potem nasza, miały po dziewięć tonów i plamę, która wracała w każdym kaflu
  for (const id of ['zdzbla', 'kepka']) for (const los of [1, 4, 9]) { const t = new Set([0, ...rozsyp(PEDZLE[id], { w: 32, h: 32, los }).map((q) => q[2])]); assert.ok(t.size <= 5, id + ' tony ' + [...t]); }
  for (const los of [1, 2, 3, 4, 5]) { const k = zPrzepisu('darn', { los }), L = []; for (let y = 0; y < 32; y++) for (const z of k.px[String(y).padStart(2, '0')]) L.push(lab(k.barwy[z])[0]); const S = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { let s = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += L[(j * 8 + y) * 32 + i * 8 + x]; S.push(s / 64); } const m = S.reduce((a, b) => a + b) / 16, o = Math.sqrt(S.reduce((a, b) => a + (b - m) ** 2, 0) / 16); assert.ok(Object.keys(k.barwy).length <= 5 && o < 0.02, `darń ${los}: ${Object.keys(k.barwy).length} barw, plama ${o.toFixed(4)}`); }
});

// Hodowla (27 XII 2026, Opus Code). Ręka: proby/reka/hodowla.cjs.
const geny = (f, r = 'trawa') => Object.fromEntries(Object.entries(GENY[r]).map(([k, [a, b]]) => [k, f(a, b)])), dobry = (k, w, h) => { assert.deepEqual(Object.keys(k.px).sort(), Array.from({ length: h }, (_, y) => String(y).padStart(2, '0'))); for (const t of Object.values(k.px)) { assert.equal(t.length, w); for (const z of t) assert.match(k.barwy[z], /^#[0-9a-f]{6}$/); } for (const t of Object.values(k.wys)) assert.match(t, new RegExp(`^[0-9a-f]{${w}}$`)); assert.equal(piksele({ bok: w, kafle: [{ id: 'x', ...k }] }, { id: 'x', ...k }).length, w * h * 4); };
test('każdy gen z zakresu, także z samego brzegu, daje cały kafel i cały pędzel', () => {
  const l = losuj(3), barwy = { trawa: '#3d6b2a', kamien: '#7f8080', kora: '#6d5039', deski: '#8f6139', woda: '#3b7ea1' };
  for (const r of Object.keys(GENY)) {
    const barwa = barwy[r] || '#607080', wszystkie = [geny((a) => a, r), geny((a, b) => b, r), geny((a, b) => (a + b) / 2, r), ...Array.from({ length: 20 }, () => losoweGeny(r, l))];
    for (const g of wszystkie) { dobry(kafelZGenow(r, g, { los: 2, barwa }), 32, 32); const p = { id: 'p', nazwa: r, ...pedzelZGenow(r, g, { barwa }) }; assert.equal(p.odciski.length, 10, r); for (const o of p.odciski) { assert.ok(o.w > 0 && o.w <= 32 && o.h > 0 && o.h <= 32 && o.px.length === o.h && o.wys.length === o.h, r); for (const t of o.px) for (const z of t) assert.ok(z === '.' || o.barwy[z], r); } assert.ok(rozsyp(p, { w: 32, h: 32 }).length > 0, r); }
    dobry(kafelZGenow(r, wszystkie[2], { w: 16, h: 16, barwa: '#000000' }), 16, 16); dobry(kafelZGenow(r, wszystkie[2], { w: 64, h: 64, barwa: '#ffffff' }), 64, 64);
  }
});
test('pokolenie jest zawsze to samo z tego samego losu, różne w środku, a rodzice stoją pierwsi', () => {
  const a = pokolenie({ los: 4 }), b = pokolenie({ los: 4 }); assert.deepEqual(a, b); assert.equal(a.length, 24); assert.equal(new Set(a.map((q) => JSON.stringify(q.kafel.px))).size, 24);
  const rodzice = [a[3], a[8]].map(({ rodzaj, geny: g }) => ({ rodzaj, geny: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, Math.round(v * 1000) / 1000])) })), c = pokolenie({ los: 5, rodzice }); assert.deepEqual(c.slice(0, 2).map(({ rodzaj, geny: g }) => ({ rodzaj, geny: g })), rodzice); for (const { rodzaj, geny: g } of c) for (const [k, [od, dd]] of Object.entries(GENY[rodzaj])) assert.ok(g[k] >= od - 1e-9 && g[k] <= dd + 1e-9, rodzaj + '.' + k);
  const bliscy = (l) => { const w = l.map((q) => wygladKafla(q.kafel)); return w.reduce((s, x, i) => s + Math.min(...w.filter((_, j) => j !== i).map((y) => Math.hypot(...x.map((v, n) => v - y[n])))), 0) / w.length; }, l = losuj(77), los = Array.from({ length: 24 }, () => ({ kafel: kafelZGenow('trawa', losoweGeny('trawa', l), { los: 4 }) })); assert.ok(bliscy(a) > bliscy(los) * 1.2, `${bliscy(a)} wobec ${bliscy(los)}`);
  for (const los of [1, 2, 3]) for (const q of pokolenie({ los })) assert.ok(krataKafla(q.kafel) < 0.02, `krata ${krataKafla(q.kafel)}`); const plama = { w: 32, h: 32, barwy: { a: '#305020', b: '#90c060' }, px: Object.fromEntries(Array.from({ length: 32 }, (_, y) => [String(y).padStart(2, '0'), 'a'.repeat(16) + 'b'.repeat(16)])) }; assert.ok(krataKafla(plama) > 0.1, 'przyrząd widzi kratę, gdy ona jest');
  const duze = pokolenie({ los: 4, w: 64, h: 64 }); assert.deepEqual(duze.map((q) => q.geny), a.map((q) => q.geny), 'duży kafel dostaje te same rośliny'); assert.equal(duze[0].kafel.w, 64);
  // materiał, którego dziś nie ma (Kornik niesie kamień): miesza się z trawą, poznaje go droga w drugą stronę, a zapisany rodzic z materiału, którego już nie ma, nikomu nie przeszkadza
  GENY.proba = { dlugosc: [1, 3, 'a'], gestosc: [0.6, 2, 'a'], ile: [1, 2, 'a'], ziarno: [0, 1, 'b'], spod: [-1, 0, 'b'], plamy: [0, 1, 'b'], fala: [0, 1, 'b'], skupienie: [0, 1, 'b'] }; const byl = KEPY.proba; KEPY.proba = (g, r, f = 0) => [[0, 0, f + (r() < g.ziarno ? 1 : -1), 1, 0]];
  try { const dwa = pokolenie({ los: 6, rodzice: [rodzice[0], { rodzaj: 'proba', geny: losoweGeny('proba', losuj(2)) }, { rodzaj: 'dawny', geny: {} }] }); assert.equal(dwa.length, 24); assert.deepEqual(dwa.slice(0, 2).map((q) => q.rodzaj), [rodzice[0].rodzaj, 'proba']); assert.deepEqual([...new Set(dwa.slice(0, 19).map((q) => q.rodzaj))].sort(), [rodzice[0].rodzaj, 'proba'].sort()); for (const q of dwa) assert.deepEqual(Object.keys(q.geny).sort(), Object.keys(GENY[q.rodzaj]).sort());
    assert.equal(genyZWygladu(wygladKafla(kafelZGenow('proba', losoweGeny('proba', losuj(8)), { barwa: '#808080' })), { barwa: '#808080' })[0].rodzaj, 'proba'); } finally { delete GENY.proba; if (byl) KEPY.proba = byl; else delete KEPY.proba; }
  // Krzemień, 27 XII: rodzice, których różni tylko okruch w genie, dawali dwa takie same kafle, a mały zapas niepełne pokolenie
  for (let i = 1; i <= 16; i++) { const g = losoweGeny('trawa', losuj(i)), q = pokolenie({ los: i, rodzice: [{ rodzaj: 'trawa', geny: g }, { rodzaj: 'trawa', geny: { ...g, dlugosc: g.dlugosc + 1e-12 } }] }); assert.equal(q.length, 24); assert.equal(new Set(q.map((x) => JSON.stringify([x.kafel.barwy, x.kafel.px]))).size, 24, 'los ' + i); } assert.equal(pokolenie({ los: 3, zapas: 1 }).length, 24); for (const b of Object.values(pokolenie({ los: 3, sucha: 'red' }).at(-1).kafel.barwy)) assert.match(b, /^#[0-9a-f]{6}$/);
  const d = dziecko('trawa', [{ dlugosc: 5 }], losuj(1)); assert.ok(Object.values(d).every(Number.isFinite), 'rodzic bez jakiegoś genu, zapisany dawniej, dalej ma dzieci');
});
test('geny odnalezione z kafla dają coś bliskiego temu kaflowi, a wygląd z pikseli i z pracy to to samo', () => {
  for (const n of ['darn', 'ziemia', 'kamien']) { const k = { ...zPrzepisu(n, { los: 2, bok: 32 }), w: 32, h: 32 }, cel = wygladKafla(k), d = piksele({ bok: 32, kafle: [k] }, k); wygladObrazu(d, 32, 32).forEach((v, i) => assert.ok(Math.abs(v - cel[i]) < 1e-3, n + ' ' + i));
    const l = losuj(3), odl = (g) => Math.hypot(...wygladKafla(kafelZGenow('trawa', g, { barwa: '#5f8a3a', los: 3 })).map((v, i) => v - cel[i])), w = genyZWygladu(cel, { barwa: '#5f8a3a' }), los = Array.from({ length: 40 }, () => odl(losoweGeny('trawa', l))).sort((a, b) => a - b); assert.equal(w.length, 6); assert.ok(w[5].odl <= los[2] * 1.02, `${n}: szósty ${w[5].odl} wobec trzeciego z czterdziestu losowych ${los[2]}`); assert.deepEqual(genyZWygladu(cel, { barwa: '#5f8a3a' }), w); }
});

test('kamień, kora, deski i woda hodują 24 różne kafle bez kraty i dają się rozpoznać po kaflu', () => {
  const barwy = { kamien: '#7f8080', kora: '#6d5039', deski: '#8f6139', woda: '#3b7ea1' };
  for (const r of ['kamien', 'kora', 'deski', 'woda']) {
    assert.ok(GENY[r] && KEPY[r], 'brak materiału ' + r);
    const sr = geny((a, b) => (a + b) / 2, r), pok = pokolenie({ los: 7, barwa: barwy[r], rodzice: [{ rodzaj: r, geny: sr }], dzikie: 0 });
    assert.equal(pok.length, 24, r);
    assert.equal(new Set(pok.map((q) => JSON.stringify([q.kafel.barwy, q.kafel.px]))).size, 24, r + ' unikalność');
    const avgKrata = pok.reduce((s, q) => s + krataKafla(q.kafel), 0) / pok.length;
    assert.ok(avgKrata < 0.025, `${r}: średnia krata ${avgKrata.toFixed(4)}`);
    const cel = wygladKafla(kafelZGenow(r, sr, { barwa: barwy[r], los: 7 })), zn = genyZWygladu(cel, { barwa: barwy[r] });
    assert.equal(zn[0].rodzaj, r, `${r}: rozpoznano ${zn[0].rodzaj}`);
  }
});

test('Hodowla rozpoznaje prawdziwe kafle z przepisów Tekstur, w barwie, którą bierze okno', () => {
  // okno bierze najczęstszą barwę kafla; drugi przebieg sprawdza barwę samego przepisu
  const najczestsza = (k) => {
    const d = piksele({ bok: k.w, kafle: [k] }, k), ile = new Map(); let naj = '#808080', n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const b = barwaZ(d[i], d[i + 1], d[i + 2]), v = (ile.get(b) || 0) + 1; ile.set(b, v); if (v > n) { n = v; naj = b; } }
    return { d, barwa: naj };
  };
  for (const [n, oczekiwany] of Object.entries({ darn: 'trawa', kamien: 'kamien', kora: 'kora', deski: 'deski', woda: 'woda' })) {
    for (const los of [1, 2, 3]) {
      const k = zPrzepisu(n, { los, bok: 32 }), { d, barwa } = najczestsza(k), cel = wygladObrazu(d, k.w, k.h, barwa);
      wygladKafla(k).forEach((v, i) => assert.ok(Math.abs(v - cel[i]) < 1e-3, n + ' cecha ' + i));
      for (const b of new Set([barwa, PRZEPISY[n].barwa])) {
        const w = genyZWygladu(cel, { barwa: b });
        assert.equal(w[0].rodzaj, oczekiwany, `${n}, los ${los}, barwa ${b}: rozpoznano ${w[0].rodzaj} (${w[0].odl.toFixed(3)})`);
        const odtworzony = kafelZGenow(w[0].rodzaj, w[0].geny, { barwa: b, los: 3 });
        assert.ok(Math.abs(Math.hypot(...wygladKafla(odtworzony).map((v, i) => v - cel[i])) - w[0].odl) < 1e-9);
      }
    }
  }
  for (const los of [1, 2, 3]) {
    const k = zPrzepisu('ziemia', { los, bok: 32 }), { barwa } = najczestsza(k);
    assert.ok(['trawa', 'kamien', 'kora'].includes(genyZWygladu(wygladKafla(k), { barwa })[0].rodzaj), 'ziemia ' + los);
    const c = zPrzepisu('cegla', { los, bok: 32 }), bc = najczestsza(c).barwa;
    assert.ok(['kamien', 'deski'].includes(genyZWygladu(wygladKafla(c), { barwa: bc })[0].rodzaj), 'cegła ' + los);
  }
});
