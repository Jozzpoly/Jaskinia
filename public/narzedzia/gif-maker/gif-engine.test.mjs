import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GIF_TRANSPARENT_INDEX,
  buildExportSequence,
  createPaletteFromSamples,
  createColorLookup,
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
  assert.equal(frameDelayCentiseconds(2, 24), 4);
  assert.equal(frameDelayCentiseconds(3, 24), 5);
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
