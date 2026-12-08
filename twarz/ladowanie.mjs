// Wejście twarzy (Opus czatu, 8 XII 2026). Stara Jaskinia miała dane wklejone w stronę (zrzut); tu strona najpierw
// pobiera je żywe, składa w kształt starej (dane-starej.mjs), wkłada do #lib-data i dopiero wtedy uruchamia kod okien
// starej (jaskinia.js), który czyta je dokładnie tak jak dawniej. Kosztuje to Miejsce ok. 60 wierszy bazy na wejście
// (spis samych repo/1, `x-koszt` sprawdzony 8 XII), a nie 2,3 tys. jak cały spis.
import { ADRES_PLIKU, zlozDane } from './dane-starej.mjs';

const SPIS_REPO = '/api/srodowisko/spis?rodzaj=repo/1';

async function pobierz(adres, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const odp = await fetch(adres, { signal: c.signal });
    if (!odp.ok) throw new Error(`${adres}: ${odp.status}`);
    return await odp.json();
  } finally {
    clearTimeout(t);
  }
}

function powiedz(tekst) {
  const el = document.getElementById('layer');
  if (!el) return;
  const p = document.createElement('p');
  p.className = 'ladowanie';
  p.textContent = tekst;
  el.replaceChildren(p);
}

async function start() {
  powiedz('Wczytuję dane…');
  const [plik, spis] = await Promise.allSettled([pobierz(ADRES_PLIKU, 20000), pobierz(SPIS_REPO, 20000)]);
  const repo = spis.status === 'fulfilled' && Array.isArray(spis.value && spis.value.rzeczy)
    ? spis.value.rzeczy.filter((r) => r && r.rodzaj === 'repo/1' && r.cechy).map((r) => r.cechy)
    : [];
  if (plik.status !== 'fulfilled') {
    powiedz('Nie udało się wczytać pliku faktów (' + (plik.reason && plik.reason.message || 'brak odpowiedzi') +
      '). Bez niego okna nie mają godzin, notatek stanu ani wiedzy. Odśwież stronę za chwilę.');
    return;
  }
  const dane = zlozDane(plik.value, repo);
  if (spis.status !== 'fulfilled') dane.estate.zrodla.blad_miejsca = String(spis.reason && spis.reason.message || spis.reason);
  document.getElementById('lib-data').textContent = JSON.stringify(dane);
  const warstwa = document.getElementById('layer');
  if (warstwa) warstwa.replaceChildren(); // „Wczytuję dane…” znika, zanim kod okien starej weźmie warstwę
  const s = document.createElement('script');
  s.src = './jaskinia.js?v=' + encodeURIComponent(document.documentElement.dataset.build || '');
  document.body.appendChild(s);
}

start();
