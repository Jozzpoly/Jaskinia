// Ta sama wyspa w każdej grze (24 XII 2026, Opus Code): `import { wyspa } from 'jaskinia/wyspa'`.
// Jozz, 24 XII: „czy to co robimy, jest wystarczająco emergentne, dziedziczące przez siebie”. Zmierzone tego dnia ślepą ręką: nowa gra od zera wydała 97 z 334 wierszy
// na wczytanie i narysowanie mapy, a jej wyspa i tak wyglądała jak z innej gry. Ziemia, woda, drzewa, latarnie, mury, niebo i fizyka gruntu urodziły się w „Aucie
// z części”; tu mają jedno miejsce. Mapa to praca `mapa-klockow/2`: ta sama, którą układa edytor i na której żyją mieszkańcy. Kolumna ma pięć metrów, klocek półtora.
//   const W = wyspa({ scena });                       // sam obraz
//   const W = wyspa({ scena, b, swiat });             // z fizyką Box3D: po ziemi się jeździ, mury stoją, drzewa i latarnie padają od uderzenia
//   await W.zPracy(p);                                // mapa wybrana w tej pracy (p.stan.swiat.mapa), a gdy żadna, pierwsza, którą zna dom; klocek postawiony w edytorze jest tu od razu
//   W.klatka(dt, { kamera, cel: auto.position });     // co klatkę, po kroku fizyki: drzewa idą za ciałami, słońce i cień za celem, latarnie świecą nocą
//   W.krok(); b.b3World_Step(swiat, …);              // co krok fizyki: co wpadło do morza, pływa; W.plywa(cialo) robi to samo z Twoim ciałem
//   W.wSwiecie(nowySwiat);                            // gra zaczyna świat Box3D od pierwszego kroku (powtórka przejazdu): ta sama ziemia i las stają w nim w tej samej kolejności
//   W.ludzie() mieszkańcy tej mapy i goście, gdzie są w tej chwili (jaskinia/mieszkancy) · W.wierzch(x, z) po czym się tu chodzi: ziemia, mur, pomost albo woda
//   W.teren(x, z) wysokość ziemi · W.start { x, z, kat } skąd ruszyć · W.WODA poziom morza · W.naCzym(x, z) litera klocka: p piach, t trawa, z ziemia, k kamień, s śnieg, d deski
//   const W = wyspa({ …, zmieniam: true });           // maszyna zmienia wyspę: W.podnies(x, z) zdejmuje klocek z wierzchu i oddaje { c, x, y, z, bok, wys, barwa }, a W.poloz(x, z, c) kładzie go na ziemi albo w morzu.
//                                                     Ctrl+Z oddaje klocek mapie: gdy W.praca.stan.kolumny[kolumna] znów jest tym, co bylo, ten niesiony trzeba zdjąć. Widzi to edytor obok, dom to trzyma, Ctrl+Z w grze cofa. null i false: nie teraz (W.zmieniam mówi, czy w ogóle; ręka musi być w tym oknie)
//   W.wybierz(x, y) menu map Jaskini, z „Buduj tę mapę w oknie obok” · W.naZmiane((pierwsza, przed) => …) mapa się zmieniła; przed: { ta: ta sama mapa, n, teren(x, z) } sprzed zmiany · W.pora() godzina na niej · W.mapa, W.naMape(u, v) kolumny
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { zycie } from 'jaskinia/mieszkancy';

export const BOK = 5, PIETRO = 1.5, WODA = -0.45, POLE = 121; // metry: kolumna, klocek, poziom morza; POLE: ile punktów siatki na bok
const DNO = 2.2, NATURA = 'tzpks', RZECZY = 'liof', GLEBIA = '#17406f', MUR = { d: [0.3, '#cf9a5f'], c: [PIETRO, '#cf6350'] }, BARWA = { d: '#c08a50', t: '#7fb24a', z: '#93694a', p: '#e6cd9b', k: '#959ba2', s: '#f4f8fc' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), num = (v, d = 0) => (Number.isFinite(v) ? v : d), gladko = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, h24 = (h) => ((num(+h, 12) % 24) + 24) % 24;

/* ---------- czytanie mapy: bez obrazu i bez fizyki, więc sprawdza się w Node ---------- */
// kolumny „x,y”: litery od dołu, tak jak układa je edytor → { n, gr: ile klocków ziemi, gs: to samo z łagodną drogą, na: co na wierzchu, rz: drzewa i latarnie, mury, od: start zapisany w mapie }
export function czytajMape(st) {
  const n = clamp(Math.round(num(st.rozmiar, 28)), 4, 64), kol = (x, y) => String((st.kolumny || {})[x + ',' + y] || ''), gr = new Float32Array(n * n), na = new Array(n * n).fill('p'), rz = new Map(), mury = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h = 0, lity = true; const t = kol(x, y);
    [...t].slice(0, 16).forEach((c, j) => { if (c === 'w') return; if (RZECZY.includes(c)) rz.set(x + ',' + y + ',' + c + j, { x, y, c, h: j, wolno: lity }); else if (MUR[c] || !lity) { lity = false; mury.push([x, y, j, c]); } else if (NATURA.includes(c)) { h = j + 1; na[y * n + x] = c; } });
    const m = mury.at(-1); for (const q of mury) if (q[0] === x && q[1] === y) q[4] = q[3] === 'd' && (q !== m || (t[q[2] + 1] && !RZECZY.includes(t[q[2] + 1]))) ? PIETRO : (MUR[q[3]] || [PIETRO])[0]; gr[y * n + x] = h;
  }
  const od = Array.isArray(st.start) && st.start.slice(0, 3).every(Number.isFinite) && st.start[0] >= 0 && st.start[1] >= 0 && st.start[0] <= n && st.start[1] <= n ? st.start : null; // [x, y, kąt]
  // most w poziomie drogi to droga: deski, po których z obu stron stoi brzeg tej samej wysokości, są gruntem. Molo, które kończy się w morzu, zostaje cienkim pomostem
  const deska = new Map(mury.filter((q) => q[3] === 'd' && q[4] < PIETRO).map((q) => [q[0] + ',' + q[1], q])), brzeg = (x, y, j, a, b) => { for (let i = 1; i < 6; i++) { const u = x + a * i, v = y + b * i, d = deska.get(u + ',' + v); if (d && d[2] === j) continue; return u >= 0 && v >= 0 && u < n && v < n && gr[v * n + u] === j + 1; } return false; };
  for (const q of [...deska.values()].filter(([x, y, j]) => (brzeg(x, y, j, 1, 0) && brzeg(x, y, j, -1, 0)) || (brzeg(x, y, j, 0, 1) && brzeg(x, y, j, 0, -1)))) { gr[q[1] * n + q[0]] = q[2] + 1; na[q[1] * n + q[0]] = 'd'; mury.splice(mury.indexOf(q), 1); for (const r of rz.values()) if (r.x === q[0] && r.y === q[1]) r.wolno = true; }
  // droga z piasku i desek jest łagodna: stopień o jeden klocek rozkłada się na kilka kolumn. Plaża przy samej wodzie i wszystko poza drogą zostają, jakie są
  const sucha = new Uint8Array(n * n), gs = Float32Array.from(gr); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; sucha[i] = (na[i] === 'p' || na[i] === 'd') && gr[i] >= 3 && !kol(x, y).endsWith('w') ? 1 : 0; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x; if (!sucha[i]) continue; let suma = 0, ile = 0;
    for (let d = -4; d <= 4; d++) for (let a = -4; a <= 4; a++) { const u = x + a, v = y + d, j = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || a * a + d * d > 17 || !sucha[j] || Math.abs(gr[j] - gr[i]) > 1) continue; suma += gr[j]; ile++; }
    gs[i] = suma / ile;
  }
  return { n, gr, gs, na, rz, mury, od };
}
// mały ląd na wypadek, gdy dom nie zna żadnej mapy: trawa, plaża i kilka drzew
export const WYSEPKA = { format: 'mapa-klockow/2', rozmiar: 16, pora: 11, kolumny: Object.fromEntries(Array.from({ length: 256 }, (_, i) => { const x = i % 16, y = i >> 4, r = Math.hypot(x - 7.5, y - 7.5); return [x + ',' + y, r > 7 ? 'pw' : r > 5.4 ? 'pp' : 'zzt' + (r > 4 && (x * 5 + y * 3) % 7 === 0 ? 'li'[(x + y) % 2] : '')]; })) };
// piach próbny: ziemia dla gry, która nie stoi na żadnej mapie; równo pośrodku, dalej wzgórza, a kratka na piasku ma dziesięć metrów
export const piach = (x, z) => { const r = Math.hypot(x, z), k = gladko(75, 190, r); return k * (Math.sin(x * 0.031 + 0.6) * Math.cos(z * 0.027) * 7 + Math.sin(x * 0.071) * Math.sin(z * 0.063 + 1) * 2.6 + 5 * gladko(110, 280, r)); };
export const naMape = (mapa, u, v) => [(u - (mapa.n - 1) / 2) * BOK, (v - (mapa.n - 1) / 2) * BOK];
// wysokość ziemi w metrach prosto z klocków: stopnie z gładkim brzegiem, a za wyspą dno
export function wysokoscMapy(mapa, x, z) {
  const { n, gs } = mapa, u = x / BOK + (n - 1) / 2, v = z / BOK + (n - 1) / 2, a = Math.floor(u), c = Math.floor(v), w = (p, q) => (p < 0 || q < 0 || p >= n || q >= n ? -2.5 : gs[q * n + p]), fu = gladko(0.12, 0.88, u - a), fv = gladko(0.12, 0.88, v - c);
  return ((w(a, c) * (1 - fu) + w(a + 1, c) * fu) * (1 - fv) + (w(a, c + 1) * (1 - fu) + w(a + 1, c + 1) * fu) * fv - DNO) * PIETRO;
}
export function naCzymStoi(mapa, x, z) { const u = Math.round(x / BOK + (mapa.n - 1) / 2), v = Math.round(z / BOK + (mapa.n - 1) / 2); return u < 0 || v < 0 || u >= mapa.n || v >= mapa.n ? 'p' : mapa.na[v * mapa.n + u]; }
/* Klocek z wierzchu kolumny w górę i z powrotem na ziemię: same litery. Drzewo i latarnia to rzecz, nie ziemia, a ostatni klocek dna zostaje, żeby wyspa nie miała dziury na wylot.
   Kolumna niższa niż dwa klocki stoi pod wodą („w” na końcu), więc z dołka na plaży robi się staw, a z klocków wrzuconych do morza grobla */
const mokra = (t) => t + (t.length < 2 ? 'w' : '');
export function zdejmijKlocek(t) { const s = String(t || '').replace(/w+$/, ''), c = s.at(-1); return s.length > 1 && (NATURA.includes(c) || !!MUR[c]) ? { c, zostaje: mokra(s.slice(0, -1)) } : null; }
export function polozKlocek(t, c) { const s = String(t || '').replace(/w+$/, ''); return typeof c !== 'string' || c.length !== 1 || (!NATURA.includes(c) && !MUR[c]) || s.length >= 16 || (s && RZECZY.includes(s.at(-1))) ? null : mokra(s + c); }
export function gdzieStart(mapa) { // to, co mówi mapa, a gdy milczy: równe, suche miejsce najbliżej środka
  if (mapa.od) { const [x, z] = naMape(mapa, mapa.od[0] - 0.5, mapa.od[1] - 0.5); return { x, z, kat: num(mapa.od[2]) }; }
  const { n, gr, rz, mury } = mapa, zajete = new Set([...rz.values()].map((q) => q.y * n + q.x).concat(mury.map((q) => q[1] * n + q[0]))); let naj = null;
  for (let y = 2; y < n - 2; y++) for (let x = 2; x < n - 2; x++) { const h = gr[y * n + x]; if (h < 3) continue; let kara = Math.hypot(x - n / 2, y - n / 2); for (let i = -1; i < 2; i++) for (let k = -2; k < 2; k++) { const q = (y + k) * n + x + i; if (zajete.has(q)) kara += 9; kara += Math.abs(gr[q] - h) * 5; } if (!naj || kara < naj[0]) naj = [kara, x, y]; }
  const [x, z] = naj ? naMape(mapa, naj[1], naj[2]) : [0, 0]; return { x, z, kat: 0 };
}

/* ---------- wygląd ---------- */
// kształt z klocków jedną bryłą: [szerokość, wysokość, długość, x, y, z, barwa, zaokrąglenie]; barwy siedzą w wierzchołkach
export const zlep = (l) => mergeGeometries(l.map(([a, h, d, x, y, z, barwa, zaokr = 0.08]) => { const g = new RoundedBoxGeometry(a, h, d, 1, Math.min(zaokr, a / 3, h / 3, d / 3)).translate(x, y, z), n = g.attributes.position.count, k = new Float32Array(n * 3), q = new THREE.Color(barwa); for (let i = 0; i < n; i++) q.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); return g; }));
const KSZTALT = {
  l: () => zlep([[0.42, 2.2, 0.42, 0, 1.1, 0, '#7a5536'], [2.5, 1.4, 2.5, 0, 2.7, 0, '#4fa349', 0.3], [1.7, 1.1, 1.7, 0.15, 3.8, -0.1, '#5cb356', 0.3], [1, 0.8, 1, -0.3, 2.2, 1.1, '#67bf60', 0.2]]), // drzewo liściaste
  i: () => zlep([[0.36, 1.4, 0.36, 0, 0.7, 0, '#6d4a30'], [2.4, 0.9, 2.4, 0, 1.6, 0, '#2f7a5f', 0.2], [1.8, 0.9, 1.8, 0, 2.5, 0, '#358468', 0.2], [1.2, 0.9, 1.2, 0, 3.4, 0, '#3c9576', 0.2], [0.55, 0.9, 0.55, 0, 4.2, 0, '#48a886', 0.12]]), // iglaste
  o: () => zlep([[0.34, 0.24, 0.34, 0, 0.12, 0, '#4b4f5a'], [0.13, 2.9, 0.13, 0, 1.5, 0, '#4b4f5a', 0.03], [0.62, 0.1, 0.62, 0, 3.42, 0, '#3a3d47', 0.03]]), // latarnia
  f: () => zlep([[0.05, 0.4, 0.05, -0.5, 0.2, 0.3, '#4fa349'], [0.05, 0.5, 0.05, 0.4, 0.25, -0.4, '#4fa349'], [0.05, 0.36, 0.05, 0.5, 0.18, 0.6, '#4fa349'], [0.26, 0.16, 0.26, -0.5, 0.46, 0.3, '#f08bb4'], [0.3, 0.18, 0.3, 0.4, 0.56, -0.4, '#ffd76a'], [0.24, 0.16, 0.24, 0.5, 0.42, 0.6, '#ffffff']]), // kwiaty
};
const WAGA = { l: [0.28, 3.6, 190, 0.5], i: [0.26, 3.8, 170, 0.5], o: [0.13, 3.3, 60, 0.3] }; // promień pnia, wysokość, masa, szerokość stopy: na szerokiej latarnia nie padała, tylko sunęła na stojąco przed kołem (nagranie Jozza z 24 XII)
// pora: [godzina, niebo w górze, przy ziemi, światło, jego siła, światło z nieba]
const PORY = [[0, '#0a1026', '#1d2846', '#9db4ff', 0.9, 0.8], [5, '#1a2148', '#6a4a63', '#c98aa0', 0.9, 0.9], [6.5, '#5a6fa8', '#f0b48c', '#ffb27a', 2.2, 1.6], [9, '#4f8fd0', '#d3e3ec', '#fff0d8', 3, 2.2], [15.5, '#4f8fd0', '#dbe6e6', '#fff0d8', 3, 2.2], [17.6, '#6d86c4', '#f6c299', '#ffbf80', 3.1, 2.1], [19.2, '#2c3569', '#c9736a', '#ff8a5c', 1.3, 1.1], [21, '#0f1633', '#2b3052', '#9db4ff', 0.9, 0.8], [24, '#0a1026', '#1d2846', '#9db4ff', 0.9, 0.8]];
function szaraFaktura() { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, 256, 256); let z = 9; const los = () => (z = z * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { g.fillStyle = los() > 0.5 ? '#ffffff55' : '#00000018'; const r = 1 + los() * 7; g.fillRect(Math.floor(los() * 32) * 8, Math.floor(los() * 32) * 8, 8 * Math.ceil(r / 5), 8); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.anisotropy = 8; return t; }

function piachowaFaktura() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1024; g.fillStyle = '#cdb08c'; g.fillRect(0, 0, 1024, 1024); let z = 7; const los = () => (z = (z * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9000; i++) { g.fillStyle = los() > 0.5 ? '#ffffff09' : '#6b4a2a0b'; const r = 1 + los() * los() * 20; g.beginPath(); g.arc(los() * 1024, los() * 1024, r, 0, 7); g.fill(); }
  g.strokeStyle = '#5b442c26'; g.lineWidth = 2; for (let i = 0; i <= 10; i++) { const q = i * 102.4; g.beginPath(); g.moveTo(q, 0); g.lineTo(q, 1024); g.moveTo(0, q); g.lineTo(1024, q); g.stroke(); } g.strokeStyle = '#4a341f55'; g.lineWidth = 5; g.strokeRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// menu narysowane w samej grze: gdy gra stoi poza Jaskinią i nie ma kogo o nie poprosić
function menuWGrze(x, y, l, teraz) {
  return new Promise((gotowe) => {
    const m = document.createElement('div'), koniec = (wybrane) => { m.remove(); removeEventListener('pointerdown', obok, true); removeEventListener('keydown', esc, true); gotowe({ wybrane }); }, obok = (e) => { if (!m.contains(e.target)) koniec(null); }, esc = (e) => { if (e.key === 'Escape') koniec(null); };
    m.setAttribute('role', 'menu'); m.style.cssText = 'position:fixed;z-index:9;min-width:180px;max-height:70vh;overflow:auto;padding:4px;border-radius:8px;background:#161a24;box-shadow:0 8px 30px #0009;font:14px system-ui';
    for (const p of l) { const g = document.createElement('button'); g.type = 'button'; g.setAttribute('role', 'menuitemradio'); g.setAttribute('aria-checked', String(p.id === teraz)); g.textContent = (p.id === teraz ? '● ' : '') + (p.cechy.nazwa || 'mapa'); g.style.cssText = 'display:block;width:100%;padding:8px 12px;border:0;border-radius:6px;background:none;color:#fff;font:inherit;text-align:left;cursor:pointer'; g.onclick = () => koniec(p.id); m.append(g); }
    document.body.append(m); m.style.left = clamp(x, 8, Math.max(8, innerWidth - m.offsetWidth - 8)) + 'px'; m.style.top = clamp(y, 8, Math.max(8, innerHeight - m.offsetHeight - 8)) + 'px'; addEventListener('pointerdown', obok, true); addEventListener('keydown', esc, true);
  });
}
// obraz: Twój WebGLRenderer, gdy chcesz ten sam ton i te same cienie co w innych grach. Gra, która ma własny porządek w fizyce, podaje jeszcze:
//   ksztalt(gestosc, tarcie, rodzaj: 'grunt' | 'mur' | 'rzecz') → b3ShapeDef  własne filtry zderzeń
//   rusz(cialo, obiekt) → cokolwiek, niech(to)  drzewa i latarnie prowadzi gra sama (wygładza ruch, łapie je hakiem); wyspa ich wtedy nie przestawia
//   blad(x, 'mapa' | 'okno')  wybrana mapa się nie otworzyła (wyspa spróbuje jeszcze raz za 15 s) albo Jaskinia nie otworzyła okna obok
export function wyspa({ scena, b = null, swiat = null, obraz = null, ksztalt = null, rusz = null, niech = null, blad = null, zmieniam = false } = {}) {
  const jk = globalThis.jk, grupa = new THREE.Group(), wys = new Float32Array(POLE * POLE), sluchacze = new Set(), A = new THREE.Color(), B = new THREE.Color(), kier = new THREE.Vector3(0, 1, 0), stoja = new Map(), geo = {}; scena.add(grupa);
  let mapa = null, znak = '', kratka = 5, pol = 300, start = { x: 0, z: 0, kat: 0 }, ziemia = null, grunt = null, gruntDane = null, praca = null, zyja = null, obecni = [], idMapy = null, wlasna = null, godzina = 12, zegar = 1, inna = true, lad = false, naPiachu = false, nieMa = null, ponow = 0; const faktury = {};
  if (obraz) { obraz.shadowMap.enabled = true; obraz.shadowMap.type = THREE.PCFSoftShadowMap; obraz.toneMapping = THREE.ACESFilmicToneMapping; obraz.toneMappingExposure = 1.12; }
  const slonce = new THREE.DirectionalLight('#fff', 3), niebo = new THREE.HemisphereLight('#fff', '#b08d6c', 1); slonce.castShadow = true; Object.assign(slonce.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 140 }); slonce.shadow.mapSize.set(2048, 2048); slonce.shadow.bias = -0.0004; slonce.shadow.normalBias = 0.03; grupa.add(slonce, slonce.target, niebo); scena.fog = new THREE.Fog('#dbe6e6', 70, 330);
  const kopula = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { gora: { value: new THREE.Color() }, dol: { value: new THREE.Color() }, slon: { value: new THREE.Vector3() }, blask: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 k; void main(){ k = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 k; uniform vec3 gora, dol, slon, blask; void main(){ vec3 n = normalize(k); float h = clamp(n.y, 0., 1.); vec3 c = mix(dol, gora, pow(h, .55)); float s = max(dot(n, slon), 0.); c += blask * (pow(s, 900.) * 6. + pow(s, 12.) * .28); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n }' })); grupa.add(kopula);
  const plaszczyzna = (barwa, y, r) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: barwa, ...r })); o.position.y = y; o.visible = false; grupa.add(o); return o; };
  const woda = plaszczyzna('#3f8fd2', WODA, { roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.74 }), glebia = plaszczyzna(GLEBIA, (-2.5 - DNO) * PIETRO - 0.02, { roughness: 0.95 }); // dno za wyspą schodzi się z głębią, więc nie ma brzegu świata
  const matRzeczy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), matSwieci = new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb84a', emissiveIntensity: 0.4 }), zarowki = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ffc873', 0, 20, 1.5); grupa.add(l); return l; });
  const cien = (o) => { o.castShadow = o.receiveShadow = true; return o; };

  // wysokość z tej samej siatki, po której jedzie fizyka, więc koło i stopa stoją na tym, co widać
  const zSiatki = (w, kr, po, x, z) => { const i = clamp((x + po) / kr, 0, POLE - 1.001), k = clamp((z + po) / kr, 0, POLE - 1.001), a = Math.floor(i), c = Math.floor(k), f = i - a, g = k - c, h = (p, q) => w[q * POLE + p]; return (h(a, c) * (1 - f) + h(a + 1, c) * f) * (1 - g) + (h(a, c + 1) * (1 - f) + h(a + 1, c + 1) * f) * g; }, teren = (x, z) => (lad ? zSiatki(wys, kratka, pol, x, z) : 0);
  function policz() { kratka = mapa ? Math.max(1.25, (mapa.n * BOK + 60) / (POLE - 1)) : 5; pol = (POLE - 1) * kratka / 2; for (let k = 0; k < POLE; k++) for (let i = 0; i < POLE; i++) { const x = i * kratka - pol, z = k * kratka - pol; wys[k * POLE + i] = mapa ? wysokoscMapy(mapa, x, z) : piach(x, z); } }
  function rysujZiemie() {
    if (ziemia) { ziemia.removeFromParent(); ziemia.geometry.dispose(); ziemia.material.dispose(); } const g = new THREE.PlaneGeometry(pol * 2, pol * 2, POLE - 1, POLE - 1).rotateX(-Math.PI / 2), pos = g.attributes.position, uv = g.attributes.uv, kol = mapa ? new Float32Array(pos.count * 3) : null;
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i); pos.setY(i, wys[i]); uv.setXY(i, x / 10, z / 10); if (!kol) continue; A.set(BARWA[naCzymStoi(mapa, x, z)] || BARWA.z); const za = Math.max(Math.abs(x), Math.abs(z)) - mapa.n * BOK / 2; if (za > 0) A.lerp(B.set(GLEBIA), gladko(0, 26, za)); A.toArray(kol, i * 3); }
    g.computeVertexNormals(); if (kol) g.setAttribute('color', new THREE.BufferAttribute(kol, 3)); ziemia = new THREE.Mesh(g, new THREE.MeshStandardMaterial(kol ? { map: (faktury.szara ||= szaraFaktura()), vertexColors: true, roughness: 0.95 } : { map: (faktury.piach ||= piachowaFaktura()), roughness: 1 })); ziemia.receiveShadow = true; grupa.add(ziemia); woda.visible = glebia.visible = !!mapa;
  }

  /* fizyka: tylko gdy gra ją ma */
  const def = (gestosc, tarcie, rodzaj) => { if (ksztalt) return ksztalt(gestosc, tarcie, rodzaj); const s = b.b3DefaultShapeDef(); s.density = gestosc; s.baseMaterial = { ...s.baseMaterial, friction: tarcie }; return s; }, obrot = (kat) => ({ v: { x: 0, y: Math.sin(kat / 2), z: 0 }, s: Math.cos(kat / 2) });
  const cialo = (rodzaj, poz, kat = 0, spi = false) => { const d = b.b3DefaultBodyDef(); d.type = b.b3BodyType[rodzaj]; d.position = poz; d.rotation = obrot(kat); if (spi) { d.isAwake = false; d.sleepThreshold = 0.25; } return b.b3CreateBody(swiat, d); };
  const pudlo = (c, x, y, z, a, h, l, s) => { const o = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) o.push(x + i * a / 2, y + j * h / 2, z + k * l / 2); const q = b.b3CreateHull(o); if (!q) return; b.b3CreateHullShape(c, s, q); b.b3DestroyHull(q); };
  function postawGrunt() { if (!b || !swiat) return; if (grunt) b.b3DestroyBody(grunt); if (gruntDane) b.b3DestroyHeightField?.(gruntDane); grunt = cialo('b3_staticBody', { x: -pol, y: 0, z: -pol }); gruntDane = b.b3CreateHeightField(wys, POLE, POLE, { x: kratka, y: 1, z: kratka }); b.b3CreateHeightFieldShape(grunt, def(1, 1, 'grunt'), gruntDane); }

  const pietro = (h) => (h - DNO) * PIETRO, zdejmij = (x) => { if (x.r && niech) niech(x.r); if (x.c && b) b.b3DestroyBody(x.c); x.o.removeFromParent(); if (x.wlasna) x.o.geometry.dispose(); };
  function postawRzeczy() { // tylko to, co się zmieniło: klocek postawiony obok nie podnosi drzewa, które już leży
    const chce = mapa ? new Map([...mapa.rz].map(([k, q]) => [k + '@' + mapa.gr[q.y * mapa.n + q.x], q])) : new Map(), mury = mapa && mapa.mury.length ? JSON.stringify(mapa.mury) + mapa.n : null; if (mury) chce.set(mury, null);
    for (const [k, x] of stoja) if (!chce.has(k)) { zdejmij(x); stoja.delete(k); }
    for (const [k, q] of chce) {
      if (stoja.has(k)) { const s = stoja.get(k); if (s.stal && q.wolno && !s.ruszone) { const y = teren(s.stal.x, s.stal.z); if (Math.abs(y - s.stal.y) > 0.01) { s.stal.y = s.o.position.y = y; if (s.c) b.b3Body_SetTransform(s.c, s.stal, obrot(s.o.rotation.y)); } } continue; }
      if (!q) { const c = b && swiat ? cialo('b3_staticBody', { x: 0, y: 0, z: 0 }) : null, o = cien(new THREE.Mesh(zlep(mapa.mury.map(([x, y, j, z, h]) => { const [px, pz] = naMape(mapa, x, y), m = z === 'd' ? 0.04 : 0.02, py = pietro(j) + h / 2; if (c) pudlo(c, px, py, pz, BOK - m, h, BOK - m, def(1, 0.9, 'mur')); return [BOK - m, h, BOK - m, px, py, pz, MUR[z] ? MUR[z][1] : BARWA[z] || BARWA.k, 0.06]; })), matRzeczy)); grupa.add(o); stoja.set(k, { c, o, wlasna: true }); continue; }
      const [x, z] = naMape(mapa, q.x, q.y), y = q.wolno ? teren(x, z) : pietro(q.h) + (mapa.mury.some((m) => m[0] === q.x && m[1] === q.y && m[2] === q.h - 1 && m[3] === 'd') ? 0.3 - PIETRO : 0), kat = ((q.x * 7 + q.y * 13) % 12) / 12 * Math.PI * 2, o = cien(new THREE.Mesh(geo[q.c] ||= KSZTALT[q.c](), matRzeczy)), w = WAGA[q.c], swieci = q.c === 'o';
      if (swieci) o.add(new THREE.Mesh(geo.swiatlo ||= new RoundedBoxGeometry(0.42, 0.42, 0.42, 1, 0.06).translate(0, 3.16, 0), matSwieci)); o.position.set(x, y, z); o.rotation.y = kat; grupa.add(o); const r = { o, stal: { x, y, z }, swieci, c: null };
      if (w && b && swiat) { r.c = cialo('b3_dynamicBody', { x, y, z }, kat, true); const g = w[2] / (w[3] * 0.3 * w[3] + 4 * w[0] * w[0] * w[1]); pudlo(r.c, 0, 0.15, 0, w[3], 0.3, w[3], def(g, 4, 'rzecz')); pudlo(r.c, 0, w[1] / 2 + 0.02, 0, w[0] * 2, w[1] - 0.04, w[0] * 2, def(g, 0.6, 'rzecz')); /* stopa trzyma się ziemi, a pień jest śliski: popchnięte przewraca się i zostaje z tyłu */ if (rusz) r.r = rusz(r.c, o); } stoja.set(k, r);
    }
  }
  function ustawPore(h) {
    godzina = h = h24(h); let i = 0; while (PORY[i + 1][0] < h) i++; const a = PORY[i], c = PORY[i + 1], t = (h - a[0]) / (c[0] - a[0]), mix = (n) => A.set(a[n]).lerp(B.set(c[n]), t), u = kopula.material.uniforms;
    u.gora.value.copy(mix(1)); u.dol.value.copy(mix(2)); scena.fog.color.copy(mix(2)); slonce.color.copy(mix(3)); u.blask.value.copy(mix(3)); slonce.intensity = a[4] + (c[4] - a[4]) * t; niebo.intensity = a[5] + (c[5] - a[5]) * t; niebo.color.copy(mix(1)).lerp(B.set('#fff'), 0.45);
    const D = Math.PI / 180, dzien = h > 5.5 && h < 19.5, el = dzien ? clamp(Math.sin((h - 5.5) / 14 * Math.PI) * 62, 9, 62) * D : 38 * D, az = dzien ? (h - 12.5) / 7 * 105 * D : 40 * D; kier.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * 0.8 - 0.25).normalize(); u.slon.value.copy(kier);
  }
  const pora = () => (wlasna !== null ? wlasna : zyja && praca && Number.isFinite(+praca.stan.pora) ? zyja.pora() : godzina);

  /* mapa z klocków: wchodzi, gdy naprawdę jest inna; true, gdy się zmieniła. null to piach próbny */
  function zmien(st) {
    const nowa = st === null ? null : czytajMape(st || {}), z = nowa ? JSON.stringify([nowa.n, nowa.od, ...nowa.gr, nowa.na.join(''), [...nowa.rz.keys()], nowa.mury]) : 'piach'; if (z === znak) return false;
    const przed = lad ? { ta: !inna && !!mapa && !!nowa, n: mapa ? mapa.n : 0, teren: ((w, kr, po) => (x, y) => zSiatki(w, kr, po, x, y))(wys.slice(), kratka, pol) } : null, pierwsza = inna || !mapa || !nowa || mapa.n !== nowa.n; inna = false; znak = z; mapa = nowa; lad = true; policz(); rysujZiemie(); start = mapa ? gdzieStart(mapa) : { x: 0, z: 0, kat: 0 }; if (pierwsza) { for (const x of stoja.values()) zdejmij(x); stoja.clear(); }
    postawGrunt(); postawRzeczy(); if (mapa && Number.isFinite(+(st || {}).pora) && !zyja) ustawPore(+st.pora); for (const f of sluchacze) f(pierwsza, przed); return true;
  }
  async function otworz(id) { // żywa: co ktoś postawi w edytorze, jest tu od razu
    if (id === idMapy) return; odloz(); idMapy = id; let m;
    try { m = await jk.praca({ scena: id, ...(zmieniam ? { czyta: ['mapa-klockow/2'], zmieniam: true } : {}) }); } catch (e) { if (idMapy !== id) throw e; idMapy = null; nieMa = id; if (blad) blad(e, 'mapa'); clearTimeout(ponow); ponow = setTimeout(() => { nieMa = null; if (gra && wybrana(gra.stan) === id) otworz(id).catch(() => {}); }, 15000); if (ponow.unref) ponow.unref(); throw e; }
    if (idMapy !== id) { if (m.zamknij) m.zamknij(); return; } praca = m; zyja = zycie(m); nieMa = null; inna = true; znak = ''; zmien(m.stan); m.na((st) => { if (idMapy === id) zmien(st); }); if (m.naObecnych) m.naObecnych((l) => { if (idMapy === id) obecni = l; });
  }
  function odloz() { if (praca) { if (praca.tu) praca.tu(null); if (praca.zamknij) praca.zamknij(); } praca = zyja = idMapy = null; obecni = []; }
  const mapyDomu = async () => { const d = await jk.pytaj('read', { what: 'spis', rodzaj: 'siedlisko/1' }).catch(() => null); return ((d && d.rzeczy) || []).filter((x) => x.cechy && x.cechy.format === 'mapa-klockow/2').slice(0, 40); };
  let gra = null; const wybrana = (s) => (s && s.swiat && /^[0-9a-z]{26}$/.test(s.swiat.mapa || '') ? s.swiat.mapa : null);
  async function zPracy(p, { bez = '' } = {}) { // p: praca Twojej gry; mapa stoi w niej jako swiat.mapa, więc każdy, kto ją otworzy, stoi na tej samej wyspie. bez: 'piach' → praca bez mapy stoi na piachu próbnym
    gra = p; naPiachu = bez === 'piach'; const zejdz = () => { odloz(); inna = true; zmien(null); }, idz = (s) => { const id = wybrana(s); if (id) return id === idMapy || id === nieMa ? null : otworz(id).catch(() => { if (naPiachu && !praca) zejdz(); }); if (naPiachu && (idMapy || !lad)) zejdz(); }; p.na((s) => { idz(s); }); await idz(p.stan); if (naPiachu) return W; if (!mapa) for (const m of (await mapyDomu()).slice(0, 3)) if (!mapa) await otworz(m.id).catch(() => {});
    if (!mapa) zmien(WYSEPKA); return W; // dom bez żadnej mapy też ma grunt pod nogami
  }
  async function wybierz(x, y) {
    // mapę, na której się stoi, buduje się obok: każde narzędzie, które umie ten format, jest na liście samo, dziś edytor i gra wyspy, jutro każde następne
    const l = await mapyDomu(), tu = l.find((q) => q.id === idMapy), n = idMapy ? await jk.pytaj('read', { what: 'spis', rodzaj: 'gosc/1' }).catch(() => null) : null, inne = ((n && n.rzeczy) || []).filter((q) => q.id !== (tu && tu.cechy.gosc) && q.cechy && Array.isArray(q.cechy.czyta) && q.cechy.czyta.includes('mapa-klockow/2')).slice(0, 6), mapy = l.map((m) => ({ id: m.id, label: m.cechy.nazwa || 'mapa', checked: m.id === idMapy }));
    const w = await jk.pytaj('menu', { x, y, pozycje: [...(idMapy ? [{ id: 'obok', label: 'Buduj tę mapę w oknie obok', desc: 'klocek postawiony tam jest tu od razu' }, ...inne.map((q) => ({ id: 'w' + q.id, label: 'Otwórz ją obok: ' + (q.cechy.nazwa || 'inne narzędzie'), desc: 'ta sama wyspa i ci sami ludzie, tylko innymi oczami' })), { sep: true }] : []), { head: 'Na której mapie' }, ...(naPiachu ? [{ id: 'piach', label: 'Piach próbny', checked: !idMapy }] : []), ...mapy] }).catch(() => menuWGrze(x, y, l, idMapy)); if (!w || !w.wybrane) return null;
    if (w.wybrane === 'obok' || w.wybrane[0] === 'w') { jk.pytaj('open', { rzecz: idMapy, ...(w.wybrane === 'obok' ? {} : { narzedzie: w.wybrane.slice(1) }) }).catch((e) => { if (blad) blad(e, 'okno'); }); return null; }
    const m = l.find((q) => q.id === w.wybrane); if (!m && w.wybrane !== 'piach') return null; if (gra) gra.zmien('ziemia: ' + String(m ? m.cechy.nazwa || 'mapa' : 'piach próbny').slice(0, 40), (s) => { s.swiat ||= {}; if (m) s.swiat.mapa = m.id; else delete s.swiat.mapa; }); else if (m) await otworz(m.id); return m ? m.id : null;
  }

  /* co wpadnie do morza, pływa: drzewo, skrzynka, zgubione koło. Co śpi na swoim miejscu, śpi dalej */
  function plywa(c) {
    if (!mapa || !b.b3Body_IsAwake(c)) return; const q = b.b3Body_GetPosition(c), gl = clamp(WODA + 0.5 - q.y, 0, 1); if (!gl) return; const m = b.b3Body_GetMass(c), v = b.b3Body_GetLinearVelocity(c), o = b.b3Body_GetAngularVelocity(c), g = Math.abs(b.b3World_GetGravity(swiat).y);
    b.b3Body_ApplyForceToCenter(c, { x: -v.x * m * 1.2 * gl, y: m * gl * (1.9 * g - v.y * 2.4), z: -v.z * m * 1.2 * gl }, false); b.b3Body_ApplyTorque(c, { x: -o.x * m * 0.3 * gl, y: -o.y * m * 0.3 * gl, z: -o.z * m * 0.3 * gl }, false);
  }
  function krok() { if (b && swiat && mapa) for (const x of stoja.values()) if (x.c && x.stal) plywa(x.c); }
  function wSwiecie(nowy) { for (const x of stoja.values()) { x.c = null; zdejmij(x); } stoja.clear(); grunt = null; swiat = nowy; if (lad && swiat) { postawGrunt(); postawRzeczy(); } } // stary świat gra już zburzyła, więc jego ciał nie ma co zdejmować
  // po czym się tu chodzi i co widać z góry: ziemia, dach muru, pomost albo woda po pas
  const wierzch = (x, z) => { if (!mapa) return teren(x, z); const u = Math.round(x / BOK + (mapa.n - 1) / 2), v = Math.round(z / BOK + (mapa.n - 1) / 2), d = (mapa.dach ||= mapa.mury.reduce((m, q) => { const k = q[0] + ',' + q[1]; return m.set(k, Math.max(m.get(k) ?? -1e9, pietro(q[2]) + q[4])); }, new Map())).get(u + ',' + v); return Math.max(teren(x, z), d ?? -1e9, WODA - 0.28); };
  const kolumnaPod = (x, z) => { const u = Math.round(x / BOK + (mapa.n - 1) / 2), v = Math.round(z / BOK + (mapa.n - 1) / 2); return u < 0 || v < 0 || u >= mapa.n || v >= mapa.n ? null : u + ',' + v; }, wolno = () => !!(praca && mapa && praca.zmieniam && praca.wolno());
  let nrKlocka = 0; const krokKlocka = () => ({ krok: 'klocek' + ++nrKlocka }); // każdy klocek to osobny krok, choć klawisze gry są jednym gestem
  function podnies(x, z, nazwa = 'Klocek w górę') {
    const k = wolno() ? kolumnaPod(x, z) : null, bylo = k && (praca.stan.kolumny || {})[k], r = k && zdejmijKlocek(bylo); if (!r) return null; const [px, pz] = naMape(mapa, ...k.split(',').map(Number)), y = teren(px, pz);
    return praca.zmien(nazwa, (s) => { s.kolumny[k] = r.zostaje; }, krokKlocka()) ? { c: r.c, kolumna: k, bylo, x: px, y: y - PIETRO / 2, z: pz, bok: BOK, wys: r.c === 'd' ? MUR.d[0] : PIETRO, barwa: (MUR[r.c] || [])[1] || BARWA[r.c] } : null;
  }
  function poloz(x, z, c, nazwa = 'Klocek na ziemię') { const k = wolno() ? kolumnaPod(x, z) : null, t = k && polozKlocek((praca.stan.kolumny || {})[k], c); return !!t && !!praca.zmien(nazwa, (s) => { (s.kolumny ||= {})[k] = t; }, krokKlocka()); }

  function klatka(dt = 0, { kamera = null, cel = null } = {}) {
    if (b && swiat) for (const x of stoja.values()) if (x.c && x.stal) { const czuwa = b.b3Body_IsAwake(x.c); if (!czuwa && !x.czuwal) continue; x.czuwal = czuwa; const q = b.b3Body_GetRotation(x.c), o = b.b3Body_GetPosition(x.c); if (!rusz) { x.o.position.copy(o); x.o.quaternion.set(q.v.x, q.v.y, q.v.z, q.s); } x.ruszone ||= Math.hypot(o.x - x.stal.x, o.y - x.stal.y, o.z - x.stal.z) > 0.08 || q.v.x * q.v.x + q.v.z * q.v.z > 0.002; } // obudzone stoi dalej na swoim miejscu; ruszone jest dopiero to, co się przesunęło albo przechyliło
    const sr = cel || (kamera && kamera.position); if (sr) { slonce.position.copy(sr).addScaledVector(kier, 60); slonce.target.position.copy(sr); } if (kamera) { kopula.position.copy(kamera.position); const w = Math.max(0, kamera.position.y - 14); scena.fog.near = 70 + w * 1.6; scena.fog.far = Math.min(1500, 330 + w * 7); } // im wyżej, tym dalej widać
    if ((zegar += dt) < 0.4) return; zegar = 0; ustawPore(pora()); const noc = godzina > 18.6 || godzina < 6.2, oko = kamera ? kamera.position : sr, l = noc && oko ? [...stoja.values()].filter((x) => x.swieci).map((x) => [x.o.position.distanceToSquared(oko), x]).sort((p, q) => p[0] - q[0]).slice(0, 3) : [];
    matSwieci.emissiveIntensity = noc ? 3.2 : 0.35; zarowki.forEach((z, i) => { z.intensity = l[i] ? 34 : 0; if (l[i]) l[i][1].o.localToWorld(z.position.set(0, 3, 0)); });
  }
  ustawPore(12);
  const W = {
    WODA, BOK, PIETRO, grupa, zmien, zPracy, wybierz, klatka, krok, plywa, wSwiecie, teren, wierzch, pora, podnies, poloz, get zmieniam() { return !!(praca && praca.zmieniam); }, ludzie: () => (zyja ? zyja.ludzie(obecni) : []), naMape: (u, v) => naMape(mapa, u, v), naCzym: (x, z) => (mapa ? naCzymStoi(mapa, x, z) : 'p'), naZmiane: (f) => { sluchacze.add(f); return () => sluchacze.delete(f); }, ustawPore: (h) => { wlasna = h === null ? null : h24(h); ustawPore(pora()); },
    get mapa() { return mapa; }, get start() { return start; }, get praca() { return praca; }, get idMapy() { return idMapy; }, get gotowa() { return lad; }, get nazwa() { return mapa ? (praca && praca.nazwa) || 'Mapa' : 'Piach'; }, get polowa() { return pol; }, get rzeczy() { return [...stoja.values()]; },
    zwolnij() { for (const x of stoja.values()) zdejmij(x); stoja.clear(); if (b && grunt) b.b3DestroyBody(grunt); if (b && gruntDane) b.b3DestroyHeightField?.(gruntDane); grunt = gruntDane = null; clearTimeout(ponow); odloz(); grupa.removeFromParent(); for (const o of [ziemia, kopula, woda, glebia]) if (o) { o.geometry.dispose(); o.material.dispose(); } for (const g of Object.values(geo)) g.dispose(); for (const x of [...Object.values(faktury), matRzeczy, matSwieci, slonce]) x.dispose(); },
  };
  return W;
}
