// Stół do prób żywej pracy w domu: prawdziwa strona Jaskini (52f <zywa>, <zywa-scal>, 52g, lista prac z 52b) nad prawdziwym domem (miejsce-do.mjs)
// i z wirtualnym czasem: godzina mija w sekundę, a każdy zapis do domu jest policzony. Jedna „strona” to jedno urządzenie albo jedna karta.
// Zbudowała go druga linia do swojego ataku (22 XII 2026).
import { readFileSync } from 'node:fs';
import * as ZS from '../public/praca-zywa.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { POKOJ, pamiecKart } from './praca-zywa-stol.mjs';
const plik = (n) => readFileSync(new URL('../twarz/jaskinia/' + n, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const miedzy = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error('nie ma: ' + a); return t.slice(i, j); };
const F = plik('52f-zywa-praca.js'), G = plik('52g-zywa-w-domu.js'), B = plik('52b-prace.js');
const KOD = [miedzy(F, '/* <zywa>', '/* </zywa> */'), miedzy(F, '/* <zywa-scal>', '/* </zywa-scal> */'), miedzy(F, 'function zywaZamek(p)', 'const zywaSplucz'), miedzy(G, '/* <zywa-dom>', '/* ---------- his hand on it'),
  miedzy(B, "const PRACE_SPIS", 'const PRACE_SWIEZE'), 'const PRACE_SWIEZE = 60e3, PRACE = { lista: null, t: 0, padlo: 0, wait: null, pelne: new Map(), rysuj: new Set() };', miedzy(B, 'function pracaNazwa(', '/* the record a window keeps'), miedzy(B, 'function pracaZ(r)', 'const praceRysuj'), 'const praceRysuj = () => {};', miedzy(B, 'function praceCzytaj(force)', 'const pracaObrazOk')].join('\n');
export const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export const obieg = async (n = 12) => { while (n-- > 0) await new Promise((r) => setImmediate(r)); };
// wirtualny czas nie wyprzedza domu: następne zdarzenie rusza dopiero, gdy żadne żądanie nie jest w locie, choćby maszyna była wolna
let wLocie = 0; const spokoj = async () => { do await obieg(4); while (wLocie); };
const ADRES = 'https://dom.test';
export async function dom() {
  const kv = new Map(), ctx = { storage: { sql: sqlZNode(), put: async (k, v) => kv.set(k, v), get: async (k) => kv.get(k), delete: async (k) => kv.delete(k) } };
  const o = new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: undefined }), D = { o, zapisy: [], prob: 0, czytan: 0, wierszyCzyt: 0, wierszyZap: 0, milczy: false, zgub: 0, strony: [], teraz: Date.now() };
  D.zad = async (kto, sciezka, cialo) => { const r = await o.fetch(new Request(ADRES + sciezka, { method: cialo === undefined ? 'GET' : 'POST', headers: { 'x-kto': kto, 'x-imiona': 'agent-a,agent-b', 'x-origin': ADRES, 'content-type': 'application/json' }, body: cialo === undefined ? undefined : typeof cialo === 'string' ? cialo : JSON.stringify(cialo) })); const k = r.headers.get('x-koszt'); if (k) { const m = /(\d+)\D+(\d+)/.exec(k); D.koszt = k; if (m) { D.wierszyCzyt += +m[1]; D.wierszyZap += +m[2]; } } return r; };
  await D.zad('', '/api/drzwi/stan');
  let n = 0; D.R = async (kto, c) => { const w = await o.srod.ruch(kto, { op: 'atak-' + String(++n).padStart(6, '0'), ...c }); if (w.ok === false) throw new Error(JSON.stringify(w)); D.akt(); return w; };
  D.akt = () => { for (const s of D.strony) s.akt(); };
  const k = (await o.srod.kod('jozz', '<!doctype html><title>N</title>', { op: 'atak-kod-1' })).zapis; D.gosc = (await o.srod.ruch('jozz', { op: 'atak-gosc-1', co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Narzędzie', opis: 'atak', kod: k, umowa: 'okno/3' } })).rzecz;
  D.zmian = () => Number(ctx.storage.sql.exec('SELECT total_changes() AS n').toArray()[0].n); D.rzecz = (id) => o.srod.rzecz(id, { odlozone: 'razem' }); D.nowe = o.rdzen.meta('obszar_nowe');
  D.wersja = (kto, z, stan, wiecej = {}) => D.R(kto, { co: 'poloz', rodzaj: 'siedlisko/1', obszar: D.nowe, cechy: { nazwa: 'wersja', gosc: D.gosc, stan, z, ...wiecej } });
  return D;
}
// urządzenie: okna {id: st}; `czas` wspólny dla wszystkich stron tego stołu
export function zegar() { const Z = { t: Date.now(), k: [], n: 0 }; Z.ustaw = (f, ms = 0) => { const x = { id: ++Z.n, t: Z.t + Math.max(0, ms), f }; Z.k.push(x); return x.id; }; Z.zdejmij = (id) => { Z.k = Z.k.filter((x) => x.id !== id); };
  Z.idz = async (ms, co = null, krok = 1000) => { const kon = Z.t + ms; let nast = Z.t + krok; for (;;) { const x = Z.k.reduce((a, b) => (!a || b.t < a.t ? b : a), null), kiedy = Math.min(x ? x.t : Infinity, co ? nast : Infinity); if (kiedy > kon) break; Z.t = Math.max(Z.t, kiedy); if (x && x.t <= kiedy) { Z.zdejmij(x.id); x.f(); await spokoj(); } else { co(); nast += krok; await obieg(1); } } Z.t = kon; await spokoj(); }; return Z; }
export function strona(D, Z, okna, { dysk = new Map(), kto = 'jozz' } = {}) {
  const slowa = [], L = { wins: {}, focus: null }, LIVE = new Map(), sluch = {}, Zeg = class extends Date { static now() { return Z.t; } };
  for (const [id, st] of Object.entries(okna)) { L.wins[id] = { type: 'g-g', st }; LIVE.set(id, { id, gosc: { id: D.gosc } }); }
  const document = { hidden: false, addEventListener: (n, f) => (sluch[n] ||= []).push(f) }, S0 = { slowa, L, LIVE, dysk, document, wysylka: [] };
  const g = { ZS, localStorage: pamiecKart(dysk), Date: Zeg, ZYWE: new Map(), ZYWA_KLUCZ: /^p-[a-z0-9]{6,24}$/, zywaReka: null, zywaOstatnia: null, zywaPamietajReke() {}, ramkaReki: null, rekaWOknie: () => true, rekaTu: () => true, rekaPrzyszla: () => false, zywaSerce: async () => ZS, LIVE, L, store: { spaces: [{ L }] }, oknoStan: (i) => L.wins[i] || null, persist() {},
    arr: (x) => (Array.isArray(x) ? x : []), lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), uid: (p) => p + Math.random().toString(36).slice(2), winTitle: () => 'okno', focusWin() {}, zywaGuziki() {}, zywaGuzik() {}, restartLive() {},
    liveTalk() {}, jtoast: (tekst, act) => slowa.push([tekst, act || null]), zywaNieOdczytana() {}, zywaNiePrzyszla: () => slowa.push(['dom nie oddał']), zywaTekst: (x) => String((x && x.message) || x), zywaPowiedzCofniete() {}, obejrzyjPrace() {}, pracaWidziana() {}, updateHead() {}, liveChanged() {},
    zywaKluczDomu: async (_, id) => ([...g.ZYWE.values()].find((p) => p.dom && p.dom.id === id) || [...dysk.values()].find((z) => z && z.dom && z.dom.id === id) || {}).klucz || null, 
    zywaCzytaj: async (k) => (dysk.has(k) ? structuredClone(dysk.get(k)) : null),
    zywaZapisz(p) { Z.zdejmij(p.tm); p.tm = 0; if (!p.brudna || p.bezZapisu) return; const dw = dysk.get(p.klucz); if (dw && dw.kiedy > p.kiedy) S.zywaScal(p, structuredClone(dw)); p.znak = p.d.znak(); p.zapisaneLaczy = p.laczy; p.kiedy = Math.max(Z.t, p.kiedy + 1);
      dysk.set(p.klucz, structuredClone(S.zywaRekord(p, p.kiedy))); p.brudna = false; if (S0.poZapisie) S0.poZapisie(p.klucz); },
    miejsceJa: true, hasMiejsce: () => true, location: { href: ADRES + '/jaskinia/' }, GOSC_ID: /^[0-9a-z]{26}$/, RZ: { ucz: null }, rzAutor: ({ cechy, utworzyl }) => ({ ja: utworzyl === 'jozz', imie: cechy.od || utworzyl }), portretOkna: async () => null, document,
    setTimeout: (f, ms) => Z.ustaw(() => { if (!S0.zamknieta) f(); }, ms), clearTimeout: Z.zdejmij, navigator: S0.navigator = {}, ZYWA_BC: S0.bc = { postMessage: (m) => S0.naKanal && S0.naKanal(m) }, AbortSignal: { timeout: () => undefined }, console: { ...console, error: (e) => slowa.push(['BŁĄD ' + ((e && e.stack) || e)]) },
    fetch: async (...a) => { wLocie++; try { return await g.zapytaj(...a); } finally { wLocie--; } },
    zapytaj: async (u, o = {}) => { const s = String(u).slice(ADRES.length), post = o.method === 'POST'; if (D.milczy) throw new Error('sieć'); if (post) { D.prob++; S0.wysylka.push(JSON.parse(o.body)); } else D.czytan++; const z0 = post ? D.zmian() : 0, r = await D.zad(kto, s, post ? o.body : undefined); if (post) D.wierszyZap += D.zmian() - z0;
      if (post) { const d = await r.clone().json().catch(() => ({})); if (d.ok && !d.powtorzone) { D.zapisy.push({ t: Z.t, bajtow: o.body.length }); Promise.resolve().then(D.akt); } if (D.zgub > 0) { D.zgub--; throw new Error('odpowiedź zginęła'); } } return r; } };
  const S = new Function(...Object.keys(g), POKOJ + KOD + '\nreturn { ZYWE, zywaRekord, zywaOtworz, zywaZmiana, zywaCofnij, zywaPolacz, zywaDoDomu, zywaZDomu, zywaPoruszona, zywaScal, zywaSluchajDomu, zywaZDomuRaz, zywaSilnik, zywaZamek, zywaOddajSilnik, zywaSilnikZyje };')(...Object.values(g));
  Object.assign(S0, { S, ZYWE: S.ZYWE, otworz: (id, pocz, nazwa = 'Praca', opis = {}) => S.zywaOtworz(LIVE.get(id), { poczatek: pocz, nazwa, opis }), akt: () => S.zywaSluchajDomu(),
    // zmiana narzędzia: człowiek (domyślnie) albo jego zegar
    zmien: (p, f, o = {}) => { const n = kopia(p.d.stan); f(n); const l = ZS.roznica(p.d.stan, n); return l.length ? S.zywaZmiana(p, l, o.samo ? { samo: true } : { nazwa: o.nazwa || '', ciag: Math.random() + '' }) : null; },
    ukryj: (tak) => { document.hidden = tak; (sluch.visibilitychange || []).forEach((f) => f()); } });
  S0.zamknij = () => { for (const p of S.ZYWE.values()) g.zywaZapisz(p); S0.zamknieta = true; D.strony = D.strony.filter((x) => x !== S0); }; // strona znika; co było na ekranie, leży na dysku
  D.strony.push(S0); return S0;
}
export const kroki = (p) => p.d.kroki.map((k) => k.kto + ': ' + k.nazwa);
// dwie karty jednej przeglądarki na wspólnym dysku: druga dowiaduje się o zapisie kanałem i czyta dysk (52f, zywaZInnejKarty)
export const kanal = (Z, X, Y) => { X.poZapisie = (k) => Z.ustaw(() => { const w = Y.ZYWE.get(k), dw = Y.dysk.get(k); if (!w || !dw) return; if (w.brudna) { w.obca = true; return; } if (dw.kiedy > w.kiedy) { w.wDrodze = dw.wDrodze || null; Y.S.zywaScal(w, structuredClone(dw)); } }, 3); };
