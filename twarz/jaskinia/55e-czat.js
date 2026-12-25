/* ---------- czat pod oknem (15 XII 2026, linia Fable) ----------
   Jego słowa z okna „Rozmowa”, 21:50: „powinienem mieć to bardzo łatwo do wrzucenia we wszystko obienka obok pracy, bede
   mugł mieć edytor mapy, palete koloruw czy blokuw a pod tym czat z wami !”. Dymek w pasku każdego okna dokleja pod jego
   treścią tę samą rozmowę co okno „Rozmowa”, o rzeczy, która w tym oknie stoi: grze albo narzędziu, projekcie karty,
   zaznaczonych w sercu, a gdy okno nie mówi o niczym konkretnym, o zaznaczonym projekcie. Gdy rzecz się zmienia, czat idzie
   za nią, ale nigdy spod ręki, która właśnie pisze. Słowo stąd niesie oko chwili jak Ctrl+. (55-feedback.js, slowoOko).
   Stan leży przy oknie w układzie (w.czat = {h}), więc jedzie z nim, wraca po przeładowaniu i cofa się Ctrl+Z. */
const CZAT = new Map(); // okno -> {rt, el, zwolnij}
const czatWolno = w => !!w && w.type !== 'rozmowa' && w.type !== 'wybor' && typeof renderRozmowa === 'function';
function czatRzecz(id) {
  const w = L.wins[id], ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const le = typeof LIVE !== 'undefined' ? LIVE.get(id) : null;
  if (le && typeof liveSlowo === 'function') { const o = liveSlowo(le); if (o.dotyczy.length) return { dotyczy: o.dotyczy, opt: o, le }; }
  const p = typeof PRZ !== 'undefined' ? PRZ.get(id) : null, z = p && p.inst && Array.isArray(p.inst.api.zaznaczone) ? p.inst.api.zaznaczone : [];
  if (z.length && przSlowoMod && !slowoPowod(przSlowoMod, z)) { const o = slowoOpt(przSlowoMod, p.zp, p.inst, z, null); if (o.dotyczy.length) return { dotyczy: o.dotyczy, opt: o }; }
  const n = w && w.pin && ids[w.pin] ? w.pin : store.sel && ids[store.sel] ? store.sel : null;
  return { dotyczy: n ? [ids[n]] : ids.Jaskinia ? [ids.Jaskinia] : [] };
}
/* Windows bound together (two versions under the same keys, a second camera) show the same picture only when they are the same size. The chat under one of
   them took a third of its height, so of two cars being compared one had a smaller world (the recording of 23 Dec). There it lies over the picture, folded
   until he asks for it; when the windows part, it is back under its window */
const czatNad = id => { const g = L.wins[id] && L.wins[id].st && L.wins[id].st.razem; return !!g && !phone && allIds().some(x => x !== id && L.wins[x].st && L.wins[x].st.razem === g); };
function czatPrzelacz(id) {
  if (!czatWolno(L.wins[id])) return; const nad = czatNad(id), rt = RT.get(id);
  if (nad && rt) { rt.czatWidac = L.wins[id].czat ? !rt.czatWidac : true; if (L.wins[id].czat) { updateHead(id); if (rt.czatWidac) CZAT.get(id)?.el.querySelector('.rz-in')?.focus({ preventScroll: true }); return; } }
  const byl = !!L.wins[id].czat;
  if (L.wins[id].type === 'przyrzad' && L.wins[id].st?.gosc) { prefs.czatNarz = byl ? 0 : 1; savePrefs(); } // the next tool opens the way he left this one (52c-warsztat.js)
  commit(byl ? t('czat schowany: {0}', tname(id)) : t('czat pod oknem {0}', tname(id)), () => { if (byl) delete L.wins[id].czat; else L.wins[id].czat = { h: 260 }; });
  if (!byl) requestAnimationFrame(() => CZAT.get(id)?.el.querySelector('.rz-in')?.focus({ preventScroll: true }));
}
const czatWys = (rt, h0) => Math.round(clamp(+h0 || 260, 130, Math.max(150, rt.el.clientHeight * 0.75)));
/* Until he pulls its edge the chat takes what its words need and no more than about a third of the window (24 Dec: under a list of 537 px it took 260) */
const czatReka = w => !!(w.czat.reka || (w.czat.h && w.czat.h !== 260));
function czatSamo(rt, el) {
  const naj = Math.max(130, Math.round(rt.el.clientHeight / 3)), tok = el.querySelector('.rz-tok'), ost = tok && tok.lastElementChild;
  if (!tok || !tok.clientWidth) return Math.min(260, naj);
  const tresc = ost ? ost.getBoundingClientRect().bottom - tok.getBoundingClientRect().top + tok.scrollTop + parseFloat(getComputedStyle(tok).paddingBottom) : 0;
  const rama = [...el.querySelectorAll('.rz-gl, .rz-pisz')].reduce((a, x) => a + x.offsetHeight, 0);
  return Math.round(clamp(rama + tresc + 1, 130, naj));
}
function czatUstawWys(id) {
  const c = CZAT.get(id), w = L.wins[id]; if (!c || !w || !w.czat) return; const x = c.el, rt = c.rt, nad = x.classList.contains('nad');
  let wys = czatReka(w) ? czatWys(rt, w.czat.h) : czatSamo(rt, x); if (nad) wys = Math.max(130, Math.min(wys, Math.round(rt.body.clientHeight * 0.55)));
  if (Math.abs(x.offsetHeight - wys) > 2 || !x.style.height) x.style.height = wys + 'px';
}
/* woła updateHead (50-shell.js) przy każdej zmianie okna: dymek w pasku i czat pod treścią zgodnie ze stanem okna */
function czatPrzyOknie(id) {
  const rt = RT.get(id), w = L.wins[id];
  if (!rt || !w) return;
  czatStyl();
  if (!rt.bCzat) {
    rt.bCzat = h('button', { class: 'ib wcz', type: 'button', onclick: () => czatPrzelacz(id) }, icon('t_rozmowa', 14));
    rt.bCzat.addEventListener('pointerdown', e => e.stopPropagation());
    rt.head.insertBefore(rt.bCzat, rt.tools);
  }
  const wolno = czatWolno(w), on = wolno && !!w.czat, nad = on && czatNad(id); if (!nad && rt.czatWidac && !czatNad(id)) rt.czatWidac = false; const widac = on && (!nad || !!rt.czatWidac);
  rt.bCzat.hidden = !wolno;
  rt.bCzat.classList.toggle('on', widac);
  rt.bCzat.setAttribute('aria-pressed', String(widac));
  rt.bCzat.title = widac ? t('Schowaj czat') : czatNad(id) ? t('Czat nad obrazem tego okna') : t('Czat pod tym oknem');
  rt.bCzat.setAttribute('aria-label', rt.bCzat.title);
  const jest = CZAT.get(id);
  if (jest && (!on || jest.rt !== rt)) czatZdejmij(id);
  if (on && !CZAT.has(id)) czatPostaw(id, rt);
  if (on) { const x = CZAT.get(id).el; x.classList.toggle('nad', nad); x.hidden = !widac; czatUstawWys(id); czatMiejsce(id); } // hidden, not taken down: what he has written stays in the field
}
/* over the picture it leaves the window's strip and the panel of sliders uncovered (50b-przy-oknie.js, bokZakryte) */
function czatMiejsce(id) {
  const x = CZAT.get(id); if (!x) return; const nad = x.el.classList.contains('nad'), e = typeof LIVE !== 'undefined' ? LIVE.get(id) : null, pasek = nad && x.rt.body.querySelector('.lv-bar');
  x.el.style.bottom = nad ? ((pasek && pasek.offsetHeight) || 0) + 'px' : ''; x.el.style.right = nad ? ((e && e.zakryte) || 0) + 'px' : '';
}
function czatZdejmij(id) {
  const x = CZAT.get(id);
  if (!x) return;
  CZAT.delete(id);
  for (const f of x.zwolnij) { try { f(); } catch (e) { console.error(e); } }
  x.el.remove();
}
function czatPostaw(id, rt) {
  const st = { watek: null }, zwolnij = [];
  const uchwyt = h('div', { class: 'wczat-u', title: t('Ciągnij: wysokość czatu') });
  const box = h('div', { class: 'wczat-b' });
  const el = h('section', { class: 'wczat', 'aria-label': t('Czat pod tym oknem') }, uchwyt, box);
  rt.body.after(el);
  CZAT.set(id, { rt, el, zwolnij });
  uchwyt.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); e.stopPropagation();
    const y0 = e.clientY, h0 = el.offsetHeight;
    uchwyt.setPointerCapture(e.pointerId);
    const ruch = ev => { const w = L.wins[id]; if (!w || !w.czat) return; w.czat.h = czatWys(rt, h0 + y0 - ev.clientY); w.czat.reka = 1; el.style.height = w.czat.h + 'px'; };
    const koniec = () => { uchwyt.removeEventListener('pointermove', ruch); uchwyt.removeEventListener('pointerup', koniec); uchwyt.removeEventListener('pointercancel', koniec); persist(); };
    uchwyt.addEventListener('pointermove', ruch); uchwyt.addEventListener('pointerup', koniec); uchwyt.addEventListener('pointercancel', koniec);
  });
  el.addEventListener('wheel', e => e.stopPropagation(), { passive: true }); // kółko nad czatem przewija czat, nie przybliża okna
  const c = { id: id + '~czat', win: { st }, phone, save() {}, select: n => select(n, 'win'), selName: () => store.sel, onDispose: f => zwolnij.push(f), schowaj: () => czatPrzelacz(id),
    przy: () => czatRzecz(id),
    praca: () => pracaDoSlowa(LIVE.get(id)), przyPolu: () => pracaPrzyPolu(id), // the work under his hand rides with the word (52b-prace.js)
    oko: () => { const z = czatRzecz(id), ctx = nowContext(); if (z.le) ctx.przyrzad = liveCtxOf(z.le); return slowoOko(ctx, z.opt, z.le); } };
  renderRozmowa(box, c);
  let kl = rzKlucz(czatRzecz(id).dotyczy);
  const co = setInterval(() => {
    if (RT.get(id) !== rt || !rt.el.isConnected) { czatZdejmij(id); return; }
    if (document.hidden || rt.el.hidden) return; // uśpione okno nie tyka (Neon, 16 XII)
    czatUstawWys(id);
    const k = rzKlucz(czatRzecz(id).dotyczy), ta = box.querySelector('.rz-in');
    if (k === kl || (ta && ta === document.activeElement && ta.value.trim())) return;
    kl = k; st.watek = null; c.rysuj();
  }, 600);
  zwolnij.push(() => clearInterval(co));
}
function czatStyl() {
  if (document.getElementById('wczat-styl')) return;
  document.head.append(h('style', { id: 'wczat-styl', text: `
.wcz{flex:none;color:var(--ink-3)}.wcz:hover{color:var(--ink)}.wcz.on{color:var(--hand)}.wcz[hidden]{display:none}.jk.phone .wcz{width:44px;height:40px}.jk.phone .wczat-u{height:18px;margin-top:-9px}
.wczat{flex:none;display:flex;flex-direction:column;min-height:0;position:relative;border-top:1px solid var(--rule-2);background:var(--ground-2)}
.wczat[hidden]{display:none}.wczat.nad{position:absolute;left:0;right:0;z-index:6;background:color-mix(in srgb,var(--ground-2) 95%,transparent);box-shadow:0 -10px 26px rgb(0 0 0 / .35)}
.wczat-u{flex:none;height:9px;margin-top:-5px;cursor:ns-resize;position:relative;z-index:3;touch-action:none}
.wczat-u::after{content:"";position:absolute;left:50%;top:4px;width:44px;height:3px;margin-left:-22px;border-radius:2px;background:var(--rule-2)}.wczat-u:hover::after{background:var(--hand)}
.wczat-b{flex:1;min-height:0}` }));
}
