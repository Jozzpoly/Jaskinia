// Pulpit na telefonie (24 XII 2026, Opus czatu): czysty rachunek ekranu z ikonami. Ręka: proby/reka/telefon-pulpit.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ekranTelefonu, porzadekTelefonu, przestawNaTelefonie, wysokoscKarteczki, BRZEG } from '../twarz/przestrzen/telefon.mjs';
const F = ['a', 'a', 'a', 'b', 'b', '', 'c', 'c', 'c', 'c', ''], projekty = F.map((f, i) => ({ id: 'p' + i, nazwa: 'P' + i, rodzina: f, zycie: new Date(Date.UTC(2026, 10, 1 + ((i * 7) % 11))).toISOString() }));
const N = (id, tekst) => ({ id, nazwa: id, rodzina: '', dodane: { r: 'notatka', tekst } }), S = (id, k = 'gosc') => ({ id, nazwa: id, rodzina: '', dodane: { r: 'rzecz', id: 'x', k } }), wszystko = [...projekty, N('d:kartka', 'Cześć.\n\nTo jest dłuższa karteczka, która zajmuje kilka wierszy na wąskim ekranie telefonu.'), S('d:dron000'), S('d:obraz00', 'plik'), S('d:okno000')];
const kol = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
test('PT1. na każdej szerokości telefonu wszystko mieści się w ekranie, nikt na nikim, trzy kolumny, a karteczka i obrazek na całą szerokość', () => {
  for (const W of [320, 360, 390, 430, 560]) { const e = ekranTelefonu(wszystko, W), P = [...e.prostokaty]; assert.equal(P.length, wszystko.length);
    for (const [i, r] of P) { assert.ok(r.x >= BRZEG - 0.01 && r.x + r.w <= W - BRZEG + 0.01 && r.y >= 0 && r.y + r.h <= e.wys, `${i} w ${W}`); assert.ok(r.w >= 90 && r.h >= 60, `${i}: da się trafić palcem w ${W}`); for (const [j, q] of P) if (i < j) assert.ok(!kol(r, q), `${i} na ${j} w ${W}`); }
    for (const id of ['d:kartka', 'd:obraz00']) assert.equal(e.prostokaty.get(id).w, W - 2 * BRZEG); assert.equal(new Set(P.filter(([i]) => i[0] === 'p').map(([, r]) => Math.round(r.x))).size, W < 480 ? 3 : 4); }
});
test('PT2. na górze to, co położył, potem rodzina po rodzinie, a bez rodziny na końcu; nowe rzeczy dochodzą na górę, nowe projekty na dół, a ułożone palcem stoją', () => {
  const p = porzadekTelefonu(wszystko); assert.deepEqual(p.slice(0, 4), ['d:kartka', 'd:dron000', 'd:obraz00', 'd:okno000']); const r = p.slice(4).map((id) => F[+id.slice(1)]); assert.deepEqual(r.filter((x, i) => x !== r[i - 1]), ['c', 'a', 'b', '']);
  const K = ['p5', 'd:dron000', 'p0', 'nie-ma-juz']; const q = porzadekTelefonu(wszystko, K); assert.deepEqual(q.slice(0, 6), ['d:kartka', 'd:obraz00', 'd:okno000', 'p5', 'd:dron000', 'p0']); assert.equal(q.length, wszystko.length); assert.ok(!q.includes('nie-ma-juz')); assert.deepEqual(porzadekTelefonu(wszystko, p), p); for (const z of [null, 'x', {}, 7]) assert.deepEqual(porzadekTelefonu(wszystko, z), p);
});
test('PT3. palec przestawia: przed kaflem, za kaflem, pod karteczkę, kilka naraz; puszczony na swoim miejscu niczego nie zmienia', () => {
  const e = ekranTelefonu(wszystko, 390), sr = (id, fx = 0.5, fy = 0.5) => { const r = e.prostokaty.get(id); return { x: r.x + r.w * fx, y: r.y + r.h * fy }; }, [a, b, c, d] = e.porzadek.filter((i) => i[0] === 'p');
  const bez = (L, x) => L.filter((i) => i !== x), po = (L, x) => L[L.indexOf(x) + 1]; const przed = przestawNaTelefonie(e, [d], sr(a, 0.2)); assert.equal(po(przed, d), a); assert.deepEqual(bez(przed, d), bez(e.porzadek, d)); const za = przestawNaTelefonie(e, [a], sr(c, 0.8)); assert.equal(po(za, c), a); assert.deepEqual(bez(za, a), bez(e.porzadek, a));
  assert.deepEqual(przestawNaTelefonie(e, [b], sr(b)), e.porzadek); assert.equal(po(przestawNaTelefonie(e, [a], sr('d:kartka', 0.5, 0.9)), 'd:kartka'), a); assert.equal(przestawNaTelefonie(e, [a], sr('d:kartka', 0.5, 0.1))[0], a);
  const dwa = przestawNaTelefonie(e, [a, b], { x: 200, y: 1e4 }); assert.deepEqual(dwa.slice(-2), [a, b]); assert.equal(dwa.length, wszystko.length); assert.deepEqual(przestawNaTelefonie(e, ['nie-ma'], { x: 0, y: 0 }), e.porzadek);
});
test('PT4. karteczka rośnie z tekstem, ale nie zajmuje całego ekranu', () => { assert.ok(wysokoscKarteczki('a', 366) < 80); assert.ok(wysokoscKarteczki('x'.repeat(300), 366) > wysokoscKarteczki('x'.repeat(100), 366)); assert.equal(wysokoscKarteczki('x\n'.repeat(400), 366), 460); });
