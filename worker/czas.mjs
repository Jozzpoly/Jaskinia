// Maszyna czasu Miejsca (7 XII 2026, Opus Code): cały dom wraca do dowolnej chwili z ostatnich 30 dni, a samo
// cofnięcie da się cofnąć. Status: próba (TYMCZASOWE.md).
//
// Po co. Cały dom właściciela to jeden obiekt z SQLite. Dziennik trzyma wersje rzeczy, ale nie cofnie złej migracji
// schematu, zapętlonego agenta ani błędnego wwozu. Platforma od początku trzyma dziennik zmian bazy każdego takiego
// obiektu (point-in-time recovery): zakładka to miejsce w tym dzienniku, a odtworzenie podmienia całą bazę obiektu
// na stan z zakładki przy jego następnym starcie. Do 7 XII nikt tego nie podłączył. Zasada domu: agent działa sam
// tam, gdzie da się cofnąć; cofnięcie całego domu przesuwa do tej strefy dużą część pracy.
//
// Tu jest tylko logika bez Cloudflare (punkty, sprawdzenie prośby, dopisanie śladu po odtworzeniu). Wywołania
// platformy robi miejsce-do.mjs. Lokalnie (Node, wrangler dev) dziennika zmian nie ma, więc trasa mówi to wprost.
//
// Punkty to nazwane zakładki: każda nowa wersja kodu zostawia punkt przed swoim pierwszym ruchem, a właściciel może
// dołożyć własny. Odtworzyć wolno też do dowolnej chwili, bez punktu. Każdy punkt to osobny klucz meta (wwóz przyjmuje
// wartości meta do 4000 znaków, a jedna lista wszystkich punktów szybko by to przekroczyła).

export const ADRES_CZASU = '/api/miejsce/czas';
export const ZASIEG_MS = 30 * 24 * 60 * 60 * 1000;
export const KLUCZ_WERSJI = 'czas:wersja';
export const PREFIKS_PUNKTU = 'czas:punkt:';
export const NAJWIECEJ_PUNKTOW = 200;
export const RODZAJE_PUNKTU = ['wersja', 'reczny', 'odtworzenie'];
const ZAKLADKA = /^[0-9A-Za-z-]{8,200}$/;
const krotki = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const iso = (ms) => new Date(ms).toISOString();

// Wszystkie punkty, od najnowszego. Zepsuty wpis jest pomijany, nie wywraca listy.
export function punkty(rdzen) {
  // zakres po kluczu (';' to znak tuż po ':'), a nie LIKE: tak baza bierze indeks klucza i nie czyta całej tabeli meta
  const wiersze = rdzen.q(`SELECT klucz, wartosc FROM meta WHERE klucz >= ? AND klucz < ? ORDER BY klucz DESC`, PREFIKS_PUNKTU, PREFIKS_PUNKTU.slice(0, -1) + ';');
  const wynik = [];
  for (const w of wiersze) {
    try {
      const p = JSON.parse(w.wartosc);
      if (p && typeof p === 'object' && typeof p.kiedy === 'string') wynik.push({ id: w.klucz.slice(PREFIKS_PUNKTU.length), ...p });
    } catch { /* zepsuty wpis pomijamy */ }
  }
  return wynik;
}

// Dopisuje punkt i wydala to, czego platforma i tak już nie odtworzy (starsze niż 30 dni), oraz nadmiar ponad limit.
export function dopiszPunkt(rdzen, p, teraz) {
  if (!RODZAJE_PUNKTU.includes(p.rodzaj)) throw new Error('nieznany rodzaj punktu: ' + p.rodzaj);
  const kiedy = Number.isFinite(teraz) ? teraz : Date.now();
  let id = String(kiedy).padStart(15, '0');
  // dwa punkty w tej samej milisekundzie (wersja i ręczny w jednym żądaniu) nie nadpisują się nawzajem
  for (let i = 1; rdzen.meta(PREFIKS_PUNKTU + id) != null && i < 100; i++) id = String(kiedy).padStart(15, '0') + '-' + i;
  const wpis = {
    rodzaj: p.rodzaj,
    nazwa: krotki(p.nazwa, 200),
    kiedy: iso(kiedy),
    ...(p.zakladka ? { zakladka: String(p.zakladka) } : {}),
    ...(p.zakladka_cofniecia ? { zakladka_cofniecia: String(p.zakladka_cofniecia) } : {}),
    ...(p.do ? { do: krotki(p.do, 64) } : {}),
    ...(Number.isSafeInteger(p.akt) ? { akt: p.akt } : {}),
    ...(Number.isSafeInteger(p.akt_przed) && p.akt_przed >= 0 ? { akt_przed: p.akt_przed } : {}),
    ...(Number.isSafeInteger(p.akt_po) && p.akt_po >= 0 ? { akt_po: p.akt_po } : {}),
    ...(Number.isSafeInteger(p.akt_granica) && p.akt_granica >= 0 ? { akt_granica: p.akt_granica } : {}),
    ...(p.kto ? { kto: krotki(p.kto, 40) } : {}),
    ...(p.obiekt ? { obiekt: krotki(p.obiekt, 100) } : {}),
  };
  rdzen.ustawMeta(PREFIKS_PUNKTU + id, JSON.stringify(wpis));
  const wszystkie = punkty(rdzen);
  const granica = kiedy - ZASIEG_MS - 24 * 60 * 60 * 1000;
  // ślady odtworzeń nie wypadają przez limit liczby (chronią dogon), tylko po 30 dniach
  let zwykle = 0;
  for (const x of wszystkie) {
    const stary = Date.parse(x.kiedy) < granica;
    if (x.rodzaj !== 'odtworzenie') zwykle++;
    if (stary || (x.rodzaj !== 'odtworzenie' && zwykle > NAJWIECEJ_PUNKTOW)) rdzen.usunMeta(PREFIKS_PUNKTU + x.id);
  }
  return { id, ...wpis };
}

// Co właściciel chce odtworzyć: zakładkę, chwilę (ISO albo milisekundy) albo punkt. Zwraca { zakladka } albo
// { kiedy } albo { blad }. Sprawdza wszystko, co da się sprawdzić bez platformy.
export function celOdtworzenia(cialo, { teraz = Date.now(), listaPunktow = [], obiekt = null } = {}) {
  const c = cialo && typeof cialo === 'object' ? cialo : {};
  const ile = ['zakladka', 'do', 'punkt'].filter((k) => c[k] !== undefined && c[k] !== null && c[k] !== '').length;
  if (ile !== 1) return { blad: 'podaj dokładnie jedno: "do" (chwila: ISO albo milisekundy), "punkt" (id z listy GET ' + ADRES_CZASU + ') albo "zakladka"' };
  if (c.zakladka !== undefined) {
    if (typeof c.zakladka !== 'string' || !ZAKLADKA.test(c.zakladka)) return { blad: 'zakładka to napis z cyfr, liter i myślników (8-200 znaków), taki jak w polu zakladka albo zakladka_cofniecia' };
    return { zakladka: c.zakladka, opis: 'zakładka ' + c.zakladka };
  }
  if (c.punkt !== undefined) {
    const p = listaPunktow.find((x) => x.id === String(c.punkt));
    if (!p) return { blad: 'nie ma punktu ' + krotki(c.punkt, 40) + '; lista: GET ' + ADRES_CZASU };
    if (obiekt && p.obiekt && p.obiekt !== obiekt) return { blad: 'ten punkt pochodzi z innego obiektu (wwóz z innego adresu): jego zakładka tu nic nie znaczy' };
    if (Date.parse(p.kiedy) < teraz - ZASIEG_MS) return { blad: 'punkt jest starszy niż 30 dni: platforma już go nie odtworzy' };
    const z = p.rodzaj === 'odtworzenie' ? p.zakladka_cofniecia : p.zakladka;
    if (!z) return { blad: 'ten punkt nie ma zakładki' };
    return { zakladka: z, opis: (p.rodzaj === 'odtworzenie' ? 'cofnięcie odtworzenia z ' : 'punkt ') + p.kiedy + (p.nazwa ? ' (' + p.nazwa + ')' : '') };
  }
  const ms = typeof c.do === 'number' ? c.do : Date.parse(String(c.do));
  if (!Number.isFinite(ms)) return { blad: 'nie rozumiem chwili "' + krotki(c.do, 40) + '": podaj ISO, np. 2026-12-07T18:00:00Z, albo milisekundy' };
  if (ms > teraz - 1000) return { blad: 'chwila jest w przyszłości albo teraz: cofnąć się da tylko do przeszłości' };
  if (ms < teraz - ZASIEG_MS) return { blad: 'chwila starsza niż 30 dni: tak daleko platforma nie sięga (najdalej ' + iso(teraz - ZASIEG_MS) + ')' };
  return { kiedy: ms, opis: 'chwila ' + iso(ms) };
}

// Ślad odtworzenia przychodzi już do odtworzonej bazy (stara by go zgubiła). Sprawdzamy, co da się sprawdzić.
export function sladOdtworzenia(cialo) {
  const c = cialo && typeof cialo === 'object' ? cialo : {};
  if (typeof c.zakladka_cofniecia !== 'string' || !ZAKLADKA.test(c.zakladka_cofniecia)) return { blad: 'brak zakładki cofnięcia' };
  if (typeof c.kiedy !== 'string' || !Number.isFinite(Date.parse(c.kiedy))) return { blad: 'brak chwili odtworzenia' };
  if (c.akt_przed !== undefined && !(Number.isSafeInteger(c.akt_przed) && c.akt_przed >= 0)) return { blad: 'akt_przed to numer aktu' };
  return { ok: true };
}

// Po odtworzeniu numer aktu nie większy niż granica śladu mógł znaczyć co innego w porzuconej historii. Strona albo agent,
// który dogania przez spis?po=N z takim N, dostałby samą różnicę i pokazywałby stan, którego nie ma; dostaje więc
// wszystko: false i czyta całość. Wspólnego początku historii nie liczymy (druga linia Fable, F4, 7 XII 2026): jedno pełne
// czytanie po rzadkim zdarzeniu jest tańsze niż poprawność zależna od tego, co było wspólne. Zwraca ślad albo null.
export function staryNumer(listaPunktow, n) {
  if (!Number.isSafeInteger(n)) return null;
  return listaPunktow.find((p) => {
    if (p.rodzaj !== 'odtworzenie') return false;
    const g = Number.isSafeInteger(p.akt_granica) ? p.akt_granica : p.akt_przed;
    return Number.isSafeInteger(g) && n <= g;
  }) || null;
}

// Worker po odpowiedzi na odtworzenie dopisuje ślad do odtworzonej bazy. Stary obiekt żyje jeszcze chwilę po odpowiedzi
// (odtworzenie zachodzi dopiero przy jego restarcie) i odpowiada wtedy 409; czekamy i pytamy znowu.
export async function dopiszOdtworzenie(wyslij, slad, { proby = 8, czekaj = (ms) => new Promise((r) => setTimeout(r, ms)), odstep = 400 } = {}) {
  for (let i = 0; i < proby; i++) {
    await czekaj(odstep);
    let status = 0;
    try { status = (await wyslij(slad)).status; } catch { status = 0; }
    if (status === 200) return { ok: true, proba: i + 1 };
    if (status !== 409 && status !== 0) return { ok: false, status };
  }
  return { ok: false, status: 409 };
}

// Co platforma mówi, gdy chwili nie znajdzie (sprawdzone na podglądzie 7 XII 2026), przetłumaczone na to, co zrobić.
// Każde odtworzenie zaczyna historię bazy od nowa: chwil sprzed ostatniego odtworzenia nie da się już szukać po czasie,
// ale zakładki zapisane w punktach działają dalej (cofnięcie cofnięcia przeszło na takiej zakładce).
export function powodBrakuChwili(komunikat) {
  const k = String(komunikat || '');
  if (/before this database existed/i.test(k)) return 'tej chwili nie da się już szukać po czasie: baza zaczęła historię od nowa przy ostatnim odtworzeniu albo powstała później. Do chwil sprzed ostatniego odtworzenia wraca się punktem z listy (ich zakładki dalej działają).';
  if (/no history/i.test(k)) return 'baza nie ma jeszcze historii do szukania po czasie (świeża baza albo chwilę po odtworzeniu); punkt z listy działa od razu, a szukanie po czasie za chwilę';
  return null;
}

export const JAK = [
  'Maszyna czasu cofa CAŁY dom (wszystkie obszary, rzeczy, ustawienia i dziennik) do wybranej chwili z ostatnich 30 dni. Tylko właściciel.',
  'W nagłym wypadku najpierw zatrzymaj przyczynę (wycofaj wersję kodu, odbierz klucz zapętlonemu agentowi), dopiero potem cofaj dom: po odtworzeniu ta sama wersja i ten sam pisarz zaczynają od nowa.',
  'GET ' + ADRES_CZASU + ': zakładka teraz, najdalsza chwila i punkty (każda wersja kodu zostawia punkt przed swoim pierwszym ruchem). Z ?chwila=<ISO> mówi, którą zakładkę platforma da dla tej chwili, niczego nie cofając.',
  'POST ' + ADRES_CZASU + '/punkt {"nazwa": "..."}: nazwany punkt teraz, np. przed czymś ryzykownym.',
  'POST ' + ADRES_CZASU + '/cofnij {"do": "2026-12-07T18:00:00Z"} albo {"punkt": "<id>"} albo {"zakladka": "<zakładka>"}: odtworzenie. Odpowiedź niesie zakladka_cofniecia; to samo POST z {"zakladka": "<zakladka_cofniecia>"} cofa odtworzenie.',
  'Po cofnięciu na liście punktów ma stać punkt rodzaju odtworzenie (dopisuje go Worker po restarcie obiektu); jeśli go nie ma, numery aktów i suma doby nie zostały zabezpieczone, a dziennik Workera ma błąd "maszyna czasu: ślad".',
  'Odtworzenie zrywa połączenia na żywo; otwarte strony trzeba przeładować. Strona albo agent, który dogania przez spis?po=<akt> z numerem sprzed odtworzenia, dostaje wszystko: false i ma przeczytać całość. Numery aktów po odtworzeniu nie powtarzają tych sprzed niego, a dobowa suma zapisów nie maleje.',
];
