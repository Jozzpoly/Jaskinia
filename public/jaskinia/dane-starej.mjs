// Dane dla twarzy starej Jaskini na fundamencie nowej (Opus czatu, 8 XII 2026). Czyste funkcje, bez DOM i bez sieci
// (sprawdzian: worker/twarz-dane.test.mjs).
//
// Kształt jest dokładnie kształtem `library.json` starej (estate, families, repos, prolog, laws, dna, lessons, methods,
// cases, ledger, open), bo kod okien starej czyta go bez zmian: `twarz/app.js`, wiersz 11,
// `const D = JSON.parse(document.getElementById('lib-data').textContent)`.
//
// Dwa źródła:
//   1. plik faktów starej (`dane/library.json` na jej stronie): jej automat liczy go z pełnych klonów mniej więcej co 3 h
//      i z niego Miejsce już dziś bierze rodziny, tożsamość, życie i stos (worker/obserwator.mjs, ZR_PLIK). Ma wszystkie
//      pola, których okna starej używają, także te, których Miejsce jeszcze nie zbiera: godziny pracy, dni tygodnia, notatkę
//      stanu z repo, README, dokumenty wejścia, drzewo, autorów i wiedzę całości (wspólna pamięć,
//      rundy/2026-12-08-przeniesienie-starej.md § 5.3);
//   2. rzeczy `repo/1` z Miejsca (żywe fakty z API GitHuba, obejście co kilkadziesiąt minut).
//
// Zasada łączenia: wartości, które tylko rosną (commity, commity dzień po dniu, scalenia), biorą większą
// z dwóch, więc nowsze źródło zawsze wygrywa i nic nie cofa się do starszego stanu (8 XII o 03:10 Miejsce miało dla
// planet-matter-lab 1040 commitów, a plik z 04:30 UTC już 1064). Liczby PR idą z tego źródła, które jest świeższe.
// Reszta pól z pliku. Sumy całości (Puls, rekord dnia, aktywne dni, commity rodzin) liczone na nowo z połączonych repo,
// żeby okna nie pokazały dwóch różnych prawd naraz. Gdy Opus Code przeniesie brakujące pola do Miejsca (cechy repo/1),
// plik przestaje być potrzebny i ta funkcja bierze wszystko z Miejsca.

export const ADRES_PLIKU = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/dane/library.json';
// spis samych repo/1 z Miejsca (ok. 60 wierszy bazy na wejście); strona prosi o niego już w <head> (tools/twarz-zbuduj.mjs)
export const SPIS_REPO = '/api/srodowisko/spis?rodzaj=repo/1';
// Cały dokument złożony w domu (worker/jaskinia-dane.mjs, ta sama zasada łączenia co zlozDane niżej); 503, zanim obserwator
// przyniesie plik. Twarz pyta najpierw o niego, a plik starej i spis są tylko zapasem (ladowanie.mjs).
export const ADRES_DOMU = '/api/srodowisko/jaskinia';

const kopia = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));
const liczba = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const czas = (iso) => { const t = Date.parse(iso || ''); return Number.isFinite(t) ? t : null; };

// Commity dzień po dniu z dwóch źródeł: dla każdego dnia większa liczba.
export function polaczDni(a, b) {
  const w = { ...(a || {}) };
  for (const [dzien, n] of Object.entries(b || {})) {
    if (typeof n !== 'number' || !Number.isFinite(n)) continue;
    if (!(typeof w[dzien] === 'number' && w[dzien] >= n)) w[dzien] = n;
  }
  return w;
}

function najwiekszyDzien(dni) {
  let naj = null;
  for (const [d, n] of Object.entries(dni || {})) if (n > 0 && (!naj || n > naj[1] || (n === naj[1] && d < naj[0]))) naj = [d, n];
  return naj;
}

// Jedno repo starej uzupełnione o świeższe fakty z Miejsca (cechy rzeczy repo/1).
// `zDomu` (opcjonalny Set): tu trafiają nazwy pól, które ta funkcja wzięła z Miejsca, a nie z pliku (A1, 10 XII 2026: dom mówi,
// skąd jest każde pole dokumentu).
export function polaczRepo(r, m, { plikWygenerowany = null, zDomu = null } = {}) {
  const w = kopia(r);
  if (!m) return w;
  const dni = polaczDni(r.days, m.aktywnosc && m.aktywnosc.dni);
  w.days = dni;
  w.active_days = Object.values(dni).filter((n) => n > 0).length;
  const md = najwiekszyDzien(dni);
  if (md) w.max_day = md;
  const c = liczba(m.commity);
  if (c != null && !(liczba(r.commits) != null && r.commits >= c)) w.commits = c;
  const sc = liczba(m.aktywnosc && m.aktywnosc.merge);
  if (sc != null && !(liczba(r.merges) != null && r.merges >= sc)) w.merges = sc;
  // Ostatniego commita (`last_ts`) i pushu (`pushed`) z Miejsca NIE bierzemy: `pushed_at` GitHuba rośnie od każdego
  // pushu na dowolną gałąź, także od automatu danych, więc karta pokazałaby „46 min temu” przy repo, w którym od 15 h nie
  // było commita (8 XII, Cave Workbench). `last_ts` starej to czas commita; zostaje z pliku (najwyżej ok. 3 h stary).
  const pr = m.pr_liczby, stanM = czas(m.stan_na), stanP = czas(plikWygenerowany);
  if (pr && typeof pr === 'object' && stanM != null && (stanP == null || stanM > stanP)) {
    w.prs = { ...(r.prs || {}), total: pr.razem ?? r.prs?.total, open: pr.otwarte ?? r.prs?.open, draft: pr.szkice ?? r.prs?.draft,
      merged: pr.scalone ?? r.prs?.merged, closed: pr.zamkniete ?? r.prs?.closed };
    if (zDomu) zDomu.add('prs.liczby');
  }
  return w;
}

// Sumy całości i rodzin od nowa, z połączonych repo (te same reguły co kolektor starej: suma commitów dnia, rekord dnia,
// liczba dni z choć jednym commitem; commity i ostatnia praca rodziny to suma i maksimum jej repo).
export function przeliczCalosc(lib) {
  const dni = {};
  for (const r of lib.repos || []) for (const [d, n] of Object.entries(r.days || {})) if (n > 0) dni[d] = (dni[d] || 0) + n;
  const posortowane = Object.fromEntries(Object.entries(dni).sort((a, b) => (a[0] < b[0] ? -1 : 1)));
  lib.estate = lib.estate || {};
  lib.estate.estate_days = posortowane;
  const t = (lib.estate.totals = { ...(lib.estate.totals || {}) });
  t.commits = (lib.repos || []).reduce((s, r) => s + (liczba(r.commits) || 0), 0);
  t.active_days = Object.keys(posortowane).length;
  const naj = najwiekszyDzien(posortowane);
  if (naj) t.busiest_day = naj;
  // PR-y całości (Statystyki, Stan): te same sumy co w starej (suma total, open i merged po repozytoriach, sprawdzone na jej pliku
  // 10 XII: 925, 101, 511), liczone od nowa, bo liczby PR repozytoriów bywają już z domu (A1, 10 XII 2026). Bez tego okno całości
  // mówiło inną liczbę niż karty repozytoriów.
  const prs = (lib.repos || []).map((r) => r.prs).filter((p) => p && typeof p === 'object');
  if (prs.length) {
    t.prs = prs.reduce((s, p) => s + (liczba(p.total) || 0), 0);
    t.prs_open = prs.reduce((s, p) => s + (liczba(p.open) || 0), 0);
    t.prs_merged = prs.reduce((s, p) => s + (liczba(p.merged) || 0), 0);
  }
  const wgNazwy = Object.fromEntries((lib.repos || []).map((r) => [r.name, r]));
  for (const f of lib.families || []) {
    const rs = (f.repos || []).map((n) => wgNazwy[n]).filter(Boolean);
    if (!rs.length) continue;
    f.commits = rs.reduce((s, r) => s + (liczba(r.commits) || 0), 0);
    const ost = Math.max(...rs.map((r) => liczba(r.last_ts) || 0));
    if (ost > 0) f.last_ts = ost;
  }
  return lib;
}

// Cały kształt starej z pliku i z Miejsca. `repoMiejsca` to lista cech rzeczy repo/1 (spis?rodzaj=repo/1).
// Identyfikatory rzeczy repo/1 w Miejscu po nazwie repo: twarz przypina do nich słowa właściciela („To mnie uwiera”, 8 XII).
export function idyRepo(rzeczy) {
  const o = {};
  for (const r of Array.isArray(rzeczy) ? rzeczy : []) {
    if (r && r.rodzaj === 'repo/1' && typeof r.id === 'string' && r.cechy && typeof r.cechy.nazwa === 'string') o[r.cechy.nazwa] = r.id;
  }
  return o;
}

// `zDomu` (opcjonalna Map): nazwa repozytorium -> Set pól wziętych z Miejsca (polaczRepo); dom składa z tego listę pochodzenia.
export function zlozDane(plik, repoMiejsca = [], { zDomu = null } = {}) {
  const lib = kopia(plik);
  const m = new Map((repoMiejsca || []).filter((c) => c && typeof c.nazwa === 'string').map((c) => [c.nazwa, c]));
  const wygenerowany = lib.estate && lib.estate.generated;
  lib.repos = (lib.repos || []).map((r) => {
    const zbior = zDomu ? new Set() : null;
    const w = polaczRepo(r, m.get(r.name), { plikWygenerowany: wygenerowany, zDomu: zbior });
    if (zDomu && typeof r.name === 'string') zDomu.set(r.name, zbior);
    return w;
  });
  przeliczCalosc(lib);
  const stany = [...m.values()].map((c) => czas(c.stan_na)).filter((x) => x != null);
  // Repo, w których Miejsce dało świeższe commity niż plik (8 XII: Miejsce bierze commity i dni z tego samego pliku, więc
  // dziś zwykle żadne; to się zmieni, gdy samo zacznie liczyć commity z GitHuba).
  const zPliku = new Map((plik.repos || []).map((r) => [r.name, r]));
  const nowsze = lib.repos.filter((r) => { const p = zPliku.get(r.name); return p && (r.commits !== p.commits || JSON.stringify(r.days) !== JSON.stringify(p.days)); }).length;
  lib.estate.zrodla = {
    plik: wygenerowany || null,
    miejsce: stany.length ? new Date(Math.max(...stany)).toISOString() : null,
    repo_z_miejsca: m.size,
    repo_z_nowszymi_commitami: nowsze,
  };
  // Chwila, na którą twarz zna stan (`SNAP` w kodzie starej, `generated_ts` w sekundach). Od niej liczą się „x temu”, koniec
  // Statystyk i Pulsu, a pasek mówi z niej wiek danych. To czas pliku, chyba że Miejsce dało świeższe commity: wtedy jego
  // czas, żeby dzisiejsze commity nie wypadły poza wykres. Sam świeższy czas obejścia Miejsca nie odmładza commitów z pliku.
  const tP = czas(wygenerowany);
  const naj = nowsze || tP == null ? Math.max(tP ?? 0, ...stany) : tP;
  if (naj > 0) lib.estate.generated_ts = Math.floor(naj / 1000);
  return lib;
}
