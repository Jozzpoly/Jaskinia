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
// przedrostek „pochodne:” nie idzie do wywozu Miejsca (miejsce.mjs, eksport): to lustro pliku starej, obserwator przynosi je od nowa
export const KLUCZ_PLIKU = 'pochodne:jaskinia:plik';
export const KLUCZ_PLIKU_CZAS = 'pochodne:jaskinia:plik:zebrane';
const NAJWIEKSZY_PLIK = 8 * 1024 * 1024;

// Obserwator zapisuje plik faktów starej, tak jak przyszedł, gdy różni się czasem od tego, który dom już ma: jeden wiersz bazy
// na zmianę pliku (co kilka godzin), a nie na każde obejście. Także STARSZY: plik to lustro, nie fakt, a cofnięcie starej (jej
// maszyna czasu albo ręczne przywrócenie) ma dojść do domu, inaczej dom podawałby to, co stara właśnie wycofała (atak 8 XII, C1).
// Zwraca true, gdy zapisał.
export function zapamietajPlik(rdzen, { napis, zebrane } = {}) {
  if (!rdzen || typeof napis !== 'string' || !napis || napis.length > NAJWIEKSZY_PLIK || typeof zebrane !== 'string' || !zebrane) return false;
  const byl = rdzen.meta(KLUCZ_PLIKU_CZAS);
  if (byl === zebrane) return false;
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
  // wpis pliku, który nie jest repozytorium ani rodziną (np. null), odpada tu, a nie wywraca każde żądanie (atak 8 XII, J3)
  const czysty = { ...plik, repos: (plik.repos || []).filter((r) => r && typeof r === 'object' && typeof r.name === 'string'), families: (Array.isArray(plik.families) ? plik.families : []).filter((f) => f && typeof f === 'object') };
  const dane = zlozDane(czysty, zywe.map((r) => r.cechy));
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
      // „O danych” twarzy czyta, w ilu repozytoriach dom dał świeższe commity niż plik: liczymy to PO podmianie (atak 8 XII, Z1)
      const zPliku = new Map(czysty.repos.map((r) => [r.name, r]));
      dane.estate.zrodla.repo_z_nowszymi_commitami = (dane.repos || []).filter((r) => { const q = zPliku.get(r.name); return q && (r.commits !== q.commits || JSON.stringify(r.days) !== JSON.stringify(q.days)); }).length;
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
  constructor() { this.plik = null; this.plikCzas = null; this.tekst = null; this.znak = null; this.porazka = null; }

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
    // porażka złożenia jest zapamiętana do następnej chwili domu: gość nie wymusi drogiego przeliczania przy każdym żądaniu
    if (this.porazka && this.porazka.znak === znak) return { status: 503, blad: this.porazka.blad };
    if (this.znak !== znak || !this.tekst) {
      try {
        const repo = srod.dla(null).wszystkie({ rodzaj: 'repo/1' });
        const wlasne = liczbyZDomu((k) => rdzen.meta(k), (plik.repos || []).filter((r) => r && r.private === false && typeof r.name === 'string').map((r) => r.name));
        this.tekst = JSON.stringify(zlozWidok(plik, repo, { akt, wlasne }));
        this.znak = znak;
        this.porazka = null;
      } catch (e) {
        this.porazka = { znak, blad: 'dom nie złożył danych Jaskini z tego pliku: ' + String((e && e.message) || e).slice(0, 160) };
        return { status: 503, blad: this.porazka.blad };
      }
    }
    return { status: 200, tekst: this.tekst, znak };
  }
}
