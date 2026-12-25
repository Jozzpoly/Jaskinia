// Rzeczy położone na Starcie (twarz/przestrzen/polozone.mjs, 24 XII 2026): co wolno położyć, jak wchodzi do danych obu stanów i co zostaje po zdjęciu.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as PO from '../twarz/przestrzen/polozone.mjs';
import { scalZRaportem } from '../twarz/przestrzen/stan.mjs';
import { wzor, WZORY } from '../twarz/przestrzen/uklady.mjs';

const ID = 'abcdefghijklmnopqrstuvwxyz', K1 = 'd:aaaa1111', K2 = 'd:bbbb2222';
const PROJ = [['p1', 100], ['p2', 10], ['p3', 1000]].map(([id, n]) => ({ id, nazwa: id.toUpperCase(), rodzina: 'x', zycie: null, miary: { a28: n, a90: n * 2, c: n * 3, br: 1 } })), DANE = { rzeczy: PROJ, rodziny: [{ id: 'x', nazwa: 'X' }], bezRodziny: '' };

test('PO1. wpis z domu przechodzi tylko w kształcie, który twarz umie otworzyć; adres, który przeglądarka by wykonała, odpada', () => {
  assert.deepEqual(PO.czystyWpis({ r: 'okno', okno: 'rozmowa', obce: 1 }), { r: 'okno', okno: 'rozmowa' });
  assert.deepEqual(PO.czystyWpis({ r: 'rzecz', id: ID, k: 'siedlisko', n: '  Praca\n' }), { r: 'rzecz', id: ID, k: 'siedlisko', n: 'Praca' });
  for (const zly of [null, [], { r: 'okno', okno: '<img>' }, { r: 'rzecz', id: 'x', k: 'gosc' }, { r: 'link', url: 'javascript:alert(1)' }, { r: 'link', url: 'data:text/html,x' }, { r: 'link', url: '//obcy.example/x' }, { r: 'gra', repo: '../x' }, { r: 'notatka', tekst: ' \n ' }, { r: 'cos' }]) assert.equal(PO.czystyWpis(zly), null, JSON.stringify(zly));
  assert.equal(PO.czystyWpis({ r: 'link', url: '/rzecz/' + ID }).url, '/rzecz/' + ID); assert.equal(PO.czystyWpis({ r: 'notatka', tekst: 'a\r\nb', ton: 9 }).tekst, 'a\nb'); assert.equal(PO.czystyWpis({ r: 'notatka', tekst: 'a', ton: 9 }).ton, undefined);
  assert.equal(PO.czystyWpis({ r: 'notatka', tekst: 'x'.repeat(9000) }).tekst.length, PO.NAJDLUZSZA_KARTECZKA);
});
test('PO2. wklejony sam adres to link, a tekst z adresem w środku to karteczka', () => {
  assert.equal(PO.wpisZTekstu(' https://example.org/a ').r, 'link'); assert.equal(PO.wpisZTekstu('zobacz https://example.org/a').r, 'notatka'); assert.equal(PO.wpisZTekstu('   '), null); assert.equal(PO.nazwaLinku('https://www.example.org/a/b'), 'example.org · b');
});
test('PO3. położone wchodzą do danych obok projektów, luzem, z wagą środkowego projektu; zdjętych nie ma', () => {
  let R = PO.polozW({ v: 1, miara: 'c' }, K1, { r: 'okno', okno: 'rozmowa' }); R = PO.polozW(R, K2, { r: 'notatka', tekst: 'pierwszy wiersz\ndrugi' }); R = PO.zdejmijZ(R, ['p2']);
  const d = PO.zPolozonymi(DANE, R, (w) => (w.r === 'okno' ? { nazwa: 'Rozmowa', glif: 't_rozmowa' } : {}));
  assert.deepEqual(d.rzeczy.map((r) => r.nazwa), ['P1', 'P3', 'Rozmowa', 'pierwszy wiersz']); assert.deepEqual(d.rzeczy.slice(2).map((r) => r.rodzina), ['', '']); assert.equal(d.rzeczy[2].miary.c, 300); assert.equal(d.rzeczy[3].miary.c, 150);
  assert.equal(PO.zPolozonymi(DANE, { v: 1 }), DANE, 'bez położonych i zdjętych dane idą nietknięte');
});
test('PO4. zdjęcie położonej rzeczy sprząta po niej wszystko, a projekt pamięta swoje miejsce i rodzinę', () => {
  const R = { v: 1, dodane: { [K1]: { r: 'okno', okno: 'rozmowa' } }, rodziny: { [K1]: 'x', p1: 'y' }, wagi: { [K1]: 2, p1: 3 }, wierzch: [K1, 'p1'], spod: [K1] }, po = PO.zdejmijZ(R, [K1, 'p1']);
  assert.deepEqual(po, { v: 1, ukryte: { p1: 1 }, rodziny: { p1: 'y' }, wagi: { p1: 3 }, wierzch: ['p1'] }); assert.deepEqual(PO.oddajW(po, ['p1']), { v: 1, rodziny: { p1: 'y' }, wagi: { p1: 3 }, wierzch: ['p1'] });
});
test('PO5. dwa urządzenia kładą naraz: zostają obie rzeczy', () => {
  const baza = { uklad: { v: 1, miejsca: {}, grupy: [] }, regula: { v: 1 } }, z = (k) => ({ ...baza, regula: PO.polozW({ v: 1 }, k, { r: 'okno', okno: 'rozmowa' }) }), { dokument, ustapione } = scalZRaportem(baza, z(K1), z(K2));
  assert.deepEqual(Object.keys(dokument.regula.dodane).sort(), [K1, K2]); assert.equal(ustapione.reszta.length, 0);
});
test('PO6. „Pusty pulpit” zdejmuje wszystkie projekty i nic nie zabiera z danych; inne wzory niosą to, co położone', () => {
  const rzeczy = PO.zPolozonymi(DANE, { dodane: { [K1]: { r: 'okno', okno: 'rozmowa' } } }).rzeczy, u = wzor('pusty', { rzeczy, okno: { w: 1200, h: 800 }, regula: { v: 1, dodane: { [K1]: { r: 'okno', okno: 'rozmowa' } }, nazwy: { x: 'Moja' } } });
  assert.deepEqual(u.regula.ukryte, { p1: 1, p2: 1, p3: 1 }); assert.equal(u.regula.dodane, undefined); assert.equal(u.t, 0); assert.deepEqual(u.regula.nazwy, { x: 'Moja' }); assert.ok(WZORY.some(([k]) => k === 'pusty'));
  assert.ok(wzor('siatka', { rzeczy, okno: { w: 1200, h: 800 }, regula: { v: 1, dodane: { [K1]: { r: 'okno', okno: 'rozmowa' } } } }).regula.dodane[K1]);
});
test('teczka: zabiera z pulpitu to, co w niej leży, i oddaje; jedna rzecz w jednej teczce, teczka w teczce nie; z domu wchodzi tylko spis identyfikatorów', () => {
  const { polozW, zPolozonymi, zdejmijZ, czystyWpis, doTeczki, zTeczki, wTeczce, NAJWIECEJ_W_TECZCE } = PO, P = (n) => String(n).repeat(26).slice(0, 26), dane = { rzeczy: ['a', 'b', 'c', 'd'].map((x) => ({ id: P(x), nazwa: 'P' + x, rodzina: 'f', miary: { a28: 4 } })) }, id = (r) => r.rzeczy.map((x) => x.id[0] === 'd' && x.id[1] === ':' ? x.id : x.id[0]).join(' ');
  let R = polozW({ v: 1 }, 'd:teczka1', { r: 'teczka', n: 'Gry', w: [P('a'), P('b'), P('b'), 'zly id', 7, null, 'd:karta00'] }); R = polozW(R, 'd:karta00', { r: 'notatka', tekst: 'w środku' }); R = polozW(R, 'd:teczka2', { r: 'teczka', w: [P('a'), P('c'), 'd:teczka1'] });
  assert.deepEqual(R.dodane['d:teczka1'].w, [P('a'), P('b'), 'd:karta00']); const z = zPolozonymi(dane, R); assert.equal(id(z), 'd d:teczka1 d:teczka2'); const [t1, t2] = z.rzeczy.slice(1); assert.deepEqual(t1.zawartosc.map((x) => x.nazwa), ['Pa', 'Pb', 'w środku']); assert.deepEqual(t2.zawartosc.map((x) => x.nazwa), ['Pc']); assert.equal(t1.nazwa, 'Gry'); assert.equal(t2.nazwa, 'Teczka');
  const R2 = doTeczki(R, [P('d'), 'd:teczka1', P('b')], 'd:teczka2'); assert.deepEqual(wTeczce(R2, 'd:teczka1'), [P('a'), 'd:karta00']); assert.deepEqual(wTeczce(R2, 'd:teczka2'), [P('a'), P('c'), 'd:teczka1', P('d'), P('b')]); assert.equal(id(zPolozonymi(dane, R2)), 'd:teczka1 d:teczka2'); assert.equal(doTeczki(R, [P('a')], 'd:karta00'), R); assert.equal(doTeczki(R, ['d:teczka1'], 'd:teczka2'), R);
  assert.equal(id(zPolozonymi(dane, zTeczki(R2, [P('a'), P('b')]))), 'a b d:teczka1 d:teczka2');
  const R3 = zdejmijZ(R, ['d:teczka1']); assert.deepEqual(Object.keys(R3.dodane), ['d:teczka2']); assert.deepEqual(R3.ukryte, { [P('a')]: 1, [P('b')]: 1 }); assert.deepEqual(R3.dodane['d:teczka2'].w, [P('c')]); assert.equal(id(zPolozonymi(dane, R3)), 'd d:teczka2');
  assert.equal(id(zPolozonymi(dane, zdejmijZ(R, [P('d')]))), 'd:teczka1 d:teczka2'); assert.equal(czystyWpis({ r: 'teczka', w: Array.from({ length: 500 }, (_, i) => 'd:' + String(i).padStart(8, '0')) }).w.length, NAJWIECEJ_W_TECZCE); for (const w of [null, 'x', {}, [{}]]) assert.deepEqual(czystyWpis({ r: 'teczka', w }).w, []);
});

test('pulpit na pulpicie (25 XII): wpis niesie tylko, w którą zakładkę się wchodzi, i nazwę na wypadek, gdy jej jeszcze nie ma', () => {
  assert.deepEqual(PO.czystyWpis({ r: 'pulpit', p: 'u6kejz9lc0', n: 'Części', L: { wins: {} }, moja: '' }), { r: 'pulpit', p: 'u6kejz9lc0', n: 'Części' });
  for (const p of ['', '__proto__', 'a'.repeat(60), '<b>', null, 7]) assert.equal(PO.czystyWpis({ r: 'pulpit', p }), null, String(p));
  const regula = PO.polozW({ v: 1, tylko: {} }, 'd:abcdef12', { r: 'pulpit', p: 'u6kejz9lc0', n: 'Części' }), d = PO.zPolozonymi({ rzeczy: [], rodziny: [] }, regula, () => ({ nazwa: 'Części' }));
  assert.equal(d.rzeczy.length, 1); assert.equal(d.rzeczy[0].dodane.p, 'u6kejz9lc0');
  // do teczki wchodzi i z niej wychodzi jak każda rzecz, bo teczka pyta tylko o to, czy ktoś jest teczką
  const zT = PO.polozW(regula, 'd:teczka01', { r: 'teczka', w: [] }), w = PO.doTeczki(zT, ['d:abcdef12'], 'd:teczka01'); assert.deepEqual(w.dodane['d:teczka01'].w, ['d:abcdef12']); assert.equal(PO.zTeczki(w, ['d:abcdef12']).dodane['d:teczka01'].w.length, 0);
});
