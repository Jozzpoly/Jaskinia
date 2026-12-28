// Ogród: co ręka posiała, podlała i zebrała, zamienione na kawałek świata dla pnia, i odpowiedź pnia zamieniona na karty liści.
// Ruchy na liście: `ogrod` (jeden: ziarno pogody i dzień, w którym się patrzy; ile pada, mówi suwak całej wyspy) i `siew` (co, którego dnia, gdzie prowadziła ręka).
import { BOK, MORZE, PX, rozwin } from '../ruchy.mjs'; import { regula } from '../sciany.mjs'; import { nachyl, zyzna } from '../stoja.mjs'; import { RZECZY, bryla } from '../rzeczy.mjs'; import { lanZPnia, los } from './uprawy.mjs';
export const WERSJA = 1, NAJ_DNI = 365;
// Suwak mówi, ile pada przez rok. Rok ogrodu nie ma jeszcze zimy, a w porze wzrostu pada półtora raza gęściej, niż wychodzi ze średniej (u nas dwie trzecie rocznego deszczu spada od kwietnia do września).
const PORA_WZROSTU = 1.5;
/* Gatunki są daną: liczby jak w `0 gatunek` pnia. Kolejność to numer gatunku. */
export const GATUNKI = {
  pszenica: { n: 'Zboże', forma: 'lan', dni: 95, cechy: 'wys=4 dojrzewa=95 tempo=48 pije=5 susza=550 mokro=300 swiatlo=850 korzen=2 plon=1500 sieje=8', rzad: 2, co: 1 },
  groch: { n: 'Groch', forma: 'krzak', dni: 80, cechy: 'wys=2 dojrzewa=80 tempo=40 pije=4 susza=400 mokro=200 swiatlo=500 wiaze=700 plon=1500 sieje=6', rzad: 3, co: 3 },
  kapusta: { n: 'Kapusta', forma: 'glowa', dni: 100, cechy: 'dojrzewa=100 tempo=30 pije=6 susza=450 mokro=350 swiatlo=700 plon=2000 sieje=10', rzad: 3, co: 3 },
};
export const CZYNNOSCI = { podlej: { n: 'Podlej' }, zbierz: { n: 'Zbierz' } }, CO = [...Object.keys(GATUNKI), ...Object.keys(CZYNNOSCI)], czyGatunek = (g) => g in GATUNKI;
const G = Object.values(GATUNKI), NR = Object.fromEntries(Object.keys(GATUNKI).map((k, i) => [k, i])), KM = 4;
export const ruchOgrodu = (l) => l.find((r) => r && r.co === 'ogrod' && !r.ukryty && (r.v ?? 1) <= WERSJA) || null, siewy = (l) => l.filter((r) => r && r.co === 'siew' && !r.ukryty && (r.v ?? 1) <= WERSJA && CO.includes(r.g));
/* Kostki (25 cm), po których przeszła ręka: „x,z” → true. Brzeg jest nierówny, tak samo jak brzeg farby. */
function podReka(r) { const w = rozwin({ ...r, co: 'farba', v: 1, f: 3, gdz: undefined }), o = new Set(); if (!w) return o; const p2 = w.prom * w.prom; for (let k = 0; k < w.dr.length; k += 3) { const cx = w.dr[k] + w.dx, cz = w.dr[k + 1] + w.dz; for (let j = Math.ceil((cz - w.prom) * KM); j <= (cz + w.prom) * KM; j++) for (let i = Math.ceil((cx - w.prom) * KM); i <= (cx + w.prom) * KM; i++) { const a = (i + 0.5) / KM - cx, b = (j + 0.5) / KM - cz; if (a * a + b * b < p2 * (0.72 + 0.5 * (los(i >> 1, j >> 1, 41) - 0.5))) o.add(i + ',' + j); } } return o; }
/* 1 darń, 2 piasek, 3 ziemia, dalej skała, mur i deski. Jego kafel, który wygląda na glebę, jest ziemią: niczego po nim nie malujemy. */
const kod = (ziemia, x, z) => ziemia.farba(x, z) >= 7 ? (zyzna(ziemia.farba(x, z)) ? 3 : 4) : regula(ziemia.wys(x, z), nachyl(ziemia, x, z), ziemia.farba(x, z), x, z) || 4;
const mozna = (ziemia, i, j) => { const x = (i + 0.5) / KM, z = (j + 0.5) / KM; if (x < 1 || z < 1 || x > BOK - 1 || z > BOK - 1 || ziemia.wys(x, z) < MORZE + 0.3 || nachyl(ziemia, x, z) > 1.1) return false; return kod(ziemia, x, z) < 4; };
/* Pod siew kopie się tylko łąkę. Piasek zostaje piaskiem, a jego własna ziemia taka, jaką położył: po tym widać, że gleba ma znaczenie. */
export const doSkopania = (ziemia, x, z) => ziemia.wys(x, z) > MORZE && kod(ziemia, x, z) === 1;
const wTrawie = (ziemia, i, j) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => kod(ziemia, (i + 0.5 + a) / KM, (j + 0.5 + b) / KM) === 1);
/* Miejsca nasion: rzędami, z przerwami; gęstość 0…100. Ten sam ruch daje te same nasiona. */
export function nasiona(r, ziemia) { const S = GATUNKI[r.g], m = Math.max(0.05, Math.min(1, (r.m ?? 70) / 100)), l = []; for (const k of podReka(r)) { const [i, j] = k.split(',').map(Number); if (((j % S.rzad) + S.rzad) % S.rzad || ((i % S.co) + S.co) % S.co) continue; if (los(i, j, (r.ziarno | 0) + 7) > m * 1.15) continue; if (mozna(ziemia, i, j)) l.push([i, j]); } return l; }
/* Kawałek wyspy pod grządkami jako świat pnia. `o`: róg w kostkach, żeby wrócić na wyspę. */
function swiat(ziemia, S, og, stoi, deszcz) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const obejmij = (a, b, c, d) => { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, c); z1 = Math.max(z1, d); };
  for (const [, l] of S) for (const [i, j] of l) obejmij(i - 8, j - 8, i + 9, j + 9); if (x1 < x0) return null;
  // Co stoi przy grządce, zabiera jej słońce i deszcz: dom, płot, a z drzewa korona.
  const obok = []; for (const s of stoi) { const W = RZECZY[s.wz]; if (!W || W.model) continue; const r = (W.gat ? 2.4 : Math.max(W.r || 1, 0.5)) * KM, x = s.x * KM, z = s.z * KM; if (x + r + 6 < x0 || x - r - 6 > x1 || z + r + 6 < z0 || z - r - 6 > z1) continue; obok.push([s, W, x, z, r]); }
  for (const [, , x, z, r] of obok) if (Math.max(x1, x + r) - Math.min(x0, x - r) < 128 && Math.max(z1, z + r) - Math.min(z0, z - r) < 128) obejmij(Math.floor(x - r - 1), Math.floor(z - r - 1), Math.ceil(x + r + 1), Math.ceil(z + r + 1));
  x0 = Math.max(0, x0) & ~15; z0 = Math.max(0, z0) & ~15; const X = Math.min(BOK * KM - x0, (x1 - x0 + 15) & ~15), Z = Math.min(BOK * KM - z0, (z1 - z0 + 15) & ~15), H = new Int32Array(X * Z), K = new Uint8Array(X * Z); let lo = 1e9, hi = 0;
  for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) { const x = (x0 + i + 0.5) / KM, z = (z0 + k + 0.5) / KM, h = Math.round(ziemia.wys(x, z) * KM); H[k * X + i] = h; K[k * X + i] = kod(ziemia, x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const y0 = Math.max(0, lo - 11) & ~3, Y = Math.max(32, (hi - y0 + 28 + 15) & ~15), sw = [`0 wymiar ${X} ${Y} ${Z}`, '0 krew', '0 bryly', `0 pudlo 0 ${X} 0 1 0 ${Z} 1`, '0 poklady -32768:2', '0 okrywa 1 6:1 5:7', '0 okrywa 2 7:7', '0 okrywa 3 5:8', '0 okrywa 5 8:4', '0 okrywa 6 10:2 9:2', `0 pogoda ${og.ziarno | 0} ${Math.round(deszcz * PORA_WZROSTU)} 45 2`, '0 trawa 900', '0 wilgotno 1000', '0 budzet 4 1500 400'];
  for (const [k, g] of Object.entries(GATUNKI)) sw.push(`0 gatunek ${k} forma=${g.forma} ${g.cechy}`);
  const zera = Array(X).fill(0).join(' '); for (let k = 0; k < Z; k++) sw.push(`0 grunt ${k} ${[...H.subarray(k * X, k * X + X)].map((h) => h - y0).join(' ')} ; ${zera} ; ${[...K.subarray(k * X, k * X + X)].join('')}`);
  const byly = new Set(); for (const [s, W, x, z, r] of obok) { if (x - r < x0 - 2 || z - r < z0 - 2 || x + r > x0 + X + 2 || z + r > z0 + Z + 2) continue; const odm = (s.odm || 0) % (W.odm || 1), n = s.wz.replace(/\W/g, '') + '-' + (W.gat ? 0 : odm);
    if (!byly.has(n)) { byly.add(n); let q; if (W.gat) { const d = []; for (let y = 0; y < 18; y++) for (let c = 0; c < 13; c++) for (let a = 0; a < 13; a++) { const e = (a - 6) ** 2 + (c - 6) ** 2 + ((y - 12) * 1.2) ** 2; d.push(a === 6 && c === 6 && y < 14 ? 12 : e < 34 ? 13 : 0); } q = { X: 13, Y: 18, Z: 13, d, s: [1.625, 0.5, 1.625] }; } else { const b = bryla(s.wz, KM, odm), w = b.siatka; if (!w) continue; q = { X: w.X, Y: w.Y, Z: w.Z, d: Array.from(w.d, (m) => ({ 14: 9, 15: 0, 16: 11, 18: 11 }[m] ?? (m > 13 ? 9 : m))), s: b.srodek }; }
      const rle = []; let m = q.d[0], ile = 0; for (const v of q.d) if (v === m) ile++; else { rle.push(m + ':' + ile); m = v; ile = 1; } rle.push(m + ':' + ile); sw.push(`0 ksztalt ${n} ${q.X} ${q.Y} ${q.Z} ${q.s.map((v) => Math.round(v * KM * 256)).join(' ')} ${rle.join(' ')}`); }
    sw.push(`0 rzecz ${n} ${[x - x0, s.y * KM - y0, z - z0].map((v) => Math.round(v * 256)).join(' ')} ${Math.round(Math.cos(s.kat || 0) * 16384)} ${Math.round(Math.sin(s.kat || 0) * 16384)} ${W.gat ? 'wrosla' : 'stoi'}`); }
  return { tekst: sw.join('\n') + '\n', o: [x0, y0, z0], X, Z };
}
/* Gdzie nad samą ziemią leży podłoga, stopień albo rama grządki: pień widzi je grubo, a źdźbło nie ma prawa wyjść z deski. Kostki 25 cm, „x,z”. */
const podlogi = new Map(); function podRzecza(stoi, ziemia, S) { const o = new Set(), [x0, , z0] = S.o; for (const s of stoi) { const W = RZECZY[s.wz]; if (!W || W.gat || W.model) continue; const r = Math.max(W.r || 1, 0.5) * 1.5; if (s.x + r < x0 / KM || s.z + r < z0 / KM || s.x - r > (x0 + S.X) / KM || s.z - r > (z0 + S.Z) / KM) continue;
  const odm = (s.odm || 0) % (W.odm || 1), n = s.wz + odm; let l = podlogi.get(n); if (!l) { const b = bryla(s.wz, 8, odm), w = b.siatka; l = []; if (w) for (let y = 0; y < w.Y; y++) for (let k = 0; k < w.Z; k++) for (let i = 0; i < w.X; i++) if (w.d[(y * w.Z + k) * w.X + i]) l.push([(i + 0.5) / 8 - b.srodek[0], (y + 0.5) / 8 - b.srodek[1], (k + 0.5) / 8 - b.srodek[2]]); podlogi.set(n, l); }
  const c = Math.cos(s.kat || 0), q = Math.sin(s.kat || 0); for (const [a, y, b] of l) { const x = s.x + a * c + b * q, z = s.z - a * q + b * c, d = s.y + y - ziemia.wys(x, z); if (d > 0 && d < 0.9) o.add(Math.floor(x * KM) + ',' + Math.floor(z * KM)); } } return o; }
export class Ogrod {
  constructor(kod, pien, naNowe) { this.kod = kod; this.pien = pien; this.naNowe = naNowe; this.nr = 0; this.klucz = ''; this.dni = []; this.o = null; this.gotowe = true; }
  _robotnik() { if (this.w) return this.w; const u = URL.createObjectURL(new Blob([this.kod], { type: 'text/javascript' })); this.w = new Worker(u); this.w.onmessage = ({ data: m }) => { if (m.blad) { this.blad = m.blad; this.gotowe = true; this.naNowe(m); return; } if (m.nr !== this.nr || !m.dni) return; this.przyjmij(m); this.naNowe(m); }; this.w.onerror = (e) => { this.blad = String(e.message || e); this.gotowe = true; this.naNowe({ blad: this.blad }); }; this.w.postMessage({ co: 'pien', gz: this.pien }); return this.w; }
  /* Doby leżą od razu w kostkach wyspy, a nie kawałka: gdy pole urośnie i kawałek dostanie inny róg, te jeszcze nieprzeliczone nie skaczą.
     Pień mówi, czego brakło dziś. Oko widzi skutek wielu dni, więc w czternastej liczbie (najsuchsze miejsce, malarzowi niepotrzebne) niesiemy głód: rośnie, gdy brakuje pokarmu, i powoli mija. */
  przyjmij(m) { const [x0, y0, z0] = this.o; for (let i = 0; i < m.dni.length; i++) { const d = new Int32Array(m.dni[i]), w = this.dni[m.od + i - 1], byl = new Map(); if (w && m.od + i > 0) for (let q = 0; q < w.length; q += 16) byl.set(w[q], w[q + 14]); for (let q = 0; q < d.length; q += 16) { d[q + 2] += x0; d[q + 3] += y0; d[q + 4] += z0; d[q + 14] = Math.max(0, Math.min(1000, (byl.get(d[q]) || 0) + (d[q + 10] ? 0 : d[q + 12] === 4 ? 70 : -20))); } this.dni[m.od + i] = d; } this.gotowe = m.gotowe; }
  /* true: ogród właśnie zniknął i trzeba zdjąć jego obraz */
  chce(ruchy, ziemia, ziemiaNr, stoi, deszcz) {
    const og = ruchOgrodu(ruchy), l = og ? siewy(ruchy) : []; if (!l.length) { const bylo = !!this.klucz; this.klucz = ''; this.nr++; this.dni = []; this.o = null; this.gotowe = true; return bylo; }
    const k = JSON.stringify([ziemiaNr, og.ziarno, deszcz, l.map((r) => [r.id, r.g, r.d, r.r, r.m, r.dx, r.dz, r.t, r.ziarno]), stoi.map((s) => [s.wz, s.x, s.z, s.kat])]); if (k === this.klucz) return false; this.klucz = k;
    const N = l.map((r) => [r, czyGatunek(r.g) ? nasiona(r, ziemia).filter(([i, j]) => !wTrawie(ziemia, i, j)) : []]), S = swiat(ziemia, N.filter(([, q]) => q.length), og, stoi, deszcz); if (!S) { this.dni = []; this.o = null; this.nr++; return true; }
    const [x0, , z0] = S.o, w = (i, j) => i >= x0 && j >= z0 && i < x0 + S.X && j < z0 + S.Z, dni = new Map(), dodaj = (d, t) => dni.set(d, (dni.get(d) ? dni.get(d) + '\n' : '') + t);
    for (const [r, q] of N) { const d = Math.max(0, Math.min(NAJ_DNI, r.d | 0)); if (czyGatunek(r.g)) { if (q.length) dodaj(d, q.map(([i, j]) => `siej ${NR[r.g]} ${i - x0} ${j - z0}`).join('\n')); continue; } const p = [...podReka(r)].map((v) => v.split(',').map(Number)).filter(([i, j]) => w(i, j)); if (r.g === 'zbierz') { if (p.length) dodaj(d, p.map(([i, j]) => `zbierz ${i - x0} ${j - z0}`).join('\n')); continue; } const ile = new Map(); for (const [i, j] of p) { const c = ((i - x0) >> 2) * 1000 + ((j - z0) >> 2); ile.set(c, (ile.get(c) || 0) + 1); } if (ile.size) dodaj(d, [...ile].map(([c, n]) => `podlej ${Math.floor(c / 1000) * 4 + 1} ${(c % 1000) * 4 + 1} ${Math.max(1, Math.round(25 * n / 16))}`).join('\n')); }
    const ruchyD = [...dni].sort((a, b) => a[0] - b[0]); this.o = S.o; this.pod = podRzecza(stoi, ziemia, S); this.gotowe = false; this._robotnik().postMessage({ co: 'swiat', nr: ++this.nr, swiat: S.tekst, ruchy: ruchyD, naj: NAJ_DNI, swieze: !this.dni.length }); return false; }
  /* Wzór dla malarza w tej dobie albo null, gdy nic nie stoi; undefined: ta doba jeszcze się liczy. */
  wzor(dzien, ziemia, od) { const d = this.dni[Math.max(0, Math.min(NAJ_DNI, Math.floor(dzien)))]; if (!this.o) return null; if (!d) return undefined; const l = new Int32Array(d.length); let n = 0; for (let i = 0; i < d.length; i += 16) { if (this.pod.has(d[i + 2] + ',' + d[i + 4])) continue; l.set(d.subarray(i, i + 16), n); n += 16; } if (!n) return null; return lanZPnia(l.subarray(0, n), G, (x, z) => ziemia.wys(x, z), od); }
  ile(dzien) { return (this.dni[Math.floor(dzien)]?.length || 0) / 16; }
}
