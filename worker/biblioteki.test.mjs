// Biblioteki dla okien narzędzi i świat 3D, który mieszka w domu (worker/biblioteki.mjs, worker/umowa-gra.mjs, 24 XII 2026).
// Ręka: proby/okna/gra-w-domu.mjs. Test drzwi do plików (BI5) pochodzi z próby PLK1 (15 XII 2026, gałąź experiment/guest-file-read-plk1).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { registerHooks } from 'node:module';
import { BIBLIOTEKI, PLIKI_BIBLIOTEK, DODATKI_THREE, mapaBibliotek, chceRdzeni } from './biblioteki.mjs';
import { stronaOknaGoscia } from './okno-goscia.mjs';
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
  const dodatki = readFileSync(P('/klocki/three-dodatki-0.180.0.mjs'), 'utf8'), nazwy = new Set([...dodatki.matchAll(/export\{([^}]*)\}/g)].flatMap((m) => m[1].split(',').map((x) => x.split(' as ').pop().trim())));
  for (const n of DODATKI_THREE) { const klasa = n.split('/').pop().replace(/\.js$/, ''); if (/Utils$|^stats/.test(klasa)) continue; assert.ok(nazwy.has(klasa), klasa); assert.equal(BIBLIOTEKI['three/addons/' + n], /\/(Orbit|Map)Controls\.js$/.test(n) ? '/jaskinia/orbita.mjs' : '/klocki/three-dodatki-0.180.0.mjs', n); }
  for (const n of ['mergeGeometries', 'clone', 'Stats', 'default']) assert.ok(nazwy.has(n), n);
  assert.deepEqual([...new Set([...dodatki.matchAll(/(?:^|[;}])(?:import|export)[^;"'`]*?from\s*"([^"]+)"/g)].map((m) => m[1]))], ['three'], 'dodatki biorą z zewnątrz tylko three, więc na stronie jest jedno three, nie dwa');
  const b = await (await import(P(BIBLIOTEKI.box3d))).default(), w = b.b3CreateWorld(b.b3DefaultWorldDef()); b.b3World_Step(w, 1 / 60, 4); b.b3DestroyWorld(w);
  assert.match(readFileSync(P('/klocki/LICENCJE.txt'), 'utf8'), /three\.js[\s\S]*MIT[\s\S]*box3d\.js[\s\S]*MIT/i); assert.match(readFileSync(P('/_headers'), 'utf8'), /\n\/klocki\/\*\r?\n(  .*\r?\n)*  Access-Control-Allow-Origin: \*/, 'bez tego piaskownica nie wpuści modułu');
});
test('BI10. kamera z biblioteki słucha jego ręki: wciśnięte kółko przesuwa obraz (18 X i 26 XII 2026), kręcenie przybliża do kursora, a kto ustawi inaczej, ma inaczej', async () => {
  registerHooks({ resolve: (n, k, dalej) => (n === 'three' ? { url: P(BIBLIOTEKI.three).href, shortCircuit: true } : dalej(n, k)) }); const T = await import(P(BIBLIOTEKI.three)), D = await import(P(BIBLIOTEKI['three/addons'])), surowe = await import(P('/klocki/three-dodatki-0.180.0.mjs'));
  const sluchacze = {}, el = { style: {}, ownerDocument: { addEventListener() {}, removeEventListener() {} }, getRootNode: () => el.ownerDocument, addEventListener: (n, f) => { (sluchacze[n] ||= []).push(f); }, removeEventListener() {} }, M = T.MOUSE, k = () => new T.PerspectiveCamera(50, 1, 0.1, 100);
  const o = new D.OrbitControls(k(), el); assert.deepEqual([o.mouseButtons, o.zoomToCursor], [{ LEFT: M.ROTATE, MIDDLE: M.PAN, RIGHT: M.PAN }, true]); assert.ok(o instanceof surowe.OrbitControls); let zatrzymane = 0; for (const f of sluchacze.mousedown) for (const button of [0, 1, 2]) f({ button, preventDefault: () => { zatrzymane += button === 1 ? 1 : 100; } }); assert.equal(zatrzymane, 1, 'przeglądarka nie zaczyna własnego przewijania, a lewy i prawy zostają');
  assert.deepEqual(new D.MapControls(k(), el).mouseButtons, { LEFT: M.PAN, MIDDLE: M.PAN, RIGHT: M.ROTATE }); o.mouseButtons.MIDDLE = M.DOLLY; assert.equal(o.mouseButtons.MIDDLE, M.DOLLY); assert.equal(new D.OrbitControls(k()).mouseButtons.MIDDLE, M.PAN, 'także bez płótna');
  for (const n of Object.keys(surowe)) assert.ok(n in D, n + ' zostaje pod tą samą nazwą'); const m = JSON.parse(mapaBibliotek(`import { OrbitControls } from 'three/addons/controls/OrbitControls.js'`).replace(/<[^>]*>/g, '')).imports; assert.deepEqual(m, { 'three/addons/controls/OrbitControls.js': '/jaskinia/orbita.mjs', three: BIBLIOTEKI.three });
  assert.match(umowaOkna(), /wciśnięte kółko i prawy przesuwają obraz/); assert.match(readFileSync(P('/_headers'), 'utf8'), /\n\/jaskinia\/orbita\.mjs\r?\n  Access-Control-Allow-Origin: \*/);
});
test('BI2. mapę importu dostaje tylko narzędzie, które bierze bibliotekę, i tylko z tym, co bierze; reszta ani bajtu', () => {
  const mapa = (h) => { const m = mapaBibliotek(h); return m ? Object.keys(JSON.parse(m.replace(/<[^>]*>/g, '')).imports) : null; };
  for (const n of readdirSync(P('/narzedzia'))) { const g = P(`/narzedzia/${n}/guest.html`); if (existsSync(g)) assert.deepEqual(mapa(readFileSync(g, 'utf8')), { zejscie: ['jaskinia/mieszkancy'], 'wyspa-z-reki': ['jaskinia/modele', 'jaskinia/tekstury', 'jaskinia/blockbench', 'three/addons/loaders/GLTFLoader.js', 'three/addons/loaders/OBJLoader.js', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/utils/SkeletonUtils.js', 'three'], /* biblioteki do modeli wczytują się dopiero z pierwszym modelem */ tekstury: ['three', 'jaskinia/modele', 'jaskinia/tekstury', 'jaskinia/warsztat-tekstur', 'jaskinia/blockbench', 'jaskinia/pedzle', 'jaskinia/barwa', 'jaskinia/zywe-warstwy', 'jaskinia/skorki', 'jaskinia/lico', 'jaskinia/obrazy-zrodla', 'three/addons/environments/RoomEnvironment.js', 'three/addons/loaders/GLTFLoader.js', 'three/addons/loaders/OBJLoader.js', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/utils/SkeletonUtils.js'] }[n] || null, n); }
  assert.deepEqual(mapa(`<script type="module">import * as THREE from 'three';</script>`), ['three']); assert.deepEqual(mapa('<p>three wise men, box3d</p>'), null);
  assert.deepEqual(mapa(`import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js"`), ['three/addons/loaders/GLTFLoader.js', 'three']); assert.deepEqual(mapa('const B = await import(`box3d`)'), ['box3d']);
  assert.equal(mapa(`<script type="importmap">{"imports":{"three":"data:text/javascript,1"}}</script><script type="module">import 'three'</script>`), null, 'własna mapa zostaje jego');
});
test('BI3. piaskownica: skrypt tylko z wymienionych plików, żadnego folderu, gwiazdki ani adresu poza domem; reszta zamknięta jak była', () => {
  const c = Object.fromEntries(cspGoscia('https://dom.test').split('; ').map((x) => [x.split(' ')[0], x.split(' ').slice(1)]));
  assert.deepEqual(c['script-src'], ["'unsafe-inline'", "'unsafe-eval'", 'blob:', ...PLIKI_BIBLIOTEK.map((p) => 'https://dom.test' + p)]); assert.ok(PLIKI_BIBLIOTEK.length < 24 && PLIKI_BIBLIOTEK.every((p) => ['/jaskinia/modele.mjs', '/jaskinia/mieszkancy.mjs', '/jaskinia/wyspa.mjs', '/jaskinia/sterowanie.mjs', '/jaskinia/orbita.mjs', '/jaskinia/tekstury.mjs', '/jaskinia/warsztat-tekstur.mjs', '/jaskinia/blockbench.mjs', '/jaskinia/vox.mjs', '/jaskinia/pedzle.mjs', '/jaskinia/obrazy-zrodla.mjs', '/jaskinia/barwa.mjs', '/jaskinia/zywe-warstwy.mjs', '/jaskinia/skorki.mjs', '/jaskinia/lico.mjs'].includes(p) || /^\/klocki\/[a-z0-9.-]+\.mjs$/.test(p)));
  assert.deepEqual([c['default-src'], c['connect-src'], c['worker-src'], c['img-src'], c['frame-src'], c['form-action'], c['base-uri'], c.sandbox], [["'none'"], ['data:', 'blob:'], ['blob:'], ['data:', 'blob:'], ["'none'"], ["'none'"], ["'none'"], ['allow-scripts', 'allow-pointer-lock']]);
});
// 25 XII 2026: turniej silników pod nowy projekt; ten sam gruz na czterech rdzeniach liczy się prawie trzy razy szybciej
test('BI9. kilka rdzeni dostaje tylko okno, które o nie prosi; paczka na wątki wstaje z blob:, ma stałą liczbę robotników, a bez izolacji oddaje zwykły Box3D', async () => {
  const s = new Srodowisko(new Rdzen(sqlZNode())); await s.zasiej(ziarna({ wlasciciel: 'jozz' })); let nr = 0;
  const naglowek = async (t) => { const k = await s.kod('jozz', t, { op: 'bi9-kod-' + ++nr }); assert.equal(k.ok, true, JSON.stringify(k)); const r = await s.ruch('jozz', { op: 'bi9-ruch-' + nr, co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Gra ' + nr, opis: 'próba', kod: k.zapis, umowa: 'okno/3' } }); assert.equal(r.ok, true, JSON.stringify(r)); const o = await obsluzSrodowisko(s, new Request('https://dom.test/gosc/' + k.zapis + '?w=1')); assert.equal(o.status, 200); return o.headers.get('document-isolation-policy'); };
  assert.equal(await naglowek(`<!doctype html><script type="module">import Box3D from 'box3d.js/mt-inline';</script>`), 'isolate-and-credentialless'); assert.equal(await naglowek(PRZYKLAD_GRY), null, 'zwykła gra wychodzi jak wczoraj');
  assert.equal(chceRdzeni(`<script type="module">import Box3D from 'box3d.js/mt-inline';</script>`), true); assert.equal(chceRdzeni('const m = new SharedArrayBuffer(8);'), true); for (const t of [PRZYKLAD_GRY, `import Box3D from 'box3d'`, 'box3d.js/mt-inline bez cudzysłowu', '', null]) assert.equal(chceRdzeni(t), false, String(t).slice(0, 40));
  const f = readFileSync(P(BIBLIOTEKI['box3d.js/mt-inline']), 'utf8'); assert.match(f, /new Blob\(\["const q=\[\]/); assert.match(f, /pthreadPoolSize=Math\.max\(1,Math\.min\(32,Module\["watkow"\]\|\|8\)\)/); assert.match(f, /export default async\(m\)=>[^;]*crossOriginIsolated\?\(await import\(new URL\("box3d-0\.0\.2\.mjs"/); assert.doesNotMatch(f, /new URL\("box3d\.mt\.inline\.mjs"/);
  assert.match(stronaOknaGoscia('a'.repeat(64), 'https://dom.test').html, /allow="[^"]*cross-origin-isolated \*/, 'okno pośrednie przekazuje pozwolenie dalej');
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
test('BI7. narzędzie otwiera drugie okno na swoją scenę tylko zaraz po kliknięciu w nim samym, tylko na swoją pracę i z własnym spojrzeniem; nowa wersja mówi o sobie tyle co stara', async () => {
  const zrodlo = (n) => readFileSync(new URL('../twarz/jaskinia/' + n, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), f = zrodlo('52f-zywa-praca.js'), i = f.indexOf('async function zywaWiadomosc'), j = f.indexOf('function zywaWolnoOtworzyc(e) {'), kod = f.slice(j, f.indexOf('\n}\n', j) + 3) + f.slice(i, f.indexOf('\n}\n', i) + 3), hello = /const liveHello = [^\n]+/.exec(zrodlo('52-przyrzady.js'))[0];
  const otwarte = [], odp = [], e = { id: 'a', zywa: 'k', rekaT: 0 }, S = { zywaSerce: async () => {}, LIVE: new Map([['a', e], ['b', { id: 'b', zywa: 'inna' }]]), ZYWE: new Map([['k', { klucz: 'k' }]]), t: (x) => x, lstr: (x, n) => String(x ?? '').slice(0, n), arr: (x) => (Array.isArray(x) ? x : []), liveTalk: (o, m) => odp.push(m), rekaWOknie: () => S.reka, reka: true, teraz: 1e6, Date: { now: () => S.teraz }, JSON, String, Number, Array, zywaGrupa: (x) => Object.prototype.toString.call(x) === '[object Object]', zywaNaCo: () => null, zywaDrugie: (id, kam, o) => { otwarte.push(JSON.parse(JSON.stringify([id, kam, o]))); return 'nowe'; } };
  vm.createContext(S); vm.runInContext(kod + '\n' + hello + '\n;globalThis.f = { zywaWiadomosc, liveHello };', S); const pytaj = async (o, d) => { odp.length = 0; if (klik) S.teraz += 20000; await S.f.zywaWiadomosc(o, { co: 'drugie', klucz: 'k', id: 1, ...d }); return odp[0]; }; let klik = true;
  assert.equal((await pytaj(e, { widok: { kat: 90 }, nazwa: 'Z boku' + 'x'.repeat(90) })).ok, true); assert.deepEqual(otwarte[0].slice(0, 2), ['a', false]); assert.deepEqual([otwarte[0][2].widok, otwarte[0][2].nazwa.length], [{ kat: 90 }, 40]);
  for (const widok of [{ x: 'y'.repeat(5000) }, 'nie', [1], null]) await pytaj(e, { widok }); assert.ok(otwarte.slice(1).every((x) => x[2].widok === null), 'zły albo olbrzymi widok po prostu nie idzie'); const ile = otwarte.length;
  S.reka = false; assert.equal((await pytaj(e, {})).ok, false); S.reka = true; assert.equal((await pytaj(S.LIVE.get('b'), {})).ok, false, 'cudza praca'); assert.equal(otwarte.length, ile);
  assert.equal((await pytaj(e, {})).ok, true); klik = false; for (let k = 0; k < 40; k++) { S.teraz += 100; await pytaj(e, {}); } assert.equal(otwarte.length, ile + 2, 'narzędzie, które po kliknięciu prosi w pętli, dostaje jedno okno na dwie i pół sekundy');
  assert.deepEqual(JSON.parse(JSON.stringify(S.f.liveHello({ name: 'Auto', version: 7, umie: ['play', 5, 'stop'], programy: ['wejscie/1', 'x'.repeat(80)], wants: 'nie' }))), { name: 'Auto', version: '7', wants: [], umie: ['play', 'stop'], programy: ['wejscie/1'] }); assert.ok(zrodlo('52d-okno-rzecz.js').includes('e.hello = liveHello(d);'));
});
test('BI8. plik upuszczony na okno zostaje w domu tylko po „tak” właściciela, tam, gdzie leży praca, a pytanie mówi, kto go zobaczy; gość, odmowa i dom, który nie wie, gdzie leży praca, niczego nie wysyłają', async () => {
  const f = readFileSync(new URL('../twarz/jaskinia/52d-okno-rzecz.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = f.indexOf('const OKNO_PLIKI'), kod = f.slice(i, f.indexOf('\n}\n', f.indexOf('async function oknoWgraj', i)) + 3), wyslane = [], pytania = [], odp = [], slowa = []; let zamknij = null, padnie = 0, gdzie = async () => ({ ok: true, json: async () => ({ rzecz: { obszar: 'obszar-pracy' } }) });
  const S = { arr: (x) => (Array.isArray(x) ? x : []), lstr: (x, n) => String(x ?? '').slice(0, n), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, n) => a[n]), tn: (n, a, b, c) => n + ' ' + (n === 1 ? a : n < 5 ? b : c), prefs: { lang: 'pl' }, uid: (p) => p + 'x'.repeat(9), logEv() {}, focusGame() {}, typeOf: () => ({ name: 'Auto' }), L: { wins: { a: {} } }, miejsceJa: true, ZYWE: new Map([['k', { dom: { id: 'praca1' } }]]), jtoast: (x) => slowa.push(x), readForGuestNow: async () => { throw new Error('nie tu'); }, URL, location: { href: 'https://dom.test/jaskinia/' }, AbortSignal, ArrayBuffer, Uint8Array, JSON, Number, Math, Object, Promise, Error, setTimeout, liveTalk: (e, m) => odp.push(m), oknoPunkt: () => ({ x: 1, y: 1 }), oknoKotwica: (x) => x, askPop: (k, o, tak) => { pytania.push(o); zamknij = (zgoda) => { if (zgoda) tak(); S.po(); }; }, oknoPoZamknieciu: (fn) => { S.po = fn; },
    fetch: async (u, o = {}) => { const s = new URL(u).pathname + new URL(u).search; if (!o.method) return gdzie(); wyslane.push([s, o.body]); if (wyslane.length === padnie) return { ok: false, status: 429, json: async () => ({ ok: false, blad: 'koniec dobowej puli' }) }; return { ok: true, status: 200, json: async () => (s.includes('/bajty') ? { ok: true, zapis: 'odcisk' + wyslane.length } : { ok: true, rzecz: 'rzecz' + wyslane.length }) }; } };
  vm.createContext(S); vm.runInContext(kod + '\n;globalThis.f = { oknoWgraj, oknoTypPliku, OKNO_PLIKI, oknoPlikPamietaj, waga: () => oknoPlikiWaga };', S); const e = { id: 'a', zywa: 'k', gosc: { id: 'narz' } }, plik = (n, ile, b = [1, 2, 3]) => { const u = new Uint8Array(ile); u.set(b); return { nazwa: n, bajty: u.buffer }; };
  const wgraj = async (pliki, zgoda) => { odp.length = wyslane.length = pytania.length = slowa.length = 0; zamknij = null; const w = S.f.oknoWgraj(e, { id: 7, pliki }); await new Promise((r) => setTimeout(r, 5)); if (zamknij) zamknij(zgoda); await w; return odp[0]; };
  assert.equal((await wgraj([plik('a.glb', 9)], false)).ok, false); assert.deepEqual([wyslane.length, pytania.length], [0, 1]); assert.match(pytania[0].text, /„a\.glb” \(1 KB\).*każdy, kto widzi tę pracę/); assert.ok(pytania[0].zwloka > 0);
  const r = await wgraj([plik('a.glb', 9), plik('wielki.glb', 5000001), plik('b.png', 40, [0x89, 0x50, 0x4e, 0x47])], true); assert.equal(r.ok, true); assert.deepEqual([...r.data], ['rzecz2', null, 'rzecz4']); const c = JSON.parse(wyslane[3][1]); assert.deepEqual([c.co, c.rodzaj, c.obszar, c.cechy.typ, c.cechy.nazwa, c.cechy.tresc, c.cechy.rozmiar], ['poloz', 'plik/1', 'obszar-pracy', 'image/png', 'b.png', 'odcisk3', 40]); assert.equal(JSON.parse(wyslane[1][1]).cechy.typ, 'application/octet-stream'); assert.ok(S.f.OKNO_PLIKI.has('narz:rzecz4'));
  // praca tylko w tej przeglądarce: plik leży na widoku i pytanie to mówi; dom, który nie powiedział, gdzie leży praca, nie dostaje pliku wcale
  S.ZYWE.get('k').dom = null; assert.equal((await wgraj([plik('a.glb', 9)], true)).ok, true); assert.match(pytania[0].text, /każdy, kto wejdzie do Jaskini/); assert.equal('obszar' in JSON.parse(wyslane[1][1]), false); S.ZYWE.get('k').dom = { id: 'praca1' };
  for (const zle of [async () => ({ ok: false, status: 500, json: async () => ({ blad: 'pula' }) }), async () => ({ ok: true, json: async () => ({}) }), async () => { throw new Error('sieć'); }]) { const g = gdzie; gdzie = zle; assert.equal((await wgraj([plik('a.glb', 9)], true)).ok, false); assert.deepEqual([wyslane.length, pytania.length, slowa.length, e.wgrywa], [0, 0, 1, false]); gdzie = g; }
  // drugi z trzech nie wszedł: narzędzie wie, który jest w domu, a człowiek słyszy, dlaczego nie reszta
  padnie = 3; const cz = await wgraj([plik('a', 5), plik('b', 5), plik('c', 5)], true); padnie = 0; assert.deepEqual([cz.ok, [...cz.data], wyslane.length], [true, ['rzecz2', null, null], 3]); assert.match(slowa[0], /1 z 3.*koniec dobowej puli/); padnie = 1; assert.equal((await wgraj([plik('a', 5)], true)).ok, false); padnie = 0;
  // nowa wersja narzędzia weszła w trakcie pytania: nikt nie czeka już na odpowiedź, więc nic nie idzie i nic do niej nie trafia
  e.frame = 'stara'; { const w = S.f.oknoWgraj(e, { id: 7, pliki: [plik('a', 5)] }); wyslane.length = odp.length = slowa.length = 0; await new Promise((r) => setTimeout(r, 5)); e.frame = 'nowa'; zamknij(true); await w; assert.deepEqual([wyslane.length, odp.length, slowa.length, e.wgrywa], [0, 0, 1, false]); }
  for (const zle of [[], [plik('x', 5000001)], [{ nazwa: 'x', bajty: 'tekst' }], 'nie', null]) { assert.equal((await wgraj(zle, true)).ok, false); assert.equal(pytania.length, 0); }
  S.miejsceJa = false; assert.equal((await wgraj([plik('a.glb', 9)], true)).ok, false); assert.deepEqual([pytania.length, wyslane.length], [0, 0], 'gościa nawet nie pyta'); S.miejsceJa = true;
  const pierwszy = S.f.oknoWgraj(e, { id: 1, pliki: [plik('a', 5)] }); pytania.length = 0; await new Promise((r) => setTimeout(r, 5)); await S.f.oknoWgraj(e, { id: 2, pliki: [plik('b', 5)] }); assert.equal(pytania.length, 1, 'jedno pytanie naraz'); zamknij(false); await pierwszy;
  const zebrak = (e.wgrywaNie = []); for (let k = 0; k < 6; k++) await wgraj([plik('a.glb', 9)], false); assert.equal(e.wgrywaNie.length, 3); assert.deepEqual([pytania.length, odp[0].ok], [0, false], 'po trzech odmowach w minucie narzędzie już nie pyta'); e.wgrywaNie = e.wgrywaNie.map((x) => x - 61e3); assert.equal((await wgraj([plik('a.glb', 9)], true)).ok, true); assert.deepEqual([e.wgrywaNie.length, zebrak.length], [0, 0]);
  for (let k = 0; k < 50; k++) S.f.oknoPlikPamietaj('n:' + k, Promise.resolve({ bajty: new ArrayBuffer(1500000) })); await new Promise((r) => setTimeout(r, 5)); assert.ok(S.f.waga() <= 60e6 && S.f.OKNO_PLIKI.has('n:49') && !S.f.OKNO_PLIKI.has('n:0'), 'pamięć plików ma granicę, a najnowsze zostają'); await assert.rejects(S.f.oknoPlikPamietaj('n:x', Promise.reject(new Error('sieć')))); assert.equal(S.f.OKNO_PLIKI.has('n:x'), false);
});
