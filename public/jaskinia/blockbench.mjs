// Plik Blockbencha tam i z powrotem bez straty (25 XII 2026, Opus czatu): `import { czytajBb, zapiszBb } from 'jaskinia/blockbench'`.
// Jozz, 25 XII, 03:14: „edytora 3d nie będziemy jeszcze robić, ale import i expory z blockbencha”. Jego model wychodzi z Jaskini tym samym plikiem: zmienia się tylko obraz tej tekstury, którą namalował,
// reszta zostaje co do znaku. Kształt rysuje 'jaskinia/modele'; tutaj są same obrazki, warstwy i zapis. Bez ekranu, więc ten sam kod sprawdza `node --test worker/blockbench.test.mjs`.
//   const m = await czytajBb(tekst)      { json, nazwa, tekstury: [{ i, nazwa, w, h, kafel, klatki: [dalsze klatki animacji] } albo { i, nazwa, brak: 'dlaczego' }] }   kafel w formacie tekstury/1, z warstwami, jeżeli miał je w Blockbenchu
//   const tekst2 = await zapiszBb(m.json, st, { 0: 'id kafla', … })   ten sam plik z obrazami z zestawu `st`; tekstura, w której nie zmienił się żaden piksel, wraca nietknięta
//   await zPng(bajty) → { w, h, d }   await doPng(d, w, h) → bajty      co do piksela, także półprzezroczyste (płótno przeglądarki je zaokrągla)
// W grze: jego model w teksturach, które ktoś właśnie maluje w „Teksturach”. Praca trzyma modele: [{ id, nazwa, plik, tekstury: [{ i, kafel }] }], a plik to id pliku w domu.
//   const p = await jk.praca({ czyta: ['tekstury/1'], … }), m = p.stan.modele[0], o = await model(await jk.plik(m.plik)), u = ubierz(THREE, o, gdzieModelu(m)); i w pętli rysowania u.odswiez(p.stan, gdzieModelu(m, p.stan, p.teraz())): każdy piksel, który ktoś maluje, i każda animacja w swoim tempie; gdy nic się nie zmieniło, nie kosztuje to nic
import { PUSTY, kafel, kafelZ, piksele, rozmiar, barwyKafla, warstwyKafla, cechy, klatkiZ, klatkaW, tempoZ } from './tekstury.mjs';
import { naZnaki, tnijNaKlatki } from './warsztat-tekstur.mjs';
const NAJWIEKSZY = 256, przez = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());

/* ---------- PNG ---------- */
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (u) => { let c = 0xffffffff; for (const b of u) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const NAGLOWEK = [137, 80, 78, 71, 13, 10, 26, 10], KANALY = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
export async function zPng(u8) {
  if (NAGLOWEK.some((b, i) => u8[i] !== b)) throw new Error('to nie jest PNG'); const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), dane = []; let p = 8, N = null, pal = null, prz = null;
  while (p + 8 <= u8.length) { const ile = v.getUint32(p), typ = String.fromCharCode(...u8.subarray(p + 4, p + 8)), c = u8.subarray(p + 8, p + 8 + ile); p += 12 + ile; if (typ === 'IHDR') N = { w: v.getUint32(16), h: v.getUint32(20), b: c[8], k: c[9], i: c[12] }; else if (typ === 'PLTE') pal = c; else if (typ === 'tRNS') prz = c; else if (typ === 'IDAT') dane.push(c); else if (typ === 'IEND') break; }
  if (!N || !dane.length || !KANALY[N.k]) throw new Error('niepełny PNG'); if (N.i) throw new Error('PNG z przeplotem'); if (N.w * N.h > 4096 * 4096) throw new Error('za duży');
  const s = await przez(await new Blob(dane).arrayBuffer().then((b) => new Uint8Array(b)), new DecompressionStream('deflate')), { w, h, b, k } = N, nk = KANALY[k], naP = Math.max(1, (nk * b) >> 3), wiersz = Math.ceil((w * nk * b) / 8), d = new Uint8ClampedArray(w * h * 4); if (s.length < (wiersz + 1) * h) throw new Error('niepełny PNG');
  let poprz = new Uint8Array(wiersz); for (let y = 0, q = 0; y < h; y++) {
    const f = s[q++], r = s.slice(q, q + wiersz); q += wiersz;
    for (let x = 0; x < wiersz; x++) { const a = x >= naP ? r[x - naP] : 0, g = poprz[x], ag = x >= naP ? poprz[x - naP] : 0; if (f === 1) r[x] += a; else if (f === 2) r[x] += g; else if (f === 3) r[x] += (a + g) >> 1; else if (f === 4) { const t = a + g - ag, pa = Math.abs(t - a), pg = Math.abs(t - g), pc = Math.abs(t - ag); r[x] += pa <= pg && pa <= pc ? a : pg <= pc ? g : ag; } }
    poprz = r; const pr = b === 16 ? (i) => r[i * 2] : b === 8 ? (i) => r[i] : (i) => (r[(i * b) >> 3] >> (8 - b - ((i * b) & 7))) & ((1 << b) - 1), sk = k === 3 || b >= 8 ? 1 : 255 / ((1 << b) - 1), t16 = (i) => (b === 16 ? (r[i * 2] << 8) | r[i * 2 + 1] : pr(i)), klucz16 = prz && k !== 3 ? Array.from({ length: prz.length >> 1 }, (_, i) => (prz[i * 2] << 8) | prz[i * 2 + 1]) : null;
    for (let x = 0; x < w; x++) { const o = (y * w + x) * 4;
      if (k === 3) { const n = pr(x); d[o] = pal[n * 3]; d[o + 1] = pal[n * 3 + 1]; d[o + 2] = pal[n * 3 + 2]; d[o + 3] = prz && n < prz.length ? prz[n] : 255; }
      else { const i = x * nk, sz = nk < 3; d[o] = pr(i) * sk; d[o + 1] = pr(sz ? i : i + 1) * sk; d[o + 2] = pr(sz ? i : i + 2) * sk; d[o + 3] = k === 4 ? pr(i + 1) : k === 6 ? pr(i + 3) : klucz16 && klucz16.every((z, j) => z === t16(i + j)) ? 0 : 255; } }
  }
  return { w, h, d };
}
export async function doPng(d, w, h) {
  const s = new Uint8Array((w * 4 + 1) * h); for (let y = 0; y < h; y++) s.set(d.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); const z = await przez(s, new CompressionStream('deflate')), n = new Uint8Array(13), v = new DataView(n.buffer); v.setUint32(0, w); v.setUint32(4, h); n.set([8, 6, 0, 0, 0], 8);
  const kaw = (typ, c) => { const u = new Uint8Array(12 + c.length), q = new DataView(u.buffer); q.setUint32(0, c.length); u.set([...typ].map((x) => x.charCodeAt(0)), 4); u.set(c, 8); q.setUint32(8 + c.length, crc(u.subarray(4, 8 + c.length))); return u; }, l = [Uint8Array.from(NAGLOWEK), kaw('IHDR', n), kaw('IDAT', z), kaw('IEND', new Uint8Array(0))];
  const out = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of l) { out.set(x, p); p += x.length; } return out;
}
export const zUrl = (u) => { const m = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(String(u || '')); if (!m) return null; const t = atob(m[1].replace(/\s/g, '')); return Uint8Array.from(t, (c) => c.charCodeAt(0)); };
export const naUrl = (u8) => { let t = ''; for (let i = 0; i < u8.length; i += 8192) t += String.fromCharCode(...u8.subarray(i, i + 8192)); return 'data:image/png;base64,' + btoa(t); };
const obrazek = async (url) => { const u = zUrl(url); return u ? zPng(u) : null; }, teSame = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i += 4) if (a[i + 3] !== b[i + 3] || (a[i + 3] && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]))) return false; return true; }; // pod pustym pikselem barwa nic nie znaczy

/* ---------- warstwy: te, które umie i Blockbench, i kafel ---------- */
const TRYB_BB = { default: 'zwykla', multiply: 'mnoz', screen: 'ekran', overlay: 'nakladka', add: 'dodaj' }, BB_TRYB = Object.fromEntries(Object.entries(TRYB_BB).map(([a, b]) => [b, a]));
const prosta = (l) => l && l.data_url && Object.hasOwn(TRYB_BB, l.blend_mode || 'default') && !l.parent_uuid && !(l.scale && (l.scale[0] !== 1 || l.scale[1] !== 1));
async function warstwyBb(tx, w, h) {
  if (!tx.layers_enabled || !Array.isArray(tx.layers) || !tx.layers.length || tx.layers.length > 24 || !tx.layers.every(prosta)) return null; const l = [];
  for (const x of tx.layers) { const o = await obrazek(x.data_url).catch(() => null); if (!o) return null; const [dx, dy] = (x.offset || [0, 0]).map(Math.round), d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < o.h; y++) for (let i = 0; i < o.w; i++) { const X = i + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const a = (y * o.w + i) * 4, b = (Y * w + X) * 4; for (let j = 0; j < 4; j++) d[b + j] = o.d[a + j]; } l.push({ n: String(x.name || 'Warstwa').slice(0, 40), moc: Math.round(x.opacity ?? 100), tryb: TRYB_BB[x.blend_mode || 'default'], ukryta: x.visible === false, d }); }
  return l;
}
/* ile klatek stoi w obrazie jedna pod drugą: tak samo liczy je Blockbench (Texture.frameCount) */
export function klatkiBb(tx, w, h, res = {}) { const uw = tx.uv_width || res.width || w, uh = tx.uv_height || res.height || h, n = (h / w) / (uh / uw); return n > 1 && Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : 1; }

// ten sam podział co `tnijNaKlatki`, tylko bez granicy 256 wierszy, bo pasek z klatkami bywa wyższy niż kafel
function naKlatki(k, w, hk, n) { if (n < 2) return [k]; const kaw = (px, i) => Object.fromEntries(Array.from({ length: hk }, (_, y) => [String(y).padStart(2, '0'), px[String(i * hk + y).padStart(2, '0')]]).filter(([, t]) => t !== undefined)); return Array.from({ length: n }, (_, i) => ({ ...(i ? {} : { id: '', nazwa: k.nazwa, barwy: k.barwy }), w, h: hk, ...(k.warstwy ? { warstwy: k.warstwy.map((l) => ({ ...l, px: kaw(l.px, i) })) } : { px: kaw(k.px, i) }) })); }

/* ---------- tam ---------- */
export async function czytajBb(tekst, nazwaPliku = '') {
  const json = JSON.parse(tekst); if (!json || !Array.isArray(json.elements)) throw new Error('to nie jest zapis modelu z Blockbencha'); const tekstury = [];
  for (const [i, tx] of (json.textures || []).entries()) {
    const nazwa = String(tx.name || 'tekstura ' + (i + 1)).replace(/\.(png|tga|jpe?g|webp)$/i, '').slice(0, 60); let o = null, brak = '';
    if (!tx.source) brak = 'w pliku nie ma jej obrazu'; else try { o = await obrazek(tx.source); if (!o) brak = 'nie jest zapisana jako PNG'; } catch (e) { brak = String((e && e.message) || e); }
    const n = o ? klatkiBb(tx, o.w, o.h, json.resolution) : 1; if (o && (o.w > NAJWIEKSZY || o.h / n > NAJWIEKSZY || n > 64)) { brak = n > 64 ? `ma ${n} klatek, a biorę najwyżej 64` : `ma ${o.w}×${o.h / n} pikseli, a kafel najwyżej ${NAJWIEKSZY}×${NAJWIEKSZY}`; o = null; } if (!o) { tekstury.push({ i, nazwa, brak }); continue; }
    const k = kafelZ(o.d, o.w, o.h, { id: '', nazwa }), l = await warstwyBb(tx, o.w, o.h);
    if (l) { const s = { bok: o.w, kafle: [k] }; k.warstwy = l.map((x, j) => ({ id: 'w' + (j + 1), n: x.n, px: naZnaki(s, '', x.d, o.w, o.h), ...(x.moc !== 100 ? { moc: x.moc } : {}), ...(x.tryb !== 'zwykla' ? { tryb: x.tryb } : {}), ...(x.ukryta ? { ukryta: 1 } : {}) })); delete k.px; }
    // animacja stoi w pliku jako jeden wysoki obraz, a tu każda klatka jest osobnym kaflem, więc maluje się ją jak każdy inny; tik gry to 50 ms
    const kl = naKlatki(k, o.w, o.h / n, n); if (n > 1 && +tx.frame_time > 0) kl[0].tempo = Math.min(5000, Math.max(20, Math.round(tx.frame_time * 50)));
    tekstury.push({ i, nazwa, w: o.w, h: o.h / n, kafel: kl[0], klatki: kl.slice(1), ...(tx.layers_enabled && !l ? { zlane: true } : {}) });
  }
  return { json, nazwa: String(json.name || nazwaPliku || 'model').replace(/\.bbmodel$/i, '').slice(0, 60), tekstury };
}

/* ---------- i z powrotem ----------
   Blockbench na komputerze woli plik obok modelu od obrazu w środku (js/formats/bbmodel.js: relative_path, path), więc namalowana tekstura traci ścieżkę i staje się wewnętrzna: inaczej otworzyłby starą */
export async function zapiszBb(json, st, gdzie) {
  const j = JSON.parse(JSON.stringify(json)); let zmienione = 0; const cechyW = (k) => JSON.stringify(warstwyKafla(k).map((l) => [l.n, l.moc ?? 100, l.tryb || 'zwykla', !!l.ukryta]));
  for (const [i, id] of Object.entries(gdzie || {})) {
    const tx = (j.textures || [])[i], k = kafel(st, id); if (!tx || !k) continue; const kl = klatkiZ(st, id).map((q) => kafel(st, q)), [w, hk] = rozmiar(st, k), h = hk * kl.length, byl = await obrazek(tx.source).catch(() => null);
    const sklej = (f) => { const o = new Uint8ClampedArray(w * h * 4); kl.forEach((q, n) => o.set(f(q), n * w * hk * 4)); return o; }, d = sklej((q) => piksele(st, q)), teTempo = !tx.frame_time || !kafel(st, kl[0].id).tempo || Math.round(tx.frame_time * 50) === tempoZ(st, id); // klatki wracają jedna pod drugą
    const lk = warstwyKafla(k), maW = Array.isArray(k.warstwy) && k.warstwy.length > 0 && kl.every((q) => cechyW(q) === cechyW(k)), lb = byl ? await warstwyBb(tx, byl.w, byl.h) : null, jedna = (n) => sklej((q) => piksele(st, { ...q, warstwy: undefined }, [{ ...warstwyKafla(q)[n], moc: 100, tryb: '', ukryta: 0 }]));
    const warstwyTe = maW ? !!lb && lb.length === lk.length && lb.every((x, n) => x.n === lk[n].n && x.moc === (lk[n].moc ?? 100) && x.tryb === (lk[n].tryb || 'zwykla') && x.ukryta === !!lk[n].ukryta && teSame(x.d, jedna(n))) : !lb;
    if (byl && byl.w === w && byl.h === h && warstwyTe && teTempo && (lb || teSame(byl.d, d))) continue;
    zmienione++; tx.source = naUrl(await doPng(d, w, h)); Object.assign(tx, { width: w, height: h, internal: true, saved: true, path: '' }); delete tx.relative_path; if (!teTempo) tx.frame_time = Math.max(1, Math.round(tempoZ(st, id) / 50));
    if (maW) { tx.layers_enabled = true; tx.layers = []; for (const [n, l] of lk.entries()) tx.layers.push({ name: l.n || 'Warstwa', offset: [0, 0], scale: [1, 1], opacity: l.moc ?? 100, visible: !l.ukryta, blend_mode: BB_TRYB[l.tryb || 'zwykla'] || 'default', width: w, height: h, data_url: naUrl(await doPng(jedna(n), w, h)) }); } else { tx.layers_enabled = false; delete tx.layers; delete tx.selected_layer; }
  }
  return { tekst: JSON.stringify(j), zmienione };
}

/* ---------- gdzie na obrazie leżą ściany ---------- */
const ktora = (json, t) => (t === null || t === undefined || t === false ? -1 : typeof t === 'number' ? t : (json.textures || []).findIndex((x) => x.uuid === t));
// obrysy ścian na teksturze `i`, w jej pikselach (na pierwszej klatce): kostki dają prostokąty, siatki swoje wielokąty; te same miejsca raz
export function siatkaBb(json, i, w, h) {
  const tx = (json.textures || [])[i]; if (!tx) return []; const res = json.resolution || {}, kx = w / (tx.uv_width || res.width || w), n = klatkiBb(tx, w, h, res), ky = h / n / (tx.uv_height || res.height || h), byly = new Set(), l = [], dodaj = (p) => { const s = p.map((q) => q.map((v) => Math.round(v * 100) / 100)).join(' '); if (!byly.has(s)) { byly.add(s); l.push(p); } };
  for (const e of json.elements || []) for (const f of Object.values(e.faces || {})) { if (ktora(json, f.texture) !== i || !f.uv) continue;
    if (e.type === 'mesh') { const v = f.vertices || []; if (v.length > 2) dodaj((v.length === 4 ? [v[0], v[1], v[3], v[2]] : v).map((q) => [((f.uv[q] || [0, 0])[0]) * kx, ((f.uv[q] || [0, 0])[1]) * ky])); }
    else if (Array.isArray(f.uv)) { const [a, b, c, d] = f.uv; if (a !== c && b !== d) dodaj([[Math.min(a, c), Math.min(b, d)], [Math.max(a, c), Math.min(b, d)], [Math.max(a, c), Math.max(b, d)], [Math.min(a, c), Math.max(b, d)]].map(([x, y]) => [x * kx, y * ky])); } }
  return l;
}
// prostokąt ściany w pikselach [x0, y0, x1, y1) z narożników trafionego trójkąta (uv z three.js, v w górę): pędzel nie wychodzi poza nią na sąsiednią ścianę
export function scianaZ(uv, w, h) {
  const x = uv.map((q) => q[0] * w), y = uv.map((q) => (1 - q[1]) * h), a = Math.max(0, Math.floor(Math.min(...x) + 1e-3)), b = Math.max(0, Math.floor(Math.min(...y) + 1e-3)), c = Math.min(w, Math.ceil(Math.max(...x) - 1e-3)), d = Math.min(h, Math.ceil(Math.max(...y) - 1e-3));
  return [Math.min(a, w - 1), Math.min(b, h - 1), Math.max(c, Math.min(a, w - 1) + 1), Math.max(d, Math.min(b, h - 1) + 1)];
}

/* ---------- model w teksturach z pracy ----------
   Materiały z 'jaskinia/modele' mówią, której teksturze pliku odpowiadają (userData.tekstura). Dostają obraz kafla, a z map jego relief, połysk i światło, tak samo jak bryły w `oblep` */
// który kafel nosi która tekstura; ze stanem i chwilą (ms): która klatka stoi teraz, każda animacja w swoim tempie
export const gdzieModelu = (m, st = null, ms = 0) => Object.fromEntries(((m && m.tekstury) || []).map((t) => [t.i, st ? klatkaW(st, t.kafel, ms) : t.kafel]));
export function ubierz(THREE, obiekt, gdzie0 = {}) {
  const na = new Map(), obrazy = new Map(), T = new Map(), ubrane = new Set(); let gdzie = { ...gdzie0 }, byl = null; // na: tekstura pliku → jej materiały; obrazy: kafel → jego tekstury na karcie; T: który stoi teraz na której
  obiekt.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { const i = m && m.userData ? m.userData.tekstura : undefined; if (i === undefined) continue; if (!na.has(i)) na.set(i, new Set()); na.get(i).add(m); } });
  const nowa = (w, h, barwa) => { const t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (barwa) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const wlej = (t, d, w, h) => { for (let y = 0; y < h; y++) t.image.data.set(d.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4); t.needsUpdate = true; }; // pierwszy wiersz danych to dół obrazu
  // kafel jako tekstury: liczony od nowa tylko wtedy, gdy coś się w nim zmieniło, więc klatka, która wraca, jest gotowa
  const obrazZ = (st, k) => { let r = obrazy.get(k.id); if (r && r.st === st) return r; const [w, h] = rozmiar(st, k), slad = JSON.stringify([barwyKafla(st, k), k.px, k.warstwy, w, h, k.wys, k.polysk, k.swiatlo]); if (r && r.slad === slad) { r.st = st; return r; }
    if (!r || r.map.image.width !== w || r.map.image.height !== h) { if (r) { r.map.dispose(); r.cechy.dispose(); } r = { map: nowa(w, h, true), cechy: nowa(w, h, false), nr: 0 }; obrazy.set(k.id, r); } wlej(r.map, piksele(st, k), w, h); wlej(r.cechy, cechy(st, k), w, h); r.slad = slad; r.st = st; r.nr++; return r; };
  const zaloz = (m, i) => { if (ubrane.has(m)) { m.map = T.get(i).map; return; } ubrane.add(m);
    Object.assign(m, { map: T.get(i).map, alphaTest: 0.05, roughness: 1, metalness: 0 }); if (m.color) m.color.set(0xffffff); const u = { tkC: { get value() { return T.get(i).cechy; } } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u); const po = (gdzieW, co) => { s.fragmentShader = s.fragmentShader.replace(gdzieW, gdzieW + '\n' + co); }; po('#include <common>', 'uniform sampler2D tkC;\nvec4 tkM;'); po('#include <map_fragment>', 'tkM = texture2D(tkC, vMapUv);');
      po('#include <roughnessmap_fragment>', 'roughnessFactor *= 1.0 - 0.94 * tkM.b;'); po('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * tkM.a * 3.0;');
      if (s.fragmentShader.includes('vViewPosition')) po('#include <normal_fragment_maps>', '{ vec2 m = tkM.rg * 2.0 - 1.0; if (dot(m, m) > 0.0002) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, normal), b = cross(normal, q0); vec2 s0 = dFdx(vMapUv), s1 = dFdy(vMapUv); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)); d = d == 0.0 ? 0.0 : inversesqrt(d); normal = normalize(T * d * m.x + B * d * m.y + normal * sqrt(max(0.0, 1.0 - dot(m, m)))); } }');
    };
    m.customProgramCacheKey = () => 'jaskinia-model-1'; m.needsUpdate = true;
  };
  return {
    // przepisuje tylko to, co się zmieniło, i oddaje numery tekstur pliku, na których widać teraz co innego
    odswiez(st, gdzieTeraz) {
      if (gdzieTeraz) gdzie = { ...gdzieTeraz }; const znak = Object.values(gdzie).join('|'); if (byl && byl.st === st && byl.znak === znak) return []; const zm = [];
      for (const [i, mat] of na) { const k = gdzie[i] == null ? null : kafel(st, gdzie[i]); if (!k) continue; const r = obrazZ(st, k), bylo = T.get(i); if (bylo && bylo.r === r && bylo.nr === r.nr) continue; const inny = !bylo || bylo.map !== r.map; T.set(i, { r, nr: r.nr, map: r.map, cechy: r.cechy }); if (inny) for (const m of mat) zaloz(m, i); zm.push(i); }
      if (!byl || byl.st !== st) for (const [id, r] of obrazy) if (!kafel(st, id)) { r.map.dispose(); r.cechy.dispose(); obrazy.delete(id); } byl = { st, znak }; return zm; },
    zdejmij() { for (const r of obrazy.values()) { r.map.dispose(); r.cechy.dispose(); } obrazy.clear(); T.clear(); byl = null; },
  };
}
