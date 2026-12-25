/* ---------- a panel that stands at a window (24 Dec 2026, Opus Code) ----------
   Jozz's recording of 23 Dec, three minutes with JV Web: five times he wanted the sliders of the car he was driving, and each time they took half of the
   game's window. At 370 px the game turned into its phone, with a steering wheel over the car; or they lay on the other car. In Blender such a panel (N)
   stands inside the window, over the picture, and the picture keeps its size. His 15 Dec 23:28: „w blenderze przycisk "n" otwiera prawe okno gdy jest
   zamkniete (…) w różnych oknach mogą być to ruzne panele”.
   A panel is a floating window that belongs to another one (L.floats: przy = the window it stands at, szer = its width in px). It lies along the right
   side of what that window shows, goes where the window goes, sleeps and closes with it, and always looks at the work of that window, whatever the hand
   touches elsewhere. One window has one panel with a few faces: Suwaki, Kroki, Sygnały, the card of the project. Carried off by its bar it becomes a window
   of its own, and stays with that work. */
const BOK_SZER = 300, BOK_MIN = 220, BOK_MAX = 560;
const bokOkna = id => L.floats.find(f => f.przy === id) || null;
const czyjBok = id => { const f = L.floats.find(x => x.id === id); return f && f.przy && L.wins[f.przy] ? f.przy : null; };
/* the faces a panel of this window can have; a window with nothing to show there has no panel */
function bokTwarze(id) {
  const w = L.wins[id], e = LIVE.get(id); if (!w || phone) return [];
  const narz = n => (guests.list || []).find(g => g.okno && g.okno.nazwa === n && TYPES[OKNO_PREF + g.id]), l = [], pr = narz('Pod ręką'), kr = narz('Kroki'), repo = w.type === 'gra' || BEZ_N.has(w.type) && w.type !== 'karta' && w.type !== 'wybor' || w.type.startsWith(OKNO_PREF) ? [w.pin, w.st && w.st.repo, store.sel].find(n => n && R[n]) : null;
  const praca = !!(e && e.zywa);
  if (praca && pr) l.push({ typ: OKNO_PREF + pr.id, nazwa: t('Suwaki'), glif: TYPES[OKNO_PREF + pr.id].glyph, opis: t('Części tego, co tu stoi: wartości, które możesz ciągnąć') });
  if (praca && kr) l.push({ typ: OKNO_PREF + kr.id, nazwa: t('Kroki'), glif: TYPES[OKNO_PREF + kr.id].glyph, opis: t('Każdy krok tej pracy, z powrotem do dowolnego') });
  if (e && e.sigs.size) l.push({ typ: 'sygnaly', nazwa: t('Sygnały'), glif: 't_sygnaly', opis: t('Liczby z tego, co tu działa, na żywo'), st: { src: id } });
  if (repo) l.push({ typ: 'karta', nazwa: t('Projekt'), glif: 't_karta', opis: w.type === 'gra' ? t('Karta projektu, z którego jest ta gra') : t('Karta zaznaczonego projektu'), pin: repo });
  return l;
}
const bokTu = id => bokTwarze(id).length > 0;
/* one press opens that face, the same press again closes the panel */
function bokPrzelacz(id0, typ) {
  const id = czyjBok(id0) || id0, l = bokTwarze(id), x = l.find(q => q.typ === typ) || (typ ? null : l.find(q => q.typ === (L.wins[id].st || {}).bok) || l[0]); if (!x) return null;
  const f = bokOkna(id);
  if (f && L.wins[f.id].type === x.typ) { bokZamknij(id); return null; }
  const st = { ...(x.st || {}) }, nid = f ? f.id : newWinId(), W = stage.clientWidth || 1600, Hh = stage.clientHeight || 900, r = RT.get(id)?.rect || { x: W * 0.6, y: 0, w: W * 0.4, h: Hh };
  commit(t('{0} przy oknie {1}', x.nazwa, tname(id)), () => {
    (L.wins[id].st ||= {}).bok = x.typ;
    L.wins[nid] = { type: x.typ, z: 1, pin: x.pin || null, st };
    // its own place, for a page that does not know panels yet (another device of his with an older version still open)
    if (!f) L.floats.push({ id: nid, x: (r.x + r.w * 0.6) / W, y: (r.y + 34) / Hh, w: clamp(BOK_SZER / W, 0.1, 0.4), h: clamp((r.h - 40) / Hh, 0.2, 1), anchor: null, przy: id, szer: prefs.bokSzer || BOK_SZER });
  });
  return nid;
}
/* the same for a window that is still starting: its panel opens when it knows what stands in it */
function bokGdyGotowe(id, typ, n = 0) {
  if (!L.wins[id] || bokOkna(id) || phone) return; if (bokTwarze(id).some(x => x.typ === typ)) { bokPrzelacz(id, typ); return; } if (n < 80) setTimeout(() => bokGdyGotowe(id, typ, n + 1), 250);
}
function bokZamknij(id) { const f = bokOkna(id); if (f) commit(t('zamknięcie panelu przy oknie {0}', tname(id)), () => { closeWin(L, f.id); }); }
/* off the window and on its own: it lies where it lay, and stays with the work it showed */
function bokOdczep(id) {
  const f = L.floats.find(x => x.id === id), h0 = czyjBok(id), r = RT.get(id)?.rect; if (!f || !h0 || !r) return false;
  const W = stage.clientWidth, Hh = stage.clientHeight, klucz = (LIVE.get(h0) || {}).zywa;
  return commit(t('panel jako osobne okno'), () => { const q = L.floats.find(x => x.id === id); delete q.przy; delete q.szer; Object.assign(q, { x: r.x / W, y: r.y / Hh, w: r.w / W, h: r.h / Hh }); if (klucz && L.wins[id].type.startsWith(OKNO_PREF)) L.wins[id].st.zywaPrzy = klucz; });
}
/* the picture a window shows: a game's frame without the strip and the chat under it */
const bokUstapione = new Map(); // window → { w: px given to its panel, fr: how much of that its bare frame gave }
const bokObraz = rt => rt.body.querySelector('.jk-ramka') || rt.body.querySelector('.jk-live > iframe, .jk-game > iframe') || rt.body;
function bokPx(f) {
  const rt = RT.get(f.przy); if (!rt || !rt.rect || rt.el.hidden) return null;
  const s = stageRect(); let o = bokObraz(rt).getBoundingClientRect(); const dal = (bokUstapione.get(f.przy) || {}).fr; if (dal) o = { right: o.right + dal, top: o.top, width: o.width + dal, height: o.height }; if (o.width < 80 || o.height < 60) o = rt.body.getBoundingClientRect(); if (o.width < 40 || o.height < 40) return null;
  const w = Math.round(Math.min(o.width, Math.min(clamp(+f.szer || BOK_SZER, BOK_MIN, BOK_MAX), Math.max(BOK_MIN, o.width * 0.72))));
  return { x: o.right - s.left - w, y: o.top - s.top, w, h: o.height };
}
/* the game is told how much of its picture lies under the panel, so it can move its middle, its buttons and its eye to the side that is seen
   (umowa okna: zakryte) */
const bokZna = e => !!e && (e.zna === true || !!(e.hello && e.hello.umie.includes('zakryte')));
function bokZakryte(id, prawo) { const e = LIVE.get(id); if (!e || (e.zakryte === prawo && e.zakryteL === e.loads) || (!prawo && !e.zakryte)) return; e.zakryte = prawo; e.zakryteL = e.loads; liveTalk(e, { type: 'zakryte', prawo, lewo: 0, gora: 0, dol: 0 }); }
/* One that does not know the word gives way with its whole frame, so nothing of it is hidden (25 Dec 2026: over Coopege the panel lay on the minimap and on „Edytuj świat”, and no game of his knew the word).
   Where too little would be left the panel covers, as before: at 370 px JV Web turned into its phone (his recording, 23 Dec). While the edge of the panel is in his hand the frame waits, so the game is drawn
   for its new size once */
const BOK_ZOSTAJE = 720;
function bokUstap(id, w) {
  const e = LIVE.get(id), cialo = RT.get(id)?.body, wr = cialo?.querySelector('.jk-ramka'), fr = !wr && cialo?.querySelector('.jk-live > iframe, .jk-game > iframe'), juz = bokUstapione.get(id); if (!wr && !fr) { bokUstapione.delete(id); return false; }
  const tak = !!w && !bokZna(e) && (wr || fr.parentElement).clientWidth - w >= BOK_ZOSTAJE; if (tak && juz && root.classList.contains('dragging')) return true;
  if (wr) wr.style.paddingRight = tak ? w + 'px' : ''; else fr.style.width = tak ? `calc(100% - ${w}px)` : '';
  if (tak) bokUstapione.set(id, { w, fr: wr ? 0 : w }); else bokUstapione.delete(id);
  return tak;
}
/* Who has the keys after a press inside a frame. A game that keeps its press to itself (preventDefault) never gets them from the browser, and no click in it brought them back. And over a panel he pulls a slider
   with the mouse and drives with the other hand: the game beside it gets them straight back, if it had them. A field he writes in keeps them (25 Dec 2026: after a slider the character in Coopege stood still,
   and a click in the game did not help). The window says itself whether it has them (klocki-goscia.mjs, dotyk po): asked for again, they would leave it for a blink and end a gesture under way */
let panelMaKlawisze = null; // the panel the keys are in now, while this page still names the game beside it
function dotykKlawisze(e, po) {
  const h0 = czyjBok(e.id), fr = h0 ? LIVE.get(h0)?.frame : e.frame; if (!fr) return;
  if (!h0) { if (panelMaKlawisze && czyjBok(panelMaKlawisze) === e.id) panelMaKlawisze = null; if (!po.ma && po.pisze === false) dajGrzeKlawisze(fr); return; }
  if (po.ma) panelMaKlawisze = e.id; if (po.pisze === false && document.activeElement === fr) { panelMaKlawisze = null; dajGrzeKlawisze(fr); }
}
let bokRaf = 0; const bokPatrzy = new Set();
const bokRO = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(bokRaf); bokRaf = requestAnimationFrame(bokStan); }) : null; // the chat opened, a strip came under the game: the panel goes along
/* where every panel stands now; apply() asks after it has placed the windows themselves */
function bokStan() {
  const boki = phone ? [] : L.floats.filter(f => f.przy), obrazy = new Set();
  for (const id of allIds()) if (!boki.some(f => f.id === id)) RT.get(id)?.el.classList.remove('przy');
  for (const e of LIVE.values()) if ((e.zakryte || e.bokSzer) && !boki.some(f => f.przy === e.id)) { bokZakryte(e.id, 0); e.bokSzer = 0; if (typeof czatMiejsce === 'function') czatMiejsce(e.id); }
  for (const id of [...bokUstapione.keys()]) if (!boki.some(f => f.przy === id)) bokUstap(id, 0);
  const krok = L.floats.length > 9 ? 1 : 2;
  for (const f of boki) {
    const rt = RT.get(f.id), gosp = RT.get(f.przy); if (!rt) continue;
    const kryty = !gosp || gosp.el.hidden || (!!L.max && L.max !== f.przy), r = kryty ? null : bokPx(f); if (gosp) obrazy.add(bokObraz(gosp));
    rt.el.classList.add('przy'); rt.el.classList.remove('float', 'maxed'); rt.el.classList.toggle('behind', !r); if (rt.ring) rt.ring.hidden = true;
    if (!r) continue;
    const st = rt.el.style, i = L.floats.findIndex(x => x.id === f.przy);
    st.left = Math.round(r.x) + 'px'; st.top = Math.round(r.y) + 'px'; st.width = Math.round(r.w) + 'px'; st.height = Math.round(r.h) + 'px';
    st.zIndex = L.max === f.przy ? 31 : i >= 0 ? String(11 + i * krok + (L.floats[i].gora ? L.floats.length * krok : 0)) : 8; rt.rect = r;
    const e = LIVE.get(f.przy), w = Math.round(r.w); bokZakryte(f.przy, bokUstap(f.przy, w) ? 0 : w); if (e && e.bokSzer !== w) { e.bokSzer = w; if (typeof czatMiejsce === 'function') czatMiejsce(f.przy); }
  }
  if (bokRO) { for (const o of [...bokPatrzy]) if (!obrazy.has(o)) { bokRO.unobserve(o); bokPatrzy.delete(o); } for (const o of obrazy) if (!bokPatrzy.has(o)) { bokRO.observe(o); bokPatrzy.add(o); } }
}
/* the head of a panel: its faces and the way out, nothing of a window's tools */
function bokGlowa(id) {
  const rt = RT.get(id), h0 = czyjBok(id), typ = L.wins[id].type, l = bokTwarze(h0); if (!l.some(x => x.typ === typ)) l.push({ typ, nazwa: winTitle(id), glif: typeOf(L.wins[id]).glyph, opis: '' }); // the work of a game that is still loading
  const c = { id, get win() { return L.wins[id]; } }, dalej = typ.startsWith(OKNO_PREF) ? zywaCtx(c).filter(b => b.disabled !== undefined ).slice(0, 2) : [];
  fill(rt.ctx, [h('div', { class: 'bok-tw', role: 'tablist', 'aria-label': t('Co pokazuje panel') }, l.map(x => h('button', { type: 'button', role: 'tab', class: x.typ === typ ? 'on' : '', 'aria-selected': String(x.typ === typ), title: x.opis || x.nazwa, onclick: () => { if (L.wins[id]?.type !== x.typ) bokPrzelacz(h0, x.typ); } }, icon(x.glif, 13), h('span', { text: x.nazwa })))), ...dalej]);
  const jz = jazdaPasek(h0); if (!rt.bokJz) { rt.bokJz = h('div', { class: 'bok-jz' }); rt.head.after(rt.bokJz); } rt.bokJz.hidden = !jz; if (jz) fill(rt.bokJz, jz); // the ride he repeats, under the faces of the panel (52l-przejazd.js)
  rt.bFl.title = t('Odczep: osobne okno, zostaje przy tej pracy'); rt.bFl.setAttribute('aria-label', rt.bFl.title); fill(rt.bFl, icon('float'));
}
/* carried by its bar it comes off the window and goes on in the hand as a window of its own */
function bokNies(e, id) {
  if (e.target.closest('button, a, select, input')) return;
  const x0 = e.clientX, y0 = e.clientY, koniec = () => { removeEventListener('pointermove', rusz, true); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true); };
  const rusz = q => { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 12) return; koniec(); if (bokOdczep(id)) headDown(e, id); };
  addEventListener('pointermove', rusz, true); addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true);
}
/* its left edge gives it another width; pressed below half of the least it closes, like the borders of the layout. The next panel opens as wide */
function bokSzerokosc(e, id) {
  const f = L.floats.find(x => x.id === id), el = e.currentTarget, w0 = RT.get(id)?.rect?.w || BOK_SZER, x0 = e.clientX, before = clone(L); let w = w0;
  e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); root.classList.add('dragging');
  const rusz = q => { w = w0 + x0 - q.clientX; f.szer = Math.round(clamp(w, BOK_MIN, BOK_MAX)); RT.get(id)?.el.classList.toggle('zasypia', w < BOK_MIN / 2); bokStan(); };
  const koniec = (q, nie) => {
    el.removeEventListener('pointermove', rusz); el.removeEventListener('pointerup', puscil); el.removeEventListener('pointercancel', puscil); root.classList.remove('dragging'); drag = null; RT.get(id)?.el.classList.remove('zasypia'); bokStan();
    if (nie) { replaceL(before); return; }
    if (w < BOK_MIN / 2) { f.szer = Math.round(w0); bokZamknij(f.przy); return; }
    if (f.szer !== Math.round(w0)) { pushUndo(t('szerokość panelu przy oknie {0}', tname(f.przy)), before); prefs.bokSzer = f.szer; savePrefs(); persist(); }
  };
  const puscil = q => koniec(q, false);
  el.addEventListener('pointermove', rusz); el.addEventListener('pointerup', puscil); el.addEventListener('pointercancel', puscil); drag = { cancel: () => koniec(null, true) };
}
/* asleep with its window, and back with it */
const bokZapis = id => { const f = bokOkna(id), w = f && L.wins[f.id]; return w ? { win: clone(w), szer: f.szer || BOK_SZER } : null; };
function bokOddaj(id, b) {
  if (!b || !b.win || !TYPES[b.win.type] || bokOkna(id)) return;
  const nid = newWinId(new Set([id])); L.wins[nid] = clone(b.win); if (L.wins[nid].st && L.wins[nid].st.src) L.wins[nid].st.src = id;
  L.floats.push({ id: nid, x: 0.6, y: 0.1, w: 0.2, h: 0.8, anchor: null, przy: id, szer: b.szer });
}
/* N over a window opens and closes its panel, as in Blender: before the card of the project hears the key (50-shell.js, panelNStart) */
addEventListener('keydown', e => {
  if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || e.isComposing || phone || drag || openPop) return;
  const tg = e.target; if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable || document.pointerLockElement) return;
  const nad = document.elementFromPoint(pointer.x, pointer.y)?.closest('.win')?.dataset.id, id0 = nad && L.wins[nad] ? nad : L.focus, id = id0 && (czyjBok(id0) || id0);
  if (!id || !L.wins[id] || !bokTu(id)) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (bokOkna(id)) bokZamknij(id); else bokPrzelacz(id);
}, true);
