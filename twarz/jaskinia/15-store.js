/* ---------- the store: what Jaskinia keeps, and how none of it gets lost ----------
   jaskinia:v3       the live state (v6.3): workspaces (tabs), notes, saved layouts, the trash, per-window views
   jaskinia:v2       the live state of builds v2 to v6.2; read once, then only watched (see "older builds" below)
   jaskinia:kopie    automatic copies: before every risky step, and at most every few hours on start
   jaskinia:ratunek  a raw copy of anything that could not be read (so it can still be rescued by hand)
   jaskinia:v1       the first version's data: read once, migrated, never deleted
   Rules: loading repairs what it can and puts what it cannot into the trash; nothing is replaced silently;
   notes live outside the layouts, so undoing a layout change never rewinds what was written. */
const KEY = 'jaskinia:v3', KEY_V2 = 'jaskinia:v2', KEY_V2SEEN = 'jaskinia:v3:z-v2', KEY_V1 = 'jaskinia:v1', KEY_BAK = 'jaskinia:kopie', KEY_RESCUE = 'jaskinia:ratunek';
const BAK_MAX = 10, BAK_EVERY = 8 * 3600e3, TRASH_MAX = 200;
let store = null;
const notices = []; // what went wrong (or was done) while loading; told once, plainly
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); if (UST_LS_KLUCZE.has(k)) ustZmiana(undefined, k); return true; } catch (e) { return e || false; } }; // some of what he sets lies under its own key: it goes with him too (46b-ustawienia.js)
const UST_LS_KLUCZE = new Set(['jaskinia:przestrzen:strojenie', 'jaskinia:start:otwieraj', 'jaskinia:rozmowa:cicho']);
const storageOK = (() => { try { const k = 'jaskinia:próba'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch { return false; } })();
const arr = x => Array.isArray(x) ? x : [];
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};

/* ---------- starting layouts ---------- */
const PRESETS = { przeglad: 'Przegląd', granie: 'Granie', statystyki: 'Statystyki', projekt: 'Projekt', sciana: 'Ściana', start: 'Start', tworzenie: 'Tworzenie' };
const PRESET_ICON = { przeglad: 't_mapa', granie: 't_gra', statystyki: 't_statystyki', projekt: 't_karta', sciana: 't_sciana', start: 't_przestrzen', tworzenie: 't_warsztat' };
function allWinIds(st = store) { return new Set(st ? st.spaces.flatMap(sp => [...Object.keys(sp.L.wins), ...(sp.L.closed || []).map(c => c.id)]) : []); }
function newWinId(taken) {
  const used = allWinIds();
  let id;
  do id = 'w' + Math.random().toString(36).slice(2, 8); while (used.has(id) || (taken && taken.has(id)) || (typeof RT !== 'undefined' && RT.has(id)));
  if (taken) taken.add(id);
  return id;
}
/* Today's starting layouts. Until 24 Dec three of them said one thing twice: under a game stood the repository's notes and the working hours, „Projekt” had the
   notes in the card and once more beside it, and „Start” was „Przegląd” with another map. Now a game has its whole height, and Start is one large space with
   the chosen project's card beside it. */
const UKLADY = {
  przeglad: w => row(0.6, col(0.74, w('mapa'), w('puls')), col(0.5, w('kataster'), w('karta', 0.9))),
  granie: w => row(0.31, col(0.62, w('zagraj'), w('spis')), w('gra')),
  statystyki: w => col(0.55, row(0.7, w('wykres'), w('zegar')), row(0.58, w('ranking'), w('rok'))),
  projekt: w => row(0.5, w('karta', 0.9), col(0.62, w('galezie'), w('rytm'))),
  sciana: w => row(0.72, w('sciana'), w('karta', 0.85)),
  start: w => row(0.74, w('przestrzen'), w('karta', 0.85)),
  tworzenie: w => w('warsztat'), // one desk: the shelves, or the work taken from them (52c-warsztat.js)
};
/* how those three came before: a layout that still stands exactly so, and that nobody touched, becomes today's (odnowStartowe) */
const DAWNE_UKLADY = {
  granie: w => row(0.33, col(0.58, w('zagraj'), w('spis')), col(0.6, w('gra'), row(0.5, w('stan'), w('rytm')))),
  projekt: w => row(0.5, w('karta', 0.9), col(0.56, w('galezie'), row(0.5, w('stan'), w('rytm')))),
  start: w => row(0.7, col(0.78, w('przestrzen'), w('puls')), col(0.5, w('kataster'), w('karta', 0.9))),
};
function zUkladu(budowa, nowyId) {
  const wins = {}, tree = budowa((type, z = 1) => { const id = nowyId(); wins[id] = { type, z, pin: null, st: {} }; return leaf(id); });
  return { tree, wins, floats: [], max: null, focus: null, stats: {} };
}
function presetLayout(key) { const taken = new Set(); return zUkladu(UKLADY[key] || (w => w('wybor')), () => newWinId(taken)); }
// which windows stand where, without their names; zMiara false: also without how wide they are
const ksztaltUkladu = (L, zMiara = true) => JSON.stringify(mapLeaves(L.tree, l => ({ t: 'w', okno: (L.wins[l.id] || {}).type })), (k, v) => (k === 'r' && !zMiara ? undefined : v));
const wzorUkladu = (budowa, zMiara) => { let i = 0; return ksztaltUkladu(zUkladu(budowa, () => 'x' + ++i), zMiara); };
const defaultSel = () => (FRESH.find(r => r.pages && !r.tab && r.life !== 'zakończone') || FRESH.find(r => r.pages && r.life !== 'zakończone') || FRESH[0]).name; // a game that can run in the game window
function freshStore() {
  const st = { v: 2, cur: 'przeglad', sel: defaultSel(), spaces: [], notes: {}, saved: [], trash: [], views: {}, ust: {} };
  const prev = store; store = st; // newWinId looks at the store being built
  for (const k of Object.keys(PRESETS)) if (k !== 'start' && k !== 'tworzenie') st.spaces.push({ id: k, name: PRESETS[k], preset: k, purpose: '', start: 1, L: presetLayout(k) });
  store = prev;
  return st;
}

/* ---------- window ids: a copy of a layout gets its own ids (two workspaces never share a window) ---------- */
function remapLayout(src, taken = new Set(), views = null) {
  const nl = bezZnakuLinku(clone(src)), map = {};
  for (const old of Object.keys(src.wins)) map[old] = newWinId(taken);
  nl.wins = Object.fromEntries(Object.entries(nl.wins).map(([k, v]) => [map[k], v]));
  nl.tree = mapLeaves(nl.tree, l => leaf(map[l.id] || l.id));
  nl.floats = nl.floats.map(f => ({ ...f, id: map[f.id], ...(f.przy ? { przy: map[f.przy] } : {}), anchor: f.anchor ? { ...f.anchor, leaves: (f.anchor.leaves || []).map(x => map[x] || x) } : null }));
  nl.max = nl.max ? map[nl.max] || null : null; nl.focus = nl.focus ? map[nl.focus] || null : null;
  nl.closed = []; delete nl.slady; // a copy starts without the source's closed windows and without the places they left
  if (views && store) for (const [o, n] of Object.entries(map)) if (views[o]) store.views[n] = clone(views[o]);
  if (typeof zywaKopieOkien === 'function') zywaKopieOkien(map); // 52f-zywa-praca.js
  return nl;
}

/* ---------- notes: their text lives here, the windows only point at it ---------- */
function noteText(id) { return (store.notes[id] && store.notes[id].text) || ''; }
function noteSet(id, text) {
  if (!id) return;
  const n = store.notes[id];
  if (n && n.text === text) return;
  store.notes[id] = { text: String(text), upd: Date.now(), ...(n && n.okna ? { okna: n.okna } : {}) }; // okna: the tools he gave this note to (52d-okno-rzecz.js)
  persist();
}
function noteNew(text = '') { const id = uid('n'); store.notes[id] = { text, upd: Date.now() }; return id; }
const narzedzieOkna = w => (w && w.st && w.st.gosc && typeof w.st.gosc.id === 'string' ? w.st.gosc.id : String(w && w.type).startsWith('g-') ? w.type.slice(2) : null); // which tool of the house runs in this window
/* the tools that may read a note; always the same order of fields, because two tabs compare notes as text (merge3) */
function notatkaOkna(id, okna) { const { okna: _, ...n } = store.notes[id], o = [...new Set(okna)].sort(); store.notes[id] = o.length ? { ...n, okna: o } : n; }
function notesIn(L0, out = new Set()) {
  for (const w of [...Object.values(L0.wins || {}), ...(L0.closed || []).map(c => c && c.win).filter(Boolean)]) {
    if (w.type === 'notatki' && w.st && w.st.note) out.add(w.st.note);
    const nar = narzedzieOkna(w); // a tool's window: the notes he gave that tool, and the one the window says it shows (it may only name it: 52d-okno-rzecz.js)
    if (nar) { if (w.st && w.st.stan && typeof w.st.stan.notatka === 'string') out.add(w.st.stan.notatka); for (const [id, n] of Object.entries((store && store.notes) || {})) if (Array.isArray(n.okna) && n.okna.includes(nar)) out.add(id); }
    if (w.type === 'sciana' && w.st && Array.isArray(w.st.notes)) for (const n of w.st.notes) if (n && n.id) out.add(n.id);
  }
  return out;
}
function notesReferenced() { const out = new Set(); for (const sp of store.spaces) notesIn(sp.L, out); return out; }
function orphanNotes() {
  const used = notesReferenced();
  return Object.entries(store.notes).filter(([id, n]) => !used.has(id) && n.text.trim()).map(([id, n]) => ({ id, text: n.text, upd: n.upd || 0 })).sort((a, b) => b.upd - a.upd);
}
function noteTitle(text) { const l = String(text || '').split('\n').map(x => x.trim()).find(Boolean) || ''; return l.length > 48 ? l.slice(0, 46) + '…' : l; }
/* a notes window always points at a note that exists (v1 kept the text inside the window) */
function ensureNoteWin(st, w) {
  w.st = obj(w.st);
  if (typeof w.st.text === 'string') { const id = uid('n'); st.notes[id] = { text: w.st.text, upd: Date.now() }; w.st.note = id; delete w.st.text; return; }
  if (!w.st.note || typeof w.st.note !== 'string') { delete w.st.note; return; } // the window makes its note when it is first drawn
  if (!st.notes[w.st.note]) st.notes[w.st.note] = { text: '', upd: Date.now(), gone: true };
}

/* ---------- reading what was saved ---------- */
function safeJSON(x) { try { return JSON.parse(JSON.stringify(x)); } catch { return String(x); } }
function rescue(raw) {
  if (raw == null) return;
  let list = [];
  try { list = arr(JSON.parse(lsGet(KEY_RESCUE) || '[]')); } catch { list = []; }
  if (list.some(x => x.raw === raw)) return;
  list.unshift({ at: Date.now(), raw: String(raw) });
  while (list.length > 3) list.pop();
  if (lsSet(KEY_RESCUE, JSON.stringify(list)) !== true) lsSet(KEY_RESCUE, JSON.stringify(list.slice(0, 1)));
}
function rescued() { try { return arr(JSON.parse(lsGet(KEY_RESCUE) || '[]')); } catch { return []; } }
function migrateV1(raw) {
  let o;
  try { o = JSON.parse(raw); } catch { return null; }
  if (!o || !Array.isArray(o.spaces)) return null;
  return { v: 2, cur: o.cur, sel: o.sel, spaces: o.spaces.map(sp => sp && ({ id: sp.id, name: sp.name, preset: sp.preset, purpose: '', L: sp.L })).filter(Boolean), notes: {}, saved: [], trash: [], views: {} };
}
/* how far he has read each conversation (55i-do-ciebie.js), so that what he read on the computer is read on the phone. Only forward: whichever side has read
   further is right, so this never is a conflict. The newest CZYTANE_ILE of the last three weeks go with his state, which the house takes up to 60 KB */
const CZYTANE_ILE = 80, CZYTANE_MS = 21 * 864e5;
function czytaneRazem(a, b, teraz = Date.now()) {
  const od = new Date(teraz - CZYTANE_MS).toISOString(), m = {};
  for (const x of [a, b]) for (const [k, v] of Object.entries(obj(x))) if (typeof v === 'string' && k.length < 60 && v.length === 24 && v > od && v > (m[k] || '')) m[k] = v;
  return Object.fromEntries(Object.entries(m).sort((x, y) => (x[1] === y[1] ? (x[0] < y[0] ? -1 : 1) : x[1] > y[1] ? -1 : 1)).slice(0, CZYTANE_ILE));
}
/* what he has set (46b-ustawienia.js): name -> { w: the value, null when he took it away; t: when he chose it }. The later choice of each wins, so two devices never argue; of two from the same
   moment always the same one, whichever side merges. The order of the fields inside a value says nothing, so it is always the same here.
   A page from before 25 Dec knows nothing of it and drops it: a side without it takes nothing away. Over the limit the oldest of what was taken away goes first.
   A theme of his that he took away is one entry, not twelve: whatever he had set in it before goes with it. A hundred made and thrown away filled the 60 KB the house takes, and then not even a note went home */
const UST_ILE = 1500, UST_ZNAKOW = 6000, UST_JAZD = 8, UST_JAZD_ZNAKOW = 12000, UST_UKLADOW = 60; // the rides he drove travel here too (przejazd.*, 52l-przejazd.js): the newest few, never more than a fifth of what the house takes
const ustPorz = v => (Array.isArray(v) ? v.map(ustPorz) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, ustPorz(v[k])])) : v);
function ustRazem(a, b) {
  const m = new Map(), tx = v => JSON.stringify(v);
  for (const x of [a, b]) for (const [k, v] of Object.entries(obj(x))) {
    if (!/^[a-z][a-zA-Z0-9]{1,30}([.@][^\u0000-\u001f]{1,90})?$/.test(k) || !v || typeof v !== 'object' || !Number.isFinite(v.t) || v.w === undefined) continue;
    const w = ustPorz(v.w), y = m.get(k); if (tx(w).length > UST_ZNAKOW || (y && (y.t > v.t || (y.t === v.t && tx(y.w) >= tx(w))))) continue; m.set(k, v.g ? { w, t: v.t, g: 1 } : { w, t: v.t });
  }
  const zdjete = new Map(); for (const [k, x] of m) { const z = x.w === null && /^motywy\.(m[a-z]{7})\.n$/.exec(k); if (z) zdjete.set(z[1], x.t); }
  if (zdjete.size) for (const [k, x] of m) { const z = /^(?:motywy|stroj)\.(m[a-z]{7})\./.exec(k); if (z && zdjete.has(z[1]) && (x.w === null || x.t <= zdjete.get(z[1])) && k !== `motywy.${z[1]}.n`) m.delete(k); }
  let ile = 0; [...m].filter(([k]) => k.startsWith('przejazd.')).sort(([j, x], [k, y]) => y.t - x.t || (j < k ? -1 : 1)).forEach(([k, x], i) => { ile += tx(x.w).length; if (x.w === null || i >= UST_JAZD || ile > UST_JAZD_ZNAKOW) m.delete(k); });
  // each saving of a layout of panels leaves the one before it as taken away (48-panele.js): the newest of those are enough, or in some seven hundred savings they alone would fill the 60 KB the house takes.
  // The price, taken knowingly (Krzemień, 27 Dec, 60 and 61 savings): a device that slept through more than these brings its old one back beside the new. Something old returns; the other way round something new would be lost
  [...m].filter(([k, x]) => x.w === null && k.startsWith('ukladPaneli.')).sort(([j, x], [k, y]) => y.t - x.t || (j < k ? -1 : 1)).slice(UST_UKLADOW).forEach(([k]) => m.delete(k));
  let l = [...m]; if (l.length > UST_ILE) l = l.sort(([, x], [, y]) => (x.w === null) - (y.w === null) || y.t - x.t).slice(0, UST_ILE);
  return Object.fromEntries(l.sort(([x], [y]) => (x < y ? -1 : 1)));
}
function repair(st) {
  st.v = 2;
  st.notes = obj(st.notes); st.saved = arr(st.saved); st.trash = arr(st.trash); st.views = obj(st.views); st.czytane = czytaneRazem(st.czytane); st.ust = ustRazem(st.ust);
  for (const [k, n] of Object.entries(st.notes)) if (!n || typeof n !== 'object' || typeof n.text !== 'string') delete st.notes[k];
  const seenSp = new Set(), seenWin = new Set(), good = [];
  const prev = store; store = st;
  for (const sp0 of arr(st.spaces)) {
    const sp = zDrutu(sp0);
    if (!sp || typeof sp !== 'object') continue;
    const name = typeof sp.name === 'string' && sp.name.trim() ? sp.name.slice(0, 60) : 'Układ';
    if (!validLayout(sp.L, TYPES)) {
      st.trash.unshift({ id: uid('k'), kind: 'broken', name, at: Date.now(), data: safeJSON(sp) });
      notices.push({ kind: 'broken', name });
      continue;
    }
    if (typeof sp.id !== 'string' || seenSp.has(sp.id)) sp.id = uid('u');
    if (Object.keys(sp.L.wins).some(id => seenWin.has(id))) sp.L = remapLayout(sp.L, new Set(seenWin));
    Object.keys(sp.L.wins).forEach(id => seenWin.add(id));
    seenSp.add(sp.id);
    sp.name = name;
    // the page under /dom/ is an older build on the same keys: it does not know „Start” and „Tworzenie” and writes their preset as
    // null (measured 17 Dec). Only a tab that came with a preset has its name for an id, and nothing here ever takes it away
    sp.preset = PRESETS[sp.preset] ? sp.preset : Object.hasOwn(PRESETS, sp.id) ? sp.id : null;
    sp.purpose = typeof sp.purpose === 'string' ? sp.purpose.slice(0, 400) : '';
    if (sp.proba !== undefined && !(sp.proba && typeof sp.proba.id === 'string' && !sp.dom)) delete sp.proba; // a trial from „Co nowego”: which one, and where its card stands (57d)
    if (sp.dom !== undefined && !(sp.dom && /^[0-9a-z]{26}$/.test(sp.dom.id || '') && Number.isInteger(sp.dom.w))) delete sp.dom; // the desk of the house this tab came from or was left as (59e-pulpit.js)
    for (const w of Object.values(sp.L.wins)) { if (w.type === 'notatki') ensureNoteWin(st, w); if (typeof w.title !== 'string') delete w.title; else w.title = w.title.slice(0, 60); }
    good.push(sp);
  }
  store = prev;
  if (!good.length) {
    const f = freshStore();
    good.push(...f.spaces);
    if (arr(st.spaces).length) notices.push({ kind: 'presets' });
  }
  st.spaces = good;
  if (!st.spaces.some(sp => sp.id === st.cur)) st.cur = st.spaces[0].id;
  if (!R[st.sel]) st.sel = defaultSel();
  st.saved = st.saved.filter(x => x && typeof x.id === 'string' && x.data && typeof x.data === 'object' && (x.kind === 'space' || x.kind === 'all'));
  st.trash = st.trash.filter(x => x && typeof x.id === 'string' && typeof x.kind === 'string').slice(0, TRASH_MAX);
  const pulpity = new Set(good.filter(sp => sp.L.podloga).flatMap(sp => ['p:' + sp.id, 'p:' + sp.id + ':t'])); // where his eye stood over a desk under the windows, on a computer and on a phone (54c-podloga.js)
  for (const k of Object.keys(st.views)) if (!(seenWin.has(k) || pulpity.has(k)) || !st.views[k] || typeof st.views[k] !== 'object') delete st.views[k];
  return st;
}
/* ---------- windows of this card alone ----------
   A work he is only looking at (st.oglad, 52b-prace.js) and a window a link has opened (w.link, 59a-linki.js) belong to this card of the browser. Neither is
   written down with his layout, so no other tab, none of his devices and no later link finds them there, and none can close them; what comes from outside is
   merged past them (attack, 16 Dec: opening a second tab took the first one's). Fable's hand, 24 Dec: eight links one after another left fourteen living
   windows on the layout, and the eighth work took 6 to 14 s to come.
   The window of a link is an ordinary one from the first thing his hand does to it: moves, resizes, docks or names it, or puts something else in it. Until
   then the next link takes its place. A reload of the card gives the windows of links back; a work he only looked at goes with the page. */
const znakLinku = (w, f) => [f ? [f.x, f.y, f.w, f.h].map(v => Math.round(v * 1e4)).join(' ') : 'tel', w.type, w.pin || '', (w.st && w.st.gosc && w.st.gosc.id) || ''].join('|');
function oknoZLinku(L, id) {
  const w = L.wins[id]; if (!w || typeof w.link !== 'string' || w.title) return false;
  const f = L.floats.find(x => x.id === id);
  return !(f && f.anchor) && (f ? !f.przy : w.link.startsWith('tel|') && leafIds(L.tree).length > 1) && w.link === znakLinku(w, f);
}
const tylkoTejKarty = (L, id) => !!(L.wins[id] && L.wins[id].st && L.wins[id].st.oglad && L.floats.some(f => f.id === id)) || oknoZLinku(L, id);
function bezOkienKarty(st) {
  const ich = sp => Object.keys(sp.L.wins).filter(id => tylkoTejKarty(sp.L, id));
  if (!st.spaces.some(sp => ich(sp).length)) return st;
  return { ...st, spaces: st.spaces.map(sp => {
    const ida = ich(sp); if (!ida.length) return sp;
    const L1 = { ...sp.L, floats: sp.L.floats.slice(), wins: { ...sp.L.wins } };
    for (const id of ida) {
      const o = L1.wins[id].st && L1.wins[id].st.oglad, max = L1.max === id;
      bezBoku(L1, id); // a panel at its side goes with it
      if (L1.floats.some(f => f.id === id)) L1.floats = L1.floats.filter(f => f.id !== id); else L1.tree = without(L1.tree, id);
      delete L1.wins[id];
      if (max) { L1.max = o && o.max && L1.wins[o.z] ? o.z : null; L1.lens = false; }
      if (L1.focus === id) L1.focus = null;
    }
    return { ...sp, L: L1 };
  }) };
}
/* the same windows, taken out and put back: round a merge, and over a reload (tylkoLinki) */
function oknaKarty(st, tylkoLinki = false) {
  const out = [];
  for (const sp of arr(st.spaces)) for (const id of Object.keys(sp.L.wins)) {
    if (!tylkoTejKarty(sp.L, id) || (tylkoLinki && !oknoZLinku(sp.L, id))) continue;
    out.push({ u: sp.id, id, w: sp.L.wins[id], f: sp.L.floats.find(x => x.id === id) || null, boki: sp.L.floats.filter(x => x.przy === id).map(b => ({ f: b, w: sp.L.wins[b.id] })),
      max: sp.L.max === id, lens: !!sp.L.lens, fokus: sp.L.focus === id, v: obj(st.views)[id] || null });
  }
  return clone(out);
}
function zOknamiKarty(st, lista) {
  for (const x of lista) {
    const sp = st.spaces.find(s => s.id === x.u) || st.spaces.find(s => s.id === st.cur) || st.spaces[0];
    if (!sp || sp.L.wins[x.id]) continue;
    sp.L.wins[x.id] = x.w;
    if (x.f) sp.L.floats.push(x.f); else if (!sp.L.tree) sp.L.floats.push({ id: x.id, x: 0.2, y: 0.1, w: 0.6, h: 0.78, anchor: null }); else sp.L.tree = splitAt(sp.L.tree, leafIds(sp.L.tree)[0], 'bottom', x.id, 0.5);
    for (const b of arr(x.boki)) if (!sp.L.wins[b.f.id]) { sp.L.wins[b.f.id] = b.w; sp.L.floats.push(b.f); }
    if (x.max) { sp.L.max = x.id; sp.L.lens = x.lens; }
    if (x.fokus) sp.L.focus = x.id;
    if (x.v) (st.views ||= {})[x.id] = x.v;
  }
  return st;
}
const KEY_KARTY = 'jaskinia:okna-karty';
let oknaSwoje = null; // set by the links (59a-linki.js): the window of a link that holds something of his nobody else has becomes an ordinary one; true when there was one
function oknaKartyZapisz() { try { const l = oknaKarty(store, true); if (l.length) sessionStorage.setItem(KEY_KARTY, JSON.stringify(l)); else sessionStorage.removeItem(KEY_KARTY); } catch { /* a card without a session: after a reload the address brings the thing back */ } }
function oknaKartyWczytaj() {
  let l = null; try { l = JSON.parse(sessionStorage.getItem(KEY_KARTY) || '[]'); } catch { l = null; }
  const okno = (id, w) => typeof id === 'string' && !!w && typeof w === 'object' && typeof w.type === 'string';
  return arr(l).filter(x => x && okno(x.id, x.w) && (x.f === null || (x.f && x.f.id === x.id)) && arr(x.boki).every(b => b && b.f && okno(b.f.id, b.w)));
}
const bezZnakuLinku = L1 => { for (const w of Object.values(L1.wins)) if (w) delete w.link; return L1; }; // a copy, a saved layout: there it is a window like any other
function loadStore() {
  let st = null;
  const raw = lsGet(KEY);
  const readRaw = r => {
    let o = null;
    try { o = JSON.parse(r); } catch { o = null; }
    if (o && typeof o === 'object' && Array.isArray(o.spaces)) return o;
    rescue(r);
    const b = readBackups()[0];
    notices.push(b ? { kind: 'restored', at: b.at } : { kind: 'lost' });
    return b ? fromSnapshot(b.data) : null;
  };
  if (raw != null) st = readRaw(raw);
  else if (lsGet(KEY_V2) != null) {
    // the first start of v6.3 in this browser: the state of the older builds comes over once; from now on what they
    // write to jaskinia:v2 is only watched (legacyWrite), never taken as the newest state
    const r2 = lsGet(KEY_V2);
    st = readRaw(r2);
    lsSet(KEY_V2SEEN, JSON.stringify({ text: r2, at: Date.now() }));
  } else {
    const r1 = lsGet(KEY_V1);
    if (r1 != null) {
      st = migrateV1(r1);
      if (st) notices.push({ kind: 'migrated' }); else { rescue(r1); notices.push({ kind: 'lost' }); }
    }
  }
  const out = repair(st || freshStore());
  // the tab „Start” comes ONCE to every browser (a fresh one too), at the end, without touching his tabs or the current one;
  // whether Jaskinia opens on it is his button in the Przestrzeń (jaskinia:start:otwieraj)
  if (lsGet('jaskinia:start:dolozony') !== '1') {
    if (!out.spaces.some(sp => sp.preset === 'start')) {
      const prev = store; store = out;
      out.spaces.push({ id: out.spaces.some(sp => sp.id === 'start') ? uid('s') : 'start', name: PRESETS.start, preset: 'start', purpose: '', start: 1, L: presetLayout('start') });
      store = prev;
    }
    lsSet('jaskinia:start:dolozony', '1');
  }
  out.spaces = bezOkienKarty(out).spaces;
  // „Tworzenie” comes the same way, once, at the end (16 Dec: the tools had no door; 52c-warsztat.js). Closed, it stays closed
  if (lsGet('jaskinia:tworzenie:dolozone') !== '1') {
    if (!out.spaces.some(sp => sp.preset === 'tworzenie')) {
      const prev = store; store = out;
      out.spaces.push({ id: out.spaces.some(sp => sp.id === 'tworzenie') ? uid('s') : 'tworzenie', name: PRESETS.tworzenie, preset: 'tworzenie', purpose: '', start: 1, L: presetLayout('tworzenie') });
      store = prev;
    }
    lsSet('jaskinia:tworzenie:dolozone', '1');
  }
  odnowStartowe(out);
  if (lsGet('jaskinia:start:otwieraj') === '1') { const sp = out.spaces.find(x => x.preset === 'start'); if (sp) out.cur = sp.id; }
  synced(raw, out);
  if (!st) zapamietajUrodzenie(out);
  if (raw == null || JSON.stringify(naDrut(out)) !== raw) dirty = true; // a repaired or migrated state is written at the next chance
  const karta = oknaKartyWczytaj();
  return karta.length ? repair(zOknamiKarty(out, karta)) : out;
}

/* ---------- several tabs (v6.1) ----------
   Every tab keeps its own copy in memory. v6 wrote that whole copy on every hide, so an older tab, closed last,
   overwrote the layouts and notes made in a newer one. Now a tab writes only after it changed something (dirty), takes
   in what another tab wrote (the 'storage' event, in 50-shell.js) without restarting running windows, and merges both
   sides against the last state they shared (a three-way merge by layout, note, view, saved state and trash item):
   - what only one side changed is kept;
   - a note changed on both sides keeps its newer text;
   - a layout changed on both sides keeps this tab's version.
   When the other tab's note or layout loses, it goes into an automatic copy, and Jozz is told once. */
let dirty = false;      // this tab changed something that is not written yet
let lastText = null;    // the KEY's value this tab last wrote or took in
let base = null;        // that state in parts: the common ancestor of the next merge
/* Two tabs can write in the same moment, each before it sees the other's write. Each written state therefore names
   itself (rev) and the state it grew from (par), and a tab keeps the last few states it wrote or took in: a state that
   comes in is merged against the state it grew from, so a tab never mistakes "the other tab had not seen my change yet"
   for "the other tab removed my change". */
const known = new Map(); // rev -> parts
function ancestorFor(theirs) { return (theirs && theirs.par && known.get(theirs.par)) || base; }
let onForeign = null;   // set by the shell: takes in a state written by another tab (text) before this tab writes
const asMap = (list, key = 'id') => Object.fromEntries(arr(list).filter(x => x && x[key] != null).map(x => [x[key], JSON.stringify(x)]));
const jsonMap = o => Object.fromEntries(Object.entries(obj(o)).map(([k, v]) => [k, JSON.stringify(v)]));
/* What repair() writes into every layout by itself is no change of his: a desk closed on the computer came back because the laptop, only standing open, had written „lens: false” into it (the third reading, 25 Dec) */
const bezDopisku = sp => { const L1 = sp && sp.L; if (!L1 || !(L1.lens === false || (Array.isArray(L1.closed) && !L1.closed.length))) return sp; const L2 = { ...L1 }; if (!L2.lens) delete L2.lens; if (!arr(L2.closed).length) delete L2.closed; return { ...sp, L: L2 }; };
const doPorownania = sp => bezDopisku(zDrutu(sp)); // every text of a layout that is compared with another one goes this way, or the same layout looks changed
const zCzesci = v => { const sp = JSON.parse(v); if (sp.L) sp.L.closed ||= []; return sp; };
function partsOf(st) { return { spaces: asMap(arr(st.spaces).map(doPorownania)), order: arr(st.spaces).map(s => s.id), notes: jsonMap(st.notes), views: jsonMap(st.views), saved: asMap(st.saved), trash: asMap(st.trash), czytane: obj(st.czytane), ust: jsonMap(st.ust) }; }
function synced(text, st) {
  lastText = text; base = partsOf(st);
  if (st && st.rev) { known.set(st.rev, base); while (known.size > 16) known.delete(known.keys().next().value); }
}
const sameMap = (a, b) => { const ka = Object.keys(a); return ka.length === Object.keys(b).length && ka.every(k => a[k] === b[k]); };
/* the same layouts, notes, views, saved states and trash (cur and sel are each tab's own) */
function sameParts(x, y, czytane = true) { const a = partsOf(x), b = partsOf(y); return a.order.join('\n') === b.order.join('\n') && ['spaces', 'notes', 'views', 'saved', 'trash', ...(czytane ? ['czytane', 'ust'] : [])].every(k => sameMap(a[k], b[k])); }
/* each map: id -> JSON text. pick(ours, theirs) settles a real conflict and says which one lost */
function merge3(b, o, t0, pick) {
  const out = {}, lost = [];
  for (const k of new Set([...Object.keys(b), ...Object.keys(o), ...Object.keys(t0)])) {
    const bv = b[k], ov = o[k], tv = t0[k];
    let v;
    if (ov === tv) v = ov;
    else if (ov === bv) v = tv;          // only the other tab changed it (or removed it)
    else if (tv === bv) v = ov;          // only this tab did
    else if (ov === undefined) v = tv;   // removed here, changed there: keep the change (the trash has the removal anyway)
    else if (tv === undefined) v = ov;
    else { v = pick(ov, tv); lost.push(v === ov ? { k, side: 'theirs', v: tv } : { k, side: 'ours', v: ov }); }
    if (v !== undefined) out[k] = v;
  }
  return { out, lost };
}
const newerNote = (a, b) => ((JSON.parse(b).upd || 0) > (JSON.parse(a).upd || 0) ? b : a);
/* Where the windows of one desk stand, when both sides moved them at once: each window by itself. The shape used to be one thing and this tab's stayed whole, so a window opened on the phone while another one was opened
   here stood nowhere afterwards, only in a copy, and one closed here came back (the third reading, 25 Dec: 35 of 399 random lives lost a window). Now one opened on either side stands, one closed on either side goes, unless the
   other side has changed it since, and one carried by one side stands where it was put. The grid stays one thing: when both rebuilt it, this tab's stands and windows only the other one has come free, where they stood there */
function scalOkna(b, o, t0) {
  const j = JSON.stringify, B1 = b || { tree: null, floats: [], wins: {} }, lista = L1 => new Map([...leafIds(L1.tree).map(id => [id, 'siatka']), ...arr(L1.floats).map(f => [f.id, j(f)])]), mb = lista(B1), mo = lista(o), mt = lista(t0);
  const siatka = L1 => j(L1.tree || null), oN = siatka(o) !== siatka(B1), tN = siatka(t0) !== siatka(B1), wez = k => ((j(o[k]) || 'null') === (j(B1[k]) || 'null') ? t0[k] : o[k]); const floats = [];
  const ruszone = (L1, m, id) => m.get(id) !== mb.get(id) || j(L1.wins[id]) !== j(B1.wins[id]), stoja = new Set([...mo.keys(), ...mt.keys()].filter(id => (mo.has(id) && mt.has(id)) || !mb.has(id) || (mo.has(id) ? ruszone(o, mo, id) : ruszone(t0, mt, id))));
  const gdzie = id => (!mo.has(id) ? mt.get(id) : !mt.has(id) || mo.get(id) !== mb.get(id) ? mo.get(id) : mt.get(id));
  // the grid of the side that rebuilt it; when all it did was to close windows that stand after all (undone here), the grid that still has them: such a window comes back to its place and not loose over the others
  const [zT, inT] = !oN && tN ? [t0, o] : [o, t0], brak = leafIds(inT.tree).filter(id => !hasLeaf(zT.tree, id)); let tree = clone(brak.length && brak.every(id => stoja.has(id)) && j(brak.reduce((d, id) => without(d, id), clone(inT.tree)) || null) === siatka(zT) ? inT.tree : zT.tree) || null;
  for (const id of leafIds(tree)) if (!stoja.has(id) || gdzie(id) !== 'siatka') tree = without(tree, id);
  for (const id of new Set([...arr(o.floats).map(f => f.id), ...arr(t0.floats).map(f => f.id), ...stoja])) {
    if (!stoja.has(id) || hasLeaf(tree, id)) continue; const g = gdzie(id); if (g !== 'siatka') { floats.push(JSON.parse(g)); continue; }
    const r = layoutRects((mt.get(id) === 'siatka' ? t0 : o).tree, 1600, 900).wins[id] || { x: 350, y: 90, w: 800, h: 600 }; floats.push({ id, x: r.x / 1600, y: r.y / 900, w: r.w / 1600, h: r.h / 900, anchor: null });
  }
  const spi = L1 => Object.fromEntries(arr(L1.closed).map(c => [c.id, j(c)])), so = spi(o), st = spi(t0), sen = merge3(spi(B1), so, st, a => a).out, max = wez('max') || null, wolne = floats.filter(f => !f.przy || (stoja.has(f.przy) && !floats.some(x => x.id === f.przy && x.przy)));
  return { L: { tree, floats: wolne, max: max && stoja.has(max) ? max : null, lens: !!wez('lens') && !!max && stoja.has(max), closed: [...new Set([...Object.keys(so), ...Object.keys(st)])].filter(id => sen[id] && !stoja.has(id)).map(id => JSON.parse(sen[id])), slady: wez('slady') }, clash: oN && tN && siatka(o) !== siatka(t0) };
}
/* <wybor-pracy> which work stands in a window, apart from where the window stands and what else it holds (26 Dec). When two sides had changed one window, this tab's stayed whole: a phone came out of the pocket with the
   window it had moved an hour ago, and with it came back the work that stood there an hour ago, over what he had chosen on the computer since. Every choice carries its hour (st.nr, zywaWstaw in 52f-zywa-praca.js), so
   the later one stays, whoever moved the window. What gives way is no loss: that work is on the list. When the sides hold two different things in the window (another tool, another page), it is one whole as before */
const WYBOR_PRACY = ['zywa', 'zywaDom', 'nowaPraca', 'nr', 'praca', 'stan'], WYBORY_GIER = ['zyweGier', 'rzeczyGier', 'swiaty'];
/* The window „Gra” has one place for a work in the layout and shows one game after another: the works of the others step aside and come back with their game. His other device or a second tab may have another game in this
   very window, so whoever writes a work into the layout first sees to it that the place belongs to the game that runs here */
function zywaMiejsceGry(st, g) {
  const byla = st.zywaGra; if (byla === g) return false;
  if (byla) { delete st.nowaPraca; st.zyweGier = { ...(st.zyweGier || {}), [byla]: st.zywa }; st.rzeczyGier = { ...(st.rzeczyGier || {}), [byla]: st.zywaDom }; st.zywa = st.zyweGier[g]; if (st.rzeczyGier[g]) st.zywaDom = st.rzeczyGier[g]; else delete st.zywaDom; }
  st.zywaGra = g; return true;
}
function wyborPracy(b, o, d) { // the states of one window: what both sides shared, ours, theirs
  const [B1, O1, D1] = [b, o, d].map(x => clone(obj(x))), j = x => JSON.stringify([x.zywaGra, ...WYBOR_PRACY.map(k => x[k])]), nr = x => Number(x.nr) || 0;
  const w = j(D1) === j(B1) ? O1 : j(O1) === j(B1) ? D1 : nr(O1) !== nr(D1) ? (nr(D1) > nr(O1) ? D1 : O1) : (D1.zywaDom && !O1.zywaDom) || (D1.zywa && !O1.zywa && !O1.zywaDom) ? D1 : O1, l = w === O1 ? D1 : O1, out = {}; // of one choice the side that knows its name says more
  if (w.zywaGra) for (const x of [B1, l]) if (x.zywaGra) zywaMiejsceGry(x, w.zywaGra);
  for (const k of [...WYBOR_PRACY, 'zywaGra']) if (w[k] !== undefined) out[k] = w[k];
  const poGrach = pola => { const v = x => pola.map(m => obj(x[m])), [vb, vw, vl] = [B1, w, l].map(v); for (const g of new Set([...vw, ...vl].flatMap(o1 => Object.keys(o1)))) { const z = x => JSON.stringify(x.map(m => m[g])), y = z(vw) === z(vb) ? vl : vw; pola.forEach((m, i) => { if (y[i][g] !== undefined) (out[m] ||= {})[g] = y[i][g]; }); } };
  poGrach(['zyweGier', 'rzeczyGier']); poGrach(['swiaty']); // the name of a work and the thing in the house it is go together, or a work chosen later would come back as the thing chosen before it
  return out;
}
function mergeWins(bm, om, tm) { // window id → its JSON
  const [B2, O2, T2] = [bm, om, tm].map(x => ({ ...x })), wybory = {}, coTu = w => JSON.stringify([w.type, w.type === 'gra' ? null : w.pin || null, obj(obj(w.st).gosc).id || String(obj(w.st).url || '').replace(/[?#].*$/, '')]);
  const bez = w => { const st = { ...obj(w.st) }; for (const k of [...WYBOR_PRACY, ...WYBORY_GIER, 'zywaGra']) delete st[k]; return JSON.stringify({ ...w, st }); };
  for (const id of Object.keys(om)) {
    if (tm[id] === undefined || om[id] === tm[id] || om[id] === bm[id] || tm[id] === bm[id]) continue; // only one side has touched it
    const [b, o, d] = [bm[id], om[id], tm[id]].map(x => (x === undefined ? null : JSON.parse(x))); if (coTu(o) !== coTu(d) || (b && coTu(b) !== coTu(o))) continue;
    wybory[id] = wyborPracy(b && b.st, o.st, d.st); if (b) B2[id] = bez(b); O2[id] = bez(o); T2[id] = bez(d);
  }
  const poKolei = v => JSON.stringify(v, (_, q) => (q && typeof q === 'object' && !Array.isArray(q) ? Object.fromEntries(Object.entries(q).sort(([a], [c]) => (a < c ? -1 : 1))) : q));
  const m = merge3(B2, O2, T2, a => a); for (const [id, x] of Object.entries(wybory)) if (m.out[id] !== undefined) {
    const w = JSON.parse(m.out[id]); w.st = { ...obj(w.st), ...x }; m.out[id] = [tm[id], om[id]].find(s => poKolei(JSON.parse(s)) === poKolei(w)) || JSON.stringify(w); // the same window in another order of words is no change: a tab that hears of a change made elsewhere forgets its steps back (adoptStore)
  }
  return m;
}
/* </wybor-pracy> */
/* one layout changed in both tabs: merged window by window. A window's own state, the name and the focus are taken from whichever side changed them (this tab's on a tie). */
function mergeSpace(bv, ov, tv) {
  const sB = bv ? zCzesci(bv) : null, sO = zCzesci(ov), sT = zCzesci(tv);
  const shape = s => s && JSON.stringify([s.L.tree, s.L.floats, s.L.max, arr(s.L.closed)]);
  const named = s => s && JSON.stringify([s.name, s.preset, s.purpose, s.dom ? [s.dom.id, s.dom.w] : 0]);
  const quiet = s => s && JSON.stringify([s.L.stats, s.L.focus]); // filters and focus change with every click: no copy for them
  const take = (f, q) => { const b = f(sB), o = f(sO), t0 = f(sT); if (o === t0 || t0 === b) return { s: sO }; if (o === b) return { s: sT }; return { s: sO, clash: !q }; };
  let sh = take(shape); const nm = take(named), qu = take(quiet, true);
  // two browsers that never met, each with a window closed on the desk both were born with: nothing says which one is right, so this one stays whole and the other waits in a copy (proby/reka/nowe-urzadzenie.cjs, N)
  const wrocily = (s, d) => sB && Object.entries(s.L.wins).some(([id, w]) => w.wr && w.wr !== (sB.L.wins[id] || {}).wr && !d.L.wins[id]); // brought back by a step here, closed there: the shape alone says nothing has changed here (wroconeZnak, 50-shell.js)
  if ((sh.clash && (sB || !PRESETS[sO.id])) || wrocily(sO, sT) || wrocily(sT, sO)) { const m = scalOkna(sB && sB.L, sO.L, sT.L); if (!m.L.slady) delete m.L.slady; sh = { s: { L: { ...sO.L, ...m.L } }, clash: m.clash }; }
  const wm = mergeWins(sB ? jsonMap(sB.L.wins) : {}, jsonMap(sO.L.wins), jsonMap(sT.L.wins)), wins = wm.out;
  const out = clone(sO), pul = scalPulpit(sB, sO, sT); // the desk of the tab: by the things on it, whichever side won the windows
  out.name = nm.s.name; out.preset = nm.s.preset; out.purpose = nm.s.purpose; if (nm.s.dom) out.dom = clone(nm.s.dom); else delete out.dom;
  out.L = { ...clone(sh.s.L), stats: clone(qu.s.L.stats), focus: qu.s.L.focus, wins: {} };
  const ids = new Set([...leafIds(out.L.tree), ...arr(out.L.floats).map(f => f.id)]);
  if (pul.v) out.L.podloga = clone(pul.v); else delete out.L.podloga;
  if (!out.L.tree && !out.L.podloga) out.L.podloga = clone(sh.s.L.podloga || nowaPodloga()); bezPustejPodlogi(out.L);
  for (const id of ids) out.L.wins[id] = wins[id] ? JSON.parse(wins[id]) : (sh.s.L.wins[id] ? clone(sh.s.L.wins[id]) : { type: 'wybor', z: 1, pin: null, st: {} });
  if (out.L.focus && !ids.has(out.L.focus)) out.L.focus = null;
  if (out.L.max && !ids.has(out.L.max)) out.L.max = null;
  return { v: JSON.stringify(out), clash: !!(sh.clash || nm.clash || wm.lost.length || pul.przegrany), pulpit: pul.przegrany ? sT : null };
}
// by the things on the desk (pulpity-w-domu.mjs, a module: it comes in with the house, 55-feedback.js); without it the desk is taken whole
let scalPodloge = null;
function scalPulpit(sB, sO, sT) {
  const b = sB && sB.L.podloga, o = sO.L.podloga, t0 = sT.L.podloga, j = JSON.stringify;
  if (scalPodloge) { const w = scalPodloge(b, o, t0); return w.v && w.v.d && o && o.d && j(w.v.d).length > PODLOGA_ZNAKOW * 2 ? { v: o, przegrany: t0 } : w; } // two full desks do not fit in one: this one stays whole and the other waits whole among the saved layouts, instead of either losing a note
  if (o && o.d && t0 && !t0.d && !t0.start) return { v: o, przegrany: null }; // only a sign of what the house holds: it never covers what lies here
  if (j(o) === j(t0) || j(t0) === j(b)) return { v: o, przegrany: null };
  if (j(o) === j(b)) return { v: t0, przegrany: null };
  return { v: o || t0, przegrany: o ? t0 : null };
}
/* what lost a real conflict on a desk also waits among the saved layouts, with its name and the hour */
function pulpitDoZapisanych(zapisy, strona) {
  const id = 'zp' + sig(strona.L.podloga);
  if (zapisy.some(x => x.id === id)) return;
  const kiedy = new Date();
  zapisy.unshift({ id, kind: 'space', name: t('Pulpit „{0}” z drugiego urządzenia, {1}', strona.name, kiedy.toTimeString().slice(0, 5)), at: kiedy.getTime(), from: strona.name, space: strona.id,
    data: { name: strona.name, preset: strona.preset, purpose: strona.purpose || '', L: clone(strona.L), notes: {}, views: {} } });
}
/* a layout nobody has touched: it came with Jaskinia (`start`), and his first step in it takes the mark away (pushUndo, 50-shell.js). The windows
   write into it by themselves (the wall lays its cards out), so the mark, not the text, says it. A layout from before the mark (23 Dec), or one an older
   page under /dom/ has changed, is his: the first version judged by the shape alone, and a note he had pinned on the wall went away without
   a copy (second line, 23 Dec) */
function startowy(sp) {
  if (sp.start !== 1 || !PRESETS[sp.preset] || sp.name !== PRESETS[sp.preset] || sp.purpose || arr(sp.L.floats).length || sp.L.max || sp.L.podloga) return false;
  if (Object.values(sp.L.wins).some(w => w.pin || w.title || arr(obj(w.st).notes).length || obj(w.st).note)) return false;
  return [UKLADY, DAWNE_UKLADY].some(U => U[sp.preset] && ksztaltUkladu(sp.L) === wzorUkladu(U[sp.preset]));
}
/* An untouched layout of before becomes today's; what its windows held goes with them by their kind. The windows' names are the same on every device, so two
   of them renewing by themselves say the same thing and not two (mergeStores). A layout with his hand in it stays, and he is asked once (nowyUklad, 50-shell.js) */
function odnowStartowe(st) {
  let ile = 0;
  for (const sp of arr(st.spaces)) {
    if (!sp || !DAWNE_UKLADY[sp.preset] || !startowy(sp) || ksztaltUkladu(sp.L) !== wzorUkladu(DAWNE_UKLADY[sp.preset])) continue;
    const zajete = new Set(st.spaces.flatMap(x => (x === sp ? [] : [...Object.keys(x.L.wins), ...arr(x.L.closed).map(c => c.id)]))), byly = Object.entries(sp.L.wins); let i = 0;
    const L2 = zUkladu(UKLADY[sp.preset], () => { let id; do id = 'u' + sp.preset + ++i; while (zajete.has(id)); return id; });
    for (const [id, w] of Object.entries(L2.wins)) { const d = byly.find(([, x]) => x.type === w.type); if (!d) continue; w.st = d[1].st || {}; w.z = d[1].z ?? w.z; if (st.views && st.views[d[0]]) st.views[id] = st.views[d[0]]; }
    sp.L = { ...sp.L, tree: L2.tree, wins: L2.wins, focus: null }; ile++;
  }
  return ile;
}
/* The first time a browser meets his state in the house (55-feedback.js, domPrzyjmij): what it holds is mostly the starting layouts, which
   the house simply replaces. Taken for his own work, they won over his real layouts and went back to the house: after a first look at
   Jaskinia on a phone the layout on his computer was the starting one (Fable's audit and proby/reka/nowe-urzadzenie.cjs, 23 Dec).
   Only this browser's untouched layouts give way without a word; what stands in the house never does. A layout there may carry the mark and
   still be his: a search in the Kataster or a filter takes no step in the history, so a guest who closed one window here won over it on every
   device (a second line, 24 Dec). */
function pierwszyPrzodek(nasz) {
  return { spaces: asMap(nasz.spaces.filter(startowy).map(doPorownania)), order: nasz.spaces.map(s => s.id), notes: {}, views: {}, saved: {}, trash: {} };
}
/* What a browser was born with, a signature of each layout, kept past a reload. At the first meeting whatever here is neither that nor in the
   merged state goes into a copy, also what takes no step in the history: a filter, a search, the order of the tabs. A browser nobody touched
   makes no copy: each one pushes an older one out of the ten, here and in the house (the same second line) */
const KEY_UR = 'jaskinia:urodzony';
/* a layout without what its windows write into it by themselves at the first drawing (folded panels, empty filters, the wall laying out its cards, the
   key of a work a game begins); a thing this does not know yet only costs one copy more */
function bezSamych(v) {
  const sp = JSON.parse(v), nic = (x, d) => JSON.stringify(x) === JSON.stringify(d), puste = o => o && !Object.keys(o).length; delete sp.L.focus;
  if (!sp.L.lens) delete sp.L.lens; if (puste(sp.L.closed)) delete sp.L.closed; // repair() adds them at the next start
  if (nic(sp.L.stats, { range: '28', fams: [] })) sp.L.stats = {};
  for (const w of Object.values(sp.L.wins)) {
    const st = w.type === 'sciana' && sp.start === 1 ? { notes: obj(w.st).notes } : obj(w.st); w.st = st;
    for (const [k, p] of Object.entries(obj(st.panele))) if (p && p.zw === true) delete st.panele[k];
    if (nic(st.kat, { q: '', life: 'all', prob: 'all', sort: 'fam' })) delete st.kat;
    if (nic(st.feed, { feedOpen: false, feedAll: false })) delete st.feed;
    delete st.zywa; delete st.zywaGra; for (const k of ['panele', 'notes']) if (puste(st[k])) delete st[k];
  }
  return sig(sp);
}
function zapamietajUrodzenie(st) { const p = partsOf(st); lsSet(KEY_UR, JSON.stringify({ '': sig(p.order), ...Object.fromEntries(Object.entries(p.spaces).map(([k, v]) => [k, bezSamych(v)])) })); }
function cosGinie(nasz, po) {
  let u = {}; try { u = obj(JSON.parse(lsGet(KEY_UR) || '{}')); } catch { u = {}; }
  const a = partsOf(nasz), b = partsOf(po);
  return Object.entries(a.spaces).some(([k, v]) => b.spaces[k] !== v && u[k] !== bezSamych(v)) || (u[''] !== sig(a.order) && a.order.join('\n') !== b.order.join('\n'));
}
/* A page from before the desks (left open since yesterday) knows only the sign of what the house holds, and copies it into the memory the tabs share: into every tab, saved
   layout and thing in the trash. A sign is never a change, so before two stores are compared the side that has the things on a desk gives them to the one that has the sign;
   and the place of the eye over a desk, which such a page drops, stays. Before this every desk of the new tab stood empty with „Wczytuję pulpit…” (Fable's helper, 25 Dec) */
const golyPulpit = p => PODLOGA_OB(p) && !p.d && !p.start;
function golePulpity(x) { return !!x && typeof x === 'object' && Object.keys(x).some(k => (k === 'podloga' ? golyPulpit(x[k]) : golePulpity(x[k]))); }
function oddajPulpity(A, B) {
  let byl = false; const daj = (x, y) => { for (const k of Object.keys(x)) { const a = x[k], b = y[k]; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') continue; if (k !== 'podloga') daj(a, b); else if (golyPulpit(a) && PODLOGA_OB(b.d)) { x[k] = b; byl = true; } } };
  for (const m of ['spaces', 'saved', 'trash']) for (const [k, a] of Object.entries(A[m])) { const b = B[m][k]; if (b === undefined || a === b || !a.includes('"podloga":')) continue; const x = JSON.parse(a); byl = false; daj(x, JSON.parse(b)); if (byl) A[m][k] = JSON.stringify(x); }
  for (const [k, v] of Object.entries(B.views)) if (k.startsWith('p:') && A.views[k] === undefined && A.spaces[k.slice(2).replace(/:t$/, '')] !== undefined) A.views[k] = v;
}
/* What this page does not know it passes on untouched. A field added by a newer Jaskinia must not die because an older page, open since yesterday, wrote the state back without it: his
   settings and his own theme did (the second line, 25 Dec). What comes from outside wins, for here it was only ever carried */
const POLA_STANU = new Set(['v', 'cur', 'sel', 'spaces', 'notes', 'views', 'saved', 'trash', 'czytane', 'ust', 'rev', 'par']);
const polaNieznane = (...strony) => Object.fromEntries(strony.flatMap(s => Object.entries(obj(s))).filter(([k, v]) => !POLA_STANU.has(k) && v !== undefined));
/* One window stands on one desk. Carried to another one while his other device changed one of the two, it stood on both afterwards, or on neither: a desk changed on two sides is merged by itself and knows nothing
   of the next one (the second line, 25 Dec). It stands where it was carried to (to two places at once: where this tab has it), with what either side wrote in it. What stood double before is left alone */
function jednoOkno(spaces, ...strony) {
  const [b, o, t0] = strony.map(m => { const w = new Map(); for (const [k, v] of Object.entries(m)) { const L1 = JSON.parse(v).L; for (const [id, x] of Object.entries(L1.wins)) w.set(id, w.has(id) ? null : { k, x: JSON.stringify(x), f: arr(L1.floats).find(f => f.id === id) }); } return w; });
  for (const [id, p] of b) {
    const po = o.get(id), pt = t0.get(id), cel = p && po && pt && po.k !== pt.k ? (po.k !== p.k ? po : pt) : null, tu = cel && spaces.find(s => s.id === cel.k); if (!tu) continue;
    for (const s of spaces) if (s !== tu && s.L.wins[id]) closeWin(s.L, id);
    if (!tu.L.wins[id]) tu.L.floats.push(cel.f || { id, x: 0.22, y: 0.1, w: 0.5, h: 0.66, anchor: null });
    tu.L.wins[id] = JSON.parse(merge3({ x: p.x }, { x: po.x }, { x: pt.x }, a => a).out.x);
  }
}
/* returns { st, lost }: st is the merged store (this tab's cur and sel); lost lists what lost a real conflict, with the side
   it came from ('ours' or 'theirs'), so the caller can keep that side in an automatic copy. `zDomu`: the first meeting with the
   house, where his layouts from there win, because what wins here goes to every device he has */
function mergeStores(b0, ours, theirs, zDomu = false) {
  const B0 = b0 || { spaces: {}, order: [], notes: {}, views: {}, saved: {}, trash: {} };
  const O = partsOf(ours), T = partsOf(theirs); oddajPulpity(T, O); oddajPulpity(O, T);
  const sp = merge3(B0.spaces, O.spaces, T.spaces, zDomu ? (a, b) => b : a => a);
  // a starting layout he has closed for good is not in the house: touched here by a guest, it does not come back to every device (24 Dec)
  if (zDomu) for (const [k, v] of Object.entries(O.spaces)) if (PRESETS[k] && T.spaces[k] === undefined && sp.out[k] !== undefined) { delete sp.out[k]; sp.lost.push({ k, side: 'ours', v }); }
  const przegranePulpity = [], wKoszu = (k, kosz) => Object.values(kosz).map(v => JSON.parse(v)).filter(x => x.kind === 'space' && obj(obj(x.data).sp).id === k).sort((a, c) => (c.at || 0) - (a.at || 0));
  // The same desk on both sides and on neither before: it came out of the trash. One copy taken out by both is what both have grown from. When a copy still lies in the trash of one side, that side has its desk from
  // elsewhere (closed on two devices it lies there twice), and then only what stands on both is surely older; or a window one of them never had would count as closed (Grok Bot's seed 580, 25 Dec, and 5242)
  const przodekZKosza = k => {
    const l = wKoszu(k, B0.trash), oba = l.find(x => !O.trash[x.id] && !T.trash[x.id]); if (oba) return JSON.stringify(doPorownania(oba.data.sp));
    if (!l.length && !wKoszu(k, O.trash).length && !wKoszu(k, T.trash).length) return undefined;
    const sp0 = JSON.parse(O.spaces[k]), d = JSON.parse(T.spaces[k]).L, rz = L1 => obj(obj(obj(obj(L1.podloga).d).regula).dodane);
    for (const id of Object.keys(sp0.L.wins)) if (!d.wins[id]) closeWin(sp0.L, id); for (const id of Object.keys(rz(sp0.L))) if (!rz(d)[id]) delete rz(sp0.L)[id];
    return JSON.stringify(doPorownania(sp0));
  };
  if (zDomu) for (const x of sp.lost) if (x.side === 'ours') { const s0 = JSON.parse(x.v), tam = sp.out[x.k] && JSON.parse(sp.out[x.k]); if (s0.L.podloga && s0.L.podloga.d && JSON.stringify(s0.L.podloga) !== JSON.stringify(tam && tam.L.podloga)) przegranePulpity.push(s0); }
  if (!zDomu) for (const x of sp.lost.splice(0)) { // both sides changed one layout: merge it by window instead of choosing one whole
    const m = mergeSpace(B0.spaces[x.k] ?? przodekZKosza(x.k), O.spaces[x.k], T.spaces[x.k]);
    sp.out[x.k] = m.v;
    if (m.pulpit) przegranePulpity.push(m.pulpit);
    if (m.clash) sp.lost.push({ k: x.k, side: 'theirs', v: T.spaces[x.k] });
  }
  // Closed on one side and changed on the other: it stays, and with it what the closing side had done on it before. The one that kept it may never have seen that: a note written a moment before the closing stood
  // nowhere afterwards, for the desk taken out of the trash was merged as if this side had taken the note off (Grok Bot, 25 Dec, seed 580)
  if (!zDomu) for (const k of Object.keys(sp.out)) {
    const b = B0.spaces[k], o = O.spaces[k], t0 = T.spaces[k]; if (b === undefined || (o === undefined) === (t0 === undefined)) continue;
    const jest = o ?? t0, z0 = wKoszu(k, (o === undefined ? O : T).trash)[0], z = z0 && JSON.stringify(doPorownania(z0.data.sp)); if (!z || z === b || z === jest) continue;
    const m = mergeSpace(b, jest, z); sp.out[k] = m.v; if (m.pulpit) przegranePulpity.push(m.pulpit);
  }
  const nt = merge3(B0.notes, O.notes, T.notes, newerNote);
  // a note taken back from a tool in one tab or on one device stays taken, whichever side has the newer text (second line, 23 Dec)
  for (const [k, v] of Object.entries(nt.out)) {
    const z = m => (m[k] === undefined ? null : JSON.parse(m[k]).okna || []), b = z(B0.notes), o = z(O.notes), t0 = z(T.notes);
    if (!o || !t0 || !(o.length || t0.length)) continue;
    const ma = [...new Set([...o, ...t0])].filter(x => (o.includes(x) && t0.includes(x)) || (b && !b.includes(x))).sort(), { okna: _, ...n } = JSON.parse(v), w = JSON.stringify(ma.length ? { ...n, okna: ma } : n);
    if (w !== v) nt.out[k] = w;
  }
  const vw = merge3(B0.views, O.views, T.views, a => a);   // views are cameras and choices: this tab's win quietly
  const sv = merge3(B0.saved, O.saved, T.saved, a => a), tr = merge3(B0.trash, O.trash, T.trash, a => a);
  const ordO = O.order.join('\n') !== B0.order.join('\n');  // this tab reordered its tabs: its order wins
  const pref = ordO ? O.order : T.order, rest = ordO ? T.order : O.order;
  const ids = [...pref, ...rest].filter((id, i, a) => sp.out[id] && a.indexOf(id) === i);
  for (const id of Object.keys(sp.out)) if (!ids.includes(id)) ids.push(id);
  const parse = m => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, JSON.parse(v)]));
  const byAt = m => Object.values(m).map(v => JSON.parse(v)).sort((a, b) => (b.at || 0) - (a.at || 0));
  const st = { ...polaNieznane(ours, theirs), v: 2, cur: ours.cur, sel: ours.sel, spaces: ids.map(id => zCzesci(sp.out[id])), notes: parse(nt.out), views: parse(vw.out), saved: byAt(sv.out), trash: byAt(tr.out), czytane: czytaneRazem(ours.czytane, theirs.czytane), ust: ustRazem(ours.ust, theirs.ust), rev: theirs.rev || null, par: theirs.par || null };
  if (!zDomu) jednoOkno(st.spaces, B0.spaces, O.spaces, T.spaces);
  for (const s0 of przegranePulpity) pulpitDoZapisanych(st.saved, s0);
  const lost = [...sp.lost.map(x => ({ ...x, kind: 'space', name: JSON.parse(x.v).name })), ...nt.lost.map(x => ({ ...x, kind: 'note', name: noteTitle(JSON.parse(x.v).text) }))];
  return { st, lost };
}

/* ---------- older builds (v6.3) ----------
   Builds before v6.1 wrote their whole state on every hide of their tab, from memory, however old. GPT's real-browser
   runs on 18 Oct showed it: a v6 tab left open on the same address wrote its old notes over the ones a newer build had
   saved, and v6.1 even took that write in as if the other tab had changed them. Since v6.3 the live state has its own key,
   which older builds do not know, so they can no longer overwrite it. What an older tab still writes to its own key is
   kept whole in an automatic copy (nothing it holds is lost), and a note that is newer there than here comes in; nothing
   else from it is taken, because its layouts may be a day old. Jozz is told once, so he can close the old tab. */
function v2Seen() { try { return obj(JSON.parse(lsGet(KEY_V2SEEN) || '{}')); } catch { return {}; } }
/* A copy of what an older tab wrote. Every different state is kept: two older tabs may each hold a layout the other does
   not, and replacing the previous copy lost the first one (GPT-6 on PR #4, 19 Oct). The same state written again on
   the next hide adds nothing, and only the newest LEGACY_MAX such copies stay, so an old tab left open cannot push
   Jozz's own copies out of the ten. */
const LEGACY_MAX = 4;
function legacyCopy(from) {
  const why = t('ze starszej wersji Jaskini'), data = snapshotAll(from);
  const s0 = sig({ s: data.spaces, n: data.notes, z: data.saved.map(x => x.id) });
  const had = readBackups().find(b => b.sig === s0); // already kept, as this kind of copy or any other
  if (had) return had;
  const b = makeBackup(why, null, from);
  if (!b) return null;
  const list = readBackups();
  let n = 0;
  const trimmed = list.filter(x => x.why !== why || ++n <= LEGACY_MAX);
  if (trimmed.length !== list.length) writeBackups(trimmed);
  return b;
}
/* returns null when nothing new was written there, else { notes: [names taken in], kept: the copy or null } */
function legacyWrite() {
  const now = lsGet(KEY_V2), seen = v2Seen();
  if (now == null || now === seen.text) return null;
  let theirs = null;
  try { theirs = JSON.parse(now); } catch { theirs = null; }
  const since = seen.at || 0;
  lsSet(KEY_V2SEEN, JSON.stringify({ text: now, at: Date.now() }));
  if (!theirs || typeof theirs !== 'object' || !Array.isArray(theirs.spaces)) { rescue(now); return { notes: [], kept: null, broken: true }; }
  const kept = legacyCopy({ ...fromSnapshot(theirs), saved: arr(theirs.saved) });
  // newer there than here: written in the old tab after we last looked (or after this note changed here)
  const newer = Object.entries(obj(theirs.notes)).filter(([id, n]) => n && typeof n.text === 'string' && (store.notes[id] ? (n.upd || 0) > (store.notes[id].upd || 0) && n.text !== store.notes[id].text : (n.upd || 0) > since));
  if (newer.some(([id]) => store.notes[id])) makeBackup(t('z tej karty, przed notatkami ze starszej wersji'), null, store); // the text it replaces stays too
  const took = [];
  for (const [id, n] of newer) { store.notes[id] = { text: n.text, upd: n.upd || Date.now(), ...(store.notes[id] && store.notes[id].okna ? { okna: store.notes[id].okna } : {}) }; took.push(noteTitle(n.text) || t('notatka')); }
  if (took.length) persist();
  return { notes: took, kept };
}

/* ---------- writing ---------- */
let saveT = 0, saveProblem = null, onSaveProblem = null;
function persistNow() {
  clearTimeout(saveT);
  if (store && oknaSwoje && oknaSwoje()) dirty = true;
  if (store) oknaKartyZapisz();
  if (!storageOK || !store || !dirty) return; // nothing new here: an old copy never goes over a newer one
  const now = lsGet(KEY);
  if (now != null && now !== lastText && onForeign) onForeign(now); // another tab wrote first: merge, then write
  store.par = store.rev || null; store.rev = uid('r'); // this state, grown from the one this tab last shared
  const zapis = bezOkienKarty(store), txt = JSON.stringify(naDrut(zapis));
  let ok = lsSet(KEY, txt) === true;
  if (!ok) { trimBackups(Math.max(1, Math.floor(readBackups().length / 2))); ok = lsSet(KEY, txt) === true; }
  if (ok) { synced(txt, zapis); dirty = false; document.dispatchEvent(new CustomEvent('jk:stan')); }
  const p = ok ? null : 'full';
  if (p !== saveProblem) { saveProblem = p; onSaveProblem?.(p); }
}
function persist() { dirty = true; clearTimeout(saveT); saveT = setTimeout(persistNow, 250); }

/* ---------- snapshots: a whole Jaskinia in one object (copies, saved states, export) ---------- */
function snapshotAll(st = store) {
  const spaces = clone(st.spaces); for (const sp of spaces) if (sp && sp.L && sp.L.wins) bezZnakuLinku(sp.L);
  return { spaces, cur: st.cur, sel: st.sel, notes: clone(st.notes), views: clone(st.views), saved: clone(arr(st.saved)) };
}
function fromSnapshot(d) {
  d = obj(d);
  return { v: 2, cur: d.cur, sel: d.sel, spaces: arr(d.spaces), notes: obj(d.notes), saved: arr(d.saved), trash: [], views: obj(d.views) };
}
const sig = o => { const t0 = JSON.stringify(o); let x = 2166136261; for (let i = 0; i < t0.length; i++) { x ^= t0.charCodeAt(i); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36) + ':' + t0.length; };

/* ---------- automatic copies ---------- */
function readBackups() { try { return arr(JSON.parse(lsGet(KEY_BAK) || '[]')).filter(b => b && b.data && b.at); } catch { return []; } }
function writeBackups(list) {
  if (!list.length) return lsSet(KEY_BAK, '[]') === true; // asked to clear: cleared
  // when the browser's storage is full the oldest copies go first; if not even the newest one fits, the copies stored
  // before stay as they were (Feniks GPT on PR #4, 19 Oct: this then wrote "[]", and every earlier copy was gone)
  while (list.length) { if (lsSet(KEY_BAK, JSON.stringify(list)) === true) return true; list.pop(); }
  return false;
}
/* which copies stay when there are more than BAK_MAX: the five newest whatever they are, and of the older ones those made by themselves go first.
   A copy he made, or one made before something was deleted for good, may be the only place that holds it: a row of new devices used to push it
   out here and in the house (a second line, 24 Dec) */
const cennaKopia = b => /^(ręczna|przed usunięciem)/.test(b.why || '') || arr(obj(b.data).forgotten).length > 0;
function zostaja(list) {
  const l = list.slice();
  while (l.length > BAK_MAX) { let i = l.length - 1; while (i >= 5 && cennaKopia(l[i])) i--; l.splice(i >= 5 ? i : l.length - 1, 1); }
  return l;
}
function trimBackups(n) { const l = readBackups(); writeBackups(l.slice(0, Math.max(0, l.length - n))); }
/* `forgotten`: what is about to leave the trash for good. A copy holds the layouts, notes and views, not the trash, so
   the things deleted for good ride along in it; restoring that copy puts them back in the trash (GPT's review of v3
   found that the promise "it stays in the copy made now" was not true for layouts and saved states).
   Returns null when the copy could not be written: the caller must not delete then. */
/* A risky step makes its copy first, and does not happen when the copy cannot be written (the browser's storage is full):
   the rule deleting from the trash already followed (Feniks GPT on PR #4, 19 Oct: reset, import and restoring went on
   without a copy and without Cofnij). With no storage at all nothing could be kept anyway, so the step goes on. */
const noCopy = () => { jtoast(t('Nie udało się zrobić kopii, więc niczego nie zmieniłem. Pamięć przeglądarki jest pełna: wyeksportuj Jaskinię albo usuń stare kopie.')); return false; };
function makeBackup(why, forgotten, from = store) {
  if (!storageOK || !from) return null;
  const data = snapshotAll(from), list = readBackups(), s0 = sig({ s: data.spaces, n: data.notes, z: data.saved.map(x => x.id) });
  const keep = arr(forgotten).filter(Boolean).map(x => clone(x));
  if (list[0] && list[0].sig === s0) {
    if (why === 'auto' && !keep.length) return list[0];
    if (why !== 'auto') { list[0].why = why; list[0].at = Date.now(); }
    if (keep.length) list[0].data.forgotten = [...arr(list[0].data.forgotten), ...keep];
    return writeBackups(list) ? list[0] : null;
  }
  if (keep.length) data.forgotten = keep;
  const b = { id: uid('b'), at: Date.now(), why, sig: s0, n: data.spaces.length, data };
  list.unshift(b);
  return writeBackups(zostaja(list)) ? b : null;
}
/* the first one waits for something worth keeping: a copy of an untouched Jaskinia would only take one of the ten places, here and in the house */
function maybeAutoBackup() { const b = readBackups()[0]; if (b ? Date.now() - b.at > BAK_EVERY : Object.keys(store.notes).length || cosGinie(store, { spaces: [] })) makeBackup('auto'); }

/* ---------- saved layouts (Jozz saves them on purpose) ---------- */
function referencedNotes(spaces) { const used = new Set(); for (const sp of spaces) notesIn(sp.L, used); return Object.fromEntries([...used].filter(id => store.notes[id]).map(id => [id, store.notes[id].text])); }
function viewsOf(L0) { return Object.fromEntries(Object.keys(L0.wins).filter(id => store.views[id]).map(id => [id, clone(store.views[id])])); }
/* all that one layout needs to stand anywhere else, the same for a saved one and for a file: its notes, the zoom of its windows and the desks lying on it (59g-glebia.js),
   because by the time it is opened the inner desk may be long gone, or on another computer */
function spaceState(sp) {
  const w = glWnetrza(sp.L), all = [sp, ...Object.values(w)];
  return { name: sp.name, preset: sp.preset, purpose: sp.purpose || '', L: clone(sp.L), notes: referencedNotes(all), views: Object.assign({}, ...all.map(x => viewsOf(x.L))), ...(Object.keys(w).length ? { wnetrza: w } : {}) };
}
function saveSpaceState(sp, name) {
  // `space`: the layout it was saved from, so a renamed layout still finds its own saves (8 Dec; the owner, 18 Nov 21:34:
  // he copies a default, names it his own, saves what he likes and comes back to it)
  const it = { id: uid('z'), kind: 'space', name: name || sp.name, at: Date.now(), from: sp.name, space: sp.id, data: spaceState(sp) };
  store.saved.unshift(it);
  persist();
  return it;
}
function saveAllState(name) {
  const d = snapshotAll();
  const it = { id: uid('z'), kind: 'all', name, at: Date.now(), from: '', data: { ...d, notes: referencedNotes(store.spaces) } };
  store.saved.unshift(it);
  persist();
  return it;
}
/* a saved layout comes back with its own window ids; notes that were deleted for good come back from the saved text */
function layoutFromSaved(data, kopia = false) { // kopia: a new desk, whose pages of notes will be its own (notatkiOsobne, 59g-glebia.js)
  const L0 = clone(data.L);
  if (!validLayout(L0, TYPES)) return null;
  if (!kopia) for (const [id, text] of Object.entries(obj(data.notes))) if (!store.notes[id]) store.notes[id] = { text, upd: Date.now() };
  return remapLayout(L0, new Set(), obj(data.views));
}

/* ---------- trash ---------- */
function toTrash(kind, name, data, extra = {}) {
  const it = { id: uid('k'), kind, name, at: Date.now(), data: clone(data), ...extra };
  store.trash.unshift(it);
  if (store.trash.length > TRASH_MAX) store.trash.length = TRASH_MAX;
  persist();
  return it;
}

/* ---------- export / import ---------- */
function exportText(kind, sp) {
  const at = new Date().toISOString();
  if (kind === 'space') return JSON.stringify({ app: 'jaskinia', v: 2, kind: 'space', at, data: spaceState(sp) }, null, 1);
  return JSON.stringify({ app: 'jaskinia', v: 2, kind: 'all', at, data: { ...snapshotAll(), saved: store.saved } }, null, 1);
}
/* returns {kind, data} or throws an Error with a sentence for Jozz */
function parseImport(text) {
  let o;
  try { o = JSON.parse(String(text || '').trim()); } catch { throw new Error(t('To nie jest plik Jaskini: nie da się go odczytać jako JSON.')); }
  if (o && o.app === 'jaskinia' && (o.kind === 'space' || o.kind === 'all') && o.data) return o;
  if (o && Array.isArray(o.spaces)) return { app: 'jaskinia', v: o.v || 1, kind: 'all', data: o }; // a raw store (v1 or v2)
  throw new Error(t('To nie wygląda na układ Jaskini.'));
}
