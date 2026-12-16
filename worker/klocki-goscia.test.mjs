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
  assert.doesNotMatch(js, /fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|eval|Function\(|importScripts|document\.cookie/);
  // jedno jedyne słowo do twarzy: prośba o okno „Słowo do agentów” po Ctrl+. (KG6)
  assert.equal(ile(js, 'postMessage'), 1);
  assert.match(js, /parent\.postMessage\(\{jaskinia:1,type:"flag"\},"\*"\)/);
  assert.match(js, /e\.source!==parent/);
  assert.match(js, /d\.type!=="look"/);
  assert.ok(WSTAWKA_KLOCKOW.length < 5000, 'wstawka ma zostać mała: ' + WSTAWKA_KLOCKOW.length);
});


test('KG6. Ctrl+. w oknie narzędzia prosi twarz o okno słowa; własna obsługa narzędzia wygrywa, sama kropka nic nie robi', () => {
  const js = /<script id="jaskinia-wyglad">([\s\S]*?)<\/script>/.exec(WSTAWKA_KLOCKOW)[1];
  const uruchom = () => {
    const sluchacze = {}, wyslane = [], czeka = [];
    const okno = {}, rodzic = { postMessage: (d, cel) => wyslane.push([d, cel]) };
    const dok = { documentElement: { style: { setProperty() {} } }, pointerLockElement: null, zdjete: 0, exitPointerLock() { dok.zdjete++; } };
    new Function('window', 'parent', 'document', 'addEventListener', 'setTimeout', js)(okno, rodzic, dok, (typ, f) => { (sluchacze[typ] ||= []).push(f); }, (f) => czeka.push(f));
    const klawisz = (e, potem = () => {}) => { const x = { key: '.', ctrlKey: true, metaKey: false, altKey: false, repeat: false, defaultPrevented: false, ...e }; for (const f of sluchacze.keydown) f(x); potem(x); for (const f of czeka.splice(0)) f(); };
    return { klawisz, wyslane, dok };
  };
  const a = uruchom();
  a.klawisz({});
  assert.deepEqual(a.wyslane, [[{ jaskinia: 1, type: 'flag' }, '*']]);
  a.klawisz({ ctrlKey: false, metaKey: true });
  assert.equal(a.wyslane.length, 2, 'na Macu Cmd+.');
  for (const e of [{ ctrlKey: false }, { key: ',' }, { altKey: true }, { repeat: true }]) a.klawisz(e);
  assert.equal(a.wyslane.length, 2, 'kropka bez Ctrl, inny klawisz, AltGr i przytrzymanie nic nie wysyłają');
  a.klawisz({}, (x) => { x.defaultPrevented = true; });
  assert.equal(a.wyslane.length, 2, 'narzędzie, które użyło skrótu po swojemu, zostaje przy swoim');
  a.dok.pointerLockElement = {};
  a.klawisz({});
  assert.equal(a.dok.zdjete, 1, 'gra oddaje mysz, zanim stanie okno pisania');
  assert.equal(a.wyslane.length, 3);
});
