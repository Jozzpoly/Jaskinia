// Porównywanie, los, zestawy i cztery wersje (24 XII 2026, twarz/jaskinia/52k-obok.js): część <zywa-obok> biegnie tu sama, na prawdziwych dokumentach
// pracy (public/praca-zywa.mjs), a powrót układu na prawdziwym modelu okien (10-model.js). Rękę sprawdza proby/okna/obok.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as ZS from '../public/praca-zywa.mjs';

const plik = (n) => readFileSync(new URL('../twarz/jaskinia/' + n, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), J = (x) => JSON.parse(JSON.stringify(x));
const obok = plik('52k-obok.js'), CZESC = obok.slice(obok.indexOf('/* <zywa-obok>'), obok.indexOf('/* </zywa-obok> */'));
const OPIS = { nazwa: { nazwa: 'Nazwa' }, moc: { nazwa: 'Moc', od: 0, do: 4, krok: 0.05, jedn: '×', poza: true }, hamulec: { nazwa: 'Hamulec', od: 0, do: 4, krok: 0.05 }, miejsce: { nazwa: 'Miejsce', wybor: [['plac', 'Plac'], ['offroad', 'Offroad']] }, 'napęd.moment': { nazwa: 'Moment', od: 0, do: 3000, krok: 10 }, 'napęd.ukryte': { od: 0, do: 1, ukryj: true }, strzel: { od: 0, do: 1, polecenie: true }, 'kola.nacisk': { nazwa: 'Nacisk', od: 1, do: 5, krok: 0.1 } };
const STAN = () => ({ nazwa: 'Nastawy auta', moc: 1.5, hamulec: 1, miejsce: 'plac', lampa: '#ffcc00', abs: true, strzel: 0, licznik: 7, 'napęd': { moment: 320, ukryte: 0.5 }, kola: [{ id: 'p', nacisk: 2 }, { id: 'l', nacisk: 2 }] });
function stol(okna) { // okna: { id: [klucz, stan, razem, narzędzie?] }
  const wyslane = [], slowa = [], pasek = [], gdzie = [], LIVE = new Map(), ZYWE = new Map(), L = { wins: {}, floats: [] };
  for (const [id, [klucz, stan, razem, gosc = 'jv']] of Object.entries(okna)) { if (!ZYWE.has(klucz)) ZYWE.set(klucz, { klucz, nazwa: stan.nazwa, opis: OPIS, w: 1, d: ZS.dokument({ stan }), miejsca: new Map() }); LIVE.set(id, { id, zywa: klucz, gosc: { id: gosc } }); L.wins[id] = { type: 'gra', st: { ...(razem ? { razem } : {}) } }; }
  const S = { ZS, ZYWE, LIVE, L, console, Math, JSON, wejscieRazem: (id) => { const g = L.wins[id]?.st?.razem; return g ? [...LIVE.values()].filter((x) => L.wins[x.id]?.st?.razem === g) : []; }, zywaNarz: (e) => (e && e.gosc ? e.gosc.id : null), zywaGosp: (e) => e.gosp || null, zywaNaCo: (e) => ZYWE.get(e.patrzy || e.zywa), winTitle: (id) => 'Okno ' + id, liveTalk: (e, m) => wyslane.push([e.id, J(m)]), liveChanged: (e) => pasek.push(e.id), czyjBok: (id) => (LIVE.get(id) || {}).gosp || null,
    zywaSlowa: (s) => s.filter((k) => typeof k === 'string' && k[0] !== '#').join('.'), zywaCzesc: (p, s) => (OPIS[s.filter((k) => typeof k === 'string').join('.')] || {}).nazwa || String(s.at(-1)), zywaGrupa: (x) => Object.prototype.toString.call(x) === '[object Object]', arr: (x) => (Array.isArray(x) ? x : []), lstr: (x, n) => String(x ?? '').slice(0, n), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), tn: (n, a) => n + ' ' + a, jtoast: (x) => slowa.push(x),
    zywaGdzie: (p, kto, d) => { gdzie.push([p.klucz, kto, d]); if (d) p.miejsca.set(kto, d); else p.miejsca.delete(kto); }, zywaZmiana: (p, latka, o) => { const r = p.d.zmien({ latka, nazwa: o.nazwa, kto: 'ja', kiedy: 1 }); if (r) p.w++; return r; } };
  vm.createContext(S); vm.runInContext(CZESC + '\n;globalThis.f = { zywaObokNr, zywaObokCzego, zywaObokMow, zywaRoznice, zywaGdzieObok, zywaCienie, zywaLosowe, zywaLosuj, zywaZestaw, zywaZestawy, zywaCyfra, zywaWartosci };', S);
  return { ...S.f, S, L, LIVE, ZYWE, wyslane, slowa, pasek, gdzie, p: (k) => ZYWE.get(k) };
}
let ziarno = 5; const los = () => ((ziarno = (ziarno * 1103515245 + 12345) % 2147483648) / 2147483648);

test('PO1. los rusza tylko to, co mówi swój zakres: w zakresie, po kroku, bez zamków, ukrytych, poleceń, nazw i liczb bez zakresu', () => {
  const s = stol({ a: ['k', STAN()] }); let zero = 0;
  for (let i = 0; i < 400; i++) {
    const st = STAN(), r = J(s.zywaLosowe(st, OPIS, 0.3, [['hamulec'], ['kola', '#l']], los)); const n = r.stan; assert.deepEqual(st, STAN(), 'nie rusza tego, co dostał');
    assert.deepEqual([n.nazwa, n.hamulec, n.miejsce, n.abs, n.strzel, n.licznik, n['napęd'].ukryte, n.kola[1]], ['Nastawy auta', 1, 'plac', true, 0, 7, 0.5, { id: 'l', nacisk: 2 }]);
    assert.ok(n.moc >= 0 && n.moc <= 4 && Math.abs(n.moc / 0.05 - Math.round(n.moc / 0.05)) < 1e-6 && n['napęd'].moment >= 0 && n['napęd'].moment <= 3000 && n['napęd'].moment % 10 === 0 && n.kola[0].nacisk >= 1 && n.kola[0].nacisk <= 5 && /^#[0-9a-f]{6}$/.test(n.lampa), JSON.stringify(n)); if (n['napęd'].moment === 0) zero++;
  }
  assert.ok(zero < 12, 'odbija się od końca zakresu, zamiast na nim stawać: ' + zero);
  let zaKoncem = 0; for (let i = 0; i < 300; i++) { const n = s.zywaLosowe(STAN(), OPIS, 1, [], los).stan; if (n.moc > 4) zaKoncem++; assert.ok(n.hamulec <= 4, 'kto nie mówi poza, zostaje w zakresie'); } assert.ok(zaKoncem > 40);
  const g = J(s.zywaLosowe(STAN(), OPIS, 0.5, [], los, ['kola', '#p'])); assert.deepEqual({ ...g.stan, kola: null }, { ...STAN(), kola: null }, 'tylko ta jedna rzecz'); assert.deepEqual([g.stan.kola[1].nacisk, g.ile <= 1], [2, true]);
});
test('PO2. los jest jednym krokiem z nazwą, a gdy nie ma czego losować, kroku nie ma', () => {
  const s = stol({ a: ['k', STAN()] }), p = s.p('k'), r = s.zywaLosuj(p, { sila: 0.5 }); assert.ok(r.ile >= 4); assert.deepEqual([p.d.kroki.length, /^losowanie: \d/.test(p.d.kroki[0].nazwa)], [1, true]); p.d.cofnij({ kto: 'ja' }); assert.deepEqual(J(p.d.stan), STAN());
  const t = stol({ a: ['k', { nazwa: 'x', licznik: 3 }] }); assert.deepEqual([J(t.zywaLosuj(t.p('k'), {})), t.p('k').d.kroki.length], [{ ile: 0 }, 0]);
});
test('PO3. zestaw: Shift+cyfra odkłada, cyfra wkłada, każde jest krokiem; nazwy części jak w linku, a nazwa pracy i licznik postaci zostają swoje', () => {
  const s = stol({ a: ['k', STAN()] }), p = s.p('k'), zm = (f) => { const n = J(p.d.stan); f(n); p.d.zmien({ nowy: n, nazwa: 'r', kto: 'ja', kiedy: 1 }); };
  assert.equal(s.zywaZestaw(p, 3), null, 'nie ma takiego'); assert.deepEqual(J(s.zywaZestaw(p, 3, true)), { nr: 3, odlozony: true }); const w = p.d.stan.zestawy[0].w; assert.deepEqual([w.moc, w['kola/:p/nacisk'], w.lampa, w.abs, w.miejsce, 'nazwa' in w, 'napęd/ukryte' in w, 'strzel' in w], [1.5, 2, '#ffcc00', true, 'plac', false, false, false]);
  zm((n) => { n.moc = 9; n.kola.reverse(); n.kola.find((k) => k.id === 'p').nacisk = 4; n.nazwa = 'Inna'; n.miejsce = 'offroad'; }); s.zywaZestaw(p, 1, true); assert.deepEqual(J(p.d.stan.zestawy.map((z) => z.id)), ['z1', 'z3'], 'po kolei');
  assert.equal(s.zywaZestaw(p, 3).ile, 3); assert.deepEqual([p.d.stan.moc, p.d.stan.kola.find((k) => k.id === 'p').nacisk, p.d.stan.nazwa, p.d.stan.miejsce], [1.5, 2, 'Inna', 'plac']); assert.equal(p.d.kroki.at(-1).nazwa, 'zestaw 3'); assert.equal(s.zywaZestaw(p, 1).ile, 3); assert.equal(p.d.stan.moc, 9);
  zm((n) => { n.moc = 'dużo'; delete n.lampa; }); assert.equal(s.zywaZestaw(p, 3).ile, 2, 'część innego rodzaju i część, której nie ma, zostawia'); assert.equal(p.d.stan.moc, 'dużo'); assert.ok(!('lampa' in p.d.stan));
  p.l = {}; p.moge = false; assert.equal(s.zywaZestaw(p, 1), null, 'kto tylko patrzy, nie wkłada'); const mapa = stol({ a: ['m', { nazwa: 'Mapa', pola: Array(400).fill(1) }] }); assert.equal(mapa.zywaZestaw(mapa.p('m'), 1, true), null, 'mapa z setkami pól to nie zestaw');
});
test('PO8. zestaw napisany przez kogoś innego: cyfra bierze z niego tylko to, co sama mogłaby odłożyć, w zakresie i najwyżej trzysta części', () => {
  const s = stol({ a: ['k', STAN()] }), p = s.p('k'), w = { moc: 9, hamulec: 77, 'napęd/moment': -500, 'napęd/ukryte': 0.9, strzel: 1, nazwa: 'Przejęte', miejsce: 'księżyc', lampa: 'javascript:1', abs: 'nie', 'kola/:p/nacisk': 4, 'kola/:p/id': 'x', 'zestawy/:z2/nazwa': 'x', 'nie/ma/tego': 1, '': 5, ['a/'.repeat(5000)]: 1 };
  p.d.zmien({ nowy: { ...J(p.d.stan), zestawy: [{ id: 'z2', nazwa: '', w }] }, nazwa: 'od gościa', kto: 'gość:Ola', kiedy: 1 }); assert.equal(s.zywaZestaw(p, 2).ile, 4); const n = p.d.stan;
  assert.deepEqual([n.moc, n.hamulec, n['napęd'].moment, n.kola[0].nacisk], [9, 4, 0, 4], 'za koniec tylko tam, gdzie narzędzie na to pozwala'); assert.deepEqual([n.nazwa, n.strzel, n['napęd'].ukryte, n.miejsce, n.lampa, n.abs, n.kola[0].id, n.zestawy[0].nazwa], ['Nastawy auta', 0, 0.5, 'plac', '#ffcc00', true, 'p', '']);
  const o = stol({ a: ['k', { ...STAN(), zestawy: [{ id: 'z2', nazwa: '', w: { ...Object.fromEntries(Array.from({ length: 20000 }, (_, i) => ['kola/' + i + '/nacisk', 1])), moc: 1 } }] }] }), t0 = performance.now(); o.zywaZestaw(o.p('k'), 2); assert.ok(performance.now() - t0 < 250, 'klawisz nie zamarza'); assert.equal(o.p('k').d.stan.moc, 1.5, 'to, co za trzysetną, zostaje');
  // gdy narzędzie samo stoi poza zakresem, zestaw go nie szarpie
  const q = stol({ a: ['k', { ...STAN(), hamulec: 6 }] }), r = q.p('k'); q.zywaZestaw(r, 1, true); r.d.zmien({ nowy: { ...J(r.d.stan), moc: 3 }, nazwa: 'r', kto: 'ja', kiedy: 1 }); q.zywaZestaw(r, 1); assert.deepEqual([r.d.stan.hamulec, r.d.stan.moc], [6, 1.5]);
});
test('PO4. cyfra w czasie jazdy: tylko praca pod ręką, także gdy ręka jest nad jej panelem; bez zestawu cyfra należy do gry', () => {
  const s = stol({ a: ['k', STAN(), 'r1'], b: ['k2', { ...STAN(), moc: 3 }, 'r1'] }); s.LIVE.set('panel', { id: 'panel', gosp: 'a' }); const c = (id, code, o = {}) => s.zywaCyfra(s.LIVE.get(id), { co: 'keydown', code, ...o });
  assert.equal(c('a', 'Digit1'), false); assert.equal(c('a', 'Digit1', { shift: true }), true); assert.deepEqual([s.zywaZestawy(s.p('k')).length, s.zywaZestawy(s.p('k2')).length], [1, 0]); s.S.zywaZmiana(s.p('k'), [{ s: ['moc'], b: 1.5, j: 2.5 }], { nazwa: 'm' });
  assert.equal(c('panel', 'Digit1'), true); assert.deepEqual([s.p('k').d.stan.moc, s.p('k2').d.stan.moc], [1.5, 3]); assert.deepEqual([c('a', 'Digit1', { repeat: true }), c('a', 'Digit2'), c('a', 'KeyW'), c('b', 'Digit1'), s.zywaCyfra(s.LIVE.get('a'), { co: 'keyup', code: 'Digit1' })], [false, false, false, false, false]); assert.match(s.slowa[0], /Zestaw 1 odłożony/);
});
test('PO5. porównywane okna: panel słyszy o drugim, pasek mówi, czym się różnią (największe najpierw), a rozwiązane okna milkną', () => {
  const s = stol({ a: ['k', STAN(), 'r1'], b: ['k2', { ...STAN(), nazwa: 'B', moc: 3.5, hamulec: 1.05, miejsce: 'offroad', kola: [{ id: 'p', nacisk: 2 }, { id: 'l', nacisk: 5 }], zestawy: [{ id: 'z1', w: {} }] }, 'r1'], c: ['k3', STAN(), 'r1', 'inne'] }); s.LIVE.set('panel', { id: 'panel', gosp: 'b', patrzy: 'k2', zywaObokChce: true });
  s.zywaObokMow(); const [kto, m] = s.wyslane.at(-1); assert.deepEqual([kto, m.type, m.obok.nazwa, m.obok.stan.moc], ['panel', 'praca-obok', 'Okno a', 1.5]); assert.equal(s.LIVE.get('b').rozni, 'Nacisk 5 (2) · Moc 3,5 × (1,5 ×) · Miejsce Offroad (Plac) · +1'); assert.equal(s.LIVE.get('a').rozni.split(' · ')[1], 'Moc 1,5 × (3,5 ×)'); assert.equal(s.LIVE.get('c').rozni || '', '', 'inne narzędzie to nie porównanie');
  const n = s.wyslane.length; s.zywaObokMow(); assert.equal(s.wyslane.length, n, 'bez zmian nic nie idzie'); s.S.zywaZmiana(s.p('k'), [{ s: ['moc'], b: 1.5, j: 2 }], { nazwa: 'm' }); s.zywaObokMow(); assert.equal(s.wyslane.at(-1)[1].obok.stan.moc, 2);
  delete s.L.wins.b.st.razem; s.zywaObokMow(); assert.equal(s.wyslane.at(-1)[1].obok, null); assert.deepEqual([s.LIVE.get('a').rozni, s.LIVE.get('b').rozni], ['', '']);
});
test('PO6. duch: auto z porównywanego okna stoi w pracy drugiego jako cień z imieniem okna, a po rozwiązaniu znika', () => {
  const s = stol({ a: ['k', STAN(), 'r1'], b: ['k2', STAN(), 'r1'], b2: ['k2', STAN(), 'r1'], c: ['k3', STAN(), 'r1', 'inne'], d: ['k4', STAN()] }); s.zywaGdzieObok(s.LIVE.get('a'), s.p('k'), { auto: 1 });
  assert.deepEqual(J(s.gdzie), [['k2', 'a', { x: { auto: 1 }, imie: 'Okno a', cien: true, barwa: '#6aa8ff' }]], 'raz na pracę, tylko to samo narzędzie'); s.zywaCienie(); assert.equal(s.p('k2').miejsca.size, 1); delete s.L.wins.a.st.razem; s.zywaCienie(); assert.equal(s.p('k2').miejsca.size, 0);
  // jeden kolor na auto: to, z którym porównuje panel, jest niebieskie (jak znaki przy suwakach), reszta ma swoje, i nikt nie dzieli koloru z drugim
  const q = stol({ a: ['k', STAN(), 'r'], b: ['kb', STAN(), 'r'], c: ['kc', STAN(), 'r'], d: ['kd', STAN(), 'r'] }); for (const g of 'abcd') { const inne = [...'abcd'].filter((x) => x !== g), nr = inne.map((x) => q.zywaObokNr(g, x)); assert.deepEqual([...nr].sort(), [0, 1, 2]); assert.equal(q.zywaObokNr(g, q.zywaObokCzego(q.LIVE.get(g)).okno), 0); }
});

test('PO9. nazwa kopii omija i otwarte prace, i okna, które już tak się nazywają: nigdy dwa razy „Gra B”', () => {
  const F = vm.createContext({ ZYWE: new Map([['k', { nazwa: 'Nastawy auta' }], ['kc', { nazwa: 'Nastawy auta C' }]]), allIds: () => ['a', 'b'], winTitle: (x) => (x === 'b' ? 'Gra B' : 'Gra') }); vm.runInContext(/const zywaLitery = [^\n]+/.exec(plik('52f-zywa-praca.js'))[0] + '\n;globalThis.f = zywaLitery;', F);
  assert.deepEqual(J(F.f('Nastawy auta', 'Gra')).slice(0, 3), ['D', 'E', 'F']); assert.equal(F.f('Inna praca', 'Inne okno')[0], 'B');
});

// --- układ ---
const M = vm.createContext({ clamp: (v, a, b) => Math.max(a, Math.min(b, v)), R: {} }); vm.runInContext(plik('10-model.js') + '\n;globalThis.m = { leaf, row, col, leafIds, closeWin, floatOut, wrocZCzworki, validLayout, without };', M); const m = M.m;
function czworka({ drzewo = m.row(0.33, m.leaf('spis'), m.col(0.57, m.leaf('gra'), m.leaf('stan'))), plywa = null, cale = false, razem = null } = {}) {
  const L = { tree: J(drzewo), wins: Object.fromEntries(['spis', 'gra', 'stan', 'para'].map((x) => [x, { type: 'gra', st: razem && (x === 'gra' || x === 'para') ? { razem } : {} }])), floats: plywa ? [plywa] : [], max: null, focus: null }; if (plywa) L.tree = m.without(L.tree, 'gra'); const przed = J(L.tree);
  L.wins.gra.st.wraca = { gr: 'r9', ...(razem ? { razem } : {}), ...(cale ? { cale } : {}), ...J(plywa ? { plywa } : { drzewo: L.tree }) }; L.wins.gra.st.razem = 'r9'; const cw = { x: 0, y: 0, w: 0.5, h: 0.5 }; if (plywa) L.floats = [{ ...plywa, ...cw }]; else m.floatOut(L, 'gra', cw);
  for (const x of ['b', 'c', 'd']) { L.wins[x] = { type: 'gra', st: { razem: 'r9', wariant: { z: 'k', gr: 'r9' } } }; L.floats.push({ id: x, x: 0.5, y: 0, w: 0.5, h: 0.5, anchor: null }); } return { L, przed };
}
test('PO7. cztery wersje oddają układ dokładnie taki, jaki był, jakkolwiek znikną; zanim zniknie ostatnia, nic się nie rusza', () => {
  const { L, przed } = czworka({ razem: 'r1' }); m.closeWin(L, 'c'); m.closeWin(L, 'b'); assert.ok(L.floats.some((f) => f.id === 'gra') && L.wins.gra.st.wraca); m.closeWin(L, 'd'); assert.deepEqual([J(L.tree), L.floats.length, L.wins.gra.st], [przed, 0, { razem: 'r1' }], 'i te same klawisze z tym, z którym szły przedtem');
  const p = czworka({ plywa: { id: 'gra', x: 0.2, y: 0.1, w: 0.4, h: 0.6, anchor: null } }); for (const x of ['b', 'c', 'd']) m.closeWin(p.L, x); assert.deepEqual([J(p.L.floats), J(p.L.tree)], [[{ id: 'gra', x: 0.2, y: 0.1, w: 0.4, h: 0.6, anchor: null }], p.przed]);
  const c = czworka({ cale: true }); for (const x of ['b', 'c', 'd']) m.closeWin(c.L, x); assert.deepEqual([c.L.max, J(c.L.tree)], ['gra', c.przed]);
  const z = czworka(); z.L.tree = m.without(z.L.tree, 'spis'); delete z.L.wins.spis; for (const x of ['b', 'c', 'd']) m.closeWin(z.L, x); assert.deepEqual([J(m.leafIds(z.L.tree)).sort(), z.L.floats.length], [['gra', 'stan'], 0], 'przestawił okna: gra wraca do sąsiadów, nie na ich miejsce');
  // zepsuty albo podrobiony zapis nigdy nie staje się całym układem
  const lisc = (id) => ({ t: 'w', id }), gal = (a, b) => ({ t: 's', d: 'row', r: 0.5, a, b });
  for (const [co, drzewo] of [['to samo okno dwa razy', gal(gal(lisc('gra'), lisc('gra')), lisc('spis'))], ['gałąź bez drugiej strony', { t: 's', d: 'row', r: 0.5, a: gal(gal(lisc('gra'), lisc('spis')), lisc('stan')) }], ['nie wiadomo co', { t: 'x', a: 1 }], ['tekst', 'drzewo'], ['bez gry', gal(lisc('spis'), gal(lisc('stan'), lisc('stan')))]]) {
    const x = czworka(); x.L.wins.gra.st.wraca.drzewo = drzewo; for (const o of ['b', 'c', 'd']) m.closeWin(x.L, o); assert.deepEqual([J(m.leafIds(x.L.tree)).sort(), x.L.floats.length, 'wraca' in x.L.wins.gra.st, m.validLayout(J(x.L), { gra: {} })], [['gra', 'spis', 'stan'], 0, false, true], co);
  }
  const y = czworka({ plywa: { id: 'gra', x: 0.2, y: 0.1, w: 0.4, h: 0.6, anchor: null } }); y.L.wins.gra.st.wraca.plywa = { x: 'NaN', y: null, w: 1e999, h: 0.5 }; for (const o of ['b', 'c', 'd']) m.closeWin(y.L, o); assert.ok(['x', 'y', 'w', 'h'].every((k) => Number.isFinite(y.L.floats[0][k])), 'okno pływające zostaje tam, gdzie jest');
});

test('PO7b. pierwsze z czterech zamknięte przed resztą (Neon, 24 XII): następne wchodzi na jego miejsce, więc „Od tej dalej” i „Biorę tę” dalej mają dokąd prowadzić', () => {
  const zPracami = (o) => { const x = czworka(o); for (const k of ['b', 'c', 'd']) x.L.wins[k].st.zywa = 'praca-' + k; return x; }, zamien = (t) => JSON.parse(JSON.stringify(t).replaceAll('"gra"', '"b"'));
  const { L, przed } = zPracami({ razem: 'r1' }); m.closeWin(L, 'gra'); assert.deepEqual([L.wins.b.st.wariant, L.wins.b.st.wraca.gr, L.wins.b.st.razem], [undefined, 'r9', 'r9']); assert.deepEqual(['c', 'd'].map((x) => L.wins[x].st.wariant.z), ['praca-b', 'praca-b'], 'pozostałe wyrastają teraz z niego');
  assert.equal(L.floats.length, 3, 'zanim zniknie ostatnia, nic się nie rusza'); m.closeWin(L, 'd'); m.closeWin(L, 'c'); assert.deepEqual([J(L.tree), L.floats.length, 'wraca' in L.wins.b.st], [zamien(przed), 0, false], 'staje tam, gdzie stała gra');
  const p = zPracami({ plywa: { id: 'gra', x: 0.2, y: 0.1, w: 0.4, h: 0.6, anchor: null } }); m.closeWin(p.L, 'gra'); m.closeWin(p.L, 'b'); assert.equal(p.L.wins.d.st.wariant.z, 'praca-c', 'i znowu następne'); m.closeWin(p.L, 'c'); assert.deepEqual(J(p.L.floats), [{ id: 'd', x: 0.2, y: 0.1, w: 0.4, h: 0.6, anchor: null }], 'ostatnia zostaje sama, na miejscu gry');
  const u = zPracami(); for (const k of ['b', 'c', 'd']) m.closeWin(u.L, k); m.closeWin(u.L, 'gra'); assert.ok(!Object.values(u.L.wins).some((x) => x.st.wariant || x.st.wraca)); assert.equal(m.validLayout(J(p.L), { gra: {} }), true);
});
test('PO-S. auto, które stoi na cudzej mapie jako drugiej scenie, nie znika z niej przy sprzątaniu cieni; okno, które jej nie trzyma, znika', () => {
  const s = stol({ e: ['mapa', { nazwa: 'Wyspa' }], a: ['auto', { nazwa: 'Auto' }], b: ['inne', { nazwa: 'B' }] }); s.LIVE.get('a').sceny = new Map([['mapa', 'ramka']]); s.p('mapa').miejsca.set('a', { x: 1 }).set('b', { x: 2 }).set('e', { x: 3 }); s.zywaCienie(); assert.deepEqual([...s.p('mapa').miejsca.keys()], ['a', 'e']);
});
