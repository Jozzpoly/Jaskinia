/* ---------- "Czeka na Ciebie" (10 Dec 2026, Opus Code; the conversation stream N2, layer W1, and agents at home, N3) ----------
   What waits for the owner's word, in one place, without searching (register rows 4, 54b, 185; his "100%" K1, K4):
   1. what agents propose: a proposal (propozycja/1) waits in the house until he accepts or rejects it; one move does
      either, a reason can go with a rejection, and the house checks everything (his rights, the thing's version, whether
      accepting would show something to more people than before);
   2. both directions of the conversation under his remarks: the agents' latest answers, and his remarks still waiting
      for one (55-feedback.js reads them; nothing is read twice).
   Messages from agents to him without a remark come into the same list when the house has one kind of message (decision
   W0 in the Commons komunikator document, N2 chapter); this window does not care what kind a waiting thing is, only what
   it waits for. It is a window kind like any other: any layout may hold it, beside a game or the statistics. A small
   count in the bar says how much waits for him and opens it. Until 10 Dec only the host page (/srodowisko/, which this
   face never shows) could accept a proposal, so the first one an agent ever left (Muse, 10 Dec 04:13 UTC) waited unseen.
   Reading the waiting proposals costs about 6 rows of the account's shared daily pool (x-koszt at his address, 10 Dec);
   the list is read when the face starts, when the tab comes back, after his own move and at most once a minute. */
ICONS.t_czeka = 'M2 9.5h3.4l1 1.8h3.2l1-1.8H14 M2 9.5 3.8 3.5h8.4L14 9.5v4H2z';
const CZ_SPIS = '/api/srodowisko/spis?rodzaj=propozycja/1&gdzie.stan=czeka&ile=50';
const CZ_SWIEZE = 60e3;
const CZ = { t: 0, lista: null, wait: null, rysuj: new Set(), btn: null, bledy: new Map(), mimo: new Set() };
const CZ_CZYN = { poloz: 'położyć', odloz: 'odłożyć', przywroc: 'przywrócić', cofnij: 'cofnąć do wcześniejszej wersji', kopiuj: 'skopiować' };
const CZ_RODZAJ = { 'slowo/1': 'słowo', 'gosc/1': 'narzędzie', 'projekt/1': 'projekt', 'obszar/1': 'obszar', 'widok/1': 'układ widoku',
  'zestaw/1': 'zestaw ustawień', 'grupa/1': 'grupę', 'kod/1': 'kod', 'wiadomosc/1': 'wiadomość' };
/* one waiting proposal from the house's list; anything not shaped like one is left out, never guessed */
function czekaZ(r) {
  if (!r || r.rodzaj !== 'propozycja/1' || typeof r.id !== 'string' || !/^[0-9a-z]{26}$/.test(r.id)) return null;
  const c = obj(r.cechy);
  if (c.stan !== 'czeka') return null;
  const tr = obj(c.tresc), cechy = obj(tr.cechy);
  return { id: r.id, od: lstr(c.od, 60) || '?', co: lstr(c.co, 20) || 'poloz', rodzaj: lstr(c.rodzaj, 40), rzecz: typeof c.rzecz === 'string' ? c.rzecz : null,
    obszar: 'obszar' in tr ? tr.obszar : (r.obszar ?? null), cechy, powod: lstr(tr.powod, 400),
    kiedy: Date.parse(r.utworzono || r.zmieniono) || 0 };
}
/* what the proposal wants, in one sentence: the verb, the kind, and the new thing's name or the first words of its text */
function czekaCo(p) {
  const rodz = CZ_RODZAJ[p.rodzaj] || p.rodzaj || t('rzecz');
  const nazwa = lstr(p.cechy.nazwa || p.cechy.tytul || p.cechy.temat || p.cechy.imie || p.cechy.tresc || '', 140);
  if (p.rzecz) return t('{0} ({1})', t(CZ_CZYN[p.co] || p.co), rodz) + (nazwa ? ': „' + nazwa + '”' : '');
  return t('dołożyć {0}', rodz) + (nazwa ? ': „' + nazwa + '”' : '');
}
const czekaGdzie = p => p.obszar == null ? t('w obszarze głównym domu') : t('w obszarze {0}', p.obszar);
function czytajCzeka(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  if (CZ.wait) return CZ.wait;
  if (!force && CZ.lista && Date.now() - CZ.t < CZ_SWIEZE) return Promise.resolve(CZ.lista);
  CZ.wait = fetch(new URL(CZ_SPIS, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (d && Array.isArray(d.rzeczy)) { CZ.lista = d.rzeczy.map(czekaZ).filter(Boolean).sort((a, b) => b.kiedy - a.kiedy); CZ.t = Date.now(); }
      return CZ.lista;
    })
    .catch(() => CZ.lista)
    .finally(() => { CZ.wait = null; czekaPokaz(); });
  return CZ.wait;
}
/* the count in the bar is for him only: nothing waits on a guest */
function czekaPokaz() {
  const n = miejsceJa && CZ.lista ? CZ.lista.length : 0;
  if (CZ.btn) {
    CZ.btn.hidden = !n;
    CZ.btn.querySelector('.cz-ile').textContent = String(n);
    CZ.btn.title = n === 1 ? t('Na Twoje słowo czeka 1 rzecz: otwórz „Czeka na Ciebie”') : t('Na Twoje słowo czeka {0} rzeczy: otwórz „Czeka na Ciebie”', n);
    CZ.btn.setAttribute('aria-label', CZ.btn.title);
  }
  for (const f of CZ.rysuj) { try { f(); } catch (e) { console.error(e); } }
}
/* the button in the bar (50-shell.js puts it next to the flag); hidden while nothing waits */
function czekaGuzik() {
  CZ.btn = h('button', { class: 'jk-cz-b', type: 'button', hidden: true, onclick: () => openWinOfType('czeka', { w: 0.5, h: 0.72 }) }, icon('t_czeka', 15), h('span', { class: 'cz-ile', text: '0' }));
  return CZ.btn;
}
/* boot (50-shell.js) calls this once the door said whose browser it is */
function czekaStart() {
  czytajCzeka(true);
  addEventListener('visibilitychange', () => { if (!document.hidden) czytajCzeka(); });
  setInterval(() => { if (!document.hidden) czytajCzeka(); }, 5 * CZ_SWIEZE); // a tab left open still learns of a new proposal
}
/* the owner's move on a proposal: the house's own move (POST /api/srodowisko/ruch), as on the host page */
function czekaRuch(p, co, extra = {}) {
  const op = 'jk-cz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  return fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ op, co, propozycja: p.id, ...extra }), signal: AbortSignal.timeout(12000) })
    .then(async r => ({ status: r.status, odp: await r.json().catch(() => ({})) }))
    .catch(e => ({ status: 0, odp: { blad: String(e && e.message || e) } }));
}
function czekaRozstrzygnij(p, co, anchor, extra = {}) {
  CZ.bledy.delete(p.id);
  return czekaRuch(p, co, extra).then(({ status, odp }) => {
    if (status >= 200 && status < 300 && odp.ok !== false) {
      const przyjeta = co === 'przyjmij';
      logEv(przyjeta ? t('propozycja przyjęta: {0}', p.od) : t('propozycja odrzucona: {0}', p.od));
      jtoast(przyjeta ? t('Przyjęte: {0} od {1}. Leży teraz w domu.', czekaCo(p), p.od) : t('Odrzucone: propozycja od {0}. Zostaje w historii domu z Twoim powodem.', p.od), null, 9000);
      CZ.mimo.delete(p.id);
      return czytajCzeka(true);
    }
    // the house wants a conscious publication: say what it said, and ask once
    if (status === 409 && odp.publikacja) {
      askPop(anchor, { title: t('To jest publikacja'), text: String(odp.blad || ''), ok: t('Przyjmij i pokaż'), okClass: 'warn' }, () => czekaRozstrzygnij(p, co, anchor, { ...extra, publikuj: true }));
      return null;
    }
    // what the proposal switches on changed since it was made: the second click accepts today's version knowingly
    if (status === 409 && Array.isArray(odp.zmienione)) CZ.mimo.add(p.id);
    CZ.bledy.set(p.id, status === 401 || status === 403 ? t('Rozstrzyga właściciel: wejdź swoim linkiem albo odciskiem.') + (odp.blad ? ' (' + odp.blad + ')' : '')
      : status === 0 || status >= 500 ? t('Dom nie odpowiedział ({0}); spróbuj za chwilę.', odp.blad || status)
        : String(odp.blad || t('Dom odmówił ({0}).', status)));
    logEv(t('propozycja: dom odmówił ({0})', status));
    czekaPokaz();
    return null;
  });
}
function czekaPowodPop(p, anchor) {
  let close = null;
  const inp = h('textarea', { class: 'jk-in', rows: 3, maxlength: 2000, 'aria-label': t('Dlaczego nie'), placeholder: t('Dlaczego nie (zostanie przy propozycji, agent to przeczyta)') });
  const ok = () => { const w = inp.value.trim(); close(); czekaRozstrzygnij(p, 'odrzuc', anchor, w ? { powod: w } : {}); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } });
  close = showPopover(h('div', { class: 'jk-menu jk-confirm jk-uwaga', role: 'dialog', 'aria-label': t('Odrzuć z powodem') },
    h('h3', { text: t('Odrzuć z powodem') }), h('p', { class: 'uw-ctx', text: czekaCo(p) }), inp,
    h('div', { class: 'jk-row' }, h('button', { class: 'btn', type: 'button', text: t('Odrzuć'), onclick: ok }), h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close() }),
      h('small', { class: 'uw-hint', text: phone ? '' : 'Ctrl+Enter' }))), anchor);
  inp.focus();
}
/* the full proposal: a word's text whole, any other kind as its traits */
function czekaTresc(p) {
  const tekst = p.rodzaj === 'slowo/1' || p.rodzaj === 'wiadomosc/1' ? String(p.cechy.tresc || '') : JSON.stringify(p.cechy, null, 1);
  return h('details', { class: 'cz-tresc' }, h('summary', { text: t('Całość') }), h('pre', { text: tekst.slice(0, 6000) }));
}
function czekaWiersz(p) {
  const ja = !!miejsceJa, blad = CZ.bledy.get(p.id);
  const kiedy = p.kiedy ? ago(Math.round(p.kiedy / 1000)) : '';
  return h('li', { class: 'cz-p' },
    h('div', { class: 'sl-main' },
      h('b', { class: 'cz-co', text: t('{0} proponuje {1}', p.od, czekaCo(p)) }),
      h('small', { text: [czekaGdzie(p), kiedy, p.powod ? t('powód: {0}', p.powod) : ''].filter(Boolean).join(' · ') }),
      czekaTresc(p),
      blad ? h('p', { class: 'uw-ans cz-blad', text: blad }) : null,
      h('a', { class: 'cz-dom', href: new URL('/api/srodowisko/rzecz?id=' + p.id, location.href).href, target: '_blank', rel: 'noopener', text: t('w domu (dane)') })),
    ja ? h('div', { class: 'sl-acts cz-acts' },
      h('button', { class: 'btn', type: 'button', text: CZ.mimo.has(p.id) ? t('Przyjmij w dzisiejszej wersji') : t('Przyjmij'), 'aria-label': t('Przyjmij: {0}', czekaCo(p)),
        onclick: e => czekaRozstrzygnij(p, 'przyjmij', e.currentTarget, CZ.mimo.has(p.id) ? { mimo_zmian: true } : {}) }),
      h('button', { class: 'btn ghost', type: 'button', text: t('Odrzuć'), 'aria-label': t('Odrzuć: {0}', czekaCo(p)), onclick: e => czekaRozstrzygnij(p, 'odrzuc', e.currentTarget) }),
      h('button', { class: 'btn ghost', type: 'button', text: t('z powodem'), 'aria-label': t('Odrzuć z powodem: {0}', czekaCo(p)), onclick: e => czekaPowodPop(p, e.currentTarget) }))
      : null);
}
/* the conversation under his remarks, both directions, from what 55-feedback.js already read (rozmowaDomu) */
function czekaRozmowa() {
  if (!miejsceJa || !rozmowaDomu || !Array.isArray(rozmowaDomu.uwagi)) return [];
  const odp = [], bez = [];
  for (const u of rozmowaDomu.uwagi) {
    const o = arr(u.odpowiedzi);
    if (o.length) for (const x of o) odp.push({ u, o: x });
    else bez.push(u);
  }
  odp.sort((a, b) => Date.parse(b.o.kiedy) - Date.parse(a.o.kiedy));
  bez.sort((a, b) => Date.parse(b.kiedy) - Date.parse(a.kiedy));
  const kiedy = s => { const ms = Date.parse(s); return ms ? ago(Math.round(ms / 1000)) : ''; };
  const sekcje = [];
  if (odp.length) sekcje.push(h('section', { class: 'cz-s' }, h('h4', { text: t('Ostatnie odpowiedzi na Twoje uwagi') }),
    h('ul', { class: 'set-list cz-list' }, odp.slice(0, 5).map(({ u, o }) => h('li', null, h('div', { class: 'sl-main' },
      h('b', { text: t('{0}: {1}', o.od, noteTitle(o.tresc)) }),
      h('small', { text: [kiedy(o.kiedy), t('pod uwagą „{0}”', noteTitle(u.tresc))].filter(Boolean).join(' · ') }),
      h('p', { class: 'uw-ans', text: o.tresc })))))));
  if (bez.length) sekcje.push(h('section', { class: 'cz-s' }, h('h4', { text: t('Twoje uwagi czekają na odpowiedź') }),
    h('ul', { class: 'set-list cz-list' }, bez.slice(0, 5).map(u => h('li', null, h('div', { class: 'sl-main' },
      h('b', { text: noteTitle(u.tresc) }), h('small', { text: [t('w domu od {0}', kiedy(u.kiedy)), t('agenci ją widzą')].filter(Boolean).join(' · ') })))))));
  return sekcje;
}
function renderCzeka(box, c) {
  const body = h('div', { class: 'jk-pad cz-w' });
  const draw = () => {
    const lista = CZ.lista || [];
    const ja = !!miejsceJa;
    body.replaceChildren(
      h('section', { class: 'cz-s' },
        h('h4', { text: ja ? t('Na Twoje słowo') : t('Na słowo właściciela') }, lista.length ? h('span', { class: 'cz-n', text: String(lista.length) }) : null),
        !hasMiejsce() ? h('p', { class: 'set-note', text: t('Ta strona nie ma domu, z którym mogłaby rozmawiać (kopia z pliku).') })
          : CZ.lista === null ? h('p', { class: 'set-note', text: t('Czytam z domu…') })
            : lista.length ? h('ul', { class: 'set-list cz-list' }, lista.map(czekaWiersz))
              : h('p', { class: 'set-note', text: ja ? t('Nic nie czeka na Twoje słowo. Gdy agent coś zaproponuje albo o coś poprosi, zobaczysz to tutaj, a liczba pojawi się w pasku u góry.') : t('Nic nie czeka na słowo właściciela.') }),
        lista.length && !ja ? h('p', { class: 'set-note', text: t('Przyjmuje albo odrzuca właściciel.') }) : null),
      ...czekaRozmowa(),
      h('p', { class: 'set-note cz-stopka', text: t('Agenci wchodzą do domu drzwiami dla agentów: {0} (opis i wtyczka MCP: {1}).', miejsceAddr('/wejscie-agenta/'), miejsceAddr('/llms.txt')) }));
  };
  CZ.rysuj.add(draw);
  c.onDispose(() => CZ.rysuj.delete(draw));
  draw();
  box.append(body);
  czytajCzeka();
  if (miejsceJa) askRozmowa().then(() => draw());
}
Object.assign(TYPES, {
  // key: the window menu (typeItems in 50-shell.js) chooses a kind by its key; 40-types.js sets it only for its own kinds
  czeka: { group: 'misc', key: 'czeka', name: 'Czeka na Ciebie', glyph: 't_czeka', desc: 'Co agenci proponują i o co proszą: przyjmujesz albo odrzucasz jednym ruchem. Pod spodem rozmowa pod Twoimi uwagami.', render: renderCzeka },
});
