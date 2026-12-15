import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  GIF_QUALITIES,
  GIF_TRANSPARENT_INDEX,
  buildExportSequence,
  createPaletteFromSamples,
  createColorLookup,
  encodeGif,
  frameDelayCentiseconds,
  mapPixelsToPalette,
} from './gif-engine.mjs';
import { GIFEncoder } from './vendor/gifenc/index.js';

test('GIF frame delays use cumulative centisecond rounding', () => {
  for (const fps of [12, 24, 25, 30, 50, 60]) {
    const total = Array.from({ length: fps }, (_, i) => frameDelayCentiseconds(i, fps))
      .reduce((sum, delay) => sum + delay, 0);
    assert.equal(total, 100, String(fps) + ' FPS should span one second');
  }
  assert.equal(frameDelayCentiseconds(0, 24), 4);
  assert.equal(frameDelayCentiseconds(1, 24), 4);
  assert.equal(frameDelayCentiseconds(2, 24), 5);
  assert.equal(frameDelayCentiseconds(3, 24), 4);
});

test('GIF delays reject unsupported ranges', () => {
  assert.throws(() => frameDelayCentiseconds(-1, 24), /index/);
  assert.throws(() => frameDelayCentiseconds(0, 0), /fps/);
  assert.throws(() => frameDelayCentiseconds(0, 61), /fps/);
});

test('loop, reverse and ping-pong exports preserve exact intended frame order', () => {
  const frames = ['a', 'b', 'c', 'd'];
  assert.deepEqual(buildExportSequence(frames), ['a', 'b', 'c', 'd']);
  assert.deepEqual(buildExportSequence(frames, 'reverse'), ['d', 'c', 'b', 'a']);
  assert.deepEqual(buildExportSequence(frames, 'pingpong'), ['a', 'b', 'c', 'd', 'c', 'b']);
});

test('ping-pong keeps short sequences valid without inventing frames', () => {
  assert.deepEqual(buildExportSequence(['a'], 'pingpong'), ['a']);
  assert.deepEqual(buildExportSequence(['a', 'b'], 'pingpong'), ['a', 'b']);
});

test('global palette reserves an index for transparency', () => {
  const rgba = new Uint8Array([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 255, 255, 255, 255,
  ]);
  const palette = createPaletteFromSamples([rgba], true);
  assert.equal(palette.length, 255);
  assert.ok(palette.every(color => color.length === 3));
});

test('palette generation does not fail when every sampled pixel is transparent', () => {
  const rgba = new Uint8Array([12, 34, 56, 0, 78, 90, 12, 10]);
  const palette = createPaletteFromSamples([rgba], true);
  assert.equal(palette.length, 255);
  assert.equal(palette[0].length, 3);
});

test('opaque palette allows 256 colors', () => {
  const rgba = new Uint8Array([
    255, 0, 0, 255, 0, 255, 0, 255,
    0, 0, 255, 255, 255, 255, 255, 255,
  ]);
  const palette = createPaletteFromSamples([rgba], false);
  assert.ok(palette.length > 0 && palette.length <= 256);
});

test('non-dither mapping reserves transparent pixel index without affecting opaque pixels', () => {
  const palette = [[255, 0, 0], [0, 255, 0]];
  const rgba = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 255,
    1, 2, 3, 0,
  ]);
  const result = mapPixelsToPalette(rgba, 3, 1, palette, {
    dither: false, transparent: true, alphaThreshold: 127,
  });
  assert.equal(result.length, 3);
  assert.equal(result[2], GIF_TRANSPARENT_INDEX);
  assert.ok(result[0] < palette.length);
  assert.ok(result[1] < palette.length);
});

test('dither mapping emits palette indices and keeps transparent pixels clear', () => {
  const palette = [[0, 0, 0], [255, 255, 255]];
  const rgba = new Uint8ClampedArray([
    70, 70, 70, 255,
    150, 150, 150, 255,
    10, 10, 10, 0,
    220, 220, 220, 255,
  ]);
  const lookup = createColorLookup(palette);
  const result = mapPixelsToPalette(rgba, 4, 1, palette, {
    dither: true, transparent: true, alphaThreshold: 127, lookup,
  });
  assert.equal(result.length, 4);
  assert.equal(result[2], GIF_TRANSPARENT_INDEX);
  assert.ok([0, 1].includes(result[0]));
  assert.ok([0, 1].includes(result[1]));
  assert.ok([0, 1].includes(result[3]));
});

test('gifenc writes a valid GIF89a header, trailer and transparent background index', () => {
  const palette = [[0, 0, 0], [255, 255, 255]];
  while (palette.length < 255) palette.push([0, 0, 0]);
  const gif = GIFEncoder();
  gif.writeFrame(new Uint8Array([0, 1, 1, 0]), 2, 2, {
    palette, transparent: true, transparentIndex: 255, backgroundColorIndex: 255,
    delay: 40, repeat: 0, dispose: 2, colorDepth: 8,
  });
  gif.writeFrame(new Uint8Array([1, 0, 0, 1]), 2, 2, {
    transparent: true, transparentIndex: 255, backgroundColorIndex: 255,
    delay: 50, dispose: 2, colorDepth: 8,
  });
  gif.finish();
  const bytes = gif.bytesView();
  assert.equal(new TextDecoder().decode(bytes.subarray(0, 6)), 'GIF89a');
  assert.equal(bytes[11], 255, 'logical screen background uses the reserved transparent index');
  assert.equal(bytes.at(-1), 0x3b, 'GIF trailer is present');
  assert.ok(bytes.length > 40);
});

test('encoder refuses invalid sequences and modes', () => {
  assert.throws(() => buildExportSequence(null), /array/);
  assert.throws(() => buildExportSequence(['a'], 'random'), /Unsupported/);
});

// ---------------------------------------------------------------------------
// encodeGif w Node: "plik" to { width, height, rgba }, a płótno kopiuje piksele (skalowanie: najbliższy sąsiad).
// ---------------------------------------------------------------------------

globalThis.createImageBitmap ??= async (file) => ({ width: file.width, height: file.height, rgba: file.rgba, close() {} });

function createCanvas(width, height) {
  const data = new Uint8ClampedArray(width * height * 4);
  const context = {
    fillStyle: '#000000',
    clearRect: () => data.fill(0),
    fillRect() {
      const color = parseInt(this.fillStyle.slice(1), 16);
      for (let o = 0; o < data.length; o += 4) data.set([color >> 16, (color >> 8) & 255, color & 255, 255], o);
    },
    drawImage(bitmap, left, top, drawWidth, drawHeight) {
      for (let y = Math.max(0, Math.floor(top)); y < Math.min(height, Math.ceil(top + drawHeight)); y++) {
        for (let x = Math.max(0, Math.floor(left)); x < Math.min(width, Math.ceil(left + drawWidth)); x++) {
          const sx = Math.max(0, Math.min(bitmap.width - 1, Math.floor((x + 0.5 - left) * bitmap.width / drawWidth)));
          const sy = Math.max(0, Math.min(bitmap.height - 1, Math.floor((y + 0.5 - top) * bitmap.height / drawHeight)));
          const from = (sy * bitmap.width + sx) * 4;
          if (bitmap.rgba[from + 3] > 0) data.set(bitmap.rgba.subarray(from, from + 4), (y * width + x) * 4);
        }
      }
    },
    getImageData: () => ({ data: data.slice() }),
  };
  return { getContext: () => context };
}

async function encode(frames, settings = {}) {
  const blob = await encodeGif(frames, { fps: 10, fit: 'contain', transparent: false, dither: true, loop: true, ...settings }, { createCanvas });
  assert.equal(blob.type, 'image/gif');
  return new Uint8Array(await blob.arrayBuffer());
}

// Pełny dekoder: prostokąty, przezroczystość, sprzątanie po klatce. Rzuca, gdy plik jest niepoprawny.
function decode(bytes) {
  const short = (o) => bytes[o] | (bytes[o + 1] << 8);
  assert.equal(new TextDecoder().decode(bytes.subarray(0, 6)), 'GIF89a');
  const width = short(6), height = short(8);
  let at = 13 + 3 * (1 << ((bytes[10] & 7) + 1));
  const globalTable = bytes.subarray(13, at);
  const screen = new Uint8Array(width * height * 4), frames = [];
  let control = null, loops = false, clear = null;
  const blocks = () => {
    const parts = [];
    while (bytes[at] !== 0) { parts.push(...bytes.subarray(at + 1, at + 1 + bytes[at])); at += bytes[at] + 1; assert.ok(at < bytes.length); }
    at++;
    return parts;
  };
  for (;;) {
    const marker = bytes[at++];
    if (marker === 0x3b) { assert.equal(at, bytes.length, 'nic nie stoi po końcu pliku'); return { width, height, loops, frames }; }
    if (marker === 0x21) {
      if (bytes[at++] === 0xf9) { control = { dispose: (bytes[at + 1] >> 2) & 7, hole: bytes[at + 1] & 1 ? bytes[at + 4] : -1, delay: short(at + 2) }; at += 6; }
      else { loops = true; at += bytes[at] + 1; blocks(); }
      continue;
    }
    assert.equal(marker, 0x2c);
    const left = short(at), top = short(at + 2), w = short(at + 4), h = short(at + 6), packed = bytes[at + 8];
    assert.ok(left + w <= width && top + h <= height, 'klatka mieści się na ekranie');
    at += 9;
    let table = globalTable;
    if (packed & 128) { table = bytes.subarray(at, at += 3 * (1 << ((packed & 7) + 1))); }
    const minimum = bytes[at++], pixels = unpack(blocks(), minimum, w * h);
    if (clear) for (let y = 0; y < clear.h; y++) screen.fill(0, ((clear.top + y) * width + clear.left) * 4, ((clear.top + y) * width + clear.left + clear.w) * 4);
    pixels.forEach((index, i) => {
      if (index === control.hole) return;
      assert.ok(index * 3 + 2 < table.length, 'indeks ma kolor w palecie');
      screen.set([table[index * 3], table[index * 3 + 1], table[index * 3 + 2], 255], ((top + Math.floor(i / w)) * width + left + i % w) * 4);
    });
    clear = control.dispose === 2 ? { left, top, w, h } : null;
    frames.push({ ...control, left, top, width: w, height: h, firstIndex: pixels[0], rgba: screen.slice() });
  }
}

function unpack(data, minimum, count) {
  const clearCode = 1 << minimum, out = [];
  let words = [], size = minimum + 1, acc = 0, bits = 0, previous = null;
  for (const byte of data) {
    acc |= byte << bits;
    bits += 8;
    while (bits >= size) {
      const code = acc & ((1 << size) - 1);
      acc >>>= size;
      bits -= size;
      if (code === clearCode) { words = Array.from({ length: clearCode }, (_, i) => [i]).concat([null, null]); size = minimum + 1; previous = null; continue; }
      if (code === clearCode + 1) { assert.equal(out.length, count, 'tyle pikseli, ile obiecuje klatka'); return out; }
      const word = words[code] ?? (previous && code === words.length ? [...previous, previous[0]] : assert.fail('zły kod LZW'));
      if (previous && words.length < 4096) { words.push([...previous, word[0]]); if (words.length === 1 << size && size < 12) size++; }
      for (const index of word) out.push(index);
      previous = word;
    }
  }
  assert.fail('brak końca danych LZW');
}

function noise(seed) {
  let state = seed;
  return () => (state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff;
}

// Mała scena jak z renderu: gradient z ziarnem, gałąź faktury i kwadrat, który jedzie w prawo.
function scene(width, height, count, { grain = 3, holes = false, move = 5, still = false } = {}) {
  const random = noise(width * 31 + height);
  const base = Array.from({ length: width * height }, () => [random(), random()]);
  return Array.from({ length: count }, (_, frame) => {
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const pixel = y * width + x, g = ((still ? base[pixel][0] : random()) - 0.5) * grain;
      let color = [40 + 120 * y / height + g, 165 + 25 * x / width + g, 165 + 15 * y / height + g];
      if (Math.hypot(x - width * 0.3, y - height * 0.5) < height * 0.3) color = [90 + 90 * base[pixel][1], 130 + 70 * base[pixel][1], 20];
      if (x >= frame * move && x < frame * move + 8 && y >= 4 && y < 12) color = [230, 60, 40];
      rgba.set([...color, holes && Math.hypot(x - width / 2 - frame, y - height / 2) > height * 0.45 ? 0 : 255], pixel * 4);
    }
    return { width, height, rgba };
  });
}

const meanError = (frames, decoded) => {
  let sum = 0, count = 0;
  frames.forEach((frame, i) => frame.rgba.forEach((value, o) => { if (o % 4 < 3) { sum += Math.abs(value - decoded.frames[i].rgba[o]); count++; } }));
  return sum / count;
};

test('dotychczas: bytes are exactly those of the encoder before quality modes', async () => {
  // Wzorce policzone silnikiem z commita 5b89f40 na tych samych klatkach i tym samym płótnie.
  const sha = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const opaque = scene(61, 43, 4), cut = scene(61, 43, 4, { holes: true });
  assert.equal(sha(await encode(opaque, { jakosc: 'dotychczas', transparent: true })), '66b5ff6ef6fc97be');
  assert.equal(sha(await encode(cut, { jakosc: 'dotychczas', transparent: true })), 'e93661c398ecd37f');
  assert.equal(sha(await encode(cut, { jakosc: 'dotychczas', transparent: true, dither: false, loop: false, scale: 0.5 })), '9e3d3493c8e580c7');
});

test('dotychczas: opaque export with dithering works with a full 256-color palette', async () => {
  const frames = scene(120, 90, 2, { grain: 60 });
  const palette = createPaletteFromSamples(frames.map((frame) => new Uint8Array(frame.rgba)), false);
  assert.equal(palette.length, 256, 'ta scena naprawdę wypełnia paletę');
  assert.equal(createColorLookup(palette).length, 65_536);
  assert.throws(() => createColorLookup([...palette, [1, 2, 3]]), /256/);
  const decoded = decode(await encode(frames, { jakosc: 'dotychczas', transparent: false }));
  assert.equal(decoded.frames.length, 2);
  assert.equal(decoded.frames[0].hole, -1);
  assert.ok(decoded.frames.every((frame) => frame.rgba.every((value, o) => o % 4 !== 3 || value === 255)));
});

test('quality: ladna is the default and unknown names are refused', async () => {
  const frames = scene(20, 14, 2);
  assert.deepEqual(GIF_QUALITIES, ['ladna', 'lekka', 'dotychczas']);
  assert.deepEqual(await encode(frames), await encode(frames, { jakosc: 'ladna' }));
  await assert.rejects(encode(frames, { jakosc: 'piękna' }), /Nieznana jakość/);
});

for (const jakosc of ['ladna', 'lekka']) {
  test(jakosc + ': one, two and many frames, odd sizes and tiny images decode to the right picture', async () => {
    for (const [width, height] of [[1, 1], [3, 2], [5, 1], [1, 9], [33, 21], [64, 48]]) {
      for (const count of [1, 2, 5]) {
        const frames = scene(width, height, count);
        const decoded = decode(await encode(frames, { jakosc, fps: 24 }));
        assert.equal(decoded.width + 'x' + decoded.height, width + 'x' + height);
        assert.equal(decoded.frames.length, count);
        assert.ok(decoded.loops);
        decoded.frames.forEach((frame, i) => {
          assert.equal(frame.delay, frameDelayCentiseconds(i, 24));
          assert.ok(frame.rgba.every((value, o) => o % 4 !== 3 || value === 255), 'nic nie prześwituje');
        });
        assert.ok(meanError(frames, decoded) < 4, width + 'x' + height + ' x' + count);
      }
    }
  });

  test(jakosc + ': transparent pixels stay transparent in every frame, also when the subject moves away', async () => {
    for (const transparent of [true, false]) {
      const frames = scene(40, 30, 5, { holes: true });
      frames[3].rgba.forEach((_, o) => { if (o % 4 === 3) frames[3].rgba[o] = 255; }); // raz cały kadr, potem znowu wycięcie
      const decoded = decode(await encode(frames, { jakosc, transparent, background: '#102030' }));
      decoded.frames.forEach((frame, i) => {
        for (let o = 3; o < frame.rgba.length; o += 4) assert.equal(frame.rgba[o], !transparent || frames[i].rgba[o] > 127 ? 255 : 0);
      });
      if (!transparent) continue;
      assert.equal(decoded.frames[0].hole, GIF_TRANSPARENT_INDEX);
      assert.equal(decoded.frames[0].firstIndex, GIF_TRANSPARENT_INDEX);
      assert.equal(decoded.frames[0].width * decoded.frames[0].height, 40 * 30);
      assert.equal(decoded.frames[4].dispose, 2, 'ostatnia klatka sprząta przed powrotem do pierwszej');
    }
  });

  test(jakosc + ': what stands still is written once', async () => {
    const same = scene(80, 60, 4, { still: true, move: 0 });
    const frozen = decode(await encode(same, { jakosc }));
    for (const frame of frozen.frames.slice(1)) {
      assert.equal(frame.width * frame.height, 1);
      assert.deepEqual(frame.rgba, frozen.frames[0].rgba);
    }
    const moving = decode(await encode(scene(80, 60, 4, { still: true }), { jakosc }));
    for (const frame of moving.frames.slice(1)) assert.ok(frame.width <= 24 && frame.height <= 12, frame.width + 'x' + frame.height);
  });
}

test('slow drift is never lost: the picture follows a background that changes by one level per frame', async () => {
  const frames = Array.from({ length: 24 }, (_, i) => {
    const rgba = new Uint8ClampedArray(32 * 24 * 4);
    for (let o = 0; o < rgba.length; o += 4) rgba.set([100 + i, 120 + i, 140 + i, 255], o);
    return { width: 32, height: 24, rgba };
  });
  for (const jakosc of ['ladna', 'lekka']) {
    const decoded = decode(await encode(frames, { jakosc }));
    decoded.frames.forEach((frame, i) => assert.ok(Math.abs(frame.rgba[0] - frames[i].rgba[0]) <= 2, jakosc + ' klatka ' + i));
  }
});

test('flat graphics keep their exact colors', async () => {
  const colors = [[20, 20, 24], [240, 90, 60], [250, 200, 80], [60, 180, 140], [230, 230, 235]];
  const frames = Array.from({ length: 3 }, (_, i) => {
    const rgba = new Uint8ClampedArray(50 * 40 * 4);
    for (let pixel = 0; pixel < 2000; pixel++) rgba.set([...colors[((pixel % 50 >> 3) + (Math.floor(pixel / 50) >> 2) + i) % 5], 255], pixel * 4);
    return { width: 50, height: 40, rgba };
  });
  for (const jakosc of ['ladna', 'lekka']) assert.equal(meanError(frames, decode(await encode(frames, { jakosc }))), 0);
});

test('a cut-out with a handful of colors still keeps transparency at index 255', async () => {
  const frames = Array.from({ length: 2 }, (_, i) => {
    const rgba = new Uint8ClampedArray(48 * 48 * 4);
    for (let y = 8; y < 40; y++) for (let x = 8; x < 40; x++) rgba.set(x < 20 + i * 4 ? [160, 77, 56, 255] : [255, 255, 255, 255], (y * 48 + x) * 4);
    return { width: 48, height: 48, rgba };
  });
  for (const jakosc of GIF_QUALITIES) {
    const [first] = decode(await encode(frames, { jakosc, transparent: true })).frames;
    assert.deepEqual([first.hole, first.firstIndex, first.width, first.height], [255, 255, 48, 48], jakosc);
  }
});

test('on a render-like scene ladna is closer and not bigger, lekka is at least three times smaller', async () => {
  const frames = scene(200, 150, 6, { move: 12 });
  const [before, ladna, lekka] = await Promise.all(['dotychczas', 'ladna', 'lekka'].map((jakosc) => encode(frames, { jakosc })));
  const error = (bytes) => meanError(frames, decode(bytes));
  assert.ok(ladna.length <= before.length, 'ladna ' + ladna.length + ' wobec ' + before.length);
  assert.ok(error(ladna) < error(before) * 0.75, 'ladna ' + error(ladna) + ' wobec ' + error(before));
  assert.ok(lekka.length * 3 <= before.length, 'lekka ' + lekka.length + ' wobec ' + before.length);
  // `lekka` płaci fakturą: wolno jej być trochę dalej od źródła, byle nie za pół jakości.
  assert.ok(error(lekka) < error(before) * 1.2, 'lekka ' + error(lekka) + ' wobec ' + error(before));
});

// Same liście: kępki o różnej jasności i różnym kontraście, żadnego gładkiego miejsca.
function foliage(width, height, count) {
  const random = noise(5);
  const clumps = Array.from({ length: 900 }, () => [random(), 10 + 110 * random()]);
  return Array.from({ length: count }, (_, frame) => {
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const [light, contrast] = clumps[(Math.floor((x + frame * 3) / 6) * 31 + Math.floor(y / 5) * 7) % 900];
      const value = light * 120 + random() * contrast;
      rgba.set([20 + value * 0.75, 45 + value * 0.8, 10 + value * 0.2, 255], (y * width + x) * 4);
    }
    return { width, height, rgba };
  });
}

test('render grain is measured: ladna is still not bigger than before and lekka still pays off', async () => {
  for (const grain of [6, 14, 26]) {
    const frames = scene(160, 120, 3, { grain });
    const [before, ladna, lekka] = await Promise.all(['dotychczas', 'ladna', 'lekka'].map((jakosc) => encode(frames, { jakosc })));
    assert.ok(ladna.length <= before.length, 'ziarno ' + grain + ': ladna ' + ladna.length + ' wobec ' + before.length);
    assert.ok(lekka.length * 2.5 <= before.length, 'ziarno ' + grain + ': lekka ' + lekka.length + ' wobec ' + before.length);
  }
});

test('texture without a single calm place is not mistaken for grain and stays sharp', async () => {
  const frames = foliage(120, 90, 2);
  const [before, ladna] = (await Promise.all(['dotychczas', 'ladna'].map((jakosc) => encode(frames, { jakosc }))))
    .map((bytes) => meanError(frames, decode(bytes)));
  assert.ok(ladna < before * 0.6, 'ladna ' + ladna + ' wobec ' + before);
});

test('cancelling stops both encoders', async () => {
  const frames = scene(16, 12, 3);
  for (const jakosc of GIF_QUALITIES) {
    await assert.rejects(encodeGif(frames, { fps: 10, jakosc }, { createCanvas, isCancelled: () => true }), { name: 'AbortError' });
  }
});
