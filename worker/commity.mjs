// Commity liczone przez sam dom (pępowina, część 2; Opus Code, 8 XII 2026 wieczorem).
//
// Po co. Liczbę commitów, commity dzień po dniu, godziny, dni tygodnia, autorów, współautorów, scalenia oraz pierwszy i ostatni
// commit liczyła dotąd tylko stara Jaskinia (tools/collect_git.py: `git log --all` na pełnych klonach), a dom brał je z jej
// pliku, który jej automat odświeża co kilka do kilkunastu godzin. Przez to pasek twarzy mówił „dane sprzed 12 godz.”, a gdyby
// stara zgasła, statystyki stanęłyby na zawsze. Tu dom liczy to sam, z GitHuba (GraphQL, ten sam token co graf.mjs), przy
// każdym obejściu: świeże commity są w Jaskini najpóźniej po jednym kole obserwatora.
//
// Te same znaczenia co w starej, żeby liczby zgadzały się jeden do jednego (sprawdzian na prawdziwym pliku: commity-porownaj.mjs):
//   - wszystkie gałęzie i tagi, każdy commit raz (zbiór identyfikatorów na repo);
//   - dzień i dzień tygodnia z czasu AUTORA w UTC (poniedziałek = 0), godzina z czasu autora w JEGO strefie (jak %ai);
//   - autor po imieniu z gita, współautorzy z przypisów Co-authored-by czytanych z treści jak git;
//   - scalenie to commit z więcej niż jednym rodzicem;
//   - kolejność przy remisach jak w starej: commity od najnowszego (czas commita), pierwszy widziany wygrywa.
//
// Jak chodzi (druga wersja, po niezależnym ataku 8 XII: pierwsza zgadywała koniec spaceru i przy przesuniętej głowie albo błędzie
// GitHuba w trakcie pierwszego przeliczenia ogłaszała repozytorium policzonym z zaniżoną liczbą).
//   - Stan repozytorium leży w domu (meta `pochodne:commity:v2:<repo>`; przedrostek „pochodne:” nie idzie do wywozu Miejsca,
//     bo da się go odtworzyć): znane commity w zwartej postaci, głowy gałęzi i tagów, spacery w toku i znacznik `p`.
//   - Każde koło: głowy wszystkich gałęzi i tagów wszystkich repozytoriów (kilkanaście repozytoriów w jednym zapytaniu), potem
//     spacery w głąb historii stronami po sto, wiele naraz w jednym zapytaniu.
//   - Spacer PEŁNY idzie od głowy domyślnej gałęzi do samego początku historii. Dopóki choć jeden taki nie dojdzie do końca,
//     znacznik `p` jest fałszem, repozytorium nie jest gotowe, a pełny spacer jest zawsze w stanie (po przesunięciu głowy dalej
//     idzie swoją drogą, po błędzie GitHuba zaczyna od bieżącej głowy).
//   - Spacer ZWYKŁY (nowa głowa gałęzi albo taga) idzie, dopóki zostaje choć jeden rodzic nowego commita, którego dom nie zna.
//     To nie zgaduje: historia gałęzi zawiera wszystkich jej przodków, więc każdy brakujący rodzic w końcu się pojawi.
//   - Gotowe = `p` i żadnego spaceru w toku. Dopiero wtedy liczby zastępują plik starej.
// Status: próba (TYMCZASOWE.md). Nieznane to nie zero: błąd daje lukę i zostawia stan, jaki był.

import { zapytaj } from './graf.mjs';

export const PREFIKS_STANU = 'pochodne:commity:v2:';
export const KLUCZ_ZNAKU = 'pochodne:commity:znak';
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;
const OID = /^[0-9a-f]{40}$/;
const KROTKI = 12;
const REPO_W_ZAPYTANIU = 12;
const SPACEROW_W_ZAPYTANIU = 8;
const STRONA = 100;
const STRON_GLOW = 3;
const RODZICOW = 6;
const krotko = (e) => String((e && e.message) || e).slice(0, 160);

export const kluczStanu = (nazwa) => PREFIKS_STANU + String(nazwa).toLowerCase();

export function pustyStan() {
  return { w: 2, a: [], c: [], g: {}, k: [], p: false, gotowe: false, t: 0 };
}

const zwartyPoprawny = (x) => Array.isArray(x) && x.length >= 6 && typeof x[0] === 'string' && Number.isFinite(x[1]) && Number.isFinite(x[2]) && Number.isFinite(x[3]) && Number.isSafeInteger(x[4]) && Number.isSafeInteger(x[5]);

export function czytajStan(napis) {
  try {
    const o = JSON.parse(napis || 'null');
    if (!o || o.w !== 2 || !Array.isArray(o.a) || !Array.isArray(o.c) || !o.g || typeof o.g !== 'object' || Array.isArray(o.g) || !Array.isArray(o.k)) return pustyStan();
    // zły wpis (np. ręcznie poprawiona meta) odpada, zamiast wywracać liczenie całego repozytorium
    o.c = o.c.filter(zwartyPoprawny);
    o.k = o.k.filter((k) => k && typeof k === 'object' && typeof k.galaz === 'string' && typeof k.oid === 'string' && OID.test(k.oid));
    for (const k of o.k) if (!Array.isArray(k.braki)) k.braki = [];
    o.p = o.p === true;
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
// Sprawdzone z gitem na 855 commitach tego repozytorium: 0 różnic. Znane różnice w przypadkach brzegowych (atak 8 XII: 3 z 19
// sztucznych przykładów, m.in. linia --- tuż po przypisach) zostają, bo na prawdziwych danych nie wystąpiły.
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
  const c = stan.c.filter(zwartyPoprawny).sort((x, y) => y[2] - x[2] || y[1] - x[1]);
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
    for (const w of Array.isArray(co) ? co : []) { const n = stan.a[w] ?? ''; wsp.set(n, (wsp.get(n) || 0) + 1); }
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

const POLA_COMMITA = `oid committedDate message author { date name } parents(first: ${RODZICOW}) { totalCount nodes { oid } }`;
// cel referencji do commita: tag z adnotacją wskazuje obiekt tagu, ten commit albo kolejny tag (dwa poziomy)
const CEL = 'target { __typename oid ... on Tag { target { __typename oid ... on Tag { target { __typename oid } } } } }';
function commitCelu(t) {
  let x = t;
  for (let i = 0; i < 3 && x && x.__typename === 'Tag'; i++) x = x.target;
  return x && x.__typename === 'Commit' && typeof x.oid === 'string' && OID.test(x.oid) ? x.oid : null;
}

// Głowy referencji wielu repozytoriów: { glowy: Map(nazwa -> Map(klucz -> oid)), domyslne: Map(nazwa -> gałąź), pelne: Set,
// luki, zapytan, stop }.
async function glowy({ fetchFn, token, owner, nazwy, zapytan, prefiks = 'refs/heads/', klucz = '' }) {
  const wynik = { glowy: new Map(), domyslne: new Map(), pelne: new Set(), luki: [], zapytan: 0, stop: false };
  let kolejka = nazwy.map((n) => ({ nazwa: n, po: null, strona: 1 }));
  while (kolejka.length && !wynik.stop) {
    if (wynik.zapytan >= zapytan) { wynik.luki.push({ gdzie: 'commity', blad: 'zabrakło zapytań na głowy: reszta w następnym kole' }); break; }
    const kawalek = kolejka.slice(0, REPO_W_ZAPYTANIU);
    kolejka = kolejka.slice(REPO_W_ZAPYTANIU);
    const dekl = ['$o: String!', ...kawalek.flatMap((_, j) => [`$n${j}: String!`, `$p${j}: String`])].join(', ');
    const ciala = kawalek.map((_, j) => `r${j}: repository(owner: $o, name: $n${j}) { defaultBranchRef { name } refs(refPrefix: "${prefiks}", first: 100, after: $p${j}) { pageInfo { hasNextPage endCursor } nodes { name ${CEL} } } }`).join('\n');
    const zm = { o: owner, ...Object.fromEntries(kawalek.flatMap((k, j) => [[`n${j}`, k.nazwa], [`p${j}`, k.po]])) };
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, `query(${dekl}) { ${ciala} }`, zm);
    if (o.blad) { wynik.luki.push({ gdzie: 'commity', blad: o.blad, ...(o.status ? { status: o.status } : {}) }); if (o.stop) wynik.stop = true; continue; }
    kawalek.forEach((k, j) => {
      const r = o.dane[`r${j}`];
      const refs = r && r.refs;
      if (r && r.defaultBranchRef && typeof r.defaultBranchRef.name === 'string') wynik.domyslne.set(k.nazwa, r.defaultBranchRef.name);
      const bledy = (o.bledy || []).filter((e) => e && Array.isArray(e.path) && e.path[0] === `r${j}`);
      if (!refs || !Array.isArray(refs.nodes) || bledy.length) { wynik.luki.push({ gdzie: 'commity', repo: k.nazwa, blad: 'GraphQL nie oddał referencji' + (bledy[0] ? ': ' + String(bledy[0].message || '').slice(0, 120) : '') }); return; }
      const m = wynik.glowy.get(k.nazwa) || new Map();
      for (const x of refs.nodes) {
        if (!x || typeof x.name !== 'string') continue;
        const cel = commitCelu(x.target);
        if (cel) m.set(klucz + x.name, cel);
      }
      wynik.glowy.set(k.nazwa, m);
      if (refs.pageInfo && refs.pageInfo.hasNextPage) {
        if (k.strona < STRON_GLOW) kolejka.push({ nazwa: k.nazwa, po: refs.pageInfo.endCursor, strona: k.strona + 1 });
        else wynik.luki.push({ gdzie: 'commity', repo: k.nazwa, blad: `więcej niż ${STRON_GLOW * 100} referencji: dalszych nie liczę` });
      } else wynik.pelne.add(k.nazwa);
    });
  }
  return wynik;
}

// Jedno koło: głowy, potem spacery. `stany` to Map(nazwa -> stan), zmieniana w miejscu.
// Zwraca { zmienione: Set(nazwa), zapytan, luki, nowe }.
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

  for (const nazwa of lista) {
    const m = g.glowy.get(nazwa);
    if (!m) continue;
    if (!stany.has(nazwa)) stany.set(nazwa, pustyStan());
    const s = stany.get(nazwa);
    const z = zbiorZnanych(nazwa);
    const dom = g.domyslne.get(nazwa);
    // pełny spacer po domyślnej gałęzi, dopóki choć jeden nie doszedł do końca historii (także po przesunięciu głowy i po błędzie)
    if (!s.p && !s.k.some((k) => k.doKonca)) {
      const glowa = (dom && m.get(dom)) || null;
      if (glowa) { s.k.push({ galaz: dom, oid: glowa, po: null, braki: [], nowych: 0, stron: 0, doKonca: true }); wynik.zmienione.add(nazwa); }
      else if (g.pelne.has(nazwa) && !m.size) { s.p = true; wynik.zmienione.add(nazwa); } // puste repozytorium: nie ma czego liczyć
    }
    for (const [galaz, oid] of m) {
      if (s.g[galaz] === oid) continue;
      s.g[galaz] = oid;
      wynik.zmienione.add(nazwa);
      // nowa głowa: zwykły spacer tej referencji zastępuje poprzedni (pełny zostaje, bo jego droga dalej jest właściwa)
      s.k = s.k.filter((k) => k.galaz !== galaz || k.doKonca);
      // bez zwykłego spaceru tam, gdzie właśnie od tej głowy rusza pełny (te same strony dwa razy)
      if (!z.has(oid.slice(0, KROTKI)) && !s.k.some((k) => k.doKonca && k.oid === oid)) s.k.push({ galaz, oid, po: null, braki: [], nowych: 0, stron: 0 });
    }
    // referencje, których już nie ma: zapominamy ich głowy i zwykłe spacery (commity zostają policzone; TYMCZASOWE.md)
    if (g.pelne.has(nazwa)) {
      for (const galaz of Object.keys(s.g)) if (!m.has(galaz)) { delete s.g[galaz]; s.k = s.k.filter((k) => k.galaz !== galaz || k.doKonca); wynik.zmienione.add(nazwa); }
    }
    const gotowe = s.p && !s.k.length;
    if (s.gotowe !== gotowe) { s.gotowe = gotowe; wynik.zmienione.add(nazwa); }
  }

  // spacery: pełne przed zwykłymi, w kolejności listy repozytoriów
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
      wynik.zmienione.add(z.nazwa);
      if (!h || !Array.isArray(h.nodes) || bledy.length) {
        wynik.luki.push({ gdzie: 'commity', repo: z.nazwa, blad: `historia ${z.k.galaz} nie przyszła` + (bledy[0] ? ': ' + String(bledy[0].message || '').slice(0, 120) : '') });
        if (z.k.doKonca) {
          // pełny spacer nie odpada: w następnym kole zaczyna od bieżącej głowy domyślnej (to, co już policzone, zostaje)
          const dom = Object.prototype.hasOwnProperty.call(s.g, z.k.galaz) ? s.g[z.k.galaz] : null;
          z.k.oid = dom && OID.test(dom) ? dom : z.k.oid;
          z.k.po = null;
          z.k.braki = [];
        } else {
          // zwykły spacer odpada, a głowa wraca do nieznanych: następne koło zacznie od nowa
          s.k = s.k.filter((k) => k !== z.k);
          delete s.g[z.k.galaz];
        }
        return;
      }
      const zn = zbiorZnanych(z.nazwa);
      const idx = indeksy.get(z.nazwa);
      const braki = new Set(z.k.braki);
      let nowych = 0, niepewny = false;
      for (const n of h.nodes) {
        const krotki = n && typeof n.oid === 'string' ? n.oid.slice(0, KROTKI) : null;
        if (!krotki) continue;
        braki.delete(krotki);
        if (zn.has(krotki)) continue;
        const c = zwarty(n, s.a, idx);
        if (!c) continue;
        s.c.push(c);
        zn.add(krotki);
        nowych++;
        const rodzice = n.parents && Array.isArray(n.parents.nodes) ? n.parents.nodes : [];
        for (const r of rodzice) if (r && typeof r.oid === 'string' && OID.test(r.oid) && !zn.has(r.oid.slice(0, KROTKI))) braki.add(r.oid.slice(0, KROTKI));
        // commit z większą liczbą rodziców, niż pytamy: nie znamy wszystkich, więc ten spacer idzie do końca historii
        if (n.parents && Number.isSafeInteger(n.parents.totalCount) && n.parents.totalCount > rodzice.length) niepewny = true;
      }
      // brakujący rodzic mógł się pojawić w innym spacerze tego koła
      for (const b of [...braki]) if (zn.has(b)) braki.delete(b);
      if (niepewny) z.k.doKonca = true;
      z.k.stron++;
      z.k.nowych += nowych;
      wynik.nowe += nowych;
      const dalej = !!(h.pageInfo && h.pageInfo.hasNextPage) && (z.k.doKonca || braki.size > 0);
      if (dalej) { z.k.po = h.pageInfo.endCursor; z.k.braki = [...braki]; }
      else {
        if (z.k.doKonca && !(h.pageInfo && h.pageInfo.hasNextPage)) s.p = true; // historia przeszła do samego początku
        s.k = s.k.filter((k) => k !== z.k);
      }
      s.gotowe = s.p && !s.k.length;
    });
  }
  return wynik;
}

// Koło z odczytem i zapisem stanów w domu (meta). Zapis tylko repozytoriów, które się zmieniły. Błąd zapisu nie wychodzi
// poza tę funkcję: obejście obserwatora zapisuje dalej rzeczy repo/1, a liczenie spróbuje w następnym kole (atak 8 XII, B1).
export async function koloWDomu({ czytaj, zapisz, teraz = Date.now(), ...reszta }) {
  const stany = new Map();
  for (const n of reszta.nazwy || []) if (typeof n === 'string' && WZOR_REPO.test(n)) stany.set(n, czytajStan(czytaj(kluczStanu(n))));
  let w;
  try { w = await kolo({ ...reszta, stany }); } catch (e) { return { zmienione: new Set(), zapytan: 0, luki: [{ gdzie: 'commity', blad: 'nieoczekiwany błąd: ' + krotko(e) }], nowe: 0, gotowe: 0, w_toku: 0 }; }
  let zapisane = 0;
  for (const n of w.zmienione) {
    const s = stany.get(n);
    s.t = teraz;
    try { zapisz(kluczStanu(n), JSON.stringify(s)); zapisane++; } catch (e) { w.luki.push({ gdzie: 'commity', repo: n, blad: 'dom nie zapisał stanu liczenia: ' + krotko(e) }); }
  }
  // znak zmiany: dokument twarzy (jaskinia-dane.mjs) składa się od nowa, gdy liczby się zmieniły, choć w rzeczach nie było aktu
  if (zapisane) { try { zapisz(KLUCZ_ZNAKU, String(teraz)); } catch { /* znak to wygoda: dokument przeliczy się przy następnym akcie */ } }
  w.gotowe = [...stany.values()].filter((s) => s.gotowe).length;
  // spacery, które czekają na następne koło (pierwsze przeliczenie): obserwator budzi się wtedy szybciej (miejsce-do.mjs)
  w.w_toku = [...stany.values()].reduce((n, s) => n + s.k.length, 0);
  return w;
}

// Liczby gotowych repozytoriów do dokumentu twarzy: Map(nazwa -> { ...agreguj(stan), stan_na }). Repozytorium, którego
// stanu nie da się przeczytać albo policzyć, po prostu nie ma wpisu (twarz bierze wtedy plik).
export function liczbyZDomu(czytaj, nazwy) {
  const m = new Map();
  for (const n of nazwy || []) {
    if (typeof n !== 'string' || !WZOR_REPO.test(n)) continue;
    try {
      const s = czytajStan(czytaj(kluczStanu(n)));
      if (!s.gotowe || !s.p || s.k.length || !s.c.length) continue;
      m.set(n, { ...agreguj(s), stan_na: s.t ? new Date(s.t).toISOString() : null });
    } catch { /* bez wpisu */ }
  }
  return m;
}
