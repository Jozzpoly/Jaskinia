// Rachunki GIF Makera: czyste funkcje bez DOM (15 XII 2026, Opus Code).
// Powód: Jozz zrobił tym narzędziem prawdziwą animację (13 XII: 30 renderów z MagicaVoxel, 6 klatek na sekundę, 8,2 MB),
// a ręka na jego klatkach (Commons, powrot-15xii, raport H1) znalazła cztery zgrzyty: domyślne 24 klatki (obrót w pół
// sekundy), brak rozmiaru przed zrobieniem, fałszywe „Wymaga sprawdzenia” przy zwykłych plikach i trzy kliknięcia do pliku.
// Tu mieszkają rachunki pierwszych trzech; czwarty rozwiązuje strona (app.mjs) i generator gościa (tools/).

// Tempo na start: pętla ok. 5 sekund, nigdy wolniej niż jego 6 klatek na sekundę i nigdy szybciej niż 24.
export const FPS_NAJMNIEJ = 6;
export const FPS_NAJWIECEJ = 24;
export function fpsNaStart(klatek) {
  if (!Number.isInteger(klatek) || klatek < 2) return FPS_NAJMNIEJ;
  return Math.max(FPS_NAJMNIEJ, Math.min(FPS_NAJWIECEJ, Math.round(klatek / 5)));
}

export function klatekWPetli(klatek, tryb = 'loop') {
  if (!Number.isInteger(klatek) || klatek < 1) return 0;
  return tryb === 'pingpong' && klatek >= 3 ? 2 * klatek - 2 : klatek;
}

export function opisPetli(klatek, fps, tryb = 'loop') {
  const n = klatekWPetli(klatek, tryb);
  if (!n) return '—';
  const f = Math.max(1, Math.min(60, Math.round(Number(fps)) || FPS_NAJMNIEJ));
  const s = n / f;
  return 'pętla ' + s.toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
}

// Co w grupie klatek naprawdę wymaga oka. Brak katalogu źródłowego sam w sobie nie wymaga: przeglądarka nie podaje go
// przy „Wybierz pliki”, a kolejność i tak wynika z numerów. Zgłaszamy tylko to, co może zmienić kolejność albo treść.
export function doSprawdzenia(grupa) {
  if (!grupa) return [];
  const uwagi = [];
  const luki = grupa.gaps || [];
  if (luki.length) uwagi.push('brakuje numerów: ' + luki.map((g) => (g.from === g.to ? g.from : g.from + '–' + g.to)).join(', '));
  if ((grupa.duplicateIndices || []).length) uwagi.push('powtórzone numery: ' + grupa.duplicateIndices.join(', '));
  if (grupa.inconsistentPadding) uwagi.push('różna liczba zer wiodących');
  if ((grupa.ambiguousPaths || []).length) uwagi.push('dwa różne sposoby numerowania');
  if (Number.isInteger(grupa.distinctFrameCount) && grupa.distinctFrameCount < 3) uwagi.push('mniej niż trzy różne numery');
  return uwagi;
}

// Rozmiar przed zrobieniem: prawdziwe zakodowanie kilku klatek zamiast wzoru. `pierwsza`: GIF z jednej klatki,
// `przyrosty`: o ile bajtów rośnie plik po dołożeniu następnej klatki (zmierzone w dwóch miejscach animacji).
export function oszacujRozmiar({ pierwsza, przyrosty = [], klatek }) {
  if (!Number.isFinite(pierwsza) || pierwsza <= 0 || !Number.isInteger(klatek) || klatek < 1) return null;
  const dobre = przyrosty.filter((x) => Number.isFinite(x) && x > 0);
  if (klatek === 1 || !dobre.length) return Math.round(pierwsza * Math.max(1, klatek === 1 ? 1 : klatek));
  const sredni = dobre.reduce((a, b) => a + b, 0) / dobre.length;
  return Math.round(pierwsza + (klatek - 1) * sredni);
}

export function opisRozmiaru(bajty) {
  if (!Number.isFinite(bajty) || bajty <= 0) return '—';
  const mb = bajty / (1024 * 1024);
  if (mb >= 10) return Math.round(mb) + ' MB';
  if (mb >= 1) return mb.toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB';
  return Math.max(1, Math.round(bajty / 1024)) + ' KB';
}
