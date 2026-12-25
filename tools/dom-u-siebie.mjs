#!/usr/bin/env node
// Jaskinia u siebie (17 XII 2026, Opus Code). Status: próba (TYMCZASOWE.md).
//
//   npm run dom                                         cała Jaskinia na http://127.0.0.1:8931
//   npm run dom -- --port 8940 --od-nowa --bez-sieci    inny port, pusty dom, bez jednego wyjścia do sieci
//
// Po co. Kto tu przychodzi, ma móc otworzyć Jaskinię, zepsuć ją i zobaczyć skutek, zanim cokolwiek dotknie domu właściciela
// i wspólnej dobowej puli bazy (AGENTS.md). Do 17 XII każda linia sklejała sobie taki dom sama i trzymała go u siebie.
//
// Co to jest. Ten sam Worker (worker/index.mjs), ten sam obiekt domu (worker/miejsce-do.mjs) i te same strony z public/, tylko
// baza jest z node:sqlite, z granicami bazy Cloudflare. Narzędzia ze spisu public/narzedzia/wydania.json wchodzą tą samą drogą
// co po wydaniu: zapisz plik, a po chwili stoi w domu jego nowa wersja, z historią i cofaniem; narzędzie z wpisu nowe dom zakłada sam.
// Zmiana w twarz/ buduje twarz od nowa (odśwież stronę), zmiana w worker/ wymaga uruchomienia od nowa. Dane leżą w .dom/ i przeżywają
// Ctrl+C.
//
// Czego nie oddaje: kosztu w wierszach (x-koszt stoi na zerze), uśpienia obiektu, maszyny czasu i limitów konta. Do sieci
// wychodzi tylko po to, co publiczne: raz na dobę po spis projektów, z którego dom bierze fakty, gdy GitHub mu odmawia, i co kilka
// godzin po wersje do zagrania (worker/wersje.mjs: plik-wskaźnik, jego historia i pytanie, czy adresy wersji odpowiadają).
import { createServer } from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, normalize, dirname, extname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DLA_KAZDEGO } from '../worker/biblioteki.mjs';

const KORZEN = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(KORZEN, 'public'), SPIS = '/narzedzia/wydania.json';
const FAKTY = 'https://jozzpoly.github.io/Jozz-Cave-Workbench/dane/library.json', SKAD_FAKTY = process.env.JASKINIA_FAKTY || FAKTY; // JASKINIA_FAKTY: ten sam plik z innej chwili, żeby próby nie zależały od tego, kto dziś co wypchnął; adres albo ścieżka na dysku
const DOBA_MS = 24 * 3600e3;
const WLASCICIEL = 'probny-wlasciciel', AGENT = 'agent-probny';
const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const odcisk = (t) => createHash('sha256').update(t).digest('hex');
const czytajJson = (plik, brak) => { try { return JSON.parse(readFileSync(plik, 'utf8')); } catch { return brak; } };
const modul = (sciezka) => import(pathToFileURL(join(KORZEN, sciezka)).href);

// Kanał na żywo: Node nie pozwala zbudować odpowiedzi 101 i nie zna pary gniazd, które w Cloudflare dostaje obiekt domu.
function udawajCloudflare() {
  const R = globalThis.Response;
  if (R.zKanalem) return;
  globalThis.Response = class extends R {
    static zKanalem = true;
    constructor(cialo, init = {}) {
      if (init && init.status === 101) { super(null, { ...init, status: 200 }); this._kanal = true; this.webSocket = init.webSocket; } else super(cialo, init);
    }
    get status() { return this._kanal ? 101 : super.status; }
  };
  class Koniec {
    constructor() { this.kolejka = []; this._odbior = null; this.zamkniete = false; }
    // dom mówi do gniazda od razu po przyjęciu, zanim serwer podepnie przewód: to czeka w kolejce
    set naWiadomosc(f) { this._odbior = f; if (f) for (const t of this.kolejka.splice(0)) f(t); }
    przyjmij(t) { if (this._odbior) this._odbior(t); else this.kolejka.push(t); }
    send(t) { if (!this.zamkniete && this.drugi) this.drugi.przyjmij(String(t)); }
    close(kod = 1000, powod = '') { if (this.zamkniete) return; this.zamkniete = true; this.drugi?.naZamkniecie?.(kod, powod); }
    serializeAttachment(s) { this.zalacznik = JSON.parse(JSON.stringify(s)); }
    deserializeAttachment() { return this.zalacznik ?? null; }
  }
  globalThis.WebSocketPair = class { constructor() { const a = new Koniec(), b = new Koniec(); a.drugi = b; b.drugi = a; this[0] = a; this[1] = b; } };
  globalThis.WebSocketRequestResponsePair = class { constructor(pytanie, odpowiedz) { this.pytanie = pytanie; this.odpowiedz = odpowiedz; } };
}

// Sieć domu: plik faktów z pamięci .dom/ (najwyżej dobę stary), wersje do zagrania prosto ze źródła, w rytmie, który trzyma sam dom,
// GitHub odmawia jak adresom Cloudflare bez tokena, a reszta nie istnieje. Przeglądarka otwiera gry spod ich własnych adresów sama;
// to jej sieć, nie domu.
const WERSJI = /^https:\/\/(?:raw\.githubusercontent\.com\/|[a-z0-9-]+\.github\.io\/|api\.github\.com\/repos\/[^/]+\/[^/]+\/commits\?path=)/;
function zamknijSiec(katalog, siec, mow) {
  const prawdziwy = globalThis.fetch, plik = katalog && join(katalog, 'library.json');
  let pamiec = plik ? czytajJson(plik, null) : null;
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  globalThis.fetch = async (co, opcje) => {
    const adres = String(co instanceof Request ? co.url : co);
    if (/^http:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(adres)) return prawdziwy(co, opcje);
    if (adres === FAKTY) {
      if (siec && !(pamiec && Date.now() - pamiec.kiedy < DOBA_MS)) {
        try {
          const o = /^https?:/.test(SKAD_FAKTY) ? await prawdziwy(SKAD_FAKTY) : new Response(readFileSync(SKAD_FAKTY));
          if (!o.ok) throw new Error('odpowiedź ' + o.status);
          pamiec = { kiedy: Date.now(), dane: await o.json() };
          if (plik) writeFileSync(plik, JSON.stringify(pamiec));
        } catch (e) { mow(`spisu projektów nie udało się pobrać (${e.message})` + (pamiec ? '; biorę ostatni znany' : '; Jaskinia stanie bez projektów')); }
      }
      return pamiec ? json(pamiec.dane) : json({ message: 'nie ma' }, 404);
    }
    if (siec && WERSJI.test(adres)) return prawdziwy(co, opcje);
    if (adres.startsWith('https://api.github.com/')) return json({ message: 'dom u siebie nie pyta GitHuba' }, 403);
    throw new Error('dom u siebie nie wychodzi do sieci: ' + adres.slice(0, 120));
  };
  return () => { globalThis.fetch = prawdziwy; };
}

// Stawia dom. `katalog`: gdzie leżą dane (null: wszystko w pamięci). `nakladka`: treść zamiast pliku z public/, dla sprawdzianów.
export async function postaw({ port = 8931, katalog = join(KORZEN, '.dom'), siec = true, nakladka = new Map(), mow = () => {} } = {}) {
  udawajCloudflare();
  if (katalog) mkdirSync(katalog, { recursive: true });
  const trwale = (nazwa, brak) => (katalog ? czytajJson(join(katalog, nazwa), brak) : brak), zapisz = (nazwa, o) => { if (katalog) writeFileSync(join(katalog, nazwa), JSON.stringify(o, null, 1)); };
  const otworzSiec = zamknijSiec(katalog, siec, mow);
  const worker = (await modul('worker/index.mjs')).default, { Miejsce } = await modul('worker/miejsce-do.mjs'), { sqlZNode } = await modul('worker/sql-node.mjs'), { kartaNarzedzia } = await modul('worker/wydania.mjs'), { noweZaproszenie } = await modul('tools/zaproszenie.mjs');

  // klucze tylko tego domu, losowane przy pierwszym uruchomieniu; klucza właściciela nie zna nikt, wchodzi się przez /__dom/wejdz
  const klucze = trwale('klucze.json', null) || { agent: randomBytes(24).toString('base64url') };
  zapisz('klucze.json', klucze);
  // narzędzie z repozytorium -> jego rzecz i pierwszy kod w tym domu (żywy dom ma inne identyfikatory niż ten)
  const tutaj = trwale('narzedzia.json', {});

  const plikPublic = async (sciezka) => {
    if (nakladka.has(sciezka)) return Buffer.from(nakladka.get(sciezka));
    const plik = normalize(join(PUBLIC, sciezka));
    if (!plik.startsWith(normalize(PUBLIC))) return null;
    try { return await readFile(plik); } catch { return null; }
  };
  // Adresy jak pod żywym domem: Cloudflare czyta public/_redirects, zanim poda plik. Bez tego / i /start/ pokazywały tu stare strony,
  // a agent brał je za Jaskinię (18 i 19 XII 2026 zespół agentów trzy razy budował tak na złej kopii). Tylko reguły dosłowne,
  // bo innych ten plik nie ma; gdy dojdą gwiazdki, trzeba je tu dopisać.
  const przekierowanie = async (sciezka) => {
    for (const wiersz of String((await plikPublic('/_redirects')) || '').split(/\r?\n/)) {
      const [z, cel, kod] = wiersz.trim().split(/\s+/);
      if (z && cel && !z.startsWith('#') && z === sciezka) return { cel, kod: Number(kod) || 302 };
    }
    return null;
  };
  const ASSETS = { fetch: async (zadanie) => {
    const dokad = await przekierowanie(new URL(zadanie.url).pathname);
    if (dokad) return new Response(null, { status: dokad.kod, headers: { location: dokad.cel, 'cache-control': 'no-cache' } });
    const u = new URL(zadanie.url), sciezka = decodeURIComponent(u.pathname.endsWith('/') ? u.pathname + 'index.html' : u.pathname);
    let dane = await plikPublic(sciezka);
    if (!dane || sciezka === '/_redirects') return new Response('Nie znaleziono', { status: 404 }); // samego spisu przekierowań żywy dom też nie podaje
    // dom czyta ten sam spis co żywy, tylko z identyfikatorami, które narzędzia dostały tutaj; wpis nowe (bez rzecz) idzie bez zmian
    if (sciezka === SPIS) { const s = JSON.parse(dane); s.narzedzia = s.narzedzia.filter((w) => !w.rzecz || tutaj[w.rzecz]).map((w) => ({ ...w, ...tutaj[w.rzecz] })); dane = JSON.stringify(s); }
    return new Response(zadanie.method === 'HEAD' ? null : dane, { headers: { 'content-type': TYPY[extname(sciezka)] || 'application/octet-stream', 'cache-control': 'no-cache', ...(DLA_KAZDEGO.includes(sciezka) ? { 'access-control-allow-origin': '*' } : {}) } }); // jak public/_headers
  } };

  let m = null, zamkniety = false;
  const wydanie = () => ({ id: randomBytes(8).toString('hex'), tag: 'u-siebie', timestamp: new Date().toISOString() });
  // Obiekty pod nazwami, jak w Cloudflare: „dom” to dom, a „praca:<id>” to pokój jednej pracy (worker/pokoj.mjs). Każdy ma własną bazę,
  // pamięć, budzik i połączenia, i powstaje dopiero, gdy ktoś o niego zapyta.
  const obiekty = new Map();
  const obiekt = (nazwa) => {
    let o = obiekty.get(nazwa); if (o) return o;
    const dom = nazwa === 'dom', pod = dom ? '' : 'pokoje/' + nazwa.replace(/[^0-9a-z]+/g, '-') + '-', plik = `${pod}pamiec.json`, pamiec = trwale(plik, {});
    if (katalog && !dom) mkdirSync(join(katalog, 'pokoje'), { recursive: true });
    const db = new DatabaseSync(katalog ? join(katalog, dom ? 'dom.sqlite' : pod + 'pokoj.sqlite') : ':memory:'), sql = sqlZNode(db), gniazda = new Set();
    o = { nazwa, db, gniazda, alarm: null, autoPing: null, m: null };
    const ctx = {
      id: { name: nazwa, toString: () => nazwa },
      storage: {
        sql, transactionSync: (fn) => sql.transakcja(fn),
        get: async (k) => pamiec[k], put: async (k, v) => { pamiec[k] = v; zapisz(plik, pamiec); }, delete: async (k) => { delete pamiec[k]; zapisz(plik, pamiec); },
        getAlarm: async () => o.alarm?.kiedy ?? null,
        setAlarm: async (t) => { clearTimeout(o.alarm?.id); if (zamkniety) return; o.alarm = { kiedy: t, id: setTimeout(() => { o.alarm = null; o.m.alarm().catch((e) => mow(`alarm (${nazwa}): ${e.message}`)); }, Math.max(0, t - Date.now())) }; },
      },
      waitUntil: (p) => { Promise.resolve(p).catch((e) => mow(`${nazwa}: ${(e && e.message) || e}`)); },
      acceptWebSocket: (ws) => { gniazda.add(ws); ws.obiekt = o; ws.wyszlo = () => gniazda.delete(ws); },
      getWebSockets: () => [...gniazda].filter((g) => !g.zamkniete),
      setWebSocketAutoResponse: (para) => { o.autoPing = para; },
      getWebSocketAutoResponseTimestamp: (ws) => ws.pingT || null,
    };
    // uśpienie: pamięć obiektu znika, połączenia zostają (tak robi Cloudflare); upadek: znika jedno i drugie, zostaje baza
    o.zasnij = () => {
      o.m?.pokoj?.koniec(); // po restarcie poprzedni zegar nie może nadpisać nowego pokoju
      o.m = new Miejsce(ctx, env);
    };
    o.padnij = () => { for (const g of [...gniazda]) { g.zamkniete = true; gniazda.delete(g); g.drugi?.naZamkniecie?.(1012, 'restart'); } o.zasnij(); };
    o.zasnij(); obiekty.set(nazwa, o); return o;
  };
  const env = {
    WLASCICIEL, KLUCZE: JSON.stringify({ [WLASCICIEL]: odcisk(randomBytes(32).toString('hex')), [AGENT]: odcisk(klucze.agent) }),
    OBSERWATOR: 'tak', OBSERWATOR_BIBLIOTEKA: FAKTY, WERSJA_KODU: wydanie(), ASSETS, ...(siec ? { WERSJE: 'tak' } : {}),
    MIEJSCE: { idFromName: (n) => n, get: (n) => ({ fetch: (z) => obiekt(n).m.fetch(z) }) },
  };
  m = obiekt('dom').m;

  let adres = '';
  const zapytaj = (sciezka, opcje = {}) => worker.fetch(new Request(adres + sciezka, opcje), env, { waitUntil: () => {} });
  const ruchAgenta = async (sciezka, cialo, typ) => {
    const o = await (await zapytaj(sciezka, { method: 'POST', headers: { authorization: 'Bearer ' + klucze.agent, 'content-type': typ }, body: cialo })).json();
    if (!o.ok) throw new Error(o.blad || JSON.stringify(o).slice(0, 200));
    return o;
  };

  // Narzędzia: nowy wpis w spisie dostaje tu swoją rzecz, a zmieniony plik wchodzi drogą wydań, jak w żywym domu po wdrożeniu.
  async function odswiezNarzedzia() {
    const spis = JSON.parse(await plikPublic(SPIS)).narzedzia;
    for (const w of spis) {
      if (!w.rzecz || tutaj[w.rzecz]) continue;
      // narzędzie, które ten dom założył kiedyś sam z wpisu nowe, ma ten sam identyfikator co w żywym: drugiego nie kładziemy
      const jest = (await (await zapytaj('/api/srodowisko/rzecz?id=' + w.rzecz)).json()).rzecz;
      if (jest) { tutaj[w.rzecz] = { rzecz: jest.id, od: jest.cechy.kod }; zapisz('narzedzia.json', tutaj); continue; }
      const plik = await plikPublic('/narzedzia/' + w.plik);
      if (!plik) { mow(`${w.nazwa}: nie ma pliku public/narzedzia/${w.plik}`); continue; }
      const op = 'u-siebie-' + randomBytes(8).toString('hex');
      const kod = (await ruchAgenta('/api/srodowisko/kod?op=' + op, plik, 'text/html')).zapis;
      const r = await ruchAgenta('/api/srodowisko/ruch', JSON.stringify({ op: op + '-rzecz', co: 'poloz', rodzaj: 'gosc/1', cechy: { ...kartaNarzedzia(w), kod } }), 'application/json');
      tutaj[w.rzecz] = { rzecz: r.rzecz, od: kod };
      zapisz('narzedzia.json', tutaj);
    }
    env.WERSJA_KODU = wydanie();
    await m.alarm();
    return (await (await zapytaj('/api/srodowisko/opis?czesci=wydania')).json()).wydania;
  }

  // Wejście właściciela: prawdziwe drzwi i prawdziwe jednorazowe zaproszenie, tylko bez przepisywania linku.
  async function wejdz(ciastko) {
    const z = noweZaproszenie(1);
    env.ZAPROSZENIE_WLASCICIELA = z.wartosc;
    return zapytaj('/api/drzwi/link', { method: 'POST', headers: { origin: adres, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...(ciastko ? { cookie: ciastko } : {}) }, body: JSON.stringify({ zaproszenie: z.zeton, nazwa: 'dom u siebie' }) });
  }

  const zadanieZ = async (z) => {
    const naglowki = new Headers(), kawalki = [];
    for (const [n, w] of Object.entries(z.headers)) if (typeof w === 'string') naglowki.set(n, w);
    if (z.method !== 'GET' && z.method !== 'HEAD') for await (const k of z) kawalki.push(k);
    return new Request('http://' + (z.headers.host || new URL(adres).host) + z.url, { method: z.method, headers: naglowki, body: kawalki.length ? Buffer.concat(kawalki) : undefined });
  };
  const serwer = createServer(async (z, odp) => {
    try {
      if (z.url === '/__dom/wejdz') {
        const o = await wejdz(z.headers.cookie), ciastka = o.headers.getSetCookie();
        if (!o.ok) { odp.writeHead(o.status, { 'content-type': 'text/plain; charset=utf-8' }); odp.end(await o.text()); return; }
        odp.writeHead(302, { location: '/jaskinia/', 'cache-control': 'no-store', ...(ciastka.length ? { 'set-cookie': ciastka } : {}) }); odp.end(); return;
      }
      const o = await worker.fetch(await zadanieZ(z), env, { waitUntil: () => {} });
      const naglowki = Object.fromEntries(o.headers), ciastka = o.headers.getSetCookie();
      if (ciastka.length) naglowki['set-cookie'] = ciastka;
      odp.writeHead(o.status, naglowki);
      odp.end(z.method === 'HEAD' ? undefined : Buffer.from(await o.arrayBuffer()));
    } catch (e) {
      mow(`${z.method} ${z.url}: ${(e && e.stack) || e}`);
      if (!odp.headersSent) odp.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      odp.end('dom u siebie: ' + String((e && e.message) || e));
    }
  });

  // Najmniejszy WebSocket (RFC 6455): kanał, którym dom mówi stronom, że coś się zmieniło, i pokoje żywych prac. Dużą wiadomość (powiększona mapa, 150 kB)
  // przeglądarka dzieli na kilka ramek; sklejamy je, bo pół wiadomości ginęło po cichu, a okno czekało na odpowiedź bez końca (24 XII 2026)
  const ramka = (tekst, kod = 1) => {
    const t = Buffer.isBuffer(tekst) ? tekst : Buffer.from(tekst, 'utf8'), n = t.length, dluga = Buffer.alloc(10);
    if (n < 126) return Buffer.concat([Buffer.from([0x80 | kod, n]), t]);
    if (n < 65536) return Buffer.concat([Buffer.from([0x80 | kod, 126, n >> 8, n & 255]), t]);
    dluga[0] = 0x80 | kod; dluga[1] = 127; dluga.writeBigUInt64BE(BigInt(n), 2);
    return Buffer.concat([dluga, t]);
  };
  const przewody = new Set();
  serwer.on('upgrade', async (z, przewod) => {
    przewody.add(przewod); przewod.on('error', () => {}); przewod.on('close', () => przewody.delete(przewod));
    try {
      const o = await worker.fetch(await zadanieZ(z), env, { waitUntil: () => {} });
      if (o.status !== 101 || !o.webSocket) { przewod.end(`HTTP/1.1 ${o.status} Odmowa\r\nconnection: close\r\n\r\n`); return; }
      const klient = o.webSocket, wDomu = klient.drugi;
      przewod.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(z.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
      klient.naWiadomosc = (t) => { if (przewod.writable) przewod.write(ramka(t)); };
      klient.naZamkniecie = (kod, powod) => { const b = Buffer.alloc(2 + Buffer.byteLength(powod)); b.writeUInt16BE(kod); b.write(powod, 2); if (przewod.writable) przewod.end(ramka(b, 8)); };
      const koniec = async () => { if (wDomu.zamkniete) return; wDomu.zamkniete = true; wDomu.wyszlo?.(); try { await wDomu.obiekt.m.webSocketClose(wDomu); } catch { /* dom już wie */ } };
      przewod.on('close', koniec);
      let bufor = Buffer.alloc(0), kawalki = null, kodKawalkow = 0;
      przewod.on('data', async (dane) => {
        bufor = Buffer.concat([bufor, dane]);
        while (bufor.length >= 2) {
          let kod = bufor[0] & 15; const cala = (bufor[0] & 128) !== 0, maska = (bufor[1] & 128) !== 0;
          let n = bufor[1] & 127, i = 2;
          if (n === 126) { if (bufor.length < 4) return; n = bufor.readUInt16BE(2); i = 4; } else if (n === 127) { if (bufor.length < 10) return; n = Number(bufor.readBigUInt64BE(2)); i = 10; }
          const koniecRamki = i + (maska ? 4 : 0) + n;
          if (bufor.length < koniecRamki) return;
          const klucz = maska ? bufor.subarray(i, i + 4) : null; let tresc = Buffer.from(bufor.subarray(koniecRamki - n, koniecRamki));
          if (klucz) for (let k = 0; k < n; k++) tresc[k] ^= klucz[k & 3];
          bufor = bufor.subarray(koniecRamki);
          if (kod === 8) { if (przewod.writable) przewod.end(ramka(tresc, 8)); await koniec(); return; }
          if (kod === 9) { przewod.write(ramka(tresc, 10)); continue; }
          if (kod === 0 ? kawalki : !cala) { if (kod) { kawalki = []; kodKawalkow = kod; } kawalki.push(tresc); if (!cala) continue; tresc = Buffer.concat(kawalki); kod = kodKawalkow; kawalki = null; }
          if (kod !== 1) continue;
          const tekst = tresc.toString('utf8');
          const ping = wDomu.obiekt.autoPing; if (ping && tekst === ping.pytanie) { wDomu.pingT = new Date(); przewod.write(ramka(ping.odpowiedz)); continue; }
          try { await wDomu.obiekt.m.webSocketMessage(wDomu, tekst); } catch (e) { mow('kanał: ' + e.message); }
        }
      });
    } catch (e) { mow('kanał: ' + ((e && e.message) || e)); przewod.destroy(); }
  });

  await new Promise((ok, nie) => { serwer.once('error', nie); serwer.listen(port, '127.0.0.1', ok); });
  adres = 'http://127.0.0.1:' + serwer.address().port;
  await zapytaj('/co-tu-jest'); // dom poznaje swój adres i zasiewa się
  const narzedzia = await odswiezNarzedzia();
  await m.alarm(); // następne obudzenie bierze fakty o projektach
  if (siec) await m.alarm(); // a jeszcze następne wersje do zagrania

  return {
    adres, kluczAgenta: klucze.agent, narzedzia, odswiezNarzedzia, zapytaj, obiekt,
    async zamknij() {
      zamkniety = true; for (const o of obiekty.values()) { clearTimeout(o.alarm?.id); o.m?.pokoj?.koniec(); }
      for (const p of przewody) p.destroy();
      await new Promise((ok) => { serwer.close(ok); serwer.closeAllConnections(); });
      for (const o of obiekty.values()) { clearTimeout(o.alarm?.id); o.m?.pokoj?.koniec(); o.db.close(); } otworzSiec();
    },
  };
}

// Woła `co` raz, pół sekundy po ostatniej zmianie w katalogu (edytory zapisują jeden plik kilkoma ruchami), z listą wszystkich
// ścieżek, o których system powiedział w tym czasie.
function pilnuj(katalog, co) {
  let zegar = null, trwa = Promise.resolve(), pliki = new Set();
  watch(join(KORZEN, katalog), { recursive: true }, (_, plik) => {
    if (plik) pliki.add(String(plik).replace(/\\/g, '/'));
    clearTimeout(zegar);
    zegar = setTimeout(() => { const te = [...pliki]; pliki = new Set(); trwa = trwa.then(() => co(te)).catch((e) => console.log(`${katalog}: ${e.message}`)); }, 500);
  });
}

// Folder z grą staje w tym domu, a zapisany plik po chwili jest w otwartym oknie (żywy moduł w środku jazdy). Własna kopia do prób: wspólnej gry w prawdziwym
// domu nikt przez to nie widzi zepsutej (24 XII 2026: dwóch agentów pisało jedną grę i próbowało na niej naraz, a liczby skakały obu).
export async function graZFolderu(dom, folder, mow = () => {}) {
  const JEGO = /^(?:index\.html|[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.js)$/, H = { authorization: 'Bearer ' + dom.kluczAgenta };
  // pusty plik to edytor w połowie zapisu: do następnego zapisu zostaje to, co było
  const czytaj = (bylo = {}) => Object.fromEntries(readdirSync(folder).filter((n) => JEGO.test(n)).map((n) => [n, readFileSync(join(folder, n), 'utf8').replace(/\r\n/g, '\n')]).map(([n, t]) => [n, t.trim() ? t : bylo[n]]).filter(([, t]) => t));
  const slij = async (droga, tresc, typ = 'application/json') => { const o = await (await fetch(dom.adres + '/api/srodowisko/' + droga, { method: 'POST', headers: { ...H, 'content-type': typ }, body: typ === 'text/html' ? tresc : JSON.stringify(tresc) })).json(); if (!o.ok) throw new Error(o.blad); return o; };
  let ma = czytaj(); const strona = ma['index.html']; if (!strona) throw new Error(`w ${folder} nie ma index.html`);
  const op = 'folder-' + Date.now().toString(36), nazwa = (/<title>([^<]{1,60})<\/title>/i.exec(strona) || [])[1]?.trim() || 'Gra z folderu';
  const g = await slij('ruch', { op, co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa, opis: 'Gra z folderu na tym komputerze: zapisany plik wchodzi od razu.', kod: (await slij('kod?op=' + op + '-s', strona, 'text/html')).zapis, umowa: 'okno/2', polka: 'swiat' } });
  const zmien = async (zmiany) => { const w = await slij('modul', { rzecz: g.rzecz, zmiany }); if (w.uwaga) mow('gra: ' + w.uwaga); return w; }, moduly = Object.entries(ma).filter(([n]) => n !== 'index.html');
  if (moduly.length) await zmien(moduly.map(([n, tresc]) => ({ nazwa: n, tresc })));
  const odswiez = async () => {
    const teraz = czytaj(ma), rozne = Object.keys(teraz).filter((n) => teraz[n] !== ma[n]), zdjete = Object.keys(ma).filter((n) => !(n in teraz) && n !== 'index.html'); if (!rozne.length && !zdjete.length) return [];
    // w tym domu rządzi folder: zapisany plik wchodzi także wtedy, gdy ktoś zmienił grę przez drzwi domu
    const d = await (await fetch(`${dom.adres}/api/srodowisko/moduly?rzecz=${g.rzecz}`, { headers: H })).json(), jest = { 'index.html': d.strona, ...Object.fromEntries((d.moduly || []).map((m) => [m.nazwa, m.zapis])) };
    const zmiany = [...rozne.map((n) => ({ nazwa: n, tresc: teraz[n], ...(jest[n] ? { po: jest[n] } : {}) })), ...zdjete.filter((n) => jest[n]).map((n) => ({ nazwa: n, usun: true }))];
    if (!zmiany.length) { ma = teraz; return []; } const w = await zmien(zmiany); ma = teraz;
    const zywe = new Set((w.moduly || []).filter((m) => m.zywy).map((m) => m.nazwa)); mow('gra: ' + zmiany.map((z) => z.nazwa + (z.usun ? ' zdjęty' : zywe.has(z.nazwa) ? ' (wchodzi w biegu)' : ' (po „wczytaj”)')).join(', ')); return zmiany.map((z) => z.nazwa);
  };
  let zegar = null, trwa = Promise.resolve(); const oko = watch(folder, () => { clearTimeout(zegar); zegar = setTimeout(() => { trwa = trwa.then(odswiez).catch((e) => mow('gra: ' + e.message)); }, 150); });
  return { rzecz: g.rzecz, adres: dom.adres + '/rzecz/' + g.rzecz, nazwa, odswiez, zamknij: () => { clearTimeout(zegar); oko.close(); return trwa; } };
}

// Kod domu to pliki .mjs prosto w worker/ (bez sprawdzianów). Windows mówi też o samym katalogu, gdy ktoś go tylko przegląda
// (antywirus po świeżym klonie), więc „uruchom od nowa” pada dopiero, gdy któryś z nich ma inną treść niż przy starcie
// (próba świeżych oczu, 17 XII 2026: „zmienił się kod domu (rozmowa-atak)” po zapisie pliku narzędzia).
function kodDomu() {
  const odcisk = (p) => { try { return createHash('sha256').update(readFileSync(join(KORZEN, 'worker', p))).digest('hex'); } catch { return null; } };
  const jestKodem = (p) => /^[^/]+\.mjs$/.test(p) && !/\.test\.mjs$/.test(p);
  const znane = new Map(readdirSync(join(KORZEN, 'worker')).filter(jestKodem).map((p) => [p, odcisk(p)]));
  return (pliki) => pliki.filter(jestKodem).filter((p) => { const o = odcisk(p); if (o === (znane.get(p) ?? null)) return false; znane.set(p, o); return true; });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), jest = (x) => a.includes(x), po = (x, brak) => (jest(x) ? a[a.indexOf(x) + 1] : brak);
  const KATALOG = join(KORZEN, '.dom'), godzina = () => new Date().toTimeString().slice(0, 8), mow = (t) => console.log(`${godzina()}  ${t}`);
  if (jest('--od-nowa')) rmSync(KATALOG, { recursive: true, force: true });
  const { zbuduj } = await modul('tools/twarz-zbuduj.mjs');
  const twarz = () => {
    const rozne = Object.entries(zbuduj()).filter(([n, t]) => { const p = join(PUBLIC, 'jaskinia', n); return !existsSync(p) || readFileSync(p, 'utf8') !== t; });
    for (const [n, t] of rozne) { const p = join(PUBLIC, 'jaskinia', n); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); }
    return rozne.map(([n]) => n);
  };
  const zbudowane = twarz();
  let dom;
  try { dom = await postaw({ port: Number(po('--port', 8931)), siec: !jest('--bez-sieci'), mow }); } catch (e) {
    console.error(e.code === 'EADDRINUSE' ? `Port ${e.port} jest zajęty: podaj inny, np. npm run dom -- --port ${e.port + 1}` : e.stack);
    process.exit(1);
  }
  const stan = (w) => w.narzedzia.map((n) => `${n.nazwa}: ${n.stan}${n.czemu ? ' (' + n.czemu + ')' : ''}`).join(', ');
  console.log([
    '', `Jaskinia stoi u Ciebie: ${dom.adres}/jaskinia/ (tak widzi ją gość)`,
    `Wejdź jako właściciel:  ${dom.adres}/__dom/wejdz`,
    `Klucz agenta, tylko do tego domu: ${dom.kluczAgenta}`, `  (nagłówek Authorization: Bearer …; drzwi do ruchu i wtyczka: ${dom.adres}/co-tu-jest)`,
    `Narzędzia: ${stan(dom.narzedzia)}`, zbudowane.length ? `Twarz zbudowana od nowa: ${zbudowane.join(', ')}` : 'Twarz odpowiada źródłom.',
    'Zapisz plik w public/narzedzia/, a po chwili stanie w domu jako nowa wersja. Zapisz w twarz/ i odśwież stronę. Po zmianie w worker/ uruchom od nowa.',
    'Dane zostają w .dom/; pusty dom: npm run dom -- --od-nowa. Gra z folderu, świeża po każdym zapisie: npm run dom -- --gra <folder>. Koniec: Ctrl+C.', '',
  ].join('\n'));
  if (jest('--gra')) try { const g = await graZFolderu(dom, resolve(String(po('--gra', ''))), mow); console.log(`Gra „${g.nazwa}”: ${g.adres} (jako właściciel; wejście wyżej)\n`); } catch (e) { console.error('Gra z folderu nie stanęła: ' + e.message); }
  pilnuj('public/narzedzia', async () => mow('narzędzia: ' + stan(await dom.odswiezNarzedzia())));
  pilnuj('twarz', () => { const co = twarz(); if (co.length) mow('twarz zbudowana (' + co.join(', ') + '): odśwież stronę'); });
  const zmienionyKod = kodDomu();
  pilnuj('worker', (pliki) => { const te = zmienionyKod(pliki); if (te.length) mow(`zmienił się kod domu (${te.join(', ')}): uruchom od nowa, dane zostaną`); });
  process.on('SIGINT', async () => { await dom.zamknij(); process.exit(0); });
}
