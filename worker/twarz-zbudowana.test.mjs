// Strona pod /jaskinia/ jest złożona z bieżących źródeł w twarz/ (Opus czatu, 8 XII 2026). Bez tego poprawka w twarz/
// mogłaby wejść do main bez przebudowy i żywa strona dalej pokazywałaby starą wersję. Przebudowa:
//   node tools/twarz-zbuduj.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zbuduj } from '../tools/twarz-zbuduj.mjs';
import { ADRES_PLIKU, SPIS_REPO, ADRES_DOMU } from '../twarz/dane-starej.mjs';

// Strona prosi o dane i kod okien już w <head>; przeglądarka użyje tego, co ściągnęła, tylko gdy ladowanie.mjs poprosi
// potem o dokładnie te same adresy. Inny adres = dwa ściągnięcia (plik faktów 428 KB, spis Miejsca liczony w bazie).
test('<head> /jaskinia/ ściąga wcześniej dokładnie to, o co prosi ladowanie.mjs', () => {
  const { 'index.html': html, 'ladowanie.mjs': lad } = zbuduj();
  const glowa = html.slice(0, html.indexOf('</head>'));
  // od 8 XII wieczorem pierwszy jest dokument z domu; plik starej i spis to zapas po 503 (bez preloadu: 428 KB na darmo)
  assert.ok(glowa.includes(`<link rel="preload" as="fetch" crossorigin href="${ADRES_DOMU}">`), 'dokument z domu');
  assert.ok(!glowa.includes(ADRES_PLIKU) && !glowa.includes(SPIS_REPO), 'zapasu nie ściąga się na zapas');
  assert.match(lad, /pobierz\(ADRES_DOMU, \d+\)/, 'ladowanie.mjs prosi o ten sam adres domu');
  assert.ok(glowa.includes('<link rel="modulepreload" href="./dane-starej.mjs">'), 'moduł danych');
  // bez tego strona jest pusta: na Windows (CRLF w źródłach) zamiana znacznika /*APP*/ po cichu nie trafiała (8 XII)
  assert.ok(html.includes('<script type="module" src="./ladowanie.mjs"></script>'), 'strona uruchamia ladowanie.mjs');
  assert.ok(glowa.includes('<link rel="preload" as="script" href="./jaskinia.js">'), 'kod okien pod tym samym adresem');
  // ladowanie.mjs prosi o te same adresy: plik i spis z dane-starej.mjs, skrypt bez dopisków
  assert.match(lad, /import \{ ADRES_PLIKU, SPIS_REPO, (ADRES_DOMU, )?zlozDane(, [A-Za-z]+)* \} from '\.\/dane-starej\.mjs'/);
  assert.match(lad, /pobierz\(ADRES_PLIKU, \d+\), pobierz\(SPIS_REPO, \d+\)/);
  // cały adres, nie './jaskinia.js': na /jaskinia/ to ten sam plik co w preload, a po zmianie paska na /rzecz/… moduły dalej trafiają tam, gdzie leżą
  assert.ok(lad.includes("s.src = new URL('./jaskinia.js', location.href).href;"), 'skrypt');
  assert.match(lad, /fetch\(adres, \{ signal: c\.signal \}\)/, 'zwykły fetch: tryb i poświadczenia jak w preload z crossorigin');
});

test('karta przeglądarki ma znak domu: strona go podaje, plik istnieje, a pozostałe strony dostają go przez /favicon.ico', () => {
  const { 'index.html': html } = zbuduj();
  assert.ok(html.slice(0, html.indexOf('</head>')).includes('<link rel="icon" type="image/svg+xml" href="/znak.svg">'));
  assert.match(readFileSync(new URL('../public/znak.svg', import.meta.url), 'utf8'), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 32 32">/);
  assert.match(readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8'), /^\/favicon\.ico\s+\/znak\.svg\s+302\r?$/m);
});

test('public/jaskinia/ odpowiada źródłom w twarz/ (node tools/twarz-zbuduj.mjs)', () => {
  for (const [nazwa, tresc] of Object.entries(zbuduj())) {
    const jest = readFileSync(new URL('../public/jaskinia/' + nazwa, import.meta.url), 'utf8');
    assert.ok(jest === tresc, `public/jaskinia/${nazwa} nie odpowiada źródłom w twarz/: uruchom node tools/twarz-zbuduj.mjs`);
  }
});

// 17 XII 2026: stempel z czasem budowy w jednej linii zderzał każde dwie gałęzie ruszające twarz (41 z 195 scaleń od 8 XII, 30
// tylko o niego). Chwilę wydania mówi dom nagłówkiem x-wdrozenie, a strona bierze ją stamtąd.
test('zbudowana twarz nie niesie czasu budowy: te same źródła dają te same bajty, a chwilę wydania mówi dom', () => {
  const a = zbuduj(), b = zbuduj();
  assert.deepEqual(Object.keys(a), Object.keys(b));
  for (const n of Object.keys(a)) assert.ok(a[n] === b[n], n);
  assert.match(a['index.html'], /<html lang="pl" data-build="[^ "]+">/, 'sama wersja, bez czasu');
  const linia = a['jaskinia.js'].split('\n').find((l) => l.startsWith('const JASK_BUILD = '));
  assert.deepEqual(Object.keys(JSON.parse(linia.slice('const JASK_BUILD = '.length, -1))), ['v', 'host'], linia);
  assert.ok(a['ladowanie.mjs'].includes("window.__JASK_WDROZENIE ??= odp.headers.get('x-wdrozenie') || undefined;"), 'strona bierze chwilę wydania z odpowiedzi domu');
  // prawdziwy kawałek 00-base.js: z nagłówka domu robi czas w UTC, bez domu zostaje pusty (builtShort mówi wtedy „?”)
  const zrodlo = readFileSync(new URL('../twarz/jaskinia/00-base.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const od = zrodlo.indexOf('const BUILD = '), kawalek = zrodlo.slice(od, zrodlo.indexOf('const VER = ', od));
  const wydane = (naglowek) => new Function('window', 'JASK_BUILD', kawalek + 'return BUILD;')({ __JASK_WDROZENIE: naglowek }, { v: '8.0', host: 'web' });
  assert.deepEqual(wydane('327c8e81 2026-12-16T19:22:41.123Z'), { built: '2026-12-16T19:22Z', v: '8.0', host: 'web' });
  assert.equal(wydane(undefined).built, '');
  assert.equal(wydane('327c8e81').built, '');
});
