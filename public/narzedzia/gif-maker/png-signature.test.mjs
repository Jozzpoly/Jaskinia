import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPngSignature, hasPngFileSignature } from './png-signature.mjs';

const signature = Uint8Array.of(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a);

test('recognizes the exact PNG signature',()=>{
  assert.equal(hasPngSignature(signature),true);
  assert.equal(hasPngSignature(signature.buffer),true);
});

test('rejects short and non-PNG signatures',()=>{
  assert.equal(hasPngSignature(signature.subarray(0,7)),false);
  assert.equal(hasPngSignature(Uint8Array.of(0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46)),false);
  assert.equal(hasPngSignature(null),false);
});

test('detects a JPEG payload even when MIME claims image/png',async()=>{
  const misleadingFile = new Blob([
    Uint8Array.of(0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46)
  ],{type:'image/png'});
  assert.equal(await hasPngFileSignature(misleadingFile),false);
});

test('detects a PNG payload even when generic MIME is used',async()=>{
  const file = new Blob([signature],{type:'application/octet-stream'});
  assert.equal(await hasPngFileSignature(file),true);
});


test('recognizes PNG bytes with a generic MIME type and non-PNG extension',async()=>{
  const file = new File([signature], 'turn_001.frame', { type: 'application/octet-stream' });
  assert.equal(await hasPngFileSignature(file), true);
});
