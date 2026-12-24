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
  assert.equal(Object.keys(paneleCzyste(Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['p' + i, { z: true }])))).length, 12);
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
