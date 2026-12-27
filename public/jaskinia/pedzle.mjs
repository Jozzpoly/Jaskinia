// Pędzle: jeden ruch ręki kładzie cały materiał (26 XII 2026, Opus czatu). Moduł dla każdego okna: import { PEDZLE, ruszPedzel, rozsyp, wiecejTakich } from 'jaskinia/pedzle'.
// Skąd: Jozz zrobił w „Teksturach” jedną trawę 335 kreskami ołówka, najpierw barwą, potem te same źdźbła drugi raz w reliefie (nagranie z 26 XII, 16:24), i powiedział: „nasze edytory są zbyt
// minimalistyczne i zabawkowe”. Wcześniej, 15 XII: „podczas uzywania ciagłe dobudowywanie narzedzi brushy i tego typu magi”.
// Pędzel nie wie, na czym maluje. Oddaje odciski względne: „tu, o ton jaśniej, o dwa wyżej”. Na kaflu ton to sąsiednia barwa, a wysokość to relief; na wyspie to samo może być ziemią i rzeczami.
// Nic tu nie zna ekranu ani pracy, a los ma ziarno: ta sama ręka i to samo ziarno dają te same piksele, więc podgląd pod kursorem jest tym, co padnie, i ostatni ruch da się zrobić jeszcze raz gęściej.
import { rgba, barwaZ } from './tekstury.mjs';

export const FORMAT_PEDZLA = 'pedzel/1';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), zaw = (v, m) => ((v % m) + m) % m, TAU = Math.PI * 2;
export const losuj = (z) => { let a = (z | 0) ^ 0x9e3779b9; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* ---------- odcienie: sąsiad barwy z palety, a gdy go tam nie ma, zrobiony tak, jak robi malarz ----------
   Sąsiad po samej jasności bywał z innej rodziny: na jego trawie obok zieleni stał beż. Tu liczy się odległość dla oka (OKLab), więc zieleń schodzi w ciemną zieleń. */
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, sro = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const LABY = new Map();
export const lab = (b) => { let v = LABY.get(b); if (!v) { v = labZ(rgba(b).map(lin)); if (LABY.size >= 2048) LABY.clear(); LABY.set(b, v); } return v.slice(); }; // hex
export function labZ([r, g, u]) { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * u), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * u), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * u); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; }
const zLabS = ([L, a, b]) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
export function zLab(L, C, h) { for (let c = C; ; c *= 0.92) { const v = zLabS([L, c * Math.cos(h), c * Math.sin(h)]); if (c < 0.002 || v.every((x) => x > -0.0008 && x < 1.0008)) return barwaZ(...v.map((x) => Math.round(clamp(sro(clamp(x, 0, 1)), 0, 255)))); } }
const KROK = 0.062, kuHue = (h, cel, ile) => { const d = zaw(cel - h + Math.PI, TAU) - Math.PI; return h + clamp(d, -ile, ile); }; // cień idzie w chłodne, światło w ciepłe
export function odcien(pal, barwa, krok) { // pal: barwy, które już są; oddaje jedną z nich albo nową
  if (!krok) return barwa; const [L, a, b] = lab(barwa), C = Math.hypot(a, b), h = Math.atan2(b, a), n = Math.abs(krok), L2 = clamp(L + krok * KROK * (krok < 0 ? 0.92 : 1), Math.min(L, 0.07), Math.max(L, 0.97)), h2 = C < 0.012 ? h : kuHue(h, krok < 0 ? 4.55 : 1.75, 0.055 * n), C2 = C * (krok < 0 ? 1 - 0.035 * n : 1 - 0.05 * n);
  // jego własne barwy mają pierwszeństwo: ta sama rodzina (podobny kierunek na kole) bliska jasnością, choćby żywsza od wyliczonej; dopiero potem najbliższa dla oka
  const cel = [L2, C2 * Math.cos(h2), C2 * Math.sin(h2)]; let naj = null; for (const p of pal) { if (p.length > 7) continue; const q = lab(p); if (krok > 0 ? q[0] <= L + 0.012 : q[0] >= L - 0.012) continue; const cq = Math.hypot(q[1], q[2]), rodzina = C > 0.02 && cq > 0.02 && Math.abs(zaw(Math.atan2(q[2], q[1]) - h + Math.PI, TAU) - Math.PI) < 0.45, d = rodzina ? Math.abs(q[0] - L2) : Math.hypot((q[0] - cel[0]) * 1.15, q[1] - cel[1], q[2] - cel[2]) + 0.012; if (d < 0.047 && (!naj || d < naj[0])) naj = [d, p]; }
  return naj ? naj[1] : zLab(L2, C2, h2);
}
export const rampaOd = (barwa, w = 3, pal = []) => Array.from({ length: 2 * w + 1 }, (_, i) => odcien(pal, barwa, i - w)); // od cienia do światła

/* ---------- pędzle domowe ----------
   rob(l, kat, r) → [[dx, dy, ton, wyżej, inna?], …]: l losuje, kat mówi, dokąd idzie ręka, r to wielkość. Późniejszy piksel leży na wcześniejszym. inna: 1 bierze drugą barwę. */
const kropka = (o, x, y, t, z, i) => o.push(i ? [Math.round(x), Math.round(y), t, z, i] : [Math.round(x), Math.round(y), t, z]);
// Źdźbło ma ciemną nasadę, środek w barwie, którą trzyma ręka, i światło tylko na czubku, a cień kładzie na ziemi po stronie od światła. Pięć tonów i ani jednego więcej: z dziewięciu (do 27 XII) robiła się kasza, a z daleka krata co metr.
function zdzblo(x, y, kat, dl, pochyl = 0, jas = 0) { const n = Math.max(2, Math.round(dl)), pkt = [], lezy = Math.abs(Math.cos(kat)) > 0.8 ? 1 : 0; let a = kat; for (let i = 0; i < n; i++) { pkt.push([x, y]); x += Math.cos(a); y += Math.sin(a); a += pochyl / n; }
  return { cien(o) { for (let i = 0; i < n - 1; i++) kropka(o, pkt[i][0] + 1, pkt[i][1] + lezy, -2, -2); }, rysuj(o) { pkt.forEach(([p, q], i) => { const v = (i + 1) / n; kropka(o, p, q, v <= 0.34 ? -1 : v < 0.6 ? jas : 1 + jas, Math.round(1 + v * 3)); }); } }; }
// Trawa rośnie: ręka ją kładzie, ale nigdy zupełnie płasko. Poziomy ruch bez tego robił korę, nie trawę (własna ręka, 27 XII)
const rosnie = (kat, cieg, w = 1) => Math.atan2(Math.sin(kat) * w - cieg, Math.cos(kat));
const wachlarzyk = (o, l) => { for (const z of l) z.cien(o); for (const z of l) z.rysuj(o); return o; }; // najpierw wszystkie cienie, potem źdźbła, więc żadne nie gaśnie w cieniu sąsiada
const plamaR = (l, r) => { const f = [l() * TAU, l() * TAU, l() * TAU], a = [0.18, 0.13, 0.09].map((v) => v * (0.6 + l())); return (t) => r * (1 + a[0] * Math.sin(2 * t + f[0]) + a[1] * Math.sin(3 * t + f[1]) + a[2] * Math.sin(5 * t + f[2])); };
const wKole = (r, f) => { const n = Math.ceil(r + 1); for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) f(x, y, Math.hypot(x, y), Math.atan2(y, x)); };
export const PEDZLE = {
  zdzbla: { nazwa: 'Źdźbła', opis: 'Trawa kładzie się tam, dokąd idzie ręka', duzy: 5, gestosc: 72, rozrzut: 45, wahanie: 0, rob(l, kat0, r) { const kat = rosnie(kat0, 0.8), n = 1 + Math.floor(l() * 2.4), px = Math.sin(kat), py = -Math.cos(kat), z = []; for (let i = 0; i < n; i++) { const u = n < 2 ? 0 : i / (n - 1) * 2 - 1, d = u * (n - 1) * 0.5; z.push(zdzblo(px * d, py * d, kat - u * 0.14 + (l() - 0.5) * 0.3, r * (0.8 + l() * 0.5), -u * 0.35 + (l() - 0.5) * 0.5, l() > 0.8 ? 1 : 0)); } return wachlarzyk([], z); } },
  kepka: { nazwa: 'Kępka', opis: 'Kilka źdźbeł z jednej nasady. Zawsze rośnie w górę, a za ręką się tylko pochyla', duzy: 7, gestosc: 40, rozrzut: 60, wahanie: 0, rob(l, kat0, r) { const kat = rosnie(kat0, 2.2, 0), o = [], n = 4 + Math.floor(l() * 2), c = Math.cos(kat), s = Math.sin(kat), b = Math.ceil((n - 1) / 2), z = []; for (let i = 1 - b; i <= b; i++) if (l() > 0.25) kropka(o, s * i - c, -c * i - s, Math.abs(i) < b - 1 ? -2 : -1, -3); for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, d = u * (n - 1) * 0.5; z.push(zdzblo(s * d, -c * d, kat - u * 0.35, r * (1 - 0.42 * Math.abs(u)) * (0.85 + l() * 0.3), -u * 1.1, l() > 0.7 ? 1 : 0)); } return wachlarzyk(o, z); } },
  liscie: { nazwa: 'Liście', opis: 'Blaszka z nerwem, jasna z jednej strony', duzy: 6, gestosc: 40, rozrzut: 70, wahanie: 1, rob(l, kat, r) { const o = [], a = kat + (l() - 0.5) * 1.6, c = Math.cos(a), s = Math.sin(a), dl = Math.max(1.5, r * (0.42 + l() * 0.16)), sz = Math.max(0.8, dl * (0.42 + l() * 0.12)), jest = []; wKole(dl + 1, (x, y) => { const u = x * c + y * s, v = -x * s + y * c, w = sz * Math.sqrt(Math.max(0, 1 - (u / dl) ** 2)) * (1 - 0.25 * (u / dl)); if (Math.abs(u) <= dl && Math.abs(v) <= w + 0.15) jest.push([x, y, u, v]); });
    for (const [x, y] of jest) kropka(o, x + 1, y + 1, -3, -2); const gora = c >= 0 ? -1 : 1; for (const [x, y, u, v] of jest) { const nerw = dl > 2.2 && Math.abs(v) < 0.5 && u < dl * 0.7; kropka(o, x, y, nerw ? -1 : v * gora > 0 ? 1 : 0, nerw ? 1 : 3); } return o; } },
  kamyki: { nazwa: 'Kamyki', opis: 'Światło z góry, cień pod spodem', duzy: 6, gestosc: 25, rozrzut: 80, wahanie: 1, rob(l, kat, r) { const o = [], pr = plamaR(l, Math.max(0.9, r * (0.3 + l() * 0.24))), sp = 0.72 + l() * 0.28; const n = Math.ceil(r); for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const Y = y / sp, d = Math.hypot(x, Y), R = pr(Math.atan2(Y, x)); if (d <= R) { kropka(o, x + 1, y + 1, -3, -3); } }
    for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) { const Y = y / sp, d = Math.hypot(x, Y), R = pr(Math.atan2(Y, x)); if (d <= R) { const s = R < 1.2 ? 0 : (-(x + Y * 1.3) / R); kropka(o, x, y, s > 0.75 ? 2 : s > 0.15 ? 1 : s > -0.7 ? 0 : -1, 3 + (d < R * 0.6 ? 1 : 0)); } } return o; } },
  plamy: { nazwa: 'Plamy', opis: 'Miękkie przejście kępami, o ton w górę albo w dół', duzy: 8, gestosc: 35, rozrzut: 70, wahanie: 1, bezReliefu: true, rob(l, kat, r) { const o = [], pr = plamaR(l, Math.max(0.8, r * (0.32 + l() * 0.22))), t = l() < 0.5 ? -1 : 1; wKole(r * 0.8, (x, y, d, a) => { const R = pr(a); if (d <= R) kropka(o, x, y, t, 0); }); return o; } },
  mech: { nazwa: 'Mech', opis: 'Gęsta poduszka: w środku wysoka, na brzegu rzadka', duzy: 7, gestosc: 45, rozrzut: 55, wahanie: 1, rob(l, kat, r) { const o = [], pr = plamaR(l, Math.max(1.2, r * 0.5)); wKole(r * 0.8, (x, y, d, a) => { const u = d / pr(a); if (u > 1 || l() < (u - 0.45) * 1.7) return; const g = l(); kropka(o, x, y, g > 0.82 ? 2 : g > 0.5 ? 1 : g > 0.2 ? 0 : -1, Math.round(1 + (1 - u) * 3 + g)); }); return o; } },
  rysy: { nazwa: 'Rysy', opis: 'Ciemna szczelina z jasnym brzegiem, biegnie za ręką', duzy: 6, gestosc: 20, rozrzut: 30, rob(l, kat, r) { const o = [], n = Math.max(3, Math.round(r * (1.1 + l()))), s = []; let x = -Math.cos(kat) * n / 2, y = -Math.sin(kat) * n / 2, a = kat; for (let i = 0; i < n; i++) { s.push([Math.round(x), Math.round(y)]); a = kat + clamp(a - kat + (l() - 0.5) * 1.5, -0.95, 0.95); x += Math.cos(a); y += Math.sin(a); if (l() > 0.86 && i > 1) { let bx = x, by = y; const b = a + (l() > 0.5 ? 0.9 : -0.9); for (let j = 0; j < 1 + l() * 3; j++) { bx += Math.cos(b); by += Math.sin(b); s.push([Math.round(bx), Math.round(by)]); } } }
    for (const [p, q] of s) kropka(o, p, q + 1, 1, 1); s.forEach(([p, q], i) => kropka(o, p, q, i < 1 || i > s.length - 2 ? -2 : -3, i < 1 || i > s.length - 2 ? -3 : -5)); return o; } },
  sloje: { nazwa: 'Słoje', opis: 'Długie włókna drewna wzdłuż ruchu', duzy: 8, gestosc: 40, rozrzut: 70, rob(l, kat, r) { const o = [], n = Math.max(3, Math.round(r * (1.2 + l() * 1.6))), t = l() < 0.6 ? -1 : 1; let x = -Math.cos(kat) * n / 2, y = -Math.sin(kat) * n / 2; const f = l() * TAU; for (let i = 0; i < n; i++) { const w = Math.sin(i / n * Math.PI * 2 + f) * 0.55; kropka(o, x - Math.sin(kat) * w, y + Math.cos(kat) * w, t * (i > n * 0.2 && i < n * 0.8 && l() > 0.35 ? 2 : 1), t < 0 ? -2 : 1); x += Math.cos(kat); y += Math.sin(kat); } return o; } },
  ziarno: { nazwa: 'Ziarno', opis: 'Drobne kropki sąsiednich tonów', duzy: 7, gestosc: 30, rozrzut: 60, rob(l, kat, r) { const o = [], n = Math.max(1, Math.round(r * 0.8)); for (let i = 0; i < n; i++) { const a = l() * TAU, d = Math.sqrt(l()) * r * 0.55, t = l() < 0.5 ? -1 : 1; kropka(o, Math.cos(a) * d, Math.sin(a) * d, t * (l() > 0.8 ? 2 : 1), t); } return o; } },
  kwiaty: { nazwa: 'Kwiaty', opis: 'Płatki w drugiej barwie (X zamienia), środek w pierwszej', duzy: 4, gestosc: 1, rozrzut: 100, rob(l, kat, r) { const o = [], pl = r < 5 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]].slice(0, r < 8 ? 8 : 12); for (const [x, y] of pl) kropka(o, x + 1, y + 1, -2, -2); for (const [x, y] of pl) kropka(o, x, y, x + y < 0 ? 1 : x + y > 1 ? -1 : 0, 4, 1); kropka(o, 0, 0, 2, 5); return o; } },
};

/* ---------- jego kawałek jako pędzel ----------
   { id, nazwa, odciski: [{ w, h, px: ['.ab…'], barwy: { a: '#…' }, wys?: ['7…'] }] }. Wiersze są tekstem, tak jak w kaflu, więc agent może taki pędzel napisać. */
export function pedzelZ(kawalek, { id, nazwa = 'Mój pędzel' } = {}) { // kawalek: { w, h, px: wiersze, barwy, wys? }; pusty brzeg odpada
  const { w, h, px } = kawalek; let a = w, b = h, c = -1, d = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ([...px[y]][x] !== '.') { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } if (c < 0) return null;
  const uzyte = new Set(), tnij = (t) => [...t].slice(a, c + 1).join(''), wiersze = px.slice(b, d + 1).map(tnij); for (const t of wiersze) for (const z of t) if (z !== '.') uzyte.add(z);
  return { id, nazwa, odciski: [{ w: c - a + 1, h: d - b + 1, px: wiersze, barwy: Object.fromEntries([...uzyte].map((z) => [z, kawalek.barwy[z]])), ...(kawalek.wys ? { wys: kawalek.wys.slice(b, d + 1).map(tnij) } : {}) }] };
}
const OSM = [[1, 0, 0, 1], [0, 1, -1, 0], [-1, 0, 0, -1], [0, -1, 1, 0], [-1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, -1, -1, 0]], ODCISK = new WeakMap(); // cztery obroty i ich odbicia
function rozlozony(o) { // piksele odcisku względem środka, jego oś i ton każdego piksela względem barwy, której ma najwięcej
  let w = ODCISK.get(o); if (w) return w; const l = [], ile = {}; o.px.forEach((t, y) => [...t].forEach((z, x) => { if (z !== '.') { const v = o.wys && o.wys[y] ? parseInt(o.wys[y][x], 16) : 7; l.push([x - (o.w - 1) / 2, y - (o.h - 1) / 2, z, (Number.isFinite(v) ? v : 7) - 7]); ile[z] = (ile[z] || 0) + 1; } }));
  const glowna = Object.keys(ile).sort((a, b) => ile[b] - ile[a])[0], L0 = lab(o.barwy[glowna] || '#888888')[0]; let xx = 0, yy = 0, xy = 0; for (const [x, y] of l) { xx += x * x; yy += y * y; xy += x * y; } w = { l, kat: 0.5 * Math.atan2(2 * xy, xx - yy), dlugi: Math.abs(xx - yy) + 2 * Math.abs(xy) > 0.25 * (xx + yy), ton: Object.fromEntries(Object.entries(o.barwy).map(([z, b]) => [z, clamp(Math.round((lab(b)[0] - L0) / KROK), -4, 4)])) }; ODCISK.set(o, w); return w;
}
// pędzel z innego okna albo od agenta: jeden zły odcisk wywracał półkę, a po odświeżeniu całe okno (atak z 27 XII)
export const dobryPedzel = (p) => !!p && Array.isArray(p.odciski) && p.odciski.length > 0 && p.odciski.length <= 256 && p.odciski.every((o) => o && o.w > 0 && o.w <= 64 && o.h > 0 && o.h <= 64 && Array.isArray(o.px) && o.px.every((t) => typeof t === 'string') && o.barwy && typeof o.barwy === 'object' && Object.values(o.barwy).every((b) => /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(b)) && (!o.wys || (Array.isArray(o.wys) && o.wys.every((t) => typeof t === 'string'))));
function wlasny(p, l, kat, r, { barwy = true } = {}) { const o = p.odciski[Math.floor(l() * p.odciski.length)], q = rozlozony(o); let naj = [9, OSM[0]]; const zacznij = Math.floor(l() * 8); // z ośmiu ustawień to, którego oś leży najbliżej ręki; okrągły kawałek staje jakkolwiek
  if (q.dlugi) for (let i = 0; i < 8; i++) { const m = OSM[(i + zacznij) % 8], k = Math.atan2(m[2] * Math.cos(q.kat) + m[3] * Math.sin(q.kat), m[0] * Math.cos(q.kat) + m[1] * Math.sin(q.kat)), d = Math.abs(zaw(k - kat + Math.PI / 2, Math.PI) - Math.PI / 2); if (d < naj[0] - 0.05) naj = [d, m]; } else naj[1] = OSM[zacznij];
  const [m0, m1, m2, m3] = naj[1], px = (o.w % 2 ? 0 : 0.5), py = (o.h % 2 ? 0 : 0.5), ob = m0 ? [px, py] : [py, px]; return q.l.map(([x, y, z, g]) => [Math.round(m0 * x + m1 * y + ob[0]), Math.round(m2 * x + m3 * y + ob[1]), barwy ? 0 : q.ton[z], g, barwy ? o.barwy[z] : 0]); }

/* ---------- ręka ----------
   const r = ruszPedzel(pedzel, { duzy, gestosc, rozrzut, wahanie, los, kat }); r.dalej([x, y]) oddaje nowe piksele [[x, y, ton, wyżej, inna|barwa, nr], …], gdy ręka przejdzie dalej;
   nr mówi, z którego są odcisku, więc odcisk leżący na krawędzi kafla da się położyć w całości także na jego odmianach. */
export const kraty = (p, u = {}) => ({ duzy: clamp(Math.round(u.duzy ?? p.duzy ?? 5), 1, 24), gestosc: clamp(u.gestosc ?? p.gestosc ?? 40, 1, 100), rozrzut: clamp(u.rozrzut ?? p.rozrzut ?? 50, 0, 100), wahanie: clamp(u.wahanie ?? p.wahanie ?? 0, 0, 3) });
export const jedenOdcisk = (p, l, kat, duzy, wahanie = 0, o = {}) => { const d = wahanie ? Math.round(((o.fala ?? l()) - 0.5) * 2.6 * wahanie + (l() - 0.5) * 0.9) : 0, w = p.odciski ? wlasny(p, l, kat, duzy, o) : p.rob(l, kat, duzy); return d ? w.map((q) => (typeof q[4] === 'string' ? q : [q[0], q[1], clamp(q[2] + d, -4, 4), q[3], q[4]])) : w; };
// Wahanie tonu idzie kępami, nie osobno na każdy odcisk: losowe plamki wyglądają jak śmieci (budowniczy z Conquest Reforged mówią to samo o swoich murach). Fala zawija się z kaflem.
export function fala(los, w, h, oczko = 9) { const l = losuj(los * 131 + 7), a = Math.max(2, Math.round(w / oczko)), b = Math.max(2, Math.round(h / oczko)), t = Array.from({ length: a * b }, () => l()), s = (u) => u * u * (3 - 2 * u); return (x, y) => { const u = zaw(x, w) / w * a, v = zaw(y, h) / h * b, i = Math.floor(u), j = Math.floor(v), p = s(u - i), q = s(v - j), g = (m, n) => t[zaw(n, b) * a + zaw(m, a)]; return (g(i, j) * (1 - p) + g(i + 1, j) * p) * (1 - q) + (g(i, j + 1) * (1 - p) + g(i + 1, j + 1) * p) * q; }; }
export const wielkosc = (p, duzy) => (p.odciski ? Math.max(...p.odciski.map((o) => Math.max(o.w, o.h))) : duzy);
export function ruszPedzel(p, { los = 1, kat = -0.9, barwy = true, w = 32, h = 32, ...u } = {}) {
  const { duzy, gestosc, rozrzut, wahanie } = kraty(p, u), l = losuj(los), wz = wielkosc(p, duzy), krok = Math.max(1, wz * (0.95 - 0.8 * gestosc / 100)), ile = gestosc > 60 ? 2 : 1, prom = wz * 0.9 * rozrzut / 100; let ost = null, droga = 0, a = kat, nr = 0; const F = wahanie ? fala(los, w, h) : null;
  const stan = (x, y, pierwszy) => { const o = []; for (let i = 0; i < ile; i++) { const f = l() * TAU, d = pierwszy && !i ? 0 : Math.sqrt(l()) * prom, X = Math.round(x + Math.cos(f) * d), Y = Math.round(y + Math.sin(f) * d); for (const q of jedenOdcisk(p, l, a, duzy, wahanie, { barwy, fala: F ? F(X, Y) : undefined })) o.push([q[0] + X, q[1] + Y, q[2], q[3], q[4], nr]); nr++; } return o; };
  return { get kat() { return a; }, skok([x, y]) { ost = [x, y]; droga = 0; }, dalej([x, y]) {
    if (!ost) { ost = [x, y]; return stan(x, y, true); } const o = [], dx = x - ost[0], dy = y - ost[1], d = Math.hypot(dx, dy); if (!d) return o;
    const k = Math.atan2(dy, dx), ile0 = clamp(d / 3, 0.25, 1); a += (zaw(k - a + Math.PI, TAU) - Math.PI) * ile0; let s = krok - droga; for (; s <= d; s += krok) o.push(...stan(ost[0] + dx * s / d, ost[1] + dy * s / d)); droga = d - (s - krok); ost = [x, y]; return o; } };
}
// ile pikseli zakrywa średnio jeden odcisk
const DUZE = new Map(); function jakDuzy(p, duzy, wahanie) { const k = (p.odciski ? JSON.stringify(p.odciski) : p.nazwa) + '|' + duzy; let v = DUZE.get(k); if (!v) { const l = losuj(5); let s = 0; for (let i = 0; i < 12; i++) s += new Set(jedenOdcisk(p, l, l() * TAU, duzy, wahanie).map((q) => q[0] + ',' + q[1])).size; v = Math.max(1, s / 12); if (DUZE.size > 300) DUZE.clear(); DUZE.set(k, v); } return v; }
// cały kafel naraz: odciski stają w równych odstępach (każdy tam, gdzie najluźniej), od góry w dół, więc bliższe źdźbła leżą na dalszych
export function rozsyp(p, { w, h, los = 1, kat = -0.9, wachlarz = 0.55, barwy = true, maska = null, ...u } = {}) {
  const { duzy, gestosc, wahanie } = kraty(p, u), l = losuj(los), wz = wielkosc(p, duzy), pole = maska ? maska.reduce((a, v) => a + (v ? 1 : 0), 0) : w * h, F = wahanie ? fala(los, w, h) : null, n = clamp(Math.round(pole / jakDuzy(p, duzy, wahanie) * -Math.log(1 - Math.min(0.94, gestosc / 100 * 0.94))), 1, 4000), st = []; // gęstość to pokrycie: 25% kładzie ćwierć kafla, a nie kaszę (obca ręka, 26 XII)
  const odl = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return Math.hypot(Math.min(dx, w - dx), Math.min(dy, h - dy)); }; let proby = 0;
  while (st.length < n && proby++ < n * 3) { let naj = null; for (let i = 0; i < 7; i++) { const q = [Math.floor(l() * w), Math.floor(l() * h)]; if (maska && !maska[q[1] * w + q[0]]) continue; let d = 1e9; for (let j = Math.max(0, st.length - 400); j < st.length; j++) d = Math.min(d, odl(q, st[j])); if (!naj || d > naj[0]) naj = [d, q]; } if (naj) st.push(naj[1]); }
  const o = []; st.sort((a, b) => a[1] - b[1] || a[0] - b[0]).forEach(([x, y], nr) => { for (const q of jedenOdcisk(p, l, kat + (l() - 0.5) * 2 * wachlarz, duzy, wahanie, { barwy, fala: F ? F(x, y) : undefined })) o.push([q[0] + x, q[1] + y, q[2], q[3], q[4], nr]); }); return o;
}

const OBOK = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
const cechyZ = (n, cecha) => { const F = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = cecha(i); for (let j = 0; j < 4; j++) F[i * 4 + j] = c[j] || 0; } return F; };
// Cegły, dachówki i płytki mają układ, który ma zostać: o ile trzeba przesunąć taki kafel, żeby znowu do siebie pasował (autokorelacja z zawinięciem). Trawa i ziemia takiego przesunięcia nie mają: wtedy `kroki`
// są puste i wolno brać zewsząd. `rama`: kafel jest jedną rzeczą (szyba, lampa, blacha z nitami) z liniami przez cały bok i bez powtórzeń w środku, więc z jego kawałków drugiego się nie ułoży
export function uklad(w, h, cecha, F = cechyZ(w * h, cecha)) {
  const n = w * h, G = Float32Array.from(F), m = [0, 0, 0, 0]; let v0 = 0; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) m[j] += G[i * 4 + j] / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { G[i * 4 + j] -= m[j]; v0 += G[i * 4 + j] ** 2; } if (v0 < 1e-6 || n > 4096) return { kroki: [], rama: false }; let linie = 0; for (let j = 0; j < 4; j++) { for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y < h; y++) s += G[(y * w + x) * 4 + j]; linie += s * s / h; } for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) s += G[(y * w + x) * 4 + j]; linie += s * s / w; } } linie /= v0;
  const l = []; let naj = 0; for (let oy = 0; oy < h; oy++) for (let ox = 0; ox < w; ox++) { if (Math.min(ox, w - ox) + Math.min(oy, h - oy) < Math.min(w, h) / 4) continue; /* bliżej duża plama jest podobna sama do siebie, a to nie układ */ let s = 0; for (let y = 0; y < h; y++) { const b0 = ((y + oy) % h) * w; for (let x = 0; x < w; x++) { const a = (y * w + x) * 4, b = (b0 + (x + ox) % w) * 4; s += G[a] * G[b] + G[a + 1] * G[b + 1] + G[a + 2] * G[b + 2] + G[a + 3] * G[b + 3]; } } s /= v0; if (s > naj) naj = s; l.push([s, ox, oy]); }
  return { kroki: naj < 0.4 ? [] : l.filter((q) => q[0] >= naj * 0.8).sort((a, b) => b[0] - a[0]).map(([, x, y]) => [x, y]), rama: linie > 0.6 && naj < 0.6 };
}
/* ---------- więcej takich ----------
   Z jego kafla inny, z jego własnych kresek: każdy piksel jest wzięty z jakiegoś miejsca tego samego kafla, razem z tym, co wokół (synteza z przykładu; ten sam pomysł, co Wave Function Collapse, tylko
   pilnuje sąsiadów zamiast reguł). Brzeg zostaje, więc odmiany pasują do siebie i do wzoru z każdej strony. klucz(i): liczba albo trójka, po których poznaje się, że dwa piksele są podobne.
   Oddaje dla każdego piksela numer tego, z którego jest wzięty: barwa, relief, połysk i warstwy przenoszą się wtedy razem. */
export function wiecejTakich(w, h, cecha, { los = 1, brzeg = 2, okno = 2, rundy = 7, z = null, kroki = null } = {}) { // z: { S, stoi } zaczyna od gotowego ułożenia i rusza tylko to, co nie stoi (spokojnyBrzeg)
  const n = w * h, l = losuj(los * 7919 + 17), F = cechyZ(n, cecha), Q = kroki || uklad(w, h, cecha, F).kroki, zU = (i) => { const [a, b] = Q[Math.floor(l() * Q.length)]; return at((i % w) + a, Math.floor(i / w) + b); }; // Q: tam, gdzie jest układ, kawałek przychodzi tylko z takiego miejsca, w którym cegła jest cegłą
  const S = z ? z.S : new Int32Array(n), stoi = z ? z.stoi : new Uint8Array(n), at = (x, y) => zaw(y, h) * w + zaw(x, w), roz = (a, b) => { const p = a * 4, q = b * 4; let s = 0; for (let j = 0; j < 4; j++) { const d = F[p + j] - F[q + j]; s += d * d; } return s; };
  if (!z) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) stoi[y * w + x] = x < brzeg || y < brzeg || x >= w - brzeg || y >= h - brzeg ? 1 : 0;
  const blisko = (i, s) => { const dx = zaw((s % w) - (i % w), w), dy = zaw(Math.floor(s / w) - Math.floor(i / w), h); return Math.min(dx, w - dx) + Math.min(dy, h - dy) < 4; }; // to samo miejsce nie jest nowym wzorem
  const kl = Math.max(4, Math.round(Math.min(w, h) / 4)); if (!z) for (let by = 0; by < h; by += kl) for (let bx = 0; bx < w; bx += kl) { let ox, oy; if (Q.length) [ox, oy] = Q[Math.floor(l() * Q.length)]; else do { ox = Math.floor(l() * w); oy = Math.floor(l() * h); } while (Math.min(ox, w - ox) + Math.min(oy, h - oy) < Math.min(w, h) / 5); for (let y = by; y < Math.min(h, by + kl); y++) for (let x = bx; x < Math.min(w, bx + kl); x++) { const i = y * w + x; S[i] = stoi[i] ? i : at(x + ox, y + oy); } }
  const koszt = (x, y, s) => { const sx = s % w, sy = Math.floor(s / w); let k = 0, wa = 0; for (let j = -okno; j <= okno; j++) for (let i = -okno; i <= okno; i++) { if (!i && !j) continue; const q = 1 / (i * i + j * j); k += q * roz(S[at(x + i, y + j)], at(sx + i, sy + j)); wa += q; } return k / wa; };
  for (let r = 0; r < rundy; r++) for (let m = 0; m < n; m++) { const i = r % 2 ? n - 1 - m : m; if (stoi[i]) continue; const x = i % w, y = Math.floor(i / w); let naj = S[i], kn = koszt(x, y, naj); const proba = (s) => { if (s === naj || blisko(i, s)) return; const k = koszt(x, y, s); if (k < kn) { kn = k; naj = s; } };
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) { const s = S[at(x + a, y + b)]; proba(at((s % w) - a, Math.floor(s / w) - b)); } for (let q = 0; q < (Q.length ? Math.min(6, Q.length) : 10); q++) proba(Q.length ? zU(i) : Math.floor(l() * n)); S[i] = naj; }
  // okruch: piksel, który u siebie był częścią kamienia albo źdźbła, a tu stoi sam. Bierze to, co ma sąsiad, który pasuje najlepiej
  const sasiadow = (x, y, s, w0) => { let k = 0; for (const [a, b] of OBOK) if (roz(w0(x + a, y + b), s) < 0.012) k++; return k; }; for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { if (stoi[i]) continue; const x = i % w, y = Math.floor(i / w), s = S[i]; if (sasiadow(x, y, s, (a, b) => S[at(a, b)]) > 0 || sasiadow(s % w, Math.floor(s / w), s, at) < 2) continue; let kn = 1e9, naj = s; for (const [a, b] of OBOK) { const q = S[at(x + a, y + b)], k = koszt(x, y, q); if (k < kn) { kn = k; naj = q; } } S[i] = naj; }
  return S;
}

/* ---------- spokojny brzeg ----------
   Odmiany mają wspólny brzeg, więc to, co na nim leży, wraca w każdym kaflu: ciemna plama w rogu stoi z daleka w równej kracie, choćby odmian było sto (obca ręka, 26 XII). Kafel zawija się w obie strony,
   więc jego krawędź można poprowadzić przez dowolne miejsce. `krata` liczy, jak bardzo wyróżnia się to, co leży na krawędzi, i znajduje w tym samym kaflu miejsce najspokojniejsze: { tu, naj, dx, dy, rama };
   `spokojnyBrzeg` kładzie je na krawędź i domyka przejście, a środek zostaje. Oddaje to samo co wiecejTakich: numery pikseli wzoru. */
export function krata(w, h, cecha, { brzeg = 2 } = {}) {
  const n = w * h, F = cechyZ(n, cecha), sr = [0, 0, 0]; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) sr[j] += F[i * 4 + j] / n; // oko z daleka widzi plamy, nie piksele: średnia z pięciu na pięć
  const e = new Float32Array(n), R = 2; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < 3; j++) { let v = 0; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) v += F[(zaw(y + b, h) * w + zaw(x + a, w)) * 4 + j]; s += (v / 25 - sr[j]) ** 2; } e[y * w + x] = s; }
  const kol = new Float32Array(w), wie = new Float32Array(h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { kol[x] += e[y * w + x] ** 2 / h; wie[y] += e[y * w + x] ** 2 / w; } // kwadrat: jedna mocna plama widać bardziej niż lekki szum na całej długości
  const pas = (t, i, m) => { let s = 0; for (let q = -brzeg; q < brzeg; q++) s += t[zaw(i + q, m)]; return s / (2 * brzeg); }, ko = Array.from({ length: w }, (_, x) => pas(kol, x, w)), wi = Array.from({ length: h }, (_, y) => pas(wie, y, h)), naj = (t) => t.reduce((a, v, i) => (v < t[a] ? i : a), 0), { kroki: Q, rama } = uklad(w, h, cecha, F), [dx, dy] = Q.length ? Q.reduce((a, q) => (ko[q[0]] + wi[q[1]] < ko[a[0]] + wi[a[1]] ? q : a), [0, 0]) : [naj(ko), naj(wi)], p = (v) => Math.sqrt(Math.sqrt(v / 2));
  return { tu: p(ko[0] + wi[0]), naj: p(ko[dx] + wi[dy]), dx, dy, rama };
}
export function spokojnyBrzeg(w, h, cecha, { los = 1, brzeg = 2, dokad = krata(w, h, cecha, { brzeg }) } = {}) {
  const n = w * h, pas = brzeg + Math.max(3, Math.round(Math.min(w, h) / 6)), S = new Int32Array(n), stoi = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, d = Math.min(x, y, w - 1 - x, h - 1 - y), kr = zaw(y + dokad.dy, h) * w + zaw(x + dokad.dx, w); S[i] = d < Math.ceil((brzeg + pas) / 2) ? kr : i; stoi[i] = d < brzeg || d >= pas ? 1 : 0; }
  return wiecejTakich(w, h, cecha, { los, z: { S, stoi } });
}
// ile z daleka widać w murze ułożonym z odmian: średnia z nich w każdym miejscu kafla, a potem to, jak bardzo te miejsca różnią się od siebie. Zero to mur bez kraty
export function widacWMurze(w, h, cecha, { ile = 3, los = 11 } = {}) {
  const n = w * h, F = cechyZ(n, cecha), s = new Float32Array(n * 3); for (let q = 0; q < ile; q++) { const S = wiecejTakich(w, h, cecha, { los: los + q }); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) s[i * 3 + j] += F[S[i] * 4 + j] / ile; }
  const g = new Float32Array(n * 3), m = [0, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let j = 0; j < 3; j++) { let v = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) v += s[(zaw(y + b, h) * w + zaw(x + a, w)) * 3 + j]; g[(y * w + x) * 3 + j] = v / 25; m[j] += v / 25 / n; } let o = 0; for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) o += (g[i * 3 + j] - m[j]) ** 2; return Math.sqrt(o / n);
}

/* ---------- hodowla: materiał z genów ----------
   Trawa to dwadzieścia liczb z zakresem. Pokolenie to 24 kafle możliwie różne dla oka, a nie możliwie dobre; człowiek wskazuje dwa, trzy, a z nich rodzą się następne. Dlaczego: Jozz, 22 XII:
   „ja czesto sam nie wiem czego chcę (…) czesciej potrafię powiedzieć czego nie chcę gdy dostanę coś w ręcę”, a 26 XII o swojej trawie: „wyszła mi słabo”. (Opus Code, 27 XII 2026)
   Ten sam gen, los i barwa dają zawsze te same piksele. Nowy materiał: dopisz jego geny do GENY i rysowanie jednej kępy do KEPY. */
export const GENY = { // [od, do, grupa]: grupa dziedziczy się razem, żeby dziecko było podobne do któregoś z rodziców, a nie do ich średniej
  trawa: {
    dlugosc: [2, 15, 'zdzblo'], rozne: [0, 0.8, 'zdzblo'], wygiecie: [-0.35, 0.35, 'zdzblo'], chwiejne: [0, 0.4, 'zdzblo'], grube: [0, 1, 'zdzblo'], ile: [1, 7, 'kepa'], wachlarz: [0, 1.7, 'kepa'], nasada: [0, 5, 'kepa'],
    kierunek: [-2.6, -0.5, 'uklad'], balagan: [0, 1.5, 'uklad'], gestosc: [0.6, 2.8, 'uklad'], skupienie: [0, 1, 'uklad'], cien: [0, 4, 'swiatlo'], dlugicien: [0.1, 1, 'swiatlo'], koniec: [0, 3, 'swiatlo'], jasne: [0, 0.6, 'swiatlo'], fala: [0, 3, 'swiatlo'],
    spod: [-3, 0.4, 'spod'], plamy: [0, 1, 'spod'], suche: [0, 0.35, 'barwa'], obrot: [-0.13, 0.13, 'barwa'] },
  // kamień, kora, deski i woda (27 XII 2026, Kornik): te same gniazda GENY/KEPY, więc działają w Hodowli, pędzlu i rozpoznawaniu z kafla
  kamien: {
    dlugosc: [3, 8, 'bryla'], plaski: [0.55, 1.75, 'bryla'], kanciasty: [0, 1, 'bryla'], wypukly: [0.3, 1, 'bryla'],
    ile: [1, 3, 'uklad'], gestosc: [1.1, 2.8, 'uklad'], skupienie: [0, 0.65, 'uklad'], fuga: [0, 2, 'fuga'], pekniecie: [0, 0.8, 'faktura'], ziarno: [0, 1, 'faktura'],
    cien: [1, 3, 'swiatlo'], blysk: [0, 3, 'swiatlo'], fala: [0, 2.0, 'swiatlo'], spod: [-3, -1, 'spod'], plamy: [0, 0.7, 'spod'], mech: [0, 0.35, 'barwa'], ton: [-1.4, 1.6, 'jasnosc'], obrot: [-0.13, 0.13, 'barwa'] },
  kora: {
    dlugosc: [5, 15, 'bruzda'], grubosc: [1, 4, 'bruzda'], falowanie: [0, 0.45, 'bruzda'], skos: [-0.25, 0.25, 'bruzda'],
    ile: [1, 4, 'uklad'], gestosc: [1.0, 2.6, 'uklad'], skupienie: [0, 0.8, 'uklad'], rysa: [1, 4, 'swiatlo'], krawedz: [0, 3, 'swiatlo'], fala: [0, 2.5, 'swiatlo'],
    luski: [0, 1, 'faktura'], wlokno: [0, 1, 'faktura'], spod: [-4, -1, 'spod'], plamy: [0, 0.9, 'spod'], porost: [0, 0.35, 'barwa'], ton: [-1.4, 1.6, 'jasnosc'], obrot: [-0.13, 0.13, 'barwa'] },
  deski: {
    dlugosc: [5, 13, 'deska'], szerokosc: [2, 5, 'deska'], pion: [0, 1, 'deska'], ile: [1, 3, 'uklad'], gestosc: [1.2, 2.8, 'uklad'], skupienie: [0, 0.55, 'uklad'],
    fuga: [1, 3, 'fuga'], fazka: [0, 2.5, 'swiatlo'], fala: [0, 1.8, 'swiatlo'], sloje: [0, 1, 'faktura'], sek: [0, 0.55, 'faktura'], gwozdz: [0, 0.6, 'faktura'],
    spod: [-2, 0, 'spod'], plamy: [0, 0.5, 'spod'], jasne: [0, 0.35, 'barwa'], ton: [-1.4, 1.6, 'jasnosc'], obrot: [-0.13, 0.13, 'barwa'] },
  woda: {
    dlugosc: [4, 14, 'fala'], wygieta: [-0.35, 0.35, 'fala'], skos: [-0.45, 0.45, 'fala'], grubosc: [1, 3, 'fala'],
    ile: [1, 4, 'uklad'], gestosc: [0.9, 2.5, 'uklad'], skupienie: [0, 0.85, 'uklad'], cien: [0, 3, 'swiatlo'], blysk: [1, 4, 'swiatlo'], fala: [0, 2.5, 'swiatlo'],
    piana: [0, 0.5, 'piana'], iskry: [0, 1, 'piana'], spod: [-3, 0, 'spod'], plamy: [0, 1, 'spod'], ton: [-1.4, 1.6, 'jasnosc'], obrot: [-0.13, 0.13, 'barwa'] } };
export const KEPY = { // jedna kępa względem nasady: [[x, y, ton, wyżej, sucha], …]; późniejszy piksel leży na wcześniejszym
  trawa(g, l, f = 0) {
    const o = [], kat = g.kierunek + (l() - 0.5) * 2 * g.balagan, m = Math.max(1, Math.round(g.ile * (0.7 + 0.6 * l()))), c = Math.round(g.cien), daj = (x, y, t, z, s) => o.push([Math.round(x), Math.round(y), clamp(t + f, -4, 4), z, s]);
    for (let q = 0; q < m; q++) { const u = m < 2 ? 0 : q / (m - 1) - 0.5, s = l() < g.suche ? 1 : 0, dl = Math.max(2, Math.round(g.dlugosc * (1 - g.rozne * l()) * (1 - Math.abs(u) * 0.4))), j = l() < g.jasne ? 1 : 0, p = []; let x = u * g.nasada, y = 0, a = kat + u * g.wachlarz + (l() - 0.5) * 0.3;
      for (let i = 0; i < dl; i++) { p.push([x, y]); x += Math.cos(a); y += Math.sin(a); a += (g.wygiecie * (u < 0 ? -1 : 1) + (l() - 0.5) * g.chwiejne) * 0.5; }
      if (c) for (let i = 0; i < Math.ceil(dl * g.dlugicien); i++) daj(p[i][0] + 1, p[i][1] + 1, -c, -2, 0);
      p.forEach(([x0, y0], i) => { const v = i / (dl - 1), t = j + Math.round(-1 + v * (1 + g.koniec)); if (g.grube > 0.55 && v < 0.6) daj(x0 + 1, y0, t - 1, Math.round(1 + 2 * v), s); daj(x0, y0, t, Math.round(1 + 3 * v), s); }); }
    return o; },
  kamien(g, l, f = 0) {
    const o = [], m = Math.max(1, Math.round(g.ile * (0.7 + 0.6 * l()))), p = 2 + g.kanciasty * 2.5, c = Math.round(g.cien), daj = (x, y, t, z, s) => o.push([Math.round(x), Math.round(y), clamp(t + f, -4, 4), z, s]);
    for (let q = 0; q < m; q++) { const ox = q ? (l() - 0.5) * g.dlugosc * 1.3 : 0, oy = q ? (l() - 0.5) * g.dlugosc * 1.1 : 0, sp = Math.sqrt(g.plaski), rx = clamp(Math.round(g.dlugosc * 0.48 * sp * (0.75 + 0.4 * l())), 1, 5), ry = clamp(Math.round(g.dlugosc * 0.48 / sp * (0.75 + 0.4 * l())), 1, 5), dt = Math.round((l() - 0.5) * 1.6), maR = l() < g.pekniecie, kr = (l() - 0.5) * 1.6, ko = (l() - 0.5) * 1.4;
      for (let dy = -ry - 1; dy <= ry + 1; dy++) for (let dx = -rx - 1; dx <= rx + 1; dx++) { const r = (Math.abs(dx / (rx + 0.4)) ** p + Math.abs(dy / (ry + 0.4)) ** p) ** (1 / p); if (r > 1.18) continue;
        if (r > 0.92) { if (g.fuga > 0.3) daj(ox + dx, oy + dy, -c, -3, l() < g.mech ? 1 : 0); continue; }
        let t = dt + Math.round(-(dx / (rx + 1) + dy / (ry + 1)) * g.blysk * 0.85) + (l() < g.ziarno * 0.35 ? (l() < 0.5 ? -1 : 1) : 0), z = Math.round((1 - r * r) * 5 * g.wypukly);
        if (maR && Math.abs(dy - kr * dx - ko) < 0.55) { t -= 2; z -= 2; }
        daj(ox + dx, oy + dy, t, z, 0); } }
    return o; },
  kora(g, l, f = 0) {
    const o = [], m = Math.max(1, Math.round(g.ile * (0.7 + 0.6 * l()))), ry = Math.round(g.rysa), kr = Math.round(g.krawedz * 0.7), daj = (x, y, t, z, s) => o.push([Math.round(x), Math.round(y), clamp(t + f, -4, 4), z, s]);
    for (let q = 0; q < m; q++) { const dl = Math.max(3, Math.round(g.dlugosc * (0.7 + 0.5 * l()))), gr = Math.max(1, Math.round(g.grubosc * (0.75 + 0.5 * l()))), x0 = (q - (m - 1) / 2) * (gr + 1.5), ph = l() * TAU, dt = Math.round((l() - 0.5) * 1.6);
      for (let i = 0; i < dl; i++) { const yy = i - Math.floor(dl / 2), xx = x0 + yy * g.skos + Math.sin(i * 0.55 + ph) * g.falowanie * 2.4, luska = g.luski > 0.2 && l() < g.luski * 0.16;
        daj(xx + gr, yy, -ry, -3, 0);
        for (let k = 0; k < gr; k++) { const s = l() < g.porost * 0.16 ? 1 : 0, z = luska ? -2 : Math.round(2 + (1 - Math.abs(k - (gr - 1) / 2) / Math.max(1, gr)) * 2);
          const t = luska ? -ry + 1 : dt + (k === 0 ? kr : k === gr - 1 ? -1 : 0) + (l() < g.wlokno * 0.35 ? (l() < 0.5 ? -1 : 1) : 0);
          daj(xx + k, yy, t, z, s); } } }
    return o; },
  deski(g, l, f = 0) {
    const o = [], m = Math.max(1, Math.round(g.ile)), pion = g.pion > 0.75, sz = Math.max(2, Math.round(g.szerokosc)), fu = Math.round(g.fuga), fa = Math.round(g.fazka * 0.7), daj = (u, v, t, z, s) => o.push(pion ? [Math.round(v), Math.round(u), clamp(t + f, -4, 4), z, s] : [Math.round(u), Math.round(v), clamp(t + f, -4, 4), z, s]);
    for (let q = 0; q < m; q++) { const dl = clamp(Math.round(g.dlugosc * (0.75 + 0.4 * l())), 4, 14), v0 = Math.round((q - (m - 1) / 2) * (sz + 1)), u0 = -Math.floor(dl / 2) + Math.round((l() - 0.5) * 3), dt = Math.round((l() - 0.5) * 1.6), ja = l() < g.jasne ? 1 : 0, maS = l() < g.sek && sz >= 3, ku = Math.floor(l() * Math.max(1, dl - 2)) + 1, kv = Math.floor(l() * Math.max(1, sz - 2)) + 1, ph = l() * TAU, koniec = l() < 0.55;
      for (let v = 0; v <= sz; v++) for (let u = 0; u < dl; u++) { if (v === sz) { daj(u0 + u, v0 + v, -fu, -4, 0); continue; }
        if (koniec && u === 0) { daj(u0 + u, v0 + v, -fu, -3, 0); continue; }
        let t = dt + (v === 0 ? fa : v === sz - 1 ? -1 : 0) + (Math.sin(u * 0.45 + v * 1.3 + ph) * g.sloje > 0.45 ? 1 : Math.sin(u * 0.45 + v * 1.3 + ph) * g.sloje < -0.45 ? -1 : 0), z = v === 0 ? 2 : v === sz - 1 ? 1 : 2;
        if (maS && Math.abs(u - ku) <= 1 && v === kv) { t = -3; z = 0; }
        daj(u0 + u, v0 + v, t, z, ja); }
      if (l() < g.gwozdz && sz >= 3) daj(u0 + 2, v0 + Math.floor(sz / 2), -fu, 3, 0); }
    return o; },
  woda(g, l, f = 0) {
    const o = [], m = Math.max(1, Math.round(g.ile * (0.7 + 0.6 * l()))), c = Math.round(g.cien), bl = Math.round(g.blysk), daj = (x, y, t, z, s) => o.push([Math.round(x), Math.round(y), clamp(t + f, -4, 4), z, s]);
    for (let q = 0; q < m; q++) { const dl = Math.max(3, Math.round(g.dlugosc * (0.65 + 0.6 * l()))), gr = Math.max(1, Math.round(g.grubosc)), ox = (l() - 0.5) * 4, oy = (q - (m - 1) / 2) * (gr + 1.6);
      for (let i = 0; i < dl; i++) { const u = dl < 2 ? 0 : i / (dl - 1) - 0.5, x = ox + u * dl, y = oy + u * dl * g.skos + (u * u - 0.12) * dl * g.wygieta * 2, srodek = 1 - Math.abs(u) * 1.8;
        if (c) daj(x, y + gr, -c, -2, 0);
        for (let k = 0; k < gr; k++) { const iskra = k === 0 && Math.abs(u) < 0.3 && l() < g.iskry * 0.45;
          daj(x, y + k, iskra ? Math.min(4, bl + 1) : Math.round(srodek * bl * 0.75), iskra ? 3 : Math.round(1 + Math.max(0, srodek) * 2), iskra && l() < g.piana ? 1 : 0); } } }
    return o; } };

/* Ciągła powierzchnia: kępa rośnie do sąsiadów i razem z nimi dzieli kafel, zamiast zamalowywać poprzednie. KEPY[rodzaj].powierzchnia mówi, jak duże są pola i co leży w każdym ich punkcie;
   ta sama kępa zostaje odciskiem pędzla. Trawa nie ma tego gniazda i dalej kładzie źdźbła jedno na drugim. */
const zawS = (v, m) => v >= 0 && v < m ? v : v < 0 && v >= -m ? v + m : v >= m && v < 2 * m ? v - m : zaw(v, m);
function rosnijPowierzchnie(S, g, l, w, h, px, wy, su, F, G) {
  const u = S.uklad(g), pion = !!u.pion, W = pion ? h : w, H = pion ? w : h;
  const nx = Math.max(1, Math.round(W / u.szer)), ny = Math.max(1, Math.round(H / u.wys)), cw = W / nx, ch = H / ny;
  const ox = l() * W, oyLos = l() * H, oy = u.proste ? 0 : oyLos, C = [], out = new Int8Array(3), wlasne = new Uint16Array(w * h);
  const rzedy = Array.from({ length: ny }, () => ({ ox: l() * W }));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = S.komorka(g, l);
    c.x = u.proste ? zawS(rzedy[j].ox + (i + 0.5) * cw, W) : zawS(ox + (i + 0.5 + (j % 2) * (u.przesun || 0) + (l() - 0.5) * u.luz) * cw, W);
    c.y = u.proste ? zawS(oy + (j + 0.5) * ch, H) : zawS(oy + (j + 0.5 + (l() - 0.5) * u.luz) * ch, H);
    c.id = C.length; c.j = j;
    const X = Math.floor(c.x), Y = Math.floor(c.y);
    c.f = Math.round(((pion ? F(Y, X) : F(X, Y)) - 0.5) * 2.6 * g.fala);
    C.push(c);
  }
  const kx = 1 / cw, ky = 1 / ch;
  // sąsiedztwo w siatce: przy małej liczbie pól żadne pole nie może być własnym drugim sąsiadem
  const sasiedzi = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const ids = new Set();
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= (u.przesun ? 2 : 1); a++) ids.add(zawS(j + b, ny) * nx + zawS(i + a, nx));
    sasiedzi.push([...ids]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = pion ? y : x, Y = pion ? x : y, idx = Y * w + X;
    let xx = x + 0.5, yy = y + 0.5;
    if (u.wygiecie) {
      xx = zawS(xx + (G(X, Y) - 0.5) * u.wygiecie * 2, W);
      yy = zawS(yy + (F(X, Y) - 0.5) * u.wygiecie * 2, H);
    }
    let a = null, b = null, da = Infinity, db = Infinity, ax = 0, ay = 0, bx = 0, by = 0, brzeg;
    if (u.proste) {
      const j = Math.min(ny - 1, Math.floor(zawS(yy - oy, H) / ch));
      const i = Math.min(nx - 1, Math.floor(zawS(xx - rzedy[j].ox, W) / cw));
      a = C[j * nx + i];
      ax = zawS(xx - rzedy[j].ox, W) - (i + 0.5) * cw;
      ay = zawS(yy - oy, H) - (j + 0.5) * ch;
      brzeg = ch / 2 - Math.abs(ay);
    } else {
      const i0 = Math.floor(zawS(xx - ox, W) / cw), j0 = Math.floor(zawS(yy - oy, H) / ch);
      // przy małej siatce sprawdzamy wszystkie pola
      const lista = nx < 4 || ny < 3 ? null : sasiedzi[Math.min(ny - 1, j0) * nx + Math.min(nx - 1, i0)];
      const n = lista ? lista.length : C.length;
      for (let q = 0; q < n; q++) {
        const c = C[lista ? lista[q] : q];
        let dx = xx - c.x, dy = yy - c.y;
        if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
        if (dy > H / 2) dy -= H; else if (dy < -H / 2) dy += H;
        const d = dx * dx * kx * kx + dy * dy * ky * ky;
        if (d < da) { b = a; db = da; bx = ax; by = ay; a = c; da = d; ax = dx; ay = dy; }
        else if (d < db) { b = c; db = d; bx = dx; by = dy; }
      }
      if (b) {
        const sx = (bx - ax) * kx, sy = (by - ay) * ky;
        // odległość od granicy w pikselach, z uwzględnieniem wydłużenia pola
        const gx = sx * kx, gy = sy * ky;
        brzeg = (db - da) / (2 * Math.sqrt(gx * gx + gy * gy) || 1);
      } else brzeg = 99;
    }
    S.rysuj(g, a, ax, ay, brzeg, cw, ch, l(), out);
    px[idx] = clamp(out[0] + Math.round(g.ton || 0) + (out[1] < -2 ? Math.min(0, a.f) : a.f), -4, 4); wy[idx] = out[1]; su[idx] = out[2]; wlasne[idx] = a.id;
  }

  // Całe pola dostają wspólną poprawkę tonu, gdy ich jasność układa się w plamę wracającą co kafel.
  // Fugi zostają ciemne, a wnętrze pola zachowuje swój rysunek.
  const Fh = faleRaz(w, h), N = w * h, M = C.length;
  const sumy = new Float64Array(M * 8), cal = new Float64Array(8);
  for (let q = 0; q < 4; q++) {
    const [co, si] = Fh[q];
    for (let i = 0; i < N; i++) {
      const id = wlasne[i] * 8 + q * 2;
      cal[q * 2] += px[i] * co[i]; cal[q * 2 + 1] += px[i] * si[i];
      if (wy[i] >= -2) { sumy[id] += co[i]; sumy[id + 1] += si[i]; }
    }
  }
  const popraw = new Int8Array(M);
  for (let krok = 0; krok < 12; krok++) {
    let naj = 0, kto = -1, znak = 0;
    for (let j = 0; j < M; j++) {
      let iloczyn = 0, norma = 0;
      for (let q = 0; q < 8; q++) { const v = sumy[j * 8 + q]; iloczyn += cal[q] * v; norma += v * v; }
      for (let z = -1; z <= 1; z += 2) {
        if (Math.abs(popraw[j] + z) > 1) continue;
        const zmiana = 2 * z * iloczyn + norma;
        if (zmiana < naj) { naj = zmiana; kto = j; znak = z; }
      }
    }
    if (kto < 0 || -naj < N * N * 0.000002) break;
    popraw[kto] += znak;
    for (let q = 0; q < 8; q++) cal[q] += znak * sumy[kto * 8 + q];
  }
  for (let i = 0; i < N; i++) if (wy[i] >= -2 && popraw[wlasne[i]]) px[i] = clamp(px[i] + popraw[wlasne[i]], -4, 4);
}

KEPY.kamien.powierzchnia = {
  uklad(g) { const sp = Math.sqrt(g.plaski), r = 4 + g.dlugosc * 0.65; return { szer: r * 1.22 * sp, wys: r * 0.98 / sp, luz: 0.18 + g.skupienie * 0.55, przesun: 0.5, wygiecie: 0.25 + (1 - g.kanciasty) * 0.65 }; },
  komorka(g, l) { return { t: Math.round((l() - 0.5) * 2.6), pek: l() < g.pekniecie, kr: (l() - 0.5) * 1.5, ko: (l() - 0.5) * 2, mech: l() < g.mech }; },
  rysuj(g, c, x, y, b, cw, ch, z, o) {
    let t = c.t, h = Math.round(2 + Math.min(1, b / 3) * 3 * g.wypukly), s = 0;
    if (b < 0.45 + g.fuga * 0.25) { t = -Math.min(4, 2 + Math.round(g.cien)); h = -4; s = c.mech ? 1 : 0; }
    else if (b < 1.65 + g.fuga * 0.25) t += -(x / cw * 0.8 + y / ch * 1.3) > 0.05 ? Math.max(1, Math.round(g.blysk * 0.8)) : -1;
    else if (z < g.ziarno * 0.12) t += z < g.ziarno * 0.06 ? -1 : 1;
    if (c.pek && b > 1.5 && Math.abs(y - c.kr * x - c.ko) < 0.45 && x > -cw * 0.1) { t -= 1; h -= 1; }
    o[0] = t; o[1] = h; o[2] = s;
  }
};
KEPY.kora.powierzchnia = {
  uklad(g) { return { szer: 2.8 + g.grubosc, wys: 5 + g.dlugosc * 0.85, luz: 0.55 + g.skupienie * 0.35, wygiecie: 0.3 + g.falowanie * 2.2 }; },
  komorka(g, l) { return { t: Math.round((l() - 0.5) * 1.5), ph: l() * TAU, porost: l() < g.porost }; },
  rysuj(g, c, x, y, b, cw, ch, z, o) {
    let t = c.t, h = 2, s = 0;
    if (b < 0.55) { t = -Math.min(4, 1 + Math.round(g.rysa)); h = -3; }
    else {
      const v = x / cw;
      t += v < -0.18 ? Math.max(1, Math.round(g.krawedz * 0.55)) : v > 0.23 ? -1 : 0;
      h = Math.round(1 + Math.min(1, b / 2) * 3);
      if (z < g.wlokno * 0.08) t += z < g.wlokno * 0.04 ? -1 : 1;
      if (g.luski > 0.5 && Math.sin(y * 0.7 + c.ph) > 0.96 - (g.luski - 0.5) * 0.12 && v > 0) { t -= 1; h -= 1; }
      if (c.porost && z > 0.94) s = 1;
    }
    o[0] = t; o[1] = h; o[2] = s;
  }
};
KEPY.deski.powierzchnia = {
  uklad(g) { return { szer: g.dlugosc * 2.6, wys: g.szerokosc + 4.5, proste: true, pion: g.pion > 0.75 }; },
  komorka(g, l) { return { t: [-1, 0, 1, 2][Math.floor(l() * 4)], ph: l() * TAU, sek: l() < g.sek, ku: (l() - 0.5) * 0.6, kv: (l() - 0.5) * 0.3, gwozdz: l() < g.gwozdz, koniec: l() < 0.35 }; },
  rysuj(g, c, x, y, b, cw, ch, z, o) {
    const v = y + ch / 2, u = x + cw / 2;
    let t = c.t, h = 2;
    if (v >= ch - 1 || (c.koniec && u < 1)) { t = -Math.min(4, 2 + Math.round(g.fuga)); h = -4; }
    else if (v < 1) t += Math.max(1, Math.round(g.fazka * 0.5));
    else if (v >= ch - 2) t -= 1;
    else {
      const sl = Math.sin(u * 0.22 + v * 1.65 + c.ph + Math.sin(u * 0.31 + c.ph) * 0.7);
      if (sl * (0.4 + g.sloje) > 0.65) t += 1;
      else if (sl * (0.4 + g.sloje) < -0.65) t -= 1;
      const dx = x - c.ku * cw, dy = y - c.kv * ch;
      if (c.sek && dx * dx / 3 + dy * dy < 1.1) { t = -2; h = 0; }
      if (c.gwozdz && u >= 2 && u < 3 && Math.abs(y) < 0.6) { t = -3; h = 3; }
    }
    o[0] = t; o[1] = h; o[2] = 0;
  }
};
KEPY.woda.powierzchnia = {
  uklad(g) { const r = 5 + g.dlugosc * 0.3; return { szer: r * 1.08, wys: r, luz: 0.35 + g.skupienie * 0.5, wygiecie: 1.2 + Math.abs(g.wygieta) * 4 }; },
  komorka(g, l) { return { t: l() < 0.3 ? -1 : 0, ph: l() * TAU }; },
  rysuj(g, c, x, y, b, cw, ch, z, o) {
    const fala = Math.sin(x * 0.45 + y * 0.65 + c.ph), szer = 0.45 + (g.grubosc - 1) * 0.22;
    let t = c.t, h = 0, s = 0;
    if (b < szer) { t = Math.min(4, Math.max(2, Math.round(g.blysk))); h = 2; if (z < g.piana * 0.08) t = 4; }
    else if (b < szer + 0.85) { t = fala > -0.35 ? 1 : 0; h = 1; }
    else if (g.cien > 1.8 && fala < -0.8) t -= 1;
    if (b >= szer && z < g.iskry * 0.008) { t = 2; h = 2; }
    o[0] = t; o[1] = h; o[2] = s;
  }
};

const zGenow = (rodzaj) => Object.entries(GENY[rodzaj]);
export const losoweGeny = (rodzaj, l) => Object.fromEntries(zGenow(rodzaj).map(([k, [a, b]]) => [k, a + l() * (b - a)]));
export function dziecko(rodzaj, rodzice, l, sila = 0.14) { const grupy = {}, d = {}; for (const [k, [a, b, g]] of zGenow(rodzaj)) { const maja = rodzice.filter((r) => Number.isFinite(r[k])), los = () => maja[Math.floor(l() * maja.length)]; grupy[g] ??= rodzice[Math.floor(l() * rodzice.length)]; const r = maja.includes(grupy[g]) && l() >= 0.15 ? grupy[g] : los(); let v = (r ? r[k] : a + l() * (b - a)) + (l() + l() + l() - 1.5) * 1.4 * sila * (b - a); v = v < a ? 2 * a - v : v > b ? 2 * b - v : v; d[k] = clamp(v, a, b); } return d; } // czego nie ma żaden z rodziców (inny materiał, dawny zapis), bierze się z losu
const PALETY = new Map();
const obroc = (b, kat) => { const [L, a, c] = lab(b), C = Math.hypot(a, c); return zLab(L, C, Math.atan2(c, a) + kat); }, barwyGenow = (g, barwa, sucha) => { const klucz = barwa + ':' + (g.obrot || 0) + ':' + (sucha || ''); let b = PALETY.get(klucz); if (!b) { b = [odcienie(obroc(barwa, g.obrot || 0)), odcienie(/^#[0-9a-f]{6}$/i.test(sucha || '') ? sucha : suchaOd(barwa))]; if (PALETY.size >= 128) PALETY.delete(PALETY.keys().next().value); PALETY.set(klucz, b); } return b; }, odcienie = (b) => Array.from({ length: 9 }, (_, i) => odcien([], b, i - 4));
export const suchaOd = (b) => { const [L, a, c] = lab(b); return zLab(clamp(L + 0.09, 0.3, 0.84), clamp(Math.hypot(a, c) * 0.8, 0.03, 0.1), 1.86); }; // to samo źdźbło po lecie: jaśniejsze i żółte
// Plama, która wraca raz na kafel, z daleka stoi w kracie: pierwsze harmoniczne pola. W fali gasną, a w gotowym kaflu mówią, ile kraty widać (zauważył Kornik, 27 XII)
const RAZ = [[1, 0], [0, 1], [1, 1], [1, -1]], FALE = new Map(), faleRaz = (w, h) => { const n = w + 'x' + h; let f = FALE.get(n); if (!f) { f = RAZ.map(([a, b]) => { const c = new Float32Array(w * h), s = new Float32Array(w * h); for (let i = 0; i < w * h; i++) { const x = TAU * (a * (i % w) / w + b * Math.floor(i / w) / h); c[i] = Math.cos(x); s[i] = Math.sin(x); } return [c, s]; }); if (FALE.size > 8) FALE.clear(); FALE.set(n, f); } return f; };
const razNaKafel = (J, w, h) => { let m = 0; for (const v of J) m += v; m /= w * h; return faleRaz(w, h).map(([C, S]) => { let c = 0, s = 0; for (let i = 0; i < w * h; i++) { const v = J[i] - m; c += v * C[i]; s += v * S[i]; } return [2 * c / (w * h), 2 * s / (w * h), C, S]; }); };
const POLA = new Map();
function falaBezKraty(los, w, h, oczko) {
  const klucz = los + ':' + w + ':' + h + ':' + oczko, byl = POLA.get(klucz); if (byl) return byl;
  const wynik = liczFale(los, w, h, oczko); if (POLA.size >= 32) POLA.delete(POLA.keys().next().value); POLA.set(klucz, wynik); return wynik;
}
function liczFale(los, w, h, oczko) { const F = fala(los, w, h, oczko), J = new Float32Array(w * h); for (let i = 0; i < w * h; i++) J[i] = F(i % w, Math.floor(i / w)); for (const [c, s, C, S] of razNaKafel(J, w, h)) for (let i = 0; i < w * h; i++) J[i] -= c * C[i] + s * S[i]; return (x, y) => J[zaw(Math.floor(y), h) * w + zaw(Math.floor(x), w)]; }
export function krataKafla({ w, h, px, barwy }) { const L = Object.fromEntries(Object.entries(barwy).map(([z, b]) => [z, lab(b)[0]])), J = new Float32Array(w * h); Object.keys(px).sort().forEach((nr, y) => { for (let x = 0; x < w; x++) J[y * w + x] = L[px[nr][x]]; }); return Math.sqrt(razNaKafel(J, w, h).reduce((s, [c, q]) => s + (c * c + q * q) / 2, 0)); } // o ile jaśniej i ciemniej robi sama krata; dom ma w przepisach od 0,005 (piasek) do 0,034 (kamień)
const LIT = 'abcdefghijklmnopqrstuvwxyz', HEX = '0123456789abcdef';
export function kafelZGenow(rodzaj, g, { w = 32, h = 32, los = 1, barwa = '#5c8a30', sucha = null, spokoj = 7 } = {}) { // kształt jak w pracy: { w, h, barwy, px: { '00': 'aab…' }, wys: { '00': '55…' } }
  const l = losuj(los), F = falaBezKraty(los, w, h, 9), G = falaBezKraty(los + 5, w, h, 6), px = new Int8Array(w * h), wy = new Int8Array(w * h), su = new Uint8Array(w * h); const S = KEPY[rodzaj].powierzchnia;
  if (!S) for (let i = 0; i < w * h; i++) px[i] = clamp(Math.round(g.spod + (G(i % w, Math.floor(i / w)) - 0.5) * 4 * g.plamy), -4, 4);
  if (S) rosnijPowierzchnie(S, g, l, w, h, px, wy, su, F, G);
  else {
  const n = clamp(Math.round(g.gestosc * w * h / (g.dlugosc * g.ile * 1.6 + 6)), 3, 1200), st = []; for (let i = 0; i < n; i++) { let naj = null; for (let q = 0, m = 1 + Math.round((1 - g.skupienie) * 6); q < m; q++) { const p = [l() * w, l() * h]; let d = 1e9; for (let j = Math.max(0, st.length - 300); j < st.length; j++) { const dx = Math.abs(st[j][0] - p[0]), dy = Math.abs(st[j][1] - p[1]); const ex = Math.min(dx, w - dx), ey = Math.min(dy, h - dy); d = Math.min(d, ex * ex + ey * ey); } if (!naj || d > naj[0]) naj = [d, p]; } st.push(naj[1]); }
  for (const [X, Y] of st.sort((a, b) => a[1] - b[1])) for (const [x, y, t, z, s] of KEPY[rodzaj](g, l, Math.round((F(X, Y) - 0.5) * 2.6 * g.fala))) { const i = zaw(Math.floor(Y) + y, h) * w + zaw(Math.floor(X) + x, w); px[i] = t; wy[i] = z; su[i] = s; }
  }
  const B = barwyGenow(g, barwa, sucha), zn = new Map(), barwy = {}, k = { w, h, barwy, px: {}, wys: {} }, litery = new Array(18);
  for (let y = 0; y < h; y++) { let a = '', b = ''; for (let x = 0; x < w; x++) { const i = y * w + x, t = su[i] * 9 + px[i] + 4; let z = litery[t]; if (z === undefined) { const c = B[su[i]][px[i] + 4]; if (!zn.has(c)) { zn.set(c, LIT[zn.size]); barwy[zn.get(c)] = c; } z = litery[t] = zn.get(c); } a += z; b += HEX[clamp(spokoj + wy[i], 0, 15)]; } const nr = String(y).padStart(2, '0'); k.px[nr] = a; k.wys[nr] = b; } return k;
}
export function pedzelZGenow(rodzaj, g, { barwa = '#5c8a30', sucha = null, los = 1, ile = 10 } = {}) { // te same kępy jako własny pędzel, w kształcie pedzel/1
  const l = losuj(los), B = barwyGenow(g, barwa, sucha), odciski = []; for (let n = 0; n < ile; n++) { const q = new Map(); for (const [x, y, t, z, s] of KEPY[rodzaj](g, l)) q.set(x + ',' + y, [x, y, B[s][t + 4], clamp(7 + z, 0, 15)]); const v = [...q.values()], x0 = Math.min(...v.map((p) => p[0])), y0 = Math.min(...v.map((p) => p[1])), w = Math.min(32, Math.max(...v.map((p) => p[0])) - x0 + 1), h = Math.min(32, Math.max(...v.map((p) => p[1])) - y0 + 1), px = Array.from({ length: h }, () => Array(w).fill('.')), wys = Array.from({ length: h }, () => Array(w).fill('7')), zn = new Map(), barwy = {};
    for (const [x, y, c, z] of v) { if (x - x0 >= w || y - y0 >= h) continue; if (!zn.has(c)) { zn.set(c, LIT[zn.size]); barwy[zn.get(c)] = c; } px[y - y0][x - x0] = zn.get(c); wys[y - y0][x - x0] = HEX[z]; } odciski.push({ w, h, px: px.map((t) => t.join('')), barwy, wys: wys.map((t) => t.join('')) }); }
  return { odciski, gestosc: Math.round(clamp(g.gestosc * 28, 15, 75)), rozrzut: 60, wahanie: Math.round(g.fala * 10) / 10 };
}
// jak kafel wygląda dla oka: jasność, barwa i szorstkość w trzech skalach i czterech kierunkach, a także ciągłość płatów, długie linie i znak cienkich krawędzi
// (ciemna fuga kamienia i jasne odbicie wody mają tę samą siłę różnicy, ale przeciwny znak). Ostatnia składowa zostaje kontrastem całego kafla.
const SASIEDZI_OKA = new Map();
function sasiedziOka(w, h) {
  const klucz = w + 'x' + h; let z = SASIEDZI_OKA.get(klucz); if (z) return z;
  const N = w * h, kier = [];
  for (const d of [1, 2, 5]) for (const [p, q] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
    const t = new Int32Array(N); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t[y * w + x] = zaw(y + q * d, h) * w + zaw(x + p * d, w); kier.push(t);
  }
  const lewo = new Int32Array(N), gora = new Int32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { lewo[y * w + x] = y * w + zaw(x - 1, w); gora[y * w + x] = zaw(y - 1, h) * w + x; }
  z = { kier, lewo, gora }; if (SASIEDZI_OKA.size >= 8) SASIEDZI_OKA.delete(SASIEDZI_OKA.keys().next().value); SASIEDZI_OKA.set(klucz, z); return z;
}
const wygladL = (w, h, J, m, a, b) => {
  const N = w * h, k = [3 * m / N, 6 * a / N, 6 * b / N], { kier, lewo, gora } = sasiedziOka(w, h);
  for (const t of kier) { let s = 0; for (let i = 0; i < N; i++) { const d = J[i] - J[t[i]]; s += d * d; } k.push(4.5 * Math.sqrt(s / N)); }
  const sr = m / N, X = kier[0], Y = kier[1], rz = new Float64Array(h), ko = new Float64Array(w);
  let v = 0, sk = 0, fx = 0, fy = 0, cien = 0, blask = 0, drobne = 0;
  for (let i = 0; i < N; i++) { const d = J[i] - sr; v += d * d; sk += d * d * d; }
  const sd = Math.sqrt(v / N), prog = Math.max(0.012, sd * 0.65);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, q = J[i];
    if (Math.abs(q - J[X[i]]) < 0.025) fx++;
    if (Math.abs(q - J[Y[i]]) < 0.025) fy++;
    const l = q - (J[X[i]] + J[Y[i]] + J[lewo[i]] + J[gora[i]]) * 0.25;
    drobne += Math.abs(l); if (l < -prog) cien++; else if (l > prog) blask++;
    rz[y] += (q - sr) / w; ko[x] += (q - sr) / h;
  }
  let rv = 0, kv = 0; for (let y = 0; y < h; y++) rv += rz[y] * rz[y]; for (let x = 0; x < w; x++) kv += ko[x] * ko[x];
  const norm = sd + 0.015, ex = k[3] * k[3], ey = k[4] * k[4];
  k.push(
    1.6 * fx / N, 1.6 * fy / N,                         // ciągłe płaty w poziomie i w pionie
    1.5 * (ex - ey) / (ex + ey + 0.01),                 // kierunek włókien niezależny od kontrastu
    2.0 * drobne / N / norm,                            // drobne ziarno wobec spokojnych pól
    0.7 * clamp(sk / N / (norm ** 3), -2, 2),           // ciemne bruzdy (< 0) albo jasne odbicia (> 0)
    1.5 * cien / N, 1.5 * blask / N,                    // ile jest cienkich ciemnych i jasnych śladów
    1.4 * Math.sqrt(rv / h) / norm, 1.4 * Math.sqrt(kv / w) / norm // długie proste linie przez cały kafel
  );
  k.push(8 * sd); return k;
};
export function wygladKafla({ w, h, px, barwy }) { const J = new Float32Array(w * h), L = Object.fromEntries(Object.entries(barwy).map(([z, b]) => [z, lab(b)])); let m = 0, a = 0, b = 0; Object.keys(px).sort().forEach((nr, y) => { for (let x = 0; x < w; x++) { const q = L[px[nr][x]]; J[y * w + x] = q[0]; m += q[0]; a += q[1]; b += q[2]; } }); return wygladL(w, h, J, m, a, b); }
export function wygladObrazu(d, w, h, tlo = '#808080') { const J = new Float32Array(w * h), zn = new Map(); let m = 0, a = 0, b = 0; for (let i = 0; i < w * h; i++) { const c = d[i * 4 + 3] < 128 ? tlo : barwaZ(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); let q = zn.get(c); if (!q) zn.set(c, q = lab(c)); J[i] = q[0]; m += q[0]; a += q[1]; b += q[2]; } return wygladL(w, h, J, m, a, b); } // to samo z gotowych pikseli RGBA: jego kafel z warstwami, obrazek z dysku
const odWygladu = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
/* pokolenie({ rodzice, los }) → 24 × { rodzaj, geny, kafel }; rodzic to { rodzaj, geny }. Bez rodziców z całego zakresu wszystkich materiałów, z rodzicami ich dzieci. Pierwsi stoją rodzice, żeby było
   widać, od czego się zaczęło, a na końcu kilka dzikich z całego zakresu: bez nich po trzech pokoleniach wszystko jest do siebie podobne i nie ma się czym zaskoczyć. Dziecko dwóch materiałów jest jednym
   z nich, z tym, co mają wspólnego. Duży kafel wybiera się na małym: wygląd jest ten sam, a liczy się krócej. */
export function pokolenie({ rodzice = [], los = 1, ile = 24, zapas = 5, sila = 0.14, dzikie = 5, w = 32, h = 32, ...jak } = {}) {
  const l = losuj(los * 7919 + 13), W = Math.min(w, 32), H = Math.min(h, 32), zrob = ({ rodzaj, geny }) => { const kafel = kafelZGenow(rodzaj, geny, { ...jak, los, w: W, h: H }), c = wygladKafla(kafel); return { rodzaj, geny, kafel, c, zle: (krataKafla(kafel) / 0.012) ** 3 + Math.max(0, c.at(-1) - 0.8) * 8 }; }, obrazy = new Set(), nowy = (q) => { const o = JSON.stringify([q.kafel.barwy, q.kafel.px]); return !obrazy.has(o) && !!obrazy.add(o); }, stoi = rodzice.filter((r) => r && GENY[r.rodzaj] && r.geny).slice(0, ile).map(zrob).filter(nowy) /* inne geny nie znaczą innego obrazu (Krzemień, 27 XII) */, moi = stoi.map(({ rodzaj, geny }) => ({ rodzaj, geny }));
  const dobierz = (skad, ilu) => { const kand = Array.from({ length: Math.max(0, ilu - stoi.length) * zapas }, () => zrob(skad())).filter(nowy).sort((a, b) => a.zle - b.zle).slice(0, Math.max(ilu - stoi.length, Math.ceil((ilu - stoi.length) * zapas * 0.6))); if (!stoi.length && kand.length) stoi.push(kand.splice(Math.floor(l() * kand.length), 1)[0]); // najbardziej kratowe i te, które krzyczą kontrastem (Opus czatu: jako ziemia pod nogami męczą oko), odpadają, a z reszty wchodzi zawsze ten, któremu najdalej do tych, co już stoją
    const d = kand.map((q) => Math.min(...stoi.map((r) => odWygladu(q.c, r.c)))); while (stoi.length < ilu && kand.length) { let j = 0; for (let i = 1; i < d.length; i++) if (d[i] > d[j]) j = i; const [n] = kand.splice(j, 1); d.splice(j, 1); stoi.push(n); for (let i = 0; i < d.length; i++) d[i] = Math.min(d[i], odWygladu(kand[i].c, n.c)); } };
  if (moi.length) dobierz(() => { const { rodzaj } = moi[Math.floor(l() * moi.length)]; return { rodzaj, geny: dziecko(rodzaj, moi.map((r) => r.geny), l, sila) }; }, ile - dzikie); dobierz(() => dzikiZ(l), ile);
  return stoi.map(({ rodzaj, geny, kafel }) => ({ rodzaj, geny, kafel: W === w && H === h ? kafel : kafelZGenow(rodzaj, geny, { ...jak, los, w, h }) }));
}
const dzikiZ = (l, r = Object.keys(GENY)) => { const rodzaj = r[Math.floor(l() * r.length)]; return { rodzaj, geny: losoweGeny(rodzaj, l) }; };
/* Droga w drugą stronę: geny, z których wyrasta coś najbliższego temu, na co patrzy. Hodowla zaczyna się wtedy od jego własnego kafla, a nie od losu, i sama poznaje materiał. Najpierw szeroki los
   w każdym materiale, potem dzieci najlepszych z coraz mniejszym rozrzutem. Trawa odnajduje tak ziemię, korę, strzechę i skałę; muru z fugą nie, bo nie ma do tego genu. */
// Przesiewanie zaczyna od tych samych losów. Każdy materiał ma własny ciąg losów, więc dodanie innego materiału
// nie zmienia jego próbek. Zapamiętane cechy zależą od barwy, genów i samej kępy.
const PRZESIEW = new Map();
export function genyZWygladu(cel, { rodzaje = Object.keys(GENY), barwa, ile = 200, kroki = 4, zostaje = 6 } = {}) {
  const ocen = (q) => ({ ...q, odl: odWygladu(cel, wygladKafla(kafelZGenow(q.rodzaj, q.geny, { barwa, los: 3 }))) });
  const sortuj = (q) => q.sort((a, b) => a.odl - b.odl);
  const po = Math.max(16, Math.ceil(ile / Math.max(1, rodzaje.length) / 2.5));
  const grupy = rodzaje.map((rodzaj) => {
    const l = losuj(9), K = KEPY[rodzaj], G = GENY[rodzaj], geny = Array.from({ length: po }, () => losoweGeny(rodzaj, l));
    geny[0] = Object.fromEntries(Object.entries(G).map(([k, [a, b]]) => [k, (a + b) / 2]));
    const klucz = rodzaj + ':' + barwa + ':' + po;
    let bank = PRZESIEW.get(klucz);
    const podpis = JSON.stringify([G, geny]);
    if (!bank || bank.K !== K || bank.powierzchnia !== K.powierzchnia || bank.podpis !== podpis) {
      bank = { K, powierzchnia: K.powierzchnia, podpis, cechy: geny.map((g) => wygladKafla(kafelZGenow(rodzaj, g, { barwa, los: 3 }))) };
      if (PRZESIEW.size >= 20) PRZESIEW.delete(PRZESIEW.keys().next().value);
      PRZESIEW.set(klucz, bank);
    }
    return { rodzaj, l, lisc: sortuj(geny.map((g, i) => ({ rodzaj, geny: g, odl: odWygladu(cel, bank.cechy[i]) }))) };
  });
  // Kolejne kroki zostawiają coraz mniej materiałów, ale każdy z nich dostaje własne dzieci.
  for (let r = 0; r < kroki; r++) {
    const zywe = grupy.filter((g) => g.lisc.length).sort((a, b) => a.lisc[0].odl - b.lisc[0].odl);
    if (!zywe.length) break;
    const ileGrup = r === 0 ? zywe.length : r === 1 ? Math.min(zywe.length, 3) : Math.min(zywe.length, 2);
    const pula = zywe.slice(0, ileGrup);
    // gdy dwa materiały są prawie równie dobre, trzeci też może jeszcze wygrać
    if (r >= 2 && zywe.length > 2 && zywe[2].lisc[0].odl < zywe[0].lisc[0].odl * 1.15) pula.push(zywe[2]);
    for (let j = 0; j < pula.length; j++) {
      const g = pula[j], l = g.l, ileDzieci = r === 0 ? 4 : r === 1 ? 5 : j === 0 ? 9 : 6;
      const rodzice = g.lisc.slice(0, 3).map((q) => q.geny), dzieci = [];
      for (let i = 0; i < ileDzieci; i++) {
        const rodzic = rodzice[i % rodzice.length], d = dziecko(g.rodzaj, [rodzic, ...rodzice], l, 0.2 / (r + 1));
        // część zmian dotyczy tylko kilku genów: dobre dopasowanie nie rozpada się przy każdym dziecku
        if (i % 2 === 1) for (const k of Object.keys(d)) if (l() < 0.65) d[k] = rodzic[k];
        dzieci.push(ocen({ rodzaj: g.rodzaj, geny: d }));
      }
      g.lisc = sortuj([...g.lisc, ...dzieci]);
    }
  }
  return sortuj(grupy.flatMap((g) => g.lisc.slice(0, zostaje))).slice(0, zostaje);
}
