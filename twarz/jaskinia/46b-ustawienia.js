/* ---------- what he sets goes with him (25 Dec 2026, Opus czatu) ----------
   His theme, colours, language and habits of the hand lay in the memory of one browser. On the phone, in a new browser or after a cleaned one Jaskinia stood as if he
   had never touched it, while the card of the colours told him „zapisuje się sam” (the review of the week, 25 Dec; his „wracam po miesiącu i młotek leży tam, gdzie leżał,
   na każdym urządzeniu”). Now every setting travels in his state (store.ust, 15-store.js, ustRazem) by itself, with the moment he chose it, and the later choice wins.
   What belongs to the device (how large the interface and the text are, what the wheel does) has one value for his computers and another for his phones.
   Nobody else sets these: what Jaskinia switches by itself (ustSamo) never stands over a choice of his. A guest's stay in his browser, as before. */
const UST_WSZEDZIE = ['theme', 'motyw', 'wspolne', 'scheme', 'life', 'lang', 'motion', 'okna', 'games', 'pixels', 'tips', 'jazdaKolko', 'czatNarz'], UST_URZADZENIA = ['density', 'cz', 'wheel'], UST_ZBIORY = ['stroj', 'motywy']; // each theme's tuning and each theme of his is a setting of its own: two devices tuning two themes do not take anything from each other
const UST_LS = { strojenie: { klucz: 'jaskinia:przestrzen:strojenie', puste: '{}' }, cicho: { klucz: 'jaskinia:rozmowa:cicho', puste: '{}' }, start: { klucz: 'jaskinia:start:otwieraj', puste: '""' } };
const UST_TEL = matchMedia('(pointer: coarse)').matches, ustImie = k => (UST_URZADZENIA.includes(k) ? k + (UST_TEL ? '@tel' : '@kom') : k); // the device, not the width: a narrow window on the computer is no phone
let ustStoi = false, ustCisza = 0; const ustPokazane = new Map(); // what lies under its own key is shared by the tabs at once, so each page remembers which of it it shows
const ustJ = v => JSON.stringify(v === undefined ? null : v);
/* everything he can set here, as it stands on this page now: name -> [value, the value of a page nobody has touched] */
function ustTeraz() {
  const o = {};
  for (const k of [...UST_WSZEDZIE, ...UST_URZADZENIA]) o[ustImie(k)] = [prefs[k] === undefined ? null : prefs[k], PREFS_DEF[k] === undefined ? null : PREFS_DEF[k]];
  for (const z of UST_ZBIORY) for (const k of new Set([...Object.keys(obj(prefs[z])), ...Object.keys(obj(store && store.ust)).filter(n => n.startsWith(z + '.')).map(n => n.slice(z.length + 1))])) o[z + '.' + k] = [obj(prefs[z])[k] === undefined ? null : prefs[z][k], null];
  for (const [k, x] of Object.entries(UST_LS)) { let v = null; const s = lsGet(x.klucz); if (k === 'start') v = s || ''; else { try { v = JSON.parse(s || x.puste); } catch { v = JSON.parse(x.puste); } } o[k] = [v, JSON.parse(x.puste)]; }
  return o;
}
/* he has changed something: what differs from what his state holds is his newest choice. A page still taking in what came (ustWez) or switching something by itself chooses nothing */
function ustZmiana(kiedy = Date.now()) {
  if (!ustStoi || ustCisza || !store) return;
  const ust = { ...obj(store.ust) }; let nowe = false;
  for (const [k, [v, puste]] of Object.entries(ustTeraz())) { const j = ustJ(v); if (ust[k] ? ustJ(ust[k].w) === j : j === ustJ(puste)) continue; if (j.length > UST_ZNAKOW) continue; ust[k] = { w: v, t: kiedy }; nowe = true; }
  for (const k of Object.keys(UST_LS)) ustPokazane.set(k, lsGet(UST_LS[k].klucz));
  if (nowe) { store.ust = ustRazem(ust); persist(); }
}
const ustCicho = f => { ustCisza++; try { f(); } finally { ustCisza--; } };
/* Jaskinia switches something by itself: written down with the weakest moment, under any choice of his */
const ustSamo = f => { ustCicho(f); ustZmiana(0); };
/* from the house or another tab: what stands here gives way to a later choice of his. All at once, one drawing; a change of the language builds the page anew, so it waits for a free hand */
function ustWez() {
  if (!ustStoi || !store) return;
  if (rodzNaloz()) przerysujDane(); // 54e-rodziny.js
  const teraz = ustTeraz(), inne = Object.entries(obj(store.ust)).filter(([k, x]) => teraz[k] && (ustJ(teraz[k][0]) !== ustJ(x.w) || (UST_LS[k] && ustPokazane.get(k) !== lsGet(UST_LS[k].klucz)))); if (!inne.length) return;
  const lang0 = prefs.lang, gest0 = prefs.density, cz0 = prefs.cz, p = { ...prefs };
  ustCicho(() => {
    for (const z of UST_ZBIORY) p[z] = { ...obj(p[z]) };
    for (const [k, x] of inne) { const n = k.split('@')[0], z = UST_LS[k], zb = UST_ZBIORY.find(q => k.startsWith(q + '.')); if (zb) { if (x.w === null) delete p[zb][k.slice(zb.length + 1)]; else p[zb][k.slice(zb.length + 1)] = x.w; } else if (z) lsSet(z.klucz, k === 'start' ? String(x.w || '') : JSON.stringify(x.w)); else if (x.w === null) delete p[n]; else p[n] = x.w; }
    const czyste = sanitizePrefs(p); for (const k of [...UST_WSZEDZIE, ...UST_URZADZENIA, ...UST_ZBIORY]) { if (czyste[k] === undefined) delete prefs[k]; else prefs[k] = czyste[k]; }
    savePrefs();
  });
  for (const k of Object.keys(UST_LS)) ustPokazane.set(k, lsGet(UST_LS[k].klucz));
  logEv(t('ustawienia z innego urządzenia: {0}', inne.map(([k]) => k.split('@')[0]).join(', ')));
  if (prefs.lang !== lang0) { gdyRekaWolna(() => { applyLook(); relaunch(); }); return; }
  applyLook(); B.HOOK.refresh();
  if (prefs.cz !== cz0) for (const [id, rt] of RT) { const w = L.wins[id]; if (w) rt.zoomer.style.zoom = zEff(w); }
  if (prefs.density !== gest0) apply();
  if (inne.some(([k]) => k === 'strojenie')) przStrojenieWez();
  if (inne.some(([k]) => k === 'cicho') && typeof rzRysuj === 'function') rzRysuj();
  for (const id of allIds()) if (L.wins[id].type === 'ustawienia') refreshWin(id);
}
/* once at the start of the page. Choices from before 25 Dec have no moment: they count as the oldest, over a page nobody has touched and under every later one */
function ustStart() {
  ustStoi = true; for (const k of Object.keys(UST_LS)) ustPokazane.set(k, lsGet(UST_LS[k].klucz));
  if (!obj(store.ust).motion && prefs.motion === 'full' && lsGet(KEY_RUCH_WL) === '1') store.ust = ustRazem(store.ust, { motion: { w: 'full', t: 0 } }); // switched on at his first entry, not chosen (45-settings.js)
  ustZmiana(1); ustWez();
}
/* the sentence in the settings: where these go */
const ustZdanie = (calosc = true) => (miejsceJa ? t('To, co tu wybierzesz, idzie za Tobą na każde urządzenie.') + (calosc ? ' ' + t('Rozmiar interfejsu i treści oraz kółko myszy ma osobno komputer, osobno telefon.') : '') : t('To, co tu wybierzesz, zostaje w tej przeglądarce.'));
