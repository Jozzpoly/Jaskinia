// Ta sama wyspa w każdej grze (24 XII 2026, twarz/wyspa.mjs): czytanie mapy, start, wysokości i fizyka gruntu bez przeglądarki; obraz na małym, prawdziwym three.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { BIBLIOTEKI, mapaBibliotek } from './biblioteki.mjs';

const P = (s) => new URL('../public' + s, import.meta.url).href;
registerHooks({ resolve: (n, k, dalej) => (BIBLIOTEKI[n] ? { url: P(BIBLIOTEKI[n]), shortCircuit: true } : dalej(n, k)) }); // ta sama mapa nazw, którą dostaje strona narzędzia
const plotno = new Proxy({}, { get: () => () => {}, set: () => true }); // płótno, które przyjmuje wszystko i nic nie rysuje
 globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => plotno }) };
const { wyspa, WYSEPKA, czytajMape, wysokoscMapy, naCzymStoi, gdzieStart, naMape, zdejmijKlocek, polozKlocek, BOK, PIETRO, WODA } = await import(P('/jaskinia/wyspa.mjs')), THREE = await import(P('/klocki/three-0.180.0.mjs'));

// mała wymyślona mapa: 12 na 12, trawa na dwóch klockach ziemi; przez środek rzeka (jeden klocek piasku pod wodą), nad nią most w poziomie drogi
const N = 12, mapka = (d = () => null) => { const k = {}; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) k[x + ',' + y] = d(x, y) ?? (x === 6 ? 'pw' : 'zzt'); return { format: 'mapa-klockow/2', rozmiar: N, kolumny: k }; };
const zMostem = mapka((x, y) => (x === 6 && y === 5 ? 'pwd' : null)), wys = (m, u, v) => wysokoscMapy(m, ...naMape(m, u, v));

test('WY1. kolumny liter stają się wysokością, tym, co na wierzchu, i rzeczami', () => {
  const m = czytajMape(mapka((x, y) => (x === 2 && y === 2 ? 'zztl' : x === 3 && y === 3 ? 'zztcc' : x === 4 && y === 4 ? 'zzto' : null))), i = (x, y) => y * N + x;
  assert.deepEqual([m.n, m.gr[i(0, 0)], m.na[i(0, 0)], m.gr[i(6, 0)], m.na[i(6, 0)]], [N, 3, 't', 1, 'p'], 'woda nie jest gruntem');
  assert.deepEqual([...m.rz.values()].map((r) => [r.x, r.y, r.c, r.h, r.wolno]), [[2, 2, 'l', 3, true], [4, 4, 'o', 3, true]]); assert.deepEqual(m.mury.map((q) => q.slice(0, 4)), [[3, 3, 3, 'c'], [3, 3, 4, 'c']]);
  assert.ok(Math.abs(wys(m, 1, 1) - (3 - 2.2) * PIETRO) < 1e-6 && wys(m, 6, 1) < WODA, 'ląd nad wodą, dno rzeki pod nią'); assert.ok(wysokoscMapy(m, 500, 0) < -5, 'za wyspą jest dno'); assert.equal(naCzymStoi(m, ...naMape(m, 1, 1)), 't');
});
test('WY2. most w poziomie drogi jest drogą, a molo, które kończy się w morzu, zostaje pomostem', () => {
  const m = czytajMape(zMostem); assert.deepEqual([m.na[5 * N + 6], m.gr[5 * N + 6], m.mury.length], ['d', 3, 0]); assert.ok(Math.abs(wys(m, 6, 5) - wys(m, 5, 5)) < 0.01, 'bez uskoku');
  const molo = czytajMape(mapka((x, y) => (x >= 6 ? (y === 5 && x < 9 ? 'pwd' : 'pw') : null))); assert.equal(molo.mury.filter((q) => q[3] === 'd').length, 3); assert.equal(molo.gr[5 * N + 6], 1);
});
test('WY3. start: ten z mapy, a gdy mapa milczy, równe i suche miejsce', () => {
  const m = czytajMape({ ...zMostem, start: [2.5, 3.5, 1] }), [x, z] = naMape(m, 2, 3); assert.deepEqual(gdzieStart(m), { x, z, kat: 1 });
  const s = gdzieStart(czytajMape(zMostem)); assert.ok(wysokoscMapy(m, s.x, s.z) > WODA + 0.5, 'nie w rzece'); assert.deepEqual(gdzieStart(czytajMape({ kolumny: {} })), { x: 0, z: 0, kat: 0 });
  for (const zla of [{}, { rozmiar: 'x' }, { rozmiar: 1e9, kolumny: 7 }, { kolumny: { '0,0': 'q'.repeat(400), a: null } }, { start: [NaN, 1, 2] }]) assert.ok(czytajMape(zla).n <= 64);
});
test('WY4. w scenie: ziemia, woda i rzeczy; ta sama mapa nic nie przestawia, a klocek obok nie rusza drzewa', () => {
  const scena = new THREE.Scene(), W = wyspa({ scena }), z = (d) => mapka((x, y) => (x === 2 && y === 2 ? 'zztl' : d(x, y))); let zmian = 0; W.naZmiane(() => zmian++);
  assert.equal(W.zmien(z(() => null)), true); assert.equal(W.zmien(z(() => null)), false); const drzewo = W.rzeczy[0].o; assert.equal(W.rzeczy.length, 1);
  assert.equal(W.zmien(z((x, y) => (x === 9 && y === 9 ? 'zztt' : null))), true); assert.equal(W.rzeczy[0].o, drzewo); assert.equal(zmian, 2);
  const [x, y] = W.naMape(9, 9); assert.ok(Math.abs(W.teren(x, y) - (4 - 2.2) * PIETRO) < 0.2); const k = new THREE.PerspectiveCamera(); k.position.set(5, 40, 5); W.ustawPore(22); W.klatka(1, { kamera: k }); assert.ok(scena.fog.far > 330); W.zwolnij(); assert.equal(scena.children.length, 0);
});
test('WY5. z fizyką: kula leży na tym, co widać, a drzewo śpi, dopóki nic go nie ruszy', async () => {
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(), d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: -10, z: 0 }; const swiat = b.b3CreateWorld(d), W = wyspa({ scena: new THREE.Scene(), b, swiat }); W.zmien(mapka((x, y) => (x === 2 && y === 2 ? 'zztl' : null)));
  const [x, z] = W.naMape(9, 3), c = b.b3DefaultBodyDef(); c.type = b.b3BodyType.b3_dynamicBody; c.position = { x, y: 8, z }; const kula = b.b3CreateBody(swiat, c); b.b3CreateSphereShape(kula, b.b3DefaultShapeDef(), { center: { x: 0, y: 0, z: 0 }, radius: 0.5 });
  for (let i = 0; i < 300; i++) b.b3World_Step(swiat, 1 / 60, 4); const q = b.b3Body_GetPosition(kula); assert.ok(Math.abs(q.y - 0.5 - W.teren(q.x, q.z)) < 0.08, `kula ${q.y}, ziemia ${W.teren(q.x, q.z)}`); assert.equal(b.b3Body_IsAwake(W.rzeczy[0].c), false); W.zwolnij();
});
test('WY8. drzewo uderzone kulą pada i kładzie się na obrazie, a sąsiad stoi; klocek dostawiony obok niczego nie budzi na dobre', async () => {
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(), d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: -10, z: 0 }; const swiat = b.b3CreateWorld(d), scena = new THREE.Scene(), W = wyspa({ scena, b, swiat }), las = (e) => mapka((x, y) => (y === 3 && (x === 2 || x === 9) ? 'zztl' : e(x, y))), krok = (ile) => { for (let i = 0; i < ile; i++) { b.b3World_Step(swiat, 1 / 60, 4); W.klatka(1 / 60, {}); } };
  W.zmien(las(() => null)); const [jedno, drugie] = W.rzeczy, pion = (r) => new THREE.Vector3(0, 1, 0).applyQuaternion(r.o.quaternion).y; krok(20); W.zmien(las((x, y) => (x === 9 && y === 4 ? 'zztt' : null))); krok(40); assert.ok(!jedno.ruszone && !drugie.ruszone && pion(drugie) > 0.999, 'nowa ziemia pod lasem to jeszcze nie wiatr'); assert.ok(Math.abs(drugie.o.position.y - W.teren(drugie.o.position.x, drugie.o.position.z)) < 0.1, 'drzewo stoi na ziemi także po zmianie');
  const { x, z } = jedno.stal, c = b.b3DefaultBodyDef(); c.type = b.b3BodyType.b3_dynamicBody; c.position = { x: x - 4, y: jedno.stal.y + 1.6, z }; c.linearVelocity = { x: 26, y: 1, z: 0 }; const kula = b.b3CreateBody(swiat, c), k = b.b3DefaultShapeDef(); k.density = 120; b.b3CreateSphereShape(kula, k, { center: { x: 0, y: 0, z: 0 }, radius: 0.6 });
  krok(240); assert.ok(jedno.ruszone && pion(jedno) < 0.5, 'leży: ' + pion(jedno).toFixed(2)); assert.ok(pion(drugie) > 0.999 && !drugie.ruszone); W.zwolnij(); assert.equal(scena.children.length, 0);
});
test('WY9. największa mapa edytora (64 na 64) wchodzi w chwilę i ma ziemię po brzegi', () => {
  const k = {}; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) k[x + ',' + y] = Math.hypot(x - 31.5, y - 31.5) > 30 ? 'pw' : 'zzt' + ((x * 7 + y * 11) % 17 === 0 ? 'l' : ''); const t0 = Date.now(), W = wyspa({ scena: new THREE.Scene() }); W.zmien({ rozmiar: 64, kolumny: k }); assert.ok(Date.now() - t0 < 4000, 'ms: ' + (Date.now() - t0));
  const [x, z] = W.naMape(31, 60); assert.ok(W.teren(x, z) > WODA + 0.5); assert.ok(W.teren(180, 0) < -5); assert.ok(W.rzeczy.length > 100); W.zwolnij();
});
test('WY7. mapa z pracy: wybrana, a gdy jej nie ma albo się nie otwiera, pierwsza, którą zna dom; dom bez map daje wysepkę; inna mapa to nowy start', async () => {
  const dawne = globalThis.jk, ma = (stan) => { const s = new Set(); return { stan, kiedy: {}, teraz: () => 0, na: (f) => s.add(f), nowy(x) { this.stan = x; for (const f of s) f(x); }, zamknij() { this.zamkniete = true; } }; }, A = '0'.repeat(25) + 'a', B = '0'.repeat(25) + 'b', C = '0'.repeat(25) + 'c';
  const domy = (mapy, spis) => ({ praca: async ({ scena }) => { if (!mapy[scena]) throw new Error('nie ma'); return mapy[scena]; }, pytaj: async (co) => (co === 'read' ? { rzeczy: spis.map((id) => ({ id, cechy: { format: 'mapa-klockow/2', nazwa: id } })) } : { wybrane: B }) });
  try {
    const mapy = { [A]: ma({ ...mapka(), start: [2.5, 2.5, 0] }), [B]: ma({ ...mapka(), start: [9.5, 9.5, 0] }) }, p = ma({ swiat: { mapa: C } }); p.zmien = (n, f) => { const s = structuredClone(p.stan); f(s); p.nowy(s); }; globalThis.jk = domy(mapy, [A, B]);
    const W = await wyspa({ scena: new THREE.Scene() }).zPracy(p); assert.equal(W.praca, mapy[A], 'wybranej nie ma, więc pierwsza znana'); const s0 = W.start, inne = []; W.naZmiane((x) => inne.push(x));
    assert.equal(await W.wybierz(1, 1), B); await new Promise((r) => setTimeout(r, 5)); assert.equal(p.stan.swiat.mapa, B); assert.equal(W.praca, mapy[B]); assert.ok(mapy[A].zamkniete); assert.deepEqual(inne, [true]); assert.notDeepEqual(W.start, s0, 'ta sama wielkość, a mapa inna');
    mapy[B].nowy(mapka((x, y) => (x === 3 && y === 3 ? 'zztl' : null))); assert.deepEqual(inne, [true, false]); assert.equal(W.rzeczy.length, 1);
    globalThis.jk = domy({}, []); const pusty = await wyspa({ scena: new THREE.Scene() }).zPracy(ma({})); assert.equal(pusty.mapa.n, WYSEPKA.rozmiar); assert.ok(pusty.teren(pusty.start.x, pusty.start.z) > WODA + 1 && pusty.rzeczy.length > 3);
  } finally { globalThis.jk = dawne; }
});
test('WY10. gra bez mapy stoi na piachu próbnym; mapa wybrana w pracy i zdjęta z niej wchodzi i schodzi w biegu', async () => {
  const dawne = globalThis.jk, A = '0'.repeat(25) + 'a', B = '0'.repeat(25) + 'b', ma = (stan) => { const s = new Set(); return { stan, kiedy: {}, tuByl: [], teraz: () => 0, na: (f) => s.add(f), nowy(x) { this.stan = x; for (const f of s) f(x); }, zamknij() { this.zamkniete = true; }, tu(x) { this.tuByl.push(x); }, naObecnych() {} }; }, chwila = () => new Promise((r) => setTimeout(r, 5));
  try {
    const mapy = { [A]: ma(mapka()) }, p = ma({ swiat: {} }), pytane = [], bledy = []; let wybor = 'piach'; p.zmien = (n, f) => { const s = structuredClone(p.stan); f(s); p.nowy(s); };
    globalThis.jk = { praca: async ({ scena }) => { if (!mapy[scena]) throw new Error('nie ma ' + scena); return mapy[scena]; }, pytaj: async (co, d) => { pytane.push([co, d]); return co === 'menu' ? { wybrane: wybor } : co === 'read' ? { rzeczy: d.rodzaj === 'gosc/1' ? [{ id: 'g1', cechy: { nazwa: 'Edytor', czyta: ['mapa-klockow/2'] } }, { id: 'g2', cechy: { nazwa: 'Gra wyspy', czyta: ['mapa-klockow/2'] } }] : [{ id: A, cechy: { format: 'mapa-klockow/2', nazwa: 'Próbna', gosc: 'g1' } }] } : null; } };
    const zmiany = [], W = wyspa({ scena: new THREE.Scene(), blad: (x, co) => bledy.push(co) }); assert.equal(W.gotowa, false); W.naZmiane((pierwsza, przed) => zmiany.push([pierwsza, przed && przed.ta, przed && przed.n, W.nazwa])); await W.zPracy(p, { bez: 'piach' });
    assert.equal(W.mapa, null); assert.ok(W.gotowa); assert.equal(W.teren(0, 0), 0, 'pośrodku równo'); assert.ok(Math.max(...Array.from({ length: 24 }, (_, i) => W.teren(Math.cos(i) * 220, Math.sin(i) * 220))) > 3, 'dalej wzgórza'); assert.equal(W.naCzym(3, 3), 'p'); assert.deepEqual(zmiany, [[true, null, null, 'Piach']]);
    p.nowy({ swiat: { mapa: A } }); await chwila(); assert.equal(W.praca, mapy[A]); assert.equal(W.mapa.n, N); assert.deepEqual(zmiany[1].slice(0, 3), [true, false, 0], 'inna ziemia to nowy start');
    mapy[A].nowy(mapka((x, y) => (x === 9 && y === 9 ? 'zztttt' : null))); const [, przed] = [0, zmiany[2]]; assert.deepEqual(przed.slice(0, 3), [false, true, N], 'ta sama mapa, tylko klocek więcej');
    assert.equal(await W.wybierz(1, 1), null); const menu = pytane.filter((q) => q[0] === 'menu').at(-1)[1].pozycje.map((q) => q.label || q.head || '-'); assert.deepEqual(menu, ['Buduj tę mapę w oknie obok', 'Otwórz ją obok: Gra wyspy', '-', 'Na której mapie', 'Piach próbny', 'Próbna']); await chwila(); assert.equal(p.stan.swiat.mapa, undefined); assert.equal(W.mapa, null); assert.ok(mapy[A].zamkniete); assert.deepEqual(mapy[A].tuByl, [null], 'kto schodzi z mapy, znika z niej');
    p.nowy({ swiat: { mapa: A } }); await chwila(); wybor = 'obok'; await W.wybierz(1, 1); assert.deepEqual(pytane.at(-1), ['open', { rzecz: A }]); wybor = 'wg2'; await W.wybierz(1, 1); assert.deepEqual(pytane.at(-1), ['open', { rzecz: A, narzedzie: 'g2' }]);
    p.nowy({ swiat: { mapa: B } }); await chwila(); assert.deepEqual(bledy, ['mapa']); assert.equal(W.mapa, null, 'mapa się nie otworzyła, więc na razie piach'); p.nowy({ swiat: { mapa: B }, x: 1 }); await chwila(); assert.deepEqual(bledy, ['mapa'], 'i nie pyta o nią przy każdym suwaku'); W.zwolnij();
  } finally { globalThis.jk = dawne; }
});
test('WY11. gra z własnym porządkiem w fizyce: nowy świat dostaje tę samą ziemię i las, drzewa prowadzi gra, a co wpadnie do wody, pływa', async () => {
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(), swiatNowy = () => { const d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: -10, z: 0 }; return b.b3CreateWorld(d); }; let swiat = swiatNowy(); const moje = [], ksztalty = [], W = wyspa({ scena: new THREE.Scene(), b, swiat, ksztalt: (g, t, co) => { ksztalty.push(co); const s = b.b3DefaultShapeDef(); s.density = g; return s; }, rusz: (c, o) => { const r = { c, o }; moje.push(r); return r; }, niech: (r) => moje.splice(moje.indexOf(r), 1) });
  const las = (d) => mapka((x, y) => (x === 2 && y === 2 ? 'zztl' : x === 9 && y === 2 ? 'zzto' : x === 4 && y === 4 ? 'zztcc' : x > 9 ? 'pw' : d ? d(x, y) : null)); W.zmien(las()); assert.equal(moje.length, 2); assert.deepEqual([...new Set(ksztalty)].sort(), ['grunt', 'mur', 'rzecz']); assert.equal(W.rzeczy.filter((x) => x.r).length, 2);
  const gdzie = moje.map((r) => ({ ...b.b3Body_GetPosition(r.c) })); b.b3DestroyWorld(swiat); swiat = swiatNowy(); W.wSwiecie(swiat); assert.equal(moje.length, 2, 'stare odeszły, nowe stoją'); assert.deepEqual(moje.map((r) => ({ ...b.b3Body_GetPosition(r.c) })), gdzie, 'na tych samych miejscach i w tej samej kolejności');
  const drzewo = moje[0], o0 = drzewo.o.position.clone(); b.b3Body_SetTransform(drzewo.c, { x: 27, y: 3, z: 0 }, b.b3Body_GetRotation(drzewo.c)); b.b3Body_SetAwake(drzewo.c, true); for (let i = 0; i < 600; i++) { W.krok(); b.b3World_Step(swiat, 1 / 60, 4); W.klatka(1 / 60, {}); }
  const q = b.b3Body_GetPosition(drzewo.c); assert.ok(W.teren(q.x, q.z) < WODA - 0.8, 'tu jest głęboko: ' + W.teren(q.x, q.z)); assert.ok(q.y > WODA - 0.6 && q.y < WODA + 0.6, 'pływa, a nie leży na dnie: ' + q.y); assert.deepEqual(drzewo.o.position, o0, 'obraz przestawia gra'); assert.ok(W.rzeczy.find((x) => x.r === drzewo).ruszone);
  const [x, z] = W.naMape(4, 4); assert.ok(W.wierzch(x, z) > W.teren(x, z) + 2.5, 'dach muru'); assert.equal(W.wierzch(27, 0), WODA - 0.28, 'na wodzie po pas'); W.zmien(las((a, c) => (a === 2 && c === 2 ? 'zzt' : null))); W.zwolnij(); assert.equal(moje.length, 0);
});
test('WY12. latarnia i drzewo pchane powoli nisko, jak kołem auta, przewracają się, zamiast sunąć przed nim na stojąco (nagranie Jozza z 24 XII)', async () => {
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(); for (const [co, v] of [['o', 2.5], ['o', 4], ['l', 3], ['i', 3]]) {
    const d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: -10, z: 0 }; const swiat = b.b3CreateWorld(d), W = wyspa({ scena: new THREE.Scene(), b, swiat }); W.zmien(mapka((x, y) => (x === 6 ? 'zzt' : x === 3 && y === 3 ? 'zzt' + co : null))); const r = W.rzeczy[0], { x, y, z } = r.stal;
    const c = b.b3DefaultBodyDef(); c.type = b.b3BodyType.b3_kinematicBody; c.position = { x: x - 1.6, y: y + 0.45, z }; c.linearVelocity = { x: v, y: 0, z: 0 }; const zderzak = b.b3CreateBody(swiat, c); b.b3CreateBoxShape(zderzak, b.b3DefaultShapeDef(), 0.3, 0.3, 0.5); let kiedy = null;
    for (let i = 0; i < 180 && kiedy === null; i++) { W.krok(); b.b3World_Step(swiat, 1 / 60, 4); W.klatka(1 / 60, {}); const q = r.o.quaternion; if (1 - 2 * (q.x * q.x + q.z * q.z) < 0.7) kiedy = r.o.position.x - x; } assert.ok(kiedy !== null && kiedy < 3, `${co} przy ${v} m/s: ${kiedy === null ? 'stoi i sunie' : 'padło po ' + kiedy.toFixed(1) + ' m'}`); W.zwolnij(); b.b3DestroyWorld(swiat);
  }
});
test('WY6. strona, która bierze wyspę, dostaje w mapie importu wszystko, czego wyspa używa', () => {
  const m = JSON.parse(mapaBibliotek("<script type=module>import { wyspa } from 'jaskinia/wyspa';</script>").replace(/<[^>]*>/g, '')).imports;
  for (const n of ['jaskinia/wyspa', 'jaskinia/mieszkancy', 'three', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/utils/BufferGeometryUtils.js']) assert.equal(m[n], BIBLIOTEKI[n], n); assert.ok(!m.box3d, 'fizykę bierze gra, gdy chce'); assert.equal(BOK, 5);
});
// Maszyna zmienia wyspę (24 XII): hak bierze klocek i stawia go gdzie indziej, a dziurę widać w edytorze obok
test('WY20. klocek z wierzchu i z powrotem: drzewo to nie ziemia, dno zostaje, dołek pod poziomem morza robi się stawem, a klocki wrzucone do morza groblą', () => {
  assert.deepEqual(['zzt', 'zzts', 'pp', 'pw', 'p', '', undefined, 'zztl', 'zzto', 'zztcc', 'pwd'].map((t) => { const r = zdejmijKlocek(t); return r && r.c + ':' + r.zostaje; }), ['t:zz', 's:zzt', 'p:pw', null, null, null, null, null, null, 'c:zztc', 'd:pw']);
  assert.deepEqual([['zz', 't'], ['pw', 't'], ['', 'k'], ['kw', 'k'], ['zztl', 't'], ['z'.repeat(16), 't'], ['zz', 'l'], ['zz', 'zz'], ['zz', undefined]].map(([t, c]) => polozKlocek(t, c)), ['zzt', 'pt', 'kw', 'kk', null, null, null, null, null]);
  for (const t of ['zzt', 'pt', 'zzts']) { const r = zdejmijKlocek(t); assert.equal(polozKlocek(r.zostaje, r.c), t, 'tam i z powrotem'); }
});
test('WY21. W.podnies i W.poloz zmieniają mapę przez jej pracę: ziemia od razu niżej, krok ma nazwę, a bez zgody, bez ręki i poza mapą nic', async () => {
  const kroki = [], prosby = []; let stan = mapka(), reka = true, slucha = []; const praca = { zmieniam: true, wolno: () => reka, get stan() { return stan; }, na(f) { slucha.push(f); return praca; }, naObecnych() {}, zamknij() {}, zmien(nazwa, f) { stan = structuredClone(stan); f(stan); kroki.push(nazwa); slucha.forEach((g) => g(stan)); return true; } }, dawny = globalThis.jk;
  globalThis.jk = { praca: async (o) => { prosby.push(o); return praca; }, pytaj: async () => null };
  try {
    const W = wyspa({ scena: new THREE.Scene(), zmieniam: true }), id = 'm'.repeat(26); await W.zPracy({ stan: { swiat: { mapa: id } }, na() {} }); assert.deepEqual([prosby[0].zmieniam, prosby[0].czyta, W.zmieniam], [true, ['mapa-klockow/2'], true]);
    const [x, z] = W.naMape(2, 3), przed = W.teren(x, z), k = W.podnies(x + 1, z - 1); assert.deepEqual([k.c, k.x, k.z, k.bok, k.wys, stan.kolumny['2,3']], ['t', x, z, BOK, PIETRO, 'zz']); assert.ok(Math.abs(przed - W.teren(x, z) - PIETRO) < 0.2, 'ziemia zeszła o klocek'); assert.ok(Math.abs(k.y - (przed - PIETRO / 2)) < 1e-6);
    const [mx, mz] = W.naMape(6, 1); assert.equal(W.poloz(mx, mz, k.c), true); assert.equal(stan.kolumny['6,1'], 'pt', 'w rzece stoi teraz grobla'); assert.ok(W.teren(mx, mz) > WODA); assert.deepEqual(kroki, ['Klocek w górę', 'Klocek na ziemię']);
    assert.equal(W.podnies(900, 0), null, 'za wyspą'); assert.equal(W.poloz(900, 0, 't'), false); reka = false; assert.equal(W.podnies(x, z), null, 'nikt niczego nie nacisnął'); reka = true; praca.zmieniam = false; assert.equal(W.podnies(x, z), null, 'gość patrzy'); assert.equal(W.zmieniam, false); assert.equal(kroki.length, 2); W.zwolnij();
  } finally { globalThis.jk = dawny; }
});
