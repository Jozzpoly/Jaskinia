/* ---------- żywa praca w domu: he and the agents on one work (22 Dec 2026, Opus Code) ----------
   His measure from October: „most między mną i nimi a pracą z Wami”; 15 Dec: „a pod tym czat z wami !”. Until now an agent put its
   version beside his and he looked at it as at a picture („Zobacz”): two copies, one of them to be thrown away. A living work is made of
   steps, so what an agent changed can come into the open work itself, under the agent's name, and go out with one click.
   For the agents nothing changed: a version beside his, siedlisko/1 with z and z_wersji (/umowa-okna, PRACE).
   A work goes to the house when he says so (the button in the window's bar, a word from the chat under it), never by itself. From then on
   it goes there after every quiet moment, so an agent reads what stands on his screen, and any device of his opens the same work.
   Everything that comes from outside enters one way (dokument.przyjmij): what changed between the version somebody started from and
   theirs, moved onto what stands here now. Where both touched one place, his stays. */
/* <zywa-dom> (worker/praca-zywa-dom.test.mjs runs this part with a small house at the other end) */
const ZYWA_CISZA = 6000, ZYWA_ODSTEP = 20000, ZYWA_CIAGLE = 60000, ZYWA_BAJTOW = 65536;
const zywaMoja = () => miejsceJa === true && hasMiejsce();
const zywaBajtow = stan => new TextEncoder().encode(JSON.stringify(stan)).length;
/* what goes home and what comes from there waits for its turn: a page that read its own save as somebody else's would build it in twice */
function zywaWKolejce(p, f) { return (p.kolejka = (p.kolejka || Promise.resolve()).then(f, f)); }
/* { ok, id, wersja, nazwa } or { ok: false, powod } */
const zywaDoDomu = (p, opcje = {}) => zywaWKolejce(p, () => zywaPoslij(p, opcje).catch(err => { console.error(err); return { ok: false, powod: zywaTekst(err) }; }));
async function zywaPoslij(p, { okno = null, zegnaj = false } = {}) {
  clearTimeout(p.tDom); p.tDom = 0;
  if (!zywaMoja()) return { ok: false, powod: t('Jesteś tu gościem: praca zostaje w tej przeglądarce.') };
  if (!p.gosc) return { ok: false, powod: t('to narzędzie nie leży w Jaskini, więc nie ma przy czym położyć pracy') };
  const siec = { ok: false, siec: true, powod: t('nie ma połączenia z domem; to, co zbudowałeś, zostaje w tej przeglądarce') }, nowa = !p.dom;
  if (p.wDrodze && !await zywaWyslij(p, zegnaj)) return siec;
  for (let raz = 0; raz < 3; raz++) {
    const stan = p.d.stan, d = p.dom;
    if (d && d.baza === stan) return { ok: true, id: d.id, wersja: d.w, nazwa: d.nazwa, bezZmian: !nowa, nowa };
    const bajtow = zywaBajtow(stan);
    if (bajtow > ZYWA_BAJTOW) return { ok: false, duza: true, powod: t('Ta praca ma {0} KB, a dom przyjmuje na razie najwyżej 64 KB. Zostaje w tej przeglądarce.', Math.ceil(bajtow / 1024)) };
    let nazwa = d ? d.nazwa : '', obraz = null;
    if (!d) {
      if (okno) obraz = await portretOkna(okno);
      await praceCzytaj(true);
      nazwa = pracaNazwa(stan, p.nazwa, praceLista(p.gosc).filter(x => x.jego).map(x => x.nazwa));
    }
    // kept with the work before it leaves: when the answer is lost with the page, the next one sends the very same save and learns its number
    const bez = zywaBez(p);
    p.wDrodze = { stan, nazwa, doszlo: d ? d.doszly.length : 0, bez: !!bez.bez, cialo: JSON.stringify({ op: 'jk-zp-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8), co: 'poloz', rodzaj: 'siedlisko/1',
      ...(d ? { rzecz: d.id, wersja: d.w, zmiany: { stan, ...(Object.keys(d.wzieto).length ? { wzieto: d.wzieto } : {}), ...bez } } : { cechy: { nazwa, gosc: p.gosc, stan, ...bez, ...(obraz ? { obraz } : {}), ...(p.zrodlo ? { z: p.zrodlo.id, z_wersji: p.zrodlo.w } : {}) } }) }) };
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
  if (ok) { const s = p.dom || { wzieto: {}, doszly: [] }; p.dom = { ...s, id: d.rzecz, w: d.wersja, baza: x.stan, nazwa: x.nazwa, doszly: s.doszly.slice(x.doszlo), ...(x.bez ? { bez: true } : {}) }; zywaDomZapamietaj(p); } else zywaZapisz(p);
  return { status: r.status, ok, d };
}
/* what the tool offered once and is not in the work any more: somebody took it away on purpose, and his other devices should know (zywaDopelnij) */
function zywaBez(p) { const l = p.znane.map(s => JSON.parse(s)).filter(s => !ZS.znajdz(p.d.stan, s)), b = l.filter(s => !l.some(q => q.length < s.length && q.every((k, i) => k === s[i]))).slice(0, 40).map(s => JSON.stringify(s)); return b.length || (p.dom && p.dom.bez) ? { bez: b } : {}; }
function zywaDomZapamietaj(p) {
  p.brudna = true; zywaZapisz(p); p.guziki = null; zywaGuziki(p);
  let ruszone = false; // the layout travels between his devices: with the name of the thing a phone opens the same work
  for (const sp of store.spaces) for (const w of Object.values(sp.L.wins)) if (w.st && w.st.zywa === p.klucz && w.st.zywaDom !== p.dom.id) { w.st.zywaDom = p.dom.id; ruszone = true; }
  if (ruszone) persist();
}
/* his step, an agent's or a link's sends the work home after a quiet moment; a tool's own clock never does (it would write all night) */
function zywaPoruszona(p, kto) {
  if (!p.dom || kto === 'samo' || !zywaMoja()) return;
  const teraz = Date.now();
  if (!p.tDom) p.domOd = teraz; else if (teraz - p.domOd > ZYWA_CIAGLE) return; // working without a pause: it still goes once a minute
  clearTimeout(p.tDom);
  p.tDom = setTimeout(() => zywaDoDomu(p).then(r => { if (!r.ok && !r.siec) zywaDomSlowo(p, r.powod); }), Math.max(ZYWA_CISZA, (p.domT || 0) + ZYWA_ODSTEP - teraz));
}
function zywaDomSlowo(p, powod) { if (p.domPowod === powod) return; p.domPowod = powod; jtoast(p.nazwa + ': ' + powod, null, 9000); }

/* ---------- what comes from the house ---------- */
/* a change that would break the tool stays out: a number turned into words, a list into a thing, a whole part of the work gone */
function zywaPasuje(o) {
  const r = v => (Array.isArray(v) ? 'lista' : v === null ? 'nic' : typeof v);
  if ('i' in o) return true;
  if (!('j' in o)) return o.s.length > 1;
  return !('b' in o) || r(o.b) === r(o.j) || o.b === null || o.j === null;
}
function zywaWpusc(p, { baza, nowy, kto, nazwa }) {
  const l = ZS.roznica(baza, nowy), dobre = l.filter(zywaPasuje);
  if (!dobre.length) return { weszlo: 0, sporne: 0, obce: l.length, krok: null, latka: [] };
  const r = p.d.przyjmij({ baza, latka: dobre, kto, kiedy: Date.now(), nazwa: nazwa || (x => zywaNazwij(p, x)) });
  if (r.zmiana) zywaPoszlo(p, [r.zmiana.latka], { kto, krok: r.zmiana.krok ? r.zmiana.krok.nazwa : null }, null);
  return { weszlo: r.zmiana ? r.zmiana.latka.length : 0, sporne: r.sporne.length, obce: l.length - dobre.length, krok: r.zmiana ? r.zmiana.krok : null, latka: dobre };
}
const zywaCechyW = async (id, w) => { const r = await pracaPelna(id, w); return r && r.cechy && r.cechy.stan && typeof r.cechy.stan === 'object' ? r.cechy : null; };
/* What an agent's version grew from. It may say so (z_wersji), but a hurried agent says nothing, or names the version from his word while it
   read a newer one, and then his own changes would come back to him as the agent's. So the nearest one counts: of the versions he had before
   this one was put down, and of the agent's own former one, that from which the least differs. What is named wins a draw. */
/* how much a change touches: what went and what came. By the length of the patch itself „3 became 9” was nearer than „9 came”, and his 3 was gone */
const zywaIle = l => { const dl = v => JSON.stringify(v).length, suma = w => w.reduce((n, v) => n + dl(v), 0); return l.reduce((n, o) => n + ('i' in o ? suma(o.u) + suma(o.w) : ('b' in o ? dl(o.b) : 0) + ('j' in o ? dl(o.j) : 0)), 0); };
async function zywaSkadWyrosla(p, x, c) {
  const byla = p.dom.wzieto[x.id] || 0, zw = c.z_wersji, moje = (await pracaHistoria(p.dom.id)).filter(n => n < x.wersja).slice(0, 8), kand = [];
  for (const [id, w] of [...(byla ? [[x.id, byla]] : Number.isInteger(zw) ? [[p.dom.id, zw]] : []), ...moje.map(n => [p.dom.id, n])]) {
    if (kand.some(k => k.id === id && k.w === w)) continue;
    const s = id === p.dom.id && w === p.dom.w ? p.dom.baza : (await zywaCechyW(id, w))?.stan;
    if (s) kand.push({ id, w, stan: s, ile: zywaIle(ZS.roznica(s, c.stan)) });
  }
  return kand.length ? kand.reduce((a, b) => (b.ile < a.ile ? b : a)).stan : null;
}
/* true: this page knows now everything the house knows about the work. His own newer version (a phone, another computer) comes first,
   then the versions agents built on it, each one once */
function zywaZDomu(p) { return (p.odczyt ||= zywaWKolejce(p, () => { p.odczyt = null; return zywaZDomuRaz(p).catch(err => { console.error(err); return false; }); })); }
async function zywaZDomuRaz(p) {
  if (p.wDrodze && !await zywaWyslij(p)) return false;
  if (!p.dom || !await praceCzytaj(true)) return false;
  const rzecz = (PRACE.lista || []).find(x => x.id === p.dom.id);
  if (rzecz && rzecz.wersja > p.dom.w) {
    const c = await zywaCechyW(p.dom.id, rzecz.wersja);
    if (!c) return false;
    // an agent's version that came in both here and there is common ground: without this what it added would stand twice
    const ich = c.wzieto && typeof c.wzieto === 'object' ? c.wzieto : {}, maja = x => (ich[x.id] || 0) >= x.w;
    let baza = p.dom.baza;
    for (const x of p.dom.doszly) if (maja(x)) baza = ZS.zastosuj(baza, ZS.przenies(x.latka, ZS.roznica(x.baza, baza)).latka);
    const r = ZS.rowne(c.stan, p.d.stan) ? { weszlo: 0 } : zywaWpusc(p, { baza, nowy: c.stan, kto: t('Ty, gdzie indziej') }), wzieto = { ...p.dom.wzieto };
    for (const [k, v] of Object.entries(ich)) if (Number.isInteger(v) && v > (wzieto[k] || 0)) wzieto[k] = v;
    p.dom = { ...p.dom, w: rzecz.wersja, baza: ZS.rowne(c.stan, p.d.stan) ? p.d.stan : c.stan, wzieto, doszly: p.dom.doszly.filter(x => !maja(x)) }; zywaDomZapamietaj(p);
    if (r.weszlo) jtoast(t('„{0}”: weszło to, co zmieniłeś gdzie indziej.', p.nazwa), null, 6000);
  }
  for (const x of praceLista(p.gosc).filter(x => x.z === p.dom.id && !x.jego).reverse()) { // the oldest first
    if ((p.dom.wzieto[x.id] || 0) >= x.wersja) continue;
    const c = await zywaCechyW(x.id, x.wersja), baza = c && await zywaSkadWyrosla(p, x, c);
    if (!baza) continue; // the house did not give it now: the next act asks again
    const swoj = lstr(c.opis, 60), nazwa = swoj && swoj !== lstr(rzecz && rzecz.cechy && rzecz.cechy.opis, 60) ? swoj : x.nazwa.replace(/ \(kopia\)$/, '') !== p.dom.nazwa ? lstr(x.nazwa, 60) : '';
    const w = zywaWpusc(p, { baza, nowy: c.stan, kto: x.od, nazwa });
    p.dom = { ...p.dom, wzieto: { ...p.dom.wzieto, [x.id]: x.wersja }, doszly: [...p.dom.doszly, { id: x.id, w: x.wersja, baza, latka: w.latka }] }; zywaDomZapamietaj(p); pracaWidziana(x.id);
    if (w.weszlo || w.sporne || w.obce) zywaPowiedzWejscie(p, x, w); // a word-for-word copy says nothing
  }
  return true;
}
function zywaPowiedzWejscie(p, x, w) {
  const ustapilo = w.sporne ? ' ' + t('Tam, gdzie zmieniłeś to samo, zostało Twoje ({0}).', w.sporne) : '';
  if (!w.weszlo) { jtoast(t('{0} oddał wersję „{1}”, ale nic z niej nie weszło.', x.od, p.nazwa) + ustapilo, { label: t('Zobacz'), act: () => obejrzyjPrace(x) }, 9000); return; }
  jtoast(x.od + ' · ' + p.nazwa + ': ' + w.krok.nazwa + '.' + ustapilo, { label: t('Cofnij'), act: () => zywaPowiedzCofniete(p, zywaCofnij(p, { nr: w.krok.nr })) }, 12000);
}
/* a window whose work this browser has never seen: the layout names the thing in the house (another device), or somebody opened a
   version from the house („Zobacz”, the Warsztat). undefined: nothing to bring; null: the house did not give it */
async function zywaStanZDomu(w, gosc) {
  const od = w.st.praca && w.st.praca.gosc === gosc ? { id: w.st.praca.id, wersja: w.st.praca.wersja, moja: w.st.praca.moja && !w.st.oglad } : typeof w.st.zywaDom === 'string' && GOSC_ID.test(w.st.zywaDom) ? { id: w.st.zywaDom, wersja: null, moja: true } : null;
  if (!od) return undefined;
  const r = await pracaPelna(od.id, od.moja ? null : od.wersja), c = r && r.cechy;
  if (!c || !c.stan || typeof c.stan !== 'object' || c.gosc !== gosc) return null;
  const bez = arr(c.bez).filter(s => typeof s === 'string');
  return od.moja ? { stan: c.stan, bez, dom: { id: r.id, w: r.wersja, baza: c.stan, nazwa: lstr(c.nazwa, 80), wzieto: c.wzieto && typeof c.wzieto === 'object' ? c.wzieto : {}, doszly: [], ...(bez.length ? { bez: true } : {}) } } : { stan: c.stan, bez, zrodlo: { id: r.id, w: r.wersja } };
}
/* </zywa-dom> */

/* the numbers of the versions of a thing, the newest first; [] when the house does not say */
const pracaHistoria = id => fetch(new URL('/api/srodowisko/rzecz?historia=12&id=' + encodeURIComponent(id), location.href).href, { headers: { accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) })
  .then(r => (r.ok ? r.json() : null)).then(d => arr(d && d.historia).map(h => h && h.akt).filter(Number.isInteger).sort((a, b) => b - a)).catch(() => []);
/* an act of the house may be an agent's version of a work that is open here: the list is read again a moment later, not more often
   than every three seconds, and only when such a work stands in some window */
let zywaDomZegar = 0, zywaDomOst = 0;
const zywaOtwarte = () => { const k = new Set([...LIVE.values()].map(e => e.zywa).filter(Boolean)); return [...ZYWE.values()].filter(p => (p.dom || p.wDrodze) && k.has(p.klucz)); };
function zywaSluchajDomu(ms = 1200) {
  if (zywaDomZegar || document.hidden || !zywaMoja() || !zywaOtwarte().length) return;
  zywaDomZegar = setTimeout(async () => { zywaDomZegar = 0; zywaDomOst = Date.now(); for (const p of zywaOtwarte()) await zywaZDomu(p); }, Math.max(ms, zywaDomOst + 3000 - Date.now()));
}
document.addEventListener('jk:akt', () => zywaSluchajDomu());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { zywaSluchajDomu(300); return; }
  for (const p of ZYWE.values()) if (p.tDom && zywaMoja()) zywaDoDomu(p, { zegnaj: zywaBajtow(p.d.stan) < 60000 }); // he leaves: what waited for a quiet moment goes now
});

/* ---------- his hand on it ---------- */
async function zywaZostaw(id) {
  const e = LIVE.get(id), p = e && ZYWE.get(e.zywa);
  if (!p) return null;
  p.idzie = true; zywaGuzik(id);
  const r = await zywaDoDomu(p, { okno: e }); p.idzie = false; zywaGuzik(id);
  if (!r.ok) jtoast(r.powod, null, 9000);
  else if (r.nowa) jtoast(t('„{0}” leży w Jaskini. Agenci widzą ją na bieżąco, a ich zmiany wejdą tutaj jako kroki z podpisem.', r.nazwa), null, 9000);
  return r;
}
/* the word from the chat under the window takes the work along, as it stands at this second (52b-prace.js, pracaDoSlowa) */
function zywaDoSlowa(e, p) {
  return Promise.race([zywaDoDomu(p, { okno: e }), new Promise(r => setTimeout(() => r({ ok: false, powod: t('dom długo jej nie odbierał') }), 7000))])
    .then(r => (r.ok ? { id: r.id, wersja: r.wersja, nazwa: r.nazwa } : { brak: r.powod }));
}
function zywaDomGuzik(c, p) {
  if (!zywaMoja() || !p.gosc || L.wins[c.id]?.st.oglad) return [];
  const kiedy = p.domT ? ' ' + t('Ostatnio poszła: {0}.', pracaGodzina(p.domT)) : '';
  const tytul = p.dom ? t('„{0}” leży w Jaskini: agenci widzą ją na bieżąco, a ich zmiany wchodzą tu jako kroki z podpisem.', p.dom.nazwa) + kiedy : t('Połóż tę pracę w Jaskini: agenci zbudują na niej razem z Tobą, a każdy ich krok cofniesz jednym kliknięciem.');
  return [h('button', { class: 'jk-tb ok-narz' + (p.dom ? ' on' : ''), type: 'button', disabled: !!p.idzie, title: tytul, 'aria-label': tytul, 'aria-pressed': String(!!p.dom), onclick: () => zywaZostaw(c.id) }, icon('t_praca', 13), p.dom ? null : h('span', { text: t('Zostaw w Jaskini') }))];
}
