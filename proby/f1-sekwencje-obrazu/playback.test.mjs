import test from 'node:test';
import assert from 'node:assert/strict';
import { frameAtTime } from './playback.mjs';

test('uses elapsed time to derive loop frames without accumulating timer drift', () => {
  assert.equal(frameAtTime({ elapsedMs: 0, fps: 24, frameCount: 36 }), 0);
  assert.equal(frameAtTime({ elapsedMs: 41, fps: 24, frameCount: 36 }), 0);
  assert.equal(frameAtTime({ elapsedMs: 42, fps: 24, frameCount: 36 }), 1);
  assert.equal(frameAtTime({ elapsedMs: 1000, fps: 24, frameCount: 36 }), 24);
  assert.equal(frameAtTime({ elapsedMs: 1500, fps: 24, frameCount: 36 }), 0);
});

test('starts loop playback from the current frame', () => {
  assert.equal(frameAtTime({ elapsedMs: 100, fps: 10, frameCount: 6, startFrame: 4 }), 5);
  assert.equal(frameAtTime({ elapsedMs: 200, fps: 10, frameCount: 6, startFrame: 4 }), 0);
});

test('reverse playback starts at the selected frame and wraps', () => {
  assert.equal(frameAtTime({ elapsedMs: 0, fps: 10, frameCount: 5, mode: 'reverse', startFrame: 3 }), 3);
  assert.equal(frameAtTime({ elapsedMs: 100, fps: 10, frameCount: 5, mode: 'reverse', startFrame: 3 }), 2);
  assert.equal(frameAtTime({ elapsedMs: 300, fps: 10, frameCount: 5, mode: 'reverse', startFrame: 3 }), 0);
});

test('ping-pong reverses direction without repeating the end frames', () => {
  const sequence = Array.from({ length: 10 }, (_, step) => frameAtTime({ elapsedMs: step * 100, fps: 10, frameCount: 4, mode: 'pingpong' }));
  assert.deepEqual(sequence, [0, 1, 2, 3, 2, 1, 0, 1, 2, 3]);
});

test('ping-pong continues from a selected frame', () => {
  const sequence = Array.from({ length: 5 }, (_, step) => frameAtTime({ elapsedMs: step * 100, fps: 10, frameCount: 5, mode: 'pingpong', startFrame: 3 }));
  assert.deepEqual(sequence, [3, 4, 3, 2, 1]);
});

test('a one-frame sequence never advances', () => {
  assert.equal(frameAtTime({ elapsedMs: 60000, fps: 60, frameCount: 1, mode: 'pingpong' }), 0);
});

test('negative elapsed time is treated as the beginning', () => {
  assert.equal(frameAtTime({ elapsedMs: -30, fps: 24, frameCount: 12 }), 0);
});

test('rejects invalid timebases, frame counts, and modes', () => {
  assert.throws(() => frameAtTime({ elapsedMs: 0, fps: 0, frameCount: 2 }), /fps/);
  assert.throws(() => frameAtTime({ elapsedMs: 0, fps: 24, frameCount: 0 }), /frameCount/);
  assert.throws(() => frameAtTime({ elapsedMs: 0, fps: 24, frameCount: 2, startFrame: 2 }), /startFrame/);
  assert.throws(() => frameAtTime({ elapsedMs: 0, fps: 24, frameCount: 2, mode: 'bounce' }), /mode/);
});
