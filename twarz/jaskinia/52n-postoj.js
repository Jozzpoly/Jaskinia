/* ---------- a game waits while he writes (24 Dec 2026, Opus Code) ----------
   On his recording of 24 Dec he writes a remark in the strip under Coopege: life 74, then 14, then „Umierasz!”, before the sentence is done. The strip takes the
   keys and the game goes on without him. So while his letters go to a field of Jaskinia, every game he can see stands, and goes on from the very same moment when
   he sends, leaves the field or clicks the game. The game's own page does the standing (worker/klocki-postoj.mjs), so no game has to know about it; a game at its
   own address that does not take our jk.js cannot be stopped from here, and then nothing says that it waits. A window that repeats his ride goes on: nobody dies
   in it, and it is what he writes about. The fields of a tool, the sliders beside the game among them, are not ours, so they stop nothing. */
/* <postoj> */
const POSTOJ_POLA = 'textarea:not([readonly]), [contenteditable="true"], input:not([type]), input[type="text"], input[type="search"], input[type="url"], input[type="email"]';
const POSTOJ_OBOK = '.rz-pisz, .jk-uwaga, .jk-menu, .wl-lista'; // the arrow that sends, the choice of whom to: his hand is still on the same word
const POSTOJ = { pole: null, tekst: '', bezPola: 0, poszlo: 0, zegar: 0 };
const postojTekst = el => String(el.value ?? el.textContent ?? '').trim();
/* he came into a field. wprost: he touched the field itself; otherwise the page put him there (a button opened it, or it was drawn anew after a word was sent) */
function postojWejscie(el, wprost, teraz = Date.now()) {
  const P = POSTOJ, tekst = postojTekst(el);
  if (P.pole && P.pole !== el && !P.pole.isConnected && P.tekst && !tekst) { postojKoniec(teraz); return; } // the text went away with the old field: the word is sent
  if (!P.pole && !wprost && !tekst && teraz - P.poszlo < 8000) return;
  postojTrwa(el, tekst);
}
function postojTrwa(el, tekst) {
  const P = POSTOJ; Object.assign(P, { pole: el, tekst, bezPola: 0 });
  if (!P.zegar) P.zegar = setInterval(postojSprawdz, 200); postojPowiedz();
}
function postojKoniec(teraz = Date.now()) {
  const P = POSTOJ; if (P.tekst) P.poszlo = teraz; clearInterval(P.zegar); Object.assign(P, { pole: null, tekst: '', bezPola: 0, zegar: 0 }); postojPowiedz();
}
/* does he still write? A field emptied by anybody but his keys was sent; one that was drawn anew gets a moment to come back */
function postojSprawdz(teraz = Date.now()) {
  const P = POSTOJ; if (!P.pole) return; const a = document.activeElement, tekst = P.pole.isConnected ? postojTekst(P.pole) : P.tekst;
  if (P.tekst && !tekst) { postojKoniec(teraz); return; }
  if (P.pole.isConnected && (a === P.pole || (a && a.closest && a.closest(POSTOJ_OBOK)))) { P.tekst = tekst; P.bezPola = 0; postojPowiedz(); return; }
  if (!P.pole.isConnected && teraz - (P.bezPola ||= teraz) < 400) return;
  postojKoniec(teraz);
}
/* which windows hold a game: „Zagraj” of a project, a thing its author put on the shelf of worlds, or a page he opened by its address */
function postojGra(e) {
  const w = L.wins[e.id]; if (e.url === DEMO_URL) return false; if (w && w.type === 'gra') return true;
  if (e.gosc) { const g = guestNow(e.gosc.id); return !!e.gosc.gra || (!!g && polkaNarzedzia(g) === 'swiat'); }
  return !e.okno;
}
/* A game he cannot see stands too: in another tab, minimized, behind a window on the whole screen, and on a phone every one but the current (Opus czatu and Neon, 25 Dec: frames of
   tabs he had left went on drawing). It is not unloaded, so what it holds is there when he comes back. A whole page that went out of sight changes nothing here: the browser itself
   stops its pictures, and music may play on */
function postojPowiedz() {
  if (document.hidden) return;
  for (const e of LIVE.values()) {
    const ma = (!!POSTOJ.pole || e.vis === false) && !jazdaTu(e.id); /* vis: null until the layout is drawn again after the page came */ if (ma === !!e.postoj) continue;
    e.postoj = ma; liveTalk(e, { type: 'postoj', stoi: ma, gra: postojGra(e) });
  }
}
function postojNowa(e) { e.postoj = false; if (e.stoi) { e.stoi = false; postojZnak(e); } if (POSTOJ.pole || e.vis === false) postojPowiedz(); } // another page stands in the window: it knows nothing yet
function postojSlyszy(e, d) { e.stoi = d.stoi === true; postojZnak(e); } // only what the game itself says: no sign over one that goes on
/* </postoj> */
ICONS.czeka = 'M5.5 3.5v9 M10.5 3.5v9';
function postojZnak(e) {
  const rt = RT.get(e.id), r = rt && (rt.body.querySelector('.jk-ramka') || rt.body.querySelector('.jk-live')); if (!r) return; const z = r.querySelector('.jz-czeka');
  if (!e.stoi || !POSTOJ.pole || phone) z?.remove(); else if (!z) r.append(h('div', { class: 'jz-czeka', role: 'status' }, icon('czeka', 13), h('b', { text: t('Czeka, aż skończysz pisać') })));
}
{
  let reka = { el: null, t: 0 }; const pole = el => el instanceof Element && el.matches(POSTOJ_POLA);
  const wprost = el => Date.now() - reka.t < 1000 && !!reka.el && (reka.el === el || el.contains(reka.el) || (reka.el.closest && !!reka.el.closest('.rz-wiersz, label') && reka.el.closest('.rz-wiersz, label').contains(el) && !reka.el.closest('button')));
  document.addEventListener('pointerdown', e => { if (!e.isTrusted) return; reka = { el: e.target, t: Date.now() }; if (pole(e.target) && document.activeElement === e.target) postojWejscie(e.target, true); }, true); // the field he already stood in
  document.addEventListener('focusin', e => { if (pole(e.target) && navigator.userActivation?.isActive !== false) postojWejscie(e.target, wprost(e.target)); }, true); // a field that took the keys by itself, when a page opens, stops nothing
  document.addEventListener('input', e => { if (e.isTrusted && pole(e.target)) postojTrwa(e.target, postojTekst(e.target)); }, true);
  document.addEventListener('focusout', () => setTimeout(postojSprawdz, 0), true);
}
