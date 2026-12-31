/* ---------- "Rozmowa": one window for every conversation about his things (15 Dec 2026, Fable's builder) ----------
   His words of 11 Dec about the agent tool "Słowa": "to wygląda w chuj słabo (…) w chuj nie ergonomiczne", "okna tego typu
   razem z pocztą powinniśmy połączyc w cos wzorowane na messengerze, discordzie i forach". The feeling to reach: I open one
   window and see every conversation about my things: who wrote, at what, and what waits for me; a click reads like
   Messenger; I answer and know it arrived.
   Three sketches on the real words were compared side by side (Messenger, Discord, forum); this window takes the list of
   conversations from Messenger (sign and colour, name, first words, when, a dot for new), the thread from Discord (words
   grouped by author and day, no bubbles, a readable line) and two things from the forum (the quote of what a word answers,
   long agent words folded with "Pokaż całość").
   Data: the house's own words (slowo/1), as they are today; no new kind and no change in the house. One conversation is
   one thing the words lie at (the first of `dotyczy`; an answer goes to the conversation of the word it answers). What
   waits on him are the proposals (propozycja/1, read once by 55b-czeka.js and shared here), shown at the top and opened in
   "Czeka na Ciebie" (decision W0: proposals stay apart). The state an agent's answer carries (cecha `stan`: biore,
   zrobione, nie-biore; Opus Code, 15 Dec) is read from the words themselves, the same rule as the house's conversation
   route: the newest answer with a state, not his own. "Nikt jeszcze nie wziął" is said only when the house says so
   (that route answers `stan: null` for his word).
   Cost of opening (x-koszt at his address, 15 Dec): the words (spis rodzaj=slowo/1, ile=300) 49 to 69 rows read for 22
   words, the participants about 15; names of things come from what the face already holds (projects, agents' tools) and,
   for the rest, one read per thing at most once per browser (kept in localStorage). Later reads: when the house's channel
   says a new act (at most once per 6 s), when the tab comes back and at most
   every two minutes while the window is open; only what changed (see
   rzCzytaj).
   Writing: only through the owner's door (as everywhere in this face). His answer is a slowo/1 at the same things, with
   odpowiada_na when he answers one word. A refusal never loses the text: it stays in the field (and as a draft in this
   browser) and the line under the field says why. */
ICONS.t_rozmowa = 'M2.5 3h8.5v6H6l-2.5 2.2V9h-1z M11 5.5h2.5v6h-1v2l-2.3-2H7v-2';
ICONS.t_wyslij = 'M2.6 3.2 13.6 8 2.6 12.8 4.4 8z M4.4 8h4.6';
const RZ_SPIS = '/api/srodowisko/spis?rodzaj=slowo/1&ile=1000';
const RZ_KANALY = '/api/srodowisko/kanaly';
const RZ_UCZ = '/api/srodowisko/spis?rodzaj=uczestnik/1&pola=id,cechy.imie,cechy.rola,cechy.moze_budzic&ile=100';
const RZ_CALE_CO = 1800e3, RZ_CO_ILE = 120e3, RZ_KANALY_CO = 600e3, // the list of channels costs the house 4,9 thousand rows and changes a few times a week; asked with every act in the house it ate a sixth of the day (Fable, 25 Dec: 97 questions, 477 thousand). His own channel comes at once
  RZ_DLUGIE = 700, RZ_NAZWY_NA_RAZ = 40;
const RZ_SZEROKO = 880, RZ_B_DLUGIE = 3000; // from this width of the talk the matters and the open one stand side by side (the window opened from the bar has 889 px on his screen); there a word is whole, only one longer than this starts folded
const KEY_RZ_WIDZ = 'jaskinia:rozmowa:przeczytane', KEY_RZ_SZKIC = 'jaskinia:rozmowa:szkice', KEY_RZ_NAZWY = 'jaskinia:rozmowa:nazwy', KEY_RZ_CICHO = 'jaskinia:rozmowa:cicho', KEY_RZ_WIZYTY = 'jaskinia:rozmowa:wizyty';
const RZ = { slowa: new Map(), doczytane: new Map(), kanaly: new Map(), wszyscy: null, kanalyT: 0, kanalyWait: null, strony: new Map(), akt: 0, t: 0, caleT: 0, wait: null, ucz: null, uczWait: null, blad: null, rysuj: new Set(), nazwy: null, pytane: new Set(), wlasne: new Map(), puste: new Map() };
const rzJson = (k, d) => { try { const v = JSON.parse(lsGet(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const rzGet = (p, naglowki) => fetch(new URL(p, location.href).href, { headers: { accept: 'application/json', ...naglowki }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
  .then(async r => ({ status: r.status, d: await r.json().catch(() => null) }));
addEventListener('online', () => { if (RZ.rysuj.size) rzCzytaj(true); }); // the network is back: what was said meanwhile comes now, not with his next click
function rzRysuj() { for (const f of [...RZ.rysuj]) { try { f(); } catch (e) { console.error(e); } } }
/* the words: whole once, then only what changed after the act we stand on (po=<akt>). On 15 Dec that cost more than the whole list of 22 words; on 25 Dec the list has 1270 rows and what changed 32 (Fable,
   x-koszt at his address): one open talk read 127 thousand rows in 37 minutes, half of what the whole house took. A word put away comes in the answer too and leaves the talk. Once in half an hour the whole
   list again, for what moved out of his sight without a trace.
   force: true reads now; a number is the least age (ms) of what we hold before reading again */
function rzCzytaj(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  // a change in the house that came while we were reading may not be in what we read: one more read after this one (16 Dec)
  if (RZ.wait) { if (force != null) RZ.ponow = true; return RZ.wait; }
  const wiek = force === true ? 0 : typeof force === 'number' ? force : RZ_CO_ILE;
  if (RZ.t && Date.now() - RZ.t < wiek) return Promise.resolve(RZ.slowa);
  const zmiany = RZ.akt && RZ.t && Date.now() - RZ.caleT < RZ_CALE_CO;
  RZ.wait = rzGet(zmiany ? RZ_SPIS + '&odlozone=razem&po=' + RZ.akt : RZ_SPIS).then(({ status, d }) => {
    if (!d || !Array.isArray(d.rzeczy)) { RZ.blad = t('Dom nie oddał słów ({0}).', status); return RZ.slowa; }
    RZ.blad = null; const zyje = s => s && typeof s.id === 'string' && s.cechy && typeof s.cechy.tresc === 'string' && !s.odlozone;
    if (zmiany) {
      if (d.wszystko === false) { RZ.caleT = 0; RZ.ponow = true; return RZ.slowa; } // more changed than one answer holds: the whole list, at once
      let kosz = false; // deleted or given back on another device of his: a trash that stands open here hears of it
      for (const s of d.rzeczy) if (zyje(s)) { if (rzKosz.some(x => x.id === s.id)) kosz = true; RZ.slowa.set(s.id, s); } else if (s && s.id && RZ.slowa.delete(s.id) && s.powod === RZ_POWOD_USUN) kosz = true;
      if (kosz) storeChanged();
      if (Number.isInteger(d.akt)) RZ.akt = d.akt; RZ.t = Date.now(); if (d.rzeczy.length) guestsPoSlowach([...RZ.slowa.values()]); return RZ.slowa;
    }
    const swieze = d.rzeczy.filter(zyje);
    RZ.slowa = new Map(swieze.map(s => [s.id, s]));
    RZ.od = d.wszystko === false && swieze.length ? swieze.reduce((x, s) => (s.utworzono < x ? s.utworzono : x), swieze[0].utworzono) : ''; // since when we hold every word of the house; '': all of them
    if (RZ.od) for (const [id, s] of RZ.doczytane) if (!RZ.slowa.has(id) && s.utworzono <= RZ.od) RZ.slowa.set(id, s);
    if (Number.isInteger(d.akt)) RZ.akt = d.akt;
    RZ.t = RZ.caleT = Date.now();
    guestsPoSlowach([...RZ.slowa.values()]); // a word beside a running tool often brings its new version (52-przyrzady.js)
    return RZ.slowa;
  }).catch(e => { RZ.blad = t('Dom nie odpowiedział ({0}).', bezSieci(e).slice(0, 60)); return RZ.slowa; })
    .finally(() => { RZ.wait = null; rzRysuj(); if (RZ.ponow) { RZ.ponow = false; rzCzytaj(true); } });
  return RZ.wait;
}
/* who is who: the owner and the agents by their role in the house (about 15 rows, once per page) */
function rzCzytajKanaly(force) { // force: true reads now, anything else waits its turn
  if (!hasMiejsce()) return Promise.resolve(null);
  if (RZ.kanalyWait) return RZ.kanalyWait;
  const wiek = force === true ? 0 : RZ_KANALY_CO;
  if (RZ.kanalyT && Date.now() - RZ.kanalyT < wiek) return Promise.resolve(RZ.kanaly);
  RZ.kanalyWait = rzGet(RZ_KANALY).then(({ d }) => {
    if (d && Array.isArray(d.kanaly)) {
      const nowe = new Map(d.kanaly.filter(k => k && typeof k.id === 'string').map(k => [k.id, k]));
      for (const id of RZ.kanaly.keys()) if (!nowe.has(id)) { RZ.strony.delete(id); RZ.puste.delete(id); }
      RZ.kanaly = nowe;
      RZ.wszyscy = d.wszyscy && typeof d.wszyscy === 'object' ? d.wszyscy : RZ.wszyscy;
      RZ.kanalyT = Date.now();
    }
    return RZ.kanaly;
  }).catch(() => RZ.kanaly).finally(() => { RZ.kanalyWait = null; rzRysuj(); });
  return RZ.kanalyWait;
}
function rzCzytajKanal(id, { starsze = false } = {}) {
  if (!hasMiejsce() || !/^[0-9a-z]{26}$/.test(String(id || ''))) return Promise.resolve(null);
  const st = RZ.strony.get(id) || { wiecej: false, starszeOd: null, przypiete: [], ladowanie: false, wczytane: false };
  if (st.ladowanie) return Promise.resolve(st);
  if (starsze && (!st.wiecej || !st.starszeOd)) return Promise.resolve(st);
  st.ladowanie = true;
  RZ.strony.set(id, st);
  const qs = 'id=' + encodeURIComponent(id) + '&ile=50' + (starsze ? '&starsze_od=' + encodeURIComponent(rzKursorStarszych({ slowa: RZ.slowa, id, od: RZ.od, starszeOd: st.starszeOd })) : '');
  return rzGet('/api/srodowisko/kanal?' + qs).then(({ d }) => {
    if (!d || d.ok !== true) return st;
    const dopisz = (lista) => {
      for (const s of lista || []) if (s && typeof s.id === 'string' && s.cechy && typeof s.cechy.tresc === 'string' && !s.odlozone) {
        RZ.slowa.set(s.id, s);
        RZ.doczytane.set(s.id, s);
        if (RZ.doczytane.size > 4000) RZ.doczytane.delete(RZ.doczytane.keys().next().value);
      }
    };
    dopisz(d.slowa);
    dopisz(d.reakcje);
    if (Array.isArray(d.przypiete)) {
      dopisz(d.przypiete);
      st.przypiete = d.przypiete;
    }
    if (starsze || !st.wczytane) { st.wiecej = !!d.wiecej; st.starszeOd = d.dalej && typeof d.dalej.starsze_od === 'string' ? d.dalej.starsze_od : null; } // the newest page, read again, does not take him back
    st.wczytane = true;
    if (d.cel && d.cel.rodzaj === 'kanal/1' && RZ.kanaly.has(id)) {
      const k0 = RZ.kanaly.get(id);
      RZ.kanaly.set(id, { ...k0, wersja: d.cel.wersja, nazwa: d.cel.cechy.nazwa || k0.nazwa, kategoria: d.cel.cechy.kategoria || '', opis: d.cel.cechy.opis || '', kolejnosc: d.cel.cechy.kolejnosc, stare_nazwy: d.cel.cechy.stare_nazwy || [], przypiete: (d.przypiete || []).map(x => x.id) });
    }
    return st;
  }).catch(() => st).finally(() => { st.ladowanie = false; rzRysuj(); });
}
function rzUczestnicy() {
  if (RZ.ucz || RZ.uczWait || !hasMiejsce()) return;
  RZ.uczWait = rzGet(RZ_UCZ).then(({ d }) => {
    RZ.ucz = new Map(); RZ.budza = new Set();
    if (d && Array.isArray(d.rzeczy)) for (const u of d.rzeczy) if (u && u.cechy && typeof u.cechy.imie === 'string') { RZ.ucz.set(u.cechy.imie, u.cechy.rola || ''); if (u.cechy.moze_budzic === true) RZ.budza.add(u.cechy.imie); }
  }).catch(() => { RZ.ucz = new Map(); }).finally(() => { RZ.uczWait = null; rzRysuj(); });
}
const rzWlasciciel = (kto) => !!(RZ.ucz && RZ.ucz.get(kto) === 'wlasciciel');
/* the name a resident is called by: every word of a known name stands in the login (agent-gemini-neon-rodzynek is Neon) */
function rzZnane(kto) {
  const im = wlZLoginu(kto); // 55f-wolanie.js: one place that knows the names
  return WL_STALI.includes(im) ? im : null;
}
/* the name a word is signed with: an agent's own signature (od) when an automat or an accepted proposal brought it, else
   the one who put it; his own words say "Ty" in his browser and "Jozz" elsewhere */
function rzAutor(s) {
  if (s.cechy.od) return { imie: lstr(s.cechy.od, 40), ja: false, rola: 'agent', pelne: s.utworzyl };
  if (rzWlasciciel(s.utworzyl)) return { imie: miejsceJa ? t('Ty') : 'Jozz', ja: true, rola: 'wlasciciel', pelne: s.utworzyl };
  const rola = RZ.ucz ? RZ.ucz.get(s.utworzyl) || '' : '';
  const imie = rzZnane(s.utworzyl) || String(s.utworzyl || '?').replace(/^agent-/, '').replace(/-\d+$/, '').replace(/^gosc-.*/, t('narzędzie')).replace(/^./, c => c.toUpperCase());
  return { imie, ja: false, rola, pelne: s.utworzyl };
}
const rzBarwa = (n) => { let x = 7; for (const c of String(n)) x = (x * 31 + c.charCodeAt(0)) % 360; return x; };
const rzZnak = (n) => n === 'Opus czatu' ? 'Cz' : String(n).split(/[\s._-]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?';
function rzAwatar(a, size = 32) {
  const hue = rzBarwa(a.ja ? 'jozz' : a.imie);
  return h('span', { class: 'rz-av' + (a.ja ? ' ja' : ''), style: `--rz-h:${hue};width:${size}px;height:${size}px`, title: a.pelne, 'aria-hidden': 'true', text: rzZnak(a.imie) });
}
/* what a conversation is about: a channel (kanal/1), a project, an agent's tool, an area, or another thing of the house */
function rzNazwa(id) {
  const kan = RZ.kanaly && RZ.kanaly.get(id);
  if (kan) return { co: 'kanał', nazwa: kan.nazwa, kanal: kan };
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const repo = Object.keys(ids).find(n => ids[n] === id);
  if (repo && R[repo]) return { co: 'projekt', nazwa: R[repo].short || R[repo].name, repo };
  const g = guests.list && guests.list.find(x => x.id === id);
  if (g) return { co: 'narzędzie', nazwa: g.tytul, gosc: g };
  const pr = arr(PRACE.lista).find(x => x.id === id); if (pr && pr.cechy && pr.cechy.nazwa) return { co: 'rzecz', nazwa: lstr(pr.cechy.nazwa, 60), rodzaj: 'siedlisko/1' }; // a work the house has already told about is not asked for by its number
  RZ.nazwy ??= rzJson(KEY_RZ_NAZWY, {});
  const z = RZ.nazwy[id];
  if (z && z.rodzaj === 'brak') return { co: 'rzecz', nazwa: t('rzecz, której tu nie ma'), rodzaj: 'brak' };
  if (z && z.rodzaj === 'ksztalt/1') return { co: 'zaplecze', nazwa: t('Zaplecze domu: {0}', z.tytul.replace(/\/\d+$/, '')), rodzaj: z.rodzaj }; // „slowo/1” in his list said nothing to him (Fable's hand, 24 Dec)
  if (z && z.rodzaj === 'uczestnik/1') return { co: 'mieszkaniec', nazwa: wlZLoginu(z.tytul), rodzaj: z.rodzaj };
  if (z && z.rodzaj === 'propozycja/1') return { co: 'propozycja', nazwa: t('Propozycja agenta'), rodzaj: z.rodzaj }; // its title is the kind it would lay down („obszar/1”)
  if (z) return { co: z.rodzaj === 'obszar/1' ? 'ogólne' : z.rodzaj === 'repo/1' ? 'projekt' : z.rodzaj === 'gosc/1' ? 'narzędzie' : 'rzecz', nazwa: z.rodzaj === 'obszar/1' ? t('Dom: {0}', z.tytul) : z.tytul, rodzaj: z.rodzaj };
  return null;
}
/* a word about several things (a family, a marquee selection) is a conversation of its own: named after the family when it
   is exactly that family, otherwise after the first thing and how many more (15 Dec: a word left at „Żywe istoty” stood in
   the list as „Gloopipelago”, the first of the five) */
function rzNazwaWielu(d) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const nazwy = d.map(id => { const n = rzNazwa(id); return n ? n.nazwa : t('rzecz bez nazwy'); });
  const f = (D.families || []).find(x => { const r = REPOS.filter(y => y.family === x.id).map(y => ids[y.name]).filter(Boolean); return r.length > 1 && rzKlucz(r) === rzKlucz(d); });
  return f ? { co: 'rodzina', nazwa: f.name || f.id, nazwy } : { co: 'kilka rzeczy', nazwa: t('{0} i jeszcze {1}', nazwy[0], d.length - 1), nazwy };
}
/* „Pokaż” under a word just saved: this window opens at the very word, not at the thread he read last time */
function rzPokazSlowo(id) { RZ.cel = typeof id === 'string' ? id : null; if (RZ.cel) rzCzytaj(true); rzRysuj(); }
/* names the face does not hold: one read per thing, at most a few per page, remembered in this browser */
function rzDoczytajNazwy(ids) {
  const brak = ids.filter(id => !rzNazwa(id) && !RZ.pytane.has(id)).slice(0, Math.max(0, RZ_NAZWY_NA_RAZ - RZ.pytane.size));
  if (!brak.length || !hasMiejsce()) return;
  for (const id of brak) RZ.pytane.add(id);
  Promise.all(brak.map(id => rzGet('/api/srodowisko/rzecz?id=' + encodeURIComponent(id)).then(({ status, d }) => {
    const r = d && (d.rzecz || d);
    if (status === 404) RZ.nazwy[id] = { rodzaj: 'brak', tytul: '' }; // for this page only: it may come back, or be seen by him and not by a guest
    if (r && r.id === id) RZ.nazwy[id] = { rodzaj: String(r.rodzaj || ''), tytul: lstr(r.tytul || (r.cechy && (r.cechy.nazwa || r.cechy.imie || r.cechy.dla)) || id.slice(0, 8), 60) };
  }).catch(() => {}))).then(() => { lsSet(KEY_RZ_NAZWY, JSON.stringify(Object.fromEntries(Object.entries(RZ.nazwy).filter(([, z]) => z.rodzaj !== 'brak')))); rzRysuj(); });
}
/* <rozmowa-watki> (worker/rozmowa-watki.test.mjs runs this part by itself)
   Conversations out of words: one per thing (or per set of things); an answer goes where the word it answers is. A word
   with a title (cecha `watek`) starts a thread of its own, also when it answers another word, and everything that answers
   it lies in that thread. `dom` is the Jaskinia: its conversation, „Wszyscy”, is always there. `puste`: places he opened
   to write in, before the first word lies there. */
const rzRzeczy = (s) => (Array.isArray(s.cechy.dotyczy) ? s.cechy.dotyczy : []);
const rzKlucz = (d) => (d.length > 1 ? [...new Set(d)].sort().join('+') : d[0] || 'bez');
function rzZloz(lista, dom, puste) {
  const slowa = [...lista].filter(s => s.cechy.reakcja !== true).sort((x, y) => (x.utworzono < y.utworzono ? -1 : 1)), klucz = new Map(), watki = new Map();
  const tyt = (s) => (typeof s.cechy.watek === 'string' ? s.cechy.watek.trim().slice(0, 80) : '');
  // the thread of a word follows its answers up to the root whatever their order in time (an answer stamped before
  // its root, 16 Dec); a loop of answers or a parent outside the list leaves the word at its thing
  const wg = new Map(slowa.map(s => [s.id, s])), idzie = new Set();
  const kluczSlowa = (s) => {
    if (klucz.has(s.id)) return klucz.get(s.id);
    let k = tyt(s) ? 'w:' + s.id : null;
    // a word laid at another word (dotyczy[0] is a word of the list) without odpowiada_na answers that word (16 Dec: it made a talk „rzecz bgrb6y”)
    const d0 = rzRzeczy(s)[0], r = s.cechy.odpowiada_na || (d0 && d0 !== s.id && wg.has(d0) ? d0 : null);
    if (!k && r && wg.has(r) && !idzie.has(r) && r !== s.id) { idzie.add(s.id); k = kluczSlowa(wg.get(r)); idzie.delete(s.id); }
    if (!k) k = rzKlucz(rzRzeczy(s));
    if (!idzie.size) klucz.set(s.id, k);
    return k;
  };
  for (const s of slowa) {
    const tytul = tyt(s);
    const k = kluczSlowa(s);
    if (!watki.has(k)) watki.set(k, { k, slowa: [], dotyczy: rzRzeczy(s) });
    // the root names the thread even when an answer came first in time
    if (tytul && k === 'w:' + s.id) Object.assign(watki.get(k), { dotyczy: rzRzeczy(s), tytul, korzen: s.id, zeSlowa: s.cechy.odpowiada_na || null });
    watki.get(k).slowa.push(s);
  }
  if (dom && !watki.has(dom)) watki.set(dom, { k: dom, slowa: [], dotyczy: [dom] });
  for (const p of puste || []) if (!watki.has(p.k)) watki.set(p.k, { ...p, slowa: [] });
  return [...watki.values()];
}
/* </rozmowa-watki> */
/* <rozmowa-tematy> (worker/rozmowa-tematy.test.mjs runs this part by itself, after <rozmowa-watki>)
   Matters (24 Dec 2026). His words that day, the window recorded across the whole screen: „ile to przestrzeni marnuje (…) nasza rozmowa jest daleka od czegokolwiek sensownego”;
   on 17 Dec: „dziesiatki jak nie setki tematuw”. 302 words of „Wszyscy” stood in one stream, 234 of them answers to one of 68 matters. A matter is a word that answers nothing in
   this talk (or whose answered word is not here) with everything that answers it, also through other answers. The first word stands first, the rest in the order of time; the
   matters go by their newest word, the newest last, next to the field, as in a messenger. `slowa`: the words of one talk in the order of time */
function rzTematy(slowa) {
  const wg = new Map(slowa.map(s => [s.id, s])), glowy = new Map(), tematy = new Map();
  const naCo = (s) => { const r = s.cechy.odpowiada_na || rzRzeczy(s)[0]; return r && r !== s.id && wg.get(r) || null; }; // the same rule as rzZloz: a word laid at a word answers it
  const glowa = (s) => {
    const droga = []; let x = s, g = null;
    while (!g) {
      const nast = naCo(x); droga.push(x.id);
      if (glowy.has(x.id)) g = glowy.get(x.id);
      else if (!nast) g = x.id;
      else if (droga.includes(nast.id)) g = slowa.find(y => droga.indexOf(y.id) >= droga.indexOf(nast.id)).id; // answers in a circle: the earliest of them begins it
      else x = nast;
    }
    for (const id of droga) glowy.set(id, g);
    return g;
  };
  for (const s of slowa) { const g = glowa(s); if (!tematy.has(g)) tematy.set(g, { id: g, slowa: [wg.get(g)] }); if (g !== s.id) tematy.get(g).slowa.push(s); }
  return [...tematy.values()].map(m => ({ ...m, ost: rzNajnowsze(m.slowa) })).sort(rzPoOstatnim);
}
const rzPoOstatnim = (x, y) => (x.ost.utworzono < y.ost.utworzono ? -1 : x.ost.utworzono > y.ost.utworzono ? 1 : 0);
const rzNajnowsze = (slowa) => slowa.reduce((o, s) => (s.utworzono >= o.utworzono ? s : o));
/* what a word typed under a matter answers: the newest word of somebody else in it (its author hears it), or its first word when only he has spoken there */
const rzCelOdpowiedzi = (slowa, jego) => [...slowa].reverse().find(s => !jego(s)) || slowa[0];
/* a word said in one or two lines: without the signs of a document; where a line ended without a full stop, a dot parts it from the next */
const rzCzyste = (tx) => String(tx).split('\n').map(l => l.replace(/^\s*(?:#{1,6}|>|[-*•])\s+/, '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim()).filter(l => /[\p{L}\p{N}]/u.test(l))
  .reduce((o, l) => (!o ? l : o + (/[.!?…:;,–—-]["”»)]*$/.test(o) ? ' ' : ' · ') + l), '') || String(tx).trim();
/* </rozmowa-tematy> */
/* <rozmowa-przewijanie> (worker/rozmowa-watki.test.mjs runs this part by itself)
   Whether a conversation stays pinned to its bottom across parallel fetches after F5,
   late image/font/card loads and hidden-to-visible transitions, without ever yanking away
   a reader who deliberately scrolled up into history. */
const RZ_DOL_PROG = 90;
const RZ_GUZIK_PROG = 160;
function rzStanPrzewijania() {
  return { przyDole: true, scroll: 0, nowe: 0, ostKlucz: null, ostIle: 0 };
}
function rzPoRysujKrok(st, { k, ile, blysk, wymusDol, przyszlo = ile - st.ostIle }) { // przyszlo: how many are newer than the newest he had here; older ones, loaded from above, are not news
  const zmianaWatku = k !== st.ostKlucz;
  const pierwszeSlowa = !st.ostIle && ile > 0;
  if (blysk) {
    st.przyDole = false;
    st.nowe = 0;
  } else if (wymusDol || zmianaWatku || pierwszeSlowa) {
    st.przyDole = true;
    st.nowe = 0;
  } else if (przyszlo > 0 && !st.przyDole) {
    st.nowe += przyszlo;
  }
  st.ostKlucz = k;
  st.ostIle = ile;
  return st.przyDole && !blysk;
}
function rzPoScrollu(st, { top, height, clientHeight, czekaNaKlatke }) {
  if (!(clientHeight > 0)) return st.przyDole;
  const odDolu = height - top - clientHeight;
  if (czekaNaKlatke && st.przyDole && top === 0 && odDolu >= RZ_DOL_PROG) return true;
  st.scroll = top;
  if (odDolu < RZ_DOL_PROG) {
    st.przyDole = true;
    st.nowe = 0;
  } else {
    st.przyDole = false;
  }
  return st.przyDole;
}
/* </rozmowa-przewijanie> */
/* <rozmowa-kanaly> (worker/rozmowa-watki.test.mjs runs this part by itself)
   Discord/forum channel grouping: kanal/1 conversations grouped by category (uncategorized first, then categories
   alphabetically; inside each category by kolejnosc ascending, then nazwa). */
function rzGrupujKanaly(watki) {
  const por = (a, b) => String(a || '').localeCompare(String(b || ''), 'pl', { sensitivity: 'base' });
  const kol = (w) => (w.kanal && typeof w.kanal.kolejnosc === 'number' && Number.isFinite(w.kanal.kolejnosc) ? w.kanal.kolejnosc : Number.POSITIVE_INFINITY);
  const posort = [...watki].filter(w => w && w.kanal).sort((a, b) => {
    const ka = String(a.kanal.kategoria || '').trim(), kb = String(b.kanal.kategoria || '').trim();
    if (ka !== kb) { if (!ka) return -1; if (!kb) return 1; const c = por(ka, kb); if (c) return c; }
    const kc = kol(a) - kol(b);
    if (kc) return kc;
    return por(a.kanal.nazwa, b.kanal.nazwa) || (a.k < b.k ? -1 : 1);
  });
  const grupy = [];
  for (const w of posort) {
    const kat = String(w.kanal.kategoria || '').trim();
    const ost = grupy[grupy.length - 1];
    if (ost && ost.kategoria === kat) ost.kanaly.push(w);
    else grupy.push({ kategoria: kat, kanaly: [w] });
  }
  return grupy;
}
/* The word from which we ask the house for older ones. The list of words brings the newest thousand of the whole house, so of this talk we hold everything since `od`; asked only after
   its last page, the house gave again what was already on the screen, and he would click ten times for nothing (tried on 24 Dec with 1500 words) */
function rzKursorStarszych({ slowa, id, od, starszeOd }) {
  let k = slowa.get(starszeOd);
  if (od) for (const s of slowa.values()) if (s.utworzono >= od && s.cechy.reakcja !== true && Array.isArray(s.cechy.dotyczy) && s.cechy.dotyczy.includes(id) && (!k || s.utworzono < k.utworzono)) k = s;
  return k ? k.id : starszeOd;
}
function rzMaStarsze({ strSt, ileKanalu, mamy }) {
  if (!strSt || !strSt.wiecej || !strSt.starszeOd) return false;
  if (Number.isInteger(ileKanalu) && ileKanalu >= 0 && mamy >= ileKanalu) return false;
  return true;
}
/* </rozmowa-kanaly> */
const rzWszyscyId = () => ((D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}).Jaskinia || null;
const rzCicho = () => rzJson(KEY_RZ_CICHO, {});
/* A visit to a talk. The talk is read the moment he opens it, as before (the number in the list and in the bar goes down); what was new when he came keeps its mark in a wide
   window while he is here, also after a reload, until he opens the matter. od: how far he had read when he came; w: the matters opened since, by their first word, and how far;
   m: the one open now; t: when he was last seen here. Half an hour away, and he comes anew */
const RZ_WIZYTA = 30 * 60e3;
function rzWizyta(k) {
  RZ.wizyty ??= rzJson(KEY_RZ_WIZYTY, {});
  const z = RZ.wizyty[k], teraz = Date.now(); if (z && z.w && teraz - z.t < RZ_WIZYTA) return z;
  return RZ.wizyty[k] = { od: rzJson(KEY_RZ_WIDZ, {})[k] || new Date(teraz - 864e5).toISOString(), t: teraz, w: {} };
}
const rzWizytyZapisz = () => lsSet(KEY_RZ_WIZYTY, JSON.stringify(RZ.wizyty = Object.fromEntries(Object.entries(RZ.wizyty || {}).sort((a, b) => b[1].t - a[1].t).slice(0, 12))));
function rzWatki() {
  const dom = rzWszyscyId();
  const pusteZKan = [...RZ.puste.values(), ...[...RZ.kanaly.values()].map(k => ({ k: k.id, dotyczy: [k.id] }))];
  const watki = rzZloz(RZ.slowa.values(), dom, pusteZKan), przeczytane = rzJson(KEY_RZ_WIDZ, {}), cicho = rzCicho();
  for (const w of watki) {
    w.kanal = RZ.kanaly.get(w.k) || null;
    w.ost = w.slowa[w.slowa.length - 1] || null;
    const rz = w.dotyczy.length ? rzNazwa(w.dotyczy[0]) : null;
    w.nazwa = w.tytul ? { co: 'wątek', nazwa: w.tytul, przy: rz ? rz.nazwa : null } : w.k === dom ? { co: 'wszyscy', nazwa: t('Wszyscy'), repo: 'Jaskinia' } : w.kanal ? { co: 'kanał', nazwa: w.kanal.nazwa, kanal: w.kanal } : w.dotyczy.length > 1 ? rzNazwaWielu(w.dotyczy) : rzNazwa(w.k);
    w.wszyscy = w.k === dom;
    w.cicho = !w.wszyscy && !!cicho[w.k];
    w.nowe = w.cicho ? 0 : w.slowa.filter(s => s.utworzono > (przeczytane[w.k] || '') && !rzAutor(s).ja).length;
    w.stan = w.slowa.length ? rzStan(w) : null;
  }
  return watki;
}
/* what happens with his word: the newest answer with a state, not his own (the same rule as worker/rozmowa.mjs) */
const RZ_STANY = { biore: ['Wzięte: {0}', 'biore', 'Wzięte'], zrobione: ['Zrobione: {0}', 'zrob', 'Zrobione'], 'nie-biore': ['Nie bierze: {0}', 'nie', 'Nie bierze'] };
function rzStan(w) {
  const z = w.slowa.filter(s => RZ_STANY[s.cechy.stan] && !rzWlasciciel(s.utworzyl)).pop();
  if (z) return { co: z.cechy.stan, od: rzAutor(z).imie, kiedy: z.utworzono };
  // "nobody took it yet" only when the house's conversation route says so for his word in this conversation
  const jego = w.slowa.filter(s => rzAutor(s).ja && !s.cechy.odpowiada_na);
  const u = typeof rozmowaDomu !== 'undefined' && rozmowaDomu && Array.isArray(rozmowaDomu.uwagi) ? rozmowaDomu.uwagi.find(x => jego.some(s => s.id === x.id)) : null;
  return u && Object.prototype.hasOwnProperty.call(u, 'stan') && u.stan === null ? { co: 'nikt' } : null;
}
function rzStanEl(st, krotko) {
  if (!st) return null;
  if (st.co === 'nikt') return h('span', { class: 'rz-stan', text: t('nikt jeszcze nie wziął') });
  const [tx, kl, kr] = RZ_STANY[st.co], ms = Date.parse(st.kiedy), cale = t(tx, st.od) + (ms && !krotko ? ' · ' + ago(Math.round(ms / 1000)) : ''), samo = cale.startsWith(t(kr)) ? t(kr) : cale;
  return h('span', { class: 'rz-stan rz-' + kl, title: ms ? cale + ' · ' + new Date(ms).toLocaleString() : null }, samo, h('span', { class: 'rz-stan-od', text: cale.slice(samo.length) })); // a narrow column leaves out who and when
}
/* over the chat under a window stands what was said last: an old „Zrobione … 8 dni temu” stayed there after his new word (24 Dec) */
function rzOstatnieEl(w) {
  const s = w.ost; if (!s) return null;
  if (w.stan && w.stan.kiedy === s.utworzono) return rzStanEl(w.stan);
  const a = rzAutor(s);
  return h('span', { class: 'rz-stan', text: a.ja ? t('czeka') : t('{0} · {1}', a.imie, rzKiedy(s.utworzono)), title: rzKiedy(s.utworzono) });
}
const rzKiedy = (iso) => { const ms = Date.parse(iso); return ms ? ago(Math.round(ms / 1000)) : ''; };
const RZ_DATY = { godzina: { hour: '2-digit', minute: '2-digit' }, dzien: { weekday: 'long', day: 'numeric', month: 'long' }, data: { day: 'numeric', month: 'short' } }, rzFormaty = new Map(); // a formatter is dear to make, and a talk asks for hundreds of dates
const rzData = (iso, jak) => { const d = new Date(iso), k = prefs.lang + jak; if (!rzFormaty.has(k)) rzFormaty.set(k, new Intl.DateTimeFormat(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', RZ_DATY[jak])); return isNaN(d) ? '' : rzFormaty.get(k).format(d); };
const rzGodzina = (iso) => rzData(iso, 'godzina'), rzDzien = (iso) => rzData(iso, 'dzien'), rzDoba = (iso) => new Date(iso).toDateString();
const rzPadlo = (iso) => (rzDoba(iso) === new Date().toDateString() ? '' : rzData(iso, 'data') + ' ') + rzGodzina(iso); // the hour, and the day when it was not today
/* a word's text: lines kept, a leading "#" becomes a heading line, **x** becomes bold; never HTML from the house */
function rzTresc(txt) {
  const out = [];
  for (const linia of String(txt).split('\n')) {
    const hd = /^\s{0,3}#{1,6}\s+(.*)$/.exec(linia);
    const tekst = hd ? hd[1] : linia;
    const el = h(hd ? 'strong' : 'span', { class: hd ? 'rz-hd' : null });
    tekst.split(/(\*\*[^*]+\*\*)/).forEach(c => el.append(...(/^\*\*[^*]+\*\*$/.test(c) ? [h('b', { text: c.slice(2, -2) })] : zLinkami(c)))); // 59a-linki.js: an address in a word can be clicked
    out.push(el, '\n');
  }
  out.pop();
  return wlWyroznij(out); // „@Imię” jak w Discordzie (55f)
}
function rzStyl() {
  if (document.getElementById('rz-styl')) return;
  document.head.append(h('style', { id: 'rz-styl', text: `
.rz{display:grid;grid-template-columns:min(var(--pn-l,300px),38%) minmax(0,1fr);height:100%;min-height:0;font-size:14px;color:var(--ink)}
.rz.waski{grid-template-columns:minmax(0,1fr)}.rz.waski .pn-u{display:none}.rz.waski .pn.zw>:not(.pn-u){display:revert!important}.rz.waski.otwarty .rz-l{display:none}.rz.waski:not(.otwarty) .rz-w{display:none}
.rz-l{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--rule);background:var(--ground-2)}.rz.waski .rz-l{border-right:0}
.rz-l-gor{display:flex;gap:6px;align-items:center;padding:10px 10px 6px}
.rz-napisz{display:none;align-items:center;gap:8px;margin:8px 12px 10px;padding:0 12px;height:38px;flex:none;border:1px solid var(--rule-2);border-radius:10px;background:var(--plate);color:var(--ink-3);font:inherit;text-align:left;cursor:text}.rz-napisz span{flex:1}.rz-napisz:hover{border-color:var(--hand)}.rz.waski:not(.jeden) .rz-napisz:not([hidden]){display:flex}
.rz-sz{flex:1;min-width:0;margin:0;padding:7px 12px;border-radius:999px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink);font:inherit;font-size:13px}
.rz-nowy-k{all:unset;flex:none;cursor:pointer;display:inline-flex;align-items:center;gap:4px;padding:6px 10px;border-radius:999px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink-2);font:700 12px var(--font-display);white-space:nowrap}
.rz-nowy-k:hover,.rz-nowy-k:focus-visible{color:var(--ink);border-color:var(--hand);outline:none}
.rz-hash{width:28px;height:28px;border-radius:8px;background:var(--plate-2);color:var(--hand);font:800 15px var(--font-display)}
.rz-k-opis{font-size:12px;color:var(--ink-3);max-width:46ch;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rz-przyp-bar{border-bottom:1px solid var(--rule);background:color-mix(in srgb,var(--hand) 6%,var(--ground-2));padding:6px 16px;font-size:12.5px}
.rz-przyp-bar summary{cursor:pointer;font-weight:700;color:var(--ink-2);user-select:none}
.rz-przyp-lista{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;margin-top:6px}
.rz-przyp-poz{display:flex;gap:8px;align-items:baseline;background:var(--plate);border:1px solid var(--rule);border-radius:8px;padding:6px 10px}
.rz-przyp-skok{all:unset;cursor:pointer;flex:1;min-width:0;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rz-przyp-skok:hover{color:var(--link)}
.rz-przyp-odp{all:unset;cursor:pointer;flex:none;font-size:11.5px;color:var(--ink-3);padding:1px 6px;border-radius:6px}
.rz-przyp-odp:hover{color:var(--ink);background:var(--plate-2)}
.rz-skad{all:unset;cursor:pointer;color:var(--ink-3);font-size:11.5px;max-width:34ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rz-skad:hover,.rz-skad:focus-visible{color:var(--link);text-decoration:underline}
.rz-nowe-od{display:flex;align-items:center;gap:10px;margin:14px 0 8px;color:var(--hand);font:700 12px var(--font-display)}.rz-nowe-od::before,.rz-nowe-od::after{content:'';flex:1;border-top:1px solid color-mix(in srgb,var(--hand) 55%,transparent)}
.rz-starsze{all:unset;cursor:pointer;display:block;margin:8px auto 12px;padding:6px 14px;border-radius:999px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink-2);font:700 12.5px var(--font-display);text-align:center}
.rz-starsze:hover,.rz-starsze:focus-visible{color:var(--ink);border-color:var(--hand)}
.rz-starsze[disabled]{opacity:.55;cursor:default}
.rz-sz:focus-visible,.rz-r:focus-visible,.rz-te:focus-visible,.rz-pop-in:focus-visible{outline:2px solid var(--hand);outline-offset:1px}
.rz-lista{overflow:auto;min-height:0;flex:1;padding:0 6px 8px}
.rz-g{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);padding:10px 8px 4px}
.rz-r{all:unset;box-sizing:border-box;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;padding:8px;border-radius:var(--r-m,8px);cursor:pointer}
.rz-r:hover{background:var(--plate)}.rz-r.on{background:color-mix(in srgb,var(--hand) 12%,var(--plate-2))}
.rz-r .rz-t{display:grid;min-width:0;gap:1px}.rz-r b{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-r.nowy b{color:var(--ink)}
.rz-r .rz-p{font-size:12.5px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-r.nowy .rz-p{color:var(--ink-2)}
.rz-r .rz-k{display:grid;justify-items:end;gap:5px;font-size:11px;color:var(--ink-3)}
.rz-kropka{min-width:9px;height:9px;border-radius:5px;background:var(--hand)}.rz-kropka.n{min-width:18px;height:18px;border-radius:9px;display:grid;place-items:center;color:var(--ground);font-size:11px;font-weight:700;padding:0 5px}
.rz-cz{background:color-mix(in srgb,var(--hand) 14%,transparent);color:var(--hand)}.rz-cz b{color:var(--hand)}.rz-cz:hover{background:color-mix(in srgb,var(--hand) 22%,transparent)}
.rz-av{flex:none;display:inline-grid;place-items:center;border-radius:50%;font:700 11.5px var(--font-display);color:#10131f;background:hsl(var(--rz-h) 58% 66%)}
.rz-av.ja{background:var(--ink);color:var(--ground)}
.rz-pin{color:var(--ink-3);font-size:11px}
.rz-w{min-height:0;min-width:0;height:100%;position:relative}.rz-stol{display:grid;grid-template:auto minmax(0,1fr) auto / minmax(0,1fr);height:100%;min-height:0;min-width:0;position:relative;container:stol / inline-size}
.rz-gl{grid-area:1/1;display:flex;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid var(--rule);white-space:nowrap;overflow:hidden}.rz-gl>*{flex:none}.rz-gl>h3{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rz-gl>.rz-k-opis{flex:0 1 auto}.rz-gl.mierzy>:is(h3,.rz-k-opis){flex:none}
.rz-gl.bez-ile>.rz-ile,.rz-gl.bez-stanu>.rz-stan,.rz-gl.bez-co>:is(.rz-co,.rz-k-opis),.rz-gl.bez-slow>.rz-chip:not(.rz-gdzieb)>.ic+span,.rz-gl.bez-powrotu>.rz-wstecz>span{display:none}.rz-gl.bez-slow{gap:5px}.rz-gl.bez-slow>.rz-chip:not(.rz-gdzieb){border-color:transparent;padding-inline:5px}
.rz-gl.bez-duze>.rz-duze>span,.rz-gl.bez-przy .rz-gdzie,.rz.jeden .rz-gl.bez-guzikow>.rz-chip:not(.rz-gdzieb,.rz-schowaj),.rz:not(.jeden) .rz-gl.bez-guzikow>.rz-chip:not(.rz-gdzieb){display:none}.rz-gl.bez-slow>.rz-chip.rz-slowo{border-color:var(--rule-2);padding-inline:9px}.rz-gl.ciasna-nazwa>.rz-gdzieb{flex:0 1 auto;min-width:0}.rz-gl.ciasna-nazwa>.rz-gdzieb>b{overflow:hidden;text-overflow:ellipsis;min-width:0}.rz-gl>.rz-duze{gap:4px}.rz-gl h3{margin:0;font:800 16px var(--font-display);letter-spacing:.01em}.rz-gl small{color:var(--ink-3);font-size:12px}.rz-gl>.rz-sp{flex:1}
.rz-chip{all:unset;cursor:pointer;display:inline-flex;gap:5px;align-items:center;font-size:12px;color:var(--ink-2);border:1px solid var(--rule-2);border-radius:999px;padding:1px 9px}.rz-chip:hover{color:var(--ink);border-color:var(--ink-3)}.rz-chip:focus-visible{outline:2px solid var(--hand)}
.rz-co{font-size:12px;color:var(--ink-3)}
.rz-ikona{width:34px;height:34px;background:var(--plate-2);color:var(--hand)}
.rz-odnoga{all:unset;cursor:pointer;display:flex;gap:7px;align-items:baseline;margin-top:5px;padding:4px 10px;border-radius:8px;background:var(--plate);font-size:12.5px;color:var(--ink-2)}.rz-odnoga:hover{background:var(--plate-2)}.rz-odnoga b{color:var(--link)}
.rz.jeden .rz-gl{padding:4px 8px 4px 12px;gap:6px}.rz.jeden .rz-gdzieb b{font:800 13px var(--font-display);color:var(--ink)}.rz.jeden .rz-ile{display:none}
.rz.jeden .rz-tok{padding:2px 12px 6px}.rz.jeden .rz-pisz{padding:5px 12px 7px}.rz.jeden .rz-pusto{margin:6px 0}
.rz.jeden .rz-dz{margin:6px 0 2px}.rz.jeden .rz-tx{font-size:13.5px;line-height:1.5}.rz.jeden .rz-schowaj{padding:1px 8px}
.rz.jeden .rz-tok>*,.rz.jeden .rz-pisz>*{max-width:none;margin-inline:0}.rz.jeden .rz-s{max-width:96ch}
.rz-chip{white-space:nowrap}.rz-gl>.rz-chip{flex:none}.rz-gl>.rz-chip>*{flex:none}.rz-gl.ciasna-nazwa>.rz-gdzieb{flex:0 1 auto}.rz-gl.ciasna-nazwa>.rz-gdzieb>b{flex:0 1 auto}
.jk.phone .rz-chip,.jk.phone .rz-wstecz{min-height:36px;padding-inline:13px;font-size:13.5px}.jk.phone .rz-gl.bez-slow>.rz-chip{min-width:38px;justify-content:center}.jk.phone .rz-ak{gap:18px;font-size:13.5px}.jk.phone .rz-ak button{padding:7px 0}
.rz-stan{display:inline-block;border:1px solid var(--rule-2);border-radius:999px;padding:1px 9px;font-size:12px;color:var(--ink-2);white-space:nowrap}
.rz-stan.rz-biore{border-color:var(--hand);color:var(--hand)}.rz-stan.rz-zrob{border-color:var(--ok);color:var(--ok)}.rz-stan.rz-nie{color:var(--ink-3)}
.rz-r .rz-stan{font-size:11px;padding:0 7px;justify-self:start;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rz-tok{grid-area:2/1;overflow:auto;min-height:0;padding:6px 16px 14px;overscroll-behavior:contain}
.rz-tok>*,.rz-pisz>*{max-width:940px;margin-inline:auto;width:100%;box-sizing:border-box}
.rz-cz-t{display:block;color:var(--ink-3);font-size:11px;margin:6px 0 -2px}
.rz-dz{display:flex;align-items:center;gap:10px;color:var(--ink-3);font-size:11.5px;margin:16px 0 6px}.rz-dz::before,.rz-dz::after{content:"";flex:1;border-top:1px solid var(--rule)}
.rz-gr{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 12px;padding:4px 0}
.rz-kto{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.rz-kto b{font-size:14px;color:hsl(var(--rz-h) 62% 70%)}.rz-gr.ja .rz-kto b{color:var(--ink)}.rz-kto small{color:var(--ink-3);font-size:11.5px}
:root[data-theme="light"] .rz-gr:not(.ja) .rz-kto b{color:hsl(var(--rz-h) 55% 34%)}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .rz-gr:not(.ja) .rz-kto b{color:hsl(var(--rz-h) 55% 34%)}}
.rz-s{position:relative;max-width:78ch;margin:3px 0 8px;padding:2px 0}
.rz-gr.ja .rz-s{border-left:3px solid var(--rule-2);padding-left:10px}
.rz-tx{white-space:pre-wrap;line-height:1.6;font-size:14.5px;overflow-wrap:anywhere}.rz-hd{font-size:15px}
.rz-s.zw .rz-tx{max-height:9.6em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)}
.rz-q{all:unset;cursor:pointer;display:block;margin:2px 0 4px;padding:3px 9px;border-left:3px solid var(--rule-2);background:var(--plate);border-radius:0 6px 6px 0;font-size:12.5px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;box-sizing:border-box}
.rz-ak{display:flex;gap:12px;font-size:12px;margin-top:3px}.rz-ak button{all:unset;cursor:pointer;color:var(--ink-3)}.rz-ak button:hover,.rz-ak button:focus-visible{color:var(--link);text-decoration:underline}
.rz-ak .rz-wiecej{color:var(--link)}.rz-s.blysk{animation:rz-b 1.4s}@keyframes rz-b{0%{background:color-mix(in srgb,var(--hand) 22%,transparent)}100%{background:transparent}}
.rz-dok{font-size:11.5px;color:var(--ok)}
.rz-pisz{grid-area:3/1;min-width:0;border-top:1px solid var(--rule);padding:7px 12px 8px;container:pole / inline-size}
.rz-dol{all:unset;grid-area:2/1;align-self:end;justify-self:end;margin:0 18px 12px 0;z-index:3;cursor:pointer;display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:999px;font:700 12.5px var(--font-display);background:var(--plate-2);color:var(--ink);border:1px solid var(--rule-2);box-shadow:var(--shadow,0 4px 14px #0005)}
.rz-dol[hidden]{display:none}.rz-dol.nowe{background:var(--hand);color:#1b0d06;border-color:var(--hand)}
.rz-dol:hover{border-color:var(--hand)}.rz-dol:focus-visible{outline:2px solid var(--hand);outline-offset:2px}
.rz.jeden .rz-dol{margin:0 12px 8px 0;padding:4px 10px;font-size:12px}
.rz-odp{display:flex;gap:8px;align-items:center;margin-bottom:5px;font-size:12px;color:var(--ink-2);background:var(--plate);border-left:3px solid var(--hand);padding:3px 8px;border-radius:0 6px 6px 0}.rz-odp span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-odp button{all:unset;cursor:pointer;color:var(--ink-3);padding:0 4px}
.rz-wiersz{position:relative;display:flex;flex-wrap:wrap;align-items:flex-end;box-sizing:border-box;width:100%;min-width:0;padding:1px 2px;border:1px solid var(--rule-2);border-radius:9px;background:var(--plate);cursor:text;transition:border-color .12s}.rz-wiersz:hover{border-color:var(--ink-3)}.rz-wiersz:focus-within{border-color:var(--hand)}
.rz-wiersz>:is(.wl-wrap.wl-flex,textarea){flex:1 0 100%;min-width:0}.rz-wiersz textarea{width:100%;min-width:0;box-sizing:border-box;min-height:28px;margin:0;border:0;border-radius:0;outline:0;background:none;color:var(--ink);padding:4px 34px 4px 7px;font:inherit;font-size:14px;line-height:20px}.rz-wiersz textarea:focus-visible{outline:none}.rz-wiersz textarea::placeholder{color:var(--ink-3)}.rz-wiersz textarea[rows="1"]::placeholder{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rz-pop-in{box-sizing:border-box;background:var(--plate);color:var(--ink);border:1px solid var(--rule-2);border-radius:9px;padding:8px 11px;font:inherit;font-size:14px;line-height:1.45}
.rz-wiersz>:is(.rz-gdzie,.pr-pole){flex:none;box-sizing:border-box;max-width:100%;margin:2px 3px 0}.rz-gdzie,.rz-wiersz .pr-zeslowem{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:100%;height:20px;padding:0 4px;border-radius:5px;cursor:pointer;font-size:12px;color:var(--ink-3);white-space:nowrap}:is(.rz-gdzie,.rz-wiersz .pr-zeslowem)>:is(b,span){overflow:hidden;text-overflow:ellipsis}.rz-gdzie>span{flex:none}
.rz-gdzie b{font-weight:650;color:var(--ink-2)}:is(.rz-gdzie,.rz-wiersz button.pr-zeslowem):hover{background:var(--plate-3);color:var(--ink-2)}.rz-gdzie:hover b{color:var(--ink)}:is(.rz-gdzie,.rz-wiersz .pr-zeslowem):focus-visible{outline:2px solid var(--hand)}.rz-wiersz .pr-zeslowem.bez{text-decoration:line-through}
.rz-hint{display:none;position:absolute;right:36px;bottom:7px;font-size:11.5px;color:var(--ink-3);white-space:nowrap;pointer-events:none}.rz-wiersz:not(.pelny):is(:hover,:focus-within) .rz-hint{display:block}@container pole (max-width:560px){.rz-wiersz .rz-hint{display:none!important}}
.rz-wy{all:unset;position:absolute;z-index:3;right:2px;bottom:1px;box-sizing:border-box;display:grid;place-items:center;width:28px;height:26px;margin:2px;border-radius:7px;cursor:pointer;color:var(--ink-3)}.rz-wy:hover{color:var(--ink);background:var(--plate-2)}.rz-wiersz.pelny .rz-wy{background:var(--hand);color:var(--ground)}.rz-wy:focus-visible{outline:2px solid var(--ink)}.rz-wy[disabled]{opacity:.5;cursor:default}
@container pole (max-width:260px){.rz-wiersz:has(>.rz-gdzie) .rz-wy{top:0;bottom:auto;height:22px}.rz-wiersz:has(>.rz-gdzie) textarea{padding-right:7px}.rz-wiersz>.rz-gdzie{max-width:calc(100% - 34px)}}
.rz-pisz{position:relative}.rz-pisz>.rz-st:not(:empty){position:absolute;left:0;right:0;bottom:100%;z-index:4;box-sizing:border-box;padding:5px 12px;background:var(--plate-2);border-top:1px solid var(--rule-2)}.rz-pisz>.rz-st.cicho{width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);border:0}
.rz-st{font-size:12px;line-height:1.35;color:var(--ink-3)}.rz-st:not(:empty){padding:4px 3px 0}.rz-st.ok{color:var(--ok)}.rz-st.zle{color:var(--hand)}
.rz-pusto{padding:18px;color:var(--ink-2);max-width:60ch;line-height:1.55}.rz-pusto b{color:var(--ink)}
.rz.waski .rz-gl{padding:8px 10px;gap:8px}.rz.waski .rz-gl h3{font-size:15px}
.rz-pinb[aria-pressed="true"]{color:var(--hand);border-color:var(--hand)}
.rz-wstecz{all:unset;cursor:pointer;color:var(--ink-2);font-size:13px;padding:2px 6px 2px 0}
.jk.phone .rz-wiersz textarea{font-size:16px;line-height:22px;min-height:40px;padding:9px 46px 9px 8px}.jk.phone .rz-wiersz :is(.rz-gdzie,.pr-zeslowem){height:28px}.jk.phone .rz-wy{width:40px;height:36px}
.rz-ak{flex-wrap:wrap;row-gap:2px}.rz-ak>:is(.rz-stan,.rz-dok,.rz-wiecej){order:-1}.rz-ak button{white-space:nowrap}
/* a narrow column (his recording of 24 Dec, 410 px wide): the picture of who speaks stands in the line with the name, and the words have the whole width */
@container stol (max-width:520px){.rz-tok{padding-inline:12px}.rz-gr{grid-template-columns:minmax(0,1fr)}.rz-gr>*{grid-area:1/1}.rz-gr>.rz-av{z-index:1;width:22px!important;height:22px!important;font-size:9px}.rz-kto{min-height:22px;align-items:center;padding-left:29px}.rz-gr.ja .rz-s{padding-left:6px}}
/* a wide window: the matters, and the open one beside them */
.rz-w.dwa{display:grid;grid-template-columns:minmax(0,1fr) min(var(--pn-r,740px),calc(100% - max(320px,35%)))}.rz-w.dwa[data-pn-temat="l"]{grid-template-columns:min(var(--pn-l,740px),calc(100% - max(320px,35%))) minmax(0,1fr)}.rz-w.dwa[data-pn-temat="l"]>.rz-ot{order:-1;border-left:0;border-right:1px solid var(--rule)}
.rz-tm{display:grid;grid-template:fit-content(45%) minmax(0,1fr) auto / minmax(0,1fr);min-width:0;min-height:0;position:relative;container:tematy / inline-size}
.rz-ot{display:flex;flex-direction:column;min-width:0;min-height:0;border-left:1px solid var(--rule);background:var(--plate)}.rz-ot>.rz-stol{flex:1;height:auto}
.rz-w.dwa .rz-gl,.rz-ot>.pn-h{box-sizing:border-box;height:34px;padding-block:0}.rz-w.dwa .rz-gl{padding-inline:14px 8px;gap:9px}.rz-w.dwa .rz-gl h3{font:700 13.5px var(--font-text)}
.rz-w.dwa .rz-gl .rz-chip{border-color:transparent;padding-inline:6px}.rz-w.dwa .rz-gl .rz-chip:hover{background:var(--plate-2)}
.rz-ot>.pn-h{background:none;padding-left:14px}.rz-ot>.pn-h b{flex:none;max-width:50%;font-size:13px;font-weight:700;color:var(--ink)}.rz-ot-o{flex:1;min-width:0;display:flex;align-items:center;gap:9px;margin-left:8px;font-weight:400;white-space:nowrap;overflow:hidden}.rz-ot-o>*{flex:none}.rz-ot>.pn-h .rz-skad{display:block;width:auto;height:auto;font-size:12px;color:var(--ink-2)}.rz-ot>.pn-h .rz-skad:hover{background:none;color:var(--link)}.rz-ot-o small{font-size:12px;color:var(--ink-3)}
.rz-tm-g{grid-area:1/1;display:flex;flex-direction:column;min-height:0;overflow:hidden}.rz-tm-g>.rz-gl{flex:none}.rz-tm-g>.rz-przyp-bar{min-height:0;overflow:auto;padding:4px 8px 4px 14px}.rz-tm-g .rz-przyp-lista{gap:0;margin:2px 0 0 12px}.rz-tm-g .rz-przyp-poz{padding:3px 0 3px 6px;border:0;border-radius:6px;background:none}.rz-tm-g .rz-przyp-poz:hover{background:var(--plate-2)}
.rz-tm-p{grid-area:3/1}.rz-tl{grid-area:2/1;overflow:auto;min-height:0;padding:2px 6px 6px;overscroll-behavior:contain}.rz-tl .rz-dz{margin:10px 8px 4px}.rz-tl .rz-nowe-od{margin:8px 8px 4px}
.rz-te{all:unset;box-sizing:border-box;position:relative;display:grid;grid-template-columns:28px minmax(0,1fr);column-gap:10px;width:100%;padding:7px 8px 8px;border-radius:8px;cursor:pointer}.rz-te>.rz-av{grid-row:1/3;margin-top:2px}.rz-te>:not(.rz-av){grid-column:2}
.rz-te:hover{background:var(--plate-2)}.rz-te.on{background:color-mix(in srgb,var(--hand) 12%,var(--plate-2))}
.rz-te-g{display:flex;align-items:baseline;gap:8px;min-width:0;line-height:18px}.rz-te-g b{font-size:13px;font-weight:650}.rz-te-g small{font-size:11.5px;color:var(--ink-3);white-space:nowrap}.rz-te-g .rz-kropka{margin-left:auto;align-self:center;color:var(--ground)}
.rz-te-x{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-size:13.5px;line-height:19px;color:var(--ink-2)}.rz-te-x b{color:var(--ink)}.rz-te.nowy .rz-te-x,.rz-te.on .rz-te-x{color:var(--ink)}.rz-te.nowy .rz-te-g b{font-weight:800}
.rz-te-d{display:flex;align-items:center;gap:7px;min-width:0;margin-top:3px;white-space:nowrap}.rz-te-d:empty{display:none}.rz-te-d small{font-size:11.5px;color:var(--ink-3);min-width:0;overflow:hidden;text-overflow:ellipsis}.rz-te-na{flex:0 1 auto}.rz-te-w{flex:none}.rz-te-ost::before,.rz-te-na::before{content:'· '}@container tematy (max-width:539px){.rz-te-ost,.rz-te-d .rz-stan-od{display:none}}.rz-te-d .rz-stan{margin-left:auto;flex:none}.rz-te-d .rz-stan:not([class*=' rz-']){color:var(--ink-3)}.rz-w.dwa :is(.rz-te-d,.rz-ot-o,.rz-ak) .rz-stan{font-size:11px;line-height:15px;padding:0 7px;border-color:color-mix(in srgb,currentColor 45%,transparent)}
@container tematy (min-width:680px){.rz-te{grid-template:18px 1fr / 28px minmax(0,1fr) 184px}.rz-te>.rz-te-g{grid-area:1/2}.rz-te>.rz-te-x{grid-area:2/2}.rz-te>.rz-te-d{grid-area:1/3/3/4;display:grid;grid-template-columns:auto minmax(0,1fr);align-content:start;align-items:center;justify-items:start;gap:2px 6px;margin:1px 0 0 14px}.rz-te-d>*{line-height:17px}.rz-te-d>:is(.rz-te-ost,.rz-stan,.rz-te-na,.rz-te-w){grid-column:1/3;margin:0;max-width:100%;box-sizing:border-box}.rz-te-w{padding-right:26px}.rz-te-ost::before,.rz-te-na::before{content:none}.rz-te-g .rz-kropka{position:absolute;top:8px;right:8px}}
.rz-te-kto{display:inline-flex;flex:none}.rz-te-kto .rz-av{font-size:7.5px}.rz-te-kto .rz-av+.rz-av{margin-left:-4px;box-shadow:0 0 0 1.5px var(--ground-2)}
.rz-w.dwa .rz-ot .rz-tok{padding:8px 18px 14px 14px}.rz-w.dwa :is(.rz-tok,.rz-pisz)>*{max-width:none}
.rz-ot .rz-gr{gap:0 11px}.rz-ot .rz-s{max-width:664px}@container stol (min-width:900px){.rz-w.dwa .rz-ot .rz-gr{grid-template-columns:28px 128px minmax(0,1fr)}.rz-w.dwa .rz-ot .rz-gr>div{display:contents}.rz-w.dwa .rz-ot .rz-kto{grid-column:2;grid-row:1/span 40;align-self:start;flex-direction:column;align-items:flex-start;gap:0;margin-top:4px}.rz-w.dwa .rz-ot .rz-gr>div>:not(.rz-kto){grid-column:3}.rz-w.dwa .rz-ot .rz-av{grid-column:1;grid-row:1/span 40;margin-top:4px}}.rz-ot .rz-tx{font-size:15px;line-height:1.55}.rz-ot .rz-s.zw .rz-tx{max-height:31em}
/* with a mouse the actions show under the word he points at; their row is the gap between two words, with nothing added to it */
@media (hover:hover) and (pointer:fine){.rz-s .rz-ak button:not(.rz-wiecej){opacity:0;transition:opacity .12s}.rz-s:hover .rz-ak button,.rz-s:focus-within .rz-ak button{opacity:1}.rz-s{margin:1px 0 3px;padding:1px 0}.rz-ak{margin-top:1px;line-height:17px}.rz-ot .rz-dz{margin:4px 0 3px}}
` }));
}
/* The header of a talk stands in one row at every width: what matters less goes first and whole, as in the head of a window (zmiescGlowe, 50-shell.js); the name is the last to be cut */
// the chips say flex:none for themselves: their „all:unset” undid the row's rule, so they were squeezed, the words ran into each other and the row never knew it was too narrow
const RZ_CIASNO = ['bez-ile', 'bez-stanu', 'bez-co', 'bez-slow', 'bez-powrotu', 'bez-duze', 'bez-przy', 'bez-guzikow', 'ciasna-nazwa']; // the name and the way out stay: at 180 px the chat under a window had no „×” and no name (24 Dec)
function rzZmiescNaglowek(gl) {
  if (!gl || !gl.clientWidth) return;
  gl.classList.remove(...RZ_CIASNO); gl.classList.add('mierzy');
  for (const k of RZ_CIASNO) { if (gl.scrollWidth <= gl.clientWidth + 1) break; gl.classList.add(k); }
  gl.classList.remove('mierzy');
  gl.scrollLeft = 0; // a button focused past the edge had pushed the whole row left („przy:” off the screen, a phone, 24 Dec)
}
/* The field in which he writes to us, one for all places: the conversation at every width, the chat under a window, „Powiedz agentom” (55-feedback.js), an answer in „Czeka na Ciebie”
   (55b-czeka.js). His words of 24 Dec, 16:26: „ten żulty button wyślij na prawo serio jest tragiczny !!”, and on the recording of the same day, in a narrow window: „emrgencja jest chujowa, (…) ile to przestrzeni
   marnuje”: „do: Wszyscy” and the arrow took the field (45 px of it at a window of 180 px) and it jumped up and to the whole width after four letters. So the field has one shape, whatever
   is in it: what goes with the word (chip) stands quietly over the text, the text has the whole width from the first letter, the arrow lies in the corner of the field. Only the height
   follows the text. najwyzej: how high it may grow, then the text scrolls */
function rzPole(ta, { chip = null, hint = null, wyslij, tytul, najwyzej = () => innerHeight * 0.4 }) {
  rzStyl();
  const wy = h('button', { class: 'rz-wy', type: 'button', title: tytul || t('Wyślij (Enter)'), 'aria-label': t('Wyślij'), onclick: wyslij }, icon('t_wyslij', 16));
  const el = h('div', { class: 'rz-wiersz' }, chip, ta, hint, wy);
  ta.style.resize = 'none'; let szer = 0; // it grows by itself
  const dopasuj = () => {
    if (!el.clientWidth) return;
    ta.style.height = 'auto'; el.classList.toggle('pelny', !!ta.value.trim()); ta.style.height = Math.min(ta.scrollHeight, najwyzej()) + 'px';
    const okno = el.closest('.jk-menu:not(.sheet)'), dol = okno ? okno.getBoundingClientRect().bottom - innerHeight + 8 : 0; if (dol > 0) okno.style.top = Math.max(8, parseFloat(okno.style.top) - dol) + 'px'; // a small writing window that grows stays on the screen
  };
  ta.addEventListener('input', dopasuj);
  el.addEventListener('pointerdown', e => { if (e.target === el || e.target === hint) { e.preventDefault(); ta.focus(); } });
  const ro = new ResizeObserver(() => { if (!el.isConnected) { ro.disconnect(); return; } if (el.clientWidth !== szer) { szer = el.clientWidth; dopasuj(); } }); ro.observe(el);
  return Object.assign(el, { dopasuj, strzalka: wy });
}
/* The children of `el` become `dzieci`, and those that were there already do not move */
function rzUstawDzieci(el, dzieci) {
  const maja = new Set(dzieci); for (const x of [...el.childNodes]) if (!maja.has(x)) x.remove();
  let x = el.firstChild; for (const d of dzieci) if (x === d) x = d.nextSibling; else el.insertBefore(d, x);
}
/* The words drawn anew (nowy) against those on the screen (stary): what says the same stays the same element, so the text he has marked stays marked and nothing blinks. Until
   24 Dec every word said anywhere in the house replaced them all. A group that grew by a word keeps the others; a word with the reactions open under his hand waits until he picks */
function rzTeSame(stary, nowy) {
  const byly = [...stary.children], html = new Map(), wolne = new Set(byly), mowi = x => x.outerHTML.replaceAll(' blysk', ''), pierwsze = x => x.classList.contains('rz-gr') && x.querySelector('.rz-s')?.id;
  for (const x of byly) { const k = mowi(x); if (html.has(k)) html.get(k).push(x); else html.set(k, [x]); }
  const te = [...nowy.children].map(x => { const o = html.get(mowi(x))?.shift(); if (o) wolne.delete(o); return o || x; });
  return te.map(x => {
    if (x.parentNode !== nowy) return x;
    const id = pierwsze(x), o = [...wolne].find(y => (id ? pierwsze(y) === id : x.id && y.id === x.id && (y.querySelector('.rz-wyb') || (y.dataset.w === x.dataset.w && [...y.querySelectorAll('video')].some(v => !v.paused || v.currentTime > 0 || v.playbackRate !== 1))))); if (!o) return x;
    wolne.delete(o); if (id) rzUstawDzieci(o.lastChild, rzTeSame(o.lastChild, x.lastChild)); return o;
  });
}
function renderRozmowa(box, c) {
  rzStyl();
  const st = c.win.st;
  const root = h('div', { class: 'rz' });
  const szukaj = h('input', { class: 'rz-sz', type: 'search', placeholder: t('Szukaj w rozmowach'), 'aria-label': t('Szukaj w rozmowach'), value: st.szukaj || '' });
  const nowyKanalBtn = h('button', { class: 'rz-nowy-k', type: 'button', hidden: !miejsceJa, title: t('Nowy kanał rozmowy (z kategorią i przypięciami)'), onclick: e => kanalDialog(e.currentTarget, null) }, icon('plus', 12), h('span', { text: t('Kanał') }));
  const lista = h('div', { class: 'rz-lista', role: 'list' });
  // The talk. In a narrow window one stream of words; from RZ_SZEROKO the matters stand on the left (tem) and the open one beside them (ot, pulled and folded by the hand).
  // `stol` holds what he reads and the field under it in both, so a place in the words is kept by the same means
  const stol = h('div', { class: 'rz-stol' }), tem = h('div', { class: 'rz-tm' }), ot = h('aside', { class: 'rz-ot', 'aria-label': t('Otwarty temat') });
  const watek = h('section', { class: 'rz-w', 'aria-label': t('Wątek') }, stol), dwa = () => watek.classList.contains('dwa');
  // a narrow window shows the list first: the way to the field stands under it, where the field stands in a talk (25 Dec, somebody else's hand: „do pola jest jeszcze klik”, and which one it did not know)
  const napisz = h('button', { class: 'rz-napisz', type: 'button', hidden: !!st.watek, onclick: () => { ustaw({ watek: rzWszyscyId() }); stan.wymus = true; rysuj(); requestAnimationFrame(() => stol.querySelector('.rz-in')?.focus()); } }, h('span', { text: t('Napisz do nas wszystkich…') }), icon('t_wyslij', 16));
  obUpusc(root); // a picture dropped on the talk goes to its field
  root.append(h('div', { class: 'rz-l' }, h('div', { class: 'rz-l-gor' }, szukaj, nowyKanalBtn), lista, napisz), watek);
  box.append(root);
  if (!c.przy) panelOkna(c, { root, panel: root.firstChild, strona: 'l', min: 200, max: 560, dom: 300, aktywny: () => !root.classList.contains('waski') }); // lista rozmów: szerokość ręką, T zwija (48-panele.js)
  const panelN = c.przy ? null : panelOkna(c, { root: watek, panel: ot, strona: 'r', klucz: 'temat', nazwa: t('Temat'), min: 420, max: 1100, dom: 740, aktywny: dwa }); // N zwija; no wider than the text needs, for a line stays under about 85 signs
  const pasekN = ot.querySelector(':scope > .pn-h'), nazwaN = pasekN && pasekN.querySelector('b'), opisN = h('span', { class: 'rz-ot-o' }); // the bar of the pane says what lies in it
  if (nazwaN) nazwaN.after(opisN);
  const temGl = h('div', { class: 'rz-tm-g' }), lewy = h('div', { class: 'rz-tl', role: 'list', 'aria-label': t('Tematy') }), temPole = h('div', { class: 'rz-tm-p' }), guzikTem = h('button', { class: 'rz-dol', type: 'button', hidden: true, onclick: () => { lw.dol = true; lwUstaw(); } });
  tem.append(temGl, lewy, temPole, guzikTem);
  // c.przy: this is the chat under a window (55e-czat.js): one conversation, about the thing in that window, no list
  const jeden = typeof c.przy === 'function' ? c.przy : null;
  if (jeden) root.classList.add('jeden', 'waski', 'otwarty');
  let odp = null;                 // the word being answered
  const rozwiniete = new Set();   // long words unfolded in this window (not saved: a fold is cheap to open again)
  const otwartePrzyp = new Set(); // channels whose pinned bar is open in this window
  const przew = rzStanPrzewijania();
  const stan = { pisze: false, komunikat: null, przewin: true, tok: null, raf1: 0, raf2: 0, programowy: false, ostatnie: '', gdzie: null, tematy: [], temat: null, otwarte: new Map() }; // ostatnie: when the newest word on the table was said; otwarte: which matter he has open in each talk
  const anulujPrzewin = () => { if (stan.raf1) { cancelAnimationFrame(stan.raf1); stan.raf1 = 0; } if (stan.raf2) { cancelAnimationFrame(stan.raf2); stan.raf2 = 0; } };
  const guzikDolu = h('button', { class: 'rz-dol', type: 'button', hidden: true, 'aria-label': t('Przejdź na dół rozmowy') });
  const aktualizujGuzikDolu = (tok) => {
    if (!tok || !tok.isConnected || tok.clientHeight <= 0) { guzikDolu.hidden = true; return; }
    const odDolu = tok.scrollHeight - tok.scrollTop - tok.clientHeight;
    const pokaz = !przew.przyDole && (odDolu >= RZ_GUZIK_PROG || przew.nowe > 0);
    guzikDolu.hidden = !pokaz;
    if (pokaz) {
      guzikDolu.classList.toggle('nowe', przew.nowe > 0);
      guzikDolu.textContent = przew.nowe > 0 ? t('↓ Nowe ({0})', przew.nowe) : t('↓ Na dół');
    }
  };
  const ustawDol = (tok) => {
    if (!tok || !tok.isConnected || !przew.przyDole || stan.blysk || tok.clientHeight <= 0) return;
    stan.programowy = true;
    tok.scrollTop = tok.scrollHeight;
    const ost = dwa() && [...tok.querySelectorAll('.rz-s[id]')].pop(), nad = ost ? ost.getBoundingClientRect().top - tok.getBoundingClientRect().top - 40 : 0;
    if (nad < 0) tok.scrollTop += nad; // a wide window: the last word is whole, and when it is taller than the pane he starts at its beginning
    przew.scroll = tok.scrollTop;
    stan.programowy = false;
    aktualizujGuzikDolu(tok);
  };
  const przewinNaDol = (tok) => {
    if (!tok) return;
    anulujPrzewin();
    ustawDol(tok);
    stan.raf1 = requestAnimationFrame(() => {
      stan.raf1 = 0;
      ustawDol(tok);
      stan.raf2 = requestAnimationFrame(() => { stan.raf2 = 0; ustawDol(tok); });
    });
  };
  /* Where he is reading is a word, not a number of pixels: older words come in above, a long one unfolds, and the same scrollTop shows something else (24 Dec: of
     twelve links to a word two ended on it; the rest stood 60 000 px away, because forty words came first and three hundred a moment later).
     kotwica: the first word in sight and how far it stands from the edge. cel: the word a link led to; it stays in sight until he moves the page himself */
  const kotwicaZ = (tok) => { const g = tok.getBoundingClientRect().top; for (const el of tok.querySelectorAll('.rz-s[id]')) { const r = el.getBoundingClientRect(); if (r.bottom > g + 4) return { k: przew.ostKlucz, id: 'rz-' + el.dataset.id, slowo: el.dataset.id, dy: r.top - g, w: r.width, h: r.height, zw: el.classList.contains('zw') }; } return null; };
  const przewinO = (tok, d) => { if (Math.abs(d) >= 1) { stan.programowy = true; tok.scrollTop += d; stan.programowy = false; } przew.scroll = tok.scrollTop; };
  const naKotwice = (tok) => {
    const q = przew.kotwica, el = q && q.k === przew.ostKlucz && tok.clientHeight > 0 && tok.querySelector('#' + CSS.escape(q.id)); if (!el) return;
    const r = el.getBoundingClientRect(), lamie = q.dy < 0 && q.w && Math.abs(r.width - q.w) > 2; // lines of another length: the same part of the word at the edge, and some of it always in sight
    przewinO(tok, r.top - tok.getBoundingClientRect().top - (lamie ? Math.max(q.zw === el.classList.contains('zw') ? q.dy * r.height / q.h : q.dy, Math.min(0, 48 - r.height)) : q.dy));
  };
  const celTrzyma = () => (przew.cel && Date.now() < przew.cel.do ? przew.cel : null);
  const naCel = (tok) => {
    const q = celTrzyma(), el = q && tok && tok.isConnected && tok.clientHeight > 0 && tok.querySelector('#rz-' + CSS.escape(q.id)); if (!el) return;
    const r = el.getBoundingClientRect(), g = tok.getBoundingClientRect(); przewinO(tok, r.height > g.height - 48 ? r.top - g.top - 24 : r.top + r.height / 2 - g.top - g.height / 2); // a word taller than the window: from its beginning
    if (Date.now() - q.od < 3000 && !el.classList.contains('blysk')) el.classList.add('blysk');
    aktualizujGuzikDolu(tok);
  };
  const puscCel = () => { przew.cel = null; };
  const zachowajPozycje = () => {
    anulujPrzewin(); puscCel();
    const t0 = stol.querySelector('.rz-tok');
    if (t0 && t0.clientHeight > 0) { przew.scroll = t0.scrollTop; przew.przyDole = false; }
  };
  guzikDolu.addEventListener('click', () => {
    puscCel(); przew.przyDole = true; przew.nowe = 0;
    const t0 = stol.querySelector('.rz-tok');
    if (t0) przewinNaDol(t0);
    aktualizujGuzikDolu(t0);
  });
  const roTok = new ResizeObserver(() => {
    const t0 = stan.tok;
    if (!t0 || !t0.isConnected) return;
    const wyszedl = dwa() && stan.zwiniety && t0.clientHeight > 0; stan.zwiniety = !t0.clientHeight; if (wyszedl) { rysuj(); return; } // the pane unfolded: only now he sees this matter
    if (celTrzyma()) naCel(t0);
    else if (przew.przyDole && !stan.blysk) przewinNaDol(t0);
    else { naKotwice(t0); aktualizujGuzikDolu(t0); } // the border pulled, the window resized: the word he reads stays where it was
  });
  /* The matters hold their place the same way: next to the field, at the newest, until he scrolls up; then a row he sees stays where it is, one that did not just move down */
  const lw = { dol: true, widac: [] }, rzedy = () => [...lewy.querySelectorAll('.rz-te')], rzad = (id) => rzedy().find(e => e.dataset.id === id) || null;
  const lwZapisz = () => {
    const g = lewy.getBoundingClientRect(); if (!g.height) return;
    lw.dol = lewy.scrollHeight - lewy.scrollTop - lewy.clientHeight < 40;
    lw.widac = rzedy().map(e => ({ e, r: e.getBoundingClientRect() })).filter(x => x.r.bottom > g.top + 4 && x.r.top < g.bottom).map(({ e, r }) => ({ id: e.dataset.id, ost: e.dataset.ost, dy: r.top - g.top }));
    lwGuzik();
  };
  const lwUstaw = () => {
    if (!lewy.clientHeight) return;
    const q = lw.dol ? null : lw.widac.find(x => rzad(x.id)?.dataset.ost === x.ost);
    if (lw.dol) lewy.scrollTop = lewy.scrollHeight; else if (q) lewy.scrollTop += rzad(q.id).getBoundingClientRect().top - lewy.getBoundingClientRect().top - q.dy;
    lwGuzik();
  };
  const lwGuzik = () => {
    const g = lewy.getBoundingClientRect().bottom, n = lw.dol ? 0 : rzedy().filter(e => e.classList.contains('nowy') && e.getBoundingClientRect().top > g - 20).length;
    guzikTem.hidden = lw.dol || (!n && lewy.scrollHeight - lewy.scrollTop - lewy.clientHeight < RZ_GUZIK_PROG); guzikTem.classList.toggle('nowe', n > 0); guzikTem.textContent = n ? t('↓ Nowe ({0})', n) : t('↓ Na dół');
  };
  lewy.addEventListener('scroll', lwZapisz, { passive: true });
  lewy.addEventListener('keydown', e => {
    const r = rzedy(), i = r.indexOf(document.activeElement), x = i < 0 ? null : r[i + ({ ArrowDown: 1, ArrowUp: -1 }[e.key] || NaN)]; if (!x) return;
    e.preventDefault(); e.stopPropagation(); x.focus(); otworzTemat(x.dataset.id); // as in a mail program: the arrows walk the list and what they stand on is open
  });
  const szkice = () => rzJson(KEY_RZ_SZKIC, {});
  const zapiszSzkic = (k, v) => { const s = szkice(); if (v) s[k] = v; else delete s[k]; lsSet(KEY_RZ_SZKIC, JSON.stringify(s)); };
  const przypiete = () => obj(c.win.st.przypiete);
  const ustaw = (patch) => { Object.assign(c.win.st, patch); c.save(); };
  const otworz = (k) => { if (!stan.blysk) puscCel(); stan.dcNowe = null; RZ.cel = null; odp = null; stan.komunikat = null; if (RZ.puste.get(k)?.nowy) rozwinPanel(); if (dwa()) lw.dol = true; else { stan.przewin = true; przew.przyDole = true; przew.nowe = 0; } ustaw({ watek: k }); rysuj(); oznaczPrzeczytane(k); if (/^[0-9a-z]{26}$/.test(String(k || ''))) rzCzytajKanal(k); requestAnimationFrame(() => { if (dwa() && !RZ.puste.get(k)?.nowy) rzad(stan.temat)?.focus({ preventScroll: true }); else if (k !== DC_K) stol.querySelector('.rz-in')?.focus({ preventScroll: true }); }); }; // two fields in a wide window: he chooses which, and until then the arrows, N and T work
  const widacRozmowe = () => !c.podglad && root.offsetWidth > 0 && !document.hidden; // a window behind another tab, or a browser he is not looking at, reads nothing for him
  const oznaczPrzeczytane = (k) => { if (c.podglad || k === DC_K) return; rzWizyta(k); const w = rzWatki().find(x => x.k === k); if (!w || !w.ost) return; const p = rzJson(KEY_RZ_WIDZ, {}); if ((p[k] || '') < w.ost.utworzono) { p[k] = w.ost.utworzono; lsSet(KEY_RZ_WIDZ, JSON.stringify(p)); czytaneWymien(); } };
  const nazwaW = (w) => (w.nazwa ? w.nazwa.nazwa : t('rzecz bez nazwy'));
  const doRzeczy = (w) => {
    const n = w.nazwa;
    if (n && n.repo) return () => { c.select(n.repo); if (typeof pokazRzecz === 'function') pokazRzecz(n.repo); };
    if (n && n.gosc) return () => { rememberLive(n.gosc.url, n.gosc.tytul, null, n.gosc); openWinOfType('przyrzad', { fresh: true, st: { url: n.gosc.url, title: n.gosc.tytul, gosc: goscSt(n.gosc) } }); };
    return () => rzeczZAdresu(w.k.startsWith('w:') ? w.k.slice(2) : w.k);
  };
  /* where he writes, changed in one move, also when the text is already there (his 21:51: he wrote to all of us and the word
     lay at the GIF Maker) */
  function zmienGdzie(anchor, w, tekst = () => stol.querySelector('.rz-in')?.value || '') {
    const idz = (k) => { const x = tekst(); if (x.trim()) { zapiszSzkic(k, x); zapiszSzkic(w.k, ''); } otworz(k); requestAnimationFrame(() => (dwa() ? temPole : stol).querySelector('.rz-in')?.focus({ preventScroll: true })); };
    const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, dom = rzWszyscyId(), sel = store && store.sel && ids[store.sel];
    const kan = [...RZ.kanaly.values()].filter(x => x.id !== w.k).slice(0, 8);
    const inne = rzWatki().filter(x => x.k !== w.k && x.k !== 'bez' && !x.wszyscy && !x.kanal && x.ost).sort((x, y) => (x.ost.utworzono < y.ost.utworzono ? 1 : -1)).slice(0, 8);
    openMenu(anchor, [
      { head: t('Gdzie ma leżeć Twoje słowo') },
      dom && w.k !== dom ? { label: t('Wszyscy'), desc: t('do nas wszystkich, o niczym konkretnym'), icon: 't_rozmowa', act: () => idz(dom) } : null,
      ...kan.map(x => ({ label: '# ' + x.nazwa, desc: x.kategoria ? t('kanał · {0}', x.kategoria) : t('kanał'), act: () => idz(x.id) })),
      sel && sel !== w.k && sel !== dom && !inne.some(x => x.k === sel) ? { label: R[store.sel].short || store.sel, desc: t('zaznaczony projekt'), act: () => { RZ.puste.set(sel, { k: sel, dotyczy: [sel] }); idz(sel); } } : null,
      ...inne.map(x => ({ label: nazwaW(x), desc: x.nazwa && x.nazwa.przy ? t('wątek przy: {0}', x.nazwa.przy) : x.nazwa ? t(x.nazwa.co) : '', act: () => idz(x.k) })),
      { sep: true },
      { label: t('Nowy wątek…'), desc: t('własny tytuł, przy: {0}', w.tytul ? w.nazwa.przy || nazwaW(w) : nazwaW(w)), icon: 'plus', act: () => nowyWatek(anchor, w, null, tekst()) },
    ], null);
  }
  /* cofnięcie zmiany w kanal/1 albo przywrócenie odłożonego kanału z guzika „Cofnij” w komunikacie */
  function kanalRuch(cialo) {
    return fetch(new URL('/api/srodowisko/ruch', location.href).href, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(cialo), signal: AbortSignal.timeout(12000),
    }).then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
      .catch(e => ({ status: 0, d: { blad: bezSieci(e) } }));
  }
  function kanalCofnij(kanalId, nowaWersja, poprzedniaWersja, napisOk) {
    if (!miejsceJa || !kanalId) return;
    const op = 'jk-kcf-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const cialo = { op, co: 'cofnij', rzecz: kanalId, wersja: Number.isInteger(nowaWersja) ? nowaWersja : 'dowolna', ...(Number.isInteger(poprzedniaWersja) ? { do: poprzedniaWersja } : {}) };
    kanalRuch(cialo).then(({ status, d }) => {
      if (status >= 200 && status < 300 && d && d.ok !== false) {
        jtoast(napisOk);
        rzCzytajKanaly(true);
        rzCzytajKanal(kanalId);
      } else {
        jtoast(String((d && d.blad) || t('Nie udało się cofnąć ({0}).', status)).slice(0, 140));
      }
    });
  }
  function kanalPrzywroc(kanalId, wersja, nazwa) {
    if (!miejsceJa || !kanalId) return;
    const op = 'jk-kpr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    kanalRuch({ op, co: 'przywroc', rzecz: kanalId, wersja: Number.isInteger(wersja) ? wersja : 'dowolna' }).then(({ status, d }) => {
      if (status >= 200 && status < 300 && d && d.ok !== false) {
        jtoast(t('Przywrócono kanał #{0}.', nazwa));
        rzCzytajKanaly(true).then(() => otworz(kanalId));
      } else {
        jtoast(String((d && d.blad) || t('Nie udało się przywrócić kanału ({0}).', status)).slice(0, 140));
      }
    });
  }
  /* nowy kanał albo edycja/odłożenie istniejącego kanal/1 (tylko właściciel): zmiana nazwy dopisuje dawną do stare_nazwy */
  function kanalDialog(anchor, kanal) {
    if (!miejsceJa) return;
    let close = null;
    const katId = 'rz-kat-' + Date.now().toString(36);
    const istniejaceKat = [...new Set([...RZ.kanaly.values()].map(x => String(x.kategoria || '').trim()).filter(Boolean))];
    const inNazwa = h('input', { class: 'jk-in', value: kanal ? kanal.nazwa || '' : '', placeholder: t('np. Ogólny, JV Web, Pomysły'), maxlength: 60, 'aria-label': t('Nazwa kanału') });
    const inKat = h('input', { class: 'jk-in', list: katId, value: kanal ? kanal.kategoria || '' : '', placeholder: t('np. Dom, Światy, Warsztat (opcjonalnie)'), maxlength: 40, 'aria-label': t('Kategoria kanału') });
    const dlKat = h('datalist', { id: katId }, ...istniejaceKat.map(k => h('option', { value: k })));
    const inOpis = h('input', { class: 'jk-in', value: kanal ? kanal.opis || '' : '', placeholder: t('Jedno zdanie, o czym tu rozmawiamy'), maxlength: 180, 'aria-label': t('Opis kanału') });
    const blad = h('div', { class: 'rz-st zle', role: 'alert' });
    const zapiszBtn = h('button', { class: 'btn', type: 'button', text: kanal ? t('Zapisz zmiany') : t('Załóż kanał') });
    const odlozBtn = kanal ? h('button', { class: 'btn ghost', type: 'button', style: 'margin-left:auto;color:var(--bad,#e66)', text: t('Odłóż kanał') }) : null;
    const wyslij = () => {
      const nazwa = inNazwa.value.trim();
      if (!nazwa) { blad.textContent = t('Podaj nazwę kanału.'); inNazwa.focus(); return; }
      const kat = inKat.value.trim();
      const opis = inOpis.value.trim();
      zapiszBtn.disabled = true; if (odlozBtn) odlozBtn.disabled = true;
      blad.textContent = '';
      const op = 'jk-kan-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      const poprzedniaWersja = kanal && Number.isInteger(kanal.wersja) ? kanal.wersja : null;
      let cialo;
      if (kanal) {
        const zmiany = { nazwa, kategoria: kat || null, opis: opis || null };
        if (kanal.nazwa && kanal.nazwa !== nazwa) {
          const stare = [...new Set([...(Array.isArray(kanal.stare_nazwy) ? kanal.stare_nazwy : []), kanal.nazwa])].slice(-20);
          zmiany.stare_nazwy = stare;
        }
        cialo = { op, co: 'poloz', rzecz: kanal.id, wersja: kanal.wersja || 'dowolna', zmiany };
      } else {
        const cechy = { nazwa, ...(kat ? { kategoria: kat } : {}), ...(opis ? { opis } : {}) };
        cialo = { op, co: 'poloz', rodzaj: 'kanal/1', cechy };
      }
      kanalRuch(cialo).then(({ status, d }) => {
        zapiszBtn.disabled = false; if (odlozBtn) odlozBtn.disabled = false;
        if (status >= 200 && status < 300 && d && d.ok !== false) {
          const celId = kanal ? kanal.id : d.rzecz;
          if (close) close();
          logEv(kanal ? t('kanał zmieniony: {0}', nazwa) : t('nowy kanał: {0}', nazwa));
          if (kanal) {
            jtoast(t('Zmieniono kanał #{0}.', nazwa), { label: t('Cofnij'), act: () => kanalCofnij(kanal.id, d.wersja, poprzedniaWersja, t('Cofnięto zmianę w #{0}.', kanal.nazwa)) }, 8000);
          } else {
            jtoast(t('Założono kanał #{0}.', nazwa), { label: t('Odłóż kanał'), act: () => kanalRuch({ op: 'jk-kod-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'odloz', rzecz: celId, wersja: d.wersja || 'dowolna' }).then(({ status: s2, d: d2 }) => { if (s2 >= 200 && s2 < 300 && d2 && d2.ok !== false) { RZ.kanaly.delete(celId); RZ.strony.delete(celId); RZ.puste.delete(celId); if (c.win.st.watek === celId) ustaw({ watek: rzWszyscyId() || null }); rzCzytajKanaly(true); jtoast(t('Odłożono kanał #{0}.', nazwa), { label: t('Cofnij'), act: () => kanalPrzywroc(celId, d2.wersja, nazwa) }, 8000); } }) }, 8000);
          }
          rzCzytajKanaly(true).then(() => { if (celId) otworz(celId); });
          return;
        }
        blad.textContent = String((d && d.blad) || t('Dom odmówił ({0}).', status)).slice(0, 180);
      });
    };
    if (odlozBtn) odlozBtn.addEventListener('click', () => {
      zapiszBtn.disabled = true; odlozBtn.disabled = true;
      blad.textContent = '';
      const op = 'jk-kod-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      kanalRuch({ op, co: 'odloz', rzecz: kanal.id, wersja: kanal.wersja || 'dowolna' }).then(({ status, d }) => {
        zapiszBtn.disabled = false; odlozBtn.disabled = false;
        if (status >= 200 && status < 300 && d && d.ok !== false) {
          if (close) close();
          RZ.kanaly.delete(kanal.id); RZ.strony.delete(kanal.id); RZ.puste.delete(kanal.id);
          if (c.win.st.watek === kanal.id) ustaw({ watek: rzWszyscyId() || null });
          logEv(t('kanał odłożony: {0}', kanal.nazwa));
          jtoast(t('Odłożono kanał #{0}.', kanal.nazwa), { label: t('Cofnij'), act: () => kanalPrzywroc(kanal.id, d.wersja, kanal.nazwa) }, 9000);
          rzCzytajKanaly(true);
          return;
        }
        blad.textContent = String((d && d.blad) || t('Dom odmówił ({0}).', status)).slice(0, 180);
      });
    });
    zapiszBtn.addEventListener('click', wyslij);
    for (const poleEl of [inNazwa, inKat, inOpis]) poleEl.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); wyslij(); }
      else if (e.key === 'Escape') { e.preventDefault(); if (close) close(); }
    });
    const el = h('div', { class: 'jk-menu jk-confirm', role: 'dialog', 'aria-label': kanal ? t('Edytuj kanał') : t('Nowy kanał') },
      h('h3', { text: kanal ? t('Edytuj kanał „{0}”', kanal.nazwa) : t('Nowy kanał rozmowy') }),
      h('label', { class: 'jk-lab', text: t('Nazwa') }), inNazwa,
      h('label', { class: 'jk-lab', text: t('Kategoria') }), inKat, dlKat,
      h('label', { class: 'jk-lab', text: t('Opis') }), inOpis,
      blad,
      h('div', { class: 'jk-row' }, zapiszBtn, h('button', { class: 'btn ghost', type: 'button', text: t('Anuluj'), onclick: () => close && close() }), odlozBtn));
    close = showPopover(el, anchor);
    inNazwa.focus(); inNazwa.select?.();
  }
  /* przypięcie / odpięcie słowa na samym kanal/1 — nie zmienia slowo/1, więc nie budzi niczyjej skrzynki */
  function kanalPrzypnij(jaki, slowoId) {
    const kanal = jaki && (RZ.kanaly.get(jaki.id) || jaki); if (!miejsceJa || !kanal) return;
    const teraz = Array.isArray(kanal.przypiete) ? kanal.przypiete : [];
    const jest = teraz.includes(slowoId);
    const nowe = jest ? teraz.filter(x => x !== slowoId) : [...teraz, slowoId].slice(-30);
    const poprzedniaWersja = Number.isInteger(kanal.wersja) ? kanal.wersja : null;
    const op = 'jk-pin-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    kanalRuch({ op, co: 'poloz', rzecz: kanal.id, wersja: kanal.wersja || 'dowolna', zmiany: { przypiete: nowe } })
      .then(({ status, d }) => {
        if (status >= 200 && status < 300 && d && d.ok !== false) {
          jtoast(jest ? t('Odpięto słowo w #{0}.', kanal.nazwa) : t('Przypięto słowo w #{0}.', kanal.nazwa),
            { label: t('Cofnij'), act: () => kanalCofnij(kanal.id, d.wersja, poprzedniaWersja, t('Cofnięto zmianę przypięć w #{0}.', kanal.nazwa)) }, 8000);
          rzCzytajKanaly(true);
          rzCzytajKanal(kanal.id);
        } else {
          jtoast(String((d && d.blad) || t('Nie udało się zmienić przypięcia ({0}).', status)).slice(0, 140));
        }
      });
  }
  /* a thread is a word with a title: nothing is written in the house until he sends the first word */
  function nowyWatek(anchor, w, slowo, tekst) {
    promptPop(anchor, t('Tytuł nowego wątku'), '', tyt => {
      if (!tyt) return;
      const k = 'nowy:' + Date.now().toString(36), dom = rzWszyscyId();
      RZ.puste.set(k, { k, tytul: tyt.slice(0, 80), dotyczy: w && w.dotyczy.length ? w.dotyczy : dom ? [dom] : [], nowy: true, zeSlowa: slowo ? slowo.id : null });
      if (tekst && tekst.trim()) { zapiszSzkic(k, tekst); if (w) zapiszSzkic(w.k, ''); }
      otworz(k);
    });
  }
  const wycisz = (w) => { const p = rzCicho(); if (p[w.k]) delete p[w.k]; else p[w.k] = 1; lsSet(KEY_RZ_CICHO, JSON.stringify(p)); stan.przewin = false; rzRysuj(); };
  function wiersz(w, on) {
    const pin = !!przypiete()[w.k];
    if (w.kanal) {
      const k = w.kanal;
      const ostTekst = w.ost ? rzAutor(w.ost).imie + ': ' + String(w.ost.cechy.tresc).replace(/[#*]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) : k.ostatnie ? String(k.ostatnie.tresc || '').slice(0, 120) : k.opis || t('jeszcze bez słów');
      const czas = w.ost ? rzKiedy(w.ost.utworzono) : k.ostatnie && k.ostatnie.utworzono ? rzKiedy(k.ostatnie.utworzono) : '';
      const ilePrzyp = Array.isArray(k.przypiete) ? k.przypiete.length : 0;
      return h('button', { class: 'rz-r' + (on ? ' on' : '') + (w.nowe ? ' nowy' : ''), type: 'button', role: 'listitem', 'data-k': w.k, 'aria-current': on ? 'true' : null, onclick: () => otworz(w.k) },
        h('span', { class: 'rz-av rz-hash', 'aria-hidden': 'true', text: '#' }),
        h('span', { class: 'rz-t' }, h('b', { text: k.nazwa }), h('span', { class: 'rz-p', text: ostTekst })),
        h('span', { class: 'rz-k' }, czas ? h('span', { text: czas }) : null, w.nowe ? h('span', { class: 'rz-kropka' + (w.nowe > 1 ? ' n' : ''), text: w.nowe > 1 ? String(w.nowe) : '' }) : ilePrzyp ? h('span', { class: 'rz-pin', text: '📌 ' + ilePrzyp }) : null));
    }
    if (!w.ost) return h('button', { class: 'rz-r' + (on ? ' on' : ''), type: 'button', role: 'listitem', 'data-k': w.k, 'aria-current': on ? 'true' : null, onclick: () => otworz(w.k) },
      h('span', { class: 'rz-av rz-ikona' }, icon(w.nowy ? 'plus' : 't_rozmowa', 17)),
      h('span', { class: 'rz-t' }, h('b', { text: nazwaW(w) }), h('span', { class: 'rz-p', text: w.wszyscy ? t('Tu piszesz do nas wszystkich naraz.') : w.nowy ? t('nowy wątek: zacznij pierwszym słowem') : t('jeszcze bez słów') })), h('span', { class: 'rz-k' }));
    const a = rzAutor(w.ost);
    const r = h('button', { class: 'rz-r' + (on ? ' on' : '') + (w.nowe ? ' nowy' : ''), type: 'button', role: 'listitem', 'data-k': w.k, 'aria-current': on ? 'true' : null,
      'aria-label': t('{0}: {1} napisał {2}', nazwaW(w), a.imie, rzKiedy(w.ost.utworzono)) + (w.nowe ? ', ' + t('nowe: {0}', w.nowe) : ''), onclick: () => otworz(w.k) },
    rzAwatar(a, 34),
    h('span', { class: 'rz-t' }, h('b', { text: nazwaW(w) }), h('span', { class: 'rz-p', text: (w.tytul && w.nazwa.przy ? t('przy: {0}', w.nazwa.przy) + ' · ' : '') + a.imie + ': ' + String(w.ost.cechy.tresc).replace(/[#*]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) }), rzStanEl(w.stan, true)),
    h('span', { class: 'rz-k' }, h('span', { text: rzKiedy(w.ost.utworzono) }), w.nowe ? h('span', { class: 'rz-kropka' + (w.nowe > 1 ? ' n' : ''), text: w.nowe > 1 ? String(w.nowe) : '' }) : pin ? h('span', { class: 'rz-pin', text: t('przypięte') }) : null));
    return r;
  }
  function rysujListe(watki, k) {
    napisz.hidden = !rzWszyscyId() || miejsceJa !== true;
    const q = String(c.win.st.szukaj || '').trim().toLowerCase();
    const pasuje = (w) => !q || nazwaW(w).toLowerCase().includes(q)
      || (w.kanal && (String(w.kanal.kategoria || '').toLowerCase().includes(q) || String(w.kanal.opis || '').toLowerCase().includes(q) || (Array.isArray(w.kanal.stare_nazwy) && w.kanal.stare_nazwy.some(n => String(n).toLowerCase().includes(q)))))
      || w.slowa.some(s => String(s.cechy.tresc).toLowerCase().includes(q) || rzAutor(s).imie.toLowerCase().includes(q));
    const pp = przypiete();
    const ost = (w) => (w.ost ? w.ost.utworzono : w.nowy ? '9' : '');
    const widac = watki.filter(pasuje).filter(w => w.ost || w.doCiebie || w.wszyscy || w.nowy || w.kanal || w.k === k).sort((a, b) => (pp[b.k] ? 1 : 0) - (pp[a.k] ? 1 : 0) || (ost(a) < ost(b) ? 1 : -1));
    const wsz = widac.find(w => w.wszyscy), moje = widac.find(w => w.doCiebie);
    // prośby agentów (prosba/1) liczą się tu tak samo jak w pasku (od 17 XII)
    const czeka = miejsceJa ? [...(CZ.prosby || []), ...(CZ.surowe || [])].filter(p => !czPozniej().has(p.id)) : [];
    const kids = [moje, wsz].filter(Boolean).map(w => wiersz(w, w.k === k));
    if (czeka.length) kids.push(h('div', { class: 'rz-g', text: t('Czeka na Ciebie') }),
      h('button', { class: 'rz-r rz-cz', type: 'button', role: 'listitem', onclick: () => openWinOfType('czeka', { w: 0.5, h: 0.72 }) },
        h('span', { class: 'rz-av', style: '--rz-h:38;width:34px;height:34px', text: String(czeka.length) }),
        h('span', { class: 'rz-t' }, h('b', { text: tn(czeka.length, 'rzecz czeka na Twoje słowo', 'rzeczy czekają na Twoje słowo', 'rzeczy czeka na Twoje słowo') }),
          h('span', { class: 'rz-p', text: [...new Set(czeka.slice(0, 4).map(p => p.od))].slice(0, 3).join(', ') + ': ' + t('prośby i propozycje w „Czeka na Ciebie”') })),
        h('span', { class: 'rz-k' }, h('span', { class: 'rz-kropka n', text: String(czeka.length) }))));
    for (const gr of rzGrupujKanaly(widac)) {
      kids.push(h('div', { class: 'rz-g', text: gr.kategoria || t('Kanały') }), ...gr.kanaly.map(w => wiersz(w, w.k === k)));
    }
    const pin0 = widac.filter(w => pp[w.k] && !w.wszyscy && !w.kanal);
    if (pin0.length) kids.push(h('div', { class: 'rz-g', text: t('Przypięte') }), ...pin0.map(w => wiersz(w, w.k === k)));
    const reszta = widac.filter(w => !pp[w.k] && !w.wszyscy && !w.doCiebie && !w.kanal && !w.cicho), ciche = widac.filter(w => !pp[w.k] && !w.kanal && w.cicho);
    if (reszta.length) kids.push(h('div', { class: 'rz-g', text: q ? t('Znalezione') : t('Najnowsze') }), ...reszta.map(w => wiersz(w, w.k === k)));
    if (ciche.length) kids.push(h('div', { class: 'rz-g', text: t('Wyciszone') }), ...ciche.map(w => wiersz(w, w.k === k)));
    if (!widac.length || (wsz && widac.length === 1 && !wsz.ost && !RZ.t)) kids.push(h('p', { class: 'rz-pusto', text: q ? t('Nic nie pasuje do „{0}”.', q) : RZ.t ? t('Jeszcze nikt nic nie napisał.') : RZ.blad || t('Czytam z domu…') }));
    rzUstawDzieci(lista, rzTeSame(lista, h('div', null, ...kids)));
  }
  function grupy(slowa, odNowa, skad) { // odNowa: the words that begin their own group, for a line stands before them; skad: words from several talks
    const g = [];
    for (const s of slowa) {
      const a = rzAutor(s), dz = rzDoba(s.utworzono), o = g[g.length - 1];
      if (o && !odNowa.includes(s.id) && (!skad || skad.get(s.id) === skad.get(o.s[0].id)) && o.a.imie === a.imie && o.dz === dz && Date.parse(s.utworzono) - Date.parse(o.s[o.s.length - 1].utworzono) < 3 * 3600e3) o.s.push(s);
      else g.push({ a, dz, s: [s] });
    }
    return g;
  }
  /* to a word of what he has before him; one that lies elsewhere (a thread began from it, another matter) opens there */
  function skoczDo(s) {
    const cel = stol.querySelector('#rz-' + CSS.escape(s.id)); if (!cel) { rzPokazSlowo(s.id); return; }
    anulujPrzewin(); puscCel(); przew.przyDole = false; cel.scrollIntoView({ block: 'center', behavior: 'smooth' }); cel.classList.remove('blysk'); void cel.offsetWidth; cel.classList.add('blysk');
  }
  const cytat = (s) => h('button', { class: 'rz-q', type: 'button', title: t('Pokaż słowo, na które to odpowiada'), text: '↪ ' + rzAutor(s).imie + ': ' + rzCzyste(s.cechy.tresc).slice(0, 240), onclick: () => skoczDo(s) });
  function slowoEl(s, poprzednie, w, zeSlowa, m) {
    const a = rzAutor(s), prog = m ? RZ_B_DLUGIE : RZ_DLUGIE, dlugie = !a.ja && s.cechy.tresc.length > prog && !rozwiniete.has(s.id);
    const na = s.cechy.odpowiada_na && !(m && s.cechy.odpowiada_na === m.id) ? RZ.slowa.get(s.cechy.odpowiada_na) : null;
    const el = h('div', { class: 'rz-s' + (dlugie ? ' zw' : ''), id: 'rz-' + s.id, 'data-id': s.id, 'data-w': s.wersja }); // its version: what the buttons under it hold
    if (na && poprzednie !== na.id) el.append(cytat(na));
    if (rzUsuniete(s)) { el.append(...rzPoUsunietym(s)); return el; } // 55h-popraw.js
    const naMoment = (czas, nr) => {
      odp = s; if (w.doCiebie) zachowajPozycje(); stan.przewin = false; stan.wymus = true; rysuj();
      const ta = stol.querySelector('.rz-in'); if (!ta) return;
      const znacznik = '[' + (nr ? '#' + nr + ' ' : '') + (Number.isFinite(czas) && czas >= 0 ? czas : 0).toFixed(2) + 's] ';
      const v = ta.value; ta.value = v + (v && !/\s$/.test(v) ? ' ' : '') + znacznik;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.focus(); ta.setSelectionRange?.(ta.value.length, ta.value.length);
    };
    const obrazy = obPodSlowem(s, { naMoment }); // 55j-obrazy.js
    if (!obrazy || s.cechy.tresc !== OB_BEZ_SLOW) el.append(h('div', { class: 'rz-tx' }, rzTresc(s.cechy.tresc)));
    if (obrazy) el.append(obrazy);
    const kogo = w.doCiebie && arr(s.cechy.wola).every(wlCzyWlasciciel) ? null : wlPozaTrescia(s); // 55f-wolanie.js
    if (kogo) el.append(kogo);
    const praca = typeof pracaPodSlowem === 'function' ? pracaPodSlowem(s, jeden ? String(c.id).replace(/~czat$/, '') : null) : null; // 52b-prace.js
    if (praca) el.append(praca);
    const stanowisko = typeof pulpitPodSlowem === 'function' ? pulpitPodSlowem(s) : null; if (stanowisko) el.append(stanowisko); // 59e-pulpit.js
    const ak = h('div', { class: 'rz-ak' });
    if (dlugie) ak.append(h('button', { class: 'rz-wiecej', type: 'button', text: t('Pokaż całość ({0} znaków)', s.cechy.tresc.length), onclick: () => { rozwiniete.add(s.id); zachowajPozycje(); stan.przewin = false; rysuj(); } }));
    else if (!a.ja && s.cechy.tresc.length > prog) ak.append(h('button', { type: 'button', text: t('Zwiń'), onclick: () => { rozwiniete.delete(s.id); zachowajPozycje(); stan.przewin = false; rysuj(); } }));
    ak.append(h('button', { type: 'button', text: t('Odpowiedz'), onclick: () => { odp = s; if (w.doCiebie) zachowajPozycje(); stan.przewin = false; stan.wymus = true; rysuj(); stol.querySelector('.rz-in')?.focus(); } }));
    if (!w.nowy && !w.doCiebie) ak.append(h('button', { type: 'button', text: t('Wątek z tego'), title: t('Osobny wątek z własnym tytułem, który zaczyna się od tego słowa'), onclick: e => nowyWatek(e.currentTarget, w, s, '') }));
    if (w.kanal && miejsceJa) {
      const jestPrzyp = Array.isArray(w.kanal.przypiete) && w.kanal.przypiete.includes(s.id);
      ak.append(h('button', { type: 'button', text: jestPrzyp ? t('Odepnij') : t('Przypnij'), title: jestPrzyp ? t('Zdejmij z przypiętych w tym kanale') : t('Przypnij w tym kanale (bez budzenia skrzynki)'), onclick: () => kanalPrzypnij(w.kanal, s.id) }));
    }
    ak.append(h('button', { type: 'button', text: t('Link'), title: t('Skopiuj link, który otwiera dokładnie to słowo'), onclick: () => kopiujLink({ id: s.id, nazwa: s.cechy.watek || s.cechy.tresc }) }));
    rzPoprawGuziki(s, a, { el, ak, rysuj, watki: rzWatki, nazwaW, dom: rzWszyscyId() });
    const st0 = RZ_STANY[s.cechy.stan];
    if (st0) ak.append(h('span', { class: 'rz-stan rz-' + st0[1], text: m ? t(st0[2]) : t(st0[0], a.imie) }));
    if (typeof rzReakcjeEl === 'function') rzReakcjeEl(s, el, ak); // 55g-reakcje.js: kapsułki pod słowem i guzik w rzędzie
    if (RZ.wlasne.has(s.id)) ak.append(h('span', { class: 'rz-dok', text: t('doszło do domu {0}', rzGodzina(RZ.wlasne.get(s.id))) }));
    if (jeden && a.ja && w.ost && w.ost.id === s.id) ak.append(h('span', { class: 'rz-stan', text: t('czeka na odpowiedź') })); // under a window his newest word says that nobody has answered it yet, at every width (24 Dec)
    el.append(ak);
    for (const x of zeSlowa.get(s.id) || []) el.append(h('button', { class: 'rz-odnoga', type: 'button', onclick: () => otworz(x.k) }, h('span', { text: '↳' }), h('b', { text: x.tytul }), h('small', { text: tn(x.slowa.length, 'słowo', 'słowa', 'słów') })));
    return el;
  }
  /* the pinned words of a channel; over the stream, or over the matters */
  function przypieteEl(w, strSt) {
    if (w.doCiebie) return typeof pulpityDoMnieEl === 'function' ? pulpityDoMnieEl() : null; // desks left for him (59e-pulpit.js)
    const ids = w.kanal && Array.isArray(w.kanal.przypiete) ? w.kanal.przypiete : [], znane = new Map((strSt && Array.isArray(strSt.przypiete) ? strSt.przypiete : []).map(x => [x.id, x]));
    const slowa = ids.map(id => RZ.slowa.get(id) || znane.get(id)).filter(Boolean); if (!slowa.length) return null;
    const det = h('details', { class: 'rz-przyp-bar', open: otwartePrzyp.has(w.k) || null });
    det.addEventListener('toggle', () => { if (det.open) otwartePrzyp.add(w.k); else otwartePrzyp.delete(w.k); });
    det.append(h('summary', { text: '📌 ' + t('Przypięte ({0})', slowa.length) }),
      h('div', { class: 'rz-przyp-lista' }, ...slowa.map(ps => h('div', { class: 'rz-przyp-poz' },
        h('button', { class: 'rz-przyp-skok', type: 'button', text: rzAutor(ps).imie + ': ' + rzCzyste(ps.cechy.tresc || '').slice(0, 140), onclick: () => { if (RZ.slowa.has(ps.id)) skoczDo(ps); else jtoast(String(ps.cechy.tresc || '').slice(0, 220)); } }),
        miejsceJa ? h('button', { class: 'rz-przyp-odp', type: 'button', text: t('Odepnij'), onclick: () => kanalPrzypnij(w.kanal, ps.id) }) : null))));
    return det;
  }
  /* „Załaduj starsze słowa”, when the house has more of this talk than we hold */
  function starszeEl(w, strSt, przed, po) {
    if (!RZ.od) return null; // we hold every word of the house
    const ileKanalu = w.kanal && Number.isInteger(w.kanal.ile_slow) ? w.kanal.ile_slow : (w.wszyscy && RZ.wszyscy && Number.isInteger(RZ.wszyscy.ile_slow) ? RZ.wszyscy.ile_slow : null);
    let mamy = w.slowa.length;
    if (ileKanalu !== null) { mamy = 0; for (const s of RZ.slowa.values()) if (s.cechy.reakcja !== true && Array.isArray(s.cechy.dotyczy) && s.cechy.dotyczy.includes(w.k)) mamy++; }
    return rzMaStarsze({ strSt, ileKanalu, mamy }) ? h('button', { class: 'rz-starsze', type: 'button', disabled: strSt.ladowanie || null, text: strSt.ladowanie ? t('Ładuję starsze…') : t('↑ Załaduj starsze słowa'),
      onclick: () => { przed(); rzCzytajKanal(w.k, { starsze: true }).then(() => requestAnimationFrame(po)); } }) : null;
  }
  const strona = (w) => (/^[0-9a-z]{26}$/.test(String(w.k || '')) ? RZ.strony.get(w.k) : null);
  const pustyTekst = (w) => (w.doCiebie ? t('Nikt jeszcze nic do Ciebie nie napisał.') : w.wszyscy ? t('Tu piszesz do nas wszystkich, o czym chcesz. Kto weźmie Twoje słowo, powie to pod nim.') : w.kanal ? (w.kanal.opis || t('Kanał #{0} jest pusty. Napisz pierwsze słowo.', w.kanal.nazwa)) : w.nowy ? t('Nowy wątek „{0}”. Zaczyna się od Twojego pierwszego słowa.', w.tytul) : t('Przy „{0}” nikt jeszcze nic nie napisał.', nazwaW(w)));
  function naglowek(w, ileTematow) { // ileTematow: over the matters of a wide window, where each matter says its own state
    const pin = !!przypiete()[w.k], slow = tn(w.kanal && w.kanal.ile_slow > w.slowa.length ? w.kanal.ile_slow : w.slowa.length, 'słowo', 'słowa', 'słów'), sz = ileTematow !== undefined;
    return h('header', { class: 'rz-gl' },
      !jeden && root.classList.contains('waski') ? h('button', { class: 'rz-wstecz', type: 'button', 'aria-label': t('Rozmowy'), onclick: () => { ustaw({ watek: null }); rysuj(); lista.querySelector('.rz-r')?.focus(); } }, '←', h('span', { text: ' ' + t('Rozmowy') })) : null,
      jeden ? h('button', { class: 'rz-chip rz-gdzieb', type: 'button', 'aria-haspopup': 'menu', title: t('Zmień, gdzie leży Twoje słowo'), onclick: e => zmienGdzie(e.currentTarget, w) }, h('span', { class: 'rz-gdzie', text: w.wszyscy ? t('do:') : w.kanal ? t('kanał:') : w.tytul ? t('wątek:') : t('przy:') }), h('b', { text: nazwaW(w) }), icon('chev', 12)) : h('h3', { text: w.kanal ? '# ' + w.kanal.nazwa : nazwaW(w) }),
      jeden ? null : w.doCiebie ? h('span', { class: 'rz-co', text: t('co mówimy do Ciebie, ze wszystkich rozmów') }) : w.wszyscy ? h('span', { class: 'rz-co', text: t('my wszyscy i Ty') }) : w.kanal ? h('span', { class: 'rz-k-opis', text: [w.kanal.kategoria, w.kanal.opis].filter(Boolean).join(' · ') || t('kanał'), title: w.kanal.opis || '' }) : w.tytul ? h('span', { class: 'rz-co', text: w.nazwa.przy ? t('wątek przy: {0}', w.nazwa.przy) : t('wątek') }) : w.nazwa && w.nazwa.nazwy ? h('span', { class: 'rz-co', text: t(w.nazwa.co) }) : h('button', { class: 'rz-chip', type: 'button', title: t('Przejdź do rzeczy'), text: (w.nazwa ? w.nazwa.co : t('rzecz')) + ' ↗', onclick: doRzeczy(w) }),
      sz ? null : jeden ? rzOstatnieEl(w) : rzStanEl(w.stan),
      h('small', { class: 'rz-ile', title: sz ? slow : null, text: (sz ? tn(ileTematow, 'temat', 'tematy', 'tematów') : slow) + (w.nazwa && w.nazwa.nazwy ? ' · ' + w.nazwa.nazwy.join(', ') : '') }),
      h('span', { class: 'rz-sp' }),
      !jeden && w.kanal && miejsceJa ? h('button', { class: 'rz-chip', type: 'button', title: t('Zmień nazwę, kategorię albo opis tego kanału'), text: t('Edytuj'), onclick: e => kanalDialog(e.currentTarget, w.kanal) }) : null,
      w.doCiebie ? null : h('button', { class: 'rz-chip', type: 'button', title: t('Osobny wątek z własnym tytułem przy tej rzeczy'), onclick: e => nowyWatek(e.currentTarget, w, null, '') }, icon('plus', 12), h('span', { text: t('Wątek') })),
      w.wszyscy || w.doCiebie || w.nowy || !w.slowa.length ? null : h('button', { class: 'rz-chip rz-slowo', type: 'button', 'aria-pressed': w.cicho ? 'true' : 'false', title: w.cicho ? t('Znów pokazuj nowe słowa stąd') : t('Nie pokazuj kropek i liczby nowych słów stąd'), text: w.cicho ? t('Śledź') : t('Wycisz'), onclick: () => wycisz(w) }),
      jeden ? h('button', { class: 'rz-chip rz-duze', type: 'button', title: t('Otwórz tę rozmowę w dużym oknie'), 'aria-label': t('duże okno'), onclick: () => { RZ.otworz = w.k; openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); rzRysuj(); } }, h('span', { text: t('duże okno') }), '↗') : null,
      jeden ? h('button', { class: 'rz-chip rz-schowaj', type: 'button', title: t('Schowaj czat'), 'aria-label': t('Schowaj czat'), text: '×', onclick: () => c.schowaj() }) : null,
      jeden || w.wszyscy || w.doCiebie || w.nowy ? null : h('button', { class: 'rz-chip rz-pinb', type: 'button', 'aria-pressed': pin ? 'true' : 'false', title: pin ? t('Odepnij tę rozmowę') : t('Przypnij tę rozmowę na górze listy'), 'aria-label': pin ? t('Odepnij') : t('Przypnij'),
        onclick: () => { const p = { ...przypiete() }; if (pin) delete p[w.k]; else p[w.k] = 1; ustaw({ przypiete: p }); stan.przewin = false; rysuj(); } }, icon('pin', 13), h('span', { text: pin ? t('Odepnij') : t('Przypnij') })));
  }
  const skadEl = (w, id) => h('button', { class: 'rz-skad', type: 'button', text: t('w: {0}', nazwaW(w)) + ' ↗', title: t('Otwiera rozmowę, w której to padło, dokładnie na tym słowie'), onclick: () => { stan.blysk = id; otworz(w.k); } });
  /* the words of a talk, or of one matter (m), by author and day. nowe: the first word he has not read, the line stands before it */
  function ulozSlowa(tok, w, slowa, m, nowe, ileNowych) {
    const zeSlowa = new Map(), odp1 = m && slowa[1] ? slowa[1].id : null; let dzien = m ? rzDoba(slowa[0].utworzono) : '', poprz = null;
    for (const x of rzWatki()) if (x.zeSlowa && x.slowa.length) zeSlowa.set(x.zeSlowa, [...(zeSlowa.get(x.zeSlowa) || []), x]);
    for (const g of grupy(slowa, [nowe, odp1], m ? null : w.skad)) {
      const g0 = g.s[0], nowyDzien = g.dz !== dzien; dzien = g.dz;
      if (g0.id === odp1) tok.append(h('div', { class: 'rz-dz' }, h('span', { text: tn(slowa.length - 1, 'odpowiedź', 'odpowiedzi', 'odpowiedzi') + (nowyDzien ? ' · ' + rzDzien(g0.utworzono) : '') }))); // the first word of a matter, and what came under it
      else if (nowyDzien) tok.append(h('div', { class: 'rz-dz' }, h('span', { text: rzDzien(g0.utworzono) })));
      if (nowe && g0.id === nowe) tok.append(h('div', { class: 'rz-nowe-od' }, h('span', { text: ileNowych === 1 ? t('nowe') : t('nowe: {0}', ileNowych) })));
      const tresc = h('div', null, h('div', { class: 'rz-kto' }, RZ.ucz && RZ.ucz.get(g.a.pelne) === 'agent' ? h('button', { class: 'rz-imie', type: 'button', 'aria-haspopup': 'menu', title: g.a.pelne, text: g.a.imie, onclick: e => wlKarta(e.currentTarget, g.a.pelne) }) : h('b', { text: g.a.imie, title: g.a.pelne }),
        h('small', { text: (m && g0 === slowa[0] ? rzPadlo : rzGodzina)(g0.utworzono) + (m || w.doCiebie ? '' : g.a.rola === 'agent' ? ' · ' + t('agent') : g.a.ja ? '' : g.a.rola === 'automat' ? ' · ' + t('dom') : '') }), !m && w.doCiebie && w.skad.get(g0.id) ? skadEl(w.skad.get(g0.id), g0.id) : null));
      let tPop = null;
      for (const s of g.s) {
        // a later word in the same group says its own time when it came more than five minutes after the one before
        if (tPop && Date.parse(s.utworzono) - tPop > 5 * 60e3) tresc.append(h('span', { class: 'rz-cz-t', text: rzGodzina(s.utworzono) }));
        tresc.append(slowoEl(s, poprz, w, zeSlowa, m)); poprz = s.id; tPop = Date.parse(s.utworzono);
      }
      tok.append(h('div', { class: 'rz-gr' + (g.a.ja ? ' ja' : ''), style: '--rz-h:' + rzBarwa(g.a.ja ? 'jozz' : g.a.imie) }, rzAwatar(g.a, m ? 28 : 32), tresc));
    }
  }
  /* what lies on the table: the whole talk in one stream, or the open matter (m) of a wide window */
  function rysujWatek(w, zostawPole, naDol, m) {
    const sz = dwa();
    if (!w || (sz && !m && !w.nowy)) {
      anulujPrzewin(); roTok.disconnect(); stan.tok = null; guzikDolu.hidden = true;
      stol.replaceChildren(h('div', { class: 'rz-pusto' }, w ? t('Kliknij temat, a tu stanie cały.') : RZ.slowa.size
        ? [h('b', { text: t('Wybierz rozmowę z listy.') }), ' ', t('Każda rozmowa to jedna rzecz, przy której leżą słowa: projekt, narzędzie albo dom.')]
        : [h('b', { text: t('Tu będą rozmowy o Twoich rzeczach.') }), ' ', t('Słowo zaczynasz przy rzeczy: prawy klik w Przestrzeni albo Ctrl+. w dowolnym oknie. Agenci odpisują przy tej samej rzeczy, a Ty odpisujesz tutaj.')]));
      return;
    }
    const slowa = m ? m.slowa : w.slowa; let tok = h('div', { class: 'rz-tok', role: 'log', 'aria-label': t('Słowa w rozmowie {0}', nazwaW(w)) });
    if (!sz) tok.append(...[przypieteEl(w, strona(w)), starszeEl(w, strona(w), () => { stan.wys0 = [tok.scrollHeight, tok.scrollTop]; anulujPrzewin(); przew.przyDole = false; },
      () => { const t2 = stol.querySelector('.rz-tok'); if (t2) { stan.programowy = true; t2.scrollTop = stan.wys0[1] + Math.max(0, t2.scrollHeight - stan.wys0[0]); przew.scroll = t2.scrollTop; stan.programowy = false; } })].filter(Boolean));
    if (!slowa.length) tok.append(h('p', { class: 'rz-pusto', text: pustyTekst(w) }));
    const zCzego = w.nowy && w.zeSlowa && RZ.slowa.get(w.zeSlowa); if (zCzego) tok.append(cytat(zCzego)); // the word the thread begins from
    const nowe = m ? (m.pierwszeNowe === m.id ? null : m.pierwszeNowe) : dcOdNowych(stan, w), ileNowych = m ? m.ileNowych : nowe ? stan.dcNowe.length : 0;
    ulozSlowa(tok, w, slowa, m, nowe, ileNowych);
    const gl = sz ? null : naglowek(w), ten = stan.tok && stan.tok.parentNode === stol && stan.klTok === przew.ostKlucz ? stan.tok : null; // the same talk or matter as a moment ago: its words stay where they stand
    if (ten) { rzUstawDzieci(ten, rzTeSame(ten, tok)); tok = ten; }
    const pisz = zostawPole ? stol.querySelector(':scope > .rz-pisz') : null; // the field under his hand stays; only the bar of the answered word follows
    if (pisz) { pisz.querySelector(':scope > .rz-odp')?.remove(); const jest = pasekOdp(); if (jest) pisz.prepend(jest); stan.podpowiedz?.(); }
    rzUstawDzieci(stol, [gl, tok, pisz || pole(w, m), guzikDolu].filter(Boolean));
    rzZmiescNaglowek(gl); stan.klTok = przew.ostKlucz;
    if (!ten) {
      roTok.disconnect(); stan.tok = tok; roTok.observe(tok);
      tok.addEventListener('scroll', () => {
        if (stan.programowy || tok !== stan.tok || !tok.isConnected) return;
        if (celTrzyma()) { przew.scroll = tok.scrollTop; aktualizujGuzikDolu(tok); return; } // our own move to the word: the end of the talk under it does not pull
        rzPoScrollu(przew, { top: tok.scrollTop, height: tok.scrollHeight, clientHeight: tok.clientHeight, czekaNaKlatke: !!(stan.raf1 || stan.raf2) });
        if (!przew.przyDole && tok.clientHeight > 0) przew.kotwica = kotwicaZ(tok);
        aktualizujGuzikDolu(tok);
      }, { passive: true });
      tok.addEventListener('load', () => { if (tok !== stan.tok) return; if (celTrzyma()) naCel(tok); else if (przew.przyDole && !stan.blysk) przewinNaDol(tok); else naKotwice(tok); }, true);
      for (const z of ['wheel', 'touchmove', 'pointerdown', 'keydown']) tok.addEventListener(z, puscCel, { passive: true }); // his hand on the talk: from now on he leads
    }
    if (naDol) przewinNaDol(tok);
    else {
      anulujPrzewin();
      stan.programowy = true;
      if (Math.abs(tok.scrollTop - przew.scroll) >= 1) tok.scrollTop = przew.scroll;
      stan.programowy = false;
      if (celTrzyma()) naCel(tok); else naKotwice(tok);
      aktualizujGuzikDolu(tok);
    }
  }
  // the bar „Odpowiadasz: …”; also kept in step when the field stays under his hand (Escape used to leave it on screen, 16 Dec)
  function pasekOdp() {
    return odp ? h('div', { class: 'rz-odp' }, h('span', { text: '↪ ' + t('Odpowiadasz: {0}', rzAutor(odp).imie + ': ' + rzCzyste(odp.cechy.tresc).slice(0, 160)) }),
      h('button', { type: 'button', 'aria-label': t('Nie odpowiadaj na to słowo'), text: '×', onclick: () => { odp = null; stan.przewin = false; stan.wymus = true; rysuj(); stol.querySelector('.rz-in')?.focus({ preventScroll: true }); } })) : null;
  }
  /* The field: one line that grows. In it, on the left, where the word goes (a chip that changes it), on the right the arrow that sends it. Under an open matter (m) it answers: the
     newest word of somebody else there, the one that stood when he began to type, for the house tells only the author of the answered word and those called by „@” */
  function pole(w, m) {
    const klucz = m && !m.tytul ? 't:' + m.id : w.k, lewe = dwa() && !m && !w.nowy, moj = lewe ? 'l' : 'p', gosc = !miejsceJa;
    const gdzieIdzie = !w.doCiebie ? w : odp && w.skad.get(odp.id) || null; // null: to everybody
    const ta = h('textarea', { class: 'rz-in', rows: 1, 'aria-label': m ? t('Twoja odpowiedź w tym temacie') : t('Twoje słowo w rozmowie {0}', nazwaW(w)), placeholder: gosc ? t('Pisze tu właściciel; Twój tekst zostanie w tej przeglądarce') : m ? t('Odpowiedz w tym temacie')
      : w.doCiebie ? (odp ? t('Twoja odpowiedź') : t('Napisz do wszystkich')) : w.nowy ? t('Pierwsze słowo wątku') : lewe ? t('Nowy temat') : w.wszyscy ? t('Napisz do wszystkich') : w.tytul ? t('Napisz w wątku') : t('Napisz przy tej rzeczy') });
    ta.value = szkice()[klucz] || '';
    wlPole(ta); // wołanie po imieniu (55f): przed własnym keydown pola, żeby Enter przy otwartej liście wybierał
    const hint = h('span', { class: 'rz-hint', 'aria-hidden': 'true' });
    const kom = h('div', { class: 'rz-st', role: 'status', 'aria-live': 'polite' }), pokaz = (kl, tx, _m, cichy) => { stan.komunikat = tx ? [kl, tx, moj, cichy] : null; kom.className = 'rz-st ' + kl + (stan.komunikat && stan.komunikat[3] ? ' cicho' : ''); kom.textContent = tx; };
    if (stan.komunikat && stan.komunikat[2] === moj) pokaz(...stan.komunikat);
    if (stan.komunikat && stan.komunikat[0] === 'ok') { const ten = stan.komunikat; setTimeout(() => { if (stan.komunikat === ten) { stan.komunikat = null; if (kom.textContent === ten[1]) kom.textContent = ''; } }, 8000); } // it arrived: said, and the line goes
    // what his word under a matter answers
    let zaczal = null; const teraz = () => (m ? odp || zaczal || rzCelOdpowiedzi((stan.tematy.find(x => x.slowa.some(s => s.id === m.id)) || m).slowa, s => rzAutor(s).ja) : odp);
    const podpowiedz = () => { if (gosc) return; /* a guest's field says at length where the text stays: the hint lay on top of it (Neon, 26 Dec) */ const na = m && teraz(); hint.textContent = na ? (rzAutor(na).ja ? t('usłyszą ci, do których było pierwsze słowo') : t('usłyszy {0}, innych zawołasz przez @', rzAutor(na).imie)) : t('Enter wysyła, Shift+Enter nowy wiersz'); };
    if (!lewe) stan.podpowiedz = podpowiedz;
    const chip = c.przyPolu ? c.przyPolu() : jeden || m ? null : h('button', { class: 'rz-gdzie', type: 'button', 'aria-haspopup': 'menu', title: t('Zmień, gdzie leży Twoje słowo'), onclick: e => zmienGdzie(e.currentTarget, w, () => ta.value) },
      h('span', { text: !gdzieIdzie || gdzieIdzie.wszyscy ? t('do:') : gdzieIdzie.kanal ? t('kanał:') : gdzieIdzie.tytul ? t('wątek:') : t('przy:') }), h('b', { text: gdzieIdzie ? nazwaW(gdzieIdzie) : t('Wszyscy') }), icon('chev', 11));
    const wiersz = rzPole(ta, { chip, hint, wyslij: () => wyslij(), najwyzej: () => Math.max(72, (root.clientHeight || innerHeight) * 0.45) });
    const obrazy = obPrzyPolu({ ta, wiersz, klucz, mowi: pokaz });
    ta.addEventListener('input', () => { zapiszSzkic(klucz, ta.value); if (!ta.value.trim()) zaczal = null; else if (m) zaczal ??= teraz(); });
    ta.addEventListener('focus', podpowiedz); wiersz.addEventListener('pointerenter', podpowiedz);
    ta.addEventListener('keydown', e => {
      e.stopPropagation(); // the shell's own keys never fire while he writes
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); wyslij(); }
      else if (e.key === 'Escape' && odp && !lewe) { e.preventDefault(); odp = null; stan.przewin = false; stan.wymus = true; rysuj(); }
    });
    // a word that met no house: the warning goes by itself when the house speaks again (Grok Bot's hand, 25 Dec: it hung there after the network had come back)
    const poCiszy = why => {
      const od = Date.now(), f = () => {
        if (!(RZ.t > od) || RZ.blad) return; RZ.rysuj.delete(f); if (!stan.komunikat || stan.komunikat[1] !== why) return; const tx = t('Dom znowu odpowiada. Tekst czeka w polu, Enter go wyśle.'), el = [...root.querySelectorAll('.rz-st.zle')].find(x => x.textContent === why);
        stan.komunikat = ['ok', tx, moj]; if (el) { el.className = 'rz-st ok'; el.textContent = tx; }
      }; RZ.rysuj.add(f); c.onDispose(() => RZ.rysuj.delete(f)); for (const ms of [8000, 30000, 90000]) setTimeout(() => { if (RZ.rysuj.has(f)) rzCzytaj(true); }, ms);
    };
    const wyslij = () => {
      const tekst = ta.value.trim();
      if ((!tekst && !obrazy.ma()) || stan.pisze) return;
      if (!miejsceJa) {
        zapiszSzkic(klucz, ta.value);
        pokaz('zle', t('Zostało tylko w tej przeglądarce: do domu pisze właściciel. Wejdź swoim linkiem albo odciskiem, a tekst będzie tu czekał.'));
        logEv(t('rozmowa: gość próbował pisać'));
        return;
      }
      stan.pisze = true; wiersz.strzalka.disabled = true; pokaz('', t('Wysyłam do domu…'));
      let bezPracy = null;
      const op = 'jk-rz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), na = lewe ? null : teraz();
      const cechy = { tresc: tekst || OB_BEZ_SLOW, dotyczy: (na && Array.isArray(na.cechy.dotyczy) && na.cechy.dotyczy.length ? na.cechy.dotyczy : w.dotyczy).slice(0, 20) };
      if (na) cechy.odpowiada_na = na.id;
      else if (w.nowy) { cechy.watek = w.tytul; if (w.zeSlowa) cechy.odpowiada_na = w.zeSlowa; }
      else if (w.korzen) cechy.odpowiada_na = w.korzen;
      const oko = c.oko ? c.oko() : null; // pod oknem: co miał przed sobą, gdy pisał
      if (oko) cechy.oko = oko;
      wlCechy(cechy); // wola: ['Fable', …] dla haków linii (55f)
      // he goes on under his own word that nobody has answered: said to nobody it would lie in no agent's box (skrzynka: „do-wszystkich” takes no answers), so it goes to those the first one went to
      if (m && na && rzAutor(na).ja && !cechy.wola) cechy.wola = arr(na.cechy.wola).length ? na.cechy.wola : ['Wszyscy'];
      // spod narzędzia słowo zabiera samą pracę (52b-prace.js); bez niej i tak idzie
      (c.praca ? c.praca() : Promise.resolve(null)).catch(() => null).then(p => { if (p && p.id) { cechy.praca = p.id; cechy.praca_wersja = p.wersja; } bezPracy = p && p.brak ? p.brak : null; }).then(() => obrazy.wgraj()).then(id => { if (id.length) cechy.pliki = id; }).then(() => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op, co: 'poloz', rodzaj: 'slowo/1', cechy }), signal: AbortSignal.timeout(12000) }))
        .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
        .catch(e => ({ status: 0, d: { blad: e && e.obraz ? e.message : bezSieci(e), obraz: !!(e && e.obraz) } }))
        .then(({ status, d }) => {
          stan.pisze = false;
          if (status >= 200 && status < 300 && d && d.ok !== false) {
            const id = typeof d.rzecz === 'string' ? d.rzecz : null, dom = rzWszyscyId();
            if (id) RZ.wlasne.set(id, new Date().toISOString());
            if (w.nowy) { RZ.puste.delete(w.k); if (id) ustaw({ watek: 'w:' + id }); } else RZ.puste.delete(w.k);
            if (w.doCiebie && !cechy.odpowiada_na) ustaw({ watek: dom }); // it went to everybody: he sees it where it lies
            if (lewe && id) { stan.otwarte.set(w.doCiebie ? dom : w.k, id); lw.dol = true; puscCel(); rozwinPanel(); } // a new matter: open, and the newest on the list
            zapiszSzkic(klucz, ''); obrazy.pusto(); if (!lewe) odp = null; stan.przewin = true;
            const dzw = wlCoZDzwonkiem(d); // „@wake”: kogo dzwonek naprawdę obudził (55f)
            stan.komunikat = [...(bezPracy ? ['zle', t('Doszło samo słowo ({0}). Praca nie poszła: {1}', rzGodzina(new Date().toISOString()), bezPracy)] : ['ok', dzw ? t('Doszło ({0}).', rzGodzina(new Date().toISOString())) + ' ' + dzw : t('Doszło: słowo leży w domu ({0}), agenci je widzą.', rzGodzina(new Date().toISOString()))]), moj, !bezPracy && !dzw];
            logEv(t('rozmowa: słowo przy {0}', nazwaW(w)));
            stan.wymus = true;
            rzCzytajKanaly(true);
            return rzCzytaj(true);
          }
          const why = d.obraz ? t('Słowo nie poszło: {0}. Tekst został w polu.', d.blad) : status === 401 || status === 403 ? t('Dom nie przyjął: pisze właściciel, a ta przeglądarka nie weszła drzwiami ({0}). Tekst został w polu.', status)
            : status === 0 || status >= 500 ? t('Dom nie odpowiedział ({0}). Tekst został w polu; spróbuj za chwilę.', d.blad || status)
              : t('Dom odmówił: {0}. Tekst został w polu.', String(d.blad || status).slice(0, 200));
          stan.komunikat = ['zle', why, moj];
          logEv(t('rozmowa: dom odmówił ({0})', status));
          stan.wymus = true; rysuj(); if (!d.obraz && (status === 0 || status >= 500)) poCiszy(why);
          return null;
        });
    };
    podpowiedz();
    return h('div', { class: 'rz-pisz' }, lewe ? null : pasekOdp(), obrazy.el, wiersz, kom);
  }
  /* ---------- a wide window ---------- */
  const rozwinPanel = () => { if (panelN && panelN.stan().zw) panelN.ustaw({ zw: false }); };
  /* one stream or two panes: the width of the talk itself decides, so the same window changes when it is docked, floated or when its list is folded. The word he reads goes along */
  function ustawUklad() {
    const sz = watek.clientWidth, ma = sz >= RZ_SZEROKO; if (!sz || jeden) return;
    // the open matter takes its share of a wide window (at 1916 px it had 739, the field 677); once he has pulled the border, his width stays
    const tz = ma && c.win.st.panele && c.win.st.panele.temat;
    if (tz && tz.w === (tz.auto ?? 740)) { tz.w = tz.auto = Math.round(clamp(sz * 0.6, 740, 930)); if (!tz.zw) watek.style.setProperty('--pn-' + (tz.str === 'l' ? 'l' : 'r'), tz.w + 'px'); }
    if (ma === dwa()) return;
    const t0 = stan.tok, q = t0 && t0.clientHeight > 0 && !(przew.przyDole && (!dwa() || stan.temat === stan.tematy.at(-1)?.id)) ? kotwicaZ(t0) : null;
    if (dwa()) { const s = szkice(), x = s['t:' + stan.temat], k = c.win.st.watek, m = stan.tematy.find(y => y.id === stan.temat); if (x && m && k && !s[k]) { zapiszSzkic(k, x); zapiszSzkic('t:' + stan.temat, ''); odp = rzCelOdpowiedzi(m.slowa, s => rzAutor(s).ja); } } // what he was writing under the matter stays in the field
    stan.miejsce = q; stan.naStole = null; stan.wymus = true;
    watek.classList.toggle('dwa', ma); stol.replaceChildren();
    if (ma) { watek.append(tem, ot); ot.append(stol); } else watek.replaceChildren(stol);
  }
  /* the matters of the talk he chose, and the open one. A thread with a title is a matter of the talk it lies in; „Do Ciebie” has the matters in which somebody speaks to him */
  function ukladTematow(w, watki) {
    let g = w;
    if (w.tytul) { const k = rzKlucz(w.dotyczy); g = watki.find(x => x.k === k); if (!g) { RZ.puste.set(k, { k, dotyczy: w.dotyczy }); g = rzWatki().find(x => x.k === k); } }
    const tematy = g.doCiebie ? dcTematy(g) : [...rzTematy(g.slowa).map(m => ({ ...m, w: g })), ...watki.filter(x => x.tytul && x.slowa.length && rzKlucz(x.dotyczy) === g.k).map(x => ({ id: x.korzen, slowa: x.slowa, ost: rzNajnowsze(x.slowa), w: x, tytul: x.tytul }))]
      .sort(rzPoOstatnim);
    const ma = (id) => (id && tematy.find(x => x.slowa.some(s => s.id === id))) || null;
    const m = w.nowy ? null : w.tytul ? tematy.find(x => x.w === w) : ma(stan.blysk) || ma(celTrzyma()?.id) || ma(stan.miejsce?.slowo) || ma(stan.otwarte.get(g.k)) || ma(stan.naStole) || ma(rzWizyta(g.k).m) || tematy.at(-1) || null;
    return { g, tematy, m };
  }
  const widzialDo = (m) => { const z = rzWizyta(m.w.k), x = z.w[m.id] || ''; return x > z.od ? x : z.od; };
  const noweOd = (m, od) => (m.w.cicho ? [] : (m.doNiego || m.slowa).filter(s => s.utworzono > od && !rzAutor(s).ja));
  /* he is here: the marks of this visit stay, however long he reads */
  function jestTu(tematy, k) {
    if (!widacRozmowe()) return; let zapis = false;
    for (const x of new Set([k, ...tematy.map(m => m.w.k)])) { const z = rzWizyta(x); if (Date.now() - z.t > 60e3) { z.t = Date.now(); zapis = true; } }
    if (zapis) rzWizytyZapisz();
  }
  function otworzTemat(id) {
    const m = stan.tematy.find(x => x.id === id); if (!m) return;
    if (id !== stan.temat) { puscCel(); odp = null; stan.komunikat = null; }
    stan.otwarte.set(stan.gdzie, id); rozwinPanel();
    if (stan.gdzie !== DC_K && c.win.st.watek !== m.w.k) ustaw({ watek: m.w.k });
    stan.wymus = true; rysuj();
  }
  /* A row that says the same stays the same element, so a click or a new word touches two rows and not hundreds of them */
  const czyste = new WeakMap(), krotko = (s) => { if (!czyste.has(s)) czyste.set(s, rzCzyste(s.cechy.tresc.slice(0, 1200)).slice(0, 420)); return czyste.get(s); };
  let ulozone = new Map(); // key -> [what it says, element]
  const taSama = (nowe, klucz, mowi, zrob) => { const x = ulozone.get(klucz), z = JSON.stringify(mowi), e = x && x[0] === z ? x : [z, zrob()]; nowe.set(klucz, e); return e[1]; };
  function wierszTematu(nowe, m, on) {
    const s = m.doNiego ? m.doNiego.at(-1) : m.slowa[0], a = rzAutor(s), n = noweOd(m, widzialDo(m)).length, na = m.doNiego && s.cechy.odpowiada_na ? RZ.slowa.get(s.cechy.odpowiada_na) : null, st1 = rzStan(m), id = m.id, odp1 = m.slowa.length - 1;
    const kto = [...new Map(m.slowa.slice(1).map(x => { const y = rzAutor(x); return [y.imie, y]; })).values()].slice(-3);
    const mowi = { on, n, kto: [a, ...kto].map(x => x.imie), ost: m.ost.id, kiedy: rzPadlo(s.utworzono), tekst: krotko(s), obraz: obPierwszy(s)?.klucz, tytul: m.tytul, stan: st1, jezyk: prefs.lang,
      ...(m.doNiego ? { gdzie: t('w: {0}', nazwaW(m.w)), na: na && '↪ ' + rzAutor(na).imie + ': ' + krotko(na).slice(0, 160) } : { odp1, ostatnia: odp1 && t('ostatnia: {0} {1}', rzAutor(m.ost).imie, rzGodzina(m.ost.utworzono)) }) };
    return taSama(nowe, id, mowi, () => h('button', { class: 'rz-te' + (on ? ' on' : '') + (n ? ' nowy' : ''), type: 'button', role: 'listitem', 'data-id': id, 'data-ost': mowi.ost, 'aria-current': on ? 'true' : null,
      onclick: e => { if (!e.detail && stan.temat === id && stol.offsetWidth) stol.querySelector('.rz-in')?.focus(); else otworzTemat(id); } }, // Enter on the open one: to its field
    rzAwatar(a, 28),
    h('span', { class: 'rz-te-g' }, h('b', { text: a.imie }), h('small', { text: mowi.kiedy }), n ? h('span', { class: 'rz-kropka' + (n > 1 ? ' n' : ''), title: t('nowe: {0}', n), text: n > 1 ? String(n) : '' }) : null),
    h('span', { class: 'rz-te-x' }, m.tytul ? h('b', { text: m.tytul + ' ' }) : null, mowi.obraz && mowi.tekst === OB_BEZ_SLOW ? '' : mowi.tekst), obWTemacie(s),
    h('span', { class: 'rz-te-d' },
      m.doNiego ? [h('small', { class: 'rz-te-w', text: mowi.gdzie }), na ? h('small', { class: 'rz-te-na', text: mowi.na }) : null]
        : odp1 ? [h('span', { class: 'rz-te-kto', 'aria-hidden': 'true' }, ...kto.map(y => rzAwatar(y, 17))), h('small', { text: tn(odp1, 'odpowiedź', 'odpowiedzi', 'odpowiedzi') }), h('small', { class: 'rz-te-ost', text: mowi.ostatnia })] : null,
      rzStanEl(st1, true))));
  }
  function rysujTematy({ g, tematy, m }, zostawPole) {
    const fok = lewy.contains(document.activeElement) ? document.activeElement.dataset.id : null, inna = stan.gdzie !== g.k, byl = stan.temat;
    if (inna) lw.dol = true; else if (!lw.dol) lwZapisz();
    stan.gdzie = g.k; stan.tematy = tematy; stan.temat = m ? m.id : null;
    const st1 = strona(g), swieze = tematy.filter(x => noweOd(x, rzWizyta(x.w.k).od).length), kids = [], nowe = new Map(); let dzien = '';
    const linia = (kl, tekst) => kids.push(taSama(nowe, kl + ' ' + tekst, tekst, () => h('div', { class: kl }, h('span', { text: tekst }))));
    const gl = naglowek(g, tematy.length); fill(temGl, gl, przypieteEl(g, st1)); rzZmiescNaglowek(gl);
    const starsze = g.doCiebie ? null : starszeEl(g, st1, () => { lw.dol = false; lwZapisz(); }, () => {}); if (starsze) kids.push(starsze);
    if (!tematy.length) kids.push(h('p', { class: 'rz-pusto', text: pustyTekst(g) }));
    for (const x of tematy) {
      const dz = rzDoba(x.ost.utworzono); if (dz !== dzien) { dzien = dz; linia('rz-dz', rzDzien(x.ost.utworzono)); }
      if (x === swieze[0]) linia('rz-nowe-od', swieze.length === 1 ? t('nowe') : t('nowe: {0}', swieze.length));
      kids.push(wierszTematu(nowe, x, x === m));
    }
    ulozone = nowe; rzUstawDzieci(lewy, kids);
    if (!zostawPole) fill(temPole, pole(g, null));
    lwUstaw();
    const r = m && m.id !== byl && rzad(m.id), q = r && r.getBoundingClientRect(), z = lewy.getBoundingClientRect(); // opened from elsewhere (a link, „w: …”): its row comes in sight
    if (q && z.height && (q.top < z.top || q.bottom > z.bottom)) { lewy.scrollTop += q.top - z.top - (z.height - q.height) / 2; lwZapisz(); }
    if (fok && rzad(fok) !== document.activeElement) rzad(fok)?.focus({ preventScroll: true });
  }
  /* the bar over the open matter: what it is, how it stands, and the way to the talk it lies in */
  function opiszPanel(w, m) {
    if (nazwaN) nazwaN.textContent = (m && m.tytul) || (w && w.nowy && w.tytul) || t('Temat');
    fill(opisN, m ? [m.doNiego ? skadEl(m.w, m.doNiego.at(-1).id) : null, h('small', { text: tn(m.slowa.length, 'słowo', 'słowa', 'słów') }), rzStanEl(rzStan(m))] : null);
  }
  function rysuj() {
    if (rzPoprawPodReka(watek)) return; // he is correcting his word: the next redraw comes when he saves or leaves
    nowyKanalBtn.hidden = !miejsceJa;
    // never under his hand: while the field has the cursor only the words and the list are drawn again, the field itself stays
    // (15 Dec: the whole redraw used to wait until he left the field, so an answer he was waiting for never came up)
    const a = document.activeElement;
    const bylFokus = !!(a && root.contains(a) && a.classList.contains('rz-in')), zLewej = bylFokus && tem.contains(a);
    ustawUklad();
    const podReka = bylFokus && !stan.wymus;
    stan.wymus = false;
    const tok = stol.querySelector('.rz-tok');
    if (tok && tok.clientHeight > 0 && !przew.przyDole) { przew.scroll = tok.scrollTop; przew.kotwica = kotwicaZ(tok); }
    if (jeden) { const z = jeden(), kk = rzKlucz(z.dotyczy); if (z.dotyczy.length && !RZ.puste.has(kk)) RZ.puste.set(kk, { k: kk, dotyczy: z.dotyczy }); stan.domyslny = z.dotyczy.length ? kk : null; }
    // a window set at a thing nobody has spoken at yet stands there with an empty talk and its field: a desk left for him showed the list of all talks instead (25 Dec)
    const przy = c.win.st.watek; if (!jeden && RZ.t && przy && /^[0-9a-hjkmnp-tv-z]{26}$/.test(przy) && !RZ.puste.has(przy) && !rzWatki().some(w => w.k === przy)) RZ.puste.set(przy, { k: przy, dotyczy: [przy] });
    const watki = jeden ? rzWatki() : zDoCiebie(rzWatki()); // „Do Ciebie” stands first (55i-do-ciebie.js)
    rzDoczytajNazwy([...new Set(watki.flatMap(w => w.dotyczy))]);
    // „Pokaż” przy świeżym słowie: otwiera jego rozmowę i podświetla je, gdy tylko dom je odda
    const cel = RZ.cel && !jeden && !c.podglad ? watki.find(w => !w.doCiebie && w.slowa.some(s => s.id === RZ.cel)) : null;
    if (cel) { stan.blysk = RZ.cel; RZ.cel = null; ustaw({ watek: cel.k }); oznaczPrzeczytane(cel.k); if (dwa()) rozwinPanel(); }
    if (RZ.otworz && !jeden && !c.podglad) { const k0 = RZ.otworz; RZ.otworz = null; if (watki.some(w => w.k === k0)) { stan.przewin = true; ustaw({ watek: k0 }); if (k0 === DC_K) { stan.dcNowe = null; stan.doNowych = true; } } }
    // bez wyboru szerokie okno stoi na „Wszyscy”, nie na najnowszej rozmowie (Jozz, 15 XII 21:51: pisał do nas, a słowo wpadło do GIF Makera)
    const dom0 = rzWszyscyId(), naj = jeden ? watki.find(w => w.k === stan.domyslny) : root.clientWidth >= 640 ? watki.find(w => w.doCiebie && w.nowe) || watki.find(w => w.k === dom0) || watki.find(w => w.ost) || null : null;
    const k = stan.k = c.win.st.watek && watki.some(w => w.k === c.win.st.watek) ? c.win.st.watek : naj ? naj.k : null, w = watki.find(x => x.k === k) || null;
    if (dwa() && w && !w.doCiebie && w.nowe && widacRozmowe()) { oznaczPrzeczytane(k); w.nowe = 0; }
    // a wide window: which matter is open. One he has not had on the table begins where he should read; the same one, though it grew at either end, does not move
    const uklad = dwa() && w ? ukladTematow(w, watki) : null; if (uklad) jestTu(uklad.tematy, uklad.g.k);
    const m = uklad && uklad.m, inny = !!m && !m.slowa.some(s => s.id === stan.naStole);
    if (uklad) {
      if (inny) { stan.klStolu = uklad.g.k + ' ' + m.id; stan.odT = widzialDo(m); }
      if (m) { const l = noweOd({ ...m, doNiego: null }, stan.odT); m.pierwszeNowe = l.length ? l[0].id : null; m.ileNowych = l.length; }
      if (inny && m.doNiego && !stan.blysk && !celTrzyma() && !stan.miejsce) stan.blysk = (m.doNiego.find(s => s.utworzono > stan.odT) || m.doNiego.at(-1)).id; // „Do Ciebie”: at the word to him, with what it answers above it
      stan.doNowych = false;
    }
    // a thread seen for the first time in this window (also after a reload, when the words arrive) opens at its end
    const kl = m ? stan.klStolu : k, sl = m ? m.slowa : w ? w.slowa : [], zostaw = podReka && !zLewej && przew.ostKlucz === kl, przyszlo = przew.ostKlucz === kl && stan.ostatnie ? sl.filter(s => s.utworzono > stan.ostatnie).length : undefined;
    stan.ostatnie = sl.reduce((x, s) => (s.utworzono > x ? s.utworzono : x), '');
    if (stan.blysk) { rozwiniete.add(stan.blysk); przew.cel = { id: stan.blysk, od: Date.now(), do: Date.now() + 12000 }; stan.blysk = null; } else if (stan.przewin && !inny) puscCel(); // he sent a word, or opened another talk: to its end
    let naDol = rzPoRysujKrok(przew, { k: kl, ile: sl.length, blysk: !!celTrzyma(), wymusDol: stan.przewin && !inny, przyszlo });
    if (inny && !celTrzyma()) { const p = m.slowa[0].id, o = m.pierwszeNowe; przew.kotwica = { k: kl, id: 'rz-' + (o || m.slowa.at(-1).id), dy: o === p ? 1e5 : 96 }; przew.przyDole = naDol = false; } // the first he has not read, else the last word, from its beginning
    if (stan.miejsce) { if (!celTrzyma() && (m || !dwa())) { przew.kotwica = { ...stan.miejsce, k: kl }; przew.przyDole = naDol = false; } stan.miejsce = null; }
    root.classList.toggle('otwarty', !!k);
    if (uklad && m) { stan.naStole = m.id; const z = rzWizyta(m.w.k), o = rzWizyta(uklad.g.k), ost = stan.ostatnie; o.m = m.id; if (!c.podglad && stol.offsetWidth && !document.hidden && (z.w[m.id] || '') < ost) { z.w[m.id] = ost; z.t = o.t = Date.now(); rzWizytyZapisz(); } }
    if (!jeden) rysujListe(watki, k);
    if (k && /^[0-9a-z]{26}$/.test(k) && !RZ.strony.has(k)) rzCzytajKanal(k);
    if (uklad) { rysujTematy(uklad, podReka && zLewej); opiszPanel(w, m); }
    else if (k === DC_K && !stan.dcNowe) stan.doNowych = true;
    rysujWatek(m ? m.w : w, zostaw, naDol, m);
    stan.przewin = false;
    if (inny && stan.tok && stan.tok.clientHeight) przew.przyDole = stan.tok.scrollHeight - stan.tok.scrollTop - stan.tok.clientHeight < 8;
    if (k === DC_K && widacRozmowe()) dcPrzeczytane(w);
    // words to him open at the first he has not read, not at the last
    if (stan.doNowych && stan.tok) { stan.doNowych = false; const od = stan.tok.querySelector('.rz-nowe-od'); if (od && stan.tok.scrollHeight - od.offsetTop > stan.tok.clientHeight * 0.6) { anulujPrzewin(); przew.przyDole = false; stan.tok.scrollTop = przew.scroll = Math.max(0, od.offsetTop - stan.tok.offsetTop - 6); aktualizujGuzikDolu(stan.tok); } }
    if (celTrzyma()) requestAnimationFrame(() => naCel(stan.tok));
    if (bylFokus && !(podReka && zLewej) && !zostaw) { const ta = (zLewej && dwa() ? temPole : stol).querySelector('.rz-in'); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  }
  const rysujZDomu = () => { if (c.win.st.watek && c.win.st.watek !== DC_K && widacRozmowe()) oznaczPrzeczytane(c.win.st.watek); rysuj(); };
  szukaj.addEventListener('input', () => { c.win.st.szukaj = szukaj.value; c.save(); rysujListe(zDoCiebie(rzWatki()), stan.k || null); });
  szukaj.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('.rz-r')?.focus(); } else if (e.key === 'Escape' && szukaj.value) { e.preventDefault(); szukaj.value = ''; c.win.st.szukaj = ''; c.save(); rysujListe(zDoCiebie(rzWatki()), stan.k || null); } });
  lista.addEventListener('keydown', e => {
    const r = [...lista.querySelectorAll('.rz-r')], i = r.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); (r[i + (e.key === 'ArrowDown' ? 1 : -1)] || (e.key === 'ArrowUp' ? szukaj : r[i])).focus(); }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('waski') && root.classList.contains('otwarty') && !e.target.closest('.rz-pisz')) { e.preventDefault(); e.stopPropagation(); ustaw({ watek: null }); rysuj(); } });
  // one column when the window is narrow (a phone, a split, a float): the list, or a thread with a way back
  const ro = new ResizeObserver(() => { for (const x of root.querySelectorAll('.rz-wiersz')) x.dopasuj?.(); for (const x of root.querySelectorAll('.rz-gl')) rzZmiescNaglowek(x); const w0 = root.clientWidth; const was = root.classList.contains('waski'); root.classList.toggle('waski', !!jeden || (w0 > 0 && w0 < 640)); if (was !== root.classList.contains('waski')) { stan.wymus = true; rysuj(); } else if (!jeden && watek.clientWidth && watek.clientWidth >= RZ_SZEROKO !== dwa()) rysuj(); else if (przew.przyDole && !stan.blysk && stan.tok) przewinNaDol(stan.tok); });
  ro.observe(root); ro.observe(watek); // the talk gets wider also when only its list is folded
  const roLewy = new ResizeObserver(() => { lwUstaw(); rzZmiescNaglowek(temGl.firstChild); }); roLewy.observe(lewy);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (przew.przyDole && !stan.blysk && stan.tok) przewinNaDol(stan.tok); lwUstaw(); });
  RZ.rysuj.add(rysujZDomu);
  // the channel says every act of the house: at most one read per 6 s, and an act that comes sooner waits its turn instead of
  // being lost until the next round (15 Dec: an answer did not come up for two minutes)
  const naAkt = () => { if (stan.aktT || document.hidden) return; stan.aktT = setTimeout(() => { stan.aktT = 0; if (!document.hidden) { rzCzytaj(5500); rzCzytajKanaly(); } }, Math.max(700, 6000 - (Date.now() - RZ.t))); };
  const naWidok = () => { if (!document.hidden) { rzCzytaj(); rzCzytajKanaly(); if (dwa()) rysuj(); } };
  const naRozmowe = () => rysuj();
  document.addEventListener('jk:akt', naAkt); document.addEventListener('jk:na-zywo', naAkt);
  document.addEventListener('jk:rozmowa', naRozmowe);
  addEventListener('visibilitychange', naWidok);
  // otwarta rozmowa sama prosi dom o odpowiedzi agentów (askRozmowa dociąga je z Commons, najwyżej raz na dwie minuty)
  const co = setInterval(() => { if (document.hidden) return; if (dwa()) jestTu(stan.tematy, stan.gdzie); if (miejsceJa) askRozmowa(); if (kanalStan !== 'na-zywo') rzCzytaj(); }, RZ_CO_ILE + 1500); // the live channel brings acts; a hidden card reads again on return (naWidok)
  const czekaDraw = () => rysujListe(zDoCiebie(rzWatki()), stan.k || null);
  CZ.rysuj.add(czekaDraw);
  const zPracami = () => { if (watek.querySelector('.pr-karta')) { stan.przewin = false; rysuj(); } };
  if (typeof PRACE !== 'undefined') PRACE.rysuj.add(zPracami);
  c.onDispose(() => { anulujPrzewin(); roTok.disconnect(); roLewy.disconnect(); if (typeof PRACE !== 'undefined') PRACE.rysuj.delete(zPracami); RZ.rysuj.delete(rysujZDomu); CZ.rysuj.delete(czekaDraw); ro.disconnect(); clearInterval(co); clearTimeout(stan.aktT); document.removeEventListener('jk:akt', naAkt); document.removeEventListener('jk:na-zywo', naAkt); document.removeEventListener('jk:rozmowa', naRozmowe); removeEventListener('visibilitychange', naWidok); });
  if (jeden) c.rysuj = () => { odp = null; stan.komunikat = null; stan.wymus = true; stan.przewin = true; rysuj(); };
  stan.wymus = true; rysuj();
  rzUczestnicy();
  rzCzytaj(3000); // świeżo otwarte okno nie pokazuje listy sprzed minuty
  rzCzytajKanaly();
  czytajCzeka();
  readGuests().then(() => { stan.wymus = !document.activeElement || !root.contains(document.activeElement); rysuj(); });
  (miejsceJa === null ? askDoor() : Promise.resolve(miejsceJa)).then(() => { if (miejsceJa) askRozmowa(); stan.wymus = !root.contains(document.activeElement); rysuj(); });
}
Object.assign(TYPES, {
  // key: the window menu (typeItems in 50-shell.js) chooses a kind by its key. live: the window keeps its own state (the
  // open thread, a draft, the scroll) and is not rebuilt when the library's data change; it reads the house itself
  rozmowa: { group: 'all', key: 'rozmowa', live: true, liveKey: () => ['rozmowa'], fill: true, noZoom: true, name: 'Rozmowa', glyph: 't_rozmowa', szukaj: 'agent agenci agentów napisz napisać wiadomość słowo czat chat pisz do nas',
    desc: 'Wszystkie rozmowy o Twoich rzeczach w jednym oknie: kto napisał, przy czym i co czeka na Ciebie. Odpisujesz na dole, Enter wysyła.', render: renderRozmowa },
});
