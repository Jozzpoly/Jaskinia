/* ---------- okno jako rzecz domu: skorupa (17 XII 2026) ----------
   Z próby Fable (gałąź fable/okno-rzecz, budował pomocnik Opus; wynik w proby/okno-rzecz/README.md tamże): co najmniej
   trzeba dołożyć, żeby narzędzie z domu (gosc/1) było pełnoprawnym oknem Jaskini. Do main wnosi to Opus czatu (skorupa
   i wygląd: ten plik, 50-shell.js, jaskinia.css, klocki-goscia.mjs), a dom i gospodarza Opus Code osobnym zgłoszeniem
   (haki w 52-przyrzady.js: wiadomość → oknoWiadomosc, settleGuests → oknaZDomu i oknoUstal, greetLive → oknoPowitaj,
   guestOf → okno i wersja; worker). Haki weszły 22 XII razem z żywą pracą (52f-zywa-praca.js): od tego dnia okno położone
   w domu działa. Zapis do domu z takiego okna (x-reka) i kroje z domu z próby Fable jeszcze nie weszły.
   Rzecz gosc/1 z cechą `okno` ({ nazwa, znak, grupa, opis, zaznaczony }) staje się rodzajem okna "g-<id rzeczy>": stoi
   w „Co ma tu być?” i w menu okna obok wbudowanych, ma własną nazwę i znak w nagłówku, leży w układzie pod własnym kluczem
   i przeżywa przeładowanie (ostatnio znane okna z domu czekają w pamięci przeglądarki, zanim dom odpowie).
   Okno biegnie w tej samej piaskownicy co każdy gość (/gosc-okno/ → /gosc/<kod>) i mówi tylko wiadomościami. To, co wychodzi
   poza jego ramkę (menu, dymek, pytanie, komunikat), rysuje skorupa; czego skorupa nie zna, odmawia od razu.
   Czasowniki tej próby (okno → skorupa, z id → result): select, open, menu, toast, ask, cofnij, remember{state, krok},
   read{what:'projekt'}, notatka{co: wybierz | nowa | lista | czytaj | pisz} (tylko notatki, które właściciel dał temu oknu
   ręką), dymek (bez id), klawisz (bez id, z wstawki), blad (bez id, z wstawki), move (przez
   gospodarza, z bitem reka od strony pośredniej), a od Opusa czatu (17 XII, dwa brakujące z próby): narzedzia{pozycje}
   (narzędzia okna w jego nagłówku i menu) i zaznaczenie{tekst,x,y,w,h} (bez id, z wstawki: zaznaczony fragment dla
   „Powiedz agentom”). Skorupa → okno: hi, look, kontekst, restore{state}, notatka, narzedzie{id, z?}.
   Nowa wersja kodu w domu: startuje ukryta obok starej, dostaje stan, a wchodzi dopiero po hello. */
const OKNO_PREF = 'g-', KEY_OKNA_Z_DOMU = 'jaskinia:okna-z-domu', OKNO_GRUPY = ['all', 'one', 'stat', 'misc', 'live', 'tworz'];
const OKNO_HELLO_MS = 5000, OKNO_STAN_MAX = 8192;
const OKNO_SWOJE = ['select', 'open', 'menu', 'toast', 'ask', 'cofnij', 'notatka', 'dymek', 'klawisz', 'blad', 'narzedzia', 'zaznaczenie', 'link', 'materialy'];
function oknoOf(o) {
  if (!o || typeof o !== 'object') return null;
  const nazwa = lstr(o.nazwa, 40);
  if (!nazwa) return null;
  const znak = typeof o.znak === 'string' ? o.znak.slice(0, 600) : '';
  return { nazwa, opis: lstr(o.opis, 160), grupa: OKNO_GRUPY.includes(o.grupa) ? o.grupa : 'misc', zaznaczony: o.zaznaczony === true, znak };
}
/* three windows of one tool on three works said the same in their bars (Fable's hands, 24 Dec): a window that shows a work from the house is called as that work is */
function nazwaPracyOkna(w) { const st = (w && w.st) || {}, p = st.oglad ? null : zywaWOknie(w); return lstr((p && p.dom && p.dom.nazwa) || (st.praca && st.praca.nazwa), 60) || null; }
function oknoTyp(id, o) {
  const key = OKNO_PREF + id;
  let glyph = 't_przyrzad';
  if (o.znak && Object.hasOwn(ICONS, o.znak)) glyph = o.znak;
  else if (o.znak && /^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]{3,600}$/.test(o.znak)) { glyph = 'g_' + id; ICONS[glyph] = o.znak; }
  const stary = TYPES[key];
  TYPES[key] = { key, okno: id, oknoDef: o, group: o.grupa, name: o.nazwa, desc: o.opis, glyph, follows: o.zaznaczony, live: true, fill: true,
    liveKey: () => [id], nazwa: nazwaPracyOkna, render: renderOknoRzecz, menu: oknoMenu, ctx: oknoNarzedziaCtx };
  return !stary || JSON.stringify(stary.oknoDef) !== JSON.stringify(o);
}
// the windows from the house known last time: their types exist before the layout is read, so nothing flashes as „unknown”
(function oknaZPamieci() {
  let z = null; try { z = JSON.parse(lsGet(KEY_OKNA_Z_DOMU) || 'null'); } catch { z = null; }
  if (z && typeof z === 'object') for (const [id, x] of Object.entries(z)) { const o = oknoOf(x && x.okno); if (GOSC_ID.test(id) && o) { oknoTyp(id, o); TYPES[OKNO_PREF + id].ostatniUrl = typeof x.url === 'string' ? x.url : null; } }
})();
/* the list came from the house: new windows register, changed ones change, and an open page sees them without a reload */
function oknaZDomu() {
  oknaZywe = true;
  if (!guests.list) return;
  let nowe = false;
  const pamiec = {};
  for (const g of guests.list) {
    if (!g.okno) continue;
    if (oknoTyp(g.id, g.okno)) nowe = true;
    pamiec[g.id] = { okno: g.okno, url: g.url };
  }
  lsSet(KEY_OKNA_Z_DOMU, JSON.stringify(pamiec));
  if (!nowe || typeof L === 'undefined' || !L) return;
  for (const sp of store.spaces) for (const w of Object.values(sp.L.wins)) if (w.type === 'wybor' && w.lost && TYPES[w.lost.type]) { w.type = w.lost.type; delete w.lost.type; if (!w.lost.pin) delete w.lost; }
  for (const id of allIds()) { const w = L.wins[id]; if (w && (w.type === 'wybor' || typeOf(w).okno)) { const rt = RT.get(id); if (rt) rt.key = null; refreshWin(id); } }
}
/* an act of the house may be a window an agent just put there: the list is asked again a second after the acts calm down.
   Cost: one spis of gosc/1 (7 to 15 rows) per calm second with acts, only on the owner's page (his channel carries the acts) */
let oknoAktT = 0, oknaZywe = false; // oknaZywe: the host's hook called oknaZDomu at least once (52-przyrzady.js)
document.addEventListener('jk:akt', () => { if (!oknaZywe || !hasMiejsce()) return; clearTimeout(oknoAktT); oknoAktT = setTimeout(() => readGuests(true), 1000); });

/* ---------- drawing the window ---------- */
function renderOknoRzecz(box, c) {
  const T = typeOf(c.win), gid = T.okno, g = guestNow(gid), ta = L.wins[c.id]?.type; // ta: this kind of window or „przyrzad”, by the door it came through
  if (g === null) {
    box.append(pad(h('p', { class: 'jk-empty', text: t('Okna „{0}” nie ma już w domu: agent je zdjął. Układ zostaje, jak był.', T.name) }),
      h('p', null, h('button', { class: 'btn', type: 'button', onclick: () => c.setType('wybor') }, icon('swap', 14), t('Wybierz tu coś innego…')))));
    return;
  }
  // the house serves only the code a thing points to now (hand, 17 Dec: after a reload the remembered address said „Nie ma
  // takiego kodu gościa” until the list came), so with a house to ask the window waits for the list; the remembered address
  // is only for a page without a house
  const url = g ? g.url : hasMiejsce() ? null : T.ostatniUrl;
  if (!url) { box.append(pad(h('p', { class: 'jk-sub', text: t('Czytam to okno z domu…') }))); readGuests().then(() => { if (L.wins[c.id]?.type === ta) c.rerender(); }); return; }
  if (!g || guestsStale()) readGuests(true); // a newer version in the house replaces this one by itself (oknoPodmien)
  const gosc = g ? goscSt(g) : { id: gid, nazwa: T.name, umowa: 'okno/3' };
  const frame = liveFrame(url, T.name, gosc);
  const pas = h('div', { class: 'ok-pas', hidden: true, role: 'status' });
  const wrap = h('div', { class: 'jk-game jk-live ok-rzecz' }, frame, pas);
  const e = attachLive(c, frame, url, T.name, gosc);
  e.okno = { c, wrap, pas, nowa: null, stanWyslany: undefined, notatka: null, dymek: null };
  box.append(wrap);
  if (c.win.st.oglad) { const og = pracaOgladEl(e); og.rysuj(); wrap.append(h('div', { class: 'jk-game-bar lv-bar on' }, og.el)); } // he looks at a version: the ways out stand under it (52b-prace.js)
  const plikTu = liveEksport(e), pasPliku = h('div', { class: 'jk-game-bar lv-bar on ok-plik', hidden: true }, h('span', { class: 'lv-what', text: t('Plik czeka na Ciebie') }), ...plikTu.el), rysujPlik = x => { if (x === e) { plikTu.rysuj(); pasPliku.hidden = !e.exportFile; } }; // 52-przyrzady.js
  wrap.append(pasPliku); liveSubs.add(rysujPlik); c.onDispose(() => liveSubs.delete(rysujPlik)); rysujPlik(e);
  c.onSel(() => oknoKontekst(e));
  c.onSt(st => { oknoKontekst(e); oknoRestore(e, st); zywaUklad(e, st); }); // undo, redo, a pin: the window hears it without a reload
  const ro = new ResizeObserver(() => { clearTimeout(e.okno.roT); e.okno.roT = setTimeout(() => oknoKontekst(e), 120); });
  ro.observe(wrap);
  c.onDispose(() => { ro.disconnect(); oknoDymek(e, null); if (e.okno.nowa) oknoPorzuc(e, null); });
  if (g && g.url !== url) oknoPodmien(e, g);
}
function oknoProjekt(id) { const w = L.wins[id]; if (!w || !typeOf(w).follows) return null; const n = w.pin || store.sel; return R[n] ? n : null; }
function oknoKontekstMsg(e, frame) {
  const w = L.wins[e.id], fr = frame || e.frame, n = oknoProjekt(e.id);
  return { type: 'kontekst', okno: e.id, projekt: n, nazwa: n ? R[n].short : null, jezyk: prefs.lang || 'pl', telefon: !!phone,
    rozmiar: { w: fr.clientWidth, h: fr.clientHeight }, widoczne: e.vis !== false, zoom: w ? w.z : 1 };
}
function oknoKontekst(e) { if (LIVE.get(e.id) === e && e.okno) liveTalk(e, oknoKontekstMsg(e)); }
function oknoRestore(e, st) {
  const s = st && st.stan !== undefined ? st.stan : null, k = JSON.stringify(s);
  if (k === e.okno.stanWyslany) return;
  e.okno.stanWyslany = k;
  liveTalk(e, { type: 'restore', state: s });
}
/* the greeting of a window from the house (instead of greetLive's memory of this browser): hi, look, kontekst, and the
   state it keeps in the layout, always, null when there is none, so a window knows when it may say hello */
function oknoPowitaj(e, frame) {
  const talk = msg => { try { (frame || e.frame).contentWindow?.postMessage({ jaskinia: 1, ...msg }, '*'); } catch { /* gone */ } };
  return guestHost().then(go => {
    talk(go ? go.powitaj(hostWindow(e)) : { type: 'hi', v: 1 });
    talk(krojeDlaOkna()); talk(guestLook(e)); paneleDlaNarzedzia(e, talk); talk(oknoKontekstMsg(e, frame));
    const st = L.wins[e.id]?.st, s = st && st.stan !== undefined ? st.stan : null;
    if (!frame) e.okno.stanWyslany = JSON.stringify(s);
    talk({ type: 'restore', state: s });
  });
}
/* a file of the house for the tool that asked (jk.plik): the bytes never change, so a window opened again asks for nothing. Four at a time: a game with
   twenty models does not hold up the rest of the page */
const OKNO_PLIKI = new Map(); let oknoPlikiLeci = 0, oknoPlikiWaga = 0; const oknoPlikiCzeka = [];
function oknoPlikPamietaj(k, p) { // 60 MB at most, the oldest go first: a long evening with an agent who keeps bringing models only grew
  OKNO_PLIKI.set(k, p); p.then(x => { p.waga = (x && x.bajty && x.bajty.byteLength) || 0; oknoPlikiWaga += p.waga; for (const [q, r] of OKNO_PLIKI) { if (oknoPlikiWaga <= 60e6) break; if (r !== p && r.waga) { OKNO_PLIKI.delete(q); oknoPlikiWaga -= r.waga; } } }, () => { if (OKNO_PLIKI.get(k) === p) OKNO_PLIKI.delete(k); });
  return p;
}
async function oknoPlik(e, d) {
  const id = typeof d.rzecz === 'string' && /^[0-9a-z]{26}$/.test(d.rzecz) ? d.rzecz : null, k = (e.gosc && e.gosc.id) + ':' + id; let o;
  try {
    if (!id) throw new Error(t('podaj identyfikator pliku z domu (plik/1, 26 znaków)'));
    const p = OKNO_PLIKI.get(k) || oknoPlikPamietaj(k, oknoPlikWez(e, id));
    o = { type: 'result', id: d.id, ok: true, data: await p };
  } catch (err) { o = { type: 'result', id: d.id, ok: false, error: String(err && err.message || err) }; }
  liveTalk(e, o);
}
async function oknoPlikWez(e, id) {
  if (oknoPlikiLeci >= 4) await new Promise(ok => oknoPlikiCzeka.push(ok));
  oknoPlikiLeci++; try { return await readForGuestNow({ gosc: e.gosc, url: e.url }, '/api/srodowisko/bajty?rzecz=' + id); } finally { oknoPlikiLeci--; const n = oknoPlikiCzeka.shift(); if (n) n(); }
}
/* What he drops on a tool's window may stay in the house: the phone, a friend and an agent see it too, and the scene keeps only its name (jk.wgraj). Jaskinia
   asks him itself, each time, and says who will see it: the file lies where the work lies, and with no work in the house it lies in the open. A house that does
   not say where the work lies keeps the file here: it must not end up in front of more people than the work. A guest of this page leaves nothing */
const OKNO_WGRYWA = 5000000, oknoRozmiar = n => (n < 1e6 ? Math.max(1, Math.round(n / 1000)) + ' KB' : (n / 1e6).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { maximumFractionDigits: 1 }) + ' MB');
const oknoTypPliku = u8 => { const h16 = [...u8.slice(0, 12)].map(x => x.toString(16).padStart(2, '0')).join(''), z = [['image/png', '89504e47'], ['image/jpeg', 'ffd8ff'], ['image/gif', '47494638'], ['video/webm', '1a45dfa3'], ['audio/ogg', '4f676753'], ['audio/mpeg', '494433'], ['audio/mpeg', 'fffb']].find(x => h16.startsWith(x[1])); if (z) return z[0]; if (h16.slice(8, 16) === '66747970') { const m = String.fromCharCode(...u8.slice(8, 12)); return /^(avif|avis)$/.test(m) ? 'image/avif' : /^(iso[2-9m]|mp4[12]|avc1|M4V |MSNV|dash)$/.test(m) ? 'video/mp4' : 'application/octet-stream'; } return h16.startsWith('52494646') ? ({ '57454250': 'image/webp', '57415645': 'audio/wav' }[h16.slice(16)] || 'application/octet-stream') : 'application/octet-stream'; };
async function plikDoDomu(u8, nazwa, gdzie = { obszar: null }, op = uid('plik-dom-').replace(/[^A-Za-z0-9_-]/g, '')) { // one file of his into the house; gives its id. Only after his yes: whoever may see the house may take it
  const wyslij = async (sciezka, co) => { const r = await fetch(new URL(sciezka, location.href).href, { method: 'POST', cache: 'no-store', ...co, signal: AbortSignal.timeout(60000) }), x = await r.json().catch(() => null); if (!r.ok || !x || x.ok === false) throw new Error((x && (x.blad || x.error)) || r.status); return x; };
  const z = await wyslij('/api/srodowisko/bajty?op=' + op + '-b', { headers: { 'content-type': 'application/octet-stream' }, body: u8 });
  return (await wyslij('/api/srodowisko/ruch', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, co: 'poloz', rodzaj: 'plik/1', ...gdzie, cechy: { nazwa, tresc: z.zapis, typ: oknoTypPliku(u8), rozmiar: u8.length } }) })).rzecz;
}
async function oknoWgraj(e, d) {
  const ramka = e.frame, odp = (ok, x) => { if (e.frame === ramka) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x } : { type: 'result', id: d.id, ok: false, error: String(x) }); }; // a newer version that came in meanwhile asked for nothing
  const l = arr(d.pliki).slice(0, 12).map(p => (p && p.bajty instanceof ArrayBuffer && p.bajty.byteLength > 0 && p.bajty.byteLength <= OKNO_WGRYWA ? { nazwa: lstr(p.nazwa, 80) || t('plik'), u8: new Uint8Array(p.bajty) } : null)), ok = l.filter(Boolean);
  if (!ok.length) { odp(false, t('nie ma czego zostawić: jeden plik ma najwyżej 5 MB')); return; }
  if (miejsceJa !== true) { odp(false, t('pliki w domu zostawia właściciel')); return; }
  if (e.wgrywa) { odp(false, t('czekam na odpowiedź o poprzednim pliku')); return; }
  const nie = (e.wgrywaNie || []).filter(x => Date.now() - x < 60e3); if (nie.length >= 3) { odp(false, t('to okno pytało już trzy razy w minucie i trzy razy usłyszało „nie”')); return; } e.wgrywa = true; // a tool that keeps asking does not wear him out
  const nazwy = ok.length === 1 ? '„' + ok[0].nazwa + '” (' + oknoRozmiar(ok[0].u8.length) + ')' : tn(ok.length, 'plik', 'pliki', 'plików') + ' (' + oknoRozmiar(ok.reduce((a, p) => a + p.u8.length, 0)) + ')';
  try {
    const p = ZYWE.get(e.zywa), praca = p && p.dom ? p.dom.id : null, gdzie = !praca ? {} : await fetch(new URL('/api/srodowisko/rzecz?id=' + praca, location.href).href, { cache: 'no-store', signal: AbortSignal.timeout(12000) }).then(r => (r.ok ? r.json() : null)).then(x => (x && x.rzecz ? { obszar: x.rzecz.obszar ?? null } : null)).catch(() => null);
    if (!gdzie) { const powod = t('dom nie powiedział teraz, gdzie leży ta praca; upuść plik za chwilę jeszcze raz'); jtoast(t('Plik zostaje tylko tutaj: {0}.', powod), null, 9000); odp(false, powod); return; }
    const tak = await new Promise(wynik => { askPop(oknoKotwica(oknoPunkt(e, d.x, d.y)), { title: typeOf(L.wins[e.id]).name, text: t(praca ? 'Zostawić {0} w domu? Zobaczy to każdy, kto widzi tę pracę, także na telefonie, i agenci.' : 'Zostawić {0} w domu? Zobaczy to każdy, kto wejdzie do Jaskini, także na telefonie, i agenci.', nazwy), ok: t('Zostaw w domu'), okClass: '', cancel: t('Nie'), zwloka: 700 }, () => wynik(true)); oknoPoZamknieciu(() => setTimeout(() => wynik(false), 0)); });
    e.wgrywaNie = tak ? [] : [...nie, Date.now()]; if (!tak) { odp(false, t('zostaje tylko tutaj')); return; }
    if (e.frame !== ramka) { jtoast(t('To okno dostało właśnie nową wersję. Upuść plik jeszcze raz.'), null, 8000); return; } // nobody is left to take the names of these files
    const id = l.map(() => null); let ile = 0, powod = null;
    for (const [i, q] of l.entries()) {
      if (!q) continue;
      try {
        const rz = await plikDoDomu(q.u8, q.nazwa, gdzie);
        oknoPlikPamietaj((e.gosc && e.gosc.id) + ':' + rz, Promise.resolve({ typ: oknoTypPliku(q.u8), bajty: q.u8.buffer })); id[i] = rz; ile++;
      } catch (err) { powod = String(err && err.message || err).slice(0, 160); break; } // what came in stays, and the tool hears which ones
    }
    if (ile) logEv(t('w domu został plik z okna {0}: {1}', typeOf(L.wins[e.id]).name, nazwy));
    if (powod) jtoast(ile ? t('W domu zostało {0} z {1} plików: {2}', ile, ok.length, powod) : t('dom nie przyjął pliku: {0}', powod), null, 9000);
    if (ile) odp(true, id); else odp(false, t('dom nie przyjął pliku: {0}', powod));
  } catch (err) { odp(false, String(err && err.message || err).slice(0, 160)); } finally { e.wgrywa = false; focusGame(e.id); }
}
function oknoPas(e, tekst, guziki) {
  const p = e.okno.pas;
  if (!tekst) { p.hidden = true; p.replaceChildren(); return; }
  fill(p, h('span', { text: tekst }), ...(guziki || []), h('button', { class: 'jk-tb', type: 'button', 'aria-label': t('Zamknij'), onclick: () => oknoPas(e, null) }, icon('close', 11)));
  p.hidden = false;
}

/* ---------- the window's words to the shell ---------- */
/* What the shell does for a window that asks: a menu, a message, a question, a thing opened beside, a link. The contract promises them to every window, and until 24 Dec
   only the tools with their own place in the menu had them: a game's word went on to the window host, which knows nothing of them. So „Ziemia” in the car was silent
   when he clicked it, and the word about a lost wheel never came. From a game a menu, a question and a thing beside need his hand on that very window; a message has a pace */
const GRA_PYTA = ['menu', 'ask', 'open', 'toast', 'link', 'materialy'], rekaNiedawno = e => rekaWOknie(e) || (zPosredniej(e) ? !e.rekaGdzieIndziej && Date.now() - (e.rekaT || 0) < 10e3 : rekaTu(e)); // 10 s: a tool often reads the house before it can show the menu he clicked for
function graPyta(e, d) {
  if (!GRA_PYTA.includes(d.type) || !L.wins[e.id]) return false;
  const nie = x => { if (d.id !== undefined) liveTalk(e, { type: 'result', id: d.id, ok: false, error: x }); return true; }, teraz = Date.now();
  if (d.type === 'toast') { const l = (e.mowilo = (e.mowilo || []).filter(x => teraz - x < 60e3)); if (l.length >= 12 || (l.length && teraz - l[l.length - 1] < 1200)) return nie(t('za często')); l.push(teraz); }
  else if (!rekaNiedawno(e)) return nie(t('to otwiera tylko kliknięcie w tym oknie'));
  try { return oknoUslugi(e, d, nazwaSceny(e) || (e.gosc && e.gosc.nazwa) || liveName(e)); } catch (err) { return nie(String(err && err.message || err)); }
}
/* The window opened by a click in another one hears from which work it was opened and what he had in his hand there ({ type: 'otwarte-z', rzecz, format, mowi }): „Na wyspę” in the textures puts
   that very tile into the hand on the island, and „Popraw” leads back to it. A work he has not left in the house has no name to give (`rzecz: null`), only what he had in his hand (the idea of Opus Code, 26 Dec) */
function oknoOtwarteZ(e, id, mowi) {
  const z = e.zywa && typeof ZYWE !== 'undefined' ? ZYWE.get(e.zywa) : null, dom = z && (z.dom || z.zrodlo); if (id === e.id) return;
  const m = { type: 'otwarte-z', rzecz: (dom && dom.id) || null, format: (z && z.format) || null, gosc: (e.gosc && e.gosc.id) || null, mowi: mowi && typeof mowi === 'object' && JSON.stringify(mowi).length < 900 ? mowi : null }; if (!m.rzecz && !m.mowi) return; let n = 0; const reka = rekaWOknie(e) || Date.now() - (arr(e.otwieralo).at(-1) || 0) < 15000;
  const daj = () => { const x = LIVE.get(id); if (!L.wins[id]) return; if (x && x.zywa) { if (reka) { m.reka = true; x.rekaT = Date.now(); x.rekaGdzieIndziej = false; } /* one click, two windows: what the second answers is still that click („Maluj” on the island: the textures leave their work in the house and say so; Opus of the chat, 27 Dec) */ liveTalk(x, m); } else if (n++ < 100) setTimeout(daj, 200); }; daj(); // a tool that has opened its work is there to hear it
}
/* „Na wyspę” when no island stands on the desk: the one he made last, in the house or in this browser only, and a new one only when there is none. An outside hand painted its own island, closed the window, sent a
   tile „na wyspę” and stood on a fresh one: „looks as if the work was lost” (26 Dec) */
async function oknoOstatniej(typ) {
  const g = typ.startsWith(OKNO_PREF) && R_narzedzie(typ.slice(OKNO_PREF.length)), stoi = g && niesStoi(typ); if (stoi) return naWierzch(stoi); if (!g) return openWinOfType(typ); // niesStoi (58e-z-okna.js): the island that stands here, however it was opened
  await praceCzytaj(); const dom = praceLista().filter(p => p.jego && p.gosc === g.id).sort((a, b) => b.kiedy - a.kiedy)[0], tu = (await zywaNiezapisane()).find(x => x.g.id === g.id);
  if (dom && miejsceJa === true && !(tu && tu.kiedy > dom.kiedy)) return rzeczZAdresu(dom.id);
  return openWinOfType(typ, tu ? { st: { zywa: tu.zywa } } : {});
}
function oknoUslugi(e, d, nazwa) {
  const odp = (ok, x) => { if (d.id !== undefined) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x ?? null } : { type: 'result', id: d.id, ok: false, error: String(x) }); };
  if (d.type === 'open' && d.rzecz !== undefined) { // a thing of the house beside the window that asks: the map this car stands on, in the editor it is built in
    if (typeof d.rzecz !== 'string' || !GOSC_ID.test(d.rzecz) || !zywaWolnoOtworzyc(e)) { odp(false, t('rzecz z domu otwiera tylko kliknięcie w tym oknie')); return true; }
    // a work in its own tool, or in another one that reads its format, and nothing else: a talk, a project or an older version of a game is not for a tool to put before him
    rzGet('/api/srodowisko/rzecz?id=' + d.rzecz).then(x => (x.d && x.d.rzecz && linkRodzaj(x.d.rzecz) === 'siedlisko' ? rzeczZAdresu(d.rzecz + (typeof d.narzedzie === 'string' && GOSC_ID.test(d.narzedzie) ? '~' + d.narzedzie : '')) : null)).then(id => { if (!id) { odp(false, t('tej rzeczy nie da się teraz otworzyć')); return; } if (!phone && id !== e.id && L.wins[e.id]) zywaDwaObok(e.id, id, 0.485); oknoOtwarteZ(e, id, d.mowi); odp(true, { okno: id }); }, err => odp(false, err && err.message || err)); return true;
  }
  if (d.type === 'open') { if (typeof d.typ !== 'string' || !(Object.hasOwn(TYPES, d.typ) || (d.ostatnia === true && d.obok === true && d.typ.startsWith(OKNO_PREF) && niesStoi(d.typ))) || d.typ === 'wybor') { odp(false, t('nie znam okna „{0}”', String(d.typ).slice(0, 40))); return true; } if (d.ostatnia === true && d.obok === true) { if (!zywaWolnoOtworzyc(e)) { odp(false, t('rzecz z domu otwiera tylko kliknięcie w tym oknie')); return true; } oknoOstatniej(d.typ).then(id => { if (typeof id !== 'string') { odp(false, t('tej rzeczy nie da się teraz otworzyć')); return; } if (!phone && id !== e.id && L.wins[id] && L.wins[e.id]) zywaDwaObok(e.id, id, 0.485); oknoOtwarteZ(e, id, d.mowi); odp(true, null); }, err => odp(false, err && err.message || err)); return true; } const id = openWinOfType(d.typ); if (d.obok === true && !phone && typeof id === 'string' && id !== e.id && L.wins[id] && L.wins[e.id]) zywaDwaObok(e.id, id, 0.485); if (typeof id === 'string') oknoOtwarteZ(e, id, d.mowi); odp(true, null); return true; } // obok: both in full view, like a thing opened beside
  if (d.type === 'menu') { oknoMenuZOkna(e, d, odp); return true; }
  if (d.type === 'materialy') { if (!rekaNiedawno(e)) { odp(false, t('to otwiera tylko kliknięcie w tym oknie')); return true; } niesZMaterialow(e, d, odp); return true; } // 58e-z-okna.js
  if (d.type === 'toast') {
    const ms = Math.min(15000, Math.max(2000, Number(d.ms) || 7000)); let klik = false;
    jtoast(nazwa + ': ' + (lstr(d.tekst, 200) || '…'), d.guzik ? { label: lstr(d.guzik, 30), act: () => { klik = true; odp(true, { klik: true }); } } : null, ms);
    setTimeout(() => { if (!klik) odp(true, { klik: false }); }, ms + 50);
    return true;
  }
  if (d.type === 'ask') {
    const r = oknoPunkt(e, d.x, d.y);
    let jest = false;
    const close = askPop(oknoKotwica(r), { title: (lstr(d.tytul, 80) ? lstr(d.tytul, 80) + ' · ' : '') + t('okno „{0}”', nazwa), text: lstr(d.tekst, 300) || '?', ok: lstr(d.tak, 30) || t('Tak'), okClass: d.grozne ? 'danger' : '', cancel: lstr(d.nie, 30) || t('Nie') }, () => { jest = true; odp(true, { tak: true }); });
    oknoPoZamknieciu(() => { if (!jest) odp(true, { tak: false }); focusGame(e.id); });
    void close;
    return true;
  }
  if (d.type === 'link') { linkZOkna(e, d).then(x => odp(!!x, x || t('nie ma czego skopiować')), err => odp(false, err && err.message || err)); return true; } // 59a-linki.js
  return false;
}
// called from the message listener of 52-przyrzady.js before anything else; true: this module answered it
function oknoWiadomosc(e, d) {
  if (!e.okno) return false;
  const odp = (ok, x) => { if (d.id !== undefined) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x ?? null } : { type: 'result', id: d.id, ok: false, error: String(x) }); };
  if (d.type === 'remember') { oknoZapamietaj(e, d, odp); return true; }
  if (d.type === 'read' && d.what === 'projekt') { oknoCzytajProjekt(e, d, odp); return true; }
  // Ctrl+. over a passage in the window: „Powiedz agentom” with the passage (58b-zaznacz.js). The insert sends flag on Ctrl+.
  // and a window may send its own too: within 500 ms only the first counts (as in 52-przyrzady.js), or the second one
  // would close the question the first opened (second line, 17 XII)
  if (d.type === 'flag' && oknoZaznaczony() && typeof zaznKlawisz === 'function') { const t0 = Date.now(); if (t0 - (e.okno.flagT || 0) < 500) return true; e.okno.flagT = t0; if (zaznKlawisz()) return true; }
  if (d.type === 'hello') { if (e.okno.blad) oknoPas(e, null); e.okno.blad = null; e.frame.dataset.gotowe = '1'; return false; } // gotowe: a mark for measuring, nothing reads it // the usual hello path stays (52-przyrzady.js)
  if (!OKNO_SWOJE.includes(d.type)) return false;
  const T = typeOf(L.wins[e.id]);
  try {
    if (GRA_PYTA.includes(d.type)) return oknoUslugi(e, d, T.name);
    if (d.type === 'blad') { const tx = lstr(d.tekst, 200) || t('błąd'); e.okno.blad = tx; logEv(t('okno {0}: błąd: {1}', T.name, tx)); oknoPas(e, t('W oknie „{0}” coś się wysypało: {1}', T.name, tx)); return true; }
    if (d.type === 'klawisz') { oknoKlawisz(e, d); return true; }
    if (d.type === 'dymek') { oknoDymek(e, d.tekst ? d : null); return true; }
    if (d.type === 'select') { if (typeof d.projekt !== 'string' || !Object.hasOwn(R, d.projekt)) { odp(false, t('nie ma projektu {0}', String(d.projekt).slice(0, 60))); return true; } select(d.projekt, 'win'); odp(true, { projekt: d.projekt }); return true; }
    if (d.type === 'cofnij') { const s0 = H().undo[H().undo.length - 1]; if (!rekaWOknie(e) || !s0 || s0.okno !== e.id) { odp(false, t('okno cofa tylko własny ostatni krok, zaraz po kliknięciu w nim; resztę cofa właściciel (Ctrl+Z)')); return true; } undo(); odp(true, null); return true; }
    if (d.type === 'notatka') { oknoNotatka(e, d, odp); return true; }
    if (d.type === 'narzedzia') { oknoNarzedzia(e, d, odp); return true; }
    if (d.type === 'zaznaczenie') { oknoZaznaczenie(e, d); return true; }
  } catch (err) { odp(false, err && err.message || err); return true; }
  return false;
}
/* the state of the window, kept in the layout: with a step name it is a step of the shell's undo (Ctrl+Z), without one it
   only stays. Small on purpose (8 kB): what is bigger belongs in the house, not in the layout */
function oknoZapamietaj(e, d, odp) {
  const w = L.wins[e.id];
  if (!w || d.state === undefined) { odp(false, t('remember wymaga pola state')); return; }
  let k; try { k = JSON.stringify(d.state); } catch { odp(false, t('stan okna nie jest JSON-em')); return; }
  if (k && k.length > OKNO_STAN_MAX) { odp(false, t('stan okna ma {0} znaków, a układ trzyma najwyżej {1}; większe rzeczy kładź w domu', k.length, OKNO_STAN_MAX)); return; }
  e.okno.stanWyslany = k; // the window has this state already: an undo step later sends it back only when it differs
  const krok = lstr(d.krok, 60);
  if (krok) { if (commit(krok, () => { const ww = L.wins[e.id]; if (!ww) return false; ww.st.stan = JSON.parse(k); })) H().undo[H().undo.length - 1].okno = e.id; } // its own step: „cofnij” from the window takes back only these (one click stepped five windows away: second line, 23 Dec)
  else { w.st.stan = JSON.parse(k); persist(); }
  odp(true, { krok: krok || null });
}
/* what the shell already has about the selected project, without asking the house */
function oknoCzytajProjekt(e, d, odp) {
  const n = typeof d.projekt === 'string' ? d.projekt : oknoProjekt(e.id), r = n && Object.hasOwn(R, n) ? R[n] : null;
  if (!r) { odp(false, t('to okno nie ma zaznaczonego projektu')); return; }
  odp(true, { projekt: r.name, nazwa: r.short, pierwszy: r.first_ts || null, dni: r.days || {}, rekord: r.max_day || null, dni_pracy: r.active_days || 0,
    commity: r.commits || 0, godziny: r.hours || [], dni_tygodnia: r.weekdays || [], wspolautorzy: r.coauthors || [], dane_z: SNAP, zycie: r.life || null });
}
/* a point given by the window in its own pixels, on the page: the frame's place, and the effective zoom (w.z * prefs.cz) */
function oknoPunkt(e, x, y) {
  const r = e.frame.getBoundingClientRect(), w = L.wins[e.id], z = w ? (typeof zEff === 'function' ? zEff(w) : (typeOf(w).noZoom ? 1 : (w.z || 1))) : 1;
  const px = r.left + Math.max(0, Math.min(r.width, (Number(x) || 0) * z)), py = r.top + Math.max(0, Math.min(r.height, (Number(y) || 0) * z));
  return { x: px, y: py };
}
const oknoKotwica = p => ({ isConnected: true, getBoundingClientRect: () => ({ left: p.x, right: p.x, top: p.y, bottom: p.y, width: 0, height: 0 }), contains: () => false, focus() {} });
function oknoPoZamknieciu(fn) {
  const el = openPop && openPop.el;
  if (!el) { fn(); return; }
  const mo = new MutationObserver(() => { if (el.isConnected) return; mo.disconnect(); setTimeout(fn, 0); });
  mo.observe(document.body, { childList: true });
}
function oknoMenuZOkna(e, d, odp) {
  const poz = Array.isArray(d.pozycje) ? d.pozycje.slice(0, 40) : [], zReki = rekaNiedawno(e); // a menu he opened by a click here: what he chooses in it he did in this window. One the tool opened by itself gives it no hand
  let wybrane = null;
  const items = poz.map(p => {
    if (!p || typeof p !== 'object') return null;
    if (p.sep) return { sep: true };
    if (p.head) return { head: lstr(p.head, 60) };
    const id = typeof p.id === 'string' ? p.id.slice(0, 80) : null;
    return { label: lstr(p.label, 80) || '…', desc: lstr(p.desc, 100) || null, icon: typeof p.icon === 'string' && Object.hasOwn(ICONS, p.icon) ? p.icon : null,
      checked: typeof p.checked === 'boolean' ? p.checked : null, disabled: !!p.disabled, danger: !!p.grozne, act: () => { wybrane = id; if (zReki) { e.rekaT = Date.now(); e.rekaGdzieIndziej = false; } } };
  }).filter(Boolean);
  if (!items.length) { odp(false, t('menu bez pozycji')); return; }
  openMenu(null, items, oknoPunkt(e, d.x, d.y));
  oknoPoZamknieciu(() => { odp(true, { wybrane }); if (wybrane !== null && L.focus !== e.id && L.wins[e.id]) focusWin(e.id); if (L.focus === e.id) focusGame(e.id); }); // he has just chosen in this window's own menu, so the next key (Ctrl+Z above all) is for it: after a file dropped from the disk it went to the desk
}
/* A browser opens the choice of a file only within five seconds of a touch in the very same frame, and the menu of a tool is drawn here: he thought for a while over „Obrazek z dysku…”, clicked, and nothing came, without
   a word (27 Dec). The touch was ours, so the choice opens here and the files go back to the field that asked (worker/klocki-plik.mjs). Only right after his hand in this window or in its own menu */
function wyborPliku(e, d) {
  const nr = d.nr, daj = l => liveTalk(e, { type: 'wybor-pliku', nr, pliki: l }), a = navigator.userActivation;
  if (Date.now() - (e.rekaT || 0) > 1500 || e.rekaGdzieIndziej || (a && !a.isActive)) { daj(null); if (rekaWOknie(e)) jtoast(t('Kliknij jeszcze raz: przeglądarka otwiera pliki tylko zaraz po kliknięciu.')); return; }
  const i = h('input', { type: 'file', accept: lstr(d.accept, 300) || null, multiple: d.wiele === true, hidden: true }), koniec = l => { i.remove(); daj(l); };
  i.addEventListener('change', () => koniec([...i.files])); i.addEventListener('cancel', () => koniec(null)); document.body.append(i); i.click();
}
/* the note under the pointer is drawn by the shell, so it may stand past the frame's edge */
let oknoTipEl = null;
function oknoDymek(e, d) {
  if (!d) { if (oknoTipEl && oknoTipEl.dataset.okno === e.id) oknoTipEl.hidden = true; return; }
  if (!oknoTipEl) { oknoTipEl = h('div', { class: 'tip ok-tip', role: 'tooltip' }); document.body.append(oknoTipEl); }
  const tx = lstr(d.tekst, 200), m = /^(.*?)(?::| ·) (.+)$/s.exec(tx);
  fill(oknoTipEl, ...(m && m[1].length <= 40 && m[2].length <= 32 ? [h('div', { class: 'tt', text: m[2] }), h('div', { class: 'ts', text: m[1] })] : [h('div', { class: 'ts0', text: tx })]));
  oknoTipEl.dataset.okno = e.id; oknoTipEl.hidden = false;
  const p = oknoPunkt(e, d.x, d.y), pad0 = 14, w = oknoTipEl.offsetWidth, hh = oknoTipEl.offsetHeight;
  let x = p.x + pad0, y = p.y + pad0;
  if (x + w > innerWidth - 8) x = p.x - w - pad0;
  if (y + hh > innerHeight - 8) y = p.y - hh - pad0;
  oknoTipEl.style.left = Math.max(8, x) + 'px'; oknoTipEl.style.top = Math.max(8, y) + 'px';
}
/* a key the window did not take: the shell hears it as if it were pressed over the window (N, T, Ctrl+Z, F2…) */
/* Which frame has the keyboard. After a click straight from one frame into another the browser may go on naming the first one (a frame the
   page itself once focused stays its document's focused element), so a tool that says „the hand is here” (jk.praca, 52f) is believed over
   it. The hand, 22 Dec: Ctrl+Z was lost after such a click, and a new version waited for ever for a window nobody was in. */
let ramkaReki = null;
document.addEventListener('pointerdown', () => { ramkaReki = null; }, true);
const oknoMaKlawisze = e => (ramkaReki && LIVE.has(ramkaReki) ? ramkaReki === e.id && document.activeElement?.tagName === 'IFRAME' : document.activeElement === e.frame);
function oknoKlawisz(e, d) {
  if (typeof d.key !== 'string' || d.key.length > 20) return;
  // every key a hand presses wakes the page, only Escape does not: a key nobody pressed goes nowhere. A game at its own address sends only Ctrl+Z and Ctrl+Y (52-przyrzady.js),
  // and a key pressed in a frame means that some frame has the keyboard: a game under a resting mouse could make one up while he wrote in a note of Jaskinia (Muse, 24 Dec)
  if (d.key === 'Escape' ? !oknoMaKlawisze(e) : !rekaTu(e) || document.activeElement?.tagName !== 'IFRAME') return;
  // a bare letter pressed over a world is the world's, whether the world says it took it or not; Jaskinia hears only N and T, the panel and the shelf of the window under the hand. On 26 Dec the D he flew
  // to the right with came back here and hid all his windows (Jozz: „najwazniejsze hotkeye do poruszania sie w przestrzeni, plus ten sam hotkey na zamykanie tej przestrzeni ?”)
  if (d.key.length === 1 && !d.ctrl && !d.meta && !d.alt && (d.shift || !/^[nt]$/i.test(d.key))) return;
  // Ctrl+Z and Ctrl+Y come from a hand one at a time: the made-up ones stop at five in five seconds (Neon, 23 Dec; one count with what a tool asks for, 52f)
  if ((d.ctrl || d.meta) && /^[zy]$/i.test(d.key) && !zywaWSwojej(e, /y/i.test(d.key) || !!d.shift) && !zywaCofaReka(e)) return;
  const ev = new KeyboardEvent('keydown', { key: d.key, code: typeof d.code === 'string' ? d.code.slice(0, 30) : '', ctrlKey: !!d.ctrl, shiftKey: !!d.shift, altKey: !!d.alt, metaKey: !!d.meta, bubbles: true, cancelable: true });
  document.body.dispatchEvent(ev);
}
/* ---------- his notes in a window from the house: only the ones he gave it (Opus czatu, 23 Dec 2026) ----------
   Written on 17 Dec (#312) and asleep until the hooks came on 22 Dec at 6:39 (#329): from then until this change every window
   from the house could read and overwrite all his notes and step his layout back, without a click. From the same morning a
   window keeps a work that anyone opens by its link, and on a local house his private note stood in one, readable without a
   key, half a second after a single click (proby/reka/okno-notatki.cjs). So a note comes to a tool only from his
   hand: „wybierz” opens the shell's own list and asks once more, „nowa” starts an empty one, both only right after a hand in
   that very window (rekaWOknie, 52-przyrzady.js). What he gave stands at the note itself (okna: the tools that may read it),
   outside the layout, because a layout goes back: the second line gave a taken note back to a window with one Ctrl+Z.
   The window's menu names the notes and takes them back. A window writes only over what it has read itself, and a text that came
   from outside (his, or another window's) goes to the bin the moment the tool writes something that no longer holds it.
   A tool that runs at its own address gets nothing: it has a network of its own, and an agent may change a tool's address after he
   gave it a note (second line, 23 Dec: the note stood in the log of the tool's server). */
const oknoNarzId = id => { const e = LIVE.get(id); return e ? (e.gosc && zPosredniej(e) && e.gosc.id) || null : typeOf(L.wins[id]).okno || null; };
const oknoNotatki = nar => (!nar ? [] : Object.entries(store.notes).filter(([, n]) => Array.isArray(n.okna) && n.okna.includes(nar)).sort((a, b) => (b[1].upd || 0) - (a[1].upd || 0)).map(([id]) => id));
const notatkaTytul = n => noteTitle(noteText(n)) || t('pusta notatka');
function oknoDaj(nar, n) {
  const x = store.notes[n];
  if (!nar || !x || oknoNotatki(nar).includes(n)) return;
  notatkaOkna(n, [...(Array.isArray(x.okna) ? x.okna : []), nar]); persist(); logEv(t('notatka dla okna'));
}
function oknoZabierz(nar, n) {
  const x = store.notes[n];
  if (!x || !Array.isArray(x.okna)) return;
  notatkaOkna(n, x.okna.filter(o => o !== nar)); persist(); logEv(t('notatka zabrana oknu'));
  for (const e of LIVE.values()) if (e.okno && e.gosc && e.gosc.id === nar) { e.okno.zna?.delete(n); e.okno.obce?.delete(n); if (e.okno.notatka === n) e.okno.notatka = null; if (e.okno.nowa && e.okno.nowa.notatka === n) e.okno.nowa.notatka = null; liveTalk(e, { type: 'notatka', notatka: n, zabrana: true }); }
}
/* the shell asks him, at the window's header: the window can neither draw over this list nor answer for him. Two steps on
   purpose, and the second waits a moment and stands on „Zostaw”: Enter pressed twice, or a second click in a „game”,
   gave the newest note away (second line, 23 Dec) */
function oknoWybierz(e, gotowe) {
  const nazwa = typeOf(L.wins[e.id]).name, nar = oknoNarzId(e.id), moje = oknoNotatki(nar), used = notesReferenced();
  const kotwica = () => document.querySelector('.win[data-id="' + CSS.escape(e.id) + '"] .whead .b-more') || oknoKotwica(oknoPunkt(e, 0, 0));
  let co = null, dalej = false;
  const koniec = () => { gotowe(co); if (L.focus === e.id) focusGame(e.id); };
  const daj = n => { co = n; oknoDaj(nar, n); jtoast(t('Okno „{0}” dostało notatkę „{1}”.', nazwa, notatkaTytul(n)), { label: t('Zabierz'), act: () => oknoZabierz(nar, n) }); };
  const pytaj = n => {
    if (moje.includes(n)) { co = n; return; }
    dalej = true;
    askPop(oknoKotwica({ x: Math.max(8, innerWidth / 2 - 170), y: 72 }), { title: t('Dać oknu „{0}” notatkę „{1}”?', nazwa, notatkaTytul(n)), okClass: '', ok: t('Daj'), zwloka: 700,
      text: t('Będzie ją czytać i zmieniać, także po nowej wersji. Może ją też pokazać innym: pracę, którą okno zapisze w domu, widzi każdy gość. Zabierzesz ją w menu okna.') }, () => daj(n));
    oknoPoZamknieciu(koniec);
  };
  openMenu(kotwica(), [
    { head: t('Która notatka dla okna „{0}”?', nazwa) },
    { note: t('Innych Twoich notatek to okno nie widzi.') },
    ...Object.entries(store.notes).filter(([, n]) => n.text.trim()).sort((a, b) => (b[1].upd || 0) - (a[1].upd || 0)).slice(0, 14)
      .map(([id, n]) => ({ label: noteTitle(n.text) || t('bez tytułu'), log: t('notatka'), desc: (used.has(id) ? '' : t('bez okna · ')) + dshort(new Date(n.upd || 0)), checked: moje.includes(id), act: () => pytaj(id) })),
    { sep: true },
    { label: t('Nowa, pusta notatka'), icon: 'plus', act: () => daj(noteNew()) },
  ]);
  oknoPoZamknieciu(() => { if (!dalej) koniec(); });
}
function oknoNotatka(e, d, odp) {
  const nar = oknoNarzId(e.id), moje = oknoNotatki(nar), opis = n => ({ notatka: n, tytul: noteTitle(noteText(n)) || '', kiedy: dshort(new Date(store.notes[n].upd || 0)) });
  if (d.co === 'lista') { odp(true, { lista: moje.map(opis) }); return; }
  if (d.co === 'wybierz' || d.co === 'nowa') {
    if (!rekaWOknie(e)) { odp(false, t('o notatkę okno prosi dopiero po kliknięciu w nim')); return; }
    if (d.co === 'wybierz') { oknoWybierz(e, n => odp(true, n ? opis(n) : { notatka: null })); return; }
    const pusta = moje.find(n => !noteText(n).trim()), swieze = (e.okno.nowe || []).filter(x => Date.now() - x < 60e3);
    if (!pusta && swieze.length >= 3) { odp(false, t('okno zakłada najwyżej trzy notatki na minutę')); return; } // a loop filled the browser's memory with them (Neon, 23 Dec)
    const id = pusta || noteNew(); if (!pusta) { e.okno.nowe = [...swieze, Date.now()]; oknoDaj(nar, id); } (e.okno.zna ||= new Map()).set(id, noteText(id)); odp(true, opis(id)); return;
  }
  if (d.co !== 'czytaj' && d.co !== 'pisz') { odp(false, t('notatka: co = wybierz | nowa | lista | czytaj | pisz')); return; }
  // d.id is the question's own id (the contract), so the note is named apart; zna: what this window read or wrote last; obce: the last text that is not its own work
  const id = moje.includes(d.notatka) ? d.notatka : null, zna = e.okno.zna ||= new Map(), obce = e.okno.obce ||= new Map();
  if (!id) { odp(false, t('tej notatki to okno nie dostało; notatka {co: "wybierz"} pyta o nią właściciela')); return; }
  if (d.co === 'czytaj') {
    const n = e.okno.nowa;
    if (n && e.frame === n.frame) n.notatka = id; // hidden new version stages its note subscription until oknoWejdz
    else e.okno.notatka = id;
    if (zna.get(id) !== noteText(id)) obce.set(id, noteText(id));
    zna.set(id, noteText(id));
    odp(true, { notatka: id, tekst: noteText(id), tytul: noteTitle(noteText(id)), podpowiedz: notesHint(), znikla: !!store.notes[id].gone });
    return;
  }
  if (typeof d.tekst !== 'string' || d.tekst.length > 200000) { odp(false, t('tekst notatki: napis do 200 000 znaków')); return; }
  if (zna.get(id) !== noteText(id)) { odp(false, t('ta notatka zmieniła się, odkąd okno ją czytało; przeczytaj ją znowu, zanim zapiszesz')); return; }
  const cudzy = obce.get(id);
  if (cudzy !== undefined && !d.tekst.includes(cudzy.trim())) { obce.delete(id); if (!orphanNotes().some(x => x.text === cudzy)) noteNew(cudzy); } // once for every text that came from outside
  noteSet(id, d.tekst); zna.set(id, d.tekst);
  document.dispatchEvent(new CustomEvent('jk:note', { detail: { id, from: e } }));
  odp(true, { tytul: noteTitle(d.tekst) });
}
// another window (built in or from the house) changed a note this window shows
document.addEventListener('jk:note', ev => {
  for (const e of LIVE.values()) if (e.okno && e.okno.notatka === ev.detail.id && ev.detail.from !== e && oknoNotatki(oknoNarzId(e.id)).includes(ev.detail.id)) liveTalk(e, { type: 'notatka', notatka: ev.detail.id, tekst: noteText(ev.detail.id) });
});

/* ---------- a new version without a blink ----------
   The new code starts hidden beside the old one, gets the kontekst and the state, and takes its place only when it says hello.
   No hello in 5 s, or an error first: the old one stays and the strip says so in one sentence. While he writes or plays in
   this window (the keyboard is in its frame), the swap waits. */
const oknoZajete = e => !!e.wgrywa || (oknoMaKlawisze(e) && document.hasFocus()); // he writes or plays here, or his answer is on its way to this very version (oknoWgraj)
function oknoPodmien(e, g) {
  if (!e.okno || LIVE.get(e.id) !== e) return;
  if (e.okno.nowa && e.okno.nowa.url === g.url) return;
  if (e.okno.nowa) oknoPorzuc(e, null);
  if (oknoZajete(e)) {
    if (!e.okno.czeka) { e.okno.czeka = g; oknoPas(e, t('Jest nowa wersja tego okna; wejdzie, gdy skończysz tu pisać albo grać.'), [h('button', { class: 'jk-tb', type: 'button', text: t('Wejdź teraz'), onclick: () => { const n = e.okno.czeka; if (!n) return; e.okno.czeka = null; e.okno.klawiszePo = true; oknoPodmien(e, n); } })]); const spr = () => { if (LIVE.get(e.id) !== e || !e.okno.czeka) return; if (oknoZajete(e)) { setTimeout(spr, 500); return; } const g2 = e.okno.czeka; e.okno.czeka = null; oknoPodmien(e, g2); }; setTimeout(spr, 500); }
    else e.okno.czeka = g;
    return;
  }
  const t0 = performance.now(), gosc = goscSt(g);
  const fr = liveFrame(g.url, typeOf(L.wins[e.id]).name, gosc);
  fr.classList.add('ok-nowa');
  const n = { url: g.url, g, frame: fr, t0, tm: 0 };
  e.okno.nowa = n;
  e.okno.wrap.append(fr);
  fr.addEventListener('load', () => { if (e.okno.nowa === n) oknoPowitaj(e, fr); });
  n.tm = setTimeout(() => { if (e.okno.nowa === n) oknoPorzuc(e, t('nowa wersja nie powiedziała „hello” w {0} s', OKNO_HELLO_MS / 1000)); }, OKNO_HELLO_MS);
  logEv(t('okno {0}: nowa wersja z domu startuje obok', typeOf(L.wins[e.id]).name));
}
function oknoPorzuc(e, powod) {
  const n = e.okno.nowa;
  if (!n) return;
  clearTimeout(n.tm); n.frame.remove(); e.okno.nowa = null;
  if (powod) {
    e.okno.zla = n.url; // the house still points at it: the strip offers the way back
    logEv(t('okno {0}: nowa wersja odrzucona ({1}); zostaje poprzednia', typeOf(L.wins[e.id]).name, powod));
    oknoPas(e, t('Nowa wersja tego okna nie wystartowała ({0}), więc działa poprzednia.', powod),
      [h('button', { class: 'jk-tb', type: 'button', onclick: () => oknoWroc(e.id) }, icon('reset', 13), h('span', { text: t('Wróć w domu do poprzedniej') }))]);
  }
}
// words from the hidden new version: its hello lets it in, its error throws it away
addEventListener('message', ev => {
  const d = ev.data;
  if (!d || typeof d !== 'object' || d.jaskinia !== 1) return;
  for (const e of LIVE.values()) {
    const n = e.okno && e.okno.nowa;
    if (!n || n.frame.contentWindow !== ev.source) continue;
    if (d.type === 'blad') oknoPorzuc(e, t('błąd: {0}', lstr(d.tekst, 120)));
    else if (d.type === 'hello') oknoWejdz(e, n, d);
    else if (d.type === 'moduly') n.moduly = modulyCzytaj(d); // what the new version is made of (52m-moduly.js)
    else { // before hello, a hidden new version may only read startup data (projekt, notatka lista/czytaj) and stage its header tools — never mutate layout/notes/UI (second line, Neon, 17 XII)
      const e2 = Object.create(e, { frame: { value: n.frame } });
      const wolno = (d.type === 'read' && d.what === 'projekt')
        || (d.type === 'notatka' && (d.co === 'lista' || d.co === 'czytaj'))
        || d.type === 'narzedzia';
      if (d.type === 'read' && d.what === 'plik') oknoPlik(e2, d); // a game draws its first picture from its models
      else if (d.type === 'praca' && ['otworz', 'stan', 'kroki'].includes(d.co)) zywaWiadomosc(e2, d); // it may read the work it will hold
      else if (d.type === 'praca' && d.co === 'zmien') (n.praca ||= []).push(d); // and what it writes at its start waits with it
      else if (wolno) oknoWiadomosc(e2, d);
      else if (d.id !== undefined) liveTalk(e2, { type: 'result', id: d.id, ok: false, error: t('to okno jeszcze nie weszło na miejsce poprzedniej wersji; zapytaj po hello') });
    }
    return;
  }
});
function oknoWejdz(e, n, d) {
  clearTimeout(n.tm);
  const stara = e.frame;
  n.frame.classList.remove('ok-nowa'); n.frame.dataset.gotowe = '1';
  stara.remove();
  e.frame = n.frame; for (const [k, f] of [...(e.sceny || [])]) if (f !== n.frame) e.sceny.delete(k); /* scenes only the old version looked at */ e.url = n.url; e.gosc = goscSt(n.g); e.okno.nowa = null; e.okno.zla = null; e.loads = (e.loads || 0) + 1;
  // the new version's tools and note subscription, staged while it waited hidden, come in with it; the old one's go
  e.okno.narzedzia = n.narzedzia || null; e.okno.narzKlucz = n.narzKlucz || ''; e.okno.notatka = 'notatka' in n ? n.notatka : null; if (oknoZazn && oknoZazn.e === e) oknoZazn = null; updateHead(e.id);
  guestHosts.delete(e); e.moduly = n.moduly || null; e.modulyNie = null; e.modulyW = null; e.odUrl = null;
  e.hello = liveHello(d); e.helloT = Date.now();
  const st = L.wins[e.id]?.st; if (st) st.url = n.url;
  if (e.okno.klawiszePo) { e.okno.klawiszePo = false; focusGame(e.id); } // he asked for it in the middle of a game: the keys go back to it
  e.okno.ostatniaPodmiana = Math.round(performance.now() - n.t0);
  zywaPoPodmianie(e, n.praca);
  oknoPas(e, null);
  logEv(t('okno {0}: weszła nowa wersja ({1} ms od startu obok)', typeOf(L.wins[e.id]).name, e.okno.ostatniaPodmiana));
  liveChanged(e);
}
/* settleGuests (52-przyrzady.js) hands the windows from the house here */
function oknoUstal(e) {
  const g = guestNow(e.gosc && e.gosc.id);
  if (g === undefined) return;
  if (g === null) { oknoPas(e, t('Agent zdjął to okno z domu; działa do zamknięcia.')); return; }
  if (e.okno.czeka && e.okno.czeka.url !== g.url) e.okno.czeka = g;
  if ((g.url !== e.url || (e.modulyCzesc && !e.bez)) && g.url !== e.okno.zla) oknoPodmien(e, g); // modulyCzesc: some parts here are newer than the version this window names (52m-moduly.js)
  else if (g.url === e.url && e.okno.zla) { e.okno.zla = null; oknoPas(e, null); } // the house came back to what runs here
}
/* „Wróć do poprzedniej wersji”: one click, the thing in the house goes back a version (a new version itself, so it can be undone) */
async function oknoWroc(id) {
  const w = L.wins[id], T = typeOf(w);
  if (T.okno) await readGuests(true); // the version to go back from is the one the house has now (hand, 17 Dec: an old list went back one step too far)
  const g = T.okno ? guestNow(T.okno) : null;
  if (!g) { jtoast(t('Tego okna nie ma w domu albo dom jeszcze nie odpowiedział.')); return; }
  const t0 = performance.now();
  let d = null;
  try {
    const r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ op: uid('okno-wroc-').replace(/[^A-Za-z0-9_-]/g, '').padEnd(10, '0'), co: 'cofnij', rzecz: g.id, wersja: g.wersja }), signal: AbortSignal.timeout(12000) });
    d = await r.json().catch(() => null);
  } catch (err) { d = { ok: false, blad: String(err && err.message || err) }; }
  if (!d || d.ok === false) { jtoast(t('Dom nie cofnął okna: {0}', (d && (d.blad || d.error)) || '?'), null, 9000); return; }
  logEv(t('okno {0}: w domu wróciła poprzednia wersja ({1} ms)', T.name, Math.round(performance.now() - t0)));
  jtoast(t('„{0}” wraca do poprzedniej wersji.', T.name));
  await readGuests(true);
}
function oknoMenu(id) {
  const e = LIVE.get(id), poz = e && e.okno && e.okno.narzedzia;
  // the window's own tools stand here always: on a phone and in a narrow window this is the only place they are
  const narz = poz && poz.length ? [{ sep: true }, { head: t('Narzędzia tego okna') }, ...poz.map(p => p.pozycje
    ? { label: p.label, icon: p.icon, disabled: p.disabled, sub: b => oknoNarzLista(e, p, b) }
    : { label: p.label, icon: p.icon, desc: p.tytul, checked: p.checked, disabled: p.disabled, act: () => oknoKlik(e, p.id) })] : [];
  const nar = oknoNarzId(id), dane = oknoNotatki(nar), notatki = dane.length ? [{ sep: true }, { head: t('Notatki, które czyta to okno') }, ...dane.map(n => ({ label: notatkaTytul(n), log: t('notatka'), desc: t('kliknij, żeby zabrać ją temu oknu'), icon: 'note', act: () => oknoZabierz(nar, n) }))] : [];
  return [...narz, ...zywaMenu(id), ...wejscieMenu(id), ...notatki, { sep: true }, { label: t('Wróć do poprzedniej wersji'), desc: t('w domu: to okno wraca do wersji sprzed ostatniej zmiany; da się to cofnąć tak samo'), icon: 'reset', act: () => oknoWroc(id) }];
}

/* ---------- the window's tools in its header (Opus czatu, 17 XII; the first of the two verbs the trial lacked) ----------
   A built-in window puts its controls in the header (the note picker of „Notatki”, the period of the statistics); a window
   from the house says which with narzedzia {pozycje: [{id, label, icon?, checked?, disabled?, tytul?, pozycje?}]} and hears
   a click as narzedzie {id} (a choice from a list: narzedzie {id, z: the list's id}). The shell draws them as its own: the
   same small buttons, the same menus, the hand's colour when on; in the window's menu they stand always, and on a phone
   only there. Six at most in the header: more is a menu, not a header. */
const OKNO_NARZ_MAX = 6, OKNO_NARZ_POD = 20;
function oknoNarzOf(p, pod) {
  if (!p || typeof p !== 'object') return null;
  const id = typeof p.id === 'string' ? p.id.slice(0, 40) : null, label = lstr(p.label, 30);
  if (!id || !label) return null;
  const x = { id, label, icon: typeof p.icon === 'string' && Object.hasOwn(ICONS, p.icon) ? p.icon : null, checked: typeof p.checked === 'boolean' ? p.checked : null,
    disabled: !!p.disabled, tytul: lstr(p.tytul, 120) || null };
  if (!pod && Array.isArray(p.pozycje)) x.pozycje = p.pozycje.slice(0, OKNO_NARZ_POD).map(q => (q && q.sep ? { sep: true } : oknoNarzOf(q, true))).filter(Boolean);
  return x;
}
function oknoNarzedzia(e, d, odp) {
  const poz = Array.isArray(d.pozycje) ? d.pozycje.slice(0, OKNO_NARZ_MAX).map(p => oknoNarzOf(p)).filter(Boolean) : [];
  const k = JSON.stringify(poz), n = e.okno.nowa;
  odp(true, { ile: poz.length, wNaglowku: !phone });
  // a hidden new version (oknoPodmien) asks through its own frame: its tools wait with it and come in at oknoWejdz
  if (n && e.frame === n.frame) { n.narzedzia = poz.length ? poz : null; n.narzKlucz = k; return; }
  if (k === e.okno.narzKlucz) return; // the same tools again: nothing to redraw (a window that says them every second)
  e.okno.narzKlucz = k; e.okno.narzedzia = poz.length ? poz : null;
  // one redraw per frame however often the window speaks, and never under a press (fill replaces the button being clicked)
  if (!e.okno.narzRaf) e.okno.narzRaf = requestAnimationFrame(function rysuj() {
    if (document.querySelector('.win[data-id="' + CSS.escape(e.id) + '"] .ok-narz:active')) { e.okno.narzRaf = requestAnimationFrame(rysuj); return; }
    e.okno.narzRaf = 0; if (LIVE.get(e.id) === e) updateHead(e.id);
  });
}
function oknoKlik(e, id, z) {
  if (LIVE.get(e.id) !== e) return;
  liveTalk(e, { type: 'narzedzie', id, ...(z ? { z } : {}) });
  if (L.focus === e.id) focusGame(e.id); // the keys go back to the window, as after its own menu
}
function oknoNarzLista(e, p, anchor) {
  openMenu(anchor, [{ head: p.label }, ...p.pozycje.map(q => (q.sep ? { sep: true }
    : { label: q.label, icon: q.icon, desc: q.tytul, checked: q.checked, disabled: q.disabled, act: () => oknoKlik(e, q.id, p.id) }))]);
}
function oknoNarzedziaCtx(c) {
  const e = LIVE.get(c.id), poz = e && e.okno && e.okno.narzedzia;
  if (!poz || phone) return [...wejscieCtx(c), ...jazdaCtx(c), ...zywaCtx(c), ...modulyGlowa(c.id)];
  const skad = t('z okna „{0}”', typeOf(L.wins[c.id]).name); // a tool of the window, not of the shell: the tooltip says whose
  return [...wejscieCtx(c), ...jazdaCtx(c), ...zywaCtx(c), ...modulyGlowa(c.id), ...poz.map(p => h('button', { class: 'jk-tb ok-narz' + (p.checked ? ' on' : ''), type: 'button', disabled: p.disabled, title: (p.tytul || p.label) + ' · ' + skad,
    'aria-pressed': p.checked === null || p.pozycje ? null : String(p.checked), 'aria-haspopup': p.pozycje ? 'menu' : null,
    onclick: ev => (p.pozycje ? oknoNarzLista(e, p, ev.currentTarget) : oknoKlik(e, p.id)) },
  p.icon ? icon(p.icon, 13) : null, h('span', { text: p.label }), p.pozycje ? icon('chev', 12) : null))];
}

/* ---------- a passage selected in a window from the house (Opus czatu, 17 XII; the second verb the trial lacked) ----------
   „Powiedz agentom” (58b-zaznacz.js) sees what is selected on the page; a selection in a window's frame lives in another
   document. The window's insert (klocki-goscia.mjs) says it with zaznaczenie {tekst, x, y, w, h} in the window's own pixels
   (tekst '' when it is gone), and the shell takes it as a passage of that window while the window has the keys: the
   button over it, Ctrl+. asking whom, the word to the agents with the passage in it. */
let oknoZazn = null; // { e, txt, x, y, w, h }
function oknoZaznaczenie(e, d) {
  if (e.okno.nowa && e.frame === e.okno.nowa.frame) return; // a hidden new version has no hand on it yet
  const txt = typeof d.tekst === 'string' ? d.tekst.slice(0, 8000).replace(/\s+/g, ' ').trim().slice(0, 4000) : '';
  if (txt.length < 3) { if (oknoZazn && oknoZazn.e === e) { oknoZazn = null; if (typeof zaznPozniej === 'function') zaznPozniej(0); } return; }
  if (!oknoMaKlawisze(e)) return; // an unfocused window in the background must not steal or clear the active window's selection
  const n = v => (Number.isFinite(+v) ? +v : 0), w = Math.max(0, n(d.w)), hh = Math.max(0, n(d.h));
  if (!w && !hh) return; // an empty box would pin the button to the frame's corner
  oknoZazn = { e, txt, x: n(d.x), y: n(d.y), w, h: hh };
  if (typeof zaznPozniej === 'function') zaznPozniej(60);
}
/* the passage as 58b-zaznacz.js wants it ({txt, r, live} with r on the page), only while that window's frame has the keys */
function oknoZaznaczony() {
  const z = oknoZazn;
  if (!z || LIVE.get(z.e.id) !== z.e || !z.e.frame.isConnected || document.activeElement !== z.e.frame) return null;
  const fr = z.e.frame.getBoundingClientRect(), a = oknoPunkt(z.e, z.x, z.y), b = oknoPunkt(z.e, z.x + z.w, z.y + z.h);
  if ((a.y === b.y && (a.y <= fr.top || a.y >= fr.bottom)) || (a.x === b.x && (a.x <= fr.left || a.x >= fr.right))) return null; // scrolled out of its window
  return { txt: z.txt, r: { left: a.x, top: a.y, right: b.x, bottom: b.y, width: b.x - a.x, height: b.y - a.y }, live: z.e };
}
