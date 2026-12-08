// Strona pod /jaskinia/ jest złożona z bieżących źródeł w twarz/ (Opus czatu, 8 XII 2026). Bez tego poprawka w twarz/
// mogłaby wejść do main bez przebudowy i żywa strona dalej pokazywałaby starą wersję. Przebudowa:
//   node tools/twarz-zbuduj.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zbuduj } from '../tools/twarz-zbuduj.mjs';

test('public/jaskinia/ odpowiada źródłom w twarz/ (node tools/twarz-zbuduj.mjs)', () => {
  const html = readFileSync(new URL('../public/jaskinia/index.html', import.meta.url), 'utf8');
  const czas = (html.match(/data-build="[^ "]+ ([^"]+)"/) || [])[1];
  assert.ok(czas, 'zbudowana strona nie ma znacznika data-build');
  const pliki = zbuduj({ zbudowana: czas });
  for (const [nazwa, tresc] of Object.entries(pliki)) {
    const jest = readFileSync(new URL('../public/jaskinia/' + nazwa, import.meta.url), 'utf8');
    assert.ok(jest === tresc, `public/jaskinia/${nazwa} nie odpowiada źródłom w twarz/: uruchom node tools/twarz-zbuduj.mjs`);
  }
});
