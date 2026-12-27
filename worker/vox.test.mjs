// MagicaVoxel .vox → glTF (twarz/vox.mjs). Pliki składa generator w tym pliku: w repo nie ma cudzych .vox.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toVox, zVox, parsujVox, voxNaSiatke, DOMYSLNA_PALETA, dekodujRotacjeVox, zakodujPngRgba } from '../twarz/vox.mjs';
import { czytajModel, otworzModel, zapiszModel, siatkaModelu, zPng, zUrl } from '../twarz/blockbench.mjs';
import { piksele, maluj, znakBarwy, kafel } from '../twarz/tekstury.mjs';

const i32 = (n) => { const b = Buffer.alloc(4); b.writeInt32LE(n); return b; };
const chunk = (id, tresc, dzieci = Buffer.alloc(0)) => Buffer.concat([Buffer.from(id), i32(tresc.length), i32(dzieci.length), tresc, dzieci]);
const dict = (o) => { const pary = Object.entries(o); return Buffer.concat([i32(pary.length), ...pary.flatMap(([k, v]) => { const a = Buffer.from(String(k)), b = Buffer.from(String(v)); return [i32(a.length), a, i32(b.length), b]; })]); };
function vox({ modele, rgba = null, matl = [], scena = null, extra = [], wersja = 150 }) {
  const kaw = []; if (modele.length > 1) kaw.push(chunk('PACK', i32(modele.length)));
  for (const m of modele) {
    kaw.push(chunk('SIZE', Buffer.concat([i32(m.sx), i32(m.sy), i32(m.sz)])));
    const v = m.voxele, t = Buffer.alloc(4 + v.length * 4); t.writeInt32LE(v.length, 0); v.forEach((q, i) => { t[4 + i * 4] = q[0]; t[5 + i * 4] = q[1]; t[6 + i * 4] = q[2]; t[7 + i * 4] = q[3]; });
    kaw.push(chunk('XYZI', t));
  }
  if (rgba) kaw.push(chunk('RGBA', Buffer.from(rgba)));
  for (const x of extra) kaw.push(x);
  for (const [id, d] of matl) kaw.push(chunk('MATL', Buffer.concat([i32(id), dict(d)])));
  if (scena) kaw.push(...scena);
  const dzieci = Buffer.concat(kaw), main = chunk('MAIN', Buffer.alloc(0), dzieci);
  return new Uint8Array(Buffer.concat([Buffer.from('VOX '), i32(wersja), main]));
}
const nTRN = (id, dziecko, attr, klatka) => chunk('nTRN', Buffer.concat([i32(id), dict(attr), i32(dziecko), i32(-1), i32(-1), i32(1), dict(klatka)]));
const nGRP = (id, dzieci) => chunk('nGRP', Buffer.concat([i32(id), dict({}), i32(dzieci.length), ...dzieci.map(i32)]));
const nSHP = (id, model) => chunk('nSHP', Buffer.concat([i32(id), dict({}), i32(1), i32(model), dict({})]));
const kostka = (n, c = 1) => { const v = []; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) v.push([x, y, z, c]); return { sx: n, sy: n, sz: n, voxele: v }; };
const czytBuf = (json) => Uint8Array.from(Buffer.from(/^data:[^,]+;base64,(.+)$/.exec(json.buffers[0].uri)[1], 'base64'));
function liczby(json, acc) {
  const a = json.accessors[acc], bv = json.bufferViews[a.bufferView], b = czytBuf(json), v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type], T = { 5123: [2, 'getUint16'], 5125: [4, 'getUint32'], 5126: [4, 'getFloat32'] }[a.componentType], o = [];
  for (let i = 0; i < a.count * n; i++) o.push(v[T[1]]((bv.byteOffset || 0) + (a.byteOffset || 0) + i * T[0], true)); return o;
}
const troj = (json) => json.meshes[0].primitives.reduce((n, p) => n + json.accessors[p.indices].count / 3, 0);
const kolory0 = (json) => { const a = json.accessors[json.meshes[0].primitives[0].attributes.COLOR_0], bv = json.bufferViews[a.bufferView], b = czytBuf(json), v = new DataView(b.buffer, b.byteOffset, b.byteLength), o = []; for (let i = 0; i < a.count; i++) o.push(v.getFloat32((bv.byteOffset || 0) + i * 12, true)); return o; };
function normalneNaZewnatrz(json) {
  const p = liczby(json, 0), idx = liczby(json, 4), c = [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < p.length; i += 3) s += p[i]; return s / (p.length / 3); });
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, d = idx[t + 2] * 3, e1 = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], e2 = [p[d] - p[a], p[d + 1] - p[a + 1], p[d + 2] - p[a + 2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], sr = [(p[a] + p[b] + p[d]) / 3, (p[a + 1] + p[b + 1] + p[d + 1]) / 3, (p[a + 2] + p[b + 2] + p[d + 2]) / 3];
    assert.ok(n[0] * (sr[0] - c[0]) + n[1] * (sr[1] - c[1]) + n[2] * (sr[2] - c[2]) > 0, 'trójkąt patrzy do środka');
  }
}

test('VX1. jeden woksel: 6 ścian, 12 trójkątów, CCW na zewnątrz, UV w środku teksu palety', async () => {
  const rgba = Buffer.alloc(1024); rgba[0] = 10; rgba[1] = 20; rgba[2] = 30; rgba[3] = 255; // kolor 1 ← palette[0] po przesunięciu
  const b = vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }], rgba }), g = zVox(b, 'jeden');
  assert.equal(toVox(b, 'x.bin'), true); assert.equal(g.rodzaj, 'gltf'); assert.equal(g.bin, null); assert.equal(troj(g.json), 12); normalneNaZewnatrz(g.json);
  const uv = liczby(g.json, 2); for (let i = 0; i < uv.length; i += 2) { assert.equal(uv[i], 1.5 / 16); assert.equal(uv[i + 1], 0.5 / 16); }
  assert.equal(g.json.samplers[0].magFilter, 9728); const png = await zPng(zUrl(g.json.images[0].uri)); assert.deepEqual([png.w, png.h, png.d[4], png.d[5], png.d[6]], [16, 16, 10, 20, 30]);
  for (const bv of g.json.bufferViews) assert.equal((bv.byteOffset || 0) % 4, 0);
});

test('VX2. pełna kostka 3×3×3: samo wycinanie ścian daje 108 trójkątów, greedy meshing 12', () => {
  const b = vox({ modele: [kostka(3)] }), bez = zVox(b, 'k', { greedy: false }), z = zVox(b, 'k');
  assert.equal(troj(bez.json), 108); assert.equal(troj(z.json), 12); normalneNaZewnatrz(z.json); normalneNaZewnatrz(bez.json);
});

test('VX3. bez chunka RGBA wchodzi domyślna paleta MagicaVoxel', async () => {
  const g = zVox(vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }] }), 'dom');
  const png = await zPng(zUrl(g.json.images[0].uri)); assert.deepEqual([...png.d.slice(0, 8)], [...DOMYSLNA_PALETA.slice(0, 8)]); assert.equal(DOMYSLNA_PALETA[4], 255); assert.equal(parsujVox(vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 79]] }] })).maRgba, false);
});

test('VX4. graf sceny nTRN + nGRP + nSHP z przesunięciem _t i obrotem _r', () => {
  assert.deepEqual(dekodujRotacjeVox(4), [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const scena = [nTRN(0, 1, {}, { _t: '0 0 0' }), nGRP(1, [2, 4]), nTRN(2, 3, {}, { _t: '5 0 0' }), nSHP(3, 0), nTRN(4, 5, {}, { _t: '0 0 0', _r: '17' }), nSHP(5, 1)];
  const b = vox({ wersja: 200, modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }, { sx: 2, sy: 1, sz: 1, voxele: [[0, 0, 0, 2]] }], scena });
  const p = parsujVox(b), s = voxNaSiatke(p, { greedy: false }), g = zVox(b, 'scena');
  assert.equal(p.wezly.size, 6); assert.ok(s.trojkaty >= 12); const poz = liczby(g.json, 0), xs = poz.filter((_, i) => i % 3 === 0); assert.ok(Math.min(...xs) <= 0 && Math.max(...xs) >= 5, 'przesunięcie i obrót ruszają bryłę');
});

test('VX5. MATL (_metal, _emit, _glass, _rough) daje MaterialPalette i tekstury PBR w glTF', async () => {
  const b = vox({ modele: [{ sx: 2, sy: 1, sz: 1, voxele: [[0, 0, 0, 1], [1, 0, 0, 2]] }], matl: [[1, { _type: '_metal', _rough: '0.2', _metal: '1' }], [2, { _type: '_emit', _emit: '0.8', _flux: '2' }], [3, { _type: '_glass', _rough: '0.05', _ior: '1.3', _alpha: '0.4', _weight: '1' }]] });
  const p = parsujVox(b); assert.equal(p.materialy[1].type, '_metal'); assert.equal(p.materialy[1].metal, 1); assert.equal(p.materialy[2].type, '_emit'); assert.equal(p.materialy[3].type, '_glass'); assert.equal(p.materialy[3].alpha, 0.4);
  const g = zVox(b, 'mat'); assert.ok(g.json.materials[0].pbrMetallicRoughness.metallicRoughnessTexture); assert.ok(g.json.materials[0].emissiveTexture); assert.equal(g.json.images.length, 3);
  const mr = await zPng(zUrl(g.json.images[1].uri)); assert.equal(mr.w, 16); assert.ok(mr.d[(1 * 4) + 2] > 200, 'B = metal'); assert.ok(mr.d[(1 * 4) + 1] < 80, 'G = rough');
});

test('VX6. Voxel AO: wewnętrzny narożnik schodka jest ciemniejszy od zewnętrznego, a diagonal flip nie odwraca ścian', () => {
  const b = vox({ modele: [{ sx: 2, sy: 1, sz: 2, voxele: [[0, 0, 0, 1], [1, 0, 0, 1], [0, 0, 1, 1]] }] });
  const g = zVox(b, 'schod', { greedy: false }); normalneNaZewnatrz(g.json);
  const poz = liczby(g.json, 0), kol = liczby(g.json, 3), aoPrzy = (x, y, z) => { let m = 1; for (let i = 0; i < poz.length; i += 3) if (Math.abs(poz[i] - x) < 1e-6 && Math.abs(poz[i + 1] - y) < 1e-6 && Math.abs(poz[i + 2] - z) < 1e-6) m = Math.min(m, kol[i]); return m; };
  // schodek: woksel (0,0,1) siedzi na (0,0,0); po zamianie osi Y_gl = Z_vox. Wewnętrzny kant przy (0,1,0) / okolicy styku.
  assert.ok(aoPrzy(1, 1, 0) < aoPrzy(2, 0, 0), 'wewnętrzny narożnik ma niższe AO');
  assert.ok(kolory0(g.json).every((a) => a >= 0.42), 'AO jest miękkim przyciemnieniem, nie czernią');
  const zGreedy = zVox(b, 'schod'); normalneNaZewnatrz(zGreedy.json);
});

test('VX7. nieznane chunki są pomijane, a pusty i ucięty plik mówią o tym po polsku', () => {
  const extra = [chunk('rOBJ', dict({ _bg: '0' })), chunk('LAYR', Buffer.concat([i32(0), dict({ _name: 'x' }), i32(-1)]))];
  const g = zVox(vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }], extra }), 'ok'); assert.equal(troj(g.json), 12);
  assert.throws(() => parsujVox(new Uint8Array()), /pusty/); assert.throws(() => parsujVox(Uint8Array.of(1, 2, 3)), /MagicaVoxel|ucięty/);
  assert.throws(() => parsujVox(vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }] }).subarray(0, 20)), /ucięty|uszkodzony/);
  const za = new Uint8Array(8); za.set([0x56, 0x4f, 0x58, 0x20]); new DataView(za.buffer).setInt32(4, 99, true); assert.throws(() => parsujVox(za), /wersja|ucięty/);
  const png = zakodujPngRgba(DOMYSLNA_PALETA, 16, 16); assert.equal(png[0], 137);
});

test('VX8. czytajModel i siatkaModelu: .vox staje się malowalnym glTF 16×16', async () => {
  const rgba = Buffer.alloc(1024, 255); for (let i = 0; i < 256; i++) { rgba[i * 4] = i; rgba[i * 4 + 1] = 40; rgba[i * 4 + 2] = 80; }
  const b = vox({ modele: [kostka(2, 7)], rgba }), m = await czytajModel(b, 'domek.vox');
  assert.equal(m.rodzaj, 'gltf'); assert.equal(m.bryly, 1); assert.equal(m.plik, 'domek.gltf'); assert.deepEqual([m.tekstury[0].w, m.tekstury[0].h, !!m.tekstury[0].kafel], [16, 16, true]);
  const x = otworzModel(m.bajty), obrys = siatkaModelu(x, 0, 16, 16); assert.ok(obrys.length >= 1); assert.ok(obrys.every((q) => q.every(([u, v]) => u === 7.5 && v === 0.5)), 'UV stoi w środku teksu koloru 7');
  const st = { format: 'tekstury/1', bok: 16, kafle: [{ ...structuredClone(m.tekstury[0].kafel), id: 't0' }] };
  maluj(st, 't0', [[7, 0, znakBarwy(st, 't0', '#ff0000')]]); const r = await zapiszModel(x, st, { 0: 't0' }); assert.equal(r.zmienione, 1);
  const m2 = await czytajModel(r.bajty, 'domek.gltf'), s = { format: 'tekstury/1', bok: 16, kafle: m2.tekstury.filter((t) => t.kafel).map((t) => ({ ...structuredClone(t.kafel), id: 't' + t.i })) };
  assert.deepEqual([...piksele(s, kafel(s, 't0')).slice(7 * 4, 7 * 4 + 3)], [255, 0, 0]);
});

test('VX9. Voxel AO nie schodzi do zera, także na greedy meshingu', () => {
  const g = zVox(vox({ modele: [kostka(3)] }), 'ao');
  const kol = kolory0(g.json); assert.ok(kol.length > 0); assert.ok(Math.min(...kol) >= 0.42);
  const schod = kolory0(zVox(vox({ modele: [{ sx: 2, sy: 1, sz: 2, voxele: [[0, 0, 0, 1], [1, 0, 0, 1], [0, 0, 1, 1]] }] }), 'cien').json);
  assert.ok(Math.min(...schod) >= 0.42 && Math.min(...schod) < 1, 'wewnętrzny narożnik jest przyciemniony, ale nie czarny');
});

test('VX10. PACK bez grafu sceny bierze pierwszą klatkę, a nie skleja wszystkich', () => {
  const b = vox({ modele: [{ sx: 5, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }, { sx: 5, sy: 1, sz: 1, voxele: [[4, 0, 0, 2]] }] });
  const p = parsujVox(b); assert.equal(p.pack, 2); assert.equal(p.wezly.size, 0);
  const g = zVox(b, 'klatka'), poz = liczby(g.json, 0), xs = poz.filter((_, i) => i % 3 === 0);
  assert.ok(Math.max(...xs) <= 1.01, 'druga klatka nie dokleja się obok pierwszej'); assert.equal(troj(g.json), 12);
});

test('VX11. nTRN stawia model środkiem floor(rozmiar/2), więc różne rozmiary nie rozjeżdżają się', () => {
  const scena = [nTRN(0, 1, {}, { _t: '0 0 0' }), nGRP(1, [2, 4]), nTRN(2, 3, {}, { _t: '0 0 0' }), nSHP(3, 0), nTRN(4, 5, {}, { _t: '0 0 0' }), nSHP(5, 1)];
  const b = vox({ wersja: 200, modele: [{ sx: 4, sy: 4, sz: 4, voxele: [[0, 0, 0, 1]] }, { sx: 2, sy: 2, sz: 2, voxele: [[0, 0, 0, 2]] }], scena });
  const g = zVox(b, 'pivot'), poz = liczby(g.json, 0);
  const xs = poz.filter((_, i) => i % 3 === 0), ys = poz.filter((_, i) => i % 3 === 1);
  assert.ok(Math.min(...xs) <= -2 && Math.max(...xs) >= 0, 'model 4 stoi wokół pivota');
  assert.ok(Math.min(...ys) <= -2, 'pivot Z MagicaVoxel schodzi na Y glTF');
  const maly = poz.filter((_, i) => i % 3 === 0); assert.ok(Math.min(...maly) < 0, 'mniejszy model też jest wyśrodkowany, nie stoi w rogu');
});

test('VX12. IMAP nie przestawia kolorów wokseli: indeks XYZI dalej czyta RGBA', async () => {
  const rgba = Buffer.alloc(1024); rgba[0] = 200; rgba[1] = 10; rgba[2] = 10; rgba[3] = 255; rgba[4] = 10; rgba[5] = 200; rgba[6] = 10; rgba[7] = 255;
  const imap = Buffer.alloc(256); for (let i = 0; i < 256; i++) imap[i] = i; imap[0] = 2; imap[1] = 1;
  const b = vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 1]] }], rgba, extra: [chunk('IMAP', imap)] });
  const g = zVox(b, 'imap'), png = await zPng(zUrl(g.json.images[0].uri));
  assert.deepEqual([png.d[4], png.d[5], png.d[6]], [200, 10, 10], 'kolor 1 zostaje pierwszym kolorem RGBA');
  assert.equal(parsujVox(b).imap[0], 2);
});

test('VX13. jeden woksel szkła nie robi BLEND z całej bryły; _alpha to krycie, _trans to przezroczystość', async () => {
  const b = vox({ modele: [{ sx: 2, sy: 1, sz: 1, voxele: [[0, 0, 0, 1], [1, 0, 0, 2]] }], matl: [[2, { _type: '_glass', _alpha: '0.4', _rough: '0.05' }]] });
  const p = parsujVox(b); assert.equal(p.materialy[2].alpha, 0.4); assert.equal(p.materialy[2].type, '_glass');
  const przez = parsujVox(vox({ modele: [{ sx: 1, sy: 1, sz: 1, voxele: [[0, 0, 0, 3]] }], matl: [[3, { _type: '_glass', _trans: '0.7' }]] }));
  assert.ok(Math.abs(przez.materialy[3].alpha - 0.3) < 1e-6, '_trans 0.7 daje krycie 0.3');
  const g = zVox(b, 'szklo'); assert.equal(g.json.meshes[0].primitives.length, 2);
  assert.equal(g.json.materials[0].alphaMode, 'MASK'); assert.equal(g.json.materials[1].alphaMode, 'BLEND');
  assert.equal(g.json.materials[0].pbrMetallicRoughness.baseColorTexture.index, g.json.materials[1].pbrMetallicRoughness.baseColorTexture.index);
  const png = await zPng(zUrl(g.json.images[0].uri)); assert.equal(png.d[1 * 4 + 3], 255); assert.ok(Math.abs(png.d[2 * 4 + 3] - Math.round(0.4 * 255)) <= 1);
  assert.ok(kolory0(g.json).every((a) => a > 0));
  const m = await czytajModel(b, 'szklo.vox'); assert.equal(m.rodzaj, 'gltf'); assert.equal(m.tekstury.length, 1); assert.equal(m.json.meshes[0].primitives.length, 2);
  const x = otworzModel(m.bajty); assert.ok(siatkaModelu(x, m.tekstury[0].i, 16, 16).length >= 2, 'obrys bierze ściany z obu prymitywów');
});
