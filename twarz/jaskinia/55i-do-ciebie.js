/* ---------- what agents say to him (24 Dec 2026; Fable's list before the recordings, points 2 and 3) ----------
   An agent answered and he did not see it while the window „Rozmowa” was closed (a helper waited 80 s), and the conversation had no
   button in any layout. So the bar carries it: always there for the owner, with a number when somebody speaks to him, and a bubble
   when the word comes. Agents talking to each other give no number (slowaDoCiebie).
   It reads the house when the live channel says something changed, at most once in 20 s, and otherwise every two minutes; an open
   window „Rozmowa” reads by itself (55c-rozmowa.js), and what it brings counts here too. */
const DC = { btn: null, znane: null, widz: '', t: 0, lista: [], dymek: null };
const DC_DOBA = 864e5, DC_AKT = 20000, DC_CICHO = 120000;
/* the words to him, newest last; `nowe`: he has not read it. A conversation never opened in this browser counts one day back, not from the beginning.
   Until 24 Dec every word without a call, in any talk he had once spoken in, counted as said to him: 26 of 43 on that day, and they were agents answering
   agents. Now a word is to him when it calls him; when it calls nobody and answers his; and when it stands on its own at a thing he has spoken about */
function slowaDoCiebie(watki) {
  if (!RZ.ucz || !RZ.t) return [];
  const przeczytane = rzJson(KEY_RZ_WIDZ, {}), doba = new Date(Date.now() - DC_DOBA).toISOString(), moje = new Set(), out = [];
  for (const s of RZ.slowa.values()) if (rzAutor(s).ja) moje.add(s.id);
  for (const w of watki || rzWatki()) {
    let mowil = false; const od = przeczytane[w.k] || doba;
    for (const s of w.slowa) {
      const a = rzAutor(s), wola = arr(s.cechy.wola), na = s.cechy.odpowiada_na;
      if (a.ja) { mowil = true; continue; }
      if (dcDoNiego({ tresc: s.cechy.tresc, autor: a.imie, wola: wola.length > 0, wolaJego: wola.some(wlCzyWlasciciel), odpowiada: moje.has(na), mowil: mowil && !na && !w.wszyscy })) out.push({ s, a, w, k: w.k, nowe: !w.cicho && s.utworzono > od });
    }
  }
  return out.sort((x, y) => (x.s.utworzono < y.s.utworzono ? -1 : 1));
}
/* <do-ciebie-regula> (worker/do-ciebie.test.mjs runs this part by itself)
   What the first sentence says about whom a word is for. Not to him: the sentence of a new version (it stands in „Co nowego”, 57d-co-nowego.js) and a word that names
   the agent it is for („Druga linia Muse dla Opusa czatu…” lay among the words to him). The author's own name at the start is a signature, not an address.
   An answer to his word that calls agents along the way („Odebrałem Twoją uwagę… @Muse…”) is still to him: until 24 Dec four of six such answers were missing here */
const DC_IMIONA = '(?:Opus(?:a|ie|em|owi)? (?:Code|czatu?)|Claude|Fable|Neon(?:a|ie|owi)?|Muse|Krzemie[nń]\\p{L}*|Astr[aoyę]|Carbon\\p{L}*)';
const DC_DLA = new RegExp('(?:^|\\s)(?:dla|do)\\s+@?' + DC_IMIONA + '(?!\\p{L})', 'iu'), DC_WOLA = new RegExp('^(@?)(' + DC_IMIONA + ')(?!\\p{L})(\\s*[,:—–-])?', 'iu'), DC_JOZZ = /^@?Jozz|\s(?:dla|do)\s+Jozz/iu;
function dcNieDoNiego(tresc, autor) {
  const s = String(tresc || '').trim(); if (/^Nowa wersja: /.test(s)) return true;
  const zdanie = s.slice(0, 160).split(/[\n.!?]/)[0]; if (DC_JOZZ.test(zdanie)) return false;
  const m = DC_WOLA.exec(zdanie); return DC_DLA.test(zdanie) || !!m && (!!m[1] || !!m[3] && m[2].toLowerCase() !== String(autor || '').toLowerCase());
}
/* `odpowiada`: it answers his word; `mowil`: he has spoken in this conversation and the word stands there on its own */
const dcDoNiego = ({ tresc, autor, wola, wolaJego, odpowiada, mowil }) => wolaJego || (odpowiada ? !wola || !dcNieDoNiego(tresc, autor) : !wola && mowil && !dcNieDoNiego(tresc, autor));
/* </do-ciebie-regula> */
const doCiebie = () => slowaDoCiebie().filter(x => x.nowe);
/* „Do Ciebie”, the first row of the conversations (24 Dec 2026). He had 37 new words and had to pick his own out of our talk about tests and numbers. It is not a
   conversation of the house but a view of all of them: the words to him, his own answers under them, each with the way to where it was said. An answer goes there;
   a word that answers nothing goes to everybody */
const DC_K = 'do-ciebie', DC_ILE = 80;
function dcWatek(watki) {
  const l = slowaDoCiebie(watki).slice(-DC_ILE), nowe = l.filter(x => x.nowe), skad = new Map(l.map(x => [x.s.id, x.w])), dom = rzWszyscyId();
  if (!l.length && !(typeof pulpityDoMnie === 'function' && pulpityDoMnie().length)) return null; // a desk left for him stands there also without a word
  for (const s of RZ.slowa.values()) if (rzAutor(s).ja && skad.has(s.cechy.odpowiada_na) && !skad.has(s.id)) { l.push({ s }); skad.set(s.id, skad.get(s.cechy.odpowiada_na)); }
  const slowa = l.map(x => x.s).sort((x, y) => (x.utworzono < y.utworzono ? -1 : 1));
  return { k: DC_K, doCiebie: true, slowa, dotyczy: dom ? [dom] : [], skad, ost: (l.filter(x => x.a).pop() || {}).s || null, noweId: nowe.map(x => x.s.id), doKiedy: nowe.map(x => [x.k, x.s.utworzono]), nowe: nowe.length, nazwa: { co: 'do Ciebie', nazwa: t('Do Ciebie') }, kanal: null, wszyscy: false, cicho: false, stan: null };
}
/* In a wide window: the matters in which somebody speaks to him, each whole and in its own talk, so that he sees what an answer answers. They go by the newest word to him or
   his answer to it, not by what we went on saying to each other */
function dcTematy(dc) {
  const tematy = new Map(), out = new Map();
  for (const s of dc.slowa) {
    const w = dc.skad.get(s.id); if (!w) continue;
    if (!tematy.has(w)) tematy.set(w, w.tytul ? [{ id: w.korzen, slowa: w.slowa, tytul: w.tytul }] : rzTematy(w.slowa));
    const m = tematy.get(w).find(x => x.slowa.some(y => y.id === s.id)); if (!m) continue;
    if (!out.has(m.id)) out.set(m.id, { ...m, w, doNiego: [] });
    const z = out.get(m.id); z.ost = s; if (!rzAutor(s).ja) z.doNiego.push(s); // dc.slowa go in the order of time
  }
  return [...out.values()].filter(m => m.doNiego.length).sort(rzPoOstatnim);
}
const zDoCiebie = watki => { const w = miejsceJa === true ? dcWatek(watki) : null; return w ? [w, ...watki] : watki; };
/* read here, read everywhere: each conversation up to the newest word to him in it */
function dcPrzeczytane(w) {
  for (const [k] of (w && w.doKiedy) || []) rzWizyta(k); // what was new keeps its mark in a wide window (55c-rozmowa.js)
  const p = rzJson(KEY_RZ_WIDZ, {}); let zm = false;
  for (const [k, kiedy] of (w && w.doKiedy) || []) if ((p[k] || '') < kiedy) { p[k] = kiedy; zm = true; }
  if (zm) { lsSet(KEY_RZ_WIDZ, JSON.stringify(p)); czytaneWymien(); }
}
/* the marks of this browser and those that travel with his state (15-store.js): each takes from the other what is further */
function czytaneWymien() {
  if (!store) return false;
  const p = rzJson(KEY_RZ_WIDZ, {}), razem = czytaneRazem(p, store.czytane); let tu = false;
  for (const [k, v] of Object.entries(razem)) if ((p[k] || '') < v) { p[k] = v; tu = true; }
  if (tu) lsSet(KEY_RZ_WIDZ, JSON.stringify(p));
  if (!sameMap(razem, obj(store.czytane))) { store.czytane = razem; persist(); }
  return tu;
}
document.addEventListener('jk:stan', () => { if (czytaneWymien()) rzRysuj(); }); // read on another device or in another tab: the number here goes down too
/* what was new when he came keeps its mark while he stays, until something newer comes */
function dcOdNowych(stan, w) {
  if (!w || !w.doCiebie) { stan.dcNowe = null; return null; }
  if (w.noweId.length && !(stan.dcNowe || []).some(id => w.noweId.includes(id))) stan.dcNowe = w.noweId;
  return (stan.dcNowe || [])[0] || null;
}
function dcOtworz() { RZ.otworz = DC_K; openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); rzRysuj(); }
const dcRozmowaOtwarta = () => allIds().some(id => L.wins[id].type === 'rozmowa' && RT.get(id)?.el?.offsetWidth);
function dcPokaz() {
  if (!DC.btn) return;
  DC.btn.hidden = miejsceJa !== true;
  if (miejsceJa !== true) return;
  DC.widz = lsGet(KEY_RZ_WIDZ) || '';
  const l = DC.lista = doCiebie(), stoly = typeof pulpityNieWidziane === 'function' ? pulpityNieWidziane().length : 0, n = l.length + stoly, ost = l[l.length - 1];
  DC.btn.classList.toggle('jest', n > 0);
  DC.btn.querySelector('.cz-ile').textContent = n ? (n > 99 ? '99+' : String(n)) : '';
  DC.btn.title = !n ? t('Rozmowa: nic nowego do Ciebie') : stoly ? t('Rozmowa: czeka na Ciebie nowe stanowisko ({0}), nowych słów: {1}', stoly, l.length) : n === 1 ? t('Rozmowa: 1 nowe słowo do Ciebie, od {0}', ost.a.imie) : t('Rozmowa: nowe słowa do Ciebie: {0}, ostatnie od {1}', n, ost.a.imie);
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
  jtoast(nowe.length === 1 ? t('{0} do Ciebie: {1}', x.a.imie, noteTitle(x.s.cechy.tresc)) : t('Nowe słowa do Ciebie: {0}. Ostatnie od {1}: {2}', nowe.length, x.a.imie, noteTitle(x.s.cechy.tresc)), { label: t('Pokaż'), act: dcOtworz }, 12000);
  DC.dymek = toastBox.lastElementChild;
}
/* the button in the bar (50-shell.js puts it before „Czeka na Ciebie”) */
function rozmowaGuzik() {
  DC.btn = h('button', { class: 'jk-rz-b', type: 'button', hidden: true, onclick: () => { DC.dymek?.remove(); if (DC.lista.length || (typeof pulpityDoMnie === 'function' && pulpityDoMnie().length)) dcOtworz(); else openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); } }, icon('t_rozmowa', 15), h('span', { class: 'cz-ile' }));
  return DC.btn;
}
/* boot (50-shell.js) calls this once the door said whose browser it is */
function doCiebieStart() {
  if (!hasMiejsce() || miejsceJa !== true || DC.stoi) return;
  DC.stoi = true; RZ.rysuj.add(dcPokaz); czytaneWymien();
  rzUczestnicy(); rzCzytaj(3000);
  const naAkt = () => {
    if (DC.t || document.hidden || dcRozmowaOtwarta()) return;
    DC.t = setTimeout(() => { DC.t = 0; if (!document.hidden) rzCzytaj(DC_AKT - 1000); }, Math.max(1500, DC_AKT - (Date.now() - RZ.t)));
  };
  document.addEventListener('jk:akt', naAkt); document.addEventListener('jk:na-zywo', naAkt);
  addEventListener('visibilitychange', () => { if (!document.hidden) { rzCzytaj(DC_AKT); dcPokaz(); } });
  setInterval(() => { if (!document.hidden && kanalStan !== 'na-zywo') rzCzytaj(DC_CICHO - 1000); }, DC_CICHO);
  setInterval(() => { if (!document.hidden && (lsGet(KEY_RZ_WIDZ) || '') !== DC.widz) dcPokaz(); }, 1500); // he read something in „Rozmowa”: the number goes down
}
document.addEventListener('jk:wlasciciel', doCiebieStart); // he came in through the door on a page that was already open
