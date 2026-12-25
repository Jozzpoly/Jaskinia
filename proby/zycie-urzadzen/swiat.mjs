// Kilka urządzeń jednego człowieka bez przeglądarki (25 XII 2026, Opus czatu i jego druga para oczu).
// Prawdziwe: funkcje strony wycięte z twarz/jaskinia/ i twarz/stan-w-domu.mjs. Udawane: ekran, zegar, sieć i dom.
// Urządzenie to pamięć przeglądarki, zegar i zasięg; karta to jedna strona z własną pamięcią; dom to jedna rzecz z numerem wersji.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TUTAJ = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const pliki = new Map(), domy = new Map();
const plik = (drzewo, nazwa) => { const k = drzewo + '|' + nazwa; if (!pliki.has(k)) pliki.set(k, readFileSync(`${drzewo}/twarz/jaskinia/${nazwa}`, 'utf8').replace(/\r\n/g, '\n')); return pliki.get(k); };
const wytnij = (kod, od, doo) => { const a = kod.indexOf(od), b = kod.indexOf(doo, a + od.length); if (a < 0 || b < 0) throw new Error('nie ma w twarz/: ' + od + ' … ' + doo); return kod.slice(a, b); };
const domZ = async (drzewo) => { if (!domy.has(drzewo)) domy.set(drzewo, await import(pathToFileURL(drzewo + '/twarz/stan-w-domu.mjs').href)); return domy.get(drzewo); };

export const losowanie = (ziarno) => { let a = ziarno | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function swiat({ los, siec = 120, od = Date.parse('2026-12-25T08:00:00Z') }) {
  const S = { t: od, los, siec, timery: [], nr: 0, dom: { stan: null, wersja: 0, kopie: null }, zapisy: [], urzadzenia: [] };
  S.zaplanuj = (f, ms) => { const x = { t: S.t + Math.max(0, ms || 0), f, n: S.nr++ }; S.timery.push(x); return x; };
  S.odwolaj = (x) => { const i = S.timery.indexOf(x); if (i >= 0) S.timery.splice(i, 1); };
  S.spokoj = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  S.czekaj = async (ms) => {
    const cel = S.t + ms;
    for (;;) {
      await S.spokoj(); S.timery.sort((a, b) => a.t - b.t || a.n - b.n);
      const x = S.timery[0]; if (!x || x.t > cel) break;
      S.timery.shift(); S.t = Math.max(S.t, x.t); if (!(x.karta && x.karta.martwa)) x.f();
    }
    S.t = cel; await S.spokoj();
  };
  S.urzadzenie = (nazwa, o = {}) => { const u = { nazwa, pamiec: new Map(), skos: o.skos || 0, zasieg: true, telefon: !!o.telefon, karty: [] }; S.urzadzenia.push(u); return u; };
  // otwarcie trwa tyle, ile droga do domu: czeka na nie ten, kto przesuwa zegar
  // gosc: karta otwarta bez drzwi; dom poznaje dopiero po k.wejdz()
  S.otworz = async (u, { drzewo = TUTAJ, ms = 2000, gosc = false } = {}) => { const k = await strona(S, u, drzewo, gosc); u.karty.push(k); k.start(); await S.czekaj(ms); return k; };
  return S;
}

async function strona(S, u, drzewo, gosc) {
  const plikT = (n) => plik(drzewo, n), base = plikT('00-base.js'), shell = plikT('50-shell.js'), fb = plikT('55-feedback.js'), stroj = plikT('46-stroj.js'), { stanWDomu } = await domZ(drzewo);
  const nowe = existsSync(`${drzewo}/twarz/jaskinia/46b-ustawienia.js`); // strona sprzed 25 XII nie zna ustawień w domu
  const karta = { u, drzewo, martwa: false, toasty: [], uid: u.pamiec.size * 1000 + S.nr, stan: () => karta.dom && karta.dom.brudne() };
  // zapis jednej karty dochodzi do drugiej zdarzeniem, chwilę później
  const localStorage = {
    getItem: (k) => u.pamiec.get(k) ?? null, removeItem: (k) => void u.pamiec.delete(k),
    setItem: (k, v) => { v = String(v); const bylo = u.pamiec.get(k); u.pamiec.set(k, v); if (bylo === v || k !== 'jaskinia:v3') return; for (const x of u.karty) if (x !== karta) S.zaplanuj(() => { if (!x.martwa) x.obcyZapis(v); }, 1 + 4 * S.los()); },
  };
  const Zegar = class extends Date { constructor(...a) { super(...(a.length ? a : [S.t + u.skos])); } static now() { return S.t + u.skos; } };
  const setTimeout = (f, ms) => { const x = S.zaplanuj(() => { if (!karta.martwa) f(); }, ms); x.karta = karta; return x; }, clearTimeout = (x) => x && S.odwolaj(x);
  const kod = `
    const Math = Object.assign(Object.create(globalThis.Math), { random: LOS }); // to samo ziarno, te same imiona rzeczy
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), uid = (p = '') => p + (++KARTA.uid).toString(36) + LOS().toString(36).slice(2, 7), clone = (x) => JSON.parse(JSON.stringify(x)), logEv = () => {};
    const t = (s, ...a) => String(s).replace(/\\{(\\d)\\}/g, (_, i) => a[+i] ?? ''), matchMedia = () => ({ matches: ${u.telefon} }), CustomEvent = class { constructor(n) { this.n = n; } };
    const document = { activeElement: null, body: {}, querySelectorAll: () => [], addEventListener() {}, dispatchEvent(e) { if (e.n === 'jk:stan') KARTA.stan(); }, documentElement: { dataset: {} } }, sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} };
    const TYPES = new Proxy({}, { get: (_, k) => ({ name: String(k) }), has: () => true }), typeOf = () => ({}), hist = {}, RT = new Map(), B = { HOOK: { refresh() {} } }, R = { gra: { name: 'gra' } }, FRESH = [{ name: 'gra', pages: true, life: 'żywe' }];
    let miejsceJa = ${!gosc}, L = { wins: {}, floats: [], tree: null }, space = null, odpowiedz = '';
    const nic = () => {}, applyLook = nic, relaunch = nic, apply = nic, refreshWin = nic, dropWin = nic, renderTabs = nic, updateUndoUI = nic, updateSelStyle = nic, renderSelBox = nic, renderDock = nic, closeMenusWTle = nic, openSettings = nic, zamienUklady = nic, strojZastosuj = nic, icon = nic,
      przerysujDane = nic, przStrojenieWez = nic, przerysujOkno = nic, rodzNaloz = () => false, zEff = () => 1, h = () => ({ replaceWith() {} }), allIds = () => Object.keys(L.wins);
    const gdyRekaWolna = (f) => f(), gdyNiePisze = (f) => f(), pisze = () => false, jtoast = (m, a) => { KARTA.toasty.push(a); }, promptPop = (a, l, v, ok) => ok(odpowiedz);
    ${wytnij(base, "const PREFS_KEY = 'jaskinia:prefs';", '/* Motion (16 Dec 2026).')}
    ${wytnij(base, 'function savePrefs()', '/* ---------- interface language')}
    ${plikT('10-model.js')}
    ${plikT('15-store.js')}
    const KEY_RUCH_WL = 'jaskinia:ruch:wlasciciel', THEMES = { jaskinia: { name: 'Jaskinia', schemes: true }, kataster: { name: 'Kataster' }, neon: { name: 'Neon' }, piwnica: { name: 'Piwnica' } };
    ${nowe ? plikT('46b-ustawienia.js') + '\n' + plikT('46c-motywy.js') : ''}
    ${wytnij(plikT('45-settings.js'), 'function setPref(k, v) {', '/* rebuild the whole interface')}
    ${wytnij(stroj, 'const STROJ_SUWAKI', 'const strojKlucz')}
    const strojKlucz = () => prefs.motyw || prefs.theme;
    ${wytnij(stroj, 'function strojUstaw(k, v) {', "/* the accent's hue")}
    ${wytnij(shell, 'function takeForeign(text, anc, zDomu = false) {', '/* the layouts this browser had before it met the house')}
    ${wytnij(shell, 'function adoptStore(next) {', 'function restoreBackup(')}
    ${shell.includes('const bezPatrzenia') ? wytnij(shell, 'const bezPatrzenia', '\n') : 'const bezPatrzenia = (x) => x;'}
    ${wytnij(fb, "const KEY_DOM = 'jaskinia:dom';", 'let domStan = null;')}
    ${wytnij(fb, 'function domBaza()', '/* he signed in on a page already open')}
    ${nowe ? 'ustPrzed();' : ''}
    store = loadStore(); onForeign = takeForeign; if (dirty) persistNow(); space = store.spaces.find((x) => x.id === store.cur) || store.spaces[0]; L = space.L;
    ${nowe ? 'ustStart();' : ''}
    return { prefs, get store() { return store; }, get lastText() { return lastText; }, setPref, strojUstaw, persist, persistNow, noteNew, lsSet, lsGet, takeForeign, domPrzyjmij, domWspolny, domBaza, KEY_DOM, readBackups,
      okno(typ) { prefs.recent = [typ]; savePrefs(); }, odpowie(x) { odpowiedz = x; }, wszedl() { miejsceJa = true; }, pusty() { domPusty = true; }, ${nowe ? 'ustTeraz, motywZrob, motywWez, motywWroc, motywZapisz, motywUsun, motywNazwij, ustWpisz' : ''} };`;
  let F = null; const nigdy = () => new Promise(() => {}), droga = () => new Promise((r) => { S.zaplanuj(r, S.siec * (0.5 + S.los())); }), kopia = (x) => JSON.parse(JSON.stringify(x)), siec = () => { if (!u.zasieg) throw new Error('brak zasięgu'); };
  const dom = S.dom;
  karta.obcyZapis = (v) => { if (F && v !== F.lastText) F.takeForeign(v); };
  karta.start = async () => {
    F = new Function('localStorage', 'Date', 'setTimeout', 'clearTimeout', 'KARTA', 'LOS', 'console', kod)(localStorage, Zegar, setTimeout, clearTimeout, karta, S.los, { error(e) { throw e; }, log() {}, warn() {} });
    Object.defineProperties(karta, Object.getOwnPropertyDescriptors(F)); if (!gosc) await karta.wejdz();
  };
  karta.wejdz = async () => {
    F.wszedl(); karta.dom = stanWDomu({
      czyje: 'on', urzadzenie: u.nazwa, teraz: () => S.t + u.skos, zaplanuj: setTimeout, odwolaj: clearTimeout,
      lokalny: () => { let stan = null; try { stan = JSON.parse(u.pamiec.get('jaskinia:v3') || 'null'); } catch { /* zepsuta pamięć */ } return { stan, kopie: F.readBackups() }; },
      // dom odpowiada tym, co miał, gdy prośba do niego doszła; odpowiedź idzie jeszcze chwilę
      czytaj: async () => { if (karta.martwa) return nigdy(); siec(); const r = dom.stan ? kopia({ id: 'rz', wersja: dom.wersja, cechy: { stan: dom.stan, kopie: dom.kopie } }) : null; await droga(); if (karta.martwa) return nigdy(); if (!r) F.pusty(); return r; },
      zapisz: async (c) => {
        if (karta.martwa) return nigdy(); siec(); const zla = dom.stan && c.wersja !== dom.wersja;
        if (!zla) { dom.stan = kopia(c.cechy.stan); if (c.cechy.kopie) dom.kopie = kopia(c.cechy.kopie); dom.wersja++; S.zapisy.push({ t: S.t, kto: u.nazwa }); }
        const wersja = dom.wersja; await droga(); if (karta.martwa) return nigdy(); return zla ? { status: 409, odp: { ok: false, rzecz: 'rz', wersja } } : { status: 200, odp: { ok: true, rzecz: 'rz', wersja } };
      },
      przyjmij: (stan, kopie, o) => { if (!karta.martwa) F.domPrzyjmij(stan, kopie, o); }, przodek: () => F.domBaza(), zapisano: (s) => F.domWspolny(s),
      wysylam: (stan) => { const b = F.domBaza(); if (stan && stan.rev) F.lsSet(F.KEY_DOM, JSON.stringify({ ...b, wyslane: [stan.rev, ...(b.wyslane || []).filter((x) => x !== stan.rev)].slice(0, 6) })); },
    });
    await karta.dom.start();
  };
  const zejdz = () => { karta.martwa = true; const i = u.karty.indexOf(karta); if (i >= 0) u.karty.splice(i, 1); };
  karta.zamknij = async () => { F.persistNow(); if (karta.dom) karta.dom.schowaj(); if (S.los() < 0.5) await S.spokoj(); zejdz(); await S.spokoj(); }; // czasem odpowiedź domu jeszcze zdąży, czasem nie
  karta.zabij = zejdz;
  return karta;
}
