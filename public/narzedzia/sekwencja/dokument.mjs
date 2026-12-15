const SCHEMA = 'jaskinia.frame-sequence';
const VERSION = 2;
const STORAGE_PREFIX = 'jaskinia:sekwencja:v2:';
const HISTORY_LIMIT = 50;
const DOCUMENT_LIMIT_BYTES = 1_500_000;
const MANIFEST_IMPORT_LIMIT_BYTES = 8 * 1024 * 1024;

const clone = value => JSON.parse(JSON.stringify(value));
const normalPath = value => String(value || '').split(String.fromCharCode(92)).join('/').normalize('NFC');
const byteLength = value => new TextEncoder().encode(value).length;

function defaultId(prefix) {
  if (!globalThis.crypto?.randomUUID) throw new Error('Ta przeglądarka nie udostępnia bezpiecznego generatora identyfikatorów.');
  return prefix + globalThis.crypto.randomUUID().replaceAll('-', '');
}

function defaultStorage() {
  return {
    get(key) {
      try { return globalThis.localStorage?.getItem(key) ?? null; }
      catch { return null; }
    },
    set(key, value) {
      if (!globalThis.localStorage) throw new Error('localStorage jest niedostępny.');
      globalThis.localStorage.setItem(key, value);
    },
    keys(prefix) {
      try {
        const keys = [];
        for (let i = 0; i < globalThis.localStorage.length; i++) {
          const key = globalThis.localStorage.key(i);
          if (typeof key === 'string' && key.startsWith(prefix)) keys.push(key);
        }
        return keys;
      } catch { return []; }
    },
  };
}

function isRecord(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function validViewState(state, sourceIds) {
  if (!isRecord(state) || !Array.isArray(state.order)) return false;
  const seen = new Set();
  if (state.order.some(id => {
    if (typeof id !== 'string' || !sourceIds.has(id) || seen.has(id)) return true;
    seen.add(id);
    return false;
  })) return false;
  return Number.isInteger(state.fps) && state.fps >= 1 && state.fps <= 60
    && (state.mode === 'loop' || state.mode === 'once');
}

function validDocument(value, id) {
  if (!isRecord(value) || value.schema !== SCHEMA || value.version !== VERSION || value.id !== id || typeof id !== 'string' || !id) return false;
  if (typeof value.title !== 'string' || value.title.length > 120 || !Number.isInteger(value.revision) || value.revision < 0) return false;
  if (!Number.isFinite(value.createdAt) || !Number.isFinite(value.updatedAt)) return false;
  if (!Array.isArray(value.sources) || !Array.isArray(value.order) || !Array.isArray(value.proposals)) return false;

  const sourceIds = new Set();
  for (const source of value.sources) {
    if (!isRecord(source) || typeof source.id !== 'string' || !source.id || sourceIds.has(source.id)) return false;
    if (typeof source.name !== 'string' || typeof source.path !== 'string' || typeof source.valid !== 'boolean') return false;
    if (!Number.isFinite(source.size) || source.size < 0) return false;
    if (source.hash !== null && (typeof source.hash !== 'string' || !/^[a-f0-9]{64}$/.test(source.hash))) return false;
    if (source.width !== null && (!Number.isInteger(source.width) || source.width < 1)) return false;
    if (source.height !== null && (!Number.isInteger(source.height) || source.height < 1)) return false;
    if (source.type !== undefined && typeof source.type !== 'string') return false;
    if (source.error !== undefined && source.error !== null && typeof source.error !== 'string') return false;
    if (source.warning !== undefined && source.warning !== null && typeof source.warning !== 'string') return false;
    sourceIds.add(source.id);
  }

  const ordered = new Set(value.order);
  if (ordered.size !== value.order.length || !value.order.every(frameId => typeof frameId === 'string' && sourceIds.has(frameId))) return false;
  if (!Number.isInteger(value.fps) || value.fps < 1 || value.fps > 60) return false;
  if (value.mode !== 'loop' && value.mode !== 'once') return false;

  for (const proposal of value.proposals) {
    if (!isRecord(proposal) || typeof proposal.id !== 'string' || typeof proposal.pattern !== 'string') return false;
    if (!Array.isArray(proposal.frameIds) || !Number.isInteger(proposal.frameCount) || proposal.frameCount !== proposal.frameIds.length) return false;
    const proposalIds = new Set(proposal.frameIds);
    if (proposalIds.size !== proposal.frameIds.length || !proposal.frameIds.every(frameId => typeof frameId === 'string' && sourceIds.has(frameId))) return false;
    for (const field of ['gaps', 'duplicateIndices', 'ambiguousPaths']) {
      if (proposal[field] !== undefined && !Array.isArray(proposal[field])) return false;
    }
    if (proposal.gaps && proposal.gaps.some(gap => !isRecord(gap) || typeof gap.from !== 'string' || typeof gap.to !== 'string')) return false;
    if (proposal.duplicateIndices && proposal.duplicateIndices.some(index => typeof index !== 'string')) return false;
    if (proposal.ambiguousPaths && proposal.ambiguousPaths.some(path => typeof path !== 'string')) return false;
    if (proposal.requiresReview !== undefined && typeof proposal.requiresReview !== 'boolean') return false;
  }

  const provenance = value.provenance;
  if (!isRecord(provenance) || !Array.isArray(provenance.sourceHashes) || !Array.isArray(provenance.decisions)) return false;
  if (provenance.sourceHashes.length !== sourceIds.size) return false;
  const hashes = new Map();
  for (const item of provenance.sourceHashes) {
    if (!isRecord(item) || typeof item.sourceId !== 'string' || !sourceIds.has(item.sourceId) || hashes.has(item.sourceId)) return false;
    if (item.sha256 !== null && (typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256))) return false;
    if (item.path !== undefined && typeof item.path !== 'string') return false;
    hashes.set(item.sourceId, item.sha256);
  }
  if ([...sourceIds].some(sourceId => !hashes.has(sourceId))) return false;
  if (provenance.analyzer !== null && (!isRecord(provenance.analyzer) || typeof provenance.analyzer.name !== 'string' || !Number.isInteger(provenance.analyzer.version) || provenance.analyzer.version < 1)) return false;
  if (provenance.decisions.length > 200 || provenance.decisions.some(decision =>
    !isRecord(decision) || typeof decision.kind !== 'string' || !Number.isFinite(decision.at)
    || !Number.isInteger(decision.revision) || decision.revision < 0
  )) return false;

  const history = value.history;
  if (!isRecord(history) || !Array.isArray(history.past) || !Array.isArray(history.future)) return false;
  if (history.past.length > HISTORY_LIMIT || history.future.length > HISTORY_LIMIT) return false;
  if (history.past.some(state => !validViewState(state, sourceIds)) || history.future.some(state => !validViewState(state, sourceIds))) return false;
  return true;
}

function viewState(document) {
  return {
    order: [...document.order],
    fps: document.fps,
    mode: document.mode,
  };
}

function restoreViewState(document, state) {
  const validIds = new Set(document.sources.map(source => source.id));
  const seen = new Set();
  const proposed = isRecord(state) && Array.isArray(state.order) ? state.order : [];
  document.order = proposed.filter(id => {
    if (!validIds.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  document.fps = Math.max(1, Math.min(60, Math.round(Number(state?.fps) || 24)));
  document.mode = state?.mode === 'once' ? 'once' : 'loop';
}

export function createSequenceRepository({ storage = defaultStorage(), idFactory = defaultId } = {}) {
  const documents = new Map();
  const files = new Map();
  const listeners = new Map();
  const persistence = new Map();

  function storageKey(id) { return STORAGE_PREFIX + id; }

  function load(id) {
    if (documents.has(id)) return documents.get(id);
    let value = null;
    try {
      const raw = storage.get(storageKey(id));
      if (raw) value = JSON.parse(raw);
    } catch { value = null; }
    if (!validDocument(value, id)) return null;
    documents.set(id, value);
    persistence.set(id, true);
    return value;
  }

  function save(document) {
    const raw = JSON.stringify(document);
    if (byteLength(raw) > DOCUMENT_LIMIT_BYTES) {
      persistence.set(document.id, false);
      return false;
    }
    try {
      storage.set(storageKey(document.id), raw);
      persistence.set(document.id, true);
      return true;
    } catch {
      persistence.set(document.id, false);
      return false;
    }
  }

  function notify(id) {
    const document = load(id);
    if (!document) return;
    const snapshot = clone(document);
    for (const listener of listeners.get(id) || []) {
      try { listener(snapshot); } catch { /* jeden widok nie blokuje pozostałych */ }
    }
  }

  function recordDecision(document, decision) {
    if (!decision) return;
    document.provenance ||= { analyzer: null, sourceHashes: [], decisions: [] };
    document.provenance.decisions ||= [];
    document.provenance.decisions.push({ at: Date.now(), revision: document.revision, ...decision });
    if (document.provenance.decisions.length > 200) document.provenance.decisions.splice(0, document.provenance.decisions.length - 200);
  }

  function transact(id, change, decision) {
    const document = load(id);
    if (!document) return { changed: false, persisted: false };
    const before = viewState(document);
    change(document);
    const after = viewState(document);
    if (JSON.stringify(before) === JSON.stringify(after)) return { changed: false, persisted: persistence.get(id) !== false };
    document.history ||= { past: [], future: [] };
    document.history.past.push(before);
    document.history.past = document.history.past.slice(-HISTORY_LIMIT);
    document.history.future = [];
    document.revision = (document.revision || 0) + 1;
    document.updatedAt = Date.now();
    recordDecision(document, typeof decision === 'function' ? decision(document, before) : decision);
    const persisted = save(document);
    notify(id);
    return { changed: true, persisted };
  }

  function create({ title = 'Nowa sekwencja', sources, order = null, proposals = [], fps = 24, mode = 'loop', analyzer = null }) {
    if (!Array.isArray(sources) || !sources.length) throw new TypeError('Dokument sekwencji wymaga co najmniej jednego źródła.');
    const ids = new Set(sources.map(source => source && source.id));
    if (ids.size !== sources.length || sources.some(source => !source || typeof source.id !== 'string' || !source.id)) {
      throw new TypeError('Każde źródło musi mieć własny, niepusty identyfikator.');
    }
    const now = Date.now();
    const id = idFactory('seq_');
    const document = {
      schema: SCHEMA,
      version: VERSION,
      id,
      title: String(title).slice(0, 120),
      revision: 0,
      createdAt: now,
      updatedAt: now,
      sources: clone(sources),
      order: order == null ? sources.map(source => source.id) : [...order],
      proposals: clone(proposals),
      provenance: {
        analyzer: analyzer ? { name: String(analyzer.name || 'unknown'), version: Number(analyzer.version) || 1 } : null,
        sourceHashes: sources.map(source => ({ sourceId: source.id, path: source.path || '', sha256: source.hash || null })),
        decisions: [],
      },
      fps: Math.max(1, Math.min(60, Math.round(Number(fps) || 24))),
      mode: mode === 'once' ? 'once' : 'loop',
      history: { past: [], future: [] },
    };
    const validOrder = new Set(document.order);
    const validSourceIds = new Set(sources.map(source => source.id));
    if (validOrder.size !== document.order.length || [...validOrder].some(sourceId => !validSourceIds.has(sourceId))) {
      throw new TypeError('Kolejność zawiera nieznane albo powtórzone źródło.');
    }
    if (!validDocument(document, id)) {
      throw new TypeError('Dokument sekwencji nie spełnia schematu v2.');
    }
    documents.set(id, document);
    files.set(id, new Map());
    const persisted = save(document);
    notify(id);
    return { document: clone(document), persisted };
  }

  function get(id) {
    const document = load(id);
    return document ? clone(document) : null;
  }

  function importDocument(value) {
    let encoded;
    try { encoded = JSON.stringify(value); } catch {
      return { imported: false, conflict: false, error: 'Manifest nie daje się zapisać jako JSON.' };
    }
    if (typeof encoded !== 'string' || byteLength(encoded) > MANIFEST_IMPORT_LIMIT_BYTES) {
      return { imported: false, conflict: false, error: 'Manifest przekracza limit importu 8 MiB.' };
    }
    let imported;
    try { imported = JSON.parse(encoded); } catch {
      return { imported: false, conflict: false, error: 'Manifest nie jest poprawnym JSON.' };
    }
    const id = imported && imported.id;
    if (!validDocument(imported, id)) {
      return { imported: false, conflict: false, error: 'Manifest nie ma obsługiwanego schematu albo jest niekompletny.' };
    }
    const existing = load(id);
    if (existing) {
      const same = JSON.stringify(existing) === JSON.stringify(imported);
      return {
        imported: false,
        conflict: !same,
        same,
        document: clone(existing),
        persisted: persistenceState(id),
      };
    }
    documents.set(id, imported);
    files.set(id, new Map());
    const persisted = save(imported);
    notify(id);
    return { imported: true, conflict: false, same: false, document: clone(imported), persisted };
  }

  function list() {
    const ids = new Set(documents.keys());
    try {
      for (const key of storage.keys?.(STORAGE_PREFIX) || []) {
        if (typeof key === 'string' && key.startsWith(STORAGE_PREFIX)) ids.add(key.slice(STORAGE_PREFIX.length));
      }
    } catch { /* lista z pamięci nadal zostaje dostępna */ }
    return [...ids].map(id => get(id)).filter(Boolean).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  function subscribe(id, listener) {
    if (typeof listener !== 'function') throw new TypeError('listener musi być funkcją.');
    if (!load(id)) return () => {};
    if (!listeners.has(id)) listeners.set(id, new Set());
    const group = listeners.get(id);
    group.add(listener);
    listener(clone(load(id)));
    return () => {
      group.delete(listener);
      if (!group.size) listeners.delete(id);
    };
  }

  function attachCreated(id, entries) {
    const document = load(id);
    if (!document) return { linked: 0, missing: 0 };
    const allowed = new Set(document.sources.map(source => source.id));
    const map = new Map();
    for (const entry of entries || []) {
      if (allowed.has(entry?.sourceId) && entry.file) map.set(entry.sourceId, entry.file);
    }
    files.set(id, map);
    notify(id);
    return { linked: map.size, missing: document.sources.length - map.size };
  }

  function relink(id, entries) {
    const document = load(id);
    if (!document) return { linked: 0, missing: 0, extras: [], ambiguous: [] };
    const available = document.sources.filter(source => typeof source.hash === 'string' && source.hash);
    const used = new Set();
    const linked = new Map(files.get(id) || []);
    const extras = [];
    const ambiguous = [];

    for (const entry of entries || []) {
      if (!entry || !entry.file || typeof entry.hash !== 'string' || !entry.hash) {
        extras.push(entry?.path || entry?.name || 'nieznany plik');
        continue;
      }
      const candidates = available.filter(source => !used.has(source.id) && source.hash === entry.hash);
      const exactPath = candidates.filter(source => normalPath(source.path) === normalPath(entry.path));
      let match = null;
      if (exactPath.length === 1) match = exactPath[0];
      else if (exactPath.length > 1 || candidates.length > 1) {
        ambiguous.push({ path: entry.path || entry.name, sourceIds: candidates.map(source => source.id) });
        continue;
      } else if (candidates.length === 1) match = candidates[0];

      if (!match) {
        extras.push(entry.path || entry.name || 'nieznany plik');
        continue;
      }
      used.add(match.id);
      linked.set(match.id, entry.file);
    }

    files.set(id, linked);
    notify(id);
    return {
      linked: linked.size,
      missing: document.sources.length - linked.size,
      extras,
      ambiguous,
    };
  }

  function file(id, sourceId) {
    return files.get(id)?.get(sourceId) || null;
  }

  function isLinked(id, sourceId) {
    return !!file(id, sourceId);
  }

  function persistenceState(id) {
    if (persistence.has(id)) return persistence.get(id) !== false;
    return !!load(id);
  }

  function move(id, from, to) {
    return transact(id, document => {
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= document.order.length || to >= document.order.length || from === to) return;
      const [frame] = document.order.splice(from, 1);
      document.order.splice(to, 0, frame);
    }, (document, before) => ({ kind: 'manual-reorder', sourceId: before.order[from], from, to }));
  }

  function applyProposal(id, proposalId) {
    return transact(id, document => {
      const proposal = document.proposals.find(item => item.id === proposalId);
      if (!proposal || !Array.isArray(proposal.frameIds)) return;
      const known = new Set(document.sources.map(source => source.id));
      if (proposal.frameIds.some(frameId => !known.has(frameId))) return;
      const unique = new Set(proposal.frameIds);
      if (unique.size !== proposal.frameIds.length) return;
      document.order = [...proposal.frameIds];
    }, { kind: 'accept-analysis-proposal', proposalId });
  }

  function exclude(id, sourceId) {
    return transact(id, document => {
      document.order = document.order.filter(frameId => frameId !== sourceId);
    }, { kind: 'exclude-source-from-order', sourceId });
  }

  function include(id, sourceId) {
    return transact(id, document => {
      if (!document.sources.some(source => source.id === sourceId) || document.order.includes(sourceId)) return;
      document.order.push(sourceId);
    }, { kind: 'restore-source-to-order', sourceId });
  }

  function setFps(id, fps) {
    const value = Number(fps);
    if (!Number.isFinite(value)) return { changed: false, persisted: persistenceState(id) };
    return transact(id, document => { document.fps = Math.max(1, Math.min(60, Math.round(value))); }, { kind: 'set-fps', fps: Math.max(1, Math.min(60, Math.round(value))) });
  }

  function setMode(id, mode) {
    const value = mode === 'once' ? 'once' : 'loop';
    return transact(id, document => { document.mode = value; }, { kind: 'set-playback-mode', mode: value });
  }

  function undo(id) {
    const document = load(id);
    if (!document) return { changed: false, persisted: false };
    const previous = document.history?.past?.pop();
    if (!previous) return { changed: false, persisted: persistenceState(id) };
    document.history.future ||= [];
    document.history.future.push(viewState(document));
    restoreViewState(document, previous);
    document.revision = (document.revision || 0) + 1;
    document.updatedAt = Date.now();
    recordDecision(document, { kind: 'undo' });
    const persisted = save(document);
    notify(id);
    return { changed: true, persisted };
  }

  function redo(id) {
    const document = load(id);
    if (!document) return { changed: false, persisted: false };
    const next = document.history?.future?.pop();
    if (!next) return { changed: false, persisted: persistenceState(id) };
    document.history.past ||= [];
    document.history.past.push(viewState(document));
    document.history.past = document.history.past.slice(-HISTORY_LIMIT);
    restoreViewState(document, next);
    document.revision = (document.revision || 0) + 1;
    document.updatedAt = Date.now();
    recordDecision(document, { kind: 'redo' });
    const persisted = save(document);
    notify(id);
    return { changed: true, persisted };
  }

  function historyState(id) {
    const document = load(id);
    return {
      canUndo: !!document?.history?.past?.length,
      canRedo: !!document?.history?.future?.length,
    };
  }

  return { create, get, importDocument, list, subscribe, attachCreated, relink, file, isLinked, persistenceState, move, applyProposal, exclude, include, setFps, setMode, undo, redo, historyState };
}
