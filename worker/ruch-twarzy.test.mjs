// Ruch twarzy rozstrzyga jedno miejsce (16 XII 2026, Opus Code): twarz/jaskinia/00-base.js, ruchMniej().
// Windows właściciela ma wyłączone animacje, więc przeglądarka prosi każdą stronę o mniej ruchu. Arkusz słuchał systemu, a nie
// jego ustawienia: przy „Animacje: Pełne” najdłuższe przejście trwało 0,000001 s i przez tygodnie nic się u niego nie ruszało.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const KATALOG = new URL('../twarz/', import.meta.url);
const czytaj = (p) => readFileSync(new URL(p, KATALOG), 'utf8').replace(/\r\n/g, '\n');
const BAZA = czytaj('jaskinia/00-base.js');

function ruch({ zapisane = null, system = false }) {
  const od = BAZA.indexOf('const PREFS_KEY'), doKad = BAZA.indexOf('function savePrefs()');
  assert.ok(od > 0 && doKad > od, 'część z ustawieniami jest tam, gdzie była');
  const f = new Function('localStorage', 'matchMedia', 'clamp', BAZA.slice(od, doKad) + '\nreturn { prefs, mniej: ruchMniej };');
  const w = f({ getItem: () => (zapisane === null ? null : JSON.stringify(zapisane)) }, () => ({ matches: system }), (x, a, b) => Math.min(b, Math.max(a, x)));
  return { ustawienie: w.prefs.motion, mniej: w.mniej() };
}

test('RU1 „Pełne” jest pełne także wtedy, gdy system prosi o mniej ruchu', () => {
  assert.deepEqual(ruch({ zapisane: { pv: 3, motion: 'full' }, system: true }), { ustawienie: 'full', mniej: false });
  assert.deepEqual(ruch({ zapisane: { pv: 3, motion: 'less' }, system: false }), { ustawienie: 'less', mniej: true });
});
test('RU2 świeża przeglądarka i dawne „Pełne”, którego nikt nie wybierał, idą za systemem', () => {
  assert.deepEqual(ruch({ system: true }), { ustawienie: 'auto', mniej: true });
  assert.deepEqual(ruch({ system: false }), { ustawienie: 'auto', mniej: false });
  assert.deepEqual(ruch({ zapisane: { pv: 2, motion: 'full' }, system: true }), { ustawienie: 'auto', mniej: true });
  assert.deepEqual(ruch({ zapisane: { pv: 2, motion: 'less' }, system: false }), { ustawienie: 'less', mniej: true }, 'wybór oszczędnego zostaje');
});
test('RU3 wejście właściciela włącza mu pełny ruch raz, a późniejszy wybór zostaje', () => {
  const U = czytaj('jaskinia/45-settings.js'), od = U.indexOf("const KEY_RUCH_WL"), doKad = U.indexOf('/* a preference changed');
  let samo = 0; const proba = (motion, flaga) => {
    const ls = new Map(flaga ? [['jaskinia:ruch:wlasciciel', '1']] : []), prefs = { motion };
    new Function('lsGet', 'lsSet', 'prefs', 'setPref', 'ustSamo', U.slice(od, doKad) + '\nruchWlasciciela();')((k) => ls.get(k) ?? null, (k, v) => ls.set(k, v), prefs, (k, v) => { prefs[k] = v; }, (f) => { samo++; f(); });
    return prefs.motion;
  };
  assert.equal(proba('auto', false), 'full'); assert.equal(samo, 1, 'ustawiła Jaskinia, nie on: nie stanie nad tym, co wybrał na innym urządzeniu (46b-ustawienia.js)');
  assert.equal(proba('less', false), 'less');
  assert.equal(proba('auto', true), 'auto', 'sam wybrał „Jak w systemie” po pierwszym wejściu');
  assert.match(czytaj('jaskinia/55-feedback.js'), /function drzwiMowia\(ja\)[^}]*if \(ja\) ruchWlasciciela\(\)/);
});
// Nowy plik, który sam pyta system o ruch, znowu zatrzymałby coś u niego mimo „Pełne”. Wyjątki: miejsce, które rozstrzyga, i dwa
// moduły żyjące też poza Jaskinią, które najpierw czytają data-motion.
test('RU4 nikt w twarzy nie pyta systemu o ruch z pominięciem ustawienia', () => {
  const wolno = new Set(['jaskinia/00-base.js', 'app.js', 'przestrzen/dom.mjs']), zle = [];
  const idz = (kat) => { for (const n of readdirSync(new URL(kat || '.', KATALOG))) {
    const p = join(kat, n).replace(/\\/g, '/');
    if (p === 'sprawdziany' || n === 'node_modules') continue;
    if (statSync(new URL(p, KATALOG)).isDirectory()) { idz(p + '/'); continue; }
    if (!/\.(js|mjs|css|html)$/.test(n) || wolno.has(p)) continue;
    const t = czytaj(p);
    for (const m of t.matchAll(/prefers-reduced-motion[^\n]*\n?[^\n]*/g)) if (!/data-motion/.test(m[0])) zle.push(p + ': ' + m[0].slice(0, 80));
  } };
  idz('');
  assert.deepEqual(zle, [], 'użyj ruchMniej() w skrypcie albo :root[data-motion="less"] w stylu');
  for (const p of ['app.js', 'przestrzen/dom.mjs']) assert.match(czytaj(p), /dataset\.motion/, p);
});
