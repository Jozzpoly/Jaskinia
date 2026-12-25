// To, co ustawia, idzie za nim (twarz/jaskinia/15-store.js: ustRazem, partsOf, mergeStores; 46b-ustawienia.js; 25 XII 2026, Opus czatu). Ręka: proby/reka/ustawienia.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tresc } from '../twarz/stan-w-domu.mjs';
const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), clone = (x) => structuredClone(x), PAM = new Map();
const S = new Function('localStorage', 'R', 'FRESH', 'clone', 'ustZmiana', T('10-model.js') + '\n' + T('15-store.js') + '\nreturn { freshStore, partsOf, mergeStores, pierwszyPrzodek, ustRazem, sameParts, lsSet };')(
  { getItem: (k) => PAM.get(k) ?? null, setItem: (k, v) => void PAM.set(k, v), removeItem: (k) => void PAM.delete(k) }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone, () => { S.wolane = (S.wolane || 0) + 1; });
const u = (w, t) => ({ w, t });

test('UZ1. każde ustawienie osobno, wygrywa późniejszy wybór; w tej samej chwili strona, od której przyszło, więc obie kończą z jednym', () => {
  const a = { theme: u('neon', 10), lang: u('pl', 5) }, b = { theme: u('piwnica', 7), lang: u('en', 9), stroj: u({ neon: { ah: 200 } }, 3) };
  assert.deepEqual(S.ustRazem(a, b), { lang: u('en', 9), stroj: u({ neon: { ah: 200 } }, 3), theme: u('neon', 10) });
  assert.deepEqual(S.ustRazem(a, b), S.ustRazem(b, a), 'kolejność stron nic nie znaczy, gdy chwile są różne');
  assert.equal(S.ustRazem({ theme: u('neon', 1) }, { theme: u('piwnica', 1) }).theme.w, 'piwnica');
  assert.equal(S.ustRazem({ motion: u('full', 0) }, { motion: u('less', 1) }).motion.w, 'less', 'to, co Jaskinia włączyła sama, ustępuje każdemu jego wyborowi');
  assert.equal(S.ustRazem({ motion: u('less', 1) }, { motion: u('full', 0) }).motion.w, 'less');
});

test('UZ2. śmieci nie wchodzą, a ktoś bez ustawień niczego nie zabiera', () => {
  const zle = { 'a b': u(1, 1), __proto__: u(1, 1), theme: 'neon', lang: { w: 'en' }, x: u(1, 1), stroj: u('z'.repeat(7000), 5), ok1: u(undefined, 5), dobre: u(0, 0) };
  assert.deepEqual(S.ustRazem(zle), { dobre: u(0, 0) }); assert.deepEqual(S.ustRazem({ dobre: u(1, 2) }, undefined), { dobre: u(1, 2) }); assert.deepEqual(S.ustRazem(null, 'x'), {});
  assert.equal(Object.keys(S.ustRazem(Object.fromEntries(Array.from({ length: 400 }, (_, i) => ['nazwa' + i, u(i, i)])))).length, 200);
});

test('UZ3. scalenie dwóch stron, pierwsze spotkanie z domem i strona sprzed 25 XII, która ustawień nie zna', () => {
  const f = S.freshStore(), tu = clone(f), tam = clone(f); tu.ust = { theme: u('neon', 10) }; tam.ust = { theme: u('piwnica', 20), 'cz@kom': u(1.2, 4) };
  assert.deepEqual(S.mergeStores(S.partsOf(f), tu, tam).st.ust, { 'cz@kom': u(1.2, 4), theme: u('piwnica', 20) });
  assert.deepEqual(S.mergeStores(S.pierwszyPrzodek(clone(f)), clone(f), tam, true).st.ust, tam.ust, 'nowe urządzenie bierze je z domu');
  const dawna = clone(tam); delete dawna.ust; const m = S.mergeStores(S.partsOf(tu), tu, dawna); assert.deepEqual(m.st.ust, tu.ust); assert.equal(m.lost.length, 0); assert.equal(S.sameParts(m.st, dawna), false, 'więc ta karta odda je z powrotem do wspólnej pamięci');
});

test('UZ4. sama zmiana ustawienia jest powodem do zapisu w domu, a ich kolejność nie jest', () => {
  const f = S.freshStore(); f.ust = { theme: u('neon', 1), lang: u('en', 2) }; const g = clone(f); g.ust = { lang: u('en', 2), theme: u('neon', 1) }; assert.equal(tresc(f, null), tresc(g, null)); g.ust.lang = u('pl', 3); assert.notEqual(tresc(f, null), tresc(g, null)); assert.equal(S.sameParts(f, g, false), true, 'ekran się od tego nie przebudowuje'); assert.equal(S.sameParts(f, g), false);
});

test('UZ5. to, co leży pod własnym kluczem, też mówi, że się zmieniło; reszta pamięci nie', () => {
  S.wolane = 0; S.lsSet('jaskinia:przestrzen:strojenie', '{}'); assert.equal(S.wolane, 1); S.lsSet('jaskinia:v3', '{}'); S.lsSet('jaskinia:rozmowa:szkice', '{}'); assert.equal(S.wolane, 1);
});
