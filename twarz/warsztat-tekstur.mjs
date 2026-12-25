// Warsztat tekstur (25 XII 2026, Opus czatu): `import * as W from 'jaskinia/warsztat-tekstur'`. Wszystko, co przy kaflu `tekstury/1` umie ręka, a nie wymaga ekranu,
// więc agent robi to samo co człowiek w oknie „Tekstury”: warstwy, kształty, zaznaczenie, obroty, rampy barw i wzory z ziarnem.
// Jozz, 25 XII, 04:55: „nie wolno nam isć naiwnie jak w dotychczasowych narzedziach i edytorach, bedziemy budować profesionalne narzedzia na najwyzszej półce”.
//
// Każda funkcja zmieniająca bierze stan z p.zmien: p.zmien('Obrót', (s) => { … }). Nic tu nie wie o ekranie ani o domu.
import { PUSTY, TRYBY, MAPY, SPOKOJ, kafel, rozmiar, klucz, znak, rgba, barwaZ, jasnosc, barwyKafla, piksele, wiersz, warstwyKafla, maluj, mapa, znakBarwy } from './tekstury.mjs';
export { TRYBY, MAPY, SPOKOJ, maluj, mapa };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), zaw = (v, m) => ((v % m) + m) % m;

/* ---------- warstwy ---------- */
export const NAZWY_TRYBOW = { zwykla: 'Zwykła', mnoz: 'Mnożenie', ekran: 'Ekran', nakladka: 'Nakładka', dodaj: 'Dodawanie' };
export const maWarstwy = (k) => !!(k && Array.isArray(k.warstwy) && k.warstwy.length);
export const warstwa = (k, id) => { const l = warstwyKafla(k); return l.find((x) => x.id === id) || l.at(-1); }; // której nie ma (ktoś ją usunął), zastępuje wierzchnia
const wolneId = (l) => { let i = 1; while (l.some((x) => x.id === 'w' + i)) i++; return 'w' + i; };
// kafel dostaje warstwy dopiero, gdy są potrzebne: to, co miał, staje się pierwszą
export function rozwarstw(s, id) { const k = kafel(s, id); if (!k) return null; if (!maWarstwy(k)) { k.warstwy = [{ id: 'w1', n: 'Baza', px: { ...(k.px || {}) } }]; delete k.px; } return k.warstwy; }
export function nowaWarstwa(s, id, { nad = null, n = '', px = {}, moc, tryb } = {}) {
  const l = rozwarstw(s, id); if (!l) return null; const w = { id: wolneId(l), n: n || 'Warstwa ' + (l.length + 1), px, ...(moc != null && moc < 100 ? { moc } : {}), ...(tryb && tryb !== 'zwykla' ? { tryb } : {}) }, i = nad ? l.findIndex((x) => x.id === nad) : l.length - 1;
  l.splice(i + 1, 0, w); return w.id;
}
export function usunWarstwe(s, id, wid) { const k = kafel(s, id); if (!maWarstwy(k) || k.warstwy.length < 2) return null; const i = k.warstwy.findIndex((x) => x.id === wid); if (i < 0) return null; k.warstwy.splice(i, 1); prosty(k); return maWarstwy(k) ? k.warstwy[Math.max(0, i - 1)].id : ''; }
// jedna warstwa, zwykła, pełna i widoczna, to po prostu kafel: zapis wraca do tego, jaki był przed warstwami
function prosty(k) { const [w] = k.warstwy; if (k.warstwy.length === 1 && (w.moc == null || w.moc >= 100) && (!w.tryb || w.tryb === 'zwykla') && !w.ukryta) { k.px = w.px || {}; delete k.warstwy; } }
// RGBA → wiersze znaków tego kafla; barwy, których nie miał, dochodzą
export function naZnaki(s, id, dane, w, h) { const na = new Map(), px = {}; for (let y = 0; y < h; y++) { let t = ''; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!dane[i + 3]) { t += PUSTY; continue; } const b = barwaZ(dane[i], dane[i + 1], dane[i + 2], dane[i + 3]); if (!na.has(b)) na.set(b, znakBarwy(s, id, b)); t += na.get(b); } px[klucz(y)] = t; } return px; }
export function splaszcz(s, id) { const k = kafel(s, id); if (!maWarstwy(k)) return false; const [w, h] = rozmiar(s, k); k.px = naZnaki(s, id, piksele(s, k), w, h); delete k.warstwy; return true; }
export function scalWDol(s, id, wid) {
  const k = kafel(s, id), l = maWarstwy(k) ? k.warstwy : [], i = l.findIndex((x) => x.id === wid); if (i < 1) return null; const [w, h] = rozmiar(s, k), dol = l[i - 1], gora = l[i];
  dol.px = naZnaki(s, id, piksele(s, k, [{ ...dol, moc: 100, tryb: '', ukryta: 0 }, { ...gora, ukryta: 0 }]), w, h); l.splice(i, 1); const z = dol.id; prosty(k); return maWarstwy(k) ? z : '';
}
export const wierszNa = (s, k, wid, y) => wiersz(s, k, y, warstwa(k, wid));
// barwy, których nie używa ani ten kafel, ani jego odmiany
export function zbedneBarwy(s, id) { const k = kafel(s, id), uzyte = new Set(); for (const q of [k, ...(s.kafle || []).filter((q) => q.odmiana === id)]) for (const l of warstwyKafla(q)) for (const t of Object.values(l.px || {})) for (const z of t) uzyte.add(z); return Object.keys(k.barwy || {}).filter((z) => !uzyte.has(z)); }

/* ---------- mapy: wypukłość, połysk, świecenie ---------- */
export function wpiszMape(s, id, m, pkt) { // [[x, y, 0–15], …]
  const k = kafel(s, id); if (!k || !Object.hasOwn(MAPY, m)) return 0; const [w, h] = rozmiar(s, k), pusty = SPOKOJ[m].toString(16).repeat(w), rz = new Map(), jest = k[m] || {}; let ile = 0;
  for (const [x0, y0, v] of pkt) { const x = zaw(x0, w), y = zaw(y0, h); if (!rz.has(y)) rz.set(y, [...String(jest[klucz(y)] || pusty).padEnd(w, pusty[0])]); const r = rz.get(y), z = clamp(Math.round(v), 0, 15).toString(16); if (r[x] !== z) { r[x] = z; ile++; } }
  if (!ile) return 0; if (!k[m]) { k[m] = {}; for (let y = 0; y < h; y++) k[m][klucz(y)] = pusty; } for (const [y, r] of rz) { const t = r.join(''); if (k[m][klucz(y)] !== t) k[m][klucz(y)] = t; } return ile;
}
// wypukłość zgadnięta z barw: jasne wyżej, ciemne niżej, tak jak malarz kładzie światło; punkt wyjścia do poprawienia ręką
export function wypukloscZBarw(s, id, sila = 1) { const k = kafel(s, id), [w, h] = rozmiar(s, k), d = piksele(s, k), j = new Float32Array(w * h); let lo = 255, hi = 0; for (let i = 0; i < w * h; i++) { j[i] = d[i * 4 + 3] ? 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2] : -1; if (j[i] >= 0) { lo = Math.min(lo, j[i]); hi = Math.max(hi, j[i]); } } const p = []; for (let i = 0; i < w * h; i++) p.push([i % w, Math.floor(i / w), j[i] < 0 ? 0 : 7.5 + ((j[i] - lo) / Math.max(1, hi - lo) - 0.5) * 15 * sila]); return wpiszMape(s, id, 'wys', p); }
export function wygladzMape(s, id, m) { const k = kafel(s, id), v = mapa(s, k, m); if (!v) return 0; const [w, h] = rozmiar(s, k), q = (x, y) => v[zaw(y, h) * w + zaw(x, w)], p = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.push([x, y, (q(x, y) * 4 + 2 * (q(x - 1, y) + q(x + 1, y) + q(x, y - 1) + q(x, y + 1)) + q(x - 1, y - 1) + q(x + 1, y - 1) + q(x - 1, y + 1) + q(x + 1, y + 1)) / 16]); return wpiszMape(s, id, m, p); }

/* ---------- kształty: listy pikseli [[x, y], …] ---------- */
export function kreska(a, b) { const l = []; let [x, y] = a; const dx = Math.abs(b[0] - x), dy = -Math.abs(b[1] - y), ix = x < b[0] ? 1 : -1, iy = y < b[1] ? 1 : -1; let e = dx + dy; for (;;) { l.push([x, y]); if (x === b[0] && y === b[1]) return l; const f = 2 * e; if (f >= dy) { e += dy; x += ix; } if (f <= dx) { e += dx; y += iy; } } }
export function prostokat(a, b, pelny) { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), l = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (pelny || x === x0 || x === x1 || y === y0 || y === y1) l.push([x, y]); return l; }
export function elipsa(a, b, pelna) { // wpisana w prostokąt a–b, z ostrym brzegiem na każdej wielkości
  const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), rx = (x1 - x0 + 1) / 2, ry = (y1 - y0 + 1) / 2, cx = x0 + rx, cy = y0 + ry, w = (x, y) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1.0001, l = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w(x, y) && (pelna || !(w(x - 1, y) && w(x + 1, y) && w(x, y - 1) && w(x, y + 1)))) l.push([x, y]); return l;
}
export function pedzel(n, okragly = false) { const l = [], o = (n - 1) >> 1, r = n / 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!okragly || n < 3 || (x + 0.5 - r) ** 2 + (y + 0.5 - r) ** 2 <= r * r * 1.02) l.push([x - o, y - o]); return l; }
export function grubo(l, stopa) { if (stopa.length < 2) return l; const m = new Map(); for (const [x, y] of l) for (const [i, j] of stopa) m.set((x + i) + ',' + (y + j), [x + i, y + j]); return [...m.values()]; }
// kreska z ręki bez schodków: piksel na rogu, między dwoma po skosie, wypada
export const bezRogow = (l) => l.reduce((o, p, i) => { const a = o.at(-1), b = l[i + 1]; if (!(a && b && (a[0] === p[0] || a[1] === p[1]) && (b[0] === p[0] || b[1] === p[1]) && a[0] !== b[0] && a[1] !== b[1])) o.push(p); return o; }, []);
export const symetria = (l, w, h, { x = false, y = false } = {}) => { if (!x && !y) return l; const m = new Map(); for (const [a, b] of l) for (const [i, j] of [[a, b], ...(x ? [[w - 1 - a, b]] : []), ...(y ? [[a, h - 1 - b]] : []), ...(x && y ? [[w - 1 - a, h - 1 - b]] : [])]) m.set(i + ',' + j, [i, j]); return [...m.values()]; };
// obszar tej samej (albo podobnej: `prog` 0–255) barwy od punktu; brzegi zawinięte. `wszedzie`: cały kafel, nie tylko to, co się styka
export function obszar(tekst, w, h, [x0, y0], pal, prog = 0, wszedzie = false) {
  const co = tekst[y0][x0], c0 = pal.get(co) || null, sam = (z) => { if (z === co) return true; if (!prog) return false; const c = pal.get(z); return !!c && !!c0 && Math.max(Math.abs(c[0] - c0[0]), Math.abs(c[1] - c0[1]), Math.abs(c[2] - c0[2])) <= prog; }, l = [];
  if (wszedzie) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (sam(tekst[y][x])) l.push([x, y]); return l; }
  const byl = new Uint8Array(w * h), st = [[x0, y0]]; byl[y0 * w + x0] = 1; while (st.length) { const [a, b] = st.pop(); l.push([a, b]); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = zaw(a + i, w), q = zaw(b + j, h); if (!byl[q * w + p] && sam(tekst[q][p])) { byl[q * w + p] = 1; st.push([p, q]); } } } return l;
}
// przejście między barwami bez trzeciej: raster Bayera 4×4
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const raster = (x, y, ile) => (BAYER[(zaw(y, 4) << 2) | zaw(x, 4)] + 0.5) / 16 < ile;
// od a do b znakami `z` (dwa albo więcej), z rastrem między sąsiednimi
export function przejscie(a, b, z, w, h, maska = null) { const dx = b[0] - a[0], dy = b[1] - a[1], d2 = dx * dx + dy * dy || 1, l = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (maska && !maska[y * w + x]) continue; const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / d2, 0, 1) * (z.length - 1), i = Math.min(z.length - 1, Math.floor(t)); l.push([x, y, z[Math.min(z.length - 1, i + (raster(x, y, t - i) ? 1 : 0))]]); } return l; }

/* ---------- zaznaczenie: maska w × h, 1 = w środku ---------- */
export const maskaZ = (l, w, h, na = null, jak = 'nowe') => { const m = na && jak !== 'nowe' ? na.slice() : new Uint8Array(w * h); for (const [x, y] of l) if (x >= 0 && y >= 0 && x < w && y < h) m[y * w + x] = jak === 'odejmij' ? 0 : 1; return m; };
export const maskaPusta = (m) => !m || !m.some((v) => v);
export const maskaObrys = (m, w, h) => { let a = w, b = h, c = -1, d = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return c < 0 ? null : { x: a, y: b, w: c - a + 1, h: d - b + 1 }; };
export const maskaOdwroc = (m) => m.map((v) => (v ? 0 : 1));
export function lasso(p, w, h) { const l = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) t = !t; } if (t) l.push([x, y]); } return l; }
// kawałek pod maską: do niesienia, schowka i obrotu. { x, y, w, h, t: [wiersze], b: { znak: barwa } }; poza maską „.”
export function wytnij(s, k, wid, m) { const [w, h] = rozmiar(s, k), o = m ? maskaObrys(m, w, h) : { x: 0, y: 0, w, h }; if (!o) return null; const pal = barwyKafla(s, k), b = {}, t = []; for (let y = 0; y < o.h; y++) { const r = wierszNa(s, k, wid, o.y + y); let q = ''; for (let x = 0; x < o.w; x++) { const z = !m || m[(o.y + y) * w + o.x + x] ? r[o.x + x] : PUSTY; q += z; if (z !== PUSTY && pal[z]) b[z] = pal[z]; } t.push(q); } return { ...o, t, b }; }
export const OBROTY = {
  poziomo: (c) => ({ ...c, t: c.t.map((r) => [...r].reverse().join('')) }), pionowo: (c) => ({ ...c, t: c.t.slice().reverse() }),
  wPrawo: (c) => ({ ...c, w: c.h, h: c.w, t: Array.from({ length: c.w }, (_, y) => Array.from({ length: c.h }, (_v, x) => [...c.t[c.h - 1 - x]][y]).join('')) }), wLewo: (c) => ({ ...c, w: c.h, h: c.w, t: Array.from({ length: c.w }, (_, y) => Array.from({ length: c.h }, (_v, x) => [...c.t[x]][c.w - 1 - y]).join('')) }),
};
export const skaluj = (c, w, h) => ({ ...c, w, h, t: Array.from({ length: h }, (_, y) => { const r = [...c.t[Math.floor(((y + 0.5) * c.h) / h)]]; return Array.from({ length: w }, (_v, x) => r[Math.floor(((x + 0.5) * c.w) / w)]).join(''); }) });
// kawałek na kafel w miejsce x, y; `na`: barwa → znak w tym kaflu (inny kafel ma inne znaki)
export const przyklej = (c, x, y, na = (b, z) => z) => { const l = []; c.t.forEach((r, j) => { [...r].forEach((z, i) => { if (z !== PUSTY) l.push([x + i, y + j, na(c.b[z], z)]); }); }); return l; };

/* ---------- barwy ---------- */
export function hsl(b) { const [r, g, bl] = rgba(b).map((v) => v / 255), M = Math.max(r, g, bl), m = Math.min(r, g, bl), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); return [((M === r ? ((g - bl) / d) % 6 : M === g ? (bl - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360, s, l]; }
export function zHsl(h, s, l) { s = clamp(s, 0, 1); l = clamp(l, 0, 1); const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; }; return barwaZ(f(0), f(8), f(4)); }
// rampa malarza: cień idzie w chłodne i nasycone, światło w ciepłe i blade; `ile` odcieni, barwa stoi w środku
export function rampa(barwa, ile = 6, { chlod = 1, rozpietosc = 1 } = {}) {
  const [h, s, l] = hsl(barwa), ku = (z, do_, ile0) => { const d = ((do_ - z + 540) % 360) - 180; return (z + clamp(d, -ile0, ile0) + 360) % 360; }, o = []; const sr = (ile - 1) / 2, dol = Math.max(0.05, l - (0.1 + 0.33 * Math.min(1, l * 1.6)) * rozpietosc), gora = Math.min(0.95, l + (0.08 + 0.3 * (1 - l)) * rozpietosc);
  for (let i = 0; i < ile; i++) { const t = ile < 2 ? 0 : (i - sr) / sr; if (Math.abs(t) < 1e-9) { o.push(barwa.toLowerCase()); continue; } const c = t < 0; o.push(zHsl(s < 0.04 ? (c ? 235 : 45) : ku(h, c ? 250 : 55, 26 * Math.abs(t) * chlod), clamp(s < 0.04 ? 0.06 * Math.abs(t) * chlod : s * (1 + (c ? 0.18 : -0.22) * Math.abs(t)), 0, 1), c ? l + (dol - l) * -t : l + (gora - l) * t)); } return o;
}
export function przesunBarwe(b, { h = 0, s = 1, l = 0 } = {}) { const [a, c, d] = hsl(b), n = zHsl((a + h + 360) % 360, c * s, d + l), al = rgba(b)[3]; return al < 255 ? n + al.toString(16).padStart(2, '0') : n; }
// ile barw, tyle barw: najbliższe sobie zlewają się, dopóki nie zostanie `ile`; częstsza wygrywa
export function uproscBarwy(s, id, ile = 16) {
  const k = kafel(s, id), rodzina = [k, ...(s.kafle || []).filter((q) => q.odmiana === id)], wszystkie = rodzina.flatMap((q) => warstwyKafla(q).map((x) => x.px || {})), l = Object.entries(k.barwy || {}), n = new Map(); for (const px of wszystkie) for (const t of Object.values(px)) for (const z of t) n.set(z, (n.get(z) || 0) + 1);
  let g = l.filter(([z]) => n.get(z)).map(([z, b]) => ({ z, c: rgba(b), n: n.get(z), kto: [z] })); if (g.length <= ile) return 0; const przed = g.length;
  const odl = (a, b) => { const r = (a[0] + b[0]) / 2; return (2 + r / 256) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (2 + (255 - r) / 256) * (a[2] - b[2]) ** 2; };
  while (g.length > ile) { let naj = null; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const d = odl(g[i].c, g[j].c) * Math.min(g[i].n, g[j].n); if (!naj || d < naj[0]) naj = [d, i, j]; } const [, i, j] = naj, [a, b] = g[i].n >= g[j].n ? [g[i], g[j]] : [g[j], g[i]]; a.n += b.n; a.kto.push(...b.kto); g = g.filter((q) => q !== b); }
  const na = new Map(g.flatMap((q) => q.kto.map((z) => [z, q.z]))); for (const px of wszystkie) for (const [y, t] of Object.entries(px)) { const w = [...t].map((z) => na.get(z) || z).join(''); if (w !== t) px[y] = w; } k.barwy = Object.fromEntries(l.filter(([z]) => g.some((q) => q.z === z))); return przed - g.length;
}
export const paleta = (s, k) => Object.entries(barwyKafla(s, k)).sort((a, b) => jasnosc(a[1]) - jasnosc(b[1])); // [[znak, barwa], …] od najciemniejszej
// paleta z pliku albo ze schowka: .hex (Lospec), .gpl (GIMP, Aseprite), .pal (JASC), zwykły tekst z barwami
export function paletaZTekstu(t) { const o = [], doda = (b) => { if (!o.includes(b)) o.push(b); }; for (const l of String(t).split(/\r?\n/)) { const hex = [...l.matchAll(/(?:^|[^0-9a-z])#?([0-9a-f]{6})(?![0-9a-z])/gi)]; if (hex.length) { for (const m of hex) doda('#' + m[1].toLowerCase()); continue; } const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s|$)/.exec(l); if (m && [m[1], m[2], m[3]].every((v) => +v < 256)) doda(barwaZ(+m[1], +m[2], +m[3])); } return o.slice(0, 256); }
export const paletaDoHex = (s, k) => paleta(s, k).map(([, b]) => b.slice(1, 7)).join('\n') + '\n';
