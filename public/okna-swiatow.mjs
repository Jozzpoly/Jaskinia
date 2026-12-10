// Warstwa okien światów (Opus Code). Powstała 21 XI 2026 jako okna-swobodne.js, a 27 XI wydzielona do modułu bez zmiany
// zachowania (tor 1 z fali 3 Argona): tę samą warstwę montuje strona gospodarza i ma ją zamontować płótno Startu.
// Okno świata da się przesunąć za pasek, zmienić mu rozmiar z rogu albo krawędzi, położyć obok drugiego i przykleić do
// krawędzi ekranu (połowa, całość); kliknięte idzie na wierzch, dwuklik na pasku daje cały ekran i powrót, a układ wraca
// po przeładowaniu. Jozz, 21 XI 17:28, o nowej Jaskini: „nie moge ani przesuwać ani nic, w poruwnaniu do starej jaskini
// ta jest tragiczna w tej kwesti”.
// Moduł nie zna ani strony gospodarza, ani Startu, ani drzwi. Dostaje kontener i adapter pamięci układu (zasada 8: jawny
// adapter). Okna kładzie do kontenera strona (strona gospodarza robi to sama) albo sama warstwa (otworz: twarz, która
// własnych okien nie ma, od 30 XI 2026). Telefon (do 40 rem) zostaje bez zmian: tam okno zajmuje cały ekran.
// TYMCZASOWE (wpis w TYMCZASOWE.md): strona gospodarza pamięta układ w tej przeglądarce; docelowo układ jako rzecz
// w Miejscu (okno/2), żywo między urządzeniami i z cofaniem gestu. Odległość przyklejania i rozmiar uchwytów idą ze
// zmiennych CSS (okna-swobodne.css), nie z tego pliku.

export const KLUCZ_PRZEGLADARKI = 'jaskinia:okna:uklad:v1';
export const MIN_W = 280;
export const MIN_H = 160;
// tyle paska zostaje na ekranie, gdy okno wysunięto za krawędź: zawsze da się je chwycić
export const PASEK_NA_EKRANIE = 80;

// --- geometria bez przeglądarki (sprawdziany w Node: worker/okna-swiatow.test.mjs) -------------------------------------

// Obszar okien `e` to { lewo, szer, gora, dol }: lewa krawędź i szerokość obszaru (bez paska przewijania), dolna krawędź
// paska u góry i górna krawędź doku. `lewo` jest niezerowe tylko wtedy, gdy okna leżą w kontenerze, który nie zaczyna się
// przy lewej krawędzi okna przeglądarki (obszar: 'kontener'); bez niego liczy się od zera, jak od 21 XI.
const lewo = (e) => (Number.isFinite(e.lewo) ? e.lewo : 0);

// Prostokąt okna w granicach obszaru. Okno nie wchodzi na pasek ani na dok i nie jest mniejsze niż MIN_W na MIN_H.
// granice 'pasek' (tak było od 21 XI): okno wolno wysunąć za lewą i prawą krawędź, byle zostało PASEK_NA_EKRANIE pikseli
// paska; granice 'calosc' (czerwcowy pulpit z 2 VI): okno zostaje całe w obszarze. Którą zasadę wybrać, rozstrzyga jego
// ręka (Argon, fala 3, pułapka 3), więc moduł umie obie.
export function wGranicach(g, e, granice = 'pasek') {
  const L = lewo(e);
  const w = Math.max(MIN_W, Math.min(g.w, e.szer));
  const h = Math.max(MIN_H, Math.min(g.h, e.dol - e.gora));
  const x = granice === 'calosc'
    ? Math.min(Math.max(g.x, L), Math.max(L, L + e.szer - w))
    : Math.min(Math.max(g.x, L + PASEK_NA_EKRANIE - w), L + e.szer - PASEK_NA_EKRANIE);
  const y = granice === 'calosc'
    ? Math.min(Math.max(g.y, e.gora), Math.max(e.gora, e.dol - h))
    : Math.min(Math.max(g.y, e.gora), e.dol - 40);
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

// Prostokąt przyklejenia: 'lewo' i 'prawo' to połowy obszaru między paskiem a dokiem, 'calosc' to cały ten obszar.
export function prostokatPrzyklejenia(strona, e) {
  const L = lewo(e), pol = Math.round(e.szer / 2), h = e.dol - e.gora;
  if (strona === 'lewo') return { x: L, y: e.gora, w: pol, h };
  if (strona === 'prawo') return { x: L + pol, y: e.gora, w: e.szer - pol, h };
  if (strona === 'calosc') return { x: L, y: e.gora, w: e.szer, h };
  return null;
}

// Gdzie przykleić okno, które ręka niesie wskaźnikiem w (x, y): przy górnej krawędzi obszaru na cały obszar, przy lewej
// albo prawej na połowę; `prog` to odległość od krawędzi (zmienna CSS --okna-przyklejanie).
export function strefaPrzyklejania(x, y, e, prog) {
  const L = lewo(e);
  if (y <= e.gora + prog) return prostokatPrzyklejenia('calosc', e);
  if (x <= L + prog) return prostokatPrzyklejenia('lewo', e);
  if (x >= L + e.szer - prog) return prostokatPrzyklejenia('prawo', e);
  return null;
}

// Czy prostokąt zajmuje cały obszar okien (z tolerancją zaokrągleń).
export const jestCaly = (r, e) => {
  const c = prostokatPrzyklejenia('calosc', e);
  return ['x', 'y', 'w', 'h'].every((k) => Math.abs(r[k] - c[k]) <= 2);
};

// Prostokąt okna przy zmianie rozmiaru od krawędzi albo rogu `tryb` ('n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw') o (dx, dy)
// od prostokąta `start`, w obszarze `e`. Rozmiar nie wychodzi poza obszar: róg zostaje do chwycenia nad dokiem, a ciągnięta
// lewa krawędź nie przesuwa prawej (atak Neona na 103: N3a róg 150 px pod kontenerem, N3b prawa krawędź z 1100 na 950).
// Górna krawędź tak samo: nie rusza dolnej i nie wchodzi na pasek strony (8 XII 2026, Opus czatu; wiersz R4 jego 100%,
// jego słowa z 16 XI: „nie tylko lewy dolny róg, powinienem moc każda ścianę moc przesunąć”).
export function rozmiarOdKrawedzi(start, tryb, dx, dy, e) {
  const g = { ...start }, L = lewo(e), P = L + e.szer;
  if (tryb.includes('e')) g.w = Math.min(start.w + dx, Math.max(MIN_W, P - start.x));
  if (tryb.includes('s')) g.h = Math.min(start.h + dy, Math.max(MIN_H, e.dol - start.y));
  if (tryb.includes('w')) { const prawa = start.x + start.w; g.x = Math.max(L, Math.min(prawa - MIN_W, start.x + dx)); g.w = prawa - g.x; }
  if (tryb.includes('n')) { const dolna = start.y + start.h; g.y = Math.max(e.gora, Math.min(dolna - MIN_H, start.y + dy)); g.h = dolna - g.y; }
  return g;
}

// Okno na całym obszarze chwycone za pasek wraca do rozmiaru sprzed pełnego ekranu i jedzie pod ręką, trzymane w tym samym
// miejscu paska (ułamek szerokości), jak w Windows. Jozz 8 XII 2026: „chce przesunać aby te okno było na cały ekran to mam
// miec mozliwosc tak zrobic a pozniej to odsunąć”. Zwraca prostokąt, od którego liczy się dalszy ruch ręki.
export function startZPelnego(start, przed, x0) {
  if (!przed || ![przed.x, przed.y, przed.w, przed.h].every(Number.isFinite) || przed.w <= 0 || przed.h <= 0) return start;
  const fx = start.w > 0 ? Math.min(1, Math.max(0, (x0 - start.x) / start.w)) : 0.5;
  return { x: Math.round(x0 - fx * przed.w), y: start.y, w: Math.round(przed.w), h: Math.round(przed.h) };
}

// Ile okien leży już na stole przed nowym oknem bez pamięci: o tyle kroków kaskady staje ono niżej i w lewo, żeby nie
// przykryło ich w całości. Liczą się tylko okna widoczne i już przyjęte przez warstwę. Po przeładowaniu strona kładzie kilka
// okien naraz, a jeden przebieg przyjmowania liczył każde z pozostałymi z tej samej partii: wszystkie stawały w tym samym
// miejscu, jedno dokładnie na drugim (na pniu od 21 XI; druga linia Fable na zgłoszeniu 100, 27 XI 2026).
export const ileOkienPrzedNim = (okna, s) => okna.filter((x) => x !== s && !x.hidden && !!(x.dataset && x.dataset.swobodne)).length;

// Pamięć układu w tej przeglądarce: jeden wpis z mapą „klucz okna -> prostokąt”. Ten sam wpis i ten sam format co
// okna-swobodne.js od 21 XI, więc układy zapisane przed wydzieleniem modułu wracają. Bez pamięci przeglądarki (tryb
// prywatny, zablokowane dane) układ żyje do przeładowania.
export function pamiecPrzegladarki(klucz = KLUCZ_PRZEGLADARKI, magazyn = null) {
  // sam dostęp do localStorage potrafi rzucić wyjątek (zablokowane dane strony), więc dopiero wewnątrz try
  const m = () => magazyn || globalThis.localStorage;
  let uklad = {};
  try { uklad = JSON.parse(m().getItem(klucz) || '{}') || {}; } catch { uklad = {}; }
  return {
    czytaj: (k) => (Object.prototype.hasOwnProperty.call(uklad, k) ? uklad[k] : null),
    zapisz: (k, wpis) => {
      uklad[k] = wpis;
      try { m().setItem(klucz, JSON.stringify(uklad)); } catch { /* bez pamięci przeglądarki układ żyje do przeładowania */ }
    },
  };
}

// Prostokąt okna z jego zapisanym położeniem sprzed pełnego ekranu (pole `przed`): to samo wiersz pamięci i to samo
// w uklad() i ustawUklad(), żeby drugi dwuklik po przywróceniu układu wracał tam, gdzie okno było przed pełnym ekranem.
const zPrzed = (r, s) => ({ ...r, ...(s.dataset.przedPelnym ? { przed: JSON.parse(s.dataset.przedPelnym) } : {}) });

// --- warstwa w przeglądarce ------------------------------------------------------------------------------------------

// Montuje warstwę nad kontenerem. Opcje (wszystkie mają wartości strony gospodarza):
//   pamiec  - adapter { czytaj(klucz), zapisz(klucz, wpis) }; domyślnie pamięć tej przeglądarki;
//   obszar  - 'dokument' (okna leżą na całej szerokości okna przeglądarki, między paskiem .gora a dokiem #dok) albo
//             'kontener' (okna leżą w prostokącie kontenera: twarz, której obszar okien nie jest całą stroną);
//   gora    - funkcja: dolna krawędź paska u góry strony (tylko dla obszaru 'dokument');
//   dol     - funkcja: górna krawędź doku u dołu strony (tylko dla obszaru 'dokument');
//   szeroki - MediaQueryList, przy którym okna są swobodne (węższy ekran: okno na cały ekran);
//   granice - 'pasek' albo 'calosc' (wGranicach wyżej).
// Zwraca stół:
//   otworz({ klucz, tytul, adres, piaskownica, zezwol, schowane }) -> sekcja okna; zamknij, schowaj, pokaz(okno):
//     okna, które warstwa sama stworzyła (okna strony gospodarza zamyka i chowa strona);
//   uklad(), ustawUklad(lista), naWierzch(okno), pelny(okno), przyklej(okno, strona), naZmiane(fn), odmontuj().
// Okno to sekcja .okno albo jej klucz (kluczOkna).
export function zamontujOkna(kontener, opcje = {}) {
  const pamiec = opcje.pamiec || pamiecPrzegladarki();
  const SZEROKI = opcje.szeroki || matchMedia('(min-width: 40.01rem)');
  const granice = opcje.granice === 'calosc' ? 'calosc' : 'pasek';
  // wszystkie słuchacze warstwy idą przez jeden sygnał, żeby odmontowanie zdjęło je w całości (druga linia Fable na 100:
  // dotąd zostawały słuchacze paska i uchwytów, więc drugie zamontowanie nie przyjmowało istniejących okien)
  const ac = new AbortController();
  const zSygnalem = (extra = {}) => ({ ...extra, signal: ac.signal });
  kontener.classList.add('okna-warstwa');
  const zmienna = (nazwa, domyslna) => {
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(nazwa));
    return Number.isFinite(v) ? v : domyslna;
  };
  const okna = () => [...kontener.children].filter((x) => x.classList.contains('okno'));
  // sekcja okna tej warstwy, w której leży element (ramka, guzik); null dla wszystkiego poza warstwą
  const oknoZ = (el) => { const s = el && el.closest ? el.closest('.okno') : null; return s && s.parentElement === kontener ? s : null; };
  // szerokość bez paska przewijania strony: okno przyklejone do prawej nie chowa pod nim swojego „×” (widać to było na zrzucie)
  const szer = () => document.documentElement.clientWidth || window.innerWidth;
  // pasek u góry strony i dok u dołu zostają widoczne: okno nie wchodzi na nie
  const gora = opcje.gora || (() => { const g = document.querySelector('.gora'); return g ? Math.max(0, g.getBoundingClientRect().bottom) : 0; });
  const dol = opcje.dol || (() => { const d = document.getElementById('dok'); return d && d.offsetHeight ? d.getBoundingClientRect().top : innerHeight; });
  // obszar okien: cała strona albo prostokąt kontenera (druga linia Fable na 100: na Starcie obszarem jest kontener)
  const ekran = () => {
    if (opcje.obszar !== 'kontener') return { lewo: 0, szer: szer(), gora: gora(), dol: dol() };
    const r = kontener.getBoundingClientRect();
    return { lewo: Math.round(r.left), szer: Math.round(r.width), gora: Math.round(r.top), dol: Math.round(r.bottom) };
  };
  const prostokat = (s) => { const r = s.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
  // okno zawsze da się chwycić: pasek zostaje na ekranie, choćby częściowo
  const wGranicachEkranu = (g) => wGranicach(g, ekran(), granice);
  const ustaw = (s, g) => {
    Object.assign(s.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px', right: 'auto', bottom: 'auto' });
    s.classList.add('okno-swobodne');
  };
  // Miejsce, w którym okno położyła ręka albo pamięć, niesie samo okno (data-miejsce), a nie tylko pamięć pod kluczem.
  // Dwa okna z tym samym adresem dzielą jeden klucz pamięci, a dociskanie przy zmianie ekranu ma brać miejsce tego okna,
  // nie sąsiada (druga runda ataku pomocnika na 106: nieruszane okno wskakiwało na miejsce ruszanego bliźniaka).
  const mojeMiejsce = (s, wpis) => { s.dataset.miejsce = JSON.stringify(wpis); };
  const czytajMojeMiejsce = (s) => { try { return s.dataset.miejsce ? JSON.parse(s.dataset.miejsce) : null; } catch { return null; } };
  const zwolnij = (s) => {
    // kolejność okien (z-index) zostaje: na telefonie aktywne okno ma dalej być na wierzchu (atak Neona na 105, A6b)
    for (const p of ['left', 'top', 'width', 'height', 'right', 'bottom']) s.style.removeProperty(p);
    s.classList.remove('okno-swobodne');
  };
  // klucz okna: okno stworzone przez warstwę ma klucz nadany przy otwarciu; okno strony gospodarza ma za klucz swój adres
  // (i rolę w parze A/B), więc to samo okno otwarte jutro wraca w to samo miejsce
  const adresOkna = (s) => { const f = s.querySelector('iframe'); return f ? f.getAttribute('src') : s.getAttribute('aria-label') || 'okno'; };
  const kluczOkna = (s) => {
    if (s.dataset.klucz) return s.dataset.klucz;
    const rola = (s.querySelector('.pasek .rola') || {}).textContent || '';
    return (rola ? rola + ' ' : '') + adresOkna(s);
  };
  const okno = (x) => (typeof x === 'string' ? okna().find((s) => kluczOkna(s) === x) || null : x);
  const zWarstwy = (s) => !!s && s.classList.contains('okno-z-warstwy') && s.parentElement === kontener;

  // kto słucha zmian układu (po upuszczeniu, nie w trakcie ciągnięcia): strona, która zapisuje układ gdzie indziej
  const sluchacze = new Set();
  const powiedz = (s, co) => {
    if (!sluchacze.size) return;
    const zmiana = { okno: s, klucz: kluczOkna(s), co, prostokat: prostokat(s) };
    for (const fn of sluchacze) { try { fn(zmiana); } catch { /* słuchacz nie zatrzymuje warstwy */ } }
  };

  // para A/B: oba okna układa strona (obok siebie, pas porównania pod nimi), więc warstwa ich nie rusza i nie daje ich
  // przesuwać. Okno przesunięte ręką przed „A/B” wchodzi w parę bez swojego położenia, a po rozstaniu pary wraca tam,
  // gdzie je zostawiono (druga linia Opusa Code na 92, 25 XI: okno A przesunięte przed „A/B” nachodziło na B i na pas).
  const wParze = (s) => s.classList.contains('ab-a') || s.classList.contains('ab-b');
  const para = (s) => {
    if (wParze(s)) { s.dataset.wParze = '1'; if (s.classList.contains('okno-swobodne')) zwolnij(s); return; }
    if (!s.dataset.wParze) return;
    delete s.dataset.wParze;
    const zapamietane = pamiec.czytaj(kluczOkna(s)) || pamiec.czytaj(adresOkna(s));
    if (zapamietane && SZEROKI.matches) { ustaw(s, wGranicachEkranu(zapamietane)); mojeMiejsce(s, zapamietane); }
  };
  const zapamietaj = (s, co) => {
    const wpis = zPrzed(prostokat(s), s);
    pamiec.zapisz(kluczOkna(s), wpis);
    mojeMiejsce(s, wpis);
    powiedz(s, co);
  };

  // na wierzch: ostatnio ruszane ma najwyższe miejsce, ale wszystkie zostają pod dokiem (z-index 30)
  let kolejnosc = [];
  const naWierzch = (s) => {
    kolejnosc = kolejnosc.filter((x) => x !== s && x.isConnected);
    kolejnosc.push(s);
    kolejnosc.forEach((x, i) => { x.style.zIndex = String(Math.max(21, 29 - (kolejnosc.length - 1 - i))); });
  };

  // przyklejanie: wskaźnik przy lewej albo prawej krawędzi kładzie okno na połowę, przy górnej na cały obszar
  const strefa = (x, y) => strefaPrzyklejania(x, y, ekran(), zmienna('--okna-przyklejanie', 12));
  let zarys = null;
  const pokazZarys = (g) => {
    if (!g) { if (zarys) zarys.hidden = true; return; }
    if (!zarys) { zarys = document.createElement('div'); zarys.className = 'okna-zarys'; document.body.append(zarys); }
    Object.assign(zarys.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
    zarys.hidden = false;
  };

  // jeden gest: przesunięcie (tryb „ruch”) albo zmiana rozmiaru od krawędzi (e, s, w, se, sw)
  function gest(s, e, tryb) {
    if (!SZEROKI.matches || e.button !== 0 || wParze(s)) return;
    e.preventDefault();
    let start = prostokat(s);
    const x0 = e.clientX, y0 = e.clientY;
    // okno na całym obszarze chwycone za pasek: po pierwszym ruchu wraca do rozmiaru sprzed pełnego (startZPelnego)
    const zPelnego = tryb === 'ruch' && !!s.dataset.przedPelnym && jestCaly(start, ekran());
    let przyklej = null;
    let ruszyl = false; // zwykły klik i pierwszy klik dwukliku nie są gestem: nic nie zapisują i nie kasują „przed pełnym”
    naWierzch(s);
    document.body.classList.add('okna-ruch'); // ramki światów nie łapią wskaźnika w trakcie gestu
    const gestAc = new AbortController();
    ac.signal.addEventListener('abort', () => gestAc.abort(), { once: true });
    const ruch = (ev) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!ruszyl) {
        if (Math.hypot(dx, dy) < 3) return;
        ruszyl = true;
        if (zPelnego) { try { start = startZPelnego(start, JSON.parse(s.dataset.przedPelnym), x0); } catch { /* zostaje pełny rozmiar */ } }
        delete s.dataset.przedPelnym;
      }
      const g = tryb === 'ruch' ? { ...start, x: start.x + dx, y: start.y + dy } : rozmiarOdKrawedzi(start, tryb, dx, dy, ekran());
      ustaw(s, wGranicachEkranu(g));
      if (tryb === 'ruch') { przyklej = strefa(ev.clientX, ev.clientY); pokazZarys(przyklej); }
    };
    const koniec = () => {
      gestAc.abort();
      document.body.classList.remove('okna-ruch');
      pokazZarys(null);
      if (!ruszyl || !s.isConnected) return;
      // przyklejone do górnej krawędzi (cały obszar) pamięta, skąd przyszło: dwuklik, Esc albo chwyt za pasek oddają mu
      // dawny rozmiar, jak po dwukliku (8 XII 2026; dotąd dwuklik po takim przyklejeniu dwa razy nic nie zmieniał)
      if (przyklej) { if (tryb === 'ruch' && jestCaly(przyklej, ekran())) s.dataset.przedPelnym = JSON.stringify(start); ustaw(s, przyklej); }
      zapamietaj(s, tryb !== 'ruch' ? 'rozmiar' : przyklej ? 'przyklej' : 'przesun');
    };
    addEventListener('pointermove', ruch, { signal: gestAc.signal });
    addEventListener('pointerup', koniec, { signal: gestAc.signal });
    addEventListener('pointercancel', koniec, { signal: gestAc.signal });
  }

  // dwuklik na pasku: okno, które nie zajmuje całego obszaru, rozciąga się na cały; drugi dwuklik wraca dokładnie tam,
  // gdzie okno było tuż przed nim (także na przyklejoną połowę)
  function pelny(s) {
    if (!SZEROKI.matches || wParze(s)) return;
    const r = prostokat(s), e = ekran();
    if (jestCaly(r, e) && s.dataset.przedPelnym) { ustaw(s, wGranicachEkranu(JSON.parse(s.dataset.przedPelnym))); delete s.dataset.przedPelnym; }
    else { s.dataset.przedPelnym = JSON.stringify(r); ustaw(s, prostokatPrzyklejenia('calosc', e)); }
    naWierzch(s);
    zapamietaj(s, 'pelny');
  }

  // przyklejenie bez ciągnięcia (guzik, klawisz, przyrząd): to samo, co upuszczenie przy krawędzi obszaru
  function przyklej(s, strona) {
    const g = prostokatPrzyklejenia(strona, ekran());
    if (!g || !SZEROKI.matches || wParze(s)) return;
    delete s.dataset.przedPelnym;
    ustaw(s, g);
    naWierzch(s);
    zapamietaj(s, 'przyklej');
  }

  const naPasku = (e) => !e.target.closest('button, a, input, select, textarea, label');
  function przyjmij(s) {
    if (s.dataset.swobodne) return;
    s.dataset.swobodne = '1';
    const pasek = s.querySelector('.pasek');
    if (pasek) {
      pasek.addEventListener('pointerdown', (e) => { if (naPasku(e)) gest(s, e, 'ruch'); }, zSygnalem());
      pasek.addEventListener('dblclick', (e) => { if (naPasku(e)) pelny(s); }, zSygnalem());
    }
    // przyciski okna stworzonego przez warstwę: słuchacze przy każdym przyjęciu, więc po odmontowaniu i drugim
    // zamontowaniu nie zostają martwe (druga linia Fable na 103)
    if (s.classList.contains('okno-z-warstwy')) {
      for (const b of s.querySelectorAll('.pasek [data-akcja]')) {
        b.addEventListener('click', () => { if (b.dataset.akcja === 'zwin') schowaj(s); else if (b.dataset.akcja === 'zamknij') zamknij(s); }, zSygnalem());
      }
    }
    for (const k of ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']) { // każda krawędź i każdy róg (R4, 8 XII)
      const u = document.createElement('div');
      u.className = 'okno-uchwyt';
      u.dataset.k = k;
      u.setAttribute('aria-hidden', 'true');
      u.addEventListener('pointerdown', (e) => gest(s, e, k), zSygnalem());
      s.append(u);
    }
    // chwyt albo klik w okno zabiera fokus ramce INNEGO okna (inaczej co pół sekundy wracałoby ono na wierzch, bo to ono
    // ma fokus), a własna ramka fokus zachowuje, żeby gra nie traciła klawiatury przy przesuwaniu swojego okna
    // (druga linia Fable na 94, 25 XI; poprawka jego, sprawdzona przez niego na scaleniu z pniem)
    s.addEventListener('pointerdown', () => { const a = document.activeElement; if (a && a.tagName === 'IFRAME' && oknoZ(a) !== s) a.blur(); naWierzch(s); }, zSygnalem({ capture: true }));
    if (wParze(s)) para(s); else rozmiesc(s, ileOkienPrzedNim(okna(), s));
    naWierzch(s);
  }

  // Ułożenie okna, którego ręka jeszcze nie ułożyła w tym miejscu: z pamięci, a bez niej kaskadą o `krok` kroków od miejsca,
  // gdzie kładzie je arkusz stylów, żeby nie przykryło innych w całości; wysokość przycięta nad dokiem, inaczej róg do
  // zmiany rozmiaru chowa się pod nim. W obszarze kontenera okno wsuwa się w obszar w całości (atak Neona na 103, N2:
  // pierwsze okno wystawało w większości poza kontener); na stronie gospodarza pierwsze okno zostaje tam, gdzie kładzie je
  // arkusz. Okno schowane czeka z tym do pokazania, bo schowane nie ma wymiarów (N1: dostawało 280 na 160 przy x=0).
  // Parę A/B układa strona (pas porównania pod nią), więc jej nie ruszamy.
  function rozmiesc(s, krok) {
    if (!SZEROKI.matches) return;
    if (s.hidden) { s.dataset.czekaNaMiejsce = '1'; return; }
    delete s.dataset.czekaNaMiejsce;
    const zapamietane = pamiec.czytaj(kluczOkna(s));
    if (zapamietane) {
      ustaw(s, wGranicachEkranu(zapamietane));
      mojeMiejsce(s, zapamietane);
      if (zapamietane.przed) s.dataset.przedPelnym = JSON.stringify(zapamietane.przed);
      return;
    }
    if (s.querySelector('.pasek .rola')) return;
    const e = ekran(), r = prostokat(s);
    if (opcje.obszar === 'kontener') {
      const baza = wGranicach(r, e, 'calosc');
      if (!krok) { ustaw(s, baza); return; }
      // kaskada w lewo i w dół, a gdy lewa krawędź obszaru nie pozwala, w prawo; okno zwęża się, żeby przesunięte zostało
      // w obszarze (atak Neona na 103, N4: w kontenerze tak dużym jak okno każdy krok kaskady wracał w to samo miejsce)
      const d = 36 * krok;
      const x = baza.x - d >= e.lewo ? baza.x - d : Math.min(baza.x + d, e.lewo + e.szer - MIN_W);
      const y = Math.min(baza.y + d, e.dol - MIN_H);
      ustaw(s, wGranicach({ x, y, w: Math.min(baza.w, e.lewo + e.szer - x), h: Math.min(baza.h, e.dol - y) }, e, 'calosc'));
      return;
    }
    if (!krok) return;
    const y = r.y + 36 * krok;
    ustaw(s, wGranicachEkranu({ ...r, x: r.x - 36 * krok, y, h: Math.min(r.h, e.dol - y) }));
  }

  // Okno tworzone przez warstwę: sekcja .okno z paskiem (tytuł, zwiń, ×) i ramką świata. Dla twarzy, która własnych okien
  // nie ma (Start). Poziom zaufania ramki (piaskownica) wybiera wywołujący, bo tylko on wie, czyj jest adres; bez niego
  // ramka dostaje najwęższy: skrypty i blokada wskaźnika, bez własnej pamięci pod swoim adresem.
  // przycisk niesie tylko swoją akcję; słuchacza dostaje w przyjmij(), przy każdym zamontowaniu na bieżącym sygnale
  const przycisk = (tekst, tytul, akcja) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = tekst;
    b.title = tytul;
    b.dataset.akcja = akcja;
    return b;
  };
  function otworz({ klucz = null, tytul = 'okno', adres, piaskownica = 'allow-scripts allow-pointer-lock', zezwol = 'fullscreen; gamepad', schowane = false, nowaKarta = true, zwin = true } = {}) {
    if (typeof adres !== 'string' || !adres) return null;
    const k = typeof klucz === 'string' && klucz ? klucz : adres;
    const jest = okna().find((x) => zWarstwy(x) && x.dataset.klucz === k);
    if (jest) { if (!schowane) pokaz(jest); return jest; }
    const s = document.createElement('section');
    s.className = 'okno okno-z-warstwy';
    s.setAttribute('aria-label', tytul);
    s.dataset.klucz = k;
    const pasek = document.createElement('div');
    pasek.className = 'pasek';
    const t = document.createElement('span');
    t.className = 'tytul';
    t.textContent = tytul;
    pasek.append(t);
    if (nowaKarta) {
      const karta = document.createElement('a');
      karta.className = 'guzik nowa-karta';
      karta.textContent = 'nowa karta';
      karta.title = 'Otwórz ten świat w nowej karcie';
      karta.setAttribute('href', adres);
      karta.setAttribute('target', '_blank');
      karta.setAttribute('rel', 'noopener');
      pasek.append(karta);
    }
    // „zwiń” tylko tam, gdzie twarz ma dok, z którego okno wraca (Start go nie ma: atak Neona na 105, A4)
    if (zwin) pasek.append(przycisk('zwiń', 'Zwiń okno; świat zostaje załadowany', 'zwin'));
    pasek.append(przycisk('×', 'Zamknij okno', 'zamknij'));
    const tresc = document.createElement('div');
    tresc.className = 'tresc';
    const ramka = document.createElement('iframe');
    ramka.setAttribute('src', adres);
    ramka.setAttribute('title', tytul);
    ramka.setAttribute('referrerpolicy', 'no-referrer');
    ramka.setAttribute('allow', zezwol);
    ramka.setAttribute('sandbox', piaskownica);
    tresc.append(ramka);
    s.append(pasek, tresc);
    if (schowane) s.hidden = true;
    kontener.append(s);
    przyjmij(s); // od razu, nie czekając na obserwatora: wywołujący dostaje okno już na swoim miejscu
    if (!schowane) powiedz(s, 'otworz');
    return s;
  }
  function schowaj(s) {
    if (!zWarstwy(s) || s.hidden) return;
    s.hidden = true;
    powiedz(s, 'schowaj');
  }
  function pokaz(s) {
    if (!zWarstwy(s)) return;
    const bylo = s.hidden;
    s.hidden = false;
    if (s.dataset.czekaNaMiejsce) rozmiesc(s, ileOkienPrzedNim(okna(), s));
    naWierzch(s);
    if (bylo) powiedz(s, 'pokaz');
  }
  function zamknij(s) {
    if (!zWarstwy(s)) return;
    powiedz(s, 'zamknij');
    s.remove();
    kolejnosc = kolejnosc.filter((x) => x !== s);
  }

  // klik w świecie nie dochodzi do strony (ramka zabiera zdarzenie): okno z fokusem idzie na wierzch
  const ramkaNaWierzch = () => {
    const a = document.activeElement;
    const s = a && a.tagName === 'IFRAME' ? oknoZ(a) : null;
    if (s && kolejnosc[kolejnosc.length - 1] !== s) naWierzch(s);
  };
  addEventListener('blur', () => setTimeout(ramkaNaWierzch, 0), zSygnalem());
  const zegar = setInterval(() => { if (okna().length > 1) ramkaNaWierzch(); }, 500);

  okna().forEach(przyjmij);
  const noweOkna = new MutationObserver(() => okna().forEach(przyjmij));
  noweOkna.observe(kontener, { childList: true });
  // wejście w parę i wyjście z niej strona zaznacza klasą okna (ab-a, ab-b)
  // okno, które strona pokazuje po przyjęciu go schowanego (zdejmuje hidden), dostaje wtedy swoje pierwsze ułożenie
  const pary = new MutationObserver((zmiany) => {
    for (const z of zmiany) {
      if (z.target.parentElement !== kontener || !z.target.classList.contains('okno')) continue;
      if (z.attributeName === 'hidden') { if (!z.target.hidden && z.target.dataset.czekaNaMiejsce) rozmiesc(z.target, ileOkienPrzedNim(okna(), z.target)); }
      else para(z.target);
    }
  });
  pary.observe(kontener, { attributes: true, attributeFilter: ['class', 'hidden'], subtree: true });
  // telefon: bez położeń (okno na cały ekran, jak dotąd); powrót do szerokiego ekranu oddaje zapamiętany układ.
  // Przejście liczy jedna funkcja z obu zdarzeń (change zapytania o ekran i resize), porównując stan z poprzednim:
  // Chromium potrafi nie wysłać change, gdy ktoś przeczytał matches w obsłudze resize, zanim przeliczył zapytania
  // (przyrząd okna-swobodne-proba.mjs, próba O7: na pniu z okna-swobodne.js padała raz na trzy przebiegi, po wydzieleniu
  // modułu za każdym razem; 27 XI 2026).
  let byloSzeroko = SZEROKI.matches;
  const sprawdzEkran = () => {
    const szeroko = SZEROKI.matches;
    if (szeroko !== byloSzeroko) {
      byloSzeroko = szeroko;
      if (!szeroko) { for (const s of okna()) zwolnij(s); return; }
      // powrót na szeroki ekran: okna z pamięcią wracają na swoje miejsca, a nieruszane układają się kaskadą po kolei
      // (atak Neona na 103, N4: dwa nieruszane okna wracały jedno na drugim i poza kontenerem)
      let krok = 0;
      for (const s of okna()) {
        if (wParze(s)) continue;
        if (pamiec.czytaj(kluczOkna(s))) rozmiesc(s, 0);
        else if (!s.hidden) rozmiesc(s, krok++);
        else s.dataset.czekaNaMiejsce = '1';
      }
      return;
    }
    // Dociskanie do obszaru nie niszczy miejsca, w którym okno położyła ręka: okno, które ma swoje miejsce (z ręki albo
    // z pamięci, data-miejsce), układa się za każdym razem z niego, więc gdy obszar znów jest większy (pasek wraca do
    // jednego rzędu, okno przeglądarki znów jest szerokie), okno wraca tam, gdzie leżało, i do swojego rozmiaru. Atak
    // pomocnika na 106: po 1440 → 1024 → 1440 okno zostawało zepchnięte o wysokość paska, a po 700 px także zwężone,
    // choć pamięć miała stare położenie. Okno bez swojego miejsca (ułożone kaskadą) dociskamy jak dotąd z bieżącego
    // prostokąta, tak samo każde okno w trakcie gestu ręki, bo wtedy liczy się to, co ręka właśnie robi.
    if (szeroko) {
      const wGescie = document.body.classList.contains('okna-ruch');
      for (const s of okna()) {
        if (!s.classList.contains('okno-swobodne')) continue;
        const zapamietane = wGescie ? null : czytajMojeMiejsce(s);
        ustaw(s, wGranicachEkranu(zapamietane || prostokat(s)));
      }
    }
  };
  SZEROKI.addEventListener('change', sprawdzEkran, zSygnalem());
  addEventListener('resize', sprawdzEkran, zSygnalem());
  // obszar w kontenerze zmienia się także bez zmiany okna przeglądarki (twarz przesuwa kontener pod zawinięty pasek):
  // wtedy okna wsuwają się z powrotem w obszar (atak Neona na 105, A3: okno zostawało na pasku po jego zawinięciu)
  const obszarSieZmienil = opcje.obszar === 'kontener' && typeof ResizeObserver === 'function' ? new ResizeObserver(() => sprawdzEkran()) : null;
  if (obszarSieZmienil) obszarSieZmienil.observe(kontener);

  return {
    otworz,
    zamknij: (x) => zamknij(okno(x)),
    schowaj: (x) => schowaj(okno(x)),
    pokaz: (x) => pokaz(okno(x)),
    // układ widocznych okien tej warstwy: klucz, prostokąt (z polem przed, gdy okno jest na pełnym ekranie) i to, czy
    // okno jest swobodne (na telefonie nie jest)
    uklad: () => okna().filter((s) => !s.hidden).map((s) => ({ klucz: kluczOkna(s), ...zPrzed(prostokat(s), s), swobodne: s.classList.contains('okno-swobodne') })),
    // położenia z innego źródła (zapisany układ, drugie urządzenie): okna, których klucz zna lista, stają tam razem
    // z położeniem sprzed pełnego ekranu (przed) i to się zapamiętuje; reszta zostaje, gdzie była
    ustawUklad: (lista) => {
      if (!SZEROKI.matches || !Array.isArray(lista)) return;
      for (const g of lista) {
        const s = g && okno(g.klucz);
        if (!s || wParze(s) || ![g.x, g.y, g.w, g.h].every(Number.isFinite)) continue;
        ustaw(s, wGranicachEkranu(g));
        const p = g.przed;
        if (p && [p.x, p.y, p.w, p.h].every(Number.isFinite)) s.dataset.przedPelnym = JSON.stringify({ x: p.x, y: p.y, w: p.w, h: p.h });
        else delete s.dataset.przedPelnym;
        const wpis = zPrzed(prostokat(s), s);
        pamiec.zapisz(kluczOkna(s), wpis);
        mojeMiejsce(s, wpis);
      }
    },
    naWierzch: (x) => { const s = okno(x); if (s) naWierzch(s); },
    // klucz widocznego okna na wierzchu (ostatnio ruszanego): dla klawisza Esc twarzy; null, gdy żadne nie leży
    naWierzchu: () => { const s = [...kolejnosc].reverse().find((x) => x.isConnected && !x.hidden && x.parentElement === kontener); return s ? kluczOkna(s) : null; },
    pelny: (x) => { const s = okno(x); if (s) pelny(s); },
    przyklej: (x, strona) => { const s = okno(x); if (s) przyklej(s, strona); },
    naZmiane: (fn) => { sluchacze.add(fn); return () => sluchacze.delete(fn); },
    // odmontowanie zdejmuje wszystko, co warstwa dołożyła (słuchacze, uchwyty, znacznik przyjęcia, klasę kontenera,
    // zarys), więc drugie zamontowanie przyjmuje istniejące okna od nowa. Położenia okien zostają, żeby nic nie skoczyło.
    odmontuj: () => {
      ac.abort();
      if (obszarSieZmienil) obszarSieZmienil.disconnect();
      noweOkna.disconnect();
      pary.disconnect();
      clearInterval(zegar);
      for (const s of okna()) {
        for (const u of [...s.children]) if (u.classList.contains('okno-uchwyt')) u.remove();
        delete s.dataset.swobodne;
        delete s.dataset.wParze;
        delete s.dataset.czekaNaMiejsce;
      }
      if (zarys) { zarys.remove(); zarys = null; }
      document.body.classList.remove('okna-ruch');
      kontener.classList.remove('okna-warstwa');
      sluchacze.clear();
      kolejnosc = [];
    },
  };
}
