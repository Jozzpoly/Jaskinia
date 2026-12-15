import { GIFEncoder, quantize, applyPalette } from './vendor/gifenc/index.js';
import createStream from './vendor/gifenc/stream.js';

export const GIF_TRANSPARENT_INDEX = 255;
const SAMPLE_EDGE = 64;
const MAX_PALETTE_SAMPLES = 64;
const MAX_OUTPUT_PIXELS = 16_777_216;

// Tryby jakości. `dotychczas` to pierwotny koder: jedna paleta na cały plik, każda klatka w całości.
// `ladna` i `lekka` dają każdej klatce własną paletę, zapisują tylko to, co się ruszyło, i pozwalają odejść od
// najbliższego koloru o kilka poziomów (z 255), jeśli dzięki temu powtórzy się dłuższy kawałek, który już stoi w pliku.
// Liczby dobrane pomiarem na prawdziwych renderach: proby/gif-jakosc/pomiar.mjs.
export const GIF_QUALITIES = Object.freeze(['ladna', 'lekka', 'dotychczas']);
const QUALITY_SETTINGS = {
  ladna: {
    colors: 256,
    smooth: 1, contrast: 0.05, texture: 2, // ile poziomów wolno odejść: w gładkim miejscu, w fakturze (część kontrastu), najwyżej
    price: 6,                              // ile dozwolonych błędów piksela jest wart jeden kod mniej w pliku
    diffusion: 0.5,                        // jaka część błędu wiersza wraca w następnym
    smoothing: 0,                          // o ile wolno wygładzić ziarno renderu
    grainy: 0.4,                           // o ile luźniej, gdy render jest ziarnisty (część zmierzonego ziarna)
    still: 0.75, stillPeak: 8,             // kwadrat stoi: średnia zmiana i największa zmiana piksela
  },
  lekka: {
    colors: 224,
    smooth: 1.25, contrast: 0.45, texture: 20,
    price: 6,
    diffusion: 0,
    smoothing: 2,
    grainy: 0.6,
    still: 1.25, stillPeak: 12,
  },
};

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
  // 255 z miejscem na przezroczystość, 256 bez niej: oba mieszczą się w Uint8Array.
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
  if (typeof hooks.createCanvas !== 'function') throw new TypeError('createCanvas hook is required');
  if (!Array.isArray(files) || files.length < 1) throw new RangeError('Dodaj przynajmniej jeden plik PNG.');
  const quality = settings.jakosc ?? 'ladna';
  if (!GIF_QUALITIES.includes(quality)) throw new RangeError('Nieznana jakość GIF-a: ' + quality);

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

  const job = { width, height, fps, transparent, alphaThreshold };
  return quality === 'dotychczas'
    ? encodeWithSharedPalette(files, settings, hooks, job)
    : encodeWithFramePalettes(files, settings, hooks, job, QUALITY_SETTINGS[quality]);
}

async function encodeWithSharedPalette(files, settings, hooks, job) {
  const { createCanvas, progress, isCancelled } = hooks;
  const { width, height, fps, transparent, alphaThreshold } = job;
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


// ---------------------------------------------------------------------------------------------------------
// Tryby `ladna` i `lekka`: paleta osobna dla każdej klatki, zapis tylko tego, co się zmieniło, LZW z tolerancją.
// ---------------------------------------------------------------------------------------------------------

const BLOCK = 4;                 // ruch i faktura liczone w kwadratach 4x4
const CALM = 6;                  // rozstęp zieleni w kwadracie, do którego miejsce jest gładkie...
const SWING = 24;                // ...i o ile większy ma pełna faktura
const GRAIN_LIMIT = 16;          // mocniejszego ziarna nie wygładzamy dalej, bo zniknąłby obraz
const BUSY_WEIGHT = 0.35;        // udział pikseli faktury w palecie: w gładkim niebie oko widzi każdy brakujący odcień
const CROWD = 0.9;               // rzadkie kolory liczą się trochę mocniej: wielkie tło nie zabiera odcieni małym rzeczom
const PALETTE_SAMPLES = 300_000; // ile mniej więcej pikseli klatki buduje paletę
const PALETTE_ROUNDS = 3;
const FAR = 4096;                // współrzędne koloru "przezroczysty": dalej niż jakakolwiek tolerancja
const LZW_LIMIT = 4096;
const SEARCH_BUDGET = 200;       // ile ślepych zaułków słownika wolno odwiedzić, szukając jednej frazy

async function encodeWithFramePalettes(files, settings, hooks, job, quality) {
  const { createCanvas, progress, isCancelled } = hooks;
  const { width, height, fps, transparent, alphaThreshold } = job;
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Nie można utworzyć kontekstu Canvas 2D.');

  const encoder = createFrameEncoder({
    width, height, transparent, alphaThreshold, quality,
    frameCount: files.length,
    loop: settings.loop !== false,
    diffusion: settings.dither ? quality.diffusion : 0,
  });
  const load = async (index) => {
    checkCancelled(isCancelled);
    const bitmap = await createImageBitmap(files[index]);
    try {
      drawImageFitted(context, bitmap, width, height, settings);
      return context.getImageData(0, 0, width, height).data;
    } finally {
      bitmap.close?.();
    }
  };

  reportShare(progress, 0, files.length, 'Koduję klatki…');
  let current = await load(0);
  for (let i = 0; i < files.length; i++) {
    const isLast = i + 1 === files.length;
    // Przy przezroczystości klatka musi wiedzieć, czy następna odsłania coś, co ta zamalowała.
    const following = transparent && !isLast ? await load(i + 1) : null;
    encoder.addFrame(current, frameDelayCentiseconds(i, fps), following);
    reportShare(progress, i + 1, files.length, 'Koduję klatkę ' + (i + 1) + '/' + files.length);
    if (!isLast) current = following || await load(i + 1);
  }
  checkCancelled(isCancelled);
  return new Blob([encoder.finish()], { type: 'image/gif' });
}

// Okno rysuje etap `palette` jako pierwsze 40% paska, a `encode` jako resztę. Tu jest jeden przebieg,
// więc dzielimy go w tym samym miejscu i pasek idzie równo od zera.
function reportShare(progress, done, total, message) {
  const share = done / total;
  if (share <= 0.4) report(progress, 'palette', share, 0.4, message);
  else report(progress, 'encode', share - 0.4, 0.6, message);
}

function createFrameEncoder({ width, height, transparent, alphaThreshold, quality, frameCount, loop, diffusion }) {
  const pixelCount = width * height;
  const out = createStream(Math.max(65_536, pixelCount >> 1));
  const blocksX = Math.ceil(width / BLOCK);
  const blocksY = Math.ceil(height / BLOCK);
  const tolerance = new Float32Array(blocksX * blocksY);
  const weight = new Float32Array(blocksX * blocksY);
  const still = new Uint8Array(blocksX * blocksY);
  const range = new Uint8Array(blocksX * blocksY);
  const ranges = new Int32Array(256);
  // Kolor źródła w chwili, gdy piksel był ostatnio zapisany (0 = nic tam nie ma). Porównujemy z nim, a nie
  // z poprzednią klatką, żeby powolna zmiana nie uzbierała się niezauważona.
  const written = frameCount > 1 ? new Uint32Array(pixelCount) : null;
  const buildPalette = createPaletteBuilder(width, blocksX);
  const writePixels = createPixelWriter(out, width, height, blocksX);
  let index = 0;
  let blank = true;         // na ekranie nic nie ma: pierwsza klatka albo poprzednia po sobie posprzątała
  let firstHasHoles = false;

  // Dla każdego kwadratu: ile wolno zgubić, ile waży w palecie i czy stoi. Zwraca prostokąt do zapisania.
  function analyse(rgba, wholeSubject) {
    let left = width, top = height, right = 0, bottom = 0, holes = false;
    const drawn = written, compare = !blank, peak = quality.stillPeak;
    let filled = 0;
    ranges.fill(0);
    for (let by = 0; by < blocksY; by++) {
      const y0 = by * BLOCK, y1 = Math.min(height, y0 + BLOCK);
      for (let bx = 0; bx < blocksX; bx++) {
        const x0 = bx * BLOCK, x1 = Math.min(width, x0 + BLOCK);
        let low = 255, high = 0, opaque = 0, moved = false, sumR = 0, sumG = 0, sumB = 0;
        for (let y = y0; y < y1; y++) {
          for (let x = x0, pixel = y * width + x0, o = pixel * 4; x < x1; x++, pixel++, o += 4) {
            if (transparent && rgba[o + 3] <= alphaThreshold) {
              holes = true;
              continue;
            }
            const g = rgba[o + 1];
            if (g < low) low = g;
            if (g > high) high = g;
            opaque++;
            if (!compare || moved) continue;
            const before = drawn[pixel];
            if (before === 0) { moved = true; continue; }
            const dr = rgba[o] - ((before >> 16) & 255);
            const dg = g - ((before >> 8) & 255);
            const db = rgba[o + 2] - (before & 255);
            if (dr > peak || dr < -peak || dg > peak || dg < -peak || db > peak || db < -peak) { moved = true; continue; }
            sumR += dr;
            sumG += dg;
            sumB += db;
          }
        }
        const block = by * blocksX + bx;
        const drift = quality.still * opaque;
        range[block] = high > low ? high - low : 0;
        const stays = opaque === 0 || (!blank && !moved
          && sumR <= drift && sumR >= -drift && sumG <= drift && sumG >= -drift && sumB <= drift && sumB >= -drift);
        still[block] = stays ? 1 : 0;
        if (opaque === 0) continue;
        ranges[range[block]]++;
        filled++;
        if (stays && !wholeSubject) continue;
        if (x0 < left) left = x0;
        if (x1 > right) right = x1;
        if (y0 < top) top = y0;
        if (y1 > bottom) bottom = y1;
      }
    }
    const grain = measureGrain(filled);
    const calm = Math.max(CALM, grain * 1.75); // tyle ma dziewięć na dziesięć kwadratów samego szumu
    weigh(calm, grain);
    return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top), holes, calm, grain };
  }

  // Ziarno renderu: kontrast, jaki mają nawet najspokojniejsze kwadraty. Szum poznajemy po tym, że jest wszędzie podobny:
  // kwadrat spokojniejszy od 95% i spokojniejszy od 75% różnią się najwyżej o połowę, w liściach ponad dwa razy.
  function measureGrain(filled) {
    const calmest = (share) => {
      let level = 0;
      for (let seen = ranges[0]; seen < filled * share && level < 255; seen += ranges[level]) level++;
      return level;
    };
    return calmest(0.25) <= calmest(0.05) * 1.7 + 1 ? Math.min(GRAIN_LIMIT, calmest(0.1)) : 0;
  }

  // Faktura ukrywa błąd, samotna krawędź na gładkim tle go odsłania. Dlatego liczy się najmniejszy z trzech kontrastów:
  // własny, większy z sąsiadów poziomych i większy z pionowych.
  function weigh(calm, grain) {
    const { contrast, texture } = quality;
    const smooth = Math.max(quality.smooth, grain * quality.grainy);
    for (let by = 0, block = 0; by < blocksY; by++) {
      for (let bx = 0; bx < blocksX; bx++, block++) {
        const own = range[block];
        const across = Math.max(bx > 0 ? range[block - 1] : own, bx + 1 < blocksX ? range[block + 1] : own);
        const along = Math.max(by > 0 ? range[block - blocksX] : own, by + 1 < blocksY ? range[block + blocksX] : own);
        const busy = Math.min(own, across, along);
        tolerance[block] = Math.max(smooth, Math.min(texture, busy * contrast));
        weight[block] = 1 - (1 - BUSY_WEIGHT) * Math.max(0, Math.min(1, (busy - calm) / SWING));
      }
    }
  }

  // GIF nie umie skasować pojedynczego piksela: odsłonięcie tła wymaga wyczyszczenia całego prostokąta klatki.
  function uncovers(rgba, following) {
    for (let alpha = 3; alpha < rgba.length; alpha += 4) {
      if (following[alpha] <= alphaThreshold && rgba[alpha] > alphaThreshold) return true;
    }
    return false;
  }

  return {
    addFrame(rgba, delay, following) {
      const first = index === 0;
      const last = index === frameCount - 1;
      const clearAfter = following ? uncovers(rgba, following) : last && !first && firstHasHoles;
      let area = analyse(rgba, clearAfter);
      const { calm, grain } = area;
      if (first) {
        firstHasHoles = area.holes;
        area = { left: 0, top: 0, width, height };
      }
      const empty = area.width === 0 || area.height === 0;
      if (empty) area = { left: 0, top: 0, width: 1, height: 1 };

      const needsHoles = !first || firstHasHoles;
      const palette = empty
        ? { r: [0], g: [0], b: [0], size: 1 }
        : buildPalette(rgba, area, { still, weight, limit: Math.min(quality.colors, needsHoles ? 255 : 256), transparent, alphaThreshold });
      let bits = 1;
      while ((1 << bits) < palette.size + (needsHoles ? 1 : 0)) bits++;
      // Pierwsza klatka z przezroczystością trzyma umowę narzędzia: przezroczysty jest indeks 255.
      if (first && needsHoles) bits = 8;
      const hole = needsHoles ? (1 << bits) - 1 : -1;

      if (first) writeScreenHeader(out, width, height, bits, palette, hole, loop);
      writeFrameHeader(out, area, { delay, clearAfter, hole, bits, palette: first ? null : palette });
      writePixels(rgba, area, {
        palette, hole, bits, still, range, calm, tolerance, diffusion, written, transparent, alphaThreshold,
        price: quality.price,
        smoothing: quality.smoothing && Math.max(quality.smoothing, grain >> 1),
      });

      blank = clearAfter;
      if (clearAfter) written.fill(0);
      index++;
    },
    finish() {
      out.writeByte(0x3b);
      return out.bytesView();
    },
  };
}

function writeShort(out, value) {
  out.writeByte(value & 255);
  out.writeByte((value >> 8) & 255);
}

function writeColorTable(out, palette, bits) {
  for (let i = 0; i < 1 << bits; i++) {
    out.writeByte(i < palette.size ? palette.r[i] : 0);
    out.writeByte(i < palette.size ? palette.g[i] : 0);
    out.writeByte(i < palette.size ? palette.b[i] : 0);
  }
}

function writeScreenHeader(out, width, height, bits, palette, hole, loop) {
  for (const char of 'GIF89a') out.writeByte(char.charCodeAt(0));
  writeShort(out, width);
  writeShort(out, height);
  out.writeByte(0x80 | (7 << 4) | (bits - 1));
  out.writeByte(hole < 0 ? 0 : hole);
  out.writeByte(0);
  writeColorTable(out, palette, bits);
  if (!loop) return;
  out.writeBytes([0x21, 0xff, 11]);
  for (const char of 'NETSCAPE2.0') out.writeByte(char.charCodeAt(0));
  out.writeBytes([3, 1, 0, 0, 0]);
}

function writeFrameHeader(out, area, { delay, clearAfter, hole, bits, palette }) {
  out.writeBytes([0x21, 0xf9, 4, ((clearAfter ? 2 : 1) << 2) | (hole < 0 ? 0 : 1)]);
  writeShort(out, delay);
  out.writeByte(hole < 0 ? 0 : hole);
  out.writeByte(0);
  out.writeByte(0x2c);
  writeShort(out, area.left);
  writeShort(out, area.top);
  writeShort(out, area.width);
  writeShort(out, area.height);
  out.writeByte(palette ? 0x80 | (bits - 1) : 0);
  if (palette) writeColorTable(out, palette, bits);
}

// Paleta klatki: najwyżej `limit` kolorów z pikseli, które naprawdę zapiszemy. Gdy kolorów jest tyle albo mniej,
// wchodzą co do jednego. Inaczej: histogram 6 bitów na kanał, podział najgorszej grupy wzdłuż jej najdłuższej osi,
// potem kilka rund k-średnich.
function createPaletteBuilder(width, blocksX) {
  const slots = new Int32Array(1 << 18);
  const seen = new Int32Array(1024);

  function exact(rgba, area, options) {
    const { still, limit, transparent, alphaThreshold } = options;
    const colors = [];
    seen.fill(0);
    for (let y = area.top; y < area.top + area.height; y++) {
      const row = (y >> 2) * blocksX;
      for (let x = area.left, o = (y * width + x) * 4; x < area.left + area.width; x++, o += 4) {
        if (still[row + (x >> 2)] || (transparent && rgba[o + 3] <= alphaThreshold)) continue;
        const key = ((rgba[o] << 16) | (rgba[o + 1] << 8) | rgba[o + 2]) + 1;
        let at = Math.imul(key, 0x9e3779b1) >>> 22;
        while (seen[at] !== 0 && seen[at] !== key) at = (at + 1) & 1023;
        if (seen[at] === key) continue;
        if (colors.length === limit) return null;
        seen[at] = key;
        colors.push(key - 1);
      }
    }
    if (!colors.length) colors.push(0);
    return toPalette(colors.map((color) => [color >> 16, (color >> 8) & 255, color & 255]));
  }

  function histogram(rgba, area, options) {
    const { still, weight, transparent, alphaThreshold } = options;
    const step = Math.max(1, Math.round(Math.sqrt(area.width * area.height / PALETTE_SAMPLES)));
    const keys = [], count = [], red = [], green = [], blue = [];
    for (let y = area.top, line = 0; y < area.top + area.height; y += step, line++) {
      const row = (y >> 2) * blocksX;
      for (let x = area.left + (step > 1 && (line & 1) ? step >> 1 : 0); x < area.left + area.width; x += step) {
        const block = row + (x >> 2);
        const o = (y * width + x) * 4;
        if (still[block] || (transparent && rgba[o + 3] <= alphaThreshold)) continue;
        const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2], w = weight[block];
        const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
        let slot = slots[key];
        if (slot === 0) {
          keys.push(key);
          count.push(0);
          red.push(0);
          green.push(0);
          blue.push(0);
          slot = slots[key] = keys.length;
        }
        slot--;
        count[slot] += w;
        red[slot] += w * r;
        green[slot] += w * g;
        blue[slot] += w * b;
      }
    }
    const size = keys.length;
    const bins = { size, count: Float64Array.from(count), r: new Float64Array(size), g: new Float64Array(size), b: new Float64Array(size) };
    for (let i = 0; i < size; i++) {
      slots[keys[i]] = 0;
      bins.r[i] = red[i] / count[i];
      bins.g[i] = green[i] / count[i];
      bins.b[i] = blue[i] / count[i];
      bins.count[i] = Math.pow(count[i], CROWD);
    }
    return bins;
  }

  return (rgba, area, options) => {
    const palette = exact(rgba, area, options);
    if (palette) return palette;
    const bins = histogram(rgba, area, options);
    return refine(bins, split(bins, options.limit));
  };
}

// Uporządkowana po zieleni: na tym opiera się szukanie najbliższego koloru.
function toPalette(colors) {
  colors.sort((a, b) => a[1] - b[1] || a[0] - b[0] || a[2] - b[2]);
  return { size: colors.length, r: colors.map((c) => c[0]), g: colors.map((c) => c[1]), b: colors.map((c) => c[2]) };
}

function split(bins, limit) {
  const { size, count, r, g, b } = bins;
  const order = new Int32Array(size);
  for (let i = 0; i < size; i++) order[i] = i;

  const measure = (from, to) => {
    let total = 0, R = 0, G = 0, B = 0;
    for (let k = from; k < to; k++) {
      const i = order[k], w = count[i];
      total += w;
      R += w * r[i];
      G += w * g[i];
      B += w * b[i];
    }
    R /= total;
    G /= total;
    B /= total;
    let rr = 0, gg = 0, bb = 0, rg = 0, rb = 0, gb = 0;
    for (let k = from; k < to; k++) {
      const i = order[k], w = count[i], x = r[i] - R, y = g[i] - G, z = b[i] - B;
      rr += w * x * x;
      gg += w * y * y;
      bb += w * z * z;
      rg += w * x * y;
      rb += w * x * z;
      gb += w * y * z;
    }
    // oś najdłuższej rozpiętości: kilka kroków metody potęgowej
    let ax = rr >= gg && rr >= bb ? 1 : 0.3, ay = gg > rr && gg >= bb ? 1 : 0.3, az = bb > rr && bb > gg ? 1 : 0.3, spread = 0;
    for (let step = 0; step < 7; step++) {
      const x = rr * ax + rg * ay + rb * az, y = rg * ax + gg * ay + gb * az, z = rb * ax + gb * ay + bb * az;
      spread = Math.sqrt(x * x + y * y + z * z);
      if (spread === 0) break;
      ax = x / spread;
      ay = y / spread;
      az = z / spread;
    }
    return { from, to, R, G, B, ax, ay, az, spread: to - from > 1 ? spread : 0 };
  };

  const groups = [measure(0, size)];
  while (groups.length < limit) {
    let worst = -1, most = 0;
    for (let i = 0; i < groups.length; i++) if (groups[i].spread > most) { most = groups[i].spread; worst = i; }
    if (worst < 0) break;
    const group = groups[worst];
    const border = group.ax * group.R + group.ay * group.G + group.az * group.B;
    let low = group.from, high = group.to - 1;
    while (low <= high) {
      const i = order[low];
      if (group.ax * r[i] + group.ay * g[i] + group.az * b[i] <= border) low++;
      else {
        order[low] = order[high];
        order[high--] = i;
      }
    }
    if (low === group.from || low === group.to) { group.spread = 0; continue; }
    groups[worst] = measure(group.from, low);
    groups.push(measure(low, group.to));
  }
  return groups;
}

function refine(bins, groups) {
  const size = groups.length;
  let centers = groups.map((group) => [group.R, group.G, group.B]);
  for (let round = 0; round < PALETTE_ROUNDS; round++) {
    // posortowane po zieleni: szukanie najbliższego idzie w obie strony i urywa się, gdy sama zieleń jest już za daleko
    centers.sort((a, b) => a[1] - b[1]);
    const cr = Float64Array.from(centers, (c) => c[0]), cg = Float64Array.from(centers, (c) => c[1]), cb = Float64Array.from(centers, (c) => c[2]);
    const total = new Float64Array(size), R = new Float64Array(size), G = new Float64Array(size), B = new Float64Array(size);
    for (let i = 0; i < bins.size; i++) {
      const x = bins.r[i], y = bins.g[i], z = bins.b[i], w = bins.count[i];
      let low = 0, high = size;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (cg[middle] < y) low = middle + 1;
        else high = middle;
      }
      let best = Infinity, winner = 0, down = low - 1, up = low;
      while (down >= 0 || up < size) {
        if (up < size) {
          const dy = cg[up] - y;
          if (dy * dy >= best) up = size;
          else {
            const dx = cr[up] - x, dz = cb[up] - z, d = dx * dx + dy * dy + dz * dz;
            if (d < best) { best = d; winner = up; }
            up++;
          }
        }
        if (down >= 0) {
          const dy = cg[down] - y;
          if (dy * dy >= best) down = -1;
          else {
            const dx = cr[down] - x, dz = cb[down] - z, d = dx * dx + dy * dy + dz * dz;
            if (d < best) { best = d; winner = down; }
            down--;
          }
        }
      }
      total[winner] += w;
      R[winner] += w * x;
      G[winner] += w * y;
      B[winner] += w * z;
    }
    centers = centers.map((center, i) => total[i] > 0 ? [R[i] / total[i], G[i] / total[i], B[i] / total[i]] : center);
  }
  return toPalette(centers.map((center) => center.map((value) => Math.max(0, Math.min(255, Math.round(value))))));
}

// Dokładnie najbliższy kolor palety (uporządkowanej po zieleni). Kostka 8x8x8 przestrzeni barw pamięta listę kolorów,
// które w ogóle mogą wygrać gdzieś w jej wnętrzu, a wynik zapamiętujemy z dokładnością do 7 bitów na kanał.
function createColorMatcher() {
  const memo = new Uint16Array(1 << 21);
  const start = new Int32Array(1 << 15);
  const length = new Int32Array(1 << 15);
  const stamp = new Int32Array(1 << 15);
  const reach = new Int32Array(256);
  let lists = new Uint8Array(1 << 16);
  let used = 0, generation = 0, stampNow = 0, size = 0, colors = null;

  function openCube(cube) {
    const r0 = (cube >> 10) << 3, g0 = ((cube >> 5) & 31) << 3, b0 = (cube & 31) << 3;
    let low = 0, high = size;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (colors[middle * 4 + 1] < g0) low = middle + 1;
      else high = middle;
    }
    // w obie strony od zieleni kostki, dopóki sama zieleń nie wyklucza koloru
    let bound = 0x7fffffff, down = low - 1, up = low;
    const look = (i) => {
      const x = colors[i * 4] - r0, y = colors[i * 4 + 1] - g0, z = colors[i * 4 + 2] - b0;
      const nx = x < 0 ? -x : x > 7 ? x - 7 : 0, ny = y < 0 ? -y : y > 7 ? y - 7 : 0, nz = z < 0 ? -z : z > 7 ? z - 7 : 0;
      if (ny * ny > bound) return false;
      const fx = x > 3 ? x : 7 - x, fy = y > 3 ? y : 7 - y, fz = z > 3 ? z : 7 - z;
      reach[i] = nx * nx + ny * ny + nz * nz;
      const far = fx * fx + fy * fy + fz * fz;
      if (far < bound) bound = far;
      return true;
    };
    while (down >= 0 || up < size) {
      if (up < size && !look(up++)) { up--; break; }
      if (down >= 0 && !look(down--)) { down++; break; }
    }
    while (up < size && look(up)) up++;
    while (down >= 0 && look(down)) down--;
    if (used + size > lists.length) {
      const bigger = new Uint8Array(lists.length * 2);
      bigger.set(lists);
      lists = bigger;
    }
    start[cube] = used;
    for (let i = down + 1; i < up; i++) if (reach[i] <= bound) lists[used++] = i;
    length[cube] = used - start[cube];
    stamp[cube] = stampNow;
  }

  return {
    memo,
    use(palette, count) {
      colors = palette;
      size = count;
      used = 0;
      stampNow++;
      if (++generation > 255) { memo.fill(0); generation = 1; }
      return generation;
    },
    open(cube) {
      if (stamp[cube] !== stampNow) openCube(cube);
      return start[cube];
    },
    lengthOf: (cube) => length[cube],
    list: () => lists,
    // Wołający zagląda najpierw do `memo`; tu liczymy tylko to, czego tam jeszcze nie ma.
    nearest(r, g, b) {
      const cube = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      if (stamp[cube] !== stampNow) openCube(cube);
      let best = 0x7fffffff, winner = 0;
      for (let at = start[cube], end = at + length[cube]; at < end; at++) {
        const i = lists[at], dr = colors[i * 4] - r, dg = colors[i * 4 + 1] - g, db = colors[i * 4 + 2] - b;
        const d = dr * dr + dg * dg + db * db;
        if (d < best) { best = d; winner = i; }
      }
      memo[((r >> 1) << 14) | ((g >> 1) << 7) | (b >> 1)] = (generation << 8) | winner;
      return winner;
    },
  };
}

// Zapis pikseli prostokąta. LZW powtarza kawałki, które już widział. Wolno mu wziąć kawałek, w którym każdy piksel jest
// nie dalej niż (odległość najbliższego koloru + tolerancja miejsca), a wygrywa najtańszy na piksel: błędy liczone
// w ułamkach dozwolonego plus `price` za sam zapis kodu. Najdłuższy kawałek nie zawsze wygrywa: kilka pikseli długości
// kupionych dużym błędem robiło na gładkim niebie poziome pasy. Błąd wiersza może iść do następnego wiersza (diffusion),
// nigdy w bok, bo to rwałoby powtórzenia.
function createPixelWriter(out, width, height, blocksX) {
  const matcher = createColorMatcher();
  // Węzeł słownika w jednej liczbie: znak (8 bitów), następny brat (12), pierwsze dziecko (12). Zero znaczy "brak",
  // bo kod 0 jest zawsze pojedynczym znakiem, nigdy dzieckiem.
  const memory = {
    nodes: new Uint32Array(LZW_LIMIT),
    parent: new Uint16Array(LZW_LIMIT),
    below: new Uint16Array(LZW_LIMIT),  // ile znaków ma najdłuższa fraza poniżej węzła: po tym odcinamy szukanie
    walk: new Int32Array(LZW_LIMIT + 1),
    walkCost: new Float64Array(LZW_LIMIT + 1),
    colors: new Int32Array(256 * 4),
    want: new Int32Array(width * 4),    // r, g, b celu i największy dozwolony kwadrat odległości
    near: new Uint8Array(width),
    chosen: new Uint8Array(width),
    error: new Int32Array((width + 2) * 3),
    packet: new Uint8Array(255),
  };

  // Błąd wiersza trafia pod spód: połowa wprost, po ćwiartce na boki (suma wag 4, dzielimy przy użyciu).
  function spread(columns, hole) {
    const { want, colors, chosen, error } = memory;
    let leftR = 0, leftG = 0, leftB = 0, midR = 0, midG = 0, midB = 0;
    for (let x = 0, w = 0, e = 0; x <= columns; x++, w += 4, e += 3) {
      let r = 0, g = 0, b = 0;
      if (x < columns && chosen[x] !== hole) {
        const s = chosen[x] * 4;
        r = want[w] - colors[s];
        g = want[w + 1] - colors[s + 1];
        b = want[w + 2] - colors[s + 2];
      }
      error[e] = leftR + 2 * midR + r;
      error[e + 1] = leftG + 2 * midG + g;
      error[e + 2] = leftB + 2 * midB + b;
      leftR = midR;
      leftG = midG;
      leftB = midB;
      midR = r;
      midG = g;
      midB = b;
    }
  }

  // Wiersz przed zapisem: dla każdego piksela cel, najbliższy kolor i to, jak daleko wolno od celu odejść.
  function prepareRow(rgba, area, y, options, share, generation) {
    const { hole, still, range, calm, smoothing, tolerance, written, transparent, alphaThreshold } = options;
    const { colors, want, near, error } = memory;
    const memo = matcher.memo, columns = area.width;
    const rowStart = y * width + area.left, blockRow = (y >> 2) * blocksX, inner = y > 0 && y < height - 1;
    for (let x = 0, w = 0; x < columns; x++, w += 4) {
      const pixel = rowStart + x, o = pixel * 4, block = blockRow + ((area.left + x) >> 2);
      if (hole >= 0 && (still[block] || (transparent && rgba[o + 3] <= alphaThreshold))) {
        want[w] = want[w + 1] = want[w + 2] = FAR;
        want[w + 3] = 0;
        near[x] = hole;
        continue;
      }
      let r = rgba[o], g = rgba[o + 1], b = rgba[o + 2];
      if (written) written[pixel] = 0x1000000 | (r << 16) | (g << 8) | b;
      if (smoothing > 0 && range[block] <= calm && inner && area.left + x > 0 && area.left + x < width - 1) {
        // Ziarno renderu rwie powtórzenia, a oko go prawie nie widzi: średnia z sąsiadów, najwyżej o `smoothing` od oryginału.
        const u = o - width * 4, d = o + width * 4;
        const mr = ((rgba[u - 4] + 2 * rgba[u] + rgba[u + 4] + 2 * rgba[o - 4] + 2 * rgba[o + 4] + rgba[d - 4] + 2 * rgba[d] + rgba[d + 4] - 12 * r + 8) >> 4);
        const mg = ((rgba[u - 3] + 2 * rgba[u + 1] + rgba[u + 5] + 2 * rgba[o - 3] + 2 * rgba[o + 5] + rgba[d - 3] + 2 * rgba[d + 1] + rgba[d + 5] - 12 * g + 8) >> 4);
        const mb = ((rgba[u - 2] + 2 * rgba[u + 2] + rgba[u + 6] + 2 * rgba[o - 2] + 2 * rgba[o + 6] + rgba[d - 2] + 2 * rgba[d + 2] + rgba[d + 6] - 12 * b + 8) >> 4);
        r += mr > smoothing ? smoothing : mr < -smoothing ? -smoothing : mr;
        g += mg > smoothing ? smoothing : mg < -smoothing ? -smoothing : mg;
        b += mb > smoothing ? smoothing : mb < -smoothing ? -smoothing : mb;
      }
      if (share > 0) {
        const e = x * 3 + 3;
        r += (error[e] * share + 128) >> 8;
        g += (error[e + 1] * share + 128) >> 8;
        b += (error[e + 2] * share + 128) >> 8;
        r = r < 0 ? 0 : r > 255 ? 255 : r;
        g = g < 0 ? 0 : g > 255 ? 255 : g;
        b = b < 0 ? 0 : b > 255 ? 255 : b;
      }
      const known = memo[((r >> 1) << 14) | ((g >> 1) << 7) | (b >> 1)];
      const i = known >> 8 === generation ? known & 255 : matcher.nearest(r, g, b);
      const dr = r - colors[i * 4], dg = g - colors[i * 4 + 1], db = b - colors[i * 4 + 2];
      const limit = Math.sqrt(dr * dr + dg * dg + db * db) + tolerance[block];
      want[w] = r;
      want[w + 1] = g;
      want[w + 2] = b;
      want[w + 3] = limit * limit;
      near[x] = i;
    }
  }

  return (rgba, area, options) => {
    const { palette, hole, diffusion, price } = options;
    // Tablice w zmiennych lokalnych, nie w domknięciu: w tych pętlach to 2-3 razy szybciej.
    const { nodes, parent, below, walk, walkCost, colors, want, near, chosen, error, packet } = memory;
    const minimum = Math.max(2, options.bits);
    const clearCode = 1 << minimum, endCode = clearCode + 1;
    const share = Math.round(diffusion * 64); // ułamek błędu w 1/256, podzielony przez sumę wag
    let free = endCode + 1, codeSize = minimum + 1, acc = 0, accBits = 0, filled = 0;
    let before = -1, beforeFirst = 0;

    const put = (code) => {
      acc |= code << accBits;
      accBits += codeSize;
      while (accBits >= 8) {
        packet[filled++] = acc & 255;
        acc >>>= 8;
        accBits -= 8;
        if (filled === 255) { out.writeByte(255); out.writeBytesView(packet, 0, 255); filled = 0; }
      }
    };
    const resetDictionary = () => {
      for (let i = 0; i < clearCode; i++) nodes[i] = i << 24;
      below.fill(0);
      free = endCode + 1;
      codeSize = minimum + 1;
    };

    for (let i = 0; i < palette.size; i++) {
      colors[i * 4] = palette.r[i];
      colors[i * 4 + 1] = palette.g[i];
      colors[i * 4 + 2] = palette.b[i];
    }
    if (hole >= 0) colors[hole * 4] = colors[hole * 4 + 1] = colors[hole * 4 + 2] = FAR;
    const generation = matcher.use(colors, palette.size);
    error.fill(0);
    out.writeByte(minimum);
    resetDictionary();
    put(clearCode);

    const columns = area.width;
    for (let line = 0; line < area.height; line++) {
      prepareRow(rgba, area, area.top + line, options, share, generation);

      let x0 = 0;
      while (x0 < columns) {
        // Wpis "poprzednia fraza + pierwszy znak tej" powstaje dopiero teraz. Na czas szukania wisi ze znakiem,
        // od którego zaczynała się poprzednia fraza: tylko w tym przypadku wolno go użyć od razu.
        const joining = before >= 0 && free < LZW_LIMIT;
        if (joining) {
          const node = nodes[before];
          parent[free] = before;
          nodes[free] = (beforeFirst << 24) | ((node & 0xfff) << 12);
          nodes[before] = (node & 0xfffff000) | free;
          for (let up = before, reach = 1; below[up] < reach; up = parent[up], reach++) {
            below[up] = reach;
            if (up < clearCode) break;
          }
        }

        const w0 = x0 * 4, r0 = want[w0], g0 = want[w0 + 1], b0 = want[w0 + 2], firstAllowed = want[w0 + 3], first = near[x0];
        let from = 0, to = 0, lists = null;
        if (first !== hole) {
          const cube = ((r0 >> 3) << 10) | ((g0 >> 3) << 5) | (b0 >> 3);
          from = matcher.open(cube);
          to = from + matcher.lengthOf(cube);
          lists = matcher.list();
        }
        let bestLength = 0, bestRate = Infinity, bestNode = first, budget = SEARCH_BUDGET;
        for (let at = from - 1; at < to && budget > 0; at++) {
          const root = at < from ? first : lists[at];
          if (at >= from && (root === first || price / (1 + below[root]) >= bestRate)) continue;
          const dr = r0 - colors[root * 4], dg = g0 - colors[root * 4 + 1], db = b0 - colors[root * 4 + 2];
          const d = dr * dr + dg * dg + db * db;
          if (at >= from && d > firstAllowed) continue; // najbliższy wchodzi zawsze, inaczej pętla nie ruszyłaby z miejsca
          let depth = 0, next = nodes[root] & 0xfff, cost = price + d / (firstAllowed + 1);
          if (cost < bestRate) { bestLength = 1; bestRate = cost; bestNode = root; }
          walkCost[0] = cost;
          for (;;) {
            // next: kolejny kandydat na piksel x0 + depth + 1
            const w = w0 + (depth + 1) * 4;
            if (next === 0 || x0 + depth + 1 >= columns) {
              if (depth === 0 || budget <= 0) break;
              next = walk[depth--];
              cost = walkCost[depth];
              continue;
            }
            const node = nodes[next], brother = (node >>> 12) & 0xfff;
            if (cost / (depth + 2 + below[next]) >= bestRate) { next = brother; continue; }
            const s = (node >>> 24) * 4;
            const er = want[w] - colors[s], eg = want[w + 1] - colors[s + 1], eb = want[w + 2] - colors[s + 2];
            const e = er * er + eg * eg + eb * eb;
            if (e > want[w + 3]) {
              next = --budget > 0 ? brother : 0;
              continue;
            }
            depth++;
            walk[depth] = brother;
            walkCost[depth] = cost += e / (want[w + 3] + 1);
            if (cost < bestRate * (depth + 1)) {
              bestLength = depth + 1;
              bestRate = cost / bestLength;
              bestNode = next;
            } else budget--;
            next = node & 0xfff;
          }
        }

        let up = bestNode;
        for (let k = bestLength - 1; k > 0; k--) {
          chosen[x0 + k] = nodes[up] >>> 24;
          up = parent[up];
        }
        chosen[x0] = up;
        if (joining) {
          if (up !== beforeFirst) nodes[free] = (nodes[free] & 0xffffff) | (up << 24);
          if (free === (1 << codeSize) && codeSize < 12) codeSize++;
          free++;
        }
        put(bestNode);
        before = bestNode;
        beforeFirst = up;

        x0 += bestLength;

        // Pełny słownik czyścimy od razu: obraz zmienia się wiersz po wierszu i stare kawałki przestają pasować.
        if (free >= LZW_LIMIT) {
          put(clearCode);
          resetDictionary();
          before = -1;
        }
      }
      if (share > 0) spread(columns, hole);
    }

    if (free < LZW_LIMIT && free === (1 << codeSize) && codeSize < 12) codeSize++;
    put(endCode);
    if (accBits > 0) packet[filled++] = acc & 255;
    if (filled > 0) { out.writeByte(filled); out.writeBytesView(packet, 0, filled); }
    out.writeByte(0);
  };
}
