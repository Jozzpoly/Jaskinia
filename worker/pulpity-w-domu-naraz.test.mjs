// Kilka kart i urządzeń pisze pulpit w tej samej sekundzie (twarz/pulpity-w-domu.mjs, sklej; twarz/stan-w-domu.mjs, `wspolny`).
// Każde odkłada najpierw pulpit, a dopiero potem stan, więc przez chwilę rzecz pulpitu jest nowsza niż stan, który na nią wskazuje. Tu każdą z tych chwil
// układa sprawdzian: `stoj(kto, co)` zatrzymuje jedno wołanie domu, aż je puści. Druga linia, 25 XII: karteczka z drugiego urządzenia znikała wszędzie, bez kopii.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stanWDomu } from '../twarz/stan-w-domu.mjs';
import { pulpityWDomu, scalPodloge, odciskD } from '../twarz/pulpity-w-domu.mjs';

const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x))), napis = (x) => JSON.stringify(x);
const pulpit = (...co) => ({ v: 1, d: { uklad: { v: 1, miejsca: {}, grupy: [], t: 0 }, regula: { v: 1, dodane: Object.fromEntries(co.map((k) => [k, { r: 'notatka', tekst: k }])), tylko: {} } } });
const zakladka = (id, podloga) => ({ id, name: 'Zakładka ' + id, L: { tree: null, wins: {}, podloga } });

// Dom z numerami wersji i historią, jak prawdziwy. `stoj` zatrzymuje jedno wołanie; `dojdzie(praca)` czeka, aż ono tam dojdzie albo aż praca skończy się bez niego
function dom() {
  const d = { rzeczy: new Map(), akt: 100, nr: 0, bramy: new Map() };
  d.stan = () => [...d.rzeczy.values()].find((x) => x.rodzaj === 'stan-jaskini/1');
  d.stoj = (kto, co) => { const b = {}, tu = new Promise((f) => (b.doszlo = f)); b.puszczone = new Promise((f) => (b.pusc = f)); b.dojdzie = (praca) => Promise.race([tu, praca]); d.bramy.set(kto + ' ' + co, b); return b; };
  d.brama = async (kto, co) => { const k = kto + ' ' + co, b = d.bramy.get(k); if (b) { d.bramy.delete(k); b.doszlo(); await b.puszczone; } };
  d.zapisz = (c0) => {
    const c = kopia(c0); let rz = c.rzecz ? d.rzeczy.get(c.rzecz) : c.rodzaj === 'stan-jaskini/1' ? d.stan() : null;
    if (rz && c.wersja !== rz.wersja) return { status: 409, odp: { ok: false, rzecz: rz.id, wersja: rz.wersja } };
    if (!rz) { rz = { id: 'rz' + String(++d.nr).padStart(24, '0'), rodzaj: c.rodzaj, obszar: 'twarzy', historia: new Map() }; d.rzeczy.set(rz.id, rz); }

    const zachowaj = c.rodzaj === 'stan-jaskini/1' && rz.cechy?.kopie !== undefined && !Object.hasOwn(c.cechy, 'kopie');
    rz.wersja = ++d.akt; rz.cechy = zachowaj ? { ...c.cechy, kopie: rz.cechy.kopie } : c.cechy; rz.historia.set(rz.wersja, rz.cechy); return { status: 200, odp: { ok: true, rzecz: rz.id, wersja: rz.wersja } };
  };
  d.pobierz = (adres) => { const u = new URL(adres, 'http://x'), rz = d.rzeczy.get(u.searchParams.get('id')), w = u.pathname.endsWith('/wersja'), c = rz && (w ? rz.historia.get(+u.searchParams.get('akt')) : rz.cechy); return !c ? { status: 404, odp: { ok: false } } : { status: 200, odp: w ? { wersja: { cechy: kopia(c) } } : { rzecz: { id: rz.id, wersja: rz.wersja, cechy: kopia(c) } } }; };
  return d;
}
// scalanie strony, uproszczone do pulpitów (jak mergeStores i mergeSpace w 15-store.js)
const scal = (b, o, t) => { const m = (x) => new Map(((x && x.spaces) || []).map((s) => [s.id, s])), B = m(b), O = m(o), T = m(t); return { ...t, spaces: [...new Set([...T.keys(), ...O.keys()])].map((id) => { const bs = B.get(id), os = O.get(id), ts = T.get(id); if (!os || !ts) return os || ts; const p = scalPodloge(bs && bs.L.podloga, os.L.podloga, ts.L.podloga); return { ...os, L: { ...os.L, podloga: p.v } }; }) }; };
// `pamiec`: to, co karty jednej przeglądarki mają wspólne (stan i wspólny przodek)
function karta(d, kto, pamiec = { stan: { v: 2, spaces: [], saved: [], trash: [], notes: {} }, baza: null }) {
  const k = { kto, pamiec, zegar: 1e6 }; let n = 0;
  const pu = pulpityWDomu({ lokalny: () => kopia({ stan: pamiec.stan, kopie: [] }), baza: () => kopia(pamiec.baza), pamiec: { czytaj: () => null, pisz: () => {} }, obszarDomyslny: async () => 'twarzy',
    czytaj: async () => { await d.brama(kto, 'czyta stan'); const s = d.stan(); return s ? kopia({ id: s.id, wersja: s.wersja, obszar: s.obszar, cechy: s.cechy }) : null; },
    zapisz: async (c) => { const co = c.rodzaj === 'widok/1' ? 'pulpit' : 'stan'; await d.brama(kto, 'pisze ' + co); const w = d.zapisz(c); (k.slad ||= []).push(co + ' ' + w.status); return w; }, pobierz: async (a) => d.pobierz(a) });
  k.s = stanWDomu({ czyje: 'jozz', czytaj: pu.czytaj, zapisz: pu.zapisz, waga: pu.waga, zaplanuj: () => 1, odwolaj: () => {}, nowyOp: () => 'op-' + kto + '-' + ++n, teraz: () => k.zegar, lokalny: () => kopia({ stan: pamiec.stan, kopie: [] }), przodek: () => ({ baza: kopia(pamiec.baza) }),
    // jak domPrzyjmij (55-feedback.js): przodkiem scalenia jest to, co było wspólne przy pytaniu, a odtąd wspólne jest to, co mówi stan w domu
    przyjmij: (st, _k, o) => { pamiec.stan = scal(o.przed.baza, pamiec.stan, kopia(st)); pamiec.baza = kopia(o.wspolny || st); }, zapisano: (st) => { pamiec.baza = kopia(st); } });
  k.wyslij = () => { k.zegar += 10 * 60000; return k.s.wyslij(); };
  k.zamknij = () => { k.zegar += 10 * 60000; return k.s.schowaj(); };
  k.d = (id = 'u1') => pamiec.stan.spaces.find((s) => s.id === id).L.podloga.d; k.ma = (id) => Object.keys(k.d(id).regula.dodane).sort();
  k.poloz = (co, id) => { k.d(id).regula.dodane[co] = { r: 'notatka', tekst: co }; }; k.zdejmij = (co, id) => { delete k.d(id).regula.dodane[co]; };
  return k;
}
const wszyscy = async (d, ...karty) => { for (let i = 0; i < 2; i++) for (const k of karty) { await k.wyslij(); } const f = karta(d, 'świeża'); await f.s.start(); for (const k of karty) await k.s.start(); return f; };

test('po kolei: ktoś zamknął stronę zaraz po ruchu, potem dwa otwarte urządzenia dokładają po karteczce', async () => {
  const d = dom(), a = karta(d, 'komputer'); a.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a'))]; await a.s.start(); await a.wyslij(); const b = karta(d, 'telefon'), c = karta(d, 'drugi'); await b.s.start(); await c.s.start();
  a.poloz('d:ostatnia'); await a.zamknij(); assert.ok(d.stan().cechy.stan.spaces[0].L.podloga.d, 'karta, która się zamyka, wysyła pulpit w stanie cały');
  b.poloz('d:telefon'); await b.wyslij(); c.poloz('d:drugi'); await c.wyslij(); const f = await wszyscy(d, b, c); for (const k of [f, b, c]) assert.deepEqual(k.ma(), ['d:a', 'd:drugi', 'd:ostatnia', 'd:telefon'], k.kto);
});
test('naraz: pulpit telefonu już stoi, a jego stan jeszcze nie; drugie urządzenie nie przykrywa karteczki z telefonu, choć stan w domu ma pulpit w całości', async () => {
  const d = dom(), a = karta(d, 'komputer'); a.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a'))]; await a.s.start(); await a.wyslij(); const b = karta(d, 'telefon'), c = karta(d, 'drugi'); await b.s.start(); await c.s.start(); a.poloz('d:ostatnia'); await a.zamknij();
  b.poloz('d:telefon'); c.poloz('d:drugi');
  const b1 = d.stoj('telefon', 'pisze stan'), wB = b.wyslij(); await b1.dojdzie(wB); const b2 = d.stoj('telefon', 'pisze stan'); b1.pusc(); await b2.dojdzie(wB); // pierwszy stan telefonu odbił się od zamykającego; pulpit po scaleniu stoi, drugi stan czeka
  const c1 = d.stoj('drugi', 'pisze stan'), wC = c.wyslij(); await c1.dojdzie(wC); // drugie urządzenie zderzyło się z pulpitem telefonu i odłożyło swój
  b2.pusc(); await wB; c1.pusc(); await wC;
  const f = await wszyscy(d, b, c); for (const k of [f, b, c]) assert.deepEqual(k.ma(), ['d:a', 'd:drugi', 'd:ostatnia', 'd:telefon'], k.kto);
});
test('dwie karty jednej przeglądarki i telefon: nowa karteczka z drugiej karty nie znika, choć pierwsza zobaczyła jej pulpit wcześniej niż stan', async () => {
  const d = dom(), k1 = karta(d, 'karta 1'); k1.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a'))]; await k1.s.start(); await k1.wyslij(); const t = karta(d, 'telefon'), k2 = karta(d, 'karta 2', k1.pamiec); await t.s.start(); await k2.s.start();
  k2.poloz('d:nowa'); t.poloz('d:telefon');
  const tS = d.stoj('telefon', 'pisze stan'), wT = t.wyslij(); await tS.dojdzie(wT); // pulpit telefonu stoi, jego stan jeszcze nie
  const c2 = d.stoj('karta 2', 'czyta stan'), w2 = k2.wyslij(); await c2.dojdzie(w2); const c1 = d.stoj('karta 1', 'czyta stan'), w1 = k1.wyslij(); await c1.dojdzie(w1); // obie karty zderzyły się z nim i idą po stan
  const s2 = d.stoj('karta 2', 'pisze stan'); c2.pusc(); await s2.dojdzie(w2); // karta 2 scaliła i odłożyła pulpit z obiema karteczkami; jej stan czeka
  tS.pusc(); await wT; const s1 = d.stoj('karta 1', 'pisze stan'); c1.pusc(); await s1.dojdzie(w1); // stan telefonu stoi; karta 1 czyta go i widzi już nowszy pulpit karty 2
  s2.pusc(); await w2; s1.pusc(); await w1; // stan karty 2 odbił się, więc czyta stan telefonu: starszy niż to, co przed chwilą widziała karta 1
  const f = await wszyscy(d, k1, t, k2); for (const k of [f, k1, t]) assert.deepEqual(k.ma(), ['d:a', 'd:nowa', 'd:telefon'], k.kto);
});
test('ten sam stan przeczytany drugi raz, gdy rzecz poszła dalej: nic nie wygląda na zdjęte, a to, co ktoś zdjął, schodzi', async () => {
  const d = dom(), a = karta(d, 'komputer'); a.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a', 'd:b'))]; await a.s.start(); await a.wyslij(); const t = karta(d, 'telefon'); await t.s.start();
  t.poloz('d:telefon'); t.zdejmij('d:b'); const tS = d.stoj('telefon', 'pisze stan'), wT = t.wyslij(); await tS.dojdzie(wT);
  a.poloz('d:komputer'); const aS = d.stoj('komputer', 'pisze stan'), wA = a.wyslij(); await aS.dojdzie(wA); assert.deepEqual(a.ma(), ['d:a', 'd:komputer', 'd:telefon'], 'zmiany z nowszej rzeczy weszły');
  const n = karta(d, 'odświeżona', a.pamiec); await n.s.start(); assert.deepEqual(a.ma(), ['d:a', 'd:komputer', 'd:telefon'], 'stan jeszcze o nich nie mówi, ale nikt ich nie zdjął');
  aS.pusc(); await wA; tS.pusc(); await wT; const f = await wszyscy(d, a, t); for (const k of [f, a, t]) assert.deepEqual(k.ma(), ['d:a', 'd:komputer', 'd:telefon'], k.kto);
});
test('ruch, który po zderzeniu okazał się częścią tego, co ktoś już odłożył, dochodzi do stanu, choć tamten zgasł przed swoim', async () => {
  const d = dom(), a = karta(d, 'komputer'); a.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a'))]; await a.s.start(); await a.wyslij(); const t = karta(d, 'telefon'); await t.s.start();
  t.poloz('d:to samo'); t.poloz('d:telefon'); const tS = d.stoj('telefon', 'pisze stan'), wT = t.wyslij(); await tS.dojdzie(wT); // telefon zgasł: pulpit stoi, stan nie przyjdzie
  a.poloz('d:to samo'); await a.wyslij(); const f = karta(d, 'świeża'); await f.s.start(); assert.deepEqual(f.ma(), ['d:a', 'd:telefon', 'd:to samo']); assert.equal(d.stan().cechy.stan.spaces[0].L.podloga.h, odciskD(a.d()));
});
test('kto odkłada pulpit na nowszą wersję, ten ją przeczytał: żadna wersja rzeczy nie gubi karteczki z poprzedniej', async () => {
  const d = dom(), a = karta(d, 'komputer'); a.pamiec.stan.spaces = [zakladka('u1', pulpit('d:a'))]; await a.s.start(); await a.wyslij(); const b = karta(d, 'telefon'), c = karta(d, 'drugi'); await b.s.start(); await c.s.start(); a.poloz('d:ostatnia'); await a.zamknij();
  b.poloz('d:telefon'); c.poloz('d:drugi'); const b1 = d.stoj('telefon', 'pisze stan'), wB = b.wyslij(); await b1.dojdzie(wB); await c.wyslij(); b1.pusc(); await wB; await wszyscy(d, b, c);
  const h = [...[...d.rzeczy.values()].find((x) => x.rodzaj === 'widok/1').historia.values()].map((x) => Object.keys(x.regula.dodane)); for (let i = 1; i < h.length; i++) for (const k of h[i - 1]) assert.ok(h[i].includes(k), `wersja ${i + 1} zgubiła ${k}: ${napis(h)}`);
});
