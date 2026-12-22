// Wersje do zagrania (11 XII 2026, linia Fable, zlecenie N5). Status: próba (TYMCZASOWE.md).
//
// Po co. Druga z czterech podstaw Jaskini to granie: wejść, kliknąć i grać, także w starsze wersje, i porównać dwie obok
// siebie. Do dziś dom znał jedno „Zagraj” na repozytorium (cecha strona). Ten moduł kładzie wersje jako rzeczy domu
// (rodzaj wersja/1): widzą je agenci, mają historię, a twarz dostaje je w dokumencie Jaskini (jaskinia-dane.mjs).
//
// Skąd dom wie o wersjach, też jest daną: rzecz zrodlo-wersji/1 (projekt, adres publicznego pliku-wskaźnika, wzór adresu
// wersji, format). Drugi projekt to położenie drugiej takiej rzeczy, nie zmiana kodu, o ile mówi jednym ze znanych formatów
// (FORMATY niżej; „lista/1” jest ogólny i każdy projekt może go wystawić).
//
// Jak chodzi. Dom sam, poza pętlą rzutu i obejścia: alarm Miejsca woła `przebiegWersji`, gdy `poraNaWersje` mówi, że minęło
// OKRES_MS od ostatniego przebiegu (bramka w meta tego Miejsca). Przebieg:
//   1. czyta plik-wskaźnik każdego źródła (publiczny plik, bez klucza);
//   2. sprawdza adresy wersji żądaniem HEAD, każdą najwyżej raz na SPRAWDZENIE_CO_MS (doba), najwyżej NAJWIECEJ_HEAD na przebieg;
//   3. gdy jakaś wersja nie ma nazwy albo daty, pyta raz o publiczną historię pliku-wskaźnika (z kluczem obserwatora, gdy dom go
//      ma; bez klucza GitHub zwykle odmawia adresom Cloudflare) i bierze z opisów commitów nazwę i chwilę wydania;
//   4. zapisuje TYLKO to, co się zmieniło (nowa wersja, zmiana stanu, dociągnięta nazwa), najwyżej SUFIT_RUCHOW ruchów.
// Nieznane to nie zero: wskaźnik, który nie odpowiada albo jest zepsuty, nie rusza niczego, co dom już ma; wersja, której
// nie ma już we wskaźniku, zostaje (adres zwykle dalej działa, a HEAD powie, gdy przestanie); błąd sieci przy HEAD nie zmienia stanu.
//
// Koszt (zmierzone tools/koszt.mjs, liczby w docs/dane-jaskini.md): przebieg, w którym nic się nie zmieniło, nie zapisuje ani
// jednej rzeczy ani aktu; zapisuje jeden wiersz meta (bramka czasu i chwile sprawdzeń), bo bez niego bramka nie przeżyje uśpienia obiektu.
import { poprawnyAdres, AUTOMAT } from './srodowisko.mjs';
import { skrot } from './miejsce.mjs';

// To samo imię co w obserwator.mjs (automat, który prowadzi obszar Fakty). Nie importujemy go stamtąd, bo obserwator
// importuje jaskinia-dane.mjs, a ta ten moduł: krąg modułów.
const OBSERWATOR = 'obserwator';

export const RODZAJ_WERSJI = 'wersja/1';
export const RODZAJ_ZRODLA = 'zrodlo-wersji/1';
export const KLUCZ_STANU = 'pochodne:wersje:stan'; // „pochodne:” nie idzie do wywozu domu (przy 72 wersjach kopia nie dawała się wwieźć); przebieg liczy go od nowa.
// JSON { ostatni, wroc, sprawdzone: { <commit>: ms }, porazki: { <commit>: ms }, historia, zrodla: { <id>: powód } }
export const OKRES_MS = 6 * 60 * 60 * 1000;
export const SPRAWDZENIE_CO_MS = 24 * 60 * 60 * 1000;
export const NAJWIECEJ_HEAD = 12;
export const SUFIT_RUCHOW = 20;
// Twardy sufit wierszy zapisanych przez przebieg, gdy Miejsce je liczy (Cloudflare): po nim przebieg przestaje pisać.
export const SUFIT_WIERSZY = 600;
// Najwięcej podżądań jednego przebiegu (plan darmowy Workers: 50 na wywołanie; przebieg idzie w osobnym obudzeniu).
const NAJWIECEJ_PODZADAN = 30;
const NAJWIECEJ_WERSJI_ZE_ZRODLA = 40;
// Wersja jest martwa dopiero po dwóch kolejnych nieudanych sprawdzeniach (404, 410) w odstępie co najmniej tylu godzin:
// GitHub Pages bywa chwilowo 404 w trakcie wdrożenia. Pierwsza porażka idzie tylko do meta (porazki), a wersja ze sprawdzeniem
// po porażce wraca do kolejki HEAD po tym odstępie, nie po dobie.
export const ODSTEP_MARTWEJ_MS = 3 * 60 * 60 * 1000;
// Nowa wersja ma stać w domu w kilka minut, nie po sześciu godzinach. Żywy dom widzi push rzutem oka (rzut.mjs): gdy przyszedł do
// projektu, który ma źródło, przebieg idzie po PO_PUSHU_MS (raw.githubusercontent.com trzyma stary plik do pięciu minut). Strona
// świeżej wersji zwykle jeszcze się wtedy buduje, więc jest pytana co PONOW_MS, najdłużej przez PONAWIAJ_PRZEZ_MS.
export const PO_PUSHU_MS = 5 * 60 * 1000;
export const PONOW_MS = 10 * 60 * 1000;
const PONAWIAJ_PRZEZ_MS = 2 * 60 * 60 * 1000;

// --- dokąd dom w ogóle wolno pytać (granica w kodzie, nie w danych) -------------------------------------------------------
// Źródło wersji jest rzeczą w obszarze Fakty, więc jego adresy pisze ktoś z zewnątrz kodu. Dom wysyła żądania wersji wyłącznie
// pod https i wyłącznie do tych hostów; klucz GitHuba idzie wyłącznie do api.github.com. Przekierowań nie śledzimy samoczynnie:
// każde jest sprawdzane tą samą funkcją (najwyżej trzy). Adres z IP, z portem, z użytkownikiem albo z hostem spoza listy odpada.
export const HOSTY_WERSJI = Object.freeze(['raw.githubusercontent.com', 'api.github.com']);
const WZOR_PAGES = /^[a-z0-9](?:[a-z0-9-]{0,38})\.github\.io$/;
export function adresDozwolony(adres) {
  if (typeof adres !== 'string' || adres.length > 2000) return false;
  let u;
  try { u = new URL(adres); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase();
  return HOSTY_WERSJI.includes(host) || WZOR_PAGES.test(host);
}
// Wszystkie adresy, które źródło każe domowi odwiedzić (wskaźnik i wzór z przykładowym commitem); pierwszy niedozwolony albo null.
export function niedozwolonyAdresZrodla(c) {
  if (!adresDozwolony(c && c.wskaznik)) return 'wskaźnik: ' + String(c && c.wskaznik).slice(0, 120);
  if (c.wzor != null && !adresDozwolony(String(c.wzor).replaceAll('{commit}', '0'.repeat(40)))) return 'wzór adresu wersji: ' + String(c.wzor).slice(0, 120);
  return null;
}
// W formacie lista/1 pojedynczy wpis może podać adres: musi pasować do źródła (host wzoru, a bez wzoru host właściciela projektu),
// inaczej wskaźnik mógłby podsunąć obcą stronę *.github.io pod „Zagraj” (druga linia Muse na #324, 22 XII 2026).
function adresZgodnyZeZrodlem(adres, c, commit) {
  let u;
  try { u = new URL(adres); } catch { return false; }
  if (c.wzor != null) {
    try { return u.origin === new URL(String(c.wzor).replaceAll('{commit}', commit)).origin; } catch { return false; }
  }
  const host = u.hostname.toLowerCase();
  if (!WZOR_PAGES.test(host)) return true;
  const wlasciciel = String(c.projekt || '').split('/')[0].toLowerCase();
  return !!wlasciciel && host === `${wlasciciel}.github.io`;
}
const WZOR_COMMITA = /^[0-9a-f]{40}$/;
const krotko = (e) => String((e && e.message) || e).slice(0, 160);
const tekst = (w, max = 200) => (typeof w === 'string' && w.trim() ? w.trim().slice(0, max) : null);
const czasOk = (w) => typeof w === 'string' && w.length <= 40 && /^\d{4}-\d{2}-\d{2}T/.test(w) && !Number.isNaN(Date.parse(w));

// Cechy, którymi przebieg zarządza (porównanie „czy coś się zmieniło”). `sprawdzona` zmienia się tylko razem ze stanem:
// codzienne potwierdzenie bez zmiany idzie do meta (jak potwierdzenia GraphQL obserwatora), bo inaczej każda wersja
// robiłaby nową wersję rzeczy co dobę.
const SLAD = 'wersje'; // tak podpisuje akty przebieg; po tym poznajemy, co o wersji powiedział sam dom
const ZARZADZANE = ['projekt', 'nazwa', 'adres', 'galaz', 'commit', 'kiedy', 'stan', 'powod', 'sprawdzona', 'zrodlo', 'widziana', 'numer'];

// --- kto co mówi o wersji -----------------------------------------------------------------------------------------------
// Obszar Fakty prowadzą agenci, więc przy wersji i przy źródle bywa cudza ręka. Od 22 XII każde „Zagraj” otwiera adres z wersji,
// więc podstawiony adres stałby pod zielonym guzikiem właściciela. Atak drugiej linii (22 XII, wersje-atak.test.mjs) zrobił to na
// trzy sposoby, za każdym razem cudzą treścią, która zmieniła podpis: obserwator faktów odkładał udawaną gałąź razem z dopisanym
// adresem, a właściciel odkładał, przywracał albo przenosił rzecz, której treści guzik mu nie pokazywał. Dlatego:
// - o wersji mówi tylko przebieg (jego akty mają ślad „wersje”), nikt inny, także nie ręka właściciela. Nazwę i obraz może jej dać
//   każdy mieszkaniec: cudzy ruch niczego nie wyłącza i niczego nie podmienia;
// - o źródle mówi właściciel albo zasiew, a autorem jest ten, kto pierwszy położył TE CECHY pod TYM RODZAJEM: odłożenie, przywrócenie
//   i przeniesienie cech nie zmieniają, więc nie są zgodą na treść. Historia bez limitu: dwieście cudzych ruchów nie zmienia autora.
function trescZrodla(s, x) {
  const autor = new Map();
  let wynik = null;
  for (const a of s.historia(x.id)) {
    const z = s._zeZapisu(a.zapis);
    if (!z || z.rodzaj !== x.rodzaj) continue;
    const k = JSON.stringify(z.cechy);
    if (!autor.has(k)) autor.set(k, a.kto);
    if ([s.wlasciciel, AUTOMAT].includes(autor.get(k))) wynik = z.cechy;
  }
  return wynik;
}
function domWersji(s, x) {
  if (x.zmienil === OBSERWATOR) {
    if (!s) return x.cechy;
    const ost = s.q(`SELECT cialo FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr DESC LIMIT 1`, 'rzecz:' + x.id)[0];
    if (ost && ost.cialo === SLAD) return x.cechy;
  }
  if (!s) return null;
  const a = s.q(`SELECT a.zapis FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.co = 'przesun' AND a.kto = ? AND a.cialo = ? AND z.rodzaj = ? ORDER BY a.nr DESC LIMIT 1`,
    'rzecz:' + x.id, OBSERWATOR, SLAD, RODZAJ_WERSJI)[0];
  return a ? s._zeZapisu(a.zapis)?.cechy ?? null : null;
}
const zNadanym = (dom, x) => ({ ...dom, nazwa: tekst(x.cechy.nazwa) || dom.nazwa, obraz: x.cechy.obraz });
const krotkaNazwa = (commit) => 'wersja ' + commit.slice(0, 7);

// --- formaty plików-wskaźników ------------------------------------------------------------------------------------------
// Każdy zwraca listę { commit, nazwa?, kiedy?, adres? } od najnowszej albo rzuca, gdy plik nie jest tym, czym miał być.
export const FORMATY = {
  // Wskaźnik okna Jaskini w JV Web (workflow owner-preview-pages.yml): bieżący commit i do 8 poprzednich, od najnowszego.
  'jv-wskaznik/1': (d) => {
    if (!d || typeof d !== 'object' || typeof d.schema !== 'string' || !/POINTER/i.test(d.schema)) throw new Error('to nie jest wskaźnik JV (brak pola schema z POINTER)');
    if (!WZOR_COMMITA.test(String(d.sourceCommit || ''))) throw new Error('wskaźnik bez poprawnego sourceCommit');
    const historia = Array.isArray(d.history) ? d.history : [];
    return [d.sourceCommit, ...historia].map((c) => ({ commit: String(c || '').toLowerCase() }));
  },
  // Ogólny: { wersje: [{ commit, nazwa?, kiedy?, adres? }] } od najnowszej. Każdy projekt może go wystawić.
  'lista/1': (d) => {
    if (!d || !Array.isArray(d.wersje)) throw new Error('lista/1: brak tablicy wersje');
    return d.wersje.map((w) => ({ commit: String((w && w.commit) || '').toLowerCase(), nazwa: tekst(w && w.nazwa), kiedy: czasOk(w && w.kiedy) ? w.kiedy : null, adres: w && w.adres }));
  },
};

// Nazwa i chwila wydania z opisu commita pliku-wskaźnika: „preview: … at 47e8e55 (a run carries …)”.
export function wydanieZOpisu(opis) {
  const m = /\bat ([0-9a-f]{7,40})\b(?: \(([^)\n]{1,200})\))?/.exec(String(opis || '').split('\n')[0]);
  return m ? { skrot: m[1], nazwa: m[2] ? m[2].trim() : null } : null;
}

// Czy już pora na przebieg (bramka czasu). Czyta jeden wiersz meta; nic nie pisze.
export function czytajStan(rdzen) {
  try {
    const s = JSON.parse(rdzen.meta(KLUCZ_STANU) || 'null');
    const ob = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    if (s && typeof s === 'object') return { ostatni: Number(s.ostatni) || 0, wroc: Number(s.wroc) || 0, sprawdzone: ob(s.sprawdzone), porazki: ob(s.porazki), historia: Number(s.historia) || 0, zrodla: ob(s.zrodla) };
  } catch { /* zepsuty stan to brak stanu */ }
  return { ostatni: 0, wroc: 0, sprawdzone: {}, porazki: {}, historia: 0, zrodla: {} };
}
export function poraNaWersje(rdzen, teraz, okresMs = OKRES_MS) {
  const { ostatni, wroc } = czytajStan(rdzen);
  return teraz - ostatni >= okresMs || (wroc > 0 && teraz >= wroc);
}
// Push w którymś z tych repozytoriów (nazwy z GitHuba): gdy projekt ma źródło wersji, umawia przebieg. Jeden wiersz meta.
export function wersjePoPushu(s, nazwy, teraz) {
  const ma = new Set(s.wszystkie({ rodzaj: RODZAJ_ZRODLA }).map((z) => String(z.cechy.projekt || '').toLowerCase().split('/').pop()));
  if (!nazwy.some((n) => ma.has(String(n).toLowerCase()))) return false;
  s.r.ustawMeta(KLUCZ_STANU, JSON.stringify({ ...czytajStan(s.r), wroc: teraz + PO_PUSHU_MS }));
  return true;
}

// --- przebieg -----------------------------------------------------------------------------------------------------------
export async function przebiegWersji(s, { fetchFn = fetch, token = null, teraz = Date.now(), licznik = null, sufitRuchow = SUFIT_RUCHOW, sufitWierszy = SUFIT_WIERSZY, najwiecejHead = NAJWIECEJ_HEAD } = {}) {
  const wynik = { ok: false, zrodla: 0, wersje: 0, nowe: 0, zmienione: 0, bez_zmian: 0, sprawdzone_head: 0, zadan: 0, sufit: false, luki: [] };
  const naStart = licznik ? { czytane: licznik.czytane, zapisane: licznik.zapisane } : null;
  const iso = new Date(teraz).toISOString();
  const czysc = (x) => (token && String(token).length >= 4 ? JSON.parse(JSON.stringify(x).split(String(token)).join('[token]')) : x);
  let zadan = 0;
  // Jedyna droga do sieci w przebiegu: lista hostów, ręczne przekierowania, klucz tylko do api.github.com.
  const pobierz = async (url, opcje = {}) => {
    let adres = url;
    for (let skok = 0; skok <= 3; skok++) {
      if (!adresDozwolony(adres)) throw new Error(skok ? 'przekierowanie poza dozwolone hosty: ' + String(adres).slice(0, 120) : 'adres poza dozwolonymi hostami: ' + String(adres).slice(0, 120));
      if (zadan >= NAJWIECEJ_PODZADAN) throw new Error('limit podżądań przebiegu');
      zadan++;
      const naglowki = { ...(opcje.headers || {}) };
      if (new URL(adres).hostname !== 'api.github.com') delete naglowki.authorization;
      const o = await fetchFn(adres, { ...opcje, headers: naglowki, redirect: 'manual' });
      const dokad = o.status >= 300 && o.status < 400 && o.headers && typeof o.headers.get === 'function' ? o.headers.get('location') : null;
      if (!dokad) return o;
      try { adres = new URL(dokad, adres).href; } catch { throw new Error('zepsute przekierowanie'); }
    }
    throw new Error('za dużo przekierowań');
  };
  const stan = czytajStan(s.r);
  const sprawdzone = { ...stan.sprawdzone };
  const porazki = { ...stan.porazki };
  const zrodlaStan = {};
  let stanZapisany = false;
  let historiaPytana = stan.historia, wroc = 0;
  // świeża wersja, której strona jeszcze nie wstała: nigdy nie odpowiedziała, a od pierwszego 404 minęło niewiele
  const budujeSie = (commit, st) => st === 'nieznany' && porazki[commit] > 0 && teraz - porazki[commit] < PONAWIAJ_PRZEZ_MS;
  let ruchow = 0;
  const moznaPisac = () => {
    if (ruchow >= sufitRuchow) return false;
    if (naStart && licznik.zapisane - naStart.zapisane >= sufitWierszy) return false;
    return true;
  };
  try {
    const obszar = s.r.meta('obszar_fakty');
    if (!obszar) { wynik.luki.push({ gdzie: 'ustawienia', blad: 'w Miejscu nie ma obszaru Fakty (zasiew się nie odbył)' }); return zakoncz(); }
    // odłożone źródło nie jest czytane (jego wersje zostają), ale karta o tym mówi: inaczej nowe wersje przestałyby przychodzić po cichu
    const wszystkieZrodla = s.wszystkie({ rodzaj: RODZAJ_ZRODLA, odlozone: 'razem' }), zrodla = wszystkieZrodla.filter((z) => !z.odlozone);
    const oProjekcie = (z) => String(z.cechy.projekt || '').toLowerCase();
    for (const z of wszystkieZrodla) if (z.odlozone && !zrodla.some((y) => oProjekcie(y) === oProjekcie(z))) zrodlaStan[z.id] = { projekt: String(z.cechy.projekt || '').slice(0, 140), powod: 'odłożone (' + String(z.zmienil).slice(0, 40) + '), więc nowe wersje nie przychodzą' };
    wynik.zrodla = zrodla.length;
    const repo = new Map();
    for (const x of s.wszystkie({ rodzaj: 'repo/1' })) if (typeof x.cechy.pelna_nazwa === 'string' && (x.utworzyl === OBSERWATOR || !repo.has(x.cechy.pelna_nazwa))) repo.set(x.cechy.pelna_nazwa, x); // repozytorium przyniósł obserwator; druga rzecz o tej samej nazwie nie zabiera wersji
    const sa = s.wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' });

    const czytane = new Set(); // projekty, których źródło ten przebieg przeczytał: dwa źródła jednego projektu przepisywałyby sobie wersje w kółko
    for (const z of zrodla) {
      // Źródło każe domowi pytać sieć, więc wykonujemy je tak, jak zostawił je właściciel albo zasiew.
      const jego = trescZrodla(s, z), c = jego || z.cechy;
      const gdzie = 'zrodlo ' + (c.nazwa || z.id);
      const zapamietaj = (powod, czytane) => { zrodlaStan[z.id] = { projekt: String(c.projekt || '').slice(0, 140), powod: String(powod).slice(0, 300), ...(czytane ? { czytane } : {}) }; };
      const odmow = (powod) => { zapamietaj(powod); wynik.luki.push({ gdzie, blad: powod }); };
      if (!jego) { odmow(`źródło położył ${String(z.utworzyl).slice(0, 40)}, czeka na rękę właściciela, dom go nie czyta`); continue; }
      if (JSON.stringify(jego) !== JSON.stringify(z.cechy)) zapamietaj(`zmiana od ${String(z.zmienil === s.wlasciciel ? 'innego mieszkańca' : z.zmienil).slice(0, 40)} czeka na rękę właściciela; dom czyta źródło tak, jak je zostawił`, true);
      const zly = niedozwolonyAdresZrodla(c);
      if (zly) { odmow('adres spoza dozwolonych hostów (https: raw.githubusercontent.com, api.github.com, *.github.io), źródło nie jest czytane: ' + zly); continue; }
      const parsuj = FORMATY[c.format];
      if (!parsuj) { odmow('nieznany format wskaźnika: ' + String(c.format).slice(0, 40)); continue; }
      const rz = repo.get(String(c.projekt || '').toLowerCase());
      if (!rz) { odmow('dom nie zna jeszcze repozytorium ' + String(c.projekt).slice(0, 100) + ' (obserwator go nie przyniósł)'); continue; }
      // 1. wskaźnik
      let lista;
      try {
        const o = await pobierz(c.wskaznik, { headers: { 'user-agent': 'jaskinia-wersje', accept: 'application/json' }, cache: 'no-store' });
        if (!o.ok) throw new Error('wskaźnik odpowiada ' + o.status);
        const napis = await o.text();
        if (napis.length > 256 * 1024) throw new Error('wskaźnik większy niż 256 KB');
        lista = parsuj(JSON.parse(napis));
      } catch (e) { odmow('wskaźnik: ' + krotko(e)); continue; }
      if (czytane.has(rz.id)) { odmow('ten projekt ma już czytane źródło wersji, więc to drugie czeka'); continue; }
      czytane.add(rz.id);
      const widziane = new Set();
      const wersje = [];
      for (const w of lista) {
        if (!WZOR_COMMITA.test(w.commit) || widziane.has(w.commit)) continue;
        widziane.add(w.commit);
        const adres = typeof w.adres === 'string' ? w.adres : String(c.wzor || '').replaceAll('{commit}', w.commit);
        if (!poprawnyAdres(adres) || !adresDozwolony(adres)) { wynik.luki.push({ gdzie, blad: `wersja ${w.commit.slice(0, 7)}: adres spoza dozwolonych hostów, pominięta: ${String(adres).slice(0, 120)}` }); continue; }
        if (typeof w.adres === 'string' && !adresZgodnyZeZrodlem(adres, c, w.commit)) { wynik.luki.push({ gdzie, blad: `wersja ${w.commit.slice(0, 7)}: adres nie pasuje do źródła wersji, pominięta: ${String(adres).slice(0, 120)}` }); continue; }
        wersje.push({ ...w, adres });
        if (wersje.length >= NAJWIECEJ_WERSJI_ZE_ZRODLA) break;
      }
      const moje = new Map(); // commit -> rzecz i to, co powiedział o niej dom (null: położył ją kto inny)
      for (const x of sa) {
        const dom = domWersji(s, x), { projekt, commit } = dom || x.cechy;
        if (projekt === rz.id && (dom || !moje.has(commit))) moje.set(commit, { ...x, dom });
      }
      if (!zrodlaStan[z.id]) zrodlaStan[z.id] = { projekt: String(c.projekt || '').slice(0, 140), powod: '', czytane: true };
      // Kolejność mówi wskaźnik projektu, nie data: numer rośnie od najstarszej, a pierwsza we wskaźniku ma największy. Data bywa
      // nieznana (GitHub odmówił historii) i nie może zrzucić nowej wersji na koniec, a wycofanie wersji w repozytorium cofa „Zagraj”.
      // Odłożonych nie liczymy: dom ich nie zapisuje, więc numer policzony dla takiej przepisywałby pozostałe przy każdym przebiegu.
      const zrodloOpis = `${c.nazwa || 'źródło wersji'} (${c.wskaznik})`.slice(0, 300);
      const numer = (x) => (x && x.dom && Number.isInteger(x.dom.numer) ? x.dom.numer : 0), numery = new Map(), doZapisu = wersje.filter((w) => !(moje.get(w.commit) || {}).odlozone);
      let szczyt = Math.max(0, ...[...moje.values()].map(numer)), poprzedni = 0;
      for (const w of [...doZapisu].reverse()) { const n = numer(moje.get(w.commit)); poprzedni = n > poprzedni ? n : ++szczyt; numery.set(w.commit, poprzedni); }
      // wycofana ze wskaźnika nie może stać nad pierwszą; odłożona może, bo przywrócona ma od razu wrócić na swoje miejsce
      const naGorze = Math.max(0, ...numery.values(), ...[...moje.values()].filter((x) => !x.odlozone).map(numer));
      if (doZapisu.length && numery.get(doZapisu[0].commit) < naGorze) numery.set(doZapisu[0].commit, ++szczyt);
      const niePolozone = []; // wersje ze wskaźnika, których dom nie może położyć: karta o tym mówi
      // 2. HEAD: nowe najpierw, potem te sprawdzone najdawniej (także te, których już nie ma we wskaźniku, o ile dom je kiedyś miał)
      const weWskazniku = new Set(wersje.map((w) => w.commit));
      const kandydaci = [...wersje.map((w) => ({ commit: w.commit, adres: w.adres, x: moje.get(w.commit) })), ...[...moje].filter(([commit, x]) => x.dom && !weWskazniku.has(commit)).map(([commit, x]) => ({ commit, adres: x.dom.adres, x }))]
        .filter((k) => !(k.x && k.x.odlozone))
        .map(({ commit, adres, x }) => ({ commit, adres, od: x && x.dom && x.dom.adres === adres ? Number(sprawdzone[commit]) || 0 : -1, stan: x && x.dom ? x.dom.stan : 'nieznany' }))
        .filter((k) => k.od === -1 || teraz - k.od >= SPRAWDZENIE_CO_MS || (porazki[k.commit] && k.stan !== 'martwa' && teraz - k.od >= (budujeSie(k.commit, k.stan) ? PONOW_MS : ODSTEP_MARTWEJ_MS))).sort((a, b) => a.od - b.od).slice(0, najwiecejHead);
      const head = new Map(), niepewne = new Set(); // niepewne: świeża wersja, o której stronie jeszcze nic nie wiemy (503, błąd sieci)
      for (const k of kandydaci) {
        try {
          const o = await pobierz(k.adres, { method: 'HEAD', headers: { 'user-agent': 'jaskinia-wersje' } });
          wynik.sprawdzone_head++;
          sprawdzone[k.commit] = teraz;
          if (o.status >= 200 && o.status < 400) { head.set(k.commit, { stan: 'zywa' }); delete porazki[k.commit]; }
          else if (o.status === 404 || o.status === 410) {
            const pierwsza = Number(porazki[k.commit]) || 0;
            if (pierwsza && teraz - pierwsza >= ODSTEP_MARTWEJ_MS) {
              const od = new Date(pierwsza).toISOString().slice(0, 16).replace('T', ' ');
              head.set(k.commit, { stan: 'martwa', powod: `adres odpowiada ${o.status} przy dwóch sprawdzeniach (${od} i ${iso.slice(0, 16).replace('T', ' ')} UTC)` });
            } else {
              if (!pierwsza) porazki[k.commit] = teraz;
              // pierwsza porażka: nowa wersja zostaje nieznana, znana zostaje przy swoim stanie; ślad tylko w meta
              if (k.od === -1) head.set(k.commit, { stan: 'nieznany', powod: `adres odpowiada jeszcze ${o.status}: strona się pewnie buduje` });
            }
          }
          else {
            if (k.stan === 'nieznany') { delete sprawdzone[k.commit]; niepewne.add(k.commit); }
            wynik.luki.push({ gdzie, blad: `HEAD ${k.commit.slice(0, 7)}: ${o.status}, stan bez zmian` });
          }
        } catch (e) { if (k.stan === 'nieznany') niepewne.add(k.commit); wynik.luki.push({ gdzie, blad: `HEAD ${k.commit.slice(0, 7)}: ${krotko(e)}` }); if (/limit podżądań/.test(String(e && e.message))) break; }
      }
      // 3. nazwy i chwile wydań z historii pliku-wskaźnika (publicznej; klucz, gdy jest, bo bez niego GitHub często odmawia): gdy
      // przyszła nowa wersja, a gdy tylko czegoś brakuje (pierwsze wydanie nie mówi „at <commit>”, więc nazwy nie dostanie
      // nigdy), najwyżej raz na dobę. Opis wydania zastępuje tylko krótką nazwę domu, nie nazwę daną przez mieszkańca.
      const wydania = new Map();
      const nowa = wersje.some((w) => !moje.has(w.commit));
      const nadana = (commit) => { const n = tekst(moje.get(commit)?.cechy.nazwa); return n && n !== krotkaNazwa(commit) ? n : null; };
      const brakuje = wersje.some((w) => { const x = moje.get(w.commit); return !(w.nazwa || nadana(w.commit)) || !(w.kiedy || (x && x.dom && x.dom.kiedy)); });
      if ((nowa || (brakuje && teraz - historiaPytana >= SPRAWDZENIE_CO_MS)) && c.historia === true && c.repo_api && c.sciezka && c.galaz) {
        historiaPytana = teraz;
        try {
          const u = `https://api.github.com/repos/${c.repo_api}/commits?path=${encodeURIComponent(c.sciezka)}&sha=${encodeURIComponent(c.galaz)}&per_page=40`;
          const o = await pobierz(u, { headers: { 'user-agent': 'jaskinia-wersje', accept: 'application/vnd.github+json', ...(token ? { authorization: 'Bearer ' + token } : {}) } });
          // bez klucza GitHub zwykle odmawia adresom Cloudflare: nazwy i daty wtedy czekają, to nie awaria
          if (!o.ok && token) throw new Error('historia wskaźnika odpowiada ' + o.status);
          const d = o.ok ? await o.json() : null;
          for (const k of Array.isArray(d) ? d : []) {
            const op = wydanieZOpisu(k && k.commit && k.commit.message);
            const kiedy = k && k.commit && k.commit.committer && k.commit.committer.date;
            if (!op) continue;
            const w = wersje.find((x) => x.commit.startsWith(op.skrot));
            if (w && !wydania.has(w.commit)) wydania.set(w.commit, { nazwa: op.nazwa, kiedy: czasOk(kiedy) ? kiedy : null });
          }
        } catch (e) { wynik.luki.push({ gdzie, blad: 'historia wskaźnika: ' + krotko(e) }); }
      }
      // 4. zapis zmian
      for (const w of [...wersje].reverse()) { // od najstarszej: przebieg ucięty sufitem zostawia numery po kolei
        wynik.wersje++;
        const bylo = moje.get(w.commit);
        const h = head.get(w.commit);
        const wyd = wydania.get(w.commit) || {};
        const jest = bylo ? bylo.cechy : {}, b = (bylo && bylo.dom) || {};
        const nowe = {
          projekt: rz.id,
          nazwa: (w.nazwa || nadana(w.commit) || wyd.nazwa || krotkaNazwa(w.commit)).slice(0, 200),
          adres: w.adres,
          ...(c.galaz ? { galaz: c.galaz } : {}),
          commit: w.commit,
          ...((w.kiedy || wyd.kiedy || b.kiedy) ? { kiedy: w.kiedy || wyd.kiedy || b.kiedy } : {}),
          stan: h ? h.stan : (b.stan || 'nieznany'),
          // martwa, która dalej nie odpowiada, zostaje przy swoim powodzie (bez nowej wersji rzeczy co dobę)
          ...(h && !(h.stan === 'martwa' && b.stan === 'martwa') ? (h.powod ? { powod: h.powod } : {}) : (b.powod ? { powod: b.powod } : {})),
          sprawdzona: h && h.stan !== b.stan ? iso : (b.sprawdzona || (h ? iso : undefined)),
          zrodlo: zrodloOpis,
          widziana: b.widziana || iso,
          numer: numery.get(w.commit),
        };
        if (nowe.sprawdzona === undefined) delete nowe.sprawdzona;
        if (budujeSie(w.commit, nowe.stan) || (niepewne.has(w.commit) && teraz - Date.parse(b.widziana || iso) < PONAWIAJ_PRZEZ_MS)) wroc = teraz + PONOW_MS;
        const rozne = !bylo || ZARZADZANE.some((k) => JSON.stringify(jest[k] ?? null) !== JSON.stringify(nowe[k] ?? null));
        if (!rozne && !(bylo && bylo.odlozone)) { wynik.bez_zmian++; continue; }
        if (bylo && bylo.odlozone) { wynik.bez_zmian++; if (!bylo.dom) niePolozone.push(`${w.commit.slice(0, 7)} (jej miejsce zajmuje rzecz, którą odłożył ${String(bylo.zmienil).slice(0, 40)})`); continue; } // odłożona ręką zostaje odłożona, a karta mówi, którą i kto
        if (!moznaPisac()) { wynik.sufit = true; break; }
        const cechy = { ...jest, ...nowe };
        for (const k of ZARZADZANE) if (nowe[k] === undefined) delete cechy[k];
        const odc = (await skrot(JSON.stringify(ZARZADZANE.map((k) => cechy[k] ?? null)))).slice(0, 12);
        const op = `wer-${w.commit.slice(0, 12)}-${odc}-${bylo ? bylo.wersja : 0}`;
        const poloz = { co: 'poloz', rodzaj: RODZAJ_WERSJI, cechy };
        let r = await s.ruch(OBSERWATOR, { ...poloz, op, ...(bylo ? { rzecz: bylo.id, wersja: bylo.wersja } : { obszar }) }, { slad: SLAD });
        // ktoś zmienił wersji rodzaj, więc jej nie widać, a klucz trzyma: dom kładzie ją z powrotem w tej samej rzeczy (odłożonej nie rusza)
        if (!r.ok && !bylo && typeof r.rzecz === 'string' && !(s.rzecz(r.rzecz) || {}).odlozone) r = await s.ruch(OBSERWATOR, { ...poloz, op: op + '-klucz', rzecz: r.rzecz, wersja: r.wersja }, { slad: SLAD });
        ruchow++;
        if (!r.ok) { niePolozone.push(w.commit.slice(0, 7)); wynik.luki.push({ gdzie, blad: `zapis ${w.commit.slice(0, 7)}: ${String(r.blad || 'odrzucony').slice(0, 160)}` }); continue; }
        if (bylo) wynik.zmienione++; else wynik.nowe++;
      }
      if (niePolozone.length) zrodlaStan[z.id] = { projekt: String(c.projekt || '').slice(0, 140), powod: ('dom nie może położyć wersji ' + niePolozone.join(', ')).slice(0, 300), czytane: true, karta: true };
      // wersje, których nie ma już we wskaźniku: tylko zmiana stanu z HEAD (nic nie znika); tych, których dom nigdy nie położył, nie rusza
      for (const [commit, x] of moje) {
        if (widziane.has(commit) || x.odlozone || !x.dom) continue;
        const h = head.get(commit);
        if (!h || h.stan === x.dom.stan) continue;
        if (!moznaPisac()) { wynik.sufit = true; break; }
        const cechy = { ...zNadanym(x.dom, x), stan: h.stan, sprawdzona: iso, powod: h.powod };
        for (const k of Object.keys(cechy)) if (cechy[k] === undefined) delete cechy[k];
        const r = await s.ruch(OBSERWATOR, { op: `wer-${commit.slice(0, 12)}-s-${x.wersja}`, co: 'poloz', rodzaj: RODZAJ_WERSJI, cechy, rzecz: x.id, wersja: x.wersja }, { slad: SLAD });
        ruchow++;
        if (r.ok) wynik.zmienione++; else wynik.luki.push({ gdzie, blad: `zapis stanu ${commit.slice(0, 7)}: ${String(r.blad || 'odrzucony').slice(0, 160)}` });
      }
      if (wynik.sufit) break;
    }
    // projekt ma wersje, a źródła już nie (ktoś zmienił mu rodzaj): nowe nie przyjdą, więc karta to mówi
    const zeZrodlem = new Set(Object.values(zrodlaStan).map((v) => String(v.projekt).toLowerCase())), zWersjami = new Set(sa.map((x) => x.cechy.projekt));
    for (const [nazwa, x] of repo) if (zWersjami.has(x.id) && !zeZrodlem.has(nazwa) && !wynik.sufit) zrodlaStan['brak:' + x.id] = { projekt: nazwa, powod: 'zniknęło albo zmieniło rodzaj, więc nowe wersje nie przychodzą' };
    return zakoncz(true);
  } catch (e) {
    wynik.luki.push({ gdzie: 'przebieg', blad: 'nieoczekiwany błąd: ' + krotko(e) });
    return zakoncz(true);
  }

  // Jeden wiersz meta na przebieg: bramka czasu i chwile sprawdzeń HEAD (wpisy starsze niż dwie doby wypadają, żeby wiersz nie rósł).
  function zakoncz(zapiszStan = false) {
    if (zapiszStan) {
      const swieze = Object.fromEntries(Object.entries(sprawdzone).filter(([k, v]) => WZOR_COMMITA.test(k) && teraz - Number(v) < 2 * SPRAWDZENIE_CO_MS));
      const por = Object.fromEntries(Object.entries(porazki).filter(([k, v]) => WZOR_COMMITA.test(k) && teraz - Number(v) < 7 * SPRAWDZENIE_CO_MS));
      try { s.r.ustawMeta(KLUCZ_STANU, JSON.stringify({ ostatni: teraz, wroc, sprawdzone: swieze, porazki: por, historia: historiaPytana, zrodla: zrodlaStan })); stanZapisany = true; } catch (e) { wynik.luki.push({ gdzie: 'stan', blad: krotko(e) }); }
    }
    wynik.zadan = zadan;
    wynik.stan_zapisany = stanZapisany;
    wynik.odrzucone_zrodla = Object.values(zrodlaStan).filter((v) => v.powod).length;
    wynik.ok = !wynik.luki.length;
    wynik.luki = czysc(wynik.luki);
    if (naStart) wynik.wiersze = { czytane: licznik.czytane - naStart.czytane, zapisane: licznik.zapisane - naStart.zapisane };
    return wynik;
  }
}

// Powody, dla których źródło wersji nie było czytane w ostatnim przebiegu: pełna nazwa repozytorium -> zdanie (z meta). Źródło
// czytane mimo cudzej zmiany ma swój wpis w meta, ale na kartę projektu nie idzie: tam nic się nie zatrzymało.
export function uwagiWersji(rdzen) {
  const m = new Map();
  const zrodla = Object.values(czytajStan(rdzen).zrodla).filter((v) => v && typeof v.projekt === 'string' && typeof v.powod === 'string');
  const dziala = new Set(zrodla.filter((v) => v.czytane).map((v) => v.projekt.toLowerCase())); // jedno źródło działa: podrzucone obok nie robi szumu na karcie
  for (const v of zrodla) if (v.powod && (v.karta || (!v.czytane && !dziala.has(v.projekt.toLowerCase())))) m.set(v.projekt.toLowerCase(), v.powod);
  return m;
}

// --- dla dokumentu twarzy ---------------------------------------------------------------------------------------------
// Wersje pogrupowane po identyfikatorze repozytorium, od najnowszej według wskaźnika projektu (numer). Tylko pola, których twarz potrzebuje, i tylko to, co o wersji powiedział dom: wersja, którą
// położył kto inny, z dowolnym adresem i stanem „żywa”, na kartę nie wchodzi. Wersja domu, przy której ktoś był, zostaje z tym, co
// mówi dom, i z nazwą, którą ten ktoś jej dał. Odłożyć wersję może każdy mieszkaniec (bywa zepsuta), ale nie po cichu: lista ma
// `odlozone`, a karta mówi, którą i kto.
export function wersjeDlaTwarzy(rzeczy, srod) {
  const mapa = new Map();
  for (const x of Array.isArray(rzeczy) ? rzeczy : []) {
    if (!x || x.rodzaj !== RODZAJ_WERSJI || !x.cechy) continue;
    const dom = domWersji(srod, x);
    if (!dom || typeof dom.projekt !== 'string') continue;
    const c = zNadanym(dom, x);
    if (!poprawnyAdres(c.adres) || !adresDozwolony(c.adres)) continue;
    const w = { id: x.id, nazwa: c.nazwa, adres: c.adres, commit: c.commit, stan: c.stan || 'nieznany' };
    for (const k of ['kiedy', 'powod', 'sprawdzona', 'galaz', 'widziana']) if (c[k] != null) w[k] = c[k];
    w.numer = Number.isInteger(c.numer) ? c.numer : 0;
    if (!mapa.has(c.projekt)) mapa.set(c.projekt, Object.assign([], { odlozone: [] }));
    if (x.odlozone) mapa.get(c.projekt).odlozone.push({ nazwa: c.nazwa, kto: x.zmienil });
    else mapa.get(c.projekt).push(w);
  }
  const t = (v) => { const n = Date.parse(v || ''); return Number.isFinite(n) ? n : 0; };
  for (const l of mapa.values()) { l.sort((a, b) => (b.numer - a.numer) || (t(b.kiedy) - t(a.kiedy))); }
  return mapa;
}
