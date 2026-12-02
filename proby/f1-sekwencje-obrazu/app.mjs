import { analyzeSequenceNames, naturalCompare } from './sequence-names.mjs';
import { frameAtTime } from './playback.mjs';

const el = (id) => document.getElementById(id);
const MANUAL_SEQUENCE = '__manual_sequence__';

const state = {
  files: [],
  candidates: [],
  frames: [],
  currentIndex: 0,
  playing: false,
  startedAt: 0,
  startFrame: 0,
  raf: 0,
  previewToken: 0,
  currentUrl: null,
};

const controls = {
  fileInput: el('file-input'),
  folderInput: el('folder-input'),
  candidateSelect: el('candidate-select'),
  frameList: el('frame-list'),
  preview: el('preview-image'),
  stageEmpty: el('stage-empty'),
  fps: el('fps-input'),
  mode: el('playback-mode'),
  play: el('play-button'),
  seek: el('frame-seek'),
};

function setStatus(message, bad = false) {
  el('import-status').textContent = message;
  el('import-status').style.color = bad ? 'var(--danger)' : 'var(--muted)';
}

function extensionIsPng(file) {
  return file.type === 'image/png' || /\.png$/iu.test(file.name);
}

function filePath(file) {
  return file.webkitRelativePath || file.name;
}

async function inspectFile(file) {
  if (!extensionIsPng(file)) return { file, valid: false, error: 'To nie jest PNG' };
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    return { file, valid: true, width: bitmap.width, height: bitmap.height };
  } catch (error) {
    return { file, valid: false, error: error instanceof Error ? error.message : 'Nie można odczytać obrazu' };
  } finally {
    bitmap?.close();
  }
}

async function inspectFiles(files) {
  const results = new Array(files.length);
  let next = 0;
  const worker = async () => {
    while (true) {
      const index = next++;
      if (index >= files.length) return;
      results[index] = await inspectFile(files[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(2, files.length) }, worker));
  return results;
}

function selectedCandidate() {
  const id = controls.candidateSelect.value;
  return state.candidates.find((candidate) => candidate.id === id) || null;
}

function buildCandidateOptions(analysis) {
  controls.candidateSelect.replaceChildren();
  const manual = document.createElement('option');
  manual.value = MANUAL_SEQUENCE;
  manual.textContent = `Ręczna sekwencja — wszystkie poprawne PNG (${state.files.filter((item) => item.valid).length})`;
  controls.candidateSelect.append(manual);

  for (const candidate of analysis.candidates) {
    const option = document.createElement('option');
    option.value = candidate.id;
    const warning = candidate.requiresReview ? ' · sprawdź' : '';
    option.textContent = `${candidate.pattern} · ${candidate.frameCount} plików${warning}`;
    controls.candidateSelect.append(option);
  }
  controls.candidateSelect.disabled = state.files.filter((item) => item.valid).length === 0;

  if (analysis.candidates.length) {
    controls.candidateSelect.value = analysis.candidates[0].id;
    chooseCandidate(analysis.candidates[0]);
  } else {
    chooseManualSequence();
  }
}

function chooseManualSequence() {
  controls.candidateSelect.value = MANUAL_SEQUENCE;
  state.frames = [...state.files]
    .sort((a, b) => naturalCompare(filePath(a.file), filePath(b.file)));
  el('sequence-notice').textContent = 'Sekwencja ręczna obejmuje wszystkie poprawne PNG. Wstępna kolejność wynika z nazw plików — sprawdź ją i w razie potrzeby popraw.';
  el('sequence-notice').className = 'notice warning';
  el('sort-state').textContent = 'KOLEJNOŚĆ ROBOCZA';
}
function chooseCandidate(candidate) {
  if (controls.candidateSelect.value === MANUAL_SEQUENCE) {
    chooseManualSequence();
    return;
  }
  if (!candidate) return;
  controls.candidateSelect.value = candidate.id;
  const byFile = new Map(state.files.map((item) => [item.file, item]));
  state.frames = candidate.files.map((entry) => byFile.get(entry.input)).filter(Boolean);
  const warnings = [];
  if (candidate.gaps.length) warnings.push(`luki: ${candidate.gaps.map((gap) => gap.from === gap.to ? gap.from : `${gap.from}–${gap.to}`).join(', ')}`);
  if (candidate.duplicateIndices.length) warnings.push(`powtórzone numery: ${candidate.duplicateIndices.join(', ')}`);
  if (candidate.inconsistentPadding) warnings.push('różna liczba zer wiodących');
  if (candidate.ambiguousPaths.length) warnings.push('konkurencyjne wzorce numeracji');
  if (!candidate.directoryKnown) warnings.push('katalog źródłowy nieznany');
  if (candidate.distinctFrameCount < 3) warnings.push('mniej niż 3 różne numery');
  const includedFiles = new Set(candidate.files.map((entry) => entry.input));
  const outsideCount = state.files.filter((item) => !includedFiles.has(item.file)).length;
  if (outsideCount > 0) warnings.push(`${outsideCount} plików pozostaje poza tą grupą — wybierz sekwencję ręczną, aby je dołączyć`);
  const notice = el('sequence-notice');
  if (warnings.length) {
    notice.textContent = `Wymaga weryfikacji: ${warnings.join(' · ')}. Niczego nie usunięto; sprawdź listę i kolejność.`;
    notice.className = 'notice warning';
    el('sort-state').textContent = 'WYMAGA SPRAWDZENIA';
  } else {
    notice.textContent = `Rozpoznano ${candidate.pattern}. Kolejność oparta na numerach klatek.`;
    notice.className = 'notice good';
    el('sort-state').textContent = 'NUMERACJA';
  }
}

function renderFrameList() {
  controls.frameList.replaceChildren();
  el('sequence-count').textContent = `${state.frames.length} klatek`;
  el('total-frames').textContent = `/ ${state.frames.length || '—'}`;
  el('file-count').textContent = `${state.files.length} plików`;
  if (!state.frames.length) {
    const item = document.createElement('li');
    item.className = 'empty';
    item.textContent = 'Brak poprawnych klatek w tej sekwencji.';
    controls.frameList.append(item);
    return;
  }
  state.frames.forEach((frame, index) => {
    const row = document.createElement('li');
    row.className = 'frame-row';
    const number = document.createElement('span');
    number.className = 'frame-index';
    number.textContent = String(index + 1).padStart(2, '0');
    const nameWrap = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'frame-name';
    name.title = filePath(frame.file);
    name.textContent = frame.file.name;
    const meta = document.createElement('div');
    meta.className = 'frame-meta';
    meta.textContent = frame.valid ? `${frame.width} × ${frame.height}` : `BŁĄD: ${frame.error}`;
    nameWrap.append(name, meta);
    const tools = document.createElement('div');
    tools.className = 'frame-tools';
    for (const [label, delta, disabled] of [
      ['↑', -1, index === 0], ['↓', 1, index === state.frames.length - 1],
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tiny-button';
      button.textContent = label;
      button.title = delta < 0 ? 'Przenieś wyżej' : 'Przenieś niżej';
      button.disabled = disabled;
      button.addEventListener('click', () => moveFrame(index, index + delta));
      tools.append(button);
    }
    if (!frame.valid) {
      const skip = document.createElement('button');
      skip.type = 'button';
      skip.className = 'tiny-button';
      skip.textContent = '×';
      skip.title = 'Pomiń tę klatkę w sekwencji; oryginalny plik pozostaje bez zmian';
      skip.addEventListener('click', () => skipFrame(index));
      tools.append(skip);
    }
    row.append(number, nameWrap, tools);
    row.addEventListener('click', (event) => {
      if (event.target instanceof HTMLButtonElement) return;
      state.currentIndex = index;
      stopPlayback();
      updatePreview();
    });
    controls.frameList.append(row);
  });
}

function moveFrame(from, to) {
  if (to < 0 || to >= state.frames.length) return;
  const [frame] = state.frames.splice(from, 1);
  state.frames.splice(to, 0, frame);
  state.currentIndex = to;
  stopPlayback();
  renderFrameList();
  updatePreview();
  el('sequence-notice').textContent = 'Kolejność została zmieniona ręcznie. Oryginalne pliki i nazwy pozostały bez zmian.';
  el('sequence-notice').className = 'notice';
  el('sort-state').textContent = 'KOLEJNOŚĆ RĘCZNA';
}

function skipFrame(index) {
  const frame = state.frames[index];
  if (!frame || frame.valid) return;
  state.frames.splice(index, 1);
  state.currentIndex = Math.max(0, Math.min(state.currentIndex, state.frames.length - 1));
  stopPlayback();
  renderFrameList();
  updateControls();
  updatePreview();
  el('sequence-notice').textContent = 'Nieczytelna klatka została pominięta w bieżącej sekwencji. Oryginalny plik nie został usunięty ani zmieniony.';
  el('sequence-notice').className = 'notice';
}

function updatePreview() {
  const frame = state.frames[state.currentIndex];
  const token = ++state.previewToken;
  if (!frame?.valid) {
    if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
    state.currentUrl = null;
    controls.preview.removeAttribute('src');
    controls.preview.hidden = true;
    el('stage-empty').hidden = false;
    el('preview-state').textContent = frame ? 'Błędny plik' : 'Brak klatki';
    return;
  }
  const url = URL.createObjectURL(frame.file);
  const probe = new Image();
  probe.onload = () => {
    if (token !== state.previewToken) {
      URL.revokeObjectURL(url);
      return;
    }
    const previousUrl = state.currentUrl;
    state.currentUrl = url;
    controls.preview.src = url;
    controls.preview.hidden = false;
    el('stage-empty').hidden = true;
    el('preview-state').textContent = `${frame.width} × ${frame.height}`;
    el('current-frame').textContent = String(state.currentIndex + 1);
    controls.seek.value = String(state.currentIndex);
    if (previousUrl) URL.revokeObjectURL(previousUrl);
  };
  probe.onerror = () => {
    URL.revokeObjectURL(url);
    if (token === state.previewToken) {
      el('preview-state').textContent = 'Błąd dekodowania';
      setStatus(`Nie można wyświetlić ${frame.file.name}.`, true);
    }
  };
  probe.src = url;
}

function tick(now) {
  if (!state.playing) return;
  const fps = Math.max(1, Math.min(60, Number(controls.fps.value) || 24));
  const mode = controls.mode.value;
  const elapsed = now - state.startedAt;
  const index = frameAtTime({ elapsedMs: elapsed, fps, frameCount: state.frames.length, mode, startFrame: state.startFrame });
  if (index !== state.currentIndex) {
    state.currentIndex = index;
    updatePreview();
  }
  state.raf = requestAnimationFrame(tick);
}

function startPlayback() {
  if (state.frames.length < 2 || state.frames.some((item) => !item.valid)) return;
  if (state.playing) return;
  state.playing = true;
  state.startedAt = performance.now();
  state.startFrame = state.currentIndex;
  controls.play.textContent = 'Pauza';
  state.raf = requestAnimationFrame(tick);
}

function stopPlayback() {
  state.playing = false;
  cancelAnimationFrame(state.raf);
  controls.play.textContent = 'Odtwórz';
}

function updateControls() {
  const hasInvalidFrame = state.frames.some((item) => !item.valid);
  controls.play.disabled = state.frames.length < 2 || hasInvalidFrame;
  controls.seek.disabled = state.frames.length < 1;
  controls.seek.max = String(Math.max(0, state.frames.length - 1));
  controls.fps.disabled = state.frames.length < 2 || hasInvalidFrame;
  controls.mode.disabled = state.frames.length < 2 || hasInvalidFrame;
  el('previous-frame').disabled = state.frames.length < 2;
  el('next-frame').disabled = state.frames.length < 2;
  const notice = el('sequence-notice');
  const invalidMessage = 'Co najmniej jedna klatka jest nieczytelna; odtwarzanie pozostaje wyłączone, dopóki jej nie rozstrzygniesz.';
  if (hasInvalidFrame && !notice.textContent.includes(invalidMessage)) {
    notice.textContent += ` ${invalidMessage}`;
    notice.className = 'notice warning';
  }
}

async function importFiles(fileList) {
  stopPlayback();
  const incoming = [...fileList];
  const files = incoming.filter((file) => extensionIsPng(file));
  const unsupportedCount = incoming.length - files.length;
  if (!files.length) {
    setStatus(incoming.length ? `Pominięto ${unsupportedCount} plików spoza PNG.` : 'Nie wybrano plików.', true);
    return;
  }
  setStatus(`Sprawdzam ${files.length} plików…`);
  state.files = await inspectFiles(files);
  const valid = state.files.filter((item) => item.valid).length;
  const analysis = analyzeSequenceNames(state.files.map((item) => item.file));
  state.candidates = analysis.candidates;
  buildCandidateOptions(analysis);
  state.currentIndex = 0;
  renderFrameList();
  const rejected = state.files.length - valid;
  const notes = [];
  if (rejected) notes.push(`błędne PNG: ${rejected}`);
  if (unsupportedCount) notes.push(`pominięte pliki spoza PNG: ${unsupportedCount}`);
  setStatus(`Odczytano ${valid}/${files.length} obrazów PNG${notes.length ? `; ${notes.join('; ')}` : ''}.`, rejected > 0 || unsupportedCount > 0);
  updateControls();
  updatePreview();
}

el('choose-files').addEventListener('click', () => controls.fileInput.click());
el('choose-folder').addEventListener('click', () => controls.folderInput.click());
controls.fileInput.addEventListener('change', () => { const files = [...controls.fileInput.files]; controls.fileInput.value = ''; importFiles(files); });
controls.folderInput.addEventListener('change', () => { const files = [...controls.folderInput.files]; controls.folderInput.value = ''; importFiles(files); });
controls.candidateSelect.addEventListener('change', () => {
  const candidate = selectedCandidate();
  if (controls.candidateSelect.value === MANUAL_SEQUENCE) chooseManualSequence();
  else if (candidate) chooseCandidate(candidate);
  state.currentIndex = 0;
  renderFrameList();
  updateControls();
  updatePreview();
});
el('dropzone').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    controls.fileInput.click();
  }
});
for (const name of ['dragenter', 'dragover']) {
  el('dropzone').addEventListener(name, (event) => {
    event.preventDefault();
    el('dropzone').classList.add('drag-over');
  });
}
for (const name of ['dragleave', 'drop']) {
  el('dropzone').addEventListener(name, (event) => {
    event.preventDefault();
    el('dropzone').classList.remove('drag-over');
  });
}
el('dropzone').addEventListener('drop', (event) => importFiles(event.dataTransfer.files));
controls.play.addEventListener('click', () => state.playing ? stopPlayback() : startPlayback());
controls.seek.addEventListener('input', () => {
  stopPlayback();
  state.currentIndex = Number(controls.seek.value);
  renderFrameList();
  updatePreview();
});
el('previous-frame').addEventListener('click', () => {
  stopPlayback();
  state.currentIndex = (state.currentIndex - 1 + state.frames.length) % state.frames.length;
  renderFrameList();
  updatePreview();
});
el('next-frame').addEventListener('click', () => {
  stopPlayback();
  state.currentIndex = (state.currentIndex + 1) % state.frames.length;
  renderFrameList();
  updatePreview();
});

// A deterministic browser fixture is used only when explicitly requested with ?selftest=1.
if (new URLSearchParams(location.search).has('selftest')) {
  const makePng = async (label, colour) => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.fillStyle = colour;
    context.fillRect(0, 0, 64, 64);
    context.fillStyle = '#ffffff';
    context.fillRect(8, 8, 10, 10);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return new File([blob], label, { type: 'image/png' });
  };
  const fixture = await Promise.all([
    makePng('render_003.png', '#a04d38'),
    makePng('render_001.png', '#476d9e'),
    makePng('render_002.png', '#62905a'),
  ]);
  const transfer = new DataTransfer();
  fixture.forEach((file) => transfer.items.add(file));
  controls.fileInput.files = transfer.files;
  await importFiles(controls.fileInput.files);
  const checks = {
    recognizedSequence: state.frames.map((frame) => frame.file.name).join(',') === 'render_001.png,render_002.png,render_003.png',
    selectedRecognizedGroup: controls.candidateSelect.value !== MANUAL_SEQUENCE,
    decodedDimensions: state.frames.every((frame) => frame.valid && frame.width === 64 && frame.height === 64),
    fileCount: state.files.length === 3,
    manualReorderAvailable: controls.frameList.querySelectorAll('button').length === 6,
    noExternalResources: performance.getEntriesByType('resource').every((entry) => new URL(entry.name).origin === location.origin),
  };
  await new Promise((resolve) => setTimeout(resolve, 100));
  checks.previewLoaded = !controls.preview.hidden && controls.preview.complete && controls.preview.naturalWidth === 64;
  document.documentElement.dataset.selftest = Object.values(checks).every(Boolean) ? 'pass' : 'fail';
  el('import-status').textContent = `SELFTEST ${JSON.stringify(checks)}`;
}

window.addEventListener('pagehide', () => {
  stopPlayback();
  if (state.currentUrl) URL.revokeObjectURL(state.currentUrl);
});
