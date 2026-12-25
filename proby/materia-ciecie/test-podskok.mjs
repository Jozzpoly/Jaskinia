// test-podskok2.mjs — rozszerzona próba braku podskoku i budzenia: większe ugryzienia, kilka podpór, rzeczy leżące na ciętym kawałku.
// node test-podskok2.mjs
import Box3D from '../../public/klocki/box3d-0.0.2.mjs';
import { utworzMaterie, kula, doSwiata } from './materia.js';
import { adapterBox3D } from './box3d-adapter.js';

const b = await Box3D();
const H = 0.25;
const MAT = [{ nazwa: 'pustka', gestosc: 0 }, { nazwa: 'kamien', gestosc: 2600 }, { nazwa: 'drewno', gestosc: 550 }];
let zle = 0, dobre = 0;
const ok = (w, opis, dane = '') => { console.log((w ? 'TAK ' : 'NIE ') + opis + (dane ? '  — ' + dane : '')); if (w) dobre++; else zle++; };
const e = (x) => x.toExponential(2);

function swiatNowy() { const d = b.b3DefaultWorldDef(); d.gravity = { x: 0, y: -9.8, z: 0 }; return b.b3CreateWorld(d); }
function podloga(swiat) { const d = b.b3DefaultBodyDef(); d.type = b.b3BodyType.b3_staticBody; d.position = { x: 0, y: -1, z: 0 }; const c = b.b3CreateBody(swiat, d); b.b3CreateBoxShape(c, b.b3DefaultShapeDef(), 100, 1, 100); return c; }
const blok = (i0, i1, j0, j1, k0, k1, mat = 1, kot = false) => { const l = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) l.push({ i, j, k, mat, kotwica: kot && j === j0 }); return l; };
const spi = (c) => !b.b3Body_IsAwake(c);
const poz = (c) => { const p = b.b3Body_GetPosition(c); return [p.x, p.y, p.z]; };
const pred = (c) => { const v = b.b3Body_GetLinearVelocity(c); return Math.hypot(v.x, v.y, v.z); };

// Śledzi ciało przez n kroków: największe przesunięcie od stanu przed, największa prędkość, czy się obudziło.
function sledz(swiat, c, n, p0) {
  let maxD = 0, maxV = 0, obudzilo = false;
  for (let t = 0; t < n; t++) {
    b.b3World_Step(swiat, 1 / 60, 4);
    const p = poz(c);
    maxD = Math.max(maxD, Math.hypot(p[0] - p0[0], p[1] - p0[1], p[2] - p0[2]));
    maxV = Math.max(maxV, pred(c));
    if (!spi(c)) obudzilo = true;
  }
  return { maxD, maxV, obudzilo, p: poz(c) };
}

for (const tryb of ['odniesienie', 'regiony']) {
  console.log('\n== tryb ' + tryb + ' ==');

  // 1. Większe ugryzienia bryły śpiącej na podłożu
  for (const r of [0.3, 0.6, 0.9]) {
    const swiat = swiatNowy(); podloga(swiat);
    const rd = utworzMaterie({ materialy: MAT, tryb });
    const id = rd.dodajKawalek(blok(0, 15, 0, 5, 0, 15), { statyczny: false });
    const A = adapterBox3D(b, swiat, rd);
    const c = A.utworzCialo(id, { statyczny: false });
    for (let t = 0; t < 300; t++) b.b3World_Step(swiat, 1 / 60, 4);
    const spal = spi(c), p0 = poz(c);
    // ugryzienie w bok, w połowie wysokości
    const sr = doSwiata(A.poza(id), [0, 3 * H, 8 * H]);
    const plan = A.tnij(kula(sr, r), { strategia: 'miejscowe' });
    const w = sledz(swiat, c, 120, p0);
    ok(spal && w.maxD < 1e-3 && w.maxV < 1e-2, 'bryła na podłożu, ugryzienie r=' + r + ' m z boku: bez podskoku (< 1 mm, < 1 cm/s)',
      'usunięte ' + plan.usunieteKomorki.length + ', oderwane ' + plan.nowe.length + ', spała przed ' + spal + ', max przesunięcie ' + e(w.maxD) + ' m, max |v| ' + e(w.maxV) + ' m/s, śpi na końcu ' + spi(c));
    b.b3DestroyWorld(swiat);
  }

  // 2. Płyta na czterech słupkach; odcinamy jeden słupek. Płyta ma jeszcze trzy podpory.
  //    Potem odcinamy pozostałe — płyta ma spaść.
  {
    const swiat = swiatNowy(); podloga(swiat);
    const rd = utworzMaterie({ materialy: MAT, tryb });
    const l = [];
    const slupki = [[0, 0], [10, 0], [0, 10], [10, 10]];
    for (const [si, sk] of slupki) for (let i = si; i < si + 2; i++) for (let k = sk; k < sk + 2; k++) for (let j = 0; j < 6; j++) l.push({ i, j, k, mat: 1, kotwica: j === 0 });
    for (let i = 0; i < 12; i++) for (let k = 0; k < 12; k++) for (let j = 6; j < 8; j++) l.push({ i, j, k, mat: 2 });
    const id = rd.dodajKawalek(l, { statyczny: true });
    const A = adapterBox3D(b, swiat, rd);
    A.utworzCialo(id);
    // klocek śpiący na płycie
    const idK = rd.dodajKawalek(blok(0, 1, 0, 1, 0, 1, 2), { statyczny: false });
    const cK = A.utworzCialo(idK, { poza: { p: [5 * H, 8 * H + 0.001, 5 * H], q: { x: 0, y: 0, z: 0, w: 1 } }, statyczny: false });
    for (let t = 0; t < 300; t++) b.b3World_Step(swiat, 1 / 60, 4);
    const spalK = spi(cK), p0 = poz(cK);
    // odetnij słupek (0,0) w połowie
    const plan = A.tnij(kula([1 * H, 3 * H, 1 * H], 0.4), { strategia: 'miejscowe' });
    const plytaOdpadla = plan.nowe.some((n) => rd.opisKawalka(n.kawalek).liczba > 100);
    const w = sledz(swiat, cK, 120, p0);
    ok(!plytaOdpadla && w.maxD < 1e-3 && w.maxV < 1e-2, 'płyta na 4 słupkach, jeden słupek odcięty: klocek na płycie nie drga (< 1 mm, < 1 cm/s)',
      'usunięte ' + plan.usunieteKomorki.length + ', nowe ' + plan.nowe.map((n) => rd.opisKawalka(n.kawalek).liczba).join('/') + ', klocek spał przed ' + spalK + ', obudził się ' + w.obudzilo + ', max przesunięcie ' + e(w.maxD) + ' m, max |v| ' + e(w.maxV) + ' m/s, śpi na końcu ' + spi(cK));

    // odetnij pozostałe trzy słupki
    const przed = poz(cK);
    let odpadla = null;
    for (const [si, sk] of slupki.slice(1)) {
      const pl = A.tnij(kula([(si + 1) * H, 3 * H, (sk + 1) * H], 0.45), { strategia: 'miejscowe' });
      for (const n of pl.nowe) if (rd.opisKawalka(n.kawalek).liczba > 100) odpadla = n.kawalek;
      for (let t = 0; t < 5; t++) b.b3World_Step(swiat, 1 / 60, 4);
    }
    let obudzil = false;
    for (let t = 0; t < 90; t++) { b.b3World_Step(swiat, 1 / 60, 4); if (!spi(cK)) obudzil = true; }
    const po = poz(cK);
    ok(odpadla !== null && przed[1] - po[1] > 0.3, 'po odcięciu pozostałych słupków płyta odpada, a klocek na niej spada razem z nią',
      'płyta odpadła: ' + (odpadla !== null) + ', klocek y ' + przed[1].toFixed(3) + ' -> ' + po[1].toFixed(3) + ', obudził się ' + obudzil + ', śpi na końcu ' + spi(cK));
    b.b3DestroyWorld(swiat);
  }

  // 3. Śpiąca belka leży na śpiącej bryle. Ugryzienie bryły z boku, z dala od belki: belka nie powinna drgnąć.
  //    Potem wycinamy bryłę tuż pod belką tak, żeby belka straciła podparcie: belka ma się obudzić i spaść.
  {
    const swiat = swiatNowy(); podloga(swiat);
    const rd = utworzMaterie({ materialy: MAT, tryb });
    const id = rd.dodajKawalek(blok(0, 19, 0, 3, 0, 7), { statyczny: false });
    const A = adapterBox3D(b, swiat, rd);
    A.utworzCialo(id, { statyczny: false });
    const idB = rd.dodajKawalek(blok(0, 5, 0, 1, 0, 1, 2), { statyczny: false });
    const cB = A.utworzCialo(idB, { poza: { p: [7 * H, 4 * H + 0.001, 3 * H], q: { x: 0, y: 0, z: 0, w: 1 } }, statyczny: false });
    for (let t = 0; t < 300; t++) b.b3World_Step(swiat, 1 / 60, 4);
    const spal = spi(cB), p0 = poz(cB);
    const plan = A.tnij(kula([0, 2 * H, 4 * H], 0.5), { strategia: 'miejscowe' });
    const w = sledz(swiat, cB, 120, p0);
    ok(w.maxD < 1e-3 && w.maxV < 1e-2, 'śpiąca belka na ciętej bryle, ugryzienie z boku daleko od belki: belka nie drga',
      'usunięte ' + plan.usunieteKomorki.length + ', belka spała przed ' + spal + ', obudziła się ' + w.obudzilo + ', max przesunięcie ' + e(w.maxD) + ' m, max |v| ' + e(w.maxV) + ' m/s, śpi na końcu ' + spi(cB));

    // wytnij całą bryłę pod belką: usuń kostki bryły pod belką i wokół, tak by pod belką była dziura na wylot w dół
    const przed = poz(cB);
    const kw = rd.kawalek(id);
    const ids = [];
    for (const c of rd.opisKawalka(id).komorki) if (c.i >= 6 && c.i <= 13) ids.push(c.id);
    const pl = A.tnij(ids, { strategia: 'miejscowe' });
    let obudzil = false;
    for (let t = 0; t < 120; t++) { b.b3World_Step(swiat, 1 / 60, 4); if (!spi(cB)) obudzil = true; }
    const po = poz(cB);
    ok(przed[1] - po[1] > 0.2 && obudzil, 'wycięcie bryły pod belką: belka budzi się i spada',
      'usunięte ' + pl.usunieteKomorki.length + ', nowe ' + pl.nowe.length + ', belka y ' + przed[1].toFixed(3) + ' -> ' + po[1].toFixed(3) + ', obudziła się ' + obudzil);
    b.b3DestroyWorld(swiat);
  }
}
console.log('\n' + (zle ? 'NIEZGODNE: ' + zle + ' z ' + (dobre + zle) : 'WSZYSTKO ZGODNE: ' + dobre + ' sprawdzeń'));
