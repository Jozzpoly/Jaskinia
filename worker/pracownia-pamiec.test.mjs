// Pionowy test FM1a: nowa Pracownia zapisuje tylko kompozycję do prywatnego widoku właściciela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { podlaczPamiecPracowni } from '../public/pracownia/pamiec.mjs';
import * as U from '../public/pracownia/uklad.mjs';
import { KLUCZ_BUDZETU } from '../public/wspolne/stan-widoku.mjs';

const OBSZAR = '0123456789abcdefghjkmnpqrs';
const WIDOK = '1123456789abcdefghjkmnpqrs';

function odpowiedz(status, dane, koszt = null) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: (n) => n === 'x-koszt' ? koszt : null },
    json: async () => dane,
  };
}

function srodowisko({ rola = 'wlasciciel', obszary = null, uniewaznijPo = null, widok: poczatkowyWidok = null } = {}) {
  let view = poczatkowyWidok;
  let akt = 0;
  const ruchy = [];
  const odczyty = [];
  const operacjeMagazynu = [];
  const lokal = new Map();
  const timery = [];
  const zadania = [];
  const KLUCZ_TESTOWY = 'stary-klucz-testowy';
  let bearerUniewazniony = false;
  const opisObszarow = obszary || [
    { id: OBSZAR, nazwa: 'Twoja Jaskinia', glowny: false },
    { id: null, nazwa: 'Miejsce', glowny: true },
  ];
  const poprzednie = new Map();
  for (const k of ['localStorage', 'document', 'fetch', 'addEventListener', 'setInterval', 'clearInterval']) {
    poprzednie.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  globalThis.localStorage = {
    getItem: (k) => lokal.get(k) ?? null,
    setItem: (k, v) => {
      operacjeMagazynu.push({ rodzaj: 'zapis', klucz: k, wartosc: String(v) });
      lokal.set(k, v);
    },
    removeItem: (k) => {
      operacjeMagazynu.push({ rodzaj: 'usun', klucz: k });
      lokal.delete(k);
    },
  };
  globalThis.document = {
    visibilityState: 'visible',
    getElementById: (id) => id === 'obszar' ? { getBoundingClientRect: () => ({ width: 1200, height: 800 }) } : null,
    addEventListener: () => {},
  };
  globalThis.addEventListener = () => {};
  globalThis.setInterval = () => 1;
  globalThis.clearInterval = () => {};
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    const authorization = opts.headers?.authorization || null;
    zadania.push({ url: u, authorization, credentials: opts.credentials || null, method: opts.method || 'GET', body: opts.body || null });
    odczyty.push(u);
    if (bearerUniewazniony && authorization === 'Bearer ' + KLUCZ_TESTOWY) {
      return odpowiedz(401, { ok: false, blad: 'nieznany klucz' });
    }
    if (u.includes('/api/srodowisko/opis?')) {
      const odp = odpowiedz(200, {
        ok: true,
        czytasz_jako: { rola, imie: rola === 'wlasciciel' ? 'jozz' : 'agent', pewnosc: 'klucz' },
        obszary: opisObszarow,
      });
      if (uniewaznijPo === 'opis' && authorization === 'Bearer ' + KLUCZ_TESTOWY) bearerUniewazniony = true;
      return odp;
    }
    if (u.includes('/api/srodowisko/spis?rodzaj=widok/1')) {
      const odp = odpowiedz(200, { ok: true, rzeczy: view ? [{ ...view, utworzono: '2026-12-15T05:00:00.000Z' }] : [], akt });
      if (uniewaznijPo === 'spis' && authorization === 'Bearer ' + KLUCZ_TESTOWY) bearerUniewazniony = true;
      return odp;
    }
    if (u.endsWith('/api/srodowisko/ruch') && opts.method === 'POST') {
      const body = JSON.parse(opts.body);
      ruchy.push(body);
      if (body.rodzaj === 'widok/1' && !view) {
        view = {
          id: WIDOK, rodzaj: 'widok/1', wersja: 1, cechy: body.cechy,
          obszar: body.obszar, zmieniono: '2026-12-15T05:00:00.000Z',
        };
        akt += 2;
        return odpowiedz(200, { ok: true, skutek: 'zapisano', wersja: 1 });
      }
      if (body.rodzaj === 'widok/1' && body.rzecz === WIDOK) {
        if (body.wersja !== view.wersja) return odpowiedz(409, { ok: false, blad: 'wersja zmieniona' });
        view = { ...view, wersja: view.wersja + 1, cechy: body.cechy, zmieniono: '2026-12-15T05:01:00.000Z' };
        akt += 2;
        return odpowiedz(200, { ok: true, skutek: 'zapisano', wersja: view.wersja }, 'wiersze-zapisane=25');
      }
      return odpowiedz(400, { ok: false, blad: 'nieoczekiwany ruch' });
    }
    if (u.includes('/api/srodowisko/puls')) return odpowiedz(200, { ok: true, akt });
    if (u.includes('/api/srodowisko/rzecz?id=')) {
      return view ? odpowiedz(200, { ok: true, rzecz: view }) : odpowiedz(404, { ok: false });
    }
    return odpowiedz(404, { ok: false, blad: 'nieznana trasa testowa: ' + u });
  };
  return {
    ruchy, odczyty, timery, zadania, kluczTestowy: KLUCZ_TESTOWY,
    ustawZdalnyWidok(nowy) { view = nowy; akt += 2; },
    get operacjeMagazynu() { return operacjeMagazynu.slice(); },
    get lokalneWpisy() { return new Map(lokal); }, get view() { return view; },
    async sprzataj() {
      for (const [k, d] of poprzednie) {
        if (d) Object.defineProperty(globalThis, k, d);
        else delete globalThis[k];
      }
    },
  };
}

test('FM1a: potwierdzony właściciel tworzy prywatny widok i zapisuje drzewo przez stanPrzestrzeni', async (t) => {
  const mock = srodowisko();
  t.after(() => mock.sprzataj());
  const stol = {
    wersja: 1,
    aktywny: 'uklad-a',
    uklady: [{
      id: 'uklad-a', nazwa: 'Przegląd', start: 'przeglad',
      drzewo: { okno: U.noweOkno('pusty') }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const statusy = [];
  const handle = await podlaczPamiecPracowni({
    stol,
    getStolLokalny: () => stol,
    getLicznikZmianLokalnych: () => 0,
    przywroc: () => {},
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: (fn, ms) => { mock.timery.push({ fn, ms }); return fn; },
    odwolaj: () => {},
  });

  assert.ok(handle);
  assert.equal(mock.ruchy.length, 1, 'powstaje tylko jeden widok');
  assert.equal(mock.ruchy[0].obszar, OBSZAR, 'widok leży w Twojej Jaskini, nie w obszarze głównym');
  assert.equal(mock.ruchy[0].cechy.nazwa, 'Pracownia');
  assert.equal(mock.ruchy[0].cechy.opis, 'frame-maker-pracownia/1', 'marker utworzenia i wyszukiwania jest identyczny');

  const noweOkno = U.noweOkno('swiat', { projekt: 'projekt-a', adres: 'https://nie-zapisuj.example/' });
  const nowyStol = {
    ...stol,
    uklady: [{
      ...stol.uklady[0],
      drzewo: { podzial: 'obok', udzial: 0.5, a: stol.uklady[0].drzewo, b: { okno: noweOkno } },
    }],
  };
  handle.zapisz(nowyStol);
  assert.ok(handle.silnik.dokument.uklad.pracownia, 'lokalna kompozycja trafiła do dokumentu widoku');
  while (mock.timery.length) {
    const timer = mock.timery.shift();
    await timer.fn();
  }

  assert.ok(mock.view.cechy.uklad.pracownia, 'drzewo zostało zapisane w Miejscu');
  assert.equal(mock.view.cechy.uklad.pracownia.uklady[0].drzewo.b.okno.projekt, 'projekt-a');
  assert.equal(mock.view.cechy.uklad.pracownia.uklady[0].drzewo.b.okno.adres, undefined,
    'adres URL nie jest wynoszony do prywatnego dokumentu');
  assert.ok(mock.ruchy.some((r) => r.rzecz === WIDOK && r.wersja === 1), 'aktualizacja używa wersji odczytanej z Miejsca');
  assert.equal(statusy.at(-1).tryb, 'w-domu');
});

test('FM1a: agent i niejednoznaczny obszar nie tworzą ani nie zmieniają widoku', async (t) => {
  const agent = srodowisko({ rola: 'agent' });
  t.after(() => agent.sprzataj());
  const local = { wersja: 1, aktywny: 'u', uklady: [U.ukladStartowy('przeglad')] };
  const statusAgent = [];
  const wynik = await podlaczPamiecPracowni({
    stol: local, przywroc: () => {}, onStatus: (s) => statusAgent.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0), zaplanuj: () => 1, odwolaj: () => {},
  });
  assert.equal(wynik, null);
  assert.equal(agent.ruchy.length, 0);
  assert.equal(agent.odczyty.some((x) => x.includes('spis?')), false);
  assert.equal(statusAgent.at(-1).powod, 'nie-wlasciciel');

  await agent.sprzataj();
  const duplikat = srodowisko({ obszary: [
    { id: OBSZAR, nazwa: 'Twoja Jaskinia', glowny: false },
    { id: WIDOK, nazwa: 'Twoja Jaskinia', glowny: false },
  ] });
  t.after(() => duplikat.sprzataj());
  const statusDuplikat = [];
  const drugi = await podlaczPamiecPracowni({
    stol: local, przywroc: () => {}, onStatus: (s) => statusDuplikat.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0), zaplanuj: () => 1, odwolaj: () => {},
  });
  assert.equal(drugi, null);
  assert.equal(duplikat.ruchy.length, 0);
  assert.equal(duplikat.odczyty.some((x) => x.includes('spis?')), false);
  assert.equal(statusDuplikat.at(-1).powod, 'brak-prywatnego-obszaru');
});


test('FM1a: 401 starego klucza odzyskuje sesję same-origin i ponawia odczyt', async (t) => {
  const mock = srodowisko({ uniewaznijPo: 'opis' });
  t.after(() => mock.sprzataj());
  localStorage.setItem('jaskinia:srodowisko:klucz', mock.kluczTestowy);
  const handle = await podlaczPamiecPracowni({
    stol: { uklady: [U.ukladStartowy('przeglad')] },
    przywroc: () => {},
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  const probySpisu = mock.zadania.filter((x) => x.url.includes('/spis?rodzaj=widok/1'));
  assert.equal(probySpisu.length, 3, 'jedno żądanie z 401, jedno ponowienie i późniejszy odczyt po utworzeniu widoku');
  assert.equal(probySpisu[0].authorization, 'Bearer ' + mock.kluczTestowy);
  assert.equal(probySpisu[1].authorization, null, 'ponowienie używa sesji przeglądarki, nie starego klucza');
  assert.equal(probySpisu[1].credentials, 'same-origin');
  assert.equal(probySpisu[2].authorization, null, 'kolejny odczyt nadal korzysta z sesji przeglądarki');
  assert.equal(localStorage.getItem('jaskinia:srodowisko:klucz'), null);
});

test('FM1a: 401 przy POST ponawia tę samą czynność tylko raz przez sesję same-origin', async (t) => {
  const mock = srodowisko({ uniewaznijPo: 'spis' });
  t.after(() => mock.sprzataj());
  localStorage.setItem('jaskinia:srodowisko:klucz', mock.kluczTestowy);
  const handle = await podlaczPamiecPracowni({
    stol: { uklady: [U.ukladStartowy('przeglad')] },
    przywroc: () => {},
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  const probyRuchu = mock.zadania.filter((x) => x.method === 'POST' && x.url.endsWith('/api/srodowisko/ruch'));
  assert.equal(probyRuchu.length, 2, 'żądanie po 401 zostało ponowione dokładnie raz');
  assert.equal(probyRuchu[0].authorization, 'Bearer ' + mock.kluczTestowy);
  assert.equal(probyRuchu[1].authorization, null);
  assert.equal(probyRuchu[1].credentials, 'same-origin');
  assert.deepEqual(JSON.parse(probyRuchu[0].body), JSON.parse(probyRuchu[1].body),
    'ponowienie niesie ten sam op i tę samą treść ruchu');
  assert.equal(mock.ruchy.length, 1, 'Miejsce przyjęło tylko jeden zapis');
  assert.equal(localStorage.getItem('jaskinia:srodowisko:klucz'), null);
});


test('FM1a: lokalny układ sprzed wejścia i zapis Miejsca nie nadpisują się bez wyboru właściciela', async (t) => {
  const zdalnyStol = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ z Miejsca', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const zdalnyView = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalnyStol } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok: zdalnyView });
  t.after(() => mock.sprzataj());
  let lokalnyStol = {
    wersja: 1, aktywny: 'lokalny', uklady: [{
      id: 'lokalny', nazwa: 'Układ z tego urządzenia', start: 'przeglad',
      drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  let przywrocono = null;
  const statusy = [];
  const handle = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    getStolLokalny: () => lokalnyStol,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: (fn, ms) => { mock.timery.push({ fn, ms }); return fn; },
    odwolaj: () => {},
  });

  assert.ok(handle);
  assert.equal(przywrocono, null, 'żaden z układów nie jest automatycznie wybrany');
  assert.equal(statusy.at(-1).powod, 'rozne-kompozycje');
  assert.equal(typeof statusy.at(-1).odzyskaj, 'function');
  assert.equal(typeof statusy.at(-1).przyjmij, 'function');
  assert.equal(mock.ruchy.length, 0, 'porównanie nie tworzy i nie nadpisuje rzeczy');

  lokalnyStol = {
    ...lokalnyStol,
    aktywny: 'lokalny-nowszy',
    uklady: [{
      ...lokalnyStol.uklady[0],
      id: 'lokalny-nowszy',
      nazwa: 'Układ zmieniony podczas wyboru',
    }],
  };
  handle.zapisz(lokalnyStol);
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, 'zdalny',
    'gest nie może sam rozstrzygnąć konfliktu w tle');
  assert.equal(mock.ruchy.length, 0, 'lokalny gest czeka na świadomy wybór');

  assert.equal(await statusy.at(-1).odzyskaj(), true, 'właściciel może zachować lokalną kompozycję');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, 'lokalny-nowszy');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].drzewo.okno.id, 'panel-lokalny');
  assert.equal(mock.ruchy.filter((r) => r.rzecz === WIDOK).length, 1, 'lokalna kompozycja trafia do istniejącego widoku jako jedna aktualizacja');
  assert.equal(mock.view.cechy.uklad.pracownia.uklady[0].id, 'lokalny-nowszy');
});




test('FM1a: cache silnika nie dubluje lokalnego dokumentu, ale zachowuje licznik budżetu', async (t) => {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  let stol = {
    wersja: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const handle = await podlaczPamiecPracowni({
    stol,
    getStolLokalny: () => stol,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => { stol = nowy; },
    teraz: () => Date.UTC(2026, 11, 15, 5, 10, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  stol = {
    ...stol, aktywny: 'lokalny', uklady: [{
      id: 'lokalny', nazwa: 'Nowa kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  handle.zapisz(stol);
  assert.equal(await handle.silnik.wyslij(), 'zapisane');
  assert.equal(mock.lokalneWpisy.has(KLUCZ_BUDZETU), true,
    'dzienny licznik kosztu zostaje w localStorage między sesjami');
  assert.equal(mock.lokalneWpisy.has('jaskinia:przestrzen:' + WIDOK), false,
    'dokument Pracowni nie ma drugiej trwałej kopii pod kluczem ogólnej Przestrzeni');
  assert.equal(mock.ruchy.length, 1, 'wspólny dokument został zapisany dokładnie raz');
});

test('FM1a: świeży profil zachowuje gest wykonany przed podłączeniem pamięci', async (t) => {
  const zdalna = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ z Miejsca', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalna } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());

  // Na wejściu strony nie ma zapisu lokalnego. Po pierwszym renderze, ale zanim
  // zakończy się początkowe wczytanie danych, właściciel zmienia układ.
  const licznikPrzyWejsciuStrony = 0;
  let licznikBiezacy = 1;
  const lokalnyStol = {
    wersja: 1, aktywny: 'lokalny', uklady: [{
      id: 'lokalny', nazwa: 'Układ wykonany od razu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  let przywrocono = null;
  const statusy = [];

  const handle = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    getStolLokalny: () => lokalnyStol,
    getLicznikZmianLokalnych: () => licznikBiezacy,
    licznikZmianPrzyWejsciu: licznikPrzyWejsciuStrony,
    czyLokalnyZapisIstnial: false,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });

  assert.ok(handle);
  assert.equal(przywrocono, null, 'zdalny widok nie może zastąpić lokalnego gestu');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, 'lokalny',
    'lokalna kompozycja staje się zmianą do zapisania, nie jest traktowana jak domyślny układ');
  assert.equal(mock.ruchy.length, 0, 'test sprawdza odzyskanie przed wykonaniem zaplanowanego POST');
  assert.ok(statusy.some((s) => s.powod === 'gotowe' || s.powod === 'zapisuje-lokalna-kompozycje'),
    'adapter pozostaje aktywny po zachowaniu lokalnej kompozycji');
});


test('FM1a: po przeładowaniu nie ma drugiej kopii dokumentu, która zapisze się przed wyborem lokalne–Miejsce', async (t) => {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());

  let lokalnyStol = {
    wersja: 1, aktywny: 'lokalny', uklady: [{
      id: 'lokalny', nazwa: 'Układ roboczy', start: 'przeglad',
      drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const statusy = [];
  const pierwsza = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    getStolLokalny: () => lokalnyStol,
    czyLokalnyZapisIstnial: false,
    przywroc: (stol) => { lokalnyStol = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 10, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(pierwsza);
  assert.equal(lokalnyStol.uklady[0].id, 'zdalny', 'pierwsze urządzenie przyjęło istniejący widok');

  // Ręczna zmiana zachodzi offline: stół Pracowni zapisuje ją trwale, a kopia
  // robocza silnika ma niewysłaną wersję w pamięci bieżącej sesji.
  lokalnyStol = {
    ...lokalnyStol,
    aktywny: 'lokalny',
    uklady: [{ ...lokalnyStol.uklady[0], id: 'lokalny', nazwa: 'Moja lokalna wersja' }],
  };
  pierwsza.zapisz(lokalnyStol);
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(lokalnyStol));

  // Nagłe zamknięcie: pamięć sesyjna silnika znika, trwały stół Pracowni zostaje.
  // Drugi start musi zapytać właściciela, a nie odtworzyć i automatycznie wysłać
  // starą kopię dokumentu silnika.
  mock.timery.length = 0;
  const ponowneStatusy = [];
  const druga = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    getStolLokalny: () => lokalnyStol,
    czyLokalnyZapisIstnial: true,
    przywroc: (stol) => { lokalnyStol = stol; },
    onStatus: (s) => ponowneStatusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 11, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  assert.equal(ponowneStatusy.at(-1)?.powod, 'rozne-kompozycje');
  assert.equal(druga.silnik.dokument.uklad.pracownia.uklady[0].id, 'zdalny',
    'silnik rozpoczyna od rzeczywistej wersji w Miejscu, nie od drugiej lokalnej kopii');
  assert.equal(mock.ruchy.length, 0, 'porównanie i wyświetlenie wyboru nie wykonują POST');
  assert.equal(mock.lokalneWpisy.has('jaskinia:przestrzen:' + WIDOK), false,
    'dokument silnika nie jest dublowany w trwałym localStorage');
  assert.equal(mock.lokalneWpisy.has('jaskinia:przestrzen:budzet'), false,
    'bez zapisu nie ma jeszcze licznika kosztu; licznik zachowuje się osobno przy udanych zapisach');
});


test('FM1a: gest podczas startu nie ukrywa wcześniejszej rozbieżności lokalne–Miejsce', async (t) => {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const lokalnyPrzedStartem = {
    v: 1, aktywny: 'lokalny', uklady: [{
      id: 'lokalny', nazwa: 'Starszy układ lokalny', start: 'przeglad',
      drzewo: { okno: { id: 'panel-stary', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const lokalnyPoGescie = {
    v: 1, aktywny: 'lokalny-po-zmianie', uklady: [{
      id: 'lokalny-po-zmianie', nazwa: 'Układ zmieniony podczas ładowania', start: 'przeglad',
      drzewo: { okno: { id: 'panel-nowy', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  let przywrocono = null;
  const statusy = [];
  const handle = await podlaczPamiecPracowni({
    stol: lokalnyPoGescie,
    stolPrzedStartem: lokalnyPrzedStartem,
    getStolLokalny: () => lokalnyPoGescie,
    getLicznikZmianLokalnych: () => 1,
    licznikZmianPrzyWejsciu: 0,
    czyLokalnyZapisIstnial: true,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 10, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  assert.equal(przywrocono, null, 'nie wybieramy automatycznie żadnej wersji');
  assert.equal(statusy.at(-1)?.powod, 'rozne-kompozycje');
  assert.equal(typeof statusy.at(-1)?.odzyskaj, 'function');
  assert.equal(typeof statusy.at(-1)?.przyjmij, 'function');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, 'zdalny');
  assert.equal(mock.ruchy.length, 0, 'gest podczas startu nie omija wyboru');
});

test('FM1a: gdy lokalny zapis był zgodny z Miejscem, nowy gest podczas startu może być przyjęty', async (t) => {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Zgodny układ', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  const lokalnyPoGescie = {
    wersja: 1, aktywny: 'nowy', uklady: [{
      id: 'nowy', nazwa: 'Nowy gest', start: 'przeglad',
      drzewo: { okno: { id: 'panel-nowy', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  let przywrocono = null;
  const statusy = [];
  const handle = await podlaczPamiecPracowni({
    stol: lokalnyPoGescie,
    stolPrzedStartem: {
      wersja: 1, aktywny: 'zdalny', uklady: [{
        id: 'zdalny', nazwa: 'Zgodny układ', start: 'przeglad',
        drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
      }],
    },
    getStolLokalny: () => lokalnyPoGescie,
    getLicznikZmianLokalnych: () => 1,
    licznikZmianPrzyWejsciu: 0,
    czyLokalnyZapisIstnial: true,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 10, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  assert.equal(statusy.some((s) => s.powod === 'rozne-kompozycje'), false,
    'nie ma konfliktu, jeśli zapis na wejściu był zgodny ze źródłem w Miejscu');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, 'nowy',
    'nowy gest pozostaje lokalną zmianą do zapisania');
  assert.equal(przywrocono, null);
  assert.equal(mock.ruchy.length, 0, 'zapis nadal czeka na zwykłą ciszę');
});

test('FM1a: świeże urządzenie bez lokalnego zapisu odtwarza kompozycję z Miejsca bez fałszywego konfliktu', async (t) => {
  const zdalna = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ właściciela', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalna } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  const domyslnyUklad = U.ukladStartowy('przeglad');
  const lokalnyStol = { wersja: 1, aktywny: domyslnyUklad.id, uklady: [domyslnyUklad] };
  let przywrocono = null;
  const statusy = [];

  const handle = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    getStolLokalny: () => lokalnyStol,
    czyLokalnyZapisIstnial: false,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });

  assert.ok(handle);
  assert.equal(przywrocono?.aktywny, 'zdalny', 'świeże urządzenie powinno odtworzyć zapis Miejsca');
  assert.equal(przywrocono?.uklady[0]?.nazwa, 'Układ właściciela');
  assert.equal(statusy.some((s) => s.powod === 'rozne-kompozycje'), false,
    'wygenerowany układ startowy nie jest pracą lokalną');
  assert.equal(statusy.at(-1)?.powod, 'gotowe');
  assert.equal(mock.ruchy.length, 0, 'odtworzenie nie tworzy ani nie nadpisuje zapisu');
});

test('FM1a: właściciel może wybrać istniejącą kompozycję z Miejsca bez jej przepisywania', async (t) => {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  const lokalnyStol = { wersja: 1, aktywny: 'lokalny', uklady: [{
    id: 'lokalny', nazwa: 'Lokalny', start: 'przeglad',
    drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
  }] };
  let przywrocono = null;
  const statusy = [];
  const handle = await podlaczPamiecPracowni({
    stol: lokalnyStol,
    przywroc: (stol) => { przywrocono = stol; },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  assert.equal(przywrocono, null);
  assert.equal(statusy.at(-1).powod, 'rozne-kompozycje');
  assert.equal(await statusy.at(-1).przyjmij(), true);
  assert.equal(przywrocono.aktywny, 'zdalny');
  assert.equal(przywrocono.uklady[0].nazwa, 'Układ w Miejscu');
  assert.equal(mock.ruchy.length, 0, 'wybór wersji Miejsca nie tworzy nowego zapisu');
});


async function przygotujPrzegranaKompozycje(t, { drugaKartaPrzedKonfliktem = false } = {}) {
  const zdalny = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ początkowy', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalny } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  let stol = {
    wersja: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ początkowy', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const pierwsza = await podlaczPamiecPracowni({
    stol,
    stolPrzedStartem: stol,
    getStolLokalny: () => stol,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => {
      stol = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
    },
    teraz: () => Date.UTC(2026, 11, 15, 5, 10, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(pierwsza);

  let stolDrugiejKarty = JSON.parse(JSON.stringify(stol));
  const statusyDrugiejKarty = [];
  const drugaKarta = drugaKartaPrzedKonfliktem ? await podlaczPamiecPracowni({
    stol: stolDrugiejKarty,
    stolPrzedStartem: stolDrugiejKarty,
    getStolLokalny: () => stolDrugiejKarty,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => {
      stolDrugiejKarty = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stolDrugiejKarty));
    },
    onStatus: (s) => statusyDrugiejKarty.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 5, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  }) : null;

  const przegrana = {
    wersja: 1, aktywny: 'lokalna-przegrana', uklady: [{
      id: 'lokalna-przegrana', nazwa: 'Moja przegrana kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-lokalny', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  stol = przegrana;
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
  pierwsza.zapisz(stol);

  const zwycieska = {
    v: 1, aktywny: 'zdalna-zwycieska', uklady: [{
      id: 'zdalna-zwycieska', nazwa: 'Nowsza kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-nowszy', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...widok,
    wersja: 8,
    cechy: { ...widok.cechy, uklad: { ...widok.cechy.uklad, pracownia: zwycieska } },
    zmieniono: '2026-12-15T05:12:00.000Z',
  });
  await pierwsza.dogon();

  return {
    mock,
    pierwsza,
    drugaKarta,
    statusyDrugiejKarty,
    get stol() { return stol; },
    ustawStol(nowy) {
      stol = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
    },
    zwycieska,
    przegrana,
  };
}

test('FM1a: przegrana kompozycja przeżywa przeładowanie jako sam dziennik odzyskiwania', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock, zwycieska, przegrana } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  assert.equal(przygotowanie.stol.uklady[0].id, przegrana.aktywny,
    'nierozstrzygnięta przegrana praca pozostaje w lokalnym stole zamiast zostać przykryta zwycięzcą z Miejsca');
  const dziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.deepEqual(Object.keys(dziennik || {}).sort(), ['ustapione', 'v'],
    'trwały zapis nie zawiera drugiej kopii dokumentu ani przodka');
  assert.equal(dziennik.ustapione.reszta[0].gdzie, 'uklad');
  assert.equal(dziennik.ustapione.reszta[0].klucz, 'pracownia');
  assert.equal(dziennik.ustapione.reszta[0].ich, undefined,
    'dziennik nie dubluje zwycięskiej kompozycji, którą odtwarzamy z Miejsca');
  assert.equal(dziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana');

  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol: przygotowanie.stol,
    stolPrzedStartem: przygotowanie.stol,
    getStolLokalny: () => przygotowanie.stol,
    czyLokalnyZapisIstnial: true,
    przywroc: przygotowanie.ustawStol,
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 13, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wyborLokalnyZdalny = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wyborLokalnyZdalny, 'po przeładowaniu najpierw ujawnia się jawny wybór między lokalnym stołem a Miejscem');
  assert.equal(await wyborLokalnyZdalny.przyjmij(), true,
    'właściciel świadomie wybiera zwycięski układ Miejsca');
  const odzyskane = statusy.findLast((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function');
  assert.ok(odzyskane, 'po rozstrzygnięciu rozbieżności nadal dostępne jest osobne odzyskanie dziennika');
  assert.equal(druga.silnik.dokument.uklad.pracownia.uklady[0].id, zwycieska.aktywny);
  const najnowsza = {
    v: 1, aktywny: 'zdalna-po-starcie', uklady: [{
      id: 'zdalna-po-starcie', nazwa: 'Jeszcze nowsza kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-po-starcie', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: najnowsza } },
    zmieniono: '2026-12-15T05:14:00.000Z',
  });
  assert.equal(await odzyskane.odzyskaj(), 1,
    'odzyskiwanie najpierw pobiera najnowszy akt z Miejsca');
  const operacje = mock.operacjeMagazynu;
  const zapisOdzyskanejKompozycji = operacje.findLastIndex((x) =>
    x.rodzaj === 'zapis' && x.klucz === 'jaskinia:pracownia:stol:v1'
      && JSON.parse(x.wartosc).uklady?.[0]?.id === przegrana.aktywny);
  const usuniecieDziennika = operacje.findLastIndex((x) => x.rodzaj === 'usun' && x.klucz === klucz);
  assert.ok(zapisOdzyskanejKompozycji >= 0, 'odzyskana kompozycja trafia do trwałego magazynu Pracowni');
  assert.ok(usuniecieDziennika > zapisOdzyskanejKompozycji,
    'dziennik jest usuwany dopiero po trwałym zapisie odzyskanej kompozycji');
  assert.equal(przygotowanie.stol.uklady[0].id, przegrana.aktywny,
    'odzyskanie przywraca przegraną kompozycję do stołu i pamięci silnika');
  assert.equal(druga.silnik.dokument.uklad.pracownia.uklady[0].id, przegrana.aktywny);
  assert.equal(mock.lokalneWpisy.has(klucz), false,
    'po świadomym odzyskaniu dziennik znika, a nowa praca jest już bieżącą kompozycją');
  assert.equal(await druga.silnik.wyslij(), 'zapisane');
  assert.equal(mock.view.cechy.uklad.pracownia.uklady[0].id, przegrana.aktywny);
});

test('FM1a: świadome przyjęcie nowszego układu usuwa dziennik przegranej kompozycji', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol: przygotowanie.stol,
    stolPrzedStartem: przygotowanie.stol,
    getStolLokalny: () => przygotowanie.stol,
    czyLokalnyZapisIstnial: true,
    przywroc: przygotowanie.ustawStol,
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 13, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wyborLokalnyZdalny = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wyborLokalnyZdalny);
  assert.equal(await wyborLokalnyZdalny.przyjmij(), true,
    'najpierw rozstrzygnięto lokalny stół i układ w Miejscu');
  const odzyskane = statusy.findLast((s) => s.powod === 'ustapione' && typeof s.przyjmij === 'function');
  assert.ok(odzyskane);
  const najnowsza = {
    v: 1, aktywny: 'zdalna-po-starcie', uklady: [{
      id: 'zdalna-po-starcie', nazwa: 'Jeszcze nowsza kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-po-starcie', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: najnowsza } },
    zmieniono: '2026-12-15T05:14:00.000Z',
  });
  assert.equal(await odzyskane.przyjmij(), true,
    'przyjęcie nowszej wersji najpierw pobiera aktualny akt z Miejsca');
  assert.equal(mock.lokalneWpisy.has(klucz), false,
    'przyjęcie nowszej wersji świadomie odrzuca zachowany dziennik');
  assert.equal(przygotowanie.stol.uklady[0].id, najnowsza.aktywny);
});

test('FM1a: odmowa trwałego zapisu lokalnego nie usuwa dziennika odzyskiwania', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol: przygotowanie.stol,
    stolPrzedStartem: przygotowanie.stol,
    getStolLokalny: () => przygotowanie.stol,
    czyLokalnyZapisIstnial: true,
    przywroc: () => false,
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 13, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wyborLokalnyZdalny = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wyborLokalnyZdalny);
  assert.equal(await wyborLokalnyZdalny.przyjmij(), true,
    'najpierw rozstrzygnięto lokalny stół i układ w Miejscu');
  const odzyskane = statusy.findLast((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function');
  assert.ok(odzyskane);
  assert.equal(await odzyskane.odzyskaj(), 0);
  assert.equal(statusy.some((s) => s.powod === 'lokalny-zapis-odrzucony'), true,
    'adapter zgłasza brak potwierdzenia lokalnego zapisu');
  assert.equal(mock.lokalneWpisy.has(klucz), true,
    'przegrana kompozycja pozostaje w dzienniku i może zostać odzyskana później');
});

test('FM1a: wybór kompozycji z Miejsca nie kasuje osobnego dziennika przegranej pracy', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  const lokalny = {
    wersja: 1, aktywny: 'inna-lokalna-praca', uklady: [{
      id: 'inna-lokalna-praca', nazwa: 'Lokalna praca niezależna od konfliktu',
      start: 'przeglad', drzewo: { okno: { id: 'panel-inny-lokalny', rodzaj: 'notatki', tekst: 'zostaje lokalnie' } },
      plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  przygotowanie.ustawStol(lokalny);
  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol: lokalny,
    stolPrzedStartem: lokalny,
    getStolLokalny: () => przygotowanie.stol,
    czyLokalnyZapisIstnial: true,
    przywroc: przygotowanie.ustawStol,
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 13, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wybor = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wybor, 'lokalna rozbieżność nadal wymaga osobnego wyboru');
  assert.equal(await wybor.przyjmij(), true);
  assert.equal(przygotowanie.stol.uklady[0].id, 'zdalna-zwycieska',
    'wybór przyjął stan lokalny/zdalny bez automatycznego odzyskiwania starszego konfliktu');
  assert.equal(mock.lokalneWpisy.has(klucz), true,
    'dziennik starszej przegranej kompozycji pozostał zachowany');
  assert.equal(statusy.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'po rozstrzygnięciu pierwszej rozbieżności właściciel dostaje osobny wybór dla dziennika');
});

test('FM1a: zapis karty bez dziennika nie usuwa konfliktu zachowanego przez drugą kartę', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t, { drugaKartaPrzedKonfliktem: true });
  const { mock, drugaKarta } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  assert.ok(drugaKarta, 'druga karta wystartowała przed powstaniem dziennika');
  assert.equal(mock.lokalneWpisy.has(klucz), true, 'pierwsza karta zachowała przegraną kompozycję');
  assert.equal(drugaKarta.silnik.stan().ustapione, undefined,
    'druga karta nie ma jeszcze własnej wiedzy o tym konflikcie');

  assert.equal(drugaKarta.silnik.ustawPoleUkladu('inna_karta', { lokalna: true }), true);
  assert.equal(mock.lokalneWpisy.has(klucz), true,
    'zwykły zapis drugiej karty nie kasuje dziennika pierwszej karty');
});

test('FM1a: karta ze starszym stanem nie nadpisuje dziennika innej przegranej kompozycji', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t, { drugaKartaPrzedKonfliktem: true });
  const { mock, drugaKarta, statusyDrugiejKarty } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  assert.ok(drugaKarta);
  const pierwotnyDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(pierwotnyDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana');

  const drugaPrzegrana = {
    v: 1, aktywny: 'druga-karta-przegrana', uklady: [{
      id: 'druga-karta-przegrana', nazwa: 'Praca drugiej karty', start: 'przeglad',
      drzewo: { okno: { id: 'panel-drugiej-karty', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  assert.equal(drugaKarta.silnik.ustawPoleUkladu('pracownia', drugaPrzegrana), true);
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify({
    wersja: 1, aktywny: drugaPrzegrana.aktywny, uklady: drugaPrzegrana.uklady,
  }));

  const trzeciaZwycieska = {
    v: 1, aktywny: 'trzecia-zwycieska', uklady: [{
      id: 'trzecia-zwycieska', nazwa: 'Nowsza praca w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-trzeci', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: trzeciaZwycieska } },
    zmieniono: '2026-12-15T05:30:00.000Z',
  });
  // Wywołujemy pełny adapter Pracowni, a nie sam silnik: jego wrapper po dogonieniu
  // normalnie odtwarza zwycięski układ Miejsca do lokalnego stołu.
  await drugaKarta.dogon();

  const utraconeDrugiejKarty = drugaKarta.silnik.stan().ustapione?.reszta?.find((x) =>
    x.gdzie === 'uklad' && x.klucz === 'pracownia');
  assert.equal(utraconeDrugiejKarty?.nasze?.aktywny, drugaPrzegrana.aktywny,
    'druga karta rzeczywiście wytworzyła własną przegraną wartość');
  const zachowanyDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(zachowanyDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana',
    'nowy konflikt ze starszej karty nie zastępuje dziennika zapisanego wcześniej przez inną kartę');
  const zachowanyStol = JSON.parse(localStorage.getItem('jaskinia:pracownia:stol:v1') || 'null');
  assert.equal(zachowanyStol.uklady[0].id, drugaPrzegrana.aktywny,
    'warstwa Pracowni nie przykrywa lokalnej pracy zwycięskim zapisem Miejsca, dopóki konflikt jest nierozstrzygnięty');
  assert.equal(statusyDrugiejKarty.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'właściciel dostaje jawne odzyskanie przegranej kompozycji w tej karcie');
});

test('FM1a: karta uruchomiona po dzienniku nie zastępuje go nową przegraną kompozycją', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  const staryDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(staryDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana');

  let stol = JSON.parse(JSON.stringify(przygotowanie.stol));
  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol,
    stolPrzedStartem: stol,
    getStolLokalny: () => stol,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => {
      stol = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
    },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 20, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wyborLokalnyZdalny = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wyborLokalnyZdalny, 'karta startująca po konflikcie widzi lokalny stół i jawny wybór Miejsca');
  assert.equal(await wyborLokalnyZdalny.przyjmij(), true);
  assert.equal(statusy.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'po rozstrzygnięciu pierwszej różnicy pozostaje dostępny stary dziennik');

  const drugaPrzegrana = {
    v: 1, aktywny: 'druga-karta-po-dzienniku', uklady: [{
      id: 'druga-karta-po-dzienniku', nazwa: 'Praca po istniejącym dzienniku', start: 'przeglad',
      drzewo: { okno: { id: 'panel-po-dzienniku', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  stol = {
    wersja: 1, aktywny: drugaPrzegrana.aktywny,
    uklady: drugaPrzegrana.uklady,
  };
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
  assert.equal(druga.zapisz(stol), true, 'nowa kompozycja trafia do silnika i lokalnego stołu');

  const trzeciaZwycieska = {
    v: 1, aktywny: 'trzecia-zwycieska-po-dzienniku', uklady: [{
      id: 'trzecia-zwycieska-po-dzienniku', nazwa: 'Jeszcze nowszy układ', start: 'przeglad',
      drzewo: { okno: { id: 'panel-trzeci-po-dzienniku', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: trzeciaZwycieska } },
    zmieniono: '2026-12-15T05:30:00.000Z',
  });
  await druga.dogon();

  const utracone = druga.silnik.stan().ustapione?.reszta?.find((x) =>
    x.gdzie === 'uklad' && x.klucz === 'pracownia');
  assert.equal(utracone?.nasze?.uklady?.[0]?.id, drugaPrzegrana.aktywny,
    'druga karta rzeczywiście ma nową przegraną kompozycję');
  const trwałyDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(trwałyDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana',
    'nierozstrzygnięty dziennik z pierwszej karty nie jest zastępowany przez nowy konflikt');
  const trwałyStół = JSON.parse(localStorage.getItem('jaskinia:pracownia:stol:v1') || 'null');
  assert.equal(trwałyStół.uklady[0].id, drugaPrzegrana.aktywny,
    'nowa lokalna praca pozostaje zachowana, gdy adapter nie może zająć istniejącego slotu dziennika');
  assert.equal(statusy.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'nowy konflikt jest widoczny w aktywnej karcie');
});

test('FM1a: karta uruchomiona po dzienniku nie zastępuje go nową przegraną kompozycją', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t);
  const { mock } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  const staryDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(staryDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana');

  let stol = JSON.parse(JSON.stringify(przygotowanie.stol));
  const statusy = [];
  const druga = await podlaczPamiecPracowni({
    stol,
    stolPrzedStartem: stol,
    getStolLokalny: () => stol,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => {
      stol = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
    },
    onStatus: (s) => statusy.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 20, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(druga);
  const wyborLokalnyZdalny = statusy.findLast((s) => s.powod === 'rozne-kompozycje' && typeof s.przyjmij === 'function');
  assert.ok(wyborLokalnyZdalny, 'karta startująca po konflikcie widzi lokalny stół i jawny wybór Miejsca');
  assert.equal(await wyborLokalnyZdalny.przyjmij(), true);
  assert.equal(statusy.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'po rozstrzygnięciu pierwszej różnicy pozostaje dostępny stary dziennik');

  const drugaPrzegrana = {
    v: 1, aktywny: 'druga-karta-po-dzienniku', uklady: [{
      id: 'druga-karta-po-dzienniku', nazwa: 'Praca po istniejącym dzienniku', start: 'przeglad',
      drzewo: { okno: { id: 'panel-po-dzienniku', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  stol = { wersja: 1, aktywny: drugaPrzegrana.aktywny, uklady: drugaPrzegrana.uklady };
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stol));
  assert.equal(druga.zapisz(stol), true, 'nowa kompozycja trafia do silnika i lokalnego stołu');

  const trzeciaZwycieska = {
    v: 1, aktywny: 'trzecia-zwycieska-po-dzienniku', uklady: [{
      id: 'trzecia-zwycieska-po-dzienniku', nazwa: 'Jeszcze nowszy układ', start: 'przeglad',
      drzewo: { okno: { id: 'panel-trzeci-po-dzienniku', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: trzeciaZwycieska } },
    zmieniono: '2026-12-15T05:30:00.000Z',
  });
  await druga.dogon();

  const utracone = druga.silnik.stan().ustapione?.reszta?.find((x) =>
    x.gdzie === 'uklad' && x.klucz === 'pracownia');
  assert.equal(utracone?.nasze?.uklady?.[0]?.id, drugaPrzegrana.aktywny,
    'druga karta rzeczywiście ma nową przegraną kompozycję');
  const trwałyDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(trwałyDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana',
    'nierozstrzygnięty dziennik z pierwszej karty nie jest zastępowany przez nowy konflikt');
  const trwałyStół = JSON.parse(localStorage.getItem('jaskinia:pracownia:stol:v1') || 'null');
  assert.equal(trwałyStół.uklady[0].id, drugaPrzegrana.aktywny,
    'nowa lokalna praca pozostaje zachowana, gdy adapter nie może zająć istniejącego slotu dziennika');
  assert.equal(statusy.some((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function'), true,
    'nowy konflikt jest widoczny w aktywnej karcie');
});

test('FM1a: po odzyskaniu drugiego konfliktu wcześniejszy dziennik wraca po przeładowaniu jako osobny wybór', async (t) => {
  const przygotowanie = await przygotujPrzegranaKompozycje(t, { drugaKartaPrzedKonfliktem: true });
  const { mock, drugaKarta, statusyDrugiejKarty, przegrana } = przygotowanie;
  const klucz = 'jaskinia:przestrzen:' + WIDOK;
  assert.ok(drugaKarta);

  const drugaPrzegrana = {
    v: 1, aktywny: 'druga-przegrana-odzyskiwanie', uklady: [{
      id: 'druga-przegrana-odzyskiwanie', nazwa: 'Druga przegrana kompozycja', start: 'przeglad',
      drzewo: { okno: { id: 'panel-druga-przegrana', rodzaj: 'sciana' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  assert.equal(drugaKarta.silnik.ustawPoleUkladu('pracownia', drugaPrzegrana), true);
  localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify({
    wersja: 1, aktywny: drugaPrzegrana.aktywny, uklady: drugaPrzegrana.uklady,
  }));
  mock.ustawZdalnyWidok({
    ...mock.view,
    wersja: 9,
    cechy: { ...mock.view.cechy, uklad: { ...mock.view.cechy.uklad, pracownia: {
      v: 1, aktywny: 'trzecia-zwycieska-odzyskiwanie', uklady: [{
        id: 'trzecia-zwycieska-odzyskiwanie', nazwa: 'Trzecia kompozycja', start: 'przeglad',
        drzewo: { okno: { id: 'panel-trzecia-zwycieska', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
      }],
    } } },
    zmieniono: '2026-12-15T05:30:00.000Z',
  });
  await drugaKarta.dogon();

  const odzyskajDruga = statusyDrugiejKarty.findLast((s) => s.powod === 'ustapione' && typeof s.odzyskaj === 'function');
  assert.ok(odzyskajDruga, 'drugi konflikt ma jawny wybór odzyskania w aktywnej karcie');
  assert.equal(await odzyskajDruga.odzyskaj(), 1);
  const staryDziennik = JSON.parse(mock.lokalneWpisy.get(klucz) || 'null');
  assert.equal(staryDziennik.ustapione.reszta[0].nasze.uklady[0].id, 'lokalna-przegrana',
    'odzyskanie drugiej kompozycji nie usuwa pierwszego trwałego dziennika');
  assert.equal(JSON.parse(localStorage.getItem('jaskinia:pracownia:stol:v1')).uklady[0].id, drugaPrzegrana.aktywny,
    'druga przegrana kompozycja jest najpierw trwale odzyskana do lokalnego stołu');

  // Symulujemy pełne ponowne wejście. Lokalny stół (druga kompozycja) różni się
  // od Miejsca, a pierwszy dziennik musi pozostać osobną decyzją po tym wyborze.
  let stolPoReloadzie = JSON.parse(localStorage.getItem('jaskinia:pracownia:stol:v1'));
  const statusyPoReloadzie = [];
  const poReloadzie = await podlaczPamiecPracowni({
    stol: stolPoReloadzie,
    stolPrzedStartem: stolPoReloadzie,
    getStolLokalny: () => stolPoReloadzie,
    czyLokalnyZapisIstnial: true,
    przywroc: (nowy) => {
      stolPoReloadzie = nowy;
      localStorage.setItem('jaskinia:pracownia:stol:v1', JSON.stringify(stolPoReloadzie));
    },
    onStatus: (s) => statusyPoReloadzie.push(s),
    teraz: () => Date.UTC(2026, 11, 15, 5, 40, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(poReloadzie);
  const wyborLokalnyZdalny = statusyPoReloadzie.findLast((s) =>
    s.powod === 'rozne-kompozycje' && typeof s.odzyskaj === 'function');
  assert.ok(wyborLokalnyZdalny,
    'po przeładowaniu najpierw trzeba świadomie rozstrzygnąć drugą kompozycję');
  assert.equal(await wyborLokalnyZdalny.odzyskaj(), true,
    'właściciel zachowuje drugą kompozycję jako bieżący układ w Miejscu');
  const odzyskajPierwsza = statusyPoReloadzie.findLast((s) =>
    s.powod === 'ustapione' && typeof s.odzyskaj === 'function');
  assert.ok(odzyskajPierwsza,
    'po wyborze lokalnej kompozycji pierwszy dziennik wraca jako osobna decyzja');
  assert.equal(JSON.parse(mock.lokalneWpisy.get(klucz) || 'null').ustapione.reszta[0].nasze.uklady[0].id,
    'lokalna-przegrana');

  assert.equal(await odzyskajPierwsza.odzyskaj(), 1,
    'pierwszą kompozycję można odzyskać dopiero jako osobny, kolejny gest');
  assert.equal(stolPoReloadzie.uklady[0].id, przegrana.aktywny,
    'pierwsza przegrana kompozycja wraca do lokalnego stołu');
  assert.equal(mock.lokalneWpisy.has(klucz), false,
    'dopiero jawne rozstrzygnięcie pierwszego dziennika usuwa jego trwały wpis');
});

test('FM1a: zwykłe odtworzenie z Miejsca działa w pamięci, gdy localStorage odmawia zapisu', async (t) => {
  const zdalna = {
    v: 1, aktywny: 'zdalny', uklady: [{
      id: 'zdalny', nazwa: 'Układ w Miejscu', start: 'przeglad',
      drzewo: { okno: { id: 'panel-zdalny', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const widok = {
    id: WIDOK, rodzaj: 'widok/1', wersja: 7, obszar: OBSZAR,
    cechy: { nazwa: 'Pracownia', opis: 'frame-maker-pracownia/1',
      uklad: { v: 1, miejsca: {}, grupy: [], pracownia: zdalna } },
    zmieniono: '2026-12-15T05:00:00.000Z',
  };
  const mock = srodowisko({ widok });
  t.after(() => mock.sprzataj());
  let stol = {
    wersja: 1, aktywny: 'lokalny-start', uklady: [{
      id: 'lokalny-start', nazwa: 'Start lokalny', start: 'przeglad',
      drzewo: { okno: { id: 'panel-start', rodzaj: 'lista' } }, plywajace: [], zwiniete: [], pelne: null,
    }],
  };
  const handle = await podlaczPamiecPracowni({
    stol,
    stolPrzedStartem: stol,
    getStolLokalny: () => stol,
    czyLokalnyZapisIstnial: false,
    przywroc: (nowy, { wymagajTrwalegoZapisu } = {}) => {
      stol = nowy;
      assert.equal(wymagajTrwalegoZapisu, false,
        'zwykłe odtworzenie nie żąda trwałego zapisu jako warunku wyświetlenia');
      return false;
    },
    teraz: () => Date.UTC(2026, 11, 15, 5, 0, 0),
    zaplanuj: () => 1,
    odwolaj: () => {},
  });
  assert.ok(handle);
  assert.equal(stol.uklady[0].id, zdalna.aktywny,
    'odtworzenie z Miejsca działa mimo braku trwałego magazynu');
  assert.equal(handle.silnik.dokument.uklad.pracownia.uklady[0].id, zdalna.aktywny);
});
