// Narzędzia Jaskini dla agenta: rdzeń serwera MCP wspólny dla próby n1 (proces na standardowym wejściu, na komputerze)
// i dla drzwi /mcp w samym Workerze (9 XII 2026, wejście agentów: worker/mcp.mjs, worker/agenci.mjs).
// Do 9 XII ten kod żył tylko w proby/n1-narzedzia-agenta/serwer.mjs i nie działał nigdzie poza komputerem; agent w chmurze
// (Muse, Opus czatu) nie miał czym wejść. Plik nie importuje niczego z Node: Worker nie ma modułów node: bez nodejs_compat.
//
// Co było w nagłówku próby n1 (5 XII 2026, Opus Code), zostaje prawdą:
// Narzędzia Jaskini w ręku agenta: serwer MCP na standardowym wejściu (próba n1, 5 XII 2026, Opus Code).
//
// Po co. Jego słowa z 16 XI (rejestr potrzeb, poz. 112): „cudo gdyby kiedyś mogli agenci wywoływać narzędzia w jaskini
// bezpośrednio tak jak tetaz możecie z operą czy githubem”. W planie budowy to Z3: agent używa czasowników Jaskini
// z własnej listy narzędzi, a nie dopiero po przeczytaniu opisu albo dostaniu adresu w poleceniu.
//
// Jeden rejestr. Narzędzia powstają z tej samej listy czasowników, którą Miejsce pokazuje w /co-tu-jest
// (worker/opis.mjs, czasowniki): z każdego czasownika, który ma drzwi HTTP z ciałem JSON albo bez ciała. Nowy
// czasownik w rejestrze to nowe narzędzie bez zmiany w tym pliku. Pominięte stoją niżej, każde z powodem.
//
// Klucz tylko ze zmiennej środowiska (JASKINIA_KLUCZ). Nie trafia do żadnej odpowiedzi ani do logu; serwer go nie
// powtarza nawet w błędzie. Adres: JASKINIA_ADRES (lokalnie, podgląd albo jego adres, gdy właściciel da agentom klucze).
// Każde wywołanie mówi swój koszt w wierszach bazy (nagłówek x-koszt), bo pula jest wspólna dla całego konta (zasada 13).
//
// Protokół: JSON-RPC 2.0, jedna wiadomość na wiersz na stdin i stdout (transport stdio MCP). Na stdout idą tylko
// wiadomości protokołu; wszystko inne na stderr.
import { czasowniki, polaZWejscia, umowaOkna } from './opis.mjs';
import { zmiesc } from './zmiesc.mjs';
export { polaZWejscia };

export const WERSJE_PROTOKOLU = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const DOMYSLNA_WERSJA = '2025-06-18';
export const NAJWIECEJ_ZNAKOW_WYNIKU = 20000;
// Ile rzeczy bierze spis, gdy agent nie powie. Odpowiedź i tak mieści ich kilkadziesiąt, a dom za każdą płaci wierszami (do 25 XII 2026 brał tysiąc).
const ILE_W_SPISIE = 100;
// Ile czeka jedno wywołanie Miejsca. Kolejka stdin jest szeregowa: bez granicy jedno zawieszone połączenie zamrażało cały
// serwer (S132-4, druga linia Carbona, 5 XII 2026).
const CZAS_WYWOLANIA_MS = 30000;
// Typy pól ciała, które rejestr opisuje tylko nazwą (Wejście: {op, co:"poloz", rodzaj, cechy, ...}); reszta to napisy.
// wersja: liczba z odczytu albo napis "dowolna" (dom przyjmuje oba); do 17 XII schemat znał tylko liczbę, więc klient ze
// ścisłym schematem nie wysłał łatki z wersja "dowolna" (Krzemień, przypomniał Muse).
const TYP_POLA = { wersja: ['integer', 'string'], akt: 'integer', do: 'integer', publikuj: 'boolean', mimo_zmian: 'boolean', cechy: 'object', zmiany: 'object', zmien: 'object', rzeczy: 'array' };
// Wyjątki typów pól dla konkretnych czasowników: np. w praca-zmien pole zmiany jest listą obiektów (nie obiektem jak w poloz),
// a na/dodaj przyjmują dowolną wartość JSON (liczbę, obiekt, listę, tekst, null, true/false).
const SCHEMAT_POLA = {
  'praca-zmien': {
    jesli: {
      type: 'array', minItems: 1,
      items: {
        type: 'object', additionalProperties: false, required: ['czesc'],
        // Jedno z dwojga sprawdza pokój. Czytnik narzędzi nie musi obsługiwać oneOf i const.
        description: 'Podaj czesc i dokładnie jedno z pól jest albo brak. Dla brak jedyna poprawna wartość to true.',
        properties: { czesc: { type: 'string' }, jest: {}, brak: { type: 'boolean' } },
      },
    },
    zmiany: { type: 'array', items: { type: 'object', additionalProperties: true } },
    na: {},
    dodaj: {},
    usun: { type: 'boolean' },
    stan: { type: 'object', additionalProperties: true },
    w: { type: 'integer' },
    czekaj_na_zapis: { type: 'boolean' },
    raz: { type: 'string' },
    cofnij: { type: ['boolean', 'integer'] },
  },
  'modul-zmien': {
    zamien: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: false, required: ['stare', 'nowe'], properties: { stare: { type: 'string', description: 'fragment dzisiejszego tekstu, który stoi w module dokładnie raz' }, nowe: { type: 'string', description: 'co ma stać w jego miejscu (pusty tekst usuwa fragment)' } } } },
    zmiany: { type: 'array', minItems: 1, items: { type: 'object', additionalProperties: true, required: ['nazwa'], properties: { nazwa: { type: 'string' }, tresc: { type: 'string' }, zamien: { type: 'array', items: { type: 'object', additionalProperties: true } }, usun: { type: 'boolean' }, cofnij: { type: 'boolean' }, po: { type: 'string' } } } },
    usun: { type: 'boolean' },
    cofnij: { type: 'boolean' },
  },
};
// Pola, których pusty napis albo null ma znaczenie (nie usuwamy ich przed wysłaniem): np. wyczyszczenie mowi="" albo cel=null.
const ZACHOWAJ_PUSTE = { 'praca-zmien': new Set(['na', 'dodaj']) };
// Pola pytań (GET): typ i jedno zdanie, co znaczą; we wszystkich drzwiach to samo. Nazwy biorą się z rejestru (adres drzwi), więc
// pole spoza tej listy też trafia do schematu, tylko bez opisu. Do 16 XII 2026 schemat miał same napisy bez słowa wyjaśnienia,
// a ile i pomin nie stały w nim wcale, więc agent ze ścisłym schematem nie miał jak doczytać listy (audyt Muse).
const POLA_PYTAN = {
  id: 'identyfikator rzeczy (26 znaków)',
  czesc: 'ścieżka w głąb stanu pracy jak w linku, np. "mieszkancy/:neon" albo "drzewa/:d3/x"',
  rodzaj: 'rodzaj z pokoleniem, np. slowo/1',
  rodzaje: 'kilka rodzajów po przecinku, np. slowo/1,gosc/1',
  obszar: 'identyfikator obszaru, z jaskinia_opis (część obszary)',
  autor: 'kto rzecz założył: imię uczestnika, np. agent-muse-2',
  szukaj: 'słowo w treści którejkolwiek cechy',
  odlozone: 'tak: tylko odłożone; razem: jedne i drugie; bez tego pola bez odłożonych',
  po: ['integer', 'numer aktu: tylko to, co zmieniło się po nim'],
  pola: 'tylko te pola każdej rzeczy, po przecinku, np. id,tytul,autor,zmieniono,cechy.nazwa',
  pomin: ['integer', 'ile pominąć od początku listy: tyle, ile już masz'],
  ile: ['integer', 'ile najwyżej'],
  historia: ['integer', 'ile najnowszych wersji (domyślnie 50)'],
  akt: ['integer', 'numer aktu, czyli znacznik wersji'],
  od: ['integer', 'numer aktu: tylko to, co po nim (w jaskinia_moduly: od którego wiersza tekstu)'],
  rzecz: 'identyfikator gry albo narzędzia (gosc/1, 26 znaków) albo link do niej (…/rzecz/…)',
  nazwa: 'nazwa modułu, np. zawieszenie.js, albo index.html',
  przed: ['integer', 'numer aktu: tylko to, co przed nim (z najnowsze=1)'],
  starsze_od: 'identyfikator słowa (26 znaków): tylko słowa starsze od tego słowa (dalszy ciąg historii kanału)',
  najnowsze: '1: od najnowszych',
  czesci: 'części opisu po przecinku, np. czytasz_jako,obszary',
  widok: 'identyfikator widoku',
  dla: 'identyfikator rzeczy, przez którą patrzysz; bez tego całe Miejsce',
  nakladki: 'identyfikatory profili po przecinku',
  nazwy: 'nazwy pokręteł po przecinku',
  deklaracje: 'tak: razem z deklaracjami pokręteł',
  najwyzej: ['integer', 'ile niezgodności wypisać'],
};
const OPIS_GDZIE = 'wartości cech: {"<cecha>": "<wartość>"}; cecha, która jest listą, pasuje, gdy ma tę wartość, np. {"wola": "Muse"} albo {"dotyczy": "<id>"}';
const polePytania = (nazwa) => { const p = POLA_PYTAN[nazwa]; return Array.isArray(p) ? { type: p[0], description: p[1] } : { type: 'string', ...(p ? { description: p } : {}) }; };
// Pole pytania jest wymagane, gdy rejestr pisze je w wejściu bez znaku zapytania (np. 'id, historia?').
const wymaganeWPytaniu = (wejscie, nazwa) => new RegExp('(?:^|[,;]\\s*)' + nazwa + '\\s*(?:[,:;]|$)').test(String(wejscie || ''));

// Czasowniki z drzwiami, których ta próba nie wystawia, i dlaczego. Kod gościa był tu do 10 XII 2026 („ciało to strona HTML,
// nie JSON”), więc agent przez MCP (Muse) nie miał jak położyć w domu własnego narzędzia; od 10 XII jest narzędziem
// jaskinia_kod z polem html (KOD niżej), a twarz Jaskini uruchamia takie narzędzie jednym kliknięciem (52-przyrzady.js).
export const POMIJANE = {
  bajty: 'ciało to surowe bajty pliku, nie JSON',
  wywoz: 'tylko właściciel i całe Miejsce naraz: tysiące wierszy bazy za jedno wywołanie',
  obejdz: 'tylko właściciel; budzi obserwatora faktów, czyli pisze do bazy w imieniu automatu',
};

const DRZWI = /drzwi:\s*(GET|POST)\s+(\/api\/[A-Za-z0-9/_<>[\]-]+)(\?[^\s;,]*)?/;
const ID_RZECZY = /^[0-9a-z]{26}$/;
function sciezkaZParam(sciezka) {
  const m = /^(\/api\/[A-Za-z0-9/_-]+\/)<id>(?:\[\/<czesc>\])?$/.exec(sciezka);
  return m ? { prefiks: m[1], czesc: sciezka.includes('<czesc>') } : null;
}
// Człowiek podaje pracę linkiem (https://…/rzecz/<nazwa>-<id>~<narzędzie>/<część>), nie numerem, więc link w polu id znaczy to samo: numer i część
// są w nim. Część podana osobno wygrywa z częścią z linku.
export function pracaZLinku(id) {
  const t = String(id ?? '').trim(), po = t.lastIndexOf('/rzecz/'), m = po < 0 && !/^[^/?#\s]+-[0-9a-z]{26}/.test(t) ? null : /^([^/?#\s]+)(?:\/([^?#]*))?(?:[?#].*)?$/.exec(po < 0 ? t : t.slice(po + 7)), kto = m && /(?:^|-)([0-9a-z]{26})(?:~.*)?$/.exec(m[1]);
  if (!kto) return { id: t };
  const czesc = (m[2] || '').split('/').filter(Boolean).map((k) => { try { return decodeURIComponent(k); } catch { return k; } }).join('/');
  return { id: kto[1], ...(czesc ? { czesc } : {}) };
}
function kodujCzesc(czesc) {
  const s = String(czesc ?? '').trim();
  if (!s) return { ok: true, sciezka: '' };
  if (/[\r\n\0?#\\]/.test(s)) return { ok: false, blad: 'czesc: nieprawidłowe znaki w ścieżce części' };
  const kawalki = s.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (!kawalki.length) return { ok: true, sciezka: '' };
  const wyj = [];
  for (const k of kawalki) {
    if (k === '.' || k === '..') return { ok: false, blad: 'czesc: segmenty "." i ".." są niedozwolone' };
    wyj.push(k.startsWith(':') ? ':' + encodeURIComponent(k.slice(1)) : encodeURIComponent(k));
  }
  return { ok: true, sciezka: wyj.join('/') };
}
// Kod gościa: ciało żądania to sam plik HTML, więc narzędzie bierze go z pola html i wysyła jako tekst (wywolaj niżej).
const KOD = 'kod';
// Czasowniki, które oddają stały tekst z kodu: agent bierze go z samego serwera narzędzi, bez pytania domu. Do 16 XII 2026 umowy
// okna nie dało się przeczytać żadnym narzędziem, więc agent, który ma tylko MCP, pisał narzędzie na ślepo.
const TEKSTY = { umowa: umowaOkna };
const OPIS_KODU = 'Zanim napiszesz kod, przeczytaj jaskinia_umowa. Narzędzie agenta w Jaskini w dwóch krokach: (1) to narzędzie z polem html (cały jeden plik HTML; biegnie w piaskownicy pod /gosc/<zapis>, bez sieci i bez własnej pamięci) oddaje zapis; (2) jaskinia_poloz z rodzaj gosc/1, cechami {nazwa, opis, kod: <zapis>, umowa: "okno/2" (czyta rzeczy Miejsca) albo "okno/3" (czyta i pisze pod imieniem gościa)} i polem powod: jedno zdanie, po co je kładziesz i na czyją prośbę. Twarz Jaskini pokazuje gościa w „Co ma tu być?” i w wyborze przyrządu i uruchamia go jednym kliknięciem; nowa wersja to nowy zapis i zmiana cechy kod tego samego gościa.';
const nazwaNarzedzia = (nazwa) => ('jaskinia_' + String(nazwa).replace(/[^A-Za-z0-9_-]/g, '_')).slice(0, 64);
const nowyOp = () => 'mcp-' + Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');
// Zmienne środowiska tylko tam, gdzie jest proces (Node); w Workerze adres i klucz podaje wołający.
const zmienna = (n) => (typeof process !== 'undefined' && process.env ? process.env[n] || '' : '');

// Tekst (umowa okna) stronami: granica strony wypada w pustym wierszu, więc akapit nie pęka w środku.
export function stronami(tekst, granica = NAJWIECEJ_ZNAKOW_WYNIKU) {
  const strony = [];
  for (const akapit of String(tekst).split(/\n\n/).flatMap((a) => (a.length > granica ? a.match(new RegExp(`[\\s\\S]{1,${granica}}`, 'g')) : [a]))) {
    const ost = strony.length - 1;
    if (ost >= 0 && strony[ost].length + 2 + akapit.length <= granica) strony[ost] += '\n\n' + akapit; else strony.push(akapit);
  }
  return strony;
}

// Rejestr czasowników bez Miejsca: stała lista z worker/opis.mjs. Czasowniki gości wymagają spisu Miejsca, a ich
// wołanie i tak jeszcze nie działa (opis mówi to wprost), więc tu ich nie ma.
export function rejestr() {
  return czasowniki({ spis: () => [], tytul: () => '' });
}

// Z czasownika: narzędzie (nazwa, opis, schemat wejścia) i jego drzwi.
export function narzedziaZRejestru(lista = rejestr()) {
  const wynik = [];
  for (const c of lista) {
    if (!c || typeof c.nazwa !== 'string' || c.nazwa.startsWith('reka:') || POMIJANE[c.nazwa]) continue;
    if (Object.hasOwn(TEKSTY, c.nazwa)) {
      wynik.push({ name: nazwaNarzedzia(c.nazwa), description: `${c.opis}. Nie pyta domu: nic nie kosztuje.`, tekst: TEKSTY[c.nazwa],
        inputSchema: { type: 'object', properties: { strona: { type: 'integer', description: 'która strona tekstu, od 1; wynik mówi, ile ich jest' } }, additionalProperties: false } });
      continue;
    }
    const m = DRZWI.exec(String(c.ktoredy || ''));
    if (!m) continue;
    if (c.nazwa === KOD) {
      wynik.push({ name: nazwaNarzedzia(c.nazwa), description: [c.opis, OPIS_KODU, 'Wejście: {html, op?}', `Wynik: ${c.wynik}`, `Drzwi: POST ${m[2]}?op=…`].join('\n'),
        inputSchema: { type: 'object', properties: {
          html: { type: 'string', description: 'cały plik HTML narzędzia, jeden plik (skrypty i style w środku)' },
          op: { type: 'string', description: 'Twój identyfikator czynności (8-100 znaków [A-Za-z0-9_-]); przy ponowieniu ten sam' },
        }, required: ['html'], additionalProperties: false },
        drzwi: { metoda: 'POST', sciezka: m[2], cialo: 'html' } });
      continue;
    }
    const [, metoda, sciezka, zapytanie] = m;
    const sciezkaParam = sciezkaZParam(sciezka);
    const ruch = metoda === 'POST' && sciezka === '/api/srodowisko/ruch';
    // Wejście, które w całości stoi w schemacie (ciało ruchu albo sama lista nazw), drugi raz tylko zajmowałoby agentowi miejsce.
    const wSchemacie = metoda === 'GET' ? /^[A-Za-z_?,\s-]*$/.test(String(c.wejscie || '')) : polaZWejscia(c.wejscie).length > 0;
    const opis = [c.opis, wSchemacie ? null : `Wejście: ${c.wejscie}`, `Wynik: ${c.wynik}`, `Drzwi: ${metoda} ${sciezka}`].filter(Boolean).join('\n');
    let schemat;
    if (metoda === 'GET') {
      const properties = {};
      const required = [];
      if (sciezkaParam) {
        properties.id = { type: 'string', description: 'identyfikator pracy (26 znaków) albo link do niej, jaki dał człowiek (…/rzecz/…)' };
        required.push('id');
        if (sciezkaParam.czesc) properties.czesc = polePytania('czesc');
      }
      for (const kawalek of String(zapytanie || '').replace(/^\?/, '').split('&')) {
        const nazwa = kawalek.split('=')[0];
        if (!nazwa) continue;
        if (nazwa.startsWith('gdzie.')) properties.gdzie = { type: 'object', description: OPIS_GDZIE, additionalProperties: { type: 'string' } };
        else if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(nazwa)) { properties[nazwa] = polePytania(nazwa); if (wymaganeWPytaniu(c.wejscie, nazwa)) required.push(nazwa); }
      }
      schemat = { type: 'object', properties, ...(required.length ? { required } : {}), additionalProperties: false };
    } else {
      const properties = {};
      const required = [];
      const wyjatki = SCHEMAT_POLA[c.nazwa] || {};
      for (const pole of polaZWejscia(c.wejscie)) {
        if (Object.hasOwn(wyjatki, pole.nazwa)) {
          properties[pole.nazwa] = { ...wyjatki[pole.nazwa], ...(pole.opis ? { description: pole.opis } : {}) };
        } else {
          const typ = TYP_POLA[pole.nazwa] || 'string';
          properties[pole.nazwa] = { type: typ, ...(typ === 'object' ? { additionalProperties: true } : {}), ...(typ === 'array' ? { items: { type: 'string' } } : {}), ...(pole.opis ? { description: pole.opis } : {}) };
        }
        if (pole.wymagane && pole.nazwa !== 'op') required.push(pole.nazwa);
      }
      if (ruch) properties.op = { type: 'string', description: 'Twój identyfikator czynności (8-100 znaków [A-Za-z0-9_-]); przy ponowieniu ten sam, wtedy nic nie zrobi się dwa razy. Bez niego narzędzie nada nowy i odda go w wyniku.' };
      schemat = {
        type: 'object',
        ...(ruch ? { description: `pole co ustawia samo narzędzie ("${c.nazwa}")` } : {}),
        properties,
        ...(required.length ? { required } : {}),
        additionalProperties: true,
      };
    }
    wynik.push({ name: nazwaNarzedzia(c.nazwa), description: opis, inputSchema: schemat, drzwi: { metoda, sciezka, ...(sciezkaParam ? { sciezkaParam } : {}), ...(ruch ? { co: c.nazwa } : {}) } });
  }
  return wynik;
}

// Kolejność na liście narzędzi: najpierw to, od czego agent ma zacząć (opis z obszarami i prawami, kształty z wymaganymi
// cechami), potem rejestr, potem reszta w kolejności rejestru. Do 10 XII lista szła w kolejności rejestru i nie mówiła, od czego
// zacząć: pierwszy prawdziwy agent (Muse, 10 XII 02:18) dostał 422 przy pierwszym zapisie, bo nie wiedział o kształtach.
export const NAJPIERW = ['jaskinia_opis', 'jaskinia_ksztalty'];
export const POCZATEK = 'Zacznij od jaskinia_opis z czesci=drogowskazy,czytasz_jako,obszary,uczestnicy,rozmowa,czeka: czyj to dom, po co jest i co teraz ważne (drogowskazy), kim tu jesteś, identyfikatory obszarów i co Ci wolno w każdym (prowadzic: ruch ma skutek od razu; proponowac: ruch staje się propozycją do przyjęcia). Co jest do Ciebie i co jest tu do wzięcia, mówi jaskinia_skrzynka (następnym razem od=<pole ostatni>). Zanim coś położysz (jaskinia_poloz), sprawdź rodzaj: jaskinia_ksztalty z rodzaj=<rodzaj> podaje wymagane cechy (np. slowo/1 wymaga tresc i dotyczy). Do mieszkańców mówi się słowem (slowo/1): do całego domu przy rzeczy z części rozmowa, a kogo wołasz, mówi się w cesze wola, np. ["Muse"]. Wspólną żywą pracę (siedlisko/1, np. Wyspę albo JV Web) czytasz i zmieniasz na żywo przez jaskinia_praca i jaskinia_praca-zmien. Po ruchu przeczytaj pole uwaga: mówi, czego dom nie zrozumiał. Obszar w ruchu to identyfikator z opisu; null to obszar główny, a bez pola nowa rzecz trafia do obszaru Nowe.';

// Narzędzie, które mówi, co jest w rejestrze, także to, czego ta próba nie wystawia.
const CZASOWNIKI = { name: 'jaskinia_czasowniki', description: 'Pełny rejestr czasowników tego Miejsca (ten sam co w /co-tu-jest) i to, które z nich są tu narzędziami, a które nie (z powodem). Nie pyta Miejsca: nic nie kosztuje.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: { readOnlyHint: true } };

export function utworzSerwer({ adres = zmienna('JASKINIA_ADRES'), klucz = zmienna('JASKINIA_KLUCZ'), fetchFn = globalThis.fetch, kto = null, wersja = '0.1.0-proba-n1' } = {}) {
  const wRejestrze = narzedziaZRejestru();
  const narzedzia = [...NAJPIERW.map((n) => wRejestrze.find((x) => x.name === n)).filter(Boolean), ...wRejestrze.filter((x) => !NAJPIERW.includes(x.name))];
  const poNazwie = new Map(narzedzia.map((n) => [n.name, n]));
  const zaslon = (tekst) => (klucz && klucz.length >= 4 ? String(tekst).split(klucz).join('[klucz]') : String(tekst));
  // Napis w odpowiedzi: cały klucz i początek klucza, na którym napis się urwał. Długie odpowiedzi skraca dom (znakow=), zanim zobaczy
  // je wtyczka, a on klucza nie zna, więc ucięcie mogłoby zostawić jego jawny początek tuż przed wielokropkiem (por. S132-3).
  const zaslonNapis = (tekst) => {
    const t = zaslon(tekst);
    if (!klucz || !t.endsWith('…')) return t;
    for (let n = Math.min(klucz.length, t.length) - 1; n >= 5; n--) if (t.endsWith(klucz.slice(0, n) + '…')) return t.slice(0, -1 - n) + '[klucz]…';
    return t;
  };

  async function wywolaj(n, args) {
    if (!adres) return { isError: true, text: 'Brak adresu Miejsca: ustaw zmienną JASKINIA_ADRES (np. http://127.0.0.1:8787 albo adres podglądu).' };
    const a = args && typeof args === 'object' && !Array.isArray(args) ? { ...args } : {};
    const pola = n.inputSchema.properties;
    // Model oddaje czasem obiekt jako napis z JSON-em: przyjmujemy go, zamiast wysyłać dalej pole, którego dom nie zrozumie.
    for (const [k, v] of Object.entries(a)) {
      // Pole bez typu (na, dodaj) przyjmuje wszystko, więc obiekt przysłany napisem też jest obiektem: inaczej na listę rzeczy sceny wszedłby tekst.
      if (typeof v !== 'string' || !Object.hasOwn(pola, k) || !(pola[k].type === undefined || ['object', 'array'].includes(pola[k].type)) || !/^\s*[[{]/.test(v)) continue;
      try { a[k] = JSON.parse(v); } catch { /* zostaje napis: dom powie, czego mu brakuje */ }
    }
    // Pole puste znaczy niepodane: część klientów wysyła wszystkie pola schematu, także te, których agent nie użył. Wyjątek to
    // obszar: null w ruchu, czyli obszar główny, oraz pola wartościowe (na/dodaj w praca-zmien), gdzie "" lub null ma znaczenie,
    // o ile nie przyszły jako puste wypełniacze obok innej operacji.
    const zachowaj = ZACHOWAJ_PUSTE[n.name.replace(/^jaskinia_/, '')];
    const maWartosc = (x) => x !== undefined && x !== '' && x !== null;
    const zachowajPuste = (k, v) => {
      if (!(zachowaj && zachowaj.has(k))) return false;
      if (['zmiany', 'stan', 'cofnij', 'usun'].some((p) => maWartosc(a[p]))) return false;
      if (k === 'na') return !maWartosc(a.dodaj) && !(v === null && a.dodaj === '');
      if (k === 'dodaj') return !maWartosc(a.na) && a.na !== '' && !(v === null && a.na === null);
      return true;
    };
    const przed = { ...a };
    for (const [k, v] of Object.entries(przed)) if (v === undefined || (!zachowajPuste(k, v) && (v === '' || (v === null && !(k === 'obszar' && n.drzwi.metoda === 'POST'))))) delete a[k];
    if (Object.hasOwn(pola, 'id') && a.id === undefined && a.rzecz !== undefined) { a.id = a.rzecz; delete a.rzecz; }
    if (n.drzwi.metoda === 'GET') {
      // Pytanie z polem, którego nikt nie czyta, dostawało odpowiedź na inne pytanie i żadnego znaku, że tak jest. Narzędzie bez
      // pól milczy: niektórzy klienci dokładają mu pole na niby, bo nie umieją wołać bez żadnego.
      const obce = Object.keys(pola).length ? Object.keys(a).filter((k) => !Object.hasOwn(pola, k)) : [];
      const brak = (n.inputSchema.required || []).filter((k) => a[k] === undefined);
      if (obce.length || brak.length) return { isError: true, text: [obce.length ? `${n.name} nie zna pól: ${obce.join(', ')}` : null, brak.length ? `${n.name} wymaga pól: ${brak.join(', ')}` : null].filter(Boolean).join('; ') + `. Zna: ${Object.keys(pola).join(', ')}. Dom nie został zapytany.` };
    }
    let sciezkaDocelowa = n.drzwi.sciezka;
    if (n.drzwi.sciezkaParam) {
      const { id, czesc: zLinku } = pracaZLinku(a.id);
      if (!ID_RZECZY.test(id)) return { isError: true, text: `${n.name}: id musi być identyfikatorem pracy (26 znaków [0-9a-z]) albo linkiem do niej (…/rzecz/…). Dom nie został zapytany.` };
      if (zLinku && a.czesc === undefined && !['zmiany', 'stan', 'cofnij'].some((k) => a[k] !== undefined)) a.czesc = zLinku;
      let ogon = '';
      if (n.drzwi.sciezkaParam.czesc && a.czesc !== undefined) {
        if (n.drzwi.metoda === 'POST' && (a.zmiany !== undefined || a.stan !== undefined || (a.cofnij !== undefined && a.cofnij !== false))) return { isError: true, text: `${n.name}: podaj albo zmiany/stan/cofnij dla całej pracy, albo czesc razem z na/dodaj/usun — nie oba naraz. Dom nie został zapytany.` };
        const kc = kodujCzesc(a.czesc);
        if (!kc.ok) return { isError: true, text: `${n.name}: ${kc.blad}. Dom nie został zapytany.` };
        ogon = kc.sciezka ? '/' + kc.sciezka : '';
      }
      sciezkaDocelowa = n.drzwi.sciezkaParam.prefiks + id + ogon;
      delete a.id;
      delete a.czesc;
    }
    // Zły adres (np. bez schematu) to odpowiedź z błędem, a nie wyjątek: inaczej klient nie dostawał nic pod swoim id (S132-5).
    let url;
    try { url = new URL(sciezkaDocelowa, adres.endsWith('/') ? adres : adres + '/'); } catch { return { isError: true, text: zaslon('JASKINIA_ADRES nie jest pełnym adresem (potrzebny schemat, np. http://127.0.0.1:8787): ' + adres) }; }
    if (n.drzwi.sciezkaParam && !url.pathname.startsWith(n.drzwi.sciezkaParam.prefiks)) return { isError: true, text: `${n.name}: nieprawidłowa ścieżka pracy. Dom nie został zapytany.` };
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { isError: true, text: zaslon('JASKINIA_ADRES ma schemat ' + url.protocol + '; potrzebny http albo https') };
    // Klucz otwartym tekstem tylko do tego komputera: http do obcego hosta wysłałby nagłówek z kluczem, zanim jakiekolwiek
    // przekierowanie na https zdążyłoby cokolwiek powiedzieć (uwaga Fable do S132-4, 7 XII 2026).
    const lokalny = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost');
    if (klucz && url.protocol === 'http:' && !lokalny) return { isError: true, text: zaslon('JASKINIA_ADRES ' + url.origin + ' to http poza tym komputerem: klucza otwartym tekstem nie wysyłam; użyj https') };
    const naglowki = { accept: 'application/json', ...(klucz ? { authorization: 'Bearer ' + klucz } : {}) };
    // Za przekierowaniem nie idziemy: domyślne follow niosłoby nagłówek z kluczem pod cudzy adres (S132-4). Limit czasu: patrz wyżej.
    const init = { method: n.drzwi.metoda, headers: naglowki, redirect: 'manual', signal: AbortSignal.timeout(CZAS_WYWOLANIA_MS) };
    let op = null;
    if (n.drzwi.metoda === 'GET') {
      for (const [k, v] of Object.entries(a)) {
        if (k === 'gdzie' && v && typeof v === 'object') { for (const [c, w] of Object.entries(v)) url.searchParams.set('gdzie.' + c, String(w)); }
        else if (Object.hasOwn(pola, k)) url.searchParams.set(k, String(v));
      }
      if (n.drzwi.sciezka === '/api/srodowisko/spis' && !url.searchParams.has('ile')) url.searchParams.set('ile', String(ILE_W_SPISIE)); // resztę podaje pole dalej
      if (!n.drzwi.sciezkaParam) url.searchParams.set('znakow', String(NAJWIECEJ_ZNAKOW_WYNIKU)); // skraca dom, a nie Worker (zmiesc.mjs)
    } else if (n.drzwi.cialo === 'html') {
      if (typeof a.html !== 'string' || !a.html.trim()) return { isError: true, text: 'html: cały plik HTML narzędzia jako tekst (jeden plik)' };
      op = typeof a.op === 'string' && a.op ? a.op : nowyOp();
      url.searchParams.set('op', op);
      naglowki['content-type'] = 'text/html; charset=utf-8';
      init.body = a.html;
    } else {
      if (n.drzwi.co) { a.co = n.drzwi.co; if (typeof a.op !== 'string' || !a.op) a.op = nowyOp(); op = a.op; }
      naglowki['content-type'] = 'application/json';
      init.body = JSON.stringify(a);
    }
    let odp;
    try { odp = await fetchFn(url, init); } catch (e) { return { isError: true, text: zaslon('Miejsce nie odpowiada pod ' + url.origin + ': ' + (e && e.message ? e.message : e)) }; }
    if (odp.status >= 300 && odp.status < 400) return { isError: true, text: zaslon(`Miejsce odpowiedziało przekierowaniem (HTTP ${odp.status}${odp.headers.get('location') ? ' pod ' + odp.headers.get('location') : ''}); z kluczem za nim nie idę: ustaw JASKINIA_ADRES na właściwy adres`) };
    let surowe;
    try { surowe = await odp.text(); } catch (e) { return { isError: true, text: zaslon('odpowiedź Miejsca urwała się: ' + (e && e.message ? e.message : e)) }; }
    let tresc = null;
    // Najpierw zasłonić, potem skracać: ucięcie na granicy klucza zostawiało jego jawny początek (S132-3).
    try {
      const dane = zmiesc(JSON.parse(surowe, (_, v) => (typeof v === 'string' ? zaslonNapis(v) : v)), NAJWIECEJ_ZNAKOW_WYNIKU);
      tresc = JSON.stringify(dane, null, 1);
      if (tresc.length > NAJWIECEJ_ZNAKOW_WYNIKU) tresc = JSON.stringify(dane);
    } catch { /* nie JSON: zostaje tekst */ }
    if (tresc === null) {
      tresc = zaslon(surowe);
      if (tresc.length > NAJWIECEJ_ZNAKOW_WYNIKU) tresc = tresc.slice(0, NAJWIECEJ_ZNAKOW_WYNIKU) + `\n… (ucięte: odpowiedź ma ${surowe.length} znaków; zawęź pytanie)`;
    }
    const koszt = odp.headers.get('x-koszt');
    // Stopka idzie osobnym kawałkiem wyniku: pierwszy jest samą odpowiedzią domu, więc program może ją wczytać jako JSON.
    return { isError: odp.status >= 400, text: zaslon(tresc), stopka: zaslon(`HTTP ${odp.status}${koszt ? ' · koszt: ' + koszt : ''}${op ? ' · op: ' + op : ''}`) };
  }

  async function obsluz(w) {
    const { id, method, params } = w;
    const odpowiedz = (result) => ({ jsonrpc: '2.0', id, result });
    const blad = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (method === 'initialize') {
      const prosi = params && typeof params.protocolVersion === 'string' ? params.protocolVersion : null;
      return odpowiedz({
        protocolVersion: prosi && WERSJE_PROTOKOLU.includes(prosi) ? prosi : DOMYSLNA_WERSJA,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'jaskinia', version: wersja },
        instructions: `Narzędzia Miejsca Jaskini z rejestru czasowników (to samo co /co-tu-jest). Adres: ${adres || 'nie ustawiony'}; ${kto ? `wchodzisz jako uczestnik ${kto}` : `klucz: ${klucz ? 'ustawiony' : 'brak (czytasz jako zwiedzający)'}`}. ${POCZATEK} Każdy wynik kończy się kosztem w wierszach bazy: pula jest wspólna dla całego konta, więc nie wołaj spisu w pętli. Wynik ma najwyżej ${NAJWIECEJ_ZNAKOW_WYNIKU} znaków i zawsze jest całym JSON-em; gdy coś się nie zmieściło, pole uciete mówi co i jak to wziąć.`,
      });
    }
    if (method === 'ping') return odpowiedz({});
    if (method === 'tools/list') {
      // Znaki dla programu agenta (MCP od 2025-03-26): pytanie niczego nie zmienia, a ruch niczego nie niszczy (każda zmiana jest nową
      // wersją). Program, który je czyta, nie prosi człowieka o zgodę przy każdym odczycie.
      const lista = narzedzia.map(({ name, description, inputSchema, drzwi }) => ({ name, description: NAJPIERW[0] === name ? 'ZACZNIJ TUTAJ. ' + description : description, inputSchema,
        annotations: !drzwi || drzwi.metoda === 'GET' ? { readOnlyHint: true } : { readOnlyHint: false, destructiveHint: false } }));
      const ile = NAJPIERW.filter((n) => lista.some((x) => x.name === n)).length;
      return odpowiedz({ tools: [...lista.slice(0, ile), CZASOWNIKI, ...lista.slice(ile)] });
    }
    if (method === 'tools/call') {
      const nazwa = params && params.name;
      if (nazwa === CZASOWNIKI.name) {
        const wystawione = new Set(narzedzia.map((n) => n.name));
        const linie = rejestr().map((c) => `${c.nazwa} — ${wystawione.has(nazwaNarzedzia(c.nazwa)) ? 'narzędzie ' + nazwaNarzedzia(c.nazwa) : 'nie tutaj: ' + (POMIJANE[c.nazwa] || 'bez drzwi HTTP z JSON-em') } — ${c.ktoredy}`);
        return odpowiedz({ content: [{ type: 'text', text: linie.join('\n') }] });
      }
      const n = poNazwie.get(nazwa);
      if (!n) return blad(-32602, `nie ma narzędzia ${JSON.stringify(nazwa)}; listę daje tools/list`);
      if (n.tekst) {
        const strony = stronami(n.tekst());
        const nr = Math.min(strony.length, Math.max(1, Math.trunc(Number(params.arguments && params.arguments.strona)) || 1));
        return odpowiedz({ content: [{ type: 'text', text: strony[nr - 1] }, { type: 'text', text: `strona ${nr} z ${strony.length}${nr < strony.length ? `; dalej: strona=${nr + 1}` : ''}` }] });
      }
      const r = await wywolaj(n, params.arguments);
      return odpowiedz({ content: [{ type: 'text', text: r.text }, ...(r.stopka ? [{ type: 'text', text: r.stopka }] : [])], ...(r.isError ? { isError: true } : {}) });
    }
    if (typeof method === 'string' && method.startsWith('notifications/')) return null;
    return blad(-32601, `nieznana metoda ${JSON.stringify(method)}`);
  }

  // Jeden wiersz wejścia: wiadomość albo nic (powiadomienia nie dostają odpowiedzi).
  async function wiersz(tekst) {
    let w;
    try { w = JSON.parse(tekst); } catch { return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'to nie jest JSON' } }; }
    if (!w || typeof w !== 'object' || Array.isArray(w)) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'jedna wiadomość JSON-RPC na wiersz, bez paczek' } };
    // Każdy wyjątek po drodze to odpowiedź z błędem pod tym samym id, a nie cisza, w której klient czeka bez końca (S132-5).
    let r;
    try { r = await obsluz(w); } catch (e) { r = { jsonrpc: '2.0', id: w.id ?? null, error: { code: -32603, message: zaslon('błąd serwera narzędzi: ' + (e && e.message ? e.message : e)) } }; }
    return w.id === undefined ? null : r;
  }
  return { narzedzia, obsluz, wiersz };
}
