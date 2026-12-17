// Pamięć pracy narzędzia w oknie (public/pamiec-okna.mjs) i jej umowa w gospodarzu (remember, restore):
//   PO1: umowa: zapowiedź w hi, jawna odmowa bez pamięci, wynik z at, restore raz na uruchomienie strony;
//   PO2: rozmiar i kształt liczymy sami: Bloby, bufory, teksty, pętle, dziury w tablicach, głębokość;
//   PO3: kto co dostaje: własny zapis okna, nowe okno ostatni tego narzędzia, nigdy cudzy (także przy tej samej nazwie);
//   PO4: wyścigi: ostatni stan wygrywa, spłukanie bez await, dwie karty z tym samym oknem, spóźniona stara strona;
//   PO5: "Zacznij od czysta" z cofnięciem; PO6: odmowy pamięci przeglądarki i sprzątanie.
// Prawdziwe IndexedDB (z Blobami, przeładowaniem i zamknięciem karty) sprawdza ręka w przeglądarce, nie ten plik.
import test from 'node:test';
import assert from 'node:assert/strict';
import { utworzGospodarzaOkna } from '../public/gospodarz-okna.mjs';
import { utworzPamiecOkien, zmierzStan, wybierzZapis, doUsuniecia } from '../public/pamiec-okna.mjs';

const R1 = 'a'.repeat(26), R2 = 'b'.repeat(26);
const okno = (id, rzecz = R1, nazwa = 'GIF Maker') => ({ id, gosc: { id: rzecz, nazwa, umowa: 'okno/2' }, ramka: null });

/* skład o tych samych trzech poleceniach co IndexedDB; klonuje jak ona i trzyma kolejność zleceń */
function skladWPamieci({ opoznienie = 0 } = {}) {
  const opisy = new Map(), stany = new Map();
  const s = { opisy_: opisy, stany_: stany, zlecone: 0, blad: null, kolej: Promise.resolve() };
  const wKolei = (fn) => { const p = s.kolej.then(async () => { if (opoznienie) await new Promise((r) => setTimeout(r, opoznienie)); return fn(); }); s.kolej = p.catch(() => {}); return p; };
  s.zapisz = ({ stany: st = [], opisy: op = [], usun = [], usunStany = [] }) => {
    s.zlecone++;
    const kopie = st.map(([k, v]) => [k, structuredClone(v)]), blad = s.blad && s.blad();
    return wKolei(() => {
      if (blad) throw blad;
      for (const [k, v] of kopie) stany.set(k, v);
      for (const o of op) opisy.set(o.klucz, { ...o });
      for (const k of usun) { opisy.delete(k); stany.delete(k); }
      for (const k of usunStany) stany.delete(k);
    });
  };
  s.opisy = (rzecz) => wKolei(() => [...opisy.values()].filter((o) => !rzecz || o.rzecz === rzecz).map((o) => ({ ...o })));
  s.stan = (k) => wKolei(() => (stany.has(k) ? structuredClone(stany.get(k)) : undefined));
  return s;
}
const sesjaKarty = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };
let zegar = Date.parse('2026-12-16T01:00:00Z');
const teraz = () => (zegar += 10);
// odstępy między zapisami bez czekania; samo sprzątanie po pierwszym zapisie sprawdza PO6
const strona = (sklad, sesja = null, opcje = {}) => utworzPamiecOkien({ sklad, sesja, teraz, zaChwile: (fn, ms) => (ms < 5000 ? setTimeout(fn, 0) : 0), ...opcje });
const gospodarz = (pamiec, opcje = {}) => utworzGospodarzaOkna({ pokolenie: 2, umie: ['look'], wolnoSiedlisko: false, pamiec, ...opcje });
const powiedz = async (g, o, m) => { const odp = []; await g.obsluzWiadomosc(o, { jaskinia: 1, ...m }, (w) => odp.push(w)); return odp; };

test('PO1. umowa okna: zapowiedź, jawna odmowa, wynik z at i restore raz na uruchomienie strony', async () => {
  const bez = gospodarz(null, { umie: ['look', 'remember'] });
  assert.deepEqual(bez.powitaj(okno('w1')).umie, ['look'], 'twarz bez pamięci jej nie zapowiada');
  const [odmowa] = await powiedz(bez, okno('w1'), { type: 'remember', id: 1, state: { v: 1 } });
  assert.equal(odmowa.ok, false); assert.equal(odmowa.id, 1); assert.match(odmowa.error, /nie pamięta/);
  assert.equal(await bez.przypomnij(okno('w1'), 1, () => assert.fail('nic do wysłania')), false);

  const g = gospodarz(strona(skladWPamieci())), o = okno('w1');
  assert.deepEqual(g.powitaj(o).umie, ['look', 'remember']);
  const doOkna = [];
  assert.equal(await g.przypomnij(o, 1, (w) => doOkna.push(w)), false, 'gdy nic nie ma, nie idzie nic');
  const [w] = await powiedz(g, o, { type: 'remember', id: 'x7', state: { v: 1, klatki: 34 } });
  assert.equal(w.ok, true); assert.equal(w.id, 'x7'); assert.match(w.data.at, /^2026-12-16T/);
  const [bezPola] = await powiedz(g, o, { type: 'remember', id: 8 });
  assert.equal(bezPola.ok, false); assert.match(bezPola.error, /state/);
  assert.deepEqual(await powiedz(g, o, { type: 'remember', state: { v: 1, klatki: 35 } }), [], 'bez id zapis jest, odpowiedzi nie ma');
  // powitanie dwa razy w jednym uruchomieniu: restore raz; następne uruchomienie: znowu raz
  await Promise.all([g.przypomnij(o, 2, (x) => doOkna.push(x)), g.przypomnij(o, 2, (x) => doOkna.push(x))]);
  assert.equal(doOkna.length, 1); assert.equal(doOkna[0].type, 'restore'); assert.deepEqual(doOkna[0].state, { v: 1, klatki: 35 }); assert.match(doOkna[0].at, /^2026/);
  await g.przypomnij(o, 3, (x) => doOkna.push(x)); assert.equal(doOkna.length, 2);
  // okno bez rzeczy gościa (zwykły adres) nie dostaje ani pamięci, ani cudzego stanu
  const obce = { id: 'w1', gosc: null };
  assert.equal((await powiedz(g, obce, { type: 'remember', id: 2, state: {} }))[0].ok, false);
  assert.equal(await g.przypomnij(obce, 1, () => assert.fail('cudzy stan')), false);
});

test('PO1b. ręka szybsza niż pamięć: gdy narzędzie już coś zapamiętało, stary stan nie przychodzi na wierzch', async () => {
  const sklad = skladWPamieci({ opoznienie: 15 });
  await strona(sklad).zapisz(okno('w1'), { v: 1, stare: true });
  const g = gospodarz(strona(sklad)), o = okno('w1'), doOkna = [];
  const czeka = g.przypomnij(o, 1, (w) => doOkna.push(w));
  const [w] = await powiedz(g, o, { type: 'remember', id: 1, state: { v: 1, nowe: true } });
  assert.equal(w.ok, true); assert.equal(await czeka, false); assert.deepEqual(doOkna, []);
});

test('PO2. rozmiar i kształt: Bloby, bufory, teksty i pułapki na pętlę', () => {
  const L = { limit: 1000, czesci: 500 };
  assert.equal(zmierzStan({ v: 1, a: 'x'.repeat(100), b: [1, 2, null, true] }, L).ok, true);
  assert.equal(zmierzStan({ klatki: [new Blob(['x'.repeat(600)]), new Blob(['x'.repeat(600)])] }, L).powod, 'rozmiar', 'Bloby liczą się razem');
  const jeden = new Blob(['x'.repeat(600)]);
  assert.equal(zmierzStan({ a: jeden, b: jeden }, L).ok, true, 'ten sam Blob liczy się raz');
  assert.equal(zmierzStan(new Uint8Array(new ArrayBuffer(5000), 0, 1), L).powod, 'rozmiar', 'widok niesie cały bufor');
  assert.equal(zmierzStan('ż'.repeat(600), L).powod, 'rozmiar', 'znak spoza Latin-1 waży dwa bajty');
  assert.equal(zmierzStan('x'.repeat(600), L).ok, true);
  assert.equal(zmierzStan({ ['k'.repeat(2000)]: 1 }, L).powod, 'rozmiar', 'nazwa pola też waży');
  assert.equal(zmierzStan(new Map([['a', new Set(['y'.repeat(2000)])]]), L).powod, 'rozmiar');
  const zNazwa = [1]; zNazwa.schowane = 'x'.repeat(2000);
  assert.equal(zmierzStan(zNazwa, L).powod, 'rozmiar', 'pole z nazwą na tablicy');
  assert.equal(zmierzStan(2n ** 5000n, L).powod, 'rozmiar');
  const petla = { v: 1 }; petla.ja = petla; assert.equal(zmierzStan(petla, L).ok, true);
  const t0 = performance.now();
  assert.equal(zmierzStan(new Array(4294967295)).powod, 'czesci', 'pusta tablica o długości 4 miliardów');
  let gleboki = {}; for (let i = 0; i < 200000; i++) gleboki = { g: gleboki };
  assert.equal(zmierzStan(gleboki).ok, true, 'głębokość nie przepełnia stosu');
  assert.equal(zmierzStan(Array.from({ length: 2000 }, () => new Array(1000).fill(0))).powod, 'czesci');
  assert.ok(performance.now() - t0 < 3000, 'liczenie nie zawiesza strony');
  assert.match(zmierzStan(new ArrayBuffer(65 * 1024 * 1024)).error, /64 MiB.*poprzedni zapis zostaje/);
});

test('PO2b. za duży stan dostaje odmowę, a poprzedni zapis zostaje', async () => {
  const sklad = skladWPamieci(), p = strona(sklad, null, { limit: 2000 });
  await p.zapisz(okno('w1'), { v: 1, dobry: true });
  const w = await p.zapisz(okno('w1'), { v: 1, b: new Blob(['x'.repeat(5000)]) });
  assert.equal(w.ok, false); assert.match(w.error, /poprzedni zapis zostaje/);
  assert.deepEqual((await strona(sklad).wczytaj(okno('w1'))).state, { v: 1, dobry: true });
});

test('PO3. własny zapis okna, nowe okno dostaje ostatni tego narzędzia, cudzego nie dostaje nikt', async () => {
  const sklad = skladWPamieci(), p = strona(sklad);
  await p.zapisz(okno('w1'), { kto: 'w1' });
  await p.zapisz(okno('w2'), { kto: 'w2' });
  await p.zapisz(okno('w1', R2), { kto: 'inne narzędzie o tej samej nazwie' });
  const q = strona(sklad); // strona po przeładowaniu
  assert.deepEqual((await q.wczytaj(okno('w1'))).state, { kto: 'w1' });
  assert.deepEqual((await q.wczytaj(okno('w2'))).state, { kto: 'w2' });
  assert.deepEqual((await q.wczytaj(okno('w9'))).state, { kto: 'w2' }, 'nowe okno: ostatni zapis tego narzędzia');
  assert.deepEqual((await q.wczytaj(okno('w9', R2))).state, { kto: 'inne narzędzie o tej samej nazwie' });
  assert.equal(await q.wczytaj(okno('w9', 'c'.repeat(26))), null);
  // nowe okno pisze swoje, a zapis okna, z którego wyszło, zostaje
  await q.zapisz(okno('w9'), { kto: 'w9' });
  assert.deepEqual((await strona(sklad).wczytaj(okno('w2'))).state, { kto: 'w2' });
  // null od narzędzia czyści i starsza praca spod niego nie wraca
  await q.zapisz(okno('w9'), null);
  assert.equal(await strona(sklad).wczytaj(okno('w9')), null);
  assert.equal(await strona(sklad).wczytaj(okno('w10')), null, 'ostatnie słowo tego narzędzia to: od czysta');
  assert.deepEqual((await strona(sklad).wczytaj(okno('w1'))).state, { kto: 'w1' }, 'inne okna zostają przy swoim');
});

test('PO4. ostatni stan wygrywa, a spłukanie zleca zapis bez jednego await', async () => {
  const sklad = skladWPamieci({ opoznienie: 5 }), p = strona(sklad);
  const wyniki = [p.zapisz(okno('w1'), { n: 1 })];
  for (let n = 2; n <= 40; n++) wyniki.push(p.zapisz(okno('w1'), { n }));
  assert.equal(sklad.zlecone, 1, 'pierwszy idzie od razu, reszta czeka na swoją kolej');
  p.splucz(); // pagehide: strona znika zaraz po tym wywołaniu
  assert.equal(sklad.zlecone, 2, 'ostatni stan zlecony w tym samym kroku');
  assert.ok((await Promise.all(wyniki)).every((w) => w.ok), 'każde pytanie dostaje odpowiedź');
  assert.equal(sklad.zlecone, 2);
  assert.deepEqual((await strona(sklad).wczytaj(okno('w1'))).state, { n: 40 });
  // zamknięcie jednego okna spłukuje tylko jego
  p.zapisz(okno('w1'), { n: 41 }); p.zapisz(okno('w2'), { n: 1 }); p.zapisz(okno('w2'), { n: 2 });
  const przed = sklad.zlecone; await p.splucz('w2');
  assert.ok(sklad.zlecone > przed); assert.deepEqual((await strona(sklad).wczytaj(okno('w2'))).state, { n: 2 });
  await p.splucz();
});

test('PO4b. dwie karty z tym samym oknem nie nadpisują sobie pracy, a każda po przeładowaniu wraca do swojej', async () => {
  const sklad = skladWPamieci(), sA = sesjaKarty(), sB = sesjaKarty(), o = () => okno('w1');
  await strona(sklad).zapisz(o(), { kto: 'wspólny początek' });
  const A = strona(sklad, sA), B = strona(sklad, sB);
  assert.deepEqual((await A.wczytaj(o())).state, { kto: 'wspólny początek' }); await B.wczytaj(o());
  await A.zapisz(o(), { kto: 'A1' }); await A.splucz(); await B.zapisz(o(), { kto: 'B1' }); await B.splucz();
  A.zapisz(o(), { kto: 'A2' }); await A.splucz(); B.zapisz(o(), { kto: 'B2' }); await B.splucz();
  assert.deepEqual((await strona(sklad, sA).wczytaj(o())).state, { kto: 'A2' });
  assert.deepEqual((await strona(sklad, sB).wczytaj(o())).state, { kto: 'B2' });
  assert.deepEqual((await strona(sklad).wczytaj(o())).state, { kto: 'B2' }, 'nowa karta dostaje najnowszy');
});

test('PO5. "Zacznij od czysta" czyści jedno okno, spóźniona stara strona nie kładzie pracy z powrotem, a cofnięcie ją oddaje', async () => {
  const sklad = skladWPamieci({ opoznienie: 2 }), p = strona(sklad);
  await p.zapisz(okno('w2'), { kto: 'sąsiad' });
  await p.zapisz(okno('w1'), { n: 1 }); p.zapisz(okno('w1'), { n: 2 }); // drugi jeszcze czeka
  const w = await p.wyczysc(okno('w1')); assert.equal(w.ok, true);
  const spozniony = await p.zapisz(okno('w1'), { n: 3 }); assert.equal(spozniony.ok, false); assert.match(spozniony.error, /od nowa/);
  assert.equal(await p.wczytaj(okno('w1')), null);
  assert.equal(await strona(sklad).wczytaj(okno('w1')), null, 'także po przeładowaniu');
  assert.deepEqual((await strona(sklad).wczytaj(okno('w2'))).state, { kto: 'sąsiad' });
  assert.equal((await p.zapisz(okno('w1'), { n: 'nowa praca' })).ok, true, 'nowa strona pisze normalnie');
  assert.equal((await w.cofnij()).ok, true);
  assert.deepEqual((await p.wczytaj(okno('w1'))).state, { n: 2 }, 'wraca też stan, który czekał w kolejce');
  assert.deepEqual((await strona(sklad).wczytaj(okno('w1'))).state, { n: 2 });
  // okno, które tylko pokazuje pracę sąsiada, zaczyna od czysta bez szkody dla sąsiada
  const nowe = strona(sklad); assert.ok(await nowe.wczytaj(okno('w7')));
  const c = await nowe.wyczysc(okno('w7')); assert.equal(await nowe.wczytaj(okno('w7')), null);
  assert.ok(await strona(sklad).wczytaj(okno('w1'))); assert.ok(await strona(sklad).wczytaj(okno('w2')));
  await c.cofnij(); assert.ok(await nowe.wczytaj(okno('w7')));
});

test('PO6. brak miejsca i zepsuta pamięć: uczciwa odmowa, narzędzie żyje, a sprzątanie nie rusza pracy otwartych okien', async () => {
  const pelno = () => Object.assign(new Error('Quota'), { name: 'QuotaExceededError' });
  const sklad = skladWPamieci(), p = strona(sklad);
  sklad.blad = pelno; const w = await p.zapisz(okno('w1'), { n: 1 });
  assert.equal(w.ok, false); assert.match(w.error, /zabrakło miejsca.*zginie/);
  sklad.blad = null; assert.equal((await p.zapisz(okno('w1'), { n: 2 })).ok, true, 'następny zapis próbuje od nowa');
  const zepsuta = gospodarz({ zapisz: async () => { throw new Error('bum'); }, wczytaj: async () => { throw new Error('bum'); } });
  const [odp] = await powiedz(zepsuta, okno('w1'), { type: 'remember', id: 5, state: {} });
  assert.equal(odp.ok, false); assert.match(odp.error, /bum/);
  assert.equal(await zepsuta.przypomnij(okno('w1'), 1, () => assert.fail('nic')), false);
  // raz brak miejsca: stare zapisy zamkniętych okien ustępują i stan wchodzi za drugim razem
  for (let i = 0; i < 4; i++) await strona(sklad).zapisz(okno('zamkniete' + i, R2), { i });
  let razy = 1; sklad.blad = () => (razy-- > 0 ? pelno() : null);
  assert.equal((await p.zapisz(okno('w1'), { n: 3 })).ok, true);
  sklad.blad = null;
  assert.deepEqual([...sklad.opisy_.values()].filter((o) => o.rzecz === R2).map((o) => o.okno), ['zamkniete3'], 'najnowszy zapis narzędzia zostaje zawsze');
});

test('PO6b. co wolno usunąć: kosz po dobie, zamknięte okna ponad trzy, nadmiar ponad wspólną granicę; żywe zostają', () => {
  const t = 1e12, D = 24 * 3600e3, z = (klucz, okno, kiedy, reszta = {}) => ({ klucz, rzecz: R1, okno, kiedy, rozmiar: 10, ...reszta });
  const lista = [z('k1', 'w1', t - 9), z('k2', 'x2', t - 8), z('k3', 'x3', t - 7), z('k4', 'x4', t - 6), z('k5', 'x5', t - 5), z('s', 'w1', t - 99, { zdjety: t - 2 * D }), z('n', 'w1', t - 99, { zdjety: t - 5 })];
  const zyje = (o) => o === 'w1';
  assert.deepEqual(doUsuniecia(lista, { teraz: t, zyje }).sort(), ['k2', 's']);
  assert.deepEqual(doUsuniecia(lista, { teraz: t, zyje, ostro: true }).sort(), ['k2', 'k3', 'k4', 'n', 's'], 'bez miejsca: wszystko prócz najnowszego i żywego okna');
  assert.deepEqual(doUsuniecia(lista, { teraz: t, zyje, limitRazem: 35 }).sort(), ['k2', 'k3', 'k4', 's']);
  assert.deepEqual(doUsuniecia(lista, { teraz: t, zyje, wUzyciu: (k) => k === 'k2' }), ['s']);
  assert.equal(wybierzZapis(lista, { rzecz: R1, okno: 'w1' }).klucz, 'k1');
  assert.equal(wybierzZapis(lista, { rzecz: R1, okno: 'nowe' }).klucz, 'k5');
  assert.equal(wybierzZapis(lista, { rzecz: R2, okno: 'w1' }), null);
});

// Niezależny atak, 17 XII 2026: nowa wersja narzędzia, która inaczej zapisuje pracę, przy pierwszym dotknięciu zdejmowała starą
// (znikała po dobie), a cofnięcie narzędzia już jej nie oddawało. Kontrola: ta sama wersja dalej zdejmuje swój poprzedni zapis.
test('PO7. zapis innej wersji narzędzia zostaje: nowa wersja dostaje go na start i pisze obok, a stara po cofnięciu dostaje swój', async () => {
  const sklad = skladWPamieci(), sesja = sesjaKarty();
  const wWersji = (kod) => ({ ...okno('w1'), kod });
  const A = 'a1'.repeat(32), B = 'b2'.repeat(32);
  let p = strona(sklad, sesja);
  await p.zapisz(wWersji(A), { v: 2, mapa: 'moja wyspa' }); await p.splucz();
  // nowa wersja B: dostaje starą pracę (może ją przeczytać), a gdy zapisze swoją, stara zostaje żywa
  p = strona(sklad, sesja);
  assert.deepEqual((await p.wczytaj(wWersji(B))).state, { v: 2, mapa: 'moja wyspa' });
  await p.zapisz(wWersji(B), { v: 3, scena: 'startowa' }); await p.splucz();
  const zywe = [...sklad.opisy_.values()].filter((o) => !o.zdjety);
  assert.deepEqual(zywe.map((o) => o.kod).sort(), [A, B].sort());
  assert.deepEqual((await strona(sklad, sesja).wczytaj(wWersji(B))).state, { v: 3, scena: 'startowa' }, 'nowa wersja wraca do swojego');
  // cofnięcie narzędzia: stara wersja dostaje swoją pracę, nie zapis, którego nie umie czytać
  assert.deepEqual((await strona(sklad, sesja).wczytaj(wWersji(A))).state, { v: 2, mapa: 'moja wyspa' });
  // kontrola: ta sama wersja zdejmuje swój poprzedni zapis jak dotąd
  p = strona(sklad, sesja);
  await p.wczytaj(wWersji(B)); await p.zapisz(wWersji(B), { v: 3, scena: 'dalej' }); await p.splucz();
  assert.equal([...sklad.opisy_.values()].filter((o) => !o.zdjety && o.kod === B).length, 1);
});
