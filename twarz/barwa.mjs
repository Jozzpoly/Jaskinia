// Barwa: jeden wybór koloru dla każdego okna (27 XII 2026, Opus czatu). import { mieszalnik, podReka, naHsl, zHsl, rzad, NASTROJE, nazwaBarwy } from 'jaskinia/barwa'.
// Skąd: na nagraniu z 26 XII, 16:24 sześć zieleni zajęło Jozzowi 74 sekundy, 12% całej pracy, każda osobno w okienku barwy. Dzień później powiedział Kornikowi, że to „jakaś zabawka udająca edytor tekstur”, a wybór
// kolorów wskazał jako przykład. Powody były dwa: barwa w ręce i barwa w kaflu były jednym (kto szukał, ten od razu przemalowywał), a kwadrat HSV pokazuje jeden ton naraz i kroki, które dla oka nie są równe.
//
// Co jest tu inaczej niż w zwykłym próbniku:
//   MAPA. W poziomie ton, w pionie jasność, a nasycenie to kółko. Widać wszystkie barwy naraz, więc cień i światło tej samej rzeczy leżą na jednej kresce, a brąz obok pomarańczu, którego jest cieniem.
//   KROKI OKA. Jasność i ton idą po OKLab (B. Ottosson, 2020), ale nasycenie jest częścią tego, co ekran w tym miejscu umie: mapa jest zawsze pełna i nie ma na niej dziur. To ważne: w próbie z York University
//     (Graphics Interface 2023) próbnik „jak oko” przegrał z HSV o 5 sekund na barwę właśnie dlatego, że ręka wpadała na brzeg gamutu.
//   RZĄD. Przez wybraną barwę biegnie kreska od cienia do światła. Jej końce chwyta się ręką: cień można odchylić w błękit, światło w żółć. Pod mapą stoi od razu cały rząd odcieni.
//   DWIE SPRAWY OSOBNO. „W ręce”: szukasz i niczego nie zmieniasz. „W kaflu”: barwy, które już leżą, stoją na mapie jak gwiazdozbiór; kropkę ciągniesz jedną, tło ciągnie wszystkie naraz.
// Moduł nie zna kafla ani pracy: dostaje barwy i oddaje barwy.
import { rgba, barwaZ } from './tekstury.mjs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), zaw = (v, m = 1) => ((v % m) + m) % m, TAU = Math.PI * 2;

/* ---------- liczby ---------- */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, sro = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const lab = (b) => labZ(rgba(b).map(lin)); // hex → OKLab
export function labZ([r, g, u]) { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * u), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * u), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * u); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }
const zLabS = (L, a, b) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
const wEkranie = (v) => v[0] > -0.0008 && v[1] > -0.0008 && v[2] > -0.0008 && v[0] < 1.0008 && v[1] < 1.0008 && v[2] < 1.0008, bajt = (x) => Math.round(clamp(sro(clamp(x, 0, 1)), 0, 255));
export function zLab(L, C, h) { for (let c = C; ; c *= 0.92) { const v = zLabS(L, c * Math.cos(h), c * Math.sin(h)); if (c < 0.002 || wEkranie(v)) return barwaZ(...v.map(bajt)); } }
// jasność, której kroki są równe w środku skali: OKLab ma ją przesuniętą ku światłu, więc ciemne barwy tłoczyłyby się na dole mapy
const K1 = 0.206, K2 = 0.03, K3 = (1 + K1) / (1 + K2), naL = (L) => 0.5 * (K3 * L - K1 + Math.sqrt((K3 * L - K1) ** 2 + 4 * K2 * K3 * L)), zL = (l) => (l * l + K1 * l) / (K3 * (l + K2));
const szukajC = (L, h) => { const c = Math.cos(h), s = Math.sin(h); let a = 0, b = 0.4; for (let i = 0; i < 15; i++) { const m = (a + b) / 2; if (wEkranie(zLabS(L, m * c, m * s))) a = m; else b = m; } return a; };
// ile barwy zmieści ekran w tym tonie i tej jasności; tabela, bo mapa pyta o to dziesięć tysięcy razy na ruch kółka
const TH = 180, TL = 96; let tabC = null, tabA = null; const tablica = () => { if (tabC) return; tabC = new Float32Array((TH + 1) * (TL + 1)); tabA = new Float32Array(TL + 1).fill(1); for (let j = 0; j <= TL; j++) { const L = zL(j / TL); for (let i = 0; i <= TH; i++) { const v = i === TH ? tabC[j * (TH + 1)] : szukajC(L, i / TH * TAU); tabC[j * (TH + 1) + i] = v; tabA[j] = Math.min(tabA[j], v); } } };
const zTab = (h, l) => { tablica(); const x = zaw(h) * TH, y = clamp(l, 0, 1) * TL, i = Math.min(TH - 1, Math.floor(x)), j = Math.min(TL - 1, Math.floor(y)), u = x - i, v = y - j, w = TH + 1, k = j * w + i; return [(tabC[k] * (1 - u) + tabC[k + 1] * u) * (1 - v) + (tabC[k + w] * (1 - u) + tabC[k + w + 1] * u) * v, tabA[j] * (1 - v) + tabA[j + 1] * v]; };
// Nasycenie: na dole skali każdy ton ma tyle samo barwy (tak samo „brudna” zieleń i czerwień), na górze każdy ma tyle, ile ekran da
const chroma = (s, max, rowna) => s * ((1 - s * s) * rowna + s * s * max);
export function zHsl(h, s, l) { // każde z 0–1; h to kąt na kole OKLab
  const L = zL(clamp(l, 0, 1)), a = h * TAU, r = zTab(h, l)[1], m = Math.max(r, szukajC(L, a)) /* dokładnie, a nie z tabeli: czubek żółci jest ostry jak igła i między polami tabeli gasł */; let C = chroma(clamp(s, 0, 1), m, r), v = zLabS(L, C * Math.cos(a), C * Math.sin(a)); for (let i = 0; i < 12 && !wEkranie(v); i++) { C *= 0.985; v = zLabS(L, C * Math.cos(a), C * Math.sin(a)); } return barwaZ(...v.map(bajt));
}
export function naHsl(b, h0 = 0) { // szarość nie ma tonu, więc bierze podany (ten, który był przed nią)
  const [L, a, u] = lab(b.slice(0, 7)), C = Math.hypot(a, u), l = clamp(naL(L), 0, 1); if (C < 0.004 || l < 0.004 || l > 0.996) return [h0, 0, l]; const h = zaw(Math.atan2(u, a) / TAU), r = zTab(h, l)[1], m = Math.max(r, szukajC(L, h * TAU)); let x = 0, y = 1; for (let i = 0; i < 18; i++) { const s = (x + y) / 2; if (chroma(s, m, r) < C) x = s; else y = s; } return [h, (x + y) / 2, l];
}
const krotko = (h) => zaw(h + 0.5) - 0.5, kuTonowi = (h, cel, ile) => h + clamp(krotko(cel - h), -ile, ile);

/* ---------- rząd: od cienia do światła ----------
   zg: { c: [o ile ton, o ile jasność], s: [...] }, końce kreski względem barwy, tak jak je ustawiła ręka. Bez nich cień idzie w błękit, a światło w żółć, jak pod niebem. */
const BLEKIT = 0.73, ZOLC = 0.27;
export function konce([h, s, l], zg = {}) {
  const c = zg.c ? [h + zg.c[0], l + zg.c[1]] : [kuTonowi(h, BLEKIT, 0.075), l - Math.max(0.16, l * 0.62)], w = zg.s ? [h + zg.s[0], l + zg.s[1]] : [kuTonowi(h, ZOLC, 0.055), l + Math.max(0.1, (1 - l) * 0.62)]; return { c: [c[0], clamp(c[1], 0.04, l)], s: [w[0], clamp(w[1], l, 0.98)] };
}
export function rzad(hsl, ile = 7, zg = {}, barwa = null) { // → [{ b, h, s, l, ta? }], od najciemniejszej; barwa, od której wychodzi, stoi w nim dokładnie
  const [h, s, l] = hsl, { c, s: w } = konce(hsl, zg), n = Math.max(2, ile) - 1, pod = l - c[1] < 0.015 ? 0 : w[1] - l < 0.015 ? n : clamp(Math.round(n * (l - c[1]) / (w[1] - c[1])), 1, n - 1), o = [];
  for (let i = 0; i <= n; i++) { const wCien = i < pod, k = i === pod ? 0 : wCien ? (pod - i) / pod : (i - pod) / (n - pod), z = wCien ? c : w, h1 = h + (z[0] - h) * k ** 1.25, l1 = l + (z[1] - l) * k, s1 = clamp(s * (wCien ? 1 + 0.06 * k : 1 - 0.2 * k), 0, 1); o.push(k ? { b: zHsl(h1, s1, l1), h: h1, s: s1, l: l1 } : { b: barwa || zHsl(h, s, l), h, s, l, ta: true }); } return o;
}

/* ---------- nastroje: cała paleta naraz ----------
   Każdy to jedna zasada dla każdej barwy, więc działa na trawę, na cegłę i na to, czego jeszcze nie ma. Tam, gdzie w świecie dzieje się coś ze światłem albo z nalotem, liczy się światło i nalot, a nie obrót koła barw. */
const mies = (a, b, k) => a + (b - a) * k, ku = (b, cel, k) => { const p = lab(b), q = lab(cel), v = p.map((x, i) => mies(x, q[i], Array.isArray(k) ? k[i] : k)); return zLab(v[0], Math.hypot(v[1], v[2]), Math.atan2(v[2], v[1])); }, wSwietle = (b, sw) => barwaZ(...rgba(b).slice(0, 3).map((v, i) => bajt(lin(v) * sw[i])));
export const NASTROJE = {
  jesien: { nazwa: 'Jesień', opis: 'Zieleń rudzieje: ciemna w brąz, jasna w złoto. Reszta robi się cieplejsza', f: (b) => { const [h, s, l] = naHsl(b), z = clamp(1.7 - Math.abs(krotko(h - 0.36)) / 0.1, 0, 1); return z && s > 0.05 ? zHsl(mies(h, 0.095 + 0.17 * l, z), clamp(s * 1.02, 0, 1), l) : ku(b, '#c98d4e', 0.14); } },
  susza: { nazwa: 'Susza', opis: 'Jaśniej i bledziej, w słomę', f: (b) => ku(b, '#d8c48c', [0.4, 0.62, 0.45]) },
  deszcz: { nazwa: 'Po deszczu', opis: 'Ciemniej i głębiej, jak mokry kamień', f: (b) => wSwietle(b, [0.5, 0.56, 0.6]) },
  mroz: { nazwa: 'Mróz', opis: 'Szron: bielej i chłodniej, barwa ledwo zostaje', f: (b) => ku(b, '#dce8f2', [0.55, 0.78, 0.72]) },
  wieczor: { nazwa: 'Wieczór', opis: 'Światło gaśnie w granat, a jasne zostają ciepłe', f: (b) => { const l = lab(b)[0]; return wSwietle(b, [mies(0.24, 0.62, l), mies(0.22, 0.42, l), mies(0.62, 0.52, l)]); } },
  popiol: { nazwa: 'Popiół', opis: 'Jak po ogniu: szaro, z resztką barwy', f: (b) => ku(wSwietle(b, [0.8, 0.76, 0.74]), '#6d6a68', [0.12, 0.84, 0.84]) },
};
export const przesun = ([h, s, l], [dh, ks, dl]) => [s < 0.02 ? h : h + dh, clamp(s * ks, 0, 1), clamp(l + dl, 0.02, 0.985)];

/* ---------- jak się nazywa ---------- */
const TONY = [[0.03, 'różowy'], [0.1, 'czerwony'], [0.15, 'rudy'], [0.215, 'pomarańczowy'], [0.262, 'bursztynowy'], [0.31, 'żółty'], [0.35, 'limonkowy'], [0.44, 'zielony'], [0.52, 'morski'], [0.6, 'turkusowy'], [0.685, 'błękitny'], [0.79, 'niebieski'], [0.87, 'fioletowy'], [0.95, 'purpurowy'], [1.01, 'różowy']];
export function nazwaBarwy(b) { const [h, s, l] = naHsl(b); if (l < 0.06) return 'czarny'; if (l > 0.97 && s < 0.3) return 'biały'; const j = l < 0.3 ? 'ciemny ' : l < 0.45 ? 'głęboki ' : l > 0.86 ? 'bardzo jasny ' : l > 0.72 ? 'jasny ' : ''; if (s < 0.09) return j + 'szary'; let n = TONY.find(([g]) => h < g)[1]; if (l < 0.6 && h > 0.1 && h < 0.262) n = 'brązowy'; else if (l < 0.62 && h >= 0.262 && h < 0.335) n = 'oliwkowy'; return j + (s < 0.3 ? 'zgaszony ' : s > 0.86 && l > 0.45 ? 'żywy ' : '') + n; }

/* ---------- okno ---------- */
const STYL = `.jkb{display:grid;gap:8px;font:12px/1.35 var(--jk-kroj);color:var(--jk-tekst);user-select:none;-webkit-user-select:none;min-width:0}
.jkb [hidden]{display:none!important}.jkb button{font:inherit;color:inherit;cursor:pointer}
.jkb-seg{display:flex;gap:2px;padding:2px;border-radius:7px;background:color-mix(in srgb,var(--jk-tekst) 6%,transparent)}.jkb-seg button{flex:1;border:0;background:none;border-radius:5px;padding:5px 4px;color:var(--jk-ciche)}.jkb-seg button[aria-pressed=true]{background:var(--jk-tlo);color:var(--jk-tekst);box-shadow:0 0 0 1px var(--jk-linia)}
.jkb-gora{display:flex;gap:8px;align-items:center;min-width:0}.jkb-para{position:relative;display:flex;flex:none;width:58px;height:34px;border-radius:7px;overflow:hidden;box-shadow:inset 0 0 0 1px #ffffff2b;padding:0;border:0;background:none}.jkb-para i{background:var(--b)}.jkb-para i:first-child{flex:1}.jkb-para i:last-child{flex:2}
.jkb-kto{flex:1;min-width:0;display:grid;gap:1px}.jkb-kto b{font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jkb-kto input{all:unset;font:11.5px var(--jk-kroj-kod);color:var(--jk-ciche);width:100%;cursor:text;user-select:text;-webkit-user-select:text}.jkb-kto input:focus{color:var(--jk-tekst);box-shadow:0 1px 0 var(--jk-reka)}
.jkb-mapa{display:block;width:100%;border-radius:8px;touch-action:none;cursor:crosshair;outline:0}.jkb-mapa:focus-visible{box-shadow:0 0 0 2px var(--jk-reka)}
.jkb-nas{appearance:none;-webkit-appearance:none;width:100%;height:16px;margin:0;border-radius:8px;background:linear-gradient(90deg,var(--n0),var(--n1),var(--n2),var(--n3));cursor:ew-resize;outline-offset:2px}.jkb-nas::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;border:2px solid #fff;background:transparent;box-shadow:0 0 0 1.5px #000a,inset 0 0 0 1px #0006}.jkb-nas::-moz-range-thumb{width:10px;height:10px;border-radius:50%;border:2px solid #fff;background:transparent;box-shadow:0 0 0 1.5px #000a}
.jkb-rzad{display:flex;gap:2px;height:30px}.jkb-rzad button{flex:1;min-width:0;border:0;padding:0;background:var(--b);border-radius:3px}.jkb-rzad button:first-child{border-radius:7px 3px 3px 7px}.jkb-rzad button:last-child{border-radius:3px 7px 7px 3px}.jkb-rzad button:hover,.jkb-rzad button:focus-visible{transform:translateY(-2px);outline:0;box-shadow:0 0 0 1.5px var(--jk-tekst)}.jkb-rzad .ta{box-shadow:inset 0 0 0 2px var(--jk-tlo),0 0 0 2px var(--jk-tekst)}
.jkb-dol{display:flex;gap:4px;align-items:center}.jkb-dol button,.jkb-nastroje button{border:1px solid var(--jk-linia);background:color-mix(in srgb,var(--jk-tekst) 5%,transparent);border-radius:6px;height:28px;padding:0 9px}.jkb-dol button:hover,.jkb-nastroje button:hover{border-color:var(--jk-akcent)}.jkb-dol .sam{width:28px;padding:0}.jkb-dol .gl{flex:1}
.jkb-nastroje{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.jkb-nastroje button{padding:0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jkb-co{color:var(--jk-ciche);font-size:11.5px;min-height:2.7em}
@media (pointer:coarse){.jkb-dol button,.jkb-nastroje button{height:38px}.jkb-dol .sam{width:38px}.jkb-rzad{height:38px}.jkb-nas{height:24px}}
.jkb-kolo{position:fixed;z-index:60;pointer-events:none;display:grid;grid-template-columns:repeat(3,34px);grid-auto-rows:26px;gap:2px;padding:4px;border-radius:12px;background:color-mix(in srgb,var(--jk-tlo) 88%,transparent);box-shadow:0 10px 30px #000a,0 0 0 1px var(--jk-linia);animation:jkb-w calc(.11s*var(--jk-ruch,1)) ease-out}.jkb-kolo i{background:var(--b);border-radius:4px}.jkb-kolo i.on{z-index:1;box-shadow:0 0 0 2px #000,0 0 0 4px #fff}
@keyframes jkb-w{from{opacity:0;transform:scale(.8)}}`;
const el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) if (v === null || v === undefined) continue; else if (k.startsWith('on')) e[k] = v; else if (k.startsWith('--')) e.style.setProperty(k, v); else e.setAttribute(k, v); e.append(...d.filter((x) => x !== null && x !== undefined)); return e; };
const styl = () => { if (!document.getElementById('jk-barwa-styl')) document.head.append(el('style', { id: 'jk-barwa-styl' }, STYL)); };
const HEX = /^#[0-9a-f]{6}$/, SZARE = 0.045, H0 = 0.965; // mapa zaczyna się od różu, więc przecina koło tam, gdzie w ziemi, trawie, kamieniu i wodzie nic nie leży; z lewej stoi wąski pas szarości
const naX = (h) => SZARE + zaw(h - H0) * (1 - SZARE), zX = (x) => zaw(H0 + clamp((x - SZARE) / (1 - SZARE), 0, 0.9999)), GORA = 0.985, DOL = 0.03, naY = (l) => (GORA - l) / (GORA - DOL), zY = (y) => GORA - clamp(y, 0, 1) * (GORA - DOL);

/* mieszalnik(gdzie, o) → { ustaw(barwa), rysuj(), tryb(t), koniec() }
   o.barwa          od czego zaczyna
   o.naBarwe(b, { koniec, przed })   ręka szuka: b w każdym ruchu, koniec: true po puszczeniu
   o.paleta()       [{ id, b, ile? }], barwy, które już leżą (kropki na mapie); bez niej nie ma „W kaflu”
   o.naKafel({ id: b, … }, { koniec, nazwa })   nowe barwy tego, co leży; { } z koniec: false zdejmuje próbę
   o.naRzad([b, …]) dołóż cały rząd; bez niego guzika nie ma
   o.wys            wysokość mapy w pikselach (150), o.nastawy  { zg, ile, tryb } z poprzedniego razu, o.naNastawy(n) */
export function mieszalnik(gdzie, o = {}) {
  styl(); const nast = { zg: {}, ile: 7, tryb: 'reka', ...(o.nastawy || {}) }; let barwa = HEX.test(o.barwa || '') ? o.barwa : '#7a9a4a', hsl = naHsl(barwa), nas = hsl[1] || 0.6, przed = barwa, chwyt = null, nad = null, wybrane = new Set(), tlo = null, tloS = -1, klatka = 0, zyje = true;
  const wys = o.wys || 150, zapamietaj = () => o.naNastawy && o.naNastawy({ zg: nast.zg, ile: nast.ile, tryb: nast.tryb }), paleta = () => (o.paleta ? o.paleta().filter((p) => /^#[0-9a-f]{6}/.test(p.b)) : []), wKaflu = () => nast.tryb === 'kafel' && !!o.paleta;
  const mapa = el('canvas', { class: 'jkb-mapa', tabindex: 0, role: 'application', 'aria-label': 'Mapa barw: w poziomie ton, w pionie jasność. Strzałki przesuwają, Page Up i Page Down zmieniają nasycenie', style: `height:${wys}px` }), g = mapa.getContext('2d');
  const paraP = el('i'), paraT = el('i'), para = el('button', { class: 'jkb-para', type: 'button', title: 'Przedtem i teraz\nKlik wraca do tamtej', 'aria-label': 'Wróć do poprzedniej barwy', onclick: () => { const b = przed; if (b === barwa) return; przed = barwa; daj(b, true, barwa); } }, paraP, paraT), imie = el('b'), hex = el('input', { spellcheck: 'false', 'aria-label': 'Barwa jako tekst', maxlength: 7 });
  const suwak = el('input', { type: 'range', class: 'jkb-nas', min: 0, max: 100, 'aria-label': 'Nasycenie', title: 'Nasycenie\nKółko myszy nad mapą robi to samo' }), rz = el('div', { class: 'jkb-rzad', role: 'group', 'aria-label': 'Odcienie od cienia do światła' }), gl = el('button', { type: 'button', class: 'gl', title: 'Wszystkie te odcienie na pasek barw. Niczego, co leży, nie rusza' });
  const mniej = el('button', { type: 'button', class: 'sam', title: 'Mniej odcieni w rzędzie', 'aria-label': 'Mniej odcieni', onclick: () => ileR(-1) }, '−'), wiecej = el('button', { type: 'button', class: 'sam', title: 'Więcej odcieni w rzędzie', 'aria-label': 'Więcej odcieni', onclick: () => ileR(1) }, '+'), prosto = el('button', { type: 'button', class: 'sam', title: 'Kreska jak na początku\nCień w błękit, światło w żółć', 'aria-label': 'Kreska jak na początku', onclick: () => { nast.zg = {}; zapamietaj(); odswiez(); } }, '↺');
  const dol = el('div', { class: 'jkb-dol' }, mniej, wiecej, prosto, o.naRzad ? gl : null), co = el('div', { class: 'jkb-co' }), nastr = el('div', { class: 'jkb-nastroje', role: 'group', 'aria-label': 'Nastrój całej palety' }, ...Object.entries(NASTROJE).map(([id, n]) => el('button', { type: 'button', title: n.nazwa + '\n' + n.opis, 'data-n': id, onpointerenter: (e) => { if (e.pointerType === 'mouse') probaN(n); }, onpointerleave: () => probaN(null), onclick: () => { const m = zNastroju(n); probaN(null); if (Object.keys(m).length) o.naKafel(m, { koniec: true, nazwa: n.nazwa }); odswiez(); } }, n.nazwa)));
  const seg = el('div', { class: 'jkb-seg', role: 'group', 'aria-label': 'Co zmienia mapa' }, el('button', { type: 'button', 'data-t': 'reka', title: 'Szukasz barwy do malowania. Niczego, co leży, nie zmieniasz', onclick: () => tryb('reka') }, 'W ręce'), el('button', { type: 'button', 'data-t': 'kafel', title: 'Zmieniasz barwy, które już leżą\nKropkę ciągniesz jedną, tło wszystkie naraz', onclick: () => tryb('kafel') }, o.nazwaKafla || 'W kaflu')); seg.hidden = !o.paleta;
  const cz = el('div', { class: 'jkb' }, seg, el('div', { class: 'jkb-gora' }, para, el('div', { class: 'jkb-kto' }, imie, hex)), mapa, suwak, rz, dol, nastr, co); gdzie.append(cz);

  const daj = (b, koniec, p = null) => { barwa = b; hsl = naHsl(b, hsl[0]); if (hsl[1] > 0.02) nas = hsl[1]; if (p) przed = p; odswiez(); if (o.naBarwe) o.naBarwe(b, { koniec, przed }); };
  const dajHsl = (n, koniec) => { hsl = [zaw(n[0]), clamp(n[1], 0, 1), clamp(n[2], 0, 1)]; barwa = zHsl(...hsl); odswiez(); if (o.naBarwe) o.naBarwe(barwa, { koniec, przed }); };
  function ileR(d) { nast.ile = clamp(nast.ile + d, 3, 11); zapamietaj(); odswiez(); }
  function tryb(t) { nast.tryb = t === 'kafel' && o.paleta ? 'kafel' : 'reka'; wybrane = new Set(); zapamietaj(); odswiez(); }
  const zNastroju = (n) => Object.fromEntries(zakres().map((p) => [p.id, n.f(p.b.slice(0, 7)) + p.b.slice(7)]).filter(([id, b]) => paleta().find((q) => q.id === id).b !== b)), probaN = (n) => o.naKafel && o.naKafel(n ? zNastroju(n) : {}, { koniec: false }), zakres = () => { const l = paleta(); return wybrane.size ? l.filter((p) => wybrane.has(p.id)) : l; };

  /* rysunek */
  function malujTlo(w, h) { const W1 = Math.max(24, Math.round(w / 2)), H1 = Math.max(24, Math.round(h / 2)); if (tlo && tloS === nas && tlo.width === W1 && tlo.height === H1) return; tloS = nas; if (!tlo || tlo.width !== W1 || tlo.height !== H1) tlo = Object.assign(document.createElement('canvas'), { width: W1, height: H1 }); const k = tlo.getContext('2d'), im = k.createImageData(W1, H1), d = im.data, cs = [];
    for (let x = 0; x < W1; x++) { const u = (x + 0.5) / W1, a = zX(u) * TAU; cs.push(u < SZARE ? null : [zX(u), Math.cos(a), Math.sin(a)]); }
    for (let y = 0, i = 0; y < H1; y++) { const l = zY((y + 0.5) / H1), L = zL(l); for (let x = 0; x < W1; x++, i += 4) { const q = cs[x]; let C = 0; if (q) { const [m, r] = zTab(q[0], l); C = chroma(nas, m, r) * 0.995; } const v = q ? zLabS(L, C * q[1], C * q[2]) : zLabS(L, 0, 0); d[i] = bajt(v[0]); d[i + 1] = bajt(v[1]); d[i + 2] = bajt(v[2]); d[i + 3] = 255; } } k.putImageData(im, 0, 0); }
  const punkt = ([h, s, l], w, h1) => [(s < 0.02 ? SZARE / 2 : naX(h)) * w, clamp(naY(l), 0, 1) * h1];
  function rysuj() { klatka = 0; if (!zyje) return; const w = mapa.clientWidth, h = mapa.clientHeight; if (!w || !h) return; const d = window.devicePixelRatio || 1; if (mapa.width !== Math.round(w * d) || mapa.height !== Math.round(h * d)) { mapa.width = Math.round(w * d); mapa.height = Math.round(h * d); }
    malujTlo(w, h); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(tlo, 0, 0, w, h); g.fillStyle = '#0006'; g.fillRect(SZARE * w - 0.5, 0, 1, h); const l = paleta(), K = wKaflu(), naj = Math.max(1, ...l.map((p) => p.ile || 0)), kolko = (x, y, r, b, gr = 1.5) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (b) { g.fillStyle = b; g.fill(); } g.lineWidth = gr + 2; g.strokeStyle = '#000a'; g.stroke(); g.lineWidth = gr; g.strokeStyle = '#fff'; g.stroke(); };
    if (!K) { // kreska cienia i światła, przez zawinięcie też
      const r = rzad(hsl, 15, nast.zg), { c, s } = konce(hsl, nast.zg); for (const [kol, gr] of [['#000a', 4], ['#fff', 1.6]]) { g.beginPath(); let ost = null; for (const q of r) { const [x, y] = punkt([q.h, Math.max(0.03, hsl[1]), q.l], w, h); if (!ost || Math.abs(x - ost) > w / 2) g.moveTo(x, y); else g.lineTo(x, y); ost = x; } g.lineWidth = gr; g.lineJoin = 'round'; g.strokeStyle = kol; g.stroke(); }
      for (const q of l) { const [x, y] = punkt(naHsl(q.b, hsl[0]), w, h), n = nad && nad.id === q.id; kolko(x, y, n ? 6 : 3.2, q.b.slice(0, 7), 1); }
      for (const [n, z] of [['c', c], ['s', s]]) { const [x, y] = punkt([z[0], Math.max(0.03, hsl[1]), z[1]], w, h), jest = nad === n || (chwyt && chwyt.co === n), r = jest ? 6.5 : 5; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.lineWidth = 3; g.strokeStyle = '#000a'; g.stroke(); g.fillStyle = '#fff'; g.fill(); }
      const [x, y] = punkt(hsl, w, h); kolko(x, y, 8, barwa, 2.4);
    } else for (const q of [...l].sort((a, b) => (b.ile || 0) - (a.ile || 0))) { const [x, y] = punkt(naHsl(q.b, 0), w, h), sam = !wybrane.size || wybrane.has(q.id), r = 4.5 + 5 * Math.sqrt((q.ile || 0) / naj); g.globalAlpha = sam ? 1 : 0.45; kolko(x, y, r + (nad && nad.id === q.id ? 1.5 : 0), q.b.slice(0, 7), wybrane.has(q.id) ? 3 : 1.5); g.globalAlpha = 1; }
  }
  let rzS = ''; function odswiez() {
    const K = wKaflu(); for (const b of seg.children) b.setAttribute('aria-pressed', String((b.dataset.t === 'kafel') === K)); para.parentElement.hidden = K; rz.hidden = dol.hidden = K; nastr.hidden = !K; co.hidden = !K; suwak.hidden = false;
    paraP.style.setProperty('--b', przed); paraT.style.setProperty('--b', barwa); const n = nazwaBarwy(barwa); imie.textContent = n[0].toUpperCase() + n.slice(1); if (document.activeElement !== hex) hex.value = barwa;
    const s = K ? srednieS() : hsl[1]; if (chwyt?.co !== 'nas') suwak.value = Math.round(s * 100); const [h, , l] = K ? hslSr() : hsl; [0, 0.34, 0.67, 1].forEach((v, i) => suwak.style.setProperty('--n' + i, zHsl(h, v, clamp(l, 0.35, 0.8))));
    if (!K) { const r = rzad(hsl, nast.ile, nast.zg, barwa), zn = r.map((q) => q.b).join() + r.findIndex((q) => q.ta); if (zn !== rzS) { rzS = zn; rz.replaceChildren(...r.map((q, i) => el('button', { type: 'button', class: q.ta ? 'ta' : null, '--b': q.b, title: q.ta ? 'Ta barwa' : (r.findIndex((z) => z.ta) > i ? 'Cień' : 'Światło') + '\nKlik bierze ją do ręki', 'aria-label': 'Odcień ' + (i + 1) + ': ' + nazwaBarwy(q.b), 'data-jk-bez-polecen': '', onclick: () => { if (!q.ta) daj(q.b, true, barwa); } }))); } gl.textContent = 'Dołóż ten rząd (' + r.length + ')'; prosto.hidden = !nast.zg.c && !nast.zg.s; }
    else co.textContent = wybrane.size ? 'Ruszasz tylko wybrane (' + wybrane.size + '). Klik obok oddaje wszystkie.' : 'Kropkę ciągniesz jedną, a chwycone tło niesie wszystkie naraz. Klik w kropkę ją wybiera, Shift dokłada.';
    if (!klatka) klatka = requestAnimationFrame(rysuj);
  }
  const srednieS = () => { const l = zakres().map((p) => naHsl(p.b)); return l.length ? l.reduce((a, q) => a + q[1], 0) / l.length : 0; }, hslSr = () => { const l = zakres().map((p) => naHsl(p.b)); if (!l.length) return hsl; let a = 0, b = 0, j = 0; for (const q of l) { a += Math.cos(q[0] * TAU) * q[1]; b += Math.sin(q[0] * TAU) * q[1]; j += q[2]; } return [zaw(Math.atan2(b, a) / TAU), 0, j / l.length]; };

  /* ręka */
  const gdzieM = (e) => { const r = mapa.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, r.width, r.height]; };
  function co1([x, y, w, h]) { const bl = (p, r) => { const [a, b] = punkt(p, w, h); return Math.hypot(a - x * w, b - y * h) <= r; }, K = wKaflu(), l = paleta(); if (!K) { const { c, s } = konce(hsl, nast.zg), S = Math.max(0.03, hsl[1]); if (bl(hsl, 9)) return 'ta'; if (bl([s[0], S, s[1]], 9)) return 's'; if (bl([c[0], S, c[1]], 9)) return 'c'; } const naj = Math.max(1, ...l.map((p) => p.ile || 0)); let n = null, od = 1e9; for (const q of l) { const [a, b] = punkt(naHsl(q.b, hsl[0]), w, h), d = Math.hypot(a - x * w, b - y * h); if (d < od && d <= (K ? 6 + 5 * Math.sqrt((q.ile || 0) / naj) : 6)) { n = q; od = d; } } return n; }
  const zMapy = ([x, y]) => (x < SZARE ? [hsl[0], 0, zY(y)] : [zX(x), nas, zY(y)]), ruszone = (f) => Object.fromEntries(chwyt.od.map((p) => [p.id, zHsl(...f(p.hsl)) + p.b.slice(7)]));
  mapa.onpointerdown = (e) => { if (e.button) return; e.preventDefault(); mapa.focus({ preventScroll: true }); mapa.setPointerCapture(e.pointerId); const m = gdzieM(e), t = co1(m); chwyt = { co: t, x: m[0], y: m[1], byla: barwa, hsl, ruszyl: false };
    if (wKaflu()) { if (t && e.shiftKey) { if (wybrane.has(t.id)) wybrane.delete(t.id); else wybrane.add(t.id); chwyt = null; return odswiez(); } chwyt.od = (t ? (wybrane.has(t.id) ? zakres() : [t]) : zakres()).map((p) => ({ id: p.id, b: p.b, hsl: naHsl(p.b) })); return; }
    if (t === 'c' || t === 's') return; przed = barwa; if (t && t !== 'ta') return daj(t.b.slice(0, 7), false); if (!t) { chwyt.ruszyl = true; dajHsl(zMapy(m), false); } };
  mapa.onpointermove = (e) => { const m = gdzieM(e); if (!chwyt) { const t = co1(m), zn = t && t.id ? t.id : t; if ((nad && nad.id ? nad.id : nad) !== zn) { nad = t; mapa.style.cursor = t ? (typeof t === 'string' ? 'grab' : wKaflu() ? 'grab' : 'pointer') : wKaflu() ? 'move' : 'crosshair'; mapa.title = t && t.id ? nazwaBarwy(t.b) + ' ' + t.b.slice(0, 7) + (wKaflu() ? '' : '\nKlik bierze ją do ręki') : t === 'c' ? 'Koniec cienia: pociągnij' : t === 's' ? 'Koniec światła: pociągnij' : ''; if (!klatka) klatka = requestAnimationFrame(rysuj); } return; }
    const px = Math.hypot((m[0] - chwyt.x) * m[2], (m[1] - chwyt.y) * m[3]); if (!chwyt.ruszyl && px < 3) return; chwyt.ruszyl = true;
    if (chwyt.od) { const dh = (m[0] - chwyt.x) / (1 - SZARE), dl = -(m[1] - chwyt.y) * (GORA - DOL); return o.naKafel(ruszone((q) => przesun(q, [dh, 1, dl])), { koniec: false }); }
    if (chwyt.co === 'c' || chwyt.co === 's') { const [h, , l] = zMapy([Math.max(SZARE, m[0]), m[1]]); nast.zg = { ...nast.zg, [chwyt.co]: [krotko(h - hsl[0]), chwyt.co === 'c' ? Math.min(-0.02, l - hsl[2]) : Math.max(0.02, l - hsl[2])] }; return odswiez(); }
    dajHsl(zMapy(m), false); };
  mapa.onpointerup = mapa.onpointercancel = (e) => { const c = chwyt; chwyt = null; if (!c) return; const odw = e.type === 'pointercancel';
    if (c.od) { const m = gdzieM(e); if (!c.ruszyl) { wybrane = new Set(c.co ? [c.co.id] : []); return odswiez(); } chwyt = c; const dh = (m[0] - c.x) / (1 - SZARE), dl = -(m[1] - c.y) * (GORA - DOL), n = odw ? {} : ruszone((q) => przesun(q, [dh, 1, dl])); chwyt = null; o.naKafel(n, { koniec: !odw, nazwa: c.od.length > 1 ? 'Cała paleta' : 'Barwa' }); return odswiez(); }
    if (c.co === 'c' || c.co === 's') { zapamietaj(); return odswiez(); } if (odw) return daj(c.byla, true); if (o.naBarwe) o.naBarwe(barwa, { koniec: true, przed }); odswiez(); };
  mapa.onpointerleave = () => { if (!chwyt && nad) { nad = null; odswiez(); } };
  const nasyc = (v, koniec) => { if (wKaflu()) { const s0 = chwyt && chwyt.s0 > 0.01 ? chwyt.s0 : 0; if (chwyt && s0) o.naKafel(ruszone((q) => przesun(q, [0, v / s0, 0])), { koniec, nazwa: 'Nasycenie' }); return; } nas = v; dajHsl([hsl[0], v, hsl[2]], koniec); };
  let kolko = 0; mapa.onwheel = (e) => { if (e.ctrlKey) return; e.preventDefault(); if (wKaflu()) { if (!chwyt || chwyt.co !== 'kolko') chwyt = { co: 'kolko', od: zakres().map((p) => ({ id: p.id, b: p.b, hsl: naHsl(p.b) })), s0: srednieS(), v: srednieS() }; chwyt.v = clamp(chwyt.v - e.deltaY * 0.0005, 0, 1); nasyc(chwyt.v, false); clearTimeout(kolko); kolko = setTimeout(() => { if (chwyt && chwyt.co === 'kolko') { nasyc(chwyt.v, true); chwyt = null; odswiez(); } }, 350); return; } if (!kolko) przed = barwa; nasyc(clamp(nas - e.deltaY * 0.0005, 0, 1), false); clearTimeout(kolko); kolko = setTimeout(() => { kolko = 0; if (o.naBarwe) o.naBarwe(barwa, { koniec: true, przed }); }, 350); };
  suwak.oninput = () => { if (!chwyt) { chwyt = { co: 'nas', s0: wKaflu() ? srednieS() : 0, od: wKaflu() ? zakres().map((p) => ({ id: p.id, b: p.b, hsl: naHsl(p.b) })) : null }; przed = barwa; } nasyc(suwak.value / 100, false); }; suwak.onchange = () => { nasyc(suwak.value / 100, true); chwyt = null; odswiez(); };
  mapa.onkeydown = (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.shiftKey ? 5 : 1, r = { ArrowLeft: [-1 / 360, 0, 0], ArrowRight: [1 / 360, 0, 0], ArrowUp: [0, 0, 0.01], ArrowDown: [0, 0, -0.01], PageUp: [0, 0.03, 0], PageDown: [0, -0.03, 0] }[e.key]; if (!r) return; e.preventDefault(); e.stopPropagation(); if (wKaflu()) { const m = Object.fromEntries(zakres().map((p) => { const [h, s, l] = naHsl(p.b); return [p.id, zHsl(...przesun([h, clamp(s + r[1] * k, 0, 1), l], [r[0] * k, 1, r[2] * k])) + p.b.slice(7)]; })); o.naKafel(m, { koniec: true, nazwa: 'Cała paleta' }); return odswiez(); } if (r[1]) nas = clamp(nas + r[1] * k, 0, 1); dajHsl([hsl[0] + r[0] * k, r[1] ? nas : hsl[1], hsl[2] + r[2] * k], true); };
  hex.oninput = () => { const t = hex.value.trim().replace(/^#?/, '#').toLowerCase(); if (HEX.test(t) && t !== barwa) daj(t, true, barwa); }; hex.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') hex.blur(); }; hex.onblur = () => { hex.value = barwa; };
  gl.onclick = () => o.naRzad(rzad(hsl, nast.ile, nast.zg, barwa).map((q) => q.b)); const ro = new ResizeObserver(() => odswiez()); ro.observe(mapa); odswiez();
  return { el: cz, ustaw(b) { b = String(b || '').slice(0, 7).toLowerCase(); if (!HEX.test(b) || b === barwa || (chwyt && !chwyt.od)) return; przed = barwa; barwa = b; hsl = naHsl(b, hsl[0]); if (hsl[1] > 0.02) nas = hsl[1]; odswiez(); }, rysuj: odswiez, tryb, wybierz(id) { wybrane = new Set(id ? [id] : []); nast.tryb = 'kafel'; odswiez(); }, get trzyma() { return !!chwyt; }, get nastawy() { return nast; }, koniec() { zyje = false; ro.disconnect(); cz.remove(); } };
}

/* ---------- sąsiedztwo pod ręką ----------
   Przytrzymany prawy przycisk na obrazku: wokół kursora stają jaśniejsze i ciemniejsze (góra, dół), chłodniejsze i cieplejsze (lewo, prawo) siostry barwy, na której stoi. Puszczenie bierze tę, na której jest ręka.
   Dzięki temu „ta zieleń, tylko o ton ciemniejsza” nie wymaga oderwania oka od pracy. */
export const siostry = (b) => { const [h, s, l] = naHsl(b), o = []; for (let y = 2; y >= -2; y--) for (let x = -1; x <= 1; x++) { const k = y * 0.075, h1 = s < 0.02 ? (x < 0 ? 0.7 : 0.2) : kuTonowi(h, x < 0 ? 0.7 : 0.2, Math.abs(x) * 0.045) + (y < 0 ? krotko(kuTonowi(h, BLEKIT, 0.012 * -y) - h) : y > 0 ? krotko(kuTonowi(h, ZOLC, 0.01 * y) - h) : 0); o.push(!x && !y ? b.slice(0, 7) : zHsl(h1, s < 0.02 ? (x ? 0.1 : 0) : s, clamp(l + k, 0.03, 0.98))); } return o; };
export function podReka({ x, y, barwa }) { // → { rusz(x, y) → barwa pod ręką, pusc() → barwa }
  styl(); const l = siostry(barwa), k = el('div', { class: 'jkb-kolo', 'aria-hidden': 'true' }, ...l.map((b) => el('i', { '--b': b }))), SZ = 36, WY = 28; document.body.append(k); let nr = 7; const daj = () => { [...k.children].forEach((i, n) => i.classList.toggle('on', n === nr)); return l[nr]; };
  const cx = clamp(x, SZ * 1.5 + 6, innerWidth - SZ * 1.5 - 6), cy = clamp(y, WY * 2.5 + 6, innerHeight - WY * 2.5 - 6); k.style.left = cx - SZ * 1.5 - 3 + 'px'; k.style.top = cy - WY * 2.5 - 3 + 'px'; daj();
  return { rusz(a, b) { const kx = clamp(Math.round((a - x) / SZ), -1, 1), ky = clamp(Math.round((b - y) / WY), -2, 2); nr = (ky + 2) * 3 + kx + 1; return daj(); }, pusc() { k.remove(); return l[nr]; } };
}
