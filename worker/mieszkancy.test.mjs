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
  const w = kto([{ o: 'o1', kto: 'agent-x', imie: 'Fable', pisze: true, x: { m: 'ala', p: [7, 8, 2, 1.5, 1], t: 'idę' } }, { o: 'o2', imie: 'Kuba', pisze: false, x: { m: 'gosc', p: [3, 4, 1, 0, 0], n: 'Jozz', b: '#ff0000' } }, { o: 'o3', pisze: false, x: { m: 'bob', p: [1, 1, 1, 1, 0] } }, { o: 'o4', pisze: true, x: { m: 'gosc', auto: true, p: [5, 5, 1, 0, 0], n: 'Auto' } },
    { o: 'o5', x: { m: 'gosc', p: [NaN, 1, 1, 1] } }, { o: 'o6', x: null }, null, { o: 'o7', x: { m: 'gosc', p: [1e9, 0, 0, 0] } }]);
  assert.deepEqual(Object.keys(w).sort(), ['ala', 'bob', 'cyd', 'gosc@o2', 'jozz']); assert.deepEqual([w.ala.x, w.ala.y, w.ala.h, w.ala.co, w.ala.mowi, w.ala.prowadzi], [7, 8, 2, 'idzie', 'idę', 'Fable']); assert.deepEqual([w['gosc@o2'].nazwa, w['gosc@o2'].barwa, w['gosc@o2'].prowadzi], ['Kuba', '#ff0000', 'Kuba'], 'kto tylko patrzy, nie nazwie się cudzym imieniem');
  assert.ok(odl(w.bob, Z.gdzie('bob')) < 1e-9 && w.bob.prowadzi === null, 'kto tylko patrzy, nie rusza cudzego mieszkańca'); assert.equal(w.jozz.mowi, 'Cześć!'); assert.equal(w.jozz.h, 2, 'stopy na drugim klocku');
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
test('MK8. drugie polecenie w drodze: mieszkaniec skręca stamtąd, gdzie właśnie jest, a nie wraca na początek', () => {
  const pol = wyspa(), p = praca(scena({ kolumny: pol, mieszkancy: [{ ...LUDZIE[0], dom: { x: 4.5, y: 4.5 } }] })), Z = zycie(p); p.t = T0 + 90000; Z.ludzie(); const poslij = (x, y) => { p.kiedy['mieszkancy/:ala/cel/x'] = p.kiedy['mieszkancy/:ala/cel/y'] = p.t; p.stan = { ...p.stan, mieszkancy: [{ ...p.stan.mieszkancy[0], cel: { x, y } }] }; };
  let q = Z.gdzie('ala'); for (const [x, y] of [[16.5, 4.5], [4.5, 16.5], [16.5, 16.5], [4.5, 4.5]]) { poslij(x, y); let g = Z.gdzie('ala'); assert.ok(odl(g, q) < 0.9, `polecenie ${x},${y}: skok o ${odl(g, q)}`); q = g; for (let k = 0; k < 14; k++) { p.t += 250; g = Z.gdzie('ala'); assert.ok(odl(g, q) < 1.3); q = g; } }
});
test('MK9. kogo ktoś przestał prowadzić, ten czeka tam, gdzie go zostawiono, aż scena to zapisze; schowane okno i dwoje prowadzących naraz niczego nie psują', () => {
  const p = praca(scena()), Z = zycie(p), ala = (l) => Z.ludzie(l).find((x) => x.id === 'ala'), wodz = (o, x, y) => ({ o, imie: 'Neon', pisze: true, x: { m: 'ala', p: [x, y, 2, 0, 0] } }); p.t += 60000;
  assert.deepEqual([ala([wodz('o1', 12, 12)]).x, ala([]).x, ala([]).prowadzi], [12, 12, null]); p.t += 3000; assert.equal(ala([]).x, 12, 'jeszcze nikt tego nie zapisał'); p.stan = { ...p.stan, gdzie: { ala: [12, 12, p.t - 200] } }; let a = ala([]); assert.ok(Math.hypot(a.x - 12, a.y - 12) < 2.5, 'rusza stamtąd'); 
  p.stan = { ...p.stan, gdzie: {} }; ala([wodz('o1', 15, 15)]); p.t += 6500; assert.ok(Math.hypot(ala([]).x - 15, ala([]).y - 15) > 0.01, 'gdy nikt tego nie zapisze, wraca do siebie');
  const spi = [wodz('o1', 9, 9)]; assert.equal(ala(spi).prowadzi, 'Neon'); p.t += 41000; assert.equal(ala(spi).prowadzi, null, 'okno, które zamilkło, nikogo nie trzyma'); spi[0] = wodz('o1', 9.5, 9); assert.equal(ala(spi).prowadzi, 'Neon');
  const dwoje = [wodz('o2', 3, 3), wodz('o1', 14, 14)]; assert.deepEqual([ala(dwoje).x, ala(dwoje.reverse()).x, Z.ludzie(dwoje).filter((x) => x.id === 'ala').length], [14, 14, 1]);
});
test('MK10. od kiedy ktoś mówi: ze sceny wie dom, a co mówi prowadzący albo gość, liczy się od pierwszego usłyszenia, więc dymek da się zgasić', () => {
  const p = praca(scena({ mieszkancy: [{ ...LUDZIE[0], mowi: 'dawno' }, LUDZIE[1]] })), Z = zycie(p), kto = (id, l = []) => Z.ludzie(l).find((x) => x.id === id); assert.deepEqual([kto('ala').mowi, kto('ala').mowiOd], ['dawno', null]); p.kiedy['mieszkancy/:ala/mowi'] = T0 - 5000; assert.equal(kto('ala').mowiOd, T0 - 5000);
  const l = (t) => [{ o: 'o1', pisze: true, x: { m: 'bob', p: [5, 5, 2, 0, 0], t } }, { o: 'o2', pisze: false, imie: 'Kuba', x: { m: 'gosc', p: [6, 6, 2, 0, 0], t } }]; assert.equal(kto('bob', l('hej')).mowiOd, T0); p.t += 20000; assert.deepEqual([kto('bob', l('hej')).mowiOd, kto('gosc@o2', l('hej')).mowiOd], [T0, T0], 'to samo słowo nie jest co klatkę nowe'); assert.equal(kto('bob', l('hej!')).mowiOd, T0 + 20000); assert.equal(kto('bob', l('')).mowiOd, null);
});
test('MK11. co gra zrobi z wynikiem, nie zmienia życia: spis jest kopią, a wysokość liczy się z klocków także na wodzie i poza mapą', () => {
  const Z = zycie(praca(scena())), W = zycie(praca(scena())), chwile = Array.from({ length: 400 }, (_, k) => T0 + k * 13000); Z.mieszkancy().reverse(); Z.mieszkancy()[0].dom = { x: 1, y: 1 }; for (const x of Z.ludzie()) Object.assign(x, { x: -5, id: 'q' });
  for (const t of chwile) for (const id of ['ala', 'bob', 'cyd']) assert.deepEqual(Z.gdzie(id, t), W.gdzie(id, t)); assert.deepEqual([Z.wysoko(5.5, 5.5), Z.wysoko(-3, 4), Z.wysoko(0.5, 0.5) < 2], [2, 1, true]);
});
