// Klocki Jaskini dla narzędzi agentów (worker/klocki-goscia.mjs): gdzie dom je wstawia, czego nie zmieniają i czego nie robią.
// KG1-KG4: miejsce wstawki (po <head>, po doctype, na początku fragmentu, nie w <header>), jeden raz.
// KG5: style mają zerową szczegółowość i nie sięgają sieci; skrypt słucha tylko look od rodzica i niczego nie pyta.
// Trasę /gosc/<zapis> (kod z klockami w tej samej piaskownicy) sprawdza srodowisko.test.mjs przy kodzie gościa z zasiewu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { zKlockami, WSTAWKA_KLOCKOW, WERSJA_KLOCKOW } from './klocki-goscia.mjs';

const ile = (s, w) => s.split(w).length - 1;

test('KG1. wstawka idzie zaraz po <head> (także z atrybutami) i tylko raz', () => {
  const html = '<!doctype html><html lang="pl"><head data-x="1"><title>T</title></head><body>b</body></html>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('<!doctype html><html lang="pl"><head data-x="1">' + WSTAWKA_KLOCKOW + '<title>'));
  assert.equal(zKlockami(w), w, 'drugie podanie nie dokłada drugiej wstawki');
  assert.equal(ile(w, 'id="jaskinia-klocki"'), 1);
  assert.equal(w.replace(WSTAWKA_KLOCKOW, ''), html, 'poza wstawką kod narzędzia zostaje bajt w bajt');
});

test('KG2. bez <head>: wstawka po <!doctype>, nigdy przed nim (tryb dziwactw)', () => {
  const html = '  <!DOCTYPE html>\n<p>tylko akapit</p>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('  <!DOCTYPE html>' + WSTAWKA_KLOCKOW));
  assert.ok(w.endsWith('\n<p>tylko akapit</p>'));
});

test('KG3. sam fragment HTML: wstawka na początku', () => {
  assert.equal(zKlockami('<div>x</div>'), WSTAWKA_KLOCKOW + '<div>x</div>');
  assert.equal(zKlockami(''), WSTAWKA_KLOCKOW);
  assert.equal(zKlockami(null), null);
});

test('KG4. <header> to nie <head>', () => {
  const html = '<!doctype html><body><header>nagłówek</header></body>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('<!doctype html>' + WSTAWKA_KLOCKOW + '<body><header>'));
});

test('KG5. style o zerowej szczegółowości, bez sieci; skrypt tylko dla look od rodzica', () => {
  const css = /<style id="jaskinia-klocki"[^>]*>([\s\S]*?)<\/style>/.exec(WSTAWKA_KLOCKOW)[1];
  const js = /<script id="jaskinia-wyglad">([\s\S]*?)<\/script>/.exec(WSTAWKA_KLOCKOW)[1];
  assert.ok(WSTAWKA_KLOCKOW.includes(`data-wersja="${WERSJA_KLOCKOW}"`));
  // każda reguła (poza @media) zaczyna się od :where(, więc własny styl narzędzia zawsze wygrywa
  const reguly = css.replace(/@media[^{]*\{([^{}]*\{[^}]*\})*\}/g, '').split('}').map((r) => r.trim()).filter(Boolean);
  assert.ok(reguly.length >= 15);
  for (const r of reguly) assert.match(r, /^:where\(/, 'reguła bez :where(): ' + r.slice(0, 60));
  assert.doesNotMatch(css, /url\(|@import|https?:/i, 'klocki nie sięgają sieci (piaskownica i tak by je zatrzymała)');
  assert.doesNotMatch(js, /fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|eval|Function\(|postMessage|importScripts|document\.cookie/);
  assert.match(js, /e\.source!==parent/);
  assert.match(js, /d\.type!=="look"/);
  assert.ok(WSTAWKA_KLOCKOW.length < 4500, 'wstawka ma zostać mała: ' + WSTAWKA_KLOCKOW.length);
});

