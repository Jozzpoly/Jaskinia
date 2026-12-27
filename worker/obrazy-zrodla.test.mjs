// Testy czytnika .aseprite/.ase i .psd/.psb (twarz/obrazy-zrodla.mjs; 27 XII 2026, Gemini Neon).
// Każdy test buduje poprawne bajty binarne wg oficjalnych specyfikacji Aseprite i Adobe PSD/PSB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { ROZSZERZENIA, rozpoznajFormat, czytajAseprite, czytajPsd, czytajObraz } from '../twarz/obrazy-zrodla.mjs';

const px = (d, w, x, y) => { const o = (y * w + x) * 4; return [d[o], d[o + 1], d[o + 2], d[o + 3]]; };

/* ---------- pomocniki budowy binarnych plików .aseprite ---------- */
function aseChunk(typ, payload) {
  const b = new Uint8Array(6 + payload.length);
  const dv = new DataView(b.buffer);
  dv.setUint32(0, b.length, true);
  dv.setUint16(4, typ, true);
  b.set(payload, 6);
  return b;
}

function aseLayer({ flags = 1, type = 0, childLevel = 0, blend = 0, opacity = 255, name = 'L', tilesetId = null }) {
  const nb = new TextEncoder().encode(name);
  const extra = type === 2 && tilesetId !== null ? 4 : 0;
  const b = new Uint8Array(18 + nb.length + extra);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, flags, true);
  dv.setUint16(2, type, true);
  dv.setUint16(4, childLevel, true);
  dv.setUint16(10, blend, true);
  b[12] = opacity;
  dv.setUint16(16, nb.length, true);
  b.set(nb, 18);
  if (extra) dv.setUint32(18 + nb.length, tilesetId, true);
  return aseChunk(0x2004, b);
}

function asePalette2019(entries) {
  const b = new Uint8Array(20 + entries.length * 6);
  const dv = new DataView(b.buffer);
  dv.setUint32(0, entries.length, true);
  dv.setUint32(4, 0, true);
  dv.setUint32(8, entries.length - 1, true);
  let p = 20;
  for (const [r, g, bl, a = 255] of entries) {
    dv.setUint16(p, 0, true);
    b[p + 2] = r; b[p + 3] = g; b[p + 4] = bl; b[p + 5] = a;
    p += 6;
  }
  return aseChunk(0x2019, b);
}

function asePaletteOld(typ, entries) {
  const b = new Uint8Array(4 + entries.length * 3);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, 1, true); // 1 pakiet
  b[2] = 0; // skip
  b[3] = entries.length === 256 ? 0 : entries.length;
  let p = 4;
  for (const [r, g, bl] of entries) { b[p++] = r; b[p++] = g; b[p++] = bl; }
  return aseChunk(typ, b);
}

function aseCelRaw({ layer = 0, x = 0, y = 0, opacity = 255, zIndex = 0, w, h, raw, compressed = true }) {
  const data = compressed ? new Uint8Array(deflateSync(raw)) : raw;
  const b = new Uint8Array(16 + 4 + data.length);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, layer, true);
  dv.setInt16(2, x, true);
  dv.setInt16(4, y, true);
  b[6] = opacity;
  dv.setUint16(7, compressed ? 2 : 0, true);
  dv.setInt16(9, zIndex, true);
  dv.setUint16(16, w, true);
  dv.setUint16(18, h, true);
  b.set(data, 20);
  return aseChunk(0x2005, b);
}

function aseCelLinked({ layer = 0, x = 0, y = 0, opacity = 255, zIndex = 0, linkedFrame = 0 }) {
  const b = new Uint8Array(18);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, layer, true);
  dv.setInt16(2, x, true);
  dv.setInt16(4, y, true);
  b[6] = opacity;
  dv.setUint16(7, 1, true);
  dv.setInt16(9, zIndex, true);
  dv.setUint16(16, linkedFrame, true);
  return aseChunk(0x2005, b);
}

function aseTileset({ id = 1, tw, th, num, raw, name = 'ts' }) {
  const nb = new TextEncoder().encode(name);
  const comp = new Uint8Array(deflateSync(raw));
  const b = new Uint8Array(34 + nb.length + 4 + comp.length);
  const dv = new DataView(b.buffer);
  dv.setUint32(0, id, true);
  dv.setUint32(4, 2, true); // embedded
  dv.setUint32(8, num, true);
  dv.setUint16(12, tw, true);
  dv.setUint16(14, th, true);
  dv.setUint16(32, nb.length, true);
  b.set(nb, 34);
  dv.setUint32(34 + nb.length, comp.length, true);
  b.set(comp, 38 + nb.length);
  return aseChunk(0x2023, b);
}

function aseCelTilemap({ layer = 0, x = 0, y = 0, opacity = 255, tw, th, tiles, bpt = 32 }) {
  const raw = new Uint8Array(tw * th * (bpt >> 3));
  const rdv = new DataView(raw.buffer);
  for (let i = 0; i < tiles.length; i++) {
    if (bpt === 32) rdv.setUint32(i * 4, tiles[i], true);
    else if (bpt === 16) rdv.setUint16(i * 2, tiles[i], true);
    else raw[i] = tiles[i];
  }
  const comp = new Uint8Array(deflateSync(raw));
  const b = new Uint8Array(16 + 32 + comp.length);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, layer, true);
  dv.setInt16(2, x, true);
  dv.setInt16(4, y, true);
  b[6] = opacity;
  dv.setUint16(7, 3, true);
  dv.setUint16(16, tw, true);
  dv.setUint16(18, th, true);
  dv.setUint16(20, bpt, true);
  dv.setUint32(22, 0x1fffffff, true); // id mask
  dv.setUint32(26, 0x20000000, true); // flip X
  dv.setUint32(30, 0x40000000, true); // flip Y
  dv.setUint32(34, 0x80000000, true); // flip D
  b.set(comp, 48);
  return aseChunk(0x2005, b);
}

function aseTags(tags) {
  const enc = new TextEncoder();
  const parts = [];
  let len = 10;
  for (const t of tags) {
    const nb = enc.encode(t.name);
    const rec = new Uint8Array(19 + nb.length);
    const rdv = new DataView(rec.buffer);
    rdv.setUint16(0, t.from, true);
    rdv.setUint16(2, t.to, true);
    rec[4] = t.dir || 0;
    rdv.setUint16(17, nb.length, true);
    rec.set(nb, 19);
    parts.push(rec);
    len += rec.length;
  }
  const b = new Uint8Array(len);
  const dv = new DataView(b.buffer);
  dv.setUint16(0, tags.length, true);
  let off = 10;
  for (const p of parts) { b.set(p, off); off += p.length; }
  return aseChunk(0x2018, b);
}

function zbudujAse({ w, h, depth = 32, flags = 1, speed = 100, transpIdx = 0, frames }) {
  const frameBufs = frames.map(({ duration = 0, chunks }) => {
    const bodyLen = chunks.reduce((s, c) => s + c.length, 0);
    const fb = new Uint8Array(16 + bodyLen);
    const dv = new DataView(fb.buffer);
    dv.setUint32(0, fb.length, true);
    dv.setUint16(4, 0xf1fa, true);
    dv.setUint16(6, Math.min(0xffff, chunks.length), true);
    dv.setUint16(8, duration, true);
    dv.setUint32(12, chunks.length, true);
    let o = 16;
    for (const c of chunks) { fb.set(c, o); o += c.length; }
    return fb;
  });
  const total = 128 + frameBufs.reduce((s, f) => s + f.length, 0);
  const out = new Uint8Array(total);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, total, true);
  dv.setUint16(4, 0xa5e0, true);
  dv.setUint16(6, frames.length, true);
  dv.setUint16(8, w, true);
  dv.setUint16(10, h, true);
  dv.setUint16(12, depth, true);
  dv.setUint32(14, flags, true);
  dv.setUint16(18, speed, true);
  out[28] = transpIdx;
  let o = 128;
  for (const f of frameBufs) { out.set(f, o); o += f.length; }
  return out;
}

/* ---------- pomocniki budowy binarnych plików .psd / .psb ---------- */
function packBitsRow(row) {
  // Prosty poprawny koder PackBits: mieszamy serie powtórzeń i literałów
  const out = [];
  let i = 0;
  while (i < row.length) {
    let rep = 1;
    while (i + rep < row.length && rep < 128 && row[i + rep] === row[i]) rep++;
    if (rep >= 3) {
      out.push(257 - rep, row[i]);
      i += rep;
    } else {
      const start = i;
      let len = 0;
      while (i < row.length && len < 128) {
        if (i + 2 < row.length && row[i] === row[i + 1] && row[i] === row[i + 2]) break;
        i++; len++;
      }
      out.push(len - 1, ...row.subarray(start, start + len));
    }
  }
  return new Uint8Array(out);
}

function concatU8(...arrs) {
  const n = arrs.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
}

function u16be(v) { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, false); return b; }
function i16be(v) { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v, false); return b; }
function u32be(v) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, false); return b; }
function i32be(v) { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v, false); return b; }
function u64be(v) { const b = new Uint8Array(8); const dv = new DataView(b.buffer); dv.setUint32(0, Math.floor(v / 4294967296), false); dv.setUint32(4, v >>> 0, false); return b; }
const ascii = (s) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

function psdResource(id, data) {
  const pad = data.length & 1 ? new Uint8Array(1) : new Uint8Array(0);
  return concatU8(ascii('8BIM'), u16be(id), new Uint8Array([0, 0]), u32be(data.length), data, pad);
}

function kodujKanalWarstwy(raw, w, h, comp, depth = 8, psb = false) {
  const rb = depth === 1 ? Math.ceil(w / 8) : w * (depth >> 3);
  if (comp === 0) return concatU8(u16be(0), raw);
  if (comp === 1) {
    const rows = [];
    for (let y = 0; y < h; y++) rows.push(packBitsRow(raw.subarray(y * rb, (y + 1) * rb)));
    const lens = concatU8(...rows.map((r) => (psb ? u32be(r.length) : u16be(r.length))));
    return concatU8(u16be(1), lens, ...rows);
  }
  if (comp === 2) return concatU8(u16be(2), new Uint8Array(deflateSync(raw)));
  if (comp === 3) {
    const pred = raw.slice();
    if (depth === 8) {
      for (let y = 0; y < h; y++) {
        for (let x = w - 1; x >= 1; x--) pred[y * w + x] = (pred[y * w + x] - pred[y * w + x - 1]) & 0xff;
      }
    }
    return concatU8(u16be(3), new Uint8Array(deflateSync(pred)));
  }
  throw new Error('unsupported comp');
}

function zbudujPsd({ w, h, channels = 3, depth = 8, mode = 3, psb = false, colorModeData = new Uint8Array(0), resources = [], layerCountRaw = 0, layers = null, imagePlanes = null, imageComp = 0 }) {
  const head = concatU8(
    ascii('8BPS'), u16be(psb ? 2 : 1), new Uint8Array(6),
    u16be(channels), u32be(h), u32be(w), u16be(depth), u16be(mode),
  );
  const cmSec = concatU8(u32be(colorModeData.length), colorModeData);
  const irBody = concatU8(...resources);
  const irSec = concatU8(u32be(irBody.length), irBody);

  let lmBody = new Uint8Array(0);
  if (layers) {
    const recs = [];
    const chDatas = [];
    for (const l of layers) {
      const lw = l.right - l.left, lh = l.bottom - l.top;
      const encChs = (l.channels || []).map((c) => ({
        id: c.id,
        bytes: kodujKanalWarstwy(c.raw, c.w ?? lw, c.h ?? lh, c.comp || 0, depth, psb),
      }));
      const chInfo = concatU8(...encChs.map((c) => concatU8(i16be(c.id), psb ? u64be(c.bytes.length) : u32be(c.bytes.length))));
      let extraAli = new Uint8Array(0);
      if (l.divider) {
        extraAli = concatU8(ascii('8BIM'), ascii('lsct'), u32be(4), u32be(l.divider));
      }
      let maskBody = new Uint8Array(0);
      if (l.mask) {
        const m = l.mask;
        const base = concatU8(
          i32be(m.top), i32be(m.left), i32be(m.bottom), i32be(m.right),
          new Uint8Array([m.defCol ?? 0, m.flags ?? 0]),
        );
        if (l.realMask) {
          const r = l.realMask;
          const rPart = concatU8(
            new Uint8Array([r.flags ?? 0, r.defCol ?? 0]),
            i32be(r.top), i32be(r.left), i32be(r.bottom), i32be(r.right),
          );
          maskBody = concatU8(base, rPart);
        } else if (m.density !== undefined) {
          maskBody = concatU8(base, new Uint8Array([1, m.density]));
        } else {
          maskBody = concatU8(base, new Uint8Array([0, 0])); // 20B standard
        }
      }
      const nameB = new Uint8Array([0, 0, 0, 0]); // pusty pascal string wyrównany do 4B
      const extra = concatU8(u32be(maskBody.length), maskBody, u32be(0), nameB, extraAli);
      recs.push(concatU8(
        i32be(l.top), i32be(l.left), i32be(l.bottom), i32be(l.right),
        u16be(encChs.length), chInfo,
        ascii('8BIM'), ascii(l.blend || 'norm'),
        new Uint8Array([l.opacity ?? 255, l.clipping ? 1 : 0, l.hidden ? 2 : 0, 0]),
        u32be(extra.length), extra,
      ));
      for (const c of encChs) chDatas.push(c.bytes);
    }
    const lInfoRaw = concatU8(i16be(layerCountRaw || layers.length), ...recs, ...chDatas);
    const pad = lInfoRaw.length & 1 ? new Uint8Array(1) : new Uint8Array(0);
    const lInfo = concatU8(lInfoRaw, pad);
    lmBody = concatU8(psb ? u64be(lInfo.length) : u32be(lInfo.length), lInfo);
  } else if (layerCountRaw !== 0) {
    // Minimalna sekcja warstw z samą liczbą layerCountRaw (np. -1 dla hasMergedAlpha)
    const lInfo = i16be(layerCountRaw);
    lmBody = concatU8(psb ? u64be(lInfo.length) : u32be(lInfo.length), lInfo);
  }
  const lmSec = concatU8(psb ? u64be(lmBody.length) : u32be(lmBody.length), lmBody);

  let imgSec = new Uint8Array(0);
  if (imagePlanes) {
    const rb = depth === 1 ? Math.ceil(w / 8) : w * (depth >> 3);
    if (imageComp === 0) {
      imgSec = concatU8(u16be(0), ...imagePlanes);
    } else if (imageComp === 1) {
      const allRows = [];
      for (const pl of imagePlanes) {
        for (let y = 0; y < h; y++) allRows.push(packBitsRow(pl.subarray(y * rb, (y + 1) * rb)));
      }
      const lens = concatU8(...allRows.map((r) => (psb ? u32be(r.length) : u16be(r.length))));
      imgSec = concatU8(u16be(1), lens, ...allRows);
    }
  }
  return concatU8(head, cmSec, irSec, lmSec, imgSec);
}

/* ==================== TESTY ASEPRITE ==================== */

test('AS1. RGBA 32-bit (Raw + zlib), wiele warstw z opacity i ujemne współrzędne (clipping)', async () => {
  const bg = new Uint8Array([
    100, 50, 20, 255,   100, 50, 20, 255,
    100, 50, 20, 255,   100, 50, 20, 255,
  ]);
  const top = new Uint8Array([
    200, 200, 200, 255, 255, 0, 0, 255,
    0, 255, 0, 255,     0, 0, 255, 255,
  ]);
  const buf = zbudujAse({
    w: 2, h: 2, depth: 32,
    frames: [{
      duration: 125,
      chunks: [
        aseLayer({ name: 'Tło', opacity: 255 }),
        aseLayer({ name: 'Nakładka', opacity: 128 }), // ~50.2%
        aseCelRaw({ layer: 0, x: 0, y: 0, w: 2, h: 2, raw: bg, compressed: false }),
        // Ujemny offset (-1, -1): w płótno 2×2 wpada tylko prawy dolny piksel celi top (0,0,255) na pozycję (0,0)!
        aseCelRaw({ layer: 1, x: -1, y: -1, w: 2, h: 2, raw: top, compressed: true }),
      ],
    }],
  });
  assert.equal(rozpoznajFormat(buf), 'aseprite');
  const res = await czytajObraz(buf);
  assert.equal(res.format, 'aseprite');
  assert.equal(res.w, 2);
  assert.equal(res.h, 2);
  assert.equal(res.klatki.length, 1);
  assert.equal(res.klatki[0].czas, 125);
  // (1,1) nietknięte: [100, 50, 20, 255]
  assert.deepEqual(px(res.klatki[0].d, 2, 1, 1), [100, 50, 20, 255]);
  // (0,0) zmieszane (0,0,255) @ ~128/255 na (100,50,20): r≈50, g≈25, b≈138, a=255
  const p0 = px(res.klatki[0].d, 2, 0, 0);
  assert.ok(Math.abs(p0[0] - 50) <= 1 && Math.abs(p0[1] - 25) <= 1 && Math.abs(p0[2] - 138) <= 2 && p0[3] === 255, JSON.stringify(p0));
});

test('AS2. Indexed 8-bit: paleta 0x2019 nadpisuje starą 0x0004, a transparentIndex NIE jest przezroczysty na warstwie Background', async () => {
  const buf = zbudujAse({
    w: 2, h: 1, depth: 8, transpIdx: 0,
    frames: [{
      duration: 80,
      chunks: [
        asePaletteOld(0x0011, [[63, 0, 0], [0, 63, 0]]), // stara 6-bit (ignorowana, gdy jest 0x2019)
        asePalette2019([[10, 20, 30, 255], [220, 180, 40, 255]]),
        aseLayer({ flags: 1 | 8, name: 'Background' }), // flaga 8 = Background!
        aseLayer({ flags: 1, name: 'Sprite' }),
        aseCelRaw({ layer: 0, w: 2, h: 1, raw: new Uint8Array([0, 0]), compressed: true }),
        aseCelRaw({ layer: 1, w: 2, h: 1, raw: new Uint8Array([0, 1]), compressed: true }),
      ],
    }],
  });
  const res = await czytajAseprite(buf);
  // (0,0): na Sprite indeks 0 jest przezroczysty, więc prześwituje Background z indeksem 0 = [10,20,30,255]!
  assert.deepEqual(px(res.klatki[0].d, 2, 0, 0), [10, 20, 30, 255]);
  // (1,0): na Sprite indeks 1 = [220,180,40,255]
  assert.deepEqual(px(res.klatki[0].d, 2, 1, 0), [220, 180, 40, 255]);
  assert.deepEqual(res.paleta, ['#0a141e', '#dcb428']);
});

test('AS3. Grayscale 16-bit + ukryta grupa chowa widoczne dziecko + warstwa referencyjna pominięta', async () => {
  const buf = zbudujAse({
    w: 2, h: 1, depth: 16,
    frames: [{
      chunks: [
        aseLayer({ flags: 1, type: 0, childLevel: 0, name: 'Widoczna' }),
        aseLayer({ flags: 0, type: 1, childLevel: 0, name: 'UkrytaGrupa' }), // flags=0 -> ukryta grupa!
        aseLayer({ flags: 1, type: 0, childLevel: 1, name: 'DzieckoWGrupie' }), // dziecko ma bit visible=1, ale grupa ukryta!
        aseLayer({ flags: 1 | 64, type: 0, childLevel: 0, name: 'Referencja' }), // flag 64 = reference layer
        aseCelRaw({ layer: 0, w: 1, h: 1, raw: new Uint8Array([90, 255]), compressed: true }),
        aseCelRaw({ layer: 2, w: 2, h: 1, raw: new Uint8Array([250, 255, 250, 255]), compressed: true }),
        aseCelRaw({ layer: 3, w: 2, h: 1, raw: new Uint8Array([200, 255, 200, 255]), compressed: true }),
      ],
    }],
  });
  const res = await czytajAseprite(buf);
  assert.deepEqual(px(res.klatki[0].d, 2, 0, 0), [90, 90, 90, 255]);
  assert.deepEqual(px(res.klatki[0].d, 2, 1, 0), [0, 0, 0, 0]);
});

test('AS4. Animacja wieloklatkowa: Linked Cel zachowuje oryginalne x,y, z-index odwraca kolejność, znaczniki 0x2018', async () => {
  const czerw = new Uint8Array([255, 0, 0, 255]);
  const nieb = new Uint8Array([0, 0, 255, 255]);
  const buf = zbudujAse({
    w: 2, h: 2, depth: 32, speed: 90,
    frames: [
      {
        duration: 150,
        chunks: [
          aseLayer({ name: 'Dolna' }),
          aseLayer({ name: 'Gorna' }),
          aseTags([{ name: 'Bieg', from: 0, to: 1, dir: 2 }]),
          aseCelRaw({ layer: 0, x: 1, y: 1, w: 1, h: 1, raw: czerw, compressed: true }),
          aseCelRaw({ layer: 1, x: 1, y: 1, w: 1, h: 1, raw: nieb, compressed: true }),
        ],
      },
      {
        duration: 0, // bierze fallback speed=90 z nagłówka
        chunks: [
          // Linked cel w klatce 1 ma x=0, y=0 w nagłówku, ale musi użyć (1,1) ze źródłowej celi klatki 0!
          // Dodatkowo zIndex=+5 podnosi warstwę 0 nad warstwę 1!
          aseCelLinked({ layer: 0, x: 0, y: 0, zIndex: 5, linkedFrame: 0 }),
          aseCelLinked({ layer: 1, x: 0, y: 0, zIndex: 0, linkedFrame: 0 }),
        ],
      },
    ],
  });
  const res = await czytajAseprite(buf);
  assert.equal(res.klatki.length, 2);
  assert.equal(res.klatki[0].czas, 150);
  assert.equal(res.klatki[1].czas, 90);
  // Klatka 0: warstwa 1 (niebieski) jest na wierzchu w (1,1)
  assert.deepEqual(px(res.klatki[0].d, 2, 1, 1), [0, 0, 255, 255]);
  // Klatka 1: warstwa 0 (czerwony) przez zIndex=+5 wygrywa w (1,1), a (0,0) jest puste!
  assert.deepEqual(px(res.klatki[1].d, 2, 1, 1), [255, 0, 0, 255]);
  assert.deepEqual(px(res.klatki[1].d, 2, 0, 0), [0, 0, 0, 0]);
  assert.deepEqual(res.znaczniki, [{ nazwa: 'Bieg', od: 0, do: 1, kierunek: 'tam-i-z-powrotem' }]);
});

test('AS5. Tryby mieszania Aseprite: Multiply, Screen, Addition, Difference', async () => {
  const b = new Uint8Array([128, 200, 100, 255]);
  const s = new Uint8Array([128, 128, 200, 255]);
  for (const [blend, ocz] of [
    [1, [64, 100, 78, 255]],    // Multiply
    [2, [192, 228, 222, 255]],  // Screen
    [16, [255, 255, 255, 255]], // Addition
    [10, [0, 72, 100, 255]],    // Difference
  ]) {
    const buf = zbudujAse({
      w: 1, h: 1, depth: 32,
      frames: [{
        chunks: [
          aseLayer({ name: 'Baza', blend: 0 }),
          aseLayer({ name: 'Efekt', blend }),
          aseCelRaw({ layer: 0, w: 1, h: 1, raw: b }),
          aseCelRaw({ layer: 1, w: 1, h: 1, raw: s }),
        ],
      }],
    });
    const r = await czytajAseprite(buf);
    const p = px(r.klatki[0].d, 1, 0, 0);
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(p[i] - ocz[i]) <= 2, `blend=${blend}: ${p} vs ${ocz}`);
  }
});

test('AS6. Tilemap Aseprite 1.3 (0x2023 + celType=3) z odbiciem Flip X i pustym kaflem 0', async () => {
  // 2 kafle 2×2: kafel 0 (pusty), kafel 1 (lewy górny = czerwony, prawy górny = zielony, dół = niebieski/biały)
  const tsRaw = new Uint8Array([
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, // kafel 0
    255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255, // kafel 1
  ]);
  const buf = zbudujAse({
    w: 4, h: 2, depth: 32,
    frames: [{
      chunks: [
        aseTileset({ id: 7, tw: 2, th: 2, num: 2, raw: tsRaw }),
        aseLayer({ type: 2, name: 'Mapa', tilesetId: 7 }),
        // Lewy kafel: id=1 normalnie; prawy kafel: id=1 z flipX (0x20000000)!
        aseCelTilemap({ layer: 0, tw: 2, th: 1, tiles: [1, 1 | 0x20000000] }),
      ],
    }],
  });
  const res = await czytajAseprite(buf);
  assert.deepEqual(px(res.klatki[0].d, 4, 0, 0), [255, 0, 0, 255]);
  assert.deepEqual(px(res.klatki[0].d, 4, 1, 0), [0, 255, 0, 255]);
  // Po flipX czerwony z zielonym zamieniły się miejscami!
  assert.deepEqual(px(res.klatki[0].d, 4, 2, 0), [0, 255, 0, 255]);
  assert.deepEqual(px(res.klatki[0].d, 4, 3, 0), [255, 0, 0, 255]);
});

test('AS7. Uszkodzone bajty .aseprite rzucają czysty błąd bez zawieszenia', async () => {
  await assert.rejects(czytajAseprite(new Uint8Array(10)), /za krótki/);
  const zly = new Uint8Array(128);
  await assert.rejects(czytajAseprite(zly), /zły nagłówek/);
  const wielki = new Uint8Array(128);
  const dv = new DataView(wielki.buffer);
  dv.setUint16(4, 0xa5e0, true); dv.setUint16(6, 1, true); dv.setUint16(8, 20000, true); dv.setUint16(10, 20000, true); dv.setUint16(12, 32, true);
  await assert.rejects(czytajAseprite(wielki), /nieprawidłowy rozmiar/);
});

/* ==================== TESTY PSD / PSB ==================== */

test('PS1. RGB 8-bit Raw + PackBits RLE, odmatowanie białego tła Photoshopa (layerCount < 0) oraz ochrona straight-alpha', async () => {
  // Przypadek A: Photoshop white-matted (a=128, straight=(100,40,0) -> zapisane na bieli: r=178, g=148, b=128; a=0 -> 255,255,255)
  const rPl = new Uint8Array([178, 255, 10, 20]);
  const gPl = new Uint8Array([148, 255, 30, 40]);
  const bPl = new Uint8Array([128, 255, 50, 60]);
  const aPl = new Uint8Array([128, 0, 255, 255]);
  const psdPs = zbudujPsd({ w: 2, h: 2, channels: 4, mode: 3, layerCountRaw: -2, imagePlanes: [rPl, gPl, bPl, aPl], imageComp: 1 });
  assert.equal(rozpoznajFormat(psdPs), 'psd');
  const resPs = await czytajObraz(psdPs);
  assert.equal(resPs.format, 'psd');
  assert.equal(resPs.zWarstw, false);
  // Odmatowany piksel (0,0) musi wrócić blisko (100, 40, 0, 128), bez białej obwódki!
  const p0 = px(resPs.klatki[0].d, 2, 0, 0);
  assert.ok(Math.abs(p0[0] - 100) <= 2 && Math.abs(p0[1] - 40) <= 2 && Math.abs(p0[2] - 0) <= 2 && p0[3] === 128, JSON.stringify(p0));
  // Piksel a=0 wyczyszczony z bieli na (0,0,0,0)
  assert.deepEqual(px(resPs.klatki[0].d, 2, 1, 0), [0, 0, 0, 0]);
  // Pełny piksel nietknięty
  assert.deepEqual(px(resPs.klatki[0].d, 2, 0, 1), [10, 30, 50, 255]);

  // Przypadek B: straight-alpha (np. GIMP/Krita): ciemny kolor (10,20,30) przy a=64 (c < 255 - 64 -> matematycznie NIE white-matted!)
  const psdStraight = zbudujPsd({
    w: 2, h: 1, channels: 4, mode: 3, layerCountRaw: -1, imageComp: 0,
    imagePlanes: [new Uint8Array([10, 0]), new Uint8Array([20, 0]), new Uint8Array([30, 0]), new Uint8Array([64, 0])],
  });
  const resSt = await czytajPsd(psdStraight);
  assert.deepEqual(px(resSt.klatki[0].d, 2, 0, 0), [10, 20, 30, 64], 'straight-alpha nie może zostać zniszczone odmatowaniem');
});

test('PS2. Brak „Maximize Compatibility” (0x0421 = 0): pełne składanie warstw z sekcji 4 (ZIP, ZIP+predykcja, grupy, clipping, Multiply)', async () => {
  // Resource 0x0421 z hasRealMergedData = 0 (5. bajt = 0)
  const resNoCompat = psdResource(0x0421, new Uint8Array([0, 0, 0, 1, 0, 0, 0, 0, 0]));
  // Warstwy od dołu do góry:
  // 0: Baza 2×2 (kompresja ZIP=2): lewa strona (200,100,50, a=255), prawa strona przezroczysta (a=0)
  // 1: Clipping 2×2 (kompresja ZIP+predykcja=3, Multiply): cały (128,128,128, a=255) -> ma przyciemnić TYLKO lewą stronę bazy!
  // 2: Koniec ukrytego folderu (divider=3)
  // 3: Warstwa w ukrytym folderze (nie może się pokazać!)
  // 4: Nagłówek ukrytego folderu (divider=1, hidden=true)
  const psd = zbudujPsd({
    w: 2, h: 2, channels: 4, mode: 3,
    resources: [resNoCompat],
    layerCountRaw: -5,
    layers: [
      {
        top: 0, left: 0, bottom: 2, right: 2, blend: 'norm', opacity: 255,
        channels: [
          { id: -1, comp: 2, raw: new Uint8Array([255, 0, 255, 0]) },
          { id: 0, comp: 2, raw: new Uint8Array([200, 0, 200, 0]) },
          { id: 1, comp: 2, raw: new Uint8Array([100, 0, 100, 0]) },
          { id: 2, comp: 2, raw: new Uint8Array([50, 0, 50, 0]) },
        ],
      },
      {
        top: 0, left: 0, bottom: 2, right: 2, blend: 'mul ', opacity: 255, clipping: true,
        channels: [
          { id: -1, comp: 3, raw: new Uint8Array([255, 255, 255, 255]) },
          { id: 0, comp: 3, raw: new Uint8Array([128, 128, 128, 128]) },
          { id: 1, comp: 3, raw: new Uint8Array([128, 128, 128, 128]) },
          { id: 2, comp: 3, raw: new Uint8Array([128, 128, 128, 128]) },
        ],
      },
      { top: 0, left: 0, bottom: 0, right: 0, divider: 3, channels: [] },
      {
        top: 0, left: 0, bottom: 2, right: 2, blend: 'norm', opacity: 255,
        channels: [
          { id: -1, comp: 0, raw: new Uint8Array([255, 255, 255, 255]) },
          { id: 0, comp: 0, raw: new Uint8Array([255, 255, 255, 255]) },
          { id: 1, comp: 0, raw: new Uint8Array([0, 0, 0, 0]) },
          { id: 2, comp: 0, raw: new Uint8Array([255, 255, 255, 255]) },
        ],
      },
      { top: 0, left: 0, bottom: 0, right: 0, divider: 1, hidden: true, channels: [] },
    ],
    // Placeholder w sekcji 5 (musi zostać zignorowany, bo 0x0421 ma hasRealMergedData=0!)
    imagePlanes: [new Uint8Array(4).fill(255), new Uint8Array(4).fill(255), new Uint8Array(4).fill(255), new Uint8Array(4).fill(255)],
    imageComp: 0,
  });
  const res = await czytajPsd(psd);
  assert.equal(res.zWarstw, true);
  // Lewy piksel (0,0): (200,100,50) * 128/255 ≈ (100, 50, 25, 255)
  const p0 = px(res.klatki[0].d, 2, 0, 0);
  assert.ok(Math.abs(p0[0] - 100) <= 1 && Math.abs(p0[1] - 50) <= 1 && Math.abs(p0[2] - 25) <= 1 && p0[3] === 255, JSON.stringify(p0));
  // Prawy piksel (1,0): baza miała a=0, więc warstwa clipping została przycięta -> zostaje [0,0,0,0], a ukryty folder zignorowany!
  assert.deepEqual(px(res.klatki[0].d, 2, 1, 0), [0, 0, 0, 0]);
});

test('PS3. Inne tryby .psd/.psb: Indexed z 0x0417, Grayscale 8-bit, RGB 16-bit, CMYK, Bitmap 1-bit i PSB v2', async () => {
  // Indexed 8-bit z transpIdx = 1
  const pal = new Uint8Array(768);
  pal[0] = 30; pal[256] = 160; pal[512] = 90;
  pal[1] = 255; pal[257] = 0; pal[513] = 255;
  const psdIdx = zbudujPsd({
    w: 2, h: 1, channels: 1, mode: 2, colorModeData: pal,
    resources: [psdResource(0x0417, u16be(1))],
    imagePlanes: [new Uint8Array([0, 1])], imageComp: 0,
  });
  const rIdx = await czytajPsd(psdIdx);
  assert.deepEqual(px(rIdx.klatki[0].d, 2, 0, 0), [30, 160, 90, 255]);
  assert.deepEqual(px(rIdx.klatki[0].d, 2, 1, 0), [0, 0, 0, 0]);

  // RGB 16-bit (big-endian) + PSB v2 z PackBits RLE (32-bit długości wierszy!)
  const psb16 = zbudujPsd({
    w: 2, h: 1, channels: 3, depth: 16, mode: 3, psb: true, imageComp: 1,
    imagePlanes: [
      new Uint8Array([0x80, 0x00, 0xff, 0xff]),
      new Uint8Array([0x40, 0x00, 0x00, 0x00]),
      new Uint8Array([0x20, 0x00, 0x10, 0x00]),
    ],
  });
  const r16 = await czytajPsd(psb16);
  assert.deepEqual(px(r16.klatki[0].d, 2, 0, 0), [128, 64, 32, 255]);
  assert.deepEqual(px(r16.klatki[0].d, 2, 1, 0), [255, 0, 16, 255]);

  // CMYK 8-bit (w PSD 255 = 0% tuszu): czysty czerwony (C=0, M=255, Y=255, K=0 -> w PSD C=255, M=0, Y=0, K=255)
  const psdCmyk = zbudujPsd({
    w: 1, h: 1, channels: 4, mode: 4, imageComp: 0,
    imagePlanes: [new Uint8Array([255]), new Uint8Array([0]), new Uint8Array([0]), new Uint8Array([255])],
  });
  assert.deepEqual(px((await czytajPsd(psdCmyk)).klatki[0].d, 1, 0, 0), [255, 0, 0, 255]);

  // Bitmap 1-bit (0 = biały, 1 = czarny)
  const psdBmp = zbudujPsd({ w: 2, h: 1, channels: 1, depth: 1, mode: 0, imagePlanes: [new Uint8Array([0b10000000])], imageComp: 0 });
  const rBmp = await czytajPsd(psdBmp);
  assert.deepEqual(px(rBmp.klatki[0].d, 2, 0, 0), [0, 0, 0, 255]);
  assert.deepEqual(px(rBmp.klatki[0].d, 2, 1, 0), [255, 255, 255, 255]);
});

test('PS4. Uszkodzone bajty .psd oraz nieznany format rzucają czyste błędy; ROZSZERZENIA trafia', async () => {
  assert.equal(ROZSZERZENIA.test('postac.aseprite'), true);
  assert.equal(ROZSZERZENIA.test('kafel.ASE'), true);
  assert.equal(ROZSZERZENIA.test('logo.psd'), true);
  assert.equal(ROZSZERZENIA.test('mapa.psb'), true);
  assert.equal(ROZSZERZENIA.test('obraz.png'), false);
  assert.equal(rozpoznajFormat(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null);
  await assert.rejects(czytajObraz(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), /nieznany format/);
  await assert.rejects(czytajPsd(new Uint8Array(10)), /za krótki/);
  await assert.rejects(czytajPsd(ascii('XXXX' + '0'.repeat(30))), /zły nagłówek/);
});

test('PS5. Maski warstw PSD bez „Maximize Compatibility”: kanał -2 (własny prostokąt, defaultColor, rel, disabled, invert, gęstość, clipping) i kanał łączony -3', async () => {
  const resNoCompat = psdResource(0x0421, new Uint8Array([0, 0, 0, 1, 0, 0, 0, 0, 0]));
  const pelne4 = (v) => new Uint8Array(4).fill(v);

  // 1) Warstwa 4×1 z maską rastrową -2 o własnym prostokącie [1..3] (w=2, h=1) i defaultColor=0:
  //    x=0 poza maską -> 0; x=1 maska=255 -> pełny kolor; x=2 maska=128 -> półprzezroczysty; x=3 poza maską -> 0.
  //    Nad nią warstwa clipping (zielona): musi przyciąć się DO ZAMASKOWANEJ alfy bazy!
  const psdMask = zbudujPsd({
    w: 4, h: 1, channels: 4, mode: 3,
    resources: [resNoCompat],
    layerCountRaw: -2,
    layers: [
      {
        top: 0, left: 0, bottom: 1, right: 4, blend: 'norm', opacity: 255,
        mask: { top: 0, left: 1, bottom: 1, right: 3, defCol: 0, flags: 0 },
        channels: [
          { id: -2, w: 2, h: 1, comp: 0, raw: new Uint8Array([255, 128]) },
          { id: -1, comp: 0, raw: pelne4(255) },
          { id: 0, comp: 0, raw: pelne4(200) },
          { id: 1, comp: 0, raw: pelne4(40) },
          { id: 2, comp: 0, raw: pelne4(20) },
        ],
      },
      {
        top: 0, left: 0, bottom: 1, right: 4, blend: 'norm', opacity: 255, clipping: true,
        channels: [
          { id: -1, comp: 0, raw: pelne4(255) },
          { id: 0, comp: 0, raw: pelne4(10) },
          { id: 1, comp: 0, raw: pelne4(220) },
          { id: 2, comp: 0, raw: pelne4(30) },
        ],
      },
    ],
    imagePlanes: [pelne4(0), pelne4(0), pelne4(0), pelne4(0)],
  });
  const r1 = await czytajPsd(psdMask);
  assert.equal(r1.zWarstw, true);
  assert.deepEqual(px(r1.klatki[0].d, 4, 0, 0), [0, 0, 0, 0], 'poza maską z defaultColor=0 ma zniknąć');
  assert.deepEqual(px(r1.klatki[0].d, 4, 1, 0), [10, 220, 30, 255], 'w masce=255 widać warstwę i jej clipping');
  const p2 = px(r1.klatki[0].d, 4, 2, 0);
  assert.ok(p2[3] >= 180 && p2[3] <= 200 && p2[1] > 100, 'maska=128 osłabia bazę i clipping: ' + JSON.stringify(p2));
  assert.deepEqual(px(r1.klatki[0].d, 4, 3, 0), [0, 0, 0, 0], 'po prawej poza maską też 0');

  // 2) Flagi maski: rel (bit 0) na przesuniętej warstwie + invert (bit 2) + disabled (bit 1) + pusta maska (0×0 z defCol=0)
  const psdFlagi = zbudujPsd({
    w: 4, h: 1, channels: 4, mode: 3,
    resources: [resNoCompat],
    layerCountRaw: -3,
    layers: [
      // Warstwa w [1..3], maska rel=1 w lokalnym [0..1] (czyli doc x=1) z defCol=0 i invert=1:
      // w x=1 maska=255 -> po odwróceniu 0 (ukryte); w x=2 defCol=0 -> po odwróceniu 255 (widoczne czerwone!)
      {
        top: 0, left: 1, bottom: 1, right: 3, blend: 'norm', opacity: 255,
        mask: { top: 0, left: 0, bottom: 1, right: 1, defCol: 0, flags: 1 | 4 },
        channels: [
          { id: -2, w: 1, h: 1, comp: 0, raw: new Uint8Array([255]) },
          { id: -1, comp: 0, raw: new Uint8Array([255, 255]) },
          { id: 0, comp: 0, raw: new Uint8Array([240, 240]) },
          { id: 1, comp: 0, raw: new Uint8Array([10, 10]) },
          { id: 2, comp: 0, raw: new Uint8Array([10, 10]) },
        ],
      },
      // Warstwa w x=0 z wyłączoną maską (flags & 2) i defCol=0 -> ma zostać w pełni niebieska!
      {
        top: 0, left: 0, bottom: 1, right: 1, blend: 'norm', opacity: 255,
        mask: { top: 0, left: 0, bottom: 0, right: 0, defCol: 0, flags: 2 },
        channels: [
          { id: -2, w: 0, h: 0, comp: 0, raw: new Uint8Array(0) },
          { id: -1, comp: 0, raw: new Uint8Array([255]) },
          { id: 0, comp: 0, raw: new Uint8Array([0]) },
          { id: 1, comp: 0, raw: new Uint8Array([50]) },
          { id: 2, comp: 0, raw: new Uint8Array([250]) },
        ],
      },
      // Warstwa w x=3 z aktywną pustą maską 0×0 i defCol=0 -> całkowicie ukryta
      {
        top: 0, left: 3, bottom: 1, right: 4, blend: 'norm', opacity: 255,
        mask: { top: 0, left: 0, bottom: 0, right: 0, defCol: 0, flags: 0 },
        channels: [
          { id: -2, w: 0, h: 0, comp: 0, raw: new Uint8Array(0) },
          { id: -1, comp: 0, raw: new Uint8Array([255]) },
          { id: 0, comp: 0, raw: new Uint8Array([255]) },
          { id: 1, comp: 0, raw: new Uint8Array([255]) },
          { id: 2, comp: 0, raw: new Uint8Array([0]) },
        ],
      },
    ],
    imagePlanes: [pelne4(0), pelne4(0), pelne4(0), pelne4(0)],
  });
  const r2 = await czytajPsd(psdFlagi);
  assert.deepEqual(px(r2.klatki[0].d, 4, 0, 0), [0, 50, 250, 255], 'wyłączona maska (flags & 2) nie maskuje');
  assert.deepEqual(px(r2.klatki[0].d, 4, 1, 0), [0, 0, 0, 0], 'rel + invert ukryło x=1');
  assert.deepEqual(px(r2.klatki[0].d, 4, 2, 0), [240, 10, 10, 255], 'rel + invert odsłoniło x=2');
  assert.deepEqual(px(r2.klatki[0].d, 4, 3, 0), [0, 0, 0, 0], 'pusta maska 0×0 z defCol=0 ukrywa warstwę');

  // 3) Kanał łączony -3 (maska rastrowa + wektorowa, 36B nagłówka) ma pierwszeństwo przed -2
  const psdReal = zbudujPsd({
    w: 2, h: 1, channels: 4, mode: 3,
    resources: [resNoCompat],
    layerCountRaw: -1,
    layers: [{
      top: 0, left: 0, bottom: 1, right: 2, blend: 'norm', opacity: 255,
      mask: { top: 0, left: 0, bottom: 1, right: 2, defCol: 255, flags: 0 },
      realMask: { top: 0, left: 1, bottom: 1, right: 2, defCol: 0, flags: 0 },
      channels: [
        { id: -2, w: 2, h: 1, comp: 0, raw: new Uint8Array([255, 255]) },
        { id: -3, w: 1, h: 1, comp: 0, raw: new Uint8Array([255]) },
        { id: -1, comp: 0, raw: new Uint8Array([255, 255]) },
        { id: 0, comp: 0, raw: new Uint8Array([90, 90]) },
        { id: 1, comp: 0, raw: new Uint8Array([180, 180]) },
        { id: 2, comp: 0, raw: new Uint8Array([45, 45]) },
      ],
    }],
    imagePlanes: [new Uint8Array(2), new Uint8Array(2), new Uint8Array(2), new Uint8Array(2)],
  });
  const r3 = await czytajPsd(psdReal);
  assert.deepEqual(px(r3.klatki[0].d, 2, 0, 0), [0, 0, 0, 0], 'kanał -3 ukrył x=0 mimo że -2 było 255');
  assert.deepEqual(px(r3.klatki[0].d, 2, 1, 0), [90, 180, 45, 255], 'kanał -3 odsłonił x=1');

  // 4) Gęstość maski (flags & 16, density=128 -> czarna maska przepuszcza ~50% alfy: 255 - 128 = 127)
  const psdDens = zbudujPsd({
    w: 1, h: 1, channels: 4, mode: 3,
    resources: [resNoCompat],
    layerCountRaw: -1,
    layers: [{
      top: 0, left: 0, bottom: 1, right: 1, blend: 'norm', opacity: 255,
      mask: { top: 0, left: 0, bottom: 1, right: 1, defCol: 0, flags: 16, density: 128 },
      channels: [
        { id: -2, w: 1, h: 1, comp: 0, raw: new Uint8Array([0]) },
        { id: -1, comp: 0, raw: new Uint8Array([255]) },
        { id: 0, comp: 0, raw: new Uint8Array([200]) },
        { id: 1, comp: 0, raw: new Uint8Array([100]) },
        { id: 2, comp: 0, raw: new Uint8Array([50]) },
      ],
    }],
    imagePlanes: [new Uint8Array(1), new Uint8Array(1), new Uint8Array(1), new Uint8Array(1)],
  });
  const pDens = px((await czytajPsd(psdDens)).klatki[0].d, 1, 0, 0);
  assert.ok(pDens[0] === 200 && pDens[3] >= 126 && pDens[3] <= 128, 'gęstość maski 128 osłabia wycięcie do ~50%: ' + JSON.stringify(pDens));
});
