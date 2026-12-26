/* ---------- What may lie on Start besides projects (24 Dec 2026, Opus czatu) ----------
   Jozz, 24 Dec 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.”
   A thing on Start is a shortcut (twarz/przestrzen/polozone.mjs says its shape): this file knows its face (name, sign, picture) and what a double click does.
   It opens the way the same thing opens anywhere else: a window over Start through openWinOfType, a thing of the house through otworzRzecz (59a), a game through „Zagraj”. */
const START_CZEKA = 'jaskinia:start:polozyc'; // laid from another tab, while Start was not on the screen: it takes them in when it stands
const START_ZNAK = { siedlisko: 't_praca', gosc: 't_przyrzad', kanal: 't_rozmowa', slowo: 't_rozmowa', pulpit: 'layers', plik: 't_materialy', wersja: 'play' };
const startZnak = g => (ICONS[g] ? g : 't_karta');
const startIkona = (g, px) => (String(g).startsWith('repo~') && R[g.slice(5)] ? B.sigil(R[g.slice(5)], px) : icon(startZnak(g), px)); // a shortcut to a project carries the project's own rings (25 Dec: a chain link said nothing about whose it was)
/* a link into Jaskinia shows what it leads to: the project or the game, with its name and picture */
function startLink(w) {
  const m = /^\/jaskinia\/#(repo|gra)~([^~]+)(~.*)?$/.exec(w.url || ''), r = m && R[(() => { try { return decodeURIComponent(m[2]); } catch { return m[2]; } })()]; if (!r) return { glif: 'link', ton: 'link' };
  if (m[1] === 'repo') return { nazwa: w.moja || r.short || r.name, opis: t('projekt'), glif: 'repo~' + r.name, ton: 'link' };
  const o = B.obrazGry(r); return { nazwa: w.moja || w.n || r.short || r.name, opis: m[3] ? t('wersja gry') : t('gra'), glif: 'play', ton: 'gra', obraz: o ? o.src : '' };
}
function startOpisz(w) {
  if (w.r === 'pulpit') return glOpisz(w);
  if (w.r === 'okno') { const T = TYPES[w.okno]; return { nazwa: w.moja || (T ? t(T.name) : w.n || w.okno), opis: T ? t(T.desc) : t('Tego okna już nie ma.'), glif: startZnak(T && T.glyph), ton: 'okno' }; }
  if (w.r === 'gra') { const r = R[w.repo], o = r && B.obrazGry(r); return { nazwa: w.moja || (r ? r.short || r.name : w.n || w.repo), opis: t('gra'), glif: 'play', ton: 'gra', obraz: o ? String(o.src || o) : '' }; }
  if (w.r === 'link') return startLink(w); if (w.r === 'teczka') return { nazwa: w.moja || w.n || t('Teczka'), ton: 'teczka', glif: 'teczka' };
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
  if (w.r === 'pulpit') return glWejdz(w);
  if (w.r === 'okno') { if (!TYPES[w.okno]) return jtoast(t('Tego okna już nie ma.')); return naWierzch(openWinOfType(w.okno, { free: true, w: 0.56, h: 0.78 })); }
  if (w.r === 'gra') { const r = R[w.repo]; if (!r) return jtoast(t('Tego projektu nie ma w danych.')); if (B.HOOK.play?.(r) !== true) B.openUrl(B.adresGry(r)); return; }
  if (w.r === 'link') { if (/^[/#]/.test(w.url)) location.assign(w.url); else window.open(w.url, '_blank', 'noopener'); return; }
  if (w.r !== 'rzecz') return;
  const a = { id: w.id, miejsce: [], wersja: null };
  return (['siedlisko', 'gosc'].includes(w.k) ? Promise.resolve({ id: w.id, tytul: w.n || '', rodzaj: w.k + '/1', cechy: {} }) : rzGet('/api/srodowisko/rzecz?historia=1&id=' + w.id).then(({ d }) => d && d.rzecz))
    .then(r => (r ? otworzRzecz(r, a) : oknoRzeczy(a))).catch(err => { console.error(err); oknoRzeczy(a); });
}
/* „Połóż tu…”: the list of Ctrl+K, only that a line puts the thing down instead of opening it */
function startWybierz(at, poloz, { zdjete = [], oddaj, karteczka, teczka, naPulpit = false } = {}) { // naPulpit: a desk of a tab, where a project lies only when he has put it there
  const l = karteczka ? [{ label: t('Karteczka'), desc: naPulpit ? t('notatka przyklejona do pulpitu; piszesz od razu') : t('notatka przyklejona do Startu; piszesz od razu'), icon: 'pencil', act: karteczka }] : []; if (teczka) l.push({ label: t('Nowa teczka'), desc: t('folder: wkładasz do niej, co chcesz'), icon: 'teczka', act: teczka }); // looked for here on a phone, by „kart” and „notat” (a stranger's hand, 24 Dec)
  let glowa = null; for (const x of skoczPozycje()) { if (x.head) { glowa = x; continue; } if (!x.co) continue; if (glowa) { l.push(glowa); glowa = null; } l.push({ ...x, ...(x.co.r === 'gra' ? { desc: t('gra') } : {}), act: () => poloz(x.co) }); }
  const zd = zdjete.length ? [{ head: naPulpit ? t('Projekty') : t('Zdjęte z tego układu') }, ...zdjete.map(z => ({ label: z.nazwa, desc: naPulpit ? t('kafel projektu na tym pulpicie') : t('projekt wraca na Start'), icon: 't_karta', act: () => oddaj(z.id) }))] : [];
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
  const naP = pulpitTu() && !L.podloga.start; // the desk of a tab, not Start
  if (miejsceJa !== true) { jtoast(hasMiejsce() ? t('Obrazek na Starcie zostawia właściciel, bo leży w domu.') : t('Tu nie ma domu, w którym obrazek mógłby leżeć.')); return null; }
  const m = await startMniejszy(plik); if (!m) { jtoast(t('Tego obrazka nie umiem przeczytać: {0}.', plik.name)); return null; }
  const nazwa = lstr(plik.name, 80) || t('obrazek'), tak = await new Promise(wynik => { askPop(oknoKotwica(at), { title: tlem ? t('Obrazek na tło') : naP ? t('Obrazek na pulpit') : t('Obrazek na Start'), text: t(tlem ? (naP ? 'Zrobić z „{0}” ({1}) tło tego pulpitu? Obrazek zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.' : 'Zrobić z „{0}” ({1}) tło Startu? Zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.') : naP ? 'Położyć „{0}” ({1}) na tym pulpicie? Obrazek zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.' : 'Położyć „{0}” ({1}) na Starcie? Zostanie w domu i zobaczy go każdy, kto wejdzie do Jaskini.', nazwa, oknoRozmiar(m.u8.length)), ok: tlem ? t('Ustaw tło') : t('Połóż'), okClass: '', cancel: t('Nie') }, () => wynik(true)); oknoPoZamknieciu(() => setTimeout(() => wynik(false), 0)); });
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
// the Start on the screen, or the one that stands behind another tab: it lives on there and takes things as well. A desk of a tab is not Start (54c-podloga.js)
const maStart = L0 => !!(L0.podloga && L0.podloga.start) || Object.values(L0.wins).some(q => q.type === 'przestrzen'), startWidac = () => [...PRZ.values()].some(p => p.start && p.box.isConnected && p.box.clientWidth > 0);
const startZywy = () => { const l = [...PRZ.values()].filter(p => p.start && p.inst && p.inst.api.okno.w > 0); return (l.find(p => p.box.isConnected && p.box.clientWidth) || l[0] || {}).inst?.api || null; };
function startPoloz(wpis) {
  const api = startZywy(), nazwa = startOpisz(wpis).nazwa || wpis.n || '', pokaz = { label: t('Pokaż'), act: () => { const s = store.spaces.find(x => maStart(x.L)); if (s) setSpace(s.id); else openWinOfType('przestrzen', { w: 0.8, h: 0.86 }); } };
  if (api && api.poloz(wpis)) { jtoast(t('„{0}” leży na Starcie.', nazwa), startWidac() ? null : pokaz, 8000); return; }
  let l = []; try { l = arr(JSON.parse(lsGet(START_CZEKA) || '[]')); } catch { /* a broken note: start a new one */ } lsSet(START_CZEKA, JSON.stringify([...l, wpis].slice(-20)));
  jtoast(t('„{0}” leży na Starcie.', nazwa), pokaz, 8000);
}
/* A link to a layout of Start: #start~ikony (a ready pattern) or #start~<id> (a sketch an agent left in the house, przestrzen/uklady.mjs). Start comes on the screen and shows it on his own
   projects at once; nothing is changed until he takes it. On 15 Dec he told Astra: „do tego taki pulpit możesz zostawic i dać mi przejąć pracę” */
let startUkladCzeka = null;
function startUklad(co) {
  const ma = s => maStart(s.L), teraz = store.spaces.find(s => s.id === store.cur), sp = teraz && ma(teraz) ? teraz : store.spaces.find(s => s.preset === 'start' && ma(s)) || store.spaces.find(ma);
  startUkladCzeka = { co, od: Date.now() }; if (sp && sp.id !== store.cur) setSpace(sp.id); if (L.max && L.wins[L.max] && L.wins[L.max].type !== 'przestrzen') toggleMax(L.max); if (!maStart(L)) openWinOfType('przestrzen', { w: 0.8, h: 0.86 });
  const id = allIds().find(x => L.wins[x].type === 'przestrzen') || null; if (phone && id && phoneCurrent() !== id) phoneSwitch(id); else if (phone && !id) telPulpit(); setTimeout(startUkladPokaz, 0); return id;
}
function startUkladPokaz() {
  const c = startUkladCzeka, p = c && [...PRZ.values()].find(q => q.start && q.inst && q.box.isConnected && q.box.clientWidth > 0 && q.inst.api.okno.w > 0); if (!p) return;
  startUkladCzeka = null; if (Date.now() - c.od > 30000) return;
  // windows over Start would cover what he came to see: they go down to its bar, as with D, and „Nie teraz” gives them back
  const zeszly = !phone && startNadStartem().length > 0 && startPokazPulpit() !== false;
  p.inst.api.pokazUklad(c.co, { poNie: zeszly ? () => { if (!startNadStartem().length) startPokazPulpit(); } : null }).catch(err => console.error(err));
}
function startWez(api, box) { // Start stands: what waited for it lies down in a row from the middle
  startUkladPokaz();
  let l = []; try { l = arr(JSON.parse(lsGet(START_CZEKA) || '[]')); } catch { /* nothing readable waits */ } if (!l.length) return; lsSet(START_CZEKA, '[]');
  const b = (box || document).querySelector('.prz-scena')?.getBoundingClientRect(); l.forEach((w, i) => api.poloz(w, b && { x: b.left + b.width / 2 + 26 * i, y: b.top + b.height / 2 + 26 * i }));
}
/* ---------- the windows over Start, on its lower edge ----------
   A desk with windows over it needs the place where they are counted (his 18:15: „pulpitu jak windowsie i w linuxach”; 23 Dec: he looked for a window he had put away).
   A button is a window: a click brings it to the front, a click on the one in front puts it away, the next one gives it back as it was. The last button shows the desk and
   gives the windows back (Alt+D). They sleep the way a window carried past the edge sleeps (50-shell.js), so a game goes on where it stood; `pas` says that this bar holds the button. */
const startNadStartem = () => { const kol = Object.keys(L.wins), l = pulpitTu() ? allIds().filter(id => !czyjBok(id)) : L.floats.filter(f => !f.przy && L.wins[f.id] && L.wins[f.id].type !== 'przestrzen').map(f => f.id); return l.sort((a, b) => kol.indexOf(a) - kol.indexOf(b)); }; // under a tab that is a desk it counts every window, also those of the grid
/* What sleeps at the lower edge has its button here too, a tile of the layout like a window over the desk: as a button of that edge it lay on the legend, on the names or on the zoom
   (his recording, 24 Dec, 0:36: „Puls” over the zoom) */
const naPasku = c => !!c.pas || c.side === 'bottom';
const startSpiace = () => (L.closed || []).filter((c, i, l) => naPasku(c) && (!c.grp || l.findIndex(x => x.grp === c.grp) === i));
/* A window keeps its place on the strip, asleep and awake: the head has to know where to look (his 19 Dec: „nigdy nie może moja głowa zrobić standardu że wie gdzie patrzeć”; a stranger's
   hand, 24 Dec: two buttons changed places after hiding and giving back). It gets the next number when it first comes there */
function pasKolej() {
  const l = [...startNadStartem().map(id => ({ id, w: L.wins[id] })), ...startSpiace().map(c => ({ c, w: c.win }))]; let n = Math.max(0, ...l.map(x => x.w.pas || 0));
  for (const x of l) if (!x.w.pas) x.w.pas = ++n; return l.sort((a, b) => a.w.pas - b.w.pas);
}
const startPasStoi = (bez = null) => !phone && (pulpitTu() || !L.max && [...PRZ].some(([id, p]) => id !== bez && startDol(p))); // bez: Start itself in the hand takes its strip along
/* The strip itself (with the zoom, the legend and those buttons). Where it stands at the bottom of the stage, a window on a half ends above it, as above the taskbar of a system */
const startDol = p => { const d = p.pasOkien && p.pasOkien.parentElement; return d && d.offsetHeight ? d : null; };
let startPasByl = '';
const startPasJest = () => [...PRZ.values()].filter(p => !p.podloga).map(p => (startDol(p) ? 1 : 0)).join('');
function startPodloga(Hh) { // asked by apply() alone, so it also remembers what the screen was drawn for
  startPasByl = startPasJest(); if (pulpitTu()) return PP_PAS; for (const [id, p] of PRZ) { const r = rects.wins[id], d = r && r.y + r.h > Hh - 2 && startDol(p); if (d) return d.offsetHeight + 1; } return 0;
}
function startPasPx() { // the strip in px of the stage, for the picture of a window going down onto it
  if (pulpitTu()) return { x: 0, y: stage.clientHeight - PP_PAS, w: stage.clientWidth, h: PP_PAS };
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
function startUspij(ids, razem = null, cale = null) { // cale: the one that had the whole field comes back to it
  const s = stage.getBoundingClientRect(), wpisy = ids.map(id => { const g = document.querySelector(`.prz-okna button[data-okno="${CSS.escape(id)}"]`), r = g && g.getBoundingClientRect(), e = closedEntry(id, 'bottom', r && s.width ? clamp((r.left + r.width / 2 - s.left) / s.width, 0, 1) : 0.5); return e && Object.assign(e, { pas: 1 }, razem ? { razem } : {}, id === cale ? { max: true } : {}); }).filter(Boolean); if (!wpisy.length) return false;
  return commit(razem ? t('pulpit na wierzchu') : t('uśpienie okna {0}', tname(ids[0])), () => { let n = 0; for (const e of wpisy) if (closeWin(L, e.id)) { L.closed = (L.closed || []).filter(c => c.id !== e.id); L.closed.push(e); n++; } trimClosed(L); return n ? undefined : false; });
}
function startPokazPulpit() { // all of them at once, and back the same way, in the order they stood; from a desk the grid goes too and comes back as it was
  const na = pulpitTu() ? [...leafIds(L.tree), ...L.floats.filter(f => !f.przy).map(f => f.id)] : L.floats.filter(f => !f.przy && L.wins[f.id] && L.wins[f.id].type !== 'przestrzen').map(f => f.id); if (na.length) return startUspij(na, Date.now(), pulpitTu() ? L.max : null);
  const sp = startSpiace().filter(c => c.razem), ost = sp.length ? Math.max(...sp.map(c => c.razem)) : 0, l = sp.filter(c => c.razem === ost); if (!l.length) return false;
  return commit(t('okna z powrotem nad pulpitem'), () => {
    const kaf = l.filter(c => !c.float), nowe = new Map(), drz = kaf.length && !L.tree && kaf[0].before ? prunePart(kaf[0].before, new Set(kaf.map(c => c.id))) : null; let cale = null; L.closed = L.closed.filter(c => !l.includes(c));
    for (const c of l) { const id = !(L.wins[c.id] || (RT.has(c.id) && RT.get(c.id).space !== space.id)) ? c.id : newWinId(); nowe.set(c.id, id); L.wins[id] = clone(c.win); if (c.float) L.floats.push({ id, ...c.float }); if (c.max) cale = id; }
    if (drz && sameSet(leafIds(drz), kaf.map(c => c.id))) L.tree = mapLeaves(drz, x => leaf(nowe.get(x.id)));
    else for (const c of kaf) { const id = nowe.get(c.id); if (wrocNaMiejsce(L, leaf(id), c.before && replaceLeaf(c.before, c.id, id), c.byly, stage.clientWidth, stage.clientHeight)) continue; L.floats.push({ id, x: 0, y: 0, w: 0.4, h: 0.4, anchor: anchorFor(L.tree, c.before, [c.id], c.anchor) }); dockBack(L, id); }
    for (const c of l) bokOddaj(nowe.get(c.id), c.bok); if (cale) L.max = cale;
  });
}
/* the window in front: a click on its button puts it away, a click on any other one brings that one to the front */
const pasNaGorze = () => { const f = L.floats.filter(x => !x.przy).at(-1); return L.max && !(pulpitTu() && isFloat(L.max)) ? L.max : f ? f.id : pulpitTu() && L.focus && hasLeaf(L.tree, L.focus) ? L.focus : null; };
function startPasKlik(id) { if (pasNaGorze() === id) minimalizuj(id); else naWierzch(id); }
function startPasRysuj() { // one strip for Start and for a tab that is a desk; there the button that shows the desk stands apart, at the right end
  if (!PRACE.lista && !PRACE.wait && hasMiejsce() && allIds().some(id => L.wins[id].st && L.wins[id].st.zywaDom)) praceCzytaj().then(l => l && startPasRysuj()).catch(() => {}); // the works' own names
  const cele = [...[...PRZ.values()].filter(p => !p.podloga).map(p => ({ el: p.pasOkien, p })), ...(pulpitTu() && PDL.okna ? [{ el: PDL.okna, pulp: PDL.pulp }] : [])];
  for (const { el, p, pulp } of cele) {
    if (!el || !el.isConnected) continue; if (p && startPasRO && !p.pasWidac) { p.pasWidac = 1; startPasRO.observe(el.parentElement); }
    const kol = phone || p && pulpitTu() ? [] : pasKolej(), wierzch = pasNaGorze(), na = kol.some(x => x.id), oddaje = kol.some(x => x.c && x.c.razem), znak = JSON.stringify([kol.map(x => (x.id ? [x.id, winTitle(x.id), L.wins[x.id].type] : [x.c.key, closedName(x.c)])), wierzch, na, oddaje]); if (el.dataset.znak === znak) continue; el.dataset.znak = znak;
    const guzik = (nazwa, glif, kl, tytul, act, menu, id, spi) => { const b = h('button', { class: 'prz-ok ' + kl, type: 'button', title: tytul, ...(id ? { 'data-okno': id } : spi ? { 'data-spi': spi } : {}), onclick: e => { e.stopPropagation(); act(); } }, icon(glif, 13), h('span', { text: nazwa })); b.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); menu(e, b); }); b.addEventListener('auxclick', e => { if (e.button === 1 && id) { e.preventDefault(); closeW(id); } }); return b; };
    const pokaz = na || oddaje ? h('button', { class: 'prz-ok pulp', type: 'button', title: na ? t('Pokaż pulpit: chowa wszystkie okna nad nim (Alt+D)') : t('Oddaj okna, które stały nad pulpitem (Alt+D)'), 'aria-label': na ? t('Pokaż pulpit') : t('Oddaj okna'), onclick: e => { e.stopPropagation(); startPokazPulpit(); } }, icon(na ? 'minim' : 'restore', 13)) : null;
    fill(el, ...kol.map(({ id, c }) => (id ? guzik(winTitle(id), typeOf(L.wins[id]).glyph, id === wierzch ? 'gora' : '', id === wierzch ? t('{0}: klik chowa, następny oddaje', winTitle(id)) : t('{0}: klik daje na wierzch', winTitle(id)), () => startPasKlik(id), (e, b) => winMenu(id, b, { x: e.clientX, y: e.clientY }), id)
      : guzik(closedName(c), typeOf(c.win).glyph, 'spi', t('{0}: schowane, klik oddaje takie, jakie było', closedName(c)), () => restoreClosed(c.key), (e, b) => openMenu(b, [{ head: t('Okno: {0}', closedName(c)) }, { label: t('Przywróć'), desc: t('takie, jakie było, na swoje miejsce'), icon: 'restore', act: () => restoreClosed(c.key) }, { sep: true }, { label: t('Zamknij okno'), icon: 'close', danger: true, act: () => forgetClosed(c.key) }], { x: e.clientX, y: e.clientY }), null, c.id))), pulp ? null : pokaz);
    if (pulp) fill(pulp, pokaz);
  }
}
const startPowloka = () => ({ pasekOkien: h('div', { class: 'prz-okna', role: 'toolbar', 'aria-label': t('Okna nad Startem') }), pokazPulpit: startPokazPulpit, ikona: startIkona, opiszPolozona: startOpisz, obrazPolozonej: startObraz, otworzPolozona: startOtworz, wybierzDoPolozenia: startWybierz, plikNaStart: startPlik, obrazTla: startObrazTla, tla: startTla, tloZPliku: startTloZPliku, zAdresu: startZAdresu,
  ktoWidzi: () => (miejsceJa === true ? t('Widzi ją każdy, kto wejdzie do Jaskini, tak jak cały Start. Gotowe? Dotknij obok.') : t('Zostaje w tej przeglądarce. Gotowe? Dotknij obok.')) });
