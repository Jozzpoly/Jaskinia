/* ---------- a thing carried out of a tool, into another window ----------
   Jozz, 19 Dec: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować każdego narzedzia z myslą o kazdym innym narzedziu”.
   The tools speak the web's own dragging (dragstart, dragover, drop) and know nothing of each other; worker/klocki-reka.mjs carries the same events through the wall the browser puts
   between two sandboxed frames, and this file is the hand between them: it asks the window under the cursor whether it takes the thing, says at the cursor what will happen, and gives it
   only when he lets go. A tool that takes a file from the disk takes a thing from another window the same way, and so do the house's own places (a word in Rozmowa, the materials).
   What a thing is stays in the tool it came from until then: the others hear only its name and its kinds. It begins only under his hand (d.reka, stamped by the page in between). */
const NIES_TYP = /^[a-z0-9][a-z0-9.+/_-]{0,60}$/i, NIES_MAX = 24 * 1024 * 1024;
let niesie = null; // { e, S, nad: { e, nr, tak, mowi } | null, pyta, czeka }
const niesPliki = l => arr(l).slice(0, 64).map(f => ({ nazwa: lstr(f && f.nazwa, 120) || 'plik', typ: lstr(f && f.typ, 60) }));
const niesPunkt = (e, x, y) => { const f = e.frame, r = f.getBoundingClientRect(), k = f.clientWidth ? r.width / f.clientWidth : 1; return { x: r.left + x * k, y: r.top + y * k }; };
const niesWOknie = (e, x, y) => { const f = e.frame, r = f.getBoundingClientRect(), k = r.width ? f.clientWidth / r.width : 1; return { x: (x - r.left) * k, y: (y - r.top) * k }; };
const niesNazwa = e => { const w = L.wins[e.id]; return w ? nazwaOkna(w) : liveName(e); };

function rzeczZOkna(e, d) {
  if (d.co === 'bierze' || d.co === 'wziete') { niesOdpowiedz(e, d); return; }
  if (d.co === 'niose') {
    if (niesie || reka58 || drag || phone || !rekaTu(e) || !L.wins[e.id]) return;
    const typy = arr(d.typy).filter(x => typeof x === 'string' && NIES_TYP.test(x)).slice(0, 16), pliki = niesPliki(d.pliki); if (!typy.length && !pliki.length) return;
    const obraz = typeof d.obraz === 'string' && d.obraz.length < 400000 && /^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(d.obraz) ? d.obraz : null;
    niesie = { e, S: { opis: { nazwa: lstr(d.nazwa, 80) || t('Rzecz'), glif: 't_karta', obraz, zOkna: e.id, niesie: { typy, pliki } }, obcy: true, alt: false, x: 0, y: 0 }, nad: null, pyta: 0, czeka: false };
    const N = niesie, f = e.frame; N.zyje = setInterval(() => { if (niesie !== N) clearInterval(N.zyje); else if (!f.isConnected || LIVE.get(e.id) !== e || e.frame !== f) niesKoniec(); }, 200); // the window it came from closed in the middle: over another frame nobody would say it
    root.classList.add('reka-niesie'); niesie.tips = B.HOOK.noTips; B.HOOK.noTips = true; B.untip?.();
    return;
  }
  if (!niesie || niesie.e !== e) return;
  if (d.co === 'odloz') { niesKoniec(); return; }
  if (d.co === 'czekaj') { const N = niesie; N.puszczona = true; N.S.duch?.querySelector('.co')?.replaceChildren(t('chwila, przygotowuję…')); setTimeout(() => { if (niesie === N) niesKoniec(); }, 20000); return; } // he has let go, the tool is still making the file
  if (typeof d.x !== 'number' || typeof d.y !== 'number') return;
  if (niesie.puszczona && d.co === 'rusz') return;
  const p = niesPunkt(e, d.x, d.y); niesie.S.x = p.x; niesie.S.y = p.y; niesie.S.alt = !!d.alt;
  if (d.co === 'rusz') { niesPytaj(); rekaRysuj(niesie.S, p.x, p.y); return; }
  if (d.co === 'pusc') niesPusc(d);
}
/* whose place is under the hand: a tool's window, or the page of Jaskinia itself */
function niesPod(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  const f = el.closest('iframe'), e = f ? [...LIVE.values()].find(q => q.frame === f) : null;
  return e ? { e } : f || !el.closest('.win, #podloga') ? null : { el }; // a bar or a tab is no place to put it
}
function niesPoza() { const n = niesie && niesie.nad; if (n && n.e) liveTalk(n.e, { type: 'rzecz', co: 'poza' }); if (n && n.el) niesZdarzenie('dragleave', n.el, niesie.S, null); if (niesie) niesie.nad = null; }
/* one question at a time: the answer, when it comes, draws the ghost again */
function niesPytaj() {
  const N = niesie, { x, y } = N.S, p = niesPod(x, y), e = p && p.e ? p.e : null; // its own window too: a tool may drag its things about inside itself
  if (N.nad && N.nad.e !== e && (N.nad.e || !(p && p.el))) niesPoza();
  if (!e) { N.czeka = false; return; }
  if (!N.nad) { N.nad = { e, nr: 0, tak: null, mowi: '' }; N.czeka = false; }
  if (N.czeka && Date.now() - N.czeka < 250) return;
  N.czeka = Date.now(); N.nad.nr = ++N.pyta;
  liveTalk(e, { type: 'rzecz', co: 'nad', nr: N.pyta, ...niesWOknie(e, x, y), alt: N.S.alt, typy: N.S.opis.niesie.typy, pliki: N.S.opis.niesie.pliki });
}
function niesOdpowiedz(e, d) {
  if (d.co === 'wziete') { const c = NIES_ODDANE.get(e); if (c && c.nr === d.nr) { NIES_ODDANE.delete(e); c.ok(d.tak === true); } return; }
  const N = niesie; if (!N || !N.nad || N.nad.e !== e || N.nad.nr !== d.nr) return;
  const { x, y } = N.S, byl = N.nad.tak + N.nad.mowi; N.czeka = false; N.nad.tak = d.tak === true; N.nad.mowi = lstr(d.mowi, 120);
  if (byl !== N.nad.tak + N.nad.mowi) rekaRysuj(N.S, x, y);
  if (N.nad.x !== x || N.nad.y !== y) { N.nad.x = x; N.nad.y = y; niesPytaj(); }
}
const NIES_ODDANE = new Map();
/* the same events in the house's own page: what takes a file from the disk there takes it from a tool too */
function niesZdarzenie(typ, el, S, d) {
  const dt = new DataTransfer(), n = S.opis.niesie;
  if (d) { for (const [k, v] of Object.entries(d.dane)) dt.setData(k, v); for (const f of d.pliki) dt.items.add(f); } else { for (const k of n.typy) dt.setData(k, ''); for (const f of n.pliki) { try { dt.items.add(new File([], f.nazwa, { type: f.typ })); } catch { /* the same twice */ } } }
  const ev = new DragEvent(typ, { bubbles: true, cancelable: true, composed: true, dataTransfer: dt, clientX: S.x, clientY: S.y, altKey: S.alt }); ev.jkRzecz = S.opis.nazwa; el.dispatchEvent(ev); return ev;
}
/* what rekaCel (58c-niesienie.js) answers for a thing out of a tool */
function niesCel(x, y, S) {
  const p = niesPod(x, y), N = niesie; if (!p || !N) return null;
  if (p.e) {
    const n = N.nad && N.nad.e === p.e ? N.nad : null, nazwa = niesNazwa(p.e), rt = RT.get(p.e.id), swoje = p.e === N.e;
    if (swoje && !(n && n.tak)) return n && n.mowi ? { mowi: n.mowi, nie: true } : null; // „nic się nie zmieni”
    if (!n || n.tak === null) return { mowi: '…', nie: true };
    if (!n.tak) return { mowi: n.mowi || t('„{0}” tego nie bierze', nazwa), nie: true };
    return { mowi: t('puść: {0}', n.mowi || t('bierze to „{0}”', nazwa)), zaznacz: rt && !swoje ? rekaKlasa(rt.el, 'cel') : null, oddaj: { e: p.e } };
  }
  const win = p.el.closest('.win'); if (win && win.dataset.id === N.e.id) return null; // the bar of its own window
  if (N.nad && N.nad.el && N.nad.el !== p.el) { niesZdarzenie('dragleave', N.nad.el, S, null); N.nad = null; }
  const ev = niesZdarzenie('dragover', p.el, S, null); if (!ev.defaultPrevented || ev.jkNie) return ev.jkNie ? { mowi: lstr(ev.jkNie, 120), nie: true } : null;
  N.nad = { el: p.el, tak: true };
  return { mowi: t('puść: {0}', lstr(ev.jkMowi, 120) || t('położy to tutaj')), oddaj: { el: p.el } };
}
function niesKoniec() {
  const N = niesie; if (!N) return; clearInterval(N.zyje); niesPoza(); niesie = null;
  rekaSprzatnij(N.S); root.classList.remove('reka-niesie'); B.HOOK.noTips = N.tips;
}
/* from which work it comes, when that work is in the house: who takes the thing may then keep it alive instead of copying it (`e.jkZ` in the drop: a tile let go on the island changes there when he paints it here) */
const niesSkad = e => { const z = e && e.zywa && typeof ZYWE !== 'undefined' ? ZYWE.get(e.zywa) : null, dom = z && (z.dom || z.zrodlo); return dom && dom.id ? { rzecz: dom.id, format: z.format || null } : null; };
async function niesPusc(d) { const e = niesie.e; try { await niesOddaj(d); } finally { liveTalk(e, { type: 'rzecz', co: 'koniec' }); } } // the tool it came from hears the end last
async function niesOddaj(d) {
  const N = niesie, S = N.S, dane = {}, pliki = arr(d.pliki).filter(f => f instanceof Blob).slice(0, 64); let waga = pliki.reduce((s, f) => s + f.size, 0);
  for (const [k, v] of Object.entries(d.dane && typeof d.dane === 'object' ? d.dane : {}).slice(0, 16)) if (NIES_TYP.test(k) && typeof v === 'string') { dane[k] = v; waga += v.length; }
  const p = niesPod(S.x, S.y), e = p && p.e ? p.e : null, c = e ? null : rekaCel(S.x, S.y, S), nazwa = S.opis.nazwa, zle = !!(N.nad && N.nad.e === e && N.nad.tak === false);
  if (waga > NIES_MAX) { niesKoniec(); jtoast(t('„{0}” jest za duże, żeby je przenieść ({1} MB).', nazwa, Math.round(waga / 1048576))); return; }
  if (e) { // the window that takes it hears „drop” on the very place, so it is told nothing about leaving
    const nr = ++N.pyta, na = niesNazwa(e); N.nad = null; niesKoniec(); if (zle) { liveTalk(e, { type: 'rzecz', co: 'poza' }); return; }
    const wzial = new Promise(ok => { NIES_ODDANE.set(e, { nr, ok }); setTimeout(() => ok(null), 4000); });
    liveTalk(e, { type: 'rzecz', co: 'pusc', nr, ...niesWOknie(e, S.x, S.y), alt: S.alt, dane, pliki, z: niesSkad(N.e) });
    const tak = await wzial; NIES_ODDANE.delete(e);
    if (tak && e === N.e) return; if (tak) { if (L.wins[e.id]) { focusWin(e.id); if (typeof focusGame === 'function') focusGame(e.id); } logEv(t('„{0}” idzie z okna „{1}” do okna „{2}”', nazwa, niesNazwa(N.e), na)); }
    else if (tak === false && e !== N.e) jtoast(t('„{0}” tego nie bierze: {1}', na, nazwa));
    return;
  }
  if (c && c.oddaj) { N.nad = null; niesZdarzenie('drop', c.oddaj.el, S, { dane, pliki }); }
  niesKoniec();
}
/* the button was let go where the tool did not hear it. A moment of patience: its own word of letting go comes through two frames and may be behind the mouse */
document.addEventListener('pointermove', q => { const N = niesie; if (N && !N.puszczona && !N.gasnie && q.isTrusted && !(q.buttons & 1)) { N.gasnie = true; setTimeout(() => { if (niesie === N && !N.puszczona) niesKoniec(); }, 400); } }, true);
addEventListener('blur', () => { if (niesie && document.activeElement !== niesie.e.frame) niesKoniec(); });
