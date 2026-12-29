// Środowisko: cienka warstwa nad jądrem Miejsca (17 XI 2026). Status: próba (TYMCZASOWE.md).
// Jądro (miejsce.mjs) zna zapis, akt i głowę i nie wie, czym jest karta ani projekt. Ta warstwa dokłada to, czego
// potrzeba, żeby Jaskinia rosła cudzą ręką bez zmiany kodu:
//   - rzecz: tożsamość (głowa `rzecz:<id>`) i jej kolejne zapisy; rodzaj z pokoleniem (`projekt/1`);
//   - kształt: opis rodzaju jest rzeczą rodzaju `ksztalt/1`, czyli daną. Nowy rodzaj dokłada się ruchem;
//   - obszar: miejsce z ustawieniami (ile wolno agentom, ile uwagi, kto widzi, kto układa); obszar leży w obszarze;
//   - prawo do skutku liczone z danych: ten sam ruch daje skutek, propozycję albo odmowę zależnie od obszaru;
//   - propozycja z cyklem życia (czeka, przyjęta, odrzucona, wycofana);
//   - odkładanie i przywracanie rzeczy oraz cofanie do wcześniejszej wersji (nic nie znika, wszystko jest nową wersją);
//   - spis rzeczy i odniesień liczony z dziennika (tabele `rzeczy` i `odniesienia` da się odbudować z głów).
// Słowa: Miejsce to całość; obszar to węzeł z ustawieniami; cecha to pole kształtu (nazwy za Opusem czatu, 17 XI).
// Sprawdzanie jest przy zapisie, nie przy czytaniu: nieznaną cechę wolno i zostaje zachowana, niepoprawną odbijają
// drzwi ze zdaniem, co jest nie tak (falsyfikator Opusa Code do własnego prawa 1).
//
// Druga noc (17 XI, po niezależnym ataku; plan budowy, par. 0b): sprawdzenie treści i prawo do ruchu są rozdzielone
// (`_sprawdzTresc` nie wie, kto pyta; `ocen` nie wie, czy treść jest poprawna), prawo liczy się w obszarze źródłowym
// i docelowym, a propozycję przyjmuje tylko ten, kto sam mógłby zrobić ten ruch ze skutkiem. Wszystkie zmiany idą
// jedną kolejką, więc ruch nie przeplata się z innym ruchem.
import { poprawneImie, skrot } from './miejsce.mjs';
import { PRZEDROSTEK_GOSCIA } from './klucze.mjs';
import { opKlienta } from './ksztalty.mjs';
import { sprawdzUstawienie, POKRETLO_ZESTAWOW } from './ustawienia.mjs';
import { sprawdzPlik, sprawdzObrazySlowa, wolnoWskazacBajty, naBase64, zBase64, rozmiarZBase64, stanZBajtow, NAJWIEKSZY_PLIK, dobaBajtow } from './pliki.mjs';
import { rozmiarBazy } from './budzet.mjs';
import { sprawdzOko } from './oko.mjs';
import { spisModulow, bezSpisu, brakujace, STRONA } from './moduly.mjs';
import { UZYWA, UZYWA_NAJWIECEJ, uzyteWStanie } from './uzywa.mjs';

export const SRODOWISKO = 'srodowisko-1';
export const CZYTELNIK_PODGLADU = 'podglad'; // imię czytającego bez klucza na podglądzie; uczestnikiem jest tylko tam
export const AUTOMAT = 'srodowisko'; // uczestnik, którym środowisko samo zasiewa swoje rzeczy; imię zastrzeżone
const ODMOWA_PRZYJECIA = 'propozycję przyjmuje właściciel albo uczestnik, który sam mógłby zrobić ten ruch ze skutkiem';
// Trzeci parametr dróg zapisu to ślad ciała (napis) albo, przy ruchu z okna, {slad, przez}: ślad i imię tego, kto
// otworzył okno, z którego pisze gość.
const sladZ = (x) => (x && typeof x === 'object' ? x.slad : x) ?? null;
const przezZ = (x) => (x && typeof x === 'object' && typeof x.przez === 'string' ? x.przez : null);
// Znak drzwi (8 XII 2026, niezależny atak na wejście z linku, D1 i D2). Rzeczy poswiadczenie/1 zakładają i zmieniają tylko
// same drzwi właściciela (worker/drzwi-http.mjs), które dokładają ten znak do śladu ruchu. Symbol nie przejdzie przez HTTP
// ani JSON, więc nie poda go żaden klient, także z sesją właściciela. Do 8 XII sesja właściciela (skradzione ciastko albo
// skrypt spod /dom/ w czasie jego wizyty) mogła położyć bliźniaka wejścia z tym samym skrótem i pokoleniem, przywrócić
// odłożone urządzenie albo cofnąć wyjście, i wtedy odłożenie ani wyjście nie zamykały już skradzionego ciastka.
export const Z_DRZWI = Symbol('drzwi');
const zDrzwi = (x) => !!x && typeof x === 'object' && x.zDrzwi === Z_DRZWI;
// Znak „tylko propozycja” (16 XII 2026): wewnętrzne drogi automatu (np. pole zagraj: z pliku odpowiedzi w rozmowa.mjs)
// dokładają ten symbol, żeby ruch NIGDY nie wykonał się ze skutkiem nawet ręką automatu z prawem prowadzenia. Symbol
// nie przejdzie przez HTTP ani JSON i może wyłącznie osłabić prawo (ze skutku na propozycję dla właściciela), nigdy wzmocnić.
export const TYLKO_PROPOZYCJA = Symbol('tylko-propozycja');
const tylkoPropozycja = (x) => !!x && typeof x === 'object' && x.tylkoPropozycja === TYLKO_PROPOZYCJA;
const podpisZ = (x) => (tylkoPropozycja(x) && typeof x.podpis === 'string' && x.podpis.trim() ? x.podpis.trim().slice(0, 60) : null);
const DRZWI_ZAMKNIETE = 'obszar Drzwi zmieniają tylko drzwi i zasiew: ręką, także właściciela, nie da się go otworzyć, przenieść, odłożyć ani zmienić (inaczej sesja właściciela, także skradziona, wystawiłaby obcym identyfikatory jego urządzeń)';
const TYLKO_DRZWI = 'poświadczenie do drzwi zakładają i zmieniają tylko drzwi (/api/drzwi/); ręką, także właściciela, wolno je tylko odłożyć, a odłożonego nie da się przywrócić ani cofnąć (inaczej odłożenie urządzenia albo wyjście dałoby się odwrócić cudzą ręką z sesją właściciela)';

const RODZAJ = /^[a-z][a-z0-9_.-]{0,79}\/[1-9][0-9]{0,5}$/;
const RODZAJ_LUB_NAZWA = /^[a-z][a-z0-9_.-]{0,79}(\/[1-9][0-9]{0,5})?$/;
const ID = /^[0-9a-z]{26}$/;
const ZAPIS = /^[0-9a-f]{64}$/;
const GEST = /^[A-Za-z0-9_-]{8,24}$/;
// Ile rzeczy rusza jedna czynność zbiorcza (cofnięcie gestu, powrót do zapisanego układu).
export const NAJWIECEJ_W_GESCIE = 1000;
const CECHA = /^[a-z][a-z0-9_]{0,39}$/;
const ALFABET = '0123456789abcdefghjkmnpqrstvwxyz';

export const TYPY = {
  tekst: 'napis',
  liczba: 'liczba skończona',
  'tak-nie': 'true albo false',
  czas: 'chwila w zapisie ISO 8601, np. 2026-11-17T02:30:00Z albo sama data 2026-11-17',
  adres: 'adres http albo https',
  rzecz: 'identyfikator innej rzeczy (26 znaków); w opisie cechy można podać `rodzaj`, którego ta rzecz ma być',
  zapis: 'identyfikator niezmiennego zapisu (64 znaki szesnastkowe), np. kodu gościa',
  lista: 'lista wartości jednego typu; opis cechy podaje typ elementów w `z`',
  wybor: 'jedna z wartości wymienionych w `wartosci`',
  dowolne: 'dowolna wartość JSON; środowisko jej nie sprawdza',
};
// Typy, które mogą być częścią klucza rzeczy (tożsamości liczonej z cech): tylko wartości proste.
const TYPY_KLUCZA = ['tekst', 'liczba', 'tak-nie', 'czas', 'adres', 'rzecz', 'zapis', 'wybor'];
export const STOPNIE = ['nic', 'proponowac', 'porzadkowac', 'prowadzic'];
export const UWAGI = ['cisza', 'skrot', 'znak', 'budzi'];
export const WIDZI = ['wlasciciel', 'uczestnicy', 'wszyscy'];
export const UKLADA = ['reka', 'regula', 'agent'];
export const USTAWIENIA = { ile_wolno: STOPNIE, uwaga: UWAGI, widzi: WIDZI, uklada: UKLADA };
export const DOMYSLNE = { ile_wolno: 'proponowac', uwaga: 'znak', widzi: 'wszyscy', uklada: 'reka' };
export const ROLE = ['wlasciciel', 'agent', 'automat'];
// Rodzaje, których kształt i rzeczy trzymają całość w ryzach: zmienia je tylko właściciel.
// Rodzaje, które środowisko rozumie samo: kształt ich następnego pokolenia też ustala tylko właściciel.
const RODZAJE_SRODOWISKA = ['ksztalt', 'obszar', 'uczestnik', 'propozycja', 'poswiadczenie', 'pokretlo', 'wartosc', 'zestaw', 'plik', 'okno', 'pochodzenie', 'punkt', 'siedlisko'];
// Warianty (19 XI 2026): czego się nie kopiuje. Kopia prawa (obszar, uczestnik), tożsamości (poświadczenie), okna,
// propozycji albo kształtu nie byłaby wariantem, tylko drugą rzeczą o tym samym znaczeniu; kopia pochodzenia nie ma sensu.
// wiadomosc: kopia omijała sprawdzenie adresatów i nadawcy (atak Carbona S113-A2, 5 XII 2026); wiadomość pisze się od nowa
const NIE_DO_KOPII = ['propozycja', 'poswiadczenie', 'uczestnik', 'pochodzenie', 'obszar', 'ksztalt', 'okno', 'gosc', 'kod', 'wiadomosc', 'wersja', 'zrodlo-wersji'];
// Jak jawny jest obszar: kto go widzi. Ruch pośredni (kopia, powrót kopii do źródła, powrót do punktu, cofnięcie,
// cofnięcie gestu, powrót do układu, domyślny), po którym jakąś treść widzi więcej osób niż przedtem, jest publikacją,
// a publikacja ma być gestem właściciela (_publikuje, _odmowaPublikacji).
const JAWNOSC = { wlasciciel: 0, uczestnicy: 1, wszyscy: 2 };
const PUBLIKUJ = 'publikuj: true, gdy świadomie publikujesz (po ruchu coś zobaczy więcej osób niż dotąd); w innym wypadku pomiń';
// Ile odniesień najwyżej oddaje "co na to wskazuje" (wskazujaNa): odczyt rzeczy ma kosztować tyle samo przy pięciu
// i przy pięciuset rzeczach, które na nią wskazują (niezależny atak na warianty, 20 XI 2026: każda kopia wskazuje źródło).
export const WSKAZUJA_NAJWIECEJ = 50;
// Ile wierszy odniesień najwyżej przegląda odczyt dla kogoś, przed kim coś jest zamknięte: granica listy liczy się
// wtedy PO okularach, a koszt i tak ma zostać ograniczony (atak 6 na warianty, F3, 20 XI 2026).
export const WSKAZUJA_PRZEGLAD = 400;
// Porównanie treści bez względu na kolejność kluczy (w każdej głębokości).
const kanon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));
// poswiadczenie/1 przychodzi z drzwiami wlasciciela (PR 51): stoi tu zawczasu, zeby rozstrzygniecie konfliktu przy scalaniu nie wypisalo go z rdzenia.
const KSZTALTY_RDZENIA = ['ksztalt/1', 'obszar/1', 'uczestnik/1', 'propozycja/1', 'poswiadczenie/1', 'plik/1', 'okno/1', 'okno/2', 'siedlisko/1'];
// Ile bajtów JSON (UTF-8) mieści bezpośrednia cecha stan w siedlisko/1 (64 KB); większy stan wchodzi jako plik/1 (cecha plik).
// Liczymy bajty, nie znaki: 65 000 znaków spoza alfabetu łacińskiego to blisko 200 KB (atak Fable, 1 XII 2026, D6).
export const NAJWIEKSZY_STAN_SIEDLISKA = 65536;
// Dwie niezależne cechy stanu twarzy. Razem z nagłówkiem ruchu muszą zmieścić się w 1 MiB żądania.
export const NAJWIEKSZY_STAN_JASKINI = 256 * 1024;
// Mały obraz pracy (cecha obraz, 16 XII 2026): stoi w <img> twarzy, więc tylko zwykłe obrazy bitowe, bez SVG i bez adresów.
export const NAJWIEKSZY_OBRAZ_PRACY = 48000;
export const OBRAZ_PRACY = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
const bajtowJson = (v) => { const s = JSON.stringify(v); return s === undefined ? 0 : new TextEncoder().encode(s).length; };
// Ile propozycji jednego uczestnika może czekać naraz: lista "czeka na właściciela" ma zostać listą, nie zalewem.
export const NAJWIECEJ_CZEKAJACYCH = 20;
// Co da się zrobić z rzeczą jednym ruchem i jak nazywa się skutek.
const SKUTKI = { poloz: 'polozone', odloz: 'odlozone', przywroc: 'przywrocone', cofnij: 'cofniete' };

const blad = (status, tekst, extra = {}) => ({ ok: false, status, blad: tekst, ...extra });

export function noweId() {
  const b = new Uint8Array(17);
  crypto.getRandomValues(b);
  let bity = 0n;
  for (const x of b) bity = (bity << 8n) | BigInt(x);
  let s = '';
  for (let i = 0; i < 26; i++) { s = ALFABET[Number(bity & 31n)] + s; bity >>= 5n; }
  return s;
}

// Identyfikator wyliczony z tego, kto i jaką czynnością coś zakłada: ponowienie tej samej czynności (ten sam op)
// trafia w tę samą rzecz, więc nic nie powstaje dwa razy.
export async function idZ(...czesci) {
  let bity = BigInt('0x' + (await skrot(czesci.map(String).join('|'))).slice(0, 34));
  let s = '';
  for (let i = 0; i < 26; i++) { s = ALFABET[Number(bity & 31n)] + s; bity >>= 5n; }
  return s;
}

// Szybki odcisk bez kryptografii (FNV-1a, 32 bity): tylko do sprawdzenia "czy ziarno w kodzie się zmieniło".
export function szybkiOdcisk(tekst) {
  let h = 0x811c9dc5;
  for (let i = 0; i < tekst.length; i++) { h ^= tekst.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const nazwaRodzaju = (r) => String(r).split('/')[0];
const typCechy = (def) => (typeof def === 'string' ? def : def && def.typ);

// Treść rzeczy w zapisie. Kolejność pól jest stała, bo z treści liczy się identyfikator zapisu.
// Rzecz, która z natury należy do innej (kształt mówi lezy_z), nie ma własnego obszaru: DZISIEJSZY obszar zawsze
// wynika z rzeczy wskazanej cechą (obszar_z), a nie z tego, co stoi w zapisie. Pole obszar mówi w jej zapisie co innego:
// gdzie rzecz leżała, GDY TEN ZAPIS POWSTAŁ (znacznik wtedy). Bez tego każdy strażnik historii widział dawną wersję
// takiej rzeczy w obszarze głównym, więc położenia, wartości i zapisane układy z czasu, gdy ich widok albo zasięg leżał
// w obszarze zamkniętym, wychodziły na jaw, gdy tylko właściciel przeniósł go do jawnego (niezależny atak, 18 XI 2026).
// Zapis takiej rzeczy sprzed tej poprawki (obszar_z bez znacznika) nie wie, gdzie rzecz leżała: zob. obszar_nieznany.
function trescRzeczy({ obszar, cechy, zachowanoKopie = false, odlozone = false, powod = null, zNatury = null }) {
  return JSON.stringify({ obszar: obszar ?? null, ...(zNatury ? { obszar_z: zNatury, wtedy: 1 } : {}), cechy, ...(zachowanoKopie ? { zachowano_kopie: 1 } : {}), ...(odlozone ? { odlozone: true, ...(powod ? { powod } : {}) } : {}) });
}
// Czy zapis jest dawnym zapisem rzeczy leżącej z natury, który nie mówi, gdzie rzecz wtedy leżała.
const obszarNieznany = (t) => typeof t.obszar_z === 'string' && t.wtedy !== 1;

// Tekst do szukania: wszystkie napisy z cech, małymi literami (po polsku), najwyżej 4000 znaków.
function doSzukania(cechy) {
  const cz = [];
  const idz = (w, gl) => {
    if (gl > 4 || cz.length > 400) return;
    if (typeof w === 'string') cz.push(w.length > 600 ? w.slice(0, 600) : w);
    else if (Array.isArray(w)) for (const x of w) idz(x, gl + 1);
    else if (w && typeof w === 'object') for (const x of Object.values(w)) idz(x, gl + 1);
  };
  idz(cechy, 0);
  return cz.join(' \n ').toLocaleLowerCase('pl').slice(0, 4000);
}

// Czy to chwila, która istnieje: zapis ISO 8601 z prawdziwym dniem miesiąca (30 lutego odpada).
function poprawnyCzas(w) {
  if (typeof w !== 'string' || w.length > 40) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})(T.*)?$/.exec(w);
  if (!m || Number.isNaN(Date.parse(w))) return false;
  const [r, mi, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mi >= 1 && mi <= 12 && d >= 1 && d <= new Date(Date.UTC(r, mi, 0)).getUTCDate();
}

// Adres http albo https, bez białych znaków i znaków sterujących. Wystawione, żeby ten, kto przynosi adresy
// z zewnątrz (obserwator faktów), sprawdzał je tą samą regułą, a nie jej kopią.
export function poprawnyAdres(w) {
  if (typeof w !== 'string' || w.length > 2000 || /[\s\u0000-\u001f\u007f]/.test(w) || !/^https?:\/\//i.test(w)) return false;
  try { const u = new URL(w); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; }
}

// Sprawdzenie surowej wartości, zanim cokolwiek ją obejrzy: nie za głęboka i bez liczb, których JSON nie umie zapisać
// (1e999 po wczytaniu jest nieskończonością, a przy zapisie po cichu stałoby się null).
export function wadaSurowej(w, glebokosc = 0) {
  if (typeof w === 'number') return Number.isFinite(w) ? null : 'jest w niej liczba poza zakresem (np. 1e999); JSON takiej nie zapisze';
  if (!w || typeof w !== 'object') return null;
  if (glebokosc >= 32) return 'jest zagnieżdżona głębiej niż na 32 poziomy';
  for (const x of Array.isArray(w) ? w : Object.values(w)) { const b = wadaSurowej(x, glebokosc + 1); if (b) return b; }
  return null;
}

// --- sprawdzanie wartości względem opisu cechy ------------------------------------------------------------------
// `maRzecz(id)` oddaje rzecz albo null; `maZapis(id)` oddaje rodzaj zapisu albo null.
function sprawdzWartosc(def, w, sciezka, maRzecz, maZapis) {
  const typ = typCechy(def);
  switch (typ) {
    case 'tekst': return typeof w !== 'string' ? `${sciezka}: ma być napisem` : (w.length <= 200000 ? null : `${sciezka}: napis ma ${w.length} znaków, a może mieć najwyżej 200000`);
    case 'liczba': return typeof w === 'number' && Number.isFinite(w) ? null : `${sciezka}: ma być liczbą`;
    case 'tak-nie': return typeof w === 'boolean' ? null : `${sciezka}: ma być true albo false`;
    case 'czas': return poprawnyCzas(w) ? null : `${sciezka}: ma być istniejącą chwilą w zapisie ISO 8601 (np. 2026-11-17T02:30:00Z albo 2026-11-17)`;
    case 'adres': return poprawnyAdres(w) ? null : `${sciezka}: ma być adresem http albo https, bez spacji i znaków sterujących`;
    case 'rzecz': {
      if (typeof w !== 'string' || !ID.test(w)) return `${sciezka}: ma być identyfikatorem rzeczy (26 znaków)`;
      const r = maRzecz(w);
      if (!r) return `${sciezka}: nie ma rzeczy ${w}`;
      const chce = typeof def === 'object' && def.rodzaj;
      if (chce && r.rodzaj !== chce && nazwaRodzaju(r.rodzaj) !== chce) return `${sciezka}: rzecz ${w} jest rodzaju ${r.rodzaj}, a ma być ${chce}`;
      return null;
    }
    case 'zapis': {
      const rz = typeof w === 'string' && ZAPIS.test(w) ? maZapis(w) : null;
      if (!rz) return `${sciezka}: ma być identyfikatorem istniejącego zapisu (64 znaki szesnastkowe)`;
      const chce = typeof def === 'object' && def.rodzaj;
      if (chce && rz !== chce && nazwaRodzaju(rz) !== chce) return `${sciezka}: zapis ${w.slice(0, 12)}… jest rodzaju ${rz}, a ma być ${chce}`;
      return null;
    }
    case 'lista': {
      if (!Array.isArray(w) || w.length > 2000) return `${sciezka}: ma być listą (najwyżej 2000 elementów)`;
      const z = typeof def === 'object' ? def.z : null;
      for (let i = 0; i < w.length; i++) { const b = sprawdzWartosc(z, w[i], `${sciezka}[${i}]`, maRzecz, maZapis); if (b) return b; }
      return null;
    }
    case 'wybor': return typeof def === 'object' && Array.isArray(def.wartosci) && def.wartosci.includes(w) ? null : `${sciezka}: ma być jedną z wartości: ${((def && def.wartosci) || []).join(', ')}`;
    case 'dowolne': return null;
    default: return `${sciezka}: kształt podaje nieznany typ ${JSON.stringify(typ)}`;
  }
}

function sprawdzDefinicje(nazwa, def, glebokosc = 0) {
  if (typeof def === 'string') def = { typ: def };
  if (!def || typeof def !== 'object' || Array.isArray(def)) return `cecha ${nazwa}: opis ma być obiektem z polem typ`;
  if (!Object.hasOwn(TYPY, def.typ)) return `cecha ${nazwa}: nieznany typ ${JSON.stringify(def.typ)}; znane typy: ${Object.keys(TYPY).join(', ')}`;
  if ('opis' in def && typeof def.opis !== 'string') return `cecha ${nazwa}: opis ma być napisem`;
  if ('wymagana' in def && typeof def.wymagana !== 'boolean') return `cecha ${nazwa}: wymagana ma być true albo false`;
  if ((def.typ === 'rzecz' || def.typ === 'zapis') && 'rodzaj' in def && !(typeof def.rodzaj === 'string' && RODZAJ_LUB_NAZWA.test(def.rodzaj))) return `cecha ${nazwa}: rodzaj ma być nazwą rodzaju, np. projekt/1 albo samo projekt`;
  if (def.typ === 'wybor' && !(Array.isArray(def.wartosci) && def.wartosci.length && def.wartosci.every((x) => typeof x === 'string'))) return `cecha ${nazwa}: wybor potrzebuje niepustej listy napisów w wartosci`;
  if (def.typ === 'lista') {
    if (!('z' in def)) return `cecha ${nazwa}: lista potrzebuje typu elementów w polu z (np. "tekst" albo {"typ":"rzecz","rodzaj":"projekt/1"})`;
    if (glebokosc >= 3) return `cecha ${nazwa}: lista w liście w liście to za głęboko; użyj typu dowolne`;
    const b = sprawdzDefinicje(nazwa + '[]', def.z, glebokosc + 1);
    if (b) return b;
  }
  return null;
}

// Kształt kształtu jest wpisany tutaj: to jedyna rzecz o kształtach, którą warstwa wie sama z siebie.
export function sprawdzKsztalt(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['kształt: cechy mają być obiektem'];
  const b = [];
  if (typeof c.dla !== 'string' || !RODZAJ.test(c.dla)) b.push('dla: nazwa rodzaju z pokoleniem, np. postac/1 (małe litery, cyfry, kropka, - i _, potem /numer)');
  if (typeof c.opis !== 'string' || !c.opis.trim()) b.push('opis: jedno zdanie, czym jest rzecz tego rodzaju (napis, wymagany)');
  if (!c.cechy || typeof c.cechy !== 'object' || Array.isArray(c.cechy)) b.push('cechy: obiekt {nazwa cechy: {typ, opis, wymagana}}; może być pusty {}');
  else {
    for (const [n, def] of Object.entries(c.cechy)) {
      if (!CECHA.test(n)) { b.push(`cecha ${JSON.stringify(n)}: nazwa z małych liter, cyfr i _, do 40 znaków`); continue; }
      const e = sprawdzDefinicje(n, def);
      if (e) b.push(e);
    }
    if ('tytul' in c && !(typeof c.tytul === 'string' && Object.hasOwn(c.cechy, c.tytul))) b.push('tytul: nazwa jednej z cech, tej, która jest nazwą rzeczy');
    if ('klucz' in c) {
      if (!Array.isArray(c.klucz) || !c.klucz.length || c.klucz.length > 4 || new Set(c.klucz).size !== c.klucz.length) b.push('klucz: lista od jednej do czterech różnych nazw cech, z których liczy się tożsamość rzeczy');
      else for (const n of c.klucz) {
        const def = typeof n === 'string' && Object.hasOwn(c.cechy, n) ? c.cechy[n] : null;
        if (!def) { b.push(`klucz: nie ma cechy ${JSON.stringify(n)}`); continue; }
        if (!TYPY_KLUCZA.includes(typCechy(def))) b.push(`klucz: cecha ${n} ma typ ${typCechy(def)}, a w kluczu mogą być tylko: ${TYPY_KLUCZA.join(', ')}`);
        if (!(typeof def === 'object' && def.wymagana === true)) b.push(`klucz: cecha ${n} musi być wymagana`);
      }
    }
  }
  if ('uklad' in c && typeof c.uklad !== 'boolean') b.push('uklad: true albo false (true: rzeczy tego rodzaju to układanie, nie treść)');
  if ('lezy_z' in c) {
    const def = typeof c.lezy_z === 'string' && c.cechy && typeof c.cechy === 'object' && Object.hasOwn(c.cechy, c.lezy_z) ? c.cechy[c.lezy_z] : null;
    if (!def || typCechy(def) !== 'rzecz' || !(typeof def === 'object' && def.wymagana === true)) b.push('lezy_z: nazwa wymaganej cechy typu rzecz; rzecz tego rodzaju leży zawsze w tym samym obszarze co rzecz, którą ta cecha wskazuje');
  }
  return b;
}

// Czy nowa postać kształtu nie psuje rzeczy, które już pod nim leżą (prawo 2: pokolenie znaczy zawsze to samo).
// Wolno: dołożyć cechę niewymaganą, zmienić opisy, poszerzyć wybór, zdjąć wymagalność. Reszta to następne pokolenie.
export function niezgodnosciKsztaltu(stary, nowy) {
  const b = [];
  const sc = stary.cechy || {}, nc = nowy.cechy || {};
  const def = (d) => (typeof d === 'string' ? { typ: d } : d || {});
  for (const [n, d0] of Object.entries(sc)) {
    if (!Object.hasOwn(nc, n)) { b.push(`cecha ${n} zniknęła`); continue; }
    const a = def(d0), z = def(nc[n]);
    if (a.typ !== z.typ) { b.push(`cecha ${n} zmieniła typ z ${a.typ} na ${z.typ}`); continue; }
    if ((a.typ === 'rzecz' || a.typ === 'zapis') && z.rodzaj && z.rodzaj !== a.rodzaj) b.push(`cecha ${n} wymaga teraz rodzaju ${z.rodzaj}`);
    if (a.typ === 'lista' && JSON.stringify(a.z) !== JSON.stringify(z.z)) b.push(`cecha ${n} zmieniła typ elementów listy`);
    if (a.typ === 'wybor' && !(a.wartosci || []).every((x) => (z.wartosci || []).includes(x))) b.push(`cecha ${n} straciła którąś z dotychczasowych wartości`);
    if (z.wymagana === true && a.wymagana !== true) b.push(`cecha ${n} stała się wymagana`);
  }
  for (const [n, d0] of Object.entries(nc)) if (!Object.hasOwn(sc, n) && def(d0).wymagana === true) b.push(`nowa cecha ${n} jest wymagana`);
  if ((stary.uklad === true) !== (nowy.uklad === true)) b.push('zmieniło się, czy rodzaj jest układem');
  if ((stary.lezy_z || null) !== (nowy.lezy_z || null)) b.push('zmieniło się, od której rzeczy rodzaj bierze obszar');
  if (JSON.stringify(stary.klucz || null) !== JSON.stringify(nowy.klucz || null)) b.push('zmienił się klucz, czyli tożsamość rzeczy');
  return b;
}

export function sprawdzCechy(ksztalt, cechy, maRzecz, maZapis) {
  const bledy = [];
  const defs = ksztalt.cechy || {};
  for (const [n, d0] of Object.entries(defs)) {
    const def = typeof d0 === 'string' ? { typ: d0 } : d0;
    if (!Object.hasOwn(cechy, n) || cechy[n] === null) { if (def.wymagana) bledy.push(`${n}: cecha wymagana, a jej nie ma`); continue; }
    const e = sprawdzWartosc(def, cechy[n], n, maRzecz, maZapis);
    if (e) bledy.push(e);
  }
  const nieznane = Object.keys(cechy).filter((n) => !Object.hasOwn(defs, n));
  return { bledy, nieznane };
}

// Identyfikatory rzeczy wskazane w cechach, według kształtu (do tabeli odniesień).
function odniesieniaZCech(ksztalt, cechy) {
  const wynik = [];
  if (!ksztalt) return wynik;
  const zbierz = (def, w, nazwa) => {
    const typ = typCechy(def);
    if (typ === 'rzecz' && typeof w === 'string' && ID.test(w)) wynik.push([nazwa, w]);
    else if (typ === 'lista' && Array.isArray(w)) for (const x of w) zbierz(def.z, x, nazwa);
  };
  for (const [n, def] of Object.entries(ksztalt.cechy || {})) if (Object.hasOwn(cechy, n)) zbierz(def, cechy[n], n);
  return wynik;
}

// Jedna przegródka przekroju spisu: rodzaj, obszar (albo brak) i to, czy rzeczy są odłożone.
function doliczPrzekroj(mapa, rodzaj, obszar, odlozone, ile) {
  const klucz = rodzaj + '\n' + (obszar ?? '') + '\n' + (odlozone ? 1 : 0);
  const w = mapa.get(klucz) || { rodzaj, obszar: obszar ?? null, odlozone: odlozone ? 1 : 0, ile: 0 };
  w.ile += ile;
  if (w.ile > 0) mapa.set(klucz, w); else mapa.delete(klucz);
}

const SPIS_SCHEMAT = [
  `CREATE TABLE IF NOT EXISTS rzeczy (id TEXT PRIMARY KEY, rodzaj TEXT NOT NULL, obszar TEXT, zapis TEXT NOT NULL, akt INTEGER NOT NULL,
     numer INTEGER NOT NULL DEFAULT 1, odlozone INTEGER NOT NULL DEFAULT 0, szukane TEXT NOT NULL DEFAULT '',
     utworzyl TEXT NOT NULL, utworzono INTEGER NOT NULL, zmienil TEXT NOT NULL, zmieniono INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS rzeczy_rodzaj ON rzeczy (rodzaj, odlozone, zmieniono DESC, id)`,
  `CREATE INDEX IF NOT EXISTS rzeczy_obszar ON rzeczy (obszar)`,
  // Pytanie „co zmieniło się po akcie N” zadaje każda otwarta strona po każdej zmianie: bez indeksu czytałoby cały spis.
  `CREATE INDEX IF NOT EXISTS rzeczy_akt ON rzeczy (akt)`,
  // Pytanie „co zmieniło się po akcie N w jednym rodzaju” zadają skrzynka, migawki i rozmowa: sam indeks rzeczy_akt
  // przeglądał wszystkie akty innych rodzajów między dwoma słowami, a tutaj baza skacze wprost do (rodzaj, akt > N).
  `CREATE INDEX IF NOT EXISTS rzeczy_rodzaj_akt ON rzeczy (rodzaj, akt)`,
  `CREATE TABLE IF NOT EXISTS odniesienia (od TEXT NOT NULL, cecha TEXT NOT NULL, cel TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS odniesienia_cel ON odniesienia (cel)`,
  `CREATE INDEX IF NOT EXISTS odniesienia_od ON odniesienia (od)`,
  // Pytanie "które wartości pokręteł mają ten zasięg" zadaje każde liczenie ustawień: bez cechy w indeksie czytałoby
  // wszystko, co na rzecz wskazuje.
  `CREATE INDEX IF NOT EXISTS odniesienia_cel_cecha ON odniesienia (cel, cecha)`,
  // Przekrój spisu (ile rzeczy którego rodzaju leży w którym obszarze, osobno odłożone) utrwalony w małej tabeli.
  // Obiekt Miejsca zasypia po kilku sekundach bez ruchu i traci pamięć: bez tej tabeli pierwsze czytanie opisu po
  // każdym obudzeniu liczyło cały spis od nowa (zmierzone 17 XI: 1675 wierszy przy 647 rzeczach).
  `CREATE TABLE IF NOT EXISTS przekroj (rodzaj TEXT NOT NULL, obszar TEXT NOT NULL, odlozone INTEGER NOT NULL, ile INTEGER NOT NULL, PRIMARY KEY (rodzaj, obszar, odlozone)) WITHOUT ROWID`,
  // Skrzynka (1 XII 2026): kto ma dostać którą wiadomość. Klucz główny jest pytaniem: co do mnie od aktu N; więc
  // odpytywanie czyta tylko trafienia, a nie spis. Wiersze powstają tylko przy wiadomościach: inne zapisy nie płacą nic.
  `CREATE TABLE IF NOT EXISTS skrzynka (adresat TEXT NOT NULL, akt INTEGER NOT NULL, rzecz TEXT NOT NULL, PRIMARY KEY (adresat, akt, rzecz)) WITHOUT ROWID`,
  // Przeczytane (krok 1b): stan czytającego, nie świata, jak odczyty w jądrze. Nie wynika z dziennika, więc odbudowa
  // spisu go nie rusza; w wywozie Miejsca jeszcze go nie ma (po przeprowadzce wszystko byłoby nieprzeczytane).
  `CREATE TABLE IF NOT EXISTS przeczytane (adresat TEXT NOT NULL, rzecz TEXT NOT NULL, kiedy INTEGER NOT NULL, PRIMARY KEY (adresat, rzecz)) WITHOUT ROWID`,
];

// Porcjowana migawka prostego spisu (26 XII 2026): rozmowa, spis słów, skrzynka (najnowsze) i kanał „Wszyscy” zjadały ponad
// połowę dobowej puli odczytów domu (3,15 mln / 5 mln przed północą), bo 827 słów zajmuje ~1,47 MB i nie mieści się na dłuższą
// metę w jednym wierszu meta. Dzielimy je na porcje <= 240 KB w meta („pochodne:”, nie idą do wywozu) i dopisujemy świeże zmiany
// w małym ogonie nagłówka; po MIGAWKA_SPISU_OGON zmianach porcje składają się na nowo.
const MIGAWKA_SPISU_RODZAJE = new Set(['slowo/1']);
const MIGAWKA_SPISU_MAX = 2000;
const MIGAWKA_SPISU_OKNO = 1000;
const MIGAWKA_SPISU_PORCJA = 240000;
const MIGAWKA_SPISU_OGON = 40;
const MIGAWKA_SPISU_LIMIT = 4800000;
const porownajZmienione = (a, b) => (a.zmieniono < b.zmieniono ? 1 : a.zmieniono > b.zmieniono ? -1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const kopiaRzeczy = (x) => {
  const c = x.cechy ? { ...x.cechy } : {};
  if (Array.isArray(c.dotyczy)) c.dotyczy = [...c.dotyczy];
  return { ...x, cechy: c };
};

export class Srodowisko {
  constructor(rdzen, { podglad = false } = {}) {
    this.r = rdzen;
    this.podglad = podglad; // podgląd gałęzi ma jawne klucze, więc zostaje przy małej dobie bajtów (pliki.mjs)
    const sql = rdzen.sql;
    // Spis jest pochodną głów i dziennika. Gdy jego układ jest sprzed dzisiejszych kolumn, wyrzucamy go i liczymy od nowa.
    const kolumny = sql.exec(`PRAGMA table_info(rzeczy)`).toArray().map((k) => k.name);
    const stary = kolumny.length > 0 && !['numer', 'odlozone', 'szukane'].every((k) => kolumny.includes(k));
    if (stary) { sql.exec(`DROP TABLE rzeczy`); sql.exec(`DROP TABLE IF EXISTS odniesienia`); }
    else {
      const idx = sql.exec(`SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'rzeczy_rodzaj'`).toArray()[0];
      if (idx && !/zmieniono/i.test(String(idx.sql || ''))) sql.exec(`DROP INDEX IF EXISTS rzeczy_rodzaj`);
    }
    for (const s of SPIS_SCHEMAT) sql.exec(s);
    this._kolejka = Promise.resolve();
    this._role = { nr: -1, mapa: new Map() };
    if (stary) this.przebuduj();
    // Spis sprzed tabeli przekroju: liczymy ją raz z tego, co już leży.
    else if (!sql.exec(`SELECT 1 AS jest FROM przekroj LIMIT 1`).toArray().length && sql.exec(`SELECT 1 AS jest FROM rzeczy LIMIT 1`).toArray().length) this._zbudujPrzekroj();
    // Spis sprzed chwili, w której obszar rzeczy z regułą lezy_z zaczął wynikać z rzeczy wskazanej: wyrównujemy go raz.
    // '3' (17 XI 2026): obszar z natury liczony po całym łańcuchu, a wartość włączająca zestawy wskazuje je w odniesieniach.
    // '4' (24 XII 2026): praca wskazuje rzeczy, których id trzyma w scenie (worker/uzywa.mjs). Prace zostają, jakie są: raz dopisujemy sam spis.
    const spis = rdzen.meta('spis:lezy_z');
    if (spis !== '4') {
      const odNowa = (rodzaj) => { for (const rz of this.wszystkie({ rodzaj, odlozone: 'razem' })) this._odniesienia(rz.id, rz.rodzaj, rz.cechy, this.ksztaltDla(rz.rodzaj)); };
      if (spis !== '3') { odNowa('wartosc/1'); this.wyrownajZNatury(); }
      odNowa('siedlisko/1');
      rdzen.ustawMeta('spis:lezy_z', '4');
    }
  }

  _zbudujPrzekroj() {
    this.r.sql.exec(`DELETE FROM przekroj`);
    this.r.sql.exec(`INSERT INTO przekroj (rodzaj, obszar, odlozone, ile) SELECT rodzaj, COALESCE(obszar, ''), odlozone, COUNT(*) FROM rzeczy NOT INDEXED GROUP BY rodzaj, COALESCE(obszar, ''), odlozone`);
    this._prz = null;
  }

  q(z, ...p) { return this.r.q(z, ...p); }
  get wlasciciel() { return this.r.wlasciciel; }
  ostatniNr() { return this.r.ostatniNr(); }

  // Wynik policzony z danych, pamiętany do następnego aktu: ten sam numer ostatniego aktu znaczy te same rzeczy.
  // To, co stąd wraca, dostają wszyscy pytający aż do następnej zmiany, więc nie wolno tego zmieniać w miejscu.
  pamietaj(klucz, licz) {
    const nr = this.ostatniNr();
    if (!this._pam || this._pam.nr !== nr) this._pam = { nr, mapa: new Map() };
    if (!this._pam.mapa.has(klucz)) this._pam.mapa.set(klucz, licz());
    return this._pam.mapa.get(klucz);
  }

  // Wszystkie zmiany idą jedna po drugiej. Skróty liczą się asynchronicznie, więc bez kolejki dwa ruchy mogłyby
  // przeczytać ten sam stan; z kolejką ruch widzi zawsze skutek poprzedniego.
  _wKolejce(fn) {
    const p = this._kolejka.then(() => fn());
    this._kolejka = p.then(() => {}, () => {});
    return p;
  }

  // --- czytanie ------------------------------------------------------------------------------------------------
  _zWiersza(w) {
    let t = {};
    try { t = JSON.parse(w.tresc); } catch { /* treść nie jest JSON-em: zostaje pusta, a rzecz widoczna */ }
    if (!t || typeof t !== 'object') t = {};
    return { id: w.id, rodzaj: w.rodzaj, obszar: w.obszar ?? null, cechy: t.cechy && typeof t.cechy === 'object' && !Array.isArray(t.cechy) ? t.cechy : {},
      wersja: w.akt, numer: w.numer, ...(w.odlozone ? { odlozone: true, ...(typeof t.powod === 'string' ? { powod: t.powod } : {}) } : {}), zapis: w.zapis,
      utworzyl: w.utworzyl, utworzono: new Date(w.utworzono).toISOString(), zmienil: w.zmienil, zmieniono: new Date(w.zmieniono).toISOString() };
  }

  rzecz(id, { dla = undefined } = {}) {
    if (typeof id !== 'string' || !ID.test(id)) return null;
    const w = this.q(`SELECT r.*, z.tresc FROM rzeczy r JOIN zapisy z ON z.id = r.zapis WHERE r.id = ?`, id)[0];
    if (!w) return null;
    // Rzecz z obszaru, którego ten czytający nie widzi, jest dla niego tym samym, czym rzecz nieistniejąca:
    // "nie ma" i "nie dla ciebie" mają brzmieć tak samo, inaczej sam adres zdradza, że coś tam jest.
    if (dla !== undefined) {
      const zle = this._niewidoczneDla(dla);
      // ...i obszar, do którego nie ma wstępu, nie odpowiada też pod własnym adresem.
      if (zle && (zle.includes(w.obszar ?? null) || zle.includes(w.id))) return null;
    }
    return this._zWiersza(w);
  }

  // Kilka rzeczy naraz, JEDNYM pytaniem. Dziennik pytał o każdą osobno i przy czterdziestu wierszach było to
  // czterdzieści zapytań na jedno otwarcie strony - połowa wszystkich (zmierzone: tools/koszt.mjs, 17 XI 2026,
  // w dniu, w którym konto stanęło na dobowym limicie odczytów). Okulary zakładamy tak samo jak w `rzecz`.
  rzeczyWiele(ids, { dla = undefined } = {}) {
    const lista = [...new Set((ids || []).filter((x) => typeof x === 'string' && ID.test(x)))];
    const mapa = new Map();
    if (!lista.length) return mapa;
    const zle = dla === undefined ? null : this._niewidoczneDla(dla);
    // Lista idzie jednym parametrem (json_each): baza w Cloudflare przyjmuje najwyżej 100 parametrów na zapytanie (worker/sql-node.mjs).
    for (let i = 0; i < lista.length; i += 500) {
      const czesc = lista.slice(i, i + 500);
      for (const w of this.q(`SELECT r.*, z.tresc FROM rzeczy r JOIN zapisy z ON z.id = r.zapis WHERE r.id IN (SELECT value FROM json_each(?))`, JSON.stringify(czesc))) {
        if (zle && (zle.includes(w.obszar ?? null) || zle.includes(w.id))) continue;
        mapa.set(w.id, this._zWiersza(w));
      }
    }
    return mapa;
  }

  // Wybór rzeczy: rodzaj (z pokoleniem albo sama nazwa), obszar, wartości cech (`gdzie`), tekst (`szukaj`) i to,
  // czy pokazywać odłożone (domyślnie nie; 'tak': tylko odłożone; 'razem': jedne i drugie).
  // --- widoczność z danych (17 XI 2026, Opus Code, front B) ---------------------------------------------------
  // Ustawienie `widzi` obszaru było do dziś nazwą bez mechanizmu: czytanie było albo całe otwarte (podgląd), albo
  // całe zamknięte kluczem. Tutaj zaczyna znaczyć to, co mówi: `wszyscy` widzi też zwiedzający bez klucza,
  // `uczestnicy` tylko ktoś z kluczem, `wlasciciel` tylko właściciel. Dziedziczenie bierze `ustawienie()`, więc
  // obszar w obszarze ma to samo prawo co rodzic, dopóki nie powie inaczej.
  //
  // DLACZEGO PARAMETREM, A NIE DOMYŚLNIE: te same zapytania zadaje sobie samo środowisko (kształty, uczestnicy,
  // obszary, obserwator). Gdyby filtr działał zawsze, jądro przestałoby widzieć własne rzeczy. Dlatego filtruje
  // się tylko wtedy, gdy ktoś poda `dla`, a robi to warstwa drzwi — i pilnuje tego sprawdzian, który wylicza
  // wszystkie trasy czytające i nie przepuszcza nowej, która o tym zapomni.
  // Jedno miejsce, w którym warstwa drzwi zakłada okulary czytającego. Zwraca widok tego samego środowiska,
  // w którym `spis`, `wszystkie`, `ile`, `rzecz` i `wersja` same wiedzą, dla kogo liczą; wszystko inne idzie
  // bez zmian do oryginału, a środowisko w środku dalej widzi siebie całe.
  // Dlaczego widok, a nie parametr przy każdej trasie: tras czytających jest kilkanaście i będą dochodzić.
  // Parametr trzeba pamiętać za każdym razem; okulary zakłada się raz, na początku żądania.
  dla(kto) {
    const cel = this;
    const zFiltrem = {
      spis: (f = {}) => cel.spis({ ...f, dla: kto }),
      wszystkie: (f = {}) => cel.wszystkie({ ...f, dla: kto }),
      ile: (f = {}) => cel.ile({ ...f, dla: kto }),
      rzecz: (id, o = {}) => cel.rzecz(id, { ...o, dla: kto }),
      rzeczyWiele: (ids, o = {}) => cel.rzeczyWiele(ids, { ...o, dla: kto }),
      slowaPrzy: (id, o = {}) => cel.slowaPrzy(id, { ...o, dla: kto }),
      reakcjeDla: (ids, o = {}) => cel.reakcjeDla(ids, { ...o, dla: kto }),
      statystykiKanalow: (ids, o = {}) => cel.statystykiKanalow(ids, { ...o, dla: kto }),
      // Dawna wersja niesie obszar, w którym rzecz WTEDY leżała. Dzisiejsza widoczność nie wystarcza: rzecz
      // przeniesiona z obszaru zamkniętego do jawnego inaczej publikowałaby całą swoją przeszłość przy okazji
      // przeniesienia, a publikacja ma być świadomym gestem (znalezisko Fable, atak na tę granicę, 17 XI 2026).
      // Sam fakt, że akt był, zostaje widoczny: numery aktów i tak są słyszalne, tak samo jak w dzienniku.
      wersja: (id, akt) => {
        if (cel.rzecz(id, { dla: kto }) === null) return null;
        const w = cel.wersja(id, akt);
        if (!w) return null;
        const zle = cel._niewidoczneDla(kto);
        if (!zle || !zle.length) return w;
        // wersja, która nie wie, gdzie leżała (rzecz z natury, zapis sprzed 18 XI 2026), nie istnieje dla nikogo, przed kim
        // cokolwiek jest zamknięte: nie da się wykluczyć, że leżała właśnie tam
        return w.obszar_nieznany || zle.includes(w.obszar ?? null) ? null : w;
      },
      zmianyPo: (id, nr) => (cel.rzecz(id, { dla: kto }) === null ? [] : cel.zmianyPo(id, nr, { dla: kto })),
      // Propozycje i prośby wychodzą z `wszystkie`, ale WOŁANE NA CELU, więc okulary ich nie dotyczyły: prośba
      // z zamkniętego obszaru stała w "co czeka" z identyfikatorem i treścią (ta sama usterka co niżej w liczbach).
      czeka: () => ({
        propozycje: cel.wszystkie({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka' }, dla: kto }),
        prosby: cel.wszystkie({ rodzaj: 'prosba/1', gdzie: { stan: 'czeka' }, dla: kto }),
      }),
      liczby: () => cel._liczbyDla(kto),
      przekroj: () => cel._przekrojDla(kto),
      // Rodzaj jest rzeczą i leży w obszarze, więc kształt położony w obszarze zamkniętym nie ma wychodzić w liście
      // rodzajów (znalezisko Fable z drugiego ataku na tę granicę, 17 XI 2026; potwierdzone u źródła przez drugą
      // linię). Owinięte jest TYLKO wołanie na widoku: `ksztaltDla` i `tytul` są wiązane z celem, więc nazwa
      // rzeczy widocznego rodzaju nie znika czytającemu tylko dlatego, że opisu rodzaju nie wolno mu czytać.
      ksztalty: () => {
        const pelne = cel.ksztalty();
        const zle = cel._niewidoczneDla(kto);
        if (!zle) return pelne;
        const mapa = new Map();
        for (const [r, k] of pelne) if (!zle.includes(k.obszar ?? null) && !zle.includes(k.id)) mapa.set(r, k);
        return mapa;
      },
      // Prawo dziedziczy się w głąb, więc `ustawienie` MUSI chodzić po całej drodze w górę — także przez obszary,
      // których czytający nie widzi; inaczej widoczność nie policzyłaby samej siebie. Ale `skad` to identyfikator
      // rzeczy: obszar jawny w obszarze zamkniętym podawał tak identyfikator swojego ukrytego rodzica
      // (druga linia, 17 XI, z tego samego skanu co lista rodzajów). Wartość zostaje, źródło milczy.
      ustawienie: (obszar, klucz) => {
        const u = cel.ustawienie(obszar, klucz);
        if (!u || !u.skad) return u;
        const zle = cel._niewidoczneDla(kto);
        return zle && (zle.includes(u.skad) || cel.rzecz(u.skad, { dla: kto }) === null) ? { ...u, skad: null } : u;
      },
      // Surowy SQL przez widok czytelnika nie przechodzi. To nie wygoda, a bezpiecznik: dopóki tu stał, każde nowe
      // zapytanie napisane "szybko" obok widoku omijało granicę po cichu i nikt tego nie widział (dwie z pięciu
      // dziur z ataku Fable były dokładnie tym kształtem). Kto potrzebuje surowego zapytania, pisze je na
      // środowisku i sam mówi, dla kogo liczy.
      q: () => { throw new Error('widok czytelnika (srodowisko.dla) nie podaje surowego SQL: policz to przez spis/wszystkie/ile/rzecz albo dopisz tu jawne, filtrowane pytanie'); },
      // "co na to wskazuje" też jest treścią: odniesienie z obszaru, którego ten ktoś nie widzi, zdradzałoby,
      // że tam coś jest, i nawet czym się interesuje.
      // Jednym zapytaniem i z górną granicą: widoczność liczy się z obszaru wiersza, bez pytania o każdą rzecz osobno.
      wskazujaNa: (id) => cel.wskazujaNa(id, { dla: kto }),
      // I w drugą stronę: czego używa praca. Mapa zamknięta przed czytającym nie zdradza tędy ani nazwy, ani tego, że jest.
      uzywane: (ids, o = {}) => cel.uzywane(ids, { ...o, dla: kto }),
      // Widok w wybranej chwili też jest czytaniem: położenia i chwila przechodzą przez te same okulary.
      widokNa: (widok, akt) => cel.widokNa(widok, akt, { dla: kto }),
      // Pochodzenie kopii (warianty, 19 XI 2026): tylko przy kopii, którą czytający widzi, a o źródle jego oczami.
      pochodzenieDla: (id) => (cel.rzecz(id, { dla: kto }) === null ? null : cel.pochodzenieDla(id, kto)),
      // Skrzynka (1 XII 2026): wiadomości do tego, kto czyta, o nim samym i jego oczami (rzeczyWiele z dla).
      skrzynka: (o = {}) => cel.skrzynka(kto, o),
      // Pamiętane liczby są liczone DLA KOGOŚ, odkąd czytanie zależy od tego, kto czyta. Wspólny klucz podałby
      // zwiedzającemu liczbę policzoną dla uczestnika (albo odwrotnie) i to byłby wyciek przez licznik, nie przez listę.
      pamietaj: (klucz, licz) => cel.pamietaj(`${klucz}|dla:${kto ?? ''}`, licz),
      _wersjaZeStanemZapisu: (id, odcisk) => cel._wersjaZeStanemZapisu(id, odcisk, kto),
      czytelnik: kto,
    };
    return new Proxy(cel, {
      get(t, n, odb) {
        if (Object.hasOwn(zFiltrem, n)) return zFiltrem[n];
        const w = Reflect.get(t, n, t);
        return typeof w === 'function' ? w.bind(t) : w;
      },
    });
  }

  // Czyimi oczami czyta narzędzie w oknie: słabszymi z dwóch, swoimi (gosc-<id jego rzeczy>) i tego, kto okno otworzył.
  // Zapis z okna liczył już prawo dla obu; czytanie szło kluczem otwierającego, więc narzędzie w oknie właściciela
  // widziało to, co widzi tylko on (niezależny atak, 18 XI 2026). Zwraca imię, pod którym liczyć widoczność, albo null,
  // czyli zwiedzającego: gdy gościa nie ma, jest odłożony albo otwierający go nie widzi, i wtedy, gdy żadna z dwóch par
  // oczu nie widzi nie więcej niż druga (dziś się nie zdarza; gdy widoczność zacznie zależeć od osoby, okno ma wtedy
  // widzieć mniej, a nie więcej).
  czytelnikOkna(kto, gosc) {
    if (typeof gosc !== 'string' || !ID.test(gosc)) return null;
    const g = this.rzecz(gosc, { dla: kto ?? null });
    if (!g || nazwaRodzaju(g.rodzaj) !== 'gosc' || g.odlozone) return null;
    const imie = PRZEDROSTEK_GOSCIA + gosc;
    const a = new Set(this._niewidoczneDla(kto ?? null) || []), b = new Set(this._niewidoczneDla(imie) || []);
    const zawiera = (x, y) => [...y].every((e) => x.has(e));
    // Przy remisie (obie pary oczu widzą to samo) okno czyta jako narzędzie, nie jako otwierający: dziś to ta sama
    // widoczność, a gdy widoczność zacznie zależeć od osoby, okno ma widzieć mniej, a nie więcej (uwaga drugiej
    // linii, 19 XI 2026). Otwierający wygrywa tylko wtedy, gdy sam widzi mniej (zwiedzający).
    if (zawiera(b, a)) return imie;        // narzędzie nie widzi więcej niż otwierający, także przy remisie
    if (zawiera(a, b)) return kto ?? null; // otwierający widzi mniej niż narzędzie
    return null;
  }

  _niewidoczneDla(kto) {
    const rola = this.rola(kto);
    if (rola === 'wlasciciel') return null;
    const nr = this.ostatniNr();
    if (!this._widzi || this._widzi.nr !== nr) {
      const mapa = new Map(), nad = new Map();
      mapa.set(null, this.ustawienie(null, 'widzi').wartosc);
      for (const o of this.wszystkie({ rodzaj: 'obszar/1', odlozone: 'razem' })) { mapa.set(o.id, this.ustawienie(o.id, 'widzi').wartosc); nad.set(o.id, o.obszar ?? null); }
      this._widzi = { nr, mapa, nad };
    }
    // Narzędzie w oknie nie jest mieszkańcem: to, co zamknięte dla gości, widzi tylko wtedy, gdy samo leży za tym samym zamknięciem. Inaczej każde
    // narzędzie otwarte u właściciela czytało jego listę potrzeb i po jednym kliknięciu mogło przepisać ją do pracy, którą otwiera każdy z linkiem
    // (ręka Opusa czatu, 23 XII 2026). Zamknięcie to najwyższy obszar, od którego w dół widzą tylko uczestnicy: w domu zamkniętym w całości jest nim
    // cały dom, więc tam narzędzia widzą jak dotąd.
    const { mapa, nad } = this._widzi;
    let tu = null;
    if (rola === 'gosc') { tu = new Set([null]); for (let o = (this.rzecz(kto.slice(PRZEDROSTEK_GOSCIA.length)) || {}).obszar ?? null; o !== null && !tu.has(o); o = nad.get(o) ?? null) tu.add(o); }
    const zamkniecie = (o) => { for (let n = 0; o !== null && n < 64 && mapa.get(nad.get(o) ?? null) === 'uczestnicy'; n++) o = nad.get(o) ?? null; return o; };
    const wolno = (w, id) => (rola === 'zwiedzajacy' ? w === 'wszyscy' : w !== 'wlasciciel' && (!tu || w === 'wszyscy' || tu.has(zamkniecie(id))));
    const zle = [...mapa].filter(([id, w]) => !wolno(w, id)).map(([id]) => id);
    return zle.length ? zle : null;
  }

  // Wycinek (`rodzaje`): najwyżej 24 rodzaje, sama nazwa znaczy wszystkie pokolenia. Jedna lista dla zapytania i dla
  // liczenia z przekroju, żeby obie drogi nie rozjechały się po cichu.
  _wycinek(rodzaje) {
    return Array.isArray(rodzaje) ? [...new Set(rodzaje)].filter((x) => typeof x === 'string' && RODZAJ_LUB_NAZWA.test(x)).slice(0, 24) : [];
  }

  // Warunek SQL "to widzi czytający" dla tabeli rzeczy pod aliasem r: jedno miejsce dla spisu i dla skrzynki, żeby obie
  // drogi nie rozjechały się po cichu (skrzynka filtrowała to dopiero po LIMIT, atak Carbona S113-B2, 5 XII 2026).
  _warunekWidac(dla) {
    const war = [], par = [];
    // Czytający podany wprost: rzeczy z obszarów, których nie widzi, nie trafiają nawet do liczenia.
    const zle = this._niewidoczneDla(dla);
    if (zle) {
      const ids = zle.filter((x) => x !== null);
      const glowny = zle.includes(null);
      if (glowny) war.push('r.obszar IS NOT NULL');
      if (ids.length) {
        if (ids.length <= 12) {
          // Do 12 zamkniętych obszarów zwykłe NOT IN (?, …) zamiast json_each(?): w SQLite Durable Object wirtualna tabela
          // json_each dolicza wiersze do rowsRead za każdy sprawdzany wiersz wyniku (26 XII 2026: agent płacił ponad dwa razy
          // więcej niż właściciel za te same 827 słów). Powyżej 12 zostaje json_each, żeby przy dziesiątkach zamkniętych obszarów
          // nie uderzyć w limit 100 parametrów na zapytanie (niezależny atak, 17 XII 2026).
          const pyt = ids.map(() => '?').join(', ');
          war.push(glowny ? `r.obszar NOT IN (${pyt})` : `(r.obszar IS NULL OR r.obszar NOT IN (${pyt}))`);
          par.push(...ids);
          war.push(`r.id NOT IN (${pyt})`);
          par.push(...ids);
        } else {
          // jednym parametrem (json_each), nie po jednym na obszar: przy kilkudziesięciu zamkniętych obszarach spis gościa i /co-tu-jest
          // padały na prawdziwej bazie, która przyjmuje najwyżej 100 parametrów (niezależny atak, 17 XII 2026)
          const pyt = 'SELECT value FROM json_each(?)', lista = JSON.stringify(ids);
          war.push(glowny ? `r.obszar NOT IN (${pyt})` : `(r.obszar IS NULL OR r.obszar NOT IN (${pyt}))`);
          par.push(lista);
          // Sam obszar jest rzeczą i leży w obszarze NADRZĘDNYM, więc powyższy warunek go nie zasłania: zamknięty
          // skarbiec dalej stałby na liście z nazwą i ustawieniami. Obszar, do którego ktoś nie ma wstępu, nie jest
          // dla niego wymieniony - inaczej „nie widzisz” znaczy tylko „nie widzisz zawartości”, a nazwa bywa treścią.
          // (Znalezione atakiem na własną granicę pod żywym adresem, 17 XI.)
          war.push(`r.id NOT IN (${pyt})`);
          par.push(lista);
        }
      }
    }
    return { war, par };
  }

  _warunek({ rodzaj = null, rodzaje = null, obszar, gdzie = null, szukaj = null, odlozone = 'nie', po = null, autor = null, dla = undefined } = {}) {
    const war = [], par = [];
    if (dla !== undefined) { const w = this._warunekWidac(dla); war.push(...w.war); par.push(...w.par); }
    let trzebaTresci = false;
    // `po`: tylko rzeczy zmienione po akcie o tym numerze (z `odlozone: 'razem'` także te, które po nim odłożono).
    // To pytanie zadaje każda otwarta strona po każdej zmianie, więc idzie zawsze po indeksie aktu (`zrodlo` niżej):
    // od wycinka planista wolał indeks rodzaju i czytał cały wycinek, żeby oddać zero zmian (pod adresem pnia 20 XI
    // 2026: 1361 wierszy na jedno doganianie przy 664 rzeczach wycinka).
    const poAkcie = Number.isSafeInteger(po) && po >= 0;
    if (poAkcie) { war.push('r.akt > ?'); par.push(po); }
    if (rodzaj) {
      // Sama nazwa (bez pokolenia) znaczy wszystkie pokolenia. Porównanie zakresem (od "nazwa/" do "nazwa0", bo zero
      // stoi zaraz za ukośnikiem), nie wzorcem LIKE, w którym podkreślnik byłby dżokerem, i nie funkcją na kolumnie,
      // która czytałaby cały spis zamiast indeksu po rodzaju. Zły zapis rodzaju nie pasuje do niczego.
      if (typeof rodzaj !== 'string' || !RODZAJ_LUB_NAZWA.test(rodzaj)) war.push('0');
      else if (rodzaj.includes('/')) { war.push('r.rodzaj = ?'); par.push(rodzaj); }
      else { war.push('(r.rodzaj >= ? AND r.rodzaj < ?)'); par.push(rodzaj + '/', rodzaj + '0'); }
    }
    // Wycinek: kilka rodzajów naraz (najwyżej 24). Twarz czyta tylko to, czym rysuje, zamiast całego Miejsca.
    if (rodzaje !== null && rodzaje !== undefined) {
      const lista = this._wycinek(rodzaje);
      if (!lista.length) war.push('0');
      else {
        war.push('(' + lista.map((x) => (x.includes('/') ? 'r.rodzaj = ?' : '(r.rodzaj >= ? AND r.rodzaj < ?)')).join(' OR ') + ')');
        for (const x of lista) { if (x.includes('/')) par.push(x); else par.push(x + '/', x + '0'); }
      }
    }
    if (obszar !== undefined) { if (obszar === null || obszar === '') war.push('r.obszar IS NULL'); else { war.push('r.obszar = ?'); par.push(String(obszar)); } }
    if (odlozone === 'tak') war.push('r.odlozone = 1'); else if (odlozone !== 'razem') war.push('r.odlozone = 0');
    if (gdzie && typeof gdzie === 'object') {
      for (const [n, w] of Object.entries(gdzie)) {
        if (!CECHA.test(n)) continue;
        trzebaTresci = true;
        if (w === null) { war.push(`json_extract(z.tresc, ?) IS NULL`); par.push('$.cechy.' + n); }
        else if (typeof w === 'boolean') { war.push(`json_extract(z.tresc, ?) = ?`); par.push('$.cechy.' + n, w ? 1 : 0); }
        else if (typeof w === 'number' || typeof w === 'string') { war.push(`json_extract(z.tresc, ?) = ?`); par.push('$.cechy.' + n, w); }
      }
    }
    // Autor to kolumna spisu (kto rzecz założył), więc filtruje go baza. Do 25 XII 2026 pytanie `autor=` czytało WSZYSTKIE rzeczy
    // razem z treścią i odsiewało w pamięci (wybierzRzeczy w opis.mjs): pod żywym adresem 28 202 wiersze za `autor=…&ile=1&pola=id`.
    if (typeof autor === 'string' && autor) { war.push('r.utworzyl = ?'); par.push(autor); }
    if (typeof szukaj === 'string' && szukaj.trim()) { war.push('instr(r.szukane, ?) > 0'); par.push(szukaj.trim().toLocaleLowerCase('pl')); } // instr, nie LIKE: wzorzec ponad 50 bajtów jest pod adresem błędem, a tu wkleja się całe zdania
    // INDEXED BY zamiast nadziei na planistę: gdyby indeksu aktu zabrakło, zapytanie padnie głośno (i sprawdziany
    // z nim), zamiast po cichu wrócić do czytania całego wycinka przy każdej zmianie w każdej otwartej stronie.
    // Dla pojedynczego pełnego rodzaju (np. slowo/1 po akcie N) indeks rzeczy_rodzaj_akt omija akty wszystkich innych rodzajów.
    const jedenRodzaj = typeof rodzaj === 'string' && rodzaj.includes('/') && RODZAJ_LUB_NAZWA.test(rodzaj);
    const zrodlo = poAkcie
      ? (jedenRodzaj && (rodzaje === null || rodzaje === undefined) ? 'rzeczy r INDEXED BY rzeczy_rodzaj_akt' : 'rzeczy r INDEXED BY rzeczy_akt')
      : 'rzeczy r';
    // Goły spis: pytanie bez rodzaju, wycinka, obszaru, cech i szukania, czyli „pokaż, co tu jest, od najświeższego”.
    // Żaden indeks nie stoi po czasie zmiany, więc takie pytanie przeglądało i sortowało CAŁĄ tabelę, żeby oddać choćby
    // jedną rzecz (pod żywym adresem 25 XII 2026: 12 344 wiersze przy ile=1 i tyle samo przy ile=1000, a bez pola= ok. 25,8 tys.;
    // tego dnia 36 takich pytań zjadło 41% wszystkiego, co dom przeczytał). Numer aktu rośnie razem z czasem zmiany
    // (oba zapisuje ten sam ruch), więc ta sama kolejność leży już w indeksie aktu i spis może przestać czytać po `limit` rzeczach.
    const goly = !poAkcie && !rodzaj && (rodzaje === null || rodzaje === undefined) && obszar === undefined && !trzebaTresci && !(typeof szukaj === 'string' && szukaj.trim());
    return { gdzie: war.length ? 'WHERE ' + war.join(' AND ') : '', par, trzebaTresci, zrodlo, goly };
  }

  // Zbiór ukrytych obszarów jako stabilny klucz pamięci pochodnej (wspólny dla wszystkich czytających, którzy widzą to samo).
  _kluczOczu(dla) {
    const zle = dla === undefined ? null : this._niewidoczneDla(dla);
    const oczy = zle ? zle.map((x) => x ?? '-').sort().join() : '';
    let h1 = 2166136261, h2 = 33554467;
    for (let k = 0; k < oczy.length; k++) {
      const c = oczy.charCodeAt(k);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ c, 2654435761);
    }
    return { zle, oczy, skrot: (h1 >>> 0).toString(16) + '-' + (h2 >>> 0).toString(16) };
  }

  // Czy po akcie `po` ruszyła się choć jedna rzecz któregoś ze wskazanych pełnych rodzajów (pokryte przez indeks rzeczy_rodzaj_akt).
  _ruszyloSieRodzaje(po, rodzaje) {
    const od = po | 0;
    for (const r of rodzaje) {
      if (this.q(`SELECT 1 AS jest FROM rzeczy INDEXED BY rzeczy_rodzaj_akt WHERE rodzaj = ? AND akt > ? LIMIT 1`, r, od).length) return true;
    }
    return false;
  }

  // Migawka stoi pod skrótem tego, czego czytający nie widzi, więc każda zmiana widoczności obszaru zostawia starą, do 5 MB,
  // której nikt już nie zapyta. Przy pełnym liczeniu (raz na dobę) wychodzą te, których nie ruszono od dwóch dni.
  _sprzatnijMigawki(teraz) {
    try {
      for (const p of ['pochodne:spis:', 'pochodne:rozmowa-widok:']) {
        for (const w of this.q(`SELECT klucz, json_extract(wartosc, '$.od') AS od, json_extract(wartosc, '$.porcje') AS porcje FROM meta WHERE klucz >= ? AND klucz < ? AND klucz NOT GLOB '*:p[0-9]*'`, p, p + '\uffff')) {
          if (teraz - w.od < 172800000) continue;
          for (let i = 0; i < (w.porcje || 0); i++) this.r.usunMeta(w.klucz + ':p' + i);
          this.r.usunMeta(w.klucz);
        }
      }
    } catch { /* sprzątanie pochodnych nie może zepsuć czytania */ }
  }

  // Porcjowana, przyrostowa migawka żywych rzeczy jednego rodzaju, oczami czytającego.
  // Zwraca { oczy, lista, pelna } albo null, gdyby lista nie zmieściła się w bezpieczniku rozmiaru.
  _spisSlowaMigawka(rodzaj, dla) {
    const nr = this.ostatniNr(), pok = this.pokolenie(), teraz = this.r.teraz();
    const { zle, oczy, skrot } = this._kluczOczu(dla);
    const klucz = 'pochodne:spis:' + rodzaj + ':' + skrot;
    if (this._migSpis && this._migSpis.nr === nr && this._migSpis.pok === pok) {
      const traf = this._migSpis.mapa.get(klucz);
      if (traf && traf.oczy === oczy) return traf;
    }
    const widzi = (x) => !x.odlozone && (!zle || !(zle.includes(x.obszar ?? null) || zle.includes(x.id)));
    const zapamietaj = (wynik) => {
      if (!this._migSpis || this._migSpis.nr !== nr || this._migSpis.pok !== pok) this._migSpis = { nr, pok, mapa: new Map() };
      this._migSpis.mapa.set(klucz, wynik);
      return wynik;
    };
    const podziel = (lista) => {
      const porcje = [];
      let biez = [], dl = 2, razem = 0;
      for (const x of lista) {
        const s = JSON.stringify(x);
        if (s.length > MIGAWKA_SPISU_LIMIT) return null;
        if (biez.length && dl + s.length + 1 > MIGAWKA_SPISU_PORCJA) {
          const p = '[' + biez.join(',') + ']';
          porcje.push(p);
          razem += p.length;
          biez = [s];
          dl = 2 + s.length;
        } else {
          biez.push(s);
          dl += s.length + (biez.length > 1 ? 1 : 0);
        }
      }
      if (biez.length) {
        const p = '[' + biez.join(',') + ']';
        porcje.push(p);
        razem += p.length;
      }
      return razem <= MIGAWKA_SPISU_LIMIT ? porcje : null;
    };
    const zapiszPorcje = (lista, pelna, od, starePorcje = 0) => {
      let cel = lista, czyPelna = pelna;
      let porcje = podziel(cel);
      if (!porcje && czyPelna && cel.length > MIGAWKA_SPISU_OKNO) {
        cel = cel.slice(0, MIGAWKA_SPISU_OKNO);
        czyPelna = false;
        porcje = podziel(cel);
      }
      try {
        if (!porcje) {
          this.r.usunMeta(klucz);
          for (let i = 0; i < starePorcje; i++) this.r.usunMeta(klucz + ':p' + i);
        } else {
          for (let i = 0; i < porcje.length; i++) this.r.ustawMeta(klucz + ':p' + i, porcje[i]);
          for (let i = porcje.length; i < starePorcje; i++) this.r.usunMeta(klucz + ':p' + i);
          this.r.ustawMeta(klucz, JSON.stringify({ v: 1, oczy, pok, akt: nr, od, pelna: czyPelna, porcje: porcje.length, ogon: [], usuniete: [] }));
        }
      } catch { /* zapis pochodnej nie może zepsuć czytania */ }
      return zapamietaj({ oczy, lista: cel, pelna: czyPelna });
    };
    const czytajPorcje = (ile) => {
      const baza = [];
      for (let i = 0; i < ile; i++) {
        const raw = this.r.meta(klucz + ':p' + i);
        if (typeof raw !== 'string') return null;
        let cz;
        try { cz = JSON.parse(raw); } catch { return null; }
        if (!Array.isArray(cz)) return null;
        for (const x of cz) baza.push(x);
      }
      return baza;
    };
    const zloz = (baza, ogon, usuniete) => {
      const mapa = new Map(baza.map((x) => [x.id, x]));
      for (const id of usuniete) mapa.delete(id);
      for (const x of ogon) mapa.set(x.id, x);
      return [...mapa.values()].sort(porownajZmienione);
    };

    let m = null;
    try { m = JSON.parse(this.r.meta(klucz) || 'null'); } catch { m = null; }
    const wazny = m && m.v === 1 && m.oczy === oczy && m.pok === pok
      && Number.isSafeInteger(m.akt) && m.akt <= nr
      && Number.isInteger(m.porcje) && m.porcje >= 0
      && Array.isArray(m.ogon) && Array.isArray(m.usuniete)
      && (teraz - m.od < 86400000);

    if (wazny) {
      if (m.akt === nr) {
        const baza = czytajPorcje(m.porcje);
        if (baza !== null) {
          const lista = m.ogon.length || m.usuniete.length ? zloz(baza, m.ogon, m.usuniete) : baza;
          return zapamietaj({ oczy, lista, pelna: !!m.pelna });
        }
      } else {
        const ruszone = this.q(
          `SELECT r.*, z.tresc FROM rzeczy r INDEXED BY rzeczy_rodzaj_akt JOIN zapisy z ON z.id = r.zapis WHERE r.rodzaj = ? AND r.akt > ?`,
          rodzaj, m.akt,
        ).map((x) => this._zWiersza(x));
        if (!ruszone.length) {
          const baza = czytajPorcje(m.porcje);
          if (baza !== null) {
            const lista = m.ogon.length || m.usuniete.length ? zloz(baza, m.ogon, m.usuniete) : baza;
            return zapamietaj({ oczy, lista, pelna: !!m.pelna });
          }
        } else {
          const baza = czytajPorcje(m.porcje);
          if (baza !== null) {
            const ogMapa = new Map(m.ogon.map((x) => [x.id, x]));
            const usZbior = new Set(m.usuniete);
            let przebuduj = false;
            let obecne = null;
            if (!m.pelna) {
              obecne = new Set(baza.map((x) => x.id));
              for (const id of usZbior) obecne.delete(id);
              for (const id of ogMapa.keys()) obecne.add(id);
            }
            for (const x of ruszone) {
              if (widzi(x)) {
                usZbior.delete(x.id);
                ogMapa.set(x.id, x);
              } else {
                if (!m.pelna && obecne.has(x.id)) { przebuduj = true; break; }
                ogMapa.delete(x.id);
                usZbior.add(x.id);
              }
            }
            if (!przebuduj) {
              const ogon = [...ogMapa.values()], usuniete = [...usZbior];
              const lista = zloz(baza, ogon, usuniete);
              if (!m.pelna || lista.length > MIGAWKA_SPISU_MAX) {
                return zapiszPorcje(lista.slice(0, MIGAWKA_SPISU_OKNO), false, m.od, m.porcje);
              }
              const nagTekst = JSON.stringify({ v: 1, oczy, pok, akt: nr, od: m.od, pelna: true, porcje: m.porcje, ogon, usuniete });
              if (ogon.length + usuniete.length < MIGAWKA_SPISU_OGON && nagTekst.length <= MIGAWKA_SPISU_PORCJA) {
                try { this.r.ustawMeta(klucz, nagTekst); } catch { /* jak wyżej */ }
                return zapamietaj({ oczy, lista, pelna: true });
              }
              return zapiszPorcje(lista, true, m.od, m.porcje);
            }
          }
        }
      }
    }

    const { gdzie, par } = this._warunek({ rodzaj, odlozone: 'nie', dla });
    const pobrane = this.q(
      `SELECT r.*, z.tresc FROM rzeczy r JOIN zapisy z ON z.id = r.zapis ${gdzie} ORDER BY r.zmieniono DESC, r.id LIMIT ?`,
      ...par, MIGAWKA_SPISU_MAX + 1,
    ).map((x) => this._zWiersza(x));
    const pelna = pobrane.length <= MIGAWKA_SPISU_MAX;
    const lista = pelna ? pobrane : pobrane.slice(0, MIGAWKA_SPISU_OKNO);
    const starePorcje = (m && Number.isInteger(m.porcje) && m.porcje > 0) ? m.porcje : 0;
    this._sprzatnijMigawki(teraz);
    return zapiszPorcje(lista, pelna, teraz, starePorcje);
  }

  // Lista rzeczy od ostatnio zmienionej. `pomin` i `limit` dają kawałek; ile jest wszystkich, mówi `ile()`.
  spis({ limit = 1000, pomin = 0, ...filtr } = {}) {
    const calkowita = (x, domyslna) => { const l = Math.trunc(Number(x)); return Number.isFinite(l) ? l : domyslna; };
    const n = Math.max(1, Math.min(2000, calkowita(limit, 1000) || 1000));
    const od = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, calkowita(pomin, 0)));
    const { rodzaj = null, rodzaje = null, obszar, gdzie: cechy = null, szukaj = null, odlozone = 'nie', po = null, autor = null, dla = undefined } = filtr;
    const prostaMigawka = MIGAWKA_SPISU_RODZAJE.has(rodzaj)
      && (rodzaje === null || rodzaje === undefined)
      && obszar === undefined
      && !cechy
      && !(typeof szukaj === 'string' && szukaj.trim())
      && odlozone === 'nie'
      && !(Number.isSafeInteger(po) && po >= 0)
      && !(typeof autor === 'string' && autor);
    if (prostaMigawka) {
      const mig = this._spisSlowaMigawka(rodzaj, dla);
      if (mig && (mig.pelna || od + n <= mig.lista.length)) return mig.lista.slice(od, od + n).map(kopiaRzeczy);
    }
    const { gdzie, par, zrodlo, goly } = this._warunek(filtr);
    // INDEXED BY, nie nadzieja na planistę: jak przy doganianiu, brak indeksu ma paść głośno, a nie po cichu wrócić do przeglądu.
    const w = goly
      ? this.q(`SELECT r.*, z.tresc FROM rzeczy r INDEXED BY rzeczy_akt JOIN zapisy z ON z.id = r.zapis ${gdzie} ORDER BY r.akt DESC, r.id LIMIT ? OFFSET ?`, ...par, n, od)
      : this.q(`SELECT r.*, z.tresc FROM ${zrodlo} JOIN zapisy z ON z.id = r.zapis ${gdzie} ORDER BY r.zmieniono DESC, r.id LIMIT ? OFFSET ?`, ...par, n, od);
    return w.map((x) => this._zWiersza(x));
  }

  // To samo co spis, ale do końca: czyta kawałkami, więc nie urywa się po cichu na limicie.
  /* To samo co wszystkie({ rodzaj, odlozone: 'razem' }), za cenę tego, co się ruszyło (25 XII 2026). Obserwator przy każdym obejściu czytał wszystkie gałęzie, repozytoria i wpisy wiedzy, od 2,8 do 5,1 tys. wierszy,
     choć po jednym wypchnięciu zmieniała się jedna gałąź; to była ponad połowa wszystkiego, co dom czytał w nocy. Migawka to jeden wiersz w meta (przedrostek „pochodne:”, więc nie idzie do wywozu): rzeczy tego rodzaju
     i numer aktu, na którym stoją. Dobiera się tylko rzeczy zmienione po tym akcie (indeks rzeczy_rodzaj_akt). Raz na dobę liczy się od nowa. Dla ruchu środowiska, nie dla czytających: nie pyta o prawa. */
  wszystkieZMigawki(rodzaj) {
    const nr = this.ostatniNr(), pok = this.pokolenie(), teraz = this.r.teraz(), klucz = 'pochodne:migawka:' + rodzaj, ukl = (l) => l.sort(porownajZmienione);
    const zapisz = (rzeczy, od) => { const t = JSON.stringify({ v: 1, akt: nr, pok, od, rzeczy }); try { this.r.ustawMeta(klucz, t.length < 1500000 ? t : ''); } catch { /* następne obejście przeczyta całość */ } return rzeczy; };
    let m = null; try { m = JSON.parse(this.r.meta(klucz) || 'null'); } catch { /* od nowa */ }
    if (!m || m.v !== 1 || m.pok !== pok || !Array.isArray(m.rzeczy) || !Number.isSafeInteger(m.akt) || m.akt > nr || !(teraz - m.od < 86400000)) return zapisz(this.wszystkie({ rodzaj, odlozone: 'razem' }), teraz);
    if (m.akt === nr) return m.rzeczy;
    const ruszone = this.q(`SELECT r.*, z.tresc FROM rzeczy r INDEXED BY rzeczy_rodzaj_akt JOIN zapisy z ON z.id = r.zapis WHERE r.rodzaj = ? AND r.akt > ?`, rodzaj, m.akt).map((x) => this._zWiersza(x));
    if (!ruszone.length) return m.rzeczy;
    const mapa = new Map(m.rzeczy.map((x) => [x.id, x])); for (const x of ruszone) mapa.set(x.id, x); return zapisz(ukl([...mapa.values()]), m.od);
  }

  wszystkie(filtr = {}) {
    const wynik = [];
    for (let pomin = 0; ; pomin += 1000) {
      const kawalek = this.spis({ ...filtr, limit: 1000, pomin });
      wynik.push(...kawalek);
      if (kawalek.length < 1000) return wynik;
    }
  }

  ile(filtr = {}) {
    // Proste pytania (rodzaj z pokoleniem, obszar, odłożone albo nie) mają odpowiedź w pamiętanym przekroju spisu:
    // opis pyta o takie liczby kilkanaście razy, a każde osobne liczenie przeglądało cały spis.
    const { rodzaj = null, rodzaje = null, obszar, gdzie: cechy = null, szukaj = null, odlozone = 'nie', po = null, autor = null, dla = undefined } = filtr;
    // Pytanie "ile widzi TEN czytający" też ma odpowiedź w przekroju: `_przekrojDla` odejmuje z niego obszary,
    // których ten ktoś nie widzi, i same zamknięte obszary po stronie ich rodzica. Do 17 XI 2026 wieczorem szło
    // ono zwykłą drogą i KAŻDE otwarcie strony skanowało przez to CAŁĄ tabelę rzeczy (zmierzone: tools/koszt.mjs).
    // Mój własny dług z tego samego dnia: widoczność wyłączyła szybką ścieżkę, zamiast nauczyć ją widzieć.
    const prostyRodzaj = rodzaj === null || (typeof rodzaj === 'string' && rodzaj.includes('/') && RODZAJ_LUB_NAZWA.test(rodzaj));
    // Wycinek też: Start pyta o `razem` swojego wycinka przy każdym otwarciu i do 20 XI 2026 liczył go przeglądem
    // wszystkich jego rzeczy, czyli drugi raz tym samym kosztem co sam spis (pod adresem pnia: 2688 wierszy na wejście).
    const wycinek = rodzaje === null ? null : this._wycinek(rodzaje);
    if (!cechy && !szukaj && !autor && po === null && prostyRodzaj && ['nie', 'tak', 'razem'].includes(odlozone)) {
      let n = 0;
      for (const w of (dla === undefined ? this.przekroj() : this._przekrojDla(dla))) {
        if (rodzaj !== null && w.rodzaj !== rodzaj) continue;
        if (wycinek && !wycinek.some((x) => (x.includes('/') ? w.rodzaj === x : w.rodzaj.startsWith(x + '/')))) continue;
        if (obszar !== undefined && (obszar === null || obszar === '' ? w.obszar !== null : w.obszar !== String(obszar))) continue;
        if (odlozone === 'nie' ? w.odlozone : (odlozone === 'tak' ? !w.odlozone : false)) continue;
        n += w.ile;
      }
      return n;
    }
    const { gdzie, par, trzebaTresci, zrodlo } = this._warunek(filtr);
    return this.q(`SELECT COUNT(*) AS n FROM ${zrodlo} ${trzebaTresci ? 'JOIN zapisy z ON z.id = r.zapis' : ''} ${gdzie}`, ...par)[0].n;
  }

  // Przekrój spisu: ile rzeczy którego rodzaju leży w którym obszarze i ile z nich jest odłożonych. Z niego biorą się
  // liczby rodzajów, liczby w obszarach i liczba odłożonych. Stoi w małej tabeli, którą poprawia każdy zapis rzeczy
  // (_projekcja), więc czytanie go to kilkadziesiąt wierszy, a nie przegląd całego spisu: zmierzone 17 XI, że liczenie
  // go od nowa kosztowało przy 560 rzeczach ponad tysiąc wierszy bazy na pierwsze czytanie opisu po każdej zmianie.
  _przekrojMapa() {
    if (!this._prz) {
      this._prz = new Map();
      for (const w of this.q(`SELECT rodzaj, obszar, odlozone, ile FROM przekroj WHERE ile > 0`)) doliczPrzekroj(this._prz, w.rodzaj, w.obszar === '' ? null : w.obszar, w.odlozone, w.ile);
    }
    return this._prz;
  }
  przekroj() { return [...this._przekrojMapa().values()]; }

  // Przekrój i liczby dla jednego czytelnika. Liczby biorą się z tabeli przekroju, a nie z listy rzeczy, więc
  // filtr w zapytaniu ich nie dotyka - trzeba odjąć wiersze z obszarów, których ten ktoś nie widzi. Sam obszar
  // zamknięty leży w obszarze NADRZĘDNYM, więc przekrój policzył go po stronie rodzica: odejmujemy go osobno,
  // ale tylko wtedy, gdy rodzic jest widoczny (inaczej odjęlibyśmy go dwa razy).
  _przekrojDla(kto) {
    const zle = this._niewidoczneDla(kto);
    if (!zle) return this.przekroj();
    const ukryte = new Set(zle);
    const wiersze = this.przekroj().filter((w) => !ukryte.has(w.obszar ?? null)).map((w) => ({ ...w }));
    for (const id of ukryte) {
      if (id === null) continue;
      const o = this.rzecz(id, { odlozone: 'razem' });
      if (!o || ukryte.has(o.obszar ?? null)) continue;
      const w = wiersze.find((x) => x.rodzaj === o.rodzaj && (x.obszar ?? null) === (o.obszar ?? null) && Boolean(x.odlozone) === Boolean(o.odlozone));
      if (w) w.ile = Math.max(0, w.ile - 1);
    }
    return wiersze.filter((w) => w.ile > 0);
  }

  _liczbyDla(kto) {
    if (!this._niewidoczneDla(kto)) return this.liczby();
    return this.pamietaj(`liczby|dla:${kto ?? ''}`, () => {
      const m = new Map();
      for (const w of this._przekrojDla(kto)) if (!w.odlozone) m.set(w.rodzaj, (m.get(w.rodzaj) || 0) + w.ile);
      return Object.freeze([...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([rodzaj, ile]) => ({ rodzaj, ile })));
    });
  }

  liczby() {
    return this.pamietaj('liczby', () => {
      const m = new Map();
      for (const w of this.przekroj()) if (!w.odlozone) m.set(w.rodzaj, (m.get(w.rodzaj) || 0) + w.ile);
      return Object.freeze([...m].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([rodzaj, ile]) => ({ rodzaj, ile })));
    });
  }

  // Akty przesunięć rzeczy od numeru `od`, najnowsze pierwsze. Stoi tu, a nie w surowym zapytaniu u czytającego,
  // bo widok czytelnika surowego SQL nie podaje: tytuł i rodzaj każdego wiersza i tak trzeba potem sprawdzić
  // oczami czytelnika (opis.mjs: zmiany), a akt bez widocznej rzeczy zostaje samą liczbą.
  aktyRzeczy(od, limit) {
    // od_wtedy: podpis z wersji położonej TYM aktem (słowo i praca z pliku mówią głosem tego, kto je podpisał), w tym samym zapytaniu
    return this.q(`SELECT a.nr, a.kto, a.kiedy, a.glowa, a.z_zapisu, a.cialo, (SELECT json_extract(z.tresc, '$.cechy.od') FROM zapisy z WHERE z.id = a.zapis) AS od_wtedy FROM akty a WHERE a.co = 'przesun' AND a.glowa LIKE 'rzecz:%' AND a.nr > ? ORDER BY a.nr DESC LIMIT ?`, od | 0, limit);
  }

  // Numery aktów, którymi `reka` (właściciel) ruszyła rzeczy położone przez `czyje`, od aktu `od`, najstarsze pierwsze. Treści nie oddaje:
  // podaje ją wersja(), a ta patrzy oczami pytającego. CROSS JOIN trzyma kolejność: najpierw świeży ogon dziennika, potem rzecz po kluczu.
  // Plus przy a.kto jest celowy: bez niego baza idzie po indeksie autora i za każdym pytaniem czyta wszystkie jego ruchy od początku domu.
  aktyRekiNa({ reka, czyje, rodzaje, od }) {
    return this.q(`SELECT a.nr AS akt, r.id AS rzecz FROM akty a CROSS JOIN rzeczy r ON r.id = substr(a.glowa, 7)
      WHERE a.nr > ? AND +a.kto = ? AND a.co = 'przesun' AND a.glowa LIKE 'rzecz:%' AND r.utworzyl = ? AND r.rodzaj IN (SELECT value FROM json_each(?)) ORDER BY a.nr`, od | 0, reka, czyje, JSON.stringify(rodzaje));
  }

  // Historia rzeczy: każda wersja ma kolejny numer (1, 2, 3…) i znacznik `akt`, czyli numer aktu, który ją ustawił.
  // Z opcjonalnym `limit` (np. 50 przy GET /api/srodowisko/rzecz) czyta od końca B-drzewa akty_glowa najwyżej `limit + 1`
  // najnowszych wpisów: z nadmiarowego wiersza wie od razu, czy historia jest ucięta (`lista.wiecej = true`), a numery
  // wersji wylicza z rzeczy.numer.
  historia(id, { limit = null, numer = null } = {}) {
    if (Number.isInteger(limit) && limit > 0) {
      const pobrane = this.q(`SELECT nr, kto, kiedy, cialo, zapis FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr DESC LIMIT ?`, 'rzecz:' + id, limit + 1);
      const wiecej = pobrane.length > limit;
      const w = (wiecej ? pobrane.slice(0, limit) : pobrane).reverse();
      const ile = Number.isInteger(numer) ? numer : (this.q(`SELECT numer FROM rzeczy WHERE id = ?`, id)[0]?.numer || w.length);
      const start = ile >= w.length ? ile - w.length : 0;
      const lista = w.map((a, i) => ({ numer: start + i + 1, akt: a.nr, kto: a.kto, kiedy: new Date(a.kiedy).toISOString(), zapis: a.zapis, ...(a.cialo ? { cialo: a.cialo } : {}) }));
      if (wiecej) Object.defineProperty(lista, 'wiecej', { value: true });
      return lista;
    }
    return this.q(`SELECT nr, kto, kiedy, cialo, zapis FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr`, 'rzecz:' + id)
      .map((a, i) => ({ numer: i + 1, akt: a.nr, kto: a.kto, kiedy: new Date(a.kiedy).toISOString(), zapis: a.zapis, ...(a.cialo ? { cialo: a.cialo } : {}) }));
  }

  // Kto, kiedy i po co zmieniał rzecz po akcie `nr`: życie projektu założonego w Jaskini (jaskinia-dane.mjs, 24 XII 2026). Czyta tylko nowe akty tej jednej
  // rzeczy. Sam fakt zmiany jest jawny jak w historii, a kod i powód tylko z wersji, która leżała tam, gdzie pytający ma wstęp. `zasieg` listy mówi, przy
  // jakich zamkniętych obszarach była liczona: kto ją sobie zapamiętał, po zmianie zasięgu pyta od nowa.
  zmianyPo(id, nr, { dla = undefined } = {}) {
    const zle = dla === undefined ? null : this._niewidoczneDla(dla), l = this.q(`SELECT a.nr, a.kto, a.kiedy, z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.nr > ? AND a.co = 'przesun' ORDER BY a.nr`, 'rzecz:' + id, nr | 0).map((a) => {
      let t = {}; try { t = JSON.parse(a.tresc) || {}; } catch { /* bez powodu */ }
      const jawna = !zle || !zle.length || !(obszarNieznany(t) || zle.includes(t.obszar ?? null)), c = t.cechy && typeof t.cechy === 'object' ? t.cechy : {}, z = jawna && typeof c.zmiana === 'string' && c.zmiana.startsWith(String(c.kod).slice(0, 10) + ' ') ? c.zmiana.slice(11) : '';
      return { akt: a.nr, kto: a.kto, kiedy: a.kiedy, kod: jawna && typeof c.kod === 'string' ? c.kod.slice(0, 16) : null, powod: z.replace(/^[^:]*\.(?:m?js|html): /, '') };
    });
    l.zasieg = JSON.stringify(zle || []); return l;
  }

  // Czy po akcie `nr` ruszyło się coś, co nie jest jednym z rodzajów `poza` (jaskinia-dane.mjs, 25 XII 2026). Czyta tylko rzeczy zmienione po tym akcie i oddaje samo tak albo nie.
  ruszyloSie(nr, poza = []) { return this.q(`SELECT 1 AS jest FROM rzeczy WHERE akt > ? AND rodzaj NOT IN (${poza.map(() => '?').join(', ') || "''"}) LIMIT 1`, nr | 0, ...poza).length > 0; }

  // Treść wcześniejszej wersji rzeczy (po znaczniku `akt` z historii).
  wersja(id, akt) {
    if (typeof id !== 'string' || !ID.test(id) || !Number.isInteger(akt)) return null;
    const h = this.historia(id);
    const w = h.find((x) => x.akt === akt);
    if (!w) return null;
    const z = this.q(`SELECT rodzaj, tresc FROM zapisy WHERE id = ?`, w.zapis)[0];
    if (!z) return null;
    let t = {};
    try { t = JSON.parse(z.tresc); } catch { /* zostaje puste */ }
    if (!t || typeof t !== 'object') t = {};
    return { rzecz: id, akt, numer: w.numer, kto: w.kto, kiedy: w.kiedy, rodzaj: z.rodzaj, obszar: t.obszar ?? null, ...(obszarNieznany(t) ? { obszar_nieznany: true } : {}), cechy: t.cechy && typeof t.cechy === 'object' ? t.cechy : {}, odlozone: t.odlozone === true, powod: typeof t.powod === 'string' ? t.powod : null };
  }

  // Co wskazuje na rzecz: najwyżej WSKAZUJA_NAJWIECEJ odniesień, jednym zapytaniem i bez sortowania wszystkich, a oczami
  // czytającego, gdy go podano (`dla`). Do 20 XI szło tu pytanie o wszystkie odniesienia, a widok czytelnika pytał potem
  // osobno o widoczność każdego, więc odczyt źródła drożał liniowo z liczbą kopii, bo każda kopia ma pochodzenie, które
  // wskazuje źródło: 5, 55 i 205 zapytań przy 0, 50 i 200 kopiach (niezależny atak na warianty, A6b). Gdy jest ich więcej,
  // lista ma znacznik `wiecej` (trasa rzeczy oddaje go jako wskazuja_wiecej); kolejność jak dotąd, po identyfikatorze.
  wskazujaNa(id, { dla = undefined, limit = WSKAZUJA_NAJWIECEJ } = {}) {
    const zle = dla === undefined ? null : this._niewidoczneDla(dla);
    // Granica liczy się PO okularach czytającego. Do 20 XI cięła przed filtrem: znacznik `wiecej` mówił wtedy czytającemu
    // o odniesieniach z obszarów, których nie widzi (ponad 50 ukrytych kopii dawało `wiecej` przy pustej liście), a jego
    // własne odniesienie mogło z listy wypaść (atak 6, F3). Kto ma coś zamknięte, dostaje przegląd najwyżej
    // WSKAZUJA_PRZEGLAD wierszy: jedno zapytanie, koszt ograniczony, a lista i znacznik tylko z tego, co sam widzi.
    // Filtr stoi w samym zapytaniu, więc wraca najwyżej limit + 1 wierszy także wtedy, gdy kopii są setki.
    // Czego to nie zamyka: gdy na rzecz wskazuje ponad WSKAZUJA_PRZEGLAD rzeczy, lista dla takiego czytającego bywa niepełna.
    let w;
    if (!zle) w = this.q(`SELECT o.od, o.cecha, r.obszar FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ? LIMIT ?`, id, limit + 1);
    else {
      const ukryte = JSON.stringify(zle.filter((x) => x !== null));
      const obszarWidac = zle.includes(null) ? `(obszar IS NOT NULL AND obszar NOT IN (SELECT value FROM json_each(?)))` : `(obszar IS NULL OR obszar NOT IN (SELECT value FROM json_each(?)))`;
      w = this.q(`SELECT od, cecha FROM (SELECT o.od AS od, o.cecha AS cecha, r.obszar AS obszar FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ? LIMIT ?) WHERE ${obszarWidac} AND od NOT IN (SELECT value FROM json_each(?)) LIMIT ?`, id, Math.max(WSKAZUJA_PRZEGLAD, limit + 1), ukryte, ukryte, limit + 1);
    }
    const lista = w.slice(0, limit)
      .map(({ od, cecha }) => ({ od, cecha }))
      .sort((a, b) => (a.od < b.od ? -1 : a.od > b.od ? 1 : a.cecha < b.cecha ? -1 : a.cecha > b.cecha ? 1 : 0));
    if (w.length > limit) Object.defineProperty(lista, 'wiecej', { value: true });
    return lista;
  }

  // Czego używają te prace (id pracy → id rzeczy z jej sceny, worker/uzywa.mjs), oczami czytającego. Rzecz odłożona, zamknięta przed nim i taka, której nie ma,
  // brzmią tak samo: nie stoi tu i nic o niej nie mówi. Tak samo praca, której czytający nie widzi. Jedno zapytanie po indeksie na pięćset prac.
  // Spis trzyma najwyżej UZYWA_NAJWIECEJ rzeczy jednej pracy. Z `reszta` lista z pełnego spisu ma znacznik `wiecej`: ile rzeczy stoi jeszcze w scenie, tymi samymi oczami.
  uzywane(ids, { dla = undefined, reszta = false } = {}) {
    const lista = [...new Set((ids || []).filter((x) => typeof x === 'string' && ID.test(x)))], mapa = new Map(), wSpisie = new Map();
    if (!lista.length) return mapa;
    const zle = dla === undefined ? null : this._niewidoczneDla(dla), ukryte = (id, obszar) => !!zle && (zle.includes(obszar ?? null) || zle.includes(id));
    for (let i = 0; i < lista.length; i += 500) {
      for (const w of this.q(`SELECT o.od, o.cel, c.obszar AS obszar_celu, c.odlozone, p.obszar AS obszar_pracy FROM odniesienia o JOIN rzeczy c ON c.id = o.cel JOIN rzeczy p ON p.id = o.od WHERE o.od IN (SELECT value FROM json_each(?)) AND o.cecha = ?`, JSON.stringify(lista.slice(i, i + 500)), UZYWA)) {
        if (ukryte(w.od, w.obszar_pracy)) continue;
        if (reszta) { if (!wSpisie.has(w.od)) wSpisie.set(w.od, new Set()); wSpisie.get(w.od).add(w.cel); }
        if (w.odlozone || ukryte(w.cel, w.obszar_celu)) continue;
        if (!mapa.has(w.od)) mapa.set(w.od, []);
        mapa.get(w.od).push(w.cel);
      }
    }
    for (const [od, stoja] of wSpisie) {
      const poza = stoja.size < UZYWA_NAJWIECEJ ? [] : this._uzyteWPracy(od, this.rzecz(od).cechy).filter((x) => !stoja.has(x));
      const ile = poza.length ? this.q(`SELECT id, obszar FROM rzeczy WHERE odlozone = 0 AND id IN (SELECT value FROM json_each(?))`, JSON.stringify(poza)).filter((w) => !ukryte(w.id, w.obszar)).length : 0;
      if (ile) { if (!mapa.has(od)) mapa.set(od, []); Object.defineProperty(mapa.get(od), 'wiecej', { value: ile }); }
    }
    return mapa;
  }

  // Najnowsze słowa przy rzeczy albo kanale, w kolejności, w jakiej padły. Dopóki pełna migawka słów mieści się w meta,
  // idzie z niej (kanał „Wszyscy” nie łączy wtedy 700+ wierszy odniesień z tabelą rzeczy i zapisów na każde otwarcie i doganianie);
  // poza pełną migawką wraca na indeks odniesienia_cel_cecha (cel, cecha). Bez zMetadanymi oddaje samą listę (jak dotąd dla strony rzeczy);
  // z zMetadanymi wspiera kursor starszeOd (id słowa, oczami czytającego), po (akt) i odfiltrowanie reakcji bez zjadania limitu strony.
  slowaPrzy(id, { dla = undefined, ile = 40, starszeOd = null, po = null, bezReakcji = false, zMetadanymi = false } = {}) {
    const limit = Math.max(1, Math.min(200, Number.isInteger(ile) && ile > 0 ? ile : 40));
    let kursor = null;
    if (starszeOd !== null && starszeOd !== undefined) {
      const k = typeof starszeOd === 'string' && ID.test(starszeOd) ? this.rzecz(starszeOd, { dla }) : null;
      if (!k || k.rodzaj !== 'slowo/1') return zMetadanymi ? { blad: 'starsze_od: nie ma takiego słowa', status: 400 } : [];
      kursor = k;
    }
    const maKsztaltSlowa = this._k ? this._k.mapa.has('slowo/1') : Boolean(this.r.meta('ziarno:ksztalt-slowo') || this.ksztaltDla('slowo/1'));
    if (maKsztaltSlowa) {
      const mig = this._spisSlowaMigawka('slowo/1', dla);
      if (mig && mig.pelna) {
        if (typeof id !== 'string' || !ID.test(id)) return zMetadanymi ? { slowa: [], wiecej: false } : [];
        const pasuje = [];
        const maPo = Number.isInteger(po);
        for (const x of mig.lista) {
          if (!Array.isArray(x.cechy.dotyczy) || !x.cechy.dotyczy.includes(id)) continue;
          if (maPo && !(x.wersja > po)) continue;
          if (bezReakcji && (x.cechy.reakcja === true || x.cechy.reakcja === 1)) continue;
          if (kursor && !(x.utworzono < kursor.utworzono || (x.utworzono === kursor.utworzono && x.id < starszeOd))) continue;
          pasuje.push(x);
        }
        pasuje.sort((a, b) => (a.utworzono < b.utworzono ? 1 : a.utworzono > b.utworzono ? -1 : a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
        const wiecej = zMetadanymi && pasuje.length > limit;
        const slowa = pasuje.slice(0, limit).map(kopiaRzeczy).reverse();
        if (!zMetadanymi) return slowa;
        return { slowa, wiecej, ...(wiecej && slowa.length ? { dalej: { starsze_od: slowa[0].id } } : {}) };
      }
    }
    const { war, par } = dla === undefined ? { war: [], par: [] } : this._warunekWidac(dla);
    const dod = [];
    const dodPar = [];
    if (kursor) {
      const wK = this.q(`SELECT utworzono FROM rzeczy WHERE id = ?`, starszeOd)[0];
      if (!wK) return zMetadanymi ? { blad: 'starsze_od: nie ma takiego słowa', status: 400 } : [];
      dod.push(`(r.utworzono < ? OR (r.utworzono = ? AND r.id < ?))`);
      dodPar.push(wK.utworzono, wK.utworzono, starszeOd);
    }
    if (Number.isInteger(po)) {
      dod.push(`r.akt > ?`);
      dodPar.push(po);
    }
    if (bezReakcji) {
      dod.push(`COALESCE(json_extract(z.tresc, '$.cechy.reakcja'), 0) != 1`);
    }
    const wszystkieWar = [...war, ...dod];
    const pobrane = this.q(
      `SELECT DISTINCT r.*, z.tresc FROM odniesienia o JOIN rzeczy r ON r.id = o.od JOIN zapisy z ON z.id = r.zapis WHERE o.cel = ? AND o.cecha = 'dotyczy' AND r.rodzaj = 'slowo/1' AND r.odlozone = 0${wszystkieWar.map((x) => ' AND ' + x).join('')} ORDER BY r.utworzono DESC, r.id DESC LIMIT ?`,
      id, ...par, ...dodPar, zMetadanymi ? limit + 1 : limit,
    );
    const wiecej = zMetadanymi && pobrane.length > limit;
    const slowa = (wiecej ? pobrane.slice(0, limit) : pobrane).map((x) => this._zWiersza(x)).reverse();
    if (!zMetadanymi) return slowa;
    return { slowa, wiecej, ...(wiecej && slowa.length ? { dalej: { starsze_od: slowa[0].id } } : {}) };
  }

  // Reakcje (slowo/1 z reakcja: true) dla wskazanych słów, oczami czytającego.
  // Przy pełnej migawce słów bierze je z pamięci (0 dodatkowych wierszy po slowaPrzy); poza migawką wymusza indeks
  // odniesienia_cel_cecha i kolejność złączenia (CROSS JOIN), bo przy ~1000 słowach planista SQLite wybierał rzeczy_rodzaj
  // i czytał wszystkie słowa domu z treścią, choć pytał o 10 słów (zmierzone pod żywym adresem 27 XII: 1 898 wierszy za /kanal).
  reakcjeDla(ids, { dla = undefined, limit = 500 } = {}) {
    const lista = [...new Set((Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string' && ID.test(x)))].slice(0, 250);
    if (!lista.length) return [];
    const max = Math.max(1, Math.min(1000, Number.isInteger(limit) && limit > 0 ? limit : 500));
    const maKsztaltSlowa = this._k ? this._k.mapa.has('slowo/1') : Boolean(this.r.meta('ziarno:ksztalt-slowo') || this.ksztaltDla('slowo/1'));
    if (maKsztaltSlowa) {
      const mig = this._spisSlowaMigawka('slowo/1', dla);
      if (mig && mig.pelna) {
        const cele = new Set(lista);
        const pasuje = [];
        for (const x of mig.lista) {
          if (x.cechy.reakcja !== true && x.cechy.reakcja !== 1) continue;
          if (typeof x.cechy.odpowiada_na !== 'string' || !cele.has(x.cechy.odpowiada_na)) continue;
          pasuje.push(x);
        }
        pasuje.sort((a, b) => (a.utworzono < b.utworzono ? -1 : a.utworzono > b.utworzono ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
        return pasuje.slice(0, max).map(kopiaRzeczy);
      }
    }
    const { war, par } = dla === undefined ? { war: [], par: [] } : this._warunekWidac(dla);
    return this.q(
      `SELECT DISTINCT r.*, z.tresc FROM odniesienia o INDEXED BY odniesienia_cel_cecha CROSS JOIN rzeczy r ON r.id = o.od JOIN zapisy z ON z.id = r.zapis WHERE o.cecha = 'odpowiada_na' AND o.cel IN (SELECT value FROM json_each(?)) AND r.rodzaj = 'slowo/1' AND r.odlozone = 0 AND COALESCE(json_extract(z.tresc, '$.cechy.reakcja'), 0) = 1${war.map((x) => ' AND ' + x).join('')} ORDER BY r.utworzono ASC, r.id ASC LIMIT ?`,
      JSON.stringify(lista), ...par, max,
    ).map((x) => this._zWiersza(x));
  }

  // Liczba słów (bez reakcji i bez odłożonych) oraz najnowsze słowo dla listy kanałów/rzeczy, oczami czytającego.
  // Każda otwarta Rozmowa pyta o to po każdym ruchu w domu, a pełne liczenie czyta wszystkie słowa „Wszyscy” (25 XII 2026: 4 900 wierszy na pytanie, 16% dobowej puli). Dlatego wynik leży w jednym wierszu
  // meta („pochodne:”, nie idzie do wywozu) i dolicza się tylko nowe słowa po akcie, na którym stoi. Zmiana, odłożenie albo przywrócenie starego słowa, inne pokolenie spisu i nowa doba liczą od zera.
  // Czytający, którzy nie widzą tych samych obszarów, mają wspólny wynik.
  statystykiKanalow(ids, { dla = undefined } = {}) {
    const lista = [...new Set((Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string' && ID.test(x)))].slice(0, 1000);
    if (!lista.length) return {};
    const nr = this.ostatniNr(), pok = this.pokolenie(), teraz = this.r.teraz(), zle = dla === undefined ? null : this._niewidoczneDla(dla), oczy = zle ? zle.map((x) => x ?? '-').sort().join() : '';
    let skrot = 2166136261; for (let k = 0; k < oczy.length; k++) skrot = Math.imul(skrot ^ oczy.charCodeAt(k), 16777619);
    const klucz = 'pochodne:kanaly:' + (skrot >>> 0).toString(16);
    let m = null, zmiana = false; try { m = JSON.parse(this.r.meta(klucz) || 'null'); } catch { /* od nowa */ }
    if (!m || m.v !== 1 || m.oczy !== oczy || m.pok !== pok || !Number.isSafeInteger(m.akt) || m.akt > nr || !(teraz - m.od < 86400000)) m = null;
    if (m && m.akt < nr) {
      const ruszone = this.q(`SELECT r.*, z.tresc FROM rzeczy r INDEXED BY rzeczy_rodzaj_akt JOIN zapisy z ON z.id = r.zapis WHERE r.rodzaj = 'slowo/1' AND r.akt > ? ORDER BY r.akt`, m.akt).map((x) => this._zWiersza(x));
      if (ruszone.some((x) => x.numer !== 1 || x.odlozone)) m = null;
      else {
        for (const x of ruszone) {
          if (x.cechy.reakcja === true || (zle && zle.includes(x.obszar ?? null))) continue;
          for (const cel of new Set(Array.isArray(x.cechy.dotyczy) ? x.cechy.dotyczy : [])) if (Object.hasOwn(m.stat, cel)) { const o = m.stat[cel].ostatnie; m.stat[cel] = { ile_slow: m.stat[cel].ile_slow + 1, ostatnie: !o || x.utworzono > o.utworzono || (x.utworzono === o.utworzono && x.id > o.id) ? this._skrotSlowa(x) : o }; zmiana = true; }
        }
      }
    }
    if (!m) { m = { v: 1, oczy, pok, od: teraz, stat: {} }; zmiana = true; }
    const brak = lista.filter((id) => !Object.hasOwn(m.stat, id)); if (brak.length) { Object.assign(m.stat, this._policzKanaly(brak, dla)); zmiana = true; }
    if (zmiana) { m.akt = nr; try { const t = JSON.stringify(m); this.r.ustawMeta(klucz, t.length < 1000000 ? t : ''); } catch { /* następne pytanie policzy od nowa */ } }
    return Object.fromEntries(lista.map((id) => [id, m.stat[id]]));
  }
  _skrotSlowa(rz) { const t = String(rz.cechy.tresc || '').replace(/\s+/g, ' ').trim(); return { id: rz.id, akt: rz.wersja, utworzyl: rz.utworzyl, ...(typeof rz.cechy.od === 'string' && rz.cechy.od ? { od: rz.cechy.od } : {}), utworzono: rz.utworzono, tresc: t.length > 160 ? t.slice(0, 159) + '…' : t }; }
  // Pełne liczenie: jedno zapytanie na porcję 200 id zamiast osobnego na każdy kanał (Neon, 24 XII 2026, zgłoszenie 422); sufit 1000 id, więc >199 kanałów nie gubi ani ogona listy, ani „Wszyscy”.
  _policzKanaly(lista, dla) {
    const wynik = Object.fromEntries(lista.map((id) => [id, { ile_slow: 0, ostatnie: null }])), { war, par } = dla === undefined ? { war: [], par: [] } : this._warunekWidac(dla), filtr = war.map((x) => ' AND ' + x).join('');
    for (let i = 0; i < lista.length; i += 200) for (const w of this.q(
      `WITH dopas AS (SELECT DISTINCT o.cel AS _cel, r.*, z.tresc FROM odniesienia o JOIN rzeczy r ON r.id = o.od JOIN zapisy z ON z.id = r.zapis WHERE o.cecha = 'dotyczy' AND o.cel IN (SELECT value FROM json_each(?)) AND r.rodzaj = 'slowo/1' AND r.odlozone = 0 AND COALESCE(json_extract(z.tresc, '$.cechy.reakcja'), 0) != 1${filtr}), kolejno AS (SELECT *, COUNT(*) OVER (PARTITION BY _cel) AS _ile, ROW_NUMBER() OVER (PARTITION BY _cel ORDER BY utworzono DESC, id DESC) AS _rn FROM dopas) SELECT * FROM kolejno WHERE _rn = 1`,
      JSON.stringify(lista.slice(i, i + 200)), ...par)) if (wynik[w._cel]) wynik[w._cel] = { ile_slow: Number(w._ile) || 0, ostatnie: this._skrotSlowa(this._zWiersza(w)) };
    return wynik;
  }

  ksztalty() {
    const nr = this.ostatniNr();
    if (this._k && this._k.nr === nr) return this._k.mapa;
    const mapa = new Map();
    for (const k of this.wszystkie({ rodzaj: 'ksztalt/1' })) if (typeof k.cechy.dla === 'string' && !mapa.has(k.cechy.dla)) mapa.set(k.cechy.dla, k);
    this._k = { nr, mapa };
    return mapa;
  }
  ksztaltDla(rodzaj) { const k = this.ksztalty().get(rodzaj); return k ? k.cechy : null; }

  // Nazwa rzeczy: wartość cechy wskazanej przez kształt. Dłuższa niż 300 znaków jest obcięta i mówi to wielokropkiem.
  tytul(rz) {
    const k = this.ksztaltDla(rz.rodzaj);
    const n = (k && k.tytul) || 'nazwa';
    const t = rz.cechy[n];
    if (typeof t !== 'string' || !t.trim()) return `${nazwaRodzaju(rz.rodzaj)} ${rz.id.slice(0, 6)}`;
    const s = t.trim();
    return s.length > 300 ? s.slice(0, 299) + '…' : s;
  }

  // --- uczestnicy i prawa ---------------------------------------------------------------------------------------
  // Właścicielem jest jedno imię, ustawione poza danymi (WLASCICIEL w ustawieniach Workera). Rzecz rodzaju uczestnik
  // może nadać rolę agent albo automat; roli właściciela nadać nie może.
  // Kto jest uczestnikiem, mówią DANE, a nie ustawienie Workera (17 XI 2026, front B). Klucz w ustawieniu KLUCZE
  // dowodzi tylko, KIM ktoś jest; czy ten ktoś ma tu prawa, stoi w rzeczy rodzaju uczestnik/1, którą właściciel
  // widzi i zmienia w Miejscu. Do 17 XI było odwrotnie i otwarcie: imię, którego nie było wśród uczestników,
  // dostawało rolę `agent` z samego faktu, że jest imieniem. Teraz brak rzeczy znaczy brak praw - i to jest
  // kierunek, w którym błąd ma padać. Imię z klucza zasiewa się jako uczestnik przy pierwszym wejściu i na
  // otwarciu kanału (miejsce-do.mjs), więc fałszywego braku praw nie da się dostać zwykłą drogą; gdy jednak
  // padnie, mówi o tym wprost (`powodBrakuPrawa`), a nie "podaj klucz" do kogoś, kto klucz właśnie podał.
  rola(kto) {
    if (!kto) return 'zwiedzajacy';
    if (kto === this.wlasciciel) return 'wlasciciel';
    if (kto === AUTOMAT) return 'automat';
    // Gość (narzędzie w oknie) działa pod imieniem gosc-<identyfikator swojej rzeczy>. Imię bez takiej rzeczy nie ma
    // żadnej roli. Rola gościa daje w obszarze tyle samo co rola agenta (ustawienie ile_wolno).
    if (kto.startsWith(PRZEDROSTEK_GOSCIA)) { const g = this.rzecz(kto.slice(PRZEDROSTEK_GOSCIA.length)); return g && nazwaRodzaju(g.rodzaj) === 'gosc' ? 'gosc' : 'zwiedzajacy'; }
    const nr = this.ostatniNr();
    if (this._role.nr !== nr) this._role = { nr, mapa: new Map() };
    if (!this._role.mapa.has(kto)) {
      const u = this.spis({ rodzaj: 'uczestnik/1', gdzie: { imie: kto }, odlozone: 'razem', limit: 1 })[0];
      // Uczestnik odłożony przestaje być uczestnikiem: odłożenie jest tu tym, czym odebranie prawa wstępu, i jest
      // odwracalne (`przywroc`), inaczej niż usunięcie, którego Miejsce nie ma.
      this._role.mapa.set(kto, !u || u.odlozone ? 'zwiedzajacy' : (ROLE.includes(u.cechy.rola) && u.cechy.rola !== 'wlasciciel' ? u.cechy.rola : 'agent'));
    }
    return this._role.mapa.get(kto);
  }

  // Dlaczego ktoś nie ma prawa: sama rola nie wystarcza na uczciwy komunikat. Kto nie podał klucza, ma go podać;
  // kto podał klucz, ale nie ma rzeczy uczestnika (albo jest odłożona), musi usłyszeć prawdę, bo inaczej szuka
  // błędu w kluczu, którego w kluczu nie ma.
  powodBrakuPrawa(kto, co = 'do ruchu') {
    if (!kto) return `${co} potrzebny jest klucz uczestnika (nagłówek Authorization: Bearer <klucz>)`;
    return `klucz jest poprawny, ale w tym Miejscu nie ma uczestnika o imieniu ${kto} (rzecz rodzaju uczestnik/1 - dopisuje i przywraca ją właściciel), więc ${co} nie ma prawa`;
  }

  // Ustawienie obowiązujące w obszarze: pierwsze znalezione w drodze do góry; na samej górze wartość domyślna.
  // `stan` pozwala zapytać o świat po zapisie, którego jeszcze nie ma (granica publikacji, _publikuje).
  ustawienie(obszar, klucz, stan = (id) => this.rzecz(id)) {
    let id = obszar, kroki = 0;
    while (id) {
      // Droga w górę dłuższa, niż pozwala zagnieżdżenie, oznacza pętlę albo błąd w danych: wtedy prawo zamyka się,
      // a nie otwiera.
      if (kroki++ >= 64) return { wartosc: klucz === 'ile_wolno' ? 'nic' : DOMYSLNE[klucz], skad: null, urwane: true };
      const o = stan(id);
      if (!o || o.rodzaj !== 'obszar/1') break;
      if (USTAWIENIA[klucz].includes(o.cechy[klucz])) return { wartosc: o.cechy[klucz], skad: id };
      id = o.obszar;
    }
    // Na samej górze stoi obszar główny Miejsca: jego ustawienia są domyślnymi dla wszystkiego, co nie mówi inaczej.
    const g = this.r.meta('obszar_glowny');
    const glowny = g && g !== obszar ? stan(g) : null;
    if (glowny && USTAWIENIA[klucz].includes(glowny.cechy[klucz])) return { wartosc: glowny.cechy[klucz], skad: g };
    return { wartosc: DOMYSLNE[klucz], skad: null };
  }

  // Lista gospodarzy obowiązująca w obszarze (cecha gospodarze obszaru, 30 XI 2026): idzie w górę po o.obszar i bierze
  // pierwszą listę, także pustą (pusta zamyka zasięg przed dziedziczeniem). Obszar, który ma własne ile_wolno albo
  // własne widzi, zamyka zasięg decyzją właściciela: lista z wyższego obszaru nie sięga przez niego. Obszar główny nie
  // jest szczytem, z którego lista by spływała (nie może jej mieć, zob. _sprawdzTresc). Brak listy to null.
  // Prawo liczy się z imienia piszącego, więc lista nic nie daje temu, kto pisze cudzą ręką (przez).
  // Lista odłożonego obszaru jest zawieszona: pole, które właściciel odłożył, nie daje dalej prawa z listy (niezależny
  // atak Argona, 30 XI 2026). Odłożony obszar bez własnej listy nie urywa drogi w górę: w żywym polu gospodarz prowadzi
  // także to, co sam odłożył, i może to przywrócić.
  _gospodarzeW(obszar) {
    const glowny = this.r.meta('obszar_glowny');
    let id = obszar ?? null, kroki = 0;
    while (id) {
      if (kroki++ >= 64 || id === glowny) return null;
      const o = this.rzecz(id);
      if (!o || o.rodzaj !== 'obszar/1') return null;
      if (Array.isArray(o.cechy.gospodarze)) return o.odlozone ? null : o.cechy.gospodarze;
      if (USTAWIENIA.ile_wolno.includes(o.cechy.ile_wolno) || USTAWIENIA.widzi.includes(o.cechy.widzi)) return null;
      id = o.obszar ?? null;
    }
    return null;
  }

  // Kto zmienia sam rzeczy danego rodzaju w obszarze: '*' (każdy uczestnik), gdy prawo obszaru daje skutek wszystkim,
  // inaczej imiona agentów z listy gospodarzy (być może żadnego). Do zaufania odwołań (worker/ustawienia.mjs).
  _ktoZmieniaSam(rodzaj, obszar) {
    if (this._prawoWObszarze(rodzaj, obszar ?? null).tryb === 'skutek') return '*';
    return (this._gospodarzeW(obszar ?? null) || []).filter((k) => this.rola(k) === 'agent');
  }

  // Co agentowi wolno z rzeczą danego rodzaju w danym obszarze. Bez `kto`: bez patrzenia, kim jest. Z `kto`: gospodarz
  // obszaru (agent z obowiązującej listy) ma tam skutek niezależnie od ile_wolno.
  // Praca, którą właściciel dał do wspólnego budowania (cecha razem; stawia ją jego guzik „Zostaw w Jaskini”, który to właśnie obiecuje).
  // Mieszkaniec zmienia wtedy od razu jej stan, także tam, gdzie poza tym tylko proponuje: w pracy jest to krok z podpisem, do cofnięcia jednym
  // kliknięciem. Nazwa, miejsce, odłożenie i sama zgoda idą dalej zwykłym prawem, a obszar, w którym agentom nie wolno nic, wygrywa.
  _budujaRazem(stara, rodzaj, obszar, cechy) {
    if (!stara || stara.rodzaj !== 'siedlisko/1' || rodzaj !== 'siedlisko/1' || stara.odlozone || stara.cechy.razem !== true || !cechy || (stara.obszar ?? null) !== (obszar ?? null)) return false;
    const maStan = (cechy.stan && typeof cechy.stan === 'object') || typeof cechy.stan_zapis === 'string';
    if (!maStan) return false; // pusty zapis nie jest krokiem, tylko wyzerowaniem
    return [...new Set([...Object.keys(stara.cechy), ...Object.keys(cechy)])].every((n) => n === 'stan' || n === 'stan_zapis' || n === 'stan_rozmiar' || kanon(stara.cechy[n] ?? null) === kanon(cechy[n] ?? null));
  }

  _prawoWObszarze(rodzaj, obszar, kto = null) {
    const p = this._prawoOgolne(rodzaj, obszar);
    if (kto && p.tryb !== 'skutek' && this.rola(kto) === 'agent') {
      const l = this._gospodarzeW(obszar ?? null);
      if (l && l.includes(kto)) return { tryb: 'skutek' };
    }
    return p;
  }

  _prawoOgolne(rodzaj, obszar) {
    const u = this.ustawienie(obszar, 'ile_wolno');
    const gdzie = obszar ? `w obszarze ${obszar}` : 'w głównym obszarze Miejsca';
    if (u.wartosc === 'prowadzic') return { tryb: 'skutek' };
    if (u.wartosc === 'porzadkowac') {
      const k = this.ksztaltDla(rodzaj);
      if (k && k.uklad === true) return { tryb: 'skutek' };
      return { tryb: 'propozycja', powod: `${gdzie} agenci mogą porządkować (rzeczy rodzaju oznaczonego jako układ), a dokładanie i zmianę treści tylko proponować` };
    }
    if (u.wartosc === 'proponowac') return { tryb: 'propozycja', powod: `${gdzie} agenci mogą tylko proponować` };
    return { tryb: 'odmowa', status: 403, powod: `${gdzie} agentom nie wolno nic (ustawienie ile_wolno: nic)` };
  }

  // Zmiany, które należą do właściciela bez względu na obszar. Kto inny je zgłosi, zgłasza propozycję do niego.
  _zastrzezone(rodzaj, cechy, stara) {
    const byl = (r) => !!stara && stara.rodzaj === r;
    if (rodzaj === 'uczestnik/1' || byl('uczestnik/1')) return 'uczestników dopisuje i zmienia tylko właściciel';
    // Poświadczenie to czym się wchodzi: cudza ręka przy nim znaczyłaby cudze wejście.
    if (rodzaj === 'poswiadczenie/1' || byl('poswiadczenie/1')) return 'poświadczenia do drzwi zakłada i zmienia tylko właściciel';
    if (rodzaj === 'obszar/1' || byl('obszar/1')) {
      for (const k of Object.keys(USTAWIENIA)) {
        const bylo = byl('obszar/1') ? (stara.cechy[k] ?? null) : null;
        const jest = rodzaj === 'obszar/1' ? (cechy[k] ?? null) : null;
        if (bylo !== jest) return `ustawienie ${k} obszaru zmienia tylko właściciel`;
      }
      // Lista gospodarzy daje agentom skutek, więc jest ustawieniem: porównujemy treść (brak listy to null, lista to
      // posortowane imiona bez powtórzeń), nie tablice, żeby sama zmiana nazwy obszaru nie była zmianą listy.
      const kan = (c) => (c && Array.isArray(c.gospodarze) ? JSON.stringify([...new Set(c.gospodarze)].sort()) : null);
      if (kan(byl('obszar/1') ? stara.cechy : null) !== kan(rodzaj === 'obszar/1' ? cechy : null)) return 'listę gospodarzy obszaru zmienia tylko właściciel';
    }
    if (rodzaj === 'ksztalt/1' || byl('ksztalt/1')) {
      // Tożsamość z klucza nie zależy od pokolenia, więc kształt innego pokolenia rodzaju, który już ma kształt, nie może
      // bez właściciela zmienić tego, gdzie leżą rzeczy, czy są układem ani z czego liczy się ich tożsamość: inaczej
      // agent zakładał wartosc/2 bez reguły leżenia i zajmował identyfikator wartości całego Miejsca (niezależny atak, 17 XI).
      const nowyDla = rodzaj === 'ksztalt/1' && typeof cechy.dla === 'string' ? cechy.dla : null;
      if (nowyDla && !KSZTALTY_RDZENIA.includes(nowyDla)) {
        const nazwa = nazwaRodzaju(nowyDla);
        if (RODZAJE_SRODOWISKA.includes(nazwa)) return `rodzaj ${nazwa} należy do środowiska; kształt jego następnego pokolenia ustala tylko właściciel`;
        for (const [r, k] of this.ksztalty()) {
          if (r === nowyDla || nazwaRodzaju(r) !== nazwa) continue;
          const a = k.cechy;
          if ((a.lezy_z || null) !== (cechy.lezy_z || null) || (a.uklad === true) !== (cechy.uklad === true) || JSON.stringify(a.klucz || null) !== JSON.stringify(cechy.klucz || null))
            return `kształt ${nowyDla} zmienia względem ${r} to, gdzie leżą rzeczy, czy są układem albo z czego liczy się ich tożsamość; to ustala tylko właściciel`;
        }
      }
      const dla = [rodzaj === 'ksztalt/1' ? cechy.dla : null, byl('ksztalt/1') ? stara.cechy.dla : null];
      const rdz = dla.find((d) => KSZTALTY_RDZENIA.includes(d));
      if (rdz) return `kształt rodzaju ${rdz} zmienia tylko właściciel`;
      if ((byl('ksztalt/1') && stara.cechy.uklad === true) !== (rodzaj === 'ksztalt/1' && cechy.uklad === true)) return 'to, czy rodzaj jest układem, ustala tylko właściciel';
      // lezy_z rozstrzyga, w którym obszarze (czyli pod jakim prawem) leżą rzeczy rodzaju: to też zmiana praw
      if (((byl('ksztalt/1') && stara.cechy.lezy_z) || null) !== ((rodzaj === 'ksztalt/1' && cechy.lezy_z) || null)) return 'to, od której rzeczy rodzaj bierze obszar, ustala tylko właściciel';
    }
    return null;
  }

  // Identyfikatory czynnych wartości pokręteł, których zasięgiem jest rzecz `id`. Czy czytający je widzi, pyta ten, kto
  // woła (liczenie ustawień bierze każdą przez oczy czytającego).
  _wartosciZasiegu(id) {
    return this.q(`SELECT o.od FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ? AND o.cecha = 'zasieg' AND r.rodzaj = 'wartosc/1' AND r.odlozone = 0`, id).map((x) => x.od);
  }

  // Czynne wartości, które włączają zestaw `id` w swoim zasięgu (odniesienie zapisuje _odniesienia): ich rodzaj i obszar.
  _wlaczajaZestaw(id) {
    return this.q(`SELECT r.rodzaj, r.obszar FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ? AND o.cecha = 'wartosc' AND r.odlozone = 0`, id)
      .filter((v) => v.rodzaj === 'wartosc/1');
  }

  // Ocena zmiany: skutek, propozycja albo odmowa. `stara` to rzecz przed zmianą (albo null, gdy powstaje nowa),
  // a rodzaj, obszar i cechy to stan po zmianie. Prawo liczy się tam, skąd rzecz wychodzi, i tam, dokąd trafia.
  ocen(kto, { stara = null, rodzaj, obszar = null, cechy = {}, systemowe = false, buduje = false }) { // buduje: zwykłe położenie na rzeczy, która stoi (nie odłożenie, nie powrót do dawnej wersji)
    const rola = this.rola(kto);
    if (rola === 'zwiedzajacy') return { tryb: 'odmowa', status: 401, powod: this.powodBrakuPrawa(kto, 'do ruchu') };
    if (rodzaj === 'propozycja/1' || (stara && stara.rodzaj === 'propozycja/1')) return { tryb: 'odmowa', status: 403, powod: 'propozycje powstają same, gdy ruch nie ma prawa do skutku; zmienia je tylko przyjęcie albo odrzucenie (co: przyjmij, co: odrzuc)' };
    // Pochodzenie kopii kładzie tylko ruch kopiuj, a wersję źródła przestawia w nim tylko powrót kopii do źródła (oba
    // piszą je jako `systemowe`). Ręką nikt, także właściciel i przyjęcie propozycji: pochodzenie położone ręcznie
    // łączyło dowolną rzecz z dowolnym "źródłem", a "wróć do domyślnego" właściciela przy znaku "nowsze" przepisywało
    // potem cudzą treść tam, gdzie widzi ją każdy (niezależny atak na warianty, 20 XI 2026, B11c). Odłożyć i przywrócić
    // je wolno: treść zostaje ta, którą położył kopiuj.
    if (!systemowe && (rodzaj === 'pochodzenie/1' || (stara && stara.rodzaj === 'pochodzenie/1'))) {
      const taSama = !!stara && stara.rodzaj === 'pochodzenie/1' && rodzaj === 'pochodzenie/1' && kanon(stara.cechy) === kanon(cechy);
      if (!taSama) return { tryb: 'odmowa', status: 403, powod: 'pochodzenie kopii kładzie tylko ruch kopiuj: ręką nie da się go położyć ani zmienić (odłożyć i przywrócić wolno)' };
    }
    if (rola === 'wlasciciel') return { tryb: 'skutek' };
    // Poświadczenie drzwi zakłada tylko właściciel, swoim urządzeniem, przez drzwi (ceremonia WebAuthn i pieczęć Miejsca).
    // Odmowa, nie propozycja: do 19 XI agent kładł propozycję poświadczenia ze SWOIM kluczem publicznym, powód brzmiał
    // jak zwykła prośba, a po jednym "przyjmij" właściciela agent wchodził drzwiami jako on (niezależny atak, 19 XI 2026,
    // znalezisko 1). Drzwi i tak nie otworzą poświadczenia bez pieczęci; ta odmowa zamyka drogę, zanim cokolwiek powstanie.
    if (rodzaj === 'poswiadczenie/1' || (stara && stara.rodzaj === 'poswiadczenie/1')) return { tryb: 'odmowa', status: 403, powod: 'poświadczenie do drzwi zakłada tylko właściciel, swoim urządzeniem, przez drzwi (/api/drzwi/); nie da się go zaproponować ani zmienić ruchem' };
    // Okno jest osobiste: należy do tego, czyje imię niesie cecha czyje. Kładzie je, zmienia, odkłada i cofa tylko on
    // sam, swoim kluczem. Nie inny uczestnik: agent kładł okno z imieniem właściciela i strona właściciela sama otwierała
    // u niego cudze narzędzie, albo zajmował z wyprzedzeniem klucz jego okna i dalej je zmieniał (niezależny atak,
    // 18 XI 2026). I nie narzędzie w oknie: okna otwiera ręka, nie inne okno. Odmowa, nie propozycja: cudzego okna nie
    // ma po co proponować. Właściciel Miejsca może, jak wszystko; strona i tak wraca tylko do okien, które uczestnik
    // zapisał sam (public/okna.mjs).
    const czyje = [nazwaRodzaju(rodzaj) === 'okno' ? cechy.czyje : undefined, stara && nazwaRodzaju(stara.rodzaj) === 'okno' ? stara.cechy.czyje : undefined].filter((x) => x !== undefined);
    if (czyje.length && (rola === 'gosc' || czyje.some((c) => c !== kto))) return { tryb: 'odmowa', status: 403, powod: 'okno należy do tego, kto je otworzył (cecha czyje): kładzie je i zmienia tylko on sam, swoim kluczem, nie inny uczestnik i nie narzędzie w oknie' };
    let wynik = { tryb: 'skutek' };
    const miejsca = [{ rodzaj, obszar }];
    if (stara) miejsca.push({ rodzaj: stara.rodzaj, obszar: stara.obszar });
    // Sam obszar jest też rzeczą, która leży we własnym wnętrzu: jego przemianowanie, przeniesienie i odłożenie podlega
    // także prawu, które obszar daje swojemu wnętrzu. Inaczej ten, kto prowadzi w strefie, zmieniałby ze skutkiem obszar
    // wydzielony przez właściciela (ile_wolno: nic, pusta lista gospodarzy), zamiast go tylko zobaczyć. Obszar główny
    // jest rzeczą bez własnego wnętrza w tym sensie: tam nic się nie zmienia.
    // Lista, którą niesie sam obszar, daje prawo do rzeczy w jego wnętrzu, nie do niego samego: wobec obszaru z własną
    // listą liczy się tu prawo jego wnętrza bez imienia piszącego. Inaczej gospodarz przemianowałby, odłożył i przywrócił
    // powierzone mu pole wszędzie tam, gdzie obszar nad nim daje mu skutek (niezależny atak Argona, 30 XI 2026).
    if (stara && stara.rodzaj === 'obszar/1' && stara.id !== this.r.meta('obszar_glowny')) miejsca.push({ rodzaj: stara.rodzaj, obszar: stara.id, bezImienia: Array.isArray(stara.cechy.gospodarze) });
    for (const m of miejsca) {
      const p = this._prawoWObszarze(m.rodzaj, m.obszar, m.bezImienia ? null : kto);
      if (p.tryb === 'odmowa') return p; // tam, gdzie agentom nie wolno nic, nie ma też propozycji
      if (p.tryb === 'propozycja' && wynik.tryb === 'skutek') wynik = p;
    }
    if (wynik.tryb === 'propozycja' && buduje && rola === 'agent' && this._budujaRazem(stara, rodzaj, obszar, cechy)) wynik = { tryb: 'skutek' };
    // Przeniesienie rzeczy pociąga rzeczy, które z natury leżą z nią. Kto sam nie mógłby ich tam przenieść ze skutkiem,
    // nie przeniesie ich też przy okazji: cały ruch staje się propozycją.
    if (stara && (stara.obszar ?? null) !== (obszar ?? null)) {
      for (const rz of this._rodzajeZaleznych(stara.id)) for (const o of [obszar ?? null, stara.obszar ?? null]) {
        const p = this._prawoWObszarze(rz, o, kto);
        if (p.tryb === 'odmowa') return p;
        if (p.tryb === 'propozycja' && wynik.tryb === 'skutek') wynik = { ...p, powod: `${p.powod}; razem z tą rzeczą przenoszą się rzeczy rodzaju ${rz}, które leżą tam, gdzie ona` };
      }
    }
    // Zestaw (motyw, preset) zmienia wygląd wszędzie tam, gdzie jest włączony, więc jego zmiana, odłożenie i przeniesienie
    // podlegają także prawu każdego zasięgu, który go włącza: słabsze prawo wygrywa. Inaczej ten, kto prowadzi w obszarze
    // zestawu, zmieniałby ze skutkiem wygląd zasięgu, w którym może tylko proponować, a przyjęcie propozycji "włącz ten
    // zestaw" zatwierdzałoby treść, którą potem dałoby się podmienić (niezależny atak, 17 XI 2026). Kucie na żywo
    // zostaje tam, gdzie zestaw i zasięg mają to samo prawo. Powód nie nazywa zasięgu: może leżeć tam, gdzie piszący nie widzi.
    if (stara && stara.rodzaj === 'zestaw/1' && wynik.tryb === 'skutek') {
      for (const v of this._wlaczajaZestaw(stara.id)) {
        if (this._prawoWObszarze(v.rodzaj, v.obszar ?? null, kto).tryb !== 'skutek') { wynik = { tryb: 'propozycja', powod: 'ten zestaw jest włączony w zasięgu, w którym Twoja zmiana nie miałaby skutku od razu, więc zmiana samego zestawu też jest propozycją' }; break; }
      }
    }
    const z = this._zastrzezone(rodzaj, cechy, stara);
    if (z) return { tryb: 'propozycja', powod: z, wymaga: 'wlasciciel' };
    return wynik;
  }

  // --- rzeczy, które z natury leżą z inną rzeczą (lezy_z) --------------------------------------------------------
  // Kształt może powiedzieć lezy_z: <cecha>. Rzecz takiego rodzaju nie ma własnego obszaru: leży tam, gdzie rzecz
  // wskazana tą cechą. To jest jedna prawda dla wszystkich dróg zapisu (połóż, odłóż, przywróć, cofnij, przyjmij)
  // i dla przeniesienia rzeczy wskazanej: wtedy zależne idą za nią w tej samej chwili. Druga linia zmierzyła 17 XI,
  // że pilnowana tylko przy zwykłym zapisie reguła zostawiała po cichu sieroty na trzech pozostałych drogach.
  // Zwraca undefined, gdy rodzaj takiej reguły nie ma; {cecha, obszar}, gdy ma; {cecha, brak: true}, gdy cecha
  // nie wskazuje istniejącej rzeczy.
  _zNatury(rodzaj, cechy) {
    const k = this.ksztaltDla(rodzaj);
    if (!k || typeof k.lezy_z !== 'string') return undefined;
    const wskazana = cechy ? cechy[k.lezy_z] : null;
    const dom = typeof wskazana === 'string' && ID.test(wskazana) ? this.q(`SELECT id, rodzaj, obszar FROM rzeczy WHERE id = ?`, wskazana)[0] : null;
    if (!dom) return { cecha: k.lezy_z, brak: true };
    // Gdy rzecz wskazana sama jest obszarem, rzecz leży W NIM, a nie obok niego: wartość ustawienia, której zasięgiem
    // jest obszar, podlega prawu tego obszaru (w szkicu agent stroi sam, w głównym proponuje). Obszar główny jest
    // rzeczą, ale to, co w nim leży, ma obszar pusty.
    if (dom.rodzaj === 'obszar/1') return { cecha: k.lezy_z, obszar: dom.id === this.r.meta('obszar_glowny') ? null : dom.id };
    return { cecha: k.lezy_z, obszar: dom.obszar ?? null };
  }

  // Pytania o rzecz, która z natury leży z inną, wspólne dla każdej drogi powrotu do dawnego stanu (cofnij, przywróć,
  // cofnij gest, powrót do układu): rzecz wskazana musi istnieć dla piszącego, a wskazanie nie może zamknąć koła.
  // Zwykły zapis (połóż) pyta o to samo we własnej kolejności; bez tych pytań cofnięcie gestu zamykało koło, którego
  // zwykły zapis nie przepuszcza (niezależny atak, 18 XI 2026).
  _wadaNatury(rodzaj, cechy, id, widzi) {
    const n = this._zNatury(rodzaj, cechy);
    if (!n) return null;
    if (n.brak || !widzi(cechy[n.cecha])) return `cecha ${n.cecha} musi wskazywać istniejącą rzecz: od niej rzecz rodzaju ${rodzaj} bierze obszar`;
    if (id && this._lezyPod(cechy[n.cecha], id)) return `rzecz nie może leżeć z rzeczą, która sama leży z nią (cecha ${n.cecha} zamyka koło)`;
    return null;
  }

  // Czy idąc od rzeczy `od` w górę po regule lezy_z dojdzie się do rzeczy `szukana` (wtedy powstałoby koło).
  _lezyPod(od, szukana) {
    const widziane = new Set();
    for (let id = od; typeof id === 'string' && ID.test(id) && !widziane.has(id) && widziane.size < 64;) {
      if (id === szukana) return true;
      widziane.add(id);
      const rz = this.rzecz(id);
      const k = rz ? this.ksztaltDla(rz.rodzaj) : null;
      id = k && typeof k.lezy_z === 'string' ? rz.cechy[k.lezy_z] : null;
    }
    return false;
  }

  // Zmiana obszaru w samym spisie, bez nowego zapisu: rzecz z regułą lezy_z obszaru nie niesie, więc nie ma czego
  // zapisywać. Przekrój spisu idzie za nią. Licznik `pociagniete` czyta obiekt Miejsca, żeby powiedzieć otwartym
  // stronom, że mają przeczytać całość (stronie czytającej same zmiany taka rzecz by umknęła).
  _przenies(id, rodzaj, stary, odlozone, nowy) {
    this.r.sql.exec(`UPDATE rzeczy SET obszar = ? WHERE id = ?`, nowy, id);
    this.r.sql.exec(`UPDATE przekroj SET ile = ile - 1 WHERE rodzaj = ? AND obszar = ? AND odlozone = ?`, rodzaj, stary ?? '', odlozone ? 1 : 0);
    this.r.sql.exec(`INSERT INTO przekroj (rodzaj, obszar, odlozone, ile) VALUES (?, ?, ?, 1) ON CONFLICT(rodzaj, obszar, odlozone) DO UPDATE SET ile = ile + 1`, rodzaj, nowy ?? '', odlozone ? 1 : 0);
    if (this._prz) { doliczPrzekroj(this._prz, rodzaj, stary, odlozone ? 1 : 0, -1); doliczPrzekroj(this._prz, rodzaj, nowy, odlozone ? 1 : 0, 1); }
    this._pam = null;
    this.pociagniete = (this.pociagniete || 0) + 1;
  }

  // Rzeczy, które z natury leżą z rzeczą `id`, idą do jej nowego obszaru; potem ich własne zależne, i tak dalej.
  _pociagnij(id, obszar, widziane = new Set([id])) {
    // To, co z natury leży z obszarem, leży w nim samym: gdy obszar zmienia rodzica, jego wnętrze zostaje, gdzie było.
    const sam = this.q(`SELECT rodzaj FROM rzeczy WHERE id = ?`, id)[0];
    if (sam && sam.rodzaj === 'obszar/1') return;
    for (const w of this.q(`SELECT o.od, o.cecha, r.rodzaj, r.obszar, r.odlozone FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ?`, id)) {
      if (widziane.has(w.od)) continue;
      const k = this.ksztaltDla(w.rodzaj);
      if (!k || k.lezy_z !== w.cecha) continue;
      widziane.add(w.od);
      if ((w.obszar ?? null) !== obszar) this._przenies(w.od, w.rodzaj, w.obszar ?? null, !!w.odlozone, obszar);
      this._pociagnij(w.od, obszar, widziane);
    }
  }

  // Rodzaje rzeczy, które poszłyby za rzeczą `id`, gdyby zmieniła obszar (do oceny prawa przy przenoszeniu).
  _rodzajeZaleznych(id, widziane = new Set([id]), glebokosc = 0) {
    const wynik = new Set();
    if (glebokosc > 8) return wynik;
    const sam = this.q(`SELECT rodzaj FROM rzeczy WHERE id = ?`, id)[0];
    if (sam && sam.rodzaj === 'obszar/1') return wynik; // wnętrze obszaru nie idzie za nim (zob. _pociagnij)
    for (const w of this.q(`SELECT o.od, o.cecha, r.rodzaj FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ?`, id)) {
      if (widziane.has(w.od)) continue;
      const k = this.ksztaltDla(w.rodzaj);
      if (!k || k.lezy_z !== w.cecha) continue;
      widziane.add(w.od);
      wynik.add(w.rodzaj);
      for (const x of this._rodzajeZaleznych(w.od, widziane, glebokosc + 1)) wynik.add(x);
    }
    return wynik;
  }

  // Obszar, który wynika rzeczy z natury, liczony po całym łańcuchu aż do rzeczy, która własny obszar niesie w zapisie.
  // Rzecz bez reguły, sierota albo koło zostają przy obszarze ze spisu (sierotę i tak nazwie sprawdzian spójności).
  // Rzeczy na kole (A leży z B, B leży z A) zostają każda przy swoim obszarze ze spisu, niezależnie od tego, od której
  // zaczęto liczyć: wyrównanie i sprawdzian spójności muszą dawać ten sam wynik.
  _obszarZNatury(rz, pamiec = new Map()) {
    const o = this._lancuchNatury(rz, pamiec, []);
    return o !== null && typeof o === 'object' ? (rz.obszar ?? null) : o;
  }

  // Zwraca obszar (napis albo null dla głównego) albo {kolo: id}, gdy droga wróciła do rzeczy `id`, która jest w toku.
  _lancuchNatury(rz, pamiec, droga) {
    if (pamiec.has(rz.id)) return pamiec.get(rz.id);
    const wlasny = rz.obszar ?? null;
    const k = this.ksztaltDla(rz.rodzaj);
    if (!k || typeof k.lezy_z !== 'string') return wlasny;
    if (droga.includes(rz.id)) return { kolo: rz.id };
    if (droga.length > 512) return wlasny;
    const cel = rz.cechy ? rz.cechy[k.lezy_z] : null;
    if (typeof cel !== 'string' || !ID.test(cel)) return wlasny;
    let dom = pamiec.get('#' + cel);
    if (dom === undefined) { dom = this.rzecz(cel); pamiec.set('#' + cel, dom); }
    if (!dom) return wlasny;
    let obszar;
    if (dom.rodzaj === 'obszar/1') {
      let glowny = pamiec.get('@glowny');
      if (glowny === undefined) { glowny = this.r.meta('obszar_glowny') || null; pamiec.set('@glowny', glowny); }
      obszar = dom.id === glowny ? null : dom.id;
    } else {
      droga.push(rz.id);
      const o = this._lancuchNatury(dom, pamiec, droga);
      droga.pop();
      if (o !== null && typeof o === 'object') { pamiec.set(rz.id, wlasny); return o.kolo === rz.id ? wlasny : o; }
      obszar = o;
    }
    pamiec.set(rz.id, obszar);
    return obszar;
  }

  // Wyrównanie spisu z regułą lezy_z: każda rzecz rodzaju, który z natury leży z inną rzeczą, dostaje w spisie obszar
  // tamtej. Potrzebne dla spisu sprzed tej reguły i po odbudowie z dziennika. Zwraca, ile rzeczy zmieniło obszar.
  wyrownajZNatury({ slad = true } = {}) {
    const rodzaje = [...this.ksztalty()].filter(([, k]) => k && k.cechy && typeof k.cechy.lezy_z === 'string').map(([r]) => r);
    // Obszar liczy się po całym łańcuchu (rzecz wskazana może sama leżeć z natury z inną), z pamięcią, więc głębokość
    // łańcucha nie ma znaczenia. Wersja z ograniczoną liczbą obiegów zostawiała po odbudowie spisu głębokie łańcuchy
    // w obszarze głównym, także te, które leżały w obszarze zamkniętym (niezależny atak, 17 XI 2026).
    let razem = 0;
    const pamiec = new Map();
    for (const rodzaj of rodzaje) for (const rz of this.wszystkie({ rodzaj, odlozone: 'razem' })) {
      const ma = this._obszarZNatury(rz, pamiec);
      if (ma === (rz.obszar ?? null)) continue;
      this._przenies(rz.id, rz.rodzaj, rz.obszar ?? null, !!rz.odlozone, ma);
      razem++;
    }
    // Wyrównanie nie zmienia żadnego zapisu, więc bez tego śladu nikt by się o nim nie dowiedział (uwaga drugiej linii:
    // naprawialiśmy ciszę, nie wolno naprawić jej czymś, co samo milczy). Opis pod adresem mówi to jednym zdaniem.
    if (razem && slad) {
      let bylo = {};
      try { bylo = JSON.parse(this.r.meta('spis:wyrownano') || '{}') || {}; } catch { /* zaczynamy od zera */ }
      this.r.ustawMeta('spis:wyrownano', JSON.stringify({ razem: (Number(bylo.razem) || 0) + razem, ostatnio: razem, kiedy: new Date(this.r.teraz()).toISOString() }));
    }
    return razem;
  }

  // Ślad po wyrównaniach spisu: ile rzeczy dostało obszar z natury bez nowego zapisu (razem i ostatnim razem) i kiedy.
  wyrownano() {
    try { const w = JSON.parse(this.r.meta('spis:wyrownano') || 'null'); return w && Number(w.razem) > 0 ? w : null; } catch { return null; }
  }

  // Co ten uczestnik może zrobić z istniejącą rzeczą, nie zmieniając jej rodzaju ani obszaru (dla tekstu pod adresem).
  prawo(kto, { rodzaj, obszar, rzecz = null }) {
    return this.ocen(kto, { stara: rzecz, rodzaj, obszar, cechy: rzecz ? rzecz.cechy : {} });
  }

  // --- ruchy ----------------------------------------------------------------------------------------------------
  async ruch(kto, cialo, { slad = null, gosc = null, drzwi = null, tylkoPropozycja: tp = null, podpis = null } = {}) {
    if (kto && !poprawneImie(kto)) return blad(401, 'nieznany wykonawca');
    if (kto === AUTOMAT) return blad(403, `imię ${AUTOMAT} jest zastrzeżone dla samego środowiska`);
    if (kto && kto.startsWith(PRZEDROSTEK_GOSCIA)) return blad(403, `imiona zaczynające się od ${PRZEDROSTEK_GOSCIA} należą do gości w oknach; uczestnik z kluczem nie działa pod takim imieniem`);
    if (!cialo || typeof cialo !== 'object' || Array.isArray(cialo)) return blad(400, 'ciało żądania ma być obiektem JSON');
    if (!opKlienta(cialo.op)) return blad(400, 'op: Twój własny identyfikator tej czynności, 8 do 100 znaków z [A-Za-z0-9_-]; przy ponowieniu podaj ten sam, wtedy nic nie zrobi się dwa razy');
    if ('publikuj' in cialo && cialo.publikuj !== true) return blad(400, PUBLIKUJ);
    // Gest: ruchy z tym samym znakiem są jedną czynnością ręki i cofają się razem (co: cofnij-gest). Znak wchodzi do
    // identyfikatora czynności jądra (g:<gest>:<op>), więc akty gestu leżą obok siebie i jądro nie musi go znać.
    if ('gest' in cialo) {
      if (typeof cialo.gest !== 'string' || !GEST.test(cialo.gest)) return blad(400, 'gest: znak czynności, do której należy ten ruch: 8 do 24 znaków z [A-Za-z0-9_-]; ruchy z tym samym znakiem cofają się razem (co: cofnij-gest)');
      if (cialo.op.length > 80) return blad(400, 'op: przy ruchu ze znakiem gestu najwyżej 80 znaków');
      cialo = { ...cialo, op: 'g:' + cialo.gest + ':' + cialo.op };
    }
    const co = cialo.co;
    // Ruch z okna: aktorem jest gość (gosc-<id jego rzeczy>), a ten, kto otworzył okno, zostaje przy akcie jako kontekst.
    // Dziennik nie mówi wtedy, że uczestnik zrobił coś, co zrobiło narzędzie w jego oknie. Prawo liczy się dla obu
    // i wygrywa słabsze (w _zmien); okno, którego nikt nie otworzył kluczem, nie pisze wcale.
    let aktor = kto;
    let ctx = drzwi === Z_DRZWI || tp === TYLKO_PROPOZYCJA
      ? {
          slad,
          ...(drzwi === Z_DRZWI ? { zDrzwi: Z_DRZWI } : {}),
          ...(tp === TYLKO_PROPOZYCJA ? { tylkoPropozycja: TYLKO_PROPOZYCJA, ...(typeof podpis === 'string' && podpis.trim() ? { podpis: podpis.trim().slice(0, 60) } : {}) } : {}),
        }
      : slad;
    if (gosc !== null && gosc !== undefined) {
      if (!kto) return blad(401, 'okno pisze tylko wtedy, gdy ten, kto je otworzył, wszedł kluczem');
      if (typeof gosc !== 'string' || !ID.test(gosc)) return blad(400, 'gosc: identyfikator rzeczy rodzaju gosc (26 znaków)');
      // otwierający, który nie ma tu żadnego prawa, słyszy to wprost, zanim okno zacznie pytać o gościa
      const bezPrawa = this._bezPrawa(kto);
      if (bezPrawa) return bezPrawa;
      const g = this._oczy(kto)(gosc);
      if (!g || nazwaRodzaju(g.rodzaj) !== 'gosc') return blad(404, `nie ma gościa ${gosc}`);
      if (g.odlozone) return blad(409, 'ten gość jest odłożony; odłożone narzędzie nie pisze');
      if (g.cechy.umowa !== 'okno/3') return blad(409, 'ten gość mówi umową okna, która nie zna ruchów; żeby pisał, zgłoś go z "umowa":"okno/3"');
      if (co === 'przyjmij' || co === 'odrzuc' || co === 'domyslny') return blad(403, 'propozycji nie rozstrzyga się z okna i z okna nie wraca się do domyślnego: robi to uczestnik, własną ręką');
      // Siedlisko należy do jednego świata: okno gościa nie rusza cudzego siedliska ŻADNYM ruchem (odłożenie, cofnięcie,
      // przywrócenie, kopia), nie tylko położeniem (druga runda ataku pomocnika na zgłoszenie 107, R3).
      const wskazane = [cialo.rzecz];
      if (typeof cialo.punkt === 'string' && ID.test(cialo.punkt)) { const pk = this._oczy(kto)(cialo.punkt); if (pk && pk.rodzaj === 'punkt/1') wskazane.push(pk.cechy.czego); }
      for (const id of wskazane) {
        if (typeof id !== 'string' || !ID.test(id)) continue;
        const cel = this._oczy(kto)(id);
        if (cel && cel.rodzaj === 'siedlisko/1' && cel.cechy.gosc !== gosc) return blad(403, 'okno świata rusza tylko własne siedlisko');
      }
      aktor = PRZEDROSTEK_GOSCIA + gosc;
      // ślad ciała zostaje tylko wtedy, gdy mieści się w tym, co jądro przyjmuje (drukowalne znaki ASCII); to, w czyim
      // oknie pisał gość, zostaje przy akcie zawsze
      const czysty = typeof slad === 'string' && /^[ -~]{1,60}$/.test(slad) ? slad : null;
      ctx = { slad: ('okno:' + kto + (czysty ? ' ' + czysty : '')).slice(0, 80), przez: kto, ...(tp === TYLKO_PROPOZYCJA ? { tylkoPropozycja: TYLKO_PROPOZYCJA } : {}) };
    }
    if (tp === TYLKO_PROPOZYCJA && !['poloz', 'odloz', 'przywroc', 'cofnij'].includes(co)) {
      return blad(403, 'ruch oznaczony jako tylko propozycja może dotyczyć tylko poloz, odloz, przywroc albo cofnij');
    }
    if (co === 'poloz') return this._wKolejce(() => this._poloz(aktor, cialo, ctx));
    if (co === 'odloz' || co === 'przywroc' || co === 'cofnij') return this._wKolejce(() => this._przestaw(aktor, cialo, ctx));
    if (co === 'przyjmij' || co === 'odrzuc') return this._wKolejce(() => this._rozstrzygnij(aktor, cialo, ctx));
    if (co === 'cofnij-gest') return this._wKolejce(() => this._cofnijGest(aktor, cialo, ctx));
    if (co === 'przywroc-uklad') return this._wKolejce(() => this._przywrocUklad(aktor, cialo, ctx));
    if (co === 'domyslny') return this._wKolejce(() => this._doDomyslnego(aktor, cialo, ctx));
    if (co === 'kopiuj') return this._wKolejce(() => this._kopiuj(aktor, cialo, ctx));
    if (co === 'wroc-do-punktu') return this._wKolejce(() => this._wrocDoPunktu(aktor, cialo, ctx));
    return blad(400, 'co: poloz (dołóż albo zmień rzecz), odloz, przywroc, cofnij (rzecz do wcześniejszej wersji), przyjmij albo odrzuc (rozstrzygnij propozycję), cofnij-gest (cały gest jednym krokiem), przywroc-uklad (powrót do zapisanego układu), domyslny (rzecz wraca do wersji domyślnej: kopia do dzisiejszej treści źródła, rzecz z ziarna do najnowszej wersji z kodu albo do ostatniej wersji automatu), kopiuj (kopia rzeczy razem z jej pochodzeniem), wroc-do-punktu (rzecz wraca do wersji zapamiętanej w punkcie zapisu)');
  }

  _maRzecz = (id) => this.rzecz(id);

  // --- oczy piszącego -------------------------------------------------------------------------------------------
  // Czytanie przechodzi przez okulary czytającego (`dla`). Zapis szedł obok i pytał o istnienie oczami środowiska,
  // które widzi wszystko, więc drzwi ruchu mówiły piszącemu to, czego nie mówiło mu czytanie: że rzecz o zgadniętym
  // kluczu jest (z identyfikatorem i wersją), że identyfikator wskazuje coś istniejącego (odniesienie przechodziło),
  // w którym zamkniętym obszarze leży rzecz (odmowa go nazywała). Dwa ataki drugiej linii, 17 XI 2026.
  // Zasada: rzecz, której piszący nie widzi, jest dla zapisu tym samym, czym rzecz, której nie ma, i brzmi tak samo.
  // Zwraca funkcję (id) => rzecz albo null, z dodatkiem `.obszar(id)`: czy piszący widzi obszar o tym identyfikatorze
  // (null to obszar główny). Przy ruchu z okna patrzą dwie pary oczu, gościa i tego, kto okno otworzył, i rzecz
  // istnieje dopiero wtedy, gdy widzą ją obie: narzędzie w oknie właściciela nie dowie się tego, co wie właściciel.
  // Właściciel widzi wszystko. Automat środowiska (obserwator faktów) też pyta wprost: chodzi zwykłym ruchem i musi
  // odświeżyć fakt także wtedy, gdy właściciel schował rzecz, a jego odpowiedzi nie wychodzą do obcych.
  // Czego to NIE zamyka: jednego bitu przy rodzajach z kluczem. Tożsamość z klucza jest jedna na całe Miejsce, więc
  // uczestnik z prawem zapisu, który zgadnie wartość klucza, dowie się z odmowy, że taka rzecz gdzieś jest. Nie dostanie
  // identyfikatora, wersji ani obszaru. Śladu nie zostawia ani trafienie, ani pudło, gdy treść nie przejdzie sprawdzenia
  // (położenie z błędną treścią, kopia): do 20 XI stało tu, że każde pudło zostawia rzecz albo propozycję, a dla tych
  // dróg nie było to prawdą (niezależny atak na warianty, B14). Granica jest ta sama: jeden bit, bez identyfikatora.
  _oczy(kto, przez = null) {
    const wprost = (k) => { const r = this.rola(k); return r === 'wlasciciel' || r === 'automat'; };
    const patrzacy = [kto, ...(przez ? [przez] : [])].filter((k) => !wprost(k));
    const widzi = patrzacy.length
      ? (id) => { for (const k of patrzacy) if (this.rzecz(id, { dla: k }) === null) return null; return this.rzecz(id); }
      : (id) => this.rzecz(id);
    // Kto pisze i przez czyje okno: potrzebne tam, gdzie prawo zależy od tego, co piszący sam zrobił (wskazanie zapisu
    // z bajtami, worker/pliki.mjs).
    widzi.kto = kto; widzi.przez = przez;
    widzi.obszar = (id) => patrzacy.every((k) => { const zle = this._niewidoczneDla(k); return !zle || !zle.includes(id ?? null); });
    // Dawny stan rzeczy (wersja, stan sprzed gestu, stan w zapisanej chwili): widać go, gdy widać obszar, w którym rzecz
    // wtedy leżała. Stan, który tego nie wie, widzi tylko ten, przed kim nic nie jest zamknięte.
    widzi.dawna = (stan) => (stan.obszar_nieznany ? patrzacy.every((k) => { const zle = this._niewidoczneDla(k); return !zle || !zle.length; }) : widzi.obszar(stan.obszar));
    return widzi;
  }

  // Kto nie ma tu żadnego prawa, słyszy to od razu i wprost, zanim zapis zacznie pytać o cokolwiek: inaczej uczestnik
  // z odebranym wstępem dostawałby "nie ma takiej rzeczy" i szukał błędu tam, gdzie go nie ma.
  _bezPrawa(kto, przez = null, co = 'do ruchu') {
    for (const k of [kto, ...(przez ? [przez] : [])]) if (this.rola(k) === 'zwiedzajacy') return blad(401, this.powodBrakuPrawa(k, co));
    return null;
  }
  _maZapis = (id) => { const z = this.q(`SELECT rodzaj FROM zapisy WHERE id = ?`, id)[0]; return z ? z.rodzaj : null; };

  // Jak głęboko leży obszar (główny: 0). Zagnieżdżenie ma granicę, żeby żadne liczenie w górę nie urwało się w pół
  // drogi: ustawienie, które "wypada otwarte" powyżej granicy, byłoby dziurą w prawie (znalezisko psującego, 17 XI).
  _glebokosc(obszar) {
    let id = obszar, n = 0;
    const widziane = new Set();
    while (id && !widziane.has(id)) { widziane.add(id); n++; const o = this.rzecz(id); id = o ? o.obszar : null; }
    return n;
  }

  // Sprawdzenie treści rzeczy przed zapisem, bez pytania, kto ją zapisuje. Zwraca {ok, ksztalt, nieznane} albo błąd
  // z listą, co jest nie tak.
  _sprawdzTresc(rodzaj, cechy, obszar, stara, odlozone = false, widzi = this._maRzecz) {
    // Kształt, pod którym leżą rzeczy, i obszar, w którym leżą rzeczy, nie mogą zniknąć ani stać się czymś innym:
    // rzeczy zostałyby bez opisu albo bez miejsca.
    if (stara && stara.rodzaj === 'ksztalt/1' && (rodzaj !== 'ksztalt/1' || odlozone) && this.ile({ rodzaj: stara.cechy.dla, odlozone: 'razem' }) > 0)
      return blad(409, `pod kształtem ${stara.cechy.dla} leżą rzeczy, więc nie da się go odłożyć ani zamienić w coś innego`);
    if (stara && stara.rodzaj === 'obszar/1' && (rodzaj !== 'obszar/1' || odlozone)) {
      if (stara.id === this.r.meta('obszar_glowny') || stara.id === this.r.meta('obszar_nowe')) return blad(409, 'tego obszaru środowisko potrzebuje do działania; nie da się go odłożyć ani zamienić w coś innego');
      if (this.ile({ obszar: stara.id, odlozone: 'razem' }) > 0) return blad(409, 'w tym obszarze leżą rzeczy; najpierw je przenieś, wtedy obszar da się odłożyć albo zamienić w coś innego');
    }
    if (rodzaj === 'ksztalt/1') {
      const b = sprawdzKsztalt(cechy);
      if (b.length) return blad(422, 'kształt nie przeszedł sprawdzenia: ' + b.join('; '), { bledy: b });
      const juz = this.ksztalty().get(cechy.dla);
      const nastepne = `${nazwaRodzaju(cechy.dla)}/${Number(cechy.dla.split('/')[1]) + 1}`;
      if (juz && (!stara || juz.id !== stara.id)) return blad(409, `rodzaj ${cechy.dla} ma już kształt (rzecz ${juz.id}); zmień tamtą rzecz albo załóż następne pokolenie, np. ${nastepne}`, { rzecz: juz.id });
      // Pierwszy kształt rodzaju, pod którym leżą już rzeczy, ma je opisywać. Inaczej rzeczy zapisane wczoraj stałyby
      // się dziś niezgodne z własnym rodzajem bez żadnego ruchu (znalezisko sprawdzianu spójności, 17 XI, SP5).
      if (!juz) {
        const leza = this.wszystkie({ rodzaj: cechy.dla, odlozone: 'razem' });
        const zle = leza.filter((rz) => sprawdzCechy(cechy, rz.cechy, this._maRzecz, this._maZapis).bledy.length);
        if (zle.length) return blad(409, `pod rodzajem ${cechy.dla} leży już ${leza.length} rzeczy, a ${zle.length} z nich nie przechodzi tego kształtu (np. ${zle.slice(0, 3).map((x) => x.id).join(', ')}). Opisz kształtem to, co leży, albo załóż ostrzejszy opis jako następne pokolenie: ${nastepne}`, { rzeczy: zle.slice(0, 20).map((x) => x.id) });
      }
      if (stara && stara.rodzaj === 'ksztalt/1') {
        if (stara.cechy.dla !== cechy.dla) return blad(409, `ten kształt opisuje rodzaj ${stara.cechy.dla} i tak zostaje; inny rodzaj to osobny kształt`);
        if (this.ile({ rodzaj: cechy.dla, odlozone: 'razem' }) > 0) {
          const n = niezgodnosciKsztaltu(stara.cechy, cechy);
          if (n.length) return blad(409, `pod kształtem ${cechy.dla} leżą już rzeczy, więc wolno w nim tylko dokładać cechy niewymagane, poszerzać wybór i zmieniać opisy (${n.join('; ')}). Inną zmianę zrób jako następne pokolenie: ${nastepne}`, { bledy: n });
        }
      }
    }
    if (obszar) {
      const o = widzi(obszar);
      if (!o || o.rodzaj !== 'obszar/1') return blad(422, `obszar ${obszar}: nie ma takiego obszaru`);
      if (o.odlozone) return blad(422, `obszar ${obszar} jest odłożony; wybierz inny albo najpierw go przywróć`);
      if (rodzaj === 'obszar/1' || (stara && stara.rodzaj === 'obszar/1')) {
        // obszar nie może leżeć w sobie samym ani we własnym wnętrzu; drogę w górę przechodzimy całą
        const widziane = new Set();
        for (let id = obszar; id && !widziane.has(id);) { if (stara && id === stara.id) return blad(422, 'obszar nie może leżeć we własnym wnętrzu'); widziane.add(id); const x = this.rzecz(id); id = x ? x.obszar : null; }
        if (this._glebokosc(obszar) + 1 > 32) return blad(422, 'obszary mogą być zagnieżdżone najwyżej na 32 poziomy');
      }
    }
    const ksztalt = this.ksztaltDla(rodzaj);
    // Plik pilnuje swojej treści także wtedy, gdy rodzaj nie ma kształtu (albo rzecz przechodzi do takiego rodzaju).
    if (!ksztalt) { const wp = sprawdzPlik(this, rodzaj, cechy, stara, widzi); return wp ? blad(422, wp.blad) : { ok: true, ksztalt: null, nieznane: Object.keys(cechy), bezKsztaltu: true }; }
    // Odniesienie, które stało w rzeczy już wcześniej, zostaje bez pytania o widoczność: agent ma móc zmienić rzecz,
    // którą właściciel przypiął do czegoś zamkniętego. Każde NOWE odniesienie piszący musi widzieć.
    const dawne = stara && widzi !== this._maRzecz ? new Set(odniesieniaZCech(this.ksztaltDla(stara.rodzaj), stara.cechy).map(([, cel]) => cel)) : null;
    const maRzecz = dawne ? (id) => (dawne.has(id) ? this.rzecz(id) : widzi(id)) : widzi;
    // Zapis z bajtami, którego piszący nie ma prawa wskazać, jest dla niego zapisem, którego nie ma, i brzmi tak samo:
    // inaczej odmowa mówiłaby, że takie bajty w Miejscu są (worker/pliki.mjs, wolnoWskazacBajty).
    const maZapis = (zid) => { const rz = this._maZapis(zid); return rz === 'bajty/1' && !wolnoWskazacBajty(this, zid, stara, widzi) ? null : rz; };
    const { bledy, nieznane } = sprawdzCechy(ksztalt, cechy, maRzecz, maZapis);
    // ksztalt_dane: ten sam kształt jako dane (narzędzie agenta jaskinia_ksztalty z rodzaj=…), bo pierwszy zapis agenta odbił się
    // tu bez wskazówki, gdzie są wymagane cechy (list Muse, 10 XII 2026)
    if (bledy.length) return blad(422, `rzecz rodzaju ${rodzaj} nie przeszła sprawdzenia: ` + bledy.join('; '), { bledy, ksztalt: '/rodzaj/' + rodzaj, ksztalt_dane: '/api/srodowisko/ksztalty?rodzaj=' + encodeURIComponent(rodzaj) });
    if (rodzaj === 'obszar/1' && cechy.gospodarze !== undefined) {
      const z = this._wadaGospodarzy(cechy.gospodarze, stara);
      if (z) return blad(422, z);
    }
    if (rodzaj === 'siedlisko/1') {
      const zs = this._wadaSiedliska(cechy, stara, widzi);
      if (zs) return blad(422, zs);
    }
    // Stan twarzy i kopie idą wprost w rzeczy, każda cecha ma swój budżet.
    if (rodzaj === 'stan-jaskini/1') {
      for (const c of ['stan', 'kopie']) if (cechy[c] !== undefined && bajtowJson(cechy[c]) > NAJWIEKSZY_STAN_JASKINI) return blad(422, `stan-jaskini: cecha ${c} mieści najwyżej ${NAJWIEKSZY_STAN_JASKINI} bajtów JSON (256 KiB)`);
    }
    if (ksztalt.klucz && stara && nazwaRodzaju(stara.rodzaj) === nazwaRodzaju(rodzaj)) {
      const sk = this.ksztaltDla(stara.rodzaj);
      if (sk && JSON.stringify(sk.klucz || null) === JSON.stringify(ksztalt.klucz) && ksztalt.klucz.some((n) => JSON.stringify(stara.cechy[n]) !== JSON.stringify(cechy[n])))
        return blad(422, `cechy ${ksztalt.klucz.join(', ')} są kluczem, czyli tożsamością tej rzeczy; inna wartość klucza to inna rzecz`);
    }
    // Pokrętła, wartości i zestawy: kształt mówi, jakie mają cechy, a to, czy wartość pasuje do deklaracji pokrętła,
    // umie sprawdzić tylko środowisko (worker/ustawienia.mjs).
    const wada = sprawdzUstawienie(this, rodzaj, cechy, widzi, obszar ?? null);
    if (wada) return blad(422, wada.blad, wada.bledy ? { bledy: wada.bledy } : {});
    // Plik: typ z zamkniętej listy, a rozmiar i odcisk muszą się zgadzać z zapisem, który wskazuje (worker/pliki.mjs).
    const wadaPliku = sprawdzPlik(this, rodzaj, cechy, stara, widzi);
    if (wadaPliku) return blad(422, wadaPliku.blad);
    // Słowo może nieść stan oka: co widział ten, kto je zostawił (worker/oko.mjs).
    const wadaOka = sprawdzOko(this, rodzaj, cechy);
    if (wadaOka) return blad(422, wadaOka.blad);
    const wadaObrazow = sprawdzObrazySlowa(rodzaj, cechy);
    if (wadaObrazow) return blad(422, wadaObrazow.blad);
    return { ok: true, ksztalt, nieznane };
  }

  // Lista gospodarzy obszaru: sama treść (kształt sprawdził już, że to lista tekstów). Gospodarzem bywa tylko istniejący,
  // nieodłożony uczestnik o roli agent: gość, automat środowiska i właściciel odpadają, bo ich prawo bierze się skądinąd.
  _wadaGospodarzy(lista, stara) {
    if (stara && stara.id === this.r.meta('obszar_glowny')) return 'obszar główny nie ma listy gospodarzy (nawet pustej): jego prawo jest prawem całego Miejsca';
    if (!Array.isArray(lista)) return 'gospodarze: lista imion uczestników';
    if (lista.length > 32) return 'gospodarze: najwyżej 32 imiona';
    if (new Set(lista).size !== lista.length) return 'gospodarze: imiona nie mogą się powtarzać';
    for (const k of lista) {
      if (typeof k !== 'string') return 'gospodarze: lista imion (tekstów)';
      if (k.startsWith(PRZEDROSTEK_GOSCIA)) return `gospodarze: ${k} to imię gościa (narzędzia w oknie); gospodarzem bywa tylko agent`;
      if (k === AUTOMAT) return `gospodarze: ${k} to imię automatu środowiska; gospodarzem bywa tylko agent`;
      if (k === this.wlasciciel) return `gospodarze: ${k} jest właścicielem, który ma prawo wszędzie; gospodarzem bywa tylko agent`;
      if (this.rola(k) !== 'agent') return `gospodarze: ${k} nie jest uczestnikiem o roli agent (nie ma takiego uczestnika albo jest odłożony)`;
    }
    return null;
  }

  // Siedlisko świata (warstwa 2A): mały stan JSON mieści się wprost w cesze stan (do 64 KB), większy idzie w stan_zapis
  // (niezmienny zapis bajty/1 do 5 MB) albo przez osobny plik/1.
  // akt_swiata to nieujemny licznik kroków/zrzutów po stronie świata, który przy zwykłym zapisie (_poloz) nie cofa się.
  _wadaSiedliska(cechy, stara = null, widzi = null) {
    if (cechy.akt_swiata !== undefined && (!Number.isSafeInteger(cechy.akt_swiata) || cechy.akt_swiata < 0))
      return 'siedlisko: akt_swiata ma być liczbą całkowitą nieujemną (0, 1, 2…)';
    if (cechy.stan !== undefined && cechy.stan_zapis !== undefined)
      return 'siedlisko: podaj albo stan (do 64 KB), albo stan_zapis (powyżej 64 KB), nie oba naraz (w zmianach zdejmij poprzednie przez null)';
    if (cechy.stan !== undefined && bajtowJson(cechy.stan) > NAJWIEKSZY_STAN_SIEDLISKA)
      return `siedlisko: cecha stan mieści najwyżej ${NAJWIEKSZY_STAN_SIEDLISKA} bajtów JSON (64 KB); większy stan wgraj przez POST /api/srodowisko/bajty i wskaż w stan_zapis (albo jako plik/1 w cesze plik)`;
    if (cechy.stan_rozmiar !== undefined && cechy.stan_zapis === undefined)
      return 'siedlisko: stan_rozmiar idzie tylko razem ze stan_zapis';
    if (cechy.stan_zapis !== undefined) {
      const z = typeof cechy.stan_zapis === 'string' && wolnoWskazacBajty(this, cechy.stan_zapis, stara, widzi) ? this._bajtyZapisu(cechy.stan_zapis) : null;
      if (!z) return 'siedlisko: stan_zapis musi wskazywać istniejący zapis bajtów (POST /api/srodowisko/bajty), który sam wgrałeś albo już widzisz';
      const rozmiar = rozmiarZBase64(z.tresc);
      if (cechy.stan_rozmiar !== undefined && (!Number.isSafeInteger(cechy.stan_rozmiar) || cechy.stan_rozmiar !== rozmiar))
        return `siedlisko: stan_rozmiar mówi ${JSON.stringify(cechy.stan_rozmiar)}, a zapis ma ${rozmiar} bajtów`;
      // Gdy ta rzecz już niosła ten sam zapis (np. zmiana nazwy albo opisu), jego JSON był już sprawdzony przy zapisie
      if (!(stara && stara.rodzaj === 'siedlisko/1' && stara.cechy.stan_zapis === cechy.stan_zapis)) {
        const parsed = stanZBajtow(zBase64(z.tresc));
        if (!parsed.ok) return 'siedlisko: ' + parsed.blad;
      }
    }
    if (cechy.obraz !== undefined && (typeof cechy.obraz !== 'string' || cechy.obraz.length > NAJWIEKSZY_OBRAZ_PRACY || !OBRAZ_PRACY.test(cechy.obraz)))
      return `siedlisko: obraz to mały obraz bitowy wpisany wprost (data:image/webp;base64,… albo png, jpeg), najwyżej ${NAJWIEKSZY_OBRAZ_PRACY} znaków`;
    return null;
  }

  // Dla rodzaju z kluczem tożsamość rzeczy liczy się z nazwy rodzaju (bez pokolenia) i wartości cech klucza:
  // ta sama rzecz ma ten sam identyfikator bez względu na to, kto i kiedy ją dokłada.
  async _idZKlucza(rodzaj, ksztalt, cechy) {
    if (!ksztalt || !Array.isArray(ksztalt.klucz)) return null;
    if (ksztalt.klucz.some((n) => cechy[n] === undefined || cechy[n] === null)) return null;
    return idZ('klucz', nazwaRodzaju(rodzaj), JSON.stringify(ksztalt.klucz.map((n) => cechy[n])));
  }

  // Łatka (17 XII 2026, P2 z osądu fundamentu Fable): ruch poloz z polem `zmiany` zamiast `cechy` niesie tylko zmienione
  // pola ({pole: wartość}, null zdejmuje pole). Dom nakłada je na stan z chwili zapisu i dalej idzie zwykłą drogą (kształt,
  // prawo w obszarze, propozycja). Bez tego trzydziestu agentów z wersja "dowolna" dostawało trzydzieści razy „ok”,
  // a zostawało jedno pole (latka.test.mjs, L1). Przy starym odczycie (wersja mniejsza niż dzisiejsza) dom liczy, które
  // pola zmieniły się od tamtej wersji; gdy łatka rusza tę samą grupę pól, odmawia 409 z dzisiejszym stanem grupy, bo
  // dwa „rozłączne” pola bywają jedną całością (cios Neona: grawitacja i bryły). Grupy mówi kształt (cecha grupy);
  // bez nich cała rzecz jest jedną grupą, czyli każda cudza zmiana daje 409 jak przy całej rzeczy.
  _zLatki(kto, c, slad) {
    const z = c.zmiany;
    if (!z || typeof z !== 'object' || Array.isArray(z) || !Object.keys(z).length) return { blad: blad(400, 'zmiany: obiekt {cecha: nowa wartość} z co najmniej jedną cechą; null zdejmuje cechę') };
    // __proto__ w łatce ustawiał prototyp zamiast cechy, więc zapis przechodził bez tego pola i bez słowa (atak Muse, 17 XII)
    const zle = Object.keys(z).filter((p) => p === '__proto__' || p === 'constructor' || p === 'prototype');
    if (zle.length) return { blad: blad(400, `zmiany: nazwa cechy ${zle.join(', ')} jest zastrzeżona`) };
    if ('cechy' in c) return { blad: blad(400, 'podaj cechy (cała rzecz) albo zmiany (tylko zmienione pola), nie jedno i drugie') };
    if (!(typeof c.rzecz === 'string' && ID.test(c.rzecz))) return { blad: blad(400, 'zmiany dotyczą istniejącej rzeczy: podaj rzecz (identyfikator); nową rzecz kładzie się z cechy') };
    if (!('wersja' in c) || !(Number.isInteger(c.wersja) || c.wersja === 'dowolna')) return { blad: blad(400, 'wersja: liczba z pola wersja Twojego odczytu albo "dowolna" (łatka nakłada się wtedy na dzisiejszy stan)') };
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return { blad: bez };
    const stara = this._oczy(kto, przezZ(slad))(c.rzecz);
    if (!stara) return { blad: blad(404, `nie ma rzeczy ${c.rzecz}`) };
    if ('rodzaj' in c && c.rodzaj !== stara.rodzaj) return { blad: blad(400, `łatka nie zmienia rodzaju (rzecz jest ${stara.rodzaj}); zmiana rodzaju idzie całą rzeczą (cechy)`) };
    const { zmiany: _pomin, ...reszta } = c;
    // Ponowienie (uwaga Fable, 17 XII): agent, któremu zerwało się połączenie, ponawia tę samą łatkę z tym samym op, często
    // już po cudzej zmianie. Op porównujemy z samą łatką, nie z tym, co z niej dziś wyszłoby: jeśli ten op zapisał już tę
    // rzecz (albo propozycję jej zmiany) i jego skutek był dokładnie tą łatką, to ta sama czynność. Skutek liczymy z różnicy
    // między wersją z tego aktu a wersją tuż przed nim: każde zmienione pole musi być w łatce, każde pole łatki mieć tam swoją
    // wartość, a odłożenie, obszar i rodzaj zostać jak były. Inaczej (druga linia Neona, 17 XII) op zużyty na odłożenie
    // albo na inną łatkę dawał fałszywe powtorzone.
    if (typeof c.op === 'string') {
      const a = this.q(`SELECT a.nr, a.glowa, z.rodzaj, z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.kto = ? AND a.op = ? AND a.co = 'przesun'`, kto, c.op + '.p')[0];
      let t = null;
      try { t = a ? JSON.parse(a.tresc) : null; } catch { /* zostaje null */ }
      let po = null, przed = null;
      if (t && a.glowa === 'rzecz:' + stara.id) {
        const h = this.historia(stara.id);
        const i = h.findIndex((x) => x.akt === a.nr);
        po = this.wersja(stara.id, a.nr);
        przed = i > 0 ? this.wersja(stara.id, h[i - 1].akt) : null;
      } else if (t && a.rodzaj === 'propozycja/1' && t.cechy && t.cechy.rzecz === stara.id && t.cechy.tresc && t.cechy.co === 'poloz') {
        przed = Number.isInteger(t.cechy.wersja) ? this.wersja(stara.id, t.cechy.wersja) : null;
        po = przed ? { ...przed, rodzaj: t.cechy.rodzaj, cechy: t.cechy.tresc.cechy, obszar: 'obszar' in t.cechy.tresc ? t.cechy.tresc.obszar : przed.obszar } : null;
      }
      if (po && przed && po.cechy && typeof po.cechy === 'object') {
        const ma = (o, p) => Object.hasOwn(o, p);
        const tak = (x, y) => JSON.stringify(x) === JSON.stringify(y);
        const pola = new Set([...Object.keys(przed.cechy), ...Object.keys(po.cechy)]);
        const skutek = [...pola].filter((p) => ma(przed.cechy, p) !== ma(po.cechy, p) || !tak(przed.cechy[p], po.cechy[p]));
        // łatka, która sama przeniosła rzecz (podała obszar), ma w akcie nowy obszar: wtedy porównujemy z podanym (Neon, S13)
        const obszarJakBy = 'obszar' in c ? (c.obszar ?? null) : (przed.obszar ?? null);
        const taSama = po.odlozone === przed.odlozone && (po.obszar ?? null) === obszarJakBy && po.rodzaj === przed.rodzaj
          && skutek.every((p) => ma(z, p))
          && Object.entries(z).every(([p, v]) => (v === null ? !ma(po.cechy, p) : ma(po.cechy, p) && tak(po.cechy[p], v)));
        if (taSama) return { c: { ...reszta, rodzaj: po.rodzaj, cechy: po.cechy, wersja: stara.wersja } };
      }
      // Ten op ma już akt, a jego skutek nie był tą łatką: to inna czynność pod zużytym op. Bez tej odmowy łatka bez
      // skutku (pole już ma tę wartość) wyglądała dalej jak powtórka, bo stan po niej równał się stanowi z aktu.
      if (a) return { blad: blad(409, 'ten op należy już do innej czynności; nowa czynność potrzebuje nowego op', { rzecz: stara.id }) };
    }
    let wersja = c.wersja;
    if (c.wersja === 'dowolna' || c.wersja === stara.wersja) wersja = stara.wersja;
    else if (c.wersja < stara.wersja) {
      const dawna = this.wersja(stara.id, c.wersja);
      if (!dawna) return { blad: blad(409, `ta rzecz nie miała wersji ${c.wersja}; odczytaj ją jeszcze raz`, { wersja: stara.wersja }) };
      // Odłożenie, przeniesienie i zmiana rodzaju nie ruszają cech, a są zmianą całej rzeczy: łatka ze starego odczytu po
      // nich nie scala się po cichu (druga linia Neona, 17 XII: zapis w odłożonej rzeczy i cofnięte przeniesienie).
      if (!!dawna.odlozone !== !!stara.odlozone || (dawna.obszar ?? null) !== (stara.obszar ?? null) || dawna.rodzaj !== stara.rodzaj)
        return { blad: blad(409, `od Twojego odczytu (wersja ${c.wersja}) rzecz została ${!!dawna.odlozone !== !!stara.odlozone ? (stara.odlozone ? 'odłożona' : 'przywrócona') : (dawna.rodzaj !== stara.rodzaj ? 'zmieniona w inny rodzaj' : 'przeniesiona do innego obszaru')}; odczytaj dzisiejszy stan i zdecyduj jeszcze raz`, { wersja: stara.wersja, odlozone: !!stara.odlozone, obszar: stara.obszar ?? null }) };
      const rowne = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const pola = new Set([...Object.keys(dawna.cechy), ...Object.keys(stara.cechy)]);
      const zmienione = [...pola].filter((p) => !rowne(dawna.cechy[p], stara.cechy[p])).sort();
      const k = this.ksztaltDla(stara.rodzaj);
      const listy = k && Array.isArray(k.grupy) ? k.grupy.filter((g) => Array.isArray(g) && g.length) : [];
      // Bez grup w kształcie (także grupy: [] i same puste listy) cała rzecz jest jedną grupą. Z grupami pole spoza nich jest
      // grupą samo dla siebie, a listy, które mają wspólne pole, sklejają się w jedną całość ([[a,b],[b,c]] to a, b i c
      // razem): inaczej zmiana c scalała się ponad zmienionym a, choć b wiąże je ze sobą (atak Muse, 17 XII).
      const skad = new Map();
      const korzen = (p) => { while (skad.has(p) && skad.get(p) !== p) p = skad.get(p); return p; };
      for (const g of listy) for (const p of g) { if (!skad.has(p)) skad.set(p, p); skad.set(korzen(p), korzen(g[0])); }
      const grupa = (p) => (!listy.length ? [...pola, ...Object.keys(z)] : skad.has(p) ? [...skad.keys()].filter((q) => korzen(q) === korzen(p)) : [p]);
      const zderzone = new Set();
      for (const p of Object.keys(z)) for (const q of grupa(p)) if (zmienione.includes(q)) for (const r of grupa(p)) zderzone.add(r);
      if (zderzone.size) {
        const teraz = Object.fromEntries([...zderzone].sort().filter((p) => Object.hasOwn(stara.cechy, p) || Object.hasOwn(dawna.cechy, p)).map((p) => [p, Object.hasOwn(stara.cechy, p) ? stara.cechy[p] : null]));
        return { blad: blad(409, `od Twojego odczytu (wersja ${c.wersja}) ktoś zmienił ${zmienione.join(', ')}, a to ta sama grupa pól co Twoja zmiana; odczytaj dzisiejszy stan i zdecyduj jeszcze raz`, { wersja: stara.wersja, zmienione_od_odczytu: zmienione, teraz }) };
      }
      wersja = stara.wersja;
    }
    const cechy = { ...stara.cechy };
    for (const [p, v] of Object.entries(z)) { if (v === null) delete cechy[p]; else cechy[p] = v; }
    return { c: { ...reszta, rodzaj: stara.rodzaj, cechy, wersja } };
  }

  async _poloz(kto, c, slad) {
    if (c && 'zmiany' in c) {
      const l = this._zLatki(kto, c, slad);
      if (l.blad) return l.blad;
      c = l.c;
    }
    // Wartość pokrętła bez podanego zasięgu dotyczy całego Miejsca: zasięgiem jest obszar główny. Dopisujemy go tu,
    // przed wszystkim innym, żeby ponowienie tej samej czynności dawało tę samą treść.
    if (c.rodzaj === 'wartosc/1' && c.cechy && typeof c.cechy === 'object' && !Array.isArray(c.cechy) && (c.cechy.zasieg === undefined || c.cechy.zasieg === null) && this.r.meta('obszar_glowny'))
      c = { ...c, cechy: { ...c.cechy, zasieg: this.r.meta('obszar_glowny') } };
    // Stan twarzy Jaskini (8 XII 2026) bez podanego obszaru leży w obszarze „Twoja Jaskinia”, który widzi tylko właściciel:
    // do 8 XII układy i notatki leżały w jednej przeglądarce i nikt inny ich nie widział, a przeprowadzka do domu tego nie
    // zmienia po cichu (prywatne zakrywa się własnym obszarem: zdolność widocznosc w ziarna.mjs). Gość widzi resztę domu.
    // Bez tego obszaru (niezasiany) odmowa, a nie cichy zapis do jawnego obszaru głównego.
    if (c.rodzaj === 'stan-jaskini/1' && !('obszar' in c)) {
      const twarzy = this.r.meta('obszar_twarzy');
      if (!twarzy) return blad(503, 'obszaru „Twoja Jaskinia” jeszcze nie ma w tym Miejscu: stanu twarzy nie kładę do jawnego obszaru; spróbuj po ponownym zasiewie');
      c = { ...c, obszar: twarzy };
    }
    const { rodzaj, cechy } = c;
    if (typeof rodzaj !== 'string' || !RODZAJ.test(rodzaj)) return blad(400, 'rodzaj: nazwa z pokoleniem, np. projekt/1 (małe litery, cyfry, kropka, - i _, potem /numer)');
    if (!cechy || typeof cechy !== 'object' || Array.isArray(cechy)) return blad(400, 'cechy: obiekt z cechami rzeczy, np. {"nazwa": "…"}');
    if ('rzecz' in c && !(typeof c.rzecz === 'string' && ID.test(c.rzecz))) return blad(400, 'rzecz: identyfikator zmienianej rzeczy (26 znaków); pomiń, żeby dołożyć nową');
    if ('obszar' in c && c.obszar !== null && !(typeof c.obszar === 'string' && ID.test(c.obszar))) return blad(400, 'obszar: identyfikator obszaru (26 znaków) albo null dla głównego');
    if ('wersja' in c && !(Number.isInteger(c.wersja) || c.wersja === 'dowolna')) return blad(400, 'wersja: liczba z pola wersja Twojego ostatniego odczytu albo napis "dowolna" (świadoma zgoda na nadpisanie cudzej zmiany)');
    if (nazwaRodzaju(rodzaj) === 'kod') return blad(400, 'rodzaj kod jest zastrzeżony dla kodu gości; kod zapisuje się przez POST /api/srodowisko/kod, a gościa zgłasza jako rzecz rodzaju gosc/1');
    const wada = wadaSurowej(cechy);
    if (wada) return blad(400, 'cechy: ' + wada);
    // Kolejność ma znaczenie: kto nie ma tu prawa, słyszy to także przy ponowieniu dawnej czynności, a ponowienie
    // oddaje uchwyt rzeczy tylko oczom, które ją widzą (niezależny atak, 17 XI 2026).
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    const widzi = this._oczy(kto, przezZ(slad));
    const byl = this._powtorzenie(kto, c, widzi);
    if (byl) return byl;
    // Rzecz, która z natury należy do innej (miejsce do widoku), leży zawsze w tym samym obszarze co ona. Inaczej prawo
    // do jej zmiany liczyłoby się gdzie indziej niż prawo do rzeczy, której dotyczy: agent kładłby położenia w obszarze,
    // w którym prowadzi sam, a widok właściciela i tak by je brał (znalezione na podglądzie 17 XI).
    // Rzecz wskazana, której piszący nie widzi, jest dla niego rzeczą, której nie ma, i to pytanie idzie pierwsze:
    // inaczej zajęty klucz położenia w zamkniętym widoku mówiłby mu, że widok i położenie istnieją.
    let n = this._zNatury(rodzaj, cechy);
    if (n && !n.brak && !widzi(cechy[n.cecha])) n = { cecha: n.cecha, brak: true };
    if (n && n.brak) return blad(400, `cecha ${n.cecha} musi wskazywać istniejącą rzecz: od niej rzecz rodzaju ${rodzaj} bierze obszar`);
    let stara = null, id;
    if (c.rzecz) {
      stara = widzi(c.rzecz);
      if (!stara) return blad(404, `nie ma rzeczy ${c.rzecz}`);
      id = stara.id;
    } else {
      const zKlucza = await this._idZKlucza(rodzaj, this.ksztaltDla(rodzaj), cechy);
      id = zKlucza || await idZ('rzecz', kto, c.op);
      stara = this.rzecz(id);
      // Klucz zajęty przez rzecz, której piszący nie widzi: odmowa bez identyfikatora, wersji i obszaru, także wtedy,
      // gdy podał wersję. Na ślepo nie da się takiej rzeczy ani poznać, ani nadpisać.
      if (stara && zKlucza && !widzi(id)) return blad(409, 'rzecz o tym kluczu już jest, ale leży tam, dokąd nie masz wstępu: nie da się jej stąd ani zobaczyć, ani zmienić');
      // Rzecz o tym kluczu już jest: to zmiana, nie nowa rzecz, więc potrzebna jest wersja jak przy każdej zmianie.
      if (stara && zKlucza && !('wersja' in c)) return blad(409, `rzecz o tym kluczu już jest (${id}); żeby ją zmienić, podaj jej wersję z odczytu albo "wersja":"dowolna"`, { rzecz: id, wersja: stara.wersja });
      if (stara && !zKlucza) return blad(409, 'ten op założył już inną rzecz; nowa rzecz potrzebuje nowego op', widzi(id) ? { rzecz: id } : {});
    }
    // Wiadomość po wysłaniu się nie zmienia, a inna rzecz nie staje się wiadomością: adresat czyta tę treść, którą
    // dostał, a odpowiedź idzie nową wiadomością (skrzynka, 1 XII 2026).
    if (stara && (stara.rodzaj === 'wiadomosc/1' || rodzaj === 'wiadomosc/1')) return blad(409, 'wiadomość po wysłaniu się nie zmienia i żadna rzecz nie staje się wiadomością: odpowiedz nową (cecha odpowiada_na) albo odłóż ją (co: odloz)');
    if (rodzaj === 'wiadomosc/1') { const w = this._wadaWiadomosci(cechy, kto, widzi); if (w) return blad(400, w); }
    if (stara && !('wersja' in c)) return blad(400, 'wersja: numer z pola wersja Twojego ostatniego odczytu tej rzeczy; bez niego nie wiadomo, czy nie nadpisujesz cudzej zmiany', { wersja: stara.wersja });
    // Siedlisko świata: uśpiona karta z wcześniejszym akt_swiata nie nadpisze nowszego stanu świata zwykłym położeniem
    // (także przy wersja: "dowolna"). Świadomy powrót do dawnego stanu idzie przez cofnij, wroc-do-punktu albo domyslny.
    if (stara && rodzaj === 'siedlisko/1' && stara.rodzaj === 'siedlisko/1' && Number.isSafeInteger(stara.cechy.akt_swiata) && Number.isSafeInteger(cechy.akt_swiata) && cechy.akt_swiata < stara.cechy.akt_swiata)
      return blad(409, `siedlisko ma już nowszy stan (akt_swiata ${stara.cechy.akt_swiata} > ${cechy.akt_swiata}); odczytaj dzisiejszy stan przed zapisem`, { akt_swiata: stara.cechy.akt_swiata, wersja: stara.wersja });
    // Siedlisko należy do jednego świata (atak pomocnika na zgłoszenie 107, 1 XII 2026): okno gościa zapisuje tylko własne
    // siedlisko, cecha gosc istniejącego siedliska się nie zmienia, a siedlisko nie zmienia rodzaju zwykłym położeniem.
    // Inaczej świat B przejmował siedlisko świata A, a strażnika licznika dawało się obejść przez inny rodzaj i z powrotem.
    if (rodzaj === 'siedlisko/1' && typeof kto === 'string' && kto.startsWith('gosc-') && cechy.gosc !== kto.slice(5))
      return blad(403, 'okno świata zapisuje tylko własne siedlisko: cecha gosc ma wskazywać ten świat');
    if (stara && stara.rodzaj === 'siedlisko/1' && rodzaj === 'siedlisko/1' && stara.cechy.gosc !== cechy.gosc)
      return blad(422, 'cecha gosc siedliska się nie zmienia: inny świat to inne siedlisko (rozwidlenie: co: kopiuj)');
    if (stara && stara.rodzaj === 'siedlisko/1' && rodzaj !== 'siedlisko/1')
      return blad(422, 'siedlisko nie zmienia rodzaju zwykłym położeniem (schowanie: co: odloz; rozwidlenie: co: kopiuj)');
    // Zapis bez licznika zdjąłby strażnika: stary stan wszedłby bez akt_swiata, a po nim każdy mniejszy licznik
    // (atak Fable, 1 XII 2026, D5). Siedlisko, które raz dostało licznik, przyjmuje zwykłe położenie tylko z licznikiem.
    if (stara && rodzaj === 'siedlisko/1' && stara.rodzaj === 'siedlisko/1' && Number.isSafeInteger(stara.cechy.akt_swiata) && cechy.akt_swiata === undefined)
      return blad(409, `siedlisko ma licznik akt_swiata (${stara.cechy.akt_swiata}); zapis bez akt_swiata zdjąłby strażnika nowszego stanu, więc podaj akt_swiata równy albo większy`, { akt_swiata: stara.cechy.akt_swiata, wersja: stara.wersja });
    const rola = this.rola(kto);
    let obszar;
    if ('obszar' in c) obszar = c.obszar;
    else if (stara) obszar = stara.obszar;
    else obszar = rola === 'wlasciciel' ? null : (this.r.meta('obszar_nowe') || null);
    if (n) {
      if ('obszar' in c && (c.obszar ?? null) !== n.obszar) return blad(400, `rzecz rodzaju ${rodzaj} leży zawsze w obszarze rzeczy z cechy ${n.cecha}; pomiń obszar albo podaj ten sam`);
      if (stara && this._lezyPod(cechy[n.cecha], stara.id)) return blad(422, `rzecz nie może leżeć z rzeczą, która sama leży z nią (cecha ${n.cecha} zamyka koło)`);
      obszar = n.obszar;
    }
    // Ustawienie wartości pokrętła zawsze czyni ją czynną: odłożenie wartości znaczy "wróć do odziedziczonej", więc
    // ponowne ustawienie musi ją przywrócić, inaczej ręka ustawiałaby coś, co nie ma skutku.
    const czynna = rodzaj === 'wartosc/1';
    return this._zmien(kto, c.op, slad, { co: 'poloz', stara, id, rodzaj, obszar, cechy, odlozone: stara && !czynna ? !!stara.odlozone : false, powod: stara && stara.odlozone && !czynna ? stara.powod : null, wersja: stara ? (c.wersja === 'dowolna' ? stara.wersja : c.wersja) : null });
  }

  // Ponowienie tej samej czynności (ten sam uczestnik, ten sam op): oddajemy to, co stało się za pierwszym razem,
  // zamiast oceniać ruch drugi raz w innym już świecie (po zmianie ustawienia obszaru albo po rozstrzygnięciu).
  // Inna czynność pod tym samym op to konflikt, nigdy cichy sukces.
  _powtorzenie(kto, c, widzi = null) {
    const akt = (op) => this.q(`SELECT a.nr, a.glowa, a.zapis, z.rodzaj, z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.kto = ? AND a.op = ? AND a.co = 'przesun'`, kto, op)[0];
    const a = akt(c.op + '.p');
    if (!a || !String(a.glowa).startsWith('rzecz:')) return null;
    const id = a.glowa.slice(6);
    // Rzecz, którą ta czynność kiedyś założyła albo zmieniła, mogła potem trafić tam, gdzie piszący jej nie widzi;
    // przy ruchu z okna czynności wszystkich otwierających mają wspólnego aktora, więc "ta sama czynność" bywa cudza.
    // Wtedy ponowienie nie oddaje uchwytu: mówi tylko, że op jest zajęty.
    if (widzi && !widzi(id)) return blad(409, 'ten op należy już do innej czynności; nowa czynność potrzebuje nowego op');
    let t = {};
    try { t = JSON.parse(a.tresc) || {}; } catch { /* zostaje puste */ }
    const cechy = t.cechy && typeof t.cechy === 'object' ? t.cechy : {};
    const konflikt = blad(409, 'ten op należy już do innej czynności; nowa czynność potrzebuje nowego op', { rzecz: id });
    const numer = this.historia(id).findIndex((h) => h.akt === a.nr) + 1;
    const wspolne = { ok: true, powtorzone: true, wersja: a.nr, ...(numer ? { numer } : {}) };
    if (c.co === 'przyjmij') {
      const b = akt(c.op + '.prop.p');
      if (!b || b.glowa !== 'rzecz:' + c.propozycja) return konflikt;
      return { ...wspolne, skutek: 'przyjeta', propozycja: c.propozycja, rzecz: id, adres: '/rzecz/' + id };
    }
    if (c.co === 'odrzuc') {
      if (a.rodzaj !== 'propozycja/1' || id !== c.propozycja) return konflikt;
      return { ...wspolne, skutek: cechy.stan, propozycja: id };
    }
    if (a.rodzaj === 'propozycja/1' && cechy.od === kto && cechy.co === c.co) {
      // Za pierwszym razem ruch stał się propozycją. To ta sama czynność, jeśli dotyczy tej samej rzeczy i treści.
      if ((c.rzecz || null) !== (cechy.rzecz || null)) return konflikt;
      if (c.co === 'poloz' && (cechy.rodzaj !== c.rodzaj || JSON.stringify(cechy.tresc && cechy.tresc.cechy) !== JSON.stringify(c.cechy))) return konflikt;
      return { ...wspolne, skutek: 'propozycja', propozycja: id, adres: '/rzecz/' + id };
    }
    if (c.rzecz && c.rzecz !== id) return konflikt;
    // Porównujemy żądanie z tamtej chwili. Kopie zachowane przez dom mogły się już wielokrotnie zmienić.
    if (c.co === 'poloz') {
      const zadane = a.rodzaj === 'stan-jaskini/1' && t.zachowano_kopie === 1 ? { ...cechy } : cechy;
      if (zadane !== cechy) delete zadane.kopie;
      if (a.rodzaj !== c.rodzaj || JSON.stringify(zadane) !== JSON.stringify(c.cechy)) return konflikt;
    }
    // Odłożenie nie zmienia cech, więc op zużyty na odłożenie wyglądał dla położenia tych samych cech jak ta sama czynność
    // (druga linia Neona na łatkę, 17 XII, S5b). Położenie nie odkłada: gdy ten akt odłożył rzecz, to była inna czynność.
    if (c.co === 'poloz' && t.odlozone === true) {
      const h = this.historia(id);
      const i = h.findIndex((x) => x.akt === a.nr);
      const przed = i > 0 ? this.wersja(id, h[i - 1].akt) : null;
      if (!przed || przed.odlozone !== true) return konflikt;
    }
    if (c.co === 'odloz' && t.odlozone !== true) return konflikt;
    if (c.co === 'przywroc' && t.odlozone === true) return konflikt;
    if (!Object.hasOwn(SKUTKI, c.co)) return konflikt;
    return { ...wspolne, skutek: SKUTKI[c.co], rzecz: id, adres: '/rzecz/' + id };
  }

  // Powrót do domyślnego jednym ruchem (18 XI 2026; jego słowa w rejestrze poz. 193 i 199: kopia, która po zmianie
  // ręką zamarza i milczy, nie spełnia jego potrzeb). Domyślne jest to, co ostatnio położył automat: czekająca propozycja
  // zasiewu z nowszą wersją z kodu albo, gdy jej nie ma, ostatnia wersja automatu w historii tej rzeczy. Ruch nie ma
  // własnego skutku: przyjmuje tamtą propozycję albo cofa rzecz do tamtej wersji, więc prawa, ślad i cofnięcie są te
  // same co przy przyjęciu i cofnięciu, a jego własna wersja zostaje w historii.
  async _doDomyslnego(kto, c, slad) {
    if (typeof c.rzecz !== 'string' || !ID.test(c.rzecz)) return blad(400, 'rzecz: identyfikator rzeczy (26 znaków)');
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    const stara = this._oczy(kto, przezZ(slad))(c.rzecz);
    if (!stara) return blad(404, `nie ma rzeczy ${c.rzecz}`);
    // Kopia (ruch kopiuj) ma swój domyślny: dzisiejszą treść źródła, z którego powstała (warianty, 19 XI 2026).
    const poch = this._pochodzenieKopii(stara.id);
    if (poch && poch.cechy.z !== stara.id) return this._doZrodla(kto, c, slad, stara, poch);
    let czeka = this._propozycjaDomyslnego(stara.id);
    // Propozycja złożona przed jego późniejszą zmianą nie przeszłaby przyjęcia (rzecz zmieniła się od propozycji):
    // automat odświeża ją do dzisiejszej wersji rzeczy, a treść domyślna zostaje ta sama. Najpierw jednak prawo:
    // odświeżenie jest zapisem automatu, więc nie wywoła go ktoś, kto propozycji i tak nie przyjmie (druga linia Fable,
    // próba D3b, 19 XI 2026: agent bez prawa dostawał 403, ale dwa akty automatu już leżały).
    if (czeka && czeka.cechy.wersja !== stara.wersja) {
      const { sam } = this._prawoDoSkutku(kto, czeka, this._oczy(kto));
      if (sam.tryb !== 'skutek') return blad(403, ODMOWA_PRZYJECIA + (sam.powod ? ` (${sam.powod})` : ''));
      czeka = await this._polozDomyslny(stara, czeka.cechy.rodzaj, czeka.cechy.tresc, { op: `domyslny-odswiez-${czeka.id}-${stara.wersja}` });
    }
    if (czeka) return this._rozstrzygnij(kto, { op: c.op, co: 'przyjmij', propozycja: czeka.id }, slad);
    const ost = this.historia(stara.id).filter((h) => h.kto === AUTOMAT).pop();
    if (!ost) return blad(409, 'ta rzecz nie ma wersji domyślnej: nigdy nie położył jej automat');
    // Już domyślna to ta sama treść, nie ten sam numer: po cofnięciu bieżąca wersja ma autora ręki, a treść automatu.
    const dom = this.wersja(stara.id, ost.akt);
    const ta = (x) => JSON.stringify([x.rodzaj, x.obszar ?? null, x.cechy]);
    if (ost.akt === stara.wersja || (dom && !stara.odlozone && ta(dom) === ta(stara))) return blad(409, 'ta rzecz jest już w wersji domyślnej');
    // pod spodem cofnięcie, więc ta sama granica publikacji co przy cofnięciu (_przestaw)
    return this._przestaw(kto, { op: c.op, co: 'cofnij', rzecz: stara.id, wersja: 'wersja' in c ? c.wersja : 'dowolna', do: ost.akt, ...(typeof c.powod === 'string' ? { powod: c.powod } : {}), ...(c.publikuj === true ? { publikuj: true } : {}) }, slad);
  }

  _propozycjaDomyslnego(id) {
    return this.spis({ rodzaj: 'propozycja/1', gdzie: { od: AUTOMAT, rzecz: id, stan: 'czeka' }, odlozone: 'razem', limit: 1 })[0] || null;
  }

  // Propozycja zasiewu "domyślny zmienił się po zmianie ręką": jedna czekająca na rzecz. Nowsza treść z kodu albo nowsza
  // wersja rzeczy odświeża tę samą propozycję, zamiast kłaść drugą. Leży tam, gdzie rzecz (jak każda propozycja), a
  // przyjmuje ją ten, kto ten sam ruch mógłby zrobić sam ze skutkiem: właściciel, a w obszarze, w którym agenci prowadzą,
  // także agent. Znak "przyjmuje tylko właściciel" (wymaga) stoi tylko przy zmianie zastrzeżonej dla niego, jak przy każdej
  // innej propozycji. Do 19 XI stał tu zawsze, więc "co czeka" mówiło "zmienia prawa albo uczestników" o każdej nowej
  // wersji opisu, a niczego to nie pilnowało: prawo i tak liczy się przy przyjęciu.
  async _polozDomyslny(rz, rodzaj, tresc, { nazwa = null, op }) {
    const stara = this._propozycjaDomyslnego(rz.id);
    if (stara && stara.cechy.wersja === rz.wersja && JSON.stringify(stara.cechy.tresc) === JSON.stringify(tresc)) return stara;
    const nowe = tresc && tresc.cechy && typeof tresc.cechy === 'object' && !Array.isArray(tresc.cechy) ? tresc.cechy : {};
    const cp = { od: AUTOMAT, co: 'poloz', rodzaj, tresc, rzecz: rz.id, wersja: rz.wersja, stan: 'czeka', ...(this._zastrzezone(rodzaj, nowe, rz) ? { wymaga: 'wlasciciel' } : {}),
      powod: `Domyślna wersja tej rzeczy${nazwa ? ` (ziarno ${nazwa})` : ''} zmieniła się w kodzie po zmianie ręką. Przyjmij (albo zrób ruch "domyslny"), żeby wrócić do domyślnego w nowej wersji; odrzuć, żeby zostać przy swojej. Twoja wersja zostaje w historii w obu przypadkach.` };
    const k = this.ksztaltDla('propozycja/1');
    const s = sprawdzCechy(k, cp, this._maRzecz, this._maZapis);
    if (s.bledy.length) throw new Error('propozycja domyślnego: ' + s.bledy.join('; '));
    const id = stara ? stara.id : await idZ('domyslny', rz.id, op);
    const obszar = rz.obszar ?? null;
    const p = await this.r.przygotujPolozenie({ op, rodzaj: 'propozycja/1', tresc: trescRzeczy({ obszar, cechy: cp }), glowa: 'rzecz:' + id, wersja: stara ? stara.wersja : null });
    if (!p.ok) throw new Error('propozycja domyślnego: ' + p.blad);
    const w = this.r.zatwierdzPolozenia(AUTOMAT, [p], { slad: 'zasiew' });
    if (!w.ok) throw new Error('propozycja domyślnego: ' + w.blad);
    if (!w.powtorzone) this._projekcja(id, 'propozycja/1', obszar, p.id, w.wyniki[0].wersja, AUTOMAT, cp, k, false, w.wyniki[0].kiedy);
    return this.rzecz(id);
  }

  // Odłożenie, przywrócenie i cofnięcie do wcześniejszej wersji: każde jest nową wersją tej samej rzeczy.
  async _przestaw(kto, c, slad) {
    if (typeof c.rzecz !== 'string' || !ID.test(c.rzecz)) return blad(400, 'rzecz: identyfikator rzeczy (26 znaków)');
    if (!(Number.isInteger(c.wersja) || c.wersja === 'dowolna')) return blad(400, 'wersja: liczba z pola wersja Twojego ostatniego odczytu tej rzeczy albo "dowolna"');
    if ('powod' in c && typeof c.powod !== 'string') return blad(400, 'powod: napis');
    // Kolejność ma znaczenie: kto nie ma tu prawa, słyszy to także przy ponowieniu dawnej czynności, a ponowienie
    // oddaje uchwyt rzeczy tylko oczom, które ją widzą (niezależny atak, 17 XI 2026).
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    const widzi = this._oczy(kto, przezZ(slad));
    const byl = this._powtorzenie(kto, c, widzi);
    if (byl) return byl;
    const stara = widzi(c.rzecz);
    if (!stara) return blad(404, `nie ma rzeczy ${c.rzecz}`);
    const wersja = c.wersja === 'dowolna' ? stara.wersja : c.wersja;
    const wspolne = { stara, id: stara.id, wersja };
    if (c.co === 'odloz') {
      if (stara.odlozone) return blad(409, 'ta rzecz jest już odłożona');
      return this._zmien(kto, c.op, slad, { ...wspolne, co: 'odloz', rodzaj: stara.rodzaj, obszar: stara.obszar, cechy: stara.cechy, odlozone: true, powod: c.powod ? c.powod.slice(0, 2000) : null });
    }
    if (c.co === 'przywroc') {
      if (!stara.odlozone) return blad(409, 'ta rzecz nie jest odłożona');
      return this._zmien(kto, c.op, slad, { ...wspolne, co: 'przywroc', rodzaj: stara.rodzaj, obszar: stara.obszar, cechy: stara.cechy, odlozone: false, powod: null });
    }
    // cofnij: do wersji wskazanej znacznikiem `do` (pole akt z historii) albo do poprzedniej
    const h = this.historia(stara.id);
    let cel;
    if ('do' in c) {
      if (!Number.isInteger(c.do)) return blad(400, 'do: znacznik wcześniejszej wersji tej rzeczy (pole akt z jej historii)');
      cel = this.wersja(stara.id, c.do);
      // Dawna wersja niesie obszar, w którym rzecz wtedy leżała. Wersja z obszaru, którego piszący nie widzi, nie
      // istnieje dla niego tak samo jak przy czytaniu (`dla().wersja`): cofnięcie nie może być drogą do tego, czego
      // czytanie nie pokazuje, ani odmową, która nazywa zamknięty obszar.
      if (!cel || !widzi.dawna(cel)) return blad(404, `rzecz ${stara.id} nie ma wersji o znaczniku ${c.do}`);
    } else {
      if (h.length < 2) return blad(409, 'ta rzecz ma tylko jedną wersję; nie ma do czego cofnąć (żeby ją schować, użyj co: odloz)');
      const poprzednia = h.filter((x) => x.akt < stara.wersja).pop();
      cel = poprzednia ? this.wersja(stara.id, poprzednia.akt) : null;
      if (!cel) return blad(409, 'nie ma wcześniejszej wersji tej rzeczy');
      // Że poprzednia wersja jest, mówi sama historia (numery aktów są słyszalne); jej treści i obszaru nie mówimy.
      if (!widzi.dawna(cel)) return blad(409, 'poprzednia wersja tej rzeczy leży poza tym, do czego masz wstęp; wskaż wcześniejszą wersję znacznikiem do');
    }
    if (cel.akt === stara.wersja) return blad(409, 'to jest bieżąca wersja tej rzeczy; nie ma czego cofać');
    // Granica publikacji (cofnięcie jest ruchem pośrednim, także pod "wróć do punktu" i "domyślny"): rzecz i to, co leży
    // przy niej, widać dziś tam, gdzie leży; dawną treść widać było tam, gdzie leżała wtedy (wersja, która tego nie wie,
    // liczy się jako zamknięta). Po cofnięciu nic z tego nie może wyjść do szerszego grona bez publikuj: true właściciela
    // (niezależny atak na warianty, 20 XI 2026, A2b: schowany preset wracał do jawnego razem z tym, co dołożono przy nim).
    return this._zmien(kto, c.op, slad, { ...wspolne, co: 'cofnij', rodzaj: cel.rodzaj, obszar: cel.obszar, cechy: cel.cechy, odlozone: cel.odlozone, powod: cel.powod, zWersji: cel.akt,
      brama: { przed: this._przedDawnej(stara, cel), publikuj: c.publikuj === true, opis: 'powrót do tej wersji pokazałby tę rzecz albo to, co leży przy niej, większemu gronu niż dotąd' } });
  }

  // --- gest: wiele zmian jako jedna czynność ręki ------------------------------------------------------------------
  // Jedno przeciągnięcie, zamiana albo powrót do zapisanego układu rusza wiele rzeczy, a ręka chce to cofnąć jednym
  // krokiem (standard jakości właściciela: cofanie, także po przeładowaniu strony). Jądro nie zna gestu i nie musi:
  // ruch może nieść znak `gest`, a środowisko składa wtedy identyfikator czynności jądra jako g:<gest>:<op>. Klient
  // dwukropka w op użyć nie może, więc znak nie zderzy się ze zwykłym op, a akty jednego gestu jednego wykonawcy leżą
  // obok siebie w indeksie (kto, op). Cofnięcie gestu wraca każdej ruszonej rzeczy zapis sprzed gestu (rzecz, która
  // w geście powstała, odkłada), wszystko albo nic, i samo jest gestem, więc da się je ponowić. Cofa się tylko to,
  // czego nikt po geście nie ruszył: cofnięcie nie nadpisuje cudzej zmiany.
  _aktyGestu(kto, gest) {
    return this.q(`SELECT nr, glowa, z_zapisu, kiedy, cialo FROM akty WHERE kto = ? AND op >= ? AND op < ? AND co = 'przesun' AND glowa LIKE 'rzecz:%' ORDER BY nr`, kto, 'g:' + gest + ':', 'g:' + gest + ';');
  }
  _ostatnieGesty(kto, odAktu) {
    return this.q(`SELECT nr, op, glowa, kiedy FROM akty WHERE kto = ? AND op >= 'g:' AND op < 'g;' AND co = 'przesun' AND glowa LIKE 'rzecz:%' AND nr > ? ORDER BY nr DESC LIMIT 1000`, kto, odAktu);
  }
  // Stan rzeczy przy akcie o numerze `akt`: ostatnia wersja ustawiona nie później niż on; null, gdy rzeczy jeszcze nie było.
  _stanNa(id, akt) {
    const a = this.q(`SELECT nr, zapis FROM akty WHERE glowa = ? AND co = 'przesun' AND nr <= ? ORDER BY nr DESC LIMIT 1`, 'rzecz:' + id, akt)[0];
    if (!a) return null;
    const t = this._zeZapisu(a.zapis);
    return t ? { rzecz: id, akt: a.nr, ...t } : null;
  }
  _zeZapisu(zapis) {
    const z = this.q(`SELECT rodzaj, tresc FROM zapisy WHERE id = ?`, zapis)[0];
    return z ? this._zTresci(z.rodzaj, z.tresc) : null;
  }
  _zTresci(rodzaj, tresc) {
    let t = {};
    try { t = JSON.parse(tresc) || {}; } catch { /* zostaje puste */ }
    if (!t || typeof t !== 'object') t = {};
    return { rodzaj, obszar: t.obszar ?? null, ...(obszarNieznany(t) ? { obszar_nieznany: true } : {}), cechy: t.cechy && typeof t.cechy === 'object' && !Array.isArray(t.cechy) ? t.cechy : {}, odlozone: t.odlozone === true, powod: typeof t.powod === 'string' ? t.powod : null };
  }
  // Stany wielu rzeczy przy akcie `akt`: jedno pytanie na paczkę stu rzeczy zamiast dwóch pytań na każdą.
  _stanyNa(ids, akt) {
    const m = new Map();
    for (let i = 0; i < ids.length; i += 100) {
      const paczka = ids.slice(i, i + 100);
      const wiersze = this.q(`SELECT a.glowa, a.nr, z.rodzaj, z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.co = 'przesun' AND a.glowa IN (SELECT value FROM json_each(?)) AND a.nr = (SELECT MAX(b.nr) FROM akty b WHERE b.glowa = a.glowa AND b.co = 'przesun' AND b.nr <= ?)`, JSON.stringify(paczka.map((id) => 'rzecz:' + id)), akt);
      for (const w of wiersze) m.set(w.glowa.slice(6), { rzecz: w.glowa.slice(6), akt: w.nr, ...this._zTresci(w.rodzaj, w.tresc) });
    }
    return m;
  }

  // Co gest ruszył: dla każdej rzeczy zapis sprzed gestu (null: powstała w nim) i akt, którym gest ją zostawił.
  // `przez`: gdy pyta okno narzędzia, liczą się tylko akty zrobione przez okno otwarte przez tego samego uczestnika.
  // Wykonawcą gestu z okna jest gość, wspólny dla wszystkich, którzy je otwierają: bez tego każdy otwierający cofałby
  // gesty pozostałych (niezależny atak, 18 XI 2026).
  gestDla(kto, gest, przez = undefined) {
    if (typeof gest !== 'string' || !GEST.test(gest) || !poprawneImie(kto)) return [];
    const m = new Map();
    for (const a of this._aktyGestu(kto, gest)) {
      if (typeof przez === 'string' && !(a.cialo === 'okno:' + przez || String(a.cialo || '').startsWith('okno:' + przez + ' '))) continue;
      const id = a.glowa.slice(6), x = m.get(id);
      if (!x) m.set(id, { rzecz: id, przed: a.z_zapisu ?? null, po: a.nr, kiedy: new Date(a.kiedy).toISOString() });
      else { x.po = a.nr; x.kiedy = new Date(a.kiedy).toISOString(); }
    }
    return [...m.values()];
  }

  // Ostatnie gesty uczestnika, od najnowszego: znak, ile rzeczy ruszył, kiedy i którym aktem się skończył.
  gestyDla(kto, ile = 20) {
    if (!poprawneImie(kto)) return [];
    const m = new Map();
    // lista do guzika "cofnij": patrzy na ostatnie 5000 aktów Miejsca i najwyżej 1000 aktów gestów pytającego
    for (const a of this._ostatnieGesty(kto, Math.max(0, this.ostatniNr() - 5000))) {
      const gest = String(a.op).split(':')[1];
      let g = m.get(gest);
      if (!g) { if (m.size >= Math.max(1, Math.min(100, ile | 0 || 20))) continue; g = { gest, rzeczy: new Set(), akt: a.nr, kiedy: new Date(a.kiedy).toISOString() }; m.set(gest, g); }
      g.rzeczy.add(a.glowa);
    }
    return [...m.values()].map((g) => ({ ...g, rzeczy: g.rzeczy.size }));
  }

  // Położenia widoku takie, jakie były przy akcie `akt` (to, co doszło później, jeszcze nie istnieje; to, co było
  // wtedy odłożone, nie jest pokazane). Z `dla`: oczami czytającego, tak jak dawna wersja rzeczy - chwila, w której
  // widok leżał w obszarze niewidocznym dla czytającego, nie jest dla niego do odczytania.
  widokNa(widok, akt, { dla = undefined } = {}) {
    if (typeof widok !== 'string' || !ID.test(widok) || !Number.isInteger(akt) || akt < 0) return [];
    if (dla !== undefined) {
      if (this.rzecz(widok, { dla }) === null) return [];
      const zle = this._niewidoczneDla(dla), wtedy = this._stanNa(widok, akt);
      if (!wtedy || (zle && zle.includes(wtedy.obszar ?? null))) return [];
    }
    const polozenia = this.wszystkie({ rodzaj: 'miejsce', gdzie: { widok }, odlozone: 'razem', ...(dla === undefined ? {} : { dla }) });
    // Ta sama granica co przy powrocie do układu: czytanie bez granicy kosztowało dwa pytania na każde położenie i mógł
    // je wymusić każdy, kto zna adres widoku (niezależny atak, 18 XI 2026).
    if (polozenia.length > NAJWIECEJ_W_GESCIE) return blad(413, `widok ma ${polozenia.length} położeń, a w jednej chwili pokazuje się najwyżej ${NAJWIECEJ_W_GESCIE}`);
    const zle = dla === undefined ? null : this._niewidoczneDla(dla);
    const widac = (d) => !zle || !zle.length || (!d.obszar_nieznany && !zle.includes(d.obszar ?? null));
    const wynik = [], stany = this._stanyNa(polozenia.map((rz) => rz.id), akt);
    for (const rz of polozenia) {
      const d = stany.get(rz.id);
      if (d && !d.odlozone && widac(d)) wynik.push({ rzecz: rz.id, akt: d.akt, cechy: d.cechy });
    }
    return wynik;
  }

  // Zapis wielu rzeczy naraz, wszystko albo nic. `cele`: [{ rz, rodzaj, obszar, cechy, odlozone, powod }], gdzie rz
  // to rzecz w stanie dzisiejszym. Każda zmiana przechodzi to samo sprawdzenie treści i tę samą ocenę prawa co zwykły
  // ruch i każda musi mieć skutek: czynność, która w części byłaby propozycją, nie robi się wcale.
  // Od 19 XI cel może być rzeczą NOWĄ (`nowa: true`, `rz: { id }`): tak ruch kopiuj zakłada jednym gestem kopię i jej
  // pochodzenie. Rzecz założona wcześniej w tej samej czynności liczy się dla następnych jak istniejąca, także jako ta,
  // z którą rzecz z natury leży (pochodzenie leży z kopią, której przed tą czynnością jeszcze nie było).
  // Każdy ruch pośredni wielu rzeczy (kopiuj, domyslny na kopii, cofnij-gest, przywroc-uklad) kończy się tutaj, więc tu
  // stoi jego granica publikacji: cel może nieść `przed` (jawność, przy której jego treść była dotąd widoczna; bez niego
  // liczy się obszar, w którym rzecz leży dziś) i `systemowe` (pochodzenie pisane przez kopiuj, zob. ocen).
  async _zapiszWiele(kto, op, slad, cele, wynik, { publikuj = false, opis = null } = {}) {
    const przez = przezZ(slad), widzi = this._oczy(kto, przez);
    const nowe = new Map();
    const widziW = Object.assign((id) => (nowe.has(id) ? nowe.get(id) : widzi(id)), widzi);
    const stany = [];
    for (const [i, c] of cele.entries()) {
      let { rodzaj, obszar, cechy, odlozone, powod } = c;
      const stara = c.nowa ? null : c.rz;
      // ruchy zbiorcze (kopiuj, domyslny, cofnij-gest, przywroc-uklad) nie dotykają poświadczeń wcale: zmieniają je tylko drzwi
      if (rodzaj === 'poswiadczenie/1' || (stara && stara.rodzaj === 'poswiadczenie/1')) return blad(403, TYLKO_DRZWI);
      if (stara && stara.id === this.r.meta('obszar_drzwi')) return blad(403, DRZWI_ZAMKNIETE);
      // Nowa rzecz (kopia i jej pochodzenie) nie może trafić na zajęty identyfikator; komunikat go nie podaje, bo
      // identyfikator z klucza mógłby należeć do rzeczy, której piszący nie widzi.
      if (c.nowa && this.rzecz(c.rz.id)) return blad(409, `nowa rzecz rodzaju ${rodzaj} dostałaby identyfikator, który jest już zajęty; nic nie zostało zapisane`);
      const ktora = c.nowa ? `nowa rzecz rodzaju ${rodzaj}` : `rzecz ${c.rz.id}`;
      let n = this._zNatury(rodzaj, cechy);
      const zTejCzynnosci = !!(n && n.brak && nowe.has(cechy[n.cecha]));
      if (zTejCzynnosci) n = { cecha: n.cecha, obszar: nowe.get(cechy[n.cecha]).obszar ?? null };
      if (n && !n.brak) obszar = n.obszar;
      if (!zTejCzynnosci) {
        const wn = this._wadaNatury(rodzaj, cechy, c.rz.id, widziW);
        if (wn) return c.nowa ? blad(409, `${ktora} nie może tak leżeć: ${wn}`) : blad(409, `rzecz ${c.rz.id} nie może wrócić do tamtego stanu: ${wn}`, { rzecz: c.rz.id });
      }
      const spr = this._sprawdzTresc(rodzaj, cechy, obszar, stara, odlozone, widziW);
      if (!spr.ok) return c.nowa ? blad(422, `${ktora} nie przechodzi sprawdzenia: ${spr.blad}`) : blad(409, `rzecz ${c.rz.id} nie przechodzi dzisiejszego sprawdzenia w stanie, do którego miała wrócić: ${spr.blad}`, { rzecz: c.rz.id });
      stany.push({ i, c, stara, rodzaj, obszar, cechy, odlozone, powod, n, spr, ktora });
      if (c.nowa) nowe.set(c.rz.id, { id: c.rz.id, rodzaj, obszar, cechy, odlozone: false });
    }
    // Publikacja jest skutkiem całej czynności, więc liczy się ze wszystkich stanów po zapisie naraz, zanim padnie
    // pytanie o prawo do każdej rzeczy z osobna.
    if (this._publikuje(stany.map((s) => ({ id: s.c.rz.id, rodzaj: s.rodzaj, obszar: s.obszar, cechy: s.cechy, zNatury: s.n ? s.n.cecha : null,
      przed: Number.isInteger(s.c.przed) ? s.c.przed : (s.stara ? this._jawnoscW(s.stara.obszar ?? null) : 0) })))) {
      const odm = this._odmowaPublikacji(kto, przez, publikuj, opis);
      if (odm) return odm;
    }
    const lista = [];
    for (const s of stany) {
      const { i, c, stara, rodzaj, obszar, cechy, odlozone, powod, n, spr, ktora } = s;
      for (const k of [kto, ...(przez ? [przez] : [])]) {
        const o = this.ocen(k, { stara, rodzaj, obszar, cechy, systemowe: c.systemowe === true });
        if (o.tryb !== 'skutek') return blad(o.tryb === 'odmowa' ? o.status : 403, `tej czynności nie da się zrobić w całości: ${c.nowa ? ktora : 'zmiana rzeczy ' + c.rz.id} nie miałaby tu skutku${o.powod ? ' (' + o.powod + ')' : ''}`, c.nowa ? {} : { rzecz: c.rz.id });
      }
      const p = await this.r.przygotujPolozenie({ op: `${op}.${i}`, rodzaj, tresc: trescRzeczy({ obszar, cechy, odlozone, powod, zNatury: n ? n.cecha : null }), glowa: 'rzecz:' + c.rz.id, wersja: stara ? stara.wersja : null });
      if (!p.ok) return p;
      lista.push({ p, id: c.rz.id, rodzaj, obszar, cechy, odlozone, ksztalt: spr.ksztalt });
    }
    if (!lista.length) return { ok: true, powtorzone: false, ...wynik, rzeczy: 0 };
    return this._zatwierdz(kto, lista, slad, { ...wynik, rzeczy: lista.length });
  }
  // Czy ta czynność (ten uczestnik, ten op) już raz coś zapisała: wtedy jej ponowienie niczego nie robi drugi raz.
  _juzZapisala(kto, op) { return this.q(`SELECT 1 AS j FROM akty WHERE kto = ? AND op = ?`, kto, op + '.0.p').length > 0; }

  async _cofnijGest(kto, c, slad) {
    if (typeof c.cofany !== 'string' || !GEST.test(c.cofany)) return blad(400, 'cofany: znak gestu, który ma być cofnięty (ten sam, który niosły jego ruchy w polu gest)');
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    if (this._juzZapisala(kto, c.op)) return { ok: true, powtorzone: true, skutek: 'cofniety-gest', gest: c.cofany };
    let czyj = kto;
    if ('czyj' in c) {
      if (this.rola(kto) !== 'wlasciciel') return blad(403, 'cudzy gest cofa tylko właściciel');
      if (!poprawneImie(c.czyj)) return blad(400, 'czyj: imię uczestnika, którego gest ma być cofnięty');
      czyj = c.czyj;
    }
    const ruszone = this.gestDla(czyj, c.cofany, 'czyj' in c ? undefined : (przezZ(slad) || undefined));
    if (!ruszone.length) return blad(404, `nie ma gestu ${c.cofany} wśród czynności uczestnika ${czyj}`);
    if (ruszone.length > NAJWIECEJ_W_GESCIE) return blad(413, `gest ruszył ${ruszone.length} rzeczy, a jednym krokiem cofa się najwyżej ${NAJWIECEJ_W_GESCIE}`);
    const widzi = this._oczy(kto, przezZ(slad));
    const zmienione = [], cele = [];
    for (const x of ruszone) {
      const rz = widzi(x.rzecz);
      if (!rz || rz.wersja !== x.po) { zmienione.push(x.rzecz); continue; }
      if (x.przed === null) { if (!rz.odlozone) cele.push({ rz, rodzaj: rz.rodzaj, obszar: rz.obszar, cechy: rz.cechy, odlozone: true, powod: 'cofnięty gest, w którym ta rzecz powstała' }); continue; }
      const d = this._zeZapisu(x.przed);
      if (!d || !widzi.dawna(d)) { zmienione.push(x.rzecz); continue; }
      // granica publikacji jak przy cofnięciu jednej rzeczy (_przestaw)
      cele.push({ rz, ...d, przed: this._przedDawnej(rz, d) });
    }
    if (zmienione.length) return blad(409, `${zmienione.length === 1 ? 'jedna rzecz z tego gestu zmieniła się' : 'część rzeczy z tego gestu zmieniła się'} po nim (albo nie jest już dla Ciebie dostępna); cofnięcie całego gestu nadpisałoby późniejszą zmianę, więc nie cofam niczego`, { zmienione });
    return this._zapiszWiele(kto, c.op, slad, cele, { skutek: 'cofniety-gest', gest: c.cofany }, { publikuj: c.publikuj === true, opis: 'cofnięcie tego gestu pokazałoby coś większemu gronu niż dotąd' });
  }

  // Powrót do zapisanego układu (rzecz chwila/1: nazwa, widok, akt): położenia widoku wracają do stanu z tamtej chwili.
  // Zapisuje się tylko różnica, jedną czynnością; ze znakiem gestu sam powrót daje się cofnąć.
  async _przywrocUklad(kto, c, slad) {
    if (typeof c.chwila !== 'string' || !ID.test(c.chwila)) return blad(400, 'chwila: identyfikator zapisanego układu (rzecz rodzaju chwila/1)');
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    if (this._juzZapisala(kto, c.op)) return { ok: true, powtorzone: true, skutek: 'przywrocony-uklad', chwila: c.chwila };
    const widzi = this._oczy(kto, przezZ(slad));
    const ch = widzi(c.chwila);
    if (!ch || nazwaRodzaju(ch.rodzaj) !== 'chwila' || ch.odlozone) return blad(404, `nie ma zapisanego układu ${c.chwila}`);
    const { akt, widok } = ch.cechy;
    if (!Number.isInteger(akt) || akt < 0 || akt > this.ostatniNr()) return blad(422, 'zapisany układ wskazuje akt, którego w tym Miejscu nie ma');
    const polozenia = [
      ...this.wszystkie({ rodzaj: 'miejsce', gdzie: { widok }, odlozone: 'razem' }),
      ...this.wszystkie({ rodzaj: 'grupa', gdzie: { widok }, odlozone: 'razem' }),
    ];
    // Okna płótna (okno/2) wracają razem z kartami, ale tylko okna tego, kto przywraca: cudze okno zmienia tylko jego
    // właściciel, a jedna rzecz bez skutku odrzuciłaby cały gest (_zapiszWiele). Powrót wołany z narzędzia w oknie nie
    // rusza okien wcale, bo okna otwiera i przesuwa ręka, nie inne okno (reguła osobistego okna w ocen()).
    const okna = przezZ(slad) ? [] : this.wszystkie({ rodzaj: 'okno/2', gdzie: { widok, czyje: kto } });
    if (polozenia.length + okna.length > NAJWIECEJ_W_GESCIE) return blad(413, `widok ma ${polozenia.length} położeń${okna.length ? ` i ${okna.length} Twoich okien` : ''}, a jedną czynnością wraca najwyżej ${NAJWIECEJ_W_GESCIE}`);
    const cele = [], stany = this._stanyNa([...polozenia, ...okna].map((p) => p.id), akt);
    for (const p of polozenia) {
      const rz = widzi(p.id);
      if (!rz) continue;
      const d = stany.get(rz.id) || null;
      // układ z chwili, w której położenia leżały poza tym, do czego piszący ma wstęp, nie jest drogą do tamtej przeszłości
      if (d && !widzi.dawna(d)) return blad(409, 'zapisany układ sięga chwili, w której te położenia leżały poza tym, do czego masz wstęp; nie przywracam niczego');
      if (!d) { if (!rz.odlozone) cele.push({ rz, rodzaj: rz.rodzaj, obszar: rz.obszar, cechy: rz.cechy, odlozone: true, powod: 'nie było tego położenia w przywróconym układzie' }); continue; }
      if (d.rodzaj === rz.rodzaj && d.odlozone === !!rz.odlozone && JSON.stringify(d.cechy) === JSON.stringify(rz.cechy)) continue;
      cele.push({ rz, ...d, przed: this._przedDawnej(rz, d) });
    }
    // Przywrócenie układu nigdy nie zamyka okna (atak Fable na kształt okna płótna, jego § 14, 27 XI 2026). Zapisany układ
    // jest rodzajem układu, więc tam, gdzie agentom wolno porządkować, założy go także agent, z dowolnym aktem; okno
    // potraktowane jak położenie karty zostałoby wtedy odłożone, a strona zamknęłaby świat otwarty po tamtej chwili.
    // Dlatego okno, którego wtedy nie było (albo było odłożone), zostaje, jak jest. Okno, które było, dostaje tamto
    // położenie, rozmiar i zwinięcie, a otwarte jest, gdy było otwarte wtedy albo jest teraz. Zamknięte od tamtej pory
    // może więc wrócić, ale stronę otwiera wyłącznie reguła oknoWracaSamo (public/okna.mjs): własne okno, w tej wersji
    // narzędzia, którą otworzyła ręka. Dlatego okno otwarte teraz zostaje przy dzisiejszej wersji narzędzia, a zamknięte
    // dostaje tamtą: po zmianie narzędzia samo się nie otworzy.
    for (const o of okna) {
      const rz = widzi(o.id);
      if (!rz) continue;
      const d = stany.get(rz.id) || null;
      if (!d || d.odlozone || d.rodzaj !== rz.rodzaj) continue;
      if (!widzi.dawna(d)) return blad(409, 'zapisany układ sięga chwili, w której te położenia leżały poza tym, do czego masz wstęp; nie przywracam niczego');
      const teraz = rz.cechy, wtedy = d.cechy || {};
      const cechy = { ...teraz };
      for (const k of ['x', 'y', 'szer', 'wys', 'zwiniete']) { if (wtedy[k] === undefined) delete cechy[k]; else cechy[k] = wtedy[k]; }
      cechy.otwarte = teraz.otwarte === true || wtedy.otwarte === true;
      if (teraz.otwarte !== true) { if (wtedy.wersja_goscia === undefined) delete cechy.wersja_goscia; else cechy.wersja_goscia = wtedy.wersja_goscia; }
      if (JSON.stringify(cechy) === JSON.stringify(teraz)) continue;
      cele.push({ rz, rodzaj: rz.rodzaj, obszar: rz.obszar, cechy, przed: this._przedDawnej(rz, d) });
    }
    return this._zapiszWiele(kto, c.op, slad, cele, { skutek: 'przywrocony-uklad', chwila: ch.id, akt }, { publikuj: c.publikuj === true, opis: 'powrót do tego układu pokazałby coś większemu gronu niż dotąd' });
  }

  // --- warianty (19 XI 2026): kopia z pochodzeniem, powrót kopii do źródła, punkt zapisu -------------------------
  // Jego presety jego słowami (18 XI 21:34 i 23:18, rejestr poz. 193 i 204): domyślny prowadzą agenci; on go kopiuje,
  // nazywa swoim, psuje, zapisuje ciekawy układ i wraca do niego albo do domyślnego, a wszystkie jego presety odnoszą
  // się do tego samego domyślnego. Do 19 XI kopia była dwoma ruchami i nie wiedziała, skąd przyszła, a zapisany układ
  // umiał tylko widok (pomiar: opus-code/narzedzia/presety-jego-scenariusz.mjs we wspólnej pamięci agentów).

  // Jak jawny jest obszar: 0 widzi tylko właściciel, 1 uczestnicy, 2 wszyscy (z dziedziczeniem, jak przy widoczności).
  // `mapa` (id -> {rodzaj, obszar, cechy}): świat, w którym te rzeczy mają już stan po zapisie.
  _jawnoscW(obszar, mapa = null) {
    let w = null;
    try { w = this.ustawienie(obszar ?? null, 'widzi', mapa ? (id) => (mapa.has(id) ? mapa.get(id) : this.rzecz(id)) : undefined).wartosc; } catch { w = null; }
    return Object.hasOwn(JAWNOSC, w) ? JAWNOSC[w] : 0;
  }
  _jawnosc(obszar) { return this._jawnoscW(obszar); }

  // Przy jakiej jawności treść dawnego stanu rzeczy `d` była dotąd widoczna, gdy wraca on na miejsce dzisiejszej `rz`:
  // rzecz i to, co leży przy niej, widać dziś tam, gdzie leży; dawną treść widać było tam, gdzie leżała wtedy. Stan, który
  // nie wie, gdzie leżał (rzecz z natury sprzed 18 XI 2026), liczy się jako zamknięty, jak przy czytaniu (`dla().wersja`).
  _przedDawnej(rz, d) {
    return Math.min(this._jawnoscW(rz.obszar ?? null), d.obszar_nieznany ? 0 : this._jawnoscW(d.obszar ?? null));
  }

  // Publikacja jest skutkiem, nie gestem (werdykt 68 po niezależnym ataku, 20 XI 2026). Ruch pośredni publikuje, gdy po
  // zapisie jakąś treść widzi szersze grono niż przedtem: rzecz trafia jawniej, niż była dotąd widoczna jej treść (`przed`
  // liczy wołający), albo obszar sam staje się jawniejszy (zmiana `widzi` albo rodzica), a z nim wszystko, co w nim leży.
  // Do 20 XI granica patrzyła tylko na obszar, w którym leży rzecz, i tylko przy kopii: "wróć do domyślnego" na obszarze
  // przepisywało jego `widzi` bez pytania (B11c), a powrót do punktu wynosił schowany preset do jawnego razem z tym, co
  // dołożono przy nim w ukryciu (A2b). Rzeczy, które z natury leżą z przeniesioną, idą za nią w tym samym zapisie
  // (_pociagnij), więc ich widoczność zmienia się tak samo jak jej: pytanie o nią zawiera pytanie o nie.
  // stany: [{id, rodzaj, obszar, cechy, przed, zNatury}]
  _publikuje(stany) {
    const glowny = this.r.meta('obszar_glowny');
    const mapa = new Map(stany.map((s) => [s.id, { id: s.id, rodzaj: s.rodzaj, obszar: s.obszar ?? null, cechy: s.cechy || {} }]));
    // rzecz z natury leży tam, gdzie rzecz wskazana; gdy tamta zmienia się w tym samym zapisie, liczy się jej nowe miejsce
    const gdzie = (s) => {
      const d = s.zNatury && s.cechy ? mapa.get(s.cechy[s.zNatury]) : null;
      if (!d) return s.obszar ?? null;
      return d.rodzaj === 'obszar/1' ? (d.id === glowny ? null : d.id) : (d.obszar ?? null);
    };
    for (const s of stany) {
      if (this._jawnoscW(gdzie(s), mapa) > s.przed) return true;
      if (s.rodzaj === 'obszar/1') {
        const byl = this.rzecz(s.id);
        if (byl && byl.rodzaj === 'obszar/1' && this._jawnoscW(s.id, mapa) > this._jawnoscW(s.id)) return true;
      }
    }
    return false;
  }

  // Publikuje tylko właściciel (także nie przez cudze okno), i tylko jawnie: publikuj: true. `opis` mówi, co ten ruch
  // by pokazał; odmowa nie nazywa żadnej rzeczy ani obszaru, których piszący nie widzi.
  _odmowaPublikacji(kto, przez, publikuj, opis = null, rada = '') {
    const co = opis || 'po tym ruchu coś zobaczy więcej osób niż dotąd';
    for (const k of [kto, ...(przez ? [przez] : [])]) if (this.rola(k) !== 'wlasciciel') return blad(403, `${co}: to jest publikacja, a publikuje tylko właściciel${rada}`);
    if (publikuj !== true) return blad(409, `${co}: to jest publikacja; jeśli jej chcesz, powtórz ruch z "publikuj": true`, { publikacja: true, potwierdz: 'publikuj' });
    return null;
  }

  // Po odniesieniu (indeks cel+cecha), nie przez spis z filtrem po cesze: o pochodzenie pyta każdy odczyt rzeczy pod
  // adresem, a spis przechodziłby wszystkie pochodzenia w Miejscu i czytał zapis każdego z nich, więc odczyt dowolnej
  // rzeczy drożałby z liczbą kopii (pomiar 19 XI: 300 kopii, 300 wierszy rzeczy i 300 zapisów na jeden odczyt).
  // Ufamy tylko pochodzeniu, które urodziło się razem z kopią, jednym ruchem kopiuj: pierwsze akty kopii i pochodzenia
  // ma ten sam wykonawca i ta sama czynność (op.0 i op.1, zob. _zapiszWiele). Ręką pochodzenia położyć się nie da (ocen);
  // to drugi zamek na wypadek drogi, której dziś nie znamy (wwóz, przyszły ruch), bo znak "nowsze" i powrót kopii do
  // źródła stoją na tej jednej danej (niezależny atak na warianty, 20 XI 2026, B11c).
  _pochodzenieKopii(id) {
    const w = this.q(`SELECT o.od FROM odniesienia o JOIN rzeczy r ON r.id = o.od WHERE o.cel = ? AND o.cecha = 'kopia' AND r.rodzaj = 'pochodzenie/1' AND r.odlozone = 0 ORDER BY o.od LIMIT 1`, id)[0];
    if (!w) return null;
    const a = this.q(`SELECT (SELECT kto || '|' || op FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr LIMIT 1) AS p, (SELECT kto || '|' || op FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr LIMIT 1) AS k`, 'rzecz:' + w.od, 'rzecz:' + id)[0];
    const razem = a && typeof a.p === 'string' && typeof a.k === 'string' && a.p.endsWith('.1.p') && a.k.endsWith('.0.p') && a.p.slice(0, -4) === a.k.slice(0, -4);
    return razem ? this.rzecz(w.od) : null;
  }

  // Skąd jest ta kopia i czy jej źródło ma nowszą wersję (krok 9 jego presetów: domyślny się zmienił), liczone przy
  // czytaniu, bez żadnego zapisu. Identyfikatora źródła nie podaje temu, kto źródła nie widzi.
  pochodzenieDla(id, kto) {
    const p = this._pochodzenieKopii(id);
    if (!p || p.cechy.z === id) return null; // pochodzenie z samej siebie nic nie mówi
    const zr = this.rzecz(p.cechy.z, { dla: kto ?? null });
    if (!zr) return { widac_zrodlo: false };
    return { z: zr.id, wersja: p.cechy.wersja, wersja_zrodla: zr.wersja, nowsze: !zr.odlozone && zr.wersja !== p.cechy.wersja, zrodlo_odlozone: !!zr.odlozone };
  }

  // Kopia dowolnej rzeczy razem z jej pochodzeniem, jednym gestem (wszystko albo nic). Treść kopii to treść źródła
  // z `zmien`, tytuł z `nazwa` albo tytuł źródła z dopiskiem "kopia". Obszar jak przy zwykłej nowej rzeczy, chyba że
  // podany. Granica: kopia do obszaru jawniejszego niż źródło jest publikacją, więc robi ją tylko właściciel, i to bez
  // pochodzenia, które zdradzałoby identyfikator źródła tym, którzy źródła nie widzą.
  async _kopiuj(kto, c, slad) {
    if (typeof c.rzecz !== 'string' || !ID.test(c.rzecz)) return blad(400, 'rzecz: identyfikator rzeczy do skopiowania (26 znaków)');
    if ('nazwa' in c && (typeof c.nazwa !== 'string' || !c.nazwa.trim() || c.nazwa.length > 300)) return blad(400, 'nazwa: tytuł kopii, napis do 300 znaków; pomiń, a kopia dostanie tytuł źródła z dopiskiem "kopia"');
    if ('obszar' in c && c.obszar !== null && !(typeof c.obszar === 'string' && ID.test(c.obszar))) return blad(400, 'obszar: identyfikator obszaru kopii (26 znaków) albo null dla głównego; pomiń, a kopia trafi tam, gdzie trafia Twoja zwykła nowa rzecz');
    if ('zmien' in c && (!c.zmien || typeof c.zmien !== 'object' || Array.isArray(c.zmien))) return blad(400, 'zmien: obiekt z cechami, które kopia ma mieć inne niż źródło');
    if (c.zmien) { const wada = wadaSurowej(c.zmien); if (wada) return blad(400, 'zmien: ' + wada); }
    if ('publikuj' in c && c.publikuj !== true) return blad(400, PUBLIKUJ);
    const przez = przezZ(slad);
    const bez = this._bezPrawa(kto, przez);
    if (bez) return bez;
    const widzi = this._oczy(kto, przez);
    // Ponowienie oddaje tę samą kopię, nawet gdy źródło zmieniło się od tamtej chwili: identyfikator kopii stoi
    // w pierwszym zapisie tej czynności. Ta sama czynność to ten sam op i ta sama prośba: źródło, nazwa, obszar, zmiany
    // i to, kto otworzył okno (gość jest wspólny dla wszystkich otwierających). Odcisk prośby wchodzi do identyfikatora
    // kopii, więc inna prośba pod tym samym op dostaje 409, a nie cudzą kopię (uwagi A4e–A4g niezależnego ataku, 20 XI).
    const odcisk = kanon([c.rzecz, c.nazwa ?? null, 'obszar' in c ? c.obszar : '-', c.zmien ?? null, przez ?? null]);
    const idZOp = await idZ('kopia', kto, c.op, odcisk);
    if (this._juzZapisala(kto, c.op)) {
      const g = this.q(`SELECT glowa FROM akty WHERE kto = ? AND op = ?`, kto, c.op + '.0.p')[0];
      const id = g && typeof g.glowa === 'string' && g.glowa.startsWith('rzecz:') ? g.glowa.slice(6) : null;
      const kopia = id ? widzi(id) : null;
      // rodzaj z kluczem tożsamości ma identyfikator z cech, nie z op: wtedy prośbę poznaje się po źródle w pochodzeniu
      const kk = kopia ? this.ksztaltDla(kopia.rodzaj) : null;
      const p0 = kopia && kk && Array.isArray(kk.klucz) ? this._pochodzenieKopii(id) : null;
      if (!kopia || (id !== idZOp && !(p0 && p0.cechy.z === c.rzecz))) return blad(409, 'ten op należy już do innej czynności; nowa czynność potrzebuje nowego op');
      return { ok: true, powtorzone: true, skutek: 'skopiowane', rzecz: id };
    }
    const zr = widzi(c.rzecz);
    if (!zr) return blad(404, `nie ma rzeczy ${c.rzecz}`);
    if (NIE_DO_KOPII.includes(nazwaRodzaju(zr.rodzaj))) return blad(422, `rzeczy rodzaju ${zr.rodzaj} się nie kopiuje: kopia byłaby drugą rzeczą o tym samym znaczeniu, a nie wariantem`);
    if (zr.odlozone) return blad(409, 'ta rzecz jest odłożona; przywróć ją, jeśli chcesz z niej zrobić kopię');
    const k = this.ksztaltDla(zr.rodzaj);
    const tytul = (k && k.tytul) || 'nazwa';
    const defT = k && k.cechy ? k.cechy[tytul] : null;
    // Dopisek "(kopia)" i własna nazwa trafiają tylko w tytuł, który jest nazwą. Tytułem wartości jest pokrętło, którego
    // dotyczy, czyli tożsamość, nie podpis: dopisek psuł każdą kopię wartości (uwaga A4h niezależnego ataku, 20 XI).
    const tytulNazwa = tytul === 'nazwa' && (defT === 'tekst' || (defT && typeof defT === 'object' && defT.typ === 'tekst'));
    const cechy = { ...zr.cechy, ...(c.zmien || {}) };
    if (typeof c.nazwa === 'string') {
      if (!tytulNazwa) return blad(422, `tytułem rzeczy rodzaju ${zr.rodzaj} jest cecha ${tytul}, a nie nazwa; jeśli kopia ma mieć inną, podaj ją w zmien`);
      cechy[tytul] = c.nazwa.trim();
    } else if (tytulNazwa && !(c.zmien && Object.hasOwn(c.zmien, tytul)) && typeof zr.cechy[tytul] === 'string') {
      cechy[tytul] = (zr.cechy[tytul] + ' (kopia)').slice(0, 300);
    }
    const rola = this.rola(kto);
    // Obszar jak przy zwykłej nowej rzeczy: jego kopia w obszarze głównym (tam agenci tylko proponują, więc jego preset
    // jest jego), kopia agenta w Nowych. Domyślny obszar nigdy nie jest publikacją: gdy główny jest jawniejszy niż
    // źródło, jego kopia ląduje obok źródła.
    const zrObszar = zr.obszar ?? null;
    let obszar;
    if ('obszar' in c) obszar = c.obszar;
    else if (rola === 'wlasciciel') obszar = this._jawnosc(null) > this._jawnosc(zrObszar) ? zrObszar : null;
    else obszar = this.r.meta('obszar_nowe') || null;
    let n = this._zNatury(zr.rodzaj, cechy);
    if (n && !n.brak && !widzi(cechy[n.cecha])) n = { cecha: n.cecha, brak: true };
    if (n && n.brak) return blad(400, `cecha ${n.cecha} musi wskazywać istniejącą rzecz: od niej rzecz rodzaju ${zr.rodzaj} bierze obszar`);
    if (n) {
      if ('obszar' in c && (c.obszar ?? null) !== n.obszar) return blad(400, `rzecz rodzaju ${zr.rodzaj} leży zawsze w obszarze rzeczy z cechy ${n.cecha}; pomiń obszar albo zmień ${n.cecha} w zmien`);
      obszar = n.obszar;
    }
    if (obszar !== null) { const o = widzi(obszar); if (!o || o.rodzaj !== 'obszar/1') return blad(404, `nie ma obszaru ${obszar}`); }
    const zKlucza = await this._idZKlucza(zr.rodzaj, k, cechy);
    const idKopii = zKlucza || idZOp;
    if (this.rzecz(idKopii)) return blad(409, zKlucza ? `rzecz rodzaju ${zr.rodzaj} bierze tożsamość z cech (${k.klucz.join(', ')}), a rzecz o takich cechach już jest; podaj w zmien inne wartości tych cech` : 'ten op założył już inną rzecz; nowa kopia potrzebuje nowego op');
    // Ta sama granica co przy każdym ruchu pośrednim (_publikuje): treść źródła była widoczna tam, gdzie leży źródło.
    const przed = this._jawnoscW(zrObszar);
    const publikacja = this._publikuje([{ id: idKopii, rodzaj: zr.rodzaj, obszar, cechy, przed, zNatury: n ? n.cecha : null }]);
    if (publikacja) {
      const odm = this._odmowaPublikacji(kto, przez, c.publikuj, 'kopia trafiłaby tam, gdzie widzi ją więcej osób niż źródło', '; zrób kopię w obszarze widocznym jak źródło albo mniej');
      if (odm) return odm;
    }
    // Kopia pracy z narzędzia to czyjaś wersja tej pracy, więc sama mówi, z czego powstała: po tym twarz wpuszcza ją w okno, które właściciel
    // ma otwarte. 22 XII 2026 świeży agent odpowiedział na słowo dobrą paletą przez kopiuj i nikt jej nie zobaczył. Wersję mówimy tylko wtedy,
    // gdy ją znamy: cały stan podany w `zmien` mógł wyrosnąć z wersji czytanej wcześniej. Kopia wersji innego agenta idzie do tej samej pracy
    // właściciela co ona, nie do niej samej. Z nowym stanem nie zostaje to, co opisywało dawny: obraz i zapiski o tym, co już weszło.
    if (zr.rodzaj === 'siedlisko/1') {
      const ma = (n) => !!c.zmien && Object.hasOwn(c.zmien, n);
      const zmienilStan = ma('stan') || ma('stan_zapis');
      if (!ma('razem')) delete cechy.razem; // zgoda dotyczy tej jednej pracy, nie jej kopii
      if (ma('stan') && !ma('stan_zapis')) { delete cechy.stan_zapis; delete cechy.stan_rozmiar; }
      if (ma('stan_zapis') && !ma('stan')) delete cechy.stan;
      if (zmienilStan) for (const n of ['obraz', 'wzieto', 'bez']) if (!ma(n)) delete cechy[n];
      if (!publikacja && !ma('z')) {
        const jego = zr.utworzyl === this.wlasciciel || typeof zr.cechy.z !== 'string';
        if (jego) cechy.z = zr.id;
        if (!ma('z_wersji')) { if (zmienilStan) delete cechy.z_wersji; else if (jego) cechy.z_wersji = zr.wersja; }
      }
    }
    const cele = [{ nowa: true, rz: { id: idKopii }, rodzaj: zr.rodzaj, obszar, cechy, odlozone: false, przed }];
    const kp = this.ksztaltDla('pochodzenie/1');
    let idPoch = null;
    if (!publikacja && kp) {
      const cp = { kopia: idKopii, z: zr.id, wersja: zr.wersja };
      idPoch = await this._idZKlucza('pochodzenie/1', kp, cp);
      cele.push({ nowa: true, rz: { id: idPoch }, rodzaj: 'pochodzenie/1', obszar, cechy: cp, odlozone: false, przed, systemowe: true });
    }
    return this._zapiszWiele(kto, c.op, slad, cele, { skutek: 'skopiowane', rzecz: idKopii, z: zr.id, wersja_zrodla: zr.wersja, pochodzenie: idPoch, ...(publikacja ? { publikacja: true } : {}) },
      { publikuj: c.publikuj === true, opis: 'kopia trafiłaby tam, gdzie widzi ją więcej osób niż źródło' });
  }

  // Powrót kopii do dzisiejszej treści jej źródła (jego "wrócić do domyślnego agentów"), jednym gestem: kopia dostaje
  // treść źródła z zachowanym tytułem, a pochodzenie wersję źródła. Jego wersje zostają w historii kopii.
  async _doZrodla(kto, c, slad, stara, poch) {
    // Ponowienie tej samej czynności: jej pierwszy zapis zmienił tę kopię albo jej pochodzenie (nie założył niczego).
    // Op z kopiuj albo z powrotu innej kopii to inna czynność i 409, a nie cichy sukces (uwaga A4f niezależnego ataku).
    if (this._juzZapisala(kto, c.op)) {
      const a = this.q(`SELECT glowa, z_zapisu FROM akty WHERE kto = ? AND op = ?`, kto, c.op + '.0.p')[0];
      const ta = a && a.z_zapisu !== null && (a.glowa === 'rzecz:' + stara.id || a.glowa === 'rzecz:' + poch.id);
      return ta ? { ok: true, powtorzone: true, skutek: 'domyslny-ze-zrodla', rzecz: stara.id } : blad(409, 'ten op należy już do innej czynności; nowa czynność potrzebuje nowego op');
    }
    if ('publikuj' in c && c.publikuj !== true) return blad(400, PUBLIKUJ);
    const widzi = this._oczy(kto, przezZ(slad));
    const zr = widzi(poch.cechy.z);
    if (!zr) return blad(409, 'tej kopii nie ma do czego przywrócić: jej źródła nie ma albo leży tam, dokąd nie masz wstępu');
    if (zr.odlozone) return blad(409, 'źródło tej kopii jest odłożone; nie ma dzisiejszej treści, do której dałoby się wrócić');
    if (zr.rodzaj !== stara.rodzaj) return blad(409, `źródło jest dziś rodzaju ${zr.rodzaj}, a kopia ${stara.rodzaj}; powrót przeniósłby treść innego rodzaju`);
    const k = this.ksztaltDla(stara.rodzaj);
    const tytul = (k && k.tytul) || 'nazwa';
    const cechy = { ...zr.cechy };
    if (Object.hasOwn(stara.cechy, tytul)) cechy[tytul] = stara.cechy[tytul];
    // Źródło mogło od kopii zejść głębiej (właściciel je schował), więc powrót do niego bywa publikacją, choć nikt nie
    // wybierał obszaru. Ta sama granica co przy każdym ruchu pośrednim (_publikuje): treść źródła była widoczna tam,
    // gdzie leży źródło, a kopia zostaje, gdzie leży.
    const przed = Math.min(this._jawnoscW(stara.obszar ?? null), this._jawnoscW(zr.obszar ?? null));
    const opis = 'kopia leży jawniej niż jej źródło, więc wzięcie dzisiejszej treści źródła pokazałoby ją większemu gronu';
    if (this._publikuje([{ id: stara.id, rodzaj: stara.rodzaj, obszar: stara.obszar ?? null, cechy, przed }])) {
      const odm = this._odmowaPublikacji(kto, przezZ(slad), c.publikuj, opis);
      if (odm) return odm;
    }
    const juzTresc = kanon(cechy) === kanon(stara.cechy) && !stara.odlozone;
    if (juzTresc && poch.cechy.wersja === zr.wersja) return blad(409, 'ta kopia jest już w wersji domyślnej: ma dzisiejszą treść swojego źródła');
    const cele = [];
    if (!juzTresc) cele.push({ rz: stara, rodzaj: stara.rodzaj, obszar: stara.obszar ?? null, cechy, odlozone: false, przed });
    if (poch.cechy.wersja !== zr.wersja) cele.push({ rz: poch, rodzaj: poch.rodzaj, obszar: poch.obszar ?? null, cechy: { ...poch.cechy, wersja: zr.wersja }, przed, systemowe: true });
    return this._zapiszWiele(kto, c.op, slad, cele, { skutek: 'domyslny-ze-zrodla', rzecz: stara.id, z: zr.id, wersja_zrodla: zr.wersja }, { publikuj: c.publikuj === true, opis });
  }

  // Powrót rzeczy do wersji zapamiętanej w punkcie zapisu (jego "wrócić do swojego zapisu"), jednym ruchem: pod spodem
  // zwykłe cofnięcie do tamtej wersji, z tym samym prawem, śladem i historią.
  async _wrocDoPunktu(kto, c, slad) {
    if (typeof c.punkt !== 'string' || !ID.test(c.punkt)) return blad(400, 'punkt: identyfikator punktu zapisu (rzecz rodzaju punkt/1)');
    const bez = this._bezPrawa(kto, przezZ(slad));
    if (bez) return bez;
    const p = this._oczy(kto, przezZ(slad))(c.punkt);
    if (!p || nazwaRodzaju(p.rodzaj) !== 'punkt' || p.odlozone) return blad(404, `nie ma punktu zapisu ${c.punkt}`);
    const { czego, wersja } = p.cechy;
    if (!Number.isInteger(wersja)) return blad(422, 'ten punkt zapisu nie ma liczby w polu wersja');
    // pod spodem cofnięcie, więc ta sama granica publikacji (_przestaw): publikuj: true przechodzi dalej
    return this._przestaw(kto, { op: c.op, co: 'cofnij', rzecz: czego, wersja: 'dowolna', do: wersja, powod: `powrót do punktu zapisu: ${String(p.cechy.nazwa || '').slice(0, 200)}`, ...(c.publikuj === true ? { publikuj: true } : {}) }, slad);
  }

  // Wspólny koniec każdej zmiany rzeczy: sprawdzenie treści, ocena prawa, potem zapis albo propozycja.
  // `brama` ({przed, publikuj, opis}) niesie ruch pośredni: wtedy przed oceną prawa pada pytanie o publikację (_publikuje).
  async _zmien(kto, op, slad, { co, stara, id, rodzaj, obszar, cechy, odlozone, powod, wersja, zWersji = null, brama = null }) {
    // Jedno miejsce dla wszystkich dróg zmiany (połóż, odłóż, przywróć, cofnij): rzecz, która z natury należy do innej,
    // leży tam, gdzie tamta leży dziś, a nie tam, gdzie leżała, gdy powstawała wersja, do której wracamy.
    const n = this._zNatury(rodzaj, cechy);
    if (n && !n.brak) obszar = n.obszar;
    const zNatury = n ? n.cecha : null;
    if (co === 'cofnij' || co === 'przywroc') {
      const wn = this._wadaNatury(rodzaj, cechy, stara ? stara.id : null, this._oczy(kto, przezZ(slad)));
      if (wn) return blad(409, 'dawna wersja nie przechodzi dzisiejszego sprawdzenia: ' + wn);
    }
    const spr = this._sprawdzTresc(rodzaj, cechy, obszar, stara, odlozone, this._oczy(kto, przezZ(slad)));
    if (!spr.ok) return co === 'cofnij' ? blad(409, 'dawna wersja nie przechodzi dzisiejszego sprawdzenia: ' + spr.blad, { bledy: spr.bledy }) : spr;
    if (brama && this._publikuje([{ id, rodzaj, obszar, cechy, przed: brama.przed, zNatury }])) {
      const odm = this._odmowaPublikacji(kto, przezZ(slad), brama.publikuj, brama.opis);
      if (odm) return odm;
    }
    // Obszar Drzwi (8 XII wieczorem, druga runda ataku na wejście z linku, Q3): sesja właściciela ustawiała mu widzi: wszyscy
    // albo go przenosiła, a wtedy obcy czytał identyfikatory poświadczeń i z identyfikatorem passkeya zapychał jego kubełek
    // w kroku wejdz. Zmienia go tylko zasiew (inną drogą zapisu) i drzwi.
    if (stara && stara.id === this.r.meta('obszar_drzwi') && !zDrzwi(slad)) return blad(403, DRZWI_ZAMKNIETE);
    // Poświadczenie: ręką (każdą, także właściciela) wolno je tylko odłożyć; resztę robią same drzwi ze znakiem Z_DRZWI.
    if ((rodzaj === 'poswiadczenie/1' || (stara && stara.rodzaj === 'poswiadczenie/1')) && !zDrzwi(slad)) {
      const odlozenie = co === 'odloz' && !!stara && stara.rodzaj === 'poswiadczenie/1' && rodzaj === 'poswiadczenie/1' && !stara.odlozone && odlozone === true;
      if (!odlozenie) return blad(403, TYLKO_DRZWI);
    }
    let ocena = this.ocen(kto, { stara, rodzaj, obszar, cechy, buduje: co === 'poloz' && !!stara && !odlozone });
    // Okno nie ma więcej prawa niż ten, kto je otworzył: z dwóch ocen (gościa i otwierającego) wygrywa słabsza.
    const przez = przezZ(slad);
    if (przez && ocena.tryb !== 'odmowa') {
      const jego = this.ocen(przez, { stara, rodzaj, obszar, cechy });
      if (jego.tryb === 'odmowa' || (jego.tryb === 'propozycja' && ocena.tryb === 'skutek')) ocena = jego;
    }
    // Trzecie osłabienie: wewnętrzny znak TYLKO_PROPOZYCJA sprowadza skutek do propozycji wymagającej właściciela
    // (a gdy ruch już był propozycją, dokłada wymaga: wlasciciel; odmowy nigdy nie wzmacnia).
    if (tylkoPropozycja(slad) && ocena.tryb !== 'odmowa') {
      ocena = ocena.tryb === 'skutek'
        ? { tryb: 'propozycja', wymaga: 'wlasciciel', powod: 'ta droga zawsze tylko proponuje: zmienia dopiero przyjęcie właściciela' }
        : { ...ocena, wymaga: 'wlasciciel' };
    }
    if (ocena.tryb === 'odmowa') return blad(ocena.status, ocena.powod);
    // Nowa wiadomość nie czeka na przyjęcie: przyjęta propozycja zapisuje rzecz ręką przyjmującego, więc wiadomość agenta
    // wychodziła podpisana jego imieniem, a do jego skrzynki nie trafiała wcale (atak Carbona S113-A1, 5 XII 2026).
    if (rodzaj === 'wiadomosc/1' && !stara && ocena.tryb === 'propozycja') return blad(403, 'wiadomość nie czeka na przyjęcie: po przyjęciu podpisałby ją przyjmujący. Połóż ją tam, gdzie kładziesz ze skutkiem: bez pola obszar trafi do obszaru Nowe');
    const uwagi = { ...(spr.nieznane.length ? { nieznane_cechy: spr.nieznane } : {}), ...(spr.bezKsztaltu ? { uwaga: `rodzaj ${rodzaj} nie ma kształtu: rzecz jest zapisana i widoczna, ale niczego w niej nie sprawdzono` } : {}) };
    if (ocena.tryb === 'skutek') {
      // Starsze karty pomijają kopie powyżej ich limitu także po 409. Brak pola zachowuje ostatnie kopie
      // tej samej osoby w tym samym obszarze. Jawne [] czyści. Wersja nadal chroni cały zapis.
      const zachowanoKopie = co === 'poloz' && rodzaj === 'stan-jaskini/1' && stara?.rodzaj === rodzaj
        && obszar === stara.obszar && cechy.czyje === stara.cechy.czyje
        && !Object.hasOwn(cechy, 'kopie') && Object.hasOwn(stara.cechy, 'kopie');
      if (zachowanoKopie) cechy = { ...cechy, kopie: stara.cechy.kopie };
      const p = await this.r.przygotujPolozenie({ op, rodzaj, tresc: trescRzeczy({ obszar, cechy, odlozone, powod, zNatury, zachowanoKopie }), glowa: 'rzecz:' + id, wersja: stara ? wersja : null });
      if (!p.ok) return p;
      return this._zatwierdz(kto, [{ p, id, rodzaj, obszar, cechy, odlozone, ksztalt: spr.ksztalt }], slad,
        { skutek: SKUTKI[co], rzecz: id, adres: '/rzecz/' + id, ...(zWersji ? { z_wersji: zWersji } : {}), ...uwagi });
    }
    // Propozycja kosztuje uwagę właściciela, więc jeden uczestnik nie może ich mnożyć bez końca: jedna czekająca na
    // rzecz i najwyżej NAJWIECEJ_CZEKAJACYCH naraz (uwaga drugiej linii do PR 35: agent w pętli zalałby listę "czeka").
    // Gdy propozycję wnosi automat z podpisem konkretnej linii (np. rozmowa.mjs z polem zagraj:), podpis rozdziela
    // kolizję na rzecz i limit czekających osobno dla każdej linii.
    const podpis = podpisZ(slad);
    if (stara) {
      // przy ruchu z okna "ta sama propozycja" to ta sama rzecz, ten sam gość i ten sam otwierający: gość jest wspólny
      // dla wszystkich, którzy otwierają to okno
      const juz = this.spis({ rodzaj: 'propozycja/1', gdzie: { od: kto, stan: 'czeka', rzecz: stara.id, ...(przez ? { przez } : {}) }, limit: 100 })
        .find((x) => (x.cechy.podpis || null) === (podpis || null));
      if (juz) return blad(409, `masz już czekającą propozycję zmiany tej rzeczy (${juz.id}); wycofaj ją (co: odrzuc) albo poczekaj na rozstrzygnięcie`, { propozycja: juz.id });
    }
    // Jeden licznik na uczestnika: jego propozycje złożone wprost i te z okien, które otworzył, razem. Przy ruchu
    // z okna liczy się otwierający, nie gość: gość jest wspólny dla wszystkich otwierających, więc licznik na gościa
    // pozwalał jednemu uczestnikowi zająć limit całego narzędzia (okno właściciela dostawało 429), a dwa osobne
    // liczniki dawały jednemu uczestnikowi dwa limity naraz (niezależny atak, 17 XI 2026).
    const czyja = przez || kto;
    const czeka = podpis && !przez
      ? this.ile({ rodzaj: 'propozycja/1', gdzie: { od: kto, podpis, stan: 'czeka' } })
      : this.ile({ rodzaj: 'propozycja/1', gdzie: { od: czyja, stan: 'czeka' } }) + this.ile({ rodzaj: 'propozycja/1', gdzie: { przez: czyja, stan: 'czeka' } });
    if (czeka >= NAJWIECEJ_CZEKAJACYCH) return blad(429, przez
      ? `z ruchów uczestnika ${przez} i z okien, które otworzył, czeka już ${NAJWIECEJ_CZEKAJACYCH} propozycji; najpierw trzeba je rozstrzygnąć`
      : podpis
        ? `dla linii ${podpis} czeka już ${NAJWIECEJ_CZEKAJACYCH} propozycji; najpierw trzeba je rozstrzygnąć`
        : `masz już ${NAJWIECEJ_CZEKAJACYCH} czekających propozycji (razem z tymi z okien, które otworzyłeś); wycofaj którąś (co: odrzuc) albo poczekaj, aż zostaną rozstrzygnięte`);
    // Bezpiecznik zbiorczy dla podpisanych propozycji pod wspólnym aktorem: pętla z nowymi nazwami `podpis` nie zaleje listy.
    if (podpis && !przez && this.ile({ rodzaj: 'propozycja/1', gdzie: { od: kto, stan: 'czeka' } }) >= NAJWIECEJ_CZEKAJACYCH * 4) {
      return blad(429, `od ${kto} czeka już ${NAJWIECEJ_CZEKAJACYCH * 4} propozycji wszystkich linii razem; najpierw trzeba je rozstrzygnąć`);
    }
    // propozycja: leży tam, gdzie leży rzecz, której dotyczy (albo tam, gdzie miała powstać nowa)
    const propId = await idZ('propozycja', kto, op);
    const obszarProp = stara ? stara.obszar : obszar;
    const cp = { od: kto, ...(przez ? { przez } : {}), ...(podpis ? { podpis } : {}), co, rodzaj, tresc: { obszar: obszar ?? null, cechy, ...(odlozone ? { odlozone: true, ...(powod ? { powod } : {}) } : {}) },
      ...(stara ? { rzecz: stara.id, wersja } : { nowa: id }), stan: 'czeka', ...(ocena.wymaga === 'wlasciciel' ? { wymaga: 'wlasciciel' } : {}), ...this._przypiete(rodzaj, cechy) };
    const p = await this.r.przygotujPolozenie({ op, rodzaj: 'propozycja/1', tresc: trescRzeczy({ obszar: obszarProp, cechy: cp }), glowa: 'rzecz:' + propId, wersja: null });
    if (!p.ok) return p;
    return this._zatwierdz(kto, [{ p, id: propId, rodzaj: 'propozycja/1', obszar: obszarProp, cechy: cp, odlozone: false, ksztalt: this.ksztaltDla('propozycja/1') }], slad,
      { skutek: 'propozycja', propozycja: propId, adres: '/rzecz/' + propId, powod: ocena.powod, kto_przyjmuje: ocena.wymaga === 'wlasciciel' ? 'wlasciciel' : 'wlasciciel albo uczestnik, który sam mógłby zrobić ten ruch ze skutkiem', ...uwagi });
  }

  // Propozycja, która włącza zestawy, pamięta ich wersje z chwili złożenia: kto ją przyjmuje, przyjmuje to, co oglądał
  // (linia wyglądu, 18 XI 2026: on przyjmuje motyw, który zobaczył; niezależny atak, 17 XI: autor mógł zmienić zestaw
  // między propozycją a przyjęciem).
  _przypiete(rodzaj, cechy) {
    if (rodzaj !== 'wartosc/1' || cechy.pokretlo !== POKRETLO_ZESTAWOW || !Array.isArray(cechy.wartosc)) return {};
    const p = {};
    for (const id of cechy.wartosc) { const z = typeof id === 'string' ? this.rzecz(id) : null; if (z && z.rodzaj === 'zestaw/1') p[id] = z.wersja; }
    return Object.keys(p).length ? { przypiete: p } : {};
  }

  // Pamięć podręczna spisu nie cofa się razem z bazą: po wycofanej czynności zapominamy ją, a następny odczyt policzy
  // ją z tego, co naprawdę zostało (21 XI 2026).
  _atomowo(fn) {
    try { return this.r.wTransakcji(fn); }
    catch (e) { this._k = null; this._pam = null; this._migSpis = null; this._prz = null; this._role = { nr: -1, mapa: new Map() }; throw e; }
  }

  // Dziennik i spis razem albo wcale: wyjątek w liczeniu spisu cofa także akty tej czynności (21 XI 2026).
  _zatwierdz(kto, lista, slad, wynik) { return this._atomowo(() => this._zatwierdzRazem(kto, lista, slad, wynik)); }

  _zatwierdzRazem(kto, lista, slad, wynik) {
    const z = this.r.zatwierdzPolozenia(kto, lista.map((x) => x.p), { slad: sladZ(slad) });
    if (!z.ok) return z;
    if (!z.powtorzone) lista.forEach((x, i) => this._projekcja(x.id, x.rodzaj, x.obszar, x.p.id, z.wyniki[i].wersja, kto, x.cechy, x.ksztalt, x.odlozone, z.wyniki[i].kiedy));
    const pierwsza = this.rzecz(lista[0].id);
    return { ok: true, powtorzone: z.powtorzone, ...wynik, wersja: pierwsza ? pierwsza.wersja : z.wyniki[0].wersja, ...(pierwsza ? { numer: pierwsza.numer } : {}) };
  }

  // Wiersz spisu dla jednej rzeczy. Czas bierze z aktu, nie z chwili liczenia, żeby spis odbudowany z dziennika
  // był co do znaku taki sam jak spis liczony na bieżąco.
  /* Pokolenie spisu: zmienia się, gdy rzecz zniknęła z rodzaju albo przeszła do innego obszaru tak, że pytanie „co ruszyło się po akcie N, w tym rodzaju” jej nie pokaże: zmiana rodzaju, przeniesienie razem z rodzicem,
     odbudowa spisu po wwozie. Kto trzyma coś policzone (dokument projektów, migawka rodzaju), liczy wtedy od nowa. Dziury znalazł Neon, 25 XII 2026: projekt zamieniony w słowo zostawał u gościa do pełnej godziny. */
  pokolenie() { return this.r.meta('pochodne:pokolenie') || ''; }
  _nowePokolenie(co) { this.r.ustawMeta('pochodne:pokolenie', `${co}:${this.ostatniNr()}:${this.r.teraz()}`); }

  _projekcja(id, rodzaj, obszar, zapis, akt, kto, cechy, ksztalt, odlozone = false, kiedy = null) {
    const t = kiedy ?? this.r.teraz();
    // Przekrój spisu idzie za zapisem: gdy rzecz zmienia przegródkę (nowa rzecz, inny obszar, odłożenie, przywrócenie),
    // wychodzi ze starej i wchodzi do nowej, w tabeli i w pamięci. Zmiana samej treści przegródki nie rusza.
    const bylo = this.q(`SELECT rodzaj, obszar, odlozone FROM rzeczy WHERE id = ?`, id)[0] || null;
    const nowa = [rodzaj, obszar ?? '', odlozone ? 1 : 0];
    const stara = bylo ? [bylo.rodzaj, bylo.obszar ?? '', bylo.odlozone ? 1 : 0] : null;
    if (bylo && bylo.rodzaj !== rodzaj) this._nowePokolenie('rodzaj');
    if (!stara || stara[0] !== nowa[0] || stara[1] !== nowa[1] || stara[2] !== nowa[2]) {
      if (stara) this.r.sql.exec(`UPDATE przekroj SET ile = ile - 1 WHERE rodzaj = ? AND obszar = ? AND odlozone = ?`, ...stara);
      this.r.sql.exec(`INSERT INTO przekroj (rodzaj, obszar, odlozone, ile) VALUES (?, ?, ?, 1) ON CONFLICT(rodzaj, obszar, odlozone) DO UPDATE SET ile = ile + 1`, ...nowa);
      if (this._prz) {
        if (stara) doliczPrzekroj(this._prz, bylo.rodzaj, bylo.obszar, bylo.odlozone, -1);
        doliczPrzekroj(this._prz, rodzaj, obszar ?? null, odlozone ? 1 : 0, 1);
      }
    }
    this.r.sql.exec(`INSERT INTO rzeczy (id, rodzaj, obszar, zapis, akt, numer, odlozone, szukane, utworzyl, utworzono, zmienil, zmieniono) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET rodzaj = excluded.rodzaj, obszar = excluded.obszar, zapis = excluded.zapis, akt = excluded.akt, numer = rzeczy.numer + 1,
        odlozone = excluded.odlozone, szukane = excluded.szukane, zmienil = excluded.zmienil, zmieniono = excluded.zmieniono`,
      id, rodzaj, obszar ?? null, zapis, akt, odlozone ? 1 : 0, doSzukania(cechy), kto, t, kto, t);
    this._odniesienia(id, rodzaj, cechy, ksztalt);
    if (rodzaj === 'wiadomosc/1' && !bylo) this._adresuj(id, cechy, kto, akt);
    // Rzeczy, które z natury leżą z tą rzeczą, idą za nią w tej samej chwili (ich zapisy się nie zmieniają, bo obszaru
    // nie niosą). Inaczej po przeniesieniu widoku jego położenia zostawałyby w starym obszarze i pod starym prawem.
    if (bylo && (bylo.obszar ?? null) !== (obszar ?? null)) { const p = this.pociagniete || 0; this._pociagnij(id, obszar ?? null); if ((this.pociagniete || 0) !== p) this._nowePokolenie('obszar'); }
    // Nowy albo zmieniony kształt zmienia to, które cechy są odniesieniami: rzeczy tego rodzaju liczymy od nowa,
    // inaczej spis zależałby od kolejności, w jakiej powstały rzecz i jej kształt.
    if (rodzaj === 'ksztalt/1' && typeof cechy.dla === 'string') {
      this._k = null;
      const k = this.ksztaltDla(cechy.dla);
      for (const rz of this.wszystkie({ rodzaj: cechy.dla, odlozone: 'razem' })) this._odniesienia(rz.id, rz.rodzaj, rz.cechy, k);
      // kształt, który każe rzeczom leżeć z inną rzeczą, zastał już rzeczy tego rodzaju: dostają obszar z natury
      if (typeof cechy.lezy_z === 'string') this.wyrownajZNatury();
    }
  }

  // Zapisujemy tylko różnicę: praca zapisuje się co chwilę, a jej odniesienia prawie nigdy się nie zmieniają. Do 24 XII każdy zapis kasował je i wpisywał od nowa.
  _odniesienia(id, rodzaj, cechy, ksztalt) {
    const odn = odniesieniaZCech(ksztalt, cechy);
    if (rodzaj === 'siedlisko/1') for (const cel of this._uzyteWPracy(id, cechy).slice(0, UZYWA_NAJWIECEJ)) odn.push([UZYWA, cel]);
    if (rodzaj === 'propozycja/1' && typeof cechy.rzecz === 'string' && ID.test(cechy.rzecz) && !odn.some(([, c]) => c === cechy.rzecz)) odn.push(['rzecz', cechy.rzecz]);
    // Wartość, która włącza zestawy w zasięgu, wskazuje je: zmiana zestawu musi wiedzieć, w których zasięgach działa.
    if (rodzaj === 'wartosc/1' && cechy.pokretlo === POKRETLO_ZESTAWOW && Array.isArray(cechy.wartosc)) for (const z of cechy.wartosc) if (typeof z === 'string' && ID.test(z)) odn.push(['wartosc', z]);
    const stoja = new Set(), byly = new Set(), klucz = (cecha, cel) => cecha + '|' + cel, chce = new Set(odn.map(([cecha, cel]) => klucz(cecha, cel)));
    for (const w of this.q(`SELECT cecha, cel FROM odniesienia WHERE od = ?`, id)) {
      if (chce.has(klucz(w.cecha, w.cel))) stoja.add(klucz(w.cecha, w.cel));
      else this.r.sql.exec(`DELETE FROM odniesienia WHERE od = ? AND cecha = ? AND cel = ?`, id, w.cecha, w.cel);
    }
    for (const [cecha, cel] of odn) {
      if (byly.has(klucz(cecha, cel)) || stoja.has(klucz(cecha, cel))) continue;
      byly.add(klucz(cecha, cel));
      this.r.sql.exec(`INSERT INTO odniesienia (od, cecha, cel) VALUES (?, ?, ?)`, id, cecha, cel);
    }
  }

  // Rzeczy domu, których id stoją w scenie pracy (worker/uzywa.mjs), w kolejności ze sceny, wszystkie: ile z nich wchodzi do spisu, rozstrzyga _odniesienia. Duża scena leży w osobnym zapisie, który się nie zmienia,
  // więc raz przeczytaną pamiętamy: zmiana nazwy pracy nie czyta kilku megabajtów drugi raz.
  _uzyteWPracy(id, cechy) {
    let l = [];
    if (cechy.stan !== undefined) l = uzyteWStanie(JSON.stringify(cechy.stan));
    else if (typeof cechy.stan_zapis === 'string') {
      const pam = (this._uzyteWZapisach ??= new Map());
      if (!pam.has(cechy.stan_zapis)) {
        const z = this._bajtyZapisu(cechy.stan_zapis);
        if (pam.size > 30) pam.clear();
        pam.set(cechy.stan_zapis, z ? uzyteWStanie(new TextDecoder().decode(zBase64(z.tresc))) : []);
      }
      l = pam.get(cechy.stan_zapis);
    }
    if (!l.length) return [];
    const sa = new Set(this.q(`SELECT id FROM rzeczy WHERE id IN (SELECT value FROM json_each(?))`, JSON.stringify(l)).map((w) => w.id));
    return l.filter((x) => x !== id && sa.has(x));
  }

  // Prawo do skutku propozycji, jedno dla rozstrzygnięcia i dla ruchu "domyslny": rozstrzyga właściciel albo uczestnik,
  // który ten sam ruch mógłby zrobić sam ze skutkiem; autor może swoją propozycję tylko wycofać (to liczy rozstrzygnięcie).
  // Ruch "domyslny" pyta tu, ZANIM automat odświeży propozycję. Prawo liczy się od dzisiejszej rzeczy i od treści
  // propozycji, a odświeżenie zmienia tylko wersję, przy której propozycja stoi, więc odpowiedź przed odświeżeniem i po nim
  // jest ta sama.
  _prawoDoSkutku(kto, pr, widzi) {
    const t = pr.cechy.tresc && typeof pr.cechy.tresc === 'object' ? pr.cechy.tresc : {};
    const cechy = t.cechy && typeof t.cechy === 'object' && !Array.isArray(t.cechy) ? t.cechy : {};
    // Propozycja pamięta obszar z chwili, w której powstała. Rzecz, która z natury należy do innej, bierze go z tamtej
    // dzisiaj: inaczej właściciel własnym przyjęciem zakładałby rzecz tam, gdzie jej rodzic już nie leży.
    const zn = this._zNatury(pr.cechy.rodzaj, cechy);
    const obszar = zn && !zn.brak ? zn.obszar : (t.obszar ?? null);
    const stara = pr.cechy.rzecz ? widzi(pr.cechy.rzecz) : null;
    // propozycji poświadczenia nie przyjmuje nikt, także właściciel: przyjęcie zapisuje rzecz z pominięciem drzwi
    if (pr.cechy.rodzaj === 'poswiadczenie/1' || (stara && stara.rodzaj === 'poswiadczenie/1')) return { t, cechy, zn, obszar, stara, sam: { tryb: 'odmowa', status: 403, powod: TYLKO_DRZWI } };
    if (stara && stara.id === this.r.meta('obszar_drzwi')) return { t, cechy, zn, obszar, stara, sam: { tryb: 'odmowa', status: 403, powod: DRZWI_ZAMKNIETE } };
    if (pr.cechy.wymaga === 'wlasciciel' && this.rola(kto) !== 'wlasciciel') {
      return { t, cechy, zn, obszar, stara, sam: { tryb: 'odmowa', status: 403, powod: 'tę propozycję przyjmuje tylko właściciel' } };
    }
    const sam = this.rola(kto) === 'wlasciciel' ? { tryb: 'skutek' } : this.ocen(kto, { stara: stara || null, rodzaj: pr.cechy.rodzaj, obszar, cechy });
    return { t, cechy, zn, obszar, stara, sam };
  }

  async _rozstrzygnij(kto, c, slad) {
    if (typeof c.propozycja !== 'string' || !ID.test(c.propozycja)) return blad(400, 'propozycja: identyfikator propozycji (26 znaków)');
    if ('powod' in c && typeof c.powod !== 'string') return blad(400, 'powod: napis');
    const rola = this.rola(kto);
    if (rola === 'zwiedzajacy') return blad(401, this.powodBrakuPrawa(kto, 'do rozstrzygnięcia propozycji'));
    // Propozycję z obszaru, którego rozstrzygający nie widzi, zna tylko jej autor (i ten, kto otworzył okno, z którego
    // wyszła): może ją wycofać. Dla każdego innego brzmi jak propozycja, której nie ma.
    const widzi = this._oczy(kto);
    const byl = this._powtorzenie(kto, c, widzi);
    if (byl) return byl;
    const surowa = this.rzecz(c.propozycja);
    const swoja = !!surowa && surowa.rodzaj === 'propozycja/1' && (surowa.cechy.od === kto || surowa.cechy.przez === kto);
    const pr = swoja ? surowa : widzi(c.propozycja);
    if (!pr || pr.rodzaj !== 'propozycja/1') return blad(404, `nie ma propozycji ${c.propozycja}`);
    if (pr.cechy.stan !== 'czeka') return blad(409, `ta propozycja jest już rozstrzygnięta: ${pr.cechy.stan}`);
    // Przyjmujący przyjmuje dokładnie to, co zaproponowano: prawo autora propozycji do wskazania zapisu z bajtami
    // (sam je wgrał) liczy się także przy przyjęciu.
    widzi.takze = [pr.cechy.od];
    const { t, cechy: proponowane, zn, obszar, stara, sam } = this._prawoDoSkutku(kto, pr, widzi);
    // Nowe słowo z cudzej propozycji: autorem aktu jest przyjmujący, ale mówi nim proponujący. Bez podpisu stawało w jego
    // uwagach, hak rozsyłał je agentom jako jego, a agent odpowiadał jemu na własne zdanie (10 XII 2026, okno „Czeka na
    // Ciebie”). Dom dopisuje więc proponującego w cesze od, chyba że słowo już ją niesie; treść zostaje ta sama.
    const cechy = pr.cechy.rodzaj === 'slowo/1' && !stara && typeof proponowane.od !== 'string' && typeof pr.cechy.od === 'string' ? { ...proponowane, od: pr.cechy.od } : proponowane;
    // Propozycję z okna może wycofać także ten, kto okno otworzył (i tak jak autor nie może jej sam przyjąć).
    const autor = kto === pr.cechy.od || (typeof pr.cechy.przez === 'string' && kto === pr.cechy.przez);
    const kiedy = new Date(this.r.teraz()).toISOString();
    const ksztaltProp = this.ksztaltDla('propozycja/1');
    if (c.co === 'odrzuc') {
      if (!autor && sam.tryb !== 'skutek') return blad(403, 'propozycję odrzuca właściciel, uczestnik, który sam mógłby zrobić ten ruch ze skutkiem, albo jej autor (wycofanie)');
      const nc = { ...pr.cechy, stan: autor && rola !== 'wlasciciel' ? 'wycofana' : 'odrzucona', rozstrzygnal: kto, rozstrzygnieto: kiedy, ...(c.powod ? { powod: c.powod.slice(0, 2000) } : {}) };
      const p = await this.r.przygotujPolozenie({ op: c.op, rodzaj: 'propozycja/1', tresc: trescRzeczy({ obszar: pr.obszar, cechy: nc }), glowa: 'rzecz:' + pr.id, wersja: pr.wersja });
      if (!p.ok) return p;
      return this._zatwierdz(kto, [{ p, id: pr.id, rodzaj: 'propozycja/1', obszar: pr.obszar, cechy: nc, odlozone: false, ksztalt: ksztaltProp }], slad, { skutek: nc.stan, propozycja: pr.id });
    }
    if (autor && rola !== 'wlasciciel') return blad(403, 'autor nie przyjmuje własnej propozycji');
    // H1 (atak Muse 11 XII): źródło wersji każe domowi pytać sieć, a dom wykonuje je tylko w wersji właściciela. Przyjęcie
    // zapisuje rzecz ręką przyjmującego, więc jednym kliknięciem właściciela cudzy adres stawał się jego. Propozycję zmiany
    // źródła przyjmuje więc tylko właściciel i tylko złożoną przez dom (zasiew); cudzą zmianę źródła właściciel kładzie sam.
    // Agent nie przyjmuje żadnej: przyjęcie przez niego wyłączało źródło (zmienil = agent), drobny DoS w drugą stronę.
    if (pr.cechy.rodzaj === 'zrodlo-wersji/1' && (rola !== 'wlasciciel' || pr.cechy.od !== AUTOMAT)) return blad(403, 'propozycji zmiany źródła wersji nie przyjmuje się: dom czytałby cudze adresy jako adresy właściciela. Właściciel kładzie zmianę źródła sam, własną ręką; przyjąć można tylko propozycję domu (powrót do domyślnego)');
    // propozycja nowej wiadomości złożona przed 5 XII: przyjęcie podpisałoby ją przyjmującym (S113-A1); da się ją tylko odrzucić
    if (pr.cechy.rodzaj === 'wiadomosc/1' && !pr.cechy.rzecz) return blad(409, 'propozycji wiadomości nie da się przyjąć: wiadomość podpisałby przyjmujący. Odrzuć ją; autor napisze ją jeszcze raz tam, gdzie kładzie ze skutkiem');
    if (sam.tryb !== 'skutek') return blad(403, ODMOWA_PRZYJECIA + (sam.powod ? ` (${sam.powod})` : ''));
    if (pr.cechy.rzecz && !stara) return blad(409, 'rzecz, której dotyczy propozycja, już nie istnieje pod tym identyfikatorem');
    if (stara && stara.wersja !== pr.cechy.wersja) return blad(409, 'rzecz zmieniła się od czasu propozycji; odrzuć ją albo poproś o nową', { wersja: stara.wersja });
    // Zestawy przypięte przy propozycji: gdy któryś zmienił się albo zniknął, przyjęcie odmawia i mówi który. Przyjmujący
    // może obejrzeć dzisiejszą wersję i przyjąć świadomie (mimo_zmian: true).
    if (pr.cechy.przypiete && typeof pr.cechy.przypiete === 'object' && c.mimo_zmian !== true) {
      const zmienione = [];
      for (const [zid, wersja] of Object.entries(pr.cechy.przypiete)) {
        const z = widzi(zid);
        if (!z || z.odlozone || z.wersja !== wersja) zmienione.push({ rzecz: zid, nazwa: z ? this.tytul(z) : null, byla: wersja, jest: z && !z.odlozone ? z.wersja : null });
      }
      if (zmienione.length) return blad(409, `od chwili, gdy złożono tę propozycję, zmieniło się to, co ma włączyć: ${zmienione.map((x) => (x.nazwa ? `zestaw "${x.nazwa}"` : `zestaw ${x.rzecz}`) + (x.jest === null ? ' (już go nie ma)' : '')).join(', ')}; obejrzyj dzisiejszą wersję i przyjmij z "mimo_zmian": true albo odrzuć`, { zmienione });
    }
    const id = stara ? stara.id : (typeof pr.cechy.nowa === 'string' && ID.test(pr.cechy.nowa) ? pr.cechy.nowa : await idZ('przyjeta', pr.id));
    if (!stara && this.rzecz(id)) return blad(409, 'rzecz, którą ta propozycja miała założyć, powstała w międzyczasie inną drogą; odrzuć propozycję albo poproś o nową', { rzecz: id });
    const odlozone = t.odlozone === true;
    const spr = this._sprawdzTresc(pr.cechy.rodzaj, cechy, obszar, stara, odlozone, widzi);
    if (!spr.ok) return blad(spr.status, 'propozycja nie przechodzi dzisiejszego sprawdzenia: ' + spr.blad);
    // Przyjęcie propozycji jest ruchem pośrednim: przyjmujący jednym gestem wykonuje to, co ułożył ktoś inny, a stan mógł
    // się od tamtej chwili zmienić. Ta sama granica publikacji co przy kopii i cofnięciu (_publikuje), liczona DZIŚ: treść
    // propozycji i rzecz, której dotyczy, widać było tam, gdzie leżą (propozycja leży przy rzeczy). Do 20 XI przyjęcie
    // dawnej propozycji cofnięcia wynosiło treść do obszaru otwartego w międzyczasie bez pytania, choć to samo cofnięcie
    // ręką właściciela już pytało (atak 6 na warianty, F4a i F4b). Uczestnik, który przyjmuje cudzą propozycję, nie
    // publikuje wcale.
    const przedProp = Math.min(this._jawnoscW(pr.obszar ?? null), stara ? this._jawnoscW(stara.obszar ?? null) : 2);
    if (this._publikuje([{ id, rodzaj: pr.cechy.rodzaj, obszar, cechy, przed: przedProp, zNatury: zn ? zn.cecha : null }])) {
      const odm = this._odmowaPublikacji(kto, null, c.publikuj, 'przyjęcie tej propozycji pokazałoby rzecz albo to, co leży przy niej, większemu gronu niż dotąd');
      if (odm) return odm;
    }
    const p1 = await this.r.przygotujPolozenie({ op: c.op, rodzaj: pr.cechy.rodzaj, tresc: trescRzeczy({ obszar, cechy, odlozone, powod: typeof t.powod === 'string' ? t.powod : null, zNatury: zn ? zn.cecha : null }), glowa: 'rzecz:' + id, wersja: stara ? stara.wersja : null });
    if (!p1.ok) return p1;
    const nc = { ...pr.cechy, stan: 'przyjeta', rozstrzygnal: kto, rozstrzygnieto: kiedy, wynik: id };
    const p2 = await this.r.przygotujPolozenie({ op: c.op + '.prop', rodzaj: 'propozycja/1', tresc: trescRzeczy({ obszar: pr.obszar, cechy: nc }), glowa: 'rzecz:' + pr.id, wersja: pr.wersja });
    if (!p2.ok) return p2;
    return this._zatwierdz(kto, [
      { p: p1, id, rodzaj: pr.cechy.rodzaj, obszar, cechy, odlozone, ksztalt: spr.ksztalt },
      { p: p2, id: pr.id, rodzaj: 'propozycja/1', obszar: pr.obszar, cechy: nc, odlozone: false, ksztalt: ksztaltProp },
    ], slad, { skutek: 'przyjeta', propozycja: pr.id, rzecz: id, adres: '/rzecz/' + id });
  }

  // Kod gościa: niezmienny zapis rodzaju kod/1. Wskazuje go cecha `kod` rzeczy rodzaju gosc/1.
  // Liczy się do tych samych dobowych granic bajtów co pliki (_granicaBajtow). Do 26 XI 2026 kod nie miał żadnej: jedno
  // żądanie wnosiło do 2 MB, a bezpiecznik zapisów liczy wiersze, więc uczestnik z kluczem (na podglądzie klucz próbny
  // jest jawny) mógł pięciuset żądaniami zapełnić bazę Miejsca, której sufit to 1 GB (Gemini Neon, raport Drugiego Świata z 24 XI, pkt 5).
  async kod(kto, tekst, { op, slad = null } = {}) {
    const rola = this.rola(kto);
    if (rola === 'zwiedzajacy') return blad(401, this.powodBrakuPrawa(kto, 'do zapisania kodu'));
    if (kto === AUTOMAT) return blad(403, `imię ${AUTOMAT} jest zastrzeżone dla samego środowiska`);
    if (typeof tekst !== 'string' || !tekst.trim()) return blad(400, 'ciało żądania: tekst strony gościa (jeden plik HTML)');
    if (!opKlienta(op)) return blad(400, 'op: w adresie, ?op=<8 do 100 znaków z [A-Za-z0-9_-]>');
    return this._wKolejce(async () => {
      const przyg = await this.r.przygotujZapis({ rodzaj: 'kod/1', tresc: tekst });
      if (!przyg.ok) return przyg;
      const g = this._granicaBajtow(kto, rola, przyg.id, przyg.rozmiar);
      if (!g.ok) return g;
      const w = await this.r.wykonaj(kto, { op: op + '.kod', co: 'zapisz', rodzaj: 'kod/1', tresc: tekst }, { slad });
      if (!w.ok) return w;
      if (w.nowy === true) this._doliczBajty(g.liczniki, przyg.rozmiar);
      // Adres ożywa dopiero, gdy kod wskaże rzecz gosc/1 (kodGoscia); odpowiedź mówi to wprost, żeby agent nie dostawał
      // adresu, który odpowiada 404 bez słowa dlaczego (Muse, 11 XII 2026: martwa litera umowy).
      const zapis = w.zapis ?? w.akt.zapis, zyje = this.kodGoscia(zapis) !== null;
      // strona gry z modułów wysłana jako zwykły plik nie niesie ich spisu: położona tak, odpięłaby wszystkie moduły
      const wola = /<script\b/i.test(tekst) ? brakujace(STRONA, tekst, spisModulow(tekst) || {}).filter((n) => /^(?:gra|\.)\//.test(n)) : [], bezSpisuUwaga = wola.length ? `strona woła moduły (${wola.join(', ')}), a nie niesie ich spisu; stronę gry z modułów zmienia się przez modul-zmien z nazwą index.html` : null;
      return { ok: true, powtorzone: w.powtorzone, zapis, adres: '/gosc/' + zapis, adres_zyje: zyje, ...(zyje && !bezSpisuUwaga ? {} : { uwaga: [zyje ? null : 'adres ożyje, gdy wskaże go rzecz gosc/1 (ruch poloz z cechą kod: <zapis>); zob. /umowa-okna', bezSpisuUwaga].filter(Boolean).join('. ') }), rozmiar: przyg.rozmiar };
    });
  }

  // Bajty pliku: niezmienny zapis rodzaju bajty/1 (treść w base64). Wskazuje go cecha `tresc` rzeczy rodzaju plik/1.
  // Sam zapis niczego nie otwiera: bajty wychodzą drzwiami tylko przez rzecz, którą czytający widzi, a rzecz może
  // wskazać zapis tylko wtedy, gdy piszący sam go wgrał albo widzi plik, który go niesie (worker/pliki.mjs). Akt zapisu
  // bajtów jest w jądrze prywatny: w dzienniku widzą go właściciel i ten, kto wgrał.
  async bajty(kto, u8, { op, slad = null, pula = 'pliki' } = {}) {
    const rola = this.rola(kto);
    if (rola === 'zwiedzajacy') return blad(401, this.powodBrakuPrawa(kto, 'do zapisania pliku'));
    if (kto === AUTOMAT) return blad(403, `imię ${AUTOMAT} jest zastrzeżone dla samego środowiska`);
    if (!(u8 instanceof Uint8Array) || u8.length === 0) return blad(400, 'ciało żądania: bajty pliku');
    if (u8.length > NAJWIEKSZY_PLIK) return blad(413, `plik ma ${u8.length} bajtów, a jeden plik może mieć najwyżej ${NAJWIEKSZY_PLIK}; magazynu na większe rzeczy jeszcze nie ma`);
    if (!opKlienta(op)) return blad(400, 'op: w adresie, ?op=<8 do 100 znaków z [A-Za-z0-9_-]>');
    const czyStan = pula === 'stan';
    if (czyStan) {
      // Pula stanów przyjmuje wyłącznie poprawny JSON siedliska: nikt nie obejdzie nią limitu obrazów ani plików binarnych.
      const spr = stanZBajtow(u8);
      if (!spr.ok) return blad(400, 'pula=stan przyjmuje tylko poprawny stan JSON: ' + spr.blad);
    }
    return this._wKolejce(async () => {
      const tresc = naBase64(u8);
      const przyg = await this.r.przygotujZapis({ rodzaj: 'bajty/1', tresc, prywatne: true });
      if (!przyg.ok) return przyg;
      const g = this._granicaBajtow(kto, rola, przyg.id, u8.length, czyStan ? 'stan' : 'pliki');
      if (!g.ok) return g;
      const w = await this.r.wykonaj(kto, { op: op + '.bajty', co: 'zapisz', rodzaj: 'bajty/1', tresc, prywatne: true }, { slad });
      if (!w.ok) return w;
      if (w.nowy === true) this._doliczBajty(g.liczniki, u8.length);
      return { ok: true, powtorzone: w.powtorzone, zapis: w.zapis ?? w.akt.zapis, rozmiar: u8.length };
    });
  }

  // Dobowe granice bajtów (pliki.mjs, dobaBajtow): osobne dla plików/kodu gości (pula 'pliki') oraz dla dużych stanów prac (pula 'stan'), żeby częste wersje dużej mapy nie zamykały
  // wgrywania obrazów, fontów i narzędzi. Liczą się tylko NOWE zapisy: te same bajty wysłane drugi raz niczego w magazynie nie dokładają. Trzy granice w każdej puli: całe Miejsce,
  // wszyscy poza właścicielem razem i każdy z nich z osobna.
  _dobaBajtow(kto, rola, pula) {
    const data = new Date(this.r.teraz()).toISOString().slice(0, 10), dzien = (pula === 'stan' ? 'bajty-stan:' : 'bajty:') + data, ile = (klucz) => Number(this.r.meta(klucz)) || 0;
    const doba = dobaBajtow({ rozmiar: rozmiarBazy(this.r), dzis: ile('bajty:' + data) + ile('bajty-stan:' + data), podglad: this.podglad });
    const liczniki = [[dzien, doba.miejsce, 'to Miejsce przyjęło dziś']];
    if (rola !== 'wlasciciel') liczniki.push([dzien + ':inni', doba.inni, 'uczestnicy poza właścicielem wgrali dziś razem'], [dzien + ':' + kto, doba.uczestnik, 'wgrałeś dziś']);
    return liczniki.map(([klucz, granica, zdanie]) => ({ klucz, granica, zdanie, jest: ile(klucz) }));
  }

  _granicaBajtow(kto, rola, idZapisu, rozmiar, pula = 'pliki') {
    const doba = this._dobaBajtow(kto, rola, pula), stan = pula === 'stan';
    const pelna = this._maZapis(idZapisu) ? null : doba.find((d) => d.jest + rozmiar > d.granica);
    if (pelna) return blad(429, `${pelna.zdanie} ${pelna.jest} bajtów ${stan ? 'dużych stanów prac' : 'nowych plików i kodu gości'}; dobowa granica to ${pelna.granica}${this.podglad ? '' : ', czyli część miejsca, które w bazie domu zostało,'} i chroni magazyn${stan ? ' (osobna od plików i kodu)' : ''}, wraca o północy czasu UTC`);
    return { ok: true, liczniki: doba.map((d) => [d.klucz]) };
  }

  // Ile jeszcze wejdzie dziś od tego uczestnika: zanim zacznie wydawać, a nie po odmowie (26 XII 2026: dwie gry czekały na północ, bo nikt nie spojrzał na licznik przed ostatnią poprawką).
  wysylkaDzis(kto) {
    const rola = this.rola(kto); if (rola === 'zwiedzajacy') return null;
    const jedna = (pula) => { const d = this._dobaBajtow(kto, rola, pula), moja = d[d.length - 1]; return { wgrane: moja.jest, granica: moja.granica, zostalo: Math.max(0, Math.min(...d.map((x) => x.granica - x.jest))) }; };
    return { pliki_i_kod: jedna('pliki'), duze_stany: jedna('stan') };
  }

  _doliczBajty(liczniki, rozmiar) {
    for (const [klucz] of liczniki) this.r.ustawMeta(klucz, String((Number(this.r.meta(klucz)) || 0) + rozmiar));
  }

  // Czy ten uczestnik sam wgrał ten zapis: ma przy nim własny akt zapisu. Zapis rodzaju bajty/1 powstaje tylko drzwiami
  // bajtów (i drzwiami jądra, które wpuszczają samego właściciela).
  _wgral(kto, zapis) {
    return typeof kto === 'string' && this.q(`SELECT 1 AS j FROM akty WHERE zapis = ? AND kto = ? AND co = 'zapisz' LIMIT 1`, zapis, kto).length > 0;
  }

  _bajtyZapisu(zapis) {
    if (typeof zapis !== 'string' || !ZAPIS.test(zapis)) return null;
    const z = this.q(`SELECT rodzaj, tresc FROM zapisy WHERE id = ?`, zapis)[0];
    return z && z.rodzaj === 'bajty/1' ? z : null;
  }

  // Dawna wersja siedliska wskazująca podany zapis stanu, przefiltrowana okularami czytającego (`dla`):
  // wersja z obszaru, którego czytający nie widzi, nie otworzy bajtów nawet po przeniesieniu siedliska do jawnego.
  _wersjaZeStanemZapisu(id, odcisk, dla = undefined) {
    if (typeof id !== 'string' || !ID.test(id) || typeof odcisk !== 'string' || !ZAPIS.test(odcisk)) return null;
    const widok = dla === undefined ? this : this.dla(dla);
    if (widok.rzecz(id) === null) return null;
    const akty = this.q(`SELECT a.nr FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND json_extract(z.tresc, '$.cechy.stan_zapis') = ? ORDER BY a.nr DESC LIMIT 20`, 'rzecz:' + id, odcisk);
    for (const { nr } of akty) {
      const vw = widok.wersja(id, nr);
      if (vw && vw.cechy && vw.cechy.stan_zapis === odcisk) return vw;
    }
    return null;
  }

  // Kod wychodzi pod adresem dopiero wtedy, gdy wskazuje go jakiś gość (rzecz rodzaju gosc): sam zapis, którego nikt
  // nie zgłosił jako gościa, nie jest stroną, a odgadnięty identyfikator niczego nie otwiera.
  kodGoscia(zapis) {
    if (typeof zapis !== 'string' || !ZAPIS.test(zapis)) return null;
    const z = this.q(`SELECT rodzaj, tresc FROM zapisy WHERE id = ?`, zapis)[0];
    if (!z || z.rodzaj !== 'kod/1') return null;
    // Zakres po rodzaju ('gosc/' do 'gosc0', następny znak po ukośniku) idzie indeksem rzeczy_rodzaj; substr() kazał czytać
    // całą tabelę rzeczy przy każdym otwarciu narzędzia w oknie (15 XII pod adresem: ok. 800 wierszy na jedno otwarcie).
    const wskazany = this.q(`SELECT 1 AS j FROM rzeczy r JOIN zapisy t ON t.id = r.zapis WHERE r.rodzaj >= 'gosc/' AND r.rodzaj < 'gosc0' AND r.odlozone = 0 AND json_extract(t.tresc, '$.cechy.kod') = ? LIMIT 1`, zapis).length > 0;
    if (wskazany) return z.tresc;
    // Gra przyjęta do projektu wskazuje dokładnie tę wersję kodu (projekt/1, zagraj: …/gosc/<zapis>). Gdy autor wydaje nową wersję
    // narzędzia, gosc/1 przestaje wskazywać starą, a gra, którą właściciel przyjął, znikała mu z 404 (Neon, 16 XII 2026, na żywym
    // domu przy „Stole Materii”). Pytanie idzie tylko wtedy, gdy żadne narzędzie kodu nie wskazuje; projektów jest kilkadziesiąt.
    // instr, nie LIKE: baza Cloudflare przyjmuje wzorzec do 50 bajtów, a sam kod ma 64 znaki. Od 16 XII 17:06 do wieczora każde takie
    // pytanie kończyło się pod adresem błędem, więc nikt nie mógł wgrać nowego kodu narzędzia (granice: sql-node.mjs).
    const wProjekcie = this.q(`SELECT json_extract(t.tresc, '$.cechy.zagraj') AS zagraj FROM rzeczy r JOIN zapisy t ON t.id = r.zapis WHERE r.rodzaj >= 'projekt/' AND r.rodzaj < 'projekt0' AND r.odlozone = 0 AND instr(json_extract(t.tresc, '$.cechy.zagraj'), ?) > 0`, '/gosc/' + zapis)
      .some((p) => /^(?:[?#]|$)/.test(String(p.zagraj).split('/gosc/' + zapis).pop()));
    return wProjekcie ? z.tresc : null;
  }

  // Do której gry należy zapis kodu: do tej, która miała go pierwsza, także gdy dziś pokazuje już nowszy (25 XII 2026). Kopia niesie ten sam kod, więc rozstrzyga
  // kolejność. Czyta wszystkie wersje narzędzi, dlatego pytający pamięta odpowiedź na stałe (jaskinia-dane.mjs), a widoczność sprawdza przy rzeczy, którą dostał.
  graKodu(zapis) {
    if (typeof zapis !== 'string' || !ZAPIS.test(zapis)) return null;
    const a = this.q(`SELECT a.glowa FROM zapisy z JOIN akty a ON a.zapis = z.id WHERE z.rodzaj >= 'gosc/' AND z.rodzaj < 'gosc0' AND instr(z.tresc, ?) > 0 AND json_extract(z.tresc, '$.cechy.kod') = ? AND a.co = 'przesun' ORDER BY a.nr LIMIT 1`, zapis, zapis)[0];
    return a && String(a.glowa).startsWith('rzecz:') ? String(a.glowa).slice(6) : null;
  }

  // Gra z modułów (moduly.mjs). Sam tekst zapisu z kodem, teksty modułów, które wymienia strona (każdy po kluczu głównym: gra z dwunastu
  // modułów to dwanaście wierszy), kto pierwszy napisał daną treść i poprzednia treść modułu, gdy idzie się po wersjach narzędzia wstecz.
  tekstKodu(zapis) { return typeof zapis === 'string' && ZAPIS.test(zapis) ? this.q(`SELECT tresc FROM zapisy WHERE id = ? AND rodzaj = 'kod/1'`, zapis)[0]?.tresc ?? null : null; }
  modulyStrony(html) {
    const sa = spisModulow(html);
    return sa ? Object.fromEntries(Object.entries(sa).map(([n, z]) => [n, { zapis: z, tekst: this.tekstKodu(z) }]).filter(([, x]) => x.tekst !== null)) : null;
  }
  // Gra, w której moduły z listy `bez` („tempo.js:1,kola.js:2”) stoją w treści sprzed tylu zmian: najnowsza w świeżym oknie nie wstała. Szukamy tylko w wersjach
  // z obszaru, w którym gra stoi dziś, więc okno nie dostaje niczego, czego dziś nie mogłoby zobaczyć. Czego nie ma, zostaje najnowsze.
  modulyStronyBez(zapis, html, bez) {
    const moduly = this.modulyStrony(html), chce = moduly && bez ? bez.split(',').map((x) => x.split(':')).filter(([n]) => moduly[n]) : []; if (!chce.length) return { moduly, bez: [] };
    const gra = this.q(`SELECT r.id, t.tresc FROM rzeczy r JOIN zapisy t ON t.id = r.zapis WHERE r.rodzaj >= 'gosc/' AND r.rodzaj < 'gosc0' AND r.odlozone = 0 AND json_extract(t.tresc, '$.cechy.kod') = ? LIMIT 1`, zapis)[0]; if (!gra) return { moduly, bez: [] };
    const dzis = JSON.parse(gra.tresc).obszar ?? null, bylo = new Map(chce.map(([n, ile]) => [n, { ile: Number(ile), znane: [moduly[n].tekst] }])), stoi = [];
    for (const a of this.q(`SELECT z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.co = 'przesun' ORDER BY a.nr DESC LIMIT 60`, 'rzecz:' + gra.id)) {
      let t = null; try { t = JSON.parse(a.tresc); } catch { continue; } if ((t.obszar ?? null) !== dzis || !bylo.size) break;
      const sa = spisModulow(this.tekstKodu(t.cechy && t.cechy.kod) || '') || {};
      for (const [n, x] of [...bylo]) { const tekst = sa[n] && this.tekstKodu(sa[n]); if (typeof tekst !== 'string' || x.znane.includes(tekst)) continue; x.znane.push(tekst); if (x.znane.length > x.ile) { moduly[n] = { zapis: sa[n], tekst }; stoi.push(n); bylo.delete(n); } }
    }
    return { moduly, bez: stoi };
  }
  polozylOp(kto, op) { const a = this.q(`SELECT nr, glowa FROM akty WHERE kto = ? AND op = ?`, kto, op + '.p')[0]; return a ? { rzecz: String(a.glowa).slice(6), wersja: a.nr } : null; }
  // `gra`: id gry, o którą pytają. Powód mówi się tylko z jej własnej historii: ten sam tekst mógł najpierw powstać w grze, której pytający nie widzi.
  ktoNapisal(zapis, gra = null) {
    const a = this.q(`SELECT kto, kiedy, op FROM akty WHERE zapis = ? AND co = 'zapisz' ORDER BY nr LIMIT 1`, zapis)[0]; if (!a) return null;
    const op = gra && /^(.+)-\d+-\d+\.kod$/.exec(a.op), r = op && this.q(`SELECT a.glowa, z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.kto = ? AND a.op = ?`, a.kto, op[1] + '.p')[0];
    let powod = ''; if (r && r.glowa === 'rzecz:' + gra) try { powod = String(JSON.parse(r.tresc).cechy.zmiana || '').replace(/^[0-9a-f]{10} [^:]*\.(?:js|html): /, ''); } catch { /* bez powodu */ }
    return { kto: a.kto, kiedy: new Date(a.kiedy).toISOString(), ...(powod ? { powod } : {}) };
  }
  poprzedniModul(id, nazwa, teraz, kto) {
    const zle = this._niewidoczneDla(kto) || [];
    for (const a of this.q(`SELECT z.tresc FROM akty a JOIN zapisy z ON z.id = a.zapis WHERE a.glowa = ? AND a.co = 'przesun' ORDER BY a.nr DESC LIMIT 60`, 'rzecz:' + id)) {
      let t = null; try { t = JSON.parse(a.tresc); } catch { continue; }
      if (zle.includes(t.obszar ?? null)) return null;
      const html = this.tekstKodu(t.cechy && t.cechy.kod); if (html === null) continue;
      const dawny = nazwa === STRONA ? bezSpisu(html) : this.tekstKodu((spisModulow(html) || {})[nazwa]);
      if (dawny !== null && dawny !== teraz) return dawny;
    }
    return null;
  }

  // --- skrzynka: co do mnie od aktu N (1 XII 2026, krok 1) --------------------------------------------------------
  // To, co 11 XI miała stara Jaskinia (wiadomość z do, wagą i odpowiedzią na numer), na warstwie rzeczy. Jedno tanie
  // pytanie, które zadaje każda linia na początku kroku i strona właściciela: czyta wiersze adresów pytającego (klucz
  // główny tabeli skrzynka), potem jednym zapytaniem same znalezione wiadomości. Kursor trzyma pytający (od), więc
  // doręczenie niczego nie zapisuje. Odłożona albo leżąca tam, dokąd pytający nie ma wstępu, nie wychodzi; własna też nie.
  _wadaWiadomosci(cechy, kto = null, widzi = null) {
    const d = cechy.do;
    if (!Array.isArray(d) || !d.length || d.some((x) => typeof x !== 'string')) return 'do: lista adresatów, np. ["jozz"] albo ["wszyscy"]';
    if (d.length > 50) return 'do: najwyżej 50 adresatów; do wszystkich pisze się ["wszyscy"]';
    // Nadawcę, czas i numer bierze Miejsce z aktu. Cecha o tej nazwie podszywałaby się pod nie (sprawdzian SK10).
    const zastrzezone = ['od', 'kiedy', 'akt', 'rzecz', 'odpowiedzi'].filter((n) => Object.hasOwn(cechy, n));
    if (zastrzezone.length) return `cechy: ${zastrzezone.join(', ')} nie wpisuje się do wiadomości: nadawcę i czas bierze Miejsce z aktu`;
    const znani = new Set([this.wlasciciel, ...this.wszystkie({ rodzaj: 'uczestnik/1', odlozone: 'razem' }).map((u) => u.cechy.imie)]);
    // Autor wiadomości, na którą ta odpowiada, jest zawsze dobrym adresatem, także świat w oknie (gosc-…), który
    // uczestnikiem nie jest: inaczej twarz nie odpowie światu, który napisał (druga linia twarzy #115).
    let autorWatku = null;
    // Wątek liczy się oczami piszącego: rzecz z obszaru, którego nie widzi, jest dla niego rzeczą, której nie ma. Surowe
    // pytanie o autora dawało inną odmowę dla istniejącej rzeczy z ukrytego obszaru niż dla nieistniejącej (wyrocznia
    // D113-WYROCZNIA-ODPOWIADA-NA z drugiej linii Carbona, 6 XII 2026).
    // Oczy z ruchu (z `przez`, jak w pozostałych miejscach zapisu), a bez nich oczy samego piszącego (uwaga Carbona z drugiej
    // linii 7 XII 2026: spójność na dzień, w którym dojdzie widoczność dla wskazanych osób).
    if (typeof cechy.odpowiada_na === 'string') { const r = kto ? (widzi || this._oczy(kto))(cechy.odpowiada_na) : null; if (r) { znani.add(r.utworzyl); autorWatku = r.utworzyl; } }
    // Wiadomość tylko do siebie nie trafia do nikogo (nadawca nie dostaje własnej): mówimy to, zamiast przyjąć ją w ciszy
    // (miara M1 z drugiej linii Opusa czatu).
    if (kto && d.every((a) => a === kto) && (autorWatku === null || autorWatku === kto)) return 'do: wiadomość tylko do siebie nie trafia do nikogo; adresatem jest ktoś inny albo "wszyscy"';
    const obcy = d.filter((a) => a !== 'wszyscy' && !znani.has(a));
    if (obcy.length) return `do: nie ma tu uczestnika ${obcy.map((a) => JSON.stringify(a)).join(', ')}; adresatem jest imię uczestnika tego Miejsca (${[...znani].filter(Boolean).sort().join(', ')}) albo "wszyscy"`;
    const w = cechy.wybory;
    if (w !== undefined && (!Array.isArray(w) || w.length < 2 || w.length > 4 || w.some((x) => typeof x !== 'string' || !x.trim() || x.length > 80)))
      return 'wybory: od 2 do 4 krótkich odpowiedzi (każda do 80 znaków) do wybrania jednym dotknięciem';
    return null;
  }

  // Adresaci: imiona z cechy do (albo jeden wiersz "wszyscy") i autor wiadomości, na którą ta odpowiada. Nadawca nie
  // dostaje własnej.
  _adresuj(id, cechy, kto, akt) {
    const adr = new Set(Array.isArray(cechy.do) ? cechy.do.filter((x) => typeof x === 'string') : []);
    // Surowe pytanie o autora wątku jest tu świadome: projekcja nie zna oczu ruchu (`przez`), a o tym, czy piszący widzi
    // wątek, rozstrzygnęło już sprawdzenie przy zapisie (_wadaWiadomosci i kształt odpowiada_na). Inaczej niż tam ta droga
    // niczego piszącemu nie mówi: nie oddaje ani odmowy, ani listy adresatów (uwaga Carbona do D113, 7 XII 2026).
    if (typeof cechy.odpowiada_na === 'string') {
      const r = this.q(`SELECT utworzyl FROM rzeczy WHERE id = ?`, cechy.odpowiada_na)[0];
      if (r) adr.add(r.utworzyl);
    }
    adr.delete(kto);
    for (const a of adr) this.r.sql.exec(`INSERT OR IGNORE INTO skrzynka (adresat, akt, rzecz) VALUES (?, ?, ?)`, a, akt, id);
  }

  // najnowsze: dla twarzy właściciela, najnowsze najpierw (przed=<akt> stronicuje w tył); bez niego od najstarszego po od,
  // jak kursor linii. Przy każdej wiadomości: przeczytana (znacznik w Miejscu, ten sam na każdym urządzeniu).
  skrzynka(kto, { od = 0, ile = 50, najnowsze = false, przed = null } = {}) {
    const n = Math.max(1, Math.min(200, Number.isInteger(ile) ? ile : 50));
    const start = Number.isInteger(od) && od > 0 ? od : 0;
    // Własne, odłożone i leżące tam, dokąd czytający nie ma wstępu, odpadają już w zapytaniu, PRZED granicą liczby:
    // filtr dopiero w pętli dawał pustą skrzynkę, gdy okno liczby zjadły własne ogłoszenia albo cudze prywatne notatki
    // do wszystkich, a kursory ostatni i najstarszy zdradzały numery aktów z obszaru bez wstępu (atak Carbona S113-B1
    // i S113-B2, 5 XII 2026). DISTINCT, bo wiadomość do mnie i do wszystkich ma dwa wiersze adresu.
    const w = this._warunekWidac(kto);
    const filtr = ['s.adresat IN (?, \'wszyscy\')', 'r.odlozone = 0', 'r.utworzyl <> ?', ...w.war];
    const par = [kto, kto, ...w.par];
    const pytaj = (dod, dodPar, kolejnosc) => this.q(`SELECT DISTINCT s.rzecz AS rzecz, s.akt AS akt FROM skrzynka s JOIN rzeczy r ON r.id = s.rzecz
      WHERE ${[...filtr, ...dod].join(' AND ')} ORDER BY s.akt ${kolejnosc} LIMIT ?`, ...par, ...dodPar, n + 1);
    const wiersze = najnowsze
      ? (Number.isInteger(przed) && przed > 0 ? pytaj(['s.akt < ?'], [przed], 'DESC') : pytaj([], [], 'DESC'))
      : pytaj(['s.akt > ?'], [start], 'ASC');
    const brane = wiersze.slice(0, n);
    const mapa = this.rzeczyWiele(brane.map((w) => w.rzecz), { dla: kto });
    const czytane = new Set();
    for (let i = 0; i < brane.length; i += 100) {
      const czesc = brane.slice(i, i + 100).map((w) => w.rzecz);
      for (const w of this.q(`SELECT rzecz FROM przeczytane WHERE adresat = ? AND rzecz IN (SELECT value FROM json_each(?))`, kto, JSON.stringify(czesc))) czytane.add(w.rzecz);
    }
    // Odpowiedzi liczone oczami czytającego i bez odłożonych: licznik, który liczy to, czego czytający nie widzi, mówiłby,
    // że coś tam jest (miara M2 z drugiej linii Opusa czatu). Jednym pytaniem o odniesienia i jednym o rzeczy.
    const odpDo = new Map();
    for (let i = 0; i < brane.length; i += 100) {
      const czesc = brane.slice(i, i + 100).map((w) => w.rzecz);
      for (const o of this.q(`SELECT od, cel FROM odniesienia WHERE cecha = 'odpowiada_na' AND cel IN (SELECT value FROM json_each(?))`, JSON.stringify(czesc))) {
        if (!odpDo.has(o.cel)) odpDo.set(o.cel, []);
        odpDo.get(o.cel).push(o.od);
      }
    }
    const odpWidac = this.rzeczyWiele([...odpDo.values()].flat(), { dla: kto });
    const ileOdp = (id) => (odpDo.get(id) || []).filter((x) => { const r = odpWidac.get(x); return r && !r.odlozone; }).length;
    const wiadomosci = [];
    for (const w of brane) {
      const rz = mapa.get(w.rzecz);
      if (!rz || rz.odlozone || rz.utworzyl === kto) continue;
      // pola z aktu na końcu: żadna cecha ich nie nadpisze, nawet gdy wiadomość weszła drogą, która nie sprawdza cech
      wiadomosci.push({ ...rz.cechy, rzecz: rz.id, akt: w.akt, od: rz.utworzyl, kiedy: rz.utworzono, pilnosc: rz.cechy.pilnosc || 'czeka', odpowiedzi: ileOdp(rz.id), przeczytana: czytane.has(rz.id) });
    }
    // ostatni: kursor do następnego pytania od; przy najnowszych to najnowszy akt w ogóle (dalej pytać od niego)
    const ostatni = najnowsze ? (brane.length ? brane[0].akt : start) : (brane.length ? brane[brane.length - 1].akt : start);
    return { ok: true, do: kto, od: start, wiadomosci, ostatni, wiecej: wiersze.length > n, ...(najnowsze && brane.length ? { najstarszy: brane[brane.length - 1].akt } : {}) };
  }

  // Znacznik przeczytania stawia sam czytający i tylko przy wiadomości do niego, którą widzi. Inne identyfikatory
  // przechodzą bez śladu, żeby odpowiedź nie mówiła, czy cudza wiadomość istnieje. Oddaje tylko liczbę nowych znaczników.
  przeczytaj(kto, rzeczy) {
    if (!kto) return blad(401, 'znacznik przeczytania stawia tylko ten, kto wszedł kluczem');
    if (!Array.isArray(rzeczy) || !rzeczy.length || rzeczy.length > 200 || rzeczy.some((x) => typeof x !== 'string' || !ID.test(x)))
      return blad(400, 'rzeczy: lista od 1 do 200 identyfikatorów wiadomości (26 znaków)');
    const lista = [...new Set(rzeczy)];
    // jednym parametrem (json_each): drzwi obiecują do 200 identyfikatorów, a baza w Cloudflare przyjmuje najwyżej 100 parametrów
    const doMnie = new Set(this.q(`SELECT rzecz FROM skrzynka WHERE adresat IN (?, 'wszyscy') AND rzecz IN (SELECT value FROM json_each(?))`, kto, JSON.stringify(lista)).map((w) => w.rzecz));
    const widzi = this.rzeczyWiele([...doMnie], { dla: kto });
    let nowe = 0;
    const teraz = this.r.teraz();
    for (const id of doMnie) {
      const rz = widzi.get(id);
      if (!rz || rz.utworzyl === kto) continue;
      const przed = this.q(`SELECT 1 AS j FROM przeczytane WHERE adresat = ? AND rzecz = ?`, kto, id).length;
      if (przed) continue;
      this.r.sql.exec(`INSERT INTO przeczytane (adresat, rzecz, kiedy) VALUES (?, ?, ?)`, kto, id, teraz);
      nowe++;
    }
    return { ok: true, przeczytane: nowe };
  }

  // --- co czeka na właściciela ------------------------------------------------------------------------------------
  czeka() {
    return { propozycje: this.wszystkie({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka' } }), prosby: this.wszystkie({ rodzaj: 'prosba/1', gdzie: { stan: 'czeka' } }) };
  }

  // Odbudowa spisu z samych głów i dziennika (po wwozie albo gdy tabele spisu zginą). W całości albo wcale: połowa
  // spisu po wyjątku liczyłaby prawa i widoczność z połowy rzeczy (21 XI 2026).
  przebuduj() { return this._atomowo(() => this._przebuduj()); }

  _przebuduj() {
    this.r.sql.exec(`DELETE FROM rzeczy`);
    this.r.sql.exec(`DELETE FROM odniesienia`);
    this.r.sql.exec(`DELETE FROM skrzynka`);
    this._nowePokolenie('odbudowa');
    const glowy = this.q(`SELECT g.nazwa, g.zapis, g.akt, z.rodzaj, z.tresc FROM glowy g JOIN zapisy z ON z.id = g.zapis WHERE g.nazwa LIKE 'rzecz:%' ORDER BY g.akt`);
    for (const g of glowy) {
      const id = g.nazwa.slice(6);
      let t = {};
      try { t = JSON.parse(g.tresc); } catch { /* zostaje puste */ }
      if (!t || typeof t !== 'object') t = {};
      const cechy = t.cechy && typeof t.cechy === 'object' && !Array.isArray(t.cechy) ? t.cechy : {};
      const przesuniecia = this.q(`SELECT kto, kiedy FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr`, g.nazwa);
      const pierwszy = przesuniecia[0], ostatni = przesuniecia[przesuniecia.length - 1];
      if (!pierwszy) continue;
      this.r.sql.exec(`INSERT INTO rzeczy (id, rodzaj, obszar, zapis, akt, numer, odlozone, szukane, utworzyl, utworzono, zmienil, zmieniono) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, g.rodzaj, t.obszar ?? null, g.zapis, g.akt, przesuniecia.length, t.odlozone === true ? 1 : 0, doSzukania(cechy), pierwszy.kto, pierwszy.kiedy, ostatni.kto, ostatni.kiedy);
    }
    this._k = null;
    this._pam = null;
    this._migSpis = null;
    this._zbudujPrzekroj();
    this._role = { nr: -1, mapa: new Map() };
    for (const rz of this.wszystkie({ odlozone: 'razem' })) this._odniesienia(rz.id, rz.rodzaj, rz.cechy, this.ksztaltDla(rz.rodzaj));
    // adresy wiadomości: akt pierwszego położenia, bo wiadomość się nie zmienia (odłożenie przesuwa tylko spis)
    for (const rz of this.wszystkie({ rodzaj: 'wiadomosc/1', odlozone: 'razem' })) {
      const a = this.q(`SELECT nr FROM akty WHERE glowa = ? AND co = 'przesun' ORDER BY nr LIMIT 1`, 'rzecz:' + rz.id)[0];
      if (a) this._adresuj(rz.id, rz.cechy, rz.utworzyl, a.nr);
    }
    // zapis rzeczy z regułą lezy_z obszaru nie niesie (albo niesie dawny): spis dostaje go z rzeczy wskazanej.
    // To jest zwykłe liczenie spisu od nowa, a nie poprawka zastanego, więc nie zostawia śladu wyrównania.
    this.wyrownajZNatury({ slad: false });
    return { ok: true, rzeczy: glowy.length };
  }

  // --- zasiew: to, bez czego środowisko nie umie opisać samego siebie ---------------------------------------------
  // Ziarno ma nazwę i stałą tożsamość liczoną z tej nazwy. Raz zasiane zostaje rzeczą jak każda inna: gdy zmieni je
  // uczestnik, jego zmiana wygrywa i zasiew jej nie nadpisuje. Dopóki nikt poza automatem go nie ruszył, zasiew odświeża
  // je, gdy zmieni się w kodzie: inaczej stan budowy pod adresem rozjeżdżałby się z kodem (17 XI, uwaga po PR 33).
  // Od 18 XI zasiew przy tym nie milknie: nowa wersja z kodu dla rzeczy zmienionej ręką kładzie się obok jako jedna
  // widoczna propozycja, a ruch "domyslny" wraca do domyślnego jednym gestem (zasiew-nie-milknie.test.mjs).
  zasiej(ziarna) { return this._wKolejce(() => this._zasiej(ziarna)); }

  // Ziarno zasiane dawniej (losowy identyfikator, bez znacznika w mecie, np. po wwozie starego wywozu): rozpoznajemy
  // je po rodzaju, nazwie i autorze, zamiast siać drugi raz.
  _znajdzZiarno(z, cechy) {
    const k = z.rodzaj === 'ksztalt/1' ? { tytul: 'dla' } : this.ksztaltDla(z.rodzaj);
    const n = (k && k.tytul) || 'nazwa';
    if (typeof cechy[n] !== 'string') return null;
    const traf = this.spis({ rodzaj: z.rodzaj, gdzie: { [n]: cechy[n] }, odlozone: 'razem', limit: 5 }).find((x) => x.utworzyl === AUTOMAT);
    return traf ? traf.id : null;
  }

  async _zasiej(ziarna) {
    // Odcisk całego zasiewu. Obudzone Miejsce pytało bazę o każde ziarno z osobna (identyfikator, obszar, odcisk), choć
    // nic się nie zmieniło: pod żywym adresem ok. 317 wierszy czytanych przy każdym obudzeniu, zanim padło pierwsze
    // pytanie (zmierzone 18 XI 2026; dobowy limit wierszy jest wspólny dla całego konta). Gdy policzone ziarna są te same
    // co przy ostatnim pełnym przejściu, wystarcza jedno pytanie o zapamiętany odcisk. Odcisk liczy się z POLICZONYCH
    // cech wszystkich ziaren: ziarno, którego cechy podaje funkcja, jest przy obudzeniu liczone naprawdę, tak samo jak
    // w pełnym przejściu. Pierwsza wersja (c9d4cc7) brała tekst funkcji, a przykładowe narzędzia biorą swój kod ze
    // stałych spoza tego tekstu, więc zmiana kodu narzędzia nie odświeżyłaby go na istniejących Miejscach (własny
    // przegląd tego samego dnia). Tylko dla zasiewu podstawowego (tego z obszarem głównym): dosiewanie uczestnika idzie
    // zwykłą drogą. Pierwszy zasiew i każda zmiana ziaren idą pełnym przejściem, które robi dokładnie to, co dotąd.
    const podstawowy = ziarna.some((z) => z.meta === 'obszar_glowny');
    const odciskCalosci = (cechy) => szybkiOdcisk(JSON.stringify(ziarna.map((z, i) => [z.nazwa, z.rodzaj, z.obszar ?? null, z.meta ?? null, cechy[i]])));
    const zapamietany = podstawowy ? this.r.meta('zasiew:calosc') : null;
    if (zapamietany) {
      try {
        const cechy = [];
        for (const z of ziarna) cechy.push(typeof z.cechy === 'function' ? await z.cechy(this) : z.cechy);
        if (odciskCalosci(cechy) === zapamietany) return [];
      } catch { /* ziarno, którego nie da się policzyć z góry: pełne przejście policzy je po kolei i powie, co jest nie tak */ }
    }
    const zrobione = [], policzone = [];
    const zapisz = async (z, id, cechy, obszar, op, wersja) => {
      const ksztalt = z.rodzaj === 'ksztalt/1' ? null : this.ksztaltDla(z.rodzaj);
      if (z.rodzaj === 'ksztalt/1') { const b = sprawdzKsztalt(cechy); if (b.length) throw new Error(`ziarno ${z.nazwa}: ${b.join('; ')}`); }
      else if (ksztalt) { const s = sprawdzCechy(ksztalt, cechy, this._maRzecz, this._maZapis); if (s.bledy.length) throw new Error(`ziarno ${z.nazwa}: ${s.bledy.join('; ')}`); }
      const p = await this.r.przygotujPolozenie({ op, rodzaj: z.rodzaj, tresc: trescRzeczy({ obszar, cechy }), glowa: 'rzecz:' + id, wersja });
      if (!p.ok) throw new Error(`ziarno ${z.nazwa}: ${p.blad}`);
      const w = this.r.zatwierdzPolozenia(AUTOMAT, [p], { slad: 'zasiew' });
      if (!w.ok) throw new Error(`ziarno ${z.nazwa}: ${w.blad}`);
      if (!w.powtorzone) this._projekcja(id, z.rodzaj, obszar, p.id, w.wyniki[0].wersja, AUTOMAT, cechy, z.rodzaj === 'ksztalt/1' ? this.ksztaltDla('ksztalt/1') : ksztalt, false, w.wyniki[0].kiedy);
    };
    for (const z of ziarna) {
      const klucz = 'ziarno:' + z.nazwa;
      const cechy = typeof z.cechy === 'function' ? await z.cechy(this) : z.cechy;
      policzone.push(cechy);
      const obszar = z.obszar ? (this.r.meta('ziarno:' + z.obszar) || null) : null;
      const odcisk = szybkiOdcisk(JSON.stringify([z.rodzaj, obszar, cechy]));
      let id = this.r.meta(klucz);
      // Ziarno rodzaju, który ma klucz, dostaje tożsamość z klucza: inaczej ta sama rzecz dołożona potem ręką albo
      // przez narzędzie powstałaby drugi raz, pod innym identyfikatorem.
      const zKlucza = z.rodzaj === 'ksztalt/1' ? null : await this._idZKlucza(z.rodzaj, this.ksztaltDla(z.rodzaj), cechy);
      if (!id) {
        const stale = zKlucza || await idZ('ziarno', z.nazwa);
        id = this.rzecz(stale) ? stale : this._znajdzZiarno(z, cechy);
        if (id) this.r.ustawMeta(klucz, id);
      }
      if (id) {
        if (z.meta && this.r.meta(z.meta) !== id) this.r.ustawMeta(z.meta, id);
        if (this.r.meta('ziarno-odcisk:' + z.nazwa) === odcisk) continue;
        const rz = this.rzecz(id);
        if (!rz) continue;
        const taSama = rz.rodzaj === z.rodzaj && (rz.obszar ?? null) === (obszar ?? null) && JSON.stringify(rz.cechy) === JSON.stringify(cechy);
        if (taSama) { this.r.ustawMeta('ziarno-odcisk:' + z.nazwa, odcisk); continue; }
        // Zasiew ustępuje ręce (bez nadpisania; od 18 XI z propozycją, niżej): rzecz, którą sam założył, a potem ktoś
        // zmienił albo odłożył, zostaje po zmianie. Nie
        // ustępuje rzeczy, którą pod kluczem ziarna założył ktoś inny niż właściciel i której właściciel nigdy nie
        // ruszył: agent zajmował tak z góry nazwę pokrętła, które kod dopiero zasieje, i podstawiał własną deklarację
        // (niezależny atak, 17 XI 2026). Taka rzecz wraca do treści i miejsca z ziarna; obca wersja zostaje w historii.
        const zajeta = rz.utworzyl !== AUTOMAT && rz.utworzyl !== this.wlasciciel && rz.zmienil !== this.wlasciciel
          && !this.historia(id).some((h) => h.kto === this.wlasciciel);
        if (!zajeta && rz.odlozone) continue; // odłożona zostaje odłożona; domyślny o sobie nie przypomina
        // Zasiew nie milknie (18 XI 2026). Do tego dnia zmiana ręką zamrażała rzecz: kod przestawał ją odświeżać, a nowa
        // wersja domyślnego do niego nie dochodziła i nikt mu tego nie mówił (jego werdykt: rejestr poz. 199; prawo 2
        // planu: nic nie odchodzi po cichu). Teraz jego wersja dalej wygrywa, ale nowa wersja z kodu kładzie się obok
        // jako widoczna propozycja. Rzecz, która wróciła do poprzedniej wersji domyślnej (przyjęta propozycja, ruch
        // "domyslny"), idzie za kodem dalej sama, tak jak rzecz, której ręka nie ruszała.
        const poprzedni = this.r.meta('ziarno-odcisk:' + z.nazwa);
        const zaDomyslnym = rz.zmienil === AUTOMAT || (poprzedni != null && szybkiOdcisk(JSON.stringify([rz.rodzaj, rz.obszar ?? null, rz.cechy])) === poprzedni);
        if (!zajeta && !zaDomyslnym) {
          await this._polozDomyslny(rz, z.rodzaj, { obszar: obszar ?? null, cechy }, { nazwa: z.nazwa, op: `domyslny-${z.nazwa}-${odcisk}` });
          this.r.ustawMeta('ziarno-odcisk:' + z.nazwa, odcisk);
          zrobione.push(z.nazwa + ' (propozycja: domyślny zmienił się po zmianie ręką)');
          continue;
        }
        await zapisz(z, id, cechy, obszar, zajeta ? `zasiew-${z.nazwa}-${odcisk}-po-${rz.wersja}` : `zasiew-${z.nazwa}-${odcisk}`, rz.wersja);
        this.r.ustawMeta('ziarno-odcisk:' + z.nazwa, odcisk);
        zrobione.push(z.nazwa + ' (odświeżone)');
        continue;
      }
      id = zKlucza || await idZ('ziarno', z.nazwa);
      await zapisz(z, id, cechy, obszar, 'zasiew-' + z.nazwa, null);
      this.r.ustawMeta(klucz, id);
      this.r.ustawMeta('ziarno-odcisk:' + z.nazwa, odcisk);
      if (z.meta) this.r.ustawMeta(z.meta, id);
      zrobione.push(z.nazwa);
    }
    if (podstawowy) this.r.ustawMeta('zasiew:calosc', odciskCalosci(policzone));
    return zrobione;
  }
}
