// Kamera z biblioteki three.js w ręku Jozza (26 XII 2026, Opus Code). Mapa importu (worker/biblioteki.mjs) daje ten plik pod zwykłą nazwą 'three/addons/controls/OrbitControls.js'.
// Jego najgłośniejsza uwaga, z 18 X 2026 i znowu z 26 XII 04:38: „przycisk scrola nacisniety powinien przesuwać obrac, nie obracać”. W three.js wciśnięte kółko przybliża,
// więc każde okno 3D napisane według dokumentacji łamało to od pierwszego dnia, a jego autor nawet nie wiedział. Tu ręka jest w bibliotece i dziedziczy ją każde okno, także napisane dawno.
// Kto naprawdę chce inaczej, ustawia mouseButtons po swojemu, jak w dokumentacji.
import { OrbitControls as Orbita, MapControls as Mapa } from '../klocki/three-dodatki-0.180.0.mjs';
export * from '../klocki/three-dodatki-0.180.0.mjs';
export { default } from '../klocki/three-dodatki-0.180.0.mjs';

const OBRACA = 0, PRZESUWA = 2; // THREE.MOUSE.ROTATE i PAN; liczby, żeby plik nie brał drugiego three
function wReku(c, plotno, LEFT, RIGHT) {
  c.mouseButtons = { LEFT, MIDDLE: PRZESUWA, RIGHT }; c.zoomToCursor = true;
  plotno?.addEventListener?.('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // bez tego Chrome na Windows włącza własne przewijanie
}
export class OrbitControls extends Orbita { constructor(kamera, plotno) { super(kamera, plotno); wReku(this, plotno, OBRACA, PRZESUWA); } }
export class MapControls extends Mapa { constructor(kamera, plotno) { super(kamera, plotno); wReku(this, plotno, PRZESUWA, OBRACA); } }
