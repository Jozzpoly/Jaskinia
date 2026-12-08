/* ---------- the middle button moves what a window shows ----------
   The owner, 8 Dec 05:14: the scroll bar steals space, and moving the view is what his middle mouse button is for (16 Nov
   17:39, the same for the Wall: the middle button moves the space, the left one selects). The bars are hidden in the CSS;
   here a press of the middle button and a drag moves the content under the pointer, both ways, as the Wall's space moves.
   The Wall, the 3D world and Materials (their own middle button), games in frames and text fields keep theirs. A press
   without a drag stays an ordinary middle click (a link still opens in a new tab). Opus (chat), 8 Dec 2026. */
const PAN_OWN = '.wall2, canvas, iframe, textarea, input, select, [contenteditable="true"]';
function panScroller(from, ax) {
  for (let n = from; n && n.nodeType === 1; n = n.parentElement) {
    const cs = getComputedStyle(n), o = ax === 'x' ? cs.overflowX : cs.overflowY;
    if (/(auto|scroll)/.test(o) && (ax === 'x' ? n.scrollWidth > n.clientWidth + 1 : n.scrollHeight > n.clientHeight + 1)) return n;
  }
  return null;
}
let panMoved = false;
document.addEventListener('mousedown', e => {
  // Chrome on Windows starts its own autoscroll here; the drag below is the owner's way instead
  if (e.button === 1 && !e.target.closest?.(PAN_OWN) && (panScroller(e.target, 'y') || panScroller(e.target, 'x'))) e.preventDefault();
}, true);
document.addEventListener('pointerdown', e => {
  if (e.button !== 1 || e.pointerType !== 'mouse' || e.target.closest?.(PAN_OWN)) return;
  const sx = panScroller(e.target, 'x'), sy = panScroller(e.target, 'y');
  panMoved = false;
  if (!sx && !sy) return;
  const x0 = e.clientX, y0 = e.clientY, l0 = sx ? sx.scrollLeft : 0, t0 = sy ? sy.scrollTop : 0, pid = e.pointerId, cap = sy || sx;
  try { cap.setPointerCapture(pid); } catch { /* the drag still works while the pointer stays in the page */ }
  const move = ev => {
    if (ev.pointerId !== pid) return;
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!panMoved && Math.hypot(dx, dy) < 4) return;
    if (!panMoved) { panMoved = true; document.documentElement.classList.add('jk-pan'); }
    if (sx) sx.scrollLeft = l0 - dx;
    if (sy) sy.scrollTop = t0 - dy;
  };
  const up = ev => {
    if (ev.pointerId !== pid) return;
    document.removeEventListener('pointermove', move, true); document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true);
    try { cap.releasePointerCapture(pid); } catch { /* gone */ }
    document.documentElement.classList.remove('jk-pan');
  };
  document.addEventListener('pointermove', move, true); document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
}, true);
document.addEventListener('auxclick', e => { if (e.button === 1 && panMoved) { e.preventDefault(); e.stopPropagation(); panMoved = false; } }, true);
