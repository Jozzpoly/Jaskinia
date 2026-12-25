// To, co ustawia, idzie za nim (twarz/jaskinia/15-store.js: ustRazem, partsOf, mergeStores; 46b-ustawienia.js; 25 XII 2026, Opus czatu). Ręka: proby/reka/ustawienia.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tresc } from '../twarz/stan-w-domu.mjs';
const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), clone = (x) => structuredClone(x), PAM = new Map();
const S = new Function('localStorage', 'R', 'FRESH', 'clone', 'ustZmiana', T('10-model.js') + '\n' + T('15-store.js') + '\nreturn { freshStore, partsOf, mergeStores, pierwszyPrzodek, ustRazem, sameParts, lsSet };')(
  { getItem: (k) => PAM.get(k) ?? null, setItem: (k, v) => void PAM.set(k, v), removeItem: (k) => void PAM.delete(k) }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone, () => { S.wolane = (S.wolane || 0) + 1; });
const u = (w, t) => ({ w, t });

test('UZ1. każde ustawienie osobno, wygrywa późniejszy wybór; w tej samej chwili strona, od której przyszło, więc obie kończą z jednym', () => {
  const a = { theme: u('neon', 10), lang: u('pl', 5) }, b = { theme: u('piwnica', 7), lang: u('en', 9), stroj: u({ neon: { ah: 200 } }, 3) };
  assert.deepEqual(S.ustRazem(a, b), { lang: u('en', 9), stroj: u({ neon: { ah: 200 } }, 3), theme: u('neon', 10) });
  assert.deepEqual(S.ustRazem(a, b), S.ustRazem(b, a), 'kolejność stron nic nie znaczy, gdy chwile są różne');
  assert.equal(S.ustRazem({ theme: u('neon', 1) }, { theme: u('piwnica', 1) }).theme.w, 'piwnica');
  assert.equal(S.ustRazem({ motion: u('full', 0) }, { motion: u('less', 1) }).motion.w, 'less', 'to, co Jaskinia włączyła sama, ustępuje każdemu jego wyborowi');
  assert.equal(S.ustRazem({ motion: u('less', 1) }, { motion: u('full', 0) }).motion.w, 'less');
});

test('UZ2. śmieci nie wchodzą, a ktoś bez ustawień niczego nie zabiera', () => {
  const zle = { 'a b': u(1, 1), __proto__: u(1, 1), theme: 'neon', lang: { w: 'en' }, x: u(1, 1), stroj: u('z'.repeat(7000), 5), ok1: u(undefined, 5), dobre: u(0, 0) };
  assert.deepEqual(S.ustRazem(zle), { dobre: u(0, 0) }); assert.deepEqual(S.ustRazem({ dobre: u(1, 2) }, undefined), { dobre: u(1, 2) }); assert.deepEqual(S.ustRazem(null, 'x'), {});
  // nad granicą najpierw odchodzą najstarsze zdjęte, potem najstarsze wybory; żadne po nazwie
  const duzo = Object.fromEntries([...Array.from({ length: 1000 }, (_, i) => ['nazwa' + i, u(i, 5000 + i)]), ...Array.from({ length: 700 }, (_, i) => ['zdjeta' + i, u(null, 9000 + i)]), ['theme', u('neon', 1)]]), z = S.ustRazem(duzo);
  assert.equal(Object.keys(z).length, 1500); assert.equal(z.theme.w, 'neon', 'jego wybór sprzed wieków stoi, bo zdjęte ustąpiły pierwsze'); assert.equal(z.zdjeta0, undefined); assert.ok(z.zdjeta699);
  assert.deepEqual(S.ustRazem({ 'stroj.neon.ah': u(1, 5) }, { 'stroj.neon.ah': u(2, 5) }), S.ustRazem({ 'stroj.neon.ah': u(2, 5) }, { 'stroj.neon.ah': u(1, 5) }), 'z tej samej chwili zawsze to samo, kto by nie scalał');
});

test('UZ3. scalenie dwóch stron, pierwsze spotkanie z domem i strona sprzed 25 XII, która ustawień nie zna', () => {
  const f = S.freshStore(), tu = clone(f), tam = clone(f); tu.ust = { theme: u('neon', 10) }; tam.ust = { theme: u('piwnica', 20), 'cz@kom': u(1.2, 4) };
  assert.deepEqual(S.mergeStores(S.partsOf(f), tu, tam).st.ust, { 'cz@kom': u(1.2, 4), theme: u('piwnica', 20) });
  assert.deepEqual(S.mergeStores(S.pierwszyPrzodek(clone(f)), clone(f), tam, true).st.ust, tam.ust, 'nowe urządzenie bierze je z domu');
  const dawna = clone(tam); delete dawna.ust; const m = S.mergeStores(S.partsOf(tu), tu, dawna); assert.deepEqual(m.st.ust, tu.ust); assert.equal(m.lost.length, 0); assert.equal(S.sameParts(m.st, dawna), false, 'więc ta karta odda je z powrotem do wspólnej pamięci');
});

test('UZ3b. pole, którego ta strona nie zna, przechodzi dalej nietknięte: dodane kiedyś przez nowszą Jaskinię nie ginie przez kartę otwartą od wczoraj', () => {
  const f = S.freshStore(), tu = clone(f), tam = clone(f); tam.zJutra = { a: [1, 2] }; tu.zPojutrza = 7; tu.zJutra = 'stare';
  const m = S.mergeStores(S.partsOf(f), tu, tam).st; assert.deepEqual(m.zJutra, { a: [1, 2] }, 'to, co przyszło z zewnątrz, stoi nad tym, co tu tylko niesiono'); assert.equal(m.zPojutrza, 7);
  assert.equal(m.v, 2); assert.equal(m.cur, tu.cur); const bez = S.mergeStores(S.partsOf(f), tu, clone(f)).st; assert.equal(bez.zJutra, 'stare', 'strona bez tego pola nie zabiera go');
});

test('UZ4. sama zmiana ustawienia jest powodem do zapisu w domu, a ich kolejność nie jest', () => {
  const f = S.freshStore(); f.ust = { theme: u('neon', 1), lang: u('en', 2) }; const g = clone(f); g.ust = { lang: u('en', 2), theme: u('neon', 1) }; assert.equal(tresc(f, null), tresc(g, null)); g.ust.lang = u('pl', 3); assert.notEqual(tresc(f, null), tresc(g, null)); assert.equal(S.sameParts(f, g, false), true, 'ekran się od tego nie przebudowuje'); assert.equal(S.sameParts(f, g), false);
});

test('UZ5. to, co leży pod własnym kluczem, też mówi, że się zmieniło; reszta pamięci nie', () => {
  S.wolane = 0; S.lsSet('jaskinia:przestrzen:strojenie', '{}'); assert.equal(S.wolane, 1); S.lsSet('jaskinia:v3', '{}'); S.lsSet('jaskinia:rozmowa:szkice', '{}'); assert.equal(S.wolane, 1);
});

/* Dwie strony tej samej Jaskini, każda ze swoją pamięcią, wspólny dom. Prawdziwy kod 46b-ustawienia.js i preferencji; okna, rysowanie i ręka są atrapą.
   Każdy przypadek od UZ6 zgubił kiedyś coś jego: znalazła je druga linia przy zgłoszeniu 460 (25 XII 2026) */
function strona({ pamiec = new Map(), zegar = () => Date.now(), tel = false } = {}) {
  const wytnij = (plik, od, doo) => { const x = T(plik), i = x.indexOf(od), j = x.indexOf(doo, i + 1); assert.ok(i >= 0 && j > i, plik + ': ' + od); return x.slice(i, j); };
  const kod = [`const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), clamp = (v, a, b) => Math.min(b, Math.max(a, v)); let store = null, miejsceJa = true, zapisy = 0, czeka = [], trzyma = false, naZywo = false, rysunki = 0, jezyk = 0; const KEY_RUCH_WL = 'ruch', L = { wins: { w1: { type: 'mapa' } } }, RT = new Map();
    const domSpotkany = () => localStorage.getItem('zna-dom') === '1', persist = () => { zapisy++; }, t = x => x, logEv = () => {}, rodzNaloz = () => false, przerysujDane = () => {}, gdyRekaWolna = f => { if (trzyma) czeka.push(f); else f(); }, gdyNiePisze = f => f(), pisze = () => false, applyLook = () => {}, relaunch = () => { jezyk++; }, apply = () => {}, zEff = () => 1, allIds = () => ['w1'], typeOf = () => ({ live: naZywo }), przerysujOkno = () => { rysunki++; }, refreshWin = () => {}, przStrojenieWez = () => {}, document = { dispatchEvent() {} };`,
  wytnij('00-base.js', 'const PREFS_KEY', '/* pv 2 (v6.1)'), 'const prefs = sanitizePrefs((() => { try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"); } catch { return {}; } })());', wytnij('00-base.js', 'function savePrefs()', '\n'),
  wytnij('15-store.js', 'const lsGet', 'const storageOK'), wytnij('15-store.js', 'const UST_ILE', 'function repair('), T('46b-ustawienia.js'),
  `return { prefs, ust: () => store.ust, ruszyl: f => { f(prefs); const p = sanitizePrefs(prefs); for (const k of ['motywy', 'stroj', 'motyw', 'wspolne']) if (p[k] === undefined) delete prefs[k]; Object.assign(prefs, p); savePrefs(); }, zapisz: () => savePrefs(), samo: f => ustSamo(() => { f(prefs); savePrefs(); }), klucz: (k, v) => lsSet(k, v), wpisz: ustWpisz,
    start: ust => { ustPrzed(); store = { ust: ust || {} }; ustStart(); }, wez: ust => { ust = ustBezObcych(ust); if (!ustPoDomu && ustZnaDom()) ustPierwszyRaz(ust); store.ust = ustRazem(store.ust, ust); ustWez(); }, ja: x => { miejsceJa = x; }, wejdz: dom => { miejsceJa = true; ustPierwszyRaz(dom); store.ust = ustRazem(store.ust, dom); localStorage.setItem('zna-dom', '1'); ustWez(); }, trzyma: x => { trzyma = x; if (!x) while (czeka.length) czeka.shift()(); }, naZywo: x => { naZywo = x; }, get zapisy() { return zapisy; }, get rysunki() { return rysunki; }, get jezyk() { return jezyk; } };`].join('\n');
  return new Function('localStorage', 'matchMedia', 'Date', kod)({ getItem: k => pamiec.get(k) ?? null, setItem: (k, v) => void pamiec.set(k, String(v)) }, () => ({ matches: tel }), class extends Date { static now() { return zegar(); } });
}
const motyw = (id, n, o = {}) => p => { p.motywy = { ...(p.motywy || {}), [id]: { n, baza: 'neon', scheme: 'auto', life: 'zielen', zap: { scheme: 'auto', life: 'zielen', stroj: {} }, ...o } }; p.wspolne = p.wspolne || { scheme: p.scheme, life: p.life }; p.motyw = id; p.theme = 'neon'; };
const suwak = (k, n, v) => p => { p.stroj = { ...(p.stroj || {}), [k]: { ...((p.stroj || {})[k] || {}), [n]: v } }; };
const M = 'mabcdefg'; let teraz = 1e6; const zegar = () => (teraz += 1000);

test('UZ6. strona, która tylko stała otwarta, niczego nie wybrała: nowszy suwak, nazwa i zapisany punkt zostają', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); b.start(); a.ruszyl(motyw(M, 'Zimowa noc')); a.ruszyl(suwak(M, 'k', 1.2)); a.ruszyl(suwak(M, 'ah', 200)); b.wez(a.ust()); assert.equal(b.prefs.stroj[M].ah, 200); assert.equal(b.prefs.motyw, M);
  a.ruszyl(suwak(M, 'ah', 320)); a.ruszyl(p => { p.motywy[M].n = 'Noc po poprawkach'; p.motywy[M].zap = { scheme: 'auto', life: 'zielen', stroj: { k: 1.2, ah: 320 } }; });
  const przed = b.zapisy; b.zapisz(); b.zapisz(); assert.equal(b.zapisy, przed, 'zapis preferencji bez zmiany to nie wybór'); a.wez(b.ust()); b.wez(a.ust());
  for (const s of [a, b]) { assert.equal(s.prefs.stroj[M].ah, 320); assert.equal(s.prefs.motywy[M].n, 'Noc po poprawkach'); assert.equal(s.prefs.motywy[M].zap.stroj.ah, 320); }
});

test('UZ7. nasz motyw wybrany później na urządzeniu, które nie znało jeszcze jego motywu, zostaje; jego motyw też nie ginie', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); b.start(); a.ruszyl(motyw(M, 'Zimowa noc')); b.ruszyl(p => { p.theme = 'piwnica'; }); a.wez(b.ust()); b.wez(a.ust());
  for (const s of [a, b]) { assert.equal(s.prefs.theme, 'piwnica'); assert.equal(s.prefs.motyw, undefined); assert.equal(s.prefs.motywy[M].n, 'Zimowa noc'); }
  // a wybrany potem jego motyw na obu włącza jego, razem z jasnością, jaką ma, i oddaje naszym ich własną
  a.ruszyl(p => { p.scheme = 'jasna'; }); a.ruszyl(p => { p.wspolne = { scheme: p.scheme, life: p.life }; p.motyw = M; p.theme = 'neon'; p.scheme = 'ciemna'; p.motywy[M].scheme = 'ciemna'; }); b.wez(a.ust());
  assert.deepEqual([b.prefs.motyw, b.prefs.theme, b.prefs.scheme, b.prefs.wspolne.scheme], [M, 'neon', 'ciemna', 'jasna']);
});

test('UZ8. nazwa i zapisany punkt z jednego urządzenia, jasność i inny suwak z drugiego: stoi wszystko', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); a.ruszyl(motyw(M, 'Noc')); b.start(a.ust());
  a.ruszyl(p => { p.motywy[M].n = 'Noc 2'; p.motywy[M].zap = { scheme: 'auto', life: 'zar', stroj: {} }; }); a.ruszyl(suwak(M, 'ah', 10)); b.ruszyl(p => { p.motywy[M].scheme = 'jasna'; p.scheme = 'jasna'; }); b.ruszyl(suwak(M, 'tc', 2)); a.wez(b.ust()); b.wez(a.ust());
  for (const s of [a, b]) { assert.deepEqual([s.prefs.motywy[M].n, s.prefs.motywy[M].zap.life, s.prefs.motywy[M].scheme, s.prefs.scheme], ['Noc 2', 'zar', 'jasna', 'jasna']); assert.deepEqual(s.prefs.stroj[M], { ah: 10, tc: 2 }); } assert.deepEqual(a.ust(), b.ust());
});

test('UZ9. karta zamknięta zaraz po wyborze i strona od wczoraj, która zapisała preferencje po swojemu: wybór stoi', () => {
  const pamiec = new Map(), a = strona({ pamiec, zegar }); a.start(); a.ruszyl(motyw(M, 'Zimowa noc')); a.ruszyl(p => { p.okna = 'stoja'; }); // stan nie zdążył nigdzie pójść: persist tu nic nie zapisuje
  pamiec.set('jaskinia:prefs', JSON.stringify({ theme: 'jaskinia', pv: 3 })); const b = strona({ pamiec, zegar }); b.start({}); assert.deepEqual([b.prefs.motyw, b.prefs.theme, b.prefs.okna], [M, 'neon', 'stoja']); assert.equal(b.ust()['motywy.' + M + '.n'].w, 'Zimowa noc');
});

test('UZ10. zegar tego urządzenia spóźnia się o godzinę: jego późniejszy wybór i tak jest późniejszy', () => {
  const a = strona({ zegar }), b = strona({ zegar: () => zegar() - 3600e3 }); a.start(); b.start(); a.ruszyl(p => { p.theme = 'neon'; }); b.wez(a.ust()); assert.equal(b.prefs.theme, 'neon'); b.ruszyl(p => { p.theme = 'piwnica'; }); a.wez(b.ust()); assert.equal(a.prefs.theme, 'piwnica');
});

test('UZ11. to, co Jaskinia włącza sama, nie staje nad jego wyborem, a wybrane sprzed 25 XII ustępuje każdemu późniejszemu', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); a.ruszyl(p => { p.motion = 'less'; }); b.start(); b.wez(a.ust()); b.samo(p => { p.motion = 'full'; }); assert.equal(b.prefs.motion, 'less'); assert.equal(b.ust().motion.w, 'less');
  const pamiec = new Map([['jaskinia:prefs', JSON.stringify({ theme: 'kataster', pixels: 'gladkie', pv: 3 })]]), c = strona({ pamiec, zegar }); c.start(); assert.deepEqual([c.ust().motyw, c.ust().pixels], [{ w: 'kataster', t: 1 }, { w: 'gladkie', t: 1 }]); a.ruszyl(p => { p.theme = 'neon'; }); c.wez(a.ust()); assert.deepEqual([c.prefs.theme, c.prefs.pixels], ['neon', 'gladkie']);
});

test('UZ12. pod ręką nic się nie zmienia, a to, co w tym czasie wybrał sam, jest późniejsze', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); b.start(); a.ruszyl(p => { p.theme = 'neon'; p.okna = 'stoja'; }); b.trzyma(true); b.wez(a.ust()); assert.equal(b.prefs.theme, 'jaskinia'); b.ruszyl(p => { p.theme = 'kataster'; }); b.trzyma(false); assert.deepEqual([b.prefs.theme, b.prefs.okna], ['kataster', 'stoja']); a.wez(b.ust()); assert.equal(a.prefs.theme, 'kataster');
  const c = strona({ zegar }); c.start(); c.naZywo(true); a.ruszyl(p => { p.lang = 'en'; p.pixels = 'gladkie'; }); c.wez(a.ust()); assert.deepEqual([c.prefs.lang, c.prefs.pixels, c.jezyk], ['pl', 'gladkie', 0], 'gra w oknie nie staje od nowa przez cudzy język'); c.naZywo(false); c.wez({}); assert.deepEqual([c.prefs.lang, c.jezyk], ['en', 1]);
});

test('UZ13. usunięty motyw znika wszędzie i nie wraca z urządzenia, które tylko stało; cofnięte usunięcie oddaje go całego', () => {
  const a = strona({ zegar }), b = strona({ zegar }); a.start(); a.ruszyl(motyw(M, 'Noc')); a.ruszyl(suwak(M, 'ah', 7)); b.start(a.ust()); a.ruszyl(p => { delete p.motywy; delete p.stroj; delete p.motyw; delete p.wspolne; }); b.zapisz(); b.wez(a.ust()); assert.equal(b.prefs.motywy, undefined); assert.equal(b.prefs.motyw, undefined); assert.equal(b.prefs.stroj, undefined); a.wez(b.ust()); assert.equal(a.prefs.motywy, undefined);
  a.ruszyl(p => { motyw(M, 'Noc')(p); suwak(M, 'ah', 7)(p); }); b.wez(a.ust()); assert.deepEqual([b.prefs.motywy[M].n, b.prefs.motyw, b.prefs.stroj[M].ah], ['Noc', M, 7]);
});

test('UZ14. to, co leży pod własnym kluczem: pokrętło i wyciszony wątek osobno, a zmiana z drugiej karty nie jest wyborem tej', () => {
  const pamiec = new Map(), K = 'jaskinia:przestrzen:strojenie', a = strona({ pamiec, zegar }), b = strona({ pamiec, zegar }), c = strona({ zegar }); a.start(); b.start(); c.start(); a.klucz(K, '{"odczucie.miesistosc":1.5}'); b.ruszyl(p => { p.tips = false; }); assert.equal(b.ust()['strojenie.odczucie.miesistosc'].t, a.ust()['strojenie.odczucie.miesistosc'].t, 'przyszło z kopii, nie jako jego nowy wybór');
  c.klucz(K, '{"wyglad.przestrzen.slady":0}'); c.wez(a.ust()); assert.deepEqual(c.ust()['strojenie.odczucie.miesistosc'].w, 1.5); a.wez(c.ust()); assert.deepEqual(JSON.parse(pamiec.get(K)), { 'odczucie.miesistosc': 1.5, 'wyglad.przestrzen.slady': 0 });
  a.klucz(K, '{"wyglad.przestrzen.slady":0}'); c.wez(a.ust()); assert.equal(c.ust()['strojenie.odczucie.miesistosc'].w, null);
});

test('UZ15. telefon i komputer mają osobny rozmiar i kółko, a motyw, który nie przyszedł cały, nie rysuje strony w kółko', () => {
  const k = strona({ zegar }), f = strona({ zegar, tel: true }); k.start(); f.start(); k.ruszyl(p => { p.cz = 1.3; p.wheel = 'pan'; }); f.wez(k.ust()); assert.deepEqual([f.prefs.cz, f.prefs.wheel], [1, 'zoom']); f.ruszyl(p => { p.cz = 0.9; }); k.wez(f.ust()); assert.equal(k.prefs.cz, 1.3);
  f.wez({ motyw: u(M, 9e12) }); const r = f.rysunki; f.wez({}); f.wez({ tips: u(false, 9e12) }); f.wez({}); assert.equal(f.rysunki, r, 'nieznanego nie próbuje w kółko'); assert.equal(f.prefs.theme, 'jaskinia'); f.wez({ ['motywy.' + M + '.n']: u('Noc', 9e12), ['motywy.' + M + '.baza']: u('neon', 9e12) }); assert.deepEqual([f.prefs.motywy[M].n, f.prefs.motyw, f.prefs.theme], ['Noc', M, 'neon'], 'a gdy dojdzie cały, staje');
});

test('UZ16. pierwszy raz w cudzej przeglądarce: zastaje swoją Jaskinię, a to, co wybrał tu ktoś przed nim, nie idzie na jego urządzenia', () => {
  const jego = strona({ zegar }), pamiec = new Map(), g = strona({ pamiec, zegar }); jego.start(); jego.ruszyl(motyw(M, 'Zimowa noc')); jego.ruszyl(p => { p.okna = 'spokojne'; });
  g.ja(false); g.start(); g.ruszyl(p => { p.theme = 'piwnica'; p.lang = 'en'; p.pixels = 'gladkie'; p.tips = false; }); g.ruszyl(suwak('piwnica', 'ah', 5)); g.ruszyl(motyw('mzzzzzzz', 'Motyw brata')); g.wpisz({ 'rodzina.JV': 'moja:gosc' }); g.wejdz(jego.ust());
  assert.deepEqual([g.prefs.motyw, g.prefs.theme, g.prefs.okna, g.prefs.lang, g.prefs.pixels, g.prefs.tips, g.prefs.stroj], [M, 'neon', 'spokojne', 'pl', 'ostre', true, undefined]); assert.deepEqual(Object.keys(g.prefs.motywy), [M]); assert.deepEqual(g.ust(), jego.ust(), 'do domu nie idzie nic z tego, co było tu przed nim');
  const jutro = strona({ pamiec, zegar }); jutro.start(g.ust()); assert.deepEqual(jutro.ust(), jego.ust(), 'ani przy następnym otwarciu'); jutro.ruszyl(p => { p.pixels = 'gladkie'; }); jego.wez(jutro.ust()); assert.equal(jego.prefs.pixels, 'gladkie', 'a to, co wybierze tu już jako właściciel, idzie za nim');
});

test('UZ17. dom, który nie zna jeszcze żadnego ustawienia (stary telefon pisał ostatni): wybór gościa i tak nie idzie dalej, a jego wygląd sprzed 25 XII idzie z komputera', () => {
  const pamiec = new Map([['jaskinia:prefs', JSON.stringify({ theme: 'kataster', pv: 3 })]]), jego = strona({ pamiec, zegar }), g = strona({ zegar }); g.ja(false); g.start(); g.ruszyl(p => { p.theme = 'piwnica'; p.lang = 'en'; }); g.wejdz({}); assert.deepEqual([g.prefs.theme, g.prefs.lang], ['jaskinia', 'pl']); assert.deepEqual(g.ust(), {});
  jego.start(); jego.wez(g.ust()); g.wez(jego.ust()); assert.deepEqual([jego.prefs.theme, g.prefs.theme, jego.prefs.lang], ['kataster', 'kataster', 'pl']);
});

test('UZ18. nowe urządzenie, on już wszedł, a dom jeszcze nie odpowiedział: to, co ustawił w tej chwili, zostaje, a to, co wybrał tu ktoś przed nim, dalej nie', () => {
  const jego = strona({ zegar }), pamiec = new Map(), g = strona({ pamiec, zegar }); jego.start(); jego.ruszyl(p => { p.theme = 'neon'; p.okna = 'spokojne'; }); g.ja(false); g.start(); g.ruszyl(p => { p.pixels = 'gladkie'; p.theme = 'piwnica'; });
  const po = strona({ pamiec, zegar }); po.start({}); po.ruszyl(p => { p.theme = 'kataster'; p.tips = false; }); po.wejdz(jego.ust()); assert.deepEqual([po.prefs.theme, po.prefs.tips, po.prefs.okna, po.prefs.pixels], ['kataster', false, 'spokojne', 'ostre']); jego.wez(po.ust()); assert.deepEqual([jego.prefs.theme, jego.prefs.tips, jego.prefs.pixels], ['kataster', false, 'ostre']);
});

test('UZ19. dwie karty gościa zostały otwarte, a on wchodzi w trzeciej: nic z wyborów gościa nie idzie na jego urządzenia, obojętnie, która karta napisze ostatnia', () => {
  for (const ostatni of ['gość', 'właściciel']) {
    const jego = strona({ zegar }), pamiec = new Map(), g1 = strona({ pamiec, zegar }), g2 = strona({ pamiec, zegar }), w = strona({ pamiec, zegar }); jego.start(); jego.ruszyl(p => { p.theme = 'kataster'; });
    for (const g of [g1, g2]) { g.ja(false); g.start(); } g1.ruszyl(p => { p.theme = 'piwnica'; p.lang = 'en'; p.tips = false; }); g2.wez(g1.ust()); g2.ruszyl(p => { p.pixels = 'gladkie'; }); g1.wez(g2.ust());
    w.start(clone(g2.ust())); const stare = clone(g1.ust()); w.wejdz(jego.ust()); if (ostatni === 'gość') w.wez(stare); // zapis gościa sprzed wejścia dochodzi po nim
    for (const g of [g1, g2]) g.wez(w.ust()); w.wez(g1.ust()); jego.wez(w.ust());
    for (const s of [jego, w, g1, g2]) assert.deepEqual([s.prefs.theme, s.prefs.lang, s.prefs.tips, s.prefs.pixels], ['kataster', 'pl', true, 'ostre'], ostatni); assert.deepEqual(w.ust(), jego.ust()); assert.deepEqual(g2.ust(), jego.ust());
  }
});

test('UZ20. po gościu otwiera dwie karty naraz: ta, która spotyka dom druga, też nie wnosi wyborów gościa', () => {
  const jego = strona({ zegar }), pamiec = new Map(), g = strona({ pamiec, zegar }); jego.start(); jego.ruszyl(p => { p.okna = 'spokojne'; }); g.ja(false); g.start(); g.ruszyl(p => { p.theme = 'neon'; p.tips = false; });
  const a = strona({ pamiec, zegar }), b = strona({ pamiec, zegar }), zostawione = g.ust(); a.start(clone(zostawione)); b.start(clone(zostawione)); a.wejdz(jego.ust()); b.wez(jego.ust()); a.wez(b.ust()); jego.wez(b.ust());
  for (const s of [jego, a, b]) assert.deepEqual([s.prefs.theme, s.prefs.tips, s.prefs.okna], ['jaskinia', true, 'spokojne']); assert.deepEqual(b.ust(), jego.ust());
});

test('UZ21. zdjęty motyw to jeden wpis, nie dwanaście; „Cofnij” oddaje go całego, a na drugim urządzeniu znika razem z kolorami', () => {
  const a = strona({ zegar }), b = strona({ zegar }), ile = s => Object.keys(s.ust()).filter(k => k.includes(M)).length; a.start(); b.start(); a.ruszyl(motyw(M, 'Zimowa noc')); a.ruszyl(suwak(M, 'k', 1.2)); a.ruszyl(suwak(M, 'ah', 200)); b.wez(a.ust()); assert.equal(b.prefs.stroj[M].ah, 200); assert.ok(ile(a) >= 7);
  const przed = clone({ ...a.prefs }), usun = p => { delete p.motywy[M]; delete p.stroj[M]; p.motyw = undefined; p.theme = 'neon'; }; a.ruszyl(usun); assert.equal(ile(a), 1); b.wez(a.ust()); assert.equal(ile(b), 1); assert.deepEqual([b.prefs.motywy, b.prefs.stroj, b.prefs.motyw], [undefined, undefined, undefined]);
  a.ruszyl(p => { Object.assign(p, clone(przed)); }); b.wez(a.ust()); for (const s of [a, b]) { assert.equal(s.prefs.motywy[M].n, 'Zimowa noc'); assert.deepEqual(s.prefs.stroj[M], { ah: 200, k: 1.2 }); assert.equal(s.prefs.motyw, M); }
  // suwak cofnięty przed usunięciem nie wraca z urządzenia, które stało w tym czasie bez zasięgu
  const c = strona({ zegar }); c.start(); c.wez(a.ust()); a.ruszyl(p => { delete p.stroj[M].k; }); const bezK = clone({ ...a.prefs }); a.ruszyl(usun); a.ruszyl(p => { Object.assign(p, clone(bezK)); }); assert.equal(c.prefs.stroj[M].k, 1.2); a.wez(c.ust()); c.wez(a.ust()); for (const s of [a, c]) assert.deepEqual(s.prefs.stroj[M], { ah: 200 });
  assert.match(T('00-base.js'), new RegExp('strojLiczby = [^\\n]*' + [...T('46b-ustawienia.js').match(/UST_SUWAKI = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map(m => `\\['${m[1]}', `).join('[^\\n]*')), 'te same suwaki, które przyjmują preferencje');
  // sto zrobionych i wyrzuconych: dom bierze najwyżej 60 KB razem z notatkami i układami
  for (let i = 0; i < 100; i++) { const id = 'mz' + [...String(i).padStart(3, '0')].map(c => 'abcdefghij'[c]).join('') + 'qqq'; a.ruszyl(motyw(id, 'Próba ' + i)); a.ruszyl(suwak(id, 'k', 1.1)); a.ruszyl(p => { delete p.motywy[id]; delete p.stroj[id]; p.motyw = undefined; }); } assert.ok(JSON.stringify(a.ust()).length < 6500, 'waży ' + JSON.stringify(a.ust()).length);
});

test('UZ22. dzień wydania: to, co kiedyś zmienił na telefonie, nie przestawia mu rano komputera; komputer idzie na telefon, a rozmiar każdy ma swój', () => {
  const stary = o => new Map([['jaskinia:prefs', JSON.stringify({ pv: 3, ...o })]]), kom = strona({ pamiec: stary({ okna: 'spokojne' }), zegar }), tel = strona({ pamiec: stary({ theme: 'neon', okna: 'stoja', pixels: 'gladkie', cz: 1.2, stroj: { jaskinia: { ah: 40 } } }), zegar, tel: true });
  tel.start(); assert.deepEqual(Object.keys(tel.ust()), ['cz@tel']); kom.start(); kom.wez(tel.ust()); tel.wez(kom.ust()); assert.deepEqual([kom.prefs.theme, kom.prefs.okna, kom.prefs.pixels, kom.prefs.cz, kom.prefs.stroj], ['jaskinia', 'spokojne', 'ostre', 1, undefined]);
  assert.deepEqual([tel.prefs.okna, tel.prefs.theme, tel.prefs.cz], ['spokojne', 'neon', 1.2], 'to, czego na komputerze nigdy nie ruszał, na telefonie zostaje po dawnemu'); tel.ruszyl(p => { p.theme = 'piwnica'; }); kom.wez(tel.ust()); assert.equal(kom.prefs.theme, 'piwnica', 'a nowy wybór z telefonu idzie jak każdy');
});

test('UZ23. czterdziesty pierwszy motyw nie powstaje po cichu, żeby zaraz zniknąć: guzik mówi, że miejsca nie ma', () => {
  const kod = T('46c-motywy.js'), base = T('00-base.js'); assert.match(base, /Object\.keys\(o\)\.length < 40\) o\[k\] = \{ n:/); assert.match(kod, /const MOTYWOW = 40;/); assert.match(kod, /function motywZrob\(punkt\) \{\n {2}if \(Object\.keys\(obj\(prefs\.motywy\)\)\.length >= MOTYWOW\) return/);
});
