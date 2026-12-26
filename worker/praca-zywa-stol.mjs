// Stół do prób żywej pracy między oknami: prawdziwa strona Jaskini (twarz/jaskinia/52f-zywa-praca.js, część <zywa>) rozmawia z prawdziwą
// stroną narzędzia (wstawki z klocki-goscia.mjs i klocki-praca.mjs, dokładnie te, które dostaje kod w ramce). Wiadomości idą jak w
// przeglądarce: kopią i z opóźnieniem, więc zderzenia są prawdziwe. Używają go praca-zywa-okna.test.mjs i praca-zywa-atak.test.mjs.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as ZS from '../public/praca-zywa.mjs';

// PRACA_PACZKA=<plik>: te same próby na wstawkach wyjętych ze złożonej paczki Workera (wrangler deploy --dry-run --outdir), nie ze źródeł
const { zKlockami } = await import(process.env.PRACA_PACZKA || './klocki-goscia.mjs');

const twarz = readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// Pokój (52h-pokoj.js) bez połączenia: stół sprawdza stronę samą w sobie, a wspólną pracę sprawdza pokoj.test.mjs na prawdziwych połączeniach
export const POKOJ = (() => { const t = readFileSync(new URL('../twarz/jaskinia/52h-pokoj.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = t.indexOf('/* <zywa-pokoj>'), j = t.indexOf('/* </zywa-pokoj> */'); if (i < 0 || j < i) throw new Error('nie ma części zywa-pokoj'); return 'var WebSocket, setInterval = () => 0, guestNow = () => null, guestPath = (u) => !String(u || "").startsWith("https:");\n' + t.slice(i, j) + '\n'; })();
const CZESC = twarz.slice(twarz.indexOf('/* <zywa>'), twarz.indexOf('/* </zywa> */'));
const SCAL = twarz.slice(twarz.indexOf('/* <zywa-scal>'), twarz.indexOf('/* </zywa-scal> */'));
// okno odchodzi tą samą drogą co w Jaskini (52-przyrzady.js), a nie samym wykreśleniem ze spisu: razem z nim odchodzi to, co o nim wiedział panel
const ODEJDZIE = (() => { const t = readFileSync(new URL('../twarz/jaskinia/52-przyrzady.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = t.indexOf('function liveOdejdzie(c, e) {'); if (i < 0) throw new Error('nie ma funkcji liveOdejdzie'); return t.slice(i, t.indexOf('\n}\n', i) + 3); })();
const KLAWISZ = ['zywaKolej(ponow)', 'zywaKlawisz(ponow)', 'zywaPowiedzCofniete(p, r, ponow)'].map((n) => { const i = twarz.indexOf('function ' + n + ' {'); if (i < 0) throw new Error('nie ma funkcji ' + n); return twarz.slice(i, twarz.indexOf('\n}\n', i) + 3); }).join('');
export const WSTAWKI = [...zKlockami('<!doctype html><head></head><body><script>jk.praca({})</script>').matchAll(/<script id="(jaskinia-okno|jaskinia-praca)">([\s\S]*?)<\/script>/g)].map((m) => m[2]);
// Pamięć jednej przeglądarki: karty, które mają wspólny dysk, mają i ją wspólną, a każdy dysk to inne urządzenie z własnym znakiem (zywaZnak). Na tym stole znak jest stały, więc próba umie nazwać pracę tak,
// jak nazwałaby ją ta przeglądarka: swoja('klocki')
const PAMIECI = new WeakMap(); let ktora = 0;
export const pamiecKart = (dysk, znak = 'dom' + (ktora++ % 36).toString(36)) => { if (!PAMIECI.has(dysk)) { const m = new Map([['jaskinia:przegladarka', znak]]); PAMIECI.set(dysk, { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } }); } return PAMIECI.get(dysk); };
export const swoja = (x) => 'p-ostol' + x.padEnd(14, '0');
export const chwila = async (n = 0) => { do await new Promise((r) => setImmediate(r)); while (n-- > 0); }; // n obiegów pętli zdarzeń, nie milisekund: zegar Windows ma 15 ms

// Zegar przesuwa test (J.minelo), wspólnie dla strony Jaskini i wszystkich okien; prawdziwe są tylko obiegi pętli zdarzeń.
export function jaskinia({ zwloka = () => 0, dysk = new Map(), ostatnia = null, dom = new Map() } = {}) {
  let leci = 0; const slowa = [], czas = { ruch: 0 }, Zegar = class extends Date { static now() { return Date.now() + czas.ruch; } }; const L = { wins: {}, focus: null }, LIVE = new Map(), narzedzia = new Map();
  const g = { pendingGuestExport: null, guestMemory: null, liveChanged() {}, miejsceJa: null, localStorage: pamiecKart(dysk, 'stol'), praceCzytaj: async () => [], ZS, Date: Zegar, zywaZamek: () => true, jtoast: (x) => slowa.push(x), restartLive: (e) => slowa.push('od nowa: ' + e.id), ZYWE: new Map(), ZYWA_KLUCZ: /^p-[a-z0-9]{6,24}$/, zywaReka: null, zywaSerce: async () => ZS, LIVE, L, oknoStan: (id) => L.wins[id] || null, persist() {}, arr: (x) => (Array.isArray(x) ? x : []),
    lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), uid: (p) => p + Math.random().toString(36).slice(2), winTitle: (id) => 'okno ' + id, focusWin: (id) => { L.focus = id; S.zywaFokus(id); }, zywaGuziki() {}, zywaGuzik() {}, zywaOstatnia: ostatnia, ramkaReki: null, rekaWOknie: () => true, rekaTu: () => true, rekaNiedawno: (e) => e.reka !== false, H: () => ({ undo: [], redo: [] }), updateUndoUI() {}, postojGra: (e) => !!e.gra, liveName: (e) => e.nazwa || e.id, R: {}, store: { sel: null }, select: (n) => { g.store.sel = n; }, allIds: () => Object.keys(L.wins), hasMiejsce: () => false, rekaPrzyszla: (e) => { if (L.focus === e.id) return false; g.focusWin(e.id); return true; }, zywaPoruszona() {}, zywaRuszone() {}, zywaStanZDomu: async (w) => { const r = dom.get(w.st.zywaDom), c = r && structuredClone(r.cechy); return c ? { gosc: 'g', format: c.format, stan: c.stan, bez: [], samo: [], dom: { id: r.id, w: r.wersja, baza: c.stan, reka: c.stan, nazwa: c.nazwa, wzieto: {}, doszly: [] } } : undefined; }, zywaNiePrzyszla() {}, zywaSluchajDomu() {}, zywaPamietajReke() {}, GOSC_ID: /^[0-9a-z]{26}$/, pracaPelna: async (id) => { await chwila(1); return dom.has(id) ? structuredClone(dom.get(id)) : null; },
    zywaKluczDomu: async (_, id) => ([...g.ZYWE.values()].find((p) => p.dom && p.dom.id === id) || [...dysk.values()].find((z) => z && z.dom && z.dom.id === id) || {}).klucz || null, praceLista: () => [],
    zywaCzytaj: async (k) => { if (dysk.get(k) === 'zepsuty') throw new Error('nie oddaje'); return dysk.has(k) ? structuredClone(dysk.get(k)) : null; }, zywaNieOdczytana: (e, err) => slowa.push(err.message),
    zywaZapisz(p) { clearTimeout(p.tm); p.tm = 0; if (!p.brudna || p.bezZapisu || p.tylkoScena) return; const dw = dysk.get(p.klucz); if (dw && dw.kiedy > p.kiedy) S.zywaScal(p, structuredClone(dw)); p.znak = p.d.znak(); p.zapisaneLaczy = p.laczy; p.kiedy = Math.max(Zegar.now(), p.kiedy + 1); dysk.set(p.klucz, structuredClone(S.zywaRekord(p, p.kiedy))); p.brudna = false; },
    liveTalk(e, m) { const kopia = structuredClone({ jaskinia: 1, ...m }); leci++; e.kolejka = e.kolejka.then(() => chwila(zwloka())).then(() => { leci--; e.daj(kopia); }); } };
  const S = new Function(...Object.keys(g), POKOJ + CZESC + SCAL + KLAWISZ + ODEJDZIE + '\nreturn { liveOdejdzie, zywaCzekaNa, zywaKlawisz, zywaKolej, zywaCalosc, zywaPrzejmijSceny, zywaRekord, zywaUklad, zywaScal, zywaWiadomosc, zywaFokus, zywaCofnij, zywaTeraz, zywaPoPodmianie, zapisz: (p) => zywaZapisz(p), reka: () => zywaReka };')(...Object.values(g));
  // jedno okno: własny świat (vm) z wstawkami domu i kodem autora
  function okno(id, kod, st = {}) {
    L.wins[id] = { st }; const slucha = {}, bledy = [];
    const e = { id, kolejka: Promise.resolve(), gosc: { id: 'g' }, daj: (m) => { if (m.type === 'result' && !m.ok) bledy.push(m.error); (slucha.message || []).forEach((f) => f({ source: parent, data: m })); } };
    let doGory = Promise.resolve();
    const parent = { postMessage: (m) => { const k = structuredClone(m); leci++; doGory = doGory.then(() => chwila(zwloka())).then(() => { leci--; if (k.type === 'blad') bledy.push(k.tekst); if (k.type === 'praca') return void S.zywaWiadomosc(e, k); }); } };
    const w = { parent, addEventListener: (n, f) => (slucha[n] ||= []).push(f), removeEventListener() {}, document: { addEventListener() {}, activeElement: null }, getSelection: () => null, setTimeout, clearTimeout, structuredClone, console, Date: Zegar };
    w.window = w; vm.createContext(w); for (const s of WSTAWKI) vm.runInContext(s, w);
    let precz = () => {}; LIVE.set(id, e); S.liveOdejdzie({ onDispose: (f) => { precz = f; } }, e); narzedzia.set(id, w); w.bledy = bledy;
    // zdarzenie ręki; `w` to, co robi wtedy kod narzędzia. Jak w przeglądarce, na ten czas stoi ono w window.event
    w.zdarzenie = (n, x = {}, wtedy = null) => { w.event = { type: n, ...x }; try { (slucha[n] || []).forEach((f) => f(w.event)); if (wtedy) wtedy(); } finally { w.event = undefined; } };
    w.gotowe = vm.runInContext('(async()=>{' + kod + '})()', w);
    w.zamknij = () => { precz(); delete L.wins[id]; };
    return w;
  }
  const spokoj = async () => { for (let cicho = 0; cicho < 6;) { await chwila(1); cicho = leci ? 0 : cicho + 1; } }; // cisza: nic nie jest w drodze
  // ręka odeszła na tyle milisekund: narzędzie kończy swoją chwilę, a zegar idzie dalej
  const minelo = async (ms) => { await spokoj(); await new Promise((r) => setTimeout(r, 2)); czas.ruch += ms; };
  return { S, L, LIVE, okno, spokoj, minelo, dysk, slowa, ZYWE: g.ZYWE, R: g.R, store: g.store, dotknij: (id) => { L.focus = id; S.zywaFokus(id); } };
}
export const NARZEDZIE = (pocz, nazwa = 'Lampa', opis = '{}') => `window.widzi=[]; window.p = await jk.praca({ nazwa: '${nazwa}', poczatek: ${JSON.stringify(pocz)}, opis: ${opis} }); p.na((s, i) => widzi.push([JSON.parse(JSON.stringify(s)), i]));`;
export const reka = (w, f) => { w.zdarzenie('pointerdown'); f(); w.zdarzenie('pointerup'); };
export const stan = (w) => JSON.parse(JSON.stringify(w.p.stan));
