// Jego modele w każdej grze, która mieszka w domu (24 XII 2026, Opus Code). Narzędzie pisze: import { model, czesci } from 'jaskinia/modele'.
//   const o = await model(plik)                      File, Blob z jk.plik(id) albo ArrayBuffer; wraca THREE.Group w metrach (16 pikseli Blockbencha to 1 m)
//   const o = await model(plik, { czesc: 'wheels/big_wheel' })   sama ta grupa z jego pliku
//                                                   (kolor i materiał każda kopia ma swój, geometria jest wspólna: rozciągaj o.scale, nie o.geometry)
//   const o = await model(plik, { kosci: true })     z kośćmi z pliku: o.getObjectByName('Socket_WheelCenter').position…, żeby amortyzator się ściskał, a wahacz chodził
//   await wDomu()                                   które jego modele leżą w domu: [{ id, nazwa, rozmiar }]; plik bierzesz słowem jk.plik(id)
//   await czesci(plik)                               z czego da się wybierać: [{ czesc, nazwa, rozmiar: [x, y, z], bryl }]
// Bierze .bbmodel prosto z zapisu Blockbencha, .glb, .gltf (jeden plik), .obj (sam kształt, w kolorze gliny: obrazki leżą obok niego, a tu jest jeden plik) i .vox z MagicaVoxel (staje się glTF z paletą). Bryły o tym samym materiale wracają złączone, więc koło ze stu kostek to
// jedno, dwa rysowania. o.userData: { rodzaj, braki (obrazki, których w pliku nie było), animacje, gniazda: { nazwa: [x, y, z] } } (kości i puste grupy z pliku).
// Czytnik Blockbencha to dokładnie ten z okna „Materiały” (twarz/jaskinia/56b-blockbench.js); wkleja go tu tools/twarz-zbuduj.mjs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as zKoscmi } from 'three/addons/utils/SkeletonUtils.js';
import { toVox, zVox } from './vox.mjs';
const swiat = () => ({ THREE });
/* ---------- Blockbench's own file (.bbmodel), read directly ----------
   What Jozz saves in Blockbench (format 4 and 5, Java block/free models: cubes, and meshes) becomes three.js without an
   export step: cubes with per-face UVs and face rotation, element and group pivots and rotations (Blockbench's ZYX order),
   inflate, the embedded pictures (pixel-sharp), and only what was visible when he saved it (all of it if nothing was).
   Pixels become metres the way Blockbench's own glTF export does it: 16 pixels are 1 metre. */
const BB_ORDER = 'ZYX';
/* The look of a Blockbench model, as Blockbench's own glTF export defines it (alphaMode MASK with cutoff 0.05, both sides,
   matte, clamped at the edges; pixel-sharp unless the owner chose smooth). A .bbmodel, a Blockbench .obj export and a Blockbench glTF look the same in
   Jaskinia (the owner, 18 Oct: his .obj exports came out shiny, blurred and without their transparent pixels). */
function bbLook(map, color) {
  const { THREE } = swiat();
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping; } // its pixels: swPixels()
  return new THREE.MeshStandardMaterial({ map: map || null, color: map ? 0xffffff : (color ?? 0xb9b2a6), roughness: 1, metalness: 0, alphaTest: map ? 0.05 : 0, side: THREE.DoubleSide });
}
function bbModel(j, mgr, missing) {
  const { THREE } = swiat();
  const CLAY = 0xb9b2a6; // the colour of a face without a picture, as in Materiały
  const S = 1 / 16, rad = THREE.MathUtils.degToRad;
  const res = j.resolution || { width: 16, height: 16 };
  // pictures: one material per texture (pixel-sharp, cut-out alpha, both sides for flat planes)
  const tl = new THREE.TextureLoader(mgr);
  const texs = (j.textures || []).map((tx, i) => {
    const uvw = tx.uv_width || res.width || tx.width || 16, uvh = tx.uv_height || res.height || tx.height || 16;
    let map = null;
    if (tx.source && /^data:image\//.test(tx.source)) map = tl.load(tx.source);
    else if (tx.name) missing.add(tx.name);
    const mat = bbLook(map, CLAY);
    mat.name = tx.name || 'texture ' + i; mat.userData.tekstura = i; // which picture of the file it wears: 'jaskinia/blockbench' puts a painted one there (ubierz)
    return { uuid: tx.uuid, uvw, uvh, mat };
  });
  const noTex = bbLook(null, CLAY);
  const texOf = v => { if (v === null || v === undefined || v === false) return null; if (typeof v === 'number') return texs[v] || null; return texs.find(x => x.uuid === v) || null; };
  // which elements and groups count: visible and exported (when nothing is visible, everything)
  const els = (j.elements || []).filter(e => e.export !== false);
  const anyVisible = els.some(e => e.visibility !== false);
  const shown = e => !anyVisible || e.visibility !== false;
  const byId = new Map(els.map(e => [e.uuid, e]));
  const groups = new Map((j.groups || []).map(g => [g.uuid, g]));
  const v3 = a => new THREE.Vector3((a?.[0] || 0) * S, (a?.[1] || 0) * S, (a?.[2] || 0) * S);
  // one cube: six faces, each a quad with its own UVs, texture and rotation
  const FACE = { // corners top-left, top-right, bottom-right, bottom-left, as Minecraft lays a face's picture
    north: (a, b) => [[b.x, b.y, a.z], [a.x, b.y, a.z], [a.x, a.y, a.z], [b.x, a.y, a.z]],
    south: (a, b) => [[a.x, b.y, b.z], [b.x, b.y, b.z], [b.x, a.y, b.z], [a.x, a.y, b.z]],
    east: (a, b) => [[b.x, b.y, b.z], [b.x, b.y, a.z], [b.x, a.y, a.z], [b.x, a.y, b.z]],
    west: (a, b) => [[a.x, b.y, a.z], [a.x, b.y, b.z], [a.x, a.y, b.z], [a.x, a.y, a.z]],
    up: (a, b) => [[a.x, b.y, a.z], [b.x, b.y, a.z], [b.x, b.y, b.z], [a.x, b.y, b.z]],
    down: (a, b) => [[a.x, a.y, b.z], [b.x, a.y, b.z], [b.x, a.y, a.z], [a.x, a.y, a.z]],
  };
  const NORM = { north: [0, 0, -1], south: [0, 0, 1], east: [1, 0, 0], west: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0] };
  function cube(e, pivot) {
    const inf = (e.inflate || 0);
    const a = new THREE.Vector3(Math.min(e.from[0], e.to[0]) - inf, Math.min(e.from[1], e.to[1]) - inf, Math.min(e.from[2], e.to[2]) - inf).multiplyScalar(S);
    const b = new THREE.Vector3(Math.max(e.from[0], e.to[0]) + inf, Math.max(e.from[1], e.to[1]) + inf, Math.max(e.from[2], e.to[2]) + inf).multiplyScalar(S);
    const o = v3(e.origin);
    const pos = [], uv = [], nor = [], idx = [], grp = [];
    const mats = [];
    for (const side of Object.keys(FACE)) {
      const f = e.faces?.[side];
      if (!f) continue;
      const tx = texOf(f.texture);
      if (f.texture === null || f.texture === false) continue; // Blockbench: no texture means no face
      let mi = mats.indexOf(tx ? tx.mat : noTex);
      if (mi < 0) { mats.push(tx ? tx.mat : noTex); mi = mats.length - 1; }
      const c = FACE[side](a, b), n = NORM[side];
      const w = tx ? tx.uvw : res.width, hgt = tx ? tx.uvh : res.height;
      const [u1, v1, u2, v2] = f.uv || [0, 0, w, hgt];
      const quv = [[u1, v1], [u2, v1], [u2, v2], [u1, v2]];
      const k = (((f.rotation || 0) / 90) % 4 + 4) % 4;
      const base = pos.length / 3;
      for (let i = 0; i < 4; i++) {
        const q = quv[(i - k + 4) % 4];
        pos.push(c[i][0] - o.x, c[i][1] - o.y, c[i][2] - o.z);
        uv.push(q[0] / w, 1 - q[1] / hgt);
        nor.push(...n);
      }
      const start = idx.length;
      idx.push(base, base + 3, base + 1, base + 1, base + 3, base + 2);
      grp.push([start, 6, mi]);
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    for (const [st, cnt, mi] of grp) g.addGroup(st, cnt, mi);
    const mesh = new THREE.Mesh(g, mats.length === 1 ? mats[0] : mats);
    mesh.name = e.name || 'cube';
    const holder = new THREE.Group();
    holder.position.copy(o).sub(pivot);
    const r = e.rotation || [0, 0, 0];
    holder.rotation.set(rad(r[0] || 0), rad(r[1] || 0), rad(r[2] || 0), BB_ORDER);
    holder.add(mesh);
    return holder;
  }
  // a Blockbench mesh element: vertices and polygons (triangles or quads) with their own UVs
  function polyMesh(e, pivot) {
    const o = v3(e.origin), keys = Object.keys(e.vertices || {});
    const P = new Map(keys.map(k => [k, e.vertices[k]]));
    const pos = [], uv = [], idx = [], grp = [], mats = [];
    for (const f of Object.values(e.faces || {})) {
      const vs = f.vertices || [];
      if (vs.length < 3) continue;
      const tx = texOf(f.texture);
      let mi = mats.indexOf(tx ? tx.mat : noTex);
      if (mi < 0) { mats.push(tx ? tx.mat : noTex); mi = mats.length - 1; }
      const w = tx ? tx.uvw : res.width, hgt = tx ? tx.uvh : res.height, base = pos.length / 3, start = idx.length;
      const ord = vs.length === 4 ? [vs[0], vs[1], vs[3], vs[2]] : vs; // Blockbench stores quads in a cross order
      for (const k of ord) { const p = P.get(k) || [0, 0, 0], q = f.uv?.[k] || [0, 0]; pos.push(p[0] * S, p[1] * S, p[2] * S); uv.push(q[0] / w, 1 - q[1] / hgt); }
      for (let i = 1; i + 1 < ord.length; i++) idx.push(base, base + i, base + i + 1);
      grp.push([start, idx.length - start, mi]);
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    for (const [st, cnt, mi] of grp) g.addGroup(st, cnt, mi);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mats.length === 1 ? mats[0] : mats);
    mesh.name = e.name || 'mesh';
    const holder = new THREE.Group();
    holder.position.copy(o).sub(pivot);
    const r = e.rotation || [0, 0, 0];
    holder.rotation.set(rad(r[0] || 0), rad(r[1] || 0), rad(r[2] || 0), BB_ORDER);
    // a mesh element's vertices are relative to its origin, which the holder already stands on
    holder.add(mesh);
    return holder;
  }
  const element = (e, pivot) => (e.type === 'mesh' ? polyMesh(e, pivot) : e.from && e.to ? cube(e, pivot) : null);
  const used = new Set();
  // the outliner: groups (bones) with their own pivots and rotations; format 5 keeps group data in j.groups
  function node(n, parent, pivot) {
    if (typeof n === 'string') {
      const e = byId.get(n);
      if (!e) return;
      used.add(n);
      if (!shown(e)) return;
      const x = element(e, pivot);
      if (x) parent.add(x);
      return;
    }
    const g = { ...(groups.get(n.uuid) || {}), ...n };
    if (g.export === false || (anyVisible && g.visibility === false)) { markUsed(n); return; }
    const o = v3(g.origin);
    const obj = new THREE.Group();
    obj.name = g.name || 'group';
    obj.position.copy(o).sub(pivot);
    const r = g.rotation || [0, 0, 0];
    obj.rotation.set(rad(r[0] || 0), rad(r[1] || 0), rad(r[2] || 0), BB_ORDER);
    parent.add(obj);
    for (const c of n.children || []) node(c, obj, o);
  }
  function markUsed(n) { if (typeof n === 'string') used.add(n); else for (const c of n.children || []) markUsed(c); }
  const root = new THREE.Group();
  root.name = j.name || 'bbmodel';
  const zero = new THREE.Vector3();
  for (const n of j.outliner || []) node(n, root, zero);
  for (const e of els) if (!used.has(e.uuid) && shown(e)) { const x = element(e, zero); if (x) root.add(x); } // elements outside the outliner
  return root;
}
export const ROZSZERZENIA = /\.(bbmodel|glb|gltf|obj|vox)$/i;
const bajty = async (p) => (p instanceof ArrayBuffer ? p : ArrayBuffer.isView(p) ? p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) : p && typeof p.arrayBuffer === 'function' ? p.arrayBuffer() : Promise.reject(new Error('model: podaj plik albo jego bajty')));
const ZNANE = [new WeakMap(), new WeakMap()]; // plik → jego odczyt, osobno gładki i ostry: ta sama półka, wybierana dziesięć razy, czyta się raz
async function odczyt(p, ostre) { try { return await czytaj(p, ostre); } catch (x) { const s = String((x && x.message) || x); throw /^model: /.test(s) ? x : new Error('model: ten plik jest uszkodzony albo niepełny (' + s.slice(0, 120) + ')'); } }
async function czytaj(p, ostre) {
  const b = await bajty(p), u8 = new Uint8Array(b), braki = new Set(), mgr = new THREE.LoadingManager(); let wDrodze = 0, spokoj = null; const cisza = new Promise((ok) => { spokoj = ok; });
  const s = mgr.itemStart.bind(mgr), k = mgr.itemEnd.bind(mgr); mgr.itemStart = (u) => { wDrodze++; s(u); }; mgr.itemEnd = (u) => { k(u); if (--wDrodze <= 0) spokoj(); };
  mgr.setURLModifier((u) => { if (/^(data|blob):/.test(u)) return u; braki.add(decodeURIComponent(u).split(/[\\/]/).pop()); return 'data:,'; });
  let o, animacje = [], rodzaj, wezly = null; const glb = u8.length > 12 && u8[0] === 0x67 && u8[1] === 0x6c && u8[2] === 0x54 && u8[3] === 0x46, tekst = glb ? '' : new TextDecoder().decode(u8), json = /^\s*\{/.test(tekst) ? JSON.parse(tekst) : null;
  if (glb || (json && json.asset && json.asset.version)) { rodzaj = glb ? 'glb' : 'gltf'; const g = await new Promise((ok, zle) => new GLTFLoader(mgr).parse(glb ? b : tekst, '', ok, zle)); o = g.scene; animacje = g.animations || []; wezly = new Set((g.parser.json.nodes || []).map((n) => THREE.PropertyBinding.sanitizeNodeName(n.name || '')));
    // który obraz z pliku nosi który materiał: 'jaskinia/blockbench' kładzie tam malowany (ubierz), tak jak przy .bbmodel. glTF liczy obraz od góry (vDol)
    const js = g.parser.json, ktory = (t) => { const n = t && g.parser.associations.get(t)?.textures, q = n === undefined ? null : (js.textures || [])[n]; return q ? q.extensions?.EXT_texture_webp?.source ?? q.source : undefined; };
    o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { const i = m && ktory(m.map); if (i !== undefined) Object.assign(m.userData, { tekstura: i, vDol: true }); } }); } // jedna bryła o pięciu materiałach to nie pięć części
  else if (json && Array.isArray(json.elements)) { rodzaj = 'bbmodel'; o = bbModel(json, mgr, braki); }
  else if (toVox(u8, p && p.name)) { rodzaj = 'vox'; const g = zVox(u8, (p && p.name) || 'model'), js = g.json, loaded = await new Promise((ok, zle) => new GLTFLoader(mgr).parse(JSON.stringify(js), '', ok, zle)); o = loaded.scene; animacje = loaded.animations || []; wezly = new Set((js.nodes || []).map((n) => THREE.PropertyBinding.sanitizeNodeName(n.name || '')));
    const ktory = (t) => { const n = t && loaded.parser.associations.get(t)?.textures, q = n === undefined ? null : (js.textures || [])[n]; return q ? q.extensions?.EXT_texture_webp?.source ?? q.source : undefined; };
    o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) { const i = m && ktory(m.map); if (i !== undefined) Object.assign(m.userData, { tekstura: i, vDol: true }); } }); }
  else if (!json && /^\s*(v|o|g|mtllib|usemtl)\s/m.test(tekst)) { rodzaj = 'obj'; for (const [, n] of tekst.matchAll(/^mtllib\s+(.+?)\s*$/gm)) braki.add(n.split(/[\\/]/).pop()); o = new OBJLoader(mgr).parse(tekst); o.traverse((x) => { if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(() => bbLook(null)) : bbLook(null); }); }
  else throw new Error('model: to nie jest .bbmodel, .glb, .gltf, .obj ani .vox');
  if (wDrodze > 0) await Promise.race([cisza, new Promise((ok) => setTimeout(ok, 6000))]);
  if (ostre) o.traverse((x) => { if (x.isMesh) for (const m of [].concat(x.material)) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) { const t = m && m[k]; if (!t || !t.isTexture) continue; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; if (t.image) t.needsUpdate = true; } });
  o.updateMatrixWorld(true); const gniazda = {}; o.traverse((x) => { if (x.name && !(x.name in gniazda) && (x.isBone || (!x.isMesh && !x.children.length))) gniazda[x.name] = x.getWorldPosition(new THREE.Vector3()).toArray(); });
  return { o, animacje, gniazda, wezly, rodzaj, braki: [...braki].filter((x) => x && x !== ',') };
}
const wczytaj = (p, ostre = true) => { if (!p || typeof p !== 'object') return odczyt(p, ostre); const Z = ZNANE[ostre ? 1 : 0]; let r = Z.get(p); if (!r) { r = odczyt(p, ostre); Z.set(p, r); r.catch(() => Z.delete(p)); } return r; };
const bryl = (o) => { let n = 0; o.traverse((x) => { if (x.isMesh) n++; }); return n; }, pudlo = (o) => new THREE.Box3().setFromObject(o);
/* Z czego składa się plik. Grupa z dwójką dzieci (opona i felga) to część; grupa z trzema i więcej grupami w środku to raczej półka, więc wchodzą jej dzieci, a potem ona cała */
function polka(o, wezly = null) {
  let g = o; while (g.children.length === 1 && !g.children[0].isMesh && g.children[0].children.some((x) => !x.isMesh)) g = g.children[0]; // plik, który ma jedną grupę na wszystko
  const l = [], ile = new Map(), grupy = (x) => x.children.filter((c) => c.name && bryl(c) && (!wezly || wezly.has(c.name))) /* kostki z .bbmodel stoją w bezimiennych uchwytach, więc to są jego grupy, a w glTF także nazwane bryły */, imie = (x, s) => { const n = s + x.name.replace(/\//g, '-'), r = (ile.get(n) || 0) + 1; ile.set(n, r); return r > 1 ? n + ' (' + r + ')' : n; };
  const dodaj = (x, s, gl) => { const c = imie(x, s), d = gl < 2 ? grupy(x) : []; if (d.length >= 3) for (const y of d) dodaj(y, c + '/', gl + 1); l.push([c, x]); }; for (const x of grupy(g)) dodaj(x, '', 0);
  return l;
}
export async function czesci(plik) { const { o, wezly } = await wczytaj(plik); return polka(o, wezly).map(([czesc, x]) => ({ czesc, nazwa: x.name, rozmiar: pudlo(x).getSize(new THREE.Vector3()).toArray(), bryl: bryl(x) })); }
export async function wDomu() { const d = await globalThis.jk.pytaj('read', { what: 'spis', rodzaj: 'plik/1' }); return (d.rzeczy || []).filter((r) => ROZSZERZENIA.test(r.cechy?.nazwa || '')).map((r) => ({ id: r.id, nazwa: r.cechy.nazwa.replace(/\.[^.]+$/, '').replace(/_/g, ' '), rozmiar: r.cechy.rozmiar })); }
/* bryły o tym samym materiale w jedną siatkę, w miejscu, w którym stoją; kolory wierzchołków idą z nimi, a część odbita lustrem (skala -1) dalej patrzy na zewnątrz */
function zlacz(o) {
  const wg = new Map(); o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!m.isMesh || !m.visible) return; let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); if (m.isSkinnedMesh) { const a = g.attributes.position, v = new THREE.Vector3(), w = Object.assign(new THREE.SkinnedMesh(g, m.material), { bindMatrix: m.bindMatrix, bindMatrixInverse: m.bindMatrixInverse, skeleton: m.skeleton }); for (let i = 0; i < a.count; i++) { w.applyBoneTransform(i, v.fromBufferAttribute(a, i)); a.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('normal'); } // koło ze szkieletem, którym nikt nie rusza, to zwykła bryła
    g = g.applyMatrix4(m.matrixWorld); const ms = [].concat(m.material), n = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (const z of ms.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
      const mat = ms[z.materialIndex] || ms[0], x = new THREE.BufferGeometry(), do_ = Math.min(n, z.start + z.count); if (do_ <= z.start) continue;
      const kol = mat.vertexColors ? (g.attributes.color && g.attributes.color.itemSize === 4 ? 4 : 3) : 0, uv1 = g.attributes.uv1 ? 2 : 0, lustro = m.matrixWorld.determinant() < 0, nr = lustro ? (i) => i - (i - z.start) % 3 + [0, 2, 1][(i - z.start) % 3] : (i) => i, znak = mat.uuid + '|' + kol + uv1;
      for (const [k, r] of [['position', 3], ['normal', 3], ['uv', 2], ['color', kol], ['uv1', uv1]]) { if (!r) continue; const a = g.attributes[k], t = new Float32Array((do_ - z.start) * r).fill(a ? 0 : 1); if (a) for (let i = z.start, j = 0; i < do_; i++) for (let q = 0; q < r; q++) t[j++] = a.getComponent(nr(i), q); x.setAttribute(k, new THREE.BufferAttribute(t, r)); }
      (wg.get(znak) || wg.set(znak, { mat, l: [] }).get(znak)).l.push(x);
    }
  });
  const w = new THREE.Group(); for (const { mat, l } of wg.values()) w.add(new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mat)); return w;
}
/* część razem z jej kośćmi: w kopii całego pliku zostaje tylko ona. Kości, które leżą poza nią, i skala rodziców są potrzebne, żeby stała tam, gdzie stoi */
function zKoscmiCzesc(o, z) {
  const k = zKoscmi(o); if (z === o) return k; const droga = []; for (let x = z; x !== o; x = x.parent) droga.unshift(x.parent.children.indexOf(x)); let c = k; for (const i of droga) c = c.children[i];
  const zostaja = new Set(), precz = []; c.traverse((x) => zostaja.add(x)); k.traverse((x) => { if ((x.isMesh || x.isLine || x.isPoints) && !zostaja.has(x)) precz.push(x); });
  for (const x of precz) { const d = new THREE.Object3D(); d.name = x.name; d.position.copy(x.position); d.quaternion.copy(x.quaternion); d.scale.copy(x.scale); while (x.children.length) d.add(x.children[0]); x.parent.add(d); x.removeFromParent(); } return k;
}
export async function model(plik, { czesc = null, ostre = true, kosci = false } = {}) {
  const { o, animacje, rodzaj, braki, gniazda, wezly } = await wczytaj(plik, ostre), z = czesc ? (polka(o, wezly).find(([c]) => c === czesc) || [])[1] : o; if (!z) throw new Error('model: w tym pliku nie ma części „' + czesc + '”');
  const w = kosci || (!czesc && animacje.length > 0) ? zKoscmiCzesc(o, z) : zlacz(z); w.name = czesc || o.name || 'model';
  const moj = new Map(), swoj = (m) => moj.get(m) || moj.set(m, m.clone()).get(m); w.traverse((x) => { if (!x.isMesh) return; x.castShadow = x.receiveShadow = true; x.material = Array.isArray(x.material) ? x.material.map(swoj) : swoj(x.material); }); // przemalowane jedno auto nie przemalowuje następnego
  if (pudlo(w).isEmpty()) throw new Error('model: ten plik jest pusty'); w.userData = { rodzaj, braki, animacje: czesc ? [] : animacje, gniazda }; return w;
}
