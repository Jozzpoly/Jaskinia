import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';
import { zdrowie, dom, DOM_ZRODLO, wstawOdnosnik } from './trasy.mjs';

const SEKRET = 'wartosc-sekretu-testowa-7f3a';

test('zdrowie mówi tylko tak albo nie i nigdy nie pokazuje wartości sekretu', async () => {
  const env = { GITHUB_DANE_TOKEN: SEKRET, POLICY_AUD: 'aud', TEAM_DOMAIN: 'zespol.cloudflareaccess.com' };
  const req = new Request('https://jaskinia.example.workers.dev/api/zdrowie', {
    headers: { 'cf-access-jwt-assertion': 'x.y.z' },
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const tekst = await res.text();
  assert.ok(!tekst.includes(SEKRET), 'wartość sekretu wyciekła');
  assert.ok(!tekst.includes('zespol.cloudflareaccess.com'), 'wartość zmiennej wyciekła');
  assert.deepEqual(JSON.parse(tekst), {
    jaskinia: 'adres właściciela', wersja: null, access: true, zmienneAccess: true, sekretDanych: true, pamiecFaktow: false,
    // krok 1 rdzenia (15 XI 2026): bez wiązania i bez kluczy zdrowie mówi „nie”, a nie milczy
    miejsce: false, klucze: false, podglad: false,
  });
});

test('zdrowie mówi, czym jest adres i która wersja tam stoi, zamiast stałych napisów sprzed 10 XI', () => {
  const env = { PODGLAD: 'tak', WERSJA_KODU: { id: '6f1c0a2e-0000-4000-8000-000000000001', tag: '', timestamp: '2026-12-01T21:40:00.000Z' } };
  const wynik = zdrowie(new Request('https://galaz-jaskinia.example.workers.dev/api/zdrowie'), env);
  assert.equal(wynik.jaskinia, 'podgląd gałęzi');
  assert.deepEqual(wynik.wersja, { id: '6f1c0a2e-0000-4000-8000-000000000001', tag: null, wgrana: '2026-12-01T21:40:00.000Z' });
  const tekst = JSON.stringify(zdrowie(new Request('https://x.dev/api/zdrowie'), {}));
  for (const stary of ['pusty podgląd', 'szkielet-1']) assert.ok(!tekst.includes(stary), 'zdrowie znowu mówi stałym napisem: ' + stary);
});

test('bez konfiguracji zdrowie mówi wprost, czego brakuje', () => {
  const wynik = zdrowie(new Request('https://x.dev/api/zdrowie'), {});
  assert.equal(wynik.access, false);
  assert.equal(wynik.zmienneAccess, false);
  assert.equal(wynik.sekretDanych, false);
});

test('inne ścieżki API dają 404, a reszta idzie do plików statycznych', async () => {
  const brak = await worker.fetch(new Request('https://x.dev/api/cos'), {});
  assert.equal(brak.status, 404);
  const zly = await worker.fetch(new Request('https://x.dev/api/zdrowie', { method: 'POST' }), {});
  assert.equal(zly.status, 405);
  let doPlikow = null;
  const env = { ASSETS: { fetch: (r) => { doPlikow = new URL(r.url).pathname; return new Response('plik'); } } };
  const res = await worker.fetch(new Request('https://x.dev/nie-ma-takiego.html'), env);
  assert.equal(await res.text(), 'plik');
  assert.equal(doPlikow, '/nie-ma-takiego.html');
});

test('/dom/ podaje dzisiejszy Dom z GitHub Pages pod adresem Workera, i tylko jego pliki', async () => {
  const pytane = [];
  const fakeFetch = async (u) => { pytane.push(u); return new Response('<title>Jaskinia</title>', { headers: { 'content-type': 'text/html; charset=utf-8' } }); };
  const res = await dom(new URL('https://jaskinia.example.workers.dev/dom/'), {}, fakeFetch);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '<title>Jaskinia</title>');
  assert.equal(pytane[0], DOM_ZRODLO);
  assert.equal(res.headers.get('x-jaskinia-zrodlo'), DOM_ZRODLO);
  await dom(new URL('https://x.dev/dom/status.json'), {}, fakeFetch);
  assert.equal(pytane[1], DOM_ZRODLO + 'status.json');
  const obcy = await dom(new URL('https://x.dev/dom/../../innej-strony'), {}, fakeFetch);
  assert.equal(obcy.status, 404);
  const inny = await dom(new URL('https://x.dev/dom/dane/library.json'), {}, fakeFetch);
  assert.equal(inny.status, 404, 'tylko strona i status.json, żadnego otwartego pośrednika');
  assert.equal(pytane.length, 2);
});

test('strona Domu dostaje jeden odnośnik do paska, a status.json zostaje nietknięty', async () => {
  const strona = '<html><body><header>Jaskinia</header></body></html>';
  const fakeFetch = async (u) => (u.endsWith('status.json')
    ? new Response('{"schema":"x"}', { headers: { 'content-type': 'application/json' } })
    : new Response(strona, { headers: { 'content-type': 'text/html; charset=utf-8' } }));

  const res = await dom(new URL('https://x.dev/dom/'), {}, fakeFetch);
  const html = await res.text();
  assert.ok(html.includes('href="/do-obejrzenia/"'), 'z Domu ma być jedno kliknięcie do paska');
  assert.ok(html.includes('<header>Jaskinia</header>'), 'strona Domu zostaje taka, jaka była');
  assert.ok(html.indexOf('jaskinia-do-obejrzenia') < html.indexOf('</body>'), 'odnośnik wchodzi przed </body>');

  const st = await dom(new URL('https://x.dev/dom/status.json'), {}, fakeFetch);
  assert.equal(await st.text(), '{"schema":"x"}', 'do danych nic nie dopisujemy');

  // Dwa przejścia nie dokładają drugiego odnośnika, a strona bez </body> wraca bez zmian.
  assert.equal(wstawOdnosnik(wstawOdnosnik(strona)), wstawOdnosnik(strona));
  assert.equal(wstawOdnosnik('<p>bez body</p>'), '<p>bez body</p>');
});

test('/dom bez ukośnika przekierowuje, a gdy Pages nie odpowiada, Worker mówi to wprost', async () => {
  const r = await worker.fetch(new Request('https://x.dev/dom'), {});
  assert.equal(r.status, 301);
  assert.equal(r.headers.get('location'), 'https://x.dev/dom/');
  const pada = await dom(new URL('https://x.dev/dom/'), {}, async () => new Response('', { status: 404 }));
  assert.equal(pada.status, 502);
  assert.equal((await pada.json()).status, 404);
  const siec = await dom(new URL('https://x.dev/dom/'), {}, async () => { throw new Error('brak sieci'); });
  assert.equal(siec.status, 502);
});

// 25 XII 2026, 0:20–1:00: dobowa pula darmowego planu się skończyła i Jozz widział „error code: 1101”
test('dom bez swojej bazy mówi, która pula się skończyła i do kiedy odpoczywa; przy innym błędzie nie wynosi jego treści', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 24, 23, 20) });
  const milczy = (blad) => ({ MIEJSCE: { idFromName: () => 'x', get: () => ({ fetch: async () => { throw new Error(blad); } }) } }), pula = milczy('Exceeded allowed duration in Durable Objects free tier.');
  const r = await worker.fetch(new Request('https://dom.test/api/srodowisko/spis'), pula), d = await r.json(); assert.deepEqual([r.status, r.headers.get('x-dom-milczy'), d.ok, d.pula], [503, 'duration', false, 'duration']); assert.match(d.blad, /odpoczywa do (0?1|0?2):00: .*czuwa/);
  assert.ok(Number(r.headers.get('retry-after')) <= 86400 && Date.parse(d.wraca) % 86400000 === 0, 'wraca o północy UTC');
  const s = await worker.fetch(new Request('https://dom.test/rzecz/cos-1jwahfvwh9hanxymxwjs3412vg', { headers: { accept: 'text/html' } }), pula), h = await s.text(); assert.deepEqual([s.status, s.headers.get('content-type')], [503, 'text/html; charset=utf-8']); assert.match(h, /Jaskinia odpoczywa do/); assert.match(h, /href="\/jaskinia\/"/);
  const w = await (await worker.fetch(new Request('https://dom.test/api/srodowisko/spis'), milczy('Exceeded allowed rows read or written in Durable Objects free tier.'))).json(); assert.match(w.blad, /pula wierszy bazy, czytanych albo zapisywanych/, 'tak brzmiało to 25 XII'); assert.equal(w.pula, 'rows read or written');
  const z = await worker.fetch(new Request('https://dom.test/api/srodowisko/spis'), milczy('klucz-tajny-123')), tx = await z.text(); assert.equal(z.status, 500); assert.ok(!tx.includes('klucz-tajny-123')); assert.match(tx, /potknął/);
  // pula odnowiła się o północy UTC, a baza odmawiała jeszcze przez cztery minuty: nie wysyłaj nikogo na jutro
  t.mock.timers.setTime(Date.UTC(2026, 11, 25, 0, 3)); const zr = await worker.fetch(new Request('https://dom.test/api/srodowisko/spis'), pula), dz = await zr.json(); assert.ok(Number(zr.headers.get('retry-after')) <= 300); assert.match(dz.blad, /zaraz wróci/); assert.match(await (await worker.fetch(new Request('https://dom.test/rzecz/cos-1jwahfvwh9hanxymxwjs3412vg', { headers: { accept: 'text/html' } }), pula)).text(), /zaraz wróci/);
});
