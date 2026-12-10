// Fakty z GraphQL GitHuba: pierwsze cechy, które nowa Jaskinia bierze sama, a nie z pliku starej (7 XII 2026, Opus Code).
// Status: próba (TYMCZASOWE.md).
//
// Po co. Do 7 XII piętnaście cech `repo/1` i pięć cech `galaz/1` przychodziło tylko z pliku faktów starej Jaskini, który
// robi jej przepływ co trzy godziny. Stara ma umrzeć, a z nią zgasłyby PR-y, CI, języki i stan gałęzi w twarzy. Tu jest
// pierwsza część odcięcia: to, co GitHub mówi wprost, obserwator pyta sam, świeżo, przy każdym obejściu.
//   - podsumowanie wszystkich repozytoriów (kilka zapytań na koło): głowa domyślnej gałęzi, PR-y wg stanu, CI głowy, języki;
//   - szczegóły gałęzi repozytoriów z partii: commit, kiedy, temat, przed/za względem domyślnej, ostatni PR gałęzi.
// Te same znaczenia co w pliku starej, sprawdzone na prawdziwych danych 7 XII: przed/za to `behindBy`/`aheadBy` porównania
// gałęzi z domyślną (różnice z plikiem z 13:52 wynikały tylko z tego, że `main` poszedł później o 5 commitów).
// Czego tu NIE ma (dalej z pliku albo do zrobienia): liczba commitów i aktywność dni (stara liczy je z klonów po wszystkich
// gałęziach; GraphQL zna tylko historię jednej gałęzi), rodziny, ładne nazwy, tożsamość, życie, stos, karta, wejście,
// notatka stanu i ustalenia (to dane autora albo analiza starej: mają się stać własnymi danymi nowej).
//
// GraphQL wymaga tokenu; bez niego nic się tu nie dzieje. Zasady obserwatora obowiązują i tu: nieznane to nie zero
// (błąd daje lukę i brak cechy z tego źródła, nigdy zero), token nie trafia do żadnej luki.

export const ADRES_GRAFU = 'https://api.github.com/graphql';
// Chwile, w których GraphQL ostatnio potwierdził repozytorium pełną odpowiedzią (meta domu: pełna nazwa -> ms), i jak długo
// takie potwierdzenie jest świeże. Obserwator trzyma je od 7 XII; od 10 XII (A1) czyta je też składanie dokumentu twarzy
// (jaskinia-dane.mjs): pole z GraphQL jest „z domu”, dopóki potwierdzenie jest świeże, a potem dom mówi, że jest z pliku.
export const KLUCZ_GRAF_CZASY = 'obserwator:graf';
export const SWIEZY_GRAF_MS = 6 * 60 * 60 * 1000;
const NAJWIECEJ_W_ZAPYTANIU = 15;
const STRON_GALEZI = 3;
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;
const krotko = (e) => String((e && e.message) || e).slice(0, 160);
const tekst = (w, max) => (typeof w === 'string' && w.trim() ? w.trim().slice(0, max) : null);
const sha7 = (w) => (typeof w === 'string' && /^[0-9a-f]{7,40}$/i.test(w) ? w.slice(0, 7).toLowerCase() : null);
const czas = (w) => (typeof w === 'string' && w.length <= 40 && !Number.isNaN(Date.parse(w)) ? w : null);
const liczba = (w) => (Number.isSafeInteger(w) && w >= 0 ? w : null);
// adres przebiegu na GitHubie (strona przebiegu przepływu); inny niż https://github.com/… nie przechodzi
const adresPrzebiegu = (w) => (typeof w === 'string' && w.length <= 300 && /^https:\/\/github\.com\/[^\s\u0000-\u001f]+$/.test(w) ? w : null);

// Jak zły jest stan przebiegu (im wyżej, tym gorzej). Pominięty i neutralny liczą się tylko wtedy, gdy nie ma niczego innego.
const WAGA_STANU = {
  failure: 4, timed_out: 4, startup_failure: 4, action_required: 4,
  cancelled: 3, stale: 3,
  in_progress: 2, queued: 2, waiting: 2, pending: 2, requested: 2,
  success: 1,
  neutral: 0, skipped: 0,
};
export const wagaStanu = (stan) => (Object.prototype.hasOwnProperty.call(WAGA_STANU, stan) ? WAGA_STANU[stan] : 2);

// Słowa stanu PR-a te same, których używa plik starej (szkic, otwarty, scalony, zamknięty).
export function stanPr(state, isDraft) {
  if (state === 'OPEN') return isDraft ? 'szkic' : 'otwarty';
  if (state === 'MERGED') return 'scalony';
  if (state === 'CLOSED') return 'zamknięty';
  return null;
}

// Jedno zapytanie. Wynik: { dane } albo { blad, status, stop } (stop: limit albo odmowa, dalsze pytania nie mają sensu).
export async function zapytaj(fetchFn, token, query, zmienne) {
  if (!token) return { blad: 'GraphQL wymaga tokenu', stop: true };
  let odp;
  try {
    odp = await fetchFn(ADRES_GRAFU, {
      method: 'POST',
      headers: { 'user-agent': 'jaskinia-obserwator-faktow', accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ query, variables: zmienne }),
    });
  } catch (e) { return { blad: 'sieć: ' + krotko(e), stop: true }; }
  if (!odp || !odp.ok) {
    const status = odp ? odp.status : null;
    return { blad: 'GraphQL odpowiedział statusem ' + status, status, stop: status === 401 || status === 403 || status === 429 || status === 502 || status === 503 };
  }
  let d;
  try { d = await odp.json(); } catch { return { blad: 'GraphQL: odpowiedź nie jest JSON-em', stop: false }; }
  if (!d || typeof d !== 'object') return { blad: 'GraphQL: pusta odpowiedź', stop: false };
  const bledy = Array.isArray(d.errors) ? d.errors : [];
  const limit = bledy.some((e) => e && (e.type === 'RATE_LIMITED' || /rate limit/i.test(String(e.message || ''))));
  if (limit) return { blad: 'GraphQL: wyczerpany limit zapytań', stop: true };
  if (!d.data || typeof d.data !== 'object') return { blad: 'GraphQL: ' + (bledy[0] ? String(bledy[0].message || 'błąd').slice(0, 160) : 'brak danych'), stop: false };
  return { dane: d.data, bledy };
}

const POLA_REPO = `
  nameWithOwner
  defaultBranchRef { name target { ... on Commit { oid
    history(first: 6) { nodes { oid checkSuites(last: 10) { nodes { conclusion status updatedAt workflowRun { url workflow { name } } } } } } } } }
  otwarte: pullRequests(states: OPEN, first: 100) { totalCount nodes { isDraft } }
  scalone: pullRequests(states: MERGED) { totalCount }
  zamkniete: pullRequests(states: CLOSED) { totalCount }
  languages(first: 6, orderBy: { field: SIZE, direction: DESC }) { totalSize edges { size node { name } } }
  otwarteLista: pullRequests(states: OPEN, first: 12, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { number title isDraft headRefName updatedAt } }
  pierwszyPr: pullRequests(first: 1, orderBy: { field: CREATED_AT, direction: ASC }) { nodes { createdAt } }
  zgloszeniaOtwarte: issues(states: OPEN, first: 100, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number title } }`;

// Fakty jednego repozytorium z odpowiedzi. `pewne`: odpowiedź dla tego repozytorium przyszła bez błędów, więc brak czegoś
// jest wiedzą (null: repozytorium nie ma głowy, głowa nie ma CI, nie ma języków). Przy odpowiedzi częściowej (GraphQL oddaje
// `errors` obok `data`) brak to niewiedza: pola nie ma wcale i obserwator zostawia to, co leży (druga linia, 7 XII 2026).
export function faktyRepo(r, { pewne = true } = {}) {
  const wyn = {};
  const glowa = r && r.defaultBranchRef;
  if (glowa && tekst(glowa.name, 120)) wyn.domyslna_nazwa = tekst(glowa.name, 120);
  const commit = glowa && glowa.target;
  if (commit && sha7(commit.oid)) wyn.head_sha = sha7(commit.oid);
  else if (pewne && r && r.defaultBranchRef === null) { wyn.head_sha = null; wyn.ci = null; }
  // CI domyślnej gałęzi: najnowszy przebieg GitHub Actions z sześciu ostatnich commitów (jak w starej: ostatni przebieg na
  // domyślnej gałęzi), razem z commitem, na którym był, więc twarz widzi, czy to głowa. Aplikacje bez przepływu (np. budowy
  // Cloudflare) pomijamy. Sama głowa nie wystarczała: 17 z 29 repozytoriów nie miało przebiegu na najnowszym commicie
  // (próba na prawdziwym GitHubie, 7 XII 2026) i traciło CI, które stara pokazywała.
  // Na commicie: najnowszy przebieg KAŻDEGO przepływu z osobna, a stan to najgorszy z nich, z nazwą przepływu, który go dał.
  // Sam najnowszy przebieg kłamał: zaplanowany przebieg innego przepływu na tym samym commicie albo przebieg pominięty
  // przykrywał czerwone sprawdziany (druga linia Fable, G1, 7 XII 2026). Ponowienie tego samego przepływu na zielono daje zielone.
  const historia = commit && commit.history && Array.isArray(commit.history.nodes) ? commit.history.nodes : null;
  if (historia) {
    let ci = null;
    for (const n of historia) {
      const najnowszy = new Map();
      for (const z of (n && n.checkSuites && Array.isArray(n.checkSuites.nodes) ? n.checkSuites.nodes : [])) {
        if (!z || !z.workflowRun || !czas(z.updatedAt)) continue;
        const przeplyw = tekst(z.workflowRun.workflow && z.workflowRun.workflow.name, 120) || '(bez nazwy)';
        const byl = najnowszy.get(przeplyw);
        if (!byl || Date.parse(z.updatedAt) > Date.parse(byl.updatedAt)) najnowszy.set(przeplyw, z);
      }
      if (!najnowszy.size) continue;
      let gorszy = null;
      for (const [przeplyw, z] of najnowszy) {
        const stan = z.status === 'COMPLETED' ? tekst(String(z.conclusion || '').toLowerCase(), 24) : tekst(String(z.status || '').toLowerCase(), 24);
        if (!stan) continue;
        if (!gorszy || wagaStanu(stan) > wagaStanu(gorszy.stan) || (wagaStanu(stan) === wagaStanu(gorszy.stan) && Date.parse(z.updatedAt) > Date.parse(gorszy.dzien))) gorszy = { stan, dzien: z.updatedAt, przeplyw, adres: adresPrzebiegu(z.workflowRun.url) };
      }
      // adres przebiegu (od 10 XII): plik starej podawał go w ci.def.url, a dokument twarzy bierze CI już z domu (A1)
      if (gorszy) ci = { stan: gorszy.stan, dzien: gorszy.dzien, ...(wyn.domyslna_nazwa ? { galaz: wyn.domyslna_nazwa } : {}), ...(sha7(n.oid) ? { commit: sha7(n.oid) } : {}), przeplyw: gorszy.przeplyw, ...(gorszy.adres ? { adres: gorszy.adres } : {}) };
      break;
    }
    if (ci) wyn.ci = ci;
    // w pełnej odpowiedzi brak przebiegu w ostatnich commitach to wiedza: CI tej gałęzi nie ma (a nie CI z pliku starej)
    else if (pewne) wyn.ci = null;
  }
  const otw = r && r.otwarte, sc = r && r.scalone, za = r && r.zamkniete;
  if (otw && sc && za && liczba(otw.totalCount) !== null && liczba(sc.totalCount) !== null && liczba(za.totalCount) !== null) {
    const szkice = Array.isArray(otw.nodes) ? otw.nodes.filter((n) => n && n.isDraft === true).length : 0;
    wyn.pr_liczby = { razem: otw.totalCount + sc.totalCount + za.totalCount, otwarte: otw.totalCount, szkice, scalone: sc.totalCount, zamkniete: za.totalCount };
  }
  const jez = r && r.languages;
  if (jez && Number.isFinite(jez.totalSize) && jez.totalSize > 0 && Array.isArray(jez.edges)) {
    const lista = jez.edges
      .filter((e) => e && e.node && tekst(e.node.name, 40) && Number.isFinite(e.size) && e.size > 0)
      // do sześciu, jak w pliku starej (10 XII, A1: dokument twarzy bierze języki z domu; do 10 XII były cztery)
      .slice(0, 6)
      // dwa miejsca po przecinku: trzecie zmieniało się przy prawie każdym wypchnięciu i robiło wersję (uwaga Fable, 7 XII).
      // Stara podaje trzy; twarz pokazuje same nazwy, więc różnica w ułamkach nie jest widoczna (docs/dane-jaskini.md)
      .map((e) => [tekst(e.node.name, 40), Math.round((e.size / jez.totalSize) * 100) / 100]);
    if (lista.length) wyn.jezyki = lista;
    else if (pewne) wyn.jezyki = null;
  } else if (pewne && jez && jez.totalSize === 0) wyn.jezyki = null;
  // Lista otwartych PR (12 ostatnio zmienianych), pierwszy PR i otwarte zgłoszenia (A1 grupa 2, 10 XII 2026): te same znaczenia co
  // w pliku starej (jej tools/build.py: open_list posortowane po updated_at malejąco, [:12]; first = najwcześniejsze created_at;
  // issues = otwarte zgłoszenia bez PR, od najnowszego). Treści PR tu nie ma: dom dociąga ją tylko dla PR, które się zmieniły
  // (pr-lista.mjs). Te pola nie idą do rzeczy repo/1 (każda zmiana PR robiłaby wersję), tylko do pamięci pochodnej domu.
  const lista = r && r.otwarteLista && Array.isArray(r.otwarteLista.nodes) ? r.otwarteLista.nodes : null;
  if (lista) {
    wyn.pr_lista = lista.filter((p) => p && Number.isSafeInteger(p.number) && p.number > 0).map((p) => ({ n: p.number, t: tekst(p.title, 300) || '', draft: p.isDraft === true,
      head: tekst(p.headRefName, 250) || null, upd: czas(p.updatedAt) }));
  }
  const pierwszy = r && r.pierwszyPr && Array.isArray(r.pierwszyPr.nodes) ? r.pierwszyPr.nodes : null;
  if (pierwszy) wyn.pr_pierwszy = pierwszy[0] && czas(pierwszy[0].createdAt) ? pierwszy[0].createdAt : null;
  const zgl = r && r.zgloszeniaOtwarte && Array.isArray(r.zgloszeniaOtwarte.nodes) ? r.zgloszeniaOtwarte.nodes : null;
  if (zgl) wyn.zgloszenia_lista = zgl.filter((i) => i && Number.isSafeInteger(i.number) && i.number > 0).map((i) => ({ n: i.number, t: tekst(i.title, 300) || '' }));
  return wyn;
}

// Podsumowanie wielu repozytoriów: porcjami po kilkanaście w jednym zapytaniu (aliasy). Wynik: { repo: Map(nazwa małymi
// literami -> fakty), pewne: Set(nazwy małymi literami, których odpowiedź przyszła bez błędów), luki, zapytan }.
// Repozytorium, którego odpowiedź nie przyszła, po prostu nie ma wpisu.
export async function podsumowanie({ fetchFn = fetch, token, owner, nazwy, porcja = NAJWIECEJ_W_ZAPYTANIU }) {
  const wynik = { repo: new Map(), pewne: new Set(), luki: [], zapytan: 0 };
  const lista = [...new Set((nazwy || []).filter((n) => typeof n === 'string' && WZOR_REPO.test(n)))];
  const n = Math.max(1, Math.min(NAJWIECEJ_W_ZAPYTANIU, Math.trunc(porcja) || NAJWIECEJ_W_ZAPYTANIU));
  for (let i = 0; i < lista.length; i += n) {
    const kawalek = lista.slice(i, i + n);
    const deklaracje = ['$o: String!', ...kawalek.map((_, j) => `$n${j}: String!`)].join(', ');
    const ciala = kawalek.map((_, j) => `r${j}: repository(owner: $o, name: $n${j}) { ${POLA_REPO} }`).join('\n');
    const zmienne = { o: owner, ...Object.fromEntries(kawalek.map((nz, j) => [`n${j}`, nz])) };
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, `query(${deklaracje}) { ${ciala} }`, zmienne);
    if (o.blad) { wynik.luki.push({ gdzie: 'graf', blad: o.blad, ...(o.status ? { status: o.status } : {}) }); if (o.stop) break; continue; }
    kawalek.forEach((nz, j) => {
      const r = o.dane[`r${j}`];
      // błędy częściowe niosą ścieżkę, której dotyczą (np. ['r3', 'defaultBranchRef']): tylko dla tego repozytorium
      const bledyRepo = (o.bledy || []).filter((e) => e && Array.isArray(e.path) && e.path[0] === `r${j}`);
      if (!r) { wynik.luki.push({ gdzie: 'graf', repo: nz, blad: 'GraphQL nie oddał repozytorium' + (bledyRepo[0] ? ': ' + String(bledyRepo[0].message || '').slice(0, 120) : '') }); return; }
      if (bledyRepo.length) wynik.luki.push({ gdzie: 'graf', repo: nz, blad: 'GraphQL oddał repozytorium częściowo: ' + String(bledyRepo[0].message || 'błąd').slice(0, 120) });
      wynik.repo.set(nz.toLowerCase(), faktyRepo(r, { pewne: !bledyRepo.length }));
      if (!bledyRepo.length) wynik.pewne.add(nz.toLowerCase());
    });
  }
  return wynik;
}

const ZAPYTANIE_GALEZI = `query($o: String!, $n: String!, $d: String!, $po: String) { repository(owner: $o, name: $n) {
  refs(refPrefix: "refs/heads/", first: 100, after: $po) { pageInfo { hasNextPage endCursor } nodes { name
    target { ... on Commit { oid committedDate messageHeadline } }
    compare(headRef: $d) { aheadBy behindBy }
    associatedPullRequests(first: 1, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number state isDraft title } } } } } }`;

// Szczegóły gałęzi jednego repozytorium: do trzech stron po sto. Wynik: { galezie: Map(nazwa -> szczegóły), pelna, luka,
// zapytan, stop }. Szczegóły dotyczą commita podanego obok: obserwator bierze je tylko dla gałęzi z tym samym commitem.
export async function szczegolyGalezi({ fetchFn = fetch, token, owner, nazwa, domyslna }) {
  const wynik = { galezie: new Map(), pelna: false, zapytan: 0, stop: false };
  if (!WZOR_REPO.test(String(nazwa || '')) || !tekst(domyslna, 250)) { wynik.luka = { gdzie: 'graf', repo: nazwa || null, blad: 'brak nazwy repozytorium albo domyślnej gałęzi do porównań' }; return wynik; }
  let po = null;
  for (let strona = 1; strona <= STRON_GALEZI; strona++) {
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, ZAPYTANIE_GALEZI, { o: owner, n: nazwa, d: domyslna, po });
    if (o.blad) { wynik.luka = { gdzie: 'graf', repo: nazwa, blad: o.blad, ...(o.status ? { status: o.status } : {}) }; wynik.stop = !!o.stop; return wynik; }
    const refs = o.dane.repository && o.dane.repository.refs;
    if (!refs || !Array.isArray(refs.nodes)) { wynik.luka = { gdzie: 'graf', repo: nazwa, blad: 'GraphQL nie oddał gałęzi' }; return wynik; }
    for (const g of refs.nodes) {
      const nz = g && tekst(g.name, 300);
      const t = g && g.target;
      if (!nz || !t || !sha7(t.oid) || wynik.galezie.has(nz)) continue;
      const c = g.compare;
      const pr0 = g.associatedPullRequests && Array.isArray(g.associatedPullRequests.nodes) ? g.associatedPullRequests.nodes[0] : null;
      const pr = pr0 && Number.isSafeInteger(pr0.number) && pr0.number > 0
        ? { n: pr0.number, ...(stanPr(pr0.state, pr0.isDraft) ? { stan: stanPr(pr0.state, pr0.isDraft) } : {}), ...(tekst(pr0.title, 120) ? { tytul: tekst(pr0.title, 120) } : {}) }
        : null;
      wynik.galezie.set(nz, {
        commit: sha7(t.oid),
        ...(czas(t.committedDate) ? { kiedy: t.committedDate } : {}),
        ...(tekst(t.messageHeadline, 200) ? { temat: tekst(t.messageHeadline, 200) } : {}),
        // przed: commity gałęzi, których domyślna nie ma; za: commity domyślnej, których gałąź nie ma
        ...(c && liczba(c.behindBy) !== null ? { przed: c.behindBy } : {}),
        ...(c && liczba(c.aheadBy) !== null ? { za: c.aheadBy } : {}),
        pr,
      });
    }
    if (!refs.pageInfo || !refs.pageInfo.hasNextPage) { wynik.pelna = true; return wynik; }
    po = refs.pageInfo.endCursor;
  }
  wynik.luka = { gdzie: 'graf', repo: nazwa, blad: `więcej niż ${STRON_GALEZI * 100} gałęzi: dalszych stron nie czytam` };
  return wynik;
}
