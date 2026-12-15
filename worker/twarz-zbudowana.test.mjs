// Strona pod /jaskinia/ jest złożona z bieżących źródeł w twarz/ (Opus czatu, 8 XII 2026). Bez tego poprawka w twarz/
// mogłaby wejść do main bez przebudowy i żywa strona dalej pokazywałaby starą wersję. Przebudowa:
//   node tools/twarz-zbuduj.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { zbuduj } from '../tools/twarz-zbuduj.mjs';
import { ADRES_PLIKU, SPIS_REPO, ADRES_DOMU } from '../twarz/dane-starej.mjs';

// Strona prosi o dane i kod okien już w <head>; przeglądarka użyje tego, co ściągnęła, tylko gdy ladowanie.mjs poprosi
// potem o dokładnie te same adresy. Inny adres = dwa ściągnięcia (plik faktów 428 KB, spis Miejsca liczony w bazie).
test('<head> /jaskinia/ ściąga wcześniej dokładnie to, o co prosi ladowanie.mjs', () => {
  const { 'index.html': html, 'ladowanie.mjs': lad } = zbuduj({ zbudowana: '2026-12-08T13:15Z' });
  const glowa = html.slice(0, html.indexOf('</head>'));
  const build = (html.match(/data-build="([^"]+)"/) || [])[1];
  assert.ok(build && build.endsWith(' 2026-12-08T13:15Z'), 'data-build: wersja i czas budowy');
  // od 8 XII wieczorem pierwszy jest dokument z domu; plik starej i spis to zapas po 503 (bez preloadu: 428 KB na darmo)
  assert.ok(glowa.includes(`<link rel="preload" as="fetch" crossorigin href="${ADRES_DOMU}">`), 'dokument z domu');
  assert.ok(!glowa.includes(ADRES_PLIKU) && !glowa.includes(SPIS_REPO), 'zapasu nie ściąga się na zapas');
  assert.match(lad, /pobierz\(ADRES_DOMU, \d+\)/, 'ladowanie.mjs prosi o ten sam adres domu');
  assert.ok(glowa.includes('<link rel="modulepreload" href="./dane-starej.mjs">'), 'moduł danych');
  // bez tego strona jest pusta: na Windows (CRLF w źródłach) zamiana znacznika /*APP*/ po cichu nie trafiała (8 XII)
  assert.ok(html.includes('<script type="module" src="./ladowanie.mjs"></script>'), 'strona uruchamia ladowanie.mjs');
  assert.ok(glowa.includes(`<link rel="preload" as="script" href="./jaskinia.js?v=${encodeURIComponent(build)}">`), 'kod okien z tym samym ?v=');
  // ladowanie.mjs prosi o te same adresy: plik i spis z dane-starej.mjs, skrypt z data-build
  assert.match(lad, /import \{ ADRES_PLIKU, SPIS_REPO, (ADRES_DOMU, )?zlozDane(, [A-Za-z]+)* \} from '\.\/dane-starej\.mjs'/);
  assert.match(lad, /pobierz\(ADRES_PLIKU, \d+\), pobierz\(SPIS_REPO, \d+\)/);
  assert.ok(lad.includes("s.src = './jaskinia.js?v=' + encodeURIComponent(document.documentElement.dataset.build || '');"), 'skrypt z data-build');
  assert.match(lad, /fetch\(adres, \{ signal: c\.signal \}\)/, 'zwykły fetch: tryb i poświadczenia jak w preload z crossorigin');
});

test('natywne okna Studio są widoczne w grupie wyboru typów powłoki', () => {
  const { 'jaskinia.js': script } = zbuduj({ zbudowana: '2026-12-08T13:15Z' });
  assert.match(script, /\['studio', 'Studio'\]/, 'chooser renders a dedicated Studio group');
  assert.match(script, /sekwencja_podglad:/, 'preview window type is registered');
  assert.match(script, /sekwencja:/, 'author window type is registered');
});

test('wygenerowany shell /jaskinia/ jest poprawnym skryptem JavaScript', () => {
  const script = readFileSync(new URL('../public/jaskinia/jaskinia.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Script(script, { filename: 'public/jaskinia/jaskinia.js' }));
});

test('public/jaskinia/ odpowiada źródłom w twarz/ (node tools/twarz-zbuduj.mjs)', () => {
  const html = readFileSync(new URL('../public/jaskinia/index.html', import.meta.url), 'utf8');
  const czas = (html.match(/data-build="[^ "]+ ([^"]+)"/) || [])[1];
  assert.ok(czas, 'zbudowana strona nie ma znacznika data-build');
  const pliki = zbuduj({ zbudowana: czas });
  for (const [nazwa, tresc] of Object.entries(pliki)) {
    const jest = readFileSync(new URL('../public/jaskinia/' + nazwa, import.meta.url), 'utf8');
    assert.ok(jest === tresc, `public/jaskinia/${nazwa} nie odpowiada źródłom w twarz/: uruchom node tools/twarz-zbuduj.mjs`);
  }
});
