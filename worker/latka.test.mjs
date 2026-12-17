// Ruch, który niesie zmianę, a nie całą rzecz (P2 z osądu fundamentu Fable, 17 XII 2026; kształt po ciosach Muse i Neona).
// Do 17 XII ruch poloz niósł zawsze CAŁE cechy. Trzydziestu agentów, każdy z innym polem i z wersja: "dowolna", dostawało
// trzydzieści razy „ok”, a zostawało jedno pole (L1 pokazuje to na starej drodze, która zostaje obok). Łatka (`zmiany`)
// nakłada tylko podane pola na stan z chwili zapisu; przy starym odczycie liczy, co zmieniło się od tamtej wersji, i
// odmawia, gdy ruszona grupa pól jest ta sama (grupy mówi kształt; bez nich cała rzecz jest jedną grupą, czyli jak dotąd).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';

const AGENCI = Array.from({ length: 30 }, (_, i) => 'agent-' + i);
const POLA = AGENCI.map((_, i) => 'p' + i);
let n = 0;
const op = () => 'latka-' + String(++n).padStart(6, '0');
async function swiat({ grupy } = {}) {
  let t = Date.UTC(2026, 11, 17, 2, 0, 0);
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: AGENCI }));
  const nowe = r.meta('obszar_nowe');
  const cechy = Object.fromEntries([...POLA, 'a', 'b', 'c'].map((p) => [p, { typ: 'tekst' }]));
  cechy.nazwa = { typ: 'tekst', wymagana: true };
  const k = await s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'ksztalt/1', cechy: { dla: 'tablica/1', opis: 'tablica pól do prób', cechy, ...(grupy ? { grupy } : {}) } });
  assert.equal(k.ok, true, JSON.stringify(k));
  const pocz = Object.fromEntries([...POLA, 'a', 'b', 'c'].map((p) => [p, '0']));
  const t0 = await s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'tablica/1', obszar: nowe, cechy: { nazwa: 'tablica', ...pocz } });
  assert.equal(t0.ok, true, JSON.stringify(t0));
  return { s, nowe, id: t0.rzecz, glowny: r.meta('obszar_glowny') };
}
const R = (s, kto, c) => s.ruch(kto, { op: op(), ...c });

test('L1. stara droga (cała rzecz, wersja "dowolna"): trzydzieści razy ok, zostaje jedno pole', async () => {
  const { s, id } = await swiat();
  const odczyt = s.rzecz(id);
  const wyniki = await Promise.all(AGENCI.map((a, i) => R(s, a, { co: 'poloz', rzecz: id, wersja: 'dowolna', rodzaj: 'tablica/1', cechy: { ...odczyt.cechy, [POLA[i]]: a } })));
  assert.equal(wyniki.filter((w) => w.ok).length, 30);
  const ocalale = POLA.filter((p) => s.rzecz(id).cechy[p] !== '0');
  assert.equal(ocalale.length, 1, 'na starej drodze przeżywa tylko ostatni zapis: tego łatka ma nie robić');
});

test('L2. łatka z wersja "dowolna": każdy z trzydziestu zostawia swoje pole', async () => {
  const { s, id } = await swiat();
  const wyniki = await Promise.all(AGENCI.map((a, i) => R(s, a, { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { [POLA[i]]: a } })));
  assert.equal(wyniki.filter((w) => w.ok).length, 30, JSON.stringify(wyniki.find((w) => !w.ok)));
  const teraz = s.rzecz(id).cechy;
  for (let i = 0; i < 30; i++) assert.equal(teraz[POLA[i]], AGENCI[i]);
  assert.equal(teraz.nazwa, 'tablica', 'pola spoza łatki zostają');
});

test('L3. łatka ze starym odczytem i bez grup w kształcie: cudza zmiana gdziekolwiek daje 409 jak dotąd', async () => {
  const { s, id } = await swiat();
  const stary = s.rzecz(id).wersja;
  assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { a: 'A' } })).ok, true);
  const w = await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { c: 'C' } });
  assert.equal(w.status, 409, JSON.stringify(w));
  assert.deepEqual(w.zmienione_od_odczytu, ['a']);
  assert.equal(s.rzecz(id).cechy.c, '0');
});

test('L4. grupy z kształtu: zmiana w innej grupie scala się, w tej samej daje 409 z dzisiejszym stanem grupy', async () => {
  const { s, id } = await swiat({ grupy: [['a', 'b']] });
  const stary = s.rzecz(id).wersja;
  assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { a: 'A' } })).ok, true);
  const obok = await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { c: 'C' } });
  assert.equal(obok.ok, true, JSON.stringify(obok));
  const zderzenie = await R(s, 'agent-2', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { b: 'B' } });
  assert.equal(zderzenie.status, 409, JSON.stringify(zderzenie));
  assert.deepEqual(zderzenie.teraz, { a: 'A', b: '0' }, 'odmowa pokazuje dzisiejszy stan całej ruszonej grupy');
  const t = s.rzecz(id).cechy;
  assert.deepEqual([t.a, t.b, t.c], ['A', '0', 'C']);
});

test('L5. null zdejmuje pole; zdjęcie wymaganego odrzuca zwykłe sprawdzenie kształtu', async () => {
  const { s, id } = await swiat();
  assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: null } })).ok, true);
  assert.equal('a' in s.rzecz(id).cechy, false);
  const w = await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { nazwa: null } });
  assert.equal(w.ok, false);
  assert.equal(s.rzecz(id).cechy.nazwa, 'tablica');
});

test('L6. łatka bez rzeczy, bez wersji, z cechami naraz albo z innym rodzajem: 400', async () => {
  const { s, id } = await swiat();
  for (const c of [
    { co: 'poloz', rodzaj: 'tablica/1', zmiany: { a: 'x' } },
    { co: 'poloz', rzecz: id, zmiany: { a: 'x' } },
    { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'x' }, cechy: { nazwa: 'y' } },
    { co: 'poloz', rzecz: id, wersja: 'dowolna', rodzaj: 'projekt/1', zmiany: { a: 'x' } },
    { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: {} },
    { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: ['a'] },
  ]) {
    const w = await R(s, 'agent-0', c);
    assert.equal(w.status, 400, JSON.stringify(c) + ' → ' + JSON.stringify(w));
  }
});

test('L7. tam, gdzie agent tylko proponuje, łatka staje się propozycją całej rzeczy na dzisiejszej wersji', async () => {
  const { s, id, glowny } = await swiat();
  const ob = await R(s, 'jozz', { co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'Tylko propozycje', ile_wolno: 'proponowac' } });
  const przen = s.rzecz(id);
  assert.equal((await R(s, 'jozz', { co: 'poloz', rzecz: id, wersja: przen.wersja, rodzaj: 'tablica/1', obszar: ob.rzecz, cechy: przen.cechy })).ok, true);
  const w = await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A' } });
  assert.equal(w.skutek, 'propozycja', JSON.stringify(w));
  const p = s.rzecz(w.propozycja);
  assert.equal(p.cechy.wersja, s.rzecz(id).wersja);
  assert.equal(p.cechy.tresc.cechy.a, 'A');
  assert.equal(p.cechy.tresc.cechy.nazwa, 'tablica');
  void glowny;
});

test('L8. ponowienie tej samej łatki (ten sam op) po cudzej zmianie: ta sama czynność, nic nie ginie (uwaga Fable)', async () => {
  const { s, id } = await swiat();
  const moj = op();
  const raz = await s.ruch('agent-0', { op: moj, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A' } });
  assert.equal(raz.ok, true, JSON.stringify(raz));
  assert.equal((await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { c: 'C' } })).ok, true);
  const znowu = await s.ruch('agent-0', { op: moj, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A' } });
  assert.equal(znowu.ok, true, JSON.stringify(znowu));
  assert.equal(znowu.powtorzone, true);
  const t = s.rzecz(id).cechy;
  assert.deepEqual([t.a, t.c], ['A', 'C'], 'ponowienie nie cofa cudzej zmiany');
  const inna = await s.ruch('agent-0', { op: moj, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'inne' } });
  assert.equal(inna.status, 409, 'inna łatka pod tym samym op to inna czynność');
  assert.equal(s.rzecz(id).cechy.a, 'A');
});

test('L9. grupy: [] znaczy to samo co brak grup, a listy ze wspólną cechą są jedną całością (atak Muse)', async () => {
  {
    const { s, id } = await swiat({ grupy: [] });
    const stary = s.rzecz(id).wersja;
    assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { a: 'A' } })).ok, true);
    assert.equal((await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { c: 'C' } })).status, 409, 'pusta lista nie rozbija rzeczy na pojedyncze pola');
  }
  {
    const { s, id } = await swiat({ grupy: [['a', 'b'], ['b', 'c']] });
    const stary = s.rzecz(id).wersja;
    assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { a: 'A' } })).ok, true);
    const w = await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { c: 'C' } });
    assert.equal(w.status, 409, 'b wiąże a z c');
    assert.deepEqual(w.teraz, { a: 'A', b: '0', c: '0' });
    assert.equal((await R(s, 'agent-2', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { p0: 'x' } })).ok, true, 'pole spoza list dalej scala się samo');
  }
});

test('L10. zastrzeżone nazwy w łatce (__proto__, constructor, prototype): 400, a nie ok bez skutku (atak Muse)', async () => {
  const { s, id } = await swiat();
  for (const z of ['{"__proto__":{"x":1}}', '{"constructor":"x"}', '{"prototype":"x","a":"A"}']) {
    const w = await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: JSON.parse(z) });
    assert.equal(w.status, 400, z + ' → ' + JSON.stringify(w));
  }
  assert.equal(s.rzecz(id).cechy.a, '0');
});

test('L11. odłożenie i przeniesienie po odczycie: łatka ze starej wersji daje 409, nie pisze w odłożonej i nie cofa przeniesienia (Neon S1, S2)', async () => {
  {
    const { s, id } = await swiat();
    const stary = s.rzecz(id).wersja;
    assert.equal((await R(s, 'jozz', { co: 'odloz', rzecz: id, wersja: stary })).ok, true);
    const w = await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { c: 'C' } });
    assert.equal(w.status, 409, JSON.stringify(w));
    assert.equal(w.odlozone, true);
    assert.equal(s.rzecz(id).cechy.c, '0');
  }
  {
    const { s, id, nowe } = await swiat({ grupy: [['a']] });
    const ob = await R(s, 'jozz', { co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'Drugi', ile_wolno: 'prowadzic' } });
    const o = s.rzecz(id);
    assert.equal((await R(s, 'jozz', { co: 'poloz', rzecz: id, wersja: o.wersja, rodzaj: 'tablica/1', obszar: ob.rzecz, cechy: o.cechy })).ok, true);
    const w = await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: o.wersja, obszar: nowe, zmiany: { c: 'C' } });
    assert.equal(w.status, 409, JSON.stringify(w));
    assert.equal(s.rzecz(id).obszar, ob.rzecz, 'przeniesienie zostaje');
  }
});

test('L12. ponowienie liczy skutek aktu: op zużyty na odłożenie albo na inną łatkę daje 409, nie powtorzone (Neon S5)', async () => {
  const { s, id } = await swiat();
  const x = op();
  assert.equal((await s.ruch('agent-0', { op: x, co: 'odloz', rzecz: id, wersja: s.rzecz(id).wersja })).ok, true);
  assert.equal((await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: '0' } })).status, 409);
  const { s: s2, id: id2 } = await swiat();
  const y = op();
  assert.equal((await s2.ruch('agent-0', { op: y, co: 'poloz', rzecz: id2, wersja: 'dowolna', zmiany: { a: 'A' } })).ok, true);
  for (const z of [{ b: '0' }, { nieistniejace: null }, { a: 'A', b: 'B' }]) {
    const w = await s2.ruch('agent-0', { op: y, co: 'poloz', rzecz: id2, wersja: 'dowolna', zmiany: z });
    assert.equal(w.status, 409, JSON.stringify(z) + ' → ' + JSON.stringify(w));
  }
  const ta = await s2.ruch('agent-0', { op: y, co: 'poloz', rzecz: id2, wersja: 'dowolna', zmiany: { a: 'A' } });
  assert.equal(ta.powtorzone, true);
});

test('L13. ponowienie łatki z nazwą z Object.prototype i płaska lista grup (Neon S7b, S3)', async () => {
  {
    const { s, id } = await swiat();
    const x = op();
    assert.equal((await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A', toString: null } })).ok, true);
    assert.equal((await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { c: 'C' } })).ok, true);
    const w = await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A', toString: null } });
    assert.equal(w.powtorzone, true, JSON.stringify(w));
  }
  {
    const { s, id } = await swiat({ grupy: ['a', 'b'] });
    const stary = s.rzecz(id).wersja;
    assert.equal((await R(s, 'agent-0', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { a: 'A' } })).ok, true);
    assert.equal((await R(s, 'agent-1', { co: 'poloz', rzecz: id, wersja: stary, zmiany: { b: 'B' } })).status, 409, 'płaska lista nie zdejmuje ochrony: cała rzecz jest jedną grupą');
  }
});

test('L14. ponowienie łatki, która sama przeniosła rzecz do innego obszaru: powtorzone, nie 409 (Neon S13)', async () => {
  const { s, id } = await swiat();
  const ob = await R(s, 'jozz', { co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'Drugi', ile_wolno: 'prowadzic' } });
  const x = op();
  const raz = await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', obszar: ob.rzecz, zmiany: { a: 'A' } });
  assert.equal(raz.ok, true, JSON.stringify(raz));
  const znowu = await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', obszar: ob.rzecz, zmiany: { a: 'A' } });
  assert.equal(znowu.powtorzone, true, JSON.stringify(znowu));
  assert.equal((await s.ruch('agent-0', { op: x, co: 'poloz', rzecz: id, wersja: 'dowolna', zmiany: { a: 'A' } })).status, 409, 'bez obszaru to inna czynność');
});
