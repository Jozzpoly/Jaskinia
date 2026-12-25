/* ---------- a window as it looks, small (25 Dec 2026, Opus czatu) ----------
   His 24 Dec, 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach”. In „Wszystkie pulpity” a window stood as a sign of its kind: a grid for the map, stripes for a list. One knows a desk by what is on
   it, not by its kinds, so a window that has been on the screen since the page was opened stands there as it looks: its own content copied without listeners, inert, and made small by CSS. The same copy answers a hand resting on
   the window's button in the strip.
   A game or a tool stands in a frame, and a copy of a frame would start a second game: those keep the picture of their work. What has not been on the screen yet keeps its sign.
   Off the screen a window has no size, and Start and the wall lay themselves out anew for it, so the copy is taken in the moment the window goes away (apply, 50-shell.js); one that is on the screen is copied when it is needed. Putting
   copies in is the costly part, so that is done one after another, when the desks already stand. */
const MINI = { ost: new Map(), kolejka: [], raf: 0, nr: 0 }, MINI_WEZLOW = 9000, MINI_ILE = 40;
const miniGlowa = () => parseFloat(getComputedStyle(root).getPropertyValue('--head-h')) || 28;
const miniCo = id => { const w = store.spaces.map(s => s.L.wins[id]).find(Boolean) || (arr(L.closed).find(c => c.id === id) || {}).win; return w ? w.type + ' ' + (w.pin || '') : ''; };
/* the window as it stands on the screen, copied. Its width and height are its own, so what answers to the size of a window looks as it does there; null: nothing to copy */
function miniKopia(id) {
  const rt = RT.get(id), r = rt && rt.rect; if (!r || !(r.w > 60) || !(r.h > 60) || rt.el.hidden || rt.busy || !rt.zoomer.firstElementChild || rt.el.querySelector('iframe, video, object, embed') || rt.el.getElementsByTagName('*').length > MINI_WEZLOW) return null;
  const skad = [...rt.el.children].filter(x => x !== rt.head && !x.hidden), hh = Math.max(20, r.h - (rt.head.offsetHeight || miniGlowa()));
  const okno = h('div', { class: rt.el.className.replace(/\b(focused|cel|niesion\w*|dragging|zasypia)\b/g, '') }, skad.map(x => x.cloneNode(true))); for (const [k, v] of Object.entries(rt.el.dataset)) if (k !== 'id') okno.dataset[k] = v;
  // what a copy of the tree does not carry: painted canvases (small ones are enough), typed text, how far a list was scrolled
  const pary = q => { const a = skad.flatMap(x => [...(x.matches(q) ? [x] : []), ...x.querySelectorAll(q)]), b = [...okno.querySelectorAll(q)]; return a.length === b.length ? a.map((x, i) => [x, b[i]]) : []; };
  for (const [a, b] of pary('canvas')) {
    if (!a.width || !a.height) continue; const w = a.offsetWidth, h1 = a.offsetHeight, k = Math.min(1, 360 / Math.max(a.width, a.height)); if (w && h1) { b.style.width = w + 'px'; b.style.height = h1 + 'px'; b.width = Math.max(1, Math.round(a.width * k)); b.height = Math.max(1, Math.round(a.height * k)); }
    try { b.getContext('2d').drawImage(a, 0, 0, b.width, b.height); } catch { /* a canvas painted from another address */ }
  }
  for (const [a, b] of pary('textarea, select, input')) { try { b.value = a.value; } catch { /* a file field */ } }
  const zwoje = pary('*').filter(([a]) => a.scrollTop || a.scrollLeft).map(([a, b]) => [b, a.scrollTop, a.scrollLeft]);
  // a name in the page belongs to one thing: gradients and patterns of a drawing go under names of the copy, or the hidden original would answer and paint nothing
  const n = ++MINI.nr, imiona = new Map([...okno.querySelectorAll('[id]')].map(x => { const byl = x.id; x.id = 'mi' + n + '-' + byl; return [byl, x.id]; }));
  if (imiona.size) for (const x of okno.querySelectorAll('[fill^="url("],[stroke^="url("],[filter^="url("],[clip-path^="url("],[mask^="url("],use[href^="#"]')) for (const at of ['fill', 'stroke', 'filter', 'clip-path', 'mask', 'href']) {
    const v = x.getAttribute(at), m = v && /^(url\(["']?)?#([^"')]+)/.exec(v); if (m && imiona.has(m[2])) x.setAttribute(at, m[1] ? `url(#${imiona.get(m[2])})` : '#' + imiona.get(m[2]));
  }
  const el = h('div', { class: 'mini-okno', 'aria-hidden': 'true', style: `--mw:${Math.round(r.w)}px;width:${Math.round(r.w)}px;height:${Math.round(hh)}px` }, okno); el.inert = true;
  return { el, co: miniCo(id), przewin: () => { for (const [b, y, x] of zwoje) { b.scrollTop = y; b.scrollLeft = x; } } };
}
/* called for a window that is just going off the screen: to another desk, or down to the strip */
function miniOdchodzi(id) { if (phone) return; try { const k = miniKopia(id); if (!k) return; MINI.ost.delete(id); MINI.ost.set(id, k); if (MINI.ost.size > MINI_ILE) MINI.ost.delete(MINI.ost.keys().next().value); } catch (err) { console.error(err); } }
/* the newest look of a window: from the screen, or from the moment it went away */
function miniaturaOkna(id) {
  const swieza = miniKopia(id); if (swieza) return swieza; const k = MINI.ost.get(id); return k && k.co === miniCo(id) ? k : null;
}
/* puts the look into its place when its turn comes */
function miniWstaw(id, gdzie) {
  MINI.kolejka.push(() => { const cel = gdzie(), k = cel && cel.isConnected && miniaturaOkna(id); if (!k) return; cel.replaceChildren(k.el); cel.classList.add('zywa'); k.przewin(); });
  if (!MINI.raf) MINI.raf = requestAnimationFrame(miniDalej);
}
function miniDalej() {
  MINI.raf = 0; const od = performance.now(); do { const f = MINI.kolejka.shift(); if (!f) return; try { f(); } catch (err) { console.error(err); } } while (performance.now() - od < 6);
  MINI.raf = requestAnimationFrame(miniDalej);
}
