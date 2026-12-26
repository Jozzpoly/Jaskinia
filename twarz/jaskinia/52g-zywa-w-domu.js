/* ---------- żywa praca w domu: he and the agents on one work (22 Dec 2026, Opus Code) ----------
   His measure from October: „most między mną i nimi a pracą z Wami”; 15 Dec: „a pod tym czat z wami !”. Until now an agent put its
   version beside his and he looked at it as at a picture („Zobacz”): two copies, one of them to be thrown away. A living work is made of
   steps, so what an agent changed can come into the open work itself, under the agent's name, and go out with one click.
   For the agents nothing changed: a version beside his, siedlisko/1 with z and z_wersji (/umowa-okna, PRACE).
   A work goes to the house when he says so (the button in the window's bar, a word from the chat under it), never by itself. From then on
   it goes there after every quiet moment, so an agent reads what stands on his screen, and any device of his opens the same work.
   Everything that comes from outside enters one way (dokument.przyjmij): what changed between the version somebody started from and
   theirs, moved onto what stands here now. Where both touched one place, his stays.
   The house hears of hands, his and the agents', never of what moves by itself: a clock, a growing wood, a value led by a clock. That part
   goes along with the next hand, and when another device of his brings a newer version, it gives way to the one that comes. Before that two
   screens with one living world wrote to each other all night and every tree stood twice (the second attack, 22 Dec). */
/* <zywa-dom> (worker/praca-zywa-dom.test.mjs runs this part with a small house at the other end) */
const ZYWA_CISZA = 6000, ZYWA_ODSTEP = 20000, ZYWA_CIAGLE = 60000, ZYWA_WPROST = 65536, ZYWA_BAJTOW = 5000000;
const zywaMoja = () => miejsceJa === true && hasMiejsce();
const zywaBajtow = stan => new TextEncoder().encode(JSON.stringify(stan)).length;
/* what goes home and what comes from there waits for its turn: a page that read its own save as somebody else's would build it in twice */
function zywaWKolejce(p, f) { return (p.kolejka = (p.kolejka || Promise.resolve()).then(f, f)); }
/* p.dom: the thing in the house as this page knows it. baza: the state at its version w; reka: that state and what hands did here since, so
   reka !== baza means there is something to carry; slad: the steps as they stood at baza; wzieto: the agents' versions taken in; doszly: those
   of them the house does not have in his work yet; odlozona: he put the thing away there */
const zywaCzeka = d => !!d && d.reka !== d.baza;
const zywaZeSoba = (r, z, na) => (r === z ? na : ZS.zastosuj(na, ZS.przemoz(ZS.roznica(z, r), ZS.roznica(z, na), na))); // what hands did between z and r, put on `na`
const zywaSlad = p => p.d.kroki.map(k => k.nr + ':' + k.kiedy + ':' + k.nazwa).join('|');
function zywaRuszone(p, przed, latki, zaInna) { // zaInna: a part led by a part of another work, which his hand moved
  const x = p.dom || p.wDrodze; if (!x) return;
  let s = przed; if (zaInna) x.zaInna = true;
  latki.forEach((l, i) => { const po = i === latki.length - 1 ? p.d.stan : ZS.zastosuj(s, l); x.reka = x.reka === s ? po : ZS.zastosuj(x.reka, ZS.przemoz(l, ZS.roznica(s, x.reka), x.reka)); s = po; });
  if (p.dom && !x.zaInna && x.slad === zywaSlad(p)) x.reka = x.baza; // done and undone: nothing to carry
}
/* { ok, id, wersja, nazwa } or { ok: false, powod } */
const zywaDoDomu = (p, opcje = {}) => p.l && !(opcje.przywroc && !p.dom) ? zywaPunkt(p) : zywaWKolejce(p, () => zywaPoslij(p, opcje).catch(err => { console.error(err); return { ok: false, powod: zywaTekst(err) }; }));
async function zywaPoslij(p, { okno = null, zegnaj = false, sama = false, przywroc = false, razem = false } = {}) { // razem: he left it here to be built on together (the button says so), and agents may do it step by step
  // sama: the page's own save, only when a hand did something
  clearTimeout(p.tDom); p.tDom = 0;
  if (!zywaMoja()) return { ok: false, powod: t('Jesteś tu gościem: praca zostaje w tej przeglądarce.') };
  if (!p.gosc) return { ok: false, powod: t('to narzędzie nie leży w Jaskini, więc nie ma przy czym położyć pracy') };
  const siec = { ok: false, siec: true, powod: t('nie ma połączenia z domem; to, co zbudowałeś, zostaje w tej przeglądarce') }, nowa = !p.dom;
  if (p.wDrodze && !await zywaWyslij(p, zegnaj)) return siec;
  for (let raz = 0; raz < 3; raz++) {
    if (p.dom && p.dom.odlozona && !(przywroc && await zywaPrzywroc(p))) return { ok: false, odlozona: true, powod: t('ta praca jest w domu odłożona; tu, w tej przeglądarce, zostaje') };
    const stan = p.d.stan, d = p.dom, slad = zywaSlad(p), od = d ? d.reka : null, doszlo = d ? d.doszly.length : 0; // all of one moment: what his hand does while the picture or the bytes are on their way has still to go (the second line, 26 Dec: a block moved then never left this page, and the next version from a phone took it back)
    if (d && (d.baza === stan || (sama && !zywaCzeka(d)))) return { ok: true, id: d.id, wersja: d.w, nazwa: d.nazwa, bezZmian: !nowa, nowa };
    const bajtow = p.domBajtow = zywaBajtow(stan);
    if (bajtow > ZYWA_BAJTOW) return { ok: false, duza: true, powod: t('Ta praca ma {0} KB, a dom przyjmuje na razie najwyżej 5 MB. Zostaje w tej przeglądarce.', Math.ceil(bajtow / 1024)) };
    let nazwa = d ? d.nazwa : '', obraz = null;
    if (!d) {
      if (okno) obraz = await portretOkna(okno);
      await praceCzytaj(true);
      nazwa = pracaNazwa(stan, p.nazwa, praceLista(p.gosc).filter(x => x.jego).map(x => x.nazwa));
    }
    const op = 'jk-zp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    let stanPola = d ? { stan, stan_zapis: null, stan_rozmiar: null } : { stan };
    if (bajtow > ZYWA_WPROST) {
      const u8 = new TextEncoder().encode(JSON.stringify(stan));
      let rb = null;
      for (let i = 0; i < (zegnaj ? 1 : 2) && !rb; i++) {
        try { rb = await fetch(new URL('/api/srodowisko/bajty?pula=stan&op=' + encodeURIComponent(op + '-b'), location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: u8, signal: AbortSignal.timeout(20000 + Math.round(u8.length / 100)) }); /* a line of 100 KB a second still carries the biggest one */ } catch { rb = null; }
      }
      if (!rb || rb.status >= 500) return siec;
      const db = (await rb.json().catch(() => null)) || {};
      if (rb.status < 200 || rb.status >= 300 || db.ok === false || typeof db.zapis !== 'string') return { ok: false, powod: t('Dom nie przyjął bajtów pracy: {0}', String(db.blad || rb.status).slice(0, 160)) };
      stanPola = d ? { stan: null, stan_zapis: db.zapis, stan_rozmiar: u8.length } : { stan_zapis: db.zapis, stan_rozmiar: u8.length };
    }
    // kept with the work before it leaves: when the answer is lost with the page, the next one sends the very same save and learns its number
    const bez = { ...zywaBez(p), ...(p.samo.size ? { samo: [...p.samo].slice(0, 60) } : {}) };
    p.wDrodze = { stan, slad, od, reka: p.d.stan, nazwa, doszlo, bez: !!bez.bez, cialo: JSON.stringify({ op, co: 'poloz', rodzaj: 'siedlisko/1',
      ...(d ? { rzecz: d.id, wersja: d.w, zmiany: { ...stanPola, ...(Object.keys(d.wzieto).length ? { wzieto: d.wzieto } : {}), ...bez } } : { cechy: { nazwa, gosc: p.gosc, ...(p.format ? { format: p.format } : {}), ...(razem ? { razem: true } : {}), ...stanPola, ...bez, ...(obraz ? { obraz } : {}), ...(p.zrodlo ? { z: p.zrodlo.id, z_wersji: p.zrodlo.w } : {}) } }) }) };
    p.brudna = true; zywaZapisz(p);
    const r = await zywaWyslij(p, zegnaj);
    if (!r) return siec;
    if (r.status === 409 && d) { if (!await zywaZDomuRaz(p)) return { ok: false, powod: t('dom ma nowszą wersję tej pracy, a nie chciał jej teraz pokazać') }; continue; }
    if (!r.ok) return { ok: false, powod: t('Dom nie przyjął pracy: {0}', String(r.d.blad || r.status).slice(0, 160)) };
    return { ok: true, id: p.dom.id, wersja: p.dom.w, nazwa, nowa };
  }
  return { ok: false, powod: t('dom ma ciągle nowszą wersję tej pracy') };
}
/* the save on its way. null: no answer (or a house out of breath), so it stays on its way; the same op twice is one save */
async function zywaWyslij(p, zegnaj) {
  const x = p.wDrodze;
  let r = null;
  for (let i = 0; i < (zegnaj ? 1 : 2) && !r; i++) {
    try { r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: x.cialo, ...(zegnaj ? { keepalive: true } : { signal: AbortSignal.timeout(15000) }) }); } catch { r = null; }
  }
  p.domT = Date.now();
  if (!r || r.status >= 500) return null;
  const d = (await r.json().catch(() => null)) || {}, ok = r.status >= 200 && r.status < 300 && d.ok !== false && typeof d.rzecz === 'string';
  p.wDrodze = null; p.brudna = true;
  if (ok && p.dom && p.dom.id === d.rzecz && p.dom.w >= d.wersja) { zywaZapisz(p); return { status: r.status, ok, d }; } // an old one, asked about again: this page knows more already
  if (ok) { const s = p.dom || { wzieto: {}, doszly: [], reka: x.reka }; const pierwszy = !p.dom; p.dom = { ...s, id: d.rzecz, w: d.wersja, baza: x.stan, slad: x.slad, zaInna: false, reka: zywaZeSoba(s.reka, p.dom ? x.od : x.stan, x.stan), nazwa: x.nazwa, doszly: s.doszly.slice(x.doszlo), ...(x.bez ? { bez: true } : {}) }; zywaDomZapamietaj(p, pierwszy); } else zywaZapisz(p);
  return { status: r.status, ok, d };
}
/* what the tool offered once and is not in the work any more: somebody took it away on purpose, and his other devices should know (zywaDopelnij) */
function zywaBez(p) { const l = p.znane.map(s => JSON.parse(s)).filter(s => !ZS.znajdz(p.d.stan, s)), b = l.filter(s => !l.some(q => q.length < s.length && q.every((k, i) => k === s[i]))).slice(0, 40).map(s => JSON.stringify(s)); return b.length || (p.dom && p.dom.bez) ? { bez: b } : {}; }
function zywaDomZapamietaj(p, pierwszy = false) { // pierwszy: his hand has just left it there. The later savings of the same work say nothing of the windows: one of them may have chosen another since then
  p.brudna = true; zywaZapisz(p); p.guziki = null; zywaGuziki(p);
  const stoi = e => !!e && e.zywa === p.klucz && !e.zywaOtwiera && Date.now() - (e.zywaIdzie || 0) >= 10000; // a window on its way to another work still names this one
  let ruszone = false; // the layout travels between his devices: with the name of the thing a phone opens the same work
  for (const sp of store.spaces) for (const [id, w] of Object.entries(sp.L.wins)) if (w.st && !w.st.oglad && w.st.zywaDom !== p.dom.id && (w.st.zywa === p.klucz || (pierwszy && stoi(LIVE.get(id))))) { const gra = (LIVE.get(id) || {}).zywaGra; if (w.type === 'gra' && gra) zywaMiejsceGry(w.st, gra); w.st.zywa = p.klucz; w.st.zywaDom = p.dom.id; delete w.st.nowaPraca; ruszone = true; }
  if (ruszone) persist();
}
/* every version of a work lies in the house for good, so the heavier it is, the more rarely it goes: a megabyte once a minute, five of them once in five */
const zywaOdstep = p => Math.max(ZYWA_ODSTEP, (p.domBajtow || 0) * 0.06);
/* what a hand did, his or an agent's, goes home after a quiet moment. A house that does not answer is asked again, more and more rarely */
function zywaPoruszona(p, pozniej = 0) {
  if (p.l || !zywaCzeka(p.dom) || p.dom.odlozona || !zywaMoja()) return; // in a room every move is home already (52h-pokoj.js)
  const teraz = Date.now();
  if (!p.tDom) p.domOd = teraz; else if (teraz - p.domOd > ZYWA_CIAGLE) return; // working without a pause: it still goes once a minute
  clearTimeout(p.tDom);
  p.tDom = setTimeout(() => zywaDoDomu(p, { sama: true }).then(r => { if (r.ok) p.bezDomu = 0; else if (r.siec) { if (!p.tDom) zywaPoruszona(p, Math.min(600000, 15000 * 2 ** (p.bezDomu = (p.bezDomu || 0) + 1))); } else if (!r.odlozona) zywaDomSlowo(p, r.powod, r.duza ? 'duza' : r.powod); }), Math.max(ZYWA_CISZA, (p.domT || 0) + zywaOdstep(p) - teraz, pozniej));
}
/* he put the thing away in the house: the work stays here, nothing knocks on that door until he says so */
function zywaOdlozona(p) {
  p.dom = { ...p.dom, odlozona: true }; clearTimeout(p.tDom); p.tDom = 0; zywaDomZapamietaj(p);
  jtoast(t('„{0}” jest w domu odłożona. Tu, w tej przeglądarce, zostaje i możesz budować dalej.', p.nazwa), { label: t('Przywróć w domu'), act: () => zywaDoDomu(p, { przywroc: true }).then(r => { if (!r.ok) zywaDomSlowo(p, r.powod); }) }, 12000);
}
async function zywaPrzywroc(p) {
  const r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: 'jk-zp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'przywroc', rzecz: p.dom.id, wersja: 'dowolna' }), signal: AbortSignal.timeout(15000) }).catch(() => null);
  return !!r && (r.status < 300 || r.status === 409) && zywaZDomuRaz(p, true); // 409: it is back already
}
function zywaDomSlowo(p, powod, co = powod) { if (p.domPowod === co) return; p.domPowod = co; // once, also when the number of kilobytes in it grows
  jtoast(p.nazwa + ': ' + powod, null, 9000); }

/* ---------- what comes from the house ---------- */
/* an agent's change that would break the tool stays out: a number turned into words, a list into a thing, a part of the work left out. An agent
   that writes a group anew forgets a field, and the tool counts on it; a thing may go only from among things (a list, or a map of them) */
function zywaPasuje(o, baza) {
  const r = v => (Array.isArray(v) ? 'lista' : v === null ? 'nic' : typeof v);
  if ('i' in o) return true;
  if (!('j' in o)) { const nad = o.s.length > 1 && ZS.znajdz(baza, o.s.slice(0, -1)); return !!nad && Object.values(nad.wartosc).every(v => v !== null && typeof v === 'object'); }
  return !('b' in o) || r(o.b) === r(o.j) || o.b === null || o.j === null;
}
function zywaWpusc(p, { baza, nowy, kto, nazwa, skad, swoje = false }) { // swoje: from his own other device; all of it counts, and what moved here by itself gives way
  const l = ZS.roznica(baza, nowy), dobre = swoje ? l : l.filter(o => zywaPasuje(o, baza));
  if (!dobre.length && !swoje) return { weszlo: 0, sporne: 0, obce: l.length, krok: null, latka: [] };
  const r = p.d.przyjmij({ baza, latka: dobre, ...(swoje ? { moje: p.dom.reka } : {}), idzieSamo: o => p.samo.has(zywaMiejsce(o)), kto, skad, kiedy: Date.now(), nazwa: nazwa || (x => zywaNazwij(p, swoje ? dobre : x)) }), z = r.zmiana;
  if (z) zywaPoszlo(p, [z.latka], { kto, krok: z.krok ? z.krok.nazwa : null }, null, 0, null, swoje);
  return { weszlo: dobre.length && z ? z.latka.length : 0, sporne: r.sporne.length, obce: l.length - dobre.length, krok: z ? z.krok : null, latka: dobre, ubylo: z ? zywaUbylo(z.latka) : 0 };
}
/* how many things a change takes away for good: gone from a list or a map, and put nowhere else */
function zywaUbylo(l) {
  const id = e => (e && typeof e === 'object' && e.id !== undefined ? e.id : JSON.stringify(e)), stoi = new Set(l.flatMap(o => ('i' in o ? o.w.map(id) : [])));
  return l.reduce((n, o) => n + ('i' in o ? o.u.filter(e => !stoi.has(id(e))).length : !('j' in o) ? 1 : 0), 0);
}
const zywaCechyW = async (id, w) => { const c = await pracaWersja(id, w); return c && c.stan && typeof c.stan === 'object' ? c : null; };
/* What an agent's version grew from: of the versions he had before this one was put down, and of the agent's own former one, that from which the
   least differs. What the agent names (z_wersji) is the oldest that counts: „go back to the former colours” is a change of what it read, not an
   old copy; but it may name the version from his word and have read a newer one, and then his own changes would come back to him as the
   agent's. He builds on while an agent thinks, so the search goes on as long as it gets nearer. */
/* how much a change touches: what went and what came. By the length of the patch itself „3 became 9” was nearer than „9 came”, and his 3 was gone */
const zywaIle = l => { const dl = v => JSON.stringify(v).length, suma = w => w.reduce((n, v) => n + dl(v), 0); return l.reduce((n, o) => n + ('i' in o ? suma(o.u) + suma(o.w) : ('b' in o ? dl(o.b) : 0) + ('j' in o ? dl(o.j) : 0)), 0); };
async function zywaSkadWyrosla(p, x, c, opisana) {
  const byla = p.dom.wzieto[x.id] || 0, dawna = byla ? await zywaCechyW(x.id, byla) : null;
  const stan = async w => (w === p.dom.w ? p.dom.baza : (await zywaCechyW(p.dom.id, w))?.stan), miara = s => zywaIle(ZS.roznica(s, c.stan));
  let moje = (await pracaHistoria(p.dom.id)).filter(n => n < x.wersja), naj = null, od = 0;
  const nazwana = Number.isInteger(c.z_wersji) && !(dawna && dawna.z_wersji === c.z_wersji) && !!await stan(c.z_wersji);
  if (nazwana) moje = [...new Set([c.z_wersji, ...moje.filter(n => n > c.z_wersji).reverse()])]; else if (dawna) naj = { stan: dawna.stan, ile: miara(dawna.stan) };
  for (let i = 0; i < moje.length && i < od + 9; i++) {
    const s = await stan(moje[i]), k = s && { stan: s, ile: miara(s), i };
    if (k && (!naj || k.ile < naj.ile)) { naj = k; od = i; }
  }
  // word for word one of his former versions, with a line on what was done: a way back, so it is a change of what he had last
  return naj && !naj.ile && naj.i > 0 && opisana && !nazwana && await stan(moje[0]) || (naj && naj.stan);
}
/* true: this page knows now everything the house knows about the work. His own newer version (a phone, another computer) comes first,
   then the versions agents built on it, each one once */
function zywaZDomu(p) { return (p.odczyt ||= zywaWKolejce(p, () => { p.odczyt = null; return zywaZDomuRaz(p).catch(err => { console.error(err); return false; }); })); }
async function zywaZDomuRaz(p, wrocila = false) {
  if (p.l) return true; // what others do comes through the room
  if (p.wDrodze && !await zywaWyslij(p)) return false;
  if (!p.dom || !await praceCzytaj(true) || PRACE.padlo) return false; // padlo: the house did not answer and the list is the former one
  let rzecz = (PRACE.lista || []).find(x => x.id === p.dom.id);
  if (!rzecz && !p.dom.odlozona) { // put away, or the list is too short for it
    rzecz = await pracaPelna(p.dom.id, null); if (!rzecz) return false;
    if (rzecz.odlozone) { zywaOdlozona(p); return true; }
  }
  if (!rzecz) return true;
  if (p.dom.odlozona) { p.dom = { ...p.dom, odlozona: false }; zywaDomZapamietaj(p); }
  if (rzecz.wersja > p.dom.w) {
    const c = await zywaCechyW(p.dom.id, rzecz.wersja);
    if (!c) return false;
    // an agent's version that came in both here and there is common ground: without this what it added would stand twice
    const ich = c.wzieto && typeof c.wzieto === 'object' ? c.wzieto : {}, maja = x => (ich[x.id] || 0) >= x.w;
    let baza = p.dom.baza;
    for (const x of p.dom.doszly) if (maja(x)) baza = ZS.zastosuj(baza, ZS.przenies(x.latka, ZS.roznica(x.baza, baza)).latka);
    const r = ZS.rowne(baza, c.stan) ? { weszlo: 0, nic: true } : zywaWpusc(p, { baza, nowy: c.stan, kto: t('Ty, gdzie indziej'), skad: { id: p.dom.id, w: rzecz.wersja }, swoje: true }), wzieto = { ...p.dom.wzieto };
    for (const [k, v] of Object.entries(ich)) if (Number.isInteger(v) && v > (wzieto[k] || 0)) wzieto[k] = v;
    const reka = r.nic ? zywaZeSoba(p.dom.reka, baza, c.stan) : p.d.stan;
    p.dom = { ...p.dom, w: rzecz.wersja, baza: ZS.rowne(c.stan, reka) ? reka : c.stan, reka, slad: zywaCzeka(p.dom) ? '' : zywaSlad(p), wzieto, doszly: p.dom.doszly.filter(x => !maja(x)) }; zywaDomZapamietaj(p);
    if (r.weszlo) jtoast(t('„{0}”: weszło to, co zmieniłeś gdzie indziej.', p.nazwa), null, 6000);
  }
  for (const x of praceLista(p.gosc).filter(x => x.z === p.dom.id && !x.jego).reverse()) { // the oldest first
    if ((p.dom.wzieto[x.id] || 0) >= x.wersja) continue;
    const c = await zywaCechyW(x.id, x.wersja), swoj = c ? lstr(c.opis, 60) : '', opisana = !!swoj && swoj !== lstr(rzecz.cechy && rzecz.cechy.opis, 60), baza = c && await zywaSkadWyrosla(p, x, c, opisana);
    if (!baza) continue; // the house did not give it now: the next act asks again
    const nazwa = opisana ? swoj : x.nazwa.replace(/ \(kopia\)$/, '') !== p.dom.nazwa ? lstr(x.nazwa, 60) : '';
    const w = zywaWpusc(p, { baza, nowy: c.stan, kto: x.od, nazwa, skad: { id: x.id, w: x.wersja } });
    p.dom = { ...p.dom, wzieto: { ...p.dom.wzieto, [x.id]: x.wersja }, doszly: [...p.dom.doszly, { id: x.id, w: x.wersja, baza, latka: w.latka }] }; zywaDomZapamietaj(p); pracaWidziana(x.id);
    if (w.weszlo || w.sporne || w.obce) zywaPowiedzWejscie(p, x, w); // a word-for-word copy says nothing
  }
  if (!p.tDom && !wrocila) zywaPoruszona(p); // the house was silent, or the page was closed, before this could go
  return true;
}
function zywaPowiedzWejscie(p, x, w) {
  const ustapilo = w.sporne ? ' ' + t('Tam, gdzie zmieniłeś to samo, zostało Twoje ({0}).', w.sporne) : '';
  if (!w.weszlo) { jtoast(t('{0} oddał wersję „{1}”, ale nic z niej nie weszło.', x.od, p.nazwa) + ustapilo, { label: t('Zobacz'), act: () => obejrzyjPrace(x) }, 9000); return; }
  jtoast(x.od + ' · ' + p.nazwa + ': ' + w.krok.nazwa + '.' + (w.ubylo ? ' ' + t('Ubyło rzeczy: {0}.', w.ubylo) : '') + ustapilo, { label: t('Cofnij'), act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { nr: w.krok.nr })) }, 12000);
}
/* a window whose work this browser has never seen: the layout names the thing in the house (another device), or somebody opened a
   version from the house („Zobacz”, the Warsztat). undefined: nothing to bring; null: the house did not give it */
async function zywaStanZDomu(w, e, d) {
  const od = w.st.praca && typeof w.st.praca.id === 'string' ? { id: w.st.praca.id, wersja: w.st.praca.wersja, moja: w.st.praca.moja && !w.st.oglad } : typeof w.st.zywaDom === 'string' && GOSC_ID.test(w.st.zywaDom) ? { id: w.st.zywaDom, wersja: null, moja: true } : null;
  if (!od) return undefined;
  const r = await pracaPelna(od.id, od.moja ? null : od.wersja), c = r && r.cechy;
  if (!c || !c.stan || typeof c.stan !== 'object') return null;
  const format = c.format || (guestNow(c.gosc) || {}).format || null; // a work laid before the shapes had names has the shape its tool makes
  if (!zywaUmie(e, d, { gosc: c.gosc, format })) throw new Error(t('to narzędzie nie umie otworzyć tej pracy'));
  const napisy = l => arr(l).filter(s => typeof s === 'string'), bez = napisy(c.bez), samo = napisy(c.samo);
  const wspolne = { gosc: c.gosc, format };
  return od.moja ? { ...wspolne, stan: c.stan, bez, samo, dom: { id: r.id, w: r.wersja, baza: c.stan, reka: c.stan, nazwa: lstr(c.nazwa, 80), wzieto: c.wzieto && typeof c.wzieto === 'object' ? c.wzieto : {}, doszly: [], ...(bez.length ? { bez: true } : {}) } } : { ...wspolne, stan: c.stan, bez, samo, zrodlo: { id: r.id, w: r.wersja, nazwa: lstr(c.nazwa, 80), ...(typeof dawnaWersja === 'function' && dawnaWersja(r.id, r.wersja) ? { dawna: true } : {}) } };
}
/* </zywa-dom> */

/* the numbers of the versions of a thing, the newest first; [] when the house does not say */
const pracaHistoria = id => fetch(new URL('/api/srodowisko/rzecz?historia=60&id=' + encodeURIComponent(id), location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  .then(r => (r.ok ? r.json() : null)).then(d => arr(d && d.historia).map(h => h && h.akt).filter(Number.isInteger).sort((a, b) => b - a)).catch(() => []);
/* an act of the house may be an agent's version of a work that is open here: the list is read again a moment later, not more often
   than every three seconds, and only when such a work stands in some window */
let zywaDomZegar = 0, zywaDomOst = 0, zywaDomNie = 0;
const zywaOtwarte = () => { const k = new Set([...LIVE.values()].map(e => e.zywa).filter(Boolean)); return [...ZYWE.values()].filter(p => (p.dom || p.wDrodze) && k.has(p.klucz)); };
function zywaSluchajDomu(ms = 1200) {
  if (zywaDomZegar || document.hidden || !zywaMoja() || !zywaOtwarte().length) return;
  zywaDomZegar = setTimeout(async () => {
    zywaDomZegar = 0; zywaDomOst = Date.now();
    let nie = false; for (const p of zywaOtwarte()) if (!await zywaZDomu(p)) nie = true;
    zywaDomNie = nie ? zywaDomNie + 1 : 0; if (nie) zywaSluchajDomu(Math.min(300000, 8000 * 2 ** zywaDomNie)); // the house was silent just when something came: it is asked again, not left until the next act
  }, Math.max(ms, zywaDomOst + 3000 - Date.now()));
}
document.addEventListener('jk:akt', () => zywaSluchajDomu());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { zywaSluchajDomu(300); return; }
  // a big one keeps its pace, or six looks at another tab would be six versions of five megabytes; its clock goes on in a hidden tab
  for (const p of ZYWE.values()) if (!p.l && (zywaCzeka(p.dom) || p.wDrodze) && zywaMoja() && !(p.tDom && p.domBajtow > 1e6 && Date.now() - (p.domT || 0) < zywaOdstep(p))) zywaDoDomu(p, { sama: true, zegnaj: zywaBajtow(p.d.stan) < 60000 }); // he leaves: what waited for a quiet moment goes now
});

/* ---------- his hand on it ---------- */
async function zywaZostaw(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa);
  if (!p) return null;
  p.idzie = true; zywaGuzik(id);
  const r = await zywaDoDomu(p, { okno: e, przywroc: true, razem: !p.dom }); p.idzie = false; zywaGuzik(id);
  if (r.ok) zywaDoPokoju(p, !!r.nowa); // from now on it lives in its room
  if (!r.ok) jtoast(r.powod, null, 9000);
  else if (r.nowa) jtoast(t('„{0}” leży w Jaskini. Agenci widzą ją na bieżąco, a ich zmiany wejdą tutaj jako kroki z podpisem.', r.nazwa), null, 9000);
  return r;
}
/* his word on who builds here: agents at once, step by step, or only by proposals. The house keeps it with the work (cecha razem) */
async function zywaRazem(p) {
  const na = !p.razem; if (!na && p.l) await zywaPunkt(p); // what they built until now goes home first, under their names
  const r = await fetch(new URL('/api/srodowisko/ruch', location.href).href, { method: 'POST', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ op: uid('jk-razem-').replace(/[^A-Za-z0-9_-]/g, '').padEnd(12, '0'), co: 'poloz', rzecz: p.dom.id, wersja: 'dowolna', zmiany: { razem: na || null } }) }).then(q => q.json()).catch(() => null);
  if (!r || !r.ok) { jtoast(t('Dom tego teraz nie zapisał{0}.', r && r.blad ? ': ' + String(r.blad).slice(0, 120) : ''), null, 7000); return; }
  p.razem = na; jtoast(na ? t('„{0}”: agenci budują tu od razu. Każdy ich krok ma podpis i cofniesz go jednym kliknięciem.', p.nazwa) : t('„{0}”: agenci tylko patrzą i proponują.', p.nazwa), { label: t('Cofnij'), act: () => zywaRazem(p) }, 8000);
}
/* the word from the chat under the window takes the work along, as it stands at this second (52b-prace.js, pracaDoSlowa) */
function zywaDoSlowa(e, p) {
  return Promise.race([zywaDoDomu(p, { okno: e }), new Promise(r => setTimeout(() => r({ ok: false, powod: t('dom długo jej nie odbierał') }), 7000))])
    .then(r => (r.ok ? { id: r.id, wersja: r.wersja, nazwa: r.nazwa } : { brak: r.powod }));
}
function zywaDomGuzik(c, p) {
  if (!zywaMoja() || !p.gosc || L.wins[c.id]?.st.oglad || (p.l && p.moge && !p.dom)) return []; // the last one: a scene of somebody else he is in already lies in the house
  const lezy = !!p.dom && !p.dom.odlozona, kiedy = p.domT ? ' ' + t('Ostatnio poszła: {0}.', pracaGodzina(p.domT)) : '';
  const tytul = p.dom && !lezy ? t('„{0}” jest w domu odłożona. Kliknij, a wróci i agenci znowu ją zobaczą.', p.dom.nazwa) : lezy ? t('„{0}” leży w Jaskini: agenci widzą ją na bieżąco, a ich zmiany wchodzą tu jako kroki z podpisem.', p.dom.nazwa) + kiedy : t('Połóż tę pracę w Jaskini: agenci zbudują na niej razem z Tobą, a każdy ich krok cofniesz jednym kliknięciem.');
  return [h('button', { class: 'jk-tb ok-narz' + (lezy ? ' on' : ''), type: 'button', disabled: !!p.idzie, title: tytul, 'aria-label': tytul, 'aria-pressed': String(lezy), onclick: () => zywaZostaw(c.id) }, icon('t_praca', 13), lezy ? null : h('span', { class: 'ok-opis', text: t('Zostaw w Jaskini') }))];
}
