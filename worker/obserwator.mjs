// Obserwator faktów: sam przynosi do Miejsca fakty o publicznych repozytoriach właściciela (17 XI 2026).
// Status: próba (TYMCZASOWE.md). Wchłania `fakty.mjs`: lista repozytoriów nadal pochodzi z `zbierz`, a trzy zasady
// dawcy przeszły dalej bez zmian:
//   1. nieznane to nie zero: odpowiedź niepełna albo nieudana niczego nie odkłada, a luka zostaje w wyniku i w mierze;
//   2. fakty mówią, ile mają lat: każda rzecz niesie `stan_na`, a miara chwilę ostatniego UDANEGO obejścia;
//   3. gorszy wynik nie nadpisuje lepszego: nieudane obejście nie rusza liczby ani chwili ostatniego dobrego,
//      dopisuje tylko, że próba się nie udała.
// Obserwator jest uczestnikiem jak każdy inny (imię `obserwator`, rola automat) i chodzi zwykłym `s.ruch`, więc prawo
// do skutku bierze z danych: obszar Fakty ma ile_wolno: prowadzic. Niczego tu nie omijamy bokiem.
// Zapisuje tylko to, co się zmieniło, bo każda zapisana wersja kosztuje dziennik, a rzecz bez zmian nie ma historii.
//
// DWA ŹRÓDŁA (17 XI 2026). Pierwsze to API GitHuba; bez tokenu odmawia z adresów Cloudflare (403), więc jest drugie:
// publiczny plik faktów starej Jaskini (zwykły plik JSON bez limitu API, bez numeru repozytorium; stara Jaskinia sama go
// odświeża zwykle dwa razy na dobę, więc fakty są tak świeże, jak jej ostatnie odświeżenie; `estate.generated` mówi, ile mają lat).
//   - API działa: pierwszeństwo ma API; plik tylko DOKŁADA to, czego API nie zna (rodzina, tożsamość, ładna nazwa, życie,
//     stos, commity, temat gałęzi), niczego z API nie nadpisując;
//   - API odmawia, a plik jest: fakty idą z pliku, każda rzecz ze stan_na równym wiekowi pliku (estate.generated);
//   - trzecia zasada dosłownie po wieku: rzecz, której stan_na jest NOWSZY niż wiek pliku, nie jest przez plik zmieniana;
//     wolno jej tylko dołożyć cechy, których nie ma;
//   - z pliku odkłada się tylko ostrożnie i odwracalnie: plik musi być PEŁNY (estate.coverage bez braków), NOWSZY niż fakty
//     odkładanej rzeczy, a bezpiecznik chroni przed błędem źródła (zob. ścieżka A w obejdzRaz). Odłożenie przywraca tylko plik
//     nowszy niż ono i tylko wtedy, gdy odłożył sam obserwator: gest człowieka jest ważniejszy niż automat.
// Tożsamość repozytorium to pełna nazwa małymi literami (klucz kształtu), bo tylko ją znają oba źródła.
import { WLASCICIEL, zbierz } from './fakty.mjs';
import { skrot } from './miejsce.mjs';
// Adresy z zewnątrz sprawdza ta sama reguła, którą warstwa środowiska sprawdza cechę typu adres (nie jej kopia).
import { poprawnyAdres as adresOk } from './srodowisko.mjs';
// Trzecie źródło (7 XII 2026): GraphQL GitHuba z tokenem, świeże PR-y, CI, języki, głowa i szczegóły gałęzi (graf.mjs).
import { podsumowanie, szczegolyGalezi, KLUCZ_GRAF_CZASY, SWIEZY_GRAF_MS } from './graf.mjs';
import { zapamietajPlik } from './jaskinia-dane.mjs';
import { koloWDomu } from './commity.mjs';
import { odswiezListy } from './pr-lista.mjs';

export const OBSERWATOR = 'obserwator';
export const MIARA = 'obserwator-faktow';
export const ZR_API = 'GitHub API';
export const ZR_PLIK = 'plik faktów starej Jaskini';
export const ZR_OBA = `${ZR_API}, uzupełnione z pliku faktów starej Jaskini`;
// Miara z pliku zaczyna swoje źródło od tych słów; po nich /co-tu-jest rozpoznaje, że fakty są z pliku.
export const PREFIKS_PLIKU = 'Plik faktów starej Jaskini';
const KURSOR = 'obserwator:kursor'; // pełna nazwa ostatniego repozytorium, któremu sprawdzono gałęzie; 0 = zacznij od początku
const SPOKOJNY_PLIK = 'obserwator:spokojny-plik'; // wiek pliku, który obserwator przeszedł już całym kołem bez żadnej zmiany
const KOLO = 'obserwator:kolo'; // ile zmian zapisano w bieżącym kole gałęzi: koło bez zmian to koło spokojne
export const PROBA = 'obserwator:proba'; // ostatnia próba (także nieudana): czas, stan i skrót luk, żeby awaria była widoczna
const STRON_GALEZI = 3;
// Kiedy GraphQL ostatnio potwierdził fakty repozytorium i jego gałęzi (JSON {pełna nazwa: ms}); potwierdzenie bez zmiany treści
// nie robi wersji rzeczy, więc jego czas trzymamy w meta. Świeże potwierdzenie (do 6 godzin) chroni przed cofnięciem do pliku.
const GRAF_CZASY = KLUCZ_GRAF_CZASY; // czyta je też składanie dokumentu twarzy (jaskinia-dane.mjs)
const GRAF_G_CZASY = 'obserwator:graf-galezie';
// Plan darmowy Workers: 50 podżądań na jedno wywołanie (alarm albo ręczne obejście). Zapas na repozytorium z partii: do 3 stron
// REST i do 3 stron GraphQL.
const NAJWIECEJ_PODZADAN = 50;
const ZAPAS_NA_REPO = 7;
// commity liczone przez dom biorą resztę limitu; tyle zostaje w zapasie
const ZAPAS_NA_COMMITY = 2;
// Najwięcej zapytań o opisy nowych i zmienionych PR na jedno obejście (pr-lista.mjs, po 15 opisów w zapytaniu): pierwsze
// wypełnienie (ok. 70 otwartych PR) rozkłada się na dwa obejścia, a commity dostają resztę limitu jak dotąd.
const ZAPYTAN_PR = 3;
// Sama zmiana `za` (ile commitów domyślnej gałąź nie ma) robi wersję gałęzi najwyżej raz na dobę: `za` rusza się przy każdym
// ruchu domyślnej dla wszystkich gałęzi repozytorium naraz (uwaga Fable pod #145, 7 XII 2026).
const ZA_NAJCZESCIEJ_MS = 24 * 60 * 60 * 1000;
const WZOR_WLASCICIELA = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;

// Cechy, które zna API (i tylko je wolno z API nadpisywać), oraz te, które przynosi wyłącznie plik.
const REPO_API = ['pelna_nazwa', 'github_id', 'nazwa', 'adres', 'opis', 'strona', 'jezyk', 'archiwum', 'ostatni_push', 'utworzone', 'galezie', 'domyslna_nazwa'];
// Od 8 XII także pola przeniesione ze starej jeden do jednego (REPO_ZE_STAREJ): rytm godzin i dni, autorzy, README, dokumenty
// wejścia, drzewo, rekord dnia, pierwszy i ostatni commit, ciepło, ocena, przekrój gałęzi, ich rdzenie, aliasy, feniks,
// lekcje, otwarte zgłoszenia. Gdy plik zna repozytorium, brak takiego pola znaczy, że cechy nie ma.
const REPO_ZE_STAREJ = ['godziny', 'dni_tygodnia', 'autorzy', 'wspolautorzy', 'readme', 'dokumenty_wejscia', 'drzewo', 'rekord_dnia', 'pierwszy_commit', 'ostatni_commit', 'cieplo', 'ocena', 'galezie_przekroj', 'rdzenie_galezi', 'aliasy', 'feniks', 'lekcje_przyjete', 'lekcje_oddane', 'zgloszenia'];
const REPO_PLIKOWE = ['ladna_nazwa', 'tozsamosc', 'rodzina', 'zycie', 'commity', 'stos', 'karta', 'wejscie', 'head_sha', 'pr_liczby', 'ci', 'aktywnosc', 'jezyki', 'notatka_stanu', 'ustalenia', ...REPO_ZE_STAREJ];
const REPO_Z_PLIKU = ['pelna_nazwa', 'nazwa', 'adres', 'opis', 'strona', 'ostatni_push', 'utworzone', 'domyslna_nazwa', ...REPO_PLIKOWE, 'zrodlo_faktow'];
// kiedy, temat, przed, za i pr przynosi plik, ale znikają z gałęzi, gdy jej commit się zmienił (dotyczyłyby starego commita)
const GALAZ_CECHY = ['repo', 'nazwa', 'commit', 'kiedy', 'temat', 'domyslna', 'przed', 'za', 'pr'];
const RODZINA_CECHY = ['znak', 'nazwa', 'pytanie'];
const WIEDZA_CECHY = ['dzial', 'znak', 'kolejnosc', 'tytul', 'tresc'];
const MAX_PLIKU = 8 * 1024 * 1024; // plik ma ok. 400 KB; dużo większy to nie ten plik
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;
const WZOR_ZNAKU = /^[A-Za-z0-9_-]{1,40}$/;

// Dwa obejścia jednocześnie (alarm i ręczna prośba) nie mogą czytać tego samego kursora i pisać po sobie.
const KOLEJKI = new WeakMap();

const odcisk = async (x) => (await skrot(JSON.stringify(x))).slice(0, 14);
const krotko = (e) => String((e && e.message) || e).slice(0, 160);
const pelnaNazwa = (owner, nazwa) => `${owner}/${nazwa}`.toLowerCase();
const tekstLubNull = (w, max = 2000) => (typeof w === 'string' && w.trim() ? w.trim().slice(0, max) : null);
const czasLubNull = (w) => (typeof w === 'string' && w.length <= 40 && /^\d{4}-\d{2}-\d{2}(T[0-9:.+Zz-]*)?$/.test(w) && !Number.isNaN(Date.parse(w)) ? w : null);
const iso0 = (ms) => new Date(ms).toISOString();
// Pola starej Jaskini przeniesione jeden do jednego (8 XII 2026, Opus Code; plan przeniesienia starej, § 5.3): te same
// wartości, które liczy jej tools/collect_git.py z pełnych klonów i publikuje w dane/library.json. Każde czyścimy do kształtu
// i granicy rozmiaru; zły kształt to brak cechy, nigdy zero.
const liczbyN = (a, n) => (Array.isArray(a) && a.length === n && a.every((v) => Number.isSafeInteger(v) && v >= 0 && v < 1e9) ? a.slice() : null);
const paryLiczone = (a, ile) => (Array.isArray(a)
  ? a.filter((x) => Array.isArray(x) && tekstLubNull(x[0], 80) && Number.isSafeInteger(x[1]) && x[1] > 0).slice(0, ile).map((x) => [tekstLubNull(x[0], 80), x[1]])
  : []);
const czasZSekund = (ts) => (Number.isSafeInteger(ts) && ts > 0 && ts < 8.6e9 ? iso0(ts * 1000) : null);
const liczbaLubNull = (v, max = 1e9) => (Number.isSafeInteger(v) && v >= 0 && v <= max ? v : null);
const listaTekstow = (a, ile, max) => (Array.isArray(a) ? a.map((x) => tekstLubNull(x, max)).filter(Boolean).slice(0, ile) : []);
function drzewoZPliku(tr) {
  if (!tr || typeof tr !== 'object' || Array.isArray(tr)) return null;
  const o = {};
  for (const [z, na] of [['files', 'pliki'], ['md', 'md'], ['dated_md', 'md_datowane'], ['code_kb', 'kod_kb'], ['md_kb', 'md_kb'], ['workflows', 'przeplywy']]) {
    const v = liczbaLubNull(tr[z]);
    if (v !== null) o[na] = v;
  }
  for (const [z, na] of [['root_index_html', 'index_html'], ['docs_index_html', 'docs_index_html'], ['has_license', 'licencja']]) if (typeof tr[z] === 'boolean') o[na] = tr[z];
  const duze = Array.isArray(tr.big_files) ? tr.big_files.filter((x) => Array.isArray(x) && tekstLubNull(x[0], 200) && Number.isFinite(x[1]) && x[1] >= 0).slice(0, 5).map((x) => [tekstLubNull(x[0], 200), Math.round(x[1] * 10) / 10]) : [];
  if (duze.length) o.duze_pliki = duze;
  const smieci = listaTekstow(tr.junk, 5, 200);
  if (smieci.length) o.smieci = smieci;
  return Object.keys(o).length ? o : null;
}
// Notatka stanu: dziś stara pisze ją w `state` (to, co repo samo mówi o swoim stanie: tytuł, data, status, faza, następne
// kroki); do 8 XII czytaliśmy tylko `stated`, które w jej pliku jest od tygodni puste, więc notatek nie było nigdzie.
// Jeden do jednego naprawdę (8 XII wieczorem, po drugiej linii Opusa czatu): okno „Stan według repo” starej pokazuje też
// plik notatki i jego wiek (path, sha, last_ts), odnośnik do linii statusu, nazwę sekcji następnych kroków (next_head,
// next_kind) i linie każdego kroku; pierwsza wersja je gubiła, a status ucinała na 240 znakach, choć w pliku bywa 258.
// Granice niżej są ponad najdłuższą wartością z pliku (8 XII: tytuł 58, status i wstęp 258, krok 169, nagłówek 78).
const liniaLubNull = (v) => liczbaLubNull(v, 1e7);
function notatkaZPliku(x) {
  const s = x.state && typeof x.state === 'object' && !Array.isArray(x.state) ? x.state : null;
  if (s && (tekstLubNull(s.title, 200) || tekstLubNull(s.status, 1000))) {
    const kroki = Array.isArray(s.next) ? s.next.map((n) => (n && typeof n === 'object' ? { t: tekstLubNull(n.t, 600), l: liniaLubNull(n.line) } : { t: tekstLubNull(n, 600), l: null })).filter((k) => k.t).slice(0, 12) : [];
    const pola = [
      ['tytul', tekstLubNull(s.title, 200)], ['data', tekstLubNull(s.date, 30)],
      ['status', tekstLubNull(s.status, 1000)], ['linia_statusu', liniaLubNull(s.status_line)],
      ['faza', tekstLubNull(s.phase, 200)], ['slowa_fazy', tekstLubNull(s.phase_words, 200)], ['linia_fazy', liniaLubNull(s.phase_line)],
      ['nastepne', kroki.length ? kroki.map((k) => k.t) : null],
      // linie kroków równolegle do `nastepne` (null, gdy krok nie ma linii), żeby `nastepne` zostało listą zdań dla dotychczasowych czytelników
      ['nastepne_linie', kroki.some((k) => k.l !== null) ? kroki.map((k) => k.l) : null],
      ['rodzaj_nastepnych', tekstLubNull(s.next_kind, 40)], ['naglowek_nastepnych', tekstLubNull(s.next_head, 200)],
      ['wstep', tekstLubNull(s.lead, 1000)], ['linia_wstepu', liniaLubNull(s.lead_line)],
      ['plik', tekstLubNull(s.path, 300)], ['zmieniony', czasZSekund(s.last_ts)],
      ['sha', typeof s.sha === 'string' && /^[0-9a-f]{7,40}$/i.test(s.sha) ? s.sha.toLowerCase() : null],
    ];
    return Object.fromEntries(pola.filter(([, v]) => v !== null));
  }
  const st0 = Array.isArray(x.stated) && x.stated[0] && typeof x.stated[0] === 'object' ? x.stated[0] : null;
  return st0 && (tekstLubNull(st0.title || st0.file, 100) || tekstLubNull(st0.status || st0.summary, 240)) ? {
    ...(tekstLubNull(st0.title || st0.file, 100) ? { tytul: tekstLubNull(st0.title || st0.file, 100) } : {}),
    ...(tekstLubNull(st0.date, 30) ? { data: tekstLubNull(st0.date, 30) } : {}),
    ...(tekstLubNull(st0.status || st0.summary, 240) ? { status: tekstLubNull(st0.status || st0.summary, 240) } : {}),
  } : null;
}

function stronaRepo(r, owner) {
  const h = typeof r.homepage === 'string' ? r.homepage.trim() : '';
  if (h && adresOk(h)) return h;
  if (r.pages) {
    const o = owner.toLowerCase();
    // repozytorium `<właściciel>.github.io` to strona właściciela, bez nazwy repozytorium w adresie
    return r.nazwa.toLowerCase() === `${o}.github.io` ? `https://${o}.github.io/` : `https://${o}.github.io/${r.nazwa}/`;
  }
  return null;
}

// Gałęzie jednego repozytorium: do trzech stron po sto. Wynik mówi, czy lista jest PEŁNA: tylko z pełnej wolno
// cokolwiek odkładać. `stop` znaczy, że dalsze pytania nie mają sensu (limit albo sieć).
async function pobierzGalezie(fetchFn, naglowki, owner, nazwa) {
  const galezie = [];
  const widziane = new Set();
  let pelna = true, luka = null;
  for (let strona = 1; strona <= STRON_GALEZI; strona++) {
    let odp;
    try {
      odp = await fetchFn(`https://api.github.com/repos/${owner}/${encodeURIComponent(nazwa)}/branches?per_page=100&page=${strona}`, { headers: naglowki });
    } catch (e) {
      return { stop: true, pelna: false, galezie: [], luka: { gdzie: 'galezie', repo: nazwa, blad: 'sieć: ' + krotko(e) } };
    }
    if (!odp.ok) {
      return { stop: odp.status === 403 || odp.status === 429, pelna: false, galezie: [], luka: { gdzie: 'galezie', repo: nazwa, status: odp.status, zostalo_zapytan: odp.headers.get('x-ratelimit-remaining') } };
    }
    const lista = await odp.json().catch(() => null);
    if (!Array.isArray(lista)) return { stop: false, pelna: false, galezie: [], luka: { gdzie: 'galezie', repo: nazwa, blad: 'odpowiedź nie jest listą' } };
    for (const b of lista) {
      if (!b || typeof b.name !== 'string' || !b.name) { pelna = false; luka = luka || { gdzie: 'galezie', repo: nazwa, blad: 'gałąź bez nazwy w odpowiedzi' }; continue; }
      if (widziane.has(b.name)) continue;
      widziane.add(b.name);
      const sha = b.commit && typeof b.commit.sha === 'string' ? b.commit.sha.slice(0, 7) : null;
      galezie.push({ nazwa: b.name, commit: sha });
    }
    if (lista.length < 100) break;
    if (strona === STRON_GALEZI) { pelna = false; luka = luka || { gdzie: 'galezie', repo: nazwa, blad: `więcej niż ${STRON_GALEZI * 100} gałęzi: dalszych stron nie czytam` }; }
  }
  return { stop: false, pelna, galezie, ...(luka ? { luka } : {}) };
}

// Plik faktów starej Jaskini: odczyt, który niczego nie wykonuje i nikomu nie ufa. Zły JSON, brak pól, inny status niż 200
// i błąd sieci dają stan 'brak' i lukę, nigdy wyjątek. Repozytoria, które nie są wprost publiczne (private różne od false),
// pomijamy. Pojedynczy zepsuty wpis to luka i pominięcie wpisu, reszta pliku zostaje; pusta lista repozytoriów to 'brak'
// (nieznane to nie zero). Wynik: { stan: 'ok'|'brak', zebrane (ISO z estate.generated), repos, rodziny, luki }.
// WIEDZA CAŁOŚCI starej Jaskini (8 XII 2026, Opus Code; plan przeniesienia starej, § 5.3): działy prolog, laws, dna,
// lessons, methods, cases, ledger i open jej pliku. Każdy wpis staje się rzeczą wiedza/1 z TREŚCIĄ DOKŁADNIE TAKĄ JAK
// W STAREJ (te same pola), żeby jej twarz czytała ją bez przepisywania; dział, znak i kolejność są do szukania i układu.
// Oddaje { dzialy: [nazwy działów obecnych w pliku], wpisy: [...] } albo null, gdy pliku działów nie ma wcale.
export const DZIALY_WIEDZY = [['prolog', 'prolog'], ['laws', 'prawo'], ['dna', 'dna'], ['lessons', 'lekcja'], ['methods', 'metoda'], ['cases', 'przypadek'], ['ledger', 'kronika'], ['open', 'otwarte']];
const WPIS_WIEDZY_NAJWIEKSZY = 6000;
function wiedzaZPliku(d, luki) {
  const dzialy = [];
  const wpisy = [];
  for (const [pole, dzial] of DZIALY_WIEDZY) {
    if (!Array.isArray(d[pole])) continue;
    dzialy.push(dzial);
    const uzyte = new Set();
    d[pole].slice(0, 200).forEach((x, i) => {
      const tekst = typeof x === 'string' ? tekstLubNull(x, 4000) : null;
      if (!tekst && (!x || typeof x !== 'object' || Array.isArray(x))) { luki.push({ gdzie: 'plik', blad: `wiedza: wpis ${pole}[${i}] nie jest ani tekstem, ani obiektem: pominięty` }); return; }
      const rozmiar = JSON.stringify(x).length;
      if (rozmiar > WPIS_WIEDZY_NAJWIEKSZY) { luki.push({ gdzie: 'plik', blad: `wiedza: wpis ${pole}[${i}] ma ${rozmiar} znaków, więcej niż ${WPIS_WIEDZY_NAJWIEKSZY}: pominięty` }); return; }
      const o = tekst ? null : x;
      // Znak: id ze starej; bez id to, co wpis sam o sobie mówi najtrwalej (tytuł, data), a dla samego tekstu jego numer.
      let znak = (o && (tekstLubNull(o.id, 80) || tekstLubNull(o.title, 80) || tekstLubNull(o.when, 80) || tekstLubNull(o.t, 80))) || String(i + 1);
      if (uzyte.has(znak)) znak = `${znak} (${i + 1})`;
      uzyte.add(znak);
      const tytul = (o && (tekstLubNull(o.title, 200) || tekstLubNull(o.what, 200))) || tekstLubNull(tekst, 200) || znak;
      wpisy.push({ dzial, znak, kolejnosc: i + 1, tytul, tresc: tekst ?? x });
    });
  }
  return dzialy.length ? { dzialy, wpisy } : null;
}

export async function zBiblioteki({ fetchFn = fetch, adres, teraz = Date.now() } = {}) {
  void teraz;
  const wynik = { stan: 'brak', zebrane: null, pelny: false, repos: [], rodziny: [], wiedza: null, luki: [] };
  let pominiete = 0; // wpisy repozytoriów pominięte z luką: plik z takimi nie jest pełny
  const brak = (blad, extra = {}) => { wynik.luki.push({ gdzie: 'plik', blad, ...extra }); wynik.stan = 'brak'; wynik.pelny = false; wynik.zebrane = null; wynik.repos = []; wynik.rodziny = []; wynik.wiedza = null; wynik.surowy = null; return wynik; };
  try {
    if (!adresOk(adres)) return brak('adres pliku faktów nie jest poprawnym adresem http ani https');
    let odp;
    try { odp = await fetchFn(adres, { headers: { 'user-agent': 'jaskinia-obserwator-faktow', accept: 'application/json' } }); }
    catch (e) { return brak('sieć: ' + krotko(e)); }
    if (!odp || !odp.ok) return brak('plik faktów odpowiedział statusem ' + (odp && odp.status), { status: odp ? odp.status : null });
    let napis;
    try { napis = await odp.text(); } catch (e) { return brak('odczyt pliku faktów się urwał: ' + krotko(e)); }
    if (typeof napis !== 'string' || napis.length > MAX_PLIKU) return brak('plik faktów jest pusty albo większy niż ' + MAX_PLIKU + ' bajtów');
    let d;
    try { d = JSON.parse(napis); } catch { return brak('plik faktów nie jest poprawnym JSON-em'); }
    if (!d || typeof d !== 'object' || Array.isArray(d)) return brak('plik faktów nie jest obiektem');
    const gen = d.estate && typeof d.estate.generated === 'string' ? Date.parse(d.estate.generated) : NaN;
    if (!Number.isFinite(gen)) return brak('plik nie ma poprawnego estate.generated: nie wiadomo, jak stare są fakty');
    if (!Array.isArray(d.repos)) return brak('plik nie ma listy repos');
    const znane = new Set();
    for (const f of Array.isArray(d.families) ? d.families : []) {
      const nazwa = f && tekstLubNull(f.name, 200);
      if (!f || typeof f.id !== 'string' || !WZOR_ZNAKU.test(f.id) || !nazwa) { wynik.luki.push({ gdzie: 'plik', blad: 'rodzina bez poprawnego id albo nazwy: pominięta' }); continue; }
      if (znane.has(f.id)) continue;
      znane.add(f.id);
      const pytanie = tekstLubNull(f.question, 1000);
      wynik.rodziny.push({ znak: f.id, nazwa, ...(pytanie ? { pytanie } : {}) });
    }
    wynik.wiedza = wiedzaZPliku(d, wynik.luki);
    const widziane = new Set();
    for (const x of d.repos) {
      if (!x || typeof x !== 'object' || typeof x.name !== 'string' || !WZOR_REPO.test(x.name)) { pominiete++; wynik.luki.push({ gdzie: 'plik', blad: 'repozytorium bez poprawnej nazwy: pominięte' }); continue; }
      if (x.private === true) continue;
      if (x.private !== false) { pominiete++; wynik.luki.push({ gdzie: 'plik', repo: x.name, blad: 'repozytorium bez pola private: pominięte (nie wiadomo, czy jest publiczne)' }); continue; }
      const k = x.name.toLowerCase();
      if (widziane.has(k)) continue;
      widziane.add(k);
      const domyslnaNazwa = tekstLubNull(x.default, 120);
      const galezie = [];
      const gw = new Set();
      for (const b of (Array.isArray(x.branches) ? x.branches : []).slice(0, 1500)) {
        if (!b || typeof b.n !== 'string' || !b.n || b.n.length > 300 || gw.has(b.n)) continue;
        gw.add(b.n);
        const ms = Number.isFinite(b.ts) && b.ts > 0 && b.ts < 8.6e12 ? b.ts * 1000 : null;
        const przed = Number.isSafeInteger(b.a) && b.a >= 0 ? b.a : null;
        const za = Number.isSafeInteger(b.b) && b.b >= 0 ? b.b : null;
        const pr = b.pr && typeof b.pr === 'object' && Number.isSafeInteger(b.pr.n) && b.pr.n > 0
          // plik starej pisze stan i tytuł jako st i t: do 7 XII czytaliśmy tylko state/stan i title/tytul, więc PR gałęzi miał sam numer
          ? { n: b.pr.n, ...(tekstLubNull(b.pr.state || b.pr.stan || b.pr.st, 24) ? { stan: tekstLubNull(b.pr.state || b.pr.stan || b.pr.st, 24) } : {}), ...(tekstLubNull(b.pr.title || b.pr.tytul || b.pr.t, 120) ? { tytul: tekstLubNull(b.pr.title || b.pr.tytul || b.pr.t, 120) } : {}) }
          : null;
        galezie.push({
          nazwa: b.n, commit: typeof b.sha === 'string' && /^[0-9a-f]{7,40}$/i.test(b.sha) ? b.sha.slice(0, 7).toLowerCase() : null,
          kiedy: ms === null ? null : iso0(ms).replace('.000Z', 'Z'), temat: tekstLubNull(b.s, 200),
          domyslna: domyslnaNazwa && b.n === domyslnaNazwa ? true : null, przed, za, pr,
        });
      }
      const stos = Array.isArray(x.stack) ? x.stack.filter((z) => typeof z === 'string' && z.trim()).map((z) => z.trim().slice(0, 80)).slice(0, 40) : [];
      const prLiczby = x.prs && typeof x.prs === 'object' && Number.isSafeInteger(x.prs.total) && x.prs.total >= 0 ? {
        razem: x.prs.total,
        otwarte: Number.isSafeInteger(x.prs.open) && x.prs.open >= 0 ? x.prs.open : 0,
        szkice: Number.isSafeInteger(x.prs.draft) && x.prs.draft >= 0 ? x.prs.draft : 0,
        scalone: Number.isSafeInteger(x.prs.merged) && x.prs.merged >= 0 ? x.prs.merged : 0,
        zamkniete: Number.isSafeInteger(x.prs.closed) && x.prs.closed >= 0 ? x.prs.closed : 0,
      } : null;
      const ciZr = x.ci && typeof x.ci === 'object' ? (x.ci.def || x.ci.any || null) : null;
      // ci.def dotyczy domyślnej gałęzi, choć plik nie pisze jej nazwy (br ma tylko ci.any): bez tego ten sam stan z pliku
      // i z GraphQL różnił się kształtem i robił wersję (druga linia, 7 XII 2026)
      const galazCi = tekstLubNull(ciZr && ciZr.br, 120) || (ciZr && x.ci && ciZr === x.ci.def ? domyslnaNazwa : null);
      const ci = ciZr && typeof ciZr === 'object' && tekstLubNull(ciZr.c, 24) ? {
        stan: tekstLubNull(ciZr.c, 24),
        ...(czasLubNull(ciZr.t) ? { dzien: czasLubNull(ciZr.t) } : {}),
        ...(galazCi ? { galaz: galazCi } : {}),
      } : null;
      const maksDzien = iso0(gen).slice(0, 10);
      const dniWpisy = x.days && typeof x.days === 'object' && !Array.isArray(x.days)
        ? Object.entries(x.days)
          .map(([dz, ile]) => [dz, typeof ile === 'object' ? Number(ile?.c ?? ile?.commits ?? 0) : Number(ile)])
          .filter(([dz, v]) => /^\d{4}-\d{2}-\d{2}$/.test(dz) && dz <= maksDzien && Number.isSafeInteger(v) && v > 0)
          .sort((a, b) => (a[0] < b[0] ? -1 : 1))
          .slice(-60)
        : [];
      const aktywnosc = dniWpisy.length || Number.isSafeInteger(x.active_days) || Number.isSafeInteger(x.merges) ? {
        ...(dniWpisy.length ? { dni: Object.fromEntries(dniWpisy) } : {}),
        ...(Number.isSafeInteger(x.active_days) && x.active_days >= 0 ? { aktywne_dni: x.active_days } : {}),
        ...(Number.isSafeInteger(x.merges) && x.merges >= 0 ? { merge: x.merges } : {}),
      } : null;
      const jezyki = Array.isArray(x.langs)
        ? x.langs
          .filter((l) => Array.isArray(l) && typeof l[0] === 'string' && l[0].trim() && Number.isFinite(l[1]) && l[1] > 0 && l[1] <= 1e6)
          .slice(0, 4)
          // dwa miejsca po przecinku jak z GraphQL: trzecie robiło wersję przy prawie każdym wypchnięciu (uwaga Fable, 7 XII)
          .map(([l, u]) => [l.trim().slice(0, 40), Math.min(100, Math.round(u * 100) / 100)])
        : [];
      const notatkaStanu = notatkaZPliku(x);
      const ustalenia = Array.isArray(x.findings)
        ? x.findings
          .filter((f) => f && typeof f === 'object' && tekstLubNull(f.title, 160))
          .slice(0, 5)
          .map((f) => ({
            ...(tekstLubNull(f.rule, 60) ? { regula: tekstLubNull(f.rule, 60) } : {}),
            ...(tekstLubNull(f.sev, 16) ? { waga: tekstLubNull(f.sev, 16) } : {}),
            tytul: tekstLubNull(f.title, 160),
            ...(tekstLubNull(f.detail, 200) ? { opis: tekstLubNull(f.detail, 200) } : {}),
          }))
        : [];
      wynik.repos.push({
        // false, gdy przy zbieraniu pliku GitHub nie odpowiedział: brak PR-a gałęzi nic wtedy nie znaczy
        pr_znane: x.api !== false && !(Array.isArray(x.api_gaps) && x.api_gaps.length),
        nazwa: x.name, ladna: tekstLubNull(x.short, 200), rodzina: typeof x.family === 'string' && znane.has(x.family) ? x.family : null,
        tozsamosc: tekstLubNull(x.identity, 1000), opis: tekstLubNull(x.desc, 2000), adres: adresOk(x.url) ? x.url : null, strona: adresOk(x.pages) ? x.pages : null,
        utworzone: czasLubNull(x.created), ostatni_push: czasLubNull(x.pushed), zycie: tekstLubNull(x.life, 80),
        commity: Number.isSafeInteger(x.commits) && x.commits >= 0 ? x.commits : null, stos, galezie,
        domyslna_nazwa: domyslnaNazwa,
        head_sha: typeof x.head_sha === 'string' && /^[0-9a-f]{7,40}$/i.test(x.head_sha) ? x.head_sha.slice(0, 7).toLowerCase() : null,
        pr_liczby: prLiczby, ci, aktywnosc, jezyki, notatka_stanu: notatkaStanu, ustalenia,
        // tab: gra, która ma się otwierać w osobnej karcie (ramka dzieli pamięć gry); tylko prawda daje cechę
        karta: x.tab === true, wejscie: tekstLubNull(x.wejscie && x.wejscie.dlaczego, 600),
        // puste repozytorium nie ma gałęzi: zero gałęzi u niepustego to błąd źródła, a nie fakt
        puste: x.empty === true,
        godziny: liczbyN(x.hours, 24), dni_tygodnia: liczbyN(x.weekdays, 7),
        autorzy: paryLiczone(x.authors, 8), wspolautorzy: paryLiczone(x.coauthors, 8),
        readme: x.readme && typeof x.readme === 'object' && (tekstLubNull(x.readme.title, 200) || tekstLubNull(x.readme.lead, 600)) ? {
          ...(tekstLubNull(x.readme.path, 200) ? { sciezka: tekstLubNull(x.readme.path, 200) } : {}),
          ...(tekstLubNull(x.readme.title, 200) ? { tytul: tekstLubNull(x.readme.title, 200) } : {}),
          ...(tekstLubNull(x.readme.lead, 600) ? { wstep: tekstLubNull(x.readme.lead, 600) } : {}),
          // znaczek na karcie starej: README mówi, że to odgałęzienie Box3D (upstream_box3d); tylko prawda daje cechę
          ...(x.readme.upstream_box3d === true ? { z_box3d: true } : {}),
        } : null,
        dokumenty_wejscia: Array.isArray(x.docs) ? x.docs.filter((dk) => dk && typeof dk === 'object' && tekstLubNull(dk.p, 200)).slice(0, 15).map((dk) => ({
          sciezka: tekstLubNull(dk.p, 200), ...(tekstLubNull(dk.t, 200) ? { tytul: tekstLubNull(dk.t, 200) } : {}), ...(czasZSekund(dk.ts) ? { kiedy: czasZSekund(dk.ts) } : {}),
        })) : [],
        drzewo: drzewoZPliku(x.tree),
        rekord_dnia: Array.isArray(x.max_day) && typeof x.max_day[0] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.max_day[0]) && liczbaLubNull(x.max_day[1]) ? { dzien: x.max_day[0], commity: x.max_day[1] } : null,
        pierwszy_commit: czasZSekund(x.first_ts), ostatni_commit: czasZSekund(x.last_ts),
        cieplo: liczbaLubNull(x.heat, 100), ocena: liczbaLubNull(x.score, 100),
        galezie_przekroj: x.mix && typeof x.mix === 'object' && !Array.isArray(x.mix)
          ? (() => { const o = {}; for (const kk of ['aktywne', 'swieze', 'stare', 'wchloniete', 'domyslna']) if (liczbaLubNull(x.mix[kk]) !== null) o[kk] = x.mix[kk]; return Object.keys(o).length ? o : null; })()
          : null,
        rdzenie_galezi: Array.isArray(x.stems) ? x.stems.filter((s0) => s0 && typeof s0 === 'object' && tekstLubNull(s0.stem, 80) && liczbaLubNull(s0.n)).slice(0, 10).map((s0) => ({
          ...(tekstLubNull(s0.pre, 40) ? { przedrostek: tekstLubNull(s0.pre, 40) } : {}), rdzen: tekstLubNull(s0.stem, 80), ile: s0.n,
        })) : [],
        aliasy: Array.isArray(x.alias_groups) ? x.alias_groups.map((g) => listaTekstow(g, 6, 120)).filter((g) => g.length > 1).slice(0, 5) : [],
        feniks: x.feniks === true,
        lekcje_przyjete: listaTekstow(x.lessons_in, 5, 200), lekcje_oddane: listaTekstow(x.lessons_out, 5, 200),
        zgloszenia: Array.isArray(x.issues) ? x.issues.filter((z0) => z0 && typeof z0 === 'object' && liczbaLubNull(z0.n) && tekstLubNull(z0.t, 160)).slice(0, 5).map((z0) => ({ n: z0.n, tytul: tekstLubNull(z0.t, 160) })) : [],
      });
    }
    if (!wynik.repos.length) return brak('plik nie zawiera żadnego publicznego repozytorium z poprawną nazwą');
    wynik.zebrane = iso0(gen);
    // Plik jest PEŁNY, gdy sam to o sobie mówi spójnie (estate.coverage) i gdy my przeczytaliśmy tyle, ile obiecuje. Tylko
    // z pełnego pliku wolno cokolwiek odkładać: brak czegoś w niepełnym nie znaczy, że to zniknęło.
    const cov = d.estate.coverage;
    wynik.pelny = !!cov && typeof cov === 'object' && !Array.isArray(cov)
      && Number.isInteger(cov.expected) && Number.isInteger(cov.collected) && cov.expected === cov.collected
      && Array.isArray(cov.missing) && cov.missing.length === 0 && Array.isArray(cov.unlisted) && cov.unlisted.length === 0
      && cov.public === wynik.repos.length && pominiete === 0;
    wynik.stan = 'ok';
    // cały plik, tak jak przyszedł: dom trzyma go dla twarzy Jaskini (jaskinia-dane.mjs); nie wychodzi w żadnej odpowiedzi obejścia
    wynik.surowy = napis;
    return wynik;
  } catch (e) {
    return brak('plik faktów: nieoczekiwany błąd: ' + krotko(e));
  }
}

// Rzecz odłożoną plik przywraca tylko wtedy, gdy odłożył ją sam obserwator, a plik jest nowszy niż to odłożenie (pole zmieniono).
// Odłożoną ręką właściciela albo agenta zostawiamy: decyzja człowieka jest ważniejsza niż automat.
const mozeWrocic = (rz, zebrane) => rz.zmienil === OBSERWATOR && Date.parse(zebrane) > Date.parse(rz.zmieniono);

// Co wolno zapisać z faktów o wieku `zebrane` na rzecz, która już jest. Rzecz NOWSZA niż fakty dostaje tylko cechy,
// których nie miała (a temat i kiedy gałęzi tylko wtedy, gdy ma ten sam commit); równa albo starsza jest zmieniana
// w cechach `zarz`. Rzecz odłożoną ocenia przedtem `mozeWrocic`. Zwraca { nowe, zarz, stanNa }.
function wedlugWieku(rz, nowe, zarz, zebrane) {
  if (!rz) return { nowe, zarz, stanNa: zebrane };
  if (!(Date.parse(rz.cechy.stan_na) > Date.parse(zebrane))) return { nowe, zarz, stanNa: zebrane };
  const innyCommit = !!(rz.cechy.commit && nowe.commit && rz.cechy.commit !== nowe.commit);
  const zalezneOdCommitu = new Set(['kiedy', 'temat', 'przed', 'za', 'pr']);
  const brakujace = zarz.filter((k) => rz.cechy[k] === undefined && nowe[k] !== undefined && !(innyCommit && zalezneOdCommitu.has(k)));
  const n = Object.fromEntries(brakujace.map((k) => [k, nowe[k]]));
  if (brakujace.length && zarz.includes('zrodlo_faktow') && String(rz.cechy.zrodlo_faktow || '').startsWith(ZR_API)) { n.zrodlo_faktow = ZR_OBA; brakujace.push('zrodlo_faktow'); }
  return { nowe: n, zarz: brakujace, stanNa: rz.cechy.stan_na };
}

// Krótkie zdanie o lukach do miary i do /co-tu-jest: gdzie i co (bez żadnych sekretów, tylko statusy i błędy sieci).
function opisLuk(luki) {
  if (!luki.length) return 'brak';
  const kawalki = luki.slice(0, 3).map((l) => `${l.repo || l.gdzie || '?'}: ${l.status || l.blad || '?'}`);
  const t = `${luki.length} (${kawalki.join('; ')}${luki.length > 3 ? '; …' : ''})`;
  return t.length > 300 ? t.slice(0, 299) + '…' : t;
}

export function obejdz(s, opcje = {}) {
  const poprzednie = KOLEJKI.get(s) || Promise.resolve();
  const p = poprzednie.then(() => obejdzRaz(s, opcje));
  KOLEJKI.set(s, p.then(() => {}, () => {}));
  return p;
}

async function obejdzRaz(s, { fetchFn = fetch, token = null, owner = WLASCICIEL, teraz = Date.now(), ileRepoNaRaz = 5, biblioteka = null, licznik = null } = {}) {
  // Koszt obejścia w wierszach bazy, jeśli Miejsce liczy wiersze (budzet.mjs): trafia do wyniku i do śladu próby.
  const wierszeNaStarcie = licznik ? { czytane: licznik.czytane, zapisane: licznik.zapisane } : null;
  const wiersze = () => (wierszeNaStarcie ? { czytane: licznik.czytane - wierszeNaStarcie.czytane, zapisane: licznik.zapisane - wierszeNaStarcie.zapisane } : null);
  // zrodlo: skąd były fakty tego obejścia ('api' albo 'plik'); zebrane: wiek faktów z pliku; kolo_spokojne: patrz domknijKolo
  const wynik = { ok: false, stan: 'brak', zrodlo: null, zebrane: null, repozytoria: 0, galezie_sprawdzone: 0, repozytoria_z_galeziami: 0, zmienione: 0, bez_zmian: 0, odlozone: 0, luki: [], zadan: 0 };
  const iso = new Date(teraz).toISOString();
  // Token nie trafia do niczego, co zostaje: gdyby wpadł do komunikatu o błędzie, zasłaniamy go, zanim cokolwiek zapiszemy.
  const czysc = (x) => (token && String(token).length >= 4 ? JSON.parse(JSON.stringify(x).split(String(token)).join('[token]')) : x);
  const zakoncz = () => {
    wynik.luki = czysc(wynik.luki);
    wynik.ok = wynik.stan !== 'brak';
    if (wierszeNaStarcie) wynik.wiersze = wiersze();
    return wynik;
  };
  try {
    if (typeof owner !== 'string' || !WZOR_WLASCICIELA.test(owner)) { wynik.luki.push({ gdzie: 'ustawienia', blad: 'właściciel do obejścia nie jest poprawną nazwą na GitHubie' }); return zakoncz(); }
    const obszar = s.r.meta('obszar_fakty');
    if (!obszar) { wynik.luki.push({ gdzie: 'ustawienia', blad: 'w Miejscu nie ma obszaru Fakty (zasiew się nie odbył)' }); return zakoncz(); }
    const ileMax = Math.max(1, Math.min(50, Math.trunc(Number(ileRepoNaRaz)) || 5));
    const naglowki = { 'user-agent': 'jaskinia-obserwator-faktow', accept: 'application/vnd.github+json' };
    if (token) naglowki.authorization = 'Bearer ' + token;
    const liczacy = (...a) => { wynik.zadan++; return fetchFn(...a); };
    const adresPliku = typeof biblioteka === 'string' && biblioteka ? biblioteka : null;

    // --- zapis jednej zmiany zwykłym ruchem; porażka zostaje lukę, nie wyjątkiem -------------------------------
    const ruch = async (gdzie, cialo) => {
      const w = await s.ruch(OBSERWATOR, cialo, { slad: 'obserwator' });
      if (!w.ok) wynik.luki.push({ gdzie, blad: String(w.blad || 'ruch odrzucony').slice(0, 200), status: w.status });
      return w;
    };
    // Rzecz o danym kluczu: nowa, zmieniona albo bez zmian. Zwraca identyfikator rzeczy albo null, gdy się nie udało.
    // `op` niesie odcisk treści i wersję, z której wychodzimy: ten sam ruch powtórzony niczego nie dubluje, a powrót
    // do wcześniejszej treści (A, B, A) nie trafia w op sprzed dwóch wersji. `stanNa` to wiek zapisywanych faktów:
    // chwila obejścia dla API, wiek pliku dla pliku (nie jest częścią porównania, więc samo nie robi nowej wersji).
    const utrwal = async (gdzie, { rodzaj, klucz, nowe, zarzadzane, stara, stanNa = iso }) => {
      let rz = stara;
      // odłożoną cudzą ręką nie wskrzeszamy (bez luki: to decyzja, nie awaria)
      if (rz && rz.odlozone && rz.zmienil !== OBSERWATOR) { wynik.bez_zmian++; return null; }
      if (rz && rz.odlozone) {
        const w = await ruch(gdzie, { op: `obs-p-${klucz}-${rz.wersja}`, co: 'przywroc', rzecz: rz.id, wersja: rz.wersja });
        if (!w.ok) return null;
        wynik.zmienione++;
        rz = s.rzecz(rz.id);
      }
      // Sama etykieta źródła nie robi wersji (wiek faktów, stan_na, nie robił jej nigdy). Zmierzone 27 XI 2026 na podglądzie
      // pnia: 28 faktów o repozytoriach miało 1473 wersje, bo plik starej Jaskini odradza się co kilka godzin i za każdym
      // razem wygląda na nowszy niż fakty, które API potwierdziło bez zmiany; obejście z pliku przepisywało wtedy fakt ze swoją
      // etykietą, a następne obejście API z powrotem. Skutek: etykieta mówi, skąd była ostatnia ZMIANA TREŚCI, a nie kto
      // ostatnio potwierdził (gałąź zapisana z pliku nie przeskoczy na etykietę API, dopóki jej commit się nie zmieni).
      const istotne = zarzadzane.filter((k) => k !== 'zrodlo_faktow');
      const rozne = !rz || (istotne.length ? istotne : zarzadzane).some((k) => JSON.stringify(rz.cechy[k] ?? null) !== JSON.stringify(nowe[k] ?? null));
      if (!rozne) { wynik.bez_zmian++; return rz.id; }
      const cechy = { ...(rz ? rz.cechy : {}), ...nowe, stan_na: stanNa };
      for (const k of zarzadzane) if (nowe[k] === undefined) delete cechy[k];
      const op = `obs-${klucz}-${await odcisk([rodzaj, ...zarzadzane.map((k) => nowe[k] ?? null)])}-${rz ? rz.wersja : 0}`;
      const w = await ruch(gdzie, { op, co: 'poloz', rodzaj, cechy, ...(rz ? { rzecz: rz.id, wersja: rz.wersja } : { obszar }) });
      if (!w.ok) return null;
      wynik.zmienione++;
      return w.rzecz;
    };
    const odloz = async (gdzie, rz, klucz, powod) => {
      const w = await ruch(gdzie, { op: `obs-o-${klucz}-${rz.wersja}`, co: 'odloz', rzecz: rz.id, wersja: rz.wersja, powod });
      if (w.ok) wynik.odlozone++;
      return w.ok;
    };
    const kluczRepo = async (pelna) => `r-${(await odcisk(pelna)).slice(0, 12)}`;
    const kluczGalezi = async (pelna, nazwa) => `g-${(await odcisk([pelna, nazwa])).slice(0, 12)}`;

    // --- kursor gałęzi: wspólny dla obu źródeł, bo oba chodzą po repozytoriach w kolejności pełnych nazw --------
    const kursor = String(s.r.meta(KURSOR) || '0');
    let poczatekKola = kursor === '0';
    const wybierzPartie = (klucze) => {
      let reszta = poczatekKola ? klucze : klucze.filter((k) => k > kursor);
      if (!reszta.length) { reszta = klucze; poczatekKola = true; }
      return reszta.slice(0, ileMax);
    };
    // Kursor idzie dalej tylko tam, gdzie obserwator naprawdę sprawdził gałęzie; po ostatnim repozytorium koło się domyka.
    // Koło jest SPOKOJNE, gdy od jego początku do domknięcia nie zapisano ani jednej zmiany: wtedy źródło, które się nie
    // zmienia (plik), może być pytane rzadziej (miejsce-do.mjs).
    const przesunKursor = (przerobiony, klucze) => {
      if (przerobiony === null) return;
      const suma = (poczatekKola ? 0 : Number(s.r.meta(KOLO)) || 0) + wynik.zmienione + wynik.odlozone;
      if (przerobiony === klucze[klucze.length - 1]) { s.r.ustawMeta(KURSOR, 0); s.r.ustawMeta(KOLO, 0); wynik.kolo_spokojne = suma === 0; }
      else { s.r.ustawMeta(KURSOR, przerobiony); s.r.ustawMeta(KOLO, suma); }
    };

    // --- 1. lista repozytoriów z API (dawca: fakty.mjs) -------------------------------------------------------------
    const zb = await zbierz({ fetchFn: liczacy, token, owner, teraz });
    for (const l of zb.luki) wynik.luki.push({ gdzie: 'lista', ...l });

    // Plik faktów: czytany, gdy API odmówiło (wtedy jest źródłem) albo gdy działa (wtedy tylko dokłada).
    let plik = null;
    if (adresPliku) {
      plik = await zBiblioteki({ fetchFn: liczacy, adres: adresPliku, teraz });
      for (const l of plik.luki) wynik.luki.push(l);
    }
    const plikOk = !!plik && plik.stan === 'ok';
    // Dom trzyma ostatni pełny plik dla twarzy Jaskini (styk twarzy i fundamentu, 8 XII): zapis tylko przy nowszym pliku,
    // przed drogą spokojnego koła, żeby pierwsze obejście po wdrożeniu zapisało plik także wtedy, gdy nic się w nim nie zmieniło.
    if (plikOk) { try { zapamietajPlik(s.r, { napis: plik.surowy, zebrane: plik.zebrane }); } catch (e) { wynik.luki.push({ gdzie: 'plik', blad: 'dom nie zapisał pliku dla twarzy Jaskini: ' + krotko(e) }); } }

    if (zb.stan === 'brak' && !plikOk) {
      // Gorszy wynik nie nadpisuje lepszego: miara zostaje przy ostatnim dobrym, dopisujemy tylko, że próba się nie udała.
      wynik.luki = czysc(wynik.luki);
      await zapiszMiare(null, `Ostatnia próba (${iso}) nie powiodła się: ${opisLuk(wynik.luki)}.`);
      zapamietajProbe('brak');
      return zakoncz();
    }

    // --- rodziny z pliku: rzeczy rodzina/1; zwraca znak -> identyfikator rzeczy -----------------------------------
    const rodziny = async () => {
      const mapa = new Map();
      const sa = new Map(s.wszystkie({ rodzaj: 'rodzina/1', odlozone: 'razem' }).map((x) => [x.cechy.znak, x]));
      for (const f of plik.rodziny) {
        const bylo = sa.get(f.znak);
        const w = wedlugWieku(bylo, { znak: f.znak, nazwa: f.nazwa, ...(f.pytanie ? { pytanie: f.pytanie } : {}) }, RODZINA_CECHY, plik.zebrane);
        if (!w) continue;
        const id = await utrwal('rodzina', { rodzaj: 'rodzina/1', klucz: `f-${f.znak.slice(0, 30)}`, nowe: w.nowe, zarzadzane: w.zarz, stara: bylo, stanNa: w.stanNa });
        if (id) mapa.set(f.znak, id);
      }
      return mapa;
    };
    // --- wiedza całości z pliku (8 XII): jedna rzecz wiedza/1 na wpis; zmienia się tylko to, co zmieniło się w starej.
    // Wpis, którego nie ma już w dziale obecnym w PEŁNYM pliku, odkładamy (odwracalnie); działu, którego plik nie ma, nie ruszamy.
    // Wołana w obu drogach (API odpowiada albo odmawia), bo wiedzę całości ma tylko plik.
    const wiedzaCalosci = async () => {
      if (!plik || !plik.wiedza) return;
      const sa = new Map(s.wszystkie({ rodzaj: 'wiedza/1', odlozone: 'razem' }).map((x) => [x.cechy.dzial + '\n' + x.cechy.znak, x]));
      const sa_teraz = new Set();
      for (const w of plik.wiedza.wpisy) {
        const kl = w.dzial + '\n' + w.znak;
        sa_teraz.add(kl);
        await utrwal('wiedza', { rodzaj: 'wiedza/1', klucz: `w-${(await odcisk([w.dzial, w.znak])).slice(0, 12)}`, nowe: { dzial: w.dzial, znak: w.znak, kolejnosc: w.kolejnosc, tytul: w.tytul, tresc: w.tresc }, zarzadzane: WIEDZA_CECHY, stara: sa.get(kl), stanNa: plik.zebrane });
      }
      if (plik.pelny) {
        for (const [kl, rz] of sa) {
          if (sa_teraz.has(kl) || rz.odlozone || !plik.wiedza.dzialy.includes(rz.cechy.dzial)) continue;
          await odloz('wiedza', rz, `w-${(await odcisk([rz.cechy.dzial, rz.cechy.znak])).slice(0, 12)}`, 'tego wpisu nie ma już w wiedzy całości starej Jaskini');
        }
      }
    };
    // Cechy plikowe repozytorium: wartość z pliku, a gdy jej nie ma, to, co już było (nieznane to nie zero).
    const plikowe = (r, bylo, rodz) => {
      const z = {
        ladna_nazwa: r && r.ladna, tozsamosc: r && r.tozsamosc, rodzina: r && r.rodzina ? rodz.get(r.rodzina) : undefined,
        zycie: r && r.zycie, commity: r && r.commity !== null ? r.commity : undefined, stos: r && r.stos && r.stos.length ? r.stos : undefined,
        karta: r && r.karta ? true : undefined, wejscie: r && r.wejscie ? r.wejscie : undefined,
        head_sha: r && r.head_sha, pr_liczby: r && r.pr_liczby, ci: r && r.ci, aktywnosc: r && r.aktywnosc,
        jezyki: r && r.jezyki && r.jezyki.length ? r.jezyki : undefined,
        notatka_stanu: r && r.notatka_stanu,
        ustalenia: r && r.ustalenia && r.ustalenia.length ? r.ustalenia : undefined,
      };
      // Pola ze starej: puste listy i fałsz znaczą brak cechy (jak stos i karta), reszta wprost.
      for (const k of REPO_ZE_STAREJ) {
        const v = r ? r[k] : undefined;
        z[k] = v === null || v === false || (Array.isArray(v) && !v.length) ? undefined : v;
      }
      const wyn = {};
      const wprostKlucze = new Set(['karta', 'wejscie', 'head_sha', 'pr_liczby', 'ci', 'aktywnosc', 'jezyki', 'notatka_stanu', 'ustalenia', ...REPO_ZE_STAREJ]);
      for (const k of REPO_PLIKOWE) {
        // karta, wejscie, notatka_stanu, ustalenia, ci: gdy plik zna repozytorium, brak pola znaczy, że cechy nie ma (np. ustalenie zniknęło po naprawie); reszta zostaje, gdy pliku brak
        const wprost = !!r && wprostKlucze.has(k);
        const v = wprost ? z[k] : (z[k] ?? (bylo ? bylo.cechy[k] : undefined));
        if (v !== undefined && v !== null) wyn[k] = v;
      }
      return wyn;
    };
    // Plik, który obserwator przeszedł już całym spokojnym kołem, nie ma nic nowego: wtedy nie czytamy spisu wcale.
    // Zmierzone 17 XI: spokojne obejście czytało 3550 wierszy bazy co godzinę tylko po to, żeby stwierdzić, że nic się
    // nie zmieniło. Cena: zmiana zrobiona ręką w faktach zostaje do następnego pokolenia pliku.
    if (zb.stan === 'brak' && plikOk && s.r.meta(SPOKOJNY_PLIK) === plik.zebrane) {
      wynik.zrodlo = 'plik';
      wynik.zebrane = plik.zebrane;
      wynik.repozytoria = plik.repos.length;
      wynik.kolo_spokojne = true;
      wynik.bez_nowego_pliku = true;
      wynik.stan = wynik.luki.length ? 'czesciowe' : 'ok';
      wynik.luki = czysc(wynik.luki);
      zapamietajProbe(wynik.stan);
      return zakoncz();
    }
    // Gałęzie, które już są w Miejscu, czytamy raz na obejście i dzielimy po repozytorium w pamięci: pytanie o gałęzie
    // każdego repozytorium osobno przeglądało za każdym razem wszystkie gałęzie.
    let galezieWgRepo = null;
    const galezieRepo = (repoId) => {
      if (!galezieWgRepo) {
        galezieWgRepo = new Map();
        for (const x of s.wszystkie({ rodzaj: 'galaz/1', odlozone: 'razem' })) {
          if (!galezieWgRepo.has(x.cechy.repo)) galezieWgRepo.set(x.cechy.repo, []);
          galezieWgRepo.get(x.cechy.repo).push(x);
        }
      }
      return galezieWgRepo.get(repoId) || [];
    };
    const istnieja = new Map();
    for (const x of s.wszystkie({ rodzaj: 'repo/1', odlozone: 'razem' })) if (typeof x.cechy.pelna_nazwa === 'string') istnieja.set(x.cechy.pelna_nazwa, x);
    const plikRepos = new Map();
    if (plikOk) for (const r of plik.repos) plikRepos.set(pelnaNazwa(owner, r.nazwa), r);

    // =====================================================================================================
    // A. API odmówiło, jest plik: fakty z pliku, każda rzecz z wiekiem pliku, niczego nie odkładamy.
    // =====================================================================================================
    if (zb.stan === 'brak') {
      wynik.zrodlo = 'plik';
      wynik.zebrane = plik.zebrane;
      const rodz = await rodziny();
      await wiedzaCalosci();
      const klucze = [...plikRepos.keys()].sort();
      wynik.repozytoria = klucze.length;
      const partia = new Set(wybierzPartie(klucze));
      // Repozytorium, którego nie ma w PEŁNYM pliku nowszym niż jego fakty, jest odkładane razem z gałęziami (odwracalnie).
      // Bezpiecznik: gdyby miało zniknąć więcej niż połowa żywych (i co najmniej 3), to wygląda na błąd źródła, nie na fakt.
      if (plik.pelny) {
        const prefiks = `${owner.toLowerCase()}/`;
        const zywe = [...istnieja].filter(([p, rz]) => !rz.odlozone && p.startsWith(prefiks));
        const znikniete = zywe.filter(([p, rz]) => !plikRepos.has(p) && Date.parse(plik.zebrane) > Date.parse(rz.cechy.stan_na));
        if (znikniete.length >= 3 && znikniete.length > zywe.length / 2) {
          wynik.luki.push({ gdzie: 'plik', blad: `z pełnego pliku brakuje ${znikniete.length} z ${zywe.length} żywych repozytoriów: wygląda na błąd źródła, niczego nie odkładam` });
        } else {
          for (const [p, rz] of znikniete) {
            if (!(await odloz('repo', rz, await kluczRepo(p), `repozytorium zniknęło u źródła: plik faktów z ${plik.zebrane} go nie zawiera, a obejmuje pełne klony`))) continue;
            for (const g of galezieRepo(rz.id).filter((x) => !x.odlozone)) await odloz('galaz', g, await kluczGalezi(p, g.cechy.nazwa), 'repozytorium zniknęło u źródła');
          }
        }
      }
      const rzeczRepo = new Map();
      for (const pelna of klucze) {
        const r = plikRepos.get(pelna);
        const bylo = istnieja.get(pelna);
        // Czego plik nie podaje, a rzecz znana z API już ma (adres strony, opis), tego obejście z pliku nie kasuje:
        // brak w pliku to nie wiedza, że czegoś nie ma. Inaczej każde nowe pokolenie pliku zdejmowałoby adres, który zna
        // tylko API, a następne obejście API by go przywracało.
        const zApi = bylo && !bylo.odlozone && Number.isInteger(bylo.cechy.github_id) ? bylo.cechy : null;
        const opisP = r.opis || (zApi && zApi.opis) || null;
        const stronaP = r.strona || (zApi && zApi.strona) || null;
        const domyslnaP = r.domyslna_nazwa || (zApi && zApi.domyslna_nazwa) || null;
        const nowe = {
          pelna_nazwa: pelna, nazwa: r.nazwa, adres: r.adres || `https://github.com/${owner}/${r.nazwa}`,
          ...(opisP ? { opis: opisP } : {}), ...(stronaP ? { strona: stronaP } : {}),
          ...(domyslnaP ? { domyslna_nazwa: domyslnaP } : {}),
          ...(r.ostatni_push ? { ostatni_push: r.ostatni_push } : {}), ...(r.utworzone ? { utworzone: r.utworzone } : {}),
          ...plikowe(r, bylo, rodz), zrodlo_faktow: ZR_PLIK,
          // liczbę gałęzi znamy dla repozytoriów tej partii: tylko im ją zapisujemy
          ...(partia.has(pelna) ? { galezie: r.galezie.length } : {}),
        };
        // odłożone przez nowsze źródło albo cudzą ręką zostaje odłożone; własne odłożenie przywraca tylko nowszy plik
        if (bylo && bylo.odlozone && !mozeWrocic(bylo, plik.zebrane)) { wynik.bez_zmian++; continue; }
        const w = wedlugWieku(bylo, nowe, partia.has(pelna) ? [...REPO_Z_PLIKU, 'galezie'] : REPO_Z_PLIKU, plik.zebrane);
        const id = await utrwal('repo', { rodzaj: 'repo/1', klucz: await kluczRepo(pelna), nowe: w.nowe, zarzadzane: w.zarz, stara: bylo, stanNa: w.stanNa });
        if (id) rzeczRepo.set(pelna, id);
      }
      let przerobiony = null;
      for (const pelna of klucze) {
        if (!partia.has(pelna)) continue;
        przerobiony = pelna;
        const repoId = rzeczRepo.get(pelna);
        if (!repoId) continue;
        const r = plikRepos.get(pelna);
        wynik.repozytoria_z_galeziami++;
        const bylyG = new Map(galezieRepo(repoId).map((x) => [x.cechy.nazwa, x]));
        for (const b of r.galezie) {
          wynik.galezie_sprawdzone++;
          const bylo = bylyG.get(b.nazwa);
          const nowe = {
            repo: repoId, nazwa: b.nazwa,
            ...(b.commit ? { commit: b.commit } : {}), ...(b.kiedy ? { kiedy: b.kiedy } : {}), ...(b.temat ? { temat: b.temat } : {}),
            ...(b.domyslna ? { domyslna: true } : {}),
            ...(b.przed !== null && b.przed !== undefined ? { przed: b.przed } : {}),
            ...(b.za !== null && b.za !== undefined ? { za: b.za } : {}),
            ...(b.pr ? { pr: b.pr } : {}),
          };
          if (bylo && bylo.odlozone && !mozeWrocic(bylo, plik.zebrane)) { wynik.bez_zmian++; continue; }
          const w = wedlugWieku(bylo, nowe, GALAZ_CECHY, plik.zebrane);
          await utrwal('galaz', { rodzaj: 'galaz/1', klucz: await kluczGalezi(pelna, b.nazwa), nowe: w.nowe, zarzadzane: w.zarz, stara: bylo, stanNa: w.stanNa });
        }
        // gałąź, której nie ma w pełnym, nowszym pliku (a obejmuje on pełne klony), jest odkładana; zero gałęzi u niepustego
        // repozytorium to raczej błąd źródła niż fakt, więc wtedy tylko luka
        if (plik.pelny) {
          if (!r.galezie.length && !r.puste) wynik.luki.push({ gdzie: 'plik', repo: r.nazwa, blad: 'plik podaje zero gałęzi dla repozytorium, które nie jest puste: niczego nie odkładam' });
          else {
            const wPliku = new Set(r.galezie.map((x) => x.nazwa));
            for (const [nazwa, rz] of bylyG) {
              if (rz.odlozone || wPliku.has(nazwa) || !(Date.parse(plik.zebrane) > Date.parse(rz.cechy.stan_na))) continue;
              await odloz('galaz', rz, await kluczGalezi(pelna, nazwa), `gałąź zniknęła u źródła: plik faktów z ${plik.zebrane} jej nie zawiera, a obejmuje pełne klony`);
            }
          }
        }
      }
      przesunKursor(przerobiony, klucze);
      if (wynik.kolo_spokojne === true) s.r.ustawMeta(SPOKOJNY_PLIK, plik.zebrane);

      wynik.stan = wynik.luki.length ? 'czesciowe' : 'ok';
      wynik.luki = czysc(wynik.luki);
      // Miara z pliku mówi wiek faktów, nie chwilę obejścia. Nowsza miara (z API) nie jest nadpisywana starszą: dopisujemy zdanie.
      const stara = s.spis({ rodzaj: 'miara/1', gdzie: { nazwa: MIARA }, odlozone: 'razem', limit: 1 })[0] || null;
      if (stara && Date.parse(stara.cechy.stan_na) > Date.parse(plik.zebrane)) {
        await zapiszMiare(null, `Ostatnia próba z pliku starej Jaskini (stan faktów ${plik.zebrane}) nie zmieniła tej miary: fakty z API są nowsze.`);
      } else {
        await zapiszMiare({ wartosc: s.ile({ rodzaj: 'repo/1' }), stan_na: plik.zebrane, zrodlo: `${PREFIKS_PLIKU} (${adresPliku}); stan faktów: ${plik.zebrane}; z tokenem: ${token ? 'tak' : 'nie'}; obejście: ${wynik.stan}; luki: ${opisLuk(wynik.luki)}` });
      }
      zapamietajProbe(wynik.stan);
      return zakoncz();
    }

    // =====================================================================================================
    // B. API działa: fakty z API, plik tylko dokłada.
    // =====================================================================================================
    wynik.zrodlo = 'api';
    if (plikOk) wynik.zebrane = plik.zebrane;
    const chciane = new Map();
    let pominiete = 0;
    for (const r of zb.repos) {
      if (!Number.isSafeInteger(r.id) || r.id <= 0 || typeof r.nazwa !== 'string' || !r.nazwa) { pominiete++; wynik.luki.push({ gdzie: 'lista', blad: 'repozytorium bez poprawnego id albo nazwy w odpowiedzi', repo: r.nazwa || null }); continue; }
      chciane.set(pelnaNazwa(owner, r.nazwa), { ...r, adres: adresOk(r.url) ? r.url : `https://github.com/${owner}/${r.nazwa}` });
    }
    const pelnaLista = zb.stan === 'ok' && pominiete === 0;
    const klucze = [...chciane.keys()].sort();
    wynik.repozytoria = klucze.length;

    // --- 1b. GraphQL (tylko z tokenem): PR-y, CI głowy, języki i głowa wszystkich repozytoriów, świeżo (graf.mjs) ---------
    // Błąd daje lukę i brak cech z tego źródła: wtedy zostaje to, co dał plik albo co już było (nieznane to nie zero).
    let grafStoi = !token;
    const graf = token ? await podsumowanie({ fetchFn: liczacy, token, owner, nazwy: klucze.map((k) => chciane.get(k).nazwa) }) : null;
    if (graf) {
      for (const l of graf.luki) wynik.luki.push(l);
      if (graf.luki.some((l) => l.status === 401 || l.status === 403 || l.status === 429 || /limit/.test(String(l.blad || '')))) grafStoi = true;
    }
    const zGrafu = (nazwa) => (graf ? graf.repo.get(String(nazwa).toLowerCase()) || null : null);
    const szczegoly = new Map();
    // Gorszy wynik nie nadpisuje lepszego: gdy GraphQL w tym obejściu milczy (przerwa, odpowiedź częściowa), a ostatnie jego
    // potwierdzenie tego repozytorium jest świeże, zostaje to, co leży. Dopiero dłuższa cisza oddaje głos plikowi starej.
    // Wcześniej porównywaliśmy z wiekiem rzeczy, a ten rusza się tylko przy zmianie treści: każde nowe pokolenie pliku
    // zdejmowało ochronę i przerwa robiła dwie wersje (druga linia, 7 XII 2026).
    const czytajCzasy = (k) => { try { const o = JSON.parse(s.r.meta(k) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
    const grafCzasy = czytajCzasy(GRAF_CZASY), grafGCzasy = czytajCzasy(GRAF_G_CZASY);
    const grafCzasyPrzed = JSON.stringify(grafCzasy), grafGCzasyPrzed = JSON.stringify(grafGCzasy);
    const swiezy = (mapa, pelna) => Number.isFinite(mapa[pelna]) && teraz - mapa[pelna] < SWIEZY_GRAF_MS;

    // --- 2. repozytoria, które zniknęły z PEŁNEJ listy: odkładamy je razem z gałęziami; z niepełnej nigdy ----------
    // (dotyczy też rzeczy, które przyniósł plik: pełna lista z API jest świeższa niż plik)
    if (pelnaLista) {
      for (const [pelna, rz] of istnieja) {
        if (rz.odlozone || chciane.has(pelna)) continue;
        const k = await kluczRepo(pelna);
        if (await odloz('repo', rz, k, 'repozytorium zniknęło z pełnej listy publicznych repozytoriów u źródła')) {
          for (const g of galezieRepo(rz.id).filter((x) => !x.odlozone)) await odloz('galaz', g, `g-${(await odcisk([pelna, g.cechy.nazwa])).slice(0, 12)}`, 'repozytorium zniknęło u źródła');
        }
      }
    }

    // --- 3. gałęzie: tylko dla ileRepoNaRaz repozytoriów, od kursora; limit API bez tokenu to 60 zapytań na godzinę ---
    const partia = wybierzPartie(klucze);
    const galezie = new Map();
    let przerobiony = null;
    for (const pelna of partia) {
      if (wynik.zadan > NAJWIECEJ_PODZADAN - ZAPAS_NA_REPO) {
        wynik.luki.push({ gdzie: 'galezie', blad: `limit podżądań jednego wywołania (${NAJWIECEJ_PODZADAN}): dalsze repozytoria w następnym kole` });
        break;
      }
      const odlozoneCudzaReka = istnieja.get(pelna);
      if (odlozoneCudzaReka && odlozoneCudzaReka.odlozone && odlozoneCudzaReka.zmienil !== OBSERWATOR) { przerobiony = pelna; continue; }
      const g = await pobierzGalezie(liczacy, naglowki, owner, chciane.get(pelna).nazwa);
      if (g.luka) wynik.luki.push(g.luka);
      if (g.stop) break;
      galezie.set(pelna, g);
      przerobiony = pelna;
      // szczegóły gałęzi z GraphQL: kiedy, temat, przed/za względem domyślnej i ostatni PR, dla commita, który właśnie widzimy
      const domyslnaG = chciane.get(pelna).domyslna_galaz || (zGrafu(chciane.get(pelna).nazwa) || {}).domyslna_nazwa || null;
      if (!grafStoi && domyslnaG && g.galezie.length) {
        const d = await szczegolyGalezi({ fetchFn: liczacy, token, owner, nazwa: chciane.get(pelna).nazwa, domyslna: domyslnaG });
        if (d.luka) wynik.luki.push(d.luka);
        if (d.stop) grafStoi = true;
        if (d.galezie.size) szczegoly.set(pelna, d);
        if (d.pelna && !d.luka) grafGCzasy[pelna] = teraz;
      }
    }

    // --- 3a. otwarte PR, pierwszy PR i zgłoszenia w pamięci domu (pr-lista.mjs; A1 grupa 2, 10 XII 2026): listy z podsumowania
    // GraphQL, opisy tylko nowych i zmienionych PR. Luki idą osobno, jak przy commitach: przerwa w opisach nie czyni częściowymi
    // faktów z tego obejścia.
    if (graf && !grafStoi) {
      const nazwy = new Map(klucze.map((k) => [String(chciane.get(k).nazwa).toLowerCase(), { pelna: k, nazwa: chciane.get(k).nazwa }]));
      const wolne = Math.max(0, Math.min(ZAPYTAN_PR, NAJWIECEJ_PODZADAN - ZAPAS_NA_COMMITY - 2 - wynik.zadan));
      try {
        const pr = await odswiezListy({ fetchFn: liczacy, token, owner, graf, nazwy, czytaj: (k) => s.r.meta(k), zapisz: (k, v) => s.r.ustawMeta(k, v), teraz, zapytan: wolne });
        wynik.pr = { zapytan: pr.zapytan, zmienione: pr.zmienione, opisow: pr.opisow, czeka: pr.czeka, luki: pr.luki.slice(0, 5) };
      } catch (e) { wynik.pr = { luki: [{ gdzie: 'pr', blad: 'listy PR: ' + krotko(e) }] }; }
    }

    // --- 3c. commity liczone przez sam dom (commity.mjs; pępowina, część 2): gałęzie i tagi, każdy commit raz, jak stara.
    // Bierze to, co zostało z limitu podżądań tego wywołania; czego nie zdąży (pierwsze przeliczenie: ok. 180 zapytań),
    // kończy w następnych kołach. Liczby leżą w domu (meta) i idą do twarzy przez jaskinia-dane.mjs.
    if (token && !grafStoi) {
      const zostalo = NAJWIECEJ_PODZADAN - ZAPAS_NA_COMMITY - wynik.zadan;
      if (zostalo >= 2) {
        const c = await koloWDomu({ fetchFn: liczacy, token, owner, nazwy: klucze.map((k) => chciane.get(k).nazwa), czytaj: (k) => s.r.meta(k), zapisz: (k, v) => s.r.ustawMeta(k, v), teraz, zapytan: zostalo });
        // luki liczenia commitów idą osobno: to nowe, osobne źródło, a jego przerwa nie czyni częściowymi faktów, które
        // przyszły w tym obejściu (liczby zostają takie, jakie dom policzył ostatnio, a twarz bierze wtedy plik)
        wynik.commity = { zapytan: c.zapytan, nowe: c.nowe, gotowe: c.gotowe, w_toku: c.w_toku || 0, luki: c.luki.filter((l) => !/zabrakło zapytań/.test(String(l.blad || ''))).slice(0, 5) };
      }
    }

    // --- 3b. rodziny z pliku (jeśli jest) ---------------------------------------------------------------------------
    const rodz = plikOk ? await rodziny() : new Map();
    if (plikOk) await wiedzaCalosci();

    // --- 4. repozytoria: jedna zapisana wersja na zmianę, razem z liczbą gałęzi, jeśli ją właśnie poznano ---------
    const rzeczRepo = new Map();
    for (const pelna of klucze) {
      const r = chciane.get(pelna);
      const g = galezie.get(pelna);
      const bylo = istnieja.get(pelna);
      const zPliku = plikRepos.get(pelna) || null;
      const pl = plikowe(zPliku, bylo, rodz);
      // GraphQL jest świeższy niż plik i niż to, co było: jego cechy wygrywają, a czego nie dał, zostaje z pliku albo sprzed
      const gf = zGrafu(r.nazwa);
      // Cecha z GraphQL: wartość wygrywa; null to wiedza, że jej nie ma (zdejmujemy też to, co dałby plik); brak pola to
      // niewiedza: przy świeżym potwierdzeniu zostaje to, co leży, inaczej plik albo to, co było.
      const grafowe = {}, grafBrak = [];
      for (const k of ['head_sha', 'pr_liczby', 'ci', 'jezyki']) {
        if (gf && Object.prototype.hasOwnProperty.call(gf, k)) { if (gf[k] === null) grafBrak.push(k); else grafowe[k] = gf[k]; }
        else if (token && swiezy(grafCzasy, pelna) && bylo && bylo.cechy[k] !== undefined) grafowe[k] = bylo.cechy[k];
      }
      if (gf && graf.pewne.has(String(r.nazwa).toLowerCase())) grafCzasy[pelna] = teraz;
      // Adres strony: stara Jaskinia zna adresy światów, które stoją poza GitHub Pages, a API zgaduje adres z has_pages.
      // Zmierzone 27 XI 2026: z 11 projektów z adresem dwa mają w pliku adres na workers.dev, który odpowiada 200; dla
      // jednego z nich API nie ma nic, dla drugiego podaje adres github.io, który odpowiada 404. Dlatego adres z pliku
      // wygrywa, a API jest zapasem. Gdy plik jest ustawiony, ale w tym obejściu go nie ma, zostaje adres, który był:
      // inaczej każda przerwa w dostępie do pliku robiłaby wersję tam i z powrotem. Opis: najpierw API (tam się go
      // pisze), potem plik. W Miejscu bez pliku jedynym źródłem jest API i fakt idzie za nim: ten zapas trzymałby tam
      // na zawsze opis albo adres usunięty u źródła (druga linia Argona, 27 XI 2026).
      // ZNANE OGRANICZENIE: przy pliku ustawionym, ale trwale niedostępnym (zły adres), stary opis i adres zostają do
      // naprawy adresu; widać to jako lukę w mierze obserwatora.
      const byloZywe = !plikOk && adresPliku && bylo && !bylo.odlozone ? bylo.cechy : null;
      const strona = (plikOk ? (zPliku && zPliku.strona) : (byloZywe && byloZywe.strona)) || stronaRepo(r, owner) || null;
      const opis = r.opis || (plikOk ? (zPliku && zPliku.opis) : (byloZywe && byloZywe.opis)) || null;
      const domyslnaNazwa = r.domyslna_galaz || (gf && gf.domyslna_nazwa) || (plikOk ? (zPliku && zPliku.domyslna_nazwa) : (byloZywe && byloZywe.domyslna_nazwa)) || null;
      const nowe = {
        pelna_nazwa: pelna, github_id: r.id, nazwa: r.nazwa, adres: r.adres,
        ...(opis ? { opis } : {}),
        ...(strona ? { strona } : {}),
        ...(domyslnaNazwa ? { domyslna_nazwa: domyslnaNazwa } : {}),
        ...(r.jezyk ? { jezyk: r.jezyk } : {}),
        archiwum: !!r.archiwum,
        ...(r.ostatni_push ? { ostatni_push: r.ostatni_push } : {}),
        ...(r.utworzone ? { utworzone: r.utworzone } : {}),
        ...(g && g.pelna ? { galezie: g.galezie.length } : bylo && Number.isFinite(bylo.cechy.galezie) ? { galezie: bylo.cechy.galezie } : {}),
        ...pl, ...grafowe, zrodlo_faktow: Object.keys(pl).length ? ZR_OBA : ZR_API,
      };
      for (const k of grafBrak) delete nowe[k];
      const id = await utrwal('repo', { rodzaj: 'repo/1', klucz: await kluczRepo(pelna), nowe, zarzadzane: [...REPO_API, ...REPO_PLIKOWE, 'zrodlo_faktow'], stara: bylo });
      if (id) rzeczRepo.set(pelna, id);
    }

    // --- 5. gałęzie sprawdzonych repozytoriów: zmiana, nowa, przywrócona; zniknięta tylko z pełnej odpowiedzi -------
    for (const [pelna, g] of galezie) {
      const repoId = rzeczRepo.get(pelna);
      if (!repoId || !(g.galezie.length || g.pelna)) continue;
      wynik.repozytoria_z_galeziami++;
      wynik.galezie_sprawdzone += g.galezie.length;
      const bylyG = new Map(galezieRepo(repoId).map((x) => [x.cechy.nazwa, x]));
      const zPliku = plikRepos.get(pelna);
      const rApi = chciane.get(pelna);
      const domyslnaG = (rApi && rApi.domyslna_galaz) || (zPliku && zPliku.domyslna_nazwa) || null;
      const widziane = new Set();
      for (const b of g.galezie) {
        widziane.add(b.nazwa);
        // kiedy, temat, przed, za i pr z pliku tylko dla TEGO SAMEGO commita; inaczej opisywałyby cudzą zmianę
        const bylo = bylyG.get(b.nazwa);
        const pg = zPliku ? zPliku.galezie.find((x) => x.nazwa === b.nazwa) : null;
        const zgodny = !!(pg && pg.commit && b.commit && pg.commit === b.commit);
        const stary = bylo && b.commit && bylo.cechy.commit === b.commit ? bylo.cechy : {};
        // GraphQL (z tego obejścia, dla tego samego commita) wygrywa z plikiem i z tym, co było; brak PR-a w GraphQL to fakt
        const det = szczegoly.get(pelna);
        const dg = det ? det.galezie.get(b.nazwa) : null;
        const zG = !!(dg && b.commit && dg.commit === b.commit);
        // plik tylko wtedy, gdy zna ten commit i nie jest starszy niż to, co już leży (np. z wcześniejszego GraphQL)
        const zP = zgodny && !(token && swiezy(grafGCzasy, pelna) && bylo && stary === bylo.cechy);
        const kiedy = zG && dg.kiedy ? dg.kiedy : zP && pg.kiedy ? pg.kiedy : stary.kiedy;
        const temat = zG && dg.temat ? dg.temat : zP && pg.temat ? pg.temat : stary.temat;
        const przed = zG && dg.przed !== undefined ? dg.przed : zP && pg.przed !== null && pg.przed !== undefined ? pg.przed : stary.przed;
        const za = zG && dg.za !== undefined ? dg.za : zP && pg.za !== null && pg.za !== undefined ? pg.za : stary.za;
        let pr = zG ? (dg.pr || undefined) : zP && pg.pr ? pg.pr : stary.pr;
        // Zgłoszenie, które było otwarte (albo szkicem), a dziś nie jest, nie zostaje „otwarte” tylko dlatego, że nikt nie
        // powiedział nic nowego (16 XII 2026: #230, #222, #220 i #127). Dowód bywa dwojaki: plik tego samego commita nie zna już
        // PR-a gałęzi (i GitHub naprawdę odpowiedział, gdy plik powstawał) albo PEŁNA lista otwartych z GraphQL (pewna odpowiedź, wszystkie otwarte w liście) go nie zawiera. Czy
        // scalone, czy zamknięte bez scalenia, tego tu nie wiemy, więc stan to „nieotwarty”. Brak dowodu (cisza źródeł, lista
        // ucięta, brak tokenu bez pliku) to niewiedza: zostaje, co było, bez nowej daty.
        if (!zG && pr && (pr.stan === 'otwarty' || pr.stan === 'szkic')) {
          const gf = zGrafu(chciane.get(pelna).nazwa);
          const otw = gf && graf.pewne.has(String(chciane.get(pelna).nazwa).toLowerCase()) ? gf.pr_liczby && gf.pr_liczby.otwarte : null;
          const listaPelna = Array.isArray(gf && gf.pr_lista) && Number.isInteger(otw) && gf.pr_lista.length >= otw;
          const plikNieZna = zP && zPliku.pr_znane && !pg.pr && !(bylo && Date.parse(bylo.cechy.stan_na) > Date.parse(plik.zebrane));
          if (plikNieZna || (listaPelna && !gf.pr_lista.some((x) => x.n === pr.n))) pr = { ...pr, stan: 'nieotwarty' };
        }
        const jestDomyslna = domyslnaG ? b.nazwa === domyslnaG : (zgodny && pg.domyslna ? true : false);
        const nowe = {
          repo: repoId, nazwa: b.nazwa,
          ...(b.commit ? { commit: b.commit } : {}), ...(kiedy ? { kiedy } : {}), ...(temat ? { temat } : {}),
          ...(jestDomyslna ? { domyslna: true } : {}),
          ...(przed !== null && przed !== undefined ? { przed } : {}),
          ...(za !== null && za !== undefined ? { za } : {}),
          ...(pr ? { pr } : {}),
        };
        // Gdy ten sam commit różni się tylko `za`, a ostatnia zmiana gałęzi była mniej niż dobę temu, zostaje stare `za`:
        // każdy ruch domyślnej dawałby inaczej wersję każdej gałęzi repozytorium (ok. 23 wiersze na wersję). Tylko między
        // dwiema wartościami dodatnimi: za = 0 to stan ("równo z domyślną"), nie liczba, więc przejście przez zero w którąkolwiek
        // stronę idzie od razu (druga linia Fable, Z1, 7 XII 2026).
        if (bylo && !bylo.odlozone && nowe.commit && bylo.cechy.commit === nowe.commit && nowe.za > 0 && bylo.cechy.za > 0 && nowe.za !== bylo.cechy.za
          && GALAZ_CECHY.every((k) => k === 'za' || JSON.stringify(bylo.cechy[k] ?? null) === JSON.stringify(nowe[k] ?? null))
          && teraz - Date.parse(bylo.cechy.stan_na) < ZA_NAJCZESCIEJ_MS) nowe.za = bylo.cechy.za;
        await utrwal('galaz', { rodzaj: 'galaz/1', klucz: await kluczGalezi(pelna, b.nazwa), nowe, zarzadzane: GALAZ_CECHY, stara: bylo });
      }
      if (g.pelna) {
        for (const [nazwa, rz] of bylyG) if (!rz.odlozone && !widziane.has(nazwa)) await odloz('galaz', rz, await kluczGalezi(pelna, nazwa), 'gałąź zniknęła u źródła (pełna, udana odpowiedź GitHuba jej nie zawiera)');
      }
    }

    przesunKursor(przerobiony, klucze);
    // czasy potwierdzeń GraphQL: zapis tylko przy zmianie; wpisy starsze niż dwie doby wypadają (wwóz przyjmuje meta do 4000 znaków)
    const przytnij = (mapa) => { for (const [k, v] of Object.entries(mapa)) if (!Number.isFinite(v) || teraz - v > 2 * 24 * 60 * 60 * 1000) delete mapa[k]; let j = JSON.stringify(mapa); while (j.length > 3800) { const najst = Object.entries(mapa).sort((a, b) => a[1] - b[1])[0]; delete mapa[najst[0]]; j = JSON.stringify(mapa); } return j; };
    if (JSON.stringify(grafCzasy) !== grafCzasyPrzed) s.r.ustawMeta(GRAF_CZASY, przytnij(grafCzasy));
    if (JSON.stringify(grafGCzasy) !== grafGCzasyPrzed) s.r.ustawMeta(GRAF_G_CZASY, przytnij(grafGCzasy));

    wynik.stan = wynik.luki.length ? 'czesciowe' : 'ok';
    wynik.luki = czysc(wynik.luki);
    const grafZdanie = graf && graf.repo.size ? `; GraphQL (${graf.repo.size} repozytoriów: PR-y, CI głowy, języki, głowa${szczegoly.size ? `; szczegóły gałęzi ${szczegoly.size} repozytoriów` : ''})` : '';
    await zapiszMiare({ wartosc: s.ile({ rodzaj: 'repo/1' }), stan_na: iso, zrodlo: `${ZR_API} (users/${owner}/repos oraz repos/${owner}/<repo>/branches); z tokenem: ${token ? 'tak' : 'nie'}; obejście: ${wynik.stan}; luki: ${opisLuk(wynik.luki)}${grafZdanie}${plikOk ? `; ${ZR_PLIK} (stan na ${plik.zebrane}) dołożył rodziny, tożsamość, ładne nazwy, życie, stos i commity` : ''}` });
    zapamietajProbe(wynik.stan);
    return zakoncz();
  } catch (e) {
    wynik.luki.push({ gdzie: 'obserwator', blad: 'obejście przerwane: ' + krotko(e) });
    if (wynik.stan === 'ok') wynik.stan = 'czesciowe';
    wynik.luki = czysc(wynik.luki);
    try { zapamietajProbe('przerwane'); } catch { /* ślad próby to wygoda; jego brak nie może zasłonić właściwego błędu */ }
    return zakoncz();
  }

  // Miara to jedna rzecz zmieniana raz na obejście. `nowa` null znaczy: tylko dopisz zdanie o nieudanej próbie,
  // nie ruszając liczby ani chwili ostatniego dobrego obejścia (a bez żadnego dobrego nie zakładaj miary: zero byłoby kłamstwem).
  async function zapiszMiare(nowa, zdanieProby = null) {
    const stara = s.spis({ rodzaj: 'miara/1', gdzie: { nazwa: MIARA }, odlozone: 'razem', limit: 1 })[0] || null;
    if (!nowa && !stara) return;
    const cechy = nowa
      ? { nazwa: MIARA, ...nowa }
      : { ...stara.cechy, zrodlo: String(stara.cechy.zrodlo || '').split(' Ostatnia próba')[0] + ' ' + zdanieProby };
    if (stara && ['wartosc', 'stan_na', 'zrodlo'].every((k) => stara.cechy[k] === cechy[k])) return;
    const op = `obs-m-${await odcisk([cechy.wartosc, cechy.stan_na, cechy.zrodlo])}-${stara ? stara.wersja : 0}`;
    const obszar = s.r.meta('obszar_fakty');
    const w = await s.ruch(OBSERWATOR, { op, co: 'poloz', rodzaj: 'miara/1', cechy, ...(stara ? { rzecz: stara.id, wersja: stara.wersja } : { obszar }) }, { slad: 'obserwator' });
    if (!w.ok) wynik.luki.push({ gdzie: 'miara', blad: String(w.blad || '').slice(0, 200), status: w.status });
  }

  function zapamietajProbe(stan) {
    s.r.ustawMeta(PROBA, JSON.stringify({ czas: iso, stan, zrodlo: wynik.zrodlo, luki: opisLuk(wynik.luki), zmienione: wynik.zmienione + wynik.odlozone, ...(wierszeNaStarcie ? { wiersze: wiersze() } : {}), ...(wynik.pr ? { pr: { zapytan: wynik.pr.zapytan ?? 0, opisow: wynik.pr.opisow ?? 0, czeka: wynik.pr.czeka ?? 0, luki: (wynik.pr.luki || []).length } } : {}) }));
  }
}
