// Dane Jaskini z domu: styk twarzy i fundamentu (Opus Code, 8 XII 2026 wieczorem).
//
// Po co. Twarz pod /jaskinia/ (okna starej Jaskini) czyta jeden dokument w kształcie `dane/library.json` starej. Do 8 XII
// ściągała go sama ze strony starej (github.io) i dokładała do niego kilka liczb z Miejsca. Jozz 8 XII 18:12: twarz bez
// fundamentu i fundament bez twarzy są dla niego tak samo bezużyteczne, „musi być na raz”. Od teraz dokument składa dom:
// twarz pyta tylko dom (GET ADRES_JASKINI), a dom bierze to, co ma sam, i to, co jeszcze dziedziczy po starej.
//
// Co jest czyje (pochodzenie każdej części idzie w `estate.zrodla`, a twarz mówi to w „O danych”):
//   - ostatni pełny plik faktów starej dom trzyma u siebie (obserwator zapisuje go przy każdej jego zmianie), więc twarz nie
//     potrzebuje już strony starej, a gdyby stara zgasła, dom dalej ma jej ostatni stan;
//   - na to idzie to, co dom wie sam i świeżej: rzeczy repo/1 (zasada łączenia ta sama co w twarzy do dziś: twarz/dane-starej.mjs,
//     zlozDane, żeby dom nie liczył inaczej niż ona), identyfikatory rzeczy do słów właściciela i numer ostatniego aktu;
//   - commity, dni i godziny liczone przez sam dom z GitHuba (pępowina, część 2) dochodzą tą samą drogą, bez zmiany w twarzy.
// Czytanie jest otwarte jak reszta domu (gość widzi to samo co twarz), a rzeczy czyta się okularami gościa.

import { czytajOgon } from '../public/adres-rzeczy.mjs';
import { zlozDane, idyRepo, przeliczCalosc } from '../twarz/dane-starej.mjs';
import { agreguj, liczbyZDomu, KLUCZ_ZNAKU } from './commity.mjs';
import { KLUCZ_GRAF_CZASY, SWIEZY_GRAF_MS } from './graf.mjs';
import { KLUCZ_PR, KLUCZ_PR_ZNAK, listyDlaTwarzy } from './pr-lista.mjs';
import { wersjeDlaTwarzy, uwagiWersji, RODZAJ_WERSJI } from './wersje.mjs';

export const ADRES_JASKINI = '/api/srodowisko/jaskinia';
// przedrostek „pochodne:” nie idzie do wywozu Miejsca (miejsce.mjs, eksport): to lustro pliku starej, obserwator przynosi je od nowa
export const KLUCZ_PLIKU = 'pochodne:jaskinia:plik';
const KLUCZ_GRA_KODU = 'jaskinia:gra-kodu'; // { <zapis kodu>: <id gry>, albo doba, w której nikt go nie miał }
export const KLUCZ_PLIKU_CZAS = 'pochodne:jaskinia:plik:zebrane';
// Chwila, w której dom ostatnio potwierdził z GitHuba, że commity, gałęzie i głowy są takie, jakie ma (rzut oka albo pełne
// obejście bez luk; miejsce-do.mjs). Pasek twarzy mówi z niej wiek danych, a nie z chwili ostatniej zmiany (A1, 10 XII 2026).
export const KLUCZ_SPRAWDZONE = 'pochodne:jaskinia:sprawdzone';
const NAJWIEKSZY_PLIK = 8 * 1024 * 1024;

// Obserwator zapisuje plik faktów starej, tak jak przyszedł, gdy różni się czasem od tego, który dom już ma: jeden wiersz bazy
// na zmianę pliku (co kilka godzin), a nie na każde obejście. Także STARSZY: plik to lustro, nie fakt, a cofnięcie starej (jej
// maszyna czasu albo ręczne przywrócenie) ma dojść do domu, inaczej dom podawałby to, co stara właśnie wycofała (atak 8 XII, C1).
// Zwraca true, gdy zapisał.
export function zapamietajPlik(rdzen, { napis, zebrane } = {}) {
  if (!rdzen || typeof napis !== 'string' || !napis || napis.length > NAJWIEKSZY_PLIK || typeof zebrane !== 'string' || !zebrane) return false;
  const byl = rdzen.meta(KLUCZ_PLIKU_CZAS);
  if (byl === zebrane) return false;
  rdzen.ustawMeta(KLUCZ_PLIKU, napis);
  rdzen.ustawMeta(KLUCZ_PLIKU_CZAS, zebrane);
  return true;
}

// Pola rekordu repozytorium, które dom liczy sam (commity.mjs: agreguj), w kształcie pliku starej.
export const POLA_WLASNE = ['commits', 'merges', 'first_ts', 'last_ts', 'active_days', 'days', 'hours', 'weekdays', 'authors', 'coauthors', 'max_day'];

// Złożenie dokumentu z obiektu pliku, rzeczy repo/1 i liczb policzonych przez dom (czyste: bez bazy i bez sieci;
// sprawdzian: jaskinia-dane.test.mjs). `wlasne`: Map(nazwa repo -> liczby z commity.mjs) albo null.
// Wiek, ciepło, feniks i życie repozytorium (A1, 10 XII 2026). Stara liczyła je od chwili swojego pliku (build.py: heat_level,
// feniks = wiek do 14 dni; findings.py: life_of), więc gdy dom znał już świeży commit, karta mówiła „5 min temu” obok
// „stygnące” (scena lokalna 10 XII 04:52). Dom liczy je tymi samymi regułami od chwili danych: najpóźniejszej z chwili pliku,
// chwili własnego liczenia i ostatniego potwierdzenia z GitHuba (`chwila`) w momencie składania; składanie co najmniej co godzinę.
export function poziomCiepla(wiek) {
  if (wiek == null) return -1;
  for (const [poziom, granica] of [[5, 1], [4, 3], [3, 7], [2, 14], [1, 30]]) if (wiek <= granica) return poziom;
  return 0;
}
export function zycieRepo(wiek, puste, faza) {
  if (puste) return 'puste';
  if (faza === 'zakończone') return 'zakończone';
  if (faza === 'wstrzymane') return 'wstrzymane';
  if (wiek == null) return 'puste';
  if (wiek <= 7) return 'żywe';
  if (wiek <= 30) return 'stygnące';
  return 'uśpione';
}

// Pola, które dom zna sam z GitHuba, zastępują wartości z pliku starej (A1, grupa 1, 10 XII 2026). Każda grupa ma swój dowód:
//   - lista repozytoriów API (REST users/<właściciel>/repos przy każdym pełnym obejściu): nazwa, adres, prywatność, opis,
//     założone, ostatni push, gałąź domyślna. Z domu, gdy rzecz repo/1 przyszła z API (`zrodlo_faktow` zaczyna się od „GitHub
//     API”). Rzecz z samego pliku (obejście bez API) zostaje plikiem;
//   - GraphQL (głowa, pustość, języki, CI gałęzi domyślnej, liczby PR, czy GitHub odpowiedział, jego luki i chwila odczytu): z domu,
//     gdy rzecz przyszła z API, a GraphQL potwierdził repozytorium pełną odpowiedzią w ostatnich 6 godzinach (`potwierdzone`, ms,
//     z meta obserwatora). To te same 6 godzin, przez które obserwator trzyma te fakty przed plikiem; po dłuższej ciszy wartości
//     i ich pochodzenie wracają do pliku, a „O danych” mówi to wprost. Warunek API jest potrzebny, bo obejście z samego pliku
//     (API nie odpowiada) nadpisuje rzecz starszą niż plik wartościami z pliku, a potwierdzenie GraphQL zostaje wtedy świeże.
// Kształty jak w pliku starej, z trzema różnicami zapisanymi w docs/dane-jaskini.md: głowa ma 7 znaków jak w całym domu (plik: 40),
// udziały języków mają dwa miejsca po przecinku (plik: trzy), a CI gałęzi domyślnej to najgorszy z najnowszych przebiegów każdego
// przepływu na najnowszym z sześciu ostatnich commitów, który ma przebieg (plik: najnowszy przebieg na tej gałęzi w ostatnich
// stu przebiegach repozytorium). Czyste: `zb` to zbiór pól tego repozytorium, które policzył dom.
export const ZRODLO_API = 'GitHub API';
// `listy` (A1 grupa 2): { open_list, first, issues } z pamięci domu (pr-lista.mjs), pod tym samym warunkiem co reszta GraphQL.
export function polaZGitHuba(r, c, { potwierdzone = null, zb, listy = null }) {
  if (!r || !c || !zb) return;
  const zApi = String(c.zrodlo_faktow || '').startsWith(ZRODLO_API);
  if (zApi) {
    if (typeof c.nazwa === 'string' && c.nazwa) { r.name = c.nazwa; zb.add('name'); }
    if (typeof c.adres === 'string' && c.adres) { r.url = c.adres; zb.add('url'); }
    // lista API to lista repozytoriów publicznych (fakty.mjs pomija prywatne), więc rzecz z niej jest publiczna
    r.private = false; zb.add('private');
    r.desc = typeof c.opis === 'string' && c.opis ? c.opis : null; zb.add('desc');
    if (typeof c.utworzone === 'string') { r.created = c.utworzone; zb.add('created'); }
    if (typeof c.ostatni_push === 'string') { r.pushed = c.ostatni_push; zb.add('pushed'); }
    if (typeof c.domyslna_nazwa === 'string' && c.domyslna_nazwa) { r.default = c.domyslna_nazwa; zb.add('default'); }
  }
  if (zApi && Number.isFinite(potwierdzone)) {
    // pełna odpowiedź bez głowy to repozytorium bez commitów (graf.mjs: defaultBranchRef null), a nie niewiedza
    r.head_sha = typeof c.head_sha === 'string' && c.head_sha ? c.head_sha : null;
    r.empty = !r.head_sha;
    r.langs = Array.isArray(c.jezyki) ? c.jezyki.filter((j) => Array.isArray(j) && typeof j[0] === 'string').map((j) => [j[0], j[1]]) : [];
    const ci = c.ci && typeof c.ci === 'object' && typeof c.ci.stan === 'string' ? c.ci : null;
    r.ci = { ...(r.ci && typeof r.ci === 'object' ? r.ci : {}),
      def: ci ? { c: ci.stan, t: ci.dzien || null, name: ci.przeplyw || null, ...(ci.adres ? { url: ci.adres } : {}), ...(ci.commit ? { sha: ci.commit } : {}) } : null };
    r.api = true;
    r.api_gaps = [];
    r.api_fetched = new Date(potwierdzone).toISOString().replace(/\.\d{3}Z$/, 'Z');
    for (const p of ['head_sha', 'empty', 'langs', 'ci.def', 'api', 'api_gaps', 'api_fetched']) zb.add(p);
    const pr = c.pr_liczby;
    if (pr && typeof pr === 'object' && Number.isSafeInteger(pr.razem)) {
      r.prs = { ...(r.prs && typeof r.prs === 'object' ? r.prs : {}), total: pr.razem, open: pr.otwarte, draft: pr.szkice, merged: pr.scalone, closed: pr.zamkniete };
      zb.add('prs.liczby');
    }
    if (listy && Array.isArray(listy.open_list)) {
      r.prs = { ...(r.prs && typeof r.prs === 'object' ? r.prs : {}), open_list: listy.open_list, first: listy.first ?? null };
      r.issues = Array.isArray(listy.issues) ? listy.issues : [];
      for (const p of ['prs.open_list', 'prs.first', 'issues']) zb.add(p);
    }
  }
  // repozytorium bez commitów nie ma gałęzi domyślnej, choć API podaje jej nazwę („main”); stara pisze wtedy null
  if (r.empty === true && r.default != null) {
    r.default = null;
    if (zb.has('empty')) zb.add('default'); else zb.delete('default');
  }
}

// Projekt bez repozytorium (15 XII 2026). Jozz 16 XI o rodzeniu nowych projektów razem z Jaskinią: „To jest dla mnie w chuj ważne!”,
// a 15 XII 17:23: kujemy ją po to, żeby światy budować „własnie w jaskini”. Do dziś twarz znała tylko repozytoria, więc
// pomysł nie miał w niej gdzie stanąć. Stara ma już na to kształt: puste repozytorium MinecraftLike, opisane jako „miejsce zostawione
// na pomysł”. Dom daje w tym samym kształcie każdą rzecz projekt/1, którą położył właściciel (sam albo przyjmując propozycję), więc
// projekt staje między innymi we wszystkich oknach. Rzecz agenta położona w Nowym nie wchodzi między jego projekty bez jego ręki.
// `projekt` w rekordzie to identyfikator rzeczy w domu; po nim twarz wie, że tu nie ma GitHuba.
const slimak = (s) => String(s).replace(/[łŁ]/g, (z) => (z === 'ł' ? 'l' : 'L')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60);
export const RODZINA_NOWYCH = 'nowe';
//
// „Zagraj” może prowadzić na stronę albo do rzeczy z tego domu (link …/rzecz/<nazwa>-<id>, 24 XII 2026): do gry albo do pracy, w której się gra. Właściciel przyjmuje
// wtedy grę raz, a nie każdą jej wersję: „Zagraj” otwiera najnowszą, a praca jest wspólnym światem wszystkich okien. Rzecz musi widzieć gość, bo ten dokument czyta każdy.
// Link z numerem wersji (@…) prowadzi do tej jednej, zamrożonej: ma stronę, ale nie jest żywą grą.
// Karta sprzed 24 XII wskazuje sam zapis kodu (…/gosc/<zapis>). Jozz, 25 XII, przy Coopege: „nie potrafię tego zlokalizowac, nie ma tego”. Jego kafel włączał kod z 16 XII,
// a suwaki miała ta sama gra osiem dni później. Taki adres jest więc grą, do której ten kod należy (graKodu), i otwiera jej dzisiejszą wersję.
export function graZDomu(zagraj, widok, graKodu = () => null) { // undefined: to zwykły adres; null: link do rzeczy, w którą gość nie zagra
  let u; try { u = new URL(zagraj); } catch { return undefined; } const dawny = !u.search && !u.hash && /^\/gosc\/([0-9a-f]{64})\/?$/.exec(u.pathname);
  if (dawny) { const id = graKodu(dawny[1]), x = id && widok.rzecz(id); return x && !x.odlozone && x.rodzaj === 'gosc/1' && /^[0-9a-f]{64}$/.test(x.cechy.kod || '') ? { gra: x, swiat: null, strona: u.origin + '/gosc/' + x.cechy.kod } : undefined; }
  const l = u.pathname.startsWith('/rzecz/') ? czytajOgon(u.pathname.slice(7)) : null; if (!l) return undefined;
  const jest = (id) => { const x = widok.rzecz(id); return x && !x.odlozone ? x : null; }, x = jest(l.id), swiat = x && x.rodzaj === 'siedlisko/1' ? x : null, gra = swiat ? jest(l.okno || String(swiat.cechy.gosc || '')) : x;
  const kod = !gra || gra.rodzaj !== 'gosc/1' ? null : l.wersja && !swiat ? ((widok.wersja(gra.id, l.wersja) || {}).cechy || {}).kod : gra.cechy.kod; if (!/^[0-9a-f]{64}$/.test(kod || '')) return null;
  return { ...(l.wersja && !swiat ? {} : { gra, swiat }), strona: u.origin + '/gosc/' + kod };
}
const WARSZAWA = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', hourCycle: 'h23' }), strefaWarszawy = (ms) => ((Number(WARSZAWA.format(ms)) - new Date(ms).getUTCHours() + 24) % 24) * 60;
export function rekordProjektu(p, { zajete = new Set(), rodziny = new Set() } = {}) {
  const c = (p && p.cechy) || {}, nazwa = String(c.nazwa || '').trim().slice(0, 80);
  if (!p || p.rodzaj !== 'projekt/1' || p.odlozone || !nazwa || typeof p.id !== 'string') return null;
  // „constructor”, „toString”, „__proto__”: te klucze ma każdy obiekt JS, więc twarz brała odłożony projekt o takiej nazwie za
  // istniejący i nie wstawała przy żadnym następnym otwarciu (atak z 16 XII 2026)
  const slim = slimak(nazwa) || 'projekt-' + p.id.slice(0, 6), podstawa = slim in {} ? slim + '-projekt' : slim;
  let name = podstawa;
  for (let i = 2; zajete.has(name); i++) name = podstawa + '-' + i;
  const opis = typeof c.opis === 'string' && c.opis.trim() ? c.opis.trim() : null;
  return { name, short: nazwa, family: typeof c.rodzina === 'string' && rodziny.has(c.rodzina) ? c.rodzina : rodziny.has(RODZINA_NOWYCH) ? RODZINA_NOWYCH : null,
    projekt: p.id, private: false, desc: opis, identity: opis || 'Nowy projekt, jeszcze bez opisu.', stated: [], readme: { lead: null }, url: null,
    pages: typeof c.zagraj === 'string' ? c.zagraj : null, tab: false, wejscie: null, created: p.utworzono || null, pushed: null, default: null, empty: true,
    last_ts: null, age: null, heat: -1, feniks: false, commits: 0, merges: 0, first_ts: null, active_days: 0, days: {}, hours: null, weekdays: null,
    authors: null, coauthors: null, max_day: null, branches: [], alias_groups: [], stems: [], mix: { aktywne: 0, swieze: 0, stare: 0, wchloniete: 0, domyslna: 0 },
    prs: { total: 0, open: 0, draft: 0, merged: 0, closed: 0, first: null, open_list: [] }, ci: { runs: 0, def: null, any: null }, issues: [],
    api: true, api_gaps: [], api_fetched: null, tree: { files: null, md: null, dated_md: null, code_kb: null, md_kb: null, workflows: null, root_index_html: null, big_files: [] },
    state: null, head_sha: null, stack: [], langs: [], docs: [], pkg: null, lessons_out: [], lessons_in: [], life: 'puste', findings: [], score: 0, ...(p.gra ? { ...p.gra, empty: false } : {}) };
}

export function zlozWidok(plik, rzeczyRepo = [], { akt = null, wlasne = null, chwila = null, graf = null, projekty = [], wersje = null, uwagi = null } = {}) {
  const zywe = (Array.isArray(rzeczyRepo) ? rzeczyRepo : []).filter((r) => r && r.rodzaj === 'repo/1' && !r.odlozone && r.cechy);
  // wpis pliku, który nie jest repozytorium ani rodziną (np. null), odpada tu, a nie wywraca każde żądanie (atak 8 XII, J3)
  const czysty = { ...plik, repos: (plik.repos || []).filter((r) => r && typeof r === 'object' && typeof r.name === 'string'), families: (Array.isArray(plik.families) ? plik.families : []).filter((f) => f && typeof f === 'object') };
  const zDomu = new Map();
  const dane = zlozDane(czysty, zywe.map((r) => r.cechy), { zDomu });
  dane.estate.zrodla.repo_id = idyRepo(zywe);
  if (Number.isSafeInteger(akt) && akt >= 0) dane.estate.zrodla.akt = akt;
  dane.estate.zrodla.zlozone = 'dom';
  // Liczby policzone przez dom zastępują liczby z pliku: to te same znaczenia (sprawdzone pole po polu na prawdziwym pliku,
  // 8 XII: 28 z 29 repozytoriów bez żadnej różnicy, 29. to puste repozytorium, którego dom nie rusza), tylko świeże.
  // Sumy całości i rodzin liczą się od nowa tą samą funkcją co w twarzy, a chwila danych to czas ostatniego liczenia domu.
  if (wlasne && wlasne.size) {
    let ile = 0, najnowsze = 0;
    for (const r of dane.repos || []) {
      const w = wlasne.get(r.name);
      if (!w) continue;
      for (const p of POLA_WLASNE) r[p] = w[p];
      const zb = zDomu.get(r.name) || new Set();
      for (const p of POLA_WLASNE) zb.add(p);
      zDomu.set(r.name, zb);
      ile++;
      const t = Date.parse(w.stan_na || '');
      if (Number.isFinite(t) && t > najnowsze) najnowsze = t;
    }
    if (ile) {
      przeliczCalosc(dane);
      // „O danych” twarzy czyta, w ilu repozytoriach dom dał świeższe commity niż plik: liczymy to PO podmianie (atak 8 XII, Z1)
      const zPliku = new Map(czysty.repos.map((r) => [r.name, r]));
      dane.estate.zrodla.repo_z_nowszymi_commitami = (dane.repos || []).filter((r) => { const q = zPliku.get(r.name); return q && (r.commits !== q.commits || JSON.stringify(r.days) !== JSON.stringify(q.days)); }).length;
      dane.estate.zrodla.wlasne = { repo: ile, z: (dane.repos || []).length, stan_na: najnowsze ? new Date(najnowsze).toISOString() : null, pola: POLA_WLASNE };
      const tP = Math.floor(najnowsze / 1000);
      if (tP > (dane.estate.generated_ts || 0)) dane.estate.generated_ts = tP;
    }
  }
  // Pola z GitHuba, które dom już zna (polaZGitHuba wyżej). `graf`: { czasy: {pełna nazwa: ms potwierdzenia GraphQL}, teraz: ms, pr: Map(pełna nazwa -> listy PR i zgłoszeń) }.
  let prDom = 0, prRazem = 0;
  if (graf) {
    const czasy = graf.czasy && typeof graf.czasy === 'object' && !Array.isArray(graf.czasy) ? graf.czasy : {};
    const teraz = Number.isFinite(graf.teraz) ? graf.teraz : null;
    const wgNazwy = new Map(zywe.filter((x) => typeof x.cechy.nazwa === 'string').map((x) => [x.cechy.nazwa, x.cechy]));
    for (const r of dane.repos || []) {
      const c = wgNazwy.get(r.name);
      if (!c) continue;
      const t = typeof c.pelna_nazwa === 'string' ? czasy[c.pelna_nazwa] : null;
      const potwierdzone = teraz != null && Number.isFinite(t) && teraz - t < SWIEZY_GRAF_MS ? t : null;
      const zb = zDomu.get(r.name) || new Set();
      const listy = graf.pr instanceof Map && typeof c.pelna_nazwa === 'string' ? graf.pr.get(c.pelna_nazwa) || null : null;
      polaZGitHuba(r, c, { potwierdzone, zb, listy });
      zDomu.set(r.name, zb);
    }
    // sumy całości (PR-y, commity rodzin) od nowa z pól, które właśnie przyszły z domu
    przeliczCalosc(dane);
  }
  // Wersje do zagrania (N5, 11 XII 2026, wersje.mjs): rzeczy wersja/1 przy swoim repozytorium, od najnowszej. Pole jest
  // tylko w repozytoriach, które mają choć jedną wersję; twarz bez niego gra jak dotąd (r.pages).
  if (wersje instanceof Map && wersje.size) {
    const wgId = new Map(zywe.filter((x) => typeof x.cechy.nazwa === 'string').map((x) => [x.id, x.cechy.nazwa]));
    const wgNazwy = new Map();
    for (const [id, lista] of wersje) { const n = wgId.get(id); if (n) wgNazwy.set(n, lista); }
    for (const r of dane.repos || []) {
      const lista = wgNazwy.get(r.name);
      if (!lista || !(lista.length || (lista.odlozone || []).length)) continue;
      r.wersje = [...lista];
      if (lista.odlozone && lista.odlozone.length) r.wersje_odlozone = lista.odlozone; // schowana wersja nie znika z karty po cichu
      const zb = zDomu.get(r.name) || new Set();
      zb.add('wersje');
      zDomu.set(r.name, zb);
    }
  }
  // źródło wersji, którego dom nie czytał (adres spoza listy, zmienione nie ręką właściciela, wskaźnik nie odpowiada): powód
  // stoi przy repozytorium, żeby przycięcie nie było ciche (twarz pokazuje go pod rzędem wersji)
  if (uwagi instanceof Map && uwagi.size) {
    const wgPelnej = new Map(zywe.filter((x) => typeof x.cechy.pelna_nazwa === 'string').map((x) => [x.cechy.nazwa, x.cechy.pelna_nazwa.toLowerCase()]));
    for (const r of dane.repos || []) { const u = uwagi.get(wgPelnej.get(r.name)); if (u) r.wersje_uwaga = u; }
  }
  for (const r of dane.repos || []) {
    if (!r.prs || typeof r.prs !== 'object') continue;
    prRazem++;
    if ((zDomu.get(r.name) || new Set()).has('prs.liczby')) prDom++;
  }
  const T = Math.max(Number.isFinite(dane.estate.generated_ts) ? dane.estate.generated_ts : 0, Number.isFinite(chwila) ? Math.floor(chwila / 1000) : 0);
  if (T > 0) {
    let feniks = 0;
    for (const r of dane.repos || []) {
      const lt = Number.isFinite(r.last_ts) ? r.last_ts : null;
      const wiek = lt ? Math.round(((T - lt) / 86400) * 100) / 100 : null;
      r.age = wiek;
      r.heat = poziomCiepla(wiek);
      r.feniks = wiek != null && wiek <= 14;
      r.life = zycieRepo(wiek, !!r.empty, r.state && r.state.phase);
      if (r.feniks) feniks++;
      const zb = zDomu.get(r.name) || new Set();
      for (const p of ['age', 'heat', 'feniks', 'life']) zb.add(p);
      zDomu.set(r.name, zb);
    }
    if (dane.estate.totals) dane.estate.totals.feniks = feniks;
  }
  // projekty bez repozytorium na końcu: nie mają commitów, więc nie ruszają żadnej sumy policzonej wyżej
  const rodziny = new Map((Array.isArray(dane.families) ? dane.families : []).filter((f) => typeof f.id === 'string').map((f) => [f.id, f]));
  const zajete = new Set((dane.repos || []).map((r) => r.name));
  for (const p of [...(Array.isArray(projekty) ? projekty : [])].filter(Boolean).sort((a, b) => (String(a.utworzono) < String(b.utworzono) ? -1 : 1))) {
    const r = rekordProjektu(p, { zajete, rodziny });
    if (!r) continue;
    zajete.add(r.name);
    dane.repos.push(r);
    dane.estate.zrodla.repo_id[r.name] = p.id;
    const f = rodziny.get(r.family);
    if (f) f.repos = [...(Array.isArray(f.repos) ? f.repos : []), r.name];
    zDomu.set(r.name, new Set(POLA_REPO.map(([klucz]) => klucz)));
  }
  dane.estate.zrodla.pola = pochodzeniePol(dane, zDomu, { calosc: !!(wlasne && wlasne.size), chwila: T > 0, pr: prRazem > 0 && prDom === prRazem });
  return dane;
}

// Pochodzenie pól dokumentu (A1, 10 XII 2026). Fable poprosił: każde pole ma liczyć dom sam, a plik starej przestać być
// potrzebny; zanim to się stanie, dom mówi wprost, które pole skąd jest, żeby nic nie wypadło ani nie udawało świeżości po cichu.
// Pola rekordu repozytorium w kolejności, w jakiej twarz je pokazuje, z polską nazwą. `dom`: w ilu repozytoriach wartość
// policzył dom (z GitHuba albo ze swoich rzeczy), `plik`: w ilu przyszła z pliku starej. Lista dla ludzi: docs/dane-jaskini.md.
export const POLA_REPO = [
  ['commits', 'liczba commitów'], ['merges', 'scalenia'], ['first_ts', 'pierwszy commit'], ['last_ts', 'ostatni commit'],
  ['active_days', 'dni z commitami'], ['days', 'commity dzień po dniu'], ['hours', 'godziny pracy'], ['weekdays', 'dni tygodnia'],
  ['authors', 'autorzy'], ['coauthors', 'współautorzy'], ['max_day', 'rekord dnia'],
  ['prs.liczby', 'liczby PR'], ['prs.open_list', 'otwarte PR z tytułami'], ['prs.first', 'pierwszy PR'],
  ['name', 'nazwa'], ['short', 'krótka nazwa'], ['family', 'rodzina'], ['private', 'prywatność'], ['desc', 'opis'],
  ['identity', 'tożsamość'], ['stated', 'ustalenia właściciela'], ['url', 'adres na GitHubie'], ['pages', 'strona gry'],
  ['tab', 'gra tylko w karcie'], ['wejscie', 'sprawdzone wejście do gry'], ['zagraj', 'sprawdzenie strony gry'], ['wersje', 'wersje do zagrania'],
  ['created', 'założone'], ['pushed', 'ostatni push'], ['default', 'gałąź domyślna'], ['empty', 'puste'], ['head_sha', 'głowa'],
  ['age', 'wiek'], ['heat', 'ciepło'], ['feniks', 'feniks'], ['life', 'życie'],
  ['branches', 'gałęzie'], ['alias_groups', 'aliasy gałęzi'], ['stems', 'rdzenie gałęzi'], ['mix', 'przekrój gałęzi'],
  ['ci.def', 'CI gałęzi domyślnej'], ['ci.runs', 'przebiegi CI (liczba i ostatni na dowolnej gałęzi)'], ['issues', 'otwarte zgłoszenia'], ['api', 'czy GitHub odpowiedział'], ['api_gaps', 'luki GitHuba'], ['api_fetched', 'chwila odczytu GitHuba'],
  ['readme', 'README'], ['docs', 'dokumenty wejścia'], ['tree', 'drzewo plików'], ['state', 'notatka stanu'], ['stack', 'stos'],
  ['langs', 'języki'], ['pkg', 'package.json'], ['lessons_out', 'lekcje oddane'], ['lessons_in', 'lekcje przyjęte'],
  ['findings', 'znaleziska'], ['score', 'ocena'],
];
// Części dokumentu poza rekordami repozytoriów: dom przelicza je z pól repo, gdy liczy commity sam (przeliczCalosc), reszta z pliku.
export const POLA_CALOSCI = [
  ['estate.totals.commits', 'suma commitów', true], ['estate.totals.active_days', 'dni z commitami (całość)', true],
  ['estate.totals.busiest_day', 'rekord dnia (całość)', true], ['estate.estate_days', 'commity całości dzień po dniu', true],
  ['families.commits', 'commity i ostatnia praca rodzin', true],
  ['estate.totals.feniks', 'feniks (całość)', null], ['estate.totals.prs', 'sumy PR (całość)', 'pr'], ['estate.totals.reszta', 'pozostałe sumy (gałęzie, przebiegi CI, strony)', false], ['estate.account', 'konto', false],
  ['estate.coverage', 'pokrycie', false], ['estate.changes', 'zmiany od poprzedniego pliku', false],
  ['estate.gh_collected_ts', 'chwila odczytu GitHuba', false], ['families', 'rodziny (skład, nazwy, pytania)', false],
  ['prolog', 'prolog', false], ['laws', 'prawa', false], ['dna', 'DNA', false], ['lessons', 'lekcje', false], ['methods', 'metody', false],
  ['cases', 'przypadki', false], ['ledger', 'kronika', false], ['open', 'otwarte sprawy', false], ['estate_stated', 'ustalenia całości', false],
];

// `zDomuGdyLiczy`: true, gdy część przelicza się z commitów domu; null, gdy dom liczy ją zawsze, kiedy zna chwilę danych (`chwila`);
// 'pr', gdy liczby PR wszystkich repozytoriów są z domu (`pr`): suma części z pliku byłaby w połowie z pliku, więc mówi „plik”.
export function pochodzeniePol(dane, zDomu, { calosc = false, chwila = false, pr = false } = {}) {
  const repos = Array.isArray(dane.repos) ? dane.repos : [];
  const repo = {};
  for (const [klucz, nazwa] of POLA_REPO) {
    const gora = klucz.split('.')[0];
    let dom = 0, plik = 0;
    for (const r of repos) {
      if (!(gora in r)) continue;
      const zb = zDomu.get(r.name);
      if (zb && zb.has(klucz)) dom++; else plik++;
    }
    if (dom || plik) repo[klucz] = { nazwa, dom, plik };
  }
  const reszta = {};
  for (const [klucz, nazwa, zDomuGdyLiczy] of POLA_CALOSCI) reszta[klucz] = { nazwa, skad: (zDomuGdyLiczy === true && calosc) || (zDomuGdyLiczy === null && chwila) || (zDomuGdyLiczy === 'pr' && pr) ? 'dom' : 'plik' };
  return { repo, calosc: reszta, repozytoriow: repos.length };
}

// Odcisk treści dokumentu (FNV-1a w dwóch pasach po 32 bity): ten sam dokument daje ten sam odcisk. Dom wysyła go dzwonkiem
// do otwartych stron, a strona czyta dokument od nowa tylko wtedy, gdy odcisk jest inny niż ten, który ma (A1, 10 XII 2026).
export function odciskTresci(tekst) {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x5bd1e995);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

// Cztery wartości zmieniają się częściej niż treść: numer ostatniego aktu (każdy ruch w domu, także w obszarze, którego gość nie
// widzi), chwila potwierdzenia z GitHuba (co rzut oka), chwila danych, która z niej wynika, i sam odcisk. Dokument składa się
// raz na zmianę treści z miejscami zastępczymi, a każda odpowiedź tylko wstawia w nie bieżące wartości. Dzięki temu odcisk
// liczy się z samej treści: ruch w zamkniętym obszarze nie zmienia go, więc dzwonek nie mówi gościowi, że coś się tam działo.
const ZASTEPCZE = { akt: '\u0000akt\u0000', sprawdzone: '\u0000sprawdzone\u0000', ts: '\u0000ts\u0000', odcisk: '\u0000odcisk\u0000' };
function wstaw(tekst, wartosci) {
  let t = tekst;
  for (const [k, v] of Object.entries(wartosci)) {
    const znak = JSON.stringify(ZASTEPCZE[k]);
    const i = t.indexOf(znak);
    if (i >= 0) t = t.slice(0, i) + JSON.stringify(v ?? null) + t.slice(i + znak.length);
  }
  return t;
}

// Pamięć w instancji obiektu Miejsca: plik parsujemy raz na jego wersję, a dokument składamy raz na akt. Kolejne otwarcia
// strony w tej samej chwili domu kosztują jeden odczyt meta, bez czytania rzeczy.
/* Dokument projektów składa się z kilkuset wierszy, a do 25 XII 2026 składał się od nowa po każdym słowie w Rozmowie i co dwie minuty, bo obiekt budzi się do dzwonka z pustą pamięcią (ok. 470 do 990
   wierszy za każdym razem, z puli 5 mln na dobę). Tych rodzajów w dokumencie nie ma, więc ruch w nich go nie zmienia. Rodzaj spoza listy liczy się jako ważny. */
const POZA_DOKUMENTEM = ['slowo/1', 'stan-jaskini/1', 'okno/1', 'okno/2', 'miejsce/1', 'wiadomosc/1', 'potrzeba/1', 'prosba/1', 'propozycja/1', 'galaz/1', 'miara/1', 'pulpit/1', 'plik/1', 'chwila/1'];
const KLUCZ_ODCISKU = 'pochodne:jaskinia:odcisk'; // { klucz, akt, odcisk }: jaki dokument złożył się ostatnio i z czego, żeby dzwonek po obudzeniu nie składał go jeszcze raz

export class DaneJaskini {
  constructor(kod = '') { this.kod = String(kod || ''); this.akt = -1; this.klucz = null; this.zycia = new Map(); this.plik = null; this.plikCzas = null; this.tekst = null; this.znak = null; this.porazka = null; this.odcisk = null; this.ts = 0; this._sprawdzone = undefined; }

  _plik(rdzen) {
    const czas = rdzen.meta(KLUCZ_PLIKU_CZAS);
    if (!czas) return null;
    if (this.plikCzas !== czas || !this.plik) {
      let d = null;
      try { d = JSON.parse(rdzen.meta(KLUCZ_PLIKU) || 'null'); } catch { d = null; }
      if (!d || typeof d !== 'object' || !d.estate || !Array.isArray(d.repos)) return null;
      this.plik = d; this.plikCzas = czas; this.tekst = null; this.znak = null;
    }
    return this.plik;
  }

  // Chwila ostatniego potwierdzenia z GitHuba: z pamięci instancji, a po jej starcie raz z meta.
  sprawdzone(rdzen) {
    if (this._sprawdzone === undefined) { try { this._sprawdzone = rdzen.meta(KLUCZ_SPRAWDZONE) || null; } catch { this._sprawdzone = null; } }
    return this._sprawdzone;
  }

  // Dom potwierdził stan z GitHuba (miejsce-do.mjs): zapis w meta robi wołający, tu tylko pamięć dla następnych odpowiedzi.
  potwierdzone(iso) { this._sprawdzone = iso || null; }

  // Sam stan dla dzwonka (miejsce-do.mjs): { status, odcisk, sprawdzone } bez sklejania tekstu odpowiedzi.
  stan(rdzen, srod) {
    if (!this.tekst) {
      const z = this._zapamietany(rdzen), k = z && this._klucz(rdzen);
      if (k && z.klucz === k && !srod.ruszyloSie(z.akt, POZA_DOKUMENTEM)) return { status: 200, odcisk: z.odcisk, sprawdzone: this.sprawdzone(rdzen) };
    }
    const o = this._zloz(rdzen, srod);
    return o.status === 200 ? { status: 200, odcisk: this.odcisk, sprawdzone: this.sprawdzone(rdzen) } : o;
  }

  // { status, tekst, znak, odcisk, sprawdzone } albo { status, blad }
  odpowiedz(rdzen, srod) {
    const o = this._zloz(rdzen, srod);
    if (o.status !== 200) return o;
    const { akt, znak } = o;
    const sprawdzone = this.sprawdzone(rdzen);
    const ms = Date.parse(sprawdzone || '');
    // chwila danych: najpóźniejsza z chwili pliku, chwili liczenia domu i chwili potwierdzenia z GitHuba (od niej twarz liczy
    // „x temu”, koniec Statystyk i Pulsu, kolory ciepła)
    const ts = Math.max(this.ts, Number.isFinite(ms) ? Math.floor(ms / 1000) : 0);
    const tekst = wstaw(this.tekst, { akt: Number.isSafeInteger(akt) && akt >= 0 ? akt : null, sprawdzone, ts: ts || null, odcisk: this.odcisk });
    return { status: 200, tekst, znak, odcisk: this.odcisk, sprawdzone };
  }

  // Życie projektu bez repozytorium: zmiany jego gry policzone z dziennika domu tak samo jak commity (commity.mjs, agreguj), żeby projekt, nad którym
  // pracuje cała ekipa, nie stał między innymi jako pusty. Instancja pamięta, dokąd policzyła, więc następne złożenie czyta tylko nowe zmiany. Pamięta
  // też, przy jakich zamkniętych obszarach liczyła: gdy właściciel któryś zamknie albo otworzy, powody czyta od nowa. Nazwy ludzi bierze świeże za każdym razem.
  _zycieGry(srod, { gra, swiat }, teraz, imie) {
    const widok = srod.dla(null); let m = this.zycia.get(gra.id), nowe = widok.zmianyPo(gra.id, m ? m.akt : 0); if (m && m.zasieg !== nowe.zasieg) { m = null; nowe = widok.zmianyPo(gra.id, 0); }
    m ||= { akt: 0, zasieg: nowe.zasieg, a: [], c: [], ostatnie: [], kody: new Set() }; if (this.zycia.size > 200) this.zycia.clear(); this.zycia.set(gra.id, m);
    for (const z of nowe) {
      m.akt = z.akt; if (!m.a.includes(z.kto)) m.a.push(z.kto); const s = Math.floor(z.kiedy / 1000); m.c.push([String(z.akt).padStart(12, '0'), s, s, strefaWarszawy(z.kiedy), m.a.indexOf(z.kto), 1, []]);
      // zmieniona nazwa, przenosiny i powrót do dawnego kodu niosą ze sobą powód tamtej zmiany: mówi się go raz, przy tym, kto ją zrobił
      m.ostatnie = [{ kto: z.kto, ts: s, co: z.kod && m.kody.has(z.kod) ? '' : z.powod.slice(0, 240) }, ...m.ostatnie].slice(0, 8); if (z.kod) m.kody.add(z.kod);
    }
    const l = agreguj({ a: m.a.map(imie), c: m.c }), ruch = Math.max(l.last_ts || 0, swiat ? Math.floor(Date.parse(swiat.zmieniono) / 1000) || 0 : 0) || null, wiek = ruch ? Math.round(((teraz / 1000 - ruch) / 86400) * 100) / 100 : null;
    return { ...l, last_ts: ruch, age: wiek, heat: poziomCiepla(wiek), feniks: wiek != null && wiek <= 14, life: zycieRepo(wiek, false, null), ostatnie: m.ostatnie.map((z) => ({ ...z, kto: imie(z.kto) })),
      gra: { id: gra.id, nazwa: String(gra.cechy.nazwa || '').slice(0, 80) }, swiat: swiat ? { id: swiat.id, nazwa: String(swiat.cechy.nazwa || '').slice(0, 80) } : null };
  }

  // Czyj to kod, raz znalezione, nie zmienia się nigdy, więc zostaje w domu na stałe i kolejne złożenia nie czytają historii narzędzi. Gdy nie jest niczyj, pyta się raz na dobę.
  _graKodu(rdzen, srod, zapis, teraz) {
    let znane = null; try { znane = JSON.parse(rdzen.meta(KLUCZ_GRA_KODU) || '{}'); } catch { /* od nowa */ } if (!znane || typeof znane !== 'object' || Array.isArray(znane)) znane = {};
    const doba = Math.floor(teraz / 86400000), z = Object.hasOwn(znane, zapis) ? znane[zapis] : null; if (typeof z === 'string') return z; if (z === doba) return null;
    const id = srod.graKodu(zapis); try { rdzen.ustawMeta(KLUCZ_GRA_KODU, JSON.stringify(Object.fromEntries([...Object.entries(znane).filter(([k]) => k !== zapis).slice(-199), [zapis, id || doba]]))); } catch { /* policzy się jeszcze raz */ }
    return id;
  }

  // Od czego poza rzeczami zależy dokument: wersja kodu, plik, liczby commitów i PR oraz godzina (wiek, ciepło i życie liczą się od chwili złożenia, więc składa się co najmniej raz na godzinę).
  // Do klucza idzie też to, co zmienia dokument bez ruszania żadnej rzeczy: pokolenie spisu (srodowisko.mjs), uwagi o źródłach wersji i to, które repozytoria GitHub potwierdził niedawno (uwagi Neona, 25 XII 2026).
  _klucz(rdzen, teraz = typeof rdzen.teraz === 'function' ? rdzen.teraz() : Date.now()) {
    const czas = rdzen.meta(KLUCZ_PLIKU_CZAS); if (!czas) return null;
    let swieze = []; try { swieze = Object.entries(JSON.parse(rdzen.meta(KLUCZ_GRAF_CZASY) || 'null') || {}).filter((x) => teraz - x[1] < SWIEZY_GRAF_MS).map((x) => x[0]).sort(); } catch { /* jak w _zloz: brak czasów */ }
    return [this.kod, czas, rdzen.meta(KLUCZ_ZNAKU) || '', rdzen.meta(KLUCZ_PR_ZNAK) || '', rdzen.meta('pochodne:pokolenie') || '', odciskTresci(JSON.stringify([[...uwagiWersji(rdzen)], swieze])), Math.floor(teraz / 3600000)].join('|');
  }
  _zapamietany(rdzen) { try { const z = JSON.parse(rdzen.meta(KLUCZ_ODCISKU) || 'null'); return z && typeof z.klucz === 'string' && typeof z.odcisk === 'string' && Number.isSafeInteger(z.akt) ? z : null; } catch { return null; } }

  // Złożenie dokumentu z miejscami zastępczymi, raz na zmianę treści. { status: 200, akt, znak } albo { status, blad }.
  _zloz(rdzen, srod) {
    const plik = this._plik(rdzen);
    if (!plik) return { status: 503, blad: 'dom nie ma jeszcze danych Jaskini: obserwator zapisuje je przy najbliższym obejściu (do 30 minut po wdrożeniu)' };
    const akt = srod.ostatniNr();
    const teraz = typeof rdzen.teraz === 'function' ? rdzen.teraz() : Date.now(), klucz = this._klucz(rdzen, teraz), znak = akt + '|' + klucz;
    // porażka złożenia jest zapamiętana do następnej chwili domu: gość nie wymusi drogiego przeliczania przy każdym żądaniu
    if (this.porazka && this.porazka.znak === znak) return { status: 503, blad: this.porazka.blad };
    if (this.tekst && this.klucz === klucz && (this.akt === akt || !srod.ruszyloSie(this.akt, POZA_DOKUMENTEM))) { this.akt = akt; this.znak = znak; }
    if (this.znak !== znak || !this.tekst) {
      try {
        const repo = srod.dla(null).wszystkie({ rodzaj: 'repo/1' });
        const wlasne = liczbyZDomu((k) => rdzen.meta(k), (plik.repos || []).filter((r) => r && r.private === false && typeof r.name === 'string').map((r) => r.name));
        const spr = Date.parse(this.sprawdzone(rdzen) || '');
        // chwile potwierdzeń GraphQL (obserwator.mjs): od nich zależy, czy głowa, języki, CI i liczby PR są z domu (polaZGitHuba)
        let czasy = null;
        try { czasy = JSON.parse(rdzen.meta(KLUCZ_GRAF_CZASY) || 'null'); } catch { czasy = null; }
        // tylko projekty, które położył właściciel: ręka agenta nie dokłada mu projektu bez jego zgody
        let imiona = null; const imie = (kto) => { imiona ||= new Map(srod.dla(null).wszystkie({ rodzaj: 'uczestnik/1', odlozone: 'razem' }).map((u) => [u.cechy.imie, String(u.cechy.nazwa || '').slice(0, 60)])); return imiona.get(kto) || kto; };
        const projekty = srod.dla(null).wszystkie({ rodzaj: 'projekt/1' }).filter((p) => p.utworzyl === rdzen.wlasciciel)
          // w obszarze, w którym agent pisze wprost (Nowe), mógłby sam podmienić adres gry: „Zagraj” idzie tylko z wersji, którą
          // położył albo przyjął właściciel (atak z 16 XII 2026); projekt i jego słowa zostają
          .map((p) => (p.zmienil === rdzen.wlasciciel ? p : { ...p, cechy: { ...p.cechy, zagraj: undefined } }))
          .map((p) => { const z = graZDomu(p.cechy.zagraj, srod.dla(null), (zapis) => this._graKodu(rdzen, srod, zapis, teraz)); return z === undefined ? p : { ...p, cechy: { ...p.cechy, zagraj: z ? z.strona : undefined }, gra: z && z.gra ? this._zycieGry(srod, z, teraz, imie) : null }; });
        const wersje = wersjeDlaTwarzy(srod.dla(null).wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' }), srod);
        const dane = zlozWidok(plik, repo, { projekty, wlasne, chwila: Number.isFinite(spr) ? spr : null, graf: { czasy, teraz, pr: listyDlaTwarzy(rdzen.meta(KLUCZ_PR)) }, wersje, uwagi: uwagiWersji(rdzen) });
        this.ts = Number.isFinite(dane.estate.generated_ts) ? dane.estate.generated_ts : 0;
        dane.estate.generated_ts = ZASTEPCZE.ts;
        dane.estate.zrodla.akt = ZASTEPCZE.akt;
        dane.estate.zrodla.sprawdzone = ZASTEPCZE.sprawdzone;
        dane.estate.zrodla.odcisk = ZASTEPCZE.odcisk;
        const tekst = JSON.stringify(dane);
        this.odcisk = odciskTresci(tekst);
        this.tekst = tekst;
        this.znak = znak; this.klucz = klucz; this.akt = akt;
        this.porazka = null;
        const z = this._zapamietany(rdzen); if (!z || z.klucz !== klucz || z.odcisk !== this.odcisk || akt - z.akt > 100) { try { rdzen.ustawMeta(KLUCZ_ODCISKU, JSON.stringify({ klucz, akt, odcisk: this.odcisk })); } catch { /* następny dzwonek złoży dokument sam */ } }
      } catch (e) {
        this.porazka = { znak, blad: 'dom nie złożył danych Jaskini z tego pliku: ' + String((e && e.message) || e).slice(0, 160) };
        return { status: 503, blad: this.porazka.blad };
      }
    }
    return { status: 200, akt, znak };
  }
}
