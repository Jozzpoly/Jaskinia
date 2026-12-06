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
import { narzedziaZRejestru, rejestr, POMIJANE } from './serwer.mjs';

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
  for (const k of ['jaskinia_kod', 'jaskinia_bajty', 'jaskinia_wywoz', 'jaskinia_obejdz', 'jaskinia_zywe', 'jaskinia_ruch-z-okna']) assert.ok(!nazwy.includes(k), 'nie powinno być ' + k);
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
    assert.match(p.result.content[0].text, /op: mcp-/, 'narzędzie nadało op i oddało go w wyniku');
    const s = await k.pytaj('tools/call', { name: 'jaskinia_spis', arguments: { rodzaj: 'notatka/1' } });
    assert.match(s.result.content[0].text, /z MCP/);
    assert.match(s.result.content[0].text, /koszt: wiersze-czytane=1/);
    const zle = await k.pytaj('tools/call', { name: 'jaskinia_nie_ma_takiego', arguments: {} });
    assert.equal(zle.error.code, -32602);
    const cz = await k.pytaj('tools/call', { name: 'jaskinia_czasowniki', arguments: {} });
    assert.match(cz.result.content[0].text, /kod — nie tutaj: ciało to strona HTML/);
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
