// Panele wewnątrz narzędzia: to, co narzędzie mówi o nich twarzy, jest daną, a oddajemy je tylko temu samemu narzędziu (twarz/jaskinia/48-panele.js).
// Ręka w przeglądarce: proby/reka/panele-narzedzi.cjs; skrypt po stronie narzędzia: klocki-goscia.test.mjs, KG14 i KG15.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kod = readFileSync(new URL('../twarz/jaskinia/48-panele.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), od = kod.indexOf('function paneleCzyste('); assert.ok(od > 0);
const swiat = () => { const L = { wins: { a: { type: 'przyrzad', st: { gosc: { id: 'gif' } } }, b: { type: 'gra' } } }, zapisy = [], wyslane = []; const f = new Function('L', 'persist', 'liveTalk', kod.slice(od) + 'return { paneleCzyste, paneleOdNarzedzia, paneleDlaNarzedzia };')(L, () => zapisy.push(1), (e, m) => wyslane.push(m)); return { ...f, L, zapisy, wyslane }; };

test('z wiadomości narzędzia zostają nazwy, strony i rozsądne liczby; reszta odpada', () => {
  const { paneleCzyste } = swiat();
  assert.deepEqual(paneleCzyste({ Klatki: { s: 'prawy', r: 280.4, w: 0, b: 0, z: false }, Eksport: { s: 0, r: '300', z: true }, Zły: { s: 'góra', r: 9e9, w: 'x', b: -5, z: 'tak', html: '<b>' }, ['x'.repeat(61)]: { z: true }, Pusty: null }),
    { Klatki: { z: false, s: 'prawy', r: 280 }, Eksport: { z: true, r: 300 }, Zły: { z: false } });
  for (const zle of [null, undefined, 7, 'tekst', [], [{ s: 'lewy' }]]) assert.deepEqual(paneleCzyste(zle), {});
  assert.equal(Object.keys(paneleCzyste(Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['p' + i, { z: true }])))).length, 24);
  assert.deepEqual(paneleCzyste({ A: { z: false, k: 'material', n: '3', h: '180', o: 1 }, B: { z: true, k: 7, n: 0, h: 12, o: 0 }, C: { k: 'zły\u0000znak', n: 500 } }), { A: { z: false, h: 180, k: 'material', n: 3, o: 1 }, B: { z: true }, C: { z: false } }, 'kolumna, miejsce w niej, wysokość i to, że klawisz ma go otworzyć');
  const podle = paneleCzyste(JSON.parse('{"__proto__":{"s":"lewy","z":true},"constructor":{"z":true},"Klatki":{"z":true}}')); assert.deepEqual([Object.keys(podle), Object.getPrototypeOf(podle) === Object.prototype], [['Klatki'], true], 'nazwa, która zmieniałaby samą listę, nie jest nazwą panelu (Neon, 24 XII)');
});

test('okno pamięta panele swojego narzędzia i oddaje je tylko jemu; okno bez narzędzia nic nie dostaje', () => {
  const s = swiat(), gif = { id: 'a', gosc: { id: 'gif' } }; s.paneleDlaNarzedzia(gif); assert.deepEqual(s.wyslane, [], 'nic nie ustawił, nic nie mówimy');
  s.paneleOdNarzedzia(gif, { panele: { Klatki: { s: 'dolny', b: 200 } } }); assert.equal(s.zapisy.length, 1); s.paneleDlaNarzedzia(gif); assert.deepEqual(s.wyslane, [{ type: 'panele', panele: { Klatki: { z: false, s: 'dolny', b: 200 } } }]);
  s.paneleOdNarzedzia(gif, { panele: { Klatki: { s: 'dolny', b: 200 } } }); assert.equal(s.zapisy.length, 1, 'to samo powiedziane drugi raz niczego nie zapisuje');
  s.paneleDlaNarzedzia({ id: 'a', gosc: { id: 'edytor' } }); assert.equal(s.wyslane.length, 1, 'inne narzędzie w tym samym oknie zaczyna od swojego');
  s.paneleOdNarzedzia({ id: 'b', gosc: null }, { panele: { X: { z: true } } }); s.paneleOdNarzedzia({ id: 'nie-ma', gosc: { id: 'gif' } }, { panele: {} }); assert.deepEqual([s.zapisy.length, s.L.wins.b.st], [1, undefined], 'gra i okno, którego już nie ma, nie piszą w układzie');
  s.L.wins.a.st.pn.p = 'zepsute'; const inny = []; s.paneleDlaNarzedzia(gif, (m) => inny.push(m)); assert.deepEqual(inny, [{ type: 'panele', panele: {} }]);
});

test('układy pod nazwą: należą do narzędzia, wracają całe, nowe okno wstaje w ostatnio wybranym, a jedno narzędzie nie widzi układów drugiego', () => {
  const L = { wins: { a: { st: {} }, b: { st: {} }, c: { st: {} } } }, store = { ust: {} }, wyslane = [], dymki = []; let zegar = 0;
  const f = new Function('L', 'store', 'persist', 'liveTalk', 'ustWpisz', 'obj', 't', 'jtoast', 'promptPop', 'openMenu', 'oknoPunkt', kod.slice(od) + 'return { paneleOdNarzedzia, paneleDlaNarzedzia, ukladPaneliZapisz, ukladPaneliDaj, ukladyPaneli, ukladyPaneliPozycje };')(
    L, store, () => {}, (e, m) => wyslane.push(m), (z) => { for (const [k, w] of Object.entries(z)) store.ust[k] = { w, t: ++zegar }; }, (x) => (x && typeof x === 'object' ? x : {}), (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]), (m, d) => dymki.push([m, d]), () => {}, () => {}, () => ({}));
  const a = { id: 'a', gosc: { id: 'tekstury' } }, b = { id: 'b', gosc: { id: 'tekstury' } }, c = { id: 'c', gosc: { id: 'wyspa' } }, moj = { warstwy: { z: false, s: 'lewy', k: 'm', n: 2, h: 200 } };
  assert.equal(f.ukladyPaneliPozycje(a).find((x) => x && x.label === 'Zapisz jako nowy…').disabled, true, 'nie ma czego zapisać, dopóki niczego nie ruszył');
  f.paneleOdNarzedzia(a, { panele: moj }); assert.equal(f.ukladPaneliZapisz(a, '  Malowanie '), true); assert.equal(f.ukladPaneliZapisz(a, '   '), false); assert.deepEqual(f.ukladyPaneli('tekstury'), [{ n: 'Malowanie', p: moj }]); assert.deepEqual(f.ukladyPaneli('wyspa'), []);
  f.paneleDlaNarzedzia(b); assert.deepEqual(wyslane.at(-1), { type: 'panele', panele: moj, caly: true }); const ile = wyslane.length; f.paneleDlaNarzedzia(c); assert.equal(wyslane.length, ile);
  f.paneleOdNarzedzia(a, { panele: { warstwy: { ...moj.warstwy, h: 300 } } }); assert.deepEqual(f.ukladyPaneliPozycje(a).filter(Boolean).map((x) => x.label), [undefined, 'Malowanie', 'Fabryczny', undefined, 'Zapisz w „Malowanie”', 'Zapisz jako nowy…', 'Usuń „Malowanie”']);
  f.ukladPaneliZapisz(a, 'Malowanie'); assert.equal(f.ukladyPaneli('tekstury')[0].p.warstwy.h, 300); dymki.at(-1)[1].act(); assert.equal(f.ukladyPaneli('tekstury')[0].p.warstwy.h, 200, 'Cofnij oddaje to, co było pod tą nazwą');
  f.ukladPaneliDaj(a, null); assert.deepEqual([wyslane.at(-1), L.wins.a.st.pn], [{ type: 'panele', panele: {}, caly: true }, undefined]); const po = wyslane.length; L.wins.b.st = {}; f.paneleDlaNarzedzia(b); assert.equal(wyslane.length, po, 'po „Fabrycznym” nowe okno też jest fabryczne');
  f.ukladPaneliDaj(a, f.ukladyPaneli('tekstury')[0]); f.ukladyPaneliPozycje(a).find((x) => x && x.danger).act(); assert.deepEqual(f.ukladyPaneli('tekstury'), []); dymki.at(-1)[1].act(); assert.equal(f.ukladyPaneli('tekstury').length, 1, 'usunięty wraca jednym kliknięciem');
});
