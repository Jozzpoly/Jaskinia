// Układy Startu (24 XII 2026, Opus czatu): gotowe wzory i lista układów. Czysty rachunek, bez DOM i bez sieci.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as uklad from '../public/start/uklad.mjs';
import * as reka from '../public/reka-silnik.mjs';
import * as drabina from '../public/start/drabina.mjs';
import { utworzModel } from '../twarz/przestrzen/model.mjs';
import { WZORY, wzor, siatka, rzedy, odcisk, cechyUkladu, zCech, utworzUklady, KLUCZ_GOSCIA } from '../twarz/przestrzen/uklady.mjs';

const M = utworzModel({ uklad, reka, drabina });
const FAM = ['maszyny', 'zywe', 'gry', '', 'materia'];
const rzeczy = Array.from({ length: 29 }, (_, i) => ({ id: 'r' + String(i).padStart(2, '0'), nazwa: 'Projekt ' + i, rodzina: FAM[(i * 7) % 5], miary: { a28: (i * 37) % 90, a90: (i * 53) % 200, c: i * 91, br: i }, zycie: new Date(Date.UTC(2026, 11, 24) - ((i * 11) % 29) * 864e5).toISOString() }));
const rodziny = FAM.filter(Boolean).map((id) => ({ id, nazwa: id[0].toUpperCase() + id.slice(1) }));
const OKNA = [{ w: 1410, h: 850 }, { w: 1040, h: 640 }, { w: 390, h: 640 }];
const pokaz = (m, okno, rz = rzeczy) => { const staly = M.ukladStaly({ rzeczy: rz, miejsca: new Map(Object.entries(m.miejsca)), rodziny, miara: m.regula.miara, regula: m.regula }); return { staly, ...M.stanCiekly(m.regula, { rzeczy: rz, staly, okno, nazwyRodzin: new Map(rodziny.map((f) => [f.id, f.nazwa])) }) }; };
const pole = (r) => r.w * r.h, najswiezszy = rzeczy.slice().sort((a, b) => (a.zycie < b.zycie ? 1 : -1))[0].id;
const zrob = (k, okno, wiecej = {}) => wzor(k, { rzeczy, rodziny, okno, regula: { v: 1, miara: 'a28' }, ...wiecej });

test('PU1. każdy wzór mozaiki wypełnia okno bez nachodzenia i bez zgubionej rzeczy, na komputerze i na telefonie', () => {
  for (const [k] of WZORY) if (k !== 'pulpit') for (const okno of OKNA) {
    const { uklad: u } = pokaz(zrob(k, okno, { naScenie: 'r05' }), okno), P = [...u.komorki.values()];
    assert.equal(u.prostokaty.size, 29, k);
    const naglowki = u.dzielnice.reduce((s, D) => s + (D.naglowek ? pole(D.naglowek) : 0), 0);
    assert.ok(Math.abs(P.reduce((s, r) => s + pole(r), 0) + naglowki - okno.w * okno.h) < 1, `${k} ${okno.w}: pole`);
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) assert.ok(Math.min(P[i].x + P[i].w, P[j].x + P[j].w) - Math.max(P[i].x, P[j].x) < 0.01 || Math.min(P[i].y + P[i].h, P[j].y + P[j].h) - Math.max(P[i].y, P[j].y) < 0.01, `${k}: nachodzą`);
  }
});
test('PU2. równa siatka jest równa, a kafel ma ludzkie proporcje', () => {
  for (const okno of OKNA) { const P = [...pokaz(zrob('siatka', okno), okno).uklad.komorki.values()], S = P.map(pole);
    assert.ok(Math.max(...S) / Math.min(...S) < 1.7, `${okno.w}: ${Math.max(...S) / Math.min(...S)}`); assert.ok(P.every((r) => r.w / r.h > 0.7 && r.w / r.h < 3), JSON.stringify(P.map((r) => +(r.w / r.h).toFixed(2)))); }
});
test('PU3. „Jeden na scenie”: zaznaczony ma ok. połowy okna; bez zaznaczenia staje najświeższy', () => {
  for (const okno of OKNA) { const u = pokaz(zrob('scena', okno, { naScenie: 'r05' }), okno).uklad; assert.ok(pole(u.komorki.get('r05')) > 0.4 * okno.w * okno.h, okno.w); }
  const u = pokaz(zrob('scena', OKNA[0]), OKNA[0]).uklad, naj = [...u.komorki].sort((a, b) => pole(b[1]) - pole(a[1]))[0][0]; assert.equal(naj, najswiezszy);
});
test('PU4. „Od najświeższych”: im starsze, tym niżej i nie większe', () => {
  const u = pokaz(zrob('swieze', OKNA[0]), OKNA[0]).uklad, k = rzeczy.slice().sort((a, b) => (a.zycie < b.zycie ? 1 : -1)).map((r) => u.komorki.get(r.id));
  assert.ok(k[0].x < 1 && k[0].y < 1); for (let i = 1; i < k.length; i++) { assert.ok(k[i].y >= k[i - 1].y - 0.01, 'niżej'); assert.ok(pole(k[i]) <= pole(k[i - 1]) * 1.01, `nie większe: ${i}`); }
});
test('PU5. „Kolumny rodzin”: rodzina to kolumna od góry do dołu, z nazwą', () => {
  const u = pokaz(zrob('kolumny', OKNA[0]), OKNA[0]).uklad; assert.equal(u.dzielnice.length, 5);
  for (const D of u.dzielnice) { assert.ok(Math.abs(D.prostokat.h - 850) < 0.01 && D.naglowek, D.klucz); assert.ok(D.czlonkowie.every((id) => Math.abs(u.komorki.get(id).w - D.prostokat.w) < 0.01)); }
  assert.deepEqual(u.dzielnice.find((D) => D.klucz === 'r:zywe').nazwa, 'Zywe');
});
test('PU6. wzór to początek, nie klatka: linia, zamiana i wstawienie działają na nim jak na każdej mozaice, a miara robi ważniejsze większymi', () => {
  const okno = OKNA[0]; for (const [k] of WZORY) { if (k === 'pulpit') continue;
    const m = zrob(k, okno), a = pokaz(m, okno), kont = { rzeczy, staly: a.staly, okno, miara: m.regula.miara, nazwyRodzin: new Map() }, c = a.uklad.ciecia.find((x) => x.d === 'x' && x.region.w > 200);
    const R = M.przesunCiecie(a.regula, c.sciezka, 0.3, kont), u2 = M.stanCiekly(R, kont).uklad, c2 = u2.ciecia.find((x) => x.sciezka === c.sciezka); assert.ok(Math.abs(c2.udzial - 0.3) < 0.02, `${k}: linia stoi pod ręką (${c2.udzial})`);
    const [p, q] = [...a.uklad.komorki.keys()], z = M.ruchMozaiki(a.regula, { co: 'zamien', a: p, b: q }, kont), u3 = M.stanCiekly(z.regula, kont).uklad; assert.ok(Math.abs(u3.komorki.get(p).x - a.uklad.komorki.get(q).x) < 0.6, `${k}: zamiana`); }
  const m = zrob('siatka', okno), po = pokaz({ ...m, regula: { ...m.regula, miara: 'c' } }, okno).uklad; assert.ok(pole(po.komorki.get('r28')) > 2 * pole(po.komorki.get('r01')));
});
test('PU7. wzór zostawia to, co jest jego wyborem o rzeczach: skład kafli, własne rodziny i nazwy; nowy projekt wchodzi bez burzenia', () => {
  const regula = { v: 1, miara: 'c', wagi: { r01: 3 }, drzewa: { poziom: {} }, sklad: { opis: 'nigdy' }, rodziny: { r01: 'moja:x' }, nazwy: { 'moja:x': 'Nocne' }, uklad: { id: 'a' } };
  for (const [k] of WZORY) { const R = wzor(k, { rzeczy, rodziny, okno: OKNA[0], regula, widac: new Map() }).regula; assert.deepEqual([R.sklad, R.rodziny, R.nazwy], [regula.sklad, regula.rodziny, regula.nazwy], k); }
  const m = zrob('siatka', OKNA[0]), nowy = [...rzeczy, { id: 'zz', nazwa: 'Nowy', rodzina: 'gry', miary: {}, zycie: null }], a = pokaz(m, OKNA[0]).uklad, b = pokaz(m, OKNA[0], nowy).uklad;
  assert.ok(b.komorki.has('zz')); let ruszone = 0; for (const [id, r] of a.komorki) { const n = b.komorki.get(id); if (Math.hypot(n.x - r.x, n.y - r.y, n.w - r.w, n.h - r.h) > 1) ruszone++; } assert.ok(ruszone <= 1, `ruszyło się ${ruszone}`);
});
test('PU8. „Pulpit”: kafle zostają tam, gdzie je widać, i mają tę samą wielkość', () => {
  const widac = new Map(rzeczy.map((r, i) => [r.id, { x: i * 10, y: i * 5, w: 100 + i, h: 80 }])), m = zrob('pulpit', OKNA[0], { widac }), st = pokaz(m, OKNA[0]).staly.prostokaty;
  assert.equal(m.t, 0); assert.equal(m.regula.ramki, false); for (const [id, r] of widac) { const p = st.get(id); assert.ok(Math.abs(p.x - r.x) < 0.51 && Math.abs(p.y - r.y) < 0.51 && Math.abs(p.w - r.w) < 0.51, id); }
});
test('PU9. zapis i odczyt oddają ten sam układ; punkt powrotu i klucz jadą razem; znak „który to” nie zmienia odcisku', () => {
  const m = zrob('pulpit', OKNA[0], { widac: new Map([['r01', { x: 5, y: 6, w: 70, h: 50 }]]) }), p = zrob('siatka', OKNA[0]), z = zCech(JSON.parse(JSON.stringify(cechyUkladu({ id: 'k1', nazwa: 'Mój', migawka: m, punkt: p, wzor: 'pulpit' }, 'start'))), 'rz1');
  assert.deepEqual([z.nazwa, z.id, z.rzecz, z.wzor], ['Mój', 'k1', 'rz1', 'pulpit']); assert.equal(odcisk(z.migawka), odcisk(m)); assert.equal(odcisk(z.punkt), odcisk(p)); assert.notEqual(odcisk(m), odcisk(p));
  assert.equal(odcisk({ ...m, regula: { ...m.regula, uklad: { id: 'x', nazwa: 'y' } } }), odcisk(m));
});
const dom = (o = {}) => { const R = new Map(); let nr = 0; R.set('start', { id: 'start', rodzaj: 'widok/1', cechy: { nazwa: 'Start', uklad: { v: 1, miejsca: {}, grupy: [] } }, utworzono: '0' }); R.set('obcy', { id: 'obcy', rodzaj: 'widok/1', cechy: { nazwa: 'Warsztat', uklad: {} }, utworzono: '1' });
  return { R, ruchy: [], czytaj: async () => ({ status: 200, odp: { rzeczy: [...R.values()].filter((r) => !r.odlozone).reverse() } }), pisz: async function (c) { this.ruchy.push(c); assert.ok(/^[\w-]{8,100}$/.test(c.op)); await new Promise((r) => setTimeout(r, 2)); if (o.odmowa) return { status: 403, odp: { ok: false, blad: 'nie wolno Ci' } }; const id = c.rzecz || 'n' + ++nr, r = R.get(id) || { id, rodzaj: c.rodzaj, utworzono: '2' + nr }; if (c.co === 'poloz') Object.assign(r, { cechy: c.cechy }); r.odlozone = c.co === 'odloz'; R.set(id, r); return { status: 200, odp: { ok: true, rzecz: id, wersja: ++nr } }; } }; };
test('PU10. właściciel trzyma układy w domu: nowy, zmiana, usunięcie z drogą powrotną; cudzy widok i Start nie stoją na liście, a kolejność to kolejność założenia', async () => {
  const D = dom(), U = utworzUklady({ start: 'start', czytaj: D.czytaj, pisz: (c) => D.pisz(c), wlasciciel: true }), m = zrob('siatka', OKNA[0]);
  assert.deepEqual(await U.wczytaj(), []); await U.zapisz({ id: 'a', nazwa: 'Nocny', migawka: m, punkt: m }); assert.equal(D.ruchy[0].obszar, null); assert.equal(D.ruchy[0].cechy.uklad.z, 'start');
  await U.zapisz({ id: 'b', nazwa: 'Aaa', migawka: m }); await U.zapisz({ id: 'a', nazwa: 'Nocny pulpit', migawka: m }); assert.deepEqual((await U.wczytaj()).map((x) => [x.id, x.nazwa]), [['a', 'Nocny pulpit'], ['b', 'Aaa']]); assert.ok(U.lista[0].punkt, 'zmiana nazwy nie gubi punktu powrotu');
  const u = await U.usun('a'); assert.deepEqual((await U.wczytaj()).map((x) => x.id), ['b']); await U.oddaj(u); assert.equal((await U.wczytaj()).length, 2); assert.deepEqual(D.ruchy.map((r) => r.co), ['poloz', 'poloz', 'poloz', 'odloz', 'przywroc', 'poloz']);
});
test('PU10c. usunięty układ da się znaleźć i przywrócić także później, z innej karty; cudze odłożone widoki się nie pokazują', async () => {
  const D = dom(), czytaj = async (a) => ({ status: 200, odp: { rzeczy: [...D.R.values()].filter((r) => !!r.odlozone === /odlozone=tak/.test(a)).reverse() } }), U = utworzUklady({ start: 'start', czytaj, pisz: (c) => D.pisz(c), wlasciciel: true }), m = zrob('siatka', OKNA[0]);
  await U.zapisz({ id: 'a', nazwa: 'Nocny', migawka: m, punkt: m }); await U.usun('a'); D.R.set('stary', { id: 'stary', rodzaj: 'widok/1', odlozone: true, cechy: { nazwa: 'Warsztat', uklad: {} } });
  const V = utworzUklady({ start: 'start', czytaj, pisz: (c) => D.pisz(c), wlasciciel: true }); await V.wczytaj(); const L = await V.usuniete(); assert.deepEqual(L.map((u) => u.nazwa), ['Nocny']); await V.oddaj(L[0]); assert.deepEqual((await V.wczytaj()).map((u) => [u.id, u.nazwa]), [['a', 'Nocny']]); assert.deepEqual(await V.usuniete(), []);
});
test('PU10d. nazwa wpisana, zanim dom odpowiedział na założenie, nie zakłada układu drugi raz; a podwójny z 24 XII widać raz', async () => {
  const D = dom(), m = zrob('siatka', OKNA[0]); let pusc = null, ile = 0; const pisz = async (c) => { ile++; if (ile === 1) await new Promise((r) => { pusc = r; }); return D.pisz(c); };
  const czytaj = async () => ({ status: 200, odp: { rzeczy: [...D.R.values()].reverse() } }), U = utworzUklady({ start: 'start', czytaj, pisz, wlasciciel: true });
  const p1 = U.zapisz({ id: 'a', nazwa: 'Mój układ', migawka: m, punkt: m }); while (!pusc) await new Promise((r) => setTimeout(r, 1)); const dawny = { ...U.lista[0] };
  const p2 = U.zapisz({ ...dawny, nazwa: 'Nocny' }); pusc(); await p1; await p2; await U.zapisz({ ...dawny, nazwa: 'Nocny 2' });
  assert.equal([...D.R.values()].filter((r) => (r.cechy.uklad || {}).z === 'start').length, 1); assert.deepEqual((await U.wczytaj()).map((u) => u.nazwa), ['Nocny 2']);
  const V = utworzUklady({ start: 'start', czytaj: async () => ({ status: 200, odp: { rzeczy: [{ id: 'x1', utworzono: '1', zmieniono: '2026-12-24T17:00', cechy: cechyUkladu({ id: 'k', nazwa: 'Mój układ', migawka: m }, 'start') }, { id: 'x2', utworzono: '2', zmieniono: '2026-12-24T17:09', cechy: cechyUkladu({ id: 'k', nazwa: 'Nocny', migawka: m }, 'start') }] } }), pisz, wlasciciel: true });
  assert.deepEqual((await V.wczytaj()).map((u) => [u.rzecz, u.nazwa]), [['x2', 'Nocny']]);
});
// Druga para oczu, 24 XII: cztery drogi, którymi ręka szybsza od domu gubiła układ. Dom w tych próbach odpowiada z tym, co miał, gdy go zapytano, i po chwili.
const powolny = () => { const R = new Map(); let n = 0, z = 0; const iso = () => new Date(1e12 + ++z * 1000).toISOString(), czekaj = () => new Promise((r) => setTimeout(r, 4)); return { R, ile: 0,
  czytaj: async (a) => { const od = /odlozone=tak/.test(a), L = JSON.parse(JSON.stringify([...R.values()].filter((r) => !!r.odl === od))); await czekaj(); return { status: 200, odp: { rzeczy: L } }; },
  pisz: async (c) => { await czekaj(); const id = c.rzecz || 'rz' + ++n, r = R.get(id); if (c.co === 'poloz') R.set(id, { id, utworzono: r ? r.utworzono : iso(), zmieniono: iso(), cechy: JSON.parse(JSON.stringify(c.cechy)), odl: !!(r && r.odl) }); else { r.odl = c.co === 'odloz'; r.zmieniono = iso(); } return { status: 200, odp: { ok: true, rzecz: id } }; } }; };
const mig = (x) => ({ miejsca: { r01: { x, y: 0, szer: 100, wys: 50, zrodlo: 'reka' } }, grupy: [], regula: { v: 1 }, t: 0 }), lx = (U) => U.lista.map((u) => [u.id, u.migawka.miejsca.r01.x]), wd = (D) => [...D.R.values()].filter((r) => !r.odl).map((r) => [r.cechy.uklad.klucz, r.cechy.uklad.miejsca.r01.x, r.cechy.uklad.punkt ? r.cechy.uklad.punkt.uklad.miejsca.r01.x : null]);
test('PU10e. „Cofnij” po usunięciu zapisuje w domu ten stan, w którym układ znikał, na dawnym miejscu listy', async () => {
  const D = powolny(), U = utworzUklady({ start: 'S', czytaj: D.czytaj, pisz: D.pisz, wlasciciel: true }); for (const id of ['a', 'b']) await U.zapisz({ id, nazwa: id, migawka: mig(1), punkt: mig(1) });
  await U.usun('a'); await U.oddaj({ ...U.dawny('a'), migawka: mig(2) }); assert.deepEqual(lx(U), [['a', 2], ['b', 1]]); assert.deepEqual(wd(D), [['a', 2, 1], ['b', 1, 1]]);
});
test('PU10f. co zmieniło się albo znikło stąd, gdy dom odpowiadał, wygrywa ze spóźnioną listą', async () => {
  const D = powolny(), U = utworzUklady({ start: 'S', czytaj: D.czytaj, pisz: D.pisz, wlasciciel: true }); for (const id of ['a', 'b']) await U.zapisz({ id, nazwa: id, migawka: mig(1), punkt: mig(1) });
  const w = U.wczytaj(); await Promise.resolve(); await Promise.resolve(); const z = U.zapisz({ id: 'a', nazwa: 'a', migawka: mig(9) }), k = U.usun('b'); await w; assert.deepEqual(lx(U), [['a', 9]]); await z; await k; await U.wczytaj(); assert.deepEqual(lx(U), [['a', 9]]); assert.deepEqual(wd(D), [['a', 9, 1]]);
});
test('PU10g. zapis, zanim przyszła lista, nie zakłada układu drugi raz i nie gubi punktu, do którego się wraca', async () => {
  const D = powolny(), U = utworzUklady({ start: 'S', czytaj: D.czytaj, pisz: D.pisz, wlasciciel: true }); await U.zapisz({ id: 'a', nazwa: 'a', migawka: mig(1), punkt: mig(1) });
  const V = utworzUklady({ start: 'S', czytaj: D.czytaj, pisz: D.pisz, wlasciciel: true }); await V.zapisz({ id: 'a', nazwa: 'a', migawka: mig(3), punkt: mig(3) }); assert.deepEqual(wd(D), [['a', 3, 1]]);
});
test('PU10h. usunięty, zanim dom odpowiedział na założenie, nie wraca; podwójny z 24 XII znika cały; po Ctrl+Z i zmianie jest jeden', async () => {
  const D = powolny(), U = utworzUklady({ start: 'S', czytaj: D.czytaj, pisz: D.pisz, wlasciciel: true }); await U.wczytaj(); const z = U.zapisz({ id: 'n', nazwa: 'n', migawka: mig(1), punkt: mig(1) }); await new Promise((r) => setTimeout(r, 1)); const k = U.usun('n'); await z; await k; assert.deepEqual(wd(D), []);
  for (const x of [1, 2]) await D.pisz({ co: 'poloz', cechy: cechyUkladu({ id: 'p', nazwa: 'p', migawka: mig(x) }, 'S') }); await U.wczytaj(); assert.deepEqual(lx(U), [['p', 2]]); await U.usun('p'); assert.deepEqual(wd(D), []);
  await U.zapisz({ id: 'p', nazwa: 'p', migawka: mig(5) }); assert.deepEqual(wd(D), [['p', 5, null]]); assert.deepEqual((await U.usuniete()).map((u) => u.id), ['n']);
});
test('PU10b. dwa szybkie zapisy tego samego układu to jedna rzecz w domu, a na liście stoi od razu', async () => {
  const D = dom(), U = utworzUklady({ start: 'start', czytaj: D.czytaj, pisz: (c) => D.pisz(c), wlasciciel: true }), m = zrob('siatka', OKNA[0]), p1 = U.zapisz({ id: 'a', nazwa: 'Jeden', migawka: m }), p2 = U.zapisz({ id: 'a', nazwa: 'Dwa', migawka: m });
  assert.deepEqual(U.lista.map((x) => x.nazwa), ['Dwa']); await Promise.all([p1, p2]); assert.equal([...D.R.values()].filter((r) => r.cechy.uklad.z).length, 1); assert.equal((await U.wczytaj())[0].nazwa, 'Dwa');
  const p3 = U.zapisz({ id: 'c', nazwa: 'Szybki', migawka: m }); await U.usun('c'); await p3; assert.deepEqual((await U.wczytaj()).map((x) => x.id), ['a'], 'usunięty, zanim doszedł, nie wraca');
});
test('PU11. gość trzyma swoje w tej przeglądarce i niczego nie wysyła; odmowa domu jest błędem, a układ zostaje na liście', async () => {
  const pam = new Map(), lokalny = { czytaj: (k) => pam.get(k) ?? null, pisz: (k, v) => pam.set(k, v) }, G = utworzUklady({ start: 'start', czytaj: async () => { throw new Error('nie wolno'); }, lokalny }), m = zrob('swieze', OKNA[0]);
  await G.zapisz({ id: 'a', nazwa: 'Mój', migawka: m }); assert.ok(pam.has(KLUCZ_GOSCIA)); assert.equal((await utworzUklady({ start: 'start', lokalny }).wczytaj())[0].nazwa, 'Mój'); await G.usun('a'); assert.deepEqual(await G.wczytaj(), []);
  const D = dom({ odmowa: true }), Z = utworzUklady({ start: 'start', czytaj: D.czytaj, pisz: (c) => D.pisz(c), wlasciciel: true }); await assert.rejects(Z.zapisz({ id: 'z', nazwa: 'x', migawka: m }), /nie wolno Ci/); assert.equal(Z.lista[0].blad, 'nie wolno Ci'); assert.equal((await Z.wczytaj()).length, 1, 'to, co nie doszło, nie znika z listy');
  await assert.rejects(utworzUklady({ start: 'start', czytaj: async () => ({ status: 500 }), pisz: async () => ({}), wlasciciel: true }).wczytaj());
});
test('PU12. jedna rzecz i pusta lista nie psują wzorów', () => {
  for (const [k] of WZORY) for (const n of [0, 1, 2, 3]) { const rz = rzeczy.slice(0, n), m = wzor(k, { rzeczy: rz, rodziny, okno: OKNA[0], widac: new Map() }); assert.equal(pokaz(m, OKNA[0], rz).uklad.prostokaty.size, n, `${k} ${n}`); }
  assert.deepEqual(siatka(['a'], 100, 100), { r: 'a' }); assert.deepEqual(rzedy(['a'], 100, 100), { r: 'a' });
});
test('„Ikony”: kolumny od lewej, nikt na nikim, rodzina przy rodzinie, a co najmniej połowa pulpitu wolna także na laptopie; to, co sam położył, zostaje', () => {
  const F = ['a', 'a', 'a', 'a', 'a', 'a', 'a', 'b', 'b', 'b', 'b', 'c', 'c', 'c', 'd', 'd', 'd', 'e', 'e', '', '', '', '', '', 'f', 'f', 'g', 'g', 'h'], rz = [...F.map((f, i) => ({ id: 'p' + i, nazwa: 'P' + i, rodzina: f, zycie: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(), miary: { a90: i } })), { id: 'd:karta', nazwa: 'moja', rodzina: '', dodane: { r: 'notatka', tekst: 'x' }, miary: {} }];
  for (const okno of [{ w: 1414, h: 864 }, { w: 1000, h: 660 }, { w: 1238, h: 700 }]) {
    const u = wzor('ikony', { rzeczy: rz, okno, regula: { v: 1, dodane: { 'd:karta': { r: 'notatka', tekst: 'x' } }, rodziny: { p3: 'b' } } }), M = Object.entries(u.miejsca); assert.equal(u.t, 0); assert.equal(M.length, 29); assert.ok(!u.miejsca['d:karta'] && u.regula.dodane['d:karta'] && u.regula.rodziny.p3 === 'b'); assert.deepEqual(u.regula.tlo, { r: 'okno' });
    for (const [i, a] of M) { assert.ok(a.x - a.szer / 2 >= 0 && a.y + a.wys / 2 <= okno.h, `${i} w oknie ${okno.w}×${okno.h}`); for (const [j, b] of M) if (i < j) assert.ok(Math.abs(a.x - b.x) >= a.szer || Math.abs(a.y - b.y) >= a.wys, `${i} na ${j}`); }
    assert.ok(Math.max(...M.map(([, a]) => a.x + a.szer / 2)) <= okno.w * 0.52, 'połowa wolna: ' + okno.w); const kol = M.map(([i]) => F[+i.slice(1)]), zmian = kol.filter((f, i) => i && f !== kol[i - 1]).length; assert.equal(zmian, new Set(F).size - 1, 'rodzina stoi razem');
  }
  assert.deepEqual(wzor('ikony', { rzeczy: rz, okno: { w: 900, h: 600 }, regula: { v: 1, tlo: { r: 'barwa', b: 1 } } }).regula.tlo, { r: 'barwa', b: 1 }, 'jego tło zostaje');
});
