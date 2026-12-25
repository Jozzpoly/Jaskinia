// Te same tekstury w każdej grze (25 XII 2026, Opus czatu): `import { tekstury } from 'jaskinia/tekstury'`.
// Jozz, 25 XII, 03:14: „czegoś co pozwoli mi w oknie obok tej gry edytować textury”. Zestaw tekstur to żywa praca `tekstury/1`, tak jak mapa: edytor maluje, a każda gra,
// która go wzięła, ma piksel w następnej klatce. Kafel jest tekstem: wiersz to napis, piksel to jeden znak, znak to barwa z palety kafla. Człowiek maluje, agent czyta i pisze
// kafel bez obrazków (POST /api/praca/<id>/kafle/:deski/px/07), a dwie ręce na jednym kaflu sumują się wierszami.
//   { format: 'tekstury/1', bok: 32, kafle: [ { id: 'deski', nazwa: 'Deski', w: 32, h: 32, barwy: { a: '#7a4a22', … }, px: { '00': 'aab…', … '31' }, wys?: { '00': '0488…' }, odmiana?: 'id wzoru' } ] }
//   `.` to piksel pusty (przezroczysty). Odmiana bierze barwy wzoru, a swoje dokłada; zmiana barwy we wzorze przemalowuje je wszystkie.
//   const T = await tekstury({ scena: p.stan.tekstury });     // na żywo i do czytania; odrzuca, gdy domu nie ma albo id jest złe
//   T.nr('deski')            numer warstwy (-1: nie ma); T.odmiany('deski') numery wzoru i jego odmian; T.odmiana('deski', x, y, z) zawsze ta sama w tym miejscu świata
//   T.warstwy                Uint8Array, RGBA, bok×bok, warstwa za warstwą; kafel większy niż bok zajmuje kilka kolejnych: T.nr('mur', 1, 0)
//   T.naZmiane((nry, inne) => …)   które warstwy się zmieniły; inne: true, gdy zmieniła się ich liczba albo kolejność (wtedy zbuduj tablicę od nowa)
//   T.patrze('deski')        na co celuje gracz: edytor obok podsuwa ten kafel
//   tablica(THREE, T)        gotowa DataArrayTexture dla three.js, sama idzie za zmianami; normalne(T.wys('deski'), 32, 32) z wypukłości
//   oblep(THREE, material, tab, { kafel: T.nr('deski') })   zwykły materiał three.js dostaje kafel bez UV: układa się po kształcie bryły, 32 piksele na metr; zwraca { kafel(nr), skala(x) }
export const FORMAT = 'tekstury/1', PUSTY = '.';
const ZNAKI = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-/:;<=>?@[]^_`{|}~'; // bez kropki, cudzysłowu, apostrofu i ukośnika, które w JSON-ie kosztują albo coś znaczą
export const znak = (i) => (i < ZNAKI.length ? ZNAKI[i] : String.fromCharCode(0x4e00 + i - ZNAKI.length)); // ponad 89 barw: znaki, których żadna normalizacja nie sklei
export const klucz = (y) => String(y).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hex2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
export const barwaZ = (r, g, b, a = 255) => '#' + hex2(r) + hex2(g) + hex2(b) + (a < 255 ? hex2(a) : '');
export function rgba(s) { const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(s)); if (!m) return [255, 0, 255, 255]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255]; }
export const jasnosc = (s) => { const [r, g, b] = rgba(s); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/* ---------- kafel jako tekst ---------- */
export const kafel = (st, id) => (st && Array.isArray(st.kafle) ? st.kafle.find((k) => k && k.id === id) : null) || null;
export const bokZ = (st) => clamp(Math.round(+(st && st.bok) || 32), 4, 256);
export const rozmiar = (st, k) => [clamp(Math.round(+k.w || bokZ(st)), 1, 256), clamp(Math.round(+k.h || bokZ(st)), 1, 256)];
export function barwyKafla(st, k) { const wzor = k.odmiana ? kafel(st, k.odmiana) : null; return { ...((wzor && wzor.barwy) || {}), ...(k.barwy || {}) }; }
export function piksele(st, k) {
  const [w, h] = rozmiar(st, k), out = new Uint8Array(w * h * 4), pal = new Map(Object.entries(barwyKafla(st, k)).map(([z, b]) => [z, rgba(b)]));
  for (let y = 0; y < h; y++) { const t = String((k.px || {})[klucz(y)] || ''); for (let x = 0; x < w; x++) { const c = pal.get(t[x]); if (c) out.set(c, (y * w + x) * 4); } }
  return out;
}
// z obrazka: barwy od najciemniejszej, więc „a” to zawsze najciemniejsza, a sąsiednie litery to sąsiednie odcienie
export function kafelZ(dane, w, h, { id, nazwa, barwy: znane = {} }) {
  const ile = new Map(); for (let i = 0; i < w * h; i++) if (dane[i * 4 + 3]) { const b = barwaZ(dane[i * 4], dane[i * 4 + 1], dane[i * 4 + 2], dane[i * 4 + 3]); ile.set(b, (ile.get(b) || 0) + 1); }
  const nowe = [...ile.keys()].filter((b) => !Object.values(znane).includes(b)).sort((a, b) => jasnosc(a) - jasnosc(b)), barwy = {}, na = new Map(Object.entries(znane).map(([z, b]) => [b, z])); let n = 0;
  for (const b of nowe) { while (znak(n) in znane) n++; barwy[znak(n)] = b; na.set(b, znak(n)); n++; }
  const px = {}; for (let y = 0; y < h; y++) { let t = ''; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; t += dane[i + 3] ? na.get(barwaZ(dane[i], dane[i + 1], dane[i + 2], dane[i + 3])) : PUSTY; } px[klucz(y)] = t; }
  return { id, nazwa, w, h, barwy, px };
}
export const wiersz = (st, k, y) => { const [w] = rozmiar(st, k); return String((k.px || {})[klucz(y)] || '').padEnd(w, PUSTY).slice(0, w); };
// zmiana w s z p.zmien: piksele [[x, y, znak], …]; współrzędne poza kaflem zawijają się, więc pędzel przechodzi przez szew
export function maluj(s, id, pkt) {
  const k = kafel(s, id); if (!k) return 0; const [w, h] = rozmiar(s, k), rz = new Map(); let ile = 0;
  for (const [x0, y0, z] of pkt) { const x = ((x0 % w) + w) % w, y = ((y0 % h) + h) % h; if (!rz.has(y)) rz.set(y, [...wiersz(s, k, y)]); const r = rz.get(y); if (r[x] !== z) { r[x] = z; ile++; } }
  if (ile) { k.px = k.px || {}; for (const [y, r] of rz) { const t = r.join(''); if (k.px[klucz(y)] !== t) k.px[klucz(y)] = t; } }
  return ile;
}
// barwa → jej znak w tym kaflu; gdy jej nie ma, dostaje nowy
export function znakBarwy(s, id, barwa) { const k = kafel(s, id), pal = barwyKafla(s, k), jest = Object.entries(pal).find(([, b]) => b.toLowerCase() === barwa.toLowerCase()); if (jest) return jest[0]; let n = 0; while (znak(n) in pal) n++; k.barwy = { ...(k.barwy || {}), [znak(n)]: barwa.toLowerCase() }; return znak(n); }
export const odcienie = (st, k) => Object.entries(barwyKafla(st, k)).sort((a, b) => jasnosc(a[1]) - jasnosc(b[1])); // [[znak, barwa], …] od najciemniejszej

/* ---------- wypukłość ---------- */
export function wypuklosc(st, k) { if (!k || !k.wys) return null; const [w, h] = rozmiar(st, k), out = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const t = String(k.wys[klucz(y)] || ''); for (let x = 0; x < w; x++) out[y * w + x] = parseInt(t[x], 16) || 0; } return out; }
// wysokości 0–15 → normalne RGBA; brzegi zawinięte, bo kafel się powtarza
export function normalne(wys, w, h, sila = 0.35) {
  const out = new Uint8Array(w * h * 4), q = (x, y) => wys[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (q(x - 1, y) - q(x + 1, y)) * sila, ny = (q(x, y + 1) - q(x, y - 1)) * sila, d = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4; out[i] = (nx * d * 0.5 + 0.5) * 255; out[i + 1] = (ny * d * 0.5 + 0.5) * 255; out[i + 2] = (d * 0.5 + 0.5) * 255; out[i + 3] = 255; }
  return out;
}

/* ---------- odmiany ---------- */
export const odmianyZ = (st, id) => { const w = (kafel(st, id) || {}).odmiana || id; return ((st && st.kafle) || []).filter((k) => k && (k.id === w || k.odmiana === w)).map((k) => k.id); };
// ta sama odmiana w tym samym miejscu świata, na każdym komputerze; współrzędne całkowite, także ujemne
export const los3 = (x, y, z = 0) => { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 0x5bd1e995)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/* ---------- dla gry ---------- */
// Sam układ warstw, bez domu: z tego żyje `tekstury()` i test w Node
export function warstwyZ(st) {
  const bok = bokZ(st), spis = [], od = new Map(); let n = 0;
  for (const k of (st && st.kafle) || []) { if (!k || typeof k.id !== 'string' || od.has(k.id)) continue; const [w, h] = rozmiar(st, k), a = Math.max(1, Math.ceil(w / bok)), b = Math.max(1, Math.ceil(h / bok)); od.set(k.id, { n, a, b, w, h }); spis.push(k.id); n += a * b; }
  return { bok, spis, od, ile: n };
}
export function wpisz(st, uklad, id, warstwy) { // kafel do swoich warstw; oddaje ich numery
  const o = uklad.od.get(id), k = kafel(st, id), { bok } = uklad; if (!o || !k) return []; const px = piksele(st, k), nry = [];
  for (let j = 0; j < o.b; j++) for (let i = 0; i < o.a; i++) { const nr = o.n + j * o.a + i, cel = nr * bok * bok * 4; nry.push(nr); warstwy.fill(0, cel, cel + bok * bok * 4); for (let y = 0; y < bok && j * bok + y < o.h; y++) { const z = ((j * bok + y) * o.w + i * bok) * 4, ilu = Math.min(bok, o.w - i * bok) * 4; warstwy.set(px.subarray(z, z + ilu), cel + y * bok * 4); } }
  return nry;
}
export async function tekstury({ scena, jk = globalThis.jk } = {}) {
  if (!jk || !jk.praca) throw new Error('tekstury: poza Jaskinią ich nie ma');
  const praca = await jk.praca({ scena, czyta: [FORMAT] }), sluchaja = new Set(); let uklad = warstwyZ(praca.stan), warstwy = new Uint8Array(uklad.ile * uklad.bok ** 2 * 4), slady = new Map();
  const slad = (st, k) => JSON.stringify([barwyKafla(st, k), k.px, k.w, k.h]), ksztalt = (u) => JSON.stringify([u.bok, [...u.od]]);
  const wez = () => {
    const st = praca.stan, nowy = warstwyZ(st), inne = ksztalt(nowy) !== ksztalt(uklad); if (inne) { uklad = nowy; warstwy = new Uint8Array(uklad.ile * uklad.bok ** 2 * 4); slady = new Map(); }
    const nry = []; for (const id of uklad.spis) { const s = slad(st, kafel(st, id)); if (slady.get(id) === s) continue; slady.set(id, s); nry.push(...wpisz(st, uklad, id, warstwy)); }
    return { nry, inne };
  };
  wez(); praca.na((_s, info) => { if (info && info.start) return; const { nry, inne } = wez(); if (nry.length || inne) for (const f of sluchaja) f(nry, inne); });
  const nr = (id, i = 0, j = 0) => { const o = uklad.od.get(id); return o ? o.n + (((j % o.b) + o.b) % o.b) * o.a + (((i % o.a) + o.a) % o.a) : -1; };
  let patrzy = null;
  return {
    praca, nr, get bok() { return uklad.bok; }, get ile() { return uklad.ile; }, get spis() { return uklad.spis; }, get warstwy() { return warstwy; },
    odmiany: (id) => odmianyZ(praca.stan, id).map((x) => nr(x)), odmiana: (id, x, y, z) => { const l = odmianyZ(praca.stan, id); return nr(l[Math.floor(los3(x, y, z) * l.length)] || id); },
    wys: (id) => wypuklosc(praca.stan, kafel(praca.stan, id)), naZmiane: (f) => { sluchaja.add(f); return () => sluchaja.delete(f); },
    patrze: (id) => { if (id === patrzy) return; patrzy = id; praca.tu({ kafel: id || null, gra: true }); }, zamknij: () => { sluchaja.clear(); if (praca.zamknij) praca.zamknij(); },
  };
}
// three.js: ostre piksele z bliska, spokojne z daleka; zmieniona warstwa idzie na kartę sama, nie cała tablica
export function tablica(THREE, T, { naNowa } = {}) {
  const zrob = () => { const t = new THREE.DataArrayTexture(new Uint8Array(T.warstwy), T.bok, T.bok, Math.max(1, T.ile)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const o = { tekstura: zrob() };
  o.zamknij = T.naZmiane((nry, inne) => { if (inne) { o.tekstura.dispose(); o.tekstura = zrob(); for (const u of o.materialy || []) u.tkT.value = o.tekstura; if (naNowa) naNowa(o.tekstura); return; } const n = T.bok * T.bok * 4, d = o.tekstura.image.data; for (const nr of nry) d.set(T.warstwy.subarray(nr * n, nr * n + n), nr * n); o.tekstura.needsUpdate = true; });
  return o;
}
// Kafel na zwykłym materiale three.js, bez UV: ściana bierze go z tej strony, w którą patrzy, w układzie samej bryły, więc deska jedzie z pokładem, a nie pływa po świecie.
// Barwa materiału zostaje jako odcień (biała: kafel taki, jaki jest); światło, cień i mgła działają jak dotąd.
export function oblep(THREE, material, tab, { kafel: nr = 0, skala = 1, naMetr = 32 } = {}) {
  const bok = () => tab.tekstura.image.width || 32, u = { tkT: { value: tab.tekstura }, tkW: { value: nr }, tkG: { value: (naMetr * skala) / bok() } }; let sk = skala;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 tkP;\nvarying vec3 tkN;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntkP = position;\ntkN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray tkT;\nuniform float tkW;\nuniform float tkG;\nvarying vec3 tkP;\nvarying vec3 tkN;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 a = abs(tkN); vec2 q = a.y > a.x && a.y > a.z ? tkP.xz : a.x > a.z ? vec2(-sign(tkN.x) * tkP.z, -tkP.y) : vec2(sign(tkN.z) * tkP.x, -tkP.y); diffuseColor *= texture(tkT, vec3(q * tkG, tkW)); }');
  };
  material.customProgramCacheKey = () => 'jaskinia-kafel'; material.needsUpdate = true; tab.materialy = (tab.materialy || new Set()).add(u);
  return { kafel: (n) => { u.tkW.value = n; }, skala: (x) => { sk = x; u.tkG.value = (naMetr * sk) / bok(); }, zdejmij: () => tab.materialy.delete(u) };
}
