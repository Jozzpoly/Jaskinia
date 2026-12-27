// Klocki Jaskini dla narzędzi agentów (worker/klocki-goscia.mjs): gdzie dom je wstawia, czego nie zmieniają i czego nie robią.
// KG1-KG4: miejsce wstawki (po <head>, po doctype, na początku fragmentu, nie w <header>), jeden raz.
// KG5: style mają zerową szczegółowość i nie sięgają sieci; skrypt słucha tylko look od rodzica i niczego nie pyta.
// KG7-KG13: panele (klocki-panele.mjs): narzędzie bez oznaczonych elementów zostaje nietknięte, klawisze T i N, granica,
// zwijanie i powrót do rozmiaru, telefon (boki schodzą na dół), siatka narzędzia bez dziury także w starszej przeglądarce.
// Prawdziwa mysz, dotyk i układ strony: próba w Edge bez okna (opis w zmianie).
// Trasę /gosc/<zapis> (kod z klockami w tej samej piaskownicy) sprawdza srodowisko.test.mjs przy kodzie gościa z zasiewu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { zKlockami, WSTAWKA_KLOCKOW, WERSJA_KLOCKOW, bezWebRTC, WSTAWKA_BEZ_WEBRTC, WSTAWKA_WEJSCIA, WSTAWKA_KROJOW } from './klocki-goscia.mjs';
const ZAWSZE = WSTAWKA_KLOCKOW + WSTAWKA_WEJSCIA; // to dostaje każde narzędzie
import { WSTAWKA_PANELI } from './klocki-panele.mjs';
import { WSTAWKA_POLECEN, maPolecenia } from './klocki-polecenia.mjs';

const ile = (s, w) => s.split(w).length - 1;

test('KG1. wstawka idzie zaraz po <head> (także z atrybutami) i tylko raz', () => {
  const html = '<!doctype html><html lang="pl"><head data-x="1"><title>T</title></head><body>b</body></html>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('<!doctype html><html lang="pl"><head data-x="1">' + ZAWSZE + '<title>'));
  assert.equal(zKlockami(w), w, 'drugie podanie nie dokłada drugiej wstawki');
  assert.equal(ile(w, 'id="jaskinia-klocki"'), 1);
  assert.equal(w.replace(ZAWSZE, ''), html, 'poza wstawką kod narzędzia zostaje bajt w bajt');
});

test('KG2. bez <head>: wstawka po <!doctype>, nigdy przed nim (tryb dziwactw)', () => {
  const html = '  <!DOCTYPE html>\n<p>tylko akapit</p>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('  <!DOCTYPE html>' + WSTAWKA_KLOCKOW));
  assert.ok(w.endsWith('\n<p>tylko akapit</p>'));
});

test('KG3. sam fragment HTML: wstawka na początku', () => {
  assert.equal(zKlockami('<div>x</div>'), ZAWSZE + '<div>x</div>');
  assert.equal(zKlockami(''), ZAWSZE);
  assert.equal(zKlockami(null), null);
});

test('KG4. <header> to nie <head>', () => {
  const html = '<!doctype html><body><header>nagłówek</header></body>';
  const w = zKlockami(html);
  assert.ok(w.startsWith('<!doctype html>' + ZAWSZE + '<body><header>'));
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
  // cztery słowa do twarzy i żadnego więcej: prośba o okno „Słowo do agentów” po Ctrl+. (KG6), klawisze okna (KG11), obraz,
  // ale tylko zapytany (KG12), i „ręka weszła do tego okna” (KG19)
  assert.equal(ile(js, 'postMessage'), 4);
  for (const typ of [/parent\.postMessage\(\{jaskinia:1,type:"dotyk",po:p/, /parent\.postMessage\(\{jaskinia:1,type:"flag"\},"\*"\)/, /parent\.postMessage\(\{jaskinia:1,type:"skrot",co:c\},"\*"\)/, /parent\.postMessage\(\{jaskinia:1,type:"portret",blob:b\|\|null\},"\*"\)/]) assert.match(js, typ);
  assert.match(js, /e\.source!==parent/);
  assert.match(js, /d\.type!=="look"/);
  assert.ok(WSTAWKA_KLOCKOW.length < 5400, 'wstawka ma zostać mała: ' + WSTAWKA_KLOCKOW.length);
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

// Najmniejsza strona, jakiej potrzebują panele: drzewo z atrybutami, style z licznikiem zapisów i ręcznie puszczane klatki.
// Okno da się zmienić w trakcie (okno.w, okno.h), a element może mieć własny styl obliczony (css) i wysokość treści (tresc).
function stronaDlaPaneli(szer = 1000, wys = 700, { palec = false } = {}) {
  const zapisy = [], sluchacze = {}, klatki = [], czeka = [], zdarzenia = [], wymiar = { w: szer, h: wys };
  const styl = (kto) => new Proxy({ d: {} }, {
    get: (o, k) => k === 'setProperty' ? (n, v) => { zapisy.push(kto + ' ' + n); o.d[n] = v; } : k === 'removeProperty' ? (n) => { delete o.d[n]; } : k === 'getPropertyValue' ? (n) => o.d[n] ?? '' : k === 'getPropertyPriority' ? () => '' : k === 'wez' ? o.d : o.d[k] ?? '',
    set: (o, k, v) => { if (v !== '') zapisy.push(kto + ' ' + String(k)); o.d[k] = v; return true; },
  });
  const element = (tag) => {
    const e = { tagName: tag.toUpperCase(), at: {}, dzieci: [], get children() { return e.dzieci; }, offsetHeight: 0, tresc: 0, get scrollHeight() { return e.tresc; }, parentNode: null, style: styl(tag),
      getAttribute: (n) => n in e.at ? e.at[n] : null, setAttribute: (n, v) => { e.at[n] = String(v); }, removeAttribute: (n) => { delete e.at[n]; },
      hasAttribute: (n) => n in e.at, matches: () => false, toggleAttribute: (n, v) => { if (v) e.at[n] = ''; else delete e.at[n]; },
      appendChild: (d) => { e.dzieci.push(d); d.parentNode = e; return d; }, remove: () => { if (e.parentNode) e.parentNode.dzieci.splice(e.parentNode.dzieci.indexOf(e), 1); e.parentNode = null; },
      attachShadow: () => { const cz = {}; return { set innerHTML(v) {}, querySelector: (q) => cz[q] ||= Object.assign(element('i'), { firstChild: element('span'), setPointerCapture() {} }) }; },
      dispatchEvent: (z) => { zdarzenia.push(z); return true; } };
    return e;
  };
  const html = element('html'), body = element('body');
  const szukaj = (q) => { const m = /^\[data-jk-panel(?:=(\w+))?\]$/.exec(q), w = []; const idz = (e) => { if ('data-jk-panel' in e.at && (!m[1] || e.at['data-jk-panel'] === m[1])) w.push(e); e.dzieci.forEach(idz); }; idz(body); return w; };
  const dok = { documentElement: html, body, createElement: element, querySelectorAll: szukaj };
  const okno = {}, wyslane = [], rodzic = { postMessage: (d) => wyslane.push(d) }; let obserwator = null;
  const js = /<script id="jaskinia-panele-skrypt">([\s\S]*?)<\/script>/.exec(WSTAWKA_PANELI)[1];
  const matchMedia = () => ({ matches: palec }); if (palec) okno.matchMedia = matchMedia;
  new Function('srodowisko', 'with (srodowisko) {' + js + '}')({
    window: okno, parent: rodzic, document: dok, matchMedia, addEventListener: (t, f) => { (sluchacze[t] ||= []).push(f); }, removeEventListener: (t, f) => { sluchacze[t] = (sluchacze[t] || []).filter((x) => x !== f); }, setTimeout: (f) => czeka.push(f), requestAnimationFrame: (f) => klatki.push(f),
    MutationObserver: function (f) { obserwator = f; this.observe = () => {}; }, getComputedStyle: (e) => (e.css ? e.css(e) : { paddingBottom: '0px', display: 'block', position: 'static' }), dispatchEvent: (z) => zdarzenia.push(z),
    CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o.detail; } }, Event: class { constructor(type) { this.type = type; } }, get innerWidth() { return wymiar.w; }, get innerHeight() { return wymiar.h; } });
  const klatka = () => { obserwator(); for (const f of klatki.splice(0)) f(); };
  const klawisz = (key, e = {}, potem = () => {}) => { const x = { key, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, repeat: false, isComposing: false, defaultPrevented: false, cel: body, ...e }; x.composedPath = () => [x.cel]; for (const f of sluchacze.keydown) f(x); potem(x); for (const f of czeka.splice(0)) f(); };
  const panel = (strona, at = {}) => { const p = element('aside'); p.at = { 'data-jk-panel': strona, ...at }; return body.appendChild(p); };
  const ramy = () => body.dzieci.filter((d) => d.tagName === 'JK-RAMA');
  const rozmiar = (w, h) => { wymiar.w = w; wymiar.h = h; for (const f of sluchacze.resize) f(); };
  const powiedz = (d, source = rodzic) => { for (const f of sluchacze.message) f({ data: d, source }); };
  return { html, body, zapisy, zdarzenia, klatka, klawisz, panel, ramy, element, sluchacze, rozmiar, wyslane, powiedz };
}

test('KG7. panele idą tylko do kodu, który o nich mówi; reszta dostaje bajt w bajt to, co dotąd; skrypt bez elementów niczego nie rusza', () => {
  const stare = '<!doctype html><html><head><title>T</title></head><body><aside>bok</aside></body></html>';
  assert.equal(zKlockami(stare), stare.replace('<head>', () => '<head>' + ZAWSZE));
  for (const nowe of [stare.replace('<aside', '<aside data-jk-panel="lewy"'), stare + '<script>e.dataset.jkPanel="prawy"</script>']) {
    assert.ok(zKlockami(nowe).includes('<head>' + ZAWSZE + WSTAWKA_PANELI + '<title>'));
    assert.equal(ile(zKlockami(zKlockami(nowe)), 'id="jaskinia-panele"'), 1);
  }
  assert.match(WSTAWKA_PANELI, /^<style id="jaskinia-panele">:where\(/);
  assert.doesNotMatch(WSTAWKA_PANELI, /fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|eval|Function\(|importScripts|document\.cookie|url\(|https?:/, 'panele nie pytają sieci i nie piszą w pamięci przeglądarki');
  assert.equal(ile(WSTAWKA_PANELI, 'postMessage'), 1, 'do twarzy mówią jedno: jak ręka ustawiła panele (24 XII)');
  // 16 XII: 10,7 kB urosło do 12,2 kB, bo boki schodzą na dół na telefonie, a uchwyty są na palec. 24 XII: 15 kB, bo panel daje się przenieść ręką na drugą
  // stronę i na dół, a okno Jaskini pamięta, gdzie stanął. Dostaje to tylko narzędzie, które ma panele; więcej niż 15,2 kB to już osobna rozmowa. 26 XII: ta rozmowa. 25 kB, bo panele stoją w kolumnie jeden pod
  // drugim, na dole robią się z nich zakładki, Tab chowa wszystko, a układ całego stanowiska ma nazwę i wraca
  assert.ok(WSTAWKA_PANELI.length < 27000, 'panele mają zostać małe: ' + WSTAWKA_PANELI.length);
  const s = stronaDlaPaneli();
  s.body.appendChild(s.element('aside'));
  for (let i = 0; i < 3; i++) s.klatka();
  for (const f of s.sluchacze.resize) f();
  s.klawisz('n'); s.klawisz('t');
  assert.deepEqual([s.body.dzieci.length, s.zapisy, s.zdarzenia], [1, [], []]);
});

test('KG8. T przełącza lewy, N prawy; reszta narzędzia dostaje miejsce; klawisze milczą przy pisaniu; stan wraca', () => {
  const s = stronaDlaPaneli();
  const lewy = s.panel('lewy', { 'data-jk-nazwa': 'Narzędzia' }), prawy = s.panel('prawy', { 'data-jk-rozmiar': '300' }), dolny = s.panel('dolny', { 'data-jk-zwiniety': '' });
  s.klatka();
  const odstep = () => [s.html.style.paddingLeft, s.html.style.paddingRight, s.html.style.wez['--jk-dol']];
  assert.equal(s.ramy().length, 3);
  assert.deepEqual(odstep(), ['260px', '300px', '18px'], 'rozmiar domyślny, zapisany i zwinięta zakładka');
  assert.deepEqual([dolny.style.wez.display, lewy.style.wez.position, lewy.style.wez.width, prawy.style.wez.right], ['none', 'fixed', '260px', '0px']);
  assert.equal(s.zdarzenia.filter((z) => z.type === 'resize').length, 1, 'jedno resize na jedną zmianę miejsca');
  s.klatka();
  assert.equal(s.zdarzenia.length, 1, 'druga klatka bez zmiany niczego nie ogłasza');

  s.klawisz('n');
  assert.deepEqual([odstep()[1], prawy.at['data-jk-zwiniety'], prawy.at['data-jk-rozmiar']], ['18px', '', '300']);
  assert.deepEqual(s.zdarzenia.filter((z) => z.type === 'jk:panel').map((z) => z.detail), [{ strona: 'prawy', gdzie: 'prawy', nazwa: 'Panel', rozmiar: 300, zwiniety: true }]);
  s.klawisz('T');
  assert.deepEqual(odstep().slice(0, 2), ['18px', '18px'], 'CapsLock nie przeszkadza');
  s.klawisz('n'); s.klawisz('t');
  assert.deepEqual(odstep().slice(0, 2), ['260px', '300px'], 'wraca do tego samego rozmiaru');

  const pole = (tagName, type, isContentEditable = false) => ({ tagName, type, isContentEditable });
  for (const cel of [pole('INPUT', 'text'), pole('INPUT', 'number'), pole('TEXTAREA'), pole('SELECT'), pole('DIV', undefined, true)]) s.klawisz('n', { cel });
  for (const e of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }, { repeat: true }, { isComposing: true }]) s.klawisz('n', e);
  s.klawisz('n', {}, (x) => { x.defaultPrevented = true; });
  assert.equal(odstep()[1], '300px', 'pisanie, skróty i własna obsługa narzędzia zostają nietknięte');
  s.klawisz('n', { cel: pole('INPUT', 'range') });
  assert.equal(odstep()[1], '18px', 'po ruszeniu suwaka N dalej działa');

  prawy.removeAttribute('data-jk-zwiniety'); prawy.setAttribute('data-jk-rozmiar', 5000); s.klatka();
  assert.equal(odstep()[1], '540px', 'za duży zapis zostawia środkowi 200 px');
  prawy.hidden = true; s.klatka();
  assert.deepEqual([s.ramy().length, odstep()[1]], [2, ''], 'hidden chowa panel razem z ramą i oddaje miejsce');
  prawy.hidden = false; s.klatka();
  for (const p of [lewy, prawy, dolny]) p.remove();
  s.klatka();
  assert.deepEqual([s.ramy().length, ...odstep()], [0, '', '', undefined], 'bez paneli nie zostaje po nich nic');
});

test('KG9. wąskie okno desktopowe: panel bez miejsca staje się uchwytem, nie traci zapisu, a otwarty klawiszem ma pierwszeństwo', () => {
  const s = stronaDlaPaneli(540, 400);
  const lewy = s.panel('lewy'), prawy = s.panel('prawy');
  s.klatka();
  const odstep = () => [s.html.style.paddingLeft, s.html.style.paddingRight];
  assert.deepEqual(odstep(), ['260px', '18px'], 'oba się nie mieszczą: drugi czeka jako uchwyt');
  assert.equal('data-jk-zwiniety' in prawy.at, false, 'zapisany stan panelu zostaje: otwarty');
  s.klawisz('n');
  assert.deepEqual(odstep(), ['18px', '260px'], 'N otwiera prawy, a lewy ustępuje');
  assert.equal('data-jk-zwiniety' in lewy.at, false);
  s.klawisz('n');
  assert.deepEqual([...odstep(), prawy.at['data-jk-zwiniety']], ['260px', '18px', ''], 'N zwija prawy, lewy wraca sam');
});

test('KG10. telefon: boczny panel schodzi na dół, bierze tyle, ile ma treści, pracy zostaje ponad połowa; w szerokim oknie wraca na bok z tą samą szerokością', () => {
  const s = stronaDlaPaneli(390, 844, { palec: true });
  const prawy = s.panel('prawy', { 'data-jk-nazwa': 'Klocki', 'data-jk-rozmiar': '300' }); prawy.tresc = 200;
  s.klatka();
  const odstep = () => [s.html.style.paddingLeft, s.html.style.paddingRight, s.html.style.wez['--jk-dol']];
  assert.deepEqual(odstep(), ['', '', '236px'], 'cała szerokość dla pracy; panel: 200 treści i 36 paska na palec');
  assert.deepEqual([prawy.style.wez.left, prawy.style.wez.right, prawy.style.wez.bottom, prawy.style.wez.width, prawy.style.wez.height], ['0px', '0px', '0px', 'auto', '200px'], 'własna szerokość narzędzia nie zostawia słupka na dole');
  assert.deepEqual([prawy.at['data-jk-panel'], prawy.at['data-jk-rozmiar']], ['prawy', '300'], 'narzędzie widzi to samo, co napisało');

  prawy.tresc = 900; s.klatka();
  assert.equal(odstep()[2], '380px', 'długa treść przewija się w panelu, a pracy zostaje 55% wysokości');
  s.klawisz('n');
  assert.equal(odstep()[2], '30px', 'zwinięty panel to uchwyt na palec');
  assert.deepEqual(s.zdarzenia.filter((z) => z.type === 'jk:panel').map((z) => z.detail), [{ strona: 'prawy', gdzie: 'prawy', nazwa: 'Klocki', rozmiar: 300, zwiniety: true }], 'wiadomość mówi o stronie i szerokości z umowy, nie o wysokości na telefonie');
  s.klawisz('n');

  s.rozmiar(1200, 800);
  assert.deepEqual(odstep(), ['', '300px', '0px'], 'szerokie okno: znowu z boku, szerokość sprzed telefonu');
  assert.deepEqual([prawy.style.wez.right, prawy.style.wez.left, prawy.style.wez.height], ['0px', undefined, 'auto']);
  s.rozmiar(844, 390);
  assert.equal(odstep()[1], '300px', 'telefon położony na bok ma miejsce obok siebie');
});

test('KG11. siatka narzędzia nie zostawia dziury po panelach także tam, gdzie nie ma computedStyleMap (Firefox przed 161), a display wraca', () => {
  const s = stronaDlaPaneli(1000, 700);
  const uklad = s.body.appendChild(s.element('div')), prosto = (l, t, w, h) => () => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
  // tak odpowiada przeglądarka: siatka oddaje piksele, a ten sam element jako blok oddaje zapis torów
  uklad.css = () => { const blok = uklad.style.wez.display === 'block', tory = blok ? '240px minmax(0px, 1fr) 300px' : '240px 460px 300px'; return { display: blok ? 'block' : 'grid', position: 'static', paddingBottom: '0px', columnGap: '0px', rowGap: '0px', 'border-left-width': '0px', 'padding-left': '0px', getPropertyValue: (n) => (n === 'grid-template-columns' ? tory : '') }; };
  uklad.getBoundingClientRect = prosto(0, 0, 1000, 700);
  const dodaj = (at, l, w) => { const e = s.element('section'); e.at = at; e.css = () => ({ display: 'block', position: 'static', gridColumnStart: 'auto' }); e.getBoundingClientRect = prosto(l, 0, w, 700); return uklad.appendChild(e); };
  dodaj({ 'data-jk-panel': 'lewy' }, 0, 240); dodaj({}, 240, 460); dodaj({ 'data-jk-panel': 'prawy' }, 700, 300);
  s.klatka();
  assert.equal(uklad.style.wez['grid-template-columns'], 'minmax(0px, 1fr)', 'po obu panelach nie zostaje pusta kolumna');
  assert.equal(uklad.style.wez.display, undefined, 'po pytaniu o tory element znów jest siatką');
});

test('KG12. palec ciągnie granicę panelu: krawędź idzie za nim, sąsiedni panel stoi, a pracy zostaje co najmniej 35%', () => {
  const s = stronaDlaPaneli(390, 844, { palec: true });
  const lewy = s.panel('lewy', { 'data-jk-nazwa': 'Lista' }), prawy = s.panel('prawy', { 'data-jk-nazwa': 'Ustawienia' }); lewy.tresc = 135; prawy.tresc = 319;
  s.klatka();
  const wys = () => [lewy, prawy].map((p) => (p.style.wez.display === 'none' ? 0 : parseInt(p.style.wez.height)));
  const praca = () => 844 - parseInt(s.html.style.wez['--jk-dol']);
  assert.deepEqual([...wys(), praca()], [135, 173, 464]);
  const uchwyt = s.ramy().find((r) => r.b.textContent === 'Ustawienia').u;
  const ciagnij = (...y) => { uchwyt.onpointerdown({ button: 0, pointerId: 1, clientX: 195, clientY: y[0] }); for (const q of y) uchwyt.onpointermove({ clientX: 195, clientY: q }); uchwyt.onpointerup({ type: 'pointerup' }); };
  ciagnij(464, 440, 404);
  assert.deepEqual([...wys(), praca()], [135, 233, 404], '60 px w górę: panel rośnie o 60, sąsiad nie drga');
  ciagnij(404, 300, 100);
  assert.deepEqual([...wys(), praca()], [135, 342, 295], 'dalej niż 35% wysokości ręka pracy nie ściśnie');
  assert.equal(prawy.at['data-jk-rozmiar'], undefined, 'szerokość z szerokiego okna nietknięta');
});

test('KG13. małe okno poziome (węższe niż 520 px): panel boczny czeka jako uchwyt i oddaje pracy prawie całe okno, a ręka otwiera go jednym ruchem', () => {
  // zasada i pomiar Neona z #264; na telefonie w pionie ten sam panel schodzi na dół (KG10), bo tam mieści się i praca, i panel
  const s = stronaDlaPaneli(400, 300);
  const prawy = s.panel('prawy', { 'data-jk-nazwa': 'Klocki' });
  s.klatka();
  assert.equal(s.html.style.paddingRight, '18px', 'panel nie zasłania pracy przy starcie');
  assert.equal('data-jk-zwiniety' in prawy.at, false, 'zapisany stan panelu nie jest nadpisany');
  s.klawisz('n');
  assert.equal(s.html.style.paddingRight, '220px', 'otwarty ręką zostawia pracy 45% okna');
  s.klawisz('n');
  assert.equal(s.html.style.paddingRight, '18px', 'ponowne zwinięcie oddaje całe okno');
});

test('KG14. pasek panelu chwycony ręką stawia go po drugiej stronie albo na dole; sąsiad stoi, Esc odwołuje, T i N idą za panelem, a umowa narzędzia zostaje', () => {
  const s = stronaDlaPaneli(1200, 800), lewy = s.panel('lewy', { 'data-jk-nazwa': 'Klatki', 'data-jk-rozmiar': '280' }), prawy = s.panel('prawy', { 'data-jk-nazwa': 'Eksport', 'data-jk-rozmiar': '240' }); lewy.tresc = 90; s.klatka();
  const odstep = () => [s.html.style.paddingLeft, s.html.style.paddingRight, s.html.style.wez['--jk-dol']], cel = () => s.body.dzieci.filter((d) => d.tagName === 'JK-CEL'), pasek = () => s.ramy().find((r) => r.b.textContent === 'Klatki').h;
  const nies = (x, y, koniec = 'onpointerup') => { const g = pasek(); g.onpointerdown({ button: 0, pointerId: 1, clientX: 100, clientY: 12, target: g }); g.onpointermove({ clientX: 103, clientY: 14 }); const przed = cel().length; g.onpointermove({ clientX: x, clientY: y }); s.klatka(); const w = cel()[0]?.style.cssText || ''; if (koniec) g[koniec]({}); return { przed, w }; };
  assert.deepEqual(odstep(), ['280px', '240px', '0px']);
  let n = nies(900, 300); assert.equal(n.przed, 0, 'drgnięcie ręki niczego nie zaczyna'); assert.match(n.w, /right:240px;width:280px$/, 'miejsce, na którym stanie, widać przed puszczeniem: obok tego, który tam stoi');
  assert.deepEqual([...odstep(), cel().length], ['', '520px', '0px', 0]); assert.deepEqual([prawy.style.wez.right, lewy.style.wez.right], ['0px', '240px'], 'ten, który tam stał, nie rusza się; przeniesiony staje bliżej pracy');
  assert.deepEqual([lewy.at['data-jk-panel'], lewy.at['data-jk-strona'], lewy.at['data-jk-rozmiar']], ['lewy', 'prawy', '280']); assert.deepEqual(s.zdarzenia.filter((z) => z.type === 'jk:panel').map((z) => z.detail), [{ strona: 'lewy', gdzie: 'prawy', nazwa: 'Klatki', rozmiar: 280, zwiniety: false }]);
  s.klawisz('t'); assert.deepEqual(odstep(), ['', '520px', '0px'], 'po lewej nic nie stoi, więc T nic nie robi'); s.klawisz('n'); assert.deepEqual(odstep(), ['', '36px', '0px'], 'N zwija oba po prawej'); s.klawisz('n');
  n = nies(600, 780); assert.match(n.w, /left:0px;right:240px;bottom:0px;height:200px$/); assert.deepEqual(odstep(), ['', '240px', '118px'], 'na dole tak wysoki jak jego treść, szerokość z boku nietknięta'); assert.equal(lewy.at['data-jk-rozmiar'], '280');
  nies(900, 300, null); s.klawisz('Escape', { preventDefault() {}, stopPropagation() {} }); s.klatka(); assert.deepEqual([...odstep(), cel().length, lewy.at['data-jk-strona']], ['', '240px', '118px', 0, 'dolny'], 'Esc: nic się nie stało');
  nies(900, 300, 'onlostpointercapture'); assert.equal(lewy.at['data-jk-strona'], 'dolny');
  nies(20, 300); assert.deepEqual([...odstep(), 'data-jk-strona' in lewy.at], ['280px', '240px', '0px', false], 'z powrotem na swojej stronie nie zostaje po tym ślad');
  lewy.setAttribute('data-jk-strona', 'gdzieś'); s.klatka(); assert.deepEqual(odstep(), ['280px', '240px', '0px'], 'zły zapis nie rusza układu');
  s.rozmiar(390, 844); const g = pasek(); g.onpointerdown({ button: 0, pointerId: 1, clientX: 100, clientY: 500, target: g }); g.onpointermove({ clientX: 300, clientY: 100 }); assert.equal(cel().length, 0, 'na telefonie boki i tak stoją na dole: pasek nic nie przenosi');
});

test('KG15. jak ręka ustawiła panele, idzie do okna Jaskini i wraca przy wczytaniu, także do panelu, który narzędzie zbuduje później; obca wiadomość nic nie zmienia', () => {
  const a = stronaDlaPaneli(1200, 800); a.panel('lewy', { 'data-jk-nazwa': 'Klatki' }); a.panel('prawy', { 'data-jk-nazwa': 'Eksport' }); a.klatka(); assert.deepEqual(a.wyslane, [], 'samo otwarcie nic nie mówi');
  const g = a.ramy().find((r) => r.b.textContent === 'Klatki').h; g.onpointerdown({ button: 0, pointerId: 1, clientX: 100, clientY: 12, target: g }); g.onpointermove({ clientX: 800, clientY: 300 }); g.onpointerup({}); a.klawisz('n'); a.klatka();
  const zapis = a.wyslane.at(-1); assert.deepEqual([zapis.jaskinia, zapis.type, zapis.panele], [1, 'panele', { Klatki: { z: true, s: 'prawy', r: 0, w: 0, b: 0 }, Eksport: { z: true, s: 0, r: 0, w: 0, b: 0 } }]);
  const b = stronaDlaPaneli(1200, 800), klatki = b.panel('lewy', { 'data-jk-nazwa': 'Klatki' }); b.klatka(); b.powiedz({ jaskinia: 1, type: 'panele', panele: { Klatki: { s: 'dolny', b: 150, z: false }, Eksport: { r: 300, z: false }, Inny: { s: 'lewy' } } });
  assert.deepEqual([klatki.at['data-jk-strona'], b.html.style.wez['--jk-dol']], ['dolny', '150px']); assert.deepEqual(b.wyslane, [], 'oddany stan nie jest gestem ręki');
  const eksport = b.panel('prawy', { 'data-jk-nazwa': 'Eksport', 'data-jk-zwiniety': '' }); b.klatka(); assert.deepEqual([b.html.style.paddingRight, 'data-jk-zwiniety' in eksport.at], ['300px', false], 'panel zbudowany później też dostaje swoje');
  b.powiedz({ jaskinia: 1, type: 'panele', panele: { Klatki: { s: 'prawy' } } }, {}); b.powiedz({ type: 'panele', panele: { Klatki: { s: 'prawy' } } }); b.powiedz(null); assert.equal(klatki.at['data-jk-strona'], 'dolny', 'słucha tylko okna, w którym stoi');
});

// trzy panele w jednej kolumnie, okno 800 px wysokie: treść 100, 200 i 100 px, pasek ma 28
const kolumna = (szer = 1200, wys = 800, o) => { const s = stronaDlaPaneli(szer, wys, o), p = ['Podgląd', 'Warstwy', 'Klatki'].map((n, i) => { const e = s.panel('prawy', { 'data-jk-nazwa': n, 'data-jk-klucz': 'k' + i, 'data-jk-kolumna': 'm', 'data-jk-rozmiar': '280' }); e.tresc = [100, 200, 100][i]; return e; }); s.klatka();
  const rama = (n) => s.ramy().find((r) => r.b.textContent === n), wys2 = () => p.map((e) => (e.style.wez.display === 'none' ? 0 : parseInt(e.style.wez.height))), gora = () => p.map((e) => parseInt(e.style.wez.top)), prawo = () => s.html.style.paddingRight;
  const klik = (n) => { const r = rama(n), g = 'z' in r.at ? r.u : r.h; if (g === r.u) { g.onpointerdown({ button: 0, pointerId: 1, clientX: 5, clientY: 5 }); g.onpointerup({ type: 'pointerup' }); return; } g.onpointerdown({ button: 0, pointerId: 1, clientX: 5, clientY: 5, target: g }); g.onpointerup(); }, nies = (n, x, y) => { const g = rama(n).h; g.onpointerdown({ button: 0, pointerId: 1, clientX: 5, clientY: 5, target: g }); g.onpointermove({ clientX: x, clientY: y }); g.onpointerup(); s.klatka(); };
  return { ...s, p, rama, wys: wys2, gora, prawo, klik, nies }; };

test('KG16. kolumna: panele stoją jeden pod drugim tak wysokie jak ich treść, ostatni bierze resztę; za długa treść nie zabiera miejsca krótkiej; zwinięty zostaje paskiem', () => {
  const k = kolumna(); assert.deepEqual([k.prawo(), k.gora(), k.wys()], ['280px', [28, 156, 384], [100, 200, 416]]);
  k.p[1].tresc = 2000; k.klatka(); assert.deepEqual(k.wys(), [100, 516, 100], 'długa przewija się u siebie, krótkie zostają całe');
  k.rama('Warstwy').k.onclick(); assert.deepEqual([k.wys(), k.gora()[2], k.p[1].at['data-jk-zwiniety']], [[100, 0, 616], 184, '']); k.klik('Warstwy'); assert.deepEqual(k.wys(), [100, 516, 100], 'klik w pasek otwiera');
  k.klawisz('n'); assert.equal(k.prawo(), '18px'); k.klawisz('n'); assert.deepEqual(k.wys(), [100, 516, 100]);
  k.rama('Podgląd').k.onclick(); k.klawisz('n'); k.klawisz('n'); assert.deepEqual(k.wys(), [0, 616, 100], 'N oddaje bok takim, jaki był: zwinięty zostaje zwinięty');
  const zle = kolumna(1200, 240); assert.ok(zle.wys().filter(Boolean).every((h) => h >= 40), 'w niskim oknie część czeka jako paski, zamiast stać po parę pikseli: ' + zle.wys()); assert.ok(zle.p.every((e) => !('data-jk-zwiniety' in e.at)), 'a zapis zostaje nietknięty');
});

test('KG17. panel wyjęty z kolumny stoi sam, puszczony nad sąsiadem wraca w to miejsce; Tab chowa wszystko i oddaje; układ, który przychodzi cały, zaczyna od fabrycznego', () => {
  const k = kolumna(); k.nies('Podgląd', 300, 400); assert.deepEqual([k.html.style.paddingLeft, k.prawo(), k.p[0].at['data-jk-strona']], ['280px', '280px', 'lewy']); assert.deepEqual(k.wys().slice(1), [200, 544]);
  k.nies('Podgląd', 1100, 700); assert.deepEqual([k.html.style.paddingLeft, k.gora(), 'data-jk-strona' in k.p[0].at], ['', [384, 28, 256], false], 'pod „Klatkami”, bo tam puszczony');
  const zapis = k.wyslane.at(-1).panele; assert.deepEqual(Object.keys(zapis), ['k0', 'k1', 'k2']); assert.deepEqual([zapis.k0.k, zapis.k0.n, zapis.k1.n], ['m', '3', '1']);
  const t = k.klawisz('Tab', { preventDefault() { this.wziety = true; } }); assert.deepEqual([k.prawo(), k.html.at['data-jk-bez-paneli'], k.wys(), k.zdarzenia.at(-1).type], ['', '', [0, 0, 0], 'jk:panele']); k.klawisz('Tab', { preventDefault() {} }); assert.deepEqual([k.prawo(), k.gora(), 'data-jk-bez-paneli' in k.html.at], ['280px', [384, 28, 256], false]);
  k.klawisz('Tab', { shiftKey: true, preventDefault() { throw new Error('Shift+Tab należy do klawiatury'); } }); k.klawisz('Tab', { cel: { tagName: 'INPUT', type: 'text' }, preventDefault() { throw new Error('w polu Tab przechodzi dalej'); } }); k.klawisz('Tab', { cel: { tagName: 'BUTTON', matches: () => true }, preventDefault() { throw new Error('kto chodzi klawiaturą, temu nie znika'); } });
  k.powiedz({ jaskinia: 1, type: 'panele', caly: true, panele: {} }); k.klatka(); assert.deepEqual([k.gora(), 'data-jk-miejsce' in k.p[0].at], [[28, 156, 384], false], 'fabryczny');
  k.powiedz({ jaskinia: 1, type: 'panele', caly: true, panele: { ...zapis, dawny: { z: true, k: 'm', n: '1' } } }); k.klatka(); assert.deepEqual(k.gora(), [384, 28, 256], 'zapis wraca, a panel, którego narzędzie już nie ma, nic nie psuje');
  k.powiedz({ jaskinia: 1, type: 'panele', caly: true, panele: { k1: { z: true } } }); k.klatka(); assert.deepEqual([k.gora()[0], k.wys()[1]], [28, 0], 'czego układ nie zna, stoi po fabrycznemu');
});

test('KG18. na telefonie kolumna to zakładki: otwarta jest jedna, dotknięcie przełącza, a zapis z komputera zostaje', () => {
  const k = kolumna(390, 844, { palec: true }); assert.deepEqual([k.wys(), k.html.style.wez['--jk-dol']], [[100, 0, 0], '136px']); k.klik('Warstwy'); assert.deepEqual([k.wys(), k.html.style.wez['--jk-dol']], [[0, 200, 0], '236px']); k.klik('Warstwy'); assert.deepEqual([k.wys(), k.html.style.wez['--jk-dol']], [[0, 0, 0], '30px'], 'dotknięcie otwartej zwija');
  k.klik('Klatki'); assert.deepEqual(k.wys(), [0, 0, 100]); assert.ok(k.p.every((e) => !('data-jk-zwiniety' in e.at))); k.rozmiar(1200, 800); assert.deepEqual(k.wys(), [100, 200, 392], 'na szerokim oknie znowu kolumna, z paskami na palec');
});

test('KG19. co znalazł atak (26 XII): panel nie idzie za ręką, która go puściła; podświetlenie stoi tam, gdzie stanie panel; z kolumny wychodzi także ten, od którego wzięła nazwę', () => {
  const k = kolumna(), cel = () => k.body.dzieci.filter((d) => d.tagName === 'JK-CEL'); k.klik('Warstwy'); const g = k.rama('Warstwy').h; g.onpointermove({ clientX: 600, clientY: 400 }); assert.equal(cel().length, 0, 'ruch bez naciśnięcia'); k.nies('Podgląd', 300, 400); k.rama('Podgląd').h.onpointermove({ clientX: 700, clientY: 400 }); assert.equal(cel().length, 0);
  const w = kolumna(), q = w.rama('Podgląd').h; q.onpointerdown({ button: 0, pointerId: 1, clientX: 5, clientY: 5, target: q }); q.onpointermove({ clientX: 800, clientY: 400 }); assert.match(w.body.dzieci.find((d) => d.tagName === 'JK-CEL').style.cssText, /right:280px;width:280px$/, 'obok kolumny, a nie trzy jej szerokości dalej'); q.onpointerup(); w.klatka(); assert.deepEqual([w.p[0].style.wez.right, w.p[1].style.wez.right], ['280px', '0px'], 'i tam staje, bliżej pracy');
  w.nies('Podgląd', 200, 400); w.nies('Warstwy', 100, 700); assert.equal(w.p[1].style.wez.left, '0px'); assert.equal(w.p[0].at['data-jk-kolumna'], w.p[1].at['data-jk-kolumna']); w.nies('Podgląd', 500, 400); assert.notEqual(w.p[0].at['data-jk-kolumna'], w.p[1].at['data-jk-kolumna']); assert.deepEqual([w.p[1].style.wez.left, w.p[0].style.wez.left], ['0px', '280px']);
  const s = kolumna(); s.p[1].tresc = 2000; s.klatka(); const b = s.rama('Klatki'), v = b.attachShadow ? s.ramy().find((r) => r.b.textContent === 'Klatki') : b, przed = s.wys(); v.v.onpointerdown({ button: 0, pointerId: 1, clientY: 672 }); v.v.onpointermove({ clientY: 612 }); v.v.onpointerup(); assert.deepEqual(s.wys(), [przed[0], przed[1] - 60, przed[2] + 60], 'granica idzie za ręką także wtedy, gdy treści jest za dużo'); s.nies('Podgląd', 1100, 30); assert.deepEqual(s.wys(), [przed[0], przed[1] - 60, przed[2] + 60], 'puszczony na swoim miejscu niczego nie kasuje');
});

test('KG20. zapis niesie to, czego akurat nie widać, i otwartą zakładkę; po Tab jest droga powrotu dla myszy, a narzędzie, które samo schowało panele, nie zostaje gołe', () => {
  const k = kolumna(); k.rama('Warstwy').k.onclick(); k.p[1].hidden = true; k.klatka(); k.rama('Podgląd').k.onclick(); assert.equal(k.wyslane.at(-1).panele.k1.z, true, 'ukryty panel zostaje w zapisie'); k.powiedz({ jaskinia: 1, type: 'panele', panele: { pozniej: { z: true, r: 300 } } }); k.rama('Podgląd').k?.onclick?.(); k.klik('Podgląd'); assert.deepEqual(k.wyslane.at(-1).panele.pozniej, { z: true, r: 300 }, 'i zapis panelu, którego jeszcze nie ma');
  const d = kolumna(); for (const n of ['Podgląd', 'Warstwy', 'Klatki']) d.nies(n, 700, 790); d.klik('Warstwy'); assert.equal(d.wys().filter(Boolean).length, 1); const z = d.wyslane.at(-1).panele, nowe = kolumna(); nowe.powiedz({ jaskinia: 1, type: 'panele', caly: true, panele: z }); nowe.klatka(); assert.deepEqual(nowe.wys(), d.wys(), 'na dole wraca ta zakładka, którą zostawił'); assert.ok(nowe.wys()[1] > 0);
  const t = kolumna(); t.klawisz('Tab', { preventDefault() {} }); const wroc = t.body.dzieci.find((e) => e.tagName === 'JK-WROC'); assert.ok(wroc && /Tab/.test(wroc.title)); wroc.onclick(); assert.deepEqual([t.prawo(), t.body.dzieci.some((e) => e.tagName === 'JK-WROC')], ['280px', false]); t.klawisz('Tab', { preventDefault() {} }); for (const p of t.p) p.hidden = true; t.klatka(); for (const p of t.p) p.hidden = false; t.klatka(); assert.equal(t.prawo(), '280px', 'następny kafel nie otwiera się bez paneli');
  const m = kolumna(); m.klawisz('Tab', { cel: { tagName: 'BUTTON' }, preventDefault() { this.wziety = 1; } }); assert.equal(m.prawo(), '', 'po kliknięciu myszą w guzik Tab dalej chowa');
});

test('KG21. druga runda ataku (27 XII): Tab obchodzi formularz, kolumna trzyma swój rząd, zakładka puszczona ręką wraca, a układ z powitania nie jest gestem', () => {
  const f = kolumna(), pole = { tagName: 'INPUT', type: 'text' }; let wziete = 0; const tab = (cel) => f.klawisz('Tab', { cel, preventDefault() { wziete++; } }); tab(pole); tab({ tagName: 'BUTTON' }); assert.deepEqual([wziete, f.prawo()], [0, '280px'], 'z pola na guzik i dalej: to chodzenie klawiaturą'); f.sluchacze.pointerdown[0]({}); tab({ tagName: 'BUTTON' }); assert.deepEqual([wziete, f.prawo()], [1, '']);
  const k = kolumna(1600, 800), prawa = () => k.p.map((e) => parseInt(e.style.wez.right)); k.nies('Warstwy', 900, 400); k.nies('Podgląd', 900, 400); assert.deepEqual(prawa(), [560, 280, 0]); k.nies('Klatki', 900, 700); assert.deepEqual([k.p[0].at['data-jk-kolumna'] === k.p[2].at['data-jk-kolumna'], prawa()], [true, [280, 0, 280]], 'kolumna, na którą coś położył, nie przeskakuje');
  const s = stronaDlaPaneli(1600, 800), a = s.panel('prawy', { 'data-jk-nazwa': 'A' }), b = s.panel('prawy', { 'data-jk-nazwa': 'B' }); s.klatka(); const gora = s.ramy().find((r) => r.b.textContent === 'A').h, nies = (x, y) => { gora.onpointerdown({ button: 0, pointerId: 1, clientX: 1400, clientY: 10, target: gora }); gora.onpointermove({ clientX: x, clientY: y }); gora.onpointerup(); s.klatka(); }; assert.deepEqual([a.style.wez.right, b.style.wez.right], ['0px', '260px']); nies(1420, 30); assert.equal(a.style.wez.right, '0px', 'puszczony na sobie zostaje'); nies(900, 300); assert.deepEqual([a.style.wez.right, b.style.wez.right], ['260px', '0px'], 'a puszczony bliżej pracy tam staje');
  const d = kolumna(); d.nies('Podgląd', 700, 790); d.nies('Klatki', 700, 790); assert.ok(d.wys()[2] > 0); const z = d.wyslane.at(-1).panele, n = kolumna(); n.powiedz({ jaskinia: 1, type: 'panele', panele: z }); n.klatka(); assert.deepEqual(n.wys(), d.wys(), 'otwarta jest ta, którą położył'); assert.equal(n.zdarzenia.filter((x) => x.type === 'jk:panel').length, 0); n.powiedz({ jaskinia: 1, type: 'panele', caly: true, panele: z }); assert.equal(n.zdarzenia.filter((x) => x.type === 'jk:panel').length, 0, 'powitanie nie jest gestem'); n.powiedz({ jaskinia: 1, type: 'panele', caly: true, reka: true, panele: z }); assert.ok(n.zdarzenia.some((x) => x.type === 'jk:panel'));
});

// Skrypt domu w sztucznej ramce: nasłuchy, rodzic, zegar i klatka pod ręką.
function ramka({ okno = {}, plotna = [], klatki = null } = {}) { let zegar = 0;
  const js = /<script id="jaskinia-wyglad">([\s\S]*?)<\/script>/.exec(WSTAWKA_KLOCKOW)[1];
  const sluchacze = {}, wyslane = [], czeka = [], rodzic = { postMessage: (d) => wyslane.push(d) };
  const dok = { documentElement: { style: { setProperty() {} } }, pointerLockElement: null, exitPointerLock() {}, querySelectorAll: () => plotna,
    createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8Array(w * h * 4).fill(plotna[0]?.puste ? 0 : 255).map((v, i) => (v && !plotna[0]?.czarne ? (i >> 2) % 7 * 30 : i % 4 === 3 ? v : 0)) }) }), toBlob: (f) => f('obraz') }) };
  new Function('window', 'parent', 'document', 'addEventListener', 'setTimeout', 'requestAnimationFrame', 'Date', js)(okno, rodzic, dok, (typ, f) => { (sluchacze[typ] ||= []).push(f); }, (f) => czeka.push(f), (f) => (klatki ? klatki.push(f) : f()), { now: () => zegar });
  const puls = () => { for (const f of czeka.splice(0)) f(); };
  return { wyslane, puls, rodzic, klatka(ms) { zegar += ms; for (const f of klatki.splice(0)) f(); }, klawisz: (e) => { const x = { altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, repeat: false, defaultPrevented: false, zatrzymany: false, preventDefault() { x.zatrzymany = true; }, ...e }; for (const f of sluchacze.keydown) f(x); puls(); return x; },
    powiedz: (data, source = rodzic) => { for (const f of sluchacze.message) f({ data, source }); } };
}

test('KG11. Ctrl+Spacja i wolny Esc wracają do okna; zwykła spacja i Esc wzięty przez narzędzie zostają w nim', () => {
  const r = ramka();
  assert.equal(r.klawisz({ key: ' ', code: 'Space', ctrlKey: true }).zatrzymany, true);
  assert.equal(r.klawisz({ key: ' ', code: 'Space' }).zatrzymany, false, 'spacja należy do narzędzia');
  r.klawisz({ key: 'Escape', code: 'Escape' });
  r.klawisz({ key: 'Escape', code: 'Escape', defaultPrevented: true });
  r.klawisz({ key: ' ', code: 'Space', ctrlKey: true, repeat: true });
  assert.deepEqual(r.wyslane.map((d) => [d.type, d.co]), [['skrot', 'calosc'], ['skrot', 'wroc']]);
});
test('KG11b. Ctrl+K z narzędzia otwiera „Skocz do…” strony; samo „k” i Ctrl+K, które narzędzie wzięło, zostają w nim', () => {
  const r = ramka();
  assert.equal(r.klawisz({ key: 'k', code: 'KeyK' }).zatrzymany, false);
  assert.equal(r.klawisz({ key: 'k', code: 'KeyK', ctrlKey: true, defaultPrevented: true }).zatrzymany, false);
  assert.equal(r.klawisz({ key: 'K', code: 'KeyK', ctrlKey: true }).zatrzymany, true);
  assert.deepEqual(r.wyslane.map((d) => [d.type, d.co]), [['skrot', 'skocz']]);
});

test('KG12. obraz idzie tylko na prośbę rodzica: własny z jkPortret, inaczej największe płótno, a płótno jednej barwy czeka na scenę i dopiero potem mówi „nie ma”', async () => {
  const duze = { width: 800, height: 500 }, male = { width: 100, height: 60 };
  let r = ramka({ plotna: [male, duze] });
  r.powiedz({ jaskinia: 1, type: 'portret?' }, { obcy: true });
  assert.equal(r.wyslane.length, 0, 'obce okno niczego nie dostaje');
  r.powiedz({ jaskinia: 1, type: 'portret?' });
  assert.deepEqual(r.wyslane, [{ jaskinia: 1, type: 'portret', blob: 'obraz' }]);
  for (const brak of [{ puste: true }, { czarne: true }]) { // puste i całe czarne: scena 3D, która jeszcze nie stoi
    r = ramka({ plotna: [{ ...duze, ...brak }], klatki: [] }); r.powiedz({ jaskinia: 1, type: 'portret?' }); for (let i = 0; i < 30; i++) r.klatka(100); assert.deepEqual(r.wyslane, [], 'jeszcze patrzy'); for (let i = 0; i < 10; i++) r.klatka(100); assert.deepEqual(r.wyslane, [{ jaskinia: 1, type: 'portret', blob: null }], 'po 3,5 s mówi raz, że nie ma');
  }
  const wstaje = { ...duze, czarne: true }; r = ramka({ plotna: [wstaje], klatki: [] }); r.powiedz({ jaskinia: 1, type: 'portret?' }); r.klatka(16); r.klatka(900); wstaje.czarne = false; r.klatka(16); r.klatka(16); assert.deepEqual(r.wyslane, [{ jaskinia: 1, type: 'portret', blob: 'obraz' }], 'scena stanęła po sekundzie: idzie prawdziwy obraz, raz');
  r = ramka({ okno: { jkPortret: async () => 'wlasny' }, plotna: [duze] }); r.powiedz({ jaskinia: 1, type: 'portret?' });
  await new Promise((res) => setTimeout(res, 5));
  assert.deepEqual(r.wyslane, [{ jaskinia: 1, type: 'portret', blob: 'wlasny' }]);
});

test('KG14. WebRTC znika przed pierwszym skryptem gościa: zaraz po doctype, także gdy gość ma skrypt przed <head> albo sam niesie znacznik klocków; jeden raz', () => {
  const B = WSTAWKA_BEZ_WEBRTC, pierwszy = (s) => s.indexOf('<script') === s.indexOf(B);
  const zly = '<!doctype html><script>new RTCPeerConnection()</script><html><head></head><body></body></html>';
  const w = bezWebRTC(zKlockami(zly));
  assert.ok(w.startsWith('<!doctype html>' + B), 'zaraz po doctype, przed skryptem gościa');
  assert.equal(ile(w, B), 1);
  assert.equal(bezWebRTC(w), w, 'drugie podanie nie dokłada drugiej wstawki');
  // gość, który sam wpisał znacznik klocków (zKlockami wtedy nic nie robi), i tak dostaje zdjęcie WebRTC
  const zeZnacznikiem = '<!doctype html><style id="jaskinia-klocki"></style><script>x()</script>';
  assert.equal(zKlockami(zeZnacznikiem), zeZnacznikiem);
  assert.ok(pierwszy(bezWebRTC(zKlockami(zeZnacznikiem))));
  // bez doctype: na sam początek; komentarz przed doctype nie przesuwa wstawki przed doctype (tryb dziwactw)
  assert.equal(bezWebRTC('<script>x()</script>'), B + '<script>x()</script>');
  assert.equal(bezWebRTC('<!-- autor --> <!DOCTYPE html><p>a'), '<!-- autor --> <!DOCTYPE html>' + B + '<p>a');
  assert.equal(bezWebRTC('<!-- <!doctype html> --><script>x()</script>'), B + '<!-- <!doctype html> --><script>x()</script>', 'doctype w komentarzu nie jest doctype');
  assert.equal(bezWebRTC(null), null);
  // sama wstawka: zdejmuje każdy konstruktor RTC* z okna, a niczego innego nie rusza
  const okno = { RTCPeerConnection() {}, webkitRTCPeerConnection() {}, RTCDataChannel() {}, RTCIceCandidate() {}, fetch() {}, Rtc: 1 };
  new Function('window', 'Object', B.replace(/^<script[^>]*>|<\/script>$/g, ''))(okno, Object);
  assert.deepEqual(Object.keys(okno).sort(), ['Rtc', 'fetch']);
});

// KG16–KG17 (17 XII 2026, Opus czatu): dwie wstawki, które idą tylko tam, gdzie ich trzeba. Przewijanie jak w twarzy (bez
// pasków, środkowy przycisk przesuwa treść) tylko do kodu z <body class="jk">; wstawka okna (umowa okna po stronie okna, z
// zaznaczeniem dla „Powiedz agentom”) tylko do kodu, który mówi jk.pytaj / jk.mow / jk.na. Reszta narzędzi bez bajtu więcej.
test('KG16. przewijanie jak w twarzy: tylko <body class="jk">, style bez szczegółowości, bez sieci', async () => {
  const { WSTAWKA_PRZEWIJANIA, maJk } = await import('./klocki-goscia.mjs');
  assert.equal(maJk('<body class="jk">x</body>'), true);
  assert.equal(maJk('<body data-a="1" class="ciemny jk wide">x</body>'), true);
  assert.equal(maJk('<body class="jkx">x</body><p class="jk">'), false, 'klasa jk musi stać na <body>, nie na czymś innym ani jako część słowa');
  assert.equal(maJk('<body>x</body>'), false);
  for (const nie of ['<body class="jk-dark">', '<body class="my-jk">', '<!-- <body class="jk"> --><body>', '<body class="jk-plyta jkx">']) assert.equal(maJk(nie), false, nie);
  assert.equal(maJk("<body class='jk'>"), true, 'pojedynczy cudzysłów');
  const zJk = zKlockami('<!doctype html><head></head><body class="jk">x</body>');
  assert.equal(ile(zJk, 'id="jaskinia-przewijanie"'), 1);
  assert.equal(ile(zKlockami('<!doctype html><head></head><body>x</body>'), 'jaskinia-przewijanie'), 0, 'narzędzie bez klasy jk nie dostaje nic więcej');
  const css = /<style id="jaskinia-przewijanie-styl">([\s\S]*?)<\/style>/.exec(WSTAWKA_PRZEWIJANIA)[1];
  for (const r of css.split('}').map((x) => x.trim()).filter(Boolean)) assert.match(r, /^:where\(/, r);
  const js = /<script id="jaskinia-przewijanie">([\s\S]*?)<\/script>/.exec(WSTAWKA_PRZEWIJANIA)[1];
  assert.doesNotMatch(js, /fetch|XMLHttpRequest|WebSocket|localStorage|postMessage|eval|Function\(/, 'przewijanie nic nie wysyła i nic nie pamięta');
  assert.doesNotThrow(() => new Function(js));
});
test('KG17. wstawka okna: tylko dla kodu, który mówi jk.pytaj/mow/na; zaznaczenie idzie tylko do rodzica', async () => {
  const { WSTAWKA_OKNA, maOkno } = await import('./klocki-goscia.mjs');
  assert.equal(maOkno('<script>jk.pytaj("read",{what:"projekt"})</script>'), true);
  assert.equal(maOkno('<script>jk.na("kontekst",f)</script>'), true);
  assert.equal(maOkno('<script>ojk.pytaj(1)</script><p>jk.pytaj bez nawiasu</p>'), false);
  assert.equal(ile(zKlockami('<head></head><body><script>jk.mow("dymek",{})</script></body>'), 'id="jaskinia-okno"'), 1);
  assert.equal(ile(zKlockami('<head></head><body>zwykłe narzędzie</body>'), 'jaskinia-okno'), 0);
  const js = /<script id="jaskinia-okno">([\s\S]*?)<\/script>/.exec(WSTAWKA_OKNA)[1];
  assert.doesNotThrow(() => new Function(js));
  assert.doesNotMatch(js, /fetch|XMLHttpRequest|WebSocket|localStorage|eval|Function\(/);
  assert.match(js, /parent\.postMessage\(m,"\*"\)/, 'wszystko idzie jedną drogą do rodzica');
  assert.match(js, /mow\("zaznaczenie",\{tekst:t,x:r\.left,y:r\.top,w:r\.width,h:r\.height\}\)/, 'zaznaczenie z prostokątem w pikselach okna');
  assert.match(js, /mow\("zaznaczenie",\{tekst:""\}\)/, 'i słowo, gdy zaznaczenie zniknęło');
  assert.ok(js.includes('if(e.key==="."&&(e.ctrlKey||e.metaKey)&&!e.repeat)zteraz();'), 'Ctrl+. wysyła zaznaczenie od razu, przed słowem flag');
  assert.ok(js.includes('if(ms||!(t==="menu"||t==="ask"||t==="notatka"||t==="wgraj"))setTimeout('), 'menu, pytanie, wybór notatki i zgoda na plik czekają na rękę bez zegara');
  assert.ok(js.includes('(/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable))t=""'), 'tekst w polu do pisania nie jest fragmentem do pokazania agentom');
});
test('KG18. wstawka okna odtwarza spóźnione restore/look/hi i wstrzymuje zaznaczenie w trakcie ciągnięcia; przewijanie chwyta wskaźnik', async () => {
  const { WSTAWKA_OKNA, WSTAWKA_PRZEWIJANIA } = await import('./klocki-goscia.mjs');
  const jsOkna = /<script id="jaskinia-okno">([\s\S]*?)<\/script>/.exec(WSTAWKA_OKNA)[1];
  const jsPrzew = /<script id="jaskinia-przewijanie">([\s\S]*?)<\/script>/.exec(WSTAWKA_PRZEWIJANIA)[1];
  assert.ok(jsPrzew.includes('setPointerCapture'), 'przewijanie chwyta wskaźnik, żeby puszczenie poza ramką nie zostawiało jk-pan');
  assert.ok(jsPrzew.includes('releasePointerCapture'));
  assert.match(jsPrzew, /hidden\|clip/, 'scrollingElement z overflow:hidden nie przejmuje środkowego przycisku');
  assert.ok(WSTAWKA_PRZEWIJANIA.includes(':where(.jk)::-webkit-scrollbar'), 'ukrywa pasek także na samym body.jk');

  // Symulacja spóźnionej rejestracji jk.na("restore") (np. po await) + pauza zaznaczenia w trakcie przeciągania
  const winL = {}, docL = {}, sent = [];
  const parentWin = { postMessage(m) { sent.push(m); } };
  let selText = 'Zaznaczony fragment z okna', rect = { left: 10, top: 20, width: 120, height: 18 };
  const fakeSel = {
    get isCollapsed() { return !selText; },
    get rangeCount() { return selText ? 1 : 0; },
    anchorNode: { nodeType: 1, closest: () => null },
    focusNode: { nodeType: 1, closest: () => null },
    toString() { return selText; },
    getRangeAt: () => ({ getBoundingClientRect: () => rect }),
  };
  const win = {
    parent: parentWin,
    document: { addEventListener(t, f) { (docL[t] ||= []).push(f); }, activeElement: null },
    addEventListener(t, f) { (winL[t] ||= []).push(f); },
    getSelection: () => fakeSel,
  };
  const timers = [];
  const fakeSetTimeout = (fn) => { timers.push(fn); return timers.length; };
  new Function('window', 'parent', 'document', 'addEventListener', 'getSelection', 'setTimeout', 'clearTimeout', jsOkna)(
    win, parentWin, win.document, win.addEventListener, win.getSelection, fakeSetTimeout, () => {},
  );
  // 1. hi, look, kontekst, restore przychodzą przed jk.na(...)
  for (const d of [
    { jaskinia: 1, type: 'hi', v: 1 },
    { jaskinia: 1, type: 'look', ciemny: true },
    { jaskinia: 1, type: 'kontekst', projekt: 'JV-Web' },
    { jaskinia: 1, type: 'restore', state: { v: 7 } },
  ]) for (const f of winL.message || []) f({ source: parentWin, data: d });
  const odebrane = {};
  for (const typ of ['hi', 'look', 'kontekst', 'restore']) win.jk.na(typ, (d) => { odebrane[typ] = d; });
  assert.deepEqual(odebrane.restore.state, { v: 7 }, 'spóźnione jk.na("restore") dostaje ostatni stan');
  assert.equal(odebrane.kontekst.projekt, 'JV-Web');
  assert.equal(odebrane.look.ciemny, true);
  assert.equal(odebrane.hi.v, 1);

  // 1b. błąd skryptu idzie do okna Jaskini, a uwaga przeglądarki o rozmiarach dogonionych w następnej klatce nie
  const bledow = () => sent.filter((m) => m.type === 'blad').length, bylo = bledow(); for (const f of winL.error || []) f({ message: 'ResizeObserver loop completed with undelivered notifications.' }); assert.equal(bledow(), bylo); for (const f of winL.error || []) f({ message: 'x is not defined' }); assert.equal(bledow(), bylo + 1);

  // 2. W trakcie ciągnięcia (pointerdown bez pointerup) selectionchange nie wysyła zaznaczenia
  for (const f of winL.pointerdown || []) f({});
  for (const f of docL.selectionchange || []) f({});
  assert.equal(timers.length, 0, 'podczas ciągnięcia myszą selectionchange czeka na puszczenie');
  // Puszczenie (albo blur przy wyjściu za ramkę) odblokowuje i wysyła zaznaczenie
  for (const f of winL.blur || []) f({});
  assert.equal(timers.length, 1);
  timers.pop()();
  assert.equal(sent.filter((m) => m.type === 'zaznaczenie').length, 1);

  // 3. Zaznaczenie z pustym prostokątem (0x0) nie wysyła współrzędnych (0,0)
  rect = { left: 0, top: 0, width: 0, height: 0 };
  for (const f of docL.selectionchange || []) f({});
  timers.pop()();
  assert.equal(sent.at(-1).tekst, '', 'pusty prostokąt czyści zaznaczenie zamiast stawiać guzik w rogu');
});

test('KG-W. te same klawisze w kilku oknach: okno oddaje stronie tylko prawdziwe klawisze i tylko na jej prośbę, nigdy z pola do pisania ani z Ctrl', () => {
  const js = /<script id="jaskinia-wejscie">([\s\S]*?)<\/script>/.exec(zKlockami('<!doctype html><html><head></head><body>x</body></html>'))[1], sl = {}, wyslane = [], rodzic = { postMessage: (m) => wyslane.push(m) }, puszczone = [];
  const okno = { addEventListener: (t, f) => (sl[t] ||= []).push(f) }, cialo = { dispatchEvent: (e) => puszczone.push([e.type, e.code]) }; class K { constructor(type, o) { Object.assign(this, { type }, o); } }
  new Function('window', 'parent', 'addEventListener', 'document', 'KeyboardEvent', js)(okno, rodzic, okno.addEventListener, { activeElement: cialo, body: cialo }, K); const naciska = (o) => sl.keydown.forEach((f) => f({ type: 'keydown', key: 'w', code: 'KeyW', isTrusted: true, target: { tagName: 'CANVAS' }, ...o })), mowi = (d) => sl.message.forEach((f) => f({ source: rodzic, data: { jaskinia: 1, type: 'wejscie', ...d } }));
  naciska({}); assert.equal(wyslane.length, 0, 'bez prośby nic nie wychodzi'); mowi({ nadaje: true }); naciska({}); assert.equal(wyslane.length, 1); for (const o of [{ isTrusted: false }, { ctrlKey: true }, { target: { tagName: 'INPUT' } }]) naciska(o); assert.equal(wyslane.length, 1);
  mowi({ co: 'keydown', key: 'w', code: 'KeyW' }); mowi({ co: 'puszczone' }); assert.deepEqual(puszczone, [['keydown', 'KeyW'], ['keyup', 'KeyW']], 'cudzy klawisz jest tu naciśnięty i puszczony, gdy tamto okno straci rękę'); sl.message.forEach((f) => f({ source: {}, data: { jaskinia: 1, type: 'wejscie', co: 'keydown', code: 'KeyA' } })); assert.equal(puszczone.length, 2, 'obcego nikt nie słucha');
});

test('KG19. ręka weszła do okna: mysz przy naciśnięciu, palec przy puszczeniu, a zdarzenie zrobione przez narzędzie nie liczy się', () => {
  const js = /<script id="jaskinia-wyglad">([\s\S]*?)<\/script>/.exec(WSTAWKA_KLOCKOW)[1], sluch = {}, wyslane = [];
  const okno = {}, rodzic = { postMessage: (d) => { wyslane.push(d.type); po = d.po || null; } }; let po = null, ma = false;
  new Function('window', 'parent', 'document', 'addEventListener', 'setTimeout', js)(okno, rodzic, { hasFocus: () => ma, documentElement: { style: { setProperty() {} } } }, (t, f) => { (sluch[t] ||= []).push(f); }, (f) => f());
  const daj = (type, pointerType, isTrusted = true) => { for (const f of sluch[type]) f({ type, pointerType, isTrusted }); return wyslane.splice(0); };
  assert.deepEqual(daj('pointerdown', 'mouse'), ['dotyk', 'dotyk'], 'od razu, a zaraz potem, kto ma klawisze');
  assert.deepEqual(daj('pointerup', 'mouse'), []);
  assert.deepEqual(daj('pointerdown', 'touch'), []);
  assert.deepEqual(daj('pointerup', 'touch'), ['dotyk'], 'palec nie ma klawiszy');
  assert.deepEqual(daj('pointerdown', 'mouse', false), []);
  // czy nacisnął pole, w którym się pisze, i czy okno ma klawisze: suwak przy grze oddaje jej klawisze od razu, pole do pisania je zatrzymuje (twarz/jaskinia/50b-przy-oknie.js)
  const nacisnij = (pole) => { for (const f of sluch.pointerdown) f({ type: 'pointerdown', pointerType: 'mouse', isTrusted: true, target: { tagName: pole ? 'INPUT' : 'DIV' } }); return po; }; assert.deepEqual(nacisnij(true), { ma: false, pisze: true }); ma = true; assert.deepEqual(nacisnij(false), { ma: true, pisze: false }); for (const f of sluch.focus) f({}); assert.deepEqual(po, { ma: true }, 'okno właśnie dostało klawisze');
});

test('KG-K. kroje Jaskini: dostaje je kod z klasą jk albo z --jk-kroj; bajty bierze tylko od twarzy, raz, a zły krój nie psuje reszty', () => {
  const zwykle = '<!doctype html><head></head><body>x</body>';
  assert.equal(ile(zKlockami(zwykle), 'jaskinia-kroje'), 0, 'narzędzie, które o krój nie prosi, zostaje przy swoim');
  for (const h of ['<!doctype html><head></head><body class="jk">x</body>', '<!doctype html><head><style>body{font:14px var(--jk-kroj)}</style></head><body>x</body>']) assert.equal(ile(zKlockami(h), 'id="jaskinia-kroje"'), 1);
  assert.doesNotMatch(WSTAWKA_KROJOW, /fetch|XMLHttpRequest|WebSocket|localStorage|eval|https?:|url\(/, 'krój przychodzi wiadomością, nie z sieci');
  assert.ok(WSTAWKA_KROJOW.length < 1300, 'mały dodatek: ' + WSTAWKA_KROJOW.length);
  const js = /<script id="jaskinia-kroje">([\s\S]*?)<\/script>/.exec(WSTAWKA_KROJOW)[1], sl = [], dodane = [], zmienne = {}, parent = {}, win = {};
  class FontFace { constructor(rodzina, dane, o) { if (!(dane instanceof ArrayBuffer)) throw new Error('to nie bajty'); Object.assign(this, { rodzina, ...o }); } }
  new Function('window', 'parent', 'document', 'addEventListener', 'FontFace', js)(win, parent, { documentElement: { style: { setProperty: (k, v) => { zmienne[k] = v; } } }, fonts: { add: (f) => dodane.push(f) } }, (t, f) => sl.push(f), FontFace);
  const mow = (d, source = parent) => sl.forEach((f) => f({ source, data: d })), krój = (r) => ({ rodzina: r, waga: '300 1000', rozciag: '50% 150%', zakres: 'U+0000-00FF', dane: new ArrayBuffer(8) });
  mow({ jaskinia: 1, type: 'kroje', kroje: [krój('Obcy')] }, {}); mow({ type: 'kroje', kroje: [krój('Obcy')] }); mow({ jaskinia: 1, type: 'kroje', kroje: 'nie lista' }); assert.equal(dodane.length, 0, 'nie od twarzy albo nie lista: nic');
  mow({ jaskinia: 1, type: 'kroje', kroje: [{ rodzina: 'Zły', dane: 'tekst' }, krój('Recursive V')] }); assert.deepEqual(dodane.map((f) => [f.rodzina, f.weight, f.stretch, f.unicodeRange]), [['Recursive V', '300 1000', '50% 150%', 'U+0000-00FF']], 'zły odpada, dobry zostaje');
  mow({ jaskinia: 1, type: 'kroje', kroje: [krój('Drugi raz')] }); assert.equal(dodane.length, 1, 'raz na wczytanie');
  mow({ jaskinia: 1, type: 'look', kroj: { tytul: { rodzina: '"Anybody V", sans-serif' } } }); assert.equal(zmienne['--jk-kroj-tytul'], '"Anybody V", sans-serif');
});

test('KP1. spis poleceń dostaje narzędzie w wyglądzie domu, które ma guziki; gra i sam obraz nie dostają nic', () => {
  assert.ok(zKlockami('<!doctype html><body class="jk"><button>Zapisz</button>').includes(WSTAWKA_POLECEN)); assert.ok(maPolecenia('<body class="jk ciemny"><script>el("button")</script>'));
  for (const bez of ['<body><button>Graj</button><canvas></canvas>', '<body class="jk"><p>sam tekst</p>', '<body class="jkx"><button>a</button>']) assert.ok(!zKlockami('<!doctype html>' + bez).includes('jaskinia-polecenia'), bez);
});
