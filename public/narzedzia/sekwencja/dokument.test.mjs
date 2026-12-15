import test from 'node:test';
import assert from 'node:assert/strict';
import { createSequenceRepository } from './dokument.mjs';

function memoryStorage() {
  const values = new Map();
  return {
    values,
    get(key) { return values.get(key) ?? null; },
    set(key, value) { values.set(key, value); },
    keys(prefix) { return [...values.keys()].filter(key => key.startsWith(prefix)); },
  };
}

function sources() {
  return [
    { id: 'frame-a', name: 'turn_001.png', path: 'renders/turn_001.png', hash: 'a'.repeat(64), size: 12, type: 'image/png', width: 1, height: 1, valid: true },
    { id: 'frame-b', name: 'turn_002.png', path: 'renders/turn_002.png', hash: 'b'.repeat(64), size: 13, type: 'image/png', width: 1, height: 1, valid: true },
    { id: 'note', name: 'notes.txt', path: 'renders/notes.txt', hash: 'c'.repeat(64), size: 4, type: 'text/plain', width: null, height: null, valid: false, error: 'nie jest PNG' },
  ];
}

function proposals() {
  return [
    { id: 'turns', pattern: 'turn_{frame}.png', frameIds: ['frame-b', 'frame-a'], frameCount: 2, gaps: [], duplicateIndices: [], ambiguousPaths: [], requiresReview: false },
  ];
}

test('document and manifest are separate from live File references', () => {
  const storage = memoryStorage();
  const repo = createSequenceRepository({ storage, idFactory: prefix => prefix + 'doc-1' });
  const aFile = { fake: 'File A' };
  const bFile = { fake: 'File B' };
  const created = repo.create({ sources: sources(), proposals: proposals(), analyzer: { name: 'sequence-names', version: 1 } });

  assert.equal(created.document.id, 'seq_doc-1');
  assert.deepEqual(created.document.provenance.analyzer, { name: 'sequence-names', version: 1 });
  assert.deepEqual(created.document.provenance.sourceHashes.map(source => source.sha256), ['a'.repeat(64), 'b'.repeat(64), 'c'.repeat(64)]);
  assert.equal(created.persisted, true);
  assert.deepEqual(created.document.order, ['frame-a', 'frame-b', 'note']);
  assert.ok(storage.values.has('jaskinia:sekwencja:v2:seq_doc-1'));
  assert.equal(repo.file(created.document.id, 'frame-a'), null, 'manifest never contains live File objects');

  const attached = repo.attachCreated(created.document.id, [
    { sourceId: 'frame-a', file: aFile },
    { sourceId: 'frame-b', file: bFile },
  ]);
  assert.deepEqual(attached, { linked: 2, missing: 1 });
  assert.equal(repo.file(created.document.id, 'frame-a'), aFile);
  assert.equal(repo.file(created.document.id, 'frame-b'), bFile);
  assert.equal(repo.file(created.document.id, 'note'), null);
  const saved = JSON.stringify(repo.get(created.document.id));
  assert.equal(saved.includes('fake'), false);
});

test('a second repository recovers the manifest but not the original File references', () => {
  const storage = memoryStorage();
  const first = createSequenceRepository({ storage, idFactory: prefix => prefix + 'persisted' });
  const created = first.create({ sources: sources(), proposals: proposals() });
  first.attachCreated(created.document.id, [{ sourceId: 'frame-a', file: { device: 'first' } }]);

  const afterReload = createSequenceRepository({ storage });
  const restored = afterReload.get(created.document.id);
  assert.deepEqual(restored.order, ['frame-a', 'frame-b', 'note']);
  assert.equal(afterReload.list().length, 1, 'a new Author window can discover the saved local manifest');
  assert.equal(afterReload.list()[0].id, created.document.id);
  assert.equal(afterReload.file(created.document.id, 'frame-a'), null, 'the browser session owns File references');
  assert.equal(afterReload.persistenceState(created.document.id), true);
});

test('manifest backup can be imported on another device without carrying source bytes', () => {
  const first = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'export' });
  const created = first.create({ sources: sources(), proposals: proposals(), analyzer: { name: 'sequence-names', version: 1 } });
  first.move(created.document.id, 0, 1);
  const manifest = first.get(created.document.id);

  const second = createSequenceRepository({ storage: memoryStorage() });
  const result = second.importDocument(manifest);
  assert.equal(result.imported, true);
  assert.equal(result.persisted, true);
  assert.deepEqual(second.get(manifest.id).order, ['frame-b', 'frame-a', 'note']);
  assert.equal(second.file(manifest.id, 'frame-a'), null);
  assert.equal(second.get(manifest.id).provenance.decisions.at(-1).kind, 'manual-reorder');

  const repeated = second.importDocument(manifest);
  assert.equal(repeated.imported, false);
  assert.equal(repeated.same, true);
  assert.equal(repeated.conflict, false);
});

test('manifest import size is bounded before persistence', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'large' });
  const oversized = {
    schema: 'jaskinia.frame-sequence',
    version: 2,
    id: 'large-manifest',
    title: 'x'.repeat(8 * 1024 * 1024),
  };
  const result = repo.importDocument(oversized);
  assert.equal(result.imported, false);
  assert.match(result.error, /8 MiB/);
  assert.equal(repo.get('large-manifest'), null);
});

test('manifest import refuses to overwrite a different document with the same ID', () => {
  const storage = memoryStorage();
  const repo = createSequenceRepository({ storage, idFactory: prefix => prefix + 'collision' });
  const original = repo.create({ sources: sources(), proposals: proposals() }).document;
  const other = JSON.parse(JSON.stringify(original));
  other.title = 'Different document';
  const before = repo.get(original.id);

  const result = repo.importDocument(other);
  assert.equal(result.imported, false);
  assert.equal(result.conflict, true);
  assert.deepEqual(repo.get(original.id), before);
  assert.equal(repo.importDocument({ schema: 'wrong', version: 2, id: 'bad' }).imported, false);

  const malformedHistory = JSON.parse(JSON.stringify(original));
  malformedHistory.history.past.push({ order: ['frame-a', 'frame-a'], fps: 24, mode: 'loop' });
  assert.equal(repo.importDocument(malformedHistory).imported, false, 'duplicate history frames are rejected');
});

test('partial relinking preserves File references already connected in this session', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'partial' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  const keep = { file: 'already linked' };
  const add = { file: 'just relinked' };
  repo.attachCreated(created.document.id, [{ sourceId: 'frame-a', file: keep }]);
  const result = repo.relink(created.document.id, [
    { hash: 'b'.repeat(64), path: 'new-folder/turn_002.png', file: add },
  ]);
  assert.equal(result.linked, 2);
  assert.equal(result.missing, 1);
  assert.equal(repo.file(created.document.id, 'frame-a'), keep);
  assert.equal(repo.file(created.document.id, 'frame-b'), add);
});

test('relink uses exact hashes, prefers original paths and refuses ambiguous matches', () => {
  const storage = memoryStorage();
  const repo = createSequenceRepository({ storage, idFactory: prefix => prefix + 'relink' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  const one = { sourceId: 'frame-a' }, two = { sourceId: 'frame-b' };

  const result = repo.relink(created.document.id, [
    { hash: 'a'.repeat(64), path: 'renders/turn_001.png', file: one },
    { hash: 'b'.repeat(64), path: 'new-folder/turn_002.png', file: two },
    { hash: 'f'.repeat(64), path: 'extra.png', file: { extra: true } },
  ]);
  assert.equal(result.linked, 2);
  assert.equal(result.missing, 1);
  assert.deepEqual(result.extras, ['extra.png']);
  assert.deepEqual(result.ambiguous, []);
  assert.equal(repo.file(created.document.id, 'frame-a'), one);
  assert.equal(repo.file(created.document.id, 'frame-b'), two);

  const duplicateDoc = repo.create({
    sources: [
      { id: 'left', name: 'frame.png', path: 'left/frame.png', hash: 'd'.repeat(64), size: 12, type: 'image/png', width: 1, height: 1, valid: true },
      { id: 'right', name: 'frame.png', path: 'right/frame.png', hash: 'd'.repeat(64), size: 12, type: 'image/png', width: 1, height: 1, valid: true },
    ],
  });
  const ambiguous = repo.relink(duplicateDoc.document.id, [
    { path: 'renamed/frame.png', hash: 'd'.repeat(64), file: { maybe: true } },
  ]);
  assert.equal(ambiguous.linked, 0);
  assert.equal(ambiguous.missing, 2);
  assert.equal(ambiguous.ambiguous.length, 1);
  assert.equal(repo.file(duplicateDoc.document.id, 'left'), null);
});

test('two views subscribe to one document; manual order is one undoable transaction', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'views' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  const authorChanges = [];
  const previewChanges = [];
  const closeAuthor = repo.subscribe(created.document.id, doc => authorChanges.push(doc.order));
  const closePreview = repo.subscribe(created.document.id, doc => previewChanges.push(doc.order));

  const moved = repo.move(created.document.id, 0, 1);
  assert.equal(moved.changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'frame-a', 'note']);
  assert.deepEqual(authorChanges.at(-1), ['frame-b', 'frame-a', 'note']);
  assert.deepEqual(previewChanges.at(-1), ['frame-b', 'frame-a', 'note']);
  assert.deepEqual(repo.get(created.document.id).provenance.decisions.at(-1), {
    at: repo.get(created.document.id).provenance.decisions.at(-1).at,
    revision: 1,
    kind: 'manual-reorder',
    sourceId: 'frame-a',
    from: 0,
    to: 1,
  });

  const undone = repo.undo(created.document.id);
  assert.equal(undone.changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-a', 'frame-b', 'note']);
  assert.equal(repo.historyState(created.document.id).canRedo, true);
  assert.equal(repo.get(created.document.id).provenance.decisions.at(-1).kind, 'undo');

  const redone = repo.redo(created.document.id);
  assert.equal(redone.changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'frame-a', 'note']);
  assert.equal(repo.get(created.document.id).provenance.decisions.at(-1).kind, 'redo');
  closeAuthor();
  closePreview();
  const length = authorChanges.length;
  repo.move(created.document.id, 0, 1);
  assert.equal(authorChanges.length, length, 'disposing a view removes only its subscription');
});

test('proposals are explicit, unmatched sources survive and exclusion is reversible', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'proposal' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  const applied = repo.applyProposal(created.document.id, 'turns');
  assert.equal(applied.changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'frame-a']);
  assert.equal(repo.get(created.document.id).sources.length, 3, 'unmatched notes remain a source');
  assert.equal(repo.exclude(created.document.id, 'frame-a').changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b']);
  assert.equal(repo.get(created.document.id).sources.length, 3);
  repo.undo(created.document.id);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'frame-a']);
});

test('excluded sources can be restored without reimporting or deleting the source', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'include' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  repo.exclude(created.document.id, 'frame-a');
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'note']);
  assert.equal(repo.include(created.document.id, 'frame-a').changed, true);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'note', 'frame-a']);
  assert.equal(repo.get(created.document.id).sources.length, 3);
  assert.equal(repo.include(created.document.id, 'frame-a').changed, false, 'a duplicate include is a no-op');
  repo.undo(created.document.id);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'note']);
});

test('playback FPS is constrained and independent of the order history', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'fps' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  assert.equal(repo.setFps(created.document.id, 120).changed, true);
  assert.equal(repo.get(created.document.id).fps, 60);
  repo.undo(created.document.id);
  assert.equal(repo.get(created.document.id).fps, 24);
  assert.equal(repo.setFps(created.document.id, 0).changed, true);
  assert.equal(repo.get(created.document.id).fps, 1);
});

test('playback mode is document state with undo and redo', () => {
  const repo = createSequenceRepository({ storage: memoryStorage(), idFactory: prefix => prefix + 'mode' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  assert.equal(repo.get(created.document.id).mode, 'loop');
  assert.equal(repo.setMode(created.document.id, 'once').changed, true);
  assert.equal(repo.get(created.document.id).mode, 'once');
  repo.undo(created.document.id);
  assert.equal(repo.get(created.document.id).mode, 'loop');
  repo.redo(created.document.id);
  assert.equal(repo.get(created.document.id).mode, 'once');
  assert.equal(repo.setMode(created.document.id, 'invalid').changed, true);
  assert.equal(repo.get(created.document.id).mode, 'loop');
});

test('storage quota failures remain explicit while the current session can continue', () => {
  const storage = {
    get() { return null; },
    set() { throw new Error('quota'); },
  };
  const repo = createSequenceRepository({ storage, idFactory: prefix => prefix + 'quota' });
  const created = repo.create({ sources: sources(), proposals: proposals() });
  assert.equal(created.persisted, false);
  assert.equal(repo.persistenceState(created.document.id), false);
  assert.ok(repo.get(created.document.id), 'the in-memory session still has the document');
  assert.equal(repo.move(created.document.id, 0, 1).persisted, false);
  assert.deepEqual(repo.get(created.document.id).order, ['frame-b', 'frame-a', 'note']);
});
