// Lico (28 XII 2026, Opus czatu): `import * as L from 'jaskinia/lico'`. Jak kafel odpowiada na to, co się w świecie dzieje: wodę, ogień, przełam, mech, trawę, kwiaty.
//
// Świat liczy, ILE czego jest w danym miejscu. JAK to wygląda, mówi kafel narysowany w „Teksturach” i jego żywe warstwy. Między nimi jest jedna tablica:
// przy każdym pikselu próg (od jakiej ilości się zmienia) i barwa, na którą się zmienia. Reguła idzie przez cały suwak „ile” raz, przy wypalaniu, i nie wie, że jest jakiś świat;
// świat ma jedno porównanie na piksel i nie wie, jaka to była reguła. Nowa reguła z suwakiem „ile” działa w świecie od razu.
//   const o = L.odpowiedz({ w, h, d, wy }, 'zwegl', { u: { pekniecia: 80 } })   → { a: RGBA (barwa i próg 1..255), b: RGBA (druga barwa i jej próg), ton: 0 | 1 }
//   L.wSwiecie(d, w, h, odpowiedzi, { zwegl: 0.4, wilgoc: 1 })                   → RGBA kafla przy tych ilościach; to samo, co robi obraz świata
import * as Z from './zywe-warstwy.mjs'; import { kafel, rozmiar, piksele, mapa } from './tekstury.mjs'; import { maWarstwy } from './warsztat-tekstur.mjs';

// Wielkości świata w kolejności kładzenia od spodu. `r`: reguła, która odpowiada, gdy kafel nie ma własnej; `ton`: zmienia odcień tego, co jest, zamiast kłaść barwę.
export const WIELKOSCI = {
  swieze: { nazwa: 'Złamane', zmien: 'Zmień złamane', twoj: 'Twoje złamane', r: 'przelam', ton: 1 },
  zwegl: { nazwa: 'Ogień', zmien: 'Zmień spalone', twoj: 'Twoje spalone', r: 'osmalone' },
  mech: { nazwa: 'Mech', zmien: 'Zmień mech', twoj: 'Twój mech', r: 'mech' },
  zielen: { nazwa: 'Trawa', zmien: 'Zmień trawę', twoj: 'Twoja trawa', r: 'trawa' },
  kwiat: { nazwa: 'Kwiaty', zmien: 'Zmień kwiaty', twoj: 'Twoje kwiaty', r: 'kwiaty' },
  wilgoc: { nazwa: 'Woda', zmien: 'Zmień mokre', twoj: 'Twoje mokre', r: 'mokre', ton: 1 },
};
const KROK = 4, suwak = (r) => ('ile' in Z.REGULY[r].suwaki ? 'ile' : r === 'bloto' ? 'wys' : null);
export const osReguly = suwak; // który suwak reguły mówi „ile”
export const moze = (r) => !!suwak(r); // które żywe warstwy umieją odpowiadać światu

// Czym kafel odpowiada na wielkość: własną warstwą (tą, którą ręka przypięła do świata, albo tą samą regułą z jego ustawieniami), a jak jej nie ma, regułą domu.
export function przepis(k, wielkosc) { const w = WIELKOSCI[wielkosc], zywe = maWarstwy(k) ? k.warstwy.filter((l) => Z.czyZywa(l) && moze(l.zywa.r)) : [], l = zywe.find((x) => x.zywa.swiat === wielkosc) || zywe.find((x) => !x.zywa.swiat && x.zywa.r === w.r); return l ? { ...l.zywa, wlasna: l.id } : { r: w.r, u: {}, los: 1 }; }

const pam = new WeakMap(), pola = (o) => { if (o.q) return o.q; let q = pam.get(o.d); if (!q) pam.set(o.d, (q = Z.polaObrazu(o.w, o.h, o.d, o.wy))); return q; };
// kafel w jednej chwili, prosto z reguł: dla okna, w którym ręka ciągnie suwak. Krok ten sam co w tablicy, więc widać to, co zobaczy świat (tablica gubi tylko odcienie pośrednie)
export function chwila(o, przepisy, ile) { let d = Uint8ClampedArray.from(o.d); const q = pola(o); for (const n of Object.keys(WIELKOSCI)) { const v = Math.round(Math.min(1, Math.max(0, ile[n] || 0)) * 100 / KROK) * KROK; if (!v) continue; const z = { r: WIELKOSCI[n].r, los: 1, ...(przepisy[n] || {}) }; d = Z.polozNaObrazie(d, q, { ...z, u: { ...z.u, [suwak(z.r)]: v } }); } return d; }
export function odpowiedz(o, wielkosc, z) { const g = odpowiedzKrokami(o, wielkosc, z); for (;;) { const k = g.next(); if (k.done) return k.value; } }
// To samo po kawałku, po jednym położeniu suwaka (parę milisekund): okno z żywym światem wypala odpowiedzi między klatkami i nie przycina.
export function* odpowiedzKrokami(o, wielkosc, z = {}) { // o: { w, h, d: RGBA, wy?: relief 0..15, q?: gotowy kształt }
  const W = WIELKOSCI[wielkosc], { w, h, d } = o, q = pola(o), prz = { r: W.r, los: 1, ...z }, os = suwak(prz.r), n = w * h, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4); if (!os) throw new Error('reguła „' + prz.r + '” nie ma suwaka „ile”');
  const ton = Z.REGULY[prz.r].barwy ? 0 : 1;
  const kl = []; for (let ile = 0; ile <= 100; ile += KROK) { kl.push(ile ? Z.polozNaObrazie(d, q, { ...prz, u: { ...prz.u, [os]: ile } }) : d); yield ile; }
  const bar = (f, i) => f[i] * 65536 + f[i + 1] * 256 + f[i + 2], prog = (nr) => Math.max(1, Math.min(255, Math.round((nr - 0.5) * KROK * 2.55)));
  const wpisz = (t, i, f, nr) => { for (let k = 0; k < 3; k++) t[i + k] = ton ? Math.min(255, Math.round((f[i + k] + 1) / (d[i + k] + 1) * 128)) : f[i + k]; t[i + 3] = prog(nr); };
  for (let j = 0; j < n; j++) { const i = j * 4; if (d[i + 3] < 13) continue; const c0 = bar(d, i), ost = kl.length - 1, cK = bar(kl[ost], i); let p = 1; while (p <= ost && bar(kl[p], i) === c0) p++; if (p > ost) continue; let k = ost; while (k > p && bar(kl[k - 1], i) === cK) k--;
    if (cK === c0) { let naj = p; wpisz(a, i, kl[naj], p); continue; } // zmienia się i wraca: świat ma jedną drogę, zostaje pierwsza zmiana
    if (k <= p) { wpisz(a, i, kl[ost], p); continue; }
    const ile = new Map(); let c1 = bar(kl[p], i), w1 = 0, f1 = kl[p]; for (let s = p; s < k; s++) { const c = bar(kl[s], i); if (c === c0) continue; const m = (ile.get(c) || 0) + 1; ile.set(c, m); if (m > w1) { w1 = m; c1 = c; f1 = kl[s]; } } wpisz(a, i, f1, p); if (c1 !== cK) wpisz(b, i, kl[ost], k); }
  return { a, b, ton };
}
// Obraz kafla przy danych ilościach (0..1). Ten sam rachunek robi obraz świata: próg piksela i jego barwa.
export function wSwiecie(d, w, h, odp, ile) {
  const o = Uint8ClampedArray.from(d); for (const n of Object.keys(WIELKOSCI)) { const r = odp[n], v = Math.round(Math.min(1, Math.max(0, ile[n] || 0)) * 255); if (!r || !v) continue; for (let i = 0; i < w * h * 4; i += 4) { const t = r.b[i + 3] && v >= r.b[i + 3] ? r.b : r.a[i + 3] && v >= r.a[i + 3] ? r.a : null; if (!t) continue; for (let k = 0; k < 3; k++) o[i + k] = r.ton ? o[i + k] * t[i + k] / 128 : t[i + k]; } } return o;
}
// kafel ze stanu „Tekstur” powielony tak, żeby odpowiedzi nie powtarzały się co metr
export function obrazKafla(st, id, bok = 64) { const k = kafel(st, id), [w, h] = rozmiar(st, k), d0 = piksele(st, k), w0 = mapa(st, k, 'wys'), a = Math.max(1, Math.round(bok / w)), b = Math.max(1, Math.round(bok / h)), W = w * a, H = h * b, d = new Uint8Array(W * H * 4), wy = w0 && new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y % h) * w + (x % w), j = y * W + x; d.set(d0.subarray(i * 4, i * 4 + 4), j * 4); if (wy) wy[j] = w0[i]; } return { w: W, h: H, d, wy }; }
