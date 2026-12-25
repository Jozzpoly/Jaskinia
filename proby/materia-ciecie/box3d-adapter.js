// box3d-adapter.js — cienka warstwa między rdzeniem materia.js a Box3D 0.0.2.
// Rdzeń nie wie o Box3D; ten plik zamienia plan cięcia na ciała i kształty.
// Każde pudło z rdzenia staje się wypukłą bryłą (hull) przesuniętą w układzie ciała.
// Masa ciała jest ustawiana dokładnie z kostek (b3Body_SetMassData), a nie z sumy kształtów.
import { doSwiata, POZA_ZERO } from './materia.js';

const JEDEN = { x: 1, y: 1, z: 1 };
const BEZ_OBROTU = { v: { x: 0, y: 0, z: 0 }, s: 1 };
const v3 = (a) => ({ x: a[0], y: a[1], z: a[2] });
const z3 = (o) => [o.x, o.y, o.z];

export function adapterBox3D(b, swiat, rdzen, { tarcie = 0.7, ksztaltyStatyczne = 'pudla', rozmiarRegionu = 8 } = {}) {
  const ciala = new Map(); // id kawałka -> { cialo, ksztalty: Map(pudloKey -> shape) }
  const pudloKey = (p) => p.i0 + ',' + p.j0 + ',' + p.k0 + ',' + p.i1 + ',' + p.j1 + ',' + p.k1 + ',' + p.mat;
  const h = rdzen.h;

  // jeden kadłub jednostkowy [0,1]³ dla wszystkich pudeł: skalowanie i przesunięcie robi b3CreateTransformedHullShape
  const VJ = []; for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) VJ.push(x, y, z);
  const kadlubJednostkowy = b.b3CreateHull(VJ, 8);
  const BEZ = { v: { x: 0, y: 0, z: 0 }, s: 1 };
  const pudloTransform = (p) => ({ p: { x: p.i0 * h, y: p.j0 * h, z: p.k0 * h }, q: BEZ });
  const pudloSkala = (p) => ({ x: (p.i1 - p.i0 + 1) * h, y: (p.j1 - p.j0 + 1) * h, z: (p.k1 - p.k0 + 1) * h });
  const regionPudla = (p) => Math.floor(p.i0 / rozmiarRegionu) + ',' + Math.floor(p.j0 / rozmiarRegionu) + ',' + Math.floor(p.k0 / rozmiarRegionu);

  function utworzKsztaltStary(cialo, p) {
    const x0 = p.i0 * h, y0 = p.j0 * h, z0 = p.k0 * h, x1 = (p.i1 + 1) * h, y1 = (p.j1 + 1) * h, z1 = (p.k1 + 1) * h;
    const V = [];
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) V.push(x, y, z);
    const hl = b.b3CreateHull(V, 8);
    const sd = b.b3DefaultShapeDef();
    sd.density = rdzen.gestoscMat[p.mat] || 1;
    sd.baseMaterial = { ...sd.baseMaterial, friction: tarcie };
    sd.updateBodyMass = false;
    const s = b.b3CreateHullShape(cialo, sd, hl);
    b.b3DestroyHull(hl);
    return s;
  }
  function utworzKsztalt(cialo, p) {
    const sd = b.b3DefaultShapeDef();
    sd.density = rdzen.gestoscMat[p.mat] || 1;
    sd.baseMaterial = { ...sd.baseMaterial, friction: tarcie };
    sd.updateBodyMass = false;
    return b.b3CreateTransformedHullShape(cialo, sd, kadlubJednostkowy, pudloTransform(p), pudloSkala(p));
  }

  // Statyczny teren: jeden compound na region. Pudła regionu są dziećmi compoundu (kadłub sklonowany ze skalą, bo compound nie ma skali).
  function zbudujCompoundRegionu(wp, rk) {
    const lista = wp.pudlaRegionu.get(rk) || [];
    const stary = wp.ksztalty.get('R' + rk);
    if (stary) { b.b3DestroyShape(stary, false); wp.ksztalty.delete('R' + rk); const c = wp.compoundy.get('R' + rk); if (c) { b.b3DestroyCompound(c); wp.compoundy.delete('R' + rk); } }
    if (!lista.length) { wp.pudlaRegionu.delete(rk); return; }
    const hulls = [], klony = [];
    for (const p of lista) {
      const kl = b.b3CloneAndTransformHull(kadlubJednostkowy, pudloTransform(p), pudloSkala(p));
      klony.push(kl);
      hulls.push({ hull: kl, transform: { p: { x: 0, y: 0, z: 0 }, q: BEZ }, material: { ...b.b3DefaultShapeDef().baseMaterial, friction: tarcie } });
    }
    const comp = b.b3CreateCompound({ spheres: [], capsules: [], hulls });
    for (const kl of klony) b.b3DestroyHull(kl);
    const sd = b.b3DefaultShapeDef();
    const s = b.b3CreateCompoundShape(wp.cialo, sd, comp);
    wp.ksztalty.set('R' + rk, s); wp.compoundy.set('R' + rk, comp);
  }
  function dodajPudloStat(wp, p) { const rk = regionPudla(p); if (!wp.pudlaRegionu.has(rk)) wp.pudlaRegionu.set(rk, []); wp.pudlaRegionu.get(rk).push(p); return rk; }
  function usunPudloStat(wp, p) { const rk = regionPudla(p); const l = wp.pudlaRegionu.get(rk); if (!l) return rk; const k = pudloKey(p); const t = l.findIndex((q) => pudloKey(q) === k); if (t >= 0) l.splice(t, 1); return rk; }

  function ustawMase(cialo, masa) {
    const [Ixx, Iyy, Izz, Ixy, Ixz, Iyz] = masa.bezwladnosc;
    b.b3Body_SetMassData(cialo, {
      mass: masa.masa,
      center: v3(masa.srodek),
      inertia: { cx: { x: Ixx, y: Ixy, z: Ixz }, cy: { x: Ixy, y: Iyy, z: Iyz }, cz: { x: Ixz, y: Iyz, z: Izz } },
    });
  }

  // Tworzy ciało dla kawałka, który już jest w rdzeniu.
  function utworzCialo(id, { poza = POZA_ZERO, v = [0, 0, 0], w = [0, 0, 0], statyczny = null } = {}) {
    const kw = rdzen.kawalek(id);
    const st = statyczny ?? kw.statyczny;
    const d = b.b3DefaultBodyDef();
    d.type = st ? b.b3BodyType.b3_staticBody : b.b3BodyType.b3_dynamicBody;
    d.position = v3(poza.p);
    d.rotation = { v: { x: poza.q.x, y: poza.q.y, z: poza.q.z }, s: poza.q.w };
    const cialo = b.b3CreateBody(swiat, d);
    const wpis = { cialo, ksztalty: new Map(), statyczny: st, compound: st && ksztaltyStatyczne === 'compoundRegiony', pudlaRegionu: new Map(), compoundy: new Map() };
    if (wpis.compound) {
      for (const p of kw.pudla) dodajPudloStat(wpis, p);
      for (const rk of wpis.pudlaRegionu.keys()) zbudujCompoundRegionu(wpis, rk);
    } else for (const p of kw.pudla) wpis.ksztalty.set(pudloKey(p), utworzKsztalt(cialo, p));
    if (!st) {
      ustawMase(cialo, kw.masa);
      b.b3Body_SetAngularVelocity(cialo, v3(w));
      b.b3Body_SetLinearVelocity(cialo, v3(v));
    }
    ciala.set(id, wpis);
    return cialo;
  }

  function poza(id) {
    const wp = ciala.get(id); if (!wp) return POZA_ZERO;
    const p = b.b3Body_GetPosition(wp.cialo), q = b.b3Body_GetRotation(wp.cialo);
    return { p: [p.x, p.y, p.z], q: { x: q.v.x, y: q.v.y, z: q.v.z, w: q.s } };
  }
  function stan(id) {
    const wp = ciala.get(id);
    if (!wp || wp.statyczny) return { poza: poza(id), v: [0, 0, 0], w: [0, 0, 0] };
    return { poza: poza(id), v: z3(b.b3Body_GetLinearVelocity(wp.cialo)), w: z3(b.b3Body_GetAngularVelocity(wp.cialo)) };
  }

  function zniszczCialo(id) {
    const wp = ciala.get(id); if (!wp) return;
    b.b3DestroyBody(wp.cialo); ciala.delete(id);
  }

  // Wykonuje plan z rdzenia w Box3D. Zwraca czasy.
  function zastosuj(plan) {
    const t0 = performance.now();
    for (const id of plan.zniknely) zniszczCialo(id);
    for (const z of plan.zmienione) {
      const wp = ciala.get(z.kawalek); if (!wp) continue;
      if (wp.compound) {
        const dotk = new Set();
        if (z.zmianaPudel) {
          for (const p of z.zmianaPudel.usuniete) dotk.add(usunPudloStat(wp, p));
          for (const p of z.zmianaPudel.dodane) dotk.add(dodajPudloStat(wp, p));
        } else {
          for (const rk of wp.pudlaRegionu.keys()) dotk.add(rk);
          wp.pudlaRegionu.clear();
          for (const p of z.pudla) dodajPudloStat(wp, p);
          for (const rk of wp.pudlaRegionu.keys()) dotk.add(rk);
        }
        for (const rk of dotk) zbudujCompoundRegionu(wp, rk);
      } else if (z.zmianaPudel) {
        for (const p of z.zmianaPudel.usuniete) { const k = pudloKey(p); const s = wp.ksztalty.get(k); if (s) { b.b3DestroyShape(s, false); wp.ksztalty.delete(k); } }
        for (const p of z.zmianaPudel.dodane) wp.ksztalty.set(pudloKey(p), utworzKsztalt(wp.cialo, p));
      } else {
        for (const s of wp.ksztalty.values()) b.b3DestroyShape(s, false);
        wp.ksztalty.clear();
        for (const p of z.pudla) wp.ksztalty.set(pudloKey(p), utworzKsztalt(wp.cialo, p));
      }
      if (!wp.statyczny) {
        ustawMase(wp.cialo, z.masa);
        b.b3Body_SetAngularVelocity(wp.cialo, v3(z.ruch.w));
        b.b3Body_SetLinearVelocity(wp.cialo, v3(z.ruch.v));
        b.b3Body_SetAwake(wp.cialo, true);
      }
    }
    for (const n of plan.nowe) utworzCialo(n.kawalek, { poza: n.poza, v: n.ruch.v, w: n.ruch.w, statyczny: false });
    return performance.now() - t0;
  }

  // Cięcie: rdzeń + Box3D. Zwraca plan.
  function tnij(cel, { strategia = 'pelne' } = {}) {
    const plan = rdzen.tnij(cel, { stan, strategia });
    plan.czas.box3d = zastosuj(plan);
    return plan;
  }

  function liczbaKsztaltow() { let n = 0; for (const wp of ciala.values()) n += wp.ksztalty.size; return n; }

  return { ciala, utworzCialo, zniszczCialo, poza, stan, zastosuj, tnij, liczbaKsztaltow, ustawMase,
    cialo: (id) => ciala.get(id)?.cialo,
    srodekMasySwiat: (id) => z3(b.b3Body_GetWorldCenterOfMass(ciala.get(id).cialo)),
    punktSwiat: (id, lokalny) => doSwiata(poza(id), lokalny),
  };
}
