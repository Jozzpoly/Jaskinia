/* ---------- panele wewnątrz okna ----------
   Jozz, 15 XII 23:28: „tak jak mogę przesuwać i zmieniac rozmiary okien, tak powinienem wewnątrz okien też móc dostosowywać
   rozmiary struktur i paneli”, a jak w Blenderze: T otwiera lewy panel, N prawy. Jedno wywołanie na okno:
     panelOkna(c, { root, panel, strona: 'l' })
   Granica panelu ciągnięta ręką, ściśnięcie poniżej minimum zwija go do uchwytu przy krawędzi, dwuklik w granicę albo klawisz
   (T lewy, N prawy, B dolny) zwija i rozwija. Szerokość i zwinięcie stoją w stanie okna (c.win.st.panele), więc wracają po
   przeładowaniu i jadą z układem. Rozmiar dostaje okno jako zmienną CSS na root: --pn-l, --pn-r, --pn-b (piksele), a układ
   okna sam decyduje, gdzie jej użyć (siatka: grid-template-columns:var(--pn-l,280px) 1fr; flex: flex:0 0 var(--pn-l)).
   TYMCZASOWE (16 XII, stadko): klawisze bez mapy skrótów w Ustawieniach; wpis w TYMCZASOWE.md. */
const PN_KLAWISZ = { l: 't', r: 'n', b: 'b' };
const PN_UCHWYT = 20; // zwinięty panel: uchwyt 12 px plus 8 px odstępu od krawędzi okna, bo tam pływające okno ma swój uchwyt rozmiaru (.fh-w)
function pnStyl() {
  if (document.getElementById('pn-styl')) return;
  document.head.append(h('style', { id: 'pn-styl', text: `
.pn{position:relative}
.pn-u{position:absolute;z-index:3;background:transparent;touch-action:none}
.pn-u::after{content:'';position:absolute;background:var(--rule-2);opacity:0;transition:opacity .12s}
.pn-u:hover::after,.pn-u.ciag::after{opacity:1;background:var(--hand)}
.pn-l>.pn-u,.pn-r>.pn-u{top:0;bottom:0;width:8px;cursor:col-resize}
.pn-l>.pn-u{right:-4px}.pn-r>.pn-u{left:-4px}
.pn-l>.pn-u::after,.pn-r>.pn-u::after{top:0;bottom:0;left:3px;width:2px}
.pn-b>.pn-u{left:0;right:0;height:8px;top:-4px;cursor:row-resize}.pn-b>.pn-u::after{left:0;right:0;top:3px;height:2px}
.pn.zw{overflow:hidden}.pn.zw>:not(.pn-u){display:none!important}
.pn.zw.pn-l>.pn-u{inset:0 0 0 8px}.pn.zw.pn-r>.pn-u{inset:0 8px 0 0}.pn.zw.pn-b>.pn-u{inset:0 0 8px 0}
.pn.zw>.pn-u{width:auto;height:auto;cursor:pointer;background:var(--ground-2)}
.pn.zw>.pn-u::after{opacity:1;background:var(--rule-2)}.pn.zw>.pn-u:hover::after{background:var(--hand)}
.pn.zw.pn-l>.pn-u::before,.pn.zw.pn-r>.pn-u::before{content:attr(data-k);position:absolute;top:8px;left:0;right:0;text-align:center;font-size:9px;color:var(--ink-3)}
` }));
}
/* opcje: root (element z układem, dostaje zmienną), panel (element panelu), strona 'l'|'r'|'b', klucz (gdy okno ma kilka
   paneli tej samej strony), min/max/dom (piksele), aktywny() (false = panel teraz nie gra, np. wąskie okno jednej kolumny),
   klawisz (nadpisanie T/N/B, null = bez klawisza). Zwraca { przelacz, ustaw, stan }. */
function panelOkna(c, o) {
  pnStyl();
  const s = o.strona || 'l', pion = s === 'b', root = o.root, panel = o.panel;
  const min = o.min ?? 160, max = o.max ?? 640, dom = o.dom ?? 280, klucz = o.klucz || s;
  const klaw = o.klawisz === undefined ? PN_KLAWISZ[s] : o.klawisz;
  const aktywny = o.aktywny || (() => true);
  const zapis = () => { const p = (c.win.st.panele ||= {}); return (p[klucz] ||= { w: dom, zw: false }); };
  const naRoot = () => { const z = zapis(); root.style.setProperty('--pn-' + s, (z.zw ? PN_UCHWYT : clamp(Math.round(z.w), min, max)) + 'px'); panel.classList.toggle('zw', !!z.zw); };
  const u = h('div', { class: 'pn-u', role: 'separator', 'aria-orientation': pion ? 'horizontal' : 'vertical', tabindex: '-1', 'data-k': klaw ? klaw.toUpperCase() : '',
    title: t('Ciągnij, żeby zmienić szerokość; dwuklik zwija i rozwija') + (klaw ? ' (' + klaw.toUpperCase() + ')' : '') });
  panel.classList.add('pn', 'pn-' + s);
  panel.append(u);
  const ustaw = (patch) => { Object.assign(zapis(), patch); naRoot(); c.save(); };
  const przelacz = () => ustaw({ zw: !zapis().zw });
  let ciag = null;
  u.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !aktywny()) return;
    e.preventDefault(); e.stopPropagation();
    const z = zapis(), r = panel.getBoundingClientRect();
    ciag = { x: e.clientX, y: e.clientY, w0: z.zw ? 0 : (pion ? r.height : r.width), ruszyl: false, zw0: !!z.zw };
    u.setPointerCapture(e.pointerId); u.classList.add('ciag');
  });
  u.addEventListener('pointermove', e => {
    if (!ciag) return;
    const d = pion ? ciag.y - e.clientY : s === 'r' ? ciag.x - e.clientX : e.clientX - ciag.x;
    if (!ciag.ruszyl && Math.abs(d) < 3) return;
    ciag.ruszyl = true;
    const w = ciag.w0 + d, z = zapis();
    // ściśnięcie poniżej połowy minimum zwija; wyciągnięcie z uchwytu rozwija od minimum
    if (w < min / 2) { z.zw = true; } else { z.zw = false; z.w = clamp(w, min, max); }
    naRoot();
  });
  const koniec = e => {
    if (!ciag) return;
    const c0 = ciag; ciag = null; u.classList.remove('ciag');
    try { u.releasePointerCapture(e.pointerId); } catch { /* już puszczony */ }
    if (c0.ruszyl) c.save(); else if (c0.zw0) ustaw({ zw: false }); // klik w zwinięty uchwyt rozwija
  };
  u.addEventListener('pointerup', koniec); u.addEventListener('pointercancel', koniec);
  u.addEventListener('dblclick', e => { e.preventDefault(); e.stopPropagation(); if (aktywny()) przelacz(); });
  // klawisz: tylko w oknie z fokusem, nigdy przy pisaniu, ze skrótem ani gdy mysz trzyma gra
  const naKlawisz = e => {
    if (!klaw || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || e.isComposing || e.key.toLowerCase() !== klaw) return;
    const tg = e.target; if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable || document.pointerLockElement) return;
    if (!root.isConnected || !root.closest('.win.focused') || !aktywny()) return;
    e.preventDefault(); przelacz();
  };
  document.addEventListener('keydown', naKlawisz);
  c.onDispose(() => document.removeEventListener('keydown', naKlawisz));
  naRoot();
  return { przelacz, ustaw, stan: zapis };
}
