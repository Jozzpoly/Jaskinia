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
   every two minutes while the window is open; each time the whole list (asking only for what changed costs more, see
   rzCzytaj).
   Writing: only through the owner's door (as everywhere in this face). His answer is a slowo/1 at the same things, with
   odpowiada_na when he answers one word. A refusal never loses the text: it stays in the field (and as a draft in this
   browser) and the line under the field says why. */
ICONS.t_rozmowa = 'M2.5 3h8.5v6H6l-2.5 2.2V9h-1z M11 5.5h2.5v6h-1v2l-2.3-2H7v-2';
const RZ_SPIS = '/api/srodowisko/spis?rodzaj=slowo/1&ile=1000';
const RZ_UCZ = '/api/srodowisko/spis?rodzaj=uczestnik/1&pola=id,cechy.imie,cechy.rola,cechy.moze_budzic&ile=100';
const RZ_CO_ILE = 120e3, RZ_DLUGIE = 700, RZ_NAZWY_NA_RAZ = 40;
const KEY_RZ_WIDZ = 'jaskinia:rozmowa:przeczytane', KEY_RZ_SZKIC = 'jaskinia:rozmowa:szkice', KEY_RZ_NAZWY = 'jaskinia:rozmowa:nazwy', KEY_RZ_CICHO = 'jaskinia:rozmowa:cicho';
const RZ = { slowa: new Map(), akt: 0, t: 0, wait: null, ucz: null, uczWait: null, blad: null, rysuj: new Set(), nazwy: null, pytane: new Set(), wlasne: new Map(), puste: new Map(), oczekujace: new Map() };
const rzJson = (k, d) => { try { const v = JSON.parse(lsGet(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch { return d; } };
const rzGet = (p) => fetch(new URL(p, location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10000) })
  .then(async r => ({ status: r.status, d: await r.json().catch(() => null) }));
function rzRysuj() { for (const f of RZ.rysuj) { try { f(); } catch (e) { console.error(e); } } }
/* the words, whole each time: asking only for what changed after an act (po=<akt>) cost MORE at his address (257 rows
   read against 69 for the whole list of 22 words, x-koszt 15 Dec), because it walks the acts, not the words.
   force: true reads now; a number is the least age (ms) of what we hold before reading again */
function rzCzytaj(force) {
  if (!hasMiejsce()) return Promise.resolve(null);
  // a change in the house that came while we were reading may not be in what we read: one more read after this one (16 Dec)
  if (RZ.wait) { if (force != null) RZ.ponow = true; return RZ.wait; }
  const wiek = force === true ? 0 : typeof force === 'number' ? force : RZ_CO_ILE;
  if (RZ.t && Date.now() - RZ.t < wiek) return Promise.resolve(RZ.slowa);
  RZ.wait = rzGet(RZ_SPIS).then(({ status, d }) => {
    if (!d || !Array.isArray(d.rzeczy)) { RZ.blad = t('Dom nie oddał słów ({0}).', status); return RZ.slowa; }
    RZ.blad = null;
    RZ.slowa = new Map(d.rzeczy.filter(s => s && typeof s.id === 'string' && s.cechy && typeof s.cechy.tresc === 'string' && !s.odlozone).map(s => [s.id, s]));
    if (Number.isInteger(d.akt)) RZ.akt = d.akt;
    RZ.t = Date.now();
    guestsPoSlowach([...RZ.slowa.values()]); // a word beside a running tool often brings its new version (52-przyrzady.js)
    return RZ.slowa;
  }).catch(e => { RZ.blad = t('Dom nie odpowiedział ({0}).', String(e && e.message || e).slice(0, 60)); return RZ.slowa; })
    .finally(() => { RZ.wait = null; rzRysuj(); if (RZ.ponow) { RZ.ponow = false; rzCzytaj(true); } });
  return RZ.wait;
}
/* who is who: the owner and the agents by their role in the house (about 15 rows, once per page) */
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
const rzZnak = (n) => String(n).split(/[\s._-]+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase() || '?';
function rzAwatar(a, size = 32) {
  const hue = rzBarwa(a.ja ? 'jozz' : a.imie);
  return h('span', { class: 'rz-av' + (a.ja ? ' ja' : ''), style: `--rz-h:${hue};width:${size}px;height:${size}px`, title: a.pelne, 'aria-hidden': 'true', text: rzZnak(a.imie) });
}
/* what a conversation is about: a project, an agent's tool, an area, or another thing of the house */
function rzNazwa(id) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const repo = Object.keys(ids).find(n => ids[n] === id);
  if (repo && R[repo]) return { co: 'projekt', nazwa: R[repo].short || R[repo].name, repo };
  const g = guests.list && guests.list.find(x => x.id === id);
  if (g) return { co: 'narzędzie', nazwa: g.tytul, gosc: g };
  RZ.nazwy ??= rzJson(KEY_RZ_NAZWY, {});
  const z = RZ.nazwy[id];
  if (z) return { co: z.rodzaj === 'obszar/1' ? 'ogólne' : z.rodzaj === 'repo/1' ? 'projekt' : z.rodzaj === 'gosc/1' ? 'narzędzie' : 'rzecz', nazwa: z.rodzaj === 'obszar/1' ? t('Dom: {0}', z.tytul) : z.tytul, rodzaj: z.rodzaj };
  return null;
}
/* a word about several things (a family, a marquee selection) is a conversation of its own: named after the family when it
   is exactly that family, otherwise after the first thing and how many more (15 Dec: a word left at „Żywe istoty” stood in
   the list as „Gloopipelago”, the first of the five) */
function rzNazwaWielu(d) {
  const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {};
  const nazwy = d.map(id => { const n = rzNazwa(id); return n ? n.nazwa : t('rzecz {0}', id.slice(0, 6)); });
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
  Promise.all(brak.map(id => rzGet('/api/srodowisko/rzecz?id=' + encodeURIComponent(id)).then(({ d }) => {
    const r = d && (d.rzecz || d);
    if (r && r.id === id) RZ.nazwy[id] = { rodzaj: String(r.rodzaj || ''), tytul: lstr(r.tytul || (r.cechy && (r.cechy.nazwa || r.cechy.imie || r.cechy.dla)) || id.slice(0, 8), 60) };
  }).catch(() => {}))).then(() => { lsSet(KEY_RZ_NAZWY, JSON.stringify(RZ.nazwy)); rzRysuj(); });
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
/* <rozmowa-przewijanie> (worker/rozmowa-watki.test.mjs runs this part by itself)
   Whether a conversation stays pinned to its bottom across parallel fetches after F5,
   late image/font/card loads and hidden-to-visible transitions, without ever yanking away
   a reader who deliberately scrolled up into history. */
const RZ_DOL_PROG = 90;
const RZ_GUZIK_PROG = 160;
function rzStanPrzewijania() {
  return { przyDole: true, scroll: 0, nowe: 0, ostKlucz: null, ostIle: 0 };
}
function rzPoRysujKrok(st, { k, ile, blysk, wymusDol }) {
  const zmianaWatku = k !== st.ostKlucz;
  const pierwszeSlowa = !st.ostIle && ile > 0;
  if (blysk) {
    st.przyDole = false;
    st.nowe = 0;
  } else if (wymusDol || zmianaWatku || pierwszeSlowa) {
    st.przyDole = true;
    st.nowe = 0;
  } else if (ile > st.ostIle && !st.przyDole) {
    st.nowe += ile - st.ostIle;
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
const rzWszyscyId = () => ((D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}).Jaskinia || null;
const rzCicho = () => rzJson(KEY_RZ_CICHO, {});
function rzWatki() {
  const dom = rzWszyscyId(), watki = rzZloz(RZ.slowa.values(), dom, RZ.puste.values()), przeczytane = rzJson(KEY_RZ_WIDZ, {}), cicho = rzCicho();
  for (const w of watki) {
    w.ost = w.slowa[w.slowa.length - 1] || null;
    const rz = w.dotyczy.length ? rzNazwa(w.dotyczy[0]) : null;
    w.nazwa = w.tytul ? { co: 'wątek', nazwa: w.tytul, przy: rz ? rz.nazwa : null } : w.k === dom ? { co: 'wszyscy', nazwa: t('Wszyscy'), repo: 'Jaskinia' } : w.dotyczy.length > 1 ? rzNazwaWielu(w.dotyczy) : rzNazwa(w.k);
    w.wszyscy = w.k === dom;
    w.cicho = !w.wszyscy && !!cicho[w.k];
    w.nowe = w.cicho ? 0 : w.slowa.filter(s => s.utworzono > (przeczytane[w.k] || '') && !rzAutor(s).ja).length;
    w.stan = w.slowa.length ? rzStan(w) : null;
  }
  return watki;
}
/* what happens with his word: the newest answer with a state, not his own (the same rule as worker/rozmowa.mjs) */
const RZ_STANY = { biore: ['Wzięte: {0}', 'biore'], zrobione: ['Zrobione: {0}', 'zrob'], 'nie-biore': ['Nie bierze: {0}', 'nie'] };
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
  const [tx, kl] = RZ_STANY[st.co];
  const ms = Date.parse(st.kiedy);
  return h('span', { class: 'rz-stan rz-' + kl, text: t(tx, st.od) + (ms && !krotko ? ' · ' + ago(Math.round(ms / 1000)) : ''), title: ms ? new Date(ms).toLocaleString() : null });
}
const rzKiedy = (iso) => { const ms = Date.parse(iso); return ms ? ago(Math.round(ms / 1000)) : ''; };
const rzGodzina = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' }); };
const rzDzien = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }); };
/* a word's text: rich safe DOM renderer (55i-komunikator.js) with clickable links, code blocks, quotes, lists and @mentions */
function rzTresc(txt) {
  if (typeof komTrescEl === 'function') return komTrescEl(txt);
  const out = [];
  for (const linia of String(txt).split('\n')) {
    const hd = /^\s{0,3}#{1,6}\s+(.*)$/.exec(linia);
    const tekst = hd ? hd[1] : linia;
    const el = h(hd ? 'strong' : 'span', { class: hd ? 'rz-hd' : null });
    tekst.split(/(\*\*[^*]+\*\*)/).forEach(c => el.append(/^\*\*[^*]+\*\*$/.test(c) ? h('b', { text: c.slice(2, -2) }) : document.createTextNode(c)));
    out.push(el, '\n');
  }
  out.pop();
  return wlWyroznij(out); // „@Imię” jak w Discordzie (55f)
}
function rzStyl() {
  if (document.getElementById('rz-styl')) return;
  document.head.append(h('style', { id: 'rz-styl', text: `
.rz{display:grid;grid-template-columns:var(--pn-l,minmax(240px,320px)) minmax(0,1fr);height:100%;min-height:0;font-size:14px;color:var(--ink)}
.rz.waski{grid-template-columns:minmax(0,1fr)}.rz.waski .pn-u{display:none}.rz.waski .pn.zw>:not(.pn-u){display:revert!important}.rz.waski.otwarty .rz-l{display:none}.rz.waski:not(.otwarty) .rz-w{display:none}
.rz-l{display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--rule);background:var(--ground-2)}.rz.waski .rz-l{border-right:0}
.rz-sz{margin:10px;padding:7px 12px;border-radius:999px;border:1px solid var(--rule-2);background:var(--plate);color:var(--ink);font:inherit;font-size:13px}
.rz-sz:focus-visible,.rz-r:focus-visible,.rz-in:focus-visible{outline:2px solid var(--hand);outline-offset:1px}
.rz-lista{overflow:auto;min-height:0;flex:1;padding:0 6px 8px}
.rz-g{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-3);padding:10px 8px 4px}
.rz-r{all:unset;box-sizing:border-box;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;align-items:center;width:100%;padding:8px;border-radius:var(--r-m,8px);cursor:pointer}
.rz-r:hover{background:var(--plate)}.rz-r.on{background:var(--plate-2)}
.rz-r .rz-t{display:grid;min-width:0;gap:1px}.rz-r b{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-r.nowy b{color:var(--ink)}
.rz-r .rz-p{font-size:12.5px;color:var(--ink-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-r.nowy .rz-p{color:var(--ink-2)}
.rz-r .rz-k{display:grid;justify-items:end;gap:5px;font-size:11px;color:var(--ink-3)}
.rz-kropka{min-width:9px;height:9px;border-radius:5px;background:var(--hand)}.rz-kropka.n{min-width:18px;height:18px;border-radius:9px;display:grid;place-items:center;color:var(--ground);font-size:11px;font-weight:700;padding:0 5px}
.rz-cz{background:color-mix(in srgb,var(--hand) 14%,transparent);color:var(--hand)}.rz-cz b{color:var(--hand)}.rz-cz:hover{background:color-mix(in srgb,var(--hand) 22%,transparent)}
.rz-av{flex:none;display:inline-grid;place-items:center;border-radius:50%;font:700 11.5px var(--font-display);color:#10131f;background:hsl(var(--rz-h) 58% 66%)}
.rz-av.ja{background:var(--ink);color:var(--ground)}
.rz-pin{color:var(--ink-3);font-size:11px}
.rz-w{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-height:0;min-width:0;position:relative}
.rz-gl{grid-area:1/1;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 16px;border-bottom:1px solid var(--rule)}
.rz-gl h3{margin:0;font:800 16px var(--font-display);letter-spacing:.01em}.rz-gl small{color:var(--ink-3);font-size:12px}.rz-gl .rz-sp{flex:1}
.rz-chip{all:unset;cursor:pointer;display:inline-flex;gap:5px;align-items:center;font-size:12px;color:var(--ink-2);border:1px solid var(--rule-2);border-radius:999px;padding:1px 9px}.rz-chip:hover{color:var(--ink);border-color:var(--ink-3)}.rz-chip:focus-visible{outline:2px solid var(--hand)}
.rz-co{font-size:12px;color:var(--ink-3)}
.rz-ikona{width:34px;height:34px;background:var(--plate-2);color:var(--hand)}
.rz-gdzie{display:flex;align-items:center;gap:7px;font-size:13px;color:var(--ink-2)}.rz-gdzie b{font:800 14.5px var(--font-display);color:var(--ink)}
.rz-odnoga{all:unset;cursor:pointer;display:flex;gap:7px;align-items:baseline;margin-top:5px;padding:4px 10px;border-radius:8px;background:var(--plate);font-size:12.5px;color:var(--ink-2)}.rz-odnoga:hover{background:var(--plate-2)}.rz-odnoga b{color:var(--link)}
.rz.jeden .rz-gl{padding:4px 8px 4px 12px;gap:6px}.rz.jeden .rz-gdzieb b{font:800 13px var(--font-display);color:var(--ink)}.rz.jeden .rz-ile{display:none}
.rz.jeden .rz-tok{padding:2px 12px 6px}.rz.jeden .rz-pisz{padding:5px 12px 7px}.rz.jeden .rz-st:not(.ok):not(.zle){display:none}.rz.jeden .rz-pusto{margin:6px 0}
.rz.jeden .rz-dz{margin:6px 0 2px}.rz.jeden .rz-tx{font-size:13.5px;line-height:1.5}.rz.jeden .rz-schowaj{padding:1px 8px}
.rz.jeden .rz-tok>*,.rz.jeden .rz-pisz>*{max-width:none;margin-inline:0}.rz.jeden .rz-s{max-width:96ch}
.rz-chip{white-space:nowrap}
/* wąsko (telefon, kolumna, czat pod kartą): nagłówek łamie się zamiast ucinać, „Wyślij” nie wychodzi za krawędź (obca ręka, 16 XII) */
.rz.waski .rz-gl{flex-wrap:wrap;row-gap:6px}.rz.waski .rz-gl h3{min-width:0;overflow:hidden;text-overflow:ellipsis}
.rz-in{min-width:0}.rz-wy{flex:none}.rz-wiersz{min-width:0}.rz-pisz,.rz-w{min-width:0}.rz-gdzie{flex-wrap:wrap;min-width:0}
.jk.phone .rz-chip,.jk.phone .rz-wstecz{min-height:36px;padding-inline:13px;font-size:13.5px}.jk.phone .rz-ak{gap:18px;font-size:13.5px}.jk.phone .rz-ak button{padding:7px 0}
.rz-stan{display:inline-flex;align-items:center;border:1px solid var(--rule-2);border-radius:999px;padding:1px 9px;font-size:12px;color:var(--ink-2)}
.rz-stan.rz-biore{border-color:var(--hand);color:var(--hand)}.rz-stan.rz-zrob{border-color:var(--ok);color:var(--ok)}.rz-stan.rz-nie{color:var(--ink-3)}
.rz-r .rz-stan{font-size:11px;padding:0 7px;justify-self:start;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rz-tok{grid-area:2/1;overflow:auto;min-height:0;padding:6px 16px 14px;overscroll-behavior:contain}
.rz-tok>*,.rz-pisz>*{max-width:940px;margin-inline:auto;width:100%;box-sizing:border-box}
.rz-cz-t{display:block;color:var(--ink-3);font-size:11px;margin:6px 0 -2px}
.rz-dz{display:flex;align-items:center;gap:10px;color:var(--ink-3);font-size:11.5px;margin:16px 0 6px}.rz-dz::before,.rz-dz::after{content:"";flex:1;border-top:1px solid var(--rule)}
.rz-gr{display:grid;grid-template-columns:auto minmax(0,1fr);gap:0 12px;padding:4px 0}
.rz-kto{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.rz-kto b{font-size:14px;color:hsl(var(--rz-h) 62% 70%)}.rz-gr.ja .rz-kto b{color:var(--ink)}.rz-kto small{color:var(--ink-3);font-size:11.5px}
:root[data-theme="light"] .rz-kto b{color:hsl(var(--rz-h) 55% 34%)}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .rz-kto b{color:hsl(var(--rz-h) 55% 34%)}}
.rz-s{position:relative;max-width:72ch;margin:3px 0 8px;padding:2px 0}
.rz-gr.ja .rz-s{border-left:3px solid var(--rule-2);padding-left:10px}
.rz-tx{white-space:pre-wrap;line-height:1.6;font-size:14.5px;overflow-wrap:anywhere}.rz-hd{font-size:15px}
.rz-s.zw .rz-tx{max-height:9.6em;overflow:hidden;-webkit-mask-image:linear-gradient(#000 55%,transparent);mask-image:linear-gradient(#000 55%,transparent)}
.rz-q{all:unset;cursor:pointer;display:block;margin:2px 0 4px;padding:3px 9px;border-left:3px solid var(--rule-2);background:var(--plate);border-radius:0 6px 6px 0;font-size:12.5px;color:var(--ink-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;box-sizing:border-box}
.rz-ak{display:flex;gap:12px;font-size:12px;margin-top:3px}.rz-ak button{all:unset;cursor:pointer;color:var(--ink-3)}.rz-ak button:hover,.rz-ak button:focus-visible{color:var(--link);text-decoration:underline}
.rz-ak .rz-wiecej{color:var(--link)}.rz-s.blysk{animation:rz-b 1.4s}@keyframes rz-b{0%{background:color-mix(in srgb,var(--hand) 22%,transparent)}100%{background:transparent}}
.rz-dok{font-size:11.5px;color:var(--ok)}
.rz-pisz{grid-area:3/1;border-top:1px solid var(--rule);padding:8px 16px 10px;display:grid;gap:5px}
.rz-dol{all:unset;grid-area:2/1;align-self:end;justify-self:end;margin:0 18px 12px 0;z-index:3;cursor:pointer;display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:999px;font:700 12.5px var(--font-display);background:var(--plate-2);color:var(--ink);border:1px solid var(--rule-2);box-shadow:var(--shadow,0 4px 14px #0005)}
.rz-dol[hidden]{display:none}.rz-dol.nowe{background:var(--hand);color:#1b0d06;border-color:var(--hand)}
.rz-dol:hover{border-color:var(--hand)}.rz-dol:focus-visible{outline:2px solid var(--hand);outline-offset:2px}
.rz.jeden .rz-dol{margin:0 12px 8px 0;padding:4px 10px;font-size:12px}
.rz-odp{display:flex;gap:8px;align-items:center;font-size:12px;color:var(--ink-2);background:var(--plate);border-left:3px solid var(--hand);padding:3px 8px;border-radius:0 6px 6px 0}.rz-odp span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rz-odp button{all:unset;cursor:pointer;color:var(--ink-3);padding:0 4px}
.rz-wiersz{display:flex;gap:8px;align-items:flex-end}
.rz-in{flex:1;resize:none;max-height:40vh;min-height:40px;box-sizing:border-box;background:var(--plate);color:var(--ink);border:1px solid var(--rule-2);border-radius:10px;padding:9px 12px;font:inherit;font-size:14.5px;line-height:1.45}
.rz-wy{all:unset;cursor:pointer;background:var(--hand);color:#1b0d06;border-radius:10px;padding:9px 16px;font:700 13px var(--font-display)}.rz-wy:focus-visible{outline:2px solid var(--ink)}.rz-wy[disabled]{opacity:.5;cursor:default}
.rz-st{font-size:12px;color:var(--ink-3);min-height:1.3em}.rz-st.ok{color:var(--ok)}.rz-st.zle{color:var(--hand)}
.rz-pusto{padding:18px;color:var(--ink-2);max-width:60ch;line-height:1.55}.rz-pusto b{color:var(--ink)}
.rz.waski .rz-ile,.rz.waski .rz-pinb span{display:none}.rz.waski .rz-gl{flex-wrap:wrap;padding:8px 10px;gap:6px 8px}.rz.waski .rz-gl h3{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px}.rz.waski .rz-gl .rz-stan{display:none}
.rz-pinb[aria-pressed="true"]{color:var(--hand);border-color:var(--hand)}
.rz-wstecz{all:unset;cursor:pointer;color:var(--ink-2);font-size:13px;padding:2px 6px 2px 0}
.jk.phone .rz-in{font-size:16px}
.rz-ak{flex-wrap:wrap;row-gap:2px}.rz-ak button{white-space:nowrap}
@media (hover:hover) and (pointer:fine){.rz-s .rz-ak button:not(.rz-wiecej){opacity:0;transition:opacity .12s}.rz-s:hover .rz-ak button,.rz-s:focus-within .rz-ak button{opacity:1}}
` }));
}
function renderRozmowa(box, c) {
  rzStyl();
  if (typeof komStyl === 'function') komStyl();
  const st = c.win.st;
  const root = h('div', { class: 'rz' });
  const szukaj = h('input', { class: 'rz-sz', type: 'search', placeholder: t('Szukaj w rozmowach'), 'aria-label': t('Szukaj w rozmowach'), value: st.szukaj || '' });
  const lista = h('div', { class: 'rz-lista', role: 'list' });
  const watek = h('section', { class: 'rz-w', 'aria-label': t('Wątek') });
  const jeden = typeof c.przy === 'function' ? c.przy : null;
  const prawy = jeden ? null : h('aside', { class: 'rz-p-pan', 'aria-label': t('Mieszkańcy i przypięte') });
  if (prawy) { root.classList.add('z-prawym'); root.append(h('div', { class: 'rz-l' }, szukaj, lista), watek, prawy); }
  else root.append(h('div', { class: 'rz-l' }, szukaj, lista), watek);
  box.append(root);
  if (!jeden) panelOkna(c, { root, panel: root.firstChild, strona: 'l', min: 200, max: 560, dom: 300, aktywny: () => !root.classList.contains('waski') }); // lista rozmów: szerokość ręką, T zwija (48-panele.js)
  let panR = null;
  if (prawy) {
    if (!c.win.st.panele || !c.win.st.panele.r) { (c.win.st.panele ||= {}).r = { w: 245, zw: root.clientWidth < 1080 }; }
    panR = panelOkna(c, { root, panel: prawy, strona: 'r', min: 200, max: 400, dom: 245, aktywny: () => !root.classList.contains('waski') });
  }
  // c.przy: this is the chat under a window (55e-czat.js): one conversation, about the thing in that window, no list
  if (jeden) root.classList.add('jeden', 'waski', 'otwarty');
  let odp = null;                 // the word being answered
  const rozwiniete = new Set();   // long words unfolded in this window (not saved: a fold is cheap to open again)
  const przew = rzStanPrzewijania();
  const stan = { pisze: false, komunikat: null, przewin: true, tok: null, raf1: 0, raf2: 0, programowy: false, szukajOtwarte: false, szukajQ: '', szukajIdx: 0, przeczytaneDo: null, przeczytaneK: null, zalaczniki: new Map(), wgrywa: false, czekaNaZazn: false };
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
  const zachowajPozycje = () => {
    anulujPrzewin();
    const t0 = watek.querySelector('.rz-tok');
    if (t0 && t0.clientHeight > 0) { przew.scroll = t0.scrollTop; przew.przyDole = false; }
  };
  guzikDolu.addEventListener('click', () => {
    przew.przyDole = true; przew.nowe = 0;
    const t0 = watek.querySelector('.rz-tok');
    if (t0) przewinNaDol(t0);
    aktualizujGuzikDolu(t0);
  });
  const roTok = new ResizeObserver(() => {
    const t0 = stan.tok;
    if (!t0 || !t0.isConnected) return;
    if (przew.przyDole && !stan.blysk) przewinNaDol(t0);
    else aktualizujGuzikDolu(t0);
  });
  const szkice = () => rzJson(KEY_RZ_SZKIC, {});
  const zapiszSzkic = (k, v) => { const s = szkice(); if (v) s[k] = v; else delete s[k]; lsSet(KEY_RZ_SZKIC, JSON.stringify(s)); };
  const przypiete = () => obj(c.win.st.przypiete);
  const ustaw = (patch) => { Object.assign(c.win.st, patch); c.save(); };
  const otworz = (k) => {
    RZ.cel = null; odp = null; stan.komunikat = null; stan.przewin = true; przew.przyDole = true; przew.nowe = 0;
    stan.szukajOtwarte = false; stan.szukajQ = ''; stan.szukajIdx = 0;
    const wid = rzJson(KEY_RZ_WIDZ, {});
    stan.przeczytaneK = k; stan.przeczytaneDo = wid[k] || null;
    ustaw({ watek: k }); rysuj(); oznaczPrzeczytane(k);
    requestAnimationFrame(() => watek.querySelector('.rz-in')?.focus({ preventScroll: true }));
  };
  const skoczDoSlowa = (id) => {
    const cel = watek.querySelector('#rz-' + CSS.escape(id));
    if (!cel) return false;
    anulujPrzewin(); przew.przyDole = false;
    cel.scrollIntoView({ block: 'center', behavior: 'smooth' });
    cel.classList.remove('blysk'); void cel.offsetWidth; cel.classList.add('blysk');
    aktualizujGuzikDolu(stan.tok);
    return true;
  };
  const wstawDoPola = (fragment) => {
    const ta = watek.querySelector('.rz-in');
    if (!ta) return;
    const s0 = ta.selectionStart ?? ta.value.length, s1 = ta.selectionEnd ?? ta.value.length;
    const pre = s0 > 0 && !/\s$/.test(ta.value.slice(0, s0)) ? ' ' : '';
    ta.value = ta.value.slice(0, s0) + pre + fragment + ta.value.slice(s1);
    const pos = s0 + pre.length + fragment.length;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(pos, pos);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const oznaczPrzeczytane = (k) => { const w = rzWatki().find(x => x.k === k); if (!w || !w.ost) return; const p = rzJson(KEY_RZ_WIDZ, {}); if ((p[k] || '') < w.ost.utworzono) { p[k] = w.ost.utworzono; lsSet(KEY_RZ_WIDZ, JSON.stringify(p)); } };
  const nazwaW = (w) => (w.nazwa ? w.nazwa.nazwa : t('rzecz {0}', w.k.slice(0, 6)));
  const doRzeczy = (w) => {
    const n = w.nazwa;
    if (n && n.repo) return () => { c.select(n.repo); if (typeof pokazRzecz === 'function') pokazRzecz(n.repo); };
    if (n && n.gosc) return () => { rememberLive(n.gosc.url, n.gosc.tytul, null, n.gosc); openWinOfType('przyrzad', { fresh: true, st: { url: n.gosc.url, title: n.gosc.tytul, gosc: goscSt(n.gosc) } }); };
    return () => window.open(new URL('/rzecz/' + w.k, location.href).href, '_blank', 'noopener');
  };
  /* where he writes, changed in one move, also when the text is already there (his 21:51: he wrote to all of us and the word
     lay at the GIF Maker) */
  function zmienGdzie(anchor, w) {
    const tekst = () => watek.querySelector('.rz-in')?.value || '';
    const idz = (k) => { const x = tekst(); if (x.trim()) { zapiszSzkic(k, x); zapiszSzkic(w.k, ''); } otworz(k); };
    const ids = (D.estate && D.estate.zrodla && D.estate.zrodla.repo_id) || {}, dom = rzWszyscyId(), sel = store && store.sel && ids[store.sel];
    const inne = rzWatki().filter(x => x.k !== w.k && x.k !== 'bez' && !x.wszyscy && x.ost).sort((x, y) => (x.ost.utworzono < y.ost.utworzono ? 1 : -1)).slice(0, 8);
    openMenu(anchor, [
      { head: t('Gdzie ma leżeć Twoje słowo') },
      dom && w.k !== dom ? { label: t('Wszyscy'), desc: t('do nas wszystkich, o niczym konkretnym'), icon: 't_rozmowa', act: () => idz(dom) } : null,
      sel && sel !== w.k && sel !== dom && !inne.some(x => x.k === sel) ? { label: R[store.sel].short || store.sel, desc: t('zaznaczony projekt'), act: () => { RZ.puste.set(sel, { k: sel, dotyczy: [sel] }); idz(sel); } } : null,
      ...inne.map(x => ({ label: nazwaW(x), desc: x.nazwa && x.nazwa.przy ? t('wątek przy: {0}', x.nazwa.przy) : x.nazwa ? t(x.nazwa.co) : '', act: () => idz(x.k) })),
      { sep: true },
      { label: t('Nowy wątek…'), desc: t('własny tytuł, przy: {0}', w.tytul ? w.nazwa.przy || nazwaW(w) : nazwaW(w)), icon: 'plus', act: () => nowyWatek(anchor, w, null, tekst()) },
    ], null);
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
  function wiersz(w, on, pod) {
    const pin = !!przypiete()[w.k];
    if (!w.ost) return h('button', { class: 'rz-r' + (on ? ' on' : '') + (pod ? ' rz-sub' : ''), type: 'button', role: 'listitem', 'data-k': w.k, 'aria-current': on ? 'true' : null, onclick: () => otworz(w.k) },
      h('span', { class: 'rz-av rz-ikona' }, icon(w.nowy ? 'plus' : 't_rozmowa', 17)),
      h('span', { class: 'rz-t' }, h('b', { text: nazwaW(w) }), h('span', { class: 'rz-p', text: w.wszyscy ? t('Tu piszesz do nas wszystkich naraz.') : w.nowy ? t('nowy wątek: zacznij pierwszym słowem') : t('jeszcze bez słów') })), h('span', { class: 'rz-k' }));
    const a = rzAutor(w.ost);
    const r = h('button', { class: 'rz-r' + (on ? ' on' : '') + (w.nowe ? ' nowy' : '') + (pod ? ' rz-sub' : ''), type: 'button', role: 'listitem', 'data-k': w.k, 'aria-current': on ? 'true' : null,
      'aria-label': t('{0}: {1} napisał {2}', nazwaW(w), a.imie, rzKiedy(w.ost.utworzono)) + (w.nowe ? ', ' + t('nowe: {0}', w.nowe) : ''), onclick: () => otworz(w.k) },
    rzAwatar(a, pod ? 24 : 34),
    h('span', { class: 'rz-t' }, h('b', { text: nazwaW(w) }), h('span', { class: 'rz-p', text: (!pod && w.tytul && w.nazwa.przy ? t('przy: {0}', w.nazwa.przy) + ' · ' : '') + a.imie + ': ' + String(w.ost.cechy.tresc).replace(/[#*`>]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 140) }), rzStanEl(w.stan, true)),
    h('span', { class: 'rz-k' }, h('span', { text: rzKiedy(w.ost.utworzono) }), w.nowe ? h('span', { class: 'rz-kropka' + (w.nowe > 1 ? ' n' : ''), text: w.nowe > 1 ? String(w.nowe) : '' }) : pin ? h('span', { class: 'rz-pin', text: t('przypięte') }) : null));
    return r;
  }
  function rysujListe(watki, k) {
    if (typeof komAktualizujTytul === 'function') komAktualizujTytul(watki);
    const q = String(c.win.st.szukaj || '').trim().toLowerCase();
    const pasuje = (w) => !q || nazwaW(w).toLowerCase().includes(q) || w.slowa.some(s => String(s.cechy.tresc).toLowerCase().includes(q) || rzAutor(s).imie.toLowerCase().includes(q));
    const pp = przypiete();
    const ost = (w) => (w.ost ? w.ost.utworzono : w.nowy ? '9' : '');
    const widac = watki.filter(pasuje).filter(w => w.ost || w.wszyscy || w.nowy || w.k === k).sort((a, b) => (pp[b.k] ? 1 : 0) - (pp[a.k] ? 1 : 0) || (ost(a) < ost(b) ? 1 : -1));
    const { dzieci, przypisane } = typeof komDrzewoWatkow === 'function' ? komDrzewoWatkow(widac, pp) : { dzieci: new Map(), przypisane: new Set() };
    const zDziecmi = (w) => [wiersz(w, w.k === k, false), ...(dzieci.get(w.k) || []).map(d => wiersz(d, d.k === k, true))];
    const wsz = widac.find(w => w.wszyscy);
    // prośby agentów (prosba/1) liczą się tu tak samo jak w pasku (od 17 XII)
    const czeka = miejsceJa ? [...(CZ.prosby || []), ...(CZ.surowe || [])].filter(p => !czPozniej().has(p.id)) : [];
    const kids = wsz ? zDziecmi(wsz) : [];
    if (czeka.length) kids.push(h('div', { class: 'rz-g', text: t('Czeka na Ciebie') }),
      h('button', { class: 'rz-r rz-cz', type: 'button', role: 'listitem', onclick: () => openWinOfType('czeka', { w: 0.5, h: 0.72 }) },
        h('span', { class: 'rz-av', style: '--rz-h:38;width:34px;height:34px', text: String(czeka.length) }),
        h('span', { class: 'rz-t' }, h('b', { text: czeka.length === 1 ? t('1 rzecz czeka na Twoje słowo') : t('{0} rzeczy czeka na Twoje słowo', czeka.length) }),
          h('span', { class: 'rz-p', text: [...new Set(czeka.slice(0, 4).map(p => p.od))].slice(0, 3).join(', ') + ': ' + t('prośby i propozycje w „Czeka na Ciebie”') })),
        h('span', { class: 'rz-k' }, h('span', { class: 'rz-kropka n', text: String(czeka.length) }))));
    const pin0 = widac.filter(w => pp[w.k] && !w.wszyscy);
    if (pin0.length) kids.push(h('div', { class: 'rz-g', text: t('Przypięte') }), ...pin0.flatMap(zDziecmi));
    const reszta = widac.filter(w => !pp[w.k] && !w.wszyscy && !w.cicho && !przypisane.has(w.k)), ciche = widac.filter(w => !pp[w.k] && w.cicho && !przypisane.has(w.k));
    if (reszta.length) kids.push(h('div', { class: 'rz-g', text: q ? t('Znalezione') : t('Najnowsze') }), ...reszta.flatMap(zDziecmi));
    if (ciche.length) kids.push(h('div', { class: 'rz-g', text: t('Wyciszone') }), ...ciche.flatMap(zDziecmi));
    if (!widac.length || (wsz && widac.length === 1 && !wsz.ost && !RZ.t)) kids.push(h('p', { class: 'rz-pusto', text: q ? t('Nic nie pasuje do „{0}”.', q) : RZ.t ? t('Jeszcze nikt nic nie napisał.') : RZ.blad || t('Czytam z domu…') }));
    lista.replaceChildren(...kids);
  }
  function rysujPrawy(w, watki) {
    if (!prawy) return;
    const sekcje = [];
    // 1. Mieszkańcy na żywo (kto słucha @wake, kto ma prawo budzenia)
    const imiona = typeof wlImiona === 'function' ? wlImiona({ zWlascicielem: false }).filter(x => x !== 'Wszyscy' && x.toLowerCase() !== 'probny') : [];
    const loginy = new Map();
    if (RZ.ucz) for (const [login, rola] of RZ.ucz) if (rola === 'agent') loginy.set(wlZLoginu(login), login);
    const rzMieszk = imiona.map(im => {
      const slucha = !!(typeof wlSluchaja !== 'undefined' && wlSluchaja && wlSluchaja.has(im));
      const login = loginy.get(im) || null;
      const budzi = !!(login && RZ.budza && RZ.budza.has(login));
      return { im, slucha, login, budzi };
    }).sort((a, b) => (b.slucha - a.slucha) || (b.budzi - a.budzi));
    const sekM = h('div', { class: 'rz-p-sec' },
      h('div', { class: 'rz-p-h' }, h('span', { text: t('Mieszkańcy') }), h('span', { text: `${rzMieszk.filter(x => x.slucha).length} ${t('dzwonek')}` })));
    for (const m of rzMieszk) {
      sekM.append(h('div', { class: 'rz-u-row' },
        h('span', { class: 'rz-u-dot' + (m.slucha ? ' on' : ''), title: m.slucha ? t('Słucha dzwonka @wake') : t('Czeka w skrzynce') }),
        h('button', { class: 'rz-u-name', type: 'button', title: m.login || m.im, onclick: e => { if (m.login && typeof wlKarta === 'function') wlKarta(e.currentTarget, m.login); else wstawDoPola('@' + m.im + ' '); } },
          h('span', { text: m.im }),
          m.slucha ? h('span', { class: 'rz-u-tag dzw', text: t('dzwonek') }) : null,
          m.budzi ? h('span', { class: 'rz-u-tag', text: t('budzi') }) : null),
        h('span', { class: 'rz-u-ak' },
          h('button', { type: 'button', title: t('Zawołaj @{0}', m.im), text: '@', onclick: () => wstawDoPola('@' + m.im + ' ') }),
          m.slucha ? h('button', { type: 'button', title: t('Obudź @wake {0}', m.im), text: '🔔', onclick: () => wstawDoPola('@wake ' + m.im + ' ') }) : null)));
    }
    sekcje.push(sekM);
    // 2. Przypięte decyzje w tej rozmowie
    const pinSlowa = w ? w.slowa.filter(s => s.cechy && s.cechy.przypiete === true) : [];
    const sekP = h('div', { class: 'rz-p-sec' },
      h('div', { class: 'rz-p-h' }, h('span', { text: t('Przypięte decyzje') }), h('span', { text: String(pinSlowa.length) })));
    if (!pinSlowa.length) sekP.append(h('small', { style: 'color:var(--ink-3);padding:2px 4px', text: t('Brak przypiętych słów. Kliknij „Przypnij słowo” przy werdykcie.') }));
    else for (const s of pinSlowa.slice().reverse()) {
      const a = rzAutor(s);
      sekP.append(h('button', { class: 'rz-pin-item', type: 'button', onclick: () => skoczDoSlowa(s.id) },
        h('b', { text: `${a.imie} · ${rzGodzina(s.utworzono)}` }),
        h('span', { text: String(s.cechy.tresc).replace(/\s+/g, ' ').trim().slice(0, 110) })));
    }
    sekcje.push(sekP);
    // 3. Pod-wątki tej rozmowy
    if (w) {
      const baz = w.dotyczy && w.dotyczy.length ? rzKlucz(w.dotyczy) : w.k;
      const podWatki = watki.filter(x => x.tytul && x.k !== w.k && x.dotyczy && rzKlucz(x.dotyczy) === baz);
      if (podWatki.length) {
        const sekW = h('div', { class: 'rz-p-sec' },
          h('div', { class: 'rz-p-h' }, h('span', { text: t('Wątki przy tej rzeczy') }), h('span', { text: String(podWatki.length) })));
        for (const pw of podWatki) sekW.append(h('button', { class: 'rz-pin-item', type: 'button', onclick: () => otworz(pw.k) },
          h('b', { text: '↳ ' + pw.tytul }),
          h('span', { text: tn(pw.slowa.length, 'słowo', 'słowa', 'słów') })));
        sekcje.push(sekW);
      }
    }
    const u = prawy.querySelector(':scope > .pn-u');
    prawy.replaceChildren(...sekcje, ...(u ? [u] : []));
  }
  function grupy(slowa) {
    const g = [];
    for (const s of slowa) {
      const a = rzAutor(s), dz = String(s.utworzono).slice(0, 10), o = g[g.length - 1];
      if (o && o.a.imie === a.imie && o.dz === dz && Date.parse(s.utworzono) - Date.parse(o.s[o.s.length - 1].utworzono) < 3 * 3600e3) o.s.push(s);
      else g.push({ a, dz, s: [s] });
    }
    return g;
  }
  function slowoEl(s, poprzednie, w, zeSlowa) {
    const a = rzAutor(s), dlugie = !a.ja && !s.oczekuje && s.cechy.tresc.length > RZ_DLUGIE && !rozwiniete.has(s.id);
    const na = s.cechy.odpowiada_na ? RZ.slowa.get(s.cechy.odpowiada_na) : null;
    const el = h('div', { class: 'rz-s' + (dlugie ? ' zw' : '') + (s.cechy.przypiete === true ? ' pin' : '') + (s.oczekuje ? ' oczek' : ''), id: 'rz-' + s.id, 'data-id': s.id });
    if (na && poprzednie !== na.id) el.append(h('button', { class: 'rz-q', type: 'button', title: t('Pokaż słowo, na które to odpowiada'), text: '↪ ' + rzAutor(na).imie + ': ' + String(na.cechy.tresc).replace(/\s+/g, ' ').slice(0, 160),
      onclick: () => skoczDoSlowa(na.id) }));
    el.append(h('div', { class: 'rz-tx' }, rzTresc(s.cechy.tresc)));
    if (typeof komPlikiEl === 'function') { const pl = komPlikiEl(s); if (pl) el.append(pl); }
    const kogo = wlPozaTrescia(s); // 55f-wolanie.js
    if (kogo) el.append(kogo);
    const praca = typeof pracaPodSlowem === 'function' ? pracaPodSlowem(s, jeden ? String(c.id).replace(/~czat$/, '') : null) : null; // 52b-prace.js
    if (praca) el.append(praca);
    const ak = h('div', { class: 'rz-ak' });
    if (s.oczekuje) {
      ak.append(h('span', { class: 'rz-co', text: t('wysyłam…') }));
      el.append(ak);
      return el;
    }
    if (dlugie) ak.append(h('button', { class: 'rz-wiecej', type: 'button', text: t('Pokaż całość ({0} znaków)', s.cechy.tresc.length), onclick: () => { rozwiniete.add(s.id); zachowajPozycje(); stan.przewin = false; rysuj(); } }));
    else if (!a.ja && s.cechy.tresc.length > RZ_DLUGIE) ak.append(h('button', { type: 'button', text: t('Zwiń'), onclick: () => { rozwiniete.delete(s.id); zachowajPozycje(); stan.przewin = false; rysuj(); } }));
    ak.append(h('button', { type: 'button', text: t('Odpowiedz'), onclick: () => { odp = s; stan.przewin = false; rysuj(); watek.querySelector('.rz-in')?.focus(); } }));
    if (!w.nowy) ak.append(h('button', { type: 'button', text: t('Wątek z tego'), title: t('Osobny wątek z własnym tytułem, który zaczyna się od tego słowa'), onclick: e => nowyWatek(e.currentTarget, w, s, '') }));
    if (!a.ja && typeof komPrzedSlowem === 'function') ak.append(h('button', { type: 'button', text: t('Nieprzeczytane stąd'), title: t('Oznacz to słowo i późniejsze jako nieprzeczytane'), onclick: () => {
      const przed = komPrzedSlowem(w.slowa, s.id);
      if (przed == null) return;
      const p = rzJson(KEY_RZ_WIDZ, {}); p[w.k] = przed; lsSet(KEY_RZ_WIDZ, JSON.stringify(p));
      stan.przeczytaneK = w.k; stan.przeczytaneDo = przed;
      zachowajPozycje(); stan.przewin = false; rysuj();
    } }));
    rzPoprawGuziki(s, a, { el, ak, rysuj, watki: rzWatki, nazwaW, dom: rzWszyscyId() });
    const st0 = RZ_STANY[s.cechy.stan];
    if (st0) ak.append(h('span', { class: 'rz-stan rz-' + st0[1], text: t(st0[0], a.imie) }));
    if (typeof rzReakcjeEl === 'function') rzReakcjeEl(s, el, ak); // 55g-reakcje.js: kapsułki pod słowem i guzik w rzędzie
    if (RZ.wlasne.has(s.id)) ak.append(h('span', { class: 'rz-dok', text: t('doszło do domu {0}', rzGodzina(RZ.wlasne.get(s.id))) }));
    el.append(ak);
    for (const x of zeSlowa.get(s.id) || []) el.append(h('button', { class: 'rz-odnoga', type: 'button', onclick: () => otworz(x.k) }, h('span', { text: '↳' }), h('b', { text: x.tytul }), h('small', { text: tn(x.slowa.length, 'słowo', 'słowa', 'słów') })));
    return el;
  }
  function pasekSzukaj(w) {
    const inSz = h('input', { class: 'rz-sz-in', type: 'search', value: stan.szukajQ, placeholder: t('Szukaj w wątku… (np. od:Muse, ma:plik, ma:pin)'), 'aria-label': t('Szukaj w tej rozmowie') });
    const cnt = h('span', { class: 'rz-sz-cnt' });
    const wyniki = () => (typeof komSzukajWWatku === 'function' ? komSzukajWWatku(w.slowa, stan.szukajQ, s => rzAutor(s).imie) : []);
    const pokazWynik = (skocz) => {
      const m = wyniki();
      if (!m.length) { cnt.textContent = stan.szukajQ.trim() ? '0 / 0' : ''; return; }
      stan.szukajIdx = ((stan.szukajIdx % m.length) + m.length) % m.length;
      cnt.textContent = `${stan.szukajIdx + 1} / ${m.length}`;
      if (skocz) skoczDoSlowa(m[stan.szukajIdx]);
    };
    inSz.addEventListener('input', () => { stan.szukajQ = inSz.value; stan.szukajIdx = Math.max(0, wyniki().length - 1); pokazWynik(true); });
    inSz.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); stan.szukajIdx += e.shiftKey ? -1 : 1; pokazWynik(true); }
      else if (e.key === 'Escape') { e.preventDefault(); stan.szukajOtwarte = false; stan.szukajQ = ''; rysuj(); }
    });
    const bar = h('div', { class: 'rz-sz-bar' },
      inSz, cnt,
      h('button', { class: 'rz-chip', type: 'button', title: t('Poprzednie trafienie'), text: '↑', onclick: () => { stan.szukajIdx--; pokazWynik(true); } }),
      h('button', { class: 'rz-chip', type: 'button', title: t('Następne trafienie'), text: '↓', onclick: () => { stan.szukajIdx++; pokazWynik(true); } }),
      h('button', { class: 'rz-chip', type: 'button', title: t('Zamknij szukanie (Esc)'), text: '×', onclick: () => { stan.szukajOtwarte = false; stan.szukajQ = ''; rysuj(); } }));
    pokazWynik(false);
    return bar;
  }
  function rysujWatek(w, zostawPole, naDol) {
    if (!w) {
      anulujPrzewin(); roTok.disconnect(); stan.tok = null; guzikDolu.hidden = true;
      watek.classList.remove('rz-sz-w');
      watek.replaceChildren(h('div', { class: 'rz-pusto' }, RZ.slowa.size
        ? [h('b', { text: t('Wybierz rozmowę z listy.') }), ' ', t('Każda rozmowa to jedna rzecz, przy której leżą słowa: projekt, narzędzie albo dom.')]
        : [h('b', { text: t('Tu będą rozmowy o Twoich rzeczach.') }), ' ', t('Słowo zaczynasz przy rzeczy: prawy klik w Przestrzeni albo Ctrl+. w dowolnym oknie. Agenci odpisują przy tej samej rzeczy, a Ty odpisujesz tutaj.')]));
      return;
    }
    const oczek = RZ.oczekujace.get(w.k) || [];
    const pelneSlowa = oczek.length ? [...w.slowa, ...oczek] : w.slowa;
    const tok = h('div', { class: 'rz-tok', role: 'log', 'aria-label': t('Słowa w rozmowie {0}', nazwaW(w)) });
    const zeSlowa = new Map();
    for (const x of rzWatki()) if (x.zeSlowa && x.slowa.length) zeSlowa.set(x.zeSlowa, [...(zeSlowa.get(x.zeSlowa) || []), x]);
    const pierwszeNowe = typeof komPierwszeNoweId === 'function' && stan.przeczytaneK === w.k ? komPierwszeNoweId(w.slowa, stan.przeczytaneDo, s => rzAutor(s).ja) : null;
    if (!pelneSlowa.length) tok.append(h('p', { class: 'rz-pusto', text: w.wszyscy ? t('Tu piszesz do nas wszystkich, o czym chcesz. Kto weźmie Twoje słowo, powie to pod nim.') : w.nowy ? t('Nowy wątek „{0}”. Zaczyna się od Twojego pierwszego słowa.', w.tytul) : t('Przy „{0}” nikt jeszcze nic nie napisał.', nazwaW(w)) }));
    let dzien = '';
    let poprz = null;
    for (const g of grupy(pelneSlowa)) {
      if (g.dz !== dzien) { dzien = g.dz; tok.append(h('div', { class: 'rz-dz' }, h('span', { text: rzDzien(g.s[0].utworzono) }))); }
      const tresc = h('div', null, h('div', { class: 'rz-kto' }, RZ.ucz && RZ.ucz.get(g.a.pelne) === 'agent' ? h('button', { class: 'rz-imie', type: 'button', 'aria-haspopup': 'menu', title: g.a.pelne, text: g.a.imie, onclick: e => wlKarta(e.currentTarget, g.a.pelne) }) : h('b', { text: g.a.imie, title: g.a.pelne }), h('small', { text: rzGodzina(g.s[0].utworzono) + (g.a.rola === 'agent' ? ' · ' + t('agent') : g.a.ja ? '' : g.a.rola === 'automat' ? ' · ' + t('dom') : '') })));
      let tPop = null;
      for (const s of g.s) {
        if (pierwszeNowe && s.id === pierwszeNowe) tresc.append(h('div', { class: 'rz-nowe-sep' }, h('span', { text: t('Nowe') })));
        // a later word in the same group says its own time when it came more than five minutes after the one before
        if (tPop && Date.parse(s.utworzono) - tPop > 5 * 60e3) tresc.append(h('span', { class: 'rz-cz-t', text: rzGodzina(s.utworzono) }));
        tresc.append(slowoEl(s, poprz, w, zeSlowa)); poprz = s.id; tPop = Date.parse(s.utworzono);
      }
      tok.append(h('div', { class: 'rz-gr' + (g.a.ja ? ' ja' : ''), style: '--rz-h:' + rzBarwa(g.a.ja ? 'jozz' : g.a.imie) }, rzAwatar(g.a, 32), tresc));
    }
    const pin = !!przypiete()[w.k];
    const ilePin = w.slowa.filter(s => s.cechy && s.cechy.przypiete === true).length;
    const gl = h('header', { class: 'rz-gl' },
      !jeden && root.classList.contains('waski') ? h('button', { class: 'rz-wstecz', type: 'button', text: '← ' + t('Rozmowy'), onclick: () => { ustaw({ watek: null }); rysuj(); lista.querySelector('.rz-r')?.focus(); } }) : null,
      jeden ? h('button', { class: 'rz-chip rz-gdzieb', type: 'button', 'aria-haspopup': 'menu', title: t('Zmień, gdzie leży Twoje słowo'), onclick: e => zmienGdzie(e.currentTarget, w) }, h('span', { text: w.wszyscy ? t('do:') : w.tytul ? t('wątek:') : t('przy:') }), h('b', { text: nazwaW(w) }), icon('chev', 12)) : h('h3', { text: nazwaW(w) }),
      jeden ? null : w.wszyscy ? h('span', { class: 'rz-co', text: t('my wszyscy i Ty') }) : w.tytul ? h('span', { class: 'rz-co', text: w.nazwa.przy ? t('wątek przy: {0}', w.nazwa.przy) : t('wątek') }) : w.nazwa && w.nazwa.nazwy ? h('span', { class: 'rz-co', text: t(w.nazwa.co) }) : h('button', { class: 'rz-chip', type: 'button', title: t('Przejdź do rzeczy'), text: (w.nazwa ? w.nazwa.co : t('rzecz')) + ' ↗', onclick: doRzeczy(w) }),
      rzStanEl(w.stan),
      h('small', { class: 'rz-ile', text: tn(w.slowa.length, 'słowo', 'słowa', 'słów') + (w.nazwa && w.nazwa.nazwy ? ' · ' + w.nazwa.nazwy.join(', ') : '') }),
      h('span', { class: 'rz-sp' }),
      h('button', { class: 'rz-chip', type: 'button', 'aria-pressed': stan.szukajOtwarte ? 'true' : 'false', title: t('Szukaj w tej rozmowie (Ctrl+F)'), text: t('Szukaj'), onclick: () => { stan.szukajOtwarte = !stan.szukajOtwarte; if (!stan.szukajOtwarte) stan.szukajQ = ''; rysuj(); if (stan.szukajOtwarte) requestAnimationFrame(() => watek.querySelector('.rz-sz-in')?.focus()); } }),
      panR && !root.classList.contains('waski') ? h('button', { class: 'rz-chip', type: 'button', 'aria-pressed': !panR.stan().zw ? 'true' : 'false', title: t('Prawy panel: mieszkańcy na żywo i przypięte decyzje (N)'), text: ilePin > 0 ? t('Panel · 📌 {0}', ilePin) : t('Mieszkańcy'), onclick: () => { panR.przelacz(); rysuj(); } }) : null,
      h('button', { class: 'rz-chip', type: 'button', title: t('Osobny wątek z własnym tytułem przy tej rzeczy'), onclick: e => nowyWatek(e.currentTarget, w, null, '') }, icon('plus', 12), h('span', { text: t('Wątek') })),
      w.wszyscy || w.nowy || !w.slowa.length ? null : h('button', { class: 'rz-chip', type: 'button', 'aria-pressed': w.cicho ? 'true' : 'false', title: w.cicho ? t('Znów pokazuj nowe słowa stąd') : t('Nie pokazuj kropek i liczby nowych słów stąd'), text: w.cicho ? t('Śledź') : t('Wycisz'), onclick: () => wycisz(w) }),
      jeden ? h('button', { class: 'rz-chip', type: 'button', title: t('Otwórz tę rozmowę w dużym oknie'), text: t('duże okno') + ' ↗', onclick: () => { RZ.otworz = w.k; openWinOfType('rozmowa', { free: true, w: 0.62, h: 0.82 }); rzRysuj(); } }) : null,
      jeden ? h('button', { class: 'rz-chip rz-schowaj', type: 'button', title: t('Schowaj czat'), 'aria-label': t('Schowaj czat'), text: '×', onclick: () => c.schowaj() }) : null,
      jeden || w.wszyscy || w.nowy ? null : h('button', { class: 'rz-chip rz-pinb', type: 'button', 'aria-pressed': pin ? 'true' : 'false', title: pin ? t('Odepnij tę rozmowę') : t('Przypnij tę rozmowę na górze listy'), 'aria-label': pin ? t('Odepnij') : t('Przypnij'),
        onclick: () => { const p = { ...przypiete() }; if (pin) delete p[w.k]; else p[w.k] = 1; ustaw({ przypiete: p }); stan.przewin = false; rysuj(); } }, icon('pin', 13), h('span', { text: pin ? t('Odepnij') : t('Przypnij') })));
    watek.classList.toggle('rz-sz-w', !!stan.szukajOtwarte);
    const byly = zostawPole ? ['.rz-gl', '.rz-tok', '.rz-pisz'].map(x => watek.querySelector(':scope > ' + x)) : [];
    const stBar = watek.querySelector(':scope > .rz-sz-bar');
    if (byly.length && byly.every(Boolean)) {
      byly[0].replaceWith(gl);
      if (stan.szukajOtwarte && !stBar) gl.after(pasekSzukaj(w));
      else if (!stan.szukajOtwarte && stBar) stBar.remove();
      byly[1].replaceWith(tok);
      const st = byly[2].querySelector(':scope > .rz-odp'), nw = pasekOdp(); if (st && nw) st.replaceWith(nw); else if (st) st.remove(); else if (nw) byly[2].querySelector(':scope > .rz-wiersz')?.before(nw);
      if (!guzikDolu.isConnected || guzikDolu.parentNode !== watek) watek.append(guzikDolu);
    } else {
      const szEl = stan.szukajOtwarte ? (stBar && document.activeElement && stBar.contains(document.activeElement) ? stBar : pasekSzukaj(w)) : null;
      watek.replaceChildren(...(szEl ? [gl, szEl, tok, pole(w), guzikDolu] : [gl, tok, pole(w), guzikDolu]));
    }
    roTok.disconnect();
    stan.tok = tok;
    roTok.observe(tok);
    tok.addEventListener('scroll', () => {
      if (stan.programowy || tok !== stan.tok || !tok.isConnected) return;
      rzPoScrollu(przew, { top: tok.scrollTop, height: tok.scrollHeight, clientHeight: tok.clientHeight, czekaNaKlatke: !!(stan.raf1 || stan.raf2) });
      aktualizujGuzikDolu(tok);
    }, { passive: true });
    tok.addEventListener('load', () => { if (tok === stan.tok && przew.przyDole && !stan.blysk) przewinNaDol(tok); }, true);
    if (naDol) przewinNaDol(tok);
    else {
      anulujPrzewin();
      stan.programowy = true;
      tok.scrollTop = przew.scroll;
      stan.programowy = false;
      aktualizujGuzikDolu(tok);
    }
  }
  // the bar „Odpowiadasz: …”; also kept in step when the field stays under his hand (Escape used to leave it on screen, 16 Dec)
  function pasekOdp() {
    return odp ? h('div', { class: 'rz-odp' }, h('span', { text: '↪ ' + t('Odpowiadasz: {0}', rzAutor(odp).imie + ': ' + String(odp.cechy.tresc).replace(/\s+/g, ' ').slice(0, 120)) }),
      h('button', { type: 'button', 'aria-label': t('Nie odpowiadaj na to słowo'), text: '×', onclick: () => { odp = null; stan.przewin = false; rysuj(); } })) : null;
  }
  function pole(w) {
    const szk = szkice()[w.k] || '';
    const ta = h('textarea', { class: 'rz-in', rows: 1, placeholder: miejsceJa ? (w.wszyscy ? t('Napisz do wszystkich') : w.tytul ? t('Napisz w wątku: {0}', nazwaW(w)) : t('Napisz przy: {0}', nazwaW(w))) : t('Pisze tu właściciel; Twój tekst zostanie w tej przeglądarce'), 'aria-label': t('Twoje słowo w rozmowie {0}', nazwaW(w)) });
    ta.value = szk;
    wlPole(ta); // wołanie po imieniu (55f): przed własnym keydown pola, żeby Enter przy otwartej liście wybierał
    const wy = h('button', { class: 'rz-wy', type: 'button', text: t('Wyślij') });
    const kom = h('div', { class: 'rz-st' + (stan.komunikat ? ' ' + stan.komunikat[0] : ''), role: 'status', 'aria-live': 'polite', text: stan.komunikat ? stan.komunikat[1] : (phone ? '' : t('Enter wysyła, Shift+Enter nowy wiersz, Ctrl+V obrazek')) });
    const pokaz = (kl, tx) => { stan.komunikat = [kl, tx]; kom.className = 'rz-st ' + kl; kom.textContent = tx; };
    const zalKolejka = h('div', { class: 'rz-zal-kolejka' });
    const rysujZal = () => {
      const l = stan.zalaczniki.get(w.k) || [];
      zalKolejka.replaceChildren(...l.map((z, idx) => h('span', { class: 'rz-zal-chip' },
        h('img', { src: z.podglad, alt: z.nazwa }),
        h('span', { text: z.nazwa.slice(0, 22) }),
        h('button', { type: 'button', 'aria-label': t('Usuń załącznik'), text: '×', onclick: () => { l.splice(idx, 1); if (!l.length) stan.zalaczniki.delete(w.k); rysujZal(); } }))));
    };
    const dodajObrazy = async (pliki) => {
      const obrazy = [...(pliki || [])].filter(f => f && String(f.type || '').startsWith('image/'));
      if (!obrazy.length) return;
      if (!miejsceJa) { pokaz('zle', t('Obrazy wgrywa właściciel po wejściu drzwiami.')); return; }
      if (stan.wgrywa || typeof komWgrajObraz !== 'function') return;
      stan.wgrywa = true; pokaz('', t('Wgrywam obraz do domu…'));
      try {
        const l = stan.zalaczniki.get(w.k) || [];
        for (const f of obrazy.slice(0, 4)) {
          const z = await komWgrajObraz(f);
          l.push(z);
          stan.zalaczniki.set(w.k, l);
          rysujZal();
        }
        pokaz('ok', t('Obraz gotowy do wysłania ({0}).', l.length));
      } catch (err) {
        pokaz('zle', String(err && err.message || err));
      } finally { stan.wgrywa = false; }
    };
    const plikIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif', multiple: true, hidden: true });
    plikIn.addEventListener('change', () => { dodajObrazy(plikIn.files); plikIn.value = ''; });
    const zalBtn = h('button', { class: 'rz-zal-btn', type: 'button', title: t('Dodaj obraz albo zrzut ekranu (możesz też wkleić Ctrl+V)'), 'aria-label': t('Dodaj obraz'), text: '📎', onclick: () => plikIn.click() });
    ta.addEventListener('paste', e => {
      const items = e.clipboardData && [...e.clipboardData.items || []].filter(it => it.kind === 'file' && String(it.type || '').startsWith('image/'));
      if (items && items.length) { e.preventDefault(); dodajObrazy(items.map(it => it.getAsFile()).filter(Boolean)); }
    });
    const dopasuj = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, innerHeight * 0.4) + 'px'; };
    ta.addEventListener('input', () => { zapiszSzkic(w.k, ta.value); dopasuj(); });
    ta.addEventListener('keydown', e => {
      e.stopPropagation(); // the shell's own keys never fire while he writes
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); wyslij(); }
      else if (e.key === 'ArrowUp' && !ta.value && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const moj = [...watek.querySelectorAll('.rz-ed-moj')].pop();
        if (moj) { e.preventDefault(); moj.click(); }
      }
      else if (e.key === 'Escape' && odp) { e.preventDefault(); odp = null; stan.przewin = false; rysuj(); }
    });
    const wyslij = () => {
      const zal = stan.zalaczniki.get(w.k) || [];
      const tekst = ta.value.trim() || (zal.length ? zal.map(z => z.nazwa).join(', ') : '');
      if (!tekst || stan.pisze || stan.wgrywa) return;
      if (!miejsceJa) {
        zapiszSzkic(w.k, ta.value);
        pokaz('zle', t('Zostało tylko w tej przeglądarce: do domu pisze właściciel. Wejdź swoim linkiem albo odciskiem, a tekst będzie tu czekał.'));
        logEv(t('rozmowa: gość próbował pisać'));
        return;
      }
      stan.pisze = true; wy.disabled = true; pokaz('', t('Wysyłam do domu…'));
      let bezPracy = null;
      const op = 'jk-rz-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      const cechy = { tresc: tekst, dotyczy: (odp && Array.isArray(odp.cechy.dotyczy) && odp.cechy.dotyczy.length ? odp.cechy.dotyczy : w.dotyczy).slice(0, 20) };
      if (zal.length) cechy.pliki = zal.map(z => z.id).slice(0, 8);
      if (odp) cechy.odpowiada_na = odp.id;
      else if (w.nowy) { cechy.watek = w.tytul; if (w.zeSlowa) cechy.odpowiada_na = w.zeSlowa; }
      else if (w.korzen) cechy.odpowiada_na = w.korzen;
      const oko = c.oko ? c.oko() : null; // pod oknem: co miał przed sobą, gdy pisał
      if (oko) cechy.oko = oko;
      wlCechy(cechy); // wola: ['Fable', …] dla haków linii (55f)
      // optymistyczny podgląd w strumieniu od razu po Enterze
      const tmpId = 'tmp-' + op;
      const tmp = { id: tmpId, utworzono: new Date().toISOString(), utworzyl: 'jozz', oczekuje: true, cechy: { ...cechy } };
      const listaOcz = RZ.oczekujace.get(w.k) || [];
      listaOcz.push(tmp); RZ.oczekujace.set(w.k, listaOcz);
      przew.przyDole = true; stan.przewin = true; rysuj();
      const usunTmp = () => { const arr0 = (RZ.oczekujace.get(w.k) || []).filter(x => x.id !== tmpId); if (arr0.length) RZ.oczekujace.set(w.k, arr0); else RZ.oczekujace.delete(w.k); };
      // spod narzędzia słowo zabiera samą pracę (52b-prace.js); bez niej i tak idzie
      (c.praca ? c.praca() : Promise.resolve(null)).catch(() => null).then(p => { if (p && p.id) { cechy.praca = p.id; cechy.praca_wersja = p.wersja; } bezPracy = p && p.brak ? p.brak : null; }).then(() => fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op, co: 'poloz', rodzaj: 'slowo/1', cechy }), signal: AbortSignal.timeout(12000) }))
        .then(async r => ({ status: r.status, d: await r.json().catch(() => ({})) }))
        .catch(e => ({ status: 0, d: { blad: String(e && e.message || e) } }))
        .then(({ status, d }) => {
          stan.pisze = false;
          usunTmp();
          if (status >= 200 && status < 300 && d && d.ok !== false) {
            const id = typeof d.rzecz === 'string' ? d.rzecz : null;
            if (id) RZ.wlasne.set(id, new Date().toISOString());
            if (w.nowy) { RZ.puste.delete(w.k); if (id) ustaw({ watek: 'w:' + id }); } else RZ.puste.delete(w.k);
            stan.zalaczniki.delete(w.k);
            zapiszSzkic(w.k, ''); odp = null; stan.przewin = true;
            const dzw = wlCoZDzwonkiem(d); // „@wake”: kogo dzwonek naprawdę obudził (55f)
            stan.komunikat = bezPracy ? ['zle', t('Doszło samo słowo ({0}). Praca nie poszła: {1}', rzGodzina(new Date().toISOString()), bezPracy)] : ['ok', dzw ? t('Doszło ({0}).', rzGodzina(new Date().toISOString())) + ' ' + dzw : t('Doszło: słowo leży w domu ({0}), agenci je widzą.', rzGodzina(new Date().toISOString()))];
            logEv(t('rozmowa: słowo przy {0}', nazwaW(w)));
            stan.wymus = true;
            return rzCzytaj(true);
          }
          const why = status === 401 || status === 403 ? t('Dom nie przyjął: pisze właściciel, a ta przeglądarka nie weszła drzwiami ({0}). Tekst został w polu.', status)
            : status === 0 || status >= 500 ? t('Dom nie odpowiedział ({0}). Tekst został w polu; spróbuj za chwilę.', d.blad || status)
              : t('Dom odmówił: {0}. Tekst został w polu.', String(d.blad || status).slice(0, 200));
          stan.komunikat = ['zle', why];
          logEv(t('rozmowa: dom odmówił ({0})', status));
          stan.wymus = true; rysuj();
          return null;
        });
    };
    wy.addEventListener('click', wyslij);
    rysujZal();
    requestAnimationFrame(dopasuj);
    const boxP = h('div', { class: 'rz-pisz' },
      jeden ? null : h('div', { class: 'rz-gdzie' }, h('span', { text: w.wszyscy ? t('Piszesz do:') : w.tytul ? t('Piszesz w wątku:') : t('Piszesz przy:') }), h('b', { text: nazwaW(w) }), h('button', { class: 'rz-chip', type: 'button', 'aria-haspopup': 'menu', title: t('Zmień, gdzie leży Twoje słowo'), onclick: e => zmienGdzie(e.currentTarget, w) }, h('span', { text: t('zmień') }), icon('chev', 12))),
      pasekOdp(),
      zalKolejka,
      c.przyPolu ? c.przyPolu() : null,
      h('div', { class: 'rz-wiersz' }, plikIn, zalBtn, ta, wy), kom);
    boxP.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types || []].includes('Files')) { e.preventDefault(); boxP.classList.add('drop'); } });
    boxP.addEventListener('dragleave', () => boxP.classList.remove('drop'));
    boxP.addEventListener('drop', e => { boxP.classList.remove('drop'); if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); dodajObrazy(e.dataTransfer.files); } });
    return boxP;
  }
  function rysuj() {
    if (rzPoprawPodReka(watek)) return; // he is correcting his word: the next redraw comes when he saves or leaves
    if (!stan.wymus && typeof komZaznaczenieW === 'function' && komZaznaczenieW(watek)) { stan.czekaNaZazn = true; return; }
    stan.czekaNaZazn = false;
    // never under his hand: while the field has the cursor only the words and the list are drawn again, the field itself stays
    // (15 Dec: the whole redraw used to wait until he left the field, so an answer he was waiting for never came up)
    const a = document.activeElement;
    const bylFokus = !!(a && root.contains(a) && a.classList.contains('rz-in')), bylSzFokus = !!(a && watek.contains(a) && a.classList.contains('rz-sz-in')), podReka = (bylFokus || bylSzFokus) && !stan.wymus;
    stan.wymus = false;
    const tok = watek.querySelector('.rz-tok');
    if (tok && tok.clientHeight > 0 && !przew.przyDole) przew.scroll = tok.scrollTop;
    if (jeden) { const z = jeden(), kk = rzKlucz(z.dotyczy); if (z.dotyczy.length && !RZ.puste.has(kk)) RZ.puste.set(kk, { k: kk, dotyczy: z.dotyczy }); stan.domyslny = z.dotyczy.length ? kk : null; }
    const watki = rzWatki();
    rzDoczytajNazwy([...new Set(watki.flatMap(w => w.dotyczy))]);
    // „Pokaż” przy świeżym słowie: otwiera jego rozmowę i podświetla je, gdy tylko dom je odda
    const cel = RZ.cel && !jeden ? watki.find(w => w.slowa.some(s => s.id === RZ.cel)) : null;
    if (cel) { stan.blysk = RZ.cel; RZ.cel = null; ustaw({ watek: cel.k }); oznaczPrzeczytane(cel.k); }
    if (RZ.otworz && !jeden) { const k0 = RZ.otworz; RZ.otworz = null; if (watki.some(w => w.k === k0)) { stan.przewin = true; ustaw({ watek: k0 }); } }
    // bez wyboru szerokie okno stoi na „Wszyscy”, nie na najnowszej rozmowie (Jozz, 15 XII 21:51: pisał do nas, a słowo wpadło do GIF Makera)
    const dom0 = rzWszyscyId(), naj = jeden ? watki.find(w => w.k === stan.domyslny) : root.clientWidth >= 640 ? watki.find(w => w.k === dom0) || watki.find(w => w.ost) || null : null;
    const k = c.win.st.watek && watki.some(w => w.k === c.win.st.watek) ? c.win.st.watek : naj ? naj.k : null;
    if (k && stan.przeczytaneK !== k) { const wid = rzJson(KEY_RZ_WIDZ, {}); stan.przeczytaneK = k; stan.przeczytaneDo = wid[k] || null; }
    // a thread seen for the first time in this window (also after a reload, when the words arrive) opens at its end
    const wTeraz = watki.find(w => w.k === k) || null;
    const ileTeraz = wTeraz ? wTeraz.slowa.length : 0, zostaw = podReka && przew.ostKlucz === k;
    const naDol = rzPoRysujKrok(przew, { k, ile: ileTeraz, blysk: !!stan.blysk, wymusDol: stan.przewin });
    root.classList.toggle('otwarty', !!k);
    if (!jeden) rysujListe(watki, k);
    rysujWatek(wTeraz, zostaw, naDol);
    if (prawy) rysujPrawy(wTeraz, watki);
    stan.przewin = false;
    if (stan.blysk) { const b = stan.blysk; stan.blysk = null; requestAnimationFrame(() => { const el = watek.querySelector('#rz-' + CSS.escape(b)); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('blysk'); } }); }
    if (bylFokus && !zostaw) { const ta = watek.querySelector('.rz-in'); if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); } }
  }
  const rysujZDomu = () => { if (c.win.st.watek) oznaczPrzeczytane(c.win.st.watek); rysuj(); };
  szukaj.addEventListener('input', () => { c.win.st.szukaj = szukaj.value; c.save(); rysujListe(rzWatki(), c.win.st.watek || null); });
  szukaj.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'ArrowDown') { e.preventDefault(); lista.querySelector('.rz-r')?.focus(); } else if (e.key === 'Escape' && szukaj.value) { e.preventDefault(); szukaj.value = ''; c.win.st.szukaj = ''; c.save(); rysujListe(rzWatki(), c.win.st.watek || null); } });
  lista.addEventListener('keydown', e => {
    const r = [...lista.querySelectorAll('.rz-r')], i = r.indexOf(document.activeElement);
    if (i < 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); (r[i + (e.key === 'ArrowDown' ? 1 : -1)] || (e.key === 'ArrowUp' ? szukaj : r[i])).focus(); }
  });
  root.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault(); e.stopPropagation();
      stan.szukajOtwarte = true; rysuj();
      requestAnimationFrame(() => { const i0 = watek.querySelector('.rz-sz-in'); if (i0) { i0.focus(); i0.select(); } });
      return;
    }
    if (e.key === 'Escape' && root.classList.contains('waski') && root.classList.contains('otwarty') && !e.target.closest('.rz-pisz')) { e.preventDefault(); e.stopPropagation(); ustaw({ watek: null }); rysuj(); }
  });
  const naZazn = () => { if (stan.czekaNaZazn && (typeof komZaznaczenieW !== 'function' || !komZaznaczenieW(watek))) { stan.czekaNaZazn = false; rysuj(); } };
  const naObecni = () => { if (prawy) { const wt = rzWatki(); rysujPrawy(wt.find(x => x.k === przew.ostKlucz) || null, wt); } };
  document.addEventListener('selectionchange', naZazn);
  document.addEventListener('jk:obecni', naObecni);
  // one column when the window is narrow (a phone, a split, a float): the list, or a thread with a way back
  const ro = new ResizeObserver(() => { const w0 = root.clientWidth; const was = root.classList.contains('waski'); root.classList.toggle('waski', !!jeden || (w0 > 0 && w0 < 640)); if (was !== root.classList.contains('waski')) { stan.wymus = true; rysuj(); } else if (przew.przyDole && !stan.blysk && stan.tok) przewinNaDol(stan.tok); });
  ro.observe(root);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (przew.przyDole && !stan.blysk && stan.tok) przewinNaDol(stan.tok); });
  RZ.rysuj.add(rysujZDomu);
  // the channel says every act of the house: at most one read per 6 s, and an act that comes sooner waits its turn instead of
  // being lost until the next round (15 Dec: an answer did not come up for two minutes)
  const naAkt = () => { if (stan.aktT || document.hidden) return; stan.aktT = setTimeout(() => { stan.aktT = 0; if (!document.hidden) rzCzytaj(5500); }, Math.max(700, 6000 - (Date.now() - RZ.t))); };
  const naWidok = () => { if (!document.hidden) rzCzytaj(); };
  const naRozmowe = () => rysuj();
  document.addEventListener('jk:akt', naAkt);
  document.addEventListener('jk:rozmowa', naRozmowe);
  addEventListener('visibilitychange', naWidok);
  // otwarta rozmowa sama prosi dom o odpowiedzi agentów (askRozmowa dociąga je z Commons, najwyżej raz na dwie minuty)
  const co = setInterval(() => { if (document.hidden) return; if (miejsceJa) askRozmowa(); if (kanalStan !== 'na-zywo') rzCzytaj(); }, RZ_CO_ILE + 1500); // the live channel brings acts; a hidden card reads again on return (naWidok)
  const czekaDraw = () => rysujListe(rzWatki(), c.win.st.watek || null);
  CZ.rysuj.add(czekaDraw);
  const zPracami = () => { if (watek.querySelector('.pr-karta')) { stan.przewin = false; rysuj(); } };
  if (typeof PRACE !== 'undefined') PRACE.rysuj.add(zPracami);
  c.onDispose(() => { anulujPrzewin(); roTok.disconnect(); if (typeof PRACE !== 'undefined') PRACE.rysuj.delete(zPracami); RZ.rysuj.delete(rysujZDomu); CZ.rysuj.delete(czekaDraw); ro.disconnect(); clearInterval(co); clearTimeout(stan.aktT); document.removeEventListener('jk:akt', naAkt); document.removeEventListener('jk:rozmowa', naRozmowe); document.removeEventListener('selectionchange', naZazn); document.removeEventListener('jk:obecni', naObecni); removeEventListener('visibilitychange', naWidok); });
  if (jeden) c.rysuj = () => { odp = null; stan.komunikat = null; stan.wymus = true; stan.przewin = true; rysuj(); };
  stan.wymus = true; rysuj();
  rzUczestnicy();
  rzCzytaj(3000); // świeżo otwarte okno nie pokazuje listy sprzed minuty
  czytajCzeka();
  readGuests().then(() => { stan.wymus = !document.activeElement || !root.contains(document.activeElement); rysuj(); });
  (miejsceJa === null ? askDoor() : Promise.resolve(miejsceJa)).then(() => { if (miejsceJa) askRozmowa(); stan.wymus = !root.contains(document.activeElement); rysuj(); });
}
Object.assign(TYPES, {
  // key: the window menu (typeItems in 50-shell.js) chooses a kind by its key. live: the window keeps its own state (the
  // open thread, a draft, the scroll) and is not rebuilt when the library's data change; it reads the house itself
  rozmowa: { group: 'all', key: 'rozmowa', live: true, liveKey: () => ['rozmowa'], fill: true, noZoom: true, name: 'Rozmowa', glyph: 't_rozmowa',
    desc: 'Wszystkie rozmowy o Twoich rzeczach w jednym oknie: kto napisał, przy czym i co czeka na Ciebie. Odpisujesz na dole, Enter wysyła.', render: renderRozmowa },
});
