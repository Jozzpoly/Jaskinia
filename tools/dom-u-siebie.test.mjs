// Jaskinia u siebie (tools/dom-u-siebie.mjs): stoi bez sieci, wpuszcza właściciela jednym adresem, a zapisany plik narzędzia
// wchodzi do niej tą samą drogą co po wydaniu. Sprawdzian pyta prawdziwy serwer przez HTTP i kanał na żywo, jak przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { postaw, graZFolderu } from './dom-u-siebie.mjs';

test('dom u siebie: gość czyta, właściciel wchodzi jednym adresem, zapisany plik narzędzia staje się nową wersją, a cofnięcie działa', { timeout: 120000 }, async () => {
  const siecPrzed = globalThis.fetch, nakladka = new Map(), dom = await postaw({ port: 0, katalog: null, siec: false, nakladka });
  try {
    const pytaj = async (sciezka, opcje = {}) => fetch(dom.adres + sciezka, { redirect: 'manual', ...opcje });
    const strona = await pytaj('/jaskinia/');
    assert.equal(strona.status, 200);
    assert.match(strona.headers.get('content-type'), /text\/html/);
    // adres główny to strona z grami dla ludzi, a /start/ prowadzi do Jaskini, tak samo jak pod żywym adresem (public/_redirects)
    { const o = await pytaj('/'), t = await o.text(); assert.equal(o.status, 200); assert.match(t, /<h1>Jaskinia Jozza<\/h1>/); 
      const w = (k) => k.sort().join(' '); assert.equal(w(t.match(/data-tu="([^"]+)"/)[1].split(' ')), w([...t.matchAll(/id="([a-z]+)" data-sposob="tu"/g)].map((m) => m[1])), 'nazwy gier w skrypcie wejścia to te same, co działki'); }
    for (const a of ['/szkice/dla-gosci/', '/gry/']) { const o = await pytaj(a); assert.deepEqual([a, o.status, o.headers.get('location')], [a, 302, '/?gry']); }
    for (const a of ['/start', '/start/', '/warsztat/', '/pracownia/']) { const o = await pytaj(a); assert.deepEqual([a, o.status, o.headers.get('location')], [a, 302, '/jaskinia/']); }
    assert.equal((await pytaj('/_redirects')).status, 404);
    const rola = async (cookie) => (await (await pytaj('/api/srodowisko/opis?czesci=czytasz_jako', { headers: cookie ? { cookie } : {} })).json()).czytasz_jako.rola;
    assert.equal(await rola(), 'zwiedzajacy');

    const wejscie = await pytaj('/__dom/wejdz');
    assert.deepEqual([wejscie.status, wejscie.headers.get('location')], [302, '/jaskinia/']);
    const cookie = wejscie.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    assert.equal(await rola(cookie), 'wlasciciel');

    // każde narzędzie ze spisu stoi w tym domu z kodem swojego pliku
    const spis = JSON.parse(readFileSync(new URL('../public/narzedzia/wydania.json', import.meta.url), 'utf8')).narzedzia;
    assert.deepEqual(dom.narzedzia.narzedzia.map((n) => n.stan), spis.map((w) => (w.nowe ? 'weszla' : 'stoi')));
    const bryla = async () => (await (await pytaj('/api/srodowisko/spis?rodzaj=gosc/1')).json()).rzeczy.find((r) => r.cechy.nazwa === 'Bryła');
    const kod = async () => (await pytaj(`/gosc/${(await bryla()).cechy.kod}?surowy=1`)).text();
    const plik = readFileSync(new URL('../public/narzedzia/bryla/guest.html', import.meta.url), 'utf8');
    assert.equal(await kod(), plik);

    nakladka.set('/narzedzia/bryla/guest.html', plik + '<!-- moja zmiana -->\n');
    assert.equal((await dom.odswiezNarzedzia()).narzedzia.find((n) => n.nazwa === 'Bryła').stan, 'weszla');
    assert.ok((await kod()).endsWith('<!-- moja zmiana -->\n'), 'pod adresem narzędzia działa zapisany plik');
    const rz = await bryla();
    const cofniecie = await (await pytaj('/api/srodowisko/ruch', { method: 'POST', headers: { cookie, origin: dom.adres, 'content-type': 'application/json' }, body: JSON.stringify({ op: 'cofam-bryle-1', co: 'cofnij', rzecz: rz.id, wersja: rz.wersja }) })).json();
    assert.equal(cofniecie.ok, true, JSON.stringify(cofniecie).slice(0, 300));
    assert.equal(await kod(), plik);

    // wpis z polem nowe: narzędzie, którego nikt tu nie położył, zakłada sam dom, a jego wpis zamieniony na rzecz i od nie robi drugiego
    const zSpisem = async (w) => { nakladka.set('/narzedzia/wydania.json', JSON.stringify({ narzedzia: [...spis, w] })); return (await dom.odswiezNarzedzia()).narzedzia.at(-1); };
    const outlinery = async () => (await (await pytaj('/api/srodowisko/spis?rodzaj=gosc/1&odlozone=razem')).json()).rzeczy.filter((r) => r.cechy.nazwa === 'Outliner próbny');
    const nowy = { nazwa: 'Outliner próbny', opis: 'lista', plik: 'outliner-probny/guest.html', kto: 'Astra', co: 'jest' };
    nakladka.set('/narzedzia/outliner-probny/guest.html', '<!doctype html><title>1</title>\n');
    const zalozone = await zSpisem({ ...nowy, nowe: 'outliner-probny' }), [o] = await outlinery();
    assert.deepEqual([zalozone.stan, zalozone.rzecz, o.utworzyl], ['weszla', o.id, 'obserwator']);
    nakladka.set('/narzedzia/outliner-probny/guest.html', '<!doctype html><title>2</title>\n');
    assert.equal((await zSpisem({ ...nowy, rzecz: o.id, od: o.cechy.kod })).stan, 'weszla');
    assert.deepEqual((await outlinery()).map((r) => [r.id, r.numer]), [[o.id, 2]]);

    // kanał na żywo stoi i odpowiada
    const ws = new WebSocket(dom.adres.replace('http', 'ws') + '/api/srodowisko/zywe');
    await new Promise((ok, nie) => { ws.onerror = () => nie(new Error('kanał się nie otworzył')); ws.onopen = () => ws.send('ping'); ws.onmessage = (e) => { if (e.data === 'pong') ok(); }; });
    ws.close();
    // dużą wiadomość przeglądarka dzieli na kilka ramek: „pi” i „ng” to dalej jeden ping
    assert.equal(await new Promise((ok, nie) => {
      const g = connect(Number(new URL(dom.adres).port), '127.0.0.1', () => g.write('GET /api/srodowisko/zywe HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: AAAAAAAAAAAAAAAAAAAAAA==\r\n\r\n')); let t = '', poszlo = false;
      g.on('error', nie); g.on('data', (d) => { t += d.toString('latin1'); if (!poszlo && t.includes('\r\n\r\n')) { poszlo = true; g.write(Buffer.from([0x01, 0x82, 0, 0, 0, 0, 0x70, 0x69])); g.write(Buffer.from([0x80, 0x82, 0, 0, 0, 0, 0x6e, 0x67])); } if (t.endsWith('pong')) { g.destroy(); ok(true); } }); setTimeout(() => { g.destroy(); ok(false); }, 3000);
    }), true, 'wiadomość w kawałkach');
    await assert.rejects(fetch('https://example.com/'), /nie wychodzi do sieci/);
  } finally { await dom.zamknij(); }
  assert.equal(globalThis.fetch, siecPrzed, 'po zamknięciu sieć wraca do poprzedniego stanu');
});

test('gra z folderu: staje w domu próbnym, a zapisany plik jest po chwili nową wersją; odmowa, plik w połowie zapisu i cudza zmiana nie zatrzymują pilnowania', { timeout: 60000 }, async () => {
  const katalog = mkdtempSync(join(tmpdir(), 'dom-gra-')), gra = mkdtempSync(join(tmpdir(), 'gra-')), dom = await postaw({ port: 0, katalog, siec: false }), slowa = [];
  try {
    writeFileSync(join(gra, 'index.html'), '<!doctype html><title>Kulka</title><script type="module">import { ile } from "./kula.js"; ile();</script>'); writeFileSync(join(gra, 'kula.js'), '// Kula\r\nexport const zywy = true;\r\nexport const ile = () => 1;\r\n'); writeFileSync(join(gra, 'notatki.txt'), 'nie idzie');
    const g = await graZFolderu(dom, gra, (t) => slowa.push(t)), H = { headers: { authorization: 'Bearer ' + dom.kluczAgenta } }, stan = async (n = '') => (await fetch(`${dom.adres}/api/srodowisko/moduly?rzecz=${g.rzecz}${n && '&nazwa=' + n}`, H)).json(), az = async (f) => { for (let i = 0; i < 100; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 60)); } return false; };
    assert.deepEqual([g.nazwa, (await stan()).moduly.map((m) => [m.nazwa, m.zywy])], ['Kulka', [['kula.js', true]]]);
    writeFileSync(join(gra, 'kula.js'), '// Kula\nexport const zywy = true;\nexport const ile = () => 2;\n'); assert.ok(await az(async () => (await stan('kula.js')).tekst.includes('=> 2')), 'zapisany plik stoi w domu'); assert.ok(await az(() => slowa.some((t) => /kula\.js \(wchodzi w biegu\)/.test(t))), slowa.join(' | '));
    writeFileSync(join(gra, 'teren.js'), '// Teren\nexport const y = 0;\n'); writeFileSync(join(gra, 'index.html'), '<!doctype html><title>Kulka</title><script type="module">import { ile } from "./kula.js"; import { y } from "./teren.js"; ile(y);</script>');
    assert.ok(await az(async () => { const s = await stan('index.html'); return s.ok && s.tekst.includes('teren.js') && (await stan()).moduly.length === 2; }), 'nowy moduł i strona'); rmSync(join(gra, 'teren.js')); assert.ok(await az(async () => (await stan()).moduly.length === 1), 'zdjęty plik znika z gry');
    const STR = '<!doctype html><title>Kulka</title><script type="module">import { ile } from "./kula.js"; ile();</script>', cudza = (nazwa, zamien) => fetch(dom.adres + '/api/srodowisko/modul', { method: 'POST', headers: { ...H.headers, 'content-type': 'application/json' }, body: JSON.stringify({ rzecz: g.rzecz, nazwa, zamien }) }).then((o) => o.json());
    writeFileSync(join(gra, 'index.html'), '<script type="importmap">{"imports":{}}</script>' + STR); assert.ok(await az(() => slowa.some((t) => /własną mapę importu/.test(t))), 'odmowa domu jest powiedziana: ' + slowa.join(' | '));
    writeFileSync(join(gra, 'kula.js'), ''); await new Promise((r) => setTimeout(r, 400)); assert.equal((await stan()).moduly.length, 1, 'pusty plik to zapis w połowie, nie zdjęcie');
    assert.equal((await cudza('index.html', [{ stare: 'Kulka', nowe: 'Kulka 2' }])).ok, true); writeFileSync(join(gra, 'index.html'), STR + '<!-- po cudzej -->'); writeFileSync(join(gra, 'kula.js'), '// Kula\nexport const zywy = true;\nexport const ile = () => 3;\n');
    assert.ok(await az(async () => (await stan('index.html')).tekst.includes('po cudzej') && (await stan('kula.js')).tekst.includes('=> 3')), 'zapis po cudzej zmianie: ' + slowa.join(' | ')); await g.zamknij();
  } finally { await dom.zamknij(); for (const k of [katalog, gra]) rmSync(k, { recursive: true, force: true }); }
});

test('dom u siebie z siecią: wersje do zagrania stoją od razu, z nazwą i datą, a dom wychodzi tylko po to, co publiczne', { timeout: 120000 }, async () => {
  const prawdziwy = globalThis.fetch, wyszlo = [], nowa = 'a'.repeat(40), stara = 'b'.repeat(40);
  const plik = { estate: { generated: '2026-12-20T08:00:00Z', generated_ts: 1797753600, totals: {}, coverage: {} }, families: [], repos: [{ name: 'JV-Box3D-Web-experiment', private: false, default: 'main', branches: [], empty: true, pages: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/', url: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment' }] };
  globalThis.fetch = async (co, opcje = {}) => {
    const adres = String(co instanceof Request ? co.url : co);
    if (adres.startsWith('http://127.0.0.1')) return prawdziwy(co, opcje);
    const u = new URL(adres);
    wyszlo.push(`${opcje.method || 'GET'} ${u.hostname}`);
    assert.equal(new Headers(opcje.headers).get('authorization'), null, 'żaden klucz nie wychodzi');
    if (adres.endsWith('/library.json')) return Response.json(plik);
    if (u.hostname === 'raw.githubusercontent.com') return Response.json({ schema: 'JV_POINTER', sourceCommit: nowa, history: [stara] });
    if (u.hostname === 'api.github.com') return Response.json([{ commit: { message: 'preview: window at aaaaaaa (miększe zawieszenie)', committer: { date: '2026-12-19T10:00:00Z' } } }]);
    return new Response(null, { status: 200 });
  };
  let dom = null;
  try {
    dom = await postaw({ port: 0, katalog: null });
    const jv = (await (await fetch(dom.adres + '/api/srodowisko/jaskinia')).json()).repos.find((r) => r.name === 'JV-Box3D-Web-experiment');
    assert.deepEqual(jv.wersje.map((v) => [v.commit, v.nazwa, v.kiedy, v.stan]), [[nowa, 'miększe zawieszenie', '2026-12-19T10:00:00Z', 'zywa'], [stara, 'wersja bbbbbbb', undefined, 'zywa']]);
    assert.deepEqual(wyszlo.sort(), ['GET api.github.com', 'GET jozzpoly.github.io', 'GET raw.githubusercontent.com', 'HEAD jozzpoly.github.io', 'HEAD jozzpoly.github.io']);
  } finally { await dom?.zamknij(); globalThis.fetch = prawdziwy; }
});
