// Teczka na Starcie (24 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md). Spis i to, co w niej leży: polozone.mjs; ręka: proby/reka/teczka.cjs.
//
// Jozz, 24 XII 18:15: „potrzebujemy (…) pulpitu jak windowsie i w linuxach”. Rodzina w mozaice trzyma projekty razem, bo tak mówią dane; teczka trzyma to, co on do niej włoży.
// Otwiera się przy sobie, nad pulpitem: klik w środku otwiera rzecz, pociągnięcie wyjmuje ją na pulpit prosto pod ręką, Esc albo klik obok zamyka.

const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
// Z (przestrzeń) daje: teczka(id) -> rzecz z `zawartosc`, prostokat(id) -> {x, y, w, h} na scenie, okno() -> {w, h}, barwa(r) -> {plyta, tusz}, otworz(id), zagraj(r) | null, menu(id, at), wyjmij(id, zdarzenie), nazwij(id, at), doTeczki(id)
export function utworzTeczke({ h, root, scena, P, t_, Z }) {
  let el = null, id = null, znak = '', chwyt = null;
  const wez = () => (id == null ? null : Z.teczka(id));
  const komorka = (r) => {
    const b = Z.barwa(r), obraz = typeof r.obraz === 'string' && /^(https?:\/\/|\/|data:image\/)/.test(r.obraz) ? r.obraz : r.obraz && r.obraz.src ? String(r.obraz.src) : '', gra = Z.zagraj(r);
    const k = h('div', { class: 'prz-tecz-k' + (obraz ? ' zob' : '') + (r.dodane && r.dodane.r === 'notatka' ? ' not' : ''), role: 'button', tabindex: '0', 'data-id': r.id, title: r.nazwa },
      obraz ? h('img', { src: obraz, alt: '', draggable: 'false', decoding: 'async' }) : r.dodane && r.dodane.r !== 'notatka' && P.ikona ? h('span', { class: 'prz-tecz-ik', 'aria-hidden': 'true' }, P.ikona(r.glif, 26)) : null, h('b', { text: r.nazwa }),
      gra ? h('button', { class: 'prz-tecz-g', type: 'button', title: t_('Zagraj w {0}', r.nazwa), 'aria-label': t_('Zagraj w {0}', r.nazwa), onclick: (e) => { e.stopPropagation(); zamknij(); gra(); } }, P.ikona ? P.ikona('play', 13) : '▶') : null);
    k.style.setProperty('--plyta', b.plyta); k.style.setProperty('--tusz', b.tusz); return k;
  };
  function rysuj() {
    const r = wez(); if (!el || !r) { zamknij(); return; }
    const z = r.zawartosc || [], nowy = JSON.stringify([r.nazwa, z.map((x) => [x.id, x.nazwa, String(x.obraz && x.obraz.src || x.obraz || '').slice(0, 80), x.zycie])]); if (nowy === znak) return; znak = nowy;
    const f = el.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    el.replaceChildren(h('div', { class: 'prz-tecz-n' }, h('button', { class: 'prz-tecz-im', type: 'button', title: t_('Zmień nazwę'), text: r.nazwa, onclick: (e) => { const b = e.currentTarget.getBoundingClientRect(); Z.nazwij(id, { x: b.left, y: b.bottom + 4 }); } }), h('span', { text: String(z.length) }), h('button', { class: 'prz-tecz-x', type: 'button', 'aria-label': t_('Zamknij teczkę'), title: t_('Zamknij teczkę (Esc)'), text: '✕', onclick: () => zamknij() })),
      z.length ? h('div', { class: 'prz-tecz-s' }, ...z.map(komorka)) : h('p', { class: 'prz-tecz-p', text: P.telefon ? t_('Pusta. Przytrzymaj kafel i upuść go na teczce.') : t_('Pusta. Upuść na niej kafel z pulpitu.') }));
    el.setAttribute('aria-label', t_('Teczka: {0}', r.nazwa)); ustaw(); if (f) el.querySelector(`[data-id="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  }
  function ustaw() {
    const o = Z.okno(), p = Z.prostokat(id) || { x: o.w / 2, y: o.h / 2, w: 0, h: 0 }, ile = Math.max(1, (wez()?.zawartosc || []).length), kol = o.w < 480 ? 3 : tnij(Math.ceil(Math.sqrt(ile * 1.3)), 3, Math.max(3, Math.min(6, Math.floor((o.w - 60) / 130)))), m = 8;
    el.style.setProperty('--kol', String(kol)); el.style.width = o.w < 480 ? o.w - 2 * m + 'px' : Math.min(o.w - 2 * m, kol * 128 + 28) + 'px'; el.style.maxHeight = Math.max(160, o.h - 2 * m) + 'px';
    const W = el.offsetWidth, H = el.offsetHeight, sx = p.x + p.w / 2, sy = p.y + p.h / 2, x = tnij(sx - W / 2, m, Math.max(m, o.w - W - m)), y = tnij(sy - Math.min(H / 2, 90), m, Math.max(m, o.h - H - m)); el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transformOrigin = `${sx - x}px ${sy - y}px`;
  }
  function otworz(ktora, { klawisz = false } = {}) {
    if (id === ktora && el) { zamknij(); return; } zamknij(false); id = ktora; znak = ''; el = h('div', { class: 'prz-tecz', role: 'dialog', tabindex: '-1' }); root.append(el); rysuj(); if (!el) return;
    if (document.documentElement.dataset.motion !== 'less') el.animate([{ transform: 'scale(.82)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 150, easing: 'cubic-bezier(.2,.8,.3,1)' });
    (klawisz && el.querySelector('.prz-tecz-k') || el).focus({ preventScroll: true });
    // klik obok zamyka; menu i pole nazwy, które z niej wyszły, należą do niej
    el.zdejmij = (e) => { if (el && !el.contains(e.target) && !e.target.closest?.('.jk-menu, .jk-pop')) zamknij(false); }; setTimeout(() => { if (el) document.addEventListener('pointerdown', el.zdejmij, true); }, 0);
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); const k = e.target.closest('.prz-tecz-k'); if (!k || e.button !== 0 || e.target.closest('button')) return; const c = { k, x: e.clientX, y: e.clientY, p: e.pointerId, od: performance.now(), dotyk: e.pointerType === 'touch', menu: 0 }; chwyt = c; if (c.dotyk) c.menu = setTimeout(() => { if (chwyt === c) { c.poMenu = true; Z.menu(k.dataset.id, { x: c.x, y: c.y }); } }, 560); });
    // palec, który rusza od razu, przewija teczkę; przytrzymany (albo mysz) wyjmuje kafel i niesie go dalej po pulpicie
    el.addEventListener('pointermove', (e) => {
      const c = chwyt; if (!c || e.pointerId !== c.p) return; if (c.przewija) { el.scrollTop = c.st0 - (e.clientY - c.y); return; } if (Math.hypot(e.clientX - c.x, e.clientY - c.y) < 7) return; clearTimeout(c.menu);
      if (c.dotyk && performance.now() - c.od < 300) { c.przewija = true; c.st0 = el.scrollTop; return; } chwyt = null; if (c.poMenu && P.zamknijMenu) P.zamknijMenu(); const kto = c.k.dataset.id; try { scena.setPointerCapture(e.pointerId); } catch { /* wskaźnik zdążył zniknąć */ } zamknij(false); Z.wyjmij(kto, e);
    });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { const c = chwyt; chwyt = null; if (c) clearTimeout(c.menu); if (!c || c.poMenu || c.przewija || n === 'pointercancel' || e.pointerId !== c.p) return; const kto = c.k.dataset.id; zamknij(false); Z.otworz(kto); });
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); const k = e.target.closest('.prz-tecz-k'); if (k && !(chwyt && chwyt.dotyk)) Z.menu(k.dataset.id, { x: e.clientX, y: e.clientY }); });
    for (const n of ['dblclick', 'wheel', 'click']) el.addEventListener(n, (e) => e.stopPropagation(), { passive: true });
    el.addEventListener('keydown', (e) => {
      if (e.target.closest('input')) return; if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); zamknij(); return; } const K = [...el.querySelectorAll('.prz-tecz-k')], i = K.indexOf(document.activeElement); if (i < 0) { if (K.length && /^Arrow/.test(e.key)) { e.preventDefault(); K[0].focus(); } return; }
      const kol = +getComputedStyle(el).getPropertyValue('--kol') || 3, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: kol, ArrowUp: -kol }[e.key]; if (d) { e.preventDefault(); K[tnij(i + d, 0, K.length - 1)].focus(); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const kto = K[i].dataset.id; zamknij(false); Z.otworz(kto); } else if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) { e.preventDefault(); const b = K[i].getBoundingClientRect(); Z.menu(K[i].dataset.id, { x: b.left + 12, y: b.bottom }); } else if (e.key === 'F2') { e.preventDefault(); Z.nazwij(id, null); }
    });
  }
  function zamknij(fokus = true) { if (chwyt) clearTimeout(chwyt.menu); chwyt = null; if (!el) { id = null; return; } document.removeEventListener('pointerdown', el.zdejmij, true); const byl = el.contains(document.activeElement); el.remove(); el = null; id = null; if (byl && fokus) scena.focus({ preventScroll: true }); }
  return { otworz, zamknij: () => zamknij(false), odswiez: () => { if (el) rysuj(); }, ustaw: () => { if (el) ustaw(); }, get otwarta() { return el ? id : null; }, zniszcz: () => zamknij(false) };
}
