// Pierwsze wejście (1–2 XII 2026): hasło właściciela powstaje w jego przeglądarce, a linijka dla agenta (odcisk hasła)
// otwiera prawdziwy kod Workera (worker/klucze.mjs). Właściciel nie wchodzi do Cloudflare (AGENTS.md, zasada 8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wartosci } from '../public/pierwsze-wejscie/klucz.mjs';
import { wczytajKlucze, ktoTo } from './klucze.mjs';

test('PW1. linijka dla agenta otwiera Miejsce: KLUCZE czyta się bez błędu, a hasło z punktu 2 przedstawia się jako jozz', async () => {
  const w = await wartosci();
  assert.match(w.klucz, /^[A-Za-z0-9_-]{43}$/, 'hasło: 256 bitów w base64url, bez spacji');
  const k = wczytajKlucze({ KLUCZE: w.klucze });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.deepEqual(k.wpisy.map(([imie]) => imie), ['jozz']);
  const kto = await ktoTo(new Request('https://x.test/', { headers: { authorization: 'Bearer ' + w.klucz } }), { KLUCZE: w.klucze });
  assert.deepEqual([kto.ok, kto.kto], [true, 'jozz']);
  const obcy = await ktoTo(new Request('https://x.test/', { headers: { authorization: 'Bearer ' + 'x'.repeat(43) } }), { KLUCZE: w.klucze });
  assert.equal(obcy.status, 401, 'inne hasło nie wchodzi');
  assert.ok(!w.klucze.includes(w.klucz), 'w linijce dla agenta stoi odcisk, nie hasło');
});

test('PW2. każde wejście losuje nowe hasło', async () => {
  const a = await wartosci(), b = await wartosci();
  assert.notEqual(a.klucz, b.klucz);
  assert.notEqual(a.klucze, b.klucze);
});

test('PW3. strona nie może niczego wysłać: polityka bez połączeń, bez formularzy i bez obcych skryptów', async () => {
  const html = await readFile(new URL('../public/pierwsze-wejscie/index.html', import.meta.url), 'utf8');
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)[1];
  for (const k of ["default-src 'none'", "connect-src 'none'", "form-action 'none'", "script-src 'self'"]) assert.ok(csp.includes(k), 'w polityce brakuje: ' + k);
  const js = await readFile(new URL('../public/pierwsze-wejscie/klucz.mjs', import.meta.url), 'utf8');
  for (const zakazane of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'localStorage', 'sessionStorage']) assert.ok(!js.includes(zakazane), 'strona używa: ' + zakazane);
});

test('PW4. hasło stoi zakryte, schowek da się wyczyścić, strony nie da się osadzić, a właściciel nie dostaje roboty w Cloudflare', async () => {
  const html = await readFile(new URL('../public/pierwsze-wejscie/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-pokaz="klucz"'), 'brak guzika pokaż przy haśle');
  assert.ok(html.includes('id="wyczysc"'), 'brak guzika czyszczenia schowka');
  assert.ok(!/Variables and Secrets|SEKRET_SESJI|dash\.cloudflare/.test(html), 'strona znowu każe właścicielowi coś robić w Cloudflare');
  const js = await readFile(new URL('../public/pierwsze-wejscie/klucz.mjs', import.meta.url), 'utf8');
  assert.match(js, /w && odkryte \? w\.klucz : ZAKRYTE/, 'hasło trafia na ekran tylko po odkryciu');
  const naglowki = await readFile(new URL('../public/_headers', import.meta.url), 'utf8');
  assert.match(naglowki, /\/pierwsze-wejscie\/\*\s+Content-Security-Policy: frame-ancestors 'none'/);
});

test('PW5. jego adres ma odcisk jego hasła: KLUCZE w ustawieniach produkcji czyta się bez błędu, z jednym wpisem jozz', async () => {
  const tekst = await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const cfg = JSON.parse(tekst.replace(/^\s*\/\/.*$/gm, ''));
  const k = wczytajKlucze({ KLUCZE: cfg.vars.KLUCZE });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.deepEqual(k.wpisy.map(([imie]) => imie), ['jozz']);
  const jego = k.wpisy[0][1];
  assert.ok(!String(cfg.previews.vars.KLUCZE || '').includes(jego), 'podglądy mają własne klucze próbne, nie odcisk jego hasła');
});

test('PW6. linijka dla agenta stoi przed hasłem, żeby w schowku nie leżało hasło, kiedy wkleja coś w czacie (uwaga U1 Opusa czatu pod #117); zdania nie obiecują więcej, niż strona robi (U2, U3)', async () => {
  const html = await readFile(new URL('../public/pierwsze-wejscie/index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('id="klucze"') < html.indexOf('id="klucz"'), 'linijka dla agenta (klucze) ma być przed hasłem (klucz)');
  assert.ok(!/notatce na telefonie/.test(html), 'przykład z notatką na telefonie zniknął: notatka to nie menedżer haseł');
  assert.ok(!/nie ma do tego pozwolenia/.test(html), 'zdanie mówi o połączeniach, nie o każdym wysłaniu');
});
