/* ---------- a thing carried out of a tool, into another window ----------
   Jozz, 19 Dec: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować każdego narzedzia z myslą o kazdym innym narzedziu”.
   The tools speak the web's own dragging (dragstart, dragover, drop) and know nothing of each other; worker/klocki-reka.mjs carries the same events through the wall the browser puts
   between two sandboxed frames, and this file is the hand between them: it asks the window under the cursor whether it takes the thing, says at the cursor what will happen, and gives it
   only when he lets go. A tool that takes a file from the disk takes a thing from another window the same way, and so do the house's own places (a word in Rozmowa, the materials).
   What a thing is stays in the tool it came from until then: the others hear only its name and its kinds. It begins only under his hand (d.reka, stamped by the page in between). */
const NIES_TYP = /^[a-z0-9][a-z0-9.+/_-]{0,60}$/i, NIES_MAX = 24 * 1024 * 1024;
let niesie = null, niesNr = 0; // { e: the window it came from (null: the page itself, `strona` its window), nr, S, nad: { e, nr, tak, mowi, x, y, milczy } | { el } | null, czeka }
const NIES_ODDANE = new Map(), NIES_DROGA = new Map(); // letting go that waits for its answer, by a number that never comes back (Krzemień, 27 Dec) · things let go whose file is still being made
const niesPliki = l => arr(l).slice(0, 64).map(f => ({ nazwa: lstr(f && f.nazwa, 120) || 'plik', typ: lstr(f && f.typ, 60) }));
const niesPunkt = (e, x, y) => { const f = e.frame, r = f.getBoundingClientRect(), k = f.clientWidth ? r.width / f.clientWidth : 1; return { x: r.left + x * k, y: r.top + y * k }; };
const niesWOknie = (e, x, y) => { const f = e.frame, r = f.getBoundingClientRect(), k = r.width ? f.clientWidth / r.width : 1; return { x: (x - r.left) * k, y: (y - r.top) * k }; };
const niesNazwa = e => { const w = L.wins[e.id]; return w ? nazwaOkna(w) : liveName(e); };
const niesReka = e => rekaTu(e) || (zPosredniej(e) && !e.rekaGdzieIndziej && Date.now() - (e.rekaT || 0) < 15000); // pressed, and only then he thinks where to carry it: the browser forgets a hand after 5 s
/* from which work it comes, when that work is in the house: who takes the thing may then keep it alive instead of copying it (`e.jkZ` in the drop: a tile let go on the island changes there when he paints it here; Opus czatu) */
const niesSkad = e => { const z = e && e.zywa && typeof ZYWE !== 'undefined' ? ZYWE.get(e.zywa) : null, dom = z && (z.dom || z.zrodlo); return dom && dom.id ? { rzecz: dom.id, format: z.format || null } : null; };

function rzeczZOkna(e, d) {
  if (d.co === 'umiem') { e.znaRzecz = true; e.znaNowsze = d.znowu === true; return; }
  if (d.co === 'bierze' || d.co === 'wziete') { niesOdpowiedz(e, d); return; }
  const klucz = e.id + '|' + d.nr;
  if (d.co === 'niose') {
    const typy = arr(d.typy).filter(x => typeof x === 'string' && NIES_TYP.test(x)).slice(0, 16), pliki = niesPliki(d.pliki);
    if (niesie || reka58 || drag || !niesReka(e) || !L.wins[e.id] || !(typy.length || pliki.length)) { liveTalk(e, { type: 'rzecz', co: 'nie', nr: d.nr }); return; }
    const obraz = typeof d.obraz === 'string' && d.obraz.length < 400000 && /^data:image\/(png|webp|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(d.obraz) ? d.obraz : null;
    niesZacznij({ e, nr: d.nr, S: { opis: { nazwa: lstr(d.nazwa, 80) || t('Rzecz'), glif: 't_karta', obraz, zOkna: e.id, niesie: { typy, pliki } }, obcy: true, alt: false, x: 0, y: 0 } });
    const N = niesie, f = e.frame; N.zyje = setInterval(() => { if (niesie !== N) clearInterval(N.zyje); else if (!f.isConnected || LIVE.get(e.id) !== e || e.frame !== f) niesKoniec(); }, 200); // the window it came from closed in the middle: over another frame nobody would say it
    root.classList.add('reka-niesie'); return;
  }
  const W = NIES_DROGA.get(klucz);
  if (W && (d.co === 'pusc' || d.co === 'odloz')) { NIES_DROGA.delete(klucz); if (d.co === 'pusc') niesDaj(W.N, W.cel, d); else jtoast(t('Nie udało się przygotować: {0}', W.N.S.opis.nazwa)); return; }
  const N = niesie; if (!N || N.e !== e || N.nr !== d.nr) return;
  if (d.co === 'odloz') { niesKoniec(); return; }
  if (typeof d.x !== 'number' || typeof d.y !== 'number') return;
  const p = niesPunkt(e, d.x, d.y); N.S.x = p.x; N.S.y = p.y; N.S.alt = !!d.alt;
  if (d.co === 'rusz') { niesPytaj(); rekaRysuj(N.S, p.x, p.y); return; }
  const cel = niesGdzie(N); niesKoniec();
  if (d.co === 'pusc') { niesDaj(N, cel, d); return; }
  if (d.co !== 'czekaj' || !cel) return; // „czekaj”: he has let go, the tool is still making the file. Where it goes is settled now, and his hand is free for the next thing
  const w = { N, cel }; NIES_DROGA.set(klucz, w); setTimeout(() => { if (NIES_DROGA.get(klucz) === w) jtoast(t('Przygotowuję: {0}', N.S.opis.nazwa)); }, 500); setTimeout(() => { if (NIES_DROGA.get(klucz) !== w) return; NIES_DROGA.delete(klucz); jtoast(t('Nie udało się przygotować: {0}', N.S.opis.nazwa)); }, 24000);
}
function niesZacznij(N) { niesie = { nad: null, czeka: 0, tips: B.HOOK.noTips, ...N }; B.HOOK.noTips = true; B.untip?.(); }
/* Where the thing is let go is said by the tool, and the hand is believed. For one night (27 Dec) the page asked the browser whether the mouse really stands there; but where every tool lives in a process of its own
   (Chrome, Edge and Opera on a computer) the page hears nothing of a mouse that a tool holds, and shows the place from before the carry until the mouse moves by a pixel. So the guard refused every thing he let go with
   a still hand, and could not tell the one case it was made for: a tool that says it carried when it was only pressed. That one is seen in the window and in the note, and Ctrl+Z takes it back */
/* whose place is under the hand: a tool's window, or the page of Jaskinia itself */
function niesPod(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  const pod = niesie && !niesie.e ? [...(el.closest('.win')?.querySelectorAll('iframe') || [])].find(q => { const r = q.getBoundingClientRect(); return r.width && x >= r.left && x < r.right && y >= r.top && y < r.bottom && getComputedStyle(q).visibility !== 'hidden'; }) : null; // while the browser carries it, the frames let the pointer through
  const f = pod || el.closest('iframe'), e = f ? [...LIVE.values()].find(q => q.frame === f) : null;
  return e ? { e } : f || !el.closest('.win, #podloga') ? null : { el }; // a bar or a tab is no place to put it
}
function niesPoza() { const n = niesie && niesie.nad; if (n && n.e) liveTalk(n.e, { type: 'rzecz', co: 'poza' }); if (n && n.el) niesZdarzenie('dragleave', n.el, niesie.S, null); if (niesie) niesie.nad = null; }
/* One question at a time: the answer, when it comes, draws the ghost again. A window that knows of dragging says so when it opens (`umiem`), and then „…” means it is thinking. The rest never answer, so after a moment their silence is a no (the second line, 27 Dec: „…” stood there for
   good and the thing went without a word). An answer that comes later still counts */
function niesPytaj() {
  const N = niesie, { x, y } = N.S, p = niesPod(x, y), e = p && p.e ? p.e : null; // its own window too: a tool may drag its things about inside itself
  if (N.nad && N.nad.e !== e && (N.nad.e || !(p && p.el))) niesPoza();
  if (!e) { N.czeka = 0; return; }
  if (!N.nad) { const n = N.nad = { e, nr: 0, tak: null, mowi: '' }; N.czeka = 0; setTimeout(() => { if (niesie !== N || N.nad !== n || n.tak !== null || e.znaRzecz) return; n.tak = false; n.milczy = true; rekaRysuj(N.S, N.S.x, N.S.y); }, 350); }
  if (N.czeka && Date.now() - N.czeka < 250) return;
  N.czeka = Date.now(); N.nad.nr = ++niesNr; N.nad.px = x; N.nad.py = y;
  liveTalk(e, { type: 'rzecz', co: 'nad', nr: N.nad.nr, ...niesWOknie(e, x, y), alt: N.S.alt, typy: (N.co || N.S.opis.niesie).typy, pliki: (N.co || N.S.opis.niesie).pliki });
}
function niesOdpowiedz(e, d) {
  e.znaRzecz = true;
  if (d.co === 'wziete') { const c = NIES_ODDANE.get(d.nr); if (c && c.e === e) c.ok(d.tak === true); return; }
  const N = niesie, n = N && N.nad; if (!n || n.e !== e || n.nr !== d.nr) return;
  const { x, y } = N.S, byl = n.tak + n.mowi; N.czeka = 0; n.milczy = false; n.tak = d.tak === null ? null : d.tak === true; /* null: it has only just opened */ n.mowi = lstr(d.mowi, 120); n.x = n.px; n.y = n.py;
  if (byl !== n.tak + n.mowi) rekaRysuj(N.S, x, y);
  if (n.x !== x || n.y !== y) niesPytaj();
}
/* the same events in the house's own page: what takes a file from the disk there takes it from a tool too. A thing of many frames comes there as its first: the desk asked about every one */
function niesZdarzenie(typ, el, S, d) {
  const dt = new DataTransfer(), n = S.opis.niesie, l = d ? d.pliki : n.pliki;
  for (const [k, v] of d ? Object.entries(d.dane) : n.typy.map(k => [k, ''])) dt.setData(k, v);
  for (const f of n.typy.length ? l.slice(0, 1) : l) { try { dt.items.add(f instanceof File ? f : new File(f instanceof Blob ? [f] : [], f.nazwa || 'plik', { type: f.typ || f.type || '' })); } catch { /* the same twice */ } }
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
  const win = p.el.closest('.win'); if (win && win.dataset.id === (N.e ? N.e.id : N.strona)) return null; // the bar of its own window, or the talk the picture lies in
  if (N.nad && N.nad.el && N.nad.el !== p.el) { niesZdarzenie('dragleave', N.nad.el, S, null); N.nad = null; }
  const ev = niesZdarzenie('dragover', p.el, S, null); if (!ev.defaultPrevented || ev.jkNie) return ev.jkNie ? { mowi: lstr(ev.jkNie, 120), nie: true } : null;
  N.nad = { el: p.el, tak: true };
  return { mowi: t('puść: {0}', lstr(ev.jkMowi, 120) || t('położy to tutaj')), oddaj: { el: p.el } };
}
/* where it goes, settled at the moment of letting go. A „no” counts only when the window said it about this very place: from the last one it may be late, and then the window decides by itself */
function niesGdzie(N) {
  const { x, y } = N.S, p = niesPod(x, y); if (!p) return null;
  if (p.e) { const n = N.nad && N.nad.e === p.e ? N.nad : null; return n && n.tak === false && (n.milczy ? !p.e.znaRzecz : n.x === x && n.y === y) ? null : { e: p.e, gdzie: niesWOknie(p.e, x, y) }; }
  const c = rekaCel(x, y, N.S); return c && c.oddaj ? { el: c.oddaj.el } : null;
}
function niesKoniec() {
  const N = niesie; if (!N) return; clearInterval(N.zyje); niesPoza(); niesie = null;
  rekaSprzatnij(N.S); root.classList.remove('reka-niesie', 'reka-przez-ramki'); B.HOOK.noTips = N.tips;
}
async function niesDaj(N, cel, d) { try { if (cel) await niesOddaj(N, cel, d); } catch (err) { console.error(err); } finally { if (N.e) liveTalk(N.e, { type: 'rzecz', co: 'koniec', nr: N.nr }); } } // the tool it came from hears the end last
async function niesOddaj(N, cel, d) {
  const S = N.S, e = cel.e, nazwa = S.opis.nazwa, dane = {}, pliki = arr(d.pliki).filter(f => f instanceof Blob).slice(0, 64); let waga = pliki.reduce((s, f) => s + f.size, 0);
  for (const [k, v] of Object.entries(d.dane && typeof d.dane === 'object' ? d.dane : {}).slice(0, 16)) if (NIES_TYP.test(k) && typeof v === 'string') { dane[k] = v; waga += v.length; }
  if (waga > NIES_MAX) { jtoast(t('„{0}” jest za duże, żeby je przenieść ({1} MB).', nazwa, Math.round(waga / 1048576))); return; }
  if (!e) { if (cel.el.isConnected) niesZdarzenie('drop', cel.el, S, { dane, pliki }); return; }
  if (LIVE.get(e.id) !== e || !e.frame.isConnected) { jtoast(t('Okna, do którego szło „{0}”, już nie ma.', nazwa)); return; }
  const nr = ++niesNr, na = niesNazwa(e), wzial = new Promise(ok => { NIES_ODDANE.set(nr, { e, ok }); setTimeout(() => ok(null), e.znaRzecz ? 5000 : 1500); });
  liveTalk(e, { type: 'rzecz', co: 'pusc', nr, ...cel.gdzie, alt: S.alt, dane, pliki, z: (N.co && N.co.z) || niesSkad(N.e) });
  const tak = await wzial; NIES_ODDANE.delete(nr); if (e === N.e) return;
  if (tak) { logEv(t('„{0}” idzie z okna „{1}” do okna „{2}”', nazwa, N.e ? niesNazwa(N.e) : N.skad, na)); if (L.wins[e.id] && !niesie && !reka58 && !drag) { focusWin(e.id); if (typeof focusGame === 'function') focusGame(e.id); } }
  else jtoast(tak === false || !e.znaRzecz ? t('„{0}” tego nie bierze: {1}', na, nazwa) : t('„{0}” jeszcze nie odpowiada: {1}', na, nazwa));
}
/* The button was let go where nobody heard it. A moment of patience: a tool's own word of letting go comes through two frames and may be behind the mouse. For a picture the browser carries, a mouse that moves with no
   button means the carrying is over, whatever became of the picture it began on */
document.addEventListener('pointermove', q => { const N = niesie; if (N && !N.gasnie && q.isTrusted && !(q.buttons & 1)) { N.gasnie = true; setTimeout(() => { if (niesie !== N) return; if (N.strona && Date.now() - N.ost < 350) N.gasnie = false; else niesKoniec(); }, 400); } }, true);
addEventListener('blur', () => { if (niesie && niesie.e && document.activeElement !== niesie.e.frame) niesKoniec(); });

/* ---------- a thing of the house: a model off the shelf of Materiały, a file that lies in the house, a whole work ----------
   The house carries these with a hand of its own (58c-niesienie.js), and over a tool that hand said only „okno tutaj”. Now it first asks the tool, with the same question a thing from another tool brings. What takes
   it, gets the file itself; what does not, leaves everything as it was, and with Alt a window opens here all the same. It asks by what the thing IS (its entry), so an icon on the desk carries the model as well as its
   tile does */
const NIES_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', glb: 'model/gltf-binary', gltf: 'model/gltf+json' }; // a .bbmodel has no name of its own among types, and „application/json” would tell every tool that reads .json that it can take it
const niesOpisPliku = n => ({ nazwa: baseName(n), typ: NIES_MIME[extOf(n)] || '' });
async function niesTresc(o) { // what it can give, and how to take it; null for a thing that is no file
  if (o.daje) return o.daje(); // it says so itself: a model that still lies in his repository
  const w = o.wpis, m = w && w.r === 'link' && /^\/jaskinia\/#m~([\w-]+)$/.exec(w.url || '');
  if (m) {
    const x = await mget('materialy', m[1]); if (!x || !x.main) return null;
    const zr = MAT_ZRODLO.test(x.main.name), l = zr ? [...arr(x.deps), x.main] : [x.main, ...arr(x.deps)], nazwa = i => (l[i] === x.main ? x.name + (/\.(psd|psb|ase|aseprite)\.png$/i.exec(x.main.name) || ['.' + extOf(x.main.name)])[0] : zr ? x.name + '.png' : l[i].name); // from Aseprite and Photoshop: the picture first, for whoever cannot read the file itself
    return { typy: [], pliki: l.map((_, i) => niesOpisPliku(nazwa(i))), wez: async () => ({ pliki: await Promise.all(l.map(async (f, i) => new File([f === x.main ? await glownyBlob(x) : await fileBlob(f.sha)], baseName(nazwa(i)), { type: NIES_MIME[extOf(f.name)] || '' }))) }) };
  }
  if (w && w.r === 'rzecz' && w.k === 'siedlisko') { // a whole work goes as its own format, and says which work it is: who can, keeps it alive (`e.jkZ`), who cannot, takes a copy
    const p = praceLista().find(q => q.id === w.id), format = p && p.format; if (!format || !NIES_TYP.test(format)) return null;
    return { typy: [format], pliki: [], z: { rzecz: w.id, format }, wez: async () => { const r = await pracaPelna(w.id), stan = r && r.cechy && r.cechy.stan; if (!stan) throw new Error(t('dom nie oddał tej pracy')); return { dane: { [format]: JSON.stringify(stan) } }; } };
  }
  if (!w || w.r !== 'rzecz' || w.k !== 'plik' || !extOf(w.n)) return null;
  return { typy: [], pliki: [niesOpisPliku(w.n)], wez: async () => { const r = await fetch('/api/srodowisko/bajty?rzecz=' + encodeURIComponent(w.id), { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(t('dom nie oddał pliku ({0})', r.status)); return { pliki: [new File([await r.blob()], baseName(w.n), { type: NIES_MIME[extOf(w.n)] || '' })] }; } };
}
function niesZDomu(x, y, o, S) {
  if (phone || S.alt || o.niesie || !o.wpis || (niesie && niesie.S !== S)) return null;
  if (S.tresc === undefined) { S.tresc = null; niesTresc(o).then(co => { S.tresc = co; if (co && S.duch) rekaRysuj(S, S.x, S.y); }, err => console.error(err)); }
  if (!S.tresc) return null;
  if (!niesie) niesie = { e: null, dom: true, S, co: S.tresc, nad: null, czeka: 0, skad: (o.zOkna && L.wins[o.zOkna] && niesNazwa({ id: o.zOkna })) || t('pulpit') };
  const N = niesie, p = niesPod(x, y), e = p && p.e; if (!e || !e.znaRzecz || e.id === o.zOkna || (S.tresc.z && (niesSkad(e) || {}).rzecz === S.tresc.z.rzecz)) { niesPoza(); return null; } // a work over the window it stands in: there is nothing to add
  N.S.x = x; N.S.y = y; niesPytaj(); const n = N.nad; if (!n) return null; S.czemuNie = n.tak === false && n.mowi ? n.mowi : ''; if (n.tak === false) return null;
  return { mowi: n.tak ? t('puść: {0}', n.mowi || t('bierze to „{0}”', niesNazwa(e))) : '…', zaznacz: n.tak ? rekaKlasa(RT.get(e.id).el, 'cel') : null, poloz: async () => { const cel = { e, gdzie: niesWOknie(e, x, y) }; await niesDaj(N, cel, await S.tresc.wez()); } };
}
function niesZDomuKoniec(S) { if (niesie && niesie.dom && niesie.S === S) { niesPoza(); niesie = null; } }
REKA_PRZED.push({ nazwa: 'narzędzie', nad: niesZDomu });
/* The same thing without carrying: a button gives it to a window of the house, which opens when there is none. Jozz, 27 Dec: „nie potrafie przenieść modelu z materiałuw do tekstur” */
const niesOkno = nazwa => Object.keys(TYPES).find(k => k.startsWith(OKNO_PREF) && TYPES[k].name === nazwa) || null;
/* the window of that tool that stands here already, however it was opened: from the menu, from a desk somebody laid, from a saved work. Asked by the kind alone, „Maluj” put a second, small „Tekstury” in the corner (27 Dec, the live page) */
function niesStoi(typ) {
  const g = typ.slice(OKNO_PREF.length), l = allIds().filter(i => { const w = L.wins[i]; return w.type === typ || (w.type === 'przyrzad' && w.st && w.st.gosc && w.st.gosc.id === g); }), n = i => (i === L.focus ? 1e9 : (L.floats || []).findIndex(f => f.id === i)); // the one he had last, or the topmost
  return l.sort((a, b) => n(b) - n(a))[0] || null;
}
async function niesWyslij(o, typ, skad) {
  const co = await niesTresc(o); if (!co) throw new Error(t('nie mam już tego pliku'));
  const stoi = niesStoi(typ), id = stoi ? naWierzch(stoi) : openWinOfType(typ); let e = null; for (let i = 0; i < 150 && !(e && e.znaRzecz && e.frame.isConnected); i++) { if (!L.wins[id]) return; e = LIVE.get(id); await new Promise(ok => setTimeout(ok, 100)); }
  if (!e || !e.znaRzecz) throw new Error(t('„{0}” jeszcze się nie otworzyło', t(TYPES[typ].name)));
  await niesDaj({ e: null, dom: true, co, skad, S: { opis: o, alt: false } }, { e, gdzie: { x: e.frame.clientWidth / 2, y: e.frame.clientHeight / 2 } }, await co.wez());
}

/* And the other way round: from the tool's window to the library. Jozz, 27 Dec: „z okna textur tez powinna byc sciezka do importu z materialuw/biblioteki”. The tool only asks (`jk.pytaj('materialy', { x, y })`, answered
   { wybrane }); what he picks comes to it as a drop, the same as from his hand, so whatever a tool takes from the hand, it takes from here */
async function niesZMaterialow(e, d, odp) {
  const gdzie = { x: Number.isFinite(+d.x) ? +d.x : e.frame.clientWidth / 2, y: Number.isFinite(+d.y) ? +d.y : e.frame.clientHeight / 2 }, moje = await matList().catch(() => []); let wybor = null, stad = [], cisza = false;
  if (hasMiejsce()) try { // his models that lie in the house and not in this browser; a house that does not answer does not hold the rest back
    stad = await Promise.race([(async () => { if (miejsceJa === null) await askDoor(); const dom = await matDom(), l = [...(await matAll()).values()].filter(m => !m.gone && m.kind === 'model' && m.main); return matRoznica(moje, l, dom, await matZnaki(l, dom)).stad; })(), new Promise((_, nie) => setTimeout(() => nie(new Error('cisza')), 5000))]);
  } catch { cisza = true; }
  const poz = (label, desc, o, obraz) => ({ label, desc, icon: 't_materialy', probka: obraz ? `center / cover url("${obraz}")` : null, act: () => { wybor = { nazwa: label, ...o }; } }), l = [];
  if (moje.length) l.push({ head: t('Materiały') }, ...moje.slice(0, 200).map(m => poz(m.name, m.kind === 'tekstura' ? matCzym(m) : extOf(m.main?.name || '') && '.' + extOf(m.main.name), { wpis: { r: 'link', url: '/jaskinia/#m~' + m.id, n: m.name } }, m.thumb)));
  if (stad.length) l.push({ head: t('W domu') }, ...stad.slice(0, 60).map(x => poz(stem(x.nazwa), '.' + extOf(x.nazwa) + ' · ' + oknoRozmiar(x.rozmiar || 0), { wpis: { r: 'rzecz', k: 'plik', id: x.id, n: x.nazwa } })));
  l.push({ head: t('Z Twoich repo') }, ...MAT_REPO.map(r => poz(r[0], r[3], { daje: () => matDajeRepo(r) })));
  if (cisza) l.push({ note: t('Dom nie odpowiada, więc nie widać tu modeli, które leżą tylko w nim.') }); l.push({ sep: true }, { label: t('Otwórz Materiały'), icon: 't_materialy', act: () => openWinOfType('materialy') });
  if (LIVE.get(e.id) !== e || !e.frame.isConnected) return; openMenu(null, l, oknoPunkt(e, d.x, d.y), 'zmat', { szukaj: t('Szukaj w Materiałach') });
  oknoPoZamknieciu(async () => {
    if (!wybor) { odp(true, { wybrane: false }); if (L.focus === e.id) focusGame(e.id); return; }
    try { const co = await niesTresc(wybor); if (!co) throw new Error(t('nie mam już tego pliku')); await niesDaj({ e: null, dom: true, co, skad: t('Materiały'), S: { opis: wybor, alt: false } }, { e, gdzie }, await co.wez()); odp(true, { wybrane: true }); }
    catch (err) { jtoast(t('Nie przyniosłem {0}: {1}', wybor.nazwa, bezSieci(err))); odp(true, { wybrane: false }); }
  });
}
/* He has just saved it in his own program (57f-zywy-dysk.js): a tool that knows how to take the newer one (`jkZnowu` in its code) gets the same file again, wherever it stands. Which of its things it is, it knows by the name
   of the file; a tool that has none of it says no, and nothing happens. No list of who has what: it would be lost with the first reload, and the work in the tool is not */
async function niesNowsze(id) {
  const l = [...LIVE.values()].filter(e => e.znaNowsze && e.frame.isConnected); if (!l.length) return;
  const co = await niesTresc({ wpis: { r: 'link', url: '/jaskinia/#m~' + id } }).catch(() => null); if (!co) return; const { pliki } = await co.wez(); if (pliki.reduce((s, f) => s + f.size, 0) > NIES_MAX) return;
  for (const e of l) liveTalk(e, { type: 'rzecz', co: 'pusc', nr: ++niesNr, x: 1, y: 1, alt: false, dane: {}, pliki, z: null, znowu: true });
}

/* ---------- a picture of Jaskinia itself: from a word in Rozmowa ----------
   Here the browser's own dragging does the carrying, because it also goes out: to his disk, to Photoshop. It does not enter a tool, though: a sandboxed frame hears nothing of a drag begun on
   the page around it (measured 27 Dec). So for that time the frames let the pointer through, the page hears the drag over them and passes it on, with the same sentence by the hand */
function niesPng(img) { try { const k = Math.min(3, 1600 / Math.max(1, img.naturalWidth)), c = h('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const b = atob(c.toDataURL('image/png').split(',')[1]); return Uint8Array.from(b, z => z.charCodeAt(0)); } catch { return null; } }
document.addEventListener('dragstart', q => {
  const el = q.target, dt = q.dataTransfer; if (q.defaultPrevented || !q.isTrusted || !(el instanceof HTMLImageElement) || !el.closest('.rz-s .ob')) return; if (phone) { q.preventDefault(); return; } if (niesie || reka58 || drag) return;
  const f = dt.files[0], win = el.closest('.win'); if (!f || !f.size || !win) return;
  const nazwa = lstr(el.alt, 80) || t('Obraz'), png = f.type === 'image/svg+xml' ? niesPng(el) : null /* a drawing: tools take pictures made of pixels */, konc = ({ 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' })[f.type] || 'png';
  const plik = new File([png || f], nazwa.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.' + konc, { type: png ? 'image/png' : f.type });
  niesZacznij({ e: null, strona: win.dataset.id, x0: q.clientX, y0: q.clientY, ost: Date.now(), klik: el.closest('button'), skad: niesNazwa({ id: win.dataset.id }), plik, S: { opis: { nazwa, glif: 't_karta', obraz: el.src, zOkna: win.dataset.id, niesie: { typy: [], pliki: niesPliki([{ nazwa: plik.name, typ: plik.type }]) } }, obcy: true, alt: false, x: q.clientX, y: q.clientY } });
  el.addEventListener('dragend', niesPuscil, { once: true }); // a word drawn anew in the meantime (somebody's reaction under it) takes the picture out of the page, and then only the picture itself hears the end
  setTimeout(() => { if (niesie && niesie.strona) root.classList.add('reka-niesie', 'reka-przez-ramki'); }, 0); // not at once: the browser drops a drag whose page changes under it
});
const niesStrona = q => (niesie && niesie.strona && q.isTrusted ? niesie : null);
/* Up to 12 pixels it is still a click of an unsteady hand (a pen!): the browser has begun to carry, we show nothing, and letting go opens the picture, as a click would */
const niesDaleko = (N, x, y) => N.daleko || (N.daleko = Math.hypot(x - N.x0, y - N.y0) >= 12);
function niesPuscil(q) { const N = niesStrona(q); if (!N) return; const klik = !N.slyszy && !niesDaleko(N, q.clientX, q.clientY); niesKoniec(); if (klik) N.klik?.click(); } // `slyszy`: the page heard it over itself, so an end without a drop is Escape
document.addEventListener('dragover', q => {
  const N = niesStrona(q); if (!N) return; q.stopPropagation(); N.ost = Date.now(); N.slyszy = true; if (!niesDaleko(N, q.clientX, q.clientY)) { q.preventDefault(); q.dataTransfer.dropEffect = 'copy'; return; } N.S.x = q.clientX; N.S.y = q.clientY; N.S.alt = q.altKey; niesPytaj(); const c = rekaRysuj(N.S, q.clientX, q.clientY);
  if (c && c.oddaj) { q.preventDefault(); q.dataTransfer.dropEffect = 'copy'; }
}, true);
document.addEventListener('drop', q => { const N = niesStrona(q); if (!N) return; q.preventDefault(); q.stopPropagation(); if (!niesDaleko(N, q.clientX, q.clientY)) { niesKoniec(); N.klik?.click(); return; } N.S.x = q.clientX; N.S.y = q.clientY; const cel = niesGdzie(N); niesKoniec(); niesDaj(N, cel, { dane: {}, pliki: [N.plik] }); }, true);
document.addEventListener('dragend', niesPuscil, true);
document.addEventListener('dragleave', q => { const N = niesStrona(q); if (N && !q.relatedTarget) { niesPoza(); rekaSprzatnij(N.S); } }, true); // out of the browser: our sentence would stay behind at the edge
