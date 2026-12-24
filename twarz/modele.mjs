// Jego modele w każdej grze, która mieszka w domu (24 XII 2026, Opus Code). Narzędzie pisze: import { model, czesci } from 'jaskinia/modele'.
//   const o = await model(plik)                      File, Blob z jk.plik(id) albo ArrayBuffer; wraca THREE.Group w metrach (16 pikseli Blockbencha to 1 m)
//   const o = await model(plik, { czesc: 'wheels/big_wheel' })   sama ta grupa z jego pliku
//   const o = await model(plik, { kosci: true })     z kośćmi z pliku: o.getObjectByName('Socket_WheelCenter').position…, żeby amortyzator się ściskał, a wahacz chodził
//   await wDomu()                                   które jego modele leżą w domu: [{ id, nazwa, rozmiar }]; plik bierzesz słowem jk.plik(id)
//   await czesci(plik)                               z czego da się wybierać: [{ czesc, nazwa, rozmiar: [x, y, z], bryl }]
// Bierze .bbmodel prosto z zapisu Blockbencha, .glb, .gltf (jeden plik) i .obj. Bryły o tym samym materiale wracają złączone, więc koło ze stu kostek to
// jedno, dwa rysowania. o.userData: { rodzaj, braki (obrazki, których w pliku nie było), animacje, gniazda: { nazwa: [x, y, z] } } (kości i puste grupy z pliku).
// Czytnik Blockbencha to dokładnie ten z okna „Materiały” (twarz/jaskinia/56b-blockbench.js); wkleja go tu tools/twarz-zbuduj.mjs.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as zKoscmi } from 'three/addons/utils/SkeletonUtils.js';
const swiat = () => ({ THREE });
/*BLOCKBENCH*/
export const ROZSZERZENIA = /\.(bbmodel|glb|gltf|obj)$/i;
const bajty = async (p) => (p instanceof ArrayBuffer ? p : ArrayBuffer.isView(p) ? p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) : p && typeof p.arrayBuffer === 'function' ? p.arrayBuffer() : Promise.reject(new Error('model: podaj plik albo jego bajty')));
const ZNANE = new WeakMap(); // plik → jego odczyt: ta sama półka, wybierana dziesięć razy, czyta się raz
async function odczyt(p) {
  const b = await bajty(p), u8 = new Uint8Array(b), braki = new Set(), mgr = new THREE.LoadingManager(); let wDrodze = 0, spokoj = null; const cisza = new Promise((ok) => { spokoj = ok; });
  const s = mgr.itemStart.bind(mgr), k = mgr.itemEnd.bind(mgr); mgr.itemStart = (u) => { wDrodze++; s(u); }; mgr.itemEnd = (u) => { k(u); if (--wDrodze <= 0) spokoj(); };
  mgr.setURLModifier((u) => { if (/^(data|blob):/.test(u)) return u; braki.add(decodeURIComponent(u).split(/[\\/]/).pop()); return 'data:,'; });
  let o, animacje = [], rodzaj, wezly = null; const glb = u8.length > 12 && u8[0] === 0x67 && u8[1] === 0x6c && u8[2] === 0x54 && u8[3] === 0x46, tekst = glb ? '' : new TextDecoder().decode(u8), json = /^\s*\{/.test(tekst) ? JSON.parse(tekst) : null;
  if (glb || (json && json.asset && json.asset.version)) { rodzaj = glb ? 'glb' : 'gltf'; const g = await new Promise((ok, zle) => new GLTFLoader(mgr).parse(glb ? b : tekst, '', ok, zle)); o = g.scene; animacje = g.animations || []; wezly = new Set((g.parser.json.nodes || []).map((n) => THREE.PropertyBinding.sanitizeNodeName(n.name || ''))); } // jedna bryła o pięciu materiałach to nie pięć części
  else if (json && Array.isArray(json.elements)) { rodzaj = 'bbmodel'; o = bbModel(json, mgr, braki); }
  else if (!json && /^\s*(v|o|g|mtllib|usemtl)\s/m.test(tekst)) { rodzaj = 'obj'; o = new OBJLoader(mgr).parse(tekst); o.traverse((x) => { if (x.isMesh) x.material = Array.isArray(x.material) ? x.material.map(() => bbLook(null)) : bbLook(null); }); }
  else throw new Error('model: to nie jest .bbmodel, .glb, .gltf ani .obj');
  if (wDrodze > 0) await Promise.race([cisza, new Promise((ok) => setTimeout(ok, 6000))]);
  o.updateMatrixWorld(true); const gniazda = {}; o.traverse((x) => { if (x.name && !(x.name in gniazda) && (x.isBone || (!x.isMesh && !x.children.length))) gniazda[x.name] = x.getWorldPosition(new THREE.Vector3()).toArray(); });
  return { o, animacje, gniazda, wezly, rodzaj, braki: [...braki].filter((x) => x && x !== ',') };
}
const wczytaj = (p) => { if (!p || typeof p !== 'object') return odczyt(p); let r = ZNANE.get(p); if (!r) { r = odczyt(p); ZNANE.set(p, r); r.catch(() => ZNANE.delete(p)); } return r; };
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
/* bryły o tym samym materiale w jedną siatkę, w miejscu, w którym stoją */
function zlacz(o) {
  const wg = new Map(); o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!m.isMesh || !m.visible) return; let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); if (m.isSkinnedMesh) { const a = g.attributes.position, v = new THREE.Vector3(), w = Object.assign(new THREE.SkinnedMesh(g, m.material), { bindMatrix: m.bindMatrix, bindMatrixInverse: m.bindMatrixInverse, skeleton: m.skeleton }); for (let i = 0; i < a.count; i++) { w.applyBoneTransform(i, v.fromBufferAttribute(a, i)); a.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('normal'); } // koło ze szkieletem, którym nikt nie rusza, to zwykła bryła
    g = g.applyMatrix4(m.matrixWorld); const ms = [].concat(m.material), n = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    for (const z of ms.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }]) {
      const mat = ms[z.materialIndex] || ms[0], x = new THREE.BufferGeometry(), do_ = Math.min(n, z.start + z.count); if (do_ <= z.start) continue;
      for (const [k, r] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = g.attributes[k], t = new Float32Array((do_ - z.start) * r); for (let i = z.start, j = 0; i < do_; i++) { t[j++] = a.getX(i); t[j++] = a.getY(i); if (r > 2) t[j++] = a.getZ(i); } x.setAttribute(k, new THREE.BufferAttribute(t, r)); }
      (wg.get(mat) || wg.set(mat, []).get(mat)).push(x);
    }
  });
  const w = new THREE.Group(); for (const [mat, l] of wg) w.add(new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mat)); return w;
}
export async function model(plik, { czesc = null, ostre = true, kosci = false } = {}) {
  const { o, animacje, rodzaj, braki, gniazda, wezly } = await wczytaj(plik), z = czesc ? (polka(o, wezly).find(([c]) => c === czesc) || [])[1] : o; if (!z) throw new Error('model: w tym pliku nie ma części „' + czesc + '”');
  const w = kosci || (!czesc && animacje.length > 0) ? zKoscmi(z) : zlacz(z); w.name = czesc || o.name || 'model';
  w.traverse((x) => { if (!x.isMesh) return; x.castShadow = x.receiveShadow = true; for (const m of [].concat(x.material)) for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap']) { const t = m[k]; if (!t || !t.isTexture || !ostre || t.magFilter === THREE.NearestFilter) continue; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; if (t.image) t.needsUpdate = true; } });
  if (pudlo(w).isEmpty()) throw new Error('model: ten plik jest pusty'); w.userData = { rodzaj, braki, animacje: czesc ? [] : animacje, gniazda }; return w;
}
