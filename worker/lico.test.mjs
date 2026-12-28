// Lico: jak kafel odpowiada na wodę, ogień i mech, bez ekranu (twarz/lico.mjs). 28 XII 2026, Opus czatu. Ręka: proby/reka/co-zrobi-swiat.cjs.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../twarz/lico.mjs'; import * as Z from '../twarz/zywe-warstwy.mjs'; import { kafel, piksele } from '../twarz/tekstury.mjs';
const W = 32, deska = () => { const px = {}; for (let y = 0; y < W; y++) px[String(y).padStart(2, '0')] = Array.from({ length: W }, (_, x) => (y % 8 === 0 ? 'c' : (x * 7 + y * 13) % 11 < 4 ? 'b' : 'a')).join(''); return { format: 'tekstury/1', bok: W, kafle: [{ id: 'k', nazwa: 'Deska', w: W, h: W, barwy: { a: '#a5713f', b: '#8a5a30', c: '#3f2413' }, px }], modele: [] }; };
const inne = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n / (a.length / 4); }, N = Object.keys(L.WIELKOSCI);
test('LC1. przy zerze kafel jest swój co do piksela, a im więcej czegoś, tym więcej pikseli odpowiedziało', () => {
  const o = L.obrazKafla(deska(), 'k', 64); assert.deepEqual([o.w, o.h], [64, 64]); const odp = Object.fromEntries(N.map((n) => [n, L.odpowiedz(o, n)])); assert.equal(inne(L.wSwiecie(o.d, 64, 64, odp, {}), o.d), 0);
  for (const n of N) { const l = [0.1, 0.35, 0.7, 1].map((v) => inne(L.wSwiecie(o.d, 64, 64, odp, { [n]: v }), o.d)); assert.ok(l.every((v, i) => !i || v >= l[i - 1] - 0.02) && l[3] > (n === 'kwiat' ? 0.08 : 0.2), n + ' ' + l); }
});
test('LC2. tablica progów i okno edytora mówią to samo: przy każdej ilości niezgodne są najwyżej odcienie pośrednie', () => {
  const o = L.obrazKafla(deska(), 'k', 64); for (const n of N) { const r = L.odpowiedz(o, n); assert.equal(!!r.ton, !!L.WIELKOSCI[n].ton, n); for (const v of [0.2, 0.52, 0.8, 1]) { const a = L.wSwiecie(o.d, 64, 64, { [n]: r }, { [n]: v }), b = L.chwila(o, {}, { [n]: v }); let zle = 0, ruszA = 0, ruszB = 0; for (let i = 0; i < a.length; i += 4) { const ra = a[i] !== o.d[i] || a[i + 1] !== o.d[i + 1] || a[i + 2] !== o.d[i + 2], rb = b[i] !== o.d[i] || b[i + 1] !== o.d[i + 1] || b[i + 2] !== o.d[i + 2]; ruszA += ra; ruszB += rb; if (ra !== rb) zle++; } assert.ok(zle / (64 * 64) < 0.06, `${n} przy ${v}: ${zle} pikseli odpowiada tylko w jednym (${ruszA}, ${ruszB})`); } }
});
test('LC3. kafel odpowiada własną warstwą: przypiętą do świata, potem tą samą regułą z jego nastawami, a na końcu regułą domu', () => {
  const s = deska(); assert.equal(L.przepis(kafel(s, 'k'), 'mech').wlasna, undefined); const a = Z.nowaZywa(s, 'k', 'mech', { u: { ile: 67, katy: 8 } }); assert.deepEqual([L.przepis(kafel(s, 'k'), 'mech').wlasna, L.przepis(kafel(s, 'k'), 'mech').u.katy], [a, 8]); assert.equal(L.przepis(kafel(s, 'k'), 'zwegl').r, 'osmalone');
  const b = Z.nowaZywa(s, 'k', 'zacieki'); kafel(s, 'k').warstwy.find((l) => l.id === b).zywa.swiat = 'zwegl'; assert.deepEqual([L.przepis(kafel(s, 'k'), 'zwegl').r, L.przepis(kafel(s, 'k'), 'zwegl').wlasna], ['zacieki', b]);
});
test('LC4. gumka mówi „tu nie” także światu, a schowana nastawa nie rusza farby', () => {
  const s = deska(), przed = piksele(s, kafel(s, 'k')), w = Z.nowaZywa(s, 'k', 'osmalone'), l = kafel(s, 'k').warstwy.find((x) => x.id === w); Z.przelicz(s, 'k', w, Z.polaKafla(s, kafel(s, 'k'))); l.zywa.swiat = 'zwegl'; l.ukryta = 1; assert.equal(inne(piksele(s, kafel(s, 'k')), przed), 0);
  Z.maskuj(l, Array.from({ length: 64 }, (_, i) => [i % 8, i >> 3, 0]), W, W); const o = { w: W, h: W, d: przed }, d = L.chwila(o, { zwegl: L.przepis(kafel(s, 'k'), 'zwegl') }, { zwegl: 1 }); let wMasce = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (d[(y * W + x) * 4] !== przed[(y * W + x) * 4]) wMasce++; assert.equal(wMasce, 0); assert.ok(inne(d, przed) > 0.85);
});
test('LC5. pięć nowych reguł kładzie coś na kaflu i na modelu bez reliefu, a przy zerze nic', () => {
  for (const r of ['mokre', 'osmalone', 'przelam', 'trawa', 'kwiaty']) { const s = deska(), k = kafel(s, 'k'), d = piksele(s, k), q = Z.polaKafla(s, k); assert.ok(L.moze(r)); assert.equal(inne(Z.polozNaObrazie(d, q, { r, u: { ile: 0 }, los: 1 }), d), 0, r); assert.ok(inne(Z.polozNaObrazie(d, q, { r, u: { ile: 80 }, los: 1 }), d) > 0.1, r); const b = { ...q, bryla: true, rel: undefined }; assert.ok(inne(Z.polozNaObrazie(d, b, { r, u: { ile: 80 }, los: 1 }), d) > 0.05, r + ' na modelu'); }
});
