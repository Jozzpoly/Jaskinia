/* ---------- the Wall blown up: its own cards fill the whole window (25 Dec 2026, Opus czatu) ----------
   Jozz, 16 Nov: „co gdyby był przełącznik który nagle nadmuchiwał by wszystkie projekty, tak aby zajmowały całe okno (…) mogłbym dostosowywać rozmieszczenie, rozmairy itp. / to nadmuchiwanie
   musiało by być sprytne i inteligente, czym ważniejszy większy projekt, działać mocniej, a im mniejszy projekt mniej ważny (…) powinno to zachowywać sie troszkę jak przeglad, tylko bardziej
   rozwiniety z większością fiuczerow tego co w scianie”. The first try turned the cards into the map: a blind hand said at once that nothing swells, another picture comes, and what he had laid
   out is gone. So this is a second state of the same cards. Who stands beside whom is read from the Wall itself: the field is cut in two, and again, where the Wall has a gap, so neighbours stay
   neighbours and a family stays in its frame. How much each gets comes from the size it has there (his measure or his hand), sharpened, so the important ones grow more.
   What he then does with his hand (a border pulled, a card put elsewhere) makes the cuts his: they are kept in `st.nad.u` and nothing moves by itself any more.
   Start has an older field of its own (przestrzen/model.mjs, its mosaic): one thought, two engines, until the two screens become one.
   All of it stays in the field: who went to which family here (`st.nad.dom`: { key: { r: frame here, s: frame on the Wall then } }), and the groups made here (`st.nad.ramy`). „Spuść powietrze” gives back
   the Wall exactly as it was (a blind hand, 25 Dec: a card moved here had made a hole in a family there); what he later changes on the Wall itself wins over what was said here.
   A node: 'c:name' | 'n:id' | { r: 'f:id', d: node or null } | { o: 'x' or 'y', p: his share or none, a, b }. No DOM here (worker/pole.test.mjs). */
const POLE = { w: 88, h: 60, luka: 8, brzeg: 7, nagl: 27, moc: 1.35 };
const poleKlucz = w => typeof w === 'string' ? w : w.r || null;
function poleKlucze(w, out = []) { if (!w) return out; if (typeof w === 'string') out.push(w); else if (w.r) { out.push(w.r); poleKlucze(w.d, out); } else { poleKlucze(w.a, out); poleKlucze(w.b, out); } return out; }
/* what lies on the Wall, families with what is in them: a thing belongs to the smallest frame round its middle */
function poleRzeczy(rects, dom0 = {}, ramyPola = [], spi = null) {
  const ramy = rects.filter(q => q.k.startsWith('f:')), dom = q => { const cx = q.x + q.w / 2, cy = q.y + q.h / 2; return ramy.filter(f => f !== q && (!q.k.startsWith('f:') || f.w * f.h > q.w * q.h) && cx > f.x && cx < f.x + f.w && cy > f.y && cy < f.y + f.h).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null; };
  const m = new Map(rects.map(q => [q.k, { ...q, cx: q.x + q.w / 2, cy: q.y + q.h / 2, dzieci: q.k.startsWith('f:') ? [] : null, w0: 0 }])), gora = [];
  /* „a im mniejszy projekt mniej ważny (…) to mogły by sie nawet mergować wtedy w jedna grupe” (16 Nov): when he asks for it, the sleeping ones go together, and a family that sleeps whole has no frame of its own here */
  if (spi && spi.size) { ramyPola = [...ramyPola, { id: 'spiace' }]; dom0 = { ...dom0 }; for (const q of rects) if (spi.has(q.k) && !dom0[q.k]) { const f = dom(q); dom0[q.k] = { r: 'f:spiace', s: f ? f.k : '' }; } }
  for (const f of ramyPola) m.set('f:' + f.id, { k: 'f:' + f.id, x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0, dzieci: [], rama: '', pola: true });
  for (const q of rects) { const f = dom(q), x = m.get(q.k), o = x.dzieci ? null : dom0[q.k]; x.s0 = f ? f.k : ''; x.rama = o && o.s === x.s0 && (!o.r || (m.get(o.r) || {}).dzieci) ? o.r || '' : x.s0; (x.rama ? m.get(x.rama).dzieci : gora).push(x); }
  for (const f of ramyPola) { const x = m.get('f:' + f.id), l = x.dzieci; gora.push(x); if (l.length) { x.x = Math.min(...l.map(q => q.x)); x.y = Math.min(...l.map(q => q.y)); x.w = Math.max(...l.map(q => q.x + q.w)) - x.x; x.h = Math.max(...l.map(q => q.y + q.h)) - x.y; x.cx = x.x + x.w / 2; x.cy = x.y + x.h / 2; } } // a group made here lies, for its neighbours, where its things lie
  if (spi && spi.size) for (const x of [...m.values()]) if (x.dzieci && !x.dzieci.length && !x.pola && rects.some(q => spi.has(q.k) && (dom(q) || {}).k === x.k)) { m.delete(x.k); const l = x.rama ? m.get(x.rama).dzieci : gora; l.splice(l.indexOf(x), 1); }
  const najm = Math.min(...rects.filter(q => !q.k.startsWith('f:')).map(q => q.w * q.h), 1e9), waz = x => (x.waga = x.dzieci && x.dzieci.length ? x.dzieci.reduce((s, y) => s + waz(y), 0) : Math.max(1, (x.dzieci ? najm : x.w * x.h) / 1000) ** POLE.moc);
  for (const x of gora) waz(x); return { gora, m };
}
/* the cuts for these things in a field of this shape. A cut that goes through something costs most, then a card too tall or too flat; a few best cuts are followed to the end and the best whole wins */
function poleUloz(rz, W, H) {
  if (!rz.length) return null; let ile = 0; const kara = (x, ar) => { if (x.dzieci) { const l = Math.max(0, Math.abs(Math.log(ar / 1.45)) - 0.45); return l * l * 1.6; } const l = Math.log(ar / 1.5); return l * l * (ar < 0.85 || ar > 3 ? 3 : 1.4); };
  const suma = l => l.reduce((s, x) => s + x.waga, 0);
  const rek = (l, w, h) => {
    if (l.length === 1) return { koszt: l[0].waga * kara(l[0], w / Math.max(1, h)), d: { x: l[0], w, h } };
    ile++; const tot = suma(l), kand = [];
    for (const o of ['x', 'y']) {
      const r = o === 'x' ? 'w' : 'h', s = [...l].sort((a, b) => a['c' + o] - b['c' + o] || (a.k < b.k ? -1 : 1)), n = s.length, od = Math.min(...s.map(x => x[o])), roz = Math.max(1, Math.max(...s.map(x => x[o] + x[r])) - od), suf = Array(n + 1).fill(Infinity); for (let i = n - 1; i >= 0; i--) suf[i] = Math.min(suf[i + 1], s[i][o]);
      let maks = -Infinity, wa = 0; for (let i = 1; i < n; i++) {
        maks = Math.max(maks, s[i - 1][o] + s[i - 1][r]); wa += s[i - 1].waga; const p = wa / tot, przez = Math.max(0, maks - suf[i]) / roz, w1 = o === 'x' ? w * p : w, h1 = o === 'x' ? h : h * p, w2 = o === 'x' ? w - w1 : w, h2 = o === 'x' ? h : h - h1;
        const zle = (ww, hh, k) => { const q = Math.abs(Math.log(ww / Math.max(1, hh) / 1.5)) - Math.min(1.1, 0.25 * k); return q > 0 ? q * q : 0; };
        kand.push({ o, p, przez, a: s.slice(0, i), b: s.slice(i), w1, h1, w2, h2, ocena: przez * 5 + zle(w1, h1, i) * p + zle(w2, h2, n - i) * (1 - p) });
      }
    }
    kand.sort((a, b) => a.ocena - b.ocena); let naj = null; for (const c of kand.slice(0, ile > 2500 ? 1 : l.length > 8 ? 3 : 4)) { const a = rek(c.a, c.w1, c.h1), b = rek(c.b, c.w2, c.h2), koszt = a.koszt + b.koszt + c.przez * 4 * tot; if (!naj || koszt < naj.koszt) naj = { koszt, d: { o: c.o, a: a.d, b: b.d } }; }
    return naj;
  };
  const got = d => d.o ? { o: d.o, a: got(d.a), b: got(d.b) } : d.x.dzieci ? { r: d.x.k, d: poleUloz(d.x.dzieci, Math.max(20, d.w - 2 * POLE.brzeg), Math.max(20, d.h - POLE.nagl - POLE.brzeg)) } : d.x.k;
  return got(rek(rz, W, H).d);
}
/* the sleeping ones: a low strip at the bottom, all alike, as many rows as their names need; the living ones have the rest */
function poleZeSpiacymi(gora, W, H) {
  const s = gora.find(x => x.k === 'f:spiace'), reszta = gora.filter(x => x !== s); if (!s || !s.dzieci.length) return poleUloz(reszta, W, H); const l = [...s.dzieci].sort((a, b) => a.cy - b.cy || a.cx - b.cx), n = l.length, kol = Math.max(1, Math.min(n, Math.floor((W - 2 * POLE.brzeg) / (POLE.w * 1.25 + POLE.luka)))), rz = Math.ceil(n / kol);
  const rowno = (q, o, T) => { const k = q.length; if (k === 1) return q[0]; const x = (T - (k - 1) * POLE.luka) / k; return { o, p: x / (T - POLE.luka), a: q[0], b: rowno(q.slice(1), o, T - x - POLE.luka) }; }, h = Math.min(H * 0.5, rz * (POLE.h + 10 + POLE.luka) + POLE.nagl + POLE.brzeg), wiersze = Array.from({ length: rz }, (_, i) => l.slice(Math.round(i * n / rz), Math.round((i + 1) * n / rz)).map(x => x.k)).filter(q => q.length), w = { r: s.k, d: rowno(wiersze.map(q => rowno(q, 'x', W - 2 * POLE.brzeg)), 'y', (reszta.length ? h : H) - POLE.nagl - POLE.brzeg) };
  if (!reszta.length) return w; return { o: 'y', p: 1 - h / (H - POLE.luka), a: poleUloz(reszta, W, H - h - POLE.luka), b: w };
}
const poleWaga = (w, m) => !w ? 0 : typeof w === 'string' || w.r ? (m.get(poleKlucz(w)) || { waga: 1 }).waga : poleWaga(w.a, m) + poleWaga(w.b, m);
function poleMin(w) {
  if (!w) return { w: POLE.w, h: 30 }; if (typeof w === 'string') return { w: POLE.w, h: POLE.h }; if (w.r) { const q = poleMin(w.d); return { w: q.w + 2 * POLE.brzeg, h: q.h + POLE.nagl + POLE.brzeg }; }
  const a = poleMin(w.a), b = poleMin(w.b); return w.o === 'x' ? { w: a.w + b.w + POLE.luka, h: Math.max(a.h, b.h) } : { w: Math.max(a.w, b.w), h: a.h + b.h + POLE.luka };
}
/* where everything stands: { m: key -> rect, ciecia: the borders a hand can pull }. Nobody gets less than a name needs while there is room for all */
function poleMiejsca(d, x, y, w, h, wagi, out = { m: new Map(), ciecia: [], udzialy: new Map() }, sc = '') {
  if (!d) return out; if (typeof d === 'string') { out.m.set(d, { x, y, w, h }); return out; }
  if (d.r) { out.m.set(d.r, { x, y, w, h }); return poleMiejsca(d.d, x + POLE.brzeg, y + POLE.nagl, Math.max(4, w - 2 * POLE.brzeg), Math.max(4, h - POLE.nagl - POLE.brzeg), wagi, out, sc + 'd'); }
  const poz = d.o === 'x', L = Math.max(2, (poz ? w : h) - POLE.luka), wa = poleWaga(d.a, wagi), wb = poleWaga(d.b, wagi), ma = poleMin(d.a)[poz ? 'w' : 'h'], mb = poleMin(d.b)[poz ? 'w' : 'h'];
  const p = Number.isFinite(d.p) ? d.p : wa / Math.max(1e-9, wa + wb), la = ma + mb <= L ? Math.max(ma, Math.min(L - mb, p * L)) : L * ma / (ma + mb), lb = L - la;
  out.udzialy.set(sc, la / L); out.ciecia.push({ sc, o: d.o, od: poz ? x : y, dl: L, ma, mb, x: poz ? x + la : x, y: poz ? y : y + la, w: poz ? POLE.luka : w, h: poz ? h : POLE.luka });
  poleMiejsca(d.a, x, y, poz ? la : w, poz ? h : la, wagi, out, sc + 'a'); return poleMiejsca(d.b, poz ? x + la + POLE.luka : x, poz ? y : y + la + POLE.luka, poz ? lb : w, poz ? h : lb, wagi, out, sc + 'b');
}
/* ---- his hand on the cuts; every function gives back a new tree ---- */
const poleWezel = (d, k) => !d ? null : poleKlucz(d) === k ? d : typeof d === 'string' ? null : d.r ? poleWezel(d.d, k) : poleWezel(d.a, k) || poleWezel(d.b, k);
/* the first touch of his hand makes every cut his: the shares stand as they are on the screen now, so whoever he did not touch stays where it stood */
const poleZamroz = (d, udzialy, sc = '') => !d || typeof d === 'string' ? d : d.r ? { r: d.r, d: poleZamroz(d.d, udzialy, sc + 'd') } : { o: d.o, p: udzialy.get(sc), a: poleZamroz(d.a, udzialy, sc + 'a'), b: poleZamroz(d.b, udzialy, sc + 'b') };
const poleBezP = d => !d || typeof d === 'string' ? d : d.r ? { r: d.r, d: poleBezP(d.d) } : { o: d.o, a: poleBezP(d.a), b: poleBezP(d.b) };
/* a piece of a frozen field gets another length along `o`: only those at its moved edge change size, the ones behind them keep what they have. `kon`: that edge is at the piece's end */
function poleTrzymaj(w, o, l0, l1, kon) {
  if (!w || typeof w === 'string') return w; if (w.r) { const m = o === 'x' ? 2 * POLE.brzeg : POLE.nagl + POLE.brzeg; return { r: w.r, d: poleTrzymaj(w.d, o, l0 - m, l1 - m, kon) }; }
  if (w.o !== o) return { ...w, a: poleTrzymaj(w.a, o, l0, l1, kon), b: poleTrzymaj(w.b, o, l0, l1, kon) };
  const L0 = l0 - POLE.luka, L1 = Math.max(2, l1 - POLE.luka), a0 = (w.p ?? 0.5) * L0, b0 = L0 - a0, os = o === 'x' ? 'w' : 'h', a1 = kon ? Math.min(a0, L1 - poleMin(w.b)[os]) : L1 - Math.min(b0, L1 - poleMin(w.a)[os]);
  return { ...w, p: a1 / L1, a: poleTrzymaj(w.a, o, a0, a1, kon), b: poleTrzymaj(w.b, o, b0, L1 - a1, kon) };
}
/* a border of a frozen field pulled to the share `p`; `len` is what the two sides have together */
function poleGranica(d, sc, p, len) {
  if (sc) return d.r ? { r: d.r, d: poleGranica(d.d, sc.slice(1), p, len) } : { ...d, [sc[0]]: poleGranica(d[sc[0]], sc.slice(1), p, len) };
  return { ...d, p, a: poleTrzymaj(d.a, d.o, d.p * len, p * len, true), b: poleTrzymaj(d.b, d.o, (1 - d.p) * len, (1 - p) * len, false) };
}
/* a thing taken out of a frozen field w × h: its place goes to whoever stood at its edge, and nobody behind them moves */
function poleWyjmij(d, k, w, h) {
  if (!d || poleKlucz(d) === k) return null; if (typeof d === 'string') return d; if (d.r) return { r: d.r, d: poleWyjmij(d.d, k, w - 2 * POLE.brzeg, h - POLE.nagl - POLE.brzeg) };
  const poz = d.o === 'x', l = poz ? w : h, L = l - POLE.luka, la = (d.p ?? 0.5) * L, lb = L - la, a = poleWyjmij(d.a, k, poz ? la : w, poz ? h : la), b = poleWyjmij(d.b, k, poz ? lb : w, poz ? h : lb);
  return a && b ? { ...d, a, b } : a ? poleTrzymaj(a, d.o, la, l, true) : b ? poleTrzymaj(b, d.o, lb, l, false) : null;
}
/* `co` put beside `cel` (w, e, n, s) in its place, taking the share `pol` of it, or into an empty frame („do”): nobody else moves */
function poleWstaw(d, cel, strona, co, pol = 0) {
  if (!d) return d; if (poleKlucz(d) === cel) { if (strona === 'do') return { r: cel, d: d.d ? { o: 'x', a: d.d, b: co } : co }; const przed = strona === 'w' || strona === 'n'; return { o: strona === 'w' || strona === 'e' ? 'x' : 'y', ...(pol ? { p: przed ? pol : 1 - pol } : {}), a: przed ? co : d, b: przed ? d : co }; }
  if (typeof d === 'string') return d; return d.r ? { r: d.r, d: poleWstaw(d.d, cel, strona, co, pol) } : { ...d, a: poleWstaw(d.a, cel, strona, co, pol), b: poleWstaw(d.b, cel, strona, co, pol) };
}
function poleZamien(d, k1, k2) { const a = poleWezel(d, k1), b = poleWezel(d, k2); if (!a || !b || poleWezel(a, k2) || poleWezel(b, k1)) return d; const rek = q => !q ? q : q === a ? b : q === b ? a : typeof q === 'string' ? (q === k1 ? b : q === k2 ? a : q) : q.r ? { r: q.r, d: rek(q.d) } : { ...q, a: rek(q.a), b: rek(q.b) }; return rek(d); }
/* a kept tree and today's Wall: what is gone leaves, what is new stands beside its nearest neighbour, what changed its family goes there; the rest does not move */
function poleDopasuj(d, { gora, m }) {
  const czysc = (q, g = 0) => !q || g > 60 ? null : typeof q === 'string' ? q : typeof q !== 'object' ? null : typeof q.r === 'string' ? { r: q.r, d: czysc(q.d, g + 1) } : q.o === 'x' || q.o === 'y' ? (() => { const a = czysc(q.a, g + 1), b = czysc(q.b, g + 1); return a && b ? { o: q.o, ...(Number.isFinite(q.p) && q.p > 0 && q.p < 1 ? { p: q.p } : {}), a, b } : a || b; })() : null;
  let t = czysc(d); const jest = new Set(), idz = (q, rama) => { // one of each, in the family it has on the Wall
    if (!q) return null; if (typeof q === 'string') { const x = m.get(q); if (!x || x.dzieci || x.rama !== rama || jest.has(q)) return null; jest.add(q); return q; }
    if (q.r) { const x = m.get(q.r); if (!x) return idz(q.d, rama); if (!x.dzieci || x.rama !== rama || jest.has(q.r)) return null; // a frame taken away: what was in it stays where it stood
      jest.add(q.r); return { r: q.r, d: idz(q.d, q.r) }; }
    const a = idz(q.a, rama), b = idz(q.b, rama); return a && b ? { ...q, a, b } : a || b;
  }; t = idz(t, '');
  const dodaj = l => { for (const x of [...l].sort((a, b) => (b.dzieci ? 1 : 0) - (a.dzieci ? 1 : 0))) {
    if (!jest.has(x.k)) { const co = x.dzieci ? { r: x.k, d: null } : x.k, sas = l.filter(y => y !== x && jest.has(y.k)).sort((a, b) => Math.hypot(a.cx - x.cx, a.cy - x.cy) - Math.hypot(b.cx - x.cx, b.cy - x.cy))[0]; jest.add(x.k);
      if (sas) { const dx = (x.cx - sas.cx) / (x.w + sas.w), dy = (x.cy - sas.cy) / (x.h + sas.h); t = poleWstaw(t, sas.k, Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'w' : 'e') : dy < 0 ? 'n' : 's', co); } else t = x.rama ? poleWstaw(t, x.rama, 'do', co) : t ? { o: 'x', a: t, b: co } : co; }
    if (x.dzieci) dodaj(x.dzieci); } };
  dodaj(gora); return t;
}
/* ---- the field on a living Wall (30-wall.js asks it; the cards, notes and frames are the Wall's own) ---- */
const POLE_PAM = new Map(); // window id -> where everything last stood on the screen: the next drawing of the same window starts its flight there, also after Ctrl+Z
const POLE_MOWI = { w: 'Stanie z lewej od: {0}', e: 'Stanie z prawej od: {0}', n: 'Stanie nad: {0}', s: 'Stanie pod: {0}', za: 'Zamieni się miejscem z: {0}', do: 'Wejdzie do: {0}' };
function polePamiec({ st, wW, rects, ramy, spiace }) {
  let swieze = false, podpis = '', kto = null, rz = null, d = null, klucz = '', stoi = null, reka = null;
  const odswiez = () => {
    if (swieze) return; swieze = true; const [W, H] = wW(), l = rects(), rp = ramy(), spi = spiace(), dom = (st.nad && st.nad.dom) || {}, p = (spi ? [...spi].join() : '') + rp.map(f => f.id).join() + JSON.stringify(dom) + l.map(q => q.k + Math.round(q.x) + ',' + Math.round(q.y) + ',' + Math.round(q.w) + ',' + Math.round(q.h)).join(';'), u = st.nad && st.nad.u, ksztalt = u ? '' : String(Math.round(Math.log(W / H) / 0.2));
    if (p !== podpis || kto !== u || !d) { rz = poleRzeczy(l, dom, rp, spi); d = u ? poleDopasuj(u, rz) : null; podpis = p; kto = u; klucz = ''; stoi = null; }
    if (!u && klucz !== ksztalt) { d = poleZeSpiacymi(rz.gora, W - 2 * POLE.luka, H - 2 * POLE.luka); klucz = ksztalt; stoi = null; }
    const m = `${W}|${H}|${reka ? reka.p : ''}`; if (!stoi || stoi.z !== m) stoi = { z: m, ...poleMiejsca(reka ? reka.u : d, POLE.luka, POLE.luka, W - 2 * POLE.luka, H - 2 * POLE.luka, rz.m) };
  };
  const ma = (q, x, y, t = 0) => x >= q.x - t && x <= q.x + q.w + t && y >= q.y - t && y <= q.y + q.h + t, liscie = () => [...stoi.m].filter(([k]) => !k.startsWith('f:')), kopia = () => JSON.parse(JSON.stringify(poleZamroz(d, stoi.udzialy)));
  /* whose family here differs from the one on the Wall */
  const domy = (ks, rama) => { const o = {}; for (const [k, x] of rz.m) { if (x.dzieci) continue; const r = ks.includes(k) ? rama : x.rama; if (r !== x.s0 && (r !== 'f:spiace' || ks.includes(k)) || r === x.s0 && ks.includes(k) && st.nad.spiace) o[k] = { r, s: x.s0 }; } return o; };
  const bez = (u, k) => { const [W, H] = wW(); return poleWyjmij(u, k, W - 2 * POLE.luka, H - 2 * POLE.luka); }, naGorze = k => { let x = rz.m.get(k); while (x && x.rama) x = rz.m.get(x.rama); return x ? x.k : null; };
  return {
    nowaKlatka() { swieze = false; odswiez(); }, miejsce(k) { odswiez(); return stoi.m.get(k); },
    granica(x, y, t) { odswiez(); let naj = null, ile = t; for (const c of stoi.ciecia) { if (!ma(c, x, y, t) || (c.o === 'x' ? y < c.y || y > c.y + c.h : x < c.x || x > c.x + c.w)) continue; const o = Math.abs(c.o === 'x' ? x - c.x - c.w / 2 : y - c.y - c.h / 2) - POLE.luka / 2; if (o <= ile) { ile = o; naj = c; } } return naj; },
    ciagnij(c, o = 0) { if (!c) { reka = null; swieze = false; return; } if (!reka) { odswiez(); reka = { d: kopia() }; } reka.p = Math.max(c.ma / c.dl, Math.min(1 - c.mb / c.dl, ((c.o === 'x' ? c.x : c.y) - c.od + o) / c.dl)); reka.u = poleGranica(reka.d, c.sc, reka.p, c.dl); swieze = false; },
    puszczona: () => reka && reka.u,
    pod(x, y) { odswiez(); const q = liscie().find(([, q]) => ma(q, x, y, 5)); return q ? q[0] : null; },
    /* what letting go here means: beside the one under the hand (which side is nearest), or in its place; a carried frame looks at whole families, never into them */
    cel(x, y, k) {
      odswiez(); const wlasne = new Set(poleKlucze(poleWezel(d, k))), rama = k.startsWith('f:'); let c = liscie().find(([q, r]) => !wlasne.has(q) && ma(r, x, y, 5)); c = c && c[0];
      if (!c) { const f = [...stoi.m].filter(([q, r]) => q.startsWith('f:') && !wlasne.has(q) && ma(r, x, y, 3)).at(-1); if (!f) return null; const [q, r] = f, pusta = !rz.m.get(q).dzieci.length; if (pusta && !rama) return { k: q, strona: 'do', x: r.x, y: r.y, w: r.w, h: r.h }; if (!rama && y > r.y + POLE.nagl && x > r.x + POLE.brzeg && x < r.x + r.w - POLE.brzeg && y < r.y + r.h - POLE.brzeg) return null; c = q; }
      if (rama) c = naGorze(c); if (!c || wlasne.has(c)) return null; const r = stoi.m.get(c), o = { w: (x - r.x) / r.w, e: 1 - (x - r.x) / r.w, n: (y - r.y) / r.h, s: 1 - (y - r.y) / r.h }, strona = Object.keys(o).sort((a, b) => o[a] - o[b])[0], za = o[strona] > 0.28 && rz.m.get(c).rama === rz.m.get(k).rama;
      if (za) return { k: c, strona: 'za', ...r }; const pw = strona === 'w' || strona === 'e'; return { k: c, strona, x: strona === 'e' ? r.x + r.w / 2 : r.x, y: strona === 's' ? r.y + r.h / 2 : r.y, w: pw ? r.w / 2 : r.w, h: pw ? r.h : r.h / 2 };
    },
    poloz(ks, cel) {
      odswiez(); const m = rz.m, rama = cel.strona === 'do' ? cel.k : (m.get(cel.k) || {}).rama; if (rama === undefined || !m.get(ks[0])) return null; let u = kopia(), za = ks[0];
      if (cel.strona === 'za') u = poleZamien(u, ks[0], cel.k); else { const w = poleWezel(u, ks[0]); u = poleWstaw(bez(u, ks[0]), cel.k, cel.strona, w, 0.5); }
      for (const k of ks.slice(1)) { const w = poleWezel(u, k); if (!w) continue; u = poleWstaw(bez(u, k), za, cel.strona === 'w' || cel.strona === 'e' ? 's' : 'e', w); za = k; }
      return { u, dom: domy(ks, rama) };
    },
    /* what stands now, his from here on: a thing added to it takes room from its neighbour alone */
    zamroz() { odswiez(); return kopia(); },
    /* a new thing takes a third of the biggest card's place, along its longer side: the small ones have nothing to give */
    najwieksza() { odswiez(); return liscie().filter(([k]) => k.startsWith('c:')).sort((a, b) => b[1].w * b[1].h - a[1].w * a[1].h).map(([k, q]) => ({ k, bok: q.w > q.h * 1.15 ? 'e' : 's' }))[0] || null; },
    dodaj(k, c) { odswiez(); const x = rz.m.get(c.k); return { u: poleWstaw(kopia(), c.k, c.bok, k, 0.34), dom: x.rama === x.s0 ? domy([], '') : { ...domy([], ''), [k]: { r: x.rama, s: x.s0 } } }; },
    /* a family made of the picked things stands where the first of them stood, laid out for that place */
    grupa(ks, id) { odswiez(); const l = ks.map(k => rz.m.get(k)).filter(Boolean); let u = kopia(); if (!l.length) return { u: { o: 'y', p: 0.86, a: u, b: { r: id, d: null } }, dom: domy([], '') }; for (const x of l.slice(1)) u = bez(u, x.k); const q = stoi.m.get(l[0].k), w = { r: id, d: poleUloz(l, Math.max(40, q.w), Math.max(40, q.h)) }, wstaw = d => !d ? d : poleKlucz(d) === l[0].k ? w : typeof d === 'string' ? d : d.r ? { r: d.r, d: wstaw(d.d) } : { ...d, a: wstaw(d.a), b: wstaw(d.b) }; return { u: wstaw(u), dom: domy(ks, id) }; },
    sasiad(k, [dx, dy]) {
      odswiez(); const a = stoi.m.get(k), r0 = (rz.m.get(k) || {}).rama; if (!a) return null; let naj = null, ile = Infinity;
      for (const [q, r] of stoi.m) { if (q === k || (rz.m.get(q) || {}).rama !== r0) continue; const przod = dx ? (dx > 0 ? r.x - a.x - a.w : a.x - r.x - r.w) : dy > 0 ? r.y - a.y - a.h : a.y - r.y - r.h, bok = dx ? Math.max(r.y - a.y - a.h, a.y - r.y - r.h) : Math.max(r.x - a.x - a.w, a.x - r.x - r.w); if (przod < 0 || bok > 0) continue; const o = przod + Math.abs(dx ? r.y + r.h / 2 - a.y - a.h / 2 : r.x + r.w / 2 - a.x - a.w / 2) / 4; if (o < ile) { ile = o; naj = q; } }
      return naj && poleZamien(kopia(), k, naj);
    },
  };
}
/* a free place on the Wall itself nearest to `b`: inside the frame `f` (which grows when it is full), or outside every frame */
function poleWolne(a, b, f, inne, ramy) {
  const G = 10, nach = (p, q, g) => p.x < q.x + q.w + g && p.x + a.w + g > q.x && p.y < q.y + q.h + g && p.y + a.h + g > q.y;
  const dobre = p => !inne.some(q => nach(p, q, G - 1)) && (f ? p.x >= f.x + 8 && p.y >= f.y + 40 && p.x + a.w <= f.x + f.w - 8 && p.y + a.h <= f.y + f.h - 8 : !ramy.some(q => nach(p, q, 6)));
  const kand = [{ x: b.x + b.w + G, y: b.y }, { x: b.x - a.w - G, y: b.y }, { x: b.x, y: b.y + b.h + G }, { x: b.x, y: b.y - a.h - G }]; for (let i = 1; i <= 70; i++) for (let j = -i; j <= i; j++) { const o = i * 24; kand.push({ x: b.x + j * 24, y: b.y - o }, { x: b.x + j * 24, y: b.y + o }, { x: b.x - o, y: b.y + j * 24 }, { x: b.x + o, y: b.y + j * 24 }); }
  const odl = p => Math.hypot(p.x + a.w / 2 - b.x - b.w / 2, p.y + a.h / 2 - b.y - b.h / 2), naj = kand.filter(dobre).sort((p, q) => odl(p) - odl(q))[0]; if (naj) return { x: Math.round(naj.x), y: Math.round(naj.y) }; if (!f) return { x: Math.round(b.x + b.w + G), y: Math.round(b.y) };
  const spod = { x: f.x + 22, y: f.y + f.h - 12, rama: { w: Math.max(f.w, a.w + 44), h: f.h + a.h + G } }, bok = { x: f.x + f.w - 12, y: f.y + 58, rama: { w: f.w + a.w + G, h: Math.max(f.h, a.h + 80) } }, obce = inne.filter(q => !(q.x >= f.x && q.y >= f.y && q.x + q.w <= f.x + f.w && q.y + q.h <= f.y + f.h)).concat(ramy.filter(q => q.k !== f.k));
  const zle = p => obce.filter(q => f.x < q.x + q.w && f.x + p.rama.w > q.x && f.y < q.y + q.h && f.y + p.rama.h > q.y).length, w = zle(bok) < zle(spod) ? bok : spod; return { x: Math.round(w.x), y: Math.round(w.y), rama: { w: Math.round(w.rama.w), h: Math.round(w.rama.h) } };
}
/* where everything stands now, for the flight of the next drawing */
function polePamietaj(id, nad, els) { const m = new Map(); for (const [k, e] of els) if (!e.el.hidden) { const q = e.el.style; m.set(k, [parseFloat(q.left), parseFloat(q.top), parseFloat(q.width), parseFloat(q.height)]); } POLE_PAM.set(id, { nad, m }); }
/* the flight: the cards themselves grow from where they were, each showing more as it gets bigger. All at one pace, so a family's cards never fall out of its frame on the way */
function poleLot(id, nad, paint) {
  const p = POLE_PAM.get(id), sila = cialoSila(); if (!p || !p.zeszla || performance.now() - p.zeszla > 900 || !(p.nad || nad) || !sila || ruchMniej()) return null; p.zeszla = 0;
  const t0 = performance.now(), zmiana = p.nad !== nad, czas = (zmiana ? 640 : 300) * (sila < 1 ? 0.6 : 1); const miekko = zmiana && sila >= 1 ? 0.8 : 0.99, om = 9.5, od = om * Math.sqrt(1 - miekko * miekko);
  const s = x => x >= 1 ? 1 : x <= 0 ? 0 : 1 - Math.exp(-miekko * om * x) * (Math.cos(od * x) + miekko * om / od * Math.sin(od * x)); requestAnimationFrame(paint);
  return { stoi: () => performance.now() - t0 > czas, gdzie(it, cam, W, H) {
    const a = p.m.get(it.k), X = (it.x - cam.cx) * cam.z + W / 2, Y = (it.y - cam.cy) * cam.z + H / 2, w = it.w * cam.z, h = it.h * cam.z, b = a || [X + w * 0.3, Y + h * 0.3, w * 0.4, h * 0.4], k = s((performance.now() - t0) / czas), mix = (x, y) => x + (y - x) * k;
    it.w = Math.max(4, mix(b[2], w)) / cam.z; it.h = Math.max(4, mix(b[3], h)) / cam.z; it.x = (mix(b[0], X) - W / 2) / cam.z + cam.cx; it.y = (mix(b[1], Y) - H / 2) / cam.z + cam.cy; return it; } };
}
/* what a card shows in the field: the agents' English „next step” only when he asked for it, and how long ago already on a small card, which has room for it here */
const polSklad = (sk, lod, sw, sh) => ({ ...(sk || {}), dalej: skl(sk, 'dalej') === 'zawsze' ? 'zawsze' : 'nigdy', ...(lod === 'S' && sh >= 88 && sw >= 118 && skl(sk, 'wiek') !== 'nigdy' ? { wiek: 'zawsze' } : {}) });
function poleCelPokaz(el, c, sx, sy, z) { el.hidden = !c; if (!c) return; el.classList.toggle('za', c.strona === 'za' || c.strona === 'do'); Object.assign(el.style, { left: sx(c.x) + 'px', top: sy(c.y) + 'px', width: c.w * z + 'px', height: c.h * z + 'px' }); }
