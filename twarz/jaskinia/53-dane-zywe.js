/* ---------- live data from the house (A1, 10 Dec 2026, Opus Code, asked by Fable: "the open face learns about new facts
   without a reload, and the windows draw again") ----------
   ladowanie.mjs listens to the house (/api/srodowisko/zywe). When the house says the Jaskinia document changed (its
   fingerprint), the page fetches it once and hands it here; when only the moment of the last check with GitHub moved, it
   hands just that moment. New data go into the same objects the windows read (app.js, bibPrzyjmijDane); what the shell
   computed once at load (the freshest list, statistics, ranges) is computed again; then every window that is not running a
   page (a game, a tool) and is not under Jozz's hand is drawn again. A running page is never rebuilt for data. */
let kanalStan = null;           // null: no channel yet; 'na-zywo' | 'laczy' | 'zerwany' (ladowanie.mjs)
let ostatnieRysowanie = Date.now();
const RYSUJ_CO_MS = 30 * 60e3;  // relative ages and heat colours are drawn against the moment of the data: refresh them now and then

// windows that do not draw from the library data: a running page, the signals of a running tool, notes and settings
const NIE_Z_DANYCH = new Set(['notatki', 'ustawienia']);
const zDanych = (w) => { const T = typeOf(w); return !T.live && T.group !== 'live' && !NIE_Z_DANYCH.has(w.type); };
// a window Jozz is typing in (search, a remark) is drawn again only when he leaves it: new data never take the caret away
const czekaNaDane = new Set(), poPisaniu = [], pisze = (a = document.activeElement) => !!a && a !== document.body && (/^(TEXTAREA|SELECT)$/.test(a.tagName) || (a.tagName === 'INPUT' && !/^(checkbox|radio|range|button|color|file)$/.test(a.type)) || a.isContentEditable);
/* the same for what is built outside a window (a card on Start, on a desk): it waits until he has written what he writes */
function gdyNiePisze(f) { if (!pisze() && !poPisaniu.length) return void f(); poPisaniu.push(f); }
document.addEventListener('focusout', () => setTimeout(() => { while (poPisaniu.length && !pisze()) { try { poPisaniu.shift()(); } catch (e) { console.error(e); } } }, 0));
function przerysujOkno(id) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w || !zDanych(w)) return;
  const a = document.activeElement;
  if (pisze(a) && rt.el.contains(a)) { czekaNaDane.add(id); return; }
  czekaNaDane.delete(id);
  rt.key = null;
  refreshWin(id); // a busy window waits (setBusy), a hidden one is drawn when it shows up
}
document.addEventListener('focusout', () => setTimeout(() => gdyRekaWolna(() => { if (L) for (const id of [...czekaNaDane]) przerysujOkno(id); }), 0));
/* ---------- a hand that presses ----------
   What comes by itself (the house's state, fresh data, another tab) builds the bar, the tabs and the windows anew. When that fell
   between a press and its release, the browser saw another button under the hand, so there was no click and no word: „Zagraj”
   pressed right after opening did nothing (22 Dec, proby/reka/klik.mjs). So it waits until the hand lets go and its click is done.
   HAND_MAX: a long drag or a release the page never hears of does not keep the house out.
   An open menu is a hand too: the state of the house used to close it right under the cursor, a second or two after the page stood (25 Dec, a slow machine). It waits until he has chosen, at most MENU_MAX. */
const HAND_MAX = 8000, MENU_MAX = 30000, HAND_CLICK = 60; // the click of a finger comes a moment after it is lifted
let handDown = 0;
const naPozniej = [];
const rekaTrzyma = () => (handDown > 0 && Date.now() - handDown < HAND_MAX) || (!!openPop && Date.now() - openPop.od < MENU_MAX); // openPop: 50-shell.js
function gdyRekaWolna(f) {
  if (!rekaTrzyma() && !naPozniej.length) return void f();
  naPozniej.push(f);
  setTimeout(zrobOdlozone, HAND_MAX); if (openPop) setTimeout(zrobOdlozone, MENU_MAX);
}
function zrobOdlozone() {
  while (naPozniej.length && !rekaTrzyma()) { try { naPozniej.shift()(); } catch (err) { console.error(err); } }
}
function rekaPuscila() { handDown = 0; setTimeout(zrobOdlozone, HAND_CLICK); }
addEventListener('pointerdown', () => { handDown = Date.now(); }, true);
addEventListener('pointerup', rekaPuscila, true);
addEventListener('pointercancel', rekaPuscila, true);
addEventListener('blur', rekaPuscila); // the window's own: he went to another program with the button down

const przerysujDane = () => gdyRekaWolna(rysujDane);
function rysujDane() {
  if (!L) return; // before boot nothing is drawn yet: boot draws from the data as they are
  for (const id of allIds()) przerysujOkno(id);
  // a window of another tab is drawn anew when he goes there (25 Dec: the map kept the families and the numbers from before he left it)
  const tu = new Set(allIds()); for (const sp of store.spaces) for (const [id, w] of Object.entries(sp.L.wins)) { const rt = tu.has(id) ? null : RT.get(id); if (rt && zDanych(w)) rt.key = null; }
  ostatnieRysowanie = Date.now();
  renderSnap(); renderSelBox(); renderDock();
}

/* a new version of a game came while he is here (worker/wersje.mjs, minutes after an agent's push): Jaskinia says so once, and
   one click plays it, beside the one of this game he has open. The first versions of a project are no news, and neither is one
   whose page is still being built. */
const grajaceWersje = () => new Map(REPOS.map(r => [r.name, B.verPewne(r).map(v => v.commit)]));
function nowaWersja(przed) {
  for (const r of REPOS) {
    const byly = przed.get(r.name) || [], v = B.verDomyslna(r);
    if (byly.length && v && !byly.includes(v.commit)) return { r, v };
  }
  return null;
}
function powiedzNowaWersje(przed) {
  const n = L && nowaWersja(przed);
  if (!n) return;
  const obok = !phone && allIds().some(id => L.wins[id].type === 'gra' && (L.wins[id].pin || store.sel) === n.r.name);
  jtoast(t('Nowa wersja do zagrania: {0}, {1}', n.r.short, B.verLabel(n.v)), { label: obok ? t('Zagraj obok tej') : t('Zagraj'), act: () => B.HOOK.play(n.r, { wersja: n.v.commit, beside: obok }) }, 20000);
}

function jaskiniaPrzyjmij(n) {
  const przed = grajaceWersje();
  if (!B.przyjmijDane(n)) return false;
  rodzNoweDane(); // his families go over the ones the data came with (54e-rodziny.js)
  SNAP = B.SNAP;
  FRESH.splice(0, FRESH.length, ...REPOS.slice().sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0)));
  Object.assign(STAT, liczStat());
  RANGES.splice(0, RANGES.length, ...zakresy());
  przerysujDane();
  powiedzNowaWersje(przed);
  // the tools in windows hear "changed" (52-przyrzady.js); the document carries its act only when the house put it there
  const akt = n && n.estate && n.estate.zrodla && Number.isInteger(n.estate.zrodla.akt) ? n.estate.zrodla.akt : null;
  document.dispatchEvent(new CustomEvent('jk:akt', { detail: akt }));
  return true;
}

/* every act of the house, on the owner's own channel (ladowanie.mjs): nothing is read here, the act only goes on */
function jaskiniaAkt(n) {
  if (!Number.isInteger(n)) return;
  if (D.estate && D.estate.zrodla && !(D.estate.zrodla.akt >= n)) D.estate.zrodla.akt = n;
  document.dispatchEvent(new CustomEvent('jk:akt', { detail: n }));
}

function jaskiniaSprawdzone(iso) {
  const ms = Date.parse(iso || '');
  if (!Number.isFinite(ms)) return;
  if (D.estate.zrodla) D.estate.zrodla.sprawdzone = iso;
  if (B.ustawChwile(Math.floor(ms / 1000))) {
    SNAP = B.SNAP;
    const nowyDzien = Math.floor(SNAP / DAY) !== STAT.end;
    if (nowyDzien) { Object.assign(STAT, liczStat()); RANGES.splice(0, RANGES.length, ...zakresy()); }
    if (nowyDzien || Date.now() - ostatnieRysowanie > RYSUJ_CO_MS) { przerysujDane(); return; }
  }
  renderSnap();
}

function jaskiniaKanal(stan) {
  if (kanalStan === stan) return;
  kanalStan = stan;
  renderSnap();
  if (stan === 'na-zywo') document.dispatchEvent(new CustomEvent('jk:na-zywo')); // what was said while the channel was closed (a break, or before it opened) no act will tell of any more: whoever shows words reads once again
}

window.__JASK_DANE = { przyjmij: jaskiniaPrzyjmij, sprawdzone: jaskiniaSprawdzone, kanal: jaskiniaKanal, akt: jaskiniaAkt, obecni: lista => { if (typeof wlObecni === 'function') wlObecni(lista); } };
// what came before this script finished loading (ladowanie.mjs keeps it in a queue); after boot (90-start.js), which runs
// right after this file in the same script, so the windows exist when the data arrive
setTimeout(() => { for (const [co, x] of (window.__JASK_DANE_KOLEJKA || []).splice(0)) { try { window.__JASK_DANE[co](x); } catch (err) { console.error(err); } } }, 0);
// the bar says the age of the data in minutes, so it ticks even when the house is silent (a silent house is news too)
setInterval(() => { try { renderSnap(); } catch { /* the bar is not built yet */ } }, 30e3);
