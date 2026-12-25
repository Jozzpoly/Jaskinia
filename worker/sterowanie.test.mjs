// Sterowanie w każdej grze (24 XII 2026, twarz/sterowanie.mjs): jeden opis czynności, a z niego klawisze, pad, zmiana klawiszy i ten sam przejazd co do kroku.
// Tu biegnie część bez ekranu i jej druga połowa po stronie Jaskini; panel, telefon i prawdziwe klawisze sprawdza ręka: proby/sterowanie-w-grze/reka.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { mapaBibliotek } from './biblioteki.mjs';
import { zKlockami } from './klocki-goscia.mjs';

const zegar = globalThis.setInterval; globalThis.setInterval = (...a) => { const t = zegar(...a); t.unref(); return t; }; // sygnały gry idą, póki stoi okno; test nie ma na co czekać
let nr = 0; const spokoj = () => new Promise((ok) => setTimeout(ok, 0));
// jedno okno gry: przeglądarka z klawiaturą i padem, a obok Jaskinia, która odpowiada na „klawisze”
async function okno(opis, opcje, { moje = null, jezyk = 'pl', pady = [] } = {}) {
  const sl = {}, wyslane = [], na = {}, pamiec = { moje }, O = { pady, wyslane, pamiec };
  const jk = { mow: (t, d) => wyslane.push([t, JSON.parse(JSON.stringify(d ?? null))]), na: (t, f) => { (na[t] ||= []).push(f); if (t === 'hi') f({ umie: ['praca', 'przejazd'] }); }, pytaj: async (t, d) => { if (t !== 'klawisze') throw new Error('odmowa'); if (d) pamiec.moje = d.moje; return { moje: pamiec.moje, jezyk }; } };
  globalThis.window = { jk, addEventListener: (t, f) => (sl[t] ||= []).push(f), navigator: { getGamepads: () => O.pady } };
  const { sterowanie } = await import('../twarz/sterowanie.mjs?' + ++nr), S = sterowanie(opis, opcje); await spokoj();
  const zdarz = (t, code, o = {}) => { const e = { code, key: code.replace(/^(Key|Digit)/, ''), target: { tagName: 'BODY' }, wzial: false, preventDefault() { e.wzial = true; }, ...o }; for (const f of sl[t] || []) f(e); return e.wzial; };
  return Object.assign(O, { S, jk, zdarz, dol: (c, o) => zdarz('keydown', c, o), gora: (c) => zdarz('keyup', c), od: (t, d) => { for (const f of na[t] || []) f(d); }, ost: (t) => (wyslane.filter((x) => x[0] === t).at(-1) || [])[1], ile: (t) => wyslane.filter((x) => x[0] === t).length, zegar: () => new Promise((ok) => setTimeout(ok, 6)) });
}
const AUTO = { gaz: { nazwa: 'Gaz i wstecz', os: ['KeyW', 'KeyS'] }, skret: { nazwa: 'Skręt', os: ['KeyD', 'KeyA'] }, skok: { nazwa: 'Skok', klawisz: 'Space' } };

test('SG1. klawisze z opisu, strzałki same z siebie; puszczenie i utrata okna puszcza wszystko; klawisza, którego gra nie używa, moduł nie rusza', async () => {
  const { S, dol, gora, zdarz } = await okno(AUTO); assert.deepEqual([S.gaz, S.skret, S.skok], [0, 0, 0]);
  assert.equal(dol('KeyW'), true, 'strona się nie przewija'); assert.equal(S.gaz, 1); dol('KeyS'); assert.equal(S.gaz, 0, 'oba naraz to nic'); gora('KeyW'); assert.equal(S.gaz, -1); gora('KeyS'); dol('ArrowUp'); dol('ArrowRight'); dol('Space'); assert.deepEqual([S.gaz, S.skret, S.skok], [1, 1, 1]); zdarz('blur', ''); assert.deepEqual([S.gaz, S.skret, S.skok], [0, 0, 0]);
  dol('KeyW', { repeat: true }); assert.equal(S.gaz, 1, 'trzymał go, gdy okno na chwilę oddało klawiaturę'); gora('KeyW');
  for (const [c, o] of [['KeyN'], ['KeyT'], ['Digit1'], ['KeyZ', { ctrlKey: true }], ['KeyS', { ctrlKey: true }], ['KeyW', { metaKey: true }], ['KeyA', { ctrlKey: true, altKey: true }]]) assert.equal(dol(c, o), false, c); assert.deepEqual([S.gaz, S.skret], [0, 0]);
  assert.equal(dol('KeyW', { target: { tagName: 'INPUT', type: 'text' } }), false, 'pisze, a nie jedzie'); assert.equal(dol('KeyW', { target: { tagName: 'INPUT', type: 'range' } }), true, 'ręka na suwaku dalej prowadzi');
});
test('SG2. naciśnięcie liczy się raz, także tak krótkie, że mieści się między dwoma krokami fizyki', async () => {
  const { S, dol, gora } = await okno(AUTO); dol('Space'); assert.equal(S.wcisnieto('skok'), true); assert.equal(S.wcisnieto('skok'), false); dol('Space', { repeat: true }); assert.equal(S.wcisnieto('skok'), false); gora('Space');
  S.krok(); assert.equal(S.wcisnieto('skok'), false); dol('Space'); gora('Space'); S.krok(); assert.deepEqual([S.skok, S.wcisnieto('skok'), S.wcisnieto('skok')], [1, true, true], 'przez cały ten krok'); S.krok(); assert.deepEqual([S.skok, S.wcisnieto('skok')], [0, false]);
});
test('SG3. „od nowa” z opcji ma swoje R bez jednej linii; czynność z rob dzieje się raz; Shift+R zostaje Jaskini, a z Shiftem gry wszystko działa dalej', async () => {
  let startow = 0, kamer = 0; const start = () => startow++, A = await okno({ ...AUTO, sprint: { nazwa: 'Sprint', klawisz: 'shift' }, kamera: { nazwa: 'Kamera', klawisz: 'c', rob: () => kamer++ } }, { odNowa: start });
  assert.equal(A.dol('KeyR'), true); A.dol('KeyR', { repeat: true }); assert.equal(startow, 1); assert.equal(A.dol('KeyR', { shiftKey: true }), false); assert.equal(startow, 1); A.dol('KeyC'); assert.equal(kamer, 1); A.dol('ShiftRight'); assert.equal(A.S.sprint, 1, 'prawy Shift to też Shift'); A.dol('KeyC', { shiftKey: true }); assert.equal(kamer, 2, 'kamera w biegu'); A.dol('KeyW', { shiftKey: true }); assert.equal(A.S.gaz, 1);
  const wlasne = await okno({ nowa: { nazwa: 'Jeszcze raz', klawisz: 'KeyP', rob: start } }, { odNowa: start }); wlasne.dol('KeyR'); assert.equal(startow, 1, 'gra, która nazwała to sama, nie ma dwóch'); wlasne.dol('KeyP'); assert.equal(startow, 2);
});
test('SG4. jego klawisze: przychodzą z Jaskini, zmiana wraca do niej, a klawisz zabrany komuś zamienia się miejscami; drugie okno tej gry ma je od razu', async () => {
  const A = await okno(AUTO, {}, { moje: { gaz: ['KeyI', null], obce: ['KeyX'] } }); assert.equal(A.dol('KeyW'), false, 'W jest wolne, więc należy do Jaskini'); A.dol('KeyI'); assert.equal(A.S.gaz, 1); A.gora('KeyI'); A.dol('KeyS'); assert.equal(A.S.gaz, -1); A.gora('KeyS'); A.dol('ArrowUp'); assert.equal(A.S.gaz, 1, 'strzałka została'); A.gora('ArrowUp');
  const z = A.S.przypisz('skok', 0, 'KeyI'); assert.deepEqual([z.a.n, z.k], ['gaz', 'Space']); await spokoj(); assert.deepEqual(A.pamiec.moje, { gaz: ['Space', null], obce: ['KeyX'], skok: ['KeyI'] }); A.dol('Space'); assert.deepEqual([A.S.gaz, A.S.skok], [1, 0]); A.gora('Space'); A.dol('KeyI'); assert.equal(A.S.skok, 1); A.gora('KeyI');
  assert.equal(A.S.przypisz('skok', 0, 'KeyI'), null, 'ten sam klawisz to żadna zmiana'); A.S.przypisz('skret', 1, 'ArrowUp'); A.dol('ArrowUp'); assert.deepEqual([A.S.gaz, A.S.skret], [0, -1], 'zapasowa strzałka ustępuje'); A.gora('ArrowUp'); assert.equal(A.S.klawisz('skok'), 'I'); assert.equal(A.S.klawisz('skret'), '↑ D', 'lewy przed prawym');
  A.od('klawisze', { moje: null }); A.dol('KeyW'); assert.equal(A.S.gaz, 1, 'przywrócone w innym oknie'); A.od('klawisze', { moje: { skok: ['KeyJ'] } }); assert.equal(A.S.gaz, 1, 'odpowiedź Jaskini przyszła, gdy już trzymał W: jedzie dalej'); A.gora('KeyW'); assert.equal(A.S.gaz, 0); A.od('klawisze', { moje: null }); assert.equal(A.S.klawisz('skok'), 'spacja'); assert.equal((await okno(AUTO, {}, { jezyk: 'en' })).S.klawisz('skok'), 'space');
});
test('SG5. ten sam przejazd co do kroku: gra tylko woła krok() i ma start; wita się raz, a gotowe przejazdy ma tam, gdzie jest gaz', async () => {
  const slad = [], start = (od) => slad.push(['start', od]), A = await okno(AUTO, { odNowa: start, sygnaly: () => ({ 'prędkość km/h': 12.5, zycie: 3, zle: NaN }) }), kroki = (n) => { for (let i = 0; i < n; i++) { A.S.krok(); slad.push([A.S.gaz, A.S.skret, A.S.skok, A.S.wcisnieto('skok')]); } }; A.jk.mow('hello', { name: 'Łódka', version: '1', umie: ['wejscie'], programy: [] }); assert.deepEqual(A.ost('hello').umie, ['wejscie'], 'póki gra nie woła krok(), niczego nie obiecuje');
  kroki(3); assert.deepEqual([A.ost('hello').name, A.ost('hello').umie, A.ost('hello').programy], ['Łódka', ['wejscie', 'play', 'record', 'stop'], ['wejscie/1']]); A.od('record', { id: 'r0' }); assert.equal(A.ost('recorded').ok, false, 'jeszcze nic nie zrobił');
  A.dol('KeyW'); kroki(20); A.dol('KeyA'); kroki(7); A.dol('Space'); A.gora('Space'); kroki(4); A.gora('KeyW'); A.gora('KeyA'); kroki(5); const reka = slad.slice(); A.od('record', { id: 'r1' }); const { program } = A.ost('recorded'); assert.deepEqual(program, { schemat: 'wejscie/1', nazwa: 'Łódka', odcinki: [{ kroki: 3 }, { kroki: 20, gaz: 1 }, { kroki: 7, gaz: 1, skret: -1 }, { kroki: 1, gaz: 1, skret: -1, k1: 1 }, { kroki: 3, gaz: 1, skret: -1 }, { kroki: 5 }] });
  slad.length = 0; A.od('play', { id: 'p1', program }); assert.equal(A.S.powtorka, true); kroki(39); assert.deepEqual(slad, [['start', undefined], ...reka], 'od startu i krok w krok to samo'); assert.equal(A.ile('played'), 0); A.S.krok(); const p = A.ost('played'); assert.deepEqual([p.id, p.ok, p.przebieg.kolumny, p.przebieg.serie[1], p.przebieg.koniec.t, p.przebieg.probki.length, p.przebieg.probki[1]], ['p1', true, ['t', 'prędkość km/h', 'zycie'], { klucz: 'prędkość km/h', nazwa: 'prędkość', jednostka: 'km/h' }, 0.65, 14, [0.05, 12.5, 3]]); assert.equal(A.S.powtorka, false);
  A.dol('KeyW'); kroki(3); A.od('record', { id: 'r2' }); assert.equal(A.ost('recorded').ok, false, 'po powtórce jedzie z innego miejsca, więc to nie jest przejazd od startu'); A.gora('KeyW'); A.dol('KeyR'); A.dol('KeyW'); kroki(9); A.od('od-startu', {}); assert.deepEqual([A.ost('recorded').ok, A.ost('recorded').program.odcinki], [true, [{ kroki: 9, gaz: 1 }]], 'zanim zacznie od nowa, oddaje, co przejechał');
  const kula = await okno({ przod: { nazwa: 'Naprzód', os: ['KeyW', 'KeyS'] }, skok: { nazwa: 'Skok', klawisz: 'Space' } }, { odNowa: start }); kula.jk.mow('hello', { name: 'Kula' }); kula.S.krok(); assert.deepEqual(kula.ost('hello').programy, [], 'kula nie dostaje „Hamowania z rozpędu”'); assert.ok(kula.ost('hello').umie.includes('play'));
  const bezStartu = await okno(AUTO); bezStartu.jk.mow('hello', { name: 'x', umie: [] }); bezStartu.S.krok(); assert.deepEqual(bezStartu.ost('hello').umie, []);
});
test('SG6. ręka na sterach kończy powtórkę i prowadzi od razu; kto wie, gdzie stoi, powtarza też przejazd zaczęty w innym miejscu', async () => {
  const starty = [], A = await okno(AUTO, { odNowa: (od) => starty.push(od), miejsce: () => ({ x: 7, z: -3 }) }), P = { schemat: 'wejscie/1', nazwa: 'slalom', odcinki: [{ s: 1, gaz: 1, skret: 0.6 }] }; A.S.krok(); A.od('play', { id: 'a', program: P }); A.S.krok(); assert.deepEqual([A.S.gaz, A.S.skret], [1, 0.6]);
  A.dol('KeyS'); assert.deepEqual([A.ost('played').ok, A.ost('played').error], [false, 'prowadzi człowiek']); A.S.krok(); assert.equal(A.S.gaz, -1); A.od('record', { id: 'r' }); assert.deepEqual(A.ost('recorded').program.od, { x: 7, z: -3 }); A.od('play', { id: 'b', program: A.ost('recorded').program }); assert.deepEqual(starty.at(-1), { x: 7, z: -3 });
  A.od('stop', {}); assert.equal(A.S.powtorka, false); A.od('play', { id: 'c', program: { odcinki: [] } }); assert.equal(A.ost('played').error, 'pusty program');
  const lewa = await okno({ skret: { nazwa: 'Skręt', os: ['KeyA', 'KeyD'] }, gaz: { nazwa: 'Gaz', os: ['KeyW', 'KeyS'] } }, { odNowa() {} }); lewa.S.krok(); lewa.od('play', { id: 'd', program: P }); lewa.S.krok(); assert.equal(lewa.S.skret, -0.6, 'na taśmie dodatni skręt to prawo, choć ta gra liczy odwrotnie');
});
test('SG7. pad: gałka, spusty i guziki po kolei, bez jednej linii w grze', async () => {
  const b = (o = {}) => Array.from({ length: 16 }, (_, i) => ({ value: o[i] || 0, pressed: !!o[i] })), pad = { connected: true, axes: [0, 0, 0, 0], buttons: b() }; let startow = 0; const A = await okno(AUTO, { odNowa: () => startow++ }, { pady: [null, pad] });
  pad.axes[0] = 0.5; pad.axes[1] = -0.9; pad.buttons = b({ 7: 0.8, 0: 1 }); await A.zegar(); assert.deepEqual([A.S.skret, A.S.gaz, A.S.skok], [0.5, 0.8, 1], 'kto ma gaz, daje go spustem, a nie gałką'); assert.equal(A.S.tryb, 'pad'); assert.equal(A.S.klawisz('skok'), 'A'); assert.equal(A.S.wcisnieto('skok'), true); assert.equal(A.S.wcisnieto('skok'), false);
  pad.axes = [0.1, 0, 0, 0]; pad.buttons = b({ 9: 1 }); await A.zegar(); assert.equal(A.S.skret, 0, 'luz gałki'); await A.zegar(); assert.equal(A.S.gaz, 0); assert.equal(startow, 1, 'Start to od nowa, raz'); A.dol('KeyD'); assert.equal(A.S.tryb, 'klawisze');
  const K = await okno({ przod: { nazwa: 'Naprzód', os: ['KeyW', 'KeyS'] }, bok: { nazwa: 'W bok', os: ['KeyD', 'KeyA'] } }, {}, { pady: [{ connected: true, axes: [0, -1, 0, 0], buttons: b() }] }); await K.zegar(); assert.equal(K.S.przod, 1, 'kto chodzi, chodzi gałką');
});
test('SG8. pomyłka mówi, co jest nie tak: zła nazwa czynności, słowo zajęte przez moduł, nieznane pole', async () => {
  const A = await okno(AUTO); assert.throws(() => A.S.hamulec, /nie ma czynności „hamulec”; są: gaz, skret, skok/); assert.throws(() => A.S.wcisnieto('skook'), /są: gaz/); await assert.rejects(okno({ krok: { nazwa: 'Krok', klawisz: 'x' } }), /słowo tego modułu/);
  const B = await okno({ skok: { nazwa: 'Skok', key: 'Space' } }, { onRestart: 1 }); assert.deepEqual(B.wyslane.filter((x) => x[0] === 'blad').map((x) => x[1].tekst.slice(0, 48)), ['sterowanie: nie znam opcji: onRestart; znam: odN', 'sterowanie: „skok”: nie znam key; znam: nazwa, k', 'sterowanie: „skok” nie ma klawisza']); assert.equal((await okno({ skok: 'spacja' })).dol('Space'), true, 'najkrótszy opis');
});
test('SG9. strona gry dostaje moduł z domu i głos do Jaskini, choć sama nie mówi jk ani razu', () => {
  const g = "<body><script type=module>import { sterowanie } from 'jaskinia/sterowanie';</script>"; assert.match(mapaBibliotek(g), /"jaskinia\/sterowanie":"\/jaskinia\/sterowanie\.mjs"/); assert.ok(zKlockami(g).includes('id="jaskinia-okno"')); assert.ok(!zKlockami('<body><p>sterowanie</p>').includes('id="jaskinia-okno"'));
  assert.match(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'), /\/jaskinia\/sterowanie\.mjs\r?\n  Access-Control-Allow-Origin: \*/);
});

/* ---------- druga połowa: Jaskinia trzyma jego klawisze (twarz/jaskinia/52-przyrzady.js) ---------- */
const plik = readFileSync(new URL('../twarz/jaskinia/52-przyrzady.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), CZESC = plik.slice(plik.indexOf('/* <klawisze-czlowieka>'), plik.indexOf('/* </klawisze-czlowieka> */'));
test('SG10. klawisze stoją przy narzędziu w tej przeglądarce: zmienia je tylko ręka w tym oknie, drugie okno tej gry słyszy od razu, a śmieci nie wchodzą', () => {
  const pamiec = new Map(), wyslane = [], poznane = [], reka = new Set(['a']), LIVE = new Map([['a', { id: 'a', gosc: { id: 'gra1' } }], ['b', { id: 'b', gosc: { id: 'gra1' } }], ['c', { id: 'c', url: 'https://inna.test/' }]]), S = { LIVE, lsGet: (k) => pamiec.get(k) ?? null, lsSet: (k, v) => pamiec.set(k, v), arr: (x) => (Array.isArray(x) ? x : []), rekaTu: (e) => reka.has(e.id), graUczy: (e) => poznane.push([e.id, e.sterowanie]), prefs: { lang: 'en' }, t: (x) => x, liveTalk: (e, m) => wyslane.push([e.id, JSON.parse(JSON.stringify(m))]), JSON, Object, Array };
  vm.createContext(S); vm.runInContext(CZESC + ';globalThis.f = klawiszeCzlowieka;', S); const mow = (id, d) => { S.f(LIVE.get(id), d); return wyslane.at(-1)[1]; };
  assert.deepEqual(mow('a', { id: 1 }).data, { moje: null, jezyk: 'en' }); S.f(LIVE.get('a'), { id: 2, moje: { gaz: ['KeyI', null], zle: 'x', '<b>': ['Key<'], dlugie: ['A'.repeat(30)] } }); assert.deepEqual(wyslane.slice(-2), [['b', { type: 'klawisze', moje: { gaz: ['KeyI', null] } }], ['a', { type: 'result', id: 2, ok: true, data: { moje: { gaz: ['KeyI', null] }, jezyk: 'en' } }]]);
  assert.equal(mow('b', { id: 3, moje: null }).ok, false, 'okno, w którym nie ma ręki'); assert.deepEqual(mow('b', { id: 4 }).data.moje, { gaz: ['KeyI', null] }); assert.equal(mow('c', { id: 5 }).data.moje, null, 'inna gra ma swoje'); assert.equal(mow('a', { id: 6, moje: null }).data.moje, null); assert.equal(pamiec.get('jaskinia:klawisze'), '[]');
  for (let i = 0; i < 70; i++) { LIVE.set('g' + i, { id: 'g' + i, url: 'u' + i }); reka.add('g' + i); S.f(LIVE.get('g' + i), { moje: { a: ['KeyX'] } }); } assert.equal(JSON.parse(pamiec.get('jaskinia:klawisze')).length, 60); pamiec.set('jaskinia:klawisze', '{zepsute'); assert.equal(mow('a', { id: 7 }).data.moje, null); assert.deepEqual(poznane.slice(0, 3), [['a', true], ['b', true], ['c', true]], 'kto pyta o klawisze, ma drążek i guziki na palec'); assert.equal(poznane.filter((x) => x[0] === 'a').length, 1);
});

/* ---------- kafel na telefonie wie od samej gry, czy da się w nią grać palcem (twarz/jaskinia/40-types.js, 25 XII 2026) ---------- */
test('SG11. gra mówi przy powitaniu, czym się w nią gra: „klawisze” bez „dotyk” chcą klawiatury, moduł sterowania ma drążek sam z siebie, a lista w kodzie zostaje tylko dla gier, które milczą', () => {
  const T = readFileSync(new URL('../twarz/jaskinia/40-types.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), KAWALEK = T.slice(T.indexOf('const CHCE_KLAWIATURY'), T.indexOf('/* </czym-sie-gra> */')); assert.ok(KAWALEK.length < 6000, 'część <czym-sie-gra>');
  const obj = (x) => (x && typeof x === 'object' ? x : {}), LIVE = new Map(), store = { ust: {} }, zapisy = [], zegary = new Map(), rysunki = []; let nrZ = 0;
  const S = { obj, arr: (x) => (Array.isArray(x) ? x : []), LIVE, store, L: { wins: { p: { type: 'zagraj' }, g: { type: 'gra' } } }, allIds: () => ['p', 'g'], przerysujOkno: (id) => rysunki.push(id), setTimeout: (f) => { zegary.set(++nrZ, f); return nrZ; }, clearTimeout: (n) => zegary.delete(n),
    ustWpisz: (z) => { let nowe = false; for (const [k, w] of Object.entries(z)) { if ((store.ust[k] ? store.ust[k].w : null) === w) continue; store.ust[k] = { w, t: 1 }; zapisy.push([k, w]); nowe = true; } return nowe; } };
  vm.createContext(S); vm.runInContext(KAWALEK + '\n;globalThis.f = { graUczy, graChceKlaw, czymGraRysuj };', S);
  const gra = (repo, umie, o = {}) => { const e = { id: 'okno', graRepo: repo, hello: umie ? { umie } : null, ...o }; LIVE.set('okno', e); S.f.graUczy(e); S.f.graUczy(e); for (const [n, f] of [...zegary]) { zegary.delete(n); f(); } return S.f.graChceKlaw(repo); };
  assert.deepEqual([S.f.graChceKlaw('Combat-Lab'), S.f.graChceKlaw('Nowa')], [true, false], 'zanim ktokolwiek ją otworzył'); assert.equal(gra('Combat-Lab', ['praca']), true, 'wita się, a o rękach milczy: lista'); assert.equal(zapisy.length, 0);
  assert.equal(gra('Nowa', ['klawisze', 'praca']), true); assert.equal(gra('Nowa', ['klawisze', 'praca']), true); assert.deepEqual(zapisy, [['czymGra.Nowa', 'klawiatura']], 'jeden wpis, choć gra witała się cztery razy'); assert.deepEqual(rysunki, ['p'], 'półka rysuje się od nowa, gra nie');
  assert.equal(gra('Nowa', ['klawisze', 'dotyk']), false, 'dostała drążek'); assert.equal(gra('Nowa', ['klawisze']), true); assert.equal(gra('Nowa', []), false, 'przestała to mówić'); assert.equal(gra('JV', ['play', 'record', 'wejscie', 'kamera']), false, '„wejscie” to klawisze z okna obok: JV prowadzi się kciukiem');
  assert.equal(gra('Combat-Lab', ['play'], { sterowanie: true }), false, 'Combat Lab na module sterowania schodzi z listy sam'); assert.equal(gra(null, ['klawisze']), false, 'stara wersja z listy wersji nie mówi za tę z kafla'); store.ust = { 'czymGra.Zdalna': { w: 'klawiatura', t: 2 } }; rysunki.length = 0; assert.equal(S.f.graChceKlaw('Zdalna'), true, 'poznana na komputerze'); S.f.czymGraRysuj(); S.f.czymGraRysuj(); assert.deepEqual(rysunki, ['p'], 'półka rysuje się raz, gdy przyszło z domu');
});
