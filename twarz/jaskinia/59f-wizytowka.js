/* ---------- the card of a desk taken over (25 Dec 2026, Opus czatu) ----------
   Fable, 24 Dec: taking over a desk was „układ okien, nie praca (…) ma nieść stan pracy (która, na którym kroku, co dalej)”. So the tab that came from the house carries a small
   card: who left it and when, where the work stands, the next steps to tick by hand, what moved since he looked last, and two moves: „Biorę” and „Nie teraz”. It lies over the
   windows, can be carried anywhere, folded into a chip or put away, and takes no room from anything. Its place and the ticks are steps of the layout (Ctrl+Z takes them back). */
const WZ = { el: null, tab: null, ruch: new Map(), klucz: '' };
/* he came onto a desk: what he had seen before is kept for the card, and this look is noted */
function wizytowkaWejscie(sp) {
  if (!sp.dom) return;
  const bylo = pulpitKiedySpojrzal(sp.dom.id, 'pw:');
  if (!bylo || Date.now() - Date.parse(bylo) > 60000) { if (bylo) sp.dom.patrzyl = bylo; else delete sp.dom.patrzyl; }
  if (miejsceJa === true) { pulpitSpojrzal(sp.dom.id); pulpitSpojrzal(sp.dom.id, 'pw:'); }
  WZ.tab = sp.id; WZ.ruch.delete(sp.id);
}
function wizytowkaPokaz(sp) {
  if (!sp.dom && pulpitC(sp)) { sp.proba.karta = 'pelna'; persist(); WZ.klucz = ''; wizytowka(); return; }
  const d = sp.dom; if (!d) return;
  const pokaz = () => { d.karta = 'pelna'; wizytowkaWejscie(sp); persist(); WZ.klucz = ''; wizytowka(); };
  if (d.c) return pokaz();
  rzGet('/api/srodowisko/rzecz?historia=1&id=' + d.id).then(async ({ d: o }) => { if (!o || !o.rzecz) return; d.c = pulpitWizyta(o.rzecz.cechy || {}, o.rzecz, await pulpitOd(o.rzecz)); pokaz(); }).catch(() => {});
}
/* what moved since he looked last: a newer version of the desk, words at it or at what stands on it, things on it changed by somebody else, a new version of a game */
async function wizytowkaRuszylo(sp) {
  const d = sp.dom, od = d.patrzyl; if (!od) return [];
  const linie = [], rzeczy = new Set(), gry = new Set();
  for (const w of Object.values(sp.L.wins)) { const st = w.st || {}; for (const id of [st.rzecz, st.zywaDom, (st.praca || {}).id, (st.gosc || {}).id]) if (pulpitId(id || '')) rzeczy.add(id); if ((w.type === 'gra' || w.type === 'karta') && R[w.pin]) gry.add(w.pin); }
  const { d: h0 } = await rzGet('/api/srodowisko/rzecz?historia=10&id=' + d.id).catch(() => ({}));
  const nowe = arr(h0 && h0.historia).filter(x => x.kiedy > od && !pulpitJego(x.kto)).sort((a, b) => (a.kiedy < b.kiedy ? 1 : -1));
  if (nowe.length) linie.push(t('{0}: nowa wersja stanowiska, {1}', pulpitKto(nowe[0].kto), ago(Math.round(Date.parse(nowe[0].kiedy) / 1000))));
  await rzCzytaj(5000);
  const przy = new Set([d.id, ...rzeczy]), slowa = [...RZ.slowa.values()].filter(s => s.utworzono > od && s.cechy.reakcja !== true && !rzAutor(s).ja && arr(s.cechy.dotyczy).some(x => przy.has(x))).sort((a, b) => (a.utworzono < b.utworzono ? 1 : -1));
  if (slowa.length) linie.push(t('Nowe słowa przy tym: {0}. {1}: {2}', slowa.length, rzAutor(slowa[0]).imie, noteTitle(slowa[0].cechy.tresc).slice(0, 70)));
  for (const id of [...rzeczy].slice(0, 6)) {
    const { d: o } = await rzGet('/api/srodowisko/rzecz?id=' + id).catch(() => ({})), r = o && (o.rzecz || o);
    if (r && r.zmieniono > od && !pulpitJego(r.zmienil)) linie.push(t('„{0}”: zmienione przez: {1}', lstr(r.tytul, 50), pulpitKto(r.zmienil)));
  }
  for (const n of gry) { const v = B.versionsOf(R[n]).find(x => Date.parse(x.kiedy || '') > Date.parse(od)); if (v) linie.push(t('{0}: nowa wersja gry „{1}”', R[n].short, B.verLabel(v).slice(0, 60))); }
  return linie.slice(0, 5);
}
/* a word at a step: a line under it opens a small field, Enter keeps, Esc leaves it as it was. It is a step of the layout like the tick, and it goes when he hands the desk back */
function wzSlowo(c, k, i) {
  const moje = (L.stanowisko?.slowa || {})[k] || '', cudze = !moje && (c.uwagi || {})[k];
  if (WZ.pisze !== i) return h('div', { class: 'wiz-u' }, cudze ? h('p', { text: cudze }) : null, h('button', { class: 'wiz-dopisz' + (moje ? ' ma' : ''), type: 'button', title: moje ? t('Popraw słowo przy tym kroku') : t('Powiedz, jak poszło: stanie przy tym kroku i pójdzie, gdy oddasz'), onclick: () => { WZ.pisze = i; WZ.klucz = ''; wizytowka(); WZ.el?.querySelector('.wiz-u textarea')?.focus(); } }, moje || t('dopisz słowo')));
  const ta = h('textarea', { class: 'jk-in', rows: 2, maxlength: 600, 'aria-label': t('Słowo przy kroku: {0}', k), placeholder: t('Jak poszło?') }); ta.value = WZ.szkic ?? moje;
  let koniec = false; const zamknij = zapisz => { if (koniec) return; koniec = true; const v = ta.value.trim(); WZ.pisze = null; WZ.szkic = undefined; WZ.klucz = '';
    if (zapisz && v !== moje) commit(v ? t('słowo przy kroku') : t('usunięte słowo przy kroku'), () => { const s0 = L.stanowisko = { ...L.stanowisko }, sl = { ...s0.slowa }; if (v) sl[k] = v; else delete sl[k]; if (Object.keys(sl).length) s0.slowa = sl; else delete s0.slowa; }); wizytowka(); };
  const rosnij = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight + 2) + 'px'; };
  ta.addEventListener('input', () => { WZ.szkic = ta.value; rosnij(); }); setTimeout(rosnij, 0);
  ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); zamknij(true); } else if (e.key === 'Escape') { e.preventDefault(); zamknij(false); } });
  ta.addEventListener('blur', () => setTimeout(() => { if (ta.isConnected && document.activeElement !== ta) zamknij(true); }, 120));
  return h('div', { class: 'wiz-u pisze' }, ta);
}
const wzZamknij = () => { if (WZ.el) WZ.el.remove(); WZ.el = null; WZ.klucz = ''; };
function wizytowka() {
  if (!stage || !space) return;
  const sp = space, c = pulpitC(sp), d = c && (sp.dom || sp.proba);
  if (!d || !d.karta) { wzZamknij(); if (WZ.tab !== sp.id) WZ.tab = sp.id; return; }
  if (WZ.tab !== sp.id) wizytowkaWejscie(sp);
  const z = (L.stanowisko && L.stanowisko.zrobione) || {}, m = WZ.ruch.get(sp.id), klucz = d.patrzyl ? d.w + d.patrzyl : String(d.w);
  if (!m || m.klucz !== klucz) {
    const nowy = { klucz, linie: null }; WZ.ruch.set(sp.id, nowy);
    if (!sp.dom) nowy.linie = []; else wizytowkaRuszylo(sp).then(l => { nowy.linie = l; if (space === sp) wizytowka(); }).catch(() => { nowy.linie = []; });
  }
  const ruch = WZ.ruch.get(sp.id).linie, ileZ = c.dalej.filter(k => z[k]).length;
  const teraz = JSON.stringify([sp.id, d.w, d.karta, !!d.swiezy, !!d.nowa, c.dalej.map(k => [!!z[k], (L.stanowisko?.slowa || {})[k] || '', (c.uwagi || {})[k] || '']), WZ.pisze, ruch, phone, prefs.lang, spaceName(sp), miejsceJa]);
  if (!WZ.el || !WZ.el.isConnected) { WZ.el = h('aside', { class: 'wizyt', 'aria-label': t('Wizytówka stanowiska') }); WZ.klucz = ''; stage.append(WZ.el); WZ.el.addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); }); }
  if (teraz === WZ.klucz) { wzMiejsce(); return; }
  WZ.klucz = teraz;
  const el = WZ.el, stan = v => { d.karta = v; persist(); WZ.klucz = ''; wizytowka(); };
  el.className = 'wizyt' + (d.karta === 'pigulka' ? ' pigulka' : '');
  if (d.karta === 'pigulka') {
    fill(el, h('button', { class: 'wiz-p wiz-uchwyt', type: 'button', title: t('Rozwiń wizytówkę; można ją przenieść'), 'aria-expanded': 'false', onclick: () => { if (!WZ.niesione) stan('pelna'); } }, icon('info', 13), h('b', { text: spaceName(sp) }), c.dalej.length ? h('span', { text: ileZ + '/' + c.dalej.length }) : null, d.nowa ? h('i', { class: 'pl-kropka' }) : null));
  } else {
    const zdanie = c.na_czym || c.poco, kto = c.kto || t('ktoś z domu');
    fill(el,
      h('header', { class: 'wiz-g wiz-uchwyt' }, h('div', null, h('b', { text: spaceName(sp) }), h('small', { text: t('{0} · {1}', pulpitJego(c.autor) ? t('Twoje stanowisko') : t('zostawia {0}', kto), ago(Math.round(c.kiedy / 1000))) })),
        h('button', { class: 'wiz-x', type: 'button', title: t('Zwiń do paska z nazwą'), 'aria-label': t('Zwiń wizytówkę'), text: '–', onclick: () => stan('pigulka') }),
        h('button', { class: 'wiz-x wiz-schowaj', type: 'button', title: t('Schowaj. Wraca z menu zakładki.'), 'aria-label': t('Schowaj wizytówkę'), onclick: () => { stan(''); jtoast(t('Wizytówka schowana. Wraca z prawego kliknięcia na zakładce.')); } }, icon('close', 13))),
      h('div', { class: 'wiz-s' },
        zdanie ? h('p', { class: 'wiz-na' }, zLinkami(zdanie)) : null,
        c.na_czym && c.poco && c.poco !== c.na_czym ? h('p', { class: 'wiz-po' }, zLinkami(c.poco)) : null,
        c.dalej.length ? h('div', { class: 'wiz-d' }, h('h4', { text: t('Dalej') }), ...c.dalej.map((k, i) => {
          const box = h('input', { type: 'checkbox', 'data-i': i, onchange: e => { const on = e.target.checked; e.target.blur(); commit(on ? t('odhaczony krok') : t('krok znów do zrobienia'), () => { const s0 = L.stanowisko = { ...L.stanowisko }; const zr = { ...s0.zrobione }; if (on) zr[k] = 1; else delete zr[k]; s0.zrobione = zr; }); } });
          box.checked = !!z[k]; return h('div', { class: 'wiz-k' + (z[k] ? ' ok' : ''), 'data-i': i }, h('label', null, box, h('span', { text: k })), wzSlowo(c, k, i));
        })) : null,
        d.patrzyl && ruch && ruch.length ? h('div', { class: 'wiz-r' }, h('h4', { text: t('Od Twojego ostatniego spojrzenia') }), h('ul', null, ruch.map(x => h('li', { text: x })))) : d.patrzyl && ruch ? h('p', { class: 'wiz-cisza', text: t('Od Twojego ostatniego spojrzenia nic się nie ruszyło.') }) : null,
        d.nowa ? h('p', { class: 'wiz-nowsza' }, t('Jest nowsza wersja. '), h('button', { class: 'btn mini', type: 'button', text: t('Pokaż ją'), onclick: () => pulpitNowsza(sp) })) : null),
      h('footer', { class: 'wiz-n' },
        d.swiezy ? h('button', { class: 'btn wiz-biore', type: 'button', text: t('Biorę'), title: t('Zostaje u Ciebie; po prostu pracuj'), onclick: () => { delete d.swiezy; stan('pigulka'); updateUndoUI(); } }) : null,
        d.swiezy ? h('button', { class: 'btn ghost wiz-nie', type: 'button', text: t('Nie teraz'), title: t('Zakładka znika, stanowisko zostaje w domu') + ' (Ctrl+Z)', onclick: () => pulpitNieTeraz(sp) }) : null,
        miejsceJa ? h('button', { class: 'btn ghost wiz-oddaj', type: 'button', text: t('Oddaj…'), title: t('Zostaw z powrotem z jednym zdaniem'), onclick: e => pulpitZostaw(sp.id, e.currentTarget) }) : null,
        miejsceJa && sp.dom ? h('button', { class: 'btn ghost', type: 'button', text: t('Napisz'), title: t('Powiedz coś przy tym stanowisku'), onclick: e => uwagaPop(e.currentTarget, null, { dotyczy: [d.id], nazwy: [spaceName(sp)], przy: t('pulpit „{0}”', spaceName(sp)) }) }) : null));
    el.querySelector('.wiz-s').addEventListener('wheel', e => e.stopPropagation(), { passive: true });
  }
  wzNies(el.querySelector('.wiz-uchwyt'));
  wzMiejsce();
}
/* the first place of a card nobody has put anywhere: where it covers the least, the names of the windows last of all. Counted once and kept (film of 25 Dec: it lay over the bars of both
   windows, with half of the desk empty below) */
function wzWolne(W, H0, w, hh) {
  const sr = stage.getBoundingClientRect(), l = [];
  for (const id of L.max ? [L.max] : allIds()) { const r = RT.get(id) && RT.get(id).rect; if (r) l.push([r.x, r.y, r.w, r.h, id === L.focus ? 5 : 1], [r.x, r.y, r.w, 36, 6], [r.x + r.w - 170, r.y, 170, 36, 60]); } // most of all the buttons that close and hide it
  for (const k of stage.querySelectorAll('#podloga .prz-k')) { const r = k.getBoundingClientRect(); if (r.width) l.push([r.left - sr.left, r.top - sr.top, r.width, r.height, 2]); }
  let naj = null; const srodek = (W - w) / 2;
  for (let y = 8; y <= Math.max(8, H0 - hh - 44); y += 16) for (let x = 12; x <= Math.max(12, W - w - 12); x += 16) {
    let koszt = y * 0.6 + Math.abs(x - srodek) * 0.25; for (const [a, b, c, d, waga] of l) koszt += waga * Math.max(0, Math.min(x + w, a + c) - Math.max(x, a)) * Math.max(0, Math.min(y + hh, b + d) - Math.max(y, b));
    if (!naj || koszt < naj.koszt) naj = { koszt, x, y };
  }
  return { x: +((naj.x + w / 2) / W).toFixed(4), y: +(naj.y / H0).toFixed(4) };
}
/* a window that came later stands with its buttons under the card: nobody has put the card there by hand, so it is the card that gives way (26 Dec: the cross of a window lay under it, three times in one evening).
   A window he has just opened is what he wants to see, so the card leaves the whole of it; a click in one that stood here before moves nothing */
function wzZawadza(el) {
  const id = L.max || L.focus, r = id && L.wins[id] && RT.get(id) && RT.get(id).rect; if (!r || !r.w) return false;
  const x = parseFloat(el.style.left), y = parseFloat(el.style.top); if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const nachodzi = (a, b, c, e) => Math.max(0, Math.min(x + el.offsetWidth, a + c) - Math.max(x, a)) * Math.max(0, Math.min(y + el.offsetHeight, b + e) - Math.max(y, b));
  const znane = WZ.okna && WZ.okna.sp === space.id ? WZ.okna.id : null, nowe = !!znane && !znane.has(id); WZ.okna = { sp: space.id, id: new Set(allIds()) };
  return nachodzi(r.x + r.w - 170, r.y, 170, 34) > 16 || nowe && nachodzi(r.x, r.y, r.w, r.h) > 0.2 * r.w * r.h;
}
/* where he put it, in parts of the stage (the middle of its upper edge), never further out than a strip he can catch */
function wzMiejsce() {
  const el = WZ.el; if (!el || !stage) return;
  const W = stage.clientWidth, H0 = stage.clientHeight, w = el.offsetWidth, hh = el.offsetHeight, d = space && (space.dom || space.proba); if (!W || !w) return;
  if (d && !d.gdzie && !phone && !Number.isFinite((L.stanowisko || {}).x) && d.karta === 'pelna') {
    const czeka = L.podloga && !WZ.odkad; if (!WZ.odkad) WZ.odkad = Date.now(); // what lies on the desk is drawn a moment after its windows: the card comes once, to a place it will keep
    if (L.podloga && !stage.querySelector('#podloga .prz-k') && Date.now() - WZ.odkad < 700) { el.style.visibility = 'hidden'; if (czeka) for (const za of [150, 400, 720]) setTimeout(() => { if (WZ.el === el) wzMiejsce(); }, za); return; }
    d.gdzie = wzWolne(W, H0, w, hh); persist();
  }
  WZ.odkad = 0; el.style.visibility = '';
  if (d && d.gdzie && !phone && !drag && !Number.isFinite((L.stanowisko || {}).x) && d.karta === 'pelna' && wzZawadza(el)) { d.gdzie = wzWolne(W, H0, w, hh); persist(); }
  const s = { ...(d && d.gdzie), ...(L && L.stanowisko) };
  const x = Number.isFinite(s.x) ? s.x * W - w / 2 : (W - w) / 2, y = Number.isFinite(s.y) ? s.y * H0 : 8;
  el.style.left = Math.round(Math.max(4, Math.min(W - w - 4, x))) + 'px'; el.style.top = Math.round(Math.max(4, Math.min(H0 - Math.min(hh, 40) - 4, y))) + 'px';
}
function wzNies(uchwyt) {
  if (!uchwyt) return;
  uchwyt.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('.wiz-x')) return;
    const el = WZ.el, x0 = e.clientX, y0 = e.clientY, l0 = el.offsetLeft, t0 = el.offsetTop; let idzie = false; WZ.niesione = false;
    const ruch = q => {
      if (!idzie && Math.hypot(q.clientX - x0, q.clientY - y0) < 7) return;
      if (!idzie) { idzie = true; WZ.niesione = true; try { uchwyt.setPointerCapture(e.pointerId); } catch { /* already let go */ } el.classList.add('niesie'); }
      el.style.left = Math.round(Math.max(4, Math.min(stage.clientWidth - el.offsetWidth - 4, l0 + q.clientX - x0))) + 'px'; el.style.top = Math.round(Math.max(4, Math.min(stage.clientHeight - 40, t0 + q.clientY - y0))) + 'px';
    };
    const koniec = q => {
      removeEventListener('pointermove', ruch, true); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true); el.classList.remove('niesie');
      if (!idzie) return;
      document.activeElement?.blur?.(); // a box he ticked a moment ago would keep Ctrl+Z to itself
      if (q.type === 'pointercancel') { wzMiejsce(); return; }
      const x = (el.offsetLeft + el.offsetWidth / 2) / stage.clientWidth, y = el.offsetTop / stage.clientHeight;
      commit(t('przeniesiona wizytówka'), () => { L.stanowisko = { ...L.stanowisko, x: +x.toFixed(4), y: +y.toFixed(4) }; });
      setTimeout(() => { WZ.niesione = false; }, 0);
    };
    addEventListener('pointermove', ruch, true); addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true);
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) return; if (space && space.dom && miejsceJa === true) pulpitSpojrzal(space.dom.id, 'pw:'); WZ.tab = null; });
document.head.append(h('style', { id: 'jk-wizyt-styl', text: `
.wizyt{position:absolute;z-index:45;width:min(360px,calc(100% - 8px));max-height:min(72%,560px);display:flex;flex-direction:column;background:var(--plate);color:var(--ink);border:1px solid var(--rule-2);border-top:3px solid var(--hand);border-radius:12px;box-shadow:var(--shadow);font-size:13px;line-height:1.45}
.wizyt.pigulka{width:auto;max-width:min(360px,calc(100% - 8px));border-top-width:1px;border-color:var(--hand);border-radius:999px}
.wizyt.niesie{opacity:.9;cursor:grabbing}
.wiz-uchwyt{touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none}
.wiz-p{display:flex;gap:7px;align-items:center;padding:4px 12px;border:0;background:none;color:inherit;font:inherit;font-size:12.5px;min-width:0}.wiz-p b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wiz-p span{color:var(--ink-3)}.wiz-p svg{flex:none;color:var(--hand)}
.wiz-g{display:flex;gap:4px;align-items:flex-start;padding:8px 6px 6px 12px}.wiz-g>div{flex:1;min-width:0}.wiz-g b{display:block;font-size:14.5px;overflow-wrap:anywhere}.wiz-g small{color:var(--ink-3);font-size:11.5px}
.wiz-x{flex:none;width:26px;height:26px;display:grid;place-items:center;border:0;border-radius:7px;background:none;color:var(--ink-2);font:inherit;font-size:17px;line-height:1;cursor:pointer}.wiz-x:hover{background:var(--plate-2);color:var(--ink)}
.wiz-s{min-height:0;overflow:auto;padding:0 12px;overscroll-behavior:contain}.wiz-s p{margin:0 0 8px;overflow-wrap:anywhere;white-space:pre-line}.wiz-po{color:var(--ink-2)}
.wiz-s h4{margin:8px 0 3px;font-size:11.5px;font-weight:700;color:var(--ink-3)}
.wiz-d label{display:flex;gap:8px;align-items:flex-start;padding:3px 0;cursor:pointer}.wiz-d input{flex:none;margin:2px 0 0;width:15px;height:15px;accent-color:var(--hand)}.wiz-k.ok label span{color:var(--ink-3);text-decoration:line-through}.wiz-u{margin:-1px 0 4px 23px}.wiz-u p{margin:0 0 2px;font-size:12px;color:var(--ink-2);white-space:pre-wrap}.wiz-u textarea{width:100%;box-sizing:border-box;resize:none;font:inherit;font-size:12.5px;line-height:1.4}.wiz-dopisz{display:block;max-width:100%;padding:1px 0;border:0;background:none;font:inherit;font-size:12px;line-height:1.4;text-align:left;color:var(--ink-3);cursor:text;opacity:.75;white-space:pre-wrap;overflow-wrap:anywhere}.wiz-dopisz:hover,.wiz-dopisz:focus-visible{opacity:1;color:var(--ink)}.wiz-dopisz.ma{opacity:1;color:var(--ink);padding-left:8px;border-left:2px solid var(--hand)}.pl-uw{display:grid;gap:4px;max-height:min(260px,34vh);overflow:auto;font-size:12.5px}.pl-uw p{margin:0;white-space:pre-wrap;color:var(--ink)}.pl-uw b{display:block;font-weight:500;color:var(--ink-3)}
.wiz-r ul{margin:0 0 8px;padding-left:16px;color:var(--ink-2);font-size:12.5px}.wiz-cisza{color:var(--ink-3);font-size:12px;margin-top:8px!important}
.wiz-n{display:flex;flex-wrap:wrap;gap:6px;padding:8px 12px 10px}.wiz-n .btn{margin:0}.wizyt .btn.wiz-biore{background:var(--hand);border-color:var(--hand);color:var(--ground);font-weight:700}
@media (pointer:coarse){.wiz-x{width:34px;height:34px}.wiz-d label{padding:7px 0}.wiz-dopisz{padding:6px 0}.wiz-p{padding:9px 14px}}` }));
