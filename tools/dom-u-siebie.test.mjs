// Jaskinia u siebie (tools/dom-u-siebie.mjs): stoi bez sieci, wpuszcza właściciela jednym adresem, a zapisany plik narzędzia
// wchodzi do niej tą samą drogą co po wydaniu. Sprawdzian pyta prawdziwy serwer przez HTTP i kanał na żywo, jak przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { postaw } from './dom-u-siebie.mjs';

test('dom u siebie: gość czyta, właściciel wchodzi jednym adresem, zapisany plik narzędzia staje się nową wersją, a cofnięcie działa', { timeout: 120000 }, async () => {
  const siecPrzed = globalThis.fetch, nakladka = new Map(), dom = await postaw({ port: 0, katalog: null, siec: false, nakladka });
  try {
    const pytaj = async (sciezka, opcje = {}) => fetch(dom.adres + sciezka, { redirect: 'manual', ...opcje });
    const strona = await pytaj('/jaskinia/');
    assert.equal(strona.status, 200);
    assert.match(strona.headers.get('content-type'), /text\/html/);
    const rola = async (cookie) => (await (await pytaj('/api/srodowisko/opis?czesci=czytasz_jako', { headers: cookie ? { cookie } : {} })).json()).czytasz_jako.rola;
    assert.equal(await rola(), 'zwiedzajacy');

    const wejscie = await pytaj('/__dom/wejdz');
    assert.deepEqual([wejscie.status, wejscie.headers.get('location')], [302, '/jaskinia/']);
    const cookie = wejscie.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    assert.equal(await rola(cookie), 'wlasciciel');

    // każde narzędzie ze spisu stoi w tym domu z kodem swojego pliku
    const spis = JSON.parse(readFileSync(new URL('../public/narzedzia/wydania.json', import.meta.url), 'utf8')).narzedzia;
    assert.deepEqual(dom.narzedzia.narzedzia.map((n) => n.stan), spis.map(() => 'stoi'));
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

    // kanał na żywo stoi i odpowiada
    const ws = new WebSocket(dom.adres.replace('http', 'ws') + '/api/srodowisko/zywe');
    await new Promise((ok, nie) => { ws.onerror = () => nie(new Error('kanał się nie otworzył')); ws.onopen = () => ws.send('ping'); ws.onmessage = (e) => { if (e.data === 'pong') ok(); }; });
    ws.close();
    await assert.rejects(fetch('https://example.com/'), /nie wychodzi do sieci/);
  } finally { await dom.zamknij(); }
  assert.equal(globalThis.fetch, siecPrzed, 'po zamknięciu sieć wraca do poprzedniego stanu');
});
