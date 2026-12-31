/* ---------- „Próby do oceny”, a tab of „Co nowego” (31 Dec 2026, Fable's helper) ----------
   Agents lay short recordings in Rozmowa, each with a word to him: what it is, what is missing, one question. He judges them by eye, and between our other talk they were hard to find.
   No new kind and no field in the house: a trial is known from the word itself (the rule below), and its state from what he said after it.
   Cost: the words are those the page already holds (RZ, 55c-rozmowa.js). The house is asked only about a file never seen in this browser, once: its type and the print of its bytes, about 7 rows.
   With the print in the address the browser keeps the clip for good, so opening the window again does not bring it from the house again. */
const KEY_CP_PLIKI = 'jaskinia:co-nowego:pliki', CP_DNI = 14 * 864e5, CP_OCENIONE = 8, CP_PYTAN = 60;
const CP = { otworz: false, pliki: null, pytane: new Set(), rozwiniete: new Set() };

/* <proby-regula> (worker/proby-do-oceny.test.mjs runs this part by itself)
   A trial: a word of somebody else that carries a picture or a film (`pliki`) and calls the owner (cecha `wola`), begins with his name, or starts a thread whose name ends with „(próba…)”.
   A drawing written as text is a chart, not a trial. A file whose type is not known counts; one known to be a model or a sound does not.
   Whom his word judges: every trial on the way up from it through the answers, so a correction laid as an answer to an earlier trial closes both, and two trials side by side wait each for its own.
   A word that answers no trial, said later in the same matter, closes those that stood there before it. A reaction judges only the very word it lies at */
const cpZwrot = imie => { const i = imie.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`^[^\\p{L}\\p{N}@]*(?:@${i}|(?:do|dla)\\s+@?${i}|${i}\\p{L}*\\s*[,:!.—–-])`, 'iu'); };
const cpMedium = typ => typ == null || /^(?:image|video)\//.test(typ);
/* the name of the thread: { tytul, proba: it is marked as a trial, znak: what its author says of it, „porażka” or „krok”, or '' } */
function cpNazwa(watek) {
  const w = typeof watek === 'string' ? watek.trim() : '', m = /\s*\(próba(?:\s*:\s*([^()]*?))?\s*\)\s*$/iu.exec(w), znak = m && m[1] ? m[1].toLowerCase() : '';
  return { tytul: m ? w.slice(0, m.index) : w, proba: !!m, znak: znak === 'porażka' || znak === 'krok' ? znak : '' };
}
/* „Jedno pytanie: …” is a paragraph of its own: it stands on the card unfolded, and the rest is without it */
function cpPytanie(tresc) {
  const m = /(?:^|\n)[ \t]*\**Jedno pytanie:\**\s*([\s\S]*?)(?=\n[ \t]*\n|\n[ \t]*\**(?:Co to jest|Czego tu nie ma|Co jest gorsze)[^:\n]*:|$)/iu.exec(tresc), p = m ? m[1].trim() : '';
  return p ? { pytanie: p, reszta: (tresc.slice(0, m.index) + tresc.slice(m.index + m[0].length)).trim() } : { pytanie: '', reszta: tresc };
}
/* the text as it stands on the card: his own name at the beginning says nothing to him here, and empty lines take the place of words */
function cpOpis(tresc, imie) {
  const i = imie.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), x = tresc.replace(new RegExp(`^\\s*(?:@${i}(?!\\p{L})|${i}\\p{L}*(?=\\s*[,:!.—–-]))[\\s,:!.—–-]*`, 'iu'), '').replace(/\n\s*\n/g, '\n').trim();
  return x && x[0].toUpperCase() + x.slice(1);
}
function cpProby({ slowa, tematy, jego, wolaJego, imie, typ, od = '' }) {
  const wg = new Map(slowa.map(s => [s.id, s])), lista = x => (Array.isArray(x) ? x : []), jest = s => typeof s.cechy.usuniete !== 'string', zwrot = cpZwrot(imie), proby = new Map(), ogolne = new Set();
  const naCo = s => { const r = s.cechy.odpowiada_na || lista(s.cechy.dotyczy)[0]; return (r !== s.id && wg.get(r)) || null; };
  for (const s of slowa) {
    if (s.cechy.reakcja === true || !jest(s) || jego(s)) continue;
    const pliki = lista(s.cechy.pliki).filter(x => typeof x === 'string' && /^[0-9a-z]{26}$/.test(x) && cpMedium(typ(x)));
    if (pliki.length && (lista(s.cechy.wola).some(wolaJego) || zwrot.test(s.cechy.tresc) || cpNazwa(s.cechy.watek).proba)) proby.set(s.id, { s, pliki, odp: [], znaki: [], dalej: null });
  }
  for (const x of [...slowa].sort((a, b) => (a.utworzono < b.utworzono ? -1 : 1))) {
    if (!jego(x) || !jest(x)) continue;
    if (x.cechy.reakcja === true) { proby.get(x.cechy.odpowiada_na)?.znaki.push(x); continue; }
    const byly = new Set([x.id]); let p = naCo(x), trafil = false;
    while (p && !byly.has(p.id)) { byly.add(p.id); if (proby.has(p.id)) { proby.get(p.id).odp.push(x); trafil = true; } p = naCo(p); }
    if (!trafil) ogolne.add(x.id);
  }
  for (const m of tematy) for (const x of m) if (ogolne.has(x.id)) for (const s of m) { const p = proby.get(s.id); if (p && s.utworzono < x.utworzono && (!p.dalej || x.utworzono < p.dalej.utworzono)) p.dalej = x; }
  const czekaja = [], ocenione = [];
  for (const p of proby.values()) {
    if (p.s.utworzono < od) continue;
    if (p.odp.length || p.znaki.length) p.dalej = null; // he spoke to this very one: that is shown
    const o = [...p.odp, ...p.znaki, ...(p.dalej ? [p.dalej] : [])]; p.kiedy = o.reduce((k, x) => (x.utworzono > k ? x.utworzono : k), '');
    (o.length ? ocenione : czekaja).push(p);
  }
  const odNajnowszej = k => (a, b) => (k(a) < k(b) ? 1 : k(a) > k(b) ? -1 : a.s.utworzono < b.s.utworzono ? 1 : -1);
  return { czekaja: czekaja.sort(odNajnowszej(p => p.s.utworzono)), ocenione: ocenione.sort(odNajnowszej(p => p.kiedy)) };
}
/* </proby-regula> */

/* what a file is: [type, print of its bytes]; undefined: not asked yet, [null]: the house did not say. A file of the house never changes its bytes nor its type, so it is asked for once */
const cpPlik = id => (CP.pliki ??= rzJson(KEY_CP_PLIKI, {}))[id];
const cpAdres = id => '/api/srodowisko/bajty?rzecz=' + id + ((cpPlik(id) || [])[1] ? '&odcisk=' + cpPlik(id)[1] : '');
function cpDoczytaj(ids) {
  const brak = [...new Set(ids)].filter(id => !cpPlik(id) && !CP.pytane.has(id)).slice(0, CP_PYTAN); if (!brak.length) return;
  for (const id of brak) CP.pytane.add(id);
  Promise.all(brak.map(id => rzGet('/api/srodowisko/rzecz?historia=1&id=' + id).then(({ d }) => { const c = d && d.rzecz && d.rzecz.cechy; CP.pliki[id] = c && typeof c.typ === 'string' ? [c.typ, typeof c.tresc === 'string' ? c.tresc : ''] : [null]; }).catch(() => { CP.pliki[id] = [null]; })))
    .then(() => { lsSet(KEY_CP_PLIKI, JSON.stringify(Object.fromEntries(Object.entries(CP.pliki).filter(([, x]) => x[0]).slice(-300)))); rzRysuj(); });
}
function cpZbierz() {
  const watki = rzWatki(), gdzie = new Map(); for (const w of watki) for (const s of w.slowa) gdzie.set(s.id, w);
  const p = cpProby({ slowa: [...RZ.slowa.values()], tematy: watki.flatMap(w => (w.tytul ? [w.slowa] : rzTematy(w.slowa).map(m => m.slowa))), jego: s => rzAutor(s).ja, wolaJego: wlCzyWlasciciel, imie: wlWlasciciel(), typ: id => (cpPlik(id) || [])[0], od: new Date(Date.now() - CP_DNI).toISOString() });
  return { ...p, gdzie };
}

/* one clip on its card. A picture that did not come says so and can be asked for again: a trial never disappears because the network did */
function cpKlip(id, obrazy, kto) {
  const el = h('div', { class: 'cp-m' }), typ = cpPlik(id);
  const nie = () => fill(el, h('p', { class: 'cp-nie' }, h('span', { text: t('Nie udało się tego tu pokazać.') }), h('button', { class: 'btn mini', type: 'button', text: t('Spróbuj jeszcze raz'), onclick: () => rysuj() }), h('a', { class: 'btn mini ghost', href: '/rzecz/' + id, target: '_blank', rel: 'noopener', text: t('Otwórz osobno') })));
  const film = () => {
    const v = h('video', { controls: true, loop: true, playsinline: true, preload: 'metadata', 'aria-label': t('Nagranie od: {0}', kto) }); v.muted = true; fill(el, v);
    v.addEventListener('error', nie); new IntersectionObserver((l, io) => { if (l.some(x => x.isIntersecting)) { io.disconnect(); v.src = cpAdres(id); } }).observe(v); // brought when he comes to it
  };
  const obraz = () => {
    const img = h('img', { alt: t('Obraz od: {0}', kto), loading: 'lazy', decoding: 'async', draggable: 'true' }), b = h('button', { type: 'button', title: t('Zobacz w całości'), onclick: () => obPokaz(obrazy, obrazy.findIndex(x => x.plik === id), b, kto) }, img), m = OB_MIARY.get(id);
    if (m) img.style.aspectRatio = m[0] + ' / ' + m[1];
    img.addEventListener('load', () => { if (img.naturalWidth) OB_MIARY.set(id, [img.naturalWidth, img.naturalHeight]); }); img.addEventListener('error', () => (typ && typ[0] ? nie() : film())); // of an unknown file the browser says what it is
    img.src = cpAdres(id); fill(el, b);
  };
  const rysuj = () => (!typ ? null : /^video\//.test(typ[0] || '') ? film() : obraz()); rysuj(); return el;
}
/* words folded to a few lines; the button stands only where something is hidden (cpMierz) */
function cpTekst(klucz, cls, tresc) {
  const tx = h('div', { class: 'cp-tx rz-tx ' + cls }, tresc), b = h('button', { class: 'cp-wiecej', type: 'button', hidden: true, onclick: () => { if (!CP.rozwiniete.delete(klucz)) CP.rozwiniete.add(klucz); ustaw(); } });
  const ustaw = () => { const cale = CP.rozwiniete.has(klucz); tx.classList.toggle('cale', cale); b.textContent = cale ? t('Zwiń') : t('Pokaż całość'); b.setAttribute('aria-expanded', String(cale)); }; ustaw();
  return [tx, b];
}
const cpMierz = root => { for (const tx of root.querySelectorAll('.cp-tx')) if (tx.clientHeight) { const u = !tx.classList.contains('cale') && tx.scrollHeight > tx.clientHeight + 2; tx.classList.toggle('uciete', u); tx.nextElementSibling.hidden = !u && !tx.classList.contains('cale'); } };
/* his answer from the card: an ordinary word in Rozmowa that answers this one, so its author hears it. A word that did not go stays in the field, and as a draft in this browser */
function cpPole(p) {
  const s = p.s, klucz = 'proba:' + s.id, zapisz = v => { const m = rzJson(KEY_RZ_SZKIC, {}); if (v) m[klucz] = v; else delete m[klucz]; lsSet(KEY_RZ_SZKIC, JSON.stringify(m)); };
  const ta = h('textarea', { class: 'rz-in', rows: 1, 'aria-label': t('Twoja ocena próby, którą pokazuje {0}', rzAutor(s).imie), placeholder: t('Co widzisz?') }), kom = h('div', { class: 'rz-st', role: 'status', 'aria-live': 'polite' }), mowi = (kl, tx) => { kom.className = 'rz-st ' + kl; kom.textContent = tx; };
  ta.value = rzJson(KEY_RZ_SZKIC, {})[klucz] || ''; wlPole(ta); let pisze = false;
  const wyslij = async () => {
    const tekst = ta.value.trim(); if ((!tekst && !obrazy.ma()) || pisze) return;
    pisze = true; wiersz.strzalka.disabled = true; mowi('', t('Wysyłam do domu…'));
    try {
      const cechy = { tresc: tekst || OB_BEZ_SLOW, dotyczy: (arr(s.cechy.dotyczy).length ? s.cechy.dotyczy : [rzWszyscyId()]).slice(0, 20), odpowiada_na: s.id }; wlCechy(cechy);
      const pliki = await obrazy.wgraj(); if (pliki.length) cechy.pliki = pliki;
      const r = await fetch('/api/srodowisko/ruch', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: 'jk-cp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rodzaj: 'slowo/1', cechy }), signal: AbortSignal.timeout(12000) }), d = await r.json().catch(() => ({}));
      if (!r.ok || d.ok === false) throw new Error(String(d.blad || r.status).slice(0, 200));
      if (typeof d.rzecz === 'string') RZ.wlasne.set(d.rzecz, new Date().toISOString());
      ta.value = ''; zapisz(''); obrazy.pusto(); wiersz.dopasuj(); mowi('ok', t('Doszło.')); ta.blur(); logEv(t('ocena próby od: {0}', rzAutor(s).imie)); rzCzytaj(true);
    } catch (e) { mowi('zle', t('Słowo nie poszło: {0}. Tekst został w polu.', e && e.obraz ? e.message : bezSieci(e))); }
    pisze = false; wiersz.strzalka.disabled = false;
  };
  const wiersz = rzPole(ta, { wyslij, tytul: t('Wyślij ocenę (Enter)') }), obrazy = obPrzyPolu({ ta, wiersz, klucz, mowi });
  ta.addEventListener('input', () => zapisz(ta.value));
  ta.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); wyslij(); } });
  return h('div', { class: 'rz-pisz cp-pisz' }, obrazy.el, wiersz, kom);
}
const CP_ZNAKI = { 'porażka': 'porażka', krok: 'krok' }, cpKiedy = iso => h('small', { 'data-kiedy': iso, text: rzKiedy(iso), title: rzDzien(iso) + ', ' + rzGodzina(iso) });
function cpKarta(p, w) {
  const s = p.s, a = rzAutor(s), obrazy = p.pliki.filter(id => !/^video\//.test((cpPlik(id) || [])[0] || '')).map(id => ({ klucz: id, src: cpAdres(id), plik: id })), odp = p.odp.length ? p.odp : p.dalej ? [p.dalej] : [], ost = odp.at(-1) || s;
  const { tytul, znak } = cpNazwa(s.cechy.watek), { pytanie, reszta } = cpPytanie(s.cechy.tresc), opis = cpOpis(reszta, wlWlasciciel()), miejsce = w && w.nazwa && (w.tytul ? w.nazwa.przy : w.nazwa.nazwa);
  return h('article', { class: 'cp-k' + (p.kiedy ? ' po' : ''), 'data-proba': s.id },
    h('div', { class: 'cp-ms' + (p.pliki.length > 1 ? ' kilka' : '') }, p.pliki.map(id => cpKlip(id, obrazy, a.imie))),
    h('div', { class: 'cp-t' },
      h('header', { class: 'cp-kto' }, rzAwatar(a, 22), h('b', { text: a.imie }), cpKiedy(s.utworzono), h('span', { class: 'rz-stan' + (p.kiedy ? ' rz-zrob' : ' rz-biore'), text: p.kiedy ? t('oceniona') : t('czeka na Twoje oko') })),
      tytul || znak ? h('h4', null, tytul, znak ? h('span', { class: 'cp-znak' + (znak === 'krok' ? '' : ' nie'), title: t('Tak nazywa ją sam autor'), text: t(CP_ZNAKI[znak]) }) : null) : null,
      !opis || opis === OB_BEZ_SLOW ? null : cpTekst(s.id, '', rzTresc(opis)),
      pytanie ? h('p', { class: 'cp-pyt rz-tx' }, h('b', { text: t('Jedno pytanie:') + ' ' }), rzTresc(pytanie)) : null,
      p.kiedy ? h('div', { class: 'cp-odp' }, h('header', null, h('b', { text: p.dalej ? t('Ty, dalej w tym temacie') : t('Ty') }), p.znaki.length ? h('span', { class: 'cp-zn', text: p.znaki.map(x => x.cechy.tresc).join(' ') }) : null, cpKiedy(p.kiedy)),
        odp.length ? cpTekst('o:' + s.id, 'cp-o', odp.flatMap((x, i) => [...(i ? ['\n'] : []), ...rzTresc(x.cechy.tresc)])) : null) : cpPole(p),
      h('footer', null, h('button', { class: 'cp-idz', type: 'button', title: t('Otwórz to miejsce w Rozmowie'), onclick: () => pokazRozmowe(ost.id) }, t('W Rozmowie'), ' ↗'), miejsce ? h('small', { text: t('w: {0}', miejsce) }) : null)));
}
/* the list; a card that says the same stays the same element, so a clip goes on and what he is writing stays under his hand */
function cpLista() {
  const el = h('div', { class: 'wr cp', role: 'tabpanel', 'aria-label': t('Próby do oceny') }); let karty = new Map(), wszystkie = false;
  rzStyl(); obStyl(); const ro = new ResizeObserver(() => cpMierz(el)); ro.observe(el);
  function rysuj() {
    if (!RZ.t || !RZ.ucz) { fill(el, h('p', { class: 'wr-wstep', text: RZ.blad || t('Zaglądam do domu…') })); return 0; }
    const { czekaja, ocenione, gdzie } = cpZbierz(), widac = wszystkie ? ocenione : ocenione.slice(0, CP_OCENIONE), nowe = new Map();
    cpDoczytaj([...czekaja, ...widac].flatMap(p => p.pliki));
    const karta = p => {
      const x = karty.get(p.s.id), w = gdzie.get(p.s.id), klucz = JSON.stringify([prefs.lang, p.s.wersja, w && w.nazwa && (w.nazwa.przy || w.nazwa.nazwa), p.pliki.map(id => [id, cpPlik(id)]), [...p.odp, ...p.znaki, p.dalej].map(o => o && [o.id, o.wersja])]), e = x && (x.klucz === klucz || !p.kiedy && x.el.contains(document.activeElement)) ? x : { klucz, el: cpKarta(p, w) };
      nowe.set(p.s.id, e); return e.el;
    };
    const stoi = (k, zrob) => { const e = karty.get(k) || { el: zrob() }; nowe.set(k, e); return e.el; }, dzial = (k, l) => { const d = stoi(k, () => h('div', { class: 'cp-s' })); rzUstawDzieci(d, l.map(karta)); return d; };
    rzUstawDzieci(el, [
      czekaja.length ? dzial('czekaja', czekaja) : stoi('pusto', () => h('p', { class: 'wr-wstep', text: t('Nic nie czeka na Twoje oko: trafiają tu obrazy i krótkie nagrania, które agent pokazuje Ci w Rozmowie.') })),
      ...(ocenione.length ? [stoi('h', () => h('h3', null, t('Ocenione'), h('small', { text: t('ostatnie dwa tygodnie') }))), dzial('ocenione', widac)] : []),
      ...(widac.length < ocenione.length ? [stoi('w' + ocenione.length, () => h('button', { class: 'btn mini', type: 'button', text: t('Pokaż starsze ({0})', ocenione.length - widac.length), onclick: () => { wszystkie = true; rysuj(); } }))] : [])]);
    karty = nowe; for (const x of el.querySelectorAll('[data-kiedy]')) x.textContent = rzKiedy(x.dataset.kiedy); cpMierz(el);
    return czekaja.length;
  }
  return { el, rysuj, koniec: () => ro.disconnect() };
}
/* the two tabs over „Co nowego” (57d-co-nowego.js). Only for him: a stranger sees the window as it was, without our talks. naNowe: he came back to what is new */
function cpZakladki(box, nowe, c, naNowe) {
  box.append(nowe); if (c.podglad) return;
  let ile = null, l = null; const licznik = h('i', { class: 'cp-ile', hidden: true });
  const guzik = (k, ...co) => h('button', { type: 'button', role: 'tab', 'data-zak': k, onclick: () => wybierz(k) }, ...co), guziki = [guzik('nowe', t('Nowości')), guzik('proby', t('Próby do oceny'), licznik)], pas = h('div', { class: 'cp-zak', role: 'tablist', 'aria-label': t('Co nowego') }, guziki);
  pas.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); e.stopPropagation(); wybierz(c.win.st.zak === 'proby' ? 'nowe' : 'proby'); guziki.find(b => b.tabIndex === 0).focus(); });
  const pokaz = () => { const p = c.win.st.zak === 'proby'; nowe.hidden = p; l.el.hidden = !p; for (const b of guziki) { const on = (b.dataset.zak === 'proby') === p; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; } };
  const wybierz = k => { if ((c.win.st.zak === 'proby') === (k === 'proby')) return; if (k === 'proby') c.win.st.zak = k; else delete c.win.st.zak; c.save(); pokaz(); if (k === 'proby') rysuj(); else naNowe(); };
  const rysuj = () => {
    if (miejsceJa !== true) return;
    if (!l) { l = cpLista(); box.append(h('div', { class: 'cp-okno' }, pas, nowe, l.el)); pokaz(); }
    if (CP.otworz) { CP.otworz = false; wybierz('proby'); }
    const n = l.rysuj(); if (n !== ile) { ile = n; licznik.hidden = !n; licznik.textContent = !n ? '' : n > 99 ? '99+' : String(n); licznik.title = tn(n, 'próba czeka na Twoje oko', 'próby czekają na Twoje oko', 'prób czeka na Twoje oko'); }
  };
  RZ.rysuj.add(rysuj); document.addEventListener('jk:wlasciciel', rysuj); c.onDispose(() => { RZ.rysuj.delete(rysuj); document.removeEventListener('jk:wlasciciel', rysuj); if (l) l.koniec(); }); rysuj();
}
document.head.append(h('style', { id: 'jk-cp-styl', text: `
.cp-okno{display:grid;grid-template:auto minmax(0,1fr) / minmax(0,1fr);height:100%}
.cp-zak{display:flex;gap:2px;padding:6px clamp(9px,1.8cqw,30px) 0;border-bottom:1px solid var(--rule)}
.cp-zak button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:7px;padding:6px 12px 8px;border-bottom:2px solid transparent;margin-bottom:-1px;font:700 13.5px var(--font-display);color:var(--ink-3);cursor:pointer;white-space:nowrap}
.cp-zak button:hover{color:var(--ink)}.cp-zak button.on{color:var(--ink);border-color:var(--hand)}.cp-zak button:focus-visible{outline:2px solid var(--hand);outline-offset:-2px;border-radius:6px}.jk.phone .cp-zak button{min-height:42px}
.cp-ile{min-width:18px;height:18px;box-sizing:border-box;padding:0 5px;border-radius:9px;display:grid;place-items:center;background:var(--hand);color:var(--ground);font:700 11px var(--font-text,inherit)}.cp-ile[hidden]{display:none}
.cp h3{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:26px 0 10px;font:800 17px var(--font-display);letter-spacing:.01em}.cp h3 small{font:400 13px var(--font-text,inherit);color:var(--ink-3);letter-spacing:0}
.cp-s{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:14px;align-items:start}.cp-s+.btn{margin-top:14px}
.cp-k{min-width:0;border-radius:12px;overflow:clip;background:var(--plate);border:1px solid var(--rule)}
.cp-ms{display:grid;gap:2px;background:var(--ground)}.cp-ms.kilka{grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))}
.cp-m{display:grid;place-items:center;min-width:0;min-height:120px}.cp-m button:has(>img){all:unset;display:block;max-width:100%;cursor:zoom-in}.cp-m button:has(>img):focus-visible{outline:2px solid var(--hand);outline-offset:-2px}
.cp-m img,.cp-m video{display:block;max-width:100%;max-height:min(420px,56vh);object-fit:contain}.cp-m video{width:100%}
.cp-nie{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;margin:14px;font-size:13px;color:var(--ink-2)}
.cp-t{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;padding:10px 12px 11px}.cp-t header{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.cp-t small{font-size:12px;color:var(--ink-3)}.cp-kto b{font-size:14px}.cp-kto .rz-stan{margin-left:auto}
.cp-t h4{margin:0;font:800 16px/1.3 var(--font-display);overflow-wrap:anywhere;text-wrap:balance}.cp-znak{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;border:1px solid var(--rule-2);font:600 11.5px/1.5 var(--font-text,inherit);color:var(--ink-2);vertical-align:.12em}.cp-znak.nie{border-style:dashed}
.cp-tx.rz-tx{font-size:14px;line-height:1.5;max-height:6em;overflow:hidden}.cp-tx.cp-o.rz-tx{max-height:4.5em}.cp-tx.cale.rz-tx{max-height:none}.cp-tx.uciete{-webkit-mask-image:linear-gradient(#000 60%,transparent);mask-image:linear-gradient(#000 60%,transparent)}
.cp-pyt.rz-tx{margin:0;padding:7px 10px;border-radius:8px;background:color-mix(in srgb,var(--hand) 11%,transparent);font-size:14px;line-height:1.45}
.cp-wiecej,.cp-idz{all:unset;justify-self:start;cursor:pointer;font-size:12.5px;color:var(--link)}.cp-wiecej[hidden]{display:none}.cp-wiecej:hover,.cp-idz:hover{text-decoration:underline}.cp-wiecej:focus-visible,.cp-idz:focus-visible{outline:2px solid var(--hand);outline-offset:2px;border-radius:4px}.jk.phone :is(.cp-wiecej,.cp-idz){padding:8px 0}
.cp-odp{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;padding:7px 10px;border-left:3px solid var(--ok);border-radius:0 8px 8px 0;background:var(--ground-2)}.cp-odp b{font-size:13px}.cp-zn{font-size:16px}
.cp-pisz.rz-pisz{grid-area:auto;padding:0;border:0}.cp-t footer{display:flex;align-items:center;flex-wrap:wrap;justify-content:space-between;gap:4px 12px}
` }));
