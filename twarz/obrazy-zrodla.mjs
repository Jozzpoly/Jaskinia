// Czytnik źródłowych plików graficznych z dysku: .aseprite / .ase oraz .psd / .psb (27 XII 2026, Gemini Neon).
// Zero zależności zewnętrznych — działa tak samo w przeglądarce i w Node 20+ (wbudowany DecompressionStream('deflate')).
// Zwraca zawsze jednolity kształt: { format, w, h, klatki: [{ d: Uint8ClampedArray, czas: number }], ... }.
//   - .aseprite / .ase: 32-bit RGBA, 16-bit Grayscale+Alpha, 8-bit Indexed (nowa paleta 0x2019 i stare 0x0004/0x0011,
//     indeks przezroczystości respektujący warstwę Background), warstwy i widoczność grup, z-index, linked cels,
//     tryby mieszania, animacja z czasem każdej klatki, znaczniki (0x2018) oraz tilemapy (0x2023 + celType=3 z odbiciami).
//   - .psd / .psb: 8/16/32-bit i 1-bit Bitmap, RGB/Grayscale/Indexed/CMYK/Duotone/Lab, Raw/PackBits RLE/ZIP/ZIP+predykcja,
//     odmatowanie z białego tła dla alfy Photoshopa (layerCount < 0) bez psucia straight-alpha (Krita/GIMP), oraz pełne
//     składanie z warstw sekcji 4 (grupy, maski przycinania, tryby mieszania), gdy plik zapisano bez „Maximize Compatibility”.

export const ROZSZERZENIA = /\.(aseprite|ase|psd|psb)$/i;

const MAX_BOK_ASE = 8192;
const MAX_BOK_PSD = 16384;
const MAX_PIKSELI = 67_108_864; // 64 MPx
const MAX_KLATEK = 1024;
const MAX_WARSTW = 2048;

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const clamp255 = (x) => (x <= 0 ? 0 : x >= 255 ? 255 : Math.round(x));
const hex2 = (n) => (n & 255).toString(16).padStart(2, '0');
const tdUtf8 = new TextDecoder('utf-8');
const tdLatin = new TextDecoder('latin1');

async function naBajty(wejscie) {
  if (wejscie instanceof Uint8Array) return wejscie;
  if (wejscie instanceof ArrayBuffer) return new Uint8Array(wejscie);
  if (ArrayBuffer.isView(wejscie)) return new Uint8Array(wejscie.buffer, wejscie.byteOffset, wejscie.byteLength);
  if (wejscie && typeof wejscie.arrayBuffer === 'function') return new Uint8Array(await wejscie.arrayBuffer());
  throw new Error('obrazy-zrodla: podaj plik (File/Blob) albo bajty (ArrayBuffer/Uint8Array)');
}

function u8Z(wejscie) {
  if (wejscie instanceof Uint8Array) return wejscie;
  if (wejscie instanceof ArrayBuffer) return new Uint8Array(wejscie);
  if (ArrayBuffer.isView(wejscie)) return new Uint8Array(wejscie.buffer, wejscie.byteOffset, wejscie.byteLength);
  return null;
}

export function rozpoznajFormat(bajty) {
  const u8 = u8Z(bajty);
  if (!u8) return null;
  if (u8.byteLength >= 26 && u8[0] === 0x38 && u8[1] === 0x42 && u8[2] === 0x50 && u8[3] === 0x53) {
    const v = (u8[4] << 8) | u8[5];
    if (v === 1 || v === 2) return 'psd';
  }
  if (u8.byteLength >= 128 && u8[4] === 0xe0 && u8[5] === 0xa5) return 'aseprite';
  return null;
}

async function rozpakujZlib(u8, limitBajtow = 256 * 1024 * 1024) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('obrazy-zrodla: ta przeglądarka nie obsługuje DecompressionStream');
  }
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  const zapis = writer.write(u8).then(() => writer.close());
  zapis.catch(() => {}); // unikamy unhandledRejection przy uszkodzonym strumieniu
  const reader = ds.readable.getReader();
  const czesci = [];
  let suma = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      suma += value.byteLength;
      if (suma > limitBajtow) {
        reader.cancel().catch(() => {});
        throw new Error('obrazy-zrodla: rozpakowane dane przekraczają bezpieczny limit pamięci');
      }
      czesci.push(value);
    }
    await zapis;
  } catch (e) {
    reader.cancel().catch(() => {});
    throw new Error('obrazy-zrodla: uszkodzone dane skompresowane zlib (' + String(e?.message || e).slice(0, 80) + ')');
  }
  if (czesci.length === 1) return czesci[0];
  const out = new Uint8Array(suma);
  let off = 0;
  for (const c of czesci) { out.set(c, off); off += c.byteLength; }
  return out;
}

/* ---------- wspólny silnik trybów mieszania (W3C / Photoshop / Aseprite) ---------- */
// Kody trybów: 0 normal, 1 multiply, 2 screen, 3 overlay, 4 darken, 5 lighten,
// 6 color-dodge, 7 color-burn, 8 hard-light, 9 soft-light, 10 difference, 11 exclusion,
// 12 hue, 13 saturation, 14 color, 15 luminosity, 16 addition (linear-dodge), 17 subtract, 18 divide.
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
const sat = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

function clipColor(r, g, b) {
  const l = lum(r, g, b), n = Math.min(r, g, b), x = Math.max(r, g, b);
  if (n < 0) { const f = l / (l - n); r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f; }
  if (x > 1) { const f = (1 - l) / (x - l); r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f; }
  return [r, g, b];
}

function setLum(r, g, b, l) {
  const d = l - lum(r, g, b);
  return clipColor(r + d, g + d, b + d);
}

function setSat(r, g, b, s) {
  const c = [r, g, b], idx = [0, 1, 2].sort((a, q) => c[a] - c[q]);
  const iMin = idx[0], iMid = idx[1], iMax = idx[2];
  if (c[iMax] > c[iMin]) {
    c[iMid] = ((c[iMid] - c[iMin]) * s) / (c[iMax] - c[iMin]);
    c[iMax] = s;
  } else {
    c[iMid] = c[iMax] = 0;
  }
  c[iMin] = 0;
  return c;
}

function mieszajKanal(b, s, tryb) {
  switch (tryb) {
    case 1: return b * s; // multiply
    case 2: return b + s - b * s; // screen
    case 3: return b < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s); // overlay
    case 4: return b < s ? b : s; // darken
    case 5: return b > s ? b : s; // lighten
    case 6: return b === 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s)); // color dodge
    case 7: return b >= 1 ? 1 : s === 0 ? 0 : 1 - Math.min(1, (1 - b) / s); // color burn
    case 8: return s < 0.5 ? 2 * b * s : 1 - 2 * (1 - b) * (1 - s); // hard light
    case 9: { // soft light (W3C / Photoshop)
      if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b);
      const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
      return b + (2 * s - 1) * (d - b);
    }
    case 10: return Math.abs(b - s); // difference
    case 11: return b + s - 2 * b * s; // exclusion
    case 16: return Math.min(1, b + s); // addition / linear dodge
    case 17: return Math.max(0, b - s); // subtract
    case 18: return s === 0 ? (b === 0 ? 0 : 1) : Math.min(1, b / s); // divide
    default: return s;
  }
}

function zlozPiksel(dst, off, sr, sg, sb, sa, tryb) {
  if (sa <= 0) return;
  const da = dst[off + 3];
  if (tryb === 0 && (sa >= 255 || da === 0)) {
    dst[off] = sr; dst[off + 1] = sg; dst[off + 2] = sb; dst[off + 3] = sa;
    return;
  }
  if (da === 0) {
    dst[off] = sr; dst[off + 1] = sg; dst[off + 2] = sb; dst[off + 3] = sa;
    return;
  }
  const as = sa / 255, ab = da / 255;
  const ao = as + ab * (1 - as);
  if (ao <= 0) return;
  const br = dst[off] / 255, bg = dst[off + 1] / 255, bb = dst[off + 2] / 255;
  const cr = sr / 255, cg = sg / 255, cb = sb / 255;
  let mr, mg, mb;
  if (tryb === 0) {
    mr = cr; mg = cg; mb = cb;
  } else if (tryb >= 12 && tryb <= 15) {
    let t;
    if (tryb === 12) t = setLum(...setSat(cr, cg, cb, sat(br, bg, bb)), lum(br, bg, bb)); // hue
    else if (tryb === 13) t = setLum(...setSat(br, bg, bb, sat(cr, cg, cb)), lum(br, bg, bb)); // saturation
    else if (tryb === 14) t = setLum(cr, cg, cb, lum(br, bg, bb)); // color
    else t = setLum(br, bg, bb, lum(cr, cg, cb)); // luminosity
    [mr, mg, mb] = t;
  } else {
    mr = mieszajKanal(br, cr, tryb);
    mg = mieszajKanal(bg, cg, tryb);
    mb = mieszajKanal(bb, cb, tryb);
  }
  const k1 = (1 - ab) * as, k2 = (1 - as) * ab, k3 = as * ab;
  dst[off] = clamp255(((k1 * cr + k2 * br + k3 * mr) / ao) * 255);
  dst[off + 1] = clamp255(((k1 * cg + k2 * bg + k3 * mg) / ao) * 255);
  dst[off + 2] = clamp255(((k1 * cb + k2 * bb + k3 * mb) / ao) * 255);
  dst[off + 3] = clamp255(ao * 255);
}

/* ============================================================================
   ASEPRITE (.aseprite / .ase)
   ============================================================================ */

function asePikselNaRgba(raw, idx, depth, paleta, transpIdx, czyTlo) {
  if (depth === 32) {
    const o = idx * 4;
    return [raw[o], raw[o + 1], raw[o + 2], raw[o + 3]];
  }
  if (depth === 16) {
    const o = idx * 2, v = raw[o];
    return [v, v, v, raw[o + 1]];
  }
  const ci = raw[idx];
  if (!czyTlo && ci === transpIdx) return [0, 0, 0, 0];
  const o = ci * 4;
  if (o + 3 < paleta.length) return [paleta[o], paleta[o + 1], paleta[o + 2], paleta[o + 3]];
  return [0, 0, 0, 0];
}

export async function czytajAseprite(wejscie) {
  const u8 = await naBajty(wejscie);
  if (u8.byteLength < 128) throw new Error('obrazy-zrodla: za krótki plik .aseprite');
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const magic = dv.getUint16(4, true);
  if (magic !== 0xa5e0) throw new Error('obrazy-zrodla: zły nagłówek .aseprite (oczekiwano 0xA5E0)');
  const ileKlatek = dv.getUint16(6, true);
  const w = dv.getUint16(8, true);
  const h = dv.getUint16(10, true);
  const depth = dv.getUint16(12, true);
  const flagiNag = dv.getUint32(14, true);
  const domyslnyCzas = dv.getUint16(18, true) || 100;
  const transpIdx = u8[28];
  const validLayerOpacity = (flagiNag & 1) !== 0;

  if (!w || !h || w > MAX_BOK_ASE || h > MAX_BOK_ASE || w * h > MAX_PIKSELI) {
    throw new Error(`obrazy-zrodla: nieprawidłowy rozmiar .aseprite (${w} × ${h})`);
  }
  if (!ileKlatek || ileKlatek > MAX_KLATEK) {
    throw new Error(`obrazy-zrodla: nieprawidłowa liczba klatek .aseprite (${ileKlatek})`);
  }
  if (depth !== 32 && depth !== 16 && depth !== 8) {
    throw new Error(`obrazy-zrodla: nieobsługiwana głębia .aseprite (${depth} bpp)`);
  }
  const bpp = depth >> 3;

  // Paleta robocza (domyślnie 256 wpisów RGBA)
  let paleta = new Uint8Array(256 * 4);
  let maNowaPalete = false;
  const warstwy = [];
  const stosWid = []; // stos widoczności grup wg childLevel
  const kafelki = new Map(); // tilesetId -> { tw, th, num, raw }
  const znaczniki = [];
  const klatkiDane = []; // per frame: { czas, cele: Map<layerIndex, cel> }

  let off = 128;
  for (let fi = 0; fi < ileKlatek; fi++) {
    if (off + 16 > u8.byteLength) throw new Error(`obrazy-zrodla: ucięta klatka ${fi + 1} w .aseprite`);
    const frameBytes = dv.getUint32(off, true);
    const fMagic = dv.getUint16(off + 4, true);
    if (fMagic !== 0xf1fa) throw new Error(`obrazy-zrodla: zły znacznik klatki ${fi + 1} w .aseprite`);
    const oldChunks = dv.getUint16(off + 6, true);
    const czas = dv.getUint16(off + 8, true) || domyslnyCzas;
    const newChunks = dv.getUint32(off + 12, true);
    const ileChunkow = newChunks !== 0 ? newChunks : oldChunks;
    const frameEnd = Math.min(u8.byteLength, off + Math.max(16, frameBytes));
    let co = off + 16;
    const cele = new Map();

    for (let ci = 0; ci < ileChunkow; ci++) {
      if (co + 6 > frameEnd) break;
      const chunkSize = dv.getUint32(co, true);
      if (chunkSize < 6 || co + chunkSize > frameEnd) {
        throw new Error(`obrazy-zrodla: uszkodzony blok w klatce ${fi + 1} pliku .aseprite`);
      }
      const typ = dv.getUint16(co + 4, true);
      const d0 = co + 6;
      const dEnd = co + chunkSize;

      if (typ === 0x2019 && d0 + 20 <= dEnd) {
        // Nowa paleta (RGBA)
        maNowaPalete = true;
        const size = dv.getUint32(d0, true);
        const first = dv.getUint32(d0 + 4, true);
        const last = dv.getUint32(d0 + 8, true);
        const docel = Math.max(paleta.length / 4, size, last + 1);
        if (docel > paleta.length / 4 && docel <= 65536) {
          const n = new Uint8Array(docel * 4); n.set(paleta); paleta = n;
        }
        let p = d0 + 20;
        for (let idx = first; idx <= last && p + 6 <= dEnd; idx++) {
          const ef = dv.getUint16(p, true);
          const o = idx * 4;
          if (o + 3 < paleta.length) {
            paleta[o] = u8[p + 2]; paleta[o + 1] = u8[p + 3]; paleta[o + 2] = u8[p + 4]; paleta[o + 3] = u8[p + 5];
          }
          p += 6;
          if (ef & 1) {
            if (p + 2 > dEnd) break;
            const nLen = dv.getUint16(p, true);
            p += 2 + nLen;
          }
        }
      } else if ((typ === 0x0004 || typ === 0x0011) && !maNowaPalete && d0 + 2 <= dEnd) {
        // Stara paleta (ignorowana, gdy plik ma 0x2019)
        const packets = dv.getUint16(d0, true);
        let p = d0 + 2, idx = 0;
        for (let pk = 0; pk < packets && p + 2 <= dEnd; pk++) {
          idx += u8[p];
          const cnt = u8[p + 1] || 256;
          p += 2;
          for (let k = 0; k < cnt && p + 3 <= dEnd; k++, idx++, p += 3) {
            const o = idx * 4;
            if (o + 3 < paleta.length) {
              const r = u8[p], g = u8[p + 1], b = u8[p + 2];
              paleta[o] = typ === 0x0011 ? (r << 2) | (r >> 4) : r;
              paleta[o + 1] = typ === 0x0011 ? (g << 2) | (g >> 4) : g;
              paleta[o + 2] = typ === 0x0011 ? (b << 2) | (b >> 4) : b;
              paleta[o + 3] = 255;
            }
          }
        }
      } else if (typ === 0x2004 && d0 + 18 <= dEnd) {
        // Warstwa (Layer)
        if (warstwy.length >= MAX_WARSTW) throw new Error('obrazy-zrodla: za dużo warstw w .aseprite');
        const flags = dv.getUint16(d0, true);
        const layerType = dv.getUint16(d0 + 2, true);
        const childLevel = dv.getUint16(d0 + 4, true);
        const blendMode = dv.getUint16(d0 + 10, true);
        const opacity = validLayerOpacity ? u8[d0 + 12] : 255;
        const nameLen = dv.getUint16(d0 + 16, true);
        const nameEnd = Math.min(dEnd, d0 + 18 + nameLen);
        const nazwa = tdUtf8.decode(u8.subarray(d0 + 18, nameEnd));
        let tilesetId = 0;
        if (layerType === 2 && nameEnd + 4 <= dEnd) tilesetId = dv.getUint32(nameEnd, true);

        stosWid.length = childLevel;
        const rodzicWid = childLevel === 0 ? true : (stosWid[childLevel - 1] !== false);
        const widoczna = rodzicWid && (flags & 1) !== 0 && (flags & 64) === 0;
        if (layerType === 1) stosWid[childLevel] = widoczna;

        const tlo = (flags & 8) !== 0;
        warstwy.push({
          idx: warstwy.length,
          nazwa,
          typ: layerType, // 0 normal, 1 group, 2 tilemap
          widoczna,
          tlo,
          blend: blendMode,
          opacity: tlo ? 255 : opacity,
          tilesetId,
        });
      } else if (typ === 0x2023 && d0 + 34 <= dEnd) {
        // Tileset (Aseprite 1.3)
        const id = dv.getUint32(d0, true);
        const flags = dv.getUint32(d0 + 4, true);
        const num = dv.getUint32(d0 + 8, true);
        const tw = dv.getUint16(d0 + 12, true);
        const th = dv.getUint16(d0 + 14, true);
        const nameLen = dv.getUint16(d0 + 32, true);
        let p = d0 + 34 + nameLen;
        if (flags & 1) p += 8; // external file id + tileset id
        if ((flags & 2) && p + 4 <= dEnd && tw > 0 && th > 0 && num > 0 && tw * th * num <= MAX_PIKSELI) {
          const compLen = dv.getUint32(p, true);
          p += 4;
          if (p + compLen <= dEnd) {
            const raw = await rozpakujZlib(u8.subarray(p, p + compLen), tw * th * num * bpp + 1024);
            kafelki.set(id, { tw, th, num, raw });
          }
        }
      } else if (typ === 0x2005 && d0 + 16 <= dEnd) {
        // Cel
        const layerIndex = dv.getUint16(d0, true);
        const x = dv.getInt16(d0 + 2, true);
        const y = dv.getInt16(d0 + 4, true);
        const opacity = u8[d0 + 6];
        const celType = dv.getUint16(d0 + 7, true);
        const zIndex = dv.getInt16(d0 + 9, true);
        const p = d0 + 16;

        if (celType === 0 && p + 4 <= dEnd) {
          const cw = dv.getUint16(p, true), ch = dv.getUint16(p + 2, true);
          const potrzeba = cw * ch * bpp;
          if (cw > 0 && ch > 0 && cw <= MAX_BOK_ASE && ch <= MAX_BOK_ASE && p + 4 + potrzeba <= dEnd) {
            cele.set(layerIndex, { typ: 0, layerIndex, x, y, opacity, zIndex, w: cw, h: ch, raw: u8.subarray(p + 4, p + 4 + potrzeba) });
          }
        } else if (celType === 1 && p + 2 <= dEnd) {
          const linkedFrame = dv.getUint16(p, true);
          cele.set(layerIndex, { typ: 1, layerIndex, x, y, opacity, zIndex, linkedFrame });
        } else if (celType === 2 && p + 4 <= dEnd) {
          const cw = dv.getUint16(p, true), ch = dv.getUint16(p + 2, true);
          if (cw > 0 && ch > 0 && cw <= MAX_BOK_ASE && ch <= MAX_BOK_ASE && cw * ch <= MAX_PIKSELI) {
            const raw = await rozpakujZlib(u8.subarray(p + 4, dEnd), cw * ch * bpp + 1024);
            if (raw.byteLength >= cw * ch * bpp) {
              cele.set(layerIndex, { typ: 2, layerIndex, x, y, opacity, zIndex, w: cw, h: ch, raw });
            }
          }
        } else if (celType === 3 && p + 32 <= dEnd) {
          const tw = dv.getUint16(p, true), th = dv.getUint16(p + 2, true);
          const bpt = dv.getUint16(p + 4, true);
          const maskId = dv.getUint32(p + 6, true);
          const maskFx = dv.getUint32(p + 10, true);
          const maskFy = dv.getUint32(p + 14, true);
          const maskFd = dv.getUint32(p + 18, true);
          if (tw > 0 && th > 0 && (bpt === 8 || bpt === 16 || bpt === 32) && tw * th <= MAX_PIKSELI) {
            const raw = await rozpakujZlib(u8.subarray(p + 32, dEnd), tw * th * (bpt >> 3) + 1024);
            cele.set(layerIndex, { typ: 3, layerIndex, x, y, opacity, zIndex, tw, th, bpt, maskId, maskFx, maskFy, maskFd, raw });
          }
        }
      } else if (typ === 0x2018 && d0 + 10 <= dEnd) {
        // Znaczniki klatek (Frame Tags)
        const ile = dv.getUint16(d0, true);
        let p = d0 + 10;
        for (let k = 0; k < ile && p + 19 <= dEnd; k++) {
          const od = dv.getUint16(p, true);
          const doK = dv.getUint16(p + 2, true);
          const dir = u8[p + 4];
          const nLen = dv.getUint16(p + 17, true);
          if (p + 19 + nLen > dEnd) break;
          const nazwa = tdUtf8.decode(u8.subarray(p + 19, p + 19 + nLen));
          znaczniki.push({ nazwa, od, do: doK, kierunek: ['przod', 'tyl', 'tam-i-z-powrotem', 'z-powrotem-i-tam'][dir] || 'przod' });
          p += 19 + nLen;
        }
      }
      co += chunkSize;
    }
    klatkiDane.push({ czas, cele });
    off = frameEnd;
  }

  // Rozwiązujemy linked cels (z ochroną przed cyklem)
  const rozwiazCel = (fi, cel) => {
    let cur = cel, kroki = 0;
    while (cur && cur.typ === 1) {
      if (++kroki > 64 || cur.linkedFrame >= klatkiDane.length) return null;
      const celDoc = klatkiDane[cur.linkedFrame]?.cele.get(cel.layerIndex);
      if (!celDoc || celDoc === cur) return null;
      cur = celDoc;
    }
    return cur;
  };

  // Składamy każdą klatkę w RGBA
  const klatki = [];
  for (let fi = 0; fi < klatkiDane.length; fi++) {
    const fd = klatkiDane[fi];
    const buf = new Uint8ClampedArray(w * h * 4);
    const doNarysowania = [];
    for (const cel of fd.cele.values()) {
      const warstwa = warstwy[cel.layerIndex];
      if (!warstwa || !warstwa.widoczna || warstwa.typ === 1) continue;
      const zrodlo = rozwiazCel(fi, cel);
      if (!zrodlo) continue;
      doNarysowania.push({ cel, zrodlo, warstwa, kolejnosc: cel.layerIndex + cel.zIndex });
    }
    doNarysowania.sort((a, b) => a.kolejnosc - b.kolejnosc || a.cel.zIndex - b.cel.zIndex || a.cel.layerIndex - b.cel.layerIndex);

    for (const { cel, zrodlo, warstwa } of doNarysowania) {
      const alphaSkala = warstwa.tlo ? 1 : (warstwa.opacity * cel.opacity) / 65025;
      if (alphaSkala <= 0) continue;
      const tryb = warstwa.blend;

      if (zrodlo.typ === 0 || zrodlo.typ === 2) {
        // W Aseprite Linked Cel dzieli CelData (obraz + pozycję x,y) ze źródłową celą, a zachowuje własne opacity i zIndex.
        const cx0 = zrodlo.x, cy0 = zrodlo.y, cw = zrodlo.w, ch = zrodlo.h;
        const xOd = Math.max(0, -cx0), yOd = Math.max(0, -cy0);
        const xDo = Math.min(cw, w - cx0), yDo = Math.min(ch, h - cy0);
        for (let py = yOd; py < yDo; py++) {
          const dy = cy0 + py;
          for (let px = xOd; px < xDo; px++) {
            const [r, g, b, a] = asePikselNaRgba(zrodlo.raw, py * cw + px, depth, paleta, transpIdx, warstwa.tlo);
            if (!a) continue;
            const sa = alphaSkala >= 1 ? a : Math.round(a * alphaSkala);
            if (sa > 0) zlozPiksel(buf, (dy * w + cx0 + px) * 4, r, g, b, sa, tryb);
          }
        }
      } else if (zrodlo.typ === 3) {
        const ts = kafelki.get(warstwa.tilesetId);
        if (!ts) continue;
        const tdv = new DataView(zrodlo.raw.buffer, zrodlo.raw.byteOffset, zrodlo.raw.byteLength);
        const bytesPerTile = zrodlo.bpt >> 3;
        const kafelPx = ts.tw * ts.th;
        for (let ty = 0; ty < zrodlo.th; ty++) {
          for (let tx = 0; tx < zrodlo.tw; tx++) {
            const to = (ty * zrodlo.tw + tx) * bytesPerTile;
            if (to + bytesPerTile > zrodlo.raw.byteLength) continue;
            const rawId = bytesPerTile === 4 ? tdv.getUint32(to, true) : bytesPerTile === 2 ? tdv.getUint16(to, true) : zrodlo.raw[to];
            const tid = rawId & zrodlo.maskId;
            if (!tid || tid >= ts.num) continue;
            const fx = (rawId & zrodlo.maskFx) !== 0;
            const fy = (rawId & zrodlo.maskFy) !== 0;
            const fdFlip = (rawId & zrodlo.maskFd) !== 0;
            const baseX = zrodlo.x + tx * ts.tw, baseY = zrodlo.y + ty * ts.th;
            const tileBase = tid * kafelPx;
            for (let py = 0; py < ts.th; py++) {
              const dy = baseY + py;
              if (dy < 0 || dy >= h) continue;
              for (let px = 0; px < ts.tw; px++) {
                const dx = baseX + px;
                if (dx < 0 || dx >= w) continue;
                let sx = fx ? ts.tw - 1 - px : px;
                let sy = fy ? ts.th - 1 - py : py;
                if (fdFlip) { const t = sx; sx = sy; sy = t; }
                if (sx >= ts.tw || sy >= ts.th) continue;
                const [r, g, b, a] = asePikselNaRgba(ts.raw, tileBase + sy * ts.tw + sx, depth, paleta, transpIdx, warstwa.tlo);
                if (!a) continue;
                const sa = alphaSkala >= 1 ? a : Math.round(a * alphaSkala);
                if (sa > 0) zlozPiksel(buf, (dy * w + dx) * 4, r, g, b, sa, tryb);
              }
            }
          }
        }
      }
    }
    klatki.push({ d: buf, czas: fd.czas });
  }

  // Zwracamy niepustą paletę (jako #rrggbb lub #rrggbbaa)
  const paletaHex = [];
  for (let i = 0; i < paleta.length; i += 4) {
    if (paleta[i] || paleta[i + 1] || paleta[i + 2] || paleta[i + 3]) {
      paletaHex.push('#' + hex2(paleta[i]) + hex2(paleta[i + 1]) + hex2(paleta[i + 2]) + (paleta[i + 3] < 255 ? hex2(paleta[i + 3]) : ''));
    }
  }
  return { format: 'aseprite', w, h, klatki, paleta: paletaHex, znaczniki };
}

/* ============================================================================
   PHOTOSHOP (.psd / .psb)
   ============================================================================ */

const PSD_TRYBY = {
  norm: 0, 'mul ': 1, scrn: 2, over: 3, dark: 4, lite: 5,
  'div ': 6, idiv: 7, hLit: 8, sLit: 9, diff: 10, smud: 11,
  'hue ': 12, 'sat ': 13, colr: 14, 'lum ': 15, lddg: 16, fsub: 17, fdiv: 18,
};

function czytajU64(dv, off) {
  const hi = dv.getUint32(off, false), lo = dv.getUint32(off + 4, false);
  const v = hi * 4294967296 + lo;
  if (v > Number.MAX_SAFE_INTEGER) throw new Error('obrazy-zrodla: rozmiar sekcji PSB przekracza bezpieczny zakres');
  return v;
}

function rozpakujPackBitsWiersz(src, off, end, dst, dstOff, rowBytes) {
  let o = off, x = 0;
  while (o < end && x < rowBytes) {
    const n = src[o++];
    if (n < 128) {
      const cnt = Math.min(n + 1, end - o, rowBytes - x);
      dst.set(src.subarray(o, o + cnt), dstOff + x);
      o += n + 1;
      x += cnt;
    } else if (n > 128) {
      if (o >= end) break;
      const cnt = Math.min(257 - n, rowBytes - x);
      dst.fill(src[o++], dstOff + x, dstOff + x + cnt);
      x += cnt;
    }
    // n === 128 -> NOP wg specyfikacji PackBits
  }
}

function odwrocPredykcjeZip(raw, w, h, depth) {
  if (depth === 8) {
    for (let y = 0; y < h; y++) {
      const base = y * w;
      for (let x = 1; x < w; x++) raw[base + x] = (raw[base + x] + raw[base + x - 1]) & 0xff;
    }
    return raw;
  }
  if (depth === 16) {
    const rb = w * 2;
    for (let y = 0; y < h; y++) {
      const base = y * rb;
      for (let x = 2; x < rb; x += 2) {
        const prev = (raw[base + x - 2] << 8) | raw[base + x - 1];
        const cur = (raw[base + x] << 8) | raw[base + x + 1];
        const sum = (prev + cur) & 0xffff;
        raw[base + x] = sum >> 8;
        raw[base + x + 1] = sum & 0xff;
      }
    }
    return raw;
  }
  if (depth === 32) {
    // 32-bit ZIP+predykcja w PSD: najpierw delta bajtowa w wierszu, potem odplot 4 płaszczyzn bajtowych
    const rb = w * 4, out = new Uint8Array(raw.byteLength);
    for (let y = 0; y < h; y++) {
      const base = y * rb;
      for (let i = 1; i < rb; i++) raw[base + i] = (raw[base + i] + raw[base + i - 1]) & 0xff;
      for (let x = 0; x < w; x++) {
        out[base + x * 4] = raw[base + x];
        out[base + x * 4 + 1] = raw[base + w + x];
        out[base + x * 4 + 2] = raw[base + w * 2 + x];
        out[base + x * 4 + 3] = raw[base + w * 3 + x];
      }
    }
    return out;
  }
  return raw;
}

function na8BitKanal(raw, w, h, depth) {
  const n = w * h;
  if (depth === 8) return raw.byteLength >= n ? raw.subarray(0, n) : (() => { const o = new Uint8Array(n); o.set(raw); return o; })();
  const out = new Uint8Array(n);
  if (depth === 1) {
    const rb = Math.ceil(w / 8);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const bit = (raw[y * rb + (x >> 3)] >> (7 - (x & 7))) & 1;
        out[y * w + x] = bit ? 0 : 255; // w PSD Bitmap 1 = czarny, 0 = biały
      }
    }
    return out;
  }
  if (depth === 16) {
    for (let i = 0; i < n && i * 2 < raw.byteLength; i++) out[i] = raw[i * 2]; // MSB z big-endian u16
    return out;
  }
  if (depth === 32) {
    const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    for (let i = 0; i < n && i * 4 + 3 < raw.byteLength; i++) {
      const f = dv.getFloat32(i * 4, false);
      // 32-bit PSD jest liniowy -> sRGB gamma
      const s = f <= 0 ? 0 : f >= 1 ? 1 : f <= 0.0031308 ? 12.92 * f : 1.055 * Math.pow(f, 1 / 2.4) - 0.055;
      out[i] = clamp255(s * 255);
    }
    return out;
  }
  throw new Error(`obrazy-zrodla: nieobsługiwana głębia .psd (${depth}-bit)`);
}

function labNaRgb(L8, a8, b8) {
  const L = (L8 / 255) * 100, a = a8 - 128, b = b8 - 128;
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (t) => (t > 6 / 29 ? t * t * t : 3 * (6 / 29) * (6 / 29) * (t - 4 / 29));
  const X = 0.95047 * inv(fx), Y = inv(fy), Z = 1.08883 * inv(fz);
  const lin = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  return [
    clamp255(clamp01(lin(3.2406 * X - 1.5372 * Y - 0.4986 * Z)) * 255),
    clamp255(clamp01(lin(-0.9689 * X + 1.8758 * Y + 0.0415 * Z)) * 255),
    clamp255(clamp01(lin(0.0557 * X - 0.2040 * Y + 1.0570 * Z)) * 255),
  ];
}

function zlozPlaszczyznyNaRgba(plaszczyzny, w, h, mode, paletaIdx, transpIdx, zAlfa) {
  const n = w * h, out = new Uint8ClampedArray(n * 4);
  if (mode === 3 && plaszczyzny.length >= 3) { // RGB
    const R = plaszczyzny[0], G = plaszczyzny[1], B = plaszczyzny[2];
    const A = zAlfa && plaszczyzny.length >= 4 ? plaszczyzny[3] : null;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      out[o] = R[i]; out[o + 1] = G[i]; out[o + 2] = B[i]; out[o + 3] = A ? A[i] : 255;
    }
  } else if ((mode === 0 || mode === 1 || mode === 8) && plaszczyzny.length >= 1) { // Bitmap / Gray / Duotone
    const V = plaszczyzny[0];
    const A = zAlfa && plaszczyzny.length >= 2 ? plaszczyzny[1] : null;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const v = V[i];
      out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = A ? A[i] : 255;
    }
  } else if (mode === 2 && plaszczyzny.length >= 1 && paletaIdx && paletaIdx.byteLength >= 768) { // Indexed
    const I = plaszczyzny[0];
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const ci = I[i];
      if (transpIdx >= 0 && ci === transpIdx) { out[o + 3] = 0; continue; }
      out[o] = paletaIdx[ci]; out[o + 1] = paletaIdx[256 + ci]; out[o + 2] = paletaIdx[512 + ci]; out[o + 3] = 255;
    }
  } else if (mode === 4 && plaszczyzny.length >= 4) { // CMYK (w PSD odwrócone: 255 = 0% tuszu)
    const C = plaszczyzny[0], M = plaszczyzny[1], Y = plaszczyzny[2], K = plaszczyzny[3];
    const A = zAlfa && plaszczyzny.length >= 5 ? plaszczyzny[4] : null;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const k = K[i] / 255;
      out[o] = clamp255(C[i] * k);
      out[o + 1] = clamp255(M[i] * k);
      out[o + 2] = clamp255(Y[i] * k);
      out[o + 3] = A ? A[i] : 255;
    }
  } else if (mode === 9 && plaszczyzny.length >= 3) { // Lab
    const L = plaszczyzny[0], A0 = plaszczyzny[1], B0 = plaszczyzny[2];
    const A = zAlfa && plaszczyzny.length >= 4 ? plaszczyzny[3] : null;
    for (let i = 0, o = 0; i < n; i++, o += 4) {
      const [r, g, b] = labNaRgb(L[i], A0[i], B0[i]);
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = A ? A[i] : 255;
    }
  } else {
    throw new Error(`obrazy-zrodla: nieobsługiwany tryb koloru .psd (mode=${mode}, kanałów=${plaszczyzny.length})`);
  }
  return out;
}

// Photoshop zapisuje RGB złożonego obrazu (Image Data) jako premultiplied na białym tle (white-matted), gdy layerCount < 0.
// Natomiast niektóre inne programy (np. GIMP/Krita) potrafią zapisać straight alpha.
// Dowód matematyczny: dla white-matted każdy kanał spełnia c >= 255 - a; jeśli są piksele łamiące tę nierówność, to plik ma straight alpha.
function odmatujBielJesliPhotoshop(rgba) {
  let maPrzez = false, maMid = false, bialeA0 = 0, niebialeA0 = 0, lamieMatte = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a === 255) continue;
    maPrzez = true;
    if (a === 0) {
      if (rgba[i] >= 253 && rgba[i + 1] >= 253 && rgba[i + 2] >= 253) bialeA0++;
      else niebialeA0++;
    } else {
      maMid = true;
      const minW = 255 - a - 2;
      if (rgba[i] < minW || rgba[i + 1] < minW || rgba[i + 2] < minW) { lamieMatte++; break; }
    }
  }
  if (!maPrzez || lamieMatte > 0 || (niebialeA0 > 0 && bialeA0 === 0 && !maMid)) return;
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a === 255) continue;
    if (a === 0) { rgba[i] = rgba[i + 1] = rgba[i + 2] = 0; continue; }
    rgba[i] = clamp255(255 - ((255 - rgba[i]) * 255) / a);
    rgba[i + 1] = clamp255(255 - ((255 - rgba[i + 1]) * 255) / a);
    rgba[i + 2] = clamp255(255 - ((255 - rgba[i + 2]) * 255) / a);
  }
}

async function dekodujKanalWarstwy(u8, dv, off, len, w, h, depth, psb) {
  if (len < 2 || off + len > u8.byteLength || w <= 0 || h <= 0) return null;
  const comp = dv.getUint16(off, false);
  const rb = depth === 1 ? Math.ceil(w / 8) : w * (depth >> 3);
  const potrzeba = rb * h;
  let p = off + 2;
  const koniec = off + len;
  let raw;
  if (comp === 0) {
    raw = u8.subarray(p, Math.min(koniec, p + potrzeba));
  } else if (comp === 1) {
    const rowStep = psb ? 4 : 2;
    if (p + h * rowStep > koniec) return null;
    const dlugosci = new Uint32Array(h);
    for (let y = 0; y < h; y++) {
      dlugosci[y] = psb ? dv.getUint32(p, false) : dv.getUint16(p, false);
      p += rowStep;
    }
    raw = new Uint8Array(potrzeba);
    for (let y = 0; y < h; y++) {
      const rl = dlugosci[y];
      const rEnd = Math.min(koniec, p + rl);
      rozpakujPackBitsWiersz(u8, p, rEnd, raw, y * rb, rb);
      p = rEnd;
    }
  } else if (comp === 2 || comp === 3) {
    raw = await rozpakujZlib(u8.subarray(p, koniec), potrzeba + 1024);
    if (comp === 3) raw = odwrocPredykcjeZip(raw, w, h, depth);
  } else {
    return null;
  }
  return na8BitKanal(raw, w, h, depth);
}

async function zlozZWarstwPsd(u8, dv, infoOff, infoLen, w, h, depth, mode, psb) {
  if (infoLen < 2 || infoOff + infoLen > u8.byteLength) return null;
  let p = infoOff;
  const infoEnd = infoOff + infoLen;
  const lCntRaw = dv.getInt16(p, false); p += 2;
  const ile = Math.abs(lCntRaw);
  if (!ile || ile > MAX_WARSTW) return null;

  const warstwy = [];
  for (let i = 0; i < ile; i++) {
    if (p + 18 > infoEnd) return null;
    const top = dv.getInt32(p, false), left = dv.getInt32(p + 4, false), bottom = dv.getInt32(p + 8, false), right = dv.getInt32(p + 12, false);
    const nCh = dv.getUint16(p + 16, false);
    p += 18;
    const chStep = psb ? 10 : 6;
    if (p + nCh * chStep + 16 > infoEnd) return null;
    const kanaly = [];
    for (let c = 0; c < nCh; c++) {
      const id = dv.getInt16(p, false);
      const len = psb ? czytajU64(dv, p + 2) : dv.getUint32(p + 2, false);
      kanaly.push({ id, len });
      p += chStep;
    }
    const sig = tdLatin.decode(u8.subarray(p, p + 4)); p += 4;
    if (sig !== '8BIM') return null;
    const blendKey = tdLatin.decode(u8.subarray(p, p + 4)); p += 4;
    const opacity = u8[p], clipping = u8[p + 1], flags = u8[p + 2]; p += 4;
    const extraLen = dv.getUint32(p, false); p += 4;
    const extraEnd = Math.min(infoEnd, p + extraLen);

    // Odczytujemy Layer Mask Data (kanały -2 / -3), potem przeskakujemy Blending Ranges i Pascal Name, żeby odczytać lsct/lsdk (foldery/grupy)
    let ep = p;
    let divider = 0;
    let maska = null;
    let maskaReal = null;
    if (ep + 4 <= extraEnd) {
      const mLen = dv.getUint32(ep, false);
      const mStart = ep + 4;
      const mEnd = Math.min(extraEnd, mStart + mLen);
      if (mLen >= 20 && mStart + 18 <= mEnd) {
        const mTop = dv.getInt32(mStart, false);
        const mLeft = dv.getInt32(mStart + 4, false);
        const mBottom = dv.getInt32(mStart + 8, false);
        const mRight = dv.getInt32(mStart + 12, false);
        const defCol = u8[mStart + 16];
        const mFlags = u8[mStart + 17];
        const maRealCh = kanaly.some((c) => c.id === -3);
        let mp = mStart + 18;
        if ((maRealCh || !(mFlags & 16)) && mLen >= 36 && mp + 18 <= mEnd) {
          const rFlags = u8[mp];
          const rDef = u8[mp + 1];
          const rTop = dv.getInt32(mp + 2, false);
          const rLeft = dv.getInt32(mp + 6, false);
          const rBottom = dv.getInt32(mp + 10, false);
          const rRight = dv.getInt32(mp + 14, false);
          maskaReal = {
            top: rTop, left: rLeft, bottom: rBottom, right: rRight,
            defCol: rDef, rel: (rFlags & 1) !== 0, disabled: (rFlags & 2) !== 0, invert: (rFlags & 4) !== 0, density: 255,
          };
          mp += 18;
        }
        let userDensity = 255;
        if ((mFlags & 16) && mp < mEnd) {
          const params = u8[mp++];
          if ((params & 1) && mp < mEnd) userDensity = u8[mp++];
          if (params & 2) mp += 8;
          if (params & 4) mp += 1;
          if (params & 8) mp += 8;
        }
        maska = {
          top: mTop, left: mLeft, bottom: mBottom, right: mRight,
          defCol, rel: (mFlags & 1) !== 0, disabled: (mFlags & 2) !== 0, invert: (mFlags & 4) !== 0, density: userDensity,
        };
      }
      ep = mEnd;
    }
    if (ep + 4 <= extraEnd) { ep += 4 + dv.getUint32(ep, false); } // blending ranges
    if (ep < extraEnd) {
      const nLen = u8[ep];
      ep += Math.ceil((nLen + 1) / 4) * 4;
    }
    while (ep + 12 <= extraEnd) {
      const aSig = tdLatin.decode(u8.subarray(ep, ep + 4));
      if (aSig !== '8BIM' && aSig !== '8B64') break;
      const key = tdLatin.decode(u8.subarray(ep + 4, ep + 8));
      const d64 = psb && ['LMsk', 'Lr16', 'Lr32', 'Layr', 'Mt16', 'Mt32', 'Mtrn', 'Alph', 'FMsk', 'lnk2', 'FEid', 'FXid', 'PxSD'].includes(key);
      const aLen = d64 ? czytajU64(dv, ep + 8) : dv.getUint32(ep + 8, false);
      const aData = ep + (d64 ? 16 : 12);
      if ((key === 'lsct' || key === 'lsdk') && aLen >= 4 && aData + 4 <= extraEnd) {
        divider = dv.getUint32(aData, false); // 1/2 = otwarty/zamknięty folder, 3 = granica końca folderu
      }
      ep = aData + aLen + (aLen & 1);
    }
    p = extraEnd;
    warstwy.push({ top, left, bottom, right, kanaly, blendKey, opacity, clipping: clipping !== 0, ukryta: (flags & 2) !== 0, divider, maska, maskaReal });
  }

  // Zapisujemy offsety danych kanałów (stoją zaraz po wszystkich rekordach warstw)
  for (const l of warstwy) {
    for (const ch of l.kanaly) { ch.off = p; p += ch.len; }
  }

  // Widoczność grup w PSD: od góry do dołu (warstwy w pliku są od dołu do góry!).
  // Folder w pliku: divider===3 to spód grupy (otwiera ją od dołu), divider===1|2 to nagłówek grupy (zamyka od dołu).
  // Idąc od góry (i = ile - 1 → 0): nagłówek divider 1|2 wchodzi w grupę, divider 3 wychodzi z grupy.
  const widoczne = new Array(ile).fill(true);
  const stosGrup = [];
  for (let i = ile - 1; i >= 0; i--) {
    const l = warstwy[i];
    if (l.divider === 1 || l.divider === 2) {
      const rodzicOk = stosGrup.length === 0 || stosGrup[stosGrup.length - 1];
      stosGrup.push(rodzicOk && !l.ukryta);
      widoczne[i] = false; // sam nagłówek folderu nie ma pikseli
    } else if (l.divider === 3) {
      if (stosGrup.length) stosGrup.pop();
      widoczne[i] = false;
    } else {
      const rodzicOk = stosGrup.length === 0 || stosGrup[stosGrup.length - 1];
      widoczne[i] = rodzicOk && !l.ukryta;
    }
  }

  const out = new Uint8ClampedArray(w * h * 4);
  let bazaClip = null; // maska alfy (w×h) ostatniej bazy nie-clipping

  for (let i = 0; i < ile; i++) {
    const l = warstwy[i];
    if (!l.clipping) bazaClip = null;
    if (!widoczne[i] || l.opacity === 0) continue;
    if (l.clipping && !bazaClip) continue; // baza była ukryta lub pusta -> warstwa przycięta też jest niewidoczna
    const lw = l.right - l.left, lh = l.bottom - l.top;
    if (lw <= 0 || lh <= 0 || lw > MAX_BOK_PSD || lh > MAX_BOK_PSD || lw * lh > MAX_PIKSELI) continue;

    // Wybieramy aktywną maskę warstwy: łączona (-3 + maskaReal) ma pierwszeństwo przed samą rastrową (-2 + maska)
    let aktywnaMaska = null;
    let aktywnaMaskaCh = null;
    const chReal = l.kanaly.find((c) => c.id === -3);
    const chMask = l.kanaly.find((c) => c.id === -2);
    if (l.maskaReal && chReal && !l.maskaReal.disabled) {
      aktywnaMaska = l.maskaReal;
      aktywnaMaskaCh = chReal;
    } else if (l.maska && chMask && !l.maska.disabled) {
      aktywnaMaska = l.maska;
      aktywnaMaskaCh = chMask;
    }

    const mapCh = new Map();
    for (const ch of l.kanaly) {
      if (ch.id === -1 || (ch.id >= 0 && ch.id <= 3)) {
        const d = await dekodujKanalWarstwy(u8, dv, ch.off, ch.len, lw, lh, depth, psb);
        if (d) mapCh.set(ch.id, d);
      }
    }
    let maskPx = null, mOx = 0, mOy = 0, mW = 0, mH = 0;
    if (aktywnaMaska && aktywnaMaskaCh) {
      mW = aktywnaMaska.right - aktywnaMaska.left;
      mH = aktywnaMaska.bottom - aktywnaMaska.top;
      mOx = aktywnaMaska.rel ? l.left + aktywnaMaska.left : aktywnaMaska.left;
      mOy = aktywnaMaska.rel ? l.top + aktywnaMaska.top : aktywnaMaska.top;
      if (mW > 0 && mH > 0 && mW <= MAX_BOK_PSD && mH <= MAX_BOK_PSD && mW * mH <= MAX_PIKSELI) {
        maskPx = await dekodujKanalWarstwy(u8, dv, aktywnaMaskaCh.off, aktywnaMaskaCh.len, mW, mH, depth, psb);
      }
    }
    const chA = mapCh.get(-1) || null;
    const tryb = PSD_TRYBY[l.blendKey] ?? 0;
    const xOd = Math.max(0, -l.left), yOd = Math.max(0, -l.top);
    const xDo = Math.min(lw, w - l.left), yDo = Math.min(lh, h - l.top);
    if (xOd >= xDo || yOd >= yDo) continue;

    // Budujemy maskę bazową, jeśli kolejna warstwa ma clipping===true
    const nastClip = i + 1 < ile && warstwy[i + 1].clipping;
    const nowaBaza = !l.clipping && nastClip ? new Uint8Array(w * h) : null;

    for (let py = yOd; py < yDo; py++) {
      const dy = l.top + py;
      for (let px = xOd; px < xDo; px++) {
        const dx = l.left + px;
        const si = py * lw + px;
        let a = chA ? chA[si] : 255;
        if (aktywnaMaska) {
          const mx = dx - mOx, my = dy - mOy;
          let mv = maskPx && mx >= 0 && mx < mW && my >= 0 && my < mH ? maskPx[my * mW + mx] : aktywnaMaska.defCol;
          if (aktywnaMaska.invert) mv = 255 - mv;
          if (aktywnaMaska.density < 255) mv = Math.round(mv + ((255 - mv) * (255 - aktywnaMaska.density)) / 255);
          a = Math.round((a * mv) / 255);
        }
        if (l.opacity < 255) a = Math.round((a * l.opacity) / 255);
        if (l.clipping && bazaClip) a = Math.round((a * bazaClip[dy * w + dx]) / 255);
        if (nowaBaza) nowaBaza[dy * w + dx] = a;
        if (a <= 0) continue;
        let r, g, b;
        if (mode === 3 && mapCh.has(0) && mapCh.has(1) && mapCh.has(2)) {
          r = mapCh.get(0)[si]; g = mapCh.get(1)[si]; b = mapCh.get(2)[si];
        } else if ((mode === 1 || mode === 8) && mapCh.has(0)) {
          r = g = b = mapCh.get(0)[si];
        } else if (mode === 4 && mapCh.has(0) && mapCh.has(1) && mapCh.has(2) && mapCh.has(3)) {
          const k = mapCh.get(3)[si] / 255;
          r = clamp255(mapCh.get(0)[si] * k); g = clamp255(mapCh.get(1)[si] * k); b = clamp255(mapCh.get(2)[si] * k);
        } else if (mode === 9 && mapCh.has(0) && mapCh.has(1) && mapCh.has(2)) {
          [r, g, b] = labNaRgb(mapCh.get(0)[si], mapCh.get(1)[si], mapCh.get(2)[si]);
        } else {
          continue;
        }
        zlozPiksel(out, (dy * w + dx) * 4, r, g, b, a, tryb);
      }
    }
    if (nowaBaza) bazaClip = nowaBaza;
  }
  return out;
}

export async function czytajPsd(wejscie) {
  const u8 = await naBajty(wejscie);
  if (u8.byteLength < 26) throw new Error('obrazy-zrodla: za krótki plik .psd');
  if (u8[0] !== 0x38 || u8[1] !== 0x42 || u8[2] !== 0x50 || u8[3] !== 0x53) {
    throw new Error('obrazy-zrodla: zły nagłówek .psd (oczekiwano 8BPS)');
  }
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const wersja = dv.getUint16(4, false);
  if (wersja !== 1 && wersja !== 2) throw new Error(`obrazy-zrodla: nieobsługiwana wersja .psd (${wersja})`);
  const psb = wersja === 2;
  const channels = dv.getUint16(12, false);
  const h = dv.getUint32(14, false);
  const w = dv.getUint32(18, false);
  const depth = dv.getUint16(22, false);
  const mode = dv.getUint16(24, false);

  if (!w || !h || w > MAX_BOK_PSD || h > MAX_BOK_PSD || w * h > MAX_PIKSELI) {
    throw new Error(`obrazy-zrodla: nieprawidłowy rozmiar .psd (${w} × ${h})`);
  }
  if (!channels || channels > 56) throw new Error(`obrazy-zrodla: nieprawidłowa liczba kanałów .psd (${channels})`);
  if (![1, 8, 16, 32].includes(depth)) throw new Error(`obrazy-zrodla: nieobsługiwana głębia .psd (${depth}-bit)`);

  let off = 26;
  // Sekcja 2: Color Mode Data
  if (off + 4 > u8.byteLength) throw new Error('obrazy-zrodla: ucięta sekcja Color Mode Data w .psd');
  const cmLen = dv.getUint32(off, false); off += 4;
  if (off + cmLen > u8.byteLength) throw new Error('obrazy-zrodla: ucięta paleta w .psd');
  const paletaIdx = mode === 2 && cmLen >= 768 ? u8.subarray(off, off + cmLen) : null;
  off += cmLen;

  // Sekcja 3: Image Resources (szukamy 0x0417 Transparency Index i 0x0421 hasRealMergedData)
  if (off + 4 > u8.byteLength) throw new Error('obrazy-zrodla: ucięta sekcja Image Resources w .psd');
  const irLen = dv.getUint32(off, false); off += 4;
  if (off + irLen > u8.byteLength) throw new Error('obrazy-zrodla: ucięte zasoby w .psd');
  const irEnd = off + irLen;
  let transpIdx = -1;
  let hasRealMergedData = true;
  {
    let p = off;
    while (p + 12 <= irEnd) {
      const sig = tdLatin.decode(u8.subarray(p, p + 4));
      if (sig !== '8BIM') break;
      const id = dv.getUint16(p + 4, false);
      const nLen = u8[p + 6];
      const nPad = (nLen + 1) + ((nLen + 1) & 1);
      const dOff = p + 6 + nPad;
      if (dOff + 4 > irEnd) break;
      const dLen = dv.getUint32(dOff, false);
      const pOff = dOff + 4;
      if (pOff + dLen > irEnd) break;
      if (id === 0x0417 && dLen >= 2) transpIdx = dv.getUint16(pOff, false);
      else if (id === 0x0421 && dLen >= 5) hasRealMergedData = u8[pOff + 4] !== 0;
      p = pOff + dLen + (dLen & 1);
    }
  }
  off = irEnd;

  // Sekcja 4: Layer and Mask Information
  const lmLenSize = psb ? 8 : 4;
  if (off + lmLenSize > u8.byteLength) throw new Error('obrazy-zrodla: ucięta sekcja warstw w .psd');
  const lmLen = psb ? czytajU64(dv, off) : dv.getUint32(off, false); off += lmLenSize;
  if (off + lmLen > u8.byteLength) throw new Error('obrazy-zrodla: ucięte dane warstw w .psd');
  const lmStart = off, lmEnd = off + lmLen;
  let layerCountRaw = 0;
  let layerInfoOff = 0, layerInfoLen = 0;
  if (lmLen >= lmLenSize) {
    const lInfoLen = psb ? czytajU64(dv, lmStart) : dv.getUint32(lmStart, false);
    if (lInfoLen >= 2 && lmStart + lmLenSize + lInfoLen <= lmEnd) {
      layerInfoOff = lmStart + lmLenSize;
      layerInfoLen = lInfoLen;
      layerCountRaw = dv.getInt16(layerInfoOff, false);
    } else if (lInfoLen === 0) {
      // Pliki 16/32-bit potrafią trzymać warstwy w Global Additional Layer Info (Lr16 / Lr32)
      let gp = lmStart + lmLenSize;
      if (gp + 4 <= lmEnd) gp += 4 + dv.getUint32(gp, false); // Global Layer Mask Info
      while (gp + 12 <= lmEnd) {
        const gSig = tdLatin.decode(u8.subarray(gp, gp + 4));
        if (gSig !== '8BIM' && gSig !== '8B64') break;
        const key = tdLatin.decode(u8.subarray(gp + 4, gp + 8));
        const d64 = psb && (key === 'Lr16' || key === 'Lr32' || key === 'LMsk' || key === 'Layr');
        const gLen = d64 ? czytajU64(dv, gp + 8) : dv.getUint32(gp + 8, false);
        const gData = gp + (d64 ? 16 : 12);
        if ((key === 'Lr16' || key === 'Lr32') && gLen >= 2 && gData + gLen <= lmEnd) {
          layerInfoOff = gData; layerInfoLen = gLen; layerCountRaw = dv.getInt16(gData, false);
          break;
        }
        gp = gData + gLen + (gLen & 1);
        if (gp + 6 <= lmEnd) {
          const nxt = tdLatin.decode(u8.subarray(gp, gp + 4));
          if (nxt !== '8BIM' && nxt !== '8B64') {
            const nxt4 = tdLatin.decode(u8.subarray(gp + 2, gp + 6));
            if (nxt4 === '8BIM' || nxt4 === '8B64') gp += 2;
          }
        }
      }
    }
  }
  off = lmEnd;

  const hasMergedAlpha = layerCountRaw < 0;
  const maSekcje5 = off + 2 <= u8.byteLength;

  // Ścieżka 1: złożony obraz z sekcji 5 (Image Data), gdy Photoshop zapisał prawdziwy composite
  if (hasRealMergedData && maSekcje5) {
    const comp = dv.getUint16(off, false); off += 2;
    const rb = depth === 1 ? Math.ceil(w / 8) : w * (depth >> 3);
    const potrzeba = rb * h;
    const ileK = Math.min(channels, mode === 4 ? 5 : mode === 3 || mode === 9 ? 4 : 2);
    const plaszczyzny = [];

    if (comp === 0) {
      for (let c = 0; c < ileK; c++) {
        if (off + potrzeba > u8.byteLength) throw new Error('obrazy-zrodla: ucięte dane pikseli Raw w .psd');
        plaszczyzny.push(na8BitKanal(u8.subarray(off, off + potrzeba), w, h, depth));
        off += potrzeba;
      }
    } else if (comp === 1) {
      const rowStep = psb ? 4 : 2;
      const totalRows = channels * h;
      if (off + totalRows * rowStep > u8.byteLength) throw new Error('obrazy-zrodla: ucięta tablica wierszy RLE w .psd');
      const dlugosci = new Uint32Array(totalRows);
      for (let i = 0; i < totalRows; i++) {
        dlugosci[i] = psb ? dv.getUint32(off, false) : dv.getUint16(off, false);
        off += rowStep;
      }
      for (let c = 0; c < channels; c++) {
        if (c < ileK) {
          const raw = new Uint8Array(potrzeba);
          for (let y = 0; y < h; y++) {
            const rl = dlugosci[c * h + y];
            const rEnd = Math.min(u8.byteLength, off + rl);
            rozpakujPackBitsWiersz(u8, off, rEnd, raw, y * rb, rb);
            off = rEnd;
          }
          plaszczyzny.push(na8BitKanal(raw, w, h, depth));
        } else {
          for (let y = 0; y < h; y++) off += dlugosci[c * h + y];
        }
      }
    } else {
      throw new Error(`obrazy-zrodla: nieobsługiwana kompresja obrazu w .psd (${comp})`);
    }

    const rgba = zlozPlaszczyznyNaRgba(plaszczyzny, w, h, mode, paletaIdx, transpIdx, hasMergedAlpha);
    if (hasMergedAlpha) odmatujBielJesliPhotoshop(rgba);
    return { format: 'psd', w, h, klatki: [{ d: rgba, czas: 100 }], zWarstw: false };
  }

  // Ścieżka 2: plik bez „Maximize Compatibility” (0x0421 === 0) lub brak sekcji 5 → składamy z warstw sekcji 4
  if (layerInfoLen > 0) {
    const rgba = await zlozZWarstwPsd(u8, dv, layerInfoOff, layerInfoLen, w, h, depth, mode, psb);
    if (rgba) return { format: 'psd', w, h, klatki: [{ d: rgba, czas: 100 }], zWarstw: true };
  }
  throw new Error('obrazy-zrodla: w tym pliku .psd brak złożonego obrazu i czytelnych warstw');
}

export async function czytajObraz(wejscie) {
  const u8 = await naBajty(wejscie);
  const fmt = rozpoznajFormat(u8);
  if (fmt === 'aseprite') return czytajAseprite(u8);
  if (fmt === 'psd') return czytajPsd(u8);
  throw new Error('obrazy-zrodla: nieznany format (obsługiwane są .aseprite/.ase i .psd/.psb)');
}
