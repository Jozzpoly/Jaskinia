/* ---------- where his work is, said beside its name (27 Dec 2026, Opus czatu) ----------
   Zwornik's crew and a strange hand, 27 Dec: a tool that saves by itself never says so, and one has to believe it. One quiet word stands in the head of the window: „zapisane w przeglądarce” (this browser) or „zapisane w Jaskini”.
   It does not blink with every stroke: a save that takes less than a second is not told at all. What must be told is the other thing, in the colour of a warning: that the work is NOT kept, and why. */
const ZAPIS_CICHO = 900;
function zapisJak(p) {
  if (!p || p.tylkoScena || p.oglada) return null;
  const ile = p.d.kroki.length || p.d.cofniete.length, o = p.kiedy ? ' ' + t('Ostatnio o {0}.', pracaGodzina(p.kiedy)) : '';
  if (p.bezZapisu) return { z: 'nie', n: t('nie zapisuje'), o: t('To okno pokazuje początek i niczego nie zapisuje, bo praca się nie wczytała. Ona sama leży nietknięta.') };
  if (p.l && p.moge) { // it lives in the house
    // cut off from the house, only this browser keeps the work: when it refuses too, nothing does (Krzemień, 27 Dec)
    if (!p.l.gotowe && (zywaBezBazy || p.zapisZle)) return { z: 'nie', n: t('nie zapisane'), o: t('Bez połączenia z domem, a przeglądarka odmówiła zapisu: {0}. Praca stoi tylko na ekranie. Nie zamykaj karty; gdy połączenie wróci, wejdzie do Jaskini.', p.zapisZle || t('nie daje miejsca')) };
    if (!p.l.gotowe && (p.brudna || p.leci)) return { z: 'idzie', n: t('zapisuję…'), o: t('Twój ostatni ruch zapisuje się w tej przeglądarce.') }; // not „saved” before the browser has said so
    if (!p.l.gotowe) return { z: 'tu', n: t('zapisane w przeglądarce'), o: t('Bez połączenia z domem. To, co robisz, zostaje w tej przeglądarce i wejdzie do Jaskini, gdy połączenie wróci.') + o };
    if (p.u && p.u.czeka) return { z: 'idzie', n: t('zapisuję…'), o: t('Twój ostatni ruch idzie do Jaskini.') };
    return { z: 'dom', n: t('zapisane w Jaskini'), o: (p.punktBlad ? t('Każdy ruch jest w domu, ale osobna wersja nie powstała: {0}', p.punktBlad) : t('Każdy Twój ruch jest już w domu. Na telefonie i na drugim komputerze ta praca jest taka sama.')) + o };
  }
  if (!ile && !p.dom) return null; // nothing has been done here yet
  if (zywaBezBazy) return { z: 'nie', n: t('nie zapisane'), o: t('Ta przeglądarka nie daje miejsca na zapis. Praca zniknie z zamknięciem karty, chyba że zostawisz ją w Jaskini.') };
  if (p.zapisZle) return { z: 'nie', n: t('nie zapisane'), o: t('Przeglądarka odmówiła zapisu: {0}. Praca stoi na ekranie; spróbuję przy następnym ruchu.', p.zapisZle) };
  if (p.brudna || p.leci) return { z: 'idzie', n: t('zapisuję…'), o: t('Twój ostatni ruch zapisuje się w tej przeglądarce.') };
  return { z: 'tu', n: t('zapisane w przeglądarce'), o: t('Leży w tej przeglądarce i zostaje po zamknięciu okna. „Zostaw w Jaskini”, a będzie też na innych Twoich urządzeniach.') + o };
}
function zapisZnak(c, p) {
  const e = LIVE.get(c.id); if (!e || e.zywa !== p.klucz || L.wins[c.id]?.st.oglad) return [];
  let x = zapisJak(p); if (x && x.z === 'idzie') { x = p.zapisBylo; zapisRusz(p); } else p.zapisBylo = x; // while it is on its way the last true word stands; before the first save there is none
  e.zapisStoi = x ? x.z : ''; if (!x || (phone && x.z !== 'nie')) return [];
  return [h('span', { class: 'ok-zapis', 'data-z': x.z, title: x.o, 'aria-label': x.n + '. ' + x.o }, icon(x.z === 'nie' ? 'close' : 'check', 12), h('span', { class: 'ok-opis', text: x.n }))];
}
// silence is counted from the last answer, not from the first move: in a room something is on its way through the whole of a long stroke, though the house answers every moment (Opus Code, 27 Dec: ten jumps of the word in five strokes)
function zapisCisza(p) { p.zapisT = 0; const c = Date.now() - (p.zapisOk || 0); if (c >= 0 && c < ZAPIS_CICHO) p.zapisT = setTimeout(() => zapisCisza(p), ZAPIS_CICHO - c); else zapisPokaz(p, zapisJak(p)); }
/* the work has moved or has just been saved: the word in every window on it follows in place, so the head is not built anew at every stroke */
function zapisRusz(p) {
  const x = zapisJak(p); if (x && x.z === 'idzie') { if (!p.zapisT) p.zapisT = setTimeout(() => zapisCisza(p), ZAPIS_CICHO); return; }
  clearTimeout(p.zapisT); p.zapisT = 0; p.zapisBylo = x; zapisPokaz(p, x);
}
function zapisPokaz(p, x) {
  for (const e of zywaKto(p)) {
    const el = RT.get(e.id)?.el.querySelector('.ok-zapis');
    if (!el || !x || (el.dataset.z === 'nie') !== (x.z === 'nie')) { if ((e.zapisStoi || '') !== (x ? x.z : '')) { e.zapisStoi = x ? x.z : ''; zywaGuzik(e.id); } continue; } // it comes, goes or turns into a warning: the head makes room
    if (el.dataset.z !== x.z) { el.dataset.z = e.zapisStoi = x.z; el.lastChild.textContent = x.n; } if (el.title !== x.o) { el.title = x.o; el.setAttribute('aria-label', x.n + '. ' + x.o); }
  }
}
