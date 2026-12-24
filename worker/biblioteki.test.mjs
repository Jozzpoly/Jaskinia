// Biblioteki dla okien narzędzi i świat 3D, który mieszka w domu (worker/biblioteki.mjs, worker/umowa-gra.mjs, 24 XII 2026).
// Ręka: proby/okna/gra-w-domu.mjs. Test drzwi do plików (BI5) pochodzi z próby PLK1 (15 XII 2026, gałąź experiment/guest-file-read-plk1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BIBLIOTEKI, PLIKI_BIBLIOTEK, DODATKI_THREE, mapaBibliotek } from './biblioteki.mjs';
import { zKlockami } from './klocki-goscia.mjs';
import { cspGoscia, obsluzSrodowisko } from './srodowisko-http.mjs';
import { umowaOkna } from './opis.mjs';
import { PRZYKLAD_GRY } from './umowa-gra.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { Rdzen } from './miejsce.mjs';
import { ziarna } from './ziarna.mjs';
import { sqlZNode } from './sql-node.mjs';

const P = (x) => new URL('../public' + x, import.meta.url), skrypt = /<script type="module">([\s\S]*?)<\/script>/.exec(PRZYKLAD_GRY)[1];

test('BI1. każda nazwa prowadzi do pliku, który jest, a w pliku jest to, co mówi nazwa', async () => {
  for (const p of PLIKI_BIBLIOTEK) assert.ok(existsSync(P(p)), p);
  const T = await import(P(BIBLIOTEKI.three)); assert.equal(T.REVISION, '180'); assert.equal(BIBLIOTEKI['three@0.180.0'], BIBLIOTEKI.three);
  const dodatki = readFileSync(P(BIBLIOTEKI['three/addons']), 'utf8'), nazwy = new Set([...dodatki.matchAll(/export\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.split(' as ').pop().trim())));
  for (const n of DODATKI_THREE) { const klasa = n.split('/').pop().replace(/\.js$/, ''); if (/Utils$|^stats/.test(klasa)) continue; assert.ok(nazwy.has(klasa), klasa); assert.equal(BIBLIOTEKI['three/addons/' + n], BIBLIOTEKI['three/addons']); }
  for (const n of ['mergeGeometries', 'clone', 'Stats', 'default']) assert.ok(nazwy.has(n), n);
  assert.deepEqual([...new Set([...dodatki.matchAll(/(?:^|[;}])(?:import|export)[^;"'`]*?from\s*"([^"]+)"/g)].map((m) => m[1]))], ['three'], 'dodatki biorą z zewnątrz tylko three, więc na stronie jest jedno three, nie dwa');
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(), w = b.b3CreateWorld(b.b3DefaultWorldDef()); b.b3World_Step(w, 1 / 60, 4); b.b3DestroyWorld(w);
  assert.match(readFileSync(P('/klocki/LICENCJE.txt'), 'utf8'), /three\.js[\s\S]*MIT[\s\S]*box3d\.js[\s\S]*MIT/i); assert.match(readFileSync(P('/_headers'), 'utf8'), /\n\/klocki\/\*\r?\n(  .*\r?\n)*  Access-Control-Allow-Origin: \*/, 'bez tego piaskownica nie wpuści modułu');
});
test('BI2. mapę importu dostaje tylko narzędzie, które bierze bibliotekę, i tylko z tym, co bierze; reszta ani bajtu', () => {
  for (const n of readdirSync(P('/narzedzia'))) { const g = P(`/narzedzia/${n}/guest.html`); if (existsSync(g)) assert.equal(mapaBibliotek(readFileSync(g, 'utf8')), '', n); }
  const mapa = (h) => { const m = mapaBibliotek(h); return m ? Object.keys(JSON.parse(m.replace(/<[^>]*>/g, '')).imports) : null; };
  assert.deepEqual(mapa(`<script type="module">import * as THREE from 'three';</script>`), ['three']); assert.deepEqual(mapa('<p>three wise men, box3d</p>'), null);
  assert.deepEqual(mapa(`import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js"`), ['three/addons/loaders/GLTFLoader.js', 'three']); assert.deepEqual(mapa('const B = await import(`box3d`)'), ['box3d']);
  assert.equal(mapa(`<script type="importmap">{"imports":{"three":"data:text/javascript,1"}}</script><script type="module">import 'three'</script>`), null, 'własna mapa zostaje jego');
});
test('BI3. piaskownica: skrypt tylko z wymienionych plików, żadnego folderu, gwiazdki ani adresu poza domem; reszta zamknięta jak była', () => {
  const c = Object.fromEntries(cspGoscia('https://dom.test').split('; ').map((x) => [x.split(' ')[0], x.split(' ').slice(1)]));
  assert.deepEqual(c['script-src'], ["'unsafe-inline'", "'unsafe-eval'", ...PLIKI_BIBLIOTEK.map((p) => 'https://dom.test' + p)]); assert.ok(PLIKI_BIBLIOTEK.length < 8 && PLIKI_BIBLIOTEK.every((p) => /^\/klocki\/[a-z0-9.-]+\.mjs$/.test(p)));
  assert.deepEqual([c['default-src'], c['connect-src'], c['worker-src'], c['img-src'], c['frame-src'], c['form-action'], c['base-uri'], c.sandbox], [["'none'"], ['data:', 'blob:'], ['blob:'], ['data:', 'blob:'], ["'none'"], ["'none'"], ["'none'"], ['allow-scripts', 'allow-pointer-lock']]);
});
test('BI4. mapa stoi przed pierwszym modułem i przed klockami, a strona wychodzi z nagłówkiem na własny adres', () => {
  const s = zKlockami(PRZYKLAD_GRY), i = s.indexOf('<script type="importmap"'); assert.ok(i > 0 && i < s.indexOf('id="jaskinia-klocki"') && i < s.indexOf('<script type="module">')); assert.equal(s.split('importmap').length, 2);
  assert.match(s, /plik:function\(id\)/); assert.equal(zKlockami(s), s, 'drugi raz nic nie dokłada');
});
test('BI5. okno bierze tylko bajty pliku, który widzi i narzędzie, i ten, kto je otworzył', async () => {
  let t = Date.UTC(2026, 11, 24); const s = new Srodowisko(new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) })); await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] })); let n = 0; const op = () => 'bi5-' + String(++n).padStart(8, '0');
  const plik = async (tekst, obszar) => { const b = new TextEncoder().encode(tekst), z = await s.bajty('jozz', b, { op: op() }), r = await s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'plik/1', ...(obszar ? { obszar } : {}), cechy: { nazwa: 'a.png', typ: 'image/png', rozmiar: b.byteLength, tresc: z.zapis } }); assert.equal(r.ok, true, JSON.stringify(r)); return r.rzecz; };
  const jawny = await plik('widoczne'), ukryty = await plik('tylko dla niego', s.r.meta('obszar_twarzy')), gosc = s.spis({ rodzaj: 'gosc/1' })[0].id;
  const wez = (id, h) => obsluzSrodowisko(s, new Request('https://przyklad.test/api/srodowisko/bajty?rzecz=' + id, { headers: h }), { podglad: true, kluczProbny: 'k' });
  const a = await wez(jawny, { 'x-kto': 'jozz', 'x-gosc': gosc }); assert.equal(a.status, 200); assert.equal(await a.text(), 'widoczne');
  assert.equal((await wez(ukryty, { 'x-kto': 'jozz', 'x-gosc': gosc })).status, 404, 'prawo właściciela nie przechodzi na narzędzie'); assert.equal((await wez(ukryty, { 'x-kto': 'jozz' })).status, 200);
});
test('BI6. przykład świata z umowy jest cały w umowie, składa się i woła tylko to, co biblioteki mają', async () => {
  assert.ok(umowaOkna().includes(PRZYKLAD_GRY)); const kat = mkdtempSync(join(tmpdir(), 'jask-gra-')), plik = join(kat, 'gra.mjs'); try { writeFileSync(plik, skrypt); execFileSync(process.execPath, ['--check', plik]); } finally { rmSync(kat, { recursive: true, force: true }); }
  const T = await import(P(BIBLIOTEKI.three)), b = await (await import(P(BIBLIOTEKI.box3d))).default();
  for (const [, x] of skrypt.matchAll(/\bTHREE\.([A-Za-z0-9]+)/g)) assert.ok(x in T, 'THREE.' + x); for (const [, x] of skrypt.matchAll(/\bb\.(b3[A-Za-z0-9_]+)/g)) assert.ok(x in b, x);
  assert.ok(skrypt.includes('jk.praca(') && !/localStorage|fetch\(|https?:/.test(skrypt));
});
