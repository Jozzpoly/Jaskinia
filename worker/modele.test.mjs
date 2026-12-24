// Jego modele w grze, która mieszka w domu (24 XII 2026, twarz/modele.mjs): plik z zapisu Blockbencha, półka z częściami, jedna siatka na materiał.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { BIBLIOTEKI, PLIKI_BIBLIOTEK, mapaBibliotek } from './biblioteki.mjs';

const P = (s) => new URL('../public' + s, import.meta.url).href;
registerHooks({ resolve: (n, k, dalej) => (BIBLIOTEKI[n] ? { url: P(BIBLIOTEKI[n]), shortCircuit: true } : dalej(n, k)) }); // ta sama mapa, którą dostaje strona narzędzia
globalThis.document ??= { createElementNS: () => { const s = {}; return { width: 16, height: 16, addEventListener: (k, f) => { s[k] = f; }, removeEventListener() {}, set src(x) { setTimeout(() => (/^data:image/.test(x) ? s.load : s.error)?.call(this), 1); } }; } };
const { model, czesci, ROZSZERZENIA } = await import(P('/jaskinia/modele.mjs')), THREE = await import(P('/klocki/three-0.180.0.mjs'));

const scianki = (t) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((s) => [s, { uv: [0, 0, 16, 16], texture: t }]));
const kostka = (id, from, to, r = {}) => ({ uuid: id, name: id, from, to, origin: [0, 0, 0], faces: scianki(0), ...r }), gr = (name, children, r = {}) => ({ name, uuid: 'g-' + name, origin: [0, 0, 0], children, ...r });
const OBRAZ = { uuid: 't0', name: 'guma.png', source: 'data:image/png;base64,AAAA' };
const plik = (elements, outliner, r = {}) => new Blob([JSON.stringify({ meta: { format_version: '4.10', model_format: 'java_block' }, name: 'próba', resolution: { width: 16, height: 16 }, textures: [OBRAZ], elements, outliner, ...r })]);
const rozmiar = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).toArray().map((v) => Math.round(v * 1000) / 1000), siatki = (o) => { let n = 0; o.traverse((x) => { if (x.isMesh) n++; }); return n; };
const KOLA = () => plik([kostka('o1', [0, 0, 0], [4, 16, 16]), kostka('o2', [0, 0, 0], [4, 16, 16], { rotation: [45, 0, 0], origin: [2, 8, 8] }), kostka('f', [-1, 6, 6], [5, 10, 10], { faces: scianki(null) }), kostka('m', [30, 0, 0], [32, 8, 8]), kostka('z', [90, 0, 0], [99, 9, 9], { visibility: false })],
  [gr('big_wheel', [gr('tire', ['o1', 'o2']), gr('rim', ['f'])]), gr('small_wheel', ['m']), gr('schowane', ['z'], { visibility: false })]);

test('MD1. .bbmodel prosto z zapisu: 16 pikseli to metr, obrót wokół własnego punktu, schowane nie wchodzi, a kostki o jednym materiale to jedno rysowanie', async () => {
  const o = await model(KOLA()), r = rozmiar(o); assert.equal(o.userData.rodzaj, 'bbmodel'); assert.equal(siatki(o), 1); assert.equal(r[0], 2); // od 0 do 32 pikseli; ściana bez tekstury nie istnieje, więc felgi nie widać
  assert.equal(r[1], Math.round(Math.SQRT2 * 1000) / 1000); let t = null; o.traverse((x) => { if (x.isMesh) t = x.material.map; }); assert.deepEqual([t.magFilter, t.minFilter, t.generateMipmaps], [THREE.NearestFilter, THREE.NearestFilter, false], 'ostre piksele');
});
test('MD2. półka: z pliku daje się wybrać część po nazwie, a grupa z trzema grupami w środku oddaje swoje dzieci i siebie', async () => {
  const p = KOLA(), l = await czesci(p); assert.deepEqual(l.map((c) => c.czesc), ['big_wheel', 'small_wheel']); const m = await model(p, { czesc: 'small_wheel' }); assert.deepEqual(rozmiar(m), [0.125, 0.5, 0.5]); assert.equal(m.name, 'small_wheel');
  await assert.rejects(model(p, { czesc: 'tlok' }), /nie ma części „tlok”/);
  const k = (n) => kostka(n, [0, 0, 0], [8, 8, 8]), regal = plik(['a', 'b', 'c', 'd'].map(k), [gr('wszystko', [gr('kola', [gr('duze', ['a']), gr('male', ['b']), gr('male', ['c'], { uuid: 'g-male2' })]), gr('tlok', ['d'])])]);
  assert.deepEqual((await czesci(regal)).map((c) => c.czesc), ['kola/duze', 'kola/male', 'kola/male (2)', 'kola', 'tlok']);
});
test('MD3. .gltf i .obj wchodzą tą samą drogą, brakujący obrazek ma nazwę, a cudzy plik mówi, że nie jest modelem', async () => {
  const obj = await model(new Blob(['mtllib brak.mtl\no kostka\nv 0 0 0\nv 2 0 0\nv 0 3 0\nf 1 2 3\n'])); assert.deepEqual([obj.userData.rodzaj, rozmiar(obj)], ['obj', [2, 3, 0]]);
  const bez = await model(plik([kostka('a', [0, 0, 0], [16, 16, 16])], ['a'], { textures: [{ uuid: 't', name: 'zgubiona.png' }] })); assert.deepEqual(bez.userData.braki, ['zgubiona.png']);
  const b = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 2, 0]).buffer).toString('base64'), gltf = JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'bryla' }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 2, 0] }], bufferViews: [{ buffer: 0, byteLength: 36 }], buffers: [{ byteLength: 36, uri: 'data:application/octet-stream;base64,' + b }] });
  globalThis.self ??= globalThis; globalThis.ProgressEvent ??= class extends Event {}; const g = await model(new TextEncoder().encode(gltf)); assert.deepEqual([g.userData.rodzaj, rozmiar(g)], ['gltf', [1, 2, 0]]);
  for (const zly of ['{"nazwa":"nie model"}', 'zwykły tekst', '']) await assert.rejects(model(new Blob([zly])), /to nie jest \.bbmodel/); await assert.rejects(model(null), /podaj plik/);
  assert.ok(ROZSZERZENIA.test('Offroad Wheels.BBMODEL') && !ROZSZERZENIA.test('mapa.vox'));
});
test('MD4. narzędzie dostaje czytnik z mapy razem z tym, czego on sam potrzebuje; czytnik Blockbencha jest jeden, ten z okna „Materiały”', () => {
  const m = JSON.parse(/<script type="importmap"[^>]*>([\s\S]*?)<\/script>/.exec(mapaBibliotek(`<script type="module">import { model } from 'jaskinia/modele';</script>`))[1]).imports, zrodlo = readFileSync(new URL('../public/jaskinia/modele.mjs', import.meta.url), 'utf8');
  for (const [, n] of zrodlo.matchAll(/^import [^\n]* from '([^']+)'/gm)) assert.equal(m[n], BIBLIOTEKI[n], n); assert.equal(m['jaskinia/modele'], '/jaskinia/modele.mjs'); assert.ok(PLIKI_BIBLIOTEK.includes('/jaskinia/modele.mjs'), 'piaskownica wpuszcza go z nazwy');
  assert.ok(zrodlo.includes(readFileSync(new URL('../twarz/jaskinia/56b-blockbench.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n').trimEnd())); assert.match(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'), /\n\/jaskinia\/modele\.mjs\r?\n\s+Access-Control-Allow-Origin: \*/);
});
test('MD5. model ze szkieletem: domyślnie zwykła bryła w miejscu, w którym stawiają ją kości; z kosci: true gra rusza każdą po nazwie, a gniazda mówią, gdzie co jest', async () => {
  const f = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, /* przy drugiej kości */ 0, 0, 0, 1, 0, 0, 0, 1, 0]), kosc = new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), waga = new Float32Array(Array.from({ length: 24 }, (_, i) => (i % 4 ? 0 : 1)));
  const odwr = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), b = Buffer.concat([f, kosc, waga, odwr].map((x) => Buffer.from(x.buffer))), wid = [[0, 72], [72, 24], [96, 96], [192, 128]];
  const g = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }], nodes: [{ mesh: 0, skin: 0, name: 'amortyzator' }, { name: 'Part_Lower', children: [2] }, { name: 'Part_Upper', translation: [0, 5, 0] }], skins: [{ joints: [1, 2], inverseBindMatrices: 3 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 6, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }, { bufferView: 1, componentType: 5121, count: 6, type: 'VEC4' }, { bufferView: 2, componentType: 5126, count: 6, type: 'VEC4' }, { bufferView: 3, componentType: 5126, count: 2, type: 'MAT4' }], bufferViews: wid.map(([byteOffset, byteLength]) => ({ buffer: 0, byteOffset, byteLength })), buffers: [{ byteLength: b.length, uri: 'data:application/octet-stream;base64,' + b.toString('base64') }] };
  const p = new Blob([JSON.stringify(g)]), o = await model(p); let szkielet = 0; o.traverse((x) => { if (x.isSkinnedMesh) szkielet++; }); assert.deepEqual([szkielet, siatki(o), rozmiar(o)], [0, 1, [1, 6, 0]]); assert.deepEqual(o.userData.gniazda, { Part_Lower: [0, 0, 0], Part_Upper: [0, 5, 0] });
  const z = await model(p, { kosci: true }), z2 = await model(p, { kosci: true }); z.getObjectByName('Part_Upper').position.y = 9; z.updateMatrixWorld(true); z2.updateMatrixWorld(true); const wys = (q) => { const x = []; q.traverse((s) => { if (s.isSkinnedMesh) { s.computeBoundingBox(); x.push(s.boundingBox.max.y); } }); return x[0]; }; assert.deepEqual([wys(z), wys(z2)], [10, 6], 'każda kopia ma własne kości');
});
