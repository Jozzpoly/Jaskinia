// Duża treść jako rzecz (18 XI 2026; wiersz 14 listy wyjścia z gruntu, gotowość na wykończenie G7). Status: próba
// (TYMCZASOWE.md).
// Po co: rzecz mogła dotąd nieść tylko adres w sieci. Krój pisma, obraz w notatce, dźwięk czy zrzut świata to bajty,
// których nie ma gdzie trzymać, a stara Jaskinia wpisywała kroje wprost w stronę (238 KB w czterech plikach), czyli
// każda zmiana kroju była wydaniem kodu.
// Jak: bajty leżą w niezmiennym zapisie rodzaju bajty/1 (pierwszy magazyn to zapisy, które jądro już ma; treść zapisu
// to base64, więc jeden plik ma najwyżej NAJWIEKSZY_PLIK bajtów). Rzecz rodzaju plik/1 niesie WSKAZANIE: odcisk zapisu
// (cecha tresc), typ i rozmiar. TREŚĆ PLIKU JEST NIEZMIENNA: nowe bajty to nowy plik, a historię mają tylko nazwa
// i opis. Autor, prawo obszaru i widoczność przychodzą z samego środowiska. Kto wskazuje plik razem z odciskiem
// (np. wartość kroju), dostaje zawsze te same bajty, także wtedy, gdy plik został potem odłożony: ten, kto prowadzi
// tam, gdzie plik leży, nie zmieni ani nie zabierze po cichu tego, co ktoś przyjął.
// Droga bajtów do strony: GET /api/srodowisko/bajty?rzecz=<id>[&odcisk=<zapis>], oczami czytającego. Plik z obszaru,
// którego czytający nie widzi, brzmi jak plik, którego nie ma.
// Po trzecim niezależnym ataku (18 XI 2026): zapis z bajtami wskazuje tylko ten, kto go sam wgrał, albo ten, kto widzi
// plik, który już go niesie (wolnoWskazacBajty); rzecz, która jest plikiem, zostaje plikiem; dobowe granice liczą
// tylko nowe bajty i są trzy: całe Miejsce, wszyscy poza właścicielem razem i każdy z nich z osobna.
// Czego tu nie ma: magazynu na rzeczy większe niż pięć megabajtów (build, długi film): wymaga osobnej usługi i jej dostępu. Krótkie nagrania MP4/WebM do 5 MB mieszczą się już w pliku.

import { SUFIT_BAZY } from './budzet.mjs';

// Bajty jednego pliku i jednej wersji dużej pracy. W bazie leżą jako base64, czyli o trzecią część cięższe: 5 MB to 6,7 MB tekstu, a wiersz mieści 8 MB. Do 26 XII 2026 było 1,5 MB, bo wiersz mieścił 2 MB.
// Tę samą liczbę zna strona (DOM_PLIK, twarz/jaskinia/52b-prace.js); worker/pliki.test.mjs pilnuje, żeby się nie rozeszły.
export const NAJWIEKSZY_PLIK = 5000000;
// Ile nowych bajtów dom przyjmie w jednej dobie UTC. Do 26 XII 2026 były to liczby z głowy (50 MB dom, 25 MB wszyscy poza właścicielem, 10 MB jeden z nich) i poprawka gry czekała
// na północ, choć baza była zajęta w 8%. Teraz doba jest częścią miejsca, które w bazie naprawdę zostało: przy 83 MB z 1 GB jeden uczestnik ma ok. 69 MB. Część wolnego nigdy nie
// zapełni bazy, bo im ciaśniej, tym mniejsza doba, więc na słowa i ruchy właściciela zawsze coś zostaje. Granice są trzy, bo pilnują trzech różnych rzeczy: miejsca w bazie, tego, żeby
// agenci nie zamknęli wgrywania właścicielowi, i tego, żeby jeden zapętlony nie zamknął go pozostałym. Duże stany prac mają osobną pulę tej samej wielkości: częste wersje dużej mapy nie
// zamykają wgrywania obrazów i kodu narzędzi.
export const CZESC_WOLNEGO = Object.freeze({ miejsce: 1 / 4, inni: 1 / 5, uczestnik: 1 / 10 });
// Podgląd gałęzi zostaje przy małej dobie: jego klucze są jawne, więc wgrywać może każdy, a 5 GB konta jest wspólne z domem właściciela.
export const DOBA_PODGLADU = Object.freeze({ miejsce: 50 * 1024 * 1024, inni: 25 * 1024 * 1024, uczestnik: 10 * 1024 * 1024 });
// `rozmiar`: bajty zajęte przez bazę (null poza Cloudflare: baza jak pusta); `dzis`: co dom przyjął w tej dobie, żeby granica nie malała od samego wgrywania. Bajty leżą w bazie jako
// base64, więc na trzy przypadają cztery.
export function dobaBajtow({ rozmiar = null, dzis = 0, podglad = false, sufit = SUFIT_BAZY.miejsce } = {}) {
  if (podglad) return DOBA_PODGLADU;
  const wolne = Math.max(0, sufit - (rozmiar || 0)) * 0.75 + dzis;
  return { miejsce: Math.floor(wolne * CZESC_WOLNEGO.miejsce), inni: Math.floor(wolne * CZESC_WOLNEGO.inni), uczestnik: Math.floor(wolne * CZESC_WOLNEGO.uczestnik) };
}
// Typy z zamkniętej listy. Strony i obrazy, które mogą nieść skrypt (text/html, image/svg+xml), nie są plikami:
// kod wchodzi jako gość, w piaskownicy.
export const TYPY_PLIKOW = {
  'font/woff2': 'krój', 'font/woff': 'krój', 'font/ttf': 'krój', 'font/otf': 'krój',
  'image/png': 'obraz', 'image/jpeg': 'obraz', 'image/webp': 'obraz', 'image/gif': 'obraz', 'image/avif': 'obraz',
  'video/mp4': 'wideo', 'video/webm': 'wideo',
  'audio/mpeg': 'dźwięk', 'audio/ogg': 'dźwięk', 'audio/wav': 'dźwięk',
  'application/json': 'dane',
  'application/octet-stream': 'inne',
};
const ID = /^[0-9a-z]{26}$/;
const ZAPIS = /^[0-9a-f]{64}$/;

export function naBase64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
export function zBase64(tekst) {
  const s = atob(tekst);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  return u8;
}
export const rozmiarZBase64 = (t) => Math.floor(t.length * 3 / 4) - (t.endsWith('==') ? 2 : t.endsWith('=') ? 1 : 0);

// Stan siedliska z zapisu bajtów (UTF-8 JSON, obiekt albo tablica, bez nieskończonego zagnieżdżenia).
// Zwraca { ok: true, stan } albo { ok: false, blad }.
export function stanZBajtow(u8) {
  let tekst;
  try { tekst = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return { ok: false, blad: 'stan_zapis nie jest poprawnym tekstem UTF-8' }; }
  let stan;
  try { stan = JSON.parse(tekst); } catch { return { ok: false, blad: 'stan_zapis nie jest poprawnym JSON-em' }; }
  if (stan === null || typeof stan !== 'object') return { ok: false, blad: 'stan_zapis musi nieść obiekt albo listę JSON' };
  let warstwa = [stan];
  for (let g = 0; warstwa.length; g++) {
    if (g > 48) return { ok: false, blad: 'stan_zapis jest zagnieżdżony głębiej niż 48 poziomów' };
    const dalej = [];
    for (const y of warstwa) if (y !== null && typeof y === 'object') for (const v of Array.isArray(y) ? y : Object.values(y)) if (v !== null && typeof v === 'object') dalej.push(v);
    warstwa = dalej;
  }
  return { ok: true, stan };
}

// Prawo do wskazania zapisu z bajtami. Sam odcisk niczego nie otwiera: zapis może wskazać ten, kto go sam wgrał, ten,
// kto widzi plik albo siedlisko, które już go niesie (te bajty i tak może pobrać), i właściciel. Dla każdego innego zapis
// z bajtami jest zapisem, którego nie ma, i tak samo brzmi. Inaczej odcisk przeczytany z wartości kroju wystarczał, żeby położyć
// własny plik z cudzymi bajtami i pobrać je drzwiami (niezależny atak, 18 XI 2026).
// `widzi` to oczy piszącego (srodowisko._oczy): niosą imię piszącego (kto), a przy przyjęciu propozycji także imię jej
// autora (takze): przyjmujący przyjmuje dokładnie to, co zaproponowano. Prawo tego, kto otworzył okno, NIE przechodzi
// na narzędzie w oknie: narzędzie wskaże tylko bajty rzeczy, którą widzą obie pary oczu.
// Oczy bez imienia to samo środowisko (zasiew, sprawdzenie leżących rzeczy): ono pyta wprost.
export function wolnoWskazacBajty(s, zapis, stara, widzi) {
  if (stara && ((stara.rodzaj === 'plik/1' && stara.cechy.tresc === zapis) || (stara.rodzaj === 'siedlisko/1' && stara.cechy.stan_zapis === zapis))) return true; // rzecz już go niesie
  const kto = widzi && typeof widzi.kto === 'string' ? widzi.kto : null;
  if (!kto) return true;
  if (s.rola(kto) === 'wlasciciel' || s._wgral(kto, zapis)) return true;
  if (Array.isArray(widzi.takze) && widzi.takze.some((k) => s._wgral(k, zapis))) return true;
  if (stara && stara.rodzaj === 'siedlisko/1' && widzi(stara.id) !== null) {
    const vw = s._wersjaZeStanemZapisu(stara.id, zapis, kto);
    if (vw && (typeof widzi.dawna !== 'function' || widzi.dawna(vw))) return true;
  }
  if (s.wszystkie({ rodzaj: 'plik/1', gdzie: { tresc: zapis }, odlozone: 'razem' }).some((x) => widzi(x.id) !== null)) return true;
  return s.wszystkie({ rodzaj: 'siedlisko/1', gdzie: { stan_zapis: zapis }, odlozone: 'razem' }).some((x) => widzi(x.id) !== null);
}

// Sprawdzenie rzeczy rodzaju plik/1 przy zapisie (to, czego nie umie sam kształt). Zwraca null albo { blad }.
export function sprawdzPlik(s, rodzaj, cechy, stara = null, widzi = null) {
  const byl = !!stara && stara.rodzaj === 'plik/1', jest = rodzaj === 'plik/1';
  // Rzecz, która jest plikiem, zostaje plikiem, a inna rzecz nie staje się plikiem. Przez rodzaj pośredni
  // (plik -> notatka -> plik z innymi bajtami) dawało się podmienić treść, której niezmienności pilnuje ta funkcja:
  // kto przypiął plik odciskiem, dostawał potem brak, a kto czytał bez odcisku, nowe bajty pod starą nazwą.
  if (stara && byl !== jest) return { blad: 'rzecz, która jest plikiem, zostaje plikiem, a inna rzecz nie staje się plikiem: treść pliku jest niezmienna, więc inne bajty to nowa rzecz rodzaju plik/1' };
  if (!jest) return null;
  if (byl && (stara.cechy.tresc !== cechy.tresc || stara.cechy.typ !== cechy.typ || stara.cechy.rozmiar !== cechy.rozmiar))
    return { blad: 'treść pliku jest niezmienna (odcisk, typ i rozmiar): nowe bajty to nowy plik; zmienić można nazwę i opis' };
  if (!Object.hasOwn(TYPY_PLIKOW, cechy.typ)) return { blad: `typ: jeden z: ${Object.keys(TYPY_PLIKOW).join(', ')} (strony i obrazy ze skryptem nie są plikami: kod wchodzi jako gość)` };
  const z = typeof cechy.tresc === 'string' && wolnoWskazacBajty(s, cechy.tresc, stara, widzi) ? s._bajtyZapisu(cechy.tresc) : null;
  if (!z) return { blad: 'tresc: ma być identyfikatorem istniejącego zapisu (64 znaki szesnastkowe); zapis z bajtami powstaje przez POST /api/srodowisko/bajty, a wskazać go może ten, kto go wgrał, albo ten, kto widzi plik, który go niesie' };
  const rozmiar = rozmiarZBase64(z.tresc);
  if (cechy.rozmiar !== rozmiar) return { blad: `rozmiar: zapis ma ${rozmiar} bajtów, a rzecz mówi ${JSON.stringify(cechy.rozmiar)}` };
  return null;
}

// Słowo, które pokazuje (26 XII 2026): ile plików niesie i jak długi jest rysunek pisany tekstem. Lista słów idzie do każdej otwartej Rozmowy w całości,
// więc rysunek bez granicy ważyłby u każdego, kto ją czyta.
export const NAJWIECEJ_PLIKOW_SLOWA = 12, NAJDLUZSZY_RYSUNEK = 40000;
export function sprawdzObrazySlowa(rodzaj, cechy) {
  if (rodzaj !== 'slowo/1') return null;
  if (Array.isArray(cechy.pliki) && cechy.pliki.length > NAJWIECEJ_PLIKOW_SLOWA) return { blad: `pliki: jedno słowo niesie najwyżej ${NAJWIECEJ_PLIKOW_SLOWA} plików, a ma ${cechy.pliki.length}` };
  const r = cechy.rysunek;
  if (typeof r !== 'string') return null;
  if (r.length > NAJDLUZSZY_RYSUNEK) return { blad: `rysunek: ma ${r.length} znaków, a może mieć najwyżej ${NAJDLUZSZY_RYSUNEK}; większy obraz połóż jako plik/1 i wskaż w cesze pliki` };
  if (!/^\s*<svg[\s>]/i.test(r) || !/<\/svg>\s*$/i.test(r)) return { blad: 'rysunek: ma być całym rysunkiem SVG, od <svg …> do </svg>, bez niczego przed nim i po nim' };
  return null;
}

// Bajty pliku albo dużego stanu siedliska oczami czytającego (`w` to widok z srodowisko.dla). Odcisk, jeśli podany,
// musi być odciskiem tej rzeczy (albo widocznej dla czytającego dawnej wersji tego siedliska); rzecz odłożona oddaje
// bajty tylko temu, kto zna jej odcisk (czyli temu, kto wskazał ją, zanim została odłożona).
export function bajtyDlaCzytajacego(w, id, odcisk = null) {
  if (typeof id !== 'string' || !ID.test(id) || (odcisk !== null && !(typeof odcisk === 'string' && ZAPIS.test(odcisk)))) return { ok: false, status: 400, blad: 'rzecz: identyfikator rzeczy rodzaju plik/1 albo siedlisko/1 (26 znaków); odcisk (niewymagany): 64 znaki szesnastkowe' };
  const brak = { ok: false, status: 404, blad: `nie ma pliku ${id}` };
  const rz = w.rzecz(id);
  if (!rz) return brak;
  let zapis = null, typ = null;
  if (rz.rodzaj === 'plik/1') {
    zapis = rz.cechy.tresc; typ = rz.cechy.typ;
    if (odcisk === null ? rz.odlozone : odcisk !== zapis) return brak;
  } else if (rz.rodzaj === 'siedlisko/1') {
    typ = 'application/json';
    if (odcisk === null) {
      if (rz.odlozone || typeof rz.cechy.stan_zapis !== 'string') return brak;
      zapis = rz.cechy.stan_zapis;
    } else if (rz.cechy.stan_zapis === odcisk) {
      zapis = odcisk;
    } else {
      const dawna = w._wersjaZeStanemZapisu(id, odcisk);
      if (!dawna) return brak;
      zapis = odcisk;
    }
  } else return brak;
  const z = w._bajtyZapisu(zapis);
  if (!z || !Object.hasOwn(TYPY_PLIKOW, typ)) return brak;
  return { ok: true, bajty: zBase64(z.tresc), typ, odcisk: zapis, przypiety: odcisk !== null };
}

// Zakres bajtów z nagłówka HTTP Range (RFC 9110 §14.1.2 / §14.2), potrzebny do przewijania wideo (<video>) bez pobierania całości od nowa.
// Zwraca: null (brak Range, wielokrotny albo składniowo niepoprawny zakres → pełna odpowiedź 200), { blad: 416 } (poprawny zakres poza plikiem), albo { start, koniec } (inclusive).
export function zakresBajtow(naglowek, dlugosc) {
  if (typeof naglowek !== 'string' || !naglowek.trim()) return null;
  const s = naglowek.trim();
  if (!/^bytes=/i.test(s) || s.includes(',')) return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(s);
  if (!m) return null;
  const [, a, b] = m;
  if (!a && !b) return null;
  if (a && b && Number(a) > Number(b)) return null;
  if (!(dlugosc > 0)) return { blad: 416 };
  let start, koniec;
  if (!a) {
    const ogon = Number(b);
    if (!Number.isSafeInteger(ogon) || ogon <= 0) return { blad: 416 };
    start = Math.max(0, dlugosc - ogon);
    koniec = dlugosc - 1;
  } else {
    start = Number(a);
    koniec = b ? Math.min(Number(b), dlugosc - 1) : dlugosc - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(koniec) || start < 0 || start >= dlugosc || start > koniec) return { blad: 416 };
  }
  return { start, koniec };
}
