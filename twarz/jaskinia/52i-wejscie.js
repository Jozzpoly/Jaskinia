/* ---------- the same keys in several windows (23 Dec 2026, Opus Code) ----------
   Jozz, October: input that goes to several windows at once, bound in the interface. Two windows of one game, each behind somebody else, or a game
   and its tool, stand under one hand: what he presses in one is pressed in the others too. It works for every tool of the house, also for one that
   never heard of it, because the small insert each of them gets (worker/klocki-goscia.mjs) hands the keys over here and presses them there.
   The windows that belong together keep one name in the layout (st.razem). A game with an address of its own has no insert, so it joins when it says
   by itself that it can (hello, umie: ['wejscie']; JV Web since 23 Dec). */
const wejscieUmie = x => !!x && ((!!x.gosc && guestPath(x.url)) || !!(x.hello && x.hello.umie && x.hello.umie.includes('wejscie')));
const wejscieRazem = id => { const g = L.wins[id]?.st?.razem; return g ? [...LIVE.values()].filter(x => wejscieUmie(x) && L.wins[x.id]?.st?.razem === g) : []; };
function wejscieOd(e, d) {
  if (!oknoMaKlawisze(e)) return; // only the window under his hand speaks for his keys, never a tool by itself; when his hand goes straight from one frame to another, the page above still holds the former one for its active element (the trial of JV, 23 Dec)
  const m = { type: 'wejscie', co: d.co === 'keydown' || d.co === 'keyup' ? d.co : 'puszczone', key: lstr(d.key, 20), code: lstr(d.code, 30), kc: Number(d.kc) || 0, shift: !!d.shift, repeat: !!d.repeat };
  for (const x of wejscieRazem(e.id)) if (x !== e) liveTalk(x, m);
}
/* a window that belongs to a group is told to hand its keys over; a reloaded frame has forgotten it, so it hears it again */
function wejscieMow() { for (const e of LIVE.values()) if (wejscieUmie(e)) { const n = wejscieRazem(e.id).length > 1; if (n !== !!e.wejscie || (n && e.wejscieL !== e.loads)) { e.wejscie = n; e.wejscieL = e.loads; liveTalk(e, { type: 'wejscie', nadaje: n }); } } }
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
