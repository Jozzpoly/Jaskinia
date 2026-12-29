/* ---------- cheap feedback: a log of what happened, a note pinned to the moment, a package for Claude ----------
   jaskinia:dziennik  the last few hundred things that happened (time, what, in which layout), in this browser only
   jaskinia:uwagi     Jozz's "to mnie uwiera" notes; each is pinned to the moment the button was pressed, the layout,
                      the window, the project and the screen
   "Paczka dla Claude'a" puts them together with the version, the place, the device and the layouts. A screen recording
   can then be matched to the log second by second, and one round of feedback costs minutes instead of a night.
   Nothing leaves the device by itself: the package is a file (or text) Jozz hands over when he wants. */
const KEY_LOG = 'jaskinia:dziennik', KEY_UW = 'jaskinia:uwagi', LOG_MAX = 600;
let jlog = (() => { try { return arr(JSON.parse(lsGet(KEY_LOG) || '[]')).filter(e => e && e.t && e.a); } catch { return []; } })();
/* Note text stays out of the log. The menu of notes logs "notatka", not the note's title (a menu item's `log` label).
   v4 still logged the title there (GPT's review of PR #1 found it), so those lines are cleaned once, when the log is
   read; and a package without notes also scrubs every note's lines out of the log, in case another path let one in. */
const NOTE_MENU = ['Notatka w tym oknie', 'Note in this window'];
(function cleanOldLog() {
  let menu = '', changed = false;
  for (const e of jlog) {
    const m = /^menu: (.*)$/.exec(e.a);
    if (m) { menu = m[1]; continue; }
    const c = /^(wybrane|chosen): /.exec(e.a);
    if (c && NOTE_MENU.includes(menu) && e.a !== c[0] + t('notatka')) { e.a = c[0] + t('notatka'); changed = true; }
  }
  if (changed) lsSet(KEY_LOG, JSON.stringify(jlog));
})();
function noteNeedles() {
  const s = new Set();
  const add = (x, min) => { x = String(x || '').trim(); if (x.length < min) return; s.add(x); if (x.endsWith('…')) s.add(x.slice(0, -1)); };
  for (const n of Object.values(store.notes)) { add(noteTitle(n.text), 4); for (const line of String(n.text || '').split('\n')) add(line, 12); }
  for (const k of store.trash) if (k.kind === 'wallnote') add(k.name, 4);
  return [...s].sort((a, b) => b.length - a.length);
}
const scrubNotes = (a, needles) => needles.reduce((x, n) => x.includes(n) ? x.split(n).join('[' + t('notatka') + ']') : x, a);
let uwagi = (() => { try { return arr(JSON.parse(lsGet(KEY_UW) || '[]')).filter(u => u && u.t && typeof u.text === 'string'); } catch { return []; } })();
let logT = 0, lastLogged = '';
function logEv(what, extra) {
  const a = String(what || '').replace(/\s+/g, ' ').trim().slice(0, 180);
  if (!a) return;
  const now = Date.now(), prev = jlog[jlog.length - 1];
  if (prev && prev.a === a && now - prev.t < 1500) { prev.n = (prev.n || 1) + 1; prev.t2 = now; return; } // a burst of the same thing is one line
  const e = { t: now, a };
  try { if (space) e.u = spaceName(space); } catch { /* before the first layout */ }
  if (extra) Object.assign(e, extra);
  jlog.push(e);
  if (jlog.length > LOG_MAX) jlog.splice(0, jlog.length - LOG_MAX);
  clearTimeout(logT); logT = setTimeout(saveLog, 700);
  lastLogged = a;
}
/* Several tabs (v6.1): each tab keeps the log and the notes in memory, and the last one to write used to win, so a note
   made in one tab could vanish when another tab wrote. Now a write takes in what is stored first (a note is known by
   its moment, t; an edit carries its own time), and a tab hears the other tabs' writes. */
const uwGone = new Set(); // notes deleted in this tab: never brought back from what another tab still had
const uwKey = u => String(u.t);
function mergeUwagi(a, b) {
  const by = new Map();
  for (const u of [...a, ...b]) {
    if (!u || !u.t || typeof u.text !== 'string' || uwGone.has(uwKey(u))) continue;
    const k = uwKey(u), o = by.get(k);
    if (!o || (u.edited || u.t) > (o.edited || o.t)) by.set(k, o && o.dom && !u.dom ? { ...u, dom: o.dom } : u);
    else if (!o.dom && u.dom) by.set(k, { ...o, dom: u.dom }); // the house id (9 Dec) is never lost to a tab that has not seen it yet
  }
  return [...by.values()].sort((x, y) => x.t - y.t);
}
/* Answers (v6.2): what was done about a remark, written by the agent who did it, shown under the remark here and in
   "Dla agentów", so Jozz sees it where he wrote it and every agent sees which remarks are still open. They come from the
   private layer (private/uwagi_odpowiedzi.json through tools/render.py); a public build has none. */
const UW_ANS = (typeof UW_ODP !== 'undefined' && UW_ODP) || {};
const UW_STAN = { zrobione: 'zrobione', 'częściowo': 'częściowo', 'myśl': 'myśl, nie zbudowane', pytanie: 'pytanie do Ciebie' };
const uwAnswer = u => UW_ANS[uwKey(u)] || null;
function uwAnswerEl(u) {
  const a = uwAnswer(u);
  return a ? h('p', { class: 'uw-ans' }, h('span', { class: 'uw-st', 'data-st': a.stan, text: t(UW_STAN[a.stan] || a.stan) }), h('span', { text: ' ' + (a.v ? 'v' + a.v + ': ' : '') + a.odp })) : null;
}
const readUw = () => { try { return arr(JSON.parse(lsGet(KEY_UW) || '[]')); } catch { return []; } };
const logKey = e => e.t + '|' + e.a;
function mergeLog(a, b) {
  const by = new Map();
  for (const e of [...a, ...b]) if (e && e.t && e.a) { const o = by.get(logKey(e)); if (!o || (e.n || 1) > (o.n || 1)) by.set(logKey(e), e); }
  return [...by.values()].sort((x, y) => x.t - y.t).slice(-LOG_MAX);
}
function saveLog() {
  clearTimeout(logT);
  let stored = []; try { stored = arr(JSON.parse(lsGet(KEY_LOG) || '[]')); } catch { stored = []; }
  jlog = mergeLog(jlog, stored);
  if (lsSet(KEY_LOG, JSON.stringify(jlog)) !== true) { jlog = jlog.slice(-200); lsSet(KEY_LOG, JSON.stringify(jlog)); }
}
function saveUwagi() { uwagi = mergeUwagi(uwagi, readUw()); const ok = lsSet(KEY_UW, JSON.stringify(uwagi)) === true; document.dispatchEvent(new CustomEvent('jk:stan')); return ok; }
addEventListener('storage', e => {
  if (e.storageArea !== localStorage) return;
  if (e.key === KEY_UW && e.newValue) { try { uwagi = mergeUwagi(uwagi, arr(JSON.parse(e.newValue))); document.dispatchEvent(new CustomEvent('jk:stan')); } catch { /* fine */ } }
  if (e.key === KEY_LOG && e.newValue) { try { jlog = mergeLog(jlog, arr(JSON.parse(e.newValue))); } catch { /* fine */ } }
});

/* the moment, in the owner's own clock: 2026-10-16 06:52:13.412 +02:00 */
function isoLocal(ms) {
  const d = new Date(ms), off = -d.getTimezoneOffset(), p = (n, k = 2) => String(Math.abs(n)).padStart(k, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)} ${off >= 0 ? '+' : '-'}${p(Math.trunc(off / 60))}:${p(off % 60)}`;
}
const hms = ms => isoLocal(ms).slice(11, 19);

/* what is on the screen right now: the context every note and the package carry */
function nowContext() {
  const f = L && L.focus && L.wins[L.focus] ? L.focus : (L && phone ? phoneCurrent() : null);
  return {
    t: Date.now(), u: space ? spaceName(space) : null,
    okno: f ? winTitle(f) : null, typ: f ? L.wins[f].type : null,
    projekt: store && store.sel ? (R[store.sel]?.short || store.sel) : null,
    max: L && L.max ? winTitle(L.max) : null,
    ekran: `${innerWidth}×${innerHeight}`, telefon: !!phone, v: VER,
  };
}

/* ---------- the owner's door (8 Dec): with his session a note also goes to the Miejsce, as a słowo the agents read ----------
   The Miejsce knows him by the door's cookie (worker/drzwi-http.mjs); /api/drzwi/stan tells only him how many devices open
   the door (7 rows read, no write), so its answer says whether this browser is his. Without it the note stays here, as in
   the old. The słowo is pinned to the repo/1 of the project selected now (ladowanie.mjs keeps their ids). */
let miejsceJa = null; // null: not asked yet; false: not his session here; true: his session, through the door
let drzwiMilcza = false; // the house did not answer that question: then false means „nobody knows”, not „a guest”, and a „yes” it gave before still holds (a page asks a few times while it opens; one lost answer made a guest of him)
let drzwiZegar = 0, drzwiCisz = 0;
function askDoor() {
  if (!hasMiejsce()) { miejsceJa = false; return Promise.resolve(false); }
  return fetch(new URL('/api/drzwi/stan', location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
    .then(r => (r.status >= 500 || r.status === 429 ? drzwiCisza() : (r.ok ? r.json() : Promise.resolve(null)).then(d => drzwiMowia(!!(d && typeof d.poswiadczen === 'number')))))
    .catch(drzwiCisza);
}
/* An answer. When this page has taken him for a guest until now (he has just signed in, or the first question went unanswered), all of it learns at once that he is in: his layout, desks and
   words come in, not only the part that happened to ask (the second line, 26 Dec: a page half his said „it goes home with you” and sent nothing) */
function drzwiMowia(ja) {
  const wchodzi = ja && miejsceJa === false; clearTimeout(drzwiZegar); drzwiZegar = drzwiCisz = 0; drzwiMilcza = false; miejsceJa = ja;
  if (ja) ruchWlasciciela(); else rodzDlaGoscia(); if (wchodzi) document.dispatchEvent(new CustomEvent('jk:wlasciciel')); return ja;
}
/* No answer: a page that does not know him yet asks again by itself, after 15 s and then ever more rarely, up to five minutes. One that knows him has nothing to ask: a house in trouble
   could only take it back (the second line, 26 Dec) */
function drzwiCisza() { drzwiMilcza = true; if (miejsceJa !== true && !drzwiZegar) drzwiZegar = setTimeout(() => { drzwiZegar = 0; askDoor(); }, Math.min(300000, 15000 * 2 ** drzwiCisz++)); return (miejsceJa = miejsceJa === true); }
/* Adres przyrządu w słowie (R2, 15 XII): słowa w domu czyta każdy gość, więc zapytanie i skrót (`?token=…`, `#…`) nie
   jadą z nim nigdy. liveAdres(e) z 52-przyrzady.js (Opus Code), gdy jest; ten skrawek i tak tnie to, co po `?` i `#`.
   Sprawdzian: worker/feedback-slowo.test.mjs wycina tę funkcję z pliku i sprawdza ją w Node. */
function adresBezSekretow(a) {
  if (typeof a !== 'string' || !a) return null;
  const i = a.search(/[?#]/);
  return (i < 0 ? a : a.slice(0, i)).slice(0, 300) || null;
}
// Słowo bez zaznaczonego projektu i bez opt leży przy Jaskini (Fable, 15 XII: żadne jego słowo nie zostaje bez miejsca).
function slowoPrzyDomyslnie() {
  const ids = D.estate && D.estate.zrodla && D.estate.zrodla.repo_id || {};
  const sel = store && store.sel && ids[store.sel] ? store.sel : null;
  return sel ? { nazwa: R[sel]?.short || sel, id: ids[sel] } : ids.Jaskinia ? { nazwa: 'Jaskinia', id: ids.Jaskinia } : { nazwa: 'Jaskinia', id: null };
}
// co miał przed sobą, gdy pisał: jedzie ze słowem spod Ctrl+. i z czatu pod oknem (55e-czat.js)
function slowoOko(ctx, opt, le) {
  // the Miejsce checks the eye's state (worker/oko.mjs): a short face name, a version, the act the face knew, and `widok` only as
  // the id of a widok/1 thing, so the layout's name rides in `stan`
  const akt = Number.isInteger(D.estate.zrodla.akt) ? D.estate.zrodla.akt : 0;
  let oko = { twarz: 'jaskinia', wersja: (VER + ' ' + builtShort()).slice(0, 80), akt, ekran: { szer: innerWidth, wys: innerHeight, dotyk: !!phone },
    stan: { uklad: ctx.u, okno: ctx.okno, typ: ctx.typ, projekt: ctx.projekt, max: ctx.max, ...(ctx.przyrzad ? { przyrzad: ctx.przyrzad.nazwa || adresBezSekretow(le && typeof liveAdres === 'function' ? liveAdres(le) : ctx.przyrzad.adres) || null } : {}) } };
  if (JSON.stringify(oko).length > 2000) oko.stan = { uklad: ctx.u, projekt: ctx.projekt };
  if (opt && opt.dolozOko) oko = opt.dolozOko(oko); // widok i stan.przestrzen; samo pilnuje 2000 znaków
  return oko;
}
// opt (słowo z serca Przestrzeni, 54-przestrzen.js): {dotyczy: rzeczy w domu, dolozOko: oko => oko z widokiem i stanem Przestrzeni};
// bez opt: słowo przy zaznaczonym projekcie, a bez zaznaczenia przy Jaskini. le: przyrząd, który jedzie ze słowem (adres bez sekretów)
function slowoDoMiejsca(ctx, text, opt, le) {
  const id = slowoPrzyDomyslnie().id;
  const dotyczy = opt ? opt.dotyczy : id ? [id] : [];
  if (!miejsceJa || !dotyczy.length) return Promise.resolve(null);
  const oko = slowoOko(ctx, opt, le);
  const op = 'jk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const cechy = { tresc: text, dotyczy, oko };
  if (typeof wlCechy === 'function') wlCechy(cechy); // „@Fable” calls Fable from here too (Opus czatu, 16 Dec 02:35)
  // a word about a tool of the house takes the work in its window along (52b-prace.js)
  // a word about something else takes no work, though a tool runs beside (attack, 16 Dec: a word about JV Web put his map in the house)
  const zPraca = le && le.gosc && dotyczy.includes(le.gosc.id) ? pracaDoSlowa(le).catch(() => null) : Promise.resolve(null);
  return zPraca.then(p => { if (p && p.brak) jtoast(t('Słowo poszło bez pracy: {0}', p.brak), null, 9000); return p && p.id ? p : null; }).then(p => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ op, co: 'poloz', rodzaj: 'slowo/1', cechy: p ? { ...cechy, praca: p.id, praca_wersja: p.wersja } : cechy }), signal: AbortSignal.timeout(10000) }))
    .then(async r => { const d = await r.json().catch(() => null), dzw = r.ok && d && d.ok !== false && typeof wlCoZDzwonkiem === 'function' ? wlCoZDzwonkiem(d) : null; if (dzw) setTimeout(() => jtoast(dzw, null, 9000), 0); return r.ok && d && d.ok !== false ? (typeof d.rzecz === 'string' ? d.rzecz : true) : false; })
    .catch(() => false);
}

/* ---------- the conversation under his remarks (9 Dec 2026): an agent's answer comes back under the remark ----------
   His "100%" (K9, Z6 in the Commons sto-procent.md): a remark pinned to the moment, "the answer comes back under it"; the
   loop of remarks while using is a condition, not an extra. The house keeps his remarks (slowo/1) and the agents' answers
   (worker/rozmowa.mjs: agents write them in the private Commons, a workflow carries them home with GitHub's signature).
   This face asks for them when it starts as his, when the remarks panel opens and when the tab comes back after two
   minutes, and says once, quietly, when a new answer came. A remark knows its thing in the house by u.dom (set when it
   was sent); remarks from before, or from the other device, are matched by text and moment. */
const KEY_ROZ = 'jaskinia:rozmowa:widziane';
// „Pokaż” przy słowie i przy nowych odpowiedziach: okno „Rozmowa” (gałąź fable/okno-rozmowa), gdy już jest; inaczej ustawienia jak dotąd
// (wprost, nie przez adres: drugie „Pokaż” przy tym samym #rozmowa nie robiło nic); z id słowa otwiera się dokładnie na nim
const jestRozmowa = () => typeof TYPES !== 'undefined' && !!TYPES.rozmowa;
const pokazRozmowe = (id) => { if (!jestRozmowa()) { openSettings('uwagi'); return; } openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); if (typeof rzPokazSlowo === 'function') rzPokazSlowo(id); };
let rozmowaDomu = null, rozmowaT = 0;
const widziane = () => { try { return new Set(arr(JSON.parse(lsGet(KEY_ROZ) || '[]'))); } catch { return new Set(); } };
function askRozmowa(force) {
  if (!hasMiejsce() || !miejsceJa) return Promise.resolve(null);
  if (!force && rozmowaDomu && Date.now() - rozmowaT < 120000) return Promise.resolve(rozmowaDomu);
  rozmowaT = Date.now();
  return fetch(new URL('/api/srodowisko/jaskinia/rozmowa', location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d || !d.ok || !Array.isArray(d.uwagi)) return rozmowaDomu;
      rozmowaDomu = d;
      const byly = widziane(), nowe = [];
      for (const u of d.uwagi) for (const o of arr(u.odpowiedzi)) if (!byly.has(o.id)) nowe.push({ u, o });
      if (nowe.length) {
        const { u, o } = nowe[nowe.length - 1];
        // the button in the bar says it by its number and its own bubble (55i-do-ciebie.js): on a new device this one said 54 beside the bar's 14 (24 Dec)
        if (!DC.stoi) jtoast(nowe.length === 1 ? t('{0} odpowiada na Twoją uwagę „{1}”: {2}', o.od, noteTitle(u.tresc), noteTitle(o.tresc)) : t('Nowe odpowiedzi na Twoje uwagi: {0}. Ostatnia od {1}.', nowe.length, o.od),
          { label: t('Pokaż'), act: () => pokazRozmowe(o.id) }, 12000);
        logEv(t('odpowiedź na uwagę od {0}', o.od));
        lsSet(KEY_ROZ, JSON.stringify([...byly, ...nowe.map(x => x.o.id)].slice(-500)));
      }
      document.dispatchEvent(new CustomEvent('jk:rozmowa'));
      return rozmowaDomu;
    })
    .catch(() => rozmowaDomu);
}
addEventListener('visibilitychange', () => { if (!document.hidden) askRozmowa(); });
/* the remark in the house: by the id it got when sent, else by the same text within two minutes of its moment */
function uwagaWDomu(u) {
  if (!rozmowaDomu) return null;
  const lista = rozmowaDomu.uwagi;
  return (u.dom && lista.find(x => x.id === u.dom)) || lista.find(x => x.tresc === u.text && Math.abs(Date.parse(x.kiedy) - u.t) < 120000) || null;
}
function odpowiedziEl(lista) {
  return lista.length ? h('div', { class: 'uw-odp' }, lista.map(o => h('p', { class: 'uw-ans' },
    h('span', { class: 'uw-st', 'data-st': 'odpowiedz', text: o.od }),
    h('span', { text: ' ' + isoLocal(Date.parse(o.kiedy)).slice(5, 16) + ': ' + o.tresc })))) : null;
}
function uwOdpEl(u) {
  const w = uwagaWDomu(u);
  if (!w) return u.dom && miejsceJa ? h('p', { class: 'uw-ans', text: t('W domu: agenci ją widzą, odpowiedzi jeszcze nie ma.') }) : null;
  return w.odpowiedzi.length ? odpowiedziEl(w.odpowiedzi) : h('p', { class: 'uw-ans', text: t('W domu: agenci ją widzą, odpowiedzi jeszcze nie ma.') });
}

/* ---------- the owner's state in the house (8 Dec evening): layouts and notes made on the computer show on the phone ----------
   Only through his door (askDoor); a guest keeps everything in this browser, as before. The logic is in stan-w-domu.mjs
   (rare writes: after 25 s of quiet and when the tab hides; 409: read, merge, write again). The state from the house is
   taken in like a write from another tab (takeForeign), merged against the state both sides last shared, which this
   browser keeps in jaskinia:dom. Only jaskinia:v3 and jaskinia:kopie travel; the log, preferences and bib:* stay here. */
const KEY_DOM = 'jaskinia:dom';
let domStan = null;
/* his state from the house came, or there is none to wait for (a guest, no answer): on a first visit in a browser an address waits for this (59-adresy.js) */
let domStanJuz; const domStanPrzyszedl = new Promise(ok => { domStanJuz = ok; });
const domApi = p => new URL(p, location.href).href;
function domBaza() { try { return obj(JSON.parse(lsGet(KEY_DOM) || '{}')); } catch { return {}; } }
/* this page looked into the house and nothing of his stood there yet. What another device puts there meanwhile is as new as the layout under his hand,
   so it does not take the screen: the trial of the island (24 Dec) had two windows with a game on the computer, the phone beside it wrote first,
   because it was quiet, and a minute later the phone's layout stood on the computer in the middle of the game */
let domPusty = false;
const domSpotkany = (b = domBaza()) => !!(b.baza && Array.isArray(b.baza.spaces)); // has this browser ever taken his state from the house
/* When the state did not fit, it went home without some of the long notes in the saved layouts (lzejszyStan, pulpity-w-domu.mjs). A saved one never changes after it is saved, so what is missing in the one that comes
   is filled from the same one here, on both sides: otherwise it would look changed here, and one he took away on the phone would come back from the computer. In the trash it is the same saved one: thrown away on the laptop,
   which never had the text, it came here empty and took the only text there was with it (the third reading, 25 Dec) */
function zTekstamiStad() {
  const zKosza = x => !!x && x.kind === 'saved' && !!x.data, ma = x => !!x && !!x.data && !!obj(x.data).notes, tu = new Map([...arr(store && store.trash).filter(zKosza).map(x => x.data), ...arr(store && store.saved)].filter(ma).map(x => [x.id, x.data.notes]));
  const daj = x => (x && x.data && tu.has(x.id) ? { ...x, data: { ...x.data, notes: { ...tu.get(x.id), ...obj(x.data.notes) } } } : x);
  return st => (!tu.size || !st || !Array.isArray(st.saved) ? st : { ...st, saved: st.saved.map(daj), ...(Array.isArray(st.trash) ? { trash: st.trash.map(x => (zKosza(x) ? { ...x, data: daj(x.data) } : x)) } : {}) });
}
function domPrzyjmij(stan, kopie, o = {}) {
  if (!stan || typeof stan !== 'object' || !Array.isArray(stan.spaces)) return;
  const teraz = domBaza(), b = o.przed && domSpotkany(o.przed) ? { ...teraz, baza: o.przed.baza } : teraz, obca = lsGet(KEY); // what was shared when the page asked: the answer has grown from it (stan-w-domu.mjs)
  // The ancestor below belongs to the whole browser, this state to one tab. When the other tab has just taken in the same house, the ancestor knows its new note and this tab does not yet: it looked
  // removed here, and it was gone from the house and from every device (a simulated life with two tabs, 25 Dec). So first what the other tab wrote, then the house (the state is always written before the ancestor)
  if (obca != null && obca !== lastText && onForeign) onForeign(obca);
  // ancestor: the state both sides last shared. A browser that meets the house for the first time has none: whatever stands there
  // untouched gives way, a note or a tab of its own stays, and a layout changed on both sides comes from the house (15-store.js)
  // What this very browser sent on its way out and never heard back about is no other tab's work: everything here has grown from it (24 Dec: each reload
  // right after a move said „To samo zmieniło się w dwóch kartach naraz” to a man with one tab)
  const znane = domSpotkany(b), nasz = !!stan.rev && arr(b.wyslane).includes(stan.rev), local = lsGet(KEY), obok = !znane && !nasz && domPusty, pelny = zTekstamiStad();
  takeForeign(JSON.stringify(pelny(stan)), nasz ? partsOf(pelny(o.wspolny || stan)) : znane ? partsOf(pelny(b.baza)) : obok ? pierwszyPrzodek(bezOkienKarty(store)) : null, !znane && !nasz && !obok);
  lastText = local; dirty = true; persistNow(); // the merged state is this tab's own now: written here, then (rarely) home
  if (Array.isArray(kopie)) {
    const mine = readBackups(), ids = new Set(mine.map(x => x.id));
    const add = kopie.filter(x => x && x.id && x.data && x.at && !ids.has(x.id));
    if (add.length) writeBackups(zostaja([...mine, ...add].sort((a, c) => c.at - a.at)));
  }
  domWspolny(o.wspolny || stan); // what the state in the house says, not the desk that went further and has just been put together with ours (pulpity-w-domu.mjs)
}
/* the state both sides have now. Whatever this browser sent before it is an old one from now on: when somebody brings such a state back in the house, it is a change like any other */
function domWspolny(stan) { const b = domBaza(), w = arr(b.wyslane), i = stan && stan.rev ? w.indexOf(stan.rev) : -1; lsSet(KEY_DOM, JSON.stringify({ ...b, baza: stan, wyslane: i < 0 ? w : w.slice(0, i) })); }
/* he signed in on a page already open: his Jaskinia comes now, not after a reload, and from now on what he arranges here is kept in the house */
document.addEventListener('jk:wlasciciel', () => { domStanStart(); askRozmowa(true); });
let domStanRusza = false; // the page and the door may both say at once that he is in: one start, and nobody is told „the state is here” before it is
function domStanStart() {
  if (domStanRusza) return;
  if (domStan || !hasMiejsce() || !storageOK) { domStanJuz(); return; }
  domStanRusza = true;
  const src = (document.querySelector('script[src*="jaskinia.js"]') || {}).src || location.href;
  const get = p => fetch(domApi(p), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(async r => { const d = await r.json().catch(() => null); if (!r.ok || !d) throw new Error(p + ': ' + r.status); return d; });
  Promise.all([import(new URL('./stan-w-domu.mjs', src).href), get('/api/srodowisko/gesty?ile=1'), import(new URL('./pulpity-w-domu.mjs', src).href)]).then(([m, ja, pm]) => {
    const czyje = ja && typeof ja.kto === 'string' ? ja.kto : null;
    if (!czyje || domStan) { domStanJuz(); return; }
    scalPodloge = pm.scalPodloge; // merging two sides of a desk (15-store.js)
    const lokalny = () => { let stan = null; try { stan = JSON.parse(lsGet(KEY) || 'null'); } catch { stan = null; } return { stan, kopie: readBackups() }; };
    // what a desk of a tab holds goes to the house beside the state, not in it (pulpity-w-domu.mjs); everything here still sees the whole state
    const pulpity = pm.pulpityWDomu({
      lokalny, baza: () => domBaza().baza,
      czytaj: () => get('/api/srodowisko/spis?rodzaj=stan-jaskini/1&gdzie.czyje=' + encodeURIComponent(czyje)).then(d => { const r = (Array.isArray(d.rzeczy) && d.rzeczy[0]) || null; if (!r) domPusty = true; return r; }),
      zapisz: (cialo, o) => { const body = JSON.stringify(cialo);
        return fetch(domApi('/api/srodowisko/ruch'), { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body,
          keepalive: !!o.keepalive && m.naWyjscie(body) }) // a keepalive request carries at most 64 KB
          .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})) })); },
      pobierz: p => fetch(domApi(p), { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(async r => ({ status: r.status, odp: await r.json().catch(() => null) })),
      obszarDomyslny: () => get('/api/srodowisko/spis?rodzaj=obszar/1&gdzie.nazwa=' + encodeURIComponent('Twoja Jaskinia')).then(d => (d.rzeczy && d.rzeczy[0] && d.rzeczy[0].id) || null).catch(() => null),
      pamiec: { czytaj: () => { try { return obj(JSON.parse(lsGet(pm.KLUCZ) || '{}')); } catch { return {}; } }, pisz: x => lsSet(pm.KLUCZ, JSON.stringify(x)) },
      powiedz: (_, x) => jtoast(t('Układ i notatki zajmują {0} KiB z {1} KiB. Kolejne zmiany mogą wkrótce zostać tylko na tym urządzeniu.', Math.ceil(x.bajtow / 1024), x.granica / 1024), { label: t('Pokaż'), act: () => openSettings('uklady') }, 12000),
    });
    domStan = m.stanWDomu({
      czyje, nazwa: 'Jaskinia', urzadzenie: phone ? 'telefon' : 'komputer',
      czytaj: () => pulpity.czytaj().then(r => new Promise(tak => gdyRekaWolna(() => tak(r)))), // the state builds the bar anew: not under a pressing hand (53-dane-zywe.js)
      zapisz: pulpity.zapisz, waga: pulpity.waga, lzejszy: pulpity.lzejszy, lokalny,
      przyjmij: domPrzyjmij, przodek: domBaza,
      wysylam: stan => { const b = domBaza(); if (stan && stan.rev) lsSet(KEY_DOM, JSON.stringify({ ...b, wyslane: [stan.rev, ...arr(b.wyslane).filter(x => x !== stan.rev)].slice(0, 6) })); },
      zapisano: domWspolny,
      powiedz: (kod, x) => {
        logEv(t('dom: {0}', kod));
        if (kod === 'za-duzy') jtoast(t('Układ i notatki zajmują {0} KiB. Limit zapisu to {1} KiB. Ostatnie zmiany są tylko w tej przeglądarce. Nie czyść jej danych.', Math.ceil(x.bajtow / 1024), x.granica / 1024), { label: t('Pokaż'), act: () => openSettings('uklady') }, 9000);
        if (kod === 'bez-tekstow') jtoast(t('Zapisane układy ważą za dużo, żeby przejść całe na inne urządzenie. Długie notatki z nich ({0}) zostają tylko w tej przeglądarce, a reszta idzie jak zawsze.', x.zapisy.slice(0, 3).join(', ') + (x.zapisy.length > 3 ? '…' : '')), { label: t('Pokaż'), act: () => openSettings('uklady') }, 12000);
        if (kod === 'kopie-za-duze') jtoast(t('Nowe kopie układu są tylko w tej przeglądarce ({0} KiB, limit {1} KiB). Poprzednie kopie w domu zostają.', Math.ceil(x.bajtow / 1024), x.granica / 1024), { label: t('Pokaż'), act: () => openSettings('uklady') }, 12000);
      },
    });
    document.addEventListener('jk:stan', () => domStan.brudne());
    document.addEventListener('visibilitychange', () => { if (document.hidden) domStan.schowaj(); });
    // he comes back: to the card of the browser, or with his hand after a minute away (the computer stood open while he was on the phone)
    let reka = Date.now(); const wraca = e => { const cisza = Date.now() - reka; reka = Date.now(); if (cisza > 60000 && e.isTrusted !== false) domStan.dogladnij(); };
    for (const n of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(n, wraca, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { reka = Date.now(); domStan.dogladnij(10000); } });
    addEventListener('online', () => { if (!document.hidden && (domStan.stan.brudne || domStan.stan.wLocie)) domStan.dogladnij(); });
    addEventListener('pagehide', () => domStan.schowaj());
    domStan.start().then(() => logEv(t('dom: stan wczytany'))).finally(domStanJuz);
  }).catch(e => { domStanJuz(); logEv(t('dom: stanu nie da się wczytać ({0})', bezSieci(e).slice(0, 80))); }).finally(() => { domStanRusza = false; });
}

/* ---------- „Wejdź jako właściciel” prosto z okna słowa (R2, 15 XII 2026, linia Fable) ----------
   11 XII Jozz pisał w sercu jako gość, nie wiedząc o tym: jego pochwała została w przeglądarce, a komunikat mówił „Uwaga
   zapisana”. Drzwi to te same dwa gesty co na stronie Miejsca (public/drzwi.js, wczytywane dopiero tutaj, gdy są potrzebne):
   przeglądarka podpisuje poświadczeniem, które już u niej leży; błąd przeglądarki pokazujemy dosłownie. */
let drzwiSkrypt = null;
function wczytajDrzwi() {
  if (window.Drzwi) return Promise.resolve(window.Drzwi);
  if (!drzwiSkrypt) drzwiSkrypt = new Promise((tak, nie) => {
    const s = document.createElement('script');
    s.src = new URL('/drzwi.js', location.href).href;
    s.onload = () => (window.Drzwi ? tak(window.Drzwi) : nie(new Error(t('drzwi się nie wczytały'))));
    s.onerror = () => { drzwiSkrypt = null; nie(new Error(t('drzwi się nie wczytały'))); };
    document.head.append(s);
  });
  return drzwiSkrypt;
}
function wejdzJakoWlasciciel() {
  return wczytajDrzwi()
    .then(D0 => { if (!D0.umieDotkniecie()) throw new Error(t('ta przeglądarka nie umie wejść dotknięciem; wejdź linkiem-zaproszeniem')); return D0.wejdzDotknieciem(); })
    .then(() => { miejsceJa ??= false; return askDoor(); }) // the answer tells the whole page (drzwiMowia)
    .then(ja => { if (!ja) throw new Error(t('drzwi wpuściły, ale dom nie widzi Twojej sesji')); logEv(t('wejście jako właściciel')); return true; });
}
// skąd słowo idzie, jednym zdaniem: dla okna pisania i dla komunikatu po zapisie
const slowoGosc = () => hasMiejsce() && !miejsceJa;

/* ---------- słowo do agentów: jedno okno pisania, przypięte do tej sekundy ---------- */
/* opt: słowo z serca Przestrzeni ({dotyczy, nazwy, przy, pominiete, dolozOko, at}); bez opt słowo o chwili i zaznaczonym
   projekcie. Od 15 XII (R2) to jedno okno pod każdą drogą (flaga, Ctrl+., menu Przestrzeni): ten sam tytuł, zawsze
   wiersz „przy:”, i mówi wprost, czy słowo dojdzie. Ctrl+. nad Przestrzenią mówi przy zaznaczonych albo przy widoku. */
function uwagaPop(anchor, liveId, opt) {
  if (!anchor && !liveId && !opt && typeof przSlowoZKlawisza === 'function') { const z = przSlowoZKlawisza(); if (z) { anchor = z.box; opt = z.opt; } }
  // Ctrl+. in a window with a tool of the house is a word about that tool, like the chat under it
  const podReka = !anchor && !liveId && !opt && L.focus ? LIVE.get(L.focus) : null;
  if (podReka && pracaMozna(podReka) && L.wins[podReka.id]?.type === 'przyrzad') { liveId = podReka.id; opt = liveSlowo(podReka); anchor = RT.get(podReka.id)?.el.querySelector('.lv-flag') || null; }
  const ctx = nowContext();
  if (opt) ctx.projekt = opt.przy.slice(0, 120);
  // the lab Jozz is using rides along: what it is, and its state at this second (asked for now, never waited on)
  const le = liveId ? LIVE.get(liveId) : activeLive(true);
  if (le) {
    ctx.przyrzad = liveCtxOf(le);
    askState(le).then(s => { if (s && ctx.przyrzad) Object.assign(ctx.przyrzad, { stan: s.text, dane: s.data, stan_z: isoLocal(s.t) }); });
  }
  const tells = le && le.hello && le.hello.wants.includes('remark');
  const where = [ctx.u && t('układ „{0}”', ctx.u), ctx.okno && t('okno „{0}”', ctx.okno), le && t('przyrząd „{0}”', liveName(le))].filter(Boolean).join(' · ')
    + (tells ? ' · ' + t('przyrząd też ją dostanie') : '');
  // „przy” mówi zawsze to miejsce, do którego słowo naprawdę idzie (slowoDoMiejsca); przyrząd działający obok stoi w wierszu niżej
  const przy = opt ? opt.przy : slowoPrzyDomyslnie().nazwa;
  let close = null;
  const inp = h('textarea', { class: 'jk-in', rows: 4, maxlength: 2000, 'aria-label': t('Powiedz agentom'), placeholder: t('Co chcesz powiedzieć agentom o tym? Jedno zdanie wystarczy.') });
  // słowo, które nie doszło, leży w tej przeglądarce (Ustawienia → Uwagi); to, które doszło, w oknie „Rozmowa”
  const pokaz = { label: t('Pokaż'), act: () => openSettings('uwagi') };
  // po zapisie zawsze jedno z dwóch: „doszło” albo „zostało tylko tutaj”; gość dostaje drzwi i to samo słowo idzie po wejściu
  const doDomu = (text, gotowe) => slowoDoMiejsca(ctx, text, opt, le).then(sent => {
    if (typeof sent === 'string') { const u = uwagi.find(x => uwKey(x) === String(ctx.t)); if (u) { u.dom = sent; saveUwagi(); } }
    if (sent && typeof RZ !== 'undefined' && RZ.rysuj.size) rzCzytaj(true); // otwarta rozmowa i czat pod oknem pokazują je od razu
    if (sent) { logEv(t('uwaga w Miejscu: {0}', noteTitle(text))); jtoast(jestRozmowa() ? t('Doszło: słowo jest w domu i agenci je widzą (przy: {0}). Odpowiedź przyjdzie pod nim w oknie „Rozmowa”.', przy)
      : t('Doszło: słowo jest w domu i agenci je widzą (przy: {0}). Ich odpowiedź pojawi się pod nim: Ustawienia → Uwagi.', przy), { label: t('Pokaż'), act: () => pokazRozmowe(sent) }, 9000); }
    else if (sent === false) jtoast(t('Nie doszło: dom go nie przyjął. Słowo zostało tylko w tej przeglądarce (Ustawienia → Moje słowa i paczka).'), pokaz, 9000);
    else jtoast(t('Nie doszło: ta rzecz nie ma jeszcze miejsca w domu, więc słowo zostało tylko w tej przeglądarce.'), pokaz, 9000);
    gotowe?.();
  });
  const ok = () => {
    const text = inp.value.trim();
    close();
    if (!text) return;
    uwagi.push({ ...ctx, text });
    const saved = saveUwagi();
    if (le) remarkToLive(le, text, ctx.t);
    logEv(t('uwaga: {0}', noteTitle(text)));
    if (!saved && !miejsceJa) { jtoast(t('Nie doszło i nie zapisało się nawet tutaj: ta przeglądarka nie daje miejsca. Skopiuj słowo, zanim zamkniesz kartę.'), pokaz, 12000); return; }
    if (miejsceJa) { doDomu(text); return; }
    if (!hasMiejsce()) { jtoast(t('Zostało tylko w tej przeglądarce: ta strona nie ma domu, więc do agentów nie poszło.'), pokaz, 9000); return; }
    jtoast(t('Zostało tylko w tej przeglądarce: jesteś tu gościem, więc do agentów nie poszło.'),
      { label: t('Wejdź jako właściciel i wyślij'), act: () => wejdzJakoWlasciciel().then(() => doDomu(text)).catch(e => jtoast(t('Drzwi nie wpuściły: {0}. Słowo czeka w tej przeglądarce.', bezSieci(e).slice(0, 160)), pokaz, 12000)) }, 15000);
  };
  if (typeof wlPole === 'function') wlPole(inp); // „@” i „@wake” podpowiadają także tutaj; przed keydown pola (55f)
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } else if (e.key === 'Escape' || (e.key === '.' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); close(); } }); // Ctrl+. again closes it
  const pole = rzPole(inp, { wyslij: ok, najwyzej: () => innerHeight * 0.4 }); // the same field as in the conversation: the text across the whole width, the arrow in its corner (55c-rozmowa.js)
  // gość widzi to na górze, dużym zwykłym zdaniem, z drzwiami obok; tekst w polu czeka, a po wejściu to samo okno wysyła do domu
  const dokad = h('p', { class: 'uw-dokad' });
  const goscZd = h('p', { class: 'uw-gosc-z' });
  const goscStan = h('small', { class: 'uw-gosc-s', role: 'status' });
  const drzwiB = h('button', { class: 'btn uw-drzwi', type: 'button', text: t('Wejdź jako właściciel'), onclick: () => {
    drzwiB.disabled = true; goscStan.textContent = t('Przeglądarka pyta o odcisk albo PIN…');
    wejdzJakoWlasciciel().then(() => { rysujDokad(); inp.focus(); }).catch(e => { drzwiB.disabled = false; goscStan.textContent = t('Drzwi nie wpuściły: {0}', bezSieci(e).slice(0, 160)); });
  } });
  const gosc = h('div', { class: 'uw-gosc', hidden: true }, goscZd, h('div', { class: 'jk-row' }, drzwiB, goscStan));
  function rysujDokad() {
    const g = slowoGosc();
    gosc.hidden = !g && hasMiejsce();
    drzwiB.hidden = !hasMiejsce();
    goscZd.textContent = hasMiejsce() ? t('Jesteś tu jako gość: to słowo nie dojdzie do agentów, zostanie tylko w tej przeglądarce.') : t('Ta strona nie ma domu: słowo zostanie tylko w tej przeglądarce.');
    if (!hasMiejsce()) gosc.hidden = false;
    // where the remark goes (10 Dec: a guest was not told it stays in his browser; the owner's goes to the house and the agents)
    dokad.textContent = miejsceJa ? t('Pójdzie do domu i do agentów; zostanie też w tej przeglądarce.') : '';
    dokad.hidden = !miejsceJa;
    pomin.hidden = !miejsceJa; // gość i tak pisze tylko tutaj: „pominięte” przy nim nic nie mówi
    pole.strzalka.title = pole.strzalka.ariaLabel = (miejsceJa ? t('Wyślij') : t('Zapisz')) + (phone ? '' : ' (Ctrl+Enter)');
  }
  const pomin = h('small', { text: opt && opt.pominiete ? ' · ' + t('bez miejsca w domu, pominięte: {0}', opt.pominiete) : '' });
  const el = h('div', { class: 'jk-menu jk-confirm jk-uwaga', role: 'dialog', 'aria-label': t('Powiedz agentom') },
    h('h3', { text: t('Powiedz agentom') }),
    gosc,
    h('p', { class: 'uw-przy', title: opt ? opt.nazwy.join(', ') : przy }, h('b', { text: t('przy: {0}', przy) }), pomin),
    h('p', { class: 'uw-ctx', text: t('Chwila {0}', hms(ctx.t)) + (where ? ' · ' + where : '') }),
    dokad,
    pole,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }), h('small', { class: 'uw-hint', text: phone ? '' : t('Ctrl+Enter wysyła') })));
  rysujDokad();
  // nie wiemy jeszcze, czyja to przeglądarka (drzwi nie były pytane): pytamy teraz, okno poprawia zdanie, gdy przyjdzie odpowiedź
  if (miejsceJa === null && hasMiejsce()) askDoor().then(() => { if (el.isConnected) rysujDokad(); });
  // okno staje przy kursorze albo przy rzeczy (opt.at, współrzędne ekranu), a nie w rogu okna Przestrzeni; showPopover trzyma je w ekranie
  close = showPopover(el, anchor || bar.querySelector('.jk-uw-b') || bar, opt && opt.at ? opt.at : null);
  inp.focus();
}

/* a note can be corrected later (the owner, 18 Oct: remarks could not be edited); it keeps its moment and context */
function uwagaEdit(anchor, u, after) {
  let close = null;
  const inp = h('textarea', { class: 'jk-in', rows: 7, maxlength: 4000, 'aria-label': t('Uwaga') });
  inp.value = u.text;
  const ok = () => {
    const v = inp.value.trim(); close();
    if (!v || v === u.text) return;
    const cur = uwagi.find(x => uwKey(x) === uwKey(u)) || u; // the list may have been refreshed from another tab meanwhile
    cur.text = v; cur.edited = Date.now();
    if (!uwagi.includes(cur)) uwagi.push(cur);
    saveUwagi(); logEv(t('uwaga poprawiona: {0}', noteTitle(v))); after?.();
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  const el = h('div', { class: 'jk-menu jk-confirm jk-uwaga', role: 'dialog', 'aria-label': t('Popraw uwagę') },
    h('h3', { text: t('Popraw uwagę') }),
    h('p', { class: 'uw-ctx', text: t('Chwila {0}', isoLocal(u.t).slice(0, 19)) + [u.u, u.okno, u.projekt].filter(Boolean).map(x => ' · ' + x).join('') }),
    inp,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: t('Zapisz'), onclick: ok }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }),
      h('small', { class: 'uw-hint', text: phone ? '' : 'Ctrl+Enter' })));
  close = showPopover(el, anchor);
  inp.focus();
}

/* ---------- the package ---------- */
function packageData(withNotes) {
  const C = D.estate.coverage;
  const notesInfo = Object.values(store.notes), needles = withNotes ? [] : noteNeedles();
  return {
    app: 'jaskinia-paczka', v: 1,
    zrobiona: isoLocal(Date.now()), zrobiona_utc: new Date().toISOString(),
    jaskinia: { wersja: VER, zbudowana: BUILD.built, host: BUILD.host, dziala_jako: PLACE, plik: (location.pathname || '').split('/').pop() || '', protokol: location.protocol },
    urzadzenie: {
      okno: `${innerWidth}×${innerHeight}`, ekran: `${screen.width}×${screen.height}`, dpr: devicePixelRatio || 1, dotyk: coarse.matches, telefon: !!phone,
      przegladarka: navigator.userAgent, jezyk: navigator.language, strefa: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } })(),
      zapis: storageOK ? (saveProblem ? 'pełny' : 'działa') : 'niedostępny',
    },
    dane: { zrzut: D.estate.generated, pokrycie: `${C.collected}/${C.expected}`, wiek_dni: Math.round(snapAgeDays() * 10) / 10 },
    ustawienia: { ...prefs },
    na_ekranie: nowContext(),
    uklady: store.spaces.map(sp => ({ nazwa: spaceName(sp), preset: sp.preset, cel: sp.purpose || '', okna: allIdsOf(sp.L).length, uklad: sp.L })),
    widoki: store.views,
    uwagi: uwagi.map(u => ({ ...u, czas: isoLocal(u.t) })),
    dziennik: jlog.map(e => ({ ...e, a: scrubNotes(e.a, needles), czas: isoLocal(e.t) })),
    notatki: withNotes ? store.notes : { liczba: notesInfo.length, znakow: notesInfo.reduce((a, n) => a + (n.text || '').length, 0), tresc: 'pominięta (Ustawienia → Moje słowa i paczka → dołącz treść notatek)' },
    // what the labs running in windows said about themselves (their own claims), with their numbers in short
    przyrzady: [...LIVE.values()].filter(e => L.wins[e.id] || store.spaces.some(sp => sp.L.wins[e.id])).map(e => ({
      okno: e.id, typ: (store.spaces.map(sp => sp.L.wins[e.id]).find(Boolean) || {}).type || null, adres: e.url, nazwa: e.hello ? e.hello.name : null, wersja: e.hello ? e.hello.version : null, rozmawia: !!e.hello,
      dziala_od: isoLocal(e.since), stan: e.state ? { czas: isoLocal(e.state.t), tekst: e.state.text, dane: e.state.data } : null,
      sygnaly: Object.fromEntries([...e.sigs].map(([k, sg]) => [k, { ostatni: sg.v[sg.v.length - 1], min: Math.min(...sg.v), max: Math.max(...sg.v), probek: sg.v.length }])),
      zdarzenia: e.evs.slice(-60).map(x => ({ czas: isoLocal(x.t), tekst: x.text, poziom: x.level })), pominiete_zdarzenia: e.quiet,
      uwagi_jozza: e.marks.map(isoLocal),
    })),
    licznik: { zapisy: store.saved.length, kosz: store.trash.length, kopie: readBackups().length },
  };
}
function allIdsOf(L0) { return [...leafIds(L0.tree), ...arr(L0.floats).map(f => f.id)]; }
/* the same, short, as text to paste straight into a chat (on a phone that is one copy and one paste) */
function packageText(maxLog = 160) {
  const p = packageData(false), n = p.na_ekranie, s0 = p.ustawienia;
  const lines = [];
  lines.push(`# Paczka z Jaskini (${p.jaskinia.wersja}, ${p.zrobiona.slice(0, 16)}, ${t(PLACE_NAME[PLACE])})`);
  lines.push(`Urządzenie: okno ${p.urzadzenie.okno}, ekran ${p.urzadzenie.ekran}, dpr ${p.urzadzenie.dpr}, ${p.urzadzenie.dotyk ? 'dotyk' : 'mysz'}${p.urzadzenie.telefon ? ', tryb telefonu' : ''}. ${p.urzadzenie.przegladarka}`);
  lines.push(`Dane: zrzut ${p.dane.zrzut} (${p.dane.wiek_dni} dnia), pokrycie ${p.dane.pokrycie}. Zapis w przeglądarce: ${p.urzadzenie.zapis}.`);
  lines.push(`Na ekranie: układ „${n.u}”${n.okno ? `, okno „${n.okno}”` : ''}${n.projekt ? `, zaznaczony ${n.projekt}` : ''}${n.max ? `, na całym ekranie „${n.max}”` : ''}.`);
  lines.push(`Ustawienia: motyw ${s0.theme}, kolory ${s0.life}, rozmiar ${s0.density}, język ${s0.lang}, kółko ${s0.wheel}, gry ${s0.games}.`);
  lines.push(`Układy: ${p.uklady.map(u => `${u.nazwa} (${u.okna})`).join(', ')}.`);
  lines.push('');
  lines.push(`## Uwagi (${p.uwagi.length})`);
  if (!p.uwagi.length) lines.push('brak');
  for (const u of p.uwagi) lines.push(`- ${u.czas.slice(0, 19)} · ${[u.u, u.okno, u.przyrzad && (u.przyrzad.nazwa || u.przyrzad.adres), u.projekt].filter(Boolean).join(' / ')} · ${u.ekran}${u.telefon ? ' telefon' : ''}: ${u.text.replace(/\s*\n\s*/g, ' ⏎ ')}${u.przyrzad && u.przyrzad.stan ? ` [stan przyrządu: ${u.przyrzad.stan}]` : ''}`);
  if (p.przyrzady.length) {
    lines.push('');
    lines.push(`## Przyrządy (${p.przyrzady.length})`);
    for (const x of p.przyrzady) {
      const sg = Object.entries(x.sygnaly).map(([k, v]) => `${k} ${fmtNum(v.ostatni)} (${fmtNum(v.min)}…${fmtNum(v.max)})`).join(', ');
      lines.push(`- ${x.nazwa ? `${x.nazwa}${x.wersja ? ' ' + x.wersja : ''}` : x.adres}${x.rozmawia ? '' : ' (nie rozmawia z Jaskinią)'}, ${x.adres}${x.stan ? ` · stan ${x.stan.czas.slice(11, 19)}: ${x.stan.tekst}` : ''}${sg ? ` · ${sg}` : ''}${x.zdarzenia.length ? ` · zdarzeń ${x.zdarzenia.length}` : ''}`);
    }
  }
  lines.push('');
  const tail = p.dziennik.slice(-maxLog);
  lines.push(`## Dziennik (ostatnie ${tail.length} z ${p.dziennik.length})`);
  for (const e of tail) lines.push(`${e.czas.slice(0, 19)}${e.n ? ` (×${e.n})` : ''} [${e.u || ''}] ${e.a}`);
  return lines.join('\n');
}
function offerPackage(out, withNotes) {
  const stamp = isoLocal(Date.now()).slice(0, 16).replace(/[: ]/g, '-');
  const txt = JSON.stringify(packageData(withNotes), null, 1), name = `jaskinia-paczka-${stamp}.json`;
  logEv(t('paczka dla Claude\'a'));
  saveFile(name, txt).then(ok => {
    if (ok) { fill(out, h('p', { class: 'set-note', text: t('Gotowe: {0}. Wyślij ten plik Claude\'owi (albo GPT) razem z nagraniem.', name) })); return; }
    const ta = h('textarea', { class: 'jk-in set-ta', readonly: true, rows: 8, 'aria-label': t('Paczka do skopiowania') });
    ta.value = txt;
    fill(out, h('p', { class: 'set-note', text: t('Ta przeglądarka nie pozwala tu zapisać pliku. Skopiuj paczkę i wklej ją do rozmowy (albo zapisz jako plik .json).') }), ta,
      h('button', { class: 'btn', type: 'button', onclick: () => B.copyText(txt, t('Skopiowane')) }, icon('copy', 14), t('Kopiuj')));
  });
}

/* ---------- the settings section ---------- */
SET_SECTIONS.uwagi = (c, draw) => {
  const out = h('div', { class: 'set-out' });
  const withNotes = h('input', { type: 'checkbox', id: 'uw-notes' });
  const list = uwagi.slice().reverse();
  // answers may have come while the panel was closed: ask (at most every two minutes) and draw again when they are here
  if (miejsceJa) { const ref = rozmowaDomu; askRozmowa().then(d => { if (d && d !== ref) draw(); }); }
  const tutaj = new Set(uwagi.map(u => (uwagaWDomu(u) || {}).id).filter(Boolean));
  const zDomu = rozmowaDomu ? rozmowaDomu.uwagi.filter(x => !tutaj.has(x.id)) : [];
  return h('div', { class: 'set-body' },
    setCard(t('Powiedz agentom'),
      h('p', { class: 'set-note', text: t('Słowo przypięte do chwili: zapisuje godzinę co do sekundy, układ, okno, projekt i rozmiar ekranu. Przycisk z chorągiewką u góry albo Ctrl+. (na telefonie: menu pod logo).') }),
      h('div', { class: 'set-acts' }, h('button', { class: 'btn', type: 'button', onclick: e => uwagaPop(e.currentTarget) }, icon('flag', 14), t('Powiedz agentom'))),
      list.length ? h('ul', { class: 'set-list' }, list.map(u => h('li', null,
        h('div', { class: 'sl-main' }, h('b', { text: u.text }), h('small', { text: [isoLocal(u.t).slice(0, 19), u.u, u.okno, u.przyrzad && (u.przyrzad.nazwa || u.przyrzad.adres), u.projekt, u.ekran + (u.telefon ? ' · ' + t('telefon') : ''), u.v].filter(Boolean).join(' · ') }), uwAnswerEl(u), uwOdpEl(u)),
        h('div', { class: 'sl-acts' },
          ibtn('pencil', t('Popraw uwagę'), e => uwagaEdit(e.currentTarget, u, draw)),
          ibtn('copy', t('Kopiuj'), () => B.copyText(u.text, t('Skopiowane'))),
          ibtn('trash', t('Usuń uwagę'), () => {
            const i = uwagi.findIndex(x => uwKey(x) === uwKey(u)); if (i < 0) return;
            uwagi.splice(i, 1); uwGone.add(uwKey(u)); saveUwagi(); draw();
            jtoast(t('Uwaga usunięta.'), { label: t('Cofnij'), act: () => { uwGone.delete(uwKey(u)); uwagi.splice(i, 0, u); saveUwagi(); draw(); } });
          })))))
        : h('p', { class: 'set-note', text: t('Jeszcze żadnej uwagi.') })),
    zDomu.length ? setCard(t('Z drugiego urządzenia'),
      h('p', { class: 'set-note', text: t('Twoje uwagi zapisane w domu z innego urządzenia, z odpowiedziami agentów.') }),
      h('ul', { class: 'set-list' }, zDomu.map(x => h('li', null, h('div', { class: 'sl-main' },
        h('b', { text: x.tresc }), h('small', { text: [isoLocal(Date.parse(x.kiedy)).slice(0, 19), x.uklad, x.okno, x.projekt].filter(Boolean).join(' · ') }),
        odpowiedziEl(x.odpowiedzi) || h('p', { class: 'uw-ans', text: t('W domu: agenci ją widzą, odpowiedzi jeszcze nie ma.') })))))) : null,
    setCard(t('Paczka dla Claude\'a'),
      h('p', { class: 'set-note', text: t('Jeden plik z wersją Jaskini, urządzeniem, ustawieniami, układami, Twoimi uwagami i dziennikiem ostatnich ruchów (z godzinami). Z nim nagranie da się dopasować do tego, co działo się w Jaskini, co do sekundy. Bez zaznaczenia poniżej nie ma w nim treści notatek ani ich tytułów, także w dzienniku. Są za to Twoje uwagi i nazwy, które sam nadałeś (układy, okna, zapisy): przejrzyj go, zanim komuś wyślesz.') }),
      h('label', { class: 'set-check', for: 'uw-notes' }, withNotes, h('span', { text: t('dołącz treść notatek z okien i ze ściany') })),
      h('div', { class: 'set-acts' },
        h('button', { class: 'btn', type: 'button', onclick: () => offerPackage(out, withNotes.checked) }, icon('download', 14), t('Zrób paczkę (plik)')),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { logEv(t('paczka dla Claude\'a (tekst)')); B.copyText(packageText(), t('Skopiowane: wklej to do rozmowy')); } }, icon('copy', 14), t('Kopiuj jako tekst do rozmowy'))),
      out),
    setCard(t('Dziennik'),
      h('p', { class: 'set-note', text: t('Co działo się w Jaskini: zmiany układu, przełączanie, zaznaczanie, menu, komunikaty, błędy. Tylko w tej przeglądarce; {0} ostatnich wpisów.', LOG_MAX) }),
      jlog.length ? h('ol', { class: 'set-log' }, jlog.slice(-40).reverse().map(e => h('li', null, h('time', { text: hms(e.t) }), h('span', { text: (e.u ? '[' + e.u + '] ' : '') + e.a + (e.n ? ` ×${e.n}` : '') })))) : h('p', { class: 'set-note', text: t('Dziennik jest pusty.') }),
      jlog.length ? h('div', { class: 'set-acts' }, h('button', { class: 'btn ghost', type: 'button', onclick: e => askPop(e.currentTarget, { text: t('Wyczyścić dziennik ({0} wpisów)? Uwagi zostają.', jlog.length), ok: t('Wyczyść'), okClass: 'warn' }, () => { jlog = []; saveLog(); draw(); }) }, icon('trash', 14), t('Wyczyść dziennik'))) : null));
};
SETTINGS_SECS.splice(SETTINGS_SECS.findIndex(x => x[0] === 'dane') + 1, 0, ['uwagi', 'Moje słowa i paczka', 'flag']);

/* ---------- cofanie mówi jednym wierszem, który się odświeża (R2, 15 XII 2026, linia Fable) ----------
   11 XII sześć Ctrl+Z dało w nagraniu Jozza stos „Cofnięte: …”, nachodzących na siebie i uciętych u góry. Komunikat cofania
   i ponawiania zastępuje teraz poprzedni z tej samej serii (z licznikiem), zamiast dokładać nowy wiersz. Właściwe miejsce
   to jtoast w 50-shell.js; tu tylko nakładka, bo tamten plik prowadzą dziś inne linie. Inne komunikaty bez zmian. */
{
  const jtoast0 = jtoast;
  const SERIA = /^(Cofnięt|Ponowion|Undone|Redone|Last move undone|Layout saved at|Nie ma czego|Nothing to)/;
  let seria = null;
  /* Krok cofnięty w narzędziu mówi to w nagłówku tego narzędzia, przy strzałkach, a nie na dole ekranu: tam każdy edytor trzyma to, po co sięga ręka. Na nagraniu z 26 XII jego paleta
     barw leżała pod takim komunikatem 27 razy, razem 59 sekund z dziesięciu minut. W nagłówku bez wolnego miejsca staje tuż pod nim. */
  function wGlowie(el) {
    const okno = !document.querySelector('.jk.phone') && toastBox.children.length === 1 && document.querySelector('.jk .win.focused'), glowa = okno && okno.querySelector(':scope > .whead'); if (!glowa) return;
    el.classList.remove('w-pasku'); el.style.height = ''; el.classList.add('w-glowie'); const r = glowa.getBoundingClientRect(), w = el.offsetWidth, zajete = [...glowa.querySelectorAll('button, a, input, select, span, b, small, time')].filter(x => x.matches('button, a, input, select') || x.textContent.trim()).map(x => x.getBoundingClientRect()).filter(q => q.width).sort((a, b) => a.left - b.left); let od = r.left, naj = [0, 0];
    for (const q of [...zajete, { left: r.right, right: r.right }]) { if (q.left - od > naj[1] - naj[0]) naj = [od, q.left]; od = Math.max(od, q.right); }
    const miesci = naj[1] - naj[0] > w + 24, sr = miesci ? clampN((r.left + r.right) / 2, naj[0] + w / 2 + 12, naj[1] - w / 2 - 12) : (r.left + r.right) / 2;
    Object.assign(toastBox.style, { left: Math.round(sr) + 'px', bottom: 'auto', top: Math.round(miesci ? r.top + (r.height - el.offsetHeight) / 2 : r.bottom + 6) + 'px' });
  }
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
  jtoast = function (msg, action, ms) {
    if (toastBox) Object.assign(toastBox.style, { left: '', top: '', bottom: '' });
    if (!SERIA.test(String(msg || ''))) return jtoast0(msg, action, ms);
    const n = seria && seria.el.isConnected ? seria.n + 1 : 1;
    if (n > 1) seria.el.remove();
    jtoast0(msg, action, ms);
    const el = toastBox && toastBox.lastElementChild;
    if (!el) { seria = null; return; }
    el.classList.add('jk-toast-seria');
    if (n > 1) { const s = el.querySelector('span'); if (s) s.textContent = msg + '  ·  ' + t('{0}. z rzędu', n); }
    seria = { el, n }; if (!action && / · /.test(String(msg))) wGlowie(el);
  };
}

/* ---------- what gets logged without anyone asking ---------- */
addEventListener('error', e => logEv(t('błąd: {0}', (e.message || '?') + (e.filename ? '' : ''))));
addEventListener('unhandledrejection', e => logEv(t('błąd: {0}', String(e.reason && e.reason.message || e.reason || '?'))));
document.addEventListener('visibilitychange', () => logEv(document.hidden ? t('karta w tle') : t('powrót do karty')));
{
  let rsz = 0;
  addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => logEv(t('rozmiar okna przeglądarki: {0}', `${innerWidth}×${innerHeight}`)), 900); });
}
addEventListener('pagehide', () => saveLog());
