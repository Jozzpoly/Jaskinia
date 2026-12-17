// Próba n1: narzędzia Jaskini w ręku agenta. Klient MCP ze skryptu rozmawia przez stdio z serwerem, a serwer przez HTTP
// z Miejscem w pamięci (te same drzwi co w Workerze: obsluzSrodowisko; klucz zamienia na imię ten sprawdzian, jak Worker).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Rdzen } from '../../worker/miejsce.mjs';
import { sqlZNode } from '../../worker/sql-node.mjs';
import { Srodowisko } from '../../worker/srodowisko.mjs';
import { ziarna } from '../../worker/ziarna.mjs';
import { obsluzSrodowisko } from '../../worker/srodowisko-http.mjs';
import { narzedziaZRejestru, rejestr, POMIJANE, utworzSerwer, polaZWejscia } from './serwer.mjs';

const KLUCZ = 'klucz-proby-n1-agent-a-0123456789';
const SERWER = fileURLToPath(new URL('./serwer.mjs', import.meta.url));

async function miejsce() {
  let t = Date.UTC(2026, 11, 5, 23, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const http = createServer(async (zad, odp) => {
    const kawalki = [];
    for await (const k of zad) kawalki.push(k);
    const auth = zad.headers.authorization || '';
    if (auth && auth !== 'Bearer ' + KLUCZ) { odp.writeHead(401, { 'content-type': 'application/json' }); odp.end(JSON.stringify({ ok: false, blad: 'nieznany klucz' })); return; }
    const req = new Request('http://127.0.0.1' + zad.url, { method: zad.method, headers: { 'x-kto': auth ? 'agent-a' : '', 'content-type': zad.headers['content-type'] || 'application/json' }, body: kawalki.length ? Buffer.concat(kawalki) : undefined });
    const o = await obsluzSrodowisko(s, req);
    odp.writeHead(o.status, { 'content-type': o.headers.get('content-type') || 'application/json', 'x-koszt': 'wiersze-czytane=1; wiersze-zapisane=0' });
    odp.end(Buffer.from(await o.arrayBuffer()));
  });
  await new Promise((ok) => http.listen(0, '127.0.0.1', ok));
  return { s, http, adres: 'http://127.0.0.1:' + http.address().port };
}

// Klient MCP: jedna wiadomość na wiersz; odpowiedzi łapane po id; wszystkie wiersze stdout zostają do sprawdzenia.
function klient(env) {
  const p = spawn(process.execPath, [SERWER], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'pipe'] });
  const czeka = new Map(), wiersze = [];
  let bufor = '', n = 0;
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (k) => {
    bufor += k;
    let i;
    while ((i = bufor.indexOf('\n')) >= 0) {
      const l = bufor.slice(0, i); bufor = bufor.slice(i + 1);
      if (!l.trim()) continue;
      wiersze.push(l);
      const w = JSON.parse(l);
      if (czeka.has(w.id)) { czeka.get(w.id)(w); czeka.delete(w.id); }
    }
  });
  const pytaj = (method, params) => new Promise((ok) => { const id = ++n; czeka.set(id, ok); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const powiadom = (method, params) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  const koniec = () => new Promise((ok) => { p.on('exit', ok); p.stdin.end(); });
  return { pytaj, powiadom, koniec, wiersze };
}

test('N1. narzędzia powstają z jednego rejestru czasowników: ruchy, czytanie i opis są, a to, czego się nie wystawia, ma powód', () => {
  const n = narzedziaZRejestru();
  const nazwy = n.map((x) => x.name);
  for (const k of ['jaskinia_poloz', 'jaskinia_odloz', 'jaskinia_przyjmij', 'jaskinia_spis', 'jaskinia_rzecz', 'jaskinia_opis', 'jaskinia_puls', 'jaskinia_widzialem']) assert.ok(nazwy.includes(k), 'brak ' + k);
  // jaskinia_kod jest narzędziem od 10 XII (pole html zamiast ciała-strony): worker/mcp-narzedzia.test.mjs MN4
  for (const k of ['jaskinia_bajty', 'jaskinia_wywoz', 'jaskinia_obejdz', 'jaskinia_zywe', 'jaskinia_ruch-z-okna']) assert.ok(!nazwy.includes(k), 'nie powinno być ' + k);
  assert.ok(nazwy.every((x) => /^[A-Za-z0-9_-]{1,64}$/.test(x)), 'nazwy narzędzi w alfabecie MCP');
  assert.equal(new Set(nazwy).size, nazwy.length, 'nazwy bez powtórzeń');
  const spis = n.find((x) => x.name === 'jaskinia_spis');
  assert.deepEqual(spis.drzwi, { metoda: 'GET', sciezka: '/api/srodowisko/spis' });
  for (const k of ['rodzaj', 'obszar', 'gdzie', 'szukaj', 'odlozone', 'po']) assert.ok(k in spis.inputSchema.properties, 'spis bez parametru ' + k);
  assert.deepEqual(n.find((x) => x.name === 'jaskinia_poloz').drzwi, { metoda: 'POST', sciezka: '/api/srodowisko/ruch', co: 'poloz' });
  for (const k of Object.keys(POMIJANE)) assert.ok(rejestr().some((c) => c.nazwa === k), 'pominięty czasownik ' + k + ' jest w rejestrze (inaczej powód jest martwy)');
});

test('N2. agent przez stdio: przywitanie, lista narzędzi, położenie rzeczy i spis, który ją widzi; koszt w stopce; klucz nigdzie na wyjściu', async () => {
  const { http, adres } = await miejsce();
  const k = klient({ JASKINIA_ADRES: adres, JASKINIA_KLUCZ: KLUCZ });
  try {
    const init = await k.pytaj('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sprawdzian', version: '0' } });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal(init.result.serverInfo.name, 'jaskinia');
    assert.ok(init.result.capabilities.tools);
    k.powiadom('notifications/initialized');
    const lista = await k.pytaj('tools/list', {});
    const nazwy = lista.result.tools.map((t) => t.name);
    assert.ok(nazwy.includes('jaskinia_poloz') && nazwy.includes('jaskinia_czasowniki'));
    const p = await k.pytaj('tools/call', { name: 'jaskinia_poloz', arguments: { rodzaj: 'notatka/1', cechy: { tytul: 'z MCP', tekst: 'ręka agenta w Jaskini' } } });
    assert.equal(p.result.isError, undefined, p.result.content[0].text);
    assert.match(p.result.content[0].text, /"skutek": "polozone"/);
    // od 16 XII stopka jest osobnym kawałkiem wyniku, a pierwszy to sama odpowiedź domu (worker/mcp-narzedzia.test.mjs MN5)
    assert.match(p.result.content[1].text, /op: mcp-/, 'narzędzie nadało op i oddało go w wyniku');
    const s = await k.pytaj('tools/call', { name: 'jaskinia_spis', arguments: { rodzaj: 'notatka/1' } });
    assert.match(s.result.content[0].text, /z MCP/);
    assert.match(s.result.content[1].text, /koszt: wiersze-czytane=1/);
    const zle = await k.pytaj('tools/call', { name: 'jaskinia_nie_ma_takiego', arguments: {} });
    assert.equal(zle.error.code, -32602);
    const cz = await k.pytaj('tools/call', { name: 'jaskinia_czasowniki', arguments: {} });
    // od 10 XII kod gościa jest narzędziem (pole html); pominięte z powodem zostają np. bajty
    assert.match(cz.result.content[0].text, /kod — narzędzie jaskinia_kod/);
    assert.match(cz.result.content[0].text, /bajty — nie tutaj: ciało to surowe bajty pliku/);
  } finally {
    await k.koniec();
    http.close();
  }
  assert.ok(k.wiersze.length >= 6);
  assert.ok(k.wiersze.every((l) => !l.includes(KLUCZ)), 'klucz nie wychodzi na stdout w żadnej wiadomości');
});

test('N3. ten sam op dwa razy to jedna czynność; bez klucza ruch dostaje odmowę, a nieznana wersja protokołu dostaje znaną', async () => {
  const { http, adres } = await miejsce();
  const z = klient({ JASKINIA_ADRES: adres, JASKINIA_KLUCZ: KLUCZ });
  const bez = klient({ JASKINIA_ADRES: adres, JASKINIA_KLUCZ: '' });
  try {
    await z.pytaj('initialize', { protocolVersion: '2025-06-18', capabilities: {} });
    const arg = { op: 'n3-ta-sama-czynnosc', rodzaj: 'notatka/1', cechy: { tytul: 'raz', tekst: 'tylko raz' } };
    await z.pytaj('tools/call', { name: 'jaskinia_poloz', arguments: arg });
    const drugi = await z.pytaj('tools/call', { name: 'jaskinia_poloz', arguments: arg });
    assert.match(drugi.result.content[0].text, /"powtorzone": true/);
    const init = await bez.pytaj('initialize', { protocolVersion: '2099-01-01', capabilities: {} });
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.match(init.result.instructions, /klucz: brak/);
    const r = await bez.pytaj('tools/call', { name: 'jaskinia_poloz', arguments: { rodzaj: 'notatka/1', cechy: { tytul: 'x' } } });
    assert.equal(r.result.isError, true, r.result.content[0].text);
  } finally {
    await z.koniec(); await bez.koniec();
    http.close();
  }
});

// --- poprawki po drugiej linii Carbona (S132-2..5), 7 XII 2026 -------------------------------------------------------------

test('N4. narzędzia zapisu wypisują swoje pola z rejestru (S132-2: klienci ze ścisłym schematem wycinają resztę)', () => {
  const n = Object.fromEntries(narzedziaZRejestru().map((x) => [x.name, x.inputSchema]));
  assert.deepEqual(Object.keys(n.jaskinia_poloz.properties).sort(), ['cechy', 'gest', 'obszar', 'op', 'powod', 'rodzaj', 'rzecz', 'wersja', 'zmiany']);
  assert.equal(n.jaskinia_poloz.required, undefined, 'łatka (rzecz, wersja, zmiany) przechodzi ścisły schemat');
  assert.equal(n.jaskinia_poloz.properties.cechy.type, 'object');
  assert.deepEqual(n.jaskinia_poloz.properties.wersja.type, ['integer', 'string']);
  assert.deepEqual(n.jaskinia_odloz.required, ['rzecz', 'wersja']);
  assert.equal(n['jaskinia_cofnij-gest'].properties.cofany.description, 'znak gestu');
  assert.equal(n.jaskinia_cofnij.properties.publikuj.type, 'boolean');
  assert.deepEqual(polaZWejscia('{op, co:"x", a, b?: <opis b>}'), [{ nazwa: 'op', wymagane: true }, { nazwa: 'a', wymagane: true }, { nazwa: 'b', wymagane: false, opis: 'opis b' }]);
});

const TAJNY = 'tajny-klucz-agenta-do-sprawdzianu-0123456789';
const wolaj = async (srv, name = 'jaskinia_opis', args = {}) => (await srv.obsluz({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } }));

test('N5. klucz w odpowiedzi jest zasłaniany przed ucięciem, więc granica 20 000 znaków nie zostawia jego początku (S132-3)', async () => {
  for (const przesun of [5, 15, 25]) {
    // klucz przecina granicę ucięcia
    const tekst = 'x'.repeat(20000 - przesun) + TAJNY + 'y'.repeat(50);
    const srv = utworzSerwer({ adres: 'https://jaskinia.przyklad.test', klucz: TAJNY, fetchFn: async () => new Response(tekst, { status: 200 }) });
    const o = await wolaj(srv);
    const wynik = o.result.content[0].text;
    assert.ok(!wynik.includes(TAJNY.slice(0, 8)), 'żaden początek klucza nie wychodzi (przesunięcie ' + przesun + ')');
  }
});

test('N6. za przekierowaniem z kluczem się nie idzie, a każde wywołanie ma limit czasu (S132-4)', async () => {
  let init = null, ile = 0;
  const srv = utworzSerwer({ adres: 'https://jaskinia.przyklad.test', klucz: TAJNY, fetchFn: async (_u, i) => { init = i; ile++; return new Response('', { status: 302, headers: { location: 'https://obcy.przyklad.test/' } }); } });
  const o = await wolaj(srv);
  assert.equal(init.redirect, 'manual');
  assert.ok(init.signal, 'limit czasu');
  assert.equal(ile, 1, 'jedno wywołanie, bez pójścia za przekierowaniem');
  assert.equal(o.result.isError, true);
  assert.match(o.result.content[0].text, /przekierowaniem \(HTTP 302 pod https:\/\/obcy/);
  assert.ok(!o.result.content[0].text.includes(TAJNY));
});

test('N7. zły adres i wyjątek po drodze dają odpowiedź z błędem pod tym samym id, a nie ciszę (S132-5)', async () => {
  const zly = utworzSerwer({ adres: '127.0.0.1:8787', klucz: TAJNY, fetchFn: async () => { throw new Error('nie powinno pytać'); } });
  const o = JSON.parse(JSON.stringify(await zly.wiersz(JSON.stringify({ jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'jaskinia_opis', arguments: {} } }))));
  assert.equal(o.id, 11);
  assert.equal(o.result.isError, true);
  assert.match(o.result.content[0].text, /JASKINIA_ADRES/);
  // wyjątek z samego środka obsługi (zepsuty fetch, który rzuca czymś dziwnym) też ma odpowiedź pod id
  const dziwny = utworzSerwer({ adres: 'https://jaskinia.przyklad.test', klucz: TAJNY, fetchFn: async () => ({ status: 200, headers: { get: () => { throw new Error('zepsute nagłówki ' + TAJNY); } }, text: async () => '{}' }) });
  const d = await dziwny.wiersz(JSON.stringify({ jsonrpc: '2.0', id: 12, method: 'tools/call', params: { name: 'jaskinia_opis', arguments: {} } }));
  assert.equal(d.id, 12);
  assert.ok(d.error || (d.result && d.result.isError), JSON.stringify(d));
  assert.ok(!JSON.stringify(d).includes(TAJNY), 'klucz zasłonięty także w błędzie serwera');
});

test('N8. klucz nie idzie otwartym tekstem poza ten komputer: http do obcego hosta to odmowa przed wysłaniem (uwaga Fable)', async () => {
  let pytal = 0;
  const f = async () => { pytal++; return new Response('{}', { status: 200 }); };
  const obcy = utworzSerwer({ adres: 'http://jaskinia.przyklad.test', klucz: TAJNY, fetchFn: f });
  const o = await wolaj(obcy);
  assert.equal(o.result.isError, true);
  assert.match(o.result.content[0].text, /użyj https/);
  assert.equal(pytal, 0, 'nic nie wysłane');
  for (const adres of ['http://127.0.0.1:8787', 'http://localhost:8787', 'http://jaskinia.localhost:8787', 'https://jaskinia.przyklad.test']) {
    const s = utworzSerwer({ adres, klucz: TAJNY, fetchFn: f });
    assert.notEqual((await wolaj(s)).result.isError, true, adres);
  }
  // bez klucza (zwiedzający) http do obcego hosta wolno: nie ma czego chronić
  assert.notEqual((await wolaj(utworzSerwer({ adres: 'http://jaskinia.przyklad.test', klucz: '', fetchFn: f }))).result.isError, true);
});
