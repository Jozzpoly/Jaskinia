/* ---------- przyrządy: the owner's labs and games running in a window ----------
   A window of type "przyrzad" (or "gra") holds a running page in an iframe, and Jaskinia never reloads it on its own:
   a theme or density change, a layout change, another layout and back, or a narrow window leave it loaded
   (types with `live: true`; see wantKey and HOOK.refresh in 50-shell.js). A language change still relaunches all of
   Jaskinia. Loaded is not always running: a page from another origin stops animating while its window is hidden with
   display:none (another layout), and size changes reach the page (docs/2026-10-16-szwy.md).

   A lab may talk to Jaskinia through a small, optional contract (docs/przyrzad/KONTRAKT.md):
     lab → Jaskinia   {jaskinia:1, type:'hello', name, version, wants:['remark']}   who it is
                      {jaskinia:1, type:'state', text, data}                         what is happening now
                      {jaskinia:1, type:'signals', values:{name: number}}            numbers to draw live
                      {jaskinia:1, type:'event', text, level}                        something happened (goes to the log)
                      {jaskinia:1, type:'flag'}                                      Ctrl+. pressed inside the lab
     Jaskinia → lab   {jaskinia:1, type:'hi', v:1}  {type:'state?'}  {type:'remark', text, at}  {type:'visible', visible}
   Messages are taken only from pages Jaskinia itself opened in a window. Everything a lab says is its own claim:
   Jaskinia shows it as text and never runs it.
   A tool an agent placed in the Miejsce (a guest, gosc/1) also gets questions with an id (contract okno/2: read): they go
   to the shared window host of the new Jaskinia, see "tools agents put in the Miejsce" below. */
const LIVE = new Map();           // window id → the running page in that window
const liveSubs = new Set();       // signal windows and status bars that redraw when an instrument says something
const LIVE_SPAN = 10 * 60e3, LIVE_PTS = 6000, LIVE_SIGS = 24, LIVE_EVS = 300, LIVE_DATA = 8192;
const KEY_LIVE_RECENT = 'jaskinia:przyrzady';
let pendingGuestExport = null; // jeden Blob oczekujący na jawny gest pobrania właściciela
const lstr = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
function smallData(v) {
  if (v === undefined || v === null) return null;
  try { const s = JSON.stringify(v); return s.length <= LIVE_DATA ? JSON.parse(s) : { za_duze: s.length }; } catch { return null; }
}
/* Was his hand in this very window a moment ago? document.activeElement cannot say it: after a click straight from one
   window's frame into another the browser goes on naming the first (a frame the page focused itself stays its focused element),
   so the box he ticked in one tool right after playing in another was refused (a hand on a local house, 23 Dec). The page in
   between knows (worker/okno-goscia.mjs): it stamps every word of its tool with reka, over whatever the tool wrote there.
   A tool at its own address has no such page, so nobody can say for it that a hand was there, and it never acts in his name
   (second line, 23 Dec: by the old measure it wrote a need for him while his hand was in another window).
   The browser remembers a hand for 5 s and does not say when it came. So once his hand is seen in another window (dotyk), the
   tool he left has to be touched again; what stays is a tool that lies about being touched in those few seconds. */
function zPosredniej(e) { try { const u = new URL(e.frame.src); return u.origin === location.origin && /^\/gosc(-okno)?\//.test(u.pathname); } catch { return false; } }
const liveHello = d => { const l = (x, n) => arr(x).filter(y => typeof y === 'string' && y.length < 50).slice(0, n); return { name: lstr(d.name, 60) || t('bez nazwy'), version: lstr(d.version, 40), wants: l(d.wants, 8), umie: l(d.umie, 12), programy: l(d.programy, 8) }; }; // what a tool says of itself: the same when it starts and when a new version takes its place (52d)
function rekaWOknie(e) { return !!(e && e.frame && zPosredniej(e)) && !e.rekaGdzieIndziej && Date.now() - (e.rekaT || 0) < 2000; } // 2 s: the way from the word to the answer
/* Which window he is in, no more. A game with its own address says it itself, so its word counts only while the mouse stands over its frame or the frame
   holds the keys: otherwise it could press keys in the windows bound with it. In his name (a write, a note, a link) it still never acts. */
const rekaTu = e => (zPosredniej(e) ? rekaWOknie(e) : !!(e && e.frame) && (e.frame.matches(':hover') || document.activeElement === e.frame));
/* his hand went straight from one frame into another, which the browser does not say: from now on it is not in the others until it touches them again.
   Whichever way the word of it came (dotyk from any tool of the house, praca/dotyk from one with a living work), a key he holds in the game beside goes on */
function rekaPrzyszla(e) { if (typeof wejscieReka === 'function') wejscieReka(e); for (const x of LIVE.values()) x.rekaGdzieIndziej = x !== e; ramkaReki = e.id; if (L.focus === e.id) return false; focusWin(e.id, true); return true; }
function liveOf(src) { for (const e of LIVE.values()) if (e.frame && e.frame.contentWindow === src) return e; return null; }
/* a game that says a commit for its version („JV Web 93965b10a5…”) goes by the name its version has in the house („JV Web · powtórz przejazd”) */
function liveName(e) { return !e.hello ? (e.title || hostOf(e.url)) : /^[0-9a-f]{7,40}$/i.test(e.hello.version || '') ? (e.title || e.hello.name) : e.hello.name + (e.hello.version ? ' ' + e.hello.version : ''); }
const DEMO_URL = 'pokaz:pilki'; // the demo lab carried inside the build (LAB_DEMO, docs/przyrzad/demo.html)
function hostOf(u) { if (u === DEMO_URL) return t('Piłki: pokaz kontraktu'); try { const x = new URL(u); return x.protocol === 'file:' ? x.pathname.split('/').pop() || u : x.host + (x.pathname.length > 1 ? x.pathname.replace(/\/$/, '') : ''); } catch { return u; } }
/* where the page of this window came from. A tool of the house has no origin and can go nowhere (worker/okno-goscia.mjs). A game has its own, and what is
   told to it in private (a work, an answer, his keys) goes to that address only: a page it moved on to in its frame hears nothing and changes nothing
   (the second line, 23 Dec: such a page read the whole work and wrote over it) */
const liveSkad = e => { if (e.url === DEMO_URL || guestPath(e.url)) return null; try { const o = new URL(e.url, location.href).origin; return o === 'null' ? null : o; } catch { return null; } };
const LIVE_POUFNE = /^(praca|rzecz$|wybor-pliku$|result$|restore$|wejscie$|miejsce$)/;
function liveTalk(e, msg) { try { e.frame.contentWindow?.postMessage({ jaskinia: 1, ...msg }, (LIVE_POUFNE.test(msg.type) && liveSkad(e)) || '*'); } catch { /* the page is gone */ } }
let liveRaf = 0, liveDirty = new Set();
function liveChanged(e) {
  liveDirty.add(e);
  if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; const d = [...liveDirty]; liveDirty = new Set(); for (const f of [...liveSubs]) for (const x of d) f(x); });
}

/* a renderer hands over the iframe it made; the entry lives as long as the window's content */
function attachLive(c, frame, url, title, gosc) {
  const id = c.id, old = LIVE.get(id);
  if (old?.exportFile && pendingGuestExport === old.exportFile) pendingGuestExport = null;
  const e = { id, frame, url, title: title || '', hello: null, state: null, sigs: new Map(), evs: [], marks: [], last: old ? old.last : 0, since: Date.now(), evT: [], quiet: 0, vis: null, waiting: [], gosc: gosc || null, newer: null, exportFile: null };
  LIVE.set(id, e);
  frame.addEventListener('load', () => {
    przyLoad(e, Date.now());
    e.since = Date.now(); greetLive(e); liveChanged(e); bokStan(); postojNowa(e);
  });
  liveOdejdzie(c, e);
  return e;
}
function liveOdejdzie(c, e) {
  c.onDispose(() => {
    if (e.exportFile && pendingGuestExport === e.exportFile) pendingGuestExport = null;
    if (e.gosc) guestMemory?.splucz(e.id).catch(() => {}); // the last state a tool gave goes to the disk before its window is gone
    if (LIVE.get(e.id) === e) { LIVE.delete(e.id); liveChanged(e); if (e.czekaNa !== undefined) zywaCzekaInaczej(ZYWE.get(e.zywa)); } // what this game waited for goes with it
  });
}
/* ---------- a game put aside (17 Dec 2026) ----------
   Astra built five blocks in Anvil, looked at another game in the same window, came back and found the three it starts with
   (15 Dec; the same on the live Jaskinia on 17 Dec). Every change of the project threw the running page away. Now it steps aside:
   it waits, hidden, in this very tab, and when he comes back to that game in that window it stands exactly as he left it.
   A hidden page from elsewhere draws nothing and, in Chromium, plays nothing (LIVE_CICHO), so a game put aside costs its
   memory and no more; the oldest goes first, and how many wait depends on the computer (odlozonych). Moving a frame without reloading it needs
   moveBefore; a browser without it does what it did before. Only pages from elsewhere: a tool of the house keeps its work by
   itself. Reloading the Jaskinia still starts a game anew: what outlives that is the game's own saving. */
/* <odlozone> */
const ODLOZONE = new Map(); // window id + address → { el, e }, the oldest first
const odlozonych = () => phone ? 0 : (navigator.deviceMemory || 4) >= 8 ? 4 : 2; // he shows a few games to somebody and comes back to one; each holds its memory and its picture on the graphics card
function sprzatnijOdlozone() {
  for (const [k, x] of ODLOZONE) if (ODLOZONE.size > odlozonych() || !oknoStan(x.e.id)) { ODLOZONE.delete(k); x.el.remove(); }
}
function odlozGre(e, el) {
  let polka = document.getElementById('jk-odlozone');
  if (!polka) { polka = h('div', { id: 'jk-odlozone', hidden: true }); document.body.append(polka); }
  if (e.gosc || !odlozonych() || !el.isConnected || typeof polka.moveBefore !== 'function') return false;
  const k = e.id + '|' + e.url;
  ODLOZONE.get(k)?.el.remove(); ODLOZONE.delete(k);
  try { polka.moveBefore(el, null); } catch { return false; }
  ODLOZONE.set(k, { el, e });
  e.vis = false; liveTalk(e, { type: 'visible', visible: false });
  sprzatnijOdlozone();
  return true;
}
// the game this window put aside a while ago comes back into it: the same page, under a new strip
function wrocDoGry(c, box, url) {
  const k = c.id + '|' + url, x = ODLOZONE.get(k);
  if (!x) return null;
  ODLOZONE.delete(k);
  try { box.moveBefore(x.el, null); } catch { x.el.remove(); return null; }
  LIVE.set(c.id, x.e); liveOdejdzie(c, x.e); if (x.e.czekaNa !== undefined) zywaCzekaInaczej(ZYWE.get(x.e.zywa));
  x.el.lastElementChild.replaceWith(liveBar(c, x.e));
  requestAnimationFrame(liveVisibility);
  return x;
}
/* </odlozone> */
/* <powitanie> */
/* A page says hello while it is still loading, so a hello that came before this load but after the navigation began is its
   own; one from a page that stood here earlier is forgotten (15 Dec: a game that had introduced itself was shown as silent).
   When the shell itself starts the navigation (e.navT set: "Uruchom od nowa") the rule is exact: a hello older than that moment
   is the old page's. Where it cannot know (the first load; a link followed inside the page) it keeps a hello from the last 3 s. */
function przyLoad(e, now) {
  const znamy = e.navT != null;
  const swoje = !!e.hello && (znamy ? e.helloT >= e.navT : now - e.helloT < 3000);
  if (e.loads && !swoje) { e.hello = null; e.state = null; }
  e.navT = null;
  e.loads = (e.loads || 0) + 1;
}
/* </powitanie> */
function trimSeries(s, now) {
  let cut = s.t.length - LIVE_PTS;
  while (cut < s.t.length && (cut < 0 ? now - s.t[0] > LIVE_SPAN : now - s.t[cut] > LIVE_SPAN)) cut = Math.max(cut, 0) + 1;
  if (cut > 0) { s.t.splice(0, cut); s.v.splice(0, cut); }
}
addEventListener('message', ev => {
  const d = ev.data;
  if (!d || typeof d !== 'object' || d.jaskinia !== 1 || typeof d.type !== 'string') return;
  const e = liveOf(ev.source);
  if (!e) return; // only pages Jaskinia itself opened in a window may talk to it
  if (!LIVE_SPEECH.includes(d.type)) { const skad = liveSkad(e); if (skad && ev.origin !== skad) return; } // and only the page it opened there, not one that came after it
  if (d.reka === true && zPosredniej(e)) { if (d.type === 'dotyk' || d.co === 'dotyk') e.rekaGdzieIndziej = false; if (!e.rekaGdzieIndziej) e.rekaT = Date.now(); }
  if (d.type === 'dotyk') { if (rekaWOknie(e) && L.wins[e.id]) { if (d.po) dotykKlawisze(e, d.po); else rekaPrzyszla(e); } return; }
  if (d.type === 'wymieniony') { // the house no longer serves this code (worker/okno-goscia.mjs): it put a newer version in between the list and this frame. Asked once for a frame, so a tool gone for good does not go round
    if (e.gosc && !e.wymieniony) { e.wymieniony = true; restartLive(e); }
    return;
  }
  if (d.type === 'umie') { if (arr(d.umie).includes('zakryte') && !e.zna) { e.zna = true; bokStan(); } return; } // a game that moves its own things from under the panel (50b-przy-oknie.js)
  if (d.type === 'praca') { zywaWiadomosc(e, d); return; } // the work of this tool lives here (52f-zywa-praca.js)
  if (d.type === 'skrytka') { skrytkaOkna(e, d); return; } // what it would rather not work out again (52o-skrytka.js)
  if (d.type === 'klawisze') { klawiszeCzlowieka(e, d); return; } // his own keys in this game (twarz/sterowanie.mjs)
  if (d.type === 'moduly' || d.type === 'moduly-wynik' || d.type === 'moduly-padl') { modulyWiadomosc(e, d); return; } // what a game is made of, and how a changed part went in (52m-moduly.js)
  if (d.type === 'wejscie') { wejscieOd(e, d); return; } // keys that go to the windows bound with this one (52i-wejscie.js)
  if (d.type === 'postoj') { postojSlyszy(e, d); return; } // a game says whether it stands while he writes (52n-postoj.js)
  if (d.type === 'played' || d.type === 'recorded') { if (jazdaUmie(e)) jazdaSlyszy(e, d); return; } // the same ride again (52l-przejazd.js)
  if (e.okno ? oknoWiadomosc(e, d) : graPyta(e, d)) return; // a window from the house, and a game that asks for a menu, a message or a question (52d-okno-rzecz.js)
  // a game gives back what it did not use: Ctrl+Z and Ctrl+Y on a living work, the same as everywhere (until 23 Dec they went nowhere), and a bare N and T, the panel and the shelf of the window under the hand (Fable's hand, 24 Dec: over a game both were silent). Its other keys are its own
  if (d.type === 'klawisz' && !e.okno && !d.alt && (d.ctrl || d.meta ? e.zywa && /^[zy]$/i.test(d.key) : !d.shift && /^[nt]$/i.test(d.key))) { oknoKlawisz(e, d); return; }
  if (d.type === 'skrot' && document.activeElement !== e.frame && !rekaWOknie(e)) return; // a key pressed in this very tool; that it was a key and not the tool itself, the page in between knows (worker/okno-goscia.mjs)
  if (d.type === 'skrot') { // keys pressed inside a tool of the house that belong to the window, not to the tool
    if (e.gosc && d.co === 'calosc') toggleMax(e.id);
    else if (d.co === 'skocz') skoczZOkna(e); // Ctrl+K in a tool is the same Ctrl+K, with what this very tool can do on top (59d-skocz.js)
    else if (e.gosc && d.co === 'wroc' && L.max === e.id && L.lens) toggleMax(e.id);
    return;
  }
  if (d.type === 'rzecz') { rzeczZOkna(e, d); return; } // a thing he carries out of this tool, and the answer of the one under his hand (58e-z-okna.js)
  if (d.type === 'polecenia') { polecenieOd(e, d); return; } // what this tool can do, asked for a moment ago (59d-skocz.js)
  if (d.type === 'panele') { if (rekaTu(e) || document.activeElement === e.frame) paneleOdNarzedzia(e, d); return; } // how he set the panels inside this tool: the window keeps it (48-panele.js); only from under his hand, a tool in the background sets nothing
  if (d.type === 'panele?') { if (rekaTu(e) || document.activeElement === e.frame) ukladyPaneliMenu(e, d); return; } // the right button on the bar of a panel: his layouts of this tool
  if (d.type === 'portret') { if (e.gosc) portretZOkna(e, d); return; } // the picture of a work, asked for a moment ago (52b-prace.js)
  if (d.type === 'wybor-pliku') { wyborPliku(e, d); return; } // „Obrazek z dysku…” chosen after a while of thinking (52d-okno-rzecz.js)
  if (e.gosc && d.type === 'wgraj') { oknoWgraj(e, d); return; } // a file he dropped on the window, to stay in the house
  if (e.gosc && d.type === 'read' && d.what === 'plik') { oknoPlik(e, d); return; } // a model, a picture, a sound that lies in the house (52d-okno-rzecz.js)
  if (e.gosc && !LIVE_SPEECH.includes(d.type) && (d.id !== undefined || GOSC_PYTANIA.includes(d.type))) { askHost(e, d); return; } // a guest's question goes to the window host
  const now = Date.now();
  if (d.type === 'hello') {
    const was = e.hello;
    if (d.czekam === true) liveTalk(e, { type: 'hi', v: 1, umie: ['praca', 'przejazd'] }); // a game that fetched our script after its page had loaded has missed the greeting (worker/klocki-podepnij.mjs)
    e.helloT = now;
    e.hello = liveHello(d);
    if (!was) { logEv(t('przyrząd {0} rozmawia z Jaskinią', liveName(e)), { przyrzad: e.hello.name }); rememberLive(e.url, liveName(e), null, e.gosc); } // the picker learns the lab's own name
    updateHead(e.id); postojNowa(e); graUczy(e);
  } else if (d.type === 'state') {
    e.state = { t: now, text: lstr(d.text, 240), data: smallData(d.data) };
    for (const f of e.waiting.splice(0)) f(e.state);
  } else if (d.type === 'signals') {
    if (!d.values || typeof d.values !== 'object') return;
    for (const [k0, v] of Object.entries(d.values).slice(0, LIVE_SIGS * 2)) {
      const k = lstr(k0, 32);
      if (!k || typeof v !== 'number' || !Number.isFinite(v)) continue;
      let s = e.sigs.get(k);
      if (!s) { if (e.sigs.size >= LIVE_SIGS) continue; s = { t: [], v: [] }; e.sigs.set(k, s); }
      s.t.push(now); s.v.push(v);
      trimSeries(s, now);
    }
  } else if (d.type === 'event' || d.type === 'blad') { // blad: a game at its own address says what it could not plug in (jk.podepnij); until 24 Dec it was sent and shown nowhere
    const text = lstr(d.type === 'blad' ? d.tekst : d.text, 200);
    if (!text) return;
    e.evs.push({ t: now, text, level: d.type === 'blad' ? 'blad' : ['info', 'uwaga', 'blad'].includes(d.level) ? d.level : 'info' });
    if (e.evs.length > LIVE_EVS) e.evs.splice(0, e.evs.length - LIVE_EVS);
    e.evT = e.evT.filter(x => now - x < 1000);
    if (e.evT.length < 4) { e.evT.push(now); logEv(t('przyrząd {0}: {1}', e.hello ? e.hello.name : hostOf(e.url), text), { przyrzad: e.hello ? e.hello.name : null }); }
    else e.quiet++; // a burst: kept in the instrument's own list, not in the log
  } else if (d.type === 'flag') {
    if (now - (e.flagT || 0) < 500) return; // the tool's own Ctrl+. and the one the house puts into its code answer one press
    e.flagT = e.last = now;
    slowoZOkna(e);
  } else return;
  liveChanged(e);
});

/* which instrument is Jozz using: the focused window, else the one he touched last in this layout */
function liveHere() { return [...LIVE.values()].filter(e => L.wins[e.id] && RT.get(e.id)?.space === space?.id); }
/* For a remark (strict): only a lab Jozz is in, or touched in the last two minutes; a note about the cadastre must not get
   pinned to a lab running in a corner. For the Sygnały window: the lab he used last, or the only one there is. */
function activeLive(strict) {
  const here = liveHere();
  if (!here.length) return null;
  const f = here.find(e => e.id === L.focus);
  if (f) return f;
  const best = here.slice().sort((a, b) => b.last - a.last)[0];
  if (best.last && Date.now() - best.last < (strict ? 2 : 15) * 60e3) return best;
  return strict ? null : here.length === 1 ? here[0] : best;
}
function touchLive(id) { const e = LIVE.get(id); if (e) e.last = Date.now(); }
// clicking into a lab moves the keyboard into its page; the parent only sees itself lose focus
addEventListener('blur', () => setTimeout(() => {
  const f = document.activeElement;
  if (!f || f.tagName !== 'IFRAME') return;
  const e = [...LIVE.values()].find(x => x.frame === f);
  if (e) { e.last = Date.now(); if (L.focus !== e.id && L.wins[e.id]) focusWin(e.id); }
}, 0));
/* the moment of the flag: ask the instrument for its state now, but never make Jozz wait for it */
function askState(e, ms = 400) {
  return new Promise(res => {
    if (!e || !e.hello) { res(e ? e.state : null); return; }
    let done = false;
    const fin = s => { if (!done) { done = true; res(s); } };
    e.waiting.push(fin);
    liveTalk(e, { type: 'state?' });
    setTimeout(() => fin(e.state), ms);
  });
}
function liveCtxOf(e) {
  if (!e) return null;
  return { okno: e.id, nazwa: e.hello ? e.hello.name : null, wersja: e.hello ? e.hello.version : null, adres: e.url, rozmawia: !!e.hello,
    stan: e.state ? e.state.text : null, dane: e.state ? e.state.data : null, stan_z: e.state ? isoLocal(e.state.t) : null };
}
/* ---------- a word left from a running window (15 Dec 2026) ----------
   His loop: he speaks at a thing, someone takes it, a new version comes, he plays it in a window and speaks on. A word said
   from a game's or a tool's window went to the project selected somewhere else, and with nothing selected it never left
   this browser, although the dialog promised the house and the agents. Now the window says what the word is about: the
   agent's tool that runs in it, the project of a "Gra" window or of a page from the project list, or the project the
   address belongs to. A page the house does not know goes with the selected project, else with the Jaskinia itself. With
   the word goes which version was under his hand: the tool's code, or the page's address without what may be private. */
/* <slowo-z-okna> (worker/slowo-z-okna.test.mjs runs this part by itself) */
const LIVE_PARAMY = /^(seed|ziarno|v|ver|wersja|build|scena|scene|swiat|world|mapa|map|level|poziom|tryb|mode|view|profile)$/i;
function liveAdres(e) { // an address for the house, whose words every guest can read: no tokens from "?", no paths of his disk
  let u; try { u = new URL(e.url); } catch { return String(e.url || '').slice(0, 60); }
  if (u.protocol === 'file:') return 'plik ' + decodeURIComponent(u.pathname.split('/').pop() || '');
  const q = [...u.searchParams].filter(([k, v]) => LIVE_PARAMY.test(k) && /^[\w.,:-]{1,40}$/.test(v)).map(([k, v]) => k + '=' + v);
  return (u.origin + u.pathname).replace(/\/+$/, '') + (q.length ? '?' + q.join('&') : '');
}
function liveProjekt(e) {
  const w = L.wins[e.id], n = w && (w.type === 'gra' ? w.pin || store.sel : w.st && w.st.project);
  if (n && R[n]) return R[n];
  const a = String(e.url || '').split(/[?#]/)[0].replace(/\/*$/, '/');
  return REPOS.filter(r => r.pages && a.startsWith(r.pages.replace(/\/*$/, '/'))).sort((x, y) => y.pages.length - x.pages.length)[0] || null;
}
function liveSlowo(e) {
  const w = L.wins[e.id], jestGra = !!(w && w.type === 'gra');
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, g = !jestGra && e.gosc ? guestNow(e.gosc.id) : null;
  const r = jestGra || !e.gosc ? liveProjekt(e) : null, zazn = store.sel && R[store.sel] ? R[store.sel] : null;
  const nazwa = !jestGra && e.gosc ? (g && g.tytul) || e.gosc.nazwa || liveName(e) : r ? r.short || r.name : liveName(e);
  const swoje = !jestGra && e.gosc ? e.gosc.id : r ? ids[r.name] || null : null; // the thing in the house this window runs
  const przyInnym = swoje ? null : zazn && ids[zazn.name] ? zazn.name : 'Jaskinia', dom = swoje || ids[przyInnym] || null;
  const kod = /\/gosc\/([0-9a-f]{12})/.exec(e.url || ''), mowi = e.hello ? liveName(e) : nazwa;
  // a page that neither speaks nor belongs to a project has no name but its address
  const wersja = [e.hello || e.gosc || r || e.title ? mowi : null, kod ? 'kod ' + kod[1] : liveAdres(e)].filter(Boolean).join(' · ').slice(0, 240);
  // which version of the project he had under his hand and what the game said of itself just then: a drive of 21 Nov came back to us
  // without its settings, and „ta lepsza” with no version hangs in the air. The version is the house's own thing (known by the address
  // that runs), while `przyrzad` holds what the page says it is: two witnesses. It rides in the eye, not in `dotyczy`, so his talk
  // about the project stays one talk.
  const goly = a => String(a || '').split(/[?#]/)[0].replace(/\/*$/, '/'), v = r ? B.versionsOf(r).find(x => goly(x.adres) === goly(e.url)) : null;
  const gra = { ...(v ? { wersja: v.id, commit: v.commit } : r && B.versionsOf(r).length && goly(r.pages) === goly(e.url) ? { wersja: 'glowna' } : {}), ...(r && !r.private && e.state && e.state.text ? { stan: e.state.text } : {}) }; // every guest reads the words: only his public worlds speak here
  const zGra = Object.keys(gra).length ? { gra } : {};
  return { dotyczy: dom ? [dom] : [], nazwy: [nazwa], pominiete: '',
    przy: swoje || !dom ? nazwa : t('{0} (w domu leży przy: {1})', nazwa, (R[przyInnym] && R[przyInnym].short) || przyInnym),
    dolozOko: oko => {
      const pelne = { ...oko, stan: { ...oko.stan, przyrzad: wersja, ...zGra } };
      return JSON.stringify(pelne).length <= 2000 ? pelne : { ...oko, stan: { projekt: nazwa.slice(0, 120), przyrzad: wersja, ...zGra } };
    } };
}
/* </slowo-z-okna> */
/* the dialog stands at the strip of that window, and when it closes the keys go back to the game */
/* keys go back to the game only when nobody took them on purpose: focus on the body, or still on the button that opened the dialog (Esc) */
function klawiszeDoGry(aktywny, opener) { return !aktywny || aktywny === document.body || (!!opener && aktywny === opener); }
function slowoZOkna(e, anchor) {
  const open = () => {
    if (LIVE.get(e.id) !== e) return;
    uwagaPop(anchor || RT.get(e.id)?.el.querySelector('.lv-flag') || null, e.id, liveSlowo(e));
    const el = openPop && openPop.el;
    if (!el) return;
    const opener = anchor || RT.get(e.id)?.el.querySelector('.lv-flag') || null;
    const mo = new MutationObserver(() => {
      if (el.isConnected) return;
      mo.disconnect();
      if (LIVE.get(e.id) === e && !openPop && klawiszeDoGry(document.activeElement, opener)) focusGame(e.id);
    });
    mo.observe(document.body, { childList: true });
  };
  if (document.fullscreenElement) document.exitFullscreen().then(open, open); else open(); // a fullscreen game would cover the dialog
}
/* the flag in the top bar, the line in its menu and Ctrl+.: while he is in a running window, the word is about what runs there */
function slowoTeraz(anchor) {
  const id = phone ? phoneCurrent() : L.focus, e = id ? LIVE.get(id) : null;
  if (e && !(!anchor && typeof przSlowoZKlawisza === 'function' && przSlowoZKlawisza())) { touchLive(e.id); slowoZOkna(e, anchor || null); return; }
  uwagaPop(anchor);
}
function remarkToLive(e, text, at) {
  if (!e) return;
  e.marks.push(at);
  if (e.marks.length > 200) e.marks.splice(0, e.marks.length - 200);
  if (e.hello && e.hello.wants.includes('remark')) liveTalk(e, { type: 'remark', text, at: isoLocal(at) });
  liveChanged(e);
}
/* a lab may rest while its window is hidden (another layout, behind a maximized window, another window on the phone) */
function liveVisibility() {
  sprzatnijOdlozone(); // a window that is gone takes its games put aside with it
  for (const e of LIVE.values()) {
    const rt = RT.get(e.id);
    const vis = !!(rt && !rt.el.hidden && !rt.el.classList.contains('off') && !rt.el.classList.contains('behind') && !document.hidden);
    if (vis !== e.vis) { e.vis = vis; liveTalk(e, { type: 'visible', visible: vis }); if (vis && e.changedLater) changedToGuest(e); }
  }
  if (typeof postojPowiedz === 'function') postojPowiedz(); // a game nobody sees stands (52n-postoj.js)
  if (typeof modulyWidoczne === 'function') modulyWidoczne(); // the living parts of a game that nobody looked at (52m-moduly.js)
}
document.addEventListener('visibilitychange', liveVisibility);

/* ---------- what the window shows ---------- */
function liveSafeUrl(u) {
  u = String(u || '').trim();
  if (!u) return null;
  if (u === DEMO_URL) return u;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) && /^[\w-]+(\.[\w-]+)+(:\d+)?(\/|$)/.test(u)) u = 'https://' + u; // "jozzpoly.github.io/x"
  try { const x = new URL(u, location.href); return ['http:', 'https:', 'file:'].includes(x.protocol) ? x.href : null; } catch { return null; }
}
function liveRecent() { try { return arr(JSON.parse(lsGet(KEY_LIVE_RECENT) || '[]')).filter(x => x && liveSafeUrl(x.url)).slice(0, 8); } catch { return []; } }
function rememberLive(url, title, project, gosc) {
  const all = liveRecent(), was = all.find(x => x.url === url), l = all.filter(x => x.url !== url);
  l.unshift({ url, title: lstr(title, 60) || (was ? was.title : ''), project: project || (was ? was.project : null), gosc: goscSt(gosc) || (was ? goscSt(was.gosc) : null), at: Date.now() });
  lsSet(KEY_LIVE_RECENT, JSON.stringify(l.slice(0, 8)));
}
// a guest's code at this Miejsce (/gosc/<kod>) always runs sandboxed, even when a window lost the record that says so
function guestPath(u) { try { const x = new URL(u, location.href); return x.origin === location.origin && x.pathname.startsWith('/gosc/'); } catch { return false; } }
/* A guest is framed through the page that keeps it in (/gosc-okno/, worker/okno-goscia.mjs). The house sends every frame
   there by itself, but only when the browser says Sec-Fetch-Dest and holds no older answer of /gosc/ in its cache; asked
   for straight, every browser gets it (second line, 15 Dec). The window's own state keeps the tool's address. */
const ramkaGoscia = u => guestPath(u) ? String(u).replace('/gosc/', '/gosc-okno/') : u;
const LIVE_ALLOW = 'fullscreen; xr-spatial-tracking; gamepad; autoplay; clipboard-write; accelerometer; gyroscope; magnetometer; screen-wake-lock; cross-origin-isolated *';
// a game he does not see does not play either (another tab, a game put aside): its picture stands still there anyway. Tried in
// Edge 159: the sound is interrupted while the frame is hidden and goes on when it is back; other browsers ignore this line
const LIVE_CICHO = "; media-playback-while-not-visible 'none'";
/* <piaskownica> */
/* What a framed page may do. A tool from the house: scripts only (GOSC_PIASKOWNICA). A page from elsewhere (his games, the first
   version an agent proposed for a project): everything a game needs, its own storage included, except one thing: it cannot
   replace the whole tab. Without this a game accepted into a project swapped the Jaskinia for its own page on the first click
   (attack of 16 Dec 2026). allow-same-origin is safe there, because the page keeps ITS origin, not this one; for an address of
   this very house it would mean nothing, so the house's own pages stay as they were. */
const STRONA_PIASKOWNICA = 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-orientation-lock';
function piaskownicaRamki(url, gosc) {
  if (guestPath(url)) return GOSC_PIASKOWNICA;
  let u; try { u = new URL(url, location.href); } catch { return GOSC_PIASKOWNICA; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return GOSC_PIASKOWNICA; // javascript: and data: would run with this page's own rights
  if (gosc) return u.origin === location.origin ? GOSC_PIASKOWNICA : GOSC_PIASKOWNICA + ' allow-same-origin'; // a tool with its own address keeps ITS origin: by it this page knows who speaks (liveSkad)
  return u.origin === location.origin ? null : STRONA_PIASKOWNICA;
}
/* </piaskownica> */
/* a page that has not come yet is white, whatever stands around it: 0.3 s of white over the car each time he opened its sliders (his recording, 24 Dec). The frame shows when it
   has something to show: when it has loaded or said its first word */
function wstaje(f) {
  f.classList.add('jk-wstaje'); const jest = () => { f.classList.remove('jk-wstaje'); removeEventListener('message', slowo); clearTimeout(z); }, slowo = e => { if (e.source === f.contentWindow) jest(); }, z = setTimeout(jest, 2000);
  f.addEventListener('load', jest, { once: true }); addEventListener('message', slowo); return f;
}
function liveFrame(url, title, gosc) {
  if (url === DEMO_URL) return h('iframe', { srcdoc: typeof LAB_DEMO === 'string' ? LAB_DEMO : '', title: title || hostOf(url), allow: LIVE_ALLOW });
  // a guest from the Miejsce runs in the same sandbox as on the other faces of the new Jaskinia: scripts and pointer
  // lock, no origin of its own (so no reach into this page or its storage), no forms, no popups
  return wstaje(h('iframe', { sandbox: piaskownicaRamki(url, gosc), src: ramkaGoscia(url), title: title || url, allowfullscreen: '', referrerpolicy: 'no-referrer', allow: LIVE_ALLOW + (gosc || guestPath(url) ? '' : LIVE_CICHO) }));
}

function pobierzEksportGoscia(e) {
  const plik = e && e.exportFile;
  if (!plik || LIVE.get(e.id) !== e || !plik.blob) return;
  let adres = null;
  let link = null;
  try {
    adres = URL.createObjectURL(plik.blob);
    link = document.createElement('a');
    link.href = adres;
    link.download = plik.nazwa;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.append(link);
    link.click();
  } catch (blad) {
    if (link) link.remove();
    if (adres) URL.revokeObjectURL(adres);
    jtoast(t('Nie udało się przekazać pliku do pobrania: {0}', String(blad && blad.message || blad).slice(0, 120)));
    return;
  }
  link.remove();
  // Nie odbieramy adresu od razu: przeglądarka może dopiero rozpoczynać zapis dużego pliku.
  setTimeout(() => URL.revokeObjectURL(adres), 60_000);
  e.exportFile = null;
  if (pendingGuestExport === plik) pendingGuestExport = null;
  liveChanged(e);
  jtoast(t('Przekazano do pobrania: {0}', plik.nazwa));
}

/* a file the tool handed over: it waits for his click, with its name and its size, and the cross throws it away. The same pair stands in the strip under a page and under a window from the house, which
   has no strip: there „Zapisz jako PNG” said the file was waiting and it was nowhere (25 Dec, 52d-okno-rzecz.js) */
function liveEksport(e) {
  const eksport = h('button', { class: 'jk-tb lv-export', type: 'button', hidden: true, onclick: () => pobierzEksportGoscia(e) }, icon('download', 13), h('span', { text: t('Pobierz') }));
  const odrzuc = h('button', { class: 'jk-tb lv-export-x', type: 'button', hidden: true, title: t('Odrzuć ten plik: nic się nie zapisze'), 'aria-label': t('Odrzuć plik'),
    onclick: () => { if (pendingGuestExport === e.exportFile) pendingGuestExport = null; e.exportFile = null; liveChanged(e); } }, icon('close', 11));
  return { el: [eksport, odrzuc], rysuj() {
    const plik = e.exportFile;
    eksport.hidden = !plik;
    odrzuc.hidden = !plik;
    // the button says what it gives: the file's name and its size (15 Dec)
    eksport.lastChild.textContent = plik ? t('Pobierz {0}', plik.nazwa) + (plik.rozmiar ? ' · ' + (plik.rozmiar < 1e6 ? Math.max(1, Math.round(plik.rozmiar / 1024)) + ' KB' : (plik.rozmiar / 1048576).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB') : '') : t('Pobierz');
    eksport.title = plik ? t('Pobierz plik: {0}', plik.nazwa) : t('Narzędzie nie przekazało pliku');
    eksport.setAttribute('aria-label', plik ? t('Pobierz plik {0}', plik.nazwa) : t('Pobierz plik'));
  } };
}
/* the strip under a running page: who it is, what it says is happening, and the way out to a tab */
function liveBar(c, e, extUrl) {
  const dot = h('span', { class: 'lv-dot', 'aria-hidden': 'true' }), who = h('b', { class: 'lv-who' }), what = h('span', { class: 'lv-what' }), jazda = h('b', { class: 'lv-jazda', hidden: true }), rozni = h('span', { class: 'lv-rozni', hidden: true });
  const newer = h('span', { class: 'lv-newer', hidden: true }); // a guest's tool changed or left in the Miejsce
  let narysowane = ''; const biegu = h('span', { class: 'lv-newer', hidden: true }); // a part of the game that has just gone in, or why a new one did not (52m-moduly.js)
  const plikTu = liveEksport(e), praca = pracaGuzik(e), nowina = pracaNowinaEl(e), oglad = pracaOgladEl(e); // „Zostaw w Jaskini” and an agent's version of this work (52b-prace.js)
  const bar = h('div', { class: 'jk-game-bar lv-bar' }, dot, who, jazda, what, rozni, biegu, newer, ...plikTu.el, nowina.el, oglad.el, praca.el,
    // a game comes back as he left it, so it needs a way to begin again
    L.wins[c.id]?.type === 'gra' && !e.gosc ? h('button', { class: 'jk-tb lv-odnowa', type: 'button', title: t('Zacznij tę grę od nowa'), 'aria-label': t('Zacznij tę grę od nowa'), onclick: () => restartLive(e) }, icon('reset', 13)) : null,
    h('button', { class: 'jk-tb lv-sig', type: 'button', title: t('Sygnały tego przyrządu w oknie obok'), onclick: () => signalsBeside(c.id) }, icon('t_sygnaly', 13), h('span', { text: t('Sygnały') })),
    h('button', { class: 'jk-tb lv-flag', type: 'button', title: t('Powiedz agentom o tym, co tu działa (w narzędziu agenta też Ctrl+.)'), onclick: ev => { touchLive(c.id); slowoZOkna(e, ev.currentTarget); } }, icon('flag', 13), h('span', { text: t('Powiedz') })),
    e.url === DEMO_URL || e.gosc ? null : h('a', { class: 'jk-game-ext', href: extUrl || e.url, target: '_blank', rel: 'noopener', title: t('Gra nie rusza w oknie? Otwórz w nowej karcie') }, icon('ext', 13), t('Nowa karta')));
  const draw = () => {
    const on = !!e.hello;
    bar.classList.toggle('on', on);
    praca.rysuj(); nowina.rysuj(); oglad.rysuj();
    bar.querySelector('.lv-sig').hidden = !e.sigs.size; // a tool without numbers has nothing to show there (the window's menu still has it)
    who.textContent = on ? liveName(e) : (e.title || hostOf(e.url));
    const gNow = e.gosc ? guestNow(e.gosc.id) : null;
    who.title = gNow ? guestTip(gNow) : e.url; // a guest's tooltip says what it does, who put it there and when
    what.textContent = on ? (e.state ? e.state.text : t('rozmawia z Jaskinią')) : ''; // a silent page is nothing to report to him (the list of 16 Dec, position 12); the tooltip says why
    what.title = on ? t('Tak mówi sam przyrząd') : t('Strona działa, tylko nie zna kontraktu przyrządu: nie mówi Jaskini, co się w niej dzieje.');
    const jz = e.przebiegi && e.przebiegi[0]; jazda.hidden = !jz; if (jz) { jazda.textContent = jazdaSlowa(jz.p); jazda.classList.toggle('stare', jz.w !== jazdaWersja(e)); jazda.title = t('Ostatni powtórzony przejazd') + ': ' + jazda.textContent + '. ' + t('Wykres jest w „Sygnałach”.'); } // how the last repeated ride ended (52l-przejazd.js)
    bar.classList.toggle('por', !!e.rozni); rozni.hidden = !e.rozni; rozni.textContent = e.rozni || ''; rozni.title = e.rozni ? t('Czym różni się od „{0}”; w nawiasie wartość stamtąd: {1}', e.rozniOd, e.rozni) : ''; // two or four under one hand (52k-obok.js)
    plikTu.rysuj();
    const g = e.newer, znak = modulyZnak(e);
    biegu.hidden = !znak; if (znak && biegu.textContent !== znak.tekst) fill(biegu, h('span', { class: znak.klasa, role: 'status', title: znak.tytul, text: znak.tekst })); // drawn once, not with every number the game sends
    newer.hidden = !g;
    const nowe = !g ? '' : g === 'gone' ? 'gone' : (e.modulyCzeka && e.modulyCzeka.url === g.url ? t('Po wczytaniu wejdzie: {0}', e.modulyCzeka.co) + '\n' : '') + guestTip(g);
    if (nowe !== narysowane) { // a button drawn anew between the press and the release of the mouse never gets its click, and a game sends its numbers many times a second (hand, 24 Dec)
      narysowane = nowe;
      if (g === 'gone') fill(newer, h('span', { class: 'lv-gone', text: t('agent zdjął to narzędzie z Miejsca') }));
      else if (g) fill(newer, h('button', { class: 'jk-tb lv-upd', type: 'button', title: nowe,
        onclick: () => c.rerender() }, icon('reset', 13), h('span', { text: t('nowa wersja: wczytaj') }))); // drawing takes the version of the day (renderLive); no undo step, the house no longer serves the old one
    }
  };
  const sub = x => { if (x === e) draw(); };
  liveSubs.add(sub);
  c.onDispose(() => liveSubs.delete(sub));
  draw();
  return bar;
}

function renderLive(box, c) {
  const st = c.win.st;
  // the address is checked again here: a stored or imported layout could hold a javascript: or other address the
  // picker would never take, and that one would run as this page (second line, 8 Dec; there since the old v5)
  if (!st.url || !liveSafeUrl(st.url)) { box.append(livePicker(c)); return; }
  if (st.gosc) {
    if (!goscSt(st.gosc)) st.gosc = null;
    else {
      // first the Miejsce says which version is current, so an old one never flashes up in the window (or a code the
      // Miejsce no longer serves); without an answer the window runs what it held. A list read a moment ago may be too old for
      // that: a tool fixed in the repository changes in the house by itself (worker/wydania.mjs), and a window opened from the old
      // list said only „Nie ma takiego kodu gościa” (hand, 16 Dec)
      if (guestsStale()) {
        box.append(pad(h('p', { class: 'jk-sub', text: t('Sprawdzam w Miejscu wersję narzędzia…') })));
        const id = st.gosc.id;
        readGuests(true).then(() => { const w = L.wins[c.id]; if (w && w.st && w.st.gosc && w.st.gosc.id === id && !LIVE.has(c.id)) c.rerender(); });
        return;
      }
      const g = guestNow(st.gosc.id);
      if (g === null) { box.append(guestGone(c)); return; }
      // a new version an agent placed is what the window runs the next time it is drawn (13 XI: a new build never
      // reached Jaskinia); while it runs, the strip under it offers the new one (settleGuests)
      if (g && g.url !== st.url) {
        logEv(t('narzędzie {0}: nowa wersja z Miejsca', g.tytul), { przyrzad: g.tytul });
        Object.assign(st, { url: g.url, title: g.tytul, gosc: goscSt(g) });
        persist();
      }
    }
  }
  if (!B.HOSTED && st.url !== DEMO_URL) { // the demo is carried inside, so it runs even where other sites cannot be embedded
    box.append(pad(h('p', { class: 'jk-empty', text: t('W claude.ai przyrząd nie może działać w oknie: ta strona nie pozwala osadzać innych stron.') }),
      h('p', null, h('a', { class: 'btn', href: st.url, target: '_blank', rel: 'noopener' }, icon('ext', 14), t('Otwórz w nowej karcie'))),
      h('p', { class: 'jk-sub', text: t('Jaskinia pobrana jako plik albo pod własnym adresem uruchomi go w oknie.') })));
    return;
  }
  const frame = liveFrame(st.url, st.title, st.gosc);
  const e = attachLive(c, frame, st.url, st.title, st.gosc);
  box.append(h('div', { class: 'jk-game jk-live' }, frame, liveBar(c, e)));
}
function livePicker(c) {
  const go = (url0, title, project, gosc) => {
    const url = liveSafeUrl(url0);
    if (!url) { jtoast(t('Tego adresu nie uruchomię: tylko http, https albo plik.')); return; }
    rememberLive(url, title, project, gosc);
    c.commit(t('przyrząd: {0}', title || hostOf(url)), () => { Object.assign(c.win.st, { url, title: lstr(title, 60), project: project || null, gosc: goscSt(gosc) }); });
  };
  const urlIn = h('input', { class: 'jk-in', type: 'text', inputmode: 'url', placeholder: 'https://…', 'aria-label': t('Adres strony do uruchomienia'), autocomplete: 'off', spellcheck: 'false' });
  const pages = REPOS.filter(r => B.doGrania(r) && !r.tab).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0));
  const recent = liveRecent();
  return h('div', { class: 'jk-pad lv-pick' },
    h('p', { class: 'ch-lead', text: t('Co uruchomić w tym oknie?') }),
    h('section', null, h('h4', { text: t('Pokaz') }),
      h('div', { class: 'jk-chips' }, h('button', { class: 'jk-chip', type: 'button', title: t('Mały lab z fizyką piłek, który zna kontrakt przyrządu: mówi, co się w nim dzieje, wysyła liczby i zdarzenia, i przyjmuje Twoje uwagi. Działa bez sieci.'), onclick: () => go(DEMO_URL, t('Piłki'), null) }, icon('t_sygnaly', 14), t('Piłki: pokaz kontraktu')))),
    recent.length ? h('section', null, h('h4', { text: t('Ostatnio') }),
      h('div', { class: 'jk-chips' }, recent.map(x => h('button', { class: 'jk-chip', type: 'button', title: x.url, onclick: () => go(x.url, x.title, x.project, x.gosc) }, icon('t_przyrzad', 14), x.title || hostOf(x.url))))) : null,
    guestSection(c, 'all'),
    h('section', null, h('h4', { text: t('Strony projektów') }),
      h('div', { class: 'jk-chips' }, pages.map(r => h('button', { class: 'jk-chip', type: 'button', title: B.adresGry(r), onclick: () => go(B.adresGry(r), r.short, r.name) }, sigil(r, 18), r.short)))),
    h('section', null, h('h4', { text: t('Inny adres') }),
      h('form', { class: 'lv-url', onsubmit: ev => { ev.preventDefault(); go(urlIn.value); } }, urlIn, h('button', { class: 'btn', type: 'submit' }, t('Uruchom')))),
    h('p', { class: 'jk-sub', text: t('Lab, który zna kontrakt przyrządu, powie Jaskini, kim jest, co się w nim dzieje i jakie ma liczby. Każda inna strona też zadziała, tylko po cichu. Jaskinia sama jej nie zrestartuje.') }));
}
async function restartLive(e) {
  if (!e || LIVE.get(e.id) !== e || e.odNowa) return; // one at a time: two asks in a row loaded the page twice, with a white flash between (26 Dec)
  e.odNowa = true; try { await odNowaLive(e); } finally { e.odNowa = false; }
}
async function odNowaLive(e) {
  logEv(t('przyrząd uruchomiony od nowa: {0}', liveName(e)));
  // the house serves only the code a tool points to now: when that one is newer, starting again means drawing the window anew
  if (e.gosc && (!e.gosc.gra || e.gosc.zyje)) {
    await readGuests(true);
    if (LIVE.get(e.id) !== e) return;
    const g = guestNow(e.gosc.id), rt = RT.get(e.id);
    if (rt && (g === null || (g && g.url !== e.url))) { rt.key = null; refreshWin(e.id); return; } // a window in another layout is drawn when he comes back to it
  }
  e.navT = Date.now(); e.sceny = null; e.frame.src = ramkaGoscia(e.url); // the tool asks for its other scenes anew
}
/* "Zacznij od czysta": what this window remembers of the tool's work steps aside and the tool starts again; "Cofnij" in the
   word that follows brings the work back the same way. Nothing is thrown away under the hand. */
async function cleanStart(id) {
  const e = LIVE.get(id);
  if (!e || !e.gosc || !guestMemory) return;
  const name = liveName(e), w = await guestMemory.wyczysc(hostWindow(e)), win = L.wins[id], byla = win && win.st.praca;
  if (!w.ok) { jtoast(t('Nie udało się wyczyścić: {0}', w.error)); return; }
  if (byla) { delete win.st.praca; persist(); } // a clean start is a new work; the one in the house stays there
  restartLive(LIVE.get(id));
  jtoast(t('„{0}” zaczyna od czysta.', name), { label: t('Cofnij'), act: async () => {
    const r = await w.cofnij();
    if (!r.ok) { jtoast(t('Nie udało się cofnąć: {0}', r.error)); return; }
    if (byla && L.wins[id]) { L.wins[id].st.praca = byla; persist(); }
    restartLive(LIVE.get(id));
    jtoast(t('„{0}”: wróciła poprzednia praca.', name));
  } }, 12000);
}
/* a scene opened in another tool than the one it was made in keeps its own name in the header */
const nazwaSceny = e => { const z = e && e.zywa ? ZYWE.get(e.zywa) : null; return z && ((z.dom || z.zrodlo || {}).nazwa || null); };
function liveHeadCtx(c) {
  const st = c.win.st;
  if (!st.url || !liveSafeUrl(st.url)) return [];
  const e = LIVE.get(c.id), gosc = !!goscSt(st.gosc), p = gosc ? pracaOkna(c.id) : null;
  if (gosc && PRACE.lista === null) praceCzytaj();
  if (gosc && e) queueMicrotask(() => pracaSprawdz(e)); // the layout may have brought a newer version from another device
  // a tool's window is named after the tool (TYPES.przyrzad.nazwa); beside the name stands the work open in it, like a file
  return [h('button', { class: 'jk-tb lv-head' + (gosc ? ' pr-chip' : ''), type: 'button', title: gosc ? t('Praca w tym oknie, inne prace i narzędzie') : st.url, onclick: ev => openMenu(ev.currentTarget, [
    ...(gosc ? pracaMenu(c.id) : []), gosc ? { sep: true } : null,
    { head: e ? liveName(e) : (st.title || hostOf(st.url)) },
    { label: t('Uruchom tu coś innego…'), icon: 'swap', act: () => c.commit(t('przyrząd: zmiana'), () => { c.win.st = {}; }) },
    { label: t('Uruchom od nowa'), desc: t('przeładuj stronę; jej własny zapis zostaje'), icon: 'reset', act: () => restartLive(LIVE.get(c.id)) },
    e && e.gosc && guestMemory ? { label: t('Zacznij od czysta'), desc: t('wyczyść, co to okno pamięta w tej przeglądarce, i uruchom narzędzie jeszcze raz; da się cofnąć'), icon: 'trash', act: () => cleanStart(c.id) } : null,
    { label: t('Sygnały obok'), icon: 't_sygnaly', act: () => signalsBeside(c.id) },
    st.url === DEMO_URL ? null : { label: t('Otwórz w nowej karcie'), icon: 'ext', act: () => { window.open(st.url, '_blank', 'noopener'); } },
  ].filter(Boolean)) }, icon(gosc ? 't_praca' : 't_przyrzad', 13), h('span', { text: gosc ? (p ? p.nazwa + (p.moja ? '' : ' · ' + pracaAutor(p)) : nazwaSceny(e) || t('nowa praca')) : e && e.hello ? liveName(e) : (st.title || hostOf(st.url)) }), icon('chev', 12))];
}

/* ---------- tools agents put in the Miejsce: the route of a tool into this Jaskinia ----------
   An agent places a guest (a thing of kind gosc/1) in the Miejsce. This Jaskinia lists it in "Co ma tu być?" and in the
   Przyrząd picker, and one click runs it in the window, where it talks like any instrument (hello, state, signals,
   event). Its code comes from /gosc/<kod> with a sandbox policy (no network, nothing of its own to store), and the frame
   adds the same sandbox the other faces use. Questions with an id go to the shared window host (/gospodarz-okna.mjs,
   contract okno/2): through this page a guest may read the Miejsce (spis, rzecz, ksztalty, ja, ustawienia) and never
   write, because this face holds no key. A new version an agent places is what a window runs from its next drawing
   on; a window already running says so in the strip under it and loads it on one click, never under the hand.
   Every read a guest asks for costs rows of the database's daily pool, which the whole account shares (rule 13 of the
   repository's AGENTS.md): a full spis is about 2,450 rows today. So reads for guests have a budget per page load, paid
   one read at a time, the host's bucket of 20 questions per 2 seconds per window stands in front of it, and the list
   itself (7 to 15 rows, about 120 when the Miejsce has to wake up) is read when a window is chosen, at most every five
   minutes, and every ten while a guest runs in sight.
   Every guest runs in the same sandbox, also one with an address of its own (cecha adres; the sandbox takes this page
   and any storage away from it, while its own network stays, as the window contract says): the other faces give the
   owner's own address guests full rights, but knowing the owner costs a read of /api/srodowisko/opis (380 rows today),
   and such an address can still run without a sandbox through "Inny adres", like any page in a Przyrząd. */
const GOSC_SPIS = '/api/srodowisko/spis?rodzaj=gosc/1';
const GOSC_KOD = /^[0-9a-f]{64}$/, GOSC_ID = /^[0-9a-z]{26}$/;
const GOSC_PIASKOWNICA = 'allow-scripts allow-pointer-lock';
/* <klawisze-czlowieka> */
/* ---------- his own keys in a game (24 Dec 2026, Opus Code) ----------
   A game built on 'jaskinia/sterowanie' lets him choose what every key does. The choice is his, not the scene's: it stays in this browser, under the tool,
   so another window of the same game and its next version have it, and a guest who opens the same work drives with the usual keys. A tool from the house has
   no memory of its own (the sandbox), so the page keeps it. Only names and key codes come in, few and short, and only from under his hand. */
const KEY_KLAWISZE = 'jaskinia:klawisze', KLAWISZY_GIER = 60, klawiszeNarz = e => (e.gosc && e.gosc.id) || e.url || e.id;
function klawiszeCzyste(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null; const o = {};
  for (const [n, l] of Object.entries(m).slice(0, 40)) if (n.length <= 40 && Array.isArray(l) && n !== '__proto__') { const q = l.slice(0, 2).map(k => (typeof k === 'string' && /^[A-Za-z0-9]{0,20}$/.test(k) ? k : null)); if (q.some(k => k !== null)) o[n] = q; }
  return Object.keys(o).length ? o : null;
}
function klawiszeWszystkie() { try { const l = JSON.parse(lsGet(KEY_KLAWISZE) || '[]'); return arr(l).filter(x => Array.isArray(x) && typeof x[0] === 'string' && klawiszeCzyste(x[1])); } catch { return []; } }
function klawiszeCzlowieka(e, d) {
  if (!e.sterowanie) { e.sterowanie = true; graUczy(e); } // only that module asks: the game has a stick and buttons for a finger (40-types.js)
  const n = klawiszeNarz(e), odp = (ok, x) => { if (d.id !== undefined) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x } : { type: 'result', id: d.id, ok: false, error: x }); };
  if (d.moje !== undefined) {
    if (!rekaTu(e)) { odp(false, t('klawisze zmienia tylko ręka w tym oknie')); return; } const m = klawiszeCzyste(d.moje);
    lsSet(KEY_KLAWISZE, JSON.stringify([...(m ? [[n, m]] : []), ...klawiszeWszystkie().filter(x => x[0] !== n)].slice(0, KLAWISZY_GIER))); for (const x of LIVE.values()) if (x !== e && klawiszeNarz(x) === n) liveTalk(x, { type: 'klawisze', moje: m });
  }
  odp(true, { moje: klawiszeCzyste((klawiszeWszystkie().find(x => x[0] === n) || [])[1]), jezyk: prefs.lang || 'pl' });
}
/* </klawisze-czlowieka> */
const GOSC_PYTANIA = ['read', 'move', 'save_state', 'emit_event', 'export_file', 'remember'], LIVE_SPEECH = ['hello', 'state', 'signals', 'event', 'flag'];
const GOSC_BUDZET = 30000, GOSC_SWIEZE = 5 * 60e3, GOSC_NA_LISCIE = 8;
const guests = { t: 0, list: null, wait: null, tried: false, asked: 0 };
const GOSC_OTWARCIE = 10e3; // how old the list may be when a window is about to run a tool from it
const guestsStale = () => hasMiejsce() && Date.now() - Math.max(guests.t, guests.asked) > GOSC_OTWARCIE;
let guestRows = 0, guestRowsSaid = false, hostWait = null, hostFailedAt = 0, guestMemory = null;
const guestHosts = new WeakMap(); // live entry → the window as the host sees it
function goscSt(g) {
  if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !GOSC_ID.test(g.id)) return null;
  const nazwa = lstr(g.nazwa ?? g.tytul, 60);
  return { id: g.id, nazwa: nazwa || null, umowa: typeof g.umowa === 'string' ? g.umowa.slice(0, 20) : null };
}
const NA_TYM_KOMPIE = /^(127\.0\.0\.1|localhost)$/.test(location.hostname); // a private house (npm run dom) may run a game built on the same computer
function guestOf(r) {
  if (!r || r.rodzaj !== 'gosc/1' || typeof r.id !== 'string' || !GOSC_ID.test(r.id)) return null;
  const c = r.cechy && typeof r.cechy === 'object' ? r.cechy : {};
  const url = typeof c.kod === 'string' && GOSC_KOD.test(c.kod) ? new URL('/gosc/' + c.kod, location.href).href
    : typeof c.adres === 'string' && (/^https:\/\//.test(c.adres) || (NA_TYM_KOMPIE && /^http:\/\/127\.0\.0\.1[:/]/.test(c.adres))) ? liveSafeUrl(c.adres) : null;
  if (!url) return null;
  return { id: r.id, url, tytul: lstr(r.tytul || c.nazwa, 60) || t('narzędzie bez nazwy'), opis: lstr(c.opis, 240),
    umowa: typeof c.umowa === 'string' ? c.umowa.slice(0, 20) : null, polka: ['tworzenie', 'swiat', 'podglad', 'czesc'].includes(c.polka) ? c.polka : null, zmiana: typeof c.zmiana === 'string' && c.zmiana.startsWith(String(c.kod).slice(0, 10) + ' ') ? lstr(c.zmiana.slice(11), 160) : '', kto: lstr(r.zmienil || r.utworzyl, 40), kiedy: Date.parse(r.zmieniono || r.utworzono) || 0, od: Date.parse(r.utworzono || r.zmieniono) || 0, okno: oknoOf(c.okno), format: typeof c.format === 'string' ? c.format.slice(0, 60) : null, czyta: arr(c.czyta).filter(x => typeof x === 'string').slice(0, 20), zewn: !(typeof c.kod === 'string' && GOSC_KOD.test(c.kod)), wersja: r.wersja }; // okno, wersja: 52d-okno-rzecz.js
}
/* only a page that came with data from the Miejsce (dane-starej.mjs writes estate.zrodla) has a Miejsce to ask; a copy
   saved as a file or built the old way has none, and asking would only leave a failed request behind */
function hasMiejsce() { return /^https?:$/.test(location.protocol) && !!(D.estate && D.estate.zrodla); }
/* an address of this page's Miejsce in full, for text agents read; a copy without a Miejsce keeps the bare path */
function miejsceAddr(path) { return hasMiejsce() ? new URL(path, location.href).href : path; }
/* the list of guests from the Miejsce; null where there is no Miejsce to ask (a page saved as a file) or it did not answer */
function readGuests(force) {
  if (!hasMiejsce()) { guests.tried = true; return Promise.resolve(null); }
  if (guests.wait) return guests.wait;
  if (!force && guests.list && Date.now() - guests.t < GOSC_SWIEZE) return Promise.resolve(guests.list);
  // a Miejsce that does not answer within 8 s counts as no answer: a window waiting for the version runs what it held
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined;
  guests.wait = fetch(GOSC_SPIS, { headers: { accept: 'application/json' }, cache: 'no-store', signal })
    .then(r => r.ok ? r.json() : null)
    .then(d => {
      if (d && Array.isArray(d.rzeczy)) { guests.list = d.rzeczy.map(guestOf).filter(Boolean).sort((a, b) => b.kiedy - a.kiedy); guests.t = Date.now(); }
      return guests.list;
    })
    .catch(() => guests.list)
    .finally(() => { guests.wait = null; guests.tried = true; guests.asked = Date.now(); setTimeout(settleGuests, 0); });
  return guests.wait;
}
/* undefined: the list is not here yet; null: the Miejsce has no such guest any more; else the guest as it is now */
function guestNow(id) { return guests.list ? guests.list.find(g => g.id === id) || null : undefined; }
/* <klucz-okna> (worker/wydania-okno.test.mjs runs this part by itself) */
/* The layout remembers the address of the tool too, and that memory travels: another tab, his phone or an undone step bring an older
   or a newer one. It tells what exists, never what runs on this screen, so a window in which this very tool runs is not drawn
   again for it: a second tab opened after a new version took the running game out of the first one (16 Dec). */
function liveKlucz(st, e) {
  const id = st.gosc && typeof st.gosc === 'object' ? st.gosc.id : null;
  return e && e.gosc && !e.gosc.gra && id && e.gosc.id === id ? ['gosc', id, e.odUrl || e.url] : [st.url || '']; // odUrl: parts of the game changed while it ran, the frame is the same one
}
/* </klucz-okna> */
/* A running guest is never reloaded under the hand: when the list says its tool changed or left, the strip under it
   says so (with "wczytaj" for a new version), and the next time the window is drawn it follows by itself. */
function settleGuests() {
  oknaZDomu(); // windows from the house (52d-okno-rzecz.js)
  graPoznaj(); // games that opened before the list (52h-pokoj.js)
  for (const e of [...LIVE.values()]) {
    if (!e.gosc || (e.gosc.gra && !e.gosc.zyje)) continue;
    if (modulyProbuj(e, guestNow(e.gosc.id))) continue; // only some parts of the game changed: they may go in while it runs (52m-moduly.js)
    if (e.okno) { oknoUstal(e); continue; }
    const g = guestNow(e.gosc.id);
    const now = g === undefined ? null : g === null ? 'gone' : g.url !== e.url || (e.modulyCzesc && !e.bez) ? g : null; // modulyCzesc: only a part of a newer version went in here
    const key = now && now !== 'gone' ? now.url : now;
    if (key !== (e.newer && e.newer !== 'gone' ? e.newer.url : e.newer)) { e.newer = now; liveChanged(e); }
  }
}
/* while a guest runs and the tab is in sight, the list is asked again every ten minutes, and when the tab comes back
   after five; a new version then shows in the strip under the window. When the layout names another address for a tool that runs
   here (another tab or his phone has another version already), it is asked at once, one time for each such address */
const GOSC_W_OKNIE = 10 * 60e3;
/* <pytanie-o-narzedzia> (worker/wydania-okno.test.mjs runs this part by itself) */
function guestsAgain(age) {
  if (document.visibilityState !== 'visible') return;
  const tu = [...LIVE.values()].filter(e => e.gosc || (e.graFormat && !e.graNarz));
  let obcy = false;
  for (const e of tu) { const st = oknoStan(e.id)?.st; if (e.gosc && !e.gosc.gra && st && st.url && st.url !== e.url && st.url !== e.obcy) { e.obcy = st.url; obcy = true; } }
  if (obcy || (tu.length && Date.now() - Math.max(guests.t, guests.asked) > age)) readGuests(true);
}
/* A word somebody left beside a tool that runs here often says that its new version came („Nowa wersja: …”, worker/wydania.mjs).
   Then the list is asked too, once for each word, so the strip offers the version together with the word, not ten minutes later */
let slowaZnane = null;
function guestsPoSlowach(slowa) {
  const pierwsze = !slowaZnane, znane = slowaZnane ||= new Set(), nowe = slowa.filter(s => !znane.has(s.id));
  for (const s of nowe) znane.add(s.id);
  const tu = [...LIVE.values()].filter(e => e.gosc).map(e => e.gosc.id);
  if (!pierwsze && nowe.some(s => !rzWlasciciel(s.utworzyl) && arr(s.cechy.dotyczy).some(id => tu.includes(id)))) readGuests(true);
}
/* </pytanie-o-narzedzia> */
setInterval(() => guestsAgain(GOSC_W_OKNIE), 60e3);
document.addEventListener('visibilitychange', () => guestsAgain(GOSC_SWIEZE));
function guestGone(c) {
  const st = c.win.st;
  return pad(h('p', { class: 'jk-empty', text: t('Narzędzia „{0}” nie ma już w Miejscu: agent je zdjął.', st.title || (st.gosc && st.gosc.nazwa) || '…') }),
    h('p', null, h('button', { class: 'btn', type: 'button', onclick: () => c.commit(t('przyrząd: zmiana'), () => { c.win.st = {}; }) }, icon('swap', 14), t('Uruchom tu coś innego…'))));
}
function guestTip(g) {
  const when = g.kiedy ? new Date(g.kiedy).toLocaleDateString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  return [g.tytul, g.opis, g.kto ? t('położył w Miejscu: {0}{1}', g.kto, when ? ', ' + when : '') : null].filter(Boolean).join('\n');
}
function openGuest(c, g) {
  rememberType('przyrzad');
  rememberLive(g.url, g.tytul, null, g);
  c.commit(t('narzędzie od agenta: {0}', g.tytul), () => {
    const w = c.win;
    if (!w) return false;
    w.type = 'przyrzad'; w.st = { url: g.url, title: g.tytul, gosc: goscSt(g) }; delete w.lost; w.pin = null;
  });
  const e = LIVE.get(c.id);
  if (e && e.gosc && e.gosc.id === g.id && e.url !== g.url) c.rerender(); // the same tool chosen again, by his hand: its new version
}
/* the guests as a section: tiles in "Co ma tu być?", chips in the Przyrząd picker; hidden while there is nothing to show */
function guestSection(c, mode) { // 'first': the first eight and a way to the rest ("Co ma tu być?"); 'all': every guest (Przyrząd)
  const first = mode === 'first';
  const grid = h('div', { class: 'ch-grid' });
  const sec = h('section', { class: first ? 'ch-g ch-guests' : 'lv-guests', hidden: true }, h('h4', { text: first ? t('Tworzenie') : t('Narzędzia od agentów') }), grid);
  const show = list => {
    if (!list || !list.length) { sec.hidden = true; return; }
    const ile = list.length;
    list = first ? narzedziaDoPracy(list) : poStalemu(list.filter(g => !g.okno)); // a window from the house stands among the windows
    // a tile says what the tool does; who put it there and when is in its tooltip (blind hand, 8 Dec: chips said nothing)
    fill(grid, first ? h('button', { class: 'ch-tile', type: 'button', 'data-type': 'warsztat', onclick: () => c.setType('warsztat') }, icon('t_warsztat', 22), h('b', { text: t('Warsztat') }), h('span', { text: t('Twoje prace, wersje od agentów i wszystkie narzędzia.') })) : null, (first ? list.slice(0, GOSC_NA_LISCIE) : list).map(g =>
      h('button', { class: 'ch-tile', type: 'button', 'data-gosc': g.id, title: guestTip(g), onclick: () => openGuest(c, g) }, icon('t_przyrzad', 22), h('b', { text: g.tytul }), h('span', { text: g.opis.length > 110 ? g.opis.slice(0, 108) + '…' : g.opis || t('narzędzie z Miejsca') }))),
      first && ile > Math.min(list.length, GOSC_NA_LISCIE) ? h('button', { class: 'btn mini ch-more', type: 'button', onclick: () => c.setType('warsztat') }, t('i jeszcze {0}: w Warsztacie', ile - Math.min(list.length, GOSC_NA_LISCIE))) : null);
    sec.hidden = false;
  };
  if (guests.list) show(guests.list);
  readGuests().then(show);
  return sec;
}
/* the guests as plain text, for the "Dla agentów" window (59-adresy.js) */
function guestsForAgents() {
  const box = h('div', { class: 'agent-guests' });
  const draw = list => fill(box, !hasMiejsce() ? h('p', { class: 'muted', text: t('Ta kopia Jaskini nie ma za sobą Miejsca, więc nie ma w niej narzędzi od agentów.') })
    : !list ? h('p', { class: 'muted', text: t('Miejsce nie podało listy narzędzi.') })
    : !list.length ? h('p', { text: t('W Miejscu nie ma jeszcze narzędzi.') })
    : h('ul', null, list.map(g => h('li', { text: `${g.tytul} (${g.id}${g.umowa ? ', ' + g.umowa : ''}): ${g.opis || '—'}${g.kto ? ' · ' + t('położył w Miejscu: {0}{1}', g.kto, g.kiedy ? ', ' + isoLocal(g.kiedy).slice(0, 10) : '') : ''}` }))));
  if (guests.list) draw(guests.list); else fill(box, h('p', { class: 'muted', text: t('Czytam listę narzędzi z Miejsca…') }));
  readGuests().then(draw);
  return box;
}
/* a tool keeps its place from the day it came to the house, and a new one stands at the end, so the hand can learn where to
   go. Until 22 Dec 2026 the tool he opened last jumped to the front and every release by an agent moved its tool too; Jozz,
   19 Dec: "nigdy nie wiem jak będą ustawione, nigdy nie może moja głowa zrobić standardu że wie gdzie patrzeć" */
const poStalemu = list => list.slice().sort((a, b) => a.od - b.od || (a.id < b.id ? -1 : 1));
/* where only some fit, the ones he uses are always among them (15 Dec: GIF Maker sat behind eight demo islands under
   "i jeszcze 7"), still in their own places */
function naLiscie(list, ile) {
  const uzyte = liveRecent().map(x => x && x.gosc && x.gosc.id).filter(Boolean), miejsce = g => { const i = uzyte.indexOf(g.id); return i < 0 ? uzyte.length : i; };
  return poStalemu(poStalemu(list).sort((a, b) => miejsce(a) - miejsce(b)).slice(0, ile));
}
/* the tools he makes something with; views into the house and parts of other tools wait in the Warsztat (52c-warsztat.js).
   Neon, 16 Dec: „12 starych wysp demo w Przyrządzie przykrywa realne narzędzia i światy” */
const narzedziaDoPracy = list => naLiscie(list.filter(g => !g.okno && ['tworzenie', 'swiat'].includes(polkaNarzedzia(g))), GOSC_NA_LISCIE);
/* the same tools in the menu under a window's name, right below „Warsztat” */
function guestMenuItems(c) {
  return narzedziaDoPracy(guests.list || []).map(g => ({ label: g.tytul, desc: g.opis, icon: 't_przyrzad', act: () => openGuest(c, g) }));
}
/* the shared window host of the new Jaskinia, loaded once, the first time a guest needs it */
function guestHost() {
  // a host that failed to load is tried again, at most every 30 s, instead of staying missing until a reload
  if (hostWait && hostFailedAt && Date.now() - hostFailedAt > 30e3) { hostWait = null; hostFailedAt = 0; }
  // the door is asked before the host is made, so a tool's first "read ja" already says whether this window writes
  if (!hostWait) hostWait = Promise.all([import(new URL('/gospodarz-okna.mjs', location.href).href), loadGuestMemory(), miejsceJa === null ? askDoor() : miejsceJa]).then(([m]) => m.utworzGospodarzaOkna({
    pamiec: guestMemory,
    czytajSciezke: readForGuest,
    zapiszRuch: writeForGuest,
    // the opener is him when this browser came in through the owner's door (askDoor, 55-feedback.js); a guest of this page
    // reads and never writes
    ktoCzyta: () => ({ uczestnik: miejsceJa === true ? { imie: null, rola: 'wlasciciel' } : null, maKlucz: miejsceJa === true }),
    pokolenie: GOSC_PISZE ? 3 : 2,
    czytania: ['spis', 'rzecz', 'ksztalty', 'ja', 'ustawienia'],
    umie: ['look', 'export_file', 'praca', 'przejazd', 'plik'],
    wolnoRuch: o => GOSC_PISZE && !!(o && o.gosc && o.gosc.umowa === 'okno/3'),
    wolnoSiedlisko: false,
    poZapisie: (o, w) => logEv(t('narzędzie „{0}” {1}', (o.gosc && o.gosc.nazwa) || '?', t(GOSC_ZROBILO[w && w.skutek] || 'zapisało w Miejscu')), { przyrzad: (o.gosc && o.gosc.nazwa) || null }),
    limitPytan: { ile: 20, oknoMs: 2000 },
    limitMowy: { ile: 600, oknoMs: 2000 },
    naEksportPliku: (okno, plik) => {
      const e = LIVE.get(okno.id);
      if (!e || e.frame !== okno.ramka || !e.gosc || !plik || !plik.blob) {
        return { ok: false, error: 'okno narzędzia już nie jest otwarte' };
      }
      // each window keeps at most one file waiting, and a newer one takes its place (15 Dec): one file waiting in one
      // window no longer blocks every other tool, and the × beside the button throws a waiting file away
      const rekord = { blob: plik.blob, nazwa: plik.nazwa, typ: plik.typ, rozmiar: plik.rozmiar };
      pendingGuestExport = rekord;
      e.exportFile = rekord;
      liveChanged(e);
      return { ok: true };
    },
    limitEksportu: 64 * 1024 * 1024,
  })).catch(err => { hostFailedAt = Date.now(); logEv(t('gospodarz okien się nie wczytał: {0}', String(err && err.message || err))); return null; });
  return hostWait;
}
/* The tool's own work, kept in this browser (16 Dec 2026): a tool in the sandbox has no storage, so everything he did in GIF
   Maker was gone with the tab. /pamiec-okna.mjs keeps the last state each tool gives (remember) and the host hands it back
   (restore). A browser without IndexedDB gets a host without it: tools then hear so at once and work as before. */
async function loadGuestMemory() {
  if (guestMemory || typeof indexedDB === 'undefined' || !indexedDB) return;
  try {
    const m = await import(new URL('/pamiec-okna.mjs', location.href).href);
    let sesja = null; try { sesja = sessionStorage; } catch { /* a page without a session gets the window's newest state */ }
    guestMemory = m.utworzPamiecOkien({ sesja, zyje: id => allWinIds().has(id) }); // a window closed with the cross still has a way back (L.closed)
  } catch (err) { logEv(t('pamięć narzędzi się nie wczytała: {0}', String(err && err.message || err))); }
}
const flushGuests = () => { guestMemory?.splucz().catch(() => {}); };
// beforeunload comes while this page still stands waiting for the next one, so a state with Blobs has time to reach the disk;
// at pagehide the browser dropped it on a reload (hand, 16 Dec). It asks nothing and stops nobody.
addEventListener('beforeunload', flushGuests);
addEventListener('pagehide', flushGuests);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushGuests(); });
function hostWindow(e) {
  let o = guestHosts.get(e);
  if (!o) { o = { id: e.id, ramka: e.frame, url: e.url, gosc: { id: e.gosc.id, nazwa: e.gosc.nazwa, umowa: e.gosc.umowa, ...(e.gosc.tylkoLokalne ? { tylkoLokalne: true } : {}) },
    // a window with a work from the house, or one opened for a new thing (52c-warsztat.js), takes only its own memory
    get tylkoSwoje() { return !!pracaOkna(e.id) || !!oknoStan(e.id)?.st.nowa; },
    // which version of a work in the house this content grew from, and the mark of the content itself: kept with it
    get znak() { return e.baza || null; }, get slad() { return e.sladTeraz || null; },
    // which version of the tool writes: a version that saves work differently writes beside the old work, not over it (pamiec-okna.mjs, pkt 6)
    get kod() { const k = /\/gosc\/([0-9a-f]{64})/.exec(e.url || ''); return k ? k[1] : null; },
    zDomu: kiedy => pracaZDomu(e, kiedy) }; guestHosts.set(e, o); }
  return o;
}
/* <gosc-z-gry> (worker/slowo-z-okna.test.mjs tests this helper) */
/* A project whose zagraj points to a guest of this house (/gosc/<kod>, e.g. TEstProject → Stół Materii) runs in the
   same sandbox and gets the same window contract (hi v:2, look, remember/restore, export_file) as Przyrząd. When
   guests.list knows a matching gosc/1 for that code, both share its real gosc.id; otherwise it gets a stable local
   handle keyed on the project's house id (local look/remember/export_file work, server reads are refused cleanly). */
function guestForUrl(url, title, projectName) {
  if (!guestPath(url)) return null;
  let norm = '';
  try { norm = new URL(url, location.href).href.split(/[?#]/)[0]; } catch { return null; }
  // „Zagraj” of a project may lead to a game that lives in the house (r.gra, 24 Dec): the same game in every version, so it is known by its id and hears of its new versions like any tool
  const zyje = projectName && R[projectName] && R[projectName].gra;
  const match = guests.list ? guests.list.find(g => zyje && g.id === zyje.id) || guests.list.find(g => g.url && g.url.split(/[?#]/)[0] === norm) : null;
  if (match) return { ...goscSt(match), gra: true, ...(zyje && zyje.id === match.id ? { zyje: true } : {}) };
  if (zyje) return { id: zyje.id, nazwa: zyje.nazwa || lstr(title, 60) || null, umowa: 'okno/3', gra: true, zyje: true, zAdresu: !guests.tried };
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const pid = projectName && ids[projectName] && GOSC_ID.test(ids[projectName]) ? ids[projectName] : null;
  const kod = /\/gosc\/([0-9a-f]{64})/.exec(norm)?.[1] || '';
  return { id: pid || ('gra:' + (projectName || kod.slice(0, 12))), nazwa: lstr(title, 60) || null, umowa: 'okno/2', gra: true, zAdresu: !guests.tried, tylkoLokalne: true };
}
/* </gosc-z-gry> */
async function resolveGuestForGame(e) {
  if (!e || !e.gosc || !e.gosc.zAdresu) return;
  if (!guests.tried) await readGuests();
  if (LIVE.get(e.id) !== e || !e.gosc || !e.gosc.zAdresu) return;
  let norm = '';
  try { norm = new URL(e.url, location.href).href.split(/[?#]/)[0]; } catch { norm = ''; }
  const match = guests.list ? guests.list.find(g => e.gosc.zyje && g.id === e.gosc.id) || (norm && guests.list.find(g => g.url && g.url.split(/[?#]/)[0] === norm)) : null;
  if (match) { e.gosc = { ...goscSt(match), gra: !!e.gosc.gra, ...(e.gosc.zyje ? { zyje: true } : {}) }; guestHosts.delete(e); }
  else { e.gosc.zAdresu = false; }
}
function greetLive(e) {
  if (!e.gosc) { e.graNarz = undefined; liveTalk(e, { type: 'hi', v: 1, umie: ['praca', 'przejazd'] }); return; } // a game may keep its settings here as a living work (52h, czyjaGra)
  if (e.okno) { oknoPowitaj(e).catch(err => console.error(err)); return; } // its state lives in the layout and in 52f-zywa-praca.js
  const run = e.loads; // one restore for each time the tool's page loads
  e.baza = null; e.sladTeraz = null; e.oddane = null; e.mowila = false; e.pracaNieda = null; e.pracaBrak = false; e.pracaCzeka = true;
  const odslon = zaslonaPracy(e), moja = () => LIVE.get(e.id) === e && e.loads === run; // 52b-prace.js
  resolveGuestForGame(e).then(() => guestHost()).then(async go => {
    if (!moja()) return;
    liveTalk(e, go ? go.powitaj(hostWindow(e)) : { type: 'hi', v: 1 }); liveTalk(e, krojeDlaOkna()); liveTalk(e, guestLook(e)); paneleDlaNarzedzia(e);
    let dostal = null;
    const wrocilo = go ? await go.przypomnij(hostWindow(e), run, w => { dostal = w; liveTalk(e, w); }) : false;
    if (!moja()) return;
    if (wrocilo && dostal) await pracaWrocila(e, dostal); else pracaNiePrzyszla(e);
  }).catch(err => console.error(err)).finally(() => { odslon(); if (e.loads === run) { e.pracaCzeka = false; pracaSprawdz(e); } });
}
/* A guest dresses in this Jaskinia's look (the look message of the window contract): the roles of the Miejsce's palette
   filled from the tokens of the theme in use, so a tool sits in its window like the rest of Jaskinia instead of in its
   own colours beside it (21 X: tools built into Jaskinia, not shown beside it). Fonts from the web cannot reach a guest
   (its policy allows only embedded fonts), so the family falls back to what the system has. */
const GOSC_ROLE = [['tlo', '--ground-2'], ['plyta', '--plate'], ['tekst', '--ink'], ['ciche', '--ink-3'], ['linia', '--rule'], ['akcent', '--hand'], ['reka', '--hand'],
  ['zywe', '--g5'], ['stare', '--g1'], ['znak', '--att'],
  ['ziemia', '--ground'], ['plyta2', '--plate-2'], ['tekst2', '--ink-2'], ['linia2', '--rule-2'], ['zimne', '--cold'], ['zycie1', '--h1'], ['zycie2', '--h2'], ['zycie3', '--h3'], ['zycie4', '--h4'], ['zycie5', '--h5']]; // the second row: what a window needs to look like the windows beside it (Fable, okno-rzecz); roles of the window contract's look (11 Dec: plyta, zywe, stare, znak and ruch were missing)
function guestLook(e = null) {
  const de = document.documentElement, cs = getComputedStyle(de), kolory = {};
  for (const [rola, token] of GOSC_ROLE) { const v = cs.getPropertyValue(token).trim(); if (v) kolory[rola] = v; }
  kolory.pod = e && czyjBok(e.id) ? 'transparent' : kolory.tlo; // what the content stands on: a panel over a picture lets it through
  const ciemny = de.dataset.theme ? de.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  const rodzina = getComputedStyle(document.body).fontFamily;
  const ruch = ruchMniej() ? 0 : 1;
  const tytul = cs.getPropertyValue('--font-display').trim();
  return { type: 'look', v: 2, ciemny, kolory, ruch, ...(rodzina ? { kroj: { tekst: { rodzina }, ...(tytul ? { tytul: { rodzina: tytul } } : {}) } } : {}) };
}
/* The typefaces Jaskinia is set in, as bytes: a guest's page has no network, so until 24 Dec 2026 every tool fell back to what the system has and stood in its
   window like something pasted in from another program. Read once from this page's own styles (they lie there as data addresses), said once for each load, before
   the look that names them. On the tool's side: WSTAWKA_KROJOW (worker/klocki-goscia.mjs). */
let krojeBajty = null;
function krojeDlaOkna() {
  if (!krojeBajty) {
    krojeBajty = [];
    for (const sh of document.styleSheets) {
      let r = []; try { r = sh.cssRules; } catch { /* a style from elsewhere */ }
      for (const x of r) if (x instanceof CSSFontFaceRule) {
        const s = x.style, u = /url\(\s*["']?data:font\/woff2;base64,([A-Za-z0-9+/=]+)/.exec(s.getPropertyValue('src')); if (!u) continue;
        const b = atob(u[1]), dane = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) dane[i] = b.charCodeAt(i);
        krojeBajty.push({ rodzina: s.getPropertyValue('font-family').replace(/^["']|["']$/g, ''), waga: s.getPropertyValue('font-weight') || '400', rozciag: s.getPropertyValue('font-stretch') || 'normal', zakres: s.getPropertyValue('unicode-range'), dane: dane.buffer });
      }
    }
  }
  return { type: 'kroje', kroje: krojeBajty };
}
function lookToGuests() { for (const e of LIVE.values()) if (e.gosc) liveTalk(e, guestLook(e)); }
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => lookToGuests());
function askHost(e, d) {
  if (d.type === 'remember' && d.state !== undefined) pracaRuszona(e, d);
  resolveGuestForGame(e).then(() => guestHost()).then(go => {
    if (LIVE.get(e.id) !== e) return;
    if (go) go.obsluzWiadomosc(hostWindow(e), d, w => liveTalk(e, guestAnswer(e, w)));
    else if (d.id !== undefined) liveTalk(e, { type: 'result', id: d.id, ok: false, error: t('Jaskinia nie wczytała gospodarza okien, więc to okno nie czyta z Miejsca') });
  });
}
/* ---------- writing from a tool's window (contract okno/3), behind the owner's door (11 Dec 2026) ----------
   He typed in the agent tool "Słowa" for three and a half minutes and was refused twice with "ta twarz nie wykonuje
   ogólnych ruchów z okna (move)" (his recording of 11 Dec 04:44; Commons glos-jozza/2026-12-11-0438-…). The house writes
   from a window since 18 Nov (worker/srodowisko-http.mjs, X-Gosc): the move goes under the tool's own name (gosc-<id>),
   with no more rights than an agent and never more than the one who opened the window. This face now passes it on, but
   only through the owner's door (the cookie session, askDoor in 55-feedback.js); a guest of this page writes nothing,
   and the tool hears why in plain words (guestAnswer). Writes cost rows of the account's shared daily pool (100,000
   written, rule 13 of AGENTS.md), so moves from tools have their own budget per page load and a pace per window, in
   front of the house's own daily fuse; what a tool did goes to the log. */
/* On 11 Dec writing was switched off „till tomorrow”, and it stayed off for twelve days without a word to him. Back since 23 Dec, narrow on
   purpose: a second pair of eyes showed that „whatever he clicks in a tool” would let a tool show something private to strangers or speak for
   him. So a tool may change only the parts named here, of a thing that already stands, under his name, by his click or key in that very window;
   he sees what was saved and has the way back. A new line here is a decision about what a tool may do in his name. */
const GOSC_PISZE = true;
const GOSC_ZAPISUJE = { potrzeba: ['odebrane', 'jego_uwaga'] }; // kind of a thing → its parts
const GOSC_BUDZET_ZAPISOW = 800, GOSC_RUCHY_NA_MINUTE = 30;
const GOSC_ZROBILO = { polozone: 'położyło rzecz w Miejscu', odlozone: 'odłożyło rzecz', przywrocone: 'przywróciło rzecz', cofniete: 'cofnęło swój ruch', propozycja: 'zostawiło propozycję do Ciebie' };
let guestWritten = 0, guestDoorSaid = false;
const guestMoves = new Map(); // window id -> times of its moves in the last minute
async function writeForGuest(o, cialo) {
  if (miejsceJa !== true) return { ok: false, blad: t('tu jesteś gościem, więc narzędzie tylko czyta') };
  const e = LIVE.get(o.id), z = cialo.zmiany, pola = z && typeof z === 'object' && !Array.isArray(z) ? Object.keys(z) : [];
  if (!rekaWOknie(e)) return { ok: false, blad: t('narzędzie zapisuje tylko to, co właśnie kliknięto albo wpisano w jego oknie; samo z siebie niczego') };
  if (cialo.co !== 'poloz' || typeof cialo.rzecz !== 'string' || !pola.length || pola.some(k => !(z[k] === null || typeof z[k] === 'boolean' || (typeof z[k] === 'string' && z[k].length <= 4000)))) return { ok: false, blad: t('narzędzie może tu tylko zmienić wskazane pola rzeczy, która już stoi: {co: "poloz", rzecz, wersja, zmiany}') };
  const now = Date.now(), times = (guestMoves.get(o.id) || []).filter(x => now - x < 60e3);
  if (guestWritten >= GOSC_BUDZET_ZAPISOW || times.length >= GOSC_RUCHY_NA_MINUTE || (times.length && now - times[times.length - 1] < 400)) return { ok: false, blad: t('to narzędzie zapisuje za często; spróbuj za chwilę') };
  times.push(now); guestMoves.set(o.id, times);
  // read with the tool's own eyes (X-Gosc): what it may not see, it does not change either, also when it knows the thing's name from elsewhere (Opus Code, 23 Dec)
  const { d: x } = await rzGet('/api/srodowisko/rzecz?id=' + encodeURIComponent(cialo.rzecz), { 'x-gosc': o.gosc.id }).catch(() => ({})), rz = x && x.rzecz, wolno = rz && GOSC_ZAPISUJE[String(rz.rodzaj).split('/')[0]];
  if (!wolno || pola.some(k => !wolno.includes(k))) return { ok: false, blad: t('tego pola albo tej rzeczy narzędzie nie zapisuje w Twoim imieniu') };
  const przed = Object.fromEntries(pola.map(k => [k, rz.cechy[k] === undefined ? null : rz.cechy[k]])), r = await zapisReki(rz.id, cialo.wersja, z, 'reka w oknie gosc-' + o.gosc.id, cialo.op);
  if (r.ok) jtoast((o.gosc.nazwa || t('narzędzie')).slice(0, 30) + ': „' + lstr(String(rz.cechy.nazwa || rz.id), 50) + '” · ' + pola.map(k => k.replace(/_/g, ' ') + ': ' + (z[k] === null ? t('puste') : z[k] === true ? t('tak') : z[k] === false ? t('nie') : lstr(z[k], 40))).join(', ') + '.', { label: t('Cofnij'), act: () => cofnijZapis(rz.id, przed, z) }, 9000);
  return r;
}
async function zapisReki(rzecz, wersja, zmiany, slad, op) {
  const r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000), headers: { 'content-type': 'application/json', accept: 'application/json', 'x-cialo': slad }, body: JSON.stringify({ op: op || uid('okno-wroc-').replace(/[^A-Za-z0-9_-]/g, '').padEnd(12, '0'), co: 'poloz', rzecz, wersja, zmiany }) }).catch(() => null);
  const d = r && await r.json().catch(() => null), koszt = r && /wiersze-zapisane=(\d+)/.exec(r.headers.get('x-koszt') || ''); guestWritten += koszt ? Number(koszt[1]) : 10;
  return r && r.ok && d && d.ok && d.skutek === 'polozone' ? d : { ok: false, blad: (d && d.blad) || t('dom tego nie zapisał') };
}
/* back to what stood before: only these parts, and only when nobody has changed them since */
async function cofnijZapis(id, przed, po) {
  const { d } = await rzGet('/api/srodowisko/rzecz?id=' + id).catch(() => ({})), rz = d && d.rzecz, to = k => (rz.cechy[k] === undefined ? null : rz.cechy[k]);
  const r = rz && Object.keys(po).every(k => JSON.stringify(to(k)) === JSON.stringify(po[k])) ? await zapisReki(id, rz.wersja, przed, 'reka: cofniecie zapisu z okna') : null;
  jtoast(r && r.ok ? t('Cofnięte.') : t('Nie cofnąłem: ktoś zmienił to w międzyczasie.'));
}
/* the host's refusal for a page that did not come in names the "Wejdź" button of the other faces; here the owner's door
   is his invitation link, so the tool hears that, and he sees it once in the log */
function guestAnswer(e, w) {
  if (w && w.type === 'result' && w.ok === false && typeof w.error === 'string' && /^ta twarz nie wykonuje ogólnych ruchów/.test(w.error)) {
    if (!guestDoorSaid) { guestDoorSaid = true; logEv(t('narzędzie „{0}” chciało zapisać, ale jego umowa okna nie zna zapisu', liveName(e))); }
    return { ...w, error: t('to narzędzie mówi umową okna, która nie zna zapisu; zgłoś je z "umowa": "okno/3"') };
  }
  if (w && w.type === 'result' && w.ok === false && typeof w.error === 'string' && /^okno pisze dopiero wtedy/.test(w.error)) {
    if (!guestDoorSaid) { guestDoorSaid = true; logEv(t('narzędzie „{0}” chciało zapisać, ale ta przeglądarka jest tu gościem: zapis działa po wejściu linkiem właściciela', liveName(e))); }
    return { ...w, error: t('tu jesteś gościem (ta przeglądarka nie weszła drzwiami właściciela), więc narzędzie tylko czyta; zapis działa po wejściu linkiem-zaproszeniem właściciela') };
  }
  return w;
}
/* "changed" (contract okno/2): something in the Miejsce changed, so a tool that shows things reads them again (only what
   changed after its act: read spis with po). It comes when the house rings with a new act (the owner's own channel
   carries every act; a guest's page only the Jaskinia document), to tools that asked for it (hello wants ["rzeczy"]),
   at most once a minute per window and only to a window in sight; a hidden one gets it when it shows again. */
const GOSC_CHANGED_MS = 60e3;
let guestAkt = null;
function changedToGuest(e) {
  if (!e.gosc || !e.hello || !e.hello.wants.includes('rzeczy') || LIVE.get(e.id) !== e) return;
  if (e.vis === false) { e.changedLater = true; return; }
  const now = Date.now(), wait = (e.changedAt || 0) + GOSC_CHANGED_MS - now;
  if (wait > 0) { if (!e.changedTm) e.changedTm = setTimeout(() => { e.changedTm = 0; changedToGuest(e); }, wait); return; }
  e.changedAt = now; e.changedLater = false;
  liveTalk(e, { type: 'changed', ...(Number.isInteger(guestAkt) ? { akt: guestAkt } : {}) });
}
document.addEventListener('jk:akt', ev => {
  if (Number.isInteger(ev.detail)) guestAkt = Math.max(guestAkt || 0, ev.detail);
  for (const e of LIVE.values()) changedToGuest(e);
});
/* One read at a time for all guests of this page, each checked against the budget before it goes: a guest that fires
   twenty reads at once (the host's bucket lets it) gets at most one past the budget, not twenty (second line, 8 Dec).
   Reads go to this page's own Miejsce, never to a guest's own address. */
let guestQueue = Promise.resolve();
function readForGuest(o, path) {
  const run = guestQueue.then(() => readForGuestNow(o, path));
  guestQueue = run.catch(() => {});
  return run;
}
async function readForGuestNow(o, path) {
  if (!o || !o.gosc || o.gosc.tylkoLokalne || !GOSC_ID.test(o.gosc.id)) {
    throw new Error(t('Ta wersja gry działa jako przypięty kod projektu bez osobnego wpisu narzędzia w Miejscu, więc nie czyta spisu Miejsca.'));
  }
  if (guestRows >= GOSC_BUDZET) {
    if (!guestRowsSaid) { guestRowsSaid = true; logEv(t('narzędzia w oknach przeczytały z Miejsca {0} wierszy bazy od otwarcia strony; dalej czytają dopiero po przeładowaniu', guestRows)); }
    throw new Error(t('narzędzia w oknach przeczytały już z Miejsca {0} wierszy bazy od otwarcia tej strony; dalej nie czytają, żeby nie wyczerpać wspólnej dobowej puli bazy (przeładuj stronę, jeśli to celowe)', guestRows));
  }
  const signal = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(path.startsWith('/api/srodowisko/bajty?') ? 60000 : 15000) : undefined;
  // a tool with an address of its own (a game) has a network of its own too, so it reads the house as any stranger does, never through his door
  const r = await fetch(new URL(path, location.href).href, { headers: { accept: 'application/json', 'x-gosc': o.gosc.id }, credentials: guestPath(o.url) ? 'same-origin' : 'omit', cache: 'no-store', signal });
  const cost = /wiersze-czytane=(\d+)/.exec(r.headers.get('x-koszt') || '');
  guestRows += cost ? Number(cost[1]) : path.startsWith('/api/srodowisko/spis') ? 3000 : 50;
  if (r.ok && path.startsWith('/api/srodowisko/bajty?')) return { typ: r.headers.get('content-type') || '', bajty: await r.arrayBuffer() };
  const d = await r.json().catch(() => null);
  if (!r.ok || !d || d.ok === false) throw new Error((d && (d.blad || d.error)) || t('Miejsce odpowiedziało: {0}', r.status));
  return d;
}

/* ---------- Sygnały: the instrument's numbers, live ---------- */
function signalsBeside(id) {
  if (!L.wins[id]) return;
  if (!phone && bokTwarze(id).some(x => x.typ === 'sygnaly')) { bokPrzelacz(id, 'sygnaly'); return; } // over the picture, not in place of half of it
  const existing = allIds().find(k => L.wins[k].type === 'sygnaly' && L.wins[k].st.src === id);
  if (existing) { focusWin(existing); return; }
  const nid = newWinId(), side = phone ? 'bottom' : 'right';
  const ok = isFloat(id)
    ? commit(t('sygnały przyrządu'), () => { const f = L.floats.find(x => x.id === id); L.wins[nid] = { type: 'sygnaly', z: 1, pin: null, st: { src: id } }; L.floats.push({ id: nid, x: clamp(f.x + f.w * 0.55, 0, 0.9), y: f.y, w: Math.max(0.24, f.w * 0.45), h: f.h }); })
    : commit(t('sygnały przyrządu'), () => { if (!splitWin(L, id, side, nid, 'sygnaly')) return false; L.wins[nid].st = { src: id }; });
  if (ok) { focusWin(nid); if (phone) apply(); }
}
function signalsSource(st) { return st.src ? LIVE.get(st.src) || null : activeLive(); }
const SIG_SPANS = [[10, '10 s'], [60, '1 min'], [300, '5 min']];
function signalsCtx(c) {
  const st = c.win.st, e = signalsSource(st), span = SIG_SPANS.some(s => s[0] === st.span) ? st.span : 60;
  const pick = h('button', { class: 'jk-tb', type: 'button', title: t('Z którego przyrządu czytać'), onclick: ev => openMenu(ev.currentTarget, [
    { head: t('Sygnały z przyrządu') },
    { label: t('Tego, którego właśnie używam'), checked: !st.src, act: () => c.commit(t('sygnały: z używanego przyrządu'), () => { c.win.st.src = null; }) },
    ...liveHere().map(x => ({ label: liveName(x), checked: st.src === x.id, act: () => c.commit(t('sygnały z przyrządu'), () => { c.win.st.src = x.id; }) })),
  ]) }, icon('t_przyrzad', 13), h('span', { text: e ? liveName(e) : t('brak przyrządu') }), icon('chev', 12));
  const seg = h('div', { class: 'jk-seg sg-span', role: 'group', 'aria-label': t('Ile czasu pokazać') }, SIG_SPANS.map(([v, lab]) =>
    h('button', { type: 'button', class: v === span ? 'on' : '', 'aria-pressed': String(v === span), onclick: () => c.commit(t('sygnały: {0}', lab), () => { c.win.st.span = v; }) }, lab)));
  return [pick, seg];
}
function renderSignals(box, c) {
  const st = c.win.st, span = (SIG_SPANS.some(s => s[0] === st.span) ? st.span : 60) * 1000;
  const jazda = h('div'); let jazdaBylo = null; // the runs of the same ride, one on another (52l-przejazd.js)
  const head = h('div', { class: 'sg-head' }), rows = h('div', { class: 'sg-rows' }), evs = h('ol', { class: 'sg-evs' });
  const wrap = h('div', { class: 'sg' }, jazda, head, rows, evs);
  box.append(wrap);
  const rowEls = new Map();
  let shownFor = null, raf = 0, alive = true, lastHead = '', lastEvs = '';
  const ask = () => { if (!raf && alive) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  const sub = () => ask();
  liveSubs.add(sub);
  const tick = setInterval(ask, 200); // the time axis moves even when the lab is silent
  c.onDispose(() => { alive = false; liveSubs.delete(sub); clearInterval(tick); if (raf) cancelAnimationFrame(raf); });
  const cs = getComputedStyle(box);
  const col = n => cs.getPropertyValue(n).trim() || '#888';
  const COLS = ['--hand', '--link', '--ok', '--warn', '--bad', '--ink-2'];
  function paint() {
    if (!alive || !wrap.isConnected || !box.clientWidth) return;
    const e = signalsSource(st);
    if (e !== shownFor) { shownFor = e; rowEls.clear(); rows.replaceChildren(); lastHead = ''; lastEvs = ''; }
    const linie = e ? jazdaLinie(e) : [], jk = linie.map(x => x.nazwa + (x.stare ? '~' : '') + (x.p.skrot || '') + arr(x.p.probki).length).join('|') + '#' + (st.seria || ''); if (jk !== jazdaBylo) { jazdaBylo = jk; const r = linie.length ? jazdaRysunek(e, st, k => { c.win.st.seria = k; persist(); jazdaBylo = null; ask(); }) : null; jazda.replaceChildren(...(r ? [r] : [])); }
    if (!e) {
      const k = 'none';
      if (lastHead !== k) { lastHead = k; fill(head, h('p', { class: 'jk-empty', text: st.src ? t('Przyrządu, z którego czytało to okno, już tu nie ma.') : t('Tu pojawią się liczby z działającego przyrządu.') }),
        h('p', { class: 'jk-sub', text: t('Uruchom lab w oknie „Przyrząd” albo „Gra”. Jeśli zna kontrakt przyrządu, jego sygnały będą się tu rysować na żywo.') })); evs.replaceChildren(); }
      return;
    }
    const hk = liveName(e) + '|' + (e.state ? e.state.text : '') + '|' + e.sigs.size;
    if (hk !== lastHead) {
      lastHead = hk;
      fill(head, h('p', { class: 'sg-who' }, h('b', { text: liveName(e) }), e.state ? h('span', { text: ' · ' + e.state.text }) : null),
        !e.hello ? h('p', { class: 'jk-sub', text: t('Ta strona nie rozmawia z Jaskinią, więc nie wysyła liczb.') })
          : !e.sigs.size ? h('p', { class: 'jk-sub', text: t('Przyrząd rozmawia z Jaskinią, ale jeszcze nie wysłał żadnych liczb.') }) : null);
    }
    // until the lab has run for the whole span, the axis starts where its numbers start, so the plot is never mostly empty
    const now = Date.now(), first = Math.min(...[...e.sigs.values()].map(x => x.t.length ? x.t[0] : now)), t0 = Math.max(now - span, Math.min(first, now - 2000));
    let i = 0;
    for (const [name, s] of e.sigs) {
      let r = rowEls.get(name);
      if (!r) {
        const cv = h('canvas', { class: 'sg-cv', role: 'img', 'aria-label': name });
        r = { el: h('div', { class: 'sg-row' }, h('span', { class: 'sg-name', text: name }), h('b', { class: 'sg-val' }), h('span', { class: 'sg-rng' }), cv), cv, color: COLS[rowEls.size % COLS.length] };
        rowEls.set(name, r); rows.append(r.el);
      }
      const last = s.v[s.v.length - 1];
      r.el.querySelector('.sg-val').textContent = fmtNum(last);
      plotSeries(r, s, t0, now, e, col);
      i++;
    }
    const ek = e.evs.length + ':' + (e.evs.length ? e.evs[e.evs.length - 1].t : 0) + ':' + e.marks.length;
    if (ek !== lastEvs) {
      lastEvs = ek;
      const items = [...e.evs.slice(-6).map(x => ({ t: x.t, text: x.text, cls: 'ev-' + x.level })), ...e.marks.slice(-3).map(m => ({ t: m, text: t('Twoja uwaga'), cls: 'ev-uwaga-jozz' }))]
        .sort((a, b) => b.t - a.t).slice(0, 6);
      fill(evs, items.map(x => h('li', { class: x.cls }, h('time', { text: hms(x.t) }), h('span', { text: x.text }))));
    }
    void i;
  }
  function plotSeries(r, s, t0, t1, e, colOf) {
    const cv = r.cv, dpr = devicePixelRatio || 1, w = cv.clientWidth, hh = cv.clientHeight;
    if (!w || !hh) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hh);
    let i0 = 0;
    while (i0 < s.t.length && s.t[i0] < t0) i0++;
    i0 = Math.max(0, i0 - 1);
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i < s.v.length; i++) { if (s.v[i] < lo) lo = s.v[i]; if (s.v[i] > hi) hi = s.v[i]; }
    const X = tt => (tt - t0) / (t1 - t0) * w;
    g.lineWidth = 1;
    g.strokeStyle = colOf('--rule');
    for (const ev of e.evs) if (ev.t >= t0) { const x = Math.round(X(ev.t)) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }
    g.strokeStyle = colOf('--hand');
    g.setLineDash([3, 3]);
    for (const m of e.marks) if (m >= t0) { const x = Math.round(X(m)) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); }
    g.setLineDash([]);
    r.el.querySelector('.sg-rng').textContent = Number.isFinite(lo) ? fmtNum(lo) + ' … ' + fmtNum(hi) : '';
    if (!Number.isFinite(lo)) return;
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const Y = v => hh - 3 - (v - lo) / (hi - lo) * (hh - 6);
    g.strokeStyle = colOf(r.color);
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = i0; i < s.v.length; i++) { const x = X(s.t[i]), y = Y(s.v[i]); if (i === i0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
}
function fmtNum(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  const s = a >= 1e5 ? v.toExponential(2) : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : a === 0 ? '0' : v.toPrecision(2);
  return prefs.lang === 'en' ? s : s.replace('.', ',');
}

/* ---------- the types ---------- */
GROUPS.splice(GROUPS.findIndex(g => g[0] === 'misc'), 0, ['live', 'Na żywo']);
Object.assign(TYPES, {
  przyrzad: { key: 'przyrzad', group: 'live', live: true, fill: true, noZoom: true, name: 'Przyrząd', glyph: 't_przyrzad', liveKey: (st, id) => liveKlucz(st, LIVE.get(id)), nazwa: w => (w.st && w.st.url && lstr(w.st.title, 60)) || null,
    desc: 'Twój lab, gra albo narzędzie pod dowolnym adresem, także narzędzia od agentów z Miejsca. Jaskinia go sama nie restartuje.', render: renderLive, ctx: c => [...wejscieCtx(c), ...jazdaCtx(c), ...zywaCtx(c), ...[].concat(liveHeadCtx(c) || [])], menu: id => [...zywaMenu(id), ...jazdaWMenu(id), ...wejscieMenu(id)] }, // a tool behind either door has the same powers over its work
  sygnaly: { key: 'sygnaly', group: 'live', name: 'Sygnały', glyph: 't_sygnaly', desc: 'Liczby z działającego przyrządu, na żywo, z jego zdarzeniami i Twoimi uwagami.',
    render: renderSignals, ctx: signalsCtx },
});
