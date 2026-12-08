// Commity liczone przez sam dom (pępowina, część 2; Opus Code, 8 XII 2026 wieczorem).
//
// Po co. Liczbę commitów, commity dzień po dniu, godziny, dni tygodnia, autorów, współautorów, scalenia oraz pierwszy i ostatni
// commit liczyła dotąd tylko stara Jaskinia (tools/collect_git.py: `git log --all` na pełnych klonach), a dom brał je z jej
// pliku, który jej automat odświeża co kilka do kilkunastu godzin. Przez to pasek twarzy mówił „dane sprzed 12 godz.”, a gdyby
// stara zgasła, statystyki stanęłyby na zawsze. Tu dom liczy to sam, z GitHuba (GraphQL, ten sam token co graf.mjs), przy
// każdym obejściu: świeże commity są w Jaskini najpóźniej po jednym kole obserwatora.
//
// Te same znaczenia co w starej, żeby liczby zgadzały się jeden do jednego (sprawdzian na prawdziwym pliku: commity-porownaj.mjs):
//   - wszystkie gałęzie (refs/heads), każdy commit raz (zbiór identyfikatorów na repo);
//   - dzień i dzień tygodnia z czasu AUTORA w UTC (poniedziałek = 0), godzina z czasu autora w JEGO strefie (jak %ai);
//   - autor po imieniu z gita, współautorzy z przypisów Co-authored-by (GitHub podaje ich w Commit.authors po autorze);
//   - scalenie to commit z więcej niż jednym rodzicem;
//   - kolejność przy remisach jak w starej: commity od najnowszego (czas commita), pierwszy widziany wygrywa.
//
// Jak chodzi. Stan repozytorium leży w domu (meta `commity:v1:<repo>`): znane commity w zwartej postaci, głowy gałęzi i spacery
// w toku. Każde koło: (1) głowy wszystkich gałęzi wszystkich repozytoriów, kilkanaście repozytoriów w jednym zapytaniu;
// (2) od każdej głowy, której jeszcze nie znamy, spacer w głąb historii stronami po sto, aż do strony bez ani jednego nowego
// commita (pierwszy spacer repozytorium idzie do samego początku). Spacery wielu gałęzi idą w jednym zapytaniu. Gdy zabraknie
// zapytań w tym kole, spacer czeka w stanie na następne. Repozytorium jest „gotowe”, gdy nie ma spacerów w toku: dopiero
// wtedy jego liczby zastępują liczby z pliku starej.
// Status: próba (TYMCZASOWE.md). Nieznane to nie zero: błąd daje lukę i zostawia stan, jaki był.

import { zapytaj } from './graf.mjs';

export const PREFIKS_STANU = 'commity:v1:';
export const KLUCZ_ZNAKU = 'commity:znak';
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;
const OID = /^[0-9a-f]{40}$/;
const KROTKI = 12;
const REPO_W_ZAPYTANIU = 12;
const SPACEROW_W_ZAPYTANIU = 8;
const STRONA = 100;
const STRON_GLOW = 3;
const krotko = (e) => String((e && e.message) || e).slice(0, 160);

export const kluczStanu = (nazwa) => PREFIKS_STANU + String(nazwa).toLowerCase();

export function pustyStan() {
  return { w: 1, a: [], c: [], g: {}, k: [], gotowe: false, t: 0 };
}

export function czytajStan(napis) {
  try {
    const o = JSON.parse(napis || 'null');
    if (!o || o.w !== 1 || !Array.isArray(o.a) || !Array.isArray(o.c) || !o.g || typeof o.g !== 'object' || !Array.isArray(o.k)) return pustyStan();
    return o;
  } catch { return pustyStan(); }
}

// Strefa z czasu gita („2026-12-08T17:40:12+01:00”) w minutach; bez strefy albo „Z” to 0.
function strefa(napis) {
  const m = /([+-])(\d{2}):?(\d{2})$/.exec(String(napis || ''));
  if (!m) return 0;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

// Współautorzy z treści commita tak, jak czyta je git w starej (%(trailers:key=Co-authored-by,valueonly)): przypisy to
// ostatni akapit wiadomości, poprzedzony pustą linią, w którym każda linia ma postać „Klucz: wartość” (albo jest
// kontynuacją od spacji); klucz bez względu na wielkość liter, imię bez <adresu>. GitHub (Commit.authors) nie uznaje
// „Co-Authored-By” pisanego wielkimi literami, więc gubił większość naszych współautorów (próba 8 XII: 10 zamiast 42).
export function wspolautorzyZTresci(wiadomosc) {
  // linie zaczynające się od # git pomija (np. „# Conflicts:” po rozwiązanym konflikcie, zostawione w treści commita)
  const linie = String(wiadomosc || '').replace(/\r\n?/g, '\n').split('\n').filter((l) => !l.startsWith('#'));
  const ciecie = linie.findIndex((l) => /^---(\s|$)/.test(l));
  const robocze = (ciecie >= 0 ? linie.slice(0, ciecie) : linie);
  while (robocze.length && !robocze[robocze.length - 1].trim()) robocze.pop();
  let od = robocze.length;
  while (od > 0 && robocze[od - 1].trim()) od--;
  if (od === 0) return [];
  const blok = robocze.slice(od);
  // przypis: „Klucz: wartość” albo dopisek, który robi sam git; kontynuacja od spacji należy do poprzedniego
  const zGita = (l) => /^\(cherry picked from commit /.test(l) || /^signed-off-by\s*:/i.test(l);
  const przypis = (l) => /^[A-Za-z0-9-]+\s*:\s*\S/.test(l) || zGita(l);
  const ciagi = blok.filter((l) => !/^\s+\S/.test(l));
  const przypisow = ciagi.filter(przypis).length;
  // jak git: same przypisy, albo co najmniej jeden dopisek gita i przypisy to co najmniej ćwierć linii
  if (!ciagi.length || !(przypisow === ciagi.length || (ciagi.some(zGita) && przypisow * 4 >= ciagi.length))) return [];
  return blok.map((l) => /^co-authored-by\s*:\s*(.+)$/i.exec(l)).filter(Boolean).map((m) => m[1].replace(/\s*<[^>]*>/g, '').trim()).filter(Boolean);
}

// Jeden commit z odpowiedzi GraphQL do zwartej postaci: [oid12, czas autora (s), czas commita (s), strefa autora (min),
// indeks autora, liczba rodziców, [indeksy współautorów]]. Zwraca null, gdy czegoś brakuje.
function zwarty(n, imiona, indeksy) {
  if (!n || typeof n.oid !== 'string' || !OID.test(n.oid)) return null;
  const a = n.author || {};
  const ta = Date.parse(a.date || '');
  const tc = Date.parse(n.committedDate || '');
  if (!Number.isFinite(ta) || !Number.isFinite(tc)) return null;
  const idx = (imie) => {
    const k = typeof imie === 'string' ? imie.trim() : '';
    if (!indeksy.has(k)) { indeksy.set(k, imiona.length); imiona.push(k); }
    return indeksy.get(k);
  };
  const p = n.parents && Number.isSafeInteger(n.parents.totalCount) ? n.parents.totalCount : 1;
  const wsp = wspolautorzyZTresci(n.message).map(idx);
  return [n.oid.slice(0, KROTKI), Math.floor(ta / 1000), Math.floor(tc / 1000), strefa(a.date), idx(a.name || ''), p, wsp];
}

const dzienUTC = (s) => new Date(s * 1000).toISOString().slice(0, 10);

// Liczby repozytorium w kształcie pliku starej (płaskie pola rekordu repozytorium), jak collect_git.py.
export function agreguj(stan) {
  const c = stan.c.slice().sort((x, y) => y[2] - x[2] || y[1] - x[1]);
  const dni = new Map(), godz = new Array(24).fill(0), tyg = new Array(7).fill(0), aut = new Map(), wsp = new Map();
  let merges = 0, first = null, last = null;
  for (const [, ta, , tz, ai, p, co] of c) {
    if (p > 1) merges++;
    const d = dzienUTC(ta);
    dni.set(d, (dni.get(d) || 0) + 1);
    godz[new Date((ta + tz * 60) * 1000).getUTCHours()]++;
    tyg[(new Date(ta * 1000).getUTCDay() + 6) % 7]++;
    const imie = stan.a[ai] ?? '';
    aut.set(imie, (aut.get(imie) || 0) + 1);
    for (const w of co || []) { const n = stan.a[w] ?? ''; wsp.set(n, (wsp.get(n) || 0) + 1); }
    if (first === null || ta < first) first = ta;
    if (last === null || ta > last) last = ta;
  }
  const najczestsze = (m) => [...m.entries()].map((e, i) => [e, i]).sort((x, y) => y[0][1] - x[0][1] || x[1] - y[1]).slice(0, 8).map(([e]) => e);
  let maxDay = null;
  for (const [d, n] of dni) if (!maxDay || n > maxDay[1]) maxDay = [d, n];
  return {
    commits: c.length, merges, first_ts: first, last_ts: last, active_days: dni.size,
    days: Object.fromEntries([...dni.entries()].sort((x, y) => (x[0] < y[0] ? -1 : 1))),
    hours: godz, weekdays: tyg, authors: najczestsze(aut), coauthors: najczestsze(wsp), max_day: maxDay,
  };
}

const POLA_COMMITA = 'oid committedDate message author { date name } parents { totalCount }';

// Głowy gałęzi wielu repozytoriów: { glowy: Map(nazwa -> Map(gałąź -> oid)), pelne: Set(nazwa), luki, zapytan, stop }.
async function glowy({ fetchFn, token, owner, nazwy, zapytan, prefiks = 'refs/heads/', klucz = '' }) {
  const wynik = { glowy: new Map(), domyslne: new Map(), pelne: new Set(), luki: [], zapytan: 0, stop: false };
  let kolejka = nazwy.map((n) => ({ nazwa: n, po: null, strona: 1 }));
  while (kolejka.length && !wynik.stop) {
    if (wynik.zapytan >= zapytan) { wynik.luki.push({ gdzie: 'commity', blad: 'zabrakło zapytań na głowy gałęzi: reszta w następnym kole' }); break; }
    const kawalek = kolejka.slice(0, REPO_W_ZAPYTANIU);
    kolejka = kolejka.slice(REPO_W_ZAPYTANIU);
    const dekl = ['$o: String!', ...kawalek.flatMap((_, j) => [`$n${j}: String!`, `$p${j}: String`])].join(', ');
    const ciala = kawalek.map((_, j) => `r${j}: repository(owner: $o, name: $n${j}) { defaultBranchRef { name } refs(refPrefix: "${prefiks}", first: 100, after: $p${j}) { pageInfo { hasNextPage endCursor } nodes { name target { __typename oid ... on Tag { target { __typename oid } } } } } }`).join('\n');
    const zm = { o: owner, ...Object.fromEntries(kawalek.flatMap((k, j) => [[`n${j}`, k.nazwa], [`p${j}`, k.po]])) };
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, `query(${dekl}) { ${ciala} }`, zm);
    if (o.blad) { wynik.luki.push({ gdzie: 'commity', blad: o.blad, ...(o.status ? { status: o.status } : {}) }); if (o.stop) wynik.stop = true; continue; }
    kawalek.forEach((k, j) => {
      const refs = o.dane[`r${j}`] && o.dane[`r${j}`].refs;
      const dom = o.dane[`r${j}`] && o.dane[`r${j}`].defaultBranchRef;
      if (dom && typeof dom.name === 'string') wynik.domyslne.set(k.nazwa, dom.name);
      const bledy = (o.bledy || []).filter((e) => e && Array.isArray(e.path) && e.path[0] === `r${j}`);
      if (!refs || !Array.isArray(refs.nodes) || bledy.length) { wynik.luki.push({ gdzie: 'commity', repo: k.nazwa, blad: 'GraphQL nie oddał gałęzi' + (bledy[0] ? ': ' + String(bledy[0].message || '').slice(0, 120) : '') }); return; }
      const m = wynik.glowy.get(k.nazwa) || new Map();
      for (const r of refs.nodes) {
        if (!r || typeof r.name !== 'string' || !r.target) continue;
        // tag z adnotacją wskazuje obiekt tagu, a dopiero ten commit; tag na drzewo albo plik nie ma historii
        const cel = r.target.__typename === 'Tag' ? r.target.target : r.target;
        if (cel && cel.__typename === 'Commit' && typeof cel.oid === 'string' && OID.test(cel.oid)) m.set(klucz + r.name, cel.oid);
      }
      wynik.glowy.set(k.nazwa, m);
      if (refs.pageInfo && refs.pageInfo.hasNextPage) {
        if (k.strona < STRON_GLOW) kolejka.push({ nazwa: k.nazwa, po: refs.pageInfo.endCursor, strona: k.strona + 1 });
        else wynik.luki.push({ gdzie: 'commity', repo: k.nazwa, blad: `więcej niż ${STRON_GLOW * 100} gałęzi: dalszych nie liczę` });
      } else wynik.pelne.add(k.nazwa);
    });
  }
  return wynik;
}

// Jedno koło: głowy, potem spacery. `stany` to Map(nazwa -> stan), zmieniana w miejscu. Zwraca { zmienione: Set(nazwa),
// zapytan, luki, nowe }.
export async function kolo({ fetchFn, token, owner, nazwy, stany, zapytan = 20 }) {
  const wynik = { zmienione: new Set(), zapytan: 0, luki: [], nowe: 0 };
  const lista = [...new Set((nazwy || []).filter((n) => typeof n === 'string' && WZOR_REPO.test(n)))];
  if (!token || !lista.length || zapytan < 1) return wynik;
  const g = await glowy({ fetchFn, token, owner, nazwy: lista, zapytan: Math.min(zapytan, Math.ceil(lista.length / REPO_W_ZAPYTANIU) + 2) });
  wynik.zapytan += g.zapytan;
  wynik.luki.push(...g.luki);
  if (g.stop) return wynik;
  const tg = await glowy({ fetchFn, token, owner, nazwy: lista, zapytan: Math.max(0, Math.min(zapytan - wynik.zapytan, Math.ceil(lista.length / REPO_W_ZAPYTANIU) + 2)), prefiks: 'refs/tags/', klucz: 'tag:' });
  wynik.zapytan += tg.zapytan;
  wynik.luki.push(...tg.luki);
  if (tg.stop) return wynik;
  for (const [n, m] of tg.glowy) { const gm = g.glowy.get(n); if (gm) for (const [k, v] of m) gm.set(k, v); }
  for (const n of [...g.pelne]) if (!tg.pelne.has(n)) g.pelne.delete(n);
  const znane = new Map(), indeksy = new Map();
  const zbiorZnanych = (nazwa) => {
    if (!znane.has(nazwa)) {
      const s = stany.get(nazwa);
      znane.set(nazwa, new Set(s.c.map((x) => x[0])));
      indeksy.set(nazwa, new Map(s.a.map((imie, i) => [imie, i])));
    }
    return znane.get(nazwa);
  };
  // nowe spacery od głów, których nie znamy (a nie są już w toku od tej samej głowy)
  for (const nazwa of lista) {
    const m = g.glowy.get(nazwa);
    if (!m) continue;
    if (!stany.has(nazwa)) stany.set(nazwa, pustyStan());
    const s = stany.get(nazwa);
    const z = zbiorZnanych(nazwa);
    const dom = g.domyslne.get(nazwa);
    const porzadek = [...m].sort((x, y) => Number(y[0] === dom) - Number(x[0] === dom));
    for (const [galaz, oid] of porzadek) {
      if (s.g[galaz] === oid && !s.k.some((k) => k.galaz === galaz)) continue;
      if (z.has(oid.slice(0, KROTKI))) { if (s.g[galaz] !== oid) { s.g[galaz] = oid; wynik.zmienione.add(nazwa); } continue; }
      s.k = s.k.filter((k) => k.galaz !== galaz);
      const doKonca = !s.c.length && !s.k.some((k) => k.doKonca);
      s.k.push({ galaz, oid, po: null, nowych: 0, stron: 0, ...(doKonca ? { doKonca: true } : {}) });
      s.g[galaz] = oid;
      wynik.zmienione.add(nazwa);
    }
    // gałęzie, których już nie ma: zapominamy ich głowy (commity zostają: stara liczy to, co jest w klonie, a scalone zostają w historii)
    if (g.pelne.has(nazwa)) for (const galaz of Object.keys(s.g)) if (!m.has(galaz)) { delete s.g[galaz]; s.k = s.k.filter((k) => k.galaz !== galaz); wynik.zmienione.add(nazwa); }
    if (!s.k.length && !s.gotowe && g.pelne.has(nazwa)) { s.gotowe = true; wynik.zmienione.add(nazwa); }
  }
  // spacery: najpierw repozytoria, które jeszcze nie są gotowe (żeby jak najszybciej zastąpiły plik), w kolejności listy
  for (;;) {
    if (wynik.zapytan >= zapytan) { if (lista.some((n) => stany.get(n) && stany.get(n).k.length)) wynik.luki.push({ gdzie: 'commity', blad: 'zabrakło zapytań na spacery: reszta w następnym kole' }); break; }
    const zadania = [];
    for (const nazwa of lista) {
      const s = stany.get(nazwa);
      if (!s) continue;
      for (const k of s.k.slice().sort((x, y) => Number(!!y.doKonca) - Number(!!x.doKonca))) { if (zadania.length < SPACEROW_W_ZAPYTANIU) zadania.push({ nazwa, k }); }
      if (zadania.length >= SPACEROW_W_ZAPYTANIU) break;
    }
    if (!zadania.length) break;
    const dekl = ['$o: String!', ...zadania.flatMap((_, j) => [`$n${j}: String!`, `$h${j}: GitObjectID!`, `$p${j}: String`])].join(', ');
    const ciala = zadania.map((_, j) => `s${j}: repository(owner: $o, name: $n${j}) { object(oid: $h${j}) { ... on Commit { history(first: ${STRONA}, after: $p${j}) { pageInfo { hasNextPage endCursor } nodes { ${POLA_COMMITA} } } } } }`).join('\n');
    const zm = { o: owner, ...Object.fromEntries(zadania.flatMap((z, j) => [[`n${j}`, z.nazwa], [`h${j}`, z.k.oid], [`p${j}`, z.k.po]])) };
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, `query(${dekl}) { ${ciala} }`, zm);
    if (o.blad) { wynik.luki.push({ gdzie: 'commity', blad: o.blad, ...(o.status ? { status: o.status } : {}) }); if (o.stop) break; continue; }
    zadania.forEach((z, j) => {
      const s = stany.get(z.nazwa);
      const h = o.dane[`s${j}`] && o.dane[`s${j}`].object && o.dane[`s${j}`].object.history;
      const bledy = (o.bledy || []).filter((e) => e && Array.isArray(e.path) && e.path[0] === `s${j}`);
      if (!h || !Array.isArray(h.nodes) || bledy.length) {
        wynik.luki.push({ gdzie: 'commity', repo: z.nazwa, blad: `historia gałęzi ${z.k.galaz} nie przyszła` + (bledy[0] ? ': ' + String(bledy[0].message || '').slice(0, 120) : '') });
        // głowa, której już nie ma (gałąź przesunięta albo usunięta w międzyczasie): spacer odpada, następne koło zacznie od nowej
        s.k = s.k.filter((k) => k !== z.k);
        delete s.g[z.k.galaz];
        wynik.zmienione.add(z.nazwa);
        return;
      }
      const zn = zbiorZnanych(z.nazwa);
      const idx = indeksy.get(z.nazwa);
      let nowych = 0;
      for (const n of h.nodes) {
        const krotki = n && typeof n.oid === 'string' ? n.oid.slice(0, KROTKI) : null;
        if (!krotki || zn.has(krotki)) continue;
        const c = zwarty(n, s.a, idx);
        if (!c) continue;
        s.c.push(c);
        zn.add(krotki);
        nowych++;
      }
      z.k.stron++;
      z.k.nowych += nowych;
      wynik.nowe += nowych;
      wynik.zmienione.add(z.nazwa);
      // dalej, gdy historia się nie skończyła i ta strona coś dała (pierwszy spacer repozytorium idzie do samego początku)
      if (h.pageInfo && h.pageInfo.hasNextPage && (nowych > 0 || z.k.doKonca)) z.k.po = h.pageInfo.endCursor;
      else s.k = s.k.filter((k) => k !== z.k);
      if (!s.k.length) s.gotowe = true;
    });
  }
  return wynik;
}

// Koło z odczytem i zapisem stanów w domu (meta). Zapis tylko repozytoriów, które się zmieniły.
export async function koloWDomu({ czytaj, zapisz, teraz = Date.now(), ...reszta }) {
  const stany = new Map();
  for (const n of reszta.nazwy || []) if (typeof n === 'string' && WZOR_REPO.test(n)) stany.set(n, czytajStan(czytaj(kluczStanu(n))));
  let w;
  try { w = await kolo({ ...reszta, stany }); } catch (e) { return { zmienione: new Set(), zapytan: 0, luki: [{ gdzie: 'commity', blad: 'nieoczekiwany błąd: ' + krotko(e) }], nowe: 0, gotowe: 0 }; }
  for (const n of w.zmienione) { const s = stany.get(n); s.t = teraz; zapisz(kluczStanu(n), JSON.stringify(s)); }
  // znak zmiany: dokument twarzy (jaskinia-dane.mjs) składa się od nowa, gdy liczby się zmieniły, choć w rzeczach nie było aktu
  if (w.zmienione.size) zapisz(KLUCZ_ZNAKU, String(teraz));
  w.gotowe = [...stany.values()].filter((s) => s.gotowe).length;
  // spacery, które czekają na następne koło (pierwsze przeliczenie): obserwator budzi się wtedy szybciej (miejsce-do.mjs)
  w.w_toku = [...stany.values()].reduce((n, s) => n + s.k.length, 0);
  return w;
}

// Liczby gotowych repozytoriów do dokumentu twarzy: Map(nazwa -> { ...agreguj(stan), stan_na }).
export function liczbyZDomu(czytaj, nazwy) {
  const m = new Map();
  for (const n of nazwy || []) {
    if (typeof n !== 'string' || !WZOR_REPO.test(n)) continue;
    const s = czytajStan(czytaj(kluczStanu(n)));
    if (!s.gotowe || !s.c.length) continue;
    m.set(n, { ...agreguj(s), stan_na: s.t ? new Date(s.t).toISOString() : null });
  }
  return m;
}
