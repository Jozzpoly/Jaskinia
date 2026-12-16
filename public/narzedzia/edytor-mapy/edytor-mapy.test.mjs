// Edytor mapy z klocków: prawdziwy kod z guest.html na najmniejszej stronie, jakiej potrzebuje (bez przeglądarki).
// EM1-EM2: format mapa-klockow/1 i kształt stanu, który leży w przeglądarce i w domu: agenci czytają i zmieniają te mapy.
// EM3-EM5: widok: mapa dopasowuje się sama, guziki jej nie zasłaniają, a widok ustawiony ręką zostaje.
// EM6-EM7: teren i palce. EM8: prace w Jaskini (portret, nazwa wersji, znak, że zaczęto coś nowego).
// Wygląd, prawdziwy dotyk i płynność sprawdza ręka w Edge (opis w zmianie).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const HTML = readFileSync(new URL('./guest.html', import.meta.url), 'utf8');
const KOD = /<script>([\s\S]*?)<\/script>/.exec(HTML)[1];
const N = 28;

// plotno: [szerokość, wysokość] miejsca na mapę; guziki: prostokąty grup guzików [lewo, góra, szerokość, wysokość]
function otworz({ plotno = [1180, 900], guziki = [], dotyk = false, gospodarz = true } = {}) {
  const czas = { teraz: 1000 }, zegary = new Map(), klatki = [], wyslane = [], glob = {}; let nrZegara = 0, obserwator = null, wymiar = plotno;
  const prostokat = ([l, t, w, h]) => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
  const rysunek = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => { o[k] = v; return true; } });
  const element = (tag, id = '') => {
    const klasy = new Set(), sluch = {}, at = {}, e = {
      tagName: tag.toUpperCase(), id, style: {}, dataset: {}, children: [], hidden: false, disabled: false, textContent: '', value: '', sluch, at,
      classList: { add: (...k) => k.forEach((x) => klasy.add(x)), remove: (...k) => k.forEach((x) => klasy.delete(x)), contains: (k) => klasy.has(k), toggle: (k, w = !klasy.has(k)) => { if (w) klasy.add(k); else klasy.delete(k); return w; } },
      append: (...d) => e.children.push(...d), prepend: (...d) => e.children.unshift(...d), setAttribute: (k, v) => { at[k] = String(v); }, getAttribute: (k) => at[k] ?? null, hasAttribute: (k) => k in at, removeAttribute: (k) => { delete at[k]; },
      toggleAttribute: (k, w) => { if (w) at[k] = ''; else delete at[k]; }, addEventListener: (t, f) => { (sluch[t] ||= []).push(f); }, focus() {}, click() { e.onclick?.(); }, closest: () => null, setPointerCapture() {},
      getContext: () => rysunek(), toBlob: (daj, typ) => daj({ type: typ, w: e.width, h: e.height }), querySelectorAll: (q) => (q === '.grupa' ? guziki.map((g) => ({ getBoundingClientRect: () => prostokat(g) })) : []),
      getBoundingClientRect: () => prostokat([0, 0, ...wymiar]),
    };
    return e;
  };
  const wedlugId = new Map([...HTML.matchAll(/<(\w+)[^>]*\sid="([\w-]+)"/g)].map(([, tag, id]) => [id, element(tag, id)]));
  wedlugId.get('wczyt').hidden = true;
  const bok = element('aside'), znaki = [...HTML.matchAll(/data-znak="(\w+)"/g)].map(([, z]) => Object.assign(element('button'), { dataset: { znak: z } })), rozmiary = ['1', '3', '5'].map((r) => Object.assign(element('button'), { dataset: { r } }));
  const dok = { hidden: false, documentElement: element('html'), getElementById: (id) => wedlugId.get(id), createElement: (t) => element(t), createElementNS: (_, t) => element(t), querySelector: () => bok, querySelectorAll: (q) => (q === '[data-r]' ? rozmiary : q === '[data-znak]' ? znaki : []), addEventListener: (t, f) => { (glob['dok:' + t] ||= []).push(f); } };
  const twarz = { postMessage: (m) => wyslane.push(structuredClone(m.blob ? { ...m, blob: 'plik' } : { ...m, data: m.data && { ...m.data } })) }, okno = { parent: null }; okno.parent = gospodarz ? twarz : okno;
  const otoczenie = {
    window: okno, document: dok, performance: { now: () => czas.teraz }, requestAnimationFrame: (f) => klatki.push(f), devicePixelRatio: 1, navigator: {}, console,
    addEventListener: (t, f) => { (glob[t] ||= []).push(f); }, setTimeout: (f, ms = 0) => { zegary.set(++nrZegara, [czas.teraz + ms, f]); return nrZegara; }, clearTimeout: (n) => zegary.delete(n),
    matchMedia: (q) => ({ matches: dotyk && /coarse/.test(q) }), getComputedStyle: () => ({ getPropertyValue: () => '' }), ResizeObserver: class { constructor(f) { obserwator = f; } observe() { obserwator(); } },
  };
  const wnetrze = ['zapis', 'rozpakuj', 'wczytaj', 'przebierz', 'stroj', 'grunt', 'idx', 'wskaz', 'cala', 'obroc', 'cofnij', 'narzedzie', 'pedzel', 'wybierz', 'obrys', 'policz'].map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ');
  const E = new Function(...Object.keys(otoczenie), KOD + `\n;return { ${wnetrze}, get stan() { return { mapa, nazwa, kx, ky, ka, W, H, obrot, samo: typeof samo === "undefined" ? undefined : samo, narz, wybrany, rozm, rozmT: typeof rozmT === "undefined" ? undefined : rozmT, gest: !!gest, historia: historia.length }; } };`)(...Object.values(otoczenie));
  const minelo = (ms) => { const kres = czas.teraz + ms; for (;;) { const n = [...zegary].filter(([, [k]]) => k <= kres).sort((a, b) => a[1][0] - b[1][0])[0]; czas.teraz = n ? Math.max(czas.teraz, n[1][0]) : kres; if (!n) break; zegary.delete(n[0]); n[1][1](); } };
  const klatka = (ile = 1) => { for (let i = 0; i < ile; i++) { minelo(16); for (const f of klatki.splice(0)) f(czas.teraz); } };
  const naPlotnie = (typ, o) => { const z = { button: 0, pointerId: 1, pointerType: 'mouse', altKey: false, shiftKey: false, clientX: o.x, clientY: o.y, deltaY: 0, deltaMode: 0, preventDefault() {}, ...o }; for (const f of wedlugId.get('swiat').sluch[typ]) f(z); };
  const gosc = (m) => { for (const f of glob.message) f({ source: twarz, data: { jaskinia: 1, ...m } }); };
  const klawisz = (key, o = {}) => { let wziety = false; for (const f of glob.keydown) f({ key, code: key === ' ' ? 'Space' : '', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, target: wedlugId.get('swiat'), preventDefault() { wziety = true; }, ...o }); return wziety; };
  const okienko = (w, h) => { wymiar = [w, h]; obserwator(); };
  // środek ekranu nad kolumną (u, v): tam celuje ręka, gdy chce trafić w jej wierzch
  const nad = (u, v) => { const s = E.stan, k = s.mapa[E.idx(u, v)], z = k.length - (k.at(-1) === 'w' ? .24 : 0); return { x: s.kx + (u - v) * s.ka, y: s.ky + (u + v + 1) * s.ka / 2 - z * .86 * s.ka }; };
  if (gospodarz) gosc({ type: 'hi', v: 2, umie: ['look', 'remember', 'export_file'] });
  return { E, wyslane, minelo, klatka, naPlotnie, gosc, klawisz, okienko, nad, okno, el: (id) => wedlugId.get(id), stany: () => wyslane.filter((m) => m.type === 'remember') };
}
const poprawna = (k) => /^([tzpkdcs]*)([tzpkdcswlifo])?$/.test(k) && k.length <= 16; // woda i rzeczy stojące tylko na wierzchu
// cała mapa w oknie i żaden guzik nad nią; liczone tym samym celowaniem, którym trafia ręka
function calaWidoczna({ E }, guziki) {
  const { kx, ky, ka, W, H } = E.stan, rogi = [[0, 0], [N, 0], [N, N], [0, N]].map(([u, v]) => [kx + (u - v) * ka, ky + (u + v) * ka / 2]);
  return rogi.every(([x, y]) => x >= 0 && x <= W && y >= 0 && y <= H) && guziki.every(([l, t, w, h]) => { for (let x = l; x <= l + w; x += 3) for (let y = t; y <= t + h; y += 3) if (E.wskaz(x, y)) return false; return true; });
}

test('EM1. format mapy zostaje: wyspa na start jest ta sama co do klocka, a zapis wraca bez zmian', () => {
  const { E } = otworz(), z = E.zapis();
  assert.deepEqual(Object.keys(z), ['format', 'nazwa', 'rozmiar', 'opis', 'klocki', 'wiersze']);
  assert.equal(z.format, 'mapa-klockow/1');
  // odcisk wyspy z ziarna 7 z wersji 86e3280 (16 XII 2026): generator i pędzel terenu dzielą teraz szum, a świat ma być ten sam
  assert.equal(createHash('sha256').update(z.wiersze.join('\n')).digest('hex').slice(0, 16), '53b5c77a9eacd370');
  assert.deepEqual(E.rozpakuj(JSON.parse(JSON.stringify(z))).m, E.stan.mapa);
  const obce = E.rozpakuj({ format: 'mapa-klockow/1', wiersze: ['pzq wl .', 'pwt'] });
  assert.deepEqual([obce.obce, obce.m[0], obce.m[1], obce.m[2], obce.m[N]], [1, 'pz', 'l', '', 'pt'], 'nieznane litery liczy i pomija, woda i drzewo tylko na wierzchu');
  assert.throws(() => E.rozpakuj({ format: 'inny/1', wiersze: [] }), /to nie jest zapis mapy/);
});

test('EM2. stan do zapamiętania ma ten sam kształt, a widok i rozmiar pędzla terenu nie udają zmiany pracy', () => {
  const o = otworz();
  o.klawisz('w'); o.klawisz(']'); o.naPlotnie('wheel', { x: 500, y: 400, deltaY: -100 }); o.klatka(60); o.minelo(1500);
  const [m] = o.stany();
  assert.deepEqual(Object.keys(m.state).sort(), ['mapa', 'narz', 'panel', 'rozm', 'v', 'widok', 'wybrany'], 'na wierzchu stanu nic nowego: po tych polach Jaskinia poznaje, czy praca się zmieniła');
  assert.equal(m.state.v, 1);
  assert.deepEqual([m.state.narz, m.state.rozm, m.state.widok.teren, m.state.widok.samo, 'nowa' in m], ['wzgorze', 1, 5, false, false]);
  const drugi = otworz(); drugi.gosc({ type: 'restore', state: m.state });
  assert.deepEqual([drugi.E.stan.rozmT, drugi.E.stan.rozm, drugi.E.stan.narz, drugi.E.stan.samo], [5, 1, 'wzgorze', false]);
  assert.ok(Math.abs(drugi.E.stan.ka - o.E.stan.ka) < .001, 'przybliżenie wraca');
});

test('EM3. mapa dopasowuje się sama po zmianie okna; kółko i przesunięcie należą do ręki, obrót i Home nie psują dopasowania', () => {
  const o = otworz({ plotno: [330, 170] }), male = o.E.stan.ka;
  o.okienko(1180, 900);
  assert.ok(o.E.stan.ka > male * 3, 'powiększone okno: wyspa rośnie z nim, zamiast zostać malutką na środku');
  const pelne = o.E.stan.ka; o.klawisz('e'); o.okienko(700, 500); o.okienko(1180, 900);
  assert.deepEqual([o.E.stan.ka, o.E.stan.obrot], [pelne, 1], 'sam obrót zostaje, a mapa dalej się dopasowuje');

  o.naPlotnie('wheel', { x: 700, y: 300, deltaY: -240 }); o.klatka(60);
  const srodek = () => { const s = o.E.stan; return [s.ka, (s.W / 2 - s.kx) / s.ka, (s.H / 2 - s.ky) / s.ka].map((x) => +x.toFixed(3)); }, reka = srodek();
  for (const [w, h] of [[640, 600], [300, 160], [1180, 900]]) { o.okienko(w, h); assert.deepEqual(srodek(), reka, 'widok ręki: to samo przybliżenie i ten sam punkt w środku'); }
  o.klawisz('Home'); o.klatka(60); o.okienko(640, 600); o.okienko(1180, 900);
  assert.equal(o.E.stan.ka, pelne, 'Home znaczy „pokazuj całość”, więc okno znowu samo dopasowuje mapę');
  o.naPlotnie('pointerdown', { x: 600, y: 400, button: 1 }); assert.equal(o.E.stan.samo, true, 'wciśnięcie bez ruchu niczego jeszcze nie ustawia'); o.naPlotnie('pointermove', { x: 690, y: 440, button: 1 }); o.naPlotnie('pointerup', { x: 690, y: 440, button: 1 });
  assert.equal(o.E.stan.samo, false, 'przesunięcie też należy do ręki');
});

test('EM4. cała mapa mieści się w oknie i żaden guzik na niej nie stoi', () => {
  for (const [plotno, guziki] of [
    [[1180, 900], [[10, 10, 645, 38], [663, 10, 84, 38], [806, 10, 364, 38], [10, 852, 123, 38]]],
    [[330, 170], [[5, 5, 64, 86], [5, 96, 64, 34], [289, 5, 36, 34], [233, 131, 92, 34]]],
    [[340, 400], [[6, 6, 182, 38], [193, 6, 66, 38], [297, 6, 37, 38], [6, 356, 95, 38]]],
    [[390, 589], [[6, 6, 378, 56], [6, 67, 92, 50], [297, 67, 87, 50], [6, 533, 134, 50]]],
  ]) {
    const o = otworz({ plotno, guziki });
    assert.ok(calaWidoczna(o, guziki), 'start w oknie ' + plotno.join(' na '));
    o.klawisz('q'); assert.ok(calaWidoczna(o, guziki), 'po obrocie w oknie ' + plotno.join(' na '));
    assert.ok(o.E.stan.ka * 56 > plotno[0] * .72, 'mapa jest duża, a nie schowana w kącie: ' + (o.E.stan.ka * 56).toFixed(0) + ' z ' + plotno[0]);
  }
});

test('EM5. stany sprzed tej zmiany dalej się wczytują: nietknięty widok dopasowuje się do okna, ustawiony ręką wraca dokładnie', () => {
  const { E } = otworz(), mapa = E.zapis(), a = 5, y = N / 2 - 1.2 - 26 / a; // tak zapisywała widok wersja 86e3280, gdy nikt go nie ruszył
  const stary = (widok) => { const o = otworz(); o.gosc({ type: 'restore', state: { v: 1, mapa, widok, wybrany: 'k', narz: 'gumka', rozm: 3, panel: { r: 0, z: false } } }); return o.E.stan; };
  const nietkniety = stary({ u: y, v: y, a, obrot: 2 });
  assert.deepEqual([nietkniety.samo, nietkniety.obrot, nietkniety.wybrany, nietkniety.narz, nietkniety.rozm], [true, 2, 'k', 'gumka', 3]);
  assert.ok(nietkniety.ka > 15, 'mapa zapamiętana w małym oknie wypełnia duże');
  const reka = stary({ u: 9, v: 14, a: 31, obrot: 0 });
  assert.deepEqual([reka.samo, reka.ka, (590 - reka.kx) / 31, (450 - reka.ky) / 31].map((x) => (typeof x === 'number' ? +x.toFixed(3) : x)), [false, 31, -5, 11.5]);
  assert.equal(stary(undefined).samo, true, 'stan od agenta bez widoku: cała mapa');
});

test('EM6. wzgórze i dolina: natura bierze się z wysokości, cudze wierzchy zostają, domów teren nie rusza, a zapis jest zawsze poprawny', () => {
  const { E } = otworz();
  assert.deepEqual([1, 2, 3, 5, 6, 8].map(E.stroj), ['pw', 'pp', 'pzt', 'pzzzt', 'pzkkkk', 'pzkkkkks']);
  for (const [k, h, po] of [['pw', 3, 'pzt'], ['pztl', 4, 'pzztl'], ['pzzt', 1, 'pw'], ['pztl', 1, 'pw'], ['pzp', 5, 'pzppp'], ['pzs', 4, 'pzks'], ['pzzw', 4, 'pzzzw'], ['pzw', 1, 'pw'], ['pztddcc', 9, 'pztddcc'], ['pd', 4, 'pd'], ['', 2, 'pp'], ['w', 3, 'pzt'], ['zz', 1, 'zw']]) assert.equal(E.przebierz(k, h), po, k + ' na wysokość ' + h);

  const o = otworz(), przed = o.E.stan.mapa.slice(), domy = przed.map((k, i) => (/[dc]/.test(k) ? i : -1)).filter((i) => i >= 0);
  const trzymaj = (u, v, klatek, o2 = {}) => { const p = o.nad(u, v); o.naPlotnie('pointerdown', { ...p, ...o2 }); o.klatka(klatek); o.naPlotnie('pointerup', { ...p, ...o2 }); };
  o.klawisz('w'); trzymaj(23, 5, 60);
  const i = o.E.idx(23, 5), gora = o.E.stan.mapa[i];
  assert.ok(o.E.grunt(gora) >= 6 && /[ks]$/.test(gora), 'sekunda trzymania w morzu: skała albo śnieg, jest ' + gora);
  assert.ok(o.E.stan.mapa.some((k, j) => k === 'pp' && przed[j] === 'pw'), 'u podnóża powstała plaża');
  o.klawisz('d'); trzymaj(14, 12, 70);
  assert.ok(o.E.stan.mapa.some((k, j) => k === 'pw' && przed[j] !== 'pw'), 'w dolinę weszła woda');
  trzymaj(6, 17, 70); // tuż przy domu
  o.klawisz('w'); trzymaj(24, 14, 200);
  assert.ok(o.E.grunt(o.E.stan.mapa[o.E.idx(27, 14)]) <= 3 && o.E.grunt(o.E.stan.mapa[o.E.idx(24, 14)]) > 5, 'na samej krawędzi świata teren zostaje niski, a góra rośnie dalej od niej');
  assert.deepEqual(domy.map((j) => o.E.stan.mapa[j]), domy.map((j) => przed[j]), 'dom i pomost stoją');
  assert.ok(o.E.stan.mapa.every(poprawna), 'każda kolumna mieści się w formacie');
  assert.equal(o.E.stan.historia, 4, 'jedno pociągnięcie to jeden krok cofania');
  for (let n = 0; n < 4; n++) o.E.cofnij();
  assert.deepEqual(o.E.stan.mapa, przed);
  o.klawisz('w'); const p = o.nad(23, 5); o.naPlotnie('pointerdown', p); o.naPlotnie('pointerup', p);
  assert.notDeepEqual(o.E.stan.mapa, przed, 'samo stuknięcie też coś robi');
});

test('EM7. palce: jeden buduje, dwa prowadzą widok i nic nie kładą, skręcone obracają świat, przytrzymany bierze klocek', () => {
  const o = otworz({ plotno: [390, 589], dotyk: true }), palec = (typ, id, x, y) => o.naPlotnie(typ, { pointerType: 'touch', pointerId: id, x, y });
  const dwa = (a, b) => { for (let i = 1; i <= 8; i++) { palec('pointermove', 1, a[0] + (a[2] - a[0]) * i / 8, a[1] + (a[3] - a[1]) * i / 8); palec('pointermove', 2, b[0] + (b[2] - b[0]) * i / 8, b[1] + (b[3] - b[1]) * i / 8); o.klatka(); } };
  const przed = o.E.stan.mapa.slice(), t = o.nad(14, 14);
  palec('pointerdown', 1, t.x, t.y); assert.equal(o.E.stan.historia, 0, 'dopóki palec leży, nic się nie kładzie: może dojdzie drugi'); o.minelo(60); palec('pointerup', 1, t.x, t.y);
  assert.equal(o.E.stan.historia, 1, 'stuknięcie kładzie jeden klocek'); o.E.cofnij();

  const ka = o.E.stan.ka; palec('pointerdown', 1, 160, 300); o.minelo(30); palec('pointerdown', 2, 230, 300); dwa([160, 300, 90, 300], [230, 300, 300, 300]);
  assert.ok(Math.abs(o.E.stan.ka / ka - 3) < .01, 'palce trzy razy dalej od siebie, mapa trzy razy większa');
  palec('pointerup', 2, 300, 300); palec('pointermove', 1, 200, 380); palec('pointerup', 1, 200, 380);
  assert.deepEqual([o.E.stan.mapa, o.E.stan.historia, o.E.stan.samo], [przed, 0, false], 'szczypanie i palec, który po nim został, niczego nie malują');

  palec('pointerdown', 1, 120, 300); palec('pointerdown', 2, 280, 300); dwa([120, 300, 150, 220], [280, 300, 250, 380]);
  assert.equal(o.E.stan.obrot, 1, 'skręt w prawo to ćwierć obrotu w prawo'); palec('pointerup', 1, 0, 0); palec('pointerup', 2, 0, 0);

  palec('pointerdown', 1, 120, 300); for (let x = 130; x < 180; x += 10) palec('pointermove', 1, x, 300); assert.equal(o.E.stan.gest, true);
  palec('pointerdown', 2, 260, 340); assert.deepEqual([o.E.stan.mapa, o.E.stan.historia], [przed, 0], 'malunek zaczęty chwilę przed drugim palcem znika'); palec('pointerup', 1, 0, 0); palec('pointerup', 2, 0, 0);

  o.klawisz('Home'); o.klatka(60); const g = o.nad(14, 14); o.E.wybierz('c'); palec('pointerdown', 1, g.x, g.y); o.minelo(600); palec('pointerup', 1, g.x, g.y);
  assert.deepEqual([o.E.stan.wybrany, o.E.stan.historia], [o.E.stan.mapa[o.E.idx(14, 14)].at(-1), 0], 'przytrzymany palec bierze klocek z mapy i nic nie kładzie');
});

test('EM8. prace w Jaskini: portret całej wyspy, nazwa wersji w dymku i jeden znak, że zaczęto coś nowego', async () => {
  const o = otworz(); o.naPlotnie('wheel', { x: 300, y: 300, deltaY: -600 }); o.klatka(40);
  const widok = [o.E.stan.kx, o.E.stan.ky, o.E.stan.ka, o.E.stan.W, o.E.stan.H], b = await Promise.resolve().then(o.okno.jkPortret);
  assert.deepEqual([b.type, b.w], ['image/png', 960], 'Jaskinia woła funkcję bez argumentów i dostaje mały obraz');
  assert.ok(b.h > 400 && b.h < 700, 'cała wyspa w kadrze: ' + b.h);
  assert.deepEqual([o.E.stan.kx, o.E.stan.ky, o.E.stan.ka, o.E.stan.W, o.E.stan.H], widok, 'portret nie rusza widoku');

  const nowe = () => o.stany().map((m) => m.nowa ?? null);
  o.minelo(1500); o.wyslane.length = 0;
  o.el('nowa').onclick(); o.minelo(1500); assert.deepEqual(nowe(), [true]);
  o.klawisz('e'); o.minelo(1500); assert.deepEqual(nowe(), [true, null], 'tylko raz');
  o.E.wczytaj(JSON.stringify(otworz().E.zapis())); o.minelo(1500); assert.deepEqual(nowe(), [true, null, true], 'wczytana mapa to też nowa praca');
  o.el('nowa').onclick(); o.E.cofnij(); o.minelo(1500); assert.deepEqual(nowe().at(-1), null, 'cofnięta od razu nowa wyspa to dalej poprzednia praca');

  const stan = o.stany().at(-1).state, dymek = (praca) => { const p = otworz(); p.gosc({ type: 'restore', state: stan, at: null, ...(praca ? { praca } : {}) }); const m = p.el('mowi'); return [m.textContent, m.children.map((x) => x.textContent).join()]; };
  assert.deepEqual(dymek({ nazwa: 'Zatoka z mostem', od: 'Fable' }), ['Wersja: Zatoka z mostem (Fable)', '']);
  assert.deepEqual(dymek({ nazwa: 'Wyspa 2' }), ['Wróciła Twoja mapa „Wyspa 2” z Jaskini.', 'Zacznij od nowa']);
  assert.deepEqual(dymek(), ['Wróciła Twoja mapa z poprzedniego razu.', 'Zacznij od nowa']);
});
