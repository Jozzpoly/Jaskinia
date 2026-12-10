// Rzut oka: czy od ostatniego pełnego obejścia ktoś coś wypchnął do któregokolwiek repozytorium (A1, 10 XII 2026, Opus Code).
//
// Po co. Do 10 XII obserwator chodził co 30 minut i zasypiał po dobie bez gości, więc pierwszy, kto otwierał Jaskinię po
// przerwie, widział dane sprzed godzin. Pełne obejście kosztuje ok. 2 200 wierszy czytanych i ponad 20 zapisanych (pomiar
// pod jego adresem 10 XII 03:15 UTC, `obserwator.ostatnia_proba.wiersze` w /api/srodowisko/opis), więc nie da się go puszczać
// co dwie minuty. Rzut oka to jedno zapytanie GraphQL o chwilę ostatniego pushu każdego publicznego repozytorium (ok. 1 punkt
// limitu GitHuba) i jeden odczyt meta. Gdy nic się nie zmieniło, commity, gałęzie i głowy są te same, co przy ostatnim pełnym
// obejściu, więc dom może uczciwie powiedzieć „sprawdzone przed chwilą”. Gdy coś się zmieniło, obserwator robi pełne obejście.
//
// `pushedAt` GitHuba rośnie od każdego pushu na dowolną gałąź i od każdego taga (także od automatu danych starej Jaskini), więc
// rzut oka czasem wywoła pełne obejście bez nowego commita. To koszt fałszywego alarmu, nie błąd: lepiej sprawdzić raz za dużo,
// niż przegapić commit. Nie łapie za to zmian bez pushu (PR otwarty z istniejącej gałęzi, koniec przebiegu CI): te przynosi
// pełne obejście co pół godziny i jedno dodatkowe kilka minut po każdej zmianie (miejsce-do.mjs).
//
// Zasady obserwatora obowiązują i tu: nieznane to nie zero (błąd zwraca `ok: false` i niczego nie ogłasza), token nie trafia
// do żadnego komunikatu.
import { zapytaj } from './graf.mjs';

export const KLUCZ_PCHNIEC = 'pochodne:obserwator:pchniecia';
const STRON = 3;
const WZOR_REPO = /^[A-Za-z0-9._-]{1,100}$/;

const ZAPYTANIE = `query($o: String!, $po: String) { user(login: $o) {
  repositories(first: 100, after: $po, privacy: PUBLIC, ownerAffiliations: [OWNER]) { pageInfo { hasNextPage endCursor } nodes { name pushedAt } } } }`;

// Mapa {nazwa repozytorium: chwila ostatniego pushu} z zapisu w domu; zły zapis to pusta mapa (pełne obejście ją odtworzy).
export function czytajPchniecia(napis) {
  try {
    const o = JSON.parse(napis || 'null');
    if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
    const w = {};
    for (const [k, v] of Object.entries(o)) if (WZOR_REPO.test(k) && typeof v === 'string' && v.length <= 40) w[k] = v;
    return w;
  } catch { return {}; }
}

// Różnica dwóch map: nazwy repozytoriów nowych, zniknionych i takich, w których był push.
export function roznica(bylo, jest) {
  const zmiany = [];
  for (const [k, v] of Object.entries(jest)) if (bylo[k] !== v) zmiany.push(k);
  for (const k of Object.keys(bylo)) if (!(k in jest)) zmiany.push(k);
  return zmiany.sort();
}

// Jeden rzut oka. Wynik: { ok: true, mapa, zmiany: [...] } albo { ok: false, blad }. `zmiany` liczone względem mapy zapisanej
// w domu przy ostatnim pełnym obejściu (czytaj(KLUCZ_PCHNIEC)); pusta zapisana mapa to „wszystko nowe”.
export async function rzutOka({ fetchFn = fetch, token = null, owner, czytaj = () => null } = {}) {
  if (!token) return { ok: false, blad: 'rzut oka wymaga tokenu GitHuba' };
  // komunikat sieci potrafi nieść nagłówek żądania: token zasłonięty, zanim cokolwiek z błędu pójdzie dalej
  const czysc = (t) => String(t).split(String(token)).join('[token]').slice(0, 200);
  const mapa = {};
  let po = null, zapytan = 0;
  for (let strona = 0; strona < STRON; strona++) {
    zapytan++;
    const o = await zapytaj(fetchFn, token, ZAPYTANIE, { o: owner, po });
    if (o.blad) return { ok: false, blad: czysc(o.blad), zapytan };
    const lista = o.dane && o.dane.user && o.dane.user.repositories;
    if (!lista || !Array.isArray(lista.nodes)) return { ok: false, blad: 'GraphQL nie oddał listy repozytoriów', zapytan };
    if (Array.isArray(o.bledy) && o.bledy.length) return { ok: false, blad: 'GraphQL oddał listę częściowo: ' + String(o.bledy[0] && o.bledy[0].message || 'błąd').slice(0, 120), zapytan };
    for (const r of lista.nodes) {
      if (!r || typeof r.name !== 'string' || !WZOR_REPO.test(r.name)) continue;
      // repozytorium bez żadnego pushu (puste) ma pushedAt null: zapisujemy pusty napis, żeby jego pierwszy push był zmianą
      mapa[r.name] = typeof r.pushedAt === 'string' && r.pushedAt.length <= 40 ? r.pushedAt : '';
    }
    if (!(lista.pageInfo && lista.pageInfo.hasNextPage)) return { ok: true, mapa, zmiany: roznica(czytajPchniecia(czytaj(KLUCZ_PCHNIEC)), mapa), zapytan };
    po = lista.pageInfo.endCursor;
  }
  return { ok: false, blad: `więcej niż ${STRON * 100} repozytoriów: rzut oka nie widzi całej listy`, zapytan };
}
