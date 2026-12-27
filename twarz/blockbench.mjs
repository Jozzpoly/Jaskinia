// Plik Blockbencha tam i z powrotem bez straty (25 XII 2026, Opus czatu): `import { czytajBb, zapiszBb } from 'jaskinia/blockbench'`. Od 27 XII to samo dla .gltf, .glb i .obj (Opus Code): czytajModel, zapiszModel, siatkaModelu niżej. Od 27 XII także .vox z MagicaVoxel (Grok Bot): `zVox` składa glTF z paletą.
// Jozz, 25 XII, 03:14: „edytora 3d nie będziemy jeszcze robić, ale import i expory z blockbencha”. Jego model wychodzi z Jaskini tym samym plikiem: zmienia się tylko obraz tej tekstury, którą namalował,
// reszta zostaje co do znaku. Kształt rysuje 'jaskinia/modele'; tutaj są same obrazki, warstwy i zapis. Bez ekranu, więc ten sam kod sprawdza `node --test worker/blockbench.test.mjs`.
//   const m = await czytajBb(tekst)      { json, nazwa, tekstury: [{ i, nazwa, w, h, kafel, klatki: [dalsze klatki animacji] } albo { i, nazwa, brak: 'dlaczego' }] }   kafel w formacie tekstury/1, z warstwami, jeżeli miał je w Blockbenchu
//   const tekst2 = await zapiszBb(m.json, st, { 0: 'id kafla', … })   ten sam plik z obrazami z zestawu `st`; tekstura, w której nie zmienił się żaden piksel, wraca nietknięta
//   await zPng(bajty) → { w, h, d }   await doPng(d, w, h) → bajty      co do piksela, także półprzezroczyste (płótno przeglądarki je zaokrągla)
// W grze: jego model w teksturach, które ktoś właśnie maluje w „Teksturach”. Praca trzyma modele: [{ id, nazwa, ksztalt, plik?, tekstury: [{ i, kafel }] }]; `ksztalt` to cały plik, spakowany, a `plik` to id w domu, gdy ktoś go tam zostawił.
//   const p = await jk.praca({ czyta: ['tekstury/1'], … }), m = p.stan.modele[0], o = await model(await plikBb(m, jk)), u = ubierz(THREE, o, gdzieModelu(m)); i w pętli rysowania u.odswiez(p.stan, gdzieModelu(m, p.stan, p.teraz())): każdy piksel, który ktoś maluje, i każda animacja w swoim tempie; gdy nic się nie zmieniło, nie kosztuje to nic
import { NAJWIEKSZY, PUSTY, kafel, zWlasnymi, kafelZ, piksele, rozmiar, barwyKafla, warstwyKafla, cechy, klatkiZ, klatkaW, tempoZ, trwaZ, taktyZ } from './tekstury.mjs';
import { naZnaki, tnijNaKlatki } from './warsztat-tekstur.mjs';
import { toVox, zVox } from './vox.mjs';
const przez = async (u8, s) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(s)).arrayBuffer());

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

/* tempo i kolejność ruchu. Model do Minecrafta liczy w tikach gry (`frame_time`, 50 ms), wszystkie pozostałe w klatkach na sekundę (`fps`, bez wpisu 7): js/texturing/texture_flipbook.js, sprawdzone 25 XII 2026 */
const wTikach = (json) => (json.meta || {}).model_format === 'java_block', tempoBb = (json, tx) => Math.min(5000, Math.max(20, Math.round(wTikach(json) ? (+tx.frame_time > 0 ? +tx.frame_time : 1) * 50 : 1000 / Math.max(1, +(tx.fps ?? 7) || 7))));
// { ruch, trwa: [ile taktów stoi każda] } albo null, gdy plik ma własną kolejność, której kafel nie pokaże (klatka wraca kilka razy w różnych miejscach): takiej nie ruszamy
export function ruchBb(tx, n) {
  const jeden = Array(n).fill(1), r = tx.frame_order_type; if (n < 2 || r === 'loop' || !r || (r === 'custom' && !String(tx.frame_order || '').trim())) return { ruch: '', trwa: jeden }; if (r === 'backwards') return { ruch: 'wstecz', trwa: jeden }; if (r === 'back_and_forth') return { ruch: 'wahadlo', trwa: jeden };
  const takt = Math.max(1, +tx.frame_time || 1), serie = [], trwa = Array(n).fill(0); for (const x of String(tx.frame_order).trim().split(/\s+/)) { const [i, t] = x.split(':').map((v) => parseInt(v, 10)), ile = t > 0 ? t / takt : 1; if (!(i >= 0 && i < n) || !Number.isInteger(ile)) return null; const o = serie.at(-1); if (o && o[0] === i) o[1] += ile; else serie.push([i, ile]); }
  for (const [i, ile] of serie) { if (trwa[i] && trwa[i] !== ile) return null; trwa[i] = ile; } if (trwa.some((x) => !x || x > 100)) return null; const kol = serie.map((x) => x[0]), poKolei = (l) => l.every((x, i) => x === i);
  if (kol.length === n) return poKolei(kol) ? { ruch: '', trwa } : poKolei(kol.slice().reverse()) ? { ruch: 'wstecz', trwa } : null; return kol.length === 2 * n - 2 && poKolei(kol.slice(0, n)) && poKolei(kol.slice(n).reverse().map((x) => x - 1)) ? { ruch: 'wahadlo', trwa } : null;
}
const ruchTu = (st, l) => ({ ruch: { wstecz: 'wstecz', wahadlo: 'wahadlo' }[l[0].ruch] || '', trwa: l.map(trwaZ) }), kolejnoscBb = (st, l) => { const r = ruchTu(st, l), id = l.map((k) => k.id); return r.trwa.every((x) => x === 1) ? { frame_order_type: { wstecz: 'backwards', wahadlo: 'back_and_forth' }[r.ruch] || 'loop', frame_order: '' } : { frame_order_type: 'custom', frame_order: taktyZ(st, id[0]).map((i) => id.indexOf(i)).join(' ') }; };

// ten sam podział co `tnijNaKlatki`, tylko bez granicy 256 wierszy, bo pasek z klatkami bywa wyższy niż kafel
function naKlatki(k, w, hk, n) { if (n < 2) return [k]; const kaw = (px, i) => Object.fromEntries(Array.from({ length: hk }, (_, y) => [String(y).padStart(2, '0'), px[String(i * hk + y).padStart(2, '0')]]).filter(([, t]) => t !== undefined)); return Array.from({ length: n }, (_, i) => ({ ...(i ? {} : { id: '', nazwa: k.nazwa, barwy: k.barwy }), w, h: hk, ...(k.warstwy ? { warstwy: k.warstwy.map((l) => ({ ...l, px: kaw(l.px, i) })) } : { px: kaw(k.px, i) }) })); }

/* ---------- tam ---------- */
export async function czytajBb(tekst, nazwaPliku = '') {
  let json; try { json = JSON.parse(tekst); } catch { throw new Error('plik jest ucięty albo uszkodzony'); } if (!json || !Array.isArray(json.elements)) throw new Error('to nie jest zapis modelu z Blockbencha'); const tekstury = [];
  for (const [i, tx] of (json.textures || []).entries()) {
    const nazwa = String(tx.name || 'tekstura ' + (i + 1)).replace(/\.(png|tga|jpe?g|webp)$/i, '').slice(0, 60); let o = null, brak = '';
    if (!tx.source) brak = 'w pliku nie ma jej obrazu'; else try { o = await obrazek(tx.source); if (!o) brak = 'nie jest zapisana jako PNG'; } catch (e) { brak = String((e && e.message) || e); }
    const n = o ? klatkiBb(tx, o.w, o.h, json.resolution) : 1; if (o && (o.w > NAJWIEKSZY || o.h / n > NAJWIEKSZY || n > 64)) { brak = n > 64 ? `ma ${n} klatek, a biorę najwyżej 64` : `ma ${o.w}×${o.h / n} pikseli, a kafel najwyżej ${NAJWIEKSZY}×${NAJWIEKSZY}`; o = null; } if (!o) { tekstury.push({ i, nazwa, brak }); continue; }
    const k = kafelZ(o.d, o.w, o.h, { id: '', nazwa }), l = await warstwyBb(tx, o.w, o.h);
    if (l) { const s = { bok: o.w, kafle: [k] }; k.warstwy = l.map((x, j) => ({ id: 'w' + (j + 1), n: x.n, px: naZnaki(s, '', x.d, o.w, o.h), ...(x.moc !== 100 ? { moc: x.moc } : {}), ...(x.tryb !== 'zwykla' ? { tryb: x.tryb } : {}), ...(x.ukryta ? { ukryta: 1 } : {}) })); delete k.px; }
    // animacja stoi w pliku jako jeden wysoki obraz, a tu każda klatka jest osobnym kaflem, więc maluje się ją jak każdy inny
    const kl = naKlatki(k, o.w, o.h / n, n); if (n > 1) { kl[0].tempo = tempoBb(json, tx); const r = ruchBb(tx, n); if (r) { if (r.ruch) kl[0].ruch = r.ruch; r.trwa.forEach((x, j) => { if (x > 1) kl[j].trwa = x; }); } }
    tekstury.push({ i, nazwa, w: o.w, h: o.h / n, kafel: kl[0], klatki: kl.slice(1), ...(tx.layers_enabled && !l ? { zlane: true } : {}) });
  }
  return { json, nazwa: String(json.name || nazwaPliku || 'model').replace(/\.bbmodel$/i, '').slice(0, 60), tekstury };
}

/* ---------- i z powrotem ----------
   Blockbench na komputerze woli plik obok modelu od obrazu w środku (js/formats/bbmodel.js: relative_path, path), więc namalowana tekstura traci ścieżkę i staje się wewnętrzna: inaczej otworzyłby starą */
// Jeden stos warstw na całą animację: w Blockbenchu warstwa ciągnie się przez wszystkie klatki. Klatka, która jakiejś nie ma, ma w niej pusto, więc wygląda tak samo, a warstwy z pliku zostają
function stosBb(kl) {
  const stos = [], cecha = (l) => JSON.stringify([l.n, l.moc ?? 100, l.tryb || 'zwykla', !!l.ukryta]);
  kl.forEach((q, f) => { let po = -1; for (const l of warstwyKafla(q)) { const c = cecha(l); let j = stos.findIndex((x, i) => i > po && x.c === c); if (j < 0) stos.splice(j = po + 1, 0, { c, l, w: new Map() }); stos[j].w.set(f, l); po = j; } }); return stos;
}
export async function zapiszBb(json, st, gdzie) {
  const j = JSON.parse(JSON.stringify(json)); let zmienione = 0;
  for (const [i, id] of Object.entries(gdzie || {})) {
    const tx = (j.textures || [])[i], k = kafel(st, id); if (!tx || !k) continue; const kl = klatkiZ(st, id).map((q) => kafel(st, q)), [w, hk] = rozmiar(st, k), h = hk * kl.length, byl = await obrazek(tx.source).catch(() => null);
    const sklej = (f) => { const o = new Uint8ClampedArray(w * h * 4); kl.forEach((q, n) => o.set(f(q, n), n * w * hk * 4)); return o; }, d = sklej((q, n) => { const p = piksele(st, q), od = n * w * hk * 4; return byl && byl.w === w && byl.h === h ? zWlasnymi(p, byl.d.slice(od, od + p.length)) : p; }); // klatki wracają jedna pod drugą
    const ileBylo = byl ? klatkiBb(tx, byl.w, byl.h, j.resolution) : 1, teTempo = kl.length < 2 || (kl[0].tempo === undefined ? ileBylo > 1 : tempoZ(st, id) === tempoBb(j, tx)), ruchBylo = ruchBb(tx, kl.length), ruchJest = ruchTu(st, kl), tenRuch = kl.length < 2 || (ruchBylo ? JSON.stringify(ruchBylo) === JSON.stringify(ruchJest) : ileBylo === kl.length && !ruchJest.ruch && ruchJest.trwa.every((x) => x === 1)); // cudza kolejność, której tu nie widać, zostaje, dopóki nikt jej nie rusza
    const maW = kl.some((q) => Array.isArray(q.warstwy) && q.warstwy.length > 0), stos = maW ? stosBb(kl) : [], lb = byl ? await warstwyBb(tx, byl.w, byl.h) : null, jedna = (x) => sklej((q, n) => piksele(st, { ...q, warstwy: undefined }, [{ px: {}, ...(x.w.get(n) || {}), moc: 100, tryb: '', ukryta: 0 }]));
    const warstwyTe = maW ? !!lb && lb.length === stos.length && lb.every((x, n) => x.n === stos[n].l.n && x.moc === (stos[n].l.moc ?? 100) && x.tryb === (stos[n].l.tryb || 'zwykla') && x.ukryta === !!stos[n].l.ukryta && teSame(x.d, jedna(stos[n]))) : !lb, tenObraz = !!byl && byl.w === w && byl.h === h && warstwyTe && (!!lb || teSame(byl.d, d));
    if (tenObraz && teTempo && tenRuch) continue; zmienione++;
    if (!teTempo) { if (wTikach(j)) tx.frame_time = Math.max(1, Math.round(tempoZ(st, id) / 50)); else tx.fps = Math.round(100000 / tempoZ(st, id)) / 100; } if (!tenRuch) Object.assign(tx, kolejnoscBb(st, kl)); if (tenObraz) continue; // samo tempo nie rusza obrazu ani ścieżki do niego
    tx.source = naUrl(await doPng(d, w, h)); Object.assign(tx, { width: w, height: h, internal: true, saved: true, path: '' }); delete tx.relative_path;
    if (maW) { tx.layers_enabled = true; tx.layers = []; for (const x of stos) tx.layers.push({ name: x.l.n || 'Warstwa', offset: [0, 0], scale: [1, 1], opacity: x.l.moc ?? 100, visible: !x.l.ukryta, blend_mode: BB_TRYB[x.l.tryb || 'zwykla'] || 'default', width: w, height: h, data_url: naUrl(await doPng(jedna(x), w, h)) }); } else { tx.layers_enabled = false; delete tx.layers; delete tx.selected_layer; }
  }
  return { tekst: JSON.stringify(j), zmienione };
}

/* ---------- kształt w samej pracy ----------
   Plik modelu to głównie powtarzające się słowa: wóz z prób (dziewięć brył, cztery tekstury) waży 5 KB, a po spakowaniu 2; trzysta desek ze 100 KB schodzi do 13. Leży więc w pracy obok malunku: jest po odświeżeniu, ma go każdy, kto pracę otworzy, bez pytania o zgodę na zapis,
   a jedno Ctrl+Z oddaje kształt i tekstury razem (Grok Bot, 25 XII 2026: cofnięcie oddawało sam malunek, a po odświeżeniu kształtu nie było) */
export const spakuj = async (tresc) => naUrl(await przez(typeof tresc === 'string' ? new TextEncoder().encode(tresc) : tresc, new CompressionStream('deflate'))).split(',')[1];
const rozpakujBajty = (s) => przez(zUrl('data:image/png;base64,' + s), new DecompressionStream('deflate'));
export const rozpakuj = async (s) => new TextDecoder().decode(await rozpakujBajty(s));
// plik modelu z pracy, gotowy dla `model(plik)` z 'jaskinia/modele': z jej środka, a gdy był za duży, z domu
export async function plikBb(m, jk) { if (m && m.ksztalt) { const b = await rozpakujBajty(m.ksztalt); return new Blob([b], { type: toGlb(b) ? 'model/gltf-binary' : 'application/json' }); } if (!m || !m.plik) throw new Error('ta praca nie ma kształtu tego modelu'); return jk.plik(m.plik); }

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

// miejsce na obrazie, w uv jak wyżej (v w górę), z tego, co niesie bryła i jej materiał: glTF liczy od góry i umie obraz przesunąć, obrócić i powtórzyć. `sciany`: narożniki trafionego trójkąta
export function naObrazie(mat, trafiony, sciany) {
  const t = mat && mat.map, M = t && mat.userData && mat.userData.vDol ? (t.matrixAutoUpdate && t.updateMatrix(), t.matrix.elements) : null, p = ([u, v]) => (M ? [M[0] * u + M[3] * v + M[6], 1 - (M[1] * u + M[4] * v + M[7])] : [u, v]), a = p(trafiony), l = sciany.map(p);
  const ile = [t && M && t.wrapS !== 1001 ? Math.floor(a[0]) : 0, t && M && t.wrapT !== 1001 ? Math.floor(a[1]) : 0], zw = (q) => [q[0] - ile[0], q[1] - ile[1]]; return { uv: zw(a), sciany: l.map(zw) }; // 1001: ClampToEdge
}

/* ---------- glTF, GLB i OBJ ----------
   Jego modele wychodzą z Blockbencha najczęściej jako .gltf (27 XII 2026: sześć na sześć w domu i siedem na siedem w jego repozytoriach), a malować dawał się tylko .bbmodel: „nie potrafie przenieść modelu z materiałuw na textury aby edytować na żywo”.
   Ta sama zasada, co wyżej: wraca ten sam plik, w którym zmienił się tylko obraz namalowanej tekstury. `i` tekstury to numer obrazu w pliku; liczą się te, które materiał bierze za swój kolor.
   Pliki leżące obok (.bin, .png, .mtl) wchodzą do środka, więc w pracy, w domu i u innych model jest jednym plikiem. .obj staje się .gltf: ten sam kształt, uv i obrazy, tylko w pliku, który umie je trzymać.
     const m = await czytajModel(bajty, 'wóz.gltf', new Map([['wóz.bin', bajty]]))   { rodzaj, json, bin, bajty (cały model w jednym pliku), nazwa, plik (jego nazwa), tekstury, uzyte: [nazwy plików obok, których potrzebował] }
     otworzModel(bajty) → { rodzaj, json, bin }      zapiszModel(tamto, st, gdzie) → { bajty, zmienione }      siatkaModelu(tamto, i, w, h) → obrysy ścian      dla .bbmodel robią to samo, co czytajBb, zapiszBb i siatkaBb */
const toGlb = (b) => b.length > 12 && b[0] === 0x67 && b[1] === 0x6c && b[2] === 0x54 && b[3] === 0x46, tekstZ = (b) => new TextDecoder().decode(b).replace(/^\uFEFF/, ''), naBajty = (t) => new TextEncoder().encode(t), plikowa = (u) => { let s = String(u || ''); try { s = decodeURIComponent(s); } catch { /* % w nazwie */ } return s.split(/[\\/]/).pop().toLowerCase(); };
const zDanych = (u) => { const m = /^data:[^,]*?(;base64)?,([\s\S]*)$/.exec(String(u || '')); return m ? (m[1] ? zUrl('data:image/png;base64,' + m[2]) : naBajty(decodeURIComponent(m[2]))) : null; }, wDane = (b, typ) => 'data:' + typ + ';base64,' + naUrl(b).split(',')[1], typObrazu = (b) => (b[0] === 0x89 ? 'image/png' : b[0] === 0xff ? 'image/jpeg' : b[0] === 0x52 ? 'image/webp' : 'application/octet-stream');
export function otworzModel(b) {
  if (toGlb(b)) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let json = null, bin = null; for (let p = 12; p + 8 <= b.length;) { const ile = v.getUint32(p, true), typ = v.getUint32(p + 4, true), c = b.subarray(p + 8, p + 8 + ile); p += 8 + ile; if (typ === 0x4e4f534a) json = JSON.parse(tekstZ(c)); else if (typ === 0x4e4942 && !bin) bin = c; } if (!json) throw new Error('plik jest ucięty albo uszkodzony'); return { rodzaj: 'glb', json, bin }; }
  let json; try { json = JSON.parse(tekstZ(b)); } catch { throw new Error('plik jest ucięty albo uszkodzony'); } if (json && json.asset && json.asset.version) return { rodzaj: 'gltf', json, bin: null }; if (json && Array.isArray(json.elements)) return { rodzaj: 'bbmodel', json, bin: null }; throw new Error('to nie jest model z Blockbencha ani glTF');
}
function zlozGlb(json, bin) { const j = naBajty(JSON.stringify(json)), dj = (4 - (j.length % 4)) % 4, b = bin || new Uint8Array(0), db = (4 - (b.length % 4)) % 4, ile = 20 + j.length + dj + (b.length ? 8 + b.length + db : 0), o = new Uint8Array(ile), v = new DataView(o.buffer); v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, ile, true); v.setUint32(12, j.length + dj, true); v.setUint32(16, 0x4e4f534a, true); o.fill(32, 20, 20 + j.length + dj); o.set(j, 20); if (b.length) { const p = 20 + j.length + dj; v.setUint32(p, b.length + db, true); v.setUint32(p + 4, 0x4e4942, true); o.set(b, p + 8); } return o; }
const wBajty = (x) => (x.rodzaj === 'glb' ? zlozGlb(x.json, x.bin) : naBajty(JSON.stringify(x.json))), kawal = (x, n) => { const bv = (x.json.bufferViews || [])[n], bu = bv && (x.json.buffers || [])[bv.buffer || 0]; if (!bu) return null; x.bufory ||= new Map(); const nr = bv.buffer || 0; if (!x.bufory.has(nr)) x.bufory.set(nr, bu.uri ? zDanych(bu.uri) : nr === 0 ? x.bin : null); const b = x.bufory.get(nr); return b && b.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength); };
const zrodlo = (t) => (t ? t.extensions?.EXT_texture_webp?.source ?? t.source : undefined), farba = (m) => m.pbrMetallicRoughness?.baseColorTexture || m.extensions?.KHR_materials_pbrSpecularGlossiness?.diffuseTexture || null, obrazBajty = (x, i) => { const im = (x.json.images || [])[i]; return !im ? null : im.uri ? zDanych(im.uri) : im.bufferView !== undefined ? kawal(x, im.bufferView) : null; };
// PNG czytamy sami, co do piksela; JPEG, WebP i PNG z przeplotem otwiera przeglądarka
async function pikseleObrazu(b) { const png = b[0] === 0x89; try { if (png) return await zPng(b); } catch (e) { if (typeof createImageBitmap !== 'function') throw e; } if (typeof createImageBitmap !== 'function') throw new Error('nie jest zapisana jako PNG'); const o = await createImageBitmap(new Blob([b], { type: typObrazu(b) })), c = new OffscreenCanvas(o.width, o.height), g = c.getContext('2d'); g.drawImage(o, 0, 0); return { w: o.width, h: o.height, d: g.getImageData(0, 0, o.width, o.height).data }; }
const naSrgb = (v) => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));

/* .obj: punkty, ściany i materiały; obrazy ze wskazań w .mtl, a gdy go nie ma, jedyny obrazek, który leży obok */
function zObj(tekst, nazwa, obok, uzyte) {
  const v = [], vt = [], vn = [], czesci = new Map(), mtl = {}; let co = ''; const liczby = (l) => l.trim().split(/\s+/).slice(1).map(Number), wez = (l, i) => l[i > 0 ? i - 1 : l.length + i];
  for (const l of tekst.replace(/\\\r?\n/g, ' ').split(/\r?\n/)) { const s = l.trim(); if (s.startsWith('v ')) v.push(liczby(s)); else if (s.startsWith('vt ')) vt.push(liczby(s)); else if (s.startsWith('vn ')) vn.push(liczby(s)); else if (s.startsWith('usemtl ')) co = s.slice(7).trim(); else if (s.startsWith('mtllib ')) { const n = plikowa(s.slice(7).trim()), b = obok.get(n); if (b) { uzyte.add(n); let ten = null; for (const q of tekstZ(b).split(/\r?\n/)) { const r = q.trim(); if (r.startsWith('newmtl ')) mtl[ten = r.slice(7).trim()] = {}; else if (ten !== null && r.startsWith('map_Kd ')) mtl[ten].obraz = plikowa(r.slice(7).trim()); else if (ten !== null && r.startsWith('Kd ')) mtl[ten].kolor = liczby(r).slice(0, 3); } } }
    else if (s.startsWith('f ')) { const p = s.slice(2).trim().split(/\s+/).map((q) => q.split('/').map((n) => (n ? parseInt(n, 10) : 0))); if (!czesci.has(co)) czesci.set(co, []); for (let i = 1; i + 1 < p.length; i++) czesci.get(co).push(p[0], p[i], p[i + 1]); } }
  if (!v.length || !czesci.size) throw new Error('nie ma w nim żadnej bryły'); const kaw = [], bv = [], acc = [], materials = [], images = [], textures = [], primitives = [], obrazy = new Map(), jedyny = [...obok.keys()].filter((n) => /\.(png|jpe?g|webp)$/.test(n)); let ile = 0;
  const dodaj = (d, typ, n, skraj) => { const u = new Uint8Array(new Float32Array(d).buffer); kaw.push(u); bv.push({ buffer: 0, byteOffset: ile, byteLength: u.length }); ile += u.length; acc.push({ bufferView: bv.length - 1, componentType: 5126, count: d.length / n, type: typ, ...skraj }); return acc.length - 1; };
  for (const [m, l] of czesci) {
    const q = mtl[m] || {}, plik = q.obraz && obok.has(q.obraz) ? q.obraz : !q.obraz && jedyny.length === 1 ? jedyny[0] : null, pos = l.flatMap(([a]) => wez(v, a).slice(0, 3)), min = [0, 1, 2].map((k) => { let x = Infinity; for (let i = k; i < pos.length; i += 3) x = Math.min(x, pos[i]); return x; }), max = [0, 1, 2].map((k) => { let x = -Infinity; for (let i = k; i < pos.length; i += 3) x = Math.max(x, pos[i]); return x; });
    const attributes = { POSITION: dodaj(pos, 'VEC3', 3, { min, max }) }; if (vt.length && l.every((x) => x[1])) attributes.TEXCOORD_0 = dodaj(l.flatMap(([, a]) => { const [x, y] = wez(vt, a); return [x, 1 - y]; }), 'VEC2', 2); if (vn.length && l.every((x) => x[2])) attributes.NORMAL = dodaj(l.flatMap(([, , a]) => { const [x, y, w] = wez(vn, a), d = Math.hypot(x, y, w) || 1; return [x / d, y / d, w / d]; }), 'VEC3', 3);
    const mat = { ...(m && m !== 'none' ? { name: m } : {}), pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 }, alphaMode: 'MASK', alphaCutoff: .05, doubleSided: true }; if (plik) { uzyte.add(plik); if (!obrazy.has(plik)) { const b = obok.get(plik); images.push({ name: plik, mimeType: typObrazu(b), uri: wDane(b, typObrazu(b)) }); textures.push({ sampler: 0, source: images.length - 1, name: plik }); obrazy.set(plik, textures.length - 1); } mat.pbrMetallicRoughness.baseColorTexture = { index: obrazy.get(plik) }; } else if (q.kolor) mat.pbrMetallicRoughness.baseColorFactor = [...q.kolor.map((x) => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)), 1];
    materials.push(mat); primitives.push({ attributes, material: materials.length - 1 });
  }
  const caly = new Uint8Array(ile); let p = 0; for (const u of kaw) { caly.set(u, p); p += u.length; }
  return { rodzaj: 'gltf', bin: null, json: { asset: { version: '2.0', generator: 'Jaskinia, z .obj' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: nazwa, mesh: 0 }], meshes: [{ name: nazwa, primitives }], materials, ...(images.length ? { images, textures, samplers: [{ magFilter: 9728, minFilter: 9728 }] } : {}), accessors: acc, bufferViews: bv, buffers: [{ byteLength: ile, uri: wDane(caly, 'application/octet-stream') }] } };
}

export async function czytajModel(bajty, nazwaPliku = '', obok = new Map()) {
  const imie = String(nazwaPliku).replace(/\.[^.]+$/, '').slice(0, 60) || 'model', uzyte = new Set(), lezy = new Map([...obok].map(([n, b]) => [plikowa(n), b])); let x, plik = nazwaPliku, ruszony = false;
  if (toVox(bajty, nazwaPliku)) { x = zVox(bajty, imie); plik = imie + '.gltf'; ruszony = true; } else if (/\.obj$/i.test(nazwaPliku) || (!toGlb(bajty) && /^\s*(#|v |o |g |mtllib |usemtl )/m.test(tekstZ(bajty.subarray(0, 400))) && !/^\s*\{/.test(tekstZ(bajty.subarray(0, 40))))) { x = zObj(tekstZ(bajty), imie, lezy, uzyte); plik = imie + '.gltf'; ruszony = true; } else x = otworzModel(bajty);
  if (x.rodzaj === 'bbmodel') return { ...(await czytajBb(tekstZ(bajty), nazwaPliku)), rodzaj: x.rodzaj, bin: null, bajty, plik, uzyte: [], bryly: x.json.elements.length };
  const j = x.json, wez = (o, typ) => { if (!o.uri || /^data:/.test(o.uri)) return true; const n = plikowa(o.uri), b = lezy.get(n); if (!b) return false; uzyte.add(n); o.uri = wDane(b, typ || typObrazu(b)); ruszony = true; return true; };
  for (const b of j.buffers || []) if (!wez(b, 'application/octet-stream')) throw new Error('potrzebuje pliku „' + plikowa(b.uri) + '”, który leżał obok niego. Upuść je razem');
  for (const im of j.images || []) if (im.uri && !/^data:/.test(im.uri)) { if (!im.name) im.name = plikowa(im.uri); if (wez(im)) im.mimeType = typObrazu(zDanych(im.uri)); }
  const nosza = new Map(); for (const m of j.materials || []) { const f = farba(m), t = f && (j.textures || [])[f.index], i = zrodlo(t); if (i !== undefined && (j.images || [])[i] && !nosza.has(i)) nosza.set(i, t.name || j.images[i].name || m.name || ''); }
  // model bez żadnej tekstury, ale z rozłożonymi ścianami: dostaje czystą, w swoim kolorze, i od razu da się go malować
  if (!nosza.size) { const maUv = new Set((j.meshes || []).flatMap((m) => m.primitives).filter((p) => p.attributes.TEXCOORD_0 !== undefined && p.material !== undefined).map((p) => p.material)); for (const n of maUv) { const m = j.materials[n], q = m.pbrMetallicRoughness ||= {}, [r, g, b, a] = q.baseColorFactor || [.6, .6, .6, 1], d = new Uint8ClampedArray(64 * 64 * 4), c = [naSrgb(r), naSrgb(g), naSrgb(b), 255]; for (let i = 0; i < d.length; i += 4) d.set(c, i); const nazwa = m.name || imie, u = naUrl(await doPng(d, 64, 64)); (j.images ||= []).push({ name: nazwa, mimeType: 'image/png', uri: u }); (j.samplers ||= []).push({ magFilter: 9728, minFilter: 9728 }); (j.textures ||= []).push({ name: nazwa, source: j.images.length - 1, sampler: j.samplers.length - 1 }); q.baseColorTexture = { index: j.textures.length - 1 }; q.baseColorFactor = [1, 1, 1, a]; nosza.set(j.images.length - 1, nazwa); ruszony = true; } }
  const tekstury = []; let nr = 0; for (const [i, n] of nosza) {
    const nazwa = (String(n).split(/[\\/]/).pop().replace(/\.(png|tga|jpe?g|webp)$/i, '') || imie + (nosza.size > 1 ? ' ' + ++nr : '')).slice(0, 60), b = obrazBajty(x, i); let o = null, brak = ''; if (!b) brak = 'jej obrazu nie ma w pliku ani obok niego'; else try { o = await pikseleObrazu(b); } catch (e) { brak = String((e && e.message) || e); }
    if (o && (o.w > NAJWIEKSZY || o.h > NAJWIEKSZY)) { brak = `ma ${o.w}×${o.h} pikseli, a kafel najwyżej ${NAJWIEKSZY}×${NAJWIEKSZY}`; o = null; } const wynik = {}, kaf = o && kafelZ(o.d, o.w, o.h, { id: '', nazwa, wynik }); tekstury.push(o ? { i, nazwa, w: o.w, h: o.h, kafel: kaf, klatki: [], ...(wynik.krok > 1 ? { grube: wynik.krok } : {}) } : { i, nazwa, brak });
  }
  return { ...x, bajty: ruszony ? wBajty(x) : bajty, plik, nazwa: imie, tekstury, uzyte: [...uzyte], bryly: (j.meshes || []).length };
}
export async function zapiszModel(x, st, gdzie) {
  if (x.rodzaj === 'bbmodel' || !x.rodzaj) { const r = await zapiszBb(x.json, st, gdzie); return { bajty: naBajty(r.tekst), zmienione: r.zmienione }; }
  const y = { rodzaj: x.rodzaj, json: JSON.parse(JSON.stringify(x.json)), bin: x.bin }, j = y.json; let zmienione = 0;
  for (const [i0, id] of Object.entries(gdzie || {})) {
    const i = +i0, k = kafel(st, id), im = (j.images || [])[i]; if (!k || !im) continue; const [w, h] = rozmiar(st, k), d0 = piksele(st, k), b0 = obrazBajty(y, i), byl = b0 && await pikseleObrazu(b0).catch(() => null), d = byl && byl.w === w && byl.h === h ? zWlasnymi(d0, byl.d) : d0; if (byl && byl.w === w && byl.h === h && teSame(byl.d, d)) continue;
    zmienione++; const png = await doPng(d, w, h); im.mimeType = 'image/png'; for (const t of j.textures || []) if (t.extensions?.EXT_texture_webp?.source === i) { t.source = i; delete t.extensions.EXT_texture_webp; if (!Object.keys(t.extensions).length) delete t.extensions; }
    if (im.bufferView === undefined || y.rodzaj !== 'glb') { delete im.bufferView; im.uri = naUrl(png); continue; } // obraz w środku GLB: nowe bajty idą na koniec, więc nic, co leżało obok, się nie rusza
    const bv = j.bufferViews[im.bufferView], wspolny = j.images.some((q, n) => n !== i && q.bufferView === im.bufferView); let gdzieB = bv.byteOffset || 0; if (wspolny || (bv.buffer || 0) !== 0) { im.bufferView = j.bufferViews.push({ buffer: 0 }) - 1; gdzieB = -1; } const nb = j.bufferViews[im.bufferView]; if (gdzieB < 0 || png.length > bv.byteLength) { const byla = y.bin ? y.bin.length : 0, od = byla + ((4 - (byla % 4)) % 4), n = new Uint8Array(od + png.length); if (y.bin) n.set(y.bin); y.bin = n; gdzieB = od; (j.buffers ||= [{}])[0].byteLength = n.length; } else y.bin = y.bin.slice(); y.bin.set(png, gdzieB); nb.byteOffset = gdzieB; nb.byteLength = png.length; y.bufory = null;
  }
  if (zmienione && !(j.textures || []).some((t) => t.extensions?.EXT_texture_webp)) for (const n of ['extensionsUsed', 'extensionsRequired']) if (Array.isArray(j[n])) { j[n] = j[n].filter((e) => e !== 'EXT_texture_webp'); if (!j[n].length) delete j[n]; }
  return { bajty: wBajty(y), zmienione };
}
const TYPY = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 1], 5126: [Float32Array, 1] }, ILE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function liczbyZ(x, n) { const a = (x.json.accessors || [])[n], T = a && TYPY[a.componentType], b = a && a.bufferView !== undefined ? kawal(x, a.bufferView) : null; if (!b || !T) return null; const il = ILE[a.type], sz = T[0].BYTES_PER_ELEMENT, co = x.json.bufferViews[a.bufferView].byteStride || il * sz, v = new DataView(b.buffer, b.byteOffset, b.byteLength), czyt = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType], o = new Float64Array(a.count * il); for (let i = 0; i < a.count; i++) for (let j = 0; j < il; j++) { const w = v[czyt]((a.byteOffset || 0) + i * co + j * sz, true); o[i * il + j] = a.normalized ? w / T[1] : w; } return o; }
// obrysy ścian: dwa trójkąty jednej ściany kostki łączą się w prostokąt, reszta zostaje trójkątami; model z tysiącami trójkątów siatki nie rysuje, bo zasłoniłaby obraz
export function siatkaModelu(x, i, w, h) {
  if (x.rodzaj === 'bbmodel' || !x.rodzaj) return siatkaBb(x.json, i, w, h); const j = x.json, l = [], byly = new Set(), r2 = (v) => Math.round(v * 100) / 100;
  for (const m of j.meshes || []) for (const p of m.primitives || []) { const f = p.material !== undefined && farba(j.materials[p.material]); if (!f || zrodlo((j.textures || [])[f.index]) !== i || (p.mode ?? 4) !== 4) continue; const tr = f.extensions?.KHR_texture_transform || {}, uv = liczbyZ(x, p.attributes['TEXCOORD_' + (tr.texCoord ?? f.texCoord ?? 0)]), nr = p.indices !== undefined ? liczbyZ(x, p.indices) : null; if (!uv) continue; const ile = nr ? nr.length : uv.length / 2; if (ile > 36000) continue;
    const [sx, sy] = tr.scale || [1, 1], [ox, oy] = tr.offset || [0, 0], c = Math.cos(tr.rotation || 0), s = Math.sin(tr.rotation || 0), pkt = (n) => { const q = nr ? nr[n] : n, u = uv[q * 2] * sx, v = uv[q * 2 + 1] * sy; return [r2((c * u + s * v + ox) * w), r2((c * v - s * u + oy) * h)]; }, T = []; for (let n = 0; n + 2 < ile; n += 3) T.push([pkt(n), pkt(n + 1), pkt(n + 2)]);
    for (let n = 0; n < T.length; n++) { let q = T[n]; const d = T[n + 1]; if (d) { const zn = (a) => a.join(), nowy = d.filter((a) => !q.some((b) => zn(a) === zn(b))), wsp = q.filter((a) => d.some((b) => zn(a) === zn(b))); if (nowy.length === 1 && wsp.length === 2) { const sam = q.find((a) => !wsp.includes(a)); q = [sam, wsp[0], nowy[0], wsp[1]]; n++; } } const z = [...q].map((a) => a.join()).sort().join(' '); if (byly.has(z)) continue; byly.add(z); l.push(q); } }
  return l;
}

/* ---------- każdej ścianie jej własne piksele ----------
   Jego modele chętnie kładą jeden kawałek tekstury na kilku ścianach: szesnaście belek podwozia maluje się jednym pociągnięciem, ale błoto nie może być na nich tylko od dołu. Tu każda ściana dostaje na obrazie swoje miejsce, z tą samą gęstością
   i tym, co na niej leżało, więc model wygląda tak samo, a od tej chwili każdą maluje się osobno. Plik zostaje swoim formatem: zmieniają się w nim tylko współrzędne na obrazie (uv).
     const r = rozdzielSciany(otworzModel(bajty), { 0: [64, 64] })   { bajty, w, h, skad: { 0: Int32Array(w × h): z którego piksela dawnego obrazu wziąć każdy nowy, -1 pusto }, scian }      numer tekstury → jej wielkość (jednej klatki) */
export function rozdzielSciany(x, roz, { gestosc: G = 1 } = {}) { // gestosc 2: każdy piksel dzieli się na cztery, więc na tej samej ścianie jest miejsce na szczegóły
  const y = { rodzaj: x.rodzaj, json: JSON.parse(JSON.stringify(x.json)), bin: x.bin ? x.bin.slice() : null }, j = y.json, sciany = []; // { i, x0, y0, w, h, daj(na) }: prostokąt na dawnym obrazie i to, co zrobić, gdy dostanie nowe miejsce
  const sciana = (i, p, daj) => { const a = p.map((q) => q[0]), b = p.map((q) => q[1]), x0 = Math.floor(Math.min(...a) + 2e-3), y0 = Math.floor(Math.min(...b) + 2e-3), w = Math.max(1, Math.ceil(Math.max(...a) - 2e-3) - x0), h = Math.max(1, Math.ceil(Math.max(...b) - 2e-3) - y0); if (Number.isFinite(x0 + y0 + w + h)) sciany.push({ i, x0, y0, w: w * G, h: h * G, daj }); };
  const naKoniec = []; if (x.rodzaj === 'bbmodel') { const res = j.resolution || {};
    for (const e of j.elements || []) for (const f of Object.values(e.faces || {})) { const i = ktora(j, f.texture), r = roz[i], tx = (j.textures || [])[i]; if (!tx || !f.uv) continue; if (!r) continue; const [w, h] = r, kx = w / (tx.uv_width || res.width || w), ky = h / klatkiBb(tx, w, h, res) / (tx.uv_height || res.height || h);
      if (e.type === 'mesh') { const v = (f.vertices || []).filter((q) => f.uv[q]); if (v.length > 2) sciana(i, v.map((q) => [f.uv[q][0] * kx, f.uv[q][1] * ky]), (na) => { for (const q of v) f.uv[q] = na(f.uv[q][0] * kx, f.uv[q][1] * ky); }); }
      else if (Array.isArray(f.uv) && f.uv[0] !== f.uv[2] && f.uv[1] !== f.uv[3]) sciana(i, [[f.uv[0] * kx, f.uv[1] * ky], [f.uv[2] * kx, f.uv[3] * ky]], (na) => { f.uv = [...na(f.uv[0] * kx, f.uv[1] * ky), ...na(f.uv[2] * kx, f.uv[3] * ky)]; if (e.box_uv) e.box_uv = false; }); }
    naKoniec.push((W, H) => { const stara = { ...res }; for (const e of j.elements || []) for (const f of Object.values(e.faces || {})) { const i = ktora(j, f.texture), tx = (j.textures || [])[i]; if (!roz[i] && Array.isArray(f.uv) && !(tx && tx.uv_width)) f.uv = f.uv.map((v, n) => v * (n % 2 ? H / (stara.height || H) : W / (stara.width || W))); } j.resolution = { width: W, height: H }; if (j.meta) j.meta.box_uv = false; for (const i of Object.keys(roz)) if (j.textures[i]) Object.assign(j.textures[i], { uv_width: W, uv_height: H }); });
  } else { const ileRazy = new Map(); for (const n of j.nodes || []) if (n.mesh !== undefined) ileRazy.set(n.mesh, (ileRazy.get(n.mesh) || 0) + 1); for (const n of j.nodes || []) if (n.mesh !== undefined && ileRazy.get(n.mesh) > 1) { ileRazy.set(n.mesh, ileRazy.get(n.mesh) - 1); n.mesh = j.meshes.push(JSON.parse(JSON.stringify(j.meshes[n.mesh]))) - 1; } // ta sama bryła w dwóch miejscach dostaje dwa zestawy pikseli
    const nowe = [], materialy = new Set(); for (const m of j.meshes || []) for (const p of m.primitives || []) { const mat = p.material !== undefined && j.materials[p.material], f = mat && farba(mat), i = f ? zrodlo((j.textures || [])[f.index]) : undefined, r = roz[i]; if (!r || (p.mode ?? 4) !== 4) continue; const tr = f.extensions?.KHR_texture_transform || {}, nr = tr.texCoord ?? f.texCoord ?? 0, uv = liczbyZ(x, p.attributes['TEXCOORD_' + nr]), ind = p.indices !== undefined ? liczbyZ(x, p.indices) : null, pos = liczbyZ(x, p.attributes.POSITION); if (!uv || !pos) continue; const ile = uv.length / 2, [w, h] = r, [sx, sy] = tr.scale || [1, 1], [ox, oy] = tr.offset || [0, 0], c = Math.cos(tr.rotation || 0), s = Math.sin(tr.rotation || 0), px = Array.from({ length: ile }, (_, q) => { const u = uv[q * 2] * sx, v = uv[q * 2 + 1] * sy; return [(c * u + s * v + ox) * w, (c * v - s * u + oy) * h]; });
      const ojciec = Int32Array.from({ length: ile }, (_, q) => q), kto = (q) => { while (ojciec[q] !== q) q = ojciec[q] = ojciec[ojciec[q]]; return q; }, razem = (a, b) => { ojciec[kto(a)] = kto(b); }, T = Math.floor((ind ? ind.length : ile) / 3), rog = (n) => (ind ? ind[n] : n), uzyty = new Uint8Array(ile), kl = (q) => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2], ...px[q]].map((v) => Math.round(v * 512)).join();
      for (let t = 0; t < T; t++) { const q = [rog(t * 3), rog(t * 3 + 1), rog(t * 3 + 2)]; for (const a of q) uzyty[a] = 1; razem(q[0], q[1]); razem(q[1], q[2]); if (t + 1 < T) { const q2 = [rog(t * 3 + 3), rog(t * 3 + 4), rog(t * 3 + 5)], k1 = q.map(kl), wsp = q2.filter((a) => k1.includes(kl(a))); if (wsp.length === 2 && !q2.every((a) => k1.includes(kl(a)))) { const n = (z) => { const a = [0, 1, 2].map((e) => pos[z[1] * 3 + e] - pos[z[0] * 3 + e]), b = [0, 1, 2].map((e) => pos[z[2] * 3 + e] - pos[z[0] * 3 + e]), g = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...g) || 1; return g.map((v) => v / l); }, a = n(q), b = n(q2); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > 0.999) razem(q[0], q2[0]); } } } // dwa trójkąty jednej ściany trzymają się razem
      const grupy = new Map(); for (let q = 0; q < ile; q++) if (uzyty[q]) { const k = kto(q), l = grupy.get(k); if (l) l.push(q); else grupy.set(k, [q]); } const wyn = new Float32Array(ile * 2); for (const l of grupy.values()) sciana(i, l.map((q) => px[q]), (na) => { for (const q of l) wyn.set(na(...px[q]), q * 2); });
      const inne = JSON.stringify([mat.normalTexture, mat.emissiveTexture, mat.occlusionTexture, mat.pbrMetallicRoughness?.metallicRoughnessTexture].filter(Boolean)) !== '[]'; let na = nr; if (inne) { na = 1; while (p.attributes['TEXCOORD_' + na] !== undefined) na++; } nowe.push({ p, na, wyn, ile }); materialy.add([f, na]); }
    naKoniec.push((W, H) => { for (const [f, na] of materialy) { if (f.extensions) { delete f.extensions.KHR_texture_transform; if (!Object.keys(f.extensions).length) delete f.extensions; } if (na) f.texCoord = na; else delete f.texCoord; } const kaw = nowe.map((q) => { for (let i = 0; i < q.wyn.length; i += 2) { q.wyn[i] /= W; q.wyn[i + 1] /= H; } return new Uint8Array(q.wyn.buffer); }), b0 = (j.buffers || [])[0] || {}, byl = y.rodzaj === 'glb' && !b0.uri ? y.bin || new Uint8Array(0) : zDanych(b0.uri), od0 = byl.length + ((4 - (byl.length % 4)) % 4), caly = new Uint8Array(od0 + kaw.reduce((s, q) => s + q.length, 0)); caly.set(byl); let od = od0;
      nowe.forEach((q, n) => { caly.set(kaw[n], od); j.bufferViews.push({ buffer: 0, byteOffset: od, byteLength: kaw[n].length }); j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: 5126, count: q.ile, type: 'VEC2' }); q.p.attributes['TEXCOORD_' + q.na] = j.accessors.length - 1; od += kaw[n].length; }); b0.byteLength = caly.length; if (y.rodzaj === 'glb' && !b0.uri) y.bin = caly; else b0.uri = wDane(caly, 'application/octet-stream'); y.bufory = null; }); }
  if (!sciany.length) return null; // układanie: od najwyższej, rzędami; wszystkie tekstury modelu dostają tę samą wielkość, bo Blockbench ma jedną na cały plik
  const wg = new Map(); for (const s of sciany) { if (!wg.has(s.i)) wg.set(s.i, []); wg.get(s.i).push(s); } const pole = Math.max(...[...wg.values()].map((l) => l.reduce((n, s) => n + s.w * s.h, 0))), szer = Math.max(...sciany.map((s) => s.w)), k16 = (v) => Math.ceil(v / 16) * 16; let W = k16(Math.max(szer, Math.sqrt(pole) * 1.04)), H = 0;
  for (let raz = 0; raz < 40; raz++) { H = 0; for (const l of wg.values()) { l.sort((a, b) => b.h - a.h || b.w - a.w); const rz = []; let gora = 0; for (const s of l) { let r = rz.find((q) => q.h >= s.h && q.h <= s.h * 1.6 + 1 && q.x + s.w <= W); if (!r) { r = { x: 0, y: gora, h: s.h }; gora += s.h; rz.push(r); } s.nx = r.x; s.ny = r.y; r.x += s.w; } H = Math.max(H, gora); } H = k16(H); if (H <= W * 1.15) break; W += 16; }
  if (W > NAJWIEKSZY || H > NAJWIEKSZY) throw new Error(`osobne piksele zajęłyby obraz ${W} × ${H}, a kafel ma najwyżej ${NAJWIEKSZY} na ${NAJWIEKSZY}`);
  // rogi idą odrobinę do środka: równo na granicy karta łapała piksel sąsiada
  const skad = {}; for (const [i, l] of wg) { const S = skad[i] = new Int32Array(W * H).fill(-1), [w, h] = roz[i], zw = (v, m) => ((v % m) + m) % m; for (const s of l) { s.daj(x.rodzaj === 'bbmodel' ? (a, b) => [(a - s.x0) * G + s.nx, (b - s.y0) * G + s.ny] : (a, b) => [Math.min(s.nx + s.w - 0.02, Math.max(s.nx + 0.02, (a - s.x0) * G + s.nx)), Math.min(s.ny + s.h - 0.02, Math.max(s.ny + 0.02, (b - s.y0) * G + s.ny))]); for (let b = 0; b < s.h; b++) for (let a = 0; a < s.w; a++) S[(s.ny + b) * W + s.nx + a] = zw(s.y0 + Math.floor(b / G), h) * w + zw(s.x0 + Math.floor(a / G), w); } }
  for (const f of naKoniec) f(W, H); return { bajty: wBajty(y), rodzaj: y.rodzaj, w: W, h: H, skad, scian: sciany.length };
}

/* ---------- model w teksturach z pracy ----------
   Materiały z 'jaskinia/modele' mówią, której teksturze pliku odpowiadają (userData.tekstura). Dostają obraz kafla, a z map jego relief, połysk i światło, tak samo jak bryły w `oblep` */
// który kafel nosi która tekstura; ze stanem i chwilą (ms): która klatka stoi teraz, każda animacja w swoim tempie
// `skorka` (numer albo nazwa z m.skorki, 'jaskinia/skorki'): ten sam model w innym malowaniu, więc z jednego pliku stoi obok siebie dziesięć różnych
export const gdzieModelu = (m, st = null, ms = 0, skorka = null) => { const na = (skorka && m && Array.isArray(m.skorki) && m.skorki.find((q) => q && (q.id === skorka || q.nazwa === skorka))?.na) || {}, w = (k) => (na[k] && (!st || kafel(st, na[k])) ? na[k] : k); return Object.fromEntries(((m && m.tekstury) || []).map((t) => [t.i, st ? klatkaW(st, w(t.kafel), ms) : w(t.kafel)])); };
export function ubierz(THREE, obiekt, gdzie0 = {}) {
  const na = new Map(), obrazy = new Map(), T = new Map(), ubrane = new Set(); let gdzie = { ...gdzie0 }, byl = null; // na: tekstura pliku → jej materiały; obrazy: kafel → jego tekstury na karcie; T: który stoi teraz na której
  obiekt.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { const i = m && m.userData ? m.userData.tekstura : undefined; if (i === undefined) continue; if (!na.has(i)) na.set(i, new Set()); na.get(i).add(m); } });
  // glTF liczy obraz od góry, Blockbench w three.js od dołu; glTF ma też swoje zawijanie, przesunięcie i kolor, które zostają
  const dol = [...na.values()].some((s) => [...s].some((m) => m.userData.vDol)), jakBylo = new Map(); if (dol) for (const [i, s] of na) { const t = [...s].find((m) => m.map)?.map; if (t) jakBylo.set(i, t); }
  const ustaw = (t, i) => { const b = jakBylo.get(i); if (!b || (t.userData.jak === i)) return; t.userData.jak = i; Object.assign(t, { wrapS: b.wrapS, wrapT: b.wrapT, rotation: b.rotation, channel: b.channel, needsUpdate: true }); for (const k of ['offset', 'repeat', 'center']) t[k].copy(b[k]); };
  const nowa = (w, h, barwa) => { const t = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (barwa) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const wlej = (t, d, w, h) => { for (let y = 0; y < h; y++) t.image.data.set(d.subarray(y * w * 4, (y + 1) * w * 4), (dol ? y : h - 1 - y) * w * 4); t.needsUpdate = true; }; // pierwszy wiersz danych to dół obrazu, a w glTF góra
  // kafel jako tekstury: liczony od nowa tylko wtedy, gdy coś się w nim zmieniło, więc klatka, która wraca, jest gotowa
  const obrazZ = (st, k) => { let r = obrazy.get(k.id); if (r && r.st === st) return r; const [w, h] = rozmiar(st, k), zr = Object.isFrozen(k) ? [barwyKafla(st, k), k.px, k.warstwy, w, h, k.wys, k.polysk, k.swiatlo] : [JSON.stringify([barwyKafla(st, k), k.px, k.warstwy, w, h, k.wys, k.polysk, k.swiatlo])], tenSam = (od) => !!r && r.zr.length === zr.length && zr.every((x, i) => i < od || x === r.zr[i]); if (tenSam(0)) { r.st = st; return r; }
      const mapy = !tenSam(3) || zr.length === 1; // zmieniona sama barwa nie rusza reliefu, połysku i światła
    const nowe = !r || r.map.image.width !== w || r.map.image.height !== h; if (nowe) { if (r) { r.map.dispose(); r.cechy.dispose(); } r = { map: nowa(w, h, true), cechy: nowa(w, h, false), nr: 0 }; obrazy.set(k.id, r); } wlej(r.map, piksele(st, k), w, h); if (mapy || nowe) wlej(r.cechy, cechy(st, k), w, h); r.zr = zr; r.st = st; r.nr++; return r; };
  const zaloz = (m, i) => { ustaw(T.get(i).map, i); ustaw(T.get(i).cechy, i); if (ubrane.has(m)) { m.map = T.get(i).map; return; } ubrane.add(m);
    if (m.userData.vDol) m.map = T.get(i).map; else { Object.assign(m, { map: T.get(i).map, alphaTest: 0.05, roughness: 1, metalness: 0 }); if (m.color) m.color.set(0xffffff); } const u = { tkC: { get value() { return T.get(i)?.cechy || null; } } }; // model zdjęty ze sceny bywa narysowany jeszcze raz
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
