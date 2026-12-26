/* ---------- a desk that goes from hand to hand (24 Dec 2026, Opus czatu) ----------
   Jozz, 15 Dec: „każda indywidualna akcja czy kampanie może wymagać od nas własnie tego aby odpowiednio dobrać okna, narzedzia i cały workspace, rodzi nam się
   wtedy niemalze pulpit operacyjny (…) do tego taki pulpit możesz zostawic i dać mi przejąć pracę”. Since 22 Dec a link could name the windows of a desk (59-adresy.js);
   it knew neither how they stood nor what was in them, and nobody could give the desk back.
   One thing of the house, pulpit/1: the windows of one tab, how they stand and what is chosen in them, with a sentence what to do here. He leaves it from the menu of the
   tab; an agent lays it with jaskinia_poloz, writing only columns of windows by the names he sees. A link opens it as a new tab, so nobody's own layout is touched. Who took
   it over and changed something gives back the same thing in its next version: the house keeps both, and the other one sees a dot on his tab.
   What never travels: his notes (unless he says so), an address with its query, a work that only this browser holds (it goes to the house first, as with a link). */
const PULPIT_MAX = 58e3, PULPITY = { lista: null, kiedy: 0, pyta: null, rysuj: new Set(), slad: '' };
/* <pulpit-czyste> */
const pulpitBezZapytan = u => (typeof u !== 'string' || u[0] === '#' ? u : u[0] === '/' ? u.replace(/\?[^#]*/, '') : u.replace(/[?#].*$/, ''));
/* what lies under the windows (L.podloga). His cards with words are like notes: they travel only when he says so */
function pulpitPodlogaCzysta(P0, zNotatkami) {
  if (P0 && P0.start) return JSON.parse(JSON.stringify(P0)); // his Start under the windows lives in the house: whoever takes the desk over has their own
  if (!P0 || typeof P0 !== 'object' || !P0.d || typeof P0.d !== 'object') return null;
  const P = JSON.parse(JSON.stringify(P0)), regula = P.d.regula && typeof P.d.regula === 'object' ? P.d.regula : null, dodane = regula && regula.dodane && typeof regula.dodane === 'object' ? regula.dodane : {}, precz = new Set();
  for (const [id, w] of Object.entries(dodane)) { if (!w || typeof w !== 'object' || (w.r === 'notatka' && !zNotatkami)) { precz.add(id); delete dodane[id]; } else if (w.url) w.url = pulpitBezZapytan(w.url); }
  for (const w of Object.values(dodane)) if (w.r === 'teczka' && Array.isArray(w.w)) w.w = w.w.filter(id => !precz.has(id));
  const M = P.d.uklad && P.d.uklad.miejsca; if (M) for (const id of precz) delete M[id];
  delete P.w; delete P.h; // which thing of the sender's house held it
  return P;
}
function pulpitCzyste(L0, zNotatkami) {
  const L1 = JSON.parse(JSON.stringify(L0)); L1.closed = []; delete L1.slady; delete L1.stanowisko; // where the card of the desk stands and what he ticked go on their own (cecha „zrobione”)
  for (const w of Object.values(L1.wins)) { delete w.link; const st = w.st = w.st && typeof w.st === 'object' ? w.st : {}; for (const k of ['zywa', 'zyweGier', 'rzeczyGier', 'zywaGra', 'swiaty', 'nowaPraca']) delete st[k]; if (typeof st.url === 'string') st.url = st.url.replace(/[?#].*$/, ''); }
  if (L1.podloga !== undefined) { const P = pulpitPodlogaCzysta(L1.podloga, zNotatkami); if (P) L1.podloga = P; else delete L1.podloga; }
  return L1;
}
/* windows an agent placed by hand: parts of the screen (0–1, percent works too). Whatever is missing gets a sensible half */
function pulpitProstokaty(okna) {
  const l = (Array.isArray(okna) ? okna : []).filter(o => o && typeof o === 'object' && !Array.isArray(o)).slice(0, 12), c = (v, d) => (Number.isFinite(v) ? (v > 1.5 ? v / 100 : v) : d), m = (v, a, b) => Math.max(a, Math.min(b, v));
  return l.map((o, i) => { const w = m(c(o.szer, 0.5), 0.08, 1), h = m(c(o.wys, 0.6), 0.1, 1); return { o, r: { x: m(c(o.x, (i % 2) * 0.5), 0, 1 - w), y: m(c(o.y, 0), 0, 1 - h), w, h } }; });
}
/* rectangles that fill the screen without covering each other become a tree of windows, so the lines between them can be dragged; any other arrangement stays loose */
function pulpitCiecie(el, lisc) {
  const E = 0.015, pole = el.reduce((a, e) => a + e.r.w * e.r.h, 0);
  if (pole < 0.9 || pole > 1.02 || el.some((a, i) => el.some((b, j) => j > i && a.r.x + a.r.w > b.r.x + E && b.r.x + b.r.w > a.r.x + E && a.r.y + a.r.h > b.r.y + E && b.r.y + b.r.h > a.r.y + E))) return null;
  const tnij = (l, box) => {
    if (l.length === 1) return lisc(l[0]);
    for (const [k, d, rozm] of [['x', 'row', 'w'], ['y', 'col', 'h']]) for (const e of l) {
      const c = e.r[k] + e.r[rozm], A = l.filter(q => q.r[k] + q.r[rozm] <= c + E), B = l.filter(q => q.r[k] >= c - E);
      if (!A.length || !B.length || A.length + B.length !== l.length) continue;
      const a = tnij(A, { ...box, [rozm]: c - box[k] }), b = tnij(B, { ...box, [k]: c, [rozm]: box[k] + box[rozm] - c });
      return a && b ? { t: 's', d, r: Math.min(0.94, Math.max(0.06, (c - box[k]) / box[rozm])), a, b } : null;
    }
    return null;
  };
  return tnij(el, { x: 0, y: 0, w: 1, h: 1 });
}
/* too big for the house: which parts take the room, in his words */
function pulpitZaDuzy(cechy, max) {
  const dl = v => (v === undefined ? 0 : JSON.stringify(v).length), n = dl(cechy); if (n <= max) return null;
  const L1 = (cechy.uklad && cechy.uklad.L) || {}, D = (L1.podloga && L1.podloga.d && L1.podloga.d.regula && L1.podloga.d.regula.dodane) || {}, kart = Object.values(D).filter(w => w && w.r === 'notatka'), inne = Object.values(D).filter(w => w && w.r !== 'notatka');
  const cz = [['notatki i karteczki', dl(cechy.notatki) + dl(kart) - 2], ['rzeczy położone na pulpicie (' + inne.length + ')', dl(inne)], ['to, co okna mają w środku', dl(L1.wins)], ['widoki w oknach', dl(cechy.uklad && cechy.uklad.views)]].filter(x => x[1] > 500).sort((a, b) => b[1] - a[1]).slice(0, 2);
  return { za: Math.ceil((n - max) / 1000), co: cz.map(([k, v]) => k + ' (' + Math.ceil(v / 1000) + ' KB)').join(', ') };
}
/* where a window stands, in words: an agent without a screen reads the desk by them */
function pulpitGdzie(r) {
  const po = (a, b, z, d, cale, srodek) => (b - a > 0.9 ? cale : b <= 0.56 && a < 0.2 ? z : a >= 0.44 && b > 0.8 ? d : srodek), x = po(r.x, r.x + r.w, 'z lewej', 'z prawej', '', 'pośrodku'), y = po(r.y, r.y + r.h, 'u góry', 'u dołu', '', x === 'pośrodku' ? '' : 'w środku');
  return [x, y].filter(Boolean).join(' ') || 'na całym ekranie';
}
const pulpitProcent = v => Math.max(1, Math.round(v * 100));
/* columns written by hand → the tree of windows. A share that is missing takes what the others leave */
function pulpitUdzialy(l) {
  const n = l.map(v => (Number.isFinite(v) && v > 0 ? (v > 1.5 ? v / 100 : v) : null)), dane = n.reduce((a, v) => a + (v || 0), 0), bez = n.filter(v => v === null).length, reszta = bez ? Math.max(0.12 * bez, 1 - dane) / bez : 0, p = n.map(v => (v === null ? reszta : v)), s = p.reduce((a, v) => a + v, 0);
  return p.map(v => v / s);
}
function pulpitDrzewo(kolumny, lisc) {
  const dziel = (d, wezly, u) => { if (wezly.length === 1) return wezly[0]; const s = u.reduce((a, v) => a + v, 0); return { t: 's', d, r: Math.min(0.94, Math.max(0.06, u[0] / s)), a: wezly[0], b: dziel(d, wezly.slice(1), u.slice(1)) }; };
  return dziel('row', kolumny.map(k => dziel('col', k.okna.map(lisc), pulpitUdzialy(k.okna.map(o => o.wys)))), pulpitUdzialy(kolumny.map(k => k.szer)));
}
/* „kolumny” may also come as plain lists: [["Gra"], ["Karta projektu", "Rozmowa"]] */
function pulpitKolumny(k0) {
  const okno = o => (typeof o === 'string' ? { okno: o } : o && typeof o === 'object' && !Array.isArray(o) ? o : null);
  return (Array.isArray(k0) ? k0 : []).map(k => { const l = Array.isArray(k) ? k : k && Array.isArray(k.okna) ? k.okna : k ? [k] : [], okna = l.map(okno).filter(Boolean); return { szer: k && !Array.isArray(k) ? k.szer : undefined, okna }; }).filter(k => k.okna.length).slice(0, 5);
}
/* what makes a desk this desk: how the windows stand and what each one is. The numbers of windows and what a tool writes into its state by itself do not count
   (a blind hand, 24 Dec: „zmieniłeś go” over a desk nobody had touched, and a dot for a version that was already on the screen) */
function pulpitOdcisk(L0) {
  const W = L0.wins || {}, okno = id => { const w = W[id] || {}, st = w.st || {}, g = st.gosc && st.gosc.id; return [w.type, w.odbior ? 0 : w.pin || 0, w.title || 0, st.wersja || 0, st.rzecz || 0, st.note || 0, g || String(st.url || '').replace(/[?#].*$/, '') || 0]; };
  const idz = n => (n.t === 'w' ? okno(n.id) : [n.d, Math.round(n.r * 100), idz(n.a), idz(n.b)]), okna = [L0.tree ? idz(L0.tree) : 0, (L0.floats || []).map(f => [okno(f.id), ...[f.x, f.y, f.w, f.h].map(v => Math.round(v * 100))])];
  const d = L0.podloga && L0.podloga.d, R0 = (d && d.regula) || {}, D = R0.dodane || {}, M = (d && d.uklad && d.uklad.miejsca) || {}; // what lies on the desk: a thing added, taken away or carried is a change too
  if (d) okna.push([Object.keys(D).sort().map(id => [id, D[id].r, D[id].id || D[id].okno || D[id].repo || D[id].url || D[id].tekst || (D[id].w || []).join() || 0, D[id].moja || 0]), Object.keys(R0.ukryte || {}).sort(), Object.keys(M).sort().filter(id => (M[id].zrodlo || M[id].z || 'reka') === 'reka').map(id => [id, Math.round(M[id].x / 8), Math.round(M[id].y / 8)])]);
  const s = JSON.stringify(okna);
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return ((a ^ (b >>> 13)) >>> 0).toString(36) + ((b ^ (a >>> 13)) >>> 0).toString(36);
}
/* </pulpit-czyste> */
const pulpitProjekt = x => { const m = String(x || '').toLowerCase(); return m ? Object.keys(R).find(n => n.toLowerCase() === m || String(R[n].short || '').toLowerCase() === m || repoRzeczy()[n] === x) || null : null; };
const pulpitJego = login => wlCzyWlasciciel(login) || login === 'jozz' || login === 'probny-wlasciciel';
const pulpitKto = login => (pulpitJego(login) ? (miejsceJa ? t('Ty') : wlWlasciciel()) : rzZnane(login) || (login ? lstr(login, 30) : ''));
const pulpitId = v => /^[0-9a-hjkmnp-tv-z]{26}$/.test(v);
const pulpitRuch = body => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: uid('jk-pulpit-').replace(/[^A-Za-z0-9_-]/g, '').padEnd(14, '0'), ...body }), signal: AbortSignal.timeout(15000) })
  .then(async r => ({ status: r.status, d: await r.json().catch(() => null) })).catch(e => ({ status: 0, d: { blad: bezSieci(e) } }));

/* ---------- opening ---------- */
/* one window from an agent's words. Names as he sees them; what Jaskinia does not know stands as an empty window that says so, and the rest of the desk opens */
async function pulpitOkno(o, nie) { const w = await pulpitOkno1(o, nie); if (o.idzie && w.pin && typeOf(w).follows) w.odbior = 1; return w; } // `idzie`: shows this project first and then goes with the one he selects
/* the kind of a window by its name in the code, or as he reads it, in either language */
const rodzajPoNazwie = x => { const m = String(x || '').trim().toLowerCase(); return m ? Object.keys(TYPES).find(k => k !== 'wybor' && (k === x || String(TYPES[k].name).toLowerCase() === m || String(t(TYPES[k].name)).toLowerCase() === m)) : null; };
const pulpitNowsza = async sp => { const { d: o } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + sp.dom.id).catch(() => ({})); if (o && o.rzecz) pulpitWez(sp, o.rzecz); };
async function pulpitOkno1(o, nie) {
  const st = o.stan && typeof o.stan === 'object' && !Array.isArray(o.stan) ? clone(o.stan) : {}, repo = pulpitProjekt;
  const typ = rodzajPoNazwie;
  const pusty = co => { nie.push(co); return { type: 'wybor', z: 1, pin: null, st: {} }; }, okno = (type, w = {}) => ({ type, z: 1, pin: null, st, ...w });
  if (o.rzecz) {
    const { d } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + encodeURIComponent(o.rzecz)).catch(() => ({})), r = d && d.rzecz; if (!r) return pusty(t('rzecz {0}', String(o.rzecz).slice(0, 26)));
    const rodz = linkRodzaj(r); if (typ(o.okno) === 'rozmowa' && rodz !== 'slowo') return okno('rozmowa', { st: { ...st, watek: r.id } }); // a talk at anything at all, also at a project
    if (rodz === 'gosc' || rodz === 'siedlisko') {
      await Promise.all([readGuests(), rodz === 'siedlisko' ? praceCzytaj(true) : null]); const p = rodz === 'siedlisko' ? praceLista().find(x => x.id === r.id) : null, id = p ? p.gosc : r.id; if (!guestNow(id)) await readGuests(true); const g = guestNow(id);
      if (g) { oknaZDomu(); const T1 = typNarzedzia(g); rememberLive(g.url, g.tytul, null, g); return okno(T1, { st: { ...st, ...(p || T1 === 'przyrzad' ? narzedzieSt(g, p || undefined) : {}), ...(p ? { zywaDom: p.id } : {}) } }); }
    }
    if (rodz === 'repo') { const n = repoPoId(r.id); if (n) return okno(typ(o.okno) || 'karta', { pin: n }); }
    if (rodz === 'kanal') return okno('rozmowa', { st: { ...st, watek: r.id } });
    if (rodz === 'slowo') return okno('rozmowa', { st: { ...st, watek: arr(r.cechy && r.cechy.dotyczy)[0] || null } });
    return okno('rzecz', { st: { ...st, rzecz: r.id, nazwa: lstr(r.tytul, 80) } });
  }
  if (o.adres) { if (!/^(https:\/\/|\/)/.test(String(o.adres))) return pusty(String(o.adres).slice(0, 60)); return okno('przyrzad', { st: { ...st, url: new URL(o.adres, location.href).href, title: lstr(o.nazwa, 60) || undefined } }); }
  let T0 = typ(o.okno); if (!T0) { await readGuests(true); oknaZDomu(); T0 = typ(o.okno); }
  if (!T0) { // the shelf shows the tools of the house and the works beside the kinds of windows, all by their names, so all three may be written the same way (film of 25 Dec: „Tego nie znam: Edytor mapy”)
    await praceCzytaj(); const m = String(o.okno || '').trim().toLowerCase(), g0 = m ? arr(guests.list).find(g => String(g.tytul || '').toLowerCase() === m) : null, p = m && !g0 ? praceLista().find(q => String(q.nazwa || '').toLowerCase() === m) : null, g = g0 || (p && guestNow(p.gosc));
    if (!g) return pusty(String(o.okno || '?').slice(0, 60)); const T1 = typNarzedzia(g); rememberLive(g.url, g.tytul, null, g);
    return okno(T1, { st: { ...st, ...(p || T1 === 'przyrzad' ? narzedzieSt(g, p || undefined) : {}), ...(p ? { zywaDom: p.id } : {}) }, ...(o.nazwa ? { title: lstr(o.nazwa, 60) } : {}) });
  }
  const n = o.projekt ? repo(o.projekt) : null; if (o.projekt && !n) nie.push(t('projekt „{0}”', String(o.projekt).slice(0, 40)));
  if (T0 === 'gra' && o.wersja) st.wersja = B.versionsOf(R[n] || {}).find(v => v.commit.startsWith(String(o.wersja)))?.commit || (o.wersja === 'glowna' ? 'glowna' : undefined);
  return okno(T0, { pin: n || null, ...(o.nazwa ? { title: lstr(o.nazwa, 60) } : {}) });
}
function pulpitNaPulpicie(okna) {
  const L1 = { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() }; pdlOkna(L1, okna); L1.dlaNowego = okna;
  return L1;
}
async function pulpitUklad(c, nie = []) {
  const u = c.uklad && typeof c.uklad === 'object' ? c.uklad : null;
  if (u && u.L && u.L.wins) {
    if (Object.values(u.L.wins).some(w => w && String(w.type).startsWith(OKNO_PREF))) { await readGuests(); oknaZDomu(); }
    const L1 = layoutFromSaved({ L: u.L, views: u.views, notes: c.notatki }); if (L1) return L1;
  }
  const P = pulpitProstokaty(c.okna), pod = c.pulpit && typeof c.pulpit === 'object';
  if (P.length || (pod && !(c.kolumny || []).length)) {
    const wins = {}, taken = new Set(), ids = new Map(); for (const e of P) { const id = newWinId(taken); wins[id] = await pulpitOkno(e.o, nie); ids.set(e, id); }
    const drzewo = P.length && !pod ? pulpitCiecie(P, e => leaf(ids.get(e))) : null;
    if (drzewo) { const L1 = { tree: drzewo, wins, floats: [], max: null, focus: ids.get(P[0]), stats: {} }; return validLayout(L1, TYPES) ? L1 : null; }
    // any other arrangement is a desk with its windows lying on it (54c-podloga.js)
    return pulpitNaPulpicie(P.map(e => { const w = wins[ids.get(e)]; return { typ: w.type, st: w.st, pin: w.pin, odbior: w.odbior, nazwa: w.title, ...e.r }; }));
  }
  const kol = pulpitKolumny(c.kolumny); if (!kol.length) return null; // columns are a grid; „pulpit” beside them lies under it
  const wins = {}, taken = new Set(), ids = new Map(); let ile = 0;
  for (const k of kol) for (const o of k.okna) { if (++ile > 12) { k.okna.length = k.okna.indexOf(o); break; } const id = newWinId(taken); wins[id] = await pulpitOkno(o, nie); ids.set(o, id); }
  const L1 = { tree: pulpitDrzewo(kol.filter(k => k.okna.length), o => leaf(ids.get(o))), wins, floats: [], max: null, focus: null, stats: {} }; L1.focus = leafIds(L1.tree)[0];
  if (pod) L1.podloga = nowaPodloga();
  return validLayout(L1, TYPES) ? L1 : null;
}
async function pulpitOtworz(r) {
  const c = r.cechy || {}, jest = store.spaces.find(s => s.dom && s.dom.id === r.id);
  if (jest) { if (jest.id !== store.cur) setSpace(jest.id); if (r.wersja > jest.dom.w && c.slad && c.slad === pulpitSlad(jest)) { jest.dom.w = r.wersja; jest.dom.slad = c.slad; delete jest.dom.nowa; persist(); renderTabs(); } else if (r.wersja > jest.dom.w) pulpitNowszy(jest, r); if (!jest.dom.karta && miejsceJa) wizytowkaPokaz(jest); return L.focus || leafIds(L.tree)[0]; }
  const nie = [], skad = space.id, L1 = await pulpitUklad(c, nie), reka = !!(c.uklad && c.uklad.L); if (!L1) return null;
  const kto = await pulpitOd(r), nazwa = lstr(c.nazwa, 60) || t('Pulpit'), okna = L1.dlaNowego; delete L1.dlaNowego;
  const sp = okna ? nowyPulpit({ nazwa, okna, poco: lstr(c.poco, 400) }) : addSpace(nazwa, L1, null, space.id, lstr(c.poco, 400));
  if (!reka && c.pulpit && typeof c.pulpit === 'object') await pdlSzkic(sp, { ...c.pulpit, rzecz: r.id }); // what lies under the windows, from the sketch of an agent
  sp.dom = { id: r.id, w: r.wersja, nazwa: lstr(c.nazwa, 60), slad: pulpitSlad(sp), c: pulpitWizyta(c, r, kto), karta: 'pelna', swiezy: 1, skad };
  pulpitZrobione(sp.L, c.zrobione);
  wizytowkaWejscie(sp); persist(); renderTabs(); apply(); updateUndoUI();
  logEv(t('pulpit z domu: {0}', sp.name));
  // the card of the workstation says whose it is and has „Nie teraz”: one voice is enough, unless something of it is not known here (25 Dec: the word lay over the card's own buttons)
  if (nie.length || phone) jtoast([t('„{0}” stoi w nowej zakładce. Ctrl+Z ją zabiera.', sp.name), nie.length ? t('Tego nie znam: {0}.', nie.join(', ')) : ''].filter(Boolean).join(' '), { label: t('Cofnij'), act: () => { if (store.spaces.includes(sp)) pulpitNieTeraz(sp); } }, nie.length ? 20000 : 7000);
  return L.focus || allIds()[0] || true;
}
const wstr = (v, n) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n) : ''; // a few lines stay a few lines
/* what the card of a desk says, kept with the tab: it stands also before the house answers */
const pulpitWizyta = (c, r, kto) => ({ na_czym: wstr(c.na_czym, 600), dalej: arr(c.dalej).filter(x => typeof x === 'string' && x.trim()).slice(0, 5).map(x => lstr(x, 160)), poco: wstr(c.poco, 600), komu: lstr(c.komu, 40), zrobione: arr(c.zrobione).filter(x => typeof x === 'string').slice(0, 5).map(x => lstr(x, 160)), uwagi: pulpitSlowaKrokow(c.uwagi), kto: kto || '', autor: r.zmienil || r.utworzyl || '', kiedy: Date.parse(r.zmieniono) || Date.now() });
/* a word at a step: what he saw while he did it, kept at that very step. He took a desk step by step and there was one field for everything, so his answer to the third step went to
   another conversation (25 Dec, „Buduję statek”) */
const pulpitSlowaKrokow = x => { const o = {}; if (x && typeof x === 'object' && !Array.isArray(x)) for (const [k, v] of Object.entries(x).slice(0, 5)) if (typeof v === 'string' && v.trim()) o[lstr(k, 160)] = wstr(v, 600); return o; };
/* what the card of a desk says: a desk from the house carries it, a trial from „Co nowego” reads it from there (57d) */
const pulpitC = sp => (sp.dom ? sp.dom.c : sp.proba ? cnProbaKarta(sp.proba.id) : null) || null;
const pulpitUwagi = sp => { const s = (sp.L.stanowisko && sp.L.stanowisko.slowa) || {}, o = {}; for (const k of arr((pulpitC(sp) || {}).dalej)) if (typeof s[k] === 'string' && s[k].trim()) o[k] = s[k].trim().slice(0, 600); return o; };
const pulpitZrobione = (L0, z) => { const l = arr(z).filter(x => typeof x === 'string'); if (l.length) L0.stanowisko = { ...L0.stanowisko, zrobione: Object.fromEntries(l.map(x => [lstr(x, 160), 1])) }; else if (L0.stanowisko) delete L0.stanowisko.zrobione; };
/* „Nie teraz”, and the one Ctrl+Z that takes the whole taking back: the tab goes and nothing stays behind. A desk he already worked on goes to the bin, from where it comes back */
function pulpitNieTeraz(sp) {
  if (!store.spaces.includes(sp) || store.spaces.length < 2) return;
  const nazwa = spaceName(sp), id = sp.dom && sp.dom.id, skad = sp.dom && sp.dom.skad, ruszony = pulpitRuszony(sp) || (hist[sp.id] && hist[sp.id].undo.length);
  if (ruszony) { deleteSpace(sp.id); if (store.spaces.some(x => x.id === skad)) setSpace(skad); return; }
  const i = store.spaces.indexOf(sp); store.spaces.splice(i, 1);
  for (const [wid, rt] of [...RT]) if (rt.space === sp.id) dropWin(wid);
  delete hist[sp.id];
  setSpace(store.spaces.some(x => x.id === skad) ? skad : store.spaces[Math.max(0, i - 1)].id);
  if (miejsceJa) pulpitSpojrzal(id);
  jtoast(t('„{0}” odłożone. Leży w domu, nic się nie zmieniło.', nazwa), { label: t('Wróć do niego'), act: () => rzeczZAdresu(id) }, 8000);
}
const pulpitCofka = () => (space && space.dom && space.dom.swiezy && store.spaces.length > 1 ? { label: t('przejęcie pulpitu „{0}”', spaceName(space)) } : null);
function pulpitCofnijPrzejecie() { if (!pulpitCofka()) return false; pulpitNieTeraz(space); return true; }
/* when he looked at a desk last: with the other marks of what he has read, so it travels to his other computer (55i-do-ciebie.js) */
const pulpitKiedySpojrzal = (id, znak = 'pl:') => rzJson(KEY_RZ_WIDZ, {})[znak + id] || null; // pl: seen on a list; pw: he stood at the desk itself; pn: put away from the list
function pulpitSpojrzal(id, znak = 'pl:') { const p = rzJson(KEY_RZ_WIDZ, {}); p[znak + id] = new Date().toISOString(); lsSet(KEY_RZ_WIDZ, JSON.stringify(p)); if (typeof czytaneWymien === 'function' && miejsceJa) czytaneWymien(); }
const pulpitSlowo = (id, nazwa) => uwagaPop(tabsEl.querySelector('.jk-tab.on') || bar, null, { dotyczy: [id], nazwy: [nazwa], przy: t('pulpit „{0}”', nazwa) });
/* who laid the newest version; the thing itself names only who made it */
async function pulpitOd(r) { const { d } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + r.id).catch(() => ({})), h0 = d && arr(d.historia)[0]; return pulpitKto((h0 && h0.kto) || r.zmienil || r.utworzyl || r.autor); }
const pulpitSlad = sp => pulpitOdcisk(sp.L);
const pulpitOdhaczone = sp => arr((pulpitC(sp) || {}).dalej).filter(k => sp.L.stanowisko && sp.L.stanowisko.zrobione && sp.L.stanowisko.zrobione[k]);
const pulpitRuszony = sp => !!(sp.dom && (pulpitSlad(sp) !== sp.dom.slad || (sp.dom.c && pulpitOdhaczone(sp).join('\n') !== arr(sp.dom.c.dalej).filter(k => sp.dom.c.zrobione.includes(k)).join('\n')) || (sp.dom.c && Object.entries(pulpitUwagi(sp)).some(([k, v]) => ((sp.dom.c.moje || {})[k] || '') !== v)))); // moje: the words that have gone already
/* the other one gave it back changed. His own windows stay until he says so, and Ctrl+Z brings them back */
async function pulpitNowszy(sp, r) {
  const kto = await pulpitOd(r), c = r.cechy || {};
  PULPITY.otejNowszej = jtoast([t('„{0}” ma nowszą wersję: {1}.', sp.name, kto || t('ktoś z domu')), lstr(c.poco, 300)].filter(Boolean).join(' '), { label: t('Pokaż ją'), act: () => pulpitWez(sp, r) }, 20000);
}
async function pulpitWez(sp, r) {
  const c = r.cechy || {}, L1 = await pulpitUklad(c); if (!L1) { jtoast(t('Tego pulpitu nie umiem otworzyć.')); return; }
  delete L1.dlaNowego; PULPITY.otejNowszej?.remove();
  const kto = await pulpitOd(r);
  if (sp.id !== store.cur) setSpace(sp.id);
  commit(t('nowsza wersja pulpitu „{0}”', sp.name), () => { for (const k of ['tree', 'wins', 'floats', 'max', 'focus']) L[k] = L1[k]; if (L1.podloga !== undefined) L.podloga = L1.podloga; pulpitZrobione(L, c.zrobione); if (L.stanowisko) { L.stanowisko = { ...L.stanowisko }; delete L.stanowisko.slowa; } }); // his words at the steps of the version before have gone with it
  if (!(c.uklad && c.uklad.L) && c.pulpit && typeof c.pulpit === 'object') await pdlSzkic(sp, { ...c.pulpit, rzecz: r.id });
  sp.purpose = lstr(c.poco, 400); sp.dom = { ...sp.dom, id: r.id, w: r.wersja, nazwa: lstr(c.nazwa, 60), slad: pulpitSlad(sp), c: pulpitWizyta(c, r, kto), karta: 'pelna' }; delete sp.dom.nowa; wizytowkaWejscie(sp); persist(); renderTabs(); wizytowka();
}

/* ---------- leaving ---------- */
function pulpitNaNimSlowa() {
  const D = Object.values((L.podloga && L.podloga.d && L.podloga.d.regula && L.podloga.d.regula.dodane) || {}).filter(w => w && w.r !== 'notatka');
  return D.length ? [t('Na pulpicie pod oknami: {0}', D.slice(0, 20).map(w => w.moja || w.n || w.okno || w.repo || w.url || w.r).join(', '))] : [];
}
function pulpitOpis() {
  const rects1 = L.tree ? layoutRects(L.tree, 1000, 1000).wins : {}, W = { ...rects1 }; for (const f of L.floats) W[f.id] = { x: f.x * 1000, y: f.y * 1000, w: f.w * 1000, h: f.h * 1000, luzem: true };
  const l = Object.entries(W).filter(([id]) => L.wins[id]).map(([id, r]) => ({ id, luzem: r.luzem, r: { x: r.x / 1000, y: r.y / 1000, w: r.w / 1000, h: r.h / 1000 } })).sort((a, b) => a.r.x - b.r.x || a.r.y - b.r.y);
  return {
    slowami: [...pulpitNaNimSlowa(), ...l.map(({ id, r, luzem }) => { const w = L.wins[id], a = adresOkna(id), p = typeOf(w).follows ? R[w.pin || store.sel] : null; return `${t(typeOf(w).name)}${p ? ': ' + p.short : winTitle(id) !== t(typeOf(w).name) ? ': ' + winTitle(id) : ''} (${pulpitGdzie(r)}${luzem ? ', luzem nad innymi' : ''}, ${pulpitProcent(r.w)} na ${pulpitProcent(r.h)}%${a && a.id ? ', rzecz ' + a.id : ''})`; })],
    szkic: l.map(({ id, r }) => [pulpitProcent(r.x) - (r.x < 0.01 ? 1 : 0), pulpitProcent(r.y) - (r.y < 0.01 ? 1 : 0), pulpitProcent(r.w), pulpitProcent(r.h), L.wins[id].type, ...(typeOf(L.wins[id]).follows ? [L.wins[id].pin || store.sel] : [])]),
  };
}
async function pulpitWyslij(sp, nazwa, tekst, zNotatkami, osobno, komu = '', obudz = false) {
  if (sp.id !== store.cur) setSpace(sp.id);
  for (const id of allIds()) { const a = adresOkna(id); if (a && a.zostaw) { const r = await zywaZostaw(a.zostaw); if (!r || !r.ok) return { blad: t('Praca „{0}” nie weszła do domu, więc pulpit też nie.', a.nazwa) }; } }
  for (const w of Object.values(L.wins)) if (w.st && w.st.zywa) { const p = zywaWOknie(w); if (p && p.dom) w.st.zywaDom = p.dom.id; }
  // A window that follows the selected project keeps the project it shows here, because on another desk another one is selected; and it keeps following: the first project chosen by hand
  // there moves it (select, 50-shell.js). Until 25 Dec it stayed nailed for good, and a window that followed and one that was pinned came out of the same desk alike (Astra)
  const L1 = pulpitCzyste(L, zNotatkami); for (const w of Object.values(L1.wins)) if (typeOf(w).follows && !w.pin && R[store.sel]) { w.pin = store.sel; w.odbior = 1; }
  const { slowami, szkic } = pulpitOpis(), nt = zNotatkami ? referencedNotes([sp]) : {};
  const swojeTu = !!(sp.dom || sp.proba); // a desk that came back: his sentence says where it stands now, and what the desk is for stays as it was (until 25 Dec his remark wiped it out)
  const d0 = pulpitC(sp) || {}, dalej = arr(d0.dalej), zrobione = pulpitOdhaczone(sp), uwagi = pulpitUwagi(sp), naCzym = swojeTu ? tekst || d0.na_czym || '' : '';
  const cechy = { nazwa, ...(d0.poco ? { poco: d0.poco } : tekst && !swojeTu ? { poco: tekst.slice(0, 1200) } : {}), ...(naCzym ? { na_czym: naCzym.slice(0, 600) } : {}), ...(dalej.length ? { dalej } : {}), ...(zrobione.length ? { zrobione } : {}), ...(Object.keys(uwagi).length ? { uwagi } : {}), ...(komu ? { komu } : {}), okna: slowami, szkic, slad: pulpitOdcisk(L1), uklad: { v: 1, L: L1, views: viewsOf(L) }, ...(Object.keys(nt).length ? { notatki: nt } : {}) };
  const za = pulpitZaDuzy(cechy, PULPIT_MAX); if (za) return { blad: t('Ten pulpit jest za duży o {0} KB, więc nic nie poszło. Najwięcej miejsca zajmują: {1}.', za.za, za.co) };
  const swoj = sp.dom && !osobno, { status, d } = await pulpitRuch({ co: 'poloz', rodzaj: 'pulpit/1', cechy, ...(swoj ? { rzecz: sp.dom.id, wersja: sp.dom.w } : { obszar: null }) });
  if (!(status >= 200 && status < 300 && d && d.ok !== false && typeof d.rzecz === 'string')) return { zmieniony: status === 409 && swoj, blad: status === 409 && swoj ? t('Ktoś zmienił ten pulpit, zanim go oddałeś.') : t('Dom nie przyjął pulpitu: {0}', String((d && d.blad) || status || t('nie odpowiedział')).slice(0, 160)) };
  sp.dom = { id: d.rzecz, w: d.wersja, nazwa, slad: pulpitSlad(sp), c: pulpitWizyta(cechy, { zmienil: '', zmieniono: new Date().toISOString() }, t('Ty')), ...((sp.dom || sp.proba || {}).karta ? { karta: 'pigulka' } : {}) }; sp.dom.c.moje = uwagi; delete sp.proba; if (tekst && !d0.poco) sp.purpose = tekst.slice(0, 400); if (!sp.preset && sp.name !== nazwa) sp.name = uniqueName(nazwa); PULPITY.kiedy = 0; persist(); renderTabs();
  const agent = komu && komu !== 'ktokolwiek', kroki = dalej.filter(k => uwagi[k] && uwagi[k] !== (d0.moje || {})[k]).map(k => `${dalej.indexOf(k) + 1}. ${k}\n${uwagi[k]}`).join('\n\n'), slowo = [tekst, kroki].filter(Boolean).join('\n\n') || (swoj || agent ? t('Oddaję stanowisko „{0}”.', nazwa) : ''), wola = agent ? (obudz ? '@wake ' : '@') + komu + ' ' : '';
  if (slowo) { await slowoDoMiejsca(nowContext(), wola && !slowo.includes('@' + komu) ? wola + slowo : slowo, { dotyczy: [d.rzecz], nazwy: [nazwa], przy: nazwa }, null); rzCzytaj(true); }
  wizytowka();
  return { id: d.rzecz, wola: slowo ? wlWolane(wola + slowo, wlImiona()) : [] };
}
function pulpitZostaw(id, anchor) {
  const sp = store.spaces.find(x => x.id === id); if (!sp) return;
  if (!miejsceJa) { jtoast(t('Pulpit w domu zostawia właściciel. Tu jesteś gościem.')); return; }
  if (id !== store.cur) setSpace(id);
  let close = null, idzie = false; const oddaje = !!(sp.dom || sp.proba), ile = Object.keys(referencedNotes([sp])).length;
  const inp = h('input', { class: 'jk-in', type: 'text', maxlength: 60, value: (sp.dom && sp.dom.nazwa) || spaceName(sp), 'aria-label': t('Nazwa pulpitu') }), ta = h('textarea', { class: 'jk-in', rows: 3, maxlength: 1200, 'aria-label': oddaje ? t('Co zrobiłem i co dalej') : t('Co tu jest do zrobienia'), placeholder: oddaje ? t('Co zrobiłem, co dalej?') : t('Co tu jest do zrobienia? Puste zostawia sam pulpit.') });
  const nt = h('input', { type: 'checkbox' }), stan = h('small', { class: 'pl-stan', role: 'status' });
  // who gets it: an agent the house can wake, or whoever comes. The one who left it stands chosen
  const agenci = [...(RZ.ucz || [])].filter(([l, rola]) => rola === 'agent' && RZ.budza && RZ.budza.has(l)).map(([l]) => wlZLoginu(l)), skoro = pulpitC(sp), zost = skoro && skoro.autor && !pulpitJego(skoro.autor) ? wlZLoginu(skoro.autor) : '';
  const budze = new Set(agenci); if (zost && !agenci.includes(zost)) agenci.unshift(zost); let komu = agenci.includes(zost) ? zost : 'ktokolwiek'; const obudz = h('input', { type: 'checkbox' }), obudzW = h('label', { class: 'pl-obudz' }, obudz, ' ' + t('obudź od razu (zużyje limit)'));
  const chipy = h('div', { class: 'pl-komu', role: 'group', 'aria-label': t('Kto ma to dostać') }, h('small', { text: t('Dla kogo:') }), ...[...agenci, 'ktokolwiek'].map(a => h('button', { class: 'btn mini', type: 'button', 'aria-pressed': String(a === komu), 'data-k': a, text: a, onclick: e => { komu = a; for (const b of chipy.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b === e.currentTarget)); obudzW.hidden = !budze.has(a); } })));
  obudzW.hidden = !budze.has(komu); // whom the house cannot wake reads it when he comes
  const karteczki = Object.values((L.podloga && L.podloga.d && L.podloga.d.regula && L.podloga.d.regula.dodane) || {}).filter(w => w && w.r === 'notatka').length;
  const wyslij = osobno => {
    if (idzie) return; idzie = true; stan.textContent = t('Zostawiam…'); const proba = !!sp.proba, c0 = pulpitC(sp) || {}, zr = pulpitOdhaczone(sp), koniec = proba || osobno !== true && !!sp.dom && arr(c0.dalej).length > 0 && arr(c0.dalej).every(k => zr.includes(k));
    pulpitWyslij(sp, inp.value.trim() || spaceName(sp), ta.value.trim(), nt.checked, osobno === true, komu, !obudzW.hidden && obudz.checked).then(w => {
      idzie = false;
      /* Jozz, 25 Dec 21:34, after four trials in a row: „za dużop się tych pulpituw narobiło”. What was handed back whole goes from the tabs by itself, and the desk of a trial also from the desks lying in the house: his words went to whoever made it */
      if (w.id && koniec && store.spaces.length > 1) {
        close(); logEv(t('oddane: {0}', inp.value.trim())); if (proba && sp.dom) pulpitRuch({ co: 'odloz', rzecz: sp.dom.id, wersja: 'dowolna', powod: t('próba oddana') }).then(() => { PULPITY.kiedy = 0; }).catch(() => {});
        zamknijPulpit(sp.id, (w.wola.length ? t('Oddane, dostanie to {0}.', w.wola.join(', ')) : t('Oddane.')) + ' ' + (proba ? t('Pulpit próby zniknął z zakładek.') : t('Skończone stanowisko zniknęło z zakładek; w domu leży dalej.'))); return;
      }
      if (w.id) { close(); logEv(t('pulpit w domu: {0}', inp.value.trim())); jtoast((oddaje && osobno !== true ? t('Oddany. Poprzednia wersja też została w domu.') : t('Pulpit leży w domu. Kto go otworzy, zobaczy te same okna.')) + (w.wola.length ? ' ' + t('Słowo o nim czeka na: {0}.', w.wola.join(', ')) : ''), { label: t('Kopiuj link'), act: () => kopiujLink({ id: w.id, nazwa: inp.value.trim() }) }, 12000); return; }
      stan.replaceChildren(w.blad, ...(w.zmieniony ? [' ', h('button', { class: 'btn mini', type: 'button', text: t('Zostaw jako osobny'), onclick: () => wyslij(true) })] : []));
    }).catch(e => { idzie = false; stan.textContent = bezSieci(e).slice(0, 200); });
  };
  if (typeof wlPole === 'function') wlPole(ta);
  const klaw = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.target === inp || e.ctrlKey || e.metaKey)) { e.preventDefault(); wyslij(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } };
  inp.addEventListener('keydown', klaw); ta.addEventListener('keydown', klaw);
  const uw = Object.entries(pulpitUwagi(sp)); // what he wrote at the steps goes along, and he sees it here before it goes
  const pole = rzPole(ta, { wyslij: () => wyslij(), tytul: (oddaje ? t('Oddaj') : t('Zostaw')) + (phone ? '' : ' (Ctrl+Enter)'), najwyzej: () => innerHeight * 0.3 }), { szkic } = pulpitOpis();
  close = showPopover(h('div', { class: 'jk-menu jk-confirm jk-uwaga pl-z', role: 'dialog', 'aria-label': t('Zostaw ten pulpit') },
    h('h3', { text: oddaje ? t('Oddaj ten pulpit') : t('Zostaw ten pulpit') }), h('div', { class: 'pl-gora' }, pulpitMini(szkic), h('p', { text: t('Kto go otworzy, dostanie te same okna, tak samo ułożone i z tym samym w środku, jako nową zakładkę.') })),
    inp, uw.length ? h('div', { class: 'pl-uw' }, h('small', { text: t('Pójdą też Twoje słowa przy krokach:') }), ...uw.map(([k, v]) => h('p', null, h('b', { text: k }), v))) : null, pole, chipy, obudzW, ile || karteczki ? h('label', { class: 'pl-nt' }, nt, ' ' + t('z treścią notatek i karteczek')) : null,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: oddaje ? t('Oddaj') : t('Zostaw'), onclick: () => wyslij() }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }), stan),
    h('small', { class: 'uw-hint', text: t('Zobaczą go agenci i każdy, kto wchodzi do domu.') })), anchor || tabsEl.querySelector('.jk-tab.on') || bar);
  if (oddaje) ta.focus(); else { inp.focus(); inp.select(); } // handed back, it has its name already: he comes with a sentence
}

/* ---------- desks of the house: a picture, a list, a dot on the tab ---------- */
function pulpitMini(szkic, klasa = '', nazwy = false) {
  return h('span', { class: 'pl-mini' + (klasa ? ' ' + klasa : ''), 'aria-hidden': 'true' }, arr(szkic).slice(0, 12).map(([x, y, w, hh, typ, co]) => {
    if (nazwy) return h('i', { style: `left:${+x || 0}%;top:${+y || 0}%;width:${+w || 0}%;height:${+hh || 0}%` }, h('b', { text: t((TYPES[typ] || TYPES.wybor).name) }));
    const o = typ === 'gra' && R[co] ? B.obrazGry(R[co]) : null; // a game shows its own frame: he knows the desk by it before he reads the name
    return h('i', { style: `left:${+x || 0}%;top:${+y || 0}%;width:${+w || 0}%;height:${+hh || 0}%` }, o ? h('img', { src: o.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : w >= 18 && hh >= 26 ? icon((TYPES[typ] || TYPES.wybor).glyph, 14) : null);
  }));
}
function pulpitSzkic(c) {
  if (Array.isArray(c.szkic) && c.szkic.length) return c.szkic.filter(s => Array.isArray(s) && s.length >= 4);
  const typ = o => { const m = String(o.okno || '').toLowerCase(); return Object.keys(TYPES).find(q => q === o.okno || String(TYPES[q].name).toLowerCase() === m) || (o.rzecz ? 'przyrzad' : 'wybor'); };
  const P = pulpitProstokaty(c.okna); if (P.length) return P.map(({ o, r }) => [r.x * 100, r.y * 100, r.w * 100, r.h * 100, typ(o), ...(o.projekt ? [pulpitProjekt(o.projekt)] : [])]);
  const kol = pulpitKolumny(c.kolumny), sz = pulpitUdzialy(kol.map(k => k.szer)), out = []; let x = 0;
  kol.forEach((k, i) => { const wy = pulpitUdzialy(k.okna.map(o => o.wys)); let y = 0; k.okna.forEach((o, j) => { const m = String(o.okno || '').toLowerCase(); out.push([x * 100, y * 100, sz[i] * 100, wy[j] * 100, Object.keys(TYPES).find(q => q === o.okno || String(TYPES[q].name).toLowerCase() === m) || (o.rzecz ? 'przyrzad' : 'wybor'), ...(o.projekt ? [pulpitProjekt(o.projekt)] : [])]); y += wy[j]; }); x += sz[i]; });
  return out;
}
function pulpityCzytaj(sila) {
  if (!hasMiejsce()) return Promise.resolve([]); if (PULPITY.pyta) return PULPITY.pyta; if (!sila && PULPITY.lista && Date.now() - PULPITY.kiedy < 45e3) return Promise.resolve(PULPITY.lista);
  return (PULPITY.pyta = rzGet('/api/srodowisko/spis?rodzaj=pulpit/1&ile=40&pola=id,wersja,autor,zmienil,utworzono,zmieniono,cechy.nazwa,cechy.poco,cechy.szkic,cechy.slad,cechy.kolumny,cechy.okna,cechy.na_czym,cechy.dalej,cechy.zrobione,cechy.komu').then(({ status, d }) => {
    if (status !== 200 || !d || !Array.isArray(d.rzeczy)) return PULPITY.lista || [];
    PULPITY.lista = d.rzeczy.map(r => ({ id: r.id, w: r.wersja, kto: pulpitKto(r.autor), jego: pulpitJego(r.autor), od: Date.parse(r.utworzono) || 0, kiedy: Date.parse(r.zmieniono) || 0, nazwa: lstr((r.cechy || {}).nazwa, 60), poco: lstr((r.cechy || {}).poco, 300), slad: (r.cechy || {}).slad || null, szkic: pulpitSzkic(r.cechy || {}), zmienil: r.zmienil || r.autor, ktoOstatni: pulpitKto(r.zmienil || r.autor), naCzym: lstr((r.cechy || {}).na_czym, 300), dalej: arr((r.cechy || {}).dalej).filter(x => typeof x === 'string').slice(0, 5), gotowe: arr((r.cechy || {}).dalej).length > 0 && arr(r.cechy.dalej).every(k => arr(r.cechy.zrobione).includes(k)), komu: lstr((r.cechy || {}).komu, 40) })); PULPITY.kiedy = Date.now();
    let kropka = false; for (const sp of store.spaces) if (sp.dom) { const p = PULPITY.lista.find(x => x.id === sp.dom.id), tenSam = p && p.slad && p.slad === pulpitSlad(sp); if (tenSam && (p.w > sp.dom.w || sp.dom.slad !== p.slad)) { sp.dom.w = Math.max(p.w, sp.dom.w); sp.dom.slad = p.slad; persist(); } // his other computer gave it back, and this one already shows it
      const n = p && !tenSam && p.w > sp.dom.w ? p.w : 0; if ((sp.dom.nowa || 0) !== n) { if (n) sp.dom.nowa = n; else delete sp.dom.nowa; kropka = true; } }
    if (kropka) { persist(); renderTabs(); }
    const slad = JSON.stringify(PULPITY.lista.map(p => [p.id, p.w, p.nazwa, p.poco])), inne = slad !== PULPITY.slad; PULPITY.slad = slad; if (inne) { PULPITY.rysuj.forEach(f => { try { f(); } catch (e) { console.error(e); } }); pulpityNowe(); } // only who shows desks, and only when they changed: a list repainted under the hand loses his click
    return PULPITY.lista;
  }).catch(() => PULPITY.lista || []).finally(() => { PULPITY.pyta = null; }));
}
/* taken out of the house: nobody finds it any more, and one click puts it back. A tab he made of it stays his */
async function pulpitZabierz(id, nazwa) {
  const idz = async co => { const { d } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + id).catch(() => ({})); return d && d.rzecz ? pulpitRuch({ co, rzecz: id, wersja: d.rzecz.wersja }) : { status: 0 }; }, { status } = await idz('odloz'), ok = status >= 200 && status < 300;
  const domy = store.spaces.filter(s => s.dom && s.dom.id === id).map(s => [s, s.dom]); if (ok) { for (const [s] of domy) delete s.dom; persist(); renderTabs(); PULPITY.kiedy = 0; pulpityCzytaj(true); }
  jtoast(ok ? t('Pulpit „{0}” zabrany z domu.', nazwa) : t('Dom go nie oddał. Spróbuj za chwilę.'), ok ? { label: t('Cofnij'), act: () => idz('przywroc').then(() => { for (const [s, x] of domy) s.dom = x; persist(); renderTabs(); PULPITY.kiedy = 0; pulpityCzytaj(true); }) } : null, 9000);
}
async function pulpityMenu(anchor) {
  const l = await pulpityCzytaj(true);
  openMenu(anchor, [{ head: t('Pulpity w domu') }, ...(l.length ? l.slice(0, 14).map(p => ({ label: p.nazwa, desc: [p.kto, ago(Math.round(p.kiedy / 1000)), p.poco].filter(Boolean).join(' · ').slice(0, 140), icon: 't_wybor', act: () => rzeczZAdresu(p.id) })).concat(miejsceJa ? [{ sep: true }, { label: t('Zabierz któryś z domu…'), icon: 'trash', sub: b => openMenu(b, [{ head: t('Zabierz z domu') }, ...l.slice(0, 14).map(p => ({ label: p.nazwa, desc: [p.kto, ago(Math.round(p.kiedy / 1000))].filter(Boolean).join(' · '), icon: 'trash', act: () => pulpitZabierz(p.id, p.nazwa) }))]) }] : []) : [{ note: t('Jeszcze nikt żadnego nie zostawił. Zakładkę zostawisz z jej menu: „Zostaw ten pulpit…”.') }])]);
}
/* what the menu of a tab says about it (50-shell.js: spaceMenu) */
function pulpitWMenu(sp, anchor) {
  if (!hasMiejsce() || phone && !miejsceJa) return [];
  const d = sp.dom; return [
    (d && d.c && !d.karta) || (sp.proba && !sp.proba.karta) ? { label: t('Pokaż wizytówkę pulpitu'), desc: t('kto zostawił, na czym stoi i co dalej'), icon: 'info', act: () => wizytowkaPokaz(sp) } : null,
    d && d.nowa ? { label: t('Pokaż nowszą wersję'), desc: t('ktoś go przejął i oddał; Twoje okna wrócą z Ctrl+Z'), icon: 'reset', act: () => pulpitNowsza(sp) } : null,
    miejsceJa ? { label: d || sp.proba ? t('Oddaj ten pulpit…') : t('Zostaw ten pulpit…'), desc: d ? (pulpitRuszony(sp) ? t('zmieniłeś go; zapisze się jako następna wersja') : t('nic w nim nie zmieniłeś')) : t('te okna dla agenta albo dla Ciebie na innym komputerze'), icon: 'archive', act: () => pulpitZostaw(sp.id, anchor) } : null,
    d ? { label: t('Kopiuj link do pulpitu'), icon: 'copy', act: () => kopiujLink({ id: d.id, nazwa: d.nazwa || sp.name }) } : null,
    d && miejsceJa ? { label: t('Zabierz go z domu'), desc: t('zakładka zostaje u Ciebie'), icon: 'trash', act: () => pulpitZabierz(d.id, d.nazwa || sp.name) } : null,
    d ? { label: t('Powiedz coś przy tym pulpicie…'), icon: 'flag', act: () => pulpitSlowo(d.id, sp.name) } : null,
  ].filter(Boolean);
}
/* ---------- it comes to where he sits: a card in „Do Ciebie” and under a word about it ---------- */
/* a desk waits for him when somebody else laid its newest version, for him or for whoever comes, and he has no tab that shows that version */
function pulpitCzeka(p) {
  if (miejsceJa !== true || pulpitJego(p.zmienil)) return false;
  const k = p.komu.trim().toLowerCase(); if (k && k !== 'ktokolwiek' && k !== 'jozz' && k !== String(wlWlasciciel()).toLowerCase()) return false;
  return p.kiedy > Date.now() - 14 * DC_DOBA && !store.spaces.some(s => s.dom && s.dom.id === p.id && s.dom.w >= p.w) && !((Date.parse(rzJson(KEY_RZ_WIDZ, {})['pn:' + p.id]) || 0) >= p.kiedy);
}
const pulpityDoMnie = () => (PULPITY.lista || []).filter(pulpitCzeka).slice(0, 4);
const pulpityNieWidziane = () => pulpityDoMnie().filter(p => (Date.parse(pulpitKiedySpojrzal(p.id)) || 0) < p.kiedy);
/* a new one says so once, as a new word does */
function pulpityNowe() {
  if (miejsceJa !== true) return;
  const l = pulpityNieWidziane(), znane = PULPITY.znane;
  PULPITY.znane = new Set((PULPITY.lista || []).map(p => p.id + ':' + p.w));
  if (typeof dcPokaz === 'function') dcPokaz(); if (typeof rzRysuj === 'function') rzRysuj();
  const p = znane && l.find(x => !znane.has(x.id + ':' + x.w)); if (p && !document.hidden) jtoast(t('{0} zostawia Ci stanowisko „{1}”.', p.ktoOstatni, p.nazwa), { label: t('Weź'), act: () => rzeczZAdresu(p.id) }, JT_ZOSTAJE); // a word about his work: it waits its whole time or until its cross
}
function pulpitKarta(p, schowaj) {
  const zdanie = p.naCzym || p.poco, krok = p.dalej[0];
  return h('div', { class: 'pl-karta', 'data-pulpit': p.id },
    pulpitMini(p.szkic, 'z-nazwami', true),
    h('div', { class: 'pl-kt' }, h('b', { text: p.nazwa }), h('small', { text: t('stanowisko · {0} · {1}', p.ktoOstatni, ago(Math.round(p.kiedy / 1000))) }),
      zdanie ? h('p', { text: zdanie }) : null, krok ? h('p', { class: 'pl-krok', text: t('Dalej: {0}', krok) }) : null,
      h('div', { class: 'pl-ruch' }, h('button', { class: 'btn mini pl-wez', type: 'button', text: t('Weź'), onclick: () => rzeczZAdresu(p.id) }), schowaj ? h('button', { class: 'btn mini ghost', type: 'button', text: t('Schowaj'), title: t('Zniknie stąd do następnej wersji. Zostaje w „Pulpity w domu”.'), onclick: () => { pulpitSpojrzal(p.id); pulpitSpojrzal(p.id, 'pn:'); if (typeof dcPokaz === 'function') dcPokaz(); rzRysuj(); } }) : null)));
}
/* above the words to him: the desks that wait and have no word of their own there (55c-rozmowa.js: przypieteEl) */
function pulpityDoMnieEl() {
  const zeSlowem = new Set(typeof slowaDoCiebie === 'function' ? slowaDoCiebie().flatMap(x => arr(x.s.cechy.dotyczy)) : []), l = pulpityDoMnie().filter(p => !zeSlowem.has(p.id)); if (!l.length) return null;
  const el = h('div', { class: 'pl-dla' }, l.map(p => pulpitKarta(p, true)));
  setTimeout(() => { if (el.isConnected && el.offsetWidth && !document.hidden) { let bylo = false; for (const p of l) if ((Date.parse(pulpitKiedySpojrzal(p.id)) || 0) < p.kiedy) { pulpitSpojrzal(p.id); bylo = true; } if (bylo && typeof dcPokaz === 'function') dcPokaz(); } }, 1500);
  return el;
}
/* a word about a desk carries the desk (55c-rozmowa.js: slowoEl). Which things are desks the list of the house knows */
function pulpitPodSlowem(s) {
  const ids = arr(s.cechy.dotyczy); if (!ids.length || !hasMiejsce()) return null;
  if (!PULPITY.wRozmowie) { PULPITY.wRozmowie = true; PULPITY.rysuj.add(() => rzRysuj()); }
  const p = (PULPITY.lista || []).find(x => ids.includes(x.id));
  if (!p) { if (!PULPITY.lista || (Date.now() - PULPITY.kiedy > 8000 && ids.some(id => (rzNazwa(id) || {}).rodzaj === 'pulpit/1'))) pulpityCzytaj(true); return null; }
  return pulpitKarta(p, false);
}
RZECZ_OTWIERA.pulpit = r => (r.odlozone ? null : pulpitOtworz(r));
for (const n of ['jk:akt', 'jk:na-zywo']) document.addEventListener(n, () => { if (!document.hidden && typeof store !== 'undefined' && store && miejsceJa === true && !PULPITY.zaraz) PULPITY.zaraz = setTimeout(() => { PULPITY.zaraz = 0; pulpityCzytaj(true); }, Math.max(1200, 15000 - (Date.now() - PULPITY.kiedy))); });
document.addEventListener('jk:wlasciciel', () => pulpityCzytaj(true));
document.addEventListener('visibilitychange', () => { if (!document.hidden && store && store.spaces.some(s => s.dom)) pulpityCzytaj(); });
setTimeout(() => { if (typeof store !== 'undefined' && store && hasMiejsce()) pulpityCzytaj(); }, 5200); // after the first picture of the page
document.head.append(h('style', { id: 'jk-pl-styl', text: `
.pl-mini{position:relative;display:block;width:132px;aspect-ratio:16/9;flex:none;border-radius:7px;background:color-mix(in srgb,var(--ink) 7%,transparent)}
.pl-mini i{position:absolute;display:grid;place-items:center;box-sizing:border-box;border:1.5px solid var(--plate);border-radius:5px;background:color-mix(in srgb,var(--ink) 15%,var(--plate));color:var(--ink-2);overflow:hidden}
.pl-mini i img{width:100%;height:100%;object-fit:cover}.pl-mini.duza{width:100%}.pl-mini.duza i{border-width:3px;border-radius:9px}.pl-mini.duza svg{width:22px;height:22px}
.pl-mini.z-nazwami i b{font-style:normal;font-weight:600;font-size:9.5px;line-height:1.15;text-align:center;overflow:hidden;max-width:100%;padding:0 2px;color:var(--ink);overflow-wrap:anywhere;hyphens:auto}
.pl-komu{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:8px 0 0}.pl-komu small{color:var(--ink-2)}.pl-komu .btn[aria-pressed=true]{border-color:var(--hand);background:color-mix(in srgb,var(--hand) 18%,var(--plate))}
.pl-dla{display:grid;gap:8px;padding:8px 14px;min-height:0;overflow:auto;align-content:start;flex:0 1 auto}
.pl-karta{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;padding:10px;border:1px solid var(--rule-2);border-radius:10px;background:var(--plate);max-width:560px;margin-top:6px;white-space:normal}.pl-karta .pl-mini{width:168px}.pl-kt{min-width:min(100%,190px);flex:1 1 190px;display:grid;gap:2px}.pl-kt>b{font-size:14px}.pl-kt small{color:var(--ink-3)}.pl-kt p{margin:2px 0 0;font-size:12.5px;line-height:1.4;overflow-wrap:anywhere}.pl-kt .pl-krok{color:var(--ink-2)}.pl-ruch{display:flex;gap:6px;margin-top:6px}
.pl-gora{display:flex;gap:12px;align-items:center;margin:0 0 10px}.pl-gora p{margin:0;font-size:12.5px;line-height:1.4;color:var(--ink-2)}
.pl-z .jk-in[type=text]{width:100%;margin:0 0 8px;box-sizing:border-box}.pl-obudz[hidden]{display:none}.pl-nt,.pl-obudz{display:block;margin:6px 2px 0;font-size:12.5px;color:var(--ink-2)}.pl-stan{color:var(--ink-2)}
.jk-tab .pl-kropka{display:inline-block;width:7px;height:7px;margin-left:6px;border-radius:50%;background:var(--hand);vertical-align:.12em}
@media (max-width:420px){.pl-gora .pl-mini{width:96px}.pl-karta{flex-direction:column}.pl-karta .pl-mini{width:100%}}` }));
