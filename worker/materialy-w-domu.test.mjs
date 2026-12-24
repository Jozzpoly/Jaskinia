// Jego modele z „Materiałów” w domu (24 XII 2026, twarz/jaskinia/57c-materialy-w-domu.js; potrzeba 472): co idzie, co da się wziąć i co zostaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const f = readFileSync(new URL('../twarz/jaskinia/57c-materialy-w-domu.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const kod = /const matKlucz = [^\n]+/.exec(f)[0] + '\n' + /\/\* <mat-dom>[\s\S]*?<\/mat-dom> \*\//.exec(f)[0];
const { matKlucz, matRoznica } = new Function('arr', 'OKNO_WGRYWA', kod + '\nreturn { matKlucz, matRoznica };')((x) => (Array.isArray(x) ? x : []), 1500000);
const m = (name, size, r = {}) => ({ kind: 'model', name: name.replace(/\.\w+$/, ''), main: { name, size, sha: name }, deps: [], ...r }), dom = (...l) => new Map(l.map(([n, s], i) => [matKlucz(n, s), { id: 'd' + i, nazwa: n, rozmiar: s }]));

test('MM1. do domu idzie to, czego tam nie ma, od najmniejszego; to, co ma pliki obok albo jest za duże, zostaje i ma nazwę', () => {
  const r = matRoznica([m('Duze.bbmodel', 700), m('male.bbmodel', 30), m('kola.gltf', 90, { deps: [{ name: 'kola.bin' }] }), m('wielkie.glb', 1500001), m('jest.glb', 5), { kind: 'tekstura', main: { name: 't.png', size: 3 } }], dom(['JEST.glb', 5]));
  assert.deepEqual([r.doDomu.map((x) => x.name), r.zostaja.map((x) => x.name), r.stad], [['male', 'Duze'], ['kola', 'wielkie'], []]);
});
test('MM2. na telefonie widać to, co jest w domu, a nie w tej przeglądarce; nowa wersja pliku o tej samej nazwie to osobna rzecz', () => {
  const r = matRoznica([m('kolo.bbmodel', 100)], dom(['kolo.bbmodel', 100], ['kolo.bbmodel', 120], ['rama.gltf', 7])); assert.deepEqual([r.doDomu, r.stad.map((x) => [x.nazwa, x.rozmiar])], [[], [['kolo.bbmodel', 120], ['rama.gltf', 7]]]);
  assert.deepEqual(matRoznica([], dom()), { doDomu: [], zostaja: [], stad: [] });
});
