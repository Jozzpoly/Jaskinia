// Pulpit pod oknami zakładki (twarz/jaskinia/10-model.js: L.podloga; 25 XII 2026, Opus czatu). Ręka: proby/reka/pulpit-zakladka.cjs.
// Pilnuje tego, czego ręka nie zobaczy od razu: stare układy zostają co do znaku, śmieci nie zabierają okien, siatka puszcza okna co do piksela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), J = (x) => JSON.parse(JSON.stringify(x));
const M = new Function('clamp', 'clone', 'R', czytaj('10-model.js') + '\nreturn { validLayout, closeWin, floatOut, puscSiatke, zlozWSiatke, wolneMiejsceOkna, czystaPodloga, nowaPodloga, layoutRects, leafIds, przyLinii, PODLOGA_ZNAKOW };')((x, a, b) => Math.min(b, Math.max(a, x)), (x) => structuredClone(x), {});
const lisc = (id) => ({ t: 'w', id }), row = (r, a, b) => ({ t: 's', d: 'row', r, a, b }), col = (r, a, b) => ({ t: 's', d: 'col', r, a, b }), okno = (type = 'mapa', st = {}) => ({ type, z: 1, pin: null, st }), ZNANE = { mapa: 1, puls: 1, karta: 1, kataster: 1, wybor: 1 };
const przeglad = () => ({ tree: row(0.6, col(0.74, lisc('a'), lisc('b')), col(0.5, lisc('c'), lisc('d'))), wins: { a: okno(), b: okno('puls'), c: okno('kataster'), d: okno('karta') }, floats: [], closed: [], max: null, focus: 'a', stats: {} }), W = 1918, H = 808;

test('PZ1. układ sprzed pulpitu przechodzi bez jednej zmiany i nie dostaje pulpitu', () => {
  const L = przeglad(); assert.ok(M.validLayout(L, ZNANE)); const po = J(L); assert.ok(!('podloga' in po)); const drugi = J(po); assert.ok(M.validLayout(drugi, ZNANE)); assert.deepEqual(J(drugi), po);
  assert.equal(M.validLayout({ wins: {}, floats: [] }, ZNANE), false, 'układ bez drzewa i bez słowa o pulpicie jest zepsuty, jak dotąd');
});

test('PZ2. zamknięcie i puszczenie ostatniego okna odsłania pulpit, a zepsuty pulpit nie zabiera okien', () => {
  const L = { tree: lisc('a'), wins: { a: okno() }, floats: [], closed: [], max: null, focus: 'a', stats: {} }, L2 = J(L); assert.ok(M.closeWin(L, 'a')); assert.equal(L.tree, null); assert.equal(L.podloga.sama, 1); assert.ok(M.validLayout(L, ZNANE));
  assert.ok(M.floatOut(L2, 'a', { x: 0.1, y: 0.1, w: 0.5, h: 0.5 })); assert.equal(L2.tree, null); assert.ok(L2.podloga && L2.floats.length === 1);
  for (const zla of [7, 'x', [], { d: 5 }, { d: { uklad: 3, regula: null } }, { d: { uklad: { miejsca: { __proto__: null, a: { x: 'x' }, b: { x: 5, y: 1e9 } } }, regula: { dodane: { q: 7 }, tylko: [] } } }]) { const q = J(L2); q.podloga = zla; const przeszedl = M.validLayout(q, ZNANE); if (przeszedl) assert.ok(q.podloga && q.floats.length === 1, JSON.stringify(zla)); else assert.ok(!zla || typeof zla !== 'object' || Array.isArray(zla), JSON.stringify(zla)); }
  const zSiatka = przeglad(); zSiatka.podloga = 'śmieć'; assert.ok(M.validLayout(zSiatka, ZNANE)); assert.ok(!zSiatka.podloga, 'przy siatce zepsuty pulpit po prostu odpada');
});

test('PZ3. wskazanie na pulpit w domu zostaje całe; dwie strony, które rozminęły się o siatkę i pulpit, dają pusty pulpit z oknami, nie zgubioną zakładkę', () => {
  const w = '0123456789abcdefghjkmnpqrs'; for (const p of [{ v: 1, w, h: 'k-1', a: 4 }, { v: 1, h: 'k-1', czeka: 1 }, { v: 1, w, h: 'k-1', a: 4, czeka: 1 }]) { const L = { tree: null, wins: {}, floats: [], podloga: J(p) }; assert.ok(M.validLayout(L, ZNANE)); assert.deepEqual(J(L.podloga), p); }
  const L = { tree: null, wins: { a: okno() }, floats: [{ id: 'a', x: 0.1, y: 0.1, w: 0.4, h: 0.4, anchor: null }] }; assert.ok(M.validLayout(L, ZNANE)); assert.ok(L.podloga && L.wins.a && L.floats.length === 1);
  const S = { tree: null, wins: {}, floats: [], podloga: { v: 1, start: 1, st: { t: 0.4, zle: 9, krok: 12 } } }; assert.ok(M.validLayout(S, ZNANE)); assert.deepEqual(J(S.podloga), { v: 1, start: 1, st: { t: 0.4, krok: 12 } });
});

test('PZ4. granice: dwa tysiące rzeczy, wielkość i śmieszne liczby', () => {
  const miejsca = {}, dodane = {}; for (let i = 0; i < 900; i++) { miejsca['d:' + i] = { x: i, y: i * 1e7, w: 1e9 }; dodane['d:' + i] = { r: 'notatka', tekst: 'x'.repeat(400) }; }
  const p = M.czystaPodloga({ v: 1, d: { uklad: { miejsca, grupy: 'x', t: 5 }, regula: { dodane } } }); assert.ok(Object.keys(p.d.uklad.miejsca).length <= 2000); assert.ok(JSON.stringify(p.d).length <= M.PODLOGA_ZNAKOW * 2); assert.equal(p.d.uklad.t, 1); assert.deepEqual(p.d.uklad.grupy, []); for (const m of Object.values(p.d.uklad.miejsca)) assert.ok(Math.abs(m.y) <= 2e4 && m.w <= 6000);
});

test('PZ5. siatka puszcza okna co do piksela, także nad paskiem pulpitu, i składa je z powrotem w tych samych sąsiadach', () => {
  for (const [siatka, pole] of [[H, H], [H - 30, H]]) { const L = przeglad(), R = M.layoutRects(L.tree, W, siatka).wins; assert.ok(M.puscSiatke(L, W, siatka, pole)); assert.equal(L.tree, null); for (const f of L.floats) { const px = [f.x * W, f.y * pole, f.w * W, f.h * pole].map(Math.round), r = R[f.id]; assert.deepEqual(px, [r.x, r.y, r.w, r.h].map(Math.round)); assert.equal(M.przyLinii(f), false, 'nie przeskakuje na połówkę'); } assert.ok(M.validLayout(L, ZNANE)); }
  const L = przeglad(), a = M.layoutRects(L.tree, W, H).wins; M.puscSiatke(L, W, H); assert.ok(M.zlozWSiatke(L, W, H)); const b = M.layoutRects(L.tree, W, H).wins; for (const id in a) for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(a[id][k] - b[id][k]) <= 4, id + k); assert.ok(!L.podloga && !L.floats.length);
});

test('PZ6. okna otwierane po kolei stają obok siebie, omijają ikony i mieszczą się w polu; gdy miejsca nie ma, żadne nie leży dokładnie na innym', () => {
  const nach = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [w, h] of [[1918, 778], [2560, 1300]]) { const pole = { w, h }, stoja = []; for (const c of [{ w: w * 0.54, h: h * 0.88, prop: 0.66 }, { w: w * 0.54, h: h * 0.88, prop: 0.66 }, { w: 400, h: h * 0.62 }, { w: 450, h: Math.min(h * 0.86, 720) }]) { const r = M.wolneMiejsceOkna(c, pole, stoja); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h && r.w >= 300 && r.h >= 220, JSON.stringify(r)); assert.ok(!stoja.some((s) => nach(s, r)), JSON.stringify([w, r, stoja])); stoja.push(r); } }
  const ikony = [{ x: 20, y: 20, w: 120, h: 100 }, { x: 20, y: 140, w: 120, h: 100 }], r = M.wolneMiejsceOkna({ w: 700, h: 600 }, { w: 1600, h: 800 }, [], ikony); assert.ok(!ikony.some((i) => nach(i, r)), JSON.stringify(r));
  const l = []; for (let i = 0; i < 14; i++) { const q = M.wolneMiejsceOkna({ w: 800, h: 600 }, { w: 1366, h: 700 }, l); assert.ok(!l.some((s) => s.x === q.x && s.y === q.y), 'nie dokładnie na innym: ' + i); l.push(q); }
});

test('PZ7. dwa urządzenia dołożyły po stosie karteczek: scalony pulpit ma wszystkie; gdy razem to za dużo, ten zostaje cały, a tamten czeka cały wśród zapisanych', async () => {
  const { scalPodloge } = await import('../twarz/pulpity-w-domu.mjs'), clone = (x) => structuredClone(x), PAM = new Map();
  const S = new Function('localStorage', 'R', 'FRESH', 'clone', 'clamp', 't', czytaj('10-model.js') + '\n' + czytaj('15-store.js') + '\nreturn { freshStore, partsOf, mergeStores, czystaPodloga, nowaPodloga, ZN: PODLOGA_ZNAKOW, modul: (f) => { scalPodloge = f; } };')({ getItem: (k) => PAM.get(k) ?? null, setItem: (k, v) => void PAM.set(k, v), removeItem: (k) => void PAM.delete(k) }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone, (x, a, b) => Math.min(b, Math.max(a, x)), (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]));
  const swiezy = S.freshStore(), stan = (d) => { const s = clone(swiezy); s.spaces.push({ id: 'pul', name: 'Pulpit', preset: null, L: { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: { ...S.nowaPodloga(), d } } }); return s; };
  const dok = (...stosy) => { const d = S.nowaPodloga().d; d.regula.dodane = {}; for (const [kto, ile, zn] of stosy) for (let i = 0; i < ile; i++) { const id = `d:${kto}${i}`; d.regula.dodane[id] = { r: 'notatka', tekst: kto + 'x'.repeat(zn) }; d.uklad.miejsca[id] = { x: i * 10, y: i * 5 }; } return d; };
  const ile = (st) => Object.keys(st.spaces.find((x) => x.id === 'pul').L.podloga.d.regula.dodane || {}).length, przejdz = (st) => { const p = st.spaces.find((x) => x.id === 'pul').L; p.podloga = S.czystaPodloga(p.podloga); return st; };
  S.modul(scalPodloge); const wsp = ['w', 30, 100];
  // to samo, co zmierzył pomocnik Fable (25 XII): po 22 karteczki po 1000 znaków z obu stron, ma być 74, zostawało 65
  let m = S.mergeStores(S.partsOf(stan(dok(wsp))), stan(dok(wsp, ['a', 22, 1000])), stan(dok(wsp, ['b', 22, 1000]))); assert.equal(ile(przejdz(m.st)), 74); assert.equal(m.lost.length, 0);
  const A = stan(dok(wsp, ['a', 55, 1200])), B = stan(dok(wsp, ['b', 55, 1200])); assert.ok(JSON.stringify(A.spaces.at(-1).L.podloga.d).length > S.ZN);
  m = S.mergeStores(S.partsOf(stan(dok(wsp))), clone(A), clone(B)); const zost = przejdz(clone(m.st)); assert.equal(ile(zost), 85, 'ten pulpit stoi cały'); assert.ok(Object.keys(zost.spaces.find((x) => x.id === 'pul').L.podloga.d.regula.dodane).some((k) => k.startsWith('d:a')));
  const zap = m.st.saved.find((x) => /z drugiego urządzenia/.test(x.name)); assert.ok(zap, 'tamten leży wśród zapisanych'); assert.equal(Object.keys(zap.data.L.podloga.d.regula.dodane).filter((k) => k.startsWith('d:b')).length, 55); assert.ok(m.lost.length > 0, 'i jest o tym słowo');
});

test('PZ8. karta sprzed pulpitów przepisała do wspólnej pamięci same wskazania: treść, zapisany układ, kosz i miejsce oka zostają, także gdy ta karta nic od tamtej pory nie zmieniła', async () => {
  const { scalPodloge } = await import('../twarz/pulpity-w-domu.mjs'), clone = (x) => structuredClone(x), PAM = new Map();
  const S = new Function('localStorage', 'R', 'FRESH', 'clone', 'clamp', 't', czytaj('10-model.js') + '\n' + czytaj('15-store.js') + '\nreturn { freshStore, partsOf, mergeStores, nowaPodloga, golePulpity, modul: (f) => { scalPodloge = f; } };')({ getItem: (k) => PAM.get(k) ?? null, setItem: (k, v) => void PAM.set(k, v), removeItem: (k) => void PAM.delete(k) }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone, (x, a, b) => Math.min(b, Math.max(a, x)), (s) => s);
  const d = S.nowaPodloga().d; d.regula.dodane = { 'd:a': { r: 'notatka', tekst: 'przybić do wyspy' } }; d.uklad.miejsca['d:a'] = { x: 640, y: 306 };
  const L = (podloga) => ({ tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga }), tresc = { v: 1, d }, wsk = { v: 1, w: 'x'.repeat(26), h: 'k-1', a: 4 };
  const zbuduj = (st0, p) => { const s = clone(st0); s.spaces.push({ id: 'pul', name: 'Buduję statek', preset: null, L: L(clone(p)) }); s.saved = [{ id: 'z1', kind: 'space', name: 'Buduję statek', at: 5, space: 'pul', data: { name: 'Buduję statek', preset: null, purpose: '', L: L(clone(p)), notes: {}, views: {} } }]; s.trash = [{ id: 'k1', kind: 'space', name: 'dawny', at: 4, data: { id: 'pul0', name: 'dawny', preset: null, L: L(clone(p)) } }]; return s; };
  const f = S.freshStore(), nasz = zbuduj(f, tresc), ich = zbuduj(f, wsk); nasz.views = { 'p:pul': { kam: { x: 1, y: 2, k: 1 } }, 'p:pul:t': { kam: { x: 3, y: 4, k: 1 } } }; ich.spaces.at(-1).L.wins.z = { type: 'zegar', z: 1, pin: null, st: {} }; ich.spaces.at(-1).L.floats.push({ id: 'z', x: 0.1, y: 0.1, w: 0.3, h: 0.3 }); assert.ok(S.golePulpity(ich.spaces) && !S.golePulpity(nasz.spaces));
  for (const modul of [scalPodloge, null]) { S.modul(modul); for (const b of [nasz, ich, null]) { // wspólny przodek: jak zapisała ta karta, jak zapisała tamta, żaden
    const m = S.mergeStores(b && S.partsOf(clone(b)), clone(nasz), clone(ich)), sp = m.st.spaces.find((x) => x.id === 'pul'); assert.deepEqual(J(sp.L.podloga), tresc); assert.ok(!S.golePulpity(m.st.spaces) && !S.golePulpity(m.st.saved) && !S.golePulpity(m.st.trash)); assert.deepEqual(Object.keys(m.st.views).sort(), ['p:pul', 'p:pul:t']); if (b === nasz) assert.ok(sp.L.wins.z, 'okno ze starej karty weszło');
    const z = S.mergeStores(b && S.partsOf(clone(b)), clone(ich), clone(nasz)); assert.ok(!S.golePulpity(z.st.spaces) && !S.golePulpity(z.st.saved) && !S.golePulpity(z.st.trash), 'karta, która wstała na samych wskazaniach, bierze treść od drugiej'); } }
});
