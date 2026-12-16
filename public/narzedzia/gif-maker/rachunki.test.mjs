// Rachunki GIF Makera (rachunki.mjs): tempo na start, długość pętli, co naprawdę wymaga oka, rozmiar przed zrobieniem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fpsNaStart, klatekWPetli, opisPetli, doSprawdzenia, oszacujRozmiar, opisRozmiaru } from './rachunki.mjs';

test('R1. tempo na start: jego 30 klatek to 6 na sekundę, długie sekwencje przyspieszają, nigdy poza 6–24', () => {
  assert.equal(fpsNaStart(30), 6);
  assert.equal(fpsNaStart(12), 6);
  assert.equal(fpsNaStart(60), 12);
  assert.equal(fpsNaStart(120), 24);
  assert.equal(fpsNaStart(900), 24);
  for (const zle of [0, 1, -3, 2.5, NaN, undefined]) assert.equal(fpsNaStart(zle), 6);
});

test('R2. długość pętli mówi, ile trwa obrót, także tam i z powrotem', () => {
  assert.equal(opisPetli(30, 6), 'pętla 5,0 s');
  assert.equal(opisPetli(30, 6, 'pingpong'), 'pętla 9,7 s');
  assert.equal(klatekWPetli(2, 'pingpong'), 2);
  assert.equal(opisPetli(0, 6), '—');
  assert.equal(opisPetli(6, 'abc'), 'pętla 1,0 s', 'zły zapis tempa nie psuje opisu');
});

test('R3. zwykłe pliki z numerami nie dostają fałszywego „sprawdź”; prawdziwe kłopoty dostają', () => {
  const czysta = { gaps: [], duplicateIndices: [], inconsistentPadding: false, ambiguousPaths: [], directoryKnown: false, distinctFrameCount: 30 };
  assert.deepEqual(doSprawdzenia(czysta), [], 'nieznany katalog sam nie wymaga oka');
  const zla = { ...czysta, gaps: [{ from: 4, to: 4 }, { from: 7, to: 9 }], duplicateIndices: [2], inconsistentPadding: true, ambiguousPaths: ['x'], distinctFrameCount: 2 };
  assert.deepEqual(doSprawdzenia(zla), ['brakuje numerów: 4, 7–9', 'powtórzone numery: 2', 'różna liczba zer wiodących', 'dwa różne sposoby numerowania', 'mniej niż trzy różne numery']);
  assert.deepEqual(doSprawdzenia(null), []);
});

test('R4. rozmiar przed zrobieniem z prawdziwie zakodowanych klatek', () => {
  assert.equal(oszacujRozmiar({ pierwsza: 280_000, przyrosty: [270_000, 280_000], klatek: 30 }), 280_000 + 29 * 275_000);
  assert.equal(oszacujRozmiar({ pierwsza: 50_000, klatek: 1 }), 50_000);
  assert.equal(oszacujRozmiar({ pierwsza: 50_000, przyrosty: [0, NaN], klatek: 4 }), 200_000, 'bez zmierzonych przyrostów liczy klatki w całości');
  assert.equal(oszacujRozmiar({ pierwsza: 0, klatek: 4 }), null);
  assert.equal(opisRozmiaru(8_172_492), '7,8 MB');
  assert.equal(opisRozmiaru(812_345), '793 KB');
  assert.equal(opisRozmiaru(15_000_000), '14 MB');
  assert.equal(opisRozmiaru(null), '—');
});
