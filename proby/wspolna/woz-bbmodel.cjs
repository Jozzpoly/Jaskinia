// Wóz z Blockbencha zrobiony kodem, do prób „Tekstur” (proby/reka/tekstury-blockbench.cjs): skrzynia z różnymi ścianami, cztery koła z jednej tekstury, latarnia z czterech klatek, krata z dziurami i siatka (daszek). Żadnego jego pliku.
const path = require('path');
module.exports = async (repo) => {
  const { doPng, naUrl } = await import('file://' + path.join(repo, 'twarz/blockbench.mjs'));
  const obraz = async (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(f(x, y), (y * w + x) * 4); return naUrl(await doPng(d, w, h)); };
  const szum = (x, y) => ((x * 7 + y * 13 + (x * y) % 5) % 5) * 6;
  const deska = (x, y) => { const s = szum(x, y); return y % 8 === 7 || (x === 0 || x === 31) ? [74, 46, 26, 255] : [150 + s, 98 + s, 54 + s, 255]; };
  const skrzynia = await obraz(64, 64, (x, y) => (y < 32 ? (x < 32 ? deska(x, y) : [96 + szum(x, y), 122 + szum(x, y), 74, 255]) : y < 40 ? [60 + szum(x, y), 62, 70, 255] : [0, 0, 0, 0]));
  const kolo = await obraz(16, 16, (x, y) => { const r = Math.hypot(x - 7.5, y - 7.5); return r > 8 ? [30, 30, 34, 255] : r > 5 ? [44 + szum(x, y), 44 + szum(x, y), 50, 255] : r > 3.6 ? [170, 172, 180, 255] : [110, 60, 30, 255]; });
  const lampa = await obraz(16, 64, (x, y) => { const k = y >> 4, yy = y & 15, r = Math.hypot(x - 7.5, yy - 7.5); return r < 3 + k ? [255, 210 - k * 20, 90, 255] : [60, 50, 44, 255]; });
  const krata = await obraz(16, 16, (x, y) => (x % 5 === 0 || y % 5 === 0 ? [90, 94, 104, 255] : [0, 0, 0, 0]));
  let n = 0; const id = () => 'u' + ++n, S = (uv, texture) => ({ uv, texture }), kostka = (name, from, to, faces, o = {}) => ({ name, from, to, faces, origin: [0, 0, 0], uuid: id(), type: 'cube', ...o }), szesc = (uv, t) => Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((s) => [s, S(uv, t)]));
  const elements = [
    kostka('skrzynia', [-12, 8, -8], [12, 20, 8], { north: S([0, 0, 24, 12], 0), south: S([0, 0, 24, 12], 0), east: S([32, 0, 48, 12], 0), west: S([48, 0, 64, 12], 0), up: S([0, 14, 24, 30], 0), down: S([32, 14, 56, 30], 0) }),
    kostka('dyszel', [12, 9, -1], [26, 11, 1], szesc([0, 32, 14, 34], 0)),
    ...[[-9, -10], [7, -10], [-9, 8], [7, 8]].map(([x, z], i) => kostka('koło ' + (i + 1), [x - 5, 1, z], [x + 5, 11, z + 2], { ...szesc([0, 0, 16, 1], 1), north: S([0, 0, 16, 16], 1), south: S([0, 0, 16, 16], 1) })),
    kostka('latarnia', [10, 20, -8], [14, 25, -4], szesc([0, 0, 16, 16], 2)), kostka('krata', [-12, 20, 7], [2, 32, 7], { north: S([0, 0, 16, 16], 3), south: S([0, 0, 16, 16], 3) }),
    { name: 'daszek', type: 'mesh', uuid: id(), origin: [4, 20, 0], vertices: { a: [-4, 0, -5], b: [4, 0, -5], c: [4, 0, 5], d: [-4, 0, 5], e: [0, 7, 0] }, faces: Object.fromEntries([['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'a']].map(([p, q], i) => ['f' + i, { uv: { [p]: [32, 32], [q]: [40, 32], e: [36, 39] }, vertices: [p, q, 'e'], texture: 0 }])) }];
  const tx = (name, source, w, h, uw, uh) => ({ name, id: String(n), uuid: 'tx-' + name, source, width: w, height: h, uv_width: uw, uv_height: uh, render_mode: 'default', internal: true, saved: true, path: 'C:\\modele\\' + name, relative_path: '../' + name, frame_time: 2 });
  return { meta: { format_version: '5.0', model_format: 'free', box_uv: false }, name: 'Wóz', resolution: { width: 64, height: 64 }, elements, outliner: elements.map((e) => e.uuid), textures: [tx('wóz.png', skrzynia, 64, 64, 64, 64), tx('koło.png', kolo, 16, 16, 16, 16), tx('latarnia.png', lampa, 16, 64, 16, 16), tx('krata.png', krata, 16, 16, 16, 16)] };
};
