// Każdy napis twarzy ma angielską parę (twarz/jaskinia/05-i18n.js). Do 25 XII brakowało 683 z 3556: kto wybrał angielski, co piąte zdanie czytał po polsku, i nikt o tym nie wiedział.
// Brak pary nikomu nie zatrzymuje pracy: próba tylko mówi, ile ich jest (lista: node tools/angielskie-braki.mjs; tani pomocnik tłumaczy je w kilka minut). Zatrzymuje dopiero setka,
// bo wtedy angielski znowu jest udawany. {0}, {1} muszą stać po obu stronach te same, inaczej zdanie traci wartość.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { napisyTwarzy, EN } from '../tools/angielskie-braki.mjs';
const znaki = (s) => [...String(s).matchAll(/\{\d\}/g)].map((m) => m[0]).sort().join();

test('AN1. napisy twarzy mają angielską parę, z zapasem na to, co właśnie powstaje', (t) => {
  const { ile, brak } = napisyTwarzy(); assert.ok(ile > 3000, 'napisów: ' + ile); t.diagnostic(`napisów ${ile}, bez angielskiej pary ${brak.size}`);
  assert.ok(brak.size < 100, `bez angielskiej pary: ${brak.size} (node tools/angielskie-braki.mjs)`);
});
test('AN2. po obu stronach stoją te same miejsca na wartości', () => { const zle = Object.entries(EN).filter(([k, v]) => typeof v === 'string' && znaki(k) !== znaki(v)); assert.deepEqual(zle.slice(0, 8), []); });
