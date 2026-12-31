// Punkt wejścia Workera Jaskini. Status: tymczasowe (TYMCZASOWE.md).
// Nazwane eksporty modułu głównego workerd bierze za punkty wejścia (stała typu string zatrzymała start, 10 XI 2026),
// więc stąd wychodzi tylko obiekt domyślny i klasa Durable Object Miejsca; trasy i stałe są w osobnych plikach.
import { json, zdrowie, dom } from './trasy.mjs';
import { odpowiedz, wCronie } from './fakty.mjs';
import { ktoTo, wczytajKlucze, maTozsamosc } from './klucze.mjs';
import { skrot } from './miejsce.mjs';
import { cialoTekstem, ZLE_KODOWANIE } from './srodowisko-http.mjs';
import { NAJWIEKSZY_PLIK } from './pliki.mjs';
import { ADRES_ZYWEGO } from './zywe.mjs';
import { chceStrony } from './strona-rzeczy.mjs';
import { ADRES_PRACY, ADRES_PRACY_WEWN, PRZEDROSTEK as POKOJ } from './pokoj.mjs';
import { CIALO_DRZWI_NAJWYZEJ, ADRES_SESJI_WEWN } from './drzwi-http.mjs';
import { ADRES_CZASU, dopiszOdtworzenie } from './czas.mjs';
import { ADRES_AGENTOW, ADRES_AGENTA_WEWN, ADRES_MCP, CIALO_AGENTOW_NAJWYZEJ, KLUCZ_DOSTEPU, metadaneZasobu, metadaneSerwera } from './agenci.mjs';
import { obsluzMcp, PREFLIGHT, CORS_MCP } from './mcp.mjs';
export { Miejsce } from './miejsce-do.mjs';

// Ciało żądania do drzwi czytamy z granicą, zanim cokolwiek trafi do obiektu Miejsca: do 19 XI 16 MB bez klucza było
// czytane, parsowane i przyjmowane (niezależny atak, uwaga U3). Oddaje tekst, null (za duże) albo undefined (zły zapis znaków).
async function cialoZGranica(request, granica) {
  const dl = Number(request.headers.get('content-length'));
  if (Number.isFinite(dl) && dl > granica) return null;
  if (!request.body) return '';
  const r = request.body.getReader();
  const kawalki = [];
  let ile = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    ile += value.byteLength;
    if (ile > granica) { try { await r.cancel(); } catch { /* strumień już zamknięty */ } return null; }
    kawalki.push(value);
  }
  const u = new Uint8Array(ile);
  let o = 0;
  for (const k of kawalki) { u.set(k, o); o += k.byteLength; }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { return undefined; }
}

// /api/miejsce/…: wspólny stan po stronie serwera, tylko z kluczem (krok 1 rdzenia, 15 XI 2026; wzięte z dawcy
// `claude/miejsce-wspolne-2026-11-11`). Worker ustala wykonawcę z klucza i nadpisuje x-kto: nagłówki do Miejsca
// buduje od zera, więc nic, co przysłał klient, nie przejdzie jako tożsamość.
async function miejsce(request, env, ctx) {
  if (!env.MIEJSCE) return json({ blad: 'Miejsce nie jest podłączone (brak wiązania MIEJSCE)' }, 503);
  const k = await ktoTo(request, env, opcjeKto(env));
  if (!k.ok) return json({ blad: k.blad }, k.status);
  const naglowki = new Headers({ 'x-kto': k.kto });
  // Jeśli tożsamość przyszła z ciastka drzwi, Miejsce dostaje też poświadczenie, którym ją otwarto, i samo
  // sprawdza, czy ono jeszcze żyje: odłożone urządzenie ma zamykać wejście, a nie tylko znikać z listy.
  if (k.poswiadczenie) naglowki.set('x-sesja-pos', String(k.poswiadczenie).slice(0, 256));
  const ct = request.headers.get('content-type');
  if (ct) naglowki.set('content-type', ct);
  const doMiejsca = new Request(request.url, { method: request.method, headers: naglowki, body: request.method === 'GET' ? undefined : await request.text() });
  const odp = await obiektMiejsca(env).fetch(doMiejsca);
  // Maszyna czasu (czas.mjs): ślad odtworzenia trafia do już odtworzonej bazy, czyli po restarcie obiektu. Dlatego dopisuje
  // go Worker po odpowiedzi, a nie obiekt w trakcie: wszystko, co stary obiekt zapisze, odtworzenie i tak cofnie.
  if (request.method === 'POST' && new URL(request.url).pathname === ADRES_CZASU + '/cofnij' && odp.status === 200 && ctx && typeof ctx.waitUntil === 'function') {
    const o = await odp.clone().json().catch(() => null);
    if (o && typeof o.zakladka_cofniecia === 'string') {
      const slad = { kiedy: o.kiedy, do: o.do, zakladka: o.zakladka, zakladka_cofniecia: o.zakladka_cofniecia, akt_przed: o.akt_przed, budzet: o.budzet };
      const wyslij = (s) => obiektMiejsca(env).fetch(new Request(new URL(ADRES_CZASU + '/zapisz-odtworzenie', request.url), {
        method: 'POST', headers: new Headers({ 'x-kto': k.kto, 'x-wewnetrzne': 'tak', 'content-type': 'application/json' }), body: JSON.stringify(s),
      }));
      ctx.waitUntil(dopiszOdtworzenie(wyslij, slad).then((w) => { if (!w.ok) console.error('maszyna czasu: ślad odtworzenia się nie zapisał: ' + JSON.stringify(w)); }));
    }
  }
  return odp;
}

// Które Miejsce: nazwa obiektu przychodzi z ustawienia MIEJSCE_NAZWA (domyślnie `dom`). Inna nazwa to inne, puste
// Miejsce pod tym samym adresem; poprzednie zostaje nietknięte pod swoją nazwą.
const obiektMiejsca = (env) => env.MIEJSCE.get(env.MIEJSCE.idFromName(typeof env.MIEJSCE_NAZWA === 'string' && /^[a-z0-9-]{1,40}$/.test(env.MIEJSCE_NAZWA) ? env.MIEJSCE_NAZWA : 'dom'));

// Gdy sekret sesji leży w samym Miejscu (nie ma ustawienia SEKRET_SESJI), ciastko drzwi sprawdza Miejsce. Worker podaje
// mu same żetony z ciastka i dostaje { imie, poswiadczenie } albo null; sekret nie wychodzi z obiektu (drzwi-http.mjs).
// Nagłówek x-wewnetrzne ustawia tylko Worker: do Miejsca idą nagłówki budowane od zera, nigdy te od przeglądarki.
const sesjaZMiejsca = (env) => (env && env.MIEJSCE ? async (zetony) => {
  const odp = await obiektMiejsca(env).fetch(new Request('https://miejsce' + ADRES_SESJI_WEWN, {
    method: 'POST', headers: new Headers({ 'x-wewnetrzne': 'tak', 'content-type': 'application/json' }), body: JSON.stringify({ zetony }),
  }));
  if (odp.status >= 500) throw new Error('Miejsce nie sprawdziło sesji: ' + odp.status);
  if (!odp.ok) return null;
  const o = await odp.json().catch(() => null);
  return o && o.ok === true && typeof o.imie === 'string' ? { imie: o.imie, poswiadczenie: typeof o.poswiadczenie === 'string' ? o.poswiadczenie : '' } : null;
} : null);

// Klucz agenta wpuszczonego przez właściciela dotknięciem (9 XII 2026, agenci.mjs): Worker podaje Miejscu rodzinę klucza
// (jawną część) i jego skrót, a dostaje imię albo null. Tą samą wewnętrzną drogą co sesja, z nagłówkiem, którego Worker
// nie przepuszcza od nikogo. Klucz w innym kształcie nie dochodzi do Miejsca wcale.
const agentZMiejsca = (env) => (env && env.MIEJSCE ? async (skrotKlucza, klucz) => {
  const r = KLUCZ_DOSTEPU.exec(String(klucz || ''));
  if (!r) return null;
  const odp = await obiektMiejsca(env).fetch(new Request('https://miejsce' + ADRES_AGENTA_WEWN, {
    method: 'POST', headers: new Headers({ 'x-wewnetrzne': 'tak', 'content-type': 'application/json' }), body: JSON.stringify({ rodzina: r[1], skrot: skrotKlucza }),
  }));
  if (!odp.ok) return null;
  const o = await odp.json().catch(() => null);
  return o && o.ok === true && typeof o.imie === 'string' ? { imie: o.imie } : null;
} : null);
const opcjeKto = (env) => ({ sesjaZMiejsca: sesjaZMiejsca(env), agentZMiejsca: agentZMiejsca(env) });

// Środowisko (17 XI 2026): rzeczy tekstem pod adresem, jako dane i jedne drzwi do ruchu. Czytać wolno bez klucza
// (6 XII 2026, słowa właściciela: dom jest dla gości i zwiedzających): kto przychodzi bez klucza, jest zwiedzającym
// i widzi to, co ustawienie `widzi` obszaru zostawia otwarte dla wszystkich (worker/srodowisko.mjs). Do 6 XII ten front
// odmawiał każdemu bez klucza poza podglądem, więc jawność z danych nigdy nie zadziałała pod adresem właściciela.
// Ruch zawsze wymaga klucza. Kod gościa (/gosc/…) jest jawny z natury: wykonuje go przeglądarka tego, kto otworzył okno.
const SRODOWISKO_TEKSTEM = ['/co-tu-jest', '/umowa-okna', '/rodzaje', '/rzeczy', '/ustawienia'];
const doSrodowiska = (p) => p.startsWith('/api/srodowisko/') || SRODOWISKO_TEKSTEM.includes(p) || p.startsWith('/rzecz/') || p.startsWith('/rodzaj/') || p.startsWith('/gosc/') || p.startsWith('/gosc-okno/') || p.startsWith('/api/drzwi/') || p.startsWith(ADRES_AGENTOW);

// `tozsamosc` podaje tylko kod tego Workera (wtyczka /mcp, która już ustaliła klucz): wtedy nie pytamy Miejsca drugi raz
// (po ataku z 9 XII, Z9: jedno narzędzie to były trzy żądania do obiektu). Z zewnątrz tego parametru nie ma.
async function srodowisko(request, env, url, tozsamosc = null) {
  if (!env.MIEJSCE) return json({ blad: 'Miejsce nie jest podłączone (brak wiązania MIEJSCE)' }, 503);
  const zywe = url.pathname === ADRES_ZYWEGO && request.method === 'GET';
  // Drzwi właściciela same wpuszczają: do nich wolno przyjść bez niczego, bo to one dają tożsamość.
  // Który ich krok wymaga właściciela, rozstrzyga samo Miejsce (drzwi-http.mjs), nie ten front.
  const drzwi = url.pathname.startsWith('/api/drzwi/');
  // Wejście agentów (agenci.mjs) też samo wpuszcza: rejestracja i token przychodzą od programów bez tożsamości, a który
  // krok wymaga właściciela, rozstrzyga Miejsce. Nieudana tożsamość nic tu nie zamyka: idzie się dalej bez niej.
  const agenci = url.pathname.startsWith(ADRES_AGENTOW);
  let kto = '', poswiadczenieSesji = '';
  if (tozsamosc && typeof tozsamosc.kto === 'string') kto = tozsamosc.kto;
  else if (maTozsamosc(request)) {
    const k = await ktoTo(request, env, opcjeKto(env));
    // Ciastko mogło się przeterminować albo zostać po innym Miejscu: wtedy czytamy dalej jak bez klucza,
    // zamiast odmawiać wszystkiego komuś, kto po prostu ma stare ciastko w przeglądarce.
    // Ciastko z CUDZEGO adresu to nie „stare ciastko w przeglądarce”, a żądanie wysłane przez obcą stronę:
    // takie odmawiamy wprost i mówimy dlaczego, zamiast odbijać je dalej jako „brak klucza”.
    if (!k.ok && !agenci && (request.headers.has('authorization') || k.status === 403)) return json({ blad: k.blad }, k.status);
    // Miejsce wstaje od nowa przy każdym wdrożeniu. Pytanie „czy to jego przeglądarka” dostawało wtedy odpowiedź gościa i strona brała właściciela za gościa do odświeżenia (26 XII)
    if (k.cisza && url.pathname === '/api/drzwi/stan') return json({ blad: 'Miejsce nie odpowiedziało, czyja to sesja; zapytaj za chwilę' }, 503);
    if (k.ok) { kto = k.kto; poswiadczenieSesji = k.poswiadczenie || ''; }
  }
  // Jedyny zapis bez klucza poza drzwiami: pliki odpowiedzi od workflowu prywatnego Commons. Tożsamość niesie token OIDC
  // GitHuba w ciele, a sprawdza go samo Miejsce (oidc.mjs, rozmowa.mjs); bez ważnego tokenu nie powstaje nic.
  const zAkcji = request.method === 'POST' && url.pathname === '/api/srodowisko/jaskinia/rozmowa';
  if (!kto && !drzwi && !agenci && !zAkcji && request.method !== 'GET') {
    return json({ blad: 'do ruchu potrzebny jest klucz: nagłówek Authorization: Bearer <klucz>' }, 401);
  }
  const naglowki = new Headers({ 'x-kto': kto, 'x-origin': url.origin });
  if (poswiadczenieSesji) naglowki.set('x-sesja-pos', String(poswiadczenieSesji).slice(0, 256));
  if (zywe) {
    // Kanał na żywo. Przeglądarka nie umie dołączyć klucza do otwarcia połączenia, więc wolno je otworzyć bez klucza:
    // takie połączenie poza podglądem słyszy tylko dzwonek danych otwartych (odcisk dokumentu Jaskini i chwilę potwierdzenia
    // z GitHuba, A1 10 XII 2026), a ruchy w domu dopiero wtedy, gdy przedstawi się kluczem pierwszą wiadomością.
    // Obca strona nie otworzy go z przeglądarki uczestnika: przyjmujemy własny adres albo brak adresu (agent bez przeglądarki).
    if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return json({ blad: 'to są drzwi kanału na żywo: potrzebne połączenie WebSocket (nagłówek Upgrade: websocket)' }, 426);
    const skad = request.headers.get('origin');
    if (skad && skad !== url.origin) return json({ blad: 'kanał na żywo przyjmuje połączenia tylko ze strony tego Miejsca' }, 403);
    naglowki.set('upgrade', 'websocket');
  }
  const klucze = wczytajKlucze(env);
  if (klucze.ok) {
    naglowki.set('x-imiona', klucze.wpisy.map(([imie]) => imie).join(','));
    if (env.PODGLAD === 'tak' && env.KLUCZ_PROBNY_AGENTA) {
      const s = await skrot(env.KLUCZ_PROBNY_AGENTA);
      const traf = klucze.wpisy.find(([, h]) => h === s);
      if (traf) naglowki.set('x-probny-imie', traf[0]);
    }
  }
  const cialo = request.headers.get('x-cialo');
  if (cialo) naglowki.set('x-cialo', cialo.slice(0, 80));
  // Adres pukającego, dla progu prób drzwi (drzwi-http.mjs): ustawia go Cloudflare, a nagłówki do Miejsca budujemy od
  // zera, więc klient nie podrzuci tu cudzego adresu.
  const ip = request.headers.get('cf-connecting-ip');
  if (ip && (drzwi || agenci)) naglowki.set('x-ip', ip.slice(0, 64));
  // ruch z okna gościa: identyfikator gościa przechodzi dalej tak, jak przyszedł; czy taki gość jest i czy wolno mu
  // pisać, sprawdza Miejsce
  const gosc = request.headers.get('x-gosc');
  if (gosc !== null) naglowki.set('x-gosc', gosc.slice(0, 40));
  // Narzędzie ładowane do ramki: Miejsce odsyła je przez stronę, z której ramka nie wyjdzie pod obcy adres (okno-goscia.mjs).
  // Tego nagłówka strona w ramce nie podrobi: ustawia go przeglądarka.
  if (url.pathname.startsWith('/gosc/')) { const dokad = request.headers.get('sec-fetch-dest'); if (dokad) naglowki.set('sec-fetch-dest', dokad.slice(0, 20)); }
  // Link do rzeczy: czy pyta przeglądarka (i podgląd linku w komunikatorze), czy program, który chce samego tekstu (strona-rzeczy.mjs).
  if (url.pathname.startsWith('/rzecz/') && chceStrony(request.headers)) naglowki.set('x-strona', 'tak');
  // Zakres bajtów (Range) dla przewijania wideo (<video>) bez pobierania całego pliku od nowa.
  if (url.pathname === '/api/srodowisko/bajty' && request.method === 'GET') { const zakres = request.headers.get('range'); if (zakres) naglowki.set('range', zakres.slice(0, 64)); }
  const ct = request.headers.get('content-type');
  if (ct) naglowki.set('content-type', ct);
  let cialoZadania;
  if (request.method !== 'GET') {
    // Ścisłe dekodowanie tutaj, zanim treść pójdzie dalej jako tekst: po zwykłym dekodowaniu zły zapis znaków
    // byłby już nie do odróżnienia od poprawnej treści.
    if (url.pathname === '/api/srodowisko/bajty') {
      // Bajty pliku idą dalej tak, jak przyszły: to jedyne drzwi, których ciało nie jest tekstem. Granicę wielkości
      // sprawdzamy już tutaj, zanim cokolwiek trafi do obiektu Miejsca.
      const zaDuzy = (ile) => json({ blad: `plik ma ${ile} bajtów, a jeden plik może mieć najwyżej ${NAJWIEKSZY_PLIK}; magazynu na większe rzeczy jeszcze nie ma` }, 413);
      const dlugosc = Number(request.headers.get('content-length'));
      if (Number.isFinite(dlugosc) && dlugosc > NAJWIEKSZY_PLIK) return zaDuzy(dlugosc);
      cialoZadania = await request.arrayBuffer();
      if (cialoZadania.byteLength > NAJWIEKSZY_PLIK) return zaDuzy(cialoZadania.byteLength);
    } else if (zAkcji) {
      // jedyny zapis bez klucza poza drzwiami: ciało z granicą 1 MB, zanim cokolwiek trafi do obiektu Miejsca (atak 9 XII, C3)
      cialoZadania = await cialoZGranica(request, 1024 * 1024);
      if (cialoZadania === null) return json({ blad: 'ciało żądania z plikami odpowiedzi może mieć najwyżej 1 MB' }, 413);
      if (cialoZadania === undefined) return json({ blad: ZLE_KODOWANIE.blad }, 400);
    } else if (agenci) {
      cialoZadania = await cialoZGranica(request, CIALO_AGENTOW_NAJWYZEJ);
      if (cialoZadania === null) return json({ error: 'invalid_request', error_description: `ciało może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów`, blad: `ciało może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów` }, 413);
      if (cialoZadania === undefined) return json({ blad: ZLE_KODOWANIE.blad }, 400);
    } else if (drzwi) {
      cialoZadania = await cialoZGranica(request, CIALO_DRZWI_NAJWYZEJ);
      if (cialoZadania === null) return json({ blad: `ciało żądania do drzwi może mieć najwyżej ${CIALO_DRZWI_NAJWYZEJ} bajtów` }, 413);
      if (cialoZadania === undefined) return json({ blad: ZLE_KODOWANIE.blad }, 400);
    } else {
      cialoZadania = await cialoTekstem(request);
      if (cialoZadania === null) return json({ blad: ZLE_KODOWANIE.blad }, 400);
    }
  }
  const dalej = new Request(request.url, { method: request.method, headers: naglowki, body: cialoZadania });
  return obiektMiejsca(env).fetch(dalej);
}

// /api/praca/<id>[/<część>]: praca na żywo (pokoj.mjs). GET czyta stan albo jedną część, POST zmienia, a połączenie WebSocket pod tym samym
// adresem trzyma okno we wspólnej pracy. Dom mówi, kto przyszedł i co mu wolno, i dopiero z tą odpowiedzią Worker wpuszcza do pokoju:
// pokój nie zna kluczy i wierzy tylko nagłówkom, które ta funkcja buduje od zera.
async function praca(request, env, url, tozsamosc = null) {
  if (!env.MIEJSCE) return json({ ok: false, blad: 'Miejsce nie jest podłączone (brak wiązania MIEJSCE)' }, 503);
  const m = /^\/api\/praca\/([0-9a-z]{26})(?:\/(.*))?$/.exec(url.pathname);
  if (!m) return json({ ok: false, blad: `adres pracy: ${ADRES_PRACY}<id>[/<część>]; id to rzecz siedlisko/1, a część nazywa się tak samo jak w linku (/rzecz/<id>/drzewa/:d3/x)` }, 404);
  const zywe = (request.headers.get('upgrade') || '').toLowerCase() === 'websocket', skad = request.headers.get('origin');
  if (zywe && skad && skad !== url.origin) return json({ ok: false, blad: 'praca na żywo przyjmuje połączenia tylko ze strony tego domu' }, 403);
  if (request.method !== 'GET' && request.method !== 'POST') return json({ ok: false, blad: 'GET czyta, POST zmienia' }, 405);
  let kto = '', pos = '';
  if (tozsamosc && typeof tozsamosc.kto === 'string') kto = tozsamosc.kto;
  else if (maTozsamosc(request)) {
    const k = await ktoTo(request, env, opcjeKto(env));
    if (!k.ok && (request.headers.has('authorization') || k.status === 403)) return json({ ok: false, blad: k.blad }, k.status);
    if (k.ok) { kto = k.kto; pos = k.poswiadczenie || ''; }
  }
  const zDomu = await obiektMiejsca(env).fetch(new Request('https://miejsce' + ADRES_PRACY_WEWN + '?id=' + m[1], { headers: new Headers({ 'x-wewnetrzne': 'tak', 'x-kto': kto, 'x-origin': url.origin, ...(pos ? { 'x-sesja-pos': String(pos).slice(0, 256) } : {}) }) }));
  const p = await zDomu.json().catch(() => null);
  if (!p || p.ok !== true) return json({ ok: false, blad: (p && p.blad) || 'dom nie odpowiedział' }, zDomu.status >= 400 ? zDomu.status : 502);
  const n = new Headers({ 'x-kto': p.kto || '', 'x-imie': encodeURIComponent(p.imie || ''), 'x-pisze': p.pisze ? 'tak' : 'nie', 'x-wlasciciel': p.wlasciciel ? 'tak' : 'nie', 'x-agenci': p.agenci ? 'tak' : 'nie', 'x-wersja': String(p.wersja || 0), 'x-origin': url.origin, ...(pos ? { 'x-pos': String(pos).slice(0, 256) } : {}) });
  if (zywe) n.set('upgrade', 'websocket');
  let cialo; if (request.method === 'POST') { cialo = await cialoZGranica(request, 1024 * 1024); if (cialo === null) return json({ ok: false, blad: 'ciało może mieć najwyżej 1 MB' }, 413); if (cialo === undefined) return json({ ok: false, blad: ZLE_KODOWANIE.blad }, 400); }
  return env.MIEJSCE.get(env.MIEJSCE.idFromName(POKOJ + m[1])).fetch(new Request('https://pokoj/czesc/' + (m[2] || ''), { method: request.method, headers: n, body: cialo }));
}

// Opis dla programów agentów (9 XII 2026, agenci.mjs): skąd wziąć klucz do /mcp (RFC 9728) i jak przebiega zgoda
// (RFC 8414). Czyste dane bez Miejsca; czyta je każdy adres, bo program pyta o nie, zanim cokolwiek ma.
const OPIS_ZASOBU = ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource' + ADRES_MCP];
const OPIS_SERWERA = ['/.well-known/oauth-authorization-server', '/.well-known/oauth-authorization-server' + ADRES_MCP];
const Z_PROGRAMOW = [ADRES_AGENTOW + 'token', ADRES_AGENTOW + 'rejestracja'];

// Dom, który nie może otworzyć swojej bazy, mówi dlaczego i do kiedy (25 XII 2026). O 0:20 skończyła się dobowa pula darmowego planu, każda trasa z danymi
// rzucała, a Jozz widział goły „error code: 1101”. Cloudflare pisze w błędzie, która to pula, a wszystkie wracają o 00:00 UTC. O innym błędzie wychodzi tylko to,
// że był: jego treść zostaje w dzienniku Workera, bo może nieść coś z wnętrza.
const PULE = { duration: 'czasu, przez który dom czuwa', 'rows read': 'wierszy czytanych z bazy', 'rows written': 'wierszy zapisywanych w bazie', 'rows read or written': 'wierszy bazy, czytanych albo zapisywanych', 'volume of requests': 'żądań do domu', requests: 'żądań do domu' };
const ZEGAR = new Intl.DateTimeFormat('pl-PL', { timeZone: 'Europe/Warsaw', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' });
export function domMilczy(request, err, teraz = Date.now()) {
  const m = /exceeded allowed (.{3,40}?) in durable objects free tier/i.exec(String((err && err.message) || err)), ktora = m ? m[1].toLowerCase() : null;
  // 25 XII pula odnowiła się o 1:00, a dom odpowiedział dopiero o 1:04: tuż po północy UTC to jeszcze wczorajsza odmowa, nie dzisiejsza (Neon, 25 XII)
  const zaraz = teraz % 86400000 < 45 * 60000, wraca = new Date(zaraz ? teraz + 5 * 60000 : (Math.floor(teraz / 86400000) + 1) * 86400000);
  const blad = m ? `dom ${zaraz ? 'zaraz wróci, zwykle po kilku minutach: dobowa pula' : 'odpoczywa do ' + ZEGAR.format(wraca) + ': skończyła się dobowa pula'} ${PULE[ktora] || ktora}${zaraz ? ' właśnie się odnawia' : ''}. Nic nie zginęło` : 'dom się potknął i nie odpowiedział; błąd leży w jego dzienniku';
  const naglowki = { 'cache-control': 'no-store', 'x-dom-milczy': m ? ktora : 'blad', ...(m ? { 'retry-after': String(Math.max(1, Math.ceil((wraca - teraz) / 1000))) } : {}) }, status = m ? 503 : 500;
  if (request.method !== 'GET' || !/text\/html/.test(request.headers.get('accept') || '')) return new Response(JSON.stringify({ ok: false, status, blad, ...(m ? { pula: ktora, wraca: wraca.toISOString() } : {}) }), { status, headers: { ...naglowki, 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
  return new Response(`<!doctype html><html lang="pl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jaskinia odpoczywa</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#12141c;color:#e9ecf5;font:17px/1.5 system-ui,sans-serif}main{max-width:32rem;padding:2rem}h1{font-size:1.7rem;margin:0 0 .6rem}a{color:#7ee0a0}</style><main><h1>${zaraz && m ? 'Jaskinia zaraz wróci' : m ? 'Jaskinia odpoczywa do ' + ZEGAR.format(wraca) : 'Jaskinia się potknęła'}</h1><p>${blad.charAt(0).toUpperCase() + blad.slice(1)}.</p><p><a href="/jaskinia/">Wejdź mimo to</a>: strona i gry spoza domu działają, a rozmowy i prace wrócą razem z domem.</p></main></html>`, { status, headers: { ...naglowki, 'content-type': 'text/html; charset=utf-8' } });
}

const worker = {
  async fetch(request, env, ctx) {
    try { return await wejscie(request, env, ctx); } catch (err) { console.error(err); return domMilczy(request, err); }
  },
  // cron (gdy jest ustawiony w wrangler.jsonc): zbiera fakty do KV, żeby strona czytała je bez czekania
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(wCronie(env));
  },
};
export default worker;

async function wejscie(request, env, ctx) {
  const url = new URL(request.url);
  if (OPIS_ZASOBU.includes(url.pathname) || OPIS_SERWERA.includes(url.pathname)) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: PREFLIGHT });
    return json(OPIS_ZASOBU.includes(url.pathname) ? metadaneZasobu(url.origin) : metadaneSerwera(url.origin), 200, CORS_MCP);
  }
  if (url.pathname === ADRES_MCP) {
    const wewnetrzny = (r, kto) => { const u = new URL(r.url); return u.pathname.startsWith(ADRES_PRACY) ? praca(r, env, u, { kto }) : doSrodowiska(u.pathname) ? srodowisko(r, env, u, { kto }) : json({ blad: 'wtyczka woła tylko drzwi środowiska' }, 404); };
    return obsluzMcp(request, env, { ktoTo, opcje: opcjeKto(env), wewnetrzny });
  }
  if (request.method === 'OPTIONS' && Z_PROGRAMOW.includes(url.pathname)) return new Response(null, { status: 204, headers: PREFLIGHT });
  if (url.pathname.startsWith(ADRES_PRACY)) return praca(request, env, url);
  if (doSrodowiska(url.pathname)) return srodowisko(request, env, url);
  if (url.pathname === '/dom' || url.pathname.startsWith('/dom/')) return dom(url, env);
  if (url.pathname === '/api/zdrowie') {
    if (request.method !== 'GET') return json({ blad: 'tylko GET' }, 405);
    return json(zdrowie(request, env));
  }
  if (url.pathname === '/api/fakty') {
    if (request.method !== 'GET') return json({ blad: 'tylko GET' }, 405);
    return json(await odpowiedz(env));
  }
  if (url.pathname === '/api/miejsce' || url.pathname.startsWith('/api/miejsce/')) return miejsce(request, env, ctx);
  if (url.pathname.startsWith('/api/')) return json({ blad: 'nie ma takiej ścieżki' }, 404);
  if (env && env.ASSETS) return env.ASSETS.fetch(request);
  return new Response('Nie znaleziono', { status: 404 });
}
