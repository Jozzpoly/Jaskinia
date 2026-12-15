/* ---------- Frame Maker: Sekwencja jako natywne okno Jaskini (15 Dec 2026) ----------
   One domain document, two native shell views. File bytes stay in this tab; only the small manifest is local.
   Sequence-name analysis proposes orders; the author explicitly accepts or edits them. */
const FMS_SEQ_MAX_HASH_BYTES = 128 * 1024 * 1024;
const FMS_SEQ_GIF_MAX_FRAMES = 500;
const FMS_SEQ_GIF_MAX_TOTAL_PIXELS = 250_000_000;
const FMS_SEQ_MODULES_URL = '/narzedzia/sekwencja/';
let FMS_SEQ_SERVICES = null;
let FMS_SEQ_SERVICES_PROMISE = null;

function fmsSeqServices() {
  if (FMS_SEQ_SERVICES) return Promise.resolve(FMS_SEQ_SERVICES);
  if (!FMS_SEQ_SERVICES_PROMISE) {
    FMS_SEQ_SERVICES_PROMISE = Promise.all([
      import(FMS_SEQ_MODULES_URL + 'sequence-names.mjs?v=20261215-3'),
      import(FMS_SEQ_MODULES_URL + 'dokument.mjs?v=20261215-3'),
      import(FMS_SEQ_MODULES_URL + 'png-inspect.mjs?v=20261215-3'),
      import(FMS_SEQ_MODULES_URL + 'gif-engine.mjs?v=20261215-1'),
    ]).then(([names, model, png, gif]) => {
      const key = '__JASKINIA_FMS_SEQUENCE_REPOSITORY_V2';
      const repo = window[key] || (window[key] = model.createSequenceRepository());
      FMS_SEQ_SERVICES = { names, model, png, gif, repo };
      return FMS_SEQ_SERVICES;
    });
  }
  return FMS_SEQ_SERVICES_PROMISE;
}

function fmsSeqEl(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function fmsSeqButton(text, action, disabled = false, title = '') {
  const b = fmsSeqEl('button', 'jk-tb fms-sq-button', text);
  b.type = 'button';
  b.disabled = !!disabled;
  if (title) b.title = title;
  b.addEventListener('click', action);
  return b;
}

function fmsSeqId(prefix) {
  if (!globalThis.crypto?.randomUUID) throw new Error(t('Ta przeglądarka nie udostępnia bezpiecznych identyfikatorów.'));
  return prefix + globalThis.crypto.randomUUID().replaceAll('-', '');
}

async function fmsSeqHash(file) {
  if (!globalThis.crypto?.subtle || !file || file.size > FMS_SEQ_MAX_HASH_BYTES) return null;
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
}

async function fmsSeqDimensions(file) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    try { return { width: bitmap.width, height: bitmap.height }; }
    finally { bitmap.close?.(); }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Przeglądarka nie dekoduje tego PNG.'));
      image.src = url;
    });
    return { width: image.naturalWidth, height: image.naturalHeight };
  } finally { URL.revokeObjectURL(url); }
}

async function fmsSeqInspect(file, index, report, pngModule) {
  const path = String(file.webkitRelativePath || file.name || 'plik ' + (index + 1)).replaceAll('\\', '/');
  let hash = null, valid = false, error = null, warning = null, width = null, height = null;
  try {
    const header = await pngModule.inspectPng(file);
    width = header.width;
    height = header.height;
    const decoded = await fmsSeqDimensions(file);
    valid = decoded.width === width && decoded.height === height;
    if (!valid) error = 'Wymiary dekodera nie zgadzają się z nagłówkiem PNG.';
  } catch (e) {
    error = e && e.message ? e.message : 'Nie można odczytać pliku.';
  }
  try {
    if (file.size > FMS_SEQ_MAX_HASH_BYTES) warning = 'Plik przekracza 128 MiB — nie otrzyma odcisku do ponownego łączenia.';
    else hash = await fmsSeqHash(file);
    if (!hash && !warning) warning = 'Nie udało się policzyć SHA-256 w tej przeglądarce.';
  } catch {
    warning = 'Nie udało się policzyć SHA-256 w tej przeglądarce.';
  }
  if (report) report(index + 1);
  return {
    id: fmsSeqId('frame_'),
    name: String(file.name || path.split('/').pop()),
    path,
    size: Number(file.size) || 0,
    type: String(file.type || ''),
    hash,
    width,
    height,
    valid,
    error,
    warning,
  };
}

async function fmsSeqInspectAll(files, onProgress, alive, pngModule) {
  const out = [];
  for (let i = 0; i < files.length; i++) {
    if (alive && !alive()) throw new Error('Okno zamknięto podczas importu.');
    const source = await fmsSeqInspect(files[i], i, n => onProgress?.(n, files.length), pngModule);
    source.file = files[i];
    out.push(source);
  }
  return out;
}

function fmsSeqProposal(candidate, sources, analysisEntries, index) {
  return {
    id: 'proposal_' + index,
    pattern: candidate.pattern,
    frameIds: candidate.files.map(frame => sources[analysisEntries[frame.sourceIndex].sourceIndex].id),
    frameCount: candidate.frameCount,
    firstIndex: candidate.firstIndex,
    lastIndex: candidate.lastIndex,
    gaps: candidate.gaps,
    duplicateIndices: candidate.duplicateIndices,
    inconsistentPadding: candidate.inconsistentPadding,
    ambiguousPaths: candidate.ambiguousPaths,
    requiresReview: candidate.requiresReview,
    directory: candidate.directory,
    directoryKnown: candidate.directoryKnown,
  };
}

function fmsSeqWarnings(proposal) {
  const notes = [];
  if (proposal.gaps?.length) notes.push('luki: ' + proposal.gaps.map(g => g.from === g.to ? g.from : g.from + '–' + g.to).join(', '));
  if (proposal.duplicateIndices?.length) notes.push('powtórzone numery: ' + proposal.duplicateIndices.join(', '));
  if (proposal.inconsistentPadding) notes.push('różna liczba zer wiodących');
  if (proposal.ambiguousPaths?.length) notes.push('współdzielone pliki: ' + proposal.ambiguousPaths.join(', '));
  if (!proposal.directoryKnown) notes.push('katalog źródłowy nieznany');
  return notes;
}

function fmsSeqAddBaseStyles() {
  if (document.getElementById('fms-sequence-styles')) return;
  const style = document.createElement('style');
  style.id = 'fms-sequence-styles';
  style.textContent = [
    '.fms-sq{height:100%;overflow:auto;padding:12px;box-sizing:border-box;color:var(--ink)}',
    '.fms-sq-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}',
    '.fms-sq-title{font-size:16px;font-weight:650;margin:0 0 3px}',
    '.fms-sq-sub{font-size:12px;color:var(--ink-2);margin:0}',
    '.fms-sq-tools{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 12px}',
    '.fms-sq-button{min-height:28px;padding:4px 9px}',
    '.fms-sq-download{display:inline-flex;align-items:center;text-decoration:none;color:inherit}',
    '.fms-sq-download[hidden]{display:none}',
    '.fms-sq-panel{border:1px solid var(--line,rgba(128,128,128,.35));border-radius:8px;padding:10px;margin:9px 0;background:var(--plate)}',
    '.fms-sq-panel h3{font-size:13px;font-weight:650;margin:0 0 8px}',
    '.fms-sq-status{font-size:12px;color:var(--ink-2);padding:7px 9px;border-radius:6px;background:var(--plate-2);margin:8px 0}',
    '.fms-sq-status[data-kind="warn"]{color:var(--warn,var(--ink))}',
    '.fms-sq-status[data-kind="good"]{color:var(--good,var(--ink))}',
    '.fms-sq-list{display:flex;flex-direction:column;gap:5px;margin:0;padding:0;list-style:none}',
    '.fms-sq-row{display:flex;align-items:center;gap:8px;min-width:0;padding:7px;border:1px solid var(--line,rgba(128,128,128,.35));border-radius:6px;background:var(--ground,var(--plate-2))}',
    '.fms-sq-row-main{flex:1;min-width:0}',
    '.fms-sq-row-name{font-size:12px;font-weight:600;overflow-wrap:anywhere}',
    '.fms-sq-row-meta{font-size:11px;color:var(--ink-2);overflow-wrap:anywhere}',
    '.fms-sq-row-actions{display:flex;gap:3px;flex-shrink:0}',
    '.fms-sq-tag{font-size:10px;border:1px solid var(--line);border-radius:4px;padding:2px 5px;color:var(--ink-2)}',
    '.fms-sq-proposals{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:7px}',
    '.fms-sq-proposal{border:1px solid var(--line);border-radius:6px;padding:8px;min-width:0}',
    '.fms-sq-proposal strong{display:block;font-size:12px;overflow-wrap:anywhere}',
    '.fms-sq-proposal p{font-size:11px;color:var(--ink-2);margin:5px 0}',
    '.fms-sq-empty{font-size:12px;color:var(--ink-2);padding:8px 0}',
    '.fms-sq-fps{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-2)}',
    '.fms-sq-fps input{width:58px}',
    '.fms-sq-preview{height:100%;min-height:240px;display:flex;flex-direction:column;padding:10px;box-sizing:border-box;gap:8px}',
    '.fms-sq-stage{flex:1;min-height:170px;display:grid;place-items:center;overflow:hidden;border:1px solid var(--line);border-radius:8px;background:repeating-conic-gradient(var(--plate-2) 0% 25%,var(--ground,var(--plate)) 0% 50%) 50% / 24px 24px}',
    '.fms-sq-stage img{max-width:100%;max-height:100%;object-fit:contain;image-rendering:auto}',
    '.fms-sq-transport{display:flex;align-items:center;gap:8px}',
    '.fms-sq-transport input[type="range"]{flex:1;min-width:80px}',
    '.fms-sq-info{font-size:12px;color:var(--ink-2);min-height:18px}',
    '@media(max-width:520px){.fms-sq{padding:8px}.fms-sq-row{align-items:flex-start}.fms-sq-row-actions{flex-wrap:wrap}}',
  ].join('\n');
  document.head.append(style);
}

function renderSequenceAuthor(box, c) {
  fmsSeqAddBaseStyles();
  const root = fmsSeqEl('div', 'jk-pad fms-sq');
  const head = fmsSeqEl('div', 'fms-sq-head');
  const heading = fmsSeqEl('div');
  heading.append(
    fmsSeqEl('h2', 'fms-sq-title', 'Sekwencja'),
    fmsSeqEl('p', 'fms-sq-sub', 'Źródła, analiza i ręczna kolejność. Propozycja automatyki nigdy nie zastępuje decyzji autora.'),
  );
  const summary = fmsSeqEl('div', 'fms-sq-tag', 'DOKUMENT LOKALNY');
  head.append(heading, summary);

  const tools = fmsSeqEl('div', 'fms-sq-tools');
  const fileInput = fmsSeqEl('input');
  fileInput.type = 'file'; fileInput.multiple = true; fileInput.hidden = true;
  const folderInput = fmsSeqEl('input');
  folderInput.type = 'file'; folderInput.multiple = true; folderInput.hidden = true; folderInput.setAttribute('webkitdirectory', '');
  const relinkInput = fmsSeqEl('input');
  relinkInput.type = 'file'; relinkInput.multiple = true; relinkInput.hidden = true;
  const relinkFolderInput = fmsSeqEl('input');
  relinkFolderInput.type = 'file'; relinkFolderInput.multiple = true; relinkFolderInput.hidden = true; relinkFolderInput.setAttribute('webkitdirectory', '');
  const manifestInput = fmsSeqEl('input');
  manifestInput.type = 'file'; manifestInput.accept = '.json,application/json'; manifestInput.hidden = true;
  const newFiles = fmsSeqButton('Nowa sekwencja · pliki', () => fileInput.click());
  const newFolder = fmsSeqButton('Nowa sekwencja · katalog', () => folderInput.click());
  const relinkFiles = fmsSeqButton('Połącz ponownie · pliki', () => relinkInput.click());
  const relinkFolder = fmsSeqButton('Połącz ponownie · katalog', () => relinkFolderInput.click());
  const importManifestButton = fmsSeqButton('Import manifestu', () => manifestInput.click(), true);
  const exportManifestButton = fmsSeqButton('Eksport manifestu', () => exportManifest(), true);
  const gifExportButton = fmsSeqButton('Eksport GIF', () => { void exportGif(); }, true);
  const gifCancelButton = fmsSeqButton('Anuluj eksport', () => cancelGifExport(), true);
  const gifDownload = fmsSeqEl('a', 'jk-tb fms-sq-button fms-sq-download', 'Pobierz GIF');
  gifDownload.hidden = true;
  const gifScaleLabel = fmsSeqEl('label', 'fms-sq-fps', 'Skala GIF');
  const gifScaleSelect = fmsSeqEl('select');
  for (const [value, label] of [['1', '100%'], ['0.75', '75%'], ['0.5', '50%'], ['0.25', '25%'], ['0.125', '12,5%']]) {
    const option = fmsSeqEl('option', '', label);
    option.value = value;
    gifScaleSelect.append(option);
  }
  gifScaleLabel.append(gifScaleSelect);
  gifDownload.setAttribute('aria-label', 'Pobierz wyeksportowany plik GIF');
  const previewButton = fmsSeqButton('Otwórz podgląd', () => {
    const id = c.win.st && c.win.st.documentId;
    if (id) c.openType('sekwencja_podglad', { free: true, fresh: true, st: { documentId: id } });
  }, true);
  const undoButton = fmsSeqButton('Cofnij', () => { const id = c.win.st?.documentId; if (id) services.repo.undo(id); }, true);
  const redoButton = fmsSeqButton('Ponów', () => { const id = c.win.st?.documentId; if (id) services.repo.redo(id); }, true);
  tools.append(newFiles, newFolder, relinkFiles, relinkFolder, importManifestButton, exportManifestButton, gifScaleLabel, gifExportButton, gifCancelButton, gifDownload, previewButton, undoButton, redoButton);
  newFiles.disabled = newFolder.disabled = relinkFiles.disabled = relinkFolder.disabled = true;

  const fpsLabel = fmsSeqEl('label', 'fms-sq-fps', 'FPS');
  const fpsInput = fmsSeqEl('input');
  fpsInput.type = 'number'; fpsInput.min = '1'; fpsInput.max = '60'; fpsInput.step = '1'; fpsInput.value = '24';
  fpsLabel.append(fpsInput);
  const savedSelect = fmsSeqEl('select');
  savedSelect.setAttribute('aria-label', 'Zapisane dokumenty Sekwencji');
  const openSaved = fmsSeqButton('Otwórz zapisany', () => openSavedDocument(), true);
  tools.append(savedSelect, openSaved);

  const modeLabel = fmsSeqEl('label', 'fms-sq-fps', 'Odtwarzanie');
  const modeSelect = fmsSeqEl('select');
  for (const [value, label] of [['loop', 'Pętla'], ['once', 'Jednorazowo']]) {
    const option = fmsSeqEl('option', '', label);
    option.value = value;
    modeSelect.append(option);
  }
  modeLabel.append(modeSelect);

  const status = fmsSeqEl('div', 'fms-sq-status', 'Wybierz pliki lub katalog renderów, aby utworzyć dokument.');
  const proposalPanel = fmsSeqEl('section', 'fms-sq-panel');
  proposalPanel.append(fmsSeqEl('h3', '', 'Propozycje kolejności'));
  const proposalList = fmsSeqEl('div', 'fms-sq-proposals');
  proposalPanel.append(proposalList);

  const orderPanel = fmsSeqEl('section', 'fms-sq-panel');
  orderPanel.append(fmsSeqEl('h3', '', 'Kolejność autora'));
  const orderList = fmsSeqEl('ol', 'fms-sq-list');
  orderPanel.append(orderList);

  const outsidePanel = fmsSeqEl('section', 'fms-sq-panel');
  outsidePanel.append(fmsSeqEl('h3', '', 'Poza sekwencją — źródła pozostają zachowane'));
  const outsideList = fmsSeqEl('ul', 'fms-sq-list');
  outsidePanel.append(outsideList);

  root.append(head, tools, fpsLabel, modeLabel, status, proposalPanel, orderPanel, outsidePanel, fileInput, folderInput, relinkInput, relinkFolderInput, manifestInput);
  box.append(root);

  let alive = true;
  let services = null;
  let unsubscribe = null;
  let lastDoc = null;
  let importing = false;
  let exporting = false;
  let exportToken = 0;
  let exportWorker = null;
  let exportReject = null;
  let exportJobId = null;
  let exportUrl = null;
  c.onDispose(() => {
    alive = false;
    unsubscribe?.();
    exportToken++;
    if (exportReject) { const error = new Error('Okno zamknięte podczas eksportu.'); error.name = 'AbortError'; exportReject(error); exportReject = null; }
    exportWorker?.terminate();
    exportWorker = null;
    if (exportUrl) URL.revokeObjectURL(exportUrl);
    exportUrl = null;
  });

  function setStatus(message, kind = '') {
    status.textContent = message;
    status.dataset.kind = kind;
  }

  function refreshSavedDocuments(selectedId = null) {
    if (!services) return;
    const documents = services.repo.list();
    savedSelect.replaceChildren();
    const empty = fmsSeqEl('option', '', documents.length ? 'Wybierz zapisany dokument…' : 'Brak zapisanych dokumentów');
    empty.value = '';
    savedSelect.append(empty);
    for (const document of documents) {
      const when = document.updatedAt ? new Date(document.updatedAt).toLocaleString() : '';
      const option = fmsSeqEl('option', '', (document.title || 'Sekwencja') + ' · ' + document.sources.length + ' źr. · ' + when);
      option.value = document.id;
      savedSelect.append(option);
    }
    if (selectedId && documents.some(document => document.id === selectedId)) savedSelect.value = selectedId;
    openSaved.disabled = importing || !savedSelect.value;
  }

  function openSavedDocument() {
    if (importing || !services || !savedSelect.value) return;
    const document = services.repo.get(savedSelect.value);
    if (!document) {
      setStatus('Nie można odczytać wybranego manifestu. Nie tworzę pustego zamiennika.', 'warn');
      refreshSavedDocuments();
      return;
    }
    c.win.st.documentId = document.id;
    c.save();
    watchDocument(document.id);
    renderDocument(document);
  }

  function refreshActionButtons(document = lastDoc) {
    const locked = importing || exporting;
    newFiles.disabled = locked || !services;
    newFolder.disabled = locked || !services;
    relinkFiles.disabled = locked || exporting || !services || !document || document.sources.every(source => services.repo.isLinked(document.id, source.id));
    relinkFolder.disabled = relinkFiles.disabled;
    previewButton.disabled = locked || !document;
    exportManifestButton.disabled = locked || !document;
    importManifestButton.disabled = locked || !services;
    openSaved.disabled = locked || exporting || !savedSelect.value;
    gifCancelButton.disabled = !exporting;
    gifScaleSelect.disabled = locked || exporting;
    const activeSources = document ? document.order.map(id => document.sources.find(source => source.id === id)) : [];
    const canExport = !!services?.gif && activeSources.length > 0 && activeSources.every(source => source && source.valid && services.repo.isLinked(document.id, source.id));
    gifExportButton.disabled = locked || exporting || !canExport;
    gifExportButton.textContent = exporting ? 'Eksportuję GIF…' : 'Eksport GIF';
  }

  function setImporting(on) {
    importing = !!on;
    refreshActionButtons();
  }

  function watchDocument(id) {
    unsubscribe?.();
    unsubscribe = services.repo.subscribe(id, renderDocument);
  }

  function sourceLine(source, index, active, doc) {
    const row = fmsSeqEl('li', 'fms-sq-row');
    const main = fmsSeqEl('div', 'fms-sq-row-main');
    const title = fmsSeqEl('div', 'fms-sq-row-name', (index + 1) + '. ' + source.name);
    const linked = services.repo.isLinked(doc.id, source.id);
    let metaText = source.path + ' · ' + (source.width && source.height ? source.width + ' × ' + source.height + ' · ' : '') + Math.round((source.size || 0) / 1024) + ' KB';
    if (!source.valid) metaText += ' · BŁĄD: ' + (source.error || 'niepoprawny obraz');
    else if (!linked) metaText += ' · brak pliku w tej sesji';
    else metaText += ' · gotowe';
    if (source.warning) metaText += ' · ' + source.warning;
    const meta = fmsSeqEl('div', 'fms-sq-row-meta', metaText);
    main.append(title, meta);
    row.append(main);
    const actions = fmsSeqEl('div', 'fms-sq-row-actions');
    if (active) {
      const from = doc.order.indexOf(source.id);
      actions.append(
        fmsSeqButton('↑', () => services.repo.move(doc.id, from, Math.max(0, from - 1)), importing || exporting || from <= 0, 'Przenieś wyżej'),
        fmsSeqButton('↓', () => services.repo.move(doc.id, from, Math.min(doc.order.length - 1, from + 1)), importing || exporting || from < 0 || from >= doc.order.length - 1, 'Przenieś niżej'),
        fmsSeqButton('Poza', () => services.repo.exclude(doc.id, source.id), importing || exporting, 'Wyłącz z sekwencji, nie usuwaj źródła'),
      );
    } else {
      actions.append(fmsSeqButton('Dodaj', () => services.repo.include(doc.id, source.id), importing || exporting, 'Dodaj zachowane źródło do kolejności'));
    }
    row.append(actions);
    return row;
  }

  function renderDocument(document) {
    if (!alive || !services || !document) return;
    lastDoc = document;
    refreshSavedDocuments(document.id);
    refreshActionButtons(document);
    const linked = document.sources.filter(source => services.repo.isLinked(document.id, source.id)).length;
    const missing = document.sources.length - linked;
    const persisted = services.repo.persistenceState(document.id);
    summary.textContent = persisted ? 'MANIFEST LOKALNY' : 'TYLKO TA KARTA';
    previewButton.disabled = importing;
    exportManifestButton.disabled = importing;
    importManifestButton.disabled = importing;
    relinkFiles.disabled = importing || missing === 0;
    relinkFolder.disabled = importing || missing === 0;
    undoButton.disabled = importing || exporting || !services.repo.historyState(document.id).canUndo;
    redoButton.disabled = importing || exporting || !services.repo.historyState(document.id).canRedo;
    fpsInput.disabled = importing || exporting;
    modeSelect.disabled = importing || exporting;
    fpsInput.value = String(document.fps);
    modeSelect.value = document.mode || 'loop';
    if (!persisted) setStatus('Manifest nie został zapisany w localStorage (limit lub odmowa przeglądarki). Dokument żyje tylko w tej karcie — wyeksportuj kopię przed zamknięciem.', 'warn');
    else if (missing) setStatus('Dokument ' + document.id + ' · rewizja ' + document.revision + ' · połączone źródła ' + linked + '/' + document.sources.length + '. Brakujące bajty trzeba wskazać ponownie i dopasować SHA-256.', 'warn');
    else setStatus('Dokument ' + document.id + ' · rewizja ' + document.revision + ' · wszystkie źródła są dostępne w tej karcie.', 'good');

    proposalList.replaceChildren();
    if (!document.proposals.length) proposalList.append(fmsSeqEl('p', 'fms-sq-empty', 'Brak rozpoznanych wzorców numeracji. Możesz ułożyć źródła ręcznie.'));
    for (const proposal of document.proposals) {
      const card = fmsSeqEl('article', 'fms-sq-proposal');
      card.append(fmsSeqEl('strong', '', proposal.pattern + ' · ' + proposal.frameCount + ' plików'));
      const warning = fmsSeqWarnings(proposal);
      card.append(fmsSeqEl('p', '', warning.length ? warning.join(' · ') : 'Numeracja spójna.'));
      card.append(fmsSeqButton('Zastosuj propozycję', () => services.repo.applyProposal(document.id, proposal.id), false, 'Jawnie przyjmij kolejność proponowaną z numeracji'));
      proposalList.append(card);
    }

    const recognized = new Set(document.proposals.flatMap(proposal => proposal.frameIds));
    const unmatched = document.sources.filter(source => !recognized.has(source.id));
    if (unmatched.length) {
      proposalList.append(fmsSeqEl('p', 'fms-sq-empty', 'Poza rozpoznanymi wzorcami: ' + unmatched.map(source => source.name).join(', ') + '. Te wejścia pozostają zachowane i widoczne poniżej.'));
    }

    const byId = new Map(document.sources.map(source => [source.id, source]));
    orderList.replaceChildren();
    if (!document.order.length) orderList.append(fmsSeqEl('li', 'fms-sq-empty', 'Sekwencja nie ma aktywnych klatek.'));
    document.order.forEach((sourceId, index) => {
      const source = byId.get(sourceId);
      if (source) orderList.append(sourceLine(source, index, true, document));
    });

    outsideList.replaceChildren();
    const active = new Set(document.order);
    const outside = document.sources.filter(source => !active.has(source.id));
    if (!outside.length) outsideList.append(fmsSeqEl('li', 'fms-sq-empty', 'Brak źródeł poza kolejnością.'));
    outside.forEach((source, index) => outsideList.append(sourceLine(source, index, false, document)));
  }

  async function beginImport(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || !alive || !services) return;
    if (importing) return;
    try {
      setImporting(true);
      c.busy(true);
      setStatus('Inspekcja ' + files.length + ' lokalnych wejść. Odczytuję sygnaturę, dekoduję obraz i liczę SHA-256...', '');
      const inspected = await fmsSeqInspectAll(files, (at, total) => setStatus('Inspekcja plików: ' + at + '/' + total + '…'), () => alive, services.png);
      if (!alive) return;
      const sources = inspected.map(({ file, ...metadata }) => metadata);
      const analysisEntries = inspected.map((item, sourceIndex) => ({ item, sourceIndex })).filter(entry => entry.item.valid);
      const analysis = services.names.createSequenceManifest(analysisEntries.map(({ item }) => ({ name: item.name, relativePath: item.path })));
      const proposals = analysis.candidates.map((candidate, i) => fmsSeqProposal(candidate, sources, analysisEntries, i));
      const created = services.repo.create({ title: 'Sekwencja', sources, proposals, analyzer: { name: 'jaskinia.sequence-names', version: 1 } });
      services.repo.attachCreated(created.document.id, inspected.map((item, i) => ({ sourceId: sources[i].id, file: item.file })));
      c.win.st.documentId = created.document.id;
      c.save();
      watchDocument(created.document.id);
      const doc = services.repo.get(created.document.id);
      renderDocument(doc);
      if (!created.persisted) setStatus('Sekwencja została utworzona, ale manifest nie zmieścił się w localStorage. Pozostaje dostępna w tej karcie.', 'warn');
    } catch (error) {
      setStatus('Import przerwany: ' + (error && error.message ? error.message : String(error)), 'warn');
    } finally {
      if (alive) { setImporting(false); c.busy(false); }
    }
  }

  async function exportManifest() {
    const id = c.win.st && c.win.st.documentId;
    const manifest = id && services ? services.repo.get(id) : null;
    if (!manifest) return;
    try {
      const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = fmsSeqEl('a');
      link.href = url;
      link.download = 'sekwencja-' + id + '.json';
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus('Wyeksportowano manifest i historię dokumentu. Pliki źródłowe nie są częścią tego JSON.', 'good');
    } catch (error) {
      setStatus('Nie udało się wyeksportować manifestu: ' + (error?.message || String(error)), 'warn');
    }
  }

  async function exportGif() {
    if (!alive || !services?.gif || importing || exporting || !lastDoc) return;
    if (typeof createImageBitmap !== 'function') {
      setStatus('Ta przeglądarka nie obsługuje createImageBitmap, którego wymaga obecny enkoder GIF.', 'warn');
      return;
    }
    const snapshot = services.repo.get(lastDoc.id);
    if (!snapshot || !snapshot.order.length) return;
    const sources = snapshot.order.map(id => snapshot.sources.find(source => source.id === id));
    if (sources.some(source => !source || !source.valid || !services.repo.file(snapshot.id, source.id))) {
      setStatus('Eksport wymaga prawidłowych i podłączonych plików dla każdej aktywnej klatki.', 'warn');
      return;
    }
    const files = sources.map(source => services.repo.file(snapshot.id, source.id));
    if (files.length > FMS_SEQ_GIF_MAX_FRAMES) {
      setStatus('Eksport GIF obsługuje maksymalnie ' + FMS_SEQ_GIF_MAX_FRAMES + ' klatek w tej próbie.', 'warn');
      return;
    }
    const scale = Number(gifScaleSelect.value) || 1;
    const outputWidth = Math.max(1, Math.round(sources[0].width * scale));
    const outputHeight = Math.max(1, Math.round(sources[0].height * scale));
    const totalPixels = outputWidth * outputHeight * files.length;
    if (totalPixels > FMS_SEQ_GIF_MAX_TOTAL_PIXELS) {
      const maximumScale = Math.sqrt(FMS_SEQ_GIF_MAX_TOTAL_PIXELS / (sources[0].width * sources[0].height * files.length));
      const supported = [1, 0.75, 0.5, 0.25, 0.125].filter(value => value <= maximumScale).sort((a, b) => b - a)[0];
      setStatus('Eksport przekracza limit 250 mln pikseli łącznie. Zmniejsz skalę do ' + Math.floor(maximumScale * 100) + '% lub niżej' + (supported ? ' (np. ' + Math.round(supported * 100) + '%).' : '.') , 'warn');
      return;
    }
    const token = ++exportToken;
    const jobId = 'seq-' + snapshot.id + '-' + token;
    const settings = {
      fps: snapshot.fps,
      loop: snapshot.mode === 'loop',
      scale,
      fit: 'contain',
      background: '#ffffff',
      transparent: false,
      dither: false,
    };
    exporting = true;
    refreshActionButtons(snapshot);
    renderDocument(snapshot);
    setStatus('Eksportuję migawkę dokumentu · rewizja ' + snapshot.revision + ' · ' + files.length + ' klatek…');
    c.busy(true);

    const progress = item => {
      if (alive && token === exportToken && item?.message) {
        setStatus(item.message + ' · migawka rewizji ' + snapshot.revision);
      }
    };
    const makeCanvas = (width, height) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    };

    let finishedMessage = null;
    let finishedKind = '';
    try {
      let blob = null;
      if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
        try {
          blob = await new Promise((resolve, reject) => {
            const worker = new Worker(FMS_SEQ_MODULES_URL + 'gif-worker.mjs?v=20261215-1', {
              type: 'module',
              name: 'jaskinia-sequence-gif',
            });
            exportWorker = worker;
            exportJobId = jobId;
            exportReject = reject;
            worker.onmessage = event => {
              const message = event.data || {};
              if (message.jobId !== jobId || token !== exportToken) return;
              if (message.type === 'progress') progress(message.progress);
              else if (message.type === 'done') {
                exportReject = null;
                resolve(message.blob);
              } else if (message.type === 'error') {
                exportReject = null;
                const error = new Error(message.message || 'Eksport GIF nie powiódł się.');
                error.name = message.name || 'Error';
                reject(error);
              }
            };
            worker.onerror = event => {
              exportReject = null;
              reject(new Error(event.message || 'Worker eksportu GIF nie uruchomił się.'));
            };
            worker.postMessage({ type: 'encode', jobId, files, settings });
          });
        } catch (error) {
          if (token !== exportToken || error?.name === 'AbortError') throw error;
          exportWorker?.terminate();
          exportWorker = null;
          exportJobId = null;
          exportReject = null;
          setStatus('Worker GIF niedostępny — kontynuuję lokalnie w karcie.');
        }
      }
      if (!blob) {
        blob = await services.gif.encodeGif(files, settings, {
          createCanvas: makeCanvas,
          isCancelled: () => !alive || token !== exportToken,
          progress,
        });
      }
      if (!alive || token !== exportToken) return;
      if (!(blob instanceof Blob) || !blob.size) throw new Error('Enkoder nie zwrócił pliku GIF.');
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      exportUrl = URL.createObjectURL(blob);
      const safeName = String(snapshot.title || snapshot.id).normalize('NFC')
        .replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || snapshot.id;
      gifDownload.href = exportUrl;
      gifDownload.download = safeName + '-' + snapshot.id + '.gif';
      gifDownload.textContent = 'Pobierz GIF · r.' + snapshot.revision;
      gifDownload.title = 'Wynik migawki dokumentu ' + snapshot.id + ', rewizja ' + snapshot.revision;
      gifDownload.hidden = false;
      finishedMessage = 'GIF gotowy · migawka rewizji ' + snapshot.revision + ' · ' + files.length + ' klatek · ' + (blob.size / 1024 / 1024).toFixed(2) + ' MiB. Kliknij „Pobierz GIF”.';
      finishedKind = 'good';
    } catch (error) {
      if (alive && token === exportToken) {
        finishedMessage = error?.name === 'AbortError' ? 'Eksport anulowany.' : 'Eksport GIF nie powiódł się: ' + (error?.message || String(error));
        finishedKind = 'warn';
      }
    } finally {
      if (exportWorker && exportJobId === jobId) exportWorker.terminate();
      if (exportJobId === jobId) {
        exportWorker = null;
        exportJobId = null;
      }
      if (token === exportToken) {
        exportReject = null;
        exporting = false;
        c.busy(false);
        if (lastDoc) renderDocument(lastDoc);
        refreshActionButtons();
        if (finishedMessage) setStatus(finishedMessage, finishedKind);
      } else if (exporting) {
        // The main-thread fallback cannot be terminated mid-frame; wait for its cancellation check.
        exporting = false;
        if (alive) {
          c.busy(false);
          if (lastDoc) renderDocument(lastDoc);
          refreshActionButtons();
          setStatus('Eksport anulowany. Enkoder zwolnił zasoby.', 'warn');
        }
      }
    }
  }

  function cancelGifExport() {
    if (!exporting) return;
    const jobId = exportJobId;
    exportToken++;
    const hadWorker = !!(exportWorker && jobId);
    if (hadWorker) {
      try { exportWorker.postMessage({ type: 'cancel', jobId }); } catch { /* worker may already be gone */ }
      exportWorker.terminate();
      exportWorker = null;
      exportJobId = null;
    }
    if (exportReject) {
      const reject = exportReject;
      exportReject = null;
      const error = new Error('Eksport anulowany.');
      error.name = 'AbortError';
      reject(error);
    }
    if (!hadWorker && !exportReject) {
      // The fallback checks its cancellation token after the current frame; keep the UI locked until then.
      gifCancelButton.disabled = true;
      if (alive) setStatus('Przerywam po bieżącej klatce i zwalniam zasoby…', 'warn');
      return;
    }
    exporting = false;
    c.busy(false);
    if (alive && lastDoc) renderDocument(lastDoc);
    refreshActionButtons();
    if (alive) setStatus('Eksport anulowany. Poprzedni gotowy plik pozostaje dostępny.', 'warn');
  }

  async function importManifest(fileList) {
    const file = Array.from(fileList || [])[0];
    if (!file || importing || !services || !alive) return;
    if (file.size > 8 * 1024 * 1024) {
      setStatus('Manifest przekracza limit importu 8 MiB. Nie został zaimportowany.', 'warn');
      return;
    }
    try {
      setImporting(true);
      c.busy(true);
      const parsed = JSON.parse(await file.text());
      if (!alive) return;
      const result = services.repo.importDocument(parsed);
      if (result.conflict) {
        setStatus('Istnieje już inny dokument o tym ID. Nie nadpisałem ani nie połączyłem żadnej wersji.', 'warn');
        return;
      }
      if (!result.imported && !result.same) {
        setStatus(result.error || 'Manifest odrzucony. Nie tworzę pustego zamiennika.', 'warn');
        return;
      }
      c.win.st.documentId = result.document.id;
      c.save();
      watchDocument(result.document.id);
      renderDocument(result.document);
      setStatus(
        (result.same ? 'Ten manifest był już zapisany.' : 'Zaimportowano manifest.') +
        (result.persisted ? ' Wskaż ponownie pliki źródłowe — JSON nie zawiera bajtów.' : ' Nie udało się go trwale zapisać w tej przeglądarce.'),
        result.persisted ? 'good' : 'warn',
      );
    } catch (error) {
      setStatus('Manifest nie został zaimportowany: ' + (error?.message || String(error)), 'warn');
    } finally {
      if (alive) { setImporting(false); c.busy(false); }
    }
  }

  async function relink(fileList) {
    const files = Array.from(fileList || []);
    const id = c.win.st && c.win.st.documentId;
    if (!files.length || !id || !alive || !services) return;
    if (importing) return;
    try {
      setImporting(true);
      c.busy(true);
      setStatus('Porównuję lokalne pliki z zapisanym manifestem po SHA-256...', '');
      const inspected = await fmsSeqInspectAll(files, (at, total) => setStatus('Weryfikacja źródeł: ' + at + '/' + total + '…'), () => alive, services.png);
      if (!alive) return;
      const result = services.repo.relink(id, inspected.map(item => ({ path: item.path, name: item.name, hash: item.hash, file: item.file })));
      const message = 'Połączono ' + result.linked + ' · brakujące ' + result.missing + ' · dodatkowe ' + result.extras.length + ' · niejednoznaczne ' + result.ambiguous.length + '.';
      setStatus(message + (result.ambiguous.length ? ' Nie dopasowałem plików o niejednoznacznej tożsamości.' : ''), result.missing || result.ambiguous.length ? 'warn' : 'good');
    } catch (error) {
      setStatus('Łączenie źródeł nie powiodło się: ' + (error && error.message ? error.message : String(error)), 'warn');
    } finally {
      if (alive) { setImporting(false); c.busy(false); }
    }
  }

  fileInput.addEventListener('change', () => { const files = [...fileInput.files]; fileInput.value = ''; void beginImport(files); });
  folderInput.addEventListener('change', () => { const files = [...folderInput.files]; folderInput.value = ''; void beginImport(files); });
  relinkInput.addEventListener('change', () => { const files = [...relinkInput.files]; relinkInput.value = ''; void relink(files); });
  relinkFolderInput.addEventListener('change', () => { const files = [...relinkFolderInput.files]; relinkFolderInput.value = ''; void relink(files); });
  manifestInput.addEventListener('change', () => { const files = [...manifestInput.files]; manifestInput.value = ''; void importManifest(files); });
  fpsInput.addEventListener('change', () => {
    const id = c.win.st && c.win.st.documentId;
    if (id && services) services.repo.setFps(id, fpsInput.value);
  });
  modeSelect.addEventListener('change', () => {
    const id = c.win.st && c.win.st.documentId;
    if (id && services) services.repo.setMode(id, modeSelect.value);
  });
  savedSelect.addEventListener('change', () => {
    openSaved.disabled = importing || !services || !savedSelect.value;
  });

  fmsSeqServices().then(ready => {
    if (!alive) return;
    services = ready;
    refreshSavedDocuments(c.win.st && c.win.st.documentId);
    setImporting(false);
    const id = c.win.st && c.win.st.documentId;
    const document = id ? services.repo.get(id) : null;
    if (document) {
      watchDocument(id);
      renderDocument(document);
    } else if (id) {
      setStatus('Nie odnaleziono dokumentu ' + id + ' w lokalnym manifeście. Nie tworzę pustego zamiennika.', 'warn');
    } else {
      setStatus('Wybierz pliki PNG albo katalog renderów. Kolejność wejścia pozostanie zachowana, a propozycje numeracji będą wymagały jawnego przyjęcia.', '');
      previewButton.disabled = true;
      relinkFiles.disabled = true;
      relinkFolder.disabled = true;
      undoButton.disabled = true;
      redoButton.disabled = true;
    }
  }).catch(error => setStatus('Nie można uruchomić Sekwencji: ' + (error?.message || String(error)), 'warn'));
}

function renderSequencePreview(box, c) {
  fmsSeqAddBaseStyles();
  const root = fmsSeqEl('div', 'jk-pad fms-sq-preview');
  const title = fmsSeqEl('div', 'fms-sq-title', 'Podgląd sekwencji');
  const stage = fmsSeqEl('div', 'fms-sq-stage');
  const image = fmsSeqEl('img');
  image.alt = 'Aktualna klatka sekwencji';
  image.hidden = true;
  stage.append(image);
  const info = fmsSeqEl('div', 'fms-sq-info', 'Oczekiwanie na dokument…');
  const transport = fmsSeqEl('div', 'fms-sq-transport');
  const play = fmsSeqButton('Odtwórz', () => togglePlayback(), true);
  const seek = fmsSeqEl('input');
  seek.type = 'range'; seek.min = '0'; seek.max = '0'; seek.value = '0'; seek.disabled = true;
  const position = fmsSeqEl('span', 'fms-sq-tag', '— / —');
  transport.append(play, seek, position);
  root.append(title, stage, info, transport);
  box.append(root);

  const documentId = c.win.st && c.win.st.documentId;
  let alive = true;
  let services = null;
  let latest = null;
  let unsubscribe = null;
  let currentIndex = 0;
  let playing = false;
  let raf = 0;
  let startedAt = 0;
  let startIndex = 0;
  let imageUrl = null;
  let imageToken = 0;
  let shownSource = null;
  c.onDispose(() => {
    alive = false;
    unsubscribe?.();
    if (raf) cancelAnimationFrame(raf);
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageToken++;
  });

  function stopPlayback() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    play.textContent = 'Odtwórz';
  }

  function clearFrame(message, sourceId = null) {
    imageToken++;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = null;
    image.removeAttribute('src');
    image.hidden = true;
    shownSource = sourceId;
    info.textContent = message;
  }

  function showFrame(index) {
    if (!latest || !latest.order.length) {
      clearFrame('Brak aktywnych klatek.');
      return;
    }
    currentIndex = Math.max(0, Math.min(latest.order.length - 1, index));
    const sourceId = latest.order[currentIndex];
    const source = latest.sources.find(item => item.id === sourceId);
    seek.value = String(currentIndex);
    position.textContent = (currentIndex + 1) + ' / ' + latest.order.length;
    if (!source) {
      clearFrame('Brak źródła w dokumencie.', sourceId);
      return;
    }
    if (!source.valid) {
      clearFrame(source.name + ' · ' + (source.error || 'niepoprawny obraz'), sourceId);
      return;
    }
    const file = services.repo.file(documentId, sourceId);
    if (!file) {
      clearFrame(source.name + ' · brak lokalnych bajtów. W oknie Sekwencja użyj „Połącz ponownie”.');
      return;
    }
    if (shownSource === sourceId && imageUrl) {
      info.textContent = source.name + ' · ' + source.width + ' × ' + source.height;
      return;
    }
    const token = ++imageToken;
    const nextUrl = URL.createObjectURL(file);
    image.onload = () => {
      if (!alive || token !== imageToken) { URL.revokeObjectURL(nextUrl); return; }
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = nextUrl;
      image.hidden = false;
      shownSource = sourceId;
    };
    image.onerror = () => {
      if (token !== imageToken) { URL.revokeObjectURL(nextUrl); return; }
      URL.revokeObjectURL(nextUrl);
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = null;
      image.removeAttribute('src');
      image.hidden = true;
      shownSource = sourceId;
      info.textContent = source.name + ' · przeglądarka nie może wyświetlić źródła.';
    };
    image.src = nextUrl;
    info.textContent = source.name + ' · ' + source.width + ' × ' + source.height;
  }

  function tick(now) {
    if (!playing || !alive) return;
    if (!latest || !latest.order.length) { stopPlayback(); return; }
    const frames = Math.floor((now - startedAt) * latest.fps / 1000);
    let index = startIndex + frames;
    if (latest.mode === 'once' && index >= latest.order.length) {
      index = latest.order.length - 1;
      stopPlayback();
    } else index %= latest.order.length;
    if (index !== currentIndex) showFrame(index);
    if (playing) raf = requestAnimationFrame(tick);
  }

  function togglePlayback() {
    if (!latest || latest.order.length < 2) return;
    if (playing) { stopPlayback(); return; }
    playing = true;
    startIndex = currentIndex;
    startedAt = performance.now();
    play.textContent = 'Pauza';
    raf = requestAnimationFrame(tick);
  }

  seek.addEventListener('input', () => {
    const index = Number(seek.value) || 0;
    showFrame(index);
    if (playing) { startIndex = currentIndex; startedAt = performance.now(); }
  });

  function renderDocument(document) {
    if (!alive || !services || !document) return;
    const oldFps = latest?.fps;
    latest = document;
    seek.disabled = document.order.length < 1;
    seek.max = String(Math.max(0, document.order.length - 1));
    play.disabled = document.order.length < 2;
    if (currentIndex >= document.order.length) currentIndex = Math.max(0, document.order.length - 1);
    if (playing && oldFps && oldFps !== document.fps) {
      startIndex = currentIndex;
      startedAt = performance.now();
    }
    showFrame(currentIndex);
  }

  fmsSeqServices().then(ready => {
    if (!alive) return;
    services = ready;
    const document = documentId ? services.repo.get(documentId) : null;
    if (!document) {
      info.textContent = 'Brak dokumentu. Otwórz okno Sekwencja i utwórz lub wybierz dokument.';
      play.disabled = true;
      seek.disabled = true;
      return;
    }
    unsubscribe = services.repo.subscribe(documentId, renderDocument);
    renderDocument(document);
  }).catch(error => { info.textContent = 'Podgląd nie uruchomił się: ' + (error?.message || String(error)); });
}

ICONS.t_sekwencja = 'M2 3h12v10H2z M5 5.5h6 M5 8h6 M5 10.5h3';
ICONS.t_podglad_sekwencji = 'M2 3h12v10H2z M6 5v6l5-3z';
Object.assign(TYPES, {
  sekwencja: {
    key: 'sekwencja', group: 'studio', name: 'Sekwencja', glyph: 't_sekwencja',
    desc: 'Źródła klatek, analiza numeracji, ręczna kolejność i dokument sekwencji.',
    fill: true, noZoom: true, stKey: st => (st && st.documentId) || '',
    render: renderSequenceAuthor,
  },
  sekwencja_podglad: {
    key: 'sekwencja_podglad', group: 'studio', name: 'Podgląd sekwencji', glyph: 't_podglad_sekwencji',
    desc: 'Niezależny podgląd i zegar dla dokumentu Sekwencji.',
    fill: true, noZoom: true, stKey: st => (st && st.documentId) || '',
    render: renderSequencePreview,
  },
});
