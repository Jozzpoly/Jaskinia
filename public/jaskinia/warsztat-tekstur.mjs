// Warsztat tekstur (25 XII 2026, Opus czatu): `import * as W from 'jaskinia/warsztat-tekstur'`. Wszystko, co przy kaflu `tekstury/1` umie ręka, a nie wymaga ekranu,
// więc agent robi to samo co człowiek w oknie „Tekstury”: warstwy, kształty, zaznaczenie, obroty, rampy barw i wzory z ziarnem.
// Jozz, 25 XII, 04:55: „nie wolno nam isć naiwnie jak w dotychczasowych narzedziach i edytorach, bedziemy budować profesionalne narzedzia na najwyzszej półce”.
//
// Każda funkcja zmieniająca bierze stan z p.zmien: p.zmien('Obrót', (s) => { … }). Nic tu nie wie o ekranie ani o domu.
import { PUSTY, TRYBY, MAPY, SPOKOJ, kafel, rozmiar, klucz, znak, rgba, barwaZ, jasnosc, barwyKafla, piksele, wiersz, warstwyKafla, maluj, mapa, znakBarwy, pierwszaZ, klatkiZ, malujaBarwami, kafelZ, mniejBarw, NAJWIECEJ_BARW } from './tekstury.mjs'; import { PEDZLE, rozsyp, labZ } from './pedzle.mjs';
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
function prosty(k) { const [w] = k.warstwy; if (k.warstwy.length === 1 && (w.moc == null || w.moc >= 100) && (!w.tryb || w.tryb === 'zwykla') && !w.ukryta && !w.zywa) { k.px = w.px || {}; delete k.warstwy; } }
// RGBA → wiersze znaków tego kafla; barwy, których nie miał, dochodzą
// nowe barwy dostają znaki za jednym razem: pytanie o każdą z osobna przepisywało paletę tyle razy, ile obraz ma barw
export function naZnaki(s, id, dane0, w, h) { const k0 = kafel(s, id), k = (k0.klatkaZ && kafel(s, k0.klatkaZ)) || k0, pal = { ...barwyKafla(s, k0) }, zn = new Map(), nowe = {}, px = {}; for (const [z, b] of Object.entries(pal)) if (!zn.has(b.toLowerCase())) zn.set(b.toLowerCase(), z);
  const { d: dane } = mniejBarw(dane0, Math.max(256, Math.min(NAJWIECEJ_BARW, 35000 - zn.size))), u = new Uint32Array(dane.buffer), na = new Map(); let n = 0; const daj = (i) => { const b = barwaZ(dane[i], dane[i + 1], dane[i + 2], dane[i + 3]); let z = zn.get(b); if (z === undefined) { while (znak(n) in pal) n++; z = znak(n); pal[z] = nowe[z] = b; zn.set(b, z); } return z; };
  for (let y = 0; y < h; y++) { let t = ''; for (let x = 0; x < w; x++) { const i = y * w + x; if (!dane[i * 4 + 3]) { t += PUSTY; continue; } let z = na.get(u[i]); if (z === undefined) na.set(u[i], (z = daj(i * 4))); t += z; } px[klucz(y)] = t; } if (n || Object.keys(nowe).length) k.barwy = { ...(k.barwy || {}), ...nowe }; return px; }
export function splaszcz(s, id) { const k = kafel(s, id); if (!maWarstwy(k)) return false; const [w, h] = rozmiar(s, k); k.px = naZnaki(s, id, piksele(s, k), w, h); delete k.warstwy; return true; }
export function scalWDol(s, id, wid) {
  const k = kafel(s, id), l = maWarstwy(k) ? k.warstwy : [], i = l.findIndex((x) => x.id === wid); if (i < 1) return null; const [w, h] = rozmiar(s, k), dol = l[i - 1], gora = l[i];
  dol.px = naZnaki(s, id, piksele(s, k, [{ ...dol, moc: 100, tryb: '', ukryta: 0 }, { ...gora, ukryta: 0 }]), w, h); delete dol.zywa; l.splice(i, 1); const z = dol.id; prosty(k); return maWarstwy(k) ? z : '';
}
/* ---------- klatki ----------
   Kolejność to kolejność kafli w zestawie, a klatka niesie swoje id ze sobą, więc agent, który ją właśnie maluje, trafia w nią i po przestawieniu. Wyjątkiem jest pierwsza: to zawsze sam kafel, bo pod jego id pytają gry.
   Gdy zmienia się pierwsza, przechodzą obrazy (z czasem `trwa`), a id zostają: kto pisze do pierwszej klatki albo do tej, która nią była, czyta zestaw jeszcze raz tuż przed zapisem. */
const OBRAZ = ['px', 'warstwy', 'wys', 'polysk', 'swiatlo', 'trwa'], wez = (k) => Object.fromEntries(OBRAZ.filter((n) => k[n] !== undefined).map((n) => [n, JSON.parse(JSON.stringify(k[n]))])), daj = (k, o) => { for (const n of OBRAZ) if (o[n] === undefined) delete k[n]; else k[n] = o[n]; };
export function nowaKlatka(s, id, { pusta = false, obraz = null } = {}) { // za klatką `id`: jej kopia, czysta albo z podanym obrazem
  const k = kafel(s, id); if (!k) return null; const w = pierwszaZ(s, id), wz = kafel(s, w), [sz, wy] = rozmiar(s, wz); let n = 2; while (kafel(s, w + '-k' + n)) n++; const nowa = { id: w + '-k' + n, nazwa: (wz.nazwa || w) + ', klatka ' + (klatkiZ(s, w).length + 1), w: sz, h: wy, klatkaZ: w, ...(obraz || (pusta ? { px: {} } : { ...wez(k), trwa: undefined })) }; if (nowa.trwa === undefined) delete nowa.trwa; // kopia stoi jeden takt: długie stanie to cecha tamtej klatki
  const l = klatkiZ(s, w), po = l.indexOf(id), za = kafel(s, l[po]); s.kafle.splice(s.kafle.indexOf(za) + 1, 0, nowa); return nowa.id;
}
const zaKafel = (s, id, za) => { const [k] = s.kafle.splice(s.kafle.indexOf(kafel(s, id)), 1); s.kafle.splice(s.kafle.indexOf(kafel(s, za)) + 1, 0, k); }, zamien = (s, a, b) => { const x = wez(kafel(s, a)), y = wez(kafel(s, b)); daj(kafel(s, a), y); daj(kafel(s, b), x); };
export function przestawKlatke(s, id, na) { // na które miejsce; oddaje id, pod którym ten obraz teraz stoi
  const l = klatkiZ(s, id), z = l.indexOf(id), d = Math.min(l.length - 1, Math.max(0, na)); if (z < 0 || z === d) return id;
  if (d === 0) { zamien(s, l[0], id); zaKafel(s, id, l[0]); return l[0]; } if (z === 0) { zamien(s, l[0], l[1]); if (d > 1) zaKafel(s, l[1], l[d]); return l[1]; } zaKafel(s, id, z < d ? l[d] : l[d - 1]); return id;
}
export function usunKlatke(s, id) { const l = klatkiZ(s, id), i = l.indexOf(id); if (l.length < 2 || i < 0) return null; if (!i) daj(kafel(s, id), wez(kafel(s, l[1]))); s.kafle.splice(s.kafle.indexOf(kafel(s, l[i || 1])), 1); return i ? l[i + 1] || l[i - 1] : id; } // oddaje tę, która weszła na jej miejsce
export function powielKafel(s, id, { odmiana = false } = {}) { // z całym ruchem: `id` to pierwsza klatka albo którakolwiek; oddaje id nowego. Odmiana maluje barwami wzoru, osobny dostaje własne
  const w = pierwszaZ(s, id), z = kafel(s, w), wzor = z.odmiana || w, b = odmiana ? wzor : w; let n = b; for (let j = 2; kafel(s, n); j++) n = b + '-' + j;
  const kop = JSON.parse(JSON.stringify(z)), nazwa = odmiana ? (kafel(s, wzor).nazwa || wzor) + ' ' + ((s.kafle || []).filter((k) => k.id === wzor || k.odmiana === wzor).length + 1) : (z.nazwa || w) + ' 2', nowe = [{ ...kop, id: n, nazwa, ...(odmiana ? { odmiana: wzor, barwy: z.odmiana ? kop.barwy : {} } : { barwy: barwyKafla(s, z) }) }]; if (!odmiana) { delete nowe[0].odmiana; for (const l of nowe[0].warstwy || []) if (l.zywa) delete l.zywa.g; } /* osobny kafel zmienia swoje błoto sam */
  klatkiZ(s, w).slice(1).forEach((q, j) => { const k = JSON.parse(JSON.stringify(kafel(s, q))); nowe.push({ ...k, id: n + '-k' + (j + 2), nazwa: nazwa + ', klatka ' + (j + 2), klatkaZ: n }); });
  const rodz = (s.kafle || []).findLastIndex((k) => (odmiana ? k.id === wzor || k.odmiana === wzor || malujaBarwami(s, wzor).includes(k) : klatkiZ(s, w).includes(k.id))); s.kafle.splice(rodz + 1, 0, ...nowe); return n;
}
// kafel `t` ułożony z kawałków kafla `z`: S mówi, z którego miejsca wziąć każdy piksel ('jaskinia/pedzle', wiecejTakich), więc warstwy i mapy przechodzą razem
export function przepiszZ(t, z, S, w, h) {
  const uloz = (px, puste) => { const r = Array.from({ length: h }, (_, y) => [...String((px || {})[klucz(y)] || '').padEnd(w, puste)]); return Object.fromEntries(r.map((_, y) => [klucz(y), Array.from({ length: w }, (_q, x) => { const q = S[y * w + x]; return r[Math.floor(q / w)][q % w]; }).join('')])); };
  if (maWarstwy(z)) { delete t.px; t.warstwy = z.warstwy.map((l) => ({ ...JSON.parse(JSON.stringify(l)), px: uloz(l.px, PUSTY) })); } else { delete t.warstwy; t.px = uloz(z.px, PUSTY); } for (const m of Object.keys(MAPY)) if (z[m]) t[m] = uloz(z[m], SPOKOJ[m].toString(16)); else delete t[m]; return t;
}
// obraz kafla `z` ułożony od nowa w innej wielkości: `S` mówi, z którego piksela wziąć każdy nowy (-1: pusto). Warstwy, maski i mapy idą razem ('jaskinia/blockbench', rozdzielSciany)
export function przelozKafel(z, S, w0, w, h) {
  const uloz = (px, puste) => { const r = new Map(), wez = (q) => { const y = Math.floor(q / w0); let t = r.get(y); if (t === undefined) r.set(y, (t = String((px || {})[klucz(y)] || '').padEnd(w0, puste))); return t[q % w0]; }; return Object.fromEntries(Array.from({ length: h }, (_, y) => { let t = ''; for (let x = 0; x < w; x++) { const q = S[y * w + x]; t += q < 0 ? puste : wez(q); } return [klucz(y), t]; })); };
  const t = JSON.parse(JSON.stringify(z)); t.w = w; t.h = h; if (maWarstwy(t)) for (const l of t.warstwy) { l.px = uloz(l.px, PUSTY); if (l.zywa && l.zywa.maska) l.zywa.maska = uloz(l.zywa.maska, '.'); } else t.px = uloz(t.px, PUSTY); for (const m of Object.keys(MAPY)) if (t[m]) t[m] = uloz(t[m], SPOKOJ[m].toString(16)); return t;
}
// kafel ze wszystkim, co jest jego: klatkami, a gdy to wzór, jego odmiany zostają i pierwsza z nich przejmuje barwy
export function usunKafel(s, id) {
  const w = pierwszaZ(s, id), z = kafel(s, w); if (!z) return; const kl = new Set(klatkiZ(s, w)), dz = s.kafle.filter((q) => q.odmiana === w);
  if (dz.length) { const n = dz[0]; n.barwy = { ...z.barwy, ...n.barwy }; delete n.odmiana; for (const q of dz.slice(1)) q.odmiana = n.id; } for (let i = s.kafle.length - 1; i >= 0; i--) if (kl.has(s.kafle[i].id)) s.kafle.splice(i, 1);
}
const kawalek = (px, od, ile) => Object.fromEntries(Object.entries(px || {}).map(([y, t]) => [Number(y) - od, t]).filter(([y]) => y >= 0 && y < ile).map(([y, t]) => [klucz(y), t]));
// obraz z klatkami jedna pod drugą (albo obok siebie: `wBok`) → pierwsza zostaje pod tym id, reszta staje za nią
export function tnijNaKlatki(s, id, ile, { wBok = false } = {}) {
  const k = kafel(s, id); if (!k || k.klatkaZ || klatkiZ(s, id).length > 1) return 0; const [w, h] = rozmiar(s, k), wk = wBok ? w / ile : w, hk = wBok ? h : h / ile; if (!(ile > 1) || !Number.isInteger(wk) || !Number.isInteger(hk)) return 0;
  const kaw = wBok ? (px, i) => Object.fromEntries(Object.entries(px || {}).map(([y, t]) => [y, t.slice(i * wk, (i + 1) * wk)])) : (px, i) => kawalek(px, i * hk, hk);
  const o = Array.from({ length: ile }, (_, i) => ({ ...(k.warstwy ? { warstwy: k.warstwy.map((l) => ({ ...l, px: kaw(l.px, i) })) } : { px: kaw(k.px, i) }), ...Object.fromEntries(['wys', 'polysk', 'swiatlo'].filter((n) => k[n]).map((n) => [n, kaw(k[n], i)])) }));
  k.w = wk; k.h = hk; daj(k, o[0]); let po = id; for (let i = 1; i < ile; i++) po = nowaKlatka(s, po, { obraz: o[i] }); return ile;
}
export const wierszNa = (s, k, wid, y) => wiersz(s, k, y, warstwa(k, wid));
// barwy, których nie używa ani ten kafel, ani jego odmiany i klatki
export function zbedneBarwy(s, id) { const k = kafel(s, id), uzyte = new Set(); for (const q of malujaBarwami(s, id)) for (const l of warstwyKafla(q)) for (const t of Object.values(l.px || {})) for (const z of t) uzyte.add(z); return Object.keys(k.barwy || {}).filter((z) => !uzyte.has(z)); }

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
// Kawałek pod maską: do niesienia, schowka i obrotu. { x, y, w, h, t: [wiersze], b: { znak: barwa }, m: [wiersze 0/1: co do niego należy], mapy: { wys: [wiersze], … } }; poza maską „.”.
// Mapy idą z kawałkiem, gdy kafel nie ma warstw: deska przesuwa się razem ze swoją wypukłością. Z warstwami mapy należą do całego kafla i zostają.
export function wytnij(s, k, wid, m) {
  const [w, h] = rozmiar(s, k), o = m ? maskaObrys(m, w, h) : { x: 0, y: 0, w, h }; if (!o) return null; const pal = barwyKafla(s, k), b = {}, t = [], nal = [], mapy = {}, moje = maWarstwy(k) ? [] : Object.keys(MAPY).filter((n) => k[n]);
  for (const n of moje) mapy[n] = []; const w1 = (x, y) => !m || !!m[y * w + x];
  for (let y = o.y; y < o.y + o.h; y++) { const r = wierszNa(s, k, wid, y); let q = '', u = ''; for (let x = o.x; x < o.x + o.w; x++) { const z = w1(x, y) ? r[x] : PUSTY; q += z; u += w1(x, y) ? '1' : '0'; if (z !== PUSTY && pal[z]) b[z] = pal[z]; } t.push(q); nal.push(u); for (const n of moje) { const v = mapa(s, k, n); let c = ''; for (let x = o.x; x < o.x + o.w; x++) c += v[y * w + x].toString(16); mapy[n].push(c); } }
  return { ...o, t, b, m: nal, mapy };
}
const odw = (r) => [...r].reverse().join(''), kol = (t, x) => t.map((r) => [...r][x]).join('');
const NA_BOK = { poziomo: (t) => t.map(odw), pionowo: (t) => t.slice().reverse(), wPrawo: (t, w) => Array.from({ length: w }, (_, x) => odw(kol(t, x))), wLewo: (t, w) => Array.from({ length: w }, (_, x) => kol(t, w - 1 - x)) };
const kazdy = (c, f) => ({ ...c, t: f(c.t), m: f(c.m), mapy: Object.fromEntries(Object.entries(c.mapy || {}).map(([n, t]) => [n, f(t)])) });
export function obroc(c, jak) { const f = NA_BOK[jak], bok = jak === 'wPrawo' || jak === 'wLewo'; if (!f) return c; const n = { ...kazdy(c, (t) => f(t, c.w)), w: bok ? c.h : c.w, h: bok ? c.w : c.h }; return { ...n, x: Math.round(c.x + (c.w - n.w) / 2), y: Math.round(c.y + (c.h - n.h) / 2) }; } // wokół swojego środka
export function skaluj(c, w, h) { return { ...kazdy(c, (t) => Array.from({ length: h }, (_, y) => { const r = [...t[Math.floor(((y + 0.5) * c.h) / h)]]; return Array.from({ length: w }, (_v, x) => r[Math.floor(((x + 0.5) * c.w) / w)]).join(''); })), w, h }; }
// Kawałek w miejsce x, y. Oddaje, co było pod nim: { px: [[x, y, znak]], mapy: { wys: [[x, y, v]] } }; `odloz` kładzie to z powrotem, więc niesiony drugi raz niczego nie zamazuje.
export function poloz(s, id, wid, c, x, y) {
  const k = kafel(s, id), [w, h] = rozmiar(s, k), pod = { px: [], mapy: {} }, l = [], na = {}, wys = Object.fromEntries(Object.keys(c.mapy || {}).map((n) => [n, []])), stare = Object.fromEntries(Object.keys(wys).map((n) => [n, mapa(s, k, n)])), wiersze = new Map();
  for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) { if (c.m[j][i] !== '1') continue; const a = zaw(x + i, w), b = zaw(y + j, h); for (const n of Object.keys(wys)) { (pod.mapy[n] = pod.mapy[n] || []).push([a, b, stare[n] ? stare[n][b * w + a] : SPOKOJ[n]]); wys[n].push([a, b, parseInt(c.mapy[n][j][i], 16)]); } const z = [...c.t[j]][i]; if (z === PUSTY) continue; if (!wiersze.has(b)) wiersze.set(b, [...wierszNa(s, k, wid, b)]); pod.px.push([a, b, wiersze.get(b)[a]]); if (!(z in na)) na[z] = c.b[z] ? znakBarwy(s, id, c.b[z]) : z; l.push([a, b, na[z]]); }
  maluj(s, id, l, wid); for (const [n, p] of Object.entries(wys)) wpiszMape(s, id, n, p); return pod;
}
export function odloz(s, id, wid, pod) { maluj(s, id, pod.px, wid); for (const [n, p] of Object.entries(pod.mapy)) wpiszMape(s, id, n, p); }
export function wymaz(s, id, wid, m, czym = PUSTY) { const [w, h] = rozmiar(s, kafel(s, id)), l = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!m || m[y * w + x]) l.push([x, y, czym]); return maluj(s, id, l, wid); }
export const maskaKawalka = (c, x, y, w, h) => { const l = []; for (let j = 0; j < c.h; j++) for (let i = 0; i < c.w; i++) if (c.m[j][i] === '1') l.push([zaw(x + i, w), zaw(y + j, h)]); return maskaZ(l, w, h); };
// Cały kafel naraz: wszystkie warstwy i mapy. `jak`: obrót albo odbicie, albo [dx, dy]: przesunięcie z zawinięciem
export function calyKafel(s, id, jak) {
  const k = kafel(s, id), [w, h] = rozmiar(s, k); if ((jak === 'wPrawo' || jak === 'wLewo') && w !== h) return false; const f = Array.isArray(jak) ? (t) => Array.from({ length: h }, (_, y) => { const r = [...t[zaw(y - jak[1], h)]], d = zaw(jak[0], w); return d ? [...r.slice(-d), ...r.slice(0, -d)].join('') : r.join(''); }) : (t) => NA_BOK[jak](t, w);
  const zmien = (px, pusty) => { const n = f(Array.from({ length: h }, (_, y) => String((px || {})[klucz(y)] || '').padEnd(w, pusty).slice(0, w))), o = {}; n.forEach((t, y) => { o[klucz(y)] = t; }); return o; }; for (const l of maWarstwy(k) ? k.warstwy : [k]) { l.px = zmien(l.px, PUSTY); if (l.zywa && l.zywa.maska) l.zywa.maska = zmien(l.zywa.maska, '.'); } for (const n of Object.keys(MAPY)) if (k[n]) k[n] = zmien(k[n], SPOKOJ[n].toString(16)); return true;
}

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
  const k = kafel(s, id), rodzina = malujaBarwami(s, id), wszystkie = rodzina.flatMap((q) => warstwyKafla(q).map((x) => x.px || {})), l = Object.entries(k.barwy || {}), n = new Map(); for (const px of wszystkie) for (const t of Object.values(px)) for (const z of t) n.set(z, (n.get(z) || 0) + 1);
  let g = l.filter(([z]) => n.get(z)).map(([z, b]) => ({ z, c: rgba(b), n: n.get(z), kto: [z] })); if (g.length <= ile) return 0; const przed = g.length;
  const odl = (a, b) => { const r = (a[0] + b[0]) / 2; return (2 + r / 256) * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + (2 + (255 - r) / 256) * (a[2] - b[2]) ** 2; };
  while (g.length > ile) { let naj = null; for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const d = odl(g[i].c, g[j].c) * Math.min(g[i].n, g[j].n); if (!naj || d < naj[0]) naj = [d, i, j]; } const [, i, j] = naj, [a, b] = g[i].n >= g[j].n ? [g[i], g[j]] : [g[j], g[i]]; a.n += b.n; a.kto.push(...b.kto); g = g.filter((q) => q !== b); }
  const na = new Map(g.flatMap((q) => q.kto.map((z) => [z, q.z]))); for (const px of wszystkie) for (const [y, t] of Object.entries(px)) { const w = [...t].map((z) => na.get(z) || z).join(''); if (w !== t) px[y] = w; } k.barwy = Object.fromEntries(l.filter(([z]) => g.some((q) => q.z === z))); return przed - g.length;
}
// Kafel z dużego obrazka (27 XII 2026, Opus Code): zrzut albo zdjęcie to nie arkusz, a pocięty dawał 96 kafli. Środek obrazka schodzi do kwadratu, każdy piksel jest średnią swojego pola w świetle liniowym
// (średnia z zapisanych liczb gasi jasne plamy), a barw zostaje tyle, ile da się objąć okiem i przemalować ręką: grupy liczy się odległością dla oka (OKLab), od najdalszych sobie, więc mały jaskrawy szczegół nie ginie w tle.
const LIN = Float32Array.from({ length: 256 }, (_, v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4)), zLin = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
export function zObrazu(d, w, h, { bok = 64, ile = 16, id = 'obraz', nazwa = 'Z obrazka' } = {}) {
  const k = Math.min(w, h), x0 = (w - k) >> 1, y0 = (h - k) >> 1, pkt = [];
  for (let y = 0; y < bok; y++) for (let x = 0; x < bok; x++) { const xa = x0 + Math.floor((x * k) / bok), xb = Math.max(xa + 1, x0 + Math.floor(((x + 1) * k) / bok)), ya = y0 + Math.floor((y * k) / bok), yb = Math.max(ya + 1, y0 + Math.floor(((y + 1) * k) / bok)), s = [0, 0, 0]; let n = 0, a = 0;
    for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) { const q = (j * w + i) * 4, p = d[q + 3] / 255; for (let c = 0; c < 3; c++) s[c] += LIN[d[q + c]] * p; a += p; n++; }
    if (a / n >= 0.5) { const c = s.map((v) => v / a); pkt.push({ i: (y * bok + x) * 4, c, o: labZ(c), g: 0 }); } }
  const o = new Uint8ClampedArray(bok * bok * 4), odl = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (!pkt.length) return kafelZ(o, bok, bok, { id, nazwa });
  const sr = [pkt[pkt.length >> 1].o], dal = pkt.map((p) => odl(p.o, sr[0])); while (sr.length < ile) { let j = 0; for (let i = 1; i < dal.length; i++) if (dal[i] > dal[j]) j = i; if (dal[j] < 1e-5) break; sr.push(pkt[j].o); for (let i = 0; i < pkt.length; i++) dal[i] = Math.min(dal[i], odl(pkt[i].o, pkt[j].o)); }
  let gr = []; for (let r = 0; r < 12; r++) { gr = sr.map(() => [0, 0, 0, 0, 0, 0, 0]); for (const p of pkt) { let g = 0, naj = Infinity; for (let q = 0; q < sr.length; q++) { const v = odl(p.o, sr[q]); if (v < naj) { naj = v; g = q; } } p.g = g; const s = gr[g]; for (let c = 0; c < 3; c++) { s[c] += p.o[c]; s[c + 3] += p.c[c]; } s[6]++; } gr.forEach((s, q) => { if (s[6]) sr[q] = [s[0] / s[6], s[1] / s[6], s[2] / s[6]]; }); }
  for (const p of pkt) { const s = gr[p.g]; for (let c = 0; c < 3; c++) o[p.i + c] = zLin(s[c + 3] / s[6]); o[p.i + 3] = 255; } return kafelZ(o, bok, bok, { id, nazwa });
}

const POSORTOWANE = new WeakMap(); export const paleta = (s, k) => { const p = barwyKafla(s, k), jest = POSORTOWANE.get(p); if (jest) return jest.slice(); const l = Object.entries(p).map((e) => [e, jasnosc(e[1])]).sort((a, b) => a[1] - b[1]).map((e) => e[0]); if (Object.isFrozen(p)) POSORTOWANE.set(p, l.slice()); return l; }; // [[znak, barwa], …] od najciemniejszej
// paleta z pliku albo ze schowka: .hex (Lospec), .gpl (GIMP, Aseprite), .pal (JASC), zwykły tekst z barwami
export function paletaZTekstu(t) { const o = [], doda = (b) => { if (!o.includes(b)) o.push(b); }; for (const l of String(t).split(/\r?\n/)) { const hex = [...l.matchAll(/(?:^|[^0-9a-z])#?([0-9a-f]{6})(?![0-9a-z])/gi)]; if (hex.length) { for (const m of hex) doda('#' + m[1].toLowerCase()); continue; } const m = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?:\s|$)/.exec(l); if (m && [m[1], m[2], m[3]].every((v) => +v < 256)) doda(barwaZ(+m[1], +m[2], +m[3])); } return o.slice(0, 256); }
export const paletaDoHex = (s, k) => paleta(s, k).map(([, b]) => b.slice(1, 7)).join('\n') + '\n';

/* ---------- przepisy: od czego zacząć ----------
   Kafel, na którym jest już co psuć. Każdy przepis maluje tony (0 to najciemniejszy) i od razu wypukłość, a barwy bierze z rampy, więc ta sama cegła bywa czerwona, szara i zielona.
   Ten sam numer losu daje zawsze ten sam kafel, inny daje inny egzemplarz tego samego materiału. Potem to są zwykłe piksele. */
const losuj = (z) => { let s = (z * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// gładki szum, który zawija się na brzegu kafla; `n` komórek na bok
const szum = (l, B, nx, ny = nx) => { const g = Array.from({ length: nx * ny }, l), f = (t) => t * t * (3 - 2 * t); return (x, y) => { const u = (zaw(x, B) / B) * nx, v = (zaw(y, B) / B) * ny, i = Math.floor(u), j = Math.floor(v), a = f(u - i), b = f(v - j), q = (p, r) => g[zaw(r, ny) * nx + zaw(p, nx)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
const dal = (a, b, B) => { let d = a - b; if (d > B / 2) d -= B; if (d < -B / 2) d += B; return d; };
class Plansza {
  constructor(B, l) { this.B = B; this.l = l; this.t = new Int16Array(B * B); this.h = new Uint8Array(B * B).fill(7); this.po = null; this.sw = null; this.pusty = null; }
  i(x, y) { return zaw(Math.round(y), this.B) * this.B + zaw(Math.round(x), this.B); }
  p(x, y, t, h) { const i = this.i(x, y); if (t !== null) this.t[i] = t; if (h !== undefined) this.h[i] = clamp(h, 0, 15); } // ton i wysokość
  o(x, y, dt, dh = 0) { const i = this.i(x, y); this.t[i] += dt; this.h[i] = clamp(this.h[i] + dh, 0, 15); } // o ton jaśniej albo ciemniej
  co(f) { for (let y = 0; y < this.B; y++) for (let x = 0; x < this.B; x++) { const r = f(x, y); if (r) this.p(x, y, r[0], r[1]); } }
  polysk(v) { this.po = new Uint8Array(this.B * this.B).fill(v); return this.po; } swiatlo() { this.sw = new Uint8Array(this.B * this.B); return this.sw; } dziury() { this.pusty = new Uint8Array(this.B * this.B); return this.pusty; }
}
// kamienie: najbliższy środek, odległość od granicy i strona, na którą patrzy ściana
const komorki = (p, sr, kx = 1, ky = 1) => (x, y) => { let a = null, b = null; for (const s of sr) { const dx = dal(x + 0.5, s[0], p.B), dy = dal(y + 0.5, s[1], p.B), d = Math.hypot(dx * kx, dy * ky); if (!a || d < a.d) { b = a; a = { d, dx, dy, s }; } else if (!b || d < b.d) b = { d, dx, dy, s }; } return { ...a, brzeg: (b ? b.d : 99) - a.d }; };
export const PRZEPISY = {
  deski: { nazwa: 'Deski', barwa: '#8f6139', ile: 7, chlod: 0.45, roz: 0.72, f(p) {
    const { B, l } = p, n = Math.max(2, Math.round(B / 8)), d = B / n; let ost = -1; for (let j = 0; j < n; j++) {
      const y0 = Math.round(j * d), wys = Math.round((j + 1) * d) - y0; let ton; do ton = 2 + Math.floor(l() * 3); while (ton === ost && n > 2); ost = ton; const sz = Math.floor(l() * B), g = szum(l, B, 3, 1), sz2 = B >= 48 ? zaw(sz + Math.round(B / 2) + Math.floor(l() * 6), B) : -1;
      for (let y = 0; y < wys; y++) for (let x = 0; x < B; x++) p.p(x, y0 + y, y === wys - 1 ? 0 : y === 0 ? ton + 1 : y === wys - 2 ? ton - 1 : ton + (g(x, 0) > 0.66 && y > 1 ? 1 : 0), y === wys - 1 ? 1 : y === 0 || y === wys - 2 ? 7 : 8);
      for (let s = 0; s < Math.round(B / 6); s++) { const y = 1 + Math.floor(l() * Math.max(1, wys - 3)), x = Math.floor(l() * B), dl = Math.round(B * (0.1 + l() * 0.34)), t = l() > 0.42 ? -1 : 1; let yy = y; for (let i = 0; i < dl; i++) { if (l() > 0.9) yy = clamp(yy + (l() > 0.5 ? 1 : -1), 1, wys - 3); p.p(x + i, y0 + yy, ton + t, t < 0 ? 7 : 8); } } // słoje
      if (l() > 0.55 && wys > 5) { const x = Math.floor(l() * B), y = y0 + 2 + Math.floor(l() * Math.max(1, wys - 5)); for (const [a, b, t] of [[0, 0, 0], [1, 0, 1], [-1, 0, ton - 1], [2, 0, ton - 1], [0, -1, ton - 1], [1, -1, ton - 1], [0, 1, ton - 1], [1, 1, ton - 1]]) p.p(x + a, y + b, t, t < 2 ? 6 : 8); } // sęk
      for (const q of [sz, sz2]) if (q >= 0) { for (let y = 0; y < wys - 1; y++) { p.p(q, y0 + y, 0, 2); p.p(q + 1, y0 + y, ton + 1, 8); } if (wys > 4) for (const x of [q - 2, q + 3]) { p.p(x, y0 + Math.floor(wys / 2) - 1, 0, 10); p.p(x, y0 + Math.floor(wys / 2) - 2, 6, 10); } } // styk i gwoździe
    } } },
  cegla: { nazwa: 'Cegła', barwa: '#a4553f', ile: 7, roz: 0.72, dodatki: ['#8f877c', '#6f685f'], f(p) {
    const { B, l } = p, r = Math.max(2, Math.round(B / 8)), wy = B / r, sz = B / Math.max(2, Math.round(B / 16)) , pl = szum(l, B, 6); for (let j = 0; j < r; j++) for (let i = 0; i < Math.round(B / sz); i++) {
      const x0 = Math.round(i * sz + (j % 2) * sz / 2), y0 = Math.round(j * wy), w = Math.round(sz) - 1, h = Math.round((j + 1) * wy) - y0 - 1, ton = l() > 0.84 ? 2 : 3 + Math.floor(l() * 1.4);
      for (let y = 0; y <= h; y++) for (let x = 0; x <= w; x++) { if (x === w || y === h) { p.p(x0 + x, y0 + y, 100 + (y === h || pl(x0 + x, y0 + y) > 0.5 ? 1 : 0), 3); continue; } const n = pl(x0 + x, y0 + y); let t = ton + (n > 0.68 ? 1 : n < 0.3 ? -1 : 0), g = 9; if (y === 0) { t = ton + 2; g = 8; } else if (x === 0) { t = ton + 1; g = 8; } else if (y === h - 1) { t = ton - 1; g = 8; } else if (x === w - 1) t = ton - 1; p.p(x0 + x, y0 + y, t, g); }
      for (let s = 0; s < 3; s++) { const x = x0 + 2 + Math.floor(l() * (w - 4)), y = y0 + 1 + Math.floor(l() * Math.max(1, h - 2)); p.p(x, y, ton - 2, 7); if (l() > 0.5) p.p(x + 1, y, ton - 1, 8); } if (l() > 0.7) { p.p(x0, y0, 100, 5); p.p(x0 + 1, y0, ton, 7); } // wyszczerbiony róg
    } } },
  kamien: { nazwa: 'Mur z kamienia', barwa: '#7f8080', ile: 7, f(p) {
    const { B, l } = p, r = Math.round(B / 8), c = Math.round(B / 10.7), sr = []; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) sr.push([(i + (j % 2) * 0.5 + 0.5) * B / c + (l() - 0.5) * 3.4, (j + 0.5) * B / r + (l() - 0.5) * 2.6, l(), l()]); const q = komorki(p, sr, 0.78, 1.1), n = szum(l, B, 8), m = szum(l, B, 16);
    p.co((x, y) => { const k = q(x, y), ton = 2 + Math.floor(k.s[2] * 3); if (k.brzeg < 1.1) return [n(x, y) > 0.55 ? 1 : 0, 2]; const gora = -(k.dy * 1.15 + k.dx * 0.5); let t = ton + (k.brzeg < 2.5 ? (gora > 0.8 ? 2 : gora < -0.8 ? -1 : 0) : 0), h = k.brzeg < 2.2 ? 7 : k.brzeg < 3.6 ? 9 : 10; if (k.brzeg >= 2.5) { const v = m(x, y) * 0.6 + n(x, y) * 0.4; t += v > 0.62 ? 1 : v < 0.34 ? -1 : 0; if (v < 0.24) h--; } return [t, h]; });
    for (let i = 0; i < B / 8; i++) { let x = l() * B, y = l() * B; for (let a = 0; a < 3 + l() * 4; a++) { p.o(x, y, -1, -2); p.o(x + 1, y, 0); x += l() > 0.4 ? 1 : 0; y += l() > 0.45 ? 1 : 0; } } } }, // rysy
  bruk: { nazwa: 'Bruk', barwa: '#74747a', ile: 7, f(p) {
    const { B, l } = p, c = Math.round(B / 6.4), sr = []; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) sr.push([(i + (j % 2) * 0.5 + 0.5) * B / c + (l() - 0.5) * 1.8, (j + 0.5) * B / c + (l() - 0.5) * 1.6, l()]); const q = komorki(p, sr), n = szum(l, B, 11);
    p.co((x, y) => { const k = q(x, y); if (k.brzeg < 1.15) return [n(x, y) > 0.6 ? 1 : 0, 2]; const gora = -(k.dy + k.dx * 0.6), kop = clamp(k.brzeg / 3.4, 0, 1); return [clamp(Math.round(2 + k.s[2] * 1.6 + gora * 0.62 + (n(x, y) - 0.5) * 1.6), 1, 6), Math.round(5 + kop * 6)]; }); } },
  plytki: { nazwa: 'Płytki', barwa: '#b9b2a2', ile: 6, roz: 0.7, f(p) {
    const { B, l } = p, n = Math.max(1, Math.round(B / 16)), d = B / n, s = szum(l, B, 5), v = szum(l, B, 9); p.polysk(9); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const ton = l() > 0.8 ? 2 : 3; for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) { const X = i * d + x, Y = j * d + y; if (x === d - 1 || y === d - 1) { p.p(X, Y, 0, 3); p.po[p.i(X, Y)] = 0; continue; } let t = ton + (s(X, Y) > 0.64 ? 1 : 0), h = 9; if (y === 0 || x === 0) { t = 5; h = 8; } else if (y === d - 2 || x === d - 2) { t = ton - 1; h = 8; } else if (Math.abs(v(X, Y) - 0.5) < 0.045) { t = ton - 1; } p.p(X, Y, t, h); } } } },
  blacha: { nazwa: 'Blacha z nitami', barwa: '#6d7780', ile: 7, f(p) {
    const { B, l } = p, g = szum(l, B, 2, B), s = szum(l, B, 4); p.polysk(10); p.co((x, y) => { const v = g(x, y) * 0.55 + s(x, y) * 0.45; return [3 + (v > 0.6 ? 1 : v < 0.36 ? -1 : 0), 8]; });
    for (let i = 0; i < B; i++) { p.p(i, B - 1, 0, 3); p.p(B - 1, i, 0, 3); p.p(i, 0, 5, 9); p.p(0, i, 5, 9); p.p(i, B - 2, 1, 7); p.p(B - 2, i, 1, 7); } const kr = Math.max(8, Math.round(B / 4)), nit = (x, y) => { for (const [a, b, t, h] of [[0, 0, 6, 12], [1, 0, 4, 12], [0, 1, 4, 12], [1, 1, 2, 11], [2, 0, 1, 8], [2, 1, 1, 8], [0, 2, 1, 8], [1, 2, 1, 8], [2, 2, 1, 8]]) p.p(x + a, y + b, t, h); };
    for (let i = 3; i < B - 4; i += kr) { nit(i, 3); nit(i, B - 7); if (i > 3 && i < B - 8) { nit(3, i); nit(B - 7, i); } } for (let i = 0; i < 4; i++) { let x = 6 + l() * (B - 14), y = 7 + l() * (B - 16); for (let a = 0; a < 4 + l() * 7; a++) { p.p(x, y, 5); p.p(x, y + 1, 2, 7); x += 1; if (l() > 0.72) y += 1; } } } },
  krata: { nazwa: 'Krata', barwa: '#5f6871', ile: 6, f(p) { const { B } = p, d = B / Math.max(2, Math.round(B / 8)), dz = p.dziury(); p.polysk(8); p.co((x, y) => { const a = x % d, b = y % d; if (a >= 3 && b >= 3) { dz[y * B + x] = 1; return [0, 0]; } if (b < 3 && a < 3) return [a === 1 && b === 1 ? 5 : a + b < 2 ? 4 : 2, 10]; return b < 3 ? [[4, 3, 1][Math.floor(b)], 9] : [[4, 2, 1][Math.floor(a)], 8]; }); } },
  darn: { nazwa: 'Darń', barwa: '#5f8a3a', ile: 7, chlod: 0.5, roz: 0.72, f(p) { // tymi samymi pędzlami, które ma pod ręką: źdźbła, a na nich kępy. Kwiatka tu nie ma: jeden na kaflu powtarza się co metr i widać tylko jego
    const { B, l } = p, los = 1 + Math.floor(l() * 1e6), u = { w: B, h: B, kat: -1.25, wachlarz: 0.3 }; p.co(() => [3, 7]); for (const [n, o] of [['zdzbla', { los, duzy: 4, gestosc: 75 }], ['kepka', { los: los + 7, duzy: 6, gestosc: 24 }]]) for (const [x, y, t, h] of rozsyp(PEDZLE[n], { ...u, ...o })) p.p(x, y, 3 + t, 7 + h); } },
  ziemia: { nazwa: 'Ziemia', barwa: '#6b4f3a', ile: 6, dodatki: ['#9a8f82', '#6f675f'], f(p) {
    const { B, l } = p, n = szum(l, B, 7), m = szum(l, B, 13); p.co((x, y) => { const v = n(x, y) * 0.6 + m(x, y) * 0.4; return [2 + (v > 0.62 ? 1 : v < 0.38 ? -1 : 0), v > 0.62 ? 8 : v < 0.38 ? 5 : 7]; });
    for (let i = 0; i < B * B / 26; i++) { const x = l() * B, y = l() * B, w = 1 + Math.floor(l() * 2); for (let a = 0; a <= w; a++) { p.o(x + a, y, 1, 1); p.o(x + a, y + 1, -1, -1); } } for (let i = 0; i < B / 4.5; i++) { const x = l() * B, y = l() * B; p.p(x, y, 100, 11); p.p(x + 1, y, 100, 11); p.p(x, y + 1, 101, 10); p.p(x + 1, y + 1, 101, 10); if (l() > 0.5) { p.p(x + 2, y, 101, 10); p.p(x + 2, y + 1, 101, 9); } p.p(x, y + 2, 0, 4); p.p(x + 1, y + 2, 0, 4); } } },
  piasek: { nazwa: 'Piasek', barwa: '#d0b581', ile: 6, chlod: 0.35, roz: 0.42, f(p) { const { B, l } = p, n = szum(l, B, 3), m = szum(l, B, 12), k = Math.round(B / 8); p.co((x, y) => { const f = Math.sin(((y + (n(x, y) - 0.5) * 9) / B) * Math.PI * 2 * k), v = m(x, y); return [clamp(Math.round(2.4 + f * 1.15 + (v - 0.5) * 1.5), 1, 5), Math.round(7.5 + f * 2.2)]; }); for (let i = 0; i < B / 3; i++) p.o(l() * B, l() * B, l() > 0.5 ? 1 : -1); } },
  snieg: { nazwa: 'Śnieg', barwa: '#d3dfec', ile: 6, chlod: 0.2, roz: 0.6, f(p) { const { B, l } = p, n = szum(l, B, 4), m = szum(l, B, 9), v = (x, y) => n(x, y) * 0.72 + m(x, y) * 0.28; p.polysk(3); p.co((x, y) => { const g = v(x, y) - v(x + 0.8, y + 1.8); return [clamp(Math.round(4.1 + g * 9), 2, 5), Math.round(4 + v(x, y) * 9)]; }); for (let i = 0; i < B / 5; i++) { const x = l() * B, y = l() * B; p.p(x, y, 5); p.po[p.i(x, y)] = 14; } } },
  kora: { nazwa: 'Kora', barwa: '#6a4c36', ile: 7, f(p) { const { B, l } = p, c = Math.round(B / 5.4), r = Math.max(2, Math.round(B / 13)), sr = []; for (let i = 0; i < c; i++) for (let j = 0; j < r; j++) sr.push([(i + 0.5) * B / c + (l() - 0.5) * 2, (j + (i % 2) * 0.5 + l() * 0.5) * B / r, l()]); const q = komorki(p, sr, 1.5, 0.42), n = szum(l, B, 12, 4); p.co((x, y) => { const k = q(x, y); if (k.brzeg < 0.95) return [n(x, y) > 0.6 ? 1 : 0, 1]; const bok = -k.dx; return [clamp(Math.round(2.6 + k.s[2] * 1.3 + (k.brzeg < 2.3 ? (bok > 0 ? 1.4 : -1.1) : 0) + (n(x, y) - 0.5) * 2.4), 1, 6), Math.round(6 + Math.min(4, k.brzeg * 1.3) + (n(x, y) - 0.5) * 2)]; }); } },
  dachowka: { nazwa: 'Dachówka', barwa: '#a4513c', ile: 7, roz: 0.8, f(p) {
    const { B, l } = p, r = 2 * Math.round(B / 16), c = Math.round(B / 8), h = B / r, w = B / c, n = szum(l, B, 9), ton = Array.from({ length: r * c }, () => 2 + (l() > 0.66 ? 1 : 0) + (l() > 0.86 ? 1 : 0)), wrz = (x, j) => { const px = (zaw(j, 2) * w) / 2, i = Math.floor((x + 0.5 - px) / w); return [i, (x + 0.5 - px - (i + 0.5) * w) / (w / 2)]; }, dol = (j, u) => (j + 1) * h + (Math.sqrt(Math.max(0, 1 - u * u)) - 0.42) * h * 0.86; // wyższy rząd leży na niższym
    p.co((x, y) => { const j0 = Math.floor(y / h) - 1, [i0, u0] = wrz(x, j0), nad = y + 0.5 <= dol(j0, u0), j = nad ? j0 : j0 + 1, [i, u] = nad ? [i0, u0] : wrz(x, j), od = dol(j, u) - y - 0.5, cien = nad ? 9 : y + 0.5 - dol(j0, u0), t0 = ton[zaw(j, r) * c + zaw(i, c)], g = clamp((y - j * h) / (h * 1.5), 0, 1);
      if (cien < 1.1) return [0, Math.round(4 + g * 3)]; if (cien < 2) return [t0 - 1, Math.round(4 + g * 4)]; if (od < 1) return [t0 + 2, 11]; return [clamp(t0 + (od < 2 ? 1 : 0) + (Math.abs(u) > 0.86 ? -1 : 0) + (n(x, y) > 0.66 ? 1 : n(x, y) < 0.26 ? -1 : 0), 1, 6), Math.round(5 + g * 6)]; }); } },
  strzecha: { nazwa: 'Strzecha', barwa: '#b3904c', ile: 7, f(p) { const { B, l } = p, r = Math.max(2, Math.round(B / 16)), h = B / r; p.co((x, y) => [2, 5]); for (let j = 0; j < r; j++) { for (let i = 0; i < B * 1.7; i++) { const x = l() * B, y = j * h - 2 + l() * 4, dl = h * (0.55 + l() * 0.55), t = 2 + Math.floor(l() * 4); let xx = x; for (let a = 0; a < dl; a++) { if (l() > 0.93) xx += l() > 0.5 ? 1 : -1; p.p(xx, y + a, a > dl - 2 ? t + 1 : t - (a < 2 ? 1 : 0), 6 + Math.round((a / dl) * 5)); } } for (let x = 0; x < B; x++) { const d = Math.floor(l() * 3); p.p(x, (j + 1) * h - 3 + d, 0, 3); if (l() > 0.5) p.p(x, (j + 1) * h - 2 + d, 1, 4); } } } },
  tkanina: { nazwa: 'Płótno', barwa: '#cfc3a8', ile: 6, chlod: 0.3, roz: 0.5, f(p) { const { B, l } = p, n = szum(l, B, 3), m = szum(l, B, 16); p.co((x, y) => { const s = (x + y) & 1, f = (n(x, y) - 0.5) * 2.6, w = m(x, y); return [clamp(Math.round(2.7 + f + (s ? 0.42 : -0.42) + (w - 0.5) * 0.9), 0, 5), s ? 8 : 6]; }); const y0 = Math.floor(B * 0.75); for (let x = 0; x < B; x++) { p.o(x, y0, -1, -2); p.o(x, y0 + 1, 1, 1); if (x % 4 < 2) p.o(x, y0 - 2, -2, 1); } } }, // szew ze ściegiem
  woda: { nazwa: 'Woda', barwa: '#2f7fa6', ile: 7, chlod: 0.5, roz: 0.62, f(p) { const { B, l } = p, c = Math.max(3, Math.round(B / 8)), sr = Array.from({ length: c * c }, (_, i) => [((i % c) + 0.2 + l() * 0.6) * B / c, (Math.floor(i / c) + 0.2 + l() * 0.6) * B / c]), q = komorki(p, sr), n = szum(l, B, 4); p.polysk(14); p.co((x, y) => { const k = q(x + (n(x, y) - 0.5) * 3, y), b = k.brzeg; return [b < 0.8 && n(x, y) > 0.5 ? 6 : b < 1.3 && n(x, y) > 0.34 ? 5 : b < 2.2 ? 3 : n(x, y) > 0.62 ? 1 : 2, Math.round(9 - Math.min(5, b))]; }); } },
  szklo: { nazwa: 'Szyba', barwa: '#9fc8d8', ile: 5, alfa: 0.38, dodatki: ['#4a5560', '#6d7a86', '#343c45'], f(p) { const { B } = p, r = Math.max(2, Math.round(B / 16)); p.polysk(15); p.co((x, y) => { const b = Math.min(x, y, B - 1 - x, B - 1 - y); if (b < r) { const g = y < r || x < r; p.po[y * B + x] = 5; return [b === r - 1 ? 102 : g ? 101 : 100, 11]; } const d = (x + y) / B; return [d > 0.62 && d < 0.78 || (d > 0.86 && d < 0.92) ? 4 : d < 0.4 ? 1 : 2, 7]; }); } },
  lampa: { nazwa: 'Lampa', barwa: '#ffcf7a', ile: 6, dodatki: ['#3d4148', '#5b616b', '#23262b'], f(p) { const { B, l } = p, r = Math.max(2, Math.round(B / 9)), s = p.swiatlo(), n = szum(l, B, 5); p.co((x, y) => { const b = Math.min(x, y, B - 1 - x, B - 1 - y); if (b < r) return [b === 0 || b === r - 1 ? 102 : x + y < B ? 101 : 100, b === r - 1 ? 8 : 11]; if (Math.abs(x - (B - 1) / 2) < 1 || Math.abs(y - (B - 1) / 2) < 1) return [102, 10]; const d = Math.hypot(x - (B - 1) / 2, y - (B - 1) / 2) / (B / 2), v = clamp(Math.round(5.4 - d * 3.2 + (n(x, y) - 0.5)), 2, 5); s[y * B + x] = clamp(Math.round(15 - d * 7), 6, 15); return [v, 5]; }); } },
};
// gotowy kafel z przepisu: { id, nazwa, w, h, barwy, px, wys, polysk?, swiatlo? }
export function zPrzepisu(ktory, { bok = 32, barwa, los = 1, id = ktory, nazwa } = {}) {
  const P = PRZEPISY[ktory]; if (!P) return null; const p = new Plansza(bok, losuj(los * 7919 + 13)); P.f(p); const r = rampa(barwa || P.barwa, P.ile, { chlod: P.chlod ?? 0.62, rozpietosc: P.roz ?? 0.86 }), al = P.alfa ? Math.round(P.alfa * 255).toString(16).padStart(2, '0') : '', bz = [...r.map((b) => b + al), ...(P.dodatki || [])], ktora = new Map(), barwy = {}, px = {}, wys = {};
  const nr = (t) => (t >= 100 ? P.ile + t - 100 : clamp(t, 0, P.ile - 1)), uzyte = [...new Set([...p.t].filter((_, i) => !(p.pusty && p.pusty[i])).map(nr))].sort((a, b) => jasnosc(bz[a]) - jasnosc(bz[b])); uzyte.forEach((n, i) => { ktora.set(n, znak(i)); barwy[znak(i)] = bz[n]; });
  const wiersze = (f) => { const o = {}; for (let y = 0; y < bok; y++) { let t = ''; for (let x = 0; x < bok; x++) t += f(y * bok + x); o[klucz(y)] = t; } return o; }; Object.assign(px, wiersze((i) => (p.pusty && p.pusty[i] ? PUSTY : ktora.get(nr(p.t[i]))))); Object.assign(wys, wiersze((i) => p.h[i].toString(16)));
  return { id, nazwa: nazwa || P.nazwa, w: bok, h: bok, barwy, px, wys, ...(p.po ? { polysk: wiersze((i) => p.po[i].toString(16)) } : {}), ...(p.sw ? { swiatlo: wiersze((i) => p.sw[i].toString(16)) } : {}) };
}
