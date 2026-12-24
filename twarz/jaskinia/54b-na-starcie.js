/* ---------- What may lie on Start besides projects (24 Dec 2026, Opus czatu) ----------
   Jozz, 24 Dec 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.”
   A thing on Start is a shortcut (twarz/przestrzen/polozone.mjs says its shape): this file knows its face (name, sign, picture) and what a double click does.
   It opens the way the same thing opens anywhere else: a window over Start through openWinOfType, a thing of the house through otworzRzecz (59a), a game through „Zagraj”. */
const START_CZEKA = 'jaskinia:start:polozyc'; // laid from another tab, while Start was not on the screen: it takes them in when it stands
const START_ZNAK = { siedlisko: 't_praca', gosc: 't_przyrzad', kanal: 't_rozmowa', slowo: 't_rozmowa', pulpit: 'layers', plik: 't_materialy', wersja: 'play' };
const startZnak = g => (ICONS[g] ? g : 't_karta');
function startOpisz(w) {
  if (w.r === 'okno') { const T = TYPES[w.okno]; return { nazwa: w.moja || (T ? t(T.name) : w.n || w.okno), opis: T ? t(T.desc) : t('Tego okna już nie ma.'), glif: startZnak(T && T.glyph), ton: 'okno' }; }
  if (w.r === 'gra') { const r = R[w.repo], o = r && B.obrazGry(r); return { nazwa: w.moja || (r ? r.short || r.name : w.n || w.repo), opis: t('gra'), glif: 'play', ton: 'gra', obraz: o ? String(o.src || o) : '' }; }
  if (w.r === 'link') return { glif: 'link', ton: 'link' }; if (w.r === 'teczka') return { nazwa: w.moja || w.n || t('Teczka'), ton: 'teczka', glif: 'teczka' };
  if (w.r !== 'rzecz') return {};
  const g = w.k === 'gosc' ? guestNow(w.id) : null, p = w.k === 'siedlisko' ? praceLista().find(x => x.id === w.id) : null, k = w.k === 'kanal' && RZ.kanaly ? RZ.kanaly.get(w.id) : null, nz = p ? p.nazwa : g ? g.tytul : k ? '#' + k.nazwa : '';
  return { nazwa: w.moja || nz || w.n || t('rzecz z domu'), opis: p ? (guestNow(p.gosc) ? t('praca w: {0}', guestNow(p.gosc).tytul) : t('praca')) : g ? lstr(g.opis, 90) : k ? lstr(k.opis, 90) || t('rozmowa') : { pulpit: t('pulpit z domu'), slowo: t('słowo w rozmowie'), plik: '' }[w.k] ?? '',
    glif: startZnak(START_ZNAK[w.k]), ton: w.k, ...(w.k === 'plik' ? { obraz: new URL('/api/srodowisko/bajty?rzecz=' + w.id, location.href).href } : {}) };
}
/* the picture of a work or a tool comes a moment later: it is read or drawn as in „Tworzenie” (52b-prace.js, 52c-warsztat.js) */
async function startObraz(w) {
  if (w.r !== 'rzecz' || !['siedlisko', 'gosc'].includes(w.k) || !hasMiejsce()) return null;
  if (w.k === 'gosc') { await readGuests(); const g = guestNow(w.id); return g ? obrazNarzedzia(g) : null; }
  await Promise.all([readGuests(), praceCzytaj()]); const p = praceLista().find(x => x.id === w.id); if (!p) return null;
  const r = await pracaPelna(p.id, p.wersja), c = r && r.cechy; if (!c) return null;
  return pracaObrazOk(c.obraz) ? c.obraz : c.stan ? await pracaNarysuj(p, c.stan) || null : null;
}
function startOtworz(w) {
  if (w.r === 'okno') { if (!TYPES[w.okno]) return jtoast(t('Tego okna już nie ma.')); return naWierzch(openWinOfType(w.okno, { free: true, w: 0.56, h: 0.78 })); }
  if (w.r === 'gra') { const r = R[w.repo]; if (!r) return jtoast(t('Tego projektu nie ma w danych.')); if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r)); return; }
  if (w.r === 'link') { if (/^[/#]/.test(w.url)) location.assign(w.url); else window.open(w.url, '_blank', 'noopener'); return; }
  if (w.r !== 'rzecz') return;
  const a = { id: w.id, miejsce: [], wersja: null };
  return (['siedlisko', 'gosc'].includes(w.k) ? Promise.resolve({ id: w.id, tytul: w.n || '', rodzaj: w.k + '/1', cechy: {} }) : rzGet('/api/srodowisko/rzecz?historia=1&id=' + w.id).then(({ d }) => d && d.rzecz))
    .then(r => (r ? otworzRzecz(r, a) : oknoRzeczy(a))).catch(err => { console.error(err); oknoRzeczy(a); });
}
/* „Połóż tu…”: the list of Ctrl+K, only that a line puts the thing down instead of opening it */
function startWybierz(at, poloz, { zdjete = [], oddaj, karteczka, teczka } = {}) {
  const l = karteczka ? [{ label: t('Karteczka'), desc: t('notatka przyklejona do Startu; piszesz od razu'), icon: 'pencil', act: karteczka }] : []; if (teczka) l.push({ label: t('Nowa teczka'), desc: t('folder: wkładasz do niej, co chcesz'), icon: 'teczka', act: teczka }); // looked for here on a phone, by „kart” and „notat” (a stranger's hand, 24 Dec)
  let glowa = null; for (const x of skoczPozycje()) { if (x.head) { glowa = x; continue; } if (!x.co) continue; if (glowa) { l.push(glowa); glowa = null; } l.push({ ...x, ...(x.co.r === 'gra' ? { desc: t('gra') } : {}), act: () => poloz(x.co) }); }
  const zd = zdjete.length ? [{ head: t('Zdjęte z tego układu') }, ...zdjete.map(z => ({ label: z.nazwa, desc: t('projekt wraca na Start'), icon: 't_karta', act: () => oddaj(z.id) }))] : [];
  openMenu(root.querySelector('.jk-brand') || root, zdjete.length > 6 ? [...l, ...zd] : [...zd, ...l], // a few taken off lie on top; an empty desk has all of them, at the end
    phone ? null : at || { x: innerWidth / 2 - 180, y: 90 }, 'types skocz', { szukaj: t('Połóż: okno, gra, praca, narzędzie, rozmowa…') });
  if (hasMiejsce() && !PRACE.lista) Promise.all([readGuests(), praceCzytaj()]).catch(() => {});
}
/* a picture dropped on Start or pasted: it stays in the house, so he says yes to who will see it (as in a tool's window, 52d) */
async function startMniejszy(plik) {
  if (plik.size <= OKNO_WGRYWA && /png|jpe?g|gif/.test(plik.type)) { const b = await createImageBitmap(plik).catch(() => null), u8 = new Uint8Array(await plik.arrayBuffer()); return b ? { u8, w: b.width, h: b.height } : null; }
  const b = await createImageBitmap(plik).catch(() => null); if (!b) return null; const k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  for (const q of [0.9, 0.75, 0.55]) { const o = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (o && o.size <= OKNO_WGRYWA) return { u8: new Uint8Array(await o.arrayBuffer()), w: c.width, h: c.height }; } return null;
}
async function startPlik(plik, at, tlem = false) {
  if (miejsceJa !== true) { jtoast(hasMiejsce() ? t('Obrazek na Starcie zostawia właściciel, bo leży w domu.') : t('Tu nie ma domu, w którym obrazek mógłby leżeć.')); return null; }
  const m = await startMniejszy(plik); if (!m) { jtoast(t('Tego obrazka nie umiem przeczytać: {0}.', plik.name)); return null; }
  const nazwa = lstr(plik.name, 80) || t('obrazek'), tak = await new Promise(wynik => { askPop(oknoKotwica(at), { title: tlem ? t('Obrazek na tło') : t('Obrazek na Start'), text: tlem ? t('Zrobić z „{0}” ({1}) tło Startu? Zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.', nazwa, oknoRozmiar(m.u8.length)) : t('Położyć „{0}” ({1}) na Starcie? Zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.', nazwa, oknoRozmiar(m.u8.length)), ok: tlem ? t('Ustaw tło') : t('Połóż'), okClass: '', cancel: t('Nie') }, () => wynik(true)); oknoPoZamknieciu(() => setTimeout(() => wynik(false), 0)); });
  if (!tak) return null;
  try { const id = await plikDoDomu(m.u8, nazwa), k = Math.min(1, 320 / m.w, 260 / m.h); return { r: 'rzecz', k: 'plik', id, n: nazwa.replace(/\.[a-z0-9]{2,5}$/i, ''), szer: Math.max(90, Math.round(m.w * k)), wys: Math.max(70, Math.round(m.h * k)) }; } catch (err) { jtoast(t('dom nie przyjął pliku: {0}', String(err && err.message || err).slice(0, 160)), null, 9000); return null; }
}
/* the background of a layout (przestrzen/tlo.mjs): a picture he laid on Start, a frame of a game, or a file from his computer */
const startObrazTla = w => (w.r === 'rzecz' ? new URL('/api/srodowisko/bajty?rzecz=' + w.id, location.href).href : w.r === 'gra' && R[w.repo] && B.obrazGry(R[w.repo]) ? String(B.obrazGry(R[w.repo]).src) : null);
const startTla = () => [...startObrazyLezace(), ...REPOS.filter(r => B.obrazGry(r)).map(r => ({ tlo: { r: 'gra', repo: r.name }, nazwa: r.short || r.name }))];
const startObrazyLezace = () => { const api = startZywy(), d = (api && api.regula.dodane) || {}, o = api && api.regula.tlo, l = Object.values(d).filter(x => x && x.r === 'rzecz' && x.k === 'plik').map(x => ({ tlo: { r: 'rzecz', id: x.id }, nazwa: x.moja || x.n || t('obrazek') })); return o && o.r === 'rzecz' && !l.some(x => x.tlo.id === o.id) ? [{ tlo: { r: 'rzecz', id: o.id }, nazwa: t('obecne') }, ...l] : l; };
const startTloZPliku = at => new Promise(wynik => { const p = h('input', { type: 'file', accept: 'image/*' }); p.addEventListener('change', async () => { const f = p.files[0]; wynik(f ? await startPlik(f, at, true).then(w => w && { r: 'rzecz', id: w.id }) : null); }); p.addEventListener('cancel', () => wynik(null)); p.click(); });
/* a link into this Jaskinia lands as the thing it leads to, not as an address */
async function startZAdresu(url) {
  const u = new URL(url, location.href); if (u.origin !== location.origin) return null;
  const a = ADR.czytajLink(u.href, location.href); if (!a || !a.id || a.miejsce.length || a.wersja) return u.hash && u.pathname.startsWith('/jaskinia') ? { r: 'link', url: u.pathname + u.hash } : null;
  const { d } = await rzGet('/api/srodowisko/rzecz?historia=1&id=' + a.id), r = d && d.rzecz; return r ? { r: 'rzecz', id: r.id, k: linkRodzaj(r), n: lstr(r.tytul, 80) } : null;
}
/* a window's shortcut: what it shows, when that has an address in the house, or the window itself */
function startSkrot(id) {
  const w = L.wins[id], T = typeOf(w); if (!w || ['przestrzen', 'wybor', 'karta'].includes(w.type)) return null;
  if (w.type === 'gra') return R[w.pin || store.sel] ? { r: 'gra', repo: (R[w.pin || store.sel]).name } : null;
  const p = pracaOkna(id); if (p) return { r: 'rzecz', id: p.id, k: 'siedlisko', n: p.nazwa };
  if (T.okno && GOSC_ID.test(T.okno)) return { r: 'rzecz', id: T.okno, k: 'gosc', n: T.name }; if (w.type === 'przyrzad' && w.st.gosc && GOSC_ID.test(w.st.gosc.id || '')) return { r: 'rzecz', id: w.st.gosc.id, k: 'gosc', n: winTitle(id) };
  return TYPES[w.type] && TYPES[w.type].group ? { r: 'okno', okno: w.type } : null;
}
// the Start on the screen, or the one that stands behind another tab: it lives on there and takes things as well
const startZywy = () => { const l = [...PRZ.values()].filter(p => p.inst && p.inst.api.okno.w > 0); return (l.find(p => p.box.isConnected && p.box.clientWidth) || l[0] || {}).inst?.api || null; };
function startPoloz(wpis) {
  const api = startZywy(), nazwa = startOpisz(wpis).nazwa || wpis.n || '', pokaz = { label: t('Pokaż'), act: () => { const s = store.spaces.find(x => Object.values(x.L.wins).some(q => q.type === 'przestrzen')); if (s) setSpace(s.id); else openWinOfType('przestrzen', { w: 0.8, h: 0.86 }); } };
  if (api && api.poloz(wpis)) { jtoast(t('„{0}” leży na Starcie.', nazwa), document.querySelector('.prz-scena')?.offsetWidth ? null : pokaz, 8000); return; }
  let l = []; try { l = arr(JSON.parse(lsGet(START_CZEKA) || '[]')); } catch { /* a broken note: start a new one */ } lsSet(START_CZEKA, JSON.stringify([...l, wpis].slice(-20)));
  jtoast(t('„{0}” leży na Starcie.', nazwa), pokaz, 8000);
}
/* A link to a layout of Start: #start~ikony (a ready pattern) or #start~<id> (a sketch an agent left in the house, przestrzen/uklady.mjs). Start comes on the screen and shows it on his own
   projects at once; nothing is changed until he takes it. On 15 Dec he told Astra: „do tego taki pulpit możesz zostawic i dać mi przejąć pracę” */
let startUkladCzeka = null;
function startUklad(co) {
  const ma = s => Object.values(s.L.wins).some(q => q.type === 'przestrzen'), teraz = store.spaces.find(s => s.id === store.cur), sp = teraz && ma(teraz) ? teraz : store.spaces.find(s => s.preset === 'start' && ma(s)) || store.spaces.find(ma);
  startUkladCzeka = { co, od: Date.now() }; if (sp && sp.id !== store.cur) setSpace(sp.id); if (L.max && L.wins[L.max] && L.wins[L.max].type !== 'przestrzen') toggleMax(L.max); if (!allIds().some(id => L.wins[id].type === 'przestrzen')) openWinOfType('przestrzen', { w: 0.8, h: 0.86 });
  const id = allIds().find(x => L.wins[x].type === 'przestrzen') || null; if (phone && id && phoneCurrent() !== id) phoneSwitch(id); setTimeout(startUkladPokaz, 0); return id;
}
function startUkladPokaz() {
  const c = startUkladCzeka, p = c && [...PRZ.values()].find(q => q.inst && q.box.isConnected && q.box.clientWidth > 0 && q.inst.api.okno.w > 0); if (!p) return;
  startUkladCzeka = null; if (Date.now() - c.od > 30000) return;
  // windows over Start would cover what he came to see: they go down to its bar, as with D, and „Nie teraz” gives them back
  const zeszly = !phone && startNadStartem().length > 0 && startPokazPulpit() !== false;
  p.inst.api.pokazUklad(c.co, { poNie: zeszly ? () => { if (!startNadStartem().length) startPokazPulpit(); } : null }).catch(err => console.error(err));
}
function startWez(api) { // Start stands: what waited for it lies down in a row from the middle
  startUkladPokaz();
  let l = []; try { l = arr(JSON.parse(lsGet(START_CZEKA) || '[]')); } catch { /* nothing readable waits */ } if (!l.length) return; lsSet(START_CZEKA, '[]');
  const b = document.querySelector('.prz-scena')?.getBoundingClientRect(); l.forEach((w, i) => api.poloz(w, b && { x: b.left + b.width / 2 + 26 * i, y: b.top + b.height / 2 + 26 * i }));
}
/* ---------- the windows over Start, on its lower edge ----------
   A desk with windows over it needs the place where they are counted (his 18:15: „pulpitu jak windowsie i w linuxach”; 23 Dec: he looked for a window he had put away).
   A button is a window: a click brings it to the front, a click on the one in front puts it away, the next one gives it back as it was. The last button shows the desk and
   gives the windows back (D). They sleep the way a window carried past the edge sleeps (50-shell.js), so a game goes on where it stood; `pas` says that this bar holds the button. */
const startNadStartem = () => { const kol = Object.keys(L.wins); return L.floats.filter(f => !f.przy && L.wins[f.id] && L.wins[f.id].type !== 'przestrzen').map(f => f.id).sort((a, b) => kol.indexOf(a) - kol.indexOf(b)); };
/* What sleeps at the lower edge has its button here too, a tile of the layout like a window over the desk: as a button of that edge it lay on the legend, on the names or on the zoom
   (his recording, 24 Dec, 0:36: „Puls” over the zoom) */
const naPasku = c => !!c.pas || c.side === 'bottom';
const startSpiace = () => (L.closed || []).filter((c, i, l) => naPasku(c) && (!c.grp || l.findIndex(x => x.grp === c.grp) === i));
const startPasStoi = (bez = null) => !phone && !L.max && [...PRZ].some(([id, p]) => id !== bez && startDol(p)); // bez: Start itself in the hand takes its strip along
/* The strip itself (with the zoom, the legend and those buttons). Where it stands at the bottom of the stage, a window on a half ends above it, as above the taskbar of a system */
const startDol = p => { const d = p.pasOkien && p.pasOkien.parentElement; return d && d.offsetHeight ? d : null; };
let startPasByl = '';
const startPasJest = () => [...PRZ.values()].map(p => (startDol(p) ? 1 : 0)).join('');
function startPodloga(Hh) { // asked by apply() alone, so it also remembers what the screen was drawn for
  startPasByl = startPasJest(); for (const [id, p] of PRZ) { const r = rects.wins[id], d = r && r.y + r.h > Hh - 2 && startDol(p); if (d) return d.offsetHeight + 1; } return 0;
}
function startPasPx() { // the strip in px of the stage, for the picture of a window going down onto it
  const d = [...PRZ.values()].map(startDol).find(Boolean), s = stageRect(), r = d && d.getBoundingClientRect(); return r ? { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height } : { x: 0, y: s.height - 24, w: s.width, h: 24 };
}
/* Start comes up a second or more after the windows, and its strip with it. Until 24 Dec the buttons of the windows put away on it were drawn on the lower edge meanwhile, and nobody took them off
   when the strip came: they lay over the names on it until some window moved („duchy”, a blind hand). So they wait for the strip, eight seconds at the most (a Start that did not load
   must not keep them), and a strip that comes, goes or gets too narrow has everything set anew */
let startOd = 0;
function startWstaje() {
  const id = phone ? null : allIds().find(x => L.wins[x].type === 'przestrzen'); if (!id || PRZ.has(id)) { startOd = 0; return false; }
  if (!startOd) { startOd = Date.now(); setTimeout(() => { if (startOd) apply(); }, 8100); } return Date.now() - startOd < 8000;
}
const startPasRO = typeof ResizeObserver === 'function' ? new ResizeObserver(() => requestAnimationFrame(() => { if (startPasJest() !== startPasByl) apply(); })) : null;
function startUspij(ids, razem = null) {
  const s = stage.getBoundingClientRect(), wpisy = ids.map(id => { const g = document.querySelector(`.prz-okna button[data-okno="${CSS.escape(id)}"]`), r = g && g.getBoundingClientRect(), e = closedEntry(id, 'bottom', r && s.width ? clamp((r.left + r.width / 2 - s.left) / s.width, 0, 1) : 0.5); return e && Object.assign(e, { pas: 1 }, razem ? { razem } : {}); }).filter(Boolean); if (!wpisy.length) return false;
  return commit(razem ? t('pulpit na wierzchu') : t('uśpienie okna {0}', tname(ids[0])), () => { let n = 0; for (const e of wpisy) if (closeWin(L, e.id)) { L.closed = (L.closed || []).filter(c => c.id !== e.id); L.closed.push(e); n++; } trimClosed(L); return n ? undefined : false; });
}
function startPokazPulpit() { // all of them at once, and back the same way, in the order they stood
  const na = L.floats.filter(f => !f.przy && L.wins[f.id] && L.wins[f.id].type !== 'przestrzen').map(f => f.id); if (na.length) return startUspij(na, Date.now());
  const sp = startSpiace().filter(c => c.razem), ost = sp.length ? Math.max(...sp.map(c => c.razem)) : 0, l = sp.filter(c => c.razem === ost); if (!l.length) return false;
  return commit(t('okna z powrotem nad pulpitem'), () => { L.closed = L.closed.filter(c => !l.includes(c)); for (const c of l) { const id = !(L.wins[c.id] || (RT.has(c.id) && RT.get(c.id).space !== space.id)) ? c.id : newWinId(); L.wins[id] = clone(c.win); L.floats.push({ id, ...c.float }); bokOddaj(id, c.bok); } });
}
function startPasKlik(id) { const wierzch = L.floats.filter(f => !f.przy).at(-1); if (wierzch && wierzch.id === id) startUspij([id]); else naWierzch(id); }
function startPasRysuj() {
  for (const p of PRZ.values()) {
    const el = p.pasOkien; if (!el || !el.isConnected) continue; if (startPasRO && !p.pasWidac) { p.pasWidac = 1; startPasRO.observe(el.parentElement); }
    const na = phone ? [] : startNadStartem(), sp = phone ? [] : startSpiace(), wierzch = (L.floats.filter(f => !f.przy).at(-1) || {}).id, znak = JSON.stringify([na.map(id => [id, winTitle(id), L.wins[id].type]), sp.map(c => [c.key, closedName(c)]), wierzch]); if (el.dataset.znak === znak) continue; el.dataset.znak = znak;
    const guzik = (nazwa, glif, kl, tytul, act, menu, id) => { const b = h('button', { class: 'prz-ok ' + kl, type: 'button', title: tytul, ...(id ? { 'data-okno': id } : {}), onclick: e => { e.stopPropagation(); act(); } }, icon(glif, 13), h('span', { text: nazwa })); b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); menu(e, b); }); b.addEventListener('auxclick', e => { if (e.button === 1 && id) { e.preventDefault(); closeW(id); } }); return b; };
    fill(el, ...na.map(id => guzik(winTitle(id), typeOf(L.wins[id]).glyph, id === wierzch ? 'gora' : '', id === wierzch ? t('{0}: klik chowa, następny oddaje', winTitle(id)) : t('{0}: klik daje na wierzch', winTitle(id)), () => startPasKlik(id), (e, b) => winMenu(id, b, { x: e.clientX, y: e.clientY }), id)),
      ...sp.map(c => guzik(closedName(c), typeOf(c.win).glyph, 'spi', t('{0}: schowane, klik oddaje takie, jakie było', closedName(c)), () => restoreClosed(c.key), (e, b) => openMenu(b, [{ head: closedName(c) }, { label: t('Przywróć'), icon: 'restore', act: () => restoreClosed(c.key) }, { label: t('Zapomnij'), icon: 'close', act: () => forgetClosed(c.key) }], { x: e.clientX, y: e.clientY }))),
      na.length || sp.some(c => c.razem) ? h('button', { class: 'prz-ok pulp', type: 'button', title: na.length ? t('Pokaż pulpit: chowa wszystkie okna nad nim (D)') : t('Oddaj okna, które stały nad pulpitem (D)'), 'aria-label': na.length ? t('Pokaż pulpit') : t('Oddaj okna'), onclick: e => { e.stopPropagation(); startPokazPulpit(); } }, icon(na.length ? 'minim' : 'restore', 13)) : null);
  }
}
const startPowloka = () => ({ pasekOkien: h('div', { class: 'prz-okna', role: 'toolbar', 'aria-label': t('Okna nad Startem') }), pokazPulpit: startPokazPulpit, ikona: (g, px) => icon(startZnak(g), px), opiszPolozona: startOpisz, obrazPolozonej: startObraz, otworzPolozona: startOtworz, wybierzDoPolozenia: startWybierz, plikNaStart: startPlik, obrazTla: startObrazTla, tla: startTla, tloZPliku: startTloZPliku, zAdresu: startZAdresu,
  ktoWidzi: () => (miejsceJa === true ? t('Widzi ją każdy, kto wejdzie do Jaskini, tak jak cały Start. Gotowe? Dotknij obok.') : t('Zostaje w tej przeglądarce. Gotowe? Dotknij obok.')) });
