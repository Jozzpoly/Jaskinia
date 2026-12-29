/* ---------- the look (themes) and the settings window ----------
   Like Blender's Preferences, the settings are a window type: open them anywhere, dock them, maximize them.
   Themes change tokens only (colours, type, shapes); the life colours are a separate choice. */
const THEMES = {
  jaskinia: { name: 'Jaskinia', desc: 'Granatowa noc biblioteki; zieleń znaczy życie. Ciemna albo jasna.', schemes: true },
  kataster: { name: 'Kataster', desc: 'Papier mapy geodety: atrament, ołówek, kreska.', fonts: null },
  neon: { name: 'Neon', desc: 'Czerń, cyjan i świecące linie.', fonts: 'family=Oxanium:wght@400..800&family=JetBrains+Mono:wght@400..700' },
  piwnica: { name: 'Piwnica', desc: 'Warsztat: drewno, blacha, taśma z etykieciarki, zielone diody.', fonts: 'family=Barlow+Condensed:wght@500;600;700;800&family=VT323' },
};
const LIFE_RAMPS = { zielen: { name: 'Zieleń', desc: 'Im żywszy projekt, tym bardziej zielony; stare uspokajają się do błękitu i tła.' }, zar: { name: 'Żar', desc: 'Jak dawna Biblioteka: świeże świeci pomarańczem.' } };
const DENSITY = { auto: 'Sam', zwarta: 'Zwarty', srednia: 'Średni', duza: 'Duży' };
function applyLook() {
  const de = document.documentElement, th = THEMES[prefs.theme] ? prefs.theme : 'jaskinia';
  de.dataset.jk = th;
  if (THEMES[th].schemes && prefs.scheme !== 'auto') de.dataset.theme = prefs.scheme === 'jasna' ? 'light' : 'dark';
  else if (th === 'kataster') de.dataset.theme = 'light';
  else if (th !== 'jaskinia') de.dataset.theme = 'dark';
  else delete de.dataset.theme;
  de.dataset.life = prefs.life;
  de.dataset.density = prefs.density === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'srednia' : 'zwarta') : prefs.density;
  de.dataset.motion = ruchMniej() ? 'less' : 'full'; // what really happens, not the name of the choice
  de.lang = prefs.lang === 'en' ? 'en' : 'pl';
  // a game that plays only in its own tab says so in words beside its „Zagraj” (jaskinia.css, .gra-karta)
  de.style.setProperty('--gra-karta', JSON.stringify(' ' + t('w nowej karcie') + ' ↗'));
  B.HOOK.noTips = !prefs.tips;
  const f = THEMES[th].fonts;
  if (f && !document.querySelector(`link[data-jkfont="${th}"]`)) document.head.append(h('link', { rel: 'stylesheet', 'data-jkfont': th, href: `https://fonts.googleapis.com/css2?${f}&display=swap` }));
  if (typeof strojZastosuj === 'function') strojZastosuj(); // his colour tuning over the theme (46-stroj.js)
  requestAnimationFrame(() => { B.redrawSigils(); lookToGuests(); }); // tools from the Miejsce follow the new look (52-przyrzady.js)
}
ruchSystemu.addEventListener?.('change', () => applyLook());
/* the owner's browser moves in full from the first entry through his door, once: a later choice of his is never undone */
const KEY_RUCH_WL = 'jaskinia:ruch:wlasciciel';
function ruchWlasciciela() {
  if (lsGet(KEY_RUCH_WL) === '1') return;
  lsSet(KEY_RUCH_WL, '1');
  if (prefs.motion === 'auto') ustSamo(() => setPref('motion', 'full')); // set by Jaskinia, not by him: it never stands over what he has chosen elsewhere
}
/* a preference changed: apply it, keep it, redraw what depends on it */
function setPref(k, v) {
  if (prefs[k] === v && !(k === 'theme' && prefs.motyw)) return;
  logEv(t('ustawienie: {0} = {1}', k, v));
  prefs[k] = v; if (prefs.motyw && (k === 'scheme' || k === 'life')) prefs.motywy[prefs.motyw][k] = v; // the brightness and the life colours belong to the theme of his that is on (46c-motywy.js)
  if (k === 'theme' && prefs.motyw) { Object.assign(prefs, obj(prefs.wspolne)); delete prefs.motyw; delete prefs.wspolne; }
  const p = sanitizePrefs(prefs);
  Object.assign(prefs, p, { recent: prefs.recent });
  savePrefs();
  applyLook();
  if (k === 'lang') { relaunch(); return; }
  if (k === 'cz') { for (const [id, rt] of RT) { const w = L.wins[id]; if (w) rt.zoomer.style.zoom = zEff(w); } B.HOOK.refresh(); }
  if (k === 'density') { apply(); B.HOOK.refresh(); }
  if (k === 'theme' || k === 'scheme' || k === 'life') setTimeout(() => B.HOOK.refresh(), 30);
  if (k === 'games') B.HOOK.refresh();
  if (k === 'pixels') document.dispatchEvent(new CustomEvent('jk:pixels'));
}
/* rebuild the whole interface (after a language change): the store and the layouts stay as they are */
function relaunch() {
  closeMenus(); hideSheet();
  for (const id of [...RT.keys()]) dropWin(id);
  root.remove(); toastBox.remove(); selStyle.remove();
  buildChrome();
  updateSelStyle(); renderSelBox(); renderTabs(); updateUndoUI(); renderStatus();
  new ResizeObserver(() => apply()).observe(stage);
  apply();
  for (const id of allIds()) refreshWin(id);
}

const SETTINGS_SECS = [
  ['wyglad', 'Wygląd', 'palette'], ['zachowanie', 'Zachowanie', 'hand'], ['jezyk', 'Język', 'globe'],
  ['uklady', 'Układy i zapisy', 'layers'], ['kopie', 'Kopie automatyczne', 'archive'], ['kosz', 'Kosz', 'trash'],
  ['dane', 'Eksport i import', 'download'], ['skroty', 'Skróty i gesty', 'keyboard'], ['o', 'O Jaskini', 'info'],
];
function renderSettings(box, c) {
  const st = c.win.st;
  if (!SETTINGS_SECS.some(x => x[0] === st.sec)) st.sec = 'wyglad';
  const nav = h('nav', { class: 'set-nav', 'aria-label': t('Działy ustawień') });
  const pane = h('div', { class: 'set-pane' });
  const draw = () => {
    fill(nav, SETTINGS_SECS.map(([k, label, ic]) => h('button', { class: 'set-n' + (st.sec === k ? ' on' : ''), type: 'button', title: t(label), 'aria-label': t(label), 'aria-current': st.sec === k ? 'page' : null,
      onclick: () => { st.sec = k; c.save(); draw(); pane.scrollTop = 0; box.closest('.wbody')?.scrollTo?.(0, 0); } }, icon(ic, 15), h('span', { text: t(label) }),
      k === 'kosz' ? countBadge(store.trash.filter(x => x.kind !== 'broken').length + orphanNotes().length) : null)));
    const sec = SET_SECTIONS[st.sec];
    fill(pane, h('h2', { class: 'set-h', text: t(SETTINGS_SECS.find(x => x[0] === st.sec)[1]) }), ['wyglad', 'zachowanie', 'jezyk'].includes(st.sec) ? h('p', { class: 'set-note set-gdzie', text: ustZdanie() }) : null, sec(c, draw));
  };
  draw();
  box.append(h('div', { class: 'set' }, nav, pane));
  // redraw unless he is typing in this pane: a button he just clicked keeps the focus, and under that old rule a new save
  // stayed out of „Zapisane” until he left the section (found 8 Dec by a blind hand, the same in the old)
  const typing = el => !!el && pane.contains(el) && el.matches('textarea, select, [contenteditable="true"], input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color])');
  const onStore = () => { if (pane.isConnected && !typing(document.activeElement)) draw(); };
  document.addEventListener('jk:store', onStore);
  c.onDispose(() => document.removeEventListener('jk:store', onStore));
}
const storeChanged = () => document.dispatchEvent(new CustomEvent('jk:store'));
function countBadge(n) { return n ? h('b', { class: 'set-count', text: n }) : null; }
function setSeg(name, cur, opts, onPick) {
  return h('div', { class: 'set-seg', role: 'radiogroup', 'aria-label': name }, opts.map(([v, label]) =>
    h('button', { type: 'button', role: 'radio', 'aria-checked': String(cur === v), class: cur === v ? 'on' : '', onclick: () => onPick(v) }, t(label))));
}
function setRow(label, desc, ctl) { return h('div', { class: 'set-row' }, h('div', { class: 'set-l' }, h('b', { text: label }), desc ? h('small', { text: desc }) : null), h('div', { class: 'set-c' }, ctl)); }
function setCard(title, ...kids) { return h('section', { class: 'set-card' }, title ? h('h3', { text: title }) : null, ...kids); }
const when2 = ms => dshort(new Date(ms));

/* a tiny window drawn in a theme's own tokens */
function themePreview(th) {
  const p = h('div', { class: 'th-prev', 'data-jk': th, 'data-life': prefs.life, 'aria-hidden': 'true' },
    h('div', { class: 'tp-bar' }, h('i', { class: 'tp-mark' }), h('b', { text: 'Jaskinia' }), h('span', { class: 'tp-tab on', text: t('Przegląd') }), h('span', { class: 'tp-tab', text: t('Granie') })),
    h('div', { class: 'tp-win' }, h('div', { class: 'tp-head' }, h('span', { text: t('Mapa działek') })),
      h('div', { class: 'tp-map' }, ['--h5', '--h4', '--h3', '--h2', '--h1', '--h0', '--h0', '--h2'].map((v, i) => h('i', { class: 'tp-p p' + i, style: { background: `var(${v})` } })))));
  return p;
}
const SET_SECTIONS = {
  wyglad(c, draw) {
    const th = prefs.theme;
    return h('div', { class: 'set-body' },
      setCard(t('Motyw'),
        h('div', { class: 'th-grid' }, Object.entries(THEMES).map(([k, T]) => h('button', { class: 'th-card' + (th === k && !prefs.motyw ? ' on' : ''), type: 'button', 'aria-pressed': String(th === k && !prefs.motyw),
          onclick: () => { setPref('theme', k); draw(); } }, themePreview(k), h('b', { text: t(T.name) }), h('small', { text: t(T.desc) }))), ...Object.keys(obj(prefs.motywy)).map(motywKarta)), motywPasekZ(),
        THEMES[th].schemes ? setRow(t('Jasność'), t('„Jak system” idzie za ustawieniem telefonu albo komputera.'),
          setSeg(t('Jasność'), prefs.scheme, [['auto', 'Jak system'], ['ciemna', 'Ciemna'], ['jasna', 'Jasna']], v => { setPref('scheme', v); draw(); }))
          : h('p', { class: 'set-note', text: t('Ten motyw ma jedną jasność: tak został pomyślany.') })),
      setCard(t('Kolory życia'),
        h('p', { class: 'set-note', text: t('Kolor działki, karty i słupka mówi, jak dawno był ostatni commit w chwili danych. Czerwień jest zarezerwowana dla tego, co wymaga uwagi.') }),
        h('div', { class: 'ramp-grid' }, Object.entries(LIFE_RAMPS).map(([k, X]) => h('button', { class: 'ramp' + (prefs.life === k ? ' on' : ''), type: 'button', 'aria-pressed': String(prefs.life === k), onclick: () => { setPref('life', k); draw(); } },
          h('span', { class: 'ramp-s', 'data-life': k }, ['--h5', '--h4', '--h3', '--h2', '--h1', '--h0'].map(v => h('i', { style: { background: `var(${v})` } }))),
          h('b', { text: t(X.name) }), h('small', { text: t(X.desc) }))))),
      strojKarta(draw),
      setCard(t('Rozmiar'),
        setRow(t('Rozmiar interfejsu'), t('Paski, przyciski i zakładki. „Sam”: zwarty przy myszy, jak w Blenderze, żeby miejsce należało do treści; na dotyku większy.'), setSeg(t('Rozmiar interfejsu'), prefs.density, Object.entries(DENSITY), v => { setPref('density', v); draw(); })),
        setRow(t('Powiększenie treści okien'), t('Ile znaczy „100%” w oknie. Każde okno możesz dalej przybliżać po swojemu (Ctrl+kółko).'), zoomSlider(draw))),
      setCard(t('Modele 3D'),
        setRow(t('Piksele tekstur'), t('„Ostre”: każdy piksel tekstury widać tak, jak w Blockbench; tak są pomyślane modele pixel-art. „Gładkie”: tekstury się wygładzają, lepiej dla zdjęć i dużych tekstur.'),
          setSeg(t('Piksele tekstur'), prefs.pixels, [['ostre', 'Ostre'], ['gladkie', 'Gładkie']], v => { setPref('pixels', v); draw(); }))));
  },
  zachowanie(c, draw) {
    return h('div', { class: 'set-body' },
      setCard(t('Ściana'), setRow(t('Kółko myszy na ścianie'), t('Przybliża jak w Blenderze i na mapach, albo przesuwa widok jak na touchpadzie. Ctrl+kółko zawsze przybliża.'),
        setSeg(t('Kółko myszy'), prefs.wheel, [['zoom', 'Przybliża'], ['pan', 'Przesuwa']], v => { setPref('wheel', v); draw(); }))),
      setCard(t('Gry'), B.HOSTED
        ? setRow(t('Gdzie otwierać gry'), t('W oknie Jaskini, także na telefonie: grasz bez wychodzenia z Jaskini, a „Na cały ekran” w menu okna daje grze cały ekran. Kilka gier działa tylko w osobnej karcie: ich „Zagraj” mówi to od razu.'),
          setSeg(t('Gry'), prefs.games === 'karta' ? 'karta' : 'okno', [['okno', 'W oknie Jaskini'], ['karta', 'W nowej karcie']], v => { setPref('games', v); draw(); }))
        : h('p', { class: 'set-note', text: t('W claude.ai gry zawsze otwierają się w nowej karcie: ta strona nie może pokazać innej strony w oknie. W Jaskini pobranej jako plik albo na własnym serwerze możesz grać w oknie.') })),
      setCard(t('Podpowiedzi i ruch'),
        setRow(t('Dymki z podpowiedziami'), t('Dymki nad mapą, wykresem i lasem gałęzi. Na dotyku nie pokazują się nigdy.'), setSeg(t('Dymki'), prefs.tips ? 'on' : 'off', [['on', 'Pokazuj'], ['off', 'Ukryj']], v => { setPref('tips', v === 'on'); draw(); })),
        setRow(t('Animacje'), ruchSystemu.matches ? t('Ruch okien, kart i świateł, także w narzędziach. Twój system ma animacje wyłączone; „Pełne” pokazuje je tutaj mimo to.') : t('Ruch okien, kart i świateł, także w narzędziach.'), setSeg(t('Animacje'), prefs.motion, [['full', 'Pełne'], ['less', 'Oszczędne'], ['auto', 'Jak w systemie']], v => { setPref('motion', v); draw(); })),
        setRow(t('Ruch okien'), t('Jak okno się otwiera, układa i siada po puszczeniu. „Mięsisty” wyrasta z tego, co kliknąłeś, i przechyla się w ręce.'), setSeg(t('Ruch okien'), prefs.okna, [['miesiste', 'Mięsisty'], ['spokojne', 'Spokojny'], ['stoja', 'Bez ruchu']], v => { setPref('okna', v); draw(); }))));
  },
  jezyk(c, draw) {
    return h('div', { class: 'set-body' },
      setCard(t('Język interfejsu'),
        setSeg(t('Język'), prefs.lang, [['pl', 'Polski'], ['en', 'English']], v => setPref('lang', v)),
        h('p', { class: 'set-note', text: t('Po angielsku jest na razie sama Jaskinia: paski, menu, okna, ustawienia, statystyki i ściana. Wnętrza paneli z Biblioteki (karta projektu, kataster, ustalenia, wiedza) są jeszcze po polsku, tak jak dane z repozytoriów.') })));
  },
  uklady(c, draw) {
    const spaces = store.spaces, saved = store.saved;
    return h('div', { class: 'set-body' },
      setCard(t('Twoje układy'),
        h('div', { class: 'set-acts' },
          h('button', { class: 'btn', type: 'button', onclick: () => { saveCurrent(); storeChanged(); } }, icon('save', 14), t('Zapisz obecny układ')),
          h('button', { class: 'btn ghost', type: 'button', onclick: e => promptPop(e.currentTarget, t('Nazwa zapisu całej Jaskini'), t('Cała Jaskinia {0}', when2(Date.now())), v => { saveAllState(v || t('Cała Jaskinia')); storeChanged(); jtoast(t('Zapisana cała Jaskinia.')); }) }, icon('archive', 14), t('Zapisz całą Jaskinię'))),
        h('ul', { class: 'set-list' }, spaces.map((sp, i) => h('li', { class: sp.id === store.cur ? 'cur' : null },
          h('div', { class: 'sl-main' }, h('b', { text: spaceName(sp) }), h('small', { text: (sp.purpose ? sp.purpose + ' · ' : '') + tn(leafIds(sp.L.tree).length + sp.L.floats.length, 'okno', 'okna', 'okien') })),
          h('div', { class: 'sl-acts' },
            sp.id !== store.cur ? h('button', { class: 'jk-tb', type: 'button', onclick: () => setSpace(sp.id) }, t('Pokaż')) : h('span', { class: 'set-cur', text: t('na ekranie') }),
            ibtn('info', t('Po co ten układ'), e => purposeSpace(sp.id, e.currentTarget)),
            ibtn('save', t('Zapisz'), () => { saveSpaceState(sp); storeChanged(); jtoast(t('Zapisany układ „{0}”.', spaceName(sp))); }),
            ibtn('arrowL', t('Przesuń wyżej'), () => { moveSpace(sp.id, -1); draw(); }, i ? '' : 'invisible'),
            ibtn('arrowR', t('Przesuń niżej'), () => { moveSpace(sp.id, 1); draw(); }, i < spaces.length - 1 ? '' : 'invisible'),
            ibtn('trash', t('Usuń do kosza'), () => { zamknijPulpit(sp.id); draw(); }, spaces.length < 2 ? 'invisible' : '')))))),
      setCard(t('Zapisane'),
        saved.length ? h('ul', { class: 'set-list' }, saved.map(x => h('li', null,
          h('div', { class: 'sl-main' }, h('b', { text: x.name }), h('small', { text: (x.kind === 'all' ? t('cała Jaskinia') + ' · ' + tn(arr(x.data.spaces).length, 'układ', 'układy', 'układów') : t('układ „{0}”', x.data.name || x.from)) + ' · ' + when2(x.at) })),
          h('div', { class: 'sl-acts' },
            x.kind === 'space' ? h('button', { class: 'jk-tb', type: 'button', title: t('Dodaj jako nową zakładkę'), onclick: () => openSaved(x.id) }, t('Otwórz obok')) : null,
            x.kind === 'space' ? h('button', { class: 'jk-tb', type: 'button', title: t('Zastąp układ na ekranie (Ctrl+Z cofa)'), onclick: () => loadSavedInto(x.id, store.cur) }, t('Wczytaj tutaj')) : null,
            x.kind === 'all' ? h('button', { class: 'jk-tb', type: 'button', title: t('Zastąp całą Jaskinię tym zapisem (najpierw zrobię kopię)'), onclick: e => askPop(e.currentTarget, { text: t('Wczytać całą Jaskinię z zapisu „{0}”? Obecny stan trafi do kopii automatycznych.', x.name), ok: t('Wczytaj'), okClass: '' }, () => openSaved(x.id)) }, t('Wczytaj całość')) : null,
            ibtn('pencil', t('Zmień nazwę'), e => promptPop(e.currentTarget, t('Nazwa zapisu'), x.name, v => { if (v) { x.name = v; persist(); draw(); } })),
            ibtn('trash', t('Usuń do kosza'), () => { const i = store.saved.indexOf(x); store.saved.splice(i, 1); toTrash('saved', x.name, x); draw(); jtoast(t('Zapis „{0}” jest w koszu.', x.name)); })))))
          : h('p', { class: 'set-note', text: t('Jeszcze nic. Ctrl+S zapisuje układ na ekranie pod jego nazwą i godziną; zapis przeżyje każde przestawianie i reset.') })));
  },
  kopie(c, draw) {
    const list = readBackups(), resc = rescued();
    const why = w => ({ auto: t('automatyczna'), 'przed resetem': t('przed resetem'), 'przed przywróceniem kopii': t('przed przywróceniem kopii'), 'przed wczytaniem zapisu': t('przed wczytaniem zapisu'), 'przed importem': t('przed importem'), 'przed usunięciem na zawsze': t('przed usunięciem na zawsze'), 'przed usunięciem notatki na zawsze': t('przed usunięciem notatki'), ręczna: t('ręczna') }[w] || w);
    return h('div', { class: 'set-body' },
      setCard(t('Kopie automatyczne'),
        h('p', { class: 'set-note', text: t('Jaskinia robi kopię co kilka godzin (przy otwarciu) i zawsze przed resetem, importem, wczytaniem całości i usuwaniem na zawsze. Trzyma {0} ostatnich. Żyją w tej przeglądarce, obok samej Jaskini.', BAK_MAX) + (miejsceJa ? ' ' + t('Po wejściu właściciela jadą też do domu.') : '') }),
        h('div', { class: 'set-acts' }, h('button', { class: 'btn', type: 'button', onclick: () => { const b = makeBackup('ręczna'); draw(); jtoast(b ? t('Kopia zrobiona.') : storageOK ? t('Nie udało się zrobić kopii. Pamięć przeglądarki jest pełna: wyeksportuj Jaskinię albo usuń stare kopie.') : t('Ta przeglądarka nie pozwala tej stronie zapisywać, więc kopii nie ma. Eksportuj Jaskinię (Menu → Eksport), żeby ją zachować.')); } }, icon('archive', 14), t('Zrób kopię teraz')),
          h('button', { class: 'btn warn', type: 'button', onclick: e => askReset(e.currentTarget) }, icon('reset', 14), t('Zresetuj całą Jaskinię…'))),
        list.length ? h('ul', { class: 'set-list' }, list.map(b => h('li', null,
          h('div', { class: 'sl-main' }, h('b', { text: when2(b.at) }), h('small', { text: why(b.why) + ' · ' + tn(b.n || arr(b.data.spaces).length, 'układ', 'układy', 'układów') + ' · ' + arr(b.data.spaces).map(sp => sp.name).slice(0, 5).join(', ') })),
          h('div', { class: 'sl-acts' },
            h('button', { class: 'jk-tb', type: 'button', onclick: e => askPop(e.currentTarget, { text: t('Przywrócić całą Jaskinię z kopii z {0}? Obecny stan najpierw trafi do kopii, więc to też da się odwrócić.', when2(b.at)), ok: t('Przywróć'), okClass: '' }, () => restoreBackup(b.id)) }, t('Przywróć całość')),
            h('button', { class: 'jk-tb', type: 'button', onclick: e => {
              const osobno = h('input', { type: 'checkbox' });
              openMenu(e.currentTarget, [
                { head: t('Otwórz jeden układ z tej kopii jako nową zakładkę') },
                { wezel: h('label', { class: 'mi' }, h('span', { class: 'mi-i' }, osobno), h('span', { class: 'mi-l' },
                  h('span', { text: t('Osobne notatki i pulpity z kopii') }), h('small', { text: t('Bez zaznaczenia korzystasz z bieżących.') }))) },
                ...arr(b.data.spaces).map(sp => ({ label: sp.name, desc: tn(leafIds(sp.L.tree).length + arr(sp.L.floats).length, 'okno', 'okna', 'okien'), act: () => {
                  if (osobno.checked) return ukladZKopii(sp, b.data);
                  const nl = validLayout(clone(sp.L), TYPES) ? remapLayout(clone(sp.L), new Set(), obj(b.data.views)) : null;
                  if (nl) addSpace(sp.name, nl, sp.preset, null, sp.purpose || '');
                } })),
              ]);
            } }, t('Weź jeden układ…'))))))
          : h('p', { class: 'set-note', text: t('Jeszcze nie ma kopii.') })),
      resc.length ? setCard(t('Schowek ratunkowy'),
        h('p', { class: 'set-note', text: t('Dane, których Jaskinia nie umiała odczytać. Nie są usuwane. Skopiuj je i daj Claude: da się z nich odzyskać, co zostało.') }),
        h('ul', { class: 'set-list' }, resc.map(x => h('li', null, h('div', { class: 'sl-main' }, h('b', { text: when2(x.at) }), h('small', { text: tn(String(x.raw).length, 'znak', 'znaki', 'znaków') })),
          h('div', { class: 'sl-acts' }, h('button', { class: 'jk-tb', type: 'button', onclick: () => B.copyText(String(x.raw), t('Skopiowane')) }, t('Kopiuj'))))))) : null);
  },
  kosz(c, draw) {
    const items = store.trash, orphans = orphanNotes();
    const kindLabel = it => ({ space: t('układ'), saved: t('zapis'), wallnote: t('notatka ze ściany'), broken: t('uszkodzone dane') }[it.kind] || it.kind);
    const forever = (anchor, label, fn) => askPop(anchor, { title: t('Usunąć na zawsze?'), text: t('„{0}” zniknie z kosza i nie da się tego cofnąć z poziomu Jaskini (zostanie tylko w kopii automatycznej robionej teraz).', label), ok: t('Usuń na zawsze'), okClass: 'danger big' }, fn);
    const tu = items.length + orphans.length, opis = h('p', { class: 'set-note' }), slowa = h('div'), stan = h('p', { class: 'jk-empty' }), pusty = setCard(null, stan);
    // words he took out of the talk lie in the house, not in this browser (55h-popraw.js), so they are asked for when this page is opened; until the house has answered, nothing here says that the trash is empty
    const pokaz = (l, co) => {
      opis.textContent = t('Tu trafia, co usuniesz: układy, zapisy, notatki ze ściany i notatki bez okna. Leży tu, dopóki sam nie usuniesz na zawsze.') + (miejsceJa ? ' ' + t('Wiadomości z Rozmowy też tu czekają; ta, na którą ktoś odpowiedział, wraca przyciskiem w miejscu, gdzie stała.') : '');
      slowa.replaceChildren(...(l.length ? [setCard(t('Wiadomości usunięte w Rozmowie'), h('ul', { class: 'set-list' }, l.map(s => h('li', null,
        h('div', { class: 'sl-main' }, h('b', { text: rzCzyste(s.cechy.tresc).slice(0, 140) || t('bez słów') }), h('small', { text: rzAutor(s).imie + ' · ' + t('usunięte {0}', when2(Date.parse(s.zmieniono))) })),
        h('div', { class: 'sl-acts' }, h('button', { class: 'jk-tb', type: 'button', onclick: e => { e.currentTarget.disabled = true; rzOddaj(s.id, s.wersja, false).then(ok => { if (!ok) storeChanged(); }); } }, t('Przywróć')))))))]
        : co === 'cisza' ? [setCard(t('Wiadomości usunięte w Rozmowie'), h('p', { class: 'set-note', text: t('Dom teraz nie odpowiada, więc ich nie pokażę. Nic z nich nie ginie.') }), h('div', { class: 'set-acts' }, h('button', { class: 'btn', type: 'button', onclick: () => pytaj() }, t('Spróbuj jeszcze raz'))))] : []));
      pusty.hidden = tu > 0 || l.length > 0 || co === 'cisza'; stan.textContent = pusty.hidden ? '' : co === 'pytam' ? t('Pytam dom o usunięte wiadomości…') : t('Kosz jest pusty.');
    };
    const pytaj = () => { pokaz(rzKosz, miejsceJa === false && !drzwiMilcza ? '' : 'pytam'); return rzZKosza().then(l => pokaz(l || [], l ? '' : 'cisza')); };
    pytaj();
    return h('div', { class: 'set-body' },
      setCard(null, opis),
      orphans.length ? setCard(t('Notatki bez okna'), h('ul', { class: 'set-list' }, orphans.map(n => h('li', null,
        h('div', { class: 'sl-main' }, h('b', { text: noteTitle(n.text) || t('bez tytułu') }), h('small', { text: when2(n.upd) + ' · ' + tn(n.text.length, 'znak', 'znaki', 'znaków') })),
        h('div', { class: 'sl-acts' },
          h('button', { class: 'jk-tb', type: 'button', onclick: () => { openWinOfType('notatki', { st: { note: n.id }, fresh: true, w: 0.42, h: 0.6 }); draw(); } }, t('Otwórz w oknie')),
          ibtn('copy', t('Kopiuj tekst'), () => B.copyText(n.text, t('Skopiowane'))),
          h('button', { class: 'jk-tb danger', type: 'button', onclick: e => forever(e.currentTarget, noteTitle(n.text) || t('notatka'), () => { forgetNote(n.id); draw(); }) }, t('Usuń na zawsze'))))))) : null,
      items.length ? setCard(t('Usunięte'), h('ul', { class: 'set-list' }, items.map(it => h('li', null,
        h('div', { class: 'sl-main' }, h('b', { text: it.name || t('bez nazwy') }), h('small', { text: kindLabel(it) + ' · ' + t('usunięte {0}', when2(it.at)) })),
        h('div', { class: 'sl-acts' },
          it.kind !== 'broken' ? h('button', { class: 'jk-tb', type: 'button', onclick: () => { restoreTrash(it.id); draw(); } }, t('Przywróć')) : h('button', { class: 'jk-tb', type: 'button', onclick: () => B.copyText(JSON.stringify(it.data), t('Skopiowane')) }, t('Kopiuj dane')),
          h('button', { class: 'jk-tb danger', type: 'button', onclick: e => forever(e.currentTarget, it.name || kindLabel(it), () => { forgetTrash(it.id); draw(); }) }, t('Usuń na zawsze'))))))) : null,
      slowa, pusty,
      tu ? h('div', { class: 'set-danger' }, h('button', { class: 'btn danger big', type: 'button', onclick: e => askPop(e.currentTarget, { title: t('Opróżnić cały kosz?'), text: t('Wszystko w koszu ({0}) zniknie na zawsze. Zanim to zrobię, zapiszę kopię automatyczną.', items.length + orphans.length) + (miejsceJa ? ' ' + t('Wiadomości z Rozmowy zostają, bo leżą w domu.') : ''), ok: t('Opróżnij kosz na zawsze'), okClass: 'danger big' }, () => {
        if (storageOK && !makeBackup('przed usunięciem na zawsze', store.trash)) { jtoast(t('Nie udało się zrobić kopii przed usunięciem, więc nic nie usunąłem. Pamięć przeglądarki jest pełna: wyeksportuj Jaskinię albo usuń stare kopie.')); return; }
        store.trash = []; for (const n of orphanNotes()) delete store.notes[n.id]; persist(); draw(); jtoast(miejsceJa ? t('Opróżnione. Wiadomości z Rozmowy zostają w domu.') : t('Kosz jest pusty.'));
      }) }, icon('trash', 15), t('Opróżnij kosz…'))) : null);
  },
  dane(c, draw) {
    const out = h('div', { class: 'set-out' });
    const offer = (kind) => {
      const txt = exportText(kind, space), name = kind === 'all' ? `jaskinia-${new Date().toISOString().slice(0, 10)}.json` : `jaskinia-uklad-${slug(spaceName(space))}.json`;
      saveFile(name, txt).then(ok => { if (!ok) showText(); });
      function showText() {
        const ta = h('textarea', { class: 'jk-in set-ta', readonly: true, rows: 8, 'aria-label': t('Dane do skopiowania') });
        ta.value = txt;
        fill(out, h('p', { class: 'set-note', text: t('Ta przeglądarka nie pozwala tu zapisać pliku. Skopiuj tekst i wklej go na drugim urządzeniu w polu importu (albo zapisz jako plik .json).') }), ta,
          h('button', { class: 'btn', type: 'button', onclick: () => B.copyText(txt, t('Skopiowane')) }, icon('copy', 14), t('Kopiuj')));
        ta.focus(); ta.select();
      }
    };
    const inp = h('textarea', { class: 'jk-in set-ta', rows: 5, placeholder: t('Wklej tu tekst eksportu Jaskini…'), 'aria-label': t('Tekst do importu') });
    const file = h('input', { type: 'file', accept: '.json,application/json,text/plain', class: 'set-file', 'aria-label': t('Plik do importu') });
    const res = h('div', { class: 'set-out' });
    const tryImport = text => {
      let o;
      try { o = parseImport(text); } catch (err) { fill(res, h('p', { class: 'set-err', text: err.message })); return; }
      const d = o.data, n = o.kind === 'space' ? 1 : arr(d.spaces).length;
      fill(res, h('p', { class: 'set-note', text: o.kind === 'space' ? t('W środku: układ „{0}”.', d.name || '?') : t('W środku: cała Jaskinia, {0}.', tn(n, 'układ', 'układy', 'układów')) }),
        h('div', { class: 'set-acts' },
          h('button', { class: 'btn', type: 'button', onclick: () => { importAdd(o); fill(res); inp.value = ''; } }, icon('plus', 14), o.kind === 'space' ? t('Dodaj jako nową zakładkę') : t('Dodaj jako nowe zakładki')),
          o.kind === 'all' ? h('button', { class: 'btn warn', type: 'button', onclick: e => askPop(e.currentTarget, { text: t('Zastąpić całą Jaskinię importem? Obecny stan najpierw trafi do kopii automatycznych.'), ok: t('Zastąp'), okClass: 'warn' }, () => { importReplace(o); fill(res); inp.value = ''; }) }, icon('upload', 14), t('Zastąp całą Jaskinię')) : null));
    };
    file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; f.text().then(tryImport, () => fill(res, h('p', { class: 'set-err', text: t('Nie da się przeczytać tego pliku.') }))); file.value = ''; });
    return h('div', { class: 'set-body' },
      setCard(t('Eksport'), h('p', { class: 'set-note', text: t('Plik z układami, notatkami i zapisami. Na innym urządzeniu (albo po wyczyszczeniu przeglądarki) wczytasz go w imporcie. Modeli z Materiałów w nim nie ma: zostają w bibliotece tej przeglądarki, a ich pliki masz u siebie na dysku.') }),
        h('div', { class: 'set-acts' },
          h('button', { class: 'btn', type: 'button', onclick: () => offer('all') }, icon('download', 14), t('Cała Jaskinia')),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => offer('space') }, icon('download', 14), t('Tylko „{0}”', spaceName(space)))), out),
      setCard(t('Import'), h('div', { class: 'set-acts' }, h('label', { class: 'btn ghost set-filel' }, icon('upload', 14), t('Wybierz plik…'), file)),
        inp, h('div', { class: 'set-acts' }, h('button', { class: 'btn ghost', type: 'button', onclick: () => tryImport(inp.value) }, t('Sprawdź wklejony tekst'))), res));
  },
  skroty() {
    const k = (keys, what) => h('tr', null, h('td', null, keys.map((x, i) => [i ? ' ' : null, h('kbd', { text: x })])), h('td', { text: what }));
    return h('div', { class: 'set-body' },
      setCard(t('Klawiatura'), h('table', { class: 'set-keys' }, h('tbody', null,
        k(['Ctrl', 'Z'], t('cofnij zmianę układu')), k(['Ctrl', 'Shift', 'Z'], t('ponów')), k(['Ctrl', 'S'], t('zapisz układ na ekranie')), k(['Ctrl', ','], t('ustawienia')),
        k(['Ctrl', 'Spacja'], t('okno pod myszą na cały ekran i z powrotem')), k(['Esc'], t('wróć do układu; przerwij przeciąganie')), k(['F2'], t('zmień nazwę okna')),
        k(['Ctrl', t('kółko')], t('przybliż zawartość okna (na ścianie: widok)'))))),
      setCard(t('Ściana'), h('table', { class: 'set-keys' }, h('tbody', null,
        k([t('przeciągnij kartę')], t('przenieś (na dotyku: przytrzymaj chwilę)')), k([t('przeciągnij puste')], t('zaznacz kilka kart ramką (palcem: przesuń widok)')), k([t('środkowy przycisk')], t('przesuń widok')), k([t('kółko')], t('przybliż widok (albo przesuń: Ustawienia → Zachowanie)')),
        k(['Shift', t('przeciągnij puste')], t('dodaj karty ramką do zaznaczenia')), k(['Shift', t('klik')], t('dodaj kartę do zaznaczenia')), k([t('bok albo róg zaznaczonej karty')], t('zmień jej rozmiar (widać to po kursorze)')), k([t('dwuklik na karcie')], t('karta projektu na 90% ekranu; Esc wraca')),
        k([t('dwuklik na pustym')], t('nowa notatka')), k(['0'], t('pokaż wszystko')), k(['+', '−'], t('przybliż, oddal')), k([t('strzałki')], t('przesuń zaznaczone karty'))))),
      setCard(t('Jak w Blenderze i Photoshopie'), h('table', { class: 'set-keys' }, h('tbody', null,
        k(['N'], t('panel z kartą zaznaczonego projektu z prawej strony okna (Mapa, Kataster, Spis, Puls, Ściana, Gra); drugie N chowa')),
        k(['T'], t('lewy panel tam, gdzie okno go ma (Ściana, Kataster, Rozmowa)')),
        k(['F'], t('na ścianie: przybliż zaznaczone na całe okno (bez zaznaczenia: wszystko)')),
        k(['Home'], t('pokaż wszystko')),
        k(['Shift', 'A'], t('na ścianie: dodaj (notatka, ramka) tam, gdzie jest kursor')),
        k(['F2'], t('zmień nazwę: zaznaczonej ramki, a bez niej okna')),
        k(['Spacja', t('przeciągnij')], t('przesuń widok (ściana, Przestrzeń)')),
        k(['Ctrl', 'Spacja'], t('okno pod myszą na cały ekran i z powrotem')),
        k(['F11'], t('pełny ekran przeglądarki; wychodzi się z niego też F11. Guzik w pasku robi to samo, a wychodzi się Esc')),
        k(['Ctrl', '.'], t('zostaw słowo agentom przy tym, na co patrzysz'))))),
      setCard(t('Okna'), h('table', { class: 'set-keys' }, h('tbody', null,
        k([t('pasek okna')], t('przenieś okno; upuść przy krawędzi innego albo na środku')), k([t('dwuklik na pasku')], t('na cały ekran')),
        k([t('okno do krawędzi pulpitu')], t('zajmuje połowę, a w rogu ćwiartkę; następne bierze to, co zostało')), k([t('miejsce, gdzie stykają się dwa okna pulpitu')], t('rusza oba naraz; z klawiszem Shift tylko jedno')),
        k([t('szczelina')], t('zmień proporcje; dwuklik wyrównuje')), k([t('prawy klik')], t('menu okna albo zakładki')),
        k([t('środkowy przycisk')], t('przesuń treść okna')), k([t('guzik przy krawędzi')], t('przywróć okno wyniesione za krawędź; prawy klik: zapomnij'))))));
  },
  o() {
    let bytes = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('jaskinia:')) bytes += (localStorage.getItem(k) || '').length * 2; } } catch { /* no storage */ }
    const C = D.estate.coverage, T = D.estate.totals;
    return h('div', { class: 'set-body' },
      setCard(t('Dane'), h('ul', { class: 'set-facts' },
        h('li', null, h('span', { text: t('dane repozytoriów') }), h('b', { text: when(SNAP) })),
        h('li', null, h('span', { text: t('pokrycie') }), h('b', { text: `${C.collected}/${C.expected} repo` })),
        h('li', null, h('span', { text: t('razem') }), h('b', { text: `${fmt(T.commits)} commitów · ${T.branches} gałęzi` })),
        h('li', null, h('span', { text: t('zapis Jaskini w tej przeglądarce') }), h('b', { text: storageOK ? `${Math.round(bytes / 1024)} KB` : t('niedostępny') })))),
      setCard(t('Gdzie to wszystko jest'), h('p', { class: 'set-note', text: (miejsceJa ? t('Układy, notatki, zapisy, kopie i kosz są w tej przeglądarce i w domu (po wejściu właściciela). Materiały są w tej przeglądarce, a te, które zostawisz w domu, także tam.') : t('Układy, notatki, zapisy, kopie, kosz i Materiały są tylko w tej przeglądarce, na tym urządzeniu. Nigdzie ich nie wysyłam.'))
          + ' ' + t('Kilka kart Jaskini naraz scala swoje zmiany. Żeby przenieść Jaskinię, użyj eksportu (bez modeli). Dane o projektach strona czyta przy otwarciu: z GitHuba przez Miejsce i z pliku faktów; odświeżają się same.') })),
      setCard(t('Wersja'), h('ul', { class: 'set-facts' },
        h('li', null, h('span', { text: t('wersja') }), h('b', { text: 'Jaskinia ' + VER })),
        h('li', null, h('span', { text: t('wydana') }), h('b', { text: builtShort() })),
        h('li', null, h('span', { text: t('działa jako') }), h('b', { text: t(PLACE_NAME[PLACE]) }))),
        h('p', { class: 'set-note', text: PLACE === 'plik' ? t('To plik na tym urządzeniu: nowa wersja Jaskini to nowy plik. Twój zapis zostaje w przeglądarce, ale jeśli nowa kopia go nie widzi, przenieś go eksportem i importem.') : PLACE === 'claude' ? t('Jaskinia działa w claude.ai: nowa wersja pojawia się pod tym samym linkiem.') : t('Jaskinia działa na Twoim serwerze.') })));
  },
};
function zoomSlider(draw) {
  const v = Math.round(prefs.cz * 100);
  const out = h('output', { text: v + '%' });
  const r = h('input', { type: 'range', min: 60, max: 180, step: 5, value: v, 'aria-label': t('Powiększenie treści okien') });
  r.addEventListener('input', () => { out.textContent = r.value + '%'; });
  r.addEventListener('change', () => { setPref('cz', +r.value / 100); draw(); });
  return h('div', { class: 'set-range' }, r, out, v !== 100 ? h('button', { class: 'jk-tb', type: 'button', onclick: () => { setPref('cz', 1); draw(); } }, '100%') : null);
}
const slug = s0 => String(s0).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'uklad';
/* offer a file: the artifact's downloads capability, a plain download on Jozz's own hosting, else false (show the text) */
async function saveFile(name, text) {
  try {
    const dl = B.cap && B.cap.downloads;
    if (dl && dl.save) { await dl.save({ filename: name, data: text }); jtoast(t('Plik gotowy: {0}', name)); return true; }
  } catch (err) { if (err && err.code === 'declined') return true; }
  if (B.HOSTED) {
    try {
      const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name, style: { display: 'none' } });
      document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      return true;
    } catch { return false; }
  }
  return false;
}
/* a note from a file or a copy comes without the tools it was given to: he gives a note by hand, a file does not (Neon, 23 Dec) */
const notatkaZPliku = n => { if (typeof n === 'string') return { text: n, upd: Date.now() }; const { okna: _, ...x } = obj(n); return x; };
function importAdd(o) {
  const d = o.data;
  const list = o.kind === 'space' ? [{ name: d.name, preset: d.preset, purpose: d.purpose, L: d.L, views: d.views }] : arr(d.spaces).map(sp => ({ ...sp, views: d.views }));
  for (const [id, n] of Object.entries(obj(d.notes))) if (!store.notes[id]) store.notes[id] = notatkaZPliku(n);
  let last = null; const dodane = [], nowe = new Map(); // nowe: the tab in the file, the tab it became here
  for (const sp of list) {
    const L0 = clone(sp.L);
    if (!validLayout(L0, TYPES)) continue;
    const nl = remapLayout(L0, new Set(), obj(sp.views));
    for (const w of Object.values(nl.wins)) if (w.type === 'notatki') ensureNoteWin(store, w);
    const s0 = { id: uid('u'), name: uniqueName(sp.name || t('Import')), preset: PRESETS[sp.preset] ? sp.preset : null, purpose: sp.purpose || '', L: nl };
    store.spaces.push(s0); dodane.push(s0); if (sp.id) nowe.set(sp.id, s0.id); last = s0;
  }
  for (const s0 of dodane) glOsobno(s0.L, d, nowe, null); // the desks lying on a desk come with it, and a picture leads to the tab that came in the same file
  const added = dodane.length;
  if (o.kind === 'all' && Array.isArray(d.saved)) for (const x of d.saved) if (x && x.id && !store.saved.some(y => y.id === x.id)) store.saved.push(x);
  persist();
  if (last) setSpace(last.id);
  jtoast(added ? t('Dodane z importu: {0}.', tn(added, 'układ', 'układy', 'układów')) : t('W imporcie nie było żadnego układu, który da się odczytać.'));
}
function importReplace(o) {
  const before = makeBackup('przed importem');
  if (storageOK && !before) return noCopy();
  const d = o.data;
  for (const [id, n] of Object.entries(obj(d.notes))) store.notes[id] = notatkaZPliku(n);
  store.spaces = arr(d.spaces); store.cur = d.cur; if (R[d.sel]) store.sel = d.sel;
  Object.assign(store.views, obj(d.views));
  if (Array.isArray(d.saved)) for (const x of d.saved) if (x && x.id && !store.saved.some(y => y.id === x.id)) store.saved.push(x);
  rebuildAll();
  jtoast(t('Jaskinia wczytana z importu.'), before ? { label: t('Cofnij'), act: () => restoreBackup(before.id, true) } : null);
}
