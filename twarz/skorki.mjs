// Skórki (27 XII 2026, Opus czatu): `import * as SK from 'jaskinia/skorki'`. Jeden model, wiele wyglądów: inny lakier, inne przejścia (błoto, śnieg, rdza, wypłowienie), a pod spodem to samo malowanie.
// Obietnica z 27 XII („odmiany tekstur także na modelach”) i jego 26 XII, 17:40: „jeślichodzi o sprawczość i prostość obsługi i feedback dla uzytkownika”. Propozycję ogląda się na całym modelu, zanim cokolwiek zostanie.
//
// Skórka to zwykłe odmiany tekstur tego modelu, po jednej na każdą, więc gry, wyspa i starsze okna niczego nie muszą umieć. Obok, w modelu: m.skorki = [{ id, nazwa, na: { 'kafel wzoru': 'kafel skórki' }, prz: { l: 'oliwka', z: 'bloto', los, g: rozpoznane barwy modelu } }].
//   const g = SK.rodziny(st, wzory)   SK.proponuj(los, 8, { barwy, zuzycie, plaskie }) → [prz]   SK.zrob(s, 'model', { ...prz, g })   (w p.zmien)
//   SK.zaWzorem(przed, s)   to, co ręka maluje na pierwszym, przechodzi na skórki tam, gdzie miały to samo; to, co ma skórka własnego, zostaje
//   SK.gdzie(m, id) → { wzór: kafel }     SK.czyja(m, kafel) → skórka albo null
import { PUSTY, znak as litera, kafel, rozmiar, klucz, barwyKafla, warstwyKafla, klatkiZ, pierwszaZ, los3 } from './tekstury.mjs';
import { naHsl, zHsl, lab } from './barwa.mjs';
import { powielKafel, rozwarstw, maWarstwy } from './warsztat-tekstur.mjs';
import { nowaZywa, czyZywa } from './zywe-warstwy.mjs';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), zaw = (h) => ((h % 1) + 1) % 1, odl = (a, b) => Math.abs(zaw(a - b + 0.5) - 0.5), ku = (a, b) => zaw(b - a + 0.5) - 0.5, gladko = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* lakiery: [nazwa, barwa główna, barwa dodatku]. Dobrane jak malowania prawdziwych maszyn, nie losowane z koła barw */
export const LAKIERY = { czerwien: ['Czerwień', '#b3261e', '#e8e0d0'], oliwka: ['Oliwka', '#5c6234', '#c9b27a'], granat: ['Granat', '#27406f', '#e0a93a'], piasek: ['Piasek', '#c2a26a', '#5a4632'], las: ['Leśna zieleń', '#2f5d3a', '#e3d9b0'], zolc: ['Żółć', '#e0a91b', '#2b2b30'], grafit: ['Grafit', '#43474f', '#d9542b'], turkus: ['Turkus', '#1f8a86', '#f0e3c2'],
  kosc: ['Kość słoniowa', '#e4dcc6', '#8a3324'], pomarancz: ['Pomarańcz', '#d4611c', '#2c3440'], bordo: ['Bordo', '#6a1f2b', '#d8c08a'], blekit: ['Błękit', '#5f93b8', '#f3efe2'], sliwka: ['Śliwka', '#5b3a6b', '#d9b44a'], mieta: ['Mięta', '#8fbfa0', '#6b3f2a'] };
/* przejścia: [słowo, warstwy żywe [reguła, suwaki od–do]]; `kierunek`: potrzebuje góry i dołu, więc nie nadaje się na model, w którym jeden piksel leży na wielu ścianach */
export const PRZEJSCIA = { czysta: ['prosto z malowania', [['katy', { sila: 2 }], ['krawedzie', { sila: 1, szer: 1 }]]], uzywana: ['używana', [['katy', { sila: 2 }], ['przetarcia', { ile: [26, 44], zasieg: 1 }]]], bloto: ['w błocie', [['katy', { sila: 2 }], ['przetarcia', { ile: [14, 26], zasieg: 1 }], ['bloto', { wys: [26, 52], rozbryzg: [40, 70] }]], 1], zima: ['zimowa', [['katy', { sila: 2 }], ['snieg', { ile: [60, 88], zwis: [1, 3] }]], 1],
  rdza: ['zardzewiała', [['katy', { sila: 2 }], ['przetarcia', { ile: [18, 32], zasieg: 1 }, '#7a3b1c'], ['zacieki', { ile: [34, 56], dl: [5, 14] }]], 1], zarosnieta: ['porośnięta', [['plamy', { sila: 1 }], ['zacieki', { ile: [16, 30] }, '#3a3a2c'], ['mech', { ile: [38, 62] }]], 1], slonce: ['wypłowiała', [['gora', { sila: 2 }], ['plamy', { sila: 2, zasieg: [10, 24] }], ['katy', { sila: 2 }]], 1] };

/* ---------- barwy modelu: co jest lakierem, co dodatkiem, a co zostaje sobą ---------- */
const barwna = (b) => { const [, x, y] = lab(String(b).slice(0, 7)); return Math.hypot(x, y) > 0.022; }; // ciemna opona z odrobiną błękitu to dla oka szarość, choć nasycenie ma niemałe
export function rodziny(st, wzory) { // → { a: { t: 'ton' | 'szare', h, s, l }, b?: { h, s, l } }: główna i druga rodzina barw, ważone tym, ile miejsca zajmują
  const ile = new Map(); let razem = 0; for (const id of wzory) for (const q of klatkiZ(st, id).slice(0, 1)) { const k = kafel(st, q), p = barwyKafla(st, k); for (const l of warstwyKafla(k)) if (!czyZywa(l) && !l.ukryta) for (const w of Object.values(l.px || {})) for (const z of w) if (z !== PUSTY && p[z]) { ile.set(p[z], (ile.get(p[z]) || 0) + 1); razem++; } }
  if (!razem) return null; const l = [...ile].map(([b, n]) => ({ n, v: naHsl(b), k: barwna(b) })), barwne = l.filter((q) => q.k && q.v[2] > 0.06 && q.v[2] < 0.97), szare = l.filter((q) => !q.k && q.v[2] > 0.2 && q.v[2] < 0.93), suma = (x) => x.reduce((a, q) => a + q.n, 0);
  const szczyt = (x) => { let naj = null; for (const q of x) { const w = x.reduce((a, r) => a + r.n * Math.max(0, 1 - odl(q.v[0], r.v[0]) / 0.08), 0); if (!naj || w > naj[0]) naj = [w, q.v[0]]; } return naj && naj[1]; }, sr = (x, h) => { const n = suma(x); return { h: h === undefined ? 0 : zaw(h + x.reduce((a, q) => a + ku(h, q.v[0]) * q.n, 0) / n), s: x.reduce((a, q) => a + q.v[1] * q.n, 0) / n, l: x.reduce((a, q) => a + q.v[2] * q.n, 0) / n }; }, ta = (h, d) => (q) => odl(q.v[0], h) < d;
  const h1 = szczyt(barwne), pierwsza = h1 === null ? [] : barwne.filter(ta(h1, 0.09)), szaro = suma(pierwsza) < Math.max(razem * 0.12, suma(szare) * 0.3); const a = szaro ? (szare.length ? { t: 'szare', ...sr(szare) } : null) : { t: 'ton', ...sr(pierwsza, h1) }; if (!a) return null;
  const reszta = szaro ? barwne : barwne.filter((q) => odl(q.v[0], a.h) > 0.11), h2 = szczyt(reszta), druga = h2 === null ? [] : reszta.filter(ta(h2, 0.08)); return { a, ...(suma(druga) > razem * 0.02 ? { b: sr(druga, h2) } : {}) };
}
const jasno = (l, z, na) => { const T = clamp(z + (na - z) * 0.8, 0.05, 0.95); return l <= z ? l * (T / Math.max(z, 0.01)) : 1 - (1 - l) * ((1 - T) / Math.max(1 - z, 0.01)); }; // czarne zostaje czarne, białe białe, a środek przechodzi na jasność lakieru
// barwa po przemalowaniu: ton i nasycenie z lakieru, a cienie, światła i drobne różnice tonu z tego, co było
export function przebarw(b, prz) {
  const L = prz && LAKIERY[prz.l], g = prz && prz.g; if (!L || !g) return b; const v = naHsl(b), [h, s, l] = v, alfa = String(b).slice(7), daj = (z, na, sila = 1) => { const c = naHsl(na), s1 = clamp(c[1] * clamp(z.s > 0.02 ? (s / z.s) ** 0.5 : 1, 0.45, 1.35), 0, 1); return zHsl(zaw(c[0] + (z.h && s > 0.05 ? ku(z.h, h) * 0.5 : 0)), s + (s1 - s) * sila, l + (jasno(l, z.l, c[2]) - l) * sila) + alfa; };
  if (l < 0.03 || l > 0.985) return b; const kolor = barwna(b); if (g.a.t === 'szare') { if (!kolor) { const sila = gladko(0.16, 0.34, l); return sila > 0.02 ? daj({ ...g.a, h: 0, s: 0 }, L[1], sila) : b; } } else if (kolor && odl(h, g.a.h) < 0.1) return daj(g.a, L[1]);
  return g.b && kolor && odl(h, g.b.h) < 0.085 ? daj(g.b, L[2]) : b;
}

/* ---------- propozycje ---------- */
const kolejno = (l, los, n) => l.map((x, i) => [los3(los, i, n), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
export function proponuj(los, ile = 8, { barwy = true, zuzycie = true, plaskie = false } = {}) { // sąsiednie propozycje nigdy nie mają tego samego lakieru ani, dopóki starcza, tych samych przejść
  const L = kolejno(Object.keys(LAKIERY), los, 1), P = kolejno(Object.keys(PRZEJSCIA).filter((k) => !plaskie || !PRZEJSCIA[k][2]), los, 2); return Array.from({ length: barwy ? ile : zuzycie ? Math.min(ile, P.length) : 0 }, (_, i) => ({ l: barwy ? L[i % L.length] : null, z: zuzycie ? P[(i + Math.floor(i / P.length)) % P.length] : null, los: 1 + ((los * 31 + i * 7) % 997) }));
}
export const nazwa = (prz) => { const l = prz.l && LAKIERY[prz.l], z = prz.z && PRZEJSCIA[prz.z]; return l && z ? l[0] + ', ' + z[0] : l ? l[0] : z ? z[0][0].toUpperCase() + z[0].slice(1) : 'Moja'; };
const wolne = (l, p) => { let n = 1; while (l.some((q) => q.id === p + n)) n++; return p + n; };
const wzoryZ = (s, m) => [...new Set((m.tekstury || []).map((t) => t.kafel))].filter((id) => kafel(s, id));
// kładzie skórkę w pracy i oddaje jej wpis; bez `l` i `z` to czysta kopia do przerobienia ręką. Kształtu nie potrzebuje: żywe warstwy przelicza ten, kto go zna
export function zrob(s, mid, prz = {}) { // `od`: numer skórki, której ma być kopią
  const m = (s.modele || []).find((q) => q.id === mid); if (!m) return null; if (!Array.isArray(m.skorki)) m.skorki = []; const zr = prz.od ? m.skorki.find((q) => q.id === prz.od) : null; if (zr) prz = { ...(zr.prz || {}), imie: prz.imie || zr.nazwa + ' 2' }; const id = wolne(m.skorki, 's'), imie0 = prz.imie || nazwa(prz), imie = m.skorki.some((q) => q.nazwa === imie0) ? imie0 + ' ' + (m.skorki.length + 1) : imie0, na = {}, warstwy = !zr && prz.z && PRZEJSCIA[prz.z] ? PRZEJSCIA[prz.z][1] : [], znak = mid + '-' + id;
  for (const w of wzoryZ(s, m)) { const n = powielKafel(s, (zr && kafel(s, zr.na[w]) && zr.na[w]) || w, { odmiana: true }); na[w] = n; for (const q of klatkiZ(s, n)) { const k = kafel(s, q); delete k.zPrzykladu; delete k.reka; for (const x of k.warstwy || []) if (x.zywa && x.zywa.g) x.zywa.g += '~' + znak; } // błoto wzoru i błoto skórki chodzą osobno
    const k = kafel(s, n); k.nazwa = (kafel(s, w).nazwa || w) + ': ' + imie; if (!zr) k.barwy = {}; if (!zr && prz.l && prz.g) { const p = barwyKafla(s, kafel(s, w)); for (const z in p) { const b = przebarw(p[z], prz); if (b !== p[z]) k.barwy[z] = b; } }
    warstwy.forEach(([r, u, barwa], i) => { const uu = Object.fromEntries(Object.entries(u).map(([a, v], j) => [a, Array.isArray(v) ? Math.round(v[0] + (v[1] - v[0]) * los3(prz.los | 0, i * 7 + j, 3)) : v])); for (const q of klatkiZ(s, n)) { const wid = nowaZywa(s, q, r, { u: uu, los: prz.los || 1, ...(barwa ? { barwa } : {}) }), x = kafel(s, q).warstwy.find((y) => y.id === wid); if (x) { x.id = wolne(kafel(s, q).warstwy, 'sk'); x.zywa.g = znak + '-' + i; } } }); }
  const { imie: _i, ...p1 } = prz, wpis = { id, nazwa: imie, na, prz: kop(p1) }; m.skorki.push(wpis); return wpis;
}
export function nazwij(s, mid, id, t) { const m = (s.modele || []).find((q) => q.id === mid), q = m && (m.skorki || []).find((x) => x.id === id); if (!q || !t) return false; q.nazwa = t; for (const w in q.na) { const k = kafel(s, q.na[w]); if (k) k.nazwa = ((kafel(s, w) || {}).nazwa || w) + ': ' + t; } return true; }
export function usun(s, mid, id) { const m = (s.modele || []).find((q) => q.id === mid), i = m && Array.isArray(m.skorki) ? m.skorki.findIndex((q) => q.id === id) : -1; if (i < 0) return false; const zni = new Set(Object.values(m.skorki[i].na).flatMap((q) => klatkiZ(s, q))); m.skorki.splice(i, 1); if (!m.skorki.length) delete m.skorki; for (let j = s.kafle.length - 1; j >= 0; j--) if (zni.has(s.kafle[j].id)) s.kafle.splice(j, 1); return true; }
export const czyja = (m, id) => ((m && Array.isArray(m.skorki) && m.skorki) || []).find((q) => Object.values(q.na || {}).includes(id)) || null;
export const gdzie = (m, id) => { const q = id && ((m && m.skorki) || []).find((x) => x.id === id); return (q && q.na) || {}; };

/* ---------- pierwszy prowadzi ----------
   Dorysowane na pierwszym logo ma być na każdej skórce, w jej barwach. Piksel przechodzi, gdy skórka miała w tym miejscu to samo, co wzór; gdzie ręka malowała skórkę osobno, zostaje jej malunek. */
function wiersze(z, na, od, w) { // z: wzór przed, na: wzór teraz, od: skórka (zmienia się w miejscu)
  let ile = 0; for (const y of new Set([...Object.keys(z || {}), ...Object.keys(na || {})])) { const a = (z || {})[y] || '', b = (na || {})[y] || ''; if (a === b) continue; const c = (od[y] || '').padEnd(w, PUSTY), A = a.padEnd(w, PUSTY), B = b.padEnd(w, PUSTY); if (c === A) { od[y] = b; ile++; continue; } let r = ''; for (let x = 0; x < w; x++) r += A[x] !== B[x] && c[x] === A[x] ? B[x] : c[x]; if (r !== c) { od[y] = r; ile++; } } return ile;
}
const MAPY = ['wys', 'polysk', 'swiatlo'], kop = (x) => JSON.parse(JSON.stringify(x)), bezG = (z) => { const { g: _, ...r } = z; return JSON.stringify(r); };
function kaflem(s, a0, a, b, dopisz) { // wzór przed, wzór teraz, skórka
  const [w, h] = rozmiar(s, a); if (rozmiar(s, b).join() !== w + ',' + h) { const zywe = (b.warstwy || []).filter((x) => x.zywa && String(x.zywa.g || '').startsWith(dopisz)).map((x) => ({ ...kop(x), px: {} })); for (const k of ['px', 'warstwy', ...MAPY]) if (a[k] === undefined) delete b[k]; else b[k] = kop(a[k]); b.w = a.w; b.h = a.h; if (zywe.length) { rozwarstw(s, b.id); b.warstwy.push(...zywe); } return 1; } // inna wielkość: malunek bierze cały, a przejścia zostają swoje
  let ile = 0; for (const n of MAPY) if (a0[n] || a[n]) { const o = b[n] ? { ...b[n] } : {}, q = wiersze(a0[n], a[n], o, w); if (q) { b[n] = o; ile += q; } }
  const L0 = warstwyKafla(a0), L1 = warstwyKafla(a), prosty = !maWarstwy(b), ta = (x, l) => (x.id && maWarstwy(b) ? b.warstwy.find((q) => q.id === x.id) : null) || (l[0] === x ? (prosty ? b : b.warstwy[0]) : null);
  L1.forEach((x, i) => { const byl = L0.find((q) => q.id === x.id) || (i === 0 ? L0[0] : null), t = ta(byl && L0[0] === byl && i === 0 ? L1[0] : x, L1);
    if (!byl) { rozwarstw(s, b.id); const pod = L1[i - 1], j = pod ? b.warstwy.findIndex((q) => q.id === pod.id) : -1, n = kop(x), obca = b.warstwy.find((q) => q.id === n.id); if (obca) obca.id = wolne(b.warstwy, 'sk'); /* skórka dostała kiedyś od ręki własną warstwę o tym numerze */ if (n.zywa && n.zywa.g) n.zywa.g += '~' + dopisz; b.warstwy.splice((j < 0 ? 0 : j) + 1, 0, n); ile++; return; } // nowa warstwa wzoru staje w skórce na tym samym piętrze
    if (!t) return; if (x.zywa || byl.zywa) { if (t.zywa && byl.zywa && x.zywa && bezG(t.zywa) === bezG(byl.zywa) && bezG(byl.zywa) !== bezG(x.zywa)) { t.zywa = { ...kop(x.zywa), ...(t.zywa.g ? { g: t.zywa.g } : {}) }; ile++; } else if (byl.zywa && !x.zywa && t.zywa) { delete t.zywa; t.px = kop(x.px || {}); ile++; } }
    else { const o = { ...(t.px || {}) }, q = wiersze(byl.px, x.px, o, w); if (q) { t.px = o; ile += q; } }
    if (t !== b) for (const c of ['moc', 'tryb', 'ukryta', 'n']) if ((c !== 'n' || x.id) && x[c] !== byl[c] && t[c] === byl[c]) { if (x[c] === undefined) delete t[c]; else t[c] = x[c]; ile++; } });
  if (maWarstwy(b)) for (const byl of L0) if (byl.id && !L1.some((q) => q.id === byl.id) && L1.length < L0.length && b.warstwy.length > 1) { const j = b.warstwy.findIndex((q) => q.id === byl.id); if (j > 0) { b.warstwy.splice(j, 1); ile++; } }
  return ile;
}
// skórka dostała od ręki własną barwę pod literą, którą wzór właśnie zajął swoją: ta ze skórki przeprowadza się pod wolną, z każdym pikselem, który nią maluje
function przeprowadz(s, n, z, zajete) { let i = 0; while (zajete.has(litera(i))) i++; const na = litera(i), k0 = kafel(s, n); zajete.add(na); k0.barwy[na] = k0.barwy[z]; delete k0.barwy[z]; for (const id of klatkiZ(s, n)) for (const l of warstwyKafla(kafel(s, id))) for (const y in l.px || {}) if (l.px[y].includes(z)) l.px[y] = l.px[y].split(z).join(na); }
export function zaWzorem(przed, s) { // przed: stan sprzed ruchu, s: stan w p.zmien. Oddaje, na ilu kaflach coś przeszło
  let ile = 0; for (const m of s.modele || []) if (Array.isArray(m.skorki) && m.skorki.length) for (const w of wzoryZ(s, m)) { const k0 = kafel(przed, w), k1 = kafel(s, w); if (!k0 || k0 === k1) continue; const kl0 = klatkiZ(przed, w), kl1 = klatkiZ(s, w);
    for (const q of m.skorki) { const n = q.na && q.na[w], b = n && kafel(s, n); if (!b) continue; const kb = klatkiZ(s, n), p0 = barwyKafla(przed, k0), p1 = barwyKafla(s, k1); let c = 0; for (const z in p1) if (p0[z] === undefined && (b.barwy || {})[z] !== undefined) przeprowadz(s, n, z, new Set([...Object.keys(p1), ...Object.keys(b.barwy)])); if (kl0.length === kl1.length && kb.length === kl1.length) kl1.forEach((id, i) => { const a0 = kafel(przed, kl0[i]); if (a0) c += kaflem(s, a0, kafel(s, id), kafel(s, kb[i]), m.id + '-' + q.id); });
      if (q.prz && q.prz.l) for (const z in p1) { if (p0[z] === p1[z]) continue; const mial = (b.barwy || {})[z]; if (mial !== undefined && !(p0[z] !== undefined && mial === przebarw(p0[z], q.prz))) continue; const v = przebarw(p1[z], q.prz); if (v !== p1[z]) (b.barwy ||= {})[z] = v; else if (mial !== undefined) delete b.barwy[z]; c++; } // nowa barwa na palecie wzoru dostaje swój odpowiednik w tym lakierze
      if (c) ile++; } }
  return ile;
}
export { klucz, pierwszaZ };
