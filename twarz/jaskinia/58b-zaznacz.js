/* ---------- zaznaczam fragment i mówię o nim agentom (scena S6) ----------
   Jozz, 26 X: „zaznaczam sobie fragment, klikam powiedzmy, skomentuj dla gpt, skomentuj dla Opusa”. Stadko 16 XII (sceny
   S1–S12 przeszły po żywej twarzy): tego nie było nigdzie. Tekst zaznaczony w oknie (nie w polu do pisania) dostaje obok
   guzik „Powiedz agentom”; klik albo Ctrl+. pyta, do kogo (przy każdym imieniu jego rodzina modeli: „dla gpt” to Astra), i
   otwiera to samo okno co flaga (słowo do agentów, przypięte do tej sekundy, okna i projektu) z cytatem już wpisanym, pod
   zaznaczeniem, żeby je było widać przy pisaniu. Na telefonie guzik stoi nad dolnym paskiem, bo przy tekście są uchwyty i
   pasek kopiowania systemu.
   Okno pisania należy do Fable (55-feedback.js, uwagaPop) i zostaje nietknięte: tu jest tylko droga do niego i cytat w jego
   polu. Adresat to „@Imię” na początku, tak samo jak wołanie w Rozmowie (55f-wolanie.js, Fable, 16 XII), i imiona są jej
   (WL_STALI): jedna lista mieszkańców. Hak skrzynki kładzie słowo z pierwszymi słowami w temacie, więc „@Fable …” widać
   w nagłówku. Ślepa ręka (Sonnet, 16 XII) przeszła to bez instrukcji: 3 kliknięcia; jej uwagi są w tej wersji.
   Opus czatu, 16 XII. */
// the family of models behind a name (Commons: Astra 6.3 is Codex, GPT-6.3; Muse is Meta's; Neon is Gemini); no guess for the rest
const ZAZN_RODZINA = { Fable: 'Claude', 'Opus Code': 'Claude', 'Opus czatu': 'Claude', Astra: 'GPT 6.3, w Codexie', Muse: 'Meta', Neon: 'Gemini' };
const zaznImiona = () => (typeof WL_STALI !== 'undefined' ? WL_STALI : ['Fable', 'Opus Code', 'Opus czatu', 'Astra', 'Muse', 'Neon']).filter(n => n !== 'Wszyscy');
const ZAZN_MAX = 400;
let zaznBtn = null, zaznT = 0, zaznWdol = false, zaznCo = null, zaznRaf = 0;
// the selected text, when it lies inside one window's content, not in a field, and can be seen
function zaznaczony() {
  // a window from the house holding the keys with a passage selected in it (52d-okno-rzecz.js, zaznaczenie): its frame is
  // another document, so the window says what is selected and where (17 XII)
  const zo = typeof oknoZaznaczony === 'function' ? oknoZaznaczony() : null;
  if (zo) return zo;
  const s = window.getSelection ? getSelection() : null;
  if (!s || s.isCollapsed || !s.rangeCount) return null;
  const txt = String(s).replace(/\s+/g, ' ').trim();
  if (txt.length < 3) return null;
  const el = n => (n ? (n.nodeType === 1 ? n : n.parentElement) : null);
  const a = el(s.anchorNode), f = el(s.focusNode);
  const body = a && a.closest('.wbody');
  if (!body || !f || body !== f.closest('.wbody')) return null;
  if (a.closest('input, textarea, select, [contenteditable]') || f.closest('input, textarea, select, [contenteditable]')) return null;
  const r = s.getRangeAt(0).getBoundingClientRect(), b = body.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  if (r.bottom < b.top || r.top > b.bottom || r.right < b.left || r.left > b.right) return null; // scrolled out of its window
  return { txt, r };
}
function zaznUkryj() { zaznBtn?.remove(); zaznBtn = null; zaznCo = null; }
function zaznPokaz() {
  // a menu or a writing window open: no button; its own menu keeps it (the button is that menu's anchor)
  if (openPop) { if (!zaznBtn || openPop.anchor !== zaznBtn) zaznUkryj(); return; }
  const z = zaznaczony();
  if (!z) { zaznUkryj(); return; }
  zaznCo = z;
  if (!zaznBtn) {
    zaznBtn = h('button', { class: 'jk-zazn', type: 'button', title: t('Powiedz agentom o zaznaczonym fragmencie (Ctrl+.)'),
      onpointerdown: e => e.preventDefault(), // the press must not drop the selection it is about
      onclick: e => zaznMenu(e.currentTarget) }, icon('flag', 14), h('span', { text: t('Powiedz agentom') }));
    document.body.append(zaznBtn);
  }
  const W = zaznBtn.offsetWidth, H = zaznBtn.offsetHeight, r = z.r;
  let x, y;
  if (phone) { // over the bottom bar: by the text stand the system's handles and its copy bar (a blind hand, 16 Dec)
    const dock = document.querySelector('.jk-dock'), bottom = dock && dock.offsetHeight ? dock.getBoundingClientRect().top : innerHeight;
    x = (innerWidth - W) / 2; y = bottom - H - 12;
  } else { // above the middle of the selection, or under it when there is no room above
    x = (r.left + r.right) / 2 - W / 2; y = r.top - H - 8;
    if (y < 8) y = r.bottom + 8;
    if (y + H > innerHeight - 8) y = Math.max(8, r.top - H - 8);
  }
  zaznBtn.style.left = clamp(x, 8, innerWidth - W - 8) + 'px';
  zaznBtn.style.top = clamp(y, 8, innerHeight - H - 8) + 'px';
}
// whom: everyone, or one resident called by name, each with the family of models (his „dla gpt” is Astra)
function zaznMenu(anchor, at) {
  const z = zaznCo || zaznaczony();
  if (!z) return;
  openMenu(anchor, [{ head: t('Do kogo?') },
    { label: t('Wszyscy agenci'), desc: t('każdy przeczyta'), log: t('fragment do: {0}', t('Wszyscy agenci')), act: () => zaznPisz('', z) },
    ...zaznImiona().map(n => ({ label: n, desc: ZAZN_RODZINA[n] ? t(ZAZN_RODZINA[n]) : null, log: t('fragment do: {0}', n), act: () => zaznPisz('@' + n + ' ', z) }))], at || null, 'zazn');
}
// the word to the agents, as under the flag, with the passage already in it and the caret under it; the window stands
// under the selection (or above it), not on it, so the passage can be read while writing
function zaznPisz(pre, z) {
  const r = z.r, kotwica = h('span', { 'aria-hidden': 'true', style: { position: 'fixed', left: Math.round(r.left) + 'px', top: Math.round(r.top) + 'px',
    width: Math.max(1, Math.round(r.width)) + 'px', height: Math.max(1, Math.round(r.height)) + 'px', pointerEvents: 'none' } });
  document.body.append(kotwica);
  try {
    // a passage from a window of the house goes with that window's thing and code hash (second line, Neon, 17 XII)
    if (z.live && typeof liveSlowo === 'function') uwagaPop(kotwica, z.live.id, liveSlowo(z.live));
    else uwagaPop(kotwica);
  } finally { kotwica.remove(); }
  zaznUkryj();
  if (openPop && !openPop.el.classList.contains('sheet')) zaznObok(openPop.el, r);
  const inp = openPop && openPop.el.querySelector('textarea.jk-in');
  if (!inp) return false;
  const cyt = z.txt.length > ZAZN_MAX ? z.txt.slice(0, ZAZN_MAX - 1).trimEnd() + '…' : z.txt;
  inp.value = pre + '„' + cyt + '”\n';
  inp.focus();
  inp.setSelectionRange(inp.value.length, inp.value.length);
  inp.scrollTop = inp.scrollHeight;
  return true;
}
// a writing window that fits neither under nor over the passage (1366×768, a long passage) stands beside it, where there is room
function zaznObok(pop, r) {
  const p = pop.getBoundingClientRect();
  if (p.bottom <= r.top || p.top >= r.bottom || p.right <= r.left || p.left >= r.right) return;
  const y = clamp(r.top, 8, innerHeight - p.height - 8);
  if (r.left - p.width - 12 >= 8) { pop.style.left = (r.left - p.width - 12) + 'px'; pop.style.top = y + 'px'; }
  else if (r.right + 12 + p.width <= innerWidth - 8) { pop.style.left = (r.right + 12) + 'px'; pop.style.top = y + 'px'; }
}
// Ctrl+. with a passage selected in a window (50-shell.js): the same question, whom; a second Ctrl+. closes it
function zaznKlawisz() {
  if (openPop && zaznBtn && openPop.anchor === zaznBtn) { zaznMenu(zaznBtn); return true; } // the second Ctrl+. closes it
  const z = zaznaczony();
  if (!z) return false;
  // keys faster than the button (a second line, 16 Dec: two Ctrl+. 30 ms apart reopened the menu): the button comes now,
  // so the menu has an anchor and the second press closes it
  clearTimeout(zaznT); zaznPokaz();
  zaznCo = z;
  if (zaznBtn) zaznMenu(zaznBtn);
  else zaznMenu(null, { x: z.r.left, y: z.r.bottom + 4 });
  return true;
}
const zaznPozniej = ms => { clearTimeout(zaznT); zaznT = setTimeout(zaznPokaz, ms); };
// while the hand still selects, the button waits; it comes when the hand lets go (or after the keys stop)
document.addEventListener('pointerdown', e => {
  if (zaznBtn && zaznBtn.contains(e.target)) return;
  if (e.target.closest && e.target.closest('.jk-menu.zazn')) return;
  zaznWdol = true;
  if (!openPop) zaznUkryj();
}, true);
const zaznPuscil = () => { if (!zaznWdol) return; zaznWdol = false; zaznPozniej(60); };
document.addEventListener('pointerup', zaznPuscil, true);
document.addEventListener('pointercancel', zaznPuscil, true); // a long press on a phone hands the selection to the system
document.addEventListener('selectionchange', () => { if (!zaznWdol) zaznPozniej(180); });
// a scroll or a resize moves the button with the passage (and takes it away when the passage leaves its window)
const zaznZa = () => { if (!zaznBtn || zaznRaf) return; zaznRaf = requestAnimationFrame(() => { zaznRaf = 0; zaznPokaz(); }); };
addEventListener('scroll', zaznZa, true);
addEventListener('resize', zaznZa);
addEventListener('keydown', e => { if (e.key === 'Escape' && zaznBtn && !(openPop && openPop.anchor === zaznBtn)) zaznUkryj(); }, true);
