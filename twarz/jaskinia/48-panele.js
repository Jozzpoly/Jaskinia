/* ---------- panele wewnątrz okna ----------
   Jozz, 15 XII 23:28: „tak jak mogę przesuwać i zmieniac rozmiary okien, tak powinienem wewnątrz okien też móc dostosowywać
   rozmiary struktur i paneli”, a jak w Blenderze: T otwiera lewy panel, N prawy. Jedno wywołanie na okno:
     panelOkna(c, { root, panel, strona: 'l' })
   Granica panelu ciągnięta ręką, ściśnięcie poniżej minimum zwija go do uchwytu przy krawędzi, dwuklik w granicę albo klawisz
   (T lewy, N prawy, B dolny) zwija i rozwija. Szerokość i zwinięcie stoją w stanie okna (c.win.st.panele), więc wracają po
   przeładowaniu i jadą z układem. Rozmiar dostaje okno jako zmienną CSS na root: --pn-l, --pn-r, --pn-b (piksele), a układ
   okna sam decyduje, gdzie jej użyć (siatka: grid-template-columns:var(--pn-l,280px) 1fr; flex: flex:0 0 var(--pn-l)).
   Panel z nazwą (o.nazwa) ma u góry pasek jak okno: krzyżyk zamyka, a pasek chwycony ręką przenosi panel na drugą stronę okna
   (24 XII; jego „przesuwać zamykać, minimalizować, tak jak z oknami” było do tego dnia zrobione w połowie). Okno daje mu wtedy
   styl dla obu stron: root nosi data-pn-<klucz>="l" albo "r", a szerokość stoi w --pn-l albo --pn-r, zależnie od strony.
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
.pn-h{position:relative;z-index:2;flex:none;display:flex;align-items:center;gap:2px;height:26px;box-sizing:border-box;padding:0 3px 0 12px;background:var(--plate);border-bottom:1px solid var(--rule);color:var(--ink-2);font-size:12px;font-weight:650;cursor:grab;user-select:none;touch-action:none}
.pn-h b{flex:1;min-width:0;font-weight:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pn-h button{flex:none;display:grid;place-items:center;width:22px;height:20px;padding:0;border:0;border-radius:5px;background:none;color:var(--ink-3);cursor:pointer}
.pn-h button:hover,.pn-h button:focus-visible{background:var(--plate-3);color:var(--ink)}
.pn.niesiony{z-index:9;opacity:.94;pointer-events:none;box-shadow:0 18px 44px -12px rgb(0 0 0 / .55),0 0 0 1px var(--hand)}.pn.niesiony .pn-h{cursor:grabbing}
.pn-cel{position:absolute;z-index:8;pointer-events:none;border-radius:6px;background:color-mix(in srgb,var(--hand) 16%,transparent);box-shadow:inset 0 0 0 2px var(--hand);transition:left .14s,width .14s}
.pn.zw.pn-l>.pn-u::before,.pn.zw.pn-r>.pn-u::before{content:attr(data-k);position:absolute;top:8px;left:0;right:0;text-align:center;font-size:9px;color:var(--ink-3)}
` }));
}
/* opcje: root (element z układem, dostaje zmienną), panel (element panelu), strona 'l'|'r'|'b', klucz (gdy okno ma kilka
   paneli tej samej strony), min/max/dom (piksele), aktywny() (false = panel teraz nie gra, np. wąskie okno jednej kolumny),
   klawisz (nadpisanie T/N/B, null = bez klawisza). Zwraca { przelacz, ustaw, stan }. */
function panelOkna(c, o) {
  pnStyl();
  let s = o.strona || 'l'; const pion = s === 'b', root = o.root, panel = o.panel;
  const min = o.min ?? 160, max = o.max ?? 640, dom = o.dom ?? 280, klucz = o.klucz || s;
  const klaw = o.klawisz === undefined ? PN_KLAWISZ[s] : o.klawisz;
  const aktywny = o.aktywny || (() => true);
  const zapis = () => { const p = (c.win.st.panele ||= {}); return (p[klucz] ||= { w: dom, zw: false }); };
  const naRoot = () => {
    const z = zapis();
    if (o.nazwa) { // the side it stands on now: the one he carried it to, or the one it was made for
      const n = z.str === 'l' || z.str === 'r' ? z.str : o.strona || 'l';
      if (n !== s) { root.style.removeProperty('--pn-' + s); panel.classList.replace('pn-' + s, 'pn-' + n); s = n; }
      root.setAttribute('data-pn-' + klucz, s);
    }
    root.style.setProperty('--pn-' + s, (z.zw ? PN_UCHWYT : clamp(Math.round(z.w), min, max)) + 'px'); panel.classList.toggle('zw', !!z.zw);
  };
  const u = h('div', { class: 'pn-u', role: 'separator', 'aria-orientation': pion ? 'horizontal' : 'vertical', tabindex: '-1', 'data-k': klaw ? klaw.toUpperCase() : '',
    title: t('Ciągnij, żeby zmienić szerokość; dwuklik zwija i rozwija') + (klaw ? ' (' + klaw.toUpperCase() + ')' : '') });
  panel.classList.add('pn', 'pn-' + s);
  panel.append(u);
  const ustaw = (patch) => { Object.assign(zapis(), patch); naRoot(); c.save(); };
  const przelacz = () => ustaw({ zw: !zapis().zw });
  const naDruga = () => { if (o.nazwa) ustaw({ str: s === 'l' ? 'r' : 'l' }); };
  if (o.nazwa) panel.prepend(pnPasek({ nazwa: o.nazwa, klaw: klaw || o.znak, okno: () => root.closest('.win') || root, pole: o.pole || (() => root), panel, aktywny, strona: () => s, szer: () => zapis().w, zamknij: przelacz, przenies: n => { if (n !== s) ustaw({ str: n }); } }));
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
  // klawisz: tylko w oknie pod ręką, nigdy przy pisaniu, ze skrótem ani gdy mysz trzyma gra
  const naKlawisz = e => {
    if (!klaw || openPop || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || e.isComposing || e.key.toLowerCase() !== klaw) return;
    const tg = e.target; if (/^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable || document.pointerLockElement) return;
    if (!root.isConnected || root.closest('.win')?.dataset.id !== oknoPodReka() || !aktywny()) return; // the window under the pointer, as in Blender (50c-polka.js)
    e.preventDefault(); przelacz();
  };
  document.addEventListener('keydown', naKlawisz);
  c.onDispose(() => document.removeEventListener('keydown', naKlawisz));
  naRoot();
  return { przelacz, ustaw, odswiez: naRoot, stan: zapis, naDruga: o.nazwa ? naDruga : null, nazwa: o.nazwa || '', strona: () => s };
}
/* the bar of a panel. Held and carried, the panel goes with the hand and the half of the window it would stand on lights up; let go
   there, it stands there. Let go where it was, or Esc: nothing happened. */
function pnPasek(o) {
  const pasek = h('div', { class: 'pn-h', title: t('Chwyć i przenieś panel na drugą stronę okna') }, h('b', { text: o.nazwa }),
    h('button', { type: 'button', title: t('Zamknij panel') + (o.klaw ? ' (' + o.klaw.toUpperCase() + ')' : ''), 'aria-label': t('Zamknij panel'), onclick: o.zamknij }, icon('close', 12)));
  let n = null;
  const puszcza = e => {
    if (!n) return;
    const n0 = n; n = null;
    document.removeEventListener('keydown', esc, true);
    try { pasek.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
    n0.cel?.remove(); o.panel.classList.remove('niesiony'); o.panel.style.transform = '';
    if (n0.cel && e.type === 'pointerup') o.przenies(n0.dokad);
  };
  const esc = e => { if (e.key !== 'Escape' || !n) return; e.preventDefault(); e.stopPropagation(); puszcza({ type: 'esc', pointerId: n.id }); };
  pasek.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button') || !o.aktywny()) return;
    e.preventDefault(); e.stopPropagation();
    n = { id: e.pointerId, x: e.clientX, y: e.clientY, cel: null, dokad: o.strona() };
    pasek.setPointerCapture(e.pointerId); document.addEventListener('keydown', esc, true);
  });
  pasek.addEventListener('pointermove', e => {
    if (!n) return;
    const dx = e.clientX - n.x, dy = e.clientY - n.y;
    if (!n.cel) {
      if (Math.hypot(dx, dy) < 6) return;
      n.cel = h('div', { class: 'pn-cel' }); o.okno().append(n.cel); o.panel.classList.add('niesiony');
    }
    o.panel.style.transform = `translate(${dx}px, ${dy}px)`;
    const w = o.okno().getBoundingClientRect(), p = o.pole().getBoundingClientRect(), sz = Math.min(o.szer(), p.width * 0.55);
    n.dokad = e.clientX < p.left + p.width / 2 ? 'l' : 'r';
    Object.assign(n.cel.style, { top: p.top - w.top + 'px', height: p.height + 'px', width: sz + 'px', left: (n.dokad === 'l' ? p.left : p.right - sz) - w.left + 'px' });
  });
  pasek.addEventListener('pointerup', puszcza); pasek.addEventListener('pointercancel', puszcza); pasek.addEventListener('lostpointercapture', puszcza); // the hand taken away in any other way: back where it was
  return pasek;
}
/* ---------- panels inside a tool (24 Dec 2026) ----------
   A tool only marks its panels; the bars, the borders and the hand come from the house (worker/klocki-panele.mjs). How he set them belongs to the window,
   as in Jaskinia's own windows: it stands in the layout (st.pn: whose tool, and by the panel's name its side, sizes and whether it is folded), so it comes
   back after a reload and on his other devices, also in a tool that remembers nothing by itself. What a tool says is data: names, sides and numbers. */
function paneleCzyste(x) {
  const out = {}; if (!x || typeof x !== 'object' || Array.isArray(x)) return out;
  for (const [n, p] of Object.entries(x).slice(0, 12)) {
    if (!p || typeof p !== 'object' || !n || n.length > 60 || ['__proto__', 'constructor', 'prototype'].includes(n)) continue; // a name that would change the list itself is no name (Neon, 24 Dec)
    const q = { z: p.z === true }; if (['lewy', 'prawy', 'dolny'].includes(p.s)) q.s = p.s;
    for (const k of ['r', 'w', 'b']) if (+p[k] >= 40 && +p[k] <= 4000) q[k] = Math.round(+p[k]);
    out[n] = q;
  }
  return out;
}
function paneleOdNarzedzia(e, d) {
  const w = L.wins[e.id]; if (!w || !e.gosc) return;
  const pn = { id: e.gosc.id, p: paneleCzyste(d.panele) };
  if (JSON.stringify(w.st?.pn) === JSON.stringify(pn)) return; // said again, nothing new: no writing
  (w.st ||= {}).pn = pn; persist();
}
function paneleDlaNarzedzia(e, mow = m => liveTalk(e, m)) {
  const pn = L.wins[e.id]?.st?.pn; if (e.gosc && pn && pn.id === e.gosc.id) mow({ type: 'panele', panele: paneleCzyste(pn.p) });
}
