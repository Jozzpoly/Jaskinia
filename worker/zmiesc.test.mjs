// Skracanie odpowiedzi (worker/zmiesc.mjs, 16 XII 2026): wynik jest zawsze całym JSON-em, nigdy dłuższym niż granica, a to,
// czego brakuje, jest nazwane i policzone. Na wersji sprzed 16 XII ta sama odpowiedź była uciętym tekstem (audyt Muse).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zmiesc } from './zmiesc.mjs';

const dl = (v) => JSON.stringify(v).length;
const id = (i) => 'abcdefghjkmnpqrstvwx' + String(100000 + i);

test('ZM1. co się mieści, przechodzi bez zmian i bez pola uciete', () => {
  const d = { ok: true, rzeczy: [{ id: id(1) }], razem: 1 };
  assert.equal(zmiesc(d, 2000), d);
});

test('ZM2. spis: zostaje początek listy w całości, liczniki mówią o tym, co przyszło, a reszta jest nazwana', () => {
  const rzeczy = Array.from({ length: 60 }, (_, i) => ({ id: id(i), tytul: `Rzecz ${i}`, cechy: { tresc: 'x'.repeat(900) } }));
  const w = zmiesc({ ok: true, rzeczy, razem: 160, pokazane: 60, pominiete: 100, wszystko: true, akt: 7 }, 20000);
  assert.ok(dl(w) <= 20000, String(dl(w)));
  assert.equal(Object.keys(w)[0], 'uciete', 'o braku mówi się na początku');
  assert.ok(w.rzeczy.length > 5 && w.rzeczy.length < 60);
  assert.deepEqual(w.rzeczy, rzeczy.slice(0, w.rzeczy.length), 'pokazane rzeczy są całe');
  assert.deepEqual([w.pokazane, w.wszystko, w.dalej], [w.rzeczy.length, false, { pomin: 100 + w.rzeczy.length }], 'kursor wskazuje pierwszą rzecz, której nie ma');
  const b = w.uciete.czego_brakuje.rzeczy;
  assert.deepEqual([b.pokazane, b.razem], [w.rzeczy.length, 60]);
  assert.equal(b.reszta[0], `${id(w.rzeczy.length)} Rzecz ${w.rzeczy.length}`);
  assert.equal(w.akt, 7);
});

test('ZM3. skrzynka: kursor cofa się do ostatniego pokazanego, więc następne pytanie nie przeskoczy wiadomości', () => {
  const lista = (n, od) => Array.from({ length: n }, (_, i) => ({ rzecz: id(i), akt: od + i, tresc: 'y'.repeat(1500) }));
  const w = zmiesc({ ok: true, od: 5, wiadomosci: lista(10, 10), slowa: lista(30, 12), ostatni: 99, wiecej: false }, 12000);
  assert.ok(dl(w) <= 12000);
  assert.equal(w.wiecej, true);
  assert.ok(w.slowa.length < 30);
  assert.equal(w.ostatni, Math.min(...['wiadomosci', 'slowa'].map((k) => w[k][w[k].length - 1].akt)));
  // od najnowszych: ostatni zostaje, a starsze bierze się sprzed najstarszego pokazanego
  const n = zmiesc({ ok: true, od: 0, wiadomosci: [], slowa: lista(30, 12).reverse(), ostatni: 99, wiecej: false, najstarszy: 12 }, 12000);
  assert.deepEqual([n.ostatni, n.najstarszy, n.wiecej], [99, n.slowa[n.slowa.length - 1].akt, true]);
});

test('ZM4. jedna bardzo długa cecha: napis traci koniec, a wynik mówi, ile miał znaków', () => {
  const tresc = 'zażółć "gęślą"\n'.repeat(4000);
  const w = zmiesc({ ok: true, rzecz: { id: id(1), cechy: { tresc, nazwa: 'długa' } }, historia: [{ akt: 1 }] }, 20000, () => 'weź część');
  assert.ok(dl(w) <= 20000 && w.rzecz.cechy.tresc.length > 10000, 'granica wykorzystana, nie tylko dotrzymana');
  assert.equal(w.rzecz.cechy.nazwa, 'długa');
  assert.ok(tresc.startsWith(w.rzecz.cechy.tresc.slice(0, -1)) && w.rzecz.cechy.tresc.endsWith('…'));
  assert.equal(w.uciete.czego_brakuje['rzecz.cechy.tresc'].wszystkich, tresc.length);
  assert.equal(w.uciete.jak_dalej, 'weź część');
});

test('ZM5. dowolny kształt: zawsze cały JSON i nigdy ponad granicę (tysiące pól, zagnieżdżenia, cudzysłowy, emotki)', () => {
  let z = 20261216;
  const los = (n) => { z = (z * 1103515245 + 12345) % 2147483648; return z % n; };
  const NAPISY = ['ą'.repeat(3), '"cudzysłów"', '\n\t\\', '👍👩‍👩‍👧', 'zwykły tekst ', '\u2028', '\u0001'];
  const wartosc = (gl) => {
    const r = los(gl > 4 ? 4 : 7);
    if (r === 0) return los(1000000);
    if (r === 1) return los(2) === 1;
    if (r === 2) return null;
    if (r === 3) return NAPISY[los(NAPISY.length)].repeat(1 + los(200));
    if (r === 4) return Array.from({ length: los(14) }, () => wartosc(gl + 1));
    return Object.fromEntries(Array.from({ length: los(8) }, (_, i) => [`pole "${i}"`, wartosc(gl + 1)]));
  };
  let skrocone = 0;
  for (let i = 0; i < 1500; i++) {
    const d = { ok: true, wynik: Array.from({ length: 1 + los(30) }, () => wartosc(0)), rzeczy: wartosc(0) };
    const granica = 2000 + los(18000), w = zmiesc(d, granica), t = JSON.stringify(w);
    assert.ok(t.length <= granica, `${t.length} > ${granica} (próba ${i})`);
    assert.deepEqual(JSON.parse(t), JSON.parse(JSON.stringify(w)));
    if (w.uciete) skrocone++;
  }
  assert.ok(skrocone > 300, `próba ma co skracać (${skrocone})`);
  const drobne = Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ['p' + i, i]));
  const w = zmiesc(drobne, 20000);
  assert.ok(dl(w) <= 20000 && w.poczatek.startsWith('{"p0":0'), 'same drobne pola: początek odpowiedzi jako napis');
  assert.ok(dl(zmiesc(Array.from({ length: 9000 }, (_, i) => i), 5000)) <= 5000, 'odpowiedź, która jest listą');
});
