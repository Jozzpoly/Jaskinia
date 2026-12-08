// Łącznik ręki: guzik na płótnie klika (8 XII 2026, Opus czatu; wiersz R6 jego 100%, rundy/2026-12-08-odzyskanie-zrozumienia
// we wspólnej pamięci agentów). Jego słowa z 8 XII: „nie moge nawet kliknac zagraj na panelu bo strona mysli ze chce
// zmienic obraz panelu”.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Reka } from '../public/reka-silnik.mjs';
import { podepnijReke, naKlikalnym, PROG_GUZIKA } from '../public/reka-wskaznik.mjs';

const R = (id, x, y, w = 100, h = 60) => ({ id, x, y, w, h });
const prost = (r, id) => { const x = r.stan().rzeczy.find((q) => q.id === id); return { x: x.x, y: x.y }; };

// Udawany element twarzy: zbiera słuchaczy, liczy przechwycenia wskaźnika i umie powiedzieć, co jest w środku.
function plotno() {
  const sluchacze = new Map();
  const el = {
    style: {}, clientWidth: 800, clientHeight: 600, przechwycen: 0,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    contains: (x) => x === guzik || x === karta,
    setPointerCapture() { el.przechwycen += 1; },
    addEventListener(n, f) { if (!sluchacze.has(n)) sluchacze.set(n, f); }, removeEventListener() {},
  };
  const guzik = { tagName: 'BUTTON' };
  const karta = { tagName: 'DIV' };
  const cel = (ktory) => ({ closest: (sel) => (ktory === guzik && sel.includes('button') ? guzik : null) });
  return { el, sluchacze, naGuziku: cel(guzik), naKarcie: cel(karta) };
}
const zdarzenie = (target, clientX, clientY, extra = {}) => ({ isPrimary: true, pointerId: 1, button: 0, buttons: 1, pointerType: 'mouse', timeStamp: 0, clientX, clientY, target, preventDefault() {}, ...extra });

test('naKlikalnym: guzik w środku płótna tak, zwykła część karty nie, zdarzenie bez celu nie', () => {
  const { el, naGuziku, naKarcie } = plotno();
  assert.equal(naKlikalnym({ target: naGuziku }, el), true);
  assert.equal(naKlikalnym({ target: naKarcie }, el), false);
  assert.equal(naKlikalnym({}, el), false);
});

test('klik lewym na guziku bez ruchu: ręka nic nie bierze, nic nie zaznacza i nie przechwytuje wskaźnika (klik zostaje guzikowi)', (t) => {
  const { el, sluchacze, naGuziku } = plotno();
  const r = new Reka({ rzeczy: [R('a', 0, 0)] });
  t.after(podepnijReke(el, r, { klawiatura: null }));
  sluchacze.get('pointerdown')(zdarzenie(naGuziku, 50, 30));
  sluchacze.get('pointermove')(zdarzenie(naGuziku, 50 + PROG_GUZIKA - 1, 30));
  sluchacze.get('pointerup')(zdarzenie(naGuziku, 50 + PROG_GUZIKA - 1, 30, { buttons: 0 }));
  assert.equal(r.stan().tryb, 'spoczynek');
  assert.deepEqual([...r.stan().zaznaczone], []);
  assert.equal(el.przechwycen, 0);
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0 });
});

test('wciśnięcie na guziku i ruch za progiem: karta jedzie od miejsca wciśnięcia, o całą drogę ręki', (t) => {
  const { el, sluchacze, naGuziku } = plotno();
  const r = new Reka({ rzeczy: [R('a', 0, 0)] });
  t.after(podepnijReke(el, r, { klawiatura: null }));
  sluchacze.get('pointerdown')(zdarzenie(naGuziku, 50, 30));
  for (let i = 1; i <= 10; i++) sluchacze.get('pointermove')(zdarzenie(naGuziku, 50 + i * 12, 30, { timeStamp: i * 16 }));
  sluchacze.get('pointerup')(zdarzenie(naGuziku, 170, 30, { buttons: 0, timeStamp: 200 }));
  assert.equal(el.przechwycen, 1);
  assert.deepEqual(prost(r, 'a'), { x: 120, y: 0 });
});

test('środkowy przycisk nad guzikiem dalej przesuwa przestrzeń od razu', (t) => {
  const { el, sluchacze, naGuziku } = plotno();
  const r = new Reka({ rzeczy: [R('a', 0, 0)] });
  t.after(podepnijReke(el, r, { klawiatura: null }));
  sluchacze.get('pointerdown')(zdarzenie(naGuziku, 50, 30, { button: 1, buttons: 4 }));
  assert.equal(el.przechwycen, 1);
  for (let i = 1; i <= 4; i++) sluchacze.get('pointermove')(zdarzenie(naGuziku, 50 - i * 10, 30, { buttons: 4, timeStamp: i * 16 }));
  sluchacze.get('pointerup')(zdarzenie(naGuziku, 10, 30, { button: 1, buttons: 0 }));
  assert.equal(r.stan().kamera.x, 40);
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0 });
});

test('wciśnięcie na zwykłej części karty działa jak dotąd: ręka bierze od razu', (t) => {
  const { el, sluchacze, naKarcie } = plotno();
  const r = new Reka({ rzeczy: [R('a', 0, 0)] });
  t.after(podepnijReke(el, r, { klawiatura: null }));
  sluchacze.get('pointerdown')(zdarzenie(naKarcie, 50, 30));
  assert.equal(el.przechwycen, 1);
  sluchacze.get('pointerup')(zdarzenie(naKarcie, 50, 30, { buttons: 0 }));
  assert.deepEqual([...r.stan().zaznaczone], ['a']);
});

test('dwuklik na guziku nie otwiera wnętrza rzeczy', (t) => {
  const { el, sluchacze, naGuziku } = plotno();
  const r = new Reka({ rzeczy: [R('a', 0, 0)] });
  let otwarte = 0;
  t.after(podepnijReke(el, r, { klawiatura: null, naDwuklik: () => { otwarte += 1; } }));
  sluchacze.get('dblclick')(zdarzenie(naGuziku, 50, 30));
  assert.equal(otwarte, 0);
});
