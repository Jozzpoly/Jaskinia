// Plik Blockbencha tam i z powrotem (twarz/blockbench.mjs; 25 XII 2026, Opus czatu). Ręka: proby/reka/tekstury-blockbench.cjs. Obrazki do PNG1 zapisał Pillow, nie nasz koder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zPng, doPng, zUrl, naUrl, czytajBb, zapiszBb, klatkiBb, siatkaBb, scianaZ, gdzieModelu } from '../twarz/blockbench.mjs';
import { piksele, maluj, barwyKafla, znakBarwy, klatkiZ, tempoZ } from '../twarz/tekstury.mjs';
const Z_PILLOW = {
  "rgba": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAABE0lEQVR4XgEIAff+AIK3DoB/GlAAvvB+gDR/Bv9u0I8Bx1EkAeNAQwACa24BBNPdkoETQ8SA2hs6ACA/gQE7G3L+5tCdT9XVA7T0+7n/AIMLt4AJ1ruABOcX/1xkPAHssLX+gOw3/ryXEoAuaq7+BDZA980myfQAK4k1AELPBv4sMhoBYYdJgBuz5X/isv0CAEJD0wBW3r4BHteWAehW6ICi9YxN8M5LAMFb/01cLftNAbggtv9ZfAT/flzNAQe21P9vRCVPh/sTsSrF+QH6HycCAOa6q/5IVWVN9JAo/9VX102KDmQB4Vxw/1wV8QFUG0QAAryiTAPKf4kAzpRAAuqp3DMEw9b+3rYqATuYpUzuu43+jaR8F0Kf2W8AAAAASUVORK5CYII=",
    "grcOgH8aUAC+8H6ANH8G/27QjwHHUSQB40BDAAJrbgFVlKABaF1kgJgLuIBUSocAqZoB/q0hnk2c9qEB9vFaAIMLt4AJ1ruABOcX/1xkPAHssLX+gOw3/ryXEoAuaq7+uUuuTS+fok1aKEz/nvdS/xgpzwB5sICA10oc/xD8qwFCQ9MAVt6+AR7XlgHoVuiAovWMTfDOSwDBW/9NXC37Tbggtv8RnLr+j/iH/5auW/4F8oBNjO2T/rayjP+w0bMB5rqr/khVZU30kCj/1VfXTYoOZAHhXHD/XBXxAVQbRACiXPcBEtTuTcIkaAG/ALOAjtE6/78SmgCXrZZNQtbR/g=="
  ],
  "rgb z filtrami": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAG0lEQVR4XmNkYGCQY+DHRCwMcvwMDFjQ4JQAAF4dBXPQ7V9OAAAAAElFTkSuQmCC",
    "AAAA/x4AD/88AB7/WgAt/3gAPP+WAEv/tABa/9IAaf8AHg//Hh4e/zweLf9aHjz/eB5L/5YeWv+0Hmn/0h54/wA8Hv8ePC3/PDw8/1o8S/94PFr/ljxp/7Q8eP/SPIf/AFot/x5aPP88Wkv/Wlpa/3haaf+WWnj/tFqH/9Jalv8AeDz/HnhL/zx4Wv9aeGn/eHh4/5Z4h/+0eJb/0nil/wCWS/8ellr/PJZp/1qWeP94lof/lpaW/7SWpf/SlrT/ALRa/x60af88tHj/WrSH/3i0lv+WtKX/tLS0/9K0w/8A0mn/HtJ4/zzSh/9a0pb/eNKl/5bStP+00sP/0tLS/w=="
  ],
  "paleta 4 bity, jedna przezroczysta": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIBAMAAAA2IaO4AAAAJFBMVEW0w7y0lqVptI8ew3Eellq0aY9paWkeaUS0HmlpHkQeLSYeAA8QafXyAAAABHRSTlP///8AQCqp9AAAACVJREFUeF5j3P3v/geW9/8ZGJgYGBgYWM7+f/8ByoJI/H8P5gIAYxcQr4EKY3wAAAAASUVORK5CYII=",
    "HgAP/x4AD/8eAA//aR5E/2keRP+0Hmn/tB5p/7Qeaf8eLSb/Hi0m/x4tJv9pHkT/aR5E/7Qeaf+0Hmn/tB5p/x4tJv8eLSb/Hi0m/2keRP9pHkT/tB5p/7Qeaf+0Hmn/HmlE/x5pRP8eaUT/aWlp/2lpaf+0aY//tGmP/7Rpj/8eaUT/HmlE/x5pRP9paWn/aWlp/7Rpj/+0aY//tGmP/x6WWv8ellr/HpZa/2m0j/9ptI//tJal/7SWpf+0lqX/HsNxAB7DcQAew3EAabSP/2m0j/+0w7z/tMO8/7TDvP8ew3EAHsNxAB7DcQBptI//abSP/7TDvP+0w7z/tMO8/w=="
  ],
  "szarości": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAAAAADhZOFXAAAAEklEQVR4XmNkkIcAJkYoII8BAEI3ASE1K3TOAAAAAElFTkSuQmCC",
    "AAAA/x8fH/8+Pj7/XV1d/3x8fP+bm5v/urq6/9nZ2f8BAQH/ICAg/z8/P/9eXl7/fX19/5ycnP+7u7v/2tra/wICAv8hISH/QEBA/19fX/9+fn7/nZ2d/7y8vP/b29v/AwMD/yIiIv9BQUH/YGBg/39/f/+enp7/vb29/9zc3P8EBAT/IyMj/0JCQv9hYWH/gICA/5+fn/++vr7/3d3d/wUFBf8kJCT/Q0ND/2JiYv+BgYH/oKCg/7+/v//e3t7/BgYG/yUlJf9ERET/Y2Nj/4KCgv+hoaH/wMDA/9/f3/8HBwf/JiYm/0VFRf9kZGT/g4OD/6Kiov/BwcH/4ODg/w=="
  ],
  "szarości z przezroczystością": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAQAAABuBnYAAAAAFUlEQVR4XmNkYJBHgSwMKgwogD4CALUfAfPb3q/BAAAAAElFTkSuQmCC",
    "AAAAAB8fHwA+Pj4AXV1dAHx8fACbm5sAurq6ANnZ2QAAAAAkHx8fJD4+PiRdXV0kfHx8JJubmyS6urok2dnZJAAAAEgfHx9IPj4+SF1dXUh8fHxIm5ubSLq6ukjZ2dlIAAAAbB8fH2w+Pj5sXV1dbHx8fGybm5tsurq6bNnZ2WwAAACQHx8fkD4+PpBdXV2QfHx8kJubm5C6urqQ2dnZkAAAALQfHx+0Pj4+tF1dXbR8fHy0m5ubtLq6urTZ2dm0AAAA2B8fH9g+Pj7YXV1d2Hx8fNibm5vYurq62NnZ2dgAAAD8Hx8f/D4+PvxdXV38fHx8/Jubm/y6urr82dnZ/A=="
  ],
  "jeden bit": [
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAIAQAAAADsdIMmAAAAEUlEQVR4XmOYxKDCpMrkCSMBEY4B40Jr674AAAAASUVORK5CYII=",
    "/////wAAAP8AAAD//////wAAAP8AAAD//////wAAAP8AAAD/AAAA//////8AAAD/AAAA//////8AAAD/AAAA/wAAAP//////AAAA/wAAAP//////AAAA/wAAAP///////////wAAAP8AAAD//////wAAAP8AAAD//////wAAAP8AAAD/AAAA//////8AAAD/AAAA//////8AAAD/AAAA/wAAAP//////AAAA/wAAAP//////AAAA/wAAAP///////////wAAAP8AAAD//////wAAAP8AAAD//////wAAAP8AAAD/AAAA//////8AAAD/AAAA//////8AAAD/AAAA/w=="
  ]
};
const bajty = (b) => Uint8Array.from(Buffer.from(b, 'base64')), obraz = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x, y), (y * w + x) * 4); return d; }, url = async (d, w, h) => naUrl(await doPng(d, w, h));
const A = obraz(16, 16, (x, y) => (x === 3 && y === 4 ? [10, 200, 30, 77] : x < 2 ? [0, 0, 0, 0] : [x * 10, y * 10, 50, 255])), B = obraz(16, 64, (x, y) => [y * 3, 20, x * 5, 255]);
const plik = async (tekstury) => JSON.stringify({ meta: { format_version: '5.0', model_format: 'free', box_uv: false }, name: 'Koło', resolution: { width: 16, height: 16 }, elements: [{ name: 'cube', from: [0, 0, 0], to: [16, 16, 16], uuid: 'e1', origin: [8, 8, 8], faces: { north: { uv: [0, 0, 16, 16], texture: 0 } } }], outliner: ['e1'], textures: tekstury, animations: [{ name: 'obrót', length: 1.25 }] });
const st0 = (m) => ({ format: 'tekstury/1', bok: 16, kafle: m.tekstury.filter((t) => t.kafel).flatMap((t) => [{ ...structuredClone(t.kafel), id: 't' + t.i }, ...t.klatki.map((k, n) => ({ ...structuredClone(k), id: `t${t.i}-k${n + 2}`, klatkaZ: 't' + t.i }))]) }), gdzie = (m) => Object.fromEntries(m.tekstury.filter((t) => t.kafel).map((t) => [t.i, 't' + t.i]));

test('PNG1. cudze PNG w każdym rodzaju: paleta, szarości, jeden bit, filtry wierszy, co do piksela', async () => { for (const [n, [png, raw]] of Object.entries(Z_PILLOW)) { const o = await zPng(bajty(png)); assert.deepEqual([o.w, o.h], [8, 8], n); assert.deepEqual([...o.d], [...bajty(raw)], n); } });
test('PNG2. nasz PNG wraca co do piksela, także półprzezroczysty; to, co nim nie jest, mówi o tym', async () => {
  const o = await zPng(await doPng(A, 16, 16)); assert.deepEqual([...o.d], [...A]); assert.deepEqual([...zUrl(naUrl(Uint8Array.from([1, 2, 3])))], [1, 2, 3]); assert.equal(zUrl('data:image/webp;base64,AAAA'), null); await assert.rejects(zPng(Uint8Array.from([1, 2, 3])), /nie jest PNG/); await assert.rejects(zPng((await doPng(A, 16, 16)).slice(0, 60)));
});

test('BB1. model wczytany i oddany bez ruszenia czegokolwiek jest tym samym plikiem', async () => {
  const t = await plik([{ name: 'kolo.png', path: 'C:\\x\\kolo.png', relative_path: '../kolo.png', uuid: 'u1', source: await url(A, 16, 16) }, { name: 'anim.png', uuid: 'u2', uv_width: 16, uv_height: 16, source: await url(B, 16, 64) }]), m = await czytajBb(t); assert.equal(m.nazwa, 'Koło'); assert.deepEqual(m.tekstury.map((x) => [x.nazwa, x.w, x.h, x.klatki.length]), [['kolo', 16, 16, 0], ['anim', 16, 16, 3]], 'pasek z animacją to pierwsza klatka i trzy dalsze');
  const st = st0(m); assert.deepEqual([...piksele(st, st.kafle[0])], [...A].map((v, i) => (A[(i >> 2) * 4 + 3] ? v : 0))); const w = await zapiszBb(m.json, st, gdzie(m)); assert.equal(w.zmienione, 0); assert.equal(w.tekst, JSON.stringify(JSON.parse(t)));
});
test('BB2. namalowany piksel zmienia tylko swoją teksturę: obraz w środku, ścieżka do starego pliku znika, reszta modelu co do znaku', async () => {
  const t = await plik([{ name: 'kolo.png', path: 'C:\\x\\kolo.png', relative_path: '../kolo.png', uuid: 'u1', render_mode: 'emissive', source: await url(A, 16, 16) }, { name: 'b.png', uuid: 'u2', path: '/b.png', source: await url(B, 16, 64) }]), m = await czytajBb(t), st = st0(m); maluj(st, 't0', [[5, 5, znakBarwy(st, 't0', '#ff0000')]]);
  const w = await zapiszBb(m.json, st, gdzie(m)), j = JSON.parse(w.tekst), byl = JSON.parse(t); assert.equal(w.zmienione, 1); const o = await zPng(zUrl(j.textures[0].source)); assert.deepEqual([...o.d.slice((5 * 16 + 5) * 4, (5 * 16 + 5) * 4 + 4)], [255, 0, 0, 255]); assert.deepEqual([...o.d.slice((4 * 16 + 3) * 4, (4 * 16 + 3) * 4 + 4)], [10, 200, 30, 77], 'półprzezroczysty obok nietknięty');
  assert.equal(j.textures[0].path, ''); assert.equal('relative_path' in j.textures[0], false); assert.equal(j.textures[0].internal, true); assert.equal(j.textures[0].render_mode, 'emissive'); assert.deepEqual(j.textures[1], byl.textures[1]); delete j.textures; delete byl.textures; assert.deepEqual(j, byl);
});
test('BB3. warstwy z Blockbencha wchodzą jako warstwy i wracają jako warstwy; te, których kafel nie umie, zlewają się i zostają u niego nietknięte', async () => {
  const c = obraz(4, 4, () => [255, 0, 0, 128]), W = (x) => ({ name: 'layer', offset: [0, 0], scale: [1, 1], opacity: 100, visible: true, blend_mode: 'default', ...x }), l = [W({ name: 'Baza', width: 16, height: 16, data_url: await url(A, 16, 16) }), W({ name: 'Cień', offset: [6, 7], opacity: 40, blend_mode: 'multiply', width: 4, height: 4, data_url: await url(c, 4, 4) }), W({ name: 'Szkic', visible: false, width: 16, height: 16, data_url: await url(A, 16, 16) })];
  const t = await plik([{ name: 'a.png', layers_enabled: true, layers: l, source: await url(A, 16, 16) }, { name: 'b.png', layers_enabled: true, layers: [l[0], W({ blend_mode: 'difference', width: 16, height: 16, data_url: await url(A, 16, 16) })], source: await url(A, 16, 16) }]), m = await czytajBb(t), st = st0(m);
  assert.deepEqual(st.kafle[0].warstwy.map((x) => [x.n, x.moc, x.tryb, x.ukryta]), [['Baza', undefined, undefined, undefined], ['Cień', 40, 'mnoz', undefined], ['Szkic', undefined, undefined, 1]]); assert.equal(st.kafle[1].warstwy, undefined); assert.equal(m.tekstury[1].zlane, true); assert.equal((await zapiszBb(m.json, st, gdzie(m))).tekst, JSON.stringify(JSON.parse(t)), 'nieruszone wracają nietknięte, razem z przesunięciem warstwy');
  maluj(st, 't0', [[0, 0, znakBarwy(st, 't0', '#00ff00')]], 'w2'); const j = JSON.parse((await zapiszBb(m.json, st, gdzie(m))).tekst); assert.deepEqual(j.textures[0].layers.map((x) => [x.name, x.opacity, x.blend_mode, x.visible]), [['Baza', 100, 'default', true], ['Cień', 40, 'multiply', true], ['Szkic', 100, 'default', false]]); const d = (await zPng(zUrl(j.textures[0].layers[1].data_url))).d; assert.deepEqual([...d.slice(0, 4)], [0, 255, 0, 255]); assert.deepEqual([...d.slice((7 * 16 + 6) * 4, (7 * 16 + 6) * 4 + 4)], [255, 0, 0, 128]); assert.equal(j.textures[1].layers.length, 2);
  const m2 = await czytajBb(JSON.stringify(j)); assert.deepEqual(m2.tekstury[0].kafel.warstwy.map((x) => x.n), ['Baza', 'Cień', 'Szkic'], 'i czyta się znowu');
});
test('BB4. czego nie da się wziąć, mówi po ludzku, a reszta pliku i tak wchodzi', async () => {
  const m = await czytajBb(await plik([{ name: 'gdzieś.png', path: '/x.png' }, { name: 'duza.png', source: await url(new Uint8ClampedArray(512 * 16 * 4).fill(255), 512, 16) }, { name: 'ok', source: await url(A, 16, 16) }, { name: 'zla', source: 'data:image/png;base64,AAAA' }])); assert.deepEqual(m.tekstury.map((t) => !!t.kafel), [false, false, true, false]); assert.match(m.tekstury[0].brak, /nie ma jej obrazu/); assert.match(m.tekstury[1].brak, /512×16/); await assert.rejects(czytajBb('{"a":1}'), /Blockbencha/);
  assert.equal(klatkiBb({ uv_width: 16, uv_height: 16 }, 32, 128), 4); assert.equal(klatkiBb({ uv_width: 32, uv_height: 16 }, 32, 16), 1); assert.equal(klatkiBb({}, 16, 24, { width: 16, height: 16 }), 1);
});
test('BB5. gdzie na obrazie leżą ściany: kostki prostokątami, siatki wielokątami, te same raz, w pikselach tekstury i na pierwszej klatce', () => {
  const j = { resolution: { width: 16, height: 16 }, textures: [{ uuid: 'a', uv_width: 32, uv_height: 16 }, { uuid: 'b' }], elements: [{ faces: { north: { uv: [0, 0, 8, 4], texture: 0 }, south: { uv: [8, 4, 0, 0], texture: 0 }, up: { uv: [8, 0, 16, 16], texture: 'b' }, down: { uv: [0, 0, 0, 0], texture: 0 }, east: { uv: [0, 0, 4, 4], texture: null } } }, { type: 'mesh', faces: { x: { texture: 0, vertices: ['p', 'q', 'r', 's'], uv: { p: [0, 8], q: [4, 8], r: [0, 12], s: [4, 12] } } } }] };
  assert.deepEqual(siatkaBb(j, 0, 64, 32), [[[0, 0], [16, 0], [16, 8], [0, 8]], [[0, 16], [8, 16], [8, 24], [0, 24]]], 'uv 32×16 na obrazie 64×32, więc razy dwa; odwrócona ściana to to samo miejsce'); assert.deepEqual(siatkaBb(j, 1, 16, 64), [[[8, 0], [16, 0], [16, 16], [8, 16]]], 'cztery klatki: obrys na pierwszej'); assert.deepEqual(siatkaBb(j, 7, 16, 16), []);
});
test('BB6. ściana pod ręką: z narożników trójkąta wychodzi jej prostokąt w pikselach, także przy odwróconym obrazie i ułamkach', () => {
  const uv = (x, y, w, h) => [x / w, 1 - y / h]; assert.deepEqual(scianaZ([uv(4, 0, 16, 16), uv(4, 8, 16, 16), uv(12, 0, 16, 16)], 16, 16), [4, 0, 12, 8]); assert.deepEqual(scianaZ([uv(12, 8, 16, 16), uv(12, 0, 16, 16), uv(4, 8, 16, 16)], 16, 16), [4, 0, 12, 8]);
  assert.deepEqual(scianaZ([uv(0.5, 0.25, 16, 16), uv(0.5, 2.5, 16, 16), uv(3.2, 0.25, 16, 16)], 16, 16), [0, 0, 4, 3], 'ściana zaczęta w środku piksela bierze go całego'); assert.deepEqual(scianaZ([uv(16, 16, 16, 16), uv(16, 16, 16, 16), uv(16, 16, 16, 16)], 16, 16), [15, 15, 16, 16], 'ściana bez pola ma jeden piksel, nie zero');
  assert.deepEqual(gdzieModelu({ tekstury: [{ i: 0, kafel: 'a' }, { i: 3, kafel: 'b' }] }), { 0: 'a', 3: 'b' }); assert.deepEqual(gdzieModelu(null), {});
});
test('BB7. animacja: każda klatka jest osobnym kaflem, a wraca jeden wysoki obraz; tempo idzie w tikach gry po 50 ms', async () => {
  const t = await plik([{ name: 'ogien.png', uuid: 'u2', path: '/o.png', uv_width: 16, uv_height: 16, frame_time: 3, source: await url(B, 16, 64) }]), m = await czytajBb(t), st = st0(m); assert.deepEqual(klatkiZ(st, 't0'), ['t0', 't0-k2', 't0-k3', 't0-k4']); assert.equal(tempoZ(st, 't0'), 150); for (const [n, id] of klatkiZ(st, 't0').entries()) assert.deepEqual([...piksele(st, st.kafle.find((k) => k.id === id))], [...B.slice(n * 1024, n * 1024 + 1024)], id);
  assert.equal((await zapiszBb(m.json, st, gdzie(m))).zmienione, 0); maluj(st, 't0-k3', [[2, 5, znakBarwy(st, 't0-k3', '#00ff00')]]); const j = JSON.parse((await zapiszBb(m.json, st, gdzie(m))).tekst), o = await zPng(zUrl(j.textures[0].source)); assert.deepEqual([o.w, o.h], [16, 64]); const inne = []; for (let i = 0; i < o.d.length; i += 4) if (o.d[i] !== B[i] || o.d[i + 1] !== B[i + 1] || o.d[i + 2] !== B[i + 2]) inne.push(i / 4); assert.deepEqual(inne, [37 * 16 + 2], 'jeden piksel, w trzeciej klatce'); assert.equal(j.textures[0].frame_time, 3);
  st.kafle.push({ ...structuredClone(st.kafle.find((k) => k.id === 't0-k4')), id: 't0-k5' }); st.kafle[0].tempo = 100; const j2 = JSON.parse((await zapiszBb(m.json, st, gdzie(m))).tekst), o2 = await zPng(zUrl(j2.textures[0].source)); assert.deepEqual([o2.w, o2.h, j2.textures[0].height, j2.textures[0].frame_time], [16, 80, 80, 2]); const m2 = await czytajBb(JSON.stringify(j2)); assert.equal(m2.tekstury[0].klatki.length, 4, 'dołożona klatka wraca z pliku'); assert.deepEqual(gdzieModelu({ tekstury: [{ i: 0, kafel: 't0' }] }, st, 250), { 0: 't0-k3' });
});
