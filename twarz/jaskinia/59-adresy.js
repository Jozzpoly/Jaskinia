/* ---------- addresses (v6.1): everything Jozz or an agent points at has a link ----------
   v6 handled only #repo~ clicks inside windows, silently swallowed every other #link ("Pełna historia" did nothing) and
   ignored the address the page was opened with, so neither Jozz nor an agent could open Jaskinia on a given thing.
     #rzecz~name-id   any thing of the house, exactly that one (23 Dec, 59a-linki.js); the same as /rzecz/name-id, which is the address to give
     #repo~Name   a project: selected, with a card on screen that follows the selection
     #gra~Name    a game: its newest version plays, like „Zagraj”
     #gra~Name~a+b  two versions side by side; each is a commit (7 signs will do), `najnowsza` or `glowna` (the project's main page)
     #m~id        a material: the Materiały window shows it
     #pulpit~A+B*C  a whole desk: windows by their names, + one under another, * the next column
     #pulpit      an empty desk; #wszystkie-pulpity: all of them as pictures
     #pulpit~id   a desk of the house, exactly as somebody left it (59e-pulpit.js); the same as /rzecz/name-id; #pulpity: the list of them
     #przeglad, #granie, #statystyki, #projekt, #sciana, #start, #tworzenie: that tab, whole; closed, it comes back
     #uklad~id    any other layout (a tab), by its id or its name
     #proba~id    a new gesture on the table: a desk with what it needs and a note what to do (57d-co-nowego.js)
     #co-nowego   that window; #co-nowego~proby: its tab with the trials that wait for his eye (57g-proby-do-oceny.js)
     #ustawienia  the settings; #ustawienia~wyglad (zachowanie, jezyk, uklady, …) that section of them
     #agenci, #notatki, #materialy, #historia, #wiedza, #mapa (#panorama): that window; an address Jaskinia does not know says so
   The bar names what stands in the window under his hand (59a-linki.js, ustawPasek), on a desk else the desk itself, anywhere else the selected project, through replaceState, which never adds a history step. While the phone's
   Back guard stands (50-shell.js: one history entry under the sheets), the address is left as it is: the entry under the
   guard keeps the same address, so stepping Back off the guard changes nothing and only closes the sheet. */
const ROUTE_WIN = { rozmowa: 'rozmowa', agenci: 'agenci', notatki: 'notatki', materialy: 'materialy', historia: 'historia', wiedza: 'wiedza', mapa: 'mapa', panorama: 'mapa', sciana: 'sciana', statystyki: 'statystyki', kataster: 'kataster', spis: 'spis', zagraj: 'zagraj', czeka: 'czeka', rzecz: 'rzecz', 'co-nowego': 'nowe', nowe: 'nowe' };
function readHash(hash) {
  const raw = String(hash || '').replace(/^#/, '');
  try { return decodeURIComponent(raw); } catch { return raw; }
}
// what a link from outside could not find stands until it is read: he may be looking at the page that is just opening (24 Dec: two seconds and it was gone)
const nieMa = (co, inner) => jtoast(co, null, inner ? undefined : 15000);
/* returns true when the address named something Jaskinia has. inner: a link clicked inside a window (it only selects,
   as before); otherwise the address came from outside (opened, typed, an agent) and the thing is put on screen */
function route(hash, inner) {
  const h0 = readHash(hash);
  if (!h0 || !store) return false;
  const i = h0.indexOf('~'), k = (i < 0 ? h0 : h0.slice(0, i)).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), v = i < 0 ? '' : h0.slice(i + 1); // „#ściana” is „#sciana”: he types the word he sees on the tab (24 Dec)
  if (k === 'rzecz' && v) { rzeczZAdresu(String(hash).replace(/^#rzecz~/i, ''), inner ? L.focus : null); return true; } // as it was written: its parts carry signs of their own
  if (k === 'notatka' && v) {
    if (!store.notes[v]) { nieMa(t('Tej notatki tu nie ma. Notatki są tylko na Twoich urządzeniach.'), inner); return false; }
    openWinOfType('notatki', { free: true, w: 0.5, h: 0.7, st: { note: v } }); logEv(t('adres: {0}', '#' + h0)); return true;
  }
  if (k === 'repo') {
    const n = R[v] ? v : Object.keys(R).find(x => x.toLowerCase() === v.toLowerCase());
    if (!n) { nieMa(t('Nie znam projektu „{0}”.', v), inner); return false; }
    select(n, 'win');
    if (!inner && phone) { const k0 = allIds().find(id => L.wins[id].type === 'karta' && !L.wins[id].pin); if (k0) phoneSwitch(k0); else openWinOfType('karta', {}); } // one window at a time: the project shows only when its card does
    else if (!inner && !allIds().some(id => typeOf(L.wins[id]).follows && !L.wins[id].pin)) openWinOfType('karta', { free: true, w: 0.5, h: 0.8 });
    if (!inner) logEv(t('adres: {0}', '#' + h0));
    return true;
  }
  if (k === 'gra' && v) { logEv(t('adres: {0}', '#' + h0)); const tak = graZAdresu(v); if (!v.includes('+')) goscNaCalePole(); return tak; }
  if (k === 'pulpit' && pulpitId(v)) { rzeczZAdresu(v, inner ? L.focus : null); return true; } // a desk of the house (59e-pulpit.js)
  if (k === 'pulpit' && v) { logEv(t('adres: {0}', '#' + h0)); pulpitZAdresu(v).catch(err => console.error(err)); return true; }
  if (k === 'pulpit' && !v) { // an empty desk; the one he has not put anything on yet serves again, so the same link clicked twice leaves one tab
    const pusty = store.spaces.find(s => !s.L.tree && !s.L.floats.length && !(s.L.closed || []).length && s.L.podloga && !podlogaMaCos(s.L.podloga)); if (pusty) setSpace(pusty.id); else nowyPulpit(); return true;
  }
  if (k === 'wszystkie-pulpity' && !v) { setTimeout(wszystkiePulpity, 0); return true; } // after the click that brought him, like the lists
  if (k === 'pulpity' && !v) { setTimeout(() => pulpityMenu(document.querySelector('.jk-tab-add')), 0); return true; } // the desks of the house, after the click that brought him
  if (k === 'skocz' && !v) { setTimeout(skoczDo, 0); return true; } // after the click that brought him: that click would close the list
  if (k === 'm' && v) { showMaterial(v); logEv(t('adres: {0}', '#' + h0)); return true; }
  if (k === 'start' && v) { startUklad(v.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')); logEv(t('adres: {0}', '#' + h0)); return true; } // his projects laid as a pattern or as an agent's sketch says, to take or not
  // a tab by the name he sees on it (24 Dec: #granie and #przeglad led nowhere and said nothing); closed, it comes back. The wall and the
  // statistics are also windows: without their tab, and for a link inside a window, it is that window
  const zak = k === 'warsztat' ? 'tworzenie' : Object.hasOwn(PRESETS, k) ? k : null;
  if (zak && !v) {
    const sp = store.spaces.find(s => s.preset === zak);
    if (sp && !(inner && ROUTE_WIN[zak])) { setSpace(sp.id); return true; }
    if (zak === 'przeglad') { const st = store.spaces.find(x => x.preset === 'start') || store.spaces.find(x => maStart(x.L)); if (st) { setSpace(st.id); return true; } } // he took that tab off: its projects are on Start (26 Dec)
    if (!ROUTE_WIN[zak]) { addSpace(t(PRESETS[zak]), presetLayout(zak), zak); return true; }
  }
  if (k === 'uklad' && v) {
    const sp = store.spaces.find(s => s.id === v) || store.spaces.find(s => s.name.toLowerCase() === v.toLowerCase());
    if (!sp) { nieMa(/^u[0-9a-z]{4,12}$/.test(v) ? t('Tego pulpitu tu nie ma. Stoi na urządzeniach tego, kto go ułożył; „Zostaw ten pulpit…” w menu jego zakładki daje link, który działa u każdego.') : t('Nie ma układu „{0}”.', v), inner); return false; }
    setSpace(sp.id);
    return true;
  }
  if (k === 'proba' && v) { if (!cnProba(v)) { nieMa(t('Tej próby już nie ma.'), inner); return false; } logEv(t('adres: {0}', '#' + h0)); return true; }
  if (k === 'ustawienia') { openSettings(v.toLowerCase() || 'wyglad'); logEv(t('adres: {0}', '#' + h0)); return true; }
  const type = ROUTE_WIN[k];
  if (type && TYPES[type]) { if (type === 'nowe' && v === 'proby') { CP.otworz = true; setTimeout(rzRysuj, 0); } openWinOfType(type, { free: true, w: 0.62, h: 0.82, czyta: !inner }); logEv(t('adres: {0}', '#' + h0)); return true; }
  return false;
}
/* the link an agent sends him with a new build: one click, and both versions stand under his hand (22 Dec). What already stands
   is not opened twice; a version the house does not know is said, not guessed. */
function graZAdresu(v) {
  const [kto, ktore = ''] = v.split('~'), n = R[kto] ? kto : Object.keys(R).find(x => x.toLowerCase() === kto.toLowerCase()), r = R[n], nie = [], milczy = [];
  if (!r || !r.pages || r.life === 'zakończone') { nieMa(t('Nie znam gry „{0}”.', kto)); return false; }
  if (!gamesInWindow() || B.tylkoWKarcie(r)) { jtoast(t('{0} otwiera się w osobnej karcie. Kliknij „Zagraj” na karcie projektu.', r.short)); return route('#repo~' + n); } // a link may not open tabs by itself
  const wybor = x => { // null: the main page; undefined: what „Zagraj” gives
    if (x === 'glowna') return null;
    const w = /^[0-9a-f]{7,40}$/.test(x) ? B.versionsOf(r).find(q => q.commit.startsWith(x)) : null;
    if (w && !B.verGra(w)) { milczy.push(B.verLabel(w)); return undefined; } // still being built, or dead
    if (!w && x !== 'najnowsza') nie.push(x);
    return w ? w.commit : undefined;
  };
  const para = ktore.toLowerCase().split('+').filter(Boolean).slice(0, 2).map(wybor);
  const stoi = c => allIds().some(id => L.wins[id].type === 'gra' && (L.wins[id].pin || store.sel) === n && wersjaOkna(id) === (c === undefined ? (B.verDomyslna(r) || {}).commit || null : c));
  // one of the pair already plays: its window stays as it is and only the other one comes beside
  const [a, b] = para, jest = para.length > 1 && !phone ? [stoi(a), stoi(b)] : [false, true];
  if (!(jest[1] && para.length > 1 && !jest[0])) B.HOOK.play(r, { wersja: a }); else B.HOOK.play(r, { wersja: a, beside: true });
  if (para.length > 1 && !phone && !jest[1]) B.HOOK.play(r, { wersja: b, beside: true });
  if (milczy.length) nieMa(t('Wersja „{0}” jeszcze się buduje albo nie odpowiada, więc gra najnowsza.', milczy.join(', ')));
  else if (nie.length) nieMa(t('Nie znam wersji „{0}”, więc gra najnowsza.', nie.join(', ')));
  return true;
}
/* a whole desk in one link (22 Dec 2026). Jozz, 17 Dec: „taki pulpit możesz zostawic i dać mi przejąć pracę”. Windows go by the names
   he sees, also those that came from the house; a tab that already holds this very desk comes back the way he left it. */
async function pulpitZAdresu(v) {
  const kol = v.split('*').map(k => k.split('+').map(x => x.trim()).filter(Boolean)).filter(k => k.length).slice(0, 4), nie = [];
  const typ = rodzajPoNazwie;
  if (kol.flat().some(x => !typ(x))) { await readGuests(true); oknaZDomu(); } // the windows of the house come with its list
  const typy = kol.map(k => k.map(x => { const y = typ(x); if (!y) nie.push(x); return y; }).filter(Boolean)).filter(k => k.length), plasko = typy.flat();
  if (nie.length) nieMa(t('Nie znam okna „{0}”.', nie.join(', ')));
  if (!plasko.length) return;
  if (phone) { openWinOfType(plasko[0]); return; }
  const jest = store.spaces.find(s => !s.L.floats.length && JSON.stringify(leafIds(s.L.tree).map(id => s.L.wins[id].type)) === JSON.stringify(plasko));
  if (jest) { setSpace(jest.id); return; }
  const wins = {}, taken = new Set(), okno = type => { const id = newWinId(taken); wins[id] = { type, z: 1, pin: null, st: {} }; return leaf(id); };
  const slup = l => (l.length === 1 ? okno(l[0]) : col(1 / l.length, okno(l[0]), slup(l.slice(1))));
  const rzad = (l, pierwsza) => (l.length === 1 ? slup(l[0]) : row(pierwsza ? (l.length === 2 ? 0.72 : 0.5) : 1 / l.length, slup(l[0]), rzad(l.slice(1))));
  const tree = rzad(typy, true);
  addSpace(t(TYPES[plasko[0]].name), { tree, wins, floats: [], max: null, focus: leafIds(tree)[0], stats: {} });
}
function showMaterial(id) {
  const ex = allIds().find(w => L.wins[w].type === 'materialy');
  const wid = openWinOfType('materialy', ex ? {} : { st: { sel: id }, w: 0.7, h: 0.82 });
  if (ex) document.dispatchEvent(new CustomEvent('jk:materialy', { detail: { show: id, target: wid } }));
}
/* A browser that has not met the house yet gets his whole state from there a second or two after the start, and it takes the whole
   screen: a link acted on before that vanished under it (the hand, 22 Dec: „pulpit” on a new computer showed „Przegląd”). There an
   address waits for that state (a guest: for the word that there is none), at most 6 s, and 2.5 s where Jaskinia has been before; anywhere else it
   goes at once. When the state comes later than that and takes the link's window away, the link opens again (second line, 23 Dec).
   An address other than a project's is acted on once, then the bar goes back to the selected project: also for a link clicked while Jaskinia
   stood open, or a reload would put the desk of the link over the one he made of it meanwhile (the hand, 22 Dec). */
let adresMoze = false;
function zAdresu(h, wejscie) {
  const idz = () => { adresMoze = true; const przed = linkPrzed(), tak = route(h), v = readHash(h); if (tak && !/^rzecz~/i.test(v)) oknaPoLinku(przed); if (v && !/^(repo|rzecz)~/i.test(v)) ustawPasek(); return tak; }; // a thing sets the bar itself, when its window stands
  // a link that leads nowhere says so (24 Dec); a sign after # clicked in some text on the page stays quiet, and what has a ~ in it spoke for itself in route
  const naKoniec = () => { const tak = idz(), v = readHash(h); if (tak === false && wejscie && v && !v.includes('~')) nieMa(t('Ten link prowadzi do „{0}”, a takiego miejsca w Jaskini nie ma.', v)); return tak; };
  if (adresMoze || domSpotkany()) { naKoniec(); return; }
  Promise.race([domStanPrzyszedl.then(() => true), new Promise(ok => setTimeout(ok, HAD_STORE ? 2500 : 6000))]).then(jest => {
    if (jest) { naKoniec(); return; }
    const bylo = allWinIds(); let nowe = []; const tak = idz();
    const patrz = setInterval(() => { nowe = [...allWinIds()].filter(id => !bylo.has(id)); }, 200); // the windows of the link, also those it opens a moment later
    domStanPrzyszedl.then(() => { clearInterval(patrz); const stoja = allWinIds(); if (tak === false || (nowe.length && !nowe.some(id => stoja.has(id)))) naKoniec(); }); // also what this browser did not know yet: his note, his own layout
  });
}
addEventListener('hashchange', () => { zAdresu(location.hash); });
/* called at the end of boot(): the address the page was opened with. The address of the selected project is one this
   Jaskinia wrote itself before a reload (setAddress): it puts nothing on screen again (chaos, 19 Oct: every reload added
   a card). Any other address goes through zAdresu, once. */
function routeStart() {
  const h0 = location.hash, v = readHash(h0);
  if (!v) return;
  if (/^repo~/i.test(v) && v.slice(5).toLowerCase() === String(store.sel || '').toLowerCase()) return;
  // the same project under its address of a thing (/rzecz/…): written by this page too, so a reload puts nothing on the screen; the card he had just put to sleep at the edge came back by it (Fable's hand, 24 Dec)
  if (/^rzecz~/i.test(v)) { const a = ADR.czytajOgon(v.slice(6)), n = a && !a.wersja && !a.miejsce.length ? repoPoId(a.id) : null; let stal = null; try { stal = sessionStorage.getItem(KEY_PASEK); } catch { /* a page without a session: a link */ } const swoj = a && !a.wersja && !a.miejsce.length && (space.dom || {}).id === a.id; if ((n && n === store.sel || swoj) && stal === kluczAdresu(v)) { document.getElementById('kartka-rzeczy')?.remove(); setTimeout(pasekAdresu, 0); return; } } // the card from the first moment of the page (ladowanie.mjs) would stand over his windows for 12 s
  zLinku = /^(gra|rzecz)~/i.test(v) && przyszedlZLinku(v); // he came to one thing; what that changes for a guest: 50-shell.js
  setTimeout(() => zAdresu(h0, true), 0);
}

/* ---------- "Dla agentów": the same Jaskinia as plain text ----------
   For GPT reading Jozz's Jaskinia through Opera, for Codex and for Claude. Everything is visible without opening anything:
   what is on screen, Jozz's notes (newest first: this is where he leaves words for agents), the materials and their
   addresses, then the Library's brief. It only reads; agents act through their own tools and ask Jozz to decide. */
function renderAgents(box, c) {
  /* it reads what this tab holds, so it is drawn again whenever that changes: a note, a remark, a material, another tab's
     write (Medium, 18 Oct: an open window showed a stale state with no sign of it). It also says when and where from. */
  let alive = true, pend = 0;
  c.onDispose(() => { alive = false; clearTimeout(pend); document.removeEventListener('jk:stan', later); document.removeEventListener('jk:materialy', later); });
  function later() {
    clearTimeout(pend);
    pend = setTimeout(() => {
      if (!alive) return;
      const sel = getSelection();
      if (sel && !sel.isCollapsed && box.contains(sel.anchorNode)) { later(); return; } // someone is copying from it: wait
      box.replaceChildren(); draw();
    }, 900);
  }
  document.addEventListener('jk:stan', later);
  document.addEventListener('jk:materialy', later);
  draw();
  function draw() {
  const sp = store.spaces.find(s => s.id === store.cur), sel = R[store.sel];
  const notes = Object.entries(store.notes).filter(([, n]) => n && n.text && n.text.trim()).map(([id, n]) => ({ id, text: n.text, upd: n.upd || 0 })).sort((a, b) => b.upd - a.upd);
  const used = notesReferenced();
  const wrap = h('div', { class: 'wrap sec agents-jk' });
  const sec = (title, ...kids) => h('section', { class: 'agent-text' }, h('h2', { text: title }), ...kids);
  const winList = allIds().map(id => { const w = L.wins[id]; return `${nazwaGlowy(id)}${w.pin ? ' (' + t('przypięte: {0}', R[w.pin]?.short || w.pin) + ')' : ''}`; });
  wrap.append(
    sec(t('Dla agentów'),
      h('p', { text: t('Ta sama Jaskinia jako zwykły tekst: dla GPT czytającego przez Operę, dla Codexa i dla Claude. Zasady pracy są w pliku AGENTS.md repozytorium Jaskini, a wejście dla agentów pod /llms.txt. Ta strona tylko czyta; decyzje podejmuje Jozz.') }),
      h('ul', null,
        h('li', { text: t('Jaskinia {0}, wydana {1}, miejsce: {2}.', VER, BUILD.built || '?', t(PLACE_NAME[PLACE])) }),
        h('li', { text: t('Stan z {0}, z tej karty tej przeglądarki ({1}). Inna przeglądarka, inny profil albo inny adres ma własną Jaskinię: ten tekst nie jest wspólną pamięcią.', isoLocal(Date.now()).slice(11, 19), location.origin === 'null' ? location.protocol : location.origin) }),
        h('li', { text: t('Układ na ekranie: {0} ({1}). Okna: {2}.', sp ? spaceName(sp) : '?', '#uklad~' + store.cur, winList.join(', ') || '—') }),
        h('li', { text: sel ? t('Zaznaczony projekt: {0} ({1}).', sel.name, '#repo~' + sel.name) : t('Nic nie jest zaznaczone.') }),
        h('li', { text: t('Układy: {0}.', store.spaces.map(s => `${spaceName(s)} (#uklad~${s.id})`).join(', ')) }))),
    sec(t('Słowa Jozza o Jaskini („Powiedz agentom”)'),
      uwagi.length ? h('p', { class: 'muted', text: t('{0}, najnowsze pierwsze. Każda jest przypięta do chwili, układu, okna i projektu. To jego bezpośredni feedback z używania: czytaj je przed pracą nad Jaskinią.', tn(uwagi.length, 'uwaga', 'uwagi', 'uwag')) }) : h('p', { text: t('Jozz nie ma jeszcze uwag.') }),
      ...uwagi.slice().reverse().map(u => h('article', { class: 'agent-note' },
        h('h3', { text: noteTitle(u.text) || t('Uwaga') }),
        h('p', { class: 'muted', text: [isoLocal(u.t).slice(0, 19), u.v, u.u && t('układ „{0}”', u.u), u.okno && t('okno „{0}”', u.okno), u.projekt && t('projekt {0}', u.projekt), u.przyrzad && (u.przyrzad.nazwa || u.przyrzad.adres), u.edited && t('poprawiona {0}', isoLocal(u.edited).slice(0, 16))].filter(Boolean).join(' · ') }),
        h('pre', { class: 'agent-note-text', text: u.text }),
        uwAnswer(u) ? h('p', { class: 'agent-ans', text: t('Odpowiedź ({0}, {1}): {2}', 'v' + uwAnswer(u).v, t(UW_STAN[uwAnswer(u).stan] || uwAnswer(u).stan), uwAnswer(u).odp) }) : h('p', { class: 'agent-ans open', text: t('Bez odpowiedzi: otwarta.') })))),
    sec(t('Notatki Jozza'),
      notes.length ? h('p', { class: 'muted', text: t('{0}, najnowsze pierwsze. Notatki bez okna też tu są.', tn(notes.length, 'notatka', 'notatki', 'notatek')) }) : h('p', { text: t('Jozz nie ma jeszcze notatek.') }),
      ...notes.map(n => h('article', { class: 'agent-note' },
        h('h3', { text: noteTitle(n.text) || t('Notatka') }),
        h('p', { class: 'muted', text: [n.upd ? dshort(new Date(n.upd)) : '', used.has(n.id) ? '' : t('bez okna')].filter(Boolean).join(' · ') }),
        h('pre', { class: 'agent-note-text', text: n.text })))),
    sec(t('Adresy'),
      h('ul', null,
        h('li', { text: t('/rzecz/nazwa-id: dowolna rzecz z domu, dokładnie ta. Człowiek ląduje na niej w Jaskini, agent czyta ją pod tym samym adresem. Dalej @wersja (dawna), /rozmowa (słowa przy niej) albo /część/:id (miejsce w pracy). Ten link daje dom w odpowiedzi na każdy ruch (pole link) i „Kopiuj link” w menu okna: dawaj go Jozzowi zamiast adresu całej Jaskini.') }),
        h('li', { text: t('#repo~Nazwa: projekt z kartą na ekranie') }),
        h('li', { text: t('#gra~Nazwa: jego gra w najnowszej wersji; #gra~Nazwa~commit+glowna: dwie wersje obok siebie (commit, najnowsza albo glowna, czyli strona projektu)') }),
        h('li', { text: t('#m~id: materiał w oknie Materiały') }),
        h('li', { text: t('#pulpit~Okno+Okno*Okno: cały pulpit; nazwy okien, + jedno pod drugim, * następna kolumna') }),
        h('li', { text: t('#przeglad, #granie, #statystyki, #projekt, #sciana, #start, #tworzenie: ta zakładka, cała; #uklad~nazwa: każda inna') }),
        h('li', { text: t('#agenci, #notatki, #materialy, #historia, #wiedza, #mapa: to okno') }))),
    // the route of a tool into this Jaskinia, seen from the agent's side (13 Nov: "the route does not exist")
    sec(t('Narzędzia od agentów'),
      // full addresses: an agent reading this page as text should not have to guess the host (blind hand, 8 Dec)
      h('p', { text: t('Narzędzie, które agent położy w Miejscu jako rzecz rodzaju gosc/1, pojawia się tu samo: w każdym pustym oknie („Co ma tu być?”), na końcu menu każdego okna i w wyborze Przyrządu, a Jozz uruchamia je jednym klikiem. Jak je położyć: {1}, punkt 5d (zapis w Miejscu wymaga klucza agenta); jak rozmawia z oknem: {2}. Ta Jaskinia daje mu czytanie Miejsca (spis, rzecz, kształty, ja, ustawienia) i swój wygląd, nie pisze w jego imieniu, a czytanie wszystkich narzędzi ma budżet {0} wierszy bazy na otwarcie strony.', GOSC_BUDZET.toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL'), miejsceAddr('/co-tu-jest'), miejsceAddr('/umowa-okna')) }),
      guestsForAgents()));
  const mats = sec(t('Materiały'), h('p', { class: 'muted', text: t('Czytam bibliotekę…') }));
  wrap.append(mats);
  box.append(wrap);
  matList().then(list => {
    if (!alive) return;
    mats.replaceChildren(h('h2', { text: t('Materiały') }), list.length
      ? h('ul', null, list.map(m => h('li', { text: `${m.name}${(m.ver || 1) > 1 ? ' v' + m.ver : ''} (#m~${m.id}): ${m.main?.name || ''}${m.deps?.length ? ', ' + tn(m.deps.length, 'plik towarzyszący', 'pliki towarzyszące', 'plików towarzyszących') : ''}${m.ruch?.parts?.length ? '. ' + t('Ruch nadany przez Jozza: {0} (Jaskinia.materialy.ruch)', m.ruch.parts.map(p => `${p.name} ${p.kind === 'obrot' ? t('obraca się') : t('przesuwa się')}`).join(', ')) : ''}` })))
      : h('p', { text: t('Biblioteka materiałów jest pusta.') }));
  }).catch(err => { if (alive) mats.replaceChildren(h('h2', { text: t('Materiały') }), h('p', { text: t('Biblioteka materiałów nie działa w tej przeglądarce: {0}', err.message) })); });
  if (B.agentsView) box.append(B.agentsView());
  }
}
ICONS.t_agenci = 'M3 3.5h10v7H7.5L4.5 13v-2.5H3z M5.5 6.5h5 M5.5 8.5h3';
Object.assign(TYPES, {
  agenci: { key: 'agenci', group: 'misc', name: 'Dla agentów', glyph: 't_agenci', desc: 'Jaskinia jako zwykły tekst dla agentów: co jest na ekranie, Twoje notatki, materiały i adresy.', render: renderAgents },
});
