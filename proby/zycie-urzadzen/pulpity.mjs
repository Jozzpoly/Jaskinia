// Pulpity w pulpitach na kilku urządzeniach, bez przeglądarki (25 XII 2026, druga para oczu Opusa czatu; tu przeniósł Opus czatu).
// Prawdziwe: 10-model, 15-store, przyjmowanie cudzego stanu, cofanie, kosz, krokWspolny, okna między zakładkami, 59g-glebia, pdlWez i pdlDaj, polozone.mjs, zapis-zakladki.mjs, stan-w-domu.mjs, pulpity-w-domu.mjs.
// Udawane: ekran, zegar, sieć, dom (rzeczy z numerem wersji i historią) i ręka: te same wywołania, które robi przestrzen/dom.mjs (poloz, zdejmijZ, wlozDoPulpitu).
// DRZEWO=<folder> bierze stronę z innego drzewa, STARE=<folder> to strona sprzed zmiany, otwarta obok (otworz(…, { stara: true })).
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
export const NOWE = process.env.DRZEWO || fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, ''), STARE = process.env.STARE || null;
const pam = new Map(), T = (d, p) => { const k = d + '|' + p; if (!pam.has(k)) pam.set(k, readFileSync(`${d}/twarz/jaskinia/${p}`, 'utf8').replace(/\r\n/g, '\n')); return pam.get(k); };
const wyt = (kod, od, doo) => { const a = kod.indexOf(od), b = kod.indexOf(doo, a + od.length); if (a < 0 || b < 0) throw new Error('nie ma: ' + od + ' … ' + doo); return kod.slice(a, b); };
const MOD = {}; for (const d of [NOWE, STARE].filter(Boolean)) MOD[d] = { dom: await import(pathToFileURL(d + '/twarz/stan-w-domu.mjs').href), pul: await import(pathToFileURL(d + '/twarz/pulpity-w-domu.mjs').href), pol: await import(pathToFileURL(d + '/twarz/przestrzen/polozone.mjs').href), zz: await import(pathToFileURL(d + '/twarz/przestrzen/zapis-zakladki.mjs').href) };
const kop = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export const losowanie = a => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function swiat({ los = Math.random, siec = 120 } = {}) {
  const S = { t: Date.parse('2026-12-25T08:00:00Z'), timery: [], nr: 0, los, siec, urz: [], zapisy: 0, granica: MOD[NOWE].dom.GRANICA_B };
  S.zaplanuj = (f, ms) => { const x = { t: S.t + Math.max(0, ms || 0), f, n: S.nr++ }; S.timery.push(x); return x; }; S.odwolaj = x => { const i = S.timery.indexOf(x); if (i >= 0) S.timery.splice(i, 1); };
  S.spokoj = async () => { for (let i = 0; i < 8; i++) await new Promise(r => setImmediate(r)); };
  S.czekaj = async ms => { const cel = S.t + ms; for (;;) { await S.spokoj(); S.timery.sort((a, b) => a.t - b.t || a.n - b.n); const x = S.timery[0]; if (!x || x.t > cel) break; S.timery.shift(); S.t = Math.max(S.t, x.t); if (!(x.karta && x.karta.martwa)) { S.teraz = x.co || ''; x.f(); if (S.hak) { await S.spokoj(); S.hak(x); } } } S.t = cel; await S.spokoj(); };
  // dom: rzeczy z wersją i historią
  const d = S.dom = { rzeczy: new Map(), akt: 100, nr: 0, opy: new Map() };
  d.stan = () => [...d.rzeczy.values()].find(x => x.rodzaj === 'stan-jaskini/1');
  d.przyjmij = c => { c = kop(c); if (d.opy.has(c.op)) return { status: 200, odp: { ...d.opy.get(c.op), powtorzone: true } }; const waz = c.rodzaj === 'stan-jaskini/1' || c.cechy.stan ? Math.max(Buffer.byteLength(JSON.stringify(c.cechy.stan || 0)), Buffer.byteLength(JSON.stringify(c.cechy.kopie || 0))) : 0; if (waz > (c.rodzaj === 'stan-jaskini/1' ? S.granica : 64 * 1024) || Buffer.byteLength(JSON.stringify(c)) > 1024 * 1024) { S.odmowy = (S.odmowy || 0) + 1; return { status: 422, odp: { ok: false } }; }
    let rz = c.rzecz ? d.rzeczy.get(c.rzecz) : c.rodzaj === 'stan-jaskini/1' ? d.stan() : null; if (c.rzecz && !rz) return { status: 404, odp: { ok: false } }; if (rz && c.wersja !== rz.wersja) return { status: 409, odp: { ok: false, rzecz: rz.id, wersja: rz.wersja } };
    if (!rz) { rz = { id: 'rz' + String(++d.nr).padStart(24, '0'), rodzaj: c.rodzaj, obszar: 'obszar', historia: new Map() }; d.rzeczy.set(rz.id, rz); }
    const zachowaj = c.rodzaj === 'stan-jaskini/1' && rz.cechy?.kopie !== undefined && !Object.hasOwn(c.cechy, 'kopie');
    rz.wersja = ++d.akt; rz.cechy = zachowaj ? { ...c.cechy, kopie: rz.cechy.kopie } : c.cechy; rz.historia.set(rz.wersja, rz.cechy); S.zapisy++; const odp = { ok: true, rzecz: rz.id, wersja: rz.wersja }; d.opy.set(c.op, odp); return { status: 200, odp }; };
  d.pobierz = a => { const u = new URL(a, 'http://x'), rz = d.rzeczy.get(u.searchParams.get('id')), w = u.pathname.endsWith('/wersja'), c = rz && (w ? rz.historia.get(+u.searchParams.get('akt')) : rz.cechy); if (!c) return { status: 404, odp: { ok: false } }; return { status: 200, odp: w ? { wersja: { cechy: kop(c) } } : { rzecz: { id: rz.id, wersja: rz.wersja, cechy: kop(c) } } }; };
  S.urzadzenie = (nazwa, o = {}) => { const u = { nazwa, PAM: new Map(), zasieg: true, telefon: !!o.telefon, karty: [] }; S.urz.push(u); return u; };
  S.otworz = async (u, { stara = false, ms = 3000, sesja = null } = {}) => { const k = strona(S, u, stara ? STARE : NOWE, sesja); u.karty.push(k); k.start(); await S.czekaj(ms); return k; };
  return S;
}

function strona(S, u, drzewo, sesja) {
  const nowa = existsSync(drzewo + '/twarz/jaskinia/59g-glebia.js'), wzory = T(drzewo, '15-store.js').includes('function spaceState('), M = MOD[drzewo], sh = T(drzewo, '50-shell.js'), fb = T(drzewo, '55-feedback.js'), base = T(drzewo, '00-base.js'), pdl = T(drzewo, '54c-podloga.js'), ws = T(drzewo, '59f-wszystkie.js'), ust = existsSync(drzewo + '/twarz/jaskinia/46b-ustawienia.js');
  const karta = { u, nowa, martwa: false, toasty: [], mowi: [], uid: u.PAM.size * 1000 + S.nr, sesja: sesja || new Map() }, PAM = u.PAM;
  const localStorage = { getItem: k => PAM.get(k) ?? null, removeItem: k => void PAM.delete(k), setItem: (k, v) => { v = String(v); const bylo = PAM.get(k); PAM.set(k, v); if (bylo === v || k !== 'jaskinia:v3') return; for (const x of u.karty) if (x !== karta) S.zaplanuj(() => { if (!x.martwa) x.obcyZapis(v); }, 1 + 4 * S.los()); } };
  const Zegar = class extends Date { constructor(...a) { super(...(a.length ? a : [S.t])); } static now() { return S.t; } };
  const setT = (f, ms) => { const x = S.zaplanuj(() => { if (!karta.martwa) f(); }, ms); x.karta = karta; return x; }, clrT = x => x && S.odwolaj(x);
  const kod = `
    const Math = new Proxy(globalThis.Math, { get: (o, k) => k === 'random' ? LOS : o[k] });
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), uid = (p = '') => p + (++KARTA.uid).toString(36) + LOS().toString(36).slice(2, 7), clone = x => JSON.parse(JSON.stringify(x)), logEv = () => {}, nic = () => {};
    const t = (s, ...a) => String(s).replace(/\\{(\\d)\\}/g, (_, i) => a[+i] ?? ''), tn = (n, a) => n + ' ' + a, matchMedia = () => ({ matches: ${u.telefon} }), CustomEvent = class { constructor(n) { this.n = n; } };
    const el = () => ({ append: nic, prepend: nic, remove: nic, replaceChildren: nic, classList: { add: nic, remove: nic, toggle: nic }, dataset: {}, style: {}, querySelector: () => null, querySelectorAll: () => [] }), h = el, icon = el;
    const document = { activeElement: null, body: el(), head: el(), baseURI: 'http://x/', querySelectorAll: () => [], addEventListener: nic, dispatchEvent(e) { if (e.n === 'jk:stan' && KARTA.stan) KARTA.stan(); }, documentElement: { dataset: {} } }, sessionStorage = { getItem: k => KARTA.sesja.get(k) ?? null, setItem: (k, v) => void KARTA.sesja.set(k, String(v)), removeItem: k => void KARTA.sesja.delete(k) }, addEventListener = nic;
    const TYPES = new Proxy({}, { get: (_, k) => ({ name: String(k) }), has: () => true }), typeOf = () => ({}), RT = new Map(), B = { HOOK: { refresh: nic } }, R = { gra: { name: 'gra' } }, FRESH = [{ name: 'gra', pages: true, life: 'żywe' }], miejsceJa = true, phone = ${u.telefon}, stage = { clientWidth: 1600, clientHeight: 850 }, stageRect = () => ({ width: 1600, height: 850, left: 0, top: 0 });
    let L = { wins: {}, floats: [], tree: null }, space = null; const PDL = { pas: null, el: null, zapis: null, s: {} }, WSZ = {};
    const applyLook = nic, relaunch = nic, refreshWin = nic, dropWin = nic, renderTabs = nic, updateUndoUI = nic, updateSelStyle = nic, renderSelBox = nic, renderDock = nic, pasekAdresu = nic, closeMenusWTle = nic, openSettings = nic, zamienUklady = nic, strojZastosuj = nic, przerysujDane = nic, przStrojenieWez = nic, przerysujOkno = nic, wszRysuj = nic, updateHead = nic, showPopover = nic, viewsOfX = nic, rodzNaloz = () => false, zEff = () => 1, allIds = () => (L.tree ? leafIds(L.tree) : []).concat(L.floats.map(f => f.id)), zywaKlawisz = () => false;
    const gdyRekaWolna = f => f(), gdyNiePisze = f => f(), pisze = () => false, jtoast = (m, a) => { KARTA.toasty.push({ m, act: a && a.act }); }, promptPop = nic, rekaWpis = o => o.wpis, startOpisz = w => ({ nazwa: w.tekst || w.n || '' }), PP_PAS = 30, prefsX = 0;
    const spaceName = sp => sp.name, nazwaOkna = w => w.type;
    ${wyt(base, "const PREFS_KEY = 'jaskinia:prefs';", '/* Motion (16 Dec 2026).')}
    ${wyt(base, 'function savePrefs()', '/* ---------- interface language')}
    ${T(drzewo, '10-model.js')}
    ${T(drzewo, '15-store.js')}
    const KEY_RUCH_WL = 'x', THEMES = { jaskinia: { name: 'Jaskinia', schemes: true }, kataster: { name: 'K' }, neon: { name: 'N' }, piwnica: { name: 'P' } };
    ${ust ? T(drzewo, '46b-ustawienia.js') : ''}
    const hist = {};
    ${wyt(sh, '/* ---------- undo ---------- */', 'function updateUndoUI()')}
    ${wyt(sh, 'function takeForeign(text, anc, zDomu = false) {', '/* the layouts this browser had before it met the house')}
    ${wyt(sh, 'function adoptStore(next) {', 'function restoreBackup(')}
    ${wyt(sh, 'function uniqueName(base) {', 'function newSpaceMenu(')}
    ${wyt(sh, 'function zdejmijPulpity(l) {', 'function forgetTrash(')}
    ${wyt(T(drzewo, '59e-pulpit.js'), 'function pulpitOdcisk(L0) {', '/* </pulpit-czyste> */')}
    ${wyt(sh, 'function przeniesNaZakladke(id, na) {', 'const zakladkaPod = ')}
    ${wyt(ws, 'function krokWspolny(label, cofnij', '/* ---- the picture of one tab')}
    ${wzory ? wyt(sh, 'function loadSavedInto(', 'function restoreSavedAll(') + wyt(T(drzewo, '45-settings.js'), 'const notatkaZPliku', 'function importReplace(') : ''}
    ${wyt(fb, "const KEY_DOM = 'jaskinia:dom';", 'let domStan = null;')}
    ${wyt(fb, 'function domBaza()', '/* he signed in on a page already open')}
    ${wyt(pdl, 'const pulpitTu = ', 'const pdlRodzaj')}
    ${wyt(pdl, 'const pdlWez = ', 'const pdlWidok')}
    ${nowa ? T(drzewo, '59g-glebia.js') : ''}
    const podlogaOdloz = nic, podlogaStan = () => { if (PDL.zapis) PDL.zapis.wczytaj(); };
    function apply() { podlogaStan(); ${nowa ? 'glPilnuj();' : ''} }
    function setSpace(id) { const sp = store.spaces.find(x => x.id === id) || store.spaces[0]; store.cur = sp.id; space = sp; L = sp.L; if (PDL.zapis) PDL.zapis.wczytaj({ cicho: true, sila: true }); apply(); persist(); }
    ${ust && T(drzewo, '46b-ustawienia.js').includes('function ustPrzed') ? 'ustPrzed();' : ''}
    const zapisaneL = lsGet(KEY); store = loadStore(); if (typeof cofanieWczytaj === 'function') cofanieWczytaj(zapisaneL); onForeign = takeForeign; if (dirty) persistNow(); space = store.spaces.find(x => x.id === store.cur) || store.spaces[0]; L = space.L;
    ${ust ? 'ustStart();' : ''}
    PDL.zapis = ZZ.zapisZakladki({ wez: pdlWez, daj: pdlDaj, powiedz: k => KARTA.toasty.push({ m: 'PEŁNY ' + k }) }); apply();
    /* ręka: te same wywołania co przestrzen/dom.mjs */
    const Z = () => PDL.zapis, reg = () => Z().obraz().regula, dod = () => reg().dodane || {};
    const reka = {
      okno(type = 'notatki', st = {}, x = .1) { const id = uid('w'); commit('okno', L => { L.wins[id] = { type, z: 1, pin: null, st }; L.floats.push({ id, x, y: .1, w: .3, h: .4, anchor: null }); }); return id; },
      zamknijOkno(id) { commit('zamknij', L => closeWin(L, id)); }, oknoNa(id, na) { return przeniesZMenu(id, na); }, oknoRusz(id, x) { commit('ruch okna', L => { const f = L.floats.find(q => q.id === id); if (!f) return false; f.x = x; }); }, oknoStan(id, st) { commit('stan okna', L => { if (!L.wins[id]) return false; L.wins[id].st = { ...L.wins[id].st, ...st }; }); },
      nowyPulpitZakladka(nazwa) { return addSpace(nazwa, { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() }, null, space.id); },
      poloz(wpis, x = 200, y = 200) { const w = POL.czystyWpis(wpis); if (!w) return null; const id = 'd:' + uid('a').toLowerCase().replace(/[^0-9a-z]/g, '').padEnd(8, '0').slice(0, 20), [sz, wy] = POL.wielkoscPolozonej(w); const R1 = POL.polozW(reg(), id, w); Z().aktReki([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x, y, szer: sz, wys: wy, zrodlo: 'reka' } }]); Z().regula(R1); Z().krok('położone'); return dod()[id] ? id : null; },
      zmien(id, zm) { const R1 = reg(); if (!dod()[id]) return false; Z().regula({ ...R1, dodane: { ...R1.dodane, [id]: POL.czystyWpis({ ...R1.dodane[id], ...zm }) } }); Z().krok('zmienione'); return true; },
      przesun(id, x, y) { Z().aktReki([{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { rzecz: id, x, y, zrodlo: 'reka' } }]); Z().krok('przesunięte'); },
      zdejmij(ids) { Z().regula(POL.zdejmijZ(reg(), ids)); Z().krok('zdjęte'); },
      doPulpitu(ids, T1) { const R0 = reg(), w = dod()[T1], m1 = Z().miejsca(), ida = ids.filter(id => id !== T1 && dod()[id]); if (!ida.length || !w) return false; const co = (id, sr) => { const m = m1.get(id), x = R0.dodane[id] || null; return { id, dodane: x, w: (m && m.szer) || 220, h: (m && m.wys) || 150, ...(sr ? { wSrodku: 1 } : {}) }; }; const z = ida.flatMap(id => [co(id), ...(dod()[id].r === 'teczka' ? POL.wTeczce(R0, id).map(q => co(q, true)) : [])]); if (P.przyjmie && !P.przyjmie(w, z)) return false; Z().regula(POL.zdejmijZ(R0, ida)); Z().krok('na pulpit'); P.doPulpitu(w, z); return true; },
      nowyWSrodku(nazwa) { let id = null; P.nowyPulpit(w => { id = reka.poloz({ ...w, n: nazwa || w.n }); return id; }); return id; },
      wejdz(id) { const w = dod()[id]; if (!w || w.r !== 'pulpit') return false; if (w.p === space.id || glSciezka(space).some(s => s.id === w.p)) return false; const sp = glDaj(w); GL.skad[sp.id] = space.id; setSpace(sp.id); return true; },
      wyjdz() { const g = glRodzic(space.id); if (!g) return false; setSpace(g.id); return true; },
      powiel(id, osobno = false) { const sp = store.spaces.find(x => x.id === id), L1 = remapLayout(sp.L, new Set(), store.views); return addSpace(spaceName(sp) + ' (kopia)', osobno ? glOsobno(L1) : L1, sp.preset, id, sp.purpose); },
      zapisz(id) { return saveSpaceState(store.spaces.find(x => x.id === id)); }, plik(id) { return exportText(id ? 'space' : 'all', store.spaces.find(x => x.id === id)); },
      ${sh.includes('function krokNowego(') ? 'kopia(id) { return krokNowego(store.cur, () => powielPulpit(store.spaces.find(x => x.id === id))); }, pusty() { return krokNowego(store.cur, () => addSpace("Pulpit", { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() })); },' : ''}
      ${wzory ? 'zKopii(sp, d) { return ukladZKopii(sp, d); }, zZapisu(id) { return openSaved(id); }, przywroc(z, id) { loadSavedInto(z, id); }, zPliku(tx) { importAdd(parseImport(tx)); return space; },' : ''}
    }; const P = ${nowa ? 'glPowloka()' : '{}'};
    return { reka, dod, POL, get store() { return store; }, get space() { return space; }, get L() { return L; }, setSpace, undo, redo, hist, deleteSpace, restoreTrash, persist, persistNow, noteNew, readBackups, domPrzyjmij, domWspolny, domBaza, lsSet, KEY_DOM, takeForeign, get lastText() { return lastText; }, pusty(v) { domPusty = v; }, scal(f) { scalPodloge = f; }, cofanieZapisz, ${nowa ? 'glWidoczne, glSciezka, glRodzic, glDaj, glWloz, glWyjmij, glCofa: typeof glCofa === "undefined" ? null : glCofa, glWpisy, GL,' : ''} addSpace };
  `;
  const F = new Function('localStorage', 'Date', 'setTimeout', 'clearTimeout', 'KARTA', 'LOS', 'POL', 'ZZ', 'console', kod)(localStorage, Zegar, setT, clrT, karta, S.los, M.pol, M.zz, { error(e) { throw e; }, log() {} });
  Object.defineProperties(karta, Object.getOwnPropertyDescriptors(F)); karta.stan = () => karta.dom && karta.dom.brudne(); karta.obcyZapis = v => { if (v !== F.lastText) F.takeForeign(v); };
  const nigdy = () => new Promise(() => {}), droga = () => (S.siec ? new Promise(r => S.zaplanuj(r, S.siec * (.5 + S.los()))) : new Promise(r => setImmediate(r)));
  const zSieci = async f => { if (karta.martwa) return nigdy(); if (!u.zasieg) throw new Error('brak zasięgu'); const w = f(); await droga(); return karta.martwa ? nigdy() : w; };
  const lokalny = () => { let stan = null; try { stan = JSON.parse(PAM.get('jaskinia:v3') || 'null'); } catch { stan = null; } return { stan, kopie: F.readBackups() }; };
  karta.start = () => {
    F.scal(M.pul.scalPodloge);
    const pulpity = M.pul.pulpityWDomu({ lokalny, baza: () => F.domBaza().baza, czytaj: () => zSieci(() => { const r = S.dom.stan(); if (!r) F.pusty(true); return r ? kop({ id: r.id, wersja: r.wersja, obszar: r.obszar, cechy: r.cechy }) : null; }), zapisz: c => zSieci(() => { const w = S.dom.przyjmij(c); if (S.dziennik) S.dziennik(u.nazwa + '#' + u.karty.indexOf(karta), c, w); return w; }), pobierz: a => zSieci(() => { const w = S.dom.pobierz(a); if (S.dziennik) S.dziennik(u.nazwa + '#' + u.karty.indexOf(karta), { czyta: a.replace(/.*id=/, '').replace(/^rz0+/, 'rz') }, w); return w; }), obszarDomyslny: async () => 'obszar',
      pamiec: { czytaj: () => JSON.parse(PAM.get(M.pul.KLUCZ) || '{}'), pisz: x => PAM.set(M.pul.KLUCZ, JSON.stringify(x)) }, powiedz: () => {} });
    karta.dom = M.dom.stanWDomu({ czyje: 'on', urzadzenie: u.nazwa, teraz: () => S.t, zaplanuj: setT, odwolaj: clrT, lokalny, czytaj: pulpity.czytaj, zapisz: pulpity.zapisz, waga: pulpity.waga, lzejszy: pulpity.lzejszy, powiedz: (kod, x) => karta.mowi.push([kod, x]), przyjmij: F.domPrzyjmij, przodek: F.domBaza, zapisano: F.domWspolny,
      wysylam: s => { const b = F.domBaza(); if (s && s.rev) F.lsSet(F.KEY_DOM, JSON.stringify({ ...b, wyslane: [s.rev, ...(b.wyslane || []).filter(x => x !== s.rev)].slice(0, 6) })); } });
    karta.dom.start().catch(e => { S.blad = e; });
  };
  // zamknięcie: pagehide jak na stronie; potem karta już nic nie robi. zabij: bez pagehide
  karta.zamknij = async () => { F.persistNow(); F.cofanieZapisz(); if (karta.dom) karta.dom.schowaj(); if (S.los() < .5) await S.spokoj(); karta.martwa = true; u.karty.splice(u.karty.indexOf(karta), 1); await S.spokoj(); return karta.sesja; };
  karta.zabij = () => { karta.martwa = true; u.karty.splice(u.karty.indexOf(karta), 1); };
  return karta;
}
// gdzie leży rzecz o tym identyfikatorze: [zakładka, tekst] w żywych zakładkach, koszu i zapisanych
export function gdzie(store, id) { const w = [], szukaj = (sp, skad) => { const x = (((sp.L.podloga || {}).d || {}).regula || {}).dodane; if (x && x[id]) w.push(skad + sp.name + (x[id].tekst !== undefined ? ':' + x[id].tekst : '')); }; for (const sp of store.spaces) szukaj(sp, ''); for (const k of store.trash) if (k.kind === 'space') szukaj(k.data.sp, 'kosz/'); return w; }
