/* ---------- the desk under the windows of a tab (24 Dec 2026, Opus czatu) ----------
   Jozz, 24 Dec 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.” 19 Dec: „ten nasz start, tablica, przegląd, to
   wszsytko powoli ewulowału u mnie w stronę interaktywnego nieszablonowego pulpitu”. Until that night the only desk was a window of one tab: a stranger's hand dragged it by its bar, it fell
   asleep and vanished, and on every other tab there was neither a desk nor a strip.
   A tab with L.podloga (10-model.js) is a desk: the first child of the stage is #podloga, the living Przestrzeń, over it stand the windows, and at the bottom, always in the same place, one strip.
   One engine serves every such tab; the other tabs are only data. What lies on the desk is kept in the layout itself (przestrzen/zapis-zakladki.mjs), so moving an icon and moving a window are
   steps of one history. The view „Start” may lie under the windows as well: its things go on living in the house (54-przestrzen.js), and a second engine shows them.
   A window is never moved to another parent in the document: a game's frame would load again. */
const PP_PAS = 30; // the strip: one line, px
const PDL = { el: null, pas: null, guzik: null, plus: null, okna: null, prawa: null, pulp: null, czeka: null, zapis: null, s: { d: null, start: null }, zazn: null, polka: null, karta: null };
const PDL_ID = { d: 'pulpit', start: 'pulpit-start' };
const pulpitTu = () => !!(L && L.podloga);
const pdlRodzaj = () => (L.podloga.start ? 'start' : 'd');
const pdlApi = () => { const s = pulpitTu() ? PDL.s[pdlRodzaj()] : null; return s && s.inst && s.u === space.id ? s.inst.api : null; };
const poleH = () => stage.clientHeight - (pulpitTu() && !phone ? PP_PAS : 0); // the height the grid and a window on the whole field have

/* ---------- what the engine asks, answered for a desk ---------- */
/* the sentences of Start said of a desk of one's own */
const PDL_SLOWA = { 'stały': 'pulpit', 'ciekły': 'mozaika' }, PDL_SLOWA_D = { ...PDL_SLOWA, 'Zdejmij ze Startu': 'Zdejmij z pulpitu', 'Zdejmij zaznaczone ze Startu ({0})': 'Zdejmij zaznaczone z pulpitu ({0})', 'zdjęte ze Startu': 'zdjęte z pulpitu', 'Zdjęte ze Startu: {0}. Ctrl+Z oddaje.': 'Zdjęte z pulpitu: {0}. Ctrl+Z oddaje.',
  '„{0}” nie leży już na tym układzie; projekt jest cały. Ctrl+Z oddaje.': '„{0}” nie leży już na pulpicie; projekt jest cały. Ctrl+Z oddaje.', 'z powrotem na Starcie: {0}': 'na pulpicie: {0}', '„{0}” leży znowu na Starcie. Ctrl+Z oddaje.': '„{0}” leży znowu na pulpicie. Ctrl+Z oddaje.',
  'Nazwa na Starcie': 'Nazwa na pulpicie', 'tylko tutaj, na Starcie': 'tylko tutaj, na pulpicie', 'wszystko z niej wraca na Start, teczka znika': 'wszystko z niej wraca na pulpit, teczka znika', 'Niech Start ułoży to sam': 'Niech pulpit ułoży to sam', 'Niech Start ułoży wszystko od nowa': 'Niech pulpit ułoży wszystko od nowa',
  'wszystko, co ułożyła ręka, wraca na miejsca od Startu; Ctrl+Z oddaje układ': 'wszystko, co ułożyła ręka, wraca pod regułę; Ctrl+Z oddaje układ', 'ułożenie od Startu, wielkości z miary, GitHub, nowy projekt': 'wielkości z miary, GitHub', 'Połóż na Starcie: okno, grę, pracę, narzędzie, rozmowę, karteczkę (to samo daje prawy klik w pustym miejscu)': 'Połóż na pulpicie: okno, grę, pracę, narzędzie, rozmowę, karteczkę (to samo daje prawy klik w pustym miejscu)' };
/* the document of the tab on the screen, taken and given back. With a label it is a step of the tab's own history (Ctrl+Z), without one it joins the step that is already there */
const pdlWez = () => (pulpitTu() && !L.podloga.start && L.podloga.d) || null;
function pdlDaj(etykieta, d, { sklej = null } = {}) {
  if (!pulpitTu() || L.podloga.start) return false; const tresc = x => JSON.stringify((x && x.regula) || 0).length; if (JSON.stringify(d).length > PODLOGA_ZNAKOW && tresc(d) > tresc(L.podloga.d)) return false; // a full desk takes nothing new; moving what lies on it always works
  const wloz = () => { const { sama, ...p } = L.podloga; L.podloga = { ...p, d, ...(sama && !etykieta && !podlogaMaCos({ d }) ? { sama } : {}) }; }, ost = H().undo.at(-1);
  if (!etykieta || (sklej && ost && ost.sklej === sklej && Date.now() - ost.t < 1500)) { wloz(); if (!etykieta || sklej) persist(); podlogaStan(); return true; }
  if (commit(etykieta, () => { wloz(); }) && sklej) H().undo.at(-1).sklej = sklej; return true;
}
const pdlWidok = () => 'p:' + space.id + (phone ? ':t' : ''); // where the eye stood over this desk: of the tab, not of a window; the phone has its own, so a finger does not move the desk on the computer
function pdlCtx(rodzaj, s) {
  const dom = rodzaj === 'start', c = {
    id: PDL_ID[rodzaj], phone, L, get win() { const p = dom && L.podloga && L.podloga.start ? L.podloga : { st: {} }; return { st: (p.st ||= {}) }; },
    save: () => persist(), commit: (label, fn) => commit(label, fn), busy: () => {}, select: n => { select(n, 'win'); pdlKartaRysuj(); }, openType: (typ, o) => openWinOfType(typ, o), onSt: () => {}, onDispose: f => s.disposers.push(f),
    view: () => store.views[pdlWidok()] || null, setView: v => { if (!pulpitTu() || !PDL.el.offsetWidth || pdlRodzaj() !== rodzaj || JSON.stringify(store.views[pdlWidok()]) === JSON.stringify(v)) return; store.views[pdlWidok()] = v; persist(); },
    overOther: (x, y) => !!topWinAt(x, y), dropOver: (n, x, y) => rekaNadObcym(n, x, y, null), drop: (n, x, y) => rekaPuscObcy(n, x, y, null),
    podloga: {
      zapis: dom ? null : mod => ({ z: PDL.zapis ||= mod.zakladka.zapisZakladki({ wez: pdlWez, daj: pdlDaj, powiedz: () => jtoast(t('Ten pulpit jest pełny: zdejmij coś albo połóż to na nowym (plus przy zakładkach).'), null, 8000) }), widok: null, bezDomu: true, wlasciciel: true, uklady: null, nazwa: () => spaceName(space) }),
      powloka: ({ pasek, zp }) => ({
        pasekOkien: null, pasPowloki: ({ zoom }) => { s.prawa.replaceChildren(pasek, zoom); }, pokazPulpit: () => pulpitTu() && startPokazPulpit(), t: (x, ...a) => t((dom ? PDL_SLOWA : PDL_SLOWA_D)[x] || x, ...a),
        menu: (items, at, po = null) => { openMenu(at ? null : PDL.guzik, items, at || undefined); if (po) oknoPoZamknieciu(po); }, wybierzDoPolozenia: (at, poloz, o) => startWybierz(at, poloz, { ...o, naPulpit: !dom }), nadPolozeniem: () => (phone ? null : podlogaOtworz()),
        ...(dom ? {} : { ...glPowloka(), // a desk lies on a desk of a tab, not on Start: Start is one for everybody and the tabs are his (59g-glebia.js)
          bezHistorii: true, stanWDokumencie: true, bezDomu: false, wejdz: null, mozeStart: false, mozeCofnac: () => true, mozeNowyProjekt: () => false, st: () => ({ t: zp.z.dokument.uklad.t }),
          krok: label => { s.tenSam = true; queueMicrotask(() => { s.tenSam = false; }); zp.z.krok(label); },
          zapiszOko: x => { if ('krok' in x) zp.z.dolacz(); if (Number.isFinite(x.t)) zp.z.ustawStan(x.t, s.tenSam ? null : x.t >= 0.5 ? t('mozaika na pulpicie') : t('z mozaiki na pulpit')); }, // a pattern taken and the state it stands in are one step
          ktoWidzi: () => t('Leży na tym pulpicie. Gotowe? Kliknij obok.'), pusto: () => (phone ? t('Przytrzymaj palec w pustym miejscu, a położysz tu, co chcesz.') : t('Plus na dole albo T otwiera okno, prawy klik kładzie tu, co chcesz, a dwuklik pisze karteczkę.')),
        }) }),
      gotowe: inst => { s.inst = inst; if (PDL.zazn && inst.api.zaznacz) inst.api.zaznacz(PDL.zazn); PDL.zazn = null; if (s.u !== space.id || rodzaj === 'd') podlogaStan(); }, // the layout may have changed while the engine was starting: an agent's note came in between and was not drawn until the next move (25 Dec)
    } };
  return c;
}
function pdlPostaw(rodzaj) {
  const s = PDL.s[rodzaj] = { rodzaj, phone, u: space.id, inst: null, tenSam: false, disposers: [], box: h('div', { class: 'pdl-s' }), prawa: h('span', { class: 'pdl-p' }) };
  PDL.el.append(s.box); PDL.prawa.append(s.prawa); renderPrzestrzen(s.box, pdlCtx(rodzaj, s)); return s;
}
function pdlZgas(rodzaj) { const s = PDL.s[rodzaj]; if (!s) return; PDL.s[rodzaj] = null; for (const f of s.disposers.splice(0)) { try { f(); } catch (err) { console.error(err); } } PRZ_PASKI.delete(PDL_ID[rodzaj]); s.box.remove(); s.prawa.remove(); }

/* ---------- on the screen ---------- */
function podlogaBuduj() {
  if (PDL.el) return;
  PDL.el = h('div', { id: 'podloga', class: 'pdl', hidden: true }, PDL.czeka = h('p', { class: 'pdl-czeka', hidden: true, role: 'status', text: t('Wczytuję pulpit…') }));
  PDL.guzik = h('button', { class: 'pdl-g', type: 'button', 'aria-haspopup': 'menu', title: t('Menu pulpitu: połóż, szukaj, układ, tło'), onclick: e => podlogaMenu(e.currentTarget) }, icon('t_przestrzen', 15), h('span', { text: t('Pulpit') }));
  PDL.plus = h('button', { class: 'pdl-plus', type: 'button', title: t('Otwórz okno na tym pulpicie') + ' (T)', 'aria-label': t('Otwórz okno na tym pulpicie'), onclick: () => podlogaPolka() }, icon('plus', 13));
  PDL.okna = h('div', { class: 'prz-okna pdl-okna', role: 'toolbar', 'aria-label': t('Okna tej zakładki') }); PDL.prawa = h('div', { class: 'pdl-prawa' }); PDL.pulp = h('span', { class: 'pdl-pulp' });
  PDL.pas = h('div', { class: 'pdl-pas', hidden: true }, PDL.guzik, PDL.plus, PDL.okna, PDL.prawa, PDL.pulp);
  PDL.pas.addEventListener('contextmenu', e => { if (e.target.closest('input, select')) return; e.preventDefault(); podlogaMenu(null, { x: e.clientX, y: e.clientY }); });
  PDL.el.addEventListener('pointerup', () => setTimeout(pdlKartaRysuj, 0)); // the card beside the desk (N) goes with what is selected
  stage.prepend(PDL.el); stage.append(PDL.pas);
  // the shelf is a list to choose from, not a panel to live beside: a hand that goes elsewhere puts it away. A hand in a game's frame is heard only by the page losing the focus
  document.addEventListener('pointerdown', e => { if (PDL.polka && !PDL.polka.contains(e.target) && !PDL.plus.contains(e.target)) pdlZamknij('polka'); }, true);
  addEventListener('blur', () => setTimeout(() => { if (PDL.polka && document.activeElement && document.activeElement.tagName === 'IFRAME') pdlZamknij('polka'); }, 0));
}
/* asked by apply(): the desk of the tab on the screen, as its layout says. After Ctrl+Z, a change from another tab or device and a switch of tabs the same engine reads what is there now */
function podlogaStan() {
  if (!pulpitTu()) { if (PDL.el) { PDL.el.hidden = PDL.pas.hidden = true; if (PDL.s.d) PDL.s.d.u = null; pdlPanele(); } return; }
  podlogaBuduj(); const r = pdlRodzaj(), brak = r === 'd' && !L.podloga.d;
  PDL.el.hidden = false; PDL.el.classList.toggle('off', phone && phoneCurrent() !== null); PDL.el.classList.toggle('ma-okna', allIds().length > 0); PDL.el.style.bottom = phone ? '0px' : PP_PAS + 'px'; PDL.pas.hidden = phone; PDL.czeka.hidden = !brak;
  for (const k of ['d', 'start']) { const q = PDL.s[k]; if (!q) continue; if (q.phone !== phone) { pdlZgas(k); continue; } q.box.hidden = q.prawa.hidden = k !== r || brak; }
  pdlPanele(); if (brak) return; const s = PDL.s[r]; if (!s) { pdlPostaw(r); return; }
  if (r === 'start') { s.u = space.id; s.inst?.naSt(L.podloga.st || {}); return; }
  if (!PDL.zapis || !s.inst) return; // still loading: it reads the layout itself when it stands
  if (s.u !== space.id) { s.u = space.id; PDL.zapis.wczytaj({ cicho: true, sila: true }); s.inst.innyDokument(); } else PDL.zapis.wczytaj();
}
/* Start under the windows is made anew, when the house it stood without answers again (54-przestrzen.js) */
function podlogaOdNowa() { if (!PDL.s.start) return; pdlZgas('start'); podlogaStan(); }
/* before the tab goes: a note he is still writing, a folder left open, the place of the eye */
function podlogaOdloz() { const s = pulpitTu() ? PDL.s[pdlRodzaj()] : null; if (s && s.inst && s.u === space.id) { try { s.inst.odloz(); } catch (err) { console.error(err); } if (PDL.zapis && s.rodzaj === 'd') PDL.zapis.schowaj(); } }

/* ---------- what the rest of Jaskinia may ask ---------- */
/* lays a shortcut (przestrzen/polozone.mjs, czystyWpis) on the desk of this tab, and where there is none, on the window „Przestrzeń” that is seen. punkt: on the screen, null: the first free place. Gives the id or null */
function pulpitPoloz(wpis, punkt = null, { szer = null, wys = null } = {}) {
  const a = pulpitTu() ? pdlApi() : ([...PRZ.values()].find(p => p.start && !p.podloga && p.inst && p.box.isConnected && p.box.clientWidth > 0) || {}).inst?.api; return (a && a.poloz(wpis, punkt, { szer, wys })) || null;
}
/* windows given from outside: a layout ({ tree, wins, floats }) or a list [{ typ, st?, pin?, nazwa?, x?, y?, w?, h? }] with places as shares of the field */
function pdlOkna(L1, okna) {
  if (okna && okna.wins && typeof okna.wins === 'object') { const n = remapLayout({ floats: [], ...clone(okna) }); for (const k of ['tree', 'wins', 'floats', 'max', 'focus']) if (n[k] !== undefined) L1[k] = n[k]; return; }
  const wziete = new Set(), W = stage.clientWidth || 1600, Hh = (stage.clientHeight || 900) - PP_PAS, stoja = [];
  for (let o of arr(okna).slice(0, 12)) {
    const g = o && o.narzedzie ? arr(guests.list).find(x => x.id === o.narzedzie[0]) || arr(guests.list).find(x => x.tytul === o.narzedzie[1]) : null; if (g) o = { ...o, typ: typNarzedzia(g), st: narzedzieSt(g) }; // a tool of the house by its thing, and in another house by its name
    if (!o || !TYPES[o.typ]) continue; const id = newWinId(wziete), ma = ['x', 'y', 'w', 'h'].every(k => Number.isFinite(o[k])), r = ma ? { x: o.x * W, y: o.y * Hh, w: o.w * W, h: o.h * Hh } : wolneMiejsceOkna({ w: (o.w || 0.42) * W, h: (o.h || 0.7) * Hh }, { w: W, h: Hh }, stoja); stoja.push(r);
    L1.wins[id] = { type: o.typ, z: 1, pin: o.pin && R[o.pin] ? o.pin : null, ...(o.odbior && o.pin && R[o.pin] ? { odbior: 1 } : {}), ...(o.nazwa ? { title: String(o.nazwa).slice(0, 60) } : {}), st: { ...obj(o.st) } }; L1.floats.push({ id, x: r.x / W, y: r.y / (Hh + PP_PAS), w: r.w / W, h: r.h / (Hh + PP_PAS), anchor: null }); L1.focus = id;
  }
}
/* a new tab that is a desk. szkic: the same sketch an agent leaves for Start (przestrzen/uklady.mjs, czystySzkic); without a pattern the desk is empty and holds only what the sketch lays */
function nowyPulpit({ nazwa = '', szkic = null, okna = null, poco = '' } = {}) {
  const L1 = { tree: null, wins: {}, floats: [], closed: [], max: null, focus: null, stats: {}, podloga: nowaPodloga() }; if (okna) pdlOkna(L1, okna);
  const sp = addSpace(nazwa || t('Pulpit'), L1, null, null, String(poco || '').slice(0, 400), true); if (szkic) pdlSzkic(sp, szkic); return sp;
}
function pdlSzkic(sp, szkic) {
  return przLaduj().then(mod => {
    const p = sp.L.podloga; if (!p || !p.d || p.start) return false; const d0 = przDane(), bez = String(d0.bezRodziny || ''), okno = phone ? { w: 1414, h: 864 } : { w: stage.clientWidth || 1414, h: (stage.clientHeight || 894) - PP_PAS };
    const rzeczy = d0.rzeczy.map(r => (!r.rodzina || r.rodzina === bez ? { ...r, luzem: true } : r)), zWzoru = k => mod.uklady.wzor(k, { rzeczy: k === 'pusty' ? [] : rzeczy, rodziny: d0.rodziny, okno, regula: k === 'pusty' ? p.d.regula : { ...p.d.regula, tylko: Object.fromEntries(rzeczy.map(r => [r.id, 1])) } });
    const m = mod.uklady.zeSzkicu({ wzor: 'pusty', ...szkic }, { zWzoru, okno, rzecz: String(szkic.rzecz || '') }), miejsca = Object.fromEntries(Object.entries(m.miejsca || {}).map(([id, q]) => [id, { x: q.x, y: q.y, w: q.szer, h: q.wys }]));
    sp.L.podloga = { v: 1, d: mod.zakladka.zwiezly({ uklad: { miejsca, grupy: m.grupy || [], t: m.t || 0 }, regula: m.regula }) }; persist(); if (space === sp) apply(); return true;
  }).catch(err => { console.error(err); return false; });
}
/* this tab becomes a desk: every window of the grid stands on, to the pixel, only free from now on. Start, when it is one of them, goes under the rest. One Ctrl+Z gives the grid back */
function zrobPulpit() {
  const prz = allIds().find(id => L.wins[id].type === 'przestrzen'); if (prz && (!L.podloga || L.podloga.sama)) return podlogaZeStartu(prz); if (!L.tree) return false;
  const W = phone ? 1600 : stage.clientWidth, Hh = phone ? 900 : stage.clientHeight; return commit(t('pulpit z zakładki „{0}”', spaceName(space)), () => (puscSiatke(L, W, phone ? Hh : poleH(), Hh) ? undefined : false));
}
function ulozWSiatke() { const W = phone ? 1600 : stage.clientWidth, Hh = phone ? 900 : stage.clientHeight; return commit(t('okna w siatce'), () => (zlozWSiatke(L, W, Hh) ? undefined : false)); }
/* The window „Przestrzeń” goes under the others: the same Start, in the same state, with the same things selected; on a desk not one of its tiles moves by a pixel, because the eye goes where the
   window stood. And back: a window with it, the others over it */
function podlogaZeStartu(id) {
  const w = L.wins[id], p = PRZ.get(id), a = p && p.inst && p.inst.api; if (!w || w.type !== 'przestrzen' || (L.podloga && !L.podloga.sama)) return false;
  const W = phone ? 1600 : stage.clientWidth, Hh = phone ? 900 : stage.clientHeight, st = w.st || {}, sc = a && !phone ? p.box.querySelector('.prz-scena')?.getBoundingClientRect() : null, s0 = stageRect(), k = a && a.kamera();
  if (sc && sc.width && k) store.views[pdlWidok()] = { lupa: a.lupa, kam: { k: k.k, x: k.x - (sc.left - s0.left) / k.k, y: k.y - (sc.top - s0.top) / k.k, o: [W, Hh - PP_PAS] } }; else delete store.views[pdlWidok()];
  PDL.zazn = a ? a.zaznaczone.slice() : null; pdlZgas('start');
  return commit(t('Start pod oknami'), () => {
    bezBoku(L, id); if (L.tree) puscSiatke(L, W, Hh, Hh); L.floats = L.floats.filter(f => f.id !== id); delete L.wins[id]; for (const x of ['max', 'focus']) if (L[x] === id) L[x] = null;
    L.podloga = czystaPodloga({ v: 1, start: 1, st: { ...st, ...(a ? { t: a.t } : {}) } });
  });
}
function podlogaNaOkno() {
  if (!pulpitTu() || !L.podloga.start) return false; const id = newWinId(), st = clone(L.podloga.st || {}), v = store.views[pdlWidok()], gl = document.querySelector('.jk .win .whead')?.offsetHeight || 33, W = stage.clientWidth, Hh = stage.clientHeight;
  if (v && v.kam && !phone) store.views[id] = { ...v, kam: { ...v.kam, y: v.kam.y + gl / v.kam.k, o: [W, Hh - gl - 24] } }; podlogaOdloz();
  return commit(t('Start jako okno'), () => { L.wins[id] = { type: 'przestrzen', z: 1, pin: null, st }; delete L.podloga; L.tree = wrap(L.tree, 'left', id, 0.7); L.focus = id; });
}

/* ---------- the menu of the desk: the button at the left end of the strip, and a right click on the strip ---------- */
function podlogaMenu(anchor, at) {
  const a = pdlApi(), m = a && a.menuOkna(), start = !!L.podloga.start, sa = allIds().length > 0;
  openMenu(anchor, [
    { head: start ? t('Pulpit: Start') : spaceName(space) === t('Pulpit') ? t('Pulpit') : t('Pulpit „{0}”', spaceName(space)) }, ...(m ? m.polozenie : [podlogaOtworz()]),
    a ? { label: t('Szukaj na pulpicie…'), desc: t('co nie pasuje, gaśnie; Enter zaznacza resztę'), icon: 'search', act: () => a.szukaj() } : null, { sep: true },
    ...(m ? [...m.uklady, m.luzem, m.mozaika, m.tlo, { label: t('Kafle i ręka…'), desc: t('co na nich widać, wielkość, przyciąganie, podpowiedzi'), icon: 'more', sub: b => openMenu(b, [m.calosc, { sep: true }, { label: t('Co pokazują kafle…'), icon: 'eye', sub: q => openMenu(q, skladKafliMenu(a)) }, { label: t('Rozmiar'), desc: m.miara.teraz, sub: q => openMenu(q, [{ head: t('Rozmiar') }, ...m.miara.wybor]) }, ...m.przelaczniki].filter(Boolean)) }] : []), { sep: true },
    sa || (L.closed || []).some(c => c.razem) ? { label: sa ? t('Pokaż pulpit') : t('Oddaj okna'), hint: 'Alt+D', desc: sa ? t('chowa wszystkie okna na pasek') : t('te, które stały nad pulpitem'), icon: sa ? 'minim' : 'restore', act: () => startPokazPulpit() } : null,
    ...pdlSiatkaMenu(), start ? { label: t('Zrób z pulpitu okno'), desc: t('Start staje w oknie, a pod nim znowu nic nie leży; Ctrl+Z oddaje'), icon: 't_przestrzen', act: () => podlogaNaOkno() } : null,
  ].filter(Boolean), at);
}
/* the two ways between a grid and free windows: in the menu of the desk and in the menu of the tab */
function pdlSiatkaMenu(L0 = L, naTej = f => f()) {
  const prz = !L0.podloga && Object.values(L0.wins).some(w => w.type === 'przestrzen'), wolne = L0.floats.some(f => !f.przy);
  return [L0.tree ? { label: prz ? t('Połóż Start pod okna: staje się pulpitem') : L0.podloga ? t('Puść okna z siatki') : t('Zrób z tej zakładki pulpit'), desc: prz ? t('okna zostają tam, gdzie są, a Start leży pod nimi; Ctrl+Z oddaje') : t('okna zostają dokładnie tam, gdzie są, tylko już swobodne; Ctrl+Z oddaje siatkę'), icon: 't_przestrzen', act: () => naTej(() => zrobPulpit()) } : null,
    L0.podloga && wolne ? { label: t('Ułóż okna w siatkę'), desc: t('ci sami sąsiedzi, bez dziur między nimi; Ctrl+Z oddaje'), icon: 'grid4', act: () => naTej(() => ulozWSiatke()) } : null].filter(Boolean);
}

/* ---------- T and N over the bare desk ----------
   In a window they open its shelf and the card of its project (50c-polka.js); over the desk the same two, at the edges of the field. They belong to this card of the browser and leave nothing behind */
const nadPulpitem = () => { if (!pulpitTu() || phone || !PDL.el || pointer.x < 0) return false; const e = document.elementFromPoint(pointer.x, pointer.y); return !!e && (PDL.el.contains(e) || PDL.pas.contains(e)); };
function pdlPanele() { const tak = pulpitTu() && !phone; for (const k of ['polka', 'karta']) if (PDL[k]) PDL[k].hidden = !tak; }
function pdlPanel(klucz, nazwa, znak, tresc) { const box = h('aside', { class: 'pdl-panel pdl-' + klucz, 'aria-label': nazwa }, h('div', { class: 'pdl-ph' }, h('b', { text: nazwa }), h('button', { type: 'button', title: t('Zamknij panel') + ' (' + znak + ')', 'aria-label': t('Zamknij panel'), onclick: () => pdlZamknij(klucz) }, icon('close', 12))), ...tresc); stage.append(box); return PDL[klucz] = box; }
/* what the shelf and the card cover, in px of the field: a window comes to what is left between them, not under them (seen on the first walk, 25 Dec: the editor dropped from the shelf lay half under it) */
const pdlZajete = () => ['polka', 'karta'].map(k => PDL[k]).filter(e => e && !e.hidden && !e.classList.contains('schodzi') && e.offsetWidth).map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }));
function pdlWolnyPas(w) { // [from, to] in shares of the field, for a window w wide; the whole field when it would not fit between them
  const W = stage.clientWidth || 1600; let od = 0, dok = W; for (const r of pdlZajete()) { if (r.x < W / 2) od = Math.max(od, r.x + r.w); else dok = Math.min(dok, r.x); }
  return dok - od >= w * W ? [od / W, dok / W] : [0, 1];
}
function pdlZamknij(klucz) { PDL[klucz]?.remove(); PDL[klucz] = null; }
const podlogaOtworz = () => ({ label: t('Otwórz okno…'), hint: 'T', desc: t('edytor, gra, praca, rozmowa: staje od razu na wolnym miejscu'), icon: 't_przyrzad', act: () => { pdlZamknij('polka'); podlogaPolka(); } });
/* T, a word, Enter, and the window stands: what he chose puts the shelf away, so nothing covers the window and nothing has to be closed. A thing carried from the shelf leaves it open for the next one */
function podlogaPolka() {
  if (PDL.polka) { pdlZamknij('polka'); return; } const rt = {};
  rt.ptSzukaj = h('input', { type: 'search', class: 'pk-s', placeholder: t('Napisz, czego szukasz…'), 'aria-label': t('Szukaj na półce'), oninput: () => polkaRysuj(rt), onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); rt.ptLista.querySelector('.pk-r')?.click(); } else if (e.key === 'Escape') { e.stopPropagation(); pdlZamknij('polka'); } } });
  rt.ptLista = h('div', { class: 'pk-l', onclick: e => { if (e.target.closest('.pk-r')) pdlZamknij('polka'); } }); rt.ptLista.addEventListener('click', e => { if (e.target.closest('.pk-r')) PDL.polka?.classList.add('schodzi'); }, true); // it is on its way out before the window looks for a place: until 25 Dec each window kept clear of a shelf that was gone a moment later, and the fourth one had no room
  rt.el = pdlPanel('polka', t('Otwórz okno'), 'Esc', [rt.ptSzukaj, h('p', { class: 'pk-p', text: t('Enter albo klik otwiera na wolnym miejscu. Przeciągnij, żeby postawić samemu.') }), rt.ptLista]);
  polkaRysuj(rt); rt.ptSzukaj.focus({ preventScroll: true }); readGuests(); praceCzytaj().then(() => { if (PDL.polka === rt.el) polkaRysuj(rt); }).catch(() => {});
}
function podlogaKarta() { if (PDL.karta) { pdlZamknij('karta'); return; } pdlPanel('karta', t('Karta'), 'N', [h('div', { class: 'pdl-kt' })]); pdlKartaRysuj(); }
function pdlKartaRysuj() {
  if (!PDL.karta) return; const a = pdlApi(), z = a ? a.zaznaczone : [], r = z.length === 1 ? a.rzeczyStartu().find(x => x.id === z[0]) : null, w = r && r.dodane, p = w && w.r === 'gra' ? w.repo : null;
  const nazwa = r && !w ? Object.keys(R).find(n => (((D.estate || {}).zrodla || {}).repo_id || {})[n] === r.id || n === r.id) : p, klucz = w && !p ? 'd:' + r.id + r.nazwa : nazwa || store.sel, el = PDL.karta.querySelector('.pdl-kt'); if (el.dataset.klucz === klucz) return; el.dataset.klucz = klucz;
  if (w && !p) { const o = startOpisz(w), txt = w.r === 'notatka' ? w.tekst : o.opis; fill(el, h('div', { class: 'jk-pad pdl-k1' }, w.r === 'notatka' ? null : startIkona(o.glif, 34), h('h3', { text: r.nazwa }), txt && txt.trim() !== r.nazwa.trim() ? h('p', { text: txt }) : null, r.zawartosc ? h('ul', null, r.zawartosc.map(x => h('li', { text: x.nazwa }))) : null, h('button', { class: 'btn', type: 'button', text: w.r === 'notatka' ? t('Pisz na karteczce') : t('Otwórz'), onclick: () => pdlApi()?.otworzPolozona(r.id) }))); return; }
  el.replaceChildren(R[klucz] && B.repoView ? B.repoView(R[klucz]) : h('p', { class: 'jk-empty jk-pad', text: t('Zaznacz coś na pulpicie, a tu stanie jego karta.') }));
}
