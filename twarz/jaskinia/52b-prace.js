/* ---------- prace: what he builds in a tool, made together with the agents (16 Dec 2026, Opus Code) ----------
   Jozz, 15 Dec 21:50: „bede mugł mieć edytor mapy, palete koloruw czy blokuw a pod tym czat z wami !”. The chat under the map
   stood since that night, but the word that left it carried one sentence about the map („woda 447, trawa 130…”): nobody who
   read it could see the map, let alone touch it. His own measure from October: not a quick map editor („to bym do blednera
   poszedł”), but „most między mną i nimi a pracą z Wami”.
   So the work itself goes to the house. A tool already gives its whole state to the host (remember, /pamiec-okna.mjs); here
   that state becomes a thing of the house: siedlisko/1, a kind that stood since 30 Nov without a single use, because no face
   had a door to it. The loop:
     he builds and writes under the tool → the word carries the work (cechy praca, praca_wersja);
     an agent reads it as JSON, changes it and puts ITS version beside, in „Nowe” (worker/rozmowa.mjs for agents without a key);
     the answer under his word has „Zobacz”: the agent's version opens big, on top, running in the same tool;
     he takes it by building on („Buduj dalej na tej”) or goes back to his. His work is never changed by anybody else.
   Who may what is the house's old rule, not a new one: his works lie in the main area, where an agent's change is only a
   proposal; agents' versions lie in „Nowe”, where they work freely.
   A work goes to the house when he says so („Zostaw w Jaskini”) or with his word; never by itself. A guest opens works and
   builds on them in his browser, and leaves nothing. Cost: one save about a dozen rows written; the list is one row per work. */
ICONS.t_praca = 'M3 4.5 8 2l5 2.5v6L8 13l-5-2.5z M3 4.5 8 7l5-2.5 M8 7v6';
const PRACE_SPIS = '/api/srodowisko/spis?rodzaj=siedlisko/1&ile=200&pola=id,wersja,utworzyl,utworzono,zmienil,zmieniono,cechy.nazwa,cechy.gosc,cechy.opis,cechy.od,cechy.z,cechy.z_wersji';
const PRACE_SWIEZE = 60e3, PRACA_NAJWIECEJ = 65536, PRACA_OBRAZ = 46000;
const PRACE = { lista: null, t: 0, wait: null, pelne: new Map(), rysuj: new Set(), robi: new Map(), portrety: new Map() };

/* <prace> (worker/prace-twarz.test.mjs runs this part by itself) */
/* the view, the panel and the tool in hand are not the work: moving the camera over an agent's map makes no new version */
const PRACA_WIDOK = new Set(['widok', 'panel', 'ui', 'narz', 'narzedzie', 'rozm', 'wybrany', 'v']);
function pracaSlad(stan) {
  const tresc = stan && typeof stan === 'object' && !Array.isArray(stan) ? Object.fromEntries(Object.entries(stan).filter(([k]) => !PRACA_WIDOK.has(k))) : stan;
  const s = JSON.stringify(tresc) || '';
  let a = 0xdeadbeef, b = 0x41c6ce57; // cyrb53: a mark for „is it the same work”, not a security seal
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) + '.' + s.length.toString(36);
}
/* what can lie in the house as it is: plain JSON up to 64 KB. Files (Blobs of the GIF Maker) cannot, and that is said plainly */
function pracaJson(stan) {
  if (stan === null || typeof stan !== 'object') return { ok: false, powod: 'pusto' };
  const stos = [stan], widziane = new Set();
  while (stos.length) {
    const x = stos.pop();
    if (x === null || typeof x !== 'object') { if (typeof x === 'bigint' || typeof x === 'function') return { ok: false, powod: 'pliki' }; continue; }
    if (widziane.has(x)) return { ok: false, powod: 'pliki' }; // a loop or a shared part: JSON would lose it
    widziane.add(x);
    const p = Object.getPrototypeOf(x);
    if (!Array.isArray(x) && p !== Object.prototype && p !== null) return { ok: false, powod: 'pliki' };
    if (widziane.size > 200000) return { ok: false, powod: 'duza' };
    for (const v of Array.isArray(x) ? x : Object.values(x)) stos.push(v);
  }
  let s; try { s = JSON.stringify(stan); } catch { return { ok: false, powod: 'pliki' }; }
  const bajtow = new TextEncoder().encode(s).length;
  return bajtow > PRACA_NAJWIECEJ ? { ok: false, powod: 'duza', bajtow } : { ok: true, stan: JSON.parse(s), bajtow };
}
/* the work's own name, when the tool gives one anywhere at the top of its state ({nazwa} or {mapa: {nazwa}}) */
function pracaNazwa(stan, narzedzie, zajete = []) {
  const czysta = (x) => (typeof x === 'string' ? x.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '');
  const w = stan && typeof stan === 'object' ? czysta(stan.nazwa) || Object.values(stan).map(v => (v && typeof v === 'object' && !Array.isArray(v) ? czysta(v.nazwa) : '')).find(Boolean) : '';
  const n = w || czysta(narzedzie) || 'Praca';
  if (!zajete.includes(n)) return n;
  for (let i = 2; ; i++) if (!zajete.includes(n + ' ' + i)) return n + ' ' + i;
}
/* the record a window keeps about the work it shows; anything else from storage or another device is dropped */
function pracaSt(p, gosc) {
  if (!p || typeof p !== 'object' || !/^[0-9a-z]{26}$/.test(p.id || '') || !Number.isInteger(p.wersja) || (gosc && p.gosc !== gosc)) return null;
  return { id: p.id, wersja: p.wersja, nazwa: String(p.nazwa || '').slice(0, 80) || 'Praca', gosc: p.gosc, moja: p.moja === true, od: p.moja === true ? null : String(p.od || '').slice(0, 40) || null,
    slad: typeof p.slad === 'string' ? p.slad.slice(0, 40) : null, z: /^[0-9a-z]{26}$/.test(p.z || '') ? p.z : null, z_wersji: Number.isInteger(p.z_wersji) ? p.z_wersji : null, o: Number.isFinite(p.o) ? p.o : 0 };
}
/* </prace> */

/* a tool of the house with a thing of its own there; a project's game pinned straight to a code has none (Neon, guestForUrl) */
const pracaMozna = (e) => !!(e && e.gosc && !e.gosc.tylkoLokalne && GOSC_ID.test(e.gosc.id));
const pracaOkna = (id) => { const w = L.wins[id], e = LIVE.get(id); return w && w.st && e && e.gosc ? pracaSt(w.st.praca, e.gosc.id) : null; };
const pracaAutor = (p) => p.moja ? t('Ty') : p.od || t('agent');
function pracaZ(r) {
  const c = r && r.cechy;
  if (!r || typeof r.id !== 'string' || !c || typeof c.gosc !== 'string') return null;
  const a = typeof rzAutor === 'function' ? rzAutor({ cechy: { od: c.od }, utworzyl: r.utworzyl }) : { imie: c.od || r.utworzyl, ja: false };
  return { id: r.id, wersja: r.wersja, nazwa: lstr(c.nazwa, 80) || t('bez nazwy'), gosc: c.gosc, opis: lstr(c.opis, 240), od: a.imie, jego: !!a.ja, z: c.z || null, kiedy: Date.parse(r.zmieniono || r.utworzono) || 0 };
}
const praceRysuj = () => { for (const f of PRACE.rysuj) { try { f(); } catch (err) { console.error(err); } } };
/* the works of the house, without their content (that one is read when somebody opens it) */
function praceCzytaj(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  if (PRACE.wait) return PRACE.wait;
  if (!force && PRACE.lista && Date.now() - PRACE.t < PRACE_SWIEZE) return Promise.resolve(PRACE.lista);
  if (typeof rzUczestnicy === 'function') rzUczestnicy(); // whose work it is: the owner's or an agent's
  PRACE.wait = fetch(new URL(PRACE_SPIS, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => { if (d && Array.isArray(d.rzeczy)) { PRACE.lista = d.rzeczy; PRACE.t = Date.now(); } return PRACE.lista; })
    .catch(() => PRACE.lista)
    .finally(() => { PRACE.wait = null; praceRysuj(); for (const e of LIVE.values()) if (e.gosc) { updateHead(e.id); liveChanged(e); } });
  return PRACE.wait;
}
const praceLista = (gosc) => (PRACE.lista || []).map(pracaZ).filter(p => p && (!gosc || p.gosc === gosc)).sort((a, b) => b.kiedy - a.kiedy);
/* one work with its content, at a version: kept for the page, because a version never changes */
function pracaPelna(id, wersja) {
  const k = id + '/' + (wersja || '');
  if (PRACE.pelne.has(k)) return PRACE.pelne.get(k);
  const get = (u) => fetch(new URL(u, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(r => (r.ok ? r.json() : null));
  const p = get('/api/srodowisko/rzecz?historia=1&id=' + encodeURIComponent(id)).then(d => {
    const r = d && d.rzecz;
    if (!r) return null;
    if (!wersja || r.wersja === wersja) return r;
    return get('/api/srodowisko/wersja?id=' + encodeURIComponent(id) + '&akt=' + wersja).then(w => (w && w.wersja && w.wersja.cechy ? { ...r, cechy: w.wersja.cechy, wersja } : r));
  }).catch(() => null);
  p.then(r => { if (!r) PRACE.pelne.delete(k); });
  PRACE.pelne.set(k, p);
  return p;
}
const pracaObrazOk = (o) => typeof o === 'string' && o.length <= 48000 && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(o);
function pracaObraz(p, cls) {
  const box = h('span', { class: 'pr-ob ' + (cls || ''), 'aria-hidden': 'true' }, icon('t_praca', 20));
  const daj = o => { if (pracaObrazOk(o)) fill(box, h('img', { src: o, alt: '', decoding: 'async' })); };
  pracaPelna(p.id, p.wersja).then(r => { if (!r || !r.cechy) return; if (pracaObrazOk(r.cechy.obraz)) daj(r.cechy.obraz); else if (r.cechy.stan) pracaNarysuj(p, r.cechy.stan).then(daj); });
  return box;
}
/* An agent rarely brings a picture, and a version without one is a pig in a poke. So the tool draws it here: it runs for two
   seconds out of sight, gets the work, gives its picture and goes. One at a time, once per version, kept in this browser. */
const KEY_PRACE_OBRAZY = 'jaskinia:prace:obrazy';
let praceMaluje = Promise.resolve();
const maluje = new Map(); // what is being drawn now, or could not be drawn in this page: never asked twice
function pracaNarysuj(p, stan) {
  const k = p.id + '/' + p.wersja, zapas = () => { try { return arr(JSON.parse(lsGet(KEY_PRACE_OBRAZY) || '[]')).filter(x => x && typeof x.k === 'string' && pracaObrazOk(x.o)); } catch { return []; } };
  const mam = zapas().find(x => x.k === k);
  if (mam) return Promise.resolve(mam.o);
  if (maluje.has(k)) return maluje.get(k);
  if (document.hidden) return Promise.resolve(null);
  const raz = praceMaluje.then(() => pracaNarysujRaz(p, stan)).catch(() => null);
  praceMaluje = raz;
  const w = raz.then(o => { if (o) lsSet(KEY_PRACE_OBRAZY, JSON.stringify([{ k, o }, ...zapas().filter(x => x.k !== k)].slice(0, 32))); return o; });
  maluje.set(k, w);
  return w;
}
async function pracaNarysujRaz(p, stan) {
  await readGuests();
  const g = guestNow(p.gosc);
  if (!g) return null;
  const frame = liveFrame(g.url, g.tytul, goscSt(g)), kadr = h('div', { class: 'pr-malarz', 'aria-hidden': 'true', inert: '' }, frame);
  frame.tabIndex = -1;
  const mow = m => { try { frame.contentWindow?.postMessage({ jaskinia: 1, ...m }, '*'); } catch { /* gone */ } };
  let odbior; const obraz = new Promise(res => { odbior = res; });
  const slucham = ev => {
    const d = ev.data;
    if (ev.source !== frame.contentWindow || !d || d.jaskinia !== 1) return;
    if (d.type === 'portret') odbior(d.blob || null);
    else if (d.id !== undefined) mow({ type: 'result', id: d.id, ok: false, error: t('to okno tylko maluje obraz') });
  };
  addEventListener('message', slucham);
  frame.addEventListener('load', () => {
    mow({ type: 'hi', v: 2, umowy: ['okno/2'], umie: ['remember'] }); mow({ ...guestLook(), ruch: 0 }); if (stan) mow({ type: 'restore', state: stan, at: null });
    setTimeout(() => mow({ type: 'portret?' }), 1300);
  });
  document.body.append(kadr); // out of sight, but on the screen: a browser stops drawing frames that are off it
  try { return await malyObraz(await Promise.race([obraz, new Promise(r => setTimeout(() => r(null), 6000))])); }
  finally { removeEventListener('message', slucham); kadr.remove(); }
}

/* ---------- looking at a work ----------
   Like a picture in a messenger (hand, 16 Dec: „beside” split his full screen into two windows of 500 px): the work opens big,
   on top of everything, running in its own tool, so he can turn it and walk around it. From there one of three: „Buduj dalej
   na tej” (it takes the place of his window, whose own work goes to the house first), „Obok mojej” (two halves of the screen)
   or back. Looking writes nothing and leaves nothing behind: no window, no undo step. On the phone it is simply a window. */
async function obejrzyjPrace(p, zOkna) {
  await readGuests();
  const g = guestNow(p.gosc);
  if (!g) { jtoast(t('Nie otworzę „{0}”: narzędzia, w którym powstała, nie ma już w Miejscu.', p.nazwa)); return null; }
  pracaWidziana(p.id);
  const jest = allIds().find(id => { const x = pracaOkna(id); return x && x.id === p.id && x.wersja === p.wersja && !LIVE.get(id)?.pracaZmieniona; });
  if (jest) { if (phone) phoneSwitch(jest); else if (L.max && L.max !== jest) toggleMax(jest); focusWin(jest); RT.get(jest)?.el.classList.add('flash'); setTimeout(() => RT.get(jest)?.el.classList.remove('flash'), 700); return jest; }
  const st = { url: g.url, title: g.tytul, gosc: goscSt(g), praca: { id: p.id, wersja: p.wersja, nazwa: p.nazwa, gosc: p.gosc, moja: !!p.jego && miejsceJa === true, od: p.jego ? (miejsceJa === true ? null : 'Jozz') : p.od } };
  logEv(t('praca otwarta: {0}', p.nazwa));
  if (phone) return openWinOfType('przyrzad', { fresh: true, st });
  if (L.max && L.wins[L.max]?.st?.oglad) koniecOgladania(L.max);
  const id = newWinId(), z = zOkna && L.wins[zOkna] ? zOkna : null;
  st.oglad = { z, max: z ? L.max === z : false };
  L.wins[id] = { type: 'przyrzad', z: 1, pin: null, st };
  L.floats.push({ id, x: 0.14, y: 0.1, w: 0.72, h: 0.8, anchor: null });
  L.max = id; L.lens = true;
  afterChange(); focusWin(id);
  return id;
}
/* leaving: the looked-at window goes, his stands as it stood (toggleMax and the cross come here, 50-shell.js) */
function koniecOgladania(id) {
  const w = L.wins[id], o = w && w.st.oglad, e = LIVE.get(id);
  if (!o) return;
  const zmienil = !!(e && e.pracaZmieniona), f = L.floats.find(x => x.id === id);
  L.floats = L.floats.filter(x => x.id !== id); delete L.wins[id];
  const z = o.z && L.wins[o.z] ? o.z : null;
  L.lens = false; L.max = z && o.max ? z : null; L.focus = z;
  afterChange();
  if (zmienil) jtoast(t('Zamknięte: „{0}”, razem z tym, co tam zmieniłeś.', w.st.praca ? w.st.praca.nazwa : ''), { label: t('Wróć do tego'), act: () => { L.wins[id] = w; L.floats.push(f); L.max = id; L.lens = true; afterChange(); focusWin(id); } }, 9000);
}
const podmienLisc = (n, stary, nowy) => (!n ? n : n.t === 'w' ? (n.id === stary ? { ...n, id: nowy } : n) : { ...n, a: podmienLisc(n.a, stary, nowy), b: podmienLisc(n.b, stary, nowy) });
/* „Buduj dalej na tej”: the version he looks at takes the place of his window; nothing reloads, Ctrl+Z gives his window back */
async function dalejNaTej(id) {
  const w = L.wins[id], o = w && w.st.oglad, z = o && o.z && L.wins[o.z] ? o.z : null, eZ = z ? LIVE.get(z) : null;
  if (!o) return;
  if (eZ && miejsceJa === true && eZ.pamieta && (eZ.pracaZmieniona || !pracaOkna(z)?.moja)) {
    const r = await zostawPrace(eZ);
    if (!r.ok) { jtoast(t('Twoja praca nie doszła do domu ({0}), więc obie zostają obok siebie.', r.powod), null, 9000); obokMojej(id); return; }
  }
  if (!L.wins[id]) return;
  commit(t('dalej na wersji: {0}', w.st.praca ? w.st.praca.nazwa : ''), () => {
    delete L.wins[id].st.oglad; L.lens = false;
    if (!z) { L.max = null; return; }
    const fz = L.floats.find(x => x.id === z);
    L.floats = L.floats.filter(x => x.id !== id);
    if (fz) fz.id = id; else L.tree = podmienLisc(L.tree, z, id);
    if (L.wins[z].czat) L.wins[id].czat = L.wins[z].czat;
    if (L.wins[z].title) L.wins[id].title = L.wins[z].title;
    delete L.wins[z];
    L.max = o.max ? id : null;
  });
  focusWin(id); if (LIVE.get(id)) liveChanged(LIVE.get(id));
}
/* two halves of the screen: his on the left, the other on the right; „Wstaw z powrotem do układu” docks any of them */
function obokMojej(id) {
  const o = L.wins[id] && L.wins[id].st.oglad, z = o && o.z && L.wins[o.z] ? o.z : null;
  if (!o) return;
  commit(t('praca obok: {0}', L.wins[id].st.praca ? L.wins[id].st.praca.nazwa : ''), () => {
    delete L.wins[id].st.oglad; L.lens = false; L.max = null;
    const f = L.floats.find(x => x.id === id);
    if (!z) return;
    Object.assign(f, { x: 0.5, y: 0, w: 0.5, h: 1 });
    const fz = L.floats.find(x => x.id === z), lewa = { x: 0, y: 0, w: 0.5, h: 1 };
    if (fz) Object.assign(fz, lewa); else if (leafIds(L.tree).length > 1) floatOut(L, z, lewa);
  });
  focusWin(id); if (LIVE.get(id)) liveChanged(LIVE.get(id));
}
/* the three ways out, in the strip under the work he looks at */
function pracaOgladEl(e) {
  const box = h('span', { class: 'pr-oglad', hidden: true });
  return { el: box, rysuj: () => {
    const w = L.wins[e.id], o = w && w.st.oglad;
    box.hidden = !o;
    if (!o || box.childElementCount) return;
    const zPracy = !!(o.z && L.wins[o.z] && pracaOkna(o.z)) || !!(o.z && LIVE.get(o.z)?.gosc); // he came from his own work, not from the shelves
    fill(box, h('button', { class: 'btn mini hot', type: 'button', title: zPracy ? t('Ta wersja stanie w miejscu Twojego okna. Twoja praca zostaje w domu pod swoją nazwą.') : t('Otwiera się do pracy; tamta wersja zostaje, jak jest'), onclick: () => dalejNaTej(e.id) }, t('Buduj dalej na tej')),
      zPracy ? h('button', { class: 'btn mini ghost', type: 'button', title: t('Obie na pół ekranu'), onclick: () => obokMojej(e.id) }, t('Obok mojej')) : null,
      h('button', { class: 'btn mini ghost', type: 'button', onclick: () => koniecOgladania(e.id) }, zPracy ? t('Wróć do mojej') : t('Wróć')));
  } };
}
/* Which version of the work this browser's own memory of a window grew from: { window: { w: version, s: mark } }. The layout
   rides between his devices and names the work of each window, so on the phone the window opens the work from the house, and
   when the phone saved a newer one, the computer takes it, unless something here was not saved yet. */
const KEY_PRACE_BAZA = 'jaskinia:prace:baza';
function praceBaza(id, w) {
  let b; try { b = JSON.parse(lsGet(KEY_PRACE_BAZA) || '{}') || {}; } catch { b = {}; }
  if (!w) return b[id] || null;
  const zywe = Object.entries(b).filter(([k]) => k !== id && (L.wins[k] || store.spaces.some(sp => sp.L.wins[k]))).slice(-60);
  lsSet(KEY_PRACE_BAZA, JSON.stringify({ ...Object.fromEntries(zywe), [id]: w }));
  return w;
}
/* Which states of a tool already lie in the house: a tool opened for a new thing gives the last unsaved work back, because
   nobody else has it, but a map that stands on his shelf does not come again as a „new” one (hand, 16 Dec) */
const KEY_PRACE_W_DOMU = 'jaskinia:prace:w-domu';
const praceWDomu = () => { try { return arr(JSON.parse(lsGet(KEY_PRACE_W_DOMU) || '[]')).filter(x => typeof x === 'string'); } catch { return []; } };
function pracaWDomu(gosc, slad) { const k = gosc + ':' + slad, s = praceWDomu(); if (s[0] !== k) lsSet(KEY_PRACE_W_DOMU, JSON.stringify([k, ...s.filter(x => x !== k)].slice(0, 120))); }
async function ostatniaPraca(g) { // null: nothing here; { wDomu }: the last state of this tool in this browser, and whether the house has it
  await loadGuestMemory();
  const ost = guestMemory ? await guestMemory.ostatni({ id: 'nowe-okno', gosc: { id: g.id, nazwa: g.tytul, umowa: g.umowa } }).catch(() => null) : null;
  return ost && ost.state ? { wDomu: praceWDomu().includes(g.id + ':' + pracaSlad(ost.state)) } : null;
}
/* the host asks twice (gospodarz-okna.mjs, przypomnij): „najpierw”, before this browser's memory, and „potem”, when it has none */
async function pracaZDomu(e, kiedy) {
  const id = e.id, p = pracaOkna(id), w = L.wins[id];
  if (!p) return null;
  if (kiedy === 'najpierw') {
    const b = praceBaza(id);
    if (b && b.w === p.wersja) return null; // what this browser holds grew from this very version: it is as good or newer
    const tu = b && guestMemory ? await guestMemory.ostatni(hostWindow(e)).catch(() => null) : null;
    if (tu && pracaSlad(tu.state) !== b.s) {
      jtoast(t('Na innym urządzeniu zapisałeś nowszą wersję „{0}”. Tu zostaje to, czego jeszcze nie zapisałeś.', p.nazwa), { label: t('Zobacz tamtą'), act: () => obejrzyjPrace({ ...p, jego: p.moja, kiedy: 0 }, id) }, 12000);
      return null;
    }
  }
  const r = await pracaPelna(p.id, p.wersja), stan = r && r.cechy && r.cechy.stan;
  if (!stan) { if (kiedy === 'potem') jtoast(t('Dom nie oddał pracy „{0}”. Uruchom narzędzie od nowa, żeby spróbować jeszcze raz.', p.nazwa)); return null; }
  const slad = pracaSlad(stan);
  if (w && w.st.praca && w.st.praca.id === p.id) { w.st.praca.slad = slad; persist(); }
  praceBaza(id, { w: p.wersja, s: slad }); pracaWDomu(p.gosc, slad);
  return { state: stan, at: r.zmieniono || null, praca: { nazwa: p.nazwa, ...(p.moja ? {} : { od: pracaAutor(p) }) } }; // the tool may say whose it is
}
/* a work came back into the tool (from this browser or from the house): the strip knows whether it is saved */
async function pracaWrocila(e) {
  e.pamieta = true;
  const p = pracaOkna(e.id), tu = p && guestMemory ? await guestMemory.ostatni(hostWindow(e)).catch(() => null) : null;
  e.pracaZmieniona = p ? !!(tu && p.slad && pracaSlad(tu.state) !== p.slad) : true;
  liveChanged(e); updateHead(e.id);
}

/* ---------- leaving a work in the house ---------- */
/* the tool draws its own picture; the house's script in every tool answers for those that do not (worker/klocki-goscia.mjs) */
function portretOkna(e, ms = 1600) {
  return new Promise(res => {
    const byl = PRACE.portrety.get(e.id); if (byl) byl(null);
    const koniec = (b) => { if (PRACE.portrety.get(e.id) === koniec) PRACE.portrety.delete(e.id); res(b); };
    PRACE.portrety.set(e.id, koniec);
    liveTalk(e, { type: 'portret?' });
    setTimeout(() => koniec(null), ms);
  }).then(malyObraz);
}
/* a picture from the sandbox is decoded and drawn again here, so the house keeps only pixels, and few of them */
async function malyObraz(b) {
  if (!(b instanceof Blob) || !/^image\/(png|webp|jpeg)$/.test(b.type) || b.size > 12e6) return null;
  try {
    const bmp = await createImageBitmap(b);
    for (const [szer, q] of [[480, 0.78], [400, 0.66], [320, 0.5]]) {
      const k = Math.min(1, szer / bmp.width, (szer * 0.7) / bmp.height), cv = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const u = cv.toDataURL('image/webp', q);
      if (u.length <= PRACA_OBRAZ && pracaObrazOk(u)) return u;
    }
  } catch { /* no picture, the work goes without it */ }
  return null;
}
function portretZOkna(e, d) { PRACE.portrety.get(e.id)?.(d.blob || null); }
const PRACA_POWODY = { pusto: 'W tym oknie nie ma jeszcze nic do zostawienia.', pliki: 'Ta praca niesie pliki (obrazy), a dom przyjmuje na razie tylko prace bez plików. Zostaje w tej przeglądarce.', duza: 'Ta praca jest za duża dla domu (najwyżej 64 KB). Zostaje w tej przeglądarce.' };
/* one save of one window at a time; { ok, id, wersja } or { ok: false, powod } in words for him */
function zostawPrace(e, opcje = {}) {
  if (PRACE.robi.has(e.id)) return PRACE.robi.get(e.id);
  const p = zostawRaz(e, opcje).catch(err => ({ ok: false, powod: String(err && err.message || err).slice(0, 160) })).finally(() => { PRACE.robi.delete(e.id); liveChanged(e); updateHead(e.id); });
  PRACE.robi.set(e.id, p); liveChanged(e);
  return p;
}
async function zostawRaz(e, { nazwa, jakoNowa } = {}) {
  if (!pracaMozna(e) || !guestMemory) return { ok: false, powod: t(PRACA_POWODY.pusto) };
  if (miejsceJa !== true) return { ok: false, powod: t('Jesteś tu gościem: praca zostaje w tej przeglądarce.') };
  const ost = await guestMemory.ostatni(hostWindow(e)), w = L.wins[e.id];
  const byla = pracaOkna(e.id);
  if (!w) return { ok: false, powod: t(PRACA_POWODY.pusto) };
  if (!ost) return byla && !nazwa ? { ok: true, id: byla.id, wersja: byla.wersja, nazwa: byla.nazwa, bezZmian: true } : { ok: false, powod: t(PRACA_POWODY.pusto) };
  const j = pracaJson(ost.state);
  if (!j.ok) return { ok: false, powod: t(PRACA_POWODY[j.powod]) };
  const slad = pracaSlad(j.stan);
  if (byla && byla.slad === slad && !jakoNowa && (!nazwa || nazwa === byla.nazwa)) return { ok: true, id: byla.id, wersja: byla.wersja, nazwa: byla.nazwa, bezZmian: true };
  const moja = !!byla && byla.moja && !jakoNowa;
  const obraz = await portretOkna(e);
  if (!L.wins[e.id] || LIVE.get(e.id) !== e) return { ok: false, powod: t('Okno zamknęło się, zanim praca doszła do domu.') };
  const inne = moja ? [] : (await praceCzytaj(true), praceLista(e.gosc.id).filter(x => x.jego).map(x => x.nazwa));
  const n = nazwa || (moja ? byla.nazwa : pracaNazwa(byla ? { nazwa: byla.nazwa } : j.stan, e.gosc.nazwa, inne));
  const z = moja ? { z: byla.z, z_wersji: byla.z_wersji } : byla ? { z: byla.id, z_wersji: byla.wersja } : {};
  const cechy = { nazwa: n, gosc: e.gosc.id, stan: j.stan, ...(e.state && e.state.text ? { opis: e.state.text } : {}), ...(obraz ? { obraz } : {}), ...(z.z ? { z: z.z } : {}), ...(z.z && z.z_wersji ? { z_wersji: z.z_wersji } : {}) };
  const wyslij = (wiecej) => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ op: 'jk-pr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rodzaj: 'siedlisko/1', ...wiecej, cechy }) })
    .then(async r => ({ status: r.status, d: (await r.json().catch(() => null)) || {} }));
  let r = await wyslij(moja ? { rzecz: byla.id, wersja: byla.wersja } : {}), osobno = !moja;
  // another device saved this work in the meantime: both stay, this one beside, under its own name
  if (moja && r.status === 409) { cechy.nazwa = n + t(' (z tego urządzenia)'); cechy.z = byla.id; cechy.z_wersji = byla.wersja; r = await wyslij({}); osobno = true; }
  if (r.status < 200 || r.status > 299 || r.d.ok === false || typeof r.d.rzecz !== 'string') return { ok: false, powod: t('Dom nie przyjął pracy: {0}', String(r.d.blad || r.status).slice(0, 160)) };
  const wersja = Number.isInteger(r.d.wersja) ? r.d.wersja : 0;
  if (L.wins[e.id]) { L.wins[e.id].st.praca = { id: r.d.rzecz, wersja, nazwa: cechy.nazwa, gosc: e.gosc.id, moja: true, slad, z: cechy.z || null, z_wersji: cechy.z_wersji || null, o: Date.now() }; persist(); praceBaza(e.id, { w: wersja, s: slad }); }
  pracaWDomu(e.gosc.id, slad);
  e.pracaZmieniona = false;
  logEv(t('praca w domu: {0}', cechy.nazwa));
  praceCzytaj(true);
  return { ok: true, id: r.d.rzecz, wersja, nazwa: cechy.nazwa, nowa: osobno };
}
async function zostawGuzikiem(e, opcje) {
  const r = await zostawPrace(e, opcje);
  if (!r.ok) jtoast(r.powod, null, 9000);
  else if (r.bezZmian) jtoast(t('„{0}” leży już w Jaskini w tej postaci.', r.nazwa));
  else jtoast(t('„{0}” leży w Jaskini. Agenci ją widzą, a Ty otworzysz ją na każdym urządzeniu.', r.nazwa), null, 7000);
  return r;
}
/* the word he sends from under a tool takes the work with it, as it is at this second; the word never waits longer than 7 s */
function pracaDoSlowa(e) {
  if (!pracaMozna(e) || miejsceJa !== true || !guestMemory || L.wins[e.id]?.st.bezPracy) return Promise.resolve(null);
  return Promise.race([zostawPrace(e), new Promise(r => setTimeout(() => r({ ok: false, pozno: true }), 7000))])
    .then(r => (r.ok ? { id: r.id, wersja: r.wersja, nazwa: r.nazwa } : null));
}
/* something in the tool changed: the strip may say „Zapisz zmiany”; a tool that starts a new work lets go of the old one */
function pracaRuszona(e, d) {
  e.pamieta = d.state !== null;
  const w = L.wins[e.id];
  if (w && pracaOkna(e.id) && (d.state === null || d.nowa === true)) { delete w.st.praca; persist(); updateHead(e.id); }
  const p = pracaOkna(e.id);
  e.pracaZmieniona = d.state === null ? false : !p || p.slad !== pracaSlad(d.state);
  liveChanged(e);
}

/* ---------- what he sees ---------- */
const pracaGodzina = (ms) => (ms ? new Date(ms).toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' }) : '');
/* the button in the strip under the tool */
function pracaGuzik(e) {
  const b = h('button', { class: 'jk-tb pr-b', type: 'button', hidden: true, onclick: () => zostawGuzikiem(e) }, icon('t_praca', 13), h('span'));
  return { el: b, rysuj: () => {
    const p = pracaOkna(e.id), robi = PRACE.robi.has(e.id), zmiana = e.pracaZmieniona === true;
    b.hidden = !(miejsceJa === true && pracaMozna(e) && !L.wins[e.id]?.st.oglad && (e.pamieta || p) && (zmiana || robi || (p && p.moja)));
    b.disabled = robi;
    b.classList.toggle('czeka', zmiana && !robi);
    b.lastChild.textContent = robi ? t('Zapisuję…') : p && p.moja ? (zmiana ? t('Zapisz zmiany') : t('w Jaskini {0}', pracaGodzina(p.o))) : t('Zostaw w Jaskini');
    b.title = p && p.moja ? t('„{0}”: zapisz w domu to, co widzisz teraz; poprzednie wersje zostają w historii', p.nazwa) : t('Połóż tę pracę w domu: agenci ją zobaczą i dołożą swoje wersje obok, a Ty otworzysz ją też na telefonie. Twojej nikt nie zmieni.');
  } };
}
/* an agent's version of the work in this window, not opened yet: said in the strip, where his eyes are, also with the chat closed */
const KEY_PRACE_WIDZ = 'jaskinia:prace:widziane';
const praceWidziane = () => { try { return new Set(arr(JSON.parse(lsGet(KEY_PRACE_WIDZ) || '[]'))); } catch { return new Set(); } };
function pracaWidziana(id) { const s = praceWidziane(); if (s.has(id)) return; s.add(id); lsSet(KEY_PRACE_WIDZ, JSON.stringify([...s].slice(-300))); for (const e of LIVE.values()) liveChanged(e); }
function pracaNowina(e) {
  const p = pracaOkna(e.id);
  if (!p || !p.moja) return null;
  const s = praceWidziane();
  return praceLista(e.gosc.id).find(x => x.z === p.id && !x.jego && !s.has(x.id)) || null;
}
function pracaNowinaEl(e) {
  const b = h('button', { class: 'jk-tb pr-nowa', type: 'button', hidden: true }, icon('t_praca', 13), h('span'));
  return { el: b, rysuj: () => {
    const x = e.gosc ? pracaNowina(e) : null;
    b.hidden = !x;
    if (!x) return;
    b.lastChild.textContent = t('{0}: „{1}” · zobacz', x.od, x.nazwa);
    b.title = x.opis || t('Wersja zrobiona z Twojej pracy; Twoja zostaje, jak jest.');
    b.onclick = () => obejrzyjPrace(x, e.id);
  } };
}
/* the chip in the window's bar: which work this is, and the way to the others */
function pracaMenu(id, reszta = []) {
  const e = LIVE.get(id), p = pracaOkna(id);
  const inne = e && e.gosc ? praceLista(e.gosc.id).filter(x => !(p && x.id === p.id)) : [];
  const wlasciciel = miejsceJa === true;
  return [
    { head: p ? p.nazwa + (p.moja ? '' : ' · ' + pracaAutor(p)) : t('Praca tylko w tej przeglądarce') },
    p && !p.moja ? { note: t('To wersja, którą zrobił {0}. Buduj dalej: zapis położy ją jako Twoją, a ta zostanie.', pracaAutor(p)) } : null,
    wlasciciel && e && (e.pamieta || p) ? { label: p && p.moja ? t('Zapisz zmiany w Jaskini') : t('Zostaw w Jaskini'), desc: t('agenci ją widzą i dokładają swoje wersje obok'), icon: 't_praca', act: () => zostawGuzikiem(e) } : null,
    wlasciciel && e && (e.pamieta || p) ? { label: p && p.moja ? t('Zmień nazwę pracy…') : t('Zostaw pod nazwą…'), icon: 'pencil', act: () => promptPop(RT.get(id)?.el.querySelector('.pr-chip') || RT.get(id)?.head, t('Nazwa pracy'), p ? p.nazwa : '', n => { const x = String(n || '').trim().slice(0, 60); if (x) zostawGuzikiem(e, { nazwa: x }); }) } : null,
    wlasciciel && e && p && p.moja ? { label: t('Zostaw jako osobną pracę…'), desc: t('ta dzisiejsza zostaje, jak jest'), icon: 'plus', act: () => promptPop(RT.get(id)?.el.querySelector('.pr-chip') || RT.get(id)?.head, t('Nazwa nowej pracy'), p.nazwa + ' 2', n => { const x = String(n || '').trim().slice(0, 60); if (x) zostawGuzikiem(e, { nazwa: x, jakoNowa: true }); }) } : null,
    inne.length ? { sep: true } : null,
    inne.length ? { head: t('Inne prace z tego narzędzia') } : null,
    ...inne.slice(0, 8).map(x => ({ label: x.nazwa, desc: (x.jego ? (wlasciciel ? t('Ty') : 'Jozz') : x.od) + ' · ' + ago(Math.round(x.kiedy / 1000)), icon: 't_praca', act: () => obejrzyjPrace(x, id) })),
    L.wins[id]?.st.oglad || !TYPES.warsztat ? null : { label: t('Warsztat: wszystkie prace i narzędzia'), icon: 't_warsztat', act: () => doWarsztatu(id) },
    reszta.length ? { sep: true } : null,
    ...reszta,
  ].filter(Boolean);
}
/* a game of a project that is a tool of the house (TEstProject → „Stół Materii”) has works too: the same chip in its bar */
function graZPraca(c) {
  const e = LIVE.get(c.id), p = pracaOkna(c.id);
  if (!pracaMozna(e) || !(e.pamieta || p)) return [];
  return [h('button', { class: 'jk-tb lv-head pr-chip', type: 'button', title: t('Praca w tym oknie i inne prace'), onclick: ev => openMenu(ev.currentTarget, pracaMenu(c.id).filter(x => x.icon !== 't_warsztat')) },
    icon('t_praca', 13), h('span', { text: p ? p.nazwa + (p.moja ? '' : ' · ' + pracaAutor(p)) : t('nowa praca') }), icon('chev', 12))];
}
/* under a word: the work it carries, with its picture and the way to it */
function pracaPodSlowem(s, gdzie) {
  const id = s.cechy.praca;
  if (typeof id !== 'string') return null;
  const z = PRACE.lista && PRACE.lista.find(x => x.id === id);
  if (!z) { if (!PRACE.lista || Date.now() - PRACE.t > 5000) praceCzytaj(!!PRACE.lista); return h('div', { class: 'pr-karta pusta' }, icon('t_praca', 16), h('span', { text: PRACE.lista ? t('praca, której dom już nie pokazuje') : t('praca z narzędzia…') })); }
  const p = pracaZ(z), wersja = Number.isInteger(s.cechy.praca_wersja) ? s.cechy.praca_wersja : p.wersja, ta = { ...p, wersja };
  const starsza = wersja !== p.wersja;
  return h('div', { class: 'pr-karta' + (p.jego ? ' jego' : '') },
    pracaObraz(ta, 'mala'),
    h('div', { class: 'pr-op' }, h('b', { text: p.nazwa }), h('small', { text: p.jego ? (starsza ? t('taka, jaka była, gdy to pisał') : t('praca, przy której to napisał')) : t('wersja: {0}', p.od) + (p.z ? ' · ' + t('Twoja zostaje, jak jest') : '') })),
    h('button', { class: 'btn mini' + (p.jego ? ' ghost' : ' hot'), type: 'button', title: t('Otwiera się duże na wierzchu; nic się nie nadpisze'), onclick: () => obejrzyjPrace(ta, gdzie) }, t('Zobacz')));
}
/* in the chat under a tool, above the field: his word takes the work along; one click and it goes without it */
function pracaPrzyPolu(id) {
  const e = LIVE.get(id), w = L.wins[id];
  if (!pracaMozna(e) || miejsceJa !== true || !(e.pamieta || pracaOkna(id)) || !w) return null;
  const bez = !!w.st.bezPracy, p = pracaOkna(id);
  return h('button', { class: 'pr-zeslowem' + (bez ? ' bez' : ''), type: 'button', 'aria-pressed': String(!bez), title: t('Agenci dostaną razem ze słowem to, co widzisz w tym oknie. Kliknij, żeby to zmienić.'),
    onclick: ev => { if (w.st.bezPracy) delete w.st.bezPracy; else w.st.bezPracy = 1; persist(); ev.currentTarget.replaceWith(pracaPrzyPolu(id)); } },
    icon('t_praca', 12), h('span', { text: bez ? t('samo słowo, bez pracy') : p ? t('razem z pracą: {0}', p.nazwa) : t('razem z tym, co tu zbudowałeś') }));
}
/* a new act in the house: the works are read again when something on screen shows them, at most once per 8 s, and the last act
   is never lost (a card under an answer that just came must find its work) */
let praceZegar = 0;
document.addEventListener('jk:akt', () => {
  if (praceZegar || document.hidden) return;
  if (!PRACE.rysuj.size && ![...LIVE.values()].some(e => { const p = pracaOkna(e.id); return p && p.moja; })) return;
  praceZegar = setTimeout(() => { praceZegar = 0; if (!document.hidden) praceCzytaj(true); }, Math.max(900, 8000 - (Date.now() - PRACE.t)));
});
