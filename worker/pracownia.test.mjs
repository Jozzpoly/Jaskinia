// Sprawdziany Pracowni (public/pracownia/, 8 XII 2026, Opus czatu): układ okien jak w Blenderze (uklad.mjs) i dane
// z Miejsca (dane.mjs). Każdy sprawdzian mówi, czyje słowo pilnuje (jego 100%: rundy/2026-12-08-odzyskanie-zrozumienia/
// sto-procent.md we wspólnej pamięci agentów).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../public/pracownia/uklad.mjs';
import { zapiszKompozycje, odtworzKompozycje } from '../public/pracownia/uklad-widoku.mjs';
import { obszarPrywatnyId, wybierzWidokPracowni } from '../public/pracownia/pamiec.mjs';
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

test('R5 „zamknąć z buttonem minimalistycznym (…) który odtwarza te okno do czasu przed zamknięciem, jak panele boczne w blenderze”: zwinięte okno wraca obok tych samych sąsiadów, po tej samej stronie i z tym samym udziałem', () => {
  // A | (B / C), A ma 30% szerokości, B ma 60% wysokości prawej kolumny
  const A = U.noweOkno('lista'), B = U.noweOkno('karta', { przypiete: 'p1' }), C = U.noweOkno('swiat', { adres: 'https://x.test/', projekt: 'p2' });
  const u0 = { id: 'u1', nazwa: 'T', start: null, drzewo: { podzial: 'obok', udzial: 0.3, a: { okno: A }, b: { podzial: 'pod', udzial: 0.6, a: { okno: B }, b: { okno: C } } }, plywajace: [], pelne: null };
  // zwinięcie A: zostaje B / C, a A czeka w zwiniętych z miejscem
  const u1 = U.zwin(u0, A.id);
  assert.deepEqual(U.oknaDrzewa(u1.drzewo).map((o) => o.id), [B.id, C.id]);
  assert.deepEqual(u1.zwiniete.map((z) => [z.okno.id, z.miejsce.podzial, z.miejsce.przed, z.miejsce.udzial, z.miejsce.sasiedzi]), [[A.id, 'obok', true, 0.3, [B.id, C.id]]]);
  assert.deepEqual(U.rozwin(u1, A.id).drzewo, u0.drzewo); // co do udziału
  assert.deepEqual(U.rozwin(u1, A.id).zwiniete, []);
  // zwinięcie C (dół prawej kolumny) i powrót pod B ze stanem gry
  const u2 = U.zwin(u0, C.id);
  assert.deepEqual(U.oknaDrzewa(u2.drzewo).map((o) => o.id), [A.id, B.id]);
  const u3 = U.rozwin(u2, C.id);
  assert.deepEqual(u3.drzewo, u0.drzewo);
  assert.equal(U.znajdzOkno(u3, C.id).adres, 'https://x.test/');
  // sąsiad w międzyczasie podzielony: C wraca pod B w jego nowym miejscu, nic nie ginie
  const D = U.noweOkno('puls');
  const u4 = U.rozwin(U.podziel(u2, B.id, 'obok', D), C.id);
  assert.deepEqual(U.oknaDrzewa(u4.drzewo).map((o) => o.id).sort(), [A.id, B.id, C.id, D.id].sort());
  // sąsiadów już nie ma: okno wraca obok pierwszego okna drzewa
  const u5 = U.rozwin(U.zamknij(U.zamknij(U.zwin(u0, A.id), C.id), B.id), A.id);
  assert.equal(U.oknaDrzewa(u5.drzewo).some((o) => o.id === A.id), true);
  // jedyne okno się nie zwija, zapomnij usuwa guzik, pełny obszar zwiniętego okna gaśnie
  const jedno = { id: 'u2', nazwa: 'J', start: null, drzewo: { okno: U.noweOkno('sciana') }, plywajace: [], pelne: null };
  assert.equal(U.zwin(jedno, jedno.drzewo.okno.id), jedno);
  assert.deepEqual(U.zapomnij(u1, A.id).zwiniete, []);
  assert.equal(U.zwin({ ...u0, pelne: B.id }, B.id).pelne, null);
});

test('R5: zwinięte okna przeżywają zapis (JSON i naprawa), a kopia układu dostaje nowe id także w zwiniętych i ich sąsiadach', () => {
  const A = U.noweOkno('lista'), B = U.noweOkno('karta');
  const u0 = { id: 'u1', nazwa: 'T', start: null, drzewo: { podzial: 'obok', udzial: 0.25, a: { okno: A }, b: { okno: B } }, plywajace: [], pelne: null };
  const u1 = U.zwin(u0, A.id);
  const z = U.naprawUklad(JSON.parse(JSON.stringify(u1)));
  assert.deepEqual(z.zwiniete, u1.zwiniete);
  assert.deepEqual(U.rozwin(z, A.id).drzewo, u0.drzewo);
  // śmieci w zapisie: zły wpis odpada, wpis bez miejsca zostaje (wraca obok pierwszego okna)
  const zle = U.naprawUklad({ ...JSON.parse(JSON.stringify(u1)), zwiniete: [null, { okno: { id: 'o-x', rodzaj: 'puls' }, miejsce: { udzial: 'zle' } }, ...u1.zwiniete] });
  assert.deepEqual(zle.zwiniete.map((x) => [x.okno.id, !!x.miejsce]), [['o-x', false], [A.id, true]]);
  assert.equal(U.oknaDrzewa(U.rozwin(zle, 'o-x').drzewo).some((o) => o.id === 'o-x'), true);
  // kopia: nowe id wszędzie, a zwinięte w kopii wraca obok kopii sąsiada
  const k = U.powiel(u1);
  const kopiaB = U.oknaDrzewa(k.drzewo)[0].id, kopiaA = k.zwiniete[0].okno.id;
  assert.notEqual(kopiaB, B.id); assert.notEqual(kopiaA, A.id);
  assert.deepEqual(k.zwiniete[0].miejsce.sasiedzi, [kopiaB]);
  assert.deepEqual(U.oknaDrzewa(U.rozwin(k, kopiaA).drzewo).map((o) => o.id), [kopiaA, kopiaB]);
});

test('G7 „link tysiąca przestał działać (…) tylko dzięki jaskini”: sposób sprawdzenia gry zależy od adresu', async () => {
  const { jakSprawdzicGre } = await import('../public/pracownia/dane.mjs');
  assert.deepEqual(jakSprawdzicGre('https://jozzpoly.github.io/Combat-Lab/'), { adres: 'https://jozzpoly.github.io/Combat-Lab/', tryb: 'cors', prawda: true });
  assert.equal(jakSprawdzicGre('https://jozzpoly.github.io/Combat-Lab').adres, 'https://jozzpoly.github.io/Combat-Lab/'); // bez przekierowania 301
  assert.equal(jakSprawdzicGre('https://jozzpoly.github.io/x/index.html').adres, 'https://jozzpoly.github.io/x/index.html');
  assert.deepEqual(jakSprawdzicGre('https://tysiac-the-game.jozzpoly.workers.dev/'), { adres: 'https://tysiac-the-game.jozzpoly.workers.dev/', tryb: 'no-cors', prawda: false });
  assert.deepEqual(jakSprawdzicGre('/gosc/abc/'), { adres: 'https://jaskinia.jozzpoly.workers.dev/gosc/abc/', tryb: 'same-origin', prawda: true });
  assert.equal(jakSprawdzicGre('http://example.com/'), null);
  assert.equal(jakSprawdzicGre(''), null);
});


test('FM1a: zapisuje zakładki, podziały i proporcje okien; nie wynosi treści prywatnych pól', () => {
  const ekran = { szer: 1200, wys: 800 };
  const tab = U.ukladStartowy('przeglad');
  const gra = U.noweOkno('swiat', { projekt: 'projekt-abc', adres: 'https://gra.example/', sekret: 'nie zapisuj' });
  const notatki = U.noweOkno('notatki', { tekst: 'PRYWATNA_NOTATKA', szkic: 'PRYWATNY_SZKIC' });
  const uwagi = U.noweOkno('uwagi', { chwila: 'chwila-lokalna', szkic: 'PRYWATNY_SZKIC_UWAGI' });
  const pierwsze = U.oknaDrzewa(tab.drzewo)[0];
  let zmieniony = U.podziel(tab, pierwsze.id, 'obok', gra, { udzial: 0.42 });
  zmieniony = U.dodajPlywajace(zmieniony, notatki, { x: 120, y: 80, w: 400, h: 240 });
  zmieniony = U.dodajPlywajace(zmieniony, uwagi, { x: 600, y: 120, w: 400, h: 240 });
  const stol = { wersja: 1, uklady: [zmieniony], aktywny: zmieniony.id };

  const zapis = zapiszKompozycje(stol, ekran);
  assert.equal(zapis.ok, true, JSON.stringify(zapis));
  assert.equal(zapis.wartosc.v, 1);
  assert.equal(zapis.wartosc.aktywny, zmieniony.id);
  const calosc = JSON.stringify(zapis.wartosc);
  for (const prywatne of ['PRYWATNA_NOTATKA', 'PRYWATNY_SZKIC', 'PRYWATNY_SZKIC_UWAGI', 'chwila-lokalna', 'https://gra.example/', 'nie zapisuj']) {
    assert.equal(calosc.includes(prywatne), false, prywatne + ' nie może trafić do wspólnego widoku');
  }
  const graZapisana = U.oknaUkladu(zapis.wartosc.uklady[0]).find((o) => o.id === gra.id);
  assert.deepEqual([graZapisana.rodzaj, graZapisana.projekt], ['swiat', 'projekt-abc']);
  assert.equal(graZapisana.adres, undefined);
  assert.equal(stol.uklady[0].plywajace.find((p) => p.okno.id === notatki.id).okno.tekst, 'PRYWATNA_NOTATKA',
    'adapter nie mutuje lokalnego stołu');

  const odtworzony = odtworzKompozycje(zapis.wartosc, { szer: 600, wys: 400 }, {
    adresProjektu: (id) => id === 'projekt-abc' ? '/gosc/projekt-abc/' : null,
  });
  assert.equal(odtworzony.ok, true, JSON.stringify(odtworzony));
  const okna = U.oknaUkladu(odtworzony.stol.uklady[0]);
  const graOdtworzona = okna.find((o) => o.id === gra.id);
  assert.equal(graOdtworzona.adres, '/gosc/projekt-abc/');
  const notatkiOdtworzone = okna.find((o) => o.id === notatki.id);
  assert.equal(notatkiOdtworzone.tekst, undefined, 'zdalny widok nie niesie tekstu notatek');
  const odtworzonyLokalnie = odtworzKompozycje(zapis.wartosc, { szer: 600, wys: 400 }, { stanLokalny: stol });
  assert.equal(odtworzonyLokalnie.ok, true);
  const notatkaLokalna = U.oknaUkladu(odtworzonyLokalnie.stol.uklady[0]).find((o) => o.id === notatki.id);
  assert.equal(notatkaLokalna.tekst, 'PRYWATNA_NOTATKA', 'ten sam sprzęt odzyskuje swój prywatny szkic z lokalnego źródła');
  const plywajaceNotatki = odtworzony.stol.uklady[0].plywajace.find((p) => p.okno.id === notatki.id);
  assert.deepEqual(plywajaceNotatki.rect, { x: 60, y: 40, w: 200, h: 120 });
  assert.equal(odtworzony.stol.aktywny, stol.aktywny);
});

test('FM1a: kompozycja o nieznanej wersji lub błędnym wymiarze nie jest odtwarzana jako nowy układ', () => {
  const tab = U.ukladStartowy('przeglad');
  const stol = { wersja: 1, uklady: [tab], aktywny: tab.id };
  assert.deepEqual(zapiszKompozycje(stol, { szer: 0, wys: 800 }), { ok: false, powod: 'brak-wymiarow-ekranu' });
  assert.deepEqual(odtworzKompozycje({ ...stol, v: 2 }, { szer: 1000, wys: 800 }),
    { ok: false, powod: 'nieznana-lub-bledna-kompozycja' });
  const zly = { v: 1, aktywny: tab.id, uklady: [{ id: tab.id, nazwa: tab.nazwa, drzewo: null, plywajace: [] }] };
  assert.deepEqual(odtworzKompozycje(zly, { szer: 1000, wys: 800 }),
    { ok: false, powod: 'bledne-drzewo' });
});


test('FM1a: zapis prywatnej Pracowni wymaga jednego jawnego obszaru właściciela', () => {
  const id = '0123456789abcdefghjkmnpqrs';
  assert.equal(obszarPrywatnyId({ obszary: [{ id, nazwa: 'Twoja Jaskinia', glowny: false }] }), id);
  assert.equal(obszarPrywatnyId({ obszary: [{ id, nazwa: 'Twoja Jaskinia', glowny: true }] }), null);
  assert.equal(obszarPrywatnyId({ obszary: [{ id: null, nazwa: 'Twoja Jaskinia', glowny: true }] }), null);
  assert.equal(obszarPrywatnyId({ obszary: [
    { id, nazwa: 'Twoja Jaskinia', glowny: false },
    { id: '1123456789abcdefghjkmnpqrs', nazwa: 'Twoja Jaskinia', glowny: false },
  ] }), null, 'niejednoznaczność nie wybiera losowego obszaru');
  assert.equal(obszarPrywatnyId({ obszary: [{ id, nazwa: 'Jaskinia', glowny: false }] }), null);
});

test('FM1a: Pracownia rozpoznaje wyłącznie swój widok z dokładnym markerem', () => {
  const widok = (id, opis, utworzono, odlozone = false) => ({
    id, rodzaj: 'widok/1', utworzono, odlozone, cechy: { nazwa: 'Pracownia', opis },
  });
  const inne = widok('inny', 'czyjaś prywatna rzecz', '2026-12-01T00:00:00.000Z');
  const staryMarker = widok('marker-stary', 'Frame Maker Studio', '2026-12-02T00:00:00.000Z');
  const odlozony = widok('odlozony', 'frame-maker-pracownia/1', '2026-12-03T00:00:00.000Z', true);
  const najstarszy = widok('pracownia-a', 'frame-maker-pracownia/1', '2026-12-04T00:00:00.000Z');
  const nowszy = widok('pracownia-b', 'frame-maker-pracownia/1', '2026-12-05T00:00:00.000Z');
  assert.equal(wybierzWidokPracowni([inne, staryMarker, odlozony, nowszy, najstarszy]).id, 'pracownia-a');
  assert.equal(wybierzWidokPracowni([inne, staryMarker, odlozony]), null);
});
