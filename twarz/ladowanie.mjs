// Wejście twarzy (Opus czatu, 8 XII 2026). Stara Jaskinia miała dane wklejone w stronę (zrzut); tu strona najpierw
// pobiera je żywe, składa w kształt starej (dane-starej.mjs), wkłada do #lib-data i dopiero wtedy uruchamia kod okien
// starej (jaskinia.js), który czyta je dokładnie tak jak dawniej. Kosztuje to Miejsce ok. 60 wierszy bazy na wejście
// (spis samych repo/1, `x-koszt` sprawdzony 8 XII), a nie 2,3 tys. jak cały spis.
import { ADRES_PLIKU, SPIS_REPO, ADRES_DOMU, zlozDane, idyRepo } from './dane-starej.mjs';

// Dokument z domu i kod okien zaczynają się ściągać już z <head> (preload, tools/twarz-zbuduj.mjs), równolegle, zamiast
// jeden po drugim; ten moduł bierze je stąd pod tymi samymi adresami. Plik starej i spis nie mają preloadu: są zapasem,
// po który strona sięga tylko wtedy, gdy dom nie odpowiedział (inaczej każde wejście ściągałoby 428 KB na darmo).
// Ostatnie dobre dane zostają w pamięci podręcznej tej przeglądarki (Cache API), żeby bez sieci albo przy awarii strony z
// plikiem Jaskinia dalej się otwierała, jak stara z danymi w stronie; wiek takich danych pokazuje pasek i „O danych”.
const SKRYTKA = 'jaskinia-dane-1';
const KLUCZ_PLIKU = './_pamiec/plik-faktow.json';
const KLUCZ_REPO = './_pamiec/repo.json';

async function zapamietaj(klucz, wartosc) {
  try {
    const c = await caches.open(SKRYTKA);
    await c.put(klucz, new Response(JSON.stringify(wartosc), { headers: { 'content-type': 'application/json' } }));
  } catch { /* bez pamięci podręcznej: następnym razem znów tylko sieć */ }
}
async function przypomnij(klucz) {
  try {
    const c = await caches.open(SKRYTKA);
    const o = await c.match(klucz);
    return o ? await o.json() : null;
  } catch { return null; }
}

async function pobierz(adres, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const odp = await fetch(adres, { signal: c.signal });
    if (!odp.ok) throw new Error(`${adres}: ${odp.status}`);
    // które wydanie Jaskini oddał dom: strona i dom wchodzą razem, więc to także wydanie tego kodu (twarz/jaskinia/00-base.js)
    window.__JASK_WDROZENIE ??= odp.headers.get('x-wdrozenie') || undefined;
    return await odp.json();
  } finally {
    clearTimeout(t);
  }
}

// To samo bez pamięci przeglądarki: po dzwonku domu chcemy dokument, który dom ma teraz, a nie ten sprzed chwili.
async function pobierzSwiezy(adres, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    const odp = await fetch(adres, { signal: c.signal, cache: 'no-store' });
    if (!odp.ok) throw new Error(`${adres}: ${odp.status}`);
    return await odp.json();
  } finally {
    clearTimeout(t);
  }
}

// --- Na żywo (A1, 10 XII 2026, Opus Code). Strona słucha domu kanałem /api/srodowisko/zywe. Dom dzwoni, gdy zmieni się treść
// dokumentu Jaskini (odcisk) albo gdy potwierdził stan z GitHuba (co kilka minut, także gdy nikt nie patrzy). Inny odcisk niż
// ten, który strona ma: jedno pobranie dokumentu i okna przerysowują się same (twarz/jaskinia/53-dane-zywe.js). Sama chwila
// potwierdzenia: tylko pasek. Kanał nie czyta niczego w pętli: jedno pobranie na zmianę, a „ping” co 45 s odbiera Cloudflare
// za dom (setWebSocketAutoResponse), więc nie budzi Miejsca i nie kosztuje wierszy bazy.
const ADRES_KANALU = '/api/srodowisko/zywe';
const PING_MS = 45000;
const PRZERWY_MS = [2000, 5000, 15000, 30000, 60000];
let odcisk = null, kanal = null, proba = 0, czekaNaPolaczenie = null, czyta = null, chceOdcisk = null;

function powiedzTwarzy(co, x) {
  const J = window.__JASK_DANE;
  if (J && typeof J[co] === 'function') { try { J[co](x); } catch (e) { console.error(e); } return; }
  // kod okien jeszcze się ładuje: zostawiamy w kolejce, twarz weźmie ją po starcie (53-dane-zywe.js)
  (window.__JASK_DANE_KOLEJKA = window.__JASK_DANE_KOLEJKA || []).push([co, x]);
}

async function doczytaj(nowy) {
  chceOdcisk = nowy;
  if (czyta) return czyta;
  czyta = (async () => {
    try {
      while (chceOdcisk && chceOdcisk !== odcisk) {
        const cel = chceOdcisk;
        const d = await pobierzSwiezy(ADRES_DOMU, 15000);
        if (!zDomu(d)) return;
        odcisk = d.estate.zrodla.odcisk || cel;
        const el = document.getElementById('lib-data');
        if (el) el.textContent = JSON.stringify(d);
        powiedzTwarzy('przyjmij', d);
        if (chceOdcisk === cel) break;
      }
    } catch (e) {
      console.warn('Jaskinia: nowych danych z domu nie udało się pobrać: ' + ((e && e.message) || e));
    } finally { czyta = null; }
  })();
  return czyta;
}

function polacz() {
  clearTimeout(czekaNaPolaczenie);
  if (kanal && kanal.readyState <= 1) return;
  let ws;
  try { ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + ADRES_KANALU); }
  catch { ponow(); return; }
  kanal = ws;
  powiedzTwarzy('kanal', 'laczy');
  let ping = null;
  ws.onopen = () => { proba = 0; powiedzTwarzy('kanal', 'na-zywo'); ping = setInterval(() => { try { if (ws.readyState === 1) ws.send('ping'); } catch { /* następny ping albo nowe połączenie */ } }, PING_MS); };
  ws.onmessage = (e) => {
    let w = null;
    try { w = JSON.parse(e.data); } catch { return; } // „pong” i inne nie-JSON-y
    // numer aktu dostają tylko gniazda z imieniem (właściciel drzwiami, agent kluczem); twarz mówi wtedy narzędziom w oknach changed
    if (w && w.t === 'akt' && Number.isInteger(w.akt)) { powiedzTwarzy('akt', w.akt); return; }
    // kto jest w domu i kto słucha dzwonka (imiona dostaje tylko właściciel); podpowiedzi „@wake” pokazują to przy pisaniu
    if (w && w.t === 'obecni' && Array.isArray(w.lista)) { powiedzTwarzy('obecni', w.lista); return; }
    if (!w || w.t !== 'jaskinia') return;
    if (typeof w.odcisk === 'string' && w.odcisk && w.odcisk !== odcisk) doczytaj(w.odcisk);
    else if (typeof w.sprawdzone === 'string') powiedzTwarzy('sprawdzone', w.sprawdzone);
  };
  ws.onclose = () => { clearInterval(ping); if (kanal === ws) { kanal = null; powiedzTwarzy('kanal', 'zerwany'); ponow(); } };
  ws.onerror = () => { /* onclose przyjdzie zaraz po nim */ };
}

function ponow() {
  clearTimeout(czekaNaPolaczenie);
  // karta w tle nie dobija się do domu: wróci do tego, gdy Jozz na nią spojrzy (visibilitychange niżej)
  if (document.visibilityState === 'hidden') return;
  czekaNaPolaczenie = setTimeout(polacz, PRZERWY_MS[Math.min(proba++, PRZERWY_MS.length - 1)]);
}

function sluchaj(d) {
  odcisk = (d.estate.zrodla && d.estate.zrodla.odcisk) || null;
  if (typeof WebSocket !== 'function' || !/^https?:$/.test(location.protocol)) return;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !(kanal && kanal.readyState <= 1)) { proba = 0; polacz(); } });
  // wejście drzwiami właściciela w otwartej karcie: odnów WebSocket, żeby od razu przyszła sesja i lista obecnych (dzwonki)
  document.addEventListener('jk:wlasciciel', () => { proba = 0; if (kanal) { try { kanal.close(); } catch {} } else polacz(); });
  polacz();
}

function powiedz(tekst) {
  const el = document.getElementById('layer');
  if (!el) return;
  const p = document.createElement('p');
  p.className = 'ladowanie';
  p.textContent = tekst;
  el.replaceChildren(p);
}

// Link do rzeczy (23 XII 2026, Opus Code): zanim wstaną okna, na ekranie stoi już ona sama, a nie pusta strona ani cudzy pulpit. Jozz, 23 XII:
// „po wejsciu w ten link ty londujesz na głuwną strone allegro i sam musisz szukać”. Kartkę zdejmuje kod okien, gdy okno rzeczy stoi
// (twarz/jaskinia/59a-linki.js, zdejmijKartke); gdyby nie wstał, sama znika po dwunastu sekundach.
const RODZAJE = { slowo: 'słowo', siedlisko: 'praca', gosc: 'narzędzie', repo: 'projekt', projekt: 'projekt', wersja: 'wersja gry', plik: 'plik' };
async function kartkaRzeczy() {
  if (!/^#rzecz~/i.test(location.hash)) return;
  const el = (znak, klasa, tekst) => { const e = document.createElement(znak); if (klasa) e.className = klasa; if (tekst) e.textContent = tekst; return e; };
  const { czytajOgon } = await import('../adres-rzeczy.mjs'), a = czytajOgon(location.hash.slice(7));
  if (!a) return;
  const kartka = el('div'), srodek = el('div', 'kr-s'), stan = el('p', 'kr-c', 'Otwieram w Jaskini…');
  kartka.id = 'kartka-rzeczy'; srodek.append(stan); kartka.append(srodek); document.body.append(kartka);
  setTimeout(() => kartka.remove(), 12000);
  // tę samą odpowiedź bierze potem kod okien, więc rzecz czyta się raz
  const pytanie = fetch('/api/srodowisko/rzecz?historia=1&id=' + a.id, { headers: { accept: 'application/json' }, cache: 'no-store' }).then(async (o) => ({ status: o.status, d: await o.json().catch(() => null) }));
  window.__JASK_RZECZ = { id: a.id, pytanie };
  const { d } = await pytanie.catch(() => ({})), r = d && d.rzecz;
  if (!r || !kartka.isConnected) return;
  const c = r.cechy || {}, rodzaj = String(r.rodzaj).split('/')[0], tekst = String(c.tresc || c.opis || '').slice(0, 900);
  const tytul = rodzaj === 'slowo' ? '' : String(c.nazwa || r.tytul || '').slice(0, 160);
  document.title = (tytul || tekst.replace(/\s+/g, ' ').slice(0, 60)) + ' · Jaskinia';
  srodek.replaceChildren(el('p', 'kr-r', RODZAJE[rodzaj] || rodzaj.replace(/_/g, ' ')), ...(tytul ? [el('h1', '', tytul)] : []),
    ...(typeof c.obraz === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,/.test(c.obraz) ? [Object.assign(el('img'), { src: c.obraz, alt: '' })] : []), ...(tekst ? [el('p', 'kr-t', tekst)] : []), stan);
}

// Dokument z domu ma kształt pliku starej i niesie swoje pochodzenie (estate.zrodla.zlozone === 'dom', repo_id, akt).
const zDomu = (d) => !!(d && typeof d === 'object' && d.estate && d.estate.zrodla && d.estate.zrodla.zlozone === 'dom' && Array.isArray(d.repos));

function uruchom(dane) {
  document.getElementById('lib-data').textContent = JSON.stringify(dane);
  const warstwa = document.getElementById('layer');
  if (warstwa) warstwa.replaceChildren(); // „Wczytuję dane…” znika, zanim kod okien starej weźmie warstwę
  const s = document.createElement('script');
  s.src = new URL('./jaskinia.js', location.href).href; // cały adres: pasek zmienia się na /rzecz/…, a stąd biorą swoje adresy moduły
  document.body.appendChild(s);
}

async function start() {
  powiedz('Wczytuję dane…');
  kartkaRzeczy().catch((e) => console.error(e));
  // Najpierw dom (8 XII wieczorem): jedno żądanie i gotowy dokument. Gdy dom nie ma jeszcze danych (503) albo nie odpowiada,
  // strona bierze dawną drogę (plik starej i spis repo/1), żeby nigdy nie była pusta; pasek mówi wtedy „dane ze starej”.
  let bladDomu = null;
  try {
    const d = await pobierz(ADRES_DOMU, 15000);
    if (zDomu(d)) { uruchom(d); sluchaj(d); return; }
    bladDomu = 'dom oddał dokument bez znaku pochodzenia';
  } catch (e) { bladDomu = String((e && e.message) || e); }
  const [plik, spis] = await Promise.allSettled([pobierz(ADRES_PLIKU, 20000), pobierz(SPIS_REPO, 20000)]);
  let repo = spis.status === 'fulfilled' && Array.isArray(spis.value && spis.value.rzeczy)
    ? spis.value.rzeczy.filter((r) => r && r.rodzaj === 'repo/1' && r.cechy).map((r) => r.cechy)
    : null;
  if (repo) zapamietaj(KLUCZ_REPO, repo); else repo = (await przypomnij(KLUCZ_REPO)) || [];
  let faktow = plik.status === 'fulfilled' ? plik.value : null, zPamieci = false;
  if (faktow) zapamietaj(KLUCZ_PLIKU, faktow);
  else { faktow = await przypomnij(KLUCZ_PLIKU); zPamieci = !!faktow; }
  if (!faktow) {
    powiedz('Nie udało się wczytać pliku faktów (' + (plik.reason && plik.reason.message || 'brak odpowiedzi') +
      ') i ta przeglądarka nie ma jeszcze zapamiętanych danych. Odśwież stronę za chwilę.');
    return;
  }
  const dane = zlozDane(faktow, repo);
  if (zPamieci) dane.estate.zrodla.plik_z_pamieci = String(plik.reason && plik.reason.message || 'brak odpowiedzi');
  if (spis.status !== 'fulfilled') dane.estate.zrodla.blad_miejsca = String(spis.reason && spis.reason.message || spis.reason);
  // słowa właściciela przypina się do rzeczy repo/1 w Miejscu; identyfikatory tylko z odpowiedzi, nie z pamięci przeglądarki
  else {
    dane.estate.zrodla.repo_id = idyRepo(spis.value && spis.value.rzeczy);
    // numer aktu, który twarz zna: słowo właściciela niesie go w stanie oka (worker/oko.mjs)
    if (Number.isInteger(spis.value && spis.value.akt)) dane.estate.zrodla.akt = spis.value.akt;
  }
  dane.estate.zrodla.blad_domu = bladDomu;
  uruchom(dane);
  if (spis.status === 'fulfilled') sluchaj(dane);
}

start();
