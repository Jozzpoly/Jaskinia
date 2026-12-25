/* ---------- the layout model (pure; no DOM) ----------
   L = { tree, wins: {id: {type, z, pin, st}}, floats: [{id, x, y, w, h, anchor}], max, focus, stats, podloga? }
   tree = {t:'w', id} | {t:'s', d:'row'|'col', r, a, b} | null, and null only over a desk (podloga, below)
   'row' puts a left of b, 'col' puts a above b; r is a's share. Floats are fractions of the stage. */
const GAP = 4, MINW = 170, MINH = 92, EDGE = 18;

const leaf = id => ({ t: 'w', id });
const row = (r, a, b) => ({ t: 's', d: 'row', r, a, b });
const col = (r, a, b) => ({ t: 's', d: 'col', r, a, b });
function leafIds(n, out = []) { if (!n) return out; if (n.t === 'w') out.push(n.id); else { leafIds(n.a, out); leafIds(n.b, out); } return out; }
const hasLeaf = (n, id) => leafIds(n).includes(id);
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x));
function without(n, id) {
  if (!n) return null;
  if (n.t === 'w') return n.id === id ? null : n;
  const a = without(n.a, id), b = without(n.b, id);
  if (!a) return b;
  if (!b) return a;
  return a === n.a && b === n.b ? n : { ...n, a, b };
}
/* put a new part (one window or several) on one side of the node that `match` finds; share = the new part's share */
function wrapNode(old, side, NEW, share) {
  if (!old) return NEW; // an empty desk: the first window of the grid takes the whole field
  if (side === 'left') return row(share, NEW, old);
  if (side === 'right') return row(1 - share, old, NEW);
  if (side === 'top') return col(share, NEW, old);
  return col(1 - share, old, NEW);
}
function wrap(old, side, id, share) { return wrapNode(old, side, leaf(id), share); }
function wrapNodeWhere(n, match, side, NEW, share) {
  if (!n) return NEW;
  if (match(n)) return wrapNode(n, side, NEW, share);
  if (n.t === 'w') return n;
  const a = wrapNodeWhere(n.a, match, side, NEW, share), b = wrapNodeWhere(n.b, match, side, NEW, share);
  return a === n.a && b === n.b ? n : { ...n, a, b };
}
function wrapWhere(n, match, side, id, share) { return wrapNodeWhere(n, match, side, leaf(id), share); }
const splitAt = (tree, target, side, id, share = 0.5) => wrapWhere(tree, n => n.t === 'w' && n.id === target, side, id, share);
function mapLeaves(n, f) { return !n ? n : n.t === 'w' ? f(n) : { ...n, a: mapLeaves(n.a, f), b: mapLeaves(n.b, f) }; }
const swapLeaves = (n, x, y) => mapLeaves(n, l => l.id === x ? leaf(y) : l.id === y ? leaf(x) : l);
const replaceLeaf = (n, oldId, newId) => mapLeaves(n, l => l.id === oldId ? leaf(newId) : l);

function minSize(n, axis) {
  if (n.t === 'w') return axis === 'w' ? MINW : MINH;
  const ma = minSize(n.a, axis), mb = minSize(n.b, axis);
  return (n.d === 'row') === (axis === 'w') ? ma + GAP + mb : Math.max(ma, mb);
}
/* rectangles for every tiled window and every border between two parts */
function layoutRects(tree, W, H) {
  const out = { wins: {}, divs: [] }; if (!tree) return out;
  (function go(n, x, y, w, hh) {
    if (n.t === 'w') { out.wins[n.id] = { x, y, w, h: hh }; return; }
    if (n.d === 'row') {
      const aw = Math.round((w - GAP) * n.r);
      go(n.a, x, y, aw, hh);
      out.divs.push({ node: n, d: 'row', x: x + aw, y, w: GAP, h: hh, x0: x, y0: y, span: w });
      go(n.b, x + aw + GAP, y, w - aw - GAP, hh);
    } else {
      const ah = Math.round((hh - GAP) * n.r);
      go(n.a, x, y, w, ah);
      out.divs.push({ node: n, d: 'col', x, y: y + ah, w, h: GAP, x0: x, y0: y, span: hh });
      go(n.b, x, y + ah + GAP, w, hh - ah - GAP);
    }
  })(tree, 0, 0, W, H);
  return out;
}
/* the share a split gets when its border is dragged to p px from the split's start; both sides keep a usable size */
function shareAt(div, p) {
  const n = div.node, axis = div.d === 'row' ? 'w' : 'h';
  const room = div.span - GAP;
  if (room <= 0) return n.r;
  const lo = minSize(n.a, axis), hi = room - minSize(n.b, axis);
  if (hi < lo) return clamp(p / room, 0.15, 0.85);
  return clamp(p, lo, hi) / room;
}
/* where a dragged window would land: next to an edge of the window under the pointer, or in its place (swap).
   Close to the outer edge of the whole screen it lands along that whole edge. */
function dropZone(rect, px, py, stageW, stageH) {
  if (stageW && (px < EDGE || py < EDGE || px > stageW - EDGE || py > stageH - EDGE)) {
    const d = { left: px, right: stageW - px, top: py, bottom: stageH - py };
    return 'root-' + Object.keys(d).reduce((m, k) => d[k] < d[m] ? k : m, 'left');
  }
  const fx = (px - rect.x) / rect.w, fy = (py - rect.y) / rect.h;
  const d = { left: fx, right: 1 - fx, top: fy, bottom: 1 - fy };
  const side = Object.keys(d).reduce((m, k) => d[k] < d[m] ? k : m, 'left');
  return d[side] > 0.3 ? 'center' : side;
}
function zoneRect(rect, zone, stageW, stageH, k2 = 0.5) { // k2: what part of it the new window takes
  if (zone.startsWith('root-')) {
    const side = zone.slice(5), k = 0.3;
    if (side === 'left') return { x: 0, y: 0, w: stageW * k, h: stageH };
    if (side === 'right') return { x: stageW * (1 - k), y: 0, w: stageW * k, h: stageH };
    if (side === 'top') return { x: 0, y: 0, w: stageW, h: stageH * k };
    return { x: 0, y: stageH * (1 - k), w: stageW, h: stageH * k };
  }
  const { x, y, w, h: hh } = rect;
  if (zone === 'left') return { x, y, w: w * k2, h: hh };
  if (zone === 'right') return { x: x + w * (1 - k2), y, w: w * k2, h: hh };
  if (zone === 'top') return { x, y, w, h: hh / 2 };
  if (zone === 'bottom') return { x, y: y + hh / 2, w, h: hh / 2 };
  return { x, y, w, h: hh };
}
/* ---- a floating window at an edge of the stage ----
   Jozz, 24 Dec 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach”. A hand used to Windows carried a game to the left edge that evening and
   waited for half of the screen; the window went away instead. The places are shares, as of every float, so two halves meet in one line at any width of the browser.
   `przed` is the place and the size the window goes back to. It also says that the window lies at an edge, and then its height is a share of what stands above the strip under
   Start (floatPx, 50-shell.js): a window on a half never covers the names of the other windows. Moved from the edges by anything else, it is a float like the rest. */
const MIEJSCA = { lewa: [0, 0, 0.5, 1], prawa: [0.5, 0, 0.5, 1], lg: [0, 0, 0.5, 0.5], pg: [0.5, 0, 0.5, 0.5], ld: [0, 0.5, 0.5, 0.5], pd: [0.5, 0.5, 0.5, 0.5] };
const PRZY = 0.002; // as near as this share is at the edge
const przyKrawedzi = f => !!(f && f.przed) && (f.x < PRZY || f.x + f.w > 1 - PRZY) && (f.y < PRZY || f.y + f.h > 1 - PRZY);
const miaraF = f => ({ x: f.x, y: f.y, w: f.w, h: f.h });
const przedTym = f => (przyKrawedzi(f) ? f.przed : miaraF(f)); // from half to half it remembers the size from before the first one
function naMiejsce(f, m, przed = przedTym(f)) { const [x, y, w, h] = MIEJSCA[m]; Object.assign(f, { x, y, w, h, przed }); }
const stoiNa = (f, m) => MIEJSCA[m].every((v, i) => Math.abs(v - [f.x, f.y, f.w, f.h][i]) < PRZY);
// two works compared and four versions of one lie on exactly these places too, laid there by the code and with nothing to go back to (52b, 52k): beside one he put there himself they are as tall
const przyLinii = f => !f.odSiatki && (przyKrawedzi(f) || Object.keys(MIEJSCA).some(m => stoiNa(f, m))); // odSiatki: let go of the grid and not touched since, it lies where the grid had it, to the pixel (puscSiatke)
function przedCale(f) { // from the store: a place it can go back to, or none
  if (!f || f.przed === undefined) return;
  const p = f.przed, ok = p && typeof p === 'object' && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(p[k]));
  if (ok) f.przed = { x: clamp(p.x, -1, 2), y: clamp(p.y, -1, 2), w: clamp(p.w, 0.08, 1), h: clamp(p.h, 0.08, 1) };
  if (!ok || !przyKrawedzi(f)) delete f.przed;
}
/* ---- the desk under the windows ----
   Jozz, 24 Dec 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach”. Any tab can have a desk under its windows. What lies on it stands in the
   layout, beside the windows: one Ctrl+Z takes back whichever moved last, and both go together to his other devices, into a copy and into a saved layout. The shapes:
     { v: 1, d: { uklad: { v: 1, miejsca, grupy, t }, regula } }  a desk of this tab; `d` is the document the view „Start” keeps in the house (przestrzen/stan.mjs)
     { v: 1, w, h, d? }  the same, when `d` lies in the house as a thing of its own (w: which one, h: what it held); without `d` it is still on its way
     { v: 1, start: 1, st }  the view „Start” itself lies under the windows and goes on living in the house; `st` is what a window with it would keep here
   sama: 1 says that it came by itself, when the last window went, and nothing has been put on it: it goes the same way when a window takes the whole field again. */
const PODLOGA_RZECZY = 400, PODLOGA_ZNAKOW = 30000; // his whole state goes to the house in 60 KB (stan-w-domu.mjs)
const nowaPodloga = x => ({ v: 1, d: { uklad: { v: 1, miejsca: {}, grupy: [], t: 0 }, regula: { v: 1, ramki: false, twarz: 'kafel', styk: false, tylko: {}, tlo: { r: 'okno' } } }, ...x });
const PODLOGA_ZLE = ['__proto__', 'constructor', 'prototype'], PODLOGA_OB = x => !!x && typeof x === 'object' && !Array.isArray(x);
function czystaPodloga(p) {
  const ob = v => (PODLOGA_OB(v) ? v : undefined), l = (v, a, b) => clamp(Math.round(v * 10) / 10, a, b);
  const wpisy = (x, ile, f) => { const o = {}; let n = 0; for (const [k, v] of Object.entries(ob(x) || {})) { if (n >= ile || k.length > 60 || PODLOGA_ZLE.includes(k)) continue; const w = f(v); if (w !== undefined) { o[k] = w; n++; } } return o; };
  if (!ob(p)) return null;
  if (p.start) { const s = ob(p.st) || {}, st = {}; for (const k of ['t', 'krok']) if (Number.isFinite(s[k])) st[k] = k === 't' ? clamp(s[k], 0, 1) : s[k]; if (typeof s.miara === 'string' && s.miara.length < 12) st.miara = s.miara; if (s.styk === false) st.styk = false; return { v: 1, start: 1, st }; }
  const wDomu = /^[0-9a-z]{26}$/.test(typeof p.w === 'string' ? p.w : '') ? { w: p.w, ...(typeof p.h === 'string' && p.h.length <= 60 ? { h: p.h } : {}) } : null; if (!ob(p.d)) return wDomu ? { v: 1, ...wDomu } : null;
  const u = ob(p.d.uklad) || {}, R = ob(p.d.regula) ? { ...p.d.regula } : { ...nowaPodloga().d.regula }, z = v => (v === 'regula' || v === 'agent' ? { z: v } : {});
  const miejsca = wpisy(u.miejsca, PODLOGA_RZECZY, m => (ob(m) && Number.isFinite(m.x) && Number.isFinite(m.y) ? { x: l(m.x, -2e4, 2e4), y: l(m.y, -2e4, 2e4), ...(Number.isFinite(m.w) ? { w: l(m.w, 24, 6000) } : {}), ...(Number.isFinite(m.h) ? { h: l(m.h, 20, 6000) } : {}), ...z(m.z) } : undefined));
  for (const k of Object.keys(R)) if (PODLOGA_ZLE.includes(k)) delete R[k];
  if (R.dodane !== undefined) R.dodane = wpisy(R.dodane, 300, ob);
  if (R.tylko !== undefined) R.tylko = wpisy(R.tylko, PODLOGA_RZECZY, v => (v ? 1 : undefined));
  const grupy = (Array.isArray(u.grupy) ? u.grupy : []).filter(g => ob(g) && g.id != null && Array.isArray(g.czlonkowie)).slice(0, 100), d = { uklad: { v: 1, miejsca, grupy, t: Number.isFinite(u.t) ? clamp(u.t, 0, 1) : 0 }, regula: R };
  for (let k = Object.keys(R.dodane || {}); k.length && JSON.stringify(d).length > PODLOGA_ZNAKOW * 1.5;) { const x = k.pop(); delete R.dodane[x]; delete miejsca[x]; } // more than the page itself ever lets in (54c-podloga.js): somebody else has written it
  return { v: 1, ...wDomu, d, ...(p.sama && !podlogaMaCos({ d }) ? { sama: 1 } : {}) };
}
const podlogaMaCos = p => !!p && (!!p.start || !p.d || ['dodane', 'tylko'].some(k => Object.keys((p.d.regula && p.d.regula[k]) || {}).length > 0));
const bezPustejPodlogi = L => { if (L.tree && L.podloga && L.podloga.sama) delete L.podloga; };
/* One desk changed in two tabs or on two devices: merged thing by thing, so an icon laid here and one laid there both lie on it. The same thing moved on both sides stays as this side has it;
   only a note written on both is worth a copy (clash) */
function scalPodloge(b, o, t) {
  const J = x => JSON.stringify(x ?? null), row = (x, y) => J(x) === J(y);
  if (row(o, t) || row(t, b)) return { p: o, clash: false };
  if (row(o, b)) return { p: t, clash: false };
  if (!o || !t || !o.d || !t.d) return { p: o && (o.d || o.start || !t) ? o : t, clash: !!(o && t && !o.start && !t.start && (o.d || t.d) && o.w !== t.w) };
  const B = (b && b.d) || {}, ob = PODLOGA_OB, z = x => (ob(x) ? x : {}); let clash = false;
  const jedno = (bv, ov, tv) => { if (row(ov, tv) || row(tv, bv)) return ov; if (row(ov, bv) || ov === undefined) return tv; if (tv !== undefined && ov && tv && typeof ov.tekst === 'string' && ov.tekst !== tv.tekst) clash = true; return ov; };
  const mapa = (bm, om, tm) => { const w = {}; for (const k of new Set([...Object.keys(z(om)), ...Object.keys(z(tm))])) { const v = jedno(z(bm)[k], z(om)[k], z(tm)[k]); if (v !== undefined) w[k] = v; } return w; };
  const wszystko = (bx, ox, tx, mapy) => { const w = {}; for (const k of new Set([...Object.keys(z(ox)), ...Object.keys(z(tx))])) { const [bv, ov, tv] = [z(bx)[k], z(ox)[k], z(tx)[k]], v = mapy.includes(k) && (ob(ov) || ob(tv)) && (ov === undefined || ob(ov)) && (tv === undefined || ob(tv)) ? (ov === undefined && !row(bv, undefined) && row(bv, tv) ? undefined : mapa(bv, ov, tv)) : jedno(bv, ov, tv); if (v !== undefined) w[k] = v; } return w; };
  const d = { uklad: wszystko(B.uklad, o.d.uklad, t.d.uklad, ['miejsca']), regula: wszystko(B.regula, o.d.regula, t.d.regula, ['dodane', 'tylko', 'ukryte', 'rodziny', 'nazwy', 'wagi', 'sklad', 'drzewa']) };
  return { p: { v: 1, ...(o.w || t.w ? { w: o.w || t.w } : {}), d }, clash };
}
/* every window of the grid lets go of it and lies exactly where it stood, to the pixel, and under them is a desk */
function puscSiatke(L, W, H, pole = H) { // H: how high the grid stood, pole: the field a float is a share of (over a desk the grid ends above the strip)
  if (!L.tree || !W || !H) return false; const R = layoutRects(L.tree, W, H).wins;
  L.floats = [...leafIds(L.tree).map(id => ({ id, x: R[id].x / W, y: R[id].y / pole, w: R[id].w / W, h: R[id].h / pole, anchor: null, odSiatki: 1 })), ...L.floats];
  L.tree = null; if (L.podloga) delete L.podloga.sama; else L.podloga = nowaPodloga(); return true;
}
/* and back: the windows as they lie → a grid with the same neighbours. A cut goes where it crosses the fewest of them, the share is the place where they part */
function drzewoZMiejsc(l) {
  if (!l.length) return null; if (l.length === 1) return leaf(l[0].id); let naj = null;
  for (const [d, a, s] of [['row', 'x', 'w'], ['col', 'y', 'h']]) {
    const po = l.slice().sort((p, q) => p[a] + p[s] / 2 - q[a] - q[s] / 2), od = Math.min(...l.map(o => o[a])), dl = Math.max(1e-6, Math.max(...l.map(o => o[a] + o[s])) - od);
    for (let i = 1; i < po.length; i++) {
      const A = po.slice(0, i), B = po.slice(i), kA = Math.max(...A.map(o => o[a] + o[s])), pB = Math.min(...B.map(o => o[a])), nach = Math.max(0, kA - pB) / dl, r = clamp((clamp((kA + pB) / 2, od, od + dl) - od) / dl, 0.12, 0.88), zle = nach * 4 + Math.abs(0.5 - i / po.length) * 0.02;
      if (!naj || zle < naj.zle - 1e-9) naj = { zle, d, r, A, B };
    }
  }
  return { t: 's', d: naj.d, r: naj.r, a: drzewoZMiejsc(naj.A), b: drzewoZMiejsc(naj.B) };
}
function zlozWSiatke(L, W, H) {
  const wolne = L.floats.filter(f => !f.przy), R = L.tree ? layoutRects(L.tree, W, H).wins : {}; if (!wolne.length) return false;
  L.tree = drzewoZMiejsc([...Object.entries(R).map(([id, r]) => ({ id, ...r })), ...wolne.map(f => ({ id: f.id, x: clamp(f.x, 0, 0.98) * W, y: clamp(f.y, 0, 0.98) * H, w: f.w * W, h: f.h * H }))]);
  L.floats = L.floats.filter(f => f.przy); if (L.podloga && !podlogaMaCos(L.podloga) && JSON.stringify(L.podloga.d.regula.tlo || 0) === JSON.stringify(nowaPodloga().d.regula.tlo)) delete L.podloga; // nothing of his on it: a grid as before
  return true;
}
/* Where a window opened on a desk stands: the first free place from the left, not on the others and, when there is room, not on what lies there. Nothing that stands is moved for it; when
   there is no room it comes a little smaller, and only then over the rest, never exactly on another one. All in px of the field; zajete: windows, ikony: what lies on the desk */
function wolneMiejsceOkna(chce, pole, zajete = [], ikony = []) {
  const M = 14, K = 24, nach = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), suma = (a, l) => l.reduce((n, b) => n + nach(a, b), 0);
  const rozm = s => ({ w: Math.round(clamp(chce.w * s, Math.min(300, pole.w - 2 * M), pole.w - 2 * M)), h: Math.round(clamp(chce.h * s, Math.min(220, pole.h - 2 * M), pole.h - 2 * M)) });
  const szukaj = (s, przeszkody) => { const { w, h } = rozm(s); for (let x = M; x + w <= pole.w - M + 0.5; x += K) for (let y = M; y + h <= pole.h - M + 0.5; y += K) if (!suma({ x: x - 6, y: y - 6, w: w + 12, h: h + 12 }, przeszkody)) return { x, y, w, h }; return null; };
  for (const s of [1, 0.85, 0.7]) { const r = szukaj(s, [...zajete, ...ikony]); if (r) return r; }
  for (const s of [1, 0.85, 0.7, 0.55]) { const r = szukaj(s, zajete); if (r) return r; }
  const { w, h } = rozm(0.85); let naj = null;
  for (let x = M; x + w <= pole.w - M + 0.5; x += K) for (let y = M; y + h <= pole.h - M + 0.5; y += K) { const na = zajete.some(b => Math.abs(b.x - x) < 28 && Math.abs(b.y - y) < 28) ? pole.w * pole.h : 0, c = suma({ x, y, w, h }, zajete) + na + (x + y) * 40; if (!naj || c < naj.c) naj = { c, x, y }; }
  return naj ? { x: naj.x, y: naj.y, w, h } : { x: M, y: M, w, h };
}
/* ---- structural changes; each returns true when the layout changed ---- */
function moveTiled(L, id, target, zone) {
  if (!hasLeaf(L.tree, id)) return false;
  if (zone.startsWith('root-')) {
    const t = without(L.tree, id);
    if (!t) return false;
    L.tree = wrap(t, zone.slice(5), id, 0.3);
    return true;
  }
  if (id === target || !hasLeaf(L.tree, target)) return false;
  if (zone === 'center') { L.tree = swapLeaves(L.tree, id, target); return true; }
  const t = without(L.tree, id);
  if (!t) return false;
  L.tree = splitAt(t, target, zone, id, 0.5);
  return true;
}
function dockFloat(L, id, target, zone) {
  const fi = L.floats.findIndex(f => f.id === id);
  if (fi < 0) return false;
  const f = L.floats[fi];
  if (zone.startsWith('root-')) { L.floats.splice(fi, 1); L.tree = wrap(L.tree, zone.slice(5), id, 0.3); return true; }
  if (!hasLeaf(L.tree, target)) return false;
  if (zone === 'center') { // the tiled window takes the float's spot above the rest
    L.tree = replaceLeaf(L.tree, target, id);
    L.floats[fi] = { id: target, x: f.x, y: f.y, w: f.w, h: f.h, anchor: null };
  } else {
    L.floats.splice(fi, 1);
    L.tree = splitAt(L.tree, target, zone, id, 0.5);
  }
  return true;
}
/* how many closed windows wait at the edges of one layout; the oldest goes first (Ctrl+Z still has it) */
const CLOSED_MAX = 12;
/* the window's neighbours on the other side of its split: enough to put it back where it was */
function anchorOf(tree, id) {
  let res = null;
  (function go(n) {
    if (!n || n.t === 'w' || res) return;
    if (n.a.t === 'w' && n.a.id === id) { res = { leaves: leafIds(n.b), side: n.d === 'row' ? 'left' : 'top', share: n.r }; return; }
    if (n.b.t === 'w' && n.b.id === id) { res = { leaves: leafIds(n.a), side: n.d === 'row' ? 'right' : 'bottom', share: 1 - n.r }; return; }
    go(n.a); go(n.b);
  })(tree);
  return res;
}
/* The same for a part of the layout, one window or several (the owner, 15 Nov 13:48 and 15 Dec 21:10: a border pushed all
   the way puts what it squeezed to sleep, like the side panels in Blender, and it comes back as it was) */
function nodeOf(tree, ids) {
  let res = null;
  (function go(n) { if (!n || res) return; if (sameSet(leafIds(n), ids)) { res = n; return; } if (n.t === 's') { go(n.a); go(n.b); } })(tree);
  return res;
}
function anchorOfPart(tree, ids) {
  let res = null;
  (function go(n) {
    if (!n || n.t === 'w' || res) return;
    if (sameSet(leafIds(n.a), ids)) { res = { leaves: leafIds(n.b), side: n.d === 'row' ? 'left' : 'top', share: n.r }; return; }
    if (sameSet(leafIds(n.b), ids)) { res = { leaves: leafIds(n.a), side: n.d === 'row' ? 'right' : 'bottom', share: 1 - n.r }; return; }
    go(n.a); go(n.b);
  })(tree);
  return res;
}
/* the part as it stood, with only the windows in `keep` (some of an old part may be gone) */
function prunePart(node, keep) { let t = node; for (const id of leafIds(node)) if (!keep.has(id)) t = without(t, id); return t; }
/* back beside the same neighbours on the same side with the same share; if they are gone, beside the biggest window */
function putPartBack(L, node, a) {
  if (!node) return false;
  const share = clamp((a && a.share) || 0.3, 0.05, 0.95), ids = leafIds(L.tree);
  if (a && a.leaves && a.leaves.length && a.leaves.every(x => ids.includes(x))) {
    const before = L.tree;
    L.tree = wrapNodeWhere(L.tree, n => sameSet(leafIds(n), a.leaves), a.side, node, share);
    if (L.tree !== before) return true;
  }
  const still = (a && a.leaves ? a.leaves.find(x => ids.includes(x)) : null) || biggestLeaf(L.tree);
  L.tree = wrapNodeWhere(L.tree, n => n.t === 'w' && n.id === still, (a && a.side) || 'right', node, share);
  return true;
}
/* where a part (one window or several) stood among the windows now in `tree`: in the layout from before its sleep, cut
   down to the windows still here; else beside its own old neighbours when all are here (else what is known, or null) */
function anchorFor(tree, before, ids, a) {
  const here = leafIds(tree);
  const pr = before ? prunePart(before, new Set([...here, ...ids])) : null;
  const b = pr && pr.t === 's' ? anchorOfPart(pr, leafIds(pr).filter(x => ids.includes(x))) : null;
  if (b && b.leaves.length && b.leaves.every(x => here.includes(x))) return b;
  return a && a.leaves && a.leaves.length && a.leaves.every(x => here.includes(x)) ? a : (b || a || null);
}
/* the layout as it would stand with the windows asleep at its edges back in place, the latest first: what a window going
   to sleep now remembers as „before”, so several asleep come back to the same layout in any order */
function withAsleep(tree, closed) {
  let t = tree;
  const list = Array.isArray(closed) ? closed : [], done = new Set();
  for (const c of [...list].reverse()) {
    if (!c || c.float || done.has(c.grp || c.key)) continue;
    done.add(c.grp || c.key);
    const ids = c.grp ? list.filter(x => x.grp === c.grp).map(x => x.id) : [c.id];
    if (ids.some(x => leafIds(t).includes(x))) continue;
    const node = c.grp ? (c.tree ? prunePart(c.tree, new Set(ids)) : null) : leaf(c.id);
    if (!node) continue;
    const L0 = { tree: t };
    putPartBack(L0, node, anchorFor(t, c.before, ids, c.anchor));
    t = L0.tree;
  }
  return t;
}
/* Back where it stood and as big as it stood, whichever of the sleeping ones comes first (Jozz's recording, 23 Dec: the sliders, 370 px wide beside the car,
   came back over half of the screen, because the car's window slept too). `przed` is the layout from before the sleep with everybody in it, `byly` the
   windows that were still awake when this one went. When all of a split that were awake then are here, it has the share it had; when some are missing, the
   one that comes back takes the room it had and the rest stays with the others; a border between windows that were here all the time stays where he has
   put it since.
   False when he has rearranged the windows meanwhile: then dockBack and putPartBack find a place beside the old neighbours. */
function tenKsztalt(a, b) { return !!a && !!b && a.t === b.t && (a.t === 'w' ? a.id === b.id : a.d === b.d && tenKsztalt(a.a, b.a) && tenKsztalt(a.b, b.b)); }
function wrocNaMiejsce(L, node, przed, byly, W, H) {
  byly = Array.isArray(byly) ? byly : null;
  if (!node || !przed || !W || !H) return false;
  const ids = leafIds(node), tu = leafIds(L.tree), sa = new Set([...tu, ...ids]), wszyscy = leafIds(przed);
  if (ids.some(x => tu.includes(x) || !wszyscy.includes(x)) || !tu.every(x => wszyscy.includes(x))) return false;
  let bez = prunePart(przed, sa); for (const x of ids) bez = without(bez, x);
  if (!tenKsztalt(bez, L.tree)) return false;
  const R0 = { ...layoutRects(przed, W, H).wins, ...(byly && byly.every(x => wszyscy.includes(x)) ? layoutRects(prunePart(przed, new Set(byly)), W, H).wins : {}) }, wsr = n => leafIds(n).filter(x => sa.has(x)), nowe = n => leafIds(n).some(x => ids.includes(x));
  const mialy = (n, os) => { if (n.t === 'w') return sa.has(n.id) ? R0[n.id][os] : 0; const a = mialy(n.a, os), b = mialy(n.b, os); return (n.d === 'row') === (os === 'w') ? a + b + (a && b ? GAP : 0) : Math.max(a, b); };
  const go = (n, cur, w, h) => {
    if (wsr(n).every(x => ids.includes(x))) return node;
    if (!nowe(n)) return cur;
    if (!wsr(n.a).length) return go(n.b, cur, w, h);
    if (!wsr(n.b).length) return go(n.a, cur, w, h);
    const os = n.d === 'row' ? 'w' : 'h', S = Math.max(1, (os === 'w' ? w : h) - GAP), wA = nowe(n.a), strona = wA ? n.a : n.b, inne = wsr(strona).filter(x => !ids.includes(x));
    let r;
    if (inne.length && byly && sameSet(wsr(n).filter(x => !ids.includes(x)), leafIds(n).filter(x => byly.includes(x) && !ids.includes(x)))) r = cur.r;
    else if (leafIds(n).every(x => sa.has(x) || (byly && !byly.includes(x)))) r = n.r;
    else { const m = minSize(inne.length ? strona : node, os), d = Math.max(minSize(wA ? n.b : n.a, os), MINW), p = (S > m + d ? clamp(mialy(strona, os), m, S - d) : S / 2) / S; r = wA ? p : 1 - p; }
    const k = Math.round(S * r), [aw, ah, bw, bh] = os === 'w' ? [k, h, S - k, h] : [w, k, w, S - k], ca = inne.length ? cur.a : cur, cb = inne.length ? cur.b : cur;
    return { t: 's', d: n.d, r: clamp(r, 0.05, 0.95), a: wA ? go(n.a, ca, aw, ah) : ca, b: wA ? cb : go(n.b, cb, bw, bh) };
  };
  L.tree = go(przed, L.tree, W, H);
  return true;
}
function floatOut(L, id, rect) {
  if (!hasLeaf(L.tree, id)) return false;
  const anchor = anchorOf(L.tree, id);
  L.tree = without(L.tree, id); if (!L.tree) L.podloga ||= nowaPodloga({ sama: 1 }); // the last of the grid: under it is a desk
  L.floats.push({ id, x: rect.x, y: rect.y, w: rect.w, h: rect.h, anchor });
  return true;
}
function biggestLeaf(tree) {
  const r = layoutRects(tree, 1600, 900).wins;
  return Object.keys(r).sort((a, b) => r[b].w * r[b].h - r[a].w * r[a].h)[0];
}
function dockBack(L, id) {
  const fi = L.floats.findIndex(f => f.id === id);
  if (fi < 0) return false;
  const f = L.floats[fi], a = f.anchor;
  L.floats.splice(fi, 1);
  const share = clamp((a && a.share) || 0.4, 0.15, 0.85);
  const ids = leafIds(L.tree);
  if (a && a.leaves && a.leaves.length && a.leaves.every(x => ids.includes(x))) {
    const before = L.tree;
    L.tree = wrapWhere(L.tree, n => sameSet(leafIds(n), a.leaves), a.side, id, share);
    if (L.tree !== before) return true;
  }
  const still = a && a.leaves ? a.leaves.find(x => ids.includes(x)) : null;
  L.tree = splitAt(L.tree, still || biggestLeaf(L.tree), (a && a.side) || 'right', id, share);
  return true;
}
/* four versions over the whole field (52k-obok.js): the window they grew out of keeps where it stood (st.wraca) and goes back there when none of them is
   left, whichever way they went. When he moved other windows meanwhile, it goes back to its neighbours, not over their heads */
function wrocZCzworki(L) {
  for (const id of Object.keys(L.wins)) {
    const st = L.wins[id].st, w = st && st.wraca; if (!w || Object.values(L.wins).some(x => x.st && x.st.wariant && x.st.wariant.gr === w.gr)) continue;
    delete st.wraca; if (st.razem === w.gr) { delete st.razem; if (typeof w.razem === 'string' && Object.values(L.wins).some(x => x.st && x.st.razem === w.razem)) st.razem = w.razem; } const i = L.floats.findIndex(f => f.id === id);
    if (i >= 0 && w.plywa && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(w.plywa[k]))) Object.assign(L.floats[i], { x: w.plywa.x, y: w.plywa.y, w: w.plywa.w, h: w.plywa.h });
    else if (i >= 0 && w.drzewo) { if (drzewoCale(w.drzewo) && hasLeaf(w.drzewo, id) && sameSet(leafIds(w.drzewo), [...leafIds(L.tree), id])) { L.floats.splice(i, 1); L.tree = w.drzewo; } else dockBack(L, id); }
    if (w.cale && !L.max) L.max = id;
  }
}
/* The first of the four closed before the others (Neon's hand, 24 Dec: the buttons in the rest did nothing and said nothing). The next one takes its
   place, together with the way back, so „from this one on” and „I take this one” still have where to go. */
const przemianujLisc = (n, a, b) => (!n ? n : n.t === 'w' ? (n.id === a ? { ...n, id: b } : n) : { ...n, a: przemianujLisc(n.a, a, b), b: przemianujLisc(n.b, a, b) });
function dziedziczCzworke(L, id, w) {
  const l = Object.keys(L.wins).filter(x => ((L.wins[x].st || {}).wariant || {}).gr === w.gr); if (!l.length) return;
  const d = L.wins[l[0]].st; delete d.wariant; d.wraca = { ...w, ...(w.drzewo ? { drzewo: przemianujLisc(w.drzewo, id, l[0]) } : {}) };
  for (const x of l.slice(1)) L.wins[x].st.wariant.z = d.zywa;
  wrocZCzworki(L);
}
/* a panel standing at a window (50b-przy-oknie.js) goes with it */
function bezBoku(L, id) {
  for (const b of L.floats.filter(f => f.przy === id)) { L.floats.splice(L.floats.indexOf(b), 1); delete L.wins[b.id]; if (L.focus === b.id) L.focus = null; if (L.max === b.id) L.max = null; }
}
function closeWin(L, id) {
  bezBoku(L, id);
  const fi = L.floats.findIndex(f => f.id === id);
  if (fi >= 0) L.floats.splice(fi, 1);
  else if (!hasLeaf(L.tree, id)) return false;
  else { L.tree = without(L.tree, id); if (!L.tree) L.podloga ||= nowaPodloga({ sama: 1 }); } // the last one uncovers a desk; until 24 Dec an empty window with a list of kinds stood there
  const czworka = L.wins[id].st && L.wins[id].st.wariant, pierwszy = L.wins[id].st && L.wins[id].st.wraca;
  delete L.wins[id];
  if (L.max === id) L.max = null;
  if (L.focus === id) L.focus = null;
  if (czworka) wrocZCzworki(L); else if (pierwszy) dziedziczCzworke(L, id, pierwszy);
  return true;
}
function splitWin(L, id, side, newId, type = 'wybor') {
  if (!hasLeaf(L.tree, id)) return false;
  L.tree = splitAt(L.tree, id, side, newId, 0.5);
  L.wins[newId] = { type, z: 1, pin: null, st: {} };
  return true;
}
/* Where a window of a kind stood when he closed it with the cross. The next one of that kind comes to the same place, as wide as it was (his 24 Dec, 16:30, about „Granie”: he
   closed a game, the list took the whole window and the next game floated over it, „psując całkowicie ustawienia i ergonomie tego całego okna granie”; his recording: 13 seconds
   of putting it back by hand). One place for a kind, the last one; every tool of the house is a kind of its own. The way back is the one the sleeping windows use. */
const SLADOW = 16, sladKlucz = w => (w.type === 'przyrzad' ? 'przyrzad ' + String((w.st && w.st.url) || '') : w.type);
function zostawSlad(L, id) {
  const w = L.wins[id], f = L.floats.find(x => x.id === id);
  if (!w || w.type === 'wybor' || (f ? f.przy : !hasLeaf(L.tree, id) || leafIds(L.tree).length < 2)) return;
  const s = f ? { id, float: { ...miaraF(f), ...(przyKrawedzi(f) ? { przed: f.przed } : {}) } } : { id, anchor: anchorOf(L.tree, id), before: withAsleep(clone(L.tree), L.closed), byly: leafIds(L.tree) }, k = sladKlucz(w), { [k]: _, ...reszta } = L.slady || {};
  L.slady = { ...Object.fromEntries(Object.entries(reszta).slice(1 - SLADOW)), [k]: s };
}
/* true: the new window stands where the last one of its kind stood; false: nobody remembers, or he has rearranged everything since */
function naSlad(L, id, W, H) {
  const s = (L.slady || {})[sladKlucz(L.wins[id])]; if (!s) return false;
  if (s.float) { L.floats.push({ id, ...s.float, anchor: null }); return true; }
  if (wrocNaMiejsce(L, leaf(id), s.before && replaceLeaf(s.before, s.id, id), s.byly, W, H)) return true;
  const a = s.anchor && anchorFor(L.tree, s.before, [s.id], s.anchor), tu = leafIds(L.tree); if (!a || !a.leaves || !a.leaves.length || !a.leaves.every(x => tu.includes(x))) return false;
  L.floats.push({ id, x: 0, y: 0, w: 0.4, h: 0.4, anchor: a }); return dockBack(L, id);
}
/* a tree as it should be: every branch has two sides, every window stands once; a share out of range comes back into it */
function drzewoCale(n) {
  let bad = false;
  (function chk(n) {
    if (!n || typeof n !== 'object') { bad = true; return; }
    if (n.t === 'w') { if (typeof n.id !== 'string') bad = true; return; }
    if (n.t !== 's' || (n.d !== 'row' && n.d !== 'col')) { bad = true; return; }
    n.r = clamp(+n.r || 0.5, 0.05, 0.95); chk(n.a); chk(n.b);
  })(n);
  if (bad) return false; const ids = leafIds(n); return ids.length > 0 && new Set(ids).size === ids.length;
}
/* repair whatever came back from storage; false = unusable */
function validLayout(L, known) {
  if (!L || typeof L !== 'object' || !L.wins || typeof L.wins !== 'object') return false;
  if (L.podloga !== undefined) { const p = czystaPodloga(L.podloga) || (!L.tree && PODLOGA_OB(L.podloga) ? nowaPodloga() : null); if (p) L.podloga = p; else delete L.podloga; } // a broken desk under windows that need one: an empty one, and the windows stay
  if (!L.tree) { if (!L.podloga) return false; L.tree = null; }
  if (L.tree && !drzewoCale(L.tree)) return false; const ids = leafIds(L.tree); bezPustejPodlogi(L);
  L.floats = Array.isArray(L.floats) ? L.floats.filter(f => f && typeof f.id === 'string' && L.wins[f.id] && !ids.includes(f.id)) : [];
  // a panel stands at a window of this layout, one at each, never at another panel; one without its window goes
  const przy = new Set(), wolne = new Set([...ids, ...L.floats.filter(f => !f.przy).map(f => f.id)]);
  L.floats = L.floats.filter(f => { if (!f.przy) return true; if (!wolne.has(f.przy) || przy.has(f.przy)) return false; przy.add(f.przy); f.szer = clamp(+f.szer || 300, 160, 900); return true; });
  // a float may stand past an edge (8 Dec: it goes wherever the hand takes it); the range only keeps garbage out
  for (const f of L.floats) { f.w = clamp(+f.w || 0.4, 0.08, 1); f.h = clamp(+f.h || 0.4, 0.08, 1); f.x = clamp(+f.x || 0, -1, 2); f.y = clamp(+f.y || 0, -1, 2); przedCale(f); if (f.odSiatki !== undefined && f.odSiatki !== 1) delete f.odSiatki; }
  for (const id of [...ids, ...L.floats.map(f => f.id)]) {
    const w = L.wins[id];
    if (!w || typeof w !== 'object') return false;
    /* Every Jaskinia downloaded to one computer shares the same file:// storage, so an older or a public build may open
       layouts written by a newer one. A window type or a pinned project it does not know is kept aside, not erased,
       and comes back in a Jaskinia that knows it. */
    if (w.lost && typeof w.lost === 'object') {
      if (w.lost.type && w.type === 'wybor' && known[w.lost.type]) w.type = w.lost.type;
      if (w.lost.type && w.type !== 'wybor') delete w.lost.type;   // back, or Jozz put something else here
      if (w.lost.pin && !w.pin && R[w.lost.pin]) w.pin = w.lost.pin;
      if (w.lost.pin && w.pin) delete w.lost.pin;                  // back, or Jozz pinned it elsewhere
      if (!w.lost.type && !w.lost.pin) delete w.lost;
    } else delete w.lost;
    if (!known[w.type]) { w.lost = { ...(w.lost && typeof w.lost === 'object' ? w.lost : {}), type: String(w.type) }; w.type = 'wybor'; }
    w.z = clamp(+w.z || 1, 0.5, 2.5);
    w.st = w.st && typeof w.st === 'object' ? w.st : {};
    if (w.pas !== undefined && !Number.isFinite(w.pas)) delete w.pas; // its place on the strip (54b-na-starcie.js)
    if (w.pin && !R[w.pin]) { w.lost = { ...(w.lost && typeof w.lost === 'object' ? w.lost : {}), pin: String(w.pin) }; w.pin = null; }
  }
  for (const k of Object.keys(L.wins)) if (!ids.includes(k) && !L.floats.some(f => f.id === k)) delete L.wins[k];
  if (L.max && !L.wins[L.max]) L.max = null;
  L.lens = !!(L.lens && L.max);
  if (L.focus && !L.wins[L.focus]) L.focus = null;
  L.stats = L.stats && typeof L.stats === 'object' ? L.stats : {};
  // closed windows waiting at the edge with their way back (the owner, 15 Nov 13:48); one of a kind this build does not know stays out
  L.closed = Array.isArray(L.closed) ? L.closed.filter(c => c && typeof c.key === 'string' && typeof c.id === 'string' && c.win && typeof c.win === 'object' && known[c.win.type]
    && ['left', 'right', 'top', 'bottom'].includes(c.side) && Number.isFinite(c.pos)) : [];
  // what a sleep remembers of the layout (the part's shape, the layout before) must be a layout, or it is dropped and the
  // window comes back as one, beside its neighbours
  for (const c of L.closed) {
    if (c.tree !== undefined && !treeOk(c.tree)) { delete c.tree; delete c.grp; }
    if (c.before !== undefined && !treeOk(c.before)) delete c.before;
    if (c.grp !== undefined && (typeof c.grp !== 'string' || !c.tree)) delete c.grp;
    przedCale(c.float);
  }
  trimClosed(L);
  const slad = s => s && typeof s === 'object' && typeof s.id === 'string' && (s.float ? (przedCale(s.float), ['x', 'y', 'w', 'h'].every(k => Number.isFinite(s.float[k]))) : treeOk(s.before) && Array.isArray(s.byly) && s.byly.every(x => typeof x === 'string'));
  if (L.slady !== undefined) { L.slady = Object.fromEntries(Object.entries(L.slady && typeof L.slady === 'object' ? L.slady : {}).filter(([, s]) => slad(s)).slice(-SLADOW)); if (!Object.keys(L.slady).length) delete L.slady; }
  return true;
}
function treeOk(n, depth = 0) {
  if (!n || typeof n !== 'object' || depth > 40) return false;
  if (n.t === 'w') return typeof n.id === 'string';
  return n.t === 's' && (n.d === 'row' || n.d === 'col') && Number.isFinite(n.r) && treeOk(n.a, depth + 1) && treeOk(n.b, depth + 1);
}
/* at most CLOSED_MAX asleep, the oldest go first, and a part asleep as one goes as one (a second line, 16 Dec: the limit
   cut a part in half) */
function trimClosed(L) {
  while (L.closed.length > CLOSED_MAX) {
    const c = L.closed[0];
    L.closed = c.grp ? L.closed.filter(x => x.grp !== c.grp) : L.closed.slice(1);
  }
}
