/* ---------- workspaces, windows and the hand that arranges them ---------- */
let space = null, L = null;  // the workspace on screen and its layout
const hist = {};             // workspace id -> {undo: [], redo: []} (this card's own; a reload keeps it: cofanieZapisz)
const RT = new Map();        // window id -> runtime parts (element, header, body…)
let root, bar, stage, tabsEl, tabsW, spaceBtn, undoBtn, redoBtn, selBox, statusEl, dropEl, compassEl, closedBox, lensEl, selStyle, dockEl, sheetEl, toastBox;
let rects = { wins: {}, divs: [] };
let phone = false;           // one window at a time (narrow screens)
let drag = null;             // the shell gesture in progress: {cancel()}
const pointer = { x: -1, y: -1 };
const coarse = matchMedia('(pointer: coarse)');

/* ---------- undo ---------- */
const H = () => hist[space.id] || (hist[space.id] = { undo: [], redo: [] });
function pushUndo(label, before) {
  logEv(label);
  const hh = H();
  hh.undo.push({ label, L: before, t: Date.now() });
  if (hh.undo.length > 120) hh.undo.shift();
  hh.redo = [];
  delete space.start; // his hand has been here (15-store.js, startowy)
  updateUndoUI();
}
function commit(label, fn) {
  const before = clone(L);
  if (fn(L) === false) return false;
  if (JSON.stringify(L) === JSON.stringify(before)) return false;
  pushUndo(label, before);
  afterChange();
  return true;
}
/* What a step brings back carries the hour it came back. His other device may have closed the same window, or taken off the same note, in the meantime: without the hour it stands here exactly as
   both devices last had it, „nothing has changed here”, and the closing wins though he has just undone it (Grok Bot, 25 Dec, seeds 1028 and 1048; merged in 15-store.js) */
function zeZnakiemPowrotu(krok) {
  const rz = L1 => obj(obj(obj(obj(L1.podloga).d).regula).dodane), spis = () => new Map(store.spaces.map(sp => [sp.id, new Map([...Object.entries(sp.L.wins), ...Object.entries(rz(sp.L))].map(([id, x]) => [id, (x && x.wr) || 0]))]));
  const byly = spis(), w = krok(), wr = Date.now(); let ile = 0;
  for (const sp of store.spaces) for (const m of [sp.L.wins, rz(sp.L)]) for (const [id, x] of Object.entries(m)) {
    if (!x || typeof x !== 'object') continue; const byl = byly.get(sp.id)?.get(id), ma = byl === undefined ? wr : byl; // the next step back brings a layout from before that hour was written: it goes along
    if (ma && x.wr !== ma) { m[id] = { ...x, wr: ma }; ile++; }
  }
  if (ile) persist(); return w;
}
function undo() { return zeZnakiemPowrotu(cofnijKrok); }
function redo() { return zeZnakiemPowrotu(ponowKrok); }
/* Ctrl+Z of a hand that is in a work goes back through that work and stops at its beginning: the next press took the whole window away, and with it what he was making (an outside hand, 26 Dec, after
   forty-five presses). The arrow at the top still takes the windows back, one by one. A window in which nothing was made yet goes as before */
let poczatekPracyT = 0;
function poczatekPracy() { // true: the next step back would take away the window this work stands in, and that has been said
  const id = L.focus, w = id && L.wins[id], hh = H(), s = hh.undo[hh.undo.length - 1], p = w && typeof zywaOkna === 'function' ? zywaOkna(id) : null, przed = s && s.L && s.L.wins && s.L.wins[id];
  if (!p || !s || !s.L || (przed && przed.type === w.type) || !(p.d.cofniete.length || p.d.kroki.some(k => k.kto === 'ja')) || zywaKolej(false)) return false;
  if (Date.now() - poczatekPracyT > 5000) { poczatekPracyT = Date.now(); jtoast(t('To początek tej pracy. Okna cofa strzałka u góry ekranu.'), null, 5500); } return true;
}
const cofnijKlawiszem = () => { if (!poczatekPracy()) undo(); };
function cofnijKrok() {
  if (startCofa) { startCofa++; return; } // a step of Start is on its way to the house: this one goes after it, in its own turn
  const s0 = H().undo.pop();
  if (!s0) { if (typeof pulpitCofnijPrzejecie === 'function' && pulpitCofnijPrzejecie()) return; jtoast(t('Nie ma czego cofnąć')); return; }
  if (s0.razem) { if (!s0.razem.cofnij()) return cofnijKrok(); if (s0.razem.ponow) { H().redo.push(s0); H().redoT = Date.now(); } updateUndoUI(); return; } // a move that touched more than one tab (59f-wszystkie.js)
  if (!s0.L) { cofnijNaStarcie(s0); return; } // a tile he carried on Start before a reload: the house holds where it was
  if (s0.zapis && !validLayout(s0.L, TYPES)) { H().undo = []; updateUndoUI(); jtoast(t('Nie ma czego cofnąć')); return; } // written by a build whose layouts this one cannot read
  H().redo.push({ label: s0.label, L: clone(L), ...krokZnaki(s0) }); H().redoT = Date.now();
  if (s0.przy) glCofa(s0.przy, s0.L); // what the step put inside another desk comes back from there (59g-glebia.js)
  replaceL(s0.L, s0.zapis);
  logEv(t('cofnięte: {0}', s0.label));
  jtoast(t('Cofnięte: {0}', s0.label));
}
function ponowKrok() {
  if (startCofa) return;
  const s0 = H().redo.pop();
  if (!s0) { jtoast(t('Nie ma czego ponowić')); return; }
  if (s0.razem) { if (!s0.razem.ponow || !s0.razem.ponow()) return ponowKrok(); H().undo.push({ ...s0, t: Date.now() }); updateUndoUI(); return; }
  if (s0.zapis && !validLayout(s0.L, TYPES)) { H().redo = []; updateUndoUI(); jtoast(t('Nie ma czego ponowić')); return; }
  if (s0.przy && !glPrzyjmie(s0.przy, s0.przy.rz.map(r => glDod(L)[r.id]))) { H().redo.push(s0); return; }
  H().undo.push({ label: s0.label, L: clone(L), t: Date.now(), ...krokZnaki(s0) });
  if (s0.przy) glPonow(s0.przy, L);
  replaceL(s0.L, s0.zapis);
  logEv(t('ponowione: {0}', s0.label));
  jtoast(t('Ponowione: {0}', s0.label));
}
function replaceL(nl, zapis) {
  // a step read back after a reload was written without the windows of this card: they stay on the screen
  if (zapis) zOknamiKarty({ spaces: [{ id: space.id, L: nl }], cur: space.id, views: store.views }, oknaKarty({ spaces: [space], views: store.views }));
  space.L = L = nl; afterChange();
}
const krokZnaki = s => ({ ...(s.okno ? { okno: s.okno } : {}), ...(s.start ? { start: s.start } : {}), ...(s.przy ? { przy: s.przy } : {}) }); // whose step it was goes with it both ways

/* ---------- Ctrl+Z past a reload ----------
   The owner's own example of a standard whose lack hurts (16 Nov, of a sketch where Ctrl+Z still took a move back after a reload). The steps go into this
   card's session storage when the page leaves, never into the store with his layouts. At the next start they count only where the saved layout is, letter
   for letter, the one they led to: another tab, his phone or an agent may have changed it meanwhile, and undoing over that would take back their move.
   A tile carried on Start is only named here: its places live in the house, and the house takes them back (cofnijNaStarcie). */
const KEY_COF = 'jaskinia:cofanie', COF_ZNAKOW = 1500000;
const bezPatrzenia = L1 => bezOkienKarty({ spaces: [{ L: L1 }] }).spaces[0].L; // windows of this card alone are never kept (15-store.js)
function cofanieTekst(uklady, historia) {
  const z = {}, ma = uklady.filter(sp => historia[sp.id] && (historia[sp.id].undo.length || historia[sp.id].redo.length));
  for (const sp of ma) {
    const hh = historia[sp.id], teraz = JSON.stringify(bezPatrzenia(sp.L));
    let miejsce = COF_ZNAKOW / ma.length;
    // from the newest: a step that changed nothing but what is not kept is no step, and the oldest ones go first when there is no room
    const wez = kroki => {
      const out = []; let po = teraz;
      for (const k of kroki.slice().reverse()) {
        if (k.razem) { if (k.razem.okno) break; continue; } // its way back lives in this page only; where a window came from another tab or went to it, the older steps are of a layout from before
        if (k.start) { out.push({ label: k.label, t: k.t, start: k.start }); if (k.L) po = JSON.stringify(bezPatrzenia(k.L)); continue; }
        const L1 = JSON.stringify(bezPatrzenia(k.L));
        if (L1 === po) continue;
        if ((miejsce -= L1.length) < 0) break;
        out.push({ label: k.label, t: k.t, ...(k.okno ? { okno: k.okno } : {}), ...(k.przy ? { przy: k.przy } : {}), L: L1 }); po = L1;
      }
      return out.reverse();
    };
    const undo = wez(hh.undo), redo = wez(hh.redo).filter(k => k.L);
    if (undo.length || redo.length) z[sp.id] = { teraz, undo, redo, redoT: hh.redoT };
  }
  return Object.keys(z).length ? JSON.stringify(z) : null;
}
/* zapisane: the store's text as this card finds it, before anything mends it. A step's own layout is checked when it is used (undo), because by then the
   tools of the house have come and a window with one of them is known again */
function cofanieZTekstu(tekst, zapisane) {
  const out = {}; let z = null, st = null;
  try { z = JSON.parse(tekst); st = JSON.parse(zapisane); } catch { return out; }
  if (!z || typeof z !== 'object' || !st) return out;
  for (const sp0 of arr(st.spaces)) {
    const sp = zDrutu(sp0), c = sp && Object.hasOwn(z, sp.id) ? z[sp.id] : null;
    if (!c || JSON.stringify(sp.L) !== c.teraz) continue;
    const wroc = kroki => arr(kroki).map(k => {
      if (!k || typeof k.label !== 'string') return null;
      if (k.start) return { label: k.label, t: +k.t || 0, start: k.start };
      let L1; try { L1 = JSON.parse(k.L); } catch { return null; }
      if (!L1 || (!L1.tree && !L1.podloga) || !L1.wins || typeof L1.wins !== 'object') return null;
      // Start counts its own steps, and what they held went with the page: every layout here names the step it stands at now
      for (const [id, w] of Object.entries(L1.wins)) if (w && w.type === 'przestrzen' && w.st) { const n = sp.L.wins[id]?.st?.krok; if (n === undefined) delete w.st.krok; else w.st.krok = n; }
      if (L1.podloga && L1.podloga.start) L1.podloga.st = { ...L1.podloga.st, krok: ((sp.L.podloga || {}).st || {}).krok || 0 }; // Start under the windows counts them the same way
      const pr = k.przy && typeof k.przy.p === 'string' && Array.isArray(k.przy.rz) && k.przy.rz.every(r => r && typeof r.id === 'string') ? { przy: k.przy } : {}; // what it put inside another desk (59g-glebia.js)
      return { label: k.label, t: +k.t || 0, ...(k.okno ? { okno: k.okno } : {}), ...pr, zapis: true, L: L1 };
    });
    // one step that cannot be read cuts off what came before it: a gap would undo two moves under the name of one
    const cale = kroki => kroki.slice(kroki.lastIndexOf(null) + 1);
    out[sp.id] = { undo: cale(wroc(c.undo)), redo: cale(wroc(c.redo)), redoT: +c.redoT || 0 };
  }
  return out;
}
function cofanieZapisz() {
  try { const tx = cofanieTekst(store.spaces, hist); if (tx) sessionStorage.setItem(KEY_COF, tx); else sessionStorage.removeItem(KEY_COF); } catch { try { sessionStorage.removeItem(KEY_COF); } catch { /* a page without a session starts with nothing to undo, as before */ } }
}
function cofanieWczytaj(zapisane) {
  let tx = null; try { tx = sessionStorage.getItem(KEY_COF); } catch { tx = null; }
  if (tx && zapisane) Object.assign(hist, cofanieZTekstu(tx, zapisane));
}
/* the place of a tile before the reload: Start asks the house for the version before (przestrzen/stan.mjs, cofnijWersje); one version may hold several moves.
   Neon's reading, 24 Dec: a second Ctrl+Z pressed while the house is still answering waits its turn, and a Start that is only loading after the reload is not a closed one */
let startCofa = 0; // 0: nothing on its way; 1: a step of Start; each number more: a Ctrl+Z pressed meanwhile
async function cofnijNaStarcie(s0) {
  const hh = H(), inst = () => PRZ.get(s0.start)?.inst, stoi = () => allIds().includes(s0.start) || (s0.start === 'pulpit-start' && !!(L.podloga && L.podloga.start)); let dalej = false;
  startCofa = 1; updateUndoUI();
  try {
    for (let i = 0; i < 40 && !inst() && stoi(); i++) await new Promise(ok => setTimeout(ok, 100));
    if (!inst() || !inst().cofnijZDomu) {
      if (stoi()) { hh.undo.push(s0); startCofa = 1; jtoast(t('Start jeszcze się wczytuje. Naciśnij Ctrl+Z za chwilę.')); }
      else if (hh.undo.length) dalej = true; // that window is gone: the move before it is next
      else jtoast(t('Nie ma czego cofnąć'));
      return;
    }
    const w = await inst().cofnijZDomu();
    if (w && w.ok) { for (let i = hh.undo.length - 1, n = (w.ruchow || 1) - 1; i >= 0 && n > 0; i--) if (hh.undo[i].start === s0.start && !hh.undo[i].L) { hh.undo.splice(i, 1); n--; } }
    else if (!w || w.powod === 'siec') { hh.undo.push(s0); startCofa = 1; } // the house did not answer: the step waits for the next try, and those pressed meanwhile do not repeat it
  } finally {
    let ile = startCofa - 1 + (dalej ? 1 : 0); startCofa = 0; updateUndoUI();
    while (ile-- > 0 && H() === hh) undo(); // the next of them may be Start's again: then the rest wait for it in the same way
  }
}
function afterChange() { bezPustejPodlogi(L); closeMenusWTle(); apply(); for (const id of allIds()) refreshWin(id); updateUndoUI(); renderDock(); persist(); pasekAdresu(); }
function updateUndoUI() {
  // the arrows of the bar are Ctrl+Z: what goes is the later of a move of the windows and a step in the work under the hand (52f)
  const hh = H(), u = zywaKolej(false) || hh.undo[hh.undo.length - 1] || (typeof pulpitCofka === 'function' ? pulpitCofka() : null), r0 = zywaKolej(true) || hh.redo[hh.redo.length - 1];
  undoBtn.disabled = !u; redoBtn.disabled = !r0;
  undoBtn.title = u ? t('Cofnij: {0} (Ctrl+Z)', u.label) : t('Cofnij (Ctrl+Z): nic do cofnięcia');
  redoBtn.title = r0 ? t('Ponów: {0} (Ctrl+Shift+Z)', r0.label) : t('Ponów (Ctrl+Shift+Z): nic do ponowienia');
  undoBtn.setAttribute('aria-label', undoBtn.title); redoBtn.setAttribute('aria-label', redoBtn.title);
}

/* ---------- helpers ---------- */
const allIds = () => [...leafIds(L.tree), ...L.floats.map(f => f.id)];
const isFloat = id => L.floats.some(f => f.id === id);
/* a tool of the house that is a window has one set of powers, whichever door it came through: the shelf of the Warsztat, a link, an agent's
   version, the list of windows. Behind the shelf Ctrl+Z did not work in any of eleven such tools (Fable's hand, 22 Dec) */
const typeOf = w => (w && w.type === 'przyrzad' && w.st && w.st.gosc && TYPES['g-' + w.st.gosc.id]) || TYPES[w && w.type] || TYPES.wybor;
/* a window that runs something is named after it: a tool when its type can say („Edytor mapy”, not „Przyrząd”), a game by its project. Two games on the strip under Start were
   „Gra” and „Gra” (24 Dec). One name for a window that stands and for one put away */
/* a tool holding a work is called by the work: on a strip with two editors „Edytor mapy, Edytor mapy” said nothing (25 Dec). Until the work itself comes, the list of works knows its name */
const trzymaPrace = w => !!w && !!w.st && (w.type === 'przyrzad' || String(w.type).startsWith(OKNO_PREF));
const nazwaPracyW = w => { if (!trzymaPrace(w)) return null; const n = nazwaPracyOkna(w), p = !n && w.st.zywaDom && praceLista().find(x => x.id === w.st.zywaDom); return n || (p ? lstr(p.nazwa, 60) : null); };
const nazwaOkna = w => { const T = typeOf(w); return (w && w.title) || nazwaPracyW(w) || (w && T.nazwa && T.nazwa(w)) || (w && w.type === 'gra' && R[w.pin || store.sel]?.short) || t(T.name); };
const winTitle = id => nazwaOkna(L.wins[id]);
const nazwaGlowy = id => { const w = L.wins[id], T = typeOf(w); return w && !w.title && (w.type === 'gra' || nazwaPracyW(w)) ? (w.type !== 'gra' && T.nazwa && T.nazwa(w)) || t(T.name) : winTitle(id); }; // on its own bar the project or the work stands right beside, in its chip
const tname = id => '„' + winTitle(id) + '”';
const zEff = w => typeOf(w).noZoom ? 1 : Math.round((w.z || 1) * prefs.cz * 100) / 100;
function innerSize(rt, w) { const z = zEff(w); return { w: rt.body.clientWidth / z, h: rt.body.clientHeight / z }; }
function stageRect() { return stage.getBoundingClientRect(); }
const spaceName = sp => sp.preset && sp.name === PRESETS[sp.preset] ? t(sp.name) : sp.name;

/* ---------- chrome ---------- */
function buildChrome() {
  root = h('div', { class: 'jk' });
  const brand = h('button', { class: 'jk-brand', type: 'button', 'aria-haspopup': 'menu', title: t('Menu Jaskini: ustawienia, zapisane układy, kopie, kosz'), onclick: e => mainMenu(e.currentTarget) },
    h('span', { class: 'mark', 'aria-hidden': 'true' }), h('b', { text: 'Jaskinia' }), h('small', { class: 'jk-ver', text: VER, title: t('Wersja Jaskini: {0}, wydana {1}', VER, builtShort()) }), icon('chev', 12, 'cv'));
  gryEl = h('a', { class: 'jk-gry', hidden: true, title: t('Z powrotem do strony z grami') }, icon('arrowL', 14), h('span', { text: t('Wszystkie gry') }));
  const snap = h('button', { class: 'jk-snap', type: 'button', onclick: e => (hasMiejsce() ? cnOtworz() : snapInfo(e.currentTarget)) }); // its age and „N nowych” open „Co nowego” (57d-co-nowego.js); where the data come from is told there and in the menu under the name
  tabsEl = h('div', { class: 'jk-tabs', role: 'tablist', 'aria-label': t('Twoje układy okien') });
  const addBtn = h('button', { class: 'jk-tab-add', type: 'button', title: hasMiejsce() ? t('Nowy projekt albo układ') : t('Nowy układ'), 'aria-label': hasMiejsce() ? t('Nowy projekt albo układ') : t('Nowy układ'), onclick: e => newSpaceMenu(e.currentTarget) }, icon('plus', 14));
  const allBtn = ibtn('layers', t('Wszystkie pulpity (Alt+W)'), () => wszystkiePulpity(), 'jk-tall'); // 59f-wszystkie.js
  allBtn.append(h('span', { class: 'jk-more', text: t('Więcej') })); // the word shows only when some tabs are not in the bar (zmiescPas)
  tabsW = h('nav', { class: 'jk-tabs-w', 'aria-label': t('Układy') }, tabsEl, allBtn, addBtn);
  spaceBtn = h('button', { class: 'jk-spacebtn', type: 'button', 'aria-haspopup': 'menu', onclick: e => allSpacesMenu(e.currentTarget) });
  undoBtn = ibtn('undo', t('Cofnij'), () => { if (!zywaKlawisz(false)) undo(); }, 'jk-undo');
  redoBtn = ibtn('redo', t('Ponów'), () => { if (!zywaKlawisz(true)) redo(); }, 'jk-redo');
  statusEl = h('div', { class: 'jk-status' });
  selBox = h('div', { class: 'jk-selbox' });
  const helpBtn = h('button', { class: 'jk-help-b', type: 'button', 'aria-label': t('Jak to działa'), onclick: e => openHelp(e.currentTarget) }, icon('help', 15), h('span', { text: t('Jak to działa') }));
  // the whole Jaskinia on the full screen, where the eye looks for it (R3; a blind hand, 16 Dec, did not find it in the menu
  // under the logo); the same as F11 and the menu line
  // not „F11”: the browser's F11 is another full screen, Esc does not end it (second line Muse, 16 Dec)
  fsBtn = document.fullscreenEnabled ? ibtn('max', t('Cała Jaskinia na pełnym ekranie. Esc wraca.'), () => pelnyEkran(), 'jk-fs-b') : null;
  const uwBtn = h('button', { class: 'jk-uw-b', type: 'button', title: t('Powiedz agentom: słowo przypięte do tego, na co patrzysz (Ctrl+.)'), 'aria-label': t('Powiedz agentom'), onclick: e => slowoTeraz(e.currentTarget) }, icon('flag', 15));
  bar = h('header', { class: 'jk-bar' }, gryEl, brand, snap, spaceBtn, tabsW,
    h('div', { class: 'jk-tools' }, statusEl, undoBtn, redoBtn, h('span', { class: 'jk-sep' }), selBox, rozmowaGuzik(), czekaGuzik(), wejsciaGuzik(), uwBtn, fsBtn, helpBtn)); // rozmowaGuzik: what agents say to him (55i-do-ciebie.js); czekaGuzik: what waits for his word (55b-czeka.js)
  stage = h('main', { class: 'jk-stage', 'aria-label': t('Okna') });
  dropEl = h('div', { class: 'jk-drop', hidden: true }, h('span'));
  compassEl = h('div', { class: 'jk-compass', hidden: true }, ['top', 'left', 'center', 'right', 'bottom'].map(z => h('i', { 'data-z': z }, icon(z === 'center' ? 'swap' : 'chev', 14))));
  closedBox = h('div', { class: 'jk-closed-box' });
  lensEl = h('div', { class: 'jk-lens', hidden: true, title: t('Wróć do układu (Esc)'), onclick: () => { if (L.max) toggleMax(L.max); } });
  stage.append(dropEl, compassEl, closedBox, lensEl);
  sheetEl = h('div', { class: 'jk-sheet', hidden: true, role: 'status' });
  dockEl = h('nav', { class: 'jk-dock', hidden: true, 'aria-label': t('Okna tego układu') });
  toastBox = h('div', { class: 'jk-toasts', 'aria-live': 'polite' });
  root.append(bar, stage, sheetEl, dockEl);
  document.body.prepend(root);
  document.body.append(toastBox);
  selStyle = h('style', { id: 'jk-selstyle' });
  document.head.append(selStyle);
  renderSnap();
  if (typeof ResizeObserver === 'function') { let raf = 0; const pas = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(zmiescPas); }); for (const x of [bar, gryEl, brand, snap, bar.querySelector('.jk-tools')]) pas.observe(x); }
  if (document.fonts) document.fonts.ready.then(() => zmiescPas());
}
/* The tabs matter most in the bar (a blind hand, 24 Dec: „Tw”, a second word cut, a sliver of a letter between two arrows), so the others give way first, each step only
   while the tabs still do not all stand: the words by the data (the dot stays and says them in its hint), then the word „Zagraj” and the project's name (their signs stay),
   then the brand's name. Only then the tabs, and whole: as many as go in, the current one among them, and „Więcej” with the list of all of them */
const PAS_KROKI = ['pas-dane', 'pas-znak', 'pas-logo'];
function zmiescPas() {
  if (!tabsW || tabsEl.querySelector('.jk-tab-in, .jk-tab.moving')) return; // a tab being renamed or carried stays where the hand has it
  const tabs = [...tabsEl.querySelectorAll('.jk-tab')];
  bar.classList.remove(...PAS_KROKI); tabsW.classList.remove('over'); for (const b of tabs) { b.hidden = false; b.classList.remove('waska'); }
  if (phone || !tabs.length) return;
  tabsEl.scrollLeft = 0;
  const gap = parseFloat(getComputedStyle(tabsEl).columnGap) || 0, miejsce = () => tabsEl.getBoundingClientRect().width;
  const razem = () => tabs.reduce((s, b) => s + b.getBoundingClientRect().width, gap * (tabs.length - 1));
  const ciasno = () => razem() > miejsce() + 0.5;
  for (const k of PAS_KROKI) { if (!ciasno()) return; bar.classList.add(k); }
  if (!ciasno()) return;
  tabsW.classList.add('over'); // „Więcej” takes its word first, then the tabs are counted
  const W = miejsce(), szer = tabs.map(b => b.getBoundingClientRect().width), cur = Math.max(0, tabs.findIndex(b => b.classList.contains('on')));
  let zajete = szer[cur], pelno = false;
  tabs.forEach((b, i) => { if (i === cur) return; if (!pelno && zajete + gap + szer[i] <= W + 0.5) zajete += gap + szer[i]; else { pelno = true; b.hidden = true; } });
  if (szer[cur] > W + 0.5) tabs[cur].classList.add('waska'); // one name of his own longer than the whole room: it is all that is left to shorten
}
/* how old the snapshot is, said in the bar itself: a day-old snapshot must not pass for today */
function snapAgeText() {
  const age = snapAgeDays();
  if (age < 1 / 24) return t('sprzed chwili');
  if (age < 1) return t('sprzed {0} godz.', Math.max(1, Math.round(age * 24)));
  return t('sprzed {0}', tn(Math.max(1, Math.round(age)), 'dnia', 'dni', 'dni'));
}
function builtShort() { return BUILD.built ? dshort(new Date(BUILD.built.replace('Z', ':00Z'))) : '?'; }
/* the data are no longer a snapshot someone has to refresh: GitHub facts come through the Place, the rest from the facts
   file an automaton recounts every few hours (8 Dec; the owner, 21 Oct: what can be automated should run by itself).
   Since 10 Dec (A1) the house checks GitHub every few minutes by itself, also when nobody looks, and says when it last
   confirmed the data (estate.zrodla.sprawdzone): the bar shows that moment, ticking (53-dane-zywe.js), and whether this page
   hears the house live. Which fields still come from the old Jaskinia's file is said in "O danych", never hidden. */
function agoShort(ms) {
  const sec = (Date.now() - ms) / 1000;
  if (sec < 90) return t('przed chwilą');
  if (sec < 3600) return t('{0} min temu', Math.round(sec / 60));
  if (sec < DAY) return t('{0} godz. temu', Math.round(sec / 3600));
  return ago(Math.round(ms / 1000)); // days as everywhere else: by the calendar
}
/* what the house counts itself and what still comes from the old Jaskinia's file (estate.zrodla.pola, worker/jaskinia-dane.mjs) */
function polaZDomu() {
  const P = D.estate.zrodla && D.estate.zrodla.pola;
  return P && P.repo ? Object.values(P.repo).filter(p => p.dom > 0).map(p => p.nazwa) : [];
}
function polaZPliku() {
  const P = D.estate.zrodla && D.estate.zrodla.pola;
  if (!P) return [];
  const n = P.repozytoriow || 0;
  const r = P.repo ? Object.values(P.repo).filter(p => p.plik > 0).map(p => (p.dom ? t('{0} (w {1} z {2} repo)', p.nazwa, p.plik, n) : p.nazwa)) : [];
  return [...r, ...(P.calosc ? Object.values(P.calosc).filter(p => p.skad === 'plik').map(p => p.nazwa) : [])];
}
function kanalZdanie() {
  return kanalStan === 'na-zywo' ? t('Ta strona słucha domu na żywo: nowe commity i zmiany pojawiają się w oknach bez odświeżania.')
    : kanalStan ? t('Połączenie na żywo z domem jest teraz zerwane; strona próbuje je odnowić, a do tego czasu nowe dane pokaże odświeżenie.')
    : t('Strona czyta dane przy otwarciu; to, co przyszło później, pokaże po odświeżeniu.');
}
/* why the house has been silent about GitHub: it may have used up what it may write in one day on looking there, and looks again after midnight UTC. Then
   it is a pause with an hour, not a fault (the recording of 23 Dec: an amber „dom dawno nie potwierdził danych” over his whole evening) */
const PRZERWA = { t: 0, do: 0 };
function snapPrzerwa() {
  if (Date.now() - PRZERWA.t > 15 * 60e3) {
    PRZERWA.t = Date.now(); fetch('/api/srodowisko/opis?czesci=budzet').then(o => (o.ok ? o.json() : null)).then(d => {
      const b = d && d.budzet, byla = PRZERWA.do; PRZERWA.do = b && b.automat_czeka ? Date.parse(b.dzien + 'T00:00:00Z') + 864e5 || 0 : 0; if (byla !== PRZERWA.do) renderSnap();
    }).catch(() => {});
  }
  return PRZERWA.do > Date.now() ? new Date(PRZERWA.do).toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: 'numeric', minute: '2-digit' }) : null;
}
function renderSnap() {
  const el = bar && bar.querySelector('.jk-snap');
  if (!el) return;
  nowszaPokaz(); // 57e-nowsza.js
  const age = snapAgeDays(), ile = cnIle(), nowe = () => (ile ? h('em', { class: 'snap-n', text: tn(ile, 'nowa rzecz', 'nowe rzeczy', 'nowych rzeczy') }) : null);
  // where the data came from (ladowanie.mjs): the house's document, or the old Jaskinia's file when the house did not answer
  const Z = D.estate.zrodla, skad = !Z ? t('dane') : Z.zlozone === 'dom' ? t('dane z domu') : t('dane ze starej');
  const spr = Date.parse((Z && Z.sprawdzone) || '');
  if (Number.isFinite(spr)) {
    const wiek = (Date.now() - spr) / 864e5;
    // a dot and how long ago: words and amber only when something is wrong (the list of 16 Dec, position 9: an amber sentence stood
    // there every day). The house confirms every 2 minutes: 20 minutes without a confirmation is news, a day means it stands
    const stare = wiek > 20 / 1440, dalej = stare && kanalStan !== 'zerwany' ? snapPrzerwa() : null;
    fill(el, h('i', { class: 'snap-k' + (kanalStan === 'na-zywo' ? ' zywe' : ''), 'aria-hidden': 'true' }), h('b', { text: agoShort(spr) }),
      stare ? h('small', { text: kanalStan === 'zerwany' ? t('bez połączenia z domem') : dalej ? t('nowe commity od {0}', dalej) : t('dom dawno nie potwierdził danych') }) : null,
      nowe());
    el.classList.toggle('stale', stare && !dalej);
    el.classList.toggle('old', wiek > 1);
    el.title = t('Co nowego: kliknij i zobacz.') + ' ' + skad.replace(/^./, c => c.toUpperCase()) + '. ' + (dalej ? t('Dom zużył to, co wolno mu dziś zapisać przy sprawdzaniu GitHuba, i wraca do tego o {0}. Światy, rozmowy i zapisy działają jak zwykle; później przyjdą tylko nowe commity i wydania gier.', dalej)
      : t('Dom sprawdza GitHuba sam co kilka minut, także gdy nikt nie patrzy. Ostatnio potwierdził dane {0}.', dshort(new Date(spr))))
      + ' ' + kanalZdanie() + (polaZPliku().length ? ' ' + t('Część pól jest jeszcze z pliku starej Jaskini: lista w „O danych”.') : '');
    snapKrotko(el);
    return;
  }
  fill(el, h('i', { class: 'snap-k', 'aria-hidden': 'true' }), h('b', { text: snapAgeText() }), h('small', { text: skad }), nowe());
  el.classList.toggle('stale', age >= 1);
  el.classList.toggle('old', age > 7);
  el.title = t('Dane z {0} ({1}). Odświeżają się same; strona czyta je przy otwarciu.', dshort(new Date(SNAP * 1000)), snapAgeText())
    + (Z && Z.zlozone !== 'dom' && Z.blad_domu ? ' ' + t('Dom nie podał danych ({0}), więc są z pliku starej Jaskini.', Z.blad_domu) : '');
  snapKrotko(el);
}
/* when the bar is narrow only the dot stands (zmiescPas), so what was written beside it opens the hint */
function snapKrotko(el) {
  const krotko = [...el.querySelectorAll('b, small, em')].map(x => x.textContent).join(' · ');
  el.setAttribute('aria-label', krotko); el.title = krotko + '\n' + el.title;
}
function srcAge(iso) {
  const ms = Date.parse(iso || '');
  if (!Number.isFinite(ms)) return null;
  const d = (Date.now() - ms) / 864e5;
  return { when: dshort(new Date(ms)), ago: d < 1 / 24 ? t('sprzed chwili') : d < 1 ? t('sprzed {0} godz.', Math.max(1, Math.round(d * 24))) : t('sprzed {0}', tn(Math.max(1, Math.round(d)), 'dnia', 'dni', 'dni')), days: d };
}

/* ---------- layout on screen ---------- */
function apply() {
  if (!stage) return;
  const W = stage.clientWidth, Hh = stage.clientHeight;
  if (!W || !Hh) return;
  const przedRuchem = cialoPrzed(); // where the eye has each window now (58d-cialo.js)
  for (const rt of RT.values()) if (rt.ring) rt.ring.hidden = true; // place() shows the rings of the floats it places
  const was = phone;
  phone = W < NARROW_STAGE || (innerHeight < LOW_STAGE && W < 1000 && matchMedia('(pointer: coarse)').matches);
  hintMiejsce();
  root.classList.toggle('phone', phone); telObrot(phone && innerWidth > innerHeight);
  const ids = allIds(); podlogaStan(); glPilnuj(); // the desk under the windows, when this tab has one (54c-podloga.js), and the desks lying on it (59g-glebia.js)
  for (const id of ids) if (!RT.has(id)) makeWin(id);
  for (const [id, rt] of [...RT]) {
    if (rt.space !== space.id) { if (!rt.el.hidden) miniOdchodzi(id); rt.el.hidden = true; continue; } // its look stays for „Wszystkie pulpity” and the strip (59h-miniatury.js)
    if (!L.wins[id]) { if ((L.closed || []).some(c => c.id === id)) { if (!rt.el.hidden) miniOdchodzi(id); } else MINI.ost.delete(id); if (asleepHere(id)) { rt.el.hidden = true; continue; } dropWin(id); continue; }
    rt.el.hidden = false;
  }
  if (phone) {
    const cur = phoneCurrent();
    for (const id of ids) { RT.get(id).el.classList.toggle('off', id !== cur); RT.get(id).el.classList.remove('behind'); place(id, { x: 0, y: 0, w: W, h: Hh }, false, 0, false); }
    // what lies below the stage (the hint's strip, the dock, the phone's own edge): the sheet and the toasts stand above it
    document.documentElement.style.setProperty('--pod-sceny', Math.max(0, Math.round(innerHeight - stage.getBoundingClientRect().bottom)) + 'px');
    document.documentElement.style.setProperty('--nad-scena', Math.max(0, Math.round(stage.getBoundingClientRect().top)) + 'px');
    rects = { wins: {}, divs: [] };
    drawDividers([]);
  } else {
    for (const id of ids) RT.get(id).el.classList.remove('off');
    const H1 = poleH(); scenaH = Hh; rects = layoutRects(L.tree, W, H1); podStartem = startPodloga(Hh);
    // over a desk a window on the whole field leaves the strip in sight and stands in the pile as any other: what comes to the front after it stands over it. Elsewhere it hides the rest, as before
    const iMax = pulpitTu() && L.max && !L.lens ? L.floats.findIndex(f => f.id === L.max) : -1, nadMax = id => iMax >= 0 && L.floats.findIndex(f => f.id === (czyjBok(id) || id)) > iMax;
    for (const [id, r] of Object.entries(rects.wins)) { place(id, r, false, 0); RT.get(id).el.classList.remove('nawierzchu'); }
    const krokZ = L.floats.length > 9 ? 1 : 2, nad = L.floats.length * krokZ; L.floats.forEach((f, i) => { if (!f.przy) { place(f.id, floatPx(f, W, Hh), true, i * krokZ + (f.gora ? nad : 0), false, nadMax(f.id)); const k = RT.get(f.id).el.classList; k.toggle('przyp', przyLinii(f)); k.toggle('nawierzchu', !!f.gora); } }); // room between two floats for the panel of the lower one
    // a lens (a card double-clicked on the Wall) takes 90% of the screen and leaves the rest showing, dimmed (the owner, 16 Nov)
    if (L.max) place(L.max, L.lens ? { x: W * 0.05, y: Hh * 0.05, w: W * 0.9, h: Hh * 0.9 } : { x: 0, y: 0, w: W, h: H1 }, isFloat(L.max), iMax >= 0 ? iMax * krokZ : -1, true);
    for (const id of ids) RT.get(id).el.classList.toggle('behind', !!L.max && L.max !== id && !L.lens && !nadMax(id));
    bokStan(); // the panels that stand at windows (50b-przy-oknie.js)
    drawDividers(L.max ? [] : rects.divs);
  }
  startPasRysuj(); // the windows over Start, on its lower edge (54b-na-starcie.js)
  drawClosed(W, Hh);
  if (pelnyTel && (!phone || !L.wins[pelnyTel])) pelnyTelefon(null);
  root.classList.toggle('has-max', !phone && !!L.max); root.classList.toggle('pulpit-tu', pulpitTu()); root.classList.toggle('pulpit-pusty', pulpitTu() && !allIds().length);
  root.classList.toggle('has-lens', !phone && !!L.max && !!L.lens);
  if (lensEl) lensEl.hidden = phone || !L.max || !L.lens;
  if (was !== phone) { for (const id of ids) updateHead(id); hideSheet(); logEv(phone ? t('tryb telefonu: jedno okno naraz ({0})', `${W}×${Hh}`) : t('tryb biurka ({0})', `${W}×${Hh}`)); }
  renderDock();
  zmiescPas();
  liveVisibility();
  if (typeof wizytowka === 'function') wizytowka(); // the card of a desk taken over (59f-wizytowka.js)
  cialoPo(przedRuchem);
}
let fsBtn = null;
function pelnyEkran() {
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => jtoast(t('Przeglądarka nie pozwoliła na pełny ekran; F11 robi to samo.')));
}
document.addEventListener('fullscreenchange', () => {
  if (!fsBtn) return;
  const on = !!document.fullscreenElement;
  fsBtn.replaceChildren(icon(on ? 'restore' : 'max'));
  fsBtn.title = on ? t('Wyjdź z pełnego ekranu (Esc)') : t('Cała Jaskinia na pełnym ekranie. Esc wraca.');
  fsBtn.setAttribute('aria-label', fsBtn.title);
});
/* On a phone a tab that is a desk shows the desk first, as the screen with the icons, and the windows from the row below, one at a time (telOkno: the one that stands over it; this card's own) */
let telOkno = null;
function phoneCurrent() { const ids = allIds(); return pulpitTu() ? (ids.includes(telOkno) ? telOkno : null) : ids.includes(L.focus) ? L.focus : ids[0]; }
function telPulpit() { telOkno = null; apply(); hideSheet(); }
/* a floating window goes wherever the hand takes it, past any edge too (the owner, 8 Dec 05:14: he could not move a window
   all the way); the old kept 90 px on screen. Asking for the same kind again, or Ctrl+Z, brings it back. */
let scenaH = 0, podStartem = 0; // scenaH: the height of the stage, podStartem: how high the strip under Start stands at the bottom of the stage (54b-na-starcie.js), read once in apply()
const poleF = (f, Hh) => (przyLinii(f) ? Hh - podStartem : Hh); // a window on a half, or in a corner, ends above that strip, as above a taskbar (10-model.js, MIEJSCA)
function floatPx(f, W, Hh) {
  if (f.odSiatki) return { x: f.x * W, y: f.y * Hh, w: f.w * W, h: f.h * Hh }; // let go of the grid: to the pixel, also when it is smaller than a free window starts
  const H1 = poleF(f, Hh), w = Math.min(W, Math.max(Math.min(260, W), f.w * W)), hh = Math.min(H1, Math.max(Math.min(150, H1), f.h * H1)), x = f.x * W, y = f.y * H1;
  if (!przyLinii(f)) return { x, y, w, h: hh };
  const x0 = Math.round(x), y0 = Math.round(y); return { x: x0, y: y0, w: Math.round(x + w) - x0, h: Math.round(y + hh) - y0 }; // whole pixels counted by the edges: two halves of an odd width share one line
}
/* it keeps the place it has on the screen and stops belonging to an edge */
function odKrawedzi(f, W, Hh) { if (!przyLinii(f)) { delete f.przed; delete f.odSiatki; return; } const p = floatPx(f, W, Hh); delete f.przed; Object.assign(f, { x: p.x / W, y: p.y / Hh, w: p.w / W, h: p.h / Hh }); }
/* a float that is not fully on screen comes in just as far as it has to */
function floatIntoView(id) {
  const f = L.floats.find(x => x.id === id), W = stage.clientWidth, Hh = stage.clientHeight;
  if (!f || !W || !Hh) return false;
  const p = floatPx(f, W, Hh), x = clamp(p.x, 0, Math.max(0, W - p.w)), y = clamp(p.y, 0, Math.max(0, Hh - p.h));
  if (Math.abs(x - p.x) < 1 && Math.abs(y - p.y) < 1) return false;
  f.x = x / W; f.y = y / Hh;
  return true;
}
/* A float's edges catch the hand also just outside it, as a desktop window's do (a blind hand, 16 Dec: 1–2 px beside the
   corner the press went to the tile under it). The ring stands in the stage at the float's height, 6 px wide, and starts
   the same stretching as the edges inside (resizeDown). Hidden with the float, on the phone and under a maximised window. */
const RING = 6;
function ringFor(id, rt) {
  if (rt.ring) return rt.ring;
  rt.ring = h('div', { class: 'fring', 'aria-hidden': 'true' });
  for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const s = h('i', { class: 'fr fr-' + d });
    // the hand on the ring takes the window as on its edges inside: it comes to the top and gets the keyboard (second line
    // Muse, 16 Dec: a covered window could be stretched from under another, the keyboard stayed elsewhere)
    rt.ring.append(uchwytOkna(s, id, d, e => { if (e.button === 0 && L.wins[id]) { focusWin(id); if (isFloat(id)) raiseFloat(id); } }));
  }
  stage.append(rt.ring);
  return rt.ring;
}
function place(id, r, float, zi, maxed = false, nadMax = false) {
  const rt = RT.get(id);
  if (!rt) return;
  if (float && !maxed && !phone && (!(L.max && L.max !== id) || nadMax)) {
    const ring = ringFor(id, rt), rs = ring.style;
    rs.left = Math.round(r.x) - RING + 'px'; rs.top = Math.round(r.y) - RING + 'px';
    rs.width = Math.round(r.w) + 2 * RING + 'px'; rs.height = Math.round(r.h) + 2 * RING + 'px'; rs.zIndex = String(10 + zi);
    ring.hidden = false;
  } else if (rt.ring) rt.ring.hidden = true;
  const st = rt.el.style;
  st.left = Math.round(r.x) + 'px'; st.top = Math.round(r.y) + 'px'; st.width = Math.round(r.w) + 'px'; st.height = Math.round(r.h) + 'px';
  st.zIndex = maxed && zi < 0 ? 30 : float ? String(10 + Math.max(0, zi)) : '';
  // a window that comes down to the lower edge of a desk has the strip over that edge: what it shows ends above it, and its frame stays where it was
  const pod = float && !maxed && !phone && podStartem && pulpitTu() && Math.abs(r.y + r.h - scenaH) < 2; if (pod !== !!rt.podPasem) { rt.podPasem = pod; rt.el.style.setProperty('--pod-pasem', pod ? PP_PAS + 'px' : '0px'); }
  rt.el.classList.toggle('float', !!float && !maxed);
  rt.el.classList.toggle('maxed', !!maxed);
  rt.rect = r;
}
const divEls = new WeakMap();
function drawDividers(divs) {
  const keep = new Set(), hit = coarse.matches ? 22 : 10;
  for (const dv of divs) {
    let el = divEls.get(dv.node);
    if (!el || !el.isConnected) {
      el = h('div', { class: 'jk-div', role: 'separator', tabindex: 0, 'aria-label': t('Granica między oknami. Przeciągnij, żeby zmienić proporcje; dwuklik wyrównuje; strzałki przesuwają.') });
      el.addEventListener('pointerdown', e => divDown(e, el));
      // the cursor tells a crossing before the press: both ways
      el.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !drag) el.classList.toggle('kz', !!krzyzowka(el, e.clientX, e.clientY)); });
      el.addEventListener('pointerleave', () => el.classList.remove('kz'));
      el.addEventListener('dblclick', () => { const n = el._dv.node; commit(t('wyrównanie dwóch części'), () => { n.r = 0.5; }); });
      el.addEventListener('keydown', e => {
        const dv0 = el._dv, k = e.key, step = e.shiftKey ? 0.1 : 0.02;
        const dir = (dv0.d === 'row' && k === 'ArrowLeft') || (dv0.d === 'col' && k === 'ArrowUp') ? -1 : (dv0.d === 'row' && k === 'ArrowRight') || (dv0.d === 'col' && k === 'ArrowDown') ? 1 : 0;
        if (!dir) return;
        e.preventDefault();
        commit(t('zmiana proporcji okien'), () => { dv0.node.r = shareAt(dv0, (dv0.node.r + dir * step) * (dv0.span - GAP)); });
        requestAnimationFrame(() => divEls.get(dv0.node)?.focus());
      });
      divEls.set(dv.node, el);
      stage.append(el);
    }
    el._dv = dv;
    el.className = 'jk-div ' + (dv.d === 'row' ? 'jk-dv' : 'jk-dh') + (el.classList.contains('on') ? ' on' : '');
    el.setAttribute('aria-orientation', dv.d === 'row' ? 'vertical' : 'horizontal');
    el.setAttribute('aria-valuenow', String(Math.round(dv.node.r * 100)));
    if (dv.d === 'row') Object.assign(el.style, { left: (dv.x + dv.w / 2 - hit / 2) + 'px', top: dv.y + 'px', width: hit + 'px', height: dv.h + 'px' });
    else Object.assign(el.style, { left: dv.x + 'px', top: (dv.y + dv.h / 2 - hit / 2) + 'px', width: dv.w + 'px', height: hit + 'px' });
    keep.add(el);
  }
  for (const el of stage.querySelectorAll('.jk-div')) if (!keep.has(el)) el.remove();
}

/* ---------- a guest who came by a link ----------
   Jozz, 1 Nov: a side of Jaskinia for friends, people who have nothing to do with AI; 6 Dec: „kliknięcie wejdź dalej, wejdź
   głebiej”. A friend with a link sees the one thing it leads to, big; „Wróć do układu” would send him back to a layout he has never
   seen. Until he leaves that view for the first time, the way out is called „Wejdź głębiej”. When he came from the page with the
   games (public/index.html, it leaves its own address for this tab), the way back to it stands in the top left corner,
   where a way back is looked for (a blind hand, 24 Dec: on the phone it found none and took the browser's). */
let gryEl, zLinku = false, drzwiStart = Promise.resolve(false); // drzwiStart: the first answer of the door, whose browser this is
const goscZLinku = () => zLinku && miejsceJa === false; // null: the door has not answered yet, and it may be Jozz himself
const powrotNapis = () => (goscZLinku() ? t('Wejdź głębiej') : t('Wróć do układu'));
// the way back to the page he came from (a path of this very house, nothing else); a guest who came by a link to one game has not seen that page yet: for him it is the main address
const zGierZnak = () => { if (miejsceJa !== false || !hasMiejsce()) return ''; try { const a = sessionStorage.getItem('jaskinia:z-gier') || ''; return /^\/(?!\/)[\w./-]*$/.test(a) ? a : ''; } catch { return ''; } };
const zGier = () => zGierZnak() || (miejsceJa === false && hasMiejsce() ? '/' : '');
// a link to one game: for him it takes the whole field, not a window in the middle of a cockpit he has never seen
function goscNaCalePole() {
  if (zLinku) drzwiStart.then(() => {
    const id = L.focus, w = L.wins[id]; if (!goscZLinku() || !w || w.type !== 'gra' && !narzedzieOkna(w) || w.st && w.st.oglad || space && pulpitC(space)) return; // a desk somebody laid out is seen whole: one window over it would hide the rest and the card
    if (phone) { if (pelnyTel !== id) pelnyTelefon(id, true); } else if (L.max !== id) toggleMax(id);
  });
}
/* The bar names the thing under his hand, so after a reload a page he is already at home in has the address of a link too. It is a link only when he comes with it, or
   when he reloads before he has gone deeper. The browser does not tell the two apart (/rzecz/… comes in through a page of its own), so this card leaves itself the
   address it stood at */
const KEY_ZL = 'jaskinia:z-linku', KEY_PASEK = 'jaskinia:pasek', kluczAdresu = x => (/[0-9a-z]{26}/.exec(x) || [x])[0];
function przyszedlZLinku(v) {
  let stal = null, z = null; try { stal = sessionStorage.getItem(KEY_PASEK); z = sessionStorage.getItem(KEY_ZL); } catch { /* a page without a session: a link, as before */ }
  const tak = stal !== kluczAdresu(v) || z === '1'; if (tak) try { sessionStorage.setItem(KEY_ZL, '1'); } catch { /* as above */ }
  return tak;
}
const pasekZapisz = () => { try { sessionStorage.setItem(KEY_PASEK, kluczAdresu(location.pathname.startsWith('/rzecz/') ? location.pathname : readHash(location.hash))); } catch { /* as above */ } };
function wszedlGlebiej() { if (!zLinku) return; zLinku = false; try { sessionStorage.removeItem(KEY_ZL); } catch { /* nothing was kept */ } for (const x of allIds()) updateHead(x); if (miejsceJa === false) firstHint(); }
function drogaDoGier() { const a = phone ? zGierZnak() : zGier(); // a phone's bar has room for it only when he came that way; elsewhere it stands above the game
  gryEl.hidden = !a; if (a) gryEl.href = a; root.classList.toggle('z-gier', !!a); }
/* ---------- a window ---------- */
function makeWin(id) {
  const el = h('section', { class: 'win', 'data-id': id });
  const typeBtn = h('button', { class: 'wtype', type: 'button', 'aria-haspopup': 'menu', title: t('Zmień, co pokazuje to okno'), onclick: e => typeMenu(id, e.currentTarget) });
  const ctx = h('div', { class: 'wctx' });
  const zv = h('button', { class: 'wzv', type: 'button', title: t('Powiększenie zawartości okna. Kliknij: 100%.'), onclick: () => setZoom(id, 1) });
  const zoomBox = h('span', { class: 'wzoom' }, ibtn('minus', t('Oddal zawartość okna'), () => zoomBy(id, -0.1)), zv, ibtn('plus', t('Przybliż zawartość okna'), () => zoomBy(id, 0.1)));
  const bFl = ibtn('float', t('Wyjmij: niech pływa nad resztą'), () => czyjBok(id) ? bokOdczep(id) : isFloat(id) ? dock(id) : floatWin(id), 'b-fl');
  const bMx = ibtn('max', t('Na cały ekran (Ctrl+Spacja)'), () => toggleMax(id), 'b-mx');
  const bPn = ibtn('info', t('Panel z kartą projektu (N)'), () => { if (!bokTu(id)) panelNPrzelacz(id); else if (bokOkna(id)) bokZamknij(id); else bokPrzelacz(id); }, 'b-pn');
  const tools = h('div', { class: 'wtools' }, zoomBox,
    ibtn('splitRow', t('Podziel: nowe okno obok'), () => split(id, 'right'), 'b-sr'),
    ibtn('splitCol', t('Podziel: nowe okno pod spodem'), () => split(id, 'bottom'), 'b-sc'),
    bPn, bFl, bMx, ibtn('more', t('Więcej: menu okna'), e => winMenu(id, e.currentTarget), 'b-more'), ibtn('minim', t('Zminimalizuj'), () => minimalizuj(id), 'b-min'), ibtn('close', t('Zamknij okno'), () => closeW(id), 'b-x'));
  const back = h('button', { class: 'wback', type: 'button', title: t('Wróć do układu (Esc)'), onclick: () => toggleMax(id) }, icon('restore', 14), h('span', { text: t('Wróć do układu') }));
  // shown only while a game in this window holds the keyboard (klawiszeGry below), that is while the hand is over it: the
  // hand coming onto this bar already gives the keys back, so it says where they are and how they come back
  const gk = h('button', { class: 'wgk', type: 'button', title: t('Klawiaturę ma gra, póki ręka jest nad nią: Ctrl+Spacja i Esc idą wtedy do gry. Ręka na tym pasku albo na innym oknie oddaje klawisze Jaskini.'), onclick: () => setTimeout(klawiszeGry, 0) },
    icon('keyboard', 13), h('span', { text: t('Klawisze ma gra') }));
  // a field being written in kept the keys with the hand over a game: the bar says what a click in the game does (the
  // game's own buttons stay uncovered: a blind hand, 16 Dec: a tip over the game hid „Smooth” and „Grid OFF”)
  const gkPod = h('span', { class: 'wgk-pod', 'aria-hidden': 'true' }, icon('keyboard', 13), h('span', { text: t('Piszesz w polu: klik w grę da jej klawisze') }));
  const head = h('header', { class: 'whead' }, typeBtn, ctx, gk, gkPod, back, tools);
  const zoomer = h('div', { class: 'wz' });
  const body = h('div', { class: 'wbody' }, zoomer);
  el.append(head, body); glowaRO?.observe(ctx); glowaRO?.observe(head);
  for (const d of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
    const fh = h('div', { class: 'fh fh-' + d, 'aria-hidden': 'true' });
    uchwytOkna(fh, id, d);
    el.append(fh);
  }
  head.addEventListener('pointerdown', e => headDown(e, id));
  head.addEventListener('contextmenu', e => { if (e.target.closest('input, textarea, select')) return; e.preventDefault(); winMenu(id, null, { x: e.clientX, y: e.clientY }); });
  // a double click anywhere on the bar, the window's name included, takes it to the whole screen and back (a blind hand,
  // 15 Dec: on the name it did nothing, so the same gesture worked or not by where it landed); the menu the name's first
  // click opened has closed again on the second
  head.addEventListener('dblclick', e => {
    if (phone || (!e.target.closest('.wtype') && e.target.closest('button, select, input, a, label'))) return;
    closeMenus(); toggleMax(id);
  });
  el.addEventListener('pointerdown', e => {
    const was = L.focus === id, ty = L.wins[id]?.type;
    // a game's keys go with the hand (ramkaZTarcza below): a press on its window's bar leaves them with the Jaskinia, so
    // Ctrl+Space there takes the game to the whole screen; an instrument still takes them from a press on its frame
    focusWin(id, ty === 'gra'); if (isFloat(id)) raiseFloat(id);
    if (was && (ty === 'przyrzad' || typeOf(L.wins[id]).okno) && !e.target.closest('button, a, input, textarea, select')) setTimeout(() => focusGame(id), 0); // a window from the house is an instrument too (52d-okno-rzecz.js)
  }, true);
  el.addEventListener('wheel', e => {
    const w = L.wins[id];
    if (!w || typeOf(w).noZoom) return; // the wall zooms its own view
    // over the map the wheel itself zooms, to the hand, as on the wall (R6, his words 16 Nov: „kółko przybliża do kursora”;
    // a blind hand, 16 Dec: the wall and the map had two rules for one hand); over the rest it scrolls, Ctrl+wheel zooms
    const reka = !e.ctrlKey && typeOf(w).wheelZoom;
    if (!e.ctrlKey && !reka) return;
    e.preventDefault();
    // one stop of any wheel counts the same: a wheel that counts in lines or pages (Firefox) gave a stop of 3 that the
    // rounding swallowed (Muse's second line on #260, 16 Dec); the Przestrzeń counts so, and the wall too (it counted only
    // lines until a second line on a letter found it, the same day)
    const dy = clamp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), -120, 120), f = Math.exp(-dy * 0.0011);
    // each stop adds to where the zoom is going, not to the rounded zoom (celZoomu: a trackpad's many small stops)
    // the wheel over the map glides
    if (reka) { zoomPlynnieOkno(id, Math.max(1, celZoomu(id) * f), e.clientX, e.clientY); return; }
    // Ctrl + wheel over the map glides too from 100% up (a blind hand, 16 Dec: Ctrl + wheel stepped 14% in one frame, his
    // „bardzo skokowo”); below 100% the map is drawn anew for each zoom, so there it steps, with the project under the hand
    if (typeOf(w).wheelZoom && celZoomu(id) * f >= 1 && (w.z || 1) >= 1) { zoomPlynnieOkno(id, celZoomu(id) * f, e.clientX, e.clientY); return; }
    // Ctrl + wheel over a window of text glides too and holds what is under the hand (a blind hand, 16 Dec: the Kataster
    // grew from its corner, the line under the pointer went away); a window drawn for its size steps as before
    if (!typeOf(w).sized) { zoomPlynnieOkno(id, celZoomu(id) * f, e.clientX, e.clientY, 0.5); return; }
    zoomToHand(id, celZoomu(id) * f, e.clientX, e.clientY);
  }, { passive: false });
  // two fingers over a window zoom its content, like Ctrl + wheel on the desk (the page itself never zooms: 05_MOBILE 01:03)
  let pin = null;
  const span = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1;
  body.addEventListener('touchstart', e => {
    const w = L.wins[id];
    if (e.touches.length === 2 && w && !typeOf(w).noZoom) pin = { d0: span(e), z0: w.z || 1 };
  }, { passive: true });
  body.addEventListener('touchmove', e => {
    if (!pin || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    setZoom(id, pin.z0 * span(e) / pin.d0, true);
  }, { passive: false });
  const pinEnd = e => { if (pin && e.touches.length < 2) pin = null; };
  body.addEventListener('touchend', pinEnd, { passive: true });
  body.addEventListener('touchcancel', pinEnd, { passive: true });
  const ro = new ResizeObserver(() => { const rt = RT.get(id); if (!rt) return; clearTimeout(rt.timer); rt.timer = setTimeout(() => { if (RT.get(id) && L.wins[id] && rt.space === space.id) refreshWin(id); }, 120); });
  ro.observe(body);
  stage.insertBefore(el, dropEl);
  const rt = { id, el, head, typeBtn, ctx, tools, back, zoomer, body, ro, zv, bFl, bMx, bPn, key: null, view: null, timer: 0, space: space.id, busy: false, pending: false, disposers: [], onSel: null };
  RT.set(id, rt);
  panelNStart(id); if (polkaOtwarta(id)) polkaStart(id);
  return rt;
}
function dispose(rt) { const ds = rt.disposers.splice(0); for (const f of ds) { try { f(); } catch (err) { console.error(err); } } rt.onSel = null; rt.onSt = null; }
function dropWin(id) { const rt = RT.get(id); if (!rt) return; przerwijZoom(id); celReki.delete(id); dispose(rt); rt.ro.disconnect(); rt.pnDispose?.(); rt.ptDispose?.(); rt.el.remove(); rt.ring?.remove(); RT.delete(id); }
function wantKey(id) {
  const w = L.wins[id], T = typeOf(w), rt = RT.get(id);
  const repo = T.follows ? (w.pin || store.sel) : null;
  // a running page is rebuilt only when what it runs changes, never for the language, the zoom or the window's size
  if (T.live) return JSON.stringify([w.type, T.okno ? null : repo, T.liveKey ? T.liveKey(w.st, id) : w.st]); // a window from the house hears the project, it is not reloaded for it
  let sz = '';
  // a window that draws itself for its zoom (the map) draws the same picture at every zoom from 100% up, only bigger: the
  // zoom then needs no new drawing (R14 on the map: each wheel stop redrew the map for a quarter of a second, 16 Dec)
  const zw = T.zoomKey ? zEff(w) : 0, rosnie = T.zoomKey && zw >= 1;
  if (T.sized) { const s0 = rosnie && rt ? calyRozmiar(rt) : innerSize(rt, w); sz = Math.round(s0.w) + 'x' + Math.round(s0.h); }
  return JSON.stringify([w.type, repo, T.stKey ? T.stKey(w.st) : w.st, sz, T.stats ? L.stats : null, prefs.lang, T.zoomKey ? (rosnie ? 1 : zw) : 0, w.type === 'gra' ? gamesInWindow() : 0, B.obcy() ? 1 : 0]); // a stranger and the owner read other cards: once the door knows him, his are drawn anew (24 Dec)
}
/* the whole body of a window, with the room its scrollbars take or would take: a window that draws itself for its zoom draws
   for this from 100% up, so scrollbars that come with the zoom change neither the key nor the drawing (Muse's second line on
   #260, 16 Dec, from the code: the key changed and the map was drawn anew after the glide). Today Jaskinia hides every
   scrollbar (jaskinia.css, since 8 Dec), so this only guards a window that shows them (proby/reka/zoom-reka.cjs, Z2) */
function calyRozmiar(rt) { return { w: rt.body.offsetWidth, h: rt.body.offsetHeight }; }
function rozmiarRysunku(rt, w) {
  const z = zEff(w);
  if (!typeOf(w).zoomKey || z < 1) return innerSize(rt, w);
  const s = calyRozmiar(rt);
  return { w: s.w / z, h: s.h / z };
}
function refreshWin(id) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w) return;
  updateHead(id);
  if (rt.el.hidden || !rt.body.clientWidth) return; // drawn when it becomes visible
  if (rt.busy) { rt.pending = true; return; }       // never rebuilt under Jozz's hand
  const k = wantKey(id);
  if (k !== rt.key) renderWin(id, k);
  else if (rt.onSt) rt.onSt(w.st); // a kind with stKey keeps its own state: told of a change (undo, redo) without a rebuild (Przestrzeń, 10 Dec)
}
function setBusy(id, on) {
  const rt = RT.get(id);
  if (!rt) return;
  rt.busy = !!on;
  if (!on && rt.pending) { rt.pending = false; refreshWin(id); }
}
function ctxFor(id, size, repoName) {
  const w = L.wins[id], rt = RT.get(id);
  return {
    // win is read live: undo and redo replace the layout with new objects, and a window whose drawing did not change
    // is not drawn again, so a button drawn before would otherwise change a copy nobody sees (8 Dec: "wczytaj" under
    // a running tool did nothing after an undo in another window). A window that is gone keeps its last object.
    id, get win() { return L.wins[id] || w; }, L, size, repo: repoName ? R[repoName] : null, z: zEff(w), phone,
    selName: () => store.sel,
    select: n => select(n, 'win'),
    save: () => { if (rt && L.wins[id] === w) rt.key = wantKey(id); persist(); },
    commit: (label, fn) => commit(label, fn),
    setType: t0 => setType(id, t0),
    pickProject: n => pickProject(id, n),
    setStats: patch => setStats(patch),
    view: () => store.views[id] || null,
    setView: v => { store.views[id] = v; persist(); },
    busy: on => setBusy(id, on),
    onSel: fn => { if (rt) rt.onSel = fn; },
    onSt: fn => { if (rt) rt.onSt = fn; },
    onDispose: fn => { if (rt) rt.disposers.push(fn); },
    // a window with a left panel (T) names it here, and the window's menu offers it (Ściana, Kataster)
    panelT: api => { if (!rt) return; rt.pnT = api; rt.disposers.push(() => { if (rt.pnT === api) rt.pnT = null; }); },
    openType: (type, opts) => openWinOfType(type, opts),
    rerender: () => { if (rt) { rt.key = null; refreshWin(id); } },
    // a thing carried out of this window over another one, and let go there (dropThing)
    dropOver: (name, x, y) => rekaNadObcym(name, x, y, id),
    drop: (name, x, y) => rekaPuscObcy(name, x, y, id),
    // another window stands over this one at that point (a floating „Gra” over the wall: the hand is already there)
    overOther: (x, y) => { const top = topWinAt(x, y); return !!top && top !== id; },
  };
}
function renderWin(id, key) {
  const rt = RT.get(id), w = L.wins[id], T = typeOf(w);
  const repo = T.follows ? (w.pin || store.sel) : null;
  const same = rt.view && rt.view.type === w.type && rt.view.repo === repo;
  const scroll = same ? [rt.body.scrollTop, rt.body.scrollLeft] : [0, 0];
  B.untip();
  dispose(rt);
  rt.zoomer.replaceChildren();
  rt.zoomer.style.zoom = zEff(w);
  let after = null;
  try { after = T.render(rt.zoomer, ctxFor(id, rozmiarRysunku(rt, w), repo)); }
  catch (err) { console.error(err); logEv(t('błąd okna {0}: {1}', w.type, err.message)); rt.zoomer.replaceChildren(h('p', { class: 'jk-err', text: t('To okno nie dało się narysować: {0}', err.message) })); }
  fixIds(rt.zoomer, id);
  rt.key = wantKey(id); // after drawing: a renderer may settle its own state (the wall places new cards once)
  void key;
  rt.view = { type: w.type, repo };
  rt.el.dataset.type = w.type;
  requestAnimationFrame(() => {
    try { after?.(); } catch (err) { console.error(err); }
    rt.body.scrollTop = scroll[0]; rt.body.scrollLeft = scroll[1];
  });
}
/* two windows of the same kind must not share element ids (labels would point at the wrong one) */
function fixIds(box, id) {
  const map = {};
  for (const el of box.querySelectorAll('[id]')) { if (el.closest('svg')) continue; const n = el.id + '--' + id; map[el.id] = n; el.id = n; }
  for (const el of box.querySelectorAll('[aria-labelledby]')) el.setAttribute('aria-labelledby', el.getAttribute('aria-labelledby').split(/\s+/).map(x => map[x] || x).join(' '));
  for (const el of box.querySelectorAll('label[for]')) { const f = el.getAttribute('for'); if (map[f]) el.setAttribute('for', map[f]); }
}
/* The head of a window gives up its least needed things first, whole, when they do not fit: the words beside the keyboard sign, then the words on the
   buttons, the version's date, the pin and the arrows (the keys and the menu have them), and never leaves a half of a button (Jozz's recording, 23 Dec:
   „Suw”, „S”, half of a bubble, in both windows he compared). The sliders stay the longest */
const GLOWA_CIASNO = 8;
// is this text cut, even by a part of a pixel? (scrollWidth is rounded and says no when the ellipsis is already there)
function ucietyNapis(e) { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.05; }
function zmiescGlowe(ctx) {
  const head = ctx?.parentElement; if (!head || !head.clientWidth) return;
  if (phone) { if (ctx.clientWidth) zmiescTel(head, ctx); return; }
  // the head itself is measured too: under 340 px the middle is not drawn at all, and „…” and ✕ stood past the window's edge (a blind hand on a tablet, 24 Dec)
  let n = 0; const ustaw = () => { for (let i = 1; i <= GLOWA_CIASNO; i++) head.classList.toggle('ciasno' + i, i <= n); };
  const tools = head.querySelector(':scope > .wtools'), pad = parseFloat(getComputedStyle(head).paddingRight) || 0;
  // the buttons' own edge, not scrollWidth: ✕ has an unseen wider target past the head's edge, which would count as overflow
  const glowa = () => !!tools && tools.getBoundingClientRect().right > head.getBoundingClientRect().right - pad + 1.5, srodek = () => ctx.clientWidth && ctx.scrollWidth > ctx.clientWidth + 1; // a middle that clips itself (the bar of Start) must not take the buttons: the last two steps ask the head alone
  ustaw(); while (n < GLOWA_CIASNO && (glowa() || (n < 6 && srodek()))) { n++; ustaw(); }
}
/* On a phone the head says whole words too (24 Dec 2026: „Commity dzień p…”, „Stan według re…”, „wsz…”, a sliver of a letter in the project's chip). The first of
   these that goes in whole: the window's name a little narrower, the chips saying less (the project's keeps its sign, the filter its period; the bar above names the
   project), the name narrower still, no pin; only a name that does not go in at its narrowest is cut */
const GLOWA_TEL = ['', 'w88', 'bezmax', 'bezmax w88', 'krotko bezmax', 'krotko w88 bezmax', 'krotko w76 bezmax', 'krotko w76 bezpin bezmax', 'krotko w62 bezpin sam bezmax']; // the game's own ⛶ goes first: the menu and the phone turned on its side do the same
function zmiescTel(head, ctx) {
  const ustaw = zb => { for (const k of ['w88', 'w76', 'w62', 'krotko', 'bezpin', 'sam', 'bezmax']) head.classList.toggle('tel-' + k, zb.split(' ').includes(k)); };
  const ciasno = () => [ctx, ...ctx.children].some(e => e.scrollWidth > e.clientWidth + 1) || [...head.querySelectorAll('.wtype .tn, .wctx b, .wctx span')].some(e => e.offsetParent && !e.children.length && ucietyNapis(e));
  for (const zb of GLOWA_TEL) { ustaw(zb); if (!ciasno()) return; }
}
const glowaRO = typeof ResizeObserver === 'function' ? new ResizeObserver(l => { for (const x of l) zmiescGlowe(x.target.classList.contains('whead') ? x.target.querySelector(':scope > .wctx') : x.target); }) : null;
let pasZaraz = 0; // a name that came (a work has loaded) shows on the strip too, once in a frame
function updateHead(id) {
  if (!pasZaraz) pasZaraz = requestAnimationFrame(() => { pasZaraz = 0; startPasRysuj(); });
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w) return;
  if (rt.bPn) { const bok = !czyjBok(id) && bokTu(id); rt.bPn.hidden = !bok && !panelNTu(id); rt.bPn.classList.toggle('on', panelNOtwarty(id) || !!bokOkna(id)); rt.bPn.title = bok ? t('Panel przy oknie (N): suwaki, kroki, sygnały, karta projektu') : t('Panel z kartą projektu (N)'); }
  panelNRysuj(id); polkaStan(id);
  const T = typeOf(w);
  fill(rt.typeBtn, icon(T.glyph, 15), h('span', { class: 'tn', text: nazwaGlowy(id) }), icon('chev', 12, 'cv'));
  const swoja = w.title || (T.okno && T.nazwa(w)); rt.typeBtn.title = swoja ? t('{0} — pokazuje: {1}. Kliknij, żeby zmienić.', swoja, t(T.name)) : t('Zmień, co pokazuje to okno');
  const kids = [];
  if (T.follows) {
    const n = w.pin || store.sel, r = R[n];
    kids.push(h('button', { class: 'jk-proj' + (w.pin && w.pin !== store.sel ? ' inny' : ''), type: 'button', 'aria-label': r ? r.short : null, title: w.pin ? t('To okno jest przypięte do tego projektu. Kliknij, żeby wybrać inny.') : t('Pokazuje zaznaczony projekt. Kliknij, żeby wybrać inny.'),
      onclick: e => openPicker(e.currentTarget, nm => pickProject(id, nm), n) }, r ? sigil(r, 18) : null, h('b', { text: r ? r.short : '—' }), icon('chev', 12)),
      wersjaGuzik(id), // which version of the project a game window plays (40-types.js)
      h('button', { class: 'jk-pin' + (w.pin ? ' on' : ''), type: 'button', 'aria-pressed': String(!!w.pin),
        title: w.pin ? t('Przypięte: zaznaczanie innych projektów nie zmienia tego okna. Kliknij, żeby odpiąć.') : t('Przypnij: okno zostanie przy tym projekcie, gdy zaznaczysz inny'),
        onclick: () => togglePin(id) }, icon('pin', 13), h('span', { text: w.pin ? t('przypięte') : t('przypnij') })));
  }
  if (T.ctx && rt.body.clientWidth) kids.push(...[].concat(T.ctx(ctxFor(id, innerSize(rt, w), null))));
  if (czyjBok(id)) { rt.el.classList.toggle('focused', L.focus === id); rt.el.classList.toggle('fill', !!T.fill); rt.el.classList.remove('zoomed'); rt.el.setAttribute('aria-label', t('Panel przy oknie: {0}', winTitle(czyjBok(id)))); bokGlowa(id); return; }
  const narz = w.type === 'przyrzad' || T.group === 'tworz' && w.type !== 'warsztat';
  if (narz && space.preset === 'tworzenie' && TYPES.warsztat && !w.st?.oglad && !czyjBok(id) && !allIds().some(x => L.wins[x].type === 'warsztat'))
    kids.unshift(h('button', { class: 'jk-tb do-warsztatu', type: 'button', title: t('Wróć do Warsztatu: wszystkie prace i narzędzia'), 'aria-label': t('Wróć do Warsztatu: wszystkie prace i narzędzia'), onclick: () => doWarsztatu(id) }, icon('arrowL', 14), h('span', { text: t('Warsztat') }))); // a tool takes the place of the shelves, so the way back to them stands on it (24 Dec)
  rt.el.classList.toggle('do-grania', w.type === 'gra' || narz);
  fill(rt.ctx, kids); zmiescGlowe(rt.ctx);
  rt.zv.textContent = Math.round((T.noZoom ? 1 : w.z) * 100) + '%';
  rt.zv.disabled = !!T.noZoom;
  rt.el.classList.toggle('zoomed', !T.noZoom && Math.abs(w.z - 1) > 0.001);
  rt.el.classList.toggle('fill', !!T.fill);
  rt.el.classList.toggle('focused', L.focus === id);
  const fl = isFloat(id), mx = L.max === id;
  fill(rt.bFl, icon(fl ? 'dock' : 'float'));
  rt.bFl.title = fl ? t('Wstaw z powrotem do układu') : t('Wyjmij: niech pływa nad resztą');
  rt.bFl.setAttribute('aria-label', rt.bFl.title);
  fill(rt.bMx, icon(mx ? 'restore' : 'max'));
  rt.bMx.title = mx ? powrotNapis() + ' (Esc)' : t('Na cały ekran (Ctrl+Spacja)');
  rt.back.title = rt.bMx.title; rt.back.lastChild.textContent = powrotNapis();
  if (mx) lensEl.title = powrotNapis() + ' (Esc)';
  rt.bMx.setAttribute('aria-label', rt.bMx.title);
  rt.el.setAttribute('aria-label', t('Okno: {0}', winTitle(id)));
  if (typeof czatPrzyOknie === 'function') czatPrzyOknie(id); // the chat under this window (55e-czat.js)
}

/* ---------- what you can do to a window ---------- */
function setType(id, type) {
  if (!TYPES[type] || !L.wins[id]) return;
  przerwijZoom(id); celReki.delete(id); // a glide on its way belongs to what was here
  rememberType(type);
  commit(t('zmiana okna na {0}', t(TYPES[type].name)), () => {
    const w = L.wins[id];
    if (w.type === type) return false;
    w.type = type; w.st = {}; delete w.lost; // Jozz chose something else for this window
    bezBoku(L, id); // the panel of what stood here goes with it
    if (type === 'notatki') w.st.note = noteNew();
    if (!TYPES[type].follows) w.pin = null;
  });
}
function rememberType(type) {
  const r = (Array.isArray(prefs.recent) ? prefs.recent : []).filter(x => x !== type && TYPES[x]);
  r.unshift(type);
  prefs.recent = r.slice(0, 6);
  savePrefs();
}
function split(id, side, type = 'wybor') {
  if (isFloat(id)) return splitFloat(id, side, type);
  const nid = newWinId();
  if (phone) side = 'bottom';
  if (commit(t('podział okna {0}', tname(id)), () => { if (!splitWin(L, id, side, nid, type)) return false; if (type === 'notatki') L.wins[nid].st.note = noteNew(); })) { focusWin(nid); if (phone) apply(); else pustePisz(nid); return nid; }
  return null;
}
/* a window he has just made and that is empty: the field is ready for a few letters. Only from his hand: a layout that comes by itself takes no caret */
const pustePisz = id => requestAnimationFrame(() => { if (L.wins[id]?.type === 'wybor' && L.focus === id && !pisze(document.activeElement)) RT.get(id)?.body.querySelector('.ch-s')?.focus({ preventScroll: true }); });
/* dividing a floating window: the new window floats beside it (04_PC 00:50: "Pływające okno najpierw wstaw do układu" twice).
   Halves of a big float; a small one gets a twin next to it. */
function splitFloat(id, side, type) {
  const W = stage.clientWidth || 1600, Hh = stage.clientHeight || 900, nid = newWinId();
  const ok = commit(t('podział pływającego okna {0}', tname(id)), () => {
    const f = L.floats.find(x => x.id === id);
    if (!f) return false;
    odKrawedzi(f, W, Hh);
    L.wins[nid] = { type, z: 1, pin: null, st: {} };
    if (type === 'notatki') L.wins[nid].st.note = noteNew();
    let n;
    if (side === 'right') {
      if (f.w * W / 2 >= 260) { f.w /= 2; n = { x: f.x + f.w, y: f.y, w: f.w, h: f.h }; }
      else n = { x: Math.min(f.x + f.w, Math.max(0, 1 - f.w)), y: f.y, w: f.w, h: f.h };
    } else {
      if (f.h * Hh / 2 >= 150) { f.h /= 2; n = { x: f.x, y: f.y + f.h, w: f.w, h: f.h }; }
      else n = { x: f.x, y: Math.min(f.y + f.h, Math.max(0, 1 - f.h)), w: f.w, h: f.h };
    }
    L.floats.push({ id: nid, ...n, anchor: null });
  });
  if (!ok) return null;
  focusWin(nid); pustePisz(nid);
  return nid;
}
/* after a session of splitting (04_PC: about 20 "Pusty" windows), the empty ones go in one step */
function emptyWins() { return allIds().filter(id => L.wins[id] && L.wins[id].type === 'wybor'); }
function closeEmpty() {
  const ids = emptyWins();
  if (!ids.length) { jtoast(t('Nie ma pustych okien.')); return; }
  let n = 0;
  if (commit(t('zamknięcie pustych okien'), () => { for (const id of ids) if (L.wins[id] && closeWin(L, id)) n++; return n ? undefined : false; }))
    jtoast(t('Zamknięte puste okna: {0}.', n), { label: t('Cofnij'), act: () => undo() });
}
/* put away, by the menu or by the dash of a floating window: onto Start's bar when it is on the screen, else asleep at the nearest edge */
function minimalizuj(id) { const naCalym = L.max === id; if (naCalym) toggleMax(id); if ((isFloat(id) || pulpitTu()) && startPasStoi()) startUspij([id], null, naCalym ? id : null); else sleepW(id, null, null, naCalym); }
/* The cross closes, and that is all (Undo stays for a moment). The owner's remark in the Jaskinia, 9 Dec 00:59: the cross
   is to close; falling asleep was meant for a window carried all the way off until it disappears. */
function closeW(id) {
  if (czyjBok(id)) { bokZamknij(czyjBok(id)); return; }
  if (L.wins[id]?.st?.oglad) { koniecOgladania(id); return; }
  const name = tname(id);
  if (commit(t('zamknięcie okna {0}', name), () => { if (!phone) zostawSlad(L, id); return closeWin(L, id) ? undefined : false; }))
    jtoast(t('Zamknięte: {0}.', name), { label: t('Cofnij'), act: () => undo() });
}
/* ---------- a window carried past the stage edge falls asleep there ----------
   The owner, 15 Nov 13:48: windows can be moved so that they close, and then a minimal button appears that brings the
   window back as it was before, like the side panels in Blender. Read on 8 Dec as the cross; he put it right on 9 Dec.
   So only a window carried past an edge leaves the button (a float with at most a fifth of it left on the stage, or any
   window let go with the hand beyond the stage or pressed into the last pixels of the browser window): on the edge it
   went out through, where it went out. A click brings it back to the same place, size and content, scroll included.
   Empty windows leave nothing. Right click: forget it. */
function sleepW(id, side, pos, naCalym) {
  if (L.wins[id] && L.wins[id].type === 'wybor') return sleepPart([id], side, pos); // empty: it just goes
  const name = tname(id), back = closedEntry(id, side, pos);
  if (!back) return false;
  // a window put to sleep from the whole screen wakes on the whole screen (R5: „odtwarza te okno do czasu przed
  // zamkniecia”; second line Muse, 16 Dec: it came back into the layout)
  if (naCalym) back.max = true;
  const ok = commit(t('uśpienie okna {0}', name), () => {
    if (!closeWin(L, id)) return false;
    L.closed = (L.closed || []).filter(c => c.id !== back.id); L.closed.push(back);
    trimClosed(L);
  });
  if (ok && !(naPasku(back) && startPasStoi())) { freshAsleep(back.key); sennyToast = jtoast(t('Uśpione przy krawędzi: {0}. Guzik na krawędzi je przywróci.', name), { label: t('Cofnij'), act: () => undo() }); }
  return ok;
}
/* A part of the layout squeezed to nothing by a border (several windows side by side) sleeps as one: one button, and it
   comes back whole, beside the same neighbours with the share it had before the squeeze. Each window keeps its own entry
   (the store counts windows), tied by `grp`; the part's shape and place ride on every entry, so any of them brings it back. */
function sleepPart(ids, side, pos) {
  // empty windows leave no button: pushed all the way they simply go (a second line, 16 Dec: a squeezed empty window came
  // back to its old share, as if the gesture had not happened)
  if (ids.every(id => L.wins[id] && L.wins[id].type === 'wybor')) {
    const n0 = ids.length;
    return commit(n0 > 1 ? t('zamknięcie pustych okien') : t('zamknięcie okna {0}', tname(ids[0])), () => {
      let n = 0;
      for (const id of ids) if (L.wins[id] && closeWin(L, id)) n++;
      return n ? undefined : false;
    });
  }
  if (ids.length === 1) return sleepW(ids[0], side, pos);
  const node = nodeOf(L.tree, ids);
  if (!node || sameSet(leafIds(L.tree), ids)) return false;
  const grp = uid('g'), shape = clone(node), anchor = anchorOfPart(L.tree, ids), names = ids.map(winTitle).join(' + ');
  const entries = ids.map(id => closedEntry(id, side, pos)).filter(Boolean);
  for (const e of entries) Object.assign(e, { grp, tree: shape, anchor });
  const ok = commit(t('uśpienie okien „{0}”', names), () => {
    for (const id of ids) {
      bezBoku(L, id); L.tree = without(L.tree, id); delete L.wins[id];
      if (L.max === id) L.max = null;
      if (L.focus === id) L.focus = null;
    }
    L.closed = (L.closed || []).filter(c => !ids.includes(c.id)).concat(entries);
    trimClosed(L);
  });
  if (ok && entries.length && !(naPasku(entries[0]) && startPasStoi())) { freshAsleep(entries[0].key); sennyToast = jtoast(t('Uśpione przy krawędzi: „{0}”. Guzik na krawędzi je przywróci.', names), { label: t('Cofnij'), act: () => undo() }); }
  return ok;
}
/* the button a window just went to sleep into answers once, so the eye finds where it went */
let freshKey = null, freshT = 0, sennyToast = null; // the word about a sleeping window goes when the window is back
function freshAsleep(key) { freshKey = key; clearTimeout(freshT); freshT = setTimeout(() => { freshKey = null; }, 1600); apply(); }
function closedEntry(id, side0, pos0) {
  const w = L.wins[id], rt = RT.get(id), W = stage.clientWidth, Hh = stage.clientHeight;
  if (!w || w.type === 'wybor' || phone || !W || !Hh) return null;
  const f = L.floats.find(x => x.id === id);
  const r = f ? floatPx(f, W, Hh) : (L.max === id ? { x: 0, y: 0, w: W, h: Hh } : (rects.wins[id] || rt?.rect));
  if (!r) return null;
  const dist = { right: W - r.x - r.w, left: r.x, bottom: Hh - r.y - r.h, top: r.y };
  const side = side0 || Object.keys(dist).reduce((a, b) => (dist[b] < dist[a] - 0.5 ? b : a));
  const pos = pos0 != null ? pos0 : side === 'left' || side === 'right' ? (r.y + r.h / 2) / Hh : (r.x + r.w / 2) / W;
  const win = clone(w); delete win.link; // carried to the edge by hand: his window from now on
  return { key: uid('c'), id, at: Date.now(), win, side, pos: clamp(pos, 0, 1),
    float: f ? { ...miaraF(f), ...(f.gora ? { gora: 1 } : {}), anchor: f.anchor || null, ...(przyKrawedzi(f) ? { przed: f.przed } : {}) } : null,
    bok: bokZapis(id), anchor: f ? null : anchorOf(L.tree, id), before: f ? null : withAsleep(clone(L.tree), L.closed), byly: f ? null : leafIds(L.tree), scroll: rt ? [Math.round(rt.body.scrollLeft), Math.round(rt.body.scrollTop)] : null };
}
/* A game or a tool asleep at the edge keeps its running page: the window stays in the document, hidden (taking an iframe
   out of the document reloads it), and the button brings back the same page, the game where it was (10 Dec: it came back
   started anew). The page is told {type:'visible'} both ways (liveVisibility). "Zapomnij", the limit of asleep windows,
   a reload or another device end it for real; the cross still closes (only Undo brings such a window back, loaded anew). */
const keepsAsleep = w => !!w && (w.type === 'gra' || w.type === 'przyrzad');
const asleepHere = id => (L.closed || []).some(c => c.id === id && keepsAsleep(c.win));
const closedName = c => (c.grp ? (L.closed || []).filter(x => x.grp === c.grp) : [c]).map(x => nazwaOkna(x.win)).join(' + ');
function restoreClosed(key) {
  sennyToast?.remove();
  const c = (L.closed || []).find(x => x.key === key);
  if (!c) return null;
  if (c.grp) return restorePart(c.grp);
  // until 24 Dec the last window of a layout was emptied, not removed: it takes its content back where it stands
  const inPlace = L.wins[c.id] && L.wins[c.id].type === 'wybor';
  const kept = !L.wins[c.id] && RT.has(c.id) && RT.get(c.id).space === space.id; // asleep with its page still running
  const id = inPlace || kept || !(L.wins[c.id] || RT.has(c.id)) ? c.id : newWinId();
  if (id !== c.id && store.views[c.id]) store.views[id] = clone(store.views[c.id]);
  const ok = commit(t('przywrócenie okna „{0}”', closedName(c)), () => {
    L.closed = L.closed.filter(x => x.key !== key);
    L.wins[id] = clone(c.win);
    if (inPlace) { /* already in the layout */ }
    else if (c.float) L.floats.push({ id, ...c.float });
    else if (wrocNaMiejsce(L, leaf(id), c.before && replaceLeaf(c.before, c.id, id), c.byly, stage.clientWidth, stage.clientHeight)) { /* where it stood, as big as it stood */ }
    else {
      // back among the same neighbours on the same side with the same share; if some are asleep or gone, where it stood
      // among those still here in the layout from before (several asleep come back in any order); else beside the biggest
      L.floats.push({ id, x: 0, y: 0, w: 0.4, h: 0.4, anchor: anchorFor(L.tree, c.before, [c.id], c.anchor) });
      dockBack(L, id);
    }
    bokOddaj(id, c.bok);
  });
  if (!ok) return null;
  focusWin(id); if (isFloat(id)) raiseFloat(id);
  if (c.max && !phone && L.max !== id) toggleMax(id);
  const rt = RT.get(id);
  if (rt) { rt.el.classList.add('flash'); setTimeout(() => RT.get(id)?.el.classList.remove('flash'), 700); }
  if (c.scroll && rt) setTimeout(() => { const r2 = RT.get(id); if (r2) { r2.body.scrollLeft = c.scroll[0]; r2.body.scrollTop = c.scroll[1]; } }, 60);
  return id;
}
/* a part asleep as one comes back as one: the same shape, beside the same neighbours (sleepPart) */
function restorePart(grp) {
  const mem = (L.closed || []).filter(x => x.grp === grp);
  if (!mem.length) return null;
  const map = {}, taken = new Set();
  for (const c of mem) {
    const kept = !L.wins[c.id] && RT.has(c.id) && RT.get(c.id).space === space.id; // asleep with its page still running
    const id = kept || !(L.wins[c.id] || RT.has(c.id)) ? c.id : newWinId(taken);
    if (id !== c.id && store.views[c.id]) store.views[id] = clone(store.views[c.id]);
    map[c.id] = id;
  }
  const name = closedName(mem[0]);
  const ok = commit(t('przywrócenie okien „{0}”', name), () => {
    L.closed = L.closed.filter(x => x.grp !== grp);
    for (const c of mem) L.wins[map[c.id]] = clone(c.win);
    const part = mem[0].tree ? prunePart(mem[0].tree, new Set(mem.map(c => c.id))) : null;
    if (!part) return false;
    const node = mapLeaves(part, l => leaf(map[l.id] || l.id));
    // where the part stood among the windows still here, in the layout from before (several asleep, any order)
    if (!wrocNaMiejsce(L, node, mem[0].before && mapLeaves(mem[0].before, l => leaf(map[l.id] || l.id)), mem[0].byly, stage.clientWidth, stage.clientHeight)) putPartBack(L, node, anchorFor(L.tree, mem[0].before, mem.map(c => c.id), mem[0].anchor));
    for (const c of mem) bokOddaj(map[c.id], c.bok);
  });
  if (!ok) return null;
  const first = map[mem[0].id];
  focusWin(first);
  for (const c of mem) {
    const rt = RT.get(map[c.id]);
    if (!rt) continue;
    rt.el.classList.add('flash'); setTimeout(() => RT.get(map[c.id])?.el.classList.remove('flash'), 700);
    if (c.scroll) setTimeout(() => { const r2 = RT.get(map[c.id]); if (r2) { r2.body.scrollLeft = c.scroll[0]; r2.body.scrollTop = c.scroll[1]; } }, 60);
  }
  return first;
}
function forgetClosed(key) {
  const c = (L.closed || []).find(x => x.key === key);
  if (c) commit(t('zapomnienie zamkniętego okna „{0}”', closedName(c)), () => { L.closed = L.closed.filter(x => x.key !== key && !(c.grp && x.grp === c.grp)); });
}
function drawClosed(W, Hh) {
  // a part asleep as one has one button (its first window's entry speaks for all)
  const naPasie = startPasStoi() || startWstaje(), list = phone || L.max ? [] : (L.closed || []).filter((c, i, all) => (!c.grp || all.findIndex(x => x.grp === c.grp) === i) && !(naPasku(c) && naPasie)); // Start's own bar holds that button
  const LEN = 40, GAP = 4, used = { left: [], right: [], top: [], bottom: [] };
  fill(closedBox, list.map(c => {
    const vert = c.side === 'left' || c.side === 'right', span = vert ? Hh : W;
    let a = clamp(c.pos * span - LEN / 2, 4, Math.max(4, span - LEN - 4));
    // two on the same spot of one edge stand next to each other
    for (let n = 0; n < 40 && used[c.side].some(b => Math.abs(b - a) < LEN + GAP); n++) a = Math.min(a + LEN + GAP, span - LEN - 4) === a ? a - LEN - GAP : a + LEN + GAP;
    used[c.side].push(a);
    const b = h('button', { class: 'jk-closed ' + c.side + (c.key === freshKey ? ' swiezy' : ''), type: 'button', ...(c.id ? { 'data-spi': c.id } : {}), title: t(c.grp ? 'Przywróć okna „{0}” (prawy klik: zapomnij)' : 'Przywróć okno „{0}” (prawy klik: zapomnij)', closedName(c)),
      'aria-label': t(c.grp ? 'Przywróć okna „{0}”' : 'Przywróć okno „{0}”', closedName(c)), style: vert ? `top:${Math.round(a)}px` : `left:${Math.round(a)}px`, onclick: () => restoreClosed(c.key) }, icon(typeOf(c.win).glyph, 14), h('span', { class: 'jk-closed-n', 'aria-hidden': 'true', text: closedName(c) }));
    b.addEventListener('contextmenu', e => { e.preventDefault(); openMenu(b, [{ head: closedName(c) }, { label: t('Przywróć'), icon: 'restore', act: () => restoreClosed(c.key) }, { label: t('Zapomnij'), icon: 'close', act: () => forgetClosed(c.key) }], { x: e.clientX, y: e.clientY }); });
    return b;
  }));
}
function floatWin(id) {
  if (phone) return;
  const rt = RT.get(id), W = stage.clientWidth, Hh = stage.clientHeight;
  const r = rt.rect || { x: W * 0.2, y: Hh * 0.15, w: W * 0.5, h: Hh * 0.5 };
  const w = clamp(r.w * 0.8, Math.min(380, W * 0.9), W * 0.7), hh = clamp(r.h * 0.8, Math.min(260, Hh * 0.9), Hh * 0.8);
  const x = clamp(r.x + (r.w - w) / 2 + 24, 0, W - w), y = clamp(r.y + (r.h - hh) / 2 + 24, 0, Hh - hh);
  commit(t('wyjęcie okna {0}', tname(id)), () => floatOut(L, id, { x: x / W, y: y / Hh, w: w / W, h: hh / Hh }));
}
function dock(id) { commit(t('wstawienie okna {0} do układu', tname(id)), () => dockBack(L, id)); }
/* ---------- okna jak w systemie (25 XII 2026) ----------
   Klik w ŚRODEK okna wyciąga je na wierzch także wtedy, gdy w środku jest ramka (narzędzie, gra, edytor): strona nie słyszy tam kliknięcia, słyszy za to,
   że straciła fokus, a `document.activeElement` to ta ramka. Ramka, która już miała klawisze (gra po najechaniu ręką), milczy: dlatego przykrytej grze bez
   protokołu okna ręka nie daje klawiszy samym najechaniem (ramkaZTarcza), a narzędzie z protokołem mówi „dotyk” przy każdym naciśnięciu. Nic się nie
   wczytuje od nowa: zmienia się tylko z-index. */
let ramkaNajechana = 0; // fokus, który ramka dostała od samego najechania, nie jest kliknięciem
function wyciagnijNaWierzch(id) { if (!L.wins[id] || drag || phone) return; focusWin(id, true); if (isFloat(czyjBok(id) || id)) raiseFloat(id); }
const przykryte = id => {
  const i = L.floats.findIndex(f => f.id === id), a = i < 0 ? null : RT.get(id)?.rect; if (!a) return false;
  const wyzej = L.floats.filter((f, j) => !f.przy && f.id !== id && (f.gora ? 1 : 0) * 1000 + j > (L.floats[i].gora ? 1 : 0) * 1000 + i);
  return wyzej.some(f => { const b = RT.get(f.id)?.rect; return !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h; });
};
// Ramka, w której dom maluje obraz na kartę (`.pr-malarz`, 52b-prace.js), jest niewidoczna, a narzędzie w niej potrafi wziąć klawiaturę, gdy wstaje. Oddajemy ją i nikt o tym nie słyszy:
// przez takie `blur` niesiona karta wypadała z ręki, a pisane słowo urywało się w połowie (26 XII). Ramka z osobnym procesem mówi `blur` i na tym koniec: `activeElement` dalej wskazuje pole, a litery
// lecą do niej. Dlatego pilnujemy też samego okna: strona ma klawiaturę (`hasFocus`), a okno jej nie odzyskało, więc trzyma ją ktoś, kogo nie widać. `blur`, który nie był od malarza, idzie dalej po 60 ms.
let klawOkno = document.hasFocus(), klawPole = null, klawKiedy = 0, klawPilnuje = 0;
document.addEventListener('focusout', e => { klawPole = e.target; klawKiedy = performance.now(); }, true); addEventListener('focus', e => { if (e.target === window) klawOkno = true; }, true);
const malarzStoi = () => !!document.querySelector('.pr-malarz');
function wzialMalarz() { const a = document.activeElement; return a?.tagName === 'IFRAME' ? !!a.closest('.pr-malarz') : !klawOkno && document.hasFocus(); }
function oddajKlawiature() {
  const a = document.activeElement, bylo = a && a.tagName !== 'IFRAME' && a !== document.body ? a : performance.now() - klawKiedy < 150 && klawPole?.isConnected ? klawPole : null; // tylko to, co przed chwilą miało klawiaturę; pole sprzed minuty połykałoby Ctrl+Z
  if (a?.tagName === 'IFRAME') a.blur(); window.focus(); bylo?.focus?.({ preventScroll: true });
  if (!klawPilnuje) klawPilnuje = setInterval(() => { if (wzialMalarz()) oddajKlawiature(); if (!malarzStoi()) { clearInterval(klawPilnuje); klawPilnuje = 0; } }, 40); // to samo narzędzie bierze ją czasem kilka razy, już bez `blur`
}
addEventListener('blur', e => {
  if (e.target !== window || e.odNas) return; klawOkno = false; if (!malarzStoi()) return;
  e.stopImmediatePropagation(); if (document.activeElement?.closest?.('.pr-malarz')) return oddajKlawiature();
  let n = 0; const patrz = () => { if (klawOkno) return; if (++n < 4 && !document.activeElement?.closest?.('.pr-malarz')) return setTimeout(patrz, 20); if (wzialMalarz()) return oddajKlawiature(); const b = new Event('blur'); b.odNas = true; window.dispatchEvent(b); };
  setTimeout(patrz, 0);
}, true);
addEventListener('blur', () => setTimeout(() => {
  const a = document.activeElement; if (a?.tagName !== 'IFRAME' || Date.now() - ramkaNajechana < 200) return;
  const id = a.closest('.win')?.dataset.id; if (id) wyciagnijNaWierzch(id);
}, 0));
// z ramki do ramki strona nie słyszy nic: ręka nad przykrytym oknem zabiera fokus z cudzej ramki, żeby klik dało się usłyszeć
document.addEventListener('pointerover', e => {
  const f = e.target, a = document.activeElement; if (f?.tagName !== 'IFRAME' || a?.tagName !== 'IFRAME' || a === f || e.pointerType === 'touch' || drag) return;
  const id = f.closest('.win')?.dataset.id; if (id && przykryte(id)) { a.blur(); window.focus(); }
}, true);
addEventListener('message', ev => {
  const d = ev.data; if (!d || d.jaskinia !== 1 || !(d.type === 'dotyk' || (d.type === 'praca' && d.co === 'dotyk'))) return;
  for (const f of L.floats) if ([...(RT.get(f.id)?.body.querySelectorAll('iframe') || [])].some(x => x.contentWindow === ev.source)) return wyciagnijNaWierzch(f.id);
});
/* ---------- okno na inną zakładkę (25 XII) ----------
   Element okna zostaje w scenie (gra się nie wczytuje): zmienia się tylko `rt.space` i układy obu zakładek. Okno przechodzi jako swobodne, tej samej wielkości. */
function przeniesNaZakladke(id, na) {
  const z = store.spaces.find(s => s.L.wins[id]), d = store.spaces.find(s => s.id === na), rt = RT.get(id), W = stage.clientWidth, Hh = stage.clientHeight;
  if (!z || !d || z === d || phone || !W || !Hh) return null;
  const Ls = z.L, Ld = d.L, przed = [clone(Ls), clone(Ld)], boki = Ls.floats.filter(f => f.przy === id).map(clone);
  let f = Ls.floats.find(x => x.id === id); f = f ? clone(f) : null;
  if (!f) { const r = rt?.rect || { x: W * 0.2, y: Hh * 0.1, w: W * 0.5, h: Hh * 0.7 }; f = { id, x: r.x / W, y: r.y / Hh, w: r.w / W, h: r.h / Hh }; }
  f.anchor = null;
  const ids = [id, ...boki.map(b => b.id)]; for (const k of ids) Ld.wins[k] = clone(Ls.wins[k]);
  closeWin(Ls, id); // the last one uncovers a desk, as when it is closed
  Ld.max = null; Ld.floats.push(f, ...boki); Ld.focus = id;
  for (const k of ids) { const r = RT.get(k); if (r) r.space = d.id; }
  delete z.start; delete d.start;
  poPrzejsciu();
  return { id, z: z.id, d: d.id, ids, przed, po: [JSON.stringify(Ls), JSON.stringify(Ld)] };
}
function poPrzejsciu() { persist(); apply(); for (const x of allIds()) updateHead(x); renderTabs(); updateUndoUI(); }
function cofnijPrzejscie(r) {
  const z = store.spaces.find(s => s.id === r.z), d = store.spaces.find(s => s.id === r.d); if (!z || !d || !d.L.wins[r.id]) return false;
  if (JSON.stringify(z.L) === r.po[0] && JSON.stringify(d.L) === r.po[1]) { // nic się od tej pory nie ruszyło: oba układy co do piksela jak były
    z.L = clone(r.przed[0]); d.L = clone(r.przed[1]); if (space === z || space === d) L = space.L;
    for (const k of r.ids) { const q = RT.get(k); if (q) q.space = z.id; }
    poPrzejsciu();
  } else przeniesNaZakladke(r.id, r.z);
  return true;
}
/* Every desk keeps whole layouts in its steps. When the window comes back past moves made meanwhile, it goes into the steps of the desk it stands on now and out of those of the other one: Ctrl+Z of an older move there
   took it away for good, or put a second one of it (the second line, 25 Dec) */
function przejscieWKrokach(krok, r, tu, nieTu) {
  const po = id => { const u = arr(obj(hist[id]).undo), i = u.findIndex(k => k.razem === krok); return [...(i < 0 ? [] : u.slice(i + 1)), ...arr(obj(hist[id]).redo)].filter(k => k.L && k.L.wins); }, sp = store.spaces.find(s => s.id === tu); if (!sp || !sp.L.wins[r.id]) return;
  for (const k of po(tu)) if (!k.L.wins[r.id]) { const L1 = k.L = clone(k.L); for (const i of r.ids) { const f = sp.L.floats.find(x => x.id === i); if (!sp.L.wins[i] || !f) continue; L1.wins[i] = clone(sp.L.wins[i]); L1.floats.push(clone(f)); } }
  for (const k of po(nieTu)) if (k.L.wins[r.id]) { const zamkniete = k.L.closed; k.L = clone(k.L); closeWin(k.L, r.id); k.L.closed = clone(zamkniete || []); }
}
function zapiszPrzejscie(r) {
  const s = store.spaces.find(x => x.id === r.d), z = store.spaces.find(x => x.id === r.z); if (!s || !z) return null;
  r.po = [JSON.stringify(z.L), JSON.stringify(s.L)]; const nazwa = nazwaOkna(s.L.wins[r.id]);
  const krok = krokWspolny(t('okno {0} na zakładkę „{1}”', nazwa, spaceName(s)), () => { cofnijPrzejscie(r); przejscieWKrokach(krok, r, r.z, r.d); }, [r.z, r.d], { okno: true, ponow: () => { const q = przeniesNaZakladke(r.id, r.d); if (q) Object.assign(r, q); przejscieWKrokach(krok, r, r.d, r.z); } });
  jtoast(glRodzic(s.id) ? t('Okno „{0}” jest na pulpicie „{1}”.', nazwa, spaceName(s)) : t('Okno „{0}” jest na zakładce „{1}”.', nazwa, spaceName(s)), { label: t('Cofnij'), act: () => { krok.cofnij(); updateUndoUI(); } }, 8000);
  return krok;
}
const przeniesZMenu = (id, na) => { const r = przeniesNaZakladke(id, na); return !!r && !!zapiszPrzejscie(r); };
/* a window dropped on „Pusty pulpit” in all desks, or sent there from its menu: a desk of its own, named after it. Ctrl+Z takes the window back, and the desk with it when nothing else has come to stand there */
function oknoNaNowyPulpit(id) {
  const z = store.spaces.find(s => s.L.wins[id]); if (!z || phone) return null;
  const cur = store.cur, sp = nowyPulpit({ nazwa: lstr(nazwaOkna(z.L.wins[id]), 40) }), urodzony = JSON.stringify(znakPulpitu(sp)), precz = () => { // a desk he has named, painted or put something on stays
    const i = store.spaces.findIndex(s => s.id === sp.id), s = store.spaces[i]; if (i < 0 || JSON.stringify(znakPulpitu(s)) !== urodzony) return;
    if (store.cur === s.id) setSpace(z.id); store.spaces.splice(i, 1); delete hist[s.id]; renderTabs(); persist();
  };
  setSpace(cur); const r = przeniesNaZakladke(id, sp.id), krok = r && zapiszPrzejscie(r); if (!krok) { precz(); return null; }
  const cofnij = krok.cofnij, ponow = krok.ponow; krok.cofnij = () => { const tak = cofnij(); if (tak) { precz(); wszRysuj(); } return tak; };
  krok.ponow = () => { if (!store.spaces.some(s => s.id === sp.id)) { store.spaces.push(sp); renderTabs(); } const tak = ponow(); wszRysuj(); return tak; }; return sp;
}
const zakladkaPod = (x, y) => [...tabsEl.querySelectorAll('.jk-tab:not([hidden])')].find(b => { const r = b.getBoundingClientRect(); return r.width && x >= r.left && x <= r.right && y >= r.top - 8 && y <= r.bottom + 4; }) || null;
function raiseFloat(id) {
  id = czyjBok(id) || id;
  const i = L.floats.findIndex(f => f.id === id);
  if (i < 0 || i === L.floats.length - 1) return;
  L.floats.push(L.floats.splice(i, 1)[0]);
  apply(); persist();
}
function toggleMax(id) {
  if (!L.wins[id]) return;
  if (!phone) id = czyjBok(id) || id; // a panel has no whole screen of its own: its window takes it
  if (phone) { pelnyTelefon(id); return; } // a phone: the window takes the whole screen, Jaskinia's bars go (below)
  if (L.max === id && L.wins[id].st?.oglad) { koniecOgladania(id, true); return; } // a work he only looked at leaves no window (52b-prace.js)
  L.max = L.max === id ? null : id;
  L.lens = false; if (!L.max) wszedlGlebiej();
  logEv(L.max ? t('na cały ekran: {0}', tname(id)) : t('powrót do układu z {0}', tname(id)));
  closeMenus(); apply();
  for (const x of allIds()) updateHead(x);
  persist();
  // a world keeps the keyboard on the whole screen and back: with the hand resting over it no pointer comes in to give it the keys, and they stayed with „Wróć do układu” until a click, so his W and D went to Jaskinia (26 Dec)
  const w = L.wins[id]; if (w.type === 'gra' || w.type === 'przyrzad' || typeOf(w).okno) setTimeout(() => { focusWin(id, true); focusGame(id); }, 0);
  else if (L.max) RT.get(id)?.back.focus({ preventScroll: true });
}
/* ---------- the whole screen for one window on a phone ----------
   On a desk „Na cały ekran” gives a window the whole working field. A phone shows one window anyway, but under Jaskinia's
   two bars: a game had 72% of the height (a blind hand, 17 Dec, iPhone 13: 390×477 of 664) and the only way to more was
   „Nowa karta”, out of Jaskinia. Here the window takes the whole screen: the bars and its own strips go, a small button
   and Back bring them back; where the browser allows it (Android), the page goes full screen too and the address bar
   hides. Not saved: a reload comes back to the layout. */
let pelnyTel = null, pelnyX = null, pasLinku = null, telLezy = null, zObrotu = false;
/* turned on its side with a game in hand, the phone gives the game the whole screen, and back upright its place among the windows: as any film does */
function telObrot(lezy) {
  if (telLezy === lezy) return; const pierwszy = telLezy === null; telLezy = lezy; if (pierwszy && !lezy) return;
  queueMicrotask(() => {
    const id = phone ? phoneCurrent() : null, w = id && L.wins[id];
    if (lezy && !pelnyTel && w && (w.type === 'gra' || narzedzieOkna(w))) { pelnyTelefon(id, true); zObrotu = true; } else if (!lezy && zObrotu) { zObrotu = false; if (pelnyTel) pelnyTelefon(null); }
  });
}
/* a friend from a link, on a phone: the game and one strip above it, instead of three bars of a cockpit he has never seen (a blind hand, 24 Dec) */
function pasZLinku(id) {
  const w = L.wins[id], r = w.type === 'gra' ? R[w.pin || store.sel] : null, a = zGier();
  return h('div', { class: 'tel-pas' }, a ? h('a', { class: 'jk-gry', href: a }, icon('arrowL', 14), h('span', { text: t('Wszystkie gry') })) : h('b', { text: r ? r.short : winTitle(id) }),
    h('span', { class: 'tel-pas-p' }, h('button', { class: 'btn mini', type: 'button', onclick: () => kopiujLinkOkna(id) }, t('Wyślij')), h('button', { class: 'btn mini', type: 'button', onclick: () => pelnyTelefon(null) }, t('Wejdź głębiej'))));
}
function pelnyTelefon(id, wl) {
  const on = !!id && (wl ?? pelnyTel !== id), prev = pelnyTel;
  if (prev) RT.get(prev)?.el.classList.remove('pelny-tel');
  pelnyTel = on ? id : null;
  const zl = on && goscZLinku();
  root.classList.toggle('tel-pelny', on); root.classList.toggle('tel-zlinku', zl); pasLinku?.remove(); pasLinku = null;
  closeMenus();
  if (on) {
    if (L.focus !== id) phoneSwitch(id);
    RT.get(id)?.el.classList.add('pelny-tel');
    if (!zl) guardBack(); // Back leaves the whole screen first, not Jaskinia (M2); a friend with a link has no cockpit behind the game, his Back goes where he came from (a blind hand, 24 Dec: it took him into the cockpit first)
    if (!pelnyX) pelnyX = h('button', { class: 'tel-pelny-x', type: 'button', title: t('Wróć do układu'), 'aria-label': t('Wróć do układu'), onclick: () => pelnyTelefon(null) }, icon('restore', 15));
    if (zl) root.append(pasLinku = pasZLinku(id)); else root.append(pelnyX);
    try { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch { /* no full screen here: the bars are gone anyway */ }
    logEv(t('na cały ekran: {0}', tname(id)));
    if (L.wins[id]?.type === 'gra' || L.wins[id]?.type === 'przyrzad' || (L.wins[id] && typeOf(L.wins[id]).okno)) setTimeout(() => focusGame(id), 0);
  } else {
    pelnyX?.remove();
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* nothing to leave */ }
    if (prev) { logEv(t('powrót do układu z {0}', tname(prev))); wszedlGlebiej(); }
  }
}
let lastGameWin = null; // the game window Jozz used last: where a plain "Zagraj" goes
// bezKlawiatury: the window becomes the focused one, but the keyboard's place in the page stays (a key pressed over it, below)
function focusWin(id, bezKlawiatury) {
  mruZapisz(id); // Alt+` (59f-wszystkie.js)
  if (L.wins[id]?.type === 'gra') lastGameWin = id;
  if (phone) telOkno = id; zywaFokus(id); if (ramkaReki !== id) ramkaReki = null; // 52d, 52f: where the hand is, said by the tool itself
  const e0 = LIVE.get(id); if (e0) e0.rekaGdzieIndziej = false; // he came back to it by its bar or a key (rekaWOknie, 52-przyrzady.js)
  pasekAdresu(); // 59a-linki.js
  if (L.focus === id) return;
  const prev = L.focus;
  L.focus = id;
  if (prev) RT.get(prev)?.el.classList.remove('focused');
  RT.get(id)?.el.classList.add('focused');
  updateUndoUI(); persist();
  // a game window taken into use takes the keyboard too (a click on its header, a phone switch, a layout change)
  const ty = L.wins[id]?.type;
  if (!bezKlawiatury && (ty === 'gra' || ty === 'przyrzad' || (L.wins[id] && typeOf(L.wins[id]).okno)) && !/^(input|textarea|select)$/i.test(document.activeElement?.tagName || '')) setTimeout(() => focusGame(id), 0);
}
/* a game gets the keyboard (the owner, 18 Oct: WASD and the arrows moved Jaskinia instead of JV Web until fullscreen) */
function focusGame(id, tries = 24) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w || (w.type !== 'gra' && w.type !== 'przyrzad' && !typeOf(w).okno)) return;
  const fr = rt.body.querySelector('iframe');
  if (!fr) { if (tries > 0) setTimeout(() => focusGame(id, tries - 1), 150); return; }
  const go = () => { if (L.focus !== id) return; try { fr.focus(); fr.contentWindow?.focus(); } catch { /* a click inside the game still gives it the keys */ } };
  go();
  if (!fr.dataset.jkKeys) { fr.dataset.jkKeys = '1'; fr.addEventListener('load', go); }
}
function phoneSwitch(id) {
  if (!L.wins[id]) return;
  focusWin(id);
  apply();
  hideSheet();
}
/* one hand at a time on a window's zoom (Muse's second line on #260, 16 Dec: a button, a pinch or Ctrl + wheel set the zoom
   while a glide was on its way, and the glide's next frame pulled it back to its old aim) */
const doZoomu = new Map(); // window id -> { cel, x, y, px, py, raf }: a glide on its way (zoomPlynnieOkno)
const celReki = new Map(); // window id -> { cel, t }: the aim the wheel gave a moment ago, not rounded
function przerwijZoom(id) { const a = doZoomu.get(id); if (!a) return; cancelAnimationFrame(a.raf); a.raf = 0; doZoomu.delete(id); }
/* where the hand's zoom is going: each stop of the wheel adds to it. Counted from the rounded zoom, a trackpad's many small
   stops never got past 100% (a stop of 10 was rounded away, again and again; the same Muse's second line) */
function celZoomu(id) {
  const a = doZoomu.get(id); if (a) return a.cel;
  const o = celReki.get(id);
  return o && performance.now() - o.t < 400 ? o.cel : (L.wins[id]?.z || 1);
}
/* reka: the zoom comes from the hand's wheel (a glide that ends, a step to the hand); anything else (a button, a pinch, the
   menu) takes the zoom from a glide on its way, and only its sums are caught at 100% (a glide to 102% ended with a jump) */
function setZoom(id, z, quiet, reka) {
  const w = L.wins[id];
  if (!w || typeOf(w).noZoom) return;
  if (!reka) { przerwijZoom(id); celReki.delete(id); }
  z = Math.round(clamp(z, 0.5, 2.5) * 100) / 100;
  if (!reka && Math.abs(z - 1) < 0.03) z = 1;
  if (z === w.z) return;
  w.z = z;
  const rt = RT.get(id);
  rt.zoomer.style.zoom = zEff(w);
  rt.zoomer.dispatchEvent(new Event('jk-zoom')); // what is drawn for the zoom sets itself again (the map's names, 40-types.js)
  updateHead(id);
  clearTimeout(rt.timer);
  rt.timer = setTimeout(() => refreshWin(id), quiet ? 160 : 0);
  persist();
}
const zoomBy = (id, d) => setZoom(id, (L.wins[id]?.z || 1) + d);
/* zoom that keeps under the hand what was under it: the window scrolls by what the zoom moved (the content point under the
   pointer, in unzoomed pixels, stays under the pointer; once more after the window is drawn anew at its new size) */
function zoomToHand(id, z, x, y) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w) return;
  // the content point under the hand, measured from where the zoomed content really starts (the window's padding stays
  // unzoomed: counted from the body's edge, the point drifted by the padding times the zoom, 16 Dec)
  const z0 = zEff(w), zr0 = rt.zoomer.getBoundingClientRect();
  const px = (x - zr0.left) / z0, py = (y - zr0.top) / z0;
  // a window drawn anew at its new size lays its content out again (the map's family headers keep their height), so the
  // project under the hand is the anchor: the same point of the same project comes back under the pointer
  const pod = document.elementFromPoint(x, y)?.closest('[data-repo]'), pr = pod && rt.el.contains(pod) ? pod.getBoundingClientRect() : null;
  const kotwica = pr && pr.width && pr.height ? { repo: pod.dataset.repo, fx: (x - pr.left) / pr.width, fy: (y - pr.top) / pr.height } : null;
  // a step takes the zoom from a glide on its way, and remembers its own aim for the next stop
  przerwijZoom(id);
  const cel = clamp(z, 0.5, 2.5);
  setZoom(id, cel, true, true);
  celReki.set(id, { cel, t: performance.now() });
  const put = () => { const r2 = RT.get(id); if (!r2 || !L.wins[id]) return; const z1 = zEff(L.wins[id]), q = r2.zoomer.getBoundingClientRect(); r2.body.scrollLeft += q.left + px * z1 - x; r2.body.scrollTop += q.top + py * z1 - y; };
  const naKotwicy = () => {
    const r2 = RT.get(id), e = kotwica && r2 && r2.body.querySelector(`[data-repo="${CSS.escape(kotwica.repo)}"]`);
    if (!e) return put();
    const q = e.getBoundingClientRect();
    r2.body.scrollLeft += q.left + kotwica.fx * q.width - x; r2.body.scrollTop += q.top + kotwica.fy * q.height - y;
  };
  put(); setTimeout(naKotwicy, 220);
}
/* R14 on the map (his words 16 Nov: „level of detail działa jakoś nie płynnnie, bardzo skokowo”): one stop of the wheel is
   not a jump. The zoom goes there over a few frames, the point under the hand stays under it, and the next stop adds to
   where it is going, as on the wall (30-wall.js, zoomPlynnie). The map draws the same picture at every zoom from 100% up
   (wantKey), so the glide draws nothing anew. Measured with narzedzia/oko, 40 stops in and out: see the PR. (doZoomu and
   celReki stand above setZoom.) */
function zoomPlynnieOkno(id, z, x, y, min = 1) {
  const w = L.wins[id], rt = RT.get(id);
  if (!w || !rt) return;
  let a = doZoomu.get(id);
  if (!a) { a = { cel: w.z || 1, raf: 0 }; doZoomu.set(id, a); }
  // what is under the hand, taken once while the hand stands (read again each frame, rounded scrolling made it drift a
  // few pixels in a long turn): the content point, and the smallest thing there with the hand's place in it. Text that
  // flows anew at another zoom (the Kataster, a card) keeps the thing under the hand; a picture that only grows keeps both.
  if (a.px == null || Math.hypot(x - a.x, y - a.y) > 2) {
    const q = rt.zoomer.getBoundingClientRect(), z0 = zEff(w), e0 = document.elementFromPoint(x, y), r0 = e0 && rt.zoomer.contains(e0) && e0 !== rt.zoomer ? e0.getBoundingClientRect() : null;
    a.px = (x - q.left) / z0; a.py = (y - q.top) / z0;
    a.el = r0 && r0.width > 0 && r0.height > 0 ? e0 : null; a.fx = r0 ? (x - r0.left) / r0.width : 0; a.fy = r0 ? (y - r0.top) / r0.height : 0;
  }
  a.cel = clamp(z, min, 2.5); a.x = x; a.y = y;
  celReki.set(id, { cel: a.cel, t: performance.now() });
  const naReke = () => {
    const r2 = RT.get(id), w2 = L.wins[id]; if (!r2 || !w2) return;
    if (a.el && a.el.isConnected) { const q = a.el.getBoundingClientRect(); r2.body.scrollLeft += q.left + a.fx * q.width - a.x; r2.body.scrollTop += q.top + a.fy * q.height - a.y; return; }
    const z1 = zEff(w2), q = r2.zoomer.getBoundingClientRect(); r2.body.scrollLeft += q.left + a.px * z1 - a.x; r2.body.scrollTop += q.top + a.py * z1 - a.y;
  };
  // the end: rounded and saved as any zoom, but where the wheel put it (no catch at 100%), and the aim kept for the next stop
  const koniec = () => { cancelAnimationFrame(a.raf); a.raf = 0; doZoomu.delete(id); setZoom(id, a.cel, true, true); celReki.set(id, { cel: a.cel, t: performance.now() }); naReke(); };
  if (ruchMniej()) { koniec(); return; }
  if (a.raf) return;
  const krok = () => {
    const r1 = RT.get(id), w1 = L.wins[id];
    if (!r1 || !w1) { doZoomu.delete(id); return; }
    const zl = Math.log(w1.z || 1), cl = Math.log(a.cel);
    if (Math.abs(cl - zl) < 0.006) { koniec(); return; } // the last step: rounded and saved as any zoom
    // one frame: the exact zoom, and the window scrolls so the same point of the content stays under the hand
    w1.z = Math.exp(zl + (cl - zl) * 0.38);
    r1.zoomer.style.zoom = zEff(w1);
    naReke();
    a.raf = requestAnimationFrame(krok);
  };
  a.raf = requestAnimationFrame(krok);
}
function togglePin(id) {
  const w = L.wins[id];
  if (!w) return;
  if (w.pin) commit(t('odpięcie okna {0}', tname(id)), () => { w.pin = null; delete w.odbior; });
  else commit(t('przypięcie okna {0} do {1}', tname(id), R[store.sel]?.short), () => { w.pin = store.sel; });
}
function pickProject(id, name) {
  const w = L.wins[id];
  if (!w || !R[name]) return;
  if (w.pin && !w.odbior) commit(t('przypięcie okna {0} do {1}', tname(id), R[name].short), () => { w.pin = name; });
  else select(name, 'picker');
}
function setStats(patch) {
  Object.assign(statFilter(L), patch);
  persist();
  closeMenus();
  for (const id of allIds()) if (typeOf(L.wins[id]).stats) refreshWin(id);
}
function select(name, via) {
  if (!R[name]) return;
  const changed = store.sel !== name;
  for (const w of Object.values(L.wins)) if (w.odbior) { delete w.odbior; w.pin = null; } // a desk somebody left: its following windows showed what he was looking at; from the first choice here they go with it
  if (changed) { store.sel = name; updateSelStyle(); renderSelBox(); persist(); logEv(t('zaznaczony: {0}', R[name].short)); }
  pasekAdresu();
  for (const id of allIds()) { refreshWin(id); RT.get(id)?.onSel?.(name); panelNRysuj(id); }
  if (changed && phone && via === 'win') showSelSheet(name);
}
function updateSelStyle() {
  const n = String(store.sel || '').replace(/["\\]/g, '');
  selStyle.textContent = n ? `.jk .krow[data-repo="${n}"] > .khead, .jk .spis-r[data-repo="${n}"], .jk .st-tbl tr[data-repo="${n}"] > td { background: var(--sel-bg); }
.jk .krow[data-repo="${n}"] > .khead, .jk .spis-r[data-repo="${n}"] { box-shadow: inset 3px 0 0 var(--sel); }
.jk .st-tbl tr[data-repo="${n}"] > td:first-child { box-shadow: inset 3px 0 0 var(--sel); }
.jk .parcel[data-repo="${n}"] rect.ring { stroke-width: 3.5; stroke: var(--sel); }
.jk .prz-k[data-repo="${n}"] > .prz-kb { outline: 3px solid var(--sel); outline-offset: -3px; }
.jk .wc[data-repo="${n}"] > .wc-box { outline: 2px solid var(--sel); outline-offset: 3px; }` : '';
}
/* open (or reuse) a window of a kind: the phone switches to it, a desk gets a floating one */
function openWinOfType(type, opts = {}) {
  const ex = allIds().find(id => L.wins[id].type === type && (!opts.free || !L.wins[id].pin));
  // what he asks for never comes under what fills the screen: the big view, or a window on the whole of a grid, goes back to its place first („Co nowego” from its link lit only its button on the strip, 26 Dec)
  const zdejmijCale = () => { if (!phone && L.max && L.max !== ex && (L.lens || !pulpitTu())) { L.max = null; L.lens = false; } };
  if (ex && !opts.fresh) {
    if (opts.st) commit(t('okno {0}', tname(ex)), () => { Object.assign(L.wins[ex].st, opts.st); });
    focusWin(ex);
    if (phone) phoneSwitch(ex);
    // a float that went past an edge comes in just as far as it has to; Ctrl+Z sends it back out
    else if (isFloat(ex)) { raiseFloat(ex); if (!commit(t('przywołanie okna {0} na ekran', tname(ex)), () => { zdejmijCale(); floatIntoView(ex); })) apply(); }
    else if (L.max && L.max !== ex) toggleMax(ex);
    RT.get(ex)?.el.classList.add('flash');
    setTimeout(() => RT.get(ex)?.el.classList.remove('flash'), 700);
    if (opts.lens) lensOn(ex);
    return ex;
  }
  // a closed window of this type waits at the edge: that one comes back as it was and its button goes, instead of a new
  // window beside it (8 Dec: Ctrl+, and closing, three times, left three „Ustawienia” buttons; a blind hand saw the first)
  const back = opts.fresh || phone ? null : [...(L.closed || [])].reverse().find(c => c.win && c.win.type === type && (!opts.free || !c.win.pin));
  if (back && !back.max) zdejmijCale();
  const rid = back ? restoreClosed(back.key) : null;
  if (rid) {
    if (opts.st) commit(t('okno {0}', tname(rid)), () => { Object.assign(L.wins[rid].st, opts.st); });
    if (opts.lens) lensOn(rid);
    return rid;
  }
  const id = newWinId(), W = stage.clientWidth, Hh = stage.clientHeight;
  const fw = opts.w || 0.6, fh = opts.h || 0.78;
  commit(t('otwarcie okna {0}', t(TYPES[type].name)), () => {
    zdejmijCale(); L.wins[id] = { type, z: 1, pin: opts.pin || null, st: { ...(opts.st || {}) } };
    if (type === 'notatki' && !L.wins[id].st.note) L.wins[id].st.note = noteNew();
    // on a phone one window fills the screen whichever way it stands; over the layout, not in it: opened there, it cut his Start on the computer in half and Ctrl+Z was grey (a blind hand, 24 Dec)
    if (phone || !W) L.floats.push({ id, x: opts.x != null ? opts.x : (1 - fw) / 2, y: opts.y != null ? opts.y : (1 - fh) / 2.4, w: fw, h: fh, anchor: null });
    else if (opts.x == null && opts.y == null && naSlad(L, id, W, Hh)) floatIntoView(id); // where the last one of its kind stood
    else if (pulpitTu() && opts.x == null && opts.y == null) L.floats.push({ id, ...miejsceNaPulpicie(type, id, opts.czyta), anchor: null });
    else L.floats.push({ id, x: opts.x != null ? opts.x : (1 - fw) / 2, y: opts.y != null ? opts.y : (1 - fh) / 2.4, w: fw, h: fh, anchor: null });
    if (!phone && W && opts.x == null && opts.y == null && !pulpitTu()) nieNaSobie(L.floats.find(f => f.id === id), W, Hh);
  });
  focusWin(id);
  if (phone) phoneSwitch(id);
  if (opts.lens) lensOn(id);
  return id;
}
/* On a tab a new window comes to the middle, and the second one came exactly over the first: „the other is gone” (somebody else's hand, 27 Dec). It steps aside so that the bar of the one below can be seen and taken */
function nieNaSobie(f, W, Hh) {
  if (!f) return; const na = () => L.floats.some(q => q !== f && Math.abs(q.x - f.x) * W < 20 && Math.abs(q.y - f.y) * Hh < 20);
  for (let i = 0; i < 6 && na(); i++) { f.x += 40 / W; f.y += 36 / Hh; } if (f.x + f.w > 1) f.w = Math.max(0.3, 1 - f.x); if (f.y + f.h > 1) f.h = Math.max(0.3, 1 - f.y);
}
/* where a window opened on a desk stands (10-model.js, wolneMiejsceOkna). The size is of its kind: a tool and a game take a good half of the field, what is read from top to bottom comes as the
   column it wants to be, a small window of the house (steps, sliders) as a panel. czyta: a link brought him to this one window (59-adresy.js), so it stands over the others rather than lower than half its height: „Co nowego” 240 px high in the last free corner showed one card and a half (25 Dec). So four things opened one after another stand beside each other and nobody has to carry them */
function miejsceNaPulpicie(type, bez = null, czyta = false) {
  const W = stage.clientWidth, Hh = stage.clientHeight, pole = { w: W, h: poleH() }, kol = KOLUMNY[type], a = pdlApi(), k = a && a.kamera(), stoja = allIds().filter(x => x !== bez && !czyjBok(x) && x !== L.max).map(x => { const f = L.floats.find(q => q.id === x); return f ? floatPx(f, W, Hh) : rects.wins[x]; }).filter(Boolean);
  const ikony = a && k && a.t < 0.5 ? Object.values(a.cele()).map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })) : [], praca = type === 'przyrzad' || type === 'gra';
  const r = wolneMiejsceOkna(kol ? { w: kol + 60, h: Math.min(pole.h * 0.86, 720), min: czyta ? 0.55 : 0 } : String(type).startsWith(OKNO_PREF) ? { w: 400, h: Math.min(pole.h * 0.62, 520) } : { w: clamp((praca ? 0.54 : 0.44) * W, Math.min(560, W), 1300), h: Math.min(pole.h * (praca ? 0.88 : 0.8), 900), ...(praca ? { prop: 0.66 } : {}) }, pole, [...stoja, ...pdlZajete()], ikony);
  return { x: r.x / W, y: r.y / Hh, w: r.w / W, h: r.h / Hh };
}
/* the window shown big over the layout, 90% of the screen; Esc, its back button or a click beside it returns */
function lensOn(id) {
  if (phone || !L.wins[id]) return;
  L.max = id; L.lens = true;
  logEv(t('duży podgląd: {0}', tname(id)));
  closeMenus(); apply();
  for (const x of allIds()) updateHead(x);
  persist();
  RT.get(id)?.back.focus({ preventScroll: true });
}
/* where a floating window opened from another one stands so that both stay in sight: over its widest free side, as shares of the
   stage. Nothing when no side has room for a picture (the window fills the stage) and on a phone. */
function obokOkna(id) {
  const r = RT.get(id)?.rect, W = stage.clientWidth, H = stage.clientHeight, m = 10;
  if (!r || phone) return {};
  const obraz = s => Math.min(s.w / 1.6, s.h); // how high a 16:10 picture fits there
  const b = [{ x: 0, y: 0, w: r.x, h: H }, { x: r.x + r.w, y: 0, w: W - r.x - r.w, h: H }, { x: 0, y: 0, w: W, h: r.y }, { x: 0, y: r.y + r.h, w: W, h: H - r.y - r.h }].sort((p, q) => obraz(q) - obraz(p))[0];
  if (obraz(b) < 340) return {};
  return { x: (b.x + m) / W, y: (b.y + m) / H, w: (b.w - 2 * m) / W, h: Math.min(b.h - 2 * m, (b.w - 2 * m) * 0.85) / H };
}
/* A list is a column and what it stands beside takes the rest. Jozz's recording, 24 Dec: twice in eleven minutes he put a game beside the list by hand and then drew the
   list into a column, nine seconds each time; the list knows its own width, so the border goes there by itself. px, for the kinds that are read from top to bottom */
const KOLUMNY = { zagraj: 300, spis: 280, zmiany: 320, ustalenia: 340, czeka: 340, karta: 360, stan: 330, galezie: 340, notatki: 320, wiedza: 340, nowe: 340, sygnaly: 320, strojenie: 320, rozmowa: 390 };
const kolumnaOkna = id => KOLUMNY[L.wins[id]?.type] || 0;
/* the two that now stand side by side: the border between them where the column wants it; nothing changes for two columns, for two others, and where there is little room */
function kolumnaObok(a, b) {
  const pa = kolumnaOkna(a), pb = kolumnaOkna(b); if (!pa === !pb || phone) return;
  const dv = layoutRects(L.tree, stage.clientWidth || 1600, stage.clientHeight || 900).divs.find(d => d.d === 'row' && d.node.a.t === 'w' && d.node.b.t === 'w' && [d.node.a.id, d.node.b.id].sort().join() === [a, b].sort().join());
  if (dv && dv.span >= (pa || pb) * 2.4) dv.node.r = shareAt(dv, kolumnaOkna(dv.node.a.id) || dv.span - GAP - kolumnaOkna(dv.node.b.id));
}
/* how much of the window under the hand the carried one will take, for the picture of the place */
const udzialKolumny = (id, target, zone) => { const w = rects.wins[target]?.w || 0, a = kolumnaOkna(id), b = kolumnaOkna(target); return /^(left|right)$/.test(zone || '') && !a !== !b && w >= (a || b) * 2.4 ? (a ? a / w : 1 - b / w) : 0.5; };
/* put a new window beside another (inside a commit): tiled windows split, a floating one gets a neighbour, the phone stacks */
function winBeside(anchor, nid, side, share) {
  if (!L.tree && (phone || !L.wins[anchor])) { L.floats.push({ id: nid, ...(phone ? { x: 0.2, y: 0.1, w: 0.6, h: 0.78 } : miejsceNaPulpicie(L.wins[nid].type, nid)), anchor: null }); return; } // a desk without a grid: free, over it
  if (phone || !L.wins[anchor]) { const host = hasLeaf(L.tree, anchor) ? anchor : (phoneCurrent() && hasLeaf(L.tree, phoneCurrent()) ? phoneCurrent() : leafIds(L.tree)[0]); L.tree = splitAt(L.tree, host, 'bottom', nid, 0.5); return; }
  if (isFloat(anchor)) {
    // room on the right: the neighbour goes there; no room: the two share the width, side by side, nothing covered
    const f = L.floats.find(x => x.id === anchor), tak = przyKrawedzi(f) ? { przed: { ...f.przed } } : {}; // beside a window on a half the other half, and the same way back
    if (f.x + f.w * 2 <= 1.02) { L.floats.push({ id: nid, x: clamp(f.x + f.w, 0, 0.9), y: f.y, w: f.w, h: f.h, anchor: null, ...tak }); return; }
    const w2 = 0.5;
    f.x = 0; f.w = w2;
    L.floats.push({ id: nid, x: w2, y: f.y, w: w2, h: f.h, anchor: null, ...tak });
    return;
  }
  if (L.max) L.max = null;
  L.tree = splitAt(L.tree, anchor, side, nid, share); if (side === 'right' || side === 'left') kolumnaObok(anchor, nid);
}

/* ---------- N: a window's side panel, as in Blender (his 15 Dec 23:28) ----------
   „w blenderze przycisk "n" otwiera prawe okno gdy jest zamkniete, a przycisk "t" lewy panel, w różnych oknach mogą być to
   ruzne panele” and „tak jak mogę przesuwać i zmieniac rozmiary okien, tak powinienem wewnątrz okien też móc dostosowywać
   rozmiary struktur i paneli”. In the windows of the Przegląd, on the wall and by a game, N opens beside the content the
   card of the selected project (the same view as the Karta window; a game window shows its own game's): what the hand
   points at shows its properties without a second window. The border is pulled by the hand; a double click on it or N
   again closes it; width and state ride with the window (Fable's panelOkna, 48-panele.js). Closed, it leaves nothing on
   screen (8 Dec: „takich guwien jest cała masa”): N, the window menu or the header's tool open it. */
/* Every window has it, also one nobody has written yet; until 24 Dec it was a list of five, and in the other thirty „nacisniecie "n" (…) chuja daje”. Without it: the card
   itself, an empty window, and what runs a page of its own, which has the card in the panel at its window (50b-przy-oknie.js). */
const BEZ_N = new Set(['karta', 'wybor', 'gra', 'przyrzad']);
const panelNTu = id => { const k = L.wins[id]?.type; return !phone && !!k && !BEZ_N.has(k) && !k.startsWith(OKNO_PREF) && !czyjBok(id); };
function panelNStart(id) {
  const rt = RT.get(id);
  if (!rt || rt.pnBox || typeof panelOkna !== 'function') return;
  const inner = h('div', { class: 'wpn-in' }), box = h('aside', { class: 'wpn', 'aria-label': t('Panel N: karta projektu') }, inner);
  rt.el.append(box);
  rt.pnBox = box; rt.pnIn = inner;
  const zapis = () => { const w = L.wins[id]; if (!w) return { st: {} }; const pp = ((w.st ||= {}).panele ||= {}); if (!pp.n) pp.n = { w: 320, zw: true }; return w; };
  const c = { get win() { return zapis(); }, save: () => { persist(); panelNRysuj(id); rt.bPn?.classList.toggle('on', panelNOtwarty(id)); }, onDispose: f => { rt.pnDispose = f; } };
  rt.pn = panelOkna(c, { root: rt.el, panel: box, strona: 'r', klucz: 'n', nazwa: t('Karta projektu'), pole: () => ({ getBoundingClientRect: () => { const r = rt.el.getBoundingClientRect(), g = rt.head.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, top: g.bottom, height: r.bottom - g.bottom }; } }), min: 240, max: 560, dom: 320, klawisz: null, znak: 'n', aktywny: () => panelNTu(id) }); // the key comes through 50c-polka.js, after a panel of the content's own has had it: both answered one N in „Rozmowa”
  panelNRysuj(id);
}
function panelNOtwarty(id) { const w = L.wins[id]; return !!w && panelNTu(id) && !!w.st?.panele?.n && !w.st.panele.n.zw; }
function panelNRysuj(id) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !rt.pnBox) return;
  const on = !!w && panelNOtwarty(id);
  rt.el.classList.toggle('ma-pn', on);
  if (!on) { rt.pnKey = null; rt.pnIn.replaceChildren(); return; }
  const game = w.type === 'gra' && (w.pin || w.st?.repo);
  const name = R[game] ? game : R[w.pin] ? w.pin : store.sel;
  if (rt.pnKey === name) return;
  rt.pnKey = name;
  rt.pnIn.replaceChildren(name && R[name] && B.repoView ? B.repoView(R[name]) : h('p', { class: 'jk-empty jk-pad', text: t('Zaznacz projekt, a tu stanie jego karta.') }));
}
function panelNPrzelacz(id) { if (RT.get(id)?.pn && panelNTu(id)) RT.get(id).pn.przelacz(); }

/* ---------- a thing carried out of its window and let go over another ----------
   The owner's R16 (21 Oct: „prubowałem przerzucić przedmioty na scene, przeciagając je xDDDD”): a project card or tile
   let go over another window does there what that window does with a project. The game window plays it, an empty window
   becomes its Karta, a window pinned to a project takes this one, and any other window shows the selection. While the
   hand carries it, the window under it is tinted and a word by the hand says what letting go will do. A window offers
   this through its context (ctx.dropOver, ctx.drop); a page of its own (the Przestrzeń) through B.HOOK.nadOknem and
   B.HOOK.upusc. */
// the window the eye sees at that point: the first one from the top (a floating window over a tiled one wins)
function topWinAt(x, y) {
  for (const n of document.elementsFromPoint(x, y)) {
    const w = n.closest && n.closest('section.win');
    if (w && w.dataset.id && L.wins[w.dataset.id] && !w.hidden && !w.classList.contains('behind') && !w.classList.contains('off')) return w.dataset.id;
  }
  return null;
}
function winAt(x, y, except) {
  for (const n of document.elementsFromPoint(x, y)) {
    const w = n.closest && n.closest('section.win');
    if (!w) continue;
    const id = w.dataset.id;
    if (id && id !== except && L.wins[id] && !w.hidden && !w.classList.contains('behind') && !w.classList.contains('off')) return id;
    if (id === except) continue;
  }
  return null;
}
function dropWhat(id, name) {
  const w = L.wins[id], r = R[name];
  if (!w || !r) return null;
  if (w.type === 'gra') return r.pages && !B.tylkoWKarcie(r) && gamesInWindow() ? { kind: 'gra', label: t('puść: zagraj tu w {0}', r.short) } : { kind: null, label: t('{0} nie gra w oknie', r.short) };
  if (w.type === 'wybor') return { kind: 'karta', label: t('puść: Karta projektu {0} w tym oknie', r.short) };
  if (typeOf(w).follows && w.pin) return { kind: 'pin', label: t('puść: to okno pokaże {0}', r.short) };
  return { kind: 'sel', label: t('puść: zaznacz {0}', r.short) };
}
/* the word by the hand and the places that take a thing are the one hand's (58c-niesienie.js); this stays what a window does with a project */
function dropThing(name, x, y, from) {
  const id = winAt(x, y, from), what = id ? dropWhat(id, name) : null;
  if (!what || !what.kind) return false;
  const w = L.wins[id], r = R[name];
  if (what.kind === 'gra') { B.HOOK.play(r, { into: id }); return true; }
  if (what.kind === 'karta') { if (commit(t('Karta projektu {0} w pustym oknie', r.short), () => { w.type = 'karta'; w.st = {}; w.pin = name; })) rememberType('karta'); }
  else if (what.kind === 'pin') commit(t('przypięcie okna {0} do {1}', tname(id), r.short), () => { w.pin = name; });
  else {
    select(name, 'drop');
    // the window shows where the thing is: its row in the Kataster or the Spis, its plot on the map (blind hand, 16 Dec: a
    // tile let go on the Kataster only changed the selection and the Kataster stayed where it was)
    const el = RT.get(id)?.body.querySelector(`[data-repo="${CSS.escape(name)}"]`);
    if (el) { el.scrollIntoView({ block: 'center', inline: 'nearest' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 900); }
  }
  focusWin(id);
  RT.get(id)?.el.classList.add('flash'); setTimeout(() => RT.get(id)?.el.classList.remove('flash'), 700);
  return true;
}

/* ---------- a word at projects, and a project's own menu wherever it stands in a list or on the map ----------
   A word to the agents at projects: the same window as the flag and Ctrl+. (55-feedback.js), pinned in the house to those
   projects, standing where the hand right-clicked (the Przestrzeń has it at its tiles and families; the wall and the lists
   did not: Opus Code's hands and a blind hand, 16 Dec). rodzaj: 'rzecz', 'zaznaczone' or 'ramka'. */
function slowoPrzyProjektach(names, rodzaj, at, wybierz) {
  if (typeof uwagaPop !== 'function' || !names.length) return null;
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const nazwy = names.map(n => R[n]?.short || n), bez = names.filter(n => !ids[n]).map(n => R[n]?.short || n);
  const label = rodzaj === 'ramka' ? t('Powiedz agentom o ramce ({0})', names.length) : rodzaj === 'rodzina' ? t('Powiedz agentom o rodzinie ({0})', names.length) : rodzaj === 'zaznaczone' ? t('Powiedz agentom o zaznaczonych ({0})', names.length) : t('Powiedz agentom o tym');
  const desc = miejsceJa ? t('agenci dostaną je razem z tym, na co teraz patrzysz') : hasMiejsce() ? t('jesteś gościem: nie dojdzie, póki nie wejdziesz jako właściciel') : t('ta strona nie ma domu: zostanie w tej przeglądarce');
  return { label, desc, icon: 'flag', act: () => {
    if (names.length === 1) (wybierz || (n => select(n, 'menu')))(names[0]);
    uwagaPop(null, null, { dotyczy: names.filter(n => ids[n]).map(n => ids[n]), nazwy, przy: nazwy.length <= 5 ? nazwy.join(', ') : nazwy.slice(0, 5).join(', ') + ' +' + (nazwy.length - 5), pominiete: bez.join(', '), at });
  } };
}
/* a project with nothing to play does not end on GitHub: one item leaves the agents the wish at it, written already (S5,
   his 17 Oct: an old, almost abandoned repo, „dzięki bardzo niskiemu progowi wejścia (…) mogłem szybko przetestować,
   odkryć nową zajawkę”; the morning's list, item 23: Splat Game Lab had only „Otwórz na GitHubie”). Nothing goes before
   he sends it: the window is the same as Ctrl+. at the project, with the sentence in it. */
function chceZagrac(name, at, wybierz) {
  const r = R[name];
  // the Jaskinia itself, new and old, is the place he works in, not a thing to ask a version to play of (neither record
  // has a page to play in the house's data)
  if (!r || r.pages || r.life === 'zakończone' || name === 'Jaskinia' || name === 'Jozz-Cave-Workbench') return null;
  const it = slowoPrzyProjektach([name], 'rzecz', at, wybierz);
  if (!it) return null;
  return { label: t('Chcę w to zagrać'), desc: t('słowo do agentów przy tym projekcie: wersja, w którą da się zagrać'), icon: 'play', act: () => {
    it.act();
    const zdanie = t('Chcę w to zagrać: zróbcie wersję, w którą da się zagrać w oknie.');
    const wpisz = (n = 0) => {
      const ta = [...document.querySelectorAll('textarea.jk-in')].pop();
      if (!ta) { if (n < 20) setTimeout(() => wpisz(n + 1), 30); return; }
      if (!ta.value.trim()) { ta.value = zdanie; ta.dispatchEvent(new Event('input', { bubbles: true })); }
      try { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } catch { /* not a field any more */ }
    };
    wpisz();
  } };
}
/* the right button on a project in the Kataster, the Spis, a statistics table or the map: that project's menu, the same as
   a card's on the wall (R17; the old Jaskinia had it; a blind hand, 16 Dec: there was no menu at all) */
function projektMenu(name, at) {
  const r = R[name];
  if (!r) return;
  const gra = r.pages && r.life !== 'zakończone';
  openMenu(null, [
    { head: r.short },
    { label: t('Karta projektu'), icon: 't_karta', act: () => { select(name, 'menu'); openWinOfType('karta', { free: true }); } },
    gra ? { label: t('Zagraj'), icon: 'play', act: () => { if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r)); } } : null,
    gra && gamesInWindow() && !B.tylkoWKarcie(r) ? { label: t('Zagraj w nowym oknie obok'), icon: 'play', act: () => { if (B.HOOK.play?.(r, { beside: true }) !== true) B.openUrl(B.adresGry(r)); } } : null,
    chceZagrac(name, at),
    slowoPrzyProjektach([name], 'rzecz', at),
    rodzMenu(name, at), // 54f-mapa-pod-reka.js
    r.url ? { label: t('Otwórz na GitHubie'), icon: 'ext', act: () => B.openUrl(r.url) } : null,
  ], at);
}
document.addEventListener('contextmenu', e => {
  if (e.defaultPrevented || !e.target.closest || e.target.closest('input, textarea, select')) return;
  const at = { x: e.clientX, y: e.clientY };
  const el = e.target.closest(NIESIONE + ', a[href^="#repo~"], [data-projekt]'), name = el && (el.closest('[data-repo]')?.dataset.repo || el.dataset.projekt || (el.hash || '').slice(6));
  if (el && name && R[name] && el.closest('section.win')) { e.preventDefault(); projektMenu(name, at); return; }
  // R17 beyond the things (blind hands, 16 Dec: the empty map and the family headers of the Przegląd had no menu): a family
  // on the map, a family header of the Kataster or the Spis, and the empty map. Text in a Kataster row keeps the browser's
  // own menu (copying a note from a row is real work).
  const win = e.target.closest('section.win'), id = win && win.dataset.id;
  if (!id || !L.wins[id]) return;
  const fam = e.target.closest('.jk-map g.district[data-fam], .kataster .fam-h, .spis-f[data-fam]');
  const famId = fam && (fam.dataset.fam || fam.closest('section.fam')?.dataset.fam); // ids in a window get a suffix, data-fam does not
  if (famId && FAM[famId]) { e.preventDefault(); rodzinaMenu(id, famId, at); return; }
  if (e.target.closest('.jk-map')) { e.preventDefault(); mapaMenu(id, at); }
});
/* a random project with a game, in the game window: „z nudów trafiam na coś starego i od razu działa” (S5; 25 Nov, Anvil
   with his niece: „20 minut zajebistej frajdy z randoma”) */
function zagrajLos(names) {
  const n = names[Math.floor(Math.random() * names.length)], r = R[n];
  if (!r) return;
  select(n, 'menu');
  if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r));
  jtoast(t('Los padł na: {0}', r.short));
}
const zGra = n => { const r = R[n]; return !!r && !!r.pages && !B.tylkoWKarcie(r) && r.life !== 'zakończone'; };
function rodzinaMenu(id, famId, at) {
  const f = FAM[famId], w = L.wins[id], names = f.repos.filter(n => R[n]), gry = names.filter(zGra);
  openMenu(null, [
    { head: f.name + ' · ' + tn(names.length, 'świat', 'światy', 'światów') },
    gry.length ? { label: t('Zagraj coś z tej rodziny'), desc: t('losowy projekt z grą, w oknie gry'), icon: 'play', act: () => zagrajLos(gry) } : null,
    w.type === 'mapa' ? { label: t('Przybliż tę rodzinę'), desc: t('okno przybliża się do niej; 100% w pasku okna wraca'), act: () => przyblizRodzineMapy(id, famId) } : null,
    slowoPrzyProjektach(names, 'rodzina', at),
  ].filter(Boolean), at);
}
function mapaMenu(id, at) {
  const w = L.wins[id], gry = D.repos.map(r => r.name).filter(zGra);
  openMenu(null, [
    { head: t('Mapa działek') },
    gry.length ? { label: t('Zagraj coś losowego'), desc: t('jeden z {0} projektów z grą, w oknie gry', gry.length), icon: 'play', act: () => zagrajLos(gry) } : null,
    w.z && w.z !== 1 ? { label: t('Cała mapa w oknie'), desc: t('przybliżenie 100%'), act: () => setZoom(id, 1) } : null,
    typeof nowyProjekt === 'function' ? { label: t('Nowy projekt…'), desc: t('nazwa i jedno zdanie; stanie między pozostałymi'), act: () => nowyProjekt(at) } : null,
    { label: t('Ułóż mapę z danych'), desc: t('każdy wraca na miejsce według wielkości projektu; Ctrl+Z oddaje Twoje'), icon: 'reset', act: mapaOdNowa },
    typeof slowoTeraz === 'function' ? { label: t('Powiedz agentom o tym widoku'), icon: 'flag', act: () => slowoTeraz() } : null,
    { sep: true },
    { label: t('Menu okna…'), act: () => winMenu(id, null, at) },
  ].filter(Boolean), at);
}
// the window zooms so the family fills it as far as the zoom allows, then scrolls to it
function przyblizRodzineMapy(id, famId) {
  const rt = RT.get(id), w = L.wins[id], sel = `.jk-map g.district[data-fam="${CSS.escape(famId)}"]`;
  const g = rt && rt.body.querySelector(sel);
  if (!g || !w) return;
  const br = rt.body.getBoundingClientRect(), fr = g.getBoundingClientRect();
  if (!fr.width || !fr.height) return;
  setZoom(id, (w.z || 1) * Math.min(br.width / fr.width, br.height / fr.height) * 0.96, true);
  setTimeout(() => {
    const r2 = RT.get(id), g2 = r2 && r2.body.querySelector(sel);
    if (!g2) return;
    const b2 = r2.body.getBoundingClientRect(), f2 = g2.getBoundingClientRect();
    r2.body.scrollLeft += f2.left - b2.left - 6; r2.body.scrollTop += f2.top - b2.top - 6;
  }, 220);
}
/* the middle button takes over from a zoom still gliding: the zoom stays where it has come, rounded and saved, and the
   hand moves the view at once (a blind hand, 16 Dec: the first drag right after the wheel did nothing; the map was still
   gliding, so its window did not scroll yet, and the glide set the scroll under the hand on every frame). Registered
   before the middle button's own drag (51-srodkowy.js), so that one finds a window that scrolls. */
document.addEventListener('pointerdown', e => {
  if (e.button !== 1 || !doZoomu.size) return;
  const id = e.target.closest?.('section.win')?.dataset.id;
  if (!id || !doZoomu.has(id)) return;
  przerwijZoom(id);
  const w = L.wins[id];
  if (w) setZoom(id, w.z, true, true);
}, true);

/* the wheel over a row of counters too narrow for them moves the row sideways, as over a Blender header; at its end the
   wheel goes on to the list as before, and Ctrl+wheel still zooms the window (jaskinia.css, .kcounts) */
document.addEventListener('wheel', e => {
  if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const k = e.target.closest?.('.jk .kcounts');
  if (!k || k.scrollWidth <= k.clientWidth + 1) return;
  const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), max = k.scrollWidth - k.clientWidth;
  const x = clamp(k.scrollLeft + dy, 0, max);
  if (Math.abs(x - k.scrollLeft) < 0.5) return; // at its end: the list scrolls
  k.scrollLeft = x;
  e.preventDefault();
}, { capture: true, passive: false });

/* ---------- a project carried out of a list or the map (R16 beyond the wall) ----------
   His words, 21 Oct: „prubowałem przerzucić przedmioty na scene, przeciagając je xDDDD”. Since 25 Dec one hand carries every thing (58c-niesienie.js);
   these rows, parcels and tiles are among its sources, and the list here is the one the right button knows them by. */
const NIESIONE = '.krow > .khead, .spis-r, .st-tbl tr[data-repo], .parcel, .play-tile';

/* ---------- gestures: borders ----------
   A border goes where the hand takes it. Past the smallest size the squeezed part keeps following the hand, and under half
   of that size it goes to sleep when let go, into a button on the edge it was pushed to, like Blender's side panels (the
   owner, 15 Nov 13:48; 9 Dec 00:59: „to uspienie mialo byc gdy okno przesuwam całkowice az zniknie”; 15 Dec 21:10: „nadal
   nie mogę przesunąć okna całkowicie aż zniknie”). Pushed more than SQUEEZE px under its smallest size it sleeps when let
   go; just under it, it stands at the smallest (a blind hand, 15 Dec: with half the size as the line, a panel let go at
   85-170 px came back to 170 px, the „4 centymetry” he never wanted hanging). */
const SQUEEZE = 24;
/* where two borders meet (four windows, or a border ending on another), the press takes both, and the cursor says so before
   the press (a blind hand, 16 Dec: where four windows met, the cursor said one way and one border moved; a grid of panes
   elsewhere moves both, VS Code among them). The other border: the nearest one across, a few pixels from the hand. */
function krzyzowka(el, x, y) {
  const d0 = el._dv?.d, m = 5;
  if (!d0) return null;
  for (const o of stage.querySelectorAll('.jk-div')) {
    if (o === el || !o._dv || o._dv.d === d0) continue;
    const r = o.getBoundingClientRect();
    if (x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m) return o;
  }
  return null;
}
function divDown(e, el) {
  if (e.button !== 0) return;
  e.preventDefault();
  closeMenus();
  const before = clone(L), dv0 = el._dv, el2 = coarse.matches ? null : krzyzowka(el, e.clientX, e.clientY);
  el.setPointerCapture(e.pointerId);
  root.classList.add('dragging', el2 ? 'cur-move' : dv0.d === 'row' ? 'cur-ew' : 'cur-ns');
  el2?.classList.add('on');
  el.classList.add('on');
  const sr = stageRect(), axis = dv0.d === 'row' ? 'w' : 'h';
  try { getSelection()?.removeAllRanges(); } catch { /* nothing selected */ }
  let squeeze = null; // { part: 'a' | 'b', ids, asleep } while a part is pushed under its smallest size
  const mark = ids => { for (const [id, rt] of RT) rt.el.classList.toggle('zasypia', !!ids && ids.includes(id)); };
  const move = ev => {
    const dv = el._dv, n = dv.node, room = dv.span - GAP;
    const p = (dv.d === 'row' ? ev.clientX - sr.left - dv.x0 : ev.clientY - sr.top - dv.y0) - GAP / 2;
    const ma = minSize(n.a, axis), mb = minSize(n.b, axis);
    let r;
    squeeze = null;
    if (room > ma + mb && p < ma) { r = clamp(p, 0, ma) / room; squeeze = { part: 'a', ids: leafIds(n.a), asleep: p < ma - SQUEEZE }; }
    else if (room > ma + mb && p > room - mb) { r = clamp(p, room - mb, room) / room; squeeze = { part: 'b', ids: leafIds(n.b), asleep: room - p < mb - SQUEEZE }; }
    else r = shareAt(dv, p);
    // the border across moves with the hand's other coordinate (without the squeeze: only the pressed one puts a part to sleep)
    let r2 = null;
    if (el2 && el2._dv) { const d2 = el2._dv, p2 = (d2.d === 'row' ? ev.clientX - sr.left - d2.x0 : ev.clientY - sr.top - d2.y0) - GAP / 2; r2 = shareAt(d2, p2); if (r2 === d2.node.r) r2 = null; }
    if (r !== n.r || r2 != null) { n.r = r; if (r2 != null) el2._dv.node.r = r2; apply(); }
    mark(squeeze && squeeze.asleep ? squeeze.ids : null);
    if (squeeze && squeeze.asleep) {
      const w = stage.clientWidth, hh = stage.clientHeight, B = 14, side = squeezeSide(dv, squeeze.part);
      showDrop(side === 'left' ? { x: 0, y: 0, w: B, h: hh } : side === 'right' ? { x: w - B, y: 0, w: B, h: hh } : side === 'top' ? { x: 0, y: 0, w, h: B } : { x: 0, y: hh - B, w, h: B }, 'sen');
    } else showDrop(null);
  };
  const done = (ev, cancel) => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    try { el.releasePointerCapture(ev.pointerId); } catch { /* gone */ }
    root.classList.remove('dragging', 'cur-ew', 'cur-ns', 'cur-move'); el.classList.remove('on'); el2?.classList.remove('on');
    mark(null); showDrop(null);
    drag = null;
    if (cancel) { replaceL(before); return; }
    if (squeeze && squeeze.asleep) {
      // it sleeps from the layout before this push, so the button and Undo both bring it back with the share it had
      const ids = squeeze.ids, side = squeezeSide(el._dv, squeeze.part), pos = partPos(ids, side);
      replaceL(before);
      if (!sleepPart(ids, side, pos)) apply();
      hintDone();
      return;
    }
    if (squeeze) { const dv = el._dv; dv.node.r = shareAt(dv, squeeze.part === 'a' ? 0 : dv.span); apply(); } // let go above half: the smallest size
    if (JSON.stringify(before.tree) !== JSON.stringify(L.tree)) { pushUndo(t('zmiana proporcji okien'), before); persist(); hintDone(); }
  };
  const up = ev => done(ev, false);
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  drag = { cancel: () => done({ pointerId: e.pointerId }, true) };
}
/* the edge a squeezed part goes to: the way it was pushed */
const squeezeSide = (dv, part) => dv.d === 'row' ? (part === 'a' ? 'left' : 'right') : (part === 'a' ? 'top' : 'bottom');
/* where along that edge its button stands: the middle of the part as it stood */
function partPos(ids, side) {
  const rs = ids.map(id => rects.wins[id]).filter(Boolean), W = stage.clientWidth || 1, Hh = stage.clientHeight || 1;
  if (!rs.length) return 0.5;
  const x0 = Math.min(...rs.map(r => r.x)), x1 = Math.max(...rs.map(r => r.x + r.w)), y0 = Math.min(...rs.map(r => r.y)), y1 = Math.max(...rs.map(r => r.y + r.h));
  return side === 'left' || side === 'right' ? (y0 + y1) / 2 / Hh : (x0 + x1) / 2 / W;
}

/* ---------- gestures: carrying a window by its bar (on a phone: swiping to the next window) ----------
   The window itself goes with the hand, tiled or floating (the owner, 15 Dec 21:10: „nadal nie mogę przesunąć okna
   całkowicie aż zniknie”; before, a tiled window stood still and only a label followed the pointer). Over another window
   the drop places show where it would land; carried out past an edge it slides the rest of the way and sleeps there, into a
   button on that edge (sleepW); let go anywhere else, it glides back to its place.
   A floating window does at the edges what a window of a system does (24 Dec: a hand used to Windows carried a game to the left edge, waited for half of the
   screen, and the game went away). Where the hand is decides: a side is a half, a corner a quarter, the top the whole field, the bottom the strip
   under Start when it stands. Only when most of the window is already gone it sleeps behind that edge, as he asked twice (15 Nov; 15 Dec: „aż zniknie”).
   The picture of the place says what letting go will do, so nothing goes away without a word before. */
const MIEJSCE_NAZWA = { lewa: 'Lewa połowa', prawa: 'Prawa połowa', cale: 'Cały ekran', lg: 'Lewa górna ćwiartka', pg: 'Prawa górna ćwiartka', ld: 'Lewa dolna ćwiartka', pd: 'Prawa dolna ćwiartka' };
const ROG = 48, WYNIESIONE = 0.6; // px from two edges: a corner, below the bar of a window standing where new ones open; the part of a window past an edge after which it goes to sleep there
const slowMotion = () => ruchMniej();
function headDown(e, id) {
  if (e.button !== 0) return;
  if (phone) { swipeDown(e, id); return; }
  if (czyjBok(id)) { bokNies(e, id); return; }
  if (L.max === id && (!isFloat(id) || L.lens || L.wins[id].st?.oglad)) return; // a window of the layout and a thing looked at in the lens have nothing to be pulled down to
  // the whole bar is a handle, its buttons too: a press that moves carries the window, a press that stays is a click
  // (a blind hand, 15 Dec: at 1366 px the Kataster bar had 4 px free between its buttons)
  if (e.target.closest('select, input, textarea, [contenteditable="true"]')) return;
  // a press on a button carries only after a longer move, so a click that slips stays a click (a second line, 16 Dec:
  // the cross at the right edge, pressed with a 9 px slip, put the window to sleep instead of closing it)
  const onBtn = !e.target.closest('.wtype') && !!e.target.closest('button, a, label');
  const START = onBtn ? 14 : 6;
  const rt = RT.get(id), fl = isFloat(id);
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId;
  const before = clone(L);
  let started = false, target = null, zone = null, sleep = null, dx = 0, dy = 0, shift = e.shiftKey, lastEv = e, out = [0, 0], slideT = 0;
  // orig: the float as the hand found it (it sleeps and goes back as that); wraca: the place and the size it returns to from an edge; f0: where this carry started from
  const f = fl ? L.floats.find(x => x.id === id) : null, orig = f ? clone(f) : null, wraca = f ? { ...przedTym(f) } : null;
  let f0 = orig, miejsce = null; // miejsce: the place at an edge the hand points at (MIEJSCE_NAZWA)
  const r0 = fl ? null : { ...(rects.wins[id] || rt.rect) };
  let glNad = null, glJuz = false, glT = 0; // the picture of another desk under the hand (59g-glebia.js)
  let celZ = null, naBelce = false, czekaZ = 0, dalej = e.dalej || null; // celZ: zakładka, na którą przejdzie puszczone okno
  let hint = null, klawisze = null; // klawisze: the frame of a game or a tool that had the keyboard. While its window is carried Esc and Shift are for the hand; into the frame they went unheard
  const W = () => stage.clientWidth, Hh = () => stage.clientHeight;
  /* pulled off an edge or down from the whole field it has its own size again at once, and the hand holds the same part of its bar, as in Windows */
  const odczep = () => {
    const cale = L.max === id; if (!cale && !przyKrawedzi(f)) { odKrawedzi(f, W(), Hh()); f0 = clone(f); return; }
    const sr = stageRect(), p = cale ? { x: 0, y: 0, w: W() } : floatPx(f, W(), Hh()), g = clamp((sx - sr.left - p.x) / p.w, 0, 1), gy = sy - sr.top - p.y;
    if (cale) { L.max = null; wszedlGlebiej(); }
    delete f.przed; Object.assign(f, wraca); const q = floatPx(f, W(), Hh());
    f.x = (sx - sr.left - g * q.w) / W(); f.y = (sy - sr.top - gy) / Hh(); f0 = clone(f);
    for (const x of allIds()) updateHead(x);
  };
  let zi = 0; const przesun = () => { place(id, floatPx(f, W(), Hh()), true, zi); if (bokOkna(id)) bokStan(); }; // only this window's own place, not the whole layout in every frame of the hand (24 Dec)
  const begin = () => {
    started = true;
    closeMenus(); if (fl) { doKrawedzi(sx, sy); odczep(); apply(); zi = L.floats.indexOf(f) * (L.floats.length > 9 ? 1 : 2); }
    try { rt.head.setPointerCapture(pid); } catch { /* fine */ }
    root.classList.add('dragging');
    rt.el.classList.add('niesione'); cialoWReke(id);
    try { getSelection()?.removeAllRanges(); } catch { /* nothing selected */ }
    const a = document.activeElement; if (a?.tagName === 'IFRAME') { klawisze = a; a.blur(); window.focus(); }
    hint = h('div', { class: 'jk-ghost co', hidden: true }, icon(typeOf(L.wins[id]).glyph, 15), h('b', { text: winTitle(id) }), h('span'), h('span', { class: 'jk-ghost-alt' }));
    document.body.append(hint);
    addEventListener('keydown', onShift, true); addEventListener('keyup', onShift, true);
  };
  const onShift = ev => { if (ev.key !== 'Shift' || shift === (ev.type === 'keydown')) return; shift = ev.type === 'keydown'; if (started && lastEv) { showZone(lastEv); place2(); } };
  // where the window is now, carried: a float by its own place, a tiled one by where it stood plus the hand's way
  const nowRect = () => fl ? floatPx(f, W(), Hh()) : { x: r0.x + dx, y: r0.y + dy, w: r0.w, h: r0.h };
  /* Carried out (see sleepW): the hand within the last strip of the stage or past it, or the window more than half out.
     The edge belongs to sleep, so a window stopped just short of it does not land along it by surprise (a blind hand,
     15 Dec: let go 4-20 px from the edge, it docked as a whole column); with Shift the edge takes it along its length,
     as the old did. */
  const BAND = 18, bandFree = {};
  const sleepAt = ev => {
    const sr = stageRect(), w = W(), hh = Hh(), px = ev.clientX - sr.left, py = ev.clientY - sr.top;
    if (shift) return null; // Shift: the edges take the window along their length, nothing sleeps
    // the strip at an edge counts only for a hand that came to it: a press that began in the strip (a cross at the right
    // edge, the bar under the tab bar) has to leave it once first
    for (const [k, inBand] of Object.entries({ left: px < BAND, right: px > w - BAND, top: py < BAND, bottom: py > hh - BAND })) if (!inBand) bandFree[k] = true;
    // past the stage edge always counts; the strip inside it only once the hand came to it
    const edge = (k, inside, beyond) => (beyond > 0 ? beyond : bandFree[k] ? inside : -1e9);
    const over = { left: Math.max(edge('left', BAND - px, -px), ev.clientX <= 2 ? 1 : -1e9), right: Math.max(edge('right', px - (w - BAND), px - w), ev.clientX >= innerWidth - 3 ? 1 : -1e9),
      top: Math.max(edge('top', BAND - py, -py), ev.clientY <= 2 ? 1 : -1e9), bottom: Math.max(edge('bottom', py - (hh - BAND), py - hh), ev.clientY >= innerHeight - 3 ? 1 : -1e9) };
    const r = nowRect();
    const vis = Math.max(0, Math.min(r.x + r.w, w) - Math.max(r.x, 0)) * Math.max(0, Math.min(r.y + r.h, hh) - Math.max(r.y, 0));
    if (vis <= 0.5 * r.w * r.h) for (const [k, v] of Object.entries({ left: -r.x, right: r.x + r.w - w, top: -r.y, bottom: r.y + r.h - hh })) over[k] = Math.max(over[k], v);
    const side = Object.keys(over).reduce((a, b) => (over[b] > over[a] ? b : a));
    if (!(over[side] > 0)) return null;
    // a side takes a window of the grid as it takes a floating one: along its length while most of the window is still here, and to sleep once it is carried out (25 Dec: the same carry gave a half on
    // a desk and put a talk to sleep in a grid; Fable's round 3)
    const poza = side === 'left' ? -r.x / r.w : side === 'right' ? (r.x + r.w - w) / r.w : 1; if (L.wins[id].type !== 'wybor' && poza <= WYNIESIONE - (sleep && sleep.side === side ? 0.05 : 0)) return null; // an empty window brought to an edge is thrown away, as before
    const vert = side === 'left' || side === 'right', c = vert ? r.y + r.h / 2 : r.x + r.w / 2;
    return { side, pos: clamp(c / (vert ? hh : w), 0, 1), pas: side === 'bottom' && L.wins[id].type !== 'wybor' && startPasStoi(id) };
  };
  /* The same question for a float: { miejsce } at an edge, { side, pos, pas } when it goes to sleep (pas: onto the strip under Start), null in the middle. The hand at an edge is
     asked about that edge alone: with the bar in hand a window is always almost whole below the bottom one, and the lower corners would never be reached */
  // an edge and a corner count for a hand that came to them, or pushes into their last pixels: a window carried along the top goes to the other half, not into the corner
  const rogFree = {}, doKrawedzi = (x, y) => {
    const sr = stageRect(), d = { left: x - sr.left, right: sr.right - x, top: y - sr.top, bottom: sr.bottom - y };
    for (const k in d) { if (d[k] >= BAND) bandFree[k] = true; if (d[k] >= ROG) rogFree[k] = true; }
    return d;
  };
  const krawedz = ev => {
    const d = doKrawedzi(ev.clientX, ev.clientY), w = W(), hh = Hh(), r = nowRect(), przy = k => d[k] < (bandFree[k] ? BAND : 3), wRogu = k => d[k] < (rogFree[k] ? ROG : 3);
    const bok = przy('left') ? 'left' : przy('right') ? 'right' : null, poziom = wRogu('left') ? 'l' : wRogu('right') ? 'p' : '', pion = wRogu('top') ? 'g' : wRogu('bottom') ? 'd' : '';
    const poza = { left: -r.x / r.w, right: (r.x + r.w - w) / r.w, bottom: (r.y + r.h - hh) / r.h }, wyszlo = k => poza[k] > WYNIESIONE - (sleep && sleep.side === k ? 0.05 : 0); // back a little further than out: the window does not tremble on the line
    const polowa = k => ({ miejsce: k === 'left' ? 'lewa' : 'prawa' });
    if (!bok && przy('top')) return { miejsce: poziom ? poziom + 'g' : 'cale' };
    if (!bok && przy('bottom') && poziom && pion) return { miejsce: poziom + pion };
    if (bok && !wyszlo(bok)) return pion ? { miejsce: (bok === 'left' ? 'l' : 'p') + pion } : polowa(bok);
    const side = bok || (przy('bottom') ? 'bottom' : Object.keys(poza).filter(wyszlo).sort((a, b) => poza[b] - poza[a])[0]); if (!side) return null;
    if (side === 'bottom') return { side, pos: clamp((r.x + r.w / 2) / w, 0, 1), pas: L.wins[id].type !== 'wybor' && startPasStoi(id) };
    return shift ? polowa(side) : { side, pos: clamp((r.y + r.h / 2) / hh, 0, 1) }; // with Shift nothing sleeps here either: a window taken by the far end of its bar can stand on that half too
  };
  /* while it is set to sleep the window already slides out, all but a strip of it, so the hand sees it going before it
     lets go; back from the edge, it comes back under the hand */
  const SLIVER = 36;
  const outBy = () => {
    if (!sleep) return [0, 0];
    const r = nowRect(), w = W(), hh = Hh(), s0 = sleep.side;
    return [s0 === 'right' ? Math.max(0, w - SLIVER - r.x) : s0 === 'left' ? Math.min(0, SLIVER - r.x - r.w) : 0,
      s0 === 'bottom' ? Math.max(0, hh - SLIVER - r.y) : s0 === 'top' ? Math.min(0, SLIVER - r.y - r.h) : 0];
  };
  const place2 = () => {
    const o = outBy(), moved = o[0] !== out[0] || o[1] !== out[1];
    if (moved && (!o[0] && !o[1]) !== (!out[0] && !out[1])) { rt.el.classList.add('wysuwa'); clearTimeout(slideT); slideT = setTimeout(() => rt.el.classList.remove('wysuwa'), 170); }
    out = o;
    const bx = (fl ? 0 : dx) + o[0], by = (fl ? 0 : dy) + o[1];
    rt.el.style.transform = bx || by ? `translate(${Math.round(bx)}px, ${Math.round(by)}px)` : '';
  };
  /* nagłówek zakładki ma pierwszeństwo przed górną krawędzią (dotąd puszczone tam okno rozlewało się na cały ekran) */
  const nadZakladka = ev => {
    let b = czyjBok(id) ? null : zakladkaPod(ev.clientX, ev.clientY);
    if (!b) { const g = fl && !czyjBok(id) ? glPod(ev.clientX, ev.clientY, id) : null; if (g !== glNad) { glNad = g; glJuz = false; clearTimeout(glT); if (g) glT = setTimeout(() => { if (!started || glNad !== g) return; glJuz = true; const w = glWpisy(space).find(([, x]) => x.p === g.dataset.sp); if (w) glDaj(w[1]); showZone(lastEv); place2(); }, 260); } if (g && glJuz) b = g; } else { glNad = null; clearTimeout(glT); }
    const na = b && b.dataset.sp !== store.cur ? b.dataset.sp : null;
    naBelce = !!b;
    if (na !== celZ) {
      glBezCelu(); clearTimeout(czekaZ); celZ = na;
      if (na) { b.classList.add('cel'); czekaZ = setTimeout(przejdz, b.dataset.id || b.classList.contains('jk-tab') ? 500 : 900); }
    }
    if (!b) return false;
    target = null; zone = null; miejsce = null; sleep = null; compassEl.hidden = true; showDrop(null); rt.el.classList.remove('zasypia');
    hint.hidden = !na; if (!na) return true;
    hint.children[2].textContent = t('puść: przejdzie na „{0}”', spaceName(store.spaces.find(s => s.id === na))); hint.lastChild.hidden = true;
    hint.style.left = clamp(ev.clientX + 14, 8, innerWidth - hint.offsetWidth - 8) + 'px'; hint.style.top = ev.clientY + 22 + 'px';
    return true;
  };
  /* zatrzymane nad nagłówkiem: zakładka się przełącza, a okno jedzie w ręce dalej */
  const przejdz = () => {
    const na = celZ, ev = lastEv; if (!na || !started) return;
    zdejmij(); settle();
    const gdzie = nowRect(); if (fl) { Object.assign(f, orig); L.max = before.max; }
    if (dalej) cofnijPrzejscie(dalej); // z drugiej zakładki na trzecią to wciąż jeden krok, liczony od pierwszej
    const r = przeniesNaZakladke(id, na); setSpace(na);
    const q = L.floats.find(x => x.id === id); if (!q) return;
    q.x = gdzie.x / W(); q.y = gdzie.y / Hh(); apply(); if (r) r.po = [r.po[0], JSON.stringify(L)];
    headDown({ button: 0, clientX: ev.clientX, clientY: ev.clientY, pointerId: pid, shiftKey: shift, target: rt.head, dalej: r }, id);
  };
  const zdejmij = () => {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
    removeEventListener('keydown', onShift, true); removeEventListener('keyup', onShift, true);
    try { rt.head.releasePointerCapture(pid); } catch { /* gone */ }
    clearTimeout(czekaZ); clearTimeout(glT); glBezCelu();
    root.classList.remove('dragging'); hint?.remove(); showDrop(null); compassEl.hidden = true; drag = null;
  };
  const showZone = ev => {
    const sr = stageRect(), px = ev.clientX - sr.left, py = ev.clientY - sr.top;
    target = null; zone = null;
    if (nadZakladka(ev)) return;
    const k = fl ? krawedz(ev) : null; miejsce = k && k.miejsce || null; sleep = fl ? (k && k.side ? k : null) : sleepAt(ev);
    rt.el.classList.toggle('zasypia', !!sleep);
    hint.hidden = !sleep;
    if (sleep) {
      const w = W(), hh = Hh(), s = sleep.side, B = 14, puste = L.wins[id].type === 'wybor', bok = s === 'left' || s === 'right';
      compassEl.hidden = true;
      if (sleep.pas) showDrop(startPasPx(), 'pas'); else showDrop(s === 'left' ? { x: 0, y: 0, w: B, h: hh } : s === 'right' ? { x: w - B, y: 0, w: B, h: hh } : s === 'top' ? { x: 0, y: 0, w, h: B } : { x: 0, y: hh - B, w, h: B }, 'sen');
      hint.children[2].textContent = puste ? t('Zamknij puste okno') : sleep.pas ? t('Zminimalizuj na pasek') : t('Schowaj przy krawędzi');
      hint.lastChild.textContent = fl ? (bok ? (s === 'left' ? t('z Shiftem: lewa połowa') : t('z Shiftem: prawa połowa')) : '') : t('z Shiftem: wstaw wzdłuż całej krawędzi'); hint.lastChild.hidden = !hint.lastChild.textContent;
      // beside the hand, on the side with room: it never lies under the pointer, nor over the strip it speaks of
      const dw = hint.offsetWidth, dh = hint.offsetHeight, x = ev.clientX + 14, y = ev.clientY + 14;
      hint.style.left = clamp(x + dw > innerWidth - 8 ? ev.clientX - 14 - dw : x, 8, innerWidth - dw - 8) + 'px'; hint.style.top = clamp(y + dh > innerHeight - 8 ? ev.clientY - 14 - dh : y, 8, innerHeight - dh - 8) + 'px';
      return;
    }
    if (miejsce) { compassEl.hidden = true; showDrop(miejscePx(miejsce, id), miejsce); return; }
    if (!fl) {
      for (const [wid, r] of Object.entries(rects.wins)) {
        if (wid === id) continue;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { target = wid; break; }
      }
      const z = dropZone(target ? rects.wins[target] : { x: 0, y: 0, w: 1, h: 1 }, px, py, W(), Hh());
      if (z.startsWith('root-') || target) zone = z;
      if (zone && !zone.startsWith('root-') && !target) zone = null;
      showDrop(zone ? zoneRect(target ? rects.wins[target] : null, zone, W(), Hh(), udzialKolumny(id, target, zone)) : null, zone);
    } else {
      // a floating window docks only on the five squares that appear over the window beneath it
      for (const [wid, r] of Object.entries(rects.wins)) if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) { target = wid; break; }
      if (target) {
        const r = rects.wins[target], cx = r.x + r.w / 2, cy = r.y + r.h / 2, cell = 38, gap = 4;
        compassEl.hidden = false;
        compassEl.style.left = (cx - cell * 1.5 - gap) + 'px'; compassEl.style.top = (cy - cell * 1.5 - gap) + 'px';
        const ddx = px - cx, ddy = py - cy, half = cell / 2;
        const inCell = (ox, oy) => Math.abs(ddx - ox) <= half && Math.abs(ddy - oy) <= half;
        const step = cell + gap;
        zone = inCell(0, 0) ? 'center' : inCell(-step, 0) ? 'left' : inCell(step, 0) ? 'right' : inCell(0, -step) ? 'top' : inCell(0, step) ? 'bottom' : null;
        for (const i of compassEl.children) i.classList.toggle('on', i.dataset.z === zone);
        showDrop(zone ? zoneRect(r, zone, 0, 0, udzialKolumny(id, target, zone)) : null, zone);
      } else { compassEl.hidden = true; showDrop(null); }
    }
  };
  const move = ev => {
    if (ev.pointerId !== pid) return;
    pointer.x = ev.clientX; pointer.y = ev.clientY;
    if (!started) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < START) return; begin(); }
    dx = ev.clientX - sx; dy = ev.clientY - sy; lastEv = ev;
    if (ev.shiftKey !== shift) shift = ev.shiftKey;
    if (fl) { f.x = f0.x + dx / W(); f.y = f0.y + dy / Hh(); przesun(); }
    showZone(ev);
    place2();
  };
  // the window's way to its end: past the edge it went out through, or home; then `then`
  const glide = (to, then) => {
    const el = rt.el;
    if (slowMotion() || !el.isConnected) { then(); return; }
    let ended = false;
    // only the window's own move ends it (a transition inside the window bubbles up here too)
    const end = ev => { if (ended || (ev && (ev.target !== el || ev.propertyName !== 'transform'))) return; ended = true; el.removeEventListener('transitionend', end); el.classList.remove('jedzie'); then(); };
    el.classList.add('jedzie');
    requestAnimationFrame(() => { if (!ended) el.style.transform = to; });
    el.addEventListener('transitionend', end);
    setTimeout(() => end(), 260);
  };
  const settle = () => { clearTimeout(slideT); cialoZReki(id); rt.el.style.transform = ''; rt.el.classList.remove('niesione', 'zasypia', 'jedzie', 'wysuwa'); };
  const finish = (ev, cancel) => {
    zdejmij();
    if (!started) { settle(); return; }
    swallowClick(); if (klawisze && !(sleep && !cancel)) dajGrzeKlawisze(klawisze);
    if (cancel) { settle(); replaceL(before); if (dalej) { cofnijPrzejscie(dalej); setSpace(dalej.z); } return; }
    hintDone(); // the first real carry of a window: the hint has done its job
    if (naBelce) { // puszczone na belce: nic nie rozlewa się na ekran
      settle(); const na = celZ; if (fl) { Object.assign(f, orig); L.max = before.max; }
      if (na) { if (dalej) cofnijPrzejscie(dalej); const r = przeniesNaZakladke(id, na); if (r) zapiszPrzejscie(r); else apply(); }
      else { apply(); if (dalej) zapiszPrzejscie(dalej); }
      return;
    }
    if (dalej) { settle(); if (miejsce) naMiejsce(f, miejsce === 'cale' ? 'lewa' : miejsce, wraca, L.floats); apply(); persist(); zapiszPrzejscie(dalej); return; } // przyszło z innej zakładki: jeden krok cofania
    if (miejsce) { // where the picture stood
      settle(); const m = miejsce, cale = m === 'cale';
      if (cale) { Object.assign(f, wraca); L.max = id; L.lens = false; } else naMiejsce(f, m, wraca, L.floats);
      if (JSON.stringify(L) !== JSON.stringify(before)) pushUndo(t('okno {0}: {1}', tname(id), t(MIEJSCE_NAZWA[m]).toLowerCase()), before);
      afterChange(); if (cale) RT.get(id)?.back.focus({ preventScroll: true });
      return;
    }
    if (sleep && (closedEntry(id) || L.wins[id]?.type === 'wybor')) {
      // it slides the rest of the way out, then sleeps from where it stood before this carry, so the button and Undo both
      // bring it back there
      const r = nowRect(), w = W(), hh = Hh(), s0 = sleep;
      const ox = s0.side === 'left' ? -(r.x + r.w) - 8 : s0.side === 'right' ? w - r.x + 8 : 0, oy = s0.side === 'top' ? -(r.y + r.h) - 8 : s0.side === 'bottom' ? hh - r.y + 8 : 0;
      const base = fl ? [0, 0] : [dx, dy]; // the slide out so far (outBy) is part of the way to the end
      glide(`translate(${Math.round(base[0] + ox)}px, ${Math.round(base[1] + oy)}px)`, () => {
        if (fl) { Object.assign(f, orig); L.max = before.max; } // from where this carry took it, whole field and all
        if (!(s0.pas ? startUspij([id]) : sleepW(id, s0.side, s0.pos, L.max === id))) apply();
        settle();
      });
      return;
    }
    if (fl) {
      settle();
      // the undo step goes back to where the float was before this drag
      if (target && zone && dockFloat(L, id, target, zone)) { kolumnaObok(id, target); pushUndo(t('wstawienie okna {0} do układu', tname(id)), before); afterChange(); }
      else if (JSON.stringify([L.floats, L.max]) !== JSON.stringify([before.floats, before.max])) { pushUndo(t('przesunięcie pływającego okna {0}', tname(id)), before); persist(); }
    } else if (zone) {
      settle();
      const label = zone === 'center' ? t('zamiana miejscami: {0} i {1}', tname(id), tname(target)) : t('przeniesienie okna {0}', tname(id));
      commit(label, () => { const r = moveTiled(L, id, target, zone); if (zone === 'left' || zone === 'right') kolumnaObok(id, target); return r; });
    } else glide('translate(0px, 0px)', settle); // nowhere to land: home
  };
  const up = ev => { if (ev.pointerId === pid) finish(ev, false); };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  drag = { cancel: () => finish(null, true) };
  if (dalej) { lastEv = e; begin(); }
}
/* a drag that ended on a button must not also click it */
function swallowClick() {
  const swallow = ce => { ce.stopPropagation(); ce.preventDefault(); };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, true), 0);
}
function swipeDown(e, id) {
  if (e.target.closest('input, select, textarea')) return;
  const sx = e.clientX, sy = e.clientY, pid = e.pointerId, rt = RT.get(id);
  let dx = 0, moved = false;
  const move = ev => {
    if (ev.pointerId !== pid) return;
    dx = ev.clientX - sx;
    const dy = ev.clientY - sy;
    if (!moved && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) moved = true;
    if (moved) rt.el.style.transform = `translateX(${dx * 0.35}px)`;
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
    rt.el.style.transform = '';
    if (!moved) return;
    swallowClick();
    const ids = allIds(), i = ids.indexOf(id);
    if (Math.abs(dx) > 60 && ids.length > 1) phoneSwitch(ids[(i + (dx < 0 ? 1 : -1) + ids.length) % ids.length]);
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
}
/* a place at an edge, in px of the stage: the picture under the hand and the window that comes there are one rectangle */
function miejscePx(m, bez) {
  const W = stage.clientWidth, Hh = stage.clientHeight; if (m === 'cale') return { x: 0, y: 0, w: W, h: poleH() };
  const f = { id: bez }; naMiejsce(f, m, {}, L.floats); return floatPx(f, W, Hh);
}
function showDrop(r, zone) {
  if (!r) { dropEl.hidden = true; return; }
  dropEl.hidden = false;
  Object.assign(dropEl.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  const tx = MIEJSCE_NAZWA[zone] || { center: 'zamień miejscami', left: 'wstaw z lewej', right: 'wstaw z prawej', top: 'wstaw u góry', bottom: 'wstaw na dole',
    'root-left': 'wstaw wzdłuż całej lewej krawędzi', 'root-right': 'wstaw wzdłuż całej prawej krawędzi', 'root-top': 'wstaw wzdłuż całej górnej krawędzi', 'root-bottom': 'wstaw wzdłuż całej dolnej krawędzi' }[zone] || '';
  dropEl.firstChild.textContent = t(tx);
  dropEl.classList.toggle('swap', zone === 'center');
  dropEl.classList.toggle('sen', zone === 'sen'); dropEl.classList.toggle('pas', zone === 'pas'); dropEl.classList.toggle('kraw', !!MIEJSCE_NAZWA[zone]);
}

/* A hand on a border, a bar or a panel's edge never selects text (his recording, 24 Dec, 1:12: he changed a window's width, the header of the Rozmowa stood selected
   and „Powiedz agentom” came up by itself). The browser gets no selection from a press that began on one of them, and the text he was writing keeps its cursor. */
const UCHWYTY = '.jk-div, .fring, .fh, .pn-u, .pn-h, .whead';
let naUchwycie = false;
document.addEventListener('mousedown', e => {
  const u = e.button === 0 && e.target.closest?.(UCHWYTY); naUchwycie = !!u && !e.target.closest('input, textarea, select, [contenteditable]');
  if (naUchwycie && !u.matches('.whead, .pn-h')) e.preventDefault();
}, true);
document.addEventListener('selectstart', e => { if (naUchwycie) e.preventDefault(); }, true);
document.addEventListener('mouseup', () => setTimeout(() => { naUchwycie = false; }, 0), true);

/* ---------- gestures: stretching a floating window from any edge ----------
   An edge that two windows share is a border: both sides go with the hand (10-model.js, szewOkien), a corner where four meet moves all four, and a line shows it before the press. With Shift only
   the window he took goes. The same line in the grid has done this from the beginning. */
const oknaNaScenie = () => { const W = stage.clientWidth, Hh = stage.clientHeight; return L.floats.filter(f => !f.anchor && !f.przy && RT.get(f.id) && !RT.get(f.id).el.hidden).map(f => ({ id: f.id, ...floatPx(f, W, Hh) })); };
const NAJ_W = () => Math.min(260, stage.clientWidth), NAJ_H = () => Math.min(150, stage.clientHeight), wPoziomie = k => k === 'e' || k === 'w';
const szwyOkna = (okna, id, dir) => [...dir].map(k => ({ k, s: szewOkien(okna, id, k, NAJ_W(), NAJ_H(), dir.length > 1) })).filter(x => x.s);
let szewZnaki = [], szewT = 0;
function szewRysuj(szwy) { // [{ k, s }] with the line where it is now
  while (szewZnaki.length < szwy.length) { const e = h('div', { class: 'jk-szew', 'aria-hidden': 'true' }); szewZnaki.push(e); }
  szewZnaki.forEach((e, i) => { const x = szwy[i]; if (!x) { e.remove(); return; } if (e.parentElement !== stage) stage.append(e); const { linia, c, d } = x.s; Object.assign(e.style, wPoziomie(x.k) ? { left: linia - 1.5 + 'px', top: c + 'px', width: '3px', height: d - c + 'px' } : { left: c + 'px', top: linia - 1.5 + 'px', width: d - c + 'px', height: '3px' }); });
}
function szewNad(id, dir) { if (drag || phone) return; clearTimeout(szewT); szewT = setTimeout(() => { if (!drag && isFloat(id) && L.max !== id) szewRysuj(szwyOkna(oknaNaScenie(), id, dir)); }, 70); }
function szewZejdz() { clearTimeout(szewT); if (!drag) szewRysuj([]); }
function uchwytOkna(el, id, dir, przed) { // an edge of a window, inside it (.fh) or on the ring round it (.fr)
  el.addEventListener('pointerdown', e => { przed?.(e); resizeDown(e, id, dir); }); el.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch' && !e.shiftKey) szewNad(id, dir); }); el.addEventListener('pointerleave', szewZejdz); return el;
}
function resizeDown(e, id, dir) {
  if (e.button !== 0 || !isFloat(id) || L.max === id || phone) return;
  if (czyjBok(id)) { if (dir === 'w') bokSzerokosc(e, id); return; }
  e.preventDefault(); e.stopPropagation(); clearTimeout(szewT);
  const W = stage.clientWidth, Hh = stage.clientHeight, before = clone(L), sx = e.clientX, sy = e.clientY, el = e.currentTarget, okna = oknaNaScenie(), szwy = e.shiftKey ? [] : szwyOkna(okna, id, dir), MINW = NAJ_W(), MINH = NAJ_H();
  // the inner side of a window on a half makes the half wider or narrower and it goes on belonging to its edge; stretched by a side that lies at the edge it is a float like any other
  const srodkiem = (f, boki) => { const w0 = f.x < PRZY, e0 = f.x + f.w > 1 - PRZY, n0 = f.y < PRZY, s0 = f.y + f.h > 1 - PRZY; return przyKrawedzi(f) && [...boki].every(k => ({ e: w0 && !e0, w: e0 && !w0, s: n0 && !s0, n: s0 && !n0 })[k]); };
  const ida = new Map(), wez = (i, bok) => { let x = ida.get(i); if (!x) { const f = L.floats.find(q => q.id === i); ida.set(i, x = { f, p0: floatPx(f, W, Hh), boki: '' }); } if (!x.boki.includes(bok)) x.boki += bok; };
  for (const k of dir) wez(id, k); for (const { k, s } of szwy) { for (const i of s.przed) wez(i, wPoziomie(k) ? 'e' : 's'); for (const i of s.po) wez(i, wPoziomie(k) ? 'w' : 'n'); } for (const x of ida.values()) x.sr = srodkiem(x.f, x.boki);
  el.setPointerCapture(e.pointerId);
  root.classList.add('dragging'); szewRysuj(szwy);
  const move = ev => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy, teraz = szwy.map(({ k, s }) => ({ k, s: { ...s, linia: clamp(s.linia + (wPoziomie(k) ? dx : dy), s.od, s.dok) } })), os = p => teraz.find(x => wPoziomie(x.k) === p);
    for (const [i, { f, p0, sr }] of ida) {
      let { x, y, w, h: hh } = p0; const X = os(true), Y = os(false), moje = i === id;
      // only the smallest size and the size of the stage hold it; an edge of the screen does not (8 Dec, as for moving)
      if (X) { if (X.s.przed.includes(i)) w = X.s.linia - x; else if (X.s.po.includes(i)) { w += x - X.s.linia; x = X.s.linia; } }
      else if (moje) { if (dir.includes('e')) w = clamp(p0.w + dx, MINW, W); if (dir.includes('w')) { const nx = clamp(p0.x + dx, p0.x + p0.w - W, p0.x + p0.w - MINW); w = p0.w + (p0.x - nx); x = nx; } }
      if (Y) { if (Y.s.przed.includes(i)) hh = Y.s.linia - y; else if (Y.s.po.includes(i)) { hh += y - Y.s.linia; y = Y.s.linia; } }
      else if (moje) { if (dir.includes('s')) hh = clamp(p0.h + dy, MINH, Hh); if (dir.includes('n')) { const ny = clamp(p0.y + dy, p0.y + p0.h - Hh, p0.y + p0.h - MINH); hh = p0.h + (p0.y - ny); y = ny; } }
      if (!sr) delete f.przed; delete f.odSiatki;
      const H1 = sr ? poleF(f, Hh) : Hh; Object.assign(f, { x: x / W, y: y / H1, w: w / W, h: hh / H1 });
      place(i, floatPx(f, W, Hh), true, L.floats.indexOf(f) * (L.floats.length > 9 ? 1 : 2)); RT.get(i)?.el.classList.toggle('przyp', przyLinii(f)); if (bokOkna(i)) bokStan();
    }
    if (teraz.length) szewRysuj(teraz);
  };
  const done = (ev, cancel) => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    try { el.releasePointerCapture(ev.pointerId); } catch { /* gone */ }
    root.classList.remove('dragging'); szewRysuj([]);
    drag = null;
    if (cancel) { replaceL(before); return; }
    if (JSON.stringify(before.floats) !== JSON.stringify(L.floats)) { pushUndo(ida.size > 1 ? t('zmiana proporcji okien') : t('zmiana rozmiaru pływającego okna {0}', tname(id)), before); persist(); }
  };
  const up = ev => done(ev, false);
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  drag = { cancel: () => done({ pointerId: e.pointerId }, true) };
}

/* ---------- menus and pop-ups ---------- */
let openPop = null;
/* On a phone, Back closes the sheet on top instead of leaving Jaskinia (05_MOBILE 02:45: Back took Jozz out of Jaskinia
   while a sheet was open). One history entry of our own stands under the sheets. It is pushed when the first sheet opens and is never
   taken back by code (a history.back() racing a new sheet once walked out of the page): after a sheet closes by a tap, the
   entry simply stays, so the next sheet reuses it, and a Back with nothing open only steps off it. */
const backGuard = { on: (() => { try { return !!(history.state && history.state.jkSheet); } catch { return false; } })() };
function guardBack() {
  if (backGuard.on) return;
  try { history.pushState({ jkSheet: 1 }, ''); backGuard.on = true; } catch { /* a host that forbids history: Back stays the browser's */ }
}
addEventListener('popstate', e => {
  backGuard.on = !!(e.state && e.state.jkSheet);
  if (openPop) openPop.close(true);
  else if (pelnyTel) pelnyTelefon(null);
});
function showPopover(el, anchor, at, opts = {}) {
  // the second press of the same button (or of the same key: Ctrl+.) closes what the first one opened (the owner's R18;
  // 10 Dec: the flag, „?”, the logo menu and the project picker opened again instead)
  const ev = window.event, again = !!(anchor && openPop && openPop.anchor === anchor && ev && (ev.type === 'keydown' ? ev.key === openPop.key : ev.target instanceof Node && anchor.contains(ev.target)));
  // a submenu's anchor is an item of the menu closed right below: its place is read first (16 Dec: „Ułóż…” on the wall
  // and every other submenu opened in the screen's top left corner, at the rectangle of an item no longer on the page)
  const ar = !at && anchor && anchor.isConnected ? anchor.getBoundingClientRect() : null;
  closeMenus();
  if (again) return () => {};
  const asSheet = phone && opts.sheet !== false;
  if (asSheet) { el.classList.add('sheet'); guardBack(); }
  document.body.append(el);
  if (!asSheet) {
    const r = at ? { left: at.x, right: at.x, top: at.y, bottom: at.y } : ar || anchor.getBoundingClientRect();
    const w = el.offsetWidth, hh = el.offsetHeight;
    let x = r.left, y = r.bottom + 4;
    if (x + w > innerWidth - 8) x = Math.max(8, r.right - w);
    if (y + hh > innerHeight - 8) y = Math.max(8, r.top - hh - 4);
    if (y + hh > innerHeight - 8) y = Math.max(8, innerHeight - 8 - hh);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  // a sheet opened by a held finger comes under that finger: letting it go is a click on what lies behind the sheet, and it closed the menu he had just opened (the overview on a phone, 25 Dec)
  let naTle = false; const scrim = asSheet ? h('div', { class: 'jk-scrim', onpointerdown: () => { naTle = true; }, onclick: e => { if (naTle || e.detail === 0) close(); } }) : null;
  if (scrim) document.body.insertBefore(scrim, el);
  // the scrim closes a sheet on its own click, so the tap never reaches what lies beneath it
  const outside = ev => { if (scrim && ev.target === scrim) return; if (!el.contains(ev.target) && !(anchor && anchor.contains(ev.target))) close(); };
  const onKey = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); anchor?.focus?.(); } };
  const close = () => {
    el.remove(); scrim?.remove();
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
    if (openPop && openPop.el === el) { openPop = null; setTimeout(zrobOdlozone, HAND_CLICK); } // what waited for this menu (53-dane-zywe.js)
  };
  setTimeout(() => document.addEventListener('pointerdown', outside, true), 0);
  document.addEventListener('keydown', onKey, true);
  openPop = { el, close, anchor, od: Date.now(), key: ev && ev.type === 'keydown' ? ev.key : null };
  return close;
}
function closeMenus() { if (openPop) openPop.close(); }
/* An open box he is typing into survives what happens in the background (17 Dec 2026, Opus Code): his state arriving from
   the house or from another tab (takeForeign) and a change made elsewhere (afterChange) closed every open box, so twice in a
   row the answer he was writing vanished under his hands. Only the background closers ask this; his own click still closes. */
const piszeWOknie = () => { const a = document.activeElement; return !!(openPop && openPop.el && a && openPop.el.contains(a) && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT' || a.isContentEditable)); };
function closeMenusWTle() { if (!piszeWOknie() && !(openPop && openPop.el.querySelector('[data-zostaje]'))) closeMenus(); } // a chooser he tries things in (Start's background) stays open through its own changes
function openMenu(anchor, items, at, cls = '', opts = {}) {
  B.untip?.(); // one answer at a time: the hover note under the hand goes when a menu opens (a blind hand, 17 Dec: the map's note stayed under the menu)
  const el = h('div', { class: 'jk-menu ' + cls, role: 'menu' });
  if (typeof rekaMenuOpis !== 'undefined' && rekaMenuOpis) { const o = rekaMenuOpis; rekaMenuOpis = null; const l = rzeczMenuPozycje(o); if (l.length) items = [...items, { sep: true }, ...l]; } // a thing under the right button carries its three lines (58c)
  const head0 = items.find(it => it && it.head);
  logEv(t('menu: {0}', head0 ? head0.head : (() => { const it = items.find(x => x && x.label); return it ? it.log || it.label : '…'; })()));
  const btns = [];
  let close = null;
  // a long menu can be asked by a word: he types and only what fits stays (his recording, 23 Dec: nine seconds over 45 kinds of windows to find one)
  const szuk = opts.szukaj ? h('input', { type: 'search', class: 'jk-in mi-szukaj', placeholder: opts.szukaj, 'aria-label': opts.szukaj, autocomplete: 'off', spellcheck: 'false' }) : null; if (szuk) el.append(h('div', { class: 'mi-pole' }, szuk)); // on a strip of its own ground: the lines went by through the field and beside it (24 Dec)
  // the second click of a double click never picks an item: a menu opened by the first click may stand right under the
  // pointer (at 1366×768 a double click on a window's name chose „Statystyki: wszystko” and changed the window); the
  // anchor's double-click act runs instead (the window's name: the whole screen)
  const openedAt = performance.now();
  for (const it of items) {
    if (!it) continue;
    if (it.sep) { el.append(h('div', { class: 'mi-sep', role: 'separator' })); continue; }
    if (it.head) { el.append(h('div', { class: 'mi-head', text: it.head })); continue; }
    if (it.note) { el.append(h('p', { class: 'mi-note', text: it.note })); continue; }
    if (it.wezel) { el.append(it.wezel); continue; } // a chooser of its own between the lines (the background of Start)
    const b = h('button', { title: cls === 'types' ? it.desc : null, class: 'mi' + (it.checked ? ' on' : '') + (it.danger ? ' danger' : '') + (it.sub ? ' has-sub' : ''), type: 'button', disabled: !!it.disabled,
      role: it.checked != null ? 'menuitemradio' : 'menuitem', 'aria-checked': it.checked != null ? String(!!it.checked) : null,
      onclick: () => { if (it.sub) { it.sub(b); return; } logEv(t('wybrane: {0}', it.log || it.label)); const slowo = szuk ? szuk.value.trim() : ''; close(); it.act?.(...(it.liczba != null ? [slowo] : [])); } },
      h('span', { class: 'mi-i' }, it.probka ? h('i', { class: 'mi-pr', style: { background: it.probka } }) : it.icon ? icon(it.icon, 15) : it.checked ? icon('check', 15) : null),
      h('span', { class: 'mi-l' }, h('span', { text: it.label }), it.desc ? h('small', { text: it.desc }) : null),
      it.hint ? h('kbd', { class: 'mi-h', text: it.hint }) : it.sub ? icon('arrowR', 13, 'mi-sub') : null);
    if (it.dopiero) { b.dataset.dopiero = '1'; b.hidden = true; } if (it.liczba) { b.dataset.liczba = '1'; b.mowLiczba = it.mow; } if (it.dubel) b.dataset.dubel = '1'; if (it.szukaj) b.dataset.szukaj = it.szukaj; if (it.co || it.projekt) b.rekaCo = it; btns.push(b); el.append(b);
  }
  // anywhere in the menu (an item, a group's title, the margin): caught before it reaches what it landed on
  el.addEventListener('click', ev => { if (ev.detail > 1 && performance.now() - openedAt < 700) { ev.stopPropagation(); ev.preventDefault(); close(); opts.onDouble?.(); } }, true);
  el.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement);
    const nav = d => { let j = i; for (let k = 0; k < btns.length; k++) { j = (j + d + btns.length) % btns.length; if (!btns[j].disabled) { btns[j].focus(); break; } } };
    if (e.key === 'ArrowDown') { e.preventDefault(); nav(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); nav(-1); }
    else if (e.key === 'Home' && e.target !== szuk) { e.preventDefault(); (btns.find(b => !b.disabled))?.focus(); }
    else if (szuk && e.target !== szuk && (e.key.length === 1 && e.key !== ' ' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.altKey) szuk.focus(); // the letter itself lands in the field
  });
  if (szuk) {
    const brak = h('p', { class: 'mi-note mi-brak', role: 'status', hidden: true }); el.append(brak); // silence looked like a list that had not come yet (somebody else's hand, 27 Dec)
    const bezOgonkow = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const rysuj = () => { const q = bezOgonkow(szuk.value.trim()).split(/\s+/).filter(Boolean); el.classList.toggle('szuka', !!q.length); const widac = new Set();
      for (const b of btns) { const s = bezOgonkow(b.textContent + ' ' + (b.dataset.szukaj || '')), na = b.dataset.liczba && q.length > 1 ? q.filter(x => !/^-?\d+([.,:]\d+)?$/.test(x)) : q, /* „średnica 4”: the number is for the slider, not for its name */ on = (na.length ? na : q).every(x => s.includes(x)) && !(b.dataset.dubel && q.length) && !(b.dataset.dopiero && !q.length); b.hidden = !on; if (on) widac.add(b); }
      let glowa = null; for (const x of el.children) { if (x.classList.contains('mi-head')) { glowa = x; x.hidden = true; } else if (widac.has(x) && glowa) { glowa.hidden = false; glowa = null; } }
      for (const b of btns) if (b.mowLiczba && !b.hidden) b.querySelector('.mi-l small').textContent = b.mowLiczba(szuk.value); brak.hidden = !q.length || !!widac.size; if (!brak.hidden) brak.textContent = t('Nie ma tu nic takiego: „{0}”. Spróbuj innym słowem.', szuk.value.trim());
      const n = q.length ? btns.filter(b => !b.hidden && !b.disabled).sort((a, b) => (bezOgonkow(b.querySelector('.mi-l span').textContent).startsWith(q[0]) ? 1 : 0) - (bezOgonkow(a.querySelector('.mi-l span').textContent).startsWith(q[0]) ? 1 : 0))[0] : null; for (const b of btns) b.classList.toggle('pod-enter', b === n); };
    szuk.addEventListener('input', rysuj);
    szuk.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); (btns.find(b => b.classList.contains('pod-enter')) || null)?.click(); } });
  }
  close = showPopover(el, anchor, at, opts);
  if (!coarse.matches) (szuk || btns.find(b => b.classList.contains('on') && !b.disabled) || btns.find(b => !b.disabled))?.focus({ preventScroll: true });
  return close;
}
/* a question with two answers, built into the page (the artifact viewer has no confirm()) */
function askPop(anchor, { title, text, ok, okClass = 'danger', cancel = t('Zostaw'), zwloka = 0 }, onOk) {
  let close = null, od = 0, budzik = 0; // zwloka: a click still on its way from the window that asked is not an answer
  const el = h('div', { class: 'jk-menu jk-confirm', role: 'alertdialog', 'aria-label': title || text },
    title ? h('h3', { text: title }) : null,
    h('p', null, ...[].concat(text)),
    h('div', { class: 'jk-row' },
      h('button', { class: 'btn ' + okClass, type: 'button', text: ok, onclick: () => { if (performance.now() < od) return; close(); onOk(); } }),
      h('button', { class: 'btn ghost', type: 'button', text: cancel, onclick: () => close() })));
  close = showPopover(el, anchor);
  if (zwloka) { // it looks asleep for as long as it is, and it wakes only after a moment of rest: he who was clicking fast in the game when the question came answers nothing by it
    const b = el.querySelector('.btn'), spi = () => { od = performance.now() + zwloka; b.disabled = true; b.style.pointerEvents = 'none'; clearTimeout(budzik); budzik = setTimeout(() => { b.disabled = false; b.style.pointerEvents = ''; }, zwloka); };
    spi(); el.addEventListener('pointerdown', ev => { if (performance.now() < od && !ev.target.closest('.btn.ghost')) spi(); }, true);
  }
  el.querySelector('.btn.ghost').focus();
  return close;
}
function typeItems(cur, act, narz = []) {
  const items = [], ost = (Array.isArray(prefs.recent) ? prefs.recent : []).filter(k => TYPES[k] && k !== cur && TYPES[k].group).slice(0, 5); // what he had in his windows last, first
  if (ost.length) items.push({ head: t('Ostatnio') }, ...ost.map(k => ({ label: t(TYPES[k].name), desc: t(TYPES[k].desc), icon: TYPES[k].glyph, dubel: true, act: () => act(k) })));
  for (const [g, label] of GROUPS) {
    if (g === 'tworz' && !hasMiejsce()) continue; // a copy without the house has no tools and no works
    items.push({ head: t(label) });
    for (const T of Object.values(TYPES).filter(x => x.group === g)) items.push({ label: t(T.name), desc: t(T.desc), szukaj: T.szukaj, icon: T.glyph, checked: cur === T.key, act: () => act(T.key) });
    if (g === 'tworz') items.splice(items.findIndex(x => x.label === t(TYPES.warsztat.name)) + 1, 0, ...narz); // the tools he makes things with stand right after the workshop (52-przyrzady.js)
  }
  return items;
}
function typeMenu(id, anchor) {
  const w = L.wins[id];
  if (!w) return;
  // the tools stand right under „Warsztat”, at the top (16 Dec: the map editor was the 37th item, below the edge of the screen)
  const c = { get win() { return L.wins[id]; }, commit: (label, fn) => commit(label, fn), setType: k => setType(id, k) };
  const fromName = !!(anchor && anchor.classList && anchor.classList.contains('wtype'));
  openMenu(anchor, typeItems(w.type, k => setType(id, k), guestMenuItems(c)), null, 'types', { szukaj: t('Napisz, czego szukasz…'), ...(fromName ? { onDouble: () => { if (!phone) toggleMax(id); } } : {}) });
}
function winMenu(id, anchor, at) {
  const w = L.wins[id];
  if (!w) return;
  const T = typeOf(w), fl = isFloat(id), mx = L.max === id, h0 = czyjBok(id);
  if (h0 && !phone) {
    openMenu(anchor, [{ head: t('Panel przy oknie: {0}', winTitle(h0)) }, ...bokTwarze(h0).map(x => ({ label: x.nazwa, desc: x.opis, icon: x.glif, checked: x.typ === w.type, act: () => { if (x.typ !== w.type) bokPrzelacz(h0, x.typ); } })), { sep: true },
      { label: t('Odczep: osobne okno'), desc: t('zostaje przy tej pracy, możesz je postawić gdziekolwiek'), icon: 'float', act: () => bokOdczep(id) }, { label: t('Zamknij panel'), icon: 'close', hint: 'N', act: () => bokZamknij(h0) }], at);
    return;
  }
  openMenu(anchor, winPozycje(id), at);
}
/* everything a window can: its own menu, and „Skocz do…” (59d-skocz.js), where „cofnij” and „zapisz” are looked for (somebody else's hand, 27 Dec) */
function winPozycje(id) {
  const w = L.wins[id], T = typeOf(w), fl = isFloat(id), mx = L.max === id, h0 = czyjBok(id);
  // first what this very thing can do, then what every window can: „Druga kamera” and „Drugie okno na tę samą pracę” stood at the bottom of eighteen, and those were the two he came for (24 Dec)
  const swoje = (T.menu ? T.menu(id) : []).filter(Boolean); while (swoje.length && swoje[0].sep) swoje.shift();
  return [
    ...swoje, swoje.length ? { sep: true } : null,
    { head: t('Okno: {0}', winTitle(id)) },
    { label: t('Zmień, co pokazuje…'), icon: T.glyph, act: () => typeMenu(id, RT.get(id).typeBtn) },
    { label: t('Zmień nazwę okna…'), icon: 'pencil', hint: 'F2', act: () => renameWin(id) },
    w.title ? { label: t('Przywróć nazwę „{0}”', nazwaOkna({ ...w, title: '' })), icon: 'reset', act: () => commit(t('nazwa okna'), () => { delete w.title; }) } : null,
    { label: t('Kopiuj link'), desc: t('prowadzi wprost do tego, co tu widzisz'), icon: 'link', disabled: !adresOkna(id), act: () => kopiujLinkOkna(id) },
    LIVE.get(id)?.gosc && (w.st?.pn?.id === LIVE.get(id).gosc.id || ukladyPaneli(LIVE.get(id).gosc.id).length) ? { label: t('Układ paneli…'), desc: t('także prawym przyciskiem na pasku panelu'), icon: 'splitRow', sub: b => openMenu(b, ukladyPaneliPozycje(LIVE.get(id))) } : null,
    { sep: true },
    !phone ? { label: t('Podziel: nowe okno obok'), icon: 'splitRow', act: () => split(id, 'right') } : null,
    { label: phone ? t('Dodaj okno pod tym') : t('Podziel: nowe okno pod spodem'), icon: 'splitCol', act: () => split(id, 'bottom') },
    typeof czatWolno === 'function' && czatWolno(w) ? { label: w.czat ? t('Schowaj czat') : t('Czat pod tym oknem'), icon: 't_rozmowa', act: () => czatPrzelacz(id) } : null,
    !phone ? { label: mx ? powrotNapis() : t('Na cały ekran'), icon: mx ? 'restore' : 'max', hint: mx ? 'Esc' : 'Ctrl+Spacja', act: () => toggleMax(id) }
      : { label: pelnyTel === id ? t('Wróć do układu') : t('Na cały ekran'), icon: pelnyTel === id ? 'restore' : 'max', act: () => toggleMax(id) },
    ...(!phone && fl && !w.st?.oglad ? miejscaWMenu(id) : []),
    !phone && fl && !h0 ? { label: t('Zawsze na wierzchu'), desc: t('zostaje nad innymi, także gdy klikasz w inne'), icon: 'pin', checked: !!L.floats.find(f => f.id === id).gora, act: () => commit(t('okno {0}: zawsze na wierzchu', tname(id)), () => { const q = L.floats.find(f => f.id === id); if (q.gora) delete q.gora; else q.gora = 1; }) } : null,
    !phone && !h0 ? { label: t('Przenieś na zakładkę'), icon: 'dock', sub: b => openMenu(b, [{ head: t('Przenieś okno na zakładkę') }, { label: t('Nowy pulpit z tym oknem'), icon: 'plus', act: () => oknoNaNowyPulpit(id) }, ...store.spaces.filter(s => s.id !== store.cur).map(s => ({ label: spaceName(s), icon: PRESET_ICON[s.preset] || 't_karta', act: () => przeniesZMenu(id, s.id) }))]) } : null,
    bokTu(id) ? { label: bokOkna(id) ? t('Schowaj panel przy oknie') : t('Panel przy oknie'), desc: bokTwarze(id).map(x => x.nazwa).join(' · '), icon: 'info', hint: 'N', act: () => { if (bokOkna(id)) bokZamknij(id); else bokPrzelacz(id); } } : null,
    phone || czyjBok(id) ? null : { label: polkaOtwarta(id) ? t('Schowaj półkę') : t('Półka: co tu postawić'), icon: 't_wybor', hint: 'T', act: () => polkaPrzelacz(id) },
    panelNTu(id) ? { label: panelNOtwarty(id) ? t('Schowaj panel z kartą') : t('Panel z kartą projektu'), icon: 'info', hint: 'N', act: () => panelNPrzelacz(id) } : null,
    RT.get(id)?.pnT ? { label: t(RT.get(id).pnT.stan().zw ? 'Pokaż panel: {0}' : 'Schowaj panel: {0}', RT.get(id).pnT.nazwa), icon: 'splitRow', hint: 'T', act: () => RT.get(id)?.pnT?.przelacz() } : null,
    ...[RT.get(id)?.pnT, panelNOtwarty(id) ? RT.get(id)?.pn : null].filter(p => p && p.naDruga && !p.stan().zw).map(p => ({ label: t('{0}: na drugą stronę', p.nazwa), desc: t('albo chwyć pasek panelu i przenieś'), icon: p.strona() === 'l' ? 'arrowR' : 'arrowL', act: () => p.naDruga() })),
    !phone && pulpitTu() && !L.podloga.start && startSkrot(id) ? { label: t('Połóż na tym pulpicie'), desc: t('skrót do tego okna; dwuklik otwiera je znowu'), icon: 'plus', act: () => { if (!pulpitPoloz(startSkrot(id))) jtoast(t('Pulpit jeszcze się wczytuje.')); } } : null,
    !phone && startSkrot(id) ? { label: t('Połóż na Starcie'), desc: t('jak skrót na pulpicie: dwuklik otwiera to znowu'), icon: 't_przestrzen', act: () => startPoloz(startSkrot(id)) } : null,
    // his 15 Dec 23:28: „przesuwać zamykać, minimalizować, tak jak z oknami”; minimizing is the same sleep as carrying it off
    !phone && w.type !== 'wybor' ? { label: t('Zminimalizuj'), desc: (fl || pulpitTu()) && startPasStoi() ? (pulpitTu() ? t('schowa się na pasku na dole; klik tam oddaje je takie, jakie było') : t('schowa się na pasku pod Startem; klik tam oddaje je takie, jakie było')) : t('zaśnie przy najbliższej krawędzi; guzik tam je przywróci'), icon: 'minim', act: () => minimalizuj(id) } : null,
    !phone ? (fl ? { label: t('Wstaw z powrotem do układu'), icon: 'dock', act: () => dock(id) }
      : { label: t('Wyjmij: niech pływa nad resztą'), icon: 'float', act: () => floatWin(id) }) : null,
    T.follows ? { label: w.pin ? t('Odepnij od {0}', R[w.pin]?.short) : t('Przypnij do {0}', R[store.sel]?.short), icon: 'pin', act: () => togglePin(id) } : null,
    w.type === 'sciana' ? { sep: true } : null,
    w.type === 'sciana' ? { label: t('Pokaż wszystko'), icon: 'fit', hint: '0', act: () => WALLS.get(id)?.fit() } : null,
    w.type === 'sciana' ? { label: t('Nowa notatka'), icon: 'note', act: () => WALLS.get(id)?.addNote() } : null,
    w.type === 'sciana' ? { label: t('Ułóż…'), icon: 'grid4', sub: b => arrangeMenu(b, ctxFor(id, innerSize(RT.get(id), w), null)) } : null,
    w.type === 'sciana' ? { label: t('Widok ściany…'), icon: 'eye', sub: b => wallViewMenu(b, ctxFor(id, innerSize(RT.get(id), w), null)) } : null,
    { sep: true },
    !T.noZoom ? { label: t('Przybliż zawartość'), icon: 'plus', hint: phone ? t('dwa palce') : 'Ctrl+kółko', act: () => zoomBy(id, 0.1) } : null,
    !T.noZoom ? { label: t('Oddal zawartość'), icon: 'minus', act: () => zoomBy(id, -0.1) } : null,
    !T.noZoom ? { label: t('Powiększenie 100%'), icon: 'reset', disabled: w.z === 1, act: () => setZoom(id, 1) } : null,
    { sep: true },
    { label: t('Zamknij okno'), icon: 'close', danger: true, act: () => closeW(id) },
  ];
}
/* the places at the edges for a hand that does not carry windows: the same as carrying one there (headDown) */
function miejscaWMenu(id) {
  const f = L.floats.find(x => x.id === id), naCalym = L.max === id, zejdz = () => { if (L.max === id) { L.max = null; L.lens = false; wszedlGlebiej(); } };
  const na = m => ({ label: t(MIEJSCE_NAZWA[m]), icon: m === 'lewa' ? 'polL' : 'polP', checked: !naCalym && (stoiNa(f, m) || (przyKrawedzi(f) && f.h > 1 - PRZY && f.w < 1 - PRZY && (m === 'lewa') === (f.x < PRZY))), act: () => commit(t('okno {0}: {1}', tname(id), t(MIEJSCE_NAZWA[m]).toLowerCase()), () => { zejdz(); naMiejsce(L.floats.find(x => x.id === id), m, undefined, L.floats); }) });
  return [na('lewa'), na('prawa'), przyKrawedzi(f) ? { label: t('Poprzednia wielkość'), desc: t('ta sprzed krawędzi, na tym samym miejscu'), icon: 'reset', act: () => commit(t('okno {0}: {1}', tname(id), t('Poprzednia wielkość').toLowerCase()), () => { const q = L.floats.find(x => x.id === id), p = q.przed; zejdz(); delete q.przed; Object.assign(q, p); }) } : null];
}
function renameWin(id) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w) return;
  closeMenus();
  const inp = h('input', { class: 'jk-win-in', value: w.title || '', placeholder: t(typeOf(w).name), 'aria-label': t('Nazwa okna'), maxlength: 60 });
  let done = false;
  const end = ok => {
    if (done) return; done = true;
    const v = inp.value.trim();
    inp.remove(); rt.typeBtn.hidden = false;
    if (ok && v !== (w.title || '')) commit(t('nazwa okna'), () => { if (v) w.title = v; else delete w.title; });
    else updateHead(id);
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } });
  inp.addEventListener('blur', () => end(true));
  rt.typeBtn.hidden = true;
  rt.typeBtn.after(inp);
  inp.focus(); inp.select();
}
function openPicker(anchor, onPick, current) {
  const input = h('input', { type: 'search', class: 'jk-in', placeholder: t('Szukaj projektu…'), 'aria-label': t('Szukaj projektu'), autocomplete: 'off' });
  const list = h('div', { class: 'pk-list', role: 'listbox' });
  const el = h('div', { class: 'jk-menu jk-picker', role: 'dialog', 'aria-label': t('Wybierz projekt') }, input, list);
  let items = [], idx = 0, close = null;
  const pick = r => { close(); onPick(r.name); };
  const hl = () => items.forEach((it, i) => it.el.classList.toggle('pod-enter', i === idx));
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    list.replaceChildren(); items = [];
    for (const f of D.families) {
      const rs = f.repos.map(n => R[n]).filter(r => !q || `${r.name} ${r.short} ${f.name}`.toLowerCase().includes(q)).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0));
      if (!rs.length) continue;
      list.append(h('div', { class: 'pk-g', text: f.name }));
      for (const r of rs) {
        const b = h('button', { class: 'pk-i' + (r.name === current ? ' cur' : ''), type: 'button', role: 'option', 'aria-selected': String(r.name === current), onclick: () => pick(r) },
          sigil(r, 22), h('span', { class: 'nm', text: r.short }), B.lifeBadge(r.life), h('span', { class: 'ago', text: r.last_ts ? ago(r.last_ts) : t('puste') }));
        items.push({ el: b, r });
        list.append(b);
      }
    }
    if (!items.length) list.append(h('p', { class: 'jk-empty', text: t('Nic nie pasuje.') }));
    idx = Math.max(0, items.findIndex(it => it.r.name === current));
    if (q) idx = 0;
    hl();
  };
  input.addEventListener('input', draw);
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); idx = Math.min(items.length - 1, idx + 1); hl(); items[idx]?.el.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); idx = Math.max(0, idx - 1); hl(); items[idx]?.el.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); if (items[idx]) pick(items[idx].r); }
  });
  draw();
  close = showPopover(el, anchor);
  if (!coarse.matches) input.focus();
  items[idx]?.el.scrollIntoView({ block: 'nearest' });
}
function renderSelBox() {
  const r = R[store.sel];
  fill(selBox,
    h('button', { class: 'jk-selb', type: 'button', title: (r ? r.short + ' · ' : '') + t('Zaznaczony projekt. Okna z jednym projektem pokazują właśnie jego. Kliknij, żeby wybrać inny.'),
      'aria-label': r ? t('Zaznaczony projekt: {0}', r.short) : null, onclick: e => openPicker(e.currentTarget, n => select(n, 'picker'), store.sel) },
    r ? sigil(r, 22) : null, h('span', { class: 'sl' }, h('small', { text: t('zaznaczony') }), h('b', { text: r ? r.short : '—' })), icon('chev', 12)),
    r && r.pages && r.life !== 'zakończone' ? B.playA(r, { class: 'btn hot mini jk-selplay', title: B.tylkoWKarcie(r) ? t('Zagraj: {0}. Ta gra działa tylko w osobnej karcie, więc otworzy się w nowej.', r.short) : t('Zagraj: {0}', r.short) }, B.playIcon(), t('Zagraj')) : null);
  selZwin();
}

/* the selection's chip on a phone gives way to the layout's name. It keeps only the project's sign when its name would be
   cut while the window on screen names the same project in its header, or when under about five letters would be left
   (blind hand L, 17 Dec: „Prze…” beside „PROJECT A…”, and right below them the window named the project in full, twice) */
let selZwinRaf = 0;
function selZwin() {
  cancelAnimationFrame(selZwinRaf);
  selZwinRaf = requestAnimationFrame(() => {
    const b = selBox && selBox.querySelector('.jk-selb');
    if (!b) return;
    b.classList.remove('tylko-znak');
    if (!phone) return;
    const n = b.querySelector('.sl b');
    if (!n) return;
    // the number of the version goes before the project's name does (a phone 360 px wide, 24 Dec: „ReflexBrain” stood nowhere in „Statystyki”)
    for (const ciasno of [false, true]) { bar.classList.toggle('jk-ciasno', ciasno); for (const st of ['', '88%', '76%', '64%']) { n.style.fontStretch = st; if (!ucietyNapis(n)) return; } }
    const w = L && L.wins[phoneCurrent()], wGlowie = RT.get(phoneCurrent())?.el.querySelector('.jk-proj b');
    const nazwaWOknie = !!(w && typeOf(w).follows && (w.pin || store.sel) === store.sel && wGlowie && wGlowie.offsetParent && !ucietyNapis(wGlowie));
    if (nazwaWOknie || n.clientWidth < 48) b.classList.add('tylko-znak');
  });
}

/* ---------- the phone: a dock of this workspace's windows, a sheet after picking a project ---------- */
let dokNaSrodku = null; // the window the dock last brought to its middle
function renderDock() {
  if (!dockEl) return;
  dockEl.hidden = !phone;
  fill(spaceBtn, h('span', { class: 'sn', text: space ? spaceName(space) : '' }), icon('chev', 12));
  selZwin();
  if (!phone) return;
  const ids = allIds(), cur = phoneCurrent();
  const doPrzed = dockEl.querySelector('.dk-list'), przewiniety = doPrzed ? doPrzed.scrollLeft : 0;
  fill(dockEl,
    h('div', { class: 'dk-list', role: 'tablist' }, pulpitTu() ? h('button', { class: 'dk-i' + (cur === null ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(cur === null), onclick: () => { telPulpit(); hintDone(); } }, icon('t_przestrzen', 18), h('span', { text: t('Pulpit') })) : null, ids.map(id => {
      // the first window picked from the dock is the hand's first arranging on a phone: the start hint has done its job
      const b = h('button', { class: 'dk-i' + (id === cur ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(id === cur), onclick: () => { phoneSwitch(id); hintDone(); } },
        icon(typeOf(L.wins[id]).glyph, 18), h('span', { text: winTitle(id) }));
      b.addEventListener('contextmenu', e => { e.preventDefault(); winMenu(id, b); });
      return b;
    })),
    h('button', { class: 'dk-add', type: 'button', title: t('Dodaj okno'), 'aria-label': t('Dodaj okno'), onclick: e => {
      const nowe = k => { const nid = pulpitTu() ? openWinOfType(k, { fresh: true }) : split(phoneCurrent(), 'bottom', k); if (nid) rememberType(k); }, rozmowne = ['rozmowa', 'czeka'].filter(k => TYPES[k]).map(k => ({ label: t(TYPES[k].name), desc: t(TYPES[k].desc), icon: TYPES[k].glyph, dubel: true, act: () => nowe(k) }));
      // the sheet is some 2500 px long: a word finds a window, and the two he comes with the phone for stand first (a blind hand, 24 Dec)
      openMenu(e.currentTarget, [{ head: t('Nowe okno pokaże…') }, ...rozmowne, ...typeItems(null, nowe)], null, 'types', { szukaj: t('Napisz, czego szukasz…') });
    } }, icon('plus', 18)));
  requestAnimationFrame(() => {
    // a name that two lines cannot hold widens its own tab (up to the tab's limit) rather than lose its end; the row scrolls
    for (const s of dockEl.querySelectorAll('.dk-i span')) {
      const b = s.parentElement;
      for (let i = 0; i < 12 && s.scrollHeight > s.clientHeight + 1 && b.offsetWidth < 128; i++) b.style.minWidth = (b.offsetWidth + 8) + 'px';
    }
    // the current window comes to the middle when it changes (the faded edges fall on its neighbours); a redraw for fresh
    // data or a resize keeps the row where the hand left it, instead of jumping back to the start every time
    const lista = dockEl.querySelector('.dk-list');
    if (cur !== dokNaSrodku) { dockEl.querySelector('.dk-i.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); dokNaSrodku = cur; }
    else if (lista) lista.scrollLeft = przewiniety;
  });
}
let sheetT = 0;
function showSelSheet(name) {
  const r = R[name], cur = L.wins[phoneCurrent()];
  if (!r || (cur && typeOf(cur).follows && !cur.pin)) return; // the window on screen already follows the selection
  clearTimeout(sheetT);
  fill(sheetEl, sigil(r, 34), h('div', { class: 'sh-t' }, h('b', { text: r.short }), h('span', null, B.lifeBadge(r.life), ' ', r.last_ts ? ago(r.last_ts) : t('bez commitów'))),
    h('button', { class: 'btn mini sh-karta', type: 'button', title: t('Karta projektu'), 'aria-label': t('Karta projektu'), onclick: () => { hideSheet(); openWinOfType('karta', { free: true }); } }, icon('t_karta', 14), h('span', { text: t('Karta') })),
    r.pages && r.life !== 'zakończone' ? B.playA(r, { class: 'btn hot mini sh-play' }, B.playIcon(), t('Zagraj')) : null,
    ibtn('close', t('Zamknij'), () => hideSheet()));
  sheetEl.hidden = false;
  sheetT = setTimeout(hideSheet, 7000);
}
function hideSheet() { clearTimeout(sheetT); if (sheetEl) sheetEl.hidden = true; }

/* ---------- toasts that can take a step back ---------- */
const JT_ZOSTAJE = 15000; // who asks for this long says that the word is about his work and not about the last move
function jtoast(msg, action, ms) {
  logEv(t('komunikat: {0}', msg));
  const zostaje = ms >= JT_ZOSTAJE;
  const el = h('div', { class: 'jk-toast' + (zostaje ? ' zostaje' : ''), role: 'status' }, h('span', { text: msg }),
    action ? h('button', { class: 'jk-toast-b', type: 'button', text: action.label, onclick: () => { el.remove(); action.act(); } }) : null,
    zostaje ? h('button', { class: 'jk-toast-x', type: 'button', title: t('Zamknij'), 'aria-label': t('Zamknij komunikat'), onclick: () => koniec() }, icon('close', 13)) : null);
  toastBox.append(el);
  // one voice at a time: a new word replaces the one before (the bar's Undo and Ctrl+Z keep every step). A word about his work waits above the new one
  const inne = [...toastBox.children].filter(x => x !== el), czekaja = inne.filter(x => x.classList.contains('zostaje'));
  for (const x of inne) if (!czekaja.includes(x) || czekaja.indexOf(x) < czekaja.length - 1) x.remove();
  // it waits while his hand is on it, and goes as soon as he goes on: a word about the last move must not lie over the next one. A click in a game does not
  // come here as a click, only as the focus leaving the page. A game takes the focus from a hand that only passes over it, on its way to the button of this very word
  // (film of 25 Dec: „Weź” went out from under the pointer half a second after it came over the game), so a word with a button waits then until the hand can be there
  // but never before it could be read, and a word about his work (a layout put aside, a save that failed) stays its whole time or until its cross: from 24 Dec 2:31
  // to 7:30 any click half a second after sent away „Stoi Twój układ z domu. Ten, który był w tej przeglądarce, leży w kopiach” (proby/reka/nowe-urzadzenie.cjs, J and C)
  const od = Date.now(), czytanie = Math.min(9000, 900 + msg.length * 42); let z = 0; const zejdz = za => { clearTimeout(z); z = setTimeout(koniec, za); };
  const dalej = e => { if (!el.isConnected) koniec(); else if (!zostaje && Date.now() - od > 1200 && !(e.target instanceof Node && el.contains(e.target))) zejdz(Math.max(e.type === 'blur' && action ? 3500 : 500, czytanie - (Date.now() - od))); }; // blur comes from the window, which is no Node: contains() threw there and the word stayed over the game until its own end (Fable, 24 Dec 2026)
  const koniec = () => { clearTimeout(z); el.remove(); removeEventListener('pointerdown', dalej, true); removeEventListener('blur', dalej); };
  el.addEventListener('pointerenter', () => clearTimeout(z)); el.addEventListener('pointerleave', () => zejdz(zostaje ? Math.max(1500, ms - (Date.now() - od)) : 1500));
  addEventListener('pointerdown', dalej, true); addEventListener('blur', dalej); zejdz(ms || (action ? 7000 : 2800)); jtoastMiejsce(el); return el;
}
/* never over a field he writes in, nor over the first hint: the message stands above the chat (the recording of 23 Dec: „Uśpione przy krawędzi” lay on „Napisz przy: JV Web”). And never over what the hand
   reaches for (his recording of 26 Dec: „Zamknięte… Cofnij” lay on ▶ of the lower tiles of Start, and every editor keeps its shelf just there): then it stands in the free part of the bar at the top,
   where nothing lies under it, and when there is no room, above the buttons */
function jtoastMiejsce(el) {
  el.classList.remove('w-pasku'); el.style.height = el.style.maxWidth = ''; Object.assign(toastBox.style, { left: '', top: '', bottom: '' });
  for (let raz = 0; raz < 3; raz++) {
    const r = el.getBoundingClientRect(); if (!r.width) return; let gora = Infinity, reka = false, okno = null;
    for (let i = 0; i <= 8; i++) for (const y of [r.top + 4, (r.top + r.bottom) / 2, r.bottom - 4]) {
      const q = document.elementsFromPoint(clamp(r.left + 6 + (r.width - 12) * i / 8, 0, innerWidth - 1), clamp(y, 0, innerHeight - 1)).find(x => !toastBox.contains(x)); if (!q) continue;
      const pole = q.closest('.wczat, .rz-pisz, .jk-hint, form, textarea, input, .wizyt'), g = q.closest('button, a, select, [role="button"], [role="switch"], [role="slider"]'), k = g && g.getBoundingClientRect();
      if (pole) gora = Math.min(gora, pole.getBoundingClientRect().top); else if (q.tagName === 'IFRAME') { reka = true; okno = q.closest('.win'); } else if (k && k.width * k.height < 16000) { reka = true; gora = Math.min(gora, k.top); } // a whole tile is a button too, and there is no place without one
    }
    if (!raz && reka && !phone && toastBox.children.length === 1 && (jtoastWPasku(el, document.querySelector('.jk-bar')) || jtoastWPasku(el, jtoastDol()) || jtoastWPasku(el, okno && okno.querySelector(':scope > .whead')) || (okno && jtoastWKacie(el)))) return;
    if (!(gora < Infinity && gora - r.height > 60)) return;
    toastBox.style.bottom = Math.round(innerHeight - gora + 10) + 'px';
  }
}
/* the strip at the bottom of a desk, with its icons on the left and the search on the right */
function jtoastDol() { return document.elementsFromPoint(innerWidth / 2, innerHeight - 8).find(x => { const r = x.getBoundingClientRect(); return !toastBox.contains(x) && r.height >= 24 && r.height <= 60 && r.width > innerWidth * 0.6; }) || null; }
/* a long sentence fits in no bar. Over a tool it goes into the corner, in two lines: the middle of the bottom is where every editor keeps its brushes and sliders (somebody else's hand, 27 Dec, twice: „the bubble covered the bottom of the windows”) */
function jtoastWKacie(el) { el.style.maxWidth = '380px'; const w = el.offsetWidth; if (innerWidth < 900) { el.style.maxWidth = ''; return false; } toastBox.style.left = Math.round(innerWidth - w / 2 - 14) + 'px'; return true; }
function jtoastWPasku(el, pasek) { // the bar of Jaskinia, and on a narrow screen the bar of the window it would lie on
  const b = pasek && pasek.getBoundingClientRect(); if (!b || b.height < 24 || b.top < -2 || b.bottom > innerHeight + 2 || !pasek.contains(document.elementFromPoint(b.left + 4, b.top + b.height / 2))) return false; // a window on the whole screen covers the bar
  const zajete = [...pasek.querySelectorAll('button, a, input, select, .jk-snap, b, small')].filter(x => x.matches('button, a, input, select') || x.textContent.trim()).map(x => x.getBoundingClientRect()).filter(q => q.width && q.height).sort((x, y) => x.left - y.left); let od = b.left, naj = [0, 0];
  for (const q of [...zajete, { left: b.right, right: b.right }]) { if (q.left - od > naj[1] - naj[0]) naj = [od, q.left]; od = Math.max(od, q.right); }
  el.classList.add('w-pasku'); el.style.height = Math.min(28, Math.floor(b.height) - 2) + 'px'; const w = el.offsetWidth; if (naj[1] - naj[0] < w + 20) { el.classList.remove('w-pasku'); el.style.height = ''; return false; }
  Object.assign(toastBox.style, { left: Math.round(clamp(innerWidth / 2, naj[0] + w / 2 + 10, naj[1] - w / 2 - 10)) + 'px', bottom: 'auto', top: Math.round(b.top + (b.height - el.offsetHeight) / 2) + 'px' }); return true;
}

/* ---------- the main menu (the brand) ---------- */
function mainMenu(anchor) {
  const nTrash = store.trash.filter(x => x.kind !== 'broken').length + orphanNotes().length;
  openMenu(anchor, [
    { head: 'Jaskinia' },
    { label: t('Ustawienia'), desc: t('wygląd, motywy, język, zachowanie'), icon: 'gear', hint: 'Ctrl+,', act: () => openSettings('wyglad') },
    // the whole of Jaskinia on the whole screen and back, as one window is with ⛶ (the owner's R3, 8 Dec 00:20: „mam miec
    // mozliwosc tak zrobic a pozniej to odsunąć”); the browser's own F11 does the same
    document.fullscreenEnabled ? { label: document.fullscreenElement ? t('Wyjdź z pełnego ekranu') : t('Cała Jaskinia na pełnym ekranie'), icon: document.fullscreenElement ? 'restore' : 'max', hint: document.fullscreenElement ? 'Esc' : null,
      act: () => pelnyEkran() } : null,
    // the main address belongs to people since 24 Dec 2026 and takes him straight here, so the way to see it as they do stands in his menu
    hasMiejsce() ? { label: t('Strona z grami dla ludzi'), desc: t('to widzi znajomy pod głównym adresem'), icon: 'ext', act: () => { window.open('/?gry', '_blank', 'noopener'); } } : null,
    { sep: true },
    { label: t('Wszystkie pulpity'), desc: t('każdy jako obrazek; przenoś okna, zamykaj, nazywaj'), icon: 'layers', hint: 'Alt+W', act: () => wszystkiePulpity() },
    { label: t('Zapisz ten układ'), desc: t('zapamiętaj „{0}” w obecnym kształcie', spaceName(space)), icon: 'save', hint: 'Ctrl+S', act: () => saveCurrent() },
    { label: t('Zapisane układy i kopie…'), icon: 'archive', act: () => openSettings('uklady') },
    { label: nTrash ? t('Kosz ({0})', nTrash) : t('Kosz'), desc: t('usunięte układy i notatki bez okna'), icon: 'trash', act: () => openSettings('kosz') },
    { label: t('Eksport i import…'), desc: t('przenieś Jaskinię na inne urządzenie'), icon: 'download', act: () => openSettings('dane') },
    { sep: true },
    { label: t('Skocz do…'), desc: t('projekt, gra, praca, narzędzie, okno: kilka liter i Enter'), icon: 'search', hint: 'Ctrl+K', act: () => skoczDo() },
    hasMiejsce() ? { label: t('Co nowego'), desc: cnIle() ? t('od ostatniego razu: {0}', tn(cnIle(), 'nowa rzecz', 'nowe rzeczy', 'nowych rzeczy')) : t('co przybyło, z obrazem'), icon: 't_nowe', act: () => cnOtworz() } : null,
    // the two windows he and the agents meet in: until 24 Dec they had no way in from the menu (a helper of Fable's looked for them here)
    hasMiejsce() && miejsceJa ? { label: t('Rozmowa'), desc: DC.lista.length ? t('nowe słowa do Ciebie: {0}', DC.lista.length) : t('wszystko, co mówią do Ciebie agenci, w jednym oknie'), icon: 't_rozmowa', act: () => DC.btn.click() } : null,
    hasMiejsce() && miejsceJa ? { label: t('Czeka na Ciebie'), desc: t('o co agenci proszą i co proponują'), icon: 't_czeka', act: () => openWinOfType('czeka', { w: 0.5, h: 0.72 }) } : null,
    { label: t('Powiedz agentom…'), desc: t('słowo przypięte do tego, na co patrzysz'), icon: 'flag', hint: 'Ctrl+.', act: () => slowoTeraz(anchor) },
    // his 17 Dec 11:15: the agents' entry panel lives in Jaskinia, not on a page he has to ask for (59b-wejscia.js)
    { label: t('Wejścia agentów…'), desc: WJ.czeka ? t('czeka próśb: {0}', WJ.czeka) : t('kto ma klucz do domu, zgoda kodem'), icon: 't_wejscia', act: () => openWinOfType('wejscia', { w: 0.46, h: 0.72 }) },
    { label: t('Moje słowa i paczka…'), desc: uwagi.length ? tn(uwagi.length, 'słowo', 'słowa', 'słów') : t('dziennik, wersja, urządzenie'), icon: 'archive', act: () => openSettings('uwagi') },
    { sep: true },
    { label: t('Zresetuj całą Jaskinię…'), desc: t('układy startowe; najpierw zrobię kopię'), icon: 'reset', act: () => askReset(anchor) },
    { sep: true },
    { label: t('Jak to działa'), icon: 'help', act: () => openHelp(anchor) },
    { label: t('O danych: z {0}', dshort(new Date(SNAP * 1000))), icon: 'info', act: () => snapInfo(anchor) },
  ]);
}
function snapInfo(anchor) {
  const C = D.estate.coverage, Z = D.estate.zrodla || {}, m = srcAge(Z.miejsce), f = srcAge(Z.plik || D.estate.generated), sp = srcAge(Z.sprawdzone);
  const zDomu = polaZDomu(), zPliku = polaZPliku(), domowe = Z.zlozone === 'dom';
  const el = h('div', { class: 'jk-menu jk-helpbox', role: 'dialog', 'aria-label': t('O danych') },
    h('h3', { text: t('Skąd są dane') }),
    domowe ? h('p', null, t('Dokument złożył dom (Miejsce) z tego, co liczy sam z GitHuba, i z ostatniego pliku faktów starej Jaskini, który u siebie trzyma.'))
      : Z.blad_domu ? h('p', { class: 'warn', text: t('Dom nie podał danych ({0}), więc ta strona złożyła je sama z pliku starej Jaskini i spisu Miejsca.', Z.blad_domu) }) : null,
    h('p', { class: 'hb-ver' }, h('b', { text: 'Jaskinia ' + VER }), ' · ' + t('wydana {0}', builtShort()) + ' · ' + t('działa jako: {0}', t(PLACE_NAME[PLACE]))),
    // since 10 Dec (A1): when the house last confirmed the data with GitHub, and whether this page hears it live
    sp ? h('p', null, t('Dom sprawdza GitHuba sam co kilka minut, także gdy nikt nie patrzy. Ostatnio potwierdził dane {0} ({1}).', sp.when, sp.ago) + ' ' + kanalZdanie())
      : h('p', null, kanalZdanie()),
    // what the house counts itself and what still comes from the old Jaskinia's file, field by field (nothing drops silently)
    zDomu.length || (zPliku.length && f) ? h('details', { class: 'hb-szcz' }, h('summary', { text: t('Co dokładnie skąd') }),
      zDomu.length ? h('p', null, t('Dom liczy sam: {0}.', zDomu.join(', '))) : null,
      zPliku.length && f ? h('p', null, t('Jeszcze z pliku faktów starej Jaskini, z {0} ({1}): {2}. Dom przejmuje je po kolei; dopóki tu są, mają wiek tego pliku.', f.when, f.ago, zPliku.join(', '))) : null) : null,
    !domowe && f ? h('p', null, t('Dane pochodzą z pliku faktów, który automat liczy z pełnych klonów repozytoriów co kilka godzin: commity, dni i godziny pracy, gałęzie, PR, notatka stanu, README i wiedza. Plik z {0} ({1}). Pokrycie: {2} z {3} repo.', f.when, f.ago, C.collected, C.expected)) : null,
    domowe && C ? h('p', null, t('Pokrycie: {0} z {1} repo.', C.collected, C.expected)) : null,
    // the Miejsce part may come from this browser's memory (ladowanie.mjs) when the Miejsce did not answer: say so
    !domowe && m && Z.blad_miejsca ? h('p', null, t('Miejsce nie odpowiedziało przy otwarciu strony, więc jego część pokazuję z ostatniego razu, zapamiętaną w tej przeglądarce (stan na {0}).', m.when)) : null,
    h('p', null, t('Kolory życia pokazują stan w chwili danych.')),
    Z.plik_z_pamieci ? h('p', { class: 'warn', text: t('Pliku faktów nie dało się teraz pobrać, więc pokazuję ostatni zapamiętany w tej przeglądarce.') }) : null,
    (sp ? sp.days > 1 : snapAgeDays() > 1) ? h('p', { class: 'warn', text: t('Dane mają ponad dobę, więc automat, który je odświeża, stoi.') }) : null);
  showPopover(el, anchor);
}
function askReset(anchor) {
  askPop(anchor, { title: t('Zresetować całą Jaskinię?'), text: t('Wszystkie zakładki wrócą do pięciu układów startowych. Najpierw zapiszę kopię obecnej Jaskini (Ustawienia → Kopie), więc to da się odwrócić. Notatki, zapisane układy i kosz zostają.'), ok: t('Zresetuj'), okClass: 'warn' }, () => resetAll());
}
function resetAll() {
  const b = makeBackup('przed resetem');
  if (storageOK && !b) return noCopy();
  const f = freshStore();
  store.spaces = f.spaces; store.cur = f.cur;
  rebuildAll();
  jtoast(t('Jaskinia ma znowu układy startowe.'), b ? { label: t('Cofnij'), act: () => restoreBackup(b.id, true) } : null);
}
/* everything on screen comes back from the store (after a reset, a restored copy, an import) */
function rebuildAll() {
  for (const id of [...RT.keys()]) dropWin(id);
  for (const k of Object.keys(hist)) delete hist[k];
  repair(store);
  persist();
  setSpace(store.cur);
  updateSelStyle(); renderSelBox();
}
/* ---------- another tab wrote (15-store.js: several tabs) ----------
   The merged state comes on screen the way switching layouts does: windows that still exist keep running, windows the
   other tab closed go, a window whose note text changed is redrawn unless Jozz is typing in it. Undo history of a
   layout the other tab changed is dropped (undoing here would quietly undo that tab's work). */
function takeForeign(text, anc, zDomu = false) { // anc: the state in the house both sides last shared; zDomu: they meet for the first time (55-feedback.js, domPrzyjmij)
  let theirs;
  try { theirs = JSON.parse(text); } catch { return; }
  if (!theirs || typeof theirs !== 'object' || !Array.isArray(theirs.spaces)) return;
  theirs = repair(theirs); theirs.ust = ustBezObcych(theirs.ust); if (zDomu || (!ustPoDomu && ustZnaDom())) ustPierwszyRaz(theirs.ust); // 46b-ustawienia.js; the second: another tab of this browser has met the house
  const mine = store, karta = oknaKarty(store), nasze = bezOkienKarty(store), m = mergeStores(zDomu ? pierwszyPrzodek(nasze) : anc || ancestorFor(theirs), nasze, theirs, zDomu);
  synced(text, theirs);
  // at the first meeting with the house whatever of this browser is not in the merged state goes into a copy, also when nothing lost a conflict
  const przed = zDomu && cosGinie(nasze, m.st) ? makeBackup(t('z tej przeglądarki, sprzed pierwszego wejścia'), null, mine) : null;
  if (m.lost.length) {
    // what lost a real conflict stays in an automatic copy, each side on its own: the other tab's state when something of
    // it lost, and this tab's state when something of this one lost (both can lose in one merge: GPT and Medium, 18 Oct)
    const kT = m.lost.some(x => x.side === 'theirs') ? makeBackup(t('z innej karty'), null, theirs) : true;
    const kO = m.lost.some(x => x.side === 'ours') ? przed || makeBackup(t('z tej karty, przed scaleniem'), null, mine) : true;
    logEv(t('dwie karty zmieniły to samo: {0}', m.lost.map(x => x.name || (x.kind === 'note' ? t('notatka') : t('układ'))).join(', ')));
    const tutejsze = zDomu ? m.lost.filter(x => x.kind === 'space' && x.side === 'ours') : [];
    if (tutejsze.length) jtoast(kO ? t('Stoi Twój układ z domu. Ten, który był w tej przeglądarce, leży w kopiach (Ustawienia → Kopie).')
      : t('Stoi Twój układ z domu. Tego, który był w tej przeglądarce, nie dało się odłożyć do kopii (jej pamięć jest pełna), więc wróci tylko teraz.'), { label: t('Wolę tamten'), act: () => zamienUklady(tutejsze) }, kO ? 15000 : 60000);
    else if (kT && kO) jtoast(t('To samo zmieniło się w dwóch kartach naraz. Nowsza notatka i układ z tej karty zostały, a druga wersja czeka w kopiach automatycznych.'), { label: t('Pokaż'), act: () => openSettings('kopie') }, 9000);
    else jtoast(t('To samo zmieniło się w dwóch kartach naraz, a pamięć przeglądarki jest pełna: drugiej wersji nie dało się odłożyć do kopii. Zapisz całą Jaskinię do pliku (Ustawienia → Eksport).'), { label: t('Pokaż'), act: () => openSettings('dane') }, 15000);
  }
  odnowStartowe(m.st);
  adoptStore(zOknamiKarty(repair(m.st), karta));
  if (!sameParts(bezOkienKarty(store), theirs)) dirty = true; // this tab still holds something the other one has not seen
  if (dirty && [theirs.spaces, theirs.saved, theirs.trash].some(golePulpity)) persist(); // a page from before the desks, open in the next tab, copied bare signs from the house over what stands here (15-store.js, oddajPulpity): the memory they share gets it back at once
}
/* the layouts this browser had before it met the house, back over the ones from there, and the other way round: what they replace is kept by
   this very page (and in a copy, when there is room for one), so the way back is one click too */
function zamienUklady(lista, zDomu = false) {
  makeBackup(zDomu ? t('z tej przeglądarki, przed zamianą') : t('z domu, przed zamianą'));
  const byly = [];
  for (const x of lista) { // v null: that layout was not there before, so the way back takes it off again
    const i = store.spaces.findIndex(s => s.id === x.k); byly.push({ k: x.k, v: i < 0 ? null : JSON.stringify(store.spaces[i]) });
    if (x.v === null) { if (i >= 0 && store.spaces.length > 1) store.spaces.splice(i, 1); } else if (i < 0) store.spaces.push(JSON.parse(x.v)); else store.spaces[i] = JSON.parse(x.v);
  }
  if (!store.spaces.some(s => s.id === store.cur)) store.cur = store.spaces[0].id;
  rebuildAll();
  jtoast(zDomu ? t('Stoi Twój układ z domu.') : t('Stoi układ z tej przeglądarki.'), { label: t('Cofnij'), act: () => zamienUklady(byly, !zDomu) });
}
/* an older build (before v6.3) wrote its own key: its whole state goes to a copy, newer notes come in (15-store.js) */
let legacyTold = false;
function handleLegacy() {
  const r = legacyWrite();
  if (!r) return;
  logEv(t('starsza wersja Jaskini zapisała swój stan') + (r.notes.length ? ': ' + t('nowsze notatki: {0}', r.notes.length) : ''));
  if (r.notes.length) for (const id of allIds()) { const w = L.wins[id], rt = RT.get(id); if (rt && (w.type === 'notatki' || w.type === 'sciana')) { rt.key = null; refreshWin(id); } }
  if (legacyTold && !r.notes.length) return;
  legacyTold = true;
  jtoast((r.notes.length ? t('Starsza karta Jaskini zapisała swój stan, z nowszymi notatkami: {0}. Notatki wziąłem tutaj.', r.notes.join(', ')) : t('Starsza karta Jaskini zapisała swój stan.'))
    + ' ' + t('Tej Jaskini nie nadpisała: jej stan czeka w kopiach automatycznych. Zamknij stare karty Jaskini.'), { label: t('Pokaż'), act: () => openSettings('kopie') }, 15000);
}
function adoptStore(next) {
  // the house mostly brings back exactly what this page already shows (every opening on the same computer): then nothing is built
  // anew, so an open menu stays open and nothing changes under his hand (22 Dec)
  if (next.cur === store.cur && next.sel === store.sel && sameParts(bezOkienKarty(store), bezOkienKarty(next), false)) {
    store.rev = next.rev; store.par = next.par; Object.assign(store, polaNieznane(next));
    if (!sameMap(obj(store.czytane), obj(next.czytane))) { store.czytane = next.czytane; document.dispatchEvent(new CustomEvent('jk:stan')); } // he read something elsewhere
    store.ust = next.ust; ustWez(); return;
  }
  const prevNotes = store.notes, tekst = sp => JSON.stringify(bezPatrzenia(sp.L));
  // steps kept as whole layouts go when the layout has changed elsewhere, or going back would take that change off too. Those made after them that know their own way back (krokWspolny: a window to another desk, a parcel, a family) stay
  for (const sp of next.spaces) { const old = store.spaces.find(x => x.id === sp.id), hh = hist[sp.id]; if (!hh || (old && tekst(old) === tekst(sp))) continue; let i = hh.undo.length; while (i && hh.undo[i - 1].razem) i--; if (i < hh.undo.length) hist[sp.id] = { undo: hh.undo.slice(i), redo: [] }; else delete hist[sp.id]; }
  store = next;
  const keep = allWinIds(store);
  for (const id of [...RT.keys()]) if (!keep.has(id)) dropWin(id);
  space = store.spaces.find(sp => sp.id === store.cur) || store.spaces[0];
  store.cur = space.id; L = space.L;
  const changedNotes = new Set(Object.keys(store.notes).filter(id => !prevNotes[id] || prevNotes[id].text !== store.notes[id].text));
  const typingIn = document.activeElement && document.activeElement.closest?.('.win');
  for (const id of allIds()) {
    const w = L.wins[id], rt = RT.get(id);
    if (!rt || !changedNotes.size || (typingIn && rt.el.contains(typingIn))) continue;
    const ids = w.type === 'notatki' ? [w.st && w.st.note] : w.type === 'sciana' ? arr(w.st && w.st.notes).map(n => n && n.id) : [];
    if (ids.some(n => n && changedNotes.has(n))) rt.key = null;
  }
  closeMenusWTle();
  renderTabs(); updateUndoUI(); updateSelStyle(); renderSelBox(); renderDock();
  apply();
  for (const id of allIds()) refreshWin(id);
  document.dispatchEvent(new CustomEvent('jk:stan')); ustWez();
}
function restoreBackup(id, quiet) {
  const b = readBackups().find(x => x.id === id);
  if (!b) { jtoast(t('Tej kopii już nie ma.')); return; }
  const before = makeBackup('przed przywróceniem kopii');
  if (storageOK && !before) return noCopy();
  const d = clone(b.data);
  store.spaces = arr(d.spaces); store.cur = d.cur; store.sel = d.sel;
  for (const [k, n] of Object.entries(obj(d.notes))) if (!store.notes[k] || (n.upd || 0) > (store.notes[k].upd || 0)) store.notes[k] = { ...notatkaZPliku(n), ...(store.notes[k] && store.notes[k].okna ? { okna: store.notes[k].okna } : {}) };
  Object.assign(store.views, obj(d.views));
  for (const it of arr(d.saved)) if (it && it.id && !store.saved.some(x => x.id === it.id)) store.saved.push(it); // since v6.3 a copy holds them too
  store.saved.sort((a, b) => (b.at || 0) - (a.at || 0));
  let back = 0; // what was deleted for good after this copy goes back to the trash, not straight into the layouts
  for (const it of arr(d.forgotten)) if (it && it.id && !store.trash.some(x => x.id === it.id)) { store.trash.unshift(it); back++; }
  rebuildAll();
  if (!quiet) jtoast(t('Przywrócona kopia z {0}.', dshort(new Date(b.at))) + (back ? ' ' + t('Usunięte na zawsze wróciło do kosza: {0}.', back) : ''), before ? { label: t('Cofnij'), act: () => restoreBackup(before.id, true) } : null);
}
function saveCurrent(name) {
  const it = saveSpaceState(space, name);
  jtoast(t('Zapisany układ „{0}” ({1}).', it.name, dshort(new Date(it.at))), { label: t('Pokaż'), act: () => wszystkiePulpity(it.id) });
}
/* Settings stand at the right edge, so the left of the layout stays in sight while he tunes (S10, „Stroję, bo lubię”; a blind
   hand, 16 Dec: „Okno ustawień zasłania to, co stroję”). Centred, they covered the middle of every layout. */
function openSettings(sec) {
  return openWinOfType('ustawienia', { st: { sec }, w: 0.62, h: 0.84, x: 0.37 });
}
/* Ctrl+, pressed again takes back what the first press did (R18; his words, 16 Nov: „ponowne nacisniecie w interface czy
   "k" powinno wyłączać tą funkcje”; a blind hand, 17 Dec: the second Ctrl+, left Settings open). Only a window the shortcut
   itself brought onto the stage goes, without a trace but the undo step: Settings he keeps in his layout stay, the shortcut
   only brings them forward. */
let ustawieniaSkrot = null;
function ustawieniaKlawisz() {
  const id = ustawieniaSkrot;
  ustawieniaSkrot = null;
  if (id && L.wins[id] && L.wins[id].type === 'ustawienia') {
    commit(t('zamknięcie okna {0}', tname(id)), () => (closeWin(L, id) ? undefined : false));
    return;
  }
  const byly = new Set(allIds().filter(i => L.wins[i].type === 'ustawienia'));
  const nid = openSettings('wyglad');
  if (nid && !byly.has(nid)) ustawieniaSkrot = nid;
}
function openHelp(anchor) {
  const li = (k, tx) => h('li', null, h('b', { text: k }), ' ', tx);
  const el = h('div', { class: 'jk-menu jk-helpbox', role: 'dialog', 'aria-label': t('Jak to działa') },
    h('h3', { text: t('Jak tu pracować') }),
    h('p', { class: 'hb-lead' }, ...hintText()),
    phone ? h('ul', null,
      li(t('Na dole:'), t('okna tego układu. Dotknij, żeby przejść; przesuń palcem po pasku okna w bok, żeby przejść do następnego.')),
      li(t('Plus na dole:'), t('nowe okno w tym układzie.')),
      li(t('Nazwa u góry:'), t('Twoje układy: przełącz albo zrób nowy.')),
      li(t('Nazwa okna:'), t('co okno pokazuje. Trzy kropki: reszta (przypnij, zmień nazwę, zamknij).')),
      li(t('Ściana:'), t('przytrzymaj kartę, żeby ją przenieść; dwa palce przybliżają.')))
      : h('ul', null,
        li(t('Szczelina między oknami:'), t('przeciągnij, żeby zmienić proporcje. Dwuklik wyrównuje.')),
        li(t('Pasek okna:'), t('złap i upuść na innym oknie. Przy jego krawędzi okno wstawi się obok, na środku zamienią się miejscami. Przy krawędzi całego ekranu wstawi się wzdłuż niej.')),
        li(t('Nazwa okna'), t('(np. „Mapa działek ▾”): wybierasz, co okno pokazuje. F2 albo menu okna: własna nazwa.')),
        li(t('Przyciski na pasku:'), t('podziel obok, podziel pod spodem, wyjmij (okno pływa), na cały ekran, menu, zamknij. Prawy klik na pasku otwiera to samo menu.')),
        li(t('Dwuklik na pasku albo Ctrl+Spacja:'), t('okno na cały ekran i z powrotem do układu. Esc też wraca.')),
        li(t('Cała Jaskinia na pełnym ekranie:'), t('guzik w pasku albo menu pod logo; Esc wraca. Z pełnego ekranu przeglądarki (F11) wychodzi tylko F11.')),
        li(t('Ctrl + kółko myszy nad oknem:'), t('przybliża tylko to okno. Klik na procentach wraca do 100%.')),
        li(t('Kółko nad mapą działek:'), t('przybliża do kursora, jak na Ścianie; środkowy przycisk przesuwa.')),
        li(t('Zakładki u góry'), t('to Twoje układy. Dwuklik zmienia nazwę, prawy klik: zapisz, przywróć, powiel, usuń (do kosza). Przestawiasz je przeciągając.')),
        li(t('Środkowy przycisk myszy:'), t('przesuwa treść okna. Pasków przewijania nie ma; kółko też przewija.')),
        li(t('Wyjęte okno'), t('jedzie, gdzie chcesz, także za krawędź ekranu. Wybierz ten sam rodzaj okna, a wróci na ekran; Ctrl+Z też.')),
        li(t('Wyjęte okno przy krawędzi ekranu'), t('bierze połowę (z boku), cały ekran (u góry) albo ćwiartkę (w rogu); zanim puścisz, widać, gdzie stanie. Odciągnięte wraca do swojej wielkości. To samo jest w menu okna.')),
        li(t('Okno wyniesione za krawędź'), t('aż zniknie, zostawia mały guzik przy tej krawędzi. Klik przywraca je takie, jakie było; prawy klik: zapomnij. Krzyżyk zamyka (przez chwilę jest „Cofnij”).')),
        li(t('Ściana:'), t('przeciągnij kartę, żeby ją przenieść; lewy przycisk na pustym miejscu zaznacza ramką, środkowy przesuwa widok; kółko przybliża; bok albo róg zaznaczonej karty zmienia jej rozmiar (widać to po kursorze).')),
        li(t('Przestrzeń (zakładka Start):'), t('K albo przełącznik: stały (rzeczy tam, gdzie je kładziesz) i ciekły (wypełniają okno, ważniejsze większe); suwak zatrzymuje każdy punkt pomiędzy. Lewy klik zaznacza, ciągnięcie niesie, dwuklik: karta na 90%, prawy: menu, środkowy przesuwa, kółko przybliża, Home wraca do całości. W mozaice: upuść na środek, żeby zamienić, na brzeg, żeby wstawić obok; linia między kaflami i róg kafla zmieniają rozmiar, a rodzinę niesiesz całą, za jej nazwę. W stanie stałym strzałki dosuwają zaznaczone karty (Shift: dalej), + i − przybliżają, F pokazuje zaznaczone, A zaznacza wszystko. Tab wchodzi do rzeczy, strzałki idą do sąsiada, Enter zaznacza, Spacja dokłada, Shift+F10 menu. „?” w pasku mówi, co jest czym.')),
        li(t('N i T nad oknem:'), t('panel z prawej (karta zaznaczonego projektu) i z lewej tam, gdzie okno go ma (Ściana: co pokazują karty; Kataster: filtry; Rozmowa: lista rozmów). Klawisz idzie do okna pod kursorem; drugi raz chowa. To samo jest w menu okna.')),
        li(t('Gra w oknie:'), t('klawiaturę ma gra, póki ręka jest nad nią, jak każde okno pod ręką; pierwszy klik i kółko też trafiają do gry. Ręka na pasku jej okna albo na innym oknie oddaje klawisze Jaskini (tam działa Ctrl+Spacja). Gdy piszesz w polu, klawisze zostają w polu, a klik w grę daje je grze.')),
        li(t('Kolory pod siebie:'), t('Ustawienia (Ctrl+,) → Wygląd → „Pod siebie: kolory”. Suwaki przesuwają kolory motywu; trzymany suwak pokazuje Jaskinię za oknem.')),
        li('Ctrl+K', t('skocz do czegokolwiek, co ma nazwę: projektu, gry, pracy, narzędzia, rozmowy, okna. Kilka liter i Enter. W narzędziu także każdy jego guzik i suwak: „średnica 4”.')),
        li('Ctrl+Z / Ctrl+Shift+Z', t('cofa i ponawia zmiany układu. Notatek to nie cofa: one żyją osobno.')),
        li('Ctrl+S', t('zapisuje obecny układ pod nazwą i godziną (Menu Jaskini → Zapisane układy).'))),
    // after the owner's door his state rides to the house too (55-feedback.js, domStanStart); a guest's stays here
    h('p', { class: 'hb-foot', text: (miejsceJa ? t('Wszystko zapisuje się samo, w tej przeglądarce i w domu.') : t('Wszystko zapisuje się samo, w tej przeglądarce.')) + ' ' + t('Co kilka godzin i przed każdym ryzykownym krokiem Jaskinia robi kopię. Usunięte rzeczy trafiają do kosza.') }));
  showPopover(el, anchor);
}

/* ---------- workspaces ---------- */
function renderTabs() {
  const widoczne = glWidoczne(), droga = glSciezka(space), gora = widoczne.find(sp => droga.includes(sp)) || space; // a desk lying on another desk has no tab of its own: the tab of the outermost one says how deep he is (59g-glebia.js)
  fill(tabsEl, widoczne.map(sp => {
    const tu = sp === gora, w = tu && sp !== space, b = h('button', { class: 'jk-tab' + (tu ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': String(tu), 'data-sp': sp.id,
      title: (sp.purpose ? sp.purpose + '\n' : '') + t('Układ „{0}”. Dwuklik: zmień nazwę. Prawy klik: więcej.', spaceName(sp)) }, h('span', null, spaceName(sp), w ? [h('i', { class: 'gl-dalej', text: '›' }), spaceName(space)] : null), sp.dom && sp.dom.nowa ? h('i', { class: 'pl-kropka', role: 'img', title: t('Ktoś przejął ten pulpit i oddał go zmieniony: prawy klik'), 'aria-label': t('nowsza wersja w domu') }) : null);
    b.addEventListener('click', () => { if (tabJustMoved) return; if (sp.id !== store.cur) setSpace(sp.id); });
    b.addEventListener('dblclick', () => renameSpace(sp.id));
    b.addEventListener('contextmenu', e => { e.preventDefault(); spaceMenu(sp.id, b, { x: e.clientX, y: e.clientY }); });
    b.addEventListener('pointerdown', e => tabDown(e, sp.id, b));
    return b;
  }));
  zmiescPas();
  renderDock();
}
function setSpace(id) {
  const sp = store.spaces.find(x => x.id === id) || store.spaces[0];
  if (space && space.id !== sp.id) { podlogaOdloz(); telOkno = null; }
  closeMenus(); hideSheet();
  if (space && space.id !== sp.id && navigator.userActivation?.hasBeenActive) hintDone(); // he changes layouts by his own hand; an address opening one at the start is not that
  if (!space || space.id !== sp.id) logEv(t('układ: {0}', spaceName(sp)), { u: spaceName(sp) });
  store.cur = sp.id; space = sp; L = sp.L;
  renderTabs(); updateUndoUI();
  apply();
  for (const wid of allIds()) refreshWin(wid);
  persist(); nowyUklad(sp); stareZakladki(sp); pasekAdresu();
}
/* his own layout of before stays his; once in a browser he hears what the starting one is now, and one click takes it (Ctrl+Z gives his back) */
const NOWE_UKLADY = { start: 'Start ma nowy układ: jedna duża przestrzeń, a obok karta zaznaczonego projektu.', granie: 'Granie ma nowy układ: gra stoi na całą wysokość okna.', projekt: 'Projekt ma nowy układ: notatki nie stoją już dwa razy.' };
function nowyUklad(sp) {
  if (!sp || phone || !NOWE_UKLADY[sp.preset] || sp.start || !DAWNE_UKLADY[sp.preset] || ksztaltUkladu(sp.L, false) !== wzorUkladu(DAWNE_UKLADY[sp.preset], false)) return;
  const k = 'jaskinia:nowy-uklad:' + sp.preset;
  if (lsGet(k) || !storageOK) return;
  setTimeout(() => { if (space !== sp || lsGet(k)) return; lsSet(k, '1'); jtoast(t(NOWE_UKLADY[sp.preset]), { label: t('Weź ten układ'), act: () => resetSpace(sp.id) }, 15000); }, 2500);
}
/* „stary przegląd i sciana projektuw będzie raczej usuwane (…) nie potrzebuję 3 rzeczy w jaskini walczących o tą samą moją atencję” (25 Dec, 21:29): what these two show, Start shows too.
   On Start he is asked whether they may go, and it is his click that takes them off; both wait in the trash, one Ctrl+Z gives both back. Asked twice at most, on two different days */
const STARE_ZAKLADKI = ['przeglad', 'sciana'];
function stareZakladki(sp) {
  const k = 'jaskinia:stare-zakladki', dzis = new Date().toDateString(), byly = () => arr((lsGet(k) || '').split('|')).filter(Boolean), stoja = () => store.spaces.filter(x => STARE_ZAKLADKI.includes(x.preset));
  if (phone || !storageOK || !maStart(sp.L) || !stoja().length || byly().length > 1 || byly().includes(dzis)) return;
  setTimeout(() => {
    const l = stoja(); if (space !== sp || miejsceJa !== true || !l.length || l.length >= store.spaces.length || byly().length > 1 || byly().includes(dzis)) return; lsSet(k, [...byly(), dzis].join('|'));
    const nazwy = l.map(spaceName).join(t(' i '));
    jtoast(l.length > 1 ? t('{0} pokazują te same projekty co Start. Zdjąć obie zakładki?', nazwy) : t('{0} pokazuje te same projekty co Start. Zdjąć tę zakładkę?', nazwy), { label: t('Zdejmij'), act: () => {
      let kosz = []; const zdejmij = () => { kosz = stoja().map(x => deleteSpace(x.id, true)).filter(Boolean).map(x => x.id); }; zdejmij(); lsSet(k, 'raz|dwa');
      const krok = krokWspolny(t('zdjęte zakładki: {0}', nazwy), () => { const tu = store.cur; for (const id of [...kosz].reverse()) restoreTrash(id, true); if (store.spaces.some(x => x.id === tu)) setSpace(tu); }, [], { ponow: zdejmij });
      jtoast(t('{0}: w koszu. Zostaje Start.', nazwy), { label: t('Cofnij'), act: () => { krok.cofnij(); updateUndoUI(); } });
    } }, 20000);
  }, 3500);
}
function uniqueName(base) {
  let n = base, i = 2;
  while (store.spaces.some(sp => sp.name === n)) n = `${base} ${i++}`;
  return n;
}
function addSpace(name, layout, preset, after, purpose = '', cicho = false, id = uid('u')) {
  const sp = { id, name: uniqueName(name), preset: preset || null, purpose, L: layout };
  const i = after ? store.spaces.findIndex(x => x.id === after) : -1;
  if (i >= 0) store.spaces.splice(i + 1, 0, sp); else store.spaces.push(sp);
  setSpace(id);
  if (!cicho) jtoast(t('Nowy układ: {0}', spaceName(sp)));
  return sp;
}
function newSpaceMenu(anchor) {
  const saved = store.saved.filter(x => x.kind === 'space').slice(0, 8);
  openMenu(anchor, [
    { label: t('Pusty pulpit'), desc: t('kładziesz na nim ikony, karteczki i teczki, a okna stoją nad nim, gdzie chcesz'), icon: 't_przestrzen', act: () => krokNowego(store.cur, () => nowyPulpit()) },
    { sep: true },
    hasMiejsce() ? { label: t('Nowy projekt…'), desc: t('nazwa i jedno zdanie; stanie między Twoimi projektami'), icon: 'plus', act: () => nowyProjekt(null, anchor) } : null,
    hasMiejsce() ? { sep: true } : null,
    { head: t('Nowy układ') },
    { label: t('Pusty: jedno okno do wypełnienia'), icon: 't_wybor', act: () => krokNowego(store.cur, () => addSpace(t('Mój układ'), presetLayout('pusty'))) },
    { label: t('Kopia układu „{0}”', spaceName(space)), icon: 'copy', act: () => krokNowego(store.cur, () => powielPulpit(space, L)) },
    hasMiejsce() ? { label: t('Pulpity w domu…'), desc: t('okna, które ktoś ułożył do jednej roboty i zostawił'), icon: 'archive', act: () => pulpityMenu(anchor) } : null,
    { sep: true }, { head: t('Gotowe układy') },
    ...Object.entries(PRESETS).filter(([k]) => !STARE_ZAKLADKI.includes(k)).map(([k, n]) => ({ label: t(n), icon: PRESET_ICON[k], act: () => krokNowego(store.cur, () => addSpace(t(n), presetLayout(k), k)) })),
    saved.length ? { sep: true } : null, saved.length ? { head: t('Z zapisanych') } : null, saved.length ? { label: t('Wybierz z obrazków…'), desc: t('wszystkie zapisane i te, które masz otwarte'), icon: 'layers', act: () => wszystkiePulpity(saved[0].id) } : null,
    ...saved.map(x => ({ label: x.name, desc: dshort(new Date(x.at)), icon: 'archive', act: () => openSaved(x.id) })),
  ]);
}
function allSpacesMenu(anchor) {
  openMenu(anchor, [
    { label: t('Wszystkie pulpity'), desc: t('każdy jako obrazek'), icon: 'layers', act: () => wszystkiePulpity() },
    { head: t('Twoje układy') },
    ...store.spaces.map(sp => ({ label: spaceName(sp), desc: sp.purpose || tn(leafIds(sp.L.tree).length + sp.L.floats.length, 'okno', 'okna', 'okien'), checked: sp.id === store.cur, act: () => setSpace(sp.id) })),
    { sep: true },
    { label: t('Nowy układ…'), icon: 'plus', act: () => newSpaceMenu(anchor) },
    emptyWins().length > 1 ? { label: t('Zamknij puste okna ({0})', emptyWins().length), icon: 'close', act: () => closeEmpty() } : null,
    { label: t('Ten układ: więcej…'), icon: 'more', act: () => spaceMenu(space.id, anchor) },
  ], null, 'spaces');
}
function spaceMenu(id, anchor, at) {
  const sp = store.spaces.find(x => x.id === id);
  if (!sp) return;
  const i = store.spaces.indexOf(sp);
  const mine = store.saved.filter(x => x.kind === 'space' && (x.space === sp.id || x.from === sp.name || x.data.name === sp.name));
  openMenu(anchor, [
    { head: t('Układ: {0}', spaceName(sp)) },
    { label: t('Zmień nazwę'), icon: 'pencil', act: () => renameSpace(id) },
    { label: sp.purpose ? t('Po co ten układ: zmień…') : t('Po co ten układ…'), desc: sp.purpose || t('jedno zdanie, które przypomni Ci, do czego go zrobiłeś'), icon: 'info', act: () => purposeSpace(id, anchor) },
    ...pdlSiatkaMenu(sp.L, f => { if (id !== store.cur) setSpace(id); f(); }), // the grid and the desk (54c-podloga.js)
    { sep: true },
    ...pulpitWMenu(sp, anchor), // a desk that goes from hand to hand (59e-pulpit.js)
    { label: t('Zapisz ten układ'), icon: 'save', hint: id === store.cur ? 'Ctrl+S' : null, desc: t('wracasz do niego, kiedy chcesz, albo robisz z niego nowy'), act: () => { const it = saveSpaceState(sp); jtoast(t('Zapisany układ „{0}” ({1}).', it.name, dshort(new Date(it.at))), { label: t('Pokaż'), act: () => wszystkiePulpity(it.id) }); } },
    { label: t('Przywróć…'), icon: 'reset', sub: b => openMenu(b, [
      { head: t('Przywróć „{0}” do…', spaceName(sp)) },
      sp.preset && PRESETS[sp.preset] ? { label: t('Ustawienia startowego „{0}”', t(PRESETS[sp.preset])), icon: PRESET_ICON[sp.preset], act: () => resetSpace(id) } : null,
      ...mine.slice(0, 10).map(x => ({ label: x.name, desc: t('zapisany {0}', dshort(new Date(x.at))), icon: 'archive', act: () => loadSavedInto(x.id, id) })),
      !mine.length && !(sp.preset && PRESETS[sp.preset]) ? { note: t('Nie ma do czego wracać: ten układ nie ma ustawienia startowego ani zapisów. Zapisz go (Ctrl+S), a będzie.') } : null,
      { sep: true }, { label: t('Wszystkie zapisane…'), icon: 'archive', act: () => openSettings('uklady') },
    ]) },
    // a copy keeps the way back to the start it came from (8 Dec; the owner, 18 Nov 21:34)
    { label: t('Powiel'), icon: 'copy', act: () => krokNowego(store.cur, () => powielPulpit(sp)) },
    id === store.cur ? { label: t('Zamknij puste okna'), desc: emptyWins().length ? tn(emptyWins().length, 'okno „Pusty”', 'okna „Pusty”', 'okien „Pusty”') : t('nie ma pustych'), icon: 'close', disabled: !emptyWins().length, act: () => closeEmpty() } : null,
    { label: t('Eksportuj ten układ…'), icon: 'download', act: () => openSettings('dane') },
    { sep: true },
    i > 0 ? { label: t('Przesuń w lewo'), icon: 'arrowL', act: () => moveSpace(id, -1) } : null,
    i < store.spaces.length - 1 ? { label: t('Przesuń w prawo'), icon: 'arrowR', act: () => moveSpace(id, 1) } : null,
    { sep: true },
    { label: t('Usuń układ (do kosza)'), icon: 'trash', danger: true, disabled: store.spaces.length < 2, act: () => zamknijPulpit(id) },
  ], at);
}
function moveSpace(id, d) {
  const i = store.spaces.findIndex(x => x.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= store.spaces.length) return;
  const bylo = store.spaces.map(s => s.id), [sp] = store.spaces.splice(i, 1);
  store.spaces.splice(j, 0, sp);
  renderTabs(); persist(); krokKolejnosci(bylo);
}
function resetSpace(id) {
  if (id !== store.cur) setSpace(id);
  const nl = presetLayout(space.preset);
  const before = clone(L);
  space.L = L = nl;
  pushUndo(t('przywrócenie układu startowego'), before);
  afterChange();
  jtoast(t('Przywrócony układ startowy.'), { label: t('Cofnij'), act: () => undo() });
}
function loadSavedInto(savedId, spaceId) {
  const x = store.saved.find(s0 => s0.id === savedId);
  if (!x) return;
  if (spaceId !== store.cur) setSpace(spaceId);
  const nl = layoutFromSaved(x.data);
  if (!nl) { jtoast(t('Tego zapisu nie da się odczytać.')); return; }
  const before = clone(L); glOdtworz(x.data);
  space.L = L = nl;
  pushUndo(t('wczytanie zapisu „{0}”', x.name), before);
  afterChange();
  jtoast(t('Wczytany zapis „{0}”.', x.name), { label: t('Cofnij'), act: () => undo() });
}
function openSaved(savedId) {
  const x = store.saved.find(s0 => s0.id === savedId);
  if (!x) return;
  if (x.kind === 'all') { restoreSavedAll(x); return; }
  return otworzWlasnyUklad(x.name, x.space, x.data);
}
/* A desk taken from an automatic backup can branch just like a saved one. Its children, notes and window views come from that same point in time. */
function ukladZKopii(sp, dane) {
  const d = { ...sp, notes: dane.notes, views: dane.views, wnetrza: Object.fromEntries(arr(dane.spaces).filter(q => q && q.id).map(q => [q.id, q])) };
  return otworzWlasnyUklad(sp.name, sp.id, d);
}
function otworzWlasnyUklad(name, sourceId, data) {
  const nl = layoutFromSaved(data, true);
  if (!nl) { jtoast(t('Tego zapisu nie da się odczytać.')); return; }
  const id = uid('u'); return krokNowego(store.cur, () => addSpace(name, glOsobno(nl, data, new Map(sourceId ? [[sourceId, id]] : [])), data.preset, null, data.purpose || '', false, id));
}
/* a new desk is a step like any other: Ctrl+Z takes it away and goes back to where he was. Untouched, it just goes; with anything of his on it, it waits in the trash. Until 25 Dec Ctrl+Z said „Nie ma czego cofnąć” */
const znakPulpitu = x => [x.name, x.purpose, pulpitOdcisk(x.L), obj(obj(obj(x.L.podloga).d).regula).tlo || 0, arr(x.L.closed).map(c => c.id)]; // whether his hand has been on a new desk
function krokNowego(skad, zrob) {
  const przed = new Set(Object.keys(store.notes)), sp = zrob(); if (!sp || !store.spaces.includes(sp)) return sp || null;
  const kartki = Object.keys(store.notes).filter(k => !przed.has(k)), tekst = new Map(kartki.map(k => [k, store.notes[k].text])); let wroci = null;
  const odcisk = l => JSON.stringify(l.map(znakPulpitu).concat([kartki.map(k => (store.notes[k] || {}).text === tekst.get(k))])), bylo = odcisk([sp, ...glTylkoTu(sp)]);
  krokWspolny(t('nowy pulpit „{0}”', spaceName(sp)), () => {
    const teraz = store.spaces.find(q => q.id === sp.id), l = teraz && [teraz, ...glTylkoTu(teraz)], tu = store.cur; wroci = null; if (!l || store.spaces.length < 2) return;
    if (odcisk(l) === bylo && store.spaces.length > l.length) { // nothing of his on it: it goes, and the copies of the pages with it
      const z = zdejmijPulpity(l); wroci = { z, kartki: Object.fromEntries(kartki.filter(k => store.notes[k]).map(k => [k, store.notes[k]])) }; for (const k of kartki) delete store.notes[k];
      if (z.some(q => q.sp.id === tu)) setSpace((store.spaces.find(s => s.id === skad) || store.spaces[0]).id);
    } else { wroci = deleteSpace(sp.id, true); if (tu === sp.id && store.spaces.some(s => s.id === skad)) setSpace(skad); }
    renderTabs(); persist();
  }, [skad, sp.id], { ponow: () => { if (!wroci) return; if (wroci.z) { Object.assign(store.notes, wroci.kartki); postawPulpity(wroci.z); setSpace(sp.id); } else restoreTrash(wroci.id, true); } });
  return sp;
}
function restoreSavedAll(x) {
  const before = makeBackup('przed wczytaniem zapisu');
  if (storageOK && !before) return noCopy();
  const d = clone(x.data);
  for (const [k, text] of Object.entries(obj(d.notes))) if (!store.notes[k]) store.notes[k] = { text: typeof text === 'string' ? text : text.text || '', upd: Date.now() };
  store.spaces = arr(d.spaces); store.cur = d.cur; if (R[d.sel]) store.sel = d.sel;
  Object.assign(store.views, obj(d.views));
  rebuildAll();
  jtoast(t('Wczytana cała Jaskinia z zapisu „{0}”.', x.name), before ? { label: t('Cofnij'), act: () => restoreBackup(before.id, true) } : null);
}
/* ---- a whole desk is his too: its name, its purpose, its place among the tabs and closing it are steps like any other, wherever he does it ----
   Until 25 Dec only „Wszystkie pulpity” knew them; done from the tabs, Ctrl+Z said „Nie ma czego cofnąć” (Grok Bot's hand, 25 Dec) */
function krokPulpitu(label, id, pole, na) {
  const sp = store.spaces.find(x => x.id === id); if (!sp || sp[pole] === na) return false;
  const bylo = sp[pole], wez = v => { const q = store.spaces.find(x => x.id === id); if (q) { q[pole] = v; renderTabs(); persist(); } }; wez(na); krokWspolny(label, () => wez(bylo), [id], { ponow: () => wez(na) }); return true;
}
function nazwijPulpit(id, nazwa) { const v = String(nazwa || '').trim().slice(0, 60), sp = store.spaces.find(x => x.id === id); return !!v && !!sp && v !== spaceName(sp) && krokPulpitu(t('nazwa pulpitu „{0}”', v), id, 'name', v); }
function krokKolejnosci(bylo) {
  const jest = store.spaces.map(s => s.id), wez = l => { const m = x => { const n = l.indexOf(x.id); return n < 0 ? l.length : n; }; store.spaces.sort((a, b) => m(a) - m(b)); renderTabs(); persist(); }; if (jest.join() === bylo.join()) return;
  krokWspolny(t('kolejność pulpitów'), () => wez(bylo), [], { ponow: () => wez(jest) });
}
function zamknijPulpit(id, mow = '') {
  const sp = store.spaces.find(x => x.id === id), bylem = store.cur; let tr = sp && deleteSpace(id, true); if (!tr) return null; const nazwa = spaceName(sp), ile = store.trash.filter(x => x.kind === 'space' && obj(x.data).z === id).length;
  const krok = krokWspolny(t('zamknięcie pulpitu „{0}”', nazwa), () => { const cur = store.cur; if (restoreTrash(tr.id, true) && bylem !== id && store.spaces.some(s => s.id === cur)) setSpace(cur); }, [], { ponow: () => { tr = deleteSpace(id, true) || tr; } });
  jtoast(mow || (ile ? t('Pulpit „{0}” leży w koszu, a z nim {1} z jego wnętrza.', nazwa, tn(ile, 'pulpit', 'pulpity', 'pulpitów')) : t('Pulpit „{0}” zamknięty: leży w koszu.', nazwa)), { label: t('Cofnij'), act: () => { krok.cofnij(); updateUndoUI(); } }); return tr;
}
function renameSpace(id) {
  const sp = store.spaces.find(x => x.id === id);
  const tab = tabsEl.querySelector(`[data-sp="${id}"]`);
  if (!sp) return;
  if (!tab || tab.hidden || phone) { promptPop(phone ? spaceBtn : tabsW.querySelector('.jk-tall'), t('Nazwa układu'), sp.name, v => nazwijPulpit(id, v)); return; }
  closeMenus();
  const inp = h('input', { class: 'jk-tab-in', value: spaceName(sp), 'aria-label': t('Nazwa układu'), maxlength: 60 });
  let done = false;
  const end = ok => {
    if (done) return; done = true;
    const v = inp.value.trim();
    if (!ok || !nazwijPulpit(id, v)) renderTabs();
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } });
  inp.addEventListener('blur', () => end(true));
  tab.replaceWith(inp);
  inp.focus(); inp.select();
}
/* a small form in a pop-up: one line of text */
function promptPop(anchor, label, value, onOk, multi, at) {
  let close = null;
  const inp = h(multi ? 'textarea' : 'input', { class: 'jk-in', value: value || '', 'aria-label': label, maxlength: multi ? 400 : 60, rows: multi ? 3 : null });
  if (multi) inp.value = value || '';
  const ok = () => { close(); onOk(inp.value.trim()); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (!multi || e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  const el = h('div', { class: 'jk-menu jk-confirm', role: 'dialog', 'aria-label': label }, h('label', { class: 'jk-lab', text: label }), inp,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: t('Zapisz'), onclick: ok }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() })));
  close = showPopover(el, anchor, at);
  inp.focus(); inp.select?.();
}
function purposeSpace(id, anchor) {
  const sp = store.spaces.find(x => x.id === id);
  if (!sp) return;
  promptPop(anchor && anchor.isConnected ? anchor : (tabsEl.querySelector(`[data-sp="${id}"]:not([hidden])`) || (phone ? spaceBtn : tabsW.querySelector('.jk-tall'))), t('Po co ten układ? (jedno zdanie dla siebie)'), sp.purpose || '', v => krokPulpitu(t('po co ten pulpit: „{0}”', spaceName(sp)), id, 'purpose', v), true);
}
/* desks out of the tabs, with their windows and their steps; what comes back is all it takes to put them there again */
function zdejmijPulpity(l) {
  const z = l.map(sp => ({ sp, idx: store.spaces.indexOf(sp), views: viewsOf(sp.L) }));
  for (const { sp } of z) { store.spaces.splice(store.spaces.indexOf(sp), 1); for (const [wid, rt] of [...RT]) if (rt.space === sp.id) dropWin(wid); delete hist[sp.id]; } return z;
}
function postawPulpity(z) {
  for (const { sp, idx, views } of [...z].sort((a, b) => (a.idx ?? 1e9) - (b.idx ?? 1e9))) {
    const used = allWinIds(); if (Object.keys(sp.L.wins).some(id => used.has(id))) sp.L = remapLayout(sp.L, new Set(), views); else Object.assign(store.views, obj(views));
    if (store.spaces.some(x => x.id === sp.id)) sp.id = uid('u');
    store.spaces.splice(clamp(idx ?? store.spaces.length, 0, store.spaces.length), 0, sp);
  }
}
/* the desks that lie only in this one go to the trash with it, each as a thing of its own (z: whose it was), so an older page finds them there too */
function deleteSpace(id, cicho = false) { // cicho: whoever asks says it himself and keeps the step (zamknijPulpit, krokNowego)
  const i = store.spaces.findIndex(x => x.id === id), sp = store.spaces[i];
  if (i < 0 || store.spaces.length < 2) return null;
  const w = glTylkoTu(sp), wewn = store.spaces.length - w.length > 1 ? w : [], tu = store.cur, z = zdejmijPulpity([sp, ...wewn]);
  const [tr] = [...z].reverse().map(q => toTrash('space', q.sp.name, { sp: q.sp, idx: q.idx, views: q.views, ...(q.sp !== sp ? { z: sp.id } : {}) })).slice(-1);
  if (z.some(q => q.sp.id === tu)) setSpace(store.spaces[clamp(i - 1, 0, store.spaces.length - 1)].id); else { renderTabs(); persist(); }
  if (!cicho) jtoast(wewn.length ? t('Układ „{0}” jest w koszu, a z nim {1} z jego wnętrza.', spaceName(sp), tn(wewn.length, 'pulpit', 'pulpity', 'pulpitów')) : t('Układ „{0}” jest w koszu.', spaceName(sp)), { label: t('Przywróć'), act: () => restoreTrash(tr.id) });
  return tr;
}
function restoreTrash(trId, cicho = false) {
  const i = store.trash.findIndex(x => x.id === trId);
  if (i < 0) return false;
  const it = store.trash[i];
  if (it.kind === 'space') {
    const razem = [it, ...store.trash.filter(x => x.kind === 'space' && x !== it && obj(x.data).z === it.data.sp.id)], z = razem.map(x => clone(x.data)), zewn = z[0].sp;
    store.trash = store.trash.filter(x => !razem.includes(x)); postawPulpity(z);
    setSpace(zewn.id);
    if (!cicho) jtoast(t('Przywrócony układ „{0}”.', spaceName(zewn)));
  } else if (it.kind === 'saved') {
    store.saved.unshift(it.data);
    store.trash.splice(i, 1);
    persist();
    jtoast(t('Przywrócony zapis „{0}”.', it.name));
  } else if (it.kind === 'wallnote') {
    const host = store.spaces.find(sp => sp.L.wins[it.data.win]);
    store.trash.splice(i, 1);
    if (!host) { persist(); jtoast(t('Ściany tej notatki już nie ma. Jej tekst czeka w koszu jako notatka bez okna.')); return true; }
    if (host.id !== store.cur) setSpace(host.id);
    commit(t('przywrócenie notatki na ścianie'), () => { const ws = L.wins[it.data.win].st; ws.notes = arr(ws.notes); ws.notes.push(it.data.note); });
  } else return false;
  persist();
  return true;
}
function forgetTrash(trId) {
  const i = store.trash.findIndex(x => x.id === trId);
  if (i < 0) return;
  if (storageOK && !makeBackup('przed usunięciem na zawsze', [store.trash[i]])) { jtoast(t('Nie udało się zrobić kopii przed usunięciem, więc nic nie usunąłem. Pamięć przeglądarki jest pełna: wyeksportuj Jaskinię albo usuń stare kopie.')); return; }
  const [it] = store.trash.splice(i, 1);
  if (it.kind === 'wallnote' && it.data?.note?.id && !notesReferenced().has(it.data.note.id)) delete store.notes[it.data.note.id];
  persist();
}
function forgetNote(noteId) {
  if (notesReferenced().has(noteId)) return;
  if (storageOK && !makeBackup('przed usunięciem notatki na zawsze')) { jtoast(t('Nie udało się zrobić kopii przed usunięciem, więc nic nie usunąłem. Pamięć przeglądarki jest pełna: wyeksportuj Jaskinię albo usuń stare kopie.')); return; }
  delete store.notes[noteId];
  persist();
}
let tabJustMoved = false;
function tabDown(e, id, tab) {
  if (e.button !== 0 || e.pointerType === 'touch') return; // a finger scrolls the tabs; reordering is in the tab's menu
  const sx = e.clientX;
  let started = false;
  const move = ev => {
    const dx = ev.clientX - sx;
    if (!started) { if (Math.abs(dx) < 8) return; started = true; tab.classList.add('moving'); try { tab.setPointerCapture(e.pointerId); } catch { /* fine */ } }
    tab.style.transform = `translateX(${dx}px)`;
  };
  const up = ev => {
    document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up);
    if (!started) return;
    tabJustMoved = true;
    setTimeout(() => { tabJustMoved = false; }, 0);
    tab.classList.remove('moving'); tab.style.transform = '';
    const tabs = [...tabsEl.querySelectorAll('.jk-tab:not([hidden])')].filter(x => x !== tab); // the ones under „Więcej” keep their places
    const przed = tabs.find(x => { const b = x.getBoundingClientRect(); return ev.clientX < b.left + b.width / 2; }), po = tabs[tabs.length - 1];
    const from = store.spaces.findIndex(x => x.id === id), bylo = store.spaces.map(s => s.id);
    const [sp] = store.spaces.splice(from, 1), gdzie = x => store.spaces.findIndex(s => s.id === x.dataset.sp);
    store.spaces.splice(przed ? gdzie(przed) : po ? gdzie(po) + 1 : from, 0, sp);
    renderTabs(); persist(); krokKolejnosci(bylo);
  };
  document.addEventListener('pointermove', move); document.addEventListener('pointerup', up);
}

/* ---------- what the store wants Jozz to know ---------- */
function renderStatus() {
  const items = [];
  if (!storageOK) items.push({ cls: 'bad', label: t('Bez zapisu'), text: t('Ta przeglądarka nie pozwala tej stronie zapisywać. Zmiany znikną po zamknięciu karty. Eksportuj Jaskinię (Menu → Eksport), żeby je zachować.') });
  else if (saveProblem) items.push({ cls: 'bad', label: t('Zapis nie działa'), text: t('Pamięć przeglądarki dla tej strony jest pełna. Usunąłem najstarsze kopie automatyczne, ale to nie wystarczyło. Opróżnij kosz albo wyeksportuj Jaskinię.') });
  fill(statusEl, items.map(it => h('button', { class: 'jk-stat ' + it.cls, type: 'button', onclick: e => { const el = h('div', { class: 'jk-menu jk-helpbox', role: 'dialog' }, h('h3', { text: it.label }), h('p', { text: it.text })); showPopover(el, e.currentTarget); } }, icon('warn', 14), h('span', { text: it.label }))));
}
function showNotices() {
  if (!notices.length) return;
  const lines = notices.map(n => ({
    migrated: t('Jaskinia przeniosła Twoje układy i notatki do nowej wersji. Stary zapis został nietknięty.'),
    restored: t('Zapis Jaskini był uszkodzony. Wczytałem kopię z {0}; surowe dane leżą w schowku ratunkowym (Ustawienia → Kopie).', dshort(new Date(n.at || 0))),
    lost: t('Zapisu Jaskini nie dało się odczytać i nie było kopii. Surowe dane leżą w schowku ratunkowym (Ustawienia → Kopie).'),
    broken: t('Układ „{0}” był uszkodzony: odłożyłem go do kosza, reszta działa.', n.name),
    presets: t('Żaden zapisany układ nie dał się odczytać, więc są układy startowe. Stare dane są w koszu.'),
  }[n.kind])).filter(Boolean);
  const quiet = notices.every(n => n.kind === 'migrated');
  const el = h('div', { class: 'jk-banner' + (quiet ? '' : ' warn'), role: 'status' },
    icon(quiet ? 'info' : 'warn', 16), h('div', null, lines.map(x => h('p', { text: x }))),
    !quiet ? h('button', { class: 'btn mini', type: 'button', text: t('Pokaż'), onclick: () => { el.remove(); openSettings('kopie'); } }) : null,
    ibtn('close', t('Zamknij'), () => el.remove()));
  stage.append(el);
  if (quiet) setTimeout(() => el.remove(), 9000);
  notices.length = 0;
}

/* ---------- keys ---------- */
/* a game holding the keyboard says so on its window's bar, with the way back (a blind hand, 16 Dec: with the focus in a
   game Ctrl+Space and Esc did nothing; they cannot, the game's frame gets every key before the Jaskinia sees it) */
// A tool of the house (przyrzad with gosc) gives Ctrl+Space and, over a work looked at, Esc back by itself (worker/klocki-goscia.mjs).
function klawiszeGry() {
  const a = document.activeElement, w = a?.tagName === 'IFRAME' ? a.closest('.win') : null, id = w?.dataset.id;
  for (const x of allIds()) { const ty = L.wins[x]?.type; RT.get(x)?.el.classList.toggle('gra-ma-klawisze', x === id && (ty === 'gra' || (ty === 'przyrzad' && !LIVE.get(x)?.gosc))); }
  // no note on the screen for it any more: the keys follow the hand, and a note over the content the first time the hand
  // crossed a game covered what was there (a blind hand, 16 Dec: „zostaje na ekranie i zasłania treść”); the chip says it
}
/* The keyboard goes where the hand is, for a game too, as every key in the Jaskinia goes to the window under the pointer
   (Blender; his 15 Dec 23:28 on N and T). His words, 13 Nov: „potrzebny jest focus, gdy klikne na ui jvweb to juz działa
   normalnie”. A game that blocks its own mousedown (JV Web does: Chrome 158, its canvas) never takes the keyboard from a
   click inside it, and a click inside a frame from another site never reaches this page; but the hand coming over the
   frame does (pointerenter on the frame, tried with two sites, 16 Dec). So the game takes the keyboard when the hand comes
   over it, and its first click and the wheel reach it. The first way (#258) laid a pane over a game without the keys:
   its click gave the keys but never reached the game, so the first press of the game's own button („Smooth”) was lost
   and the wheel did nothing before a click (blind hands G and I, 16 Dec: „dokładnie jego «gdy kliknę na UI jvweb to już
   działa normalnie»”). The keys come back to the Jaskinia when the hand goes onto the game's own bar at once (there
   Ctrl+Space and Esc work again), and anywhere else after a moment, so a hand slipping over the game's edge while W is
   held does not stop the car. Only the hand coming over the game gives it the keys, never a key pressed with the hand
   resting there (second line, 16 Dec: a hand working with Tab elsewhere lost its keyboard into a game). A field being
   written in keeps its keys, as in Blender: then the pane lies over the game, and its click gives the game the keys. */
const piszeWPolu = () => { const a = document.activeElement; return !!a && (/^(input|textarea|select)$/i.test(a.tagName) || a.isContentEditable); };
/* Asked again while it has them, a frame would lose them for a blink (the browser moves the focus to this page and back), and a gesture under way in it, such as the middle button, would end */
function dajGrzeKlawisze(fr) { ramkaNajechana = Date.now(); try { if (document.activeElement !== fr) fr.focus(); fr.contentWindow?.focus(); } catch { /* a click inside the game still gives it the keys */ } }
/* until the game draws its first picture its window shows the still of that game, not an empty dark box (his recording, 24 Dec: three and a half seconds of
   nothing after „Zagraj”). It goes when the page has loaded, or at once under the hand's press, so it never stands between him and the game. */
function ramkaObraz(wr, frame, r) {
  const k = r && B.kadrGry && B.kadrGry(r); if (!k) return;
  const el = h('div', { class: 'jk-czeka-gra', 'aria-hidden': 'true' }, k, h('span', { text: r.short })), zejdz = () => { el.classList.add('idzie'); setTimeout(() => el.remove(), 420); };
  wr.append(el); frame.addEventListener('load', () => { if (frame.src && frame.src !== 'about:blank') setTimeout(zejdz, 700); }); setTimeout(zejdz, 12000);
}
function ramkaZTarcza(frame, r = null) {
  const tz = h('div', { class: 'jk-tarcza' }), wr = h('div', { class: 'jk-ramka' }, frame, tz); ramkaObraz(wr, frame, r);
  const okno = () => wr.closest('.win');
  frame.addEventListener('pointerenter', e => {
    wr.dataset.nad = '1';
    if (e.pointerType === 'touch' || reka58 || drag || root.classList.contains('dragging')) return; // a finger has no keys
    const w = okno(), id = w?.dataset.id;
    if (!id || !L.wins[id]) return;
    if (document.activeElement === frame) { if (panelMaKlawisze && czyjBok(panelMaKlawisze) === id) { panelMaKlawisze = null; dajGrzeKlawisze(frame); } return; } // he wrote a number in the panel beside: the keys are there, while this page still names the game
    if (piszeWPolu()) { w.classList.add('gra-czeka'); return; }
    if (przykryte(id) && !LIVE.get(id)?.hello) { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } return; } // przykryta: klik ma ją wyciągnąć, a tego nie słychać, gdy ramka już ma fokus
    focusWin(id, true);
    dajGrzeKlawisze(frame);
  });
  frame.addEventListener('pointerleave', () => { wr.dataset.nad = ''; });
  // a field was being written in: the pane's click gives the keys to the game (that one click does not reach it)
  tz.addEventListener('pointerdown', e => {
    e.preventDefault(); // the press itself would take the keyboard back to the page
    const w = okno(), id = w?.dataset.id;
    w?.classList.remove('gra-czeka');
    if (!id || !L.wins[id]) return;
    try { document.activeElement?.blur?.(); } catch { /* nothing to let go */ }
    focusWin(id, true);
    dajGrzeKlawisze(frame);
  });
  tz.addEventListener('pointerleave', () => okno()?.classList.remove('gra-czeka'));
  tz.addEventListener('contextmenu', e => e.preventDefault()); // a right press wakes the game too, without the page's menu
  // a game drawn anew (another project, a new layout) is a new frame: read again who has the keys once it stands
  setTimeout(klawiszeGry, 0);
  frame.addEventListener('load', () => setTimeout(klawiszeGry, 0));
  return wr;
}
/* the keys come back from a game the hand has left. The rest of the game's own window (the bar under the game, its edges)
   is still the game's: a hand slipping there while W is held keeps driving (a blind hand, 16 Dec: a slip onto the bar under
   the game took the keys, the game let go of its throttle). A border between windows is a slip too, if a short one. The
   game's title bar, another window, the tabs and the menus take the keys back at once (the same hand: a key pressed just
   after the hand came onto another window still went to the game while the keys waited 150 ms) */
let oddajGryT = 0;
function oddajKlawiszeGry(e) {
  const a = document.activeElement, tg = e.target;
  if (a?.tagName !== 'IFRAME' || e.pointerType === 'touch') return;
  const wr = a.closest('.jk-ramka');
  if (!wr || wr.contains(tg)) return;
  const okno = wr.closest('.win');
  clearTimeout(oddajGryT);
  if (okno?.contains(tg) && !tg.closest?.('.whead')) return;
  const nad = tg.closest?.('.win')?.dataset.id; if (nad && okno && czyjBok(nad) === okno.dataset.id) return; // over the panel of this very game: he drives on and pulls a slider with the other hand (50b-przy-oknie.js)
  const oddaj = () => { if (document.activeElement === a && wr.dataset.nad !== '1') { try { a.blur(); } catch { /* gone */ } window.focus(); } };
  if (tg.closest?.('.jk-div, .fring')) oddajGryT = setTimeout(oddaj, 300);
  else oddaj();
}
function bindKeys() {
  // read a moment later: while focus moves between the page and a frame, the page still names the old place
  const poKlawiszeGry = () => setTimeout(klawiszeGry, 0);
  addEventListener('blur', poKlawiszeGry);
  addEventListener('focus', poKlawiszeGry);
  document.addEventListener('focusin', poKlawiszeGry);
  document.addEventListener('pointerdown', poKlawiszeGry, true);
  document.addEventListener('pointerover', oddajKlawiszeGry, true);
  const gdzieReka = e => { pointer.x = e.clientX; pointer.y = e.clientY; };
  document.addEventListener('pointermove', gdzieReka, { passive: true });
  document.addEventListener('pointerover', gdzieReka, { passive: true, capture: true }); // inside a frame the page hears no moves, only that the hand came onto it: without this a key pressed there went to the window it came from (a hand, 23 Dec)
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') B.untip(); }, { passive: true, capture: true });
  /* a key goes to the window under the hand, as in Blender (his 15 Dec 23:28 on N and T: „w róznych oknach mogą byc to
     ruzne panele”; a blind hand, 16 Dec: N with the pointer over the Puls opened the panel of the Mapa clicked before):
     pressed over another window than the focused one, it first makes that window the focused one. The keyboard's place
     in the page stays; never while writing, with a menu open or a gesture going, nor for Tab, Escape or a shortcut. */
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Escape' || openPop || drag) return;
    const tg = e.target;
    if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable) return;
    const w = document.elementFromPoint(pointer.x, pointer.y)?.closest('.win'), id = w?.dataset.id;
    // never into a game's frame: a key over a game only marks its window (second line, 16 Dec: the keyboard of a hand
    // working with Tab elsewhere went into the game and stayed there); the game takes the keys from a click, as before
    if (id && id !== L.focus && L.wins[id] && RT.get(id)?.el === w) focusWin(id, true);
  }, true);
  document.addEventListener('keydown', e => {
    const tg = e.target, typing = /^(input|textarea|select)$/i.test(tg.tagName || '') || tg.isContentEditable;
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') {
      if (drag) { e.preventDefault(); drag.cancel(); return; }
      if (openPop) return;
      if (L.max && !typing) { e.preventDefault(); toggleMax(L.max); return; }
      // the settings he called over his work go away as any such window does (24 Dec 2026); docked in the layout they are a window like the others and stay
      const u = L.focus && L.wins[L.focus]?.type === 'ustawienia' && L.floats.some(f => f.id === L.focus) ? L.focus : null;
      if (u && !typing) { e.preventDefault(); ustawieniaSkrot = null; commit(t('zamknięcie okna {0}', tname(u)), () => (closeWin(L, u) ? undefined : false)); }
      return;
    }
    if (mod && (e.code === 'Space' || e.key === ' ')) {
      e.preventDefault();
      if (L.max) { toggleMax(L.max); return; }
      // the window under the hand, also below an open menu or a tip (a blind hand, 16 Dec: with a menu open over the game,
      // Ctrl+Space took the window the menu came from)
      const under = (document.elementsFromPoint?.(pointer.x, pointer.y) || [document.elementFromPoint(pointer.x, pointer.y)]).map(x => x?.closest?.('.win')).find(Boolean)?.dataset.id;
      const id = (under && L.wins[under]) ? under : (L.focus && L.wins[L.focus]) ? L.focus : leafIds(L.tree)[0];
      toggleMax(id);
      return;
    }
    if (mod && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); saveCurrent(); return; }
    if (mod && e.key === ',') { e.preventDefault(); ustawieniaKlawisz(); return; }
    if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); skoczTu(); return; }
    if (mod && e.key === '.') { e.preventDefault(); if (!zaznKlawisz()) slowoTeraz(); return; } // a passage selected in a window rides along (58b-zaznacz.js)
    if (typing) return;
    const k = e.key.toLowerCase();
    if (mod && !e.altKey && k === 'z') { e.preventDefault(); if (zywaKlawisz(e.shiftKey)) return; if (e.shiftKey) redo(); else cofnijKlawiszem(); return; } // a step in the work under the hand first, when it is the newer one (52f-zywa-praca.js)
    if (mod && !e.altKey && k === 'y') { e.preventDefault(); if (!zywaKlawisz(true)) redo(); return; }
    if (e.key === 'F2' && L.focus && L.wins[L.focus]) { e.preventDefault(); renameWin(L.focus); }
  });
}

/* a game opens inside a window only where frames are possible (a downloaded file, Jozz's own server) and he wants it there.
   Until 16 Dec 2026 the phone opened a new tab by default (v6's choice, where the game got the whole screen). Changed
   because of his words: the phone version "ma być fundamentalnie i architekturalnie jak najbardziej zdolna osiagnąć
   większość tego co desktopowa" (13 Oct), and the phone scene he called the smallest of what he needs (2 Nov) plays an
   old experiment without leaving Jaskinia; a blind hand on the phone (16 Dec) read the new tab as being thrown out of
   Jaskinia. So "Samo" (the stored 'auto') and "W oknie" are one choice now; "W nowej karcie" stays for whole-screen play. */
function gamesInWindow() { return !!B.HOSTED && prefs.games !== 'karta'; }

/* ---------- start ---------- */
const hintText = () => [h('b', { text: t('Ten ekran układasz Ty. ') }), phone ? t('Na dole są okna tego układu, u góry Twoje układy. Nazwa okna zmienia, co pokazuje.') : t('Przeciągaj szczeliny między oknami, przenoś okna za pasek, dziel je, zamykaj i zmieniaj, co pokazują (klik w nazwę okna).')];
/* On a desk it lies inside the stage, over the tiled windows and under the floating ones (the stage is one layer of its own, so from outside it could only be over all of
   them); on a phone it is a band of the column, above the dock */
function hintMiejsce() { const dom = phone ? root : stage; if (hintEl && hintEl.parentElement !== dom) dom.append(hintEl); }
/* The first hint never covers what it explains (10 Dec: 620×79 px over the bottom left of every layout, over a card at
   90% too): it hides under a window on the whole screen (CSS, .has-max), is compact on a phone, and goes by itself after
   the first real arranging (a gap or a window moved), since the hand has learnt it. Its words stay in „Jak to działa”. */
let hintEl = null, hintZegar = 0;
function hintDone() { if (!hintEl) return; clearInterval(hintZegar); hintEl.remove(); hintEl = null; lsSet('jaskinia:hint', '1'); }
function firstHint() {
  if (lsGet('jaskinia:hint') === '1' || hintEl || /^#(gra|rzecz)~/i.test(location.hash) && (zLinku || miejsceJa === null)) return; // he came to one thing; how the screen is arranged is said when he goes deeper
  const el = h('div', { class: 'jk-hint', role: 'status' },
    h('p', null, ...hintText()),
    h('button', { class: 'btn mini', type: 'button', text: t('Pokaż wszystkie ruchy'), onclick: e => openHelp(e.currentTarget) }),
    ibtn('close', t('Zamknij wskazówkę'), () => hintDone()));
  hintEl = el;
  hintMiejsce();
  // said once (a blind hand, 24 Dec: it stood on every layout until ✕): marked as soon as it is on the screen, and after 20 s of being seen it leaves by itself
  lsSet('jaskinia:hint', '1');
  let widziana = 0;
  hintZegar = setInterval(() => { if (document.visibilityState === 'visible' && el.checkVisibility() && ++widziana >= 20) hintDone(); }, 1000);
}
function boot() {
  ustPrzed(); applyLook(); // 46b-ustawienia.js
  buildChrome();
  const zapisane = lsGet(KEY);
  store = loadStore();
  cofanieWczytaj(zapisane);
  onForeign = takeForeign;
  if (dirty) persistNow(); // a first start or a repaired state is written at once: a second tab opened next reads the same windows
  addEventListener('storage', e => { // another tab of this Jaskinia (or another page at this address) wrote
    if (e.storageArea !== localStorage) return;
    if (e.key === null || (e.key === KEY && e.newValue == null)) { // the state was wiped from outside: this tab still holds it
      dirty = true; persistNow();
      logEv(t('pamięć wyczyszczona z zewnątrz, Jaskinia zapisana z powrotem'));
      jtoast(t('Inna strona pod tym adresem wyczyściła pamięć przeglądarki. Zapisałem Jaskinię z powrotem z tej karty.'), null, 9000);
      return;
    }
    if (e.key === KEY && e.newValue !== lastText) gdyRekaWolna(() => takeForeign(e.newValue));
    if (e.key === KEY_V2) handleLegacy(); // an older build in another tab
  });
  logEv(t('start: Jaskinia {0}, {1}, okno {2}', VER, t(PLACE_NAME[PLACE]), `${innerWidth}×${innerHeight}`), { v: VER, place: PLACE });
  space = store.spaces.find(sp => sp.id === store.cur) || store.spaces[0];
  L = space.L;
  updateSelStyle(); renderSelBox(); renderTabs(); updateUndoUI();
  if (document.fonts) document.fonts.ready.then(() => selZwin()); // the display face changes the names' widths once it loads
  if (typeof ResizeObserver === 'function') { const obok = new ResizeObserver(() => selZwin()); for (const x of selBox.parentElement.children) if (x !== selBox) obok.observe(x); } // a neighbour in the bar came or grew (a word to him, a request): the chip gives way again (24 Dec: „ReflexBr” beside the number)
  bindKeys(); nowszaStart();
  onSaveProblem = () => renderStatus();
  renderStatus();
  setTimeout(() => readGuests(), 1500); // the tools agents put in the Miejsce, ready for the window menus (52-przyrzady.js)
  domStanPrzyszedl.then(() => nowyUklad(space)); // the first tab too
  drzwiStart = askDoor(); drzwiStart.then(ja => { if (ja) { const nowa = B.obcy(); B.UI.wlasciciel = true; if (nowa) for (const x of allIds()) if (!typeOf(L.wins[x]).live) refreshWin(x); } czekaStart(); wejsciaStart(); doCiebieStart(); coNowegoStart(); if (ja) for (const d of document.querySelectorAll('.snote-g[data-obcy]')) d.replaceWith(...[...d.children].slice(1)); if (!ja) domStanJuz(); if (!ja) { drogaDoGier(); if (zLinku) for (const x of allIds()) updateHead(x); } if (ja) { domStanStart(); askRozmowa(true); for (const ta of document.querySelectorAll('.jk-notes')) ta.placeholder = notesHint(); } }); // is this browser his, through the owner's door? then a note also goes to the Miejsce, the state lives in the house, and the agents' answers come back under his remarks (55-feedback.js)
  /* a drag that starts on what cannot be selected (a plot of the map, a card, a window's bar) selects nothing in the window it passes over either: the browser would mark
     the neighbour's text from there (a blind hand, 24 Dec, from the map over the Kataster) */
  stage.addEventListener('pointerdown', e => {
    if (e.button || e.pointerType === 'touch' || !(e.target instanceof Element) || e.target.closest('input, textarea, select, [contenteditable]') || getComputedStyle(e.target).userSelect !== 'none') return;
    root.classList.add('bez-zazn'); const koniec = () => { root.classList.remove('bez-zazn'); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true); removeEventListener('blur', koniec); };
    addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true); addEventListener('blur', koniec);
  }, true);
  stage.addEventListener('click', e => { // links inside windows go to that thing in Jaskinia instead of navigating away
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    if (!route(a.getAttribute('href'), true)) logEv(t('link bez celu: {0}', a.getAttribute('href')));
  });
  B.HOOK.go = hash => route(hash, true); // the Library's own links and clicks inside windows
  // a thing carried out of a window of its own (the Przestrzeń's tiles): from = that window's id (section.win[data-id])
  B.HOOK.nadOknem = (name, x, y, from) => rekaNadObcym(name, x, y, from);
  B.HOOK.upusc = (name, x, y, from) => rekaPuscObcy(name, x, y, from);
  B.HOOK.refresh = () => { for (const id of allIds()) { const rt = RT.get(id); if (rt && !typeOf(L.wins[id]).live) rt.key = null; refreshWin(id); } }; // a theme change never restarts a running lab
  ustStart(); // what he has set may differ from what this browser remembers, so it is taken in only when every window can be drawn anew
  /* "Zagraj" (the owner's note, 18 Oct): the plain click changes the game in the game window he is using, so he can try
     many games quickly; Shift+Zagraj opens the game in a new window beside the last one (v6's way, M1, for playing two
     at once). Ctrl+click stays the browser's new tab. Other game windows that follow the selection are pinned to what
     they show before the selection moves, so only the chosen window changes. The game then gets the keyboard. */
  /* Versions (N5, 11 Dec): o.wersja is the commit of a playable version (r.wersje, worker/wersje.mjs). It rides in the game
     window's own state (st.wersja); o.wersja null is the project's main page. A plain "Zagraj" names none and plays the newest
     (22 Dec, 40-types.js: wersjaOkna). Shift opens it beside the one that plays: a pair to compare. */
  B.HOOK.play = (r, o = {}) => {
    const prev = store.sel, inWin = gamesInWindow();
    const ver = o.wersja === null ? null : B.versionsOf(r).find(v => v.commit === o.wersja) || B.verDomyslna(r);
    const wybor = o.wersja === null ? { wersja: 'glowna' } : o.wersja && ver ? { wersja: ver.commit } : {}; // what he picked by name; a plain „Zagraj” picks nothing
    const setVer = id => { const st = L.wins[id].st = L.wins[id].st || {}; delete st.wersja; Object.assign(st, wybor); };
    const settle = id => { if (!wybor.wersja) graDomyslnie.set(graKlucz(id, r), ver ? ver.commit : null); };
    const what = !wybor.wersja ? r.short : r.short + ' · ' + (ver ? B.verLabel(ver) : t('strona główna projektu'));
    const games = inWin ? allIds().filter(id => L.wins[id].type === 'gra') : [];
    const pinOthers = keep => { const following = games.filter(id => id !== keep && !L.wins[id].pin); if (following.length && prev && prev !== r.name && R[prev]) for (const id of following) L.wins[id].pin = prev; };
    logEv(t('zagraj: {0} ({1})', what, !inWin ? t('w nowej karcie') : o.beside ? t('w nowym oknie obok') : t('w oknie gry')));
    if (!inWin || B.tylkoWKarcie(r)) {
      // the link opens the game in a new tab (some games work only there: data/wejscia.json). Jaskinia says so when it is
      // the game's need and not his setting: a blind hand (16 Dec) pressed MultiWorld's „Zagraj” and Jaskinia stayed silent.
      if (inWin && B.tylkoWKarcie(r)) jtoast(t('{0} gra tylko w osobnej karcie, więc otwiera się obok Jaskini.', r.short));
      select(r.name); return false;
    }
    const shows = id => (L.wins[id].pin || store.sel) === r.name;
    const flash = id => { RT.get(id)?.el.classList.add('flash'); setTimeout(() => RT.get(id)?.el.classList.remove('flash'), 700); };
    const bring = id => { focusWin(id); if (phone) phoneSwitch(id); else if (isFloat(id)) { raiseFloat(id); apply(); } else if (L.max && L.max !== id) toggleMax(id); flash(id); focusGame(id); };
    const same = o.into ? null : games.find(id => shows(id) && wersjaOkna(id) === (ver ? ver.commit : null));
    if (same && !o.beside) { select(r.name); bring(same); return true; }
    if (!o.beside && games.length) {
      // o.into: the game window a thing was let go over (dropThing)
      const target = games.includes(o.into) ? o.into : games.includes(L.focus) ? L.focus : games.includes(lastGameWin) ? lastGameWin : games[games.length - 1];
      // another version of the project this window already shows leaves the window's pin as it was
      settle(target);
      commit(t('gra w oknie: {0}', what), () => { pinOthers(target); if (!shows(target)) L.wins[target].pin = r.name; setVer(target); });
      select(r.name);
      bring(target);
      return true;
    }
    // from a list that has the room: the game stands beside it, large, and the list becomes its column (KOLUMNY). It lay over the list until 24 Dec, and he carried it there himself every time
    const lista = !games.length && !phone && !L.max && !wybor.wersja && !o.beside ? [o.zOkna, L.focus].find(id => id && ['zagraj', 'spis'].includes(L.wins[id]?.type) && !isFloat(id) && (rects.wins[id]?.w || 0) >= 900 && rects.wins[id].h >= 400) : null;
    if (lista) {
      const nid = newWinId(); if (commit(t('gra obok listy: {0}', what), () => { L.wins[nid] = { type: 'gra', z: 1, pin: r.name, st: {} }; if (!naSlad(L, nid, stage.clientWidth, stage.clientHeight)) winBeside(lista, nid, 'right', 0.5); /* where the last game stood, exactly as wide; only then the column */ })) { select(r.name); focusWin(nid); focusGame(nid); return true; }
    }
    if (!games.length) {
      // a version picked from a card's row: the game stands beside that window, not over it, so the row stays in reach (scene N5, 11 Dec)
      const id = (select(r.name), openWinOfType('gra', { pin: r.name, fresh: true, w: 0.72, h: 0.86, ...(wybor.wersja ? { ...obokOkna(o.zOkna || L.focus), st: wybor } : {}) }));
      focusGame(id); return true;
    }
    // Shift: a new window beside the last game window (tiled, so nothing covers anything)
    const last = games.includes(lastGameWin) ? lastGameWin : games[games.length - 1];
    const nid = newWinId(), rr = rects.wins[last];
    if (commit(t('gra obok: {0}', what), () => { pinOthers(null); L.wins[nid] = { type: 'gra', z: 1, pin: r.name, st: { ...wybor } }; winBeside(last, nid, rr && rr.h > rr.w * 1.1 ? 'bottom' : 'right', 0.5); })) { select(r.name); focusWin(nid); if (phone) phoneSwitch(nid); focusGame(nid); }
    return true;
  };
  new ResizeObserver(() => apply()).observe(stage);
  addEventListener('pagehide', () => { persistNow(); cofanieZapisz(); pasekZapisz(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { persistNow(); cofanieZapisz(); } });
  apply();
  for (const id of allIds()) refreshWin(id);
  maybeAutoBackup();
  showNotices();
  firstHint();
  routeStart();
  handleLegacy(); // what older builds wrote while this one was closed
  window.__JASK = { jtoast, get L() { return L; }, get store() { return store; }, get phone() { return phone; }, get miejsceJa() { return miejsceJa; }, askDoor, RT, WALLS, apply, select, commit, undo, redo, setSpace, layoutRects, leafIds, rects: () => rects, pulpityCzytaj, prefs, openSettings, readBackups, persistNow, nowszaPytaj, get log() { return jlog; }, get uwagi() { return uwagi; }, packageData, packageText, deleteSpace, openWinOfType, closeW, restoreClosed, forgetClosed, floatWin, restoreTrash, forgetTrash, restoreBackup, resetAll, setPref, readGuests, signalsBeside, uwagaPop, noteSet, noteNew, persist, route, matImport, matSweep, matApplySettings, matPatch, handleLegacy, get dirty() { return dirty; }, get lastText() { return lastText; }, TYPES, praceLista, get narzedzia() { return arr(guests.list); },
    live: () => [...LIVE.values()].map(e => ({ id: e.id, url: e.url, gosc: e.gosc, hello: e.hello, state: e.state, sigs: [...e.sigs.keys()], n: Object.fromEntries([...e.sigs].map(([k, v]) => [k, v.v.length])), evs: e.evs.map(x => x.text), marks: e.marks.length, last: e.last, vis: e.vis })) };
}
