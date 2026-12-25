/* ---------- the wall of projects, second life ----------
   A big canvas. Every project is a card at a place Jozz chose; frames and notes are his own structure.
   Places are world coordinates and never move by themselves: no relaxing, no reshuffling, ever.
   The view (camera) pans and zooms over the world; a card shows more when it is bigger on screen
   (semantic zoom: its size on the wall and the zoom of the view both count, nobody gets pushed away).
   Separate gestures, never glued together:
     drag a card                  move it (on touch: hold a moment first; a quick drag pans)
     wheel button drag            pan the view          wheel / pinch / + − 0     zoom, fit
     drag empty space (mouse)     pick several cards    (on touch a drag on empty space pans, as before)
     any side or corner of the    resize it: the cursor shows it, nothing is drawn on the card (8 XII 2026, Jozz:
       selected item                „najezdzam na bok sciany, wtedy zmienia mi się wygląd kursora i wiem ze mogę przesuwać”)
     Shift + drag empty           add to the picked     double-click empty        a new note
     double-click a card          its project card over 90% of the screen, the wall dimmed around (16 Nov); Esc back
   Arranging happens only on request (Ułóż…), and every change is one step of undo.
   Blown up („Nadmuchaj”, 30c-pole.js) the same cards, notes and frames fill the window; there the hand pulls the borders between them and puts one beside another. */
const WALL_DRV = [['a28', 'aktywność 28 dni'], ['a90', 'aktywność 90 dni'], ['c', 'wszystkie commity'], ['br', 'liczba gałęzi'], ['eq', 'równo']];
const WALLS = new Map();     // window id -> live wall (for the header buttons)
// a choice made with the keyboard in a wall's T panel: the wall is drawn anew by the change, and the keyboard finds the same
// choice in the new panel (second line Muse, 16 Dec: it fell to the page)
const WALL_T_FOKUS = new Map();
const WALL_PICK = new Map(); // window id -> picked item keys ('c:repo', 'n:id', 'f:id'), kept across redraws
const WZMIN = 0.12, WZMAX = 4, WGAP = 18;
/* in a narrow window the wall does not open smaller than this: below it the names fall under some 11 px (a blind hand at 760 px, 24 Dec: 38%, nothing to read) */
const WCZYTA = 0.55, WASKA = 900;
const TONES = ['zolty', 'mieta', 'roz', 'niebo', 'papier'];
const TONE_NAMES = { zolty: 'żółta', mieta: 'miętowa', roz: 'różowa', niebo: 'niebieska', papier: 'papierowa' };

function wallMeasure(r, drv) {
  const p = STAT.byName[r.name];
  if (!p) return 0;
  if (drv === 'a28') return sum(p.v.slice(0, 28));
  if (drv === 'a90') return sum(p.v.slice(0, 90));
  if (drv === 'c') return r.commits || 0;
  if (drv === 'br') return r.branches.length;
  return 1;
}
function wallVmax(drv) { return Math.max(1, ...REPOS.map(r => wallMeasure(r, drv))); }
/* the size a card gets from the measure; a size set by hand wins */
function wallSizeOf(st, r, vmax) {
  const c0 = st.cards[r.name];
  if (c0 && c0.w && c0.h) return { w: c0.w, h: c0.h, hand: true };
  if (st.size === 'eq') return { w: 176, h: 116 };
  const m = wallMeasure(r, st.size);
  if (!m) return { w: 118, h: 98 };
  const w = Math.round(150 + 210 * Math.sqrt(m / vmax));
  return { w, h: Math.round(w * 0.62) };
}
/* level of detail from the size ON SCREEN */
/* a narrow card stays a named badge as long as it has room for a name (02_PC 03:52: a strip-shaped ReflexBrain became a nameless dot) */
const wallLod = (sw, sh) => (sw < 36 && sh < 36) || sw < 16 || sh < 16 ? 'D' : sw < 150 || sh < 92 ? 'S' : sw < 240 || sh < 150 ? 'M' : sw < 340 || sh < 222 ? 'L' : sw < 520 || sh < 340 ? 'XL' : 'XXL';
const LOD_NAME = { D: 'kropka', S: 'znaczek', M: 'karta', L: 'karta ze stanem', XL: 'pełna karta', XXL: 'karta projektu' };

/* ---- arranging (only when asked) ---- */
function shelfPack(items, maxW, gap) {
  let x = 0, y = 0, rowH = 0, W = 0;
  for (const it of items) {
    if (x > 0 && x + it.w > maxW) { y += rowH + gap; x = 0; rowH = 0; }
    it.px = x; it.py = y; x += it.w + gap; rowH = Math.max(rowH, it.h); W = Math.max(W, x - gap);
  }
  return { w: W, h: y + rowH };
}
/* rows of items whose width is chosen so the whole fills a view of the given shape as well as it can */
function bestShelf(items, gap, aspect) {
  const maxW = Math.max(...items.map(b => b.w)), total = items.reduce((a, b) => a + b.w + gap, 0) - gap;
  let best = null;
  for (let i = 0; i <= 32; i++) {
    const w = maxW + (total - maxW) * i / 32, box = shelfPack(items, w, gap);
    const score = Math.min(aspect / box.w, 1 / box.h); // how big it would be on screen
    if (!best || score > best.score * 1.0001) best = { w, score };
  }
  return { ...shelfPack(items, best.w, gap), score: best.score };
}
function arrangeGroups(groups, sizeOf, { aspect = 1.7, frames = true, sort = true } = {}) {
  const PAD = frames ? 22 : 0, LAB = frames ? 36 : 0, FG = frames ? 54 : WGAP;
  aspect = clamp(aspect || 1.6, 0.4, 2.8);
  // try a few shapes for the family blocks; keep the arrangement that shows everything largest
  let best = null;
  for (const inner of frames ? [0.7, 1, 1.35, 1.8, 2.4] : [aspect]) {
    const blocks = groups.filter(g => g.repos.length).map(g => {
      const its = g.repos.map(n => ({ n, ...sizeOf(n) }));
      if (sort) its.sort((a, b) => b.h - a.h || b.w - a.w);
      const area = its.reduce((a, i) => a + (i.w + WGAP) * (i.h + WGAP), 0);
      const box = shelfPack(its, Math.max(Math.max(...its.map(i => i.w)), Math.sqrt(area * inner)), WGAP), pad = g.luz ? 0 : PAD, lab = g.luz ? 0 : LAB;
      return { g, its, pad, lab, w: box.w + pad * 2, h: box.h + pad * 2 + lab, pos: its.map(i => [i.px, i.py]) };
    });
    if (sort) blocks.sort((a, b) => b.h - a.h);
    const res = frames || blocks.length > 1 ? bestShelf(blocks, FG, aspect) : { score: 1 };
    if (!best || res.score > best.score) best = { blocks, score: res.score, pos: blocks.map(b => [b.px || 0, b.py || 0]) };
  }
  const blocks = best.blocks;
  blocks.forEach((b, i) => { [b.px, b.py] = best.pos[i]; b.its.forEach((it, j) => { [it.px, it.py] = b.pos[j]; }); });
  const cards = {}, out = [];
  for (const b of blocks) {
    if (frames && !b.g.luz) out.push({ id: 'f' + uid(), x: b.px, y: b.py, w: b.w, h: b.h, label: b.g.label, tone: b.g.tone || '', auto: b.g.kind });
    for (const it of b.its) cards[it.n] = { x: b.px + b.pad + it.px + it.w / 2, y: b.py + b.pad + b.lab + it.py + it.h / 2 };
  }
  return { cards, frames: out };
}
function wallArrange(st, kind, aspect = 1.6) {
  const vmax = wallVmax(st.size), sizeOf = n => wallSizeOf(st, R[n], vmax);
  if (kind === 'zycie') {
    const groups = LIFE_ORDER.map(l => ({ key: l, kind: 'zycie', label: LIFE[l]?.label || l, repos: REPOS.filter(r => r.life === l).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0)).map(r => r.name) }));
    return arrangeGroups(groups, sizeOf, { sort: false, aspect });
  }
  if (kind === 'swiezosc') {
    return arrangeGroups([{ key: 'all', label: '', repos: FRESH.map(r => r.name) }], sizeOf, { frames: false, sort: false, aspect });
  }
  const groups = B.blokiMapy(D.families).map(f => ({ key: f.id, kind: 'rodziny', label: f.name, luz: f.luz, repos: f.repos.filter(n => R[n]).sort((a, b) => (R[b].last_ts || 0) - (R[a].last_ts || 0)) })); // who has no family stands alone, without a frame round strangers
  return arrangeGroups(groups, sizeOf, { aspect });
}
/* put an arrangement into the wall: cards move, hand sizes stay, frames made by an earlier arrangement are replaced, Jozz's own stay */
function wallApplyArrangement(st, lay) {
  for (const [n, p] of Object.entries(lay.cards)) { const c0 = st.cards[n] || (st.cards[n] = {}); c0.x = p.x; c0.y = p.y; delete c0.nowe; }
  st.frames = arr(st.frames).filter(f => !f.auto).concat(lay.frames);
}
function wallBBox(st, vmax) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y, w, hh) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + w); y1 = Math.max(y1, y + hh); };
  for (const r of REPOS) { const c0 = st.cards[r.name]; if (c0 && Number.isFinite(c0.x)) { const sz = wallSizeOf(st, r, vmax); add(c0.x - sz.w / 2, c0.y - sz.h / 2, sz.w, sz.h); } }
  for (const n of arr(st.notes)) add(n.x, n.y, n.w, n.h);
  if (st.showFrames !== false) for (const f of arr(st.frames)) add(f.x, f.y, f.w, f.h);
  return x0 === Infinity ? { x: 0, y: 0, w: 800, h: 500 } : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/* the first wall, the first version's wall, and projects that appeared since: placed once, then they are Jozz's.
   The very first arrangement waits until the window's shape is known (a phone gets a tall wall, a desk a wide one). */
const wallFresh = st => st.v !== 2 || !st.cards || typeof st.cards !== 'object';
function wallPrepare(st, aspect = 1.6) {
  let changed = false;
  if (wallFresh(st)) {
    const old = { pins: obj(st.pins), hand: obj(st.hand), drv: st.drv, links: st.links }, zostaje = { ...(st.druga ? { druga: st.druga } : {}), ...(st.nad ? { nad: st.nad } : {}) }; // the map this window was a moment ago, with his plan in it, waits under a first Wall too
    for (const k of Object.keys(st)) delete st[k];
    Object.assign(st, zostaje, { v: 2, size: WALL_DRV.some(d => d[0] === old.drv) ? old.drv : 'a28', links: !!old.links, showFrames: true, mini: true, cards: {}, notes: [], frames: [] });
    for (const [n, hs] of Object.entries(old.hand)) if (R[n] && hs && hs.w > 20 && hs.h > 20) st.cards[n] = { w: Math.round(hs.w), h: Math.round(hs.h) };
    const lay = wallArrange(st, 'rodziny', aspect);
    wallApplyArrangement(st, lay);
    const pins = Object.entries(old.pins).filter(([n, p]) => R[n] && p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (pins.length) { const bb = wallBBox(st, wallVmax(st.size)); for (const [n, p] of pins) Object.assign(st.cards[n], { x: bb.x + p.x * bb.w, y: bb.y + p.y * bb.h }); }
    changed = true;
  }
  if (!WALL_DRV.some(d => d[0] === st.size)) st.size = 'a28';
  st.notes = arr(st.notes).filter(n => n && n.id && [n.x, n.y, n.w, n.h].every(Number.isFinite));
  st.frames = arr(st.frames).filter(f => f && f.id && [f.x, f.y, f.w, f.h].every(Number.isFinite));
  for (const n of st.notes) if (!store.notes[n.id]) store.notes[n.id] = { text: '', upd: Date.now(), gone: true };
  const missing = REPOS.filter(r => !st.cards[r.name] || !Number.isFinite(st.cards[r.name].x) || !Number.isFinite(st.cards[r.name].y));
  if (missing.length) {
    const vmax = wallVmax(st.size), bb = wallBBox(st, vmax);
    let y = bb.y, x = bb.x + bb.w + 80, colW = 0;
    for (const r of missing) {
      const sz = wallSizeOf(st, r, vmax);
      if (y + sz.h > bb.y + Math.max(bb.h, 400)) { y = bb.y; x += colW + WGAP; colW = 0; }
      st.cards[r.name] = { ...(st.cards[r.name] || {}), x: x + sz.w / 2, y: y + sz.h / 2, nowe: true };
      y += sz.h + WGAP; colW = Math.max(colW, sz.w);
    }
    changed = true;
  }
  return changed;
}
/* push overlapping cards apart, only as much as needed (asked for, never automatic) */
/* after arranging, no card may stay under a note (02_PC 03:51: ReflexBrain vanished under "Test notatka").
   Notes that cover a card move to a column right of everything else, in their order from the top. */
function wallNotesAside(st) {
  const vmax = wallVmax(st.size);
  const cards = REPOS.filter(r => st.cards[r.name] && Number.isFinite(st.cards[r.name].x)).map(r => { const sz = wallSizeOf(st, r, vmax), c0 = st.cards[r.name]; return { x: c0.x - sz.w / 2, y: c0.y - sz.h / 2, w: sz.w, h: sz.h }; });
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const notes = arr(st.notes), covering = notes.filter(n => cards.some(c => hit(n, c)));
  if (!covering.length) return 0;
  let x1 = -Infinity, y0 = Infinity;
  for (const c of cards) { x1 = Math.max(x1, c.x + c.w); y0 = Math.min(y0, c.y); }
  if (st.showFrames !== false) for (const f of arr(st.frames)) { x1 = Math.max(x1, f.x + f.w); y0 = Math.min(y0, f.y); }
  for (const n of notes) if (!covering.includes(n)) x1 = Math.max(x1, n.x + n.w);
  let y = y0;
  for (const n of covering.sort((a, b) => a.y - b.y || a.x - b.x)) { n.x = Math.round(x1 + 60); n.y = Math.round(y); y += n.h + 18; }
  return covering.length;
}
/* "Rozsuń": only as much as needed. Cards and notes both move; frames stay (they are Jozz's structure). */
function wallSeparate(st) {
  const vmax = wallVmax(st.size);
  const its = REPOS.map(r => { const c0 = st.cards[r.name], sz = wallSizeOf(st, r, vmax); return { n: r.name, x: c0.x, y: c0.y, w: sz.w, h: sz.h }; })
    .concat(arr(st.notes).map(n => ({ note: n, x: n.x + n.w / 2, y: n.y + n.h / 2, w: n.w, h: n.h })));
  let moved = 0;
  for (let k = 0; k < 400; k++) {
    let any = false;
    for (let i = 0; i < its.length; i++) for (let j = i + 1; j < its.length; j++) {
      const a = its[i], b = its[j];
      const ox = (a.w + b.w) / 2 + 12 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + 12 - Math.abs(a.y - b.y);
      if (ox <= 0 || oy <= 0) continue;
      any = true;
      if (ox / (a.w + b.w) < oy / (a.h + b.h)) { const s0 = a.x < b.x ? -1 : a.x > b.x ? 1 : (i % 2 ? 1 : -1); a.x += s0 * ox / 2; b.x -= s0 * ox / 2; }
      else { const s0 = a.y < b.y ? -1 : a.y > b.y ? 1 : 1; a.y += s0 * oy / 2; b.y -= s0 * oy / 2; }
    }
    if (!any) break;
  }
  for (const it of its) {
    if (it.note) { const nx = Math.round(it.x - it.w / 2), ny = Math.round(it.y - it.h / 2); if (Math.abs(it.note.x - nx) > 0.5 || Math.abs(it.note.y - ny) > 0.5) { it.note.x = nx; it.note.y = ny; moved++; } continue; }
    const c0 = st.cards[it.n]; if (Math.abs(c0.x - it.x) > 0.5 || Math.abs(c0.y - it.y) > 0.5) { c0.x = Math.round(it.x); c0.y = Math.round(it.y); moved++; }
  }
  return moved;
}

/* ---- what a card shows is his to compose (O9) ----
   His words, 16 Nov 02:51: „Level of details i co i jak jest pokazywane, komponowane i kontrolowanie na to, wpływanie, edycja
   i kompozycja, od tego też będę miał szerokie wymagania”; of the try that day (17:39): „to jest bardzo ważne (…) nieszbyt
   intuicyjne, nie ergonomiczne (…) będę potrzebował tego, ale na pewno w dużo lepszej bardziej rpzemyslanej formie”.
   Every part of a card is: always, when it fits (the card's real size decides, as before), or never. It is set where it
   is seen: a right click on that part of any card; and as a list under the wall's view menu. One rule for the whole wall
   (st.sklad), saved and undone with the wall. The name is never hidden. */
const SKLAD = [
  ['znak', 'znak projektu'], ['wiek', 'życie i wiek'], ['stan', 'co to jest'], ['wykres', 'wykres aktywności'],
  ['obraz', 'obraz gry'], ['dalej', 'następny krok'], ['liczby', 'liczby: commity, gałęzie, PR'], ['zagraj', '„Zagraj”'], ['ustalenia', 'ustalenia do decyzji'],
];
const SKLAD_STAN = [['zawsze', 'zawsze'], ['miesci', 'gdy się zmieści'], ['nigdy', 'nigdy']];
// a value from an old or broken state counts as „when it fits” (second line Muse, 16 Dec: a broken rule broke the View menu)
const skl = (sk, k) => { const v = sk && sk[k]; return v === 'zawsze' || v === 'nigdy' ? v : 'miesci'; };
// which part of a card the hand points at (a right click on it sets that part's rule)
function skladPod(target) {
  const m = [['.wc-sp, .wc-in svg', 'wykres'], ['.wc-nums', 'liczby'], ['.wc-play', 'zagraj'], ['.wc-kadr', 'obraz'], ['.wc-st', 'stan'], ['.wc-next', 'dalej'],
    ['.wc-att', 'ustalenia'], ['.wc-meta', 'wiek'], ['.wc-badge, .wc-head > canvas, .wc-head > .sig, .wc-head > svg', 'znak']];
  for (const [sel, k] of m) if (target.closest(sel)) return k;
  return null;
}
function skladMenu(sk, k, ustaw, lista = SKLAD, head = 'Na kartach tej ściany: {0}') {
  const name = t(lista.find(x => x[0] === k)?.[1] || k);
  return [{ head: t(head, name) }, ...SKLAD_STAN.map(([v, label]) => ({ label: t(label), checked: skl(sk, k) === v, act: () => ustaw(k, v) }))];
}
// the rows of the panel: a part and its three choices. The wall and Start say it the same way, each with its own parts
const skladZnak = v => h('i', { class: 'skl skl-' + v, 'aria-hidden': 'true' });
const skladRzedy = (lista, sk, ustaw, przed = () => {}) => [
  h('p', { class: 'wt-leg' }, SKLAD_STAN.map(([v, label]) => h('span', null, skladZnak(v), t(label)))),
  h('div', { class: 'wt-tab' }, lista.map(([k, name]) => h('div', { class: 'wt-row wt-raz' }, h('span', { class: 'wt-l', text: t(name) }),
    h('div', { class: 'wt-seg', role: 'radiogroup', 'aria-label': t(name) }, SKLAD_STAN.map(([v, label]) => h('button', { type: 'button', role: 'radio', 'data-f': k + ':' + v, title: t(name) + ': ' + t(label), 'aria-label': t(label),
      'aria-checked': String(skl(sk, k) === v), class: skl(sk, k) === v ? 'on' : '', onclick: e => { przed(e); ustaw(k, v); } }, skladZnak(v)))))))];

/* ---- one card, drawn for its size on screen ---- */
const wcZdanie = r => B.zdanieO(r) || (/\b[0-9a-f]{12,}\b/.test(r.state?.status || '') ? '' : r.state?.status) || B.bezZnacznikow(r.readme?.lead); // a note that quotes a commit's number says nothing on a card
function wallFindings(r) { return B.doDecyzji(r); }
/* the red bubble: findings waiting for a decision; it sits on the card's corner, outside the card, so it never hides the name */
function wallAtt(r, lod, sk) {
  const fs = wallFindings(r);
  return fs.length && lod !== 'D' && skl(sk, 'ustalenia') !== 'nigdy' ? h('span', { class: 'wc-att' + (fs.some(f => f.sev === 'high') ? ' high' : ''), 'data-tip': t('{0} do decyzji', tn(fs.length, 'ustalenie', 'ustalenia', 'ustaleń')), text: fs.length }) : null;
}
/* The name of a card, measured and not guessed from the number of its letters: the guess cut 15 of 39 names on a phone and 8 of 46 on a laptop (24 Dec 2026).
   Set in the title face, as on the map, on Start and on the larger cards (the small ones had the text face), because it can be narrow: a name narrows before it is
   cut, and may break after a hyphen or where a joined second word begins („Reflex | Brain”). Lines never break inside a word; when the whole name goes nowhere, its
   first words stand with an ellipsis („Coopege: Powrót…”, not „Coope… Powr…”), as on the map and on Start.
   A card keeps its drawing over a range of sizes, so the name is fitted again as the size moves (wcNastroj): a drawing made at the wide end of the range cut it
   at the narrow one */
const wcMiary = new Map(), wcImiona = new Map();
let wcPlotno = null, wcKrojD = null, wcKrojStary = '', wcWer = 0;
function wcKroj() { // read once in a pass: read between writes it would make the browser work the styles out again for every card
  if (wcKrojD === null) {
    wcKrojD = getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim() || 'sans-serif'; queueMicrotask(() => { wcKrojD = null; });
    if (wcKrojD !== wcKrojStary) { wcKrojStary = wcKrojD; wcWer++; wcMiary.clear(); wcImiona.clear(); }
  }
  return wcKrojD;
}
/* The title face comes after the first drawing when the page opens on the wall: at that moment nothing was loading yet, so „ready” had long been said, the names were
   measured in the face that stood in for it, and after every reload seven of fifty lost their ends („Ciało i ru…”, „MinecraftL…”; a blind hand, 24 Dec) */
const wcPoKrojach = () => { wcMiary.clear(); wcImiona.clear(); wcWer++; for (const w of WALLS.values()) w.paint(); };
document.fonts?.ready?.then(wcPoKrojach); document.fonts?.addEventListener?.('loadingdone', wcPoKrojach);
// The width at this very size, not of a large one scaled down: a screen that sets letters on whole pixels makes a small name up to two per cent wider, and there the
// last letter went (GitHub's machine, 24 Dec: „MiniFeniks”, „planet-matter-lab”; Windows at 100% may do the same)
function wcSzer(tekst, st, fs) {
  const k = st + '|' + fs + '|' + tekst; let w = wcMiary.get(k);
  if (w === undefined) {
    wcPlotno ||= document.createElement('canvas').getContext('2d');
    wcPlotno.font = `760 ${fs}px ${wcKroj()}`; wcPlotno.fontStretch = st === 87.5 ? 'semi-condensed' : st === 75 ? 'condensed' : st === 62.5 ? 'extra-condensed' : 'normal';
    w = wcPlotno.measureText(tekst).width; if (wcMiary.size > 12000) wcMiary.clear(); wcMiary.set(k, w);
  }
  return w;
}
function wcCala(slowa, W, H, fs0 = 12, ile = 3) { // { linie, fs, st } or null: these words do not go in W × H in so many lines
  const zrosle = slowa.length === 1 ? slowa[0].split(/(?<=-)|(?<=\p{Ll})(?=\p{Lu})/u) : [];
  const zawin = (cz, sep, fs, st) => {
    const L = []; for (const c of cz) { const o = L[L.length - 1], x = o + sep + c; if (o !== undefined && wcSzer(x, st, fs) <= W) L[L.length - 1] = x; else L.push(c); }
    return L.length <= ile && L.length * fs * 1.2 <= H && L.every(x => wcSzer(x, st, fs) <= W) ? L : null;
  };
  let naj = null;
  for (const st of [100, 87.5, 75, 62.5]) for (const [cz, sep] of [[slowa, ' '], ...(zrosle.length > 1 ? [[zrosle, '']] : [])]) for (let fs = fs0; fs >= 9; fs -= 0.5) {
    const linie = zawin(cz, sep, fs, st); if (!linie) continue;
    const wynik = fs * (0.78 + 0.22 * (st - 62.5) / 37.5) - (cz === slowa ? [0, 0.5, 2.5][linie.length - 1] : (linie.length - 1) * 3.5); if (!naj || wynik > naj.wynik) naj = { linie, fs, st, wynik }; break;
  }
  return naj;
}
// one line: narrower first, then smaller (never below min); null: it does not go in. At full width the style sets 104% (.wc-name), so a long name is up to 4% wider than measured (24 Dec: „planet-matter-l…”)
function wcRzad(nazwa, W, fs, min) {
  const st = [100, 87.5, 75, 62.5].find(x => wcSzer(nazwa, x, fs) * (x === 100 ? 1.04 : 1) <= W); if (st) return { linie: [nazwa], fs, st };
  let f = Math.floor(W / wcSzer(nazwa, 62.5, 100) * 400) / 4; while (f >= min && wcSzer(nazwa, 62.5, f) > W) f -= 0.25; return f >= min ? { linie: [nazwa], fs: f, st: 62.5 } : null;
}
const wcSzeroka = (sw, sh) => sw / sh > 2.1 && sh < 100; // lying flat a card has its parts in a row; where a sentence goes in under the name they stand one under another
const WC_ZAWSZE = ['wiek', 'stan', 'dalej', 'liczby', 'wykres', 'zagraj'];
/* The name of a card at this size. S: under its sign, or upright on a tall strip (pion), like a narrow parcel on the map; larger: beside its sign, in one line and
   in two when one is not enough („Voxel Aeronautics Workshop”) */
function wcImie(nazwa, lod, sw, sh, sk) {
  if (lod === 'D' || lod === 'XXL') return null;
  const w = Math.floor(sw / 2) * 2, h0 = Math.floor(sh / 2) * 2, ex = WC_ZAWSZE.filter(x => skl(sk, x) === 'zawsze').length, znak = skl(sk, 'znak') !== 'nigdy', k = `${nazwa}|${lod}|${w}|${h0}|${ex}|${znak}`;
  wcKroj(); let n = wcImiona.get(k); if (n) return n;
  const s = nazwa.split(/\s+/).filter(Boolean), zPoczatku = (W, H, fs0, ile) => { // the whole name, else its longest beginning, else its first word with the ellipsis of the style
    let x = wcCala(s, W, H, fs0, ile); for (let i = s.length - 1; !x && i > 0; i--) x = wcCala([...s.slice(0, i - 1), s[i - 1].replace(/[\s:;,.(–-]+$/, '') + '…'], W, H, fs0, ile);
    return x || { linie: [s[0] || nazwa], fs: 9, st: 62.5 };
  };
  if (lod !== 'S') { const W = (w - 29) * (wcSzeroka(sw, sh) ? 0.58 : 1) - (znak ? (lod === 'XL' ? 55 : 41) : 0) - 7; n = wcRzad(nazwa, W, lod === 'XL' ? 19 : 15, 11.5) || { ...zPoczatku(W, 34, 14, 2) }; }
  else if (w < 58 && h0 > w * 1.5) n = { ...(wcRzad(nazwa, h0 - 13, 11.5, 9) || { linie: [nazwa], fs: 9, st: 62.5 }), pion: 1 };
  else { // a name that goes in only without the margins takes them, before it would lose its end („Minecraft | Like” on a phone, 24 Dec: two pixels short)
    const H = h0 - 9 - ex * 15, cala = wcCala(s, w - 18.6, H, 12, 3), bezMarg = cala ? null : wcCala(s, w - 11.6, H, 12, 3);
    n = cala || (bezMarg ? { ...bezMarg, ciasna: 1 } : zPoczatku(w - 18.6, H, 12, 3));
  }
  n.kod = `${n.fs}|${n.st}|${n.linie.join('/')}`; if (wcImiona.size > 2000) wcImiona.clear(); wcImiona.set(k, n); return n;
}
function wcNastroj(e, im) { // e: what the wall keeps of a card; written only when something changes, because each writing costs a frame of a zoom
  if (!im || e.imie === im.kod) return;
  const n = e.el.querySelector('.wc-sname, .wc-name'); if (!n || n.children.length !== (im.pion ? 0 : im.linie.length)) return; // an older drawing waiting for its turn
  e.imie = im.kod; n.style.fontSize = im.fs + 'px'; n.style.fontStretch = im.st === 100 ? '' : im.st + '%';
  if (!im.pion) im.linie.forEach((x, i) => { if (n.children[i].textContent !== x) n.children[i].textContent = x; });
}
// how long ago, in whole pieces: where „3 min temu” has no room „3 min” stands, not „3 min t…”
const wcWiek = r => B.wiekKawalki(r.last_ts ? ago(r.last_ts) : t('bez commitów')).map(x => h('span', { text: x }));
function wallCardInner(r, lod, sw, sh, sk, im) {
  const att = null;
  if (lod === 'D') return [h('i', { class: 'wc-dot' })];
  /* close up the card becomes the project's whole card, the same as the Karta window and the N panel (sto-procent O4,
     „z bliska więcej treści, nie większa karta”; before this the largest level only grew): what does not fit is cut,
     a double click opens it whole */
  if (lod === 'XXL' && B.repoView) return [h('div', { class: 'wc-in xxl' }, B.repoView(r)), null];
  const ma = k => skl(sk, k) !== 'nigdy', zaw = k => skl(sk, k) === 'zawsze';
  if (lod === 'S') {
    if (im.pion) return [h('div', { class: 'wc-sname vert', text: r.short }), att];
    const nameH = Math.round(im.fs * 1.2 * im.linie.length);
    // „always” holds on a small card too (a blind hand, 16 Dec: „życie i wiek: zawsze” added nothing to small cards): every
    // such part gets one short line under the name, and the sign gives up its room first
    const ex = [];
    if (zaw('wiek')) ex.push(h('span', { class: 'wc-sx-l wc-meta' }, B.lifeBadge(r.life), wcWiek(r)));
    const q = zaw('stan') ? wcZdanie(r) : '';
    if (q) ex.push(h('span', { class: 'wc-sx-l wc-st', title: q, text: q }));
    if (zaw('dalej') && r.state?.next?.length) ex.push(h('span', { class: 'wc-sx-l wc-next', title: r.state.next[0].t, text: '→ ' + r.state.next[0].t }));
    if (zaw('liczby')) ex.push(h('span', { class: 'wc-sx-l wc-nums', text: `${fmt(r.commits)} · ${r.branches.length} · ${r.api === false ? '? PR' : tn(r.prs.open, 'otwarty PR', 'otwarte PR', 'otwartych PR')}` }));
    if (zaw('wykres')) { const p0 = STAT.byName[r.name]; ex.push(sparkSvg(p0 ? p0.v.slice(0, 28).reverse() : [], 'wc-sp wc-sx-sp')); }
    if (zaw('zagraj') && r.pages && r.life !== 'zakończone') ex.push(B.playA(r, { class: 'wc-play wc-sx-play' }, B.playIcon(), t('Zagraj')));
    const sg = Math.round(Math.min(sw - 24, sh - nameH - 20 - (ex.length ? 9 : 0) - ex.length * 15, 60)); // with a line under the name there is one gap more
    return [sg >= 16 && ma('znak') ? h('div', { class: 'wc-badge' }, sigil(r, sg)) : null,
      h('div', { class: 'wc-sname lines', lang: 'en', title: r.short }, im.linie.map(l => h('span', { text: l }))),
      ex.length ? h('div', { class: 'wc-sx' }, ex) : null, att];
  }
  const p = STAT.byName[r.name], v28 = p ? p.v.slice(0, 28).reverse() : [];
  const big = lod === 'L' || lod === 'XL', wide = wcSzeroka(sw, sh), wykres = ma('wykres') && (zaw('wykres') || v28.some(Boolean)); // four weeks of silence are a flat line across the card: the age says it
  const head = h('div', { class: 'wc-head' }, ma('znak') ? sigil(r, lod === 'XL' ? 46 : 32) : null,
    h('div', { class: 'wc-tt' }, h('b', { class: 'wc-name' }, im.linie.map(l => h('span', { text: l }))), ma('wiek') ? h('span', { class: 'wc-meta' }, B.lifeBadge(r.life), wcWiek(r)) : null));
  const foot = h('div', { class: 'wc-foot' }), obok = wide ? (sw - 29) * 0.42 - 14 : 0; // lying flat: what is left beside the name; the button goes in whole or not at all (his live projects, 25 Dec: „Zagraj” cut at the card's edge)
  if (((big || (wide && sw > 470)) && ma('liczby')) || zaw('liczby')) foot.append(h('span', { class: 'wc-nums', text: `${fmt(r.commits)} · ${tn(r.branches.length, 'gałąź', 'gałęzie', 'gałęzi')} · ${r.api === false ? '? PR' : tn(r.prs.open, 'otwarty PR', 'otwarte PR', 'otwartych PR')}`, 'data-tip': r.api === false ? t('Liczby PR nie znam: API GitHuba nie widziało tego repo w tym zrzucie.') : null }));
  if ((((big || (wide && obok >= 90)) && ma('zagraj')) || zaw('zagraj')) && r.pages && r.life !== 'zakończone') foot.append(B.playA(r, { class: 'wc-play' }, B.playIcon(), t('Zagraj')));
  if (wide) return [h('div', { class: 'wc-in wide' }, head, wykres && (zaw('wykres') || obok - (foot.firstChild ? 104 : 0) >= 54) ? sparkSvg(v28, 'wc-sp') : null, foot.firstChild ? foot : null), att];
  // what fits is decided by the card's real height: the bottom row first, then activity, the state quote, the next step
  const GAPV = 7, LINE = 16;
  let room = sh - 22 - Math.max(lod === 'XL' ? 46 : 34, Math.round(im.linie.length * im.fs * 1.1) + (ma('wiek') ? 18 : 0));
  if (foot.firstChild) room -= (foot.querySelector('.wc-play') ? 28 : 16) + GAPV; // only the button is that tall; without it a line of the text stood out for nothing
  const sparkH = lod === 'XL' ? 44 : 24;
  // „always” takes its room first; „when it fits” takes what is left, as before; „never” takes nothing
  // a middle card says it too, where two lines of it go in: until 24 Dec „planet-matter-lab” stood half empty beside „Jaskinia”, which said what it is
  const quoteAll = ma('stan') || zaw('stan') ? wcZdanie(r) : '', srednia = !big && !zaw('stan');
  // „always” takes its line also when there is no room left, as the chart does; the card cuts at its bottom, never the name
  const zawStan = zaw('stan') && !!quoteAll;
  if (zawStan) room -= LINE + GAPV;
  const showSpark = wykres && (zaw('wykres') || room >= sparkH + GAPV);
  if (showSpark) room -= sparkH + GAPV;
  const quote = quoteAll;
  const wejdzie = quote ? (zawStan ? 1 : 0) + Math.max(0, Math.min((lod === 'XL' ? 6 : big ? 5 : 2) - (zawStan ? 1 : 0), Math.floor((room - GAPV) / LINE))) : 0, lines = srednia && wejdzie < 2 ? 0 : wejdzie;
  if (lines > (zawStan ? 1 : 0)) room -= (lines - (zawStan ? 1 : 0)) * LINE + GAPV;
  const next = ma('dalej') && (lod === 'XL' || zaw('dalej')) && r.state?.next?.length && (zaw('dalej') || room >= LINE + GAPV) ? r.state.next[0].t : '';
  // where a game has a picture and a good hand of room is left, the picture takes it (his 15 Dec: „zwłaszcza gdzie są spoko zdjęcia, ale bez musu”)
  const kadr = ma('obraz') && B.kadrGry && (zaw('obraz') || big && room >= 92) ? B.kadrGry(r) : null; if (kadr) room = 0;
  const reszta = room - (next ? LINE + GAPV : 0), wyzszy = lod === 'XL' ? Math.round(clamp(44 + reszta, 44, 240)) : lod === 'L' && reszta >= 46 ? Math.round(clamp(24 + reszta, 60, 200)) : 0; // on a big card the weeks take the room nothing else needs
  return [h('div', { class: 'wc-in', style: wyzszy ? { '--wykres': wyzszy + 'px' } : null }, head,
    kadr ? h('div', { class: 'wc-kadr' }, kadr) : null,
    lines > 0 ? h('p', { class: 'wc-st' + (r.state?.status && !B.zdanieO(r) ? '' : ' rd'), style: { webkitLineClamp: String(lines) }, text: quote }) : null,
    showSpark ? (wyzszy ? B.spark(r, 28, Math.max(120, Math.round(sw - 28)), wyzszy) : sparkSvg(v28, 'wc-sp')) : null,
    next ? h('p', { class: 'wc-next', text: '→ ' + next }) : null,
    foot.firstChild ? foot : null), att];
}

function renderWall(box, c) {
  const st = c.win.st;
  /* blown up (30c-pole.js) the same cards stand where the field puts them, in px of the window; its eye is its own, so the Wall waits under it as he left it */
  const wPolu = !!(st.nad && st.nad.on), widok = () => { const v = c.view(); return wPolu ? (v && v.nad) || null : v; }, widokZapisz = q => c.setView(wPolu ? { ...(c.view() || {}), nad: q } : { ...(c.view() || {}), ...q });
  let pending = wallFresh(st);
  if (!pending && wallPrepare(st)) c.save();
  const picked = WALL_PICK.get(c.id) || new Set();
  WALL_PICK.set(c.id, picked);
  const el = h('div', { class: 'wall2', tabindex: 0, role: 'application', 'aria-roledescription': t('ściana projektów'),
    'data-nad': wPolu ? '1' : null, 'aria-label': t('Ściana projektów. Przeciągnij kartę, żeby ją przenieść; środkowy przycisk przesuwa widok; przeciągnięcie po pustym zaznacza kilka; kółko przybliża; 0 pokazuje wszystko.') });
  const grid = h('div', { class: 'w2-grid', 'aria-hidden': 'true' });
  const lFrames = h('div', { class: 'w2-layer' });
  const links = s('svg', { class: 'w2-links', 'aria-hidden': 'true' });
  const lItems = h('div', { class: 'w2-layer items' });
  // the picked item is sized from any side or corner; on a desk only the cursor tells it (no handle is drawn), on touch
  // the old corner handle stays, because a finger cannot hover ("Compact on a desk, large on touch")
  const RZ = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
  const selBoxEl = h('div', { class: 'w2-sel', hidden: true }, ...RZ.map(d => h('span', { class: 'w2-rz ' + d, 'data-rz': d })));
  const band = h('div', { class: 'w2-band', hidden: true });
  const readout = h('div', { class: 'w2-read', hidden: true });
  const mini = h('canvas', { class: 'w2-mini', 'data-mini': '1', 'aria-hidden': 'true' });
  const zv = h('button', { class: 'w2-zv', type: 'button', title: t('Pokaż wszystko (0)') });
  const zbar = h('div', { class: 'w2-zbar' },
    ibtn('minus', t('Oddal (−)'), () => zoomAt(cam.z / 1.25)), zv, ibtn('plus', t('Przybliż (+)'), () => zoomAt(cam.z * 1.25)),
    ibtn('fit', t('Pokaż wszystko (0)'), () => fit(true)));
  zv.addEventListener('click', () => fit(true));
  // when the view holds nothing (a pinch that landed in empty space: 05_MOBILE 02:19), say so and offer the way back
  const emptyEl = h('button', { class: 'w2-empty', type: 'button', hidden: true, onclick: () => fit(true) }, icon('fit', 15), h('span', { text: t('Tu nic nie ma · pokaż wszystko') }));
  const celEl = h('div', { class: 'w2-cel', hidden: true });
  el.append(grid, lFrames, links, lItems, selBoxEl, celEl, band, readout, mini, zbar, emptyEl);
  /* T: the wall's left panel, as in Blender (his 15 Dec 23:28: „w blenderze (…) przycisk "t" lewy panel”): what the cards
     show (O9) at one glance, every part with its three choices, and the wall's own tools. Closed, it leaves nothing on
     screen; T, the view menu or the window menu open it; its border is pulled by the hand (Fable's panelOkna). */
  const tIn = h('div', { class: 'wpn-in' }), tBox = h('aside', { class: 'wpn-l', 'aria-label': t('Panel T: skład kart i narzędzia ściany') }, tIn);
  const wrap = h('div', { class: 'wall-wrap' }, tBox, el);
  box.append(wrap);
  // closed until he opens it, read from the live window every time (undo and the store replace the window's objects, so a
  // default written once into this drawing's copy was lost and the first T then „closed” an already closed panel)
  const cT = { get win() { const w = c.win, pp = ((w.st ||= {}).panele ||= {}); if (!pp.l) pp.l = { w: 270, zw: true }; return w; }, save: () => c.save(), onDispose: f => c.onDispose(f) };
  const panelT = typeof panelOkna === 'function' ? panelOkna(cT, { root: wrap, panel: tBox, strona: 'l', klucz: 'l', nazwa: t('Skład kart'), min: 220, max: 440, dom: 270, klawisz: 't' }) : null;
  if (panelT) c.panelT?.(panelT); // the window's menu offers it too (50-shell.js)

  let W = 0, H = 0;
  let cam = (widok() && widok().cam) || null;
  let g = null;              // the gesture in progress
  const live = new Map();   // item key -> {x, y, w, h} (world, top-left) while the hand holds it
  const els = new Map();    // item key -> {el, k}
  let vmK = null, vmV = 1;
  const vm = () => { if (vmK !== st.size) { vmK = st.size; vmV = wallVmax(st.size); } return vmV; }; // follows the measure Jozz picks

  /* ---- world ↔ screen ---- */
  const sx = wx => (wx - cam.cx) * cam.z + W / 2, sy = wy => (wy - cam.cy) * cam.z + H / 2;
  const wx = px => (px - W / 2) / cam.z + cam.cx, wy = py => (py - H / 2) / cam.z + cam.cy;
  /* the whole wall in view; on a tall narrow screen (a phone held upright) the width fills and the wall scrolls down.
     czytelnie: a view he did not ask for. In a narrow window it keeps the names readable and begins at the wall's corner; the rest is there to be moved to */
  function fitCam(all, czytelnie) {
    if (wPolu) return { cx: W / 2, cy: H / 2, z: 1 };
    const bb = wallBBox(st, vm()), tall = W / H < 0.8, m = tall ? 14 : 40;
    const zw = (W - m * 2) / Math.max(1, bb.w), zh = (H - m * 2) / Math.max(1, bb.h);
    if (czytelnie && !all && W < WASKA && (tall && zh < zw * 0.9 ? zw : Math.min(zw, zh)) < WCZYTA) {
      const z = WCZYTA, odRogu = (ile, pole, od) => (ile * z > pole - m * 2 ? od + (pole / 2 - m) / z : od + ile / 2);
      return { cx: odRogu(bb.w, W, bb.x), cy: odRogu(bb.h, H, bb.y), z };
    }
    if (tall && !all && zh < zw * 0.9) { const z = clamp(zw, WZMIN, 1.6); return { cx: bb.x + bb.w / 2, cy: bb.y + (H / 2 - m) / z, z }; }
    const z = clamp(Math.min(zw, zh), WZMIN, 1.6);
    return { cx: bb.x + bb.w / 2, cy: bb.y + bb.h / 2, z };
  }
  let camT = 0, zLogged = cam ? cam.z : 0;
  const saveCam = () => {
    clearTimeout(camT);
    camT = setTimeout(() => {
      // „calosc”: the view is still the one „show everything” gave, kept with the camera so a redrawn wall knows it too
      widokZapisz({ cam: { cx: Math.round(cam.cx * 100) / 100, cy: Math.round(cam.cy * 100) / 100, z: Math.round(cam.z * 1e5) / 1e5 }, calosc: jestCalosc() ? (fitBy.all ? 'all' : 'tak') : undefined, wh: [W, H] });
      if (!zLogged || Math.abs(Math.log(cam.z / zLogged)) > 0.15) { zLogged = cam.z; logEv(t('ściana: przybliżenie {0}%', Math.round(cam.z * 100))); }
    }, 250);
  };
  let lastFit = 0, fitBy = cam && widok()?.calosc ? { ...cam, all: widok().calosc === 'all', sam: widok().calosc !== 'all' } : null; // sam: the view came by itself, nobody has just asked for everything
  const jestCalosc = () => !!(cam && fitBy && Math.abs(cam.cx - fitBy.cx) < 0.5 && Math.abs(cam.cy - fitBy.cy) < 0.5 && Math.abs(cam.z - fitBy.z) < 0.0005);
  function fit(animate, all) {
    // a second press right after the first shows the whole wall even on a tall screen
    if (!all && Date.now() - lastFit < 1500) all = true;
    lastFit = Date.now();
    zCel = null;
    const to = fitCam(all);
    fitBy = { ...to, all };
    if (!animate || ruchMniej()) { cam = to; paint(); saveCam(); return; }
    const from = { ...cam }, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 260), e = 1 - (1 - k) ** 3; cam = { cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, z: from.z + (to.z - from.z) * e }; paint(); if (k < 1) requestAnimationFrame(step); else saveCam(); };
    requestAnimationFrame(step);
  }
  function zoomAt(z, px = W / 2, py = H / 2) {
    zCel = null;
    z = clamp(z, WZMIN, WZMAX);
    const ax = wx(px), ay = wy(py);
    cam.z = z; cam.cx = ax - (px - W / 2) / z; cam.cy = ay - (py - H / 2) / z;
    paint(); saveCam();
  }
  /* R14, his words 16 Nov: „level of detail działa jakoś nie płynnnie, bardzo skokowo”; 17 Nov: „możliwość gładkiego
     kontrolowanego przejscia jako level of detail też mógły być dobry”. One notch of the wheel was a 15% jump in one
     frame; now the camera goes there over a few frames (the point under the hand stays under it) and the next notch
     adds to where it is going. Measured with narzedzia/oko on 40 notches in and out: 17 jumps during the move → 0–1. */
  let zCel = null, zKlatka = 0;
  function zoomPlynnie(z, px = W / 2, py = H / 2) {
    if (ruchMniej()) { zoomAt(z, px, py); return; }
    zCel = { z: clamp(z, WZMIN, WZMAX), px, py };
    if (!zKlatka) zKlatka = requestAnimationFrame(zoomKrok);
  }
  const zoomDokad = () => (zCel ? zCel.z : cam.z);
  function zoomKrok() {
    zKlatka = 0;
    if (!zCel || !cam) return;
    const { z, px, py } = zCel, l0 = Math.log(cam.z), l1 = Math.log(z);
    const nz = Math.abs(l1 - l0) < 0.004 ? z : Math.exp(l0 + (l1 - l0) * 0.38);
    const ax = wx(px), ay = wy(py);
    cam.z = nz; cam.cx = ax - (px - W / 2) / nz; cam.cy = ay - (py - H / 2) / nz;
    paintNow(); saveCam();
    if (nz === z) zCel = null; else zKlatka = requestAnimationFrame(zoomKrok);
  }

  /* ---- what is on the wall right now (world rects, top-left) ---- */
  const placed = r => st.cards[r.name] && Number.isFinite(st.cards[r.name].x);
  let surowo = 0; const wReku = k => surowo && wPolu ? undefined : live.get(k); // what the hand carries over the field is still in its old place on the Wall
  const naScianie = fn => { surowo++; try { return fn(); } finally { surowo--; } }; // the places on the Wall itself, also while the field shows
  const pole = wPolu ? polePamiec({ st, wW: () => [W, H], rects: () => naScianie(() => [...(st.showFrames === false ? [] : st.frames.map(frameRect)), ...REPOS.filter(placed).map(cardRect), ...st.notes.map(noteRect)]), ramy: () => (st.showFrames === false ? [] : arr(st.nad.ramy)), spiace: () => (st.nad.spiace ? new Set(REPOS.filter(r => placed(r) && !/^(żywe|stygnące)$/.test(r.life)).map(r => 'c:' + r.name)) : null) }) : null, SPI = { id: 'spiace', label: t('Śpiące'), tone: '' };
  const ramki = () => (st.showFrames === false ? [] : wPolu ? [...st.frames, ...arr(st.nad.ramy), ...(st.nad.spiace ? [SPI] : [])].filter(f => pole.miejsce('f:' + f.id)) : st.frames);
  const wPole = it => { if (surowo) return it; if (pole && W && H) { const q = pole.miejsce(it.k); if (q) { const lv = live.get(it.k); it.w = q.w; it.h = q.h; it.x = lv ? lv.x : q.x; it.y = lv ? lv.y : q.y; } } return lot && !live.has(it.k) ? lot.gdzie(it, cam, W, H) : it; };
  let lot = null;
  function cardRect(r) {
    const k = 'c:' + r.name, lv = wReku(k);
    const sz = lv && lv.w ? { w: lv.w, h: lv.h, hand: true } : wallSizeOf(st, r, vm());
    const c0 = st.cards[r.name];
    const cx = lv ? lv.x + sz.w / 2 : c0.x, cy = lv ? lv.y + sz.h / 2 : c0.y;
    return wPole({ k, kind: 'c', r, x: cx - sz.w / 2, y: cy - sz.h / 2, w: sz.w, h: sz.h, hand: !!sz.hand, nowe: !!c0.nowe });
  }
  const noteRect = n => { const lv = wReku('n:' + n.id); return wPole({ k: 'n:' + n.id, kind: 'n', n, x: lv ? lv.x : n.x, y: lv ? lv.y : n.y, w: lv && lv.w ? lv.w : n.w, h: lv && lv.h ? lv.h : n.h }); };
  const frameRect = f => { const lv = wReku('f:' + f.id); return wPole({ k: 'f:' + f.id, kind: 'f', f, x: lv ? lv.x : f.x, y: lv ? lv.y : f.y, w: lv && lv.w ? lv.w : f.w, h: lv && lv.h ? lv.h : f.h }); };
  function itemByKey(k) {
    if (k.startsWith('c:')) { const r = R[k.slice(2)]; return r && st.cards[r.name] ? cardRect(r) : null; }
    if (k.startsWith('n:')) { const n = st.notes.find(x => x.id === k.slice(2)); return n ? noteRect(n) : null; }
    const f = [...st.frames, ...(wPolu ? [...arr(st.nad.ramy), SPI] : [])].find(x => x.id === k.slice(2)); return f ? frameRect(f) : null;
  }

  /* ---- painting ---- */
  let painting = 0, pierwsza = true;
  const paint = () => { if (!painting) painting = requestAnimationFrame(paintNow); };
  function paintNow() {
    painting = 0;
    if (!W || !H || !cam) return;
    if (pole) pole.nowaKlatka();
    if (pierwsza) { pierwsza = false; lot = poleLot(c.id, wPolu, paint); }
    if (lot && lot.stoi()) lot = null;
    const z = cam.z, gs = 24 * z;
    grid.style.backgroundSize = gs >= 6 ? `${gs}px ${gs}px` : '0 0';
    grid.style.backgroundPosition = `${(W / 2 - cam.cx * z) % gs}px ${(H / 2 - cam.cy * z) % gs}px`;
    const seen = new Set(), skKey = st.sklad ? SKLAD.map(([k]) => skl(st.sklad, k)[0]).join('') : '';
    let onScreen = 0, budzet = 6, zalegle = false; const ramkiNazwy = [];
    const inView = it => sx(it.x + it.w) >= 0 && sx(it.x) <= W && sy(it.y + it.h) >= 0 && sy(it.y) <= H;
    // frames (below everything)
    for (const f of ramki()) {
      const it = frameRect(f), k = it.k;
      seen.add(k);
      let e = els.get(k);
      const sw = it.w * z, sh = it.h * z;
      const far = z < 0.3; // so far away that the cards are dots: the frame says its name across itself
      const key = `${f.label}|${f.tone}|${far ? 'far' : 'near'}`;
      if (!e || e.k !== key) {
        const ne = h('div', { class: 'wf tone-' + (f.tone || 'none') + (far ? ' far' : ''), 'data-k': k },
          h('div', { class: 'wf-lab', 'data-grip': '1', title: t('Ciągnij, żeby przenieść ramkę razem z zawartością. Dwuklik: zmień nazwę.') }, h('span', { text: f.label || t('Ramka') })),
          far && f.label ? h('div', { class: 'wf-big', 'aria-hidden': 'true', text: f.label }) : null);
        if (e) e.el.replaceWith(ne); else lFrames.append(ne);
        e = { el: ne, k: key }; els.set(k, e);
      }
      place(e.el, it, z);
      if (inView(it)) onScreen++;
      const fz = clamp(z * 1.4, 0.45, 1.12); e.el.style.setProperty('--fz', String(fz)); wcKroj();
      const wz = `${wcWer}|${Math.floor(sw / 2)}|${fz}`; if (e.wz !== wz) { // „Gry ze znajomymi” over a narrow frame, not „Gry ze z…”: a narrower cut first, then narrower margins
        e.wz = wz; const n = f.label || t('Ramka'), ciasna = wPolu || wcSzer(n, 62.5, 13 * fz) > sw - 6 - 40 * fz, x1 = wcRzad(n, sw - 6 - (wPolu ? 24 : (ciasna ? 20 : 40) * fz), 13 * fz, 1); e.stSam = x1?.st || 62.5; e.ciasna = ciasna;
        if (wPolu) e.el.firstChild.style.fontSize = x1 && x1.fs < 13 * fz ? Math.max(8.5, x1.fs) + 'px' : '';
      }
      /* far away the frame writes its name across itself, in a size its longest word fits (a blind hand, 16 Dec: at 17%
         „Gry ze znajomymi” ran over „Feniks”); a frame too small for any readable name keeps it for the hover */
      const slowo = Math.max(3, ...(f.label || '').split(/\s+/).map(x => x.length)), fb = Math.min((sw - 16) / (slowo * 0.66), sh * 0.16, 30);
      e.el.style.setProperty('--fbig', Math.round(Math.max(fb, 7)) + 'px');
      e.el.classList.toggle('bez-nazwy', far && fb < 7);
      if (far && fb < 7) e.el.title = f.label || ''; else e.el.removeAttribute('title');
      e.el.classList.toggle('picked', picked.has(k)); ramkiNazwy.push(e);
    }
    // the names of frames in one voice: as wide as the tightest of them lets; narrower only the one that goes nowhere otherwise (24 Dec 2026: „Medium” wide beside a squeezed „Gry ze znajomymi” read as two faces)
    const wspolna = Math.min(100, ...ramkiNazwy.map(e => e.stSam).filter(x => x >= 75));
    for (const e of ramkiNazwy) { const st1 = Math.min(e.stSam || 100, wspolna), kod = st1 + '|' + e.ciasna; if (e.imie !== kod) { e.imie = kod; e.el.classList.toggle('ciasna', !!e.ciasna); e.el.firstChild.style.fontStretch = st1 === 100 ? '' : st1 + '%'; } }
    // cards and notes
    for (const r of REPOS) {
      if (!st.cards[r.name] || !Number.isFinite(st.cards[r.name].x)) continue;
      const it = cardRect(r), sw = it.w * z, sh = it.h * z;
      seen.add(it.k);
      if (sx(it.x + it.w) < -60 || sx(it.x) > W + 60 || sy(it.y + it.h) < -60 || sy(it.y) > H + 60) { const e0 = els.get(it.k); if (e0) e0.el.hidden = true; continue; }
      const lod0 = wallLod(sw, sh), lod = wPolu && lod0 === 'XXL' && z < 1.4 ? 'XL' : lod0, sk1 = wPolu ? polSklad(st.sklad, lod, sw, sh) : st.sklad, im = wcImie(r.short, lod, sw, sh, sk1);
      // rebuild when the representation changes (detail level, or a size bucket that changes what fits)
      const key = `${lod}|${lod === 'XXL' ? 'x' : lod === 'S' ? Math.round(sw / 12) + (wPolu ? 'x' + Math.round(sh / 10) + sk1.wiek : '') : Math.round(sh / 16)}|${Math.round(sw / sh * 4)}|${it.hand ? 'h' : ''}${it.nowe ? 'n' : ''}|${skKey}|${im ? im.linie.length + (im.pion ? 'p' : im.ciasna ? 'c' : '') : ''}`;
      let e = els.get(it.k);
      // a few drawings per frame: a card on screen waiting for its turn keeps its drawing a frame or two longer, so a
      // whole wall crossing the same size at once is drawn over a few frames instead of in one long one
      if (e && e.k !== key && !e.el.hidden && budzet <= 0) zalegle = true;
      else if (!e || e.k !== key) {
        if (e && !e.el.hidden) budzet--;
        const lvl = r.life === 'zakończone' ? -2 : heatOf(r.last_ts);
        const ne = h('div', { class: `wc lod-${lod}`, 'data-k': it.k, 'data-repo': r.name, tabindex: lod === 'D' ? -1 : 0, role: 'button',
          'aria-label': `${r.short}, ${LIFE[r.life]?.label || ''}, ${t('ostatni commit')} ${ago(r.last_ts)}`,
          style: { '--life': lvl === -2 ? 'var(--ash)' : lvl === -1 ? 'var(--ash)' : lvl === 0 ? 'var(--h0)' : `var(${heatVar(lvl)})` } },
          h('div', { class: 'wc-box' + (lvl === -1 ? ' empty' : '') + (im && im.ciasna ? ' ciasna' : '') }, ...wallCardInner(r, lod, sw, sh, sk1, im)), wallAtt(r, lod, sk1),
          it.nowe && lod !== 'D' ? h('span', { class: 'wc-new', text: t('nowe') }) : null);
        if (lod === 'D') ne.title = r.short;
        if (it.hand) ne.classList.add('hand');
        /* no fade on a new drawing any more (R14, measured with narzedzia/oko): with the camera easing, a fade from a lower
           opacity read as a flicker on every card changing its level (17–28 jumps on 40 notches, without it 0–1) */
        if (e) { ne.hidden = false; e.el.replaceWith(ne); } else lItems.append(ne);
        e = { el: ne, k: key }; els.set(it.k, e);
      }
      e.el.hidden = false;
      onScreen++;
      place(e.el, it, z);
      const wz = `${wcWer}|${Math.floor(sw / 2)}|${Math.floor(sh / 2)}`; if (e.wz !== wz) { e.wz = wz; wcNastroj(e, im); }
      e.el.classList.toggle('picked', picked.has(it.k));
      e.el.classList.toggle('live', live.has(it.k));
    }
    for (const n of st.notes) {
      const it = noteRect(n), k = it.k, sw = it.w * z, sh = it.h * z;
      seen.add(k);
      const small = sw < 84 || sh < 56;
      const key = `${small ? 's' : 'l'}|${n.tone}`;
      let e = els.get(k);
      if (!e || e.k !== key) {
        const ne = h('div', { class: 'wn tone-' + (n.tone || 'zolty') + (small ? ' small' : ''), 'data-k': k },
          h('div', { class: 'wn-grip', 'data-grip': '1', title: t('Ciągnij, żeby przenieść notatkę') }, h('i'), h('i'), h('i')),
          small ? h('p', { class: 'wn-mini', text: noteTitle(noteText(n.id)) || '…' }) : noteArea(n));
        if (e) e.el.replaceWith(ne); else lItems.append(ne);
        e = { el: ne, k: key }; els.set(k, e);
      }
      place(e.el, it, z);
      if (inView(it)) onScreen++;
      e.el.style.setProperty('--nz', String(clamp(z, 0.55, 1.6)));
      e.el.classList.toggle('picked', picked.has(k));
      e.el.classList.toggle('live', live.has(k));
    }
    for (const [k, e] of els) if (!seen.has(k)) { e.el.remove(); els.delete(k); }
    if (zalegle) paint();
    emptyEl.hidden = onScreen > 0 || !seen.size || !!g;
    paintLinks(z);
    paintSel(z);
    paintMini();
    zv.textContent = Math.round(z * 100) + '%'; if (wPolu) el.classList.toggle('calosc', jestCalosc()); // blown up and whole there is nothing to zoom back from, and a card lies under these buttons
    polePamietaj(c.id, wPolu, els); if (lot) paint();
  }
  function place(node, it, z) {
    const s0 = node.style;
    s0.left = Math.round(sx(it.x)) + 'px'; s0.top = Math.round(sy(it.y)) + 'px';
    s0.width = Math.max(4, Math.round(it.w * z)) + 'px'; s0.height = Math.max(4, Math.round(it.h * z)) + 'px';
  }
  function noteArea(n) {
    const ta = h('textarea', { class: 'wn-text', placeholder: t('Notatka…'), 'aria-label': t('Notatka na ścianie'), spellcheck: 'true' });
    ta.value = noteText(n.id);
    let tm = 0;
    let typed = false; // only typed text is written back: an older text shown here never overwrites a newer one (v6.1)
    const flush = () => { clearTimeout(tm); if (!typed) return; typed = false; noteSet(n.id, ta.value); };
    ta.addEventListener('input', () => { typed = true; clearTimeout(tm); tm = setTimeout(flush, 250); });
    ta.addEventListener('blur', flush);
    ta.addEventListener('pointerdown', e => e.stopPropagation()); // typing and selecting text are the textarea's own
    ta.addEventListener('keydown', e => e.stopPropagation());
    ta.addEventListener('wheel', e => { if (ta.scrollHeight > ta.clientHeight) e.stopPropagation(); }, { passive: true });
    return ta;
  }
  function paintLinks(z) {
    links.setAttribute('width', W); links.setAttribute('height', H);
    links.replaceChildren();
    if (!st.links) return;
    for (const l of D.lessons || []) for (const to of l.to || []) {
      const a = R[l.from] && st.cards[l.from] && cardRect(R[l.from]), b = R[to] && st.cards[to] && cardRect(R[to]);
      if (!a || !b) continue;
      const ax = sx(a.x + a.w / 2), ay = sy(a.y + a.h / 2), bx = sx(b.x + b.w / 2), by = sy(b.y + b.h / 2);
      const mx = (ax + bx) / 2, my = Math.min(ay, by) - 40 * clamp(z, 0.4, 1.4);
      links.append(s('path', { d: `M${ax} ${ay} Q${mx} ${my} ${bx} ${by}` }), s('text', { x: mx, y: my + 14, 'text-anchor': 'middle', text: l.id }));
    }
  }
  /* the outline and the single resize corner of what is picked */
  function paintSel(z) {
    const ks = [...picked].filter(k => itemByKey(k));
    if (!ks.length || g?.type === 'band') { selBoxEl.hidden = true; return; }
    const its = ks.map(itemByKey);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of its) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); }
    const pad = 5;
    selBoxEl.hidden = false;
    Object.assign(selBoxEl.style, { left: (sx(x0) - pad) + 'px', top: (sy(y0) - pad) + 'px', width: ((x1 - x0) * z + pad * 2) + 'px', height: ((y1 - y0) * z + pad * 2) + 'px' });
    selBoxEl.classList.toggle('one', ks.length === 1);
    const bezRozmiaru = wPolu || ks.length !== 1 || !!g && g.type === 'move'; // blown up it is the border between two that is pulled
    for (const zn of selBoxEl.children) zn.hidden = bezRozmiaru;
  }
  function paintMini() {
    const bb = wallBBox(st, vm()), vw = W / cam.z, vh = H / cam.z, vx = cam.cx - vw / 2, vy = cam.cy - vh / 2;
    const show = !wPolu && st.mini !== false && (vx > bb.x + 2 || vy > bb.y + 2 || vx + vw < bb.x + bb.w - 2 || vy + vh < bb.y + bb.h - 2) && W > 560 && H > 380; // on a phone the corner map would cover the cards
    mini.hidden = !show;
    if (!show) return;
    const MW = 168, MH = 112, dpr = Math.min(2, devicePixelRatio || 1);
    const ux = Math.min(bb.x, vx), uy = Math.min(bb.y, vy), uw = Math.max(bb.x + bb.w, vx + vw) - ux, uh = Math.max(bb.y + bb.h, vy + vh) - uy;
    const k = Math.min(MW / uw, MH / uh);
    mini.width = MW * dpr; mini.height = MH * dpr; mini.style.width = MW + 'px'; mini.style.height = MH + 'px';
    const g2 = mini.getContext('2d');
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2.clearRect(0, 0, MW, MH);
    const ox = (MW - uw * k) / 2, oy = (MH - uh * k) / 2, X = x => ox + (x - ux) * k, Y = y => oy + (y - uy) * k;
    g2.strokeStyle = B.cssv('--rule-2'); g2.lineWidth = 1;
    if (st.showFrames !== false) for (const f of st.frames) g2.strokeRect(X(f.x) + 0.5, Y(f.y) + 0.5, f.w * k, f.h * k);
    for (const r of REPOS) { if (!st.cards[r.name] || !Number.isFinite(st.cards[r.name].x)) continue; const it = cardRect(r), lvl = r.life === 'zakończone' ? -1 : heatOf(r.last_ts); g2.fillStyle = B.cssv(lvl < 0 ? '--ash' : lvl === 0 ? '--h0' : heatVar(lvl)) || '#888'; g2.fillRect(X(it.x), Y(it.y), Math.max(1.5, it.w * k), Math.max(1.5, it.h * k)); }
    g2.fillStyle = B.cssv('--warn') || '#cc9';
    for (const n of st.notes) g2.fillRect(X(n.x), Y(n.y), Math.max(1.5, n.w * k), Math.max(1.5, n.h * k));
    g2.strokeStyle = B.cssv('--hand') || '#fb4'; g2.lineWidth = 1.5;
    g2.strokeRect(X(vx), Y(vy), vw * k, vh * k);
    mini._map = { X0: ox, Y0: oy, k, ux, uy };
  }

  /* ---- the hand ---- */
  const ptrs = new Map();    // pointerId -> {x, y, type}
  let lastTap = { t: 0, x: 0, y: 0, k: '' };
  const localXY = e => { const b = el.getBoundingClientRect(); return { x: (e.clientX - b.left) * (W / b.width || 1), y: (e.clientY - b.top) * (H / b.height || 1) }; };
  function classify(target) {
    const rz = target.closest('[data-rz]');
    if (rz) return { kind: 'handle', dir: rz.dataset.rz };
    if (target.closest('[data-mini]')) return { kind: 'mini' };
    if (target.closest('.w2-zbar')) return { kind: 'ui' };
    const it = target.closest('[data-k]');
    if (!it) return { kind: 'empty' };
    const k = it.dataset.k;
    if (k.startsWith('n:')) return target.closest('[data-grip]') ? { kind: 'item', k } : { kind: 'noteBody', k };
    if (k.startsWith('f:')) return target.closest('[data-grip]') ? { kind: 'item', k } : { kind: 'empty', frame: k };
    return { kind: 'item', k };
  }
  let lastTouch = 0;
  /* a frame (a family) changes size from any side or corner, and the cursor says where before the press: no handle on top
     (his words 8 Dec 05:32: „najezdzam na bok sciany, wtedy zmienia mi się wygląd kursora (…) takich guwien jest cała masa”;
     R8 „zmienić rozmiar”; a blind hand, 16 Dec: a frame's corner pulled did nothing unless the frame was picked first) */
  const EDGE = 7, CUR = { n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', ne: 'nesw-resize', sw: 'nesw-resize', nw: 'nwse-resize', se: 'nwse-resize' };
  function frameEdge(e) {
    if (wPolu || st.showFrames === false || !e.target.closest || e.target.closest('.wc, .wn, [data-grip], [data-rz], .w2-zbar, .w2-mini')) return null;
    let best = null;
    for (const f of st.frames) {
      const fe = els.get('f:' + f.id)?.el;
      if (!fe || !fe.isConnected) continue;
      const r = fe.getBoundingClientRect(), x = e.clientX, y = e.clientY;
      if (r.width < 40 || x < r.left - EDGE || x > r.right + EDGE || y < r.top - EDGE || y > r.bottom + EDGE) continue;
      const dir = (Math.abs(y - r.top) <= EDGE ? 'n' : Math.abs(y - r.bottom) <= EDGE ? 's' : '') + (Math.abs(x - r.left) <= EDGE ? 'w' : Math.abs(x - r.right) <= EDGE ? 'e' : '');
      if (dir) best = { k: 'f:' + f.id, dir }; // the one drawn last (on top) wins
    }
    return best;
  }
  const granica = (e, tol) => { if (!pole || lot || !e.target.closest || e.target.closest('.w2-zbar, .wh')) return null; const p = localXY(e); return pole.granica(wx(p.x), wy(p.y), tol / cam.z); };
  el.addEventListener('pointermove', e => {
    if (g || e.buttons || e.pointerType === 'touch') return;
    const gr = granica(e, 6), fe = gr ? null : frameEdge(e), cur = gr ? (gr.o === 'x' ? 'ew-resize' : 'ns-resize') : fe ? CUR[fe.dir] : '';
    if (el.style.cursor !== cur) el.style.cursor = cur;
  });
  el.addEventListener('pointerleave', () => { if (!g) el.style.cursor = ''; });
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') lastTouch = Date.now();
    if (e.target.closest('a, button:not(.w2-handle), select, textarea, input')) return;
    // the right button is the menu's (contextmenu below): it never holds a pointer here, or on systems that open the
    // menu on the press (Linux, macOS) the held pointer kept the menu shut (a blind hand, 15 Dec)
    if (e.pointerType === 'mouse' && e.button === 2) return;
    const p = localXY(e);
    ptrs.set(e.pointerId, { x: p.x, y: p.y, type: e.pointerType });
    if (ptrs.size === 2 && [...ptrs.values()].every(q => q.type === 'touch')) { startPinch(); e.preventDefault(); return; }
    if (ptrs.size > 1) return;
    const what = classify(e.target);
    if (what.kind === 'ui') return;
    // the middle button, or Space with the left (Photoshop's hand; the Przestrzeń has it too), moves the view
    if (e.pointerType === 'mouse' && (e.button === 1 || (e.button === 0 && spacja))) { e.preventDefault(); begin(e, { type: 'pan', cam0: { ...cam }, sx: p.x, sy: p.y }); return; }
    if (e.button !== 0) return;
    el.classList.add('reka');
    el.focus({ preventScroll: true });
    // a frame's side or corner under the hand: its size, at once, without picking it first
    if (e.pointerType !== 'touch' && !(e.shiftKey || e.ctrlKey || e.metaKey)) {
      const fe = frameEdge(e), it = fe && itemByKey(fe.k);
      if (it) { picked.clear(); picked.add(fe.k); begin(e, { type: 'resize', dir: fe.dir, k: fe.k, it0: { ...it }, sx: p.x, sy: p.y }); paint(); return; }
    }
    const gr = granica(e, e.pointerType === 'touch' ? 10 : 6);
    if (gr) { begin(e, { type: 'ciecie', gr, sx: p.x, sy: p.y }); return; }
    if (what.kind === 'mini') { begin(e, { type: 'mini' }); miniJump(p); return; }
    if (what.kind === 'handle') { const k = [...picked][0], it = itemByKey(k); if (!it) return; begin(e, { type: 'resize', dir: what.dir, k, it0: { ...it }, sx: p.x, sy: p.y }); return; }
    // Ctrl (Cmd) adds to the picked ones too, as Shift does (a blind hand, 16 Dec: Ctrl+click picked only the last card)
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (what.kind === 'noteBody') { pick(what.k, add); return; }
    if (what.kind === 'item') {
      const touch = e.pointerType === 'touch', grip = e.target.closest('[data-grip]');
      if (touch && !grip) { begin(e, { type: 'hold', k: what.k, sx: p.x, sy: p.y, cam0: { ...cam }, timer: setTimeout(() => arm(), 380) }); return; }
      begin(e, { type: 'press', k: what.k, sx: p.x, sy: p.y, shift: add });
      return;
    }
    // empty wall
    if (e.pointerType !== 'touch' && (e.shiftKey || e.ctrlKey || e.metaKey)) { begin(e, { type: 'band', sx: p.x, sy: p.y, add: true }); return; }
    begin(e, { type: 'press-empty', sx: p.x, sy: p.y, cam0: { ...cam }, frame: what.frame, touch: e.pointerType === 'touch' });
  });
  function begin(e, gest) {
    g = { ...gest, pid: e.pointerId };
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
    c.busy(true);
    e.preventDefault();
  }
  function arm() {
    if (!g || g.type !== 'hold') return;
    g.type = 'armed';
    const e0 = els.get(g.k);
    e0?.el.classList.add('lifted');
    try { navigator.vibrate?.(12); } catch { /* not allowed */ }
  }
  el.addEventListener('pointermove', e => {
    const q = ptrs.get(e.pointerId);
    if (!q) return;
    const p = localXY(e);
    q.x = p.x; q.y = p.y;
    if (g && g.type === 'pinch') { pinchMove(); return; }
    if (!g || e.pointerId !== g.pid) return;
    const dx = p.x - g.sx, dy = p.y - g.sy, dist = Math.hypot(dx, dy);
    if (g.type === 'press' || g.type === 'armed') { if (dist > 4) startMove(); }
    else if (g.type === 'hold') { if (dist > 9) { clearTimeout(g.timer); g.type = 'pan'; } }
    // the left button on empty space picks with a band; the wheel button pans (16 XI 2026, Jozz: „przycisk skrola powinien
    // przesuwać przestrzeń, zamiast lewego przycisku, lewy jest od zaznaczania”); a finger still pans, it has no wheel button
    else if (g.type === 'press-empty') { if (dist > 4) { if (g.touch) g.type = 'pan'; else { g.type = 'band'; g.add = false; } } }
    if (g.type === 'pan') { cam.cx = g.cam0.cx - dx / cam.z; cam.cy = g.cam0.cy - dy / cam.z; paint(); }
    else if (g.type === 'move') moveTo(dx, dy, p, e);
    else if (g.type === 'resize') resizeTo(dx, dy, p);
    else if (g.type === 'ciecie') { g.ruch = g.ruch || dist > 2; if (g.ruch) { pole.ciagnij(g.gr, g.gr.o === 'x' ? wx(p.x) - wx(g.sx) : wy(p.y) - wy(g.sy)); paint(); } }
    else if (g.type === 'band') bandTo(p);
    else if (g.type === 'mini') miniJump(p);
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (g && g.type === 'pinch') { if (ptrs.size < 2) { saveCam(); g = null; c.busy(false); } return; }
    if (!g || e.pointerId !== g.pid) return;
    const gg = g; g = null;
    clearTimeout(gg.timer);
    try { el.releasePointerCapture(e.pointerId); } catch { /* gone */ }
    const cancel = e.type === 'pointercancel';
    if (gg.type === 'press') { if (!cancel) clickItem(gg.k, gg.shift); }
    else if (gg.type === 'hold') { if (!cancel) clickItem(gg.k, false); }
    else if (gg.type === 'armed') { els.get(gg.k)?.el.classList.remove('lifted'); if (!cancel) itemMenu(gg.k, null, { x: e.clientX, y: e.clientY }, skladPod(document.elementFromPoint(e.clientX, e.clientY) || e.target)); } // a finger gets the part's rule too (second line Muse, 16 Dec)
    else if (gg.type === 'press-empty') { if (!cancel) clickEmpty(gg, e); }
    else if (gg.type === 'pan' || gg.type === 'mini') saveCam();
    else if (gg.type === 'move') endMove(gg, cancel, e);
    else if (gg.type === 'resize') endResize(gg, cancel);
    else if (gg.type === 'ciecie') { const u = !cancel && gg.ruch && pole.puszczona(); pole.ciagnij(null); if (u) { c.commit(t('granica na nadmuchanej Ścianie'), () => { st.nad.u = u; }); c.save(); } }
    else if (gg.type === 'band') endBand(gg);
    readout.hidden = true;
    c.busy(false);
    paint();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);

  function pick(k, add) {
    if (add) { if (picked.has(k)) picked.delete(k); else picked.add(k); }
    else { picked.clear(); picked.add(k); }
    paint();
  }
  function clickItem(k, add) {
    const now = Date.now(), again = lastTap.k === k && now - lastTap.t < 400;
    lastTap = { t: again ? 0 : now, x: 0, y: 0, k };
    pick(k, add);
    if (k.startsWith('c:')) c.select(k.slice(2));
    if (!again) return;
    // a double click: a card opens its whole story, big, over 90% of the screen (the owner, 16 Nov: “aby zajmował 90%
    // ekranu”); Esc or a click beside it goes back. A frame wants a new name.
    if (k.startsWith('c:')) c.openType('karta', { free: true, lens: true });
    else if (k.startsWith('f:')) renameFrame(k.slice(2));
  }
  function clickEmpty(gg, e) {
    const now = Date.now(), p = { x: gg.sx, y: gg.sy };
    if (!lastTap.k && now - lastTap.t < 400 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 24) { lastTap.t = 0; addNote(wx(p.x), wy(p.y)); return; }
    lastTap = { t: now, x: p.x, y: p.y, k: '' };
    if (gg.frame) { pick(gg.frame, e.shiftKey || e.ctrlKey || e.metaKey); return; }
    if (picked.size) { picked.clear(); paint(); }
  }
  /* what moves with what: picked cards together; a frame carries what lies inside it */
  function startMove() {
    if (!picked.has(g.k)) { picked.clear(); picked.add(g.k); }
    const keys = new Set(picked);
    for (const k of [...keys]) if (k.startsWith('f:')) {
      const f = itemByKey(k);
      for (const r of REPOS.filter(placed)) { const it = cardRect(r), cx = it.x + it.w / 2, cy = it.y + it.h / 2; if (cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h) keys.add(it.k); }
      for (const n of st.notes) { const q = noteRect(n), cx = q.x + q.w / 2, cy = q.y + q.h / 2; if (cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h) keys.add('n:' + n.id); }
    }
    g.items = [...keys].map(itemByKey).filter(Boolean).map(it => ({ k: it.k, x0: it.x, y0: it.y, w: it.kind === 'c' && it.hand ? it.w : 0, h: it.kind === 'c' && it.hand ? it.h : 0 }));
    g.type = 'move';
    els.get(g.k)?.el.classList.remove('lifted');
    el.classList.add('moving');
  }
  /* one card carried out past the wall's window, over another window: that window says what letting go does there
     (the owner's R16; ctx.dropOver / ctx.drop in the shell), and the wall stops scrolling after the hand */
  // out: past the wall's edge, or over a window that stands above the wall there (a floating „Gra” over it: Opus Code's
  // hands, 16 Dec, carried a card onto it and nothing happened, because the hand was still inside the wall's rectangle)
  const outOne = (gg, p, e) => gg.items.length === 1 && gg.k.startsWith('c:') && (p.x < -6 || p.y < -6 || p.x > W + 6 || p.y > H + 6 || !!(e && c.overOther?.(e.clientX, e.clientY)));
  function moveTo(dx, dy, p, e) {
    const dwx = dx / cam.z, dwy = dy / cam.z;
    for (const it of g.items) live.set(it.k, { x: it.x0 + dwx, y: it.y0 + dwy, w: it.w, h: it.h });
    g.dwx = dwx; g.dwy = dwy;
    const main = itemByKey(g.k);
    if (e && c.dropOver && outOne(g, p, e)) { readout.hidden = true; c.dropOver(g.k.slice(2), e.clientX, e.clientY); paint(); return; }
    c.dropOver?.(null);
    if (wPolu) { g.cel = pole.cel(wx(p.x), wy(p.y), g.k); poleCelPokaz(celEl, g.cel, sx, sy, cam.z); }
    readout.hidden = false;
    readout.textContent = g.items.length > 1 ? t('Przesuwasz: {0}', tn(g.items.length, 'rzecz', 'rzeczy', 'rzeczy')) : t('Przesuwasz: {0}', main?.r ? main.r.short : main?.kind === 'n' ? t('notatkę') : t('ramkę'));
    if (g.cel) readout.textContent = t(POLE_MOWI[g.cel.strona], (q => !q ? '' : q.r ? q.r.short : q.n ? t('notatka') : q.f.label || t('Ramka'))(itemByKey(g.cel.k)));
    Object.assign(readout.style, { left: clamp(p.x + 16, 6, Math.max(6, W - readout.offsetWidth - 8)) + 'px', top: clamp(p.y + 18, 4, H - 34) + 'px' });
    edgePan(p);
    paint();
  }
  /* near the edge of the window the view follows the hand */
  function edgePan(p) {
    const m = 28, v = 9 / cam.z;
    let ddx = p.x < m ? -v : p.x > W - m ? v : 0, ddy = p.y < m ? -v : p.y > H - m ? v : 0;
    if (!ddx && !ddy) return;
    cam.cx += ddx; cam.cy += ddy; g.sx -= ddx * cam.z; g.sy -= ddy * cam.z;
  }
  function endMove(gg, cancel, e) {
    el.classList.remove('moving');
    // let go over another window: the card goes back to its place on the wall and that window takes the project
    if (!cancel && e && c.drop && outOne(gg, localXY(e), e) && c.drop(gg.k.slice(2), e.clientX, e.clientY)) { live.clear(); paint(); return; }
    c.dropOver?.(null); celEl.hidden = true;
    if (wPolu) { endPole(gg, cancel); return; }
    const moves = gg.items.map(it => ({ k: it.k, x: Math.round(it.x0 + (gg.dwx || 0)), y: Math.round(it.y0 + (gg.dwy || 0)) }));
    live.clear();
    if (cancel || (!gg.dwx && !gg.dwy)) { paint(); return; }
    const one = moves.length === 1 ? itemByKey(moves[0].k) : null;
    const label0 = one ? (one.r ? t('przesunięcie karty {0}', one.r.short) : one.kind === 'n' ? t('przesunięcie notatki') : t('przesunięcie ramki')) : t('przesunięcie {0}', tn(moves.length, 'rzeczy', 'rzeczy', 'rzeczy'));
    // the cards it was put down on step aside, in the same undo step (R9 below)
    const ustap = st.ustepuje === false ? [] : ustapienia(moves);
    moves.push(...ustap);
    const rosna = ustap.ramki || [];
    const label = ustap.length ? t('{0}; sąsiad ustąpił ({1})', label0, ustap.length) : label0;
    c.commit(label, () => {
      for (const m of moves) {
        if (m.k.startsWith('c:')) { const n = m.k.slice(2), sz = wallSizeOf(st, R[n], vm()), c0 = st.cards[n]; c0.x = m.x + sz.w / 2; c0.y = m.y + sz.h / 2; if (!m.ustap) delete c0.nowe; }
        else if (m.k.startsWith('n:')) { const n = st.notes.find(x => x.id === m.k.slice(2)); if (n) { n.x = m.x; n.y = m.y; } }
        else { const f = st.frames.find(x => x.id === m.k.slice(2)); if (f) { f.x = m.x; f.y = m.y; } }
      }
      // a family frame grows round a neighbour that had to step out of it (R9 below)
      for (const q of rosna) { const f = st.frames.find(x => x.id === q.id); if (f) Object.assign(f, { x: q.x, y: q.y, w: q.w, h: q.h }); }
    });
    c.save();
    // a crowded wall: a neighbour with nowhere to go stays under the card, and that is said (second line Muse, 16 Dec: silence)
    if (ustap.zostaly) jtoast(t('Nie było gdzie ustąpić: {0} pod kartą. Ctrl+Z cofa.', tn(ustap.zostaly, 'karta została', 'karty zostały', 'kart zostało')));
    // the neighbours glide to their new places instead of jumping (the next paint moves them)
    if (ustap.length && !ruchMniej()) {
      for (const m of ustap) els.get(m.k)?.el.classList.add('ustapil');
      setTimeout(() => { for (const m of ustap) els.get(m.k)?.el.classList.remove('ustapil'); }, 300);
    }
  }
  /* put down on the field: beside the one under the hand, or in its place; also into another family. The Wall under it does not know of it (30c-pole.js) */
  function endPole(gg, cancel) {
    const cel = gg.cel; live.clear(); if (cancel || !cel) { paint(); return; }
    const w = pole.poloz([gg.k, ...[...picked].filter(k => k !== gg.k && !k.startsWith('f:') && !gg.k.startsWith('f:') && k !== cel.k)], cel), n = itemByKey(gg.k); if (!w) { paint(); return; }
    c.commit(n?.r ? t('przesunięcie karty {0}', n.r.short) : n?.kind === 'n' ? t('przesunięcie notatki') : t('przesunięcie ramki'), () => { Object.assign(st.nad, w); }); c.save();
  }
  /* R9 „Sąsiad ustępuje”. His words 16 Nov: „dotykam inny lekko od jego dołu, to ten zamiast przesunąć się dorobine w gurę
     to leci w chuj dół pod ten moj, bez sensu, kontrintuicyjne”; sto-procent R9: „sąsiad reaguje odrobinę i sensownie”,
     „nic nie rusza się samo”. A card put down on other cards moves each of them to the nearest free place, the smallest
     step out of the way (a touch from below moves it a little up); nothing else moves, the notes stay where they are,
     and it is one undo step with the move. The Przestrzeń has the same rule under the same name; „Sąsiad stoi” lets
     cards lie on each other. A card in a family frame stays in it when there is room there; when there is not, the
     frame grows round its new place (a blind hand, 16 Dec: a card put down hard pushed its neighbour out under the frame,
     and the frame stayed as it was). */
  function ustapienia(moves) {
    const moved = new Map(moves.filter(m => m.k.startsWith('c:')).map(m => [m.k, m]));
    if (!moved.size) return [];
    const rect = k => { const it = itemByKey(k); if (!it) return null; const m = moved.get(k); return { k, x: m ? m.x : it.x, y: m ? m.y : it.y, w: it.w, h: it.h }; };
    const karty = REPOS.filter(placed).map(r => rect('c:' + r.name)).filter(Boolean);
    const niesione = karty.filter(a => moved.has(a.k));
    const zajete = [...karty, ...st.notes.map(n => ({ k: 'n:' + n.id, x: n.x, y: n.y, w: n.w, h: n.h }))];
    const GAP = 10;
    const nach = (a, b, m) => a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
    const ramki = st.showFrames === false ? [] : st.frames.map(f => ({ id: f.id, x: f.x, y: f.y, w: f.w, h: f.h }));
    const out = [], rosna = new Map();
    let zostaly = 0; // neighbours with no free place within reach: they stay under the card, and the hand is told
    for (const r of karty) {
      if (moved.has(r.k) || !niesione.some(n => nach(r, n, -1))) continue;
      const wolne = p => !zajete.some(b => b.k !== r.k && nach(p, b, GAP - 1));
      const odl = p => Math.hypot(p.x - r.x, p.y - r.y);
      // the family frame it stood in (the smallest one round its middle), and „inside it”, below the frame's name
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      const fr = ramki.filter(q => cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
      const wewnatrz = q => !fr || (q.x >= fr.x + 8 && q.y >= fr.y + 40 && q.x + q.w <= fr.x + fr.w - 8 && q.y + q.h <= fr.y + fr.h - 8);
      // every place to try, nearest first: the smallest steps out of the card put down, then rings round the old place
      const kand = [];
      for (const b of niesione) if (nach(r, b, -1)) kand.push({ x: b.x - r.w - GAP, y: r.y }, { x: b.x + b.w + GAP, y: r.y }, { x: r.x, y: b.y - r.h - GAP }, { x: r.x, y: b.y + b.h + GAP });
      for (let ring = 1; ring <= 30; ring++) { const d = ring * 20; for (let i = -ring; i <= ring; i++) kand.push({ x: r.x + i * 20, y: r.y - d }, { x: r.x + i * 20, y: r.y + d }, { x: r.x - d, y: r.y + i * 20 }, { x: r.x + d, y: r.y + i * 20 }); }
      const miejsca = kand.sort((a, b) => odl(a) - odl(b)).map(p => ({ ...r, ...p }));
      // the nearest free place in its frame, unless it is much farther than the nearest free place at all: then that small
      // step wins and the frame grows a little round it („odrobinę”; second line Muse, 16 Dec: a neighbour went 205 px
      // down under the card to stay in its frame; pod adresem the same day: 98 px sideways instead of 25 px up)
      const blisko = miejsca.find(wolne) || null, wRamce = fr ? miejsca.find(q => wolne(q) && wewnatrz(q)) : blisko;
      const cel = blisko && wRamce && odl(wRamce) <= Math.max(odl(blisko) * 2, odl(blisko) + 40) ? wRamce : blisko;
      if (!cel) { zostaly++; continue; }
      const m = { k: r.k, x: Math.round(cel.x), y: Math.round(cel.y), ustap: true };
      out.push(m);
      const i0 = zajete.findIndex(b => b.k === r.k);
      if (i0 >= 0) zajete[i0] = { ...zajete[i0], x: m.x, y: m.y };
      if (fr && !wewnatrz({ ...r, x: m.x, y: m.y })) {
        const x0 = Math.min(fr.x, m.x - 22), y0 = Math.min(fr.y, m.y - 58), x1 = Math.max(fr.x + fr.w, m.x + r.w + 22), y1 = Math.max(fr.y + fr.h, m.y + r.h + 22);
        Object.assign(fr, { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) });
        rosna.set(fr.id, fr);
      }
    }
    out.ramki = [...rosna.values()];
    out.zostaly = zostaly;
    return out;
  }
  function resizeTo(dx, dy, p) {
    const it = g.it0, z = cam.z, d = g.dir || 'se';
    const min = it.kind === 'c' ? 40 : it.kind === 'n' ? 60 : 120, minH = min * 0.7;
    let x = it.x, y = it.y, w = it.w, hh = it.h;
    if (d.includes('e')) w = clamp(it.w + dx / z, min, 2400);
    if (d.includes('s')) hh = clamp(it.h + dy / z, minH, 2400);
    if (d.includes('w')) { w = clamp(it.w - dx / z, min, 2400); x = it.x + it.w - w; }
    if (d.includes('n')) { hh = clamp(it.h - dy / z, minH, 2400); y = it.y + it.h - hh; }
    w = Math.round(w); hh = Math.round(hh); x = Math.round(x); y = Math.round(y);
    live.set(it.k, { x, y, w, h: hh });
    g.x = x; g.y = y; g.w = w; g.h = hh;
    readout.hidden = false;
    readout.textContent = it.kind === 'c' ? `${it.r.short}: ${w}×${hh} · ${t(LOD_NAME[wallLod(w * z, hh * z)])}` : `${w}×${hh}`;
    Object.assign(readout.style, { left: clamp(p.x + 16, 6, W - 240) + 'px', top: clamp(p.y + 18, 4, H - 34) + 'px' });
    paint();
  }
  function endResize(gg, cancel) {
    live.clear();
    if (cancel || !gg.w) { paint(); return; }
    const it = gg.it0;
    c.commit(it.kind === 'c' ? t('rozmiar karty {0}', it.r.short) : it.kind === 'n' ? t('rozmiar notatki') : t('rozmiar ramki'), () => {
      const x = gg.x ?? it.x, y = gg.y ?? it.y;
      if (it.kind === 'c') { const c0 = st.cards[it.r.name]; c0.w = gg.w; c0.h = gg.h; c0.x = x + gg.w / 2; c0.y = y + gg.h / 2; }
      else if (it.kind === 'n') Object.assign(it.n, { x, y, w: gg.w, h: gg.h });
      else Object.assign(it.f, { x, y, w: gg.w, h: gg.h });
    });
    c.save();
  }
  function bandTo(p) {
    const x0 = Math.min(p.x, g.sx), y0 = Math.min(p.y, g.sy), x1 = Math.max(p.x, g.sx), y1 = Math.max(p.y, g.sy);
    band.hidden = false;
    Object.assign(band.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
    g.box = { x0: wx(x0), y0: wy(y0), x1: wx(x1), y1: wy(y1) };
  }
  function endBand(gg) {
    band.hidden = true;
    if (!gg.box) return;
    const b = gg.box;
    const inside = it => it.x < b.x1 && it.x + it.w > b.x0 && it.y < b.y1 && it.y + it.h > b.y0;
    if (!gg.add) picked.clear();
    for (const r of REPOS.filter(placed)) { const it = cardRect(r); if (inside(it)) picked.add(it.k); }
    for (const n of st.notes) { const it = noteRect(n); if (inside(it)) picked.add(it.k); }
  }
  function miniJump(p) {
    const m = mini._map;
    if (!m) return;
    const r = mini.getBoundingClientRect(), b = el.getBoundingClientRect();
    const mx = p.x - (r.left - b.left), my = p.y - (r.top - b.top);
    cam.cx = m.ux + (mx - m.X0) / m.k; cam.cy = m.uy + (my - m.Y0) / m.k;
    paint();
  }
  /* two fingers: zoom around their middle, follow it */
  function startPinch() {
    if (g) { clearTimeout(g.timer); if (g.type === 'move') { live.clear(); el.classList.remove('moving'); } }
    const [a, b] = [...ptrs.values()];
    g = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, cam0: { ...cam } };
    c.busy(true);
    readout.hidden = true;
  }
  function pinchMove() {
    const [a, b] = [...ptrs.values()];
    if (!a || !b) return;
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const z = clamp(g.cam0.z * d / g.d0, WZMIN, WZMAX);
    const ax = (g.m0.x - W / 2) / g.cam0.z + g.cam0.cx, ay = (g.m0.y - H / 2) / g.cam0.z + g.cam0.cy; // world point that started under the fingers
    zCel = null;
    cam = { z, cx: ax - (m.x - W / 2) / z, cy: ay - (m.y - H / 2) / z };
    paint();
  }
  el.addEventListener('wheel', e => {
    e.preventDefault();
    const p = localXY(e);
    // a wheel that counts in lines or in pages counts as pixels, as in the windows and in the Przestrzeń (pages were left
    // out here: a second line on a letter, 16 Dec)
    const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1, dy = e.deltaY * k, dx = e.deltaX * k;
    if (e.ctrlKey || (prefs.wheel === 'zoom' && !e.shiftKey)) zoomPlynnie(zoomDokad() * Math.exp(-clamp(dy, -160, 160) * 0.0016), p.x, p.y);
    else { cam.cx += (e.shiftKey && !dx ? dy : dx) / cam.z; cam.cy += (e.shiftKey && !dx ? 0 : dy) / cam.z; paint(); saveCam(); }
  }, { passive: false });
  el.addEventListener('contextmenu', e => {
    if (e.target.closest('textarea, input')) return;
    e.preventDefault();
    if (g || ptrs.size || lastTouch > Date.now() - 900) return; // a finger holding a card: its own menu comes on release
    const what = classify(e.target), p = localXY(e);
    if (what.kind === 'item' || what.kind === 'noteBody') { if (!picked.has(what.k)) pick(what.k, false); itemMenu(what.k, null, { x: e.clientX, y: e.clientY }, skladPod(e.target)); }
    // inside a frame (a family, after „Ułóż według rodzin”): that frame's menu, not the bare wall's (Opus Code's hands, 16 Dec)
    else if (what.frame) frameHereMenu(what.frame, { x: e.clientX, y: e.clientY }, wx(p.x), wy(p.y));
    else wallHereMenu(null, { x: e.clientX, y: e.clientY }, wx(p.x), wy(p.y));
  });
  /* keys: 0 fits, + and − zoom, arrows nudge what is picked (one undo step per burst), Delete removes notes and frames */
  let nudge = null, ptr = null, spacja = false;
  // Space held over the wall turns the left button into the hand (cursor „grab”), as in Photoshop; let go, it is the left again
  const spacjaZ = on => { if (spacja === on) return; spacja = on; el.classList.toggle('spacja', on); };
  /* the keys belong to the wall the hand is over, as every key in Blender belongs to the area under the pointer (a blind
     hand, 16 Dec: Space held over the wall without a click first drew a selection band, Shift+A did nothing); with the hand
     over no window, to the wall holding the keyboard; never while writing, with a menu open, or for a control reached
     with Tab (it keeps its own Space and Enter). The keys that change things (arrows, Delete, Backspace, Enter) stay
     with the click: they mean something in the window holding the keyboard too (second line, 16 Dec) */
  const moje = (e, poKliku) => {
    const tg = e.target, ae = document.activeElement;
    if (!el.isConnected || openPop || /^(input|textarea|select)$/i.test(tg?.tagName || '') || tg?.isContentEditable) return false;
    if (poKliku) return el.contains(ae);
    if ((e.key === ' ' || e.key === 'Enter') && ae && ae !== el && ae.matches?.(':focus-visible') && ae.matches('button, a[href], [role="button"], [role="radio"], [role="menuitem"], summary')) return false;
    const pod = document.elementFromPoint(pointer.x, pointer.y);
    if (pod && el.contains(pod)) return true;
    if (!el.contains(ae)) return false;
    const w = pod?.closest('.win');
    return !w || w === el.closest('.win');
  };
  const naSpacje = e => { if (e.code === 'Space' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && moje(e)) { e.preventDefault(); spacjaZ(true); } };
  const poSpacji = e => { if (e.code === 'Space') spacjaZ(false); };
  const bezSpacji = () => spacjaZ(false);
  document.addEventListener('keydown', naSpacje, true);
  document.addEventListener('keyup', poSpacji, true);
  addEventListener('blur', bezSpacji);
  el.addEventListener('blur', () => { spacjaZ(false); el.classList.remove('reka'); });
  el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); ptr = { x: e.clientX - r.left, y: e.clientY - r.top }; });
  // what is picked brought to the whole window (Maya's F, Blender's numpad .); with nothing picked: everything
  function zoomToPicked() {
    const its = [...picked].map(itemByKey).filter(Boolean);
    if (!its.length) { fit(true); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of its) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); }
    zoomToRect({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  // everything on the wall picked (the band's kinds: cards and notes); Blender's A pressed again lets them all go
  function wszystko(przelacz) {
    const all = [...REPOS.filter(placed).map(r => 'c:' + r.name), ...st.notes.map(n => 'n:' + n.id)];
    const juz = all.length && all.every(k => picked.has(k));
    picked.clear();
    if (!(przelacz && juz)) for (const k of all) picked.add(k);
    paint();
  }
  const naKlawisz = e => {
    const k = e.key;
    if (!moje(e, /^(Arrow(Left|Right|Up|Down)|Delete|Backspace|Enter)$/.test(k))) return;
    // pick all as in Photoshop and Illustrator (Ctrl+A, not the page's text: a blind hand, 16 Dec) and Blender (A);
    // Illustrator's Ctrl+Shift+A lets go of all
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'a' || k === 'A')) { e.preventDefault(); if (e.shiftKey) { picked.clear(); paint(); } else wszystko(false); return; }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && (k === 'a' || k === 'A')) { e.preventDefault(); wszystko(true); return; }
    // Photoshop's Ctrl+1: true size, where the hand is
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k === '1') { e.preventDefault(); zoomAt(1, ptr?.x, ptr?.y); return; }
    // the rest is the wall's only without Ctrl, Cmd or Alt: with them the keys stay the browser's and the shell's (second line
    // Muse, 16 Dec: over the wall Ctrl+0 fitted the wall instead of the page's zoom, Ctrl+Backspace removed the picked notes,
    // Alt+← moved cards instead of going back)
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === '0' || k === 'Home') { e.preventDefault(); fit(true); return; }
    /* Blender and Photoshop under the hand (his 15 Dec 23:28: „takie sprytne hotkeye i czesto uzywane warto inspirować się
       od blendera, photoshopa, ilustratora”): F or . brings what is picked to the whole window, Shift+A opens „add” where
       the pointer is, F2 renames the picked frame or writes in the picked note */
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if ((k === 'f' || k === 'F' || k === '.') && !e.shiftKey) { e.preventDefault(); zoomToPicked(); return; }
      if ((k === 'a' || k === 'A') && e.shiftKey) {
        e.preventDefault();
        const p = ptr || { x: W / 2, y: H / 2 }, r = el.getBoundingClientRect();
        wallHereMenu(null, { x: r.left + p.x, y: r.top + p.y }, wx(p.x), wy(p.y));
        return;
      }
      if (k === 'F2' && picked.size === 1) {
        const one = [...picked][0];
        if (one.startsWith('f:')) { e.preventDefault(); e.stopPropagation(); renameFrame(one.slice(2)); return; }
        if (one.startsWith('n:')) {
          e.preventDefault(); e.stopPropagation();
          const ta = el.querySelector(`[data-k="${CSS.escape(one)}"] textarea`);
          if (ta) { ta.focus(); return; }
          // a note too small to write in: brought up to a size that writes, round its middle, then written in (second line
          // Muse, 16 Dec: F2 on a small note renamed the window)
          const it = itemByKey(one);
          if (it) { const z1 = Math.max(cam.z, 96 / it.w, 68 / it.h); zoomAt(z1, sx(it.x + it.w / 2), sy(it.y + it.h / 2)); }
          // notes are drawn anew within a few frames (a budget per frame, R14): the text field is waited for
          let proby = 12;
          const pisz = () => { const t1 = el.querySelector(`[data-k="${CSS.escape(one)}"] textarea`); if (t1) t1.focus(); else if (--proby > 0) requestAnimationFrame(pisz); };
          requestAnimationFrame(pisz);
          return;
        }
      }
    }
    if (k === '9') { e.preventDefault(); fit(true, true); return; }
    if (k === '+' || k === '=') { e.preventDefault(); zoomPlynnie(zoomDokad() * 1.25); return; }
    if (k === '-' || k === '_') { e.preventDefault(); zoomPlynnie(zoomDokad() / 1.25); return; }
    if (k === 'Escape' && picked.size) { picked.clear(); paint(); return; }
    if ((k === 'Delete' || k === 'Backspace') && picked.size) { e.preventDefault(); removePicked(); return; }
    if (k === 'Enter') { const card = e.target.closest('.wc'); if (card) clickItem(card.dataset.k, false); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (!dir || !picked.size) return;
    e.preventDefault();
    if (wPolu) { const u = picked.size === 1 && pole.sasiad([...picked][0], dir); if (u) { c.commit(t('przesunięcie na nadmuchanej Ścianie'), () => { st.nad.u = u; }); c.save(); } return; }
    const step = e.shiftKey ? 40 : 8;
    if (!nudge) nudge = { items: [...picked].map(itemByKey).filter(Boolean).map(it => ({ k: it.k, x0: it.x, y0: it.y, w: it.kind === 'c' && it.hand ? it.w : 0, h: it.kind === 'c' && it.hand ? it.h : 0 })), dx: 0, dy: 0 };
    nudge.dx += dir[0] * step; nudge.dy += dir[1] * step;
    for (const it of nudge.items) live.set(it.k, { x: it.x0 + nudge.dx, y: it.y0 + nudge.dy, w: it.w, h: it.h });
    paint();
    clearTimeout(nudge.t);
    nudge.t = setTimeout(() => { const n0 = nudge; nudge = null; endMove({ items: n0.items, dwx: n0.dx, dwy: n0.dy }, false); }, 700);
  };
  document.addEventListener('keydown', naKlawisz, true);
  c.onDispose(() => { document.removeEventListener('keydown', naKlawisz, true); document.removeEventListener('keydown', naSpacje, true); document.removeEventListener('keyup', poSpacji, true); removeEventListener('blur', bezSpacji); });

  /* ---- things Jozz adds ---- */
  function addNote(x, y, text = '') {
    const id = noteNew(text), w = 220, hh = 150;
    const duza = wPolu && pole.najwieksza(), miejsce = duza && naScianie(() => wolneObok({ w, h: hh }, itemByKey(duza.k))); if (miejsce) { x = miejsce.x + w / 2; y = miejsce.y + 20; }
    if (x == null) { x = cam.cx; y = cam.cy; }
    const pw = duza && pole.dodaj('n:' + id, duza);
    c.commit(t('nowa notatka na ścianie'), () => { if (pw) Object.assign(st.nad, pw); if (miejsce && miejsce.f) { const f = st.frames.find(q => q.id === miejsce.f.id); if (f) Object.assign(f, miejsce.rama); } st.notes.push({ id, x: Math.round(x - w / 2), y: Math.round(y - 20), w, h: hh, tone: 'zolty' }); });
    c.save();
    picked.clear(); picked.add('n:' + id);
    paint();
    // the new note takes the typing at once (a blind hand, 16 Dec: its first words were lost): found by its key in the page,
    // because the wall may be drawn anew by the step that put the note in
    const focusNew = (tries = 8) => { const ta = document.querySelector(`.wall2 [data-k="n:${id}"] textarea`); if (ta) ta.focus({ preventScroll: true }); else if (tries > 0) requestAnimationFrame(() => focusNew(tries - 1)); };
    requestAnimationFrame(() => focusNew());
  }
  /* on the Wall itself: the nearest free place beside a thing, in its family when it has one */
  function wolneObok(a, b) {
    const ramy = st.showFrames === false ? [] : st.frames.map(frameRect), bb = wallBBox(st, vm()); b = b || { x: bb.x, y: bb.y + bb.h, w: 1, h: 1 }; const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const f = ramy.filter(q => cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h).sort((p, q) => p.w * p.h - q.w * q.h)[0] || null, q = poleWolne(a, b, f, [...REPOS.filter(placed).map(cardRect), ...st.notes.map(noteRect)], ramy); return { ...q, f: q.rama && f ? f.f : null };
  }
  function addFrame(x, y) {
    const ks = [...picked].map(itemByKey).filter(it => it && it.kind !== 'f'); let u = null;
    let fr;
    if (wPolu) fr = { id: 'f' + uid(), x: 0, y: 0, w: 440, h: 300, label: t('Nowa ramka'), tone: '' }, u = pole.grupa(ks.map(it => it.k), 'f:' + fr.id);
    else if (ks.length) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const it of ks) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); }
      fr = { id: 'f' + uid(), x: Math.round(x0 - 22), y: Math.round(y0 - 58), w: Math.round(x1 - x0 + 44), h: Math.round(y1 - y0 + 80), label: t('Nowa ramka'), tone: '' };
    } else {
      if (x == null) { x = cam.cx; y = cam.cy; }
      fr = { id: 'f' + uid(), x: Math.round(x - 220), y: Math.round(y - 150), w: 440, h: 300, label: t('Nowa ramka'), tone: '' };
    }
    c.commit(t('nowa ramka'), () => { st.showFrames = true; if (u) { delete fr.x; delete fr.y; delete fr.w; delete fr.h; Object.assign(st.nad, u, { ramy: [...arr(st.nad.ramy), fr] }); } else st.frames.push(fr); });
    c.save();
    picked.clear(); picked.add('f:' + fr.id);
    paint();
    setTimeout(() => (WALLS.get(c.id) || api).nazwij(fr.id), wPolu ? 420 : 60); // the step may have drawn the wall anew: the name is asked for where the frame stands now, not where its first drawing was
  }
  function renameFrame(id) {
    const f = (itemByKey('f:' + id) || {}).f, e0 = els.get('f:' + id);
    if (!f || !e0) return;
    promptPop(e0.el.querySelector('.wf-lab'), t('Nazwa ramki'), f.label, v => { c.commit(t('nazwa ramki'), () => { f.label = v || t('Ramka'); }); c.save(); paint(); });
  }
  function removePicked() {
    const ns = [...picked].filter(k => k.startsWith('n:')), fs = [...picked].filter(k => k.startsWith('f:'));
    if (!ns.length && !fs.length) { jtoast(t('Karty projektów zostają na ścianie; usunąć możesz notatki i ramki.')); return; }
    for (const k of ns) { const n = st.notes.find(x => x.id === k.slice(2)); if (n) toTrash('wallnote', noteTitle(noteText(n.id)) || t('notatka'), { win: c.id, note: n }); }
    c.commit(ns.length && fs.length ? t('usunięcie notatek i ramek') : ns.length ? t('notatka ze ściany do kosza') : t('usunięcie ramki'), () => {
      st.notes = st.notes.filter(n => !picked.has('n:' + n.id));
      st.frames = st.frames.filter(f => !picked.has('f:' + f.id)); if (wPolu && st.nad.ramy) st.nad.ramy = st.nad.ramy.filter(f => !picked.has('f:' + f.id));
    });
    c.save();
    picked.clear();
    paint();
    if (ns.length) jtoast(t('Notatka jest w koszu.'), { label: t('Cofnij'), act: () => undo() });
  }
  function tone(k, v) {
    c.commit(t('kolor'), () => { const it = itemByKey(k); if (it?.n) it.n.tone = v; if (it?.f) it.f.tone = v; });
    c.save(); paint();
  }
  function drawT() {
    if (tBox.classList.contains('zw')) { tIn.replaceChildren(); return; }
    // the control holding the keyboard is found again after the panel is drawn anew (second line Muse, 16 Dec: a choice
    // made with the keyboard lost the keyboard)
    const bylo = (tIn.contains(document.activeElement) ? document.activeElement.dataset.f : null) || WALL_T_FOKUS.get(c.id) || null;
    WALL_T_FOKUS.delete(c.id);
    const klawiatura = e => { if (document.activeElement === e.currentTarget && e.currentTarget.dataset.f) WALL_T_FOKUS.set(c.id, e.currentTarget.dataset.f); };
    const narz = (ic, label, hint, act) => h('button', { class: 'wt-b', type: 'button', onclick: act }, icon(ic, 14), h('span', { text: label }), hint ? h('kbd', { text: hint }) : null);
    tIn.replaceChildren(
      h('h3', { class: 'wt-h', text: t('Co pokazują karty') }),
      ...skladRzedy(SKLAD, st.sklad, skladUstaw, klawiatura),
      // close up a card becomes the project's whole card (O4), and these rules end there (second line Muse, 16 Dec)
      h('p', { class: 'wt-tip', text: t('Z bliska karta staje się całą kartą projektu; te reguły są dla mniejszych kart.') }),
      h('button', { class: 'wt-b wt-reset', type: 'button', disabled: !st.sklad, onclick: () => { c.commit(t('karty: jak na początku'), () => { delete st.sklad; }); c.save(); paint(); drawT(); } }, icon('reset', 14), h('span', { text: t('Wszystko „gdy się zmieści”') })),
      h('h3', { class: 'wt-h', text: t('Ściana') }),
      narz('note', t('Nowa notatka'), t('dwuklik'), () => addNote()),
      narz('frame', t('Nowa ramka'), null, () => addFrame()),
      h('div', { class: 'wt-row' }, h('span', { class: 'wt-l', text: t('Sąsiad') }),
        h('div', { class: 'wt-seg', role: 'radiogroup', 'aria-label': t('Sąsiad') }, [[true, 'ustępuje'], [false, 'stoi']].map(([v, label]) =>
          h('button', { type: 'button', role: 'radio', 'data-f': 'sasiad:' + v, 'aria-checked': String((st.ustepuje !== false) === v), class: (st.ustepuje !== false) === v ? 'on' : '',
            title: v ? t('Karta położona na innej odsuwa ją na najbliższe wolne miejsce.') : t('Karty mogą na siebie nachodzić.'),
            onclick: e => { if ((st.ustepuje !== false) === v) return; klawiatura(e); c.commit(v ? t('sąsiad ustępuje') : t('sąsiad stoi'), () => { st.ustepuje = v; }); c.save(); drawT(); } }, t(label))))),
      narz('fit', t('Pokaż wszystko'), 'Home', () => fit(true)),
      narz('plus', t('Przybliż zaznaczone'), 'F', () => zoomToPicked()),
      h('p', { class: 'wt-tip', text: t('Shift+A dodaje przy kursorze · Spacja z lewym przesuwa widok · T chowa ten panel') }));
    if (bylo) requestAnimationFrame(() => { if (tIn.isConnected) tIn.querySelector(`[data-f="${CSS.escape(bylo)}"]`)?.focus({ preventScroll: true }); });
  }
  if (typeof MutationObserver === 'function') { const moT = new MutationObserver(drawT); moT.observe(tBox, { attributes: true, attributeFilter: ['class'] }); c.onDispose(() => moT.disconnect()); }
  drawT();
  // one part's rule for every card of this wall (O9): an undo step, then every card on screen is drawn again
  function skladUstaw(k, v) {
    const name = t(SKLAD.find(x => x[0] === k)?.[1] || k), label = t(SKLAD_STAN.find(x => x[0] === v)?.[1] || v);
    c.commit(t('karty: {0} — {1}', name, label), () => { const sk = (st.sklad ||= {}); if (v === 'miesci') delete sk[k]; else sk[k] = v; if (!Object.keys(sk).length) delete st.sklad; });
    c.save(); paint(); drawT();
  }
  function itemMenu(k, anchor, at, czesc) {
    const it = itemByKey(k);
    if (!it) return;
    if (it.kind === 'c') {
      const r = it.r;
      openMenu(anchor, [
        ...(czesc ? [...skladMenu(st.sklad, czesc, skladUstaw), { sep: true }] : []),
        { head: r.short },
        { label: t('Karta projektu'), icon: 't_karta', act: () => { c.select(r.name); c.openType('karta', { free: true }); } },
        // the same "Zagraj" as everywhere (v6 opened a new browser tab from here): the game window, Shift-version beside
        r.pages && r.life !== 'zakończone' ? { label: t('Zagraj'), icon: 'play', act: () => { if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r)); } } : null,
        r.pages && r.life !== 'zakończone' && gamesInWindow() && !B.tylkoWKarcie(r) ? { label: t('Zagraj w nowym oknie obok'), icon: 'play', act: () => { if (B.HOOK.play?.(r, { beside: true }) !== true) B.openUrl(B.adresGry(r)); } } : null,
        typeof chceZagrac === 'function' ? chceZagrac(r.name, at, n => c.select(n)) : null, // nothing to play: the wish, written
        // as at the Przestrzeń's tiles: a right click in a picked card speaks of all the picked ones
        picked.size > 1 && picked.has(k) ? wordAt([...picked].filter(x => x.startsWith('c:')).map(x => x.slice(2)), 'zaznaczone', at) : wordAt([r.name], 'rzecz', at),
        r.url ? { label: t('Otwórz na GitHubie'), icon: 'ext', act: () => B.openUrl(r.url) } : null,
        { sep: true },
        it.hand ? { label: t('Rozmiar z miary'), desc: t('oddaj rozmiar mierze „{0}”', t(WALL_DRV.find(d => d[0] === st.size)?.[1] || '')), icon: 'reset', act: () => { c.commit(t('rozmiar karty {0} z miary', r.short), () => { const c0 = st.cards[r.name]; delete c0.w; delete c0.h; }); c.save(); paint(); } } : null,
        picked.size > 1 ? { label: t('Ramka wokół zaznaczonych'), icon: 'frame', act: () => addFrame() } : { label: t('Ramka wokół tej karty'), icon: 'frame', act: () => addFrame() },
        // on a part (the chart, the numbers…) its choice stands at the top; anywhere else on the card the left panel shows all
        czesc ? null : { label: t('Co pokazują karty: skład kart'), icon: 'grid4', hint: 'T', act: () => { if (panelT && tBox.classList.contains('zw')) panelT.przelacz(); } },
      ], at);
      return;
    }
    const items = [{ head: it.kind === 'n' ? t('Notatka') : (it.f.label || t('Ramka')) }];
    if (it.f === SPI) { openMenu(anchor, [{ head: t('Śpiące') }, { label: t('Śpiące z powrotem w rodzinach'), icon: 'reset', act: () => { c.commit(t('śpiące z powrotem w rodzinach'), () => { delete st.nad.spiace; delete st.nad.u; }); c.save(); } }], at); return; }
    if (it.kind === 'f') items.push({ label: t('Zmień nazwę'), icon: 'pencil', act: () => renameFrame(it.f.id) },
      { label: t('Dopasuj do zawartości'), icon: 'fit', act: () => fitFrame(it.f) });
    const tones = it.kind === 'f' ? ['', ...TONES] : TONES;
    items.push({ sep: true }, { head: t('Kolor') }, ...tones.map(v => ({ label: v ? t(TONE_NAMES[v]) : t('bez koloru'), checked: ((it.kind === 'n' ? it.n.tone : it.f.tone) || '') === v, act: () => tone(k, v) })));
    items.push({ sep: true }, { label: it.kind === 'n' ? t('Do kosza') : t('Usuń ramkę (karty zostają)'), icon: 'trash', danger: true, act: () => { picked.clear(); picked.add(k); removePicked(); } });
    openMenu(anchor, items, at);
  }
  function fitFrame(f) { return naScianie(() => fitFrame1(f)); }
  function fitFrame1(f) {
    const inside = REPOS.filter(placed).map(cardRect).filter(it => { const cx = it.x + it.w / 2, cy = it.y + it.h / 2; return cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h; });
    if (!inside.length) { jtoast(t('W tej ramce nie ma kart.')); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const it of inside) { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); }
    c.commit(t('ramka dopasowana'), () => Object.assign(f, { x: Math.round(x0 - 22), y: Math.round(y0 - 58), w: Math.round(x1 - x0 + 44), h: Math.round(y1 - y0 + 80) }));
    c.save(); paint();
  }
  /* a word to the agents at projects on the wall: the same window as the flag and Ctrl+. (55-feedback.js), pinned in the
     house to those projects, standing where the hand right-clicked; the Przestrzeń has it at its tiles and families, the
     wall did not (Opus Code's hands, 16 Dec) */
  const wordAt = (names, rodzaj, at) => slowoPrzyProjektach(names, rodzaj, at, n => c.select(n));
  // a frame (a family) brought to the whole window, as the Przestrzeń's „Przybliż tę rodzinę”
  function zoomToRect(b) {
    zCel = null;
    const m = 40, z = clamp(Math.min((W - m * 2) / Math.max(1, b.w), (H - m * 2) / Math.max(1, b.h)), WZMIN, WZMAX);
    const to = { cx: b.x + b.w / 2, cy: b.y + b.h / 2, z };
    if (ruchMniej()) { cam = to; paint(); saveCam(); return; }
    const from = { ...cam }, t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 260), e = 1 - (1 - k) ** 3; cam = { cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, z: from.z + (to.z - from.z) * e }; paint(); if (k < 1) requestAnimationFrame(step); else saveCam(); };
    requestAnimationFrame(step);
  }
  // a right click inside a frame: what is in it, then the wall's own things at that point
  function frameHereMenu(k, at, x, y) {
    const it = itemByKey(k);
    if (!it) { wallHereMenu(null, at, x, y); return; }
    const f = it.f, b = frameRect(f);
    const inside = REPOS.filter(placed).map(cardRect).filter(cr => { const cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2; return cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h; });
    openMenu(null, [
      { head: (f.label || t('Ramka')) + (inside.length ? ' · ' + inside.length : '') },
      inside.length ? { label: t('Zaznacz wszystko w ramce'), desc: t('potem ciągnięcie niesie je razem'), act: () => { picked.clear(); for (const cr of inside) picked.add(cr.k); paint(); } } : null,
      inside.length ? { label: t('Przybliż tę ramkę'), desc: t('0 wraca do całości'), icon: 'fit', act: () => zoomToRect(b) } : null,
      inside.length ? wordAt(inside.map(cr => cr.r.name), 'ramka', at) : null,
      { sep: true },
      { label: t('Nowa notatka tutaj'), icon: 'note', hint: t('dwuklik'), act: () => addNote(x, y) },
      { label: t('Zmień nazwę ramki'), icon: 'pencil', act: () => renameFrame(f.id) },
      { label: t('Dopasuj ramkę do zawartości'), icon: 'fit', act: () => fitFrame(f) },
      { label: t('Kolor i usuwanie ramki…'), icon: 'frame', sub: bb => itemMenu(k, bb) },
      { sep: true },
      { label: t('Pokaż wszystko'), icon: 'fit', hint: '0', act: () => fit(true) },
    ], at);
  }
  function wallHereMenu(anchor, at, x, y) {
    openMenu(anchor, [
      { head: t('Ściana') },
      { label: t('Nowa notatka tutaj'), icon: 'note', hint: t('dwuklik'), act: () => addNote(x, y) },
      { label: t('Nowa ramka tutaj'), icon: 'frame', act: () => addFrame(x, y) },
      { sep: true },
      { label: t('Pokaż wszystko'), icon: 'fit', hint: '0', act: () => fit(true) },
      { label: t('Ułóż…'), icon: 'grid4', sub: b => arrangeMenu(b, c) },
    ], at);
  }

  const api = { nazwij: id => renameFrame(id), panelT: () => panelT?.przelacz(), sklad: skladUstaw, paint: () => paint(), fit: () => fit(true), addNote: () => addNote(), addFrame: () => addFrame(), zoomBy: f => zoomAt(cam.z * f), picked, cam: () => cam, setCam: c1 => { cam = { ...cam, ...c1 }; paint(); saveCam(); }, aspect: () => (W && H ? W / H : 1.6) };
  WALLS.set(c.id, api);
  c.onSel(name => { const k = 'c:' + name; if (!(picked.size === 1 && picked.has(k))) { if (![...picked].some(x => x === k)) { picked.clear(); picked.add(k); } } paint(); });
  /* A wall drawn again in the same field (Ctrl+Z, a reload, the map let down) does not move under his eyes because of a card he had put further out: it moves only when something would not be seen
     (25 Dec, found by going to the map and back: every card stood 22 px beside its place) */
  let swieza = true; const bezZmian = () => { const v = widok(), bb = wallBBox(st, vm()); return !!v && Array.isArray(v.wh) && v.wh[0] === W && v.wh[1] === H && sx(bb.x) >= 0 && sy(bb.y) >= 0 && sx(bb.x + bb.w) <= W && sy(bb.y + bb.h) <= H; };
  const ro = new ResizeObserver(() => {
    const nw = el.clientWidth, nh = el.clientHeight;
    if (!nw || !nh) return;
    // still the view the last „show everything” gave (no pan or zoom since): it shows everything again at the new size,
    // so a panel opened with N or T never cuts off a column of cards (a blind hand, 16 Dec)
    const calosc = jestCalosc();
    W = nw; H = nh;
    if (pending) { pending = false; wallPrepare(st, W / H < 0.8 ? clamp(W / H * 0.7, 0.4, 0.7) : W / H); c.save(); cam = null; }
    if (!cam) { cam = fitCam(false, true); fitBy = { ...cam, all: false, sam: true }; saveCam(); }
    else if (calosc && !(swieza && bezZmian())) { cam = fitCam(fitBy.all, fitBy.sam); fitBy = { ...cam, all: fitBy.all, sam: fitBy.sam }; saveCam(); }
    swieza = false; paintNow();
  });
  ro.observe(el);
  const onTheme = () => paint();
  const mo = new MutationObserver(onTheme);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-jk', 'data-theme', 'data-life'] });
  c.onDispose(() => { const pm = POLE_PAM.get(c.id); if (pm) pm.zeszla = performance.now(); ro.disconnect(); mo.disconnect(); clearTimeout(camT); if (nudge) clearTimeout(nudge.t); cancelAnimationFrame(painting); if (WALLS.get(c.id) === api) WALLS.delete(c.id); });
}

function arrangeMenu(anchor, c) {
  const st = c.win.st;
  const go = (kind, label) => {
    const a = WALLS.get(c.id)?.aspect() || 1.6;
    let aside = 0;
    c.commit(label, () => { wallApplyArrangement(st, wallArrange(st, kind, a)); if (st.nad) { delete st.nad.u; delete st.nad.dom; delete st.nad.ramy; } aside = wallNotesAside(st); });
    c.save(); setTimeout(() => WALLS.get(c.id)?.fit(), 40);
    if (aside) jtoast(t('Notatki, które zasłoniłyby karty, stoją teraz z prawej ({0}).', aside), { label: t('Cofnij'), act: () => undo() });
  };
  openMenu(anchor, [
    ...(st.nad && st.nad.on ? [{ head: t('Nadmuchana Ściana') }, { label: t('Nadmuchaj od nowa'), desc: t('miejsca, wielkości i rodziny prosto ze Ściany; to, co zrobiłeś tu ręką, odchodzi (Ctrl+Z oddaje)'), icon: 'nadmuchaj', disabled: !st.nad.u, act: () => { c.commit(t('nadmuchanie od nowa'), () => { delete st.nad.u; delete st.nad.dom; delete st.nad.ramy; }); c.save(); } },
      { label: t('Śpiące w jednej grupie'), desc: t('projekty bez ruchu od miesięcy schodzą razem na bok, a żywe rosną; układ liczy się od nowa'), icon: 'layers', checked: !!st.nad.spiace, act: () => { c.commit(st.nad.spiace ? t('śpiące z powrotem w rodzinach') : t('śpiące w jednej grupie'), () => { if (st.nad.spiace) delete st.nad.spiace; else st.nad.spiace = 1; delete st.nad.u; }); c.save(); } }, { sep: true }] : []),
    { head: t('Ułóż karty od nowa') },
    { note: t('Karty zmienią miejsca (Ctrl+Z cofa). Rozmiary ustawione ręką, Twoje ramki i notatki zostają; tylko notatka, która zasłoniłaby kartę, przesunie się w bok.') },
    { label: t('Według rodzin'), desc: t('ramka dla każdej rodziny, najżywsze pierwsze'), icon: 'frame', act: () => go('rodziny', t('ułożenie ściany według rodzin')) },
    { label: t('Według życia'), desc: t('żywe, stygnące, uśpione…'), icon: 'layers', act: () => go('zycie', t('ułożenie ściany według życia')) },
    { label: t('Według świeżości'), desc: t('siatka od ostatnio ruszanych'), icon: 'grid4', act: () => go('swiezosc', t('ułożenie ściany według świeżości')) },
    { sep: true },
    { label: t('Rozsuń nachodzące karty'), desc: t('karty i notatki, tylko tyle, ile trzeba; reszta stoi'), icon: 'spread', act: () => { let n = 0; c.commit(t('rozsunięcie kart'), () => { n = wallSeparate(st); return n ? undefined : false; }); c.save(); jtoast(n ? t('Rozsunięte: {0}.', tn(n, 'rzecz', 'rzeczy', 'rzeczy')) : t('Nic na siebie nie nachodzi.')); } },
  ]);
}
function wallViewMenu(anchor, c) {
  const st = c.win.st, api = WALLS.get(c.id);
  const flip = (k, label) => { c.commit(label, () => { st[k] = st[k] === false ? true : !st[k]; }); c.save(); };
  openMenu(anchor, [
    { head: t('Widok ściany') },
    { label: t('Pokaż wszystko'), icon: 'fit', hint: '0', act: () => api?.fit() },
    { label: t('Rozmiar kart według'), desc: t(WALL_DRV.find(x => x[0] === (st.size || 'a28'))[1]), sub: b => openMenu(b, [{ head: t('Rozmiar kart według') },
      ...WALL_DRV.map(([v, tx]) => ({ label: t(tx), checked: (st.size || 'a28') === v, act: () => { c.commit(t('rozmiar kart według: {0}', t(tx)), () => { st.size = v; if (st.nad && st.nad.u) st.nad.u = poleBezP(st.nad.u); }); c.save(); } }))]) },
    { sep: true },
    { label: t('Ramki'), checked: st.showFrames !== false, act: () => flip('showFrames', st.showFrames !== false ? t('ukrycie ramek') : t('pokazanie ramek')) },
    { label: t('Powiązania (lekcje)'), desc: t('co przeszło z projektu do projektu'), checked: !!st.links, act: () => flip('links', st.links ? t('ukrycie powiązań') : t('pokazanie powiązań')) },
    { label: t('Sąsiad ustępuje'), desc: t('karta położona na innej odsuwa ją na najbliższe wolne miejsce'), checked: st.ustepuje !== false, act: () => { const v = st.ustepuje === false; c.commit(v ? t('sąsiad ustępuje') : t('sąsiad stoi'), () => { st.ustepuje = v; }); c.save(); } },
    { label: t('Mapka w rogu'), checked: st.mini !== false, act: () => flip('mini', st.mini !== false ? t('ukrycie mapki') : t('pokazanie mapki')) },
    { label: t('Panel: skład kart i narzędzia'), icon: 'grid4', hint: 'T', act: () => api?.panelT() },
    { label: t('Co pokazują karty…'), icon: 'eye', desc: t('każda część: zawsze, gdy się zmieści, nigdy; prawy klik na części karty robi to samo'), sub: b => openMenu(b, [
      { head: t('Co pokazują karty') },
      ...SKLAD.map(([k, name]) => ({ label: t(name), desc: t(SKLAD_STAN.find(x => x[0] === skl(st.sklad, k))[1]), sub: b2 => openMenu(b2, skladMenu(st.sklad, k, (k1, v) => api?.sklad(k1, v))) })),
      { sep: true },
      { label: t('Wszystko „gdy się zmieści”'), icon: 'reset', disabled: !st.sklad, act: () => { c.commit(t('karty: jak na początku'), () => { delete st.sklad; }); c.save(); api?.paint(); } },
    ]) },
    { sep: true },
    { label: t('Nowa ramka'), desc: t('wokół zaznaczonych albo na środku'), icon: 'frame', act: () => api?.addFrame() },
  ]);
}
function wallCtx(c) {
  const st = c.win.st;
  // a phone's head has room for three signs; what decides the size of the cards is in „Widok” there (24 Dec 2026: the choice was cut in half and the signs stood behind the edge)
  const sel = h('select', { class: 'jk-sel-in', 'aria-label': t('Rozmiar kart według'),
    onchange: e => { c.commit(t('rozmiar kart według: {0}', e.target.selectedOptions[0].text), () => { st.size = e.target.value; if (st.nad && st.nad.u) st.nad.u = poleBezP(st.nad.u); }); c.save(); } },
    WALL_DRV.map(([v, tx]) => h('option', { value: v, selected: (st.size || 'a28') === v, text: t(tx) })));
  return [nadPrzycisk(c), mapaPrzycisk(c), ...(c.phone ? [] : [h('label', { class: 'jk-ctl' }, h('span', { text: t('Rozmiar:') }), sel)]),
    h('button', { class: 'jk-tb', type: 'button', title: t('Ułóż karty od nowa: według rodzin, życia albo świeżości'), onclick: e => arrangeMenu(e.currentTarget, c) }, icon('grid4', 13), h('span', { class: 'lab', text: t('Ułóż…') })),
    h('button', { class: 'jk-tb', type: 'button', title: t('Nowa notatka na środku widoku (albo dwuklik w pustym miejscu)'), onclick: () => WALLS.get(c.id)?.addNote() }, icon('note', 13), h('span', { class: 'lab', text: t('Notatka') })),
    h('button', { class: 'jk-tb', type: 'button', title: t('Ramki, powiązania, mapka'), onclick: e => wallViewMenu(e.currentTarget, c) }, icon('eye', 13), h('span', { class: 'lab', text: t('Widok') }))];
}
