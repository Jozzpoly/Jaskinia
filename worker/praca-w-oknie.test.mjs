// Która praca stoi w oknie (26 XII 2026): prawdziwe zywaOtworz, zywaUklad, zywaWstaw, zywaStanZDomu, zywaDomZapamietaj, restartLive i commit z twarz/jaskinia, a wokół nich
// mały świat: komputer w dwóch kartach, telefon, dom i układ, który idzie między nimi z opóźnieniem. Zaczęło się od nagrania Jozza: „Na cały ekran” i świat zaczynał się od nowa.
// Pierwsza poprawka to naprawiła i otworzyła sześć innych dziur; znalazł je pomocnik, który jej nie pisał (przypadki PO1–PO8). Losowe życie (PO10) znalazło cztery następne i szuka dalej.
// Zegar jest własny, więc każdy przebieg da się powtórzyć: ZIARNO=17 node --test worker/praca-w-oknie.test.mjs. ZRODLA=<katalog z twarz/ i public/> bierze kod skądinąd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const KAT = process.env.ZRODLA ? pathToFileURL(process.env.ZRODLA + '/') : new URL('../', import.meta.url), ZS = await import(new URL('public/praca-zywa.mjs', KAT));
export const kodStrony = (kat = KAT) => {
  const plik = (n) => readFileSync(new URL('twarz/jaskinia/' + n, kat), 'utf8').replace(/\r\n/g, '\n'), F = plik('52f-zywa-praca.js'), G = plik('52g-zywa-w-domu.js'), P = plik('52-przyrzady.js'), M = existsSync(new URL('twarz/jaskinia/15-store.js', kat)) ? plik('15-store.js') : ''; // kopie dawnego kodu do porównań nie mają tego pliku
  const miedzy = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); assert.ok(i >= 0 && j > i, 'nie ma ' + a); return t.slice(i, j); }, fn = (t, n) => { const i = t.indexOf(n); return i < 0 ? '' : t.slice(i, t.indexOf('\n}\n', i) + 3); };
  return [M.includes('/* <wybor-pracy>') ? 'const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});' + fn(M, 'function merge3(') + miedzy(M, '/* <wybor-pracy>', '/* </wybor-pracy> */') : '', miedzy(plik('52h-pokoj.js'), '/* <zywa-pokoj>', '/* </zywa-pokoj> */').replace(/^setInterval/gm, '0 && setInterval'), miedzy(F, '/* <zywa>', '/* </zywa> */'), miedzy(F, '/* <zywa-scal>', '/* </zywa-scal> */'), fn(F, 'function zywaWstaw(id, klucz'), fn(F, 'async function zywaZInnejKarty(klucz)'),
    fn(G, 'async function zywaStanZDomu(w, e, d)'), fn(G, 'function zywaDomZapamietaj(p'), fn(P, 'async function restartLive(e)'), fn(P, 'async function odNowaLive(e)'), fn(plik('50-shell.js'), 'function commit(label, fn)')].join('\n');
};
export const { mergeWins } = (() => { const M = readFileSync(new URL('../twarz/jaskinia/15-store.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = M.indexOf('function merge3('), a = M.indexOf('/* <wybor-pracy>'), b = M.indexOf('/* </wybor-pracy> */'); return new Function('clone', 'obj', M.slice(i, M.indexOf('\n}\n', i) + 3) + M.slice(a, b) + 'return { mergeWins };')((x) => JSON.parse(JSON.stringify(x)), (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})); })();
const KOD = kodStrony(), klon = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))), cisza = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); }, D = (z) => z.repeat(26);

// czas idzie dopiero wtedy, gdy wszystko, co miało się stać w tej chwili, już się stało
function zegar() {
  const l = []; let t = 0, nr = 0; const Z = { get t() { return t; }, ustaw(f, ms) { const x = { t: t + Math.max(0, ms || 0), nr: ++nr, f }; l.push(x); return x; }, zdejmij(x) { const i = l.indexOf(x); if (i >= 0) l.splice(i, 1); }, spij: (ms) => new Promise((r) => { Z.ustaw(r, ms); }),
    async idz(ms) { const kres = t + ms; for (;;) { await cisza(); l.sort((a, b) => a.t - b.t || a.nr - b.nr); if (!l.length || l[0].t > kres) break; const x = l.shift(); t = x.t; x.f(); } t = kres; } }; return Z;
}
const skrot = (wins) => Object.values(wins).map((w) => `${(w.st.zywa || '-').slice(-5)}/${(w.st.zywaDom || '-')[0]}/${w.st.nr || 0}`).join(' ');
// dom: rzeczy i układ okien. Kto nie ruszał okna, bierze cudze; ruszone tu i tam: miejsce okna zostaje swoje, a praca w nim późniejsza (prawdziwe mergeWins z 15-store.js)
export function swiat() {
  const Z = zegar(), S = { Z, rzeczy: new Map(), uklad: '{}', strony: [], zapisow: 0, ladowan: 0, urzadzenia: [], nr: 0 };
  S.poloz = (id, stany, gosc = 'narz') => { S.rzeczy.set(id, { id, gosc, nazwa: 'rzecz ' + id[0], wersja: Math.max(...Object.keys(stany).map(Number)), stany }); return id; };
  S.zgraj = (K) => { if (K.zamknieta) return; const dom = JSON.parse(S.uklad), baza = JSON.parse(K.baza), moje = klon(K.L.wins), mapa = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])), kolej = [...new Set([...Object.keys(dom), ...Object.keys(moje)])], w = mergeWins(mapa(baza), mapa(moje), mapa(dom)).out, po = Object.fromEntries(kolej.filter((id) => w[id] !== undefined).map((id) => [id, JSON.parse(w[id])]));
    const j = JSON.stringify(po), nowe = j !== S.uklad; S.uklad = K.baza = j; if (nowe) { S.zapisow++; if (S.slad) S.slad.push(`${Z.t}    układ od ${K.imie}: ${skrot(po)}`); for (const X of S.strony) if (X !== K) Z.ustaw(() => S.zgraj(X), X.u === K.u ? 6 : X.siec); } if (j !== JSON.stringify(moje)) K.uklad(po); };
  S.urzadzenie = (o = {}) => { const ls = new Map(), wraca = [], ekran = { hidden: false, addEventListener: (_, f) => wraca.push(f), wlacz() { ekran.hidden = false; for (const f of wraca.splice(0)) f(); } }, u = { dysk: new Map(), nr: S.urzadzenia.length, ekran, ls: { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => { if (u.bezPamieci) throw new Error('pełna'); ls.set(k, String(v)); } }, ...o }; S.urzadzenia.push(u); return u; };
  S.strona = (u, { ls = u.ls, kod = KOD, dyskMs = 3, domMs = 60, siec = 250, ramkaMs = 25 } = {}) => {
    const log = [], L = { wins: {}, floats: [], focus: null }, LIVE = new Map(), hist = { undo: [], redo: [] }, k = (n) => `${u.nr}${n}`; void k;
    const g = { ZS, localStorage: ls, document: u.ekran, miejsceJa: true, zywaZamek: () => true, jtoast: (x) => log.push(x), ZYWE: new Map(), ZYWA_KLUCZ: /^p-[a-z0-9]{6,24}$/, GOSC_ID: /^[0-9a-z]{26}$/, zywaReka: null, zywaOstatnia: null, zywaSerce: async () => ZS, LIVE, L, R: {}, store: { sel: null, spaces: [{ L }] }, RT: new Map(), location: { href: 'https://dom.test/jaskinia/' }, WebSocket: undefined, hasMiejsce: () => true, clone: klon,
      Date: class extends Date { constructor(...a) { super(...(a.length ? a : [g.Date.now()])); } static now() { return 1.8e12 + Z.t; } }, setTimeout: (f, ms) => Z.ustaw(() => { if (!K.zamknieta) f(); }, ms), clearTimeout: Z.zdejmij, performance: { now: () => Z.t }, console: { ...console, error() {} },
      oknoStan: (id) => L.wins[id] || null, persist: () => { if (!K.tm) K.tm = Z.ustaw(() => { K.tm = 0; S.zgraj(K); }, 8); }, arr: (x) => (Array.isArray(x) ? x : []), lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), uid: (p) => p + ++S.nr, winTitle: (id) => 'okno ' + id, focusWin() {}, zywaGuziki() {}, zywaGuzik() {}, zywaPamietajReke() {}, rekaTu: () => true, H: () => hist, updateUndoUI() {}, logEv() {}, liveName: (e) => e.id, typeOf: () => ({ name: 'N' }), liveTalk() {}, liveChanged() {}, refreshWin() {},
      guests: { list: [], t: 0 }, guestNow: (id) => ({ id, url: '/gosc/' + id }), readGuests: async () => { await Z.spij(5); return []; }, guestPath: () => true, ramkaGoscia: (x) => x, pushUndo: (label, before) => { before.widac = K.widac(); hist.undo.push(before); hist.redo.length = 0; }, afterChange: () => { K.odswiez(); g.persist(); },
      praceCzytaj: async () => { await Z.spij(5); K.lista = true; return []; }, praceLista: () => (S.lista && !K.lista ? [] : [...S.rzeczy.values()]).map((r) => ({ id: r.id, gosc: r.gosc, format: S.format || null })), pracaPelna: async (id, w) => { await Z.spij(domMs); const r = S.rzeczy.get(id); if (!r || S.dom === 'milczy') return null; return { id, wersja: w || r.wersja, cechy: { gosc: r.gosc, nazwa: r.nazwa, format: S.format || null, stan: klon(r.stany[w || r.wersja]) } }; }, dawnaWersja: (id, w) => !!w && S.rzeczy.get(id).wersja > w,
      zywaSluchajDomu() {}, zywaPoruszona() {}, zywaRuszone() {}, zywaNiePrzyszla: () => log.push('dom nie oddał'), zywaNieOdczytana: () => log.push('nie odczytana'),
      zywaKluczDomu: async (gosc, id) => { for (const p of g.ZYWE.values()) if (p.dom && p.dom.id === id) return p.klucz; await Z.spij(dyskMs); return ([...u.dysk.values()].filter((x) => x.gosc === gosc && x.dom && x.dom.id === id).sort((a, b) => b.kiedy - a.kiedy)[0] || {}).klucz || null; },
      zywaCzytaj: async (x) => { await Z.spij(dyskMs); if (u.zly > 0) { u.zly--; u.zlyT = Z.t; throw new Error('Connection lost'); } return u.dysk.has(x) ? klon(u.dysk.get(x)) : null; },
      zywaZapisz(p) { Z.zdejmij(p.tm); p.tm = 0; if (!p.brudna || p.bezZapisu || p.tylkoScena) return; const dw = u.dysk.get(p.klucz); if (dw && dw.kiedy > p.kiedy) W.zywaScal(p, klon(dw)); p.kiedy = Math.max(g.Date.now(), p.kiedy + 1); const r = klon(W.zywaRekord(p, p.kiedy)); u.dysk.set(p.klucz, r); p.znak = p.d.znak(); p.zapisaneLaczy = p.laczy; p.brudna = false; for (const X of S.strony) if (X !== K && X.u === u) Z.ustaw(() => { if (!X.zamknieta) X.W.zywaZInnejKarty(p.klucz); }, 4); } };
    const W = new Function(...Object.keys(g), kod + '\nreturn { zywaKopieOkien, zywaOtworz, zywaUklad, zywaWstaw, zywaRekord, zywaZmiana, zywaScal, zywaZInnejKarty, zywaDomZapamietaj, restartLive, commit };')(...Object.values(g));
    const K = { u, W, L, LIVE, ZYWE: g.ZYWE, R: g.R, log, hist, siec, jak: { ls, kod, dyskMs, domMs, siec, ramkaMs }, bledy: [], ladowan: 0, baza: S.uklad,
      odswiez() { for (const [id, w] of Object.entries(L.wins)) { const e = LIVE.get(id); if (e && String(w.type).startsWith('g-')) W.zywaUklad(e, w.st); } }, // refreshWin → onSt: tylko okna „g-…” (52d-okno-rzecz.js)
      uklad(wins) { L.wins = klon(wins); hist.undo.length = hist.redo.length = 0; K.odswiez(); if (K.sama) for (const id of Object.keys(L.wins)) if (!LIVE.has(id)) K.okno(id); }, // adoptStore: nowe obiekty w miejsce starych, a kroki sprzed cudzej zmiany znikają
      krok(skad, dokad) { if (!skad.length) return false; dokad.push({ ...klon(L), widac: K.widac() }); const byl = skad.pop(); K.oczek = byl.widac; L.wins = byl.wins; K.odswiez(); g.persist(); return true; }, cofnij: () => K.krok(hist.undo, hist.redo), ponow: () => K.krok(hist.redo, hist.undo), widac: () => null, // widac: co w tej chwili pokazuje każda strona (losowe życie pyta o to po Ctrl+Z)
      okno(id, st = {}, { type = 'g-narz', gosc = 'narz', url = '/gosc/narz', zyje = (L.wins[id] || { type }).type === 'gra', opis = S.opis || {}, pin = null } = {}) { L.wins[id] ||= { type, st, ...(pin ? { pin } : {}) }; const e = { id, url, opis, gosc: gosc ? { id: gosc, ...(zyje ? { zyje: true } : {}) } : null, frame: { set src(_) { K.laduj(e); } } }; LIVE.set(id, e); K.laduj(e); return e; },
      laduj(e) { K.ladowan++; S.ladowan++; e.laduje = true; const n = (e.ramka = (e.ramka || 0) + 1); Z.spij(ramkaMs).then(() => (K.zamknieta || LIVE.get(e.id) !== e || e.ramka !== n ? null : W.zywaOtworz(e, { poczatek: { co: 'PUSTE', rzeczy: [], czas: 0 }, nazwa: 'N', ...e.opis }).then((p) => { if (S.slad) S.slad.push(`${Z.t}    karta ${K.imie} otwiera ${p.klucz.slice(-5)} (${((p.dom || {}).id || '-')[0]}) [${(p.d.stan.rzeczy || []).map((x) => x.id).join(' ')}]`); if (e.ramka === n) { e.widzi = p; e.laduje = false; } }, (err) => { K.bledy.push(err.message); if (e.ramka === n) { e.widzi = null; e.laduje = false; } }))); },
      p: (id = 'w1') => (LIVE.get(id) || {}).widzi || null, st: (id = 'w1') => L.wins[id].st, co: (id = 'w1') => { const p = K.p(id); return p && p.d.stan.co; },
      pisz(co, id = 'w1', o = {}) { const p = K.p(id), n = klon(p.d.stan); Object.assign(n, co); W.zywaZmiana(p, ZS.roznica(p.d.stan, n), o); },
      tyk(id = 'w1') { K.pisz({ czas: K.p(id).d.stan.czas + 1 }, id, { samo: true }); }, wstaw: (klucz, dom, id = 'w1') => W.zywaWstaw(id, klucz, dom), przesun(id = 'w1') { W.commit('przesunięte okno', () => { L.wins[id].x = ++S.nr; }); },
      zostaw(rzecz, id = 'w1') { const p = K.p(id); S.poloz(rzecz, { 1: klon(p.d.stan) }); p.dom = { id: rzecz, w: 1, baza: p.d.stan, reka: p.d.stan, nazwa: 'W', wzieto: {}, doszly: [] }; W.zywaDomZapamietaj(p, true); },
      wyjdz() { for (const p of g.ZYWE.values()) g.zywaZapisz(p); if (K.tm) { Z.zdejmij(K.tm); K.tm = 0; S.zgraj(K); } K.zamknieta = true; S.strony = S.strony.filter((x) => x !== K); } };
    L.wins = JSON.parse(S.uklad); S.strony.push(K); return K;
  };
  S.f5 = (K, o) => { K.wyjdz(); const N = S.strona(K.u, { ...K.jak, ...o }); N.sama = K.sama; N.imie = K.imie; for (const [id, e] of K.LIVE) if (N.L.wins[id]) N.okno(id, {}, { url: e.url, gosc: e.gosc && e.gosc.id, zyje: !!(e.gosc && e.gosc.zyje), opis: e.opis }); if (N.sama) for (const id of Object.keys(N.L.wins)) if (!N.LIVE.has(id)) N.okno(id); return N; };
  return S;
}
const para = async (o = {}, st = {}) => { const S = swiat(), u = S.urzadzenie(), A = S.strona(u), T = S.strona(S.urzadzenie(), o); for (const [id, stany] of Object.entries(o.rzeczy || {})) S.poloz(D(id), stany); A.okno('w1', st); await S.Z.idz(600); return { S, A, T }; };
const DWIE = { a: { 1: { co: 'D1 STARA', rzeczy: [], czas: 0 } }, b: { 1: { co: 'D2 WYBRANA', rzeczy: [], czas: 0 } } };

test('PO1. wybór pracy na komputerze zostaje, choć telefon albo druga karta właśnie się wczytuje i czeka na starą', async () => {
  for (const kiedy of [0, 10, 30, 45, 70, 100]) { const { S, A, T } = await para({ rzeczy: DWIE, siec: 15 }, { zywaDom: D('a') }); assert.equal(A.co(), 'D1 STARA'); T.L.wins = JSON.parse(S.uklad); T.baza = S.uklad; T.okno('w1'); await S.Z.idz(kiedy); A.wstaw(null, D('b')); await S.Z.idz(2000); T.przesun(); await S.Z.idz(2000);
    assert.deepEqual([A.co(), T.co(), A.st().zywaDom], ['D2 WYBRANA', 'D2 WYBRANA', D('b')], 'po ' + kiedy + ' ms'); const A2 = S.f5(A); await S.Z.idz(600); assert.equal(A2.co(), 'D2 WYBRANA', 'także po odświeżeniu'); }
  for (const kiedy of [0, 20, 27, 40]) { const S = swiat(), u = S.urzadzenie(), A = S.strona(u); A.okno('w1'); await S.Z.idz(200); A.pisz({ co: 'DAWNA' }); await S.Z.idz(1000); const B = S.strona(u); B.okno('w1'); await S.Z.idz(kiedy); A.wstaw(null); await S.Z.idz(2000); B.przesun(); await S.Z.idz(1000); assert.deepEqual([A.co(), B.co()], ['PUSTE', 'PUSTE'], '„Nowa praca” zostaje nowa, ' + kiedy); assert.equal([...u.dysk.values()].find((z) => z.zapis.stan.co === 'DAWNA') !== undefined, true, 'dawna leży na liście'); }
});

test('PO2. kto ogląda dawną wersję i wybiera dzisiejszą, dostaje dzisiejszą, a to, co zbuduje, należy do pracy w domu', async () => {
  for (const type of ['przyrzad', 'g-narz']) { const S = swiat(), A = S.strona(S.urzadzenie()); S.poloz(D('a'), { 3: { co: 'w3', rzeczy: [] }, 7: { co: 'w7', rzeczy: [] } }); A.okno('w1', { praca: { id: D('a'), wersja: 3, gosc: 'narz', moja: true }, oglad: { z: null } }, { type }); await S.Z.idz(500); assert.deepEqual([A.co(), A.p().dom], ['w3', null]);
    A.wstaw(null, D('a')); await S.Z.idz(500); assert.deepEqual([A.co(), A.p().dom.id], ['w7', D('a')], type); const oglad = A.p().klucz; void oglad; }
});

test('PO3. w oknie „Przyrząd” druga strona zaczyna swoją pracę, nie dostaje pracy pierwszej, także z tego samego folderu', async () => {
  for (const b of ['https://inne.test/b/', 'https://gry.test/a/druga.html']) { const S = swiat(), A = S.strona(S.urzadzenie()), o = { type: 'przyrzad', gosc: null, url: 'https://gry.test/a/', opis: { format: 'gra-a/1' } }; A.okno('w1', { url: o.url }, o); await S.Z.idz(200); A.pisz({ co: 'GRA A' }); await S.Z.idz(500);
    A.L.wins.w1 = { type: 'przyrzad', st: { url: b } }; A.okno('w1', {}, { ...o, url: b, opis: { format: 'gra-b/1' } }); await S.Z.idz(300); assert.deepEqual([A.co(), A.bledy], ['PUSTE', []], b); A.L.wins.w1 = { type: 'przyrzad', st: { url: o.url } }; A.okno('w1', {}, o); await S.Z.idz(300); assert.equal(A.co(), 'GRA A', 'a pierwsza ma swoją z powrotem'); }
});

test('PO4. telefon, który zdążył zacząć w tym oknie pustą pracę, pokazuje tę, którą komputer zostawił w domu; to, co ręka zbudowała na telefonie, leży dalej na jego liście', async () => {
  for (const zbudowal of [false, true]) { const { S, A, T } = await para(); T.L.wins = JSON.parse(S.uklad); T.baza = S.uklad; T.okno('w1'); await S.Z.idz(300); T.tyk(); if (zbudowal) T.pisz({ co: 'NA TELEFONIE' }); await S.Z.idz(1000); A.pisz({ co: 'ZBUDOWANE' }); A.zostaw(D('a')); await S.Z.idz(2000);
    assert.deepEqual([A.co(), T.co(), T.p().dom.id], ['ZBUDOWANE', 'ZBUDOWANE', D('a')], 'od razu'); assert.equal(A.ladowan, 1, 'komputer nie wczytał się ani razu'); const T2 = S.f5(T), A2 = S.f5(A); await S.Z.idz(2000); assert.deepEqual([T2.co(), A2.co(), A2.p().klucz], ['ZBUDOWANE', 'ZBUDOWANE', A.p().klucz], 'i po odświeżeniu');
    if (zbudowal) assert.ok([...T.u.dysk.values()].some((z) => z.zapis.stan.co === 'NA TELEFONIE' && !z.dom)); const ile = S.zapisow; await S.Z.idz(60000); assert.equal(S.zapisow, ile, 'i cisza: nikt nikogo nie poprawia'); }
});

test('PO5. okno „Gra”: ta sama gra w dwóch projektach ma dwie prace, a świat z domu wraca także na drugim urządzeniu', async () => {
  const S = swiat(), A = S.strona(S.urzadzenie()), gra = { type: 'gra', zyje: true }; S.poloz(D('a'), { 1: { co: 'ŚWIAT', rzeczy: [], czas: 0 } }); const projekty = (K) => Object.assign(K.R, { P1: { projekt: 'P1', gra: { id: 'narz' }, swiat: { id: D('a') } }, P2: { projekt: 'P2', gra: { id: 'narz' } } }); projekty(A);
  const graj = async (K, pin) => { (K.L.wins.w1 ||= { type: 'gra', st: {} }).pin = pin; K.okno('w1', {}, gra); await S.Z.idz(400); return K.co(); }; assert.equal(await graj(A, 'P1'), 'ŚWIAT'); A.wstaw(null); await S.Z.idz(300); A.pisz({ co: 'MOJA W P1' }); await S.Z.idz(500); assert.equal(await graj(A, 'P2'), 'PUSTE', 'drugi projekt ma swoją'); assert.equal(await graj(A, 'P1'), 'MOJA W P1');
  const B = S.strona(S.urzadzenie()); projekty(B); delete B.L.wins.w1; assert.equal(await graj(B, 'P1'), 'ŚWIAT'); await graj(B, 'P2'); const st = klon(B.L.wins.w1), C = S.strona(S.urzadzenie()); projekty(C); C.L.wins.w1 = st; assert.equal(await graj(C, 'P1'), 'ŚWIAT', 'urządzenie, które nie ma jego zapisu, bierze go z domu, a nie zaczyna pustego');
});

test('PO6. karta ze starym kodem i telefon ze swoją pustą pracą nie zabierają okna temu, w czym ktoś coś zrobił', async () => {
  for (const zapisana of [false, true]) { const { S, A } = await para(); A.pisz({ co: 'MOJE' }); await S.Z.idz(600); const obcy = 'p-losowynumer1', k = A.p().klucz; if (zapisana) A.u.dysk.set(obcy, { klucz: obcy, gosc: 'narz', zapis: { stan: { co: 'PUSTE' }, kroki: [], cofniete: [] }, laczy: [], znane: [], samo: [], kiedy: 5 }); A.uklad({ w1: { type: 'g-narz', st: { zywa: obcy } } }); await S.Z.idz(1000); assert.deepEqual([A.co(), A.ladowan, A.st().zywa], ['MOJE', 1, k]); }
  const { S, A } = await para(); await S.Z.idz(600); const inna = 'p-zbudowana111'; A.u.dysk.set(inna, { klucz: inna, gosc: 'narz', zapis: { stan: { co: 'ZBUDOWANA W TAMTEJ' }, kroki: [{ nr: 1, kto: 'ja', nazwa: 'x', latka: [], kiedy: 1 }], cofniete: [] }, laczy: [], znane: [], samo: [], kiedy: 5 }); A.uklad({ w1: { type: 'g-narz', st: { zywa: inna } } }); await S.Z.idz(1000); assert.equal(A.co(), 'ZBUDOWANA W TAMTEJ', 'gdy w tamtej jest coś ręki, okno idzie do niej');
});

test('PO7. krok wstecz w układzie, sprzed chwili, w której praca poszła do domu: nazwa rzeczy wraca, więc drugie urządzenie dalej ją widzi', async () => {
  const { S, A, T } = await para(); A.przesun(); A.pisz({ co: 'ZBUDOWANE' }); A.zostaw(D('a')); await S.Z.idz(50); A.cofnij(); await S.Z.idz(600); assert.equal(A.st().zywaDom, D('a')); T.okno('w1'); await S.Z.idz(600); assert.deepEqual([A.co(), T.co(), A.ladowan], ['ZBUDOWANE', 'ZBUDOWANE', 1]);
});

test('PO8. przeglądarka, która raz nie oddała zapisu, jest pytana drugi raz; gdy milczy dalej, nowe okno i tak zapisuje, a dawna praca leży nietknięta i okno mówi to wprost', async () => {
  for (const [ile, slowa] of [[1, []], [9, []]]) { const S = swiat(), u = S.urzadzenie({ zly: ile }), A = S.strona(u); A.okno('w1'); await S.Z.idz(2000); u.zly = 0; A.pisz({ co: 'ZBUDOWANE' }); await S.Z.idz(1000); assert.deepEqual([u.dysk.size, A.log], [1, slowa], 'nowe, ' + ile); }
  const { S, A } = await para(); A.pisz({ co: 'DAWNA' }); await S.Z.idz(600); A.u.zly = 1; const B = S.f5(A); await S.Z.idz(2000); assert.deepEqual([B.co(), B.log], ['DAWNA', []], 'drugi raz oddała'); B.u.zly = 9; const C = S.f5(B); await S.Z.idz(2000); assert.deepEqual([C.co(), C.log], ['PUSTE', ['nie odczytana']]); C.pisz({ co: 'NA POCZĄTKU' }); await S.Z.idz(1000); C.u.zly = 0; assert.equal([...C.u.dysk.values()][0].zapis.stan.co, 'DAWNA'); const E = S.f5(C); await S.Z.idz(1000); assert.equal(E.co(), 'DAWNA');
});

test('PO9. dom milczy, gdy okno czeka na swoją rzecz: okno mówi to raz, nie wczytuje się w kółko, a gdy dom wróci, pokazuje rzecz, nie pusty początek', async () => {
  const S = swiat(), A = S.strona(S.urzadzenie()); S.poloz(D('a'), DWIE.b); S.dom = 'milczy'; A.okno('w1', { zywaDom: D('a') }); await S.Z.idz(1000); for (let i = 0; i < 20; i++) { A.przesun(); await S.Z.idz(300); } assert.deepEqual([A.co(), A.log, A.ladowan], ['PUSTE', ['dom nie oddał'], 1]); S.dom = null; const B = S.f5(A); await S.Z.idz(1000); assert.equal(B.co(), 'D2 WYBRANA');
});

test('PO11. narzędzie, które czyta cudze sceny, czeka na listę prac, a ręka wybiera w tym czasie inną albo prosi o nową: zostaje przy tym, co wybrała', async () => {
  for (const kiedy of [0, 1, 3, 6, 12, 40]) for (const co of ['wybiera', 'nowa']) { const S = swiat(), u = S.urzadzenie(), A = S.strona(u), B = S.strona(S.urzadzenie(), { siec: 5 }), o = { gosc: 'spacer', url: '/gosc/spacer', opis: { czyta: ['mapa/1'] } }; S.format = 'mapa/1'; S.poloz(D('a'), DWIE.a); S.poloz(D('b'), DWIE.b); A.okno('w1', {}, o); await S.Z.idz(600); assert.equal(A.co(), 'D1 STARA', 'samo staje na scenie z domu');
    A.L.wins.w1.st = {}; S.uklad = JSON.stringify(A.L.wins); A.baza = B.baza = S.uklad; B.L.wins = JSON.parse(S.uklad); B.okno('w1', {}, o); await S.Z.idz(25 + kiedy); if (co === 'wybiera') A.wstaw(null, D('b')); else A.wstaw(null); await S.Z.idz(3000); assert.deepEqual([A.co(), B.co()], co === 'wybiera' ? ['D2 WYBRANA', 'D2 WYBRANA'] : ['PUSTE', 'PUSTE'], co + ' po ' + kiedy + ' ms'); }
});

/* Drugi atak (26 XII, 17:15) na wersję, w której wszystkie urządzenia miały w oknie jedną nazwę: PO12–PO18 to jego znaleziska, każde było u nas złe */
const dwa = async (dalej) => { const { S, A, T } = await para(); T.L.wins = JSON.parse(S.uklad); T.baza = S.uklad; T.okno('w1'); await S.Z.idz(500); A.pisz({ co: 'NA KOMPUTERZE' }); T.pisz({ co: 'NA TELEFONIE' }); await S.Z.idz(1000); return { S, A, T, swoja: T.p().klucz, ...dalej }; };
test('PO12. dopóki praca nie leży w domu, każde urządzenie ma w oknie swoją, także po odświeżeniu; „Nowa praca” na jednym nie opróżnia okna na drugim', async () => {
  const { S, A, T } = await dwa(); assert.deepEqual([A.co(), T.co()], ['NA KOMPUTERZE', 'NA TELEFONIE']); const A2 = S.f5(A), T2 = S.f5(T); await S.Z.idz(1000); assert.deepEqual([A2.co(), T2.co()], ['NA KOMPUTERZE', 'NA TELEFONIE'], 'po odświeżeniu');
  T2.wstaw(null); await S.Z.idz(1000); assert.deepEqual([A2.co(), T2.co(), A2.ladowan], ['NA KOMPUTERZE', 'PUSTE', 1]); const A3 = S.f5(A2); await S.Z.idz(1000); assert.equal(A3.co(), 'NA KOMPUTERZE'); T2.cofnij(); await S.Z.idz(1000); assert.deepEqual([A3.co(), T2.co()], ['NA KOMPUTERZE', 'NA TELEFONIE'], 'i po Ctrl+Z na telefonie');
  const ile = S.zapisow; await S.Z.idz(60000); assert.equal(S.zapisow, ile, 'i cisza');
});
test('PO13. ręka wybiera z listy na telefonie swoją pracę, której komputer nie zna: telefon przy niej zostaje, a komputer przy tym, co zostawił w domu', async () => {
  for (const zamkniety of [false, true]) { const { S, A, T, swoja } = await dwa(); A.zostaw(D('a')); await S.Z.idz(2000); assert.deepEqual([A.co(), T.co()], ['NA KOMPUTERZE', 'NA KOMPUTERZE'], 'co leży w domu, stoi wszędzie'); assert.ok(T.log.some((x) => /leży na liście/.test(x)), 'telefon mówi, gdzie jest jego praca'); if (zamkniety) A.wyjdz();
    T.wstaw(swoja); await S.Z.idz(5000); assert.equal(T.co(), 'NA TELEFONIE'); const A2 = S.f5(A), T2 = S.f5(T); await S.Z.idz(3000); assert.deepEqual([A2.co(), T2.co()], ['NA KOMPUTERZE', 'NA TELEFONIE'], 'zamknięty: ' + zamkniety); }
});
test('PO14. okno „Gra” po innej grze wraca do pracy z domu, także na urządzeniu, które jej nie zostawiało', async () => {
  const S = swiat(), B = S.strona(S.urzadzenie()), A = S.strona(S.urzadzenie()), gra = (g) => ({ type: 'gra', gosc: g, zyje: true, url: '/gosc/' + g }); B.okno('w1', {}, gra('tor')); await S.Z.idz(400); B.pisz({ co: 'MÓJ TOR' }); B.zostaw(D('a')); S.rzeczy.get(D('a')).gosc = 'tor'; await S.Z.idz(1000); A.okno('w1', {}, gra('tor')); await S.Z.idz(600); assert.equal(A.co(), 'MÓJ TOR');
  A.okno('w1', {}, gra('inna')); await S.Z.idz(600); assert.equal(A.co(), 'PUSTE'); A.okno('w1', {}, gra('tor')); await S.Z.idz(600); assert.equal(A.co(), 'MÓJ TOR'); const C = S.strona(S.urzadzenie()); await S.Z.idz(300); C.okno('w1', {}, gra('inna')); await S.Z.idz(600); C.okno('w1', {}, gra('tor')); await S.Z.idz(600); assert.equal(C.co(), 'MÓJ TOR', 'i na trzecim, które nigdy jej nie widziało');
});
test('PO15. druga karta idzie za wyborem rzeczy z domu, także gdy stoi w niej kopia zbudowana na tej rzeczy', async () => {
  const S = swiat(), u = S.urzadzenie(), A = S.strona(u), B = S.strona(u); S.poloz(D('a'), { 4: { co: 'CUDZA w4', rzeczy: [], czas: 0 } }); A.okno('w1'); await S.Z.idz(300); B.L.wins = JSON.parse(S.uklad); B.okno('w1'); await S.Z.idz(300); A.pisz({ co: 'MOJE NA CUDZEJ' }); for (const K of [A, B]) K.p().zrodlo = { id: D('a'), wersja: 4, nazwa: 'rzecz a' }; await S.Z.idz(500);
  A.wstaw(null, D('a')); await S.Z.idz(2000); assert.deepEqual([A.co(), B.co()], ['CUDZA w4', 'CUDZA w4']);
});
test('PO16. spóźniony zapis pracy, której okno już nie pokazuje, nie przestawia okna nikomu', async () => {
  const { S, A, T } = await dwa(); T.zostaw(D('b')); await S.Z.idz(1500); assert.deepEqual([A.co(), T.co()], ['NA TELEFONIE', 'NA TELEFONIE']); const stara = [...A.ZYWE.values()].find((p) => p.d.stan.co === 'NA KOMPUTERZE'); assert.ok(stara); stara.dom = { id: D('a'), w: 1, baza: stara.d.stan, reka: stara.d.stan, wzieto: {}, doszly: [] }; const uklad = S.uklad;
  A.W.zywaDomZapamietaj(stara); await S.Z.idz(2000); assert.deepEqual([A.co(), T.co(), S.uklad], ['NA TELEFONIE', 'NA TELEFONIE', uklad]);
});
test('PO17. jedna rzecz z domu ma w przeglądarce jeden zapis: także otwarta z Warsztatu i także zanim przyszła lista prac', async () => {
  for (const jak of ['warsztat', 'lista']) { const S = swiat(), A = S.strona(S.urzadzenie()); A.okno('w1', {}, { gosc: 'edytor', url: '/gosc/edytor' }); await S.Z.idz(300); A.pisz({ co: 'WYSŁANE' }); A.zostaw(D('a')); S.rzeczy.get(D('a')).gosc = 'edytor'; A.p().format = S.format = 'mapa/1'; await S.Z.idz(600); A.pisz({ co: 'WYSŁANE + BEZ SIECI' }); await S.Z.idz(600); S.lista = jak === 'lista' ? 'jeszcze nie' : null;
    const B = S.f5(A); if (jak === 'warsztat') B.okno('w2', { praca: { id: D('a'), wersja: 1, gosc: 'edytor', moja: true } }, { gosc: 'edytor', url: '/gosc/edytor' }); else B.okno('w2', { zywaDom: D('a') }, { gosc: 'narz', opis: { czyta: ['mapa/1'] } }); await S.Z.idz(2000); assert.equal(B.co('w2'), 'WYSŁANE + BEZ SIECI', jak); assert.equal([...B.u.dysk.values()].filter((z) => z.dom).length, 1, jak); }
});
test('PO18. przeglądarka bez miejsca na pamięć okien dalej nie zabiera okna nikomu: po odświeżeniu zaczyna swoje, a dawna praca leży na liście', async () => {
  const { S, A, T } = await dwa(); T.u.bezPamieci = true; A.wstaw(null); await S.Z.idz(1000); assert.deepEqual([A.co(), T.co()], ['PUSTE', 'NA TELEFONIE']); const T2 = S.f5(T); await S.Z.idz(1000); assert.deepEqual(T2.bledy, []); assert.ok([...T2.u.dysk.values()].some((z) => z.zapis.stan.co === 'NA TELEFONIE'));
});

/* Trzeci atak (26 XII, 18:02), tym razem przed wydaniem: PO19–PO25 */
const GRA = (g) => ({ type: 'gra', gosc: g, url: '/gosc/' + g });
test('PO19. okno „Gra”: „Nowa praca” i wybór z listy należą do gry, która tu gra, choć ktoś otworzył w tym oknie inną', async () => {
  for (const powrot of [true, false]) for (const gdzie of ['telefon', 'druga karta']) { const S = swiat(), u = S.urzadzenie(), A = S.strona(u), T = S.strona(gdzie === 'telefon' ? S.urzadzenie() : u); A.okno('w1', {}, GRA('tor')); await S.Z.idz(500); A.pisz({ co: 'TOR A' }); await S.Z.idz(500); A.zostaw(D('a')); S.rzeczy.get(D('a')).gosc = 'tor'; await S.Z.idz(1500);
    T.okno('w1', {}, GRA('tor')); await S.Z.idz(800); T.okno('w1', {}, GRA('inna')); await S.Z.idz(800); if (powrot) { T.okno('w1', {}, GRA('tor')); await S.Z.idz(800); } await S.Z.idz(600000); A.wstaw(null); await S.Z.idz(1500); assert.equal(A.co(), 'PUSTE', gdzie + powrot); A.pisz({ co: 'NOWY TOR' }); await S.Z.idz(3000); const B = S.f5(A); await S.Z.idz(2000); assert.equal(B.co(), 'NOWY TOR', gdzie + powrot); }
  const S = swiat(), A = S.strona(S.urzadzenie()), T = S.strona(S.urzadzenie()); A.okno('w1', {}, GRA('tor')); await S.Z.idz(500); A.pisz({ co: 'TOR 1' }); await S.Z.idz(800); const k1 = A.p().klucz; A.wstaw(null); await S.Z.idz(800); A.pisz({ co: 'TOR 2' }); await S.Z.idz(800); T.okno('w1', {}, GRA('inna')); await S.Z.idz(1500); A.wstaw(k1); await S.Z.idz(1500); assert.equal(A.co(), 'TOR 1', 'z listy');
});
test('PO20. okno „Gra”: tor zostawiony w Jaskini nie staje w innej grze, a po powrocie do toru stoi na obu urządzeniach', async () => {
  const S = swiat(), A = S.strona(S.urzadzenie()), T = S.strona(S.urzadzenie()); A.okno('w1', {}, GRA('tor')); await S.Z.idz(500); A.pisz({ co: 'TOR 1' }); await S.Z.idz(800); T.okno('w1', {}, GRA('inna')); await S.Z.idz(1500); T.pisz({ co: 'W INNEJ' }); await S.Z.idz(800); A.zostaw(D('a')); S.rzeczy.get(D('a')).gosc = 'tor'; await S.Z.idz(2500);
  const T2 = S.f5(T); await S.Z.idz(2000); assert.deepEqual([T2.co(), T2.bledy], ['W INNEJ', []]); T2.okno('w1', {}, GRA('tor')); await S.Z.idz(1500); assert.equal(T2.co(), 'TOR 1'); const A2 = S.f5(A); await S.Z.idz(1500); assert.equal(A2.co(), 'TOR 1');
});
test('PO21. przeglądarka, która nic nie pamięta, i dwie karty otwarte pierwszy raz w tej samej chwili: dalej jedno okno to jedna praca', async () => {
  const odmowa = { getItem() { throw new Error('zakaz'); }, setItem() { throw new Error('zakaz'); } }; { const S = swiat(), u = S.urzadzenie(), A = S.strona(u, { ls: odmowa }), B = S.strona(u, { ls: odmowa }); A.okno('w1'); await S.Z.idz(400); B.L.wins = JSON.parse(S.uklad); B.okno('w1'); await S.Z.idz(600); A.pisz({ co: 'ZBUDOWANE W A' }); await S.Z.idz(1500); const l = [S.f5(A), S.f5(B)]; await S.Z.idz(2000); assert.deepEqual(l.map((K) => K.co()), ['ZBUDOWANE W A', 'ZBUDOWANE W A']); }
  const S = swiat(), u = S.urzadzenie(); let pierwsza = true; const B = S.strona(u), A = S.strona(u, { ls: { getItem: (k) => { const z = u.ls.getItem(k); if (k === 'jaskinia:przegladarka' && pierwsza) { pierwsza = false; return null; } return z; }, setItem: u.ls.setItem } }); u.ls.setItem('jaskinia:przegladarka', 'bbbb'); A.okno('w1'); B.okno('w1'); await S.Z.idz(1500); assert.equal(A.p().klucz.slice(0, 7), B.p().klucz.slice(0, 7), 'jeden znak'); assert.equal(A.p().klucz, B.p().klucz);
});
test('PO22. okno „Przyrząd”: gdy telefon zmienił w nim stronę, komputer w nowej nie pokazuje pracy z poprzedniej', async () => {
  for (const [a, b] of [[{ type: 'przyrzad', gosc: null, url: 'https://gry.test/a/' }, { type: 'przyrzad', gosc: null, url: 'https://inne.test/b/' }], [{ type: 'przyrzad', gosc: 'x', url: '/gosc/x' }, { type: 'przyrzad', gosc: 'y', url: '/gosc/y' }]]) { const S = swiat(), A = S.strona(S.urzadzenie()), T = S.strona(S.urzadzenie()); A.okno('w1', { url: a.url }, a); await S.Z.idz(500); A.pisz({ co: 'PRACA A' }); await S.Z.idz(800); T.L.wins = JSON.parse(S.uklad); T.baza = S.uklad; T.okno('w1', {}, a); await S.Z.idz(500);
    T.L.wins.w1 = { type: 'przyrzad', st: { url: b.url } }; T.okno('w1', {}, b); T.W.commit('inna strona', () => { T.L.wins.w1.x = 1; }); await S.Z.idz(800); T.pisz({ co: 'PRACA B NA TELEFONIE' }); await S.Z.idz(800); A.okno('w1', {}, b); await S.Z.idz(800); assert.deepEqual([A.co(), A.bledy], ['PUSTE', []]); }
});
test('PO23. rzecz z domu wybrana przez pomyłkę i Ctrl+Z: każde urządzenie wraca do tego, co miało w oknie, także to, które w tym czasie leżało zamknięte', async () => {
  for (const tel of ['otwarty', 'zamknięty przy cofnięciu', 'odświeżony']) { const { S, A, T } = await dwa(); S.poloz(D('b'), { 1: { co: 'RZECZ B', rzeczy: [], czas: 0 } }); S.poloz(D('c'), { 1: { co: 'RZECZ C', rzeczy: [], czas: 0 } }); A.wstaw(null, D('c')); await S.Z.idz(2000); A.wstaw(null, D('b')); await S.Z.idz(2000); assert.deepEqual([A.co(), T.co()], ['RZECZ B', 'RZECZ B']);
    let K = T; if (tel === 'zamknięty przy cofnięciu') { T.wyjdz(); } A.cofnij(); await S.Z.idz(500); A.cofnij(); await S.Z.idz(2000); if (tel !== 'otwarty') { K = S.strona(T.u); K.sama = true; K.L.wins = JSON.parse(S.uklad); K.okno('w1'); await S.Z.idz(2000); } assert.deepEqual([A.co(), K.co()], ['NA KOMPUTERZE', 'NA TELEFONIE'], tel); A.ponow(); await S.Z.idz(2000); A.ponow(); await S.Z.idz(2000); assert.deepEqual([A.co(), K.co()], ['RZECZ B', 'RZECZ B'], 'ponowienie: ' + tel); }
});
test('PO24. dymek o pracy, która ustąpiła rzeczy z domu, mówi prawdę: raz, tylko gdy rzecz naprawdę stoi, tylko o pracy, którą to okno umie otworzyć, i dopiero gdy ktoś patrzy', async () => {
  const ile = (K) => K.log.filter((x) => /leży na liście/.test(x)).length; { const { S, A, T } = await dwa(); T.u.bezPamieci = true; A.zostaw(D('a')); await S.Z.idz(2000); let t = T, n = ile(t); for (let i = 0; i < 3; i++) { t = S.f5(t); await S.Z.idz(2000); n += ile(t); } assert.ok(n <= 1, 'bez miejsca na pamięć okien nie powtarza się po każdym odświeżeniu: ' + n); }
  { const { S, A, T } = await dwa(); S.dom = 'milczy'; A.zostaw(D('a')); await S.Z.idz(2500); assert.equal(ile(T), 0, 'dom milczy, więc nic tu jeszcze nie stoi'); S.dom = null; const T2 = S.f5(T); await S.Z.idz(2500); assert.deepEqual([T2.co(), ile(T2)], ['NA KOMPUTERZE', 1]); }
  { const { S, A, T } = await dwa(); T.u.ekran.hidden = true; A.zostaw(D('a')); await S.Z.idz(60000); assert.deepEqual([T.co(), ile(T)], ['NA KOMPUTERZE', 0], 'telefon w kieszeni'); T.u.ekran.wlacz(); await S.Z.idz(100); assert.equal(ile(T), 1, 'a mówi, gdy ktoś go weźmie do ręki'); }
});
test('PO25. kopia okna na tym samym urządzeniu pokazuje to, co było widać w oryginale, choć w układzie stoi nazwa z drugiego urządzenia', async () => {
  const { S, A, T } = await dwa(); T.wstaw(null); await S.Z.idz(1500); assert.equal(A.co(), 'NA KOMPUTERZE'); A.L.wins.w9 = { type: 'g-narz', st: klon(A.st()) }; A.W.zywaKopieOkien({ w1: 'w9' }); A.okno('w9'); await S.Z.idz(1000); assert.equal(A.co('w9'), 'NA KOMPUTERZE');
});

/* Czwarte spojrzenie (18:22): PO26–PO28 */
test('PO26. Ctrl+Z po „Nowej pracy” oddaje tamtą także wtedy, gdy obok stoi druga karta albo telefon', async () => {
  for (const [druga, tel, wczesniej] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [1, 1, 1]]) { const S = swiat(), u = S.urzadzenie(), A = S.strona(u), B = druga ? S.strona(u) : null, T = tel ? S.strona(S.urzadzenie()) : null; for (const X of [B, T]) if (X) X.sama = true; A.okno('w1'); await S.Z.idz(900); A.pisz({ co: 'KOMPUTER' }); if (T) T.pisz({ co: 'TELEFON' }); await S.Z.idz(1500); if (wczesniej) { T.wstaw(null); await S.Z.idz(2000); }
    A.wstaw(null); await S.Z.idz(2000); A.pisz({ co: 'NOWA' }); await S.Z.idz(1500); assert.equal(A.cofnij(), true, 'jest co cofnąć: ' + [druga, tel, wczesniej]); await S.Z.idz(2000); assert.equal(A.co(), 'KOMPUTER'); if (B) assert.equal(B.co(), 'KOMPUTER', 'i w drugiej karcie'); }
});
test('PO27. gdy to samo okno ruszono w dwóch miejscach, zostaje późniejszy wybór pracy, a miejsce okna i reszta są swoje', () => {
  const w = (st, x = {}) => JSON.stringify({ type: 'gra', st, ...x }), scal = (b, o, d) => JSON.parse(mergeWins({ w: b }, { w: o }, { w: d }).out.w), b = { zywaGra: 'tor', zywa: 'p-stara', nr: 100 };
  { const r = scal(w(b, { x: 1 }), w(b, { x: 2 }), w({ zywaGra: 'tor', zywa: 'p-nowa', nr: 900 }, { x: 1 })); assert.deepEqual([r.x, r.st.zywa, r.st.nr], [2, 'p-nowa', 900], 'telefon po godzinie przesunął okno, a na komputerze stoi nowsza praca'); }
  { const r = scal(w(b), w({ zywaGra: 'inna', nr: 500, zyweGier: { tor: 'p-dom' }, rzeczyGier: { tor: D('a') } }), w({ zywaGra: 'tor', zywa: 'p-wlasna', nr: 900 })); assert.deepEqual([r.st.zywaGra, r.st.zywa, r.st.zywaDom], ['tor', 'p-wlasna', undefined], 'późniejsza własna praca nie dostaje rzeczy z domu z wcześniejszego wyboru'); }
  { const r = scal(w({ ...b, stan: 'klocek' }, { x: 1 }), w({ ...b, stan: 'klocek 2' }, { x: 2 }), w({ zywaGra: 'tor', zywaDom: D('b'), nr: 900 }, { x: 1 })); assert.deepEqual([r.x, r.st.zywaDom, r.st.stan], [2, D('b'), undefined], 'dawny stan odchodzi razem z dawną pracą'); }
  { const r = scal(w({ ...b, nr: 100 }, { pin: null }), w({ ...b }, { pin: 'Coopege' }), w({ zywaGra: 'tor', zywaDom: D('c'), nr: 900 }, { pin: null })); assert.deepEqual([r.pin, r.st.zywaDom], ['Coopege', D('c')], 'przypięcie gry na telefonie nie cofa wyboru z komputera'); }
  { const o = JSON.stringify({ type: 'g-n', st: { zywa: 'p-a', nr: 5 }, x: 1 }), d = JSON.stringify({ type: 'g-n', st: { nr: 5, zywa: 'p-a' }, x: 1 }), p = JSON.stringify({ type: 'g-n', st: { zywa: 'p-0' }, x: 1 }); assert.equal(mergeWins({ w: p }, { w: o }, { w: d }).out.w, d, 'inna kolejność słów to nie zmiana'); }
  { const o = JSON.stringify({ type: 'przyrzad', st: { url: '/gosc/a', gosc: { id: 'a' }, zywa: 'p-a', nr: 5 } }), d = JSON.stringify({ type: 'przyrzad', st: { url: '/gosc/b', gosc: { id: 'b' }, zywa: 'p-b', nr: 9 } }), p = JSON.stringify({ type: 'przyrzad', st: { url: '/gosc/0' } }); assert.equal(mergeWins({ w: p }, { w: o }, { w: d }).out.w, o, 'dwa różne narzędzia w oknie: okno jest całością, praca jednego nie trafia do drugiego'); }
});
test('PO28. telefon z zegarem pięć minut do przodu: „Nowa praca” po cofniętej „Nowej pracy” dalej jest nowa', async () => {
  const { S, A, T } = await dwa(); T.st().nr = 0; T.W.commit('wybór z przyszłości', () => { T.st().nr = 1.8e12 + S.Z.t + 300000; T.st().zywa = T.p().klucz; }); await S.Z.idz(1500); A.wstaw(null); await S.Z.idz(1500); A.pisz({ co: 'COFNIĘTA' }); await S.Z.idz(1000); A.cofnij(); await S.Z.idz(1500); assert.equal(A.co(), 'NA KOMPUTERZE'); A.wstaw(null); await S.Z.idz(1500); assert.equal(A.co(), 'PUSTE');
});

test('PO29. „Nowa praca” jest nowa także wtedy, gdy ręka od razu przesunęła okno i odświeżyła stronę, zanim praca dostała nazwę; druga karta idzie za nią, a telefon zostaje przy swojej', async () => {
  for (const po of PO29_PO) assert.deepEqual(await nowaPrzedNazwa(po), ['PUSTE', 'PUSTE', 'TELEFON', undefined], po + ' ms po kliknięciu');
});
const PO29_PO = [1, 4, 9, 15, 25, 40, 70, 120]; /* narzędzie czyta cudze sceny, więc okno bez nazwy i bez znaku „nowa” staje na najnowszej z domu */
export async function nowaPrzedNazwa(po, kod = KOD) {
  const S = swiat(), u = S.urzadzenie(), jak = { dyskMs: 12, domMs: 60, ramkaMs: 20, kod }; S.format = 'mapa/1'; S.opis = { czyta: ['mapa/1'] }; S.poloz(D('z'), { 1: { co: 'SCENA Z EDYTORA', rzeczy: [], czas: 0 } }, 'edytor'); let A = S.strona(u, jak); const B = S.strona(u, jak), T = S.strona(S.urzadzenie(), jak); for (const X of [A, B, T]) X.sama = true;
  A.okno('w1'); await S.Z.idz(900); A.wstaw(null); await S.Z.idz(900); A.pisz({ co: 'KOMPUTER' }); T.wstaw(null); await S.Z.idz(900); T.pisz({ co: 'TELEFON' }); await S.Z.idz(1500); A.wstaw(null); await S.Z.idz(po); A.przesun(); await S.Z.idz(1); A = S.f5(A); A.sama = true; await S.Z.idz(3000); return [A.co(), B.co(), T.co(), A.st().nowaPraca];
}

test('PO30. „Zostaw w Jaskini”, a zaraz potem inny wybór: odpowiedź domu, która przyszła w trakcie, nie zabiera okna z powrotem', async () => {
  for (const typ of [{}, { type: 'przyrzad' }, { type: 'gra' }]) for (const inna of [false, true]) for (const ms of [50, 200, 350, 600]) { // narzędzie wczytuje się 400 ms, jak w przeglądarce
    const S = swiat(), A = S.strona(S.urzadzenie(), { ramkaMs: 400 }), T = S.strona(S.urzadzenie(), { ramkaMs: 400 }); T.sama = true; S.poloz(D('c'), { 1: { co: 'RZECZ C', rzeczy: [], czas: 0 } }); A.okno('w1', {}, typ); await S.Z.idz(2500); if (typ.type) { T.okno('w1', {}, typ); await S.Z.idz(2500); }
    A.pisz({ co: 'KOMPUTER' }); T.pisz({ co: 'TELEFON' }); await S.Z.idz(1500); const p = A.p(); A.wstaw(null, inna ? D('c') : null); await S.Z.idz(ms); S.poloz(D('a'), { 1: JSON.parse(JSON.stringify(p.d.stan)) }); p.dom = { id: D('a'), w: 1, baza: p.d.stan, reka: p.d.stan, nazwa: 'W', wzieto: {}, doszly: [] }; A.W.zywaDomZapamietaj(p, true); await S.Z.idz(4000); if (typ.type) { T.okno('w1', {}, typ); await S.Z.idz(2500); }
    assert.deepEqual([A.co(), T.co(), JSON.parse(S.uklad).w1.st.nowaPraca], inna ? ['RZECZ C', 'RZECZ C', undefined] : ['PUSTE', 'TELEFON', undefined], JSON.stringify([typ, inna, ms]));
  }
});

/* Losowe życie jednego okna: komputer w dwóch kartach i telefon. Jedna ręka buduje, prosi o nową pracę, wybiera z listy, zostawia w domu, przesuwa okno, cofa i odświeża stronę, a między tym mija
   od zera do dwóch sekund, więc karty bywają w połowie wczytywania. Zegar narzędzia tyka sam. Po uspokojeniu musi się zgadzać:
   ta sama treść układu wszędzie; gdy układ nazywa rzecz z domu, wszyscy na nią patrzą; dwie karty jednej przeglądarki pokazują tę samą pracę; na każdym urządzeniu stoi to, co ręka wybrała albo
   zbudowała tam ostatnio, chyba że potem ktoś położył w tym oknie rzecz z domu; nic nie zginęło z listy prac; żadna praca nie dostała rzeczy z innej; i jest cisza: nikt nie zapisuje układu ani nie
   wczytuje okna od nowa. Do 26 XII, 17:30 próba pytała tylko, czy okno zgadza się z układem, więc nie widziała, że układ przestawiła maszyna, a nie ręka (druga linia, znalezisko 1).
   Po Ctrl+Z strona, na której cofnięto, ma pokazać to, co stało w niej przed cofniętym wyborem.
   Co piąty dzień oknem jest „Przyrząd”, a co piąty „Gra”, w której ręka zagląda do innej gry i wraca: te okna nie chodzą za układem same, więc po każdym odcinku odświeżają się wszystkie strony */
export async function zycie(ziarno, { krokow = 45, kody = [KOD, KOD, KOD], slad = null } = {}) {
  let a = (ziarno * 2654435761) >>> 0; const los = () => { a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }, ile = (n) => Math.floor(los() * n), z = (l) => l[ile(l.length)];
  const S = swiat(), komp = S.urzadzenie(), tel = S.urzadzenie(); S.slad = slad; if (ziarno % 3 === 0) { S.format = 'mapa/1'; S.opis = { czyta: ['mapa/1'] }; S.poloz(D('z'), { 1: { co: 'SCENA Z EDYTORA', rzeczy: [], czas: 0 } }, 'edytor'); } /* co trzeci dzień narzędzie czyta cudze sceny i samo staje na najnowszej */ const jak = () => ({ dyskMs: 1 + ile(20), domMs: 10 + ile(200), siec: 40 + ile(400), ramkaMs: 5 + ile(120) });
  const karty = [S.strona(komp, { ...jak(), kod: kody[0] }), S.strona(komp, { ...jak(), kod: kody[1] }), S.strona(tel, { ...jak(), kod: kody[2] })]; karty.forEach((K, i) => { K.sama = true; K.imie = i; }); const typ = ziarno % 5 === 0 ? { type: 'przyrzad' } : ziarno % 5 === 1 ? { type: 'gra' } : {}; karty[0].okno('w1', {}, typ); karty[0].W.commit('nowe okno', () => { karty[0].L.wins.w1.x = 0; });
  const zapis = (co) => { if (slad) slad.push(S.Z.t + ' ' + co); }, tok = (stan) => new Set((stan.rzeczy || []).map((x) => x.id)), rodzic = new Map(), wezel = (x) => { let y = x; while (rodzic.has(y)) y = rodzic.get(y); return y; }, zwiaz = (x, y) => { const [p, q] = [wezel(x), wezel(y)]; if (p !== q) rodzic.set(p, q); }, skad = new Map(); let nr = 0, rz = 0; const akty = [];
  const spis = (K) => [...new Map([...[...K.u.dysk.values()].map((r) => [r.klucz, { klucz: r.klucz, dom: r.dom, stan: r.zapis.stan }]), ...[...K.ZYWE.values()].map((p) => [p.klucz, { klucz: p.klucz, dom: p.dom, stan: p.d.stan }])]).values()];
  const akt = (K, co, x = {}) => akty.push({ t: S.Z.t, u: K.u, K, co, ...x }), moja = (K, tokeny, nowa = false) => akt(K, 'moja', { tokeny, nowa });
  const widac = () => ({ t: S.Z.t, co: karty.map((X) => ({ klucz: (X.p() || {}).klucz, stoi: !!X.p() && !X.LIVE.get('w1').laduje && !X.p().bezZapisu })) });
  for (let i = 0; i < krokow; i++) {
    for (const X of karty) X.widac = widac; const j = ile(3), K = karty[j], e = K.LIVE.get('w1'), p = K.p(), wolne = !!(e && p && !e.laduje && !e.odNowa && e.zywa === p.klucz && (e.zywaNr || 0) === (K.st().nr || 0) && (!K.st().zywaDom || K.st().zywaDom === (p.dom || {}).id) && !p.bezZapisu), co = los();
    if (co < 0.12) { zapis(j + ' F5'); karty[j] = S.f5(K); }
    else if (co < 0.24) { zapis(j + ' przesuwa'); if (K.L.wins.w1) { akt(K, 'przesuwa'); K.przesun(); } }
    else if (co < 0.34) { zapis(j + ' tyka'); if (p && !e.laduje) K.tyk(); }
    else if (co < 0.36) { if (S.Z.t - (K.u.zlyT ?? -9999) > 1000) { zapis(j + ' przeglądarka raz nie odda zapisu'); K.u.zly = 1; } }
    else if (!wolne) zapis(j + ' okno się wczytuje');
    else if (typ.type === 'gra' && co < 0.42) { zapis(j + ' inna gra i powrót'); akt(K, 'gra'); await S.Z.idz(1500); K.okno('w1', {}, typ); await S.Z.idz(900); const p0 = K.p(), dom0 = K.st().zywaDom || null; K.okno('w1', {}, GRA('inna')); await S.Z.idz(900); K.okno('w1', {}, typ); await S.Z.idz(900); const po = K.p(); if (po && p0 && (K.st().zywaDom || null) === dom0) assert.equal((po.dom || {}).id || po.klucz, (p0.dom || {}).id || p0.klucz, 'ziarno ' + ziarno + ', krok ' + i + ': po innej grze okno nie wróciło do tego, co w nim stało'); }
    else if (co < 0.62) { const id = 't' + ++nr; K.pisz({ rzeczy: [...p.d.stan.rzeczy, { id }] }); skad.set(id, K.u.nr + p.klucz); akt(K, 'moja', { tokeny: tok(p.d.stan), buduje: true }); zapis(j + ' buduje ' + id + ' w ' + p.klucz); }
    else if (co < 0.72) { moja(K, new Set(), true); K.wstaw(null); zapis(j + ' nowa praca'); }
    else if (co < 0.82) { const domowe = [...S.rzeczy.keys()], swoje = spis(K).filter((x) => x.klucz !== p.klucz && !x.dom); if (los() < 0.5 && domowe.length) { const id = z(domowe), r = spis(K).find((x) => x.dom && x.dom.id === id); akt(K, 'dom', { id }); K.wstaw(r ? r.klucz : null, id); zapis(j + ' wybiera z domu ' + id[0]); } else if (swoje.length) { const x = z(swoje); moja(K, tok(x.stan)); K.wstaw(x.klucz); zapis(j + ' wybiera swoją ' + x.klucz); } }
    else if (co < 0.9) { if (!p.dom && rz < 20 && !karty.some((X) => X.u === K.u && (X.ZYWE.get(p.klucz) || {}).dom)) { // jedna ręka nie zostawia tej samej pracy z dwóch kart naraz
      const id = D('abcdefghijklmnopqrstuvwxyz'[rz++]); zwiaz(K.u.nr + p.klucz, id); akt(K, 'dom', { id }); K.zostaw(id); zapis(j + ' zostawia w domu ' + id[0]); } }
    else { const przed = K.st().nr || 0, dom0 = K.st().zywaDom || null, w = los() < 0.6 ? K.cofnij() : K.ponow(); zapis(j + ' cofa albo ponawia: ' + w); if (w && K.L.wins.w1 && ((K.st().nr || 0) !== przed || (K.st().zywaDom || null) !== dom0)) akt(K, 'cofa', { oczek: K.oczek, j }); if (!K.L.wins.w1) { K.ponow(); } }
    await S.Z.idz(z([1, 1, 3, 10, 30, 80, 200, 600, 2000]));
    if (i % 9 < 8 && i < krokow - 1) continue;
    await S.Z.idz(9000); if (typ.type) for (let r = 0; r < 6; r++) { const q = r % 3; karty[q] = S.f5(karty[q]); await S.Z.idz(3000); } zapis('--- spokój'); const bezZnaku = (X) => JSON.stringify(X.L.wins, (k, v) => (k === 'nowaPraca' ? undefined : v)), u0 = bezZnaku(karty[0]), st = karty[0].st(), dom = st.zywaDom || null, gdzie = () => 'ziarno ' + ziarno + ', krok ' + i;
    // co ma stać w oknie na tym urządzeniu: ostatni wybór ręki tutaj, chyba że później położono w nim rzecz z domu i układ ją nazwał, gdy wszystko ucichło. Dwa wybory z dwóch stron
    // w tej samej chwili nie mówią, który był ostatni; samo przesunięcie okna albo klocek po drugiej stronie niczego nie usprawiedliwia (mergeWins w 15-store.js łączy pracę i miejsce okna osobno)
    const domowy = akty.findLast((x) => x.co === 'dom'); if (domowy && dom === domowy.id) domowy.stoi = true;
    const wybor = (u) => { const o = akty.findLast((x) => x.co === 'cofa' || x.co === 'dom' || (x.co === 'moja' && x.u === u)); return o && !(o.co === 'dom' && !o.stoi) /* stała tam krócej niż do ciszy: kto zdążył ją zobaczyć, ten ją ma */ && !akty.some((x) => x.K !== o.K && x.co !== 'przesuwa' && !x.buduje && Math.abs(o.t - x.t) < 4000) ? o : null; };
    for (const [n, X] of karty.entries()) {
      const q = X.p(), mam = q && tok(q.d.stan); assert.equal(bezZnaku(X), u0, gdzie() + ': układ różny w karcie ' + n); assert.ok(q, gdzie() + ': karta ' + n + ' nic nie pokazuje ' + X.bledy); assert.deepEqual(X.bledy, [], gdzie());
      if (dom) assert.equal((q.dom || {}).id, dom, gdzie() + ': układ mówi ' + dom[0] + ', a karta ' + n + ' pokazuje co innego'); const o = wybor(X.u);
      if (o && o.co === 'dom') assert.equal((q.dom || {}).id, o.id, gdzie() + ': ręka położyła w oknie ' + o.id[0] + ', a karta ' + n + ' pokazuje co innego');
      if (o && o.co === 'moja') { for (const x of o.tokeny) assert.ok(mam.has(x), gdzie() + ': karta ' + n + ' zgubiła z oczu ' + x); if (o.nowa) assert.equal(mam.size, 0, gdzie() + ': nowa praca nie jest nowa w karcie ' + n); }
      if (q.dom) zwiaz(X.u.nr + q.klucz, q.dom.id);
      const c = akty.at(-1), byl = c && c.co === 'cofa' && c.oczek && (n === c.j || (!typ.type && X.u === c.u)) /* „Gra” i „Przyrząd” w drugiej karcie nie chodzą za układem */ && !akty.some((x) => x !== c && c.t - x.t < 4000) ? c.oczek.co[n] : null; if (byl && byl.stoi) assert.equal(q.klucz, byl.klucz, gdzie() + ': po Ctrl+Z karta ' + n + ' nie pokazuje tego, co stało przed cofniętym wyborem');
    }
    const kart = akty.findLast((x) => x.co !== 'przesuwa' && !x.buduje && (x.u === komp || x.co !== 'moja')), spor = kart && akty.some((x) => x.K !== kart.K && x.co !== 'przesuwa' && !x.buduje && Math.abs(kart.t - x.t) < 4000);
    if (!spor && !karty[0].p().bezZapisu && !karty[1].p().bezZapisu) assert.equal(karty[0].p().klucz, karty[1].p().klucz, gdzie() + ': dwie karty jednej przeglądarki pokazują co innego');
    const bylo = [S.zapisow, ...karty.map((X) => X.ladowan)]; await S.Z.idz(120000); assert.deepEqual([S.zapisow, ...karty.map((X) => X.ladowan)], bylo, gdzie() + ': nie ma ciszy (zapisy układu, wczytania w kartach)');
  }
  for (const K of karty) K.wyjdz(); await S.Z.idz(1000); for (const u of [komp, tel]) for (const r of u.dysk.values()) if (r.dom) zwiaz(u.nr + r.klucz, r.dom.id);
  for (const u of [komp, tel]) for (const r of u.dysk.values()) for (const x of tok(r.zapis.stan)) assert.equal(wezel(skad.get(x)), wezel(u.nr + r.klucz), `ziarno ${ziarno}: ${x} z ${skad.get(x)} stoi w ${u.nr + r.klucz}`);
  for (const [x, w] of skad) { const u = w[0] === '0' ? komp : tel; assert.ok([...u.dysk.values()].some((r) => tok(r.zapis.stan).has(x)), `ziarno ${ziarno}: ${x} zginęło z ${w}`); } return { zapisow: S.zapisow, rzeczy: nr, ladowan: S.ladowan };
}
test('PO10. losowe życie okna: komputer w dwóch kartach i telefon, sto dni', async () => { const jedno = +process.env.ZIARNO || 0; for (let s = jedno || 1; s <= (jedno || 100); s++) { const slad = []; try { await zycie(s, { slad }); } catch (err) { err.message += '\n' + slad.slice(-40).join('\n'); throw err; } } });
