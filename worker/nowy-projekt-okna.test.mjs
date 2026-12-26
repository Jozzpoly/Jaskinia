// Projekt z żywą grą w oknach twarzy (24 XII 2026): prawdziwe kawałki twarz/jaskinia/52f-zywa-praca.js, 55d-nowy-projekt.js i 55-feedback.js z atrapami otoczenia.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const plik = (n) => readFileSync(new URL('../twarz/jaskinia/' + n, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const tnij = (z, od, do_) => { const a = z.indexOf(od), b = z.indexOf(do_, a); assert.ok(a >= 0 && b > a, 'nie ma kawałka: ' + od); return z.slice(a, b); };
const zloz = (env, kod, co) => new Function(...Object.keys(env), kod + '\nreturn ' + co + ';')(...Object.values(env));

function okno() {
  const z = plik('52f-zywa-praca.js'), win = { type: 'gra', pin: 'U', st: {} }, e = { id: 'w1', url: 'https://dom.test/gosc/aa', gosc: { id: 'G', zyje: true } }, R = { U: { projekt: 'pU', gra: { id: 'G' }, swiat: { id: 'S1' } }, V: { projekt: 'pV', gra: { id: 'G' }, swiat: { id: 'S2' } } };
  const PRACE = []; const env = { miejsceJa: true, praceCzytaj: async () => PRACE, praceLista: () => PRACE, zywaCzytaOkno: () => new Set(['mapa/1']), zywaKluczDomu: async () => null, GOSC_ID: /^[A-Z][A-Z0-9]*$/, oknoStan: () => win, t: (x) => x, graOkna: (x) => 'gosc:' + x.gosc.id, R, store: { sel: 'U' }, ZYWA_KLUCZ: /^p-/, ZYWE: new Map(), zywaCzytaj: async () => null, persist() {}, zywaNarz: () => 'G',
    zywaStanZDomu: async (w) => (w.st.zywaDom ? { stan: { a: 1 }, bez: [], samo: [], gosc: 'G', dom: { id: w.st.zywaDom } } : undefined), zywaUmie: () => true, ZS: { dokument: (x) => ({ stan: x.stan, znak: () => 1 }) }, arr: (x) => x || [], zywaSciezki: () => [], zywaFormat: () => null,
    zywaPola() {}, lstr: (x) => x || '', winTitle: () => 'gra', zywaPolaczeniaNowej() {}, zywaGuziki() {}, LIVE: new Map([['w1', e]]), zywaPrzypieta: () => null, zywaSluchajDomu() {}, zywaDoPokoju: () => new Promise(() => {}), pasekAdresu: undefined,
    L: { wins: { w1: win } }, typeOf: () => ({ name: 'Gra' }), commit: (n, f) => f(), restartLive() {} };
  const f = zloz(env, tnij(z, 'async function zywaOtworz(e, d)', '/* A second scene in one window') + tnij(z, 'function zywaWstaw(id, klucz', '/* his own copy of a scene') + tnij(z, 'async function zywaCudza(e, d)', '/* the work of this window') + tnij(plik('15-store.js'), 'function zywaMiejsceGry(st, g)', 'function wyborPracy('), '{ zywaOtworz, zywaWstaw }');
  return { ...f, win, e, R, PRACE, swiat: async () => { const p = await f.zywaOtworz(e, {}); return (p.dom && p.dom.id) || null; } };
}

test('NO1. okno „Gra” projektu otwiera jego wspólny świat, a „Nowa praca w tym oknie” zostaje nowa, także po odświeżeniu', async () => {
  const o = okno(); assert.equal(await o.swiat(), 'S1'); const wspolna = o.win.st.zywa;
  o.zywaWstaw('w1', null); assert.equal(await o.swiat(), null, 'jego własna, nie świat wszystkich'); const swoja = o.win.st.zywa; assert.notEqual(swoja, wspolna);
  assert.equal(await o.swiat(), null); assert.equal(o.win.st.zywa, swoja); assert.equal(o.win.st.nowaPraca, undefined, 'znak jest jednorazowy');
});

test('NO2. dwa projekty z tą samą grą mają w jednym oknie każdy swój świat, a projekt, który prowadzi już gdzie indziej, prowadzi tam też otwarte okno', async () => {
  const o = okno(); assert.equal(await o.swiat(), 'S1'); o.win.pin = 'V'; assert.equal(await o.swiat(), 'S2'); o.win.pin = 'U'; assert.equal(await o.swiat(), 'S1');
  o.R.U.swiat = { id: 'S3' }; assert.equal(await o.swiat(), 'S3', '„Zmień” wskazało inny świat');
  o.zywaWstaw('w1', null); await o.swiat(); o.R.U.swiat = { id: 'S4' }; assert.equal(await o.swiat(), null, 'praca, którą wybrał sam, zostaje jego');
});

test('NO6. narzędzie, które tylko czyta cudze sceny, otwarte samym linkiem staje na najnowszej z nich; „Nowa praca” daje pustą, a narzędzie z własnymi pracami zaczyna nową', async () => {
  const o = okno(); o.win.type = 'g-spacer'; o.e.gosc = { id: 'SPACER' }; o.PRACE.push({ id: 'M2', gosc: 'EDYTOR', format: 'mapa/1' }, { id: 'M1', gosc: 'EDYTOR', format: 'mapa/1' }, { id: 'X', gosc: 'AUTO', format: 'auto/1' });
  assert.equal(await o.swiat(), 'M2'); o.zywaWstaw('w1', null); assert.equal(await o.swiat(), null, 'poprosił o nową'); o.zywaWstaw('w1', null, 'M1'); assert.equal(await o.swiat(), 'M1', 'wybrana z listy');
  const w = okno(); w.win.type = 'g-spacer'; w.PRACE.push({ id: 'M2', gosc: 'EDYTOR', format: 'mapa/1' }, { id: 'S', gosc: 'G', format: 'mapa/1' }); assert.equal(await w.swiat(), null, 'ma już własne prace, więc kliknięte zaczyna nową');
});

/* pole „Zagraj otwiera”: prawdziwy kod z okna, lista opcji z atrapy */
function pole({ zm = null, szkic = null, spis }) {
  const z = plik('55d-nowy-projekt.js'), kod = tnij(z, "  const zagraj = h('select'", '  const stan = h('), npLink = tnij(z, 'const npLink', '\nconst npZmiany');
  const opcja = (value, text) => { const o = { value, textContent: text || '', remove() { o.lista.options.splice(o.lista.options.indexOf(o), 1); } }; return o; };
  const lista = () => { const s = { options: [], get value() { return s.i ? s.i.value : ''; }, set value(v) { s.i = s.options.find((o) => o.value === v) || null; }, get selectedOptions() { return s.i ? [s.i] : []; }, get firstChild() { return s.options[0]; }, append(x) { for (const o of x.grupa || [x]) { o.lista = s; s.options.push(o); } } }; return s; };
  const h = (tag, a, ...d) => { if (tag === 'option') return opcja(a.value, a.text); if (tag === 'optgroup') return { grupa: d.flat() }; const s = lista(); for (const o of d.flat()) if (o) s.append(o); s.i = s.options[0]; return s; };
  let daj; const czeka = new Promise((r) => { daj = r; }), x = zloz({ h, t: (y) => y, zm, s: szkic || {}, pisane: zm ? szkic : undefined, npGry: () => czeka, location: { href: 'https://dom.test/jaskinia/' } }, npLink + '\n' + kod, '{ zagraj, baza0, graPole }');
  return { ...x, przyszla: async () => { daj(spis); await new Promise((r) => setImmediate(r)); return x; } };
}
const TERAZ = { gra: { id: 'G', nazwa: 'Auto' }, swiat: { id: 'S1', nazwa: 'Wyspa' } }, SPIS = { swiaty: [{ id: 'S1', nazwa: 'Wyspa', w: 'Auto' }, { id: 'S2', nazwa: 'Druga', w: 'Auto' }], gry: [{ id: 'G', nazwa: 'Auto' }] }, PUSTY = { swiaty: [], gry: [] };

test('NO3. „Zmień” nie rusza „Zagraj”, dopóki on tego nie wybierze, także gdy spis światów nie przyszedł', async () => {
  for (const spis of [SPIS, PUSTY]) { const p = pole({ zm: TERAZ, spis }); assert.equal(p.zagraj.value, 'S1', 'stoi od razu, przed spisem'); await p.przyszla(); assert.deepEqual([p.zagraj.value, p.baza0], ['S1', 'S1']); assert.equal(p.zagraj.options.filter((o) => o.value === 'S1').length, 1); }
});

test('NO4. wybór ze szkicu wraca taki, jaki był: inny świat i „jeszcze nic”, także zanim przyjdzie spis i gdy świata już w nim nie ma', async () => {
  for (const spis of [SPIS, PUSTY]) { const p = pole({ zm: TERAZ, szkic: { zagraj: 'S2', zagrajNazwa: 'Druga' }, spis }); assert.equal(p.zagraj.value, 'S2'); await p.przyszla(); assert.equal(p.zagraj.value, 'S2'); assert.deepEqual(p.graPole(), { zagraj: 'https://dom.test/rzecz/S2' }, 'link nie niesie nazwy świata'); }
  const nic = pole({ zm: TERAZ, szkic: { zagraj: '' }, spis: SPIS }); await nic.przyszla(); assert.deepEqual([nic.zagraj.value, nic.graPole()], ['', {}]);
  const nowy = pole({ szkic: { zagraj: 'S2', zagrajNazwa: 'Druga' }, spis: SPIS }); assert.equal(nowy.zagraj.value, 'S2'); await nowy.przyszla(); assert.equal(nowy.zagraj.value, 'S2'); const pusty = pole({ spis: SPIS }); await pusty.przyszla(); assert.equal(pusty.zagraj.value, '');
});

test('NO5. stan, który dom potwierdził, przestaje być „wysłany bez odpowiedzi”: przywrócony w domu dawny układ jest zmianą, a nie własnym echem', () => {
  const mem = {}, z = plik('55-feedback.js'), f = zloz({ KEY_DOM: 'd', domBaza: () => JSON.parse(mem.d || '{}'), arr: (x) => (Array.isArray(x) ? x : []), lsSet: (k, v) => { mem[k] = v; } }, tnij(z, 'function domWspolny(stan)', '\n/* he signed in on a page'), 'domWspolny');
  mem.d = JSON.stringify({ baza: { rev: 'a' }, wyslane: ['x', 'w', 'u'] }); f({ rev: 'w' }); assert.deepEqual(JSON.parse(mem.d), { baza: { rev: 'w' }, wyslane: ['x'] }, 'nowszy, jeszcze bez odpowiedzi, zostaje'); f({ rev: 'x' }); assert.deepEqual(JSON.parse(mem.d).wyslane, []); f({ rev: 'z telefonu' }); assert.equal(JSON.parse(mem.d).baza.rev, 'z telefonu');
});
