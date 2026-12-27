// MagicaVoxel .vox → bryła glTF z paletą 16×16 i materiałami PBR (27 XII 2026, Grok Bot).
// Niezależny moduł ES bez zależności: `import { toVox, zVox } from './vox.mjs'`.
// MagicaVoxel trzyma Z w górę; tu wychodzi Y w górę, jak w glTF: (x, y, z) → (x, z, −y).
//   toVox(bajty, nazwa)                 czy to .vox (nagłówek VOX albo rozszerzenie)
//   parsujVox(bajty)                    modele, paleta, MATL, graf sceny
//   voxNaSiatke(scena, opcje)           greedy meshing + 4-narożnikowe Voxel AO
//   zVox(bajty, nazwa, opcje)           { rodzaj: 'gltf', bin: null, json }
//   DOMYSLNA_PALETA, dekodujRotacjeVox, zakodujPngRgba

const MAGIC = [0x56, 0x4f, 0x58, 0x20], NAJWIEKSZY_PLIK = 64 * 1024 * 1024, NAJWIEKSZY_BOK = 256, NAJWIECEJ_VOXELI = 2_000_000;
const TYP_MAT = { _diffuse: 1, _metal: 1, _glass: 1, _emit: 1 };

// Oficjalna paleta MagicaVoxel (format .vox, 18 X 2016): 256 × 0xAABBGGRR, indeks 0 pusty.
const DOMYSLNA_U32 = Uint32Array.of(
  0x00000000, 0xffffffff, 0xffccffff, 0xff99ffff, 0xff66ffff, 0xff33ffff, 0xff00ffff, 0xffffccff, 0xffccccff, 0xff99ccff, 0xff66ccff, 0xff33ccff, 0xff00ccff, 0xffff99ff, 0xffcc99ff, 0xff9999ff,
  0xff6699ff, 0xff3399ff, 0xff0099ff, 0xffff66ff, 0xffcc66ff, 0xff9966ff, 0xff6666ff, 0xff3366ff, 0xff0066ff, 0xffff33ff, 0xffcc33ff, 0xff9933ff, 0xff6633ff, 0xff3333ff, 0xff0033ff, 0xffff00ff,
  0xffcc00ff, 0xff9900ff, 0xff6600ff, 0xff3300ff, 0xff0000ff, 0xffffffcc, 0xffccffcc, 0xff99ffcc, 0xff66ffcc, 0xff33ffcc, 0xff00ffcc, 0xffffcccc, 0xffcccccc, 0xff99cccc, 0xff66cccc, 0xff33cccc,
  0xff00cccc, 0xffff99cc, 0xffcc99cc, 0xff9999cc, 0xff6699cc, 0xff3399cc, 0xff0099cc, 0xffff66cc, 0xffcc66cc, 0xff9966cc, 0xff6666cc, 0xff3366cc, 0xff0066cc, 0xffff33cc, 0xffcc33cc, 0xff9933cc,
  0xff6633cc, 0xff3333cc, 0xff0033cc, 0xffff00cc, 0xffcc00cc, 0xff9900cc, 0xff6600cc, 0xff3300cc, 0xff0000cc, 0xffffff99, 0xffccff99, 0xff99ff99, 0xff66ff99, 0xff33ff99, 0xff00ff99, 0xffffcc99,
  0xffcccc99, 0xff99cc99, 0xff66cc99, 0xff33cc99, 0xff00cc99, 0xffff9999, 0xffcc9999, 0xff999999, 0xff669999, 0xff339999, 0xff009999, 0xffff6699, 0xffcc6699, 0xff996699, 0xff666699, 0xff336699,
  0xff006699, 0xffff3399, 0xffcc3399, 0xff993399, 0xff663399, 0xff333399, 0xff003399, 0xffff0099, 0xffcc0099, 0xff990099, 0xff660099, 0xff330099, 0xff000099, 0xffffff66, 0xffccff66, 0xff99ff66,
  0xff66ff66, 0xff33ff66, 0xff00ff66, 0xffffcc66, 0xffcccc66, 0xff99cc66, 0xff66cc66, 0xff33cc66, 0xff00cc66, 0xffff9966, 0xffcc9966, 0xff999966, 0xff669966, 0xff339966, 0xff009966, 0xffff6666,
  0xffcc6666, 0xff996666, 0xff666666, 0xff336666, 0xff006666, 0xffff3366, 0xffcc3366, 0xff993366, 0xff663366, 0xff333366, 0xff003366, 0xffff0066, 0xffcc0066, 0xff990066, 0xff660066, 0xff330066,
  0xff000066, 0xffffff33, 0xffccff33, 0xff99ff33, 0xff66ff33, 0xff33ff33, 0xff00ff33, 0xffffcc33, 0xffcccc33, 0xff99cc33, 0xff66cc33, 0xff33cc33, 0xff00cc33, 0xffff9933, 0xffcc9933, 0xff999933,
  0xff669933, 0xff339933, 0xff009933, 0xffff6633, 0xffcc6633, 0xff996633, 0xff666633, 0xff336633, 0xff006633, 0xffff3333, 0xffcc3333, 0xff993333, 0xff663333, 0xff333333, 0xff003333, 0xffff0033,
  0xffcc0033, 0xff990033, 0xff660033, 0xff330033, 0xff000033, 0xffffff00, 0xffccff00, 0xff99ff00, 0xff66ff00, 0xff33ff00, 0xff00ff00, 0xffffcc00, 0xffcccc00, 0xff99cc00, 0xff66cc00, 0xff33cc00,
  0xff00cc00, 0xffff9900, 0xffcc9900, 0xff999900, 0xff669900, 0xff339900, 0xff009900, 0xffff6600, 0xffcc6600, 0xff996600, 0xff666600, 0xff336600, 0xff006600, 0xffff3300, 0xffcc3300, 0xff993300,
  0xff663300, 0xff333300, 0xff003300, 0xffff0000, 0xffcc0000, 0xff990000, 0xff660000, 0xff330000, 0xff0000ee, 0xff0000dd, 0xff0000bb, 0xff0000aa, 0xff000088, 0xff000077, 0xff000055, 0xff000044,
  0xff000022, 0xff000011, 0xff00ee00, 0xff00dd00, 0xff00bb00, 0xff00aa00, 0xff008800, 0xff007700, 0xff005500, 0xff004400, 0xff002200, 0xff001100, 0xffee0000, 0xffdd0000, 0xffbb0000, 0xffaa0000,
  0xff880000, 0xff770000, 0xff550000, 0xff440000, 0xff220000, 0xff110000, 0xffeeeeee, 0xffdddddd, 0xffbbbbbb, 0xffaaaaaa, 0xff888888, 0xff777777, 0xff555555, 0xff444444, 0xff222222, 0xff111111,
);
export const DOMYSLNA_PALETA = (() => { const p = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const v = DOMYSLNA_U32[i]; p[i * 4] = v & 255; p[i * 4 + 1] = (v >> 8) & 255; p[i * 4 + 2] = (v >> 16) & 255; p[i * 4 + 3] = (v >> 24) & 255; } return p; })();

const blad = (s) => { throw new Error(s); };
const u8z = (b) => (b instanceof Uint8Array ? b : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : b instanceof ArrayBuffer ? new Uint8Array(b) : null);
export function toVox(bajty, nazwa = '') {
  const u = u8z(bajty); if (u && u.length >= 4 && u[0] === MAGIC[0] && u[1] === MAGIC[1] && u[2] === MAGIC[2] && u[3] === MAGIC[3]) return true;
  return /\.vox$/i.test(String(nazwa || ''));
}

/* ---------- PNG RGBA, bezstratny, synchroniczny (bloki stored w zlib) ---------- */
const CRC_TAB = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC_TAB[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const adler32 = (u) => { let a = 1, b = 0; for (let i = 0; i < u.length; i++) { a = (a + u[i]) % 65521; b = (b + a) % 65521; } return ((b << 16) | a) >>> 0; };
function kawalekPng(typ, dane) {
  const u = new Uint8Array(12 + dane.length), v = new DataView(u.buffer); v.setUint32(0, dane.length); u[4] = typ.charCodeAt(0); u[5] = typ.charCodeAt(1); u[6] = typ.charCodeAt(2); u[7] = typ.charCodeAt(3); u.set(dane, 8); v.setUint32(8 + dane.length, crc32(u.subarray(4, 8 + dane.length))); return u;
}
function zlibStored(surowe) {
  const kaw = []; let p = 0; while (p < surowe.length || !kaw.length) { const n = Math.min(65535, surowe.length - p), last = p + n >= surowe.length, h = new Uint8Array(5); h[0] = last ? 1 : 0; h[1] = n & 255; h[2] = n >> 8; h[3] = ~n & 255; h[4] = (~n >> 8) & 255; kaw.push(h, surowe.subarray(p, p + n)); p += n; if (!n) break; }
  const ile = 2 + kaw.reduce((a, x) => a + x.length, 0) + 4, o = new Uint8Array(ile); o[0] = 0x78; o[1] = 0x01; let q = 2; for (const x of kaw) { o.set(x, q); q += x.length; } new DataView(o.buffer).setUint32(q, adler32(surowe)); return o;
}
export function zakodujPngRgba(rgba, w, h) {
  if (!(w > 0 && h > 0) || rgba.length < w * h * 4) blad('obraz PNG ma zły rozmiar');
  const wiersz = w * 4, surowe = new Uint8Array((wiersz + 1) * h); for (let y = 0; y < h; y++) { surowe[y * (wiersz + 1)] = 0; surowe.set(rgba.subarray(y * wiersz, (y + 1) * wiersz), y * (wiersz + 1) + 1); }
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer); v.setUint32(0, w); v.setUint32(4, h); ihdr.set([8, 6, 0, 0, 0], 8);
  const czesci = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), kawalekPng('IHDR', ihdr), kawalekPng('IDAT', zlibStored(surowe)), kawalekPng('IEND', new Uint8Array(0))];
  const out = new Uint8Array(czesci.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of czesci) { out.set(x, p); p += x.length; } return out;
}
const naB64 = (u8) => { let t = ''; for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode(...u8.subarray(i, i + 8192)); return btoa(t); };
const wDane = (b, typ) => 'data:' + typ + ';base64,' + naB64(b);

/* ---------- czytanie binarne ---------- */
function czytnik(u) {
  const v = new DataView(u.buffer, u.byteOffset, u.byteLength); let p = 0;
  const trzeba = (n) => { if (p + n > u.length) blad('plik .vox jest ucięty albo uszkodzony'); };
  return {
    get p() { return p; }, set p(x) { p = x; }, left: () => u.length - p,
    u8() { trzeba(1); return u[p++]; },
    i32() { trzeba(4); const x = v.getInt32(p, true); p += 4; return x; },
    u32() { trzeba(4); const x = v.getUint32(p, true); p += 4; return x; },
    bajty(n) { trzeba(n); const s = u.subarray(p, p + n); p += n; return s; },
    tekst(n) { return new TextDecoder().decode(this.bajty(n)); },
    id() { return this.tekst(4); },
    napis() { const n = this.i32(); if (n < 0 || n > 1e6) blad('plik .vox jest ucięty albo uszkodzony'); return this.tekst(n); },
    slownik() { const n = this.i32(); if (n < 0 || n > 4096) blad('plik .vox jest ucięty albo uszkodzony'); const d = {}; for (let i = 0; i < n; i++) d[this.napis()] = this.napis(); return d; },
  };
}

export function dekodujRotacjeVox(bajt) {
  const r = bajt & 255, i0 = r & 3, i1 = (r >> 2) & 3; if (i0 === i1) blad('obrót w pliku .vox jest uszkodzony');
  const i2 = 3 - i0 - i1, R = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  R[i0] = (r & 16) ? -1 : 1; R[3 + i1] = (r & 32) ? -1 : 1; R[6 + i2] = (r & 64) ? -1 : 1; return R;
}
const R_JEDN = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const mnozR = (A, B) => { const C = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
const razyR = (R, x, y, z) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z];
const czytT = (s) => { const a = String(s || '0 0 0').trim().split(/\s+/).map(Number); return [a[0] || 0, a[1] || 0, a[2] || 0]; };
const liczba = (d, k, dom) => { const x = d[k]; if (x === undefined || x === '') return dom; const n = Number(x); return Number.isFinite(n) ? n : dom; };

function paletaZRgba(bajty) {
  const p = new Uint8Array(1024); p.set(DOMYSLNA_PALETA.subarray(0, 4), 0);
  for (let i = 0; i <= 254; i++) { p[(i + 1) * 4] = bajty[i * 4]; p[(i + 1) * 4 + 1] = bajty[i * 4 + 1]; p[(i + 1) * 4 + 2] = bajty[i * 4 + 2]; p[(i + 1) * 4 + 3] = bajty[i * 4 + 3]; }
  return p;
}
function materialPusty() { return { type: '_diffuse', weight: 1, rough: 1, metal: 0, emit: 0, flux: 0, ior: 1, alpha: 1, trans: 0, spec: 0, att: 0 }; }
const krycie01 = (n) => Math.min(1, Math.max(0, n));
function materialZ(d) {
  const t = TYP_MAT[d._type] || d._type === '_blend' ? d._type : '_diffuse', m = materialPusty(); m.type = t;
  m.weight = liczba(d, '_weight', 1); m.rough = liczba(d, '_rough', t === '_metal' ? 0.1 : 1); m.ior = liczba(d, '_ior', t === '_glass' ? 1.3 : 1);
  // _alpha to krycie (1 = nieprzezroczyste). _trans i dawne _weight przy szkle to przezroczystość, więc krycie = 1 − ta liczba.
  m.trans = d._trans !== undefined && d._trans !== '' ? krycie01(liczba(d, '_trans', 0)) : (t === '_glass' || t === '_blend') && d._alpha === undefined ? krycie01(m.weight) : 0;
  m.alpha = d._alpha !== undefined && d._alpha !== '' ? krycie01(liczba(d, '_alpha', 1)) : krycie01(1 - m.trans);
  m.spec = liczba(d, '_spec', 0); m.att = liczba(d, '_att', 0);
  m.flux = liczba(d, '_flux', 0); m.emit = liczba(d, '_emit', t === '_emit' ? Math.max(m.flux, 1) : 0); m.metal = liczba(d, '_metal', t === '_metal' ? 1 : 0);
  if (t === '_metal' && d._metal === undefined) m.metal = 1; if (t === '_glass' && d._rough === undefined) m.rough = 0.05; return m;
}
const szkloKoloru = (m) => !!m && (m.type === '_glass' || m.type === '_blend') && m.alpha < 0.999;

export function parsujVox(bajty) {
  const u = u8z(bajty); if (!u || !u.length) blad('plik .vox jest pusty'); if (u.length > NAJWIEKSZY_PLIK) blad('plik .vox jest za duży');
  if (u.length < 8 || u[0] !== MAGIC[0] || u[1] !== MAGIC[1] || u[2] !== MAGIC[2] || u[3] !== MAGIC[3]) blad('to nie jest plik MagicaVoxel (.vox)');
  const c = czytnik(u); c.p = 4; const wersja = c.i32(); if (wersja !== 150 && wersja !== 200) blad('nieobsługiwana wersja pliku .vox (' + wersja + ')');
  if (c.id() !== 'MAIN') blad('plik .vox jest ucięty albo uszkodzony'); const nMain = c.i32(), nDzieci = c.i32(); if (nMain < 0 || nDzieci < 0) blad('plik .vox jest ucięty albo uszkodzony'); c.bajty(nMain);
  const koniec = c.p + nDzieci; if (koniec > u.length) blad('plik .vox jest ucięty albo uszkodzony');
  const modele = [], wezly = new Map(), materialy = Array.from({ length: 256 }, materialPusty); let paleta = null, maRgba = false, maMatl = false, imap = null, pack = 0;
  const czytModel = { size: null };
  while (c.p + 12 <= koniec) {
    const id = c.id(), n = c.i32(), m = c.i32(); if (n < 0 || m < 0 || c.p + n + m > koniec) blad('plik .vox jest ucięty albo uszkodzony');
    const tresc = c.bajty(n), dzieciStart = c.p, dzieciKoniec = c.p + m;
    if (id === 'PACK') { if (n < 4) blad('plik .vox jest ucięty albo uszkodzony'); pack = new DataView(tresc.buffer, tresc.byteOffset, tresc.byteLength).getInt32(0, true); }
    else if (id === 'SIZE') { if (n < 12) blad('plik .vox jest ucięty albo uszkodzony'); const dv = new DataView(tresc.buffer, tresc.byteOffset, tresc.byteLength), sx = dv.getInt32(0, true), sy = dv.getInt32(4, true), sz = dv.getInt32(8, true); if (sx < 1 || sy < 1 || sz < 1) blad('model w pliku .vox ma zerowy rozmiar'); if (sx > NAJWIEKSZY_BOK || sy > NAJWIEKSZY_BOK || sz > NAJWIEKSZY_BOK) blad('model w pliku .vox jest za duży'); czytModel.size = [sx, sy, sz]; }
    else if (id === 'XYZI') {
      if (!czytModel.size) blad('plik .vox jest ucięty albo uszkodzony'); if (n < 4) blad('plik .vox jest ucięty albo uszkodzony');
      const dv = new DataView(tresc.buffer, tresc.byteOffset, tresc.byteLength), ile = dv.getInt32(0, true); if (ile < 0 || 4 + ile * 4 > n) blad('plik .vox jest ucięty albo uszkodzony');
      if (ile > NAJWIECEJ_VOXELI) blad('plik .vox jest za duży'); const [sx, sy, sz] = czytModel.size, vox = [];
      for (let i = 0; i < ile; i++) { const x = tresc[4 + i * 4], y = tresc[5 + i * 4], z = tresc[6 + i * 4], kol = tresc[7 + i * 4]; if (x >= sx || y >= sy || z >= sz) blad('plik .vox jest ucięty albo uszkodzony'); if (kol) vox.push(x, y, z, kol); }
      modele.push({ size: czytModel.size, voxele: vox }); czytModel.size = null;
    } else if (id === 'RGBA') { if (n < 1024) blad('plik .vox jest ucięty albo uszkodzony'); paleta = paletaZRgba(tresc); maRgba = true; }
    else if (id === 'MATL') { const r = czytnik(tresc); const mid = r.i32() & 255; materialy[mid] = materialZ(r.slownik()); maMatl = true; }
    else if (id === 'IMAP') { if (n < 256) blad('plik .vox jest ucięty albo uszkodzony'); imap = n >= 1024 ? Uint8Array.from({ length: 256 }, (_, i) => tresc[i * 4]) : tresc.subarray(0, 256); }
    else if (id === 'nTRN') {
      const r = czytnik(tresc), nid = r.i32(), attr = r.slownik(), dziecko = r.i32(); r.i32(); r.i32(); const kl = r.i32(); if (kl < 1) blad('plik .vox jest ucięty albo uszkodzony');
      const klatki = []; for (let i = 0; i < kl; i++) klatki.push(r.slownik()); wezly.set(nid, { rodzaj: 'nTRN', id: nid, attr, dziecko, klatki });
    } else if (id === 'nGRP') {
      const r = czytnik(tresc), nid = r.i32(), attr = r.slownik(), ile = r.i32(); if (ile < 0 || ile > 65536) blad('plik .vox jest ucięty albo uszkodzony');
      const dzieci = []; for (let i = 0; i < ile; i++) dzieci.push(r.i32()); wezly.set(nid, { rodzaj: 'nGRP', id: nid, attr, dzieci });
    } else if (id === 'nSHP') {
      const r = czytnik(tresc), nid = r.i32(), attr = r.slownik(), ile = r.i32(); if (ile < 1 || ile > 65536) blad('plik .vox jest ucięty albo uszkodzony');
      const kszt = []; for (let i = 0; i < ile; i++) kszt.push({ model: r.i32(), attr: r.slownik() }); wezly.set(nid, { rodzaj: 'nSHP', id: nid, attr, modele: kszt });
    }
    c.p = dzieciKoniec; if (c.p < dzieciStart) blad('plik .vox jest ucięty albo uszkodzony');
  }
  if (c.p !== koniec && c.p < koniec) { /* ogon MAIN pomijamy, gdy został niepełny nagłówek */ }
  if (!modele.length) blad('w pliku .vox nie ma żadnej bryły');
  if (!paleta) paleta = new Uint8Array(DOMYSLNA_PALETA);
  // IMAP mówi tylko, w jakiej kolejności edytor pokazuje paletę. Indeks w XYZI dalej wskazuje ten sam kolor w RGBA, więc do rysowania IMAP nie ruszamy.
  return { wersja, pack, modele, paleta, maRgba, materialy, maMatl, wezly, imap };
}

/* ---------- złożenie sceny w jedną siatkę wokseli ---------- */
const klucz = (x, y, z) => x + ',' + y + ',' + z;
function stawModel(mapa, model, R, t, srodek) {
  const v = model.voxele, px = srodek ? srodek[0] : 0, py = srodek ? srodek[1] : 0, pz = srodek ? srodek[2] : 0;
  for (let i = 0; i < v.length; i += 4) {
    let minx = Infinity, miny = Infinity, minz = Infinity;
    for (const dx of [0, 1]) for (const dy of [0, 1]) for (const dz of [0, 1]) { const p = razyR(R, v[i] + dx - px, v[i + 1] + dy - py, v[i + 2] + dz - pz); minx = Math.min(minx, p[0]); miny = Math.min(miny, p[1]); minz = Math.min(minz, p[2]); }
    mapa.set(klucz(Math.round(minx + t[0]), Math.round(miny + t[1]), Math.round(minz + t[2])), v[i + 3]);
  }
}
const pivotModelu = (model) => model.size.map((n) => Math.floor(n / 2));
function zlozScene(p) {
  const mapa = new Map();
  // PACK bez grafu sceny to klatki animacji z czasów 0.98, nie kilka brył naraz. Bierzemy pierwszą klatkę.
  if (!p.wezly.size) { if (p.modele[0]) stawModel(mapa, p.modele[0], R_JEDN, [0, 0, 0]); return mapa; }
  const dzieci = new Set(); for (const w of p.wezly.values()) { if (w.rodzaj === 'nTRN') dzieci.add(w.dziecko); else if (w.rodzaj === 'nGRP') for (const d of w.dzieci) dzieci.add(d); }
  const korzenie = [...p.wezly.keys()].filter((id) => !dzieci.has(id)); if (!korzenie.length) korzenie.push(p.wezly.has(0) ? 0 : [...p.wezly.keys()][0]);
  const chodz = (id, R, t, hidden) => {
    const w = p.wezly.get(id); if (!w) return; const hide = hidden || w.attr && w.attr._hidden === '1'; if (hide) return;
    if (w.rodzaj === 'nTRN') {
      const kl = w.klatki.find((k) => !k._f || k._f === '0') || w.klatki[0] || {};
      const rr = kl._r !== undefined ? kl._r : w.attr && w.attr._frm_r, tt0 = kl._t !== undefined ? kl._t : w.attr && w.attr._frm_t;
      const Rr = rr !== undefined ? dekodujRotacjeVox(Number(rr)) : R_JEDN, tt = czytT(tt0);
      const R2 = mnozR(R, Rr), t2 = razyR(R, tt[0], tt[1], tt[2]); chodz(w.dziecko, R2, [t[0] + t2[0], t[1] + t2[1], t[2] + t2[2]], hide);
    } else if (w.rodzaj === 'nGRP') { for (const d of w.dzieci) chodz(d, R, t, hide); }
    else if (w.rodzaj === 'nSHP') {
      const ks = w.modele.find((m) => !m.attr || !m.attr._f || m.attr._f === '0') || w.modele[0], mid = ks && ks.model;
      if (mid >= 0 && mid < p.modele.length) stawModel(mapa, p.modele[mid], R, t, pivotModelu(p.modele[mid]));
    }
  };
  for (const id of korzenie) chodz(id, R_JEDN, [0, 0, 0], false);
  return mapa;
}

/* ---------- siatka: ścianki, greedy, Voxel AO ---------- */
// MagicaVoxel Z w górę → glTF Y w górę. Iloczyn wektorowy ścian po tej zamianie zostaje na zewnątrz.
const naGl = (x, y, z) => [x, z, -y];
const SCIANY = [
  { d: [1, 0, 0], n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { d: [-1, 0, 0], n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { d: [0, 1, 0], n: [0, 0, -1], u: [0, 0, 1], v: [1, 0, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { d: [0, -1, 0], n: [0, 0, 1], u: [1, 0, 0], v: [0, 0, 1], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { d: [0, 0, 1], n: [0, 1, 0], u: [1, 0, 0], v: [0, 1, 0], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { d: [0, 0, -1], n: [0, -1, 0], u: [0, 1, 0], v: [1, 0, 0], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const aoKat = (s1, s2, k) => (s1 && s2 ? 0 : 3 - (s1 + s2 + k));
function sasiedziKata(zajety, x, y, z, sciana, cx, cy, cz) {
  const [dx, dy, dz] = sciana.d, ox = x + dx, oy = y + dy, oz = z + dz;
  const osie = []; for (let a = 0; a < 3; a++) if (sciana.d[a] === 0) osie.push(a);
  const znak = (os, corner) => (corner[os] ? 1 : -1);
  const krok = (os, s) => { const p = [ox, oy, oz]; p[os] += s; return zajety(p[0], p[1], p[2]); };
  const s1 = krok(osie[0], znak(osie[0], [cx, cy, cz])) ? 1 : 0, s2 = krok(osie[1], znak(osie[1], [cx, cy, cz])) ? 1 : 0;
  const pc = [ox, oy, oz]; pc[osie[0]] += znak(osie[0], [cx, cy, cz]); pc[osie[1]] += znak(osie[1], [cx, cy, cz]);
  return aoKat(s1, s2, zajety(pc[0], pc[1], pc[2]) ? 1 : 0);
}

const AO_MIEKKIE = [0.42, 0.64, 0.84, 1]; // 0..3 z narożnika, nigdy czerń: Three mnoży COLOR_0 przez paletę
export function voxNaSiatke(parsed, opcje = {}) {
  const mapa = opcje.mapa || (parsed instanceof Map ? parsed : zlozScene(parsed.modele ? parsed : parsujVox(parsed)));
  if (!mapa.size) blad('w pliku .vox nie ma żadnej bryły');
  const filtr = opcje.filtr || (() => true);
  const zajety = (x, y, z) => mapa.has(klucz(x, y, z)), kolor = (x, y, z) => mapa.get(klucz(x, y, z)) || 0;
  const zaslania = (x, y, z) => { const c = kolor(x, y, z); return !!c && filtr(c); };
  const greedy = opcje.greedy !== false, poz = [], nor = [], uv = [], kol = [], idx = [];
  const dodajQuad = (wierz, n, c, ao) => {
    const baza = poz.length / 3, u0 = ((c & 15) + 0.5) / 16, v0 = ((c >> 4) + 0.5) / 16;
    for (let i = 0; i < 4; i++) { const g = naGl(wierz[i][0], wierz[i][1], wierz[i][2]); poz.push(g[0], g[1], g[2]); nor.push(n[0], n[1], n[2]); uv.push(u0, v0); const a = AO_MIEKKIE[ao[i]] ?? 1; kol.push(a, a, a); }
    if (ao[0] + ao[2] < ao[1] + ao[3]) idx.push(baza + 1, baza + 2, baza + 3, baza + 1, baza + 3, baza);
    else idx.push(baza, baza + 1, baza + 2, baza, baza + 2, baza + 3);
  };

  if (!greedy) {
    for (const [k, c] of mapa) {
      const [x, y, z] = k.split(',').map(Number); if (!filtr(c)) continue;
      for (const s of SCIANY) {
        if (zaslania(x + s.d[0], y + s.d[1], z + s.d[2])) continue;
        const wierz = s.c.map((q) => [x + q[0], y + q[1], z + q[2]]), ao = s.c.map((q) => sasiedziKata(zajety, x, y, z, s, q[0], q[1], q[2]));
        dodajQuad(wierz, s.n, c, ao);
      }
    }
  } else {
    let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
    for (const k of mapa.keys()) { const [x, y, z] = k.split(',').map(Number); minx = Math.min(minx, x); miny = Math.min(miny, y); minz = Math.min(minz, z); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); maxz = Math.max(maxz, z); }
    for (const s of SCIANY) {
      const wym = [maxx - minx + 1, maxy - miny + 1, maxz - minz + 1], osD = s.d[0] ? 0 : s.d[1] ? 1 : 2, osU = s.u[0] ? 0 : s.u[1] ? 1 : 2, osV = s.v[0] ? 0 : s.v[1] ? 1 : 2;
      const du = wym[osU], dv = wym[osV], d0 = [minx, miny, minz];
      for (let slice = 0; slice < wym[osD]; slice++) {
        const maska = new Array(du * dv);
        for (let iv = 0; iv < dv; iv++) for (let iu = 0; iu < du; iu++) {
          const p = [0, 0, 0]; p[osD] = d0[osD] + slice; p[osU] = d0[osU] + iu; p[osV] = d0[osV] + iv;
          const c = kolor(p[0], p[1], p[2]); if (!c || !filtr(c) || zaslania(p[0] + s.d[0], p[1] + s.d[1], p[2] + s.d[2])) { maska[iu + iv * du] = null; continue; }
          const ao = s.c.map((q) => sasiedziKata(zajety, p[0], p[1], p[2], s, q[0], q[1], q[2]));
          maska[iu + iv * du] = { c, ao, x: p[0], y: p[1], z: p[2] };
        }
        const uzyte = new Uint8Array(du * dv);
        for (let iv = 0; iv < dv; iv++) for (let iu = 0; iu < du; iu++) {
          const i0 = iu + iv * du, m0 = maska[i0]; if (!m0 || uzyte[i0]) continue;
          const znak = m0.c + ':' + m0.ao.join(','); let w = 1; while (iu + w < du) { const m = maska[iu + w + iv * du]; if (!m || uzyte[iu + w + iv * du] || m.c + ':' + m.ao.join(',') !== znak) break; w++; }
          let h = 1; zew: while (iv + h < dv) { for (let k = 0; k < w; k++) { const m = maska[iu + k + (iv + h) * du]; if (!m || uzyte[iu + k + (iv + h) * du] || m.c + ':' + m.ao.join(',') !== znak) break zew; } h++; }
          for (let dvv = 0; dvv < h; dvv++) for (let duu = 0; duu < w; duu++) uzyte[iu + duu + (iv + dvv) * du] = 1;
          const x = m0.x, y = m0.y, z = m0.z;
          const wierz = s.c.map((q) => { const p = [x, y, z]; if (s.d[osD] > 0) p[osD] += 1; p[osU] += q[osU] ? w : 0; p[osV] += q[osV] ? h : 0; return p; });
          const ao = s.c.map((q, ci) => {
            const vx = x + (q[osU] ? w - 1 : 0) * (osU === 0 ? 1 : 0) + (q[osV] ? h - 1 : 0) * (osV === 0 ? 1 : 0);
            const vy = y + (q[osU] ? w - 1 : 0) * (osU === 1 ? 1 : 0) + (q[osV] ? h - 1 : 0) * (osV === 1 ? 1 : 0);
            const vz = z + (q[osU] ? w - 1 : 0) * (osU === 2 ? 1 : 0) + (q[osV] ? h - 1 : 0) * (osV === 2 ? 1 : 0);
            return sasiedziKata(zajety, vx, vy, vz, s, q[0], q[1], q[2]);
          });
          dodajQuad(wierz, s.n, m0.c, ao);
        }
      }
    }
  }
  return { pozycje: poz, normalne: nor, uv, kolory: kol, indeksy: idx, trojkaty: idx.length / 3 };
}

function paletaDoRysowania(paleta, materialy) {
  const d = new Uint8Array(paleta); d[3] = 0; for (let i = 1; i < 256; i++) d[i * 4 + 3] = szkloKoloru(materialy[i]) ? Math.round(krycie01(materialy[i].alpha) * 255) : 255;
  return d;
}

/* ---------- glTF 2.0 ---------- */
function paletaPng(paleta) { return zakodujPngRgba(paleta, 16, 16); }
function mrPng(materialy) {
  const d = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const m = materialy[i]; d[i * 4] = 0; d[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, m.rough)) * 255); d[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, m.metal)) * 255); d[i * 4 + 3] = 255; } return zakodujPngRgba(d, 16, 16);
}
function emitPng(materialy, paleta) {
  const d = new Uint8Array(1024); for (let i = 0; i < 256; i++) { const m = materialy[i], e = Math.min(1, Math.max(0, m.type === '_emit' ? Math.max(m.emit, m.flux, 0) : 0)); d[i * 4] = Math.round(paleta[i * 4] * e); d[i * 4 + 1] = Math.round(paleta[i * 4 + 1] * e); d[i * 4 + 2] = Math.round(paleta[i * 4 + 2] * e); d[i * 4 + 3] = 255; } return zakodujPngRgba(d, 16, 16);
}
function dopiszBufor(czesci, widoki, dane, extra = {}) {
  let off = czesci.bajty; const pad = (4 - (off % 4)) % 4; if (pad) { czesci.kawalki.push(new Uint8Array(pad)); off += pad; czesci.bajty = off; }
  const u = dane instanceof Uint8Array ? dane : new Uint8Array(dane.buffer, dane.byteOffset, dane.byteLength);
  widoki.push({ buffer: 0, byteOffset: off, byteLength: u.length, ...extra }); czesci.kawalki.push(u); czesci.bajty += u.length; return widoki.length - 1;
}

function dopiszSiatke(czesci, bv, accessors, siatka) {
  const poz = new Float32Array(siatka.pozycje), nor = new Float32Array(siatka.normalne), uv = new Float32Array(siatka.uv), kol = new Float32Array(siatka.kolory);
  const nW = poz.length / 3, idx = nW > 65535 ? new Uint32Array(siatka.indeksy) : new Uint16Array(siatka.indeksy);
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < poz.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], poz[i + k]); max[k] = Math.max(max[k], poz[i + k]); }
  const iPoz = dopiszBufor(czesci, bv, poz, { target: 34962 }), iNor = dopiszBufor(czesci, bv, nor, { target: 34962 }), iUv = dopiszBufor(czesci, bv, uv, { target: 34962 }), iKol = dopiszBufor(czesci, bv, kol, { target: 34962 }), iIdx = dopiszBufor(czesci, bv, idx, { target: 34963 });
  const a0 = accessors.length;
  accessors.push(
    { bufferView: iPoz, componentType: 5126, count: nW, type: 'VEC3', min, max },
    { bufferView: iNor, componentType: 5126, count: nW, type: 'VEC3' },
    { bufferView: iUv, componentType: 5126, count: nW, type: 'VEC2' },
    { bufferView: iKol, componentType: 5126, count: nW, type: 'VEC3' },
    { bufferView: iIdx, componentType: nW > 65535 ? 5125 : 5123, count: idx.length, type: 'SCALAR' },
  );
  return { attributes: { POSITION: a0, NORMAL: a0 + 1, TEXCOORD_0: a0 + 2, COLOR_0: a0 + 3 }, indices: a0 + 4 };
}

export function zVox(bajty, nazwa = 'model', opcje = {}) {
  const p = parsujVox(bajty), mapa = zlozScene(p); if (!mapa.size) blad('w pliku .vox nie ma żadnej bryły');
  const przez = (c) => szkloKoloru(p.materialy[c]);
  const nieprz = voxNaSiatke(p, { ...opcje, mapa, filtr: (c) => !przez(c) }), szklo = voxNaSiatke(p, { ...opcje, mapa, filtr: przez });
  if (!nieprz.indeksy.length && !szklo.indeksy.length) blad('w pliku .vox nie ma żadnej bryły');
  const czesci = { kawalki: [], bajty: 0 }, bv = [], accessors = [], primitives = [], materials = [];
  const images = [{ name: 'paleta', mimeType: 'image/png', uri: wDane(paletaPng(paletaDoRysowania(p.paleta, p.materialy, true)), 'image/png') }];
  const textures = [{ sampler: 0, source: 0, name: 'paleta' }];
  const pbrWspolne = { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 };
  if (p.maMatl) {
    images.push({ name: 'metalicznosc', mimeType: 'image/png', uri: wDane(mrPng(p.materialy), 'image/png') }); textures.push({ sampler: 0, source: 1, name: 'metalicznosc' });
    pbrWspolne.metallicRoughnessTexture = { index: 1 }; pbrWspolne.metallicFactor = 1; pbrWspolne.roughnessFactor = 1;
  }
  let emitTex = -1;
  if (p.maMatl && p.materialy.some((m) => m.type === '_emit' || m.emit > 0 || m.flux > 0)) { images.push({ name: 'swiatlo', mimeType: 'image/png', uri: wDane(emitPng(p.materialy, p.paleta), 'image/png') }); textures.push({ sampler: 0, source: images.length - 1, name: 'swiatlo' }); emitTex = textures.length - 1; }
  const naz = String(nazwa || 'model').slice(0, 60);
  if (nieprz.indeksy.length) {
    const mat = { name: naz, pbrMetallicRoughness: { ...pbrWspolne }, alphaMode: 'MASK', alphaCutoff: 0.05 };
    if (emitTex >= 0) { mat.emissiveTexture = { index: emitTex }; mat.emissiveFactor = [1, 1, 1]; }
    materials.push(mat); primitives.push({ ...dopiszSiatke(czesci, bv, accessors, nieprz), material: materials.length - 1 });
  }
  if (szklo.indeksy.length) {
    const mat = { name: naz + ' szkło', pbrMetallicRoughness: { ...pbrWspolne }, alphaMode: 'BLEND' };
    if (emitTex >= 0) { mat.emissiveTexture = { index: emitTex }; mat.emissiveFactor = [1, 1, 1]; }
    materials.push(mat); primitives.push({ ...dopiszSiatke(czesci, bv, accessors, szklo), material: materials.length - 1 });
  }
  const caly = new Uint8Array(czesci.bajty); let q = 0; for (const x of czesci.kawalki) { caly.set(x, q); q += x.length; }
  const json = {
    asset: { version: '2.0', generator: 'Jaskinia, z .vox' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: naz, mesh: 0 }],
    meshes: [{ name: naz, primitives }],
    materials, images, textures, samplers: [{ magFilter: 9728, minFilter: 9728, wrapS: 33071, wrapT: 33071 }],
    accessors, bufferViews: bv, buffers: [{ byteLength: caly.length, uri: wDane(caly, 'application/octet-stream') }],
  };
  return { rodzaj: 'gltf', bin: null, json, materialy: p.materialy, paleta: p.paleta };
}
