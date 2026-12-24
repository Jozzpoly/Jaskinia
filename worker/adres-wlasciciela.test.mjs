// Ustawienia produkcji, czyli jego adresu (5 XII 2026, Opus Code): obserwator faktów przynosi jego projekty na Start,
// a dobowy bezpiecznik zapisów chroni wspólną pulę konta (zasada 13). Podglądy mają własny blok i zostają bez zmian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { wczytajKlucze } from './klucze.mjs';
import { LIMIT_KONTA } from './budzet.mjs';

const ustawienia = async () => JSON.parse((await readFile(new URL('../wrangler.jsonc', import.meta.url), 'utf8')).replace(/^\s*\/\/.*$/gm, ''));

test('OB1. pod jego adresem chodzi obserwator faktów z plikiem starej Jaskini, a bezpiecznik zapisów mieści pierwsze koło i zostawia bufor konta na pokoje i podglądy', async () => {
  const c = await ustawienia();
  const v = c.vars;
  assert.equal(v.OBSERWATOR, 'tak');
  assert.match(v.OBSERWATOR_BIBLIOTEKA, /^https:\/\/jozzpoly\.github\.io\/Jozz-Cave-Workbench\/dane\/library\.json$/);
  assert.equal(v.OBSERWATOR_ADRESY, undefined, 'pod jego adresem obserwator nie zależy od nazwy hosta');
  assert.equal(v.GITHUB_DANE_TOKEN, undefined, 'żadnego tokena w pliku (zasada 12)');
  const budzet = Number(v.BUDZET_ZAPISOW_NA_DOBE);
  assert.ok(budzet >= 13600 * 1.5, 'pierwsze koło faktów (ok. 13 600 zapisanych wierszy, pomiar 17-18 XI) mieści się z zapasem: ' + budzet);
  assert.ok(budzet <= LIMIT_KONTA.zapisane * 0.75, 'jego Miejsce nie weźmie więcej niż 3/4 dobowej puli konta (reszta na pokoje i podglądy): ' + budzet);
  const k = wczytajKlucze({ KLUCZE: v.KLUCZE });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.deepEqual(k.wpisy.map(([imie]) => imie), ['jozz'], 'kluczy agentów pod jego adresem nie dokładamy: to jego decyzja o dostępie');
});

test('OB2. podglądy zostają przy swoim bloku: obserwator tylko na wskazanych adresach, klucze próbne, niższy bezpiecznik 10 000', async () => {
  const p = (await ustawienia()).previews.vars;
  assert.equal(p.PODGLAD, 'tak');
  assert.ok(String(p.OBSERWATOR_ADRESY).includes('fable-srodowisko-'), 'na podglądach obserwator chodzi tylko tam, gdzie go wpuszczono');
  assert.equal(p.BUDZET_ZAPISOW_NA_DOBE, '10000');
  assert.ok(!String(p.KLUCZE).includes('3738e307'), 'odcisk jego hasła nie trafia na podglądy');
});
