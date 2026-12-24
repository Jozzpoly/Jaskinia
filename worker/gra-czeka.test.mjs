// Gra czeka, gdy on pisze (24 XII 2026). Dwie połowy: wstawka w stronie gry (worker/klocki-postoj.mjs) na zmyślonym zegarze przeglądarki, i twarz, która
// wie, kiedy pisze (twarz/jaskinia/52n-postoj.js, część <postoj>). Prawdziwe pole, prawdziwe klawisze i prawdziwe gry: proby/okna/gra-czeka.mjs.
// Uruchomienie: node --test worker/gra-czeka.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { SKRYPT_POSTOJU } from './klocki-postoj.mjs';
import { zKlockami, SKRYPT_OKNA } from './klocki-goscia.mjs';
import { plikJk } from './klocki-podepnij.mjs';

// strona gry: klatka co 16 ms, budziki i zegar pod ręką testu
function strona({ przed = '' } = {}) {
  let t = 1000, nr = 0; const klatki = new Map(), budziki = new Map(), sl = {}, wyslane = [], rodzic = { postMessage: (m) => wyslane.push(m) }, zdarzenia = [];
  class AudioContext { constructor() { this.state = 'running'; } suspend() { this.state = 'suspended'; return Promise.resolve(); } resume() { this.state = 'running'; return Promise.resolve(); } }
  const ruch = { playState: 'running', pause() { this.playState = 'paused'; }, play() { this.playState = 'running'; } };
  const w = { performance: { now: () => t }, console, Map, Set, AudioContext, parent: rodzic,
    requestAnimationFrame: (f) => { klatki.set(++nr, f); return nr; }, cancelAnimationFrame: (id) => { klatki.delete(id); },
    setTimeout: (f, ms = 0) => { budziki.set(++nr, { f, o: t + (+ms || 0) }); return nr; }, clearTimeout: (id) => { budziki.delete(id); }, setInterval: (f, ms) => { budziki.set(++nr, { f, o: t + ms, co: ms }); return nr; }, clearInterval: (id) => { budziki.delete(id); },
    addEventListener: (n, f) => { (sl[n] ||= []).push(f); }, dispatchEvent: (e) => { zdarzenia.push(e); (sl[e.type] || []).forEach((f) => f(e)); return true; },
    CustomEvent: class { constructor(type, o) { this.type = type; this.detail = o.detail; } }, KeyboardEvent: class { constructor(type, o) { Object.assign(this, o, { type }); } } };
  w.document = { activeElement: null, body: { dispatchEvent: (e) => w.dispatchEvent(e) }, getAnimations: () => [ruch] }; w.window = w; vm.createContext(w);
  if (przed) vm.runInContext(przed, w); vm.runInContext(SKRYPT_POSTOJU, w);
  const mija = (ms) => { for (const kon = t + ms; t < kon;) { t += Math.min(16, kon - t); for (const [id, b] of [...budziki]) if (budziki.has(id) && b.o <= t) { if (b.co) b.o += b.co; else budziki.delete(id); b.f(); } const l = [...klatki]; for (const [id, f] of l) if (klatki.delete(id)) f(t); } };
  return { w, mija, zdarz: (n, e = {}) => (sl[n] || []).forEach((f) => f({ isTrusted: true, ...e })), powiedz: (d, source = rodzic) => (sl.message || []).forEach((f) => f({ data: { jaskinia: 1, ...d }, source })), wyslane, ruch, zdarzenia, js: (k) => vm.runInContext(k, w) };
}
const GRA = 'var l = []; (function k(t) { if (t !== undefined) l.push(t); requestAnimationFrame(k); })();', stoj = (S, stoi, inne = {}) => S.powiedz({ type: 'postoj', stoi, gra: true, ...inne });

test('GC1. klatki stoją przez cały postój, a po nim gra idzie od tej samej chwili: żadna klatka nie jest skokiem', () => {
  const S = strona(); S.js(GRA); S.mija(320); const ile = S.js('l.length'), przed = S.js('performance.now()'); assert.equal(ile, 20);
  stoj(S, true); S.mija(60000); assert.equal(S.js('l.length'), ile + 2, 'dwie klatki na nowy wymiar okna i koniec'); assert.equal(S.js('performance.now()'), przed + 2, 'zegar gry też stoi'); assert.equal(JSON.stringify(S.wyslane.at(-1)), '{"jaskinia":1,"type":"postoj","stoi":true}');
  stoj(S, false); S.mija(320); const r = S.js('l').slice(1).map((x, i) => x - S.js('l')[i]); assert.equal(S.js('l.length'), ile + 22); assert.ok(Math.max(...r) <= 16 && Math.min(...r) > 0, 'najdłuższa klatka: ' + Math.max(...r)); assert.equal(S.js('performance.now()'), przed + 322);
  assert.equal(S.wyslane.at(-1).stoi, false);
});

test('GC2. budzik dzwoni po tylu milisekundach gry, ile gra podała; odwołany w postoju milczy; zegar co chwilę opuszcza postój', () => {
  const S = strona(); S.js("var d = [], n = 0; setTimeout((a) => d.push('bomba' + a), 1000, '!'); var odw = setTimeout(() => d.push('nie'), 1000); setTimeout(() => d.push('daleki'), 90000); var z = setInterval(() => n++, 100);"); S.mija(480); assert.equal(S.js('n'), 4);
  stoj(S, true); S.mija(60000); assert.deepEqual([...S.js('d')], []); assert.equal(S.js('n'), 4); S.js('clearTimeout(odw)'); stoj(S, false);
  S.mija(480); assert.deepEqual([...S.js('d')], [], 'zostało jej jeszcze trochę'); S.mija(80); assert.deepEqual([...S.js('d')], ['bomba!']); assert.ok(S.js('n') >= 8); S.js('clearInterval(z)'); const n = S.js('n');
  S.mija(88800); assert.deepEqual([...S.js('d')], ['bomba!'], 'daleki też nie wie o postoju'); S.mija(400); assert.deepEqual([...S.js('d')], ['bomba!', 'daleki']); assert.equal(S.js('n'), n);
  S.js('var x = setTimeout(() => d.push(1), 10); clearInterval(x)'); S.mija(50); assert.equal(S.js('d.length'), 2, 'numery są wspólne, jak w przeglądarce');
});

test('GC3. klawisz trzymany w chwili, gdy poszedł pisać, jest puszczony, a dźwięk i animacje milkną i wracają te same', () => {
  const S = strona(); S.js("var g = {}; addEventListener('keydown', (e) => { g[e.code] = 1; }); addEventListener('keyup', (e) => { delete g[e.code]; }); var a = new AudioContext(), c = new AudioContext(); c.state = 'suspended';");
  S.zdarz('keydown', { code: 'KeyW', key: 'w', keyCode: 87 }); assert.equal(S.js('g.KeyW'), 1); stoj(S, true); assert.equal(S.js('g.KeyW'), undefined);
  assert.equal(S.js('a.state'), 'suspended'); assert.equal(S.ruch.playState, 'paused'); stoj(S, false); assert.equal(S.js('a.state'), 'running'); assert.equal(S.js('c.state'), 'suspended', 'co gra uciszyła sama, zostaje ciche'); assert.equal(S.ruch.playState, 'running');
});

test('GC4. stoi tylko gra; strona może powiedzieć inaczej w obie strony, a klik w grę rusza ją bez pytania', () => {
  const S = strona(); stoj(S, true, { gra: false }); assert.equal(S.wyslane.at(-1).stoi, false, 'narzędzie idzie dalej'); S.js('window.jkCzeka = true'); stoj(S, true, { gra: false }); assert.equal(S.wyslane.at(-1).stoi, true);
  S.js('window.jkCzeka = undefined'); stoj(S, true); S.zdarz('pointerdown'); assert.equal(S.wyslane.at(-1).stoi, false); S.js('window.jkCzeka = false'); stoj(S, true); assert.equal(S.wyslane.at(-1).stoi, false, 'gra z innymi ludźmi nie czeka');
  S.js('window.jkCzeka = undefined'); S.powiedz({ type: 'postoj', stoi: true, gra: true }, {}); assert.equal(S.wyslane.at(-1).stoi, false, 'cudze okno niczego nie zatrzyma'); assert.deepEqual(S.zdarzenia.filter((e) => e.type === 'jk-postoj').map((e) => e.detail.stoi), [true, false], 'gra dowiaduje się o każdym');
});

test('GC5. obraz nie znika: po zmianie wymiaru gra rysuje dwie klatki i dalej stoi, a prośba o obraz pracy dostaje go po jej klatce', () => {
  const S = strona(); S.js(GRA); S.mija(160); stoj(S, true); S.mija(1000); const n = S.js('l.length'); S.zdarz('resize'); S.mija(1000); assert.equal(S.js('l.length'), n + 2); const r = S.js('l').slice(-3); assert.ok(r[1] - r[0] > 0 && r[2] - r[1] > 0 && r[2] - r[0] < 20, 'ani zero, ani skok: ' + r);
  S.js("var kto = []; var pop = l.push.bind(l); l.push = (t) => { kto.push('gra'); return pop(t); }; addEventListener('message', (e) => { if (e.data.type === 'portret?') requestAnimationFrame(() => kto.push('obraz')); });"); S.powiedz({ type: 'portret?' }); S.mija(1000); assert.deepEqual([...S.js('kto')].slice(0, 2), ['gra', 'obraz']);
  stoj(S, false); S.mija(160); const k = S.js('l').slice(-10); assert.ok(k.every((x, i) => !i || (x > k[i - 1] && x - k[i - 1] <= 16)), 'po postoju dalej bez skoku: ' + k);
});

test('GC6. postój idzie do gry, która ma klatki albo zegar, przed wszystkim innym; reszta nie dostaje ani bajtu; jk.js słucha w nim tylko Jaskini', () => {
  const gra = zKlockami('<!doctype html><head></head><body><script>requestAnimationFrame(f)</script>'); assert.ok(gra.indexOf('id="jaskinia-postoj"') > 0 && gra.indexOf('id="jaskinia-postoj"') < gra.indexOf('id="jaskinia-klocki"'));
  assert.ok(!zKlockami('<!doctype html><head></head><body>lista').includes('jaskinia-postoj')); assert.ok(zKlockami('<head></head><script type="module">import * as THREE from "three"; r.setAnimationLoop(k)</script>').indexOf('jaskinia-postoj') < zKlockami('<head></head><script type="module">import * as THREE from "three"; r.setAnimationLoop(k)</script>').indexOf('importmap'));
  const jk = plikJk(SKRYPT_OKNA), i = jk.indexOf('__jkPostoj'); assert.ok(i > 0 && i < jk.indexOf('window.jk={')); assert.match(jk, /e\.source !== parent \|\| e\.origin !== DOKAD \|\| !d \|\| d\.jaskinia !== 1/); assert.ok(!/stoi: stoi \}, '\*'\)/.test(jk));
});

// twarz: pola, okna i jego ręka na niby
const plik = readFileSync(new URL('../twarz/jaskinia/52n-postoj.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), CZESC = plik.slice(plik.indexOf('/* <postoj> */'), plik.indexOf('/* </postoj> */'));
function twarz() {
  const wyslane = [], pole = (value = '', obok = false) => ({ value, isConnected: true, closest: (q) => (obok && q.includes('.rz-pisz') ? {} : null) });
  const e = (id, x = {}) => ({ id, url: 'https://gra.example/' + id, vis: true, ...x });
  const w = { Date, String, Object, console, setInterval: () => 7, clearInterval: () => {}, DEMO_URL: 'pokaz:pilki', document: { activeElement: null }, jazda: new Set(), liveTalk: (o, m) => wyslane.push([o.id, m.type, m.stoi, m.gra]), postojZnak: () => {},
    L: { wins: { gra: { type: 'gra' }, auto: { type: 'przyrzad' }, mapa: { type: 'przyrzad' }, bok: { type: 'okno:x' }, lab: { type: 'przyrzad' }, schowana: { type: 'gra' } } }, polkaNarzedzia: (g) => g.polka || 'tworzenie', guestNow: (id) => ({ a: { polka: 'swiat' }, m: {}, b: {} })[id] || null };
  w.jazdaTu = (id) => w.jazda.has(id); w.LIVE = new Map([e('gra'), e('auto', { gosc: { id: 'a' } }), e('mapa', { gosc: { id: 'm' } }), e('bok', { gosc: { id: 'b' }, okno: {} }), e('lab', { vis: null }), e('schowana', { vis: false })].map((x) => [x.id, x]));
  vm.createContext(w); vm.runInContext(CZESC, w); const js = (k) => vm.runInContext(k, w);
  return { w, js, pole, wez: () => wyslane.splice(0), wejdz: (p, wprost, t) => { w.document.activeElement = w._p = p; js(`postojWejscie(_p, ${wprost}, ${t})`); }, sprawdz: (t) => js(`postojSprawdz(${t})`), pisze: (p) => { w._p = p; js('postojTrwa(_p, postojTekst(_p))'); } };
}

test('GC7. wchodzi w pole: stają wszystkie okna; które z nich są grą, mówi twarz; okno, w którym powtarza się przejazd, idzie dalej', () => {
  const T = twarz(); T.w.jazda.add('lab'); T.wejdz(T.pole(), true, 1000); assert.deepEqual(T.wez(), [['gra', 'postoj', true, true], ['auto', 'postoj', true, true], ['mapa', 'postoj', true, false], ['bok', 'postoj', true, false], ['schowana', 'postoj', true, true]]);
  T.w.jazda.clear(); T.w.LIVE.get('schowana').vis = true; T.sprawdz(1200); assert.deepEqual(T.wez(), [['lab', 'postoj', true, true]], 'przejazd się skończył; ukryte okno wróciło na wierzch i dalej stoi, bo on pisze');
  T.w.document.activeElement = { tagName: 'IFRAME', closest: () => null }; T.sprawdz(1400); assert.deepEqual(T.wez().map((x) => x[2]), Array(6).fill(false), 'klik w grę: wszystkie ruszają');
});

test('GC8. wysłane słowo puszcza grę, choć kursor zostaje w polu: pole opróżnione, narysowane od nowa albo wysłane strzałką', () => {
  const T = twarz(), p = T.pole(); T.wejdz(p, true, 1000); p.value = 'ta skrzynia'; T.pisze(p); T.sprawdz(1200); T.wez(); p.value = ''; T.sprawdz(1400); assert.equal(T.wez()[0][2], false, 'opróżnione');
  T.wejdz(p, false, 1500); assert.deepEqual(T.wez(), [], 'strona oddała mu puste pole po wysłaniu: gra idzie dalej'); p.value = 'a'; T.pisze(p); assert.equal(T.wez()[0][2], true, 'pierwsza litera znowu ją zatrzymuje');
  const nowe = T.pole(); p.isConnected = false; T.wejdz(nowe, false, 1700); assert.equal(T.wez()[0][2], false, 'narysowane od nowa, już bez tekstu');
  T.wejdz(nowe, true, 2000); nowe.value = 'jeszcze jedno'; T.pisze(nowe); T.wez(); T.w.document.activeElement = T.pole('', true); T.sprawdz(2200); assert.deepEqual(T.wez(), [], 'ręka na strzałce obok pola: dalej to samo słowo'); nowe.value = ''; T.sprawdz(2400); assert.equal(T.wez()[0][2], false);
});

test('GC9. rozmowa narysowana od nowa pod jego ręką niczego nie rusza, a sam skasowany tekst to jeszcze nie wysłane słowo', () => {
  const T = twarz(), p = T.pole(); T.wejdz(p, true, 1000); p.value = 'pół zdania'; T.pisze(p); T.wez(); const drugie = T.pole('pół zdania'); p.isConnected = false; T.w.document.activeElement = null; T.sprawdz(1200); assert.deepEqual(T.wez(), [], 'chwila na powrót'); T.wejdz(drugie, false, 1300); T.sprawdz(1500); assert.deepEqual(T.wez(), []);
  drugie.value = ''; T.pisze(drugie); T.sprawdz(1700); assert.deepEqual(T.wez(), [], 'skasował litery i dalej tam stoi'); drugie.isConnected = false; T.w.document.activeElement = null; T.sprawdz(1900); T.sprawdz(2400); assert.equal(T.wez()[0][2], false, 'pole zniknęło na dobre');
});

// Opus czatu i Neon, 25 XII 2026: gry z opuszczonych zakładek rysowały dalej, a komputer stał na 100%
test('GC10. gra, której nie widać, stoi i rusza, gdy wróci na wierzch; schowanie całej strony niczego tu nie zmienia, a powtórka w ukrytym oknie idzie dalej', () => {
  const T = twarz(), idz = () => { T.js('postojPowiedz()'); return T.wez(); }; assert.deepEqual(idz(), [['schowana', 'postoj', true, true]]); assert.deepEqual(idz(), [], 'mówi raz');
  T.w.LIVE.get('gra').vis = false; T.w.document.hidden = true; assert.deepEqual(idz(), []); T.w.document.hidden = false; assert.deepEqual(idz(), [['gra', 'postoj', true, true]]);
  T.w.LIVE.get('schowana').vis = true; assert.deepEqual(idz(), [['schowana', 'postoj', false, true]]); T.w.jazda.add('gra'); assert.deepEqual(idz(), [['gra', 'postoj', false, true]]);
  T.w.jazda.clear(); idz(); T.js('postojNowa(LIVE.get("gra"))'); assert.deepEqual(T.wez(), [['gra', 'postoj', true, true]], 'nowa strona w ukrytym oknie też to słyszy');
});
