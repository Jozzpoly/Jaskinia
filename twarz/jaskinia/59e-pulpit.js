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
function pulpitCzyste(L0) {
  const L1 = JSON.parse(JSON.stringify(L0)); L1.closed = []; delete L1.slady;
  for (const w of Object.values(L1.wins)) { delete w.link; const st = w.st = w.st && typeof w.st === 'object' ? w.st : {}; for (const k of ['zywa', 'zyweGier', 'zywaGra', 'swiaty', 'nowaPraca']) delete st[k]; if (typeof st.url === 'string') st.url = st.url.replace(/[?#].*$/, ''); }
  return L1;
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
  const W = L0.wins || {}, okno = id => { const w = W[id] || {}, st = w.st || {}, g = st.gosc && st.gosc.id; return [w.type, w.pin || 0, w.title || 0, st.wersja || 0, st.rzecz || 0, st.note || 0, g || String(st.url || '').replace(/[?#].*$/, '') || 0]; };
  const idz = n => (n.t === 'w' ? okno(n.id) : [n.d, Math.round(n.r * 100), idz(n.a), idz(n.b)]), s = JSON.stringify([L0.tree ? idz(L0.tree) : 0, (L0.floats || []).map(f => [okno(f.id), ...[f.x, f.y, f.w, f.h].map(v => Math.round(v * 100))])]);
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return ((a ^ (b >>> 13)) >>> 0).toString(36) + ((b ^ (a >>> 13)) >>> 0).toString(36);
}
/* </pulpit-czyste> */
const pulpitProjekt = x => { const m = String(x || '').toLowerCase(); return m ? Object.keys(R).find(n => n.toLowerCase() === m || String(R[n].short || '').toLowerCase() === m || repoRzeczy()[n] === x) || null : null; };
const pulpitJego = login => wlCzyWlasciciel(login) || login === 'jozz' || login === 'probny-wlasciciel';
const pulpitKto = login => (pulpitJego(login) ? (miejsceJa ? t('Ty') : wlWlasciciel()) : rzZnane(login) || (login ? lstr(login, 30) : ''));
const pulpitId = v => /^[0-9a-hjkmnp-tv-z]{26}$/.test(v);
const pulpitRuch = body => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: uid('jk-pulpit-').replace(/[^A-Za-z0-9_-]/g, '').padEnd(14, '0'), ...body }), signal: AbortSignal.timeout(15000) })
  .then(async r => ({ status: r.status, d: await r.json().catch(() => null) })).catch(e => ({ status: 0, d: { blad: String(e && e.message || e) } }));

/* ---------- opening ---------- */
/* one window from an agent's words. Names as he sees them; what Jaskinia does not know stands as an empty window that says so, and the rest of the desk opens */
async function pulpitOkno(o, nie) {
  const st = o.stan && typeof o.stan === 'object' && !Array.isArray(o.stan) ? clone(o.stan) : {}, repo = pulpitProjekt;
  const typ = x => { const m = String(x || '').trim().toLowerCase(); return m ? Object.keys(TYPES).find(k => k !== 'wybor' && (k === x || String(TYPES[k].name).toLowerCase() === m || String(t(TYPES[k].name)).toLowerCase() === m)) : null; };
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
  let T0 = typ(o.okno); if (!T0) { await readGuests(true); oknaZDomu(); T0 = typ(o.okno); } if (!T0) return pusty(String(o.okno || '?').slice(0, 60));
  const n = o.projekt ? repo(o.projekt) : null; if (o.projekt && !n) nie.push(t('projekt „{0}”', String(o.projekt).slice(0, 40)));
  if (T0 === 'gra' && o.wersja) st.wersja = B.versionsOf(R[n] || {}).find(v => v.commit.startsWith(String(o.wersja)))?.commit || (o.wersja === 'glowna' ? 'glowna' : undefined);
  return okno(T0, { pin: n || null, ...(o.nazwa ? { title: lstr(o.nazwa, 60) } : {}) });
}
async function pulpitUklad(c, nie = []) {
  const u = c.uklad && typeof c.uklad === 'object' ? c.uklad : null;
  if (u && u.L && u.L.wins) {
    if (Object.values(u.L.wins).some(w => w && String(w.type).startsWith(OKNO_PREF))) { await readGuests(); oknaZDomu(); }
    const L1 = layoutFromSaved({ L: u.L, views: u.views, notes: c.notatki }); if (L1) return L1;
  }
  const kol = pulpitKolumny(c.kolumny); if (!kol.length) return null;
  const wins = {}, taken = new Set(), ids = new Map(); let ile = 0;
  for (const k of kol) for (const o of k.okna) { if (++ile > 12) { k.okna.length = k.okna.indexOf(o); break; } const id = newWinId(taken); wins[id] = await pulpitOkno(o, nie); ids.set(o, id); }
  const L1 = { tree: pulpitDrzewo(kol.filter(k => k.okna.length), o => leaf(ids.get(o))), wins, floats: [], max: null, focus: null, stats: {} }; L1.focus = leafIds(L1.tree)[0];
  return validLayout(L1, TYPES) ? L1 : null;
}
async function pulpitOtworz(r) {
  const c = r.cechy || {}, jest = store.spaces.find(s => s.dom && s.dom.id === r.id);
  if (jest) { if (jest.id !== store.cur) setSpace(jest.id); if (r.wersja > jest.dom.w && c.slad && c.slad === pulpitSlad(jest)) { jest.dom.w = r.wersja; jest.dom.slad = c.slad; delete jest.dom.nowa; persist(); renderTabs(); } else if (r.wersja > jest.dom.w) pulpitNowszy(jest, r); return L.focus || leafIds(L.tree)[0]; }
  const nie = [], L1 = await pulpitUklad(c, nie); if (!L1) return null;
  const kto = await pulpitOd(r), sp = addSpace(lstr(c.nazwa, 60) || t('Pulpit'), L1, null, space.id, lstr(c.poco, 400));
  sp.dom = { id: r.id, w: r.wersja, nazwa: lstr(c.nazwa, 60), slad: pulpitSlad(sp) }; persist(); renderTabs();
  logEv(t('pulpit z domu: {0}', sp.name));
  jtoast([kto ? t('Pulpit „{0}”. Zostawia: {1}.', sp.name, kto) : t('Pulpit „{0}”.', sp.name), sp.purpose, nie.length ? t('Tego nie znam: {0}.', nie.join(', ')) : ''].filter(Boolean).join(' '), miejsceJa ? { label: t('Odpowiedz'), act: () => pulpitSlowo(r.id, sp.name) } : null, 20000);
  return leafIds(L1.tree)[0];
}
const pulpitSlowo = (id, nazwa) => uwagaPop(tabsEl.querySelector('.jk-tab.on') || bar, null, { dotyczy: [id], nazwy: [nazwa], przy: t('pulpit „{0}”', nazwa) });
/* who laid the newest version; the thing itself names only who made it */
async function pulpitOd(r) { const { d } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + r.id).catch(() => ({})), h0 = d && arr(d.historia)[0]; return pulpitKto((h0 && h0.kto) || r.zmienil || r.utworzyl || r.autor); }
const pulpitSlad = sp => pulpitOdcisk(sp.L);
const pulpitRuszony = sp => !!(sp.dom && pulpitSlad(sp) !== sp.dom.slad);
/* the other one gave it back changed. His own windows stay until he says so, and Ctrl+Z brings them back */
async function pulpitNowszy(sp, r) {
  const kto = await pulpitOd(r), c = r.cechy || {};
  jtoast([t('„{0}” ma nowszą wersję: {1}.', sp.name, kto || t('ktoś z domu')), lstr(c.poco, 300)].filter(Boolean).join(' '), { label: t('Pokaż ją'), act: () => pulpitWez(sp, r) }, 20000);
}
async function pulpitWez(sp, r) {
  const L1 = await pulpitUklad(r.cechy || {}); if (!L1) { jtoast(t('Tego pulpitu nie umiem otworzyć.')); return; }
  if (sp.id !== store.cur) setSpace(sp.id);
  commit(t('nowsza wersja pulpitu „{0}”', sp.name), () => { for (const k of ['tree', 'wins', 'floats', 'max', 'focus']) L[k] = L1[k]; });
  sp.purpose = lstr((r.cechy || {}).poco, 400); sp.dom = { id: r.id, w: r.wersja, nazwa: lstr((r.cechy || {}).nazwa, 60), slad: pulpitSlad(sp) }; persist(); renderTabs();
}

/* ---------- leaving ---------- */
function pulpitOpis() {
  const rects1 = layoutRects(L.tree, 1000, 1000).wins, W = { ...rects1 }; for (const f of L.floats) W[f.id] = { x: f.x * 1000, y: f.y * 1000, w: f.w * 1000, h: f.h * 1000, luzem: true };
  const l = Object.entries(W).filter(([id]) => L.wins[id]).map(([id, r]) => ({ id, luzem: r.luzem, r: { x: r.x / 1000, y: r.y / 1000, w: r.w / 1000, h: r.h / 1000 } })).sort((a, b) => a.r.x - b.r.x || a.r.y - b.r.y);
  return {
    slowami: l.map(({ id, r, luzem }) => { const w = L.wins[id], a = adresOkna(id), p = typeOf(w).follows ? R[w.pin || store.sel] : null; return `${t(typeOf(w).name)}${p ? ': ' + p.short : winTitle(id) !== t(typeOf(w).name) ? ': ' + winTitle(id) : ''} (${pulpitGdzie(r)}${luzem ? ', luzem nad innymi' : ''}, ${pulpitProcent(r.w)} na ${pulpitProcent(r.h)}%${a && a.id ? ', rzecz ' + a.id : ''})`; }),
    szkic: l.map(({ id, r }) => [pulpitProcent(r.x) - (r.x < 0.01 ? 1 : 0), pulpitProcent(r.y) - (r.y < 0.01 ? 1 : 0), pulpitProcent(r.w), pulpitProcent(r.h), L.wins[id].type, ...(typeOf(L.wins[id]).follows ? [L.wins[id].pin || store.sel] : [])]),
  };
}
async function pulpitWyslij(sp, nazwa, tekst, zNotatkami, osobno) {
  if (sp.id !== store.cur) setSpace(sp.id);
  for (const id of allIds()) { const a = adresOkna(id); if (a && a.zostaw) { const r = await zywaZostaw(a.zostaw); if (!r || !r.ok) return { blad: t('Praca „{0}” nie weszła do domu, więc pulpit też nie.', a.nazwa) }; } }
  for (const w of Object.values(L.wins)) if (w.st && w.st.zywa) { const p = ZYWE.get(w.st.zywa); if (p && p.dom) w.st.zywaDom = p.dom.id; }
  // a window that follows the selected project keeps the project it shows here: on another desk another one is selected
  const L1 = pulpitCzyste(L); for (const w of Object.values(L1.wins)) if (typeOf(w).follows && !w.pin && R[store.sel]) w.pin = store.sel;
  const { slowami, szkic } = pulpitOpis(), nt = zNotatkami ? referencedNotes([sp]) : {};
  const cechy = { nazwa, ...(tekst ? { poco: tekst.slice(0, 1200) } : {}), okna: slowami, szkic, slad: pulpitOdcisk(L1), uklad: { v: 1, L: L1, views: viewsOf(L) }, ...(Object.keys(nt).length ? { notatki: nt } : {}) };
  if (JSON.stringify(cechy).length > PULPIT_MAX) return { blad: t('Ten pulpit jest za duży, żeby go zostawić w domu.') };
  const swoj = sp.dom && !osobno, { status, d } = await pulpitRuch({ co: 'poloz', rodzaj: 'pulpit/1', cechy, ...(swoj ? { rzecz: sp.dom.id, wersja: sp.dom.w } : { obszar: null }) });
  if (!(status >= 200 && status < 300 && d && d.ok !== false && typeof d.rzecz === 'string')) return { zmieniony: status === 409 && swoj, blad: status === 409 && swoj ? t('Ktoś zmienił ten pulpit, zanim go oddałeś.') : t('Dom nie przyjął pulpitu: {0}', String((d && d.blad) || status || t('nie odpowiedział')).slice(0, 160)) };
  sp.dom = { id: d.rzecz, w: d.wersja, nazwa, slad: pulpitSlad(sp) }; if (tekst) sp.purpose = tekst.slice(0, 400); if (!sp.preset && sp.name !== nazwa) sp.name = uniqueName(nazwa); PULPITY.kiedy = 0; persist(); renderTabs();
  if (tekst) await slowoDoMiejsca(nowContext(), tekst, { dotyczy: [d.rzecz], nazwy: [nazwa], przy: nazwa }, null); if (tekst) rzCzytaj(true);
  return { id: d.rzecz, wola: tekst ? wlWolane(tekst, wlImiona()) : [] };
}
function pulpitZostaw(id, anchor) {
  const sp = store.spaces.find(x => x.id === id); if (!sp) return;
  if (!miejsceJa) { jtoast(t('Pulpit w domu zostawia właściciel. Tu jesteś gościem.')); return; }
  if (id !== store.cur) setSpace(id);
  let close = null, idzie = false; const oddaje = !!sp.dom, ile = Object.keys(referencedNotes([sp])).length;
  const inp = h('input', { class: 'jk-in', type: 'text', maxlength: 60, value: (sp.dom && sp.dom.nazwa) || spaceName(sp), 'aria-label': t('Nazwa pulpitu') }), ta = h('textarea', { class: 'jk-in', rows: 3, maxlength: 1200, 'aria-label': t('Co tu jest do zrobienia'), placeholder: t('Co tu jest do zrobienia i dla kogo? @Fable woła Fable. Puste zostawia sam pulpit.') });
  const nt = h('input', { type: 'checkbox' }), stan = h('small', { class: 'pl-stan', role: 'status' });
  const wyslij = osobno => {
    if (idzie) return; idzie = true; stan.textContent = t('Zostawiam…');
    pulpitWyslij(sp, inp.value.trim() || spaceName(sp), ta.value.trim(), nt.checked, osobno === true).then(w => {
      idzie = false;
      if (w.id) { close(); logEv(t('pulpit w domu: {0}', inp.value.trim())); jtoast((oddaje && osobno !== true ? t('Oddany. Poprzednia wersja też została w domu.') : t('Pulpit leży w domu. Kto go otworzy, zobaczy te same okna.')) + (w.wola.length ? ' ' + t('Słowo o nim czeka na: {0}.', w.wola.join(', ')) : ''), { label: t('Kopiuj link'), act: () => kopiujLink({ id: w.id, nazwa: inp.value.trim() }) }, 12000); return; }
      stan.replaceChildren(w.blad, ...(w.zmieniony ? [' ', h('button', { class: 'btn mini', type: 'button', text: t('Zostaw jako osobny'), onclick: () => wyslij(true) })] : []));
    }).catch(e => { idzie = false; stan.textContent = String(e && e.message || e).slice(0, 200); });
  };
  if (typeof wlPole === 'function') wlPole(ta);
  const klaw = e => { e.stopPropagation(); if (e.key === 'Enter' && (e.target === inp || e.ctrlKey || e.metaKey)) { e.preventDefault(); wyslij(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } };
  inp.addEventListener('keydown', klaw); ta.addEventListener('keydown', klaw);
  const pole = rzPole(ta, { wyslij: () => wyslij(), tytul: (oddaje ? t('Oddaj') : t('Zostaw')) + (phone ? '' : ' (Ctrl+Enter)'), najwyzej: () => innerHeight * 0.3 }), { szkic } = pulpitOpis();
  close = showPopover(h('div', { class: 'jk-menu jk-confirm jk-uwaga pl-z', role: 'dialog', 'aria-label': t('Zostaw ten pulpit') },
    h('h3', { text: oddaje ? t('Oddaj ten pulpit') : t('Zostaw ten pulpit') }), h('div', { class: 'pl-gora' }, pulpitMini(szkic), h('p', { text: t('Kto go otworzy, dostanie te same okna, tak samo ułożone i z tym samym w środku, jako nową zakładkę.') })),
    inp, pole, ile ? h('label', { class: 'pl-nt' }, nt, ' ' + t('z treścią notatek z tych okien')) : null,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: oddaje ? t('Oddaj') : t('Zostaw'), onclick: () => wyslij() }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }), stan),
    h('small', { class: 'uw-hint', text: t('Zobaczą go agenci i każdy, kto wchodzi do domu.') })), anchor || tabsEl.querySelector('.jk-tab.on') || bar);
  inp.focus(); inp.select();
}

/* ---------- desks of the house: a picture, a list, a dot on the tab ---------- */
function pulpitMini(szkic, klasa = '') {
  return h('span', { class: 'pl-mini' + (klasa ? ' ' + klasa : ''), 'aria-hidden': 'true' }, arr(szkic).slice(0, 12).map(([x, y, w, hh, typ, co]) => {
    const o = typ === 'gra' && R[co] ? B.obrazGry(R[co]) : null; // a game shows its own frame: he knows the desk by it before he reads the name
    return h('i', { style: `left:${+x || 0}%;top:${+y || 0}%;width:${+w || 0}%;height:${+hh || 0}%` }, o ? h('img', { src: o.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : w >= 18 && hh >= 26 ? icon((TYPES[typ] || TYPES.wybor).glyph, 14) : null);
  }));
}
function pulpitSzkic(c) {
  if (Array.isArray(c.szkic) && c.szkic.length) return c.szkic.filter(s => Array.isArray(s) && s.length >= 4);
  const kol = pulpitKolumny(c.kolumny), sz = pulpitUdzialy(kol.map(k => k.szer)), out = []; let x = 0;
  kol.forEach((k, i) => { const wy = pulpitUdzialy(k.okna.map(o => o.wys)); let y = 0; k.okna.forEach((o, j) => { const m = String(o.okno || '').toLowerCase(); out.push([x * 100, y * 100, sz[i] * 100, wy[j] * 100, Object.keys(TYPES).find(q => q === o.okno || String(TYPES[q].name).toLowerCase() === m) || (o.rzecz ? 'przyrzad' : 'wybor'), ...(o.projekt ? [pulpitProjekt(o.projekt)] : [])]); y += wy[j]; }); x += sz[i]; });
  return out;
}
function pulpityCzytaj(sila) {
  if (!hasMiejsce()) return Promise.resolve([]); if (PULPITY.pyta) return PULPITY.pyta; if (!sila && PULPITY.lista && Date.now() - PULPITY.kiedy < 45e3) return Promise.resolve(PULPITY.lista);
  return (PULPITY.pyta = rzGet('/api/srodowisko/spis?rodzaj=pulpit/1&ile=40&pola=id,wersja,autor,utworzono,zmieniono,cechy.nazwa,cechy.poco,cechy.szkic,cechy.slad,cechy.kolumny').then(({ status, d }) => {
    if (status !== 200 || !d || !Array.isArray(d.rzeczy)) return PULPITY.lista || [];
    PULPITY.lista = d.rzeczy.map(r => ({ id: r.id, w: r.wersja, kto: pulpitKto(r.autor), jego: pulpitJego(r.autor), od: Date.parse(r.utworzono) || 0, kiedy: Date.parse(r.zmieniono) || 0, nazwa: lstr((r.cechy || {}).nazwa, 60), poco: lstr((r.cechy || {}).poco, 300), slad: (r.cechy || {}).slad || null, szkic: pulpitSzkic(r.cechy || {}) })); PULPITY.kiedy = Date.now();
    let kropka = false; for (const sp of store.spaces) if (sp.dom) { const p = PULPITY.lista.find(x => x.id === sp.dom.id), tenSam = p && p.slad && p.slad === pulpitSlad(sp); if (tenSam && (p.w > sp.dom.w || sp.dom.slad !== p.slad)) { sp.dom.w = Math.max(p.w, sp.dom.w); sp.dom.slad = p.slad; persist(); } // his other computer gave it back, and this one already shows it
      const n = p && !tenSam && p.w > sp.dom.w ? p.w : 0; if ((sp.dom.nowa || 0) !== n) { if (n) sp.dom.nowa = n; else delete sp.dom.nowa; kropka = true; } }
    if (kropka) { persist(); renderTabs(); }
    const slad = JSON.stringify(PULPITY.lista.map(p => [p.id, p.w, p.nazwa, p.poco])), inne = slad !== PULPITY.slad; PULPITY.slad = slad; if (inne) PULPITY.rysuj.forEach(f => { try { f(); } catch (e) { console.error(e); } }); // only who shows desks, and only when they changed: a list repainted under the hand loses his click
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
    d && d.nowa ? { label: t('Pokaż nowszą wersję'), desc: t('ktoś go przejął i oddał; Twoje okna wrócą z Ctrl+Z'), icon: 'reset', act: async () => { const { d: o } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + d.id).catch(() => ({})); if (o && o.rzecz) pulpitWez(sp, o.rzecz); } } : null,
    miejsceJa ? { label: d ? t('Oddaj ten pulpit…') : t('Zostaw ten pulpit…'), desc: d ? (pulpitRuszony(sp) ? t('zmieniłeś go; zapisze się jako następna wersja') : t('nic w nim nie zmieniłeś')) : t('te okna dla agenta albo dla Ciebie na innym komputerze'), icon: 'archive', act: () => pulpitZostaw(sp.id, anchor) } : null,
    d ? { label: t('Kopiuj link do pulpitu'), icon: 'copy', act: () => kopiujLink({ id: d.id, nazwa: d.nazwa || sp.name }) } : null,
    d && miejsceJa ? { label: t('Zabierz go z domu'), desc: t('zakładka zostaje u Ciebie'), icon: 'trash', act: () => pulpitZabierz(d.id, d.nazwa || sp.name) } : null,
    d ? { label: t('Powiedz coś przy tym pulpicie…'), icon: 'flag', act: () => pulpitSlowo(d.id, sp.name) } : null,
  ].filter(Boolean);
}
RZECZ_OTWIERA.pulpit = r => (r.odlozone ? null : pulpitOtworz(r));
document.addEventListener('visibilitychange', () => { if (!document.hidden && store && store.spaces.some(s => s.dom)) pulpityCzytaj(); });
setTimeout(() => { if (typeof store !== 'undefined' && store && hasMiejsce()) pulpityCzytaj(); }, 5200); // after the first picture of the page
document.head.append(h('style', { id: 'jk-pl-styl', text: `
.pl-mini{position:relative;display:block;width:132px;aspect-ratio:16/9;flex:none;border-radius:7px;background:color-mix(in srgb,var(--ink) 7%,transparent)}
.pl-mini i{position:absolute;display:grid;place-items:center;box-sizing:border-box;border:1.5px solid var(--plate);border-radius:5px;background:color-mix(in srgb,var(--ink) 15%,var(--plate));color:var(--ink-2);overflow:hidden}
.pl-mini i img{width:100%;height:100%;object-fit:cover}.pl-mini.duza{width:100%}.pl-mini.duza i{border-width:3px;border-radius:9px}.pl-mini.duza svg{width:22px;height:22px}
.pl-gora{display:flex;gap:12px;align-items:center;margin:0 0 10px}.pl-gora p{margin:0;font-size:12.5px;line-height:1.4;color:var(--ink-2)}
.pl-z .jk-in[type=text]{width:100%;margin:0 0 8px;box-sizing:border-box}.pl-nt{display:block;margin:6px 2px 0;font-size:12.5px;color:var(--ink-2)}.pl-stan{color:var(--ink-2)}
.jk-tab .pl-kropka{display:inline-block;width:7px;height:7px;margin-left:6px;border-radius:50%;background:var(--hand);vertical-align:.12em}
@media (max-width:420px){.pl-gora .pl-mini{width:96px}}` }));
