#!/usr/bin/env node
// Składa twarz starej Jaskini pod /jaskinia/ (Opus czatu, 8 XII 2026). Odpowiednik `tools/render.py --app jaskinia
// --host web` z repo Jozz-Cave-Workbench, z jedną różnicą: dane nie są wklejane w stronę (zrzut), tylko pobierane żywe
// przy wejściu (twarz/ladowanie.mjs, twarz/dane-starej.mjs). Kolejność skryptów, kroje, style i otoczka strony są jak
// w starej, żeby jej kod okien działał bez zmian.
//
//   node tools/twarz-zbuduj.mjs            # pisze public/jaskinia/ oraz public/wspolne/
//   node tools/twarz-zbuduj.mjs --sprawdz  # sprawdza oba zbiory bez zapisu
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { ADRES_DOMU } from '../twarz/dane-starej.mjs';

const KORZEN = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = (...a) => join(KORZEN, 'twarz', ...a);
const CEL = join(KORZEN, 'public', 'jaskinia');
// Na Windows z core.autocrlf źródła leżą z CRLF: bez tego zamiana znacznika /*APP*/ niżej po cichu nie trafiała i strona
// wychodziła bez ladowanie.mjs (pusta), a sprawdzian zgodności i tak przechodził (8 XII, pomocnik Fable).
const czytaj = (p, kod = 'utf8') => { const t = readFileSync(p, kod); return typeof t === 'string' ? t.replace(/\r\n/g, '\n') : t; };

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF';

function krój(rodzina, plik, waga, zakres, rozciagniecie) {
  const b64 = readFileSync(T('kroje', plik)).toString('base64');
  const st = rozciagniecie ? `font-stretch:${rozciagniecie};` : '';
  return `@font-face{font-family:"${rodzina}";src:url(data:font/woff2;base64,${b64}) format("woff2");` +
    `font-weight:${waga};${st}font-style:normal;font-display:swap;unicode-range:${zakres};}`;
}

export function zbuduj({ zbudowana: stala = null } = {}) {
  const kroje = [
    krój('Anybody V', 'anybody-latin-standard-normal.woff2', '100 900', LATIN, '50% 150%'),
    krój('Anybody V', 'anybody-latin-ext-standard-normal.woff2', '100 900', LATIN_EXT, '50% 150%'),
    krój('Recursive V', 'recursive-latin-mono-normal.woff2', '300 1000', LATIN),
    krój('Recursive V', 'recursive-latin-ext-mono-normal.woff2', '300 1000', LATIN_EXT),
  ].join('\n');
  const css = czytaj(T('style.css'));
  const jcss = czytaj(T('jaskinia.css'));
  const app = czytaj(T('app.js'));
  const czesci = readdirSync(T('jaskinia')).filter((f) => f.endsWith('.js')).sort();
  const powloka = czesci.map((f) => czytaj(T('jaskinia', f))).join('\n');
  const wersja = czytaj(T('version.txt')).trim();
  let epoka = process.env.SOURCE_DATE_EPOCH;
  // czas budowy: ostatni commit źródeł, a gdy źródła mają niezapisane zmiany, teraz (inaczej strona pokazywałaby czas
  // poprzedniego commitu, choć ma już nowszy kod)
  if (!epoka && !stala) {
    try {
      const brudne = execSync('git status --porcelain -- twarz', { cwd: KORZEN }).toString().trim();
      epoka = brudne ? '' : execSync('git log -1 --format=%ct -- twarz', { cwd: KORZEN }).toString().trim();
    } catch { epoka = ''; }
  }
  const zbudowana = stala || (epoka ? new Date(Number(epoka) * 1000) : new Date()).toISOString().slice(0, 16) + 'Z';
  const budowa = JSON.stringify({ v: wersja, built: zbudowana, host: 'web' });
  const demo = czytaj(T('przyrzad', 'demo.html')).replace('<script src="jaskinia-przyrzad.js"></script>',
    '<script>\n' + czytaj(T('przyrzad', 'jaskinia-przyrzad.js')).replaceAll('</script', '<\\/script') + '\n</script>');
  const labDemo = 'const LAB_DEMO = ' + JSON.stringify(demo) + ';\nconst UW_ODP = {};\n';
  let skrypt = `const BIB_HOST = "web";\nconst BIB_MODE = "jaskinia";\nconst JASK_BUILD = ${budowa};\n` + labDemo + app +
    "\n(() => {\n'use strict';\n" + powloka + '\n})();\n';
  const vendor = T('vendor', 'swiat3d.js');
  if (existsSync(vendor)) skrypt = czytaj(vendor) + '\n' + skrypt;

  let strona = czytaj(T('index.html'))
    .replace('(/*N*/ repo)', '(żywe dane z Miejsca)')
    .replace('/*FONTS*/', () => kroje).replace('/*CSS*/', () => css).replace('/*JCSS*/', () => jcss)
    .replace('/*DATA*/', '')
    .replace('<script>\n/*APP*/\n</script>', '<script type="module" src="./ladowanie.mjs"></script>');
  const glowa = [...strona.matchAll(/<title>.*?<\/title>\n?|<meta name="description"[^>]*>\n?/g)].map((m) => m[0]).join('');
  strona = strona.replace(/<title>.*?<\/title>\n?/, '').replace(/<meta name="description"[^>]*>\n?/, '');
  // dane i kod okien zaczynają się ściągać od razu i naraz, nie jeden po drugim (8 XII 14:25 zimne wejście: stara ok. 1,0 s
  // do okien z treścią, nowa ok. 1,6 s); adresy muszą być dokładnie te, o które potem prosi ladowanie.mjs, inaczej
  // przeglądarka ściągnie je dwa razy (sprawdza worker/twarz-zbudowana.test.mjs)
  // Od 8 XII wieczorem pierwszy jest dokument z domu; plik starej i spis to zapas po 503 albo błędzie (ladowanie.mjs), więc
  // nie mają preloadu: przy żywym domu każde wejście ściągałoby 428 KB pliku starej na darmo.
  const wczesniej = '<link rel="preload" as="fetch" crossorigin href="' + ADRES_DOMU + '">\n' +
    '<link rel="modulepreload" href="./dane-starej.mjs">\n' +
    '<link rel="preload" as="script" href="./jaskinia.js?v=' + encodeURIComponent(wersja + ' ' + zbudowana) + '">\n';
  strona = '<!doctype html>\n<html lang="pl" data-build="' + wersja + ' ' + zbudowana + '">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + glowa + wczesniej +
    '<style>[hidden]{display:none!important}body{margin:0}.ladowanie{font:14px system-ui,sans-serif;color:#8a93a6;padding:24px}</style>\n</head>\n<body>\n' +
    strona + '\n</body>\n</html>\n';
  return {
    'index.html': strona,
    'jaskinia.js': skrypt,
    'ladowanie.mjs': czytaj(T('ladowanie.mjs')),
    'dane-starej.mjs': czytaj(T('dane-starej.mjs')),
    'stan-w-domu.mjs': czytaj(T('stan-w-domu.mjs')),
    // rachunki okna „Czeka na Ciebie” (55b-czeka.js ładuje je przez import(), sprawdzian: worker/czeka-rachunki.test.mjs)
    'czeka-rachunki.mjs': czytaj(T('czeka-rachunki.mjs')),
    // Przestrzeń: moduły ES ładowane przez import() z 54-przestrzen.js (bez zmian, jak trzy wyżej)
    ...Object.fromEntries(readdirSync(T('przestrzen')).filter((f) => f.endsWith('.mjs')).sort().map((f) => ['przestrzen/' + f, czytaj(T('przestrzen', f))])),
  };
}

// Moduły widoku współdzielone przez nowe twarze (np. /pracownia/): ten sam czysty silnik stanu, ale pod adresem
// niezależnym od odziedziczonej ścieżki /jaskinia/. Źródłem pozostaje twarz/przestrzen/stan.mjs.
export function zbudujWspolne() {
  return { 'stan-widoku.mjs': czytaj(T('przestrzen', 'stan.mjs')) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sprawdz = process.argv.includes('--sprawdz');
  // przy sprawdzaniu czas budowy bierzemy z już zbudowanej strony: porównujemy treść, nie chwilę budowy
  const stara = sprawdz && existsSync(join(CEL, 'index.html')) ? (readFileSync(join(CEL, 'index.html'), 'utf8').match(/data-build="[^ "]+ ([^"]+)"/) || [])[1] : null;
  const pliki = zbuduj({ zbudowana: stara || null });
  const wspolne = zbudujWspolne();
  const CEL_WSPOLNE = join(KORZEN, 'public', 'wspolne');
  if (sprawdz) {
    const rozne = Object.entries(pliki).filter(([n, t]) => !existsSync(join(CEL, n)) || readFileSync(join(CEL, n), 'utf8') !== t).map(([n]) => n);
    const rozneWspolne = Object.entries(wspolne).filter(([n, t]) => !existsSync(join(CEL_WSPOLNE, n)) || readFileSync(join(CEL_WSPOLNE, n), 'utf8') !== t).map(([n]) => n);
    if (rozne.length || rozneWspolne.length) {
      if (rozne.length) console.error('public/jaskinia/ nie odpowiada źródłom w twarz/: ' + rozne.join(', '));
      if (rozneWspolne.length) console.error('public/wspolne/ nie odpowiada źródłom w twarz/: ' + rozneWspolne.join(', '));
      console.error('uruchom: node tools/twarz-zbuduj.mjs');
      process.exit(1);
    }
    console.log('public/jaskinia/ i public/wspolne/ odpowiadają źródłom');
  } else {
    mkdirSync(CEL, { recursive: true });
    for (const [n, t] of Object.entries(pliki)) { mkdirSync(dirname(join(CEL, n)), { recursive: true }); writeFileSync(join(CEL, n), t); }
    mkdirSync(CEL_WSPOLNE, { recursive: true });
    for (const [n, t] of Object.entries(wspolne)) writeFileSync(join(CEL_WSPOLNE, n), t);
    console.log(Object.entries(pliki).map(([n, t]) => `${n} ${(Buffer.byteLength(t) / 1024).toFixed(0)} KB`).join(' · '));
    console.log('wspólne: ' + Object.entries(wspolne).map(([n, t]) => `${n} ${(Buffer.byteLength(t) / 1024).toFixed(0)} KB`).join(' · '));
  }
}
