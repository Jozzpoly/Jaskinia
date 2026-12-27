// Wybór pliku po namyśle: kto dostaje ten klocek i co w nim nie może się znaleźć. Ręką: proby/reka/wybor-pliku.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { WSTAWKA_PLIKU, maPlik } from './klocki-plik.mjs';
import { zKlockami } from './klocki-goscia.mjs';

const T = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('WP1. klocek idzie tylko do kodu, który ma pole na plik', () => {
  const bez = '<!doctype html><body><button>Graj</button><script>x.type = "text"</script>', z = '<!doctype html><body><input type="file">';
  assert.ok(!maPlik(bez)); assert.ok(!zKlockami(bez).includes('jaskinia-plik')); assert.ok(maPlik(z)); assert.equal(zKlockami(z).split('id="jaskinia-plik"').length, 2); assert.ok(maPlik("el('input', { type: 'file' })"));
  for (const n of ['tekstury', 'gif-maker', 'edytor-mapy']) assert.ok(maPlik(T(`public/narzedzia/${n}/guest.html`)), n);
});
test('WP2. mówi tylko do rodzica, a folder i pole z dotknięciem zostawia przeglądarce', () => {
  const kod = /<script id="jaskinia-plik">([\s\S]*)<\/script>$/.exec(WSTAWKA_PLIKU)[1]; new vm.Script(kod);
  assert.doesNotMatch(kod, /fetch|XMLHttpRequest|localStorage|eval\(|Function\(|https?:/); assert.match(kod, /e\.source !== parent/); assert.match(kod, /this\.webkitdirectory \|\| !a \|\| a\.isActive/); assert.ok(WSTAWKA_PLIKU.length < 2600, String(WSTAWKA_PLIKU.length));
});
test('WP3. Jaskinia otwiera wybór tylko zaraz po ręce w tym oknie, a pliki idą do niego, nie do każdego', () => {
  const o = T('twarz/jaskinia/52d-okno-rzecz.js'), f = o.slice(o.indexOf('function wyborPliku'), o.indexOf('/* the note under the pointer')); assert.match(f, /Date\.now\(\) - \(e\.rekaT \|\| 0\) > 1500 \|\| e\.rekaGdzieIndziej/);
  assert.ok(/const LIVE_POUFNE = \/\^\([^)]*wybor-pliku/.test(T('twarz/jaskinia/52-przyrzady.js')));
});
