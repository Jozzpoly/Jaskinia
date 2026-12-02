// Suwaki świata na Starcie, krok 1 (2 XII 2026, Opus czatu): czyste rachunki, bez strony. Jego słowa z 21 XI o karcie
// JV: „jest zagraj, nie ma ani suwaków ani ab”. Strona gospodarza ma suwaki świata od 21 XI (public/srodowisko.js:
// odczyt `read` z `what: 'ustawienia'`, `rysujSuwaki`, `etykietaPokretla`, `pokazWartosc`). Start bierze z tego najmniej:
// odpowiada światu na odczyt jego pokręteł i jego samego (`ja`), pokazuje pokrętła, o które świat zapytał, i zapisuje
// wartość dla tego świata tym samym ruchem co strona gospodarza (wartosc/1 w zasięgu świata). Presetów, historii i A/B
// tu nie ma: zostają na stronie gospodarza. Kod skopiowany ze strony gospodarza ma przy sobie wskazanie źródła;
// podwójna logika to dług zapisany w TYMCZASOWE.md (wiersz „Suwaki świata na Starcie”).

// Te same granice co strona gospodarza (srodowisko.js, read: ustawienia): nazwa pokrętła i ile nazw w jednym pytaniu.
export const NAZWA_POKRETLA = /^[a-z0-9_.]{3,250}$/;
export const NAZW_W_PYTANIU = 200;
export const CZYTANYCH_NAJWYZEJ = 64;   // ile różnych pokręteł panel jednego okna pamięta (strona gospodarza: 64)
export const RZECZ_ID = /^[0-9a-z]{26}$/;
export const ZESTAWY = 'srodowisko.zestawy';
// Typy, które panel Startu umie zmienić ręką; reszta stoi jako tekst (zmiana na stronie gospodarza albo ruchem).
export const ZMIENIALNE = ['liczba', 'czas', 'tak-nie', 'wybor'];

// Nazwy z pytania świata: tylko poprawne, bez powtórzeń, najwyżej NAZW_W_PYTANIU.
export function nazwyZPytania(m) {
  if (!m || !Array.isArray(m.nazwy)) return [];
  // Najpierw granica długości, potem przegląd, a powtórki przez Set: 20 pytań na 2 s po 400 000 powtórzonych nazw
  // trzymało stronę Startu 15 s, bo includes() szło po całej liście przy każdej nazwie (niezależny atak na #123, F1).
  const out = new Set();
  for (const n of m.nazwy.slice(0, NAZW_W_PYTANIU * 5)) if (typeof n === 'string' && n.length <= 250 && NAZWA_POKRETLA.test(n)) { out.add(n); if (out.size >= NAZW_W_PYTANIU) break; }
  return [...out];
}

// Ścieżka odczytu dla świata: jego pokrętła w zasięgu, o który pyta (dla: rzecz), jak strona gospodarza.
export function sciezkaUstawien(nazwy, dla) {
  return '/api/srodowisko/ustawienia?nazwy=' + nazwy.join(',') + (typeof dla === 'string' && RZECZ_ID.test(dla) ? '&dla=' + dla : '');
}

// Kopia z public/srodowisko.js (etykietaPokretla): ludzka nazwa pokrętła z opisu „Nazwa: co robi”, inaczej ostatni człon.
export function etykietaPokretla(d) {
  const m = /^([^:.]{2,40}):\s+(.+)$/s.exec((d && d.opis) || '');
  return m ? { nazwa: m[1], opis: m[2] } : { nazwa: String((d && d.nazwa) || '').split('.').pop().replace(/_/g, ' '), opis: (d && d.opis) || '' };
}

const liczbaPL = (x) => x.toLocaleString('pl-PL', { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 2 });
// Kopia z public/srodowisko.js (pokazWartosc).
export const pokazWartosc = (w, jednostka) => (typeof w === 'number' ? liczbaPL(w) : String(w)) + (jednostka ? ' ' + jednostka : '');

// Pokrętła w grupach, w kolejności świata (tak, jak sam o nie pytał), a nie alfabetycznie; jak strona gospodarza.
export function grupuj(deklaracje, czyta) {
  const kolejnosc = new Map([...czyta].map((x, i) => [x, i]));
  const grupy = new Map();
  const lista = [...(deklaracje || [])].filter((d) => d && czyta.has(d.nazwa))
    .sort((a, b) => (kolejnosc.get(a.nazwa) ?? 1e9) - (kolejnosc.get(b.nazwa) ?? 1e9));
  for (const d of lista) { const g = d.grupa || 'Inne'; if (!grupy.has(g)) grupy.set(g, []); grupy.get(g).push(d); }
  return grupy;
}

// Skąd jest wartość, słowami ręki (skrót zdania ze strony gospodarza: rysujSuwaki, skad).
export function skadWartosci(x, zasieg, d) {
  if (!x) return 'domyślne';
  const swoja = !!zasieg && x.skad === 'wartosc' && x.zasieg === zasieg;
  const skad = swoja ? 'ustawione dla tego świata'
    : x.skad === 'wartosc' ? 'wspólne, ustawione wyżej'
      : x.skad === 'zestaw' ? 'z presetu „' + x.zestaw + '”'
        : x.skad === 'brak' ? 'brak wartości' : 'domyślne';
  return skad + (x.skad === 'domyslna' || !d ? '' : ' · domyślnie ' + pokazWartosc(d.domyslna, d.jednostka));
}

// Zapis wartości dla jednego świata: ten sam ruch co strona gospodarza (poleUstawienia z opcje.zasieg). Bez zasięgu
// (świat czyta dla całego Miejsca) Start nie pisze: wspólne pokrętła stroi się w panelu ustawień strony gospodarza.
export function ruchWartosci(nazwa, zasieg, wartosc) {
  if (typeof nazwa !== 'string' || !NAZWA_POKRETLA.test(nazwa) || typeof zasieg !== 'string' || !RZECZ_ID.test(zasieg)) return null;
  return { co: 'poloz', rodzaj: 'wartosc/1', wersja: 'dowolna', cechy: { pokretlo: nazwa, zasieg, wartosc } };
}

// Wartość z pola panelu: liczba tylko skończona, tak-nie z pola wyboru, wybór tylko z listy deklaracji.
export function wartoscZPola(d, surowa) {
  if (!d) return undefined;
  if (d.typ === 'liczba' || d.typ === 'czas') { const w = Number(surowa); return surowa === '' || !Number.isFinite(w) ? undefined : w; }
  if (d.typ === 'tak-nie') return surowa === true;
  if (d.typ === 'wybor') return Array.isArray(d.wartosci) && d.wartosci.includes(surowa) ? surowa : undefined;
  return undefined;
}

// Odpowiedź na `read: 'ja'`: kto czyta i jaki gość mówi z tego okna. Start nie pisze w imieniu świata (pisze: false).
export function odpowiedzJa(czytaszJako, gosc) {
  return {
    uczestnik: czytaszJako || null,
    gosc: gosc && typeof gosc.id === 'string' ? { rzecz: gosc.id, nazwa: (gosc.cechy && gosc.cechy.nazwa) || null, umowa: (gosc.cechy && gosc.cechy.umowa) || null, imie: 'gosc-' + gosc.id } : null,
    pisze: false,
  };
}

// Ile pytań świat może zadać Startowi: najwyżej `ile` w oknie `ms` (każde pytanie to odczyt z Miejsca, a świat
// w ramce jest cudzym kodem). Zwraca nowy stan i to, czy pytanie przechodzi.
export function kubelek(stan, teraz, { ile = 20, ms = 2000 } = {}) {
  const swieze = (stan || []).filter((t) => teraz - t < ms);
  if (swieze.length >= ile) return { stan: swieze, wolno: false };
  return { stan: [...swieze, teraz], wolno: true };
}

// Słowa odmowy, gdy świat prosi o coś, czego Start mu nie daje.
export const ODMOWA_CZYTANIA = 'Start czyta światu tylko jego pokrętła (ustawienia) i jego samego (ja); spis, rzeczy i kształty daje strona gospodarza (/srodowisko/)';
// Świat okno/3 pyta o siedlisko (save_state, emit_event) i czeka na wynik: Start odpowiada od razu odmową, zamiast milczeć
// do timeoutu świata (uwaga 2 Neona pod #123: 12–15 s przy każdym zapisie stanu). Siedlisko na Starcie przyjdzie ze wspólnym
// mostem (szew mostu pod #107).
export const ODMOWA_SIEDLISKA = 'Start nie trzyma jeszcze stanu świata ani nie przekazuje jego zdarzeń; siedlisko działa na stronie gospodarza (/srodowisko/)';
export const ODMOWA_RUCHU = 'Start nie pisze w imieniu świata; ruchy z okna przyjmuje strona gospodarza (/srodowisko/), gdy gość ma umowę okno/3';
