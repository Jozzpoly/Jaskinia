// Pamięć nowej Pracowni: wyłącznie kompozycja stanowiska w prywatnym obszarze właściciela.
// Nie przejmuje treści domenowych organów ani prywatnych szkiców paneli.
import { stanPrzestrzeni, losowyOp, KLUCZ as KLUCZ_STANU_PRZESTRZENI, KLUCZ_BUDZETU } from '../wspolne/stan-widoku.mjs';
import { ZnaneAkty } from '../warsztat/doganianie.mjs';
import { zapiszKompozycje, odtworzKompozycje } from './uklad-widoku.mjs';

const API = '/api/srodowisko/';
const KLUCZ = 'jaskinia:srodowisko:klucz';
const NAZWA_OBSZARU = 'Twoja Jaskinia';
const NAZWA_WIDOKU = 'Pracownia';
const ZNACZNIK_WIDOKU = 'frame-maker-pracownia/1';
const OP = () => 'pracownia-' + losowyOp().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);

function kluczWPrzegladarce() {
  let klucz = '';
  try { klucz = localStorage.getItem(KLUCZ) || ''; } catch { return ''; }
  if (klucz && !/^[\x21-\x7e]{1,256}$/.test(klucz)) {
    try { localStorage.removeItem(KLUCZ); } catch { /* brak pamięci lokalnej */ }
    return '';
  }
  return klucz;
}
function naglowki(dodatkowe = {}, klucz = '') {
  const autoryzacja = klucz ? { authorization: 'Bearer ' + klucz } : {};
  return { accept: 'application/json', ...autoryzacja, ...dodatkowe };
}

// 401 starego klucza nie ma zamykać ważnej sesji passkey. Usuwamy tylko dokładnie ten klucz,
// z którym wyszło żądanie, i ponawiamy raz z aktualną sesją przeglądarki. POST ma ten sam op,
// więc Miejsce rozpozna ewentualne ponowienie jako tę samą czynność.
async function zapytanie(path, init = {}) {
  const uzytyKlucz = kluczWPrzegladarce();
  const extra = init.headers || {};
  const wykonaj = (klucz) => fetch(API + path, {
    ...init,
    headers: naglowki(extra, klucz),
    credentials: 'same-origin',
  });
  let r = await wykonaj(uzytyKlucz);
  if (r.status === 401 && uzytyKlucz) {
    let nastepny = kluczWPrzegladarce();
    if (nastepny === uzytyKlucz) {
      try { localStorage.removeItem(KLUCZ); } catch { /* ciasteczko sesji nadal może działać */ }
      nastepny = '';
    }
    r = await wykonaj(nastepny);
  }
  return r;
}

async function get(path) {
  const r = await zapytanie(path, { cache: 'no-store' });
  const odp = await r.json().catch(() => ({}));
  return { status: r.status, odp, date: r.headers.get('date'), koszt: r.headers.get('x-koszt') };
}

async function post(cialo, { keepalive = false } = {}) {
  const body = JSON.stringify(cialo);
  const r = await zapytanie('ruch', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    keepalive: !!keepalive && body.length < 60000,
  });
  const odp = await r.json().catch(() => ({}));
  return { status: r.status, odp, koszt: r.headers.get('x-koszt') };
}

function ekranTeraz() {
  const el = document.getElementById('obszar');
  const r = el?.getBoundingClientRect();
  if (!r || !Number.isFinite(r.width) || !Number.isFinite(r.height) || r.width <= 0 || r.height <= 0) return null;
  return { szer: Math.round(r.width), wys: Math.round(r.height) };
}

// Jedyna trwała kopia bieżącej kompozycji należy do Pracowni (jaskinia:pracownia:stol:v1).
// Cache silnika jest sesyjny: po restarcie nie może sam wznowić starego zapisu. Wyjątkiem jest
// dziennik przegranej kompozycji układ.pracownia: to nie jest drugi dokument, tylko minimalna
// wartość potrzebna do jawnego odzyskania konfliktu po zamknięciu karty.
function ustapioneKompozycji(ustapione) {
  return {
    miejsca: [],
    grupy: [],
    drzewa: [],
    wagi: [],
    reszta: Array.isArray(ustapione?.reszta)
      ? ustapione.reszta
        .filter((x) => x && x.gdzie === 'uklad' && x.klucz === 'pracownia')
        .map((x) => ({
          gdzie: 'uklad',
          klucz: 'pracownia',
          ...(Object.hasOwn(x, 'nasze') ? { nasze: x.nasze } : {}),
        }))
      : [],
  };
}

function lokalnyMagazynSesji(widok) {
  const sesja = new Map();
  const kluczDokumentu = KLUCZ_STANU_PRZESTRZENI(widok);
  const odczytajDziennik = () => {
    try {
      const zapis = JSON.parse(localStorage.getItem(kluczDokumentu) || 'null');
      const ustapione = ustapioneKompozycji(zapis?.ustapione);
      return zapis?.v === 2 && ustapione.reszta.length
        ? JSON.stringify({ v: 2, ustapione })
        : null;
    } catch { return null; }
  };
  return {
    czytaj(k) {
      if (k === KLUCZ_BUDZETU) {
        try { return localStorage.getItem(k); } catch { return null; }
      }
      if (sesja.has(k)) return sesja.get(k) ?? null;
      // Po restarcie odtwarzamy wyłącznie dziennik konfliktu. Nigdy nie odtwarzamy
      // przodka, bieżącego dokumentu, kolejki ani opu z poprzedniej sesji.
      return k === kluczDokumentu ? odczytajDziennik() : null;
    },
    pisz(k, v) {
      if (k === KLUCZ_BUDZETU) {
        try { localStorage.setItem(k, v); } catch { /* licznik jest pomocniczy */ }
        return;
      }
      const poprzedni = sesja.get(k);
      sesja.set(k, v);
      if (k !== kluczDokumentu) return;
      try {
        const poprzedniZapis = JSON.parse(poprzedni || 'null');
        const zapis = JSON.parse(v || 'null');
        const poprzednie = ustapioneKompozycji(poprzedniZapis?.ustapione).reszta;
        const ustapione = ustapioneKompozycji(zapis?.ustapione);
        const obecne = ustapioneKompozycji(JSON.parse(odczytajDziennik() || 'null')?.ustapione).reszta;
        const podpis = (lista) => JSON.stringify(lista);
        const poprzedniPodpis = podpis(poprzednie);
        const obecnyPodpis = podpis(obecne);
        if (zapis?.v === 2 && ustapione.reszta.length) {
          // Trwały dziennik jest jednym nierozstrzygniętym wyborem. Żadna karta nie
          // zastępuje go inną przegraną kompozycją; nowa praca pozostaje w jedynym
          // trwałym stole Pracowni, a wrapper dogon() nie przykrywa jej zwycięzcą z Miejsca.
          // Nie pozwalamy też starej karcie wskrzesić wpisu, który ktoś już rozstrzygnął.
          if (obecne.length && obecnyPodpis !== podpis(ustapione.reszta)) return;
          if (!obecne.length && obecnyPodpis !== poprzedniPodpis
            && podpis(ustapione.reszta) === poprzedniPodpis) return;
          if (!obecne.length) localStorage.setItem(k, JSON.stringify({ v: 2, ustapione }));
        } else if (poprzednie.length && obecnyPodpis === poprzedniPodpis) {
          // Usuwamy tylko dziennik, który ta karta sama widziała i rozstrzygnęła.
          // Zwykły zapis z innej karty nie może skasować cudzego odzyskiwania.
          localStorage.removeItem(k);
        }
      } catch { /* przy błędzie parsowania zachowujemy ostatni trwały dziennik */ }
    },
  };
}

export function obszarPrywatnyId(opis) {
  if (!Array.isArray(opis?.obszary)) return null;
  const kandydaci = opis.obszary.filter((x) => x && x.nazwa === NAZWA_OBSZARU && x.glowny !== true && typeof x.id === 'string' && /^[0-9a-z]{26}$/.test(x.id));
  // Dwie rzeczy o tej samej nazwie nie są dowodem, która jest obszarem prywatnym. W razie niejednoznaczności
  // nie zapisujemy nigdzie, zamiast zgadywać obszar.
  return kandydaci.length === 1 ? kandydaci[0].id : null;
}

export function wybierzWidokPracowni(rzeczy) {
  const kandydaci = (Array.isArray(rzeczy) ? rzeczy : [])
    .filter((x) => x && x.rodzaj === 'widok/1' && x.cechy?.nazwa === NAZWA_WIDOKU
      && x.cechy?.opis === ZNACZNIK_WIDOKU && x.odlozone !== true)
    .sort((a, b) => String(a.utworzono || '').localeCompare(String(b.utworzono || '')) || String(a.id).localeCompare(String(b.id)));
  return kandydaci[0] || null;
}

async function znajdzLubUtworzWidok(obszar) {
  const sciezka = 'spis?rodzaj=widok/1&obszar=' + encodeURIComponent(obszar) + '&ile=1000';
  const spis = await get(sciezka);
  if (spis.status !== 200 || spis.odp.ok === false || !Array.isArray(spis.odp.rzeczy)) {
    return { ok: false, powod: 'nie-mozna-odczytac-pracowni', szczegoly: spis.odp };
  }
  let widok = wybierzWidokPracowni(spis.odp.rzeczy);
  if (widok) return { ok: true, widok, duplikaty: spis.odp.rzeczy.filter((x) => x?.rodzaj === 'widok/1' && x.cechy?.nazwa === NAZWA_WIDOKU && x.cechy?.opis === ZNACZNIK_WIDOKU && !x.odlozone).length > 1 };

  const zapis = await post({
    op: OP(),
    co: 'poloz',
    rodzaj: 'widok/1',
    obszar,
    cechy: {
      nazwa: NAZWA_WIDOKU,
      opis: ZNACZNIK_WIDOKU,
    },
  });
  if (zapis.status >= 200 && zapis.status < 300 && zapis.odp.ok !== false && zapis.odp.skutek !== 'propozycja') {
    const ponownie = await get(sciezka);
    widok = wybierzWidokPracowni(ponownie.odp?.rzeczy);
    if (widok) return { ok: true, widok, utworzono: true };
  }

  // Dwie karty mogły wystartować równolegle. Po konflikcie ponawiamy odczyt i przyjmujemy istniejącą rzecz;
  // nie tworzymy alternatywnego publicznego widoku ani drugiego obszaru.
  const poBledzie = await get(sciezka);
  widok = wybierzWidokPracowni(poBledzie.odp?.rzeczy);
  if (widok) return { ok: true, widok, duplikaty: true };
  return { ok: false, powod: 'nie-mozna-utworzyc-prywatnej-pracowni', szczegoly: zapis.odp };
}

export async function podlaczPamiecPracowni({
  stol,
  stolPrzedStartem = stol,
  getStolLokalny = () => stol,
  getLicznikZmianLokalnych = () => 0,
  licznikZmianPrzyWejsciu = null,
  czyLokalnyZapisIstnial = true,
  przywroc,
  stanLokalny = null,
  onStatus = () => {},
  adresProjektu = () => null,
  teraz = () => Date.now(),
  zaplanuj = (fn, ms) => setTimeout(fn, ms),
  odwolaj = (uchwyt) => clearTimeout(uchwyt),
} = {}) {
  if (typeof przywroc !== 'function') throw new Error('Pracownia potrzebuje funkcji przywracania kompozycji.');
  // Domyślnie zachowujemy dotychczasowe zachowanie adaptera. Powłoka może jednak
  // przekazać licznik z chwili uruchomienia modułu, przed własnymi await-ami.
  const licznikNaStarcie = Number.isFinite(licznikZmianPrzyWejsciu)
    ? licznikZmianPrzyWejsciu
    : (Number(getLicznikZmianLokalnych()) || 0);
  let opis;
  try {
    const wynik = await get('opis?czesci=czytasz_jako,obszary');
    if (wynik.status !== 200 || wynik.odp.ok === false) {
      onStatus({ tryb: 'lokalnie', powod: 'brak-wejscia', opis: wynik.odp?.blad || 'Miejsce nie potwierdziło tożsamości.' });
      return null;
    }
    opis = wynik.odp;
  } catch (e) {
    onStatus({ tryb: 'lokalnie', powod: 'brak-sieci', opis: String(e?.message || e) });
    return null;
  }

  // Nie polegamy na samym ciasteczku ani lokalnym tokenie. Tożsamość rozstrzyga Worker/Miejsce.
  if (opis.czytasz_jako?.rola !== 'wlasciciel' || opis.czytasz_jako?.pewnosc !== 'klucz') {
    onStatus({ tryb: 'lokalnie', powod: 'nie-wlasciciel', opis: 'Układ zostaje lokalny; trwały zapis jest tylko dla potwierdzonego właściciela.' });
    return null;
  }

  const obszar = obszarPrywatnyId(opis);
  if (!obszar) {
    onStatus({ tryb: 'lokalnie', powod: 'brak-prywatnego-obszaru', opis: 'Nie ma dostępnego obszaru „Twoja Jaskinia”. Nie zapisuję kompozycji w obszarze publicznym.' });
    return null;
  }

  const znalezienie = await znajdzLubUtworzWidok(obszar);
  if (!znalezienie.ok) {
    onStatus({ tryb: 'lokalnie', powod: znalezienie.powod, opis: znalezienie.szczegoly?.blad || znalezienie.powod });
    return null;
  }

  const widok = znalezienie.widok;
  const lokal = stanLokalny || lokalnyMagazynSesji(widok.id);
  let silnik;
  const odswiezStanZDomu = async () => {
    const puls = await get('puls');
    if (puls.status !== 200 || puls.odp.ok === false || !Number.isInteger(puls.odp.akt)) return false;
    await silnik.dogon(puls.odp.akt);
    return true;
  };
  const odzyskajMoje = async () => {
    if (!(await odswiezStanZDomu())) return 0;
    const utracone = ustapioneKompozycji(silnik?.stan?.().ustapione);
    if (!utracone.reszta.length) {
      onStatus({ tryb: 'w-domu', powod: 'ustapienia-rozwiazane', opis: 'Konflikt został już rozstrzygnięty w Miejscu.' });
      return 0;
    }
    // Najpierw zapisujemy odzyskaną kompozycję w jej właściwym, lokalnym magazynie.
    // Dopiero potem silnik usuwa dziennik. Przerwanie między tymi krokami nie może
    // pozostawić strony bez lokalnego układu i bez jedynej kopii przegranej pracy.
    const dokument = silnik.dokument;
    for (const x of utracone.reszta) {
      if (!Object.hasOwn(x, 'nasze') || x.nasze === undefined) {
        onStatus({ tryb: 'problem', powod: 'odzyskanie-niepelne', opis: 'Przegrana zmiana usuwała całą kompozycję. Dziennik pozostaje zachowany; wybierz układ z Miejsca albo odzyskaj go po przywróceniu lokalnej kompozycji.' });
        return 0;
      }
      dokument.uklad[x.klucz] = x.nasze;
    }
    const odzyskanaKompozycja = dokument.uklad.pracownia;
    if (!odzyskanaKompozycja || !odtworz(odzyskanaKompozycja, { wymagajTrwalegoZapisu: true })) return 0;

    // Lokalny stół został już zapisany. Teraz można bezpiecznie zatwierdzić
    // odzyskanie w silniku i usunąć minimalny dziennik konfliktu.
    const ile = silnik?.przywrocMoje?.(utracone) || 0;
    if (!ile) {
      onStatus({ tryb: 'problem', powod: 'odzyskanie-niepotwierdzone', opis: 'Lokalna kompozycja została odtworzona, ale silnik nie potwierdził odzyskania. Zachowuję możliwość ponowienia.' });
      return 0;
    }
    onStatus({ tryb: 'w-domu', powod: 'odzyskano', opis: 'Przywrócono Twoją kompozycję; zapisuję ją w prywatnym widoku.' });
    return ile;
  };
  const przyjmijNowsze = async () => {
    if (!(await odswiezStanZDomu())) return false;
    const biezace = silnik?.dokument?.uklad?.pracownia;
    if (!biezace || !odtworz(biezace)) return false;
    const utracone = ustapioneKompozycji(silnik?.stan?.().ustapione);
    if (utracone.reszta.length) silnik.zapomnijUstapione(utracone);
    onStatus({ tryb: 'w-domu', powod: 'przyjeto-nowsze', opis: 'Przyjęto aktualną kompozycję z Miejsca.' });
    return true;
  };
  const pokazOdzyskaneUstapienia = () => {
    const utracone = ustapioneKompozycji(silnik?.stan?.().ustapione);
    if (!utracone.reszta.length) return false;
    onStatus({
      tryb: 'problem',
      powod: 'ustapione',
      odzyskaj: odzyskajMoje,
      przyjmij: przyjmijNowsze,
      opis: 'Po poprzedniej sesji zachowano Twoją przegraną kompozycję. Możesz ją przywrócić albo świadomie przyjąć układ z Miejsca.',
    });
    return true;
  };
  silnik = stanPrzestrzeni({
    widok: widok.id,
    czytaj: get,
    pisz: post,
    lokalny: lokal,
    teraz,
    zaplanuj,
    odwolaj,
    wlasciciel: true,
    ja: opis.czytasz_jako.imie || 'właściciel',
    dawcy: { ZnaneAkty },
    powiedz: (kod, szczegoly) => {
      const utracone = ustapioneKompozycji(szczegoly);
      if (kod === 'ustapione' && !utracone.reszta.length) return;
      onStatus({
        tryb: kod === 'odczyt' || kod === 'siec' || kod === 'ustapione' ? 'problem' : 'uwaga',
        powod: kod,
        odzyskaj: kod === 'ustapione' ? odzyskajMoje : null,
        przyjmij: kod === 'ustapione' ? przyjmijNowsze : null,
        opis: kod === 'kolizja' ? 'Kompozycja zmieniła się na innym urządzeniu; sprawdzam obie wersje.' :
          kod === 'ustapione' ? 'Równoległa zmiana kompozycji ustąpiła nowszemu zapisowi. Możesz wybrać nowszy układ albo odzyskać swój.' :
          kod === 'odczyt' ? ('Nie udało się odczytać widoku: ' + String(szczegoly?.message || 'Miejsce nie odpowiedziało prawidłowo.')) :
          kod === 'siec' ? ('Problem z połączeniem z Miejscem: ' + String(szczegoly?.message || 'spróbuję ponownie.')) :
          kod === 'odmowa' ? (szczegoly?.odp?.blad || 'Miejsce odmówiło zapisu.') : String(kod),
      });
    },
  });

  await silnik.start();
  let poprawnieZainicjowano = true;
  let ostatniaKompozycja = null;
  let wymagaWyboruLokalnegoZdalnego = false;
  const odtworz = (wartosc, { wymagajTrwalegoZapisu = false } = {}) => {
    if (!wartosc) return false;
    const ekran = ekranTeraz();
    if (!ekran) return false;
    const stanBiezacy = getStolLokalny();
    const wynik = odtworzKompozycje(wartosc, ekran, { adresProjektu, stanLokalny: { uklady: stanBiezacy?.uklady || [] } });
    if (!wynik.ok) {
      onStatus({ tryb: 'problem', powod: wynik.powod, opis: 'Zapisana kompozycja ma nieznany albo uszkodzony format. Lokalnego układu nie nadpisuję.' });
      return false;
    }
    // Zwykłe odtwarzanie może działać także w pamięci, gdy localStorage jest niedostępny.
    // Tylko odzyskanie przegranej pracy wymaga potwierdzenia trwałego zapisu przed usunięciem dziennika.
    const trwalePrzywrocono = przywroc(wynik.stol, { wymagajTrwalegoZapisu });
    if (wymagajTrwalegoZapisu && trwalePrzywrocono === false) {
      onStatus({ tryb: 'problem', powod: 'lokalny-zapis-odrzucony', opis: 'Nie udało się potwierdzić trwałego zapisu lokalnego układu. Zachowuję dziennik odzyskiwania.' });
      return false;
    }
    ostatniaKompozycja = JSON.stringify(wartosc);
    return true;
  };

  const poczatkowa = silnik.dokument.uklad.pracownia;
  const lokalnieZmienionoPodczasStartu = (Number(getLicznikZmianLokalnych()) || 0) > licznikNaStarcie;
  const lokalnyStol = getStolLokalny() || stol;
  const lokalnaKompozycja = zapiszKompozycje(lokalnyStol, ekranTeraz());
  const lokalnaTresc = lokalnaKompozycja.ok ? JSON.stringify(lokalnaKompozycja.wartosc) : null;
  const lokalnaKompozycjaPrzedStartem = zapiszKompozycje(stolPrzedStartem || stol, ekranTeraz());
  const lokalnaTrescPrzedStartem = lokalnaKompozycjaPrzedStartem.ok ? JSON.stringify(lokalnaKompozycjaPrzedStartem.wartosc) : null;
  const zdalnaTresc = poczatkowa ? JSON.stringify(poczatkowa) : null;
  let wyborLokalnyZdalny = null;
  const przyjmijZdalnaKompozycje = async () => {
    const puls = await get('puls');
    if (puls.status !== 200 || puls.odp.ok === false || !Number.isInteger(puls.odp.akt)) return false;
    await silnik.dogon(puls.odp.akt);
    const aktualna = silnik.dokument.uklad.pracownia;
    if (!aktualna || !odtworz(aktualna)) return false;
    wymagaWyboruLokalnegoZdalnego = false;
    ostatniaKompozycja = JSON.stringify(aktualna);
    onStatus({ tryb: 'w-domu', powod: 'przyjeto-zapis-z-domu', opis: 'Użyto najnowszej kompozycji z prywatnego Miejsca.' });
    // Konflikt lokalny/zdalny to osobna decyzja. Nie może po cichu skasować
    // dziennika starszej, przegranej kompozycji z poprzedniej sesji.
    pokazOdzyskaneUstapienia();
    return true;
  };
  const zachowajLokalnaKompozycje = async () => {
    const aktualna = zapiszKompozycje(getStolLokalny() || stol, ekranTeraz());
    if (!aktualna.ok) return false;
    const tresc = JSON.stringify(aktualna.wartosc);
    const zmieniono = silnik.ustawPoleUkladu('pracownia', aktualna.wartosc);
    if (!zmieniono) return false;
    wymagaWyboruLokalnegoZdalnego = false;
    ostatniaKompozycja = tresc;
    onStatus({ tryb: 'problem', powod: 'zapisuje-lokalna-kompozycje', opis: 'Zachowuję kompozycję z tego urządzenia w prywatnym Miejscu.' });
    await silnik.wyslij();
    const stanPoZapisie = silnik.stan();
    if (stanPoZapisie.wKolejce) {
      onStatus({ tryb: 'problem', powod: 'lokalna-kompozycja-oczekuje', opis: 'Twoja kompozycja jest zachowana lokalnie i czeka na zapis w Miejscu.' });
    } else {
      onStatus({ tryb: 'w-domu', powod: 'zachowano-lokalna-kompozycje', opis: 'Zachowano kompozycję z tego urządzenia w prywatnym Miejscu.' });
    }
    pokazOdzyskaneUstapienia();
    return true;
  };
  const lokalnyBylRoznyPrzedStartem = czyLokalnyZapisIstnial && lokalnaTrescPrzedStartem && lokalnaTrescPrzedStartem !== zdalnaTresc;
  if (poczatkowa && lokalnyBylRoznyPrzedStartem && lokalnaTresc) {
    // Starszy lokalny stół może zawierać pracę z okresu bez wejścia albo sprzed uruchomienia synchronizacji.
    // Nie przykrywamy go zapisem z drugiego urządzenia (ani odwrotnie): właściciel wybiera świadomie.
    wymagaWyboruLokalnegoZdalnego = true;
    poprawnieZainicjowano = false;
    ostatniaKompozycja = zdalnaTresc;
    wyborLokalnyZdalny = {
      odzyskaj: zachowajLokalnaKompozycje,
      przyjmij: przyjmijZdalnaKompozycje,
      odzyskajNazwa: 'Zachowaj ten układ',
      przyjmijNazwa: 'Użyj układu w Miejscu',
    };
    onStatus({
      tryb: 'problem',
      powod: 'rozne-kompozycje',
      opis: 'Układ zapisany w tym urządzeniu różni się od prywatnego układu w Miejscu. Nie wybieram za Ciebie.',
      ...wyborLokalnyZdalny,
    });
  } else if (poczatkowa && !lokalnieZmienionoPodczasStartu) {
    poprawnieZainicjowano = odtworz(poczatkowa);
  } else {
    // Gdy ręka zmieniła lokalny stół podczas pobierania danych, nie przykrywamy jej zdalnym układem.
    // Wprowadzamy tę kompozycję jako lokalną gałąź nad przodkiem właśnie odczytanym przez silnik;
    // ewentualny równoległy zapis drugiego urządzenia przejdzie przez zwykły jawny konflikt 409.
    const aktualnyStol = getStolLokalny() || stol;
    const startowa = zapiszKompozycje(aktualnyStol, ekranTeraz());
    if (startowa.ok) {
      const zapisanoDoStanu = silnik.ustawPoleUkladu('pracownia', startowa.wartosc);
      if (zapisanoDoStanu) ostatniaKompozycja = JSON.stringify(startowa.wartosc);
      else {
        poprawnieZainicjowano = false;
        onStatus({ tryb: 'problem', powod: 'widok-tylko-do-odczytu', opis: 'Miejsce udostępniło nowszą wersję dokumentu. Pracownia niczego w niej nie nadpisze.' });
      }
    } else {
      poprawnieZainicjowano = false;
      onStatus({ tryb: 'problem', powod: startowa.powod, opis: 'Nie udało się przygotować układu do zapisu w Miejscu.' });
    }
  }

  function zapisz(aktualnyStol) {
    // Dopóki właściciel nie rozstrzygnie rozbieżności lokalnego stołu i widoku w Miejscu,
    // gesty zostają w lokalnej kopii; nie zapisujemy jednej strony konfliktu w tle.
    if (wymagaWyboruLokalnegoZdalnego) return false;
    const ekran = ekranTeraz();
    if (!ekran) return false;
    const wynik = zapiszKompozycje(aktualnyStol, ekran);
    if (!wynik.ok) {
      onStatus({ tryb: 'problem', powod: wynik.powod, opis: 'Ten układ nie może zostać zapisany w Miejscu; lokalna kopia nadal działa.' });
      return false;
    }
    const tresc = JSON.stringify(wynik.wartosc);
    if (tresc === ostatniaKompozycja) return false;
    const zmieniono = silnik.ustawPoleUkladu('pracownia', wynik.wartosc);
    if (zmieniono) ostatniaKompozycja = tresc;
    return zmieniono;
  }

  let doganianie = false;
  async function dogon() {
    if (doganianie || document.visibilityState === 'hidden' || wymagaWyboruLokalnegoZdalnego) return;
    doganianie = true;
    try {
      const puls = await get('puls');
      if (puls.status !== 200 || puls.odp.ok === false || !Number.isInteger(puls.odp.akt)) return;
      const wynik = await silnik.dogon(puls.odp.akt);
      if (wynik?.zmieniony || wynik?.scalono) {
        const nowa = silnik.dokument.uklad.pracownia;
        const maPrzegranaKompozycje = ustapioneKompozycji(silnik.stan()?.ustapione).reszta.length > 0;
        // Silnik zna już zwycięski stan Miejsca, ale dopóki właściciel nie rozstrzygnie
        // przegranego układu, lokalny stół nadal jest jedyną trwałą kopią pracy tej karty.
        // Nie przykrywamy go automatycznie zwycięską kompozycją z drugiej karty.
        if (!maPrzegranaKompozycje && nowa && JSON.stringify(nowa) !== ostatniaKompozycja) odtworz(nowa);
      }
    } catch (e) {
      onStatus({ tryb: 'problem', powod: 'siec', opis: 'Nie udało się pobrać zmian Pracowni z Miejsca: ' + String(e?.message || e) });
    } finally { doganianie = false; }
  }

  const naWidocznosc = () => {
    if (document.visibilityState === 'hidden') { silnik.schowaj(); return; }
    void dogon();
  };
  document.addEventListener('visibilitychange', naWidocznosc);
  const timer = setInterval(() => { if (document.visibilityState === 'visible') void dogon(); }, 60000);
  addEventListener('pagehide', () => { silnik.schowaj(); clearInterval(timer); }, { once: true });

  const stanPoStarcie = silnik.stan();
  if (poprawnieZainicjowano && stanPoStarcie.tryb !== 'tylko-odczyt' && stanPoStarcie.powod !== 'odczyt' && stanPoStarcie.powod !== 'nowsza-wersja') {
    onStatus({
      tryb: 'w-domu',
      powod: znalezienie.utworzono ? 'utworzono-widok' : 'gotowe',
      opis: znalezienie.duplikaty ? 'Znaleziono więcej niż jeden widok o nazwie „Pracownia”; używam najstarszego.' : 'Kompozycja Pracowni zapisuje się prywatnie w „Twojej Jaskini”.',
      widok: widok.id,
      wersja: stanPoStarcie.wersja,
    });
  } else if (stanPoStarcie.tryb === 'tylko-odczyt' && poprawnieZainicjowano) {
    onStatus({ tryb: 'problem', powod: 'widok-tylko-do-odczytu', opis: 'Miejsce udostępniło nowszą wersję dokumentu. Pracownia niczego w niej nie nadpisze.' });
  }
  if (!wymagaWyboruLokalnegoZdalnego) pokazOdzyskaneUstapienia();

  return {
    widok: widok.id, silnik, zapisz, dogon, odtworz,
    przywrocMoje: odzyskajMoje, przyjmijNowsze,
    wyborLokalnyZdalny,
  };
}
