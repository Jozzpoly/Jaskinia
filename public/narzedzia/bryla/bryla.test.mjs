// Bryła: prawdziwy kod z guest.html na najmniejszej stronie (bez przeglądarki). Wygląd i wyczucie rzutu sprawdza ręka w Edge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HTML = readFileSync(new URL('./guest.html', import.meta.url), 'utf8');
const KOD = /<script>([\s\S]*?)<\/script>/.exec(HTML)[1], STYL = /<style>([\s\S]*?)<\/style>/.exec(HTML)[1];

function otworz({ telefon = false, szer = 390, wys = 844 } = {}) {
  let ziarno = 7; const czas = { teraz: 1000 }, napisy = [], okno = { innerWidth: szer, innerHeight: wys }, glob = {};
  const matma = Object.create(Math); matma.random = () => (ziarno = (ziarno * 16807) % 2147483647) / 2147483647; // te same bryły za każdym razem
  const rysunek = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'getImageData' ? () => ({ data: [20, 24, 40, 255] }) : k === 'fillText' ? (t) => napisy.push(String(t)) : () => ({ addColorStop() {} })), set: (o, k, v) => { if (k !== 'canvas') o[k] = v; return true; } });
  const element = () => { const sluch = {}, e = { style: {}, sluch, textContent: '', className: '', classList: { add() {}, remove() {} }, setAttribute() {}, focus() {}, blur() {}, setPointerCapture() {}, addEventListener: (t, f) => { (sluch[t] ||= []).push(f); }, firstChild: { textContent: '' }, lastChild: { textContent: '' } };
    e.getContext = () => { const r = rysunek(); Object.defineProperty(r, 'canvas', { value: e }); return new Proxy(r, { get: (o, k) => (k === 'canvas' ? e : o[k]) }); }; return e; };
  const wedlugId = new Map([...HTML.matchAll(/\sid="([\w-]+)"/g)].map(([, id]) => [id, element()])), klatki = [];
  okno.parent = okno;
  const dok = { getElementById: (id) => wedlugId.get(id), createElement: element, documentElement: element(), body: element() };
  new Function('window', 'document', 'Math', 'performance', 'matchMedia', 'addEventListener', 'requestAnimationFrame', 'getComputedStyle', 'innerWidth', 'innerHeight', 'devicePixelRatio', 'setTimeout', 'CSS', KOD)(
    okno, dok, matma, { now: () => czas.teraz }, (q) => ({ matches: telefon && /coarse/.test(q) }), (t, f) => { (glob[t] ||= []).push(f); }, (f) => klatki.push(f), () => ({ getPropertyValue: () => '', fontFamily: 'x' }), szer, wys, 1, () => 0, { supports: () => true });
  const B = okno.__BRYLA;
  const minelo = (ms) => { for (let t = 0; t < ms; t += 1000 / 120) { czas.teraz += 1000 / 120; B.krok(); } };
  const palec = (typ, id, x, y, pointerType = 'touch') => { for (const f of wedlugId.get('c').sluch[typ]) f({ pointerId: id, pointerType, button: 0, buttons: typ === 'pointerup' ? 0 : 1, clientX: x, clientY: y, timeStamp: czas.teraz, isPrimary: id === 1 }); };
  const rzut = (id, x1, x2, y) => { for (let i = 1; i <= 8; i++) { palec('pointermove', id, x1 + (x2 - x1) * i / 8, y); minelo(10); } palec('pointerup', id, x2, y); };
  return { B, minelo, palec, rzut, napisy, el: (id) => wedlugId.get(id), klatka: () => { czas.teraz += 17; for (const f of klatki.splice(0)) f(czas.teraz); } };
}

test('BR1. mało miejsca albo palec: nazwy guzików zostają, znikają skróty klawiszy', () => {
  assert.doesNotMatch(STYL, /#pasek[^{}]*span[^{}]*\{[^}]*display:\s*none/, 'nazwa guzika nie znika w żadnym oknie');
  const palec = /@media \(pointer:coarse\)\{((?:[^{}]*\{[^}]*\})*)\}/.exec(STYL)[1];
  assert.match(palec, /#pasek kbd\{display:none\}/);
  assert.match(palec, /min-height:44px/, 'guzik na palec');
  for (const nazwa of ['Nowa bryła', 'Grawitacja', 'Posprzątaj', 'Dźwięk']) assert.ok(HTML.includes('<span>' + nazwa + '</span>'));
});

test('BR2. w pokoju nie leży żadna instrukcja, a jak gra druga osoba, mówi dymek przy „Nowa bryła”', () => { // Jozz, 26 XII: mały guzik, a wyjaśnienie dopiero po najechaniu
  for (const jak of [{ telefon: true }, { szer: 1440, wys: 900 }]) { const o = otworz(jak); o.klatka(); assert.equal(/strzałk|Enter|Złap/.test(o.napisy.join()), false); }
  assert.ok(/<button id="nowa"[^>]*title="[^"]*Druga osoba łapie strzałkami i Enterem/.test(HTML)); assert.equal(HTML.includes('Złap i rzuć'), false);
});

test('BR3. drugi palec to druga ręka: bryła rzucona z palca do palca liczy się jako podanie, w obie strony', () => {
  const o = otworz({ telefon: true }), { B } = o, y = B.ciala[0].y;
  o.palec('pointerdown', 1, B.ciala[0].x, y); for (let x = B.ciala[0].x; x > 90; x -= 12) { o.palec('pointermove', 1, x, y); o.minelo(16); } o.minelo(120);
  o.palec('pointerdown', 2, 320, y); o.minelo(60);
  assert.deepEqual([!!B.rece.A.b, !!B.rece.B.b], [true, false], 'drugi palec czeka z pustą dłonią');
  o.rzut(1, 90, 170, y); o.minelo(500);
  assert.deepEqual([B.wynik.seria, !!B.rece.B.b], [1, true], 'drugi palec złapał w locie');
  o.palec('pointerdown', 3, 80, y); o.rzut(2, 320, 240, y); o.minelo(500);
  assert.deepEqual([B.wynik.seria, !!B.rece.A.b], [2, true], 'i z powrotem');
  o.palec('pointerup', 3, 80, y); assert.equal(!!B.rece.A.b, false);
});
