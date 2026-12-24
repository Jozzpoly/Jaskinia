/* ---------- N and T in every window (24 Dec 2026, Opus Code) ----------
   Jozz, 24 Dec 16:09: „nacisniecie "n" i "t" nadal chuja daje”. Counted that hour with a hand in every window: N did something in 5 of the 35 kinds and T
   in 4, because each window had to ask for it on a list. Now a window has both by being a window, also one nobody has written yet: N opens the card of the
   project it looks at (panelNStart, 50-shell.js), T a shelf with everything that can stand in this space. A window with a panel of its own for the key keeps
   that one: it hears the key first, and only a key nobody took comes here. As in Blender the key belongs to the window under the pointer, not to the one
   that was clicked last (his 15 Dec 23:28: „w różnych oknach mogą być to ruzne panele”).
   A thing on the shelf is taken in the hand and carried out: it comes off as a window and goes on with the pointer like any window, to where he lets it go
   (his R16, 21 Oct: „prubowałem przerzucić przedmioty na scene, przeciagając je”). A click opens it over the others. */
const oknoPodReka = () => { const nad = pointer.x >= 0 ? topWinAt(pointer.x, pointer.y) : null; return nad && L.wins[nad] ? nad : L.focus && L.wins[L.focus] ? L.focus : null; };
const polkaOtwarta = id => { const z = L.wins[id]?.st?.panele?.t; return !!z && !z.zw; };
/* everything that can stand in a space, one shape for all: a kind of window, a tool of the house, a world he or somebody made */
function polkaRzeczy() {
  const okno = T => ({ nazwa: t(T.name), opis: t(T.desc), glif: T.glyph, typ: T.key, st: () => ({}) });
  const narz = g => ({ nazwa: g.tytul, opis: g.opis, glif: g.okno && TYPES[OKNO_PREF + g.id] ? TYPES[OKNO_PREF + g.id].glyph : 't_przyrzad', typ: typNarzedzia(g), st: () => { rememberLive(g.url, g.tytul, null, g); return narzedzieSt(g); } });
  const praca = p => { const g = (guests.list || []).find(x => x.id === p.gosc); return g && { nazwa: p.nazwa, opis: [g.tytul, p.jego ? '' : p.od].filter(Boolean).join(' · '), glif: 't_praca', typ: typNarzedzia(g), st: () => { rememberLive(g.url, g.tytul, null, g); return { ...narzedzieSt(g), zywaDom: p.id }; } }; };
  const ost = (Array.isArray(prefs.recent) ? prefs.recent : []).filter(k => TYPES[k] && TYPES[k].group).slice(0, 4), swiaty = praceLista().map(praca).filter(Boolean).slice(0, 8), n = (guests.list || []).filter(g => !g.okno && ['tworzenie', 'swiat'].includes(polkaNarzedzia(g)));
  return [[t('Ostatnio'), ost.map(k => okno(TYPES[k]))], [t('Światy i prace'), swiaty], [t('Narzędzia'), n.map(narz)], ...GROUPS.map(([g, label]) => [t(label), Object.values(TYPES).filter(T => T.group === g).map(okno)])].filter(([, l]) => l.length);
}
function polkaPoloz(x, gdzie = null) {
  const W = stage.clientWidth || 1600, Hh = stage.clientHeight || 900, w = clamp(620 / W, 0.28, 0.6), hh = clamp(460 / Hh, 0.36, 0.7), s = stageRect();
  const id = openWinOfType(x.typ, { fresh: true, free: true, w, h: hh, st: x.st(), ...(gdzie ? { x: (gdzie.x - s.left) / W - w / 2, y: (gdzie.y - s.top - 14) / Hh } : {}) });
  if (id && TYPES[x.typ] && TYPES[x.typ].group) rememberType(x.typ);
  return id;
}
function polkaNies(e, x) {
  if (e.button !== 0 || phone) return;
  const x0 = e.clientX, y0 = e.clientY, koniec = () => { removeEventListener('pointermove', rusz, true); removeEventListener('pointerup', koniec, true); removeEventListener('pointercancel', koniec, true); };
  const rusz = q => {
    if (Math.hypot(q.clientX - x0, q.clientY - y0) < 8) return;
    koniec(); swallowClick(); const id = polkaPoloz(x, { x: q.clientX, y: q.clientY }), rt = id && RT.get(id); if (!rt) return;
    headDown({ button: 0, clientX: q.clientX, clientY: q.clientY, pointerId: q.pointerId, shiftKey: q.shiftKey, target: rt.head, currentTarget: rt.head, preventDefault() {}, stopPropagation() {} }, id);
  };
  addEventListener('pointermove', rusz, true); addEventListener('pointerup', koniec, true); addEventListener('pointercancel', koniec, true);
}
function polkaRysuj(rt) {
  const q = rt.ptSzukaj.value.trim().toLowerCase(), bez = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l'), pasuje = x => !q || bez(x.nazwa + ' ' + x.opis).includes(bez(q)), byly = new Set();
  const wiersz = x => h('button', { class: 'pk-r', type: 'button', title: x.opis || x.nazwa, onclick: () => polkaPoloz(x), onpointerdown: e => polkaNies(e, x) }, icon(x.glif, 16), h('span', null, h('b', { text: x.nazwa }), x.opis ? h('i', { text: x.opis }) : null));
  const dzialy = polkaRzeczy().map(([nazwa, l]) => [nazwa, l.filter(x => pasuje(x) && !(q && (byly.has(x.typ + x.nazwa) || !byly.add(x.typ + x.nazwa))))]).filter(([, l]) => l.length);
  fill(rt.ptLista, dzialy.length ? dzialy.map(([nazwa, l]) => h('section', null, h('h4', { text: nazwa }), l.map(wiersz))) : h('p', { class: 'jk-empty', text: t('Nic takiego tu nie ma.') }));
}
function polkaStart(id) {
  const rt = RT.get(id); if (!rt || rt.ptBox) return rt && rt.pt;
  const szukaj = h('input', { type: 'search', class: 'pk-s', placeholder: t('Napisz, czego szukasz…'), 'aria-label': t('Szukaj na półce'), oninput: () => polkaRysuj(rt), onkeydown: e => { if (e.key === 'Enter') rt.ptLista.querySelector('.pk-r')?.click(); else if (e.key === 'Escape') { e.stopPropagation(); szukaj.value = ''; szukaj.blur(); polkaRysuj(rt); } } });
  rt.ptSzukaj = szukaj; rt.ptLista = h('div', { class: 'pk-l' }); const box = rt.ptBox = h('aside', { class: 'wpt', 'aria-label': t('Panel T: półka') }, szukaj, h('p', { class: 'pk-p', text: t('Chwyć i postaw, gdzie chcesz. Klik otwiera nad resztą.') }), rt.ptLista); rt.el.append(box);
  const zapis = () => { const w = L.wins[id]; if (!w) return { st: {} }; const pp = ((w.st ||= {}).panele ||= {}); if (!pp.t) pp.t = { w: 260, zw: true }; return w; };
  const pokaz = rt.ptPokaz = () => { const on = !!L.wins[id] && polkaOtwarta(id), byla = rt.el.classList.contains('ma-pt'); rt.el.classList.toggle('ma-pt', on); if (on && !byla) polkaRysuj(rt); };
  const c = { get win() { return zapis(); }, save: () => { persist(); pokaz(); }, onDispose: f => { rt.ptDispose = f; } };
  rt.pt = panelOkna(c, { root: rt.el, panel: box, strona: 'l', klucz: 't', nazwa: t('Półka'), klawisz: null, znak: 't', min: 200, max: 460, dom: 260, pole: () => ({ getBoundingClientRect: () => { const r = rt.el.getBoundingClientRect(), g = rt.head.getBoundingClientRect(); return { left: r.left, right: r.right, width: r.width, top: g.bottom, height: r.bottom - g.bottom }; } }) });
  pokaz(); readGuests(); praceCzytaj().then(() => { if (RT.get(id) === rt && polkaOtwarta(id)) polkaRysuj(rt); }).catch(() => {});
  return rt.pt;
}
/* the layout stepped back or came from another device: the shelf stands as the layout says */
function polkaStan(id) { const rt = RT.get(id); if (!rt) return; if (rt.ptBox) { if (rt.el.classList.contains('ma-pt') !== polkaOtwarta(id)) { rt.pt.odswiez(); rt.ptPokaz(); } } else if (polkaOtwarta(id)) polkaStart(id); }
function polkaPrzelacz(id) { if (phone || !L.wins[id]) return; polkaStart(id)?.przelacz(); }
/* the key nobody took: a panel of the window's own has already heard it (48-panele.js) and so has the panel at a game (50b) */
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if ((k !== 'n' && k !== 't') || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || e.isComposing || phone || drag || openPop) return;
  const tg = e.target; if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable || document.pointerLockElement) return;
  if (nadPulpitem() || (pulpitTu() && !allIds().length)) { e.preventDefault(); if (k === 't') podlogaPolka(); else podlogaKarta(); return; } // the hand over the bare desk (54c-podloga.js)
  const id0 = oknoPodReka(), id = id0 && (czyjBok(id0) || id0); if (!id) return;
  e.preventDefault(); if (k === 't') polkaPrzelacz(id); else panelNPrzelacz(id);
});
