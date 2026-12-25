/* ---------- windows have a body (25 Dec 2026, Opus czatu) ----------
   Jozz, 24 Dec 23:30, on what he wants of Jaskinia: „miesistosci, customizacji, plastycznosci”. A tile in the Przestrzeń has had weight since November; a window
   jumped from place to place. One place gives it to all of them: apply() puts windows where the layout says, and this looks where each stood a moment before and lets it
   travel from there. So every way of moving a window has it at once, also one nobody has written yet: Ctrl+Z, a half at an edge, the strip, a desk an agent left.
   A window that appears comes out of what he pressed, one that goes away goes to its button on the strip or fades where it stood.
   Rules: the hand always leads (nothing of this runs while a button is held down over a drag); only transform, rotate and opacity move, so a game inside is laid out
   once; nobody waits for a motion, a click works in the middle of it; „Ruch okien: Bez ruchu” and less motion switch it off whole. */
const CIALO = { sp: null, W: 0, H: 0, od: null, odT: 0, wcisniety: false, ruch: 0, reka: null, zReki: null };
const cialoSila = () => (phone || ruchMniej() || prefs.okna === 'stoja' ? 0 : prefs.okna === 'spokojne' ? 0.4 : 1);
/* a spring as an easing: the share of the way at each of 24 moments; z: 1 comes without a swing, less swings past the end once */
const cialoSprezyna = (z, w = 9) => { const a = []; for (let i = 0; i <= 24; i++) { const u = i / 24, wd = w * Math.sqrt(Math.max(1e-6, 1 - z * z)); a.push(i === 24 ? 1 : z >= 1 ? 1 - Math.exp(-w * u) * (1 + w * u) : 1 - Math.exp(-z * w * u) * (Math.cos(wd * u) + (z * w / wd) * Math.sin(wd * u))); } return 'linear(' + a.map(v => v.toFixed(4)).join(', ') + ')'; };
const CIALO_RUCH = cialoSprezyna(0.72), CIALO_MIARA = cialoSprezyna(1);
const cialoAnim = (el, klatki, o) => { try { return el.animate(klatki, o); } catch { return el.animate(klatki, { ...o, easing: 'cubic-bezier(.22,1,.36,1)' }); } }; // a browser without linear()

/* ---- what he pressed a moment ago ---- */
const CIALO_RZECZ = 'button, [role="button"], [role="option"], .prz-k, .prz-tk, .pk-r, .mi, .jk-tab, a[href]';
function cialoWcisnal(x, y, cel) {
  const e = cel && cel.closest && cel.closest(CIALO_RZECZ), r = e && e.getBoundingClientRect();
  CIALO.od = r && r.width > 8 && r.width < 420 && r.height < 320 ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: x - 36, y: y - 24, w: 72, h: 48 }; CIALO.odT = performance.now();
}
addEventListener('pointerdown', e => { CIALO.wcisniety = true; cialoWcisnal(e.clientX, e.clientY, e.target); }, true);
addEventListener('pointermove', e => { if (e.buttons) CIALO.ruch = performance.now(); else CIALO.wcisniety = false; }, true);
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { CIALO.wcisniety = false; }, true);
addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const el = document.querySelector('.jk-menu .on, .jk-pop [aria-selected="true"], .jk-pop .on') || document.activeElement, r = el && el !== document.body && el.getBoundingClientRect(); if (r && r.width) cialoWcisnal(r.left + r.width / 2, r.top + r.height / 2, el); }, true);

/* ---- one travel ---- */
const cialoWidac = rt => !!rt && !rt.el.hidden && !rt.el.classList.contains('off') && !rt.el.classList.contains('behind');
function cialoTeraz(rt) { // where the eye sees it now, in px of the stage: in the middle of a travel or in the hand that is not where the layout says
  if (!(rt.cialo && rt.cialo.playState === 'running') && !rt.el.style.transform) return rt.rect;
  const r = rt.el.getBoundingClientRect(), s = stageRect(); return { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height };
}
const cialoOd = (a, r) => `translate(${(a.x - r.x).toFixed(1)}px, ${(a.y - r.y).toFixed(1)}px) scale(${(a.w / r.w).toFixed(4)}, ${(a.h / r.h).toFixed(4)})`;
/* what measured a window by the eye on its way measures again when it has come: its bar, and the panel that stands at it */
function cialoDojedzie(rt) { const a = rt.cialo; a.onfinish = () => { if (rt.cialo !== a) return; rt.cialo = null; if (!rt.el.isConnected) return; const c = rt.head.querySelector(':scope > .wctx'); if (c) zmiescGlowe(c); if (L.floats.some(f => f.przy)) bokStan(); }; }
function cialoJedz(rt, a, r) {
  const miara = Math.abs(a.w - r.w) > 2 || Math.abs(a.h - r.h) > 2, droga = Math.hypot(a.x - r.x, a.y - r.y) + Math.abs(a.w - r.w) / 2 + Math.abs(a.h - r.h) / 2, s = cialoSila();
  if (droga < 3) return; rt.cialo?.cancel();
  rt.cialo = cialoAnim(rt.el, [{ transform: cialoOd(a, r), transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: clamp(140 + droga * 0.11, 150, 250) * (s < 1 ? 0.7 : 1), easing: miara || s < 1 ? CIALO_MIARA : CIALO_RUCH }); cialoDojedzie(rt);
}
function cialoWstan(rt, r) {
  const s0 = stageRect(), o = CIALO.od && performance.now() - CIALO.odT < 900 ? CIALO.od : null, s = cialoSila(), m = s < 1 ? 0.97 : 0.93;
  const a = o && s === 1 ? { x: o.x - s0.left, y: o.y - s0.top, w: Math.max(o.w, r.w * 0.12), h: Math.max(o.h, r.h * 0.12) } : { x: r.x + r.w * (1 - m) / 2, y: r.y + r.h * (1 - m) / 2 + 8, w: r.w * m, h: r.h * m };
  rt.cialo?.cancel();
  rt.cialo = cialoAnim(rt.el, [{ transform: cialoOd(a, r), transformOrigin: '0 0', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', transformOrigin: '0 0', opacity: 1 }], { duration: o && s === 1 ? 230 : 160, easing: CIALO_MIARA }); cialoDojedzie(rt);
}
/* the frame and the bar without what was inside: the window itself is gone or asleep already */
function cialoZnika(id, a) {
  const W = stage.clientWidth, Hh = stage.clientHeight, w = Math.min(W, a.r.x + a.r.w) - Math.max(0, a.r.x), hh = Math.min(Hh, a.r.y + a.r.h) - Math.max(0, a.r.y);
  if (!a.glowa || w < a.r.w * 0.25 || hh < a.r.h * 0.25) return; // it went out past the edge in his hand: he has seen it go
  const g = [...document.querySelectorAll(`button[data-spi="${CSS.escape(id)}"]`)].find(e => e.offsetWidth), q = g && g.getBoundingClientRect(), s0 = stageRect(), s = cialoSila();
  const cien = h('div', { class: 'win float cialo-cien', 'aria-hidden': 'true', style: `left:${Math.round(a.r.x)}px;top:${Math.round(a.r.y)}px;width:${Math.round(a.r.w)}px;height:${Math.round(a.r.h)}px;z-index:${a.z || 30}` }, a.glowa); cien.inert = true; stage.append(cien);
  const cel = q && q.width && s === 1 ? cialoOd({ x: q.left - s0.left, y: q.top - s0.top, w: q.width, h: q.height }, a.r) : cialoOd({ x: a.r.x + a.r.w * 0.03, y: a.r.y + a.r.h * 0.03 + 6, w: a.r.w * 0.94, h: a.r.h * 0.94 }, a.r);
  const an = cialoAnim(cien, [{ transform: 'none', transformOrigin: '0 0', opacity: 1 }, { transform: cel, transformOrigin: '0 0', opacity: q && q.width ? 0.1 : 0 }], { duration: q && q.width && s === 1 ? 210 : 120, easing: 'cubic-bezier(.4, 0, .7, .4)', fill: 'forwards' });
  const koniec = () => cien.remove(); an.onfinish = koniec; an.oncancel = koniec; setTimeout(koniec, 600);
}

/* ---- the two hooks of apply() ---- */
function cialoPrzed() {
  if (CIALO.sp !== space.id || !cialoSila() || (CIALO.wcisniety && performance.now() - CIALO.ruch < 60)) return null;
  const m = new Map(), z = CIALO.zReki && performance.now() - CIALO.zReki.t < 120 ? CIALO.zReki : null, sa = new Set(allIds()); CIALO.zReki = null;
  for (const [id, rt] of RT) { if (rt.space !== space.id || !rt.rect || !cialoWidac(rt)) continue; m.set(id, { r: z && z.id === id ? z.r : cialoTeraz(rt), ...(sa.has(id) ? {} : { glowa: rt.head.cloneNode(true), z: rt.el.style.zIndex }) }); }
  return m;
}
function cialoPo(przed) {
  const W = stage.clientWidth, Hh = stage.clientHeight, inne = CIALO.sp !== space.id || CIALO.W !== W || CIALO.H !== Hh; CIALO.sp = space.id; CIALO.W = W; CIALO.H = Hh;
  if (!przed || inne || drag || document.hidden) return; // another tab, another size of the screen, a hand that carries: nothing travels by itself
  for (const id of allIds()) { const rt = RT.get(id); if (!cialoWidac(rt) || czyjBok(id)) continue; const a = przed.get(id); if (a) cialoJedz(rt, a.r, rt.rect); else cialoWstan(rt, rt.rect); }
  for (const [id, a] of przed) if (a.glowa) cialoZnika(id, a);
}

/* ---- in the hand: it leans the way it is carried and sits down when he lets go ---- */
function cialoWReke(id) {
  const rt = RT.get(id); if (!rt || cialoSila() < 1) return; rt.cialo?.finish();
  const c = CIALO.reka = { rt, x: pointer.x, t: performance.now(), v: 0, kat: 0, w: 0, puszczone: false }; rt.el.style.scale = '1.012';
  const krok = t0 => {
    if (CIALO.reka !== c || !rt.el.isConnected) { rt.el.style.rotate = rt.el.style.scale = ''; return; }
    const dt = clamp((t0 - c.t) / 1000, 0.001, 0.05); c.t = t0; const v = c.puszczone ? 0 : (pointer.x - c.x) / dt; c.x = pointer.x; c.v += (v - c.v) * Math.min(1, dt * 14);
    const cel = clamp(c.v * 0.0011, -1.8, 1.8); for (let i = 0; i < 4; i++) { c.w += ((cel - c.kat) * 260 - c.w * 19) * dt / 4; c.kat += c.w * dt / 4; }
    if (c.puszczone && Math.abs(c.kat) < 0.02 && Math.abs(c.w) < 0.2) { rt.el.style.rotate = ''; CIALO.reka = null; return; }
    rt.el.style.rotate = Math.abs(c.kat) < 0.01 ? '' : c.kat.toFixed(3) + 'deg'; requestAnimationFrame(krok);
  };
  requestAnimationFrame(krok);
}
/* let go: where the hand left it is where the next travel starts */
function cialoZReki(id) {
  const rt = RT.get(id), c = CIALO.reka; if (rt && rt.el.style.transform) CIALO.zReki = { id, r: cialoTeraz(rt), t: performance.now() };
  if (c && c.rt === rt) { c.puszczone = true; if (rt.el.style.scale) { rt.el.style.scale = ''; cialoAnim(rt.el, [{ scale: '1.012' }, { scale: '1' }], { duration: 260, easing: cialoSprezyna(0.5, 11) }); } }
}
