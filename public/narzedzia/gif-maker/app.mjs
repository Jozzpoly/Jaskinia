import { analyzeSequenceNames, naturalCompare } from './sequence-names.mjs?v=20261207-5';
import { frameAtTime } from './playback.mjs?v=20261207-5';
import { buildExportSequence, encodeGif } from './gif-engine.mjs?v=20261207-5';
import { hasPngFileSignature } from './png-signature.mjs?v=20261214-1';
import { createImportGuard } from './import-guard.mjs?v=20261214-1';
import { fpsNaStart, opisPetli, klatekWPetli, doSprawdzenia, oszacujRozmiar, opisRozmiaru } from './rachunki.mjs?v=20261215-1';
import { WERSJA_STANU, LIMIT_PAMIECI, dobryStan, opisKlatek, zdanieWrocilo, opisChwili, zdanieZaDuzo, utworzPamiec } from './pamiec.mjs?v=20261224-1';
import { uklad, indeksyWlaczonych, wlaczone, przesunKlatke, mozeWyrzucic, wyrzucKlatke, wrocKlatke, ulozWedlug, najblizszaWlaczona, nowaHistoria } from './sekwencja.mjs?v=20261224-1';

const importGuard = createImportGuard();
const historia = nowaHistoria();

const $ = (id) => document.getElementById(id);
const MANUAL = '__manual__';
const state = {
  files: [],
  candidates: [],
  frames: [], // cała kolejność, razem z wyrzuconymi
  wylaczone: [], // klatki zostawione na liście, ale poza podglądem i GIF-em (sekwencja.mjs)
  currentIndex: 0,
  playing: false,
  startedAt: 0,
  startFrame: 0,
  raf: 0,
  previewToken: 0,
  previewUrl: null,
  resultUrl: null,
  resultBlob: null,
  worker: null,
  rejectExport: null,
  jobId: null,
  exporting: false,
  cancelRequested: false,
};

// obraz na karcie w „Tworzeniu”: bez klatek narzędzie pokazuje, co robi (piłka w trzech klatkach), a z klatkami to, co stoi w podglądzie
function rysunekKarty() {
  const c = document.createElement('canvas'), x = c.getContext('2d'), A = '#e39b1f', J = '#f3efe6'; c.width = 800; c.height = 500;
  const pr = (a, b, w, h, r, f) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fillStyle = f; x.fill(); }, kolo = (a, b, r, f) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = f; x.fill(); };
  const t = x.createLinearGradient(0, 0, 0, 500); t.addColorStop(0, '#2a3350'); t.addColorStop(1, '#1a2032'); x.fillStyle = t; x.fillRect(0, 0, 800, 500);
  for (const [i, [ox, oy, rx, ry]] of [[142, 214, 44, 44], [400, 316, 58, 30], [658, 196, 40, 46]].entries()) {
    pr(ox - 112, 104, 224, 270, 16, i === 1 ? '#fffdf8' : '#e6e2d8');
    for (let a = 0; a < 10; a++) for (let b = 0; b < 12; b++) if ((a + b) % 2) { x.fillStyle = 'rgba(30,40,60,.055)'; x.fillRect(ox - 108 + a * 21.6, 108 + b * 21.8, 21.6, 21.8); }
    x.fillStyle = 'rgba(20,28,46,.16)'; x.beginPath(); x.ellipse(ox, 352, 54, 8, 0, 0, 7); x.fill();
    x.fillStyle = A; x.beginPath(); x.ellipse(ox, oy, rx, ry, i ? 0 : -0.3, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.ellipse(ox - rx * 0.35, oy - ry * 0.4, rx * 0.26, ry * 0.2, -0.5, 0, 7); x.fill();
  }
  pr(30, 412, 740, 14, 7, 'rgba(255,255,255,.16)'); pr(30, 412, 370, 14, 7, A); kolo(400, 419, 17, J); x.fillStyle = '#1a2032'; x.beginPath(); x.moveTo(395, 410); x.lineTo(409, 419); x.lineTo(395, 428); x.fill();
  return new Promise((ok) => c.toBlob(ok, 'image/webp', 0.86));
}
window.jkPortret = () => { const p = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return state.frames.length && p ? new Promise((ok) => p.toBlob(ok, 'image/webp', 0.85)) : rysunekKarty(); };

const ui = {
  fileInput: $('file-input'),
  folderInput: $('folder-input'),
  candidate: $('candidate-select'),
  frameList: $('frame-list'),
  preview: $('preview-image'),
  stageEmpty: $('stage-empty'),
  fps: $('fps-input'),
  mode: $('playback-mode'),
  play: $('play-button'),
  seek: $('frame-seek'),
  export: $('export-button'),
  cancel: $('cancel-button'),
};

function status(message, error = false) {
  $('import-status').textContent = message;
  $('import-status').className = error ? 'import-status error' : 'import-status';
}

function filePath(file) {
  return file.webkitRelativePath || file.name;
}

async function inspectFile(file) {
  let bitmap;
  try {
    if (!await hasPngFileSignature(file)) {
      return { file, valid: false, error: 'Sygnatura bajtów nie jest PNG — MIME lub nazwa pliku są mylące.' };
    }
    bitmap = await createImageBitmap(file);
    return { file, valid: true, width: bitmap.width, height: bitmap.height, alpha: maAlfe(bitmap) };
  } catch (error) {
    return { file, valid: false, error: error instanceof Error ? error.message : 'Nie można odczytać obrazu.' };
  } finally {
    bitmap?.close?.();
  }
}

// Przezroczystość wykrywamy z obrazu, nie zgadujemy: rendery z pełnym tłem (MagicaVoxel) dostawały domyślnie
// przezroczystość, której nie miały, a w GIF kosztuje ona rozmiar i postrzępione krawędzie.
function maAlfe(bitmap) {
  const c = noweCanvas(48, 48);
  const x = c.getContext('2d', { willReadFrequently: true });
  if (!x) return false;
  x.clearRect(0, 0, 48, 48);
  x.drawImage(bitmap, 0, 0, 48, 48);
  const d = x.getImageData(0, 0, 48, 48).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

function noweCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function inspectFiles(files, isCurrent = () => true) {
  const results = new Array(files.length);
  let next = 0;
  async function runner() {
    while (true) {
      if (!isCurrent()) return;
      const index = next++;
      if (index >= files.length) return;
      results[index] = await inspectFile(files[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(2, files.length) }, runner));
  return results;
}
function currentCandidate() {
  return state.candidates.find((candidate) => candidate.id === ui.candidate.value) || null;
}

function selectManual() {
  ui.candidate.value = grupaNaEkranie = MANUAL;
  state.frames = [...state.files].sort((a, b) => naturalCompare(filePath(a.file), filePath(b.file)));
  $('sequence-notice').textContent = 'Ręczna sekwencja obejmuje wszystkie wybrane pliki. Kolejność początkowa wynika z nazw — sprawdź ją i w razie potrzeby popraw.';
  $('sequence-notice').className = 'notice warning';
  $('sort-state').textContent = 'robocza';
}

function selectCandidate(candidate) {
  if (!candidate) return;
  ui.candidate.value = candidate.id;
  grupaNaEkranie = candidate.id;
  const byFile = new Map(state.files.map((item) => [item.file, item]));
  state.frames = candidate.files.map((entry) => byFile.get(entry.input)).filter(Boolean);
  const warnings = doSprawdzenia(candidate); // rachunki.mjs: tylko to, co może zmienić kolejność albo treść
  const included = new Set(candidate.files.map((entry) => entry.input));
  const outsideCount = state.files.filter((item) => !included.has(item.file)).length;
  if (outsideCount) warnings.push(outsideCount + ' plików poza tą grupą — wybierz sekwencję ręczną, aby je dołączyć');

  const notice = $('sequence-notice');
  if (warnings.length) {
    notice.textContent = 'Wymaga sprawdzenia: ' + warnings.join(' · ') + '. Niczego nie usunięto.';
    notice.className = 'notice warning';
    $('sort-state').textContent = 'do sprawdzenia';
  } else {
    notice.textContent = 'Rozpoznałem ' + candidate.frameCount + ' klatek po numerach i ułożyłem je po kolei.';
    notice.className = 'notice good';
    $('sort-state').textContent = 'z numerów';
  }
}

function updateCandidateList(analysis) {
  ui.candidate.replaceChildren();
  const manual = document.createElement('option');
  manual.value = MANUAL;
  manual.textContent = 'Ręczna sekwencja — wszystkie pliki (' + state.files.length + ')';
  ui.candidate.append(manual);

  for (const candidate of analysis.candidates) {
    const option = document.createElement('option');
    option.value = candidate.id;
    option.textContent = candidate.pattern + ' · ' + candidate.frameCount + ' plików' + (doSprawdzenia(candidate).length ? ' · sprawdź' : '');
    ui.candidate.append(option);
  }
  ui.candidate.disabled = state.files.length === 0;
  if (analysis.candidates.length) selectCandidate(analysis.candidates[0]);
  else selectManual();
}

// ---------- Układ sekwencji: co gra, co wyrzucone i kroki do cofnięcia (sekwencja.mjs) ----------
const dobra = (frame) => frame.valid;
const ukladTeraz = () => uklad(state.frames, state.wylaczone, ui.candidate.value);
const klatkiWlaczone = () => wlaczone(ukladTeraz());
const jestUszkodzona = () => klatkiWlaczone().some((frame) => !frame.valid);
const moznaEksportowac = () => klatkiWlaczone().length > 0 && !jestUszkodzona();

// Napisy o kolejności bierze z grupy, a kolejność z układu: to samo przy cofaniu i przy powrocie z pamięci.
function ulozKlatki(grupa, klatki) {
  if (grupa === MANUAL) selectManual();
  else selectCandidate(state.candidates.find((candidate) => candidate.id === grupa));
  if (klatki.length !== state.frames.length || klatki.some((frame, i) => frame !== state.frames[i])) {
    state.frames = [...klatki];
    powiedzRecznaKolejnosc();
  }
}

// Stawia układ na ekranie; `klatka` to ta, na której ma zostać zaznaczenie, o ile się liczy.
function pokazUklad(nowy, klatka) {
  stopPlayback();
  ulozKlatki(nowy.grupa, nowy.kolejnosc);
  state.wylaczone = [...nowy.wylaczone];
  let miejsce = Math.max(0, state.frames.indexOf(klatka));
  if (state.wylaczone.includes(state.frames[miejsce])) miejsce = Math.max(0, najblizszaWlaczona(nowy, miejsce));
  state.currentIndex = miejsce;
  odswiezSekwencje();
}

function odswiezSekwencje() {
  ruszone = true;
  renderFrameList();
  updateControls();
  showFrame(state.currentIndex);
  odswiezPetle();
  zaplanujSzacunek();
  pamiec.zmiana();
}

function cofnijAlboPonow(ruch) {
  const teraz = ukladTeraz();
  const nowy = historia[ruch](teraz);
  if (!nowy) return;
  const wrocila = teraz.wylaczone.find((frame) => !nowy.wylaczone.includes(frame)); // tę, która wraca, od razu widać
  pokazUklad(nowy, wrocila || state.frames[state.currentIndex]);
}

function setPreviewEmpty(message) {
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;
  ui.preview.removeAttribute('src');
  ui.preview.hidden = true;
  ui.stageEmpty.hidden = false;
  ui.stageEmpty.querySelector('small').textContent = message;
  $('preview-state').textContent = 'Brak klatki';
}

function showFrame(index) {
  const frame = state.frames[index];
  const token = ++state.previewToken;
  if (!frame || state.wylaczone.includes(frame)) {
    setPreviewEmpty(state.frames.length ? 'Wszystkie klatki są wyrzucone. Przywróć którąś z listy.' : 'Dodaj sekwencję PNG, aby rozpocząć.');
    $('current-frame').textContent = '—';
    return;
  }
  const miejsce = indeksyWlaczonych(ukladTeraz()).indexOf(index);
  $('current-frame').textContent = String(miejsce + 1);
  ui.seek.value = String(miejsce);
  if (!frame.valid) {
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = null;
    ui.preview.removeAttribute('src');
    ui.preview.hidden = true;
    ui.stageEmpty.hidden = false;
    ui.stageEmpty.querySelector('small').textContent = 'Pomiń lub zastąp nieczytelny plik.';
    $('preview-state').textContent = 'Błędny plik';
    return;
  }
  const url = URL.createObjectURL(frame.file);
  const probe = new Image();
  probe.onload = () => {
    if (token !== state.previewToken) {
      URL.revokeObjectURL(url);
      return;
    }
    const previousUrl = state.previewUrl;
    state.previewUrl = url;
    ui.preview.src = url;
    ui.preview.hidden = false;
    ui.stageEmpty.hidden = true;
    $('preview-state').textContent = frame.width + ' × ' + frame.height;
    if (previousUrl) URL.revokeObjectURL(previousUrl);
  };
  probe.onerror = () => {
    URL.revokeObjectURL(url);
    if (token === state.previewToken) {
      $('preview-state').textContent = 'Błąd dekodowania';
      status('Nie można wyświetlić ' + frame.file.name + '.', true);
    }
  };
  probe.src = url;
}

function pokazLiczbePlikow() {
  $('file-count').textContent = state.files.length + ' plików' + (state.zapamietane ? ' · zapamiętane' : '');
  $('file-count').title = state.zapamietane ? 'Te klatki wrócą, gdy zamkniesz to okno i otworzysz je znowu w tej przeglądarce.' : '';
}

function renderFrameList() {
  ui.frameList.replaceChildren();
  const teraz = ukladTeraz(), numery = new Map(indeksyWlaczonych(teraz).map((i, nr) => [i, nr + 1]));
  const poza = state.frames.length - numery.size;
  $('sequence-count').textContent = opisKlatek(numery.size) + (poza ? ' · wyrzucone: ' + poza : '');
  $('total-frames').textContent = '/ ' + (numery.size || '—');
  odswiezCofanie();
  pokazLiczbePlikow();
  if (!state.frames.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = 'Brak poprawnych klatek w tej sekwencji.';
    ui.frameList.append(empty);
    return;
  }

  state.frames.forEach((frame, index) => {
    const off = !numery.has(index);
    const row = document.createElement('li');
    row.className = 'frame-row' + (off ? ' off' : '') + (index === state.currentIndex && !off ? ' current' : '');

    const number = document.createElement('span');
    number.className = 'frame-index';
    number.textContent = off ? '' : String(numery.get(index)).padStart(2, '0');

    const text = document.createElement('div');
    const name = document.createElement('div');
    name.className = 'frame-name';
    name.title = filePath(frame.file);
    name.textContent = frame.file.name;
    const meta = document.createElement('div');
    meta.className = 'frame-meta';
    meta.textContent = frame.valid ? frame.width + ' × ' + frame.height : 'BŁĄD: ' + frame.error;
    text.append(name, meta);

    const tools = document.createElement('div');
    tools.className = 'frame-tools';
    if (off) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'tiny-button back-button';
      back.textContent = 'wróć';
      back.title = 'Przywróć do sekwencji';
      back.addEventListener('click', () => includeFrame(frame));
      tools.append(back);
    } else for (const [label, delta, disabled] of [['↑', -1, index === 0], ['↓', 1, index === state.frames.length - 1]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tiny-button';
      button.textContent = label;
      button.title = delta < 0 ? 'Przenieś wyżej' : 'Przenieś niżej';
      button.disabled = disabled;
      button.addEventListener('click', () => moveFrame(index, index + delta));
      tools.append(button);
    }
    if (!off) {
      const out = document.createElement('button');
      out.type = 'button';
      out.className = 'tiny-button out-button';
      out.textContent = '×';
      out.disabled = !mozeWyrzucic(teraz, frame, dobra);
      out.title = out.disabled ? 'Ostatniej klatki nie da się wyrzucić' : 'Wyrzuć z sekwencji; plik zostaje';
      out.addEventListener('click', () => excludeFrame(index));
      tools.append(out);
    }

    row.append(number, text, tools);
    row.addEventListener('click', (event) => {
      if (event.target instanceof HTMLButtonElement || off) return;
      stopPlayback();
      state.currentIndex = index;
      showFrame(index);
      highlightCurrentFrame(index);
      updateControls();
    });
    ui.frameList.append(row);
  });
}

function moveFrame(from, to) {
  const przed = ukladTeraz(), po = przesunKlatke(przed, from, to);
  if (!historia.zapisz(przed, po)) return;
  stopPlayback();
  state.frames = [...po.kolejnosc];
  state.currentIndex = state.wylaczone.includes(state.frames[to]) ? najblizszaWlaczona(po, to) : to;
  powiedzRecznaKolejnosc();
  odswiezSekwencje();
}

function powiedzRecznaKolejnosc() {
  $('sequence-notice').textContent = 'Kolejność zmieniona ręcznie. Oryginalne nazwy i pliki pozostały bez zmian.';
  $('sequence-notice').className = 'notice';
  $('sort-state').textContent = 'Twoja';
}

function excludeFrame(index) {
  const frame = state.frames[index];
  const przed = ukladTeraz(), po = wyrzucKlatke(przed, frame, dobra);
  if (!historia.zapisz(przed, po)) return;
  stopPlayback();
  state.wylaczone = [...po.wylaczone];
  if (index === state.currentIndex) state.currentIndex = Math.max(0, najblizszaWlaczona(po, index));
  if (!frame.valid) {
    $('sequence-notice').textContent = 'Nieczytelna klatka pominięta w bieżącej sekwencji. Oryginalny plik nie został usunięty.';
    $('sequence-notice').className = 'notice';
  }
  odswiezSekwencje();
}

function includeFrame(frame) {
  const przed = ukladTeraz(), po = wrocKlatke(przed, frame);
  if (!historia.zapisz(przed, po)) return;
  pokazUklad(po, frame);
}

function odswiezCofanie() {
  $('undo-button').disabled = !historia.moznaCofnac;
  $('redo-button').disabled = !historia.moznaPonowic;
}

function stopPlayback() {
  state.playing = false;
  cancelAnimationFrame(state.raf);
  ui.play.textContent = 'Odtwórz';
}

function playbackTick(now) {
  if (!state.playing) return;
  const fps = Math.max(1, Math.min(60, Number(ui.fps.value) || 24));
  const grane = indeksyWlaczonych(ukladTeraz());
  const index = grane[frameAtTime({
    elapsedMs: now - state.startedAt,
    fps,
    frameCount: grane.length,
    mode: ui.mode.value,
    startFrame: Math.min(state.startFrame, grane.length - 1),
  })];
  if (index !== state.currentIndex) {
    state.currentIndex = index;
    showFrame(index);
    highlightCurrentFrame(index);
  }
  state.raf = requestAnimationFrame(playbackTick);
}

function highlightCurrentFrame(index) {
  const rows = ui.frameList.querySelectorAll('.frame-row');
  rows.forEach((row, i) => row.classList.toggle('current', i === index));
}

// startFrame to miejsce wśród włączonych, currentIndex to miejsce na całej liście
const miejsceWGranych = () => Math.max(0, indeksyWlaczonych(ukladTeraz()).indexOf(state.currentIndex));

function startPlayback() {
  if (klatkiWlaczone().length < 2 || jestUszkodzona()) return;
  if (state.playing) return;
  state.playing = true;
  state.startedAt = performance.now();
  state.startFrame = miejsceWGranych();
  ui.play.textContent = 'Pauza';
  state.raf = requestAnimationFrame(playbackTick);
}

function updateControls() {
  const hasInvalid = jestUszkodzona();
  const count = klatkiWlaczone().length;
  ui.play.disabled = count < 2 || hasInvalid;
  ui.seek.disabled = count < 1;
  ui.seek.max = String(Math.max(0, count - 1));
  ui.fps.disabled = count < 1 || hasInvalid;
  ui.mode.disabled = count < 1 || hasInvalid;
  $('previous-frame').disabled = count < 2;
  $('next-frame').disabled = count < 2;
  ui.export.disabled = count < 1 || hasInvalid || state.exporting;
  if (hasInvalid) {
    const notice = $('sequence-notice');
    if (!notice.textContent.includes('Pomiń nieczytelne')) {
      notice.textContent += ' Pomiń nieczytelne pliki, aby odtwarzać i eksportować.';
      notice.className = 'notice warning';
    }
  }
  ui.candidate.disabled = state.files.length === 0 || state.exporting;
}

async function importFiles(fileList) {
  const importToken = importGuard.begin();
  stopPlayback();
  const files = [...fileList];
  if (!files.length) {
    status('Nie wybrano plików.', true);
    return;
  }
  ruszone = true;
  state.zapamietane = false;
  poprzednia = null; // nowy materiał zastępuje to, co wróciło z pamięci
  powiedzPamiec('');
  state.files = [];
  state.frames = [];
  state.wylaczone = [];
  state.candidates = [];
  historia.wyczysc();
  renderFrameList();
  updateControls();
  setPreviewEmpty('Sprawdzam pliki…');
  status('Sprawdzam ' + files.length + ' plików pod kątem PNG…');
  try {
    const inspected = await inspectFiles(files, () => importGuard.isCurrent(importToken));
    if (!importGuard.isCurrent(importToken)) return;
    state.files = inspected;
    const valid = state.files.filter((item) => item.valid).length;
    const analysis = analyzeSequenceNames(state.files.map((item) => item.file));
    state.candidates = analysis.candidates;
    updateCandidateList(analysis);
    state.currentIndex = 0;
    renderFrameList();
    updateControls();
    showFrame(state.currentIndex);
    poImporcie();
    pamiec.zmiana();
    const broken = state.files.length - valid;
    const notes = [];
    if (broken) notes.push('nieczytelne PNG: ' + broken);
    status('Odczytano ' + valid + '/' + files.length + ' obrazów.' + (notes.length ? ' ' + notes.join('; ') : ''), broken > 0);
  } catch (error) {
    if (!importGuard.isCurrent(importToken)) return;
    status('Import nie powiódł się: ' + (error instanceof Error ? error.message : 'nieznany błąd'), true);
  }
}
// Po imporcie: tempo na start, przezroczystość z plików, długość pętli i rozmiar, zanim cokolwiek zrobisz.
function poImporcie() {
  if (!state.fpsReczny) ui.fps.value = String(fpsNaStart(state.frames.length));
  $('transparent-check').checked = state.frames.some((frame) => frame.alpha);
  poZmianieKlatek();
}
// To samo po imporcie, po powrocie z pamięci i po „Zacznij od nowa”: tu ustawień już nie zgadujemy.
function poZmianieKlatek() {
  $('background-input').disabled = $('transparent-check').checked;
  $('background-value').textContent = $('background-input').value;
  odswiezWygladzanie();
  if (!state.exporting && $('result').hidden) $('export-status').textContent = state.frames.length ? '' : 'Dodaj klatki, aby rozpocząć eksport.'; // prosił o klatki, które już są
  document.querySelector('.import-panel').classList.toggle('zaladowane', state.frames.length > 0); // klatki są: pole wrzucania robi się wąskie
  odswiezPetle();
  zaplanujSzacunek();
}

function odswiezPetle() {
  const ile = klatkiWlaczone().length;
  $('loop-length').textContent = ile ? opisPetli(ile, ui.fps.value, ui.mode.value) : '—';
}

// Rozmiar przed zrobieniem: koduje prawdziwie kilka klatek z początku i ze środka, a nie zgaduje wzorem.
let szacunekNr = 0, szacunekZa = 0;
function anulujSzacunek() { szacunekNr++; clearTimeout(szacunekZa); }
function zaplanujSzacunek() {
  anulujSzacunek();
  $('size-estimate').textContent = klatkiWlaczone().length ? 'liczę…' : '—';
  szacunekZa = setTimeout(policzSzacunek, 350);
}
async function policzSzacunek() {
  const nr = ++szacunekNr, pole = $('size-estimate'), klatki = klatkiWlaczone();
  if (!klatki.length || klatki.some((frame) => !frame.valid) || state.exporting) { pole.textContent = '—'; return; }
  const ustawienia = getExportSettings(), f = klatki.map((frame) => frame.file), m = Math.floor((f.length - 1) / 2);
  const waga = async (pliki) => (await encodeGif(pliki, ustawienia, { createCanvas: noweCanvas, isCancelled: () => nr !== szacunekNr })).size;
  try {
    const pierwsza = await waga([f[0]]), przyrosty = [];
    if (f.length > 1) przyrosty.push((await waga([f[0], f[1]])) - pierwsza);
    if (m > 0 && m + 1 < f.length) przyrosty.push((await waga([f[m], f[m + 1]])) - (await waga([f[m]])));
    if (nr !== szacunekNr) return;
    const wynik = oszacujRozmiar({ pierwsza, przyrosty, klatek: klatekWPetli(f.length, ustawienia.mode) });
    pole.textContent = wynik ? 'ok. ' + opisRozmiaru(wynik) : '—';
  } catch (blad) { if (nr === szacunekNr) { pole.textContent = '—'; console.warn('GIF Maker: rozmiar przed zrobieniem nie wyszedł', blad); } }
}

function getExportSettings() {
  const fps = Math.max(1, Math.min(60, Math.round(Number(ui.fps.value) || 24)));
  return {
    fps,
    mode: ui.mode.value,
    scale: Number($('scale-select').value) || 1,
    fit: $('fit-select').value,
    transparent: $('transparent-check').checked,
    dither: $('dither-check').checked,
    loop: $('loop-check').checked,
    background: $('background-input').value,
    alphaThreshold: 127,
    jakosc: $('quality-select').value, // ladna, lekka, dotychczas (gif-engine.mjs)
  };
}

function sanitizedFilename() {
  const raw = $('filename-input').value.trim().replace(/\.gif$/iu, '');
  const cleaned = raw.replace(/[<>:"/\\|?*\u0000-\u001f]/gu, '-').replace(/\s+/gu, ' ').slice(0, 80).trim();
  return (cleaned || 'animacja') + '.gif';
}

function setProgress(stage, current, total, message) {
  const ratio = total ? Math.max(0, Math.min(1, current / total)) : 0;
  const percent = stage === 'palette' ? Math.round(ratio * 40) : Math.round(40 + ratio * 60);
  $('progress-bar').value = percent;
  $('progress-percent').textContent = percent + '%';
  $('progress-message').textContent = message || (stage === 'palette' ? 'Zbieram paletę…' : 'Koduję klatki…');
}

function clearResult() {
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
  state.resultUrl = null;
  state.resultBlob = null;
  $('result').hidden = true;
  $('result-image').removeAttribute('src');
  $('download-link').removeAttribute('href');
}

function showResult(blob, filename, frameCount, fps) {
  clearResult();
  state.resultBlob = blob;
  state.resultUrl = URL.createObjectURL(blob);
  $('result-image').src = state.resultUrl;
  $('result-name').textContent = filename;
  const size = blob.size < 1024 * 1024
    ? (blob.size / 1024).toFixed(1) + ' KB'
    : (blob.size / (1024 * 1024)).toFixed(2) + ' MB';
  $('result-info').textContent = frameCount + ' klatek · ' + fps + ' FPS · ' + size;
  $('download-link').href = state.resultUrl;
  $('download-link').download = filename;
  $('result').hidden = false;
}

function finishExport(jobId) {
  if (state.jobId !== jobId) return;
  state.exporting = false;
  state.cancelRequested = false;
  state.rejectExport = null;
  state.jobId = null;
  if (state.worker) {
    state.worker.terminate();
    state.worker = null;
  }
  ui.export.disabled = !moznaEksportowac();
  ui.candidate.disabled = state.files.length === 0;
  ui.cancel.hidden = true;
}

function handleExportProgress(data) {
  const { stage, current, total, message } = data;
  setProgress(stage, current, total, message);
}

async function runFallbackExport(files, settings, jobId) {
  if (state.cancelRequested) return;
  $('export-status').textContent = 'Pracuję w głównym wątku; przy dużych renderach karta może reagować wolniej.';
  return encodeGif(files, settings, {
    createCanvas(width, height) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      return canvas;
    },
    isCancelled: () => state.cancelRequested || state.jobId !== jobId,
    progress: handleExportProgress,
  });
}

async function exportGif() {
  if (state.exporting || !moznaEksportowac()) return;
  anulujSzacunek();
  stopPlayback();
  clearResult();

  const settings = getExportSettings();
  const orderedFrames = buildExportSequence(klatkiWlaczone(), settings.mode);
  const files = orderedFrames.map((frame) => frame.file);
  const filename = sanitizedFilename();
  const jobId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  state.exporting = true;
  state.cancelRequested = false;
  state.jobId = jobId;
  ui.export.disabled = true;
  ui.candidate.disabled = true;
  ui.cancel.hidden = false;
  $('progress-wrap').hidden = false;
  $('progress-bar').value = 0;
  $('progress-percent').textContent = '0%';
  $('progress-message').textContent = 'Przygotowuję eksport…';
  $('export-status').textContent = 'Nie zamykaj karty podczas eksportu.';

  try {
    let blob;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function' && typeof createImageBitmap === 'function') {
      try {
        state.worker = new Worker(new URL('./gif-worker.mjs?v=20261207-5', import.meta.url), { type: 'module', name: 'jaskinia-gif-encoder' });
        blob = await new Promise((resolve, reject) => {
          const worker = state.worker;
          state.rejectExport = reject;
          worker.onmessage = (event) => {
            const message = event.data || {};
            if (message.jobId !== jobId) return;
            if (message.type === 'progress') handleExportProgress(message.progress);
            else if (message.type === 'done') resolve(message.blob);
            else if (message.type === 'error') {
              const error = new Error(message.message || 'Błąd eksportu.');
              error.name = message.name || 'Error';
              reject(error);
            }
          };
          worker.onerror = (event) => reject(new Error(event.message || 'Worker eksportu GIF nie uruchomił się.'));
          worker.postMessage({ type: 'encode', jobId, files, settings });
        });
      } catch (error) {
        if (state.cancelRequested) throw error;
        if (state.worker) {
          state.worker.terminate();
          state.worker = null;
        }
        $('export-status').textContent = 'Worker niedostępny — uruchamiam bezpośrednio w karcie.';
        blob = await runFallbackExport(files, settings, jobId);
      }
    } else {
      blob = await runFallbackExport(files, settings, jobId);
    }

    if (state.cancelRequested || state.jobId !== jobId) return;
    if (!(blob instanceof Blob) || blob.size === 0) throw new Error('Eksport nie zwrócił pliku GIF.');
    showResult(blob, filename, files.length, settings.fps);
    $('export-status').textContent = 'GIF gotowy.';
    $('progress-bar').value = 100;
    $('progress-percent').textContent = '100%';
    $('progress-message').textContent = 'Zakończono.';
  } catch (error) {
    if (state.jobId !== jobId) return;
    if (error?.name === 'AbortError' || state.cancelRequested) {
      $('export-status').textContent = 'Eksport anulowany.';
    } else {
      $('export-status').textContent = 'Eksport nie powiódł się: ' + (error instanceof Error ? error.message : 'nieznany błąd');
    }
  } finally {
    finishExport(jobId);
  }
}

function cancelExport() {
  if (!state.exporting) return;
  state.cancelRequested = true;
  if (state.rejectExport) {
    const reject = state.rejectExport;
    state.rejectExport = null;
    const error = new Error('Eksport anulowany.');
    error.name = 'AbortError';
    reject(error);
  }
  if (state.worker) {
    state.worker.postMessage({ type: 'cancel', jobId: state.jobId });
    state.worker.terminate();
    state.worker = null;
  }
  state.exporting = false;
  state.jobId = null;
  ui.cancel.hidden = true;
  ui.export.disabled = !moznaEksportowac();
  ui.candidate.disabled = state.files.length === 0;
  $('export-status').textContent = 'Eksport anulowany.';
  $('progress-message').textContent = 'Anulowano.';
  $('progress-wrap').hidden = true;
}

$('choose-files').addEventListener('click', () => ui.fileInput.click());
$('choose-folder').addEventListener('click', () => ui.folderInput.click());
ui.fileInput.addEventListener('change', () => {
  const files = [...ui.fileInput.files];
  ui.fileInput.value = '';
  importFiles(files);
});
ui.folderInput.addEventListener('change', () => {
  const files = [...ui.folderInput.files];
  ui.folderInput.value = '';
  importFiles(files);
});
// Zmiana grupy (w tym sortowanie po nazwach) to też krok do cofnięcia. Lista wyboru pokazuje już nową grupę, więc poprzednią pamiętamy sami.
ui.candidate.addEventListener('change', () => {
  const przed = uklad(state.frames, state.wylaczone, grupaNaEkranie);
  const wybrana = ui.candidate.value;
  if (wybrana === MANUAL) selectManual();
  else selectCandidate(currentCandidate());
  const po = ulozWedlug(przed, state.frames, wybrana);
  historia.zapisz(przed, po);
  pokazUklad(po, po.kolejnosc[Math.max(0, najblizszaWlaczona(po, 0))]);
});
$('undo-button').addEventListener('click', () => cofnijAlboPonow('cofnij'));
$('redo-button').addEventListener('click', () => cofnijAlboPonow('ponow'));
// Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z (Cmd na Macu) i Delete. W polu, w którym człowiek pisze, klawisze należą do pola.
const PISANIE = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=button]):not([type=file])';
document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || event.altKey || !(event.target instanceof Element)) return;
  const mod = event.ctrlKey || event.metaKey, klawisz = event.key.toLowerCase();
  const pole = event.target.closest(PISANIE);
  if (mod && (klawisz === 'z' || klawisz === 'y')) {
    if (pole && pole.tagName !== 'SELECT') return;
    event.preventDefault();
    cofnijAlboPonow(klawisz === 'y' || event.shiftKey ? 'ponow' : 'cofnij');
  } else if (!mod && !pole && !event.repeat && (event.key === 'Delete' || event.key === 'Backspace') && state.frames.length) {
    event.preventDefault();
    excludeFrame(state.currentIndex);
    ui.frameList.querySelector('.frame-row.current')?.scrollIntoView({ block: 'nearest' });
  }
});

$('dropzone').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    ui.fileInput.click();
  }
});
for (const type of ['dragenter', 'dragover']) {
  $('dropzone').addEventListener(type, (event) => {
    event.preventDefault();
    $('dropzone').classList.add('drag-over');
  });
}
for (const type of ['dragleave', 'drop']) {
  $('dropzone').addEventListener(type, (event) => {
    event.preventDefault();
    $('dropzone').classList.remove('drag-over');
  });
}
$('dropzone').addEventListener('drop', (event) => importFiles(event.dataTransfer.files));

ui.play.addEventListener('click', () => state.playing ? stopPlayback() : startPlayback());
ui.seek.addEventListener('input', () => {
  stopPlayback();
  state.currentIndex = indeksyWlaczonych(ukladTeraz())[Number(ui.seek.value)] ?? state.currentIndex;
  showFrame(state.currentIndex);
  highlightCurrentFrame(state.currentIndex);
});
function krok(o) {
  stopPlayback();
  const grane = indeksyWlaczonych(ukladTeraz());
  if (!grane.length) return;
  state.currentIndex = grane[(miejsceWGranych() + o + grane.length) % grane.length];
  showFrame(state.currentIndex);
  highlightCurrentFrame(state.currentIndex);
}
$('previous-frame').addEventListener('click', () => krok(-1));
$('next-frame').addEventListener('click', () => krok(1));
ui.fps.addEventListener('change', () => {
  const value = Math.max(1, Math.min(60, Math.round(Number(ui.fps.value) || 24)));
  ui.fps.value = String(value);
  state.fpsReczny = true; // jego tempo wygrywa z podpowiedzią do końca tej strony
  odswiezPetle();
  if (state.playing) {
    state.startFrame = miejsceWGranych();
    state.startedAt = performance.now();
  }
});
ui.mode.addEventListener('change', () => {
  odswiezPetle();
  zaplanujSzacunek();
  if (state.playing) {
    state.startFrame = miejsceWGranych();
    state.startedAt = performance.now();
  }
});
$('background-input').addEventListener('input', () => $('background-value').textContent = $('background-input').value);
$('transparent-check').addEventListener('change', () => {
  $('background-input').disabled = $('transparent-check').checked;
  zaplanujSzacunek();
});
// w trybie lekkim wygładzanie barw nie ma czego zmieniać: pole mówi to samo, zamiast udawać, że działa
function odswiezWygladzanie() { const l = $('quality-select').value === 'lekka'; $('dither-check').disabled = l; $('dither-check').closest('label').title = l ? 'Tryb lekki ma własny sposób na przejścia barw' : ''; }
$('quality-select').addEventListener('change', odswiezWygladzanie);
for (const id of ['quality-select', 'scale-select', 'fit-select', 'dither-check', 'background-input']) $(id).addEventListener('change', zaplanujSzacunek);
ui.export.addEventListener('click', exportGif);
ui.cancel.addEventListener('click', cancelExport);

window.addEventListener('pagehide', () => {
  stopPlayback();
  if (state.worker) state.worker.terminate();
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
});

$('background-input').disabled = $('transparent-check').checked;
updateControls();
setPreviewEmpty('Dodaj sekwencję PNG, aby rozpocząć.');

// ---------- Pamięć pracy (pamiec.mjs): tylko w oknie, którego gospodarz umie „remember”. Plik otwarty sam działa jak dotąd. ----------
const POLA = { fps: 'fps-input', tryb: 'playback-mode', jakosc: 'quality-select', nazwa: 'filename-input', skala: 'scale-select', dopasowanie: 'fit-select',
  tlo: 'background-input', przezroczyste: 'transparent-check', wygladzanie: 'dither-check', petla: 'loop-check' };
const NAPISY = ['sequence-notice', 'sort-state', 'file-count', 'import-status', 'export-status'].map((id) => [$(id), $(id).textContent, $(id).className]);
const kopie = new WeakMap(); // plik z dysku -> jego bajty w przeglądarce: zapis nie zależy od tego, co stanie się z plikiem później
let poprzednia = null; // { stan, kiedy }: praca, którą można jeszcze przywrócić
let wraca = false;
let ruszone = false; // zrobił już coś w tym oknie: pamięć niczego mu wtedy nie podmienia
let grupaNaEkranie = ''; // ui.candidate.value sprzed zmiany na liście wyboru
// Boczne panele (data-jk-panel, klocek domu) zostawiają w środku miejsce na podgląd tylko w szerokim oknie; w wąskim wraca układ jeden pod drugim.
const boki = [...document.querySelectorAll('[data-jk-panel]')].map((panel) => [panel, panel.dataset.jkPanel]), szeroko = matchMedia('(min-width: 900px)');
function ulozBoki() { for (const [panel, strona] of boki) { if (szeroko.matches) panel.dataset.jkPanel = strona; else panel.removeAttribute('data-jk-panel'); } }
szeroko.addEventListener('change', ulozBoki);
ulozBoki();
document.addEventListener('jk:panel', () => pamiec.zmiana()); // przeciągnięta granica albo zwinięcie: też jego układ pracy
const pamiec = utworzPamiec({
  zloz: stanDoPamieci,
  wyslij: (wiadomosc) => window.parent.postMessage({ jaskinia: 1, ...wiadomosc }, '*'),
  naWynik: ({ ok, zdanie }) => {
    if (!ok) powiedzPamiec(zdanie, null, true);
    else if ($('pamiec').classList.contains('zle')) powiedzPamiec('');
    state.zapamietane = ok && state.files.length > 0;
    if (state.files.length) pokazLiczbePlikow();
  },
});

async function stanDoPamieci() {
  if (!state.files.some((item) => item.valid)) return null; // same ustawienia albo upuszczony nie ten plik nie nadpisują zapamiętanej pracy
  const pliki = [...state.files], miejsce = new Map(pliki.map((item, i) => [item, i]));
  const ustawienia = Object.fromEntries(Object.entries(POLA).map(([klucz, id]) => [klucz, $(id).type === 'checkbox' ? $(id).checked : $(id).value]));
  const stan = { v: WERSJA_STANU, kolejnosc: state.frames.map((frame) => miejsce.get(frame)), wylaczone: state.wylaczone.map((frame) => miejsce.get(frame)), grupa: ui.candidate.value, klatka: state.currentIndex, fpsReczny: Boolean(state.fpsReczny), wiecej: document.querySelector('.wiecej').open, ustawienia,
    panele: Object.fromEntries(boki.map(([panel, strona]) => [strona, { rozmiar: Number(panel.dataset.jkRozmiar) || null, zwiniety: panel.hasAttribute('data-jk-zwiniety') }])) };
  const razem = pliki.reduce((suma, item) => suma + (item.valid ? item.file.size : 0), 0);
  if (razem > LIMIT_PAMIECI) throw new Error(zdanieZaDuzo(razem));
  stan.pliki = [];
  for (const { file, valid, error } of pliki) {
    const opis = { nazwa: file.name, sciezka: filePath(file), typ: file.type, zmieniony: file.lastModified };
    if (!valid) { stan.pliki.push({ ...opis, blad: String(error || 'Nie można odczytać obrazu.') }); continue; }
    if (!kopie.has(file)) {
      try { kopie.set(file, new Blob([await file.arrayBuffer()], { type: file.type })); }
      catch { throw new Error('Tej pracy Jaskinia nie zapamięta: plik ' + file.name + ' zmienił się na dysku. Wrzuć klatki jeszcze raz.'); }
    }
    stan.pliki.push({ ...opis, dane: kopie.get(file) });
  }
  return stan;
}

function plikZPamieci({ nazwa, sciezka, typ, zmieniony, dane }) {
  const plik = new File(dane ? [dane] : [], nazwa, { type: String(typ || ''), lastModified: Number(zmieniony) || 0 });
  if (sciezka && sciezka !== nazwa) Object.defineProperty(plik, 'webkitRelativePath', { value: String(sciezka) }); // katalog rozróżnia grupy klatek
  if (dane) kopie.set(plik, dane);
  return plik;
}

async function przywroc({ stan, kiedy }) {
  const token = importGuard.begin();
  wraca = true;
  status('Wraca poprzednia praca…');
  try {
    const pliki = stan.pliki.map(plikZPamieci);
    const czytelne = await inspectFiles(pliki.filter((_, i) => stan.pliki[i].dane), () => importGuard.isCurrent(token));
    if (!importGuard.isCurrent(token)) return; // w tej chwili wrzucił coś nowego: jego ruch wygrywa
    const poPliku = new Map(czytelne.map((item) => [item.file, item]));
    stopPlayback();
    clearResult();
    state.files = pliki.map((file, i) => poPliku.get(file) || { file, valid: false, error: stan.pliki[i].blad });
    const analysis = analyzeSequenceNames(pliki);
    state.candidates = analysis.candidates;
    updateCandidateList(analysis);
    ulozKlatki(stan.grupa, stan.kolejnosc.map((i) => state.files[i]));
    state.wylaczone = (stan.wylaczone || []).map((i) => state.files[i]); // zapis sprzed 24 XII tego pola nie ma
    historia.wyczysc();
    for (const [klucz, id] of Object.entries(POLA)) {
      const pole = $(id), wartosc = stan.ustawienia?.[klucz];
      if (pole.type === 'checkbox') { if (typeof wartosc === 'boolean') pole.checked = wartosc; }
      else if (typeof wartosc === 'string' && (pole.tagName !== 'SELECT' || [...pole.options].some((o) => o.value === wartosc))) pole.value = wartosc;
    }
    state.fpsReczny = stan.fpsReczny === true;
    state.zapamietane = true;
    document.querySelector('.wiecej').open = stan.wiecej === true;
    for (const [panel, strona] of boki) {
      const p = stan.panele?.[strona];
      if (Number.isFinite(p?.rozmiar)) panel.dataset.jkRozmiar = String(p.rozmiar);
      if (typeof p?.zwiniety === 'boolean') panel.toggleAttribute('data-jk-zwiniety', p.zwiniety);
    }
    state.currentIndex = Math.max(0, Math.min(Number.isInteger(stan.klatka) ? stan.klatka : 0, state.frames.length - 1));
    if (state.wylaczone.includes(state.frames[state.currentIndex])) state.currentIndex = Math.max(0, najblizszaWlaczona(ukladTeraz(), state.currentIndex));
    renderFrameList();
    updateControls();
    showFrame(state.currentIndex);
    highlightCurrentFrame(state.currentIndex);
    poZmianieKlatek();
    const zle = state.files.filter((item) => !item.valid).length;
    status(zle ? 'Nieczytelne PNG: ' + zle : '', zle > 0);
    poprzednia = { stan, kiedy };
    powiedzPamiec(zdanieWrocilo(state.frames.length, kiedy), ['Zacznij od nowa', zacznijOdNowa]);
  } catch (error) {
    if (importGuard.isCurrent(token)) status('Poprzednia praca nie wróciła: ' + (error instanceof Error ? error.message : 'nieznany błąd'), true);
  } finally { wraca = false; }
}

// Zaczęcie od nowa czyści też pamięć gospodarza, ale do następnego importu da się je cofnąć jednym kliknięciem.
function zacznijOdNowa() {
  if (state.exporting) cancelExport();
  const byla = poprzednia;
  importGuard.begin();
  stopPlayback();
  clearResult();
  historia.wyczysc();
  Object.assign(state, { files: [], frames: [], wylaczone: [], candidates: [], currentIndex: 0, fpsReczny: false, zapamietane: false });
  for (const id of Object.values(POLA)) {
    const pole = $(id);
    if (pole.tagName === 'SELECT') pole.selectedIndex = Math.max(0, [...pole.options].findIndex((o) => o.defaultSelected));
    else { pole.value = pole.defaultValue; pole.checked = pole.defaultChecked; }
  }
  ui.candidate.replaceChildren(new Option('Najpierw dodaj pliki'));
  renderFrameList();
  ui.frameList.firstElementChild.textContent = 'Tutaj pojawią się klatki.';
  updateControls();
  showFrame(0);
  poZmianieKlatek();
  for (const [pole, napis, klasa] of NAPISY) { pole.textContent = napis; pole.className = klasa; }
  $('progress-wrap').hidden = true;
  $('current-frame').textContent = '—';
  pamiec.zapomnij();
  powiedzPamiec('Zaczynasz od nowa.', byla && ['Przywróć poprzednią pracę', async () => { await przywroc(byla); pamiec.zmiana(); }]);
}

function powiedzPamiec(zdanie, ruch = null, zle = false) {
  const guzik = $('pamiec-ruch');
  $('pamiec-zdanie').textContent = zdanie;
  $('pamiec').hidden = !zdanie;
  $('pamiec').classList.toggle('zle', zle);
  guzik.hidden = !ruch;
  guzik.textContent = ruch ? ruch[0] : '';
  guzik.onclick = ruch ? ruch[1] : null;
}

if (window.parent !== window) window.addEventListener('message', (event) => {
  const wiadomosc = event.data;
  if (event.source !== window.parent || !wiadomosc || wiadomosc.jaskinia !== 1) return;
  if (wiadomosc.type === 'hi') pamiec.powitanie(wiadomosc.umie);
  else if (wiadomosc.type === 'result') pamiec.wynik(wiadomosc);
  else if (wiadomosc.type === 'restore' && !poprzednia && !wraca) {
    if (!dobryStan(wiadomosc.state)) { console.warn('GIF Maker: zapamiętany stan ma nieznany kształt, zostaje nietknięty'); return; }
    const dawna = { stan: wiadomosc.state, kiedy: wiadomosc.at };
    if (!ruszone) { void przywroc(dawna); return; }
    // już coś robi: nic mu nie podmieniamy, tylko mówimy, że tamta praca czeka
    poprzednia = dawna;
    powiedzPamiec('Czeka poprzednia praca: ' + opisKlatek(dawna.stan.kolejnosc.length) + ' ' + opisChwili(dawna.kiedy) + '.', ['Przywróć', async () => { await przywroc(dawna); pamiec.zmiana(); }]);
  }
});
for (const id of Object.values(POLA)) for (const typ of ['input', 'change']) $(id).addEventListener(typ, () => { ruszone = true; pamiec.zmiana(); });

function decodeGifLzw(data, minimumCodeSize, expectedPixels) {
  const clearCode = 1 << minimumCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minimumCodeSize + 1;
  let nextCode = endCode + 1;
  let bitOffset = 0;
  let dictionary = [];
  const reset = () => {
    dictionary = Array.from({ length: clearCode }, (_, index) => [index]);
    dictionary[clearCode] = null;
    dictionary[endCode] = null;
    codeSize = minimumCodeSize + 1;
    nextCode = endCode + 1;
  };
  const readCode = () => {
    if (bitOffset + codeSize > data.length * 8) return null;
    let value = 0;
    for (let bit = 0; bit < codeSize; bit++) {
      const absolute = bitOffset + bit;
      value |= ((data[absolute >> 3] >> (absolute & 7)) & 1) << bit;
    }
    bitOffset += codeSize;
    return value;
  };
  const output = new Uint8Array(expectedPixels);
  let outputOffset = 0;
  let previous = null;
  reset();
  while (outputOffset < expectedPixels) {
    const code = readCode();
    if (code === null) break;
    if (code === clearCode) {
      reset();
      previous = null;
      continue;
    }
    if (code === endCode) break;
    let entry;
    if (code < nextCode && dictionary[code]) entry = dictionary[code];
    else if (code === nextCode && previous) entry = [...previous, previous[0]];
    else throw new Error('Niepoprawny kod LZW w GIF.');
    for (const value of entry) {
      if (outputOffset < expectedPixels) output[outputOffset++] = value;
    }
    if (previous && nextCode < 4096) {
      dictionary[nextCode++] = [...previous, entry[0]];
      if (nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
    }
    previous = entry;
  }
  if (outputOffset !== expectedPixels) throw new Error('Niepełna pierwsza klatka GIF.');
  return output;
}

function readFirstGifFrame(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 14) throw new Error('Plik GIF jest za krótki.');
  const signature = new TextDecoder().decode(bytes.subarray(0, 6));
  if (signature !== 'GIF87a' && signature !== 'GIF89a') throw new Error('Niepoprawny nagłówek GIF.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const logicalWidth = view.getUint16(6, true);
  const logicalHeight = view.getUint16(8, true);
  let offset = 13;
  const screenPacked = bytes[10];
  if (screenPacked & 0x80) offset += 3 * (1 << ((screenPacked & 0x07) + 1));
  let transparent = false;
  let transparentIndex = null;

  const readSubBlocks = () => {
    const chunks = [];
    let total = 0;
    while (offset < bytes.length) {
      const size = bytes[offset++];
      if (size === 0) {
        const joined = new Uint8Array(total);
        let cursor = 0;
        for (const chunk of chunks) { joined.set(chunk, cursor); cursor += chunk.length; }
        return joined;
      }
      if (offset + size > bytes.length) throw new Error('Ucięty blok danych GIF.');
      const chunk = bytes.subarray(offset, offset + size);
      chunks.push(chunk);
      total += size;
      offset += size;
    }
    throw new Error('Brak końca bloków danych GIF.');
  };

  while (offset < bytes.length) {
    const marker = bytes[offset++];
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      if (offset >= bytes.length) throw new Error('Ucięte rozszerzenie GIF.');
      const label = bytes[offset++];
      if (label === 0xf9) {
        const size = bytes[offset++];
        if (size !== 4 || offset + 5 > bytes.length) throw new Error('Niepoprawna kontrola klatki GIF.');
        const packed = bytes[offset];
        transparent = Boolean(packed & 1);
        transparentIndex = bytes[offset + 3];
        offset += 4;
        if (bytes[offset++] !== 0) throw new Error('Brak końca kontroli klatki GIF.');
      } else {
        readSubBlocks();
      }
      continue;
    }
    if (marker !== 0x2c) throw new Error('Nieznany blok GIF.');
    if (offset + 9 > bytes.length) throw new Error('Ucięty opis klatki GIF.');
    const left = view.getUint16(offset, true);
    const top = view.getUint16(offset + 2, true);
    const width = view.getUint16(offset + 4, true);
    const height = view.getUint16(offset + 6, true);
    const imagePacked = bytes[offset + 8];
    offset += 9;
    if (imagePacked & 0x80) offset += 3 * (1 << ((imagePacked & 0x07) + 1));
    if (offset >= bytes.length) throw new Error('Brak kodu LZW klatki GIF.');
    const minimumCodeSize = bytes[offset++];
    const compressed = readSubBlocks();
    const pixels = decodeGifLzw(compressed, minimumCodeSize, width * height);
    return { logicalWidth, logicalHeight, left, top, width, height, transparent, transparentIndex, firstPixel: pixels[0], pixelCount: pixels.length };
  }
  throw new Error('Plik GIF nie zawiera klatki.');
}

function countGifFrames(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 14) return -1;
  if (new TextDecoder().decode(bytes.subarray(0, 6)) !== 'GIF87a' && new TextDecoder().decode(bytes.subarray(0, 6)) !== 'GIF89a') return -1;
  let offset = 13;
  const screenPacked = bytes[10];
  if (screenPacked & 0x80) offset += 3 * (1 << ((screenPacked & 0x07) + 1));
  const skipSubBlocks = () => {
    while (offset < bytes.length) {
      const size = bytes[offset++];
      if (size === 0) return true;
      offset += size;
      if (offset > bytes.length) return false;
    }
    return false;
  };
  let frames = 0;
  while (offset < bytes.length) {
    const marker = bytes[offset++];
    if (marker === 0x3b) return frames;
    if (marker === 0x21) {
      if (offset >= bytes.length) return -1;
      offset++;
      if (!skipSubBlocks()) return -1;
      continue;
    }
    if (marker === 0x2c) {
      if (offset + 9 > bytes.length) return -1;
      const imagePacked = bytes[offset + 8];
      offset += 9;
      if (imagePacked & 0x80) offset += 3 * (1 << ((imagePacked & 0x07) + 1));
      if (offset >= bytes.length) return -1;
      offset++;
      if (!skipSubBlocks()) return -1;
      frames++;
      continue;
    }
    return -1;
  }
  return -1;
}

// Deterministic browser fixture: open with ?selftest=1. It creates local PNGs
// in memory, imports them through the same file picker path and reports checks.
if (new URLSearchParams(location.search).has('selftest')) {
  const makePng = async (name, colour) => {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext('2d');
    context.fillStyle = colour;
    context.fillRect(8, 8, 32, 32);
    context.fillStyle = '#ffffff';
    context.fillRect(16, 16, 8, 8);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    return new File([blob], name, { type: 'application/octet-stream' });
  };
  const fixture = await Promise.all([
    makePng('turn_003.frame', '#a04d38'),
    makePng('turn_001.frame', '#476d9e'),
    makePng('turn_002.frame', '#62905a'),
  ]);
  const transfer = new DataTransfer();
  fixture.forEach((file) => transfer.items.add(file));
  ui.fileInput.files = transfer.files;
  await importFiles(ui.fileInput.files);
  const checks = {
    recognized: state.frames.map((frame) => frame.file.name).join(',') === 'turn_001.frame,turn_002.frame,turn_003.frame',
    decoded: state.frames.every((frame) => frame.valid && frame.width === 48 && frame.height === 48),
    fileCount: state.files.length === 3,
    mimeAndExtensionAgnostic: fixture.every((file) => file.type === 'application/octet-stream' && !/\.png$/iu.test(file.name))
      && state.files.length === fixture.length && state.files.every((item) => item.valid),
    reorderControls: ui.frameList.querySelectorAll('.tiny-button').length === 9,
    noExternalRequests: performance.getEntriesByType('resource').every((entry) => new URL(entry.name).origin === location.origin),
  };
  await new Promise((resolve) => setTimeout(resolve, 100));
  checks.preview = !ui.preview.hidden && ui.preview.complete && ui.preview.naturalWidth === 48;
  if (Object.values(checks).every(Boolean)) {
    await exportGif();
    checks.resultCreated = !$('result').hidden && Boolean(state.resultUrl) && state.resultBlob instanceof Blob;
    if (state.resultBlob) {
      const resultBlob = state.resultBlob;
      const bytes = new Uint8Array(await resultBlob.arrayBuffer());
      checks.gifMime = resultBlob.type === 'image/gif';
      checks.gifHeader = new TextDecoder().decode(bytes.subarray(0, 6)) === 'GIF89a';
      checks.gifTrailer = bytes.at(-1) === 0x3b;
      checks.gifSize = bytes.length > 40;
      checks.gifFrames = countGifFrames(bytes) === 3;
      checks.downloadLink = $('download-link').href === state.resultUrl;
      try {
        const firstFrame = readFirstGifFrame(bytes);
        checks.gifDecoded = firstFrame.logicalWidth === 48 && firstFrame.logicalHeight === 48
          && firstFrame.width === 48 && firstFrame.height === 48
          && firstFrame.pixelCount === 48 * 48;
        checks.transparentFlag = firstFrame.transparent && firstFrame.transparentIndex === 255;
        checks.transparentCorner = firstFrame.firstPixel === 255;
        checks.noExternalRequestsAfterExport = performance.getEntriesByType('resource')
          .every((entry) => new URL(entry.name).origin === location.origin);
      } catch {
        checks.gifDecoded = false;
        checks.transparentFlag = false;
        checks.transparentCorner = false;
      }
    }
  }
  document.documentElement.dataset.selftest = Object.values(checks).every(Boolean) ? 'pass' : 'fail';
  const testState = $('selftest-state');
  const summary = 'Test przeglądarkowy: ' + document.documentElement.dataset.selftest.toUpperCase() + ' · ' + Object.entries(checks).map(([name, ok]) => name + ': ' + (ok ? 'OK' : 'BŁĄD')).join(' · ');
  if (testState) {
    testState.hidden = false;
    testState.textContent = summary;
  } else {
    $('import-status').textContent = summary;
  }
  $('export-status').textContent = 'SELFTEST ' + document.documentElement.dataset.selftest;
}
