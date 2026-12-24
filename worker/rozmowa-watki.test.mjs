// Wątki okna „Rozmowa” (twarz/jaskinia/55c-rozmowa.js): wycinamy kawałek między znacznikami i sprawdzamy w Node, dokąd
// trafia słowo. Powód: 15 XII Jozz pisał do wszystkich, a jego słowo leżało przy GIF Makerze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const plik = readFileSync(new URL('../twarz/jaskinia/55c-rozmowa.js', import.meta.url), 'utf8');
const od = plik.indexOf('/* <rozmowa-watki>'), doK = plik.indexOf('/* </rozmowa-watki> */');
assert.ok(od > 0 && doK > od, 'znaczniki <rozmowa-watki> stoją w pliku');
const { rzZloz, rzKlucz } = new Function(plik.slice(od, doK) + '\nreturn { rzZloz, rzKlucz };')();
let n = 0;
const slowo = (id, dotyczy, inne = {}) => ({ id, utworzono: '2026-12-15T20:' + String(10 + n++).padStart(2, '0') + ':00Z', cechy: { tresc: id, dotyczy, ...inne } });
const mapa = (w) => Object.fromEntries(w.map((x) => [x.k, x.slowa.map((s) => s.id)]));

test('rozmowa „Wszyscy” jest zawsze, także bez słów, i nie dubluje się, gdy słowa przy Jaskini już leżą', () => {
  assert.deepEqual(mapa(rzZloz([], 'dom', [])), { dom: [] });
  assert.deepEqual(mapa(rzZloz([slowo('a', ['dom'])], 'dom', [])), { dom: ['a'] });
  assert.deepEqual(mapa(rzZloz([], null, [])), {}, 'strona bez domu nie udaje rozmowy');
});
test('słowo z tytułem zaczyna wątek, a odpowiedzi na nie (i na odpowiedzi) leżą w tym wątku, nie przy rzeczy', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { watek: 'Palety kolorów' }), slowo('c', ['gif'], { odpowiada_na: 'b' }), slowo('d', ['gif'], { odpowiada_na: 'c' }), slowo('e', ['gif'])], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a', 'e'], 'w:b': ['b', 'c', 'd'], dom: [] });
  assert.equal(w.find((x) => x.k === 'w:b').tytul, 'Palety kolorów');
});
test('wątek założony z cudzego słowa jest osobny i pamięta, z którego wyszedł', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { watek: 'Osobno', odpowiada_na: 'a' }), slowo('c', ['gif'], { odpowiada_na: 'b' })], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a'], 'w:b': ['b', 'c'], dom: [] });
  assert.equal(w.find((x) => x.k === 'w:b').zeSlowa, 'a');
});
test('słowo przy rodzinie ma własną rozmowę niezależnie od kolejności rzeczy; pusty tytuł nie robi wątku', () => {
  assert.equal(rzKlucz(['b', 'a']), rzKlucz(['a', 'b']));
  assert.deepEqual(mapa(rzZloz([slowo('a', ['x', 'y']), slowo('b', ['y', 'x']), slowo('c', ['x'], { watek: '  ' })], 'dom', [])), { 'x+y': ['a', 'b'], x: ['c'], dom: [] });
});
test('miejsce otwarte do pisania istnieje przed pierwszym słowem i ustępuje prawdziwej rozmowie', () => {
  const p = [{ k: 'nowy:1', tytul: 'Nowy', dotyczy: ['gif'], nowy: true }, { k: 'gif', dotyczy: ['gif'] }];
  const w = rzZloz([slowo('a', ['gif'])], 'dom', p);
  assert.deepEqual(mapa(w), { gif: ['a'], dom: [], 'nowy:1': [] });
  assert.equal(w.find((x) => x.k === 'nowy:1').nowy, true);
});
test('reakcja (słowo z reakcja: true) nie stoi w wątku i nie zmienia ostatniego słowa ani nie zakłada rozmowy', () => {
  const w = rzZloz([slowo('a', ['gif']), slowo('b', ['gif'], { odpowiada_na: 'a', reakcja: true, tresc: '👍' }), slowo('c', ['inne'], { reakcja: true })], 'dom', []);
  assert.deepEqual(mapa(w), { gif: ['a'], dom: [] });
});
test('odpowiedź trafia do wątku niezależnie od kolejności czasu; pętla i rodzic spoza listy zostawiają słowo przy rzeczy', () => {
  const korzen = slowo('b', ['gif'], { watek: 'Wątek' });
  const wczesniej = { ...slowo('c', ['gif'], { odpowiada_na: 'b' }), utworzono: '2026-12-15T19:00:00Z' };
  const rowno = { ...slowo('d', ['gif'], { odpowiada_na: 'c' }), utworzono: korzen.utworzono };
  assert.deepEqual(mapa(rzZloz([wczesniej, korzen, rowno], 'dom', [])), { 'w:b': ['c', 'b', 'd'], dom: [] });
  assert.equal(rzZloz([wczesniej, korzen], 'dom', []).find((x) => x.k === 'w:b').tytul, 'Wątek', 'korzeń nazywa wątek, choć odpowiedź była pierwsza');
  const petla = rzZloz([slowo('p', ['gif'], { odpowiada_na: 'q' }), slowo('q', ['gif'], { odpowiada_na: 'p' })], 'dom', []);
  assert.deepEqual(mapa(petla), { gif: ['p', 'q'], dom: [] });
  assert.deepEqual(mapa(rzZloz([slowo('z', ['x'], { odpowiada_na: 'nie-ma' })], 'dom', [])), { x: ['z'], dom: [] });
});
test('zmiana w domu w trakcie czytania nie ginie: po tym czytaniu idzie jeszcze jedno, i tylko jedno', async () => {
  const kod = plik.slice(plik.indexOf('function rzCzytaj'), plik.indexOf('/* who is who'));
  let wolan = 0; const czeka = []; const urle = []; let rysowan = 0;
  const RZ = { slowa: new Map(), doczytane: new Map(), akt: 0, t: 0, wait: null, rysuj: new Set() };
  const rzGet = (u) => { wolan++; urle.push(u); return new Promise((r) => czeka.push(r)); };
  const rzCzytaj = new Function('RZ', 'rzGet', 'hasMiejsce', 'RZ_SPIS', 'RZ_CO_ILE', 't', 'rzRysuj', kod + '\nreturn rzCzytaj;')(RZ, rzGet, () => true, '/api/srodowisko/spis?rodzaj=slowo/1&ile=1000', 1000, (s) => s, () => { rysowan++; });
  rzCzytaj(true);
  rzCzytaj(5500); rzCzytaj(5500); // dwa akty w trakcie
  assert.equal(wolan, 1);
  assert.equal(urle[0], '/api/srodowisko/spis?rodzaj=slowo/1&ile=1000', 'pierwsze czytanie ciągnie pełny spis');
  czeka.shift()({ status: 200, d: { rzeczy: [slowo('s1', ['dom'])], akt: 10, wszystko: true } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(wolan, 2, 'po czytaniu z aktem w trakcie idzie drugie');
  assert.equal(rysowan, 1);
  assert.equal(urle[1], '/api/srodowisko/spis?rodzaj=slowo/1&ile=200&odlozone=razem&po=10', 'kolejne czytanie używa delty po=<akt> z odlozone=razem');
  // pusta delta (akt bez zmian w słowach) NIE wywołuje zbędnego rzRysuj()
  czeka.shift()({ status: 200, d: { rzeczy: [], akt: 12, wszystko: true } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(wolan, 2, 'bez nowego aktu nie ma trzeciego');
  assert.equal(rysowan, 1, 'pusta delta nie przebudowuje okna Rozmowy');
  assert.equal(RZ.akt, 12);

  // kolejna delta dokłada nowe słowo i zdejmuje odłożone
  rzCzytaj(true);
  assert.equal(urle[2], '/api/srodowisko/spis?rodzaj=slowo/1&ile=200&odlozone=razem&po=12');
  czeka.shift()({ status: 200, d: { rzeczy: [{ ...slowo('s1', ['dom']), odlozone: true }, slowo('s2', ['dom'])], akt: 15, wszystko: true } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(rysowan, 2, 'zmienione/odłożone słowa wywołują przerysowanie');
  assert.equal(RZ.slowa.has('s1'), false, 'odłożone słowo znika z mapy');
  assert.equal(RZ.slowa.has('s2'), true, 'nowe słowo trafia do mapy');

  // przepełniona delta (wszystko: false) automatycznie wraca do pełnego odczytu
  rzCzytaj(true);
  czeka.shift()({ status: 200, d: { rzeczy: [slowo('s3', ['dom'])], akt: 300, wszystko: false } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(wolan, 5, 'wszystko: false wymusza pełne odświeżenie');
  assert.equal(urle[4], '/api/srodowisko/spis?rodzaj=slowo/1&ile=1000');
  czeka.shift()({ status: 200, d: { rzeczy: [slowo('s2', ['dom']), slowo('s3', ['dom'])], akt: 300, wszystko: true } });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(RZ.slowa.size, 2);
});
test('słowo położone przy innym słowie (dotyczy[0]) bez odpowiada_na jest odpowiedzią na nie, nie osobną rozmową', () => {
  const w = rzZloz([slowo('a', ['dom']), slowo('b', ['a'])], 'dom', []);
  assert.deepEqual(mapa(w), { dom: ['a', 'b'] });
  assert.deepEqual(mapa(rzZloz([slowo('c', ['c'])], 'dom', [])), { c: ['c'], dom: [] }, 'słowo przy sobie samym nie pętli');
});

const odP = plik.indexOf('/* <rozmowa-przewijanie>'), doP = plik.indexOf('/* </rozmowa-przewijanie> */');
assert.ok(odP > 0 && doP > odP, 'znaczniki <rozmowa-przewijanie> stoją w pliku');
const { rzStanPrzewijania, rzPoRysujKrok, rzPoScrollu } = new Function(plik.slice(odP, doP) + '\nreturn { rzStanPrzewijania, rzPoRysujKrok, rzPoScrollu };')();

test('po F5 seria równoległych rysowań przed rAF nie zrywa przypięcia do dołu', () => {
  const st = rzStanPrzewijania();
  assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 0, blysk: false, wymusDol: true }), true);
  // rzCzytaj zwraca 108 słów — okno jeszcze przed klatką (scrollTop = 0)
  assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 108, blysk: false, wymusDol: false }), true);
  assert.equal(rzPoScrollu(st, { top: 0, height: 26951, clientHeight: 555, czekaNaKlatke: true }), true);
  // równoległe rzUczestnicy / readGuests / askDoor / rzDoczytajNazwy wpadają zanim rAF przewinie
  for (let i = 0; i < 4; i++) {
    assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 108, blysk: false, wymusDol: false }), true, `rysuj #${i + 1} dalej trzyma dół`);
  }
});

test('okno ukryte (clientHeight=0) nie traci przypięcia do dołu, a celowy scroll w górę trzyma historię i zlicza nowe słowa', () => {
  const st = rzStanPrzewijania();
  rzPoRysujKrok(st, { k: 'dom', ile: 100, blysk: false, wymusDol: true });
  assert.equal(rzPoScrollu(st, { top: 0, height: 20000, clientHeight: 0, czekaNaKlatke: false }), true, 'ukryty tok nie zrywa dołu');
  // użytkownik celowo przewija w górę
  assert.equal(rzPoScrollu(st, { top: 8000, height: 20000, clientHeight: 600, czekaNaKlatke: false }), false);
  assert.equal(st.scroll, 8000);
  // dochodzą 3 nowe słowa: nie wyrywa ekranu, podbija licznik nowych pod spodem
  assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 103, blysk: false, wymusDol: false }), false);
  assert.equal(st.nowe, 3);
  // użytkownik zjeżdża na dół — licznik znika, przypięcie wraca
  assert.equal(rzPoScrollu(st, { top: 19380, height: 20000, clientHeight: 600, czekaNaKlatke: false }), true);
  assert.equal(st.nowe, 0);
  assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 104, blysk: false, wymusDol: false }), true);
});

test('skok do konkretnego słowa (blysk) odkleja od dołu, a przełączenie wątku znowu jedzie na dół', () => {
  const st = rzStanPrzewijania();
  rzPoRysujKrok(st, { k: 'dom', ile: 50, blysk: false, wymusDol: true });
  assert.equal(rzPoRysujKrok(st, { k: 'dom', ile: 50, blysk: true, wymusDol: false }), false);
  assert.equal(st.przyDole, false);
  assert.equal(rzPoRysujKrok(st, { k: 'inny', ile: 12, blysk: false, wymusDol: false }), true);
  assert.equal(st.przyDole, true);
});

const odK = plik.indexOf('/* <rozmowa-kanaly>'), doK2 = plik.indexOf('/* </rozmowa-kanaly> */');
assert.ok(odK > 0 && doK2 > odK, 'znaczniki <rozmowa-kanaly> stoją w pliku');
const { rzGrupujKanaly, rzWatkiKanalu, rzMaStarsze } = new Function(plik.slice(odK, doK2) + '\nreturn { rzGrupujKanaly, rzWatkiKanalu, rzMaStarsze };')();

test('kanały (kanal/1) grupują się po kategoriach: bez kategorii najpierw, potem kategorie alfabetycznie, w środku po kolejności i nazwie', () => {
  const watki = [
    { k: 'k1', kanal: { id: 'k1', nazwa: 'Zeta', kategoria: 'Światy', kolejnosc: 2 } },
    { k: 'k2', kanal: { id: 'k2', nazwa: 'Alfa', kategoria: 'Światy', kolejnosc: 1 } },
    { k: 'k3', kanal: { id: 'k3', nazwa: 'Ogólny', kategoria: '' } },
    { k: 'k4', kanal: { id: 'k4', nazwa: 'Budowa', kategoria: 'Dom' } },
    { k: 'p1', kanal: null },
  ];
  const gr = rzGrupujKanaly(watki);
  assert.deepEqual(gr.map((g) => [g.kategoria, g.kanaly.map((x) => x.k)]), [
    ['', ['k3']],
    ['Dom', ['k4']],
    ['Światy', ['k2', 'k1']],
  ]);
});

test('guzik „Załaduj starsze słowa” znika, gdy wszystkie słowa kanału są już na ekranie (druga linia Opusa Code)', () => {
  const str = { wiecej: true, starszeOd: 's50' };
  assert.equal(rzMaStarsze({ strSt: str, ileKanalu: 70, mamy: 70 }), false, 'gdy spis już przyniósł wszystkie 70 słów, guzik nie stoi nad pierwszym');
  assert.equal(rzMaStarsze({ strSt: str, ileKanalu: 70, mamy: 50 }), true, 'gdy brakuje 20 starszych słów, guzik jest widoczny');
  assert.equal(rzMaStarsze({ strSt: { wiecej: false, starszeOd: null }, ileKanalu: 70, mamy: 50 }), false, 'gdy serwer mówi wiecej: false, guzik znika');
  assert.equal(rzMaStarsze({ strSt: str, ileKanalu: null, mamy: 50 }), true, 'bez znanej liczby całkowitej polegamy na strSt.wiecej');
});

test('wątki założone w kanale (rodzicKanal) układają się pod tym kanałem od najnowszego i nie łapią obcych wątków', () => {
  const k1 = { id: 'k1', nazwa: 'Światy' };
  const k2 = { id: 'k2', nazwa: 'Dom' };
  const watki = [
    { k: 'k1', kanal: k1, ost: { utworzono: '2026-12-24T10:00:00Z' } },
    { k: 'w:1', kanal: null, rodzicKanal: k1, ost: { utworzono: '2026-12-24T11:00:00Z' } },
    { k: 'w:2', kanal: null, rodzicKanal: k1, ost: { utworzono: '2026-12-24T12:30:00Z' } },
    { k: 'w:3', kanal: null, rodzicKanal: k2, ost: { utworzono: '2026-12-24T13:00:00Z' } },
    { k: 'w:4', kanal: null, rodzicKanal: null, ost: { utworzono: '2026-12-24T14:00:00Z' } },
  ];
  assert.deepEqual(rzWatkiKanalu(watki, 'k1').map((x) => x.k), ['w:2', 'w:1']);
  assert.deepEqual(rzWatkiKanalu(watki, 'k2').map((x) => x.k), ['w:3']);
});
