// Te same tekstury w każdej grze (25 XII 2026, Opus czatu): `import { tekstury } from 'jaskinia/tekstury'`.
// Jozz, 25 XII, 03:14: „czegoś co pozwoli mi w oknie obok tej gry edytować textury”. Zestaw tekstur to żywa praca `tekstury/1`, tak jak mapa: edytor maluje, a każda gra,
// która go wzięła, ma piksel w następnej klatce. Kafel jest tekstem: wiersz to napis, piksel to jeden znak, znak to barwa z palety kafla. Człowiek maluje, agent czyta i pisze
// kafel bez obrazków (POST /api/praca/<id>/kafle/:deski/px/07), a dwie ręce na jednym kaflu sumują się wierszami.
//   { format: 'tekstury/1', bok: 32, kafle: [ { id: 'deski', nazwa: 'Deski', w: 32, h: 32, barwy: { a: '#7a4a22', … }, px: { '00': 'aab…', … '31' }, odmiana?: 'id wzoru',
//       warstwy?: [ { id: 'w1', n: 'Baza', px: { '00': 'aab…' }, moc?: 0–100, tryb?: 'mnoz' | 'ekran' | 'nakladka' | 'dodaj', ukryta?: 1 } ]   od spodu; kafel z warstwami nie ma `px`, a obraz składa się z nich
//       wys?, polysk?, swiatlo?: { '00': '0488…' }   mapy: na piksel cyfra 0–f: wypukłość (7: równo), połysk (0: mat) i świecenie (0: nie świeci) } ] }
//   `.` to piksel pusty (przezroczysty). Odmiana bierze barwy wzoru, a swoje dokłada; zmiana barwy we wzorze przemalowuje je wszystkie.
//   Warstwy, kształty, zaznaczenia, rampy barw: 'jaskinia/warsztat-tekstur' (twarz/warsztat-tekstur.mjs), to samo, czego używa okno „Tekstury”.
//   const T = await tekstury({ scena: p.stan.tekstury });     // na żywo i do czytania; odrzuca, gdy domu nie ma albo id jest złe
//   T.nr('deski')            numer warstwy (-1: nie ma); T.odmiany('deski') numery wzoru i jego odmian; T.odmiana('deski', x, y, z) zawsze ta sama w tym miejscu świata
//   T.warstwy                Uint8Array, RGBA, bok×bok, warstwa za warstwą; kafel większy niż bok zajmuje kilka kolejnych: T.nr('mur', 1, 0)
//   T.naZmiane((nry, inne) => …)   które warstwy się zmieniły; inne: true, gdy zmieniła się ich liczba albo kolejność (wtedy zbuduj tablicę od nowa)
//   T.patrze('deski')        na co celuje gracz: edytor obok podsuwa ten kafel
//   T.klatka('lawa')         numer warstwy klatki, która stoi w tej chwili, u każdego ta sama; tab.zegar() raz na klatkę obrazu rusza wszystko, co oblepione kaflem z klatkami
//   tablica(THREE, T)        gotowa DataArrayTexture dla three.js, sama idzie za zmianami; normalne(T.wys('deski'), 32, 32) z wypukłości
//   oblep(THREE, material, tab, { kafel: T.nr('deski') })   zwykły materiał three.js dostaje kafel bez UV: układa się po kształcie bryły, 32 piksele na metr; zwraca { kafel(nr), skala(x) }
export const FORMAT = 'tekstury/1', PUSTY = '.';
const ZNAKI = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&()*+,-/:;<=>?@[]^_`{|}~'; // bez kropki, cudzysłowu, apostrofu i ukośnika, które w JSON-ie kosztują albo coś znaczą
export const znak = (i) => (i < ZNAKI.length ? ZNAKI[i] : String.fromCharCode(0x4e00 + i - ZNAKI.length)); // ponad 89 barw: znaki, których żadna normalizacja nie sklei
export const klucz = (y) => String(y).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), hex2 = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
export const barwaZ = (r, g, b, a = 255) => '#' + hex2(r) + hex2(g) + hex2(b) + (a < 255 ? hex2(a) : '');
export function rgba(s) { const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(s)); if (!m) return [255, 0, 255, 255]; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255, m[2] ? parseInt(m[2], 16) : 255]; }
export const jasnosc = (s) => { const [r, g, b] = rgba(s); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/* ---------- kafel jako tekst ---------- */
export const kafel = (st, id) => (st && Array.isArray(st.kafle) ? st.kafle.find((k) => k && k.id === id) : null) || null;
export const bokZ = (st) => clamp(Math.round(+(st && st.bok) || 32), 4, 256);
export const NAJWIEKSZY = 1024; // bok kafla w pikselach. Do 27 XII 2026 było 256 i siedem z dwudziestu czterech modeli Jozza wchodziło bez części tekstur, choć nic poza tą liczbą nie stało na drodze
export const rozmiar = (st, k) => [clamp(Math.round(+k.w || bokZ(st)), 1, NAJWIEKSZY), clamp(Math.round(+k.h || bokZ(st)), 1, NAJWIEKSZY)];
// Stan pracy jest zamrożony i zmienia się kawałkami, więc paleta, której nikt nie ruszył, jest tym samym obiektem: oddaje się ją samą, a to, co z niej policzone, liczy się raz (27 XII 2026: przy teksturze 512 × 512
// z tysiącem barw każdy ruch pędzla rozkładał paletę i obraz od nowa i stawał na pół sekundy). Kto chce ją zmienić, robi swoją kopię
const zamrozony = (o) => !!o && Object.isFrozen(o), TABLICE = new WeakMap(), ZLOZONE = new WeakMap();
export function barwyKafla(st, k, gl = 0) { const wz = k.odmiana || k.klatkaZ, wzor = wz && gl < 3 ? kafel(st, wz) : null; if (!wzor && zamrozony(k.barwy)) return k.barwy; if (wzor && (!k.barwy || zamrozony(k.barwy))) { const p = barwyKafla(st, wzor, gl + 1); if (zamrozony(p)) { if (!k.barwy) return p; const o = ZLOZONE.get(k.barwy); if (o && o.p === p) return o.w; const w = Object.freeze({ ...p, ...k.barwy }); ZLOZONE.set(k.barwy, { p, w }); return w; } } return { ...(wzor ? barwyKafla(st, wzor, gl + 1) : {}), ...(k.barwy || {}) }; } // odmiana i klatka malują barwami wzoru
export const TRYBY = { zwykla: (a, b) => b, mnoz: (a, b) => (a * b) / 255, ekran: (a, b) => 255 - ((255 - a) * (255 - b)) / 255, nakladka: (a, b) => (a < 128 ? (2 * a * b) / 255 : 255 - (2 * (255 - a) * (255 - b)) / 255), dodaj: (a, b) => Math.min(255, a + b) };
export const warstwyKafla = (k) => (Array.isArray(k.warstwy) && k.warstwy.length ? k.warstwy : [{ id: '', px: k.px || {} }]);
// znak → barwa jako jedna liczba (bajty r, g, b, a po kolei); 0 to „nic tu nie leży”
const LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
function tablicaBarw(pal) { const jest = TABLICE.get(pal); if (jest) return jest; const t = new Uint32Array(65536); for (const z in pal) { const [r, g, b, a] = rgba(pal[z]); t[z.charCodeAt(0)] = (LE ? (a << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | a) >>> 0; } if (zamrozony(pal)) TABLICE.set(pal, t); return t; }
export function piksele(st, k, warstwy = warstwyKafla(k)) { // RGBA kafla; z warstw od spodu
  const [w, h] = rozmiar(st, k), out = new Uint8Array(w * h * 4), o32 = new Uint32Array(out.buffer), tab = tablicaBarw(barwyKafla(st, k)), c = new Uint8Array(4), c1 = new Uint32Array(c.buffer); let pusto = true;
  for (const l of warstwy) {
    if (!l || l.ukryta) continue; const moc = clamp(l.moc == null ? 100 : +l.moc || 0, 0, 100) / 100, f = Object.hasOwn(TRYBY, l.tryb || '') ? TRYBY[l.tryb] : null; if (!moc) continue;
    const px = l.px || {}; if (moc === 1 && pusto) { pusto = false; for (let y = 0; y < h; y++) { const t = String(px[klucz(y)] || ''), n = Math.min(w, t.length), od = y * w; for (let x = 0; x < n; x++) o32[od + x] = tab[t.charCodeAt(x)]; } continue; } // na pustym barwa leży, jaka jest
    pusto = false; for (let y = 0; y < h; y++) { const t = String(px[klucz(y)] || ''), n = Math.min(w, t.length); for (let x = 0; x < n; x++) {
      const v = tab[t.charCodeAt(x)]; if (!v) continue; c1[0] = v; const i = (y * w + x) * 4, a = moc * c[3] / 255, d = out[i + 3] / 255; if (a >= 1 && (!f || !d)) { out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; continue; }
      const o = a + d * (1 - a); if (o <= 0) continue; for (let j = 0; j < 3; j++) { const zr = f && d ? c[j] * (1 - d) + f(out[i + j], c[j]) * d : c[j]; out[i + j] = Math.round((zr * a + out[i + j] * d * (1 - a)) / o); } out[i + 3] = Math.round(o * 255); // jak w każdym edytorze z warstwami: na przezroczystym barwa zostaje sobą
    } }
  }
  return out;
}
// Barwa to jeden znak, a znaków jest skończona liczba (do 35 tysięcy: dalej leżą połówki par, które przepadają przy zapisie; Neon): zdjęcie na teksturze potrafi mieć ich pół miliona i powyżej 45 tysięcy różne barwy dostawały ten sam znak. Ponad NAJWIECEJ_BARW skala robi się więc odrobinę
// grubsza, aż się zmieszczą (`krok` 2 to różnica o jeden na 255). W pliku modelu zostają prawdziwe barwy wszędzie, gdzie nikt nie malował: `zWlasnymi` oddaje im to, co leżało w oryginale
export const NAJWIECEJ_BARW = 16000;
export function mniejBarw(dane, ile = NAJWIECEJ_BARW) {
  for (let krok = 1; ; krok *= 2) {
    const d = new Uint8ClampedArray(dane), u = new Uint32Array(d.buffer), jest = new Set(); if (krok > 1) { const t = Uint8ClampedArray.from({ length: 256 }, (_, v) => Math.round(v / krok) * krok); for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; d[i] = t[d[i]]; d[i + 1] = t[d[i + 1]]; d[i + 2] = t[d[i + 2]]; d[i + 3] = t[d[i + 3]] || 1; } }
    for (let i = 0; i < u.length && jest.size <= ile; i++) if (d[i * 4 + 3]) jest.add(u[i]); if (jest.size <= ile) return { d, krok };
  }
}
export function zWlasnymi(d, byl) { const { d: gr, krok } = mniejBarw(byl); if (krok === 1 || d.length !== byl.length) return d; const a = new Uint8ClampedArray(d), x = new Uint32Array(a.buffer), y = new Uint32Array(gr.buffer), z = new Uint32Array(new Uint8ClampedArray(byl).buffer); for (let i = 0; i < x.length; i++) if (x[i] === y[i]) x[i] = z[i]; return a; }
// z obrazka: barwy od najciemniejszej, więc „a” to zawsze najciemniejsza, a sąsiednie litery to sąsiednie odcienie
export function kafelZ(dane, w, h, { id, nazwa, barwy: znane = {}, wynik = {} }) { // wynik.krok: o ile zgrubiała skala (1: wcale)
  const caly = new Uint8ClampedArray(w * h * 4); caly.set(ArrayBuffer.isView(dane) ? dane.subarray(0, caly.length) : Array.from(dane).slice(0, caly.length)); const { d, krok } = mniejBarw(caly, Math.max(256, Math.min(NAJWIECEJ_BARW, 35000 - Object.keys(znane).length))), u = new Uint32Array(d.buffer), ile = new Map(); // barwa jako liczba → jej zapis
  wynik.krok = krok;
  for (let i = 0; i < u.length; i++) if (d[i * 4 + 3] && !ile.has(u[i])) ile.set(u[i], barwaZ(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]));
  const mam = new Set(Object.values(znane)), nowe = [...ile.values()].filter((b) => !mam.has(b)).map((b) => [b, jasnosc(b)]).sort((a, b) => a[1] - b[1]), barwy = {}, na = new Map(Object.entries(znane).map(([z, b]) => [b, z])); let n = 0;
  for (const [b] of nowe) { while (znak(n) in znane) n++; barwy[znak(n)] = b; na.set(b, znak(n)); n++; }
  const zn = new Map([...ile].map(([v, b]) => [v, na.get(b)])), px = {}; for (let y = 0; y < h; y++) { let t = ''; for (let x = 0; x < w; x++) { const i = y * w + x; t += d[i * 4 + 3] ? zn.get(u[i]) : PUSTY; } px[klucz(y)] = t; }
  return { id, nazwa, w, h, barwy, px };
}
export const wiersz = (st, k, y, l = warstwyKafla(k)[0]) => { const [w] = rozmiar(st, k); return String((l.px || {})[klucz(y)] || '').padEnd(w, PUSTY).slice(0, w); }; // warstwy `l`, a bez niej spodu
// zmiana w s z p.zmien: piksele [[x, y, znak], …]; współrzędne poza kaflem zawijają się, więc pędzel przechodzi przez szew
export function maluj(s, id, pkt, naWarstwie = null) { // bez warstwy: na wierzchniej
  const k = kafel(s, id); if (!k) return 0; const l = Array.isArray(k.warstwy) && k.warstwy.length ? k.warstwy.find((q) => q.id === naWarstwie) || k.warstwy.at(-1) : k, [w, h] = rozmiar(s, k), rz = new Map(); let ile = 0;
  for (const [x0, y0, z] of pkt) { const x = ((x0 % w) + w) % w, y = ((y0 % h) + h) % h; if (!rz.has(y)) rz.set(y, [...wiersz(s, k, y, l)]); const r = rz.get(y); if (r[x] !== z) { r[x] = z; ile++; } if (l.zywa) { const m = (l.zywa.maska ||= {}), t = String(m[klucz(y)] || '').padEnd(w, '.'), c = z === PUSTY ? '0' : '1'; if (t[x] !== c) { m[klucz(y)] = t.slice(0, x) + c + t.slice(x + 1); ile++; } } } // na żywej warstwie ('jaskinia/zywe-warstwy') ręka mówi „tu tak” albo „tu nie”
  if (ile) { l.px = l.px || {}; for (const [y, r] of rz) { const t = r.join(''); if (l.px[klucz(y)] !== t) l.px[klucz(y)] = t; } }
  return ile;
}
// barwa → jej znak w tym kaflu; gdy jej nie ma, dostaje nowy
const OSTATNI = new Map(), podZnakiem = (s, k, z, gl = 0) => { const b = k.barwy && k.barwy[z]; if (b !== undefined) return String(b).toLowerCase(); const w = (k.odmiana || k.klatkaZ) && gl < 3 ? kafel(s, k.odmiana || k.klatkaZ) : null; return w ? podZnakiem(s, w, z, gl + 1) : undefined; }; // pędzel pyta o tę samą barwę przy każdym ruchu: najpierw sprawdza znak, który dostała ostatnio
export function znakBarwy(s, id, barwa) { const k0 = kafel(s, id), b0 = barwa.toLowerCase(), kl = id + '|' + b0, byl = OSTATNI.get(kl); if (byl !== undefined && podZnakiem(s, k0, byl) === b0) return byl; const daj = (z) => { if (OSTATNI.size > 400) OSTATNI.clear(); OSTATNI.set(kl, z); return z; };
  const k = (k0.klatkaZ && kafel(s, k0.klatkaZ)) || k0, pal = barwyKafla(s, k0), jest = Object.entries(pal).find(([, b]) => b.toLowerCase() === b0); if (jest) return daj(jest[0]); let n = 0; while (znak(n) in pal) n++; k.barwy = { ...(k.barwy || {}), [znak(n)]: b0 }; return daj(znak(n)); }
export const odcienie = (st, k) => Object.entries(barwyKafla(st, k)).sort((a, b) => jasnosc(a[1]) - jasnosc(b[1])); // [[znak, barwa], …] od najciemniejszej

/* ---------- wypukłość ---------- */
// mapy: ta sama siatka pikseli, zamiast barwy cyfra 0–f; SPOKOJ to wartość tam, gdzie nikt nic nie namalował
export const MAPY = { wys: 'Relief', polysk: 'Połysk', swiatlo: 'Światło' }, SPOKOJ = { wys: 7, polysk: 0, swiatlo: 0 };
export function mapa(st, k, m) { if (!k || !k[m]) return null; const [w, h] = rozmiar(st, k), o = new Uint8Array(w * h); for (let y = 0; y < h; y++) { const t = String(k[m][klucz(y)] || ''); for (let x = 0; x < w; x++) { const v = parseInt(t[x], 16); o[y * w + x] = Number.isNaN(v) ? SPOKOJ[m] : v; } } return o; }
export const wypuklosc = (st, k) => mapa(st, k, 'wys');
// wysokości 0–15 → normalne RGBA; brzegi zawinięte, bo kafel się powtarza
export function normalne(wys, w, h, sila = 0.35) {
  const out = new Uint8Array(w * h * 4), q = (x, y) => wys[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const nx = (q(x - 1, y) - q(x + 1, y)) * sila, ny = (q(x, y + 1) - q(x, y - 1)) * sila, d = 1 / Math.hypot(nx, ny, 1), i = (y * w + x) * 4; out[i] = (nx * d * 0.5 + 0.5) * 255; out[i + 1] = (ny * d * 0.5 + 0.5) * 255; out[i + 2] = (d * 0.5 + 0.5) * 255; out[i + 3] = 255; }
  return out;
}

// cechy kafla dla karty graficznej, cztery w jednym: normalna (r, g), połysk (b), świecenie (a); kafel bez map jest równy, matowy i ciemny
export function cechy(st, k) {
  const [w, h] = rozmiar(st, k), o = new Uint8Array(w * h * 4), wy = mapa(st, k, 'wys'), p = mapa(st, k, 'polysk'), s = mapa(st, k, 'swiatlo'), n = wy && normalne(wy, w, h);
  for (let i = 0; i < w * h; i++) { o[i * 4] = n ? n[i * 4] : 128; o[i * 4 + 1] = n ? n[i * 4 + 1] : 128; o[i * 4 + 2] = p ? p[i] * 17 : 0; o[i * 4 + 3] = s ? s[i] * 17 : 0; } return o;
}

// kto trzyma barwę `z` tego kafla (on sam, pierwsza klatka albo wzór odmiany) i kto maluje barwami kafla `id`: odmiany, klatki i on sam
const wyzej = (st, k) => (k.klatkaZ || k.odmiana ? kafel(st, k.klatkaZ || k.odmiana) : null), droga = (st, k) => { const l = []; for (let q = k; q && l.length < 4; q = wyzej(st, q)) l.push(q); return l; };
export const czyjaBarwa = (st, k, z) => droga(st, k).find((q) => q.barwy && z in q.barwy) || k;
export const malujaBarwami = (st, id) => ((st && st.kafle) || []).filter((k) => k && droga(st, k).some((q) => q.id === id));

/* ---------- klatki ----------
   Ruch to kilka kafli po kolei: pierwsza klatka to sam kafel, następne mają `klatkaZ` z jego id, stoją za nim w tej kolejności, biorą jego barwy i maluje się je tak samo.
   `tempo` na pierwszym: ile milisekund trwa takt. Klatka stoi jeden takt albo tyle, ile mówi jej `trwa`. `ruch` na pierwszym: 'wahadlo' (tam i z powrotem) albo 'wstecz', bez niego w koło */
export const TEMPO = 120, pierwszaZ = (st, id) => { const k = kafel(st, id); return k && k.klatkaZ && kafel(st, k.klatkaZ) ? k.klatkaZ : id; };
export const klatkiZ = (st, id) => { const w = pierwszaZ(st, id); return kafel(st, w) ? [w, ...st.kafle.filter((k) => k && k.klatkaZ === w).map((k) => k.id)] : []; };
export const tempoZ = (st, id) => clamp(Math.round(+(kafel(st, pierwszaZ(st, id)) || {}).tempo || TEMPO), 20, 5000);
export const trwaZ = (k) => clamp(Math.round(+(k && k.trwa) || 1), 1, 100);
export function taktyZ(st, id) { // która klatka stoi w kolejnych taktach całego ruchu
  const l = klatkiZ(st, id), r = l.length > 1 ? kafel(st, l[0]).ruch : ''; return (r === 'wstecz' ? l.slice().reverse() : r === 'wahadlo' ? [...l, ...l.slice(1, -1).reverse()] : l).flatMap((i) => Array(trwaZ(kafel(st, i))).fill(i));
}
const TAKTY = new WeakMap(), takty = (st, id) => { if (!st || !Object.isFrozen(st)) return taktyZ(st, id); let m = TAKTY.get(st), t; if (!m) TAKTY.set(st, m = new Map()); t = m.get(id); if (!t) m.set(id, t = taktyZ(st, id)); return t; }; // gra pyta o to przy każdym obrazie, a stan z pracy jest zamrożony
export const klatkaW = (st, id, ms) => { const t = takty(st, id); return t.length > 1 ? t[Math.floor(Math.max(0, ms) / tempoZ(st, id)) % t.length] : id; };
// czasy klatek z pliku (ms) → wspólny takt i ile taktów stoi każda
export function taktZ(czasy) {
  const c = czasy.map((x) => clamp(Math.round((+x || 100) / 10) * 10, 20, 60000)), nwd = (a, b) => (b ? nwd(b, a % b) : a); let t = c.reduce(nwd); if (t < 20) t = 20; const naj = Math.max(...c); if (naj / t > 100) t = naj / 100; t = Math.min(5000, Math.round(t)); return { tempo: t, trwa: c.map((x) => clamp(Math.round(x / t), 1, 100)) };
}

/* ---------- odmiany ---------- */
export const odmianyZ = (st, id) => { const p = pierwszaZ(st, id), w = (kafel(st, p) || {}).odmiana || p; return ((st && st.kafle) || []).filter((k) => k && (k.id === w || k.odmiana === w)).map((k) => k.id); }; // bez klatek: te mają swoje klatkiZ
// ta sama odmiana w tym samym miejscu świata, na każdym komputerze; współrzędne całkowite, także ujemne
export const los3 = (x, y, z = 0) => { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647 ^ 0x5bd1e995)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/* ---------- dla gry ---------- */
// Sam układ warstw, bez domu: z tego żyje `tekstury()` i test w Node
export function warstwyZ(st) {
  const bok = bokZ(st), spis = [], od = new Map(); let n = 0;
  for (const k of (st && st.kafle) || []) { if (!k || typeof k.id !== 'string' || od.has(k.id)) continue; const [w, h] = rozmiar(st, k), a = Math.max(1, Math.ceil(w / bok)), b = Math.max(1, Math.ceil(h / bok)); od.set(k.id, { n, a, b, w, h }); spis.push(k.id); n += a * b; }
  return { bok, spis, od, ile: n };
}
export function wpisz(st, uklad, id, warstwy, czym = piksele) { // kafel do swoich warstw; oddaje ich numery
  const o = uklad.od.get(id), k = kafel(st, id), { bok } = uklad; if (!o || !k) return []; const px = czym(st, k), nry = [];
  for (let j = 0; j < o.b; j++) for (let i = 0; i < o.a; i++) { const nr = o.n + j * o.a + i, cel = nr * bok * bok * 4; nry.push(nr); warstwy.fill(0, cel, cel + bok * bok * 4); for (let y = 0; y < bok && j * bok + y < o.h; y++) { const z = ((j * bok + y) * o.w + i * bok) * 4, ilu = Math.min(bok, o.w - i * bok) * 4; warstwy.set(px.subarray(z, z + ilu), cel + y * bok * 4); } }
  return nry;
}
export async function tekstury({ scena, jk = globalThis.jk } = {}) {
  if (!jk || !jk.praca) throw new Error('tekstury: poza Jaskinią ich nie ma');
  const praca = await jk.praca({ scena, czyta: [FORMAT] }), sluchaja = new Set(); let uklad = warstwyZ(praca.stan), warstwy = new Uint8Array(uklad.ile * uklad.bok ** 2 * 4), slady = new Map();
  let cech = null; const cechyWez = () => { cech = new Uint8Array(uklad.ile * uklad.bok ** 2 * 4); for (const id of uklad.spis) wpisz(praca.stan, uklad, id, cech, cechy); return cech; };
  const slad = (st, k) => JSON.stringify([barwyKafla(st, k), k.px, k.warstwy, k.w, k.h, k.wys, k.polysk, k.swiatlo]), ksztalt = (u) => JSON.stringify([u.bok, [...u.od]]);
  const wez = () => {
    const st = praca.stan, nowy = warstwyZ(st), inne = ksztalt(nowy) !== ksztalt(uklad); if (inne) { uklad = nowy; warstwy = new Uint8Array(uklad.ile * uklad.bok ** 2 * 4); slady = new Map(); if (cech) cech = new Uint8Array(warstwy.length); }
    const nry = []; for (const id of uklad.spis) { const s = slad(st, kafel(st, id)); if (slady.get(id) === s) continue; slady.set(id, s); nry.push(...wpisz(st, uklad, id, warstwy)); if (cech) wpisz(st, uklad, id, cech, cechy); }
    return { nry, inne };
  };
  wez(); praca.na((_s, info) => { if (info && info.start) return; const { nry, inne } = wez(); if (nry.length || inne) for (const f of sluchaja) f(nry, inne); });
  const nr = (id, i = 0, j = 0) => { const o = uklad.od.get(id); return o ? o.n + (((j % o.b) + o.b) % o.b) * o.a + (((i % o.a) + o.a) % o.a) : -1; };
  let patrzy = null; const teraz = () => (praca.teraz ? praca.teraz() : Date.now()), klatka = (id, ms = teraz()) => nr(klatkaW(praca.stan, id, ms)); let odNr = null, zUkladu = null;
  // numer warstwy, którą ktoś oblepił → warstwa klatki, która stoi teraz; kafel bez klatek oddaje siebie
  const ruch = (n, ms = teraz()) => { if (zUkladu !== uklad) { zUkladu = uklad; odNr = new Map(uklad.spis.map((id) => [uklad.od.get(id).n, id])); } const id = odNr.get(n); return id === undefined ? n : klatka(id, ms); };
  return {
    praca, nr, klatka, ruch, get bok() { return uklad.bok; }, get ile() { return uklad.ile; }, get spis() { return uklad.spis; }, get warstwy() { return warstwy; }, get cechy() { return cech || cechyWez(); }, // cechy liczą się dopiero, gdy ktoś o nie zapyta
    odmiany: (id) => odmianyZ(praca.stan, id).map((x) => nr(x)), odmiana: (id, x, y, z) => { const l = odmianyZ(praca.stan, id); return nr(l[Math.floor(los3(x, y, z) * l.length)] || id); },
    wys: (id) => wypuklosc(praca.stan, kafel(praca.stan, id)), naZmiane: (f) => { sluchaja.add(f); return () => sluchaja.delete(f); },
    patrze: (id) => { if (id === patrzy) return; patrzy = id; praca.tu({ kafel: id || null, gra: true }); }, zamknij: () => { sluchaja.clear(); if (praca.zamknij) praca.zamknij(); },
  };
}
// three.js: ostre piksele z bliska, spokojne z daleka; zmieniona warstwa idzie na kartę sama, nie cała tablica
export function tablica(THREE, T, { naNowa } = {}) {
  const jedna = (dane, sRGB) => { const t = new THREE.DataArrayTexture(new Uint8Array(dane), T.bok, T.bok, Math.max(1, T.ile)); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (sRGB) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  const o = { tekstura: jedna(T.warstwy, true), cechy: jedna(T.cechy, false) }; // cechy: normalna, połysk i świecenie, tak jak oddaje je cechy() wyżej
  o.zegar = (ms) => { if (T.ruch) for (const u of o.materialy || []) { const n = T.ruch(u.nr, ms); if (u.tkW.value !== n) u.tkW.value = n; } };
  o.zamknij = T.naZmiane((nry, inne) => {
    if (inne) { o.tekstura.dispose(); o.cechy.dispose(); o.tekstura = jedna(T.warstwy, true); o.cechy = jedna(T.cechy, false); for (const u of o.materialy || []) { u.tkT.value = o.tekstura; u.tkC.value = o.cechy; } if (naNowa) naNowa(o.tekstura, o.cechy); return; }
    const n = T.bok * T.bok * 4; for (const [t, dane] of [[o.tekstura, T.warstwy], [o.cechy, T.cechy]]) { const d = t.image.data; for (const nr of nry) { d.set(dane.subarray(nr * n, nr * n + n), nr * n); if (t.addLayerUpdate) t.addLayerUpdate(nr); } t.needsUpdate = true; }
  });
  return o;
}
// Kafel na zwykłym materiale three.js, bez UV: ściana bierze go z tej strony, w którą patrzy, w układzie samej bryły, więc deska jedzie z pokładem, a nie pływa po świecie.
// `centroid`: bez tego na krawędzi klocka wygładzanie czytało piksel z drugiej strony kafla i rysowało jasną nitkę.
// Barwa materiału zostaje jako odcień (biała: kafel taki, jaki jest); światło, cień i mgła działają jak dotąd, a wypukłość, połysk i świecenie kafla wchodzą w nie same.
export const naBryle = 'vec2 tkUV(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? vec2(-sign(n.x) * p.z, -p.y) : vec2(sign(n.z) * p.x, -p.y); }';
export const naBryleJs = (p, n) => { const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z); return y > x && y > z ? [p.x, p.z] : x > z ? [-Math.sign(n.x) * p.z, -p.y] : [Math.sign(n.z) * p.x, -p.y]; }; // to samo dla ręki, która maluje po bryle
export function oblep(THREE, material, tab, { kafel: nr = 0, skala = 1, naMetr = 32 } = {}) {
  const bok = () => tab.tekstura.image.width || 32, u = { tkT: { value: tab.tekstura }, tkC: { value: tab.cechy }, tkW: { value: nr }, tkG: { value: (naMetr * skala) / bok() } }; let sk = skala; Object.defineProperty(u, 'nr', { value: nr, writable: true }); // którą warstwę wziął: zegar chodzi od niej po klatkach
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); const po = (gdzie, co) => { s.fragmentShader = s.fragmentShader.replace(gdzie, gdzie + '\n' + co); };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\ncentroid varying vec3 tkP;\nvarying vec3 tkN;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntkP = position;\ntkN = normal;');
    po('#include <common>', 'precision highp sampler2DArray;\nuniform sampler2DArray tkT;\nuniform sampler2DArray tkC;\nuniform float tkW;\nuniform float tkG;\ncentroid varying vec3 tkP;\nvarying vec3 tkN;\nvec4 tkM;\nvec2 tkQ;\n' + naBryle);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ntkQ = tkUV(tkP, tkN) * tkG;\ntkM = texture(tkC, vec3(tkQ, tkW));\ndiffuseColor *= texture(tkT, vec3(tkQ, tkW));');
    po('#include <roughnessmap_fragment>', 'roughnessFactor *= 1.0 - 0.94 * tkM.b;');
    po('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * tkM.a * 3.0;');
    if (s.fragmentShader.includes('vViewPosition')) po('#include <normal_fragment_maps>', '{ vec2 m = tkM.rg * 2.0 - 1.0; if (dot(m, m) > 0.0002) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), a = cross(q1, normal), b = cross(normal, q0); vec2 s0 = dFdx(tkQ), s1 = dFdy(tkQ); vec3 T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max(dot(T, T), dot(B, B)); d = d == 0.0 ? 0.0 : inversesqrt(d); normal = normalize(T * d * m.x - B * d * m.y + normal * sqrt(max(0.0, 1.0 - dot(m, m)))); } }');
  };
  material.customProgramCacheKey = () => 'jaskinia-kafel-2'; material.needsUpdate = true; tab.materialy = (tab.materialy || new Set()).add(u);
  return { kafel: (n) => { u.nr = u.tkW.value = n; }, skala: (x) => { sk = x; u.tkG.value = (naMetr * sk) / bok(); }, zdejmij: () => tab.materialy.delete(u) };
}
