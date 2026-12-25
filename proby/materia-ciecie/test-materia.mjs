// test-materia.mjs — próby rdzenia materii i adaptera Box3D. Jedno polecenie: node test-materia.mjs
// Każda wartość odniesienia jest liczona niezależnie od rdzenia: siłowo po kostkach, z definicji pędu, albo odczytana z Box3D.
import Box3D from '../../public/klocki/box3d-0.0.2.mjs';
import { utworzMaterie, kula, klucz, zKlucza, spojneCzesci, doSwiata, obroc } from './materia.js';
import { adapterBox3D } from './box3d-adapter.js';

const b = await Box3D();
const H = 0.25;
const MAT = [{ nazwa: 'pustka', gestosc: 0 }, { nazwa: 'kamien', gestosc: 2600 }, { nazwa: 'drewno', gestosc: 550 }, { nazwa: 'ziemia', gestosc: 1500 }];
let zle = 0, dobre = 0;
const wyniki = [];
function ok(war, opis, dane = '') { console.log((war ? 'TAK ' : 'NIE ') + opis + (dane ? '  — ' + dane : '')); if (war) dobre++; else zle++; wyniki.push({ war, opis, dane }); }
const f = (x, n = 6) => Number(x).toFixed(n);

// deterministyczny generator (tylko w próbach, nie w rdzeniu)
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function swiatNowy(g = -9.8) { const d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: g, z: 0 }; return b.b3CreateWorld(d); }
function podloga(swiat, y = 0) { const d = b.b3DefaultBodyDef(); d.type = b.b3BodyType.b3_staticBody; d.position = { x: 0, y: y - 1, z: 0 }; const c = b.b3CreateBody(swiat, d); b.b3CreateBoxShape(c, b.b3DefaultShapeDef(), 100, 1, 100); return c; }

// ---------- niezależny rachunek masy z listy kostek ----------
function masaBrute(komorki, h = H) {
  let m = 0; const V = h ** 3;
  for (const c of komorki) m += MAT[c.mat].gestosc * V;
  let sx = 0, sy = 0, sz = 0;
  for (const c of komorki) { const mm = MAT[c.mat].gestosc * V; sx += mm * (c.i + 0.5) * h; sy += mm * (c.j + 0.5) * h; sz += mm * (c.k + 0.5) * h; }
  const C = [sx / m, sy / m, sz / m];
  // całkowanie po małych podkostkach 4x4x4 w każdej kostce (niezależne od wzoru na sześcian)
  const N = 4, s = h / N, vs = s ** 3;
  let Ixx = 0, Iyy = 0, Izz = 0, Ixy = 0, Ixz = 0, Iyz = 0;
  for (const c of komorki) {
    const rho = MAT[c.mat].gestosc, ms = rho * vs;
    for (let a = 0; a < N; a++) for (let e = 0; e < N; e++) for (let g = 0; g < N; g++) {
      const x = c.i * h + (a + 0.5) * s - C[0], y = c.j * h + (e + 0.5) * s - C[1], z = c.k * h + (g + 0.5) * s - C[2];
      Ixx += ms * (y * y + z * z); Iyy += ms * (x * x + z * z); Izz += ms * (x * x + y * y);
      Ixy -= ms * x * y; Ixz -= ms * x * z; Iyz -= ms * y * z;
    }
    // poprawka na własną bezwładność podkostki (podkostka to sześcian o boku s)
    const n = N ** 3, mcell = rho * V;
    Ixx += mcell * (s * s / 6); Iyy += mcell * (s * s / 6); Izz += mcell * (s * s / 6);
  }
  return { masa: m, srodek: C, I: [Ixx, Iyy, Izz, Ixy, Ixz, Iyz] };
}
const wzgledny = (a, c) => Math.abs(a - c) / Math.max(1e-12, Math.abs(c));

function brylaLosowa(rnd, nx, ny, nz, p = 1, materialy = [1]) {
  const l = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) if (rnd() < p) l.push({ i, j, k, mat: materialy[Math.floor(rnd() * materialy.length)] });
  return l;
}

// ================= 1. Masa, środek masy, bezwładność =================
console.log('\n== 1. Masa, środek masy i bezwładność: rdzeń vs siłowo po kostkach vs Box3D ==');
{
  const rnd = mulberry32(11);
  let maxM = 0, maxC = 0, maxI = 0, maxB3M = 0, maxB3C = 0, maxB3I = 0, ile = 0;
  for (let proba = 0; proba < 12; proba++) {
    const swiat = swiatNowy(0);
    const rd = utworzMaterie({ materialy: MAT });
    const lista = brylaLosowa(rnd, 3 + (proba % 5), 2 + (proba % 3), 3 + (proba % 4), proba < 4 ? 1 : 0.7, proba % 2 ? [1, 2, 3] : [1]);
    if (!lista.length) continue;
    const id = rd.dodajKawalek(lista, { statyczny: false });
    // tylko największa spójna część? Nie: masa liczona dla całego kawałka, nawet niespójnego, dopóki go nie tniemy.
    const A = adapterBox3D(b, swiat, rd);
    const c = A.utworzCialo(id);
    const o = rd.opisKawalka(id);
    const B = masaBrute(o.komorki);
    maxM = Math.max(maxM, wzgledny(o.masa.masa, B.masa));
    for (let t = 0; t < 3; t++) maxC = Math.max(maxC, Math.abs(o.masa.srodek[t] - B.srodek[t]));
    const skala = Math.max(...B.I.slice(0, 3).map(Math.abs));
    o.masa.bezwladnosc.forEach((v, t) => { maxI = Math.max(maxI, Math.abs(v - B.I[t]) / skala); });
    const bm = b.b3Body_GetMass(c), bc = b.b3Body_GetLocalCenterOfMass(c), bi = b.b3Body_GetLocalRotationalInertia(c);
    maxB3M = Math.max(maxB3M, wzgledny(bm, B.masa));
    maxB3C = Math.max(maxB3C, Math.abs(bc.x - B.srodek[0]), Math.abs(bc.y - B.srodek[1]), Math.abs(bc.z - B.srodek[2]));
    const M3 = [bi.cx.x, bi.cy.y, bi.cz.z, bi.cx.y, bi.cx.z, bi.cy.z];
    M3.forEach((v, t) => { maxB3I = Math.max(maxB3I, Math.abs(v - B.I[t]) / skala); });
    ile++;
    b.b3DestroyWorld(swiat);
  }
  ok(maxM < 1e-12, 'masa rdzenia = suma po kostkach', ile + ' brył, największy błąd względny ' + maxM.toExponential(2));
  ok(maxC < 1e-12, 'środek masy rdzenia = średnia ważona kostek', 'największa różnica ' + maxC.toExponential(2) + ' m');
  ok(maxI < 1e-9, 'bezwładność rdzenia = całkowanie podkostkami 4×4×4', 'największa różnica / max|I| ' + maxI.toExponential(2));
  ok(maxB3M < 1e-6, 'masa w Box3D = suma po kostkach', 'największy błąd względny ' + maxB3M.toExponential(2) + ' (Box3D liczy w float32)');
  ok(maxB3C < 1e-6, 'środek masy w Box3D = średnia ważona kostek', 'największa różnica ' + maxB3C.toExponential(2) + ' m');
  ok(maxB3I < 1e-5, 'tensor bezwładności w Box3D (z iloczynami) = całkowanie podkostkami', 'największa różnica / max|I| ' + maxB3I.toExponential(2));
}

// ================= 2. Pęd przy cięciu w locie, w obrocie =================
console.log('\n== 2. Pęd liniowy i kręt przy cięciu w locie obracającej się bryły ==');
function ped(czesci, A, rd) {
  // czesci: lista id kawałków. Pęd liczony z masy rdzenia i prędkości Box3D, w świecie.
  let P = [0, 0, 0], L = [0, 0, 0], M = 0;
  for (const id of czesci) {
    const c = A.cialo(id);
    const m = rd.opisKawalka(id).masa.masa;
    const v = b.b3Body_GetLinearVelocity(c), w = b.b3Body_GetAngularVelocity(c);
    const cw = b.b3Body_GetWorldCenterOfMass(c);
    const p = [m * v.x, m * v.y, m * v.z];
    // kręt wokół początku układu świata: r_c × P + R I R^T ω
    const q = b.b3Body_GetRotation(c); const qq = { x: q.v.x, y: q.v.y, z: q.v.z, w: q.s };
    const Il = rd.opisKawalka(id).masa.bezwladnosc;
    const wl = obroc({ x: -qq.x, y: -qq.y, z: -qq.z, w: qq.w }, [w.x, w.y, w.z]);
    const [Ixx, Iyy, Izz, Ixy, Ixz, Iyz] = Il;
    const Ll = [Ixx * wl[0] + Ixy * wl[1] + Ixz * wl[2], Ixy * wl[0] + Iyy * wl[1] + Iyz * wl[2], Ixz * wl[0] + Iyz * wl[1] + Izz * wl[2]];
    const Ls = obroc(qq, Ll);
    const r = [cw.x, cw.y, cw.z];
    L[0] += Ls[0] + r[1] * p[2] - r[2] * p[1];
    L[1] += Ls[1] + r[2] * p[0] - r[0] * p[2];
    L[2] += Ls[2] + r[0] * p[1] - r[1] * p[0];
    P = [P[0] + p[0], P[1] + p[1], P[2] + p[2]]; M += m;
  }
  return { P, L, M };
}
// pęd usuniętych kostek: każda kostka jako punkt + własny kręt sześcianu, z prędkości bryły przed cięciem
function pedKostek(komorki, stan, poza, h = H) {
  let P = [0, 0, 0], L = [0, 0, 0], M = 0;
  const V = h ** 3;
  for (const c of komorki) {
    const m = MAT[c.mat].gestosc * V;
    const rs = doSwiata(poza, [(c.i + 0.5) * h, (c.j + 0.5) * h, (c.k + 0.5) * h]);
    const rc = doSwiata(poza, stan.c);
    const rr = [rs[0] - rc[0], rs[1] - rc[1], rs[2] - rc[2]];
    const w = stan.w;
    const v = [stan.v[0] + w[1] * rr[2] - w[2] * rr[1], stan.v[1] + w[2] * rr[0] - w[0] * rr[2], stan.v[2] + w[0] * rr[1] - w[1] * rr[0]];
    const p = [m * v[0], m * v[1], m * v[2]];
    P = [P[0] + p[0], P[1] + p[1], P[2] + p[2]]; M += m;
    L[0] += rs[1] * p[2] - rs[2] * p[1]; L[1] += rs[2] * p[0] - rs[0] * p[2]; L[2] += rs[0] * p[1] - rs[1] * p[0];
    // własny kręt kostki: I_własne ω (sześcian jest izotropowy: m h²/6 na każdej osi), obrócony razem z bryłą — izotropia więc bez obrotu
    const iw = m * h * h / 6;
    L[0] += iw * w[0]; L[1] += iw * w[1]; L[2] += iw * w[2];
  }
  return { P, L, M };
}
{
  const rnd = mulberry32(5);
  let maxP = 0, maxL = 0, maxW = 0, ciec = 0, kawalkow = 0, najwiecejCzesci = 0;
  for (let proba = 0; proba < 8; proba++) {
    const swiat = swiatNowy(0);
    const rd = utworzMaterie({ materialy: MAT });
    const lista = brylaLosowa(rnd, 8, 5, 6, 1, [1, 2]);
    const id = rd.dodajKawalek(lista, { statyczny: false });
    const A = adapterBox3D(b, swiat, rd);
    // poza z obrotem
    const os = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]; const dl = Math.hypot(...os); const kat = rnd() * 3;
    const s = Math.sin(kat / 2);
    const poza = { p: [3, 20, -2], q: { x: os[0] / dl * s, y: os[1] / dl * s, z: os[2] / dl * s, w: Math.cos(kat / 2) } };
    A.utworzCialo(id, { poza, statyczny: false });
    const c0 = A.cialo(id);
    b.b3Body_SetLinearVelocity(c0, { x: 2, y: 1, z: -3 });
    b.b3Body_SetAngularVelocity(c0, { x: 1.5, y: -2.5, z: 0.7 });
    for (let t = 0; t < 20; t++) b.b3World_Step(swiat, 1 / 60, 4);
    // tnij kilka razy, także odłamki
    for (let ciecie = 0; ciecie < 4; ciecie++) {
      const ids = rd.listaKawalkow().filter((k) => rd.opisKawalka(k).liczba > 3);
      if (!ids.length) break;
      const kid = ids[Math.floor(rnd() * ids.length)];
      const przed = ped(rd.listaKawalkow(), A, rd);
      const st = A.stan(kid);
      const opis = rd.opisKawalka(kid);
      // płaszczyzna tnąca przez losową kostkę: usuń kostki po jednej stronie cienkiej warstwy? Nie — wytnij plaster, żeby rozdzielić.
      const osC = Math.floor(rnd() * 3);
      const wsp = opis.komorki.map((k) => [k.i, k.j, k.k][osC]);
      const sr = Math.round((Math.min(...wsp) + Math.max(...wsp)) / 2 + (rnd() - 0.5) * 2);
      const usuwane = opis.komorki.filter((k) => [k.i, k.j, k.k][osC] === sr);
      if (!usuwane.length) continue;
      const stanPrzed = { v: st.v, w: st.w, c: opis.masa.srodek };
      const pu = pedKostek(usuwane, stanPrzed, st.poza);
      const wPrzed = st.w;
      const plan = A.tnij(usuwane.map((k) => k.id), { strategia: ciecie % 2 ? 'miejscowe' : 'pelne' });
      const po = ped(rd.listaKawalkow(), A, rd);
      const nP = Math.hypot(...przed.P), nL = Math.hypot(...przed.L);
      const dP = Math.hypot(przed.P[0] - pu.P[0] - po.P[0], przed.P[1] - pu.P[1] - po.P[1], przed.P[2] - pu.P[2] - po.P[2]);
      const dL = Math.hypot(przed.L[0] - pu.L[0] - po.L[0], przed.L[1] - pu.L[1] - po.L[1], przed.L[2] - pu.L[2] - po.L[2]);
      maxP = Math.max(maxP, dP / Math.max(1e-9, nP));
      maxL = Math.max(maxL, dL / Math.max(1e-9, nL));
      // prędkość kątowa każdej części bez zmian
      for (const k of rd.listaKawalkow()) { if (rd.opisKawalka(k).statyczny) continue; const w = b.b3Body_GetAngularVelocity(A.cialo(k)); if (k === kid || plan.nowe.some((n) => n.kawalek === k)) maxW = Math.max(maxW, Math.hypot(w.x - wPrzed[0], w.y - wPrzed[1], w.z - wPrzed[2])); }
      ciec++; kawalkow = rd.listaKawalkow().length; najwiecejCzesci = Math.max(najwiecejCzesci, plan.nowe.length + 1);
      for (let t = 0; t < 10; t++) b.b3World_Step(swiat, 1 / 60, 4);
    }
    b.b3DestroyWorld(swiat);
  }
  console.log('   cięć: ' + ciec + ', najwięcej części z jednego cięcia: ' + najwiecejCzesci);
  ok(ciec >= 20, 'wykonano serię cięć w locie', ciec + ' cięć');
  ok(maxP < 1e-5, 'pęd liniowy: przed = po + pęd wyciętych kostek', 'największy błąd względny ' + maxP.toExponential(2) + ' (tolerancja 1e-5)');
  ok(maxL < 1e-5, 'kręt wokół początku świata: przed = po + kręt wyciętych kostek', 'największy błąd względny ' + maxL.toExponential(2) + ' (tolerancja 1e-5)');
  ok(maxW < 1e-5, 'prędkość kątowa części po cięciu = prędkość kątowa przed', 'największa różnica ' + maxW.toExponential(2) + ' rad/s');
}

// ================= 3. Cięcie bryły stojącej w spoczynku =================
console.log('\n== 3. Cięcie bryły stojącej na podłożu: przesunięcie i prędkość vs bryła niecięta ==');
{
  function proba(strategia, tnij) {
    const swiat = swiatNowy();
    podloga(swiat);
    const rd = utworzMaterie({ materialy: MAT });
    const lista = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) lista.push({ i, j, k, mat: 1 });
    const id = rd.dodajKawalek(lista, { statyczny: false });
    const A = adapterBox3D(b, swiat, rd);
    A.utworzCialo(id, { poza: { p: [0, 0, 0], q: { x: 0, y: 0, z: 0, w: 1 } }, statyczny: false });
    for (let t = 0; t < 240; t++) b.b3World_Step(swiat, 1 / 60, 4);
    const c = A.cialo(id);
    const spalPrzed = !b.b3Body_IsAwake(c);
    const sledz = () => rd.listaKawalkow().map((k) => ({ k, p: b.b3Body_GetPosition(A.cialo(k)), c: b.b3Body_GetWorldCenterOfMass(A.cialo(k)) }));
    const p0 = sledz();
    let usuniete = 0, ksztPrzed = A.liczbaKsztaltow(), ksztPo = null;
    if (tnij) {
      // ugryzienie z boku, w górnej warstwie: kula przy ścianie
      const plan = A.tnij(kula([2.0, 0.875, 1.0], 0.3), { strategia });
      usuniete = plan.usunieteKomorki.length;
      ksztPo = A.liczbaKsztaltow();
    }
    let maxD = 0, maxV = 0, maxW = 0;
    const start = new Map(p0.map((s) => [s.k, s]));
    for (let t = 0; t < 120; t++) {
      b.b3World_Step(swiat, 1 / 60, 4);
      for (const k of rd.listaKawalkow()) {
        const s0 = start.get(k) || p0[0];
        const p = b.b3Body_GetPosition(A.cialo(k));
        maxD = Math.max(maxD, Math.hypot(p.x - s0.p.x, p.y - s0.p.y, p.z - s0.p.z));
        const v = b.b3Body_GetLinearVelocity(A.cialo(k)), w = b.b3Body_GetAngularVelocity(A.cialo(k));
        maxV = Math.max(maxV, Math.hypot(v.x, v.y, v.z)); maxW = Math.max(maxW, Math.hypot(w.x, w.y, w.z));
      }
    }
    const spalPo = rd.listaKawalkow().every((k) => !b.b3Body_IsAwake(A.cialo(k)));
    b.b3DestroyWorld(swiat);
    return { maxD, maxV, maxW, usuniete, spalPrzed, spalPo, ksztPrzed, ksztPo, kawalki: null };
  }
  const kontrola = proba('pelne', false);
  console.log('   kontrola bez cięcia: max przesunięcie ' + kontrola.maxD.toExponential(2) + ' m, max prędkość ' + kontrola.maxV.toExponential(2) + ' m/s, spała przed: ' + kontrola.spalPrzed + ', śpi po: ' + kontrola.spalPo);
  for (const s of ['pelne', 'miejscowe']) {
    const r = proba(s, true);
    console.log('   ' + s + ': usunięte kostki ' + r.usuniete + ', kształty ' + r.ksztPrzed + ' -> ' + r.ksztPo + ', spała przed: ' + r.spalPrzed + ', śpi po 2 s: ' + r.spalPo);
    ok(r.usuniete > 0 && r.maxD < 1e-3, 'brak podskoku po ugryzieniu (' + s + '): max przesunięcie < 1 mm', 'max przesunięcie ' + r.maxD.toExponential(3) + ' m, kontrola ' + kontrola.maxD.toExponential(3) + ' m');
    ok(r.maxV < 1e-2, 'brak podskoku po ugryzieniu (' + s + '): max prędkość < 1 cm/s', 'max |v| ' + r.maxV.toExponential(3) + ' m/s, max |ω| ' + r.maxW.toExponential(3) + ' rad/s, kontrola ' + kontrola.maxV.toExponential(3) + ' m/s');
  }
}

// ================= 4. Zachowanie kostek po wielu losowych cięciach =================
console.log('\n== 4. Żadna kostka nie ginie ani się nie dubluje po wielu losowych cięciach ==');
function scenariuszLosowy(strategia, ziarno = 99, ile = 70) {
  const rnd = mulberry32(ziarno);
  const swiat = swiatNowy();
  podloga(swiat);
  const rd = utworzMaterie({ materialy: MAT });
  const lista = [];
  for (let i = 0; i < 16; i++) for (let k = 0; k < 16; k++) {
    const wys = 4 + Math.round(3 * Math.sin(i * 0.5) + 2 * Math.cos(k * 0.4));
    for (let j = 0; j < wys; j++) lista.push({ i, j, k, mat: j < 2 ? 3 : 1, kotwica: j === 0 });
  }
  const id = rd.dodajKawalek(lista, { statyczny: true });
  const A = adapterBox3D(b, swiat, rd);
  A.utworzCialo(id);
  const wszystkie = new Set(rd.wszystkieKomorki());
  const usunieteRazem = new Set();
  let blad = null, oderwane = 0, ciecRuchomych = 0;
  for (let t = 0; t < ile; t++) {
    const ids = rd.listaKawalkow();
    if (!ids.length) break;
    const kid = ids[Math.floor(rnd() * ids.length)];
    const opis = rd.opisKawalka(kid);
    if (!opis.liczba) continue;
    const kk = opis.komorki[Math.floor(rnd() * opis.komorki.length)];
    const poza = A.poza(kid);
    const sr = doSwiata(poza, [(kk.i + 0.5) * H, (kk.j + 0.5) * H, (kk.k + 0.5) * H]);
    if (!opis.statyczny) ciecRuchomych++;
    const plan = A.tnij(kula(sr, 0.15 + rnd() * 0.35), { strategia });
    oderwane += plan.nowe.length;
    for (const u of plan.usunieteKomorki) { if (usunieteRazem.has(u)) blad = 'kostka usunięta dwa razy ' + u; usunieteRazem.add(u); }
    for (let s = 0; s < 3; s++) b.b3World_Step(swiat, 1 / 60, 4);
    const teraz = rd.wszystkieKomorki();
    const zb = new Set(teraz);
    if (zb.size !== teraz.length) blad = 'dubel w liście';
    for (const u of usunieteRazem) if (zb.has(u)) blad = 'usunięta kostka wróciła ' + u;
    if (zb.size + usunieteRazem.size !== wszystkie.size) blad = 'bilans: jest ' + zb.size + ' + usunięte ' + usunieteRazem.size + ' ≠ ' + wszystkie.size;
    // każda kostka jest w dokładnie jednym kawałku i jej pudła ją pokrywają dokładnie raz
    for (const k of rd.listaKawalkow()) {
      const o = rd.opisKawalka(k);
      const licz = new Map();
      for (const p of o.pudla) for (let i = p.i0; i <= p.i1; i++) for (let j = p.j0; j <= p.j1; j++) for (let q = p.k0; q <= p.k1; q++) { const c = klucz(i, j, q); licz.set(c, (licz.get(c) || 0) + 1); }
      if (licz.size !== o.liczba) blad = 'pudła pokrywają ' + licz.size + ' kostek, a kawałek ma ' + o.liczba;
      for (const v of licz.values()) if (v !== 1) blad = 'kostka pokryta ' + v + ' razy';
      const kw = rd.kawalek(k);
      for (const c of kw.komorki.keys()) if (!licz.has(c)) blad = 'kostka bez pudła';
      if (A.cialo(k) === undefined) blad = 'kawałek bez ciała';
      else if (b.b3Body_GetShapeCount(A.cialo(k)) !== o.pudla.length) blad = 'liczba kształtów w Box3D ' + b.b3Body_GetShapeCount(A.cialo(k)) + ' ≠ pudeł ' + o.pudla.length;
    }
    if (blad) break;
  }
  const odcisk = rd.listaKawalkow().map((k) => { const o = rd.opisKawalka(k); const p = b.b3Body_GetPosition(A.cialo(k)); const q = b.b3Body_GetRotation(A.cialo(k)); return [k, o.statyczny ? 'S' : 'D', o.liczba, o.pudla.length, p.x.toFixed(5), p.y.toFixed(5), p.z.toFixed(5), q.s.toFixed(5)].join(':'); }).join('|') + '#' + rd.wszystkieKomorki().join(',');
  const kawalkow = rd.listaKawalkow().length;
  b.b3DestroyWorld(swiat);
  return { blad, oderwane, ciecRuchomych, odcisk, kawalkow, usuniete: usunieteRazem.size };
}
const odciski = {};
for (const s of ['pelne', 'miejscowe']) {
  const r = scenariuszLosowy(s);
  odciski[s] = r.odcisk;
  ok(r.kawalkow > 1 && r.odcisk.length > 100, 'na końcu zostały kawałki do porównania (' + s + ')', 'kawałków ' + r.kawalkow + ', długość odcisku ' + r.odcisk.length);
  ok(!r.blad, 'bilans kostek i pokrycie pudłami po 70 losowych cięciach (' + s + ')', r.blad || ('usunięte ' + r.usuniete + ', oderwane kawałki ' + r.oderwane + ', cięcia ruchomych kawałków ' + r.ciecRuchomych + ', kawałków na końcu ' + r.kawalkow));
}
{
  const a = scenariuszLosowy('pelne'), c = scenariuszLosowy('pelne');
  const d = scenariuszLosowy('miejscowe'), e = scenariuszLosowy('miejscowe');
  ok(a.odcisk === c.odcisk, 'ten sam wynik przy powtórzeniu (pełne)', a.odcisk === c.odcisk ? 'odcisk identyczny, ' + a.odcisk.length + ' znaków' : 'różne');
  ok(d.odcisk === e.odcisk, 'ten sam wynik przy powtórzeniu (miejscowe)', d.odcisk === e.odcisk ? 'odcisk identyczny' : 'różne');
  // Między strategiami: te same kostki i kawałki; położenia mogą się rozejść, bo inny podział na pudła = inne punkty styku.
  const rozb = (o) => o.split('#')[0].split('|').map((x) => x.split(':'));
  const A1 = rozb(a.odcisk), D1 = rozb(d.odcisk);
  const teSame = a.odcisk.split('#')[1] === d.odcisk.split('#')[1] && A1.length === D1.length && A1.every((x, t) => x[0] === D1[t][0] && x[1] === D1[t][1] && x[2] === D1[t][2]);
  let maxRoz = 0;
  A1.forEach((x, t) => { if (D1[t]) maxRoz = Math.max(maxRoz, Math.hypot(x[4] - D1[t][4], x[5] - D1[t][5], x[6] - D1[t][6])); });
  const pudlaA = A1.reduce((s, x) => s + +x[3], 0), pudlaD = D1.reduce((s, x) => s + +x[3], 0);
  ok(teSame, 'obie strategie: te same kostki i te same kawałki (id, rodzaj, liczba kostek)', 'kawałków ' + A1.length + ', pudła pełne ' + pudlaA + ', miejscowe ' + pudlaD);
  console.log('   INFO położenia kawałków po 70 cięciach: największa różnica między strategiami ' + maxRoz.toExponential(2) + ' m (inny podział na pudła zmienia styki; to nie jest błąd bilansu)');
}

// ================= 5. Ruchomy kawałek cięty wielokrotnie =================
console.log('\n== 5. Oderwany kawałek w ruchu daje się ciąć dalej, wielokrotnie ==');
{
  const swiat = swiatNowy();
  podloga(swiat);
  const rd = utworzMaterie({ materialy: MAT });
  const lista = [];
  for (let i = 0; i < 10; i++) for (let k = 0; k < 10; k++) for (let j = 0; j < 6; j++) lista.push({ i, j, k, mat: 1, kotwica: j === 0 });
  const id = rd.dodajKawalek(lista, { statyczny: true });
  const A = adapterBox3D(b, swiat, rd);
  A.utworzCialo(id);
  // podetnij warstwę j=1 na całym przekroju
  const warstwa = rd.opisKawalka(id).komorki.filter((c) => c.j === 1).map((c) => c.id);
  const plan = A.tnij(warstwa);
  const luzny = plan.nowe[0]?.kawalek;
  ok(plan.nowe.length === 1 && !rd.opisKawalka(luzny).statyczny, 'podcięcie odrywa jeden kawałek jako ciało dynamiczne', 'nowe: ' + plan.nowe.length);
  for (let t = 0; t < 10; t++) b.b3World_Step(swiat, 1 / 60, 4);
  // nadaj obrót
  b.b3Body_SetAngularVelocity(A.cialo(luzny), { x: 0.8, y: 1.2, z: -0.5 });
  let ciecia = 0, bladMasy = 0;
  let cel = luzny;
  for (let n = 0; n < 6; n++) {
    for (let t = 0; t < 8; t++) b.b3World_Step(swiat, 1 / 60, 4);
    const opis = rd.opisKawalka(cel);
    const kk = opis.komorki[Math.floor(opis.komorki.length / 2)];
    const sr = doSwiata(A.poza(cel), [(kk.i + 0.5) * H, (kk.j + 0.5) * H, (kk.k + 0.5) * H]);
    const przed = opis.liczba;
    const p = A.tnij(kula(sr, 0.45), { strategia: n % 2 ? 'miejscowe' : 'pelne' });
    if (p.usunieteKomorki.length) ciecia++;
    // następny cel: największy ruchomy
    const ruch = rd.listaKawalkow().filter((k) => !rd.opisKawalka(k).statyczny).sort((x, y) => rd.opisKawalka(y).liczba - rd.opisKawalka(x).liczba);
    cel = ruch[0];
    const c = A.cialo(cel);
    const oczek = masaBrute(rd.opisKawalka(cel).komorki).masa;
    bladMasy = Math.max(bladMasy, wzgledny(b.b3Body_GetMass(c), oczek));
  }
  ok(ciecia === 6, 'sześć kolejnych cięć ruchomego kawałka w locie', 'udane cięcia: ' + ciecia + ', kawałków ruchomych: ' + rd.listaKawalkow().filter((k) => !rd.opisKawalka(k).statyczny).length);
  ok(bladMasy < 1e-6, 'masa w Box3D po każdym cięciu ruchomego = masa kostek', 'największy błąd względny ' + bladMasy.toExponential(2));
}

// ================= 6. Kotwice =================
console.log('\n== 6. Kotwice: część połączona z kotwicą zostaje statyczna, odcięta spada ==');
{
  const swiat = swiatNowy();
  const rd = utworzMaterie({ materialy: MAT });
  // belka wspornikowa: kotwica tylko przy i=0
  const lista = [];
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) lista.push({ i, j: 5, k, mat: 1, kotwica: i === 0 });
  const id = rd.dodajKawalek(lista, { statyczny: true });
  const A = adapterBox3D(b, swiat, rd);
  A.utworzCialo(id);
  const przetnij = rd.opisKawalka(id).komorki.filter((c) => c.i === 6).map((c) => c.id);
  const p = A.tnij(przetnij);
  const stat = rd.listaKawalkow().filter((k) => rd.opisKawalka(k).statyczny);
  ok(stat.length === 1 && rd.opisKawalka(stat[0]).liczba === 12 && p.nowe.length === 1 && rd.opisKawalka(p.nowe[0].kawalek).liczba === 10, 'wspornik: 12 kostek przy kotwicy zostaje, 10 odpada', 'statyczne ' + stat.map((k) => rd.opisKawalka(k).liczba) + ', nowe ' + p.nowe.map((n) => rd.opisKawalka(n.kawalek).liczba));
  for (let t = 0; t < 30; t++) b.b3World_Step(swiat, 1 / 60, 4);
  const y = b.b3Body_GetPosition(A.cialo(p.nowe[0].kawalek)).y;
  // spadek swobodny przez 0,5 s: 0,5·g·t² = 1,225 m; pierwszy krok itd. — tolerancja 5%
  ok(Math.abs(-y - 1.225) < 0.07, 'odcięta część spada swobodnie', 'y = ' + f(y, 4) + ' m po 0,5 s, oczekiwane ok. -1,225 m');
  // styk rogiem nie łączy: usuń tak, by zostały kostki stykające się rogiem
  const rd2 = utworzMaterie({ materialy: MAT });
  const id2 = rd2.dodajKawalek([{ i: 0, j: 0, k: 0, mat: 1, kotwica: true }, { i: 1, j: 1, k: 0, mat: 1 }, { i: 1, j: 0, k: 0, mat: 1 }], { statyczny: true });
  const p2 = rd2.tnij([rd2.opisKawalka(id2).komorki.find((c) => c.i === 1 && c.j === 0).id]);
  ok(p2.nowe.length === 1, 'styk krawędzią/rogiem nie trzyma kostki', 'nowe kawałki: ' + p2.nowe.length);
}

console.log('\n' + (zle ? 'NIEZGODNE: ' + zle + ' z ' + (dobre + zle) : 'WSZYSTKO ZGODNE: ' + dobre + ' sprawdzeń'));
process.exit(zle ? 1 : 0);
