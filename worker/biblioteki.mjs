// Biblioteki dla okien narzędzi (24 XII 2026, Opus Code). Jozz, 23 XII: Jaskinia ma być „kompletna i przygotowana zeby własnie zrobić na niej
// w pełni jv web nowe”. Gra z fizyką i obrazem 3D nie mogła dotąd mieszkać w domu: każde narzędzie to jeden plik bez sieci, three.js z Box3D
// waży półtora megabajta, a WebAssembly było w piaskownicy zamknięte. Zmiana w grze szła więc przez wydanie w cudzym repozytorium, po kilka minut.
// Teraz narzędzie pisze zwyczajnie `import * as THREE from 'three'`, a dom podaje bibliotekę z własnego adresu. Kod samej gry zostaje mały, więc
// nowa wersja to jedno żądanie i parę sekund.
// Pliki składa tools/klocki-zbuduj.mjs. Wydany plik się nie zmienia. Nowa wersja biblioteki dochodzi obok i dostaje nazwę z numerem („three@0.190.0”);
// gołe „three” przestawia dopiero ten, kto sprawdził narzędzia, które go używają.

const THREE = '0.180.0', BOX3D = '0.0.2';
export const DODATKI_THREE = [
  'controls/OrbitControls.js', 'controls/MapControls.js', 'controls/TransformControls.js', 'controls/PointerLockControls.js', 'controls/DragControls.js',
  'loaders/GLTFLoader.js', 'loaders/OBJLoader.js', 'loaders/MTLLoader.js', 'loaders/STLLoader.js', 'exporters/GLTFExporter.js',
  'utils/BufferGeometryUtils.js', 'utils/SkeletonUtils.js', 'geometries/RoundedBoxGeometry.js', 'geometries/ConvexGeometry.js', 'geometries/DecalGeometry.js',
  'postprocessing/EffectComposer.js', 'postprocessing/RenderPass.js', 'postprocessing/ShaderPass.js', 'postprocessing/OutputPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/GTAOPass.js', 'postprocessing/BokehPass.js', 'postprocessing/SMAAPass.js', 'postprocessing/OutlinePass.js',
  'environments/RoomEnvironment.js', 'objects/Sky.js', 'objects/Water.js', 'objects/Reflector.js', 'csm/CSM.js',
  'lines/Line2.js', 'lines/LineGeometry.js', 'lines/LineMaterial.js', 'lines/LineSegments2.js', 'lines/LineSegmentsGeometry.js',
  'math/SimplexNoise.js', 'math/ImprovedNoise.js', 'math/Capsule.js', 'math/Octree.js', 'math/MeshSurfaceSampler.js', 'libs/stats.module.js',
];
// orbita: ta sama biblioteka, tylko kamera od razu słucha jego ręki (wciśnięte kółko przesuwa obraz; twarz/orbita.mjs), więc stoi pod zwykłą nazwą z dokumentacji.
const RECZNE = ['controls/OrbitControls.js', 'controls/MapControls.js'];
// Czytnik jego modeli, życie mieszkańców, sama wyspa, sterowanie i tekstury są nasze i rosną razem z domem, więc nie mają numeru: zawsze bieżące, spod /jaskinia/ (twarz/modele.mjs, twarz/mieszkancy.mjs, twarz/wyspa.mjs, twarz/sterowanie.mjs, twarz/tekstury.mjs, twarz/warsztat-tekstur.mjs, twarz/barwa.mjs, twarz/zywe-warstwy.mjs, twarz/skorki.mjs, twarz/lico.mjs, twarz/blockbench.mjs, twarz/vox.mjs, twarz/pedzle.mjs).
const PLIK = { modele: '/jaskinia/modele.mjs', mieszkancy: '/jaskinia/mieszkancy.mjs', wyspa: '/jaskinia/wyspa.mjs', sterowanie: '/jaskinia/sterowanie.mjs', orbita: '/jaskinia/orbita.mjs', tekstury: '/jaskinia/tekstury.mjs', warsztatTekstur: '/jaskinia/warsztat-tekstur.mjs', blockbench: '/jaskinia/blockbench.mjs', vox: '/jaskinia/vox.mjs', pedzle: '/jaskinia/pedzle.mjs', barwa: '/jaskinia/barwa.mjs', zyweWarstwy: '/jaskinia/zywe-warstwy.mjs', skorki: '/jaskinia/skorki.mjs', lico: '/jaskinia/lico.mjs', obrazyZrodla: '/jaskinia/obrazy-zrodla.mjs', three: `/klocki/three-${THREE}.mjs`, dodatki: `/klocki/three-dodatki-${THREE}.mjs`, box3d: `/klocki/box3d-${BOX3D}.mjs`, box3dMt: `/klocki/box3d-mt-${BOX3D}.mjs` };
export const BIBLIOTEKI = {
  three: PLIK.three, [`three@${THREE}`]: PLIK.three, 'three/addons': PLIK.orbita, box3d: PLIK.box3d, [`box3d@${BOX3D}`]: PLIK.box3d, 'box3d.js': PLIK.box3d, 'box3d.js/inline': PLIK.box3d, 'box3d.js/mt': PLIK.box3dMt, 'box3d.js/mt-inline': PLIK.box3dMt,
  'jaskinia/modele': PLIK.modele, 'jaskinia/mieszkancy': PLIK.mieszkancy, 'jaskinia/wyspa': PLIK.wyspa, 'jaskinia/sterowanie': PLIK.sterowanie, 'jaskinia/tekstury': PLIK.tekstury, 'jaskinia/warsztat-tekstur': PLIK.warsztatTekstur, 'jaskinia/blockbench': PLIK.blockbench, 'jaskinia/vox': PLIK.vox, 'jaskinia/pedzle': PLIK.pedzle, 'jaskinia/barwa': PLIK.barwa, 'jaskinia/zywe-warstwy': PLIK.zyweWarstwy, 'jaskinia/skorki': PLIK.skorki, 'jaskinia/lico': PLIK.lico, 'jaskinia/obrazy-zrodla': PLIK.obrazyZrodla,
  ...Object.fromEntries(DODATKI_THREE.flatMap((s) => { const p = RECZNE.includes(s) ? PLIK.orbita : PLIK.dodatki; return [['three/addons/' + s, p], ['three/examples/jsm/' + s, p]]; })),
};
export const PLIKI_BIBLIOTEK = [...new Set(Object.values(BIBLIOTEKI))];
export const DLA_KAZDEGO = [...PLIKI_BIBLIOTEK, '/jaskinia/jk.js']; // co strona z innego adresu może od nas wczytać (public/_headers); jk.js bierze gra, która stoi u siebie

// Biblioteki, których nazwy stoją w tekście: { nazwa: adres }.
export function bibliotekiDla(tekst) {
  const uzyte = Object.keys(BIBLIOTEKI).filter((n) => tekst.includes(`'${n}'`) || tekst.includes(`"${n}"`) || tekst.includes('`' + n + '`'));
  const dolacz = (...l) => { for (const n of l) if (!uzyte.includes(n)) uzyte.push(n); }; // biblioteka sama bierze inne, a mapa jest jedna na całą stronę
  if (uzyte.includes('jaskinia/modele')) dolacz('three/addons/loaders/GLTFLoader.js', 'three/addons/loaders/OBJLoader.js', 'three/addons/utils/BufferGeometryUtils.js', 'three/addons/utils/SkeletonUtils.js');
  if (uzyte.includes('jaskinia/wyspa')) dolacz('jaskinia/mieszkancy', 'three/addons/geometries/RoundedBoxGeometry.js', 'three/addons/utils/BufferGeometryUtils.js');
  if (uzyte.some((n) => BIBLIOTEKI[n] === PLIK.dodatki || BIBLIOTEKI[n] === PLIK.orbita)) dolacz('three');
  return Object.fromEntries(uzyte.map((n) => [n, BIBLIOTEKI[n]]));
}
// Kilka rdzeni procesora dla jednego okna (25 XII 2026): strona, która bierze Box3D na wątkach albo sama mówi o wspólnej pamięci, dostaje nagłówek, który odgradza tylko ją. Dom wokół i gry spod innych
// adresów w ramkach obok niczego nie tracą. Działa w przeglądarkach na Chromium (Chrome, Edge, Opera); gdzie indziej self.crossOriginIsolated jest fałszem i gra ma zejść na jeden wątek.
export const chceRdzeni = (tekst) => typeof tekst === 'string' && (/\bSharedArrayBuffer\b/.test(tekst) || /['"`]box3d\.js\/mt(-inline)?['"`]/.test(tekst));
export const NAGLOWEK_RDZENI = { 'document-isolation-policy': 'isolate-and-credentialless' };
// Mapa importu dla strony narzędzia: tylko nazwy, które w nim stoją. Idzie przed każdy jego skrypt, bo przeglądarka czyta mapę raz, przed pierwszym modułem.
export const maMape = (html) => /<script[^>]*\btype\s*=\s*["']?importmap/i.test(html);
export function mapaBibliotek(html) {
  const imports = maMape(html) ? {} : bibliotekiDla(html);
  return Object.keys(imports).length ? `<script type="importmap" id="jaskinia-biblioteki">${JSON.stringify({ imports })}</script>` : '';
}
