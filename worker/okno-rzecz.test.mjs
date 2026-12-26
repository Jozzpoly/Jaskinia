// Sprawdzian skorupy okna z domu (twarz/jaskinia/52d-okno-rzecz.js; druga linia Neona na #312, 17 XII 2026).
// Chroni 4 granice: (1) ukryta nowa wersja przed hello tylko czyta i odkłada narzędzia/notatkę — nigdy nie zmienia
// żywego układu, notatek ani UI; (2) klucze z Object.prototype (toString, constructor) dostają odmowę; (3) okno w tle
// nie nadpisuje zaznaczenia aktywnego okna, a zaznaczenie niesie uchwyt do okna (live); (4) oknoPunkt używa zEff(w);
// (5) okno widzi tylko notatki, które właściciel dał mu ręką, a pisze tylko na to, co samo przeczytało; cofa tylko własny krok i
// tylko zaraz po ręce w nim (23 XII; druga linia złamała pierwszą wersję w siedmiu miejscach).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src52d = readFileSync(new URL('../twarz/jaskinia/52d-okno-rzecz.js', import.meta.url), 'utf8');

const src52f = readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8'), kodZ = (n) => src52f.slice(src52f.indexOf('function ' + n + '(e) {'), src52f.indexOf('\n}', src52f.indexOf('function ' + n + '(e) {')) + 2), kodCofania = kodZ('zywaCofaReka');

function srodowisko({ cz = 1, z = 1 } = {}) {
  const listeners = new Map();
  const LIVE = new Map();
  const TYPES = { wybor: { key: 'wybor', name: 'Wybór' }, mapa: { key: 'mapa', name: 'Mapa' } };
  const ICONS = { t_przyrzad: 'M0 0h16v16H0z', close: 'M0 0', reset: 'M0 0', chev: 'M0 0', swap: 'M0 0' };
  const R = { 'JV-Web': { name: 'JV-Web', short: 'JV Web', commits: 100 } };
  const store = { spaces: [{ L: { wins: {} } }], sel: 'JV-Web', notes: { n1: { text: 'Notatka 1', upd: 1000 }, n2: { text: 'Notatka 2', upd: 2000 } } };
  const L = { wins: { w1: { id: 'w1', type: 'g-aaaaaaaaaaaaaaaaaaaaaaaaaa', st: { stan: { x: 1 } }, z } }, focus: 'w1' };
  const prefs = { lang: 'pl', cz };
  const calls = { rzeczy: [], obok: [], select: [], openWinOfType: [], undo: 0, jtoast: [], askPop: [], openMenu: [], commit: [], persist: 0, noteSet: [], talks: [], klawisze: [] };
  let activeElement = null;
  const reka = { isActive: false }, historia = { undo: [], redo: [] }; // was a hand here a moment ago; the layout's undo
  const document = {
    get activeElement() { return activeElement; },
    set activeElement(v) { activeElement = v; },
    hasFocus: () => true,
    body: { append() {}, dispatchEvent(ev) { calls.klawisze.push(ev.key); } },
    addEventListener() {},
    dispatchEvent() {},
    querySelector: () => null,
  };
  const env = {
    document,
    addEventListener(t, f) { (listeners.get(t) || listeners.set(t, []).get(t)).push(f); },
    rekaWOknie: (e) => reka.isActive && document.activeElement === e.frame, // 52-przyrzady.js: the page in between says it
    zywaCofaReka: (e) => cofaReka(e), // 52f-zywa-praca.js, the real one
    zywaWSwojej: (e) => !!e.wSwojej, // the step lies in the work this window has open (52f): counted by nobody
    rekaTu: (e) => (e.obcy ? !!e.nad : reka.isActive && document.activeElement === e.frame), // a game at its own address: only where the mouse stands
    innerWidth: 1366, innerHeight: 768,
    zywaMenu: () => [], wejscieMenu: () => [], focusGame() {},
    performance: { now: () => 1000 },
    requestAnimationFrame: (f) => { f(); return 1; },
    CSS: { escape: (x) => x },
    MutationObserver: class { observe() {} disconnect() {} },
    KeyboardEvent: class { constructor(t, o) { this.type = t; Object.assign(this, o); } },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    LIVE, TYPES, ICONS, R, store, L, prefs, phone: false, SNAP: '2026-12-17', openPop: null,
    guests: { list: [] },
    GOSC_ID: /^[a-z0-9]{26}$/,
    lstr: (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : ''),
    t: (s, ...a) => s.replace(/\{(\d+)\}/g, (_, i) => a[i]),
    lsGet: () => null, lsSet() {},
    hasMiejsce: () => true,
    typeOf: (w) => TYPES[w?.type] || TYPES.wybor,
    zEff: (w) => (TYPES[w?.type]?.noZoom ? 1 : Math.round((w.z || 1) * prefs.cz * 100) / 100),
    allIds: () => Object.keys(L.wins),
    RT: new Map(),
    refreshWin() {}, updateHead() {}, liveChanged() {}, logEv() {},
    h: (tag, attrs = {}, ...kids) => ({ tag, attrs, kids, classList: { add() {}, remove() {} }, dataset: {}, style: {}, remove() {}, replaceChildren() {} }),
    fill() {}, icon: () => ({}), pad: (...x) => x,
    liveTalk: (e, m) => calls.talks.push({ frame: e.frame?.name, m }),
    select: (p, how) => calls.select.push([p, how]),
    openWinOfType: (ty) => calls.openWinOfType.push(ty), zywaWolnoOtworzyc: (e) => wolnoOtworzyc(e), linkRodzaj: (r) => r.rodzaj.split('/')[0], rzGet: async (u) => ({ d: { rzecz: { id: u.slice(-26), rodzaj: u.endsWith('w') ? 'slowo/1' : 'siedlisko/1' } } }), rzeczZAdresu: async (id) => { calls.rzeczy.push(id); L.wins.w9 = { type: 'edytor', st: {} }; return 'w9'; }, zywaDwaObok: (a, b) => calls.obok.push([a, b]),
    undo: () => { calls.undo++; },
    jtoast: (tx) => calls.jtoast.push(tx),
    askPop: (_a, opts, tak) => { calls.askPop.push({ ...opts, tak }); return () => {}; },
    openMenu: (_a, items) => { calls.openMenu.push(items); },
    commit: (name, fn) => { calls.commit.push(name); if (fn() === false) return false; historia.undo.push({ label: name }); return true; },
    H: () => historia,
    zPosredniej: (e) => !e.obcyAdres,
    notatkaOkna: (id, okna) => { const { okna: _, ...n } = store.notes[id]; store.notes[id] = okna.length ? { ...n, okna } : n; },
    orphanNotes: () => Object.entries(store.notes).filter(([, n]) => !n.okna).map(([id, n]) => ({ id, text: n.text })),
    persist: () => { calls.persist++; },
    noteNew: (text = '') => { const id = 'n' + (Object.keys(store.notes).length + 1); store.notes[id] = { text, upd: 3000 }; return id; },
    noteText: (id) => store.notes[id]?.text ?? '',
    noteTitle: (tx) => String(tx || '').slice(0, 30),
    notesHint: () => '',
    notesReferenced: () => new Set(),
    noteSet: (id, tx) => { calls.noteSet.push([id, tx]); store.notes[id] = { ...store.notes[id], text: tx, upd: 3000 }; },
    dshort: () => 'dziś',
    zaznPozniej() {},
    zaznKlawisz: () => true,
    goscSt: (g) => g,
    guestHosts: new Map(),
    uid: (p) => p + '123456',
  };
  const cofaReka = new Function('jtoast', 't', kodCofania + '\nreturn zywaCofaReka;')((...a) => env.jtoast(...a), (...a) => env.t(...a));
  const teraz = { t: 1e6 }, wolnoOtworzyc = new Function('rekaWOknie', 'Date', kodZ('zywaWolnoOtworzyc') + '\nreturn zywaWolnoOtworzyc;')((e) => env.rekaWOknie(e), { now: () => teraz.t });
  Object.assign(env, { nazwaSceny: (e) => e.scena || null, liveName: () => 'Auto z części 1' });
  const keys = Object.keys(env);
  const api = new Function(...keys, src52d + '\nreturn { oknoTyp, oknoWiadomosc, oknoZaznaczony, oknoPunkt, oknoPorzuc, oknoWejdz, oknoMenu, oknoKlawisz, graPyta };')(...keys.map((k) => env[k]));
  api.oknoTyp('aaaaaaaaaaaaaaaaaaaaaaaaaa', { nazwa: 'Okno A', opis: '', grupa: 'misc', zaznaczony: false, znak: '' });
  return { api, listeners, LIVE, R, store, L, calls, document, reka, historia, teraz };
}

test('OR1. ukryta nowa wersja przed hello może tylko czytać i odłożyć narzędzia/notatkę — nigdy nie zmienia żywego stanu', () => {
  const s = srodowisko();
  const oldWin = { name: 'old' }, newWin = { name: 'new' };
  const oldFrame = { name: 'old', contentWindow: oldWin, isConnected: true, dataset: {}, remove() {} };
  const newFrame = { name: 'new', contentWindow: newWin, isConnected: true, dataset: {}, classList: { remove() {} }, remove() {} };
  const e = { id: 'w1', frame: oldFrame, url: '/gosc/old', gosc: { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaa' }, okno: { pas: { hidden: true, replaceChildren() {} }, nowa: { url: '/gosc/new', frame: newFrame, g: { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaa' }, t0: 0, tm: 0 }, stanWyslany: '{"x":1}', notatka: 'n1' } };
  s.LIVE.set('w1', e);
  for (const n of ['n1', 'n2']) s.store.notes[n].okna = ['aaaaaaaaaaaaaaaaaaaaaaaaaa']; // both given to this tool by hand before
  const onMsg = s.listeners.get('message')[0];

  // Dozwolone przed hello: odczyt projektu, odczyt notatki (odłożony na n.notatka), narzędzia (odłożone na n)
  onMsg({ source: newWin, data: { jaskinia: 1, id: 'r1', type: 'read', what: 'projekt', projekt: 'JV-Web' } });
  onMsg({ source: newWin, data: { jaskinia: 1, id: 'r2', type: 'notatka', co: 'czytaj', notatka: 'n2' } });
  onMsg({ source: newWin, data: { jaskinia: 1, id: 'r3', type: 'narzedzia', pozycje: [{ id: 'a', label: 'A' }] } });
  assert.equal(e.okno.notatka, 'n1', 'odczyt ukrytej wersji nie przestawia subskrypcji żywego okna');
  assert.equal(e.okno.nowa.notatka, 'n2');

  // Zabronione przed hello: remember, notatka pisz/nowa, cofnij, select, open, toast, ask, menu, zaznaczenie
  for (const [id, msg] of [
    ['b1', { type: 'remember', state: { zle: true }, krok: 'zle' }],
    ['b2', { type: 'notatka', co: 'pisz', notatka: 'n1', tekst: 'Zepsute' }],
    ['b3', { type: 'notatka', co: 'nowa' }],
    ['b4', { type: 'cofnij' }],
    ['b5', { type: 'select', projekt: 'JV-Web' }],
    ['b6', { type: 'open', typ: 'mapa' }],
    ['b7', { type: 'toast', tekst: 'fałszywy' }],
    ['b8', { type: 'ask', tekst: 'pułapka' }],
  ]) onMsg({ source: newWin, data: { jaskinia: 1, id, ...msg } });
  onMsg({ source: newWin, data: { jaskinia: 1, type: 'blad', tekst: 'wybuch' } });

  assert.equal(e.okno.nowa, null);
  assert.deepEqual(s.L.wins.w1.st.stan, { x: 1 }, 'stan starego okna nienaruszony');
  assert.equal(s.store.notes.n1.text, 'Notatka 1', 'notatka nienaruszona');
  assert.equal(s.store.notes.n3, undefined, 'nowa notatka nie powstała');
  assert.equal(s.calls.undo, 0);
  assert.equal(s.calls.select.length, 0);
  assert.equal(s.calls.openWinOfType.length, 0);
  assert.equal(s.calls.jtoast.length, 0);
  assert.equal(s.calls.askPop.length, 0);
  assert.equal(s.calls.commit.length, 0);
  const wyniki = Object.fromEntries(s.calls.talks.filter((x) => x.m.type === 'result').map((x) => [x.m.id, x.m.ok]));
  assert.equal(wyniki.r1, true);
  assert.equal(wyniki.r2, true);
  assert.equal(wyniki.r3, true);
  for (const id of ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8']) assert.equal(wyniki[id], false, id);
});

test('OR2. klucze z Object.prototype (toString, constructor) dostają odmowę w select, open, notatka i read', () => {
  const s = srodowisko();
  const e = { id: 'w1', frame: { name: 'old', isConnected: true, dataset: {} }, okno: { pas: { hidden: true, replaceChildren() {} }, nowa: null, notatka: null } };
  s.LIVE.set('w1', e);
  s.api.oknoWiadomosc(e, { id: 'p1', type: 'select', projekt: 'toString' });
  s.api.oknoWiadomosc(e, { id: 'p2', type: 'open', typ: 'constructor' });
  s.api.oknoWiadomosc(e, { id: 'p3', type: 'notatka', co: 'czytaj', notatka: 'toString' });
  s.api.oknoWiadomosc(e, { id: 'p4', type: 'notatka', co: 'pisz', notatka: 'toString', tekst: 'boom' });
  s.api.oknoWiadomosc(e, { id: 'p5', type: 'read', what: 'projekt', projekt: 'toString' });
  assert.equal(s.calls.select.length, 0);
  assert.equal(s.calls.openWinOfType.length, 0);
  assert.equal(s.calls.noteSet.length, 0);
  for (const x of s.calls.talks) assert.equal(x.m.ok, false, x.m.id);
});

test('OR3. okno w tle nie zabiera zaznaczenia aktywnemu, pusty prostokąt i przewinięcie w bok są odrzucane, a wynik niesie live', () => {
  const s = srodowisko();
  const fA = { name: 'A', isConnected: true, getBoundingClientRect: () => ({ left: 10, top: 10, width: 300, height: 300, right: 310, bottom: 310 }) };
  const fB = { name: 'B', isConnected: true, getBoundingClientRect: () => ({ left: 400, top: 10, width: 300, height: 300, right: 700, bottom: 310 }) };
  s.L.wins.w2 = { id: 'w2', type: 'g-bbbbbbbbbbbbbbbbbbbbbbbbbb', st: {}, z: 1 };
  const eA = { id: 'w1', frame: fA, okno: { nowa: null } };
  const eB = { id: 'w2', frame: fB, okno: { nowa: null } };
  s.LIVE.set('w1', eA); s.LIVE.set('w2', eB);
  s.document.activeElement = fA;

  s.api.oknoWiadomosc(eA, { type: 'zaznaczenie', tekst: 'Fragment w oknie A', x: 20, y: 30, w: 100, h: 20 });
  s.api.oknoWiadomosc(eB, { type: 'zaznaczenie', tekst: 'Szum z okna w tle', x: 0, y: 0, w: 10, h: 10 });
  const z = s.api.oknoZaznaczony();
  assert.equal(z.txt, 'Fragment w oknie A');
  assert.equal(z.live, eA, 'zaznaczenie niesie uchwyt do okna dla uwagaPop/liveSlowo');

  // Pusty prostokąt nie nadpisuje i nie wchodzi
  s.api.oknoWiadomosc(eA, { type: 'zaznaczenie', tekst: 'Fragment bez ramki', x: 0, y: 0, w: 0, h: 0 });
  assert.equal(s.api.oknoZaznaczony().txt, 'Fragment w oknie A');

  // Zaznaczenie przewinięte całkiem poza prawą krawędź okna -> null
  s.api.oknoWiadomosc(eA, { type: 'zaznaczenie', tekst: 'Poza prawą krawędzią', x: 500, y: 30, w: 40, h: 20 });
  assert.equal(s.api.oknoZaznaczony(), null);
});

test('OR4. oknoPunkt używa łącznego powiększenia zEff(w) (w.z × prefs.cz)', () => {
  const s = srodowisko({ cz: 1.25, z: 1 });
  const fA = { isConnected: true, getBoundingClientRect: () => ({ left: 100, top: 100, width: 500, height: 400, right: 600, bottom: 500 }) };
  const eA = { id: 'w1', frame: fA, okno: {} };
  assert.deepEqual(s.api.oknoPunkt(eA, 200, 100), { x: 350, y: 225 });
});

test('OR5. notatki: okno widzi tylko te, które właściciel dał mu ręką, pisze tylko na to, co przeczytało, i cofa tylko własny krok', () => {
  const s = srodowisko(), NAR = 'aaaaaaaaaaaaaaaaaaaaaaaaaa';
  const fr = { name: 'A', isConnected: true, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300, right: 300, bottom: 300 }) };
  const e = { id: 'w1', frame: fr, gosc: { id: NAR }, okno: { pas: { hidden: true, replaceChildren() {} }, nowa: null, notatka: null } };
  s.LIVE.set('w1', e);
  let nr = 0;
  const pytaj = (d) => { const id = 'q' + (++nr); s.api.oknoWiadomosc(e, { id, ...d }); return s.calls.talks.map((x) => x.m).filter((m) => m.type === 'result' && m.id === id)[0]; };
  const lista = () => pytaj({ type: 'notatka', co: 'lista' }).data.lista.map((x) => x.notatka);

  // samo z siebie (nikt go nie dotknął) nie ma nic i niczego nie rusza
  assert.deepEqual(lista(), []);
  for (const d of [{ co: 'czytaj', notatka: 'n1' }, { co: 'pisz', notatka: 'n1', tekst: 'nadpisane' }, { co: 'nowa' }, { co: 'wybierz' }]) assert.equal(pytaj({ type: 'notatka', ...d }).ok, false, d.co);
  assert.equal(pytaj({ type: 'cofnij' }).ok, false);
  assert.equal(pytaj({ type: 'remember', state: { notatki: ['n1'], notatka: 'n1', okna: [NAR] } }).ok, true, 'własny stan wolno pamiętać');
  assert.equal(pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n1' }).ok, false, 'ale nie jest on drogą do notatek');
  assert.deepEqual(Object.values(s.store.notes).map((n) => n.text), ['Notatka 1', 'Notatka 2']);
  s.reka.isActive = true; // ręka gdzie indziej na stronie też nie wystarczy
  assert.equal(pytaj({ type: 'notatka', co: 'wybierz' }).ok, false);

  // ręka w tym oknie: Jaskinia pyta listą, a potem jeszcze raz; dopóki on nie powie „Daj”, okno nie ma nic
  s.document.activeElement = fr;
  pytaj({ type: 'notatka', co: 'wybierz' });
  s.calls.openMenu[0].find((x) => x.label === 'Notatka 1').act();
  assert.deepEqual(lista(), []);
  assert.equal(s.calls.askPop.length, 1); assert.match(s.calls.askPop[0].title, /„Okno A”.*„Notatka 1”/); assert.ok(s.calls.askPop[0].zwloka >= 500);
  s.calls.askPop[0].tak();
  assert.deepEqual(lista(), ['n1']);
  assert.equal(pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n2' }).ok, false, 'wybór jednej nie otwiera drugiej');
  assert.deepEqual([Object.keys(s.L.wins.w1.st), s.store.notes.n1.okna], [['stan'], [NAR]], 'zgoda leży przy notatce, nie w układzie: cofnięcie układu jej nie rusza');

  // pisze tylko na to, co samo przeczytało; tekst, który przyszedł z zewnątrz, czeka w koszu, gdy tylko okno zapisze coś bez niego
  assert.equal(pytaj({ type: 'notatka', co: 'pisz', notatka: 'n1', tekst: 'w ciemno' }).ok, false);
  assert.equal(pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n1' }).data.tekst, 'Notatka 1');
  const teksty = () => Object.values(s.store.notes).map((n) => n.text), pisz = (tekst) => pytaj({ type: 'notatka', co: 'pisz', notatka: 'n1', tekst }).ok;
  assert.ok(pisz('Notatka 1.')); assert.deepEqual(teksty(), ['Notatka 1.', 'Notatka 2'], 'dopisek niczego nie gubi');
  assert.ok(pisz('') && pisz('dalej')); assert.deepEqual(teksty(), ['dalej', 'Notatka 2', 'Notatka 1']);
  s.store.notes.n1.text = 'dopisane przez właściciela';
  assert.equal(pisz('stare'), false); assert.equal(s.store.notes.n1.text, 'dopisane przez właściciela');
  pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n1' }); assert.ok(pisz(''));
  assert.deepEqual(teksty(), ['', 'Notatka 2', 'Notatka 1', 'dopisane przez właściciela']);
  s.store.notes.n1.text = 'dopisane przez właściciela';
  // narzędzie przeniesione pod własny adres ma sieć, więc nie widzi już nic, choć zgoda stoi
  e.obcyAdres = true; assert.deepEqual(lista(), []); assert.equal(pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n1' }).ok, false); e.obcyAdres = false;

  // cofa własny krok, a jego układu nie rusza
  assert.equal(pytaj({ type: 'cofnij' }).ok, false);
  pytaj({ type: 'remember', state: { x: 2 }, krok: 'krok okna' });
  assert.equal(pytaj({ type: 'cofnij' }).ok, true); assert.equal(s.calls.undo, 1);
  s.historia.undo.push({ label: 'jego przesunięcie okna' });
  assert.equal(pytaj({ type: 'cofnij' }).ok, false); assert.equal(s.calls.undo, 1);

  // zabiera ją z menu okna i od tej chwili okno nie widzi nic
  s.api.oknoMenu('w1').find((x) => x.label === 'dopisane przez właściciela').act();
  assert.deepEqual(lista(), []);
  assert.equal(pytaj({ type: 'notatka', co: 'czytaj', notatka: 'n1' }).ok, false);
  assert.ok(s.calls.talks.some((x) => x.m.type === 'notatka' && x.m.zabrana === true));
});

test('OR7. Ctrl+Z z okna i z gry: przechodzi, gdy ręka w nim jest, a zmyślony po piątym w pięć sekund nie; gra nie jest oknem i ma ten sam licznik', () => {
  const s = srodowisko(), fr = { name: 'A', tagName: 'IFRAME' }, k = (e, key, x = { ctrl: true }) => { const n = s.calls.klawisze.length; s.api.oknoKlawisz(e, { key, ...x }); return s.calls.klawisze.length - n; };
  const okno = { id: 'w1', frame: fr, okno: {} }, gra = { id: 'w2', frame: { name: 'gra' }, obcy: true, nad: false }; s.LIVE.set('w1', okno); s.LIVE.set('w2', gra);
  assert.equal(k(okno, 'z'), 0, 'bez ręki nic'); assert.equal(k(gra, 'z'), 0);
  s.reka.isActive = true; s.document.activeElement = fr; assert.equal(k(okno, 'n', {}), 1); assert.equal(k(okno, 'z'), 1);
  gra.nad = true; s.document.activeElement = { tagName: 'TEXTAREA' }; assert.equal(k(gra, 'z'), 0, 'mysz leży nad grą, a on pisze w notatce Jaskini: gra klawisza nie wymyśli'); s.document.activeElement = fr;
  assert.deepEqual(Array.from({ length: 9 }, () => k(gra, 'z')), [1, 1, 1, 1, 1, 0, 0, 0, 0], 'gra: pięć przechodzi'); assert.equal(s.calls.jtoast.length, 1, 'i jeden komunikat, gdzie cofać dalej');
  assert.equal(k(okno, 'y'), 1, 'okno obok ma własny licznik');
  okno.wSwojej = true; assert.deepEqual([Array.from({ length: 12 }, () => k(okno, 'z')).reduce((x, y) => x + y), s.calls.jtoast.length], [12, 1], 'kroki w pracy, którą to okno trzyma, cofa się po dwanaście naraz (malowanie), bez licznika'); okno.wSwojej = false; assert.equal(Array.from({ length: 9 }, () => k(okno, 'z')).reduce((x, y) => x + y), 3, 'a układ okien liczy dalej: dwa razy cofnięte wcześniej');
});

test('OR10. goła litera wciśnięta nad światem zostaje w świecie: Jaskinia słyszy z okna tylko N i T, a skróty z Ctrl i Alt idą dalej', () => { // 26 XII D, którym leci się w prawo, wracało z okna wyspy i chowało wszystkie okna
  const s = srodowisko(), fr = { name: 'A', tagName: 'IFRAME' }, okno = { id: 'w1', frame: fr, okno: {} }, k = (key, x = {}) => { const n = s.calls.klawisze.length; s.api.oknoKlawisz(okno, { key, ...x }); return s.calls.klawisze.length - n; };
  s.LIVE.set('w1', okno); s.reka.isActive = true; s.document.activeElement = fr;
  assert.deepEqual([...'wasdqerfcgxzvbuikjlhmopy0123456789+-?.,[]'].filter((x) => k(x) || k(x.toUpperCase(), { shift: true })), []); assert.equal(k('N', { shift: true }), 0);
  assert.deepEqual([k('n'), k('t'), k('F2'), k('d', { alt: true }), k('s', { ctrl: true })], [1, 1, 1, 1, 1]);
});

test('OR8. narzędzie otwiera obok siebie pracę z domu: tylko zaraz po kliknięciu w nim albo w menu, które on otworzył, jedną na dwie i pół sekundy i nic poza pracą', async () => {
  const s = srodowisko(), id = 'b'.repeat(26), e = { id: 'w1', frame: { name: 'A', isConnected: true, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }) }, okno: { pas: { hidden: true, replaceChildren() {} }, nowa: null } }; s.LIVE.set('w1', e); s.document.activeElement = e.frame;
  const pytaj = async (d) => { s.calls.talks.length = 0; s.api.oknoWiadomosc(e, { id: 'q', type: 'open', ...d }); await new Promise((r) => setTimeout(r, 2)); return (s.calls.talks.at(-1) || {}).m; };
  assert.equal((await pytaj({ rzecz: id })).ok, false, 'samo z siebie nie'); s.reka.isActive = true; for (const zle of ['krótkie', '../kosz', 7, null]) assert.equal((await pytaj({ rzecz: zle })).ok, false); assert.deepEqual(s.calls.rzeczy, []);
  assert.deepEqual([(await pytaj({ rzecz: id })).data, s.calls.rzeczy, s.calls.obok], [{ okno: 'w9' }, [id], [['w1', 'w9']]]); for (let k = 0; k < 20; k++) { s.teraz.t += 100; await pytaj({ rzecz: id }); } assert.equal(s.calls.rzeczy.length, 1, 'prośba w pętli po jednym kliknięciu nie zasypie układu');
  s.teraz.t += 20000; const gra = 'g'.repeat(26); assert.equal((await pytaj({ rzecz: id, narzedzie: gra })).ok, true); assert.equal(s.calls.rzeczy.pop(), id + '~' + gra, 'ta sama praca w innym narzędziu'); s.teraz.t += 20000; await pytaj({ rzecz: id, narzedzie: '../x' }); assert.equal(s.calls.rzeczy.pop(), id);
  s.teraz.t += 20000; assert.equal((await pytaj({ rzecz: 'b'.repeat(25) + 'w' })).ok, false, 'rozmowy narzędzie przed nim nie postawi'); assert.equal(s.calls.rzeczy.length, 1);
  const wybor = (reka) => { s.reka.isActive = reka; Object.assign(e, { rekaT: 0, rekaGdzieIndziej: true }); s.api.oknoWiadomosc(e, { id: 'm', type: 'menu', pozycje: [{ id: 'obok', label: 'Buduj obok' }] }); s.calls.openMenu.at(-1)[0].act(); return [Date.now() - e.rekaT < 1000, e.rekaGdzieIndziej]; };
  assert.deepEqual([wybor(true), wybor(false)], [[true, false], [false, true]], 'wybór w menu otwartym jego kliknięciem to jego ręka; menu, które narzędzie otworzyło samo, ręki mu nie daje');
});

test('OR9. gra dostaje od powłoki to samo co narzędzie: menu, pytanie i komunikat; menu i pytanie tylko od jego ręki, komunikaty z umiarem, reszta idzie dalej swoją drogą', async () => {
  const s = srodowisko(), fr = { name: 'gra', isConnected: true, dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }) }, gra = { id: 'w1', frame: fr, scena: 'JV na wyspie', rekaT: 0 }; s.LIVE.set('w1', gra); s.document.activeElement = fr;
  const pytaj = async (d) => { s.calls.talks.length = 0; const wzieta = s.api.graPyta(gra, { id: 'q', ...d }); await new Promise((ok) => setTimeout(ok, 2)); return [wzieta, (s.calls.talks.at(-1) || {}).m]; }, menu = { type: 'menu', x: 1, y: 1, pozycje: [{ id: 'piach', label: 'Piach próbny' }] };
  let [wzieta, m] = await pytaj(menu); assert.equal(wzieta, true); assert.equal(m.ok, false, 'sama z siebie menu nie otworzy'); assert.match(m.error, /kliknięcie/); assert.equal(s.calls.openMenu.length, 0);
  gra.rekaT = Date.now() - 6000; await pytaj(menu); assert.equal(s.calls.openMenu.length, 1, 'kliknął sześć sekund temu, a gra najpierw czytała listę map z domu'); s.calls.openMenu[0][0].act(); assert.ok(Date.now() - gra.rekaT < 1000, 'wybór w menu to jego ręka');
  gra.rekaGdzieIndziej = true; [, m] = await pytaj({ type: 'ask', tekst: 'Na pewno?' }); assert.equal(m.ok, false, 'ręka jest już w innym oknie'); gra.rekaGdzieIndziej = false; await pytaj({ type: 'ask', tekst: 'Na pewno?' }); assert.equal(s.calls.askPop.length, 1); assert.match(s.calls.askPop[0].title, /JV na wyspie/);
  gra.rekaT = 0; await pytaj({ type: 'toast', tekst: 'Odpadło koło' }); assert.deepEqual(s.calls.jtoast, ['JV na wyspie: Odpadło koło'], 'komunikat nie potrzebuje kliknięcia: koło odpada samo'); [, m] = await pytaj({ type: 'toast', tekst: 'i jeszcze' }); assert.equal(m.ok, false, 'ale nie dwa naraz'); assert.equal(s.calls.jtoast.length, 1);
  gra.mowilo = Array.from({ length: 12 }, (_, i) => Date.now() - 50000 + i * 2000); [, m] = await pytaj({ type: 'toast', tekst: 'trzynasty w minucie' }); assert.equal(m.ok, false);
  for (const type of ['read', 'remember', 'move', 'cofnij', 'notatka', 'select', 'narzedzia', 'hello', 'klawisz']) assert.equal((await pytaj({ type }))[0], false, type + ' gra dalej zadaje gospodarzowi okna albo wcale');
  const obca = { id: 'w1', frame: fr, obcyAdres: true, obcy: true, nad: false }; assert.equal(s.api.graPyta(obca, { id: 'q', ...menu }), true); assert.equal(s.calls.openMenu.length, 1, 'gra pod własnym adresem: bez myszy nad nią nic'); obca.nad = true; s.api.graPyta(obca, { id: 'q', ...menu }); assert.equal(s.calls.openMenu.length, 2);
  assert.equal(s.api.graPyta({ id: 'nie-ma', frame: fr }, menu), false, 'okno, którego już nie ma');
});

test('OR6. zgoda na notatkę w zapisie: zabrana w jednej karcie zostaje zabrana po scaleniu z drugą, dana nie ginie, a notatka narzędzia nie idzie do kosza', () => {
  const kod = readFileSync(new URL('../twarz/jaskinia/15-store.js', import.meta.url), 'utf8');
  const S = new Function('localStorage', 'persistNow', 'zDrutu', kod + '\npersist = () => {};\nreturn { mergeStores, partsOf, orphanNotes, noteSet, notatkaOkna, ustaw: (x) => { store = x; }, store: () => store };')({ getItem: () => null, setItem() {}, removeItem() {} }, () => {}, (x) => x);
  const stan = (notes, wins = {}) => ({ v: 2, cur: 'u1', sel: 'x', spaces: [{ id: 'u1', name: 'U', L: { wins, tree: null, floats: [], closed: [] } }], notes, saved: [], trash: [], views: {} });
  const n = (text, upd, okna) => ({ text, upd, ...(okna ? { okna } : {}) }), po = (b, o, t) => S.mergeStores(b && S.partsOf(stan({ n1: b })), stan({ n1: o }), stan({ n1: t })).st.notes.n1;
  assert.deepEqual(po(n('a', 1, ['x']), n('a', 1), n('b', 5, ['x'])), n('b', 5), 'zabrana tu, dopisana tam');
  assert.deepEqual(po(n('a', 1, ['x']), n('b', 5, ['x']), n('a', 1)), n('b', 5), 'zabrana tam, dopisana tu');
  assert.deepEqual(po(n('a', 1), n('a', 1, ['x']), n('b', 5)), n('b', 5, ['x']), 'dana tu, dopisana tam');
  assert.deepEqual(po(null, n('a', 1, ['x']), n('b', 5)), n('b', 5), 'bez wspólnego przodka zgoda musi stać po obu stronach');
  const L1 = stan({ n1: n('a', 1, ['x']) }); assert.equal(JSON.stringify(S.mergeStores(S.partsOf(L1), stan({ n1: n('a', 1, ['x']) }), stan({ n1: n('a', 1, ['x']) })).st.notes.n1), JSON.stringify(n('a', 1, ['x'])), 'nic się nie zmieniło: ten sam zapis, znak w znak');

  const NAR = 'aaaaaaaaaaaaaaaaaaaaaaaaaa', kosz = (wins, notes) => { S.ustaw(stan(notes, wins)); return S.orphanNotes().map((x) => x.id); };
  const notes = () => ({ n1: n('dana narzędziu', 1, [NAR]), n2: n('nazwana przez okno', 1), n3: n('niczyja', 1) });
  assert.deepEqual(kosz({ w1: { type: 'g-' + NAR, st: { stan: { notatka: 'n2' } } } }, notes()), ['n3']);
  assert.deepEqual(kosz({ w1: { type: 'przyrzad', st: { gosc: { id: NAR } } } }, notes()).sort(), ['n2', 'n3'], 'te same drzwi z półki');
  assert.deepEqual(kosz({}, notes()).sort(), ['n1', 'n2', 'n3'], 'gdy żadne okno narzędzia nie stoi, notatkę widać w koszu');
  S.ustaw(stan(notes())); S.noteSet('n1', 'nowy tekst'); assert.deepEqual(S.store().notes.n1.okna, [NAR], 'pisanie w notatce nie zdejmuje zgody');
});

