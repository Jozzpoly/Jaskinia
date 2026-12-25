// Kafel jako tekst (twarz/tekstury.mjs): obrazek wchodzi i wychodzi co do piksela, pędzel przechodzi przez szew, odmiana bierze barwy wzoru, a gra dostaje tylko te warstwy, które się zmieniły.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../twarz/tekstury.mjs';
import { bibliotekiDla } from './biblioteki.mjs';
import { szkic, roznica, zastosuj } from '../public/praca-zywa.mjs';

const los = (z) => () => (z = (z * 16807) % 2147483647) / 2147483647, zam = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(zam); Object.freeze(x); } return x; };
const obraz = (w, h, barw, ziarno = 7, puste = 0.1) => { const l = los(ziarno), d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { if (l() < puste) continue; const b = Math.floor(l() * barw); d.set([(b * 53) % 256, (b * 97 + 20) % 256, (b * 31 + b) % 256, 255], i * 4); } return d; };
const zestaw = (...k) => zam({ format: T.FORMAT, bok: 32, kafle: k });

test('obrazek → kafel → obrazek co do piksela, także z przezroczystym i z setkami barw; znaki się nie powtarzają', () => {
  for (const [w, h, b] of [[32, 32, 8], [16, 24, 40], [64, 64, 700], [1, 1, 1]]) { const d = obraz(w, h, b, b), k = T.kafelZ(d, w, h, { id: 'k', nazwa: 'K' }), st = zestaw(k); assert.deepEqual(Buffer.from(T.piksele(st, k)), Buffer.from(d), `${w}×${h}, ${b} barw`); assert.equal(Object.keys(k.px).length, h); assert.ok(Object.values(k.px).every((t) => t.length === w)); }
  const z = Array.from({ length: 1024 }, (_, i) => T.znak(i)); assert.equal(new Set(z).size, 1024); assert.ok(!z.includes(T.PUSTY)); assert.ok(z.every((x) => x.length === 1 && x.normalize('NFC') === x && x.normalize('NFKC') === x));
  const j = Object.values(T.kafelZ(obraz(32, 32, 9), 32, 32, { id: 'k', nazwa: 'K' }).barwy).map(T.jasnosc); assert.deepEqual(j, [...j].sort((a, b) => a - b), 'litery idą od najciemniejszej');
});
test('pędzel przechodzi przez szew, a zmiana w pracy to same wiersze, których dotknął', () => {
  const st = zestaw(T.kafelZ(obraz(32, 32, 4, 3, 0), 32, 32, { id: 'deski', nazwa: 'Deski' })), po = szkic(st, (s) => { const z = T.znakBarwy(s, 'deski', '#FF0000'); T.maluj(s, 'deski', [[31, 5, z], [32, 5, z], [-1, 5, z], [3, 32, z], [3, -1, z]]); }).nowy, l = roznica(st, po), k = po.kafle[0], z = Object.entries(k.barwy).find(([, b]) => b === '#ff0000')[0];
  assert.deepEqual([k.px['05'][31], k.px['05'][0], k.px['00'][3], k.px['31'][3]], [z, z, z, z]); assert.deepEqual(l.map((q) => q.s.join('/')).sort(), ['kafle/0/barwy/' + z, 'kafle/0/px/00', 'kafle/0/px/05', 'kafle/0/px/31']); assert.deepEqual(zastosuj(st, l), po);
  assert.equal(szkic(st, (s) => { T.maluj(s, 'deski', [[2, 2, s.kafle[0].px['02'][2]]]); }).nowy, st, 'ten sam piksel nie jest krokiem');
});
test('dwie ręce na jednym kaflu sumują się wierszami', () => {
  const st = zestaw(T.kafelZ(obraz(32, 32, 4, 3, 0), 32, 32, { id: 'a', nazwa: 'A' })), rusz = (y, z) => roznica(st, szkic(st, (s) => { T.maluj(s, 'a', [[4, y, z]]); }).nowy), x = zastosuj(zastosuj(st, rusz(3, 'd')), rusz(9, 'c')); assert.equal(x.kafle[0].px['03'][4], 'd'); assert.equal(x.kafle[0].px['09'][4], 'c');
});
test('odmiana bierze barwy wzoru, a swoje dokłada; zmiana barwy we wzorze przemalowuje obie; w świecie stoi zawsze ta sama', () => {
  const w = T.kafelZ(obraz(32, 32, 3, 5, 0), 32, 32, { id: 'mur', nazwa: 'Mur' }), st = zestaw(w, { id: 'mur-2', nazwa: 'Mur 2', odmiana: 'mur', w: 32, h: 32, barwy: { z: '#010203' }, px: { ...w.px, '00': 'z' + w.px['00'].slice(1) } });
  assert.deepEqual(T.barwyKafla(st, st.kafle[1]), { ...w.barwy, z: '#010203' }); assert.deepEqual(T.odmianyZ(st, 'mur'), ['mur', 'mur-2']); assert.deepEqual(T.odmianyZ(st, 'mur-2'), ['mur', 'mur-2']);
  const po = szkic(st, (s) => { s.kafle[0].barwy.a = '#abcdef'; }).nowy; assert.ok([...T.piksele(po, po.kafle[1])].join().includes('171,205,239,255'));
  const l = Array.from({ length: 4000 }, (_, i) => T.los3(i % 50 - 25, Math.floor(i / 50) - 40, 3)); assert.ok(l.every((v) => v >= 0 && v < 1)); const p = l.filter((v) => v < 0.5).length / l.length; assert.ok(p > 0.46 && p < 0.54, 'pół na pół, a było ' + p); assert.equal(T.los3(7, -3, 2), T.los3(7, -3, 2)); assert.ok(Array.from({ length: 49 }, (_, i) => Math.abs(l[i] - l[i + 1])).filter((d) => d < 0.02).length < 8, 'sąsiednie miejsca nie idą rządkiem');
});
test('gra dostaje tylko zmienione warstwy; duży kafel zajmuje kilka; nowy kafel mówi, żeby zbudować tablicę od nowa', async () => {
  let st = zestaw(T.kafelZ(obraz(32, 32, 3, 1), 32, 32, { id: 'a', nazwa: 'A' }), T.kafelZ(obraz(64, 64, 5, 2), 64, 64, { id: 'mur', nazwa: 'Mur' }), T.kafelZ(obraz(24, 40, 5, 4), 24, 40, { id: 'plomien', nazwa: 'Płomień' })); const na = [], tu = [];
  const praca = { get stan() { return st; }, na: (f) => { na.push(f); f(st, { start: true }); }, tu: (x) => tu.push(x) }, jk = { praca: async (o) => { assert.deepEqual(o, { scena: 'x', czyta: ['tekstury/1'] }); return praca; } }, zmien = (f) => { st = zam(szkic(st, f).nowy); na.forEach((g) => g(st, { moja: false })); };
  const t = await T.tekstury({ scena: 'x', jk }), bylo = []; t.naZmiane((nry, inne) => bylo.push([nry, inne])); assert.deepEqual([t.ile, t.nr('a'), t.nr('mur'), t.nr('mur', 1, 1), t.nr('mur', 3, 2), t.nr('plomien', 0, 1), t.nr('nie ma')], [7, 0, 1, 4, 2, 6, -1]);
  const cale = T.piksele(st, st.kafle[1]), war = (nr) => t.warstwy.subarray(nr * 4096, nr * 4096 + 4096); for (let y = 0; y < 32; y++) assert.deepEqual(Buffer.from(war(4).subarray(y * 128, y * 128 + 128)), Buffer.from(cale.subarray(((y + 32) * 64 + 32) * 4, ((y + 32) * 64 + 64) * 4)), 'prawa dolna ćwiartka, wiersz ' + y);
  assert.ok(war(6).subarray(8 * 128).every((v) => v === 0), 'poza obrazkiem jest pusto'); zmien((s) => { T.maluj(s, 'a', [[0, 0, 'b'], [1, 0, 'a']]); }); assert.deepEqual(bylo, [[[0], false]]); zmien((s) => { s.nazwa = 'inaczej'; }); assert.equal(bylo.length, 1, 'nazwa zestawu gry nie obchodzi');
  zmien((s) => { s.kafle.unshift(JSON.parse(JSON.stringify({ ...s.kafle[0], id: 'nowy' }))); }); assert.equal(bylo[1][1], true); assert.equal(t.nr('a'), 1); assert.equal(t.warstwy.length, 8 * 4096); t.patrze('mur'); t.patrze('mur'); assert.deepEqual(tu, [{ kafel: 'mur', gra: true }]);
});
test('klatki: pierwsza to sam kafel, następne malują jego barwami, a z chwili wychodzi u każdego ta sama', async () => {
  const w = T.kafelZ(obraz(16, 16, 3, 5, 0), 16, 16, { id: 'lawa', nazwa: 'Lawa' }), kl = (id, ziarno) => ({ id, nazwa: id, klatkaZ: 'lawa', w: 16, h: 16, px: Object.fromEntries(Object.entries(w.px).map(([y, t]) => [y, [...t].map((_, i) => 'abc'[(i * ziarno + +y) % 3]).join('')])) }), st = zestaw({ id: 'a', nazwa: 'A', w: 32, h: 32, barwy: { a: '#101010' }, px: {} }, { ...w, tempo: 100 }, kl('lawa-k2', 5), kl('lawa-k3', 7));
  for (const id of ['lawa', 'lawa-k2', 'lawa-k3']) { assert.deepEqual(T.klatkiZ(st, id), ['lawa', 'lawa-k2', 'lawa-k3']); assert.equal(T.pierwszaZ(st, id), 'lawa'); assert.equal(T.tempoZ(st, id), 100); assert.deepEqual(T.odmianyZ(st, id), ['lawa']); }
  assert.deepEqual([0, 99, 100, 250, 300, 1e9 + 100].map((ms) => T.klatkaW(st, 'lawa', ms)), ['lawa', 'lawa', 'lawa-k2', 'lawa-k3', 'lawa', 'lawa-k3']); assert.equal(T.klatkaW(st, 'a', 500), 'a'); assert.deepEqual(T.klatkiZ(st, 'nie ma'), []); assert.equal(T.tempoZ(st, 'a'), T.TEMPO);
  assert.deepEqual(T.barwyKafla(st, st.kafle[2]), w.barwy); const po = szkic(st, (s) => { T.maluj(s, 'lawa-k2', [[0, 0, T.znakBarwy(s, 'lawa-k2', '#FF8800')]]); }).nowy; assert.ok(Object.values(po.kafle[1].barwy).includes('#ff8800'), 'nowa barwa klatki staje w palecie kafla'); assert.equal(po.kafle[2].barwy, undefined); assert.deepEqual([...T.piksele(po, po.kafle[2]).slice(0, 4)], [255, 136, 0, 255]);
  const bez = zestaw(st.kafle[2]); assert.deepEqual(T.klatkiZ(bez, 'lawa-k2'), ['lawa-k2'], 'klatka, której kafel ktoś usunął, jest zwykłym kaflem'); assert.deepEqual(T.malujaBarwami(st, 'lawa').map((k) => k.id), ['lawa', 'lawa-k2', 'lawa-k3']); assert.equal(T.czyjaBarwa(st, st.kafle[3], 'a').id, 'lawa');
  let teraz = 0; const t = await T.tekstury({ jk: { praca: async () => ({ stan: st, na() {}, tu() {}, teraz: () => teraz }) } }); assert.equal(t.klatka('lawa', 250), t.nr('lawa-k3')); teraz = 100; assert.equal(t.klatka('lawa'), t.nr('lawa-k2')); assert.equal(t.ruch(t.nr('lawa')), t.nr('lawa-k2')); assert.equal(t.ruch(t.nr('a')), t.nr('a')); assert.equal(t.ruch(99), 99);
  const THREE = { DataArrayTexture: class { constructor(d) { this.image = { data: d }; } dispose() {} } }, tab = T.tablica(THREE, t), m = {}, a = {}; T.oblep(THREE, m, tab, { kafel: t.nr('lawa') }); T.oblep(THREE, a, tab, { kafel: t.nr('a') }); const nry = () => [...tab.materialy].map((u) => u.tkW.value); tab.zegar(); assert.deepEqual(nry(), [t.nr('lawa-k2'), t.nr('a')]); tab.zegar(200); assert.deepEqual(nry(), [t.nr('lawa-k3'), t.nr('a')]); tab.zegar(300); assert.deepEqual(nry(), [t.nr('lawa'), t.nr('a')], 'kółko się zamyka');
});
test('klatka może stać dłużej, a ruch iść tam i z powrotem albo wstecz; czasy z GIF-a składają się w takt', () => {
  const kl = (n, x = {}) => ({ id: 'a' + (n ? '-k' + (n + 1) : ''), w: 1, h: 1, px: {}, ...(n ? { klatkaZ: 'a' } : { tempo: 100 }), ...x }), jak = (...l) => { const st = { bok: 32, kafle: l }; return [T.taktyZ(st, 'a'), T.taktyZ(Object.freeze(st), 'a')].map((t) => t.map((i) => (i === 'a' ? 1 : +i.slice(3))).join('')); };
  assert.deepEqual(jak(kl(0), kl(1), kl(2)), ['123', '123']); assert.deepEqual(jak(kl(0, { trwa: 3 }), kl(1), kl(2)), ['11123', '11123']); assert.deepEqual(jak(kl(0, { ruch: 'wahadlo', trwa: 2 }), kl(1), kl(2, { trwa: 2 })), ['1123' + '32', '1123' + '32']); assert.deepEqual(jak(kl(0, { ruch: 'wstecz' }), kl(1, { trwa: 2 })), ['221', '221']); assert.deepEqual(jak(kl(0, { ruch: 'wahadlo' }), kl(1)), ['12', '12']);
  assert.deepEqual(T.taktZ([500, 50, 50, 50]), { tempo: 50, trwa: [10, 1, 1, 1] }); assert.deepEqual(T.taktZ([100, 100]), { tempo: 100, trwa: [1, 1] }); assert.deepEqual(T.taktZ([30, 50]), { tempo: 20, trwa: [2, 3] }); assert.deepEqual(T.taktZ([20, 30000]), { tempo: 300, trwa: [1, 100] }); assert.deepEqual(T.taktZ([0, 0]), { tempo: 100, trwa: [1, 1] });
});
test('zestaw wielkości gry mieści się w zwykłym zapisie pracy, a mapa bibliotek zna moduł', () => {
  const st = zestaw(...Array.from({ length: 34 }, (_, i) => T.kafelZ(obraz(32, 32, 9, i + 1), 32, 32, { id: 'kafel-' + i, nazwa: 'Kafel ' + i }))); assert.ok(JSON.stringify(st).length < 60000, String(JSON.stringify(st).length)); assert.deepEqual(bibliotekiDla("import { tekstury } from 'jaskinia/tekstury';"), { 'jaskinia/tekstury': '/jaskinia/tekstury.mjs' });
  const html = readFileSync(new URL('../public/narzedzia/tekstury/guest.html', import.meta.url), 'utf8'), bierze = /import \{([^}]+)\} from 'jaskinia\/tekstury'/.exec(html)[1].split(',').map((x) => x.trim()); assert.deepEqual(bierze.filter((n) => !(n in T)), []);
});
test('wypukłość: płaskie patrzy prosto, a brzeg kafla zna sąsiada z drugiej strony', () => {
  const n = T.normalne(new Uint8Array(16).fill(5), 4, 4); assert.deepEqual([...n.subarray(0, 4)], [127, 127, 255, 255]); const w = new Uint8Array(16); w[3] = 15; const m = T.normalne(w, 4, 4); assert.ok(m[0] > 200, 'piksel 0 widzi górkę w ostatniej kolumnie'); assert.deepEqual([...T.wypuklosc(zestaw({ id: 'a', w: 2, h: 1, px: {}, wys: { '00': '0f' } }), { id: 'a', w: 2, h: 1, wys: { '00': '0f' } })], [0, 15]);
});
