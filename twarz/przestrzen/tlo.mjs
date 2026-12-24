// Tło Startu (24 XII 2026, Opus czatu). Jego słowa z tego dnia, 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach”.
// Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-tlo.test.mjs, ręka: proby/reka/start-tlo.cjs.
//
// Tło należy do układu (`regula.tlo`), więc każdy pulpit ma własne i wraca z nim. Kształt: {r: 'wzor', w} | {r: 'barwa', b} | {r: 'okno'} | {r: 'gra', repo} | {r: 'rzecz', id},
// a przy każdym `p` = przygaszenie 0–0,85. Mozaika przykrywa je całe, więc widać je tylko tam, gdzie jest po co: na pulpicie i w połowie drogi.
// „Za oknem” rysuje się samo i jest prawdziwe: wschód i zachód słońca z daty, faza księżyca, śnieg zimą. Raz na kwadrans jedna klatka, bez ruchu, więc nic nie kosztuje.

const tnij = (v, a, b) => Math.max(a, Math.min(b, v)), mies = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
export const WZORY_TLA = Object.freeze([['kropki', 'Kropki'], ['kratka', 'Kratka'], ['gladkie', 'Gładkie']]); // kropki to brak wpisu: tak pulpit wygląda sam z siebie
// nazwa, kąt, [jasny motyw], [ciemny motyw]
export const BARWY_TLA = Object.freeze([
  ['Papier', 180, ['#f4f0e7', '#e5ddcd'], ['#25221c', '#191713']], ['Mgła', 180, ['#e4eaf1', '#ccd6e3'], ['#1d232c', '#13181f']], ['Mech', 180, ['#dde7d5', '#b5c8ab'], ['#1e281d', '#121a12']],
  ['Morze', 180, ['#d2e6ec', '#97bfd0'], ['#13262f', '#0b171d']], ['Wrzos', 180, ['#e9e1f0', '#c6b3d9'], ['#241d2e', '#16111d']], ['Glina', 180, ['#f2e0d4', '#dcb197'], ['#2d2019', '#1c1310']],
  ['Zmierzch', 165, ['#f6cda8', '#8a7bb0'], ['#40293a', '#151a30']], ['Noc', 180, ['#2e3757', '#10152c'], ['#1b2140', '#090c1c']]]);
export const PRZYGASZENIE_MAX = 0.85;
export function czysteTlo(x) {
  if (!x || typeof x !== 'object') return null; const p = Number.isFinite(x.p) && x.p > 0 ? { p: Math.round(tnij(x.p, 0, PRZYGASZENIE_MAX) * 100) / 100 } : {};
  if (x.r === 'wzor') return WZORY_TLA.some(([w]) => w === x.w) && x.w !== 'kropki' ? { r: 'wzor', w: x.w } : null;
  if (x.r === 'barwa') return Number.isInteger(x.b) && BARWY_TLA[x.b] ? { r: 'barwa', b: x.b, ...p } : null;
  if (x.r === 'okno') return { r: 'okno', ...p };
  if (x.r === 'gra') return typeof x.repo === 'string' && x.repo && x.repo.length <= 120 ? { r: 'gra', repo: x.repo, ...p } : null;
  if (x.r === 'rzecz') return typeof x.id === 'string' && /^[0-9a-hjkmnp-tv-z]{26}$/.test(x.id) ? { r: 'rzecz', id: x.id, ...p } : null;
  return null;
}
export const toSamoTlo = (a, b) => { const z = (x) => { const c = czysteTlo(x); if (!c) return ''; const { p: _p, ...k } = c; return JSON.stringify(k); }; return z(a) === z(b); };

// --- za oknem: niebo z prawdziwej daty -------------------------------------------------------------------------------
const dzienRoku = (d) => Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
// godziny zegara dla 52° N (Polska); południe słoneczne ok. 11:36, latem godzinę później, bo zegar jest przestawiony
export function slonce(d) {
  const n = dzienRoku(d), dekl = -23.44 * Math.cos((TAU / 365) * (n + 10)) * Math.PI / 180, fi = 52 * Math.PI / 180, B = (TAU / 364) * (n - 81), eot = (9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)) / 60;
  const latem = Math.max(0, new Date(d.getFullYear(), 0, 1).getTimezoneOffset() - d.getTimezoneOffset()) / 60, pol = 11.6 - eot + latem;
  const c = tnij((Math.sin(-0.833 * Math.PI / 180) - Math.sin(fi) * Math.sin(dekl)) / (Math.cos(fi) * Math.cos(dekl)), -1, 1), pol2 = (Math.acos(c) * 12) / Math.PI;
  return { wschod: pol - pol2, zachod: pol + pol2, poludnie: pol };
}
export const ksiezyc = (d) => { const k = ((d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1; return k < 0 ? k + 1 : k; }; // 0 nów, 0,5 pełnia
const NIEBO = (s) => [[-3, [7, 10, 30], [19, 24, 58]], [s.wschod - 1.4, [12, 17, 46], [38, 42, 86]], [s.wschod - 0.2, [70, 78, 132], [232, 150, 118]], [s.wschod + 0.9, [142, 176, 214], [246, 222, 196]], [s.poludnie, [132, 176, 220], [222, 233, 242]],
  [s.zachod - 1.1, [128, 160, 204], [244, 218, 178]], [s.zachod, [84, 84, 146], [240, 138, 88]], [s.zachod + 0.8, [30, 32, 82], [122, 74, 116]], [s.zachod + 1.8, [10, 14, 40], [28, 32, 74]], [27, [7, 10, 30], [19, 24, 58]]];
const barwaNieba = (s, h) => { const N = NIEBO(s); let i = 0; while (i < N.length - 2 && N[i + 1][0] <= h) i++; const [a, b] = [N[i], N[i + 1]], k = tnij((h - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2].map((q) => a[q].map((x, j) => mies(x, b[q][j], k))); };
export const ileNocy = (s, h) => (h < s.wschod - 1.4 || h > s.zachod + 1.6 ? 1 : h < s.wschod + 0.4 ? 1 - (h - s.wschod + 1.4) / 1.8 : h > s.zachod - 0.4 ? (h - s.zachod + 0.4) / 2 : 0);
// ziemia przez rok: [miesiąc, dalekie góry, bliskie góry, łąka, drzewa, dach]
const PORY = [[0, [176, 190, 214], [214, 224, 238], [240, 244, 250], [38, 66, 58], [248, 250, 253]], [1.6, [172, 186, 208], [206, 216, 228], [232, 236, 240], [40, 68, 56], [240, 243, 246]], [2.8, [150, 166, 178], [150, 166, 138], [168, 178, 130], [46, 78, 54], [146, 84, 62]], [4.3, [132, 160, 172], [118, 158, 112], [140, 184, 104], [44, 96, 60], [162, 78, 58]],
  [6.8, [128, 156, 170], [106, 144, 98], [130, 166, 88], [36, 84, 52], [160, 76, 56]], [8.8, [140, 156, 166], [150, 144, 92], [186, 164, 88], [84, 88, 44], [156, 74, 54]], [10, [150, 158, 170], [156, 134, 92], [170, 142, 90], [96, 80, 44], [146, 76, 58]], [10.9, [160, 172, 190], [178, 184, 188], [198, 198, 188], [50, 70, 54], [190, 170, 160]], [11.4, [176, 190, 214], [214, 224, 238], [240, 244, 250], [38, 66, 58], [248, 250, 253]], [12, [176, 190, 214], [214, 224, 238], [240, 244, 250], [38, 66, 58], [248, 250, 253]]];
const pora = (d) => { const m = d.getMonth() + (d.getDate() - 1) / 31; let i = 0; while (i < PORY.length - 2 && PORY[i + 1][0] <= m) i++; const [a, b] = [PORY[i], PORY[i + 1]], k = tnij((m - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2, 3, 4, 5].map((q) => a[q].map((x, j) => mies(x, b[q][j], k))); };
const ziarno = (s) => () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
/* Rysuje widok w polu W × H. `d`: chwila, `swieci`: czy w chacie pali się światło (domyślnie od zmierzchu do 23). Oddaje opis tego, co narysował. */
export function malujZaOknem(g, W, H, d, { swieci = null } = {}) {
  const s = slonce(d), h = d.getHours() + d.getMinutes() / 60, [n1, n2] = barwaNieba(s, h), N = ileNocy(s, h), P = pora(d), f = ksiezyc(d), los = ziarno(7), css = (c) => `rgb(${c.map((x) => Math.round(x)).join()})`, NOCNE = [[26, 32, 66], [38, 46, 84], [58, 66, 106], [11, 19, 32], [84, 92, 136]];
  const zm = (i, ile = 0.8) => css(P[i].map((x, j) => mies(x, NOCNE[i][j], N * ile))), jasno = swieci === null ? N > 0.35 && h > 12 && h < 23 : !!swieci;
  let q = g.createLinearGradient(0, 0, 0, H * 0.86); q.addColorStop(0, css(n1)); q.addColorStop(1, css(n2)); g.fillStyle = q; g.fillRect(0, 0, W, H);
  if (N > 0.05) for (let i = 0; i < 170; i++) { const x = los() * W, y = los() ** 1.4 * H * 0.66, r = (0.5 + 1.15 * los() ** 3) * Math.max(0.75, H / 900); g.globalAlpha = N * (0.25 + 0.7 * los()); g.fillStyle = '#fff6df'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  // księżyc wschodzi tym później, im starszy: pełnia stoi najwyżej o północy słonecznej
  const mg = ((h - s.poludnie - 12 - (f - 0.5) * 24 + 60) % 24) - 12, mw = 1 - (mg / 7.6) ** 2, R = Math.min(W, H) * 0.032;
  if (N > 0.1 && mw > 0.02 && Math.abs(f - 0.5) < 0.46) { const sz = W > H * 1.2, mx = W * (sz ? 0.7 + mg / 7.6 * 0.25 : 0.5 + mg / 7.6 * 0.42), my = H * (0.62 - 0.46 * mw), jas = (1 - Math.cos(f * TAU)) / 2; q = g.createRadialGradient(mx, my, R * 0.6, mx, my, R * 6); q.addColorStop(0, `rgba(214,224,255,${0.3 * N * jas})`); q.addColorStop(1, 'rgba(214,224,255,0)'); g.fillStyle = q; g.fillRect(mx - R * 6, my - R * 6, R * 12, R * 12);
    g.globalAlpha = Math.min(1, N * 1.4); g.fillStyle = '#f4f1e2'; g.beginPath(); const pr = f < 0.5; g.arc(mx, my, R, pr ? -Math.PI / 2 : Math.PI / 2, pr ? Math.PI / 2 : Math.PI * 1.5); const k = Math.cos(f * TAU); g.ellipse(mx, my, Math.abs(k) * R, R, 0, pr ? Math.PI / 2 : Math.PI * 1.5, pr ? -Math.PI / 2 : Math.PI / 2, pr ? k > 0 : k > 0); g.fill(); g.globalAlpha = 1; }
  const gora = (wys, am, zz, kol) => { g.fillStyle = kol; g.beginPath(); g.moveTo(0, H); const ile = 160; for (let i = 0; i <= ile; i++) { const u = i / ile * Math.max(1, W / H / 1.9), r = Math.abs(Math.sin(u * 7.3 + zz)) * 0.55 + Math.abs(Math.sin(u * 17.1 + zz * 2.3)) * 0.3 + Math.abs(Math.sin(u * 41 + zz * 5)) * 0.12; g.lineTo(i / ile * W, H * (wys - am * r)); } g.lineTo(W, H); g.fill(); };
  gora(0.88, 0.3, 1.1, zm(0)); gora(0.96, 0.2, 3.7, zm(1));
  g.fillStyle = zm(2); g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.91); g.quadraticCurveTo(W * 0.3, H * 0.83, W * 0.55, H * 0.91); g.quadraticCurveTo(W * 0.8, H * 0.97, W, H * 0.88); g.lineTo(W, H); g.fill();
  const jodla = (x, y, w) => { g.fillStyle = zm(3, 0.86); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, y - w * (1 - i * 0.24)); g.lineTo(x - w * (0.16 + i * 0.07), y - w * (0.56 - i * 0.24)); g.lineTo(x + w * (0.16 + i * 0.07), y - w * (0.56 - i * 0.24)); g.fill(); } };
  // chata, las i księżyc stoją z prawej: z lewej na pulpicie leżą ikony
  for (const [a, b, w] of [[0.09, 0.905, 0.1], [0.28, 0.885, 0.085], [0.575, 0.925, 0.12], [0.6, 0.935, 0.09], [0.725, 0.945, 0.08], [0.85, 0.95, 0.13], [0.88, 0.96, 0.17], [0.915, 0.94, 0.11]]) jodla(W * a, H * b, H * w);
  const cx = W * 0.655, cy = H * 0.925, c = H * 0.082; g.fillStyle = css([92, 58, 38].map((x, j) => mies(x, [40, 26, 26][j], N * 0.8))); g.fillRect(cx - c * 0.62, cy - c * 0.52, c * 1.24, c * 0.56); g.fillStyle = zm(4); g.beginPath(); g.moveTo(cx - c * 0.84, cy - c * 0.46); g.lineTo(cx, cy - c * 1.22); g.lineTo(cx + c * 0.84, cy - c * 0.46); g.fill();
  if (jasno) { q = g.createRadialGradient(cx, cy - c * 0.24, 0, cx, cy - c * 0.24, c * 3); q.addColorStop(0, 'rgba(255,190,90,.5)'); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(cx - c * 3, cy - c * 3.3, c * 6, c * 6); }
  g.fillStyle = jasno ? '#ffd58a' : css([64, 52, 58].map((x) => mies(x + 60, x, N))); g.fillRect(cx - c * 0.17, cy - c * 0.38, c * 0.34, c * 0.28);
  return { noc: N, wschod: s.wschod, zachod: s.zachod, ksiezyc: f, swieci: jasno };
}

// miniatura układu: ta sama barwa albo ten sam widok, więc pulpit poznaje się po tle, zanim przeczyta się nazwę. Obrazek rysuje się, gdy przyjdzie
const obrazki = new Map();
export function malujMini(g, W, H, tlo, { ciemno = false, adres = null, potem = null, teraz = new Date() } = {}) {
  const w = czysteTlo(tlo); if (!w || w.r === 'wzor') return false; g.save();
  if (w.r === 'okno') malujZaOknem(g, W, H, teraz);
  else if (w.r === 'barwa') { const [, kat, j, c] = BARWY_TLA[w.b], [a, b] = ciemno ? c : j, q = kat === 180 ? g.createLinearGradient(0, 0, 0, H) : g.createLinearGradient(0, 0, W * 0.4, H); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  else { const src = adres && adres(w); if (!src) { g.restore(); return false; } let o = obrazki.get(src); if (!o) { o = new Image(); o.src = src; obrazki.set(src, o); if (potem) o.addEventListener('load', potem, { once: true }); } if (o.complete && o.naturalWidth) { const k = Math.max(W / o.naturalWidth, H / o.naturalHeight), iw = o.naturalWidth * k, ih = o.naturalHeight * k; g.drawImage(o, (W - iw) / 2, (H - ih) / 2, iw, ih); } else if (potem && !o.complete) o.addEventListener('load', potem, { once: true }); }
  if (w.p) { g.globalAlpha = w.p; g.fillStyle = ciemno ? '#12161d' : '#e7ebf1'; g.fillRect(0, 0, W, H); } g.restore(); return true;
}

// --- warstwa pod sceną i wybierak -------------------------------------------------------------------------------------
// P (powłoka) daje: obrazTla(tlo) -> adres obrazka albo null, tla() -> [{tlo, nazwa}] z gier i z tego, co leży, tloZPliku(at) -> tlo albo null.
export function utworzTlo({ h, root, scena, P, t_, teraz = () => new Date() }) {
  const el = h('div', { class: 'prz-tlo', 'aria-hidden': 'true' }); scena.prepend(el); /* w scenie, pod kratką i kaflami: maleje razem z nią, gdy otwarty jest pas układów */ let widac = '', cv = null, krycie = -1, kwadrans = 0;
  const kwad = () => Math.floor(teraz().getTime() / 9e5), rozmiarCv = () => { const d = Math.min(1.5, globalThis.devicePixelRatio || 1); return [Math.max(2, Math.round(el.clientWidth * d)), Math.max(2, Math.round(el.clientHeight * d))]; };
  const namaluj = () => { if (!cv || !el.clientWidth) return; const [w, hh] = rozmiarCv(); if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; } kwadrans = kwad(); malujZaOknem(cv.getContext('2d'), w, hh, teraz()); };
  const barwy = (b) => { const [, kat, j, c] = BARWY_TLA[b]; return `linear-gradient(${kat}deg, light-dark(${j[0]}, ${c[0]}), light-dark(${j[1]}, ${c[1]}))`; };
  const adres = (w) => { try { const a = P.obrazTla && P.obrazTla(w); return typeof a === 'string' && /^(https?:|\/|blob:|data:image\/)/.test(a) ? a : null; } catch { return null; } };
  function ubierz(cel, w) { // to samo na pulpicie i na miniaturze
    cel.classList.remove('obraz'); cel.style.backgroundImage = ''; if (!w || w.r === 'wzor') return; if (w.r === 'barwa') cel.style.backgroundImage = barwy(w.b); else if (w.r !== 'okno') { const a = adres(w); if (a) { cel.classList.add('obraz'); cel.style.backgroundImage = `url("${a.replace(/["\\\n]/g, encodeURIComponent)}")`; } }
  }
  function pokaz(tlo) {
    const w = czysteTlo(tlo), k = JSON.stringify(w); if (k === widac) return; widac = k; ubierz(el, w); el.style.setProperty('--przygas', String((w && w.p) || 0));
    if (w && w.r === 'okno') { if (!cv) { cv = h('canvas'); el.append(cv); } namaluj(); } else if (cv) { cv.remove(); cv = null; }
    root.classList.toggle('z-tlem', !!w && w.r !== 'wzor'); root.dataset.siatka = w && w.r === 'wzor' ? w.w : ''; // kratka jedzie z kamerą, więc rysuje ją warstwa pulpitu, a nie to tło
  }
  const ro = new ResizeObserver(() => namaluj()); ro.observe(el);
  const zegar = setInterval(() => { if (cv && kwad() !== kwadrans && !globalThis.document?.hidden) namaluj(); }, 30e3);
  // im bliżej mozaiki, tym mniej tła: w szczelinach między kaflami obrazek byłby tylko szumem
  const naStan = (t) => { const o = Math.round(tnij(1 - t * 1.6, 0, 1) * 50) / 50; if (o !== krycie) { krycie = o; el.style.opacity = String(o); } };
  /* `mam()`: tło układu, `wez(tlo, {dalej})`: bierze je naprawdę; najechanie pokazuje je na całym pulpicie, zejście oddaje. */
  function wybierak({ mam, wez }) {
    const box = h('div', { class: 'prz-tla', 'data-zostaje': '1' }), guziki = []; let ile = 0;
    const zaznacz = () => { const m = czysteTlo(mam()); for (const [b, w] of guziki) b.setAttribute('aria-pressed', String(toSamoTlo(w, m))); suw.value = String(Math.round(((m && m.p) || 0) * 100)); suwBox.hidden = !m || m.r === 'wzor'; };
    const zP = (w) => { const m = czysteTlo(mam()); return w && (w.r === 'gra' || w.r === 'rzecz') ? { ...w, p: m && m.p !== undefined ? m.p : 0.2 } : w; };
    const kafel = (w, nazwa) => { const mini = h('span', { class: 'prz-tl-m' }), b = h('button', { class: 'prz-tl', type: 'button', title: nazwa, 'aria-label': nazwa, onclick: () => { wez(zP(w), { dalej: ile++ > 0 }); pokaz(mam()); zaznacz(); } }, mini, h('span', { text: nazwa }));
      if (!w || w.r === 'wzor') mini.classList.add(w ? w.w : 'kropki'); ubierz(mini, w); if (w && w.r === 'okno') { const c = h('canvas', { width: '184', height: '116' }); malujZaOknem(c.getContext('2d'), 184, 116, teraz()); mini.append(c); }
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pokaz(zP(w)); }); guziki.push([b, w]); return b; };
    const suw = h('input', { type: 'range', min: '0', max: String(PRZYGASZENIE_MAX * 100), step: '5', 'aria-label': t_('Przygaszenie tła') }), suwBox = h('label', { class: 'prz-tl-s' }, h('span', { text: t_('Przygaszenie') }), suw);
    const zSuwaka = () => { const m = czysteTlo(mam()); return m && { ...m, p: +suw.value / 100 }; }; suw.addEventListener('input', () => pokaz(zSuwaka())); suw.addEventListener('change', () => { const w = zSuwaka(); if (w) { wez(w, { dalej: ile++ > 0 }); zaznacz(); } });
    const grupa = (n, ...k) => h('div', { class: 'prz-tl-g', role: 'group', 'aria-label': n }, h('span', { class: 'prz-tl-h', text: n }), h('div', { class: 'prz-tl-k' }, ...k)), inne = (P.tla ? P.tla() : []).filter((x) => czysteTlo(x.tlo) && adres(x.tlo));
    box.append(grupa(t_('Spokojne'), ...WZORY_TLA.map(([w, n]) => kafel(czysteTlo({ r: 'wzor', w }), t_(n))), ...BARWY_TLA.map(([n], b) => kafel({ r: 'barwa', b }, t_(n)))),
      grupa(t_('Żywe'), kafel({ r: 'okno' }, t_('Za oknem')), h('p', { class: 'prz-tl-o', text: t_('Idzie za dniem: wschód, zmierzch, faza księżyca i pora roku są prawdziwe.') })),
      grupa(t_('Obrazki'), ...inne.map((x) => kafel(x.tlo, x.nazwa)), P.tloZPliku ? h('button', { class: 'prz-tl plus', type: 'button', onclick: (e) => { const q = e.currentTarget.getBoundingClientRect(); P.tloZPliku({ x: q.left, y: q.top }).then((w) => { if (czysteTlo(w)) { wez({ ...czysteTlo(w), p: 0.1 }, {}); pokaz(mam()); } }); } }, h('span', { class: 'prz-tl-m', text: '+' }), h('span', { text: t_('Z pliku…') })) : null)); box.prepend(suwBox);
    box.addEventListener('pointerleave', () => pokaz(mam())); zaznacz(); return box;
  }
  return { el, pokaz, naStan, wybierak, zniszcz: () => { clearInterval(zegar); ro.disconnect(); el.remove(); } };
}
