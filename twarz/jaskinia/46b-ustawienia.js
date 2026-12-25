/* ---------- what he sets goes with him (25 Dec 2026, Opus czatu) ----------
   His theme, colours, language and habits of the hand lay in the memory of one browser. On the phone, in a new browser or after a cleaned one Jaskinia stood as if he
   had never touched it, while the card of the colours told him „zapisuje się sam” (the review of the week, 25 Dec; his „wracam po miesiącu i młotek leży tam, gdzie leżał,
   na każdym urządzeniu”). Now every setting travels in his state (store.ust, 15-store.js, ustRazem) by itself, with the moment he chose it, and the later choice wins.
   What belongs to the device (how large the interface and the text are, what the wheel does) has one value for his computers and another for his phones.
   Nobody else sets these: what Jaskinia switches by itself (ustSamo) never stands over a choice of his. A guest's stay in his browser, as before.
   Three rules came from the second line (25 Dec), who lost his things in the first version with two open pages:
   1. A setting is the smallest thing his hand moves: one slider, the name of his theme, the place it returns to. Whole objects overwrote each other.
   2. A choice is a change under his hand on this page (ustBylo), not a difference from what came. A page that only stood open chose nothing.
   3. What comes from elsewhere never takes a caret, a game or a press from under his hand. A language chosen elsewhere builds the page anew, so it waits until nothing plays and nobody writes. */
const UST_PROSTE = ['lang', 'motion', 'okna', 'games', 'pixels', 'tips', 'jazdaKolko', 'czatNarz'], UST_URZADZENIA = ['density', 'cz', 'wheel'], UST_MOTYWU = ['n', 'baza', 'scheme', 'life', 'zap'];
const UST_LS = { strojenie: { klucz: 'jaskinia:przestrzen:strojenie', mapa: 1 }, cicho: { klucz: 'jaskinia:rozmowa:cicho', mapa: 1 }, start: { klucz: 'jaskinia:start:otwieraj' } };
const UST_TEL = matchMedia('(pointer: coarse)').matches, ustImie = k => (UST_URZADZENIA.includes(k) ? k + (UST_TEL ? '@tel' : '@kom') : k); // the device, not the width: a narrow window on the computer is no phone
const UST_DOMYSLNE = { motyw: PREFS_DEF.theme, scheme: PREFS_DEF.scheme, life: PREFS_DEF.life, ...Object.fromEntries([...UST_PROSTE, ...UST_URZADZENIA].map(k => [ustImie(k), PREFS_DEF[k] ?? null])) };
let ustStoi = false, ustCisza = 0; const ustBylo = new Map(), ustNieDa = new Map(); // what this page showed last; what came and could not be shown here (a theme that has not come whole), so it is not tried over and over
const ustJ = v => JSON.stringify(v === undefined ? null : ustPorz(v)), ustGrupa = k => UST_LS[k.split('.')[0]] || null;
const UST_ID = /^m[a-z]{7}$/, UST_SUWAKI = ['ah', 'th', 'tc', 'tl', 'k', 'zh', 'zc']; // a theme of his (46c-motywy.js) and what can be tuned in it (00-base.js, strojLiczby)
const ustMoje = k => k in UST_DOMYSLNE || /^motywy\.m[a-z]{7}\.(n|baza|scheme|life|zap)$/.test(k) || /^stroj\.[a-z]{2,16}\.[a-z]{1,3}$/.test(k) || !!ustGrupa(k);
/* A copy under a key of its own, written at once. A page from before 25 December standing open in another tab does not know these settings: it writes the whole state and the preferences
   back without them, here and in the house, and took his own theme with it for good. It does not know this key. And a tab closed in the second after a choice has it written already */
const KEY_UST = 'jaskinia:ustawienia', ustZKopii = () => { try { return ustRazem(JSON.parse(lsGet(KEY_UST) || 'null')); } catch { return {}; } };
function ustKopia() { const k = ustZKopii(); store.ust = ustBezObcych(ustRazem(k, store.ust)); const j = JSON.stringify(store.ust); if (j !== JSON.stringify(k)) lsSet(KEY_UST, j); }
/* A choice made without his door, in a browser that has never met his house, is his brother's, or his own before he came in. It says so itself (g), and once the browser meets the house such
   choices are gone from every tab, also from one the guest left open and from one that writes last (the second line, 25 Dec: a guest's English and Neon went to all his devices) */
let ustDomZnany = false, ustPoDomu = false; // this browser has met his house; this page's own settings have given way to it (ustPierwszyRaz)
const ustZnaDom = () => (ustDomZnany ||= domSpotkany()), ustObca = () => miejsceJa !== true && !ustZnaDom();
const ustBezObcych = ust => (ustZnaDom() ? Object.fromEntries(Object.entries(obj(ust)).filter(([, x]) => !(x && x.g))) : ust);
/* everything he can set here, as it stands on this page now: name -> value. `motyw` is the look that is on, one of ours or one of his; the brightness and the life colours are those of our themes, for a theme of his carries its own */
function ustTeraz() {
  const o = {}, moj = obj(prefs.motywy)[prefs.motyw] ? prefs.motyw : null, nasze = moj ? obj(prefs.wspolne) : prefs;
  o.motyw = moj || prefs.theme; for (const k of ['scheme', 'life']) o[k] = nasze[k] || PREFS_DEF[k];
  for (const k of [...UST_PROSTE, ...UST_URZADZENIA]) o[ustImie(k)] = prefs[k] ?? null;
  for (const [id, m] of Object.entries(obj(prefs.motywy))) for (const p of UST_MOTYWU) if (m[p] != null) o[`motywy.${id}.${p}`] = m[p];
  for (const [id, s] of Object.entries(obj(prefs.stroj))) if (!UST_ID.test(id) || obj(prefs.motywy)[id]) for (const [p, v] of Object.entries(obj(s))) o[`stroj.${id}.${p}`] = v; // the colours of a theme of his that is gone are nobody's
  for (const [n, x] of Object.entries(UST_LS)) { const s = lsGet(x.klucz); if (!x.mapa) { if (s) o[n] = s; continue; } let m = {}; try { m = obj(JSON.parse(s || '{}')); } catch { /* unreadable: nothing set */ } for (const [p, v] of Object.entries(m)) if (v != null) o[`${n}.${p}`] = v; }
  return o;
}
const ustZapamietaj = (teraz, wziete) => { for (const k of new Set([...ustBylo.keys(), ...Object.keys(teraz)])) if (!wziete || !ustGrupa(k) || wziete.has(k)) ustBylo.set(k, ustJ(teraz[k])); }; // what another tab wrote under a key of its own is not shown here until it is taken in
/* His hand has changed something on this page: what is not as it was a moment ago is his newest choice, newer than any he has seen here, whatever the clock of this device says.
   `klucz`: the change lies under a key of its own (lsSet), shared by the tabs at once, so only the page that wrote it chose. kiedy 0: Jaskinia did it by itself */
function ustZmiana(kiedy = Date.now(), klucz = null) {
  if (!ustStoi || ustCisza || !store) return;
  const teraz = ustTeraz(), ust = { ...obj(store.ust) }, obca = ustObca() ? { g: 1 } : {}; let nowe = false;
  for (const k of new Set([...Object.keys(teraz), ...ustBylo.keys()])) {
    const j = ustJ(teraz[k]), g = ustGrupa(k); if ((g ? g.klucz : null) !== klucz || j === (ustBylo.get(k) || 'null')) continue;
    ustBylo.set(k, j); const x = ust[k]; if ((x && (!kiedy || ustJ(x.w) === j)) || j.length > UST_ZNAKOW) continue;
    const m = !x && /^(?:motywy|stroj)\.(m[a-z]{7})\./.exec(k), n0 = m && ust[`motywy.${m[1]}.n`]; // the one entry left of a theme taken away speaks for the moments of all the rest, also those given by a device whose clock runs ahead
    ust[k] = { w: teraz[k] ?? null, t: Math.max(kiedy, x ? x.t + 1 : n0 ? n0.t : 0), ...obca }; nowe = true;
    // a theme taken away and given back („Cofnij”): of what went with it one entry was left (ustRazem), so the sliders it stands without say so again, or an old one would come back from another device
    const id = x && x.w === null && /^motywy\.(m[a-z]{7})\.n$/.exec(k); if (id) for (const p of UST_SUWAKI) { const q = `stroj.${id[1]}.${p}`; if (teraz[q] == null && !ust[q]) ust[q] = { w: null, t: ust[k].t, ...obca }; }
  }
  if (nowe) { store.ust = ustRazem(ust); ustKopia(); persist(); }
}
const ustCicho = f => { ustCisza++; try { f(); } finally { ustCisza--; } };
const ustSamo = f => { ustCicho(f); ustZmiana(0); ustWez(); }; // Jaskinia switches something by itself: the weakest moment, under any choice of his
/* the same thing decided outside this file (the families, 54e-rodziny.js): name -> value, null takes it away */
function ustWpisz(zmiany, kiedy = Date.now()) {
  const ust = { ...obj(store.ust) }, obca = ustObca() ? { g: 1 } : {}; let nowe = false;
  for (const [k, w] of Object.entries(zmiany)) { const x = ust[k]; if (x ? kiedy < 2 || ustJ(x.w) === ustJ(w) : w === null) continue; ust[k] = { w, t: Math.max(kiedy, x ? x.t + 1 : 0), ...obca }; nowe = true; }
  if (nowe) { store.ust = ustRazem(ust); ustKopia(); persist(); } return nowe;
}
/* what stands here otherwise than in his state */
const ustInne = (ust, teraz) => Object.entries(obj(ust)).filter(([k, x]) => ustMoje(k) && ustNieDa.get(k) !== ustJ(x) && (ustJ(teraz[k]) !== ustJ(x.w) || (ustStoi && ustGrupa(k) && (ustBylo.get(k) || 'null') !== ustJ(x.w))));
/* the preferences with these put in; a theme of his needs a name and the theme it grew from, without them it was deleted elsewhere or has not come whole */
function ustZloz(teraz, inne) {
  const w = { ...teraz }, m = {}, s = {}, p = { ...prefs }; for (const [k, x] of inne) w[k] = x.w;
  for (const k of [...UST_PROSTE, ...UST_URZADZENIA]) p[k] = w[ustImie(k)] ?? PREFS_DEF[k];
  for (const [k, v] of Object.entries(w)) { const [a, b, c] = k.split('.'); if (v === null || !c || !ustMoje(k)) continue; if (a === 'motywy') (m[b] ||= {})[c] = v; else if (a === 'stroj') (s[b] ||= {})[c] = v; }
  for (const id of Object.keys(m)) if (!m[id].n || !m[id].baza) delete m[id]; for (const id of Object.keys(s)) if (UST_ID.test(id) && !m[id]) delete s[id];
  const moj = m[w.motyw], nasze = { scheme: w.scheme ?? PREFS_DEF.scheme, life: w.life ?? PREFS_DEF.life };
  Object.assign(p, { motywy: m, stroj: s, motyw: undefined, wspolne: undefined }, moj ? { motyw: w.motyw, theme: moj.baza, scheme: moj.scheme, life: moj.life, wspolne: nasze } : { ...nasze, theme: PREF_CHOICES.theme.includes(w.motyw) ? w.motyw : prefs.theme });
  return sanitizePrefs(p);
}
function ustWloz(teraz, inne) {
  ustCicho(() => {
    const p = ustZloz(teraz, inne); for (const k of [...UST_PROSTE, ...UST_URZADZENIA, 'theme', 'scheme', 'life', 'motyw', 'wspolne', 'motywy', 'stroj']) if (p[k] === undefined) delete prefs[k]; else prefs[k] = p[k];
    savePrefs();
    for (const [n, z] of Object.entries(UST_LS)) { const l = inne.filter(([k]) => ustGrupa(k) === z); if (!l.length) continue; if (!z.mapa) { lsSet(z.klucz, String(l[0][1].w ?? '')); continue; }
      let m = {}; try { m = obj(JSON.parse(lsGet(z.klucz) || '{}')); } catch { /* unreadable: from the beginning */ } for (const [k, x] of l) { const p1 = k.slice(n.length + 1); if (x.w === null) delete m[p1]; else if (p1 !== '__proto__') m[p1] = x.w; } lsSet(z.klucz, JSON.stringify(m)); }
  });
}
/* from the house or another tab: what stands here gives way to a later choice of his */
function ustWez() {
  if (!ustStoi || !store) return; ustKopia();
  if (rodzNaloz()) przerysujDane(); // 54e-rodziny.js
  if (typeof czymGraRysuj === 'function') czymGraRysuj(); // 40-types.js: what a game is played with, learned on another device
  if (ustInne(store.ust, ustTeraz()).length) gdyRekaWolna(ustNaloz);
}
const ustSpokoj = () => !pisze() && !allIds().some(id => typeOf(L.wins[id]).live);
function ustNaloz() {
  const teraz = ustTeraz(), inne = ustInne(store.ust, teraz).filter(([k]) => k !== 'lang' || ustSpokoj()); if (!inne.length) return;
  const lang0 = prefs.lang, gest0 = prefs.density, cz0 = prefs.cz, ma = re => inne.some(([k]) => re.test(k));
  ustWloz(teraz, inne); const po = ustTeraz(); ustZapamietaj(po, new Set(inne.map(([k]) => k))); for (const [k, x] of inne) if (ustJ(po[k]) !== ustJ(x.w)) ustNieDa.set(k, ustJ(x));
  logEv(t('ustawienia z innego urządzenia: {0}', [...new Set(inne.map(([k]) => k.split(/[.@]/)[0]))].join(', ')));
  if (prefs.lang !== lang0) { applyLook(); relaunch(); return; }
  applyLook(); // the colours stand at once; a window he writes in is drawn anew when he leaves it (przerysujOkno, 53-dane-zywe.js)
  if (prefs.cz !== cz0) for (const [id, rt] of RT) { const w = L.wins[id]; if (w) rt.zoomer.style.zoom = zEff(w); }
  if (prefs.density !== gest0) apply();
  if (ma(/^(motyw|scheme|life|games|cz@|density@|motywy\.|stroj\.)/)) for (const id of allIds()) przerysujOkno(id);
  if (ma(/^strojenie\./)) gdyNiePisze(przStrojenieWez);
  if (ma(/^cicho\./) && typeof rzRysuj === 'function') rzRysuj();
  if (ma(/^pixels$/)) document.dispatchEvent(new CustomEvent('jk:pixels'));
  for (const id of allIds()) if (L.wins[id].type === 'ustawienia') refreshWin(id);
  if (ustNieDa.has('motyw') && obj(prefs.motywy)[obj(store.ust.motyw).w]) { ustNieDa.delete('motyw'); ustNaloz(); } // the theme that was missing has come whole
}
/* This browser meets his house for the first time. Somebody may have used it before him (his brother's computer, a guest): what was chosen here then is not his, and he finds his Jaskinia as it
   is in the house, the same as with the layouts (mergeStores, zDomu). What he has set himself since he came in, before the house answered, stays and has its moment (a simulated life of three
   devices found it lost, 25 Dec). Only when the house knows no setting yet does what stood here before him stay too, as the weakest of all */
function ustPierwszyRaz(dom) {
  if (!ustStoi || !store) return; const d = ustRazem(dom), teraz = ustTeraz(), pusty = !Object.keys(d).length, o = {}; ustNieDa.clear(); ustPoDomu = true;
  for (const [k, x] of Object.entries(obj(store.ust))) if (x.g) continue; else if (x.t > 1) o[k] = x; else if (pusty && ustMoje(k)) o[k] = { w: x.w, t: Math.min(x.t, 0.5) };
  store.ust = ustRazem(o); lsSet(KEY_UST, JSON.stringify(store.ust));
  const inne = Object.entries(teraz).filter(([k, v]) => !d[k] && !store.ust[k] && ustJ(v) !== ustJ(UST_DOMYSLNE[k])).map(([k]) => [k, { w: UST_DOMYSLNE[k] ?? null }]);
  if (inne.length) { ustWloz(teraz, inne); ustZapamietaj(ustTeraz()); }
}
/* before anything is drawn: what this browser last knew of his choices stands over the preferences a page from yesterday may have written back */
function ustPrzed() { const ust = ustBezObcych(ustZKopii()), teraz = ustTeraz(), inne = ustInne(ust, teraz); if (inne.length) ustWloz(teraz, inne); }
/* once, at the end of the start. What lies here without a moment (chosen before 25 Dec) counts as the oldest: over a page nobody has touched and under every later choice. It goes with him from
   the computer, where he set Jaskinia up; from a phone only what belongs to phones, or his computer would one morning stand in the colours of a phone he had tried something on in the autumn */
function ustStart() {
  ustPoDomu = ustZnaDom(); ustKopia(); const teraz = ustTeraz(), stare = {}; ustZapamietaj(teraz); ustStoi = true;
  for (const [k, v] of Object.entries(teraz)) if (!store.ust[k] && (!UST_TEL || k.endsWith('@tel')) && ustJ(v) !== ustJ(UST_DOMYSLNE[k]) && !(k === 'motion' && v === 'full' && lsGet(KEY_RUCH_WL) === '1')) stare[k] = v; // the last: switched on at his first entry, not chosen (45-settings.js)
  ustWpisz(stare, 1); ustNaloz(); if (rodzNaloz()) przerysujDane();
}
/* the sentence in the settings: where these go */
const ustZdanie = (calosc = true) => (miejsceJa ? t('To, co tu wybierzesz, idzie za Tobą na każde urządzenie.') + (calosc ? ' ' + t('Rozmiar interfejsu i treści oraz kółko myszy ma osobno komputer, osobno telefon.') : '') : t('To, co tu wybierzesz, zostaje w tej przeglądarce.'));
