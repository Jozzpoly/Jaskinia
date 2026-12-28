#!/usr/bin/env node
// Składa twarz starej Jaskini pod /jaskinia/ (Opus czatu, 8 XII 2026). Odpowiednik `tools/render.py --app jaskinia
// --host web` z repo Jozz-Cave-Workbench, z jedną różnicą: dane nie są wklejane w stronę (zrzut), tylko pobierane żywe
// przy wejściu (twarz/ladowanie.mjs, twarz/dane-starej.mjs). Kolejność skryptów, kroje, style i otoczka strony są jak
// w starej, żeby jej kod okien działał bez zmian.
//
//   node tools/twarz-zbuduj.mjs            # pisze public/jaskinia/
//   node tools/twarz-zbuduj.mjs --sprawdz  # nic nie pisze; kod 1, gdy public/jaskinia/ nie odpowiada źródłom
//
// Te same źródła dają zawsze te same bajty: w zbudowanych plikach nie ma czasu budowy (17 XII 2026). Stempel w jednej linii
// sprawiał, że dwie gałęzie ruszające różne miejsca twarzy zderzały się przy każdym scaleniu: od 8 XII 41 razy na 195 scaleń,
// a 30 z nich było tylko o niego. Kiedy wydano to, na co patrzy człowiek, mówi dom (nagłówek x-wdrozenie, ladowanie.mjs).
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADRES_DOMU } from '../twarz/dane-starej.mjs';
import { SKRYPT_OKNA } from '../worker/klocki-goscia.mjs';
import { plikJk } from '../worker/klocki-podepnij.mjs';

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

export function zbuduj() {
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
  // Składnia adresu rzeczy jest jedna dla domu i dla twarzy: plik, który czyta Worker, wchodzi tu słowo w słowo jako ADR.
  const adr = czytaj(join(KORZEN, 'public', 'adres-rzeczy.mjs')), daje = [...adr.matchAll(/^export (?:const|function) (\w+)/gm)].map((m) => m[1]);
  const powloka = 'const ADR = (() => {\n' + adr.replace(/^export /gm, '') + 'return { ' + daje.join(', ') + ' };\n})();\n' + czesci.map((f) => czytaj(T('jaskinia', f))).join('\n');
  const wersja = czytaj(T('version.txt')).trim();
  const budowa = JSON.stringify({ v: wersja, host: 'web' });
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
  // znak domu w karcie przeglądarki (16 XII 2026): bez niego karta Jaskini miała pustą ikonkę i ginęła między innymi
  const wczesniej = '<link rel="icon" type="image/svg+xml" href="/znak.svg">\n<link rel="preload" as="fetch" crossorigin href="' + ADRES_DOMU + '">\n' +
    '<link rel="modulepreload" href="./dane-starej.mjs">\n' +
    '<link rel="preload" as="script" href="./jaskinia.js">\n'; // bez ?v=: Cloudflare podaje pliki z ETag i każe pytać o świeżość przy każdym wejściu
  strona = '<!doctype html>\n<html lang="pl" data-build="' + wersja + '">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' + glowa + wczesniej +
    '<style>[hidden]{display:none!important}body{margin:0}.ladowanie{font:14px system-ui,sans-serif;color:#8a93a6;padding:24px}</style>\n</head>\n<body>\n' +
    strona + '\n</body>\n</html>\n';
  return {
    'index.html': strona,
    'jaskinia.js': skrypt,
    'ladowanie.mjs': czytaj(T('ladowanie.mjs')),
    'dane-starej.mjs': czytaj(T('dane-starej.mjs')),
    'stan-w-domu.mjs': czytaj(T('stan-w-domu.mjs')),
    'pulpity-w-domu.mjs': czytaj(T('pulpity-w-domu.mjs')),
    // rachunki okna „Czeka na Ciebie” (55b-czeka.js ładuje je przez import(), sprawdzian: worker/czeka-rachunki.test.mjs)
    'czeka-rachunki.mjs': czytaj(T('czeka-rachunki.mjs')),
    // jego modele dla gier w domu (worker/biblioteki.mjs, 'jaskinia/modele'): czytnik Blockbencha jest jeden, ten z okna „Materiały”
    'modele.mjs': czytaj(T('modele.mjs')).replace('/*BLOCKBENCH*/', () => czytaj(T('jaskinia', '56b-blockbench.js')).trimEnd()),
    // jedna linijka dla gry, która stoi pod własnym adresem (worker/klocki-podepnij.mjs)
    'jk.js': plikJk(SKRYPT_OKNA).replace(/\r\n/g, '\n'), // źródła na Windows mają CRLF, a wydany plik ma być wszędzie ten sam
    // mieszkańcy mapy dla każdej gry w domu ('jaskinia/mieszkancy'): jedno życie, które liczy i wyspa, i samochód
    'mieszkancy.mjs': czytaj(T('mieszkancy.mjs')),
    // ta sama wyspa w każdej grze ('jaskinia/wyspa'): ziemia, woda, drzewa, latarnie, niebo i fizyka gruntu
    'wyspa.mjs': czytaj(T('wyspa.mjs')),
    // sterowanie dla każdej gry ('jaskinia/sterowanie'): klawisze i ich zmiana, telefon, pad, podpowiedź i ten sam przejazd jeszcze raz
    'sterowanie.mjs': czytaj(T('sterowanie.mjs')),
    // kamera z three.js w jego ręku, pod zwykłą nazwą z dokumentacji ('three/addons/controls/OrbitControls.js')
    'orbita.mjs': czytaj(T('orbita.mjs')),
    // te same tekstury w edytorze i w każdej grze ('jaskinia/tekstury'): kafel jako tekst, warstwy dla karty graficznej
    'tekstury.mjs': czytaj(T('tekstury.mjs')),
    // to, co przy kaflu umie ręka: warstwy, kształty, zaznaczenie, rampy ('jaskinia/warsztat-tekstur')
    'warsztat-tekstur.mjs': czytaj(T('warsztat-tekstur.mjs')),
    // pędzle, które kładą cały materiał jednym ruchem, w każdym edytorze te same ('jaskinia/pedzle')
    'pedzle.mjs': czytaj(T('pedzle.mjs')),
    // wybór barwy, w każdym oknie ten sam ('jaskinia/barwa'): mapa tonu i jasności, rząd od cienia do światła, nastroje, sąsiedztwo pod ręką
    'barwa.mjs': czytaj(T('barwa.mjs')),
    // warstwy, które znają kształt modelu albo relief kafla ('jaskinia/zywe-warstwy'): błoto, śnieg, przetarcia, jasne krawędzie
    'zywe-warstwy.mjs': czytaj(T('zywe-warstwy.mjs')),
    // jeden model, wiele wyglądów ('jaskinia/skorki'): lakier i przejścia z tego samego malowania
    'skorki.mjs': czytaj(T('skorki.mjs')),
    // jak kafel wygląda mokry, spalony i porośnięty ('jaskinia/lico'): ta sama tablica w edytorze i w świecie
    'lico.mjs': czytaj(T('lico.mjs')),
    // plik Blockbencha tam i z powrotem i jego model w malowanych teksturach ('jaskinia/blockbench')
    'blockbench.mjs': czytaj(T('blockbench.mjs')),
    // MagicaVoxel .vox → glTF z paletą ('jaskinia/vox'); blockbench.mjs i modele.mjs biorą go względną ścieżką
    'vox.mjs': czytaj(T('vox.mjs')),
    // źródłowe obrazy .aseprite/.ase i .psd/.psb prosto z dysku ('jaskinia/obrazy-zrodla')
    'obrazy-zrodla.mjs': czytaj(T('obrazy-zrodla.mjs')),
    // Przestrzeń: moduły ES ładowane przez import() z 54-przestrzen.js (bez zmian, jak trzy wyżej)
    ...Object.fromEntries(readdirSync(T('przestrzen')).filter((f) => f.endsWith('.mjs')).sort().map((f) => ['przestrzen/' + f, czytaj(T('przestrzen', f))])),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sprawdz = process.argv.includes('--sprawdz');
  const pliki = zbuduj();
  if (sprawdz) {
    const rozne = Object.entries(pliki).filter(([n, t]) => !existsSync(join(CEL, n)) || readFileSync(join(CEL, n), 'utf8') !== t).map(([n]) => n);
    if (rozne.length) { console.error('public/jaskinia/ nie odpowiada źródłom w twarz/: ' + rozne.join(', ') + ' (uruchom: node tools/twarz-zbuduj.mjs)'); process.exit(1); }
    console.log('public/jaskinia/ odpowiada źródłom');
  } else {
    mkdirSync(CEL, { recursive: true });
    for (const [n, t] of Object.entries(pliki)) { mkdirSync(dirname(join(CEL, n)), { recursive: true }); writeFileSync(join(CEL, n), t); }
    console.log(Object.entries(pliki).map(([n, t]) => `${n} ${(Buffer.byteLength(t) / 1024).toFixed(0)} KB`).join(' · '));
  }
}
