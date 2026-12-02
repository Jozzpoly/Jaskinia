import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeSequenceNames, naturalCompare } from './sequence-names.mjs';

test('natural compare sorts numeric parts by value, not lexical order', () => {
  const names = ['frame10.png', 'frame2.png', 'frame1.png'];
  assert.deepEqual(names.sort(naturalCompare), ['frame1.png', 'frame2.png', 'frame10.png']);
});

test('recognizes different prefix and suffix patterns, including numbers in the middle', () => {
  const result = analyzeSequenceNames([
    'render_001_final.png',
    'render_002_final.png',
    'render_010_final.png',
    'other_001.png',
  ]);
  const candidate = result.candidates.find(item => item.pattern === 'render_{frame}_final.png');
  assert.ok(candidate);
  assert.deepEqual(candidate.files.map(file => file.frameNumber), ['1', '2', '10']);
  assert.deepEqual(candidate.gaps, [{ from: '3', to: '9' }]);
  assert.equal(candidate.requiresReview, true);
  assert.deepEqual(result.unmatched.map(file => file.path), ['other_001.png']);
});

test('does not mix identical basenames from different directories', () => {
  const result = analyzeSequenceNames([
    'left/frame001.png', 'left/frame002.png',
    'right/frame001.png', 'right/frame002.png',
  ]);
  assert.equal(result.candidates.length, 2);
  assert.deepEqual(result.candidates.map(item => item.directory).sort(), ['left', 'right']);
  assert.equal(result.ambiguous.length, 0);
});

test('detects gaps, duplicate frame numbers, and inconsistent zero padding', () => {
  const result = analyzeSequenceNames([
    'spin_01.png', 'spin_2.png', 'spin_02.png', 'spin_04.png',
  ]);
  const candidate = result.candidates.find(item => item.pattern === 'spin_{frame}.png');
  assert.ok(candidate);
  assert.deepEqual(candidate.gaps, [{ from: '3', to: '3' }]);
  assert.deepEqual(candidate.duplicateIndices, ['2']);
  assert.equal(candidate.inconsistentPadding, true);
  assert.equal(candidate.requiresReview, true);
});

test('reports competing interpretations when camera and frame numbers vary', () => {
  const result = analyzeSequenceNames([
    'cam1_frame1.png', 'cam1_frame2.png',
    'cam2_frame1.png', 'cam2_frame2.png',
  ]);
  assert.equal(result.ambiguous.length, 4);
  assert.ok(result.candidates.every(item => item.requiresReview));
});

test('preserves objects and relative paths supplied by the file picker', () => {
  const source = { name: 'frame0001.png', webkitRelativePath: 'turntable/frame0001.png', tag: 42 };
  const result = analyzeSequenceNames([source, { name: 'frame0002.png', webkitRelativePath: 'turntable/frame0002.png' }]);
  assert.equal(result.candidates[0].files[0].input, source);
  assert.equal(result.candidates[0].directory, 'turntable');
  assert.equal(result.candidates[0].files[0].path, 'turntable/frame0001.png');
});

test('does not treat one numbered file as a sequence', () => {
  const result = analyzeSequenceNames(['render_001.png']);
  assert.equal(result.candidates.length, 0);
  assert.equal(result.unmatched.length, 1);
});

test('normalizes Windows path separators and does not lose large frame numbers', () => {
  const result = analyzeSequenceNames(['folder\\frame99999999999999999999.png', 'folder\\frame100000000000000000000.png']);
  assert.equal(result.candidates.length, 1);
  assert.deepEqual(result.candidates[0].files.map(file => file.frameNumber), ['99999999999999999999', '100000000000000000000']);
});

test('preserves original spelling of paths while normalizing only for comparison', () => {
  const originalPath = 'cafe\\e\u0301-frame001.png';
  const result = analyzeSequenceNames([
    { name: 'e\u0301-frame001.png', path: originalPath },
    { name: 'e\u0301-frame002.png', path: 'cafe\\e\u0301-frame002.png' },
  ]);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].files[0].path, originalPath);
});

test('marks bare filenames for review because their source directory is unknown', () => {
  const result = analyzeSequenceNames(['frame001.png', 'frame002.png', 'frame003.png']);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].directoryKnown, false);
  assert.equal(result.candidates[0].requiresReview, true);
});
