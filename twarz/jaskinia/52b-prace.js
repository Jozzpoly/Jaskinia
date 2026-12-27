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
const PRACE_SPIS = '/api/srodowisko/spis?rodzaj=siedlisko/1&ile=200&pola=id,wersja,utworzyl,utworzono,zmienil,zmieniono,cechy.nazwa,cechy.gosc,cechy.format,cechy.opis,cechy.od,cechy.z,cechy.z_wersji,uzywa';
const PRACE_SWIEZE = 60e3, PRACA_WPROST = 65536, PRACA_OBRAZ = 46000;
/* the most one file or one version of a work may weigh in the house (worker/pliki.mjs, NAJWIEKSZY_PLIK; worker/pliki.test.mjs keeps the two the same) */
const DOM_PLIK = 5000000;
const PRACE = { lista: null, t: 0, padlo: 0, wait: null, pelne: new Map(), rysuj: new Set(), robi: new Map(), portrety: new Map() };

/* <prace> (worker/prace-twarz.test.mjs runs this part by itself) */
/* the view, the panel and the tool in hand are not the work: moving the camera over an agent's map makes no new version */
const PRACA_WIDOK = new Set(['widok', 'panel', 'ui', 'narz', 'narzedzie', 'rozm', 'wybrany', 'v']);
function pracaSlad(stan) {
  const tresc = stan && typeof stan === 'object' && !Array.isArray(stan) ? Object.fromEntries(Object.entries(stan).filter(([k]) => !PRACA_WIDOK.has(k))) : stan;
  const poKolei = (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1))) : v); // the order of keys is not a change (Muse, 16 Dec)
  const s = JSON.stringify(tresc, poKolei) || '';
  let a = 0xdeadbeef, b = 0x41c6ce57; // cyrb53: a mark for „is it the same work”, not a security seal
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36) + '.' + s.length.toString(36);
}
/* What can lie in the house as it is: plain JSON up to 64 KB, the same after the way there and back. Files (Blobs of the GIF Maker)
   cannot, nor can a value JSON would quietly turn into another (NaN and Infinity become null, a hole in a list too), nor a loop; a
   part used twice can, it is only written twice (second line of Muse, 16 Dec). */
function pracaJson(stan) {
  if (stan === null || typeof stan !== 'object') return { ok: false, powod: 'pusto' };
  const stos = [[stan, false]], naDrodze = new Set();
  let ile = 0;
  while (stos.length) {
    const [x, wyjscie] = stos.pop();
    if (wyjscie) { naDrodze.delete(x); continue; }
    if (x === null || typeof x !== 'object') { if (typeof x === 'bigint' || typeof x === 'function' || typeof x === 'symbol' || (typeof x === 'number' && !Number.isFinite(x))) return { ok: false, powod: 'ksztalt' }; continue; }
    if (naDrodze.has(x)) return { ok: false, powod: 'ksztalt' };
    const p = Object.getPrototypeOf(x), lista = Array.isArray(x);
    if (!lista && p !== Object.prototype && p !== null) return { ok: false, powod: (typeof Blob === 'function' && x instanceof Blob) || (typeof FileList === 'function' && x instanceof FileList) ? 'pliki' : 'binarne' };
    if (++ile > 200000) return { ok: false, powod: 'duza' };
    naDrodze.add(x); stos.push([x, true]);
    if (lista) for (let i = 0; i < x.length; i++) { if (x[i] === undefined) return { ok: false, powod: 'ksztalt' }; stos.push([x[i], false]); }
    else for (const v of Object.values(x)) stos.push([v, false]); // a field left undefined is a field that is not there
  }
  let s; try { s = JSON.stringify(stan); } catch { return { ok: false, powod: 'ksztalt' }; }
  const bajtow = new TextEncoder().encode(s).length;
  return bajtow > DOM_PLIK ? { ok: false, powod: 'duza', bajtow } : { ok: true, stan: JSON.parse(s), bajtow };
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
/* Whose content a window shows when it opens. `tu`: what this browser keeps for this very window ({ slad, znak }); `p`: the work
   the layout names. znak = { id, w, s }: the version of a work in the house that this content grew from, kept in one record with
   the content (pamiec-okna.mjs). The layout rides between his devices and tabs on its own, so what it says about a version tells
   what exists, never what stands on this screen. A save goes against the znak, and the house answers 409 when somebody was faster. */
function pracaSkad(tu, p) {
  const z = tu && tu.znak && typeof tu.znak === 'object' && /^[0-9a-z]{26}$/.test(tu.znak.id || '') && Number.isInteger(tu.znak.w) ? tu.znak : null;
  if (!p) return { co: 'tu', baza: z };
  if (!tu) return { co: 'dom' };
  if (p.slad && tu.slad === p.slad) return { co: 'tu', baza: { id: p.id, w: p.wersja, s: p.slad } };
  if (!z) return { co: 'tu', baza: null, osobna: true }; // built here before the layout gave this window a work from elsewhere
  if (z.id === p.id && z.w >= p.wersja) return { co: 'tu', baza: z };
  if (tu.slad === z.s) return { co: 'dom' }; // nothing unsaved here: the newer version, or the other work, may come
  return z.id === p.id ? { co: 'tu', baza: z, nowsza: true } : { co: 'tu', baza: z, inna: true };
}
/* </prace> */

/* a tool of the house with a thing of its own there; a project's game pinned straight to a code has none (Neon, guestForUrl) */
const pracaMozna = (e) => !!(e && e.gosc && !e.gosc.tylkoLokalne && GOSC_ID.test(e.gosc.id));
/* a window of any tab, not only the one on the screen: a tool lives on while he looks at another tab */
const oknoStan = (id) => L.wins[id] || store.spaces.map(sp => sp.L.wins[id]).find(Boolean) || null;
const pracaOkna = (id) => { const w = oknoStan(id), e = LIVE.get(id); return w && w.st && e && e.gosc ? pracaSt(w.st.praca, e.gosc.id) : null; };
const pracaAutor = (p) => p.moja ? t('Ty') : p.od || t('agent');
function pracaZ(r) {
  const c = r && r.cechy;
  if (!r || typeof r.id !== 'string' || !c || typeof c.gosc !== 'string') return null;
  // a signature (od) is what an agent says about itself, so it never reads as the owner or as „Ty”; names lose signs that turn writing round
  const czysto = (x, n) => lstr(typeof x === 'string' ? x.replace(/[\p{Cc}\p{Cf}]/gu, '') : '', n), od = czysto(c.od, 40);
  const udaje = /^(?:ty|you|jozz.*|w[lł]a[sś]ciciel|owner)$/i.test(od.trim()), a = rzAutor({ cechy: { od: udaje ? '' : od }, utworzyl: r.utworzyl });
  return { id: r.id, wersja: r.wersja, nazwa: czysto(c.nazwa, 80) || t('bez nazwy'), gosc: c.gosc, format: lstr(c.format, 60) || null, opis: czysto(c.opis, 240), od: a.imie, jego: !!a.ja, z: c.z || null, uzywa: arr(r.uzywa).filter(x => GOSC_ID.test(x)), kiedy: Date.parse(r.zmieniono || r.utworzono) || 0 };
}
const praceRysuj = () => { for (const f of PRACE.rysuj) { try { f(); } catch (err) { console.error(err); } } };
/* the works of the house, without their content (that one is read when somebody opens it) */
function praceCzytaj(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  if (PRACE.wait) return PRACE.wait;
  if (!force && PRACE.lista && Date.now() - PRACE.t < PRACE_SWIEZE) return Promise.resolve(PRACE.lista);
  // a house that answers with an error is left alone for a while: a window asking for the list at every redraw asked it 1970 times
  // in five seconds (attack, 16 Dec), just when the shared daily pool had run out
  if (PRACE.padlo && Date.now() - PRACE.padlo < (force ? 4e3 : 30e3)) return Promise.resolve(PRACE.lista);
  if (typeof rzUczestnicy === 'function') rzUczestnicy(); // whose work it is: the owner's or an agent's
  const spis = (wiecej) => fetch(new URL(PRACE_SPIS + wiecej, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
    .then(r => (r.ok ? r.json() : null)).then(d => (d && Array.isArray(d.rzeczy) ? d : null));
  PRACE.wait = spis('').then(async d => {
    if (!d) { PRACE.padlo = Date.now(); return PRACE.lista; }
    // more works in the house than one list holds: his own come for sure, whatever the others put there
    const ja = d.razem > d.rzeczy.length && RZ.ucz ? [...RZ.ucz].find(([, rola]) => rola === 'wlasciciel') : null;
    const jego = ja ? await spis('&autor=' + encodeURIComponent(ja[0])).catch(() => null) : null;
    PRACE.lista = jego ? [...d.rzeczy, ...jego.rzeczy.filter(x => !d.rzeczy.some(y => y.id === x.id))] : d.rzeczy; PRACE.t = Date.now(); PRACE.padlo = 0;
    return PRACE.lista;
  }).catch(() => { PRACE.padlo = Date.now(); return PRACE.lista; })
    .finally(() => { PRACE.wait = null; praceRysuj(); for (const e of LIVE.values()) if (e.gosc) { updateHead(e.id); liveChanged(e); } });
  return PRACE.wait;
}
const praceLista = (gosc) => (PRACE.lista || []).map(pracaZ).filter(p => p && (!gosc || p.gosc === gosc)).sort((a, b) => b.kiedy - a.kiedy);
/* a work > 64 KB keeps its JSON in bajty/1 (cecha stan_zapis); read it transparently so every caller sees cechy.stan */
async function pracaCechyZStanem(id, c) {
  if (!c || typeof c !== 'object') return null;
  if (c.stan && typeof c.stan === 'object') return c;
  const adres = typeof c.stan_zapis === 'string'
    ? '/api/srodowisko/bajty?rzecz=' + encodeURIComponent(id) + '&odcisk=' + encodeURIComponent(c.stan_zapis)
    : typeof c.plik === 'string'
      ? '/api/srodowisko/bajty?rzecz=' + encodeURIComponent(c.plik)
      : null;
  if (!adres) return c;
  const r = await fetch(new URL(adres, location.href).href, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(60000) }); // five megabytes on a slow line take their time
  if (!r.ok) return null;
  const stan = await r.json().catch(() => null);
  return stan && typeof stan === 'object' ? { ...c, stan } : null;
}
/* one work with its content, at a version: kept for the page, because a version never changes */
function pracaPelna(id, wersja) {
  const k = id + '/' + (wersja || '');
  if (!wersja) PRACE.pelne.delete(k); // „the newest” is asked each time
  if (PRACE.pelne.has(k)) return PRACE.pelne.get(k);
  const get = (u) => fetch(new URL(u, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(r => (r.ok ? r.json() : null));
  const p = get('/api/srodowisko/rzecz?historia=1&id=' + encodeURIComponent(id)).then(async d => {
    const r = d && d.rzecz;
    if (!r) return null;
    if (!wersja || r.wersja === wersja) {
      const cechy = await pracaCechyZStanem(id, r.cechy);
      return cechy ? { ...r, cechy } : null;
    }
    const w = await get('/api/srodowisko/wersja?id=' + encodeURIComponent(id) + '&akt=' + wersja);
    if (!w || !w.wersja || !w.wersja.cechy) return null; // no version, no picture of another one under its number
    const cechy = await pracaCechyZStanem(id, w.wersja.cechy);
    return cechy ? { ...r, cechy, wersja } : null;
  }).catch(() => null);
  p.then(r => { if (!r) PRACE.pelne.delete(k); });
  PRACE.pelne.set(k, p);
  return p;
}
/* the features of one former version, without the thing around it: a version never changes, so it is asked for once */
const PRACE_WERSJE = new Map();
function pracaWersja(id, wersja) {
  const k = id + '/' + wersja;
  if (!PRACE_WERSJE.has(k)) {
    const p = fetch(new URL('/api/srodowisko/wersja?id=' + encodeURIComponent(id) + '&akt=' + wersja, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
      .then(r => (r.ok ? r.json() : null))
      .then(d => (d && d.wersja && d.wersja.cechy ? pracaCechyZStanem(id, d.wersja.cechy) : null)).catch(() => null);
    p.then(c => { if (!c) PRACE_WERSJE.delete(k); }); PRACE_WERSJE.set(k, p); if (PRACE_WERSJE.size > 80) PRACE_WERSJE.delete(PRACE_WERSJE.keys().next().value);
  }
  return PRACE_WERSJE.get(k);
}
const pracaObrazOk = (o) => typeof o === 'string' && o.length <= 48000 && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(o);
/* What stands where there is no picture (24 Dec 2026, Opus czatu). A list or a set of sliders has nothing to photograph, a game at its own address gives no picture,
   and a drawing takes its time; an empty grey box with a small sign said „it did not load”, on 9 tiles of 22 for good. So the sign of the thing fills the box: the
   still of the game it comes from, the rings of its project (a ring for each day of work), or the tool's own sign. A picture that comes later takes its place */
const projektZAdresu = u => { const m = /^https:\/\/[\w-]+\.github\.io\/([\w.-]+)\//.exec(String(u || '')); return (m && Object.hasOwn(R, m[1]) && R[m[1]]) || null; };
function obrazZnak(ikona, adres, duzy) {
  const r = projektZAdresu(adres), kadr = r && B.obrazGry(r);
  if (kadr) return h('img', { src: kadr.src, alt: '', decoding: 'async' }); // the game has been filmed (twarz/app.js, OBRAZ_GRY): „Do zagrania” showed it, and here the same car stood as rings
  return r ? h('span', { class: 'pr-znak proj' }, sigil(r, duzy ? 300 : 96)) : h('span', { class: 'pr-znak' }, icon(ikona, duzy ? 92 : 30));
}
function pracaObraz(p, cls) {
  const box = h('span', { class: 'pr-ob ' + (cls || ''), 'aria-hidden': 'true' }, obrazZnak('t_praca', (guestNow(p.gosc) || {}).url, cls === 'duza'));
  const daj = o => { if (pracaObrazOk(o)) fill(box, h('img', { src: o, alt: '', decoding: 'async' })); };
  pracaPelna(p.id, p.wersja).then(r => { if (!r || !r.cechy) return; if (pracaObrazOk(r.cechy.obraz)) daj(r.cechy.obraz); else if (r.cechy.stan) pracaNarysuj(p, r.cechy.stan).then(daj); });
  return box;
}
/* An agent rarely brings a picture, and a version without one is a pig in a poke. So the tool draws it here: it runs for two
   seconds out of sight, gets the work, gives its picture and goes. Three at a time, once per version, kept in this browser. */
const KEY_PRACE_OBRAZY = 'jaskinia:prace:obrazy'; // „2:” in a key below: drawn since 26 Dec 2026, when a 3D scene stopped answering with a black rectangle; the older ones are drawn once more
const MALARZY = 3, malarzeCzeka = [];
let malarzeMaluja = 0;
function doMalarza(f) {
  return new Promise(res => {
    malarzeCzeka.push(() => Promise.resolve().then(f).catch(() => null).then(res));
    const dalej = () => { while (malarzeMaluja < MALARZY && malarzeCzeka.length) { malarzeMaluja++; malarzeCzeka.shift()().finally(() => { malarzeMaluja--; dalej(); }); } };
    dalej();
  });
}
const maluje = new Map(); // what is being drawn now, or could not be drawn in this page: never asked twice
function pracaNarysuj(p, stan) {
  const k = '2:' + p.id + '/' + p.wersja, zapas = () => { try { return arr(JSON.parse(lsGet(KEY_PRACE_OBRAZY) || '[]')).filter(x => x && typeof x.k === 'string' && pracaObrazOk(x.o)); } catch { return []; } };
  const mam = zapas().find(x => x.k === k);
  if (mam) return Promise.resolve(mam.o);
  if (maluje.has(k)) return maluje.get(k);
  if (document.hidden) return Promise.resolve(null);
  // a tool that did not manage to load while two others were loading gets one more try, at the end of the queue
  const w = doMalarza(() => pracaNarysujRaz(p, stan)).then(o => (o === undefined ? doMalarza(() => pracaNarysujRaz(p, stan)) : o)).then(o => { if (o) lsSet(KEY_PRACE_OBRAZY, JSON.stringify([{ k, o }, ...zapas().filter(x => x.k !== k)].slice(0, 32))); return o; });
  maluje.set(k, w);
  return w;
}
async function pracaNarysujRaz(p, stan) { // a picture; null: the tool has none to give; undefined: it did not answer in time
  await readGuests();
  const g = guestNow(p.gosc);
  if (!g || !guestPath(g.url)) return null; // a game at its own address does not know the question, and a whole 3D scene would load for nothing
  const frame = liveFrame(g.url, g.tytul, goscSt(g)), kadr = h('div', { class: 'pr-malarz', 'aria-hidden': 'true', inert: '' }, frame);
  frame.tabIndex = -1;
  const mow = m => { try { frame.contentWindow?.postMessage({ jaskinia: 1, ...m }, '*'); } catch { /* gone */ } };
  let odbior, koniec; const obraz = new Promise(res => { odbior = res; }), dosc = new Promise(res => { koniec = res; });
  const slucham = ev => {
    const d = ev.data;
    if (ev.source !== frame.contentWindow || !d || d.jaskinia !== 1) return;
    if (d.type === 'portret') odbior(d.blob || null);
    else if (d.type === 'praca' && d.id !== undefined) mow({ type: 'result', id: d.id, ok: true, data: d.co === 'otworz' || d.co === 'stan' ? { klucz: 'p-malarz', nazwa: p.nazwa, stan: stan || d.poczatek || {}, opis: d.opis || {}, w: 1, laczy: [], krokow: 0, cofnietych: 0 } // a tool with a living work asks for it instead of being given one
      : d.co === 'zmien' ? { w: (d.w || 1) + 1, krokow: 0, cofnietych: 0 } : d.co === 'silnik' ? false : null }); // it lives here for two seconds and nothing it does goes anywhere
    else if (d.id !== undefined) mow({ type: 'result', id: d.id, ok: false, error: t('to okno tylko maluje obraz') });
  };
  addEventListener('message', slucham);
  frame.addEventListener('load', () => {
    mow({ type: 'hi', v: 2, umowy: ['okno/2'], umie: ['remember'] }); mow(krojeDlaOkna()); mow({ ...guestLook(), ruch: 0 }); if (stan) mow({ type: 'restore', state: stan, at: null });
    setTimeout(() => mow({ type: 'portret?' }), 1300); setTimeout(() => koniec(undefined), 6000);
  });
  document.body.append(kadr); // out of sight, but on the screen: a browser stops drawing frames that are off it
  setTimeout(() => koniec(undefined), 14000); // six seconds from the moment it has loaded, not from the moment it was asked to: with three at once on a slow computer the island never made it
  try { const b = await Promise.race([obraz, dosc]); return b === undefined ? undefined : await malyObraz(b); }
  finally { removeEventListener('message', slucham); kadr.remove(); }
}

/* ---------- looking at a work ----------
   Like a picture in a messenger (hand, 16 Dec: „beside” split his full screen into two windows of 500 px): the work opens big,
   on top of everything, running in its own tool, so he can turn it and walk around it. From there one of three: „Buduj dalej
   na tej” (it takes the place of his window, whose own work goes to the house first), „Obok mojej” (two halves of the screen)
   or back. Looking writes nothing and leaves nothing behind: no window, no undo step. On the phone it is simply a window. */
async function obejrzyjPrace(p, zOkna, narzedzie = null, razem = false) { // narzedzie: another tool that reads the same scene; razem: he was invited, so he comes to build, not to look
  await readGuests();
  const g = (narzedzie && guestNow(narzedzie)) || guestNow(p.gosc);
  if (!g) { jtoast(t('Nie otworzę „{0}”: narzędzia, w którym powstała, nie ma już w Miejscu.', p.nazwa)); return null; }
  pracaWidziana(p.id);
  const jest = allIds().find(id => { const x = pracaOkna(id); return x && x.id === p.id && x.wersja === p.wersja && !LIVE.get(id)?.pracaZmieniona && (!narzedzie || LIVE.get(id)?.gosc?.id === g?.id); });
  if (jest) { if (phone) phoneSwitch(jest); else if (L.max && L.max !== jest) toggleMax(jest); focusWin(jest); RT.get(jest)?.el.classList.add('flash'); setTimeout(() => RT.get(jest)?.el.classList.remove('flash'), 700); return jest; }
  const st = { url: g.url, title: g.tytul, gosc: goscSt(g), praca: { id: p.id, wersja: p.wersja, nazwa: p.nazwa, gosc: p.gosc, moja: !!p.jego && miejsceJa === true, od: p.jego ? (miejsceJa === true ? null : 'Jozz') : p.od } };
  logEv(t('praca otwarta: {0}', p.nazwa));
  if (phone) return openWinOfType('przyrzad', { fresh: true, st });
  // a second version opened while he looks at the first: the way back still leads to his own window
  const skad = zOkna && L.wins[zOkna]?.st?.oglad ? L.wins[zOkna].st.oglad.z : zOkna;
  if (L.max && L.wins[L.max]?.st?.oglad) koniecOgladania(L.max);
  const id = newWinId(), z = skad && L.wins[skad] ? skad : null;
  if (razem) { L.wins[id] = { type: 'przyrzad', z: 1, pin: null, st }; L.floats.push({ id, x: 0.08, y: 0.04, w: 0.84, h: 0.9, anchor: null }); L.max = null; L.lens = false; afterChange(); focusWin(id); return id; }
  st.oglad = { z, max: z ? L.max === z : false };
  L.wins[id] = { type: 'przyrzad', z: 1, pin: null, st };
  L.floats.push({ id, x: 0.14, y: 0.1, w: 0.72, h: 0.8, anchor: null });
  L.max = id; L.lens = true;
  afterChange(); focusWin(id);
  return id;
}
/* leaving: the looked-at window goes, his stands as it stood (toggleMax and the cross come here, 50-shell.js) */
function koniecOgladania(id, klawisz = false) {
  const w = L.wins[id], o = w && w.st.oglad, e = LIVE.get(id);
  if (!o) return;
  if (klawisz && e && e.mowila && e.pracaZmieniona) { // Esc in a tool means many things; what he built here goes only by a button that says so
    jtoast(t('Zbudowałeś tu coś na cudzej wersji. Wybierz pod spodem: buduj dalej na tej albo wróć.'), null, 6000);
    const b = RT.get(id)?.el.querySelector('.pr-oglad .btn.hot'); if (b) { b.focus(); b.classList.remove('blysk'); void b.offsetWidth; b.classList.add('blysk'); }
    return;
  }
  const zmienil = !!(e && e.pracaZmieniona), f = L.floats.find(x => x.id === id); wszedlGlebiej();
  L.floats = L.floats.filter(x => x.id !== id); delete L.wins[id];
  const z = o.z && L.wins[o.z] ? o.z : null;
  L.lens = false; L.max = z && o.max ? z : null; L.focus = z;
  afterChange();
  if (zmienil) jtoast(t('Zamknięte: „{0}”. To, co tam zmieniłeś, leży w Warsztacie, na półce „Tylko w tej przeglądarce”.', w.st.praca ? w.st.praca.nazwa : ''), { label: t('Wróć do tego'), act: () => { L.wins[id] = w; L.floats.push(f); L.max = id; L.lens = true; afterChange(); focusWin(id); } }, 9000);
}
const podmienLisc = (n, stary, nowy) => (!n ? n : n.t === 'w' ? (n.id === stary ? { ...n, id: nowy } : n) : { ...n, a: podmienLisc(n.a, stary, nowy), b: podmienLisc(n.b, stary, nowy) });
/* „Buduj dalej na tej”: the version he looks at takes the place of his window; nothing reloads, Ctrl+Z gives his window back */
const dalejTrwa = new Set(); // a double click is one wish
async function dalejNaTej(id) {
  if (dalejTrwa.has(id)) return;
  dalejTrwa.add(id);
  try { await dalejRaz(id); } finally { dalejTrwa.delete(id); }
}
async function dalejRaz(id) {
  const w = L.wins[id], o = w && w.st.oglad, z = o && o.z && L.wins[o.z] ? o.z : null, eZ = z ? LIVE.get(z) : null;
  if (!o) return;
  if (eZ && miejsceJa === true && eZ.pamieta && (eZ.pracaZmieniona || !pracaOkna(z)?.moja)) {
    const r = await zostawPrace(eZ);
    if (!r.ok) { jtoast(t('Twoja praca nie doszła do domu ({0}), więc obie zostają obok siebie.', r.powod), null, 9000); obokMojej(id); return; }
  }
  if (!L.wins[id] || !L.wins[id].st.oglad || (z && !L.wins[z])) return; // he left, or the window went another way, while his work was on its way to the house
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
  dalejZDawnej(id);
  focusWin(id); if (LIVE.get(id)) liveChanged(LIVE.get(id));
}
/* An earlier version of his own work, taken to build on, becomes the next version of the same work, not a second one: it goes
   against the newest the house has. Kept in this browser at once, so a reload does not swap it for the newest. */
function dalejZDawnej(id) {
  const e = LIVE.get(id), p = pracaOkna(id);
  if (!e || !p || !p.moja || !e.baza) return;
  const n = pracaNajnowsza(p);
  if (n.wersja <= p.wersja) return;
  e.baza = { id: p.id, w: n.wersja, s: 'dawna' }; Object.assign(L.wins[id].st.praca, { wersja: n.wersja, slad: null }); persist();
  if (e.oddane && guestMemory) { guestMemory.zapisz(hostWindow(e), e.oddane).catch(() => {}); e.mowila = true; }
  e.pracaZmieniona = pracaCzyZmieniona(e);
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
    const zy = e.zywa && typeof ZYWE !== 'undefined' ? ZYWE.get(e.zywa) : null, zywo = !!(o && zy && zy.l && !zy.moge && miejsceJa !== true), k = (zywo ? 'zywo' : 'wersja') + (goscZLinku() ? '-link' : ''); // a guest on a living scene watches it as it goes; to build he takes a copy of his own
    box.hidden = !o;
    if (!o || (box.childElementCount && box.dataset.k === k)) return;
    box.dataset.k = k;
    if (zywo) { fill(box, h('button', { class: 'btn mini hot', type: 'button', title: t('Twoja kopia zostaje w tej przeglądarce, a ta wspólna, jak jest. Od tej chwili budujesz na swojej.'), onclick: () => zywaOsobno(e.id) }, t('Buduj na swojej kopii')), h('button', { class: 'btn mini ghost', type: 'button', onclick: () => koniecOgladania(e.id) }, goscZLinku() ? t('Wejdź głębiej') : t('Wróć'))); return; }
    const zPracy = !!(o.z && L.wins[o.z] && pracaOkna(o.z)) || !!(o.z && LIVE.get(o.z)?.gosc); // he came from his own work, not from the shelves
    fill(box, h('button', { class: 'btn mini hot', type: 'button', title: zPracy ? t('Ta wersja stanie w miejscu Twojego okna. Twoja praca zostaje w domu pod swoją nazwą.') : t('Otwiera się do pracy; tamta wersja zostaje, jak jest'), onclick: () => dalejNaTej(e.id) }, t('Buduj dalej na tej')),
      zPracy ? h('button', { class: 'btn mini ghost', type: 'button', title: t('Obie na pół ekranu'), onclick: () => obokMojej(e.id) }, t('Obok mojej')) : null,
      h('button', { class: 'btn mini ghost', type: 'button', onclick: () => koniecOgladania(e.id) }, zPracy ? t('Wróć do mojej') : goscZLinku() ? t('Wejdź głębiej') : t('Wróć')));
  } };
}
/* the newest version of his work known here: the layout names one, the list of the house may already know a later one. An agent's
   version stays the one he chose to build on */
function pracaNajnowsza(p, oglada) {
  const x = p.moja && !oglada ? praceLista(p.gosc).find(y => y.id === p.id) : null;
  return x && x.wersja > p.wersja ? { ...p, wersja: x.wersja, slad: null } : p;
}
/* what stands in the tool: what it said last, or, when it has not spoken since, what it was given from the house */
async function pracaTresc(e) {
  if (e.oddane && !e.mowila) return e.oddane;
  const ost = guestMemory ? await guestMemory.ostatni(hostWindow(e)) : null;
  return ost ? ost.state : null;
}
/* remembers the mark of a content, and whether it is one the house can take at all */
function pracaZnaj(e, stan) {
  const j = stan === null ? null : pracaJson(stan);
  e.pracaNieda = j && !j.ok ? j.powod : null;
  e.sladTeraz = !j ? null : j.ok ? pracaSlad(j.stan) : 'x' + Date.now().toString(36);
}
/* what the tool shows now against the version it grew from; without a base it is new, or not saved anywhere */
const pracaCzyZmieniona = (e) => { const p = pracaOkna(e.id); return !p || !e.baza || e.baza.id !== p.id || e.sladTeraz !== e.baza.s; };
/* the window lets go of the work from the house: what stands in it from now on is a new one. The work itself stays, as it was */
function odczepPrace(e) { const w = oknoStan(e.id); e.baza = null; if (w && w.st.praca) { delete w.st.praca; persist(); } if (RT.get(e.id)) updateHead(e.id); }
/* the host asks twice (gospodarz-okna.mjs, przypomnij): „najpierw”, before this browser's memory, and „potem”, when it has none */
async function pracaZDomu(e, kiedy) {
  const id = e.id, p = pracaOkna(id), oglada = !!oknoStan(id)?.st.oglad;
  if (!p) return null;
  if (kiedy === 'najpierw') {
    const ost = guestMemory ? await guestMemory.ostatni(hostWindow(e)).catch(() => null) : null;
    const s = pracaSkad(ost ? { slad: pracaSlad(ost.state), znak: ost.znak } : null, pracaNajnowsza(p, oglada));
    e.baza = s.co === 'tu' ? s.baza : (ost && ost.znak) || null; // when the house is silent, this browser's older copy comes, with its own origin
    if (s.osobna) {
      odczepPrace(e);
      jtoast(t('Na innym urządzeniu w tym oknie powstała „{0}”. Tu zostaje to, czego jeszcze nie zapisałeś.', p.nazwa), { label: t('Zobacz tamtą'), act: () => obejrzyjPrace({ ...p, jego: p.moja, kiedy: 0 }, id) }, 12000);
    } else if (s.nowsza) jtoast(t('W innym miejscu zapisałeś nowszą wersję „{0}”. Tu zostaje to, czego jeszcze nie zapisałeś.', p.nazwa), { label: t('Zobacz tamtą'), act: () => obejrzyjPrace({ ...p, jego: p.moja, kiedy: 0 }, id) }, 12000);
    if (s.co === 'tu') return null;
  }
  const r = await pracaPelna(p.id, p.moja && !oglada ? null : p.wersja), stan = r && r.cechy && r.cechy.stan, w = oknoStan(id), teraz = pracaOkna(id);
  if (!stan || !w || !teraz || teraz.id !== p.id) return null;
  const slad = pracaSlad(stan);
  Object.assign(w.st.praca, { wersja: r.wersja, slad }); persist();
  e.baza = { id: p.id, w: r.wersja, s: slad }; e.oddane = stan;
  return { state: stan, at: r.zmieniono || null, praca: { nazwa: p.nazwa, ...(p.moja ? {} : { od: pracaAutor(p) }) } }; // the tool may say whose it is
}
/* Nothing under the hand until the work stands there: a block put on the empty island a second too early would have gone to the
   house as the next version of his map. The word comes out only when it takes long (style pr-czeka). */
function zaslonaPracy(e) {
  const p = pracaOkna(e.id), box = e.frame.parentElement;
  if (!p || !box) return () => {};
  const el = h('div', { class: 'pr-czeka', role: 'status' }, h('span', { text: t('Wczytuję „{0}”…', p.nazwa) })), zdejmij = () => { clearTimeout(zegar); el.remove(); };
  const zegar = setTimeout(zdejmij, 24000); // the house has this long; a hand that moves later builds a new work (pracaRuszona)
  box.append(el);
  return zdejmij;
}
/* the tool got its content back (`dostal`: what it was given) */
async function pracaWrocila(e, dostal) {
  e.pamieta = true; pracaZnaj(e, dostal.state);
  if (!pracaOkna(e.id) && guestMemory) {
    // the last state of this tool, opened again from a menu: when it grew from a work in the house it is that work, not a new one
    const ost = await guestMemory.ostatni(hostWindow(e)).catch(() => null), z = pracaSkad(ost ? { slad: '', znak: ost.znak } : null, null).baza;
    if (z) {
      await praceCzytaj();
      const x = praceLista(e.gosc.id).find(y => y.id === z.id), w = oknoStan(e.id);
      if (x && w && !pracaOkna(e.id) && e.baza === null && LIVE.get(e.id) === e) { w.st.praca = { id: x.id, wersja: z.w, nazwa: x.nazwa, gosc: x.gosc, moja: x.jego && miejsceJa === true, od: x.jego ? (miejsceJa === true ? null : 'Jozz') : x.od, slad: z.s, z: x.z }; e.baza = z; persist(); }
    }
  }
  e.pracaZmieniona = pracaCzyZmieniona(e);
  liveChanged(e); if (RT.get(e.id)) updateHead(e.id);
}
/* the work did not come (the house is silent, or the tool spoke first): the tool shows its own beginning, so whatever he builds
   there must never be saved as his work */
function pracaNiePrzyszla(e) {
  const p = pracaOkna(e.id);
  e.baza = null;
  if (!p) return;
  e.pracaBrak = true; e.pracaZmieniona = false;
  jtoast(t('„{0}” nie wczytała się. Leży w Jaskini, jak była.', p.nazwa), { label: t('Spróbuj jeszcze raz'), act: () => restartLive(LIVE.get(e.id)) }, 12000);
  liveChanged(e);
}
/* The layout says something else than the tool shows: he saved a newer version on another device or in another tab, or took another
   work into this window there. A tool with nothing unsaved takes it; one with something unsaved keeps it and says so once. */
function pracaSprawdz(e) {
  const p0 = pracaOkna(e.id), b = e.baza;
  if (oknoStan(e.id)?.st.oglad) return; // what he only looks at stays the version he chose
  const p = p0 && pracaNajnowsza(p0);
  if (!p || !b || e.pracaCzeka || PRACE.robi.has(e.id) || (p.id === b.id && p.wersja === b.w)) return;
  const w = oknoStan(e.id), co = p.id + '/' + p.wersja;
  if (p.id === b.id && p.wersja < b.w) { Object.assign(w.st.praca, { wersja: b.w, slad: b.s }); persist(); return; } // an undone step of the layout is not an older work
  if (e.zapowiedziana === co) return;
  e.zapowiedziana = co;
  if (e.sladTeraz === b.s) { if (p.id === p0.id) w.st.praca.wersja = p.wersja; restartLive(e); return; }
  pracaPelna(p.id, p.wersja).then(r => {
    if (LIVE.get(e.id) !== e || e.baza !== b) return;
    const s = r && r.cechy && r.cechy.stan ? pracaSlad(r.cechy.stan) : null;
    if (s && s === e.sladTeraz) { // the save had arrived and the page went before the answer: this is that version
      e.baza = { id: p.id, w: r.wersja, s }; Object.assign(oknoStan(e.id).st.praca, { wersja: r.wersja, slad: s }); persist();
      guestMemory?.oznacz(hostWindow(e), e.baza).catch(() => {}); e.pracaZmieniona = false; liveChanged(e); return;
    }
    jtoast(t('W innym miejscu zapisałeś nowszą wersję „{0}”. Tu zostaje to, czego jeszcze nie zapisałeś.', p.nazwa), { label: t('Zobacz tamtą'), act: () => obejrzyjPrace({ ...p, jego: p.moja, kiedy: 0 }, e.id) }, 12000);
  });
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
  let bmp = null;
  try {
    bmp = await createImageBitmap(b);
    for (const [szer, q] of [[480, 0.78], [400, 0.66], [320, 0.5]]) {
      const k = Math.min(1, szer / bmp.width, (szer * 0.7) / bmp.height), cv = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const u = cv.toDataURL('image/webp', q);
      if (u.length <= PRACA_OBRAZ && pracaObrazOk(u)) return u;
    }
  } catch { /* no picture, the work goes without it */ } finally { bmp?.close?.(); }
  return null;
}
function portretZOkna(e, d) { PRACE.portrety.get(e.id)?.(d.blob || null); }
const KEY_PRACE_W_DRODZE = 'jaskinia:prace:w-drodze';
const PRACA_POWODY = { pusto: 'W tym oknie nie ma jeszcze nic do zostawienia.', pliki: 'Ta praca niesie pliki (obrazy), a dom przyjmuje na razie tylko prace bez plików. Zostaje w tej przeglądarce.', duza: 'Ta praca jest za duża dla domu (najwyżej 5 MB). Zostaje w tej przeglądarce.', binarne: 'To narzędzie trzyma pracę w postaci, której dom jeszcze nie przyjmuje (dane binarne zamiast zwykłego JSON-a). Zostaje w tej przeglądarce.', ksztalt: 'W tej pracy jest wartość, której dom nie zapisałby wiernie (np. nieskończoność). Zostaje w tej przeglądarce.' };
/* one save of one window at a time; { ok, id, wersja } or { ok: false, powod } in words for him */
function zostawPrace(e, opcje = {}) {
  if (PRACE.robi.has(e.id)) return PRACE.robi.get(e.id);
  const p = zostawRaz(e, opcje).catch(err => ({ ok: false, powod: String(err && err.message || err).slice(0, 160) })).finally(() => { PRACE.robi.delete(e.id); liveChanged(e); updateHead(e.id); });
  PRACE.robi.set(e.id, p); liveChanged(e);
  return p;
}
/* A tool speaks at most once a second and its word takes a moment to get here: the block put down just before the click comes along
   (attack, 16 Dec: a word sent a tenth of a second after a block carried the map without it) */
const osiadz = (e) => new Promise(r => setTimeout(r, LIVE.get(e.id) !== e ? 0 : clamp((e.ruszonaT || 0) + 1080 - Date.now(), 220, 1080)));
async function zostawRaz(e, { nazwa, jakoNowa } = {}) {
  if (!pracaMozna(e) || !guestMemory || !oknoStan(e.id)) return { ok: false, powod: t(PRACA_POWODY.pusto) };
  if (miejsceJa !== true) return { ok: false, powod: t('Jesteś tu gościem: praca zostaje w tej przeglądarce.') };
  const byla = pracaOkna(e.id), taSama = () => (byla && e.baza && e.baza.id === byla.id ? e.baza : null);
  const bezZmian = (b) => ({ ok: true, id: byla.id, wersja: b ? b.w : byla.wersja, nazwa: byla.nazwa, bezZmian: true });
  const stoi = (slad) => taSama() && taSama().s === slad && !jakoNowa && (!nazwa || nazwa === byla.nazwa);
  await osiadz(e);
  let tresc = await pracaTresc(e);
  if (e.pracaBrak || !tresc) return byla && !nazwa ? bezZmian(null) : { ok: false, powod: t(PRACA_POWODY.pusto) }; // nothing built here: the work is the one in the house
  if (stoi(pracaSlad(tresc))) return bezZmian(taSama());
  const obraz = await portretOkna(e);
  let j, slad;
  for (let i = 0; ; i++) { // a block put down this very moment is on its way to this browser's memory
    tresc = (await pracaTresc(e)) || tresc; j = pracaJson(tresc);
    if (!j.ok) return { ok: false, powod: t(PRACA_POWODY[j.powod]) };
    slad = pracaSlad(j.stan);
    if (!e.sladTeraz || e.sladTeraz === slad) break;
    // this browser did not keep what the tool said last (no room, a broken store): saving the older one would be a lie
    if (i >= 6) return { ok: false, powod: t('ta przeglądarka nie zapamiętała tego, co teraz widać w oknie') };
    await new Promise(r => setTimeout(r, 150));
  }
  const b = e.baza;
  if (stoi(slad)) return bezZmian(taSama());
  const moja = !!(taSama() && byla.moja && !jakoNowa);
  const inne = moja ? [] : (await praceCzytaj(true), praceLista(e.gosc.id).filter(x => x.jego).map(x => x.nazwa));
  const n = nazwa || (moja ? byla.nazwa : pracaNazwa(byla ? { nazwa: byla.nazwa } : j.stan, e.gosc.nazwa, inne));
  const z = moja ? { z: byla.z, z_wersji: byla.z_wersji } : b ? { z: b.id, z_wersji: b.w } : {};
  let stanPola = { stan: j.stan };
  if (j.bajtow > PRACA_WPROST) {
    const u8 = new TextEncoder().encode(JSON.stringify(j.stan));
    const opB = 'jk-pb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    let rb;
    try { rb = await fetch(new URL('/api/srodowisko/bajty?pula=stan&op=' + encodeURIComponent(opB), location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(20000 + Math.round(u8.length / 100)), body: u8 }); }
    catch { return { ok: false, powod: t('nie ma połączenia z domem; to, co zbudowałeś, zostaje w tej przeglądarce') }; }
    const db = (await rb.json().catch(() => null)) || {};
    if (rb.status < 200 || rb.status > 299 || db.ok === false || typeof db.zapis !== 'string') return { ok: false, powod: t('Dom nie przyjął bajtów pracy: {0}', String(db.blad || rb.status).slice(0, 160)) };
    stanPola = { stan_zapis: db.zapis, stan_rozmiar: u8.length };
  }
  const cechy = { nazwa: n, gosc: e.gosc.id, ...stanPola, ...(e.state && e.state.text ? { opis: e.state.text } : {}), ...(obraz ? { obraz } : {}), ...(z.z ? { z: z.z } : {}), ...(z.z && z.z_wersji ? { z_wersji: z.z_wersji } : {}) };
  // an answer lost on the way: the same save goes again, word for word, and the house knows it by its op instead of making a second work
  const wyslij = async (wiecej) => {
    const klucz = [wiecej.rzecz, wiecej.wersja, cechy.nazwa, slad].join('|');
    if (!e.pracaZapis) { try { const d = JSON.parse(lsGet(KEY_PRACE_W_DRODZE) || 'null'); if (d && d.okno === e.id && typeof d.cialo === 'string') e.pracaZapis = d; } catch { /* a broken note is no note */ } }
    if (!e.pracaZapis || e.pracaZapis.klucz !== klucz) e.pracaZapis = { okno: e.id, klucz, cialo: JSON.stringify({ op: 'jk-pr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rodzaj: 'siedlisko/1', ...wiecej, cechy }) };
    lsSet(KEY_PRACE_W_DRODZE, JSON.stringify(e.pracaZapis)); // also over a reload in the middle
    try {
      const r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(15000), body: e.pracaZapis.cialo });
      const d = (await r.json().catch(() => null)) || {};
      if (r.status < 500) { e.pracaZapis = null; lsSet(KEY_PRACE_W_DRODZE, 'null'); }
      return { status: r.status, d };
    } catch { return { status: 0, d: { blad: t('nie ma połączenia z domem; to, co zbudowałeś, zostaje w tej przeglądarce') } }; }
  };
  let r = await wyslij(moja ? { rzecz: byla.id, wersja: b.w } : {}), osobno = !moja;
  // another device or tab saved this work in the meantime: both stay, this one beside, under its own name
  if (moja && r.status === 409) { cechy.nazwa = n + t(' (z tego urządzenia)'); cechy.z = byla.id; cechy.z_wersji = b.w; r = await wyslij({}); osobno = 'obok'; }
  if (r.status < 200 || r.status > 299 || r.d.ok === false || typeof r.d.rzecz !== 'string') return { ok: false, powod: t('Dom nie przyjął pracy: {0}', String(r.d.blad || r.status).slice(0, 160)) };
  const wersja = Number.isInteger(r.d.wersja) ? r.d.wersja : 0, okno = oknoStan(e.id);
  if (e.baza === b) { // the window still shows what was sent, or something built on it
    e.baza = { id: r.d.rzecz, w: wersja, s: slad }; if (!e.mowila) e.oddane = j.stan;
    if (okno) { okno.st.praca = { id: r.d.rzecz, wersja, nazwa: cechy.nazwa, gosc: e.gosc.id, moja: true, slad, z: cechy.z || null, z_wersji: cechy.z_wersji || null, o: Date.now() }; persist(); }
    await guestMemory.oznacz(hostWindow(e), e.baza).catch(() => {});
    e.pracaZmieniona = pracaCzyZmieniona(e);
  }
  logEv(t('praca w domu: {0}', cechy.nazwa));
  praceCzytaj(true);
  return { ok: true, id: r.d.rzecz, wersja, nazwa: cechy.nazwa, nowa: !!osobno, obok: osobno === 'obok' ? n : null };
}
async function zostawGuzikiem(e, opcje) {
  const r = await zostawPrace(e, opcje);
  if (!r.ok) jtoast(r.powod, null, 9000);
  else if (r.bezZmian) jtoast(t('„{0}” leży już w Jaskini w tej postaci.', r.nazwa));
  else if (r.obok) jtoast(t('„{0}” miała już nowszą wersję z innego miejsca, więc ta stanęła obok jako „{1}”. Nic nie zginęło.', r.obok, r.nazwa), null, 12000);
  else jtoast(t('„{0}” leży w Jaskini. Agenci ją widzą, a Ty otworzysz ją na każdym urządzeniu.', r.nazwa), null, 7000);
  return r;
}
/* the word he sends from under a tool takes the work with it, as it is at this second; the word never waits longer than 7 s */
function pracaDoSlowa(e) {
  const zywa = e && miejsceJa === true && L.wins[e.id] && !L.wins[e.id].st.bezPracy ? ZYWE.get(e.zywa) : null;
  if (zywa && zywa.gosc) return zywaDoSlowa(e, zywa); // a living work goes its own way (52g-zywa-w-domu.js)
  if (!pracaMozna(e) || miejsceJa !== true || !guestMemory || L.wins[e.id]?.st.bezPracy) return Promise.resolve(null);
  const wszystko = async () => { const trwal = PRACE.robi.has(e.id); let r = await zostawPrace(e); if (trwal && r.ok && e.pracaZmieniona) r = await zostawPrace(e); return r; }; // a save already on its way knows nothing of the last block
  return Promise.race([wszystko(), new Promise(r => setTimeout(() => r({ ok: false, powod: t('dom długo jej nie odbierał') }), 7000))])
    .then(r => (r.ok ? { id: r.id, wersja: r.wersja, nazwa: r.nazwa } : r.powod === t(PRACA_POWODY.pusto) || e.pracaNieda ? null : { brak: r.powod })); // brak: the word says itself that it went without the work, and why
}
/* What he built and closed without leaving it in the house, also in somebody's version he was only looking at: it lies in this
   browser and nowhere else, so the Warsztat has a shelf for it (attack, 16 Dec: after nine seconds of a toast there was no way back) */
const pokazujeTo = (id, rzecz) => { const w = oknoStan(id); return !!w && ((w.st && w.st.gosc && w.st.gosc.id) === rzecz || LIVE.get(id)?.gosc?.id === rzecz); }; // the same window may show something else by now
async function praceNiezapisane() {
  await loadGuestMemory();
  if (!guestMemory) return [];
  const lista = (await guestMemory.niezapisane(pokazujeTo).catch(() => [])).filter(o => { const g = R_narzedzie(o.rzecz); return g && polkaNarzedzia(g) === 'tworzenie'; }).slice(0, 6);
  return Promise.all(lista.map(async o => {
    const g = R_narzedzie(o.rzecz), st = o.rozmiar < 4e5 ? await guestMemory.ostatni({ id: o.okno, gosc: { id: g.id, nazwa: g.tytul, umowa: g.umowa }, tylkoSwoje: true }).catch(() => null) : null;
    const j = st ? pracaJson(st.state) : null;
    return { okno: o.okno, klucz: o.klucz, g, kiedy: o.kiedy, slad: o.slad || String(o.kiedy), nazwa: pracaNazwa(st && st.state, g.tytul), stan: j && j.ok ? j.stan : null };
  }));
}
/* something in the tool changed: the strip may say „Zapisz zmiany”; a tool that starts a new work lets go of the old one */
function pracaRuszona(e, d) {
  const p = pracaOkna(e.id), w = oknoStan(e.id);
  e.pamieta = d.state !== null; e.ruszonaT = Date.now(); e.mowila = true; e.oddane = null;
  if (w && w.st.nowa && d.state !== null) { delete w.st.nowa; persist(); } // from now on this window has its own memory
  if (d.nowa === true && e.mowila && e.pracaZmieniona && guestMemory) { // the island before „Nowa wyspa” lay nowhere else
    guestMemory.odloz(hostWindow(e), newWinId() + '-odlozona').catch(() => {});
    jtoast(t('To, co tu było, leży w Warsztacie, na półce „Tylko w tej przeglądarce”.'), null, 6000);
  }
  if (p && (d.state === null || d.nowa === true)) odczepPrace(e);
  else if (p && e.pracaBrak) { odczepPrace(e); jtoast(t('To, co tu budujesz, jest nową pracą. „{0}” leży w Jaskini, jak była.', p.nazwa), null, 9000); }
  pracaZnaj(e, d.state);
  e.pracaZmieniona = d.state === null ? false : pracaCzyZmieniona(e);
  liveChanged(e);
}

/* ---------- what he sees ---------- */
const pracaGodzina = (ms) => (ms ? new Date(ms).toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' }) : '');
/* the button in the strip under the tool */
function pracaGuzik(e) {
  const b = h('button', { class: 'jk-tb pr-b', type: 'button', hidden: true, onclick: () => { if (e.pracaBrak && pracaOkna(e.id)) restartLive(e); else zostawGuzikiem(e); } }, icon('t_praca', 13), h('span'));
  return { el: b, rysuj: () => {
    const p = pracaOkna(e.id), robi = PRACE.robi.has(e.id), zmiana = e.pracaZmieniona === true, brak = !!(p && e.pracaBrak);
    b.hidden = !(miejsceJa === true && pracaMozna(e) && !L.wins[e.id]?.st.oglad && (e.pamieta || p) && !(e.pracaNieda && !p) && (zmiana || robi || brak || (p && p.moja)));
    b.disabled = robi;
    b.classList.toggle('czeka', (zmiana || brak) && !robi);
    b.lastChild.textContent = brak ? t('Nie wczytała się: spróbuj jeszcze raz') : robi ? t('Zapisuję…') : p && p.moja ? (zmiana ? t('Zapisz zmiany') : t('w Jaskini {0}', pracaGodzina(p.o))) : t('Zostaw w Jaskini');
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
    e && e.pracaNieda ? { note: t(PRACA_POWODY[e.pracaNieda]) } : null,
    p && !p.moja ? { note: t('To wersja, którą zrobił {0}. Buduj dalej: zapis położy ją jako Twoją, a ta zostanie.', pracaAutor(p)) } : null,
    wlasciciel && e && (e.pamieta || p) && !e.pracaNieda ? { label: p && p.moja ? t('Zapisz zmiany w Jaskini') : t('Zostaw w Jaskini'), desc: t('agenci ją widzą i dokładają swoje wersje obok'), icon: 't_praca', act: () => zostawGuzikiem(e) } : null,
    wlasciciel && e && (e.pamieta || p) && !e.pracaNieda ? { label: p && p.moja ? t('Zmień nazwę pracy…') : t('Zostaw pod nazwą…'), icon: 'pencil', act: () => promptPop(RT.get(id)?.el.querySelector('.pr-chip') || RT.get(id)?.head, t('Nazwa pracy'), p ? p.nazwa : '', n => { const x = String(n || '').trim().slice(0, 60); if (x) zostawGuzikiem(e, { nazwa: x }); }) } : null,
    wlasciciel && e && p && p.moja ? { label: t('Zostaw jako osobną pracę…'), desc: t('ta dzisiejsza zostaje, jak jest'), icon: 'plus', act: () => promptPop(RT.get(id)?.el.querySelector('.pr-chip') || RT.get(id)?.head, t('Nazwa nowej pracy'), p.nazwa + ' 2', n => { const x = String(n || '').trim().slice(0, 60); if (x) zostawGuzikiem(e, { nazwa: x, jakoNowa: true }); }) } : null,
    p && !L.wins[id]?.st.oglad ? { label: t('Poprzednie wersje…'), desc: t('dom trzyma każdą; zobacz dawną i buduj od niej'), icon: 'undo', act: () => pracaWersje(id, p) } : null,
    inne.length ? { sep: true } : null,
    inne.length ? { head: t('Inne prace z tego narzędzia') } : null,
    ...inne.slice(0, 8).map(x => ({ label: x.nazwa, desc: (x.jego ? (wlasciciel ? t('Ty') : 'Jozz') : x.od) + ' · ' + ago(Math.round(x.kiedy / 1000)), icon: 't_praca', act: () => obejrzyjPrace(x, id) })),
    L.wins[id]?.st.oglad || !TYPES.warsztat ? null : { label: t('Warsztat: wszystkie prace i narzędzia'), icon: 't_warsztat', act: () => doWarsztatu(id) },
    reszta.length ? { sep: true } : null,
    ...reszta,
  ].filter(Boolean);
}
/* Every save is a version, and the house keeps them all (attack, 16 Dec: „a man who builds maps will see his earlier ones nowhere”) */
async function pracaWersje(id, p) {
  const kotwica = () => RT.get(id)?.el.querySelector('.pr-chip') || RT.get(id)?.head;
  const d = await fetch(new URL('/api/srodowisko/rzecz?historia=40&id=' + p.id, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const lista = d && Array.isArray(d.historia) ? d.historia.filter(x => x && Number.isInteger(x.akt)).sort((a, b) => b.akt - a.akt) : [];
  if (!lista.length) { jtoast(t('Dom nie oddał teraz listy wersji. Spróbuj za chwilę.')); return; }
  const dzis = new Date().toDateString(), kiedy = s => { const x = new Date(s); return (x.toDateString() === dzis ? t('dziś') : x.toLocaleDateString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short' })) + ', ' + pracaGodzina(x.getTime()); };
  openMenu(kotwica(), [{ head: t('Wersje: {0}', p.nazwa) }, ...lista.slice(0, 24).map((x, i) => ({ label: kiedy(x.kiedy), icon: 't_praca', checked: LIVE.get(id)?.baza?.w === x.akt && !LIVE.get(id)?.pracaZmieniona ? true : undefined,
    desc: [i === 0 ? t('najnowsza') : null, rzAutor({ cechy: {}, utworzyl: x.kto }).imie].filter(Boolean).join(' · '), act: () => obejrzyjPrace({ ...p, jego: p.moja, wersja: x.akt, kiedy: Date.parse(x.kiedy) || 0 }, id) }))]);
}
/* a game of a project that is a tool of the house (TEstProject → „Stół Materii”) has works too: the same chip in its bar */
function graZPraca(c) {
  const e = LIVE.get(c.id), p = pracaOkna(c.id);
  if (e && e.gosc) queueMicrotask(() => pracaSprawdz(e));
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
/* in the chat under a tool, above the field: his word takes the work along; one click and it goes without it. It follows the tool: no
   promise the house cannot keep (frames of a GIF, a work over 64 KB, a work that did not load), so the word then goes alone and says so */
function pracaPrzyPolu(id) {
  const box = h('span', { class: 'pr-pole' });
  let byl = null, bylaNaEkranie = false;
  const rysuj = () => {
    if (bylaNaEkranie && !box.isConnected) { liveSubs.delete(sub); return; }
    bylaNaEkranie ||= box.isConnected;
    const e = LIVE.get(id), w = L.wins[id], p = pracaOkna(id), jest = pracaMozna(e) && miejsceJa === true && (e.pamieta || p || e.zywa) && w, nie = jest ? (e.pracaBrak ? 'brak' : e.pracaNieda) : null, bez = !!(w && w.st.bezPracy);
    const k = jest ? [nie, bez, p ? p.nazwa : ''].join('|') : '';
    if (k === byl) return;
    byl = k;
    if (!jest) { fill(box); return; }
    const napis = nie === 'brak' ? t('samo słowo: praca się nie wczytała') : nie === 'duza' ? t('samo słowo: ta praca jest za duża dla domu') : nie === 'ksztalt' || nie === 'binarne' ? t('samo słowo: tej pracy dom nie zapisałby wiernie') : nie ? t('samo słowo: praca z plikami zostaje w tej przeglądarce') : bez ? t('samo słowo, bez pracy') : p ? t('razem z pracą: {0}', p.nazwa) : t('razem z tym, co tu zbudowałeś');
    fill(box, nie ? h('span', { class: 'pr-zeslowem bez nieda', title: nie === 'brak' ? '' : t(PRACA_POWODY[nie]) }, icon('t_praca', 12), h('span', { text: napis }))
      : h('button', { class: 'pr-zeslowem' + (bez ? ' bez' : ''), type: 'button', 'aria-pressed': String(!bez), title: t('Agenci dostaną razem ze słowem to, co widzisz w tym oknie. Kliknij, żeby to zmienić.'),
        onclick: () => { if (w.st.bezPracy) delete w.st.bezPracy; else w.st.bezPracy = 1; persist(); rysuj(); } }, icon('t_praca', 12), h('span', { text: napis })));
  };
  const sub = x => { if (x.id === id) rysuj(); };
  liveSubs.add(sub); rysuj();
  return box;
}
/* a new act in the house: the works are read again when something on screen shows them, at most once per 8 s, and the last act
   is never lost (a card under an answer that just came must find its work) */
let praceZegar = 0;
document.addEventListener('jk:akt', () => {
  if (praceZegar || document.hidden) return;
  if (!PRACE.rysuj.size && ![...LIVE.values()].some(e => { const p = pracaOkna(e.id); return p && p.moja; })) return;
  praceZegar = setTimeout(() => { praceZegar = 0; if (!document.hidden) praceCzytaj(true); }, Math.max(900, 8000 - (Date.now() - PRACE.t)));
});
