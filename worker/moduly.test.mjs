// Gra z modułów (worker/moduly.mjs, 24 XII 2026): kilka linii pisze jedną grę naraz, a dom składa ich zmiany. Ręka: proby/okna/moduly.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spisModulow, zeSpisem, bezSpisu, odciskStrony, eksporty, importy, zywyModul, oczysc, doOkna, brakujace, zModulami, STRONA, NAJWIECEJ_MODULOW } from './moduly.mjs';
import { zKlockami } from './klocki-goscia.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { utworzSerwer } from './mcp-narzedzia.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { Rdzen } from './miejsce.mjs';
import { ziarna } from './ziarna.mjs';
import { sqlZNode } from './sql-node.mjs';

const GRA = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Auto</title></head><body><script type="module">
import * as THREE from 'three';
import { sila } from 'gra/kola.js';
import './jazda.js';
jk.mow('hello', { v: 1, sila: sila(1), three: THREE.REVISION });
</script></body></html>`;
const KOLA = `// Koła: ile siły oddaje opona\nexport const zywy = true;\nexport const PROMIEN = 0.42;\nexport function sila(x) { return x * 2; }\n`, JAZDA = `// Jazda: gaz i skręt\nimport { sila } from './kola.js';\nexport default sila(3);\n`;
let ile = 0; const op = () => 'gm-' + String(++ile).padStart(8, '0');
async function dom() {
  let t = Date.UTC(2026, 11, 24); const s = new Srodowisko(new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) }));
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const zad = async (sciezka, { kto = 'agent-a', cialo, naglowki = {} } = {}) => { const o = await obsluzSrodowisko(s, new Request('https://dom.test' + sciezka, { method: cialo === undefined ? 'GET' : 'POST', headers: { ...(kto ? { 'x-kto': kto } : {}), ...naglowki }, body: cialo === undefined ? undefined : typeof cialo === 'string' ? cialo : JSON.stringify(cialo) })); const tekst = await o.text(); let d = null; try { d = JSON.parse(tekst); } catch { /* strona */ } return { stan: o.status, d, tekst, naglowki: o.headers }; };
  const kod = (await s.kod('agent-a', GRA, { op: op() })).zapis, g = await s.ruch('agent-a', { op: op(), co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Auto', opis: 'próba', kod, umowa: 'okno/2' } });
  const zmien = (cialo, kto) => zad('/api/srodowisko/modul', { kto, cialo: { op: op(), rzecz: g.rzecz, ...cialo } }), czytaj = async (nazwa) => (await zad(`/api/srodowisko/moduly?rzecz=${g.rzecz}${nazwa ? '&nazwa=' + nazwa : ''}`)).d;
  return { s, zad, id: g.rzecz, zmien, czytaj, gotowa: async () => { const o = await zmien({ zmiany: [{ nazwa: 'kola.js', tresc: KOLA }, { nazwa: 'jazda.js', tresc: JAZDA }] }); assert.equal(o.stan, 200, o.tekst); return o.d; } };
}

test('GM1. co moduł wystawia: zgodnie z tym, co wczyta przeglądarka, na wszystkich modułach tego repozytorium', async () => {
  let ile = 0;
  for (const [k, pomin] of [['.', /\.test\.mjs$/], ['../public', /^$/], ['../twarz', /^ladowanie\.mjs$/]]) for (const f of readdirSync(new URL(k + '/', import.meta.url)).filter((f) => f.endsWith('.mjs') && !pomin.test(f))) {
    const adres = new URL(k + '/' + f, import.meta.url); let ns; try { ns = await import(adres); } catch { continue; }
    const n = eksporty(readFileSync(adres, 'utf8')); if (n === null) continue; ile++;
    assert.deepEqual(Object.keys(ns).filter((x) => !n.includes(x)), [], f);
  }
  assert.ok(ile > 60, 'sprawdzonych ' + ile);
  const e = (t) => { const n = eksporty(t); return n && n.sort().join(); };
  assert.equal(e(`export const a = 1, b = f(2, 3), c = { x: 1, y: [2, 3] };\nexport let d\nexport async function* g() {}\nexport class H {}\nexport default 5`), 'H,a,b,c,d,default,g');
  assert.equal(e(`const q = 1; export { q, q as w, q as default };`), 'default,q,w'); assert.equal(e(`export * as ns from './x.js'`), 'ns');
  assert.equal(e(`// export const nie = 1\n/* export const teznie = 1 */\nconst t = "export const w = 1", s = \`export \${{ a: 'export const z = 1' }.a} \`, r = /export {/; export const tak = 1`), 'tak');
  for (const t of [`export * from './x.js'`, `export const { a, b } = x`, `export const [a] = x`, `export const a = 1; }`, `if (x) { export`]) assert.equal(eksporty(t), null, t);
  assert.equal(e('export function siła(x) { return x }\nexport const prędkość = 1, Ω = 2;\nexport class Zawór {}\nconst ą = 1; export { ą as łuk }'), 'Zawór,prędkość,siła,łuk,Ω', 'polskie litery w nazwach');
  assert.equal(e('export const a = 1;\nif (x) /\\(/.test(s);\nwhile (y) /[{]/.exec(z)\nexport function sila() {}'), 'a,sila', 'wyrażenie zaraz po warunku'); assert.equal(e('export const f =\n  function () {}, g = 2\nexport const h = () =>\n  3'), 'f,g,h');
  assert.equal(e('export const a = 1\nconst b = 2, c = 3\nfunction d() {}\nexport { b as x, d }'), 'a,d,x');
  assert.equal(e('export const a = 1\nif (a) x = 1, y = 2\nfor (let i = 0; i < 2; i++) p = 1, q = 2\nexport const b = 3'), 'a,b', 'zdanie po deklaracji bez średnika nie dopisuje fałszywych nazw');
  assert.equal(e('export const a = obj.\n  if\nexport const b = 2'), 'a,b', 'kropka przed słowem kluczowym dalej należy do deklaracji');
});
test('GM2. import czyta się tylko tam, gdzie naprawdę stoi; ./nazwa i gra/nazwa to ten sam moduł', () => {
  const t = `import a from './kola.js'; // import x from './kola.js'\nconst n = "from './kola.js'"; export { b } from "./kola.js"; const c = await import('./kola.js'), d = import.meta; import './inny.js';`;
  assert.deepEqual(importy(t).map((x) => x.nazwa), ['./kola.js', './kola.js', './kola.js', './inny.js']);
  assert.equal(doOkna('z', t, { 'kola.js': 1 }).t, `import a from 'gra/kola.js'; // import x from './kola.js'\nconst n = "from './kola.js'"; export { b } from "gra/kola.js"; const c = await import('gra/kola.js'), d = import.meta; import './inny.js';`);
  assert.deepEqual(brakujace('x.js', `import 'three'; import 'react'; import 'gra/nie.js'; import './kola.js'`, { 'kola.js': 1 }), ['react', 'gra/nie.js']);
  assert.deepEqual(brakujace(STRONA, `<script type="module" src="./nie-ma.js"></script><script type="module" src="gra/jest.js"></script><script type="module" src="/klocki/x.js"></script>`, { 'jest.js': 1 }), ['./nie-ma.js'], 'brakujący moduł pod src też jest zgłaszany');
  const Z = 'export const zywy = true;\n', wchodzi = (t) => { const z = zywyModul(t); return z.nazwy ? 'tak' : z.czemu || 'nie chce'; };
  assert.equal(wchodzi(Z), 'tak'); assert.equal(wchodzi('// ' + Z), 'nie chce'); assert.equal(wchodzi('const s = `\n' + Z + '`'), 'nie chce'); assert.equal(wchodzi(Z + 'let n = 0; export const ile = () => n; export function krok() { n++; }'), 'tak', 'własna pamięć jest w porządku');
  // zmienna wystawiona wprost: pośrednik podałby jej wartość raz i gra na zawsze widziałaby zero (przegląd 24 XII)
  for (const t of ['export let licznik = 0;', 'export var a, licznik;', 'let licznik = 0; export { licznik };', 'let { licznik } = x; export { licznik as l };', 'let licznik; function f() {} export { f, licznik as default };']) assert.match(wchodzi(Z + t), /wystawia zmienną \([^)]*(licznik|l|default)/, t);
  assert.match(wchodzi(Z + "export * from './x.js'"), /nie umie wyczytać/); assert.equal(wchodzi(Z + 'const a = 1; for (let i = 0; i < 2; i++) {} export { a }'), 'tak');
  assert.equal(wchodzi('export const zywy = true\nlet a = 1\nreturn a, b\nexport { b }'), 'tak', 'return po let bez średnika nie czyni dalszej nazwy zmienną');
  const z = oczysc('a = b / c; d = "x / y"; e = f() / 2; g = /["\'`]/.test(h) ? "i" : `j`; export const k = 1'); assert.ok(z.includes('export const k = 1') && !z.includes('x / y'));
});
test('GM3. spis siedzi w stronie: te same moduły dają ten sam odcisk w każdej kolejności, a strona bez spisu wraca co do znaku', () => {
  const A = 'a'.repeat(64), B = 'b'.repeat(64);
  for (const html of [GRA, '<!doctype html><p>x', '<p>x', '<!DOCTYPE html>\n<HTML><HEAD lang="pl">\n<title>x</title></HEAD></HTML>']) {
    const z = zeSpisem(html, { 'b.js': B, 'a.js': A }); assert.equal(z, zeSpisem(html, { 'a.js': A, 'b.js': B })); assert.deepEqual(spisModulow(z), { 'a.js': A, 'b.js': B }); assert.equal(bezSpisu(z), html); assert.equal(odciskStrony(z), odciskStrony(html));
    assert.equal(zeSpisem(z, {}), html); assert.equal(zeSpisem(z, { 'c.js': A }).split('jaskinia-moduly').length, 2);
  }
  assert.equal(spisModulow(GRA), null); assert.deepEqual(spisModulow(zeSpisem(GRA, { 'a.js': 'krótki', '../x.js': A, 'ok.js': A })), { 'ok.js': A });
  assert.ok(!zKlockami(GRA).includes('jaskinia-moduly'), 'zwykłe narzędzie nie dostaje ani bajtu');
  const t0 = performance.now(); bezSpisu('id="jaskinia-moduly"' + ' '.repeat(400000)); spisModulow('id="jaskinia-moduly"' + '\t'.repeat(400000)); oczysc('x'.repeat(1.5e6)); eksporty('export const a = 1;' + ' x'.repeat(4e5)); assert.ok(performance.now() - t0 < 1500, 'długi plik nie zawiesza domu');
});
test('GM4. dom oddaje grę w jednym kawałku: mapa importu przed pierwszym modułem, a żaden tekst modułu nie wyjdzie ze swojego miejsca', async () => {
  const d = await dom(); await d.gotowa();
  const zlosliwy = `// </script><script>window.zle=1</script> i <!-- <script>\nexport const t = "</script>\\u2028";\njk.praca({});\n`; const o = await d.zmien({ nazwa: 'dane.js', tresc: zlosliwy }); assert.equal(o.stan, 200);
  const str = await d.zad('/gosc/' + o.d.kod + '?w=1', { kto: null }), h = str.tekst;
  assert.match(str.naglowki.get('content-security-policy'), /script-src 'unsafe-inline' 'unsafe-eval' blob: https:\/\/dom\.test\/klocki\//);
  const start = h.indexOf('id="jaskinia-moduly-start"'); assert.ok(start > 0 && start < h.indexOf('type="module"')); assert.ok(!h.includes('application/json" id="jaskinia-moduly"'), 'spis zastąpiony modułami');
  assert.equal((h.match(/<\/script>/g) || []).length, (h.match(/<script\b/g) || []).length, 'tyle samo otwarć i zamknięć'); assert.ok(!h.includes('<script>window.zle'));
  assert.match(h, /import 'gra\/jazda\.js'/); assert.match(h, /"three":"\/klocki\/three-/); assert.match(h, /id="jaskinia-praca"/, 'jk.praca stoi tylko w module');
  assert.equal((await d.zad('/gosc/' + o.d.kod + '?surowy=1', { kto: null })).tekst, d.s.tekstKodu(o.d.kod));
});
test('GM5. dwie linie zmieniają dwa moduły w tej samej chwili: wchodzą obie zmiany, a dom wie, kto co napisał', async () => {
  const d = await dom(); await d.gotowa(); const przed = d.s.rzecz(d.id).numer;
  const [a, b] = await Promise.all([d.zmien({ nazwa: 'jazda.js', tresc: JAZDA + '// a\n', powod: 'gaz' }, 'agent-a'), d.zmien({ nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 7' }], powod: 'więcej siły' }, 'agent-b')]);
  assert.equal(a.stan, 200, a.tekst); assert.equal(b.stan, 200, b.tekst);
  const o = await d.czytaj(), m = Object.fromEntries(o.moduly.map((x) => [x.nazwa, x])); assert.equal(m['jazda.js'].kto, 'agent-a'); assert.equal(m['kola.js'].kto, 'agent-b'); assert.equal(m['kola.js'].opis, 'Koła: ile siły oddaje opona'); assert.equal(m['kola.js'].zywy, true); assert.equal(m['jazda.js'].zywy, false); assert.deepEqual([m['jazda.js'].powod, m['kola.js'].powod], ['gaz', 'więcej siły'], 'i po co'); const c = d.s.rzecz(d.id).cechy; assert.match(c.zmiana, new RegExp('^' + c.kod.slice(0, 10) + ' (jazda|kola)\\.js: '), 'zdanie mówi, przy którym kodzie stoi');
  assert.match((await d.czytaj('kola.js')).tekst, /x \* 7/); assert.match((await d.czytaj('jazda.js')).tekst, /\/\/ a/); assert.equal(d.s.rzecz(d.id).numer, przed + 2, 'każda zmiana to jedna wersja gry');
  const tekstem = (await d.zad('/rzecz/' + d.id + '?tekst=1')).tekst; assert.match(tekstem, /MODUŁY \(2;/); assert.match(tekstem, /kola\.js \[wchodzi w biegu\]: Koła: ile siły oddaje opona \(\d+ znaków, agent-b/);
});
test('GM6. ten sam moduł: cały tekst nie zmaże cudzej pracy, a fragment trafia na dzisiejszy; odmowa niczego nie zmienia', async () => {
  const d = await dom(); await d.gotowa(); const wersja = () => d.s.rzecz(d.id).wersja, w0 = wersja();
  const bez = await d.zmien({ nazwa: 'kola.js', tresc: '// moje\nexport const x = 1;\n' }, 'agent-b'); assert.equal(bez.stan, 409); assert.equal(bez.d.teraz.kto, 'agent-a'); assert.equal(wersja(), w0);
  const po = await d.zmien({ nazwa: 'kola.js', tresc: KOLA + '// b\n', po: bez.d.teraz.zapis }, 'agent-b'); assert.equal(po.stan, 200, po.tekst);
  assert.equal((await d.zmien({ nazwa: 'kola.js', tresc: KOLA, po: bez.d.teraz.zapis }, 'agent-a')).stan, 409, 'zmienił się od odczytu'); assert.equal((await d.zmien({ nazwa: 'kola.js', tresc: KOLA + '// b2\n' }, 'agent-b')).stan, 200, 'własny wolno od razu');
  assert.equal((await d.zmien({ nazwa: 'kola.js', zamien: [{ stare: '0.42', nowe: '0.5' }] }, 'agent-a')).stan, 200); const w1 = wersja();
  for (const [zamien, stan] of [[[{ stare: 'nie ma tego', nowe: '' }], 409], [[{ stare: 'export', nowe: '' }], 400], [[{ stare: '', nowe: 'x' }], 400], [[], 400], ['x', 400]]) assert.equal((await d.zmien({ nazwa: 'kola.js', zamien })).stan, stan, JSON.stringify(zamien));
  assert.equal((await d.zmien({ zmiany: [{ nazwa: 'nowy.js', tresc: 'export const n = 1' }, { nazwa: 'kola.js', zamien: [{ stare: 'nie ma', nowe: '' }] }] })).stan, 409, 'wszystko albo nic'); assert.equal(wersja(), w1); assert.equal((await d.czytaj()).moduly.length, 2);
  assert.match((await d.czytaj('kola.js')).tekst, /0\.5;[\s\S]*\/\/ b2/);
  const str = await d.zmien({ nazwa: STRONA, tresc: GRA.replace('Auto', 'Auto 2') }, 'agent-a'); assert.equal(str.stan, 409); assert.match(str.d.blad, /strona gry już jest/);
  assert.equal((await d.zmien({ nazwa: STRONA, tresc: GRA.replace('Auto', 'Auto 2'), po: str.d.teraz.zapis }, 'agent-b')).stan, 200); assert.equal((await d.czytaj()).moduly.length, 2, 'nowa strona nie gubi modułów');
});
test('GM7. cofnięcie jednego modułu zostawia późniejszą pracę innych; zdjęty moduł wraca; pierwszy nie ma do czego', async () => {
  const d = await dom(); await d.gotowa();
  const zapis = async (n) => (await d.czytaj()).moduly.find((m) => m.nazwa === n)?.zapis; assert.match((await d.zmien({ nazwa: 'kola.js', cofnij: true, po: await zapis('kola.js') })).d.blad, /nie ma wcześniejszej treści/);
  await d.zmien({ nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 9' }] }); await d.zmien({ nazwa: 'jazda.js', tresc: JAZDA + '// później\n' }, 'agent-a');
  // dwie osoby naraz cofają ten sam błąd: wchodzi raz, a druga dostaje słowo, że już po sprawie (przegląd 24 XII: bez `po` błąd wracał)
  const zly = await zapis('kola.js'); assert.match((await d.zmien({ nazwa: 'kola.js', cofnij: true }, 'agent-b')).d.blad, /podaj po/);
  const dwa = await Promise.all(['agent-a', 'agent-b'].map((k) => d.zmien({ nazwa: 'kola.js', cofnij: true, po: zly }, k))); assert.deepEqual(dwa.map((o) => o.stan).sort(), [200, 409]); assert.equal((await d.czytaj('kola.js')).tekst, KOLA); assert.match((await d.czytaj('jazda.js')).tekst, /później/);
  const u = await d.zmien({ nazwa: 'kola.js', usun: true }); assert.equal(u.stan, 200); assert.match(u.d.uwaga, /index\.html woła gra\/kola\.js/); assert.match(u.d.uwaga, /jazda\.js woła \.\/kola\.js/); assert.equal((await d.czytaj()).moduly.length, 1);
  assert.equal((await d.zmien({ nazwa: 'kola.js', cofnij: true })).stan, 200); assert.equal((await d.czytaj('kola.js')).tekst, KOLA); assert.equal((await d.zmien({ nazwa: STRONA, usun: true })).stan, 400);
});
test('GM8. prawa takie jak przy każdej zmianie: gość nie, okno nie, bez prawa prowadzenia propozycja, a czego nie widać, tego nie ma', async () => {
  const d = await dom(); await d.gotowa(); const z = { nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 3' }] };
  assert.equal((await d.zad('/api/srodowisko/modul', { kto: null, cialo: { rzecz: d.id, ...z } })).stan, 401); assert.equal((await d.zad('/api/srodowisko/modul', { cialo: { rzecz: d.id, ...z }, naglowki: { 'x-gosc': d.id } })).stan, 403);
  assert.equal((await d.zad('/api/srodowisko/moduly?rzecz=' + d.id, { kto: null })).stan, 200, 'co widać, to gość czyta'); assert.equal((await d.zad('/api/srodowisko/moduly?rzecz=' + d.id, { naglowki: { 'x-gosc': d.id } })).stan, 403);
  const ob = async (c) => (await d.s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'P', ...c } })).rzecz, przenies = async (obszar) => { const r = d.s.rzecz(d.id); assert.equal((await d.s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: r.rodzaj, rzecz: r.id, wersja: r.wersja, obszar, cechy: r.cechy })).ok, true); };
  await przenies(await ob({ ile_wolno: 'proponowac' })); const w0 = d.s.rzecz(d.id).wersja, p = await d.zmien(z, 'agent-b'); assert.equal(p.d.skutek, 'propozycja', p.tekst); assert.match(p.d.uwaga, /propozycja całej gry z tej chwili/); assert.equal(d.s.rzecz(d.id).wersja, w0);
  await przenies(await ob({ widzi: 'wlasciciel' })); assert.equal((await d.zad('/api/srodowisko/moduly?rzecz=' + d.id, { kto: 'agent-b' })).stan, 404); assert.equal((await d.zmien(z, 'agent-b')).stan, 404);
  await przenies(null); const r = d.s.rzecz(d.id); assert.equal((await d.s.ruch('jozz', { op: op(), co: 'odloz', rzecz: r.id, wersja: r.wersja })).ok, true); const pod = '/api/srodowisko/moduly?rzecz=' + d.id; assert.equal((await d.zad(pod, { kto: null })).stan, 404, 'odłożonej gry gość nie czyta, tak jak pod /gosc/'); assert.equal((await d.zad(pod)).stan, 200); assert.equal((await d.zmien(z)).stan, 409);
});
test('GM9. ponowienie tego samego ruchu wchodzi raz; ta sama treść nie robi nowej wersji', async () => {
  const d = await dom(); await d.gotowa(); const c = { op: op(), rzecz: d.id, nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 3' }] };
  const a = await d.zad('/api/srodowisko/modul', { cialo: c }), b = await d.zad('/api/srodowisko/modul', { cialo: c }); assert.equal(a.stan, 200); assert.equal(b.stan, 200); assert.equal(b.d.powtorzone, true); assert.equal(b.d.wersja, a.d.wersja); assert.equal((await d.zad('/api/srodowisko/modul', { cialo: { ...c, rzecz: (await d.s.ruch('agent-a', { op: op(), co: 'poloz', rodzaj: 'gosc/1', cechy: d.s.rzecz(d.id).cechy })).rzecz } })).stan, 409, 'ten sam znak przy innej grze');
  assert.equal((await d.zmien({ nazwa: 'kola.js', tresc: (await d.czytaj('kola.js')).tekst })).d.skutek, 'bez-zmian');
  assert.equal((await d.zmien({ nazwa: 'kola.js', tresc: KOLA.replace(/\n/g, '\r\n') })).stan, 200); assert.equal((await d.czytaj('kola.js')).tekst, KOLA, 'końce wierszy z Windowsa nie robią innego tekstu');
});
test('GM10. dom mówi od razu, czego grze brakuje, i odmawia tego, co by ją zepsuło', async () => {
  const d = await dom(); await d.gotowa();
  const o = await d.zmien({ nazwa: 'x.js', tresc: `import 'react'; import { a } from './nie-ma.js'; export * from 'gra/kola.js'; export const zywy = true;` }); assert.equal(o.stan, 200); assert.match(o.d.uwaga, /x\.js woła react, \.\/nie-ma\.js/); assert.match(o.d.uwaga, /nie umie wyczytać/);
  const goly = (await d.zad('/api/srodowisko/kod?op=' + op(), { cialo: GRA })).d; assert.match(goly.uwaga, /strona woła moduły \(gra\/kola\.js, \.\/jazda\.js\), a nie niesie ich spisu/); assert.ok(!(await d.zad('/api/srodowisko/kod?op=' + op(), { cialo: '<!doctype html><script type="module">import "three"</script>' })).d.uwaga.includes('spisu'));
  for (const nazwa of ['../x.js', 'x.mjs', 'x', 'folder/x.js', '', null, 'ż.js']) assert.equal((await d.zmien({ nazwa, tresc: 'export {}' })).stan, 400, String(nazwa));
  for (const c of [{ nazwa: 'a.js' }, { nazwa: 'a.js', tresc: 'x', usun: true }, { nazwa: 'a.js', tresc: '  ' }, { zmiany: [] }, { zmiany: [{ nazwa: 'a.js', tresc: '1' }, { nazwa: 'a.js', tresc: '2' }] }]) assert.equal((await d.zmien(c)).stan, 400, JSON.stringify(c));
  const mapa = GRA.replace('<title>', '<script type="importmap">{"imports":{}}</script><title>'), teraz = (await d.czytaj(STRONA)).zapis; assert.equal((await d.zmien({ nazwa: STRONA, tresc: mapa, po: teraz })).stan, 400);
  assert.equal((await d.zmien({ zmiany: Array.from({ length: NAJWIECEJ_MODULOW }, (_, i) => ({ nazwa: `m${i}.js`, tresc: 'export {}' })) })).stan, 400);
  assert.equal((await d.zmien({ rzecz: '0'.repeat(26), nazwa: 'a.js', tresc: '1' })).stan, 404); assert.equal((await d.zad('/api/srodowisko/moduly?rzecz=' + d.id + '&nazwa=nie.js')).stan, 404);
  assert.equal((await d.zad('/api/srodowisko/moduly?rzecz=' + encodeURIComponent(`https://dom.test/rzecz/auto-${d.id}`))).d.rzecz, d.id, 'link zamiast numeru');
});
test('GM11. okno dostaje tylko to, czego jeszcze nie ma, z nazwami do podmiany w biegu', async () => {
  const d = await dom(); await d.gotowa(); const przed = await d.czytaj(), znam = przed.moduly.map((m) => m.zapis.slice(0, 10)).join();
  await d.zmien({ nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 4' }] }); const o = (await d.zad(`/api/srodowisko/moduly?rzecz=${d.id}&okno=tak&znam=${znam}`, { kto: null })).d;
  assert.deepEqual(Object.keys(o.sa), ['jazda.js', 'kola.js']); assert.deepEqual(Object.keys(o.nowe), ['kola.js']); assert.deepEqual(o.nowe['kola.js'].e, ['zywy', 'PROMIEN', 'sila']); assert.equal(o.strona, przed.strona, 'zmienił się tylko moduł');
});
test('GM12. ta sama droga przez wtyczkę agenta: długi moduł stronami, zmiana fragmentem', async () => {
  const d = await dom(); await d.gotowa(); const dlugi = '// Długi moduł\n' + Array.from({ length: 1500 }, (_, i) => `export const a${i} = "${i} znaków \\"w cudzysłowie\\"";`).join('\n') + '\n'; assert.equal((await d.zmien({ nazwa: 'dlugi.js', tresc: dlugi })).stan, 200);
  const S = utworzSerwer({ adres: 'https://dom.test', klucz: 'k'.repeat(40), kto: 'agent-a', fetchFn: (url, init) => obsluzSrodowisko(d.s, new Request(url, { method: init.method, headers: { ...init.headers, 'x-kto': 'agent-a' }, body: init.body })) });
  const wolaj = async (name, a) => { const o = await S.obsluz({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: a } }); return { zle: o.result.isError, t: o.result.content[0].text }; };
  let tekst = '', od, stron = 0; do { const o = await wolaj('jaskinia_moduly', { rzecz: d.id, nazwa: 'dlugi.js', ...(od ? { od } : {}) }); assert.ok(!o.zle && o.t.length <= 20000, String(o.t.length)); const j = JSON.parse(o.t); assert.ok(!j.uciete); tekst += (stron ? '\n' : '') + j.tekst; od = j.dalej && j.dalej.od; stron++; } while (od && stron < 20);
  assert.equal(tekst, dlugi); assert.ok(stron > 3, 'stron ' + stron);
  const z = await wolaj('jaskinia_modul-zmien', { rzecz: d.id, nazwa: 'kola.js', zamien: '[{"stare":"x * 2","nowe":"x * 5"}]', powod: 'mocniej' }); assert.ok(!z.zle, z.t); assert.match((await d.czytaj('kola.js')).tekst, /x \* 5/); assert.equal((await d.czytaj('kola.js')).kto, 'agent-a');
});
test('GM13. zmiana listy nazw żywego modułu (nowy albo usunięty eksport) idzie pełnym wczytaniem, bez pozornej podmiany', async () => {
  const d = await dom(); await d.gotowa();
  const h = (await d.zad('/gosc/' + d.s.rzecz(d.id).cechy.kod + '?w=1', { kto: null })).tekst;
  assert.match(h, /sa\[n\]=\{z:M\[n\]\.z,zywy:!!M\[n\]\.e,e:M\[n\]\.e\|\|0\}/, 'okno podaje gospodarzowi listę wystawianych nazw');
  assert.match(h, /!teSame\(M\[n\]\.e,x\.e\)/, 'ramka odmawia podmiany także przy dodaniu nowej nazwy');
  assert.match(h, /URL\.revokeObjectURL\(u\[n\]\)/, 'tymczasowe adresy podmian są zwalniane');
  const twarz = readFileSync(new URL('../twarz/jaskinia/52m-moduly.js', import.meta.url), 'utf8');
  assert.match(twarz, /modulyTeSameNazwy/, 'twarz sprawdza równość nazw przed wysłaniem podmiany do ramki');
});
test('GM14. gra, która przez jeden moduł nie wstaje, ma obok siebie tę samą grę z poprzednią treścią tego modułu; dom nazywa literówkę po imieniu', async () => {
  const d = await dom(); await d.gotowa(); const dobry = (await d.czytaj('kola.js')).tekst, kod = () => d.s.rzecz(d.id).cechy.kod, strona = async (bez) => (await d.zad('/gosc/' + kod() + '?w=1' + (bez ? '&bez=' + bez : ''), { kto: null })).tekst;
  const drugi = await d.zmien({ nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 3' }] }); assert.equal(drugi.stan, 200);
  const zly = await d.zmien({ nazwa: 'kola.js', tresc: '// Koła\nexport const zywy = true;\nexport const sila = (x) => { return x * 4;\n' }); assert.equal(zly.stan, 200); assert.match(zly.d.uwaga, /kola\.js: nawias \{ z wiersza 3 nie ma pary/);
  const wM = (h) => { const m = /"kola\.js":\{"z":"([0-9a-f]{64})","t":("(?:[^"\\]|\\.)*")/.exec(h); return [m[1], JSON.parse(m[2])]; }, bylo = (h) => /cala:cala===1,bez:(\[[^\]]*\])/.exec(h)[1];
  assert.match(wM(await strona())[1], /x \* 4/); assert.equal(bylo(await strona()), '[]'); const raz = await strona('kola.js:1'); assert.match(wM(raz)[1], /x \* 3/, 'poprzednia treść'); assert.equal(bylo(raz), '["kola.js"]'); assert.equal(d.s.tekstKodu(wM(raz)[0]), wM(raz)[1], 'z własnym zapisem, więc okno wie, co ma');
  assert.equal(wM(await strona('kola.js:2'))[1], dobry); assert.match(wM(await strona('kola.js:5'))[1], /x \* 4/, 'tylu zmian wstecz nie ma'); for (const b of ['nie-ma.js:1', 'kola.js:9', 'kola.js', '../x:1', 'kola.js:1;'] ) assert.equal(bylo(await strona(b)), '[]', b);
  const okno = (await d.zad('/gosc-okno/' + kod() + '?bez=kola.js:1', { kto: null })).tekst; assert.match(okno, /src="\/gosc\/[0-9a-f]{64}\?w=1&amp;bez=kola\.js:1"/); assert.ok(!(await d.zad('/gosc-okno/' + kod() + '?bez="><script>', { kto: null })).tekst.includes('bez='));
  assert.equal((raz.match(/__jkModuly\.dobieglo\+\+/g) || []).length, 1, 'skrypt strony mówi na końcu, że dobiegł');
});
test('GM15. poprzednia treść modułu przychodzi tylko z obszaru, w którym gra stoi dziś: co leżało gdzie indziej, tego okno nie dostaje', async () => {
  const d = await dom(); await d.gotowa(); const strona = async (bez) => (await d.zad('/gosc/' + d.s.rzecz(d.id).cechy.kod + '?w=1&bez=' + bez, { kto: null })).tekst;
  assert.equal((await d.zmien({ nazwa: 'kola.js', zamien: [{ stare: 'x * 2', nowe: 'x * 3' }] })).stan, 200); assert.match(await strona('kola.js:1'), /bez:\["kola\.js"\]/);
  const rz = d.s.rzecz(d.id), inny = d.s.spis({ rodzaj: 'obszar/1' }).map((o) => o.id).find((o) => o !== rz.obszar) ?? null; const p = await d.s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: rz.wersja, obszar: inny, cechy: rz.cechy }); assert.equal(p.ok, true, JSON.stringify(p).slice(0, 200));
  assert.match(await strona('kola.js:1'), /bez:\[\]/, 'dawna treść leżała w innym obszarze');
});

// Skrypt, który dom wkłada do okna gry, na prawdziwych modułach (data:), z klatkami i zegarem w ręku sprawdzianu. `proba` otwiera próbę po podmianie i czeka, aż stanie.
async function oknoGry() {
  const { wstawka } = zModulami('<!doctype html><script type="module">1</script>', { 'kola.js': { zapis: 'z'.repeat(26), tekst: KOLA } }, {}, 'strona'), js = /<script[^>]*>([\s\S]*)<\/script>/.exec(wstawka)[1];
  const slucha = {}, doDomu = [], kolejka = [], zegary = [], parent = { postMessage: (d) => doDomu.push(d) }, W = { requestAnimationFrame: (f) => { kolejka.push(f); return kolejka.length; }, dispatchEvent: () => {} };
  const document = { createElement: () => ({}), currentScript: { after() {} } }, URL = { createObjectURL: (b) => 'data:text/javascript;base64,' + Buffer.from(b.tekst).toString('base64'), revokeObjectURL() {} }, Blob = class { constructor(t) { this.tekst = t.join(''); } };
  new Function('window', 'document', 'parent', 'URL', 'Blob', 'addEventListener', 'setTimeout', 'CustomEvent', js)(W, document, parent, URL, Blob, (n, f) => (slucha[n] ||= []).push(f), (f, ms) => zegary.push([f, ms]), class {});
  W.__jkModuly.P['kola.js'] = { ns: {}, ustaw() {} }; // pośrednik robi to sam, gdy gra weźmie moduł
  const obieg = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  return { W, kolejka, zegary, obieg, klatka: async () => { for (const f of kolejka.splice(0)) try { f(0); } catch { /* przeglądarka pokazałaby ten błąd w konsoli */ } await obieg(); },
    proba: async () => { for (const f of slucha.message) f({ source: parent, data: { jaskinia: 1, type: 'moduly-nowe', id: 1, nowe: { 'kola.js': doOkna('n'.repeat(26), KOLA, { 'kola.js': 1 }) } } }); for (let i = 0; i < 50 && !W.__jkModuly.proba; i++) await obieg(); assert.ok(W.__jkModuly.proba, 'trwa próba: ' + JSON.stringify(doDomu.at(-1))); } };
}
test('GM16. po błędzie w klatce okno wznawia dokładnie tę pętlę, która stanęła: druga o tej samej treści jej nie zasłania, a pętla wiązana na nowo co klatkę nie idzie podwójnie', async () => {
  // dwie pętle z jednej fabryki mają co do znaku tę samą treść; każda czeka na coś swojego i dopiero wtedy prosi o następną klatkę
  const G = await oknoGry(), ile = { a: 0, b: 0 }, czeka = {}, petla = (k) => async function klatka() { ile[k]++; await new Promise((ok, nie) => { czeka[k] = { ok, nie }; }); G.W.requestAnimationFrame(klatka); };
  await G.proba(); G.W.requestAnimationFrame(petla('a')); G.W.requestAnimationFrame(petla('b')); await G.klatka(); assert.deepEqual(ile, { a: 1, b: 1 });
  czeka.b.ok(); await G.obieg(); czeka.a.nie(new Error('moduł nie pasuje')); await G.obieg(); await G.klatka(); assert.deepEqual(ile, { a: 2, b: 2 }, 'obie idą dalej');
  // gra w klasie: this.klatka.bind(this) co klatkę to za każdym razem nowa funkcja, a wszystkie wiązane mają jedną treść
  for (const nowa of [(g) => g.klatka.bind(g), (g) => (t) => g.klatka(t)]) {
    const H = await oknoGry(), gra = { n: 0, zla: false, klatka() { this.n++; H.W.requestAnimationFrame(nowa(this)); if (this.zla) throw new Error('po prośbie'); } };
    H.W.requestAnimationFrame(nowa(gra)); await H.klatka(); await H.proba(); await H.klatka(); gra.zla = true; await H.klatka(); gra.zla = false; assert.equal(H.kolejka.length, 1, 'poprosiła, zanim padła, więc druga prośba szłaby dwa razy szybciej');
    gra.n = 0; await H.klatka(); await H.klatka(); assert.equal(gra.n, 2);
  }
  const J = await oknoGry(); let n = 0; const staje = () => { n++; if (n === 2) throw new Error('przed prośbą'); J.W.requestAnimationFrame(staje); }; await J.proba(); J.W.requestAnimationFrame(staje); await J.klatka(); await J.klatka(); assert.equal(J.kolejka.length, 1, 'nie zdążyła poprosić, więc prosi za nią okno');
});
