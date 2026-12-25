// fuzz-regiony.mjs — szybki tryb regionów kontra tryb odniesienia (pełny przegląd kawałka) na wielu losowych cięciach.
// node fuzz-regiony.mjs [ileZiaren]
import { utworzMaterie, kula, klucz } from './materia.js';
import { utworzMaterie as utworzOdn0 } from './materia.js'; const utworzOdn = (o) => utworzOdn0({ ...o, tryb: 'odniesienie' });

const H = 0.25;
const MAT = [{ nazwa: 'pustka', gestosc: 0 }, { nazwa: 'kamien', gestosc: 2600 }, { nazwa: 'drewno', gestosc: 550 }, { nazwa: 'ziemia', gestosc: 1500 }];
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- kształty ----------
const KSZTALTY = {
  pelna: (rnd) => { const l = []; for (let i = 0; i < 20; i++) for (let j = 0; j < 14; j++) for (let k = 0; k < 18; k++) l.push({ i, j, k, mat: 1 + Math.floor(rnd() * 3), kotwica: j === 0 }); return { l, stat: rnd() < 0.5 }; },
  skorupa: () => { const l = []; for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) for (let k = 0; k < 18; k++) if (i === 0 || j === 0 || k === 0 || i === 17 || j === 11 || k === 17) l.push({ i, j, k, mat: 1, kotwica: j === 0 }); return { l, stat: true }; },
  grzebien: () => { const l = []; for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) l.push({ i, j: 0, k, mat: 2 }); for (let i = 0; i < 24; i += 2) for (let j = 1; j < 12; j++) for (let k = 0; k < 3; k++) l.push({ i, j, k, mat: 2 }); return { l, stat: false }; },
  spirala: () => { // schody spiralne: cienka nić, która długo łączy odległe regiony
    const l = []; let i = 12, k = 12, kier = 0; const dk = [[1, 0], [0, 1], [-1, 0], [0, -1]]; let dl = 1;
    const zaj = new Set();
    const dod = (i, j, k) => { const c = i + ',' + j + ',' + k; if (!zaj.has(c)) { zaj.add(c); l.push({ i, j, k, mat: 1 }); } };
    for (let j = 0; j < 10; j++) for (let r = 0; r < 2; r++) { for (let s = 0; s < dl; s++) { i += dk[kier][0]; k += dk[kier][1]; dod(i, j, k); } kier = (kier + 1) % 4; if (r === 1) dl++; }
    return { l, stat: false };
  },
  szachownica: (rnd) => { // prawie szachownica: kostki połączone rzadkimi mostkami
    const l = []; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) for (let k = 0; k < 16; k++) if ((i + j + k) % 2 === 0 || rnd() < 0.25) l.push({ i, j, k, mat: 1 });
    return { l, stat: false };
  },
  losowa: (rnd) => { const l = []; for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) for (let k = 0; k < 16; k++) if (rnd() < 0.6) l.push({ i, j, k, mat: 1 + Math.floor(rnd() * 2), kotwica: j === 0 && rnd() < 0.5 }); return { l, stat: rnd() < 0.5 }; },
  ujemne: (rnd) => { const l = []; for (let i = -12; i < 12; i++) for (let j = -6; j < 6; j++) for (let k = -10; k < 10; k++) if (rnd() < 0.85) l.push({ i, j, k, mat: 1, kotwica: j === -6 }); return { l, stat: true }; },
};

function odciskKomorek(o) { return o.komorki.map((c) => c.id + ':' + c.i + ',' + c.j + ',' + c.k + ',' + c.mat + ',' + (c.kotwica ? 1 : 0)).sort().join(';'); }
function masaStr(m) { return [m.n, m.masa, ...m.srodek, ...m.bezwladnosc].map((x) => x.toPrecision(15)).join(','); }
function pokrycie(o) {
  const licz = new Map();
  for (const p of o.pudla) for (let i = p.i0; i <= p.i1; i++) for (let j = p.j0; j <= p.j1; j++) for (let k = p.k0; k <= p.k1; k++) { const c = klucz(i, j, k); licz.set(c, (licz.get(c) || 0) + 1); }
  if (licz.size !== o.liczba) return 'pudła pokrywają ' + licz.size + ' z ' + o.liczba;
  for (const v of licz.values()) if (v !== 1) return 'kostka pokryta ' + v + ' razy';
  const kk = new Set(o.komorki.map((c) => klucz(c.i, c.j, c.k)));
  for (const c of licz.keys()) if (!kk.has(c)) return 'pudło wystaje poza kostki';
  return null;
}

const ZIARNA = Number(process.argv[2] || 4);
let przebiegi = 0, ciecia = 0, podzialy = 0, bledy = [];
const pudlaRozne = { rowne: 0, rozne: 0 };
for (const [nazwa, gen] of Object.entries(KSZTALTY)) {
  for (let z = 0; z < ZIARNA; z++) {
    for (const strategia of ['pelne', 'miejscowe']) {
      const rnd = mulberry32(1000 + z * 17 + nazwa.length);
      const { l, stat } = gen(rnd);
      const A = utworzOdn({ materialy: MAT });
      const B = utworzMaterie({ materialy: MAT, tryb: 'regiony' });
      A.dodajKawalek(l, { statyczny: stat }); B.dodajKawalek(l, { statyczny: stat });
      przebiegi++;
      for (let t = 0; t < 60; t++) {
        const ids = A.listaKawalkow(); if (!ids.length) break;
        const kid = ids[Math.floor(rnd() * ids.length)];
        if (!B.listaKawalkow().includes(kid)) { bledy.push(nazwa + ' z' + z + ' brak kawałka ' + kid); break; }
        const o = A.opisKawalka(kid);
        const kk = o.komorki[Math.floor(rnd() * o.komorki.length)];
        const poza = { p: [rnd() * 3, rnd() * 3, rnd() * 3], q: (() => { const a = rnd() * 6; const v = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]; const n = Math.hypot(...v) || 1; return { x: v[0] / n * Math.sin(a / 2), y: v[1] / n * Math.sin(a / 2), z: v[2] / n * Math.sin(a / 2), w: Math.cos(a / 2) }; })() };
        const stan = () => ({ poza, v: [1, 2, 3], w: [0.3, -0.2, 0.5] });
        let cel;
        const los = rnd();
        if (los < 0.2) { // lista id
          const n = 1 + Math.floor(rnd() * 5); cel = [];
          for (let q = 0; q < n; q++) cel.push(o.komorki[Math.floor(rnd() * o.komorki.length)].id);
        } else {
          const sr = [poza.p[0], poza.p[1], poza.p[2]];
          const lok = [(kk.i + 0.5) * H, (kk.j + 0.5) * H, (kk.k + 0.5) * H];
          // punkt świata = poza(lok)
          const { obroc } = await import('./materia.js');
          const r = obroc(poza.q, lok);
          cel = kula([r[0] + sr[0], r[1] + sr[1], r[2] + sr[2]], 0.2 + rnd() * (los < 0.85 ? 0.5 : 1.2));
        }
        const pa = A.tnij(cel, { stan, strategia });
        const pb = B.tnij(cel, { stan, strategia });
        ciecia++;
        podzialy += pa.nowe.length;
        const gdzie = nazwa + ' z' + z + ' ' + strategia + ' t' + t;
        const cmp = (x, y, co) => { if (JSON.stringify(x) !== JSON.stringify(y)) bledy.push(gdzie + ' ' + co + ': ' + JSON.stringify(x).slice(0, 120) + ' vs ' + JSON.stringify(y).slice(0, 120)); };
        cmp(pa.usunieteKomorki.slice().sort((a, b) => a - b), pb.usunieteKomorki.slice().sort((a, b) => a - b), 'usunieteKomorki'); // kolejnosc listy usunietych moze sie roznic, zbior nie
        cmp(pa.zniknely, pb.zniknely, 'zniknely');
        cmp(pa.nowe.map((n) => [n.kawalek, n.z, n.poza, n.ruch, masaStr(n.masa)]), pb.nowe.map((n) => [n.kawalek, n.z, n.poza, n.ruch, masaStr(n.masa)]), 'nowe');
        cmp(pa.zmienione.map((n) => [n.kawalek, n.statyczny, masaStr(n.masa), n.ruch, n.oderwane]), pb.zmienione.map((n) => [n.kawalek, n.statyczny, masaStr(n.masa), n.ruch, n.oderwane]), 'zmienione');
        cmp(A.listaKawalkow(), B.listaKawalkow(), 'listaKawalkow');
        for (const k of A.listaKawalkow()) {
          if (!B.listaKawalkow().includes(k)) continue;
          const oa = A.opisKawalka(k), ob = B.opisKawalka(k);
          if (oa.statyczny !== ob.statyczny) bledy.push(gdzie + ' rodzaj kawałka ' + k);
          if (odciskKomorek(oa) !== odciskKomorek(ob)) bledy.push(gdzie + ' kostki/kotwice kawałka ' + k);
          if (masaStr(oa.masa) !== masaStr(ob.masa)) bledy.push(gdzie + ' masa kawałka ' + k + ' ' + masaStr(oa.masa) + ' vs ' + masaStr(ob.masa));
          const bl = pokrycie(ob); if (bl) bledy.push(gdzie + ' pokrycie regiony, kawałek ' + k + ': ' + bl);
          const bla = pokrycie(oa); if (bla) bledy.push(gdzie + ' pokrycie odniesienie, kawałek ' + k + ': ' + bla);
          if (oa.pudla.length === ob.pudla.length) pudlaRozne.rowne++; else pudlaRozne.rozne++;
        }
        if (bledy.length > 5) break;
      }
      if (bledy.length > 5) break;
    }
    if (bledy.length > 5) break;
  }
  console.log(nazwa.padEnd(12), 'przebiegów dotąd', przebiegi, 'cięć', ciecia, 'oderwanych części', podzialy, 'błędów', bledy.length);
}
for (const b of bledy) console.log('BŁĄD', b);
console.log('pudła: tyle samo pudeł', pudlaRozne.rowne, ', inna liczba (dozwolone)', pudlaRozne.rozne);
console.log(bledy.length ? 'NIEZGODNE' : 'ZGODNE: ' + przebiegi + ' przebiegów, ' + ciecia + ' cięć, ' + podzialy + ' oderwanych części');
