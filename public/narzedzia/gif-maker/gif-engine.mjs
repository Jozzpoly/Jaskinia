import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc/index.js';

export const GIF_TRANSPARENT_INDEX = 255;
const SAMPLE_EDGE = 64;
const MAX_PALETTE_SAMPLES = 64;
const MAX_OUTPUT_PIXELS = 16_777_216;

export function frameDelayCentiseconds(index, fps) {
  if (!Number.isInteger(index) || index < 0) throw new RangeError('index must be a non-negative integer');
  if (!Number.isFinite(fps) || fps < 1 || fps > 60) throw new RangeError('fps must be between 1 and 60');
  const start = Math.round(index * 100 / fps);
  const end = Math.round((index + 1) * 100 / fps);
  return Math.max(1, end - start);
}

export function buildExportSequence(frames, mode = 'loop') {
  if (!Array.isArray(frames)) throw new TypeError('frames must be an array');
  if (mode === 'reverse') return [...frames].reverse();
  if (mode === 'pingpong') {
    if (frames.length < 3) return [...frames];
    return [...frames, ...frames.slice(1, -1).reverse()];
  }
  if (mode === 'loop') return [...frames];
  throw new RangeError('Unsupported sequence mode');
}

function clampByte(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

function isTransparent(data, pixelIndex, threshold) {
  return data[pixelIndex * 4 + 3] <= threshold;
}

export function createPaletteFromSamples(sampleFrames, transparent = false, alphaThreshold = 127) {
  if (!Array.isArray(sampleFrames)) throw new TypeError('sampleFrames must be an array');

  let total = 0;
  for (const sample of sampleFrames) total += sample.length;

  const opaque = new Uint8Array(total);
  let cursor = 0;
  for (const sample of sampleFrames) {
    for (let offset = 0; offset < sample.length; offset += 4) {
      if (transparent && sample[offset + 3] <= alphaThreshold) continue;
      opaque[cursor++] = sample[offset];
      opaque[cursor++] = sample[offset + 1];
      opaque[cursor++] = sample[offset + 2];
      opaque[cursor++] = 255;
    }
  }

  const paletteInput = cursor === 0
    ? new Uint8Array([0, 0, 0, 255])
    : opaque.subarray(0, cursor);

  const palette = quantize(paletteInput, transparent ? 255 : 256, { format: 'rgb565' });
  if (!palette.length) palette.push([0, 0, 0]);

  if (transparent) {
    // gifenc pads its color table to the next power of two. At least 129
    // palette entries are required for slot 255 to exist in a 256-entry table.
    while (palette.length < 255) palette.push([...palette[palette.length - 1]]);
  }
  return palette;
}

function distinctPalette(palette) {
  const colors = [];
  const seen = new Set();
  for (const color of palette) {
    const key = color[0] + ',' + color[1] + ',' + color[2];
    if (seen.has(key)) continue;
    seen.add(key);
    colors.push(color);
  }
  return colors;
}

export function createColorLookup(palette) {
  // 256: GIF bez przezroczystości ma pełną tablicę kolorów (15 XII: tu padał każdy eksport bez przezroczystości z ditheringiem)
  if (!Array.isArray(palette) || palette.length < 1 || palette.length > 256) {
    throw new RangeError('palette must contain between 1 and 256 opaque colors');
  }
  const activeColors = distinctPalette(palette);
  const lookup = new Uint8Array(65_536);

  for (let key = 0; key < 65_536; key++) {
    const r5 = (key >> 11) & 31;
    const g6 = (key >> 5) & 63;
    const b5 = key & 31;
    const r = Math.round(r5 * 255 / 31);
    const g = Math.round(g6 * 255 / 63);
    const b = Math.round(b5 * 255 / 31);
    let bestIndex = 0;
    let bestDistance = Infinity;

    for (let i = 0; i < activeColors.length; i++) {
      const color = activeColors[i];
      const dr = r - color[0];
      const dg = g - color[1];
      const db = b - color[2];
      const distance = dr * dr + dg * dg + db * db;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestIndex = i;
        if (distance === 0) break;
      }
    }
    lookup[key] = bestIndex;
  }
  return lookup;
}

function addError(buffer, index, error, weight, eligible) {
  if (eligible) buffer[index] += error * weight / 16;
}

export function mapPixelsToPalette(rgba, width, height, palette, options = {}) {
  const {
    dither = true,
    transparent = false,
    alphaThreshold = 127,
    lookup = null,
  } = options;

  if (!(rgba instanceof Uint8Array) && !(rgba instanceof Uint8ClampedArray)) {
    throw new TypeError('rgba must be a Uint8Array or Uint8ClampedArray');
  }
  if (rgba.length !== width * height * 4) throw new RangeError('rgba length does not match dimensions');

  // The encoder palette is padded for GIF's 256-slot global table. Color
  // mapping only needs real colors: repeating the final palette entry up to
  // slot 254 would multiply per-pixel search work without changing the result.
  const activePalette = distinctPalette(palette);
  const indices = dither
    ? new Uint8Array(width * height)
    : applyPalette(rgba, activePalette, 'rgb565');

  if (!dither) {
    if (transparent) {
      for (let i = 0, pixel = 0; pixel < indices.length; pixel++, i += 4) {
        if (rgba[i + 3] <= alphaThreshold) indices[pixel] = GIF_TRANSPARENT_INDEX;
      }
    }
    return indices;
  }

  const table = lookup || createColorLookup(palette);
  const currentR = new Float32Array(width + 2);
  const currentG = new Float32Array(width + 2);
  const currentB = new Float32Array(width + 2);
  let nextR = new Float32Array(width + 2);
  let nextG = new Float32Array(width + 2);
  let nextB = new Float32Array(width + 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x;
      const offset = pixel * 4;
      const errorSlot = x + 1;

      if (transparent && rgba[offset + 3] <= alphaThreshold) {
        indices[pixel] = GIF_TRANSPARENT_INDEX;
        currentR[errorSlot] = 0;
        currentG[errorSlot] = 0;
        currentB[errorSlot] = 0;
        continue;
      }

      const r = clampByte(rgba[offset] + currentR[errorSlot]);
      const g = clampByte(rgba[offset + 1] + currentG[errorSlot]);
      const b = clampByte(rgba[offset + 2] + currentB[errorSlot]);
      const key = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
      const paletteIndex = table[key];
      indices[pixel] = paletteIndex;

      const color = palette[paletteIndex];
      const er = r - color[0];
      const eg = g - color[1];
      const eb = b - color[2];

      const hasRight = x + 1 < width && (!transparent || !isTransparent(rgba, pixel + 1, alphaThreshold));
      const hasDownLeft = y + 1 < height && x > 0 && (!transparent || !isTransparent(rgba, pixel + width - 1, alphaThreshold));
      const hasDown = y + 1 < height && (!transparent || !isTransparent(rgba, pixel + width, alphaThreshold));
      const hasDownRight = y + 1 < height && x + 1 < width && (!transparent || !isTransparent(rgba, pixel + width + 1, alphaThreshold));

      addError(currentR, errorSlot + 1, er, 7, hasRight);
      addError(currentG, errorSlot + 1, eg, 7, hasRight);
      addError(currentB, errorSlot + 1, eb, 7, hasRight);

      addError(nextR, errorSlot - 1, er, 3, hasDownLeft);
      addError(nextG, errorSlot - 1, eg, 3, hasDownLeft);
      addError(nextB, errorSlot - 1, eb, 3, hasDownLeft);

      addError(nextR, errorSlot, er, 5, hasDown);
      addError(nextG, errorSlot, eg, 5, hasDown);
      addError(nextB, errorSlot, eb, 5, hasDown);

      addError(nextR, errorSlot + 1, er, 1, hasDownRight);
      addError(nextG, errorSlot + 1, eg, 1, hasDownRight);
      addError(nextB, errorSlot + 1, eb, 1, hasDownRight);
    }

    currentR.set(nextR);
    currentG.set(nextG);
    currentB.set(nextB);
    nextR.fill(0);
    nextG.fill(0);
    nextB.fill(0);
  }

  return indices;
}

function drawImageFitted(context, bitmap, width, height, settings) {
  context.clearRect(0, 0, width, height);
  if (!settings.transparent) {
    context.fillStyle = settings.background || '#ffffff';
    context.fillRect(0, 0, width, height);
  }

  if (settings.fit === 'stretch') {
    context.drawImage(bitmap, 0, 0, width, height);
    return;
  }

  const contain = settings.fit !== 'cover';
  const scale = contain
    ? Math.min(width / bitmap.width, height / bitmap.height)
    : Math.max(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;
  context.drawImage(bitmap, x, y, drawWidth, drawHeight);
}

function checkCancelled(isCancelled) {
  if (isCancelled?.()) {
    const error = new Error('Eksport został anulowany.');
    error.name = 'AbortError';
    throw error;
  }
}

function report(progress, stage, current, total, message) {
  progress?.({ stage, current, total, message });
}

export async function encodeGif(files, settings = {}, hooks = {}) {
  const { createCanvas, progress, isCancelled } = hooks;
  if (typeof createCanvas !== 'function') throw new TypeError('createCanvas hook is required');
  if (!Array.isArray(files) || files.length < 1) throw new RangeError('Dodaj przynajmniej jeden plik PNG.');

  const fps = Math.max(1, Math.min(60, Math.round(Number(settings.fps) || 24)));
  const transparent = Boolean(settings.transparent);
  const alphaThreshold = Math.max(0, Math.min(255, Math.round(Number(settings.alphaThreshold ?? 127))));
  const scale = Math.max(0.1, Math.min(1, Number(settings.scale) || 1));
  const firstBitmap = await createImageBitmap(files[0]);
  const width = Math.max(1, Math.round(firstBitmap.width * scale));
  const height = Math.max(1, Math.round(firstBitmap.height * scale));
  firstBitmap.close?.();

  if (width > 65_535 || height > 65_535) throw new RangeError('GIF nie obsługuje tak dużego wymiaru obrazu.');
  if (width * height > MAX_OUTPUT_PIXELS) {
    throw new RangeError('Wyjściowy obraz przekracza 16 megapikseli. Zmniejsz skalę eksportu.');
  }

  const sampleCanvas = createCanvas(SAMPLE_EDGE, SAMPLE_EDGE);
  const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
  const samples = [];
  const visible = new Uint8Array(SAMPLE_EDGE * SAMPLE_EDGE * 4);
  const sampleCount = Math.min(files.length, MAX_PALETTE_SAMPLES);
  const sampleIndices = new Set(
    Array.from({ length: sampleCount }, (_, index) =>
      sampleCount === 1 ? 0 : Math.round(index * (files.length - 1) / (sampleCount - 1)),
    ),
  );

  report(progress, 'palette', 0, sampleCount, 'Zbieram próbki kolorów…');
  let sampled = 0;
  for (let i = 0; i < files.length; i++) {
    if (!sampleIndices.has(i)) continue;
    checkCancelled(isCancelled);
    const bitmap = await createImageBitmap(files[i]);
    try {
      drawImageFitted(sampleContext, bitmap, SAMPLE_EDGE, SAMPLE_EDGE, settings);
      const pixels = sampleContext.getImageData(0, 0, SAMPLE_EDGE, SAMPLE_EDGE).data;
      let used = 0;
      for (let offset = 0; offset < pixels.length; offset += 4) {
        if (transparent && pixels[offset + 3] <= alphaThreshold) continue;
        visible[used++] = pixels[offset];
        visible[used++] = pixels[offset + 1];
        visible[used++] = pixels[offset + 2];
        visible[used++] = 255;
      }
      if (used > 0) samples.push(visible.slice(0, used));
    } finally {
      bitmap.close?.();
    }
    sampled++;
    report(progress, 'palette', sampled, sampleCount, 'Próbki kolorów: ' + sampled + '/' + sampleCount);
  }
  checkCancelled(isCancelled);

  const palette = createPaletteFromSamples(samples, transparent, alphaThreshold);
  const colorLookup = settings.dither ? createColorLookup(palette) : null;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Nie można utworzyć kontekstu Canvas 2D.');

  const gif = GIFEncoder({ initialCapacity: Math.max(65_536, width * height / 2) });
  report(progress, 'encode', 0, files.length, 'Koduję klatki…');

  for (let i = 0; i < files.length; i++) {
    checkCancelled(isCancelled);
    const bitmap = await createImageBitmap(files[i]);
    let rgba;
    try {
      drawImageFitted(context, bitmap, width, height, settings);
      rgba = context.getImageData(0, 0, width, height).data;
    } finally {
      bitmap.close?.();
    }

    const indices = mapPixelsToPalette(rgba, width, height, palette, {
      dither: Boolean(settings.dither),
      transparent,
      alphaThreshold,
      lookup: colorLookup,
    });
    const delay = frameDelayCentiseconds(i, fps) * 10;
    gif.writeFrame(indices, width, height, {
      palette: i === 0 ? palette : undefined,
      transparent,
      transparentIndex: transparent ? GIF_TRANSPARENT_INDEX : 0,
      delay,
      repeat: i === 0 && settings.loop === false ? -1 : 0,
      dispose: transparent ? 2 : 1,
      backgroundColorIndex: transparent ? GIF_TRANSPARENT_INDEX : 0,
      colorDepth: 8,
    });
    report(progress, 'encode', i + 1, files.length, 'Koduję klatkę ' + (i + 1) + '/' + files.length);
  }

  checkCancelled(isCancelled);
  gif.finish();
  const output = gif.bytesView();
  if (!output.length) throw new Error('Enkoder nie zwrócił pliku GIF.');
  return new Blob([output], { type: 'image/gif' });
}
