// Mowa świata pod oknem Startu (2 XII 2026, Opus czatu): czyste rachunki paska pod oknem, bez strony.
// Sprawdziany: worker/start-mowa.test.mjs. Rysuje start.mjs (sluchajSwiata i słuchacz wiadomości).
// Świat, który zna umowę okna (worker/opis.mjs, UMOWA OKNA), mówi sygnałami (signals: nazwy i liczby) i zdarzeniami
// (event z poziomem info, uwaga, blad; flag to znacznik świata). Strona gospodarza ma taki pas od 21 XI (public/srodowisko.js,
// „Mowa świata pod oknem”) i stąd granice: wszystko z ramki to cudzy tekst, więc tylko liczby skończone, krótkie nazwy,
// krótkie zdania i twarde limity liczby. Start pokazuje mniej niż strona gospodarza (cztery nazwy, nie osiem), bo jego okna
// są mniejsze, a świat ma zostać światem.

export const NAZW = 4; // ile nazw pamięta i pokazuje jedno okno; dalsze pomijamy bez błędu
export const PROBEK = 40; // ile ostatnich liczb na wykresik (JV mówi 4 razy na sekundę: ok. 10 sekund)
export const ZDARZEN = 8; // ile ostatnich zdarzeń zna podpowiedź pod wskaźnikiem
export const DL_NAZWY = 24;
export const DL_WARTOSCI = 24;
export const DL_ZDARZENIA = 200;
const KLUCZY = 64; // tyle kluczy z jednej wiadomości w ogóle oglądamy (umowa mówi o 24)

// Najpierw ucinamy, potem składamy białe znaki: świat może przysłać 100 MB tekstu, a zamiana na całości trzymała stronę
// Startu kilka sekund (niezależny atak na #122, 2 XII: 8,2 s przy jednym zdarzeniu). Zapas ×4 na zwinięte odstępy.
const jednaLinia = (t, ile) => (typeof t === 'string' ? t : typeof t === 'boolean' ? String(t) : '').slice(0, ile * 4).replace(/\s+/g, ' ').trim();

export function nazwaSygnalu(k) {
  return jednaLinia(k, DL_NAZWY).slice(0, DL_NAZWY);
}

// Dopisuje liczbę do serii i ucina serię od najstarszej strony. Zwraca tę samą tablicę.
export function dopiszProbke(probki, v, max = PROBEK) {
  probki.push(v);
  while (probki.length > max) probki.shift();
  return probki;
}

// Wartości z wiadomości signals do mapy okna (nazwa -> { probki, tekst }). Liczby skończone idą do serii, napis albo
// prawda/fałsz jest stanem słownym (bez wykresu), wszystko inne pomijamy. Zwraca, czy coś się zmieniło.
export function przyjmijSygnaly(sygnaly, wartosci, { nazw = NAZW, probek = PROBEK } = {}) {
  if (!wartosci || typeof wartosci !== 'object' || Array.isArray(wartosci)) return false;
  let zmiana = false, ile = 0;
  for (const k0 in wartosci) {
    if (!Object.prototype.hasOwnProperty.call(wartosci, k0)) continue;
    if (++ile > KLUCZY) break;
    const k = nazwaSygnalu(k0);
    if (!k) continue;
    if (!sygnaly.has(k) && sygnaly.size >= nazw) continue;
    const w = wartosci[k0];
    const s = sygnaly.get(k) || { probki: [], tekst: null };
    if (typeof w === 'number' && Number.isFinite(w)) { dopiszProbke(s.probki, w, probek); s.tekst = null; }
    else if (typeof w === 'string' || typeof w === 'boolean') s.tekst = jednaLinia(w, DL_WARTOSCI).slice(0, DL_WARTOSCI);
    else continue;
    sygnaly.set(k, s);
    zmiana = true;
  }
  return zmiana;
}

// Umowa okna mówi info, uwaga, blad (tak mówi JV); przyrząd starej Jaskini mówił warn i error. Oba znaczą to samo.
// Własne pola mapy, nie jej prototyp: poziom "constructor" albo "__proto__" to zwykłe info.
const POZIOMY = new Map([['info', 'info'], ['uwaga', 'uwaga'], ['warn', 'uwaga'], ['blad', 'blad'], ['error', 'blad'], ['flag', 'flag']]);
export function poziomZdarzenia(p) {
  return (typeof p === 'string' && POZIOMY.get(p)) || 'info';
}

// Zdarzenie albo znacznik do listy okna (najnowsze pierwsze, najwyżej ZDARZEN). Pusty tekst nic nie dopisuje.
export function dopiszZdarzenie(lista, tekst, poziom, kiedy = new Date(), max = ZDARZEN) {
  if (typeof tekst !== 'string') return false;
  const t = jednaLinia(tekst, DL_ZDARZENIA).slice(0, DL_ZDARZENIA);
  if (!t) return false;
  lista.unshift({ tekst: t, poziom: poziomZdarzenia(poziom), kiedy });
  if (lista.length > max) lista.length = max;
  return true;
}

// Jak strona gospodarza (liczbaPL), tylko ogromne liczby krótko: 1e300 jako setki cyfr rozepchnęłoby pasek.
export const liczba = (x) => Math.abs(x) >= 1e9 ? x.toExponential(2).replace('.', ',')
  : x.toLocaleString('pl-PL', { maximumFractionDigits: Math.abs(x) >= 100 ? 0 : 2 });

// Punkty łamanej wykresiku w polu szer x wys. Najnowsza próbka stoi przy prawej krawędzi, a seria krótsza niż max
// rośnie od prawej, więc szerokość wykresu to zawsze ten sam odcinek czasu. Stała seria to kreska w połowie wysokości.
export function punktyWykresu(probki, szer = 48, wys = 14, max = PROBEK) {
  const n = probki.length;
  if (n < 2) return '';
  let mn = Infinity, mx = -Infinity;
  for (const v of probki) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const r = mx - mn;
  const krok = szer / Math.max(1, Math.max(max, n) - 1);
  return probki.map((v, i) => {
    let t = r > 0 && Number.isFinite(r) ? (v - mn) / r : 0.5;
    if (!Number.isFinite(t)) t = 0.5;
    const x = szer - (n - 1 - i) * krok;
    const y = wys - 1 - t * (wys - 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

const probkiSlowo = (n) => n === 1 ? 'próbka' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'próbki' : 'próbek');

// Co widać przy nazwie i co mówi podpowiedź pod wskaźnikiem.
export function opisSygnalu(k, s) {
  if (s.tekst !== null) return { wartosc: s.tekst, tytul: `${k}: ${s.tekst}` };
  const n = s.probki.length;
  if (!n) return { wartosc: '–', tytul: k };
  const ost = s.probki[n - 1];
  if (n === 1) return { wartosc: liczba(ost), tytul: `${k}: ${liczba(ost)}` };
  let mn = Infinity, mx = -Infinity;
  for (const v of s.probki) { if (v < mn) mn = v; if (v > mx) mx = v; }
  return { wartosc: liczba(ost), tytul: `${k}: ${liczba(ost)}; ostatnie ${n} ${probkiSlowo(n)}, od ${liczba(mn)} do ${liczba(mx)}` };
}

// Podpowiedź pod ostatnim zdarzeniem: cała lista z godzinami, najnowsze u góry.
export function opisZdarzen(lista) {
  const slowo = { uwaga: 'uwaga', blad: 'błąd', flag: 'znacznik' };
  // znacznik bez opisu ma za tekst samo słowo „znacznik”: wtedy bez powtórzenia
  return lista.map((z) => { const s = slowo[z.poziom]; return `${z.kiedy.toLocaleTimeString('pl-PL')} ${s && s !== z.tekst ? s + ': ' : ''}${z.tekst}`; }).join('\n');
}
