// Gra odłożona na bok (twarz/jaskinia/52-przyrzady.js, blok <odlozone>): okno „Gra” przechodzi do innego projektu, a poprzednia
// strona czeka schowana i wraca taka, jaka była. Znalazła to Astra 15 XII 2026 (pięć klocków w Anvilu, po powrocie trzy).
// Sprawdzian uruchamia prawdziwy kawałek kodu na najmniejszym DOM, który umie to, o co chodzi: ruch bez wypięcia ze strony.
// Prawdziwa ręka w Edge (17 XII): pięć klocków, JV Web, powrót, pięć i da się budować dalej; po samym zastąpieniu ramki trzy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zrodlo = readFileSync(new URL('../twarz/jaskinia/52-przyrzady.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const kawalek = zrodlo.slice(zrodlo.indexOf('/* <odlozone> */'), zrodlo.indexOf('/* </odlozone> */'));

class El {
  constructor(nazwa, { bezRuchu = false } = {}) { this.nazwa = nazwa; this.dzieci = []; this.rodzic = null; this.wczytan = 0; if (!bezRuchu) this.moveBefore = (el) => { if (!el.isConnected || !this.isConnected) throw new Error('oba muszą stać na stronie'); el._wyjmij(); el.rodzic = this; this.dzieci.push(el); }; }
  get isConnected() { let x = this; while (x.rodzic) x = x.rodzic; return x.nazwa === 'body'; }
  get lastElementChild() { return this.dzieci.at(-1) ?? null; }
  _wyjmij() { if (this.rodzic) this.rodzic.dzieci.splice(this.rodzic.dzieci.indexOf(this), 1); this.rodzic = null; }
  append(...e) { for (const x of e) { x._wyjmij(); x.rodzic = this; this.dzieci.push(x); if (this.isConnected) x.wczytan++; } } // zwykłe wstawienie wczytuje ramkę od nowa
  remove() { this._wyjmij(); }
  replaceWith(x) { const r = this.rodzic, i = r.dzieci.indexOf(this); this._wyjmij(); x._wyjmij(); x.rodzic = r; r.dzieci.splice(i, 0, x); }
}
function strona({ telefon = false, pamiec = 8, bezRuchu = false } = {}) {
  const body = new El('body'), poId = {}, okna = { g1: { type: 'gra' }, g2: { type: 'gra' } }, mowi = [], LIVE = new Map();
  const g = { phone: telefon, navigator: { deviceMemory: pamiec }, document: { body, getElementById: (id) => poId[id] ?? null }, h: (tag, a) => { const e = new El(tag, { bezRuchu }); poId[a.id] = e; return e; },
    oknoStan: (id) => okna[id] ?? null, liveTalk: (e, m) => mowi.push([e.url, m.visible]), LIVE, liveOdejdzie: () => {}, liveBar: () => new El('pasek'), requestAnimationFrame: (f) => f(), liveVisibility: () => {} };
  const f = new Function(...Object.keys(g), kawalek + 'return { ODLOZONE, odlozGre, wrocDoGry, sprzatnijOdlozone };')(...Object.values(g));
  const gra = (id, url, gosc = null) => { const pudlo = new El('pudlo-' + id, { bezRuchu }); body.append(pudlo); const el = new El('gra ' + url), ramka = new El('ramka'); pudlo.append(el); el.append(ramka, new El('pasek')); return { e: { id, url, gosc, vis: true }, el, ramka, pudlo }; };
  return { ...f, body, okna, mowi, LIVE, gra, polka: () => poId['jk-odlozone'] };
}

test('GO1. gra odłożona i przywrócona to ta sama strona, bez wczytania od nowa, pod nowym paskiem', () => {
  const s = strona(), x = s.gra('g1', 'https://a/'), pasek = x.el.lastElementChild, wczytan = x.el.wczytan;
  assert.equal(s.odlozGre(x.e, x.el), true);
  assert.ok(x.el.isConnected, 'nie opuszcza strony ani na chwilę');
  assert.equal(x.el.rodzic, s.polka());
  assert.deepEqual(s.mowi, [['https://a/', false]], 'gra z umową słyszy, że jej nie widać');
  const w = s.wrocDoGry({ id: 'g1' }, x.pudlo, 'https://a/');
  assert.equal(w.el, x.el); assert.equal(w.e, x.e);
  assert.equal(x.el.rodzic, x.pudlo);
  assert.equal(x.el.wczytan, wczytan, 'ani razu nie wstawiona od nowa');
  assert.notEqual(x.el.lastElementChild, pasek);
  assert.equal(s.LIVE.get('g1'), x.e);
  assert.equal(s.wrocDoGry({ id: 'g1' }, x.pudlo, 'https://a/'), null, 'drugi raz nie ma czego oddać');
});

test('GO2. każde okno ma swoje, najstarsza odchodzi pierwsza, a ile czeka, zależy od komputera', () => {
  const s = strona({ pamiec: 4 });
  for (const u of ['https://a/', 'https://b/', 'https://c/']) { const x = s.gra('g1', u); s.odlozGre(x.e, x.el); }
  assert.deepEqual([...s.ODLOZONE.keys()], ['g1|https://b/', 'g1|https://c/']);
  assert.equal(s.polka().dzieci.length, 2, 'ta, która odeszła, znika ze strony');
  assert.equal(s.wrocDoGry({ id: 'g2' }, s.gra('g2', 'https://x/').pudlo, 'https://b/'), null, 'inne okno nie zabiera cudzej gry');
  const duzy = strona({ pamiec: 8 });
  for (const u of ['https://a/', 'https://b/', 'https://c/', 'https://d/', 'https://e/']) { const x = duzy.gra('g1', u); duzy.odlozGre(x.e, x.el); }
  assert.equal(duzy.ODLOZONE.size, 4);
});

test('GO3. zamknięte okno zabiera swoje odłożone gry', () => {
  const s = strona(), a = s.gra('g1', 'https://a/'), b = s.gra('g2', 'https://b/');
  s.odlozGre(a.e, a.el); s.odlozGre(b.e, b.el);
  delete s.okna.g1;
  s.sprzatnijOdlozone();
  assert.deepEqual([...s.ODLOZONE.keys()], ['g2|https://b/']);
  assert.equal(a.el.isConnected, false);
});

test('GO4. telefon, przeglądarka bez moveBefore i narzędzie domu robią to, co dotąd: nic nie czeka', () => {
  for (const s of [strona({ telefon: true }), strona({ bezRuchu: true })]) { const x = s.gra('g1', 'https://a/'); assert.equal(s.odlozGre(x.e, x.el), false); assert.equal(s.ODLOZONE.size, 0); }
  const s = strona(), x = s.gra('g1', 'https://dom/gosc/1', { id: 'x' });
  assert.equal(s.odlozGre(x.e, x.el), false);
});
