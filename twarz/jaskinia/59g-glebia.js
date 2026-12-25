/* ---------- a desk within a desk (25 Dec 2026, Opus czatu) ----------
   Jozz, 17 Dec 17:56, of three sketches of one place: „ta hybryda a z c mi pasuje i coś mnie w niek kręci”: a surface with windows (A) and depth, fields within fields (C); „najważniejsze aby
   fundament tego był zdolny do w chuj ogromnych i nieprzewidzianych rozszerzen, i aby ten przeskok, mozna było wylaczyć.”
   So a desk lies on another desk as a thing: { r: 'pulpit', p: <tab id> } (przestrzen/polozone.mjs), a small picture of it as it stands now. A double click goes in and there is again a whole desk
   with its windows; Esc over the bare desk, Alt+↑ or the button at the left of the strip goes out. A window carried onto the picture goes inside, held there it opens the way as over a tab.
   Where a desk lies is said only by the thing on the other desk, nothing else is written down. So a desk taken off the other one stands again among the tabs, an older page simply shows it there, and
   nothing can be lost by it. The motion between the depths is one with the motion of windows (58d-cialo.js) and goes off with it: Ustawienia, „Ruch okien”, „Bez ruchu”. */
const GL = { skad: {}, znak: '', kafle: new Set(), wyjscie: null }; // skad: desk → the desk he came into it from, of this card
const glWpisy = sp => Object.entries(obj(obj(obj(obj(sp && sp.L.podloga).d).regula).dodane)).filter(([, w]) => w && w.r === 'pulpit' && w.p);
const glMa = (sp, p) => !!sp && sp.id !== p && glWpisy(sp).some(([, w]) => w.p === p);
const glRodzic = p => { const s = store.spaces.find(x => x.id === GL.skad[p]); return glMa(s, p) ? s : store.spaces.find(x => glMa(x, p)) || null; };
function glSciezka(sp) { const l = [sp]; for (let x = glRodzic(sp.id); x && !l.includes(x); x = glRodzic(x.id)) l.unshift(x); return l; }
/* the tabs that stand in the bar: the ones that lie on no desk, and one of every ring of desks lying in each other, so that none is ever out of reach */
function glWidoczne() {
  const wewn = new Set(store.spaces.flatMap(sp => glWpisy(sp).map(([, w]) => w.p).filter(p => p !== sp.id))), sa = new Set(), idz = sp => { if (!sp || sa.has(sp.id)) return; sa.add(sp.id); for (const [, w] of glWpisy(sp)) idz(store.spaces.find(x => x.id === w.p)); };
  const gora = new Set(store.spaces.filter(sp => !wewn.has(sp.id)).map(sp => sp.id)); for (const sp of store.spaces) if (gora.has(sp.id)) idz(sp);
  for (const sp of store.spaces) if (!sa.has(sp.id)) { gora.add(sp.id); idz(sp); }
  return store.spaces.filter(sp => gora.has(sp.id));
}
const glPusty = sp => !sp.L.tree && !sp.L.floats.length && !podlogaMaCos(sp.L.podloga || {}) && !arr(sp.L.closed).length;
/* the desk a thing on this one stands for. It is made when it is first needed, so a picture laid and taken back at once leaves nothing behind; one from the trash comes back with all it had */
function glDaj(w, nazwa = '') {
  const jest = store.spaces.find(x => x.id === w.p); if (jest) return jest;
  const kosz = store.trash.find(x => x.kind === 'space' && obj(x.data).sp && x.data.sp.id === w.p); let sp;
  if (kosz) { sp = clone(kosz.data.sp); const uzyte = allWinIds(); if (Object.keys(sp.L.wins).some(id => uzyte.has(id))) sp.L = remapLayout(sp.L, new Set(), kosz.data.views); else Object.assign(store.views, obj(kosz.data.views)); store.trash.splice(store.trash.indexOf(kosz), 1); }
  else sp = { id: w.p, name: uniqueName(nazwa || w.moja || w.n || t('Pulpit')), preset: null, purpose: '', L: { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() } };
  store.spaces.splice(store.spaces.indexOf(space) + 1, 0, sp); persist(); return sp;
}
const glElement = p => { const w = glWpisy(space).find(([, x]) => x.p === p); return w && PDL.el ? PDL.el.querySelector(`.prz-k[data-id="${w[0]}"] .prz-kb`) : null; };
function glWejdz(w) {
  if (!w || w.p === space.id) return; if (glSciezka(space).some(s => s.id === w.p)) { jtoast(t('Ten pulpit jest już wyżej na tej drodze.')); return; }
  const el = glElement(w.p), r = el && el.getBoundingClientRect(), sp = glDaj(w); GL.skad[sp.id] = space.id; setSpace(sp.id); glRuch(sp, r, true);
}
function glWyjdz() {
  const sp = space, wyzej = glRodzic(sp.id); if (!wyzej) return false; setSpace(wyzej.id);
  // the picture he came out of is selected and stands where it stood; the engine draws it in the next frame
  requestAnimationFrame(() => requestAnimationFrame(() => { if (space !== wyzej) return; const w = glWpisy(space).find(([, x]) => x.p === sp.id), el = glElement(sp.id); if (w) pdlApi()?.zaznacz?.([w[0]]); if (el) glRuch(sp, el.getBoundingClientRect(), false); }));
  return true;
}
/* The picture grows into the scene, or the scene goes back into its picture. Only a copy of the picture travels: the scene itself stands in its place from the first moment, so nothing in it is measured
   on the way and a click in the middle of the motion lands where it should */
function glRuch(sp, r, wejscie) {
  if (!r || !r.width || prefs.okna === 'stoja' || ruchMniej() || typeof stage.animate !== 'function') return; const s = stageRect(); if (!s.width) return;
  const kb = h('div', { class: 'gl-duch', 'aria-hidden': 'true', style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` }, glObraz(sp)); document.body.append(kb);
  const duzy = `translate(${s.left - r.left}px, ${s.top - r.top}px) scale(${s.width / r.width}, ${s.height / r.height})`, o = { duration: 210, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' };
  const a = kb.animate(wejscie ? [{ transform: 'none', opacity: 1 }, { opacity: 0.9, offset: 0.55 }, { transform: duzy, opacity: 0 }] : [{ transform: duzy, opacity: 0.2 }, { opacity: 0.9, offset: 0.35 }, { transform: 'none', opacity: 1 }], o); a.onfinish = a.oncancel = () => kb.remove(); setTimeout(() => kb.remove(), 600);
}

/* ---------- its picture on the desk ---------- */
const glObraz = sp => { if (!WSZ.tlo && !GL.tlo) GL.tlo = przLaduj().then(() => import(new URL('przestrzen/tlo.mjs', document.baseURI).href)).then(m => { WSZ.tlo = m; WSZ.barwy = m.BARWY_TLA; for (const k of GL.kafle) { k.znak = ''; k.rysuj(); } }).catch(() => {}); return h('div', { class: 'wsz-mini pulpit' }, ...(sp ? [...wszPulpit(sp), ...wszOkna(sp)] : [])); };
const glZnak = sp => (sp ? sp.name + pulpitOdcisk(sp.L) + JSON.stringify(obj(obj(obj(sp.L.podloga).d).regula).tlo || 0) : '-');
/* what the engine asks a laid thing for (zywyKafel, 54d-zywe-kafle.js) */
function glKafel(wpis, kb) {
  const k = { znak: '', w: wpis, host: h('div', { class: 'gl-mini', 'aria-hidden': 'true' }), rysuj() { const sp = store.spaces.find(x => x.id === k.w.p), z = glZnak(sp); if (z === k.znak) return; k.znak = z; k.host.replaceChildren(sp ? glObraz(sp) : h('span', { class: 'gl-pusty' }, icon('plus', 22))); } };
  kb.append(k.host); kb.dataset.sp = wpis.p; GL.kafle.add(k); k.rysuj();
  return { wpis(w) { k.w = w; kb.dataset.sp = w.p; k.rysuj(); }, rozmiar(w, hh) { k.host.hidden = w < 56 || hh < 48; }, odswiez: () => k.rysuj(), zniszcz() { GL.kafle.delete(k); k.host.remove(); delete kb.dataset.sp; } };
}
const glOpisz = w => { const sp = store.spaces.find(x => x.id === w.p), n = sp ? leafIds(sp.L.tree).length + sp.L.floats.filter(f => !f.przy).length : 0; return { nazwa: sp ? spaceName(sp) : w.moja || w.n || t('Pulpit'), opis: sp && n ? tn(n, 'okno', 'okna', 'okien') : t('pusty pulpit'), glif: 't_przestrzen', ton: 'pulpit' }; };

/* ---------- things that go inside without him going there ----------
   Laid on the picture of a desk they stand on it in rows from the upper left corner, in the first free places, in the size they had, beside its windows while there is room in sight. One Ctrl+Z on the desk he is on takes the move
   back from both: `przy` of the step (50-shell.js) takes out of the inner desk exactly what this move brought, whatever else has been done there since */
function glWolne(zajete, w, h, W, okna = [], H = 0) {
  const szukaj = (przeszkody, doY) => { for (let y = 24; y < doY; y += 26) for (let x = 24; x === 24 || x + w <= W - 24; x += 26) { const r = { x, y, w, h }; if (!przeszkody.some(z => r.x < z.x + z.w + 10 && z.x < r.x + r.w + 10 && r.y < z.y + z.h + 10 && z.y < r.y + r.h + 10)) { zajete.push(r); return r; } } return null; };
  return (okna.length && szukaj([...zajete, ...okna], H - h - 24)) || szukaj(zajete, 6000) || { x: 24, y: 24, w, h };
}
function glWloz(sp, rzeczy) {
  const P0 = obj(sp.L.podloga).d ? sp.L.podloga : nowaPodloga(), d = clone(P0.d), M = obj(d.uklad.miejsca), zajete = Object.values(M).filter(m => Number.isFinite(m.x)).map(m => ({ x: m.x - (m.w || 150) / 2, y: m.y - (m.h || 118) / 2, w: m.w || 150, h: m.h || 118 })), W = stage.clientWidth || 1600, Hh = (stage.clientHeight || 850) - PP_PAS, okna = phone ? [] : sp.L.floats.filter(f => !f.anchor).map(f => ({ x: f.x * W, y: f.y * (Hh + PP_PAS), w: f.w * W, h: f.h * (Hh + PP_PAS) }));
  d.regula.dodane = { ...obj(d.regula.dodane) }; d.regula.tylko = { ...obj(d.regula.tylko) }; d.uklad.miejsca = { ...M };
  for (const r of rzeczy) { if (r.dodane) d.regula.dodane[r.id] = clone(r.dodane); else if (!r.wSrodku) d.regula.tylko[r.id] = 1; if (r.wSrodku) continue; const q = glWolne(zajete, r.w, r.h, W, okna, Hh); d.uklad.miejsca[r.id] = { x: q.x + r.w / 2, y: q.y + r.h / 2, w: r.w, h: r.h }; }
  const { sama, ...reszta } = P0; void sama; sp.L.podloga = { ...reszta, d }; persist(); for (const k of GL.kafle) k.rysuj();
}
function glWyjmij(id, ids) {
  const sp = store.spaces.find(x => x.id === id), P0 = sp && sp.L.podloga; if (!P0 || !P0.d) return; const d = clone(P0.d);
  for (const k of ids) { delete obj(d.uklad.miejsca)[k]; delete obj(d.regula.dodane)[k]; delete obj(d.regula.tylko)[k]; }
  sp.L.podloga = { ...P0, d }; persist(); for (const k of GL.kafle) k.rysuj();
}
/* a thing taken in another window and dropped on the picture (58c-niesienie.js) */
function glPoloz(kafel, opis) {
  const w = glWpisy(space).find(([k]) => k === kafel), wpis = rekaWpis(opis); if (!w || !wpis) return; const sp = glDaj(w[1]), nazwa = opis.nazwa || startOpisz(wpis).nazwa || '', [sz, wy] = wpis.r === 'notatka' ? [220, 150] : [150, 118], rz = [{ id: 'd:' + uid('') + Date.now().toString(36), dodane: wpis, w: sz, h: wy }];
  glWloz(sp, rz); krokWspolny(t('„{0}” na pulpit „{1}”', nazwa, spaceName(sp)), () => glWyjmij(sp.id, [rz[0].id]), [], { ponow: () => glWloz(sp, rz) });
  jtoast(t('„{0}” leży na pulpicie „{1}”. Ctrl+Z oddaje.', nazwa, spaceName(sp)), { label: t('Wejdź tam'), act: () => glWejdz(w[1]) }, 7000);
}

/* ---------- what the engine of the desk asks for (54c-podloga.js) ---------- */
const glPowloka = () => ({
  doPulpitu(w, rzeczy) { const sp = glDaj(w), ost = H().undo.at(-1); glWloz(sp, rzeczy); if (ost) ost.przy = { cofnij: () => glWyjmij(sp.id, rzeczy.map(r => r.id)), ponow: () => glWloz(store.spaces.find(x => x.id === sp.id) || sp, rzeczy) }; },
  nowyPulpit: poloz => poloz({ r: 'pulpit', p: uid('u'), n: uniqueName(t('Pulpit')) }),
  nazwaPulpitu: (w, n) => { const sp = glDaj(w, n); sp.name = String(n).slice(0, 60); persist(); renderTabs(); for (const k of GL.kafle) k.rysuj(); },
  // the things of a folder come to stand in rows from the upper left corner, in the order they had in it
  teczkaWPulpit: ({ nazwa, rzeczy }) => {
    const W = stage.clientWidth || 1600, miejsca = {}, dodane = {}, tylko = {}; let x = 24, y = 24, rzad = 0;
    for (const r of rzeczy) { if (x > 24 && x + r.w > W - 24) { x = 24; y += rzad + 14; rzad = 0; } miejsca[r.id] = { x: x + r.w / 2, y: y + r.h / 2, w: r.w, h: r.h }; x += r.w + 14; rzad = Math.max(rzad, r.h); if (r.dodane) dodane[r.id] = r.dodane; else tylko[r.id] = 1; }
    const p = uid('u'), sp = glDaj({ p }, nazwa), P0 = nowaPodloga(); sp.L.podloga = { ...P0, d: { ...P0.d, uklad: { ...obj(P0.d.uklad), miejsca }, regula: { ...P0.d.regula, dodane, tylko: { ...obj(P0.d.regula.tylko), ...tylko } } } }; persist();
    return { r: 'pulpit', p, n: sp.name };
  },
});

/* ---------- after every change of the desk: the bar shows what lies on no desk, and the pictures are of now ---------- */
function glPilnuj() {
  const z = glWidoczne().map(s => s.id).join(); for (const k of GL.kafle) k.rysuj();
  if (PDL.pas) { if (!GL.wyjscie) { GL.wyjscie = h('button', { class: 'gl-wyjdz', type: 'button', onclick: () => glWyjdz() }, icon('arrowL', 14), h('span')); PDL.pas.prepend(GL.wyjscie); GL.tel = h('button', { class: 'gl-wyjdz tel', type: 'button', hidden: true, onclick: () => glWyjdz() }, icon('arrowL', 16), h('span')); PDL.el.append(GL.tel); }
    const g = glRodzic(space.id); for (const [b, tu] of [[GL.wyjscie, !phone], [GL.tel, phone]]) { b.hidden = !g || !tu; if (g) { b.lastChild.textContent = spaceName(g); b.title = t('Wyjdź na pulpit „{0}”', spaceName(g)) + ' (Esc, Alt+↑)'; } } PDL.el.classList.toggle('gl-w', !!g && phone); }
  if (z === GL.znak) return; const byly = GL.znak ? GL.znak.split(',') : null; GL.znak = z;
  if (byly) for (const id of z.split(',')) { const sp = byly.includes(id) ? null : store.spaces.find(s => s.id === id); if (!sp || !GL.skad[id] && !GL.lezal?.has(id)) continue; if (glPusty(sp) && sp !== space && !sp.dom) { store.spaces.splice(store.spaces.indexOf(sp), 1); persist(); } else jtoast(t('„{0}” stoi znowu między zakładkami.', spaceName(sp)), null, 5000); }
  GL.lezal = new Set(store.spaces.map(s => s.id).filter(id => !z.split(',').includes(id))); renderTabs();
}
/* the picture of a desk under a window that is carried: only where no other window lies over it, and only after the hand has rested there a moment, because a desk is also just a place to put windows */
const glPod = (x, y, bez = null) => { if (!pulpitTu() || phone || !PDL.el) return null; const nad = allIds().some(id => { if (id === bez || czyjBok(id) === bez) return false; const e = RT.get(id), r = e && !e.el.hidden && e.el.getBoundingClientRect(); return r && r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }); if (nad) return null;
  for (const e of PDL.el.querySelectorAll('.prz-kb[data-sp]')) { const r = e.getBoundingClientRect(); if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && !glSciezka(space).some(s => s.id === e.dataset.sp)) return e; } return null; };
const glBezCelu = () => { for (const e of document.querySelectorAll('.jk-tab.cel, .prz-kb.cel')) e.classList.remove('cel'); };

addEventListener('keydown', e => {
  if (e.defaultPrevented || e.isComposing || openPop || drag || !space || !pulpitTu() || !glRodzic(space.id)) return; const tg = e.target; if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable) return;
  if (e.key === 'ArrowUp' && e.altKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); glWyjdz(); return; }
  if (e.key !== 'Escape' || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || L.max || PDL.polka || PDL.karta || WSZ.el || !(nadPulpitem() || !allIds().length) || arr(pdlApi()?.zaznaczone).length) return; e.preventDefault(); glWyjdz();
});
document.head.append(h('style', { id: 'jk-gl-styl', text: `
.jk .prz-k[data-ton="pulpit"] .prz-kb{overflow:hidden;background:var(--plate-2)!important;color:var(--ink)!important;box-shadow:inset 0 0 0 1px var(--rule-2),0 8px 18px -10px rgba(0,0,0,.55)}
.jk .prz-k[data-ton="pulpit"] .prz-kb.cel{outline:3px solid var(--hand);outline-offset:2px}
.jk .gl-mini{position:absolute;inset:0 0 25px;overflow:hidden;pointer-events:none;display:grid}.jk .gl-mini[hidden]{display:none}
.gl-mini>.wsz-mini,.gl-duch>.wsz-mini{aspect-ratio:auto;width:100%;height:100%;border-radius:0;box-shadow:none}
.gl-pusty{display:grid;place-items:center;color:var(--ink-3)}
.jk .prz-k[data-ton="pulpit"] .prz-pol-in{position:absolute!important;inset:auto 0 0 0!important;height:25px!important;padding:0 8px!important;display:flex!important;align-items:center;justify-content:flex-start;gap:0}
.jk .prz-k[data-ton="pulpit"]:has(.gl-mini[hidden]) .prz-pol-in{inset:0!important;height:auto!important}
.jk .prz-k[data-ton="pulpit"] :is(.prz-pol-ik,.prz-pol-op,.prz-pol-ot){display:none!important}
.jk .prz-k[data-ton="pulpit"] .prz-pol-im{font-size:12.5px!important;font-weight:700;-webkit-line-clamp:1!important;text-align:left}
.gl-duch{position:fixed;z-index:60;transform-origin:0 0;pointer-events:none;overflow:hidden;border-radius:6px;will-change:transform,opacity}
.gl-wyjdz{display:flex;align-items:center;gap:5px;flex:none;max-width:220px;height:24px;padding:0 9px 0 6px;border:0;border-radius:7px;background:color-mix(in srgb,var(--hand) 16%,transparent);color:var(--ink);font:inherit;font-size:12.5px;font-weight:650;cursor:pointer}.gl-wyjdz[hidden]{display:none}
.gl-wyjdz span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.gl-wyjdz:hover{background:color-mix(in srgb,var(--hand) 28%,transparent)}
.gl-wyjdz.tel{position:absolute;left:0;right:0;top:0;z-index:6;height:46px;max-width:none;padding:0 14px 0 12px;border-radius:0;font-size:14.5px;background:var(--plate);box-shadow:0 1px 0 var(--rule-2)}.pdl.gl-w>.pdl-s{top:46px}
.jk-tab .gl-dalej{opacity:.6;margin:0 5px;font-weight:400}
` }));
