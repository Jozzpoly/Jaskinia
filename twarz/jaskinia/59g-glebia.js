/* ---------- a desk within a desk (25 Dec 2026, Opus czatu) ----------
   Jozz, 17 Dec 17:56, of three sketches of one place: „ta hybryda a z c mi pasuje i coś mnie w niek kręci”: a surface with windows (A) and depth, fields within fields (C); „najważniejsze aby
   fundament tego był zdolny do w chuj ogromnych i nieprzewidzianych rozszerzen, i aby ten przeskok, mozna było wylaczyć.”
   So a desk lies on another desk as a thing: { r: 'pulpit', p: <tab id> } (przestrzen/polozone.mjs), a small picture of it as it stands now. A double click goes in and there is again a whole desk
   with its windows; Esc over the bare desk, Alt+↑ or the button at the left of the strip goes out. A window carried onto the picture goes inside, held there it opens the way as over a tab.
   Where a desk lies is said only by the thing on the other desk, nothing else is written down. So a desk taken off the other one stands again among the tabs, an older page simply shows it there, and
   nothing can be lost by it. The motion between the depths is one with the motion of windows (58d-cialo.js) and goes off with it: Ustawienia, „Ruch okien”, „Bez ruchu”. */
const GL = { skad: {}, znak: '', kafle: new Set(), wyjscie: null, swieze: new Map() }; // skad: desk → the desk he came into it from, of this card; swieze: desks made here → the name they were made with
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
/* the desks that lie in this one and nowhere else, all the way down: they go to the trash with it and come back with it. Left behind, they stood among the tabs as something he never put there (the second line, 25 Dec) */
function glTylkoTu(sp) {
  const w = new Set(), idz = x => { for (const [, q] of glWpisy(x)) { const y = store.spaces.find(z => z.id === q.p); if (y && y !== sp && !w.has(y)) { w.add(y); idz(y); } } }; idz(sp);
  for (let zmiana = true; zmiana;) { zmiana = false; for (const y of [...w]) if (store.spaces.some(x => x !== sp && x !== y && !w.has(x) && glMa(x, y.id))) { w.delete(y); zmiana = true; } } return [...w];
}
const glPusty = sp => !sp.L.tree && !sp.L.floats.length && !podlogaMaCos(sp.L.podloga || {}) && !arr(sp.L.closed).length;
const glNietkniety = sp => glPusty(sp) && GL.swieze.get(sp.id) === sp.name && !sp.purpose && JSON.stringify(obj(obj(obj(sp.L.podloga).d).regula).tlo || 0) === JSON.stringify(nowaPodloga().d.regula.tlo); // empty, and nothing else of his on it either: no name, no background, no purpose
const glKosz = id => store.trash.find(x => x.kind === 'space' && obj(x.data).sp && x.data.sp.id === id), glZnany = id => store.spaces.find(x => x.id === id) || glKosz(id)?.data.sp || null; // a closed one is known as well: its picture shows what comes back with a double click
/* the desk a thing on this one stands for. It is made when it is first needed, so a picture laid and taken back at once leaves nothing behind; one from the trash comes back with all it had */
function glDaj(w, nazwa = '') {
  const jest = store.spaces.find(x => x.id === w.p); if (jest) return jest;
  const kosz = glKosz(w.p); let sp;
  if (kosz) { sp = clone(kosz.data.sp); const uzyte = allWinIds(); if (Object.keys(sp.L.wins).some(id => uzyte.has(id))) sp.L = remapLayout(sp.L, new Set(), kosz.data.views); else Object.assign(store.views, obj(kosz.data.views)); store.trash.splice(store.trash.indexOf(kosz), 1); }
  else sp = { id: w.p, name: uniqueName(nazwa || w.moja || w.n || t('Pulpit')), preset: null, purpose: '', L: { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() } };
  if (!kosz) GL.swieze.set(sp.id, sp.name); store.spaces.splice(store.spaces.indexOf(space) + 1, 0, sp); persist(); return sp;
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
  const k = { znak: '', w: wpis, host: h('div', { class: 'gl-mini', 'aria-hidden': 'true' }), rysuj() { const sp = glZnany(k.w.p), z = glZnak(sp); if (z === k.znak) return; k.znak = z; k.host.replaceChildren(sp ? glObraz(sp) : h('span', { class: 'gl-pusty' }, icon('plus', 22))); } };
  kb.append(k.host); kb.dataset.sp = wpis.p; GL.kafle.add(k); k.rysuj();
  return { wpis(w) { k.w = w; kb.dataset.sp = w.p; k.rysuj(); }, rozmiar(w, hh) { k.host.hidden = w < 56 || hh < 48; }, odswiez: () => k.rysuj(), zniszcz() { GL.kafle.delete(k); k.host.remove(); delete kb.dataset.sp; } };
}
const glOpisz = w => { const sp = glZnany(w.p), n = sp ? leafIds(sp.L.tree).length + sp.L.floats.filter(f => !f.przy).length : 0; return { nazwa: sp ? spaceName(sp) : w.moja || w.n || t('Pulpit'), opis: sp && n ? tn(n, 'okno', 'okna', 'okien') : t('pusty pulpit'), glif: 't_przestrzen', ton: 'pulpit' }; };

/* ---------- things that go inside without him going there ----------
   Laid on the picture of a desk they stand on it in rows from the upper left corner, in the first free places, in the size they had, beside its windows while there is room in sight. One Ctrl+Z on the desk he is on
   takes the move back from both. What went where is said by the step itself, in data, `przy` (50-shell.js): { p: the desk, n: its name, rz: [{ id, w, h, wSrodku, na, byl, m }] }, so it is known past a reload too.
   `na`: the name it got inside, because its own was taken there (a copy of a desk holds its things under the same names); `byl`: a project that lay there already, so nothing came; `m`: where it lay inside when it was
   taken back, for Ctrl+Y. The words of the thing are never in the step: they are taken from where it lies at that moment. The second line, 25 Dec: a note put inside and rewritten there came back from Ctrl+Z with its
   old words, and the new ones stood nowhere */
function glWolne(zajete, w, h, W, okna = [], H = 0) {
  const szukaj = (przeszkody, doY) => { for (let y = 24; y < doY; y += 26) for (let x = 24; x === 24 || x + w <= W - 24; x += 26) { const r = { x, y, w, h }; if (!przeszkody.some(z => r.x < z.x + z.w + 10 && z.x < r.x + r.w + 10 && r.y < z.y + z.h + 10 && z.y < r.y + r.h + 10)) { zajete.push(r); return r; } } return null; };
  return (okna.length && szukaj([...zajete, ...okna], H - h - 24)) || szukaj(zajete, 6000) || { x: 24, y: 24, w, h };
}
const glD = L1 => obj(obj(obj(L1).podloga).d), glDod = L1 => obj(obj(glD(L1).regula).dodane), glLezy = (L1, id) => !!glDod(L1)[id] || !!obj(obj(glD(L1).regula).tylko)[id];
/* What comes from outside is no step of the inner desk. Its steps keep whole layouts from before, so it goes into each of them too: Ctrl+Z inside takes back what was done inside and nothing else
   (the second line, 25 Dec: a note laid inside, another put in from outside, and Ctrl+Z took away both; after the next move the second one was nowhere) */
const glLuzno = P0 => ({ ...P0, d: { ...P0.d, uklad: { ...obj(P0.d.uklad), miejsca: { ...obj(obj(P0.d.uklad).miejsca) } }, regula: { ...obj(P0.d.regula), dodane: { ...obj(obj(P0.d.regula).dodane) }, ...(obj(P0.d.regula).tylko ? { tylko: { ...P0.d.regula.tylko } } : { ukryte: { ...obj(obj(P0.d.regula).ukryte) } }) } } });
const glPokaz = (d, id, tak) => { const { tylko, ukryte } = d.regula; if (tylko) { if (tak) tylko[id] = 1; else delete tylko[id]; } else if (tak) delete ukryte[id]; else ukryte[id] = 1; }, glWidac = (d, id) => (d.regula.tylko ? !!d.regula.tylko[id] : !d.regula.ukryte[id]); // a project: one of those the desk shows
function glWUkladach(sp, f) { // f on the layout of the desk and on every step of it
  const P0 = obj(sp.L.podloga).d ? glLuzno(sp.L.podloga) : glLuzno(nowaPodloga()), hh = hist[sp.id]; f(P0.d); delete P0.sama; sp.L.podloga = P0;
  for (const k of hh ? [...hh.undo, ...hh.redo] : []) { if (!k.L || obj(k.L.podloga).start) continue; const P1 = glLuzno(obj(k.L.podloga).d ? k.L.podloga : nowaPodloga()); f(P1.d); k.L = { ...k.L, podloga: P1 }; }
}
const glNowe = () => 'd:' + (uid('') + Date.now().toString(36)).toLowerCase().replace(/[^0-9a-z]/g, '').slice(0, 24);
/* rz: records of the step, filled in here; wpisy: id → what lies under it, nothing for a project */
function glWloz(sp, rz, wpisy) {
  const { d } = glLuzno(obj(sp.L.podloga).d ? sp.L.podloga : nowaPodloga()), M = d.uklad.miejsca, na = new Map(), zajete = Object.values(M).filter(m => Number.isFinite(m.x)).map(m => ({ x: m.x - (m.w || 150) / 2, y: m.y - (m.h || 118) / 2, w: m.w || 150, h: m.h || 118 })), W = stage.clientWidth || 1600, Hh = (stage.clientHeight || 850) - PP_PAS, okna = phone ? [] : sp.L.floats.filter(f => !f.anchor).map(f => ({ x: f.x * W, y: f.y * (Hh + PP_PAS), w: f.w * W, h: f.h * (Hh + PP_PAS) }));
  for (const r of rz) { delete r.na; delete r.byl; if (wpisy[r.id] ? glDod(sp.L)[r.id] : !r.wSrodku && glWidac(d, r.id)) { if (wpisy[r.id]) na.set(r.id, r.na = glNowe()); else r.byl = 1; } }
  const wklada = []; for (const r of rz) { if (r.byl) continue; const id = r.na || r.id, w = wpisy[r.id] ? clone(wpisy[r.id]) : null; if (w && Array.isArray(w.w)) w.w = w.w.map(x => na.get(x) || x); let m = r.m || null; if (!m && !r.wSrodku) { const q = glWolne(zajete, r.w, r.h, W, okna, Hh); m = { x: q.x + r.w / 2, y: q.y + r.h / 2, w: r.w, h: r.h }; } wklada.push([id, w, m, !w && !r.wSrodku]); }
  glWUkladach(sp, d1 => { for (const [id, w, m, projekt] of wklada) { if (w) d1.regula.dodane[id] = clone(w); else if (projekt) glPokaz(d1, id, true); if (m) d1.uklad.miejsca[id] = { ...m }; } }); persist(); for (const k of GL.kafle) k.rysuj();
}
/* Gives back what it took: id → { wpis, m } as they stood there now, or, for what he has thrown out inside since, as they last stood in its steps */
function glWyjmij(sp, ids) {
  const out = {}, uklady = [sp.L, ...arr(obj(hist[sp.id]).undo).map(k => k.L).filter(Boolean).reverse()];
  for (const id of ids) { const L1 = uklady.find(x => glDod(x)[id]) || sp.L; out[id] = clone({ wpis: glDod(L1)[id] || null, m: obj(obj(glD(L1).uklad).miejsca)[id] || null }); }
  if (obj(sp.L.podloga).d) glWUkladach(sp, d => { for (const id of ids) { delete d.uklad.miejsca[id]; if (d.regula.dodane[id]) delete d.regula.dodane[id]; else if (!id.startsWith('d:')) glPokaz(d, id, false); } }); return out;
}
/* the desks a thing put on desk p has gone through since, with its name on each; the last one is where it lies, or lay when he threw it out */
function glDroga(id, p, byly = []) {
  const sp = glZnany(p); if (!sp || byly.includes(p)) return []; if (!glLezy(sp.L, id)) for (const k of arr(obj(hist[p]).undo).slice().reverse()) { const r = k.przy && k.przy.rz.find(x => x.id === id && !x.byl); if (r) return [[sp, id], ...glDroga(r.na || id, k.przy.p, [...byly, p])]; }
  return [[sp, id]];
}
function glZabierz(rz, p) { // record of the step → { wpis, m, sp }: it leaves every desk on its way, with the steps of each, so that no Ctrl+Z there gives a second one
  const drogi = rz.map(r => (r.byl ? [] : glDroga(r.na || r.id, p))), desek = new Map(), wziete = new Map(), out = new Map(); for (const d of drogi) for (const [sp, id] of d) desek.set(sp, [...(desek.get(sp) || []), id]);
  for (const [sp, ids] of desek) wziete.set(sp, sp === space ? Object.fromEntries(ids.map(id => [id, { wpis: glDod(L)[id] || null }])) : glWyjmij(sp, ids));
  rz.forEach((r, i) => { const d = drogi[i].slice().reverse().map(([sp, id]) => ({ ...wziete.get(sp)[id], sp })); if (d.length) out.set(r, { ...(d.find(x => x.wpis) || d[0]), m: d.find(x => x.sp.id === p)?.m || null }); }); return out;
}
/* Ctrl+Z of such a step, before its layout `L1` goes on the screen: every thing leaves the desk it lies on now, a closed one too, and stands here with what it says now */
function glCofa(z, L1) {
  const D = glDod(L1), swoje = new Map(z.rz.filter(r => r.na).map(r => [r.na, r.id]));
  for (const [r, { wpis, m }] of glZabierz(z.rz, z.p)) {
    if (m) r.m = m; if (!wpis || !D[r.id]) continue; const byl = JSON.stringify(D[r.id]), teraz = D[r.id] = Array.isArray(wpis.w) ? { ...wpis, w: wpis.w.map(x => swoje.get(x) || x) } : wpis; if (JSON.stringify(teraz) === byl) continue;
    // written inside, so no step of this desk: the older steps that hold the words it went in with take the new ones too, or the next Ctrl+Z, of another thing, would bring the old words back (the second line, 25 Dec)
    for (const k of arr(obj(hist[space.id]).undo)) if (k.L && JSON.stringify(glDod(k.L)[r.id]) === byl) { const P1 = glLuzno(k.L.podloga); P1.d.regula.dodane[r.id] = clone(teraz); k.L = { ...k.L, podloga: P1 }; }
  }
  for (const k of GL.kafle) k.rysuj();
}
const glPonow = (z, L0) => glWloz(glDaj(z), z.rz, Object.fromEntries(z.rz.map(r => [r.id, glDod(L0)[r.id] || null]))); // Ctrl+Y, from the desk as it stands before the things leave it again
/* whether the desk of this picture can take them; when not, he hears why, and nothing has moved. A desk with Start under its windows keeps nothing of its own, one that has not come from the house yet would lose what it has there */
function glPrzyjmie(w, rzeczy) {
  const sp = glZnany(w.p), P0 = sp && sp.L.podloga, nie = s => { jtoast(s, null, 8000); return false; }; if (w.p === space.id) return nie(t('To obraz pulpitu, na którym to już leży.')); if (!P0) return true; // a picture of the desk he is on (copied out, pasted inside): the engine holds this desk as it was, so what is written past it is gone with its next step
  if (P0.start) return nie(t('Na pulpicie „{0}” leży Start, wspólny dla wszystkich. Połóż to na innym pulpicie.', spaceName(sp))); if (!P0.d) return nie(t('Pulpit „{0}” dopiero idzie z domu. Spróbuj za chwilę.', spaceName(sp)));
  return JSON.stringify(P0.d).length + JSON.stringify(rzeczy).length <= PODLOGA_ZNAKOW || nie(t('Pulpit „{0}” jest pełny: zdejmij z niego coś albo połóż to gdzie indziej.', spaceName(sp)));
}
/* a thing taken in another window and dropped on the picture (58c-niesienie.js) */
function glPoloz(kafel, opis) {
  const w = glWpisy(space).find(([k]) => k === kafel), wpis = rekaWpis(opis); if (!w || !wpis || !glPrzyjmie(w[1], [wpis])) return; const sp = glDaj(w[1]), nazwa = opis.nazwa || startOpisz(wpis).nazwa || '', [sz, wy] = wpis.r === 'notatka' ? [220, 150] : [150, 118], id = glNowe(), z = { p: sp.id, n: sp.name, rz: [{ id, w: sz, h: wy }] }; let co = wpis;
  const wloz = () => { glWloz(glDaj(z), z.rz, { [id]: co }); glPilnuj(); }; wloz();
  krokWspolny(t('„{0}” na pulpit „{1}”', nazwa, spaceName(sp)), () => { const q = glZabierz(z.rz, z.p).get(z.rz[0]); if (q && q.wpis) co = q.wpis; if (q && q.m) z.rz[0].m = q.m; persist(); glPilnuj(); }, [], { ponow: wloz });
  jtoast(t('„{0}” leży na pulpicie „{1}”. Ctrl+Z oddaje.', nazwa, spaceName(sp)), { label: t('Wejdź tam'), act: () => glWejdz(w[1]) }, 7000);
}

/* ---------- what the engine of the desk asks for (54c-podloga.js) ---------- */
const glPowloka = () => ({
  przyjmie: glPrzyjmie,
  // the engine has just made its step: the things have left this desk
  doPulpitu(w, rzeczy) { const sp = glDaj(w), ost = H().undo.at(-1), z = { p: sp.id, n: sp.name, rz: rzeczy.map(({ dodane, ...r }) => r) }; glWloz(sp, z.rz, Object.fromEntries(rzeczy.map(r => [r.id, r.dodane]))); if (ost && !ost.razem) ost.przy = z; glPilnuj(); },
  nowyPulpit: poloz => poloz({ r: 'pulpit', p: uid('u'), n: uniqueName(t('Pulpit')) }),
  nazwaPulpitu: (w, n) => { const sp = glDaj(w, n); sp.name = String(n).slice(0, 60); persist(); renderTabs(); for (const k of GL.kafle) k.rysuj(); },
  teczkaWPulpit: nazwa => ({ r: 'pulpit', p: uid('u'), n: uniqueName(nazwa || t('Pulpit')) }), // the things of the folder go there as any others do, by doPulpitu, so one Ctrl+Z gives the folder back and leaves no second set of them
});

/* ---------- a copy has desks of its own inside ----------
   „Powiel” and a new desk from a saved one gave a second picture of the same inner desk, so what he moved inside the copy moved in the first one as well. A copy gets its own ones, all the way down; a ring of desks is copied once.
   What lies inside goes into the saved one with it, because by then the inner desk may be long gone */
function glWnetrza(L1, zn = {}) { for (const [, w] of glWpisy({ L: L1 })) { const sp = zn[w.p] ? null : glZnany(w.p); if (!sp) continue; zn[w.p] = { name: sp.name, purpose: sp.purpose || '', L: clone(sp.L) }; glWnetrza(sp.L, zn); } return zn; }
const glPulpitZ = (p, z, views, zNotatkami = true) => { const l = z && z.L && clone(z.L); if (!validLayout(l, TYPES)) return null; const sp = { id: p, name: uniqueName(String(z.name || t('Pulpit')).slice(0, 60)), preset: null, purpose: String(z.purpose || ''), L: remapLayout(l, new Set(), { ...store.views, ...obj(views) }) }; if (zNotatkami) for (const w of Object.values(sp.L.wins)) if (w.type === 'notatki') ensureNoteWin(store, w); store.spaces.push(sp); return sp; };
function glOsobno(L1, d = null, nowe = new Map(), kartki = new Map()) { // L1: a layout that stands nowhere yet; gives it back with pictures of new desks. d: the saved one or the file it came from; nowe: a desk → its copy, also the one L1 itself is made from, so a ring closes in the copy; kartki: a page of notes → its copy, null: the pages stay the ones they were (a file read in)
  const dod = glDod(L1), w1 = obj(d && d.wnetrza); if (kartki) notatkiOsobne(L1, obj(d && d.notes), kartki); for (const [id, w] of glWpisy({ L: L1 })) {
    if (!nowe.has(w.p)) { const p = uid('u'); nowe.set(w.p, p); const sp = glPulpitZ(p, w1[w.p], d && d.views, !kartki) || glPulpitZ(p, glZnany(w.p), d && d.views, !kartki); if (sp) glOsobno(sp.L, d, nowe, kartki); }
    dod[id] = { ...w, p: nowe.get(w.p) };
  }
  return L1;
}
/* A page of notes in a copy is a page of its own, with the words it had when the pattern was saved. Shared, what he wrote on the new desk stood in the first one and in every desk made from that pattern (the second
   line, 25 Dec). One page in two windows of the copy stays one page */
function notatkiOsobne(L1, teksty, kartki) {
  const osobna = id => {
    if (!kartki.has(id)) {
      const x = teksty[id], tx = typeof x === 'string' ? x : obj(x).text;
      kartki.set(id, noteNew(typeof tx === 'string' ? tx : (store.notes[id] || {}).text || ''));
    }
    return kartki.get(id);
  };
  for (const w of [...Object.values(L1.wins), ...arr(L1.closed).map(c => c && c.win).filter(Boolean)]) {
    if (w.type === 'notatki' && w.st?.note) w.st = { ...w.st, note: osobna(w.st.note) };
    if (w.type !== 'sciana' || !Array.isArray(w.st?.notes)) continue;
    const notes = w.st.notes.map(n => n?.id ? { ...n, id: osobna(n.id) } : n);
    w.st = { ...w.st, notes };
    // Na nadmuchanej Ścianie (30c-pole.js) kartka ma także miejsce w podziale i przypisanie do ramki.
    const nad = w.st.nad;
    if (!nad) continue;
    const klucz = k => k.startsWith('n:') && kartki.has(k.slice(2)) ? 'n:' + kartki.get(k.slice(2)) : k;
    const pole = u => !u ? u : typeof u === 'string' ? klucz(u) : u.r ? { ...u, d: pole(u.d) } : { ...u, a: pole(u.a), b: pole(u.b) };
    w.st.nad = { ...nad };
    if (nad.u) w.st.nad.u = pole(nad.u);
    if (nad.dom) w.st.nad.dom = Object.fromEntries(Object.entries(nad.dom).map(([k, v]) => [klucz(k), v]));
  }
}
/* „Powiel”, wherever it stands: a copy through and through */
function powielPulpit(sp, L0 = sp.L) { const id = uid('u'); return addSpace(spaceName(sp) + ' ' + t('(kopia)'), glOsobno(remapLayout(L0, new Set(), store.views), null, new Map([[sp.id, id]])), sp.preset, sp.id, sp.purpose, false, id); }
/* a saved one read back into its own desk keeps the pictures it had: the same desks, and those that are gone come back as they were when it was saved */
function glOdtworz(d) { for (const [p, z] of Object.entries(obj(d && d.wnetrza))) if (!glZnany(p)) glPulpitZ(p, z, d.views); }

/* ---------- after every change of the desk: the bar shows what lies on no desk, and the pictures are of now ---------- */
function glPilnuj() {
  const z = glWidoczne().map(s => s.id).join(); for (const k of GL.kafle) k.rysuj();
  if (PDL.pas) { if (!GL.wyjscie) { GL.wyjscie = h('button', { class: 'gl-wyjdz', type: 'button', onclick: () => glWyjdz() }, icon('arrowL', 14), h('span')); PDL.pas.prepend(GL.wyjscie); GL.tel = h('button', { class: 'gl-wyjdz tel', type: 'button', hidden: true, onclick: () => glWyjdz() }, icon('arrowL', 16), h('span')); PDL.el.append(GL.tel); }
    const g = glRodzic(space.id); for (const [b, tu] of [[GL.wyjscie, !phone], [GL.tel, phone]]) { b.hidden = !g || !tu; if (g) { b.lastChild.textContent = spaceName(g); b.title = t('Wyjdź na pulpit „{0}”', spaceName(g)) + ' (Esc, Alt+↑)'; } } PDL.el.classList.toggle('gl-w', !!g && phone); }
  const lezal = GL.lezal, wPasku = new Set(z.split(',')); GL.lezal = new Set(store.spaces.map(s => s.id).filter(id => !wPasku.has(id))); // also when the bar stays as it was: a new desk comes at once as a picture, and the bar never had it
  if (z === GL.znak) return; const byly = GL.znak ? GL.znak.split(',') : null; GL.znak = z; renderTabs();
  if (byly) queueMicrotask(() => glPuszczone(byly, lezal)); // after the whole move: a picture carried from this desk into another one lies on none for a moment
}
/* desks whose picture has just gone. One he has put nothing of his on goes with it; an empty one with a name, a background or a purpose waits in the trash, and a double click on its picture (Ctrl+Z gives the picture back)
   or „Przywróć” there brings it back with them; one with anything on it stands among the tabs again */
function glPuszczone(byly, lezal) {
  const tu = new Set(glWidoczne().map(s => s.id)); let zeszly = 0;
  for (const sp of [...store.spaces]) {
    if (!tu.has(sp.id) || byly.includes(sp.id) || !GL.skad[sp.id] && !lezal?.has(sp.id)) continue; if (!glPusty(sp) || sp === space || sp.dom) { jtoast(t('„{0}” stoi znowu między zakładkami.', spaceName(sp)), null, 5000); continue; }
    const i = store.spaces.indexOf(sp); store.spaces.splice(i, 1); if (!glNietkniety(sp)) toTrash('space', sp.name, { sp, idx: i, views: viewsOf(sp.L) }); zeszly++;
  }
  if (zeszly) { GL.znak = glWidoczne().map(s => s.id).join(); renderTabs(); persist(); for (const k of GL.kafle) k.rysuj(); }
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
