/* ---------- jedna ręka (25 XII 2026, pomocnik Opusa czatu) ----------
   Jozz, 19 XII: „nardzedzia, okna, kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować każdego narzedzia z myslą o kazdym innym narzedziu”;
   październik: „prubowałem przerzucić przedmioty na scene, przeciagając je”. Każda rzecz niesie się tak samo i puszczenie zawsze znaczy skrót do tej samej rzeczy: nic się nie kopiuje
   ani nie kasuje, a to, co się stanie, stoi przy kursorze, zanim puści. Jak dołożyć swoje:
     źródło:  REKA_ZRODLA.push({ sel: '.moje', opis: el => ({ nazwa, glif, wpis?, okno?: () => ({ typ, st, pin }), projekt?, obraz? }) })   albo niesRzecz(e, opis) z pointerdown;
     cel:     REKA_CELE.push({ nazwa: 'x', nad: (x, y, opis) => null | { mowi, zaznacz: () => gasi?, poloz: e => {} } })   pierwszy, który coś odda, bierze.
   `wpis` to kształt z przestrzen/polozone.mjs. Plik wczytany wcześniej dokłada przez (window.REKA_CELE ||= []).push. */
var REKA_CELE = window.REKA_CELE || (window.REKA_CELE = []), REKA_ZRODLA = window.REKA_ZRODLA || (window.REKA_ZRODLA = []);
const REKA_PROG = 7, REKA_PRZYTRZYMAJ = 360, REKA_ZAKLADKA = 500;
let reka58 = null;

/* A tab held under a hand that carries something comes on the screen, so the carry goes on there; anything that carries may call this on every move (a window by its
   bar too). Gives the tab under the point, or null; rekaNadZakladka() with no point lets the waiting switch go */
let rekaTab = null, rekaTabT = 0;
function rekaNadZakladka(x, y, poPrzejsciu) {
  const el = x == null ? null : document.elementFromPoint(x, y)?.closest('.jk-tab[data-sp]'), id = el ? el.dataset.sp : null, czeka = id && id !== store.cur ? id : null;
  if (czeka !== rekaTab) { clearTimeout(rekaTabT); rekaTab = czeka; if (czeka) rekaTabT = setTimeout(() => { rekaTab = null; setSpace(czeka); poPrzejsciu?.(czeka); }, REKA_ZAKLADKA); }
  return el ? { el, sp: store.spaces.find(s => s.id === id) } : null;
}
const rekaNadZakladkaJest = (x, y) => !!document.elementFromPoint(x, y)?.closest('.jk-tab[data-sp]');

const rekaMaPulpit = sp => !!sp && (!!sp.L.podloga || Object.values(sp.L.wins).some(w => w.type === 'przestrzen'));
const rekaOknoWpisu = w => {
  if (!w || !w.r) return null;
  if (w.r === 'okno') return TYPES[w.okno] ? () => ({ typ: w.okno, st: {} }) : null;
  if (w.r === 'gra') return R[w.repo] && R[w.repo].pages && !B.tylkoWKarcie(R[w.repo]) && gamesInWindow() ? () => ({ typ: 'gra', st: {}, pin: w.repo }) : null;
  if (w.r !== 'rzecz') return null;
  if (w.k === 'gosc') { const g = guestNow(w.id); return g ? () => { rememberLive(g.url, g.tytul, null, g); return { typ: typNarzedzia(g), st: narzedzieSt(g) }; } : null; }
  if (w.k === 'siedlisko') { const p = praceLista().find(x => x.id === w.id), g = p && guestNow(p.gosc); return g ? () => { rememberLive(g.url, g.tytul, null, g); return { typ: typNarzedzia(g), st: { ...narzedzieSt(g), zywaDom: p.id } }; } : null; }
  return null;
};
/* the address of a thing, for a field he writes in */
function rekaLink(o) {
  const w = o.wpis;
  if (w && w.r === 'notatka') return w.tekst;
  if (w && w.r === 'gra') return linkPelny('/jaskinia/#gra~' + w.repo);
  if (w && w.r === 'link') return linkPelny(w.url[0] === '#' ? '/jaskinia/' + w.url : w.url);
  if (w && w.r === 'rzecz') return linkPelny(sciezkaAdresu({ id: w.id, miejsce: [], wersja: null }));
  return o.projekt ? linkPelny('/jaskinia/#repo~' + o.projekt) : null;
}
const rekaWpis = o => o.wpis || (o.projekt ? { r: 'link', url: '/jaskinia/#repo~' + o.projekt, n: o.nazwa } : null);

/* ---------- where a window or an icon goes ---------- */
function rekaProstokat(typ, x, y) { // the window that would open with its bar under the hand, in shares of the stage
  const W = stage.clientWidth || 1600, Hh = stage.clientHeight || 900, s = stageRect(), gra = typ === 'gra';
  const w = clamp((gra ? 760 : 620) / W, 0.28, 0.6), hh = clamp((gra ? 520 : 460) / Hh, 0.36, 0.7);
  const [od, dok] = pdlWolnyPas(w); return { x: clamp((x - s.left) / W - w / 2, od, dok - w), y: clamp((y - s.top - 14) / Hh, 0, 1 - hh), w, h: hh };
}
/* an edge gives the half, a corner the quarter, the top the whole field: the same places a carried window takes (50-shell.js, headDown) */
function rekaMiejsce(x, y) {
  if (phone) return null;
  const s = stageRect(), d = { l: x - s.left, p: s.right - x, g: y - s.top, d: s.bottom - y };
  if (d.l < 0 || d.p < 0 || d.g < 0 || d.d < 0) return null;
  const poz = d.l < ROG ? 'l' : d.p < ROG ? 'p' : '', pion = d.g < ROG ? 'g' : d.d < ROG ? 'd' : '';
  if (poz && pion) return poz + pion;
  return d.l < 24 ? 'lewa' : d.p < 24 ? 'prawa' : d.g < 18 ? 'cale' : null;
}
function rekaOtworzOkno(opis, x, y, m) {
  const o = opis.okno(); if (!o || !TYPES[o.typ]) return null;
  const r = rekaProstokat(o.typ, x, y), id = openWinOfType(o.typ, { fresh: true, free: true, st: o.st, pin: o.pin, ...r });
  const f = id && m && L.floats.find(q => q.id === id); // part of the same step: Ctrl+Z takes the window back whole
  if (f) { if (m === 'cale') { L.max = id; L.lens = false; } else naMiejsce(f, m, undefined, L.floats); afterChange(); }
  if (id && TYPES[o.typ].group) rememberType(o.typ);
  return id;
}
/* the Przestrzeń under the hand: in a window or as the desk under the windows (54c-podloga.js), and the open folder if the hand is on it */
function rekaPrzestrzen(x, y) {
  const el = document.elementFromPoint(x, y); if (!el || !el.closest('.prz-scena, .prz-tecz')) return null;
  const host = el.closest('section.win, #podloga'); if (!host) return null;
  const pod = host.id === 'podloga', api = pod ? pdlApi() : PRZ.get(host.dataset.id)?.inst?.api;
  return api ? { id: pod ? null : host.dataset.id, api, teczka: el.closest('.prz-tecz'), scena: el.closest('.prz-scena') || el.closest('.prz-tecz').parentElement.querySelector('.prz-scena') } : null;
}
/* the desk of the tab on the screen: the one under its windows, or a window Przestrzeń that is seen */
function rekaBiurko() {
  if (pulpitTu()) { const a = pdlApi(); return a && a.okno.w > 0 ? a : null; }
  const id = allIds().find(x => L.wins[x].type === 'przestrzen' && PRZ.get(x)?.inst?.api.okno.w > 0); return id ? PRZ.get(id).inst.api : null;
}
/* lays the thing on a desk at the point; a project already hidden there comes back, anything else becomes a shortcut */
function rekaNaPulpit(api, opis, at, teczka = null) {
  const wpis = rekaWpis(opis), pr = opis.projekt && !opis.wpisWazny && api.projektNaPulpicie ? api.projektNaPulpicie(opis.projekt) : null;
  if (teczka && pr && pr.jest && !teczka.pulpit) { api.wlozDoTeczki([pr.id], teczka.id); return; }
  if (teczka && teczka.pulpit && typeof glPoloz === 'function') { glPoloz(teczka.id, opis); return; } // straight inside, without touching this desk (59g-glebia.js)
  if (!teczka && pr && !pr.jest) { api.oddaj([pr.id], at); return; }
  const id = wpis && api.poloz(wpis, at);
  if (!id) { jtoast(t('Tego nie da się tu położyć.')); return; }
  if (teczka) api.wlozDoTeczki([id], teczka.id, true);
}
/* a desk on another tab: the tab comes on the screen, and the icon lies down when the desk stands */
function rekaNaZakladke(sp, opis) {
  if (sp.id !== store.cur) setSpace(sp.id);
  let n = 0; const czekaj = () => {
    const api = rekaBiurko(); if (api) return rekaNaPulpit(api, opis, null);
    if (++n < 160) return void setTimeout(czekaj, 50);
    jtoast(t('Pulpit się nie wczytał, więc nic tam nie położyłem.'));
  };
  setTimeout(czekaj, 60);
}

/* ---------- the targets, in the order they are asked ---------- */
const rekaKlasa = (el, kl) => () => { el.classList.add(kl); return () => el.classList.remove(kl); };
const rekaPodglad = (r, m) => () => { showDrop(r, m); return () => showDrop(null); };
function rekaNadPolem(x, y, o) {
  const el = document.elementFromPoint(x, y), ta = el && el.closest('textarea.rz-in, textarea.prz-kar-t, [data-bierze]');
  const pole = ta || el?.closest('.rz-wiersz')?.querySelector('textarea.rz-in');
  if (!pole) return null;
  if (!rekaLink(o)) return { mowi: t('tu nie da się położyć: to okno nie ma linku'), nie: true };
  return { mowi: o.wpis && o.wpis.r === 'notatka' ? t('puść: wklei tekst do słowa') : t('puść: wstawi link do słowa'), zaznacz: rekaKlasa(pole, 'reka-cel'), poloz: () => {
    const sel = document.activeElement === pole; pole.focus();
    if (!sel) pole.setSelectionRange(pole.value.length, pole.value.length);
    const a = pole.selectionStart, wstaw = (a && !/\s$/.test(pole.value.slice(0, a)) ? ' ' : '') + rekaLink(o) + ' ';
    if (!document.execCommand('insertText', false, wstaw)) { pole.setRangeText(wstaw, a, pole.selectionEnd, 'end'); pole.dispatchEvent(new Event('input', { bubbles: true })); } // the first way keeps the field's own Ctrl+Z
  } };
}
function rekaCelZakladka(x, y, o, S) {
  const tab = document.elementFromPoint(x, y)?.closest('.jk-tab[data-sp]'), sp = tab && store.spaces.find(s => s.id === tab.dataset.sp);
  if (!sp) return null;
  const na = sp.id === store.cur, pulpit = rekaMaPulpit(sp) && !!rekaWpis(o), nazwa = spaceName(sp);
  const mowi = na ? t('to zakładka, na której jesteś') : pulpit ? (S.obcy ? t('puść: ikona na „{0}”', nazwa) : t('zatrzymaj: przejdziesz · puść: ikona na „{0}”', nazwa)) : S.obcy ? t('tu nie da się położyć') : t('zatrzymaj: przejdziesz na „{0}”', nazwa);
  return { mowi, nie: na || (!pulpit && S.obcy), zaznacz: na ? null : rekaKlasa(tab, 'reka-cel'), poloz: !na && pulpit ? () => rekaNaZakladke(sp, o) : null };
}
function rekaNadPulpitem(x, y, o, S) {
  const p = rekaPrzestrzen(x, y);
  if (p && p.id && p.id === o.zOkna) return null;
  if (!p) return null;
  const api = p.api, wpis = rekaWpis(o);
  const T = wpis && wpis.r !== 'teczka' && api.teczkaW ? (p.teczka ? api.teczkaOtwarta() : api.teczkaW({ x, y })) : null;
  if (T) return { mowi: T.pulpit ? t('puść: na pulpit „{0}”', T.nazwa) : t('puść: do teczki „{0}”', T.nazwa), zaznacz: () => { api.nadTeczka(T.id); return () => api.nadTeczka(null); }, poloz: () => rekaNaPulpit(api, o, { x, y }, T) };
  if (!wpis) return null;
  const at = { x, y }, pr = o.projekt && !o.wpisWazny && api.projektNaPulpicie ? api.projektNaPulpicie(o.projekt) : null;
  if (o.okno && !phone && !p.teczka && !(o.projekt && o.typ === 'karta' && p.id)) { // on Start a project is a tile of its own, not a window over it
    const m = rekaMiejsce(x, y);
    if (!S.alt) return rekaJakoOkno(o, x, y, m, m ? null : t('puść: okno tutaj · z Altem ikona'));
    return { mowi: t('puść: ikona na pulpicie'), zaznacz: rekaKlasa(p.scena, 'reka-cel'), poloz: () => rekaNaPulpit(api, o, at) };
  }
  return { mowi: pr && !pr.jest ? t('puść: „{0}” wraca na pulpit, tutaj', o.nazwa) : wpis.r === 'notatka' ? t('puść: karteczka tutaj') : t('puść: ikona na pulpicie'), zaznacz: rekaKlasa(p.scena, 'reka-cel'), poloz: () => rekaNaPulpit(api, o, at) };
}
function rekaJakoOkno(o, x, y, m, mowi) {
  const r = m ? miejscePx(m) : floatPx(rekaProstokat(o.typ, x, y), stage.clientWidth, stage.clientHeight);
  return { mowi: mowi || t('puść: {0}', t(MIEJSCE_NAZWA[m]).toLowerCase()), zaznacz: rekaPodglad(r, m), poloz: () => rekaOtworzOkno(o, x, y, m) };
}
function rekaNadPustym(x, y, o) {
  const id = topWinAt(x, y), w = id && L.wins[id];
  if (!w || w.type !== 'wybor' || id === o.zOkna || !o.okno) return null;
  return { mowi: t('puść: otworzy się w tym oknie'), zaznacz: rekaKlasa(RT.get(id).el, 'cel'), poloz: () => {
    const x0 = o.okno(); if (!x0) return;
    oknoZmien(id, x0); // 50c-polka.js
  } };
}
/* windows that take a project of their own (dropThing): a game carried there plays, an empty one becomes its Karta */
function rekaNadOknem(x, y, o) {
  const id = o.projekt ? topWinAt(x, y) : null, w = id && L.wins[id];
  if (!w || id === o.zOkna) return null;
  if (o.okno && o.typ !== 'karta' && !(w.type === 'gra' || w.type === 'wybor' || (typeOf(w).follows && w.pin))) return null; // a game over any other window opens as a window there
  const co = dropWhat(id, o.projekt); if (!co) return null;
  if (!co.kind) return { mowi: co.label, nie: true };
  return { mowi: co.label, zaznacz: rekaKlasa(RT.get(id).el, 'cel'), poloz: () => dropThing(o.projekt, x, y, o.zOkna) };
}
function rekaNadScena(x, y, o) {
  const s = stageRect(), id = topWinAt(x, y);
  if (!o.okno || phone || x < s.left || x > s.right || y < s.top || y > s.bottom || (id && id === o.zOkna)) return null;
  const m = rekaMiejsce(x, y);
  return rekaJakoOkno(o, x, y, m, m ? null : t('puść: okno tutaj'));
}
const REKA_PRZED = [{ nazwa: 'pole', nad: rekaNadPolem }, { nazwa: 'zakładka', nad: rekaCelZakladka }];
const REKA_PO = [{ nazwa: 'pulpit', nad: rekaNadPulpitem }, { nazwa: 'puste okno', nad: rekaNadPustym }, { nazwa: 'okno', nad: rekaNadOknem }, { nazwa: 'scena', nad: rekaNadScena }];
function rekaCel(x, y, S) {
  if (S.opis.niesie) return niesCel(x, y, S); // out of a tool (58e-z-okna.js)
  for (const c of [...REKA_PRZED, ...REKA_CELE, ...REKA_PO]) {
    let r = null; try { r = c.nad(x, y, S.opis, S); } catch (err) { console.error(err); }
    if (r) return r;
  }
  return null;
}

/* ---------- the ghost by the hand ---------- */
function rekaDuch(o) {
  const obraz = o.obraz && (o.obraz.src || o.obraz), r = o.projekt && R[o.projekt];
  const znak = () => (r ? sigil(r, 30) : icon(/\.(bbmodel|gltf|glb|obj|vox)$/i.test(o.nazwa || '') && ICONS.t_materialy ? 't_materialy' : o.glif && ICONS[o.glif] ? o.glif : 't_karta', 20)); // a file of the house that is no picture (a model) stood by the hand as a torn image
  return h('div', { class: 'jk-ghost jk-cel-hint jk-reka' }, h('i', { class: 'znak' }, obraz ? h('img', { src: String(obraz), alt: '', onerror: ev => ev.target.replaceWith(znak()) }) : znak()), h('b', { text: o.nazwa }), h('span', { class: 'co' }));
}
function rekaZgas(S) { if (S.gasi) { S.gasi(); S.gasi = null; } }
function rekaRysuj(S, x, y) {
  if (!S.duch) { S.duch = rekaDuch(S.opis); document.body.append(S.duch); S.opis.el?.classList.add('w-rece'); } // the thing is in his hand, so where it lay it pales
  rekaZgas(S);
  const c = S.cel = rekaCel(x, y, S);
  if (c && c.zaznacz && (!S.dotyk || S.ruszyl)) S.gasi = c.zaznacz() || null;
  S.duch.querySelector('.co').textContent = S.dotyk && !S.ruszyl ? t('puść: menu tej rzeczy') : c ? c.mowi : S.opis.zOkna && topWinAt(x, y) === S.opis.zOkna ? t('puść: nic się nie zmieni') : S.czemuNie || t('tu nie da się położyć');
  S.duch.classList.toggle('nie', (!c || !!c.nie) && !(S.dotyk && !S.ruszyl));
  const d = S.duch, w = d.offsetWidth, hh = d.offsetHeight;
  if (S.dotyk) { d.style.left = clamp(x - w / 2, 8, innerWidth - w - 8) + 'px'; d.style.top = clamp(y - hh - 34, 8, innerHeight - hh - 8) + 'px'; }
  else { d.style.left = clamp(x + 16 + w > innerWidth - 8 ? x - w - 14 : x + 16, 8, innerWidth - w - 8) + 'px'; d.style.top = clamp(y + 18 + hh > innerHeight - 8 ? y - hh - 12 : y + 18, 8, innerHeight - hh - 8) + 'px'; }
  // a tab held under the hand comes on the screen and the hand goes on (not for a gesture another window owns: it would go with that window)
  if (!S.obcy) rekaNadZakladka(x, y, () => { if (reka58 !== S) return; S.opis.zOkna = null; rekaRysuj(S, S.x, S.y); });
  return c;
}
function rekaSprzatnij(S) { niesZDomuKoniec(S); rekaNadZakladka(); clearTimeout(S.czekaT); rekaZgas(S); S.duch?.remove(); S.duch = null; S.opis.el?.classList.remove('w-rece'); }
async function rekaPolozyc(S, c, e) {
  if (!c || !c.poloz || c.nie) return false;
  if (S.opis.czekaj) { const w = await S.opis.czekaj.catch(() => null); if (w) S.opis.wpis = w; }
  try { await c.poloz(e); } catch (err) { console.error(err); jtoast(t('Nie udało się położyć: {0}', String(err && err.message || err).slice(0, 140))); }
  return true;
}

/* ---------- the same without carrying: three lines in the menu of every thing that can be carried ----------
   A phone shows one window at a time, so there is nowhere to drag to: a thing goes to a desk, a folder or a tab from its own menu (the right button, or a finger held on it) */
const rekaDesk = () => rekaBiurko() || startZywy(); // the desk on the screen, or the Start that lives behind a tab
async function rekaDokoncz(o) { if (o.czekaj) { const w = await o.czekaj.catch(() => null); if (w) o.wpis = w; } return o; }
async function rekaPolozNaPulpicie(o) {
  await rekaDokoncz(o);
  const api = rekaBiurko(); if (api) return rekaNaPulpit(api, o, null);
  startPoloz(rekaWpis(o)); // no desk here: it goes to Start, and says so
}
async function rekaDoTeczki(o, teczka) { // teczka null: a new one
  await rekaDokoncz(o); const api = rekaDesk(); if (!api) return;
  const T = teczka || (() => { const id = api.poloz({ r: 'teczka', n: t('Teczka'), w: [] }, null); return id && { id, nazwa: t('Teczka') }; })(); if (!T) return;
  const pr = o.projekt && !o.wpisWazny && api.projektNaPulpicie(o.projekt), id = pr && pr.jest ? pr.id : api.poloz(rekaWpis(o), null);
  if (id) { api.wlozDoTeczki([id], T.id, !(pr && pr.jest) || !teczka); jtoast(t('„{0}” leży w teczce „{1}”.', o.nazwa, T.nazwa)); }
}
function rzeczMenuPozycje(opis) {
  if (!opis || !rekaWpis(opis)) return [];
  const api = rekaDesk(), teczki = api ? api.rzeczyStartu().filter(r => r.dodane && r.dodane.r === 'teczka') : [], zakladki = store.spaces.filter(s => s.id !== store.cur && rekaMaPulpit(s));
  return [
    { label: t('Połóż na pulpicie'), desc: t('skrót do tej rzeczy, nic się nie przenosi'), icon: 'plus', act: () => rekaPolozNaPulpicie({ ...opis }) },
    { label: t('Do teczki…'), icon: 'teczka', disabled: !api, desc: api ? null : t('najpierw otwórz Start'), sub: b => openMenu(b, [...teczki.map(r => ({ label: r.nazwa, desc: String((r.zawartosc || []).length), icon: 'teczka', act: () => rekaDoTeczki({ ...opis }, { id: r.id, nazwa: r.nazwa }) })), { label: t('Nowa teczka'), icon: 'plus', act: () => rekaDoTeczki({ ...opis }, null) }]) },
    zakladki.length ? { label: t('Na zakładkę…'), icon: 't_karta', sub: b => openMenu(b, zakladki.map(s => ({ label: spaceName(s), icon: PRESET_ICON[s.preset] || 't_karta', act: () => rekaDokoncz({ ...opis }).then(o => rekaNaZakladke(s, o)) }))) } : null,
  ].filter(Boolean);
}
/* what stands under a right button or a held finger: the menu that opens there takes the three lines at its end (openMenu), and a thing with no menu gets one of them alone */
let rekaMenuOpis = null;
function rekaOpisPod(e) {
  const cel = e.target.closest?.bind(e.target);
  if (!cel || e.target.closest('input, textarea, select')) return null;
  const shelf = cel('.pk-r, .ch-tile.ob'); if (shelf) return shelf.rekaOpis || null;
  for (const z of REKA_ZRODLA) { const el = cel(z.sel); if (el) { const o = z.opis(el, e); if (o) return o; } }
  return null;
}
/* The menu of a thing that has none of its own, the same wherever it lies: it opens, takes a word about it, goes where he wants it. A project keeps its own menu, also by its name on its card
   (the matrix of 25 Dec: a tool said „Połóż na pulpicie” and had no „Otwórz”, and the names in the findings, the changes, the history and the empty window were dead under the hand) */
function rzeczMenu(o, at) {
  const w = rekaWpis(o) || {}; if (o.projekt && R[o.projekt] && (!o.wpisWazny || w.r === 'gra' || w.r === 'projekt')) { projektMenu(o.projekt, at); return; } // a game is its project here too; openMenu adds the three lines at its end
  rekaMenuOpis = null;
  openMenu(null, [{ head: o.nazwa },
    w.r && w.r !== 'notatka' ? { label: t('Otwórz'), icon: w.r === 'gra' ? 'play' : 'float', act: () => startOtworz(w) } : null,
    ...rzeczMenuPozycje(o),
    w.r === 'rzecz' && w.k !== 'slowo' && miejsceJa ? { label: t('Powiedz agentom o tym'), icon: 'flag', act: () => uwagaPop(null, null, { dotyczy: [w.id], nazwy: [o.nazwa], przy: o.nazwa, at }) } : null,
  ].filter(Boolean), at);
}
addEventListener('contextmenu', e => {
  if (reka58?.zywy) return;
  let o = null; try { o = rekaOpisPod(e); } catch (err) { console.error(err); }
  if (!o) return;
  rekaMenuOpis = o; const at = { x: e.clientX, y: e.clientY };
  setTimeout(() => { if (rekaMenuOpis === o) rzeczMenu(o, at); }, 0); // nobody else opened a menu for this thing (openMenu takes the description when it does)
  if (!e.target.closest('section.win') || e.target.closest('.rz-av, .rz-kto, .rz-cz-t, a.jk-a, .pk-r, .mt-tile, .mt-cap b, .mt-rchip, [data-dom-plik], [data-reka-repo], .cn-kb, .cn-w, .vr-a')) e.preventDefault(); // the browser's own menu would lie over ours
}, true);

/* ---------- two clicks open it, in every window ----------
   On the Wall and on Start two clicks on a project open its card over 90% of the screen, and Esc comes back. On the map, in the Kataster, the Spis, the statistics, the history and the changes the same two clicks
   did nothing (measured 25 Dec, eight windows). One click still only picks the project. Two clicks on a word of a note pick the word, as anywhere: that is how he copies a sentence */
const REKA_WLASNY_DWUKLIK = new Set(['sciana', 'przestrzen', 'zagraj']); // the Wall and Start have it themselves; in „Do zagrania” the first click has already opened the game
document.addEventListener('dblclick', e => {
  const win = !e.defaultPrevented && !e.button && !phone && e.target.closest?.('section.win'), w = win && L.wins[win.dataset.id];
  if (!w || REKA_WLASNY_DWUKLIK.has(w.type) || w.type === 'wybor' || Date.now() - oknoZmienione < 700 || e.target.closest('input, textarea, select, button.jk-tb')) return;
  let o = null; try { o = rekaOpisPod(e) || rekaOpisPod({ target: document.elementFromPoint(e.clientX, e.clientY) || e.target }); } catch (err) { console.error(err); } // the first click may have drawn the window anew: the row under the hand is another node by now
  if (!o || !o.projekt || o.wpisWazny || !R[o.projekt]) return;
  const zazn = getSelection(), slowo = zazn && zazn.anchorNode && e.target.contains(zazn.anchorNode) ? String(zazn).trim().toLowerCase() : ''; if (slowo && !String(o.nazwa).toLowerCase().includes(slowo)) return; // over a drawing the browser picks a word that lies somewhere near: that one is nobody's
  e.preventDefault(); try { getSelection().removeAllRanges(); } catch { /* nothing selected */ }
  select(o.projekt, 'menu'); openWinOfType('karta', { free: true, lens: true });
});

/* ---------- Ctrl+C and Ctrl+V, for anything the hand can take ----------
   On a desk they have worked like in a system since 24 December (przestrzen/dom.mjs, SCHOWEK): what he copies on one goes down on another. A project on the map, a card on the
   Wall, a word in the talks, a game on the list could be carried and had a menu, and Ctrl+C over them did nothing (the review of the week, 25 Dec). Now the thing under the
   pointer goes to the clipboard in both tongues: as a shortcut for a desk and as its address for any text, in Jaskinia or outside. What he has selected as text comes first,
   and so do a field, a desk with something selected on it and a tool in its frame: they answer before this does. */
let rekaPod = null; addEventListener('pointerover', e => { rekaPod = e.target; }, { capture: true, passive: true });
const rekaWPolu = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };
document.addEventListener('copy', e => {
  if (e.defaultPrevented || !e.clipboardData || String(getSelection() || '') || rekaWPolu() || !rekaPod || !rekaPod.isConnected || rekaPod.closest?.('.prz-scena')) return;
  let o = null; try { o = rekaOpisPod({ target: rekaPod }); } catch (err) { console.error(err); }
  const wpis = o && rekaWpis(o); if (!wpis) return;
  e.preventDefault(); e.clipboardData.setData('text/plain', rekaLink(o) || o.nazwa); e.clipboardData.setData('application/x-jaskinia', JSON.stringify({ v: 1, x: 40, y: 40, rzeczy: [{ wpis: wpis.n || wpis.r === 'gra' || wpis.r === 'notatka' ? wpis : { ...wpis, n: o.nazwa }, dx: 0, dy: 0, w: 150, h: 118 }] }));
  jtoast(t('Skopiowane: {0}. Ctrl+V kładzie skrót na pulpicie, a w tekście daje link.', o.nazwa));
});
/* over a window, or nowhere in particular: the thing goes to the first free place of the desk of this tab. Over the desk itself the desk has already taken it */
addEventListener('paste', e => {
  if (e.defaultPrevented || !e.clipboardData || rekaWPolu() || !pulpitTu()) return;
  let d = null; try { d = JSON.parse(e.clipboardData.getData('application/x-jaskinia') || 'null'); } catch { d = null; }
  const l = d && d.v === 1 && Array.isArray(d.rzeczy) ? d.rzeczy.filter(x => x && x.wpis && x.wpis.r).slice(0, 24) : []; if (!l.length) return;
  e.preventDefault(); let ile = 0; for (const x of l) if (pulpitPoloz(x.wpis, null, { szer: x.w, wys: x.h })) ile++;
  if (ile) jtoast(t('Wklejone: {0}. Ctrl+Z oddaje.', ile));
});

/* a source of one's own calls this from pointerdown. A mouse carries after 7 px, a finger after being held: moving sooner scrolls */
function niesRzecz(e, opis, { dotyk = e.pointerType === 'touch', nieudane = null } = {}) {
  if (e.button !== 0 || reka58 || drag || !opis || !opis.nazwa) return;
  const skad = e.target, S = reka58 = { opis: { ...opis }, pid: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, alt: e.altKey, dotyk, zywy: false, wyszlo: !opis.zOkna, gasi: null, duch: null, cel: null };
  const bezRuchu = q => { if (S.zywy) q.preventDefault(); };
  const zacznij = () => {
    S.zywy = true; drag = { cancel: () => koniec(null, true) };
    root.classList.add('dragging', 'reka-niesie'); S.tips = B.HOOK.noTips; B.HOOK.noTips = true; B.untip?.();
    if (skad.closest?.('.jk-menu')) closeMenus(); // the list he took it from would lie over every place to put it
    try { (skad.isConnected ? skad : document.documentElement).setPointerCapture(S.pid); } catch { /* the pointer is gone */ } // on the pressed thing itself, so a shaky click that never left its list still clicks it
    try { getSelection()?.removeAllRanges(); } catch { /* nothing selected */ }
    if (document.activeElement?.tagName === 'IFRAME') window.focus();
  };
  const pokaz = () => {
    if (!S.wyszlo) { if (topWinAt(S.x, S.y) === S.opis.zOkna && !rekaNadPolem(S.x, S.y, S.opis) && !S.opis.uSiebie?.(S.x, S.y)) return; S.wyszlo = true; } // uSiebie: the thing has a place to go inside its own window (a parcel on the map)
    rekaRysuj(S, S.x, S.y);
  };
  const rusz = q => {
    if (q.pointerId !== S.pid || S.puszczona) return;
    S.x = q.clientX; S.y = q.clientY; S.alt = q.altKey;
    if (!S.zywy) {
      const daleko = Math.hypot(S.x - S.x0, S.y - S.y0);
      if (S.dotyk) { if (daleko > 10) koniec(null, true); return; }
      if (daleko < REKA_PROG) return;
      zacznij();
    }
    if (q.pointerType === 'mouse' && q.buttons & 2) return void odloz(); // the other button puts it back
    S.ruszyl = S.ruszyl || Math.hypot(S.x - S.x0, S.y - S.y0) >= REKA_PROG;
    if (S.ruszyl) pokaz();
  };
  // put back while the button is still down: what follows until the release is still the carry's, so its click does not reach the row
  const odloz = () => { S.puszczona = true; rekaSprzatnij(S); root.classList.remove('reka-niesie', 'dragging'); };
  const klawisz = q => {
    if (q.key === 'Escape' && S.zywy && !S.puszczona) { if (q.type === 'keydown') { q.preventDefault(); q.stopPropagation(); odloz(); } return; }
    if (q.key === 'Alt') { if (S.zywy) q.preventDefault(); S.alt = q.type === 'keydown'; if (S.zywy && !S.puszczona && S.duch) rekaRysuj(S, S.x, S.y); }
  };
  const menu = q => { if (S.zywy) { q.preventDefault(); q.stopPropagation(); if (!S.dotyk && !S.puszczona) odloz(); } };
  const bezCiagu = q => q.preventDefault(); // a link or a picture must not fly off as the browser's own drag
  const koniec = (q, anuluj) => {
    if (reka58 !== S) return;
    removeEventListener('pointermove', rusz, true); removeEventListener('pointerup', gora, true); removeEventListener('pointercancel', stop, true);
    removeEventListener('keydown', klawisz, true); removeEventListener('keyup', klawisz, true); removeEventListener('contextmenu', menu, true); removeEventListener('dragstart', bezCiagu, true); skad.removeEventListener('touchmove', bezRuchu); removeEventListener('blur', stop);
    reka58 = null;
    const zywy = S.zywy, c = S.duch && !anuluj ? S.cel : null, widac = !!S.duch || S.puszczona;
    rekaSprzatnij(S);
    if (!zywy) return;
    root.classList.remove('dragging', 'reka-niesie'); drag = null; B.HOOK.noTips = S.tips;
    try { (skad.isConnected ? skad : document.documentElement).releasePointerCapture(S.pid); } catch { /* gone */ }
    // the click that ends a carry is not a click; a shaky hand that never left its own list keeps it (16 Dec)
    if (widac || (S.wyszlo && S.ruszyl) || (S.dotyk && S.ruszyl)) swallowClick();
    if (!q) return;
    if (S.dotyk && !S.ruszyl) { swallowClick(); skad.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: S.x, clientY: S.y, button: 2 })); return; } // held and let go on the spot: what a long press gave before
    if (c && c.poloz && !c.nie) rekaPolozyc(S, c, q);
    else if (!c && !S.puszczona && nieudane) nieudane(q);
  };
  const gora = q => { if (q.pointerId === S.pid) koniec(q, S.puszczona); };
  const stop = q => { if (q.pointerId === undefined || q.pointerId === S.pid) koniec(null, true); };
  addEventListener('pointermove', rusz, true); addEventListener('pointerup', gora, true); addEventListener('pointercancel', stop, true);
  addEventListener('keydown', klawisz, true); addEventListener('keyup', klawisz, true); addEventListener('contextmenu', menu, true); addEventListener('dragstart', bezCiagu, true); skad.addEventListener?.('touchmove', bezRuchu, { passive: false }); addEventListener('blur', stop);
  if (dotyk) S.czekaT = setTimeout(() => { if (reka58 !== S) return; zacznij(); rekaRysuj(S, S.x, S.y); navigator.vibrate?.(12); }, REKA_PRZYTRZYMAJ);
}

/* ---------- a thing carried by another gesture (a card of the Ściana, a tile of the Przestrzeń) that left its own window ---------- */
let rekaObca = null;
function rekaNadObcym(name, x, y, from) {
  if (!name || !R[name]) { if (rekaObca) { rekaSprzatnij(rekaObca); rekaObca = null; } return null; }
  if (!rekaObca || rekaObca.opis.projekt !== name) { if (rekaObca) rekaSprzatnij(rekaObca); rekaObca = { opis: rekaOpisProjektu(name, from), obcy: true, alt: false }; }
  const c = rekaRysuj(rekaObca, x, y);
  return c ? c.mowi : null;
}
function rekaPuscObcy(name, x, y, from) {
  rekaNadObcym(null);
  if (!R[name]) return false;
  const S = { opis: rekaOpisProjektu(name, from), obcy: true, alt: false }, c = rekaCel(x, y, S);
  if (!c || !c.poloz || c.nie) return false;
  setTimeout(() => rekaPolozyc(S, c), 0); // after the gesture that carried it has put its own things back
  return true;
}

/* ---------- the sources ---------- */
function rekaOpisProjektu(name, zOkna = null) {
  const r = R[name]; return { projekt: name, nazwa: r.short || r.name, glif: 't_karta', zOkna, typ: 'karta', okno: () => ({ typ: 'karta', st: {}, pin: name }) }; // its card stands where he lets go (25 Dec, somebody else's hand: only an icon came, though a window was promised)
}
const rekaOpisGry = (name, zOkna = null) => {
  const o = rekaOpisProjektu(name, zOkna), wpis = { r: 'gra', repo: name }, okno = rekaOknoWpisu(wpis);
  return okno && R[name].life !== 'zakończone' ? { ...o, glif: 'play', wpis, wpisWazny: true, typ: 'gra', okno } : o;
};
const rekaOpisWpisu = (wpis, nazwa, extra = {}) => { const f = startOpisz(wpis); return { wpis, wpisWazny: true, nazwa: nazwa || f.nazwa || wpis.n || '', glif: f.glif, obraz: f.obraz, okno: rekaOknoWpisu(wpis), typ: wpis.r === 'gra' ? 'gra' : null, ...extra }; };
/* `lista`: a row or a tile of a list keeps its click inside its own window */
REKA_ZRODLA.push(
  // a card and a sticky note of the Wall: the Wall carries them itself (30-wall.js)
  { sel: '.wc[data-repo]', tylkoMenu: 1, opis: el => (R[el.dataset.repo] ? rekaOpisProjektu(el.dataset.repo, el.closest('section.win')?.dataset.id) : null) },
  { sel: '.wn[data-k]', tylkoMenu: 1, opis: el => { const tekst = (el.querySelector('textarea')?.value ?? el.querySelector('.wn-t, .wn-txt')?.textContent ?? el.textContent ?? '').trim(); return tekst ? { nazwa: tekst.split('\n')[0].slice(0, 40), glif: 't_notatki', wpis: { r: 'notatka', tekst: tekst.slice(0, 1000) }, wpisWazny: true } : null; } },
  // a version of a game, before the tile it stands on
  { sel: 'a.vr-a[data-wersja]', opis: el => {
    const w = L.wins[el.closest('section.win')?.dataset.id], name = el.closest('[data-repo]')?.dataset.repo || el.closest('[data-reka-repo]')?.dataset.rekaRepo || w?.pin || store.sel, r = R[name], v = el.dataset.wersja;
    if (!r) return null;
    const n = (r.short || name) + ' · ' + (el.querySelector('.vr-n')?.textContent || v.slice(0, 7)), o = rekaOpisGry(name);
    return { ...o, wpis: { r: 'link', url: '/jaskinia/#gra~' + name + (v === 'glowna' ? '' : '~' + v), n }, wpisWazny: true, nazwa: n, okno: o.okno ? () => ({ typ: 'gra', st: v === 'glowna' ? {} : { wersja: v }, pin: name }) : null };
  } },
  { sel: '.krow > .khead, .spis-r, .st-tbl tr[data-repo], .parcel, .play-tile', opis: el => {
    const win = el.closest('section.win'), name = el.closest('[data-repo]')?.dataset.repo;
    if (!win || !name || !R[name]) return null;
    return el.matches('.play-tile') ? rekaOpisGry(name, win.dataset.id) : rekaOpisProjektu(name, win.dataset.id);
  } },
  // a work, a tool and a kind of window in „Warsztat” (25 Dec: pulled by its picture a work came out as a note full of „data:image/webp;base64…”)
  { sel: '.wr-k[data-praca], .wr-k[data-gosc], .wr-k[data-okno]', opis: el => {
    const d = el.dataset, n = el.querySelector('b')?.textContent || el.title, obraz = el.querySelector('img')?.src;
    return rekaOpisWpisu(d.praca ? { r: 'rzecz', id: d.praca, k: 'siedlisko', n } : d.gosc ? { r: 'rzecz', id: d.gosc, k: 'gosc', n } : { r: 'okno', okno: d.okno }, n, { obraz });
  } },
  // the tiles of an empty window: a kind of window or a tool
  { sel: '.ch-tile.ob', opis: el => (el.rekaOpis ? { ...el.rekaOpis } : null) },
  { sel: '.ch-tile[data-type], .ch-tile[data-gosc]', opis: el => { const d = el.dataset, n = el.querySelector('b')?.textContent || ''; return rekaOpisWpisu(d.gosc ? { r: 'rzecz', id: d.gosc, k: 'gosc', n } : { r: 'okno', okno: d.type }, n); } },
  // the name of a project anywhere else: a link to it (the findings, the changes), a row that is about it (the facts of the year, the ridges of the history). One mark for whatever window comes next: data-projekt
  { sel: 'a[href^="#repo~"], [data-projekt]', opis: el => { const n = el.dataset.projekt || decodeURIComponent(el.getAttribute('href').slice(6)); return R[n] ? rekaOpisProjektu(n, el.closest('section.win')?.dataset.id) : null; } },
  // „Co nowego”: the new thing itself
  { sel: '.cn-kb[data-nowe], .cn-w[data-nowe]', opis: el => {
    const { rzeczy, wersje } = coNowego(), k = el.dataset.nowe, n = rzeczy.find(x => x.k === k) || wersje.find(x => x.k === k);
    if (!n) return null;
    const praca = n.rzecz && praceLista().some(p => p.id === n.rzecz), pulpit = n.rzecz && (PULPITY.lista || []).some(p => p.id === n.rzecz);
    const wpis = n.rzecz ? { r: 'rzecz', id: n.rzecz, k: praca ? 'siedlisko' : pulpit ? 'pulpit' : 'gosc', n: n.co } : n.gra ? { r: 'gra', repo: n.gra } : n.link ? { r: 'link', url: n.link[0] === '#' ? '/jaskinia/' + n.link : n.link, n: n.co } : null;
    return wpis && rekaOpisWpisu(wpis, n.co, { obraz: el.querySelector('img')?.src });
  } },
  // a model of this browser and a file of the house (57, 57c)
  { sel: '.mt-tile[data-mat]', opis: el => ({ nazwa: el.querySelector('.mt-name')?.textContent || el.title, glif: 't_materialy', obraz: el.querySelector('img')?.src,
    wpis: { r: 'link', url: '/jaskinia/#m~' + el.dataset.mat, n: el.title }, wpisWazny: true, okno: () => ({ typ: 'materialy', st: { sel: el.dataset.mat } }) }) },
  { sel: '.mt-cap b[data-mat]', opis: el => ({ nazwa: el.textContent, glif: 't_materialy', obraz: document.querySelector(`.mt-tile[data-mat="${CSS.escape(el.dataset.mat)}"] img`)?.src, wpis: { r: 'link', url: '/jaskinia/#m~' + el.dataset.mat, n: el.textContent }, wpisWazny: true, okno: () => ({ typ: 'materialy', st: { sel: el.dataset.mat } }) }) },
  { sel: '.mt-rchip[data-z-repo]', opis: el => { const r = MAT_REPO[+el.dataset.zRepo]; return r ? { nazwa: r[0], glif: 't_materialy', wpis: { r: 'link', url: `https://github.com/Jozzpoly/${r[1]}/blob/main/${r[2]}`, n: r[0] }, wpisWazny: true, daje: () => matDajeRepo(r) } : null; } },
  { sel: '[data-dom-plik]', opis: el => rekaOpisWpisu({ r: 'rzecz', k: 'plik', id: el.dataset.domPlik, n: el.title }, el.title) },
  // „Skocz” (Ctrl+K) and „Połóż tu…”: a line of the list
  { sel: '.jk-menu.skocz .mi', opis: el => { const x = el.rekaCo; return x && (x.projekt ? rekaOpisProjektu(x.projekt) : x.co.r === 'gra' ? rekaOpisGry(x.co.repo) : rekaOpisWpisu(x.co, x.label)); } },
  // the name and the sign on a project's card
  { sel: '[data-reka-repo] h1, [data-reka-repo] > :first-child', opis: el => { const name = el.closest('[data-reka-repo]').dataset.rekaRepo; return R[name] ? rekaOpisProjektu(name) : null; } },
  // a link written in a word or anywhere else
  { sel: 'a.jk-a', opis: el => {
    const u = new URL(el.getAttribute('href'), location.href), a = ADR.czytajLink(u.href, location.href), nazwa = el.querySelector('span')?.textContent || el.textContent;
    const wpis = { r: 'link', url: u.origin === location.origin ? u.pathname + u.hash : u.href, n: nazwa.slice(0, 80) };
    return { wpis, wpisWazny: true, nazwa, glif: 'link', czekaj: a && a.id && !a.wersja && !a.miejsce.length ? startZAdresu(u.href) : null };
  } },
  // a word of the Rozmowa, taken by the face or the hour beside it
  { sel: '.rz-gr > .rz-av, .rz-kto small, .rz-cz-t', opis: el => {
    const s = el.matches('.rz-cz-t') ? el.nextElementSibling : el.closest('.rz-gr')?.querySelector('.rz-s'), x = s && RZ.slowa.get(s.dataset.id);
    if (!x) return null;
    const n = rzAutor(x).imie + ': ' + rzCzyste(x.cechy.tresc || '').replace(/\s+/g, ' ').slice(0, 48);
    const wt = rzWatki().find(w => w.slowa.some(q => q.id === x.id));
    return { wpis: { r: 'rzecz', id: x.id, k: 'slowo', n }, wpisWazny: true, nazwa: n, glif: 't_rozmowa', typ: 'rozmowa', okno: wt ? () => { RZ.cel = x.id; return { typ: 'rozmowa', st: { watek: wt.k } }; } : null }; // the conversation opens at this very word
  } },
);
/* a picture inside Jaskinia is part of the thing it shows: the browser must not carry it off by itself as an address or a string of its bytes */
document.addEventListener('dragstart', e => { const el = e.target; if (el instanceof HTMLImageElement && el.closest('.jk, .jk-menu') && !el.closest('[draggable="true"], .rz-s')) e.preventDefault(); });
/* a mouse carries from any part of a source; a button, a link or a field inside it keeps its own job */
document.addEventListener('pointerdown', e => {
  if (e.button !== 0 || reka58 || !e.target.closest) return;
  for (const z of REKA_ZRODLA) {
    if (z.tylkoMenu) continue; // carried by a hand of its own (the Wall): only named here, for the menu and for Ctrl+C
    const el = e.target.closest(z.sel); if (!el) continue;
    const inner = e.target.closest('button, a, input, select, textarea, summary, label');
    if (inner && inner !== el && el.contains(inner) && !inner.matches('.spis-b') && !el.matches('.play-tile, .cn-kb, .cn-w')) return;
    if (e.pointerType === 'touch' && el.closest('.jk-menu')) return;
    const opis = z.opis(el, e); if (!opis) continue;
    return niesRzecz(e, { el, ...opis }, { nieudane: z.nieudane && z.nieudane(el, e.clientX, e.clientY) });
  }
}, true);
document.head.append(h('style', { id: 'jk-reka-styl', text: `
.jk-ghost.jk-reka{grid-template-columns:34px minmax(0,1fr);column-gap:10px;row-gap:1px;padding:8px 13px 8px 9px;max-width:min(330px,calc(100vw - 16px));z-index:140}
.jk-reka .znak{grid-row:1/3;width:34px;height:34px;border-radius:7px;overflow:hidden;background:var(--plate)}.jk-ghost.jk-reka .znak>img{width:100%;height:100%;object-fit:cover}.jk-reka .znak>canvas,.jk-reka .znak>svg{max-width:30px;max-height:30px}
.jk-ghost.jk-reka b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.jk-ghost.jk-reka span.co{grid-column:2;margin:0;font-size:13px;font-weight:650;color:var(--hand);text-wrap:balance}.jk-ghost.jk-reka.nie{border-color:var(--rule-2)}.jk-ghost.jk-reka.nie span.co{color:var(--ink-3);font-weight:500}
.jk .w-rece{opacity:.4}.jk .reka-cel{outline:2px solid var(--hand)!important;outline-offset:-2px}.jk .jk-tab.reka-cel{background:color-mix(in srgb,var(--hand) 22%,transparent)}
.jk.reka-niesie,.jk.reka-niesie *{cursor:grabbing!important;user-select:none}.jk.dragging.reka-niesie .wbody{pointer-events:auto}
.rz-gr>.rz-av,.rz-kto small,.rz-cz-t,[data-reka-repo] h1,[data-reka-repo]>:first-child,.cn-w,.mt-tile,.mt-cap b,.mt-rchip,[data-dom-plik]{cursor:grab}
.jk.phone :is(.rz-gr>.rz-av,.rz-kto small,.rz-cz-t,.play-tile,.cn-kb,.cn-w,.mt-tile,[data-reka-repo] h1,.spis-r,.krow>.khead,a.jk-a){-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
` }));
window.__REKA = { nowyPulpit: o => nowyPulpit(o), pulpitPoloz: (w, p) => pulpitPoloz(w, p), pulpitTu: () => pulpitTu(), pdlApi: () => pdlApi() }; // for the probe: these live inside the shell's own scope
