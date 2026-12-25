/* ---------- a newer Jaskinia than the one on the screen (25 Dec 2026, Opus czatu) ----------
   He keeps Jaskinia open for days, and we release it many times a day. Nothing told him that the page in front of him is from yesterday: what he had just been told about was not
   there, and an old page beside a new one wrote over it (the trials of 25 Dec). So the page asks for the mark of its own code (the ETag of jaskinia.js: an answer without a body,
   from the edge, nothing in the house is read) when he comes back to it after a while, and every half an hour while he looks at it. When the mark is another one, a quiet word
   stands in the bar and stays. Nothing reloads by itself: a game may be running, or a sentence half written. */
const NOWSZA = { znak: null, t: 0, jest: false, el: null }, NOWSZA_CO = 30 * 60e3, NOWSZA_WROCIL = 4 * 60e3;
async function nowszaPytaj() {
  if (NOWSZA.jest || !hasMiejsce()) return; NOWSZA.t = Date.now();
  const src = (document.querySelector('script[src*="jaskinia.js"]') || {}).src; if (!src) return;
  const znak = async o => { try { const r = await fetch(src, { signal: AbortSignal.timeout(8000), ...o }); r.body?.cancel(); return r.ok ? String(r.headers.get('etag') || '').replace(/^W\//, '') : null; } catch { return null; } }; // the edge marks a compressed answer with W/, the same file all the same
  if (!NOWSZA.znak) NOWSZA.znak = await znak({ cache: 'only-if-cached', mode: 'same-origin' }); // the very file this page runs, out of the browser's own memory
  const z = await znak({ method: 'HEAD', cache: 'no-store' });
  if (!z) return; if (!NOWSZA.znak) { NOWSZA.znak = z; return; }
  if (z === NOWSZA.znak) return; NOWSZA.jest = true; logEv(t('jest nowsza Jaskinia')); nowszaPokaz();
}
function nowszaPokaz() {
  if (!NOWSZA.jest || !bar) return;
  if (phone) { if (!NOWSZA.el) { NOWSZA.el = true; jtoast(t('Jest nowsza Jaskinia niż ta na ekranie.'), { label: t('Odśwież'), act: nowszaWez }, 60000); } return; }
  if (NOWSZA.el && NOWSZA.el !== true && NOWSZA.el.isConnected) return; const snap = bar.querySelector('.jk-snap'); if (!snap) return;
  NOWSZA.el = h('button', { class: 'jk-nowsza', type: 'button', title: t('Ta strona jest starsza od domu. Kliknij, a powiem, co się stanie.'), onclick: e => nowszaMenu(e.currentTarget) }, icon('reset', 13), h('span', { text: t('nowsza Jaskinia') })); snap.after(NOWSZA.el);
}
const nowszaGra = () => allIds().some(id => ['gra', 'przyrzad'].includes(L.wins[id].type) || typeOf(L.wins[id]).okno);
function nowszaMenu(a) {
  openMenu(a, [{ head: t('Jest nowsza Jaskinia niż ta na ekranie') },
    { note: t('Układ, karteczki i niewysłany tekst zostają.') + (nowszaGra() ? ' ' + t('To, co gra w oknie, zacznie się od nowa, a zapisana praca wróci.') : '') },
    { label: t('Odśwież'), icon: 'reset', act: nowszaWez }, { label: t('Najpierw zobacz, co nowego'), icon: 't_nowe', act: () => cnOtworz() }]);
}
function nowszaWez() { persistNow(); location.reload(); }
function nowszaStart() {
  setTimeout(nowszaPytaj, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - NOWSZA.t > NOWSZA_WROCIL) nowszaPytaj(); });
  setInterval(() => { if (!document.hidden && Date.now() - NOWSZA.t > NOWSZA_CO) nowszaPytaj(); }, 60e3);
}
document.head.append(h('style', { id: 'jk-nowsza-styl', text: `
.jk-nowsza{display:inline-flex;align-items:center;gap:5px;flex:none;height:22px;padding:0 9px 0 7px;border:0;border-radius:999px;background:color-mix(in srgb,var(--hand) 18%,transparent);color:var(--ink);font:inherit;font-size:11.5px;font-weight:650;white-space:nowrap;cursor:pointer}
.jk-nowsza:hover{background:color-mix(in srgb,var(--hand) 30%,transparent)}.jk .jk-bar.pas-dane .jk-nowsza span{display:none}.jk .jk-bar.pas-dane .jk-nowsza{padding:0 6px}
` }));
