// Pulpit z rąk do rąk (twarz/jaskinia/59e-pulpit.js, rodzaj pulpit/1 w ziarnach). Opus czatu, 24 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ziarna } from './ziarna.mjs';

const zrodlo = readFileSync(new URL('../twarz/jaskinia/59e-pulpit.js', import.meta.url), 'utf8');
const czyste = zrodlo.slice(zrodlo.indexOf('/* <pulpit-czyste> */'), zrodlo.indexOf('/* </pulpit-czyste> */'));
const P = new Function(czyste + '\nreturn { pulpitProstokaty, pulpitCiecie, pulpitZaDuzy, pulpitCzyste, pulpitGdzie, pulpitUdzialy, pulpitDrzewo, pulpitKolumny, pulpitOdcisk };')();

test('PL1. do domu nie jedzie zapytanie z adresu, znak linku, uśpione okna ani praca, którą ma tylko ta przeglądarka', () => {
  const L = { tree: { t: 'w', id: 'a' }, wins: { a: { type: 'przyrzad', link: { x: 1 }, st: { url: 'https://x.pl/g?token=TAJNE#y', zywa: 'k1', zywaDom: 'd1', zyweGier: {} } }, b: { type: 'karta' } }, floats: [], closed: [{ key: 'q' }], slady: { gra: {} } }, C = P.pulpitCzyste(L), t = JSON.stringify(C);
  assert.ok(!/TAJNE|"zywa"|"link"|"slady"|zyweGier/.test(t)); assert.equal(C.wins.a.st.url, 'https://x.pl/g'); assert.equal(C.wins.a.st.zywaDom, 'd1'); assert.deepEqual(C.closed, []); assert.equal(L.wins.a.st.zywa, 'k1');
});
test('PL2. brakujące szerokości dzielą resztę, procenty znaczą to samo co ułamki, a suma jest całością', () => {
  assert.deepEqual(P.pulpitUdzialy([0.66, undefined]).map((x) => +x.toFixed(2)), [0.66, 0.34]); assert.deepEqual(P.pulpitUdzialy([66, 34]).map((x) => +x.toFixed(2)), [0.66, 0.34]); assert.deepEqual(P.pulpitUdzialy([undefined, undefined, undefined]).map((x) => +x.toFixed(3)), [0.333, 0.333, 0.333]);
  const s = P.pulpitUdzialy([0.9, 0.9, undefined]); assert.ok(Math.abs(s.reduce((a, v) => a + v, 0) - 1) < 1e-9 && s.every((v) => v > 0.05));
});
test('PL3. kolumny pisze się obiektami albo zwykłymi listami nazw; z obu wychodzi to samo drzewo okien', () => {
  const a = P.pulpitKolumny([{ szer: 0.7, okna: [{ okno: 'Gra' }] }, { szer: 0.3, okna: [{ okno: 'Karta projektu' }, { okno: 'Rozmowa' }] }]), b = P.pulpitKolumny([['Gra'], ['Karta projektu', 'Rozmowa']]); assert.deepEqual(b.map((k) => k.okna), a.map((k) => k.okna));
  const d = P.pulpitDrzewo(a, (o) => ({ t: 'w', id: o.okno })); assert.equal(d.d, 'row'); assert.ok(Math.abs(d.r - 0.7) < 1e-9); assert.equal(d.a.id, 'Gra'); assert.deepEqual([d.b.d, d.b.r, d.b.a.id, d.b.b.id], ['col', 0.5, 'Karta projektu', 'Rozmowa']);
  for (const zle of [null, 'Gra', 7, [], [null], [[]], [{ okna: 'x' }], [[7, null]]]) assert.ok(Array.isArray(P.pulpitKolumny(zle)) && P.pulpitKolumny(zle).every((k) => k.okna.length && k.okna.every((o) => o && typeof o === 'object')), JSON.stringify(zle));
});
test('PL4. miejsce okna słowami: agent bez ekranu wie, gdzie co stoi', () => {
  assert.equal(P.pulpitGdzie({ x: 0, y: 0, w: 1, h: 1 }), 'na całym ekranie'); assert.equal(P.pulpitGdzie({ x: 0, y: 0, w: 0.5, h: 1 }), 'z lewej'); assert.equal(P.pulpitGdzie({ x: 0.5, y: 0, w: 0.5, h: 0.5 }), 'z prawej u góry'); assert.equal(P.pulpitGdzie({ x: 0.66, y: 0.6, w: 0.34, h: 0.4 }), 'z prawej u dołu'); assert.equal(P.pulpitGdzie({ x: 0.3, y: 0, w: 0.4, h: 1 }), 'pośrodku');
});
test('PL5. dom zna rodzaj pulpit/1, a jego opis pokazuje agentowi wzór, który twarz umie przeczytać', () => {
  const k = ziarna({ wlasciciel: 'jozz' }).find((z) => z.cechy && z.cechy.dla === 'pulpit/1'); assert.ok(k); assert.equal(k.cechy.cechy.nazwa.wymagana, true); assert.ok(!k.cechy.cechy.kolumny.wymagana);
  const wzor = /np\. (\[\{.*\}\])\. Okno/.exec(k.cechy.cechy.kolumny.opis); assert.ok(wzor); const kol = P.pulpitKolumny(JSON.parse(wzor[1])); assert.deepEqual(kol.map((x) => x.okna.length), [1, 2]);
});
test('PL6. każda nazwa okna, którą opis podaje agentowi, naprawdę jest nazwą okna twarzy', () => {
  const k = ziarna({ wlasciciel: 'jozz' }).find((z) => z.cechy && z.cechy.dla === 'pulpit/1'), nazwy = /nazwa z nagłówka: (.*?), albo nazwa narzędzia/.exec(k.cechy.cechy.kolumny.opis)[1].split(', ');
  const twarz = readdirSync(new URL('../twarz/jaskinia/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL('../twarz/jaskinia/' + f, import.meta.url), 'utf8')).join('\n');
  assert.ok(nazwy.length >= 15); assert.deepEqual(nazwy.filter((n) => !twarz.includes(`name: '${n}'`)), []);
});
test('PL7. ten sam pulpit na drugim komputerze ma ten sam odcisk, choć okna mają inne numery, a narzędzie dopisało coś do swojego stanu; ruszona linia albo inna wersja gry go zmienia', () => {
  const L = (a, b, r = 0.5, st = {}) => ({ tree: { t: 's', d: 'row', r, a: { t: 'w', id: a }, b: { t: 'w', id: b } }, wins: { [a]: { type: 'gra', pin: 'JV', st }, [b]: { type: 'rozmowa', st: { watek: 'x' } } }, floats: [] }), o = P.pulpitOdcisk(L('a', 'b'));
  assert.equal(P.pulpitOdcisk(L('q7', 'q9', 0.501, { zywaDom: 'd', panele: { n: { w: 3 } } })), o); assert.notEqual(P.pulpitOdcisk(L('a', 'b', 0.62)), o); assert.notEqual(P.pulpitOdcisk(L('a', 'b', 0.5, { wersja: 'abc' })), o); assert.ok(o.length > 6); assert.ok(P.pulpitOdcisk({ wins: {} }));
});
test('PL10. okno, które idzie za wyborem, oddane z projektem na pierwszy rzut oka, ma ten sam odcisk co u nadawcy, a przypięte inny', () => {
  const L = (w) => ({ tree: { t: 'w', id: 'a' }, wins: { a: { type: 'karta', st: {}, ...w } }, floats: [] }), idzie = P.pulpitOdcisk(L({ pin: null }));
  assert.equal(P.pulpitOdcisk(L({ pin: 'JV', odbior: 1 })), idzie); assert.notEqual(P.pulpitOdcisk(L({ pin: 'JV' })), idzie);
});
test('PL8. migawka niesie pulpit spod okien: bez karteczek, dopóki nie powie inaczej (także z teczek i z miejsc), adresy bez zapytań, a wejście zostaje nietknięte', () => {
  const L = { tree: null, wins: {}, floats: [], stanowisko: { x: 0.2 }, podloga: { v: 1, d: { uklad: { miejsca: { 'd:kartka1': { x: 1, y: 1 }, 'd:link001': { x: 2, y: 2 } } }, regula: { dodane: { 'd:kartka1': { r: 'notatka', tekst: 'TAJNE' }, 'd:link001': { r: 'link', url: 'https://x.pl/a?k=SEKRET#f' }, 'd:teczka1': { r: 'teczka', w: ['d:kartka1', 'd:link001'] } } } } } };
  const bez = P.pulpitCzyste(L), t = JSON.stringify(bez); assert.ok(!/TAJNE|SEKRET|kartka1|stanowisko/.test(t)); assert.equal(bez.podloga.d.regula.dodane['d:link001'].url, 'https://x.pl/a'); assert.deepEqual(bez.podloga.d.regula.dodane['d:teczka1'].w, ['d:link001']); assert.equal(L.podloga.d.regula.dodane['d:kartka1'].tekst, 'TAJNE');
  assert.match(JSON.stringify(P.pulpitCzyste(L, true)), /TAJNE/);
  assert.equal(P.pulpitCzyste({ wins: {}, floats: [] }).podloga, undefined);
});
test('PL9. odcisk widzi położoną, zdjętą i przeniesioną rzecz, a zwykła zakładka ma odcisk jak dotąd', () => {
  const L = (dodane, x = 100) => ({ tree: null, wins: {}, floats: [], podloga: { v: 1, d: { uklad: { miejsca: { 'd:aaaaaa': { x, y: 10, zrodlo: 'reka' } } }, regula: { dodane } } } }), o = P.pulpitOdcisk(L({ 'd:aaaaaa': { r: 'gra', repo: 'JV' } }));
  assert.equal(P.pulpitOdcisk(L({ 'd:aaaaaa': { r: 'gra', repo: 'JV', n: 'Inna nazwa z chwili' } }, 101)), o); assert.notEqual(P.pulpitOdcisk(L({})), o); assert.notEqual(P.pulpitOdcisk(L({ 'd:aaaaaa': { r: 'gra', repo: 'JV' } }, 400)), o);
  assert.equal(P.pulpitOdcisk({ wins: {}, floats: [] }), P.pulpitOdcisk({ wins: {}, floats: [], stanowisko: { zrobione: { a: 1 } } }));
});
test('PL10. okna z miejscem: procenty jak ułamki, nic nie wystaje; pokrywające ekran stają w drzewie z liniami, inne leżą luzem', () => {
  const R = P.pulpitProstokaty([{ okno: 'Gra', x: 0, y: 0, szer: 65, wys: 100 }, { okno: 'Rozmowa', x: 0.65, y: 0, szer: 0.35, wys: 0.5 }, { okno: 'Spis projektów', x: 0.65, y: 0.5, szer: 0.35, wys: 0.5 }]);
  assert.deepEqual(R[0].r, { x: 0, y: 0, w: 0.65, h: 1 }); const d = P.pulpitCiecie(R, (e) => ({ t: 'w', id: e.o.okno })); assert.equal(d.d, 'row'); assert.ok(Math.abs(d.r - 0.65) < 1e-9); assert.equal(d.b.d, 'col'); assert.equal(d.b.b.id, 'Spis projektów');
  assert.equal(P.pulpitCiecie(P.pulpitProstokaty([{ x: 0.1, y: 0.1, szer: 0.3, wys: 0.3 }]), () => 1), null);
  assert.equal(P.pulpitCiecie(P.pulpitProstokaty([{ x: 0, y: 0, szer: 1, wys: 1 }, { x: 0.2, y: 0.2, szer: 0.3, wys: 0.3 }]), () => 1), null);
  const z = P.pulpitProstokaty([{ x: 0.9, y: 2, szer: 0.5 }, 'słowa', null]); assert.equal(z.length, 1); assert.ok(z[0].r.x + z[0].r.w <= 1 && z[0].r.y + z[0].r.h <= 1);
});
test('PL11. za duży pulpit mówi zdaniem, co zajmuje miejsce', () => {
  assert.equal(P.pulpitZaDuzy({ a: 1 }, 1000), null);
  const z = P.pulpitZaDuzy({ notatki: { n: 'x'.repeat(5000) }, uklad: { L: { wins: {}, podloga: { d: { regula: { dodane: { a: { r: 'link', url: 'y'.repeat(2000) } } } } } } } }, 1000);
  assert.ok(z.za >= 6); assert.match(z.co, /^notatki i karteczki \(6 KB\), rzeczy położone na pulpicie \(1\)/);
});
test('PL12. opis rodzaju pokazuje agentowi przykład okien z miejscem i pulpitu, który da się przeczytać', () => {
  const k = ziarna({ wlasciciel: 'jozz' }).find((z) => z.cechy && z.cechy.dla === 'pulpit/1').cechy.cechy;
  for (const n of ['na_czym', 'dalej', 'zrobione', 'komu', 'pulpit', 'okna']) assert.ok(k[n] && !k[n].wymagana, n);
  const okna = JSON.parse(/kolumny, gdy chcesz wskazać je dokładnie: (\[\{.*?\}\])\. x, y/.exec(k.okna.opis)[1]); assert.equal(P.pulpitProstokaty(okna).length, 3); assert.ok(P.pulpitCiecie(P.pulpitProstokaty(okna), () => ({ t: 'w' })));
});
