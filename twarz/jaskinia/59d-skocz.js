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
function skoczDo() {
  openMenu(root.querySelector('.jk-brand') || root, skoczPozycje(), phone ? null : { x: 8, y: Math.min(80, Math.round(innerHeight * 0.09)) }, 'types skocz', { szukaj: t('Skocz do: projekt, gra, praca, rozmowa, okno…') });
  if (hasMiejsce() && !PRACE.lista) Promise.all([readGuests(), praceCzytaj()]).catch(() => {}); // the first time the works may not be here yet; they are the next time he presses it
}
