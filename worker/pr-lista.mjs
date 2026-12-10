// Otwarte PR, pierwszy PR i otwarte zgłoszenia repozytoriów w pamięci domu (A1 grupa 2, 10 XII 2026, Opus Code).
//
// Po co. Twarz pokazuje przy repozytorium listę otwartych PR z tytułem i początkiem opisu, datę pierwszego PR i otwarte zgłoszenia.
// Do 10 XII szły z pliku starej Jaskini, a liczby PR już z domu, więc przy Jaskini stało „0 otwartych” obok siedmiu otwartych PR
// z pliku sprzed 8 godzin. Te same znaczenia co w starej (jej tools/build.py): 12 ostatnio zmienianych otwartych PR {n, t, draft,
// head, upd, body}, gdzie body to opis PR obcięty do 420 znaków; first = najwcześniejsze utworzenie PR; issues = otwarte zgłoszenia
// {n, t} od najnowszego.
//
// Jak. Listę bez opisów daje zapytanie podsumowania (graf.mjs: pr_lista, pr_pierwszy, zgloszenia_lista), raz na obejście dla
// wszystkich repozytoriów. Opis PR bywa długi (kilka KB), więc dom dociąga go tylko dla PR nowego albo zmienionego (inne `upd`),
// po kilkanaście w jednym zapytaniu i najwyżej `zapytan` zapytań na obejście; reszta w następnym. Wynik leży w jednym wpisie meta
// `pochodne:jaskinia:pr` (przedrostek „pochodne:” nie idzie do wywozu Miejsca: da się go odtworzyć z GitHuba), a nie w rzeczach
// repo/1: każda zmiana PR robiłaby wersję rzeczy (ok. 20 zapisanych wierszy), a tu jest jednym zapisem wiersza. Zapis tylko przy
// zmianie. Obok krótki znak (`pochodne:jaskinia:pr:znak`), po którym składanie dokumentu twarzy wie, że ma złożyć go od nowa.
// Nieznane to nie zero: repozytorium, którego odpowiedź nie przyszła w całości, zostaje takie, jakie było.

import { zapytaj } from './graf.mjs';

export const KLUCZ_PR = 'pochodne:jaskinia:pr';
export const KLUCZ_PR_ZNAK = 'pochodne:jaskinia:pr:znak';
export const DLUGOSC_OPISU = 420;
const OPISOW_W_ZAPYTANIU = 15;
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;

export function czytajListy(napis) {
  try {
    const o = JSON.parse(napis || 'null');
    return o && typeof o === 'object' && !Array.isArray(o) && o.repo && typeof o.repo === 'object' && !Array.isArray(o.repo) ? o : { w: 1, repo: {} };
  } catch { return { w: 1, repo: {} }; }
}

// Opis jak w starej: (body or "").strip()[:420].
export const krotkiOpis = (body) => (typeof body === 'string' ? body.trim().slice(0, DLUGOSC_OPISU) : '');

// Jedno koło: `graf` to wynik podsumowania (graf.mjs: repo, pewne), `nazwy` to mapa nazwa małymi literami -> { pelna, nazwa }.
// Zwraca { zapytan, zmienione, opisow, czeka, luki }; zapisuje meta tylko przy zmianie.
export async function odswiezListy({ fetchFn = fetch, token, owner, graf, nazwy, czytaj, zapisz, teraz = Date.now(), zapytan = 3 }) {
  const wynik = { zapytan: 0, zmienione: 0, opisow: 0, czeka: 0, luki: [] };
  if (!graf || !graf.repo || !token) return wynik;
  const stan = czytajListy(czytaj(KLUCZ_PR));
  const przed = czytajListy(JSON.stringify(stan));
  // 1. nowe listy z podsumowania; opis zostaje z poprzedniego stanu tylko dla tego samego PR z tym samym `upd`
  const braki = [];
  for (const [mala, f] of graf.repo) {
    if (!graf.pewne.has(mala) || !f || !Array.isArray(f.pr_lista)) continue;
    const kto = nazwy.get(mala);
    if (!kto) continue;
    const bylo = stan.repo[kto.pelna] || null;
    const stare = new Map((bylo && Array.isArray(bylo.lista) ? bylo.lista : []).map((p) => [p.n, p]));
    const lista = f.pr_lista.map((p) => {
      const s = stare.get(p.n);
      if (s && s.upd === p.upd && typeof s.body === 'string') return { ...p, body: s.body };
      braki.push({ pelna: kto.pelna, nazwa: kto.nazwa, n: p.n });
      return { ...p, body: null };
    });
    stan.repo[kto.pelna] = { lista, pierwszy: f.pr_pierwszy ?? null, zgloszenia: Array.isArray(f.zgloszenia_lista) ? f.zgloszenia_lista : [], stan_na: new Date(teraz).toISOString() };
  }
  // 2. opisy nowych i zmienionych PR: po kilkanaście w zapytaniu, najwyżej `zapytan` zapytań
  for (let i = 0; i < braki.length && wynik.zapytan < zapytan; i += OPISOW_W_ZAPYTANIU) {
    const kawalek = braki.slice(i, i + OPISOW_W_ZAPYTANIU).filter((b) => WZOR_REPO.test(b.nazwa));
    if (!kawalek.length) continue;
    const deklaracje = ['$o: String!', ...kawalek.map((_, j) => `$n${j}: String!, $p${j}: Int!`)].join(', ');
    const ciala = kawalek.map((_, j) => `b${j}: repository(owner: $o, name: $n${j}) { pullRequest(number: $p${j}) { number body } }`).join('\n');
    const zmienne = { o: owner, ...Object.fromEntries(kawalek.flatMap((b, j) => [[`n${j}`, b.nazwa], [`p${j}`, b.n]])) };
    wynik.zapytan++;
    const o = await zapytaj(fetchFn, token, `query(${deklaracje}) { ${ciala} }`, zmienne);
    if (o.blad) { wynik.luki.push({ gdzie: 'pr', blad: o.blad, ...(o.status ? { status: o.status } : {}) }); if (o.stop) break; continue; }
    kawalek.forEach((b, j) => {
      const pr = o.dane[`b${j}`] && o.dane[`b${j}`].pullRequest;
      if (!pr || pr.number !== b.n) return;
      const wpis = (stan.repo[b.pelna] && stan.repo[b.pelna].lista || []).find((p) => p.n === b.n);
      if (wpis) { wpis.body = krotkiOpis(pr.body); wynik.opisow++; }
    });
  }
  for (const r of Object.values(stan.repo)) for (const p of r.lista || []) if (p.body === null) wynik.czeka++;
  // 3. zapis tylko przy zmianie treści (sam czas stan_na zmiany nie robi): jeden wiersz listy i jeden znaku
  const tresc = (r) => (r ? JSON.stringify({ ...r, stan_na: undefined }) : null);
  wynik.zmienione = Object.keys(stan.repo).filter((k) => tresc(stan.repo[k]) !== tresc(przed.repo[k])).length;
  if (wynik.zmienione) {
    stan.w = 1;
    zapisz(KLUCZ_PR, JSON.stringify(stan));
    zapisz(KLUCZ_PR_ZNAK, new Date(teraz).toISOString());
  }
  return wynik;
}

// Dla składania dokumentu twarzy: pełna nazwa -> { open_list, first, issues } w kształcie pliku starej. Opis jeszcze nie dociągnięty
// to pusty napis (twarz pokazuje wtedy sam tytuł); lista jest z domu, więc nie stoi obok niej stara lista z pliku.
export function listyDlaTwarzy(napis) {
  const stan = czytajListy(napis);
  const wyn = new Map();
  for (const [pelna, r] of Object.entries(stan.repo)) {
    if (!r || !Array.isArray(r.lista)) continue;
    wyn.set(pelna, {
      open_list: r.lista.map((p) => ({ n: p.n, t: p.t, draft: p.draft, head: p.head, upd: p.upd, body: typeof p.body === 'string' ? p.body : '' })),
      first: r.pierwszy ?? null,
      issues: (Array.isArray(r.zgloszenia) ? r.zgloszenia : []).map((i) => ({ n: i.n, t: i.t })),
    });
  }
  return wyn;
}
