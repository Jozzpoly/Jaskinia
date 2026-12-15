import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSequenceNames, createSequenceManifest } from './sequence-names.mjs';

test('proposes ordered numbered frames and keeps unmatched inputs visible', () => {
  const inputs = [
    { name: 'turn_003.png', relativePath: 'renders/turn_003.png' },
    { name: 'turn_001.png', relativePath: 'renders/turn_001.png' },
    { name: 'turn_004.png', relativePath: 'renders/turn_004.png' },
    { name: 'notes.txt', relativePath: 'renders/notes.txt' },
  ];

  const result = analyzeSequenceNames(inputs);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].pattern, 'turn_{frame}.png');
  assert.deepEqual(result.candidates[0].files.map(frame => frame.name), [
    'turn_001.png', 'turn_003.png', 'turn_004.png',
  ]);
  assert.deepEqual(result.candidates[0].gaps, [{ from: '2', to: '2' }]);
  assert.equal(result.unmatched[0].path, 'renders/notes.txt');
  assert.equal(result.candidates[0].files[0].input, inputs[1]);
});

test('manifest is versioned, JSON-safe and maps frames to input positions', () => {
  const inputs = [
    { name: 'turn_003.png', relativePath: 'renders/turn_003.png', liveAsset: { private: true } },
    { name: 'turn_001.png', relativePath: 'renders/turn_001.png', liveAsset: { private: true } },
    { name: 'turn_004.png', relativePath: 'renders/turn_004.png', liveAsset: { private: true } },
    { name: 'notes.txt', relativePath: 'renders/notes.txt', liveAsset: { private: true } },
  ];

  const manifest = createSequenceManifest(inputs);
  assert.equal(manifest.schema, 'jaskinia.sequence-analysis');
  assert.equal(manifest.version, 1);
  assert.deepEqual(
    manifest.candidates[0].files.map(frame => frame.sourceIndex),
    [1, 0, 2],
  );
  assert.equal(manifest.unmatched[0].sourceIndex, 3);
  assert.equal(Object.hasOwn(manifest.candidates[0].files[0], 'input'), false);
  assert.equal(Object.hasOwn(manifest.unmatched[0], 'input'), false);

  const encoded = JSON.stringify(manifest);
  assert.equal(encoded.includes('liveAsset'), false);
  assert.deepEqual(JSON.parse(encoded), manifest);
});

test('manifest keeps same-named sequences in different directories separate', () => {
  const inputs = [
    { name: 'pose_001.png', relativePath: 'left/pose_001.png' },
    { name: 'pose_002.png', relativePath: 'left/pose_002.png' },
    { name: 'pose_001.png', relativePath: 'right/pose_001.png' },
    { name: 'pose_002.png', relativePath: 'right/pose_002.png' },
  ];

  const manifest = createSequenceManifest(inputs);
  assert.equal(manifest.files.length, 4);
  assert.equal(manifest.candidates.length, 2);
  assert.equal(manifest.candidates.every(candidate => candidate.directoryKnown), true);
  assert.equal(manifest.unmatched.length, 0);
});

test('manifest exposes overlapping numeric interpretations instead of hiding ambiguity', () => {
  const inputs = [
    '001_001.png',
    '002_001.png',
    '001_002.png',
    '002_002.png',
  ];

  const manifest = createSequenceManifest(inputs);
  assert.equal(manifest.candidates.length, 4);
  assert.equal(manifest.ambiguous.length, 4);
  assert.deepEqual(
    manifest.ambiguous.map(item => item.candidateCount),
    [2, 2, 2, 2],
  );
});
