/* ---------- Warsztat: the place where he makes things (16 Dec 2026, Opus Code) ----------
   Jozz, 15 Nov: „Tryb tworzenia mógłby byc z różnymi narzędziami edytorami, studiami, jako inna rodzina zakładek (…) któryś raz
   mi wraca, w głowie i w potrzebie częściej niż wam wspominałem”. On 16 Dec the map editor had stood in the house for ten
   hours and a blind hand looking for it wrote „żadnego śladu”: it was the 37th item at the bottom of a list that names window
   kinds. A tool without a door is not there. So one tab, „Tworzenie”, beside „Granie”, and in it one window: what he started,
   what agents added, and what to start a new thing with, all with pictures (drawn by the tools themselves, 52b-prace.js).
   The window is the place, like a desk: a work opened here takes it whole, and „Warsztat” in the work's menu brings the
   shelves back. Every opening is a window with an id of its own, so this browser's memory of one work never falls under
   another, and Ctrl+Z gives the last one back. Nothing here writes to the house by itself, except one thing: leaving a work
   with unsaved changes saves it first, and says so. */
ICONS.t_warsztat = 'M2.5 12.5h11 M4 12.5V8h8v4.5 M6 8V5.5h4V8 M8 5.5v-3 M6.5 2.5h3';
/* which shelf a tool stands on: its author says so (cecha polka); without that its name does. Parts of other tools and views
   into the house are real, but they are not what he comes here for */
const WR_POLKI = ['tworzenie', 'swiat', 'podglad', 'czesc'];
/* <warsztat-polki> (worker/prace-twarz.test.mjs) */
function polkaNarzedzia(g) {
  if (g.polka) return g.polka;
  if (/\((?:wyspa|kompozycja)\)\s*$/i.test(g.tytul)) return 'czesc';
  if (g.kto === 'srodowisko' || /^(?:Dzwonek|Stan domu|Czeka na|Lista rzeczy|Słowa)(?=$|\W)/.test(g.tytul)) return 'podglad';
  return 'tworzenie';
}
/* </warsztat-polki> */

/* another content in the place of this window: the work he leaves is saved first (the owner) or kept by this browser (a guest) */
async function oknoZamiast(id, typ, st, przed = null) { // przed(id of the new window): what must be ready before it opens
  const e = LIVE.get(id), p = pracaOkna(id);
  if (e && e.gosc && e.pracaZmieniona && miejsceJa === true) {
    const r = await zostawPrace(e);
    if (r.ok && !r.bezZmian) jtoast(t('„{0}” zapisana w Jaskini.', r.nazwa), null, 4000);
    else if (!r.ok) jtoast(phone ? t('Poprzednia praca została w tej przeglądarce: {0} Leży w Warsztacie, na półce „Tylko w tej przeglądarce”.', r.powod) : t('Poprzednia praca została w tej przeglądarce: {0} Ctrl+Z ją przywraca.', r.powod), null, 9000);
  }
  if (!L.wins[id]) return null;
  const nid = newWinId();
  if (przed) { await przed(nid); if (!L.wins[id]) return null; }
  const ok = commit(st && st.praca ? t('praca: {0}', st.praca.nazwa) : st ? t('narzędzie: {0}', st.title || '') : p ? t('do warsztatu z „{0}”', p.nazwa) : t('do warsztatu'), () => {
    const w = L.wins[id], f = L.floats.find(x => x.id === id);
    L.wins[nid] = { type: typ, z: 1, pin: null, st: st || {}, ...(typ === 'przyrzad' && (w.czat || czatOdRazu(st)) ? { czat: w.czat || { h: clamp(Math.round(innerHeight * 0.27), 165, 230) } } : {}) };
    if (f) f.id = nid; else L.tree = podmienLisc(L.tree, id, nid);
    if (L.max === id) L.max = nid;
    delete L.wins[id];
  });
  if (!ok) return null;
  focusWin(nid);
  if (phone) phoneSwitch(nid);
  return nid;
}
/* „mieć edytor mapy, palete koloruw czy blokuw a pod tym czat z wami !” (Jozz, 15 Dec): a tool opened to make something has the
   chat under it at once, for the owner and where there is room. Once he hides it, the next one opens without it, and back */
function czatOdRazu(st) {
  const g = st && st.gosc && R_narzedzie(st.gosc.id);
  return !!g && miejsceJa === true && !phone && prefs.czatNarz !== 0 && innerHeight >= 600 && polkaNarzedzia(g) === 'tworzenie';
}
const doWarsztatu = id => oknoZamiast(id, 'warsztat', null);
function narzedzieSt(g, p) {
  return { url: g.url, title: g.tytul, gosc: goscSt(g), ...(p ? { praca: { id: p.id, wersja: p.wersja, nazwa: p.nazwa, gosc: p.gosc, moja: !!p.jego && miejsceJa === true, od: p.jego ? (miejsceJa === true ? null : 'Jozz') : p.od } } : {}) };
}

/* Living works (jk.praca, 52f) that lie in this browser only. An outside hand built an island for half an hour, went to the shelves and back through the tile of the tool, and stood on the show island:
   its own one was nowhere to be seen (26 Dec, Opus czatu). The newest ones with a step of his hand, and not those that stand in a window */
/* every work that stands somewhere, on any of his desks or in a layout he saved, also under the name only this browser remembers for the window: such a one is neither shown on the shelf nor taken off it.
   Its window would come back empty (Opus Code, 26 Dec) */
function zywaStojace() {
  const uklady = JSON.stringify([store.spaces, store.saved || []]), okna = new Set(), idz = (o, k) => { if (!o || typeof o !== 'object') return; if ((k === 'wins' || k === 'dodane') && !Array.isArray(o)) for (const id of Object.keys(o)) okna.add(id); if (k === 'closed' && Array.isArray(o)) for (const c of o) if (c) okna.add(c.id); for (const [q, x] of Object.entries(o)) if (q !== 'slady') idz(x, q); }; idz([store.spaces, store.saved || []]); // a trace of where a closed window stood (slady) also carries its name, and that window is gone
  const stoi = new Set([...LIVE.values()].map(e => e.zywa).filter(Boolean)); for (const k of uklady.match(/"p-[a-z0-9]{6,24}"/g) || []) stoi.add(k.slice(1, -1));
  for (const [okno, x] of Object.entries(zywaPamiecOkien())) if (Array.isArray(x) && okna.has(okno.split('|')[0])) for (const k of [x[0], x[3]]) if (k) stoi.add(k);
  return stoi;
}
async function zywaNiezapisane() {
  try {
    zywaSplucz(false); const b = await zywaOtworzBaze(); if (!b) return [];
    const z = r => new Promise((ok, zle) => { r.onsuccess = () => ok(r.result); r.onerror = () => zle(r.error); }), stoja = zywaStojace(), l = [];
    for (const { klucz } of (await z(b.transaction('kiedy').objectStore('kiedy').getAll())).sort((x, y) => y.kiedy - x.kiedy).slice(0, 40)) {
      if (stoja.has(klucz)) continue; const x = await z(b.transaction('prace').objectStore('prace').get(klucz)), g = x && R_narzedzie(x.gosc), ile = x && x.zapis && !x.dom ? arr(x.zapis.kroki).filter(k => k.kto === 'ja').length : 0;
      if (g && ile && !['podglad', 'czesc'].includes(polkaNarzedzia(g)) && l.push({ zywa: klucz, g, kiedy: x.kiedy, ile, nazwa: x.nazwa || g.tytul, stan: x.zapis.stan ?? null, rekord: x }) === 8) break;
    }
    return l;
  } catch (err) { console.error(err); return []; }
}
async function zywaZdejmij(x) { // off the shelf, and back with one click
  const polki = () => document.dispatchEvent(new CustomEvent('jk:niezapisane')); if (zywaStojace().has(x.zywa)) { polki(); jtoast(t('„{0}” stoi teraz w oknie.', x.nazwa)); return; }
  const b = await zywaOtworzBaze(), ruch = f => new Promise((ok, zle) => { const tx = b.transaction(['prace', 'kiedy'], 'readwrite'); f(tx.objectStore('prace'), tx.objectStore('kiedy')); tx.oncomplete = ok; tx.onabort = () => zle(tx.error); }); if (!b) return;
  await ruch((prace, kiedy) => { prace.delete(x.zywa); kiedy.delete(x.zywa); }); ZYWE.delete(x.zywa); polki();
  jtoast(t('„{0}” zdjęta z półki.', x.nazwa), { label: t('Cofnij'), act: () => ruch((prace, kiedy) => { prace.put(x.rekord); kiedy.put({ klucz: x.zywa, kiedy: x.kiedy }); }).then(() => { polki(); }) }, 12000);
}

/* ---------- the window ---------- */
function renderWarsztat(box, c) {
  const root = h('div', { class: 'wr' });
  box.append(root);
  let zywe = true, bezZapisu = [];
  const st = c.win.st;
  const obraz = (el) => h('span', { class: 'wr-ob' }, el);
  const podpis = p => [(R_narzedzie(p.gosc) || {}).tytul, ago(Math.round(p.kiedy / 1000))].filter(Boolean).join(' · ');
  function kartaPracy(p, wersje) {
    const moja = p.jego && miejsceJa === true;
    return h('button', { class: 'wr-k' + (moja ? ' moja' : ''), type: 'button', 'data-praca': p.id, title: p.opis || p.nazwa,
      onclick: () => {
        const g = R_narzedzie(p.gosc);
        if (!g) { jtoast(t('Nie otworzę „{0}”: narzędzia, w którym powstała, nie ma już w Miejscu.', p.nazwa)); return; }
        if (moja || phone) { pracaWidziana(p.id); oknoZamiast(c.id, 'przyrzad', narzedzieSt(g, p)); } else obejrzyjPrace(p, c.id);
      } },
      pracaObraz(p, 'duza'),
      h('span', { class: 'wr-t' }, h('b', { text: p.nazwa }), h('small', { text: moja ? podpis(p) : t('{0}: {1}', p.jego ? 'Jozz' : p.od, podpis(p)) })),
      wersje ? h('span', { class: 'wr-w', text: tn(wersje, 'wersja od agenta', 'wersje od agentów', 'wersji od agentów') }) : null);
  }
  function kartaNarzedzia(g) {
    const ob = h('span', { class: 'pr-ob duza', 'aria-hidden': 'true' }, obrazZnak('t_przyrzad', g.url, true));
    obrazNarzedzia(g).then(o => { if (o) fill(ob, h('img', { src: o, alt: '', decoding: 'async' })); });
    return h('button', { class: 'wr-k narz', type: 'button', 'data-gosc': g.id, title: guestTip(g), onclick: () => { rememberLive(g.url, g.tytul, null, g); oknoZamiast(c.id, 'przyrzad', { ...narzedzieSt(g), nowa: 1 }); } },
      ob, h('span', { class: 'wr-t' }, h('b', { text: g.tytul }), h('small', { text: g.opis })));
  }
  // built here, left nowhere: it opens in the window it came from, with everything it remembers
  function kartaNiezapisana(x) {
    const ob = h('span', { class: 'pr-ob duza', 'aria-hidden': 'true' }, obrazZnak('t_praca', x.g.url, true));
    if (x.stan) pracaNarysuj(x.zywa ? { id: 'z-' + x.zywa, wersja: String(x.kiedy), gosc: x.g.id, nazwa: x.nazwa } : { id: 'l-' + x.okno, wersja: x.slad, gosc: x.g.id }, x.stan).then(o => { if (o) fill(ob, h('img', { src: o, alt: '', decoding: 'async' })); });
    if (x.zywa) { const typ = OKNO_PREF + x.g.id, swoj = !!TYPES[typ]; return h('div', { class: 'wr-kb' }, h('button', { class: 'wr-k bezzapisu', type: 'button', 'data-zywa': x.zywa, onclick: () => { if (!swoj) rememberLive(x.g.url, x.g.tytul, null, x.g); oknoZamiast(c.id, swoj ? typ : 'przyrzad', { ...(swoj ? {} : narzedzieSt(x.g)), zywa: x.zywa }); } },
      ob, h('span', { class: 'wr-t' }, h('b', { text: x.nazwa }), h('small', { text: [x.nazwa === x.g.tytul ? null : x.g.tytul, tn(x.ile, 'krok', 'kroki', 'kroków'), ago(Math.round(x.kiedy / 1000))].filter(Boolean).join(' · ') }))),
      h('button', { class: 'wr-x', type: 'button', title: t('Zdejmij z półki'), 'aria-label': t('Zdejmij z półki: {0}', x.nazwa), onclick: () => zywaZdejmij(x) }, icon('close', 12))); }
    return h('div', { class: 'wr-kb' }, h('button', { class: 'wr-k bezzapisu', type: 'button', onclick: () => { rememberLive(x.g.url, x.g.tytul, null, x.g); oknoZamiast(c.id, 'przyrzad', narzedzieSt(x.g), nid => guestMemory.przenies(x.klucz, nid)); } },
      ob, h('span', { class: 'wr-t' }, h('b', { text: x.nazwa }), h('small', { text: [x.g.tytul, ago(Math.round(x.kiedy / 1000))].join(' · ') }))),
      h('button', { class: 'wr-x', type: 'button', title: t('Zdejmij z półki'), 'aria-label': t('Zdejmij z półki: {0}', x.nazwa), onclick: () => guestMemory.zapomnij(x.klucz).then(odswiez) }, icon('close', 12)));
  }
  // a kind of window of this house that also makes things (Materiały: his models and textures)
  const kartaOkna = T => { const ob = h('span', { class: 'pr-ob duza', 'aria-hidden': 'true' }, obrazZnak(T.glyph, null, true)), g = T.okno && R_narzedzie(T.okno);
    if (g) obrazNarzedzia(g).then(o => { if (o) fill(ob, h('img', { src: o, alt: '', decoding: 'async' })); }); // a window from the house draws its picture itself
    else if (T.karta) try { fill(ob, h('img', { src: T.karta(), alt: '', decoding: 'async' })); } catch { /* the sign stays */ }
    return h('button', { class: 'wr-k narz', type: 'button', 'data-okno': T.key, title: t(T.desc), onclick: () => oknoZamiast(c.id, T.key, null) },
    ob, h('span', { class: 'wr-t' }, h('b', { text: t(T.name) }), h('small', { text: t(T.desc) }))); };
  const dzial = (tytul, zdanie, karty, cls) => karty.length ? h('section', { class: 'wr-d ' + (cls || '') }, h('h3', null, tytul, zdanie ? h('small', { text: zdanie }) : null), h('div', { class: 'wr-s' }, karty)) : null;
  function rysuj() {
    if (!zywe) return;
    // his own work stays on the shelf also when its tool is gone from the house: the click says what happened (kartaPracy)
    const wl = miejsceJa === true, prace = praceLista().filter(p => p.jego || R_narzedzie(p.gosc));
    const jego = prace.filter(p => p.jego), cudze = prace.filter(p => !p.jego);
    const ileWersji = p => cudze.filter(x => x.z === p.id).length;
    const narz = poStalemu(guests.list || []); // every tool in its own place (52-przyrzady.js)
    // a window from the house is a kind of window too, so it stood here twice: as a tool and as a window (a blind hand, 23 Dec). It stays once, as a window
    const polka = n => narz.filter(g => polkaNarzedzia(g) === n);
    const reszta = [...polka('podglad'), ...polka('czesc')];
    const top = root.scrollTop;
    root.replaceChildren(...[
      !prace.length ? h('p', { class: 'wr-wstep', text: !guests.list ? t('Zaglądam do domu…') : wl ? t('Wybierz narzędzie i zbuduj coś. Praca stanie tutaj, a gdy napiszesz pod nią, czego chcesz, agenci dołożą obok swoje wersje.') : t('Tu stoją prace zrobione w Jaskini i narzędzia, w których powstały. Możesz otworzyć każdą; Twoje zmiany zostaną w tej przeglądarce.') }) : null,
      dzial(t('Tylko w tej przeglądarce'), t('zapisane tutaj, jeszcze nie w Jaskini'), bezZapisu.map(kartaNiezapisana)),
      dzial(wl ? t('Twoje prace') : t('Prace Jozza'), null, jego.slice(0, st.wszystko ? 200 : 12).map(p => kartaPracy(p, ileWersji(p)))),
      dzial(t('Od agentów'), wl && jego.length ? t('ich wersje i pomysły; Twoje zostają, jak są') : null, cudze.slice(0, st.wszystko ? 200 : 12).map(p => kartaPracy(p))),
      !st.wszystko && (jego.length > 12 || cudze.length > 12) ? h('button', { class: 'btn mini ghost', type: 'button', onclick: () => { st.wszystko = 1; c.save(); rysuj(); } }, t('Pokaż wszystkie prace ({0})', prace.length)) : null,
      dzial(prace.length ? t('Zacznij coś nowego') : t('Narzędzia'), null, [...[...polka('tworzenie'), ...polka('swiat')].filter(g => !(g.okno && (TYPES[OKNO_PREF + g.id] || {}).group === 'tworz')).map(kartaNarzedzia), ...Object.values(TYPES).filter(T => T.group === 'tworz' && T.key !== 'warsztat').map(kartaOkna)], 'n'),
      reszta.length ? h('details', { class: 'wr-reszta', open: !!st.reszta, ontoggle: ev => { if (ev.target.open) st.reszta = 1; else delete st.reszta; c.save(); } },
        h('summary', { text: t('Podglądy domu i części narzędzi ({0})', reszta.length) }),
        h('div', { class: 'jk-chips' }, reszta.map(g => h('button', { class: 'jk-chip', type: 'button', title: guestTip(g), onclick: () => oknoZamiast(c.id, 'przyrzad', narzedzieSt(g)) }, icon('t_przyrzad', 13), g.tytul)))) : null,
    ].filter(Boolean));
    root.scrollTop = top;
  }
  const odswiez = () => Promise.all([zywaNiezapisane(), praceNiezapisane()]).then(([z, x]) => { bezZapisu = [...z, ...x].sort((a, b) => b.kiedy - a.kiedy).slice(0, 12); rysuj(); });
  PRACE.rysuj.add(rysuj); document.addEventListener('jk:niezapisane', odswiez);
  c.onDispose(() => { zywe = false; PRACE.rysuj.delete(rysuj); document.removeEventListener('jk:niezapisane', odswiez); });
  rysuj();
  readGuests().then(odswiez);
  praceCzytaj(Date.now() - PRACE.t > 8000);
  (miejsceJa === null ? askDoor() : Promise.resolve()).then(rysuj);
}
const R_narzedzie = id => (guests.list || []).find(g => g.id === id) || null;
/* the picture of a tool is what it shows when it opens; kept in this browser until the tool changes */
function obrazNarzedzia(g) {
  if (!/\/gosc\//.test(g.url)) return Promise.resolve(null);
  return pracaNarysuj({ id: 'n-' + g.id, wersja: g.url.split('/').pop().slice(0, 16), gosc: g.id }, null);
}
/* „Zagraj” is the door he comes through most, so a game there can do all that a tool can: its sliders, a second car beside it, one hand for both
   (52f, 52i). Without this JV spoke to the Jaskinia in this window and nothing of it was to be seen (the trial of 23 Dec) */
TYPES.gra.ctx = c => [...wejscieCtx(c), ...jazdaCtx(c), ...zywaCtx(c), ...graZPraca(c)];
TYPES.gra.menu = (dawne => id => [...dawne(id), ...zywaMenu(id), ...jazdaWMenu(id), ...wejscieMenu(id)])(TYPES.gra.menu);
GROUPS.unshift(['tworz', 'Tworzenie']);
Object.assign(TYPES, {
  warsztat: { key: 'warsztat', group: 'tworz', live: true, liveKey: () => ['warsztat'], fill: true, noZoom: true, name: 'Warsztat', glyph: 't_warsztat',
    desc: 'Miejsce do tworzenia: Twoje prace, wersje od agentów i narzędzia, w których zaczynasz nowe.', render: renderWarsztat },
});
