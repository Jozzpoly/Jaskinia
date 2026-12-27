/* ---------- one scene, many windows (23 Dec 2026, Opus Code) ----------
   Jozz, 16 Oct: „jedna gra w wielu oknach, ale każde okno inna kamera/perspektywa … okna gdzie jest gra i inne okna łączą się i wyswietlają
   informacje o tej grze, albo mogły by spełniać funkcje narzędzi”; 22 Dec, on „one scene and many editors”: „na tych zasadach miała powstawać
   jaskinia od poczatku”. Until now a work belonged to the tool that made it, and it lived in one browser.
   Two things follow here from one: the work is a scene, and a window is a way of looking at it.
   – Any tool that reads the shape of the scene (its format) opens it: „Otwórz to samo w…” in the menu of the window, or another tool in place
     of this one. What a tool says about the parts (opis) stays with the scene when that tool is closed.
   – A scene that lies in the house is in a room (worker/pokoj.mjs): the computer, the phone, a guest who watches and an agent without a window
     are in the same scene, not in copies. This page keeps a copy with his own moves on top (public/praca-wspolna.mjs), so the hand never waits
     for the net, and without the net the work goes on and comes in later. The former way, the whole state sent every few seconds (52g), stays
     only for the moment a work is laid in the house for the first time.
   Each window keeps its own look (p.widok: camera, zoom), and windows can say where somebody is (p.tu, p.obecni). */
let zywaWsp = null, zywaWspP = null;
const zywaWspolna = () => (zywaWspP ||= import(new URL('/praca-wspolna.mjs', location.href).href).then(m => (zywaWsp = m), err => { zywaWspP = null; throw err; }));
/* <zywa-pokoj> (worker/praca-zywa-okna.test.mjs runs this part) */
/* every entry into a room has a name of its own (a duplicated tab is a second participant, not the first one again). What was on its way when a
   page went away carries the name it was sent under and its number, so the room can say whether it has it: it neither gets lost nor comes in twice */
const zywaNoweK = () => Array.from({ length: 14 }, () => '0123456789abcdefghijklmnopqrstuvwxyz'[Math.random() * 36 | 0]).join('');
const zywaFormat = x => (typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,48}\/\d{1,3}$/.test(x) ? x : null);
/* which tool of the house this window runs. A game has its own address, not a code here, but when the house keeps a card for it (gosc/1 with adres)
   it is a tool like any other: every version of it under the same pages is that tool, whichever door he came through („Zagraj”, a version, a link) */
const zywaNarz = e => (!e ? null : e.gosc ? e.gosc.id : e.graNarz || null);
/* <czyja-gra> (worker/praca-zywa-okna.test.mjs runs this part) */
const stronaGry = u => { try { const x = new URL(u, location.href); return x.origin + (/\.github\.io$/.test(x.hostname) ? x.pathname.split('/').slice(0, 2).join('/').replace(/\/?$/, '/') : x.pathname.replace(/[^/]*$/, '')); } catch { return null; } }; // on GitHub Pages one project, elsewhere the folder it lies in: a neighbour on the same host is somebody else
const graOkna = e => (e.gosc && e.gosc.zyje ? 'gosc:' + e.gosc.id : stronaGry(e.url)); // a game that lives in the house has a new address in every version, and it is still the same game
const taGra = (narz, strona) => { const a = stronaGry(narz), b = stronaGry(strona); return !!a && !!b && b.startsWith(a); };
const graSzukaj = e => (e.graFormat && arr(guests.list).find(g => g.zewn && g.czyta.includes(e.graFormat) && taGra(g.url, e.url)) || {}).id || null;
async function czyjaGra(e, d) {
  if (e.gosc || e.graNarz) return; e.graFormat = zywaFormat(d.format); await readGuests();
  if (e.graFormat && !graSzukaj(e) && (!guests.list || Date.now() - guests.t > 3000)) await readGuests(true); // the card may be younger than the list, or the house kept silent the first time
  e.graNarz = graSzukaj(e); if (!guests.list) setTimeout(() => readGuests(true), 15e3); // no answer at all: the game goes on without its card and learns it later (graPoznaj)
}
/* the list of the house came: a game that opened before it learns which tool it is, its work learns whose it is, and the headers get what the list
   brings (the window „Pod ręką”). Without this the first look after „Zagraj” had no „Suwaki” until something else redrew it (the trial of 23 Dec) */
function graPoznaj() {
  for (const e of LIVE.values()) {
    const p = e.zywa && ZYWE.get(e.zywa); if (!p) continue;
    if (!e.gosc && !e.graNarz && (e.graNarz = graSzukaj(e)) && !p.gosc) { p.gosc = e.graNarz; p.brudna = true; zywaZapisz(p); }
    zywaGuzik(e.id);
  }
}
/* </czyja-gra> */
/* what the tool in this window reads: the formats it says itself, and those its card in the house says for it, before it runs */
const zywaCzytaOkno = (e, d) => new Set([...arr(d && d.czyta), d && d.format, ...arr(zywaNarz(e) && (guestNow(zywaNarz(e)) || {}).czyta)].map(zywaFormat).filter(Boolean));
const zywaUmie = (e, d, praca) => (praca.gosc === zywaNarz(e) && !(praca.format && zywaCzytaOkno(e, d).size && !zywaCzytaOkno(e, d).has(praca.format))) || (!!praca.format && zywaCzytaOkno(e, d).has(praca.format));
/* how a window looks at its scene: the camera, the thing in hand. It stays in this browser, for the layout goes to his other devices and a phone
   must not turn the camera on the desk (nor make a conflict of two layouts out of it: the phone in the trial of 23 Dec) */
/* <widok-pracy> (worker/praca-zywa-okna.test.mjs, WP1) */
/* A link opens a new window every time, and the window of a guest goes with the page, so a look kept only under the window's name was lost with it (24 Dec: a guest
   flew, pressed F5 and stood at the start again). The last look on a work is kept beside, for as long as somebody may be coming back to it: who comes tomorrow
   starts anew. A second window, opened to build or to film, has a look of its own and does not speak for the work */
const ZYWA_WIDOK_MS = 45 * 60000, zywaWidokPracy = (e, p) => 'praca:' + ((p.dom || p.zrodlo || {}).id || p.klucz) + ':' + ((e.gosc || {}).id || '-');
function zywaWidokZapisz(e, p, x) { zywaWidok(zywaWidokKlucz(e, p), x); if (!e.zywaPatrzy && !x.drugie && x.kamera !== true) zywaWidok(zywaWidokPracy(e, p), { t: Date.now(), w: x }); }
function zywaWidokWez(e, p) {
  const tu = zywaWidok(zywaWidokKlucz(e, p)); if (tu || e.zywaPatrzy) return tu;
  const x = zywaWidok(zywaWidokPracy(e, p)); return x && zywaGrupa(x.w) && Date.now() - x.t < ZYWA_WIDOK_MS && Date.now() >= x.t ? x.w : null;
}
let zywaWidoki = null;
function zywaWidok(k, x) {
  if (!zywaWidoki) { try { zywaWidoki = JSON.parse(localStorage.getItem('jaskinia:widoki') || '{}') || {}; } catch { zywaWidoki = {}; } } if (x === undefined) return zywaWidoki[k] || null;
  delete zywaWidoki[k]; zywaWidoki[k] = x; const l = Object.keys(zywaWidoki); for (const s of l.slice(0, Math.max(0, l.length - 120))) delete zywaWidoki[s];
  try { localStorage.setItem('jaskinia:widoki', JSON.stringify(zywaWidoki)); } catch { /* full or forbidden: the look lasts as long as the page */ } return x;
}
/* </widok-pracy> */
/* what tools say of the parts: each says its own, the tool the work opens in by itself has the first word, and all of it stays when they close */
function zywaOpisz(p, gosc, opis) {
  const k = gosc || '-'; if (opis && typeof opis === 'object' && Object.keys(opis).length) p.opisy = { ...(p.opisy || {}), [k]: opis };
  p.opis = Object.assign({}, ...Object.keys(p.opisy || {}).filter(x => x !== (p.gosc || '-')).map(x => p.opisy[x]), (p.opisy || {})[p.gosc || '-']);
}

/* ---------- the room ---------- */
const zywaRzeczPokoju = p => (p.dom && !p.dom.odlozona ? p.dom.id : p.zrodlo && !p.zrodlo.dawna ? p.zrodlo.id : null);
async function zywaDoPokoju(p, swieza = false) { // swieza: this very moment laid in the house by this tab, so its steps go in with it
  const id = zywaRzeczPokoju(p); if (!id || p.l || p.bezZapisu || p.wchodzi || typeof WebSocket !== 'function' || !hasMiejsce()) return;
  p.wchodzi = true; try { await zywaWspolna(); } catch (err) { console.error(err); return; } finally { p.wchodzi = false; }
  if (p.l || ZYWE.get(p.klucz) !== p || zywaRzeczPokoju(p) !== id) return;
  const k = zywaNoweK(), znana = p.pamiec && p.pamiec.dom, wziete = p.pamiec && p.pamiec.id === id ? await zywaWezPamiec(p) : null, pam = wziete && wziete.id === id ? wziete : null; if (p.l || ZYWE.get(p.klucz) !== p || zywaRzeczPokoju(p) !== id) return; p.pamiec = null;
  // what this browser has and the room may not: with a memory of the room, move by move; from the time before rooms, one step
  const zm = !pam && !swieza && p.dom && zywaCzeka(p.dom) ? ZS.roznica(p.dom.baza, p.dom.reka) : null, baza = p.dom ? p.dom.baza : null;
  p.u = zywaWsp.uczestnik(pam ? { zapis: pam.zapis, w: pam.w, czeka: pam.czeka, potw: Date.now() - pam.t < 864e5 ? arr(pam.potw) : [], k } : { k, zapis: p.d.zapis() });
  // what hands did here since that memory was put aside, outside the room: it goes in with it
  if (pam && znana && p.dom) { const od = p.dom.baza === znana.baza ? znana.reka : p.dom.baza, l = od === p.dom.reka ? [] : ZS.roznica(od, p.dom.reka); if (l.length) p.u.przyjmij({ baza: od, latka: l, kto: 'ja', nazwa: t('zmiany z tego urządzenia'), kiedy: Date.now() }); }
  const zapis = p.d.zapis(), wersja = p.dom ? p.dom.w : null, inny = pam && ZS.roznica(p.d.stan, p.u.stan).length > 0; p.d = p.u; p.pokojId = id; if (pam) p.brudna = true; /* taken out of the record: it goes back there with the next save, should the net not come */ if (inny) zywaZPokoju(p, [], { skad: 'wejscie' });
  p.l = zywaWsp.lacznik({ k, u: p.u, zaproszenie: miejsceJa === true ? null : zywaZaproszenie(id), gniazdo: () => new WebSocket(new URL('/api/praca/' + id, location.href).href.replace(/^http/, 'ws')),
    zasiew: () => (wersja && !zm ? { zapis, wersja } : null),
    na: {
      stan: (delta, s) => zywaZPokoju(p, delta, s),
      wszedl: d => {
        if (miejsceJa !== true) zywaJakoZaproszony(p, d); else p.l.zaproszenia('zaproszenia');
        if (p.oglada) p.u.pisze = false; p.moge = p.u.pisze; if (d.opis && typeof d.opis === 'object') { p.opisy = { ...d.opis, ...(p.opisy || {}) }; zywaOpisz(p); }
        p.razem = !!d.razem; p.agenciTu = !!d.agenci; p.punktBlad = d.punkt_blad || null; if (d.format) p.format = d.format; if (p.dom && d.punkt) { const s = p.u.potwierdzony; p.dom = { ...p.dom, w: d.punkt.wersja, baza: s, reka: s, doszly: [] }; }
        if (zm && p.moge && !p.wniesione) { p.wniesione = true; const r = p.u.przyjmij({ baza, latka: zm, kto: 'ja', nazwa: t('zmiany z tego urządzenia'), kiedy: Date.now() }); if (r.zmiana) zywaZPokoju(p, r.zmiana.latka, { skad: 'ruch', kto: 'ja', krok: r.zmiana.krok }); p.l.pchnij(); }
        for (const q of p.poczatki || []) { const pelny = zywaDopelnij(p.d.stan, q.pocz, new Set(q.znane)); if (pelny !== p.d.stan) zywaZmiana(p, ZS.roznica(p.d.stan, pelny), { samo: true, od: null }); } // what the tools open here add to a scene of somebody else
        if (p.moge && !p.tylkoScena) p.l.opis(zywaSkrotOpisu(p), p.opisy || {}, p.format); zywaGuziki(p, true); // the windows get the whole state a moment later, with what the entry changed ('wejscie')
      },
      wyszedl: () => zywaGuziki(p, true), obecni: () => zywaGuziki(p, true),
      nie: d => { if (d.spor) zywaPowiedzCofniete(p, { spor: { ...d.spor, kto: d.spor.kto === p.jaTu ? 'ja' : d.spor.kto }, krok: d.krok }); else if (d.powod) jtoast(p.nazwa + ': ' + d.powod, null, 6000); },
      punkt: d => {
        if (d.trwale && p.odlozone && !p.u.niepewne) { p.brudna = true; if (!p.tm) p.tm = setTimeout(() => zywaZapisz(p), 400); } // the house has it all written down: nothing to keep aside any more
        if (d.blad) {
          if (p.moge && d.blad !== p.punktBlad) jtoast(t('{0}: wersja w domu nie powstała — {1}', p.nazwa, d.blad), null, 12000);
          p.punktBlad = d.blad; zywaGuziki(p, true); return;
        }
        const nowa = !('trwale' in d) || (p.dom && d.wersja > p.dom.w);
        if (d.wersja && p.dom) { const s = p.u.potwierdzony; p.dom = { ...p.dom, w: d.wersja, baza: s, reka: s }; p.domT = Date.now(); p.brudna = true; }
        if (nowa && d.wersja && p.punktBlad) { p.punktBlad = null; zywaGuziki(p, true); }
      },
      gdzie: d => zywaGdzie(p, d.k + ':' + (d.o || ''), d), opis: d => { if (d.opis) { p.opisy = { ...d.opis, ...(p.opisy || {}) }; zywaOpisz(p); zywaCalosc(p); } },
      zamkniete: () => { jtoast(t('„{0}” jest teraz zamknięta dla Ciebie. To, co widzisz, zostaje w tym oknie, ale nie zmienia się już razem z domem.', p.nazwa), null, 12000); zywaGuziki(p, true); },
      silnik: () => {}, zaproszenia: d => zywaZaproszenia(p, d), odlozona: () => { if (p.tylkoScena) { p.zrodlo = { ...p.zrodlo, dawna: true }; zywaZPokojuWyjdz(p); jtoast(t('„{0}” jest w domu odłożona. Tu zostaje taka, jaka była.', p.nazwa), null, 12000); } else if (p.dom) { p.dom = { ...p.dom, odlozona: true }; zywaZPokojuWyjdz(p); jtoast(t('„{0}” jest w domu odłożona. Tu, w tej przeglądarce, zostaje i możesz budować dalej.', p.nazwa), null, 12000); } },
    } });
}
const zywaSkrotOpisu = p => { const s = JSON.stringify(p.opisy || {}); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return 'o' + h.toString(36) + s.length; };
/* what came from the room (or what the room refused) goes to every window of this page on the scene, as a change like any other */
function zywaZPokoju(p, delta, s) {
  if (s.skad === 'wejscie') { p.byl = p.d.stan; p.w++; p.ost.length = 0; zywaCalosc(p); zywaPrzejmijSceny(p); p.brudna = true; if (!p.tm) p.tm = setTimeout(() => zywaZapisz(p), 400); zywaPolaczenia(p); zywaGuziki(p, true); return; } // the whole, not a difference on top of it: a list would grow twice
  if (delta.length) {
    p.byl = p.d.stan; p.w++; p.ost.push({ w: p.w, od: null }); if (p.ost.length > 400) p.ost.splice(0, 200);
    zywaPowiedz(p, { type: 'praca-zmiana', latka: delta, kto: s.samo ? 'samo' : s.kto || 'dom', krok: s.krok ? s.krok.nazwa : null, cofa: !!s.cofa, ...(s.kiedy ? { kiedy: s.kiedy, chwila: s.chwila } : {}), ...zywaInfo(p) });
    if (!s.samo) zywaPolaczenia(p, delta, false, 0, true);
    if (s.skad === 'ruch' && !s.samo && !s.moj && s.kto && s.kto !== 'ja' && s.krok && !s.cofa) zywaPowiedzCudzy(p, s);
  }
  else if (s.kiedy && s.kiedy.length) zywaPowiedz(p, { type: 'praca-kiedy', kiedy: s.kiedy, chwila: s.chwila }); // his own move, now in the house: since when its parts are as they are
  p.brudna = true; if (!p.tm) p.tm = setTimeout(() => zywaZapisz(p), Math.max(400, (p.koszt || 0) * 20)); zywaGuziki(p); if (s.moj) p.zapisOk = Date.now(); if (typeof zapisRusz === 'function') zapisRusz(p);
}
/* somebody else did something in the work under his eyes: said once for a row of steps, with the way to take it back */
function zywaPowiedzCudzy(p, s) {
  if (p.tylkoScena || !zywaKto(p).length || Date.now() - (p.cudzyT || 0) < 6000) return; p.cudzyT = Date.now();
  jtoast(zywaImie(s.kto) + ' · ' + p.nazwa + ': ' + s.krok.nazwa + '.', p.moge ? { label: t('Cofnij'), act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { nr: s.krok.nr })) } : null, 7000);
}
const zywaImie = kto => (kto === 'ja' ? t('Ty') : kto === 'gość' || !kto ? t('gość') : String(kto).startsWith('gość:') ? kto.slice(5) + ' (' + t('gość') + ')' : rzAutor({ cechy: {}, utworzyl: kto }).imie || kto);
/* what waited in this browser for the net: one tab takes it, so that two of them do not both bring it in */
async function zywaWezPamiec(p) {
  if (p.pamiec.stad) return p.pamiec; // left behind by this very page
  const b = await zywaOtworzBaze().catch(() => null); if (!b) return p.pamiec;
  return new Promise(ok => { let x = null; try { const tx = b.transaction('prace', 'readwrite'), s = tx.objectStore('prace'), g = s.get(p.klucz); g.onsuccess = () => { const r = g.result; if (r && r.pamiec) { x = r.pamiec; s.put({ ...r, pamiec: null }); } }; tx.oncomplete = () => ok(x); tx.onerror = tx.onabort = () => ok(p.pamiec); } catch { ok(p.pamiec); } });
}
/* what waits in this browser of a work that is in a room: the moves the house has not answered, and those it has taken but not yet written down (should its room fall just then,
   nobody else remembers them). A day later the house is asked only about the first ones: it knows the numbers of the last two hundred windows, and a move from long ago must not
   come back over what stands there now. dom: how far the hands were by then, so that what is done later, outside the room, can be told apart */
function zywaPamiecPokoju(p) { return p.u.niepewne ? { id: p.pokojId, t: Date.now(), dom: p.dom ? { baza: p.dom.baza, reka: p.dom.reka } : null, ...p.u.pamiec() } : null; }
function zywaZPokojuWyjdz(p) { if (!p.l) return; p.l.zamknij(); /* first: what goes out with the closing has a number in the memory, and does not come in twice */ const x = zywaPamiecPokoju(p); p.pamiec = x && { ...x, stad: true }; p.l = null; p.d = ZS.dokument(p.u.zapis()); p.u = null; p.miejsca = null; p.znak = p.d.znak(); }
/* the work leaves its room when no window of this page holds it any more; what it has not sent yet waits in this browser */
function zywaPokojePorzadek() { for (const p of ZYWE.values()) if (p.l && !zywaKto(p).length && !p.odchodzi) p.odchodzi = setTimeout(() => { p.odchodzi = 0; if (p.l && !zywaKto(p).length) { zywaZapisz(p); zywaZPokojuWyjdz(p); } }, 4000); else if (p.odchodzi && zywaKto(p).length) { clearTimeout(p.odchodzi); p.odchodzi = 0; } else if (!p.l && zywaKto(p).length) zywaDoPokoju(p); }
setInterval(() => { zywaPokojePorzadek(); for (const p of ZYWE.values()) if (p.miejsca) { const zywi = new Set(p.l ? p.l.obecni.map(x => x.k) : []); for (const o of p.miejsca.keys()) if (!LIVE.has(o) && !zywi.has(o.split(':')[0])) { if (p.l && !o.includes(':') && !p.miejsca.get(o).cien) p.l.gdzie({ o, x: null }); zywaGdzie(p, o, null); } } }, 2500); // zamknięte okno mówi to także przez sieć: stojącego nikt już sam nie przeterminuje
/* a version in the history of the house now, not in a while: before a word that takes the work along */
async function zywaPunkt(p) {
  p.l.zaraz(); for (let i = 0; i < 40 && (p.u.czeka || !p.l.gotowe); i++) await new Promise(r => setTimeout(r, 50));
  if (!p.l.gotowe) return { ok: false, siec: true, powod: t('nie ma połączenia z domem; to, co zbudowałeś, zostaje w tej przeglądarce') };
  const byla = p.dom && p.dom.w; p.l.punkt(); await new Promise(r => { let n = 0; const z = setInterval(() => { if ((p.dom && p.dom.w !== byla) || ++n > 30) { clearInterval(z); r(); } }, 50); });
  return { ok: true, id: p.pokojId, wersja: p.dom ? p.dom.w : null, nazwa: (p.dom || p.zrodlo || {}).nazwa || p.nazwa };
}

/* ---------- who is here, and where ---------- */
function zywaGdzie(p, kto, d) { // kto: one window of somebody; d null: gone
  p.miejsca ||= new Map(); if (d && !p.miejsca.has(kto)) { const jego = [...p.miejsca.keys()].filter(x => x.split(':')[0] === kto.split(':')[0]); if (p.miejsca.size > 300 || (kto.includes(':') && jego.length >= 12)) p.miejsca.delete(jego[0] || p.miejsca.keys().next().value); } // a stranger may send as many windows as he likes; the page keeps a dozen
  if (d) p.miejsca.set(kto, { o: kto, kto: d.kto === undefined ? 'ja' : d.kto, imie: d.imie || null, pisze: d.kto === undefined ? !p.l || !!p.moge : ((p.l && p.l.obecni.find(q => q.k === kto.split(':')[0])) || {}).pisze === true, x: d.x ?? null, t: Date.now(), ...(d.cien ? { cien: true, ...(d.barwa ? { barwa: d.barwa } : {}) } : {}) }); else p.miejsca.delete(kto);
  for (const x of zywaKto(p)) if (x.zywaObecni && x.id !== kto) liveTalk(x, { type: 'praca-obecni', klucz: p.klucz, kto, gdzie: d ? p.miejsca.get(kto) : null });
}
/* <gdzie-dalej> across the net at most every 90 ms, and always the last one: where he stopped, or that he is gone. Dropped, it left a car standing where nobody drove (the trial of JV, 23 Dec) */
function zywaGdzieDalej(e, p, d) {
  if (!p.l) return; e.gdzieD = [p, d]; const ile = 90 - (Date.now() - (e.gdzieT || 0)), wyslij = () => { const [q, w] = e.gdzieD; e.gdzieZ = 0; e.gdzieT = Date.now(); if (q.l) q.l.gdzie(w); };
  if (!e.gdzieZ) { if (ile <= 0) wyslij(); else e.gdzieZ = setTimeout(wyslij, ile); }
}
/* </gdzie-dalej> */
function zywaObecniTeraz(p, bez) { const zywi = new Set(p.l ? p.l.obecni.map(x => x.k) : []); return [...(p.miejsca || new Map()).values()].filter(x => x.o !== bez && (LIVE.has(x.o) || zywi.has(x.o.split(':')[0]))); }
/* the header of a window: who else is in the scene, and whether what he does goes home */
function zywaPokojGuzik(c, p) {
  if (!p.l) return []; const inni = p.l.obecni.filter(x => x.k !== p.l.k), jest = p.l.gotowe;
  const kto = inni.map(x => (x.kto === 'ja' || (p.l.ja && x.kto === p.l.ja) ? t('Ty w innym oknie') : zywaImie(!x.kto && x.imie ? 'gość:' + x.imie : x.kto)) + (x.pisze ? '' : ' (' + t('patrzy') + ')')).join(', ');
  const tytul = !jest ? t('Bez połączenia z domem: to, co robisz, zostaje tutaj i wejdzie, gdy połączenie wróci.') : (inni.length ? t('W tej pracy są teraz też: {0}. Widzicie swoje zmiany od razu.', kto) : t('Ta praca żyje w domu. Na telefonie i u każdego, komu dasz link, jest ta sama.')) + (p.moge ? (p.punktBlad ? ' ' + t('Wersja w domu czeka: {0}', p.punktBlad) : '') : ' ' + t('Patrzysz na żywo; to, co zmienisz, zostaje tylko u Ciebie.'));
  return [h('span', { class: 'ok-pokoj' + (jest ? '' : ' nie') + (inni.length ? ' sa' : ''), role: 'status', title: tytul, 'aria-label': tytul }, h('i'), inni.length ? String(inni.length + 1) : null, p.moge || !jest ? null : h('small', { text: t('na żywo') }))];
}

/* ---------- the same scene in another tool ---------- */
/* what another window on the scene takes from this one: the tool, the work and the way of looking; the window stands beside, not on top */
const zywaStOkna = (w, p) => ({ ...(w.st.url ? { url: w.st.url, title: w.st.title, gosc: w.st.gosc } : {}), ...(w.st.praca ? { praca: w.st.praca } : {}), zywa: p.klucz, ...(p.dom ? { zywaDom: p.dom.id } : {}), ...(w.st.oglad ? { oglad: w.st.oglad } : {}) });
function zywaObok(id, type, st) {
  const gra = type === 'gra' && L.wins[id].type === 'gra', tu = L.wins[id], pin = gra ? tu.pin || store.sel : null; if (gra) st = { ...tu.st, ...st, ...(st.zywaDom ? {} : { zywaDom: undefined }), razem: undefined }; // the same game in the same version
  const nid = newWinId(); if (!commit(t('to samo obok: {0}', typeOf(L.wins[id]).name), () => { L.wins[nid] = { type, z: 1, pin, st: JSON.parse(JSON.stringify(st)) }; winBeside(id, nid, 'right', 0.5); })) return null;
  const g = (LIVE.get(id) || {}).gosc, w = g && zywaWidok(id + ':' + g.id); if (w) zywaWidok(nid + ':' + g.id, w); // the second window starts from the same look
  focusWin(nid); if (phone) phoneSwitch(nid); return nid;
}
const zywaNarzedziaDo = p => arr(guests.list).filter(g => !p.format ? false : arr(g.czyta).includes(p.format));
const zywaKamera = e => !!(e && e.hello && e.hello.umie && e.hello.umie.includes('kamera'));
function zywaInneOkna(id, p) {
  const w = L.wins[id], tu = zywaNarz(LIVE.get(id)), st = g => ({ ...zywaStOkna(w, p), ...narzedzieSt(g) });
  const inne = zywaNarzedziaDo(p).filter(g => g.id !== tu); if (!inne.length) return [];
  return [{ head: t('Otwórz to samo w…') }, ...inne.map(g => ({ label: g.okno && g.okno.nazwa || g.tytul, desc: g.opis ? lstr(g.opis, 70) : t('ta sama praca, inne okno na nią'), icon: 'copy', act: () => { rememberLive(g.url, g.tytul, null, g); zywaObok(id, typNarzedzia(g), st(g)); } })),
    ...(w.st.oglad ? [] : inne.map(g => ({ label: t('Zmień to okno na: {0}', g.okno && g.okno.nazwa || g.tytul), icon: 'reset', act: () => { rememberLive(g.url, g.tytul, null, g); commit(t('to samo w: {0}', g.tytul), () => { const x = L.wins[id]; x.type = typNarzedzia(g); x.st = st(g); }); } })))];
}
/* One more window of the same tool on the same work, with a look of its own (Jozz, 16 Oct: „jedna gra w wielu oknach, ale każde okno inna
   kamera/perspektywa”). A game that knows a camera (hello, umie: ['kamera']) stands there as one: it has no car of its own on the ground, films the
   one from the window beside, and his keys lead that car from both. A tool may ask for it itself, right after his click in it (p.drugieOkno): the same scene
   through the eyes of the one he clicked, or a car on the stand beside the car on the road (24 Dec) */
function zywaDrugie(id, kamera = false, o = {}) {
  const e = LIVE.get(id), w = L.wins[id], p = e && ZYWE.get(e.zywa); if (!p) return null;
  const widok = okno => okno + ':' + ((e.gosc || {}).id || '-'), nid = zywaObok(id, w.type, { ...zywaStOkna(w, p), razem: undefined }); if (!nid) return null;
  zywaWidok(widok(nid), { ...(zywaWidok(widok(id)) || {}), ...(kamera ? { kamera: true, kat: undefined } : {}), ...(o.widok || {}), drugie: true }); if (kamera || o.nazwa) L.wins[nid].title = winTitle(id).replace(/ · .*$/, '') + ' · ' + (o.nazwa || t('kamera')); // the camera has an angle of its own: from where he drives he sees already
  if (phone) { updateHead(nid); return nid; } // one window at a time there: the second one has the whole screen, the first one waits in the bar
  zywaDwaObok(id, nid, 0.485); focusWin(kamera ? id : nid);
  if (kamera) zywaWiaz(id, nid, t('Obok stoi druga kamera na to samo auto: ciągnij, żeby ją obrócić. Klawisze prowadzą auto z obu okien.'), null);
  return nid;
}
/* two windows that are looked at together stand in full view: one lying over the other shows neither */
function zywaDwaObok(id, nid, szer) {
  if (L.max) { L.max = null; L.lens = false; } // from a window over the whole screen the second one would stand hidden behind it
  const f = L.floats.find(x => x.id === id), g = L.floats.find(x => x.id === nid);
  // one of them stands in the grid: the free one would lie on top of it, so it gets half of that place (a tile and the island it goes to, 26 Dec); a narrow place is not halved
  if (!f !== !g) { const wolne = g ? nid : id, stoi = g ? id : nid; if (!L.tree || !hasLeaf(L.tree, stoi) || (rects.wins[stoi]?.w || 0) < 1000) return false; L.floats.splice(L.floats.findIndex(x => x.id === wolne), 1); winBeside(stoi, wolne, 'right', 0.5); afterChange(); return true; }
  // both stood here already and both are seen whole: they stay as he laid them (27 Dec: „Maluj” swapped the textures and the island over); one just opened still gets its half
  if (f && g && (LIVE.get(nid) || {}).zywa && f.w > 0.24 && g.w > 0.24 && Math.min(f.x + f.w, g.x + g.w) - Math.max(f.x, g.x) < 0.02 && [f, g].every(q => q.x > -0.02 && q.x + q.w < 1.02 && q.y > -0.02 && q.y + q.h < 1.04)) { afterChange(); return true; }
  if (f && g) { Object.assign(f, { x: 0.01, y: 0.05, w: szer, h: 0.88 }); 
    // a third window goes under the second, not over it: the one he works in keeps its half, the others share the other half
    const x = 0.015 + szer, tam = [...L.floats.filter(o => o !== f && o !== g && Math.abs(o.x - x) < 0.02 && Math.abs(o.w - szer) < 0.02 && o.y < 0.93).sort((a, b) => a.y - b.y).slice(-2), g], h = (0.88 - 0.01 * (tam.length - 1)) / tam.length; tam.forEach((o, i) => Object.assign(o, { x, y: 0.05 + i * (h + 0.01), w: szer, h })); } afterChange(); return !!(f && g);
}
/* the second window says what it can when it has loaded; then both get the same keys */
function zywaWiaz(id, nid, tak, nie, n = 0) {
  if (!L.wins[id] || !L.wins[nid]) return;
  if (wejscieUmie(LIVE.get(id)) && wejscieUmie(LIVE.get(nid))) { wejsciePrzelacz(id, nid); jtoast(tak, null, 8000); }
  else if (n < 60) setTimeout(() => zywaWiaz(id, nid, tak, nie, n + 1), 250); else if (nie) jtoast(nie, null, 8000);
}
/* </zywa-pokoj> */
document.head.append(h('style', { id: 'ok-pokoj-styl', text: `
.ok-pokoj{display:inline-flex;align-items:center;gap:4px;font-size:11px;line-height:1;color:var(--ink-3);padding:0 4px;white-space:nowrap}.ok-pokoj i{width:7px;height:7px;border-radius:50%;background:#5fbf7a;flex:none}
.ok-pokoj.sa{color:var(--ink)}.ok-pokoj.nie i{background:none;box-shadow:inset 0 0 0 1.5px var(--ink-3)}.ok-pokoj small{font-size:11px}` }));
