/* ---------- the same keys in several windows (23 Dec 2026, Opus Code) ----------
   Jozz, October: input that goes to several windows at once, bound in the interface. Two windows of one game, each behind somebody else, or a game
   and its tool, stand under one hand: what he presses in one is pressed in the others too. It works for every tool of the house, also for one that
   never heard of it, because the small insert each of them gets (worker/klocki-goscia.mjs) hands the keys over here and presses them there.
   The windows that belong together keep one name in the layout (st.razem). A game with an address of its own has no insert, so it joins when it says
   by itself that it can (hello, umie: ['wejscie']; JV Web since 23 Dec). */
const wejscieUmie = x => !!x && ((!!x.gosc && guestPath(x.url)) || !!(x.hello && x.hello.umie && x.hello.umie.includes('wejscie')));
const wejscieRazem = id => { const g = L.wins[id]?.st?.razem; return g ? [...LIVE.values()].filter(x => wejscieUmie(x) && L.wins[x.id]?.st?.razem === g) : []; };
/* Over the panel of a game (50b-przy-oknie.js) his keys still drive: one hand on W, the other pulls a slider, as in the desktop JV. The press on the slider
   takes the keyboard into the panel, and the game lets go of everything it held; the keyboard itself repeats only the last key, and a game may not count
   repeats. So the page above knows what he holds: it presses those keys again in the game, and does not let them go when the hand comes back to it. */
const wejscieBok = e => { const g = czyjBok(e.id), x = g && LIVE.get(g); return x && wejscieUmie(x) ? x : null; };
function wejscieDo(x, m) {
  const tr = (x.wejscieTr ||= new Map());
  if (m.co === 'keydown') { liveTalk(x, { ...m, repeat: m.repeat && tr.has(m.code) }); tr.set(m.code, m); } else { if (m.co === 'keyup') tr.delete(m.code); else tr.clear(); liveTalk(x, m); }
}
function wejscieReka(e) { // his hand pressed in the panel of a game: what he holds goes on being held there
  const x = wejscieBok(e), sam = x && x.wejscieSam; if (!sam || !sam.size) return; const l = [...sam.values()]; sam.clear();
  setTimeout(() => { for (const m of l) if (!(x.wejscieTr && x.wejscieTr.has(m.code))) wejscieDo(x, { ...m, repeat: false }); }, 70);
}
function wejscieOd(e, d) {
  if (!oknoMaKlawisze(e)) return; // only the window under his hand speaks for his keys, never a tool by itself; when his hand goes straight from one frame to another, the page above still holds the former one for its active element (the trial of JV, 23 Dec)
  const m = { type: 'wejscie', co: d.co === 'keydown' || d.co === 'keyup' ? d.co : 'puszczone', key: lstr(d.key, 20), code: lstr(d.code, 30), kc: Number(d.kc) || 0, shift: !!d.shift, repeat: !!d.repeat };
  if (czyjBok(e.id) && m.co === 'keydown' && !m.repeat && m.key.toLowerCase() === 'n') { bokZamknij(czyjBok(e.id)); return; } // N closes the panel from inside it too
  if (jazdaKlawisz(e, m)) return; // Shift+R: the same ride again; a key he drives with gives him the car back (52l-przejazd.js)
  if (zywaCyfra(e, m)) return; // 1 to 9 while he drives: the settings he put aside under that number (52k-obok.js)
  const bok = wejscieBok(e), cele = [...new Set(bok ? [bok, ...wejscieRazem(bok.id)] : wejscieRazem(e.id))].filter(x => x !== e);
  if (bok && m.co === 'puszczone') { // the hand came back to the game: it goes on with the same keys, as long as the game itself says he still holds one (a click into a third window looks the same from here)
    const pusc = () => { for (const x of cele) wejscieDo(x, m); }; setTimeout(() => { if (document.activeElement !== bok.frame || !document.hasFocus()) { pusc(); return; } const od = Date.now(); setTimeout(() => { if (!(bok.wejscieT > od)) pusc(); else if (bok.wejscieTr) bok.wejscieTr.clear(); }, 700); }, 40); return;
  }
  if (!bok) { if (m.co === 'keydown') e.wejscieT = Date.now(); const sam = (e.wejscieSam ||= new Map()); if (m.co === 'keydown') sam.set(m.code, m); else if (m.co === 'keyup') sam.delete(m.code); else setTimeout(() => { if (document.activeElement !== e.frame) sam.clear(); }, 300); }
  for (const x of cele) wejscieDo(x, m);
}
/* A window that belongs to a group is told to hand its keys over, and so is every game that stands on a work: 1 to 9 are his sets and Shift+R his ride from the first second,
   before any panel was opened (Fable's hand, 24 Dec). A reloaded frame has forgotten it, so it hears it again */
function wejscieMow() { for (const e of LIVE.values()) if (wejscieUmie(e)) { const n = !!e.zywa || jazdaUmie(e) || wejscieRazem(e.id).length > 1 || !!wejscieBok(e) || !!bokOkna(e.id); if (n !== !!e.wejscie || (n && e.wejscieL !== e.loads)) { e.wejscie = n; e.wejscieL = e.loads; liveTalk(e, { type: 'wejscie', nadaje: n }); } } }
setInterval(() => { if (!document.hidden) wejscieMow(); }, 1200);
const wejscieNazwa = id => { const n = winTitle(id), takie = allIds().filter(x => wejscieUmie(LIVE.get(x)) && winTitle(x) === n); return takie.length > 1 ? n + ' (' + (takie.indexOf(id) + 1) + ')' : n; };
function wejscieMenu(id) {
  if (phone || !wejscieUmie(LIVE.get(id))) return [];
  const g = L.wins[id].st.razem, inne = allIds().filter(x => x !== id && wejscieUmie(LIVE.get(x))); if (!inne.length) return [];
  return [{ sep: true }, { head: t('Te same klawisze także w…') }, ...inne.slice(0, 10).map(x => ({ label: wejscieNazwa(x), checked: !!g && L.wins[x].st.razem === g, act: () => wejsciePrzelacz(id, x) }))];
}
function wejsciePrzelacz(a, b) {
  const byly = !!L.wins[a].st.razem && L.wins[a].st.razem === L.wins[b].st.razem;
  commit(byly ? t('klawisze osobno: {0}', wejscieNazwa(b)) : t('te same klawisze: {0} i {1}', wejscieNazwa(a), wejscieNazwa(b)), () => {
    const A = L.wins[a].st, B = L.wins[b].st;
    if (byly) { const g = A.razem; delete B.razem; if (allIds().filter(x => L.wins[x].st.razem === g).length < 2) delete A.razem; } else { A.razem ||= 'r' + Math.random().toString(36).slice(2, 9); B.razem = A.razem; }
  });
  wejscieMow(); for (const x of [a, b]) { updateHead(x); RT.get(x)?.el.classList.add('flash'); setTimeout(() => RT.get(x)?.el.classList.remove('flash'), 700); }
}
/* the header says that the keys of this window go on to others, and one click sets it free */
function wejscieCtx(c) {
  const l = wejscieRazem(c.id).filter(x => x.id !== c.id); if (!l.length || phone) return [];
  const tytul = t('Klawisze z tego okna idą też do: {0}. Kliknij, a znowu pójdą tylko tutaj.', l.map(x => wejscieNazwa(x.id)).join(', '));
  return [h('button', { class: 'jk-tb ok-narz on', type: 'button', title: tytul, 'aria-label': tytul, onclick: () => { commit(t('klawisze osobno: {0}', wejscieNazwa(c.id)), () => { const g = L.wins[c.id].st.razem; delete L.wins[c.id].st.razem; const r = allIds().filter(x => L.wins[x].st.razem === g); if (r.length === 1) delete L.wins[r[0]].st.razem; }); wejscieMow(); for (const x of allIds()) updateHead(x); } }, h('span', { text: '⌨ ' + (l.length + 1) }))];
}
