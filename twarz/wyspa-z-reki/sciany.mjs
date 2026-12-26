// Z wysokości na ściany kostek (26 XII 2026, Opus czatu). Autor prowadzi duży kształt, a drobny robią reguły z tego pliku: plaża przy wodzie, trawa na płaskim,
// skała na stromym, półki w urwisku, kępy na łące. Wielkość kostki jest tu zwykłym argumentem (k: kostek na metr), więc ta sama ziemia stoi z 25, 12,5 albo 6,25 cm.
import { BOK, OCZEK, MORZE, FARBY, szum, N as WEZLOW } from './ruchy.mjs'; import { W } from './malarz.mjs';
export const KAW = 8, ILE = BOK / KAW, SCIANA = 16; // kawałek ma 8 na 8 metrów; jedna ściana zajmuje 16 bajtów
const n1 = szum(5), n2 = szum(19), n3 = szum(31), n4 = szum(43), n5 = szum(59), scis = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const DARN = 1, PIASEK = 2, ZIEMIA = 3, SKALA = 4, MUR = 5, DESKI = 6; if (FARBY[DARN] !== 'darn' || FARBY[SKALA] !== 'skala') throw new Error('farby się rozjechały');

// Światło nieba: jaką część nieba widać z każdego metra ziemi. Osiem kierunków, w każdym najwyższy widnokrąg do 16 metrów.
const KIER = [[1, 0], [0.7071, 0.7071], [0, 1], [-0.7071, 0.7071], [-1, 0], [-0.7071, -0.7071], [0, -1], [0.7071, -0.7071]], DALE = [1, 2, 3.5, 6, 10, 16];
export class Niebo {
  constructor(z) { this.z = z; this.M = BOK + 1; this.S = new Float32Array(this.M * this.M); this.licz([0, 0, WEZLOW - 1, WEZLOW - 1]); }
  licz(D) { const { z, M, S } = this, a = Math.max(0, Math.floor(D[0] / OCZEK) - 17), b = Math.max(0, Math.floor(D[1] / OCZEK) - 17), c = Math.min(M - 1, Math.ceil(D[2] / OCZEK) + 17), d = Math.min(M - 1, Math.ceil(D[3] / OCZEK) + 17); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) { const h = z.wys(i, j) + 0.1; let s = 0; for (const [p, q] of KIER) { let m = 0; for (const o of DALE) { const t = (z.wys(i + p * o, j + q * o) - h) / o; if (t > m) m = t; } s += m / Math.sqrt(1 + m * m); } S[j * M + i] = 1 - s / 8; } return [a, b, c, d]; }
  w(x, z) { const { M, S } = this, a = Math.max(0, Math.min(M - 1.001, x)), b = Math.max(0, Math.min(M - 1.001, z)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, c = j * M + i; return (S[c] * (1 - u) + S[c + 1] * u) * (1 - v) + (S[c + M] * (1 - u) + S[c + M + 1] * u) * v; }
}

// Co decydują reguły o jednym miejscu: z czego jest ziemia i jaki drobny kształt dostaje. Nachylenie w metrach na metr.
export function regula(h, nach, farba, x, z) {
  if (farba) return farba; if (nach > 0.92 + 0.35 * (n1(x * 0.5, z * 0.5) - 0.5)) return SKALA; const p = MORZE + 0.75 + 1.3 * (n2(x * 0.11, z * 0.11) - 0.42);
  if (h < p && nach < 0.7) return h < MORZE - 1.4 && n1(x * 0.16, z * 0.16) > 0.66 ? SKALA : PIASEK; if (h < MORZE) return SKALA; if (h > 40 + 9 * n3(x * 0.08, z * 0.08)) return SKALA; return DARN;
}
const drobny = (h, nach, kto, x, z) => { if (kto === MUR || kto === DESKI) return h; if (kto === PIASEK) return h + 0.05 * (n1(x * 0.35, z * 0.9) - 0.5); if (kto !== SKALA) return h + 0.12 * (n2(x * 0.3, z * 0.3) - 0.5) + 0.05 * (n3(x * 1.1, z * 1.1) - 0.5);
  const s = scis(0.55, 1.5, nach); let g = h + (0.25 + 1.05 * s) * (n4(x * 0.62, z * 0.62) - 0.5) + (0.12 + 0.5 * s) * (n5(x * 1.9, z * 1.9) - 0.5); // półki: twardsza warstwa wystaje, miększa ucieka
  const q = g / 1.9, f = Math.floor(q), r = q - f, t = r < 0.68 ? r * 0.42 : 0.2856 + (r - 0.68) * 2.2325; return g + (f + t - q) * 1.9 * 0.75 * s; };

// Bufor rośnie, gdy trzeba, i zostaje na następny kawałek
let bA = new ArrayBuffer(SCIANA * 32768), i16 = new Int16Array(bA), u8 = new Uint8Array(bA), ile = 0;
const wieksz = () => { const n = new ArrayBuffer(bA.byteLength * 2); new Uint8Array(n).set(u8); bA = n; i16 = new Int16Array(n); u8 = new Uint8Array(n); };
const AO = [84, 132, 190, 255], U = [[0, -1], [0, 1], [1, 0], [1, 0], [1, 0], [-1, 0]]; // kierunek „w prawo” na każdej ścianie (x, z)

export function kawalek(ziemia, niebo, cx, cz, k, { trawa = 1 } = {}) {
  const n = KAW * k, b = n + 4, x0 = cx * KAW, z0 = cz * KAW, surowe = new Int16Array(b * b), gora = new Int16Array(b * b), kto = new Uint8Array(b * b), prz = new Float32Array(b * b), g = 4, wm = KAW * g + 4, na = new Float32Array(wm * wm), rk = new Uint8Array(wm * wm);
  // nachylenie i reguła co 25 cm, niezależnie od kostki: plaża nie przesuwa się, gdy ktoś zmieni jej wielkość
  for (let j = 0; j < wm; j++) for (let i = 0; i < wm; i++) { const x = x0 + (i - 1.5) / g, z = z0 + (j - 1.5) / g, a = ziemia.wys(x + 0.5, z) - ziemia.wys(x - 0.5, z), c = ziemia.wys(x, z + 0.5) - ziemia.wys(x, z - 0.5), s = Math.sqrt(a * a + c * c); na[j * wm + i] = s; rk[j * wm + i] = regula(ziemia.wys(x, z), s, ziemia.farba(x, z), x, z); }
  for (let j = 0; j < b; j++) for (let i = 0; i < b; i++) { const x = x0 + (i - 1.5) / k, z = z0 + (j - 1.5) / k, a = Math.max(0, Math.min(wm - 1.001, (x - x0) * g + 1.5)), c = Math.max(0, Math.min(wm - 1.001, (z - z0) * g + 1.5)), p = Math.floor(a), q = Math.floor(c), u = a - p, v = c - q, o = q * wm + p, s = (na[o] * (1 - u) + na[o + 1] * u) * (1 - v) + (na[o + wm] * (1 - u) + na[o + wm + 1] * u) * v, t = rk[Math.min(wm - 1, Math.round(c)) * wm + Math.min(wm - 1, Math.round(a))], w = j * b + i; kto[w] = t; surowe[w] = Math.max(1, Math.round(drobny(ziemia.wys(x, z), s, t, x, z) * k)); prz[w] = 0.35 * (n1(x * 0.3, z * 0.3) - 0.5); }
  // pojedyncza kostka wystająca z równego stopnia to wada zaokrąglenia, a nie kształt: bierze wysokość sąsiadów
  const A = new Int16Array(b * b); A.set(surowe); for (let j = 0; j < b; j++) for (let i = 1; i < b - 1; i++) { const w = j * b + i, l = surowe[w - 1], p = surowe[w + 1], s = surowe[w]; if (l === p && (s === l + 1 || s === l - 1)) A[w] = l; } gora.set(A); for (let j = 1; j < b - 1; j++) for (let i = 0; i < b; i++) { const w = j * b + i, l = A[w - b], p = A[w + b], s = A[w]; if (l === p && (s === l + 1 || s === l - 1)) gora[w] = l; }
  ile = 0; let ymin = 1e9, ymax = 0; const wm1 = 1 / k, pol = 0.5 / k;
  // warstwa w kolumnie: ile metrów pod wierzchem i jak wysoko; bok darni ma frędzle, więc niesie, która to kostka od góry
  const warstwa = (t, pod, y, o, r) => { const gl = pod * wm1 + pol; if (t === MUR) return r === 2 ? W.murGora : W.mur; if (t === DESKI) return gl < 0.4 ? W.deski : W.belka; if (t === DARN) { if (gl < 0.25) return r === 2 ? W.darnGora : W.darnBok; if (gl < 0.8) return W.ziemia; } else if (t === PIASEK) { if (gl < 0.9) return W.piasek; } else if (t === ZIEMIA && gl < 1.4) return W.ziemia; const f = (y + 0.5) * wm1 + o, m = f - Math.floor(f / 1.9) * 1.9; return f < 2.4 ? W.granit : m < 0.42 ? W.lupek : m < 1.1 ? W.piaskowiec : W.granit; };
  const pisz = (x, y, z, r, w, zi, a0, a1, a2, a3, s0, s1, s2, s3) => { if ((ile + 1) * SCIANA > bA.byteLength) wieksz(); const p = ile * 8, q = ile * 16 + 8; i16[p] = x; i16[p + 1] = y; i16[p + 2] = z; i16[p + 3] = r | (w << 4) | (zi << 10); u8[q] = s0 * 255; u8[q + 1] = s1 * 255; u8[q + 2] = s2 * 255; u8[q + 3] = s3 * 255; u8[q + 4] = a0; u8[q + 5] = a1; u8[q + 6] = a2; u8[q + 7] = a3; ile++; };
  // niebo na rogach siatki co metr wystarcza, bo i tak zmienia się łagodnie
  const nm = KAW + 1, nb = new Float32Array(nm * nm); for (let j = 0; j < nm; j++) for (let i = 0; i < nm; i++) nb[j * nm + i] = niebo.w(x0 + i, z0 + j); const nieb = (i, j) => { const a = Math.max(0, Math.min(KAW - 0.001, i * wm1)), c = Math.max(0, Math.min(KAW - 0.001, j * wm1)), p = Math.floor(a), q = Math.floor(c), u = a - p, v = c - q, o = q * nm + p; return (nb[o] * (1 - u) + nb[o + 1] * u) * (1 - v) + (nb[o + nm] * (1 - u) + nb[o + nm + 1] * u) * v; };
  const ao = (a, c, d) => (a && c ? AO[0] : AO[3 - (a + c + d)]), bx = x0 * k, bz = z0 * k;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const w = (j + 2) * b + i + 2, h = gora[w], t = kto[w], y = h - 1, X = bx + i, Zz = bz + j, L = gora[w - 1] > h ? 1 : 0, P = gora[w + 1] > h ? 1 : 0, G = gora[w - b] > h ? 1 : 0, D = gora[w + b] > h ? 1 : 0;
    { const s = nieb(i, j + 1), s1 = nieb(i + 1, j + 1), s2 = nieb(i, j), s3 = nieb(i + 1, j); pisz(X, y, Zz, 2, warstwa(t, 0, y, prz[w], 2), 0, ao(L, D, gora[w + b - 1] > h ? 1 : 0), ao(P, D, gora[w + b + 1] > h ? 1 : 0), ao(L, G, gora[w - b - 1] > h ? 1 : 0), ao(P, G, gora[w - b + 1] > h ? 1 : 0), s, s1, s2, s3); } if (h > ymax) ymax = h; if (h < ymin) ymin = h;
    // na brzegu kawałka jedna ściana stoi zawsze, bo obok może być kawałek z grubszej kostki
    for (let r = 0; r < 6; r++) { if (r === 2 || r === 3) continue; const dx = r === 0 ? 1 : r === 1 ? -1 : 0, dz = r === 4 ? 1 : r === 5 ? -1 : 0, o = w + dx + dz * b, brzeg = i + dx < 0 || i + dx >= n || j + dz < 0 || j + dz >= n, d = brzeg ? Math.max(0, Math.min(gora[o], h - 1)) : gora[o]; if (d >= h) continue; if (d < ymin) ymin = d; const [ux, uz] = U[r], wl = gora[o - ux - uz * b], wp = gora[o + ux + uz * b], sN = nieb(i + 0.5 + dx, j + 0.5 + dz), bok = h - d > 2 ? 0.64 : 0.8;
      for (let q = d; q < h; q++) { const dol = q === d ? 1 : 0, l0 = wl > q ? 1 : 0, p0 = wp > q ? 1 : 0, ld = wl > q - 1 ? 1 : 0, pd = wp > q - 1 ? 1 : 0, lg = wl > q + 1 ? 1 : 0, pg = wp > q + 1 ? 1 : 0, u = Math.min(1, (q - d) * wm1 * 0.2), u2 = Math.min(1, (q + 1 - d) * wm1 * 0.2), a = (sN + (1 - sN) * u * 0.8) * bok, c = (sN + (1 - sN) * u2 * 0.8) * bok, pod = y - q, wa = warstwa(t, pod, q, prz[w], r); pisz(X, q, Zz, r, wa, wa === W.darnBok ? Math.min(31, pod) : 0, ao(l0, dol, ld), ao(p0, dol, pd), ao(l0, 0, lg), ao(p0, 0, pg), a, a, c, c); } }
  }
  // kępy trawy: osobno od kostek, w szesnastkach metra, te same przy każdej ich wielkości; rosną łatami
  if (trawa) for (let j = 0; j < KAW * 4; j++) for (let i = 0; i < KAW * 4; i++) { const x = x0 + (i + 0.5) / 4, z = z0 + (j + 0.5) / 4, ci = Math.floor((i + 0.5) / 4 * k), cj = Math.floor((j + 0.5) / 4 * k), w = (cj + 2) * b + ci + 2; if (kto[w] !== DARN) continue; let L = ((x * 4) | 0) * 374761393 ^ ((z * 4) | 0) * 668265263; L = Math.imul(L ^ (L >>> 13), 1274126177); L = (L ^ (L >>> 16)) >>> 0; if ((L & 1023) / 1023 > trawa * (0.06 + 0.62 * scis(0.42, 0.8, n2(x * 0.23, z * 0.23)))) continue; const s = nieb((i + 0.5) / 4 * k, (j + 0.5) / 4 * k), y = gora[w] * 16 / k, zi = 32 | ((L >>> 10) & 31); for (const r of [6, 7]) pisz(Math.round((x - 0.125) * 16), y, Math.round((z - 0.125) * 16), r, W.trawa, zi, 200, 200, 255, 255, s, s, s, s); }
  return { n: ile, dane: new Uint8Array(bA.slice(0, ile * SCIANA)), ymin: ymin / k, ymax: ymax / k + 1 };
}
