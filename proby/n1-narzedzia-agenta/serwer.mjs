#!/usr/bin/env node
// Narzędzia Jaskini w ręku agenta: serwer MCP na standardowym wejściu (próba n1, 5 XII 2026, Opus Code).
//
// Po co. Jego słowa z 16 XI (rejestr potrzeb, poz. 112): „cudo gdyby kiedyś mogli agenci wywoływać narzędzia w jaskini
// bezpośrednio tak jak tetaz możecie z operą czy githubem”. W planie budowy to Z3: agent używa czasowników Jaskini
// z własnej listy narzędzi, a nie dopiero po przeczytaniu opisu albo dostaniu adresu w poleceniu.
//
// Jeden rejestr. Narzędzia powstają z tej samej listy czasowników, którą Miejsce pokazuje w /co-tu-jest
// (worker/opis.mjs, czasowniki): z każdego czasownika, który ma drzwi HTTP z ciałem JSON albo bez ciała. Nowy
// czasownik w rejestrze to nowe narzędzie bez zmiany w tym pliku. Pominięte stoją niżej, każde z powodem.
//
// Klucz tylko ze zmiennej środowiska (JASKINIA_KLUCZ). Nie trafia do żadnej odpowiedzi ani do logu; serwer go nie
// powtarza nawet w błędzie. Adres: JASKINIA_ADRES (lokalnie, podgląd albo jego adres, gdy właściciel da agentom klucze).
// Każde wywołanie mówi swój koszt w wierszach bazy (nagłówek x-koszt), bo pula jest wspólna dla całego konta (zasada 13).
//
// Protokół: JSON-RPC 2.0, jedna wiadomość na wiersz na stdin i stdout (transport stdio MCP). Na stdout idą tylko
// wiadomości protokołu; wszystko inne na stderr.
import { czasowniki } from '../../worker/opis.mjs';
import { randomBytes } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const WERSJE_PROTOKOLU = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const DOMYSLNA_WERSJA = '2025-06-18';
const NAJWIECEJ_ZNAKOW_WYNIKU = 20000;
// Ile czeka jedno wywołanie Miejsca. Kolejka stdin jest szeregowa: bez granicy jedno zawieszone połączenie zamrażało cały
// serwer (S132-4, druga linia Carbona, 5 XII 2026).
const CZAS_WYWOLANIA_MS = 30000;
// Typy pól ciała, które rejestr opisuje tylko nazwą (Wejście: {op, co:"poloz", rodzaj, cechy, ...}); reszta to napisy.
const TYP_POLA = { wersja: 'integer', akt: 'integer', do: 'integer', publikuj: 'boolean', cechy: 'object', zmien: 'object' };

// Czasowniki z drzwiami, których ta próba nie wystawia, i dlaczego.
export const POMIJANE = {
  kod: 'ciało to strona HTML, nie JSON; kod gościa zapisuje się drzwiami /api/srodowisko/kod',
  bajty: 'ciało to surowe bajty pliku, nie JSON',
  wywoz: 'tylko właściciel i całe Miejsce naraz: tysiące wierszy bazy za jedno wywołanie',
  obejdz: 'tylko właściciel; budzi obserwatora faktów, czyli pisze do bazy w imieniu automatu',
};

const DRZWI = /drzwi:\s*(GET|POST)\s+(\/api\/[A-Za-z0-9/_-]+)(\?[^\s;,]*)?/;
const nazwaNarzedzia = (nazwa) => ('jaskinia_' + String(nazwa).replace(/[^A-Za-z0-9_-]/g, '_')).slice(0, 64);
const nowyOp = () => 'mcp-' + Date.now().toString(36) + '-' + randomBytes(6).toString('hex');

// Pola ciała z opisu wejścia w rejestrze, np. {op, co:"odloz", rzecz, wersja, powod?} albo {op, co: "cofnij-gest", cofany: <znak
// gestu>, gest?: <…>}: nazwa, czy wymagane (bez ?) i opis z <…>. Pole co ustawia samo narzędzie. Klienci ze ścisłym
// schematem (Antigravity, Gemini) wycinają pola spoza properties, więc każde pole musi tam stać (S132-2, druga linia Carbona).
export function polaZWejscia(wejscie) {
  const m = /^\s*\{([\s\S]*)\}\s*$/.exec(String(wejscie || ''));
  if (!m) return [];
  const pola = [];
  for (const kawalek of m[1].split(',')) {
    const k = /^\s*([A-Za-z_][A-Za-z0-9_]*)(\?)?\s*(?::\s*([\s\S]*))?$/.exec(kawalek);
    if (!k || k[1] === 'co') continue;
    const opis = k[3] ? k[3].trim().replace(/^<|>$/g, '').trim() : '';
    pola.push({ nazwa: k[1], wymagane: !k[2], ...(opis && !/^"/.test(opis) ? { opis } : {}) });
  }
  return pola;
}

// Rejestr czasowników bez Miejsca: stała lista z worker/opis.mjs. Czasowniki gości wymagają spisu Miejsca, a ich
// wołanie i tak jeszcze nie działa (opis mówi to wprost), więc tu ich nie ma.
export function rejestr() {
  return czasowniki({ spis: () => [], tytul: () => '' });
}

// Z czasownika: narzędzie (nazwa, opis, schemat wejścia) i jego drzwi.
export function narzedziaZRejestru(lista = rejestr()) {
  const wynik = [];
  for (const c of lista) {
    if (!c || typeof c.nazwa !== 'string' || c.nazwa.startsWith('reka:') || POMIJANE[c.nazwa]) continue;
    const m = DRZWI.exec(String(c.ktoredy || ''));
    if (!m) continue;
    const [, metoda, sciezka, zapytanie] = m;
    const ruch = metoda === 'POST' && sciezka === '/api/srodowisko/ruch';
    const opis = [c.opis, `Wejście: ${c.wejscie}`, `Wynik: ${c.wynik}`, `Drzwi: ${metoda} ${sciezka}`].filter(Boolean).join('\n');
    let schemat;
    if (metoda === 'GET') {
      const properties = {};
      for (const kawalek of String(zapytanie || '').replace(/^\?/, '').split('&')) {
        const nazwa = kawalek.split('=')[0];
        if (!nazwa) continue;
        if (nazwa.startsWith('gdzie.')) properties.gdzie = { type: 'object', description: 'wartości cech: {"<cecha>": "<wartość>"}', additionalProperties: { type: 'string' } };
        else if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(nazwa)) properties[nazwa] = { type: 'string' };
      }
      schemat = { type: 'object', properties, additionalProperties: false };
    } else {
      const properties = {};
      const required = [];
      for (const pole of polaZWejscia(c.wejscie)) {
        const typ = TYP_POLA[pole.nazwa] || 'string';
        properties[pole.nazwa] = { type: typ, ...(typ === 'object' ? { additionalProperties: true } : {}), ...(pole.opis ? { description: pole.opis } : {}) };
        if (pole.wymagane && pole.nazwa !== 'op') required.push(pole.nazwa);
      }
      if (ruch) properties.op = { type: 'string', description: 'Twój identyfikator czynności (8-100 znaków [A-Za-z0-9_-]); przy ponowieniu ten sam, wtedy nic nie zrobi się dwa razy. Bez niego narzędzie nada nowy i odda go w wyniku.' };
      schemat = {
        type: 'object',
        description: 'Ciało żądania jak w polu Wejście' + (ruch ? `; pole co ustawia samo narzędzie ("${c.nazwa}")` : ''),
        properties,
        ...(required.length ? { required } : {}),
        additionalProperties: true,
      };
    }
    wynik.push({ name: nazwaNarzedzia(c.nazwa), description: opis, inputSchema: schemat, drzwi: { metoda, sciezka, ...(ruch ? { co: c.nazwa } : {}) } });
  }
  return wynik;
}

// Narzędzie, które mówi, co jest w rejestrze, także to, czego ta próba nie wystawia.
const CZASOWNIKI = { name: 'jaskinia_czasowniki', description: 'Pełny rejestr czasowników tego Miejsca (ten sam co w /co-tu-jest) i to, które z nich są tu narzędziami, a które nie (z powodem). Nie pyta Miejsca: nic nie kosztuje.', inputSchema: { type: 'object', properties: {}, additionalProperties: false } };

export function utworzSerwer({ adres = process.env.JASKINIA_ADRES || '', klucz = process.env.JASKINIA_KLUCZ || '', fetchFn = globalThis.fetch } = {}) {
  const narzedzia = narzedziaZRejestru();
  const poNazwie = new Map(narzedzia.map((n) => [n.name, n]));
  const zaslon = (tekst) => (klucz && klucz.length >= 4 ? String(tekst).split(klucz).join('[klucz]') : String(tekst));

  async function wywolaj(n, args) {
    if (!adres) return { isError: true, text: 'Brak adresu Miejsca: ustaw zmienną JASKINIA_ADRES (np. http://127.0.0.1:8787 albo adres podglądu).' };
    const a = args && typeof args === 'object' && !Array.isArray(args) ? { ...args } : {};
    // Zły adres (np. bez schematu) to odpowiedź z błędem, a nie wyjątek: inaczej klient nie dostawał nic pod swoim id (S132-5).
    let url;
    try { url = new URL(n.drzwi.sciezka, adres.endsWith('/') ? adres : adres + '/'); } catch { return { isError: true, text: zaslon('JASKINIA_ADRES nie jest pełnym adresem (potrzebny schemat, np. http://127.0.0.1:8787): ' + adres) }; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { isError: true, text: zaslon('JASKINIA_ADRES ma schemat ' + url.protocol + '; potrzebny http albo https') };
    // Klucz otwartym tekstem tylko do tego komputera: http do obcego hosta wysłałby nagłówek z kluczem, zanim jakiekolwiek
    // przekierowanie na https zdążyłoby cokolwiek powiedzieć (uwaga Fable do S132-4, 7 XII 2026).
    const lokalny = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.hostname.endsWith('.localhost');
    if (klucz && url.protocol === 'http:' && !lokalny) return { isError: true, text: zaslon('JASKINIA_ADRES ' + url.origin + ' to http poza tym komputerem: klucza otwartym tekstem nie wysyłam; użyj https') };
    const naglowki = { accept: 'application/json', ...(klucz ? { authorization: 'Bearer ' + klucz } : {}) };
    // Za przekierowaniem nie idziemy: domyślne follow niosłoby nagłówek z kluczem pod cudzy adres (S132-4). Limit czasu: patrz wyżej.
    const init = { method: n.drzwi.metoda, headers: naglowki, redirect: 'manual', signal: AbortSignal.timeout(CZAS_WYWOLANIA_MS) };
    let op = null;
    if (n.drzwi.metoda === 'GET') {
      for (const [k, v] of Object.entries(a)) {
        if (k === 'gdzie' && v && typeof v === 'object') { for (const [c, w] of Object.entries(v)) url.searchParams.set('gdzie.' + c, String(w)); }
        else if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
      }
    } else {
      if (n.drzwi.co) { a.co = n.drzwi.co; if (typeof a.op !== 'string' || !a.op) a.op = nowyOp(); op = a.op; }
      naglowki['content-type'] = 'application/json';
      init.body = JSON.stringify(a);
    }
    let odp;
    try { odp = await fetchFn(url, init); } catch (e) { return { isError: true, text: zaslon('Miejsce nie odpowiada pod ' + url.origin + ': ' + (e && e.message ? e.message : e)) }; }
    if (odp.status >= 300 && odp.status < 400) return { isError: true, text: zaslon(`Miejsce odpowiedziało przekierowaniem (HTTP ${odp.status}${odp.headers.get('location') ? ' pod ' + odp.headers.get('location') : ''}); z kluczem za nim nie idę: ustaw JASKINIA_ADRES na właściwy adres`) };
    let surowe;
    try { surowe = await odp.text(); } catch (e) { return { isError: true, text: zaslon('odpowiedź Miejsca urwała się: ' + (e && e.message ? e.message : e)) }; }
    let tresc = surowe;
    try { tresc = JSON.stringify(JSON.parse(surowe), null, 1); } catch { /* nie JSON: zostaje tekst */ }
    // Najpierw zasłonić, potem ucinać: ucięcie na granicy klucza zostawiało jego jawny początek (S132-3).
    tresc = zaslon(tresc);
    if (tresc.length > NAJWIECEJ_ZNAKOW_WYNIKU) tresc = tresc.slice(0, NAJWIECEJ_ZNAKOW_WYNIKU) + `\n… (ucięte: odpowiedź ma ${surowe.length} znaków; zawęź pytanie)`;
    const koszt = odp.headers.get('x-koszt');
    const stopka = `HTTP ${odp.status}${koszt ? ' · koszt: ' + koszt : ''}${op ? ' · op: ' + op : ''}`;
    return { isError: odp.status >= 400, text: zaslon(tresc + '\n\n' + stopka) };
  }

  async function obsluz(w) {
    const { id, method, params } = w;
    const odpowiedz = (result) => ({ jsonrpc: '2.0', id, result });
    const blad = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (method === 'initialize') {
      const prosi = params && typeof params.protocolVersion === 'string' ? params.protocolVersion : null;
      return odpowiedz({
        protocolVersion: prosi && WERSJE_PROTOKOLU.includes(prosi) ? prosi : DOMYSLNA_WERSJA,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'jaskinia', version: '0.1.0-proba-n1' },
        instructions: `Narzędzia Miejsca Jaskini z rejestru czasowników (to samo co /co-tu-jest). Adres: ${adres || 'nie ustawiony'}; klucz: ${klucz ? 'ustawiony' : 'brak (czytasz jako zwiedzający)'}. Każdy wynik kończy się kosztem w wierszach bazy: pula jest wspólna dla całego konta, więc nie wołaj spisu w pętli.`,
      });
    }
    if (method === 'ping') return odpowiedz({});
    if (method === 'tools/list') return odpowiedz({ tools: [CZASOWNIKI, ...narzedzia.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }))] });
    if (method === 'tools/call') {
      const nazwa = params && params.name;
      if (nazwa === CZASOWNIKI.name) {
        const wystawione = new Set(narzedzia.map((n) => n.name));
        const linie = rejestr().map((c) => `${c.nazwa} — ${wystawione.has(nazwaNarzedzia(c.nazwa)) ? 'narzędzie ' + nazwaNarzedzia(c.nazwa) : 'nie tutaj: ' + (POMIJANE[c.nazwa] || 'bez drzwi HTTP z JSON-em') } — ${c.ktoredy}`);
        return odpowiedz({ content: [{ type: 'text', text: linie.join('\n') }] });
      }
      const n = poNazwie.get(nazwa);
      if (!n) return blad(-32602, `nie ma narzędzia ${JSON.stringify(nazwa)}; listę daje tools/list`);
      const r = await wywolaj(n, params.arguments);
      return odpowiedz({ content: [{ type: 'text', text: r.text }], ...(r.isError ? { isError: true } : {}) });
    }
    if (typeof method === 'string' && method.startsWith('notifications/')) return null;
    return blad(-32601, `nieznana metoda ${JSON.stringify(method)}`);
  }

  // Jeden wiersz wejścia: wiadomość albo nic (powiadomienia nie dostają odpowiedzi).
  async function wiersz(tekst) {
    let w;
    try { w = JSON.parse(tekst); } catch { return { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'to nie jest JSON' } }; }
    if (!w || typeof w !== 'object' || Array.isArray(w)) return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'jedna wiadomość JSON-RPC na wiersz, bez paczek' } };
    // Każdy wyjątek po drodze to odpowiedź z błędem pod tym samym id, a nie cisza, w której klient czeka bez końca (S132-5).
    let r;
    try { r = await obsluz(w); } catch (e) { r = { jsonrpc: '2.0', id: w.id ?? null, error: { code: -32603, message: zaslon('błąd serwera narzędzi: ' + (e && e.message ? e.message : e)) } }; }
    return w.id === undefined ? null : r;
  }
  return { narzedzia, obsluz, wiersz };
}

// Uruchomienie jako proces: czyta stdin wierszami, pisze odpowiedzi na stdout w kolejności przyjścia.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const serwer = utworzSerwer();
  let bufor = '';
  let kolejka = Promise.resolve();
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (kawalek) => {
    bufor += kawalek;
    let i;
    while ((i = bufor.indexOf('\n')) >= 0) {
      const linia = bufor.slice(0, i).trim();
      bufor = bufor.slice(i + 1);
      if (!linia) continue;
      kolejka = kolejka.then(() => serwer.wiersz(linia)).then((odp) => { if (odp) process.stdout.write(JSON.stringify(odp) + '\n'); }, (e) => { process.stderr.write('błąd serwera: ' + (e && e.message) + '\n'); });
    }
  });
  process.stdin.on('end', () => { kolejka.then(() => process.exit(0)); });
}
