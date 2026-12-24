// Komunikat na dole ekranu (twarz/jaskinia/50-shell.js: jtoast): schodzi z drogi, gdy ręka idzie dalej, ale nie zanim dało się go przeczytać, a słowo o pracy Jozza
// (układ odłożony do kopii, zapis, który się nie udał) stoi swój czas albo do krzyżyka. Uruchamia prawdziwy kawałek kodu na najmniejszych podstawkach i zegarze z ręki.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const zrodlo = readFileSync(new URL('../twarz/jaskinia/50-shell.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const a = zrodlo.indexOf('const JT_ZOSTAJE ='), b = zrodlo.indexOf('/* never over a field he writes in', a); assert.ok(a > 0 && b > a);

class Node { constructor(cls = '') { this.klasy = new Set(cls.split(' ').filter(Boolean)); this.children = []; this.rodzic = null; this.sl = {}; this.classList = { contains: (k) => this.klasy.has(k) }; }
  append(...e) { for (const x of e) if (x instanceof Node) { x.rodzic = this; this.children.push(x); } } remove() { if (this.rodzic) this.rodzic.children = this.rodzic.children.filter((x) => x !== this); this.rodzic = null; }
  get isConnected() { return !!this.rodzic; } contains(x) { return x === this || this.children.some((d) => d.contains(x)); } addEventListener(n, f) { this.sl[n] = f; } }
function swiat() {
  let teraz = 0, nr = 0; const timery = new Map(), okno = {}, toastBox = new Node();
  const g = { Node, toastBox, logEv() {}, icon: () => new Node(), t: (s, ...x) => s.replace(/\{(\d)\}/g, (_, i) => x[i]), jtoastMiejsce() {}, Date: { now: () => teraz }, Math,
    h: (tag, at, ...dz) => { const e = new Node(at?.class || ''); e.tekst = at?.text; e.klik = at?.onclick; e.append(...dz.filter(Boolean)); return e; },
    setTimeout: (f, ms) => { timery.set(++nr, { f, kiedy: teraz + ms }); return nr; }, clearTimeout: (i) => timery.delete(i),
    addEventListener: (n, f) => { (okno[n] ||= new Set()).add(f); }, removeEventListener: (n, f) => okno[n]?.delete(f) };
  const { jtoast } = new Function(...Object.keys(g), zrodlo.slice(a, b) + 'return { jtoast };')(...Object.values(g));
  const minie = (ms) => { const cel = teraz + ms; for (;;) { const x = [...timery].filter(([, q]) => q.kiedy <= cel).sort((p, q) => p[1].kiedy - q[1].kiedy)[0]; if (!x) break; timery.delete(x[0]); teraz = x[1].kiedy; x[1].f(); } teraz = cel; };
  return { jtoast, minie, box: toastBox, klik: (gdzie = new Node()) => { for (const f of [...(okno.pointerdown || [])]) f({ target: gdzie }); }, gra: () => { for (const f of [...(okno.blur || [])]) f({ target: {} }); }, sluchaczy: () => (okno.pointerdown?.size || 0) + (okno.blur?.size || 0) };
}
const cofnij = { label: 'Cofnij', act() {} };

test('słowo o ostatnim ruchu schodzi, gdy ręka idzie dalej, także do gry', () => {
  for (const jak of ['klik', 'gra']) { const s = swiat(), e = s.jtoast('Zamknięte: Mapa.', cofnij); s.minie(1700); s[jak](); s.minie(400); assert.ok(e.isConnected); s.minie(200); assert.equal(e.isConnected, false, jak); assert.equal(s.sluchaczy(), 0); }
  const s = swiat(), e = s.jtoast('Zamknięte: Mapa.', cofnij); s.minie(300); s.klik(); s.minie(6000); assert.ok(e.isConnected, 'to samo kliknięcie, które je wywołało, go nie zabiera'); s.minie(800); assert.equal(e.isConnected, false);
});
test('dłuższe zdanie stoi, aż dało się je przeczytać', () => {
  const zdanie = 'Uśpione przy krawędzi: Mapa, Kataster i Karta projektu. Guzik na krawędzi je przywróci.', s = swiat(), e = s.jtoast(zdanie, cofnij); s.minie(1300); s.klik(); s.minie(2500); assert.ok(e.isConnected, 'po 3,8 s jeszcze stoi'); s.minie(1500); assert.equal(e.isConnected, false, 'a po 5,3 s już nie');
});
test('słowo o jego pracy: kliknięcia i gra go nie zabierają, krzyżyk tak, a sam schodzi ze swoim czasem', () => {
  const s = swiat(), e = s.jtoast('Stoi Twój układ z domu. Ten, który był w tej przeglądarce, leży w kopiach (Ustawienia → Kopie).', { label: 'Wolę tamten', act() {} }, 15000);
  s.minie(1500); s.klik(); s.gra(); s.minie(12000); assert.ok(e.isConnected); s.minie(1600); assert.equal(e.isConnected, false); assert.equal(s.sluchaczy(), 0);
  const e2 = s.jtoast('Ta przeglądarka nie zapisała pracy.', null, 15000), x = e2.children.find((d) => d.klasy.has('jk-toast-x')); assert.ok(x); x.klik(); assert.equal(e2.isConnected, false);
});
test('jeden głos naraz, ale słowo o pracy czeka nad nowym; dwa takie stoją razem, trzecie zabiera najstarsze', () => {
  const s = swiat(), k1 = s.jtoast('Zamknięte: Mapa.', cofnij), k2 = s.jtoast('Zamknięte: Karta.', cofnij); assert.deepEqual([k1.isConnected, k2.isConnected], [false, true]);
  const w1 = s.jtoast('pierwsze ważne', null, 15000); assert.equal(k2.isConnected, false); const k3 = s.jtoast('Cofnięte.', null); assert.deepEqual(s.box.children, [w1, k3]);
  const w2 = s.jtoast('drugie ważne', null, 30000); assert.deepEqual(s.box.children, [w1, w2]); const w3 = s.jtoast('trzecie ważne', null, 15000); assert.deepEqual(s.box.children, [w2, w3]);
});
