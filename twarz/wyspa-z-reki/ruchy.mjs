// Ruchy ręki, z których składa się ziemia (26 XII 2026, Opus czatu). Autor zapisuje to, co zrobił, a nie wynik: pagórek sprzed godziny dalej jest pagórkiem,
// więc da się go złapać, przesunąć, zmienić albo wyjąć ze środka, a wszystko, co przyszło później, składa się na nowo. (Papier: „Plik mapy nowego FrameMattera”, decyzje 1, 3 i 6.)
//
// Nic tu nie wie o ekranie, kostkach ani domu. Jednostką w zapisie jest piksel, 1/32 metra. Wielkość kostki nie występuje: tę samą listę układa się z dowolnej.
// Sama arytmetyka: + − × ÷ i pierwiastek dają w każdej przeglądarce ten sam bit, a sinus czy potęga już nie. Dlatego w dwóch oknach stoi co do kostki ten sam świat.
export const FORMAT = 'wyspa-z-reki/1', PX = 32, BOK = 128, MORZE = 8, OCZEK = 4; // świat ma 128 na 128 metrów, morze stoi na ósmym metrze, wysokość znamy co 25 cm
export const N = BOK * OCZEK + 1, SZCZYT = 60; // węzłów na bok; wyżej niż 60 m ziemia nie rośnie
const NAJ_LATEK = 160e6; // tyle bajtów łatek trzyma się w pamięci; powyżej powstają od nowa, gdy są potrzebne
export const WZORY = { gora: 1, rowno: 1, gladko: 1, dziko: 1, farba: 1 }; // wersja wzoru, którą dziś robi się nowe ruchy. Stary ruch trzyma swoją.
// Kafel z okna „Tekstury” jako farba: ruch pamięta jego id, a numer (od 16) jest tylko sprawą tego okna, bo ziemia trzyma w węźle jeden bajt
const KAFLE_NR = new Map(); export const OD_KAFLA = 16, NAJ_KAFLI = 40; export const nrKafla = (id) => { if (typeof id !== 'string' || !id) return 0; let n = KAFLE_NR.get(id); if (n === undefined) { if (KAFLE_NR.size >= NAJ_KAFLI) return 0; n = KAFLE_NR.size; KAFLE_NR.set(id, n); } return OD_KAFLA + n; }, kafleUzyte = () => [...KAFLE_NR.keys()];
export const FARBY = ['', 'darn', 'piasek', 'ziemia', 'skala', 'mur', 'deski']; // 0: niech decydują reguły

const Z = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', OD = new Uint8Array(128); for (let i = 0; i < 64; i++) OD[Z.charCodeAt(i)] = i;
const kratka = (v) => Math.max(0, Math.min(4095, Math.round(v)));
// Droga ręki: dotknięcia po pięć znaków: x, z w pikselach (po dwa) i ile razy pędzel tu puknął (1–63)
export const zapiszDroge = (d) => { let t = ''; for (let i = 0; i < d.length; i += 3) { const x = kratka(d[i]), z = kratka(d[i + 1]); let n = Math.max(1, Math.round(d[i + 2])); do { t += Z[x >> 6] + Z[x & 63] + Z[z >> 6] + Z[z & 63] + Z[Math.min(63, n)]; n -= 63; } while (n > 0); } return t; };
export const czytajDroge = (t) => { const s = typeof t === 'string' ? t : '', o = new Float64Array(Math.floor(s.length / 5) * 3); for (let i = 0, j = 0; j < o.length; i += 5, j += 3) { const c = (k) => OD[s.charCodeAt(i + k) & 127]; o[j] = (c(0) << 6) + c(1); o[j + 1] = (c(2) << 6) + c(3); o[j + 2] = Math.max(1, c(4)); } return o; };

const wart = (z) => (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const szum = (z) => { const w = wart(z); return (x, y) => { const a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, u = p * p * (3 - 2 * p), v = q * q * (3 - 2 * q); return (w(a, b) * (1 - u) + w(a + 1, b) * u) * (1 - v) + (w(a, b + 1) * (1 - u) + w(a + 1, b + 1) * u) * v; }; };
const s1 = szum(3), s2 = szum(17), s3 = szum(41);

// Dno, od którego zaczyna każda mapa: pod środkiem trzy metry wody, ku brzegom głębiej, żeby krawędzi świata nie było widać
export function dno(x, z) { const a = (x - BOK / 2) / (BOK / 2), b = (z - BOK / 2) / (BOK / 2), r = Math.min(1, a * a + b * b), o = Math.max(Math.abs(a), Math.abs(b)), k = Math.max(0, (o - 0.86) / 0.14); return Math.max(0.6, MORZE - 2.6 - 2.2 * r - 2.4 * k * k + 0.9 * (s1(x * 0.07, z * 0.07) - 0.5) + 0.35 * (s2(x * 0.21, z * 0.21) - 0.5)); }

// Kształt pędzla: 1 w środku, 0 na brzegu. `plask` (0–9) mówi, jaka część środka jest równa.
export const pedzel = (d2, plask = 0) => { if (d2 >= 1) return 0; if (!plask) { const w = 1 - d2; return w * w; } const p = plask / 10, d = Math.sqrt(d2); if (d <= p) return 1; const t = (d - p) / (1 - p), w = 1 - t * t; return w * w; };

const DOM = { gora: { r: 192, m: 16 }, rowno: { r: 192, cel: 320, m: 50 }, gladko: { r: 192, m: 50 }, dziko: { r: 256, m: 48 }, farba: { r: 96, f: 1 } };
const liczba = (v, a, b, d) => (typeof v === 'number' && v >= a && v <= b ? v : typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
// Ruch przygotowany do liczenia. Rodzaju ani wersji, której nie znamy, nie zgadujemy: zostaje na liście, a ziemia go pomija (i mówi o tym `obce`).
export function rozwin(r) {
  if (!r || typeof r !== 'object' || !DOM[r.co] || (r.v ?? 1) > WZORY[r.co]) return null;
  const d = DOM[r.co], prom = liczba(r.r, 8, 2048, d.r) / PX, dr = czytajDroge(r.t), dx = liczba(r.dx, -4096, 4096, 0), dz = liczba(r.dz, -4096, 4096, 0); if (!dr.length) return null;
  let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let i = 0; i < dr.length; i += 3) { dr[i] = (dr[i] + dx) / PX; dr[i + 1] = (dr[i + 1] + dz) / PX; a = Math.min(a, dr[i]); c = Math.max(c, dr[i]); b = Math.min(b, dr[i + 1]); e = Math.max(e, dr[i + 1]); }
  const w = { co: r.co, prom, dr, m: liczba(r.m, -2048, 2048, d.m), cel: liczba(r.cel, 0, SZCZYT * PX, d.cel ?? 320) / PX, f: liczba(r.f, 0, FARBY.length - 1, d.f ?? 0) | 0, plask: liczba(r.plask, 0, 9, 0) | 0, ziarno: liczba(r.ziarno, 0, 1e9, 7) | 0, dx: dx / PX, dz: dz / PX }; if (r.co === 'farba' && r.kaf) w.f = nrKafla(r.kaf);
  w.krok = Math.max(1, Math.round(prom * OCZEK / 8)); const o = (v) => Math.max(0, Math.min(N - 1, v)), zap = r.co === 'gladko' ? w.krok : 0;
  w.slad = [o(Math.floor((a - prom) * OCZEK)), o(Math.floor((b - prom) * OCZEK)), o(Math.ceil((c + prom) * OCZEK)), o(Math.ceil((e + prom) * OCZEK))]; w.czyta = [o(w.slad[0] - zap), o(w.slad[1] - zap), o(w.slad[2] + zap), o(w.slad[3] + zap)]; return w;
}
const styka = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3], suma = (a, b) => (!a ? b.slice() : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]), wSrodku = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];

export class Ziemia {
  constructor() { this.H = new Float32Array(N * N); this.F = new Uint8Array(N * N); this.lista = []; this.obce = 0; this.brudne = null; this.tlo = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.tlo[j * N + i] = dno(i / OCZEK, j / OCZEK); this.H.set(this.tlo); this.rob = new Float32Array(N * N); this.bajty = 0; }
  poloz(w, W) { if (w.co === 'gladko') this.naloz(w, W); else this.przyloz(w, W, w.wzor); }
  // Dotknięcia jedno po drugim, tylko wewnątrz `okno` ([x0, z0, x1, z1] włącznie): tak lepi ręka na żywo i tak działa wygładzanie, które czyta sąsiadów
  naloz(w, okno) {
    const { H, F } = this, { dr, prom, co, plask, m } = w, p2 = prom * prom, q = 1 / OCZEK;
    for (let k = 0; k < w.dr.length / 3; k++) {
      const x = dr[k * 3], z = dr[k * 3 + 1], n = dr[k * 3 + 2], i0 = Math.max(okno[0], Math.ceil((x - prom) * OCZEK)), i1 = Math.min(okno[2], Math.floor((x + prom) * OCZEK)), j0 = Math.max(okno[1], Math.ceil((z - prom) * OCZEK)), j1 = Math.min(okno[3], Math.floor((z + prom) * OCZEK)); if (i0 > i1 || j0 > j1) continue;
      if (co === 'gora' || co === 'dziko') { const a = n * m / PX / 6.4, g = co === 'dziko', s = szum(w.ziarno + 101), f = 2.6 / prom, f2 = f * 2.7, X = w.dx, Z0 = w.dz; // góry przesunięte zostają tymi samymi górami: szum jedzie z nimi
        for (let j = j0; j <= j1; j++) { const dz = j * q - z; for (let i = i0; i <= i1; i++) { const dx = i * q - x, d2 = (dx * dx + dz * dz) / p2; if (d2 >= 1) continue; const c = j * N + i, u = a * pedzel(d2, plask) * (g ? (s((i * q - X) * f, (j * q - Z0) * f) - 0.42) * 1.5 + (s((i * q - X) * f2 + 9, (j * q - Z0) * f2) - 0.5) * 0.7 : 1), h = H[c] + u; H[c] = h < 0.5 ? 0.5 : h > SZCZYT ? SZCZYT : h; } } }
      else if (co === 'rowno') { const s = Math.min(1, m / 100); for (let j = j0; j <= j1; j++) { const dz = j * q - z; for (let i = i0; i <= i1; i++) { const dx = i * q - x, d2 = (dx * dx + dz * dz) / p2; if (d2 >= 1) continue; const c = j * N + i, u = 1 - s * pedzel(d2, plask || 3) * 0.5; let r = 1; for (let t = 0; t < n; t++) r *= u; H[c] = w.cel + (H[c] - w.cel) * r; } } }
      else if (co === 'gladko') { const s = Math.min(1, m / 100) * 0.8, e = w.krok, R = this.rob; for (let t = 0; t < n; t++) {
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = Math.max(0, i - e), b = Math.min(N - 1, i + e), c = Math.max(0, j - e) * N, d = Math.min(N - 1, j + e) * N; R[j * N + i] = (H[j * N + a] + H[j * N + b] + H[c + i] + H[d + i]) * 0.25; }
        for (let j = j0; j <= j1; j++) { const dz = j * q - z; for (let i = i0; i <= i1; i++) { const dx = i * q - x, d2 = (dx * dx + dz * dz) / p2; if (d2 >= 1) continue; const c = j * N + i; H[c] += (R[c] - H[c]) * s * pedzel(d2, plask); } } } }
      else if (co === 'farba') for (let j = j0; j <= j1; j++) { const dz = j * q - z; for (let i = i0; i <= i1; i++) { const dx = i * q - x, d2 = (dx * dx + dz * dz) / p2; if (d2 < 0.72 + 0.5 * (s3(i * 0.31, j * 0.31) - 0.5)) F[j * N + i] = w.f; } }
    }
  }
  // Cała lista ruchów z pracy. Liczy od nowa tylko to, co się naprawdę zmieniło; oddaje prostokąt węzłów, które drgnęły, albo null.
  // `szybko` jest na czas, gdy ręka jeszcze ciągnie stary ruch: wygładzenia zrobione po nim biorą wtedy sąsiadów z dzisiejszej ziemi, a nie z chwili, w której powstały.
  // Wynik jest do oglądania; pierwsze wołanie bez `szybko` liczy to miejsce naprawdę.
  ustaw(ruchy, szybko = false) {
    const nowa = [], znane = new Map(this.lista.map((x) => [x.znak, x])); this.obce = 0;
    for (const r of Array.isArray(ruchy) ? ruchy : []) { if (r && (r.ukryty || r.co === 'rzecz' || r.co === 'las')) continue; const znak = r ? JSON.stringify([r.id, r.co, r.v, r.r, r.m, r.cel, r.f, r.kaf, r.plask, r.ziarno, r.dx, r.dz, r.t]) : '', st = znane.get(znak); if (st) { nowa.push(st); continue; } const w = rozwin(r); if (!w) { this.obce++; continue; } w.znak = znak; w.id = r.id; if (szybko && w.co !== 'gladko') { const b = this.lista.find((q) => q.id === w.id && q.co === w.co && q.prom === w.prom && q.m === w.m && q.plask === w.plask && q.cel === w.cel && q.ziarno === w.ziarno && q.dr.length === w.dr.length); w.wzor = b ? b.wzor || b.st : null; } nowa.push(w); }
    const stara = this.lista; this.lista = nowa; let p = 0; while (p < stara.length && p < nowa.length && stara[p] === nowa[p]) p++; if (p === stara.length && p === nowa.length) return this.brudne && !szybko ? this.odNowa(this.brudne) : null;
    // to, co jest tylko w jednej z list, ruszyło ziemię; gdy wspólne zamieniły się miejscami, ruszyły ją i one
    const a = new Set(stara.slice(p)), b = new Set(nowa.slice(p)); let D = null; for (const w of a) if (!b.has(w)) D = suma(D, w.slad); for (const w of b) if (!a.has(w)) D = suma(D, w.slad);
    const wa = stara.slice(p).filter((w) => b.has(w)), wb = nowa.slice(p).filter((w) => a.has(w)); for (let i = 0; i < wa.length; i++) if (wa[i] !== wb[i]) D = suma(suma(D, wa[i].slad), wb[i].slad);
    if (!D) return this.brudne && !szybko ? this.odNowa(this.brudne) : null; if (p === stara.length && !this.brudne) { for (let i = p; i < nowa.length; i++) this.poloz(nowa[i], nowa[i].slad); return D; }
    return this.odNowa(D, szybko);
  }
  // Wygładzanie czyta sąsiadów z chwili, w której je zrobiono, więc każde, które dotyka okna, musi się w nim zmieścić całe; reszta liczy się punkt po punkcie
  odNowa(D, szybko = false) { let W = suma(this.brudne, D); this.brudne = szybko ? W.slice() : null; if (szybko) W = D.slice(); for (let ruszylo = !szybko; ruszylo;) { ruszylo = false; for (const w of this.lista) if (w.co === 'gladko' && styka(w.slad, W) && !wSrodku(w.czyta, W)) { W = suma(W, w.czyta); ruszylo = true; } }
    const s = W[2] - W[0] + 1, bH = new Float32Array(s * (W[3] - W[1] + 1)), bF = new Uint8Array(bH.length); for (let j = W[1]; j <= W[3]; j++) { const o = j * N + W[0], b = (j - W[1]) * s; bH.set(this.H.subarray(o, o + s), b); bF.set(this.F.subarray(o, o + s), b); this.H.set(this.tlo.subarray(o, o + s), o); this.F.fill(0, o, o + s); }
    if (this.bajty > NAJ_LATEK) { this.bajty = 0; for (const w of this.lista) w.st = null; } if (!szybko) for (const w of this.lista) w.wzor = null; for (const w of this.lista) if (styka(w.slad, W)) this.poloz(w, W); // a rysuje się od nowa tylko to, co wyszło inaczej, niż było
    let a = 1e9, b = 1e9, c = -1, d = -1; for (let j = W[1]; j <= W[3]; j++) for (let i = 0, o = j * N + W[0], q = (j - W[1]) * s; i < s; i++) if (this.H[o + i] !== bH[q + i] || this.F[o + i] !== bF[q + i]) { const x = W[0] + i; if (x < a) a = x; if (x > c) c = x; if (j < b) b = j; d = j; } return c < 0 ? null : [a, b, c, d]; }
  // Stempel: cały ruch zebrany w jedną łatkę. Tak ruch jest zdefiniowany: najpierw zbierają się jego dotknięcia, potem łatka kładzie się na ziemi jednym przejściem.
  // Dlatego poprawka w środku długiej listy nie liczy na nowo dotknięć pozostałych ruchów. Łatka powstaje zawsze cała, więc w każdym oknie ma te same bity.
  stempel(w) { if (w.st) return w.st;
    const { dr, prom, co, plask, m } = w, p2 = prom * prom, q = 1 / OCZEK; let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let i = 0; i < dr.length; i += 3) { a = Math.min(a, dr[i]); c = Math.max(c, dr[i]); b = Math.min(b, dr[i + 1]); e = Math.max(e, dr[i + 1]); }
    const x0 = Math.floor((a - prom) * OCZEK) - 1, z0 = Math.floor((b - prom) * OCZEK) - 1, sz = Math.ceil((c + prom) * OCZEK) + 2 - x0, wy = Math.ceil((e + prom) * OCZEK) + 2 - z0, U = new Float32Array(sz * wy).fill(co === 'rowno' ? 1 : 0), g = co === 'dziko', s = szum(w.ziarno + 101), f = 2.6 / prom, f2 = f * 2.7, sila = Math.min(1, m / 100);
    for (let k = 0; k < dr.length; k += 3) { const x = dr[k], z = dr[k + 1], n = dr[k + 2], i0 = Math.ceil((x - prom) * OCZEK), i1 = Math.floor((x + prom) * OCZEK), j0 = Math.ceil((z - prom) * OCZEK), j1 = Math.floor((z + prom) * OCZEK), n1 = n * m / PX / 6.4; for (let j = j0; j <= j1; j++) { const dz = j * q - z; for (let i = i0; i <= i1; i++) { const dx = i * q - x, d2 = (dx * dx + dz * dz) / p2; if (d2 >= 1) continue; const o = (j - z0) * sz + i - x0; if (co === 'farba') { if (d2 < 0.72 + 0.5 * (s3(i * 0.31, j * 0.31) - 0.5)) U[o] = 1; } else if (co === 'rowno') { const u = 1 - sila * pedzel(d2, plask || 3) * 0.5; for (let t = 0; t < n; t++) U[o] *= u; } else U[o] += n1 * pedzel(d2, plask); } } }
    if (g) for (let j = 0; j < wy; j++) for (let i = 0; i < sz; i++) { const o = j * sz + i; if (U[o]) U[o] *= (s(((i + x0) * q - w.dx) * f, ((j + z0) * q - w.dz) * f) - 0.42) * 1.5 + (s(((i + x0) * q - w.dx) * f2 + 9, ((j + z0) * q - w.dz) * f2) - 0.5) * 0.7; }
    this.bajty += U.byteLength; return (w.st = { x0, z0, sz, wy, U, dx: w.dx, dz: w.dz }); }
  // `wzor`: łatka tego samego ruchu sprzed przesunięcia; na czas ciągnięcia wystarczy ją przesunąć
  przyloz(w, W, wzor) { const { x0, z0, sz, wy, U, dx, dz } = wzor || this.stempel(w), { H, F } = this, px = (w.dx - dx) * OCZEK, pz = (w.dz - dz) * OCZEK, ix = Math.floor(px), iz = Math.floor(pz), u = px - ix, v = pz - iz, co = w.co, tlo = co === 'rowno' ? 1 : 0, wez = (i, j) => (i < 0 || j < 0 || i >= sz || j >= wy ? tlo : U[j * sz + i]);
    for (let j = Math.max(W[1], w.slad[1]); j <= Math.min(W[3], w.slad[3]); j++) for (let i = Math.max(W[0], w.slad[0]); i <= Math.min(W[2], w.slad[2]); i++) { const a = i - ix - x0, b = j - iz - z0, c = j * N + i, k = u || v ? co === 'farba' ? wez(u > 0.5 ? a - 1 : a, v > 0.5 ? b - 1 : b) : (wez(a, b) * (1 - u) + wez(a - 1, b) * u) * (1 - v) + (wez(a, b - 1) * (1 - u) + wez(a - 1, b - 1) * u) * v : wez(a, b); if (co === 'farba') { if (k) F[c] = w.f; } else if (co === 'rowno') { if (k !== 1) H[c] = w.cel + (H[c] - w.cel) * k; } else if (k) { const h = H[c] + k; H[c] = h < 0.5 ? 0.5 : h > SZCZYT ? SZCZYT : h; } } }
  // Wysokość w dowolnym miejscu, w metrach
  wys(x, z) { const a = Math.max(0, Math.min(N - 1.0001, x * OCZEK)), b = Math.max(0, Math.min(N - 1.0001, z * OCZEK)), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, c = j * N + i, H = this.H; return (H[c] * (1 - u) + H[c + 1] * u) * (1 - v) + (H[c + N] * (1 - u) + H[c + N + 1] * u) * v; }
  farba(x, z) { const i = Math.max(0, Math.min(N - 1, Math.round(x * OCZEK))), j = Math.max(0, Math.min(N - 1, Math.round(z * OCZEK))); return this.F[j * N + i]; }
  // Gdzie wzrok trafia w ziemię: krok maleje przy samej powierzchni
  promien(o, k, dal = 400) { let t = 0, p = 0; for (let i = 0; i < 600 && t < dal; i++) { const x = o[0] + k[0] * t, y = o[1] + k[1] * t, z = o[2] + k[2] * t; if (y > SZCZYT + 2 && k[1] >= 0) return null; const wSwiecie = x >= 0 && z >= 0 && x <= BOK && z <= BOK, h = wSwiecie ? this.wys(x, z) : 0; if (wSwiecie && y <= h) { let a = p, b = t; for (let q = 0; q < 14; q++) { const s = (a + b) / 2; if (o[1] + k[1] * s <= this.wys(o[0] + k[0] * s, o[2] + k[2] * s)) b = s; else a = s; } return { x: o[0] + k[0] * b, y: o[1] + k[1] * b, z: o[2] + k[2] * b, t: b }; } if (!wSwiecie && y < 0) return null; p = t; t += Math.max(0.12, (y - h) * 0.32); } return null; }
  // Który ruch zrobił to miejsce: najpierw ten, który zmienił je najbardziej z późniejszych. Oddaje numery z listy, od najlepszego.
  czyje(x, z) { const l = []; this.lista.forEach((w, nr) => { let s = 0; for (let k = 0; k < w.dr.length; k += 3) { const dx = w.dr[k] - x, dz = w.dr[k + 1] - z, d2 = (dx * dx + dz * dz) / (w.prom * w.prom); if (d2 < 1) s += w.dr[k + 2] * pedzel(d2, w.plask); } if (s > 0.15) l.push({ id: w.id, s: (w.co === 'gora' || w.co === 'dziko' ? Math.abs(w.m) / 200 * s : 0.02 * Math.min(s, 6)) / Math.sqrt(w.prom) + nr * 1e-4 }); }); return l.sort((a, b) => b.s - a.s).map((q) => q.id); }
}
// ślad jednego ruchu na siatce co metr (0–255), do podświetlenia na ziemi
export function slad(w, M = BOK) { const o = new Uint8Array(M * M); for (let k = 0; k < w.dr.length; k += 3) { const x = w.dr[k], z = w.dr[k + 1], p = w.prom; for (let j = Math.max(0, Math.floor((z - p) * M / BOK)); j <= Math.min(M - 1, Math.ceil((z + p) * M / BOK)); j++) for (let i = Math.max(0, Math.floor((x - p) * M / BOK)); i <= Math.min(M - 1, Math.ceil((x + p) * M / BOK)); i++) { const dx = (i + 0.5) * BOK / M - x, dz = (j + 0.5) * BOK / M - z, v = pedzel((dx * dx + dz * dz) / (p * p), w.plask) * 255; if (v > o[j * M + i]) o[j * M + i] = v; } } return o; }
