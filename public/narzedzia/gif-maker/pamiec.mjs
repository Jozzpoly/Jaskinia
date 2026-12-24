// Pamięć GIF Makera (16 XII 2026, pomocnik Opusa Code): klatki, ich kolejność i ustawienia wracają po zamknięciu okna.
// Powód: narzędzie w oknie Jaskini żyje w piaskownicy bez localStorage, więc 34 klatki ginęły razem z kartą. Stan trzyma
// gospodarz (strona Jaskini, w tej przeglądarce), a rozmowa ma trzy słowa: remember, result, restore. Gospodarz, który nie
// powie w „hi”, że umie remember, nie dostaje nic i narzędzie nic nie obiecuje.
// Tu są kształt stanu, tempo wysyłania i zdania, bez DOM; app.mjs składa stan z ekranu i kładzie go z powrotem.
// Gotowego GIF-a nie pamiętamy: z tych samych klatek i ustawień wychodzi bajt w bajt ten sam plik.

export const WERSJA_STANU = 1;
export const LIMIT_PAMIECI = 64 * 1024 * 1024;

// Nieznany albo uszkodzony stan odrzucamy w całości: połowa czyjejś pracy udająca całość jest gorsza niż jej brak.
export function dobryStan(stan) {
  if (!stan || typeof stan !== 'object' || stan.v !== WERSJA_STANU || !Array.isArray(stan.pliki) || !stan.pliki.length) return false;
  if (!stan.pliki.every((p) => p && typeof p.nazwa === 'string' && (p.dane instanceof Blob || typeof p.blad === 'string'))) return false;
  const ile = stan.pliki.length;
  const numery = (lista) => Array.isArray(lista) && new Set(lista).size === lista.length && lista.every((i) => Number.isInteger(i) && i >= 0 && i < ile);
  // wyrzucone klatki doszły 24 XII 2026 bez zmiany wersji: zapis bez tego pola czyta się jak dotąd
  return numery(stan.kolejnosc) && (stan.wylaczone === undefined || numery(stan.wylaczone));
}

function odmiana(n, jedna, kilka, wiele) {
  if (n === 1) return jedna;
  return n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? kilka : wiele;
}

export function opisKlatek(n) {
  return n + ' ' + odmiana(n, 'klatka', 'klatki', 'klatek');
}

// „z dzisiaj, 9:05”, „z wczoraj, 21:14”, „z 13 grudnia, 21:14”; zły albo brakujący czas nie psuje zdania
export function opisChwili(kiedy, teraz = new Date()) {
  const d = new Date(kiedy ?? NaN);
  if (Number.isNaN(d.getTime())) return 'z poprzedniej pracy';
  const dni = Math.round((new Date(teraz.getFullYear(), teraz.getMonth(), teraz.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  const dzien = dni === 0 ? 'z dzisiaj' : dni === 1 ? 'z wczoraj'
    : 'z ' + d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', ...(d.getFullYear() === teraz.getFullYear() ? {} : { year: 'numeric' }) });
  return dzien + ', ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
}

export function zdanieWrocilo(klatek, kiedy, teraz) {
  return odmiana(klatek, 'Wróciła ', 'Wróciły ', 'Wróciło ') + opisKlatek(klatek) + ' ' + opisChwili(kiedy, teraz) + '.';
}

export function zdanieZaDuzo(bajty, limit = LIMIT_PAMIECI) {
  const mb = (b) => (Math.ceil(b / 1048576 * 10) / 10).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' MB';
  return 'Tej pracy Jaskinia nie zapamięta: klatki mają razem ' + mb(bajty) + ', a mieści się ' + mb(limit) + '. Pracuj dalej, tylko pobierz GIF, zanim zamkniesz okno.';
}

// Wysyłanie: pierwsza zmiana po ciszy idzie prawie od razu (kto zaraz zamknie kartę, też odzyska pracę), następne najwyżej
// raz na sekundę. Ostatni stan wygrywa, a składanie (kopiowanie klatek) starszego stanu przegrywa z nowszym. `zloz` oddaje stan, null (nie ma czego pamiętać) albo rzuca zdanie dla człowieka.
export function utworzPamiec({ wyslij, zloz, naWynik = () => {}, coIle = 1000, zegar = setTimeout, stopZegar = clearTimeout, czas = () => performance.now() }) {
  let umie = false, brudne = false, czeka = null, nr = 0, ostatni = null, poszlo = -Infinity;
  const poslij = (state) => { ostatni = 'pamiec-' + (++nr); poszlo = czas(); wyslij({ type: 'remember', id: ostatni, state }); };
  async function teraz() {
    czeka = null;
    const moj = ++nr;
    let stan;
    try { stan = await zloz(); } catch (blad) { if (moj === nr) naWynik({ ok: false, zdanie: blad instanceof Error ? blad.message : String(blad) }); return; }
    if (moj !== nr || !stan) return;
    brudne = false;
    poslij(stan);
  }
  const zaplanuj = () => { if (umie && czeka === null) czeka = zegar(teraz, Math.max(50, poszlo + coIle - czas())); };
  return Object.freeze({
    get umie() { return umie; },
    powitanie(lista) { umie = Array.isArray(lista) && lista.includes('remember'); if (brudne) zaplanuj(); },
    zmiana() { brudne = true; zaplanuj(); },
    zapomnij() { if (czeka !== null) stopZegar(czeka); czeka = null; brudne = false; nr++; if (umie) poslij(null); },
    wynik(w) {
      if (!w || w.id !== ostatni) return;
      naWynik(w.ok ? { ok: true } : { ok: false, zdanie: 'Jaskinia nie zapamiętała tej pracy: ' + (typeof w.error === 'string' && w.error ? w.error : 'nie powiedziała dlaczego') });
    },
  });
}
