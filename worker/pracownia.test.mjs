// Sprawdziany Pracowni (public/pracownia/, 8 XII 2026, Opus czatu): układ okien jak w Blenderze (uklad.mjs) i dane
// z Miejsca (dane.mjs). Każdy sprawdzian mówi, czyje słowo pilnuje (jego 100%: rundy/2026-12-08-odzyskanie-zrozumienia/
// sto-procent.md we wspólnej pamięci agentów).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../public/pracownia/uklad.mjs';
import { zbudujDane, kiedyLudzko, swiezosc, sumaDni } from '../public/pracownia/dane.mjs';

const R = { x: 0, y: 0, w: 1000, h: 600 };
const jedno = (rodzaj = 'pusty') => ({ id: 'u1', nazwa: 'Test', start: 'przeglad', drzewo: { okno: U.noweOkno(rodzaj) }, plywajace: [], pelne: null });

test('R13 „to ja decyduję co przedstawia takie okno”: podział obok i pod spodem bez limitu, każde okno ma swój rodzaj', () => {
  let u = jedno('sciana');
  const [a] = U.oknaUkladu(u);
  u = U.podziel(u, a.id, 'obok', U.noweOkno('karta'));
  const [, b] = U.oknaUkladu(u);
  u = U.podziel(u, b.id, 'pod', U.noweOkno('lista'));
  assert.deepEqual(U.oknaUkladu(u).map((o) => o.rodzaj), ['sciana', 'karta', 'lista']);
  for (let i = 0; i < 40; i++) u = U.podziel(u, U.oknaUkladu(u)[0].id, i % 2 ? 'obok' : 'pod'); // 50 okien na 40 calach (13 X)
  assert.equal(U.oknaUkladu(u).length, 43);
  const { okna, szczeliny } = U.prostokaty(u.drzewo, R);
  assert.equal(okna.length, 43);
  assert.equal(szczeliny.length, 42);
  for (const o of okna) assert.ok(o.w >= 0 && o.h >= 0 && o.x >= 0 && o.y >= 0 && o.x + o.w <= 1000 && o.y + o.h <= 600);
  u = U.zmienOkno(u, a.id, { rodzaj: 'nie-ma-takiego' });
  assert.equal(U.znajdzOkno(u, a.id).rodzaj, 'pusty');
});

test('prostokąty: dwa okna obok dzielą szerokość ze szczeliną, udział trzyma najmniejszy rozmiar, szczelina z wskaźnika daje udział', () => {
  let u = jedno('sciana');
  u = U.podziel(u, U.oknaUkladu(u)[0].id, 'obok', U.noweOkno('karta'));
  let { okna, szczeliny } = U.prostokaty(u.drzewo, R);
  assert.deepEqual(okna.map(({ x, w }) => [x, w]), [[0, 498], [502, 498]]);
  assert.deepEqual({ x: szczeliny[0].x, w: szczeliny[0].w, h: szczeliny[0].h }, { x: 498, w: 4, h: 600 });
  u = U.ustawUdzial(u, '', 0.001);
  ({ okna } = U.prostokaty(u.drzewo, R));
  assert.equal(okna[0].w, U.MIN.w); // nie mniej niż najmniejsze okno
  const s = U.prostokaty(u.drzewo, R).szczeliny[0];
  assert.ok(Math.abs(U.udzialZWskaznika(s, 300, 10) - 298 / 996) < 1e-9);
});

test('zamknięcie: sąsiad bierze miejsce; ostatnie okno nie znika, tylko staje się puste (stara: „wyjęcie odmawia, gdy okno jest jedyne”)', () => {
  let u = jedno('sciana');
  const a = U.oknaUkladu(u)[0];
  u = U.podziel(u, a.id, 'obok', U.noweOkno('karta'));
  u = U.zamknij(u, a.id);
  assert.deepEqual(U.oknaUkladu(u).map((o) => o.rodzaj), ['karta']);
  assert.ok(u.drzewo.okno);
  const ost = U.oknaUkladu(u)[0];
  u = U.zamknij(u, ost.id);
  assert.equal(U.oknaUkladu(u).length, 1);
  assert.equal(U.oknaUkladu(u)[0].rodzaj, 'pusty');
});

test('R3 „na cały ekran (…) a pozniej to odsunąć”: cały obszar i z powrotem; zamknięte okno na całym obszarze zdejmuje pełny', () => {
  let u = jedno('sciana');
  u = U.podziel(u, U.oknaUkladu(u)[0].id, 'obok', U.noweOkno('swiat'));
  const g = U.oknaUkladu(u)[1];
  u = U.pelne(u, g.id);
  assert.equal(u.pelne, g.id);
  u = U.pelne(u, g.id);
  assert.equal(u.pelne, null);
  u = U.zamknij(U.pelne(u, g.id), g.id);
  assert.equal(u.pelne, null);
});

test('wyjmij i wstaw: okno idzie na wolne miejsce z prostokątem i wraca do drzewa; zamiana miejscami dwóch okien', () => {
  let u = jedno('sciana');
  const a = U.oknaUkladu(u)[0];
  u = U.podziel(u, a.id, 'obok', U.noweOkno('karta'));
  const b = U.oknaUkladu(u)[1];
  u = U.podziel(u, b.id, 'pod', U.noweOkno('lista'));
  const c = U.oknaUkladu(u)[2];
  u = U.zamien(u, a.id, c.id);
  assert.deepEqual(U.oknaDrzewa(u.drzewo).map((o) => o.rodzaj), ['lista', 'karta', 'sciana']);
  u = U.wyjmij(u, b.id, { x: 10, y: 20, w: 300, h: 200 });
  assert.deepEqual(U.oknaDrzewa(u.drzewo).map((o) => o.rodzaj), ['lista', 'sciana']);
  assert.deepEqual(u.plywajace.map((p) => [p.okno.rodzaj, p.rect]), [['karta', { x: 10, y: 20, w: 300, h: 200 }]]);
  u = U.przesunPlywajace(u, b.id, { x: 50, y: 60, w: 400, h: 300 });
  assert.deepEqual(u.plywajace[0].rect, { x: 50, y: 60, w: 400, h: 300 });
  u = U.wstaw(u, b.id, c.id);
  assert.equal(u.plywajace.length, 0);
  assert.deepEqual(U.oknaDrzewa(u.drzewo).map((o) => o.rodzaj), ['lista', 'karta', 'sciana']);
  const jedyny = jedno('karta');
  assert.equal(U.wyjmij(jedyny, U.oknaUkladu(jedyny)[0].id, { x: 0, y: 0, w: 1, h: 1 }), jedyny);
});

test('R11 „wziąść default (…) skopiować, nazwać swoim (…) z możliwoscią powrotu do defaultu”: powiel daje nowe id okien, przywróć wraca do startowego', () => {
  const s = U.ukladStartowy('granie');
  assert.equal(s.nazwa, 'Granie');
  assert.deepEqual(U.oknaUkladu(s).map((o) => o.rodzaj), ['lista', 'karta', 'swiat']);
  const k = U.powiel(s, 'Moje granie');
  assert.equal(k.nazwa, 'Moje granie');
  assert.notEqual(k.id, s.id);
  const ids = new Set(U.oknaUkladu(s).map((o) => o.id));
  assert.ok(U.oknaUkladu(k).every((o) => !ids.has(o.id)));
  const zepsuty = U.zamknij(U.zamknij(k, U.oknaUkladu(k)[0].id), U.oknaUkladu(k)[1].id);
  assert.equal(U.oknaUkladu(zepsuty).length, 1);
  const wrocony = U.przywrocStartowy(zepsuty);
  assert.equal(wrocony.id, k.id);
  assert.equal(wrocony.nazwa, 'Moje granie');
  assert.deepEqual(U.oknaUkladu(wrocony).map((o) => o.rodzaj), ['lista', 'karta', 'swiat']);
});

test('S4 „młotek leży tam, gdzie leżał”: stół przechodzi przez JSON bez zmian, a zepsuty zapis wraca do startowych zamiast psuć stronę', () => {
  const stol = U.naprawStol({ uklady: [U.ukladStartowy('przeglad'), U.ukladStartowy('statystyki')], aktywny: null });
  stol.aktywny = stol.uklady[1].id;
  const znowu = U.naprawStol(JSON.parse(JSON.stringify(stol)));
  assert.deepEqual(znowu, stol);
  assert.equal(U.naprawStol(null).uklady.length, Object.keys(U.STARTOWE).length);
  const zepsuty = U.naprawStol({ uklady: [{ nazwa: '', drzewo: { podzial: 'obok', udzial: 'x', a: { okno: { id: 'z', rodzaj: 'czary' } }, b: { okno: { id: 'z', rodzaj: 'lista' } } }, plywajace: [{ okno: { rodzaj: 'karta' }, rect: { x: 1 } }], pelne: 'nie-ma' }] });
  const u = zepsuty.uklady[0];
  assert.equal(u.nazwa, 'Układ');
  assert.equal(u.drzewo.udzial, 0.5);
  assert.deepEqual(U.oknaUkladu(u).map((o) => o.rodzaj), ['pusty', 'lista']);
  assert.notEqual(U.oknaUkladu(u)[0].id, U.oknaUkladu(u)[1].id); // dwa okna nie dzielą identyfikatora
  assert.equal(u.plywajace.length, 0);
  assert.equal(u.pelne, null);
});

test('dane z Miejsca: repo/1 w projekty z życiem, grą i gałęziami; najżywsze pierwsze; odłożone i GitHub jako gra odpadają', () => {
  const spis = { akt: 3600, rzeczy: [
    { id: 'f1', rodzaj: 'rodzina/1', cechy: { nazwa: 'Maszyny i pojazdy', znak: 'maszyny' } },
    { id: 'r1', rodzaj: 'repo/1', cechy: { nazwa: 'JV-Box3D-Web-experiment', ladna_nazwa: 'JV Web', tozsamosc: 'Jozz Vehicle w przeglądarce.', zycie: 'stygnące', ostatni_push: '2026-11-20T10:00:00Z', commity: '2024', galezie: 4, strona: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/', rodzina: 'f1', aktywnosc: { dni: { '2026-11-20': 5 } }, pr_liczby: { razem: 9, otwarte: 1, scalone: 7 }, jezyki: [['JavaScript', 0.9]] } },
    { id: 'r2', rodzaj: 'repo/1', cechy: { nazwa: 'planet-matter-lab', zycie: 'żywe', ostatni_push: '2026-12-08T01:00:00Z', commity: 1040, strona: 'https://github.com/Jozzpoly/planet-matter-lab', rodzina: 'nie-ma' } },
    { id: 'r3', rodzaj: 'repo/1', odlozone: true, cechy: { nazwa: 'stare' } },
    { id: 'g1', rodzaj: 'galaz/1', cechy: { repo: 'r1', nazwa: 'main', kiedy: '2026-11-20T10:00:00Z', domyslna: true } },
    { id: 'g2', rodzaj: 'galaz/1', cechy: { repo: 'r1', nazwa: 'preview/owner-control', kiedy: '2026-11-25T10:00:00Z', przed: 91 } },
  ] };
  const d = zbudujDane(spis);
  assert.equal(d.akt, 3600);
  assert.deepEqual(d.projekty.map((p) => p.tytul), ['planet-matter-lab', 'JV Web']);
  const jv = d.projekty[1];
  assert.equal(jv.gra, 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/');
  assert.equal(jv.commity, 2024);
  assert.equal(jv.rodzina, 'f1');
  assert.deepEqual(jv.galezie.map((g) => g.nazwa), ['preview/owner-control', 'main']);
  assert.equal(jv.galezie[0].przed, 91);
  assert.deepEqual(jv.pr, { razem: 9, otwarte: 1, scalone: 7 });
  assert.deepEqual(jv.jezyki, [{ nazwa: 'JavaScript', udzial: 0.9 }]);
  const pm = d.projekty[0];
  assert.equal(pm.gra, null); // strona na GitHubie to kod, nie gra
  assert.equal(pm.rodzina, null);
  assert.equal(zbudujDane(null).projekty.length, 0);
});

test('czas po ludzku, świeżość i suma dni', () => {
  const t = Date.parse('2026-12-08T03:00:00Z');
  assert.equal(kiedyLudzko(t - 30 * 1000, t), 'przed chwilą');
  assert.equal(kiedyLudzko(t - 3 * 3600 * 1000, t), '3 godz. temu');
  assert.equal(kiedyLudzko(t - 86400 * 1000, t), 'wczoraj');
  assert.equal(kiedyLudzko(t - 60 * 86400 * 1000, t), '2 mies. temu');
  assert.equal(kiedyLudzko(0, t), '');
  assert.equal(swiezosc(t, t), 1);
  assert.equal(swiezosc(t - 200 * 86400000, t), 0);
  const m = sumaDni([{ dni: { '2026-12-01': 2, zle: 9 } }, { dni: { '2026-12-01': '3', '2026-12-02': 1 } }]);
  assert.deepEqual([...m], [['2026-12-01', 5], ['2026-12-02', 1]]);
});

test('R3 dwuklik „aby zajmował 90% ekranu”: nowe okno od razu na wolnym miejscu, z drzewem bez zmian', () => {
  const u = U.ukladStartowy('przeglad');
  const k = U.noweOkno('karta', { przypiete: 'p1' });
  const z = U.dodajPlywajace(u, k, { x: 50, y: 30, w: 900, h: 540 });
  assert.equal(z.drzewo, u.drzewo);
  assert.deepEqual(z.plywajace.map((p) => [p.okno.przypiete, p.rect]), [['p1', { x: 50, y: 30, w: 900, h: 540 }]]);
  assert.equal(U.zamknij(z, k.id).plywajace.length, 0);
});

test('K9 „To mnie uwiera”: rodzaj Uwagi jest znany układowi i przechodzi przez zapis', () => {
  assert.ok(U.RODZAJE.includes('uwagi'));
  let u = U.dodajPlywajace(U.ukladStartowy('przeglad'), U.noweOkno('uwagi', { chwila: { kiedy: '2026-12-08T03:51:03Z', uklad: 'Przegląd' }, szkic: 'za cienka szczelina' }), { x: 10, y: 10, w: 400, h: 300 });
  u = U.naprawUklad(JSON.parse(JSON.stringify(u)));
  const w = u.plywajace[0].okno;
  assert.equal(w.rodzaj, 'uwagi');
  assert.equal(w.szkic, 'za cienka szczelina');
  assert.equal(w.chwila.uklad, 'Przegląd');
});

test('karteczki (R19): zapis z pamięci przeglądarki odsiewa obce wpisy, pierwsza linia nazywa karteczkę, a po ułożeniu siatki żadna nie zostaje na karcie', async () => {
  const K = await import('../public/pracownia/karteczki.mjs');
  assert.deepEqual(K.naprawKarteczki(null), {});
  assert.deepEqual(K.naprawKarteczki({ karteczki: { 'n:abcd12': { tekst: 'Test notatka. pozdro od Jozza :>', kiedy: 5 }, 'zle': { tekst: 'x' }, 'n:ab': { tekst: 'za krótki id' }, 'n:efgh34': { tekst: 7 } } }),
    { 'n:abcd12': { tekst: 'Test notatka. pozdro od Jozza :>', kiedy: 5 } });
  assert.equal(K.naprawKarteczki({ karteczki: { 'n:aaaa11': { tekst: 'x'.repeat(30000) } } })['n:aaaa11'].tekst.length, 20000);
  assert.equal(K.jestIdKarteczki('n:abcd12'), true);
  assert.equal(K.jestIdKarteczki('vcb6yy23c54jdjr0mrry8pfp8t'), false); // id projektu
  assert.equal(K.pierwszaLinia('\n  \n  Zakupy na jutro \n mleko'), 'Zakupy na jutro');
  assert.equal(K.pierwszaLinia(''), '…');
  const karty = [{ id: 'a', x: 0, y: 0, w: 232, h: 138 }, { id: 'b', x: 250, y: 0, w: 232, h: 138 }];
  const kartki = [
    { id: 'n:dol111', x: 300, y: 100, w: 210, h: 150 }, // na karcie b
    { id: 'n:gora11', x: 10, y: -20, w: 210, h: 150 },  // na karcie a, wyżej
    { id: 'n:wolna1', x: 900, y: 0, w: 210, h: 150 },   // obok wszystkiego: zostaje
  ];
  const bok = K.karteczkiNaBok(karty, kartki);
  assert.deepEqual(bok.map((r) => [r.id, r.x, r.y]), [['n:gora11', 542, 0], ['n:dol111', 542, 174]]);
  assert.deepEqual(K.karteczkiNaBok([], kartki), []);
});
