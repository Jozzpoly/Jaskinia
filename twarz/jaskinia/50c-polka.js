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
/* everything that can stand in a space, one shape for all: a kind of window, a tool of the house, a world he or somebody made, a game and the card of a project.
   wszystko: for a few letters written in the field, so nothing is cut; the shelf itself stays short */
function polkaRzeczy(wszystko = false) {
  const okno = T => ({ nazwa: t(T.name), opis: t(T.desc), glif: T.glyph, typ: T.key, st: () => ({}), wpis: T.key === 'przestrzen' ? null : { r: 'okno', okno: T.key } });
  const narz = g => ({ nazwa: g.tytul, opis: g.opis, glif: g.okno && TYPES[OKNO_PREF + g.id] ? TYPES[OKNO_PREF + g.id].glyph : 't_przyrzad', typ: typNarzedzia(g), wpis: GOSC_ID.test(g.id || '') ? { r: 'rzecz', id: g.id, k: 'gosc', n: g.tytul } : null, st: () => { rememberLive(g.url, g.tytul, null, g); return narzedzieSt(g); } });
  const praca = p => { const g = (guests.list || []).find(x => x.id === p.gosc); return g && { nazwa: p.nazwa, opis: [g.tytul, p.jego ? '' : p.od].filter(Boolean).join(' · '), glif: 't_praca', typ: typNarzedzia(g), wpis: { r: 'rzecz', id: p.id, k: 'siedlisko', n: p.nazwa }, st: () => { rememberLive(g.url, g.tytul, null, g); return { ...narzedzieSt(g), zywaDom: p.id }; } }; };
  const ost = (Array.isArray(prefs.recent) ? prefs.recent : []).filter(k => TYPES[k] && TYPES[k].group).slice(0, 4), swiaty = praceLista().map(praca).filter(Boolean).slice(0, wszystko ? 400 : 8), n = (guests.list || []).filter(g => !g.okno && (wszystko || ['tworzenie', 'swiat'].includes(polkaNarzedzia(g))));
  const gry = REPOS.filter(r => zGra(r.name) && gamesInWindow()).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0)).map(r => ({ nazwa: r.short || r.name, opis: t('gra'), glif: 'play', typ: 'gra', pin: r.name, repo: r.name, st: () => ({}), wpis: { r: 'gra', repo: r.name } })), karty = !wszystko ? [] : REPOS.map(r => ({ nazwa: r.short || r.name, opis: t('karta projektu'), glif: 't_karta', typ: 'karta', pin: r.name, repo: r.name, st: () => ({}), wpis: { r: 'link', url: '/jaskinia/#repo~' + r.name, n: r.short || r.name } }));
  return [[t('Ostatnio'), ost.map(k => okno(TYPES[k]))], [t('Światy i prace'), swiaty], [t('Gry'), wszystko ? gry : gry.slice(0, 6)], [t('Karta projektu'), karty], [t('Narzędzia'), n.map(narz)], ...GROUPS.map(([g, label]) => [t(label), Object.values(TYPES).filter(T => T.group === g).map(okno)])].filter(([, l]) => l.length);
}
function polkaPoloz(x, gdzie = null) {
  const W = stage.clientWidth || 1600, Hh = stage.clientHeight || 900, w = clamp(620 / W, 0.28, 0.6), hh = clamp(460 / Hh, 0.36, 0.7), s = stageRect();
  const id = openWinOfType(x.typ, { fresh: true, free: true, w, h: hh, st: x.st(), ...(x.pin ? { pin: x.pin } : {}), ...(gdzie ? { x: (gdzie.x - s.left) / W - w / 2, y: (gdzie.y - s.top - 14) / Hh } : {}) });
  if (id && TYPES[x.typ] && TYPES[x.typ].group) rememberType(x.typ);
  return id;
}
/* a thing on the shelf is carried by the one hand (58c-niesienie.js): a window under the hand, a half at an edge, with Alt an icon on a desk */
const polkaOpis = x => ({ nazwa: x.nazwa, glif: x.glif, wpis: x.wpis, wpisWazny: true, okno: () => ({ typ: x.typ, st: x.st(), pin: x.pin }), ...(x.pin && R[x.pin] ? { projekt: x.pin } : {}) });
const polkaNies = (e, x) => niesRzecz(e, polkaOpis(x));
/* what a few letters give: a name that begins with them, a word of a name, a name with them inside, and only then a description (first film, 25 Dec: „edytor” and Enter opened „Zejście na
   wyspę”, because its description speaks of the Edytor mapy). Nothing typed: the shelf in its sections */
const polkaBez = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');
function polkaSzukaj(napis) {
  const q = polkaBez(napis.trim()), byly = new Set(), ile = x => { const n = polkaBez(x.nazwa), tez = polkaBez((TYPES[x.typ] || {}).szukaj); return n.startsWith(q) ? 0 : (n + ' ' + tez).split(/[^a-z0-9]+/).some(w => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : polkaBez(x.opis).includes(q) ? 3 : q.split(/\s+/).every(w => (n + ' ' + polkaBez(x.opis)).includes(w)) ? 4 : 9; };
  return polkaRzeczy(true).flatMap(([, l]) => l).filter(x => { const k = x.typ + (x.pin || '') + x.nazwa; if (byly.has(k)) return false; byly.add(k); return true; }).map((x, i) => [ile(x), i, x]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , x]) => x).slice(0, 60);
}
const polkaWiersz = (x, naKlik = polkaPoloz) => Object.assign(h('button', { class: 'pk-r', type: 'button', title: x.opis || x.nazwa, onclick: () => naKlik(x), onpointerdown: e => polkaNies(e, x) }, icon(x.glif, 16), h('span', null, h('b', { text: x.nazwa }), x.opis ? h('i', { text: x.opis }) : null)), { rekaOpis: polkaOpis(x) });
function polkaRysuj(rt) {
  const q = rt.ptSzukaj.value.trim(), dzialy = q ? [[t('Pasuje'), polkaSzukaj(q)]].filter(([, l]) => l.length) : polkaRzeczy();
  fill(rt.ptLista, dzialy.length ? dzialy.map(([nazwa, l]) => h('section', null, h('h4', { text: nazwa }), l.map(x => polkaWiersz(x)))) : h('p', { class: 'jk-empty', text: t('Nic takiego tu nie ma.') }));
}
/* ---------- an empty window chooses from the same shelf ----------
   Two ways to a new window showed two different things: „Podziel: nowe okno obok” gave a window in which the airship he was looking for could not be found, „+” on the bar found it by three
   letters (Grok Bot in the house, 25 Dec, building a ship). One list now, and what he picks stands in this very window */
let oknoZmienione = 0; // when a click has just picked what stands here: the second of two quick clicks is not a double click on the new thing (58c)
function oknoZmien(id, x) { // x: { typ, st, pin }
  oknoZmienione = Date.now();
  commit(t('zmiana okna na {0}', t(TYPES[x.typ].name)), () => { const q = L.wins[id]; q.type = x.typ; q.st = { ...x.st }; q.pin = x.pin || null; delete q.lost; }); focusWin(id); if (TYPES[x.typ].group) rememberType(x.typ);
}
/* the split that made it is the last step: taking the step back gives its neighbour the whole place again */
function pusteZdejmij(id) { const k = H().undo.at(-1); if (k && k.L && !k.L.wins[id]) undo(); else closeW(id); }
const pusteWez = (c, x) => oknoZmien(c.id, { typ: x.typ, st: x.st(), pin: x.pin });
function pusteSzukaj(c, reszta) { // the field, and under it what it finds instead of the rest
  const wyn = h('div', { class: 'ch-wyn', hidden: true }), rysuj = () => { const q = pole.value.trim(); wyn.hidden = !q; for (const e of reszta) if (e) e.hidden = !!q; if (!q) return; const l = polkaSzukaj(q); fill(wyn, l.length ? l.map(x => polkaWiersz(x, y => pusteWez(c, y))) : h('p', { class: 'jk-empty', text: t('Nic takiego tu nie ma.') })); };
  const pole = h('input', { type: 'search', class: 'pk-s ch-s', placeholder: t('Napisz, czego szukasz…'), 'aria-label': t('Szukaj na półce'), oninput: rysuj, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); wyn.querySelector('.pk-r')?.click(); } else if (e.key === 'Escape') { e.stopPropagation(); if (pole.value) { pole.value = ''; rysuj(); } else if (!phone && allIds().length > 1) pusteZdejmij(c.id); } } }); // Esc once: the letters go; once more: he changed his mind and the empty window goes too
  return [pole, wyn];
}
/* his works and the games, with their pictures: what he most often wants beside another window */
function pusteSwiaty(c) {
  const sek = h('div', { class: 'ch-swiaty' }), rysuj = () => fill(sek, polkaRzeczy().filter(([n]) => n === t('Światy i prace') || n === t('Gry')).map(([n, l]) => h('section', { class: 'ch-g' }, h('h4', { text: n }), h('div', { class: 'ch-grid ob' }, l.map(x => {
    const kadr = h('i', { class: 'ch-kadr' }, x.repo ? sigil(R[x.repo], 58) : icon(x.glif, 20)), wstaw = src => { if (src) { kadr.replaceChildren(); kadr.style.backgroundImage = `url("${String(src).replace(/"/g, '%22')}")`; } }, o = x.repo ? (B.obrazGry(R[x.repo]) || {}).src : wszObrazRzeczy(x.wpis, () => ({ replaceChildren: i => wstaw(i.src) })); if (o) wstaw(o);
    return Object.assign(h('button', { class: 'ch-tile ob', type: 'button', title: x.nazwa, onclick: () => pusteWez(c, x) }, kadr, h('b', { text: x.nazwa }), h('span', { text: x.opis })), { rekaOpis: polkaOpis(x) });
  }))))); rysuj(); Promise.all([readGuests(), praceCzytaj()]).then(() => { if (sek.isConnected) rysuj(); }).catch(() => {}); return sek;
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
