/* ---------- „Rzecz”: any thing of the house, in a window (23 Dec 2026, Opus Code) ----------
   A link must have somewhere to land. The house holds thirty-some kinds of things and the face had windows for six of them; for the rest
   there was a page of plain text in another tab. This one window shows any of them, also a kind that somebody invents tomorrow: what it says,
   its picture, what it points at and what points at it, its versions. Everything in it that is a thing is a link, so he (and an agent with
   a browser) can walk through the whole house from any point of it. An older version is a page of its own, with the way back to today. */
ICONS.t_rzecz = 'M8 1.8l5.6 3.1v6.2L8 14.2l-5.6-3.1V4.9z M2.6 5L8 8l5.4-3 M8 8v6';
const RZ1_NAZWY = { slowo: 'słowo', kanal: 'kanał', siedlisko: 'praca', gosc: 'narzędzie', repo: 'projekt', projekt: 'projekt', wersja: 'wersja gry', zdolnosc: 'zdolność domu', drogowskaz: 'drogowskaz', obszar: 'obszar domu', uczestnik: 'mieszkaniec', propozycja: 'propozycja', prosba: 'prośba', plik: 'plik', galaz: 'gałąź', wiedza: 'wiedza', widok: 'widok', rodzina: 'rodzina projektów', ksztalt: 'rodzaj rzeczy', punkt: 'punkt zapisu', pokretlo: 'pokrętło', wartosc: 'ustawienie', relacja: 'relacja', zestaw: 'zestaw ustawień', chwila: 'chwila', wiadomosc: 'wiadomość', miara: 'miara' };
const rz1Rodzaj = r => t(RZ1_NAZWY[linkRodzaj(r)] || linkRodzaj(r).replace(/_/g, ' '));
const RZ1_GLOWNE = ['tresc', 'opis', 'pytanie', 'odpowiedz', 'jak', 'dowod', 'powod'], RZ1_POMIN = new Set(['nazwa', 'obraz', 'stan', 'kod', 'karta']);
const rz1Id = v => typeof v === 'string' && GOSC_ID.test(v);
/* the thing in a window of its own: the one that already shows it, else the one that is not kept at something (an address from outside), else a new one */
function oknoRzeczy(a, { rzecz = null, brak = null, okno = null } = {}) {
  const st = { rzecz: a.id, wersja: a.wersja || null, nazwa: rzecz ? lstr(rzecz.tytul, 60) : '', ...(brak !== null ? { brak } : {}) };
  const jest = okno || allIds().find(id => L.wins[id].type === 'rzecz' && L.wins[id].st.rzecz === a.id) || allIds().find(id => L.wins[id].type === 'rzecz');
  if (!jest) return openWinOfType('rzecz', { fresh: true, w: 0.46, h: 0.78, st });
  const w = L.wins[jest], byla = w.st.rzecz && (w.st.rzecz !== st.rzecz || (w.st.wersja || null) !== st.wersja) ? { rzecz: w.st.rzecz, wersja: w.st.wersja || null, nazwa: w.st.nazwa || '' } : null;
  const droga = byla ? [...arr(w.st.droga), byla].slice(-20) : arr(w.st.droga);
  commit(t('rzecz: {0}', st.nazwa || a.id.slice(0, 6)), () => { delete w.st.brak; Object.assign(w.st, st, { droga }); });
  return okno ? jest : naWierzch(jest);
}
function rz1Link(id, nazwa) {
  const n = rzNazwa(id), s = RZ.slowa.get(id);
  return h('a', { class: 'jk-a tu', href: linkPelny('/rzecz/' + id) }, icon('link', 12), h('span', { text: nazwa || (n ? n.nazwa : s ? rzAutor(s).imie + ': ' + String(s.cechy.tresc).replace(/\s+/g, ' ').slice(0, 60) : t('rzecz {0}', id.slice(0, 6))) }));
}
/* a model of his in the house is seen, not described (Fable's hand, 24 Dec: a link to his Blockbench frame led to the name of its bytes and to
   „application/octet-stream”). The stage and the loading are those of „Materiały”. A file in the house is one file: what a model needs beside it is named */
const rz1Model = (r, cechy) => linkRodzaj(r) === 'plik' && MAT_MODEL.test(String(cechy.nazwa || ''));
function rz1Podglad(id, nazwa) { // one element for as long as the window shows this file: the window reads the thing again, the picture stays
  const msg = h('p', { class: 'jk-sub', text: t('Wczytuję {0}…', nazwa) }), host = h('div', { class: 'rz1-m' }, msg); let S = null, zyje = true;
  (async () => {
    const o = await fetch(linkPelny('/api/srodowisko/bajty?rzecz=' + id), { signal: AbortSignal.timeout(60000) }); if (!o.ok) throw new Error(t('Model nie przyszedł z domu ({0}).', o.status));
    const { object, missing } = await matLoad({ kind: 'model', name: nazwa, main: { name: nazwa, blob: await o.blob() }, deps: [] }); if (!zyje) { swDispose(object); return; }
    S = window.__jkStage = swStage(host); S.set(matGround(matWrap(object, { name: nazwa })));
    msg.textContent = missing.length ? t('Ten model potrzebuje jeszcze plików obok: {0}.', missing.slice(0, 4).join(', ')) : t('Przeciągnij: obrót · kółko: bliżej i dalej');
  })().catch(err => { if (zyje) msg.textContent = t('Nie dało się pokazać {0}: {1}', nazwa, bezSieci(err).slice(0, 160)); });
  return { host, koniec: () => { zyje = false; if (S) S.dispose(); S = null; } };
}
async function rz1DoMaterialow(id, nazwa) { const w = await matWez([{ id, nazwa }], () => {}), m = matSay(w, null); if (m) showMaterial(m); else if (w.nie.length) jtoast(t('Nie przyszły z domu: {0}.', nazwa), null, 9000); }
function renderRzecz(box, c) {
  const st = c.win.st, root = h('div', { class: 'rz1' }); let zywe = true, r = null, pelna = null, podglad = null;
  box.append(root);
  if (!st.rzecz) { rz1Pusta(root, c); return; }
  fill(root, h('p', { class: 'jk-sub', text: t('Czytam z domu…') }));
  const czytaj = () => rzGet('/api/srodowisko/rzecz?historia=30&id=' + st.rzecz).then(async ({ status, d }) => {
    if (!zywe) return;
    pelna = d; r = d && d.rzecz || null;
    if (!r) { rz1Brak(root, c, status); return; }
    let cechy = r.cechy, dawna = null;
    if (st.wersja && st.wersja !== r.wersja) { const w = await rzGet('/api/srodowisko/wersja?id=' + r.id + '&akt=' + st.wersja); if (!zywe) return; dawna = w.d && w.d.wersja || null; if (dawna) cechy = dawna.cechy; }
    if (r.tytul && lstr(r.tytul, 60) !== st.nazwa) { st.nazwa = lstr(r.tytul, 60); c.save(); }
    if (r.rodzaj === 'gosc/1' || r.rodzaj === 'siedlisko/1') readGuests();
    rysuj(cechy, dawna);
  }).catch(err => { if (zywe) fill(root, h('p', { class: 'jk-empty', text: t('Dom nie odpowiedział ({0}).', bezSieci(err).slice(0, 80)) }), h('p', null, h('button', { class: 'btn', type: 'button', onclick: czytaj }, icon('reset', 13), t('Spróbuj jeszcze raz')))); });
  function rysuj(cechy, dawna) {
    const kto = u => rzAutor({ cechy: {}, utworzyl: u }).imie, kiedy = iso => rzKiedy(iso), top = root.scrollTop, idy = new Set();
    const wart = v => {
      if (rz1Id(v)) { idy.add(v); return [rz1Link(v)]; }
      if (Array.isArray(v)) return v.length ? v.slice(0, 40).flatMap((x, i) => [...(i ? [document.createTextNode(rz1Id(x) || rz1Id(v[i - 1]) ? ' ' : ', ')] : []), ...wart(x)]) : [document.createTextNode('—')];
      if (v === true || v === false) return [document.createTextNode(v ? t('tak') : t('nie'))];
      if (v !== null && typeof v === 'object') return [h('details', null, h('summary', { text: t('dane ({0} znaków)', JSON.stringify(v).length) }), h('pre', { text: JSON.stringify(v, null, 2).slice(0, 20000) }))];
      return /^\d{4}-\d\d-\d\dT[\d:.]+Z?$/.test(String(v)) ? [document.createTextNode(new Date(v).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { dateStyle: 'medium', timeStyle: 'short' }))] : zLinkami(String(v));
    };
    const plik = linkRodzaj(r) === 'plik', model = !dawna && rz1Model(r, cechy), klucz = model ? r.id + '@' + r.wersja : null; // the bytes of an older version are not given by its name, so that one keeps its words only
    if ((podglad && podglad.klucz) !== klucz) { if (podglad) podglad.koniec(); podglad = klucz ? { klucz, ...rz1Podglad(r.id, String(cechy.nazwa)) } : null; }
    // what a file holds is its bytes: their name, kind and count are for the machine, a person gets the size beside the name
    const glowne = RZ1_GLOWNE.filter(k => typeof cechy[k] === 'string' && cechy[k].trim() && !(plik && k === 'tresc')), reszta = Object.keys(cechy).filter(k => !glowne.includes(k) && !RZ1_POMIN.has(k) && !(plik && ['tresc', 'typ', 'rozmiar'].includes(k)) && cechy[k] !== null && cechy[k] !== '');
    const obraz = pracaObrazOk(cechy.obraz) ? cechy.obraz : linkRodzaj(r) === 'plik' && /^image\/(png|jpeg|webp|gif)$/.test(cechy.typ || '') ? linkPelny('/api/srodowisko/bajty?rzecz=' + r.id) : null;
    const wideo = linkRodzaj(r) === 'plik' && /^video\/(mp4|webm)$/.test(cechy.typ || '') ? linkPelny('/api/srodowisko/bajty?rzecz=' + r.id) : null;
    const otw = (!dawna || linkRodzaj(r) === 'siedlisko') && RZECZ_OTWIERA[linkRodzaj(r)] ? (q, b) => rzeczOtworz(linkRodzaj(q), q, b) : null, a = { id: r.id, nazwa: r.tytul, wersja: dawna ? st.wersja : null };
    const wsk = arr(pelna.wskazuja).filter(x => x && rz1Id(x.od)), hist = arr(pelna.historia).slice().sort((x, y) => y.akt - x.akt), droga = arr(st.droga);
    wsk.forEach(x => idy.add(x.od));
    fill(root,
      h('div', { class: 'rz1-g' },
        droga.length ? h('button', { class: 'jk-tb', type: 'button', title: t('Wstecz: {0}', droga[droga.length - 1].nazwa || ''), 'aria-label': t('Wstecz'), onclick: () => { const p = droga[droga.length - 1]; commit(t('rzecz: wstecz'), () => { Object.assign(st, { rzecz: p.rzecz, wersja: p.wersja, nazwa: p.nazwa, droga: droga.slice(0, -1) }); }); c.rerender(); } }, icon('arrowL', 14)) : null,
        h('span', { class: 'rz1-r', text: rz1Rodzaj(r) + (r.odlozone ? ' · ' + t('odłożona') : '') }),
        h('span', { class: 'rz1-sp' }),
        otw ? h('button', { class: 'btn mini hot', type: 'button', onclick: async () => { if (!await otw(r, { id: r.id, wersja: a.wersja, miejsce: [] })) jtoast(t('Tego nie da się tu otworzyć inaczej niż w tym oknie.')); } }, t('Otwórz')) : null,
        h('button', { class: 'btn mini', type: 'button', onclick: () => otworzRozmowePrzy(r) }, icon('t_rozmowa', 12), t('Rozmowa')),
        h('button', { class: 'btn mini', type: 'button', onclick: () => kopiujLink(a) }, icon('link', 12), t('Kopiuj link'))),
      dawna ? h('p', { class: 'rz1-d' }, t('Dawna wersja: {0}, {1}.', kto(dawna.kto), kiedy(dawna.kiedy)), ' ', h('button', { class: 'btn mini', type: 'button', onclick: () => oknoRzeczy({ id: r.id }, { rzecz: r, okno: c.id }), text: t('Pokaż dzisiejszą') })) : st.wersja && st.wersja !== r.wersja ? h('p', { class: 'rz1-d', text: t('Dom nie ma już tej dawnej wersji; to jest dzisiejsza.') }) : null,
      linkRodzaj(r) === 'slowo' ? null : h('h2', { text: String(cechy.nazwa || r.tytul || '').slice(0, 200) }),
      h('p', { class: 'rz1-k', text: t('{0}, {1}', kto(r.utworzyl), kiedy(r.utworzono)) + (r.numer > 1 ? ' · ' + t('zmienione {0} przez: {1}', kiedy(r.zmieniono), kto(r.zmienil)) : '') + (plik ? (model ? ' · ' + t('model 3D') : '') + (Number(cechy.rozmiar) > 0 ? ' · ' + oknoRozmiar(Number(cechy.rozmiar)) : '') : '') }),
      podglad ? podglad.host : null,
      plik && !dawna ? h('p', null, model ? h('button', { class: 'btn mini hot', type: 'button', onclick: () => rz1DoMaterialow(r.id, String(cechy.nazwa)) }, icon('t_materialy', 12), t('Weź do Materiałów')) : null, model ? ' ' : null, h('a', { class: 'btn mini', href: linkPelny('/api/srodowisko/bajty?rzecz=' + r.id), download: String(cechy.nazwa || 'plik') }, t('Pobierz plik'))) : null,
      obraz ? h('img', { class: 'rz1-o', src: obraz, alt: t('Obraz: {0}', r.tytul || ''), decoding: 'async' }) : null,
      wideo ? h('video', { class: 'rz1-o', src: wideo, controls: true, playsinline: true, loop: true, muted: true, preload: 'metadata', 'aria-label': t('Klip: {0}', r.tytul || '') }) : null,
      ...glowne.map(k => h('div', { class: 'rz1-t' }, glowne.length > 1 && k !== 'tresc' && k !== 'opis' ? h('b', { text: k.replace(/_/g, ' ') + ': ' }) : null, rzTresc(cechy[k]))),
      reszta.length || typeof cechy.stan === 'string' ? h('dl', { class: 'rz1-c' }, ...(typeof cechy.stan === 'string' ? ['stan', ...reszta] : reszta).flatMap(k => [h('dt', { text: k.replace(/_/g, ' ') }), h('dd', null, ...wart(cechy[k]))])) : null,
      wsk.length ? h('section', null, h('h3', { text: t('Prowadzą do niej ({0})', wsk.length) }), h('div', { class: 'rz1-l' }, ...wsk.slice(0, 40).map(x => rz1Link(x.od)))) : null,
      hist.length > 1 ? h('section', null, h('h3', { text: t('Wersje ({0})', r.numer || hist.length) }), h('div', { class: 'rz1-l' }, ...hist.slice(0, 30).map((x, i) => h('button', { class: 'rz1-w' + ((st.wersja || r.wersja) === x.akt ? ' on' : ''), type: 'button', onclick: () => oknoRzeczy({ id: r.id, wersja: i ? x.akt : null }, { rzecz: r, okno: c.id }) }, h('b', { text: String(x.numer) }), ' ' + kto(x.kto) + ', ' + kiedy(x.kiedy))))) : null,
      h('p', { class: 'rz1-a' }, h('a', { href: linkPelny('/rzecz/' + r.id + '?tekst=1'), target: '_blank', rel: 'noopener', text: t('to samo jako tekst dla agenta') })));
    root.scrollTop = top;
    if ([...idy].some(x => !rzNazwa(x) && !RZ.pytane.has(x))) { const po = () => { RZ.rysuj.delete(po); if (zywe && r) rysuj(cechy, dawna); }; RZ.rysuj.add(po); rzDoczytajNazwy([...idy]); }
  }
  let akt = 0; const naAkt = () => { if (akt || document.hidden) return; akt = setTimeout(() => { akt = 0; if (zywe && !document.hidden) czytaj(); }, 2500); };
  document.addEventListener('jk:akt', naAkt);
  c.onDispose(() => { zywe = false; clearTimeout(akt); if (podglad) podglad.koniec(); document.removeEventListener('jk:akt', naAkt); });
  czytaj(); rzUczestnicy();
}
function rz1Brak(root, c, status) {
  const wl = miejsceJa === true;
  fill(root, h('h2', { text: status === 404 ? t('Tej rzeczy tu nie widać') : t('Dom nie oddał tej rzeczy') }),
    h('p', { class: 'jk-sub', text: status === 404 ? (wl ? t('Nie ma jej w domu albo link jest ucięty.') : t('Nie ma jej w domu albo leży w miejscu zamkniętym dla gości. Jeśli to Twoja Jaskinia, wejdź jako właściciel, a link zadziała.')) : t('Spróbuj za chwilę ({0}).', status || t('brak połączenia')) }),
    h('p', null, h('button', { class: 'btn', type: 'button', onclick: () => c.rerender() }, icon('reset', 13), t('Spróbuj jeszcze raz')), ' ', wl ? null : h('button', { class: 'btn', type: 'button', onclick: () => openWinOfType('ustawienia', { free: true, w: 0.5, h: 0.8 }) }, t('Wejście właściciela…'))));
}
/* the window without a thing: a link can be put in, and below stand the things that changed last */
function rz1Pusta(root, c) {
  const pole = h('input', { class: 'jk-in', type: 'text', placeholder: t('Wklej link do rzeczy'), 'aria-label': t('Wklej link do rzeczy') });
  const idz = () => { const v = pole.value.trim(), a = ADR.czytajLink(v, location.href) || ADR.czytajOgon(v); if (a) rzeczZAdresu(ADR.ogon(a)); else if (v) jtoast(t('To nie jest link do rzeczy w Jaskini.')); };
  pole.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); idz(); } });
  pole.addEventListener('paste', () => setTimeout(() => { if (ADR.czytajLink(pole.value.trim(), location.href)) idz(); }, 0));
  const lista = h('div', { class: 'rz1-l' }, h('span', { class: 'jk-sub', text: t('Czytam z domu…') }));
  fill(root, h('h2', { text: t('Która rzecz?') }), h('p', null, pole), h('h3', { text: t('Ostatnie prace i słowa') }), lista);
  Promise.all([praceCzytaj(), rzCzytaj(), readGuests()]).then(() => {
    const l = [...praceLista().map(p => ({ id: p.id, k: p.kiedy, n: p.nazwa })), ...[...RZ.slowa.values()].map(s => ({ id: s.id, k: Date.parse(s.utworzono), n: null }))].sort((x, y) => y.k - x.k).slice(0, 24);
    fill(lista, ...(l.length ? l.map(x => rz1Link(x.id, x.n)) : [h('span', { class: 'jk-sub', text: t('Jeszcze nic tu nie ma.') })]));
  }).catch(() => fill(lista, h('span', { class: 'jk-sub', text: t('Dom nie odpowiedział.') })));
}
Object.assign(TYPES, {
  rzecz: { group: 'all', key: 'rzecz', live: true, liveKey: st => ['rzecz', (st && st.rzecz || '') + '@' + (st && st.wersja || '')], fill: true, name: 'Rzecz', glyph: 't_rzecz', nazwa: w => (w.st && w.st.rzecz ? w.st.nazwa || null : null),
    desc: 'Dowolna rzecz z domu pod jednym linkiem: co mówi, kto ją zrobił, do czego prowadzi i co prowadzi do niej.', render: renderRzecz },
});
document.head.append(h('style', { id: 'rz1-styl', text: `
.rz1{height:100%;overflow:auto;padding:14px 18px 24px;font-size:14px;line-height:1.5;color:var(--ink)}.rz1 h2{font-size:19px;line-height:1.25;margin:8px 0 2px;overflow-wrap:anywhere}.rz1 h3{font-size:12px;letter-spacing:.05em;text-transform:uppercase;color:var(--ink-3);margin:20px 0 6px;font-weight:600}
.rz1-g{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.rz1-r{font-size:12px;color:var(--ink-3)}.rz1-sp{flex:1}.rz1-k{color:var(--ink-3);font-size:12.5px;margin:2px 0 10px}.rz1-d{background:color-mix(in srgb,var(--hand) 12%,transparent);border-radius:6px;padding:6px 10px;margin:10px 0 0}
.rz1-m{position:relative;height:min(56vh,460px);min-height:230px;margin:10px 0;border:1px solid var(--rule);border-radius:8px;overflow:hidden;background:var(--ground-2)}.rz1-m p{position:absolute;left:12px;bottom:8px;margin:0;z-index:1;pointer-events:none}
.rz1-o{display:block;max-width:100%;max-height:340px;border-radius:8px;border:1px solid var(--rule);margin:8px 0}.rz1-t{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 10px;max-width:78ch}
.rz1-c{display:grid;grid-template-columns:minmax(90px,max-content) minmax(0,1fr);gap:4px 14px;margin:12px 0 0}.rz1-c dt{color:var(--ink-3)}.rz1-c dd{margin:0;overflow-wrap:anywhere}.rz1-c pre{white-space:pre-wrap;font-size:12px;max-height:320px;overflow:auto;background:var(--ground-2);padding:8px;border-radius:6px}
.rz1-l{display:flex;flex-wrap:wrap;gap:6px}.rz1-w{all:unset;cursor:pointer;font-size:12.5px;padding:2px 8px;border-radius:5px;background:var(--plate);color:var(--ink-2)}.rz1-w:hover{background:var(--plate-2)}.rz1-w.on{outline:1px solid var(--hand);color:var(--ink)}.rz1-w:focus-visible{outline:2px solid var(--hand)}
.rz1-a{margin-top:22px;font-size:12px}.rz1-a a{color:var(--ink-3)}` }));
