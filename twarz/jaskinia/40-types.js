/* ---------- what a window can show ----------
   follows: shows the selected project (unless the window is pinned to one)
   sized: drawn for the window's exact size, redrawn when it changes
   fill: fills the window without scrolling
   noZoom: the window's content zoom does not apply (the content has its own view)
   Names and descriptions are Polish source strings; t() shows them in the interface language. */
const GROUPS = [['all', 'Wszystkie projekty'], ['one', 'Zaznaczony projekt'], ['stat', 'Statystyki'], ['misc', 'Inne']];

function pad(...kids) { return h('div', { class: 'jk-pad' }, ...kids); }
/* The inside of a window takes the shape his hand gives it, in the same frame: a ResizeObserver is heard before the paint. Jozz, 24 Dec: „emrgencja jest chujowa, naprzykład w takim
   układzie jak teraz (…) ile to przestrzeni marnuje, serio da się to zrobić lepiej”. What CSS can say stands in jaskinia.css, under „shape”; here is what needs counting. The room comes in
   the pixels the content counts in, so the window's own zoom changes it too; uloz(w, h) is called only when the room really changed. Gives back a function for the time when what stands there did */
function naKsztalt(box, c, uloz) {
  const body = box.closest('.wbody');
  if (!body || typeof ResizeObserver !== 'function') return () => {};
  let bylo = '';
  const licz = () => {
    const z = parseFloat(box.style.zoom) || 1, w = body.clientWidth / z, hh = body.clientHeight / z, k = Math.round(w) + 'x' + Math.round(hh);
    if (!w || !hh || k === bylo) return;
    bylo = k; uloz(w, hh);
  };
  const ro = new ResizeObserver(licz); ro.observe(body); ro.observe(box); licz();
  c.onDispose(() => ro.disconnect());
  return () => { bylo = ''; licz(); };
}
/* the forms go from the one that says the most to the smallest; the first that stands whole in the window stays, and when none does, the last one scrolls */
function pierwszaCala(el, formy, miesci) {
  for (const f of formy) { el.dataset.forma = f; if (miesci(f)) return f; }
  return el.dataset.forma;
}
/* what the colours mean: life as of the snapshot, calm when old, red only for what needs attention */
function lifeLegend() {
  return h('div', { class: 'jk-legend', 'aria-label': t('Kolor: życie projektu w chwili danych') },
    h('span', { class: 'lg-cap', text: t('Ostatni commit (w chwili danych):') }),
    [['--h5', 'dobę temu'], ['--h4', '3 dni'], ['--h3', 'tydzień'], ['--h2', '2 tygodnie'], ['--h1', 'miesiąc'], ['--h0', 'dawniej'], [null, 'pusto']].map(([c0, tx]) =>
      h('span', { class: 'lg-i' }, h('i', { class: c0 ? '' : 'hatched', style: c0 ? { background: `var(${c0})` } : null }), t(tx))),
    h('span', { class: 'lg-i lg-att' }, h('i', { class: 'att' }), t('ustalenia do Twojej decyzji')));
}
function noRepo() { return pad(h('p', { class: 'jk-empty', text: t('Zaznacz projekt: kliknij go na mapie, w katastrze, w spisie albo wybierz u góry.') })); }

/* the outliner: every project in one short list, by family */
function renderSpis(box, c) {
  const st = c.win.st;
  const q = h('input', { type: 'search', class: 'jk-in', placeholder: t('Szukaj projektu'), value: st.q || '', 'aria-label': t('Szukaj projektu') });
  const list = h('div', { class: 'spis', role: 'list' });
  const draw = () => {
    const qq = (st.q || '').trim().toLowerCase();
    list.replaceChildren();
    for (const f of D.families) {
      const rs = f.repos.map(n => R[n]).filter(r => !qq || `${r.name} ${r.short} ${f.name}`.toLowerCase().includes(qq)).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0));
      if (!rs.length) continue;
      list.append(h('div', { class: 'spis-f', 'data-fam': f.id }, h('span', { text: f.name }), h('small', { text: rs.length })));
      for (const r of rs) {
        const lvl = r.life === 'zakończone' ? -1 : heatOf(r.last_ts);
        list.append(h('div', { class: 'spis-r', role: 'listitem', 'data-repo': r.name },
          h('button', { class: 'spis-b', type: 'button', onclick: () => c.select(r.name), title: `${r.short}: ${LIFE[r.life]?.label}, commit ${ago(r.last_ts)}` },
            sigil(r, 40), h('span', { class: 'nm', text: r.short }), h('i', { class: 'dot' + (lvl < 0 ? ' none' : ''), style: { background: lvl === 0 ? 'var(--h0)' : `var(${heatVar(lvl)})` } }), h('span', { class: 'ago', text: r.last_ts ? ago(r.last_ts) : t('puste') }), h('span', { class: 'opis', text: B.workLine ? B.workLine(r) : B.senseText(r) })),
          r.pages && r.life !== 'zakończone' ? B.playA(r, { class: 'spis-play', title: t('Zagraj: {0}', r.short), 'aria-label': t('Zagraj: {0}', r.short) }, icon('play', 12)) : null));
      }
    }
    if (!list.firstChild) list.append(h('p', { class: 'jk-empty', text: t('Nic nie pasuje.') }));
  };
  let odNowa = () => {};
  q.addEventListener('input', () => { st.q = q.value; c.save(); draw(); if (!q.value) odNowa(); }); // the form stays while he types: a list that changed its size under every letter would run away from the eye
  draw();
  const w = h('div', { class: 'jk-pad spis-w' }, q, list);
  box.append(w);
  if (c.phone) { w.dataset.forma = 'zwykly'; return; }
  /* every project in sight when it can be: as few columns as hold the list, and each row says as much as the room allows (the sentence about the project, the size of its sign) */
  odNowa = naKsztalt(box, c, (W, Hh) => {
    const kol = f => Math.max(1, Math.floor((W - 16) / SPIS_KOL[f])), ustaw = k => { w.style.columnCount = k; w.classList.toggle('waska', (W - 16) / k < 240); }, stoi = f => {
      for (let k = Math.min(Math.max(1, Math.ceil(W / 560)), kol(f)); k <= kol(f); k++) { ustaw(k); if (w.offsetHeight <= Hh + 1 && w.scrollWidth <= w.clientWidth + 1) return true; }
      return false;
    };
    pierwszaCala(w, Object.keys(SPIS_KOL), stoi);
    if (w.offsetHeight > Hh + 1) { const k = kol('ciasny'); w.dataset.forma = (W - 16) / k < 240 ? 'drobny' : 'ciasny'; ustaw(k); } // it scrolls anyway: where a row has the room, it says when, too
  });
}
const SPIS_KOL = { duzy: 300, opis: 250, zwykly: 236, ciasny: 186, drobny: 164 }; // the narrowest column each form reads in

/* which version of its project a game window plays (N5, 11 Dec); null is the project's main page. st.wersja holds what he picked:
   a commit, or 'glowna' for the main page. Nothing picked (22 Dec): the newest, the same one a plain „Zagraj” gives. That one is
   settled when the window turns to the project and stays for as long as this page lives, so a version that comes while he plays
   never takes the game out of his hands; „Zagraj”, or the next opening of Jaskinia, gives him the newer one. The state is left as
   it is, so a window that followed the selection elsewhere comes back to the version he was in, together with its project. */
const graDomyslnie = new Map(); // window id and project -> the commit settled on this page
const graWidziane = new Set(); // window id, project and commit he picked and saw here
const graKlucz = (id, r) => id + ' ' + r.name;
function wersjaOkna(id) {
  const w = L.wins[id], r = w && R[w.pin || store.sel], wybor = w && w.st && w.st.wersja;
  if (!r || wybor === 'glowna') return null;
  const k = graKlucz(id, r);
  // a version that left the list while he plays it (put away in the house) stays under his hand until the page closes
  if (wybor && (graWidziane.has(k + ' ' + wybor) || B.versionsOf(r).some(v => v.commit === wybor))) { graWidziane.add(k + ' ' + wybor); return wybor; }
  if (graDomyslnie.get(k) === undefined) graDomyslnie.set(k, (B.verDomyslna(r) || {}).commit || null);
  return graDomyslnie.get(k);
}
/* the version that really plays there: one whose address died since, or that left the list, gives way to the newest */
function wersjaGry(id, r) {
  const c = wersjaOkna(id), v = c ? B.versionsOf(r).find(x => x.commit === c) : null;
  return c && (!v || v.stan === 'martwa') ? B.verDomyslna(r) : v;
}
/* the header of a game window names the version that plays in it, and its menu gives the others: one click plays it here, „Druga
   obok” puts it in a second window beside, so two versions stand side by side. The game loses no room to it. A phone and a
   very narrow window have the same menu in the window's own menu. Only for a project the house knows versions of. */
function wersjeGry(id) {
  const w = L.wins[id], r = w && w.type === 'gra' ? R[w.pin || store.sel] : null, vs = B.versionsOf(r);
  return vs.length && r.pages && r.life !== 'zakończone' && gamesInWindow() && !B.tylkoWKarcie(r) ? { r, vs, gra: wersjaGry(id, r), umarla: vs.some(v => v.commit === wersjaOkna(id) && v.stan === 'martwa') } : null;
}
function wersjeMenu(id, anchor) {
  const g = wersjeGry(id);
  if (!g) return;
  const graja = g.vs.filter(B.verGra);
  const lista = obok => [...graja, null].map(v => ({
    label: v ? B.verLabel(v) : t('Strona główna projektu'), desc: v ? [B.verWhen(v), v === graja[0] ? t('najnowsza, ją gra „Zagraj”') : null].filter(Boolean).join(' · ') || null : t('to, co stoi pod publicznym adresem projektu'),
    checked: obok ? null : v === g.gra,
    act: () => B.HOOK.play(g.r, { wersja: v ? v.commit : null, ...(obok ? { beside: true } : { into: id }) }) })).concat(B.kopieGry(g.r).map(k => ({ label: t('Publiczna kopia: {0}', k.short), desc: t('osobna strona dla ludzi, zwykle starsza'), act: () => B.HOOK.play(k, obok ? { beside: true } : { into: id }) })));
  openMenu(anchor, [{ head: t('W tym oknie') }, ...lista(false), ...(phone ? [] : [{ sep: true }, { label: t('Druga obok…'), icon: 'splitRow', sub: b => openMenu(b, [{ head: t('Zagraj obok tej') }, ...lista(true)]) }])]);
}
function wersjaGuzik(id) {
  const g = phone ? null : wersjeGry(id);
  if (!g) return null;
  const jaka = g.gra ? [B.verWhen(g.gra), B.verLabel(g.gra)].filter(Boolean).join(' · ') : t('Strona główna projektu'), napis = g.umarla ? t('{0} (wybrana już nie odpowiada)', jaka) : jaka;
  return h('button', { class: 'jk-tb gra-wer' + (g.umarla ? ' danger' : ''), type: 'button', 'aria-haspopup': 'menu', title: t('Która wersja gra w tym oknie: {0}. Kliknij: inne wersje, także druga obok.', napis), onclick: e => wersjeMenu(id, e.currentTarget) },
    icon('layers', 13), h('span', { text: napis }), icon('chev', 12));
}
function renderGame(box, c) {
  const r = c.repo;
  if (!r) { box.append(noRepo()); return; }
  const playable = REPOS.filter(B.doGrania).sort((a, b) => (b.last_ts || 0) - (a.last_ts || 0));
  if (!r.pages || r.life === 'zakończone') {
    box.append(pad(h('p', { class: 'jk-empty', text: r.pages ? t('{0} jest zakończone; jego notatka prosi, żeby go nie pokazywać jako gry.', r.short) : t('{0} nie ma strony do grania.', r.short) }),
      h('p', { class: 'jk-sub', text: t('Te można uruchomić:') }),
      h('div', { class: 'jk-chips' }, playable.map(x => h('button', { class: 'jk-chip', type: 'button', onclick: () => c.pickProject(x.name) }, sigil(x, 18), x.short)))));
    return;
  }
  const want = wersjaOkna(c.id), ver = wersjaGry(c.id, r);
  if (gamesInWindow() && !B.tylkoWKarcie(r)) {
    // a downloaded file or Jozz's own server may frame the game; if a site refuses frames, the link in the bar still works.
    // The game is an instrument (52-przyrzady.js): nothing in Jaskinia restarts it, and if it lives in this house (/gosc/<kod>)
    // it gets the full guest window contract (hi v:2, look, remember/restore, export_file) just like Przyrząd.
    const url = ver ? ver.adres : adresZywejGry(r), title = ver ? `${r.short} · ${B.verLabel(ver)}` : r.short;
    const gosc = typeof guestForUrl === 'function' ? guestForUrl(url, title, r.name) : null;
    let x = wrocDoGry(c, box, url); // he was here a moment ago: the same page, as he left it
    if (!x) {
      const frame = liveFrame(url, `${title}: gra`, gosc), e = attachLive(c, frame, url, title, gosc);
      if (ver) frame.dataset.wersja = ver.commit;
      e.graRepo = (ver || null) === (B.verDomyslna(r) || null) ? r.name : null; // what it says of itself goes on its tile (graUczy)
      // the hand over the game gives it the keyboard, its first click and the wheel reach it (50-shell.js, ramkaZTarcza)
      x = { e, el: h('div', { class: 'jk-game' }, typeof ramkaZTarcza === 'function' ? ramkaZTarcza(frame, r) : frame, liveBar(c, e)) };
      box.append(x.el);
    }
    // the window turns to another project or another version: this game waits aside (52-przyrzady.js, odlozGre), so a hand going
    // to and fro between two versions finds each as it left it
    c.onDispose(() => { const w = L.wins[c.id]; if (w && w.type === 'gra' && ((w.pin || store.sel) !== r.name || wersjaOkna(c.id) !== want)) odlozGre(x.e, x.el); });
    return;
  }
  const ch = (B.CH?.moved || []).find(m => m.repo === r.name);
  const fresh = r.branches.filter(b => !b.roles.includes('domyślna')).sort((a, b) => b.ts - a.ts).slice(0, 4);
  /* v6.4: the card speaks about the game (what it is, how to play it); the workshop's process (commits, branches, the
     repo's own state note) is folded below, on call: one click away, never the first thing he reads */
  const own = B.sense?.['repo:' + r.name], fixed = own?.status === 'fix' && !!own.text;
  const proc = [
    ch ? h('p', { class: 'jl-ch' }, h('b', { text: t('Od poprzedniego zrzutu: ') }), [ch.commits ? '+' + tn(ch.commits, 'commit', 'commity', 'commitów') : null, ch.n_new_branches ? '+' + tn(ch.n_new_branches, 'gałąź', 'gałęzie', 'gałęzi') : null].filter(Boolean).join(', ') || t('przesunięte gałęzie')) : null,
    r.state?.status ? h('div', { class: 'jl-st' }, h('span', { class: 'k', text: t('Stan według repo') }), h('blockquote', { text: r.state.status })) : null,
    fresh.length ? h('div', { class: 'jl-br' }, h('span', { class: 'k', text: t('Ostatnio ruszane gałęzie') }),
      h('ul', null, fresh.map(b => h('li', null, h('code', { text: b.n }), h('span', { text: ' · ' + ago(b.ts) + (b.s ? ' · ' + b.s : '') }))))) : null,
  ].filter(Boolean);
  box.append(h('div', { class: 'jk-pad jk-launch' },
    h('div', { class: 'jl-top' }, sigil(r, 96), h('div', null,
      h('h2', { text: r.short }), h('p', { class: 'jl-sense' + (fixed ? '' : ' hyp'), title: fixed ? t('Twoje zdanie o tym świecie') : t('Zdanie zaproponował Claude. Ty decydujesz.'), text: B.workLine ? B.workLine(r) : B.senseText(r) }),
      h('div', { class: 'jl-acts' }, B.playA(r, { class: 'btn hot jl-play' }, B.playIcon(), t('Zagraj')), h('span', { class: 'jl-url', text: B.adresGry(r).replace('https://', '') })),
      B.versionsRow(r))),
    h('p', { class: 'jl-note', text: B.tylkoWKarcie(r) ? t('Ta gra działa tylko w osobnej karcie. {0}', r.wejscie?.dlaczego || '') : B.HOSTED ? t('Gra otworzy się w nowej karcie, bo tak jest ustawione (Ustawienia → Zachowanie → Gry). Może też grać w tym oknie.') : t('Gra otworzy się w nowej karcie: w claude.ai strona nie może pokazać innej strony w oknie. W Jaskini pobranej jako plik albo postawionej na własnym serwerze zagrasz w tym oknie.') }),
    r.wejscie ? h('p', { class: 'jl-note', text: t('Adres sprawdzony {0}: {1}.', r.wejscie.kiedy || '?', r.wejscie.sprawdzil || '?') }) : null,
    h('details', { class: 'jl-proc' },
      h('summary', null, h('span', { text: t('Z warsztatu agentów') }), h('span', { class: 'jl-proc-s' }, B.lifeBadge(r.life), ' · ', t('ostatni commit'), ' ', ago(r.last_ts))),
      ...proc)));
}

/* the game of a project may live in the house: then the newest the list knows, for the list comes after every act and the data of projects a moment later */
const adresZywejGry = r => { const g = r.gra && typeof guestNow === 'function' ? guestNow(r.gra.id) : null; return g && g.url || r.pages; };
function renderState(box, c) {
  const r = c.repo;
  if (!r) { box.append(noRepo()); return; }
  const fs = r.findings || [];
  box.append(pad(
    h('section', { class: 'panel' }, h('h2', { text: t('Stan według repo') }),
      r.state ? B.stateNote(r) : h('p', { class: 'hint', text: r.projekt ? t('Ten projekt nie ma jeszcze repozytorium: zaczął się w Jaskini.') : r.empty ? t('Repo nie ma commitów.') : t('Repo nie ma notatki stanu (STATE, CURRENT, PROJECT_STATE…).') })),
    h('section', { class: 'panel' }, h('h2', { text: t('Ustalenia') }),
      fs.length ? B.dlaAgentow(t('Uwagi robocze dla agentów: {0}', fs.length), h('ul', { class: 'finds compact' }, fs.map(f => B.findingItem(f, false)))) : h('p', { class: 'faint', text: t('Reguły nie znalazły tu nic do zgłoszenia.') })),
    B.prPanel(r)));
}

/* notes: the window shows one note; the text lives in the store, outside undo, and other windows with the same note follow live */
// the owner's notes ride to the house with his state; a guest's stay in this browser (the door answers after the first draw)
const notesHint = () => miejsceJa ? t('Twoje notatki. Zapisują się same i są na wszystkich Twoich urządzeniach. Nikt inny ich nie widzi. Cofanie układu (Ctrl+Z) ich nie rusza.') : t('Twoje notatki. Zapisują się same, w tej przeglądarce. Cofanie układu (Ctrl+Z) ich nie rusza.');
function renderNotes(box, c) {
  if (!c.win.st.note) { c.win.st.note = noteNew(); c.save(); } // a notes window always has somewhere to write
  const id = c.win.st.note;
  const ta = h('textarea', { class: 'jk-notes', placeholder: notesHint(), 'aria-label': t('Notatki'), spellcheck: 'true' });
  ta.value = noteText(id);
  const gone = store.notes[id]?.gone;
  /* only what Jozz typed here is written back: a textarea showing an older text (another tab changed the note, v6.1)
     never writes that older text over the newer one on blur or when the window is redrawn */
  let tm = 0, typed = false;
  const flush = () => { clearTimeout(tm); if (!typed) return; typed = false; noteSet(id, ta.value); box.closest('.win')?.querySelector('.note-pick span')?.replaceChildren(noteTitle(ta.value) || t('pusta notatka')); document.dispatchEvent(new CustomEvent('jk:note', { detail: { id, from: ta } })); };
  ta.addEventListener('input', () => { typed = true; clearTimeout(tm); tm = setTimeout(flush, 250); });
  ta.addEventListener('blur', flush);
  const onNote = e => { if (e.detail.id === id && e.detail.from !== ta && document.activeElement !== ta) ta.value = noteText(id); };
  document.addEventListener('jk:note', onNote);
  c.onDispose(() => { document.removeEventListener('jk:note', onNote); flush(); });
  box.append(h('div', { class: 'jk-pad jk-notes-w' }, gone && !noteText(id) ? h('p', { class: 'jk-sub warn', text: t('Tekstu tej notatki tu nie ma: został usunięty na zawsze albo nie przyszedł z importem. Okno zaczyna od pustej kartki.') }) : null, ta));
}
function notesCtx(c) {
  const id = c.win.st.note, title = noteTitle(noteText(id)) || t('pusta notatka');
  return [h('button', { class: 'jk-tb note-pick', type: 'button', title: t('Która notatka jest w tym oknie'), onclick: e => notesMenu(e.currentTarget, c) }, icon('note', 13), h('span', { text: title }), icon('chev', 12))];
}
function notesMenu(anchor, c) {
  const cur = c.win.st.note, used = notesReferenced(), czytaja = ((store.notes[cur] || {}).okna || []).map(id => (TYPES['g-' + id] || {}).name || t('narzędzie, którego nie ma już w domu'));
  const all = Object.entries(store.notes).filter(([, n]) => n.text.trim() || false).sort((a, b) => (b[1].upd || 0) - (a[1].upd || 0));
  openMenu(anchor, [
    { head: t('Notatka w tym oknie') },
    czytaja.length ? { note: t('Czyta ją też narzędzie: {0}. Zabierzesz ją w menu jego okna.', czytaja.join(', ')) } : null,
    ...all.slice(0, 14).map(([id, n]) => ({ label: noteTitle(n.text) || t('bez tytułu'), log: t('notatka'), desc: (used.has(id) ? '' : t('bez okna · ')) + dshort(new Date(n.upd || 0)), checked: id === cur,
      act: () => { if (id !== cur) c.commit(t('inna notatka w oknie'), () => { c.win.st.note = id; }); } })),
    { sep: true },
    { label: t('Nowa, pusta notatka'), icon: 'plus', act: () => c.commit(t('nowa notatka'), () => { c.win.st.note = noteNew(); }) },
    { label: t('Odłóż tę notatkę do kosza'), desc: t('okno dostanie pustą kartkę; tekst czeka w koszu'), icon: 'trash', disabled: !noteText(cur).trim(),
      act: () => { c.commit(t('notatka do kosza'), () => { c.win.st.note = noteNew(); }); jtoast(t('Notatka jest w koszu (Ustawienia → Kosz).'), { label: t('Cofnij'), act: () => undo() }); } },
  ]);
}

function renderRaw(box, c) {
  const r = c.repo;
  if (!r) { box.append(noRepo()); return; }
  const txt = JSON.stringify(B.rawRecord(r), null, 1);
  box.append(pad(h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', onclick: () => B.copyText(txt, t('Rekord skopiowany')) }, icon('copy', 14), t('Kopiuj rekord')),
    h('span', { class: 'faint', text: `${r.name} · ${t('dane z')} ${when(SNAP)}` })), h('pre', { class: 'raw', text: txt })));
}

/* stats windows share one period and one family filter per workspace */
function statsCtx(c) {
  const f = statFilter(c.L), ranged = !!(TYPES[c.win.type] || {}).ranged;
  const seg = ranged ? h('div', { class: 'jk-seg', role: 'group', 'aria-label': t('Okres') },
    RANGES.map(([k, tx, short]) => h('button', { type: 'button', class: f.range === k ? 'on' : '', 'aria-pressed': String(f.range === k), text: t(short || tx), title: short ? t(tx) : null, onclick: () => c.setStats({ range: k }) }))) : null;
  const fam = h('button', { class: 'jk-tb fam' + (f.fams.length ? ' on' : ''), type: 'button', 'aria-label': (ranged ? t(rangeLabel(f.range)) + ', ' : '') + famLabel(f.fams), title: ranged ? t('Okres i rodziny: wspólne dla wszystkich okien statystyk w tym układzie') : t('Rodziny: wspólne dla wszystkich okien statystyk w tym układzie'),
    onclick: e => openStatsMenu(e.currentTarget, c, ranged) }, ranged ? h('span', { class: 'rl', text: t(rangeLabel(f.range)) }) : icon('filtr', 13), ranged ? h('span', { class: 'sep', 'aria-hidden': 'true', text: '·' }) : null, h('span', { class: 'fl', text: famLabel(f.fams) }), icon('chev', 12));
  return [seg, fam].filter(Boolean);
}
function openStatsMenu(anchor, c, ranged) {
  const f = statFilter(c.L);
  openMenu(anchor, [
    ...(ranged ? [{ head: t('Okres') }, ...RANGES.map(([k, tx]) => ({ label: t(tx), checked: f.range === k, act: () => c.setStats({ range: k }) })), { sep: true }] : []),
    { head: t('Rodziny') },
    { label: t('Wszystkie rodziny'), checked: !f.fams.length, act: () => c.setStats({ fams: [] }) },
    ...D.families.map(fm => ({ label: fm.name, checked: f.fams.includes(fm.id),
      act: () => c.setStats({ fams: f.fams.includes(fm.id) ? f.fams.filter(x => x !== fm.id) : [...f.fams, fm.id] }) })),
  ]);
}
/* low and wide: the five numbers as a list on the left and the chart beside them, all in the first look (jaskinia.css, .st.lezy) */
const lezyOkno = c => !c.phone && c.size.h < 330 && c.size.w >= 600;
function renderStatsAll(box, c) {
  const m = statModel(statFilter(c.L)), W = c.size.w, lezy = lezyOkno(c), dwie = W >= 1100 && !lezy;
  const glowny = h('section', { class: 'st-pl main glowny' }, stHead(t('Commity dzień po dniu'), `${chartSpanNote(m)} · ${famLabel(m.fams)}`));
  const godziny = h('section', { class: 'st-pl side' }, stHead(t('Kiedy powstają commity'), t('od początku')), statHours(m));
  const grid = h('div', { class: 'st-grid' },
    h('div', { class: 'st-pl wide' }, statKpis(m)),
    glowny, godziny,
    h('section', { class: 'st-pl main' }, stHead(t('Projekty w okresie'), t('{0} dni · kliknij, żeby zaznaczyć', m.N)), statRanking(m, c.select, c.selName())),
    h('section', { class: 'st-pl side' }, stHead(t('Rodzaje gałęzi'), t('po przedrostku nazwy')), statKinds(m)),
    h('section', { class: 'st-pl main' }, stHead(t('Rok w commitach'), t('ostatnie 53 tygodnie')), statYear(m, dwie ? (W - 34) * 0.667 - 34 : W - 52)),
    h('section', { class: 'st-pl side' }, stHead(t('Ciekawostki'), t('liczone z danych')), statFacts(m)));
  box.append(h('div', { class: 'jk-pad st' + (lezy ? ' lezy' : '') }, grid, h('p', { class: 'st-foot', text: t('Commity to praca Twoja i agentów razem: agenci podpisują się Twoim kontem, więc dziś nie da się ich rozdzielić. Ślad agenta dają tylko gałęzie codex/.') })));
  // the chart is as wide as its tile and as tall as the shape lets it: beside the hours it takes their height (a hole stood under it), in a low window all that is left of the first look
  const s0 = getComputedStyle(glowny), szer = glowny.clientWidth - parseFloat(s0.paddingLeft) - parseFloat(s0.paddingRight), nad = glowny.firstChild.offsetHeight + parseFloat(s0.paddingTop) + parseFloat(s0.paddingBottom) + (parseFloat(s0.rowGap) || 0) + 2; // the tile itself is already as tall as its neighbour, so its head is measured, not it
  const wys = lezy ? c.size.h - 18 - nad : dwie ? godziny.offsetHeight - nad : clamp(c.size.h * 0.34, 150, 300);
  glowny.append(statTytul(glowny, statChart(m, szer > 60 ? szer : W - 46, wys > 90 ? wys : 260, c.select)));
}
function renderChart(box, c) {
  const m = statModel(statFilter(c.L)), lezy = lezyOkno(c);
  const kp = statKpis(m), chartBox = h('div', { class: 'st-chartbox' });
  const sec = h('section', { class: 'st-pl flat' }, stHead(t('Commity dzień po dniu'), `${chartSpanNote(m)} · ${famLabel(m.fams)}`), chartBox);
  box.append(h('div', { class: 'jk-pad st' + (lezy ? ' lezy sam' : '') }, kp, sec));
  return () => { // the chart takes whatever height the numbers above it leave
    const body = box.closest('.wbody');
    if (!body) return;
    const top = (chartBox.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) / c.z;
    chartBox.append(statTytul(sec, statChart(m, chartBox.clientWidth, clamp(c.size.h - top - (lezy ? 18 : 26), lezy ? 90 : 150, 1400), c.select)));
  };
}
function renderRanking(box, c) {
  const m = statModel(statFilter(c.L));
  box.append(h('div', { class: 'jk-pad st' }, h('section', { class: 'st-pl flat' }, stHead(t('Projekty w okresie'), t('{0} dni · {1} · kliknij, żeby zaznaczyć', m.N, famLabel(m.fams))), statRanking(m, c.select, c.selName()))));
}
function renderYear(box, c) {
  const m = statModel(statFilter(c.L));
  box.append(h('div', { class: 'jk-pad st' }, h('section', { class: 'st-pl flat' }, stHead(t('Rok w commitach'), `${t('ostatnie 53 tygodnie')} · ${famLabel(m.fams)}`), statYear(m, c.size.w - 58)),
    h('section', { class: 'st-pl flat' }, stHead(t('Ciekawostki'), t('liczone z danych')), statFacts(m))));
}
function renderWhen(box, c) {
  const m = statModel(statFilter(c.L));
  box.append(h('div', { class: 'jk-pad st' }, h('section', { class: 'st-pl flat' }, stHead(t('Kiedy powstają commity'), famLabel(m.fams)), statHours(m)),
    h('section', { class: 'st-pl flat' }, stHead(t('Rodzaje gałęzi'), t('po przedrostku nazwy')), statKinds(m))));
}

/* „Do zagrania” fills whatever shape the window has (Jozz, 24 Dec: „przy takim scisnięciu jak teraz, do zagrania powinno być przystosowane, czesto tak bym uzywał, przecież jest tutaj dosyć
   miejsca na obrazek, na nazwę, na logo”). Of all the column counts the one that shows the most of the pictures with every game in sight wins, and each tile chooses its form for itself: the
   words beside the picture („obok”), under it („pod”) or on it („na”). The newest games take the cells that would stand empty. Only where the tiles would be too small for a hand does the
   window scroll, and then a part of the next row says that there is more. Returns what it chose (proby/reka/ksztalty-okien.cjs) */
const KADR = 16 / 9, KAFEL_W = 128, KAFEL_H = 62;
function formaKafla(w, hh) { // [form, how much of the tile works: the picture not cut away, the words up to what a sentence needs]
  const r = w / hh, slowa = a => 0.35 * Math.min(a, 16000) / (w * hh), pw = Math.min(hh * KADR, w * 0.56, w - 165); // beside the picture a name needs 165 px: „Aeronautics” with its sign
  const obok = r >= 2.35 && pw >= 90 ? pw / w * Math.min(pw / hh / KADR, 1) + slowa((w - pw) * hh) : 0, na = Math.min(r / KADR, KADR / r) - 0.5 * Math.min(0.5, 30 / hh);
  if (obok > na) return ['obok', obok, pw];
  const pod = hh - w / KADR;
  if (w >= 200 && pod >= 66) return ['pod', 1 - pod / hh + slowa(pod * w)];
  return ['na', na];
}
function ulozKafle(el, W, Hh, g = 8) {
  const kafle = [...el.children], n = kafle.length;
  let naj = null;
  const proba = (k, rz, hh) => {
    const w = (W - g * (k - 1)) / k, wolne = Math.min(k * rz - n, n), szer = w * 2 + g; // the empty cells go to the first tiles, two cells each
    if (w < Math.min(KAFEL_W, W) || hh < KAFEL_H || wolne && k < 2) return;
    const ocena = (wolne * 2 * formaKafla(szer, hh)[1] + (n - wolne) * formaKafla(w, hh)[1]) / (k * rz);
    if (!naj || ocena > naj.ocena) naj = { k, rz, w, hh, wolne, ocena };
  };
  for (let k = 1; k <= n; k++) { const rz = Math.ceil(n / k); proba(k, rz, (Hh - g * (rz - 1)) / rz); }
  const caly = !!naj;
  if (!naj) { // no room for all: as many whole rows as go in, and the beginning of the next one
    const k = Math.max(1, Math.floor((W + g) / (150 + g))), w = (W - g * (k - 1)) / k, rz = Math.ceil(n / k), h0 = w >= 230 ? 76 : clamp(w / KADR, KAFEL_H, 120), ile = Math.max(1, Math.floor((Hh + g) / (h0 + g)));
    naj = { k, rz, w, hh: Math.max(KAFEL_H, (Hh - g * ile) / (ile + 0.35)), wolne: k > 1 ? k * rz - n : 0 };
  }
  el.classList.add('ulozone'); el.classList.toggle('przewija', !caly);
  el.style.gridTemplateColumns = `repeat(${naj.k}, minmax(0, 1fr))`; el.style.gridAutoRows = naj.hh + 'px';
  kafle.forEach((x, i) => {
    const dwa = i < naj.wolne, w = dwa ? naj.w * 2 + g : naj.w, [f, , pw] = formaKafla(w, naj.hh), slowa = f === 'pod' ? naj.hh - w / KADR - 14 : f === 'obok' ? naj.hh - 12 : naj.hh * 0.42;
    x.dataset.forma = f; x.style.gridColumn = dwa ? 'span 2' : ''; x.style.setProperty('--kadr-w', (pw || 0).toFixed(1) + 'px');
    const imie = f === 'na' ? 24 : x.querySelector('.pt-ver') ? 48 : 21, linie = Math.floor((slowa - imie) / 16.6); // the lines of the sentence that go in whole, under the name and over the newest version, when it has one
    x.style.setProperty('--linie', Math.max(1, Math.min(linie, 9))); x.classList.toggle('maly', f === 'na' && w < 156); x.classList.toggle('bez-zdania', linie < (f === 'na' ? 2 : 1) || (f === 'na' && w < 260));
  });
  return naj;
}

/* the parcel map: zooming in magnifies it (the window scrolls), zooming out gives each parcel more room */
function renderMap(box, c) {
  const z = c.z, k = Math.max(1, z);
  // the legend first, and the map takes the room it leaves: at 1366 the legend runs onto two lines, and a map sized for
  // one pushed the second under the window's edge, where a fill window at 100% does not scroll (a blind hand, 16 Dec:
  // „100%” came back 24 px off the start). A window not on the screen measures nothing: then one line, as before.
  const wrap = h('div', { class: 'jk-pad jk-map' + (z > 1 ? ' big' : '') }, lifeLegend());
  box.append(wrap);
  const pod = Math.ceil(wrap.getBoundingClientRect().height / (z || 1)) + 8; // its padding, the legend and the gap
  const W = Math.floor(c.size.w * k - 20), Hh = Math.floor(c.size.h * k - (pod > 38 ? pod : 52));
  const { svg } = B.parcelMap(Math.max(240, W), Math.max(140, Hh));
  /* the map always has its size in pixels, so the window's zoom grows it at once, under the hand (R14 on the map, his
     words 16 Nov: „level of detail działa jakoś nie płynnnie, bardzo skokowo”): with width 100% a map drawn at 100% did
     not grow while the wheel turned and jumped to the new size only when the wheel stopped (measured: 12 jumps in 40
     notches in, 23 out, frames up to 367 ms). Magnified, the window scrolls. */
  Object.assign(svg.style, { width: Math.max(240, W) + 'px', height: Math.max(140, Hh) + 'px', maxWidth: 'none' });
  wrap.prepend(svg);
  /* The names are set by measuring them (getComputedTextLength). A map drawn on a hidden tab (start on #start, then
     „Przegląd”) measures every name as 0 px, so all of them stay at full size: horizontal ones run under the next plot
     („Box3D Na”, „PROJECT ANVI”), vertical ones pile up („Cognitive Ecology” over „Gloopipelago”; blind hand 15 Dec).
     Showing the tab does not draw the window again (same key), so the map sets its names again itself once it is seen. */
  // the names are set for the window's zoom: up close a plot too small for its name at 100% gets it (app.js,
  // fitParcelLabels), set again when a zoom ends (50-shell.js, setZoom: „jk-zoom”), as the map is not drawn anew from 100% up
  const zNow = () => (typeof zEff === 'function' ? zEff(c.win) : 1);
  const fit = () => { if (svg.isConnected && svg.getClientRects().length) B.fitParcelLabels(svg, zNow()); };
  // after a zoom only the names without room at 100% are set again, once a frame at most (a full pass is a long frame)
  let poZoomie = 0;
  const poZoom = () => { if (poZoomie) return; poZoomie = requestAnimationFrame(() => { poZoomie = 0; if (svg.isConnected && svg.getClientRects().length) B.fitParcelLabels(svg, zNow(), true); }); };
  box.addEventListener('jk-zoom', poZoom);
  c.onDispose?.(() => { box.removeEventListener('jk-zoom', poZoom); cancelAnimationFrame(poZoomie); });
  return () => {
    fit(); mapaPlyn(svg, c.id); document.fonts?.ready?.then(fit); // what changed its place goes there (54f-mapa-pod-reka.js)
    if (typeof ResizeObserver !== 'function') return;
    let seen = svg.getClientRects().length > 0;
    const ro = new ResizeObserver(() => {
      if (!svg.isConnected) { ro.disconnect(); return; } // the window drew something else: let go
      const now = svg.getClientRects().length > 0;
      if (now && !seen) fit();
      seen = now;
    });
    ro.observe(svg);
  };
}

/* games no finger can play: opened one by one on a phone's screen, 25 Dec. Voxel says it itself, Combat Lab only listens to W A S D. The list is for games that say nothing to Jaskinia */
const CHCE_KLAWIATURY = new Set(['voxel-aeronautics-workshop', 'Combat-Lab']);
/* <czym-sie-gra> (worker/sterowanie.test.mjs runs this part) */
/* What it is played with, a game says itself when it greets: umie: ['klawisze'] without 'dotyk' wants a keyboard. One built on 'jaskinia/sterowanie' asks for his keys, and that module draws a stick and
   buttons under his thumbs. „wejscie” tells nothing here: JV takes keys from the window beside it and is driven with a thumb. The tile stands on the shelf before the game is opened, so the answer lies
   with his settings (store.ust, ustWpisz): one short entry a game, written only when it changes; learned on the computer, it is there on the phone. Only the version the tile opens speaks for it (graRepo) */
const czymGra = e => { const u = arr(e.hello && e.hello.umie); return e.sterowanie || u.includes('dotyk') ? 'dotyk' : u.includes('klawisze') ? 'klawiatura' : null; };
function graUczy(e) { clearTimeout(e.czymT); if (e.graRepo) e.czymT = setTimeout(() => { if (LIVE.get(e.id) === e && ustWpisz({ ['czymGra.' + e.graRepo]: czymGra(e) })) czymGraRysuj(); }, 3000); } // the greeting and the question about the keys come in any order
const graChceKlaw = n => { const w = obj(obj(store && store.ust)['czymGra.' + n]).w; return w ? w === 'klawiatura' : CHCE_KLAWIATURY.has(n); };
let czymGraStoi = '[]';
function czymGraRysuj() { const j = JSON.stringify(Object.entries(obj(store && store.ust)).filter(([k]) => k.startsWith('czymGra.')).map(([k, x]) => [k, x.w])); if (j === czymGraStoi) return; czymGraStoi = j; for (const id of allIds()) if (L.wins[id].type === 'zagraj') przerysujOkno(id); }
/* </czym-sie-gra> */
ICONS.klawiatura = 'M1.5 4.5h13v7h-13z M4 7h.01 M6.5 7h.01 M9 7h.01 M11.5 7h.01 M5 9.3h6';
const TYPES = {
  wybor: { name: 'Pusty', glyph: 't_wybor', desc: 'Wybierz, co ma tu być.', sized: true, render: (box, c) => box.append(...[lostNote(c), chooser(c)].filter(Boolean)) }, // append(null) wrote „null” under the bar (old v6.4.1 too; blind hand 8 Dec)
  mapa: { group: 'all', name: 'Mapa działek', glyph: 't_mapa', sized: true, fill: true, zoomKey: true, wheelZoom: true,
    desc: 'Każde repo to działka w swojej rodzinie. Kolor: jak żywy był projekt w chwili danych. Działkę i nazwę rodziny przekładasz ręką na inne miejsce.', render: renderMap, ctx: c => [mapaPrzycisk(c)] },
  sciana: { group: 'all', name: 'Ściana projektów', glyph: 't_sciana', fill: true, noZoom: true,
    desc: 'Twoja ściana: karty projektów, ramki i notatki. Układasz je ręką; przybliżenie pokazuje więcej.', render: renderWall, ctx: wallCtx },
  kataster: { group: 'all', name: 'Kataster', glyph: 't_kataster',
    desc: 'Wszystkie repo w wierszach: szukaj, filtruj, sortuj, rozwijaj szczegóły i gałęzie.',
    render(box, c) {
      const st = c.win.st;
      st.kat = Object.assign({ q: '', life: 'all', prob: 'all', sort: 'fam' }, st.kat || {});
      const open = new Set(Array.isArray(st.open) ? st.open : []);
      const sec = B.katasterSection({ st: st.kat, open, save: () => c.save(), onOpen: set => { st.open = [...set]; c.save(); } });
      sec.addEventListener('click', e => { const head = e.target.closest('.khead'); if (head) c.select(head.closest('.krow').dataset.repo); });
      /* T: the Kataster's filters in a panel on the left, the list beside them (his 15 Dec 23:28: „w blenderze przycisk "n"
         otwiera prawe okno (…) a przycisk "t" lewy panel, w róznych oknach mogą byc to ruzne panele”; N here is the
         project card). Closed by default; T, the window's menu or its edge open it; closed, the filters stand on top. */
      const tIn = h('div', { class: 'wpn-in' }), tBox = h('aside', { class: 'wpn-l', 'aria-label': t('Panel T: filtry katastru') }, tIn);
      const wrap = h('div', { class: 'kat-wrap' }, tBox, sec);
      box.append(wrap);
      if (typeof panelOkna !== 'function') return;
      const cT = { get win() { const w = c.win, pp = ((w.st ||= {}).panele ||= {}); if (!pp.l) pp.l = { w: 280, zw: true }; return w; }, save: () => c.save(), onDispose: f => c.onDispose(f) };
      const panelT = panelOkna(cT, { root: wrap, panel: tBox, strona: 'l', klucz: 'l', nazwa: t('Filtry'), min: 220, max: 420, dom: 280, klawisz: 't' });
      const tools = sec.querySelector('.ktools'), chips = sec.querySelector('.kcounts');
      c.panelT?.(panelT); // the window's menu offers it too (50-shell.js)
      const domy = [chips, tools].filter(Boolean).map(el => [el, el.parentNode, el.nextSibling]);
      // moved as nodes, so the search keeps what is typed; the keyboard goes back where it was (second line Muse, 16 Dec:
      // the move lost the search field's focus; only the tools were checked, the counts alone never moved)
      const przenies = () => {
        const otw = !tBox.classList.contains('zw'), pierwszy = domy[0]?.[0];
        wrap.classList.toggle('t-otwarty', otw);
        if (!pierwszy) return;
        const ae = document.activeElement, wrocic = ae && domy.some(d => d[0].contains(ae)) ? ae : null;
        if (otw && pierwszy.parentNode !== tIn) tIn.append(...domy.map(d => d[0])); // the panel's bar says „Filtry”
        else if (!otw && pierwszy.parentNode === tIn) { for (const [el, par, nx] of domy) par.insertBefore(el, nx && nx.parentNode === par ? nx : null); }
        if (wrocic && document.activeElement !== wrocic) wrocic.focus({ preventScroll: true });
      };
      const moT = new MutationObserver(przenies);
      moT.observe(tBox, { attributes: true, attributeFilter: ['class'] });
      c.onDispose(() => moT.disconnect());
      przenies();
      // the panel stands still while the list scrolls: as tall as the window's visible part, under its zoom
      requestAnimationFrame(() => {
        const body = wrap.closest('.wbody'), zoomer = wrap.closest('.wz');
        if (!body || typeof ResizeObserver !== 'function') return;
        const wys = () => wrap.style.setProperty('--kat-h', Math.round(body.clientHeight / (parseFloat(zoomer?.style.zoom) || 1)) + 'px');
        const ro = new ResizeObserver(wys); ro.observe(body); wys();
        // the window's own zoom changes the panel's height too, without changing the window's size (second line Muse, 16 Dec)
        const moZ = zoomer ? new MutationObserver(wys) : null;
        moZ?.observe(zoomer, { attributes: true, attributeFilter: ['style'] });
        c.onDispose(() => { ro.disconnect(); moZ?.disconnect(); });
      });
    } },
  spis: { group: 'all', name: 'Spis projektów', glyph: 't_spis', desc: 'Krótka lista według rodzin, z wyszukiwarką. Klik zaznacza projekt.', render: renderSpis },
  zagraj: { group: 'all', name: 'Do zagrania', glyph: 't_zagraj', desc: 'Projekty ze stroną do grania, najświeższe pierwsze.',
    render(box, c) { const sec = B.playStrip(); if (sec && UST_TEL) for (const k of sec.querySelectorAll('.play-tile')) if (graChceKlaw(k.dataset.repo)) { k.classList.add('chce-klaw'); k.querySelector('.pt-name').after(h('span', { class: 'pt-klaw' }, icon('klawiatura', 14), t('na komputer: chce klawiatury'))); } box.append(sec || pad(h('p', { class: 'jk-empty', text: t('Żaden projekt nie ma strony do grania.') }))); if (sec && !c.phone) naKsztalt(box, c, (W, Hh) => ulozKafle(sec.querySelector('.plays'), W - 16, Hh - 16)); } },
  ustalenia: { group: 'all', name: 'Ustalenia', glyph: 't_ustalenia', desc: 'Co reguły znalazły w repo, od poważnych do drobnych.',
    render(box, c) { const st = c.win.st; st.feed = Object.assign({ feedOpen: false, feedAll: false }, st.feed || {}); box.append(B.findingsFeed({ st: st.feed, save: () => c.save() })); } },
  zmiany: { group: 'all', name: 'Od poprzedniego zrzutu', glyph: 't_zmiany', desc: 'Co się ruszyło między dwoma ostatnimi zrzutami.',
    render(box) { box.append(pad(B.changesStrip() || h('p', { class: 'jk-empty', text: t('Nie ma poprzedniego zrzutu do porównania.') }))); } },
  karta: { group: 'one', follows: true, name: 'Karta projektu', glyph: 't_karta', desc: 'Wszystko o jednym projekcie: po co jest, liczby, stan, wejścia, gałęzie, PR.',
    render(box, c) { box.append(c.repo ? B.repoView(c.repo) : noRepo()); } },
  gra: { group: 'one', follows: true, live: true, liveKey: (st, id) => [gamesInWindow(), wersjaOkna(id)], name: 'Gra', glyph: 't_gra', fill: true, noZoom: true, desc: 'Zagraj w zaznaczony projekt.', render: renderGame,
    menu: id => wersjeGry(id) ? [{ sep: true }, { label: t('Wersja w tym oknie…'), icon: 'layers', sub: b => wersjeMenu(id, b) }] : [] },
  galezie: { group: 'one', follows: true, sized: true, name: 'Gałęzie', glyph: 't_galezie', desc: 'Las gałęzi zaznaczonego projektu albo ich tabela.',
    render(box, c) {
      const r = c.repo;
      if (!r) { box.append(noRepo()); return; }
      box.append(pad(r.branches.length ? B.forestPanel(r, Math.floor(c.size.w - 30)) : h('p', { class: 'jk-empty', text: t('To repo nie ma gałęzi.') })));
    } },
  rytm: { group: 'one', follows: true, name: 'Rytm i zegar', glyph: 't_rytm', desc: 'Commity dzień po dniu i godziny pracy zaznaczonego projektu.',
    render(box, c) { const r = c.repo; box.append(r ? pad(B.rhythmPanel(r), r.commits ? B.clockPanel(r) : null) : noRepo()); } },
  stan: { group: 'one', follows: true, name: 'Stan według repo', glyph: 't_stan', desc: 'Notatka stanu z samego repo, ustalenia i otwarte pull requesty.', render: renderState },
  dane: { group: 'one', follows: true, name: 'Surowe dane', glyph: 't_dane', desc: 'Rekord zaznaczonego projektu w JSON, do skopiowania.', render: renderRaw },
  statystyki: { group: 'stat', stats: true, ranged: true, sized: true, name: 'Statystyki: wszystko', glyph: 't_statystyki', desc: 'Liczby okresu, wykres, ranking, godziny, rok i ciekawostki naraz.', render: renderStatsAll, ctx: statsCtx },
  wykres: { group: 'stat', stats: true, ranged: true, sized: true, name: 'Commity dzień po dniu', glyph: 't_wykres', desc: 'Liczby okresu i wykres dzienny z rekordem i typowym dniem.', render: renderChart, ctx: statsCtx },
  ranking: { group: 'stat', stats: true, ranged: true, name: 'Projekty w okresie', glyph: 't_ranking', desc: 'Ile commitów dostał każdy projekt i jak to się zmieniło.', render: renderRanking, ctx: statsCtx },
  rok: { group: 'stat', stats: true, sized: true, name: 'Rok w commitach', glyph: 't_rok', desc: 'Kalendarz ostatnich 53 tygodni i ciekawostki.', render: renderYear, ctx: statsCtx },
  zegar: { group: 'stat', stats: true, name: 'Kiedy i jak', glyph: 't_zegar', desc: 'Godziny, dni tygodnia i rodzaje gałęzi.', render: renderWhen, ctx: statsCtx },
  puls: { group: 'stat', sized: true, fill: true, name: 'Puls', glyph: 't_puls', desc: 'Wszystkie repo razem, dzień po dniu od maja.',
    render(box) { box.append(B.seismo()); } }, // as tall as the window leaves it (jaskinia.css): its heading may take two lines
  historia: { group: 'stat', sized: true, name: 'Historia', glyph: 't_historia', desc: 'Każdy projekt jako grzbiet w czasie, od najstarszego do najmłodszego.',
    render(box, c) { box.append(pad(B.ridgeline(Math.max(230, Math.floor(c.size.w - 30)), c.phone ? 0 : Math.floor(c.size.h - 32)))); } },
  notatki: { group: 'misc', name: 'Notatki', glyph: 't_notatki', desc: 'Twoje notatki. Zapisują się same; cofanie układu ich nie rusza.', render: renderNotes, ctx: notesCtx },
  wiedza: { group: 'misc', name: 'Wiedza', glyph: 't_wiedza', desc: 'Prawa Biblioteki, wspólne DNA projektów, lekcje i dziennik rozmów.', render(box) { box.append(B.knowledgeView()); } },
  ustawienia: { group: 'misc', name: 'Ustawienia', glyph: 't_ustawienia', desc: 'Wygląd, motywy, język, zapisane układy, kopie, kosz i przenoszenie.', render: renderSettings },
};
for (const [k, T] of Object.entries(TYPES)) T.key = k;

/* an empty window: in a big one every kind with a sentence, in a small one a button and the kinds used lately */
/* a window this Jaskinia cannot draw: written by a newer build (see repairLayout); it keeps its data and comes back there */
function lostNote(c) {
  const lost = c.win.lost;
  if (!lost || !lost.type) return null;
  return h('p', { class: 'jk-sub warn ch-lost', text: t('Tu było okno „{0}”, którego ta wersja Jaskini ({1}) nie zna. Jego dane czekają: w nowszej Jaskini wróci samo. Wybierz coś innego, a je zastąpisz.', lost.type, VER) });
}
function chooser(c) {
  const recent = (Array.isArray(prefs.recent) ? prefs.recent : []).filter(k => TYPES[k] && k !== 'wybor').slice(0, 6);
  const small = c.size.w < 440 || c.size.h < 300;
  const tile = T => h('button', { class: 'ch-tile', type: 'button', 'data-type': T.key, onclick: () => c.setType(T.key) }, icon(T.glyph, 22), h('b', { text: t(T.name) }), h('span', { text: t(T.desc) }));
  if (small) {
    readGuests(); // tools agents put in the Miejsce close the menu below (52-przyrzady.js)
    const pick = h('button', { class: 'btn ch-pick', type: 'button', onclick: e => openMenu(e.currentTarget, typeItems(null, k => c.setType(k), guestMenuItems(c)), null, 'types') }, icon('t_wybor', 16), t('Wybierz, co pokazać'), icon('chev', 12));
    // every kind stands there as its sign and its name, what he used lately first: a small window held one button and an empty field (24 Dec); the button keeps the sentences and the tools
    const reszta = GROUPS.flatMap(([g]) => Object.keys(TYPES).filter(k => TYPES[k].group === g && !recent.includes(k)));
    const male = h('div', { class: 'ch-recent' }, [...recent, ...reszta].map(k => h('button', { class: 'ch-mini', type: 'button', title: t(TYPES[k].desc), onclick: () => c.setType(k) }, icon(TYPES[k].glyph, 16), h('span', { text: t(TYPES[k].name) }))));
    const swiaty = c.size.w >= 230 && c.size.h >= 380 ? pusteSwiaty(c) : null; // his works and the games with their pictures, also in a narrow window and on a phone
    return h('div', { class: 'chooser small' }, h('p', { class: 'ch-lead', text: t('Co ma tu być?') }), ...pusteSzukaj(c, [swiaty, pick, male]), swiaty, pick, male); // one shelf for every way to a new window (50c-polka.js)
  }
  const dzialy = [recent.length ? h('section', { class: 'ch-g' }, h('h4', { text: t('Ostatnio wybierane') }), h('div', { class: 'ch-grid' }, recent.map(k => tile(TYPES[k])))) : null,
    pusteSwiaty(c), guestSection(c, 'first'), // tools agents put in the Miejsce (52-przyrzady.js); hidden while there are none
    ...GROUPS.filter(([g]) => g !== 'tworz').map(([g, label]) => h('section', { class: 'ch-g' }, h('h4', { text: t(label) }),
      h('div', { class: 'ch-grid' }, Object.values(TYPES).filter(T => T.group === g).map(tile))))].filter(Boolean), kryj = h('div', { class: 'ch-dzialy' }, dzialy);
  return h('div', { class: 'chooser' }, h('p', { class: 'ch-lead', text: t('Co ma pokazywać to okno?') }), ...pusteSzukaj(c, [kryj]), kryj); // one shelf for every way to a new window (50c-polka.js)
}
