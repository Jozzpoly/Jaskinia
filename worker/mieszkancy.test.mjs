// Mieszkańcy mapy w każdej grze (24 XII 2026, twarz/mieszkancy.mjs): gdzie kto jest, wynika ze sceny i godziny, więc każde okno liczy to samo.
// Że biblioteka liczy to, co liczyła gra wyspy, sprawdzone przy wyjęciu: 21 600 chwil na prawdziwej wyspie, zero różnic. Rękę sprawdza proby/wyspa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zycie } from '../twarz/mieszkancy.mjs';
import { mapaBibliotek, PLIKI_BIBLIOTEK } from './biblioteki.mjs';

const N = 20, wyspa = (f = () => 'pt') => { const o = {}; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[x + ',' + y] = x < 2 || y < 2 || x > N - 3 || y > N - 3 ? 'pw' : f(x, y); return o; };
const LUDZIE = [['ala', 5, 5], ['bob', 14, 6], ['cyd', 8, 14], ['jozz', 10, 10]].map(([id, x, y], i) => ({ id, nazwa: id.toUpperCase(), barwa: '#1122' + (30 + i), dom: { x: x + 0.5, y: y + 0.5 } }));
const T0 = Date.UTC(2026, 11, 24, 6), scena = (d = {}) => ({ format: 'mapa-klockow/2', rozmiar: N, kolumny: wyspa(), pora: 10, tempo: 0, zegar: { t: T0, pora: 10, tempo: 0, z: 10 }, mieszkancy: LUDZIE, ...d });
const praca = (stan, t = T0) => ({ stan, t, kiedy: {}, teraz() { return this.t; }, odKiedy(a) { return this.kiedy[a] || null; } }), odl = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('MK1. dwa okna z różnymi zegarkami i różną chwilą wejścia widzą to samo; każdy chodzi, bez skoków i nigdy po wodzie ani przez drzewo', () => {
  const s = scena({ kolumny: wyspa((x, y) => ((x * 7 + y * 3) % 11 === 0 ? 'ptl' : 'pt')) }), a = zycie(praca(s)), p = praca(s, T0 + 5e6), b = zycie(p); b.ludzie(); p.t = T0; let szedl = new Set(), byl = {};
  for (let k = 0; k < 2400; k++) { const ms = T0 + k * 250; for (const id of ['ala', 'bob', 'cyd']) { const g = a.gdzie(id, ms); assert.deepEqual(g, b.gdzie(id, ms)); if (g.co === 'idzie') szedl.add(id); if (byl[id]) assert.ok(odl(g, byl[id]) < 1.3, id + ' skoczył o ' + odl(g, byl[id])); byl[id] = g; const kol = s.kolumny[(g.x | 0) + ',' + (g.y | 0)]; assert.ok(!/[wl]$/.test(kol), id + ' stoi na: ' + kol); } }
  assert.deepEqual([...szedl].sort(), ['ala', 'bob', 'cyd']); assert.deepEqual(a.gdzie('jozz').co, 'stoi', 'on sam nie chodzi'); assert.equal(a.gdzie('ktoś'), null);
});
test('MK2. polecenie agenta zaczyna się tam, gdzie mieszkaniec właśnie stoi, i kończy tam, dokąd go posłano, a potem wraca do swojego życia', () => {
  const p = praca(scena()), Z = zycie(p); p.t = T0 + 100000; const przed = Z.gdzie('bob'); p.kiedy['mieszkancy/:bob/cel/x'] = p.t; p.stan = { ...p.stan, mieszkancy: LUDZIE.map((m) => (m.id === 'bob' ? { ...m, cel: { x: 4.5, y: 15.5 } } : m)) };
  let q = Z.gdzie('bob'); assert.ok(odl(q, przed) < 0.8, 'rusza stamtąd: ' + odl(q, przed)); let doszedl = false; for (let k = 0; k < 160; k++) { p.t += 250; const g = Z.gdzie('bob'); assert.ok(odl(g, q) < 1.3); q = g; if (Math.hypot(g.x - 4.5, g.y - 15.5) < 1) doszedl = true; } assert.ok(doszedl); let odszedl = false; for (let k = 0; k < 400; k++) { p.t += 1000; if (Math.hypot(Z.gdzie('bob').x - 4.5, Z.gdzie('bob').y - 15.5) > 2) odszedl = true; } assert.ok(odszedl, 'nie stoi tam do końca świata');
});
test('MK3. kto jest teraz na mapie: mieszkaniec prowadzony przez kogoś jest tam, gdzie tamten go postawił; gość ma własną postać; auto i śmieci nikim nie są', () => {
  const Z = zycie(praca(scena({ mieszkancy: [...LUDZIE.slice(0, 3), { ...LUDZIE[3], mowi: '  Cześć!  ' }] }))), kto = (l) => Object.fromEntries(Z.ludzie(l).map((x) => [x.id, x]));
  const w = kto([{ o: 'o1', kto: 'agent-x', imie: 'Fable', pisze: true, x: { m: 'ala', p: [7, 8, 2, 1.5, 1], t: 'idę' } }, { o: 'o2', imie: 'Gość', pisze: false, x: { m: 'gosc', p: [3, 4, 1, 0, 0], n: 'Kuba', b: '#ff0000' } }, { o: 'o3', pisze: false, x: { m: 'bob', p: [1, 1, 1, 1, 0] } }, { o: 'o4', pisze: true, x: { m: 'gosc', auto: true, p: [5, 5, 1, 0, 0], n: 'Auto' } },
    { o: 'o5', x: { m: 'gosc', p: [NaN, 1, 1, 1] } }, { o: 'o6', x: null }, null, { o: 'o7', x: { m: 'gosc', p: [1e9, 0, 0, 0] } }]);
  assert.deepEqual(Object.keys(w).sort(), ['ala', 'bob', 'cyd', 'gosc@o2', 'jozz']); assert.deepEqual([w.ala.x, w.ala.y, w.ala.h, w.ala.co, w.ala.mowi, w.ala.prowadzi], [7, 8, 2, 'idzie', 'idę', 'Fable']); assert.deepEqual([w['gosc@o2'].nazwa, w['gosc@o2'].barwa, w['gosc@o2'].prowadzi], ['Kuba', '#ff0000', 'Gość']);
  assert.ok(odl(w.bob, Z.gdzie('bob')) < 1e-9 && w.bob.prowadzi === null, 'kto tylko patrzy, nie rusza cudzego mieszkańca'); assert.equal(w.jozz.mowi, 'Cześć!'); assert.equal(w.jozz.h, null);
});
test('MK4. o zmroku wszyscy wracają pod dom i siadają; godzina płynie w tempie mapy i nie zależy od tego, kto patrzy', () => {
  const p = praca(scena({ pora: 20, tempo: 1, zegar: { t: T0, pora: 20, tempo: 1, z: 20 } })), Z = zycie(p); assert.equal(Z.pora(), 20); assert.ok(Math.abs(Z.pora(T0 + 120000) - 22) < 1e-9); assert.ok(Math.abs(Z.pora(T0 + 6 * 60000) - 2) < 1e-9, 'po północy liczy od zera');
  for (const m of LUDZIE.slice(0, 3)) { const g = Z.gdzie(m.id, T0 + 200000); assert.equal(g.co, 'siedzi'); assert.ok(odl(g, m.dom) < 1); }
});
test('MK5. mapa zmienia się pod nogami: nowy mur omija się dookoła, a kto nie ma gdzie żyć, tego nie ma', () => {
  const p = praca(scena()), Z = zycie(p); Z.ludzie(); p.stan = { ...p.stan, kolumny: wyspa((x, y) => (x === 10 && y !== 16 ? 'ptcccc' : 'pt')), mieszkancy: [{ ...LUDZIE[0], cel: { x: 15.5, y: 5.5, od: T0 + 5000 } }] }; p.t += 1000; let g, przez = [];
  for (let k = 0; k < 600; k++) { g = Z.gdzie('ala', p.t += 100); if ((g.x | 0) === 10) przez.push(g.y | 0); if (g.x > 15 && g.co !== 'idzie') break; } assert.ok(g.x > 14, 'doszła: ' + JSON.stringify(g)); assert.ok(przez.length && przez.every((y) => y === 16), 'przez mur tylko furtką: ' + [...new Set(przez)]);
  p.stan = { ...p.stan, kolumny: {} }; p.t += 1000; assert.equal(Z.gdzie('ala'), null); assert.deepEqual(Z.ludzie(), []);
});
test('MK6. scena niekompletna, dawna albo zepsuta niczego nie kładzie', () => {
  for (const s of [undefined, null]) { const Z = zycie(praca(s)); assert.deepEqual([Z.ludzie(), Z.gdzie('ala'), Z.pora()], [[], null, 12]); }
  for (const d of [{ mieszkancy: 'x' }, { mieszkancy: [null, 7, {}, { id: '' }, { id: 'a', dom: { x: 'q' } }, { id: 'a' }, { id: 'b', cel: { x: NaN, y: 2 } }, { id: 'c', cel: 'tam' }] }, { rozmiar: -4 }, { rozmiar: 1e9 }, { gdzie: { ala: ['x'] }, ostatnio: ['a'] }, { zegar: 'x', pora: 'x', tempo: 'x' }, { kolumny: { '3,3': 7, x: 'pt' } }]) { const p = praca(scena(d)), Z = zycie(p); for (let k = 0; k < 40; k++) { p.t += 5000; Z.ludzie([{ o: 1, x: { m: 'ala', p: [1, 1, 1, 1] } }]); assert.ok(Number.isFinite(Z.pora())); } }
  const dawna = zycie(praca({ mapa: { wiersze: Array.from({ length: 28 }, () => Array(28).fill('pt').join(' ')) }, mieszkancy: LUDZIE })); assert.equal(dawna.ludzie().length, 4);
});
test('MK7. dom podaje życie mieszkańców każdemu narzędziu, które o nie prosi, a gra wyspy bierze je stamtąd i nie liczy po swojemu', () => {
  const m = mapaBibliotek("<script type=module>import { zycie } from 'jaskinia/mieszkancy';</script>"); assert.match(m, /"jaskinia\/mieszkancy":"\/jaskinia\/mieszkancy\.mjs"/); assert.ok(!/three/.test(m), 'nie ciągnie niczego więcej'); assert.ok(PLIKI_BIBLIOTEK.includes('/jaskinia/mieszkancy.mjs'));
  const g = readFileSync(new URL('../public/narzedzia/zejscie/guest.html', import.meta.url), 'utf8'); assert.ok(g.includes("await import('jaskinia/mieszkancy')") && !/function (gdzieSkonczy|szlak|podziel|zegarZeSceny)\(/.test(g)); assert.ok(readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').includes('/jaskinia/mieszkancy.mjs\n  Access-Control-Allow-Origin: *') || readFileSync(new URL('../public/_headers', import.meta.url), 'utf8').includes('/jaskinia/mieszkancy.mjs\r\n  Access-Control-Allow-Origin: *'));
});
