// Między prawami a wyspą. Drzewa wyspy mają do 13 metrów, prawdziwe 25–30, więc wyspa jest dla praw modelem 1:2: liczą ziemię dwa razy większą, a rysuje się pół.
import { Swiat } from './swiat.mjs'; import { ziemiaZ } from './z-ziemi.mjs'; import { GAT } from './gatunki.mjs'; import { los } from './los.mjs'; import M from './prawo.json' with { type: 'json' };
export const SKALA = 2, WERSJA = 1, NAJ_LAT = 200;
export const DOMYSLNE = { ziarno: 5, deszcz: 500, skad: 270, lat: 80 };
const li = (v, a, b, d) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d);
// Zakresy są szerokie, bo przycięcie chroni tylko przed rozpadem: zero deszczu i rok zerowy to też odpowiedź. Suwaki w oknie pokazują węższy, ciekawy kawałek.
export const nastawy = (r) => ({ ziarno: li(r.ziarno, 0, 1e6, DOMYSLNE.ziarno) | 0, deszcz: li(r.deszcz, 0, 4000, DOMYSLNE.deszcz), skad: li(r.skad, 0, 360, DOMYSLNE.skad), lat: Math.round(li(r.lat, 0, NAJ_LAT, DOMYSLNE.lat)) });
export function zacznij(ziemia, r, { bok, morze }) { const K = SKALA; return new Swiat(M, ziemiaZ({ wys: (x, z) => ziemia.wys(x / K, z / K) * K, farba: (x, z) => ziemia.farba(x / K, z / K), bok: bok * K, morze: morze * K, kom: 4 }), nastawy(r)); }
// Las jako lista: gatunek, miejsce i wysokość już w metrach wyspy, i ziarno drzewa, z którego biorą się kąt i odmiana
export const spis = (s) => { const { D } = s, o = new Float64Array(D.n * 5); for (let i = 0; i < D.n; i++) { o[i * 5] = D.g[i]; o[i * 5 + 1] = D.x[i] / SKALA; o[i * 5 + 2] = D.z[i] / SKALA; o[i * 5 + 3] = D.h[i] * GAT[D.g[i]].wys / SKALA; o[i * 5 + 4] = D.zi[i]; } return o; };
// Czyj kształt pożycza gatunek, który na wyspie nie ma jeszcze własnego
const KSZTALT = { dab: 'dabZ', grab: 'dabZ', brzoza: 'brzozaZ', olsza: 'brzozaZ', osika: 'brzozaZ', wierzba: 'brzozaZ', sosna: 'sosnaZ', swierk: 'swierkZ', leszczyna: 'leszczynaZ', jalowiec: 'swierkZ' };
/* wzrosty(wz) → wysokości odmian w metrach. Drzewo bierze odmianę najbliższą swojej wysokości; za małe na najmniejszą jest krzakiem albo jeszcze go nie widać. */
export function stojaZPraw(o, wzrosty, id) { const l = [], W = new Map(); for (let i = 0; i < o.length; i += 5) { const G = GAT[o[i]], h = o[i + 3], zi = o[i + 4]; if (h < 0.55) continue; const wz = KSZTALT[G.id]; let w = W.get(wz); if (!w) W.set(wz, (w = wzrosty(wz))); let naj = 0, b = 1e9; for (let k = 0; k < w.length; k++) { const q = Math.max(w[k] / h, h / w[k]); if (q < b) { b = q; naj = k; } } const kat = los(zi, 7) * 6.2832; if (h < w[naj] * 0.55) { if (los(zi, 9) < 0.5) l.push({ id, las: true, samo: true, wz: 'krzak', odm: Math.floor(los(zi, 8) * 4), kat, x: o[i + 1], z: o[i + 2] }); } else l.push({ id, las: true, samo: true, wz, odm: naj, kat, x: o[i + 1], z: o[i + 2] }); } return l; }
