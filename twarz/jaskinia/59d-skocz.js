/* ---------- „Skocz do…”, Ctrl+K (24 Dec 2026, Opus czatu) ----------
   The old Jaskinia had it and agents sent him to it by name („Ctrl+K, wpisujesz «studio», klikasz”, Nov); in the new one the keys did nothing (Fable's hand, 24 Dec).
   One list over everything that has a name here: his tabs, games, works, tools, projects, conversations, windows. A few letters, Enter. Each line does what the same
   thing does where it stands: a game goes through „Zagraj” (B.playA), a work, a tool and a project the way their links go (59a-linki.js, RZECZ_OTWIERA).
   `co` is the same line as a shortcut that may lie on Start (54b-na-starcie.js) */
const SK_ILE = 60; // of one kind: the list stays a list
function skoczPozycje() {
  const l = [], zw = { miejsce: [], wersja: null }, dodaj = (glowa, ile) => { if (ile.length) l.push({ head: glowa }, ...ile.slice(0, SK_ILE)); };
  const otw = (rodzaj, r) => () => rzeczOtworz(rodzaj, r, { id: r.id, ...zw }).then(id => id || (r.id && oknoRzeczy({ id: r.id, ...zw }))).catch(err => console.error(err));
  dodaj(t('Zakładki'), store.spaces.filter(s => s.id !== store.cur).map(s => ({ label: spaceName(s), desc: t('zakładka'), icon: PRESET_ICON[s.preset] || 't_karta', act: () => setSpace(s.id) })));
  const poCzasie = [...REPOS].sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0)), rodz = Object.fromEntries((D.families || []).map(f => [f.id, f.name]));
  dodaj(t('Gry'), poCzasie.filter(B.doGrania).map(r => ({ label: r.short || r.name, desc: t('zagraj'), icon: 'play', co: { r: 'gra', repo: r.name }, act: () => B.playA(r, {}, r.short).click() })));
  if (hasMiejsce()) {
    dodaj(t('Prace'), praceLista().map(p => { const g = guestNow(p.gosc); return { label: p.nazwa, desc: g ? t('praca w: {0}', g.tytul) : t('praca'), icon: 't_nowe', co: { r: 'rzecz', id: p.id, k: 'siedlisko', n: p.nazwa }, act: otw('siedlisko', { id: p.id, tytul: p.nazwa }) }; }));
    dodaj(t('Narzędzia'), arr(guests.list).filter(g => g.id && g.tytul).map(g => ({ label: g.tytul, desc: t('narzędzie'), icon: 't_warsztat', co: { r: 'rzecz', id: g.id, k: 'gosc', n: g.tytul }, act: otw('gosc', { id: g.id, tytul: g.tytul }) })));
  }
  dodaj(t('Projekty'), poCzasie.map(r => ({ label: r.short || r.name, desc: rodz[r.family] ? t('projekt') + ' · ' + rodz[r.family] : t('projekt'), icon: 't_karta', projekt: r.name, act: () => { select(r.name, 'win'); openWinOfType('karta', { free: true, w: 0.5, h: 0.8 }); } })));
  if (miejsceJa === true) dodaj(t('Rozmowy'), skoczRozmowy(otw));
  dodaj(t('Okna'), Object.values(TYPES).filter(x => x.group && (x.group !== 'tworz' || hasMiejsce())).map(x => ({ label: t(x.name), desc: t(x.desc), szukaj: x.szukaj, icon: x.glyph, co: x.key === 'przestrzen' ? null : { r: 'okno', okno: x.key }, act: () => openWinOfType(x.key, { w: 0.6, h: 0.8 }) })));
  dodaj(t('Na pulpicie'), skoczPulpit()); // last: a shortcut that is called like a window must not come before the window („co nowego” and Enter flew the camera to a tile, 26 Dec)
  return l.map(x => (x.icon && !ICONS[x.icon] ? { ...x, icon: null } : x));
}
/* a conversation is found by its name, by who speaks in it and by what was said last (25 Dec, somebody else's hand: „Neon”, a title from the list and a sentence from a word found nothing) */
function skoczRozmowy(otw) {
  const kanaly = new Set(RZ.kanaly.keys()), wejdz = k => () => { RZ.otworz = k; openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); rzRysuj(); };
  return [...rzWatki().filter(w => w.ost && !kanaly.has(w.k)).sort((x, y) => rzPoOstatnim(y, x)).map(w => {
    const kto = [...new Set(w.slowa.map(s => rzAutor(s).imie))], ost = rzCzyste(w.ost.cechy.tresc || '').replace(/\s+/g, ' ');
    return { label: (w.nazwa && w.nazwa.nazwa) || lstr(ost, 60) || t('rozmowa'), desc: lstr(rzAutor(w.ost).imie + ': ' + ost, 90), szukaj: [kto.join(' '), ...w.slowa.slice(-12).map(s => lstr(rzCzyste(s.cechy.tresc || '').replace(/\s+/g, ' '), 400))].join(' '), icon: 't_rozmowa', act: wejdz(w.k) };
  }), ...[...RZ.kanaly.values()].map(k => ({ label: '#' + k.nazwa, desc: t('kanał'), icon: 't_rozmowa', co: { r: 'rzecz', id: k.id, k: 'kanal', n: '#' + k.nazwa }, act: otw('kanal', { ...k, cechy: k }) }))];
}
/* karteczki po treści, teczki i rzeczy w nich, położone skróty: pokazane tam, gdzie leżą (błysk), a teczka od razu otwarta */
function skoczPulpit() {
  const l = [];
  for (const [wid, p] of PRZ) {
    const api = p.inst && p.inst.api; if (!api || !api.rzeczyStartu) continue;
    const pokaz = (kl, otworz) => () => { const s = store.spaces.find(x => x.L.wins[wid]); if (!s) return; if (s.id !== store.cur) setSpace(s.id); if (isFloat(wid)) raiseFloat(wid); focusWin(wid, true); setTimeout(() => { api.pokazRzecz(kl); if (otworz) api.otworzPolozona(kl); }, 120); };
    const wpis = (r, teczka) => {
      const d = r.dodane, co = d.r === 'projekt' ? t('projekt') : d.r === 'notatka' ? t('karteczka') : d.r === 'teczka' ? t('teczka') : d.r === 'link' ? t('link') : t('skrót');
      l.push({ label: r.nazwa, desc: teczka ? t('{0} w teczce „{1}”', co, teczka.nazwa) : t('{0} na pulpicie', co), szukaj: [d.tekst, d.url].filter(Boolean).join(' '), icon: d.r === 'notatka' ? 'note' : d.r === 'link' ? 'link' : 't_przestrzen', act: teczka ? pokaz(teczka.id, true) : pokaz(r.id, d.r === 'teczka') });
    };
    for (const r of api.rzeczyStartu()) { if (r.dodane) wpis(r); for (const x of r.zawartosc || []) wpis(x.dodane ? x : { ...x, dodane: { r: 'projekt' } }, r); }
  }
  return l;
}
/* What the tool under his hand can do stands on top of the same list (27 Dec 2026): one place for every name there is. The tool declares nothing: worker/klocki-polecenia.mjs reads its buttons and sliders
   at the very moment he asks, and clicks the one he picks, with a flash, so the list teaches where the thing lives and which key it has. „średnica 4” and Enter set the slider */
const POL = { pyta: 0, czeka: null, ostatnie: new Map() }; // ostatnie: tool → names he took from the list, the newest first
function polecenieOd(e, d) { if (d.co === 'umiem') { e.poleceniaT = Date.now(); return; } if (d.co === 'nie') { jtoast(t('Tego guzika już tam nie ma.')); return; } const c = POL.czeka; if (d.co !== 'sa' || !c || c.e !== e || c.pyta !== d.pyta) return; POL.czeka = null; c.daj(arr(d.l)); }
function skoczZOkna(e) {
  if (!e || !L.wins[e.id] || !e.poleceniaT) { skoczDo(e, []); return; } POL.czeka = null; let raz = false; const pyta = ++POL.pyta, daj = l => { if (raz) return; raz = true; skoczDo(e, l); };
  POL.czeka = { e, pyta, daj }; liveTalk(e, { type: 'polecenia', co: 'jakie', pyta }); setTimeout(() => { if (POL.czeka && POL.czeka.pyta === pyta) POL.czeka = null; daj([]); }, 900); // a tool that is drawing a world may answer only between two frames
}
function skoczPolecenia(e, l) {
  const kto = (e.gosc && e.gosc.id) || e.url, ost = POL.ostatnie.get(kto) || [], wpisy = l.slice(0, 400).filter(x => x && typeof x === 'object' && Number.isInteger(x.nr) && typeof x.n === 'string' && x.n), ile = {}; for (const x of wpisy) ile[x.n] = (ile[x.n] || 0) + 1;
  const poz = wpisy.map(x => {
    const n = lstr(x.n, 60), s = typeof x.s === 'string' ? lstr(x.s, 20) : null, g = lstr(x.g, 40), q0 = lstr(x.q, 200), slowa = [...q0.matchAll(/(\S+?)=(\S+)/g)].map(m => [bezZnakow(m[1]), m[2]]), opis = lstr(x.o, 120);
    // „średnica 4”, „pora 18:30”, and a word the tool gave a number to: „pora wieczór”
    const jaka = q => { const m = /(?:^|\s)(-?\d+(?:[.,:]\d+)?)(?:\s|$)/.exec(q || ''), czesci = bezZnakow(q || '').split(/\s+/), w = m ? null : slowa.find(([a]) => czesci.some(c => c.length > 2 && a.startsWith(c))); return m ? m[1] : w ? w[1] : ''; };
    return { label: n, desc: s !== null ? t('teraz {0}; dopisz liczbę, a tyle będzie', s) : ile[x.n] > 1 && g ? g + (opis ? ': ' + opis : '') : opis || g || null, szukaj: g + ' ' + q0.replace(/=\S+/g, ''), hint: lstr(x.k, 20) || null, icon: s !== null ? 'suwak' : x.w ? 'check' : null, liczba: s !== null, kolej: ost.indexOf(n),
      mow: q => { const j = jaka(q); return j ? t('będzie {0}', j) : t('teraz {0}; dopisz liczbę, a tyle będzie', s); }, act: q => {
        POL.ostatnie.set(kto, [n, ...ost.filter(y => y !== n)].slice(0, 8)); const [h1, m1] = s !== null ? jaka(q).split(':') : ['']; e.rekaT = Date.now(); e.rekaGdzieIndziej = false; // he has just chosen it: the tool may open and ask as if he had pressed the button there
        if (L.wins[e.id]) { focusWin(e.id); if (typeof focusGame === 'function') focusGame(e.id); } liveTalk(e, { type: 'polecenia', co: 'zrob', nr: x.nr, ...(h1 ? { liczba: m1 ? +h1 + m1 / 60 : parseFloat(h1.replace(',', '.')) } : {}) }); } };
  });
  const waga = x => (x.kolej >= 0 ? x.kolej : x.hint ? 20 : 21); poz.sort((a, b) => waga(a) - waga(b)); /* what has a key is what a hand uses most */ poz.forEach((x, i) => { x.dopiero = i >= 7; if (x.icon && !ICONS[x.icon]) x.icon = null; });
  // „cofnij” and „zapisz” belong to the window, not to the tool, and he looks for them in the same place
  const p = e.zywa && typeof ZYWE !== 'undefined' ? ZYWE.get(e.zywa) : null, krok = (x, ponow) => (x ? { label: ponow ? t('Ponów: {0}', x.nazwa) : t('Cofnij: {0}', x.nazwa), icon: ponow ? 'redo' : 'undo', hint: ponow ? 'Ctrl+Y' : 'Ctrl+Z', act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow) } : null);
  const praca = !p ? [] : [krok(p.d.kroki.filter(k => k.kto === 'ja').pop(), false) || { label: t('Cofnij (Ctrl+Z): nic do cofnięcia'), icon: 'undo', disabled: true, act() {} }, krok(p.d.cofniete[p.d.cofniete.length - 1], true),
    p.dom && !p.dom.odlozona && p.moge ? { label: t('Zapisuje się samo'), desc: t('ta praca leży w Jaskini, a każdy krok jest tam od razu'), szukaj: 'zapisz zachowaj', icon: 't_praca', disabled: true, act() {} } : null];
  const okno = [...praca, ...winPozycje(e.id)].filter(x => x && x.label).map(x => ({ ...x, dopiero: true, checked: undefined, szukaj: x.icon === 't_praca' ? 'zapisz zachowaj ' + (x.szukaj || '') : x.szukaj })); return [...poz, ...okno];
}
const bezZnakow = s => String(s).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const skoczTu = () => { const e = L.focus && LIVE.get(L.focus); if (e && e.gosc) skoczZOkna(e); else skoczDo(); }; // Ctrl+K beside the tool he has just used: its bar, a note over it
function skoczDo(e, l) {
  if (!e && phone) { const w = LIVE.get(phoneCurrent()); if (w) { skoczZOkna(w); return; } } // on a phone he comes by the menu: the window he looks at is the one he means
  const pol = e && l && l.length ? skoczPolecenia(e, l) : [], nazwa = pol.length ? nazwaOkna(L.wins[e.id]) : '';
  openMenu(root.querySelector('.jk-brand') || root, [...(pol.length ? [{ head: t('W oknie „{0}”: {1}, kilka liter wystarczy', nazwa, tn(l.length, 'rzecz', 'rzeczy', 'rzeczy')) }, ...pol] : []), ...skoczPozycje()], phone ? null : { x: 8, y: Math.min(80, Math.round(innerHeight * 0.09)) }, 'types skocz', { szukaj: pol.length ? t('Co zrobić w „{0}” albo dokąd skoczyć…', nazwa) : t('Skocz do: projekt, gra, praca, rozmowa, okno…') });
  if (hasMiejsce() && !PRACE.lista) Promise.all([readGuests(), praceCzytaj()]).catch(() => {}); // the first time the works may not be here yet; they are the next time he presses it
}
