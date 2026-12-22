/* ---------- żywa praca: the work lives in Jaskinia, a tool is an eye and a hand (22 Dec 2026, Opus Code) ----------
   Jozz to Astra, 19 Dec: tools „kture emergentnie współpracują z innymi narzedziami i oknami w taki sposub że nie musimy projektować
   każdego narzedzia z myslą o kazdym innym narzedziu”; to me, 22 Dec: „siegnij sedna”. Until now a tool kept its work to itself and
   the house saw a closed bag (remember). Here the work is a document of parts and steps, and this page holds it. What follows from that
   comes to every tool that says jk.praca, without a line in it: Ctrl+Z step by step, also after a reload; a second window on the same
   work; „Pod ręką”, one panel for the parts of whatever he touched last; steps with their author; one value following another in
   a tool that never heard of the first.
   The heart is public/praca-zywa.mjs (pure, tested on thousands of random works); the tool's side is worker/klocki-praca.mjs. This
   page orders the changes: a tool says from which version it speaks, and when somebody else moved the work meanwhile it asks again.
   Kept in this browser (IndexedDB); a work he leaves in the house goes there too, and what agents change in it comes back as steps
   (52g-zywa-w-domu.js). */
const ZYWE = new Map(), ZYWA_KLUCZ = /^p-[a-z0-9]{6,24}$/;
let ZS = null, zywaMod = null, zywaReka = null, zywaBazaP = null, zywaBaza = null, zywaOstatnia = null, zywaBezBazy = false;
const ZYWA_KEY_REKA = 'jaskinia:zywa-reka', zywaPamietajReke = () => { try { localStorage.setItem(ZYWA_KEY_REKA, zywaReka); } catch { /* the panel then looks at the first work that opens */ } };
try { zywaOstatnia = localStorage.getItem(ZYWA_KEY_REKA); } catch { /* the same */ }
const zywaSerce = () => (zywaMod ||= import(new URL('/praca-zywa.mjs', location.href).href).then(m => (ZS = m), err => { zywaMod = null; throw err; }));
/* <zywa> (worker/praca-zywa-okna.test.mjs runs this part with the tool's real side at the other end) */
const zywaInfo = p => ({ krokow: p.d.kroki.length, cofnietych: p.d.cofniete.length });
const zywaOpis = p => (p ? { klucz: p.klucz, nazwa: p.nazwa, stan: p.d.stan, opis: p.opis, w: p.w, laczy: p.laczy.map(x => ({ id: x.id, do: x.do, od: x.od, nazwa: zywaSkad(x.od) })), ...zywaInfo(p) }
  : { klucz: null, nazwa: null, stan: null, opis: {}, w: 0, laczy: [], krokow: 0, cofnietych: 0 });
const ZYWA_MASZYNY = ['samo', 'połączenie']; // changes no person made: the tool's own clock, one value going after another
const zywaTeraz = () => ZYWE.get(zywaReka) || null;
const zywaOkna = id => { const e = LIVE.get(id); return e ? ZYWE.get(e.zywa) || (e.zywaPatrzy ? zywaTeraz() : null) : null; };
const zywaKto = p => [...LIVE.values()].filter(x => x.zywa === p.klucz || (x.zywaPatrzy && zywaReka === p.klucz));
function zywaPowiedz(p, msg, bez) { for (const x of zywaKto(p)) if (x.id !== bez) liveTalk(x, { ...msg, klucz: p.klucz, w: p.w }); }
/* names a person can read: the tool may describe its parts (opis: { 'swiatlo.moc': { nazwa, od, do, krok, jedn, wybor } }), else
   the last word of the path */
const zywaSlowa = s => s.filter(k => typeof k === 'string' && k[0] !== '#').join('.');
function zywaCzesc(p, s) {
  // a thing on a list goes by its own name first: „Mech · Barwa podstawowa”, not one of six equal words
  let x = p.d.stan, czyje = ''; const z = ZS.znajdz(p.d.stan, s), droga = z ? z.s : s;
  for (const k of droga) { const y = x === null || x === undefined ? undefined : x[k]; if (Array.isArray(x) && y && typeof y === 'object') czyje = lstr(y.nazwa, 24); x = y; }
  const o = p.opis[zywaSlowa(s)], k = s.filter(q => typeof q === 'string' && q[0] !== '#').pop();
  const n = o && o.nazwa ? lstr(o.nazwa, 40) : k === undefined ? p.nazwa || t('praca') : k.replace(/[_-]+/g, ' ').slice(0, 40);
  return czyje && typeof s[s.length - 1] === 'string' && s[s.length - 1][0] !== '#' ? czyje + ' · ' + n : n;
}
const zywaSkad = od => { const q = ZYWE.get(od.klucz); return q ? q.nazwa + ' · ' + zywaCzesc(q, od.adres) : od.nazwa || '…'; };
function zywaNazwij(p, l) {
  const kr = v => (typeof v === 'number' ? String(Math.round(v * 100) / 100).replace('.', ',') : typeof v === 'boolean' ? (v ? t('tak') : t('nie')) : typeof v === 'string' && v && v.length <= 18 ? v : null);
  if (l.length > 1) {
    const imiona = [...new Set(l.map(o => (p.opis[zywaSlowa(o.s)] || {}).nazwa))]; // two or three described parts go by their names
    if (l.length < 4 && imiona.every(Boolean)) return imiona.join(' · ').slice(0, 60);
    let s = l[0].s;
    for (const o of l) { let i = 0; while (i < s.length && i < o.s.length && s[i] === o.s[i]) i++; s = s.slice(0, i); }
    return s.some(k => typeof k === 'string') ? t('{0}: zmian {1}', zywaCzesc(p, s), l.length) : t('zmian: {0}', l.length);
  }
  const o = l[0], n = zywaCzesc(p, o.s);
  if ('i' in o) return o.w.length && !o.u.length ? t('{0}: doszło {1}', n, o.w.length) : !o.w.length ? t('{0}: ubyło {1}', n, o.u.length) : t('{0}: zmienione', n);
  if (!('b' in o)) return t('{0}: dodane', n);
  if (!('j' in o)) return t('{0}: usunięte', n);
  const a = kr(o.b), b = kr(o.j);
  return a !== null && b !== null ? n + ': ' + a + ' → ' + b : t('{0}: zmienione', n);
}
function zywaPoszlo(p, latki, info, od, gl = 0) {
  for (const l of latki) { p.w++; p.ost.push({ w: p.w, od: od || null }); zywaPowiedz(p, { type: 'praca-zmiana', latka: l, ...info, ...zywaInfo(p) }, od); }
  if (p.ost.length > 400) p.ost.splice(0, 200);
  p.brudna = true; if (!p.tm) p.tm = setTimeout(() => zywaZapisz(p), Math.max(250, (p.koszt || 0) * 20)); // a heavy work is written less often, never more than a twentieth of the time
  zywaGuziki(p); zywaPolaczenia(p, gl); zywaPoruszona(p, info.kto);
}
function zywaZmiana(p, l, { kto = 'ja', nazwa = '', ciag = null, od = null, gl = 0 } = {}) {
  const r = p.d.zmien({ latka: l, nazwa: nazwa || (x => zywaNazwij(p, x)), kto, kiedy: Date.now(), ciag });
  if (r) zywaPoszlo(p, [l], { kto, krok: r.krok ? r.krok.nazwa : null }, od, gl);
  return r;
}
/* his Ctrl+Z takes back his steps; a step of somebody else, or one from the middle, goes by its number (the window „Kroki”) */
function zywaCofnij(p, { nr, razem, ponow } = {}) {
  const r = ponow ? p.d.ponow() : p.d.cofnij({ ...(nr !== undefined ? { nr } : { kto: 'ja' }), razem, maszyny: ZYWA_MASZYNY });
  if (r && !r.spor) { p.cofT = Date.now(); zywaPoszlo(p, r.latki, { kto: 'ja', krok: r.krok.nazwa, cofa: !ponow }); }
  return r;
}
/* one value goes after another, across tools that know nothing of each other. Two numbers with known ranges keep the place in the range */
function zywaPolaczenia(q, gl = 0) {
  if (gl > 8) return;
  const zakres = o => o && Number.isFinite(o.od) && Number.isFinite(o.do) && o.do !== o.od;
  for (const p of ZYWE.values()) for (const x of p.laczy) {
    if (x.od.klucz !== q.klucz) continue;
    const z = ZS.znajdz(q.d.stan, x.od.adres), c = ZS.znajdz(p.d.stan, x.do);
    if (!z || !c) continue;
    const a = q.opis[zywaSlowa(x.od.adres)], b = p.opis[zywaSlowa(x.do)];
    let v = z.wartosc;
    if (typeof v === 'number' && zakres(a) && zakres(b)) v = b.od + (v - a.od) / (a.do - a.od) * (b.do - b.od);
    if (typeof v !== typeof c.wartosc || (typeof v === 'number' ? Math.abs(v - c.wartosc) < 1e-9 : ZS.rowne(v, c.wartosc))) continue;
    zywaZmiana(p, [{ s: c.s, b: c.wartosc, j: v }], { kto: 'połączenie', nazwa: t('{0} idzie za: {1}', zywaCzesc(p, c.s), zywaSkad(x.od)), ciag: 'l' + x.id, gl: gl + 1 });
  }
}
function zywaPolacz(p, d) {
  const ad = Array.isArray(d.adres) ? d.adres.slice(0, 64) : [], ten = JSON.stringify(ad), bez = p.laczy.filter(x => JSON.stringify(x.do) !== ten);
  if (d.co === 'polacz') {
    const q = d.od && ZYWE.get(d.od.klucz), z = q && ZS.znajdz(q.d.stan, arr(d.od.adres)), c = ZS.znajdz(p.d.stan, ad);
    if (!z || !c) throw new Error(t('jednej z tych części już nie ma'));
    if (typeof z.wartosc !== typeof c.wartosc || Array.isArray(z.wartosc) !== Array.isArray(c.wartosc)) throw new Error(t('to dwa różne rodzaje wartości'));
    if (q === p && JSON.stringify(d.od.adres) === ten) throw new Error(t('to ta sama część'));
    p.laczy = [...bez, { id: uid('l'), do: ad, od: { klucz: q.klucz, adres: d.od.adres, nazwa: q.nazwa + ' · ' + zywaCzesc(q, d.od.adres) } }];
    zywaPolaczenia(q);
  } else p.laczy = bez;
  p.brudna = true; zywaZapisz(p);
  for (const x of zywaKto(p)) liveTalk(x, { type: 'praca-calosc', ...zywaOpis(p) });
  return { laczy: zywaOpis(p).laczy };
}
/* the work of this window: from the page, from this browser, or new */
async function zywaOtworz(e, d) {
  const w = oknoStan(e.id); if (!w) throw new Error(t('tego okna już nie ma'));
  let klucz = ZYWA_KLUCZ.test(w.st.zywa || '') ? w.st.zywa : null, z = null;
  let odczyt = true; // a work this browser would not give back must never be written over by a new one
  if (klucz && !ZYWE.has(klucz)) { try { z = await zywaCzytaj(klucz); } catch (err) { odczyt = false; zywaNieOdczytana(e, err); } }
  if (!klucz) { klucz = 'p-' + (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20); w.st.zywa = klucz; persist(); }
  const pocz = d.poczatek && typeof d.poczatek === 'object' ? d.poczatek : {}, opis = d.opis && typeof d.opis === 'object' ? d.opis : {};
  let p = ZYWE.get(klucz), zDomu; // another window on the same work may have come first
  // a work this browser has never seen: another device of his left it in the house, or he opened a version from there
  if (!p && !z && odczyt) { zDomu = await zywaStanZDomu(w, e.gosc ? e.gosc.id : null); if (zDomu === null) { odczyt = false; zywaNiePrzyszla(e); } p = ZYWE.get(klucz); }
  if (!p) {
    p = { klucz, d: ZS.dokument(z ? z.zapis : { stan: zDomu ? zDomu.stan : pocz }), w: 1, ost: [], laczy: z ? arr(z.laczy) : [], dom: z ? z.dom || null : zDomu ? zDomu.dom || null : null, zrodlo: z ? z.zrodlo || null : zDomu ? zDomu.zrodlo || null : null, wDrodze: z ? z.wDrodze || null : null, opis, nazwa: '', gosc: e.gosc ? e.gosc.id : null, tm: 0, brudna: false, bezZapisu: !odczyt, cofT: 0, kiedy: z ? z.kiedy : 0 };
    ZYWE.set(klucz, p);
  }
  // a newer version of the tool knows fields an older work has not: they come from its beginning, and are no step of anybody
  const st = p.d.stan, brak = st && typeof st === 'object' && !Array.isArray(st) && !Array.isArray(pocz) ? Object.keys(pocz).filter(k => !(k in st)) : [];
  if (brak.length) {
    const zap = p.d.zapis();
    p.d = ZS.dokument({ ...zap, stan: { ...zap.stan, ...Object.fromEntries(brak.map(k => [k, pocz[k]])) } }); p.w++; p.ost.push({ w: p.w, od: null });
  }
  p.opis = opis; p.nazwa = lstr(p.d.stan && p.d.stan.nazwa, 40) || lstr(d.nazwa, 40) || winTitle(e.id); e.zywa = klucz;
  zywaPolaczeniaNowej(p);
  if (p.dom && w.st.zywaDom !== p.dom.id) { w.st.zywaDom = p.dom.id; persist(); } // his other devices open the same work
  if (p.dom || p.wDrodze) zywaSluchajDomu(200); // what agents did while this work was closed comes in now
  return p;
}
/* a work that just came takes the values it goes after, and gives its own to those that go after it */
function zywaPolaczeniaNowej(p) { for (const x of p.laczy) { const q = ZYWE.get(x.od.klucz); if (q && q !== p) zywaPolaczenia(q); } zywaPolaczenia(p); }
/* what a tool asks; the answer goes back under its question */
async function zywaWiadomosc(e, d) {
  const odp = (ok, x) => { if (d.id !== undefined) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x ?? null } : { type: 'result', id: d.id, ok: false, error: String(x) }); };
  try {
    await zywaSerce();
    const e0 = LIVE.get(e.id);
    if (!e0) return;
    if (d.co === 'dotyk') { ramkaReki = e.id; if (L.focus !== e.id) focusWin(e.id, true); else zywaFokus(e.id); return; } // his hand went from one frame straight to another
    if (d.co === 'otworz') {
      if (d.ktora === 'pod-reka') { e0.zywaPatrzy = true; odp(true, zywaOpis(zywaTeraz())); return; }
      const p = await zywaOtworz(e0, d);
      odp(true, zywaOpis(p));
      if (L.focus === e.id) zywaFokus(e.id); else if (!zywaReka || p.klucz === zywaOstatnia) zywaFokus(e.id, true); // after a reload the panel looks where it looked
      return;
    }
    const p = ZYWE.get(d.klucz); // only a work this window holds or looks at
    if (!p || (e0.zywa !== p.klucz && !(e0.zywaPatrzy && zywaReka === p.klucz))) {
      if (d.co === 'zmien') odp(true, { nieaktualne: true });
      else if (d.co === 'stan' && e0.zywaPatrzy) odp(true, zywaOpis(zywaTeraz()));
      else odp(false, t('to okno nie trzyma takiej pracy'));
      return;
    }
    if (d.co === 'stan') odp(true, zywaOpis(p));
    else if (d.co === 'zmien') {
      if (p.ost.some(x => x.w > d.w && x.od !== e.id) || !(d.w <= p.w) || d.w < p.w - 190) { odp(true, { nieaktualne: true }); return; }
      if (!Array.isArray(d.latka) || !d.latka.length || !d.latka.every(o => o && Array.isArray(o.s) && o.s.length < 65 && o.s.every(k => typeof k === 'string' || Number.isInteger(k)))) { odp(false, t('zła łatka')); return; }
      const samo = d.samo === true;
      zywaZmiana(p, d.latka, { kto: samo ? 'samo' : 'ja', nazwa: lstr(d.nazwa, 60), ciag: typeof d.ciag === 'string' ? e.id + ':' + (samo ? 'samo' : d.ciag.slice(0, 40)) : null, od: e.id });
      odp(true, { w: p.w, ...zywaInfo(p) });
    } else if (d.co === 'cofnij' || d.co === 'ponow') {
      const r = zywaCofnij(p, { nr: Number.isInteger(d.nr) ? d.nr : undefined, razem: d.razem === true, ponow: d.co === 'ponow' });
      odp(true, r ? { krok: r.krok, spor: r.spor || null } : null);
    } else if (d.co === 'kroki') odp(true, { kroki: p.d.kroki, cofniete: p.d.cofniete });
    else if (d.co === 'polacz' || d.co === 'rozlacz') odp(true, zywaPolacz(p, d));
    else odp(false, t('praca: co = {0}', 'otworz | stan | zmien | cofnij | ponow | kroki | polacz | rozlacz'));
  } catch (err) { odp(false, (err && err.message) || err); }
}
/* which work is under the hand: the last window he touched that holds one; a panel looking at it is no work itself */
function zywaFokus(id, sama) { // sama: nobody touched it, the page chose it for want of a better one
  const e = LIVE.get(id);
  if (!e || !e.zywa || !ZYWE.has(e.zywa) || e.zywa === zywaReka) return;
  zywaReka = e.zywa; if (!sama) { zywaOstatnia = zywaReka; zywaPamietajReke(); }
  const o = zywaOpis(zywaTeraz());
  for (const x of LIVE.values()) if (x.zywaPatrzy) { liveTalk(x, { type: 'praca-inna', ...o }); zywaGuzik(x.id); }
}
/* a new version of the tool took the place of the old one: it hears the whole work, for he may have moved it meanwhile */
function zywaPoPodmianie(e) {
  const p = ZYWE.get(e.zywa);
  if (p) liveTalk(e, { type: 'praca-calosc', ...zywaOpis(p) }); else if (e.zywaPatrzy) liveTalk(e, { type: 'praca-inna', ...zywaOpis(zywaTeraz()) });
}
/* </zywa> */

/* ---------- kept in this browser ----------
   What cannot be read or written is said aloud: a work that quietly begins anew, or quietly is not saved, is the worst thing here. */
const zywaTekst = err => String((err && err.message) || err || '').slice(0, 90);
function zywaNieOdczytana(e, err) {
  console.error(err);
  jtoast(t('„{0}”: ta przeglądarka nie oddała zapisanej pracy ({1}). Leży nietknięta; to okno pokazuje teraz początek i niczego nie zapisuje.', liveName(e), zywaTekst(err)), { label: t('Spróbuj jeszcze raz'), act: () => { ZYWE.delete(e.zywa); restartLive(LIVE.get(e.id)); } }, 30000);
}
function zywaNiePrzyszla(e) {
  jtoast(t('„{0}”: dom nie oddał teraz tej pracy. Leży w nim nietknięta; to okno pokazuje początek i niczego nie zapisuje.', liveName(e)), { label: t('Spróbuj jeszcze raz'), act: () => { ZYWE.delete(e.zywa); restartLive(LIVE.get(e.id)); } }, 30000);
}
function zywaOtworzBaze() {
  return (zywaBazaP ||= new Promise(ok => {
    const bez = err => { if (!zywaBezBazy) { zywaBezBazy = true; jtoast(t('Ta przeglądarka nie daje miejsca na zapis ({0}). Praca zostaje na ekranie, ale zniknie z zamknięciem karty.', zywaTekst(err)), null, 15000); } ok(null); };
    let o; try { o = indexedDB.open('jaskinia-zywa-praca', 1); } catch (err) { bez(err); return; }
    o.onupgradeneeded = () => { o.result.createObjectStore('prace', { keyPath: 'klucz' }).createIndex('gosc', 'gosc'); };
    o.onsuccess = () => {
      zywaBaza = o.result;
      const znowu = () => { zywaBaza = zywaBazaP = null; }; // the browser closed it (or another tab brings a newer shape): the next word opens it again
      zywaBaza.onclose = znowu; zywaBaza.onversionchange = () => { zywaBaza.close(); znowu(); };
      ok(zywaBaza);
    };
    o.onerror = () => bez(o.error); o.onblocked = () => bez(t('zajęta przez inną kartę'));
  }));
}
async function zywaCzytaj(klucz) {
  const b = await zywaOtworzBaze();
  if (!b) return null;
  return new Promise((ok, zle) => { const r = b.transaction('prace').objectStore('prace').get(klucz); r.onsuccess = () => ok(r.result && r.result.zapis ? r.result : null); r.onerror = () => zle(r.error); });
}
const ZYWA_BC = (() => { try { return new BroadcastChannel('jaskinia-zywa-praca'); } catch { return null; } })();
function zywaZapisz(p) {
  clearTimeout(p.tm); p.tm = 0;
  if (!p.brudna || p.bezZapisu) return;
  if (!zywaBaza) { zywaOtworzBaze().then(b => { if (b) zywaZapisz(p); }); return; }
  const zle = err => { p.brudna = true; console.error(err); if (Date.now() - (p.mowilem || 0) > 60000) { p.mowilem = Date.now(); jtoast(t('Ta przeglądarka nie zapisała pracy „{0}”: {1}. Praca zostaje na ekranie; spróbuję przy następnej zmianie.', p.nazwa, zywaTekst(err)), null, 15000); } };
  try {
    const t0 = performance.now(), tx = zywaBaza.transaction('prace', 'readwrite'), kiedy = Math.max(Date.now(), p.kiedy + 1);
    p.kiedy = kiedy;
    tx.objectStore('prace').put({ klucz: p.klucz, gosc: p.gosc, nazwa: p.nazwa, laczy: p.laczy, zapis: p.d.zapis(), dom: p.dom || null, zrodlo: p.zrodlo || null, wDrodze: p.wDrodze || null, kiedy });
    p.brudna = false;
    tx.oncomplete = () => { if (ZYWA_BC) ZYWA_BC.postMessage({ klucz: p.klucz, kiedy }); };
    tx.onabort = () => zle(tx.error); // a full disk is told here, after the call, never by an exception
    if (tx.commit) tx.commit();
    p.koszt = performance.now() - t0;
  } catch (err) { if (err && err.name === 'InvalidStateError') zywaBaza = zywaBazaP = null; zle(err); }
}
const zywaSplucz = () => { for (const p of ZYWE.values()) zywaZapisz(p); };
addEventListener('pagehide', zywaSplucz);
addEventListener('beforeunload', zywaSplucz);
/* another tab of his built on the same work: its version comes in here at once, also when this tab was asleep and he comes back */
async function zywaZInnejKarty(klucz) {
  const p = ZYWE.get(klucz);
  if (!p || p.brudna || p.bezZapisu) return;
  let z; try { z = await zywaCzytaj(klucz); } catch { return; }
  if (!z || p.brudna || z.kiedy <= p.kiedy) return;
  p.d = ZS.dokument(z.zapis); p.laczy = arr(z.laczy); p.dom = z.dom || p.dom; p.wDrodze = z.wDrodze || null; p.kiedy = z.kiedy; p.w++; p.ost.push({ w: p.w, od: null });
  for (const x of zywaKto(p)) liveTalk(x, { type: 'praca-calosc', ...zywaOpis(p) });
  zywaGuziki(p);
}
if (ZYWA_BC) ZYWA_BC.onmessage = e => { if (e.data && ZYWE.has(e.data.klucz)) zywaZInnejKarty(e.data.klucz); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') zywaSplucz(); else for (const k of ZYWE.keys()) zywaZInnejKarty(k); });

/* ---------- his hand on it: Ctrl+Z and two arrows, the same for every tool ----------
   Of the two newest things he did, a step in the work under the hand and a move of the windows, the later one goes. */
function zywaKlawisz(ponow) {
  const p = zywaOkna(L.focus);
  if (!p) return false;
  const hh = H(), uk = ponow ? (hh.redo.length ? hh.redoT || 0 : -1) : hh.undo.length ? hh.undo[hh.undo.length - 1].t || 0 : -1;
  const moj = ponow ? (p.d.cofniete.length ? p.cofT : -1) : (p.d.kroki.filter(k => k.kto === 'ja').pop() || { kiedy: -1 }).kiedy;
  if (moj < 0 || uk > moj) return false;
  zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow);
  return true;
}
function zywaPowiedzCofniete(p, r, ponow) {
  if (!r) return;
  if (r.spor) {
    jtoast(t('Na tym miejscu stoi późniejszy krok ({0}: {1}).', r.spor.kto === 'ja' ? t('Twój') : r.spor.kto, r.spor.nazwa), { label: t('Cofnij oba'), act: () => zywaCofnij(p, { nr: r.krok.nr, razem: true }) }, 9000);
    return;
  }
  jtoast((ponow ? t('Ponowione: {0}', r.krok.nazwa) : t('Cofnięte: {0}', r.krok.nazwa)) + ' · ' + p.nazwa);
}
function zywaCtx(c) {
  const p = zywaOkna(c.id), swoja = LIVE.get(c.id)?.zywa === (p && p.klucz);
  if (!p || phone) return [];
  const dom = swoja ? zywaDomGuzik(c, p) : [];
  if (!(p.d.kroki.length || p.d.cofniete.length)) return dom;
  const moj = p.d.kroki.filter(k => k.kto === 'ja').pop(), da = p.d.cofniete[p.d.cofniete.length - 1];
  const b = (ik, x, tytul, ponow) => h('button', { class: 'jk-tb ok-narz', type: 'button', disabled: !x, title: tytul, 'aria-label': tytul,
    onclick: () => { zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow); if (L.focus === c.id) focusGame(c.id); } }, icon(ik, 13));
  return [b('undo', moj, moj ? t('Cofnij: {0} (Ctrl+Z)', moj.nazwa) : t('Cofnij (Ctrl+Z): nic do cofnięcia'), false),
    b('redo', da, da ? t('Ponów: {0} (Ctrl+Shift+Z)', da.nazwa) : t('Ponów (Ctrl+Shift+Z): nic do ponowienia'), true), ...dom];
}
const zywaRaf = new Map();
function zywaGuzik(id) { // one redraw a frame, never under a press
  if (zywaRaf.has(id)) return;
  zywaRaf.set(id, requestAnimationFrame(function rysuj() {
    if (document.querySelector('.win[data-id="' + CSS.escape(id) + '"] .ok-narz:active')) { zywaRaf.set(id, requestAnimationFrame(rysuj)); return; }
    zywaRaf.delete(id); if (RT.get(id)) updateHead(id);
  }));
}
function zywaGuziki(p) {
  const k = JSON.stringify([(p.d.kroki.filter(x => x.kto === 'ja').pop() || {}).nazwa || 0, (p.d.cofniete[p.d.cofniete.length - 1] || {}).nazwa || 0, p.dom ? p.dom.w : 0]);
  if (k === p.guziki) return;
  p.guziki = k;
  for (const x of zywaKto(p)) zywaGuzik(x.id);
}
/* what every window with a living work can do: a second window on the same work, a new work here, and one of the works this tool
   made before. The former one is never lost: it stands on that list, and Ctrl+Z over the windows gives it back */
function zywaMenu(id) {
  const e = LIVE.get(id), w = L.wins[id];
  if (!e || !w || !ZYWE.has(e.zywa)) return [];
  const p = ZYWE.get(e.zywa), moj = p.d.kroki.filter(k => k.kto === 'ja').pop(), da = p.d.cofniete[p.d.cofniete.length - 1];
  const cof = (x, ponow) => ({ label: ponow ? t('Ponów: {0}', x.nazwa) : t('Cofnij: {0}', x.nazwa), icon: ponow ? 'redo' : 'undo', act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow) });
  return [{ sep: true }, { head: t('Praca: {0}', p.nazwa) },
    ...(phone ? [moj ? cof(moj, false) : null, da ? cof(da, true) : null] : []), // on a phone the header has no room for the arrows
    zywaMoja() && p.gosc && !p.dom ? { label: t('Zostaw w Jaskini'), desc: t('agenci zbudują na niej razem z Tobą'), icon: 't_praca', act: () => zywaZostaw(id) } : null,
    { label: t('Drugie okno na tę samą pracę'), desc: t('zmiana w jednym jest od razu w drugim'), icon: 'copy', act: () => openWinOfType(w.type, { fresh: true, st: { zywa: p.klucz } }) },
    { label: t('Nowa praca w tym oknie'), desc: t('ta zostaje na liście prac'), icon: 'plus', act: () => zywaWstaw(id, null) },
    { label: t('Inne prace tego narzędzia…'), icon: 'reset', act: () => zywaLista(id) }].filter(Boolean);
}
function zywaWstaw(id, klucz) {
  const w = L.wins[id];
  if (!w || !LIVE.get(id)) return;
  commit(klucz ? t('inna praca: {0}', typeOf(w).name) : t('nowa praca: {0}', typeOf(w).name), () => { const st = L.wins[id].st; delete st.stan; delete st.zywaDom; delete st.praca; /* the thing in the house belongs to the former work */ if (klucz) st.zywa = klucz; else { delete st.zywa; st.nr = (st.nr || 0) + 1; } });
  restartLive(LIVE.get(id));
}
async function zywaLista(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa);
  if (!p) return;
  zywaSplucz();
  let l = []; try { const b = await zywaOtworzBaze(); l = b ? await new Promise((ok, zle) => { const r = b.transaction('prace').objectStore('prace').index('gosc').getAll(p.gosc); r.onsuccess = () => ok(r.result); r.onerror = () => zle(r.error); }) : []; } catch (err) { jtoast(t('Nie udało się przeczytać listy prac: {0}', zywaTekst(err))); return; }
  l = l.filter(x => x.klucz !== p.klucz && x.zapis).sort((a, b) => b.kiedy - a.kiedy).slice(0, 40);
  if (!l.length) { jtoast(t('„{0}” nie ma tu innych prac.', typeOf(L.wins[id]).name)); return; }
  const glowa = document.querySelector('.win[data-id="' + CSS.escape(id) + '"] .whead') || document.querySelector('.win[data-id="' + CSS.escape(id) + '"]');
  openMenu(glowa, l.map(x => { const k = x.zapis.kroki || [], o = k[k.length - 1]; return { label: x.nazwa || t('praca'), desc: [new Date(x.kiedy).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), tn(k.length, 'krok', 'kroki', 'kroków'), o ? o.nazwa : ''].filter(Boolean).join(' · '), act: () => zywaWstaw(id, x.klucz) }; }));
}
