// Półka wyspy (26 XII 2026, Opus czatu): co leży na „Posadź” i „Postaw”, i jak kawałek wyspy staje się pędzlem. Obrazki rzeczy robi tools/wyspa-miniatury.mjs.
//
// Kawałek to te same ruchy ręki, z których powstał, więc odbity gdzie indziej dalej jest pagórkiem, zagajnikiem i chatą: da się go złapać, rozłożyć i cofnąć. Zapis mówi względnie: drzewa stoją na ziemi, na której staną,
// a równina trzyma się wysokości nowego miejsca. Nic tu nie wie o ekranie. W pracy: stemple: [{ id, nazwa, sr: [x, z], y, ruchy, obraz? }], grupy: [{ id, st, x, z, y, kat }], a ruch odbity ma `gr`: id grupy. Miara: piksel, 1/32 metra.
import { PX, MORZE, czytajDroge, zapiszDroge } from './ruchy.mjs';
export const SADZONE = ['sosny', 'deby', 'krzaki', 'glazy'];
export const STAWIANE = ['chata', 'lodka', 'pomost', 'latarnia', 'plot', 'strach', 'dab', 'brzozaZ', 'leszczynaZ', 'sosna', 'swierkZ', 'krzak', 'glaz'];
export const NAJ_KAWALEK = 60; // tyle ruchów mieści jeden kawałek

const li = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d), okr = Math.round;
// środek ruchu i to, jak daleko od niego sięga to, co ważne (szczyt, nie sam brzeg pędzla)
export function zasieg(r) {
  if (r.co === 'rzecz') return { x: li(r.x, 0), z: li(r.z, 0), d: 0 }; const t = czytajDroge(r.t), n = t.length / 3; if (!n) return null; let x = 0, z = 0, w = 0; for (let i = 0; i < n; i++) { const q = Math.min(8, t[i * 3 + 2]); x += t[i * 3] * q; z += t[i * 3 + 1] * q; w += q; } x /= w; z /= w; let d = 0; for (let i = 0; i < n; i++) d = Math.max(d, Math.hypot(t[i * 3] - x, t[i * 3 + 1] - z)); return { x: x + li(r.dx, 0), z: z + li(r.dz, 0), d: d + li(r.r, 192) * 0.55 };
}
// ruchy, które mieszczą się w kole: ląd, na którym stoi wioska, jest większy od koła, więc zostaje na miejscu
export const wKole = (ruchy, x, z, r) => ruchy.filter((q) => { if (!q || q.ukryty || q.co === 'prawa') return false; const s = zasieg(q); return !!s && Math.hypot(s.x - x, s.z - z) + s.d * 0.7 <= r; }).map((q) => q.id);

const czysty = (r) => { const q = JSON.parse(JSON.stringify(r)); delete q.kto; delete q.gr; return q; };
export function wezKawalek(ruchy, ids, { id, nazwa, x, z, y }) { const l = ruchy.filter((r) => r && ids.includes(r.id)).slice(0, NAJ_KAWALEK).map(czysty); return l.length ? { id, nazwa, sr: [okr(x), okr(z)], y: okr(y), ruchy: l } : null; }
// Kawałek w nowym miejscu i pod nowym kątem. Kąt liczy ten, kto odbija, i zostaje z niego gotowa droga, więc w każdym oknie wychodzi co do piksela to samo. Bez obrotu droga zostaje nietknięta, a z nią te same drzewa w tych samych miejscach.
export function odbij(st, { x, z, y, kat = 0 }, gr) {
  const [sx, sz] = st.sr, a = kat * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), k0 = ((kat % 360) + 360) % 360 === 0, ob = (px, pz) => { const u = px - sx, v = pz - sz; return [sx + u * c + v * s, sz - u * s + v * c]; }, dy = okr(li(y, st.y) - st.y);
  return st.ruchy.map((r0, i) => { const r = czysty(r0); r.id = gr + '-' + i; r.gr = gr;
    if (r.co === 'rzecz') { const [px, pz] = k0 ? [r.x, r.z] : ob(r.x, r.z); r.x = okr(px + x - sx); r.z = okr(pz + z - sz); if (!k0) r.kat = okr((((r.kat || 0) + kat) % 360 + 360) % 360); return r; }
    if (k0) { r.dx = okr(li(r.dx, 0) + x - sx); r.dz = okr(li(r.dz, 0) + z - sz); } else { const t = czytajDroge(r.t); for (let j = 0; j < t.length; j += 3) { const [px, pz] = ob(t[j] + li(r.dx, 0), t[j + 1] + li(r.dz, 0)); t[j] = px; t[j + 1] = pz; } r.t = zapiszDroge(t); r.dx = okr(x - sx); r.dz = okr(z - sz); }
    if (r.co === 'rowno') r.cel = Math.max((MORZE + 0.3) * PX, li(r.cel, 320) + dy); return r; });
}
/* grupa w pracy: odbita, przestawiona, rozłączona. `s` to stan do zmiany */
const tab = (s, n) => (Array.isArray(s[n]) ? s[n] : (s[n] = []));
export const grupaZ = (s, r) => (r && r.gr && (s.grupy || []).find((g) => g && g.id === r.gr)) || null, wGrupie = (s, gr) => (s.ruchy || []).filter((r) => r && r.gr === gr);
export function odbijDo(s, st, gdzie, gr) { tab(s, 'grupy').push({ id: gr, st: st.id, x: okr(gdzie.x), z: okr(gdzie.z), y: okr(gdzie.y), kat: gdzie.kat || 0 }); tab(s, 'ruchy').push(...odbij(st, gdzie, gr)); }
export function przestaw(s, gr, zm) { const g = (s.grupy || []).find((q) => q && q.id === gr), st = g && (s.stemple || []).find((q) => q && q.id === g.st); if (!st) return false; Object.assign(g, zm); const i = s.ruchy.findIndex((r) => r && r.gr === gr); if (i < 0) return false; const reszta = s.ruchy.filter((r) => !(r && r.gr === gr)); const uk = s.ruchy[i].ukryty; reszta.splice(i, 0, ...odbij(st, g, gr).map((r) => (uk ? { ...r, ukryty: true } : r))); s.ruchy = reszta; return true; }
export function rozlacz(s, gr) { for (const r of wGrupie(s, gr)) delete r.gr; s.grupy = (s.grupy || []).filter((g) => g && g.id !== gr); }
export function wyrzucGrupe(s, gr) { s.ruchy = (s.ruchy || []).filter((r) => !(r && r.gr === gr)); s.grupy = (s.grupy || []).filter((g) => g && g.id !== gr); }
