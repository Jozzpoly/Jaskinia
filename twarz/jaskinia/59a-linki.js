/* ---------- one link for everything (23 Dec 2026, Opus Code) ----------
   Jozz, 23 Dec: „wyobraz sobie ze wsyłam ci link do aukcji o kturą mnie prosiłeś bym ci znalazł, a po wejsciu w ten link ty londujesz na
   głuwną strone allegro i sam musisz szukać”. Until now a link could name a project, a game, a kind of window or a desk; a word in a
   conversation, a work, a thing of the house had none, and what the address bar held was never what he looked at.
   Now every thing of the house has one address, /rzecz/<name>-<id> (public/adres-rzeczy.mjs, in here as ADR). He lands on the very thing in
   Jaskinia; an agent without a window reads the same thing under the same address (worker/strona-rzeczy.mjs). The bar follows the window
   under his hand, every window and every word can give its link, and a link somebody wrote in a word opens right here.
   A thing that no built-in window shows is shown by „Rzecz” (59c-rzecz.js), so there is no thing without a place to land on. */
const linkPelny = sciezka => new URL(sciezka, location.href).href;
const linkRodzaj = r => String(r && r.rodzaj || '').split('/')[0];
const repoRzeczy = () => (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
const repoPoId = id => { const m = repoRzeczy(), n = Object.keys(m).find(x => m[x] === id); return n && R[n] ? n : null; };
/* one way to open a tool of the house, whichever door he comes through: a tool that is a window of the house opens as that window (its keys,
   menu and buttons work), any other in „Przyrząd”. Two doors with different powers: Ctrl+Z worked behind one of them (Fable, 22 Dec: 0 of 11) */
const typNarzedzia = g => (g && g.okno && TYPES[OKNO_PREF + g.id] ? OKNO_PREF + g.id : 'przyrzad');

/* ---------- what a window shows, as an address ----------
   { id, nazwa, wersja?, miejsce? } a thing of the house; { hash, nazwa, tylkoTu } something only this browser or only he can open;
   { zostaw } a work the house does not have yet: it goes there first, for a link must lead somewhere */
function adresOkna(id) {
  const w = L.wins[id]; if (!w) return null;
  const T = typeOf(w), st = w.st || {}, e = LIVE.get(id), nazwa = winTitle(id);
  if (w.type === 'rzecz') return st.rzecz ? { id: st.rzecz, nazwa: st.nazwa || '', wersja: st.wersja || null } : { hash: '#rzecz', nazwa };
  if (w.type === 'rozmowa') return adresWatku(st.watek) || { hash: '#rozmowa', nazwa };
  const p = e && e.zywa ? ZYWE.get(e.zywa) : null;
  // a game that keeps its settings with the house (jk.praca) is still that game: its link is its version, which stands on the whole field for a friend, and not the
  // tool behind it, which opened the same game a second time over the first after every reload (a blind hand, 24 Dec)
  if (p) {
    const a = adresZywej(p, id), sameUstawienia = w.type === 'gra' && (!a || a.zostaw && !p.d.kroki.length);
    if (!sameUstawienia) return a || { id: T.okno || p.gosc, nazwa };
  }
  const praca = pracaOkna(id);
  if (praca) return { id: praca.id, nazwa: praca.nazwa, wersja: praca.moja && !st.oglad ? null : dawnaWersja(praca.id, praca.wersja) };
  if (T.okno) return { id: T.okno, nazwa: T.name };
  if (w.type === 'przyrzad' && st.gosc && GOSC_ID.test(st.gosc.id || '')) return { id: st.gosc.id, nazwa };
  if (w.type === 'gra') {
    const r = R[w.pin || store.sel], c = r && wersjaOkna(id), v = r && c ? B.versionsOf(r).find(x => x.commit === c) : null;
    return !r ? null : v && GOSC_ID.test(v.id || '') ? { id: v.id, nazwa: r.short + ' ' + B.verLabel(v) } : { hash: '#gra~' + r.name + (c ? '~' + c.slice(0, 7) : ''), nazwa: r.short };
  }
  if (w.type === 'notatki' && st.note) return { hash: '#notatka~' + st.note, nazwa: noteTitle((store.notes[st.note] || {}).text) || t('Notatka'), tylkoTu: t('Notatki widzisz tylko Ty, na swoich urządzeniach.') };
  if (w.type === 'materialy' && st.sel) return { hash: '#m~' + st.sel, nazwa, tylkoTu: t('Ten materiał leży tylko w tej przeglądarce.') };
  if (T.follows) { const r = R[w.pin || store.sel]; return r ? adresProjektu(r) : null; }
  const k = Object.keys(ROUTE_WIN).find(x => ROUTE_WIN[x] === w.type);
  return k ? { hash: '#' + k, nazwa } : null;
}
/* a living work: in the house, or a version of somebody's he looks at, or not in the house yet */
function adresZywej(p, okno) {
  const n = zywaNarz(LIVE.get(okno)), w = n && p.gosc && n !== p.gosc ? { okno: n } : {}; // seen in another tool than the one it was made in: the link opens that tool
  if (p.dom && !p.dom.odlozona) return { id: p.dom.id, ...w, nazwa: p.dom.nazwa || p.nazwa };
  if (p.zrodlo) return { id: p.zrodlo.id, ...w, nazwa: p.zrodlo.nazwa || p.nazwa, wersja: dawnaWersja(p.zrodlo.id, p.zrodlo.w) };
  return p.gosc && zywaMoja() ? { zostaw: okno, nazwa: p.nazwa } : null;
}
/* a link carries a version only when it is not the newest one: he who gives a link to what stands today means the thing, also tomorrow */
function dawnaWersja(id, w) { const x = praceLista().find(y => y.id === id); return x && w && x.wersja > w ? w : null; }
function adresProjektu(r) { const id = repoRzeczy()[r.name]; return id ? { id, nazwa: r.short } : { hash: '#repo~' + r.name, nazwa: r.short }; }
/* a conversation: the thread that starts with a word is that word, any other is the conversation at its thing */
function adresWatku(k) {
  if (!k || k.startsWith('nowy:')) return null;
  if (k.startsWith('w:')) { const s = RZ.slowa.get(k.slice(2)); return { id: k.slice(2), nazwa: s ? s.cechy.watek || s.cechy.tresc : '' }; }
  if (GOSC_ID.test(k)) { const n = rzNazwa(k); return RZ.kanaly && RZ.kanaly.has(k) ? { id: k, nazwa: n ? n.nazwa : '' } : { id: k, nazwa: k === rzWszyscyId() ? 'Jaskinia' : n ? n.nazwa : '', miejsce: ['rozmowa'] }; }
  const w = rzWatki().find(x => x.k === k); // a talk about several things has no thing of its own: its newest word stands for it
  return w && w.ost ? { id: w.ost.id, nazwa: w.ost.cechy.tresc } : null;
}
const sciezkaAdresu = a => (a.id ? ADR.adresRzeczy({ ...a, nazwa: nazwaWLinku(a.id) }) : '/jaskinia/' + a.hash);
/* A name stands in a link only when every guest may read it. The house alone knows what is closed, so it is asked, once for each thing and
   for many at a time; until it has answered the link carries the number alone and leads to the same place. Before that a copied link to a
   closed word began with the very words (the second line, 23 Dec) */
const OGONY = new Map(), ogonyPytane = new Set(); let ogonyCzas = 0;
const nazwaWLinku = id => { if (!OGONY.has(id) && !ogonyPytane.has(id)) { ogonyPytane.add(id); if (!ogonyCzas) ogonyCzas = setTimeout(() => { ogonyCzas = 0; spytajOgony(); }, 120); } return nazwaZOgona(OGONY.get(id) || ''); };
async function spytajOgony(teraz) {
  const ids = teraz || [...ogonyPytane].filter(x => !OGONY.has(x)).slice(0, 60); if (!ids.length || !hasMiejsce()) return;
  const { d } = await rzGet('/api/srodowisko/linki?id=' + ids.join(',')).catch(() => ({}));
  for (const [id, o] of Object.entries((d && d.linki) || {})) OGONY.set(id, String(o));
  if (!d) for (const id of ids) ogonyPytane.delete(id); else pasekAdresu(); // a house that kept silent is asked again next time
}

/* ---------- „Kopiuj link” ---------- */
async function kopiujLink(a, dopisek = '', slowo = '') { // dopisek: what comes after the address (an invitation), slowo: what to say then
  if (!a) { jtoast(t('To okno nie pokazuje niczego, do czego prowadziłby link.')); return null; }
  if (a.zostaw) { // the link is made at the moment the work has a place in the house
    const r = await zywaZostaw(a.zostaw);
    if (!r || !r.ok) return null;
    a = { id: r.id, nazwa: r.nazwa || a.nazwa, miejsce: a.miejsce };
  }
  if (a.id && !OGONY.has(a.id)) await Promise.race([spytajOgony([a.id]), new Promise(ok => setTimeout(ok, 2500))]);
  const link = linkPelny(sciezkaAdresu(a)) + dopisek, jawna = !a.id || !!nazwaZOgona(OGONY.get(a.id) || ''), n = String(a.nazwa || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  if (phone && navigator.share) { try { await navigator.share({ title: (jawna && n) || 'Jaskinia', url: link }); return link; } catch (err) { if (err && err.name === 'AbortError') return null; } }
  let ok = false; try { await navigator.clipboard.writeText(link); ok = true; } catch { /* a browser that does not give the clipboard: he takes the link from the field */ }
  if (ok && slowo) jtoast(slowo, null, 12000); else if (ok) jtoast((n ? t('Link skopiowany. Prowadzi wprost do: {0}', n) : t('Link skopiowany.')) + (a.tylkoTu ? ' ' + a.tylkoTu : ''), null, a.tylkoTu ? 8000 : 4500);
  else promptPop(RT.get(L.focus)?.head || document.body, t('Skopiuj ten link'), link, () => {}, true);
  logEv(t('link: {0}', dopisek ? link.slice(0, -dopisek.length) : link)); // the word of an invitation stays out of the journal
  return link;
}
const kopiujLinkOkna = id => kopiujLink(celOkna(id) || adresOkna(id));
/* a window of the house asks for a link (okno: link {adres?}): to what it shows, or, with adres, to one part of the work under the hand; so a
   right click on a part in „Pod ręką” gives a link to that very part, whatever tool the work was made in */
async function linkZOkna(e, d) {
  if (!rekaWOknie(e)) throw new Error(t('link robi się tylko z Twojego kliknięcia')); // it may lay a work in the house
  const p = zywaOkna(e.id), miejsce = Array.isArray(d.adres) ? d.adres.filter(k => typeof k === 'string' || Number.isInteger(k)).slice(0, 64) : [];
  const a = miejsce.length && p ? adresZywej(p, ([...LIVE.values()].find(x => x.zywa === p.klucz) || {}).id) : adresOkna(e.id);
  return kopiujLink(a && miejsce.length ? { ...a, miejsce, czesc: true } : a);
}

/* ---------- the address bar names what he looks at ----------
   A copied bar leads to the thing in the window under his hand. A window without a thing leaves the selected project there, as before.
   He who came by a link to one word or to one part stands on it, though the window names a whole conversation or a whole work: that exact
   address stays the window's own until his hand takes the window somewhere else (Astra's hand on 030e4df, 23 Dec: the copied bar led to
   the end of the conversation). */
const cele = new Map(); // window → { a: the address he came by, okna: what the window said of itself then, od: when }
let pasekRaf = 0, rekaKiedy = 0;
for (const n of ['pointerdown', 'keydown']) addEventListener(n, e => { if (e.isTrusted) rekaKiedy = Date.now(); }, true);
function celOkna(id) {
  const c = cele.get(id); if (!c) return null;
  const okna = JSON.stringify(adresOkna(id));
  if (rekaKiedy <= c.od) c.okna = okna; // it is still loading: a conversation finds its thread, a work gets its name
  else if (c.okna !== okna) { cele.delete(id); return null; } // he went on to another conversation, another work
  return c.a;
}
/* a desk is what he looks at, also when none of its windows holds a thing: the bar said another project's name over it (Grok Bot in the house, 25 Dec). One that lies in the house has the
   house's address, good for anybody; his own is known to his devices */
const adresPulpitu = () => (space.dom && /^[0-9a-z]{26}$/.test(space.dom.id || '') ? sciezkaAdresu({ id: space.dom.id, nazwa: space.dom.nazwa || '' }) : '/jaskinia/#uklad~' + space.id);
function pasekAdresu() { if (!pasekRaf) pasekRaf = requestAnimationFrame(() => { pasekRaf = 0; ustawPasek(); }); }
function ustawPasek() {
  if (!store || !L || (typeof backGuard !== 'undefined' && backGuard.on) || adresCzeka) return;
  let a = L.focus ? celOkna(L.focus) || adresOkna(L.focus) : null;
  if (a && a.zostaw) { const o = L.wins[L.focus], g = typeOf(o).okno || (LIVE.get(L.focus) || {}).gosc?.id; a = g ? { id: g, nazwa: winTitle(L.focus) } : null; } // a work the house does not have yet: the bar names its tool, not the project behind it or the thing he came by (Grok Bot, 25 Dec)
  const w = a && a.id ? sciezkaAdresu(a) : pulpitTu() ? adresPulpitu() : store.sel ? '/jaskinia/#repo~' + store.sel : '/jaskinia/';
  if (!location.pathname.startsWith('/jaskinia') && !location.pathname.startsWith('/rzecz/')) return; // a host with other addresses keeps its own
  if (location.pathname + location.hash === w || decodeURI(location.pathname + location.hash) === w) return;
  try { history.replaceState(history.state, '', w); } catch { /* a host that forbids it keeps its own address */ }
}

/* ---------- a link was opened: he stands on the thing ---------- */
let adresCzeka = false; // an address is being opened: the bar keeps it until its window stands
/* Whatever a link puts on the screen stands in this card of the browser alone (15-store.js, windows of this card), and the window of the link before it gives it
   its place. skad: the window the link was clicked in, which he is reading, so it stays (an address from outside has none). przed: how things stood before */
const linkPrzed = () => ({ u: space.id, byly: new Set(allWinIds()), linki: new Set(allIds().filter(id => oknoZLinku(L, id))), krokow: H().undo.length, start: space.start });
function oknaPoLinku(przed, skad = null, tylko = null) {
  if (space.id !== przed.u) return; // the link opened a tab of its own
  const nowe = (tylko || allIds()).filter(id => L.wins[id] && !przed.byly.has(id) && !czyjBok(id)), zostaje = new Set([...nowe, skad, czyjBok(skad)]);
  // the window of the link before may itself have taken the new thing in (a game window plays the next game)
  if (!nowe.length) { if (przed.linki.has(L.focus) && !oknoZLinku(L, L.focus) && !tylko) { const w = L.wins[L.focus]; w.link = znakLinku(w, L.floats.find(f => f.id === L.focus)); persist(); } return; }
  const ida = [...przed.linki].filter(id => L.wins[id] && !zostaje.has(id) && oknoZLinku(L, id) && !maSwoje(id));
  for (const id of nowe) { const w = L.wins[id]; if (!(w.st && w.st.oglad)) w.link = znakLinku(w, L.floats.find(f => f.id === id)); }
  if (przed.start === 1 && H().undo.length <= przed.krokow + nowe.length) space.start = 1; // following a link is not arranging the layout
  for (const id of ida) closeWin(L, id);
  if (ida.length) afterChange(); else persist();
}
/* What he opens in „Co nowego” is a window like one opened from Start or with Ctrl+K: it stays when the next one comes, and it is there when the browser is opened again. Until 24 Dec it
   was taken for the window of a link, which lives as long as this card of the browser: the game and the notes came back in the morning, the drone from „Co nowego” did not */
function oknoSwoje(id) { const w = L.wins[id]; if (w && w.link) { delete w.link; persist(); } }
/* Whose browser this is decides how a work opens: his own to go on with, anybody else's to look at. The door sometimes answers after the thing does, and then his own work stood before him
   only to be looked at (one time in three in proby/reka/linki-po-kolei.cjs, found 26 Dec) */
const kimJest = async () => { if (miejsceJa === null) await drzwiStart; if (miejsceJa === null) await askDoor(); };
/* something of his that only this browser holds: steps in a work the house does not have, changes to one he only looked at, or the rides he has recorded (52l) */
function maSwoje(id) { const e = LIVE.get(id), p = e && e.zywa ? ZYWE.get(e.zywa) : null; return !!(e && (e.pracaZmieniona || arr(e.przebiegi).length)) || !!(p && !p.dom && p.d.kroki.length); }
oknaSwoje = () => { let byly = false; if (L) for (const id of allIds()) if (oknoZLinku(L, id) && maSwoje(id)) { delete L.wins[id].link; byly = true; } return byly; };
async function rzeczZAdresu(ogon, skad = L.focus, swoje = false) { // asked for in a window, the thing never takes that window's place; swoje: he took it off a shelf of his own (cnLink, 57d)
  const a = ADR.czytajOgon(ogon);
  if (!a) { jtoast(t('Ten link jest zepsuty: nie ma w nim adresu rzeczy.')); return null; }
  if (!hasMiejsce()) { jtoast(t('Tu nie ma domu, z którego można wziąć tę rzecz.')); return null; }
  if (swoje && !a.wersja && !a.miejsce.length && !a.okno) { const x = rzeczNaWierzch(a.id); if (x) { oknoSwoje(x); return x; } }
  const slowo = slowoZOgona(ogon); if (slowo && miejsceJa !== true) zywaZaproszenie(a.id, slowo); // he was invited to build (52j)
  adresCzeka = true;
  const zKartki = window.__JASK_RZECZ; window.__JASK_RZECZ = null; let okno = null, przed = null; // the card shown before the windows stood asked for it already (ladowanie.mjs)
  try {
    const { status, d } = await (zKartki && zKartki.id === a.id ? zKartki.pytanie : rzGet('/api/srodowisko/rzecz?historia=1&id=' + a.id)).catch(() => ({ status: 0, d: null }));
    const r = d && d.rzecz && d.rzecz.id === a.id ? d.rzecz : null; przed = linkPrzed();
    return (okno = r ? await otworzRzecz(r, a) : oknoRzeczy(a, { brak: status }));
  } catch (err) { console.error(err); przed ||= linkPrzed(); return (okno = oknoRzeczy(a, {})); } finally {
    if (okno && przed) { if (swoje) oknoSwoje(okno); else oknaPoLinku(przed, skad, [okno]); }
    const d = okno && adresOkna(okno); // a name for the link: what the window calls it, or the name it came with
    if (okno && (a.wersja || a.miejsce.length || !d || d.id !== a.id)) cele.set(okno, { a: { ...a, nazwa: (d && d.id === a.id && d.nazwa) || nazwaZOgona(ogon) }, okna: JSON.stringify(d), od: Math.max(Date.now(), rekaKiedy) }); else cele.delete(okno);
    adresCzeka = false; pasekAdresu(); zdejmijKartke(okno); if (okno) goscNaCalePole();
  }
}
const nazwaZOgona = ogon => (/^([a-z0-9-]+)-[0-9a-z]{26}/.exec(String(ogon)) || [])[1] || '';
/* the card from the first moment of the page (ladowanie.mjs) goes when the window under it has something to show */
function zdejmijKartke(okno, od = Date.now()) {
  const k = document.getElementById('kartka-rzeczy'); if (!k) return;
  // as soon as the tool holds the work or has said hello; one that says nothing gets a moment after it has loaded. By the clock, not by counting:
  // a browser that slows the page's timers down kept the card for half a minute over a work that already stood under it (23 Dec, at his address)
  const f = okno && RT.get(okno)?.body.querySelector('iframe'), e = okno && LIVE.get(okno), minelo = Date.now() - od;
  const stoi = !f || !e || !!e.zywa || !!e.hello || f.dataset.gotowe === '1' || (e.loads && minelo > 600);
  if (!stoi && minelo < 2400) { setTimeout(() => zdejmijKartke(okno, od), 60); return; }
  k.classList.add('idzie'); setTimeout(() => k.remove(), 220);
}
const blysnij = id => { const el = RT.get(id)?.el; if (!el) return; el.classList.add('flash'); setTimeout(() => RT.get(id)?.el.classList.remove('flash'), 700); };
function naWierzch(id) { focusWin(id); if (phone) phoneSwitch(id); else if (isFloat(id)) raiseFloat(id); else if (L.max && L.max !== id) toggleMax(id); apply(); blysnij(id); return id; }
/* the tool of the house that a game's window runs: the game is a tool of the house under the same address (JV Web). Read from what the window plays, because right
   after a reload its frame has not said anything yet */
function graNarzedzia(id) {
  const w = L.wins[id], r = w && w.type === 'gra' ? R[w.pin || store.sel] : null; if (!r) return null;
  const v = wersjaGry(id, r), g = guestForUrl(v ? v.adres : r.pages || '', r.short, r.name);
  return g ? g.id : null;
}
/* each kind lands in the window made for it; what that window cannot show lands in „Rzecz” */
const RZECZ_OTWIERA = {
  async slowo(r) {
    const id = openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 });
    rzPokazSlowo(r.id); await rzCzytaj(true);
    return RZ.slowa.has(r.id) ? (rzRysuj(), id) : null; // put away, or older than the talk holds
  },
  async kanal(r) {
    if (r.odlozone) return null;
    if (!RZ.kanaly.has(r.id) && r.cechy) {
      RZ.kanaly.set(r.id, { id: r.id, wersja: r.wersja, nazwa: r.cechy.nazwa || r.tytul || r.id.slice(0, 8), kategoria: r.cechy.kategoria || '', opis: r.cechy.opis || '', kolejnosc: r.cechy.kolejnosc, stare_nazwy: r.cechy.stare_nazwy || [], przypiete: Array.isArray(r.cechy.przypiete) ? r.cechy.przypiete : [], ile_slow: 0 });
    }
    const id = otworzRozmowePrzy(r);
    await Promise.all([rzCzytajKanaly(true), rzCzytajKanal(r.id)]);
    rzRysuj();
    return id;
  },
  widok(r) { return r.cechy && r.cechy.uklad && r.cechy.uklad.szkic ? startUklad(r.id) : null; }, // a desk an agent left for his Start: shown on his own projects, to take or not
  repo(r) { const n = repoPoId(r.id); if (!n) return null; select(n, 'win'); const id = openWinOfType('karta', { free: true, w: 0.5, h: 0.8 }); return id; },
  async gosc(r) {
    await readGuests(); if (!guestNow(r.id)) await readGuests(true);
    const g = guestNow(r.id); if (!g) return null;
    oknaZDomu();
    const typ = typNarzedzia(g), jest = allIds().find(id => L.wins[id].type === typ && (typ !== 'przyrzad' || (L.wins[id].st.gosc || {}).id === g.id)) || allIds().find(id => graNarzedzia(id) === g.id);
    if (jest) return naWierzch(jest);
    rememberLive(g.url, g.tytul, null, g);
    return openWinOfType(typ, { fresh: true, w: 0.72, h: 0.82, st: typ === 'przyrzad' ? narzedzieSt(g) : {} });
  },
  async siedlisko(r, a) {
    await Promise.all([readGuests(), praceCzytaj(true), kimJest()]);
    const p = praceLista().find(x => x.id === r.id); if (!p) return null;
    const dawna = a.wersja && a.wersja !== p.wersja, narz = id => zywaNarz(LIVE.get(id));
    if (!dawna) {
      const stoi = allIds().sort((x, y) => (narz(y) === (a.okno || p.gosc)) - (narz(x) === (a.okno || p.gosc))).find(id => { if (a.okno && narz(id) !== a.okno) return false; const e = LIVE.get(id), z = e && e.zywa ? ZYWE.get(e.zywa) : null, x = pracaOkna(id); return z ? (z.dom || z.zrodlo && !z.zrodlo.dawna && z.zrodlo || {}).id === r.id && !L.wins[id].st.oglad : x && x.id === r.id && !L.wins[id].st.oglad; });
      if (stoi) return naWierzch(stoi);
      const g = (a.okno && guestNow(a.okno)) || guestNow(p.gosc);
      if (miejsceJa === true && g && (p.jego || !p.z)) { // his house: he comes into the work itself, whoever made it; a version laid beside another one he looks at
        const zywa = await zywaKluczDomu(p.gosc, r.id), typ = typNarzedzia(g);
        rememberLive(g.url, g.tytul, null, g);
        return openWinOfType(typ, { fresh: true, w: 0.76, h: 0.84, st: { ...narzedzieSt(g, p), ...(zywa ? { zywa } : {}), zywaDom: r.id } });
      }
    }
    return obejrzyjPrace(dawna ? { ...p, wersja: a.wersja } : p, null, a.okno, !dawna && miejsceJa !== true && !!zywaZaproszenie(r.id));
  },
  wersja(r) {
    const n = Object.keys(R).find(x => B.versionsOf(R[x]).some(v => v.id === r.id || v.commit === r.cechy.commit)), v = n && B.versionsOf(R[n]).find(x => x.id === r.id || x.commit === r.cechy.commit);
    return n && graZAdresu(n + '~' + v.commit) ? L.focus : null;
  },
};
/* One door to every thing of the house: a link, „Co nowego”, a tile of Start, Ctrl+K and „Rzecz” all come through here. The house is asked before a window can stand, so the second click
   of a double click found no window yet and made another one: two drones, one over the other (24 Dec). While a thing is on its way whoever asks for it gets the same window, and one that
   is here already is not opened again. A second window on purpose has its own way („Drugie okno na tę samą pracę”, 52h) */
const RZECZ_W_DRODZE = new Map();
function rzeczOtworz(rodzaj, r, a) {
  const f = RZECZ_OTWIERA[rodzaj]; if (!f) return Promise.resolve(null);
  const k = [space.id, rodzaj, r.id, a.wersja || '', a.okno || ''].join(' '), idzie = RZECZ_W_DRODZE.get(k); if (idzie) return idzie;
  const p = (async () => (a.wersja || a.okno ? null : rzeczNaWierzch(r.id)) || f(r, a))().finally(() => RZECZ_W_DRODZE.delete(k));
  RZECZ_W_DRODZE.set(k, p); return p;
}
/* the window of this layout that already shows it comes to the front, and one put away comes back as it was. The layout itself knows which one, so nobody waits for the house */
function rzeczNaWierzch(id) {
  const ta = w => { const st = w.st || {}; return !st.oglad && (w.type === OKNO_PREF + id || (w.type === 'przyrzad' && (st.gosc || {}).id === id) || (st.zywaDom || (st.praca || {}).id) === id); }, stoi = () => allIds().filter(x => ta(L.wins[x])).at(-1);
  const c = stoi() || phone ? null : (L.closed || []).filter(q => ta(q.win)).at(-1); if (c) restoreClosed(c.key);
  const x = stoi(); return x ? naWierzch(x) : null;
}
async function otworzRzecz(r, a) {
  if (ADR.toRozmowa(a)) return otworzRozmowePrzy(r);
  let id = null; if (!a.wersja || linkRodzaj(r) === 'siedlisko') try { id = await rzeczOtworz(linkRodzaj(r), r, a); } catch (err) { console.error(err); } // an older version of anything else is a page of history
  if (!id) return oknoRzeczy(a, { rzecz: r });
  if (a.miejsce.length) pokazMiejsce(id, a.miejsce);
  logEv(t('adres: {0}', '/rzecz/' + ADR.ogon(a)));
  return id;
}
function otworzRozmowePrzy(r) {
  if (!rzWatki().some(w => w.k === r.id)) { RZ.puste.set(r.id, { k: r.id, dotyczy: [r.id] }); (RZ.nazwy ??= rzJson(KEY_RZ_NAZWY, {}))[r.id] ??= { rodzaj: r.rodzaj, tytul: lstr(r.tytul, 60) }; }
  RZ.otworz = r.id; const id = openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); rzCzytaj(3000); rzRysuj();
  return id;
}
/* the work of the house that this browser already holds under a key of its own: the link opens that one, not a second copy of it */
async function zywaKluczDomu(gosc, id) {
  for (const p of ZYWE.values()) if (p.dom && p.dom.id === id) return p.klucz;
  const b = await zywaOtworzBaze().catch(() => null); if (!b) return null;
  const l = await new Promise(ok => { const r = b.transaction('prace').objectStore('prace').index('gosc').getAll(gosc); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); });
  return (l.filter(x => x.dom && x.dom.id === id).sort((x, y) => y.kiedy - x.kiedy)[0] || {}).klucz || null;
}
/* „Pod ręką” at a window: the parts of what he has in front of him, in the panel of that window (50b-przy-oknie.js); on a phone, one window at a time */
const podRekaNarz = () => (guests.list || []).find(g => g.okno && g.okno.nazwa === 'Pod ręką' && TYPES[OKNO_PREF + g.id]) || null;
const podRekaOkno = () => { const pod = podRekaNarz(); return pod ? allIds().find(q => L.wins[q].type === OKNO_PREF + pod.id) || null : null; };
function podRekaObok(id) {
  const pod = podRekaNarz(); if (!pod) return null;
  const typ = OKNO_PREF + pod.id, b = bokOkna(id);
  if (phone) { const w = podRekaOkno() || openWinOfType(typ, { fresh: true }); phoneSwitch(w); return w; }
  return b && L.wins[b.id].type === typ ? b.id : bokPrzelacz(id, typ);
}
/* a place in a work: „Pod ręką” shows the part and flashes it, and the tool hears where he wants to look (jk.na('miejsce', …)) */
function pokazMiejsce(id, miejsce, raz = 0) {
  const e = LIVE.get(id), p = e && e.zywa ? ZYWE.get(e.zywa) : null;
  if (!p) { if (raz < 40) setTimeout(() => pokazMiejsce(id, miejsce, raz + 1), 250); return; } // the window is still starting
  let x = p.d.stan; const adres = miejsce.map(k => { const q = Array.isArray(x) && /^\d+$/.test(k) ? Number(k) : k; const z = ZS.znajdz({ x }, ['x', q]); x = z ? z.wartosc : undefined; return q; });
  if (!ZS.znajdz(p.d.stan, adres)) { jtoast(t('Tej części już nie ma w pracy „{0}”. Pokazuję całą.', p.nazwa)); return; }
  zywaFokus(id); liveTalk(e, { type: 'miejsce', klucz: p.klucz, adres });
  const wid = phone ? null : podRekaObok(id); if (!wid) return;
  const mow = n => { const q = LIVE.get(wid); if (q && q.zywaPatrzy) liveTalk(q, { type: 'miejsce', klucz: p.klucz, adres }); if (n < 12 && !(q && q.zywaPatrzy)) setTimeout(() => mow(n + 1), 250); else focusWin(id); };
  mow(0);
}

/* ---------- a link written in a text ----------
   zLinkami(text) gives nodes: every address becomes something he can click, named after what it leads to. Never through innerHTML. */
const LINK_W_TEKSCIE = /https?:\/\/[^\s<>"'`]+|(?<![\w/])\/rzecz\/[^\s<>"'`]+|(?<![\w/#])#(?:repo|gra|pulpit|rzecz|m|uklad)~[^\s<>"'`]+/g;
function linkBezOgonka(u) { // a full stop, a comma or a closing bracket after an address belongs to the sentence
  let x = u;
  for (;;) { const c = x[x.length - 1]; if (/[.,;:!?»”…*]/.test(c)) x = x.slice(0, -1); else if ((c === ')' && !x.includes('(')) || (c === ']' && !x.includes('['))) x = x.slice(0, -1); else return x; }
}
function linkNapis(href) {
  const a = ADR.czytajLink(href, location.href);
  if (a) {
    const n = rzNazwa(a.id), s = RZ.slowa.get(a.id), slowa = /^\/?(?:.*\/)?(?:rzecz[/~])?([a-z0-9-]+)-[0-9a-z]{26}/.exec(href.split('#rzecz~').pop().split('/rzecz/').pop());
    const nazwa = n ? n.nazwa : s ? rzAutor(s).imie + ': ' + String(s.cechy.tresc).replace(/\s+/g, ' ').slice(0, 40) : slowa ? slowa[1].replace(/-/g, ' ') : t('rzecz {0}', a.id.slice(0, 6));
    return { id: n || s ? null : a.id, nazwa, dopisek: ADR.toRozmowa(a) ? t('rozmowa') : a.wersja ? t('dawna wersja') : a.miejsce.length ? a.miejsce.join(' / ') : '', tutaj: true };
  }
  let u; try { u = new URL(href, location.href); } catch { return { nazwa: href, dopisek: '', tutaj: false }; }
  if (u.origin === location.origin && /^\/(jaskinia\/?)?$/.test(u.pathname) && u.hash.length > 1) {
    const h0 = readHash(u.hash), i = h0.indexOf('~'), k = i < 0 ? h0 : h0.slice(0, i), v = i < 0 ? '' : h0.slice(i + 1);
    if (k === 'pulpit') return { nazwa: t('pulpit'), dopisek: v.split(/[+*]/).map(x => x.trim()).filter(Boolean).join(', '), tutaj: true };
    if (k === 'repo' || k === 'gra') { const r = R[v.split('~')[0]]; return { nazwa: r ? r.short : v, dopisek: k === 'gra' ? t('gra') : '', tutaj: true }; }
    return { nazwa: '#' + h0.slice(0, 40), dopisek: '', tutaj: true };
  }
  const s = (u.host + (u.pathname === '/' ? '' : u.pathname) + (u.search || '')).replace(/^www\./, '');
  return { nazwa: s.length > 52 ? s.slice(0, 50) + '…' : s, dopisek: '', tutaj: u.origin === location.origin && u.pathname.startsWith('/jaskinia') };
}
function linkEl(surowy) {
  const n = linkNapis(surowy), href = surowy[0] === '#' ? linkPelny('/jaskinia/' + surowy) : linkPelny(surowy), napis = h('span', { text: n.nazwa });
  if (n.id) { // a thing nobody here has named yet: its name is asked of the house, and comes into the link when it is known
    const po = () => { if (rzNazwa(n.id)) { RZ.rysuj.delete(po); napis.textContent = linkNapis(surowy).nazwa; } };
    RZ.rysuj.add(po); setTimeout(() => RZ.rysuj.delete(po), 30000); rzDoczytajNazwy([n.id]);
  }
  return h('a', { class: 'jk-a' + (n.tutaj ? ' tu' : ''), href, title: href, ...(n.tutaj ? {} : { target: '_blank', rel: 'noopener noreferrer' }) }, n.tutaj ? icon('link', 12) : null, napis, n.dopisek ? h('small', { text: ' · ' + n.dopisek }) : null);
}
const daSieOtworzyc = u => { try { return !!new URL(u, location.href); } catch { return false; } };
function zLinkami(tekst) {
  const s = String(tekst), out = []; let od = 0;
  for (const m of s.matchAll(LINK_W_TEKSCIE)) {
    const u = linkBezOgonka(m[0]); if (u.length < 8 || !daSieOtworzyc(u)) continue; // „https://…” is a sentence, not an address: one such word emptied a whole conversation
    if (m.index > od) out.push(document.createTextNode(s.slice(od, m.index)));
    out.push(linkEl(u)); od = m.index + u.length;
  }
  if (od < s.length) out.push(document.createTextNode(s.slice(od)));
  return out;
}
/* a click on a link that leads into this Jaskinia opens the thing here; with Ctrl, or with the middle button, it is a new tab, as everywhere.
   The listener stands on the document, for a link may lie in a menu, a sheet or a toast, not only in a window */
document.addEventListener('click', e => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = e.target instanceof Element ? e.target.closest('a[href]') : null;
  if (!el || el.hasAttribute('download')) return;
  let u; try { u = new URL(el.getAttribute('href'), location.href); } catch { return; }
  if (u.origin !== location.origin) return;
  if (u.searchParams.get('tekst') === '1') return; // the plain text for agents is what was asked for
  const a = ADR.czytajLink(u.href, location.href);
  const skad = el.closest('section.win')?.dataset.id || null, swoje = !phone && el.matches('.cn-k'); // the window he clicked it in; „Co nowego” is a shelf, not a link somebody sent. On a phone he taps through it one after another, and they would all lie on his Start at the desk
  if (a) { e.preventDefault(); rzeczZAdresu(ADR.ogon(a), skad, swoje); return; }
  if (/^\/jaskinia\/?$/.test(u.pathname) && u.hash.length > 1 && el.matches('.jk-a, .cz-otworz, .cn-k')) { // „Otwórz” of a request too: when the address bar already named the project, the browser's own way did nothing
    e.preventDefault(); const przed = linkPrzed(); if (!route(u.hash)) jtoast(t('Tego linku nie umiem otworzyć: {0}', u.hash)); else if (swoje) oknoSwoje(L.focus); else oknaPoLinku(przed, skad); }
});
document.head.append(h('style', { id: 'jk-a-styl', text: `
.jk-a{color:var(--hand);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--hand) 45%,transparent);text-underline-offset:2px;overflow-wrap:anywhere}
.jk-a:hover{text-decoration-color:currentColor}.jk-a.tu{display:inline-flex;align-items:baseline;gap:4px;text-decoration:none;background:color-mix(in srgb,var(--hand) 13%,transparent);border-radius:5px;padding:0 6px 1px;max-width:100%}
.jk-a.tu:hover{background:color-mix(in srgb,var(--hand) 24%,transparent)}.jk-a.tu>svg{align-self:center;flex:none}.jk-a.tu>small{color:var(--ink-3);font-size:.86em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.jk-a:focus-visible{outline:2px solid var(--hand);outline-offset:2px}` }));
