/* ---------- the other one: comparing, sets, chance, four versions at once (24 Dec 2026, Opus Code) ----------
   Jozz, 21 Nov: two cars under one hand, each on its own settings, to see what one value does. 23 Dec, after three minutes of it: „te suwaki nawet tak
   minimalne jak te co mamy (…) mocno podjarały”, and in the same evening: „może coś szalonego jeszcze wymyślimy”. So the panel of one of them shows the
   values of both; the cars stand on one ground from the same start; and when he does not know what he is looking for, four of them get settings by chance,
   he drives them all with one hand, keeps the best and lets the next four grow out of it. Nothing here knows a car: it works for every tool that says the
   ranges of its parts (jk.praca, opis), so also for worlds, light and creatures. */
/* <zywa-obok> (worker/praca-obok.test.mjs) */
/* the work this one is compared with: under the same keys, from the same tool, and not the same one. One of four is compared with the one it grew out of */
function zywaObokOkna(g) {
  const p = ZYWE.get(LIVE.get(g)?.zywa); if (!p || !L.wins[g]) return null;
  const inne = wejscieRazem(g).filter(x => x.id !== g && x.zywa !== p.klucz && ZYWE.has(x.zywa) && zywaNarz(x) === zywaNarz(LIVE.get(g))), z = L.wins[g].st.wariant; return (z && inne.find(q => q.zywa === z.z)) || inne[0] || null;
}
function zywaObokCzego(e) {
  const p = zywaNaCo(e), g = zywaGosp(e) || (p && ([...LIVE.values()].find(x => x.zywa === p.klucz) || {}).id), x = g && zywaObokOkna(g); if (!x) return null;
  const q = ZYWE.get(x.zywa); return { klucz: q.klucz, okno: x.id, nazwa: winTitle(x.id), stan: q.d.stan, w: q.w };
}
/* a panel that asked hears whenever the other one has moved, or is another one, or none; and the strip under a compared window says what it differs in */
function zywaObokMow() {
  for (const e of LIVE.values()) {
    if (e.zywaObokChce) { const o = zywaObokCzego(e), k = o ? o.klucz + ':' + o.w + ':' + o.nazwa : ''; if (k !== e.zywaObokK) { e.zywaObokK = k; liveTalk(e, { type: 'praca-obok', obok: o && { nazwa: o.nazwa, stan: o.stan } }); } }
    if (!e.zywa || !ZYWE.has(e.zywa)) continue; const x = zywaObokOkna(e.id), p = ZYWE.get(e.zywa), q = x && ZYWE.get(x.zywa), k = q ? p.w + ':' + q.klucz + ':' + q.w : ''; if (k !== (e.rozniK || '')) { e.rozniK = k; const n = q ? zywaRoznice(p, q) : ''; const wz = q ? winTitle(x.id) : ''; if (n !== (e.rozni || '') || wz !== e.rozniOd) { e.rozni = n; e.rozniOd = wz; liveChanged(e); } }
  }
}
/* what this one differs in from the other, the biggest first, in his words: „Moc 2,1 × (1,5 ×)” */
function zywaRoznice(p, q, ile = 3) {
  const l = []; for (const o of ZS.roznica(q.d.stan, p.d.stan)) {
    if (!('b' in o && 'j' in o) || o.s[0] === 'zestawy' || o.s.at(-1) === 'nazwa') continue; const op = p.opis[zywaSlowa(o.s)] || {}; if (op.ukryj || op.polecenie || (o.j !== null && typeof o.j === 'object') || (o.b !== null && typeof o.b === 'object')) continue;
    const R = Number.isFinite(op.od) && Number.isFinite(op.do) && op.do > op.od ? op.do - op.od : 0, waga = typeof o.j === 'number' && typeof o.b === 'number' ? Math.abs(o.j - o.b) / (R || Math.max(Math.abs(o.b), Math.abs(o.j), 1e-9)) : 0.5; l.push([waga, zywaCzesc(p, o.s) + ' ' + zywaNapis(p, o.s, o.j) + ' (' + zywaNapis(p, o.s, o.b) + ')']);
  }
  l.sort((a, b) => b[0] - a[0]); return l.slice(0, ile).map(x => x[1]).join(' · ') + (l.length > ile ? ' · +' + (l.length - ile) : '');
}
const zywaNapis = (p, s, v) => { const o = p.opis[zywaSlowa(s)] || {}; if (typeof v === 'number') { const m = o.krok > 0 ? Math.max(0, Math.min(3, Math.ceil(-Math.log10(o.krok) - 1e-9))) : 2; return String(+v.toFixed(m)).replace('.', ',') + (o.jedn ? ' ' + o.jedn : ''); } if (typeof v === 'boolean') return t(v ? 'tak' : 'nie'); const w = arr(o.wybor).find(x => (Array.isArray(x) ? x[0] : x) === v); return lstr(Array.isArray(w) ? w[1] : v, 24); };
/* the cars (figures, cursors) of windows that are compared stand in one another's scene; for the tool each is a shadow (cien) that takes nobody's place */
/* Which of the others a window is, seen from this one. The one its panel compares with is the first, and blue: its marks at the sliders, its ghost in the
   picture and its line in the chart of a ride (52l) are one colour, so nobody has to read a legend twice */
const ZYWA_BARWY = ['#6aa8ff', '#45d0a4', '#ff8ad0'];
function zywaObokNr(g, x) { const p = zywaObokOkna(g), l = wejscieRazem(g).filter(o => o.id !== g).sort((a, b) => (b === p) - (a === p)); return Math.max(0, l.findIndex(o => o.id === x)) % 3; }
function zywaGdzieObok(e, p, x) {
  const byly = new Set(); for (const o of wejscieRazem(e.id)) { const q = o !== e && ZYWE.get(o.zywa); if (q && q !== p && !byly.has(q) && zywaNarz(o) === zywaNarz(e)) { byly.add(q); zywaGdzie(q, e.id, { x, imie: winTitle(e.id), cien: true, barwa: ZYWA_BARWY[zywaObokNr(o.id, e.id)] }); } }
}
function zywaCienie() { for (const p of ZYWE.values()) for (const o of (p.miejsca || new Map()).keys()) { const w = LIVE.get(o); if (w && w.zywa !== p.klucz && !(w.sceny && w.sceny.has(p.klucz)) && !wejscieRazem(o).some(x => x.zywa === p.klucz)) zywaGdzie(p, o, null); } }

/* <skala> How much of a number a step on its slider is: word for word the scale of the panel „Pod ręką” (public/narzedzia/pod-reka/guest.html, where the reasons stand; worker/skala-suwaka.test.mjs
   keeps the two the same). A rat with 25 points of life in a range up to 5000 got 2524.495 of them by one throw of the dice */
const ZYWA_POCZATEK_W = 0.35, zywaOkragly = (r) => { const p = Math.pow(10, Math.floor(Math.log10(r) + 1e-9)), k = r / p; return (k >= 5 - 1e-9 ? 5 : k >= 2 - 1e-9 ? 2 : 1) * p; };
const zywaKrzywizna = (u) => { let a = 0.01, b = 80; for (let i = 0; i < 60; i++) { const c = (a + b) / 2; if (Math.expm1(ZYWA_POCZATEK_W * c) / Math.expm1(c) > u) a = c; else b = c; } return (a + b) / 2; }; // tak wygięta, żeby liczba początkowa stanęła w tym miejscu pola
function zywaSkala(o, v) {
  if (!Number.isFinite(o.od) || !Number.isFinite(o.do)) return null; const R = o.do - o.od, m = Number.isFinite(o.domyslna) ? o.domyslna : v, u = (m - o.od) / R, cala = !(o.krok > 0) && R >= 200 && [o.od, o.do, m].every(Number.isInteger);
  return { od: o.od, do: o.do, krok: o.krok > 0 ? o.krok : cala ? Math.max(1, zywaOkragly(R / 1000)) : R > 0 ? zywaOkragly(R / 200) : 1, swoj: true, poza: !!o.poza, cala, staly: o.krok > 0, drobny: cala ? 1 : zywaOkragly(Math.max(R * 1e-6, Math.abs(m - o.od) / 100) || 1), krzywa: R > 0 && o.od >= 0 && u > 0 && u < 0.05 ? zywaKrzywizna(u) : 0 };
}
const zywaNaPole = (z, x) => { const u = (x - z.od) / (z.do - z.od); return z.krzywa ? (u <= 0 ? u : Math.log1p(u * Math.expm1(z.krzywa)) / z.krzywa) : u; };
const zywaZPola = (z, q) => z.od + (z.do - z.od) * (z.krzywa && q > 0 ? Math.expm1(q * z.krzywa) / Math.expm1(z.krzywa) : q);
const zywaKrokPrzy = (z, x) => (z.krzywa && !z.staly ? Math.max(z.drobny, Math.pow(10, Math.floor(Math.log10(Math.max(Math.abs(x), 1e-6)) + 1e-9) - 1)) : z.krok);
/* </skala> */
/* Settings by chance. Only parts that say their range (opis: od, do) and are not locked; sila: how far a value goes, as a part of its range; from 1 on it is
   anywhere, and where the tool lets a value out of its range, also past its end. A colour goes the same way, towards a chance one */
function zywaLosowe(stan, opisy, sila, zamki = [], los = Math.random, tylko = null) { // tylko: the address of one part or one group, the rest stays
  const zam = new Set(arr(zamki).map(a => JSON.stringify(a))), wsrod = s => { const a = ZS.adres(stan, s); return a.every((k, i) => i >= tylko.length || tylko[i] === k); }, n = () => (los() + los() + los() - 1.5) * 1.4; let ile = 0;
  const barwa = v => { const h = v.length === 4 ? [...v.slice(1)].map(c => c + c).join('') : v.slice(1), s = Math.min(1, sila * 0.7); return '#' + [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - s) + los() * 255 * s).toString(16).padStart(2, '0')).join(''); };
  const go = (x, s) => {
    const o = opisy[zywaSlowa(s)] || {}; if (s.length && (o.ukryj || o.polecenie || s[0] === 'zestawy' || zam.has(JSON.stringify(ZS.adres(stan, s))) || (tylko && !wsrod(s)))) return x;
    if (typeof x === 'number' && Number.isFinite(o.od) && Number.isFinite(o.do) && o.do > o.od) {
      const R = o.do - o.od, z = zywaSkala(o, x), k = z.krok; const mn = Math.min(o.od, x), mx = Math.max(o.do, x);
      if (z.krzywa) { // chance goes along the slider, not along the number
        let u = sila >= 1 ? los() * (o.poza ? 1.1 : 1) : zywaNaPole(z, x) + n() * sila; if (!(o.poza && sila >= 1)) u = Math.min(1, Math.max(0, u < 0 ? -u : u > 1 ? 2 - u : u));
        const y = zywaZPola(z, u), kr = zywaKrokPrzy(z, y), w = +Math.max(mn, Math.round(y / kr) * kr).toFixed(6), v = o.poza && sila >= 1 ? w : Math.min(mx, w); if (v !== x) ile++; return v;
      }
      let v = sila >= 1 ? o.od + los() * R * (o.poza ? 1.5 : 1) : x + n() * sila * R;
      if (!(o.poza && sila >= 1)) { v = v < mn ? 2 * mn - v : v > mx ? 2 * mx - v : v; v = Math.min(mx, Math.max(mn, v)); } // bounced off the end, not stuck to it: a car with a drive of zero is no version to choose from
      v = +(o.od + Math.round((v - o.od) / k) * k).toFixed(6); if (!(o.poza && sila >= 1)) v = Math.min(mx, Math.max(mn, v)); /* rounding does not go past the end: 0 to 5999 gave 6000 */ if (v !== x) ile++; return v;
    }
    if (typeof x === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)) { const v = barwa(x); if (v !== x) ile++; return v; }
    if (Array.isArray(x)) return x.length > 400 ? x : x.map((q, i) => go(q, [...s, i]));
    return zywaGrupa(x) ? Object.fromEntries(Object.entries(x).map(([k, q]) => [k, go(q, [...s, k])])) : x;
  };
  const nowy = go(stan, []); return { stan: nowy, ile };
}
function zywaLosuj(p, { sila = 0.2, zamki = [], tylko = null } = {}) {
  const r = zywaLosowe(p.d.stan, p.opis, Math.max(0.01, Math.min(1, Number(sila) || 0.2)), zamki, Math.random, Array.isArray(tylko) && tylko.length ? tylko : null), l = ZS.roznica(p.d.stan, r.stan); if (!l.length) return { ile: 0 };
  zywaZmiana(p, l, { nazwa: t('losowanie: {0}', tn(r.ile, 'wartość', 'wartości', 'wartości')) }); return { ile: r.ile };
}

/* Sets: the values put aside under a number from 1 to 9. They lie in the work itself (zestawy: [{ id: 'z3', nazwa, w: { 'naped/moc': 2 } }], parts named as in a
   link), so whoever opens the work has them, an agent can write one, and Ctrl+Z knows them. The digit puts them back while he drives, Shift and the digit
   puts aside, with the panel open or not */
const zywaDrogaCzesci = a => a.map(k => (typeof k === 'string' && k[0] === '#' ? ':' + k.slice(1) : String(k))).join('/');
function zywaWDrodze(stan, droga) { let x = stan; const a = []; for (const k of String(droga).split('/')) { const q = Array.isArray(x) && /^\d+$/.test(k) ? Number(k) : k[0] === ':' ? '#' + k.slice(1) : k; a.push(q); const z = ZS.znajdz(stan, a); if (!z) return null; x = z.wartosc; } return ZS.znajdz(stan, a); }
/* What a set may hold: numbers, colours, yes and no, choices; no names, nothing hidden, no commands, no map with a thousand blocks. The same sieve stands
   where a set is put aside and where a digit puts it back: the set may have been written by somebody else in the scene, and the change is signed by the one
   who pressed (Fable, 24 Dec) */
const ZYWA_ZESTAW = 300, zywaPozaZestawem = (opisy, s) => { const o = opisy[zywaSlowa(s)] || {}, k = s.at(-1); return !!(o.ukryj || o.polecenie) || s[0] === 'zestawy' || k === 'nazwa' || (k === 'id' && typeof s.at(-2) === 'number'); };
const zywaDoZestawu = (opisy, s, x) => typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x)) || (typeof x === 'string' && (Array.isArray((opisy[zywaSlowa(s)] || {}).wybor) || /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)));
function zywaZZestawu(opisy, s, v, jest) { // what of it may come back to this part; undefined: nothing
  for (let i = 1; i <= s.length; i++) if (zywaPozaZestawem(opisy, s.slice(0, i))) return undefined; if (typeof v !== typeof jest || !zywaDoZestawu(opisy, s, v)) return undefined;
  const o = opisy[zywaSlowa(s)] || {}; if (Array.isArray(o.wybor)) return o.wybor.some(q => (Array.isArray(q) ? q[0] : q) === v) ? v : undefined;
  return typeof v === 'number' && !o.poza && Number.isFinite(o.od) && Number.isFinite(o.do) ? Math.min(Math.max(o.do, jest), Math.max(Math.min(o.od, jest), v)) : v;
}
function zywaWartosci(stan, opisy) {
  const w = {}; let n = 0;
  const go = (x, s) => {
    if (s.length && zywaPozaZestawem(opisy, s)) return;
    if (zywaDoZestawu(opisy, s, x)) { n++; w[zywaDrogaCzesci(ZS.adres(stan, s))] = x; }
    else if (Array.isArray(x)) { if (x.length <= 300) x.forEach((q, i) => go(q, [...s, i])); else n = 1e9; } else if (zywaGrupa(x)) for (const q in x) go(x[q], [...s, q]);
  };
  go(stan, []); return n && n <= ZYWA_ZESTAW ? w : null;
}
const zywaZestawy = p => (p && zywaGrupa(p.d.stan) ? arr(p.d.stan.zestawy).filter(z => z && /^z[1-9]$/.test(z.id) && zywaGrupa(z.w)) : []);
function zywaZestaw(p, nr, odloz = false) {
  if (!p || !(nr >= 1 && nr <= 9) || (p.l && !p.moge)) return null; const id = 'z' + nr, z = zywaZestawy(p).find(x => x.id === id);
  if (odloz) {
    const w = zywaWartosci(p.d.stan, p.opis); if (!w || !zywaGrupa(p.d.stan)) return null;
    const nowe = z ? p.d.stan.zestawy.map(x => (x && x.id === id ? { ...x, w } : x)) : [...arr(p.d.stan.zestawy), { id, nazwa: '', w }].sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1)), r = ZS.roznica(p.d.stan, { ...p.d.stan, zestawy: nowe }); if (r.length) zywaZmiana(p, r, { nazwa: t('zestaw {0} odłożony', nr) }); return { nr, odlozony: true };
  }
  if (!z) return null; const l = []; for (const k of Object.keys(z.w).slice(0, ZYWA_ZESTAW)) { const q = k.length < 400 ? zywaWDrodze(p.d.stan, k) : null, v = q ? zywaZZestawu(p.opis, q.s, z.w[k], q.wartosc) : undefined; if (v !== undefined && v !== q.wartosc) l.push({ s: q.s, b: q.wartosc, j: v }); }
  if (l.length) zywaZmiana(p, l, { nazwa: t('zestaw {0}', nr) + (z.nazwa ? ': ' + lstr(z.nazwa, 24) : '') }); return { nr, ile: l.length, nazwa: lstr(z.nazwa || '', 24) };
}
/* a digit pressed in a window that hands its keys over (52i): true when it was his set. Only the work under his hand: two compared cars may stand on two sets */
function zywaCyfra(e, m) {
  const nr = m.co === 'keydown' && !m.repeat && /^Digit[1-9]$/.test(m.code) ? Number(m.code[5]) : 0, g = nr ? LIVE.get(czyjBok(e.id) || e.id) : null, p = g && ZYWE.get(g.zywa); if (!p) return false;
  const r = m.shift || zywaZestawy(p).some(z => z.id === 'z' + nr) ? zywaZestaw(p, nr, m.shift) : null; if (!r) return false;
  jtoast(r.odlozony ? t('Zestaw {0} odłożony. Wraca klawiszem {0}, także w czasie jazdy.', nr) : t('Zestaw {0}', nr) + (r.nazwa ? ': ' + r.nazwa : '') + (r.ile ? '' : ' · ' + t('już tak stoi')), null, r.odlozony ? 3500 : 1200); return true;
}
/* </zywa-obok> */
setInterval(() => { if (!document.hidden) zywaObokMow(); }, 200); setInterval(zywaCienie, 2500);

/* ---------- four at once ----------
   The four take the whole field: the window he was in leaves its place for as long as they stand, and comes back to it exactly (st.wraca, 10-model.js,
   wrocZCzworki). No window loads anew between one four and the next, only the values change. */
const zywaRodzina = id => { const g = (L.wins[id]?.st || {}).razem; return g ? allIds().filter(x => L.wins[x].st?.razem === g && (L.wins[x].st.wariant || {}).gr === g) : []; }; // the versions that grew out of one window
const zywaPierwszy = id => { const w = L.wins[id]?.st?.wariant; return w ? allIds().find(x => LIVE.get(x)?.zywa === w.z && !L.wins[x].st.wariant && L.wins[x].st.razem === w.gr) || null : zywaRodzina(id).length ? id : null; }; // the window they grew out of
/* „from the start” (window contract): a tool that knows what a try is begins it anew, so the compared ones set off together; another one lets it pass */
function zywaOdStartu(ids, n = 0) {
  const e = ids.map(x => LIVE.get(x)); if (ids.some(x => !L.wins[x])) return; if (!e.every(x => x && x.hello && ZYWE.has(x.zywa))) { if (n < 90) setTimeout(() => zywaOdStartu(ids, n + 1), 300); return; }
  setTimeout(() => { for (const x of e) if (LIVE.get(x.id) === x) liveTalk(x, { type: 'od-startu' }); }, n ? 700 : 60);
}
const CZWORKA_SILA = [0.55, 1, 1.8]; // one close to it, one further, one wild: with three alike he would drive the same car three times
async function zywaWarianty(id, { sila = 0.2, zamki = [] } = {}) {
  const e = LIVE.get(id), w = L.wins[id], p = e && ZYWE.get(e.zywa); if (!p || phone) return false; if (zywaRodzina(id).length) { zywaDalejOd(id, sila); return true; }
  if (!zywaLosowe(p.d.stan, p.opis, 0.5, zamki).ile) { jtoast(t('Nie ma tu czego losować: to narzędzie nie mówi, od ilu do ilu idą jego wartości.')); return false; }
  const rdzen = p.nazwa.replace(/ [B-Z]$/, ''), tytul = winTitle(id).replace(/ [B-Z]$/, ''), lit = zywaLitery(rdzen, tytul).slice(0, 3), klucze = [];
  for (const [i, l] of lit.entries()) { const k = await zywaKopia(p, rdzen + ' ' + l, zywaLosowe(p.d.stan, p.opis, Math.min(1, sila * CZWORKA_SILA[i]), zamki).stan, t('losowanie')); if (!k) return false; klucze.push(k); }
  if (!L.wins[id] || klucze.length < 3) return false;
  const gr = 'r' + Math.random().toString(36).slice(2, 9), wziete = new Set(), ids = lit.map(() => { const n = newWinId(wziete); wziete.add(n); return n; }), baza = { ...JSON.parse(JSON.stringify(w.st)), ...zywaStOkna(w, p) }; for (const k of ['zywaDom', 'praca', 'oglad', 'razem', 'bok', 'wariant', 'wraca', 'stan', 'panele']) delete baza[k];
  const pin = w.type === 'gra' ? w.pin || store.sel : null, g = (e.gosc || {}).id, widok = g && zywaWidok(id + ':' + g);
  commit(t('cztery wersje: {0}', p.nazwa), () => {
    const cale = L.max === id; if (L.max) { L.max = null; L.lens = false; } const st = L.wins[id].st, bylo = L.floats.find(x => x.id === id), sam = !bylo && leafIds(L.tree).length < 2; delete L.wins[id].czat;
    st.wraca = { gr, ...(st.razem ? { razem: st.razem } : {}), ...(cale ? { cale } : {}), ...(sam ? {} : JSON.parse(JSON.stringify(bylo ? { plywa: bylo } : { drzewo: L.tree }))) }; st.razem = gr;
    ids.forEach((n, i) => { L.wins[n] = { type: w.type, z: 1, pin, title: tytul + ' ' + lit[i], st: { ...JSON.parse(JSON.stringify(baza)), zywa: klucze[i], razem: gr, wariant: { z: p.klucz, gr, sila, zamki } } }; });
    if (sam) { L.tree = splitAt(L.tree, id, 'right', ids[0], 0.5); L.tree = splitAt(L.tree, id, 'bottom', ids[1], 0.5); L.tree = splitAt(L.tree, ids[0], 'bottom', ids[2], 0.5); return; }
    const cw = { x: 0, y: 0, w: 0.5, h: 0.5 }; if (bylo) { Object.assign(bylo, cw); L.floats.push(L.floats.splice(L.floats.indexOf(bylo), 1)[0]); } else floatOut(L, id, cw);
    ids.forEach((n, i) => L.floats.push({ id: n, x: i === 1 ? 0 : 0.5, y: i ? 0.5 : 0, w: 0.5, h: 0.5, anchor: null }));
  });
  if (widok) for (const n of ids) zywaWidok(n + ':' + g, { ...widok }); wejscieMow(); focusWin(id); zywaOdStartu([id, ...ids]);
  jtoast(t('Cztery wersje, jedne klawisze. Pojeździj i w oknie najlepszej wciśnij „Od tej dalej” albo „Biorę tę”.'), null, 9000); return true;
}
/* the best of them stands in the first window, and the others grow out of it again, each time a little closer: he is getting nearer to what he looks for */
function zywaDalejOd(id, sila0) {
  const a = zywaPierwszy(id), pa = a && ZYWE.get(LIVE.get(a)?.zywa), pn = ZYWE.get(LIVE.get(id)?.zywa); if (!pa || !pn) return;
  const l = zywaRodzina(a), w = (L.wins[l[0]].st || {}).wariant || {}, sila = sila0 || Math.max(0.04, (w.sila || 0.2) * 0.85), wzor = pn.d.stan, imie = (q, s) => (s && typeof s === 'object' && typeof q.d.stan.nazwa === 'string' ? { ...s, nazwa: q.d.stan.nazwa } : s);
  if (pn !== pa) { const r = ZS.roznica(pa.d.stan, imie(pa, wzor)); if (r.length) zywaZmiana(pa, r, { nazwa: t('wybrana: {0}', winTitle(id)) }); }
  for (const [i, x] of l.entries()) { L.wins[x].st.wariant = { ...L.wins[x].st.wariant, sila }; const q = ZYWE.get(LIVE.get(x)?.zywa); if (!q) continue; const s = zywaLosowe(wzor, pa.opis, Math.min(1, sila * (CZWORKA_SILA[i] || 1)), w.zamki).stan, r = ZS.roznica(q.d.stan, imie(q, s)); if (r.length) zywaZmiana(q, r, { nazwa: t('losowanie od: {0}', winTitle(id)) }); }
  persist(); zywaOdStartu([a, ...l]); for (const x of [a, ...l]) { RT.get(x)?.el.classList.add('flash'); setTimeout(() => RT.get(x)?.el.classList.remove('flash'), 700); }
}
/* this one: its values go into the first window as one step, the rest closes, and the layout is as before */
function zywaBiore(id) {
  const a = zywaPierwszy(id), pa = a && ZYWE.get(LIVE.get(a)?.zywa), pn = ZYWE.get(LIVE.get(id)?.zywa); if (!pa || !pn) return;
  const nazwa = winTitle(id); if (pn !== pa) { const s = pn.d.stan, r = ZS.roznica(pa.d.stan, s && typeof pa.d.stan.nazwa === 'string' ? { ...s, nazwa: pa.d.stan.nazwa } : s); if (r.length) zywaZmiana(pa, r, { nazwa: t('wybrana: {0}', nazwa) }); }
  commit(t('zostaje: {0}', nazwa), () => { for (const x of zywaRodzina(a)) closeWin(L, x); wrocZCzworki(L); }); focusWin(a);
  if (pn !== pa) jtoast(t('Wartości z „{0}” są teraz w „{1}”.', nazwa, winTitle(a)), { label: t('Cofnij'), act: () => zywaPowiedzCofniete(pa, zywaCofnij(pa, {})) }, 7000);
}
/* the two buttons in the head of each of the four */
function zywaWariantCtx(c) {
  const a = phone ? null : zywaPierwszy(c.id); if (!a || !zywaRodzina(a).length) return [];
  const b = (klasa, ik, nap, tyt, act) => h('button', { class: 'jk-tb ok-narz ok-suw ' + klasa, type: 'button', title: tyt, 'aria-label': tyt, onclick: act }, icon(ik, 13), h('span', { class: 'ok-opis', text: nap }));
  return [b('ok-dalej', 'kostka', t('Od tej dalej'), t('Ta jest najlepsza: zostaje w pierwszym oknie, a pozostałe trzy wyrosną z niej na nowo'), () => zywaDalejOd(c.id)), b('ok-biore', 'check', t('Biorę tę'), t('Te wartości zostają, pozostałe okna się zamykają'), () => zywaBiore(c.id))];
}
