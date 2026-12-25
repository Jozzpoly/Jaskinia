/* ---------- all desks at a glance, and Alt+Tab (24/25 Dec 2026) ----------
   Jozz, 17 Dec: „każda indywidualna akcja czy kampanie może wymagać od nas własnie tego aby odpowiednio dobrać okna, narzedzia i cały workspace” and „to aby w tym
   wszystkim muc sie połapać odnaleść i dobrze czuc od tego zależy czy ten workspace da nam skrzydła czy będzie ograniczeniem”. Until that night the layers icon gave a list
   of names with a number of windows. Now every desk stands as a picture of itself: the windows where they stand, the icons of its desk, the background. Nothing is
   photographed and nothing is asked of the network: a picture is drawn from the layout, the same numbers that draw the screen. */
const WSZ = { el: null, siatka: null, obce: null, filtrEl: null, filtr: '', zazn: null, nazwa: null, klik: 0, barwy: null, obs: null };
const wszAsp = () => (phone ? 4 / 3 : (stage.clientWidth || 1600) / (stage.clientHeight || 900));
const wszScena = () => (phone ? { w: 1600, h: 1200 } : { w: stage.clientWidth || 1600, h: stage.clientHeight || 900 });

/* ---- one step of history for a move that touches more than one tab: Ctrl+Z takes it back from any of them, also from the overlay ----
   Every tab it touched has the step; the first Ctrl+Z does it, and in the others it is stepped over. `okno`: a window went from tab to tab (50-shell.js) */
function krokWspolny(label, cofnij, karty = [], { ponow = null, okno = false } = {}) {
  const k = { done: false, okno, cofnij() { if (k.done) return false; k.done = true; cofnij(); logEv(t('cofnięte: {0}', label)); jtoast(t('Cofnięte: {0}', label)); wszRysuj(); return true; },
    ponow: ponow && (() => { if (!k.done) return false; k.done = false; ponow(); logEv(t('ponowione: {0}', label)); jtoast(t('Ponowione: {0}', label)); wszRysuj(); return true; }) };
  for (const id of new Set([store.cur, ...karty])) { if (!store.spaces.some(s => s.id === id)) continue; const hh = hist[id] || (hist[id] = { undo: [], redo: [] }); hh.undo.push({ label, razem: k, t: Date.now() }); if (hh.undo.length > 120) hh.undo.shift(); hh.redo = []; }
  logEv(label); updateUndoUI(); return k;
}
const winTitle0 = w => nazwaOkna(w);

/* ---- the picture of one tab ---- */
const wszProjekt = w => { const n = w.pin || (typeOf(w).follows || w.type === 'gra' ? store.sel : null); return n && R[n] ? R[n] : null; };
/* the picture of a work or a tool, the same its tile on a desk has (startObraz, 54b-na-starcie.js); read once, put in when it comes */
const WSZ_OBRAZY = new Map();
function wszObrazRzeczy(wpis, gdzie) {
  if (!wpis || wpis.r !== 'rzecz' || !['siedlisko', 'gosc'].includes(wpis.k)) return null;
  const k = wpis.id; if (!WSZ_OBRAZY.has(k)) WSZ_OBRAZY.set(k, startObraz(wpis).catch(() => null).then(o => { WSZ_OBRAZY.set(k, o); return o; }));
  const o = WSZ_OBRAZY.get(k); if (typeof o === 'string') return o;
  if (o && o.then) o.then(src => { const el = src && WSZ.el && gdzie(); if (el) el.replaceChildren(h('img', { src, alt: '', decoding: 'async', draggable: 'false' })); }); return null;
}
const wszWpis = w => { const st = (trzymaPrace(w) && w.st) || {}, p = st.zywaDom || (st.praca && st.praca.id); return p ? { r: 'rzecz', k: 'siedlisko', id: p } : st.gosc && st.gosc.id ? { r: 'rzecz', k: 'gosc', id: st.gosc.id } : null; };
function wszOknoMini(id, w, r, klasa, zywe) { // zywe: a desk of his, whose windows may be on the screen now; a saved pattern has windows of the same names that show something else
  const p = wszProjekt(w), o = p && (w.type === 'gra' || w.type === 'karta') && B.obrazGry(p), nazwa = nazwaOkna(w), pelna = nazwa + (p && !nazwa.includes(p.short) ? ': ' + p.short : '');
  const tr = h('span', { class: 'wsz-tr' }, o ? h('img', { src: o.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : icon(typeOf(w).glyph, 18, 'wsz-zn'));
  const el = h('div', { class: 'wsz-win' + klasa, 'data-win': id, 'data-typ': w.type, 'data-n': pelna.toLowerCase(), title: pelna, style: `left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%` },
    h('span', { class: 'wsz-gl' }, icon(typeOf(w).glyph, 11), h('b', { text: w.type === 'gra' && p ? p.short : nazwa })),
    tr); if (zywe && w.type !== 'gra') miniWstaw(id, () => WSZ.el && tr); if (!o) { const src = wszObrazRzeczy(wszWpis(w), () => tr); if (src) tr.replaceChildren(h('img', { src, alt: '', decoding: 'async', draggable: 'false' })); } return el;
}
function wszOkna(sp, zywe = false) {
  const L1 = sp.L, { w: W, h: Hh } = wszScena(), proc = r => ({ x: +(r.x / W * 100).toFixed(2), y: +(r.y / Hh * 100).toFixed(2), w: +(r.w / W * 100).toFixed(2), h: +(r.h / Hh * 100).toFixed(2) });
  const siatka = L1.tree ? layoutRects(L1.tree, W, Hh).wins : {}, out = [];
  if (L1.max && L1.wins[L1.max]) return [wszOknoMini(L1.max, L1.wins[L1.max], { x: 0, y: 0, w: 100, h: 100 }, ' cale', zywe)];
  for (const [id, r] of Object.entries(siatka)) if (L1.wins[id]) out.push(wszOknoMini(id, L1.wins[id], proc(r), '', zywe));
  for (const f of L1.floats) if (L1.wins[f.id] && !f.przy) out.push(wszOknoMini(f.id, L1.wins[f.id], proc(floatPx(f, W, Hh)), ' luzem', zywe));
  return out;
}
/* the view behind the window as it is this very hour, painted once for all desks that have it, by the same hand as the big one (przestrzen/tlo.mjs) */
function wszNiebo() {
  if (!WSZ.tlo) return null; const { w: W, h: Hh } = wszScena(), k = Math.round(Date.now() / 6e5) + ' ' + (W / Hh).toFixed(2); if (WSZ.niebo && WSZ.niebo.k === k) return WSZ.niebo.src;
  try { const c = h('canvas', { width: 480, height: Math.round(480 * Hh / W) }); WSZ.tlo.malujZaOknem(c.getContext('2d'), c.width, c.height, new Date()); WSZ.niebo = { k, src: c.toDataURL('image/webp', 0.85) }; return WSZ.niebo.src; } catch { return null; }
}
/* the desk under the windows, when the tab has one: its background and its things as small plates, where the hand put them */
function wszPulpit(sp) {
  const P = sp.L.podloga; if (!P) return [];
  const d = P.d || {}, regula = d.regula || {}, u = d.uklad || {}, { w: W, h: Hh } = wszScena(), H1 = Math.max(1, Hh - 30), tlo = h('div', { class: 'wsz-tlo' }), T = regula.tlo;
  if (T && T.r === 'barwa' && WSZ.barwy && WSZ.barwy[T.b]) { const [, kat, j, c] = WSZ.barwy[T.b]; tlo.style.backgroundImage = `linear-gradient(${kat}deg, light-dark(${j[0]}, ${c[0]}), light-dark(${j[1]}, ${c[1]}))`; }
  else if (T && T.r === 'gra' && R[T.repo] && B.obrazGry(R[T.repo])) tlo.style.backgroundImage = `url("${B.obrazGry(R[T.repo]).src}")`;
  else if (T && T.r === 'okno') { const n = wszNiebo(); if (n) { tlo.style.backgroundImage = `url("${n}")`; tlo.style.backgroundSize = 'cover'; } else tlo.classList.add('niebo'); }
  const rzeczy = Object.entries(u.miejsca || {}).map(([id, m]) => {
    if (!m || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
    const wpis = (regula.dodane || {})[id], ww = m.w || m.szer || 106, hh = m.h || m.wys || 72, p = wpis ? (wpis.r === 'gra' ? R[wpis.repo] : null) : R[id] || R[Object.keys(repoRzeczy()).find(n => repoRzeczy()[n] === id)], o = p && B.obrazGry(p);
    const nazwa = (wpis && (wpis.moja || wpis.n || wpis.tekst)) || (p && p.short) || '';
    const ik = h('i', { class: 'wsz-ik' + (wpis ? ' r-' + wpis.r : ''), 'data-n': String(nazwa).toLowerCase().slice(0, 60), style: `left:${((m.x - ww / 2) / W * 100).toFixed(2)}%;top:${((m.y - hh / 2) / Hh * 100).toFixed(2)}%;width:${(ww / W * 100).toFixed(2)}%;height:${(hh / H1 * H1 / Hh * 100).toFixed(2)}%` },
      o ? h('img', { src: o.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }) : h('span', { text: String(nazwa).trim().slice(0, 1).toUpperCase() })); const src = o ? null : wszObrazRzeczy(wpis, () => ik); if (src) ik.replaceChildren(h('img', { src, alt: '', decoding: 'async', draggable: 'false' })); return ik;
  }).filter(Boolean);
  if (P.start && !rzeczy.length) for (let i = 0; i < 12; i++) rzeczy.push(h('i', { class: 'wsz-ik duch', style: `left:${2 + Math.floor(i / 4) * 8}%;top:${5 + (i % 4) * 20}%;width:6.5%;height:14%` }));
  return [tlo, ...rzeczy, h('i', { class: 'wsz-pas' })];
}
function wszKafel(sp) {
  const n = leafIds(sp.L.tree).length + sp.L.floats.filter(f => !f.przy).length, sch = (sp.L.closed || []).length;
  const k = h('div', { class: 'wsz-k' + (sp.id === store.cur ? ' tu' : '') + (WSZ.zazn === sp.id ? ' zazn' : ''), 'data-sp': sp.id, role: 'option', 'aria-selected': String(WSZ.zazn === sp.id), 'aria-label': spaceName(sp) },
    h('div', { class: 'wsz-mini' + (sp.L.podloga ? ' pulpit' : '') }, ...wszPulpit(sp), ...wszOkna(sp, true)),
    store.spaces.length > 1 ? h('button', { class: 'wsz-x', type: 'button', title: t('Zamknij pulpit „{0}” (do kosza; Ctrl+Z oddaje)', spaceName(sp)), 'aria-label': t('Zamknij pulpit „{0}”', spaceName(sp)) }, icon('close', 13)) : null,
    h('div', { class: 'wsz-pod' }, h('span', { class: 'wsz-nazwa', title: t('Dwuklik: zmień nazwę'), text: spaceName(sp) }), h('small', { text: tn(n, 'okno', 'okna', 'okien') + (sch ? ' · ' + t('schowane: {0}', sch) : '') + (glRodzic(sp.id) ? ' · ' + t('leży na: {0}', spaceName(glRodzic(sp.id))) : '') })));
  return k;
}
const wszPustyKafel = () => h('div', { class: 'wsz-k nowy' + (WSZ.zazn === '+' ? ' zazn' : ''), 'data-sp': '+', role: 'option', 'aria-label': t('Pusty pulpit') },
  h('div', { class: 'wsz-mini' }, icon('plus', 26)), h('div', { class: 'wsz-pod' }, h('span', { class: 'wsz-nazwa', text: t('Pusty pulpit') }), h('small', { text: t('nowa zakładka, czysta') })));

/* ---- what he has saved, as pictures ----
   Jozz, 18 Nov: „Presety bedę robił ja sam”, and 21:34: he takes a default, copies it, names it his own, saves what he likes and comes back. Saving was there (Ctrl+S), but the saved ones stood as a list of names in Settings.
   Here a picture of a desk dropped on the row stays there, and a click on one makes a new desk from it. Two sides of one desk that did not go together (pulpitDoZapisanych: „zp” and a short sum) are no patterns: they wait in Settings.
   His own id is „z” and the clock, so for 47 seconds in every 28 minutes it begins with „zp” too, and is longer (the second line, 25 Dec: such a pattern was nowhere to be seen) */
const wszWzoryLista = () => store.saved.filter(x => x.kind === 'space' && !/^zp[0-9a-z]{1,7}$/.test(x.id) && obj(x.data).L && validLayout(x.data.L, TYPES)).slice(0, 60);
function wszWzoryRysuj() {
  if (!WSZ.el) return; const l = wszWzoryLista(), byl = WSZ.wzory.querySelector('.wsz-obce-r')?.scrollLeft || 0;
  fill(WSZ.wzory, h('span', { class: 'wsz-h', text: t('Twoje wzory') }), l.length ? h('div', { class: 'wsz-obce-r' }, l.map(x => { const sp = { id: x.id, name: x.name, L: x.data.L };
    return h('button', { class: 'wsz-ob wz' + (x.id === WSZ.nowyWzor ? ' nowy' : ''), type: 'button', 'data-wz': x.id, 'data-n': String(x.name).toLowerCase(), title: t('Nowy pulpit z „{0}”. Prawy klik: nazwa, usuń', x.name), onclick: () => wszZWzoru(x.id), oncontextmenu: e => { e.preventDefault(); e.stopPropagation(); wszWzorMenu(x.id, e.currentTarget, { x: e.clientX, y: e.clientY }); } },
      h('span', { class: 'wsz-mini' + (sp.L.podloga ? ' pulpit' : '') }, ...wszPulpit(sp), ...wszOkna(sp)), h('span', { class: 'wsz-ob-t' }, h('b', { text: x.name }), h('small', { text: ago(Math.round(x.at / 1000)) }))); }))
    : h('span', { class: 'wsz-zacheta', text: phone ? t('Przytrzymaj pulpit i wybierz „Zapisz jako wzór”.') : t('Upuść tu obrazek pulpitu, a jednym klikiem zrobisz z niego następny.') }));
  const r = WSZ.wzory.querySelector('.wsz-obce-r'); if (r) r.scrollLeft = byl; const n = WSZ.wzory.querySelector('.nowy'); if (n) n.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function wszZapiszWzor(id) {
  const sp = store.spaces.find(s => s.id === id); if (!sp) return; const it = saveSpaceState(sp, wszWolnaNazwa(spaceName(sp))); WSZ.nowyWzor = it.id;
  const oddaj = () => { const i = store.saved.findIndex(x => x.id === it.id); if (i >= 0) { store.saved.splice(i, 1); persist(); } wszWzoryRysuj(); }, krok = krokWspolny(t('wzór „{0}”', it.name), oddaj, [], { ponow: () => { store.saved.unshift(it); persist(); wszWzoryRysuj(); } });
  wszWzoryRysuj(); jtoast(t('„{0}” jest wzorem: klik zrobi z niego nowy pulpit.', it.name), { label: t('Cofnij'), act: () => { krok.cofnij(); updateUndoUI(); } });
}
const wszWolnaNazwa = n => { const sa = new Set(store.saved.map(x => x.name)); let v = n, i = 2; while (sa.has(v)) v = n + ' ' + i++; return v; };
function wszZWzoru(id) { const mini = WSZ.wzory.querySelector(`[data-wz="${id}"] .wsz-mini`), sp = openSaved(id); if (sp) wszZamknij(mini); }
function wszWzorMenu(id, anchor, at) {
  const x = store.saved.find(s => s.id === id); if (!x) return;
  openMenu(anchor, [{ head: x.name }, { label: t('Nowy pulpit z tego wzoru'), icon: 'plus', act: () => wszZWzoru(id) }, { label: t('Zmień nazwę'), icon: 'pencil', act: () => promptPop(anchor, t('Nazwa wzoru'), x.name, v => { if (v && v.trim()) { x.name = v.trim().slice(0, 60); persist(); wszWzoryRysuj(); } }) }, { sep: true },
    { label: t('Usuń wzór (do kosza)'), icon: 'trash', danger: true, act: () => { let tr = null; const usun = () => { const y = store.saved.find(q => q.id === id); if (!y) return; store.saved.splice(store.saved.indexOf(y), 1); tr = toTrash('saved', y.name, y); wszWzoryRysuj(); }; usun(); if (!tr) return; krokWspolny(t('usunięcie wzoru „{0}”', x.name), () => { if (restoreTrash(tr.id)) wszWzoryRysuj(); }, [], { ponow: usun }); jtoast(t('Wzór „{0}” jest w koszu. Ctrl+Z oddaje.', x.name)); } }], at);
}

/* ---- desks agents left in the house (59e-pulpit.js) ---- */
const wszObceLista = () => (PULPITY.lista || []).filter(p => !p.jego && !store.spaces.some(s => s.dom && s.dom.id === p.id)).slice(0, 8);
function wszObceRysuj() {
  if (!WSZ.el) return;
  const l = hasMiejsce() ? wszObceLista() : [];
  WSZ.obce.hidden = !l.length;
  fill(WSZ.obce, h('span', { class: 'wsz-h', text: t('Zostawione przez agentów') }), h('div', { class: 'wsz-obce-r' }, l.map(p => h('button', { class: 'wsz-ob', type: 'button', 'data-dom': p.id, 'data-n': String(p.nazwa).toLowerCase(), title: [p.nazwa, p.poco].filter(Boolean).join('\n'), onclick: () => { wszZamknij(); rzeczZAdresu(p.id); } },
    h('span', { class: 'wsz-mini' }, (p.szkic || []).map(([x, y, w, hh, typ, repo]) => wszOknoMini('', { type: TYPES[typ] ? typ : 'wybor', pin: repo || null, st: {} }, { x, y, w, h: hh }, ''))),
    h('span', { class: 'wsz-ob-t' }, h('b', { text: p.nazwa || t('Pulpit') }), h('small', { text: [p.kto, ago(Math.round(p.kiedy / 1000))].filter(Boolean).join(' · ') }))))));
}

/* ---- the grid: as big as the screen lets them be ---- */
function wszRozmiar() {
  if (!WSZ.el) return;
  const s = WSZ.siatka, st = getComputedStyle(s), ile = s.children.length, W = s.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) - 1, Hh = s.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom), g = 26, cap = 46; // the room inside: counted with the padding, the fourth column fell to the next row
  if (!ile || !W) return;
  if (phone) { s.style.setProperty('--wsz-w', Math.floor((W - 12) / 2) + 'px'); return; }
  const a = wszAsp(); let best = 150;
  for (let c = 1; c <= ile; c++) { const r = Math.ceil(ile / c), w = Math.min((W - (c - 1) * g) / c, ((Hh - r * cap - (r - 1) * g) / r) * a); if (w > best) best = w; }
  s.style.setProperty('--wsz-w', Math.floor(Math.min(best, Math.min(560, W))) + 'px');
}
function wszRysuj() {
  if (!WSZ.el || WSZ.nazwa) return;
  if (WSZ.zazn !== '+' && !store.spaces.some(s => s.id === WSZ.zazn)) WSZ.zazn = store.cur;
  const sc = WSZ.siatka.scrollTop;
  WSZ.siatka.style.setProperty('--wsz-asp', wszAsp().toFixed(3));
  fill(WSZ.siatka, store.spaces.map(wszKafel), wszPustyKafel());
  wszWzoryRysuj(); wszObceRysuj(); wszRozmiar(); wszFiltr(false); WSZ.siatka.scrollTop = sc;
}
function wszFiltr(przeskocz = true) {
  const q = WSZ.filtr.trim().toLowerCase();
  WSZ.filtrEl.textContent = WSZ.filtr || t(phone ? 'Dotknij pulpit, żeby przejść; przytrzymaj, żeby zmienić' : 'Pisz, żeby znaleźć · strzałki i Enter · Delete zamyka · Esc wraca');
  WSZ.filtrEl.classList.toggle('pisze', !!WSZ.filtr);
  let pierwszy = null, jest = false;
  for (const k of WSZ.siatka.querySelectorAll('.wsz-k:not(.nowy)')) {
    const sp = store.spaces.find(s => s.id === k.dataset.sp), poNazwie = !!q && spaceName(sp).toLowerCase().includes(q);
    let trafia = 0; for (const e of k.querySelectorAll('[data-n]')) { const tak = !!q && e.dataset.n.includes(q); e.classList.toggle('trafione', tak); if (tak) trafia++; }
    const ok = !q || poNazwie || trafia > 0; k.classList.toggle('nie', !ok);
    if (ok && !pierwszy) pierwszy = k.dataset.sp;
    if (ok && k.dataset.sp === WSZ.zazn) jest = true;
  }
  for (const k of WSZ.el.querySelectorAll('.wsz-ob')) k.classList.toggle('nie', !!q && !String(k.dataset.n).includes(q));
  if (przeskocz && q && !jest && pierwszy) wszZaznacz(pierwszy);
}
function wszZaznacz(id) {
  WSZ.zazn = id;
  for (const k of WSZ.siatka.children) { const tak = k.dataset.sp === id; k.classList.toggle('zazn', tak); k.setAttribute('aria-selected', String(tak)); if (tak) k.scrollIntoView({ block: 'nearest' }); }
}

/* ---- the scene shrinks into its picture, and the chosen picture grows into the scene ---- */
function wszPrzejscie(mini, wejscie) {
  if (ruchMniej() || !mini || !WSZ.el.animate) return 0;
  const s = stageRect(), m = mini.getBoundingClientRect(), g = WSZ.siatka.getBoundingClientRect(); if (!m.width || !s.width) return 0;
  const k = s.width / m.width, tx = s.left - g.left - (m.left - g.left) * k, ty = s.top - g.top - (m.top - g.top) * k;
  const duzy = { transform: `translate(${tx}px, ${ty}px) scale(${k})` }, maly = { transform: 'none' }, ms = 210, o = { duration: ms, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' };
  WSZ.siatka.style.transformOrigin = '0 0';
  WSZ.siatka.animate(wejscie ? [duzy, maly] : [maly, duzy], o);
  WSZ.el.animate(wejscie ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], wejscie ? { ...o, duration: 140 } : { ...o, delay: 60, duration: ms - 60 });
  return ms;
}
const wszMini = id => WSZ.siatka.querySelector(`.wsz-k[data-sp="${id}"] .wsz-mini`);
function wszZamknij(mini = null) {
  const el = WSZ.el; if (!el) return;
  clearTimeout(WSZ.klik); wszNazwaKoniec(true); closeMenus();
  const ms = wszPrzejscie(mini || wszMini(store.cur), false);
  WSZ.el = null; MINI.kolejka.length = 0; WSZ.obs?.disconnect(); PULPITY.rysuj.delete(wszObceRysuj); el.classList.add('wychodzi');
  if (ms) setTimeout(() => el.remove(), ms); else el.remove();
}
function wszPrzejdz(id, win) {
  if (!WSZ.el) return;
  if (id === '+') return wszNowy();
  const sp = store.spaces.find(s => s.id === id); if (!sp) return;
  const mini = wszMini(id);
  if (id !== store.cur) setSpace(id);
  if (win && L.wins[win]) { if (phone) phoneSwitch(win); else { focusWin(win); if (isFloat(win)) raiseFloat(win); if (L.max && L.max !== win) toggleMax(win); } }
  wszZamknij(mini);
}
function wszNowy() {
  wszZamknij();
  krokNowego(store.cur, () => nowyPulpit());
}
function wszUsun(id) {
  const i = store.spaces.findIndex(s => s.id === id); if (i < 0 || store.spaces.length < 2) return;
  const sp = store.spaces[i], nazwa = spaceName(sp), bylem = store.cur;
  const tr = deleteSpace(id, true); if (!tr) return;
  const krok = krokWspolny(t('zamknięcie pulpitu „{0}”', nazwa), () => { const cur = store.cur; if (restoreTrash(tr.id)) { if (bylem !== id && store.spaces.some(s => s.id === cur)) setSpace(cur); } });
  jtoast(t('Pulpit „{0}” zamknięty: leży w koszu.', nazwa), { label: t('Cofnij'), act: () => { krok.cofnij(); updateUndoUI(); } });
  WSZ.zazn = (store.spaces[Math.min(i, store.spaces.length - 1)] || {}).id; wszRysuj();
}
function wszPrzestaw(id, na) {
  const i = store.spaces.findIndex(s => s.id === id), j = Math.max(0, Math.min(store.spaces.length - 1, na));
  if (i < 0 || i === j) return;
  const bylo = store.spaces.map(s => s.id), [sp] = store.spaces.splice(i, 1);
  store.spaces.splice(j, 0, sp); renderTabs(); persist();
  krokWspolny(t('kolejność pulpitów'), () => { const m = x => { const n = bylo.indexOf(x.id); return n < 0 ? bylo.length : n; }; store.spaces.sort((a, b) => m(a) - m(b)); renderTabs(); persist(); });
  wszRysuj();
}
function wszNazwaKoniec(zapisz) {
  const n = WSZ.nazwa; if (!n) return; WSZ.nazwa = null;
  const v = n.inp.value.trim().slice(0, 60), bylo = n.sp.name;
  if (zapisz && v && v !== spaceName(n.sp)) { n.sp.name = v; renderTabs(); persist(); krokWspolny(t('nazwa pulpitu „{0}”', v), () => { n.sp.name = bylo; renderTabs(); persist(); }); }
  wszRysuj();
}
function wszNazwij(id) {
  clearTimeout(WSZ.klik);
  const sp = store.spaces.find(s => s.id === id), el = WSZ.siatka.querySelector(`.wsz-k[data-sp="${id}"] .wsz-nazwa`); if (!sp || !el) return;
  const inp = h('input', { class: 'wsz-in', value: spaceName(sp), maxlength: 60, 'aria-label': t('Nazwa pulpitu') });
  el.replaceWith(inp); WSZ.nazwa = { sp, inp };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); wszNazwaKoniec(true); } else if (e.key === 'Escape') { e.preventDefault(); wszNazwaKoniec(false); } });
  inp.addEventListener('blur', () => wszNazwaKoniec(true));
  inp.focus(); inp.select();
}
function wszMenu(id, anchor, at) {
  const sp = store.spaces.find(s => s.id === id), i = store.spaces.indexOf(sp); if (!sp) return;
  openMenu(anchor, [{ head: spaceName(sp) },
    { label: t('Przejdź tutaj'), icon: 'arrowR', act: () => wszPrzejdz(id) },
    { label: t('Zmień nazwę'), icon: 'pencil', act: () => wszNazwij(id) },
    { label: t('Powiel'), icon: 'copy', act: () => { const cur = store.cur, n = krokNowego(cur, () => powielPulpit(sp)); setSpace(cur); WSZ.zazn = n.id; wszRysuj(); } },
    { label: t('Zapisz jako wzór'), desc: t('stanie niżej, a klik zrobi z niego nowy pulpit'), icon: 'save', act: () => wszZapiszWzor(id) },
    i > 0 ? { label: t('Przesuń wcześniej'), icon: 'arrowL', act: () => wszPrzestaw(id, i - 1) } : null,
    i < store.spaces.length - 1 ? { label: t('Przesuń dalej'), icon: 'arrowR', act: () => wszPrzestaw(id, i + 1) } : null,
    { sep: true }, { label: t('Zamknij pulpit (do kosza)'), icon: 'trash', danger: true, disabled: store.spaces.length < 2, act: () => wszUsun(id) },
  ], at);
}

/* ---- the hand ---- */
function wszReka(e) {
  if (e.button !== 0) return;
  const k = e.target.closest('.wsz-k'); if (!k || k.dataset.sp === '+' || e.target.closest('.wsz-x, input')) return;
  const sx = e.clientX, sy = e.clientY, id = k.dataset.sp, win = e.target.closest('.wsz-win');
  if (e.pointerType === 'touch') { // a finger scrolls; held in place it opens the menu
    let zegar = setTimeout(() => { koniec(); WSZ.bylRuch = true; navigator.vibrate?.(12); wszMenu(id, k, { x: sx, y: sy }); }, 360);
    const ruch = ev => { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) > 9) koniec(); };
    const koniec = () => { clearTimeout(zegar); removeEventListener('pointermove', ruch, true); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true); };
    addEventListener('pointermove', ruch, true); addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true);
    WSZ.bylRuch = false; return;
  }
  e.preventDefault();
  WSZ.bylRuch = false;
  let duch = null, cel = null, ox = 0, oy = 0;
  const zdejmij = () => { for (const x of WSZ.siatka.querySelectorAll('.cel, .przed, .po, .niesiony')) x.classList.remove('cel', 'przed', 'po', 'niesiony'); WSZ.wzory?.classList.remove('cel'); duch?.remove(); duch = null; };
  const wezDucha = zr0 => { // the window he took; over his patterns the whole desk it stands on, because that is what stays there
    const zr = zr0 || k.querySelector('.wsz-mini'), r = zr.getBoundingClientRect(), n = zr.cloneNode(true); ox = clamp(sx - r.left, 0, r.width); oy = clamp(sy - r.top, 0, r.height); duch?.remove(); duch = n; duch.dataset.co = zr0 ? 'okno' : 'pulpit';
    n.classList.remove('niesiony'); n.classList.add('wsz-duch'); Object.assign(n.style, { left: '0', top: '0', width: r.width + 'px', height: r.height + 'px' }); for (const x of n.querySelectorAll('.niesiony')) x.classList.remove('niesiony'); WSZ.el.append(n);
  };
  const ruch = ev => {
    if (!duch) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 7) return;
      WSZ.bylRuch = true; clearTimeout(WSZ.klik);
      wezDucha(win); (win || k).classList.add('niesiony');
    }
    for (const x of WSZ.siatka.querySelectorAll('.cel, .przed, .po')) x.classList.remove('cel', 'przed', 'po');
    const pod = document.elementFromPoint(ev.clientX, ev.clientY), nad = pod?.closest('.wsz-k'), wz = !!pod?.closest('.wsz-wzory'); cel = null; WSZ.wzory.classList.toggle('cel', wz);
    if (win && (duch.dataset.co === 'pulpit') !== wz) wezDucha(wz ? null : win); // the pictures of windows cover most of a desk, so a hand that wants the desk takes a window (25 Dec, seen on a film: nothing stayed)
    duch.style.transform = `translate(${ev.clientX - ox}px, ${ev.clientY - oy}px)`;
    if (wz) { cel = { wzor: true }; return; }
    if (!nad || nad.dataset.sp === id) return;
    if (win) { cel = nad.dataset.sp === '+' ? { nowy: true } : { id: nad.dataset.sp }; nad.classList.add('cel'); }
    else if (nad.dataset.sp !== '+') { const i = store.spaces.findIndex(s => s.id === id), j = store.spaces.findIndex(s => s.id === nad.dataset.sp); cel = { j }; nad.classList.add(j < i ? 'przed' : 'po'); }
  };
  const koniec = ev => {
    removeEventListener('pointermove', ruch, true); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true);
    const byl = !!duch; zdejmij(); if (!byl || !cel || ev.type === 'pointercancel' || !WSZ.el) return;
    if (cel.wzor) return wszZapiszWzor(id);
    if (cel.nowy) { const n = oknoNaNowyPulpit(win.dataset.win); if (n) { WSZ.zazn = n.id; wszRysuj(); } return; }
    if (win) { if (przeniesZMenu(win.dataset.win, cel.id)) { WSZ.zazn = cel.id; wszRysuj(); } } else wszPrzestaw(id, cel.j);
  };
  addEventListener('pointermove', ruch, true); addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true);
}
function wszKlik(e) {
  if (WSZ.bylRuch) { WSZ.bylRuch = false; return; }
  const x = e.target.closest('.wsz-x'), k = e.target.closest('.wsz-k');
  if (x) { wszUsun(k.dataset.sp); return; }
  if (!k) { if (!e.target.closest('.wsz-obce, .wsz-wzory, input, .wsz-top')) wszZamknij(); return; }
  if (e.target.closest('input')) return;
  const id = k.dataset.sp;
  clearTimeout(WSZ.klik);
  // a click on a name waits a moment: the second one of a double click writes a new name instead
  if (e.target.closest('.wsz-nazwa') && id !== '+') { if (e.detail < 2) WSZ.klik = setTimeout(() => wszPrzejdz(id), 260); return; }
  wszPrzejdz(id, e.target.closest('.wsz-win')?.dataset.win);
}
function wszystkiePulpity(wzor = null) { // wzor: the saved one just made, brought into sight
  if (WSZ.el) { wszZamknij(); return; } WSZ.nowyWzor = typeof wzor === 'string' ? wzor : null;
  closeMenus(); hideSheet();
  WSZ.filtr = ''; WSZ.zazn = store.cur; WSZ.bylRuch = false;
  WSZ.filtrEl = h('p', { class: 'wsz-filtr', role: 'status' });
  WSZ.siatka = h('div', { class: 'wsz-siatka', role: 'listbox', 'aria-label': t('Pulpity') });
  WSZ.obce = h('div', { class: 'wsz-obce', hidden: true }); WSZ.wzory = h('div', { class: 'wsz-obce wsz-wzory' });
  WSZ.el = h('div', { class: 'jk-wsz' + (phone ? ' tel' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Wszystkie pulpity') },
    h('div', { class: 'wsz-top' }, h('h2', { text: t('Wszystkie pulpity') }), WSZ.filtrEl, ibtn('close', t('Zamknij (Esc)'), () => wszZamknij())), WSZ.siatka, h('div', { class: 'wsz-dol' }, WSZ.wzory, WSZ.obce));
  WSZ.el.addEventListener('pointerdown', wszReka);
  WSZ.el.addEventListener('click', wszKlik);
  WSZ.el.addEventListener('dblclick', e => { const k = e.target.closest('.wsz-k'); if (k && k.dataset.sp !== '+' && e.target.closest('.wsz-nazwa')) wszNazwij(k.dataset.sp); });
  WSZ.el.addEventListener('contextmenu', e => { e.preventDefault(); const k = e.target.closest('.wsz-k'); if (k && k.dataset.sp !== '+' && !phone) wszMenu(k.dataset.sp, k, { x: e.clientX, y: e.clientY }); });
  document.body.append(WSZ.el);
  document.activeElement?.blur?.(); // a game that held the keyboard lets it go
  wszRysuj();
  wszPrzejscie(wszMini(store.cur), true);
  WSZ.obs = new ResizeObserver(() => wszRozmiar()); WSZ.obs.observe(WSZ.siatka);
  if (hasMiejsce()) { PULPITY.rysuj.add(wszObceRysuj); pulpityCzytaj(false).then(() => { wszObceRysuj(); wszRozmiar(); }); }
  if (!WSZ.barwy) import(new URL('przestrzen/tlo.mjs', document.baseURI).href).then(m => { WSZ.barwy = m.BARWY_TLA; WSZ.tlo = m; if (store.spaces.some(s => s.L.podloga)) wszRysuj(); }).catch(() => {});
}
function wszKlawisz(e) {
  if (openPop || WSZ.nazwa) return;
  const k = e.key, stop = () => { e.preventDefault(); e.stopPropagation(); };
  if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z' && !e.shiftKey) { stop(); undo(); wszRysuj(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'Escape') { stop(); if (WSZ.filtr) { WSZ.filtr = ''; wszFiltr(); } else wszZamknij(); return; }
  if (k === 'Tab') return;
  stop();
  const kafle = [...WSZ.siatka.querySelectorAll('.wsz-k:not(.nie)')], tu = kafle.find(x => x.dataset.sp === WSZ.zazn) || kafle[0];
  if (k === 'Enter') { if (tu) wszPrzejdz(tu.dataset.sp); }
  else if (k === 'Delete') { if (tu && tu.dataset.sp !== '+') wszUsun(tu.dataset.sp); }
  else if (k === 'F2') { if (tu && tu.dataset.sp !== '+') wszNazwij(tu.dataset.sp); }
  else if (k.startsWith('Arrow')) {
    if (!tu) return;
    const i = kafle.indexOf(tu); let n = null;
    if (k === 'ArrowLeft') n = kafle[i - 1]; else if (k === 'ArrowRight') n = kafle[i + 1];
    else { const r = tu.getBoundingClientRect(), dol = k === 'ArrowDown', inne = kafle.map(x => ({ x, r: x.getBoundingClientRect() })).filter(o => (dol ? o.r.top > r.top + 8 : o.r.top < r.top - 8)).sort((a, b) => Math.abs(a.r.top - r.top) - Math.abs(b.r.top - r.top) || Math.abs(a.r.left - r.left) - Math.abs(b.r.left - r.left)); n = inne[0]?.x; }
    if (n) wszZaznacz(n.dataset.sp);
  } else if (k === 'Backspace') { WSZ.filtr = WSZ.filtr.slice(0, -1); wszFiltr(); }
  else if (k.length === 1) { WSZ.filtr += k; wszFiltr(); }
}

/* ---------- Alt+Tab: the windows of this tab, the last used first ----------
   The browser keeps Alt+Tab for itself, so it is Alt+` (the key above Tab) and Alt+Q. Which window was used when is remembered by the page only. */
const MRU = new Map(); // tab id -> window ids, the last used first
function mruZapisz(id) { if (!space || !id) return; MRU.set(space.id, [id, ...(MRU.get(space.id) || []).filter(x => x !== id)].slice(0, 40)); }
const PRZ_ALT = { el: null, lista: [], i: 0 };
function przelaczLista() {
  const tu = allIds().filter(id => L.wins[id] && !L.floats.some(f => f.id === id && f.przy)).map(id => ({ id, w: L.wins[id] }));
  const schowane = (L.closed || []).filter((c, i, all) => !c.grp || all.findIndex(x => x.grp === c.grp) === i).map(c => ({ id: c.id, key: c.key, w: c.win, nazwa: closedName(c) }));
  const m = MRU.get(space.id) || [], gdzie = x => { const i = m.indexOf(x.id); return i >= 0 ? i : x.id === L.focus ? -1 : x.key ? 2000 : 1000; };
  return [...tu, ...schowane].sort((a, b) => gdzie(a) - gdzie(b));
}
function przelaczRysuj() {
  const { w: W, h: Hh } = wszScena(), siatka = L.tree ? layoutRects(L.tree, W, Hh).wins : {};
  const gdzie = x => { const f = L.floats.find(q => q.id === x.id), r = siatka[x.id] || (f && floatPx(f, W, Hh)); return r ? h('i', { style: `left:${r.x / W * 100}%;top:${r.y / Hh * 100}%;width:${r.w / W * 100}%;height:${r.h / Hh * 100}%` }) : null; };
  fill(PRZ_ALT.el.firstChild, PRZ_ALT.lista.map((x, i) => {
    const p = wszProjekt(x.w), o = p && (x.w.type === 'gra' || x.w.type === 'karta') && B.obrazGry(p), nazwa = x.nazwa || nazwaOkna(x.w);
    return h('button', { class: 'alt-k' + (i === PRZ_ALT.i ? ' on' : '') + (x.key ? ' schowane' : ''), type: 'button', 'data-id': x.id, title: nazwa, onpointermove: () => przelaczNa(i), onclick: () => { PRZ_ALT.i = i; przelaczWybierz(); } },
      h('span', { class: 'alt-obraz' }, o ? h('img', { src: o.src, alt: '', draggable: 'false' }) : icon(typeOf(x.w).glyph, 34), h('span', { class: 'alt-gdzie' }, x.key ? null : gdzie(x))),
      h('b', { text: nazwa }), h('small', { text: x.key ? t('schowane') : p && !nazwa.includes(p.short) ? p.short : t(typeOf(x.w).name) }));
  }));
}
function przelaczNa(i) { if (PRZ_ALT.i === i) return; PRZ_ALT.i = i; [...PRZ_ALT.el.firstChild.children].forEach((b, n) => b.classList.toggle('on', n === i)); PRZ_ALT.el.firstChild.children[i]?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
function przelaczKrok(wstecz) {
  if (!PRZ_ALT.el) {
    const l = przelaczLista(); if (l.length < 2) { if (l.length) jtoast(t('Na tym pulpicie jest tylko jedno okno.')); return; }
    closeMenus(); PRZ_ALT.lista = l; PRZ_ALT.i = wstecz ? l.length - 1 : 1;
    PRZ_ALT.el = h('div', { class: 'jk-alt', role: 'dialog', 'aria-label': t('Przełącz okno') }, h('div', { class: 'alt-pas' }));
    document.body.append(PRZ_ALT.el); przelaczRysuj(); return;
  }
  const n = PRZ_ALT.lista.length; przelaczNa((PRZ_ALT.i + (wstecz ? n - 1 : 1)) % n);
}
function przelaczZamknij() { PRZ_ALT.el?.remove(); PRZ_ALT.el = null; }
function przelaczWybierz() {
  if (!PRZ_ALT.el) return;
  const x = PRZ_ALT.lista[PRZ_ALT.i]; przelaczZamknij(); if (!x) return;
  if (x.key) { const id = restoreClosed(x.key); if (id) mruZapisz(id); return; }
  const id = x.id; if (!L.wins[id]) return;
  if (phone) { phoneSwitch(id); return; }
  focusWin(id); mruZapisz(id);
  if (L.max && L.max !== id) toggleMax(id);
  else if (isFloat(id)) { raiseFloat(id); if (!commit(t('przywołanie okna {0} na ekran', tname(id)), () => floatIntoView(id))) apply(); }
  const rt = RT.get(id); if (rt) { rt.el.classList.add('flash'); setTimeout(() => RT.get(id)?.el.classList.remove('flash'), 700); }
}

addEventListener('keydown', e => {
  if (e.altKey && !e.ctrlKey && !e.metaKey && (e.code === 'Backquote' || e.code === 'KeyQ')) { e.preventDefault(); e.stopPropagation(); if (!WSZ.el && space) przelaczKrok(e.shiftKey); return; }
  if (PRZ_ALT.el) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); przelaczZamknij(); }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); przelaczWybierz(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); przelaczKrok(e.key === 'ArrowLeft'); }
    return;
  }
  if (WSZ.el) { wszKlawisz(e); return; }
  // W: only when nobody writes, no game holds the keys, and the hand is not over the 3D world, where W walks
  if (e.code !== 'KeyW' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || openPop || drag || !space) return;
  if (piszeWPolu() || document.activeElement?.tagName === 'IFRAME' || e.target.closest?.('.win[data-type="swiat"]') || document.elementFromPoint(pointer.x, pointer.y)?.closest('.win[data-type="swiat"]')) return;
  e.preventDefault(); e.stopPropagation(); wszystkiePulpity();
}, true);
addEventListener('keyup', e => { if (e.key === 'Alt' && PRZ_ALT.el) { e.preventDefault(); przelaczWybierz(); } }, true);
addEventListener('blur', () => { if (PRZ_ALT.el) przelaczZamknij(); });
