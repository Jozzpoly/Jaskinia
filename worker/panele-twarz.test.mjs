// Panele wewnątrz narzędzia: to, co narzędzie mówi o nich twarzy, jest daną, a oddajemy je tylko temu samemu narzędziu (twarz/jaskinia/48-panele.js).
// Ręka w przeglądarce: proby/reka/panele-narzedzi.cjs; skrypt po stronie narzędzia: klocki-goscia.test.mjs, KG14 i KG15.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kod = readFileSync(new URL('../twarz/jaskinia/48-panele.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), od = kod.indexOf('function paneleCzyste('); assert.ok(od > 0);
const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const swiat = () => { const L = { wins: { a: { type: 'przyrzad', st: { gosc: { id: 'gif' } } }, b: { type: 'gra' } } }, zapisy = [], wyslane = []; const f = new Function('L', 'persist', 'liveTalk', kod.slice(od) + 'return { paneleCzyste, paneleOdNarzedzia, paneleDlaNarzedzia };')(L, () => zapisy.push(1), (e, m) => wyslane.push(m)); return { ...f, L, zapisy, wyslane }; };

test('z wiadomości narzędzia zostają nazwy, strony i rozsądne liczby; reszta odpada', () => {
  const { paneleCzyste } = swiat();
  assert.deepEqual(paneleCzyste({ Klatki: { s: 'prawy', r: 280.4, w: 0, b: 0, z: false }, Eksport: { s: 0, r: '300', z: true }, Zły: { s: 'góra', r: 9e9, w: 'x', b: -5, z: 'tak', html: '<b>' }, ['x'.repeat(61)]: { z: true }, Pusty: null }),
    { Klatki: { z: false, s: 'prawy', r: 280 }, Eksport: { z: true, r: 300 }, Zły: { z: false } });
  for (const zle of [null, undefined, 7, 'tekst', [], [{ s: 'lewy' }]]) assert.deepEqual(paneleCzyste(zle), {});
  assert.equal(Object.keys(paneleCzyste(Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['p' + i, { z: true }])))).length, 24);
  assert.deepEqual(paneleCzyste({ A: { z: false, k: 'material', n: '3', h: '180', o: 1 }, B: { z: true, k: 7, n: 0, h: 12, o: 0 }, C: { k: 'zły\u0000znak', n: 50000 } }), { A: { z: false, h: 180, k: 'material', n: 3, o: 1 }, B: { z: true }, C: { z: false } }, 'kolumna, miejsce w niej, wysokość i to, że klawisz ma go otworzyć');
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
  const f = new Function('L', 'store', 'persist', 'liveTalk', 'ustWpisz', 'obj', 't', 'jtoast', 'promptPop', 'openMenu', 'oknoPunkt', 'arr', kod.slice(od) + 'return { paneleOdNarzedzia, paneleDlaNarzedzia, ukladPaneliZapisz, ukladPaneliDaj, ukladyPaneli, ukladyPaneliPozycje };')(
    L, store, () => {}, (e, m) => wyslane.push(m), (z) => { const porz = (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, porz(v[k])])) : v); for (const [k, w] of Object.entries(z)) if (!store.ust[k] || JSON.stringify(store.ust[k].w) !== JSON.stringify(porz(w))) store.ust[k] = { w: porz(w), t: ++zegar }; }, (x) => (x && typeof x === 'object' ? x : {}), (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]), (m, d) => dymki.push([m, d]), () => {}, () => {}, () => ({}), (x) => (Array.isArray(x) ? x : []));
  const a = { id: 'a', gosc: { id: 'tekstury' } }, b = { id: 'b', gosc: { id: 'tekstury' } }, c = { id: 'c', gosc: { id: 'wyspa' } }, moj = { warstwy: { z: false, s: 'lewy', k: 'm', n: 2, h: 200 } };
  assert.equal(f.ukladyPaneliPozycje(a).find((x) => x && x.label === 'Zapisz jako nowy…').disabled, true, 'nie ma czego zapisać, dopóki niczego nie ruszył');
  f.paneleOdNarzedzia(a, { panele: moj }); assert.equal(f.ukladPaneliZapisz(a, '  Malowanie '), true); assert.equal(f.ukladPaneliZapisz(a, '   '), false); assert.deepEqual(f.ukladyPaneli('tekstury').map(({ n, p }) => ({ n, p })), [{ n: 'Malowanie', p: moj }]); assert.deepEqual(f.ukladyPaneli('wyspa'), []);
  f.paneleDlaNarzedzia(b); assert.deepEqual(wyslane.at(-1), { type: 'panele', panele: moj, caly: true }); const ile = wyslane.length; f.paneleDlaNarzedzia(c); assert.equal(wyslane.length, ile);
  f.paneleOdNarzedzia(a, { panele: { warstwy: { ...moj.warstwy, h: 300 } } }); assert.deepEqual(f.ukladyPaneliPozycje(a).filter(Boolean).map((x) => x.label), [undefined, 'Malowanie', 'Fabryczny', undefined, 'Zapisz w „Malowanie”', 'Zapisz jako nowy…', 'Usuń „Malowanie”']);
  f.ukladPaneliZapisz(a, 'Malowanie'); assert.equal(f.ukladyPaneli('tekstury')[0].p.warstwy.h, 300); dymki.at(-1)[1].act(); assert.equal(f.ukladyPaneli('tekstury')[0].p.warstwy.h, 200, 'Cofnij oddaje to, co było pod tą nazwą');
  f.ukladPaneliDaj(a, null); assert.deepEqual([wyslane.at(-1), L.wins.a.st.pn], [{ type: 'panele', panele: {}, caly: true, reka: true }, { id: 'tekstury', p: {} }]); const po = wyslane.length; L.wins.b.st = {}; f.paneleDlaNarzedzia(b); assert.equal(wyslane.length, po, 'po „Fabrycznym” nowe okno też jest fabryczne'); assert.equal(f.ukladyPaneliPozycje(a).find((x) => x && x.label === 'Fabryczny').checked, true);
  f.ukladPaneliDaj(a, f.ukladyPaneli('tekstury')[0]); f.ukladyPaneliPozycje(a).find((x) => x && x.danger).act(); assert.deepEqual(f.ukladyPaneli('tekstury'), []); dymki.at(-1)[1].act(); assert.equal(f.ukladyPaneli('tekstury').length, 1, 'usunięty wraca jednym kliknięciem');
  // dwa okna jednego narzędzia (cztery przypadki Astry, 26 XII): okno, wybór dla nowych i nazwa to trzy różne rzeczy
  store.ust = {}; for (const w of ['a', 'b', 'c']) L.wins[w].st = {}; const d = { id: 'c', gosc: { id: 'tekstury' } }, wys = (h) => ({ warstwy: { z: false, h } }), pozycja = (e, n) => f.ukladyPaneliPozycje(e).find((x) => x && x.label === n), dostaje = (e) => { L.wins[e.id].st = {}; const n = wyslane.length; f.paneleDlaNarzedzia(e); return wyslane.length > n ? wyslane.at(-1).panele.warstwy?.h ?? 0 : null; };
  f.paneleOdNarzedzia(a, { panele: wys(200) }); f.ukladPaneliZapisz(a, 'Rysuję'); assert.equal(dostaje(b), 200); assert.deepEqual([pozycja(b, 'Rysuję').checked, pozycja(b, 'Fabryczny').checked, pozycja(b, 'Zapisz jako nowy…').disabled], [true, false, false], 'okno wie, co samo dostało');
  f.paneleOdNarzedzia(b, { panele: wys(330) }); f.ukladPaneliZapisz(b, 'Składam'); pozycja(a, 'Usuń „Rysuję”').act(); assert.equal(dostaje(d), 330, 'usunięcie cudzego nie rusza ostatniego wyboru'); dymki.at(-1)[1].act(); assert.equal(dostaje(d), 330, 'Cofnij też nie'); assert.equal(f.ukladyPaneli('tekstury').length, 2);
  f.ukladPaneliDaj(a, f.ukladyPaneli('tekstury')[0]); pozycja(a, 'Usuń „Rysuję”').act(); assert.equal(dostaje(d), null); const cofnij = dymki.at(-1)[1].act; f.ukladPaneliDaj(b, f.ukladyPaneli('tekstury').find((u) => u.n === 'Składam')); cofnij(); assert.equal(dostaje(d), 330, 'wybór między usunięciem a Cofnij jest nowszy');
  f.ukladPaneliDaj(a, null); f.ukladPaneliDaj(b, f.ukladyPaneli('tekstury').find((u) => u.n === 'Składam')); f.paneleDlaNarzedzia(a); assert.deepEqual(wyslane.at(-1), { type: 'panele', panele: {} }, 'okno, które ma być fabryczne, zostaje fabryczne po odświeżeniu');
  // zapis domu układa nazwy po swojemu: świeżo zapisany układ nie jest „zmieniony” (atak, 26 XII)
  store.ust = {}; L.wins.a.st = {}; const dwa = (h) => ({ warstwy: { z: false, h }, klatki: { z: true } }); f.paneleOdNarzedzia(a, { panele: dwa(200) }); f.ukladPaneliZapisz(a, 'Moje'); assert.deepEqual([pozycja(a, 'Moje').checked, pozycja(a, 'Moje').desc, !!pozycja(a, 'Zapisz w „Moje”')], [true, null, false]);
  f.paneleOdNarzedzia(a, { panele: dwa(400) }); pozycja(a, 'Zapisz w „Moje”').act(); dymki.at(-1)[1].act(); assert.equal(f.ukladyPaneli('tekstury')[0].p.warstwy.h, 200, 'Cofnij po zapisaniu naprawdę cofa');
  // nazwa zajęta, zanim ktoś nacisnął Cofnij: nowsze zostaje, dawne wraca obok (Astra)
  f.ukladPaneliDaj(a, f.ukladyPaneli('tekstury')[0]); pozycja(a, 'Usuń „Moje”').act(); const wroc = dymki.at(-1)[1].act; L.wins.b.st = {}; f.paneleOdNarzedzia(b, { panele: dwa(330) }); f.ukladPaneliZapisz(b, 'Moje'); wroc(); assert.deepEqual(f.ukladyPaneli('tekstury').map((u) => [u.n, u.p.warstwy.h]), [['Moje', 330], ['Moje 2', 200]]); assert.equal(dostaje(d), 330);
});

test('dwa urządzenia bez sieci: oba zapisy pod jedną nazwą zostają, w każdej kolejności spotkania i przy każdym zegarze (Krzemień, 27 XII)', () => {
  const ustRazem = new Function('localStorage', 'R', 'FRESH', 'clone', 'ustZmiana', T('10-model.js') + '\n' + T('15-store.js') + '\nreturn ustRazem;')({ getItem: () => null, setItem() {}, removeItem() {} }, {}, {}, (x) => JSON.parse(JSON.stringify(x)), () => {});
  const dom = (ust) => { const s = { ust: JSON.parse(JSON.stringify(ust)) }, okno = { wins: { o: { st: {} } } }, dymki = []; let zegar = 0; const f = new Function('L', 'store', 'persist', 'liveTalk', 'ustWpisz', 'obj', 't', 'jtoast', 'promptPop', 'openMenu', 'oknoPunkt', 'arr', kod.slice(od) + 'return { paneleOdNarzedzia, ukladPaneliZapisz, ukladyPaneli, ukladyPaneliPozycje, ukladPaneliWybrany };')(okno, s, () => {}, () => {}, (z) => { for (const [k, w] of Object.entries(z)) s.ust[k] = { w, t: zegar }; s.ust = ustRazem(s.ust); }, (x) => (x && typeof x === 'object' ? x : {}), (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), (m, d) => dymki.push([m, d]), () => {}, () => {}, () => ({}), (x) => (Array.isArray(x) ? x : []));
    const e = { id: 'o', gosc: { id: 'tekstury' } }; return { s, f, dymki, o: (t) => { zegar = t; }, zapisz(t, n, h) { zegar = t; f.paneleOdNarzedzia(e, { panele: { warstwy: { z: false, h } } }); f.ukladPaneliZapisz(e, n); }, usun(t, n) { zegar = t; f.ukladyPaneliPozycje(e).find((x) => x && x.label === `Usuń „${n}”`).act(); }, l: () => f.ukladyPaneli('tekstury').map((u) => [u.n, u.p.warstwy.h]), menu: () => f.ukladyPaneliPozycje(e) }; };
  for (const [ta, tb] of [[200, 330], [400, 330], [330, 330]]) for (const usuwa of [true, false]) {
    const start = dom({}); start.zapisz(100, 'Maluję', 100); const A = dom(start.s.ust), B = dom(start.s.ust); A.zapisz(ta, 'Maluję', 200); B.zapisz(250, 'Maluję', 101); if (usuwa) B.usun(260, 'Maluję'); B.zapisz(tb, 'Maluję', 330);
    const ab = ustRazem(A.s.ust, B.s.ust), ba = ustRazem(B.s.ust, A.s.ust), razem = dom(ab); assert.deepEqual(ab, ba, 'kolejność spotkania nic nie zmienia'); assert.deepEqual(razem.l().map((x) => x[0]), ['Maluję', 'Maluję 2'], `${ta} ${tb}`); assert.deepEqual(razem.l().map((x) => x[1]).sort(), [200, 330]); if (ta !== tb) assert.equal(razem.l()[0][1], ta > tb ? 200 : 330, 'nazwę trzyma późniejszy');
    assert.equal(razem.menu().find((x) => x && x.label === 'Maluję 2').desc, 'zapisany pod tą samą nazwą w innym miejscu'); assert.deepEqual(dom(ustRazem(ab, start.s.ust)).l(), razem.l(), 'stary stan trzeciego urządzenia niczego nie wskrzesza');
    razem.zapisz(500, 'Maluję 2', 77); assert.deepEqual(dom(ustRazem(razem.s.ust, ab)).l().map((x) => x[0]), ['Maluję', 'Maluję 2'], 'zapis w drugim nie mnoży nazw'); razem.usun(510, 'Maluję 2'); assert.equal(razem.l().length, 1); }
  const x = dom({}); x.zapisz(1, 'Moje', 120); x.zapisz(2, 'Moje', 240); x.o(3); x.dymki.at(-1)[1].act(); assert.deepEqual(x.l(), [['Moje', 120]]); assert.equal(x.f.ukladPaneliWybrany('tekstury').n, 'Moje', 'Cofnij oddaje też ostatni wybór');
});
