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
const zywaInfo = p => ({ krokow: p.d.kroki.length, cofnietych: p.d.cofniete.length, ...(p.l && !p.moge ? { patrze: true } : {}), ...(p.l && p.l.roznica ? { czas: p.l.roznica } : {}), ...(p.l && miejsceJa !== true ? { gosc: true, imie: p.l.imie || null } : {}) });
/* a game says what it waits for (no hero chosen yet: jk.podepnij, zaWczesnie), each window for itself. The panel says it only while every open window of that game waits, and not a moment after the window
   is gone: over a running game, or over none, it was not true (the second line, 26 Dec) */
const zywaCzekaNa = p => { const l = [...LIVE.values()].filter(x => x.zywa === p.klucz && x.czekaNa !== undefined); return l.length && l.every(x => x.czekaNa) ? l[0].czekaNa : null; };
function zywaCzekaInaczej(p) { if (p) for (const x of LIVE.values()) if (x.zywaPatrzy && zywaNaCo(x) === p) zywaPokaz(x); }
const zywaOpis = p => (p ? { klucz: p.klucz, nazwa: p.nazwa, stan: p.d.stan, opis: p.opis, w: p.w, format: p.format || null, ...(p.l ? { kiedy: p.l.kiedy } : {}), laczy: p.laczy.map(x => ({ id: x.id, do: x.do, od: x.od, nazwa: zywaSkad(x.od) })), ...zywaInfo(p), ...(zywaCzekaNa(p) ? { czekaNa: zywaCzekaNa(p) } : {}) }
  : { klucz: null, nazwa: null, stan: null, opis: {}, w: 0, laczy: [], krokow: 0, cofnietych: 0 });
const zywaTeraz = () => ZYWE.get(zywaReka) || null;
/* a panel („Pod ręką”, „Kroki”) goes after the hand from window to window, or stays with the work he told it to stay with; Jozz, 19 Dec: „moja
   filozofia widzi mniejsce i wartość w tych dwuch kierunkach” */
const zywaGosp = e => (typeof czyjBok === 'function' ? czyjBok(e.id) : null); // a panel that stands at a window looks at the work of that window (50b-przy-oknie.js)
const zywaPrzypieta = e => { const g = zywaGosp(e); return ZYWE.get(g ? (LIVE.get(g) || {}).zywa : ((oknoStan(e.id) || {}).st || {}).zywaPrzy) || null; };
const zywaNaCo = e => zywaPrzypieta(e) || (zywaGosp(e) ? null : zywaTeraz());
const zywaOkna = id => { const e = LIVE.get(id); return e ? ZYWE.get(e.zywa) || (e.zywaPatrzy ? zywaNaCo(e) : null) : null; };
const zywaKto = p => [...LIVE.values()].filter(x => x.zywa === p.klucz || (x.sceny && x.sceny.has(p.klucz)) || (x.zywaPatrzy && zywaNaCo(x) === p));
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
/* the places a tool moves by itself: its clock, the age of a tree. They go with the work to the house, so an agent's change is weighed against his
   hand and not against the clock (52g, zywaWpusc) */
const zywaMiejsce = o => o.s.map(k => (typeof k === 'number' ? '*' : k)).join('.');
function zywaPoszlo(p, latki, info, od, gl = 0, przyjeta = null, cicho = info.kto === 'samo') { // cicho: nobody's hand is behind it, so the house needs not hear
  const przed = p.byl; p.byl = p.d.stan; if (!cicho && latki.length) zywaRuszone(p, przed, latki, info.kto === 'połączenie');
  if (info.kto === 'samo' && p.samo.size < 60) for (const l of latki) for (const o of l) if ('b' in o && 'j' in o) p.samo.add(zywaMiejsce(o));
  for (const l of latki) { p.w++; p.ost.push({ w: p.w, od: od || null }); zywaPowiedz(p, { type: 'praca-zmiana', latka: l, ...info, ...zywaInfo(p) }, od); }
  if (p.ost.length > 400) p.ost.splice(0, 200);
  p.brudna = true; if (!p.tm) p.tm = setTimeout(() => zywaZapisz(p), Math.max(250, (p.koszt || 0) * 20)); // a heavy work is written less often, never more than a twentieth of the time
  if (typeof zapisRusz === 'function') zapisRusz(p); // the word beside the name (59i-zapisane.js)
  if (przyjeta) przyjeta(); // the tool hears that its change is in, with the number of that change, before it hears what followed from it
  if (p.l) p.l.pchnij(); // the scene is in a room: the move goes there at once
  zywaGuziki(p); zywaPolaczenia(p, latki.flat(), info.kto === 'ja' && !info.cofa, gl, cicho); if (!cicho) zywaPoruszona(p);
}
/* samo: the machine's change (a clock in the tool, a value going after another): no step, nobody takes it back. po: it came after a gesture,
   without the hand (public/praca-zywa.mjs, zmien) */
function zywaZmiana(p, l, { kto = 'ja', nazwa = '', ciag = null, od = null, gl = 0, samo = false, rola = null, po = false, przyjeta = null, cicho = samo && kto === 'ja' } = {}) {
  const pol = !p.l && !samo && kto === 'ja' ? ZS.polecenieZ(p.d.stan, l, ...Object.values(p.opisy || {})) : null; if (pol) ciag = pol; // where a figure is to go: one step, however often it is sent (in the house the room does this)
  const r = p.d.zmien({ latka: l, nazwa: nazwa || (x => zywaNazwij(p, x)), kto, kiedy: Date.now(), ciag, samo, rola, po });
  if (r) zywaPoszlo(p, [l], { kto: samo && kto === 'ja' ? 'samo' : kto, krok: r.krok && !samo ? r.krok.nazwa : null }, od, gl, przyjeta, cicho); else if (przyjeta) przyjeta();
  return r;
}
/* his Ctrl+Z takes back his steps; a step of somebody else, or one from the middle, goes by its number (the window „Kroki”) */
function zywaCofnij(p, { nr, razem, ponow } = {}) {
  const r = ponow ? p.d.ponow() : p.d.cofnij({ ...(nr !== undefined ? { nr } : { kto: 'ja' }), razem });
  if (!r || r.spor) return r;
  p.cofT = Date.now();
  for (const o of arr(r.obok)) { const [da, bierze] = (ponow ? [o && o.dodane, o && o.zabrane] : [o && o.zabrane, o && o.dodane]).map(arr); p.laczy = [...p.laczy.filter(x => !bierze.some(y => y.id === x.id)), ...da.filter(x => !p.laczy.some(y => y.id === x.id))]; }
  zywaPoszlo(p, r.latki, { kto: 'ja', krok: r.krok.nazwa, cofa: !ponow });
  if (arr(r.obok).length) zywaCalosc(p);
  return r;
}
function zywaCalosc(p) { for (const x of zywaKto(p)) liveTalk(x, { type: 'praca-calosc', ...zywaOpis(p) }); }

/* ---------- one value goes after another, across tools that know nothing of each other ----------
   A link holds: whatever moves either end, the part that follows stands where the one it follows does. Making it and breaking it are steps
   of his hand; the values it carries are the machine's. What the author said of a part (opis) is kept: a range, a choice, a step. A link remembers
   the range and step of both ends as they were when it was made: another tool opened later must not rescale it. Only the work's own tool may. */
const zywaZakres = o => !!o && Number.isFinite(o.od) && Number.isFinite(o.do) && o.do !== o.od;
const zywaMiara = (p, s) => { const o = p.opis[zywaSlowa(s)] || {}; return { od: o.od, do: o.do, krok: o.krok }; };
function zywaSkala(p, s, byla) { // the part as this link reads it
  const k = zywaSlowa(s), o = p.opis[k] || {}, swoj = ((p.opisy || {})[p.gosc || '-'] || {})[k];
  return byla && !zywaZakres(swoj) ? { ...byla, wybor: o.wybor } : o;
}
const zywaRodzaj = v => (Array.isArray(v) ? 'lista' : v === null ? 'nic' : typeof v === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) ? 'barwa' : typeof v);
function zywaWartosc(p, x, teraz) { // what the part of p may take from the one it goes after; undefined: nothing that fits
  const q = ZYWE.get(x.od.klucz), z = q && ZS.znajdz(q.d.stan, x.od.adres);
  if (!z) return undefined;
  const m = x.miara || [], a = zywaSkala(q, x.od.adres, m[0]), b = zywaSkala(p, x.do, m[1]), rodzaj = x.rodzaj || zywaRodzaj(teraz);
  let v = z.wartosc;
  if (zywaRodzaj(v) !== rodzaj && !(rodzaj === 'string' && typeof v === 'string')) return undefined;
  if (typeof v === 'number') {
    if (zywaZakres(a) && zywaZakres(b)) v = b.od + (v - a.od) / (a.do - a.od) * (b.do - b.od); // two known ranges keep the place in the range
    if (b.krok > 0) { const o = Number.isFinite(b.od) ? b.od : 0; v = +(o + Math.round((v - o) / b.krok) * b.krok).toFixed(9); }
    const [mn, mx] = zywaZakres(b) ? [Math.min(b.od, b.do), Math.max(b.od, b.do)] : [Number.isFinite(b.od) ? b.od : -Infinity, Number.isFinite(b.do) ? b.do : Infinity];
    v = Math.min(mx, Math.max(mn, v));
  }
  if (rodzaj === 'barwa' && v.length === 4) v = '#' + [...v.slice(1)].map(c => c + c).join(''); // a tool may add its own two signs of transparency
  if (Array.isArray(b.wybor) && !b.wybor.some(w => (Array.isArray(w) ? w[0] : w) === v)) return undefined;
  return v;
}
function zywaPojdz(p, x, gl, reka, cicho) {
  const c = ZS.znajdz(p.d.stan, x.do), v = c ? zywaWartosc(p, x, c.wartosc) : undefined;
  if (v === undefined || (typeof v === 'number' ? Math.abs(v - c.wartosc) < 1e-9 : ZS.rowne(v, c.wartosc))) return;
  zywaZmiana(p, [{ s: c.s, b: c.wartosc, j: v }], { kto: 'połączenie', samo: true, gl: gl + 1, cicho });
  if (reka && Date.now() - (x.mowilem || 0) > 8000) { x.mowilem = Date.now(); jtoast(t('„{0}” idzie za: {1}.', zywaCzesc(p, x.do), zywaSkad(x.od)), { label: t('Rozłącz'), act: () => zywaPolacz(p, { co: 'rozlacz', adres: x.do }) }, 7000); } // his hand moved a part that is led
}
function zywaPolaczenia(p, l = [], reka = false, gl = 0, cicho = true) {
  if (gl > 8) return;
  const wspolne = (a, b) => { const n = Math.min(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) return false; return true; };
  const rusza = x => { const z = ZS.znajdz(p.d.stan, x.od.adres); return !!z && l.some(o => wspolne(o.s, z.s)); };
  const za = [...ZYWE.values()].flatMap(q => q.laczy.filter(x => x.od.klucz === p.klucz).map(x => [q, x, rusza(x)]));
  for (const [q, x] of [...za.filter(y => y[2]), ...za.filter(y => !y[2])]) zywaPojdz(q, x, gl, reka && q === p, cicho); // what was just moved leads first: two parts that follow each other then agree on the hand
  for (const x of p.laczy) if (x.od.klucz !== p.klucz) zywaPojdz(p, x, gl, reka, cicho);
}
function zywaPolacz(p, d) {
  const c = ZS.znajdz(p.d.stan, arr(d.adres).slice(0, 64)), ad = c ? ZS.adres(p.d.stan, c.s) : arr(d.adres), ten = JSON.stringify(ad), zabrane = p.laczy.filter(x => JSON.stringify(x.do) === ten || JSON.stringify(x.do) === JSON.stringify(d.adres));
  let latka = [], dodane = [], nazwa = '';
  if (d.co === 'polacz') {
    const q = d.od && ZYWE.get(d.od.klucz), z = q && ZS.znajdz(q.d.stan, arr(d.od.adres));
    if (!z || !c) throw new Error(t('jednej z tych części już nie ma'));
    const skad = ZS.adres(q.d.stan, z.s);
    if (q === p && JSON.stringify(skad) === ten) throw new Error(t('to ta sama część'));
    const x = { id: uid('l'), do: ad, rodzaj: zywaRodzaj(c.wartosc), od: { klucz: q.klucz, adres: skad, nazwa: q.nazwa + ' · ' + zywaCzesc(q, skad) }, miara: [zywaMiara(q, skad), zywaMiara(p, ad)] }, v = zywaWartosc(p, x, c.wartosc);
    if (v === undefined) throw new Error(zywaRodzaj(z.wartosc) !== x.rodzaj ? t('to dwa różne rodzaje wartości') : t('ta część przyjmuje tylko to, co ma do wyboru'));
    if (!ZS.rowne(v, c.wartosc)) latka = [{ s: c.s, b: c.wartosc, j: v }];
    dodane = [x]; nazwa = t('{0} idzie za: {1}', zywaCzesc(p, ad), zywaSkad(x.od));
  } else if (!zabrane.length) return { laczy: zywaOpis(p).laczy };
  else nazwa = t('Rozłączone: {0}', zywaCzesc(p, zabrane[0].do));
  p.laczy = [...p.laczy.filter(x => !zabrane.includes(x)), ...dodane];
  p.d.zmien({ latka, obok: { dodane, zabrane }, kto: 'ja', nazwa, kiedy: Date.now() });
  zywaPoszlo(p, latka.length ? [latka] : [], { kto: 'ja', krok: nazwa }); zywaCalosc(p);
  return { laczy: zywaOpis(p).laczy };
}
/* One work, one motor: two windows (or two tabs) on one living world would run its clock twice. The machine of the window that spoke first
   moves the work and the others watch; the right passes on when that window is gone or has stopped ticking. A hand is never asked */
/* every tool has a clock of its own on the scene: an editor that once worked something out must not stop the life in the game */
const zywaRola = e => zywaNarz(e) || '-', zywaZegarZyje = (p, s) => !!s && zywaKto(p).some(x => x.id === s.id) && Date.now() - s.t < (s.co ? Math.max(2500, 3 * s.co) : 90000), zywaSilnikZyje = p => Object.values(p.silniki || {}).some(s => zywaZegarZyje(p, s)); // of a clock that spoke once nobody knows yet how slow it is
function zywaSilnik(p, e) {
  const rola = zywaRola(e), s = (p.silniki ||= {})[rola], t = Date.now();
  if ((s && s.id !== e.id && zywaZegarZyje(p, s)) || !(p.l ? p.l.silnik(rola) : zywaZamek(p))) return false; // in a room the house says whose clock runs the world
  p.silniki[rola] = s && s.id === e.id ? { id: e.id, t, co: Math.max(t - s.t, s.co * 0.9) } : { id: e.id, t, co: 0 };
  return true;
}
/* the fields a newer version of the tool knows and this work has not, also inside its groups. What this work was offered once and has no
   more, somebody took away on purpose, so it does not come back (the attack, 22 Dec) */
const zywaSciezki = (x, s = [], l = []) => { if (zywaGrupa(x)) for (const k of Object.keys(x)) { l.push(JSON.stringify([...s, k])); zywaSciezki(x[k], [...s, k], l); } return l; };
const zywaGrupa = x => Object.prototype.toString.call(x) === '[object Object]';
function zywaDopelnij(st, pocz, znane, s = []) {
  if (!zywaGrupa(st) || !zywaGrupa(pocz)) return st;
  let y = st;
  for (const k of Object.keys(pocz)) {
    const tu = [...s, k], v = k in st ? zywaDopelnij(st[k], pocz[k], znane, tu) : znane.has(JSON.stringify(tu)) ? undefined : pocz[k];
    if (v !== undefined && v !== st[k]) y = { ...y, [k]: v };
  }
  return y;
}
/* What a tool starts with and says of its parts. A field this work has not known yet comes in by itself and is nobody's step: when the tool opens, and in the middle of
   a ride, when another hand has just added a number to the game (p.dopisz). od: the window that has these fields already */
function zywaPola(p, tu, d, od = null) {
  const pocz = d.poczatek && typeof d.poczatek === 'object' ? d.poczatek : {}, pelny = zywaDopelnij(p.d.stan, pocz, new Set(p.znane)), nowe = pelny === p.d.stan ? null : ZS.roznica(p.d.stan, pelny);
  const znane = [...new Set([...p.znane, ...zywaSciezki(pocz)])]; // the room the work lives in may not have these fields yet (52h-pokoj.js); a call that brings nothing new must not push the first ones out
  if (!p.poczatki || znane.length > p.znane.length || nowe) p.poczatki = [...(p.poczatki || []).slice(-9), { pocz, znane: [...p.znane] }];
  p.znane = znane;
  if (nowe) zywaZmiana(p, nowe, { samo: true, od });
  zywaOpisz(p, tu, d.opis && typeof d.opis === 'object' ? d.opis : {}); if (p.l && p.moge) p.l.opis(zywaSkrotOpisu(p), p.opisy, p.format); // the scene keeps what this tool says of its parts, also when the tool is closed
}
/* A tool that only reads what another one builds (the walk over the map from the editor) has no scene of its own to begin with. Opened by its own link it stood on
   an empty one, with no way to the island (Fable's hands, 24 Dec): it opens the newest scene of the house it can read, and „Nowa praca w tym oknie” still gives a new one */
async function zywaCudza(e, d) {
  const tu = zywaNarz(e), czyta = zywaCzytaOkno(e, d); if (miejsceJa !== true || !tu || !czyta.size) return null; await praceCzytaj();
  const l = praceLista(); return l.some(p => p.gosc === tu) ? null : l.find(p => p.format && czyta.has(p.format)) || null;
}
/* ---------- which work stands in a window ----------
   The layout goes to his other tabs and devices. Until 26 Dec each of them wrote into it the name of a record of its own: the last one won, and at the next change of size the running work was taken away
   for an empty one (his recording: „Na cały ekran”, and the world began anew). Since then:
   - What lies in the house is one thing for all: the layout names it (zywaDom), and it stands in this window everywhere.
   - What does not lie there yet is only in the browser that made it, so there every device keeps its own in this window (zywaStalo). The name of such a work begins with the mark of its browser (zywaZnak): two
     tabs of one browser derive the same name from the window and never from chance, and a name from another device is seen at once as one that says nothing here. It is neither followed nor written over.
   - What runs changes under his eyes only when his hand has chosen another work in this browser, or when another thing of the house stands there now. An empty window never comes in place of a work.
   worker/praca-w-oknie.test.mjs lives the life of such a window: two tabs and a phone, thousands of days. The first shape of this (26 Dec, 17:00) had one name for all devices, and an hour later the second
   line showed the price: a work chosen on the phone from its own list was taken for the one the computer had under the same name, and the window went back to that one by itself */
const ZYWA_KEY_TU = 'jaskinia:przegladarka'; // the mark is read anew every time: two tabs that start for the first time in one moment each write one, and the last one stays. Where the browser keeps nothing, all its tabs have the same mark, too
const zywaZnak = () => { const dobry = z => /^[a-z0-9]{4}$/.test(z || ''); try { if (!dobry(localStorage.getItem(ZYWA_KEY_TU))) localStorage.setItem(ZYWA_KEY_TU, (Math.floor(Math.random() * 1679616) + 1679616).toString(36).slice(-4)); const z = localStorage.getItem(ZYWA_KEY_TU); return dobry(z) ? z : '0000'; } catch { return '0000'; } };
const zywaCzyj = k => (/^p-o[a-z0-9]{18}$/.test(k || '') ? k.slice(3, 7) === zywaZnak() : null); // true: a name from this browser; false: from another one; null: an older name, which does not say
/* What stood in a window last in this browser. One window may hold one tool after another („Gra”, „Przyrząd”), so it is remembered with what runs in it. Of a thing of the house also: at which choice in the layout it came (nr),
   and which work of this browser stood here before it (przed): when that choice is taken back with Ctrl+Z on any device, the window goes back to that work, not to an empty one and not to the thing nobody wanted */
const ZYWA_KEY_OKIEN = 'jaskinia:prace-okien', zywaPamiecOkien = () => { try { const o = JSON.parse(localStorage.getItem(ZYWA_KEY_OKIEN) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const zywaCoTu = (e, w) => (w.type === 'gra' ? w.st.zywaGra : (e.gosc || {}).id || String(e.url || '').replace(/[?#].*$/, '')), zywaOknoTu = (e, w) => e.id + '|' + zywaCoTu(e, w);
const zywaStalo = okno => { const x = zywaPamiecOkien()[okno], k = y => (ZYWA_KLUCZ.test(y || '') ? y : null); return Array.isArray(x) && k(x[0]) ? { klucz: x[0], dom: GOSC_ID.test(x[1] || '') ? x[1] : null, nr: Number(x[2]) || 0, przed: k(x[3]) } : null; };
const zywaCofnieto = (s, st) => !!(s && s.dom && s.przed && !st.zywaDom && (st.nr || 0) < s.nr); // every new choice has a later hour than the one before it, so an earlier one means a step back
function zywaPamietajOkno(okno, klucz, dom = null, nr = 0, przed = null) { // true: from now on it is remembered
  const o = zywaPamiecOkien(), x = [klucz, dom, nr, przed]; if (JSON.stringify(o[okno]) === JSON.stringify(x)) return true; delete o[okno]; o[okno] = x; for (const y of Object.keys(o).slice(0, -400)) delete o[y];
  try { localStorage.setItem(ZYWA_KEY_OKIEN, JSON.stringify(o)); return true; } catch { return false; } // full or forbidden: after a refresh this window begins its own anew, and the former work is on the list
}
/* a copy of a window (a desk made double, a saved layout brought back) shows here what the first one shows, also when the layout carries only the name his other device has for it; remapLayout, 15-store.js */
function zywaKopieOkien(nowe) {
  const o = zywaPamiecOkien(); let ile = 0; for (const [k, x] of Object.entries(o)) { const i = k.indexOf('|'), n = i > 0 && nowe[k.slice(0, i)]; if (n) { o[n + k.slice(i)] = x; ile++; } }
  if (ile) try { localStorage.setItem(ZYWA_KEY_OKIEN, JSON.stringify(o)); } catch { /* the same */ }
}
const zywaWOknie = w => { if (!w || !w.st) return null; for (const e of LIVE.values()) if (e.zywa && oknoStan(e.id) === w) return ZYWE.get(e.zywa) || null; return ZYWE.get(w.st.zywa) || null; }; // the work this window shows here; the layout may carry its name from another device
const zywaMowa = st => [st.zywa, st.zywaDom, (st.praca || {}).id, st.nr].map(x => x || '').join('|');
const zywaCzym = x => (x && ((x.dom || {}).id || (x.zrodlo && !x.zrodlo.dawna ? x.zrodlo.id : null))) || null; // the thing in the house a work is; an old version taken as a ground is not it
const zywaTaRzecz = (x, id) => zywaCzym(x) === id || !!(x && x.wDrodze && !x.dom); // or its own save is on the way to the house, and it learns its name in a moment
const zywaCos = x => !!x && (!!(x.dom || x.zrodlo) || arr((x.d || x.zapis || {}).kroki).length + arr((x.d || x.zapis || {}).cofniete).length > 0); // something of a hand, or of the house, is in it; a clock alone is nobody's work
const zywaZapis = async k => { try { return await zywaCzytaj(k); } catch { await new Promise(ok => setTimeout(ok, 250)); return zywaCzytaj(k); } }; // a browser that has once not given a record back is asked again: „there is none” would begin an empty work, or give the thing a second name
const zywaLosowy = () => 'p-' + (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20);
function zywaKluczOkna(id, nr, ...czyja) {
  let a = 0xdeadbeef, b = 0x41c6ce57; for (const z of [id, nr || 0, ...czyja].join('|')) { const k = z.codePointAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 'p-o' + zywaZnak() + (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
}
/* the record of this browser for a thing of the house: the one that holds it already, or a new one. Its name comes from the thing alone: a second window or tab gives it the same one, whoever chose it and when */
async function zywaKluczRzeczy(e, rzecz) {
  const szukaj = () => zywaKluczDomu((praceLista().find(x => x.id === rzecz) || {}).gosc || zywaNarz(e), rzecz).catch(() => null), jest = await szukaj(); if (jest) return jest;
  if (!praceLista().some(x => x.id === rzecz)) { await Promise.race([Promise.resolve(praceCzytaj()).catch(() => null), new Promise(ok => setTimeout(ok, 3000))]); const znowu = await szukaj(); if (znowu) return znowu; } // the records are kept by the tool that made them, and which one it was only the list of works says; at the start of the page it is not here yet
  const k = zywaKluczOkna('dom', 0, rzecz), x = ZYWE.get(k) || await zywaZapis(k).catch(() => ({})); return !x || zywaTaRzecz(x, rzecz) ? k : zywaLosowy();
}
/* the work of this window: from the page, from this browser, or new */
async function zywaOtworz(e, d) {
  e.zywaOtwiera = (e.zywaOtwiera || 0) + 1; e.zywaIdzie = 0;
  try { return await zywaStanOkna(e, d); } finally { e.zywaOtwiera--; const w = oknoStan(e.id); if (w) e.zywaMowa = zywaMowa(w.st); } // what the layout says now has had its answer (zywaUklad)
}
async function zywaStanOkna(e, d) {
  let byl = oknoStan(e.id); if (!byl) throw new Error(t('tego okna już nie ma'));
  // read anew every time: while the tool waits for the house, a layout from another tab puts new objects in place of these, and what was written into the old ones was lost
  const teraz = () => (byl = oknoStan(e.id) || byl), w = { get st() { return teraz().st; }, get type() { return teraz().type; }, get pin() { return teraz().pin; } };
  const pocz = d.poczatek && typeof d.poczatek === 'object' ? d.poczatek : {}; let nowa = false, klucz, p, z, zDomu, odczyt; // odczyt: a work this browser would not give back must never be written over by a new one
  const czytaj = async k => { p = ZYWE.get(k) || null; z = null; odczyt = true; if (p) return; try { z = await zywaZapis(k); } catch (err) { odczyt = err; } p = ZYWE.get(k) || null; }; // another window on the same work may have come first
  for (let raz = 0; ; raz++) {
    let zProjektu = null, sama = null; const czyjaNowa = w.st.nowaPraca; if (czyjaNowa === zywaZnak() || czyjaNowa === 1) nowa = true; /* one that another device has just begun is its own business. The mark stays until the name is written: without either, another tab, or this window begun anew, took the newest thing of the house for it */ // sama: the thing this window opens by itself, for nobody has chosen any; it goes into the layout only at the end, or it would stand there against what his hand chooses meanwhile elsewhere. The window „Gra” shows one game after another: each comes back to its own work
    if (w.type === 'gra') {
      const r = R[w.pin || store.sel], swiat = e.gosc && e.gosc.zyje && r && r.gra && r.gra.id === e.gosc.id && r.swiat;
      const g = graOkna(e) + (swiat && r.projekt ? '@' + r.projekt : ''); e.zywaGra = g; if (zywaMiejsceGry(w.st, g)) persist(); // unsaid, this change made the window „moved here”, and a minute later it won over what his hand chose on another device
      // a project whose „Zagraj” leads to a world in the house: the window opens that world, the same for everybody, unless he has chosen another work here
      const jego = (w.st.swiaty || {})[g]; if (swiat && jego && w.st.zywa === jego.klucz) { if (jego.id !== swiat.id) { delete w.st.zywa; delete w.st.zywaDom; } else if (!w.st.zywaDom) sama = jego.id; } // since then the project leads to another world; or it comes back from another game, and a device that has no record of it finds it in the house
      if (swiat && !nowa && !czyjaNowa && !w.st.zywa && !w.st.zywaDom && !w.st.praca) { sama = swiat.id; zProjektu = { g, id: swiat.id }; }
    }
    else if (!nowa && !czyjaNowa && !w.st.zywa && !w.st.zywaDom && !w.st.praca) { const przed = w.st.nr, c = await zywaCudza(e, d); if (w.st.nowaPraca || w.st.nr !== przed) continue; if (c && !w.st.zywa && !w.st.zywaDom && !w.st.praca) sama = c.id; } // while it asked for the list, his hand may have chosen
    const mowa = zywaMowa(w.st), dany = ZYWA_KLUCZ.test(w.st.zywa || '') ? w.st.zywa : null, moja = (w.st.praca || {}).moja ? w.st.praca.id : '', nazwana = w.st.zywaDom || sama || moja || ''; let rzecz = !w.st.oglad && GOSC_ID.test(nazwana) ? nazwana : null, nasza = null;
    const swoj = () => zywaKluczOkna(e.id, w.st.nr, zywaCoTu(e, w), w.st.praca ? w.st.praca.id + '@' + w.st.praca.wersja : '');
    klucz = dany || (w.st.oglad ? zywaLosowy() : swoj()); zDomu = undefined; await czytaj(klucz); // what he only looks at belongs to this card alone, and every look is a new one
    // a work of another device that does not lie in the house, or one it has just begun and not named yet: here this window keeps what it had, or begins its own. The name in the layout stays as it is
    const obca = !rzecz && !w.st.oglad && (dany ? odczyt === true && !p && !z && zywaCzyj(dany) !== true : !!czyjaNowa && !nowa);
    if (obca) { let s = w.st.praca ? null : zywaStalo(zywaOknoTu(e, w)); if (zywaCofnieto(s, w.st)) s = { klucz: s.przed, dom: null }; klucz = swoj(); if (s && s.klucz !== dany) { await czytaj(s.klucz); if (p || z || odczyt !== true || s.dom || zywaCzyj(s.klucz)) { klucz = s.klucz; rzecz = nasza = s.dom; } } if (s?.klucz !== klucz) await czytaj(klucz); }
    // the thing of the house has another name in this browser, or none yet: the key in the layout is the name in the browser that wrote it. Here something else may lie under it (his phone had begun an empty work
    // in this window before the computer left its own in the house), and that one stays as it is
    if (rzecz && odczyt === true && !zywaTaRzecz(p || z, rzecz) && !(p && zywaTaRzecz(await zywaZapis(klucz).catch(() => null), rzecz))) { const k = await zywaKluczRzeczy(e, rzecz); if (k !== klucz) { klucz = k; await czytaj(k); } }
    // a name this window gives itself, and the browser will not look under it, or what lies there this tool no longer reads: a new work has nothing to lose under a name nobody knows
    if (klucz !== dany && (odczyt !== true || (!rzecz && (p || z) && !zywaUmie(e, d, p || { gosc: z.gosc ?? zywaNarz(e), format: z.format })))) { klucz = zywaLosowy(); p = z = null; odczyt = true; }
    // a work this browser has never seen: another device of his left it in the house, or he opened a version from there
    if (!p && !z && odczyt === true) { zDomu = await zywaStanZDomu(sama || nasza ? { st: { ...w.st, zywaDom: sama || nasza } } : w, e, d); if (zDomu) z = await zywaZapis(klucz).catch(() => null); /* while the house was answering, another tab may have opened it and put a block down */ p = ZYWE.get(klucz) || null; }
    if (zywaMowa(w.st) !== mowa && raz < 4 && oknoStan(e.id)) continue; // the layout says something else by now (his other device has just chosen another work): so the answer is another one, too
    if (!dany && !obca) { w.st.zywa = klucz; delete w.st.nowaPraca; if (sama) w.st.zywaDom = sama; if (zProjektu) w.st.swiaty = { ...(w.st.swiaty || {}), [zProjektu.g]: { id: zProjektu.id, klucz } }; persist(); }
    break;
  }
  if (odczyt !== true) { zywaNieOdczytana(e, odczyt); odczyt = false; } else if (!p && zDomu === null) { odczyt = false; zywaNiePrzyszla(e); }
  const tu = zywaNarz(e); if ((p || z) && !zywaUmie(e, d, p || { gosc: z.gosc ?? tu, format: z.format })) throw new Error(t('to narzędzie nie umie otworzyć tej pracy'));
  if (!p) {
    p = { klucz, d: ZS.dokument(z ? z.zapis : { stan: zDomu ? zDomu.stan : pocz }), w: 1, ost: [], laczy: z ? arr(z.laczy) : [], znane: z ? arr(z.znane) : zDomu ? arr(zDomu.bez) : zywaSciezki(pocz), samo: new Set(arr((z || zDomu || {}).samo)), dom: z ? z.dom || null : zDomu ? zDomu.dom || null : null, zrodlo: z ? z.zrodlo || null : zDomu ? zDomu.zrodlo || null : null, wDrodze: z ? z.wDrodze || null : null, opis: {}, opisy: z ? z.opisy || {} : {}, nazwa: '', gosc: z ? z.gosc ?? tu : zDomu ? zDomu.gosc : tu, format: zywaFormat(z ? z.format : zDomu ? zDomu.format : null) || (!z && !zDomu ? zywaFormat(d.format) : null), pamiec: z ? z.pamiec || null : null, tm: 0, brudna: false, bezZapisu: !odczyt, cofT: 0, kiedy: z ? z.kiedy : 0 };
    p.znak = p.d.znak(); p.byl = p.d.stan; ZYWE.set(klucz, p);
  }
  delete e.czekaNa; // a game begun anew says itself whether it still waits for something
  if (!p.format && p.gosc === tu) p.format = zywaFormat(d.format); // a tool that has learned to say the shape of its works says it for the old ones too
  p.oglada = !!w.st.oglad; zywaPola(p, tu, d, e.id); p.nazwa = lstr(p.d.stan && p.d.stan.nazwa, 40) || lstr((p.dom || p.zrodlo || {}).nazwa, 40) || lstr(d.nazwa, 40) || winTitle(e.id); e.zywa = klucz; e.zywaNr = w.st.nr || 0;
  zywaPolaczeniaNowej(p); zywaGuziki(p);
  for (const x of LIVE.values()) if (x.zywaPatrzy && zywaPrzypieta(x) === p) zywaPokaz(x); // a panel that stays with this work waited for it
  if (p.dom && w.st.zywaDom !== p.dom.id && (w.st.zywaDom || w.st.zywa === klucz)) { w.st.zywaDom = p.dom.id; persist(); } // his other devices open the same work; to a name from another device this one has nothing to add
  if (!w.st.oglad && !p.bezZapisu) {
    const okno = zywaOknoTu(e, w), dawna = zywaStalo(okno), dom = (p.dom || {}).id || null, ta = !!dawna && dawna.klucz === klucz && dawna.dom === dom, przed = !dom || !dawna ? null : ta || dawna.dom ? dawna.przed : dawna.klucz;
    const nr = ta && !w.st.zywaDom ? dawna.nr : w.st.nr || 0; e.zywaStanelo = { klucz, dom, nr, przed }; // also in the page itself: the memory is one for all tabs, and another tab may have gone on by the time this one looks
    if (zywaPamietajOkno(okno, klucz, dom, nr, przed) && dawna && dawna.klucz !== klucz && !dawna.dom && w.st.zywaDom && zywaCzyj(w.st.zywa) === false) zywaOddaj(e, dawna.klucz);
  }
  if (p.dom || p.wDrodze) zywaSluchajDomu(200); // what agents did while this work was closed comes in now
  zywaDoPokoju(p).then(() => { if (!p.l) zywaPrzejmijSceny(p); else setTimeout(() => zywaPrzejmijSceny(p), 2500); }); // in a room it takes the scenes over when it is as fresh as they are (52h, wejscie)
  if (typeof pasekAdresu === 'function') pasekAdresu(); // the bar names the work, not only the tool (59a-linki.js)
  return p;
}
/* A second scene in one window (24 Dec): the car stands on the map that is being built in the window beside it (Jozz: one map, and every game reads it in its own way).
   The window hears that scene live and may say where in it it is; it is changed where it is built. Opened here by another window it is the same document, so a block put
   down there is here at once; otherwise it comes through its room, and nothing of it is kept in this browser. e.sceny: the work → the frame that asked for it */
async function zywaScena(e, id, ramka) {
  if (!guestPath(e.url)) throw new Error(t('na cudze prace patrzy tylko okno z tego domu'));
  if (typeof id !== 'string' || !GOSC_ID.test(id)) throw new Error(t('scena: podaj id pracy, która leży w domu'));
  const jest = () => { const l = [...ZYWE.values()].filter(x => zywaRzeczPokoju(x) === id && !x.oglada); return l.find(x => !x.tylkoScena) || l[0]; }; let p = jest();
  if (!p) {
    const r = await pracaPelna(id, null) || await new Promise(ok => setTimeout(ok, 900)).then(() => pracaPelna(id, null)), c = r && r.cechy; if (!c || !c.stan || typeof c.stan !== 'object') throw new Error(t('dom nie oddał teraz tej sceny')); p = jest(); // another window may have asked for it meanwhile
    if (!p) {
      const klucz = 'p-' + (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20), tu = typeof c.gosc === 'string' ? c.gosc : null;
      p = { klucz, tylkoScena: true, d: ZS.dokument({ stan: c.stan }), w: 1, ost: [], laczy: [], znane: [], samo: new Set(arr(c.samo).filter(s => typeof s === 'string')), dom: null, zrodlo: { id: r.id, w: r.wersja, nazwa: lstr(c.nazwa, 80) }, wDrodze: null, opis: {}, opisy: {}, nazwa: lstr(c.stan.nazwa, 40) || lstr(c.nazwa, 40), gosc: tu, format: zywaFormat(c.format), pamiec: null, tm: 0, brudna: false, bezZapisu: false, cofT: 0, kiedy: 0 };
      p.znak = p.d.znak(); p.byl = p.d.stan; ZYWE.set(klucz, p);
    }
  }
  if (!(e.sceny ||= new Map()).has(p.klucz) && e.sceny.size >= 8) throw new Error(t('najwyżej 8 scen naraz w jednym oknie; zamknij te, których już nie potrzebujesz: scena.zamknij()'));
  e.sceny.set(p.klucz, ramka || e.frame); zywaDoPokoju(p); return p;
}
/* The work that stood here only as a scene of some game has just been opened to build: from now on both look at one document, so what he puts down is under the wheels
   without going through the net. The game hears the new name of the same scene (praca-klucz) */
function zywaPrzejmijSceny(p, proba = 0) {
  const id = zywaRzeczPokoju(p); if (!id || p.oglada || p.tylkoScena || ZYWE.get(p.klucz) !== p) return;
  // a block taken off this very moment is still on its way to the house: the scene waits for it, or it would come back without a word (Fable, 24 Dec); after three seconds it goes over by hand
  const wDrodze = q => q.tylkoScena && zywaRzeczPokoju(q) === id && q.l && q.u && q.u.czeka > 0; if ([...ZYWE.values()].some(wDrodze)) { if (proba < 20) { setTimeout(() => zywaPrzejmijSceny(p, proba + 1), 150); return; } for (const q of ZYWE.values()) if (wDrodze(q)) { const l = ZS.roznica(q.u.potwierdzony, q.u.stan); if (l.length) zywaZmiana(p, l, { nazwa: (q.d.kroki[q.d.kroki.length - 1] || {}).nazwa || '' }); } }
  for (const q of [...ZYWE.values()]) {
    if (!q.tylkoScena || zywaRzeczPokoju(q) !== id) continue;
    for (const x of LIVE.values()) if (x.sceny && x.sceny.has(q.klucz)) { const f = x.sceny.get(q.klucz); x.sceny.delete(q.klucz); x.sceny.set(p.klucz, f); liveTalk(x, { type: 'praca-klucz', z: q.klucz, ...zywaOpis(p) }); }
    if (q.l) zywaZPokojuWyjdz(q); clearTimeout(q.tm); ZYWE.delete(q.klucz);
  }
}
/* what is kept of a work in this browser */
const zywaRekord = (p, kiedy) => ({ klucz: p.klucz, gosc: p.gosc, nazwa: p.nazwa, laczy: p.laczy, znane: p.znane, samo: [...p.samo], zapis: p.d.zapis(), dom: p.dom || null, zrodlo: p.zrodlo || null, wDrodze: p.wDrodze || null, format: p.format || null, opisy: p.opisy || {}, pamiec: p.l ? zywaPamiecPokoju(p) : p.pamiec ? { ...p.pamiec, stad: undefined } : null, kiedy });
/* a work that just came takes the values it goes after, and gives its own to those that go after it */
function zywaPolaczeniaNowej(p) { for (const x of p.laczy) { const q = ZYWE.get(x.od.klucz); if (q && q !== p) zywaPolaczenia(q); } zywaPolaczenia(p); }
/* Ctrl+Z and Ctrl+Y come from a hand one at a time, and the browser itself says that a hand has just pressed something (userActivation, a few seconds, a press in
   a frame counts here too). A tool may only ask: after one click in its window it wound the whole layout of the owner back, its own window with it (Fable,
   24 Dec). Five in five seconds pass, the same count as for keys a tool makes up (oknoKlawisz, 52d); the rest waits for his hand on Jaskinia itself */
function zywaCofaReka(e) {
  const a = typeof navigator === 'object' && navigator.userActivation; if (a && !a.isActive) return false;
  const teraz = Date.now(), c = (e.cofa = (e.cofa || []).filter(x => teraz - x < 5000)); if (c.length < 5) { c.push(teraz); return true; }
  if (!e.cofaT || teraz - e.cofaT > 5000) { e.cofaT = teraz; jtoast(t('Dalej cofaj w samej Jaskini: kliknij jej pasek u góry i Ctrl+Z.')); } return false;
}
/* A step that lies in the work this very window has open is not counted: a tool may write there anything as it is, and a man who paints goes back twenty strokes at once
   (somebody else's hand, 25 Dec: every second quick Ctrl+Z in the textures was lost) */
const zywaNacisniete = () => { const a = typeof navigator === 'object' && navigator.userActivation; return !a || a.isActive; }, zywaWSwojej = (e, ponow) => { const k = zywaKolej(ponow); return !!k && !!e.zywa && k.p.klucz === e.zywa && zywaNacisniete(); };
/* What a tool opens right after his click moves his layout, and the stamp of a hand lasts as long as the browser remembers the click (about five seconds, every word of
   the tool renews it), so it cannot tell one click from two. One window in two and a half seconds then, three in fifteen (the second eyes, 24 Dec) */
function zywaWolnoOtworzyc(e) {
  const teraz = Date.now(), l = (e.otwieralo = (e.otwieralo || []).filter(x => teraz - x < 15000)); if (!rekaWOknie(e) || l.length >= 3 || (l.length && teraz - l[l.length - 1] < 2500)) return false;
  l.push(teraz); return true;
}
/* a change that came from a window goes into the work it names */
function zywaPrzyjmij(p, e, d, odp, po = null) {
  if (p.ost.some(x => x.w > d.w && x.od !== e.id) || !(d.w <= p.w) || d.w < p.w - 190) { odp(true, { nieaktualne: true }); return; }
  if (!Array.isArray(d.latka) || !d.latka.length || !d.latka.every(o => o && Array.isArray(o.s) && o.s.length < 65 && o.s.every(k => typeof k === 'string' || Number.isInteger(k)))) { odp(false, t('zła łatka')); return; }
  if (d.samo === true && !zywaSilnik(p, e)) { odp(true, { nieSilnik: true }); return; }
  const r = zywaZmiana(p, d.latka, { samo: d.samo === true, rola: d.samo === true ? zywaRola(e) : null, po: d.po === true, nazwa: lstr(d.nazwa, 60), ciag: typeof d.ciag === 'string' ? e.id + ':' + d.ciag.slice(0, 40) : null, od: e.id, przyjeta: () => odp(true, { w: p.w, ...zywaInfo(p) }) });
  if (po) po(r);
}
/* A machine that changes the world it stands on (24 Dec 2026). A game reads the map from the house, and until today it could only read it: a hook could take a crate and
   never a block of the island. Now a tool that reads this format may ask for the second scene with zmieniam: true, and what he does with his hand in that window goes into
   the map as his own step: the editor beside shows the hole, the house keeps it, and Ctrl+Z in the car puts the block back. Never the clock of a game by itself, never
   where he only looks. What the window did in a second scene it remembers here, so that Ctrl+Z takes back the later of the two and never a step made in the editor */
const zywaUmiar = e => { const teraz = Date.now(), l = (e.wSceniePo = (e.wSceniePo || []).filter(x => teraz - x < 10e3)); if (l.length >= 6) return false; l.push(teraz); return true; }; // what comes a moment after the key (a block that has fallen) is still his; the clock of a game writing on and on after one click is not (Fable, 24 Dec)
const zywaTenKrok = x => k => (x.i ? k.i === x.i : k.nr === x.nr);
function zywaWScenie(e, p, k) { const l = (e.wScenach ||= []), x = l.find(y => y.klucz === p.klucz && !y.cofT && zywaTenKrok(y)(k)); if (x) return; for (let i = l.length; i--;) if (l[i].cofT) l.splice(i, 1); l.push({ klucz: p.klucz, rzecz: zywaRzeczPokoju(p), i: k.i || null, nr: k.nr }); if (l.length > 60) l.shift(); }
function zywaKrokSceny(e, ponow) { // the last one that still stands, or the last one taken back
  const l = ((e && e.wScenach) || []).filter(x => !!x.cofT === ponow).sort((a, b) => (ponow ? a.cofT - b.cofT : 0));
  for (const x of l.reverse()) { const q = ZYWE.get(x.klucz) || [...ZYWE.values()].find(y => zywaRzeczPokoju(y) === x.rzecz), k = q && (ponow ? q.d.cofniete : q.d.kroki).find(zywaTenKrok(x)); if (k && (!ponow || q.d.cofniete.filter(y => y.kto === k.kto).pop() === k || zywaTenKrok(x)(q.d.cofniete[q.d.cofniete.length - 1]))) return { x, p: q, krok: k, t: ponow ? x.cofT : k.kiedy }; }
  return null;
}
/* what a tool asks; the answer goes back under its question */
async function zywaWiadomosc(e, d) {
  const odp = (ok, x) => { if (d.id !== undefined) liveTalk(e, ok ? { type: 'result', id: d.id, ok: true, data: x ?? null } : { type: 'result', id: d.id, ok: false, error: String(x) }); };
  try {
    await zywaSerce();
    const e0 = LIVE.get(e.id);
    if (!e0) return;
    if (d.co === 'dotyk') { if (rekaTu(e0) && !rekaPrzyszla(e0)) zywaFokus(e.id); return; } // his hand went from one frame straight to another (52-przyrzady.js)
    if (d.co === 'obok') { if (e0.zywaPatrzy) { e0.zywaObokChce = true; e0.zywaObokK = null; } odp(true); return; } // a panel that can show two works at once (52k-obok.js)
    if (d.co === 'otworz') {
      if (d.ktora === 'pod-reka') { if (!guestPath(e0.url)) throw new Error(t('na cudze prace patrzy tylko okno z tego domu')); /* a page from elsewhere could carry them away */ e0.zywaPatrzy = true; odp(true, zywaPatrzOpis(e0)); return; }
      if (d.scena !== null && d.scena !== undefined) {
        const q = await zywaScena(e0, d.scena, e.frame), zmieniam = d.zmieniam === true && zywaCzytaOkno(e0, d).has(q.format); if (zmieniam) (e0.zmienia ||= new Set()).add(d.scena);
        odp(true, { ...zywaOpis(q), okno: e.id, zmieniam }); return;
      }
      await czyjaGra(e0, d); const p = await zywaOtworz(e0, d);
      odp(true, { ...zywaOpis(p), okno: e.id, widok: zywaWidokWez(e0, p) }); // okno: the name others see this window under (praca-obecni)
      if (L.focus === e.id) zywaFokus(e.id); else if (!zywaReka || p.klucz === zywaOstatnia) zywaFokus(e.id, true); // after a reload the panel looks where it looked
      return;
    }
    const p = ZYWE.get(d.klucz), scena = !!p && e0.zywa !== p.klucz && !!e0.sceny && e0.sceny.has(p.klucz); // only a work this window holds or looks at
    if (scena) { // a second scene: read, and where in it this window is
      if (d.co === 'stan') odp(true, zywaOpis(p));
      else if (d.co === 'gdzie') { if (JSON.stringify(d.gdzie ?? null).length < 900) { zywaGdzie(p, e.id, { x: d.gdzie }); zywaGdzieDalej(((e0.sceneGdzie ||= {})[p.klucz] ||= {}), p, { o: e.id, x: d.gdzie }); } odp(true); }
      else if (d.co === 'zamknij') { e0.sceny.delete(p.klucz); e0.zmienia?.delete(zywaRzeczPokoju(p)); zywaGdzie(p, e.id, null); zywaGdzieDalej(((e0.sceneGdzie ||= {})[p.klucz] ||= {}), p, { o: e.id, x: null }); odp(true); }
      else if (d.co === 'obecni') { e0.zywaObecni = true; odp(true, zywaObecniTeraz(p, e.id)); }
      else if (d.co === 'zmien' && e0.zmienia && e0.zmienia.has(zywaRzeczPokoju(p))) {
        const nie = d.samo === true ? t('cudzą scenę zmienia ręka, nie zegar gry') : !rekaNiedawno(e0) ? t('cudzą scenę zmienia tylko to, co właśnie kliknięto albo naciśnięto w tym oknie') : (p.l ? !p.moge : p.tylkoScena) ? t('„{0}” jest tu tylko do patrzenia', p.nazwa) : p.l && !p.l.gotowe ? t('nie ma teraz połączenia z domem, więc „{0}” się nie zmieni', p.nazwa) : d.po === true && !zywaUmiar(e0) ? t('za często') : '';
        if (nie) odp(false, nie); else zywaPrzyjmij(p, e0, d, odp, r => { if (r && r.krok) { zywaWScenie(e0, p, r.krok); updateUndoUI(); } });
      }
      else odp(false, t('ta scena stoi w tym oknie do czytania; zmienia się ją tam, gdzie się ją buduje'));
      return;
    }
    if (!p || (e0.zywa !== p.klucz && !(e0.zywaPatrzy && zywaNaCo(e0) === p))) {
      if (d.co === 'zmien') odp(true, { nieaktualne: true });
      else if (d.co === 'stan' && e0.zywaPatrzy) odp(true, zywaOpis(zywaNaCo(e0)));
      else odp(false, t('to okno nie trzyma takiej pracy'));
      return;
    }
    if (d.co === 'stan') odp(true, zywaOpis(p));
    else if (d.co === 'dopisz') {
      if (e0.zywa !== p.klucz) { odp(false, t('to okno nie trzyma takiej pracy')); return; } // a panel looks at the work of another tool and says nothing of its parts
      zywaPola(p, zywaNarz(e0), d); odp(true, { opis: p.opis }); for (const x of LIVE.values()) if (x.zywaPatrzy && zywaNaCo(x) === p) zywaPokaz(x); // the sliders of the new numbers stand beside the ride at once
    }
    else if (d.co === 'czeka') { if (e0.zywa === p.klucz) { const przed = zywaCzekaNa(p); e0.czekaNa = lstr(d.na, 140) || null; if (zywaCzekaNa(p) !== przed) zywaCzekaInaczej(p); } odp(true); } // the game has no hero yet, and says so above its sliders
    else if (d.co === 'widok') { const x = d.widok; if (oknoStan(e.id) && zywaGrupa(x) && JSON.stringify(x).length < 4000) zywaWidokZapisz(e0, p, x); odp(true); }
    else if (d.co === 'gdzie') { if (JSON.stringify(d.gdzie ?? null).length < 900) { zywaGdzie(p, e.id, { x: d.gdzie }); zywaGdzieDalej(e0, p, { o: e.id, x: d.gdzie }); if (typeof zywaGdzieObok === 'function') zywaGdzieObok(e0, p, d.gdzie); } odp(true); }
    else if (d.co === 'drugie') {
      const w = zywaGrupa(d.widok) && JSON.stringify(d.widok).length < 4000 ? d.widok : null;
      if (e0.zywa !== p.klucz || !zywaWolnoOtworzyc(e0)) odp(false, t('drugie okno otwiera tylko kliknięcie w tym oknie')); else odp(true, { okno: zywaDrugie(e.id, false, { widok: w, nazwa: lstr(d.nazwa, 40) }) });
    }
    else if (d.co === 'obecni') { e0.zywaObecni = true; odp(true, zywaObecniTeraz(p, e.id)); }
    else if (d.co === 'silnik') odp(true, zywaSilnik(p, e));
    else if (d.co === 'zostaw') { // a button of the tool that needs its work in the house („Na wyspę”: another tool reads it from there), and says so; the same leaving as the button in the head of the window, only where his hand already is (Opus of the chat, 26 Dec)
      if (e0.zywa !== p.klucz || !rekaWOknie(e0)) odp(false, t('zostawia tylko kliknięcie w tym oknie'));
      else if (p.dom && !p.dom.odlozona) odp(true, { id: p.dom.id, nazwa: p.dom.nazwa });
      else { const r = await zywaZostaw(e.id); if (r && r.ok) { e0.rekaT = Date.now(); odp(true, { id: r.id, nazwa: r.nazwa }); } else odp(false, (r && r.powod) || t('tej pracy nie da się teraz zostawić')); } // what he clicked for comes after it, so the click still counts
    }
    else if (d.co === 'losuj' && e0.zywaPatrzy) odp(true, zywaLosuj(p, d));
    else if (d.co === 'zestaw' && e0.zywaPatrzy) odp(true, zywaZestaw(p, d.nr, d.odloz === true));
    else if (d.co === 'warianty' && e0.zywaPatrzy && !rekaWOknie(e)) odp(false, t('cztery okna otwiera tylko kliknięcie w tym panelu')); // it opens windows and moves his layout, so a tool cannot do it by itself (Fable, 24 Dec)
    else if (d.co === 'warianty' && e0.zywaPatrzy) { const g = zywaGosp(e0) || ([...LIVE.values()].find(x => x.zywa === p.klucz) || {}).id; odp(true, g ? await zywaWarianty(g, d) : false); }
    else if (d.co === 'zmien') {
      zywaPrzyjmij(p, e, d, odp);
    } else if (d.klawisz === true && (d.co === 'cofnij' || d.co === 'ponow')) { // Ctrl+Z pressed in a game that has an address of its own: the same key as anywhere else, so a panel moved a moment ago goes back before an older step of the work
      const ponow = d.co === 'ponow'; if (oknoMaKlawisze(e0) && !(!ponow && L.focus === e0.id && poczatekPracy()) && (zywaWSwojej(e0, ponow) || zywaCofaReka(e0)) && !zywaKlawisz(ponow)) (ponow ? redo : cofnijKlawiszem)(); odp(true, null);
    } else if (d.co === 'cofnij' || d.co === 'ponow') {
      const r = zywaCofnij(p, { nr: Number.isInteger(d.nr) ? d.nr : undefined, razem: d.razem === true, ponow: d.co === 'ponow' });
      if (r && r.spor && typeof zywaPowiedzCofniete === 'function') zywaPowiedzCofniete(p, r, d.co === 'ponow'); // Ctrl+Z pressed in a tool and held back: he hears why, with „Cofnij oba”, as from the arrow above it (Fable, 24 Dec: the editor was silent)
      odp(true, r ? { krok: r.krok, spor: r.spor || null } : null);
    } else if (d.co === 'kroki') { const imie = l => l.map(k => (k.kto && k.kto !== 'ja' ? { ...k, kto: zywaImie(k.kto) } : k)); odp(true, { kroki: imie(p.d.kroki), cofniete: imie(p.d.cofniete) }); }
    else if (d.co === 'polacz' || d.co === 'rozlacz') odp(true, zywaPolacz(p, d));
    else odp(false, t('praca: co = {0}', 'otworz | stan | zmien | cofnij | ponow | kroki | zostaw | polacz | rozlacz'));
  } catch (err) { odp(false, (err && err.message) || err); }
}
/* a panel looks at many works: how it looks at each (what is folded, what the dice leave alone) belongs to that work and outlives the panel itself */
const zywaWidokKlucz = (e, p) => (e.zywaPatrzy ? 'patrzy:' + p.klucz : e.id) + ':' + ((e.gosc || {}).id || '-');
const zywaPatrzOpis = e => { const p = zywaNaCo(e); return { ...zywaOpis(p), widok: p ? zywaWidok(zywaWidokKlucz(e, p)) : null, reka: zywaGosp(e) ? null : zywaBezSuwakow(p) }; };
/* Jozz, 25 Dec, beside a Coopege without a work: „pod ręką (…) wykrywa coopege i są suwaki, ale gra nie reaguje na zmiany”. They were the sliders of another Coopege. A panel that
   goes after the hand says so when the game under the hand has none; the work it shows stays, for he may have gone to that game only for a moment */
let graBezPracy = null;
function zywaBezSuwakow(p) { const e = graBezPracy && LIVE.get(graBezPracy); return e && L.wins[graBezPracy] && !e.zywa ? { nazwa: liveName(e).slice(0, 60), otwarta: !!p && [...LIVE.values()].some(x => x.zywa === p.klucz) } : null; }
function zywaRekaWGrze(id, e) { // the last game he touched, when it holds no work; a list or a talk he touches on the way changes nothing
  const bez = e && e.zywa ? null : e && !e.zywaPatrzy && postojGra(e) ? id : graBezPracy; if (bez === graBezPracy) return; graBezPracy = bez;
  for (const x of LIVE.values()) if (x.zywaPatrzy && !zywaGosp(x)) zywaPokaz(x); // one that stays with its work says it too: carried off a window it lies beside whatever he plays next
}
/* the project in the bar goes after the game he plays: its card, „Zagraj” and N then speak of this one (Opus czatu, 24 Dec). Where another game window follows the project of the bar it stays,
   because that window would start another game under him */
function zywaProjektGry(id, e) {
  const w = L.wins[id]; if (!w || !e) return; const n = w.type === 'gra' ? w.pin : e.gosc && !e.okno ? Object.keys(R).find(k => R[k].gra && R[k].gra.id === e.gosc.id) : null;
  if (n && R[n] && store.sel !== n && !allIds().some(x => x !== id && L.wins[x].type === 'gra' && !L.wins[x].pin)) select(n);
}
function zywaPokaz(e) { liveTalk(e, { type: 'praca-inna', ...zywaPatrzOpis(e) }); zywaGuzik(e.id); }
/* which work is under the hand: the last window he touched that holds one; a panel looking at it is no work itself */
function zywaFokus(id, sama) { // sama: nobody touched it, the page chose it for want of a better one
  const e = LIVE.get(id); if (!sama) { zywaRekaWGrze(id, e); zywaProjektGry(id, e); }
  if (!e || !e.zywa || !ZYWE.has(e.zywa) || e.zywa === zywaReka) return;
  zywaReka = e.zywa; if (!sama) { zywaOstatnia = zywaReka; zywaPamietajReke(); }
  for (const x of LIVE.values()) if (x.zywaPatrzy && !zywaPrzypieta(x) && !zywaGosp(x)) zywaPokaz(x);
}
/* on another device a thing of the house has been put into this window, and here stood something of his hand that lies nowhere else: it stays on the list, and one click gives it back */
async function zywaOddaj(e, klucz) {
  const z = ZYWE.get(klucz) || await zywaZapis(klucz).catch(() => null); if (document.hidden) await new Promise(ok => document.addEventListener('visibilitychange', ok, { once: true })); // a phone says it when he takes it into his hand
  const p = ZYWE.get(e.zywa); if (!zywaCos(z) || z.dom || !p || !p.dom || LIVE.get(e.id) !== e || e.zywa === klucz || !zywaUmie(e, {}, { gosc: z.gosc ?? zywaNarz(e), format: z.format })) return;
  jtoast(t('Tu stoi teraz „{0}” z Jaskini. Co było w tym oknie na tym urządzeniu, leży na liście prac.', p.nazwa), { label: t('Wróć do tamtej'), act: () => zywaWstaw(e.id, klucz) }, 12000);
}
/* a new version of the tool took the place of the old one: it hears the whole work, for he may have moved it meanwhile */
function zywaPoPodmianie(e, czeka) {
  const p = ZYWE.get(e.zywa);
  if (p) liveTalk(e, { type: 'praca-calosc', ...zywaOpis(p) }); else if (e.zywaPatrzy) zywaPokaz(e);
  for (const k of (e.sceny || new Map()).keys()) { const q = ZYWE.get(k); if (q) liveTalk(e, { type: 'praca-calosc', ...zywaOpis(q) }); }
  for (const d of (czeka || [])) zywaWiadomosc(e, d); // what it wrote at its start, while it still waited hidden
}
/* The layout says something else of the work in this window than it did when it was opened (zywaMowa). His hand has chosen another one in this browser, or Ctrl+Z has: the window goes there. So it does when
   another thing of the house stands there now. The rest is what other devices have of their own, and here nothing moves. A name from this browser that is lost, or under which only an empty work of another tab
   lies, is noise: what runs stays, and its name goes back into the layout, once for each such name, or two pages would go on correcting each other. While the tool is just opening its work, the opening itself
   looks at the layout again */
function zywaUklad(e, st) {
  if (e.zywaPatrzy && st && (st.zywaPrzy || null) !== (e.zywaPrzy || null)) { e.zywaPrzy = st.zywaPrzy || null; zywaPokaz(e); }
  if (!e.zywa || !st || LIVE.get(e.id) !== e || e.zywaOtwiera || Date.now() - (e.zywaIdzie || 0) < 10000) return; // a tool on its way asks for its work itself, and hears what the layout says then
  const p = ZYWE.get(e.zywa), tu = ((p || {}).dom || {}).id || null, ma = st.zywa || null, da = st.zywaDom || null, nr = st.nr || 0;
  const idz = () => { e.zywaIdzie = Date.now(); restartLive(e); }, zostan = () => { const w = oknoStan(e.id); if (!w) return; w.st.zywa = e.zywa; delete w.st.nowaPraca; if (p.dom) w.st.zywaDom = p.dom.id; e.zywaMowa = zywaMowa(w.st); persist(); };
  if (p && p.dom && !da && ma === e.zywa) { e.zywaNr = nr; zostan(); return; } // a step back to a moment before the work went to the house: without the name of the thing his other devices would not know of it
  const mowa = zywaMowa(st); if (mowa === e.zywaMowa) return; e.zywaMowa = mowa;
  if (p && (da ? da === tu : ma === e.zywa)) { e.zywaNr = nr; return; } // the same work, chosen once more or under the name another browser has for it
  const reka = nr !== e.zywaNr; if (!p || (st.praca && st.praca.id !== tu && st.praca.id !== (p.zrodlo || {}).id)) { idz(); return; }
  const potem = f => (ZYWE.has(ma) && ma !== e.zywa ? Promise.resolve(ZYWE.get(ma)) : zywaZapis(ma).catch(() => null)).then(z => { const w = oknoStan(e.id); if (LIVE.get(e.id) === e && w && !e.zywaOtwiera && zywaMowa(w.st) === mowa) f(z); });
  if (da) { if (ma === e.zywa && !reka) potem(z => { if (!zywaTaRzecz(z, da) && !zywaTaRzecz(p, da)) idz(); }); /* another tab has just left this very work in the house, and its record is on the way here */ else idz(); return; }
  const czyja = ma ? zywaCzyj(ma) : st.nowaPraca && st.nowaPraca !== 1 ? st.nowaPraca === zywaZnak() : null;
  if (tu && zywaCofnieto(e.zywaStanelo, st)) { idz(); return; } // the choice that put this thing here has been taken back
  if (reka && czyja) { idz(); return; }
  if (reka && czyja === false) { e.zywaNr = nr; return; } // his other device has chosen a work of its own
  if (!ma) { if (!reka) zostan(); return; }
  potem(z => { if (zywaCos(z) || (reka && z)) idz(); else if (reka) e.zywaNr = nr; else if (czyja !== false && !(e.zywaObce ||= new Set()).has(ma)) { e.zywaObce.add(ma); zostan(); } });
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
    o.onupgradeneeded = () => { o.result.createObjectStore('prace', { keyPath: 'klucz' }).createIndex('gosc', 'gosc'); o.result.createObjectStore('kiedy', { keyPath: 'klucz' }); };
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
/* Two tabs of his may hold one work, and with a clock in the tool both write all the time. So a save first looks, in the same transaction,
   whether the other tab has written since: then its version is the ground and what was done here comes on top of it. Without that eight blocks
   put down became four (the attack, 22 Dec). The time of the last save lies in a store of its own, for a look costs nothing there */
function zywaZapisz(p, zegnaj) {
  clearTimeout(p.tm); p.tm = 0;
  if (!p.brudna || p.bezZapisu || p.tylkoScena) return;
  if (!zywaBaza) { zywaOtworzBaze().then(b => { if (b) zywaZapisz(p); }); return; }
  const zle = err => { p.brudna = true; p.leci = false; p.zapisZle = (err && err.name === 'QuotaExceededError' ? t('zabrakło miejsca na dysku') : zywaTekst(err)) || t('nieznany powód'); if (typeof zapisRusz === 'function') zapisRusz(p); console.error(err); if (Date.now() - (p.mowilem || 0) > 60000) { p.mowilem = Date.now(); jtoast(t('Ta przeglądarka nie zapisała pracy „{0}”: {1}. Praca zostaje na ekranie; spróbuję przy następnej zmianie.', p.nazwa, zywaTekst(err)), null, 15000); } };
  try {
    const tx = zywaBaza.transaction(['prace', 'kiedy'], 'readwrite'), prace = tx.objectStore('prace'), zegar = tx.objectStore('kiedy');
    const poloz = () => {
      const t0 = performance.now(), kiedy = Math.max(Date.now(), p.kiedy + 1);
      const r = zywaRekord(p, kiedy); prace.put(r); p.odlozone = !!r.pamiec; zegar.put({ klucz: p.klucz, kiedy });
      p.kiedy = kiedy; p.znak = p.d.znak(); p.zapisaneLaczy = p.laczy; p.brudna = false; p.leci = true; p.koszt = performance.now() - t0; // written, not yet kept: only the end of the transaction says so
    };
    if (zegnaj && !p.obca) poloz(); // the page is going: there may be no time for a question
    else { const g = zegar.get(p.klucz); g.onsuccess = () => { if (!g.result || g.result.kiedy <= p.kiedy || p.l) { poloz(); return; } const r = prace.get(p.klucz); r.onsuccess = () => { try { if (r.result && r.result.zapis) zywaScal(p, r.result); poloz(); } catch (err) { zle(err); } }; }; }
    tx.oncomplete = () => { p.zapisZle = null; p.leci = false; p.zapisOk = Date.now(); if (typeof zapisRusz === 'function') zapisRusz(p); if (ZYWA_BC) ZYWA_BC.postMessage({ klucz: p.klucz, kiedy: p.kiedy }); };
    tx.onabort = () => zle(tx.error); // a full disk is told here, after the call, never by an exception
    if (zegnaj && tx.commit) tx.commit();
  } catch (err) { if (err && err.name === 'InvalidStateError') zywaBaza = zywaBazaP = null; zle(err); }
}
/* <zywa-scal> (worker/praca-zywa-okna.test.mjs runs this part too) */
const zywaMaJuz = d => k => !!d && !!k.skad && (k.skad.id === d.id ? k.skad.w <= d.w : (d.wzieto[k.skad.id] || 0) >= k.skad.w); // a step from outside that this side has taken in too
/* What each tab knows of the work in the house. The newer knowledge is the ground, and what hands did in the other tab since both agreed comes
   on top of it as something still to be carried; an agent's version that came in through one of them must not come in again through the other */
function zywaDomScal(a, b, moje, jego) {
  if (!a && !b) return null;
  const [n, s, l] = !a ? [b, b, moje] : !b || a.id !== b.id ? [a, a, jego] : b.w >= a.w ? [b, a, moje] : [a, b, jego], wzieto = { ...s.wzieto }, nowe = l().filter(x => x.cofa || (x.k && !zywaMaJuz(n)(x.k)));
  for (const [k, v] of Object.entries(n.wzieto)) wzieto[k] = Math.max(v, wzieto[k] || 0);
  return { ...n, reka: nowe.length ? ZS.dopisz(nowe, n.reka) : n.reka, wzieto, doszly: [...n.doszly, ...s.doszly.filter(x => (n.wzieto[x.id] || 0) < x.w)] };
}
function zywaScal(p, z) {
  const d = p.d, znak = p.znak, moje = () => d.odChwili(znak), jego = () => ZS.dokument(z.zapis).odChwili(znak);
  p.d = p.d.scal(z.zapis, p.znak, zywaMaJuz(z.dom)); p.byl = p.d.stan; p.znak = ZS.dokument(z.zapis).znak(); // what is on the disk is the common ground from now on
  if (p.laczy === p.zapisaneLaczy || !p.zapisaneLaczy) p.laczy = arr(z.laczy);
  p.dom = zywaDomScal(p.dom, z.dom, moje, jego); p.wDrodze ||= z.wDrodze || null; // a save that tab has sent and not heard about: whoever asks next, asks with the same one
  p.znane = [...new Set([...p.znane, ...arr(z.znane)])]; for (const m of arr(z.samo)) p.samo.add(m);
  p.kiedy = z.kiedy; p.obca = false; p.w++; p.ost.push({ w: p.w, od: null });
  zywaCalosc(p); zywaGuziki(p);
}
/* </zywa-scal> */
/* the motor between tabs: a lock of the browser, which lets go by itself when the tab is gone. A hidden tab, whose clocks the browser slows
   down, gives it to a visible one, and so does a tab where the window that had it is closed. It keeps its hands off for three seconds then: the hidden
   tab wakes once a second and the visible one asks a little less often, so with an unlucky beat the hidden one was first every time and the world on
   his screen stood still (one start in fifty, Opus Code, 24 Dec) */
function zywaZamek(p) {
  if (!navigator.locks || p.zamek) return true;
  if (!p.pytamZamek && Date.now() > (p.zamekT || 0)) {
    p.pytamZamek = true;
    navigator.locks.request('jaskinia-silnik-' + p.klucz, { ifAvailable: true }, lock => {
      p.pytamZamek = false; p.obcySilnik = !lock; p.zamekT = Date.now() + 900;
      if (!lock) { if (ZYWA_BC) ZYWA_BC.postMessage({ silnik: p.klucz, widac: !document.hidden }); return undefined; }
      return new Promise(oddaj => { p.zamek = () => { p.zamek = null; p.silniki = {}; oddaj(); }; });
    }).catch(() => { p.pytamZamek = false; p.obcySilnik = false; });
  }
  return !p.obcySilnik;
}
function zywaOddajSilnik(klucz, widac) { const p = ZYWE.get(klucz); if (p && p.zamek && ((document.hidden && widac) || !zywaSilnikZyje(p))) { p.zamek(); p.obcySilnik = true; p.zamekT = Date.now() + 3000; } }
const zywaSplucz = zegnaj => { for (const p of ZYWE.values()) zywaZapisz(p, zegnaj); };
addEventListener('pagehide', () => zywaSplucz(true));
addEventListener('beforeunload', () => zywaSplucz(true));
/* another tab of his built on the same work: its version comes in here at once, also when this tab was asleep and he comes back */
async function zywaZInnejKarty(klucz) {
  const p = ZYWE.get(klucz);
  if (!p || p.bezZapisu || p.l) return; // in a room both tabs hear everything from the house
  if (p.brudna) { p.obca = true; return; } // the next save here puts both together
  let z; try { z = await zywaZapis(klucz); } catch { return; }
  if (!z || z.kiedy <= p.kiedy) return;
  if (p.brudna) { p.obca = true; return; }
  p.wDrodze = z.wDrodze || null; zywaScal(p, z);
}
if (ZYWA_BC) ZYWA_BC.onmessage = e => { const d = e.data; if (d && d.silnik) zywaOddajSilnik(d.silnik, d.widac); else if (d && ZYWE.has(d.klucz)) zywaZInnejKarty(d.klucz); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { zywaSplucz(); for (const p of ZYWE.values()) if (p.zamek) p.zamek(); } else for (const k of ZYWE.keys()) zywaZInnejKarty(k); });

/* ---------- his hand on it: Ctrl+Z and two arrows, the same for every tool ----------
   Of the two newest things he did, a step in the work under the hand and a move of the windows, the later one goes. */
function zywaKolej(ponow) { // { p, label } when it is the turn of the work, null when of the windows
  const p = zywaOkna(L.focus), sam = p ? null : zywaKrokSceny(LIVE.get(L.focus), ponow);
  if (!p && !sam) return null;
  const hh = H(), uk = ponow ? (hh.redo.length ? hh.redoT || 0 : -1) : hh.undo.length ? hh.undo[hh.undo.length - 1].t || 0 : -1;
  if (!p) return sam.t >= uk ? { p: sam.p, label: sam.krok.nazwa, scena: sam } : null; // a game that has no work of its own, only the map it changes
  const x = ponow ? p.d.cofniete.pop() : p.d.kroki.filter(k => k.kto === 'ja').pop(), moj = !x ? -1 : ponow ? p.cofT : x.kiedy, s = zywaKrokSceny(LIVE.get(L.focus), ponow);
  if (s && s.t >= moj && s.t >= uk) return { p: s.p, label: s.krok.nazwa, scena: s }; // the block the hook took off the map came after the last change of the machine
  return moj < 0 || uk > moj ? null : { p, label: x.nazwa };
}
function zywaKlawisz(ponow) {
  const k = zywaKolej(ponow);
  if (k && k.scena) { const r = zywaCofnij(k.p, ponow ? { ponow } : { nr: k.scena.krok.nr }); if (r && !r.spor) { k.scena.x.cofT = ponow ? 0 : Date.now(); updateUndoUI(); } zywaPowiedzCofniete(k.p, r, ponow); }
  else if (k) zywaPowiedzCofniete(k.p, zywaCofnij(k.p, { ponow }), ponow);
  return !!k;
}
function zywaPowiedzCofniete(p, r, ponow) {
  if (!r) return;
  if (r.spor) {
    jtoast(t('Na tym miejscu stoi późniejszy krok ({0}: {1}).', r.spor.kto === 'ja' ? t('Twój') : r.spor.kto, r.spor.nazwa), { label: t('Cofnij oba'), act: () => zywaCofnij(p, { nr: r.krok.nr, razem: true }) }, 9000);
    return;
  }
  jtoast((ponow ? t('Ponowione: {0}', r.krok.nazwa) : t('Cofnięte: {0}', r.krok.nazwa)) + ' · ' + p.nazwa);
}
function zywaCtx(c) { return [...zywaWariantCtx(c), ...zywaCtxPracy(c)]; }
function zywaCtxPracy(c) {
  const p = zywaOkna(c.id), swoja = LIVE.get(c.id)?.zywa === (p && p.klucz); if (p && swoja && PRACE.lista === null) praceCzytaj(); // what stands on this map, before he asks (52n)
  if (!p || phone) return p && swoja ? [...zapisZnak(c, p), ...zywaPokojGuzik(c, p)] : [];
  const dom = swoja ? [...zapisZnak(c, p), ...zywaPokojGuzik(c, p), ...zywaWrocGuzik(c, p), ...podRekaGuzik(c), ...zywaDomGuzik(c, p)] : czyjBok(c.id) ? [] : [zywaPrzyGuzik(c, p)];
  if (!(p.d.kroki.length || p.d.cofniete.length)) return dom;
  const moj = p.d.kroki.filter(k => k.kto === 'ja').pop(), da = p.d.cofniete[p.d.cofniete.length - 1];
  const b = (ik, x, tytul, ponow) => h('button', { class: 'jk-tb ok-narz', type: 'button', disabled: !x, title: tytul, 'aria-label': tytul,
    onclick: () => { zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow); if (L.focus === c.id) focusGame(c.id); } }, icon(ik, 13));
  return [b('undo', moj, moj ? t('Cofnij: {0} (Ctrl+Z)', moj.nazwa) : t('Cofnij (Ctrl+Z): nic do cofnięcia'), false),
    b('redo', da, da ? t('Ponów: {0} (Ctrl+Shift+Z)', da.nazwa) : t('Ponów (Ctrl+Shift+Z): nic do ponowienia'), true), ...dom];
}
/* one press from what he sees to what it is made of: the sliders and parts of this window, beside it */
function podRekaGuzik(c) {
  const pod = podRekaNarz(); if (!pod || c.win.st.oglad || czyjBok(c.id)) return []; const typ = OKNO_PREF + pod.id, b = bokOkna(c.id), on = !!b && L.wins[b.id].type === typ, tytul = on ? t('Schowaj suwaki (N)') : t('Suwaki i części tego, co tu stoi, w panelu przy oknie (N)');
  return [h('button', { class: 'jk-tb ok-narz ok-suw' + (on ? ' on' : ''), type: 'button', title: tytul, 'aria-label': tytul, 'aria-pressed': String(on), onclick: () => { zywaFokus(c.id); bokPrzelacz(c.id, typ); focusWin(c.id); } }, icon(TYPES[OKNO_PREF + pod.id].glyph, 13), h('span', { class: 'ok-opis', text: t('Suwaki') }))];
}
/* He closes a tool, opens it again and it stands clean. The work he had is whole, only the window's menu alone knew it („cicho nową czystą pracę”: somebody else's hand, 27 Dec 2026, Zwornik's crew).
   So a window in which nothing has been done yet names his last work, and one click goes back to it; the first stroke here takes the button away */
function zywaWrocGuzik(c, p) {
  if (!zywaMoja() || p.dom || p.l || !p.gosc || L.wins[c.id]?.type === 'gra' || p.d.kroki.length || p.d.cofniete.length || L.wins[c.id]?.st.oglad) return [];
  if (p.ostatnia === undefined) { p.ostatnia = null; zywaInne(LIVE.get(c.id), p).then(({ l, zDomu }) => { const g = zywaNarz(LIVE.get(c.id)), m = l.find(x => x.gosc === g && (x.zapis.kroki || []).length), d = zDomu.filter(x => x.jego && x.gosc === g).sort((a, b) => b.kiedy - a.kiedy)[0], x = m && d ? (m.kiedy > d.kiedy ? m : d) : m || d; if (x && Date.now() - x.kiedy < 45 * 864e5) { p.ostatnia = x; zywaGuzik(c.id); } }).catch(() => { if (p.ostatniaRaz) return; p.ostatniaRaz = true; setTimeout(() => { p.ostatnia = undefined; zywaGuzik(c.id); }, 5000); }); } // a list that failed to be read is not „there is no work”: asked once more (Krzemień)
  const x = p.ostatnia; if (!x) return []; const n = x.zapis ? x.zapis.kroki.length : 0, kiedy = ago(Math.round(x.kiedy / 1000)), tytul = t('Twoja ostatnia praca w tym narzędziu: {0}. Ta tutaj jest nowa i pusta.', [x.nazwa || t('praca'), n ? tn(n, 'krok', 'kroki', 'kroków') : '', kiedy].filter(Boolean).join(', '));
  return [h('button', { class: 'jk-tb ok-narz ok-suw on ok-wroc', type: 'button', title: tytul, 'aria-label': tytul, onclick: async () => zywaWstaw(c.id, x.zapis ? x.klucz : await zywaKluczDomu(x.gosc, x.id), x.zapis ? null : x.id) }, icon('reset', 13), h('span', { class: 'ok-opis', text: t('Wróć do ostatniej · {0}', kiedy) }))];
}
function zywaPrzyGuzik(c, p) {
  const jest = !!zywaPrzypieta(LIVE.get(c.id)), tytul = jest ? t('Zostaje przy: {0}. Kliknij, a znowu pójdzie za ręką.', p.nazwa) : t('Zostań przy: {0}. Teraz idzie za ręką, z okna do okna.', p.nazwa);
  return h('button', { class: 'jk-tb ok-narz' + (jest ? ' on' : ''), type: 'button', title: tytul, 'aria-label': tytul, 'aria-pressed': String(jest),
    onclick: () => commit(jest ? t('okno znowu idzie za ręką') : t('okno zostaje przy: {0}', p.nazwa), () => { const st = L.wins[c.id].st; if (jest) delete st.zywaPrzy; else st.zywaPrzy = p.klucz; }) }, icon('pin', 13));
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
  const k = JSON.stringify([(p.d.kroki.filter(x => x.kto === 'ja').pop() || {}).nazwa || 0, (p.d.cofniete[p.d.cofniete.length - 1] || {}).nazwa || 0, p.dom ? p.dom.w : 0, p.l ? [p.l.gotowe, p.moge, p.l.obecni.map(x => x.k)] : 0]);
  if (k === p.guziki) return;
  p.guziki = k; updateUndoUI();
  for (const x of zywaKto(p)) { zywaGuzik(x.id); if (L.wins[x.id] && L.wins[x.id].st.oglad) liveChanged(x); } // the strip under a looked-at work says what can be done from here
}
/* what every window with a living work can do: a second window on the same work, a new work here, and one of the works this tool
   made before. The former one is never lost: it stands on that list, and Ctrl+Z over the windows gives it back */
function zywaMenu(id) {
  const e = LIVE.get(id), w = L.wins[id];
  if (!e || !w || !ZYWE.has(e.zywa)) return [];
  const p = ZYWE.get(e.zywa), moj = p.d.kroki.filter(k => k.kto === 'ja').pop(), da = p.d.cofniete[p.d.cofniete.length - 1];
  const cof = (x, ponow) => ({ label: ponow ? t('Ponów: {0}', x.nazwa) : t('Cofnij: {0}', x.nazwa), icon: ponow ? 'redo' : 'undo', act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { ponow }), ponow) });
  return [...ktoTuMenu(id, p), { sep: true }, { head: t('Praca: {0}', p.nazwa) },
    ...(phone ? [podRekaNarz() ? { label: t('Suwaki'), desc: t('części tego, co tu stoi'), icon: TYPES[OKNO_PREF + podRekaNarz().id].glyph, act: () => { zywaFokus(id); podRekaObok(id); } } : null, moj ? cof(moj, false) : null, da ? cof(da, true) : null] : []), // on a phone the header has no room for the arrows
    zywaMoja() && p.l && p.moge && !p.dom ? { label: t('Zrób z tego osobną kopię'), desc: t('Twoja własna, z całą historią kroków; ta wspólna zostaje, jak jest'), icon: 'copy', act: () => zywaOsobno(id) } : zywaMoja() && p.gosc && !(p.dom && !p.dom.odlozona) ? { label: t('Zostaw w Jaskini'), desc: t('agenci zbudują na niej razem z Tobą'), icon: 't_praca', act: () => zywaZostaw(id) } : p.l && !p.moge ? { label: t('Buduj na swojej kopii'), desc: t('zostaje w tej przeglądarce; ta wspólna zostaje, jak jest'), icon: 'copy', act: () => zywaOsobno(id) } : null,
    phone || !zywaKamera(e) ? null : { label: t('Druga kamera'), desc: t('obok, na to samo auto; klawisze prowadzą je z obu okien'), icon: 'eye', act: () => zywaDrugie(id, true) },
    { label: t('Drugie okno na tę samą pracę'), desc: zywaKamera(e) ? t('drugie auto na tych samych nastawach; widzą się nawzajem') : t('zmiana w jednym jest od razu w drugim'), icon: 'copy', act: () => zywaDrugie(id) },
    phone || w.st.oglad ? null : { label: t('Porównaj: obok, na kopii'), desc: t('te same klawisze, osobne wartości'), icon: 'copy', act: () => zywaPorownaj(id) },
    phone || w.st.oglad ? null : { label: t('Losuj cztery wersje obok'), desc: t('jedne klawisze, cztery różne; najlepszą bierzesz albo wyrasta z niej następna czwórka'), icon: 'kostka', act: () => zywaWarianty(id) },
    zywaMoja() && p.l && p.dom && !p.dom.odlozona && p.moge && !p.agenciTu /* where the area itself lets them, there is nothing to switch and „today they only propose” would be false */ ? { label: t('Agenci budują tu od razu'), desc: p.razem ? t('krokami, które cofasz; kliknij, a będą tylko proponować') : t('dziś tylko proponują; kliknij, a zbudują razem z Tobą'), checked: !!p.razem, act: () => zywaRazem(p) } : null,
    ...zywaZaprosMenu(id, p),
    ...zywaInneOkna(id, p),
    { label: t('Nowa praca w tym oknie'), desc: t('ta zostaje na liście prac'), icon: 'plus', act: () => zywaWstaw(id, null) },
    { label: t('Otwórz tu inną pracę…'), desc: t('z Jaskini albo z tej przeglądarki'), icon: 'reset', act: () => zywaLista(id) }].filter(Boolean);
}
function zywaWstaw(id, klucz, dom = null) { // dom: the thing in the house the work is, also when this browser has never seen it
  const w = L.wins[id], e = LIVE.get(id), p = e && ZYWE.get(e.zywa);
  if (!w || !e) return;
  if (w.type === 'gra' && e.zywaGra) zywaMiejsceGry(w.st, e.zywaGra); // he chooses for the game that runs here
  if (p && !w.st.oglad && w.st.zywa !== e.zywa) { w.st.zywa = e.zywa; delete w.st.nowaPraca; if (p.dom) w.st.zywaDom = p.dom.id; else delete w.st.zywaDom; } // Ctrl+Z gives back what stands here now, and the layout may carry only the name his other device has
  e.zywaIdzie = Date.now(); // the window is on its way to what he has chosen: the house may answer only now about the work he left there a moment ago (zywaDomZapamietaj)
  commit(klucz || dom ? t('inna praca: {0}', typeOf(w).name) : t('nowa praca: {0}', typeOf(w).name), () => { const st = L.wins[id].st; if (st.oglad) { delete st.oglad; L.lens = false; } delete st.stan; delete st.zywaDom; delete st.praca; /* the thing in the house belongs to the former work */ st.nr = Math.max((st.nr || 0) + 1 + Math.floor(Math.random() * 1000), Date.now()); /* the hour of his choice (after one made on a device whose clock is fast, a step past it and by chance, or after Ctrl+Z the same number would come again), not a count of steps: after Ctrl+Z a count came to the same number again, and „Nowa praca” gave back the one just undone (zywaKluczOkna) */ if (dom) st.zywaDom = dom; if (klucz) st.zywa = klucz; else delete st.zywa; if (!klucz && !dom) st.nowaPraca = zywaZnak(); else delete st.nowaPraca; /* his own, begun in this browser, also where the project leads to a world of all, or where the tool reads what others built */ });
  restartLive(LIVE.get(id));
}
/* his own copy of a scene others are in: it starts from what stands now, with its steps, and nothing of the shared one changes */
async function zywaOsobno(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa), klucz = p && await zywaKopia(p); if (!klucz) return;
  zywaWstaw(id, klucz); jtoast(t('To jest teraz Twoja osobna kopia: {0}.', p.nazwa), null, 7000);
}
async function zywaKopia(p, nazwa, stan, krok) { // nazwa: what the copy is called, when the work carries its own name; stan: what it starts from, when not from what stands now, as one more step
  const b = await zywaOtworzBaze().catch(() => null); if (!b) { jtoast(t('Ta przeglądarka nie pozwala teraz zapisać kopii.')); return null; }
  const klucz = 'p-' + (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20), kiedy = Date.now(), r = zywaRekord(p, kiedy);
  if (nazwa && r.zapis.stan && typeof r.zapis.stan.nazwa === 'string') r.zapis = { ...r.zapis, stan: { ...r.zapis.stan, nazwa } };
  if (stan) { const d = ZS.dokument(r.zapis); d.zmien({ nowy: nazwa && typeof stan.nazwa === 'string' ? { ...stan, nazwa } : stan, nazwa: krok || '', kto: 'ja', kiedy }); r.zapis = d.zapis(); }
  await new Promise((ok, zle) => { const tx = b.transaction(['prace', 'kiedy'], 'readwrite'); tx.objectStore('prace').put({ ...r, klucz, nazwa: nazwa || r.nazwa, laczy: [], dom: null, zrodlo: null, wDrodze: null, pamiec: null }); tx.objectStore('kiedy').put({ klucz, kiedy }); tx.oncomplete = ok; tx.onerror = () => zle(tx.error); });
  return klucz;
}
/* letters that no open work and no window in the layout carries yet: a second „Gra B” would be two cars under one name (a layout made in another browser: Fable's hand, 24 Dec) */
const zywaLitery = (rdzen, tytul) => { const sa = new Set([...[...ZYWE.values()].map(q => q.nazwa), ...allIds().map(winTitle)]); return [...'BCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l => !sa.has(rdzen + ' ' + l) && !sa.has(tytul + ' ' + l)); };
/* Two of the same beside each other, each on its own settings, under one hand: he changes one thing in one of them and sees what it does (Jozz,
   October: the same input on two windows; the comparison he asked of JV on 21 Nov) */
async function zywaPorownaj(id) {
  const e = LIVE.get(id), w = L.wins[id], p = e && ZYWE.get(e.zywa); if (!p) return;
  const rdzen = p.nazwa.replace(/ [B-Z]$/, ''), tytul = winTitle(id).replace(/ [B-Z]$/, ''), litera = zywaLitery(rdzen, tytul)[0] || 'Z', nazwa = rdzen + ' ' + litera, klucz = await zywaKopia(p, nazwa); if (!klucz || !L.wins[id]) return;
  const st = zywaStOkna(w, p); delete st.zywaDom; delete st.praca; delete st.oglad; const nid = zywaObok(id, w.type, { ...st, zywa: klucz }); if (!nid) return;
  L.wins[nid].title = tytul + ' ' + litera;
  const pod = podRekaNarz(), otw = bokOkna(id); zywaDwaObok(id, nid, 0.485); if (pod || otw) bokGdyGotowe(nid, otw ? L.wins[otw.id].type : OKNO_PREF + pod.id); focusWin(nid); // the sliders of the copy stand at the copy
  zywaWiaz(id, nid, t('Obok stoi „{0}” na swojej kopii. Klawisze idą do obu okien.', nazwa), t('Obok stoi „{0}” na swojej kopii. To narzędzie nie umie dzielić klawiszy, więc każde okno prowadzisz osobno.', nazwa));
}
/* the other works this window may take: what lies in the house, and what only this browser holds */
async function zywaInne(e, p) {
  zywaSplucz(false);
  let l = []; try { const b = await zywaOtworzBaze(), czyje = [...new Set([p.gosc, zywaNarz(e)])].filter(x => typeof x === 'string'); l = b ? (await Promise.all(czyje.map(k => new Promise((ok, zle) => { const r = b.transaction('prace').objectStore('prace').index('gosc').getAll(k); r.onsuccess = () => ok(r.result); r.onerror = () => zle(r.error); })))).flat().filter(x => x.gosc === zywaNarz(e) || zywaUmie(e, {}, { gosc: x.gosc, format: x.format })) : []; /* a thing another tool made may stand here, and what he had in this window before it is of this tool */ } catch (err) { throw new Error(t('Nie udało się przeczytać listy prac: {0}', zywaTekst(err))); }
  // what lies in the house and this tool can open, whoever made it and in whatever tool; the works only this browser holds come below
  const tu = zywaNarz(e), czyta = zywaCzytaOkno(e, {}); await praceCzytaj(); const zDomu = praceLista().filter(x => (x.gosc === tu || x.format && czyta.has(x.format)) && !(p.dom && p.dom.id === x.id)).slice(0, 14), sa = new Set(praceLista().map(x => x.id));
  l = l.filter(x => x.klucz !== p.klucz && x.zapis && !(x.dom && sa.has(x.dom.id))).sort((a, b) => b.kiedy - a.kiedy).slice(0, 40);
  return { l, zDomu };
}
async function zywaLista(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa);
  if (!p) return;
  let l, zDomu; try { ({ l, zDomu } = await zywaInne(e, p)); } catch (err) { jtoast(err.message); return; }
  if (!l.length && !zDomu.length) { jtoast(t('„{0}” nie ma tu innych prac.', typeOf(L.wins[id]).name)); return; }
  const tu = zywaNarz(e), glowa = document.querySelector('.win[data-id="' + CSS.escape(id) + '"] .whead') || document.querySelector('.win[data-id="' + CSS.escape(id) + '"]');
  const otworz = async x => (miejsceJa === true ? zywaWstaw(id, await zywaKluczDomu(x.gosc, x.id), x.id) : obejrzyjPrace(x, id, x.gosc === tu ? null : tu));
  openMenu(glowa, [...zDomu.map(x => ({ label: x.nazwa, desc: (x.jego ? (miejsceJa === true ? t('Ty') : 'Jozz') : x.od) + ' · ' + ago(Math.round(x.kiedy / 1000)), icon: 't_praca', act: () => otworz(x) })), l.length && zDomu.length ? { sep: true } : null, l.length && zDomu.length ? { head: t('Tylko w tej przeglądarce') } : null, ...l.map(x => { const k = x.zapis.kroki || [], o = k[k.length - 1]; return { label: x.nazwa || t('praca'), desc: [new Date(x.kiedy).toLocaleString(prefs.lang === 'en' ? 'en-GB' : 'pl-PL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), tn(k.length, 'krok', 'kroki', 'kroków'), o ? o.nazwa : ''].filter(Boolean).join(' · '), act: () => zywaWstaw(id, x.klucz) }; })].filter(Boolean));
}
