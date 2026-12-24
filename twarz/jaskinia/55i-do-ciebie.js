/* ---------- what agents say to him (24 Dec 2026; Fable's list before the recordings, points 2 and 3) ----------
   An agent answered and he did not see it while the window „Rozmowa” was closed (a helper waited 80 s), and the conversation had no
   button in any layout. So the bar carries it: always there for the owner, with a number when somebody speaks to him, and a bubble
   when the word comes. „To him” is the house's own rule for an agent's inbox turned round: an answer to his word, a word that calls
   Jozz, or one in a conversation he takes part in that calls nobody else. Agents talking to each other give no number.
   It reads the house when the live channel says something changed, at most once in 20 s, and otherwise every two minutes; an open
   window „Rozmowa” reads by itself (55c-rozmowa.js), and what it brings counts here too. */
const DC = { btn: null, znane: null, widz: '', t: 0, lista: [], dymek: null };
const DC_DOBA = 864e5, DC_AKT = 20000, DC_CICHO = 120000;
/* the words to him that he has not read: newest last. A conversation never opened in this browser counts one day back, not from the beginning */
function doCiebie() {
  if (!RZ.ucz || !RZ.t) return [];
  const przeczytane = rzJson(KEY_RZ_WIDZ, {}), doba = new Date(Date.now() - DC_DOBA).toISOString(), moje = new Set(), out = [];
  for (const s of RZ.slowa.values()) if (rzAutor(s).ja) moje.add(s.id);
  for (const w of rzWatki()) {
    if (w.cicho) continue;
    let mowil = false;
    const od = przeczytane[w.k] || doba;
    for (const s of w.slowa) {
      const a = rzAutor(s);
      if (a.ja) { mowil = true; continue; }
      const wola = arr(s.cechy.wola).map(x => String(x).toLowerCase());
      if (s.utworzono > od && (moje.has(s.cechy.odpowiada_na) || wola.includes('jozz') || (mowil && !wola.length))) out.push({ s, a, k: w.k });
    }
  }
  return out.sort((x, y) => (x.s.utworzono < y.s.utworzono ? -1 : 1));
}
const dcRozmowaOtwarta = () => allIds().some(id => L.wins[id].type === 'rozmowa' && RT.get(id)?.el?.offsetWidth);
function dcPokaz() {
  if (!DC.btn) return;
  DC.btn.hidden = miejsceJa !== true;
  if (miejsceJa !== true) return;
  DC.widz = lsGet(KEY_RZ_WIDZ) || '';
  const l = DC.lista = doCiebie(), n = l.length, ost = l[n - 1];
  DC.btn.classList.toggle('jest', n > 0);
  DC.btn.querySelector('.cz-ile').textContent = n ? (n > 99 ? '99+' : String(n)) : '';
  DC.btn.title = !n ? t('Rozmowa: nic nowego do Ciebie') : n === 1 ? t('Rozmowa: 1 nowe słowo do Ciebie, od {0}', ost.a.imie) : t('Rozmowa: nowe słowa do Ciebie: {0}, ostatnie od {1}', n, ost.a.imie);
  DC.btn.setAttribute('aria-label', DC.btn.title);
  if (!RZ.ucz || !RZ.t) return;
  if (!DC.znane) { DC.znane = new Set(l.map(x => x.s.id)); return; } // what was there when the page opened stands in the number; a bubble is for what comes
  if (document.hidden) return; // he is not looking: it says so when he comes back
  const nowe = l.filter(x => !DC.znane.has(x.s.id));
  if (!nowe.length) return;
  for (const x of nowe) DC.znane.add(x.s.id);
  lsSet(KEY_ROZ, JSON.stringify([...new Set([...widziane(), ...nowe.map(x => x.s.id)])].slice(-500))); // so that the same answer is not said twice (askRozmowa, 55-feedback.js)
  if (dcRozmowaOtwarta()) return;
  const x = nowe[nowe.length - 1];
  jtoast(nowe.length === 1 ? t('{0} do Ciebie: {1}', x.a.imie, noteTitle(x.s.cechy.tresc)) : t('Nowe słowa do Ciebie: {0}. Ostatnie od {1}: {2}', nowe.length, x.a.imie, noteTitle(x.s.cechy.tresc)), { label: t('Pokaż'), act: () => pokazRozmowe(x.s.id) }, 12000);
  DC.dymek = toastBox.lastElementChild;
}
/* the button in the bar (50-shell.js puts it before „Czeka na Ciebie”) */
function rozmowaGuzik() {
  DC.btn = h('button', { class: 'jk-rz-b', type: 'button', hidden: true, onclick: () => { DC.dymek?.remove(); const x = DC.lista[DC.lista.length - 1]; if (x) pokazRozmowe(x.s.id); else openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); } }, icon('t_rozmowa', 15), h('span', { class: 'cz-ile' }));
  return DC.btn;
}
/* boot (50-shell.js) calls this once the door said whose browser it is */
function doCiebieStart() {
  if (!hasMiejsce() || miejsceJa !== true || DC.stoi) return;
  DC.stoi = true; RZ.rysuj.add(dcPokaz);
  rzUczestnicy(); rzCzytaj(3000);
  document.addEventListener('jk:akt', () => {
    if (DC.t || document.hidden || dcRozmowaOtwarta()) return;
    DC.t = setTimeout(() => { DC.t = 0; if (!document.hidden) rzCzytaj(DC_AKT - 1000); }, Math.max(1500, DC_AKT - (Date.now() - RZ.t)));
  });
  addEventListener('visibilitychange', () => { if (!document.hidden) { rzCzytaj(DC_AKT); dcPokaz(); } });
  setInterval(() => { if (!document.hidden && kanalStan !== 'na-zywo') rzCzytaj(DC_CICHO - 1000); }, DC_CICHO);
  setInterval(() => { if (!document.hidden && (lsGet(KEY_RZ_WIDZ) || '') !== DC.widz) dcPokaz(); }, 1500); // he read something in „Rozmowa”: the number goes down
}
document.addEventListener('jk:wlasciciel', doCiebieStart); // he came in through the door on a page that was already open
