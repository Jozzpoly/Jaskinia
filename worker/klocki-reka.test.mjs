// Jedna ręka przez ścianę między oknami (27 XII 2026, Opus Code). Ręka w prawdziwej przeglądarce: proby/reka/przez-okna.cjs; tu granice, które ma trzymać sam kod.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { zKlockami } from './klocki-goscia.mjs';
import { WSTAWKA_REKI, maReke } from './klocki-reka.mjs';

const T = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const kod = /<script id="jaskinia-reka">([\s\S]*)<\/script>$/.exec(WSTAWKA_REKI)[1];

test('dostaje ją tylko narzędzie, które zna przeciąganie, i raz', () => {
  const bez = '<!doctype html><html><head></head><body><button>a</button></body></html>', z = bez.replace('<button>', '<button draggable="true">');
  assert.ok(!maReke(bez)); assert.ok(!zKlockami(bez).includes('jaskinia-reka')); assert.ok(maReke(z)); assert.equal(zKlockami(z).split('id="jaskinia-reka"').length, 2);
  for (const n of ['tekstury', 'gif-maker', 'edytor-mapy']) assert.ok(maReke(T(`public/narzedzia/${n}/guest.html`)), n + ' bierze pliki, więc bierze też rzeczy');
});

test('kod jest poprawny, nie pyta sieci, nie pisze w pamięci i mówi tylko do rodzica', () => {
  new vm.Script(kod); assert.doesNotMatch(kod, /fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|eval\(|Function\(|importScripts|document\.cookie|https?:/); assert.equal(kod.split('postMessage').length, 2); assert.match(kod, /if \(e\.source === parent\) przyjmij\(e\.data\)/); assert.equal(kod.split("addEventListener('message'").length, 2); assert.match(kod, /\[\]\.some\.call\(dt\.types, zna\) \|\| umie\(dt\.files\)/); assert.ok(!kod.includes('</script'));
  assert.ok(WSTAWKA_REKI.length < 24000, 'ma zostać mała: ' + WSTAWKA_REKI.length);
});

test('treść wychodzi z narzędzia dopiero przy puszczeniu, a chwyt zaczyna tylko prawdziwa ręka', () => {
  const chwyt = kod.slice(kod.indexOf('function chwyt'), kod.indexOf('function ruszyl')), niose = kod.slice(kod.indexOf("mow('niose'"), kod.indexOf('function bezKliku')); assert.match(chwyt, /!e\.isTrusted/); assert.doesNotMatch(niose, /dane: |pliki: N\.pliki[^.]/); assert.equal(kod.split('dane: n.dane').length, 2); assert.match(kod, /oddaj = function \(l\) \{ mow\('pusc', \{ nr: n\.nr, x: gdzie\.x, y: gdzie\.y, dane: n\.dane, pliki: l \}\)/); assert.match(kod, /if \(!gdzie\) \{ mow\('odloz', \{ nr: n\.nr \}\)/);
  const twarz = T('twarz/jaskinia/58e-z-okna.js'); assert.match(twarz, /!niesReka\(e\)/, 'niesienie zaczyna się tylko w oknie, w którym jest ręka'); assert.match(twarz, /niesReka = e => rekaTu\(e\)/); assert.match(twarz, /NIES_MAX/);
});
test('RK4. pole na plik mówi, co narzędzie umie, a wątpliwość rozstrzyga na „tak”', () => {
  const i = kod.indexOf('function umie(l)'), f = kod.slice(i, kod.indexOf("addEventListener('message'", i)), umie = (pola, ...pliki) => vm.runInNewContext(`${f}; umie(l)`, { D: { querySelectorAll: () => pola.map((accept) => ({ accept })) }, l: pliki.map(([name, type = '']) => ({ name, type })) });
  for (const [pola, plik] of [[[], ['a.glb']], [[''], ['a.glb']], [['*/*'], ['a.glb']], [['*'], ['a']], [['image/*, '], ['a.PNG']], [['image/png'], ['a', 'image/PNG']], [['.PNG'], ['A.png']], [[' .bbmodel ,.json'], ['Wóz.BBMODEL']], [['application/zip'], ['a.vox']], [['.json', 'image/*'], ['x.webp']], [['text/plain'], ['a.txt', 'text/plain;charset=utf-8']], [['image/png, '], ['TREE.PNG']], [['audio/*'], ['track.wav']], [['image/*'], ['blob']], [['.png'], ['blob']], [['image/*'], ['a.vox']], [['image/png'], ['blob', 'image/png']]]) assert.equal(umie(pola, plik), true, JSON.stringify([pola, plik]));
  for (const [pola, plik] of [[['.json,application/json'], ['Wóz.bbmodel']], [['image/*'], ['Wóz.bbmodel']], [['image/*'], ['a.glb', 'model/gltf-binary']], [['.png'], ['a.webp', 'image/webp']], [['image/png'], ['a', 'text/plain']], [['.png'], ['a.vox']], [['audio/*'], ['a.png']]]) assert.equal(umie(pola, plik), false, JSON.stringify([pola, plik]));
  assert.equal(umie(['.json'], ['a.png'], ['b.json']), true, 'wystarczy jeden, który umie');
});
