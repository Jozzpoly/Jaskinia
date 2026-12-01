// Pierwsze wejście (ostatni odcinek, 1 XII 2026): wartości ze strony /pierwsze-wejscie/ otwierają prawdziwy kod
// Workera (worker/klucze.mjs), a sama strona nie może niczego wysłać.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wartosci } from '../public/pierwsze-wejscie/klucz.mjs';
import { wczytajKlucze, ktoTo } from './klucze.mjs';

test('PW1. wartości ze strony otwierają Miejsce: KLUCZE czyta się bez błędu, a klucz z punktu 1 przedstawia się jako jozz', async () => {
  const w = await wartosci();
  assert.match(w.klucz, /^[A-Za-z0-9_-]{43}$/, 'klucz: 256 bitów w base64url, bez spacji');
  const k = wczytajKlucze({ KLUCZE: w.klucze });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.deepEqual(k.wpisy.map(([imie]) => imie), ['jozz']);
  const kto = await ktoTo(new Request('https://x.test/api/srodowisko/opis', { headers: { authorization: 'Bearer ' + w.klucz } }), { KLUCZE: w.klucze });
  assert.deepEqual([kto.ok, kto.kto], [true, 'jozz']);
  const obcy = await ktoTo(new Request('https://x.test/', { headers: { authorization: 'Bearer ' + w.sekret } }), { KLUCZE: w.klucze });
  assert.equal(obcy.status, 401, 'sekret sesji nie jest kluczem');
  assert.ok(w.sekret.length >= 16 && !w.sekret.startsWith('podglad-'), 'sekret sesji spełnia warunki drzwi poza podglądem');
  assert.ok(!w.klucze.includes(w.klucz), 'w ustawieniu KLUCZE stoi skrót, nie klucz');
});

test('PW2. każde wejście losuje nowe wartości', async () => {
  const a = await wartosci(), b = await wartosci();
  assert.notEqual(a.klucz, b.klucz);
  assert.notEqual(a.sekret, b.sekret);
});

test('PW3. strona nie może niczego wysłać: polityka bez połączeń, bez formularzy i bez obcych skryptów', async () => {
  const html = await readFile(new URL('../public/pierwsze-wejscie/index.html', import.meta.url), 'utf8');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  for (const k of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "script-src 'self'"]) assert.ok(csp.includes(k), 'w polityce brakuje: ' + k);
  const js = await readFile(new URL('../public/pierwsze-wejscie/klucz.mjs', import.meta.url), 'utf8');
  for (const zakazane of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage']) assert.ok(!js.includes(zakazane), 'strona używa: ' + zakazane);
});

test('PW4. po ataku Opusa czatu: wartości stoją zakryte, kopiowanie i czyszczenie schowka są, a strony nie da się osadzić w cudzej ramce', async () => {
  const html = await readFile(new URL('../public/pierwsze-wejscie/index.html', import.meta.url), 'utf8');
  for (const id of ['klucz', 'klucze', 'sekret']) assert.ok(html.includes(`data-pokaz="${id}"`), 'brak guzika pokaż przy ' + id);
  assert.ok(html.includes('id="wyczysc"'), 'brak guzika czyszczenia schowka');
  const js = await readFile(new URL('../public/pierwsze-wejscie/klucz.mjs', import.meta.url), 'utf8');
  assert.match(js, /odkryte\.has\(id\) \? w\[id\] : ZAKRYTE/, 'wartość trafia na ekran tylko po odkryciu');
  const naglowki = await readFile(new URL('../public/_headers', import.meta.url), 'utf8');
  assert.match(naglowki, /\/pierwsze-wejscie\/\*\s+Content-Security-Policy: frame-ancestors 'none'/);
});
