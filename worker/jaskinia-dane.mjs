// Dane Jaskini z domu: styk twarzy i fundamentu (Opus Code, 8 XII 2026 wieczorem).
//
// Po co. Twarz pod /jaskinia/ (okna starej Jaskini) czyta jeden dokument w kształcie `dane/library.json` starej. Do 8 XII
// ściągała go sama ze strony starej (github.io) i dokładała do niego kilka liczb z Miejsca. Jozz 8 XII 18:12: twarz bez
// fundamentu i fundament bez twarzy są dla niego tak samo bezużyteczne, „musi być na raz”. Od teraz dokument składa dom:
// twarz pyta tylko dom (GET ADRES_JASKINI), a dom bierze to, co ma sam, i to, co jeszcze dziedziczy po starej.
//
// Co jest czyje (pochodzenie każdej części idzie w `estate.zrodla`, a twarz mówi to w „O danych”):
//   - ostatni pełny plik faktów starej dom trzyma u siebie (obserwator zapisuje go przy każdej jego zmianie), więc twarz nie
//     potrzebuje już strony starej, a gdyby stara zgasła, dom dalej ma jej ostatni stan;
//   - na to idzie to, co dom wie sam i świeżej: rzeczy repo/1 (zasada łączenia ta sama co w twarzy do dziś: twarz/dane-starej.mjs,
//     zlozDane, żeby dom nie liczył inaczej niż ona), identyfikatory rzeczy do słów właściciela i numer ostatniego aktu;
//   - commity, dni i godziny liczone przez sam dom z GitHuba (pępowina, część 2) dochodzą tą samą drogą, bez zmiany w twarzy.
// Czytanie jest otwarte jak reszta domu (gość widzi to samo co twarz), a rzeczy czyta się okularami gościa.

import { zlozDane, idyRepo, przeliczCalosc } from '../twarz/dane-starej.mjs';
import { liczbyZDomu, KLUCZ_ZNAKU } from './commity.mjs';

export const ADRES_JASKINI = '/api/srodowisko/jaskinia';
export const KLUCZ_PLIKU = 'jaskinia:plik';
export const KLUCZ_PLIKU_CZAS = 'jaskinia:plik:zebrane';
const NAJWIEKSZY_PLIK = 8 * 1024 * 1024;

// Obserwator zapisuje plik faktów starej, tak jak przyszedł, tylko gdy jest nowszy niż ten, który dom już ma: jeden wiersz
// bazy na zmianę pliku (co kilka godzin), a nie na każde obejście. Zwraca true, gdy zapisał.
export function zapamietajPlik(rdzen, { napis, zebrane } = {}) {
  if (!rdzen || typeof napis !== 'string' || !napis || napis.length > NAJWIEKSZY_PLIK || typeof zebrane !== 'string' || !zebrane) return false;
  const byl = rdzen.meta(KLUCZ_PLIKU_CZAS);
  if (byl && !(Date.parse(zebrane) > Date.parse(byl))) return false;
  rdzen.ustawMeta(KLUCZ_PLIKU, napis);
  rdzen.ustawMeta(KLUCZ_PLIKU_CZAS, zebrane);
  return true;
}

// Pola rekordu repozytorium, które dom liczy sam (commity.mjs: agreguj), w kształcie pliku starej.
export const POLA_WLASNE = ['commits', 'merges', 'first_ts', 'last_ts', 'active_days', 'days', 'hours', 'weekdays', 'authors', 'coauthors', 'max_day'];

// Złożenie dokumentu z obiektu pliku, rzeczy repo/1 i liczb policzonych przez dom (czyste: bez bazy i bez sieci;
// sprawdzian: jaskinia-dane.test.mjs). `wlasne`: Map(nazwa repo -> liczby z commity.mjs) albo null.
export function zlozWidok(plik, rzeczyRepo = [], { akt = null, wlasne = null } = {}) {
  const zywe = (Array.isArray(rzeczyRepo) ? rzeczyRepo : []).filter((r) => r && r.rodzaj === 'repo/1' && !r.odlozone && r.cechy);
  const dane = zlozDane(plik, zywe.map((r) => r.cechy));
  dane.estate.zrodla.repo_id = idyRepo(zywe);
  if (Number.isSafeInteger(akt) && akt >= 0) dane.estate.zrodla.akt = akt;
  dane.estate.zrodla.zlozone = 'dom';
  // Liczby policzone przez dom zastępują liczby z pliku: to te same znaczenia (sprawdzone pole po polu na prawdziwym pliku,
  // 8 XII: 28 z 29 repozytoriów bez żadnej różnicy, 29. to puste repozytorium, którego dom nie rusza), tylko świeże.
  // Sumy całości i rodzin liczą się od nowa tą samą funkcją co w twarzy, a chwila danych to czas ostatniego liczenia domu.
  if (wlasne && wlasne.size) {
    let ile = 0, najnowsze = 0;
    for (const r of dane.repos || []) {
      const w = wlasne.get(r.name);
      if (!w) continue;
      for (const p of POLA_WLASNE) r[p] = w[p];
      ile++;
      const t = Date.parse(w.stan_na || '');
      if (Number.isFinite(t) && t > najnowsze) najnowsze = t;
    }
    if (ile) {
      przeliczCalosc(dane);
      dane.estate.zrodla.wlasne = { repo: ile, z: (dane.repos || []).length, stan_na: najnowsze ? new Date(najnowsze).toISOString() : null, pola: POLA_WLASNE };
      const tP = Math.floor(najnowsze / 1000);
      if (tP > (dane.estate.generated_ts || 0)) dane.estate.generated_ts = tP;
    }
  }
  return dane;
}

// Pamięć w instancji obiektu Miejsca: plik parsujemy raz na jego wersję, a dokument składamy raz na akt. Kolejne otwarcia
// strony w tej samej chwili domu kosztują jeden odczyt meta, bez czytania rzeczy.
export class DaneJaskini {
  constructor() { this.plik = null; this.plikCzas = null; this.tekst = null; this.znak = null; }

  _plik(rdzen) {
    const czas = rdzen.meta(KLUCZ_PLIKU_CZAS);
    if (!czas) return null;
    if (this.plikCzas !== czas || !this.plik) {
      let d = null;
      try { d = JSON.parse(rdzen.meta(KLUCZ_PLIKU) || 'null'); } catch { d = null; }
      if (!d || typeof d !== 'object' || !d.estate || !Array.isArray(d.repos)) return null;
      this.plik = d; this.plikCzas = czas; this.tekst = null; this.znak = null;
    }
    return this.plik;
  }

  // { status, tekst } albo { status, blad }
  odpowiedz(rdzen, srod) {
    const plik = this._plik(rdzen);
    if (!plik) return { status: 503, blad: 'dom nie ma jeszcze danych Jaskini: obserwator zapisuje je przy najbliższym obejściu (do 30 minut po wdrożeniu)' };
    const akt = srod.ostatniNr();
    const znak = this.plikCzas + '|' + akt + '|' + (rdzen.meta(KLUCZ_ZNAKU) || '');
    if (this.znak !== znak || !this.tekst) {
      const repo = srod.dla(null).wszystkie({ rodzaj: 'repo/1' });
      const wlasne = liczbyZDomu((k) => rdzen.meta(k), (plik.repos || []).filter((r) => r && r.private === false).map((r) => r.name));
      this.tekst = JSON.stringify(zlozWidok(plik, repo, { akt, wlasne }));
      this.znak = znak;
    }
    return { status: 200, tekst: this.tekst, znak };
  }
}
