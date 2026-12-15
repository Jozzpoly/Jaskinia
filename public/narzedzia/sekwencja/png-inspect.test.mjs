import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPng } from './png-inspect.mjs';

function pngHeader(width, height, { signature = true, ihdr = true } = {}) {
  const bytes = new Uint8Array(24);
  if (signature) bytes.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  bytes.set([0, 0, 0, 13], 8);
  if (ihdr) bytes.set([73, 72, 68, 82], 12);
  const write32 = (offset, value) => {
    bytes[offset] = (value >>> 24) & 255;
    bytes[offset + 1] = (value >>> 16) & 255;
    bytes[offset + 2] = (value >>> 8) & 255;
    bytes[offset + 3] = value & 255;
  };
  write32(16, width);
  write32(20, height);
  return new Blob([bytes], { type: 'application/octet-stream' });
}

test('PNG header is validated from bytes, independently of extension and MIME', async () => {
  const file = pngHeader(4096, 2160);
  const result = await inspectPng(file);
  assert.deepEqual(result, { width: 4096, height: 2160 });
});

test('rejects a file that merely claims PNG by name or MIME', async () => {
  await assert.rejects(inspectPng(new Blob(['not a PNG'], { type: 'image/png' })), /za krótki|sygnatura/i);
  await assert.rejects(inspectPng(pngHeader(20, 10, { signature: false })), /sygnatura/i);
});

test('rejects a malformed IHDR and zero dimensions before image decoding', async () => {
  await assert.rejects(inspectPng(pngHeader(20, 10, { ihdr: false })), /IHDR/i);
  await assert.rejects(inspectPng(pngHeader(0, 10)), /zerowy wymiar/i);
});

test('rejects excessive pixel counts before allocating a decoded bitmap', async () => {
  await assert.rejects(inspectPng(pngHeader(12000, 12000)), /64 megapikseli/i);
  assert.deepEqual(await inspectPng(pngHeader(8000, 8000)), { width: 8000, height: 8000 });
});
