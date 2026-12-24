/* ---------- the other one: comparing, random settings, four versions at once (24 Dec 2026, Opus Code) ----------
   Jozz, 21 Nov: two cars under one hand, each on its own settings, to see what one value does. 23 Dec, after three minutes of it: „te suwaki nawet tak
   minimalne jak te co mamy (…) mocno podjarały”, and in the same evening: „może coś szalonego jeszcze wymyślimy”. So the panel of one of them shows the
   values of both; the cars stand on one ground from the same start; and when he does not know what he is looking for, four of them get settings by chance,
   he drives them all with one hand, keeps the best and lets the next four grow out of it. Nothing here knows a car: it works for every tool that says the
   ranges of its parts (jk.praca, opis), so also for worlds, light and creatures. */
/* <zywa-obok> (worker/praca-obok.test.mjs) */
/* the work this one is compared with: under the same keys, from the same tool, and not the same one */
function zywaObokCzego(e) {
  const p = zywaNaCo(e), g = zywaGosp(e) || (p && ([...LIVE.values()].find(x => x.zywa === p.klucz) || {}).id); if (!p || !g || !L.wins[g]) return null;
  const inne = wejscieRazem(g).filter(x => x.id !== g && x.zywa !== p.klucz && ZYWE.has(x.zywa) && zywaNarz(x) === zywaNarz(LIVE.get(g))), z = (L.wins[g].st || {}).wariant, x = (z && inne.find(q => q.zywa === z.z)) || inne[0]; if (!x) return null;
  const q = ZYWE.get(x.zywa); return { klucz: q.klucz, okno: x.id, nazwa: winTitle(x.id), stan: q.d.stan, w: q.w };
}
/* a panel that asked hears whenever the other one has moved, or is another one, or none */
function zywaObokMow() { for (const e of LIVE.values()) if (e.zywaObokChce) { const o = zywaObokCzego(e), k = o ? o.klucz + ':' + o.w + ':' + o.nazwa : ''; if (k !== e.zywaObokK) { e.zywaObokK = k; liveTalk(e, { type: 'praca-obok', obok: o && { nazwa: o.nazwa, stan: o.stan } }); } } }
/* the cars (figures, cursors) of windows that are compared stand in one another's scene; for the tool each is a shadow (cien) that takes nobody's place */
function zywaGdzieObok(e, p, x) {
  const byly = new Set(); for (const o of wejscieRazem(e.id)) { const q = o !== e && ZYWE.get(o.zywa); if (q && q !== p && !byly.has(q) && zywaNarz(o) === zywaNarz(e)) { byly.add(q); zywaGdzie(q, e.id, { x, imie: winTitle(e.id), cien: true }); } }
}
function zywaCienie() { for (const p of ZYWE.values()) for (const o of (p.miejsca || new Map()).keys()) { const w = LIVE.get(o); if (w && w.zywa !== p.klucz && !wejscieRazem(o).some(x => x.zywa === p.klucz)) zywaGdzie(p, o, null); } }

/* Settings by chance. Only parts that say their range (opis: od, do) and are not locked; sila: how far a value goes, as a part of its range; from 1 on it is
   anywhere, and where the tool lets a value out of its range, also past its end. A colour goes the same way, towards a chance one */
function zywaLosowe(stan, opisy, sila, zamki = [], los = Math.random) {
  const zam = new Set(arr(zamki).map(a => JSON.stringify(a))), n = () => (los() + los() + los() - 1.5) * 1.4; let ile = 0;
  const barwa = v => { const h = v.length === 4 ? [...v.slice(1)].map(c => c + c).join('') : v.slice(1), s = Math.min(1, sila * 0.7); return '#' + [0, 2, 4].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - s) + los() * 255 * s).toString(16).padStart(2, '0')).join(''); };
  const go = (x, s) => {
    const o = opisy[s.filter(k => typeof k === 'string').join('.')] || {}; if (s.length && (o.ukryj || o.polecenie || s[0] === 'zestawy' || zam.has(JSON.stringify(ZS.adres(stan, s))))) return x;
    if (typeof x === 'number' && Number.isFinite(o.od) && Number.isFinite(o.do) && o.do > o.od) {
      const R = o.do - o.od, k = o.krok > 0 ? o.krok : R / 200; let v = sila >= 1 ? o.od + los() * R * (o.poza ? 1.5 : 1) : x + n() * sila * R; if (!(o.poza && sila >= 1)) v = Math.min(Math.max(o.do, x), Math.max(Math.min(o.od, x), v));
      v = +(o.od + Math.round((v - o.od) / k) * k).toFixed(6); if (v !== x) ile++; return v;
    }
    if (typeof x === 'string' && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(x)) { ile++; return barwa(x); }
    if (Array.isArray(x)) return x.length > 400 ? x : x.map((q, i) => go(q, [...s, i]));
    return zywaGrupa(x) ? Object.fromEntries(Object.entries(x).map(([k, q]) => [k, go(q, [...s, k])])) : x;
  };
  const nowy = go(stan, []); return { stan: nowy, ile };
}
function zywaLosuj(p, { sila = 0.2, zamki = [] } = {}) {
  const r = zywaLosowe(p.d.stan, p.opis, Math.max(0.01, Math.min(1, Number(sila) || 0.2)), zamki), l = ZS.roznica(p.d.stan, r.stan); if (!l.length) return { ile: 0 };
  zywaZmiana(p, l, { nazwa: t('losowanie: {0}', tn(r.ile, 'wartość', 'wartości', 'wartości')) }); return { ile: r.ile };
}
/* </zywa-obok> */
setInterval(() => { if (!document.hidden) zywaObokMow(); }, 200); setInterval(zywaCienie, 2500);

/* ---------- four at once ---------- */
const zywaRodzina = id => { const g = (L.wins[id]?.st || {}).razem; return g ? allIds().filter(x => L.wins[x].st?.razem === g && (L.wins[x].st.wariant || {}).gr === g) : []; }; // the versions that grew out of one window
const zywaPierwszy = id => { const w = L.wins[id]?.st?.wariant; return w ? allIds().find(x => LIVE.get(x)?.zywa === w.z && !L.wins[x].st.wariant) || null : zywaRodzina(id).length ? id : null; }; // the window they grew out of
async function zywaWarianty(id, { sila = 0.2, zamki = [] } = {}) {
  const e = LIVE.get(id), w = L.wins[id], p = e && ZYWE.get(e.zywa); if (!p || phone) return false; if (zywaRodzina(id).length) { zywaDalejOd(id, sila); return true; }
  if (!zywaLosowe(p.d.stan, p.opis, 0.5, zamki).ile) { jtoast(t('Nie ma tu czego losować: to narzędzie nie mówi, od ilu do ilu idą jego wartości.')); return false; }
  const rdzen = p.nazwa.replace(/ [B-Z]$/, ''), sa = new Set([...ZYWE.values()].map(q => q.nazwa)), lit = [...'BCDEFGHIJKLMNOPQRSTUVWXYZ'].filter(l => !sa.has(rdzen + ' ' + l)).slice(0, 3), klucze = [];
  for (const l of lit) { const k = await zywaKopia(p, rdzen + ' ' + l, zywaLosowe(p.d.stan, p.opis, sila, zamki).stan, t('losowanie')); if (!k) return false; klucze.push(k); }
  if (!L.wins[id] || klucze.length < 3) return false;
  const gr = 'r' + Math.random().toString(36).slice(2, 9), wziete = new Set(), ids = lit.map(() => { const n = newWinId(wziete); wziete.add(n); return n; }), baza = { ...JSON.parse(JSON.stringify(w.st)), ...zywaStOkna(w, p) }; for (const k of ['zywaDom', 'praca', 'oglad', 'razem', 'bok', 'wariant', 'stan', 'panele']) delete baza[k];
  const tytul = winTitle(id).replace(/ [B-Z]$/, ''), pin = w.type === 'gra' ? w.pin || store.sel : null, g = (e.gosc || {}).id, widok = g && zywaWidok(id + ':' + g);
  commit(t('cztery wersje: {0}', p.nazwa), () => {
    L.wins[id].st.razem = gr; delete L.wins[id].czat; if (L.max) { L.max = null; L.lens = false; }
    ids.forEach((n, i) => { L.wins[n] = { type: w.type, z: 1, pin, title: tytul + ' ' + lit[i], st: { ...JSON.parse(JSON.stringify(baza)), zywa: klucze[i], razem: gr, wariant: { z: p.klucz, gr, sila, zamki } } }; });
    const f = L.floats.find(x => x.id === id), miejsca = [[0.505, 0.02], [0.01, 0.505], [0.505, 0.505]];
    if (f) { Object.assign(f, { x: 0.01, y: 0.02, w: 0.485, h: 0.475 }); ids.forEach((n, i) => L.floats.push({ id: n, x: miejsca[i][0], y: miejsca[i][1], w: 0.485, h: 0.475, anchor: null })); }
    else { L.tree = splitAt(L.tree, id, 'right', ids[0], 0.5); L.tree = splitAt(L.tree, id, 'bottom', ids[1], 0.5); L.tree = splitAt(L.tree, ids[0], 'bottom', ids[2], 0.5); }
  });
  if (widok) for (const n of ids) zywaWidok(n + ':' + g, { ...widok }); wejscieMow(); focusWin(id);
  jtoast(t('Cztery wersje, jedne klawisze. Pojeździj i w oknie najlepszej wciśnij „Od tej dalej” albo „Biorę tę”.'), null, 9000); return true;
}
/* the best of them stands in the first window, and the others grow out of it again: no window loads anew, only the values change */
function zywaDalejOd(id, sila0) {
  const a = zywaPierwszy(id), pa = a && ZYWE.get(LIVE.get(a)?.zywa), pn = ZYWE.get(LIVE.get(id)?.zywa); if (!pa || !pn) return;
  const l = zywaRodzina(a), w = (L.wins[l[0]].st || {}).wariant || {}, sila = sila0 || w.sila || 0.2, wzor = pn.d.stan, imie = (q, s) => (s && typeof s === 'object' && typeof q.d.stan.nazwa === 'string' ? { ...s, nazwa: q.d.stan.nazwa } : s);
  if (pn !== pa) { const r = ZS.roznica(pa.d.stan, imie(pa, wzor)); if (r.length) zywaZmiana(pa, r, { nazwa: t('wybrana: {0}', winTitle(id)) }); }
  for (const x of l) { const q = ZYWE.get(LIVE.get(x)?.zywa); if (!q) continue; const s = zywaLosowe(wzor, pa.opis, sila, w.zamki).stan, r = ZS.roznica(q.d.stan, imie(q, s)); if (r.length) zywaZmiana(q, r, { nazwa: t('losowanie od: {0}', winTitle(id)) }); }
  for (const x of [a, ...l]) { RT.get(x)?.el.classList.add('flash'); setTimeout(() => RT.get(x)?.el.classList.remove('flash'), 700); }
}
/* this one: its values go into the first window as one step, the rest closes, and the layout is as before */
function zywaBiore(id) {
  const a = zywaPierwszy(id), pa = a && ZYWE.get(LIVE.get(a)?.zywa), pn = ZYWE.get(LIVE.get(id)?.zywa); if (!pa || !pn) return;
  const nazwa = winTitle(id); if (pn !== pa) { const s = pn.d.stan, r = ZS.roznica(pa.d.stan, s && typeof pa.d.stan.nazwa === 'string' ? { ...s, nazwa: pa.d.stan.nazwa } : s); if (r.length) zywaZmiana(pa, r, { nazwa: t('wybrana: {0}', nazwa) }); }
  commit(t('zostaje: {0}', nazwa), () => { for (const x of zywaRodzina(a)) closeWin(L, x); delete L.wins[a].st.razem; }); focusWin(a);
  if (pn !== pa) jtoast(t('Wartości z „{0}” są teraz w „{1}”.', nazwa, winTitle(a)), { label: t('Cofnij'), act: () => zywaPowiedzCofniete(pa, zywaCofnij(pa, {})) }, 7000);
}
/* the two buttons in the head of each of the four */
function zywaWariantCtx(c) {
  if (phone || !zywaPierwszy(c.id) || !zywaRodzina(zywaPierwszy(c.id)).length) return [];
  const b = (klasa, ik, nap, tyt, act) => h('button', { class: 'jk-tb ok-narz ok-suw ' + klasa, type: 'button', title: tyt, 'aria-label': tyt, onclick: act }, icon(ik, 13), h('span', { class: 'ok-opis', text: nap }));
  return [b('ok-dalej', 'kostka', t('Od tej dalej'), t('Ta jest najlepsza: zostaje w pierwszym oknie, a pozostałe trzy wyrosną z niej na nowo'), () => zywaDalejOd(c.id)), b('ok-biore', 'check', t('Biorę tę'), t('Te wartości zostają, pozostałe okna się zamykają'), () => zywaBiore(c.id))];
}
