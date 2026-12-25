// regiony.js — regiony 8³ kostek: miejscowa spójność, pudła i sumy całkowite. Czysty moduł, bez silnika, bez THREE.
//
// Kawałek dzieli kostki na regiony R×R×R (domyślnie 8). Każdy region trzyma:
// - swoje kostki (klucze),
// - składowe spójne WEWNĄTRZ regionu (kostki łączą się ścianą),
// - łącza przez ściany regionu do składowych sąsiednich regionów (pary numerów składowych),
// - pudła kolizji scalone tylko w obrębie regionu,
// - sumy całkowite wg materiału: liczba, Σi, Σj, Σk, Σi², Σj², Σk², Σij, Σik, Σjk.
// Spójność całego kawałka to spójność grafu (region, składowa) — węzłów jest dużo mniej niż kostek.
// Po cięciu przeliczane są tylko regiony, które straciły kostkę, i łącza na ich ścianach.

export const OFF = 512, ZAKRES = 1024;
export const K1 = 1, KJ = ZAKRES, KI = ZAKRES * ZAKRES;
export const SASIEDZI = [KI, -KI, KJ, -KJ, K1, -K1];
export const klucz = (i, j, k) => ((i + OFF) * ZAKRES + (j + OFF)) * ZAKRES + (k + OFF);
export const zKlucza = (key) => { const k = (key % ZAKRES) - OFF; const j = (Math.floor(key / ZAKRES) % ZAKRES) - OFF; const i = Math.floor(key / (ZAKRES * ZAKRES)) - OFF; return [i, j, k]; };

// klucz regionu: współrzędne regionu od -64 do 63 (kostki od -512 do 511 przy R=8)
const ROFF = 64, RZAK = 128;
export const kluczRegionu = (ri, rj, rk) => ((ri + ROFF) * RZAK + (rj + ROFF)) * RZAK + (rk + ROFF);
export function regionKostki(c, R) {
  const kk = c % ZAKRES, jj = Math.floor(c / ZAKRES) % ZAKRES, ii = Math.floor(c / (ZAKRES * ZAKRES));
  return ((Math.floor(ii / R) * RZAK) + Math.floor(jj / R)) * RZAK + Math.floor(kk / R);
}
export const R_DOMYSLNE = 8;

export function nowyRegion(rk) {
  return { rk, komorki: [], skl: new Map(), liczbaSkl: 0, rozmiarSkl: [], minSkl: [], kotwicaSkl: [], pudla: [], sumy: null, lacza: new Map() };
}

// Składowe spójne wewnątrz regionu. Zwraca liczbę odwiedzonych kostek (do statystyk).
export function przeliczSkladowe(reg, kw, R) {
  const zbior = new Set(reg.komorki);
  reg.skl = new Map();
  reg.rozmiarSkl = []; reg.minSkl = []; reg.kotwicaSkl = [];
  const lista = reg.komorki.slice().sort((a, b) => a - b);
  let nr = 0;
  const stos = [];
  for (const s of lista) {
    if (reg.skl.has(s)) continue;
    let rozm = 0, kot = false;
    stos.length = 0; stos.push(s); reg.skl.set(s, nr);
    while (stos.length) {
      const c = stos.pop(); rozm++;
      if (kw.kotwice.has(c)) kot = true;
      for (let d = 0; d < 6; d++) {
        const s2 = c + SASIEDZI[d];
        if (zbior.has(s2) && !reg.skl.has(s2)) { reg.skl.set(s2, nr); stos.push(s2); }
      }
    }
    reg.rozmiarSkl.push(rozm); reg.minSkl.push(s); reg.kotwicaSkl.push(kot);
    nr++;
  }
  reg.liczbaSkl = nr;
  return reg.komorki.length;
}

// Sumy całkowite regionu, liczone od zera z kostek (bez odejmowania — bez dryfu).
export function przeliczSumy(reg, kw, liczbaMat) {
  const S = [];
  for (let m = 0; m < liczbaMat; m++) S.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (const c of reg.komorki) {
    const m = kw.mat.get(c);
    const s = S[m] || (S[m] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const k = (c % ZAKRES) - OFF, j = (Math.floor(c / ZAKRES) % ZAKRES) - OFF, i = Math.floor(c / (ZAKRES * ZAKRES)) - OFF;
    s[0]++; s[1] += i; s[2] += j; s[3] += k; s[4] += i * i; s[5] += j * j; s[6] += k * k; s[7] += i * j; s[8] += i * k; s[9] += j * k;
  }
  reg.sumy = S;
}

// Łącza przez ściany między regionem A i sąsiadem B (B = A + krok wzdłuż osi). Zapisuje po obu stronach.
// krok: przesunięcie klucza kostki o jedną kostkę w stronę B; scianaA: funkcja? Zamiast tego sprawdzamy każdą kostkę A,
// czy sąsiad w stronę B leży w innym regionie.
export function przeliczLacza(regiony, rkA, rkB, krok, R, kw) {
  const A = regiony.get(rkA), B = regiony.get(rkB);
  if (!A || !B) { if (A) A.lacza.delete(rkB); if (B) B.lacza.delete(rkA); return; }
  const pary = new Set();
  for (const c of A.komorki) {
    const s = c + krok;
    if (regionKostki(s, R) === rkA) continue; // nie na ścianie
    if (!B.skl.has(s)) continue;
    pary.add(A.skl.get(c) * 65536 + B.skl.get(s));
  }
  const la = [], lb = [];
  for (const p of pary) { const a = Math.floor(p / 65536), bq = p % 65536; la.push([a, bq]); lb.push([bq, a]); }
  A.lacza.set(rkB, la); B.lacza.set(rkA, lb);
}

// Sąsiednie regiony: [klucz regionu, krok klucza kostki]
export function sasiednieRegiony(rk, R) {
  const k = rk % RZAK, j = Math.floor(rk / RZAK) % RZAK, i = Math.floor(rk / (RZAK * RZAK));
  return [
    [((i + 1) * RZAK + j) * RZAK + k, KI], [((i - 1) * RZAK + j) * RZAK + k, -KI],
    [(i * RZAK + j + 1) * RZAK + k, KJ], [(i * RZAK + j - 1) * RZAK + k, -KJ],
    [(i * RZAK + j) * RZAK + k + 1, K1], [(i * RZAK + j) * RZAK + k - 1, -K1],
  ];
}

// Graf składowych: zwraca listę części globalnych { wezly: [[rk, s]], rozmiar, min, kotwica }.
export function czesciGlobalne(regiony) {
  const idx = new Map(); // rk -> numer regionu
  const regs = Array.from(regiony.values());
  const start = []; let n = 0;
  regs.forEach((r, t) => { idx.set(r.rk, t); start.push(n); n += r.liczbaSkl; });
  const rodzic = new Int32Array(n); for (let t = 0; t < n; t++) rodzic[t] = t;
  const znajdz = (x) => { while (rodzic[x] !== x) { rodzic[x] = rodzic[rodzic[x]]; x = rodzic[x]; } return x; };
  regs.forEach((r, t) => {
    for (const [rkB, lista] of r.lacza) {
      const tb = idx.get(rkB); if (tb === undefined || rkB < r.rk) continue;
      for (const [a, bq] of lista) { const x = znajdz(start[t] + a), y = znajdz(start[tb] + bq); if (x !== y) rodzic[x] = y; }
    }
  });
  const grupy = new Map();
  regs.forEach((r, t) => {
    for (let s = 0; s < r.liczbaSkl; s++) {
      const g = znajdz(start[t] + s);
      let o = grupy.get(g);
      if (!o) { o = { wezly: [], rozmiar: 0, min: Infinity, kotwica: false }; grupy.set(g, o); }
      o.wezly.push([r.rk, s]); o.rozmiar += r.rozmiarSkl[s];
      if (r.minSkl[s] < o.min) o.min = r.minSkl[s];
      if (r.kotwicaSkl[s]) o.kotwica = true;
    }
  });
  // kolejność jak w pełnym przeglądzie: części wg najmniejszego klucza kostki
  return Array.from(grupy.values()).sort((a, b) => a.min - b.min);
}

// Kostki części globalnej.
export function komorkiCzesci(cz, regiony) {
  const out = [];
  for (const [rk, s] of cz.wezly) { const r = regiony.get(rk); for (const c of r.komorki) if (r.skl.get(c) === s) out.push(c); }
  return out;
}

// ---------- masa z sum całkowitych ----------
// Sumy: n, Σi, Σj, Σk, Σi², Σj², Σk², Σij, Σik, Σjk — wg materiału. Wynik jak policzMase, ale niezależny od kolejności sumowania.
export function masaZSum(S, gestoscMat, h) {
  const V = h * h * h;
  let n = 0, m = 0, sx = 0, sy = 0, sz = 0;
  const T = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let mi = 0; mi < S.length; mi++) {
    const s = S[mi]; if (!s[0]) continue;
    const mm = gestoscMat[mi] * V;
    n += s[0]; m += mm * s[0];
    sx += mm * (s[1] + 0.5 * s[0]) * h; sy += mm * (s[2] + 0.5 * s[0]) * h; sz += mm * (s[3] + 0.5 * s[0]) * h;
    for (let t = 0; t < 10; t++) T[t] += mm * s[t];
  }
  if (n === 0) return { n: 0, masa: 0, srodek: [0, 0, 0], bezwladnosc: [0, 0, 0, 0, 0, 0] };
  const cx = sx / m, cy = sy / m, cz = sz / m;
  // momenty drugiego rzędu względem początku układu lokalnego, przesunięte o pół kostki
  const h2 = h * h;
  const Exx = (T[4] + T[1] + 0.25 * T[0]) * h2, Eyy = (T[5] + T[2] + 0.25 * T[0]) * h2, Ezz = (T[6] + T[3] + 0.25 * T[0]) * h2;
  const Exy = (T[7] + 0.5 * (T[1] + T[2]) + 0.25 * T[0]) * h2, Exz = (T[8] + 0.5 * (T[1] + T[3]) + 0.25 * T[0]) * h2, Eyz = (T[9] + 0.5 * (T[2] + T[3]) + 0.25 * T[0]) * h2;
  const cxx = Exx - m * cx * cx, cyy = Eyy - m * cy * cy, czz = Ezz - m * cz * cz;
  const cxy = Exy - m * cx * cy, cxz = Exz - m * cx * cz, cyz = Eyz - m * cy * cz;
  const wl = m * h2 / 6;
  return { n, masa: m, srodek: [cx, cy, cz], bezwladnosc: [wl + cyy + czz, wl + cxx + czz, wl + cxx + cyy, -cxy, -cxz, -cyz] };
}

export function sumaRegionow(regiony, liczbaMat) {
  const S = [];
  for (let m = 0; m < liczbaMat; m++) S.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (const r of regiony.values()) for (let mi = 0; mi < r.sumy.length; mi++) { const s = r.sumy[mi]; if (!s[0]) continue; const t = S[mi] || (S[mi] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); for (let q = 0; q < 10; q++) t[q] += s[q]; }
  return S;
}

// Sumy całkowite wprost z listy kluczy (dla trybu odniesienia, żeby masa była liczona tak samo).
export function sumyZKomorek(komorki, mat, liczbaMat) {
  const S = [];
  for (let m = 0; m < liczbaMat; m++) S.push([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  for (const c of komorki) {
    const m = mat.get(c);
    const s = S[m] || (S[m] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const k = (c % ZAKRES) - OFF, j = (Math.floor(c / ZAKRES) % ZAKRES) - OFF, i = Math.floor(c / (ZAKRES * ZAKRES)) - OFF;
    s[0]++; s[1] += i; s[2] += j; s[3] += k; s[4] += i * i; s[5] += j * j; s[6] += k * k; s[7] += i * j; s[8] += i * k; s[9] += j * k;
  }
  return S;
}
