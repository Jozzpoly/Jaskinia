// Suwaki świata na Starcie, krok 1 (2 XII 2026, Opus czatu): czyste rachunki, bez strony. Jego słowa z 21 XI o karcie
// JV: „jest zagraj, nie ma ani suwaków ani ab”. Strona gospodarza ma suwaki świata od 21 XI (public/srodowisko.js:
// odczyt `read` z `what: 'ustawienia'`, `rysujSuwaki`, `etykietaPokretla`, `pokazWartosc`). Start bierze z tego najmniej:
// pokazuje pokrętła, o które świat zapytał, i zapisuje wartość dla tego świata tym samym ruchem co strona gospodarza
// (wartosc/1 w zasięgu świata). Na pytania świata (`ja`, `ustawienia`, odmowy, kubełek) od 6 XII odpowiada wspólny
// moduł gospodarza okna (public/gospodarz-okna.mjs, #129); stąd zniknęły nazwyZPytania, sciezkaUstawien, odpowiedzJa,
// kubelek i słowa odmów. Presetów, historii i A/B tu nie ma: zostają na stronie gospodarza. Kod skopiowany ze strony gospodarza ma przy sobie wskazanie źródła;
// podwójna logika to dług zapisany w TYMCZASOWE.md (wiersz „Suwaki świata na Starcie”).

// Ta sama granica nazwy pokrętła co strona gospodarza i moduł gospodarza okna (zapis wartości z panelu).
export const NAZWA_POKRETLA = /^[a-z0-9_.]{3,250}$/;
export const CZYTANYCH_NAJWYZEJ = 64;   // ile różnych pokręteł panel jednego okna pamięta (strona gospodarza: 64)
export const RZECZ_ID = /^[0-9a-z]{26}$/;
export const ZESTAWY = 'srodowisko.zestawy';
// Typy, które panel Startu umie zmienić ręką; reszta stoi jako tekst (zmiana na stronie gospodarza albo ruchem).
export const ZMIENIALNE = ['liczba', 'czas', 'tak-nie', 'wybor'];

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

