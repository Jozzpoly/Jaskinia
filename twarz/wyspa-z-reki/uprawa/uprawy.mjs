// Uprawy w malarzu „Wyspy z ręki”: z szesnastu liczb o roślinie (pień, `okno_rosliny`) robi karty liści, takie same jak karty lasu:
// to samo światło, cień, odbicie i ta sama gęstość 32 pikseli na metr. Pień liczy grubą kostkę; tu nie ma ani jednej kostki.
export const LB = 32;
const hex = (t) => t.split(' ').map((h) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)));
export const los = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul(b | 0, 0x85EBCA77) ^ Math.imul(c | 0, 0xC2B2AE3D); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; h = Math.imul(h, 0x297A2D39); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
const P = {
  zdzblo: hex('24401a 335726 456f31 5a873c 74a04c 93b863'), ruda: hex('4a4a22 6b6430 8a7a3a a8924a c4ab5e d8c27a'),
  blade: hex('56562c 757239 938c4a ada35e c2b873 d3cb8d'),
  zloto: hex('54391a 7a5524 9c7432 b98f43 d0ab5c e6cb86'), sloma: hex('4a3b22 604e2f 77623c 8f784b a48d5b b7a26e'), sucha: hex('453420 5f4a2e 7a613c 947849 aa8f5b bfa872'),
  kapusta: hex('1d331c 2b4a27 3e6235 547a45 71945a 95b077'), kapustaS: hex('5d8048 7a9a58 9ab36e b9ca8c'), groch: hex('1b3319 294a22 3a622b 4e7a37 678f47 86a85c'), kwiat: hex('b46a94 d99ab9 f3cfdf ffffff'), strak: hex('4f7d33 7da64c a8c96a'),
};
const plotno = () => { const d = new Uint8Array(LB * LB * 4); const px = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= LB || y >= LB) return; const q = (y * LB + x) * 4; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255; }; return { d, px }; };
const ton = (pal, t) => pal[Math.max(0, Math.min(pal.length - 1, Math.round(t * (pal.length - 1))))];
/* Łan z boku: dziewięć do dwunastu źdźbeł na metr, tylne ciemne, przednie jasne. Każde ma swoją wysokość, lekko się kładzie i zgina pod kłosem. */
const lan = ({ ile, pal, lisc, klos = null, zgiecie = 0, wys = [22, 31], s0 }) => (T, k) => {
  for (let i = 0; i < ile; i++) {
    const g = i / (ile - 1), h = wys[0] + (wys[1] - wys[0]) * los(i, k, s0), x0 = 1 + 30 * ((i * 0.618 + los(k, i, s0 + 1) * 0.12) % 1), poch = (los(i, k, s0 + 2) - 0.5) * 0.16; let x = x0;
    for (let y = 0; y < h; y++) { const u = y / h; x = x0 + poch * y + zgiecie * (los(i, k, s0 + 3) - 0.35) * u * u * u * 7; T.px(x, 31 - y, ton(pal, (0.1 + 0.4 * g + 0.4 * u) * (0.45 + 0.55 * Math.min(1, u * 1.6)))); }
    // liście: wąskie, odchodzą od źdźbła i opadają
    for (let q = 0; q < lisc; q++) { const y0 = h * (0.18 + 0.62 * (q + los(i, q, s0 + 4)) / lisc), b = (q + i) & 1 ? 1 : -1, dl = 3 + 5 * los(i, q, s0 + 5); for (let t = 0; t < dl; t += 0.5) { const u = t / dl; T.px(x0 + poch * y0 + b * t * 0.9, 31 - y0 - 2.6 * Math.sin(u * 2.6) + 1.8 * u * u, ton(pal, 0.2 + 0.4 * g + 0.4 * (1 - u))); } }
    if (klos) { const y1 = 31 - h, dl = klos.dl + (los(i, k, s0 + 6) * 2 | 0), b = zgiecie * (los(i, k, s0 + 3) - 0.35); for (let t = 0; t < dl; t++) { const kx = x + b * t * 0.35, ky = y1 + 2 - t + Math.max(0, b) * t * t * 0.05; const j = 0.16 + 0.42 * g + 0.2 * (t & 1); T.px(kx, ky, ton(klos.pal, j + 0.14)); if (t & 1 || t > dl - 2) T.px(kx + (t & 2 ? 1 : -1), ky, ton(klos.pal, j - 0.08)); } for (let t = 0; t < 3; t++) T.px(x + b * (dl + t) * 0.35 + (t & 1), y1 + 2 - dl - t, ton(klos.pal, 0.75)); }
  }
};
const lisc = (T, x, y, kat, dl, sz, pal, j, fala = 0) => { const c = Math.cos(kat), s = Math.sin(kat); for (let a = 0; a <= dl; a += 0.5) { const u = a / dl, w = sz * Math.sin(Math.min(1, u * 0.86 + 0.14) * Math.PI) ** 0.7 * (1 + fala * 0.18 * ((a | 0) % 3 - 1)); for (let b = -w; b <= w; b += 0.5) { const nerw = Math.abs(b) < 0.5 || Math.abs(Math.abs(b) - u * w * 0.8) < 0.3; T.px(x + c * a - s * b, y + s * a + c * b, ton(pal, j + (nerw ? 0.24 : 0) + 0.16 * (b < 0 ? 1 : -0.4) - 0.12 * (1 - u))); } } };
const KEPY = [], NR = {}; const kepa = (n, ile, f) => { NR[n] = [KEPY.length, ile]; for (let k = 0; k < ile; k++) KEPY.push([f, k]); };
kepa('zbozeM', 4, lan({ ile: 13, pal: P.zdzblo, lisc: 3, wys: [14, 31], s0: 10 }));
kepa('zbozeL', 5, lan({ ile: 13, pal: P.zdzblo, lisc: 3, klos: { pal: P.zdzblo, dl: 5 }, zgiecie: 0.2, wys: [21, 26], s0: 20 }));
kepa('zbozeZ', 5, lan({ ile: 13, pal: P.ruda, lisc: 2, klos: { pal: P.zloto, dl: 6 }, zgiecie: 0.8, wys: [20, 25], s0: 30 }));
kepa('zbozeK', 6, lan({ ile: 13, pal: P.sloma, lisc: 1, klos: { pal: P.zloto, dl: 6 }, zgiecie: 1.1, wys: [19, 25], s0: 40 }));
kepa('zbozeB', 4, lan({ ile: 9, pal: P.blade, lisc: 2, klos: { pal: P.blade, dl: 3 }, zgiecie: 0.2, wys: [15, 24], s0: 100 }));
kepa('zbozeKs', 4, lan({ ile: 8, pal: P.sloma, lisc: 1, klos: { pal: P.zloto, dl: 3 }, zgiecie: 0.5, wys: [15, 24], s0: 110 }));
kepa('sloma', 4, lan({ ile: 7, pal: P.sucha, lisc: 1, zgiecie: 1.8, wys: [12, 24], s0: 50 }));
kepa('podszycie', 4, lan({ ile: 15, pal: hex('1c1a10 2a2716 3a351d 4b4526'), lisc: 1, wys: [9, 31], s0: 90 }));
kepa('kapusta', 4, (T, k) => { for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.52 + 0.2 * (los(i, k, 60) - 0.5); lisc(T, 16, 30, a, 21 + 5 * los(i, k, 61), 6.4, P.kapusta, 0.3 + 0.2 * los(i, k, 62), 1); } lisc(T, 16, 31, -Math.PI / 2 + 0.3 * (los(k, 1, 63) - 0.5), 25, 7.4, P.kapusta, 0.52, 1); });
kepa('glowka', 2, (T, k) => { for (let y = 0; y < 22; y++) for (let x = 0; x < 24; x++) { const a = (x - 11.5) / 11.5, b = (y - 11) / 11, r = a * a + b * b; if (r > 1) continue; const zyla = Math.abs(((Math.atan2(a, 1.2 - b) * 5 + k) % 1 + 1) % 1 - 0.5) < 0.09; T.px(4 + x, 9 + y, ton(P.kapustaS, 0.75 - 0.75 * r + (zyla ? 0.22 : 0) - 0.18 * b)); } });
kepa('groch', 5, (T, k) => { for (let w = 0; w < 5; w++) { let x = 4 + 6 * w + 3 * (los(w, k, 70) - 0.5), a = 0; const h = 22 + 9 * los(w, k, 71); for (let y = 0; y < h; y++) { a += (los(y, w, k + 72) - 0.5) * 0.7; a *= 0.86; x += a * 0.6; T.px(x, 31 - y, ton(P.groch, 0.25)); if (y % 3 === 1) { const b = (y / 3 | 0) & 1 ? 1 : -1; lisc(T, x, 31 - y, b > 0 ? -0.5 : Math.PI + 0.5, 4.2, 1.7, P.groch, 0.3 + 0.4 * y / h); } if (y > 8 && los(y, w, k + 73) > 0.87) { T.px(x + 1, 30 - y, P.kwiat[2]); T.px(x + 2, 30 - y, P.kwiat[1]); T.px(x + 1, 29 - y, P.kwiat[3]); } } } });
kepa('grochD', 3, (T, k) => { for (let w = 0; w < 4; w++) { let x = 5 + 7 * w + 3 * (los(w, k, 80) - 0.5); const h = 13 + 15 * los(w, k, 81); for (let y = 0; y < h; y++) { x += (los(y, w, k + 82) - 0.5) * 0.8; T.px(x, 31 - y, ton(P.ruda, 0.3)); if (y % 4 === 1) { const b = (y >> 2) & 1 ? 1 : -1; for (let t = 0; t < 5; t++) { T.px(x + b * (1 + t * 0.35), 31 - y + t, ton(P.strak, 0.2 + 0.16 * t)); T.px(x + b * (2 + t * 0.35), 31 - y + t, ton(P.strak, 0.6)); } if (los(y, w, k + 84) > 0.45) lisc(T, x, 31 - y, b > 0 ? 0.6 : Math.PI - 0.6, 3, 1.1, P.sucha, 0.3 + 0.3 * los(y, w, 85)); } } } });
kepa('snop', 4, (T, k) => { // gęsta słoma snopa: źdźbła po dwa piksele, zwężone w pasie powrósłem, u dołu postrzępione
  for (let i = 0; i < 26; i++) { const g = los(i, k, 120), x0 = 1 + 30 * ((i * 0.618) % 1), dol = 3 * los(i, k, 121) * (i % 3 ? 1 : 0.3), gora = 31 - 5 * los(i, k, 122); for (let y = dol; y < gora; y++) { const pas = 1 - 0.34 * Math.exp(-(((y - 14) / 6) ** 2)), x = 16 + (x0 - 16) * pas, j = 0.22 + 0.5 * g + 0.16 * Math.min(1, y / 20) - (Math.abs(y - 14) < 4 ? 0.16 : 0); T.px(x, 31 - y, ton(P.sloma, j)); T.px(x + 1, 31 - y, ton(P.sloma, j + 0.18)); } }
  for (let x = 5; x < 27; x++) for (let y = 0; y < 3; y++) T.px(x, 16 + y + ((x + k * 3) % 5 === 0 ? 1 : 0), ton(P.sucha, 0.02 + 0.13 * ((x + y) % 3) + (y === 0 ? 0.14 : 0))); });

/* Tekstury: dokładamy je za listkami lasu (`od`: ile ich już jest). */
export function listki() { const w = new Uint8Array(KEPY.length * LB * LB * 4); KEPY.forEach(([f, k], i) => { const T = plotno(); f(T, k); let r = 0, g = 0, b = 0, n = 0; for (let q = 0; q < T.d.length; q += 4) if (T.d[q + 3]) { r += T.d[q]; g += T.d[q + 1]; b += T.d[q + 2]; n++; } for (let q = 0; q < T.d.length; q += 4) if (!T.d[q + 3]) { T.d[q] = r / n; T.d[q + 1] = g / n; T.d[q + 2] = b / n; } w.set(T.d, i * LB * LB * 4); }); return { dane: w, ile: KEPY.length }; }

// ikona do półki: ta sama tekstura, którą rośnie; konewka i sierp z kresek
let ikony = null; export function obrazekUprawy(k) { if (!ikony) { ikony = {}; for (const [n, t] of [['pszenica', 'zbozeK'], ['groch', 'groch'], ['kapusta', 'glowka']]) { const T = plotno(), [f, i] = KEPY[NR[t][0]]; f(T, i); const c = document.createElement('canvas'); c.width = c.height = LB; const g = c.getContext('2d'); g.fillStyle = '#46683f'; g.fillRect(0, 0, LB, LB); const o = document.createElement('canvas'); o.width = o.height = LB; o.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(T.d.buffer), LB, LB), 0, 0); g.drawImage(o, 0, 0); ikony[n] = `background:url(${c.toDataURL()}) center/100% 100%;image-rendering:pixelated`; }
    const s = (d, b) => `background:#33506a url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='${b}' stroke-width='1.500' stroke-linecap='round' stroke-linejoin='round'><path d='${d}'/></svg>`)}") center/70% 70% no-repeat`; ikony.podlej = s('M10 3c2.800 3.800 4.500 5.800 4.500 8.400a4.500 4.500 0 0 1-9 0C5.500 8.800 7.200 6.800 10 3z', '#a9d8f5'); ikony.zbierz = s('M3.500 17.500l4-4M7.500 13.500c4.500 1.500 9-1.500 9-6 0-2.500-1.500-4.500-4-5 1.500 4.500-.5 8-5 11z', '#f0dca0').replace('#33506a', '#5a4a2c'); } return ikony[k] || ''; }

// Jedna karta liści: osiem liczb dla `obraz.wzor`. (x, y, z) to jej stopa w metrach, `kat` kierunek szerokości, `poch` pochylenie.
const F1 = new Float32Array(1), U1 = new Uint32Array(F1.buffer), f1 = (v) => { F1[0] = v; return U1[0]; }, b8 = (v) => Math.max(-127, Math.min(127, Math.round(v))) & 255, u8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
const wpisz = (K, od, x, y, z, kat, pol, wys, n, jas, tn, gnie, poch = 0, cala = false) => { const [w0, ile] = NR[n], w = od + w0 + (los(x * 97 | 0, z * 89 | 0, n.length) * ile | 0), ux = Math.cos(kat), uz = Math.sin(kat), vx = -uz * poch, vz = ux * poch, vy = Math.sqrt(1 - poch * poch), h = wys / 2;
  K.push(f1(x + vx * h), f1(y + vy * h), f1(z + vz * h), (b8(ux * 127) | b8(0) << 8 | b8(uz * 127) << 16 | u8(pol * 100) << 24) >>> 0, (b8(vx * 127) | b8(vy * 127) << 8 | b8(vz * 127) << 16 | u8(h * 100) << 24) >>> 0,
    (b8(-uz * 40) | b8(112) << 8 | b8(ux * 40) << 16 | ((cala ? 0 : 128) | w) << 24) >>> 0, (u8(tn * 127) | u8(los(x * 31 | 0, z * 37 | 0) * 255) << 8 | u8(gnie * 255) << 16 | 128 << 24) >>> 0, u8(jas * 255)); };

/* Kłosy snopa: wiązka kart wokół rdzenia, rozchylona u góry i u dołu, spięta w pasie. (x, y, z): gdzie stoi, `od`: numer pierwszej tekstury upraw. */
export function klosySnopa(odm, od, x, y, z) { const K = [], l = (q, n) => los(odm + 1, q, n), wokol = (ile, r, f) => { for (let q = 0; q < ile; q++) { const a = (q + 0.6 * l(q, 30)) / ile * 6.2832; f(q, x + Math.cos(a) * r, z + Math.sin(a) * r, a + 1.5708); } };
  wokol(8, 0.13, (q, px, pz, a) => wpisz(K, od, px, y - 0.03, pz, a, 0.15, 0.72 + 0.04 * l(q, 31), 'snop', 0.62 - 0.07 * (q & 1), 0.95, 0.03, 0)); // trzon: osiem ścianek z gęstej słomy wokół rdzenia
  wokol(7, 0.19, (q, px, pz, a) => wpisz(K, od, px, y - 0.02, pz, a, 0.16, 0.36 + 0.06 * l(q, 32), 'sloma', 0.52, 0.9, 0.02, -0.3)); // stopa: rozstawiona, więc stoi sama
  wokol(12, 0.07, (q, px, pz, a) => wpisz(K, od, px, y + 0.42, pz, a, 0.17, 0.6 + 0.12 * l(q, 33), 'zbozeK', 0.66 - 0.08 * (q & 1), 1, 0.4, 0.16 + 0.24 * l(q, 34))); // kłosy: czupryna przewieszona na zewnątrz
  return Uint32Array.from(K); }

/* lista: rośliny z pnia (po 16 liczb), gatunki: [{ forma, dni: do dojrzenia }], grunt(x, z): wysokość ziemi w metrach, od: numer pierwszej tekstury.
   → wzór dla `obraz.wzor`: same karty, żadnych ścian. */
export function lanZPnia(lista, gatunki, grunt, od) {
  const K = [];
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const R = []; for (let i = 0; i < lista.length; i += 16) R.push(lista.subarray(i, i + 16));
  // gęstość: ile sąsiadek w metrze, żeby środek łanu był ciemniejszy niż brzeg
  const gest = new Map(), kl = (x, z) => (x >> 2) + ',' + (z >> 2); for (const r of R) gest.set(kl(r[2], r[4]), (gest.get(kl(r[2], r[4])) || 0) + r[5] / 1000);
  const karta = (x, y, z, kat, pol, wys, ...reszta) => { wpisz(K, od, x, y, z, kat, pol, wys, ...reszta);
    lo = [Math.min(lo[0], x - 0.7), Math.min(lo[1], y), Math.min(lo[2], z - 0.7)]; hi = [Math.max(hi[0], x + 0.7), Math.max(hi[1], y + wys), Math.max(hi[2], z + 0.7)]; };
  for (const [id, g, X, , Z, wzrost, , , wiek, wiednie, dojrzala, ziarno, , goraco, glod] of R) {
    const G = gatunki[g], x = (X + 0.5 + (los(id, 1) - 0.5) * 0.7) / 4, z = (Z + 0.5 + (los(id, 2) - 0.5) * 0.7) / 4, y = grunt(x, z), k0 = los(id, 3) * Math.PI, u = Math.min(wzrost / 1000, G.dni ? 0.06 + 0.94 * wiek / (G.dni * 0.62) : 1) /* pień liczy ciało kostkami po 25 cm, więc po tygodniu jest „w połowie”; oko widzi wiek */, tlok = Math.min(1, (gest.get(kl(X, Z)) || 0) / 8), brzeg = Math.min(1, [[-4, 0], [4, 0], [0, -4], [0, 4]].filter(([a, b]) => gest.get(kl(X + a, Z + b))).length / 4), jas = 0.62 - 0.2 * tlok * brzeg, ga = wiednie / 1000, gl = Math.min(1, (glod || 0) / 1000) /* kto nie ma co jeść, jest niski, rzadki i blady */, starzeje = G.dni ? wiek / G.dni : 0, pelny = dojrzala || starzeje > 0.86 ? Math.min(1, ziarno / 800) : 1 /* pusty kłos jest niski, rzadki i spłowiały: po tym widać, gdzie było z czego rosnąć */, chudy = gl > 0.4 || pelny < 0.3, tn = (0.82 + 0.2 * (los(id, 4) - 0.5)) * (goraco > 200 ? 0.45 : 1);
    if (!wzrost) continue; // ziarno jest pod ziemią
    if (G.forma === 'lan') { const H = 0.8 * Math.min(1, (0.16 + 0.84 * u) * (0.78 + 0.4 * los(id, 5))) * (0.82 + 0.18 * brzeg) * (1 - 0.35 * ga) * (1 - 0.42 * gl) * (0.62 + 0.38 * pelny), n = ga > 0.55 ? 'sloma' : dojrzala ? (chudy ? 'zbozeKs' : 'zbozeK') : chudy && u > 0.5 ? 'zbozeB' : u > 0.85 ? (ziarno > 250 || starzeje > 0.86 + 0.1 * los(id, 21) ? 'zbozeZ' : 'zbozeL') : 'zbozeM'; if (n !== 'sloma') for (let q = 0; q < (chudy ? 1 : 2); q++) karta(x + (los(id, q, 16) - 0.5) * 0.24, y - 0.04, z + (los(id, q, 17) - 0.5) * 0.24, k0 + 0.5 + q * 1.5, 0.26, Math.min(0.34, H * 0.5), 'podszycie', 0.34, dojrzala ? 0.9 : 0.75, 0.1); for (let q = 0; q < (chudy ? 2 : 3); q++) karta(x + (los(id, q, 6) - 0.5) * 0.2, y - 0.03, z + (los(id, q, 7) - 0.5) * 0.2, k0 + q * 1.05, 0.3, H * (0.92 + 0.14 * los(id, q, 8)), n, jas - 0.05 * q, tn, 0.9, (los(id, q, 9) - 0.5) * (0.18 + 0.7 * ga)); }
    else if (G.forma === 'glowa') { const s = 0.14 + 0.28 * u; if (u <= 0.6) for (let q = 0; q < 3; q++) karta(x + (los(id, q, 18) - 0.5) * 0.05, y - 0.01, z + (los(id, q, 19) - 0.5) * 0.05, k0 + 0.4 + q * 1.05, s * 0.4, s * 0.8, 'kapusta', jas + 0.05, tn, 0.1, (los(id, q, 20) - 0.5) * 0.5, true); /* młode liście w środku rozety: bez nich patrzyło się na gołą ziemię */ for (let q = 0; q < 6; q++) karta(x, y - 0.02, z, k0 + q * Math.PI / 3, s * 0.62, s * 1.15, 'kapusta', jas - 0.04 * (q & 1), tn, 0.12, 0.62 + 0.2 * los(id, q, 10) + 0.1 * ga, true); if (u > 0.6) for (let q = 0; q < 3; q++) karta(x, y + 0.02, z, k0 + q * 1.05, s * 0.5, s * 0.95, 'glowka', 0.7, tn, 0.02, 0, true); }
    else if (G.forma === 'krzak') { const H = (0.16 + 0.46 * u) * (dojrzala ? 0.72 : 1); for (let q = 0; q < 5; q++) karta(x + (los(id, q, 11) - 0.5) * 0.2, y - 0.03, z + (los(id, q, 12) - 0.5) * 0.2, k0 + q * 0.63, 0.2 + 0.1 * u, H * (0.72 + 0.34 * los(id, q, 13)), ga > 0.6 ? 'sloma' : dojrzala ? 'grochD' : 'groch', jas - 0.04 * q, tn, 0.45, (los(id, q, 14) - 0.5) * 0.26); }
  }
  if (!K.length) return null; const s = [0, 1, 2].map((a) => a === 1 ? lo[1] : (lo[a] + hi[a]) / 2);
  return { n: 0, k: 16, osiem: new Uint32Array(8), karty: Uint32Array.from(K), srodek: s, pudlo: [lo[0] - s[0], 0, lo[2] - s[2], hi[0] - s[0], hi[1] - s[1], hi[2] - s[2]] };
}
