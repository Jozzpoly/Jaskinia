// Część układu okien (jedno okno albo kilka) idzie spać jako jedno i wraca w tym samym kształcie, obok tych samych
// sąsiadów, z tym samym udziałem (twarz/jaskinia/10-model.js). Jozz, 15 XII 21:10: „nadal nie mogę przesunąć okna
// całkowicie aż zniknie”. Opus czatu, 15 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const kod = readFileSync(new URL('../twarz/jaskinia/10-model.js', import.meta.url), 'utf8');
const M = vm.createContext({ clamp: (v, a, b) => Math.max(a, Math.min(b, v)), R: {} });
vm.runInContext(kod + '\n;globalThis.__m = { leaf, row, col, leafIds, layoutRects, nodeOf, anchorOf, anchorOfPart, anchorFor, withAsleep, prunePart, putPartBack, dockBack, without, wrap, wrapWhere, splitAt, wrocNaMiejsce, closeWin, validLayout, replaceLeaf };', M);
const m = M.__m;
const J = (x) => JSON.parse(JSON.stringify(x)); // tablice z drugiego kontekstu porównujemy jako dane

// układ Start: Przestrzeń i Puls po lewej, Kataster nad Kartą po prawej
const start = () => m.row(0.7, m.col(0.78, m.leaf('prz'), m.leaf('puls')), m.col(0.5, m.leaf('kat'), m.leaf('karta')));

test('część znaleziona po zbiorze okien, nie po kolejności', () => {
  const t = start();
  assert.deepEqual(J(m.leafIds(m.nodeOf(t, ['karta', 'kat']))), ['kat', 'karta']);
  assert.equal(m.nodeOf(t, ['kat', 'prz']), null);
});

test('kotwica części: sąsiedzi po drugiej stronie, strona i udział sprzed ściśnięcia', () => {
  const a = m.anchorOfPart(start(), ['kat', 'karta']);
  assert.deepEqual(J(a), { leaves: ['prz', 'puls'], side: 'right', share: 0.30000000000000004 });
  const b = m.anchorOfPart(start(), ['puls']);
  assert.deepEqual(J(b), { leaves: ['prz'], side: 'bottom', share: 0.21999999999999997 });
});

test('część wraca dokładnie tam, skąd poszła: te same prostokąty co do piksela', () => {
  const L = { tree: start() };
  const przed = J(m.layoutRects(L.tree, 1920, 1046).wins);
  const ids = ['kat', 'karta'], ksztalt = JSON.parse(JSON.stringify(m.nodeOf(L.tree, ids))), kotwica = m.anchorOfPart(L.tree, ids);
  for (const id of ids) L.tree = m.without(L.tree, id);
  assert.deepEqual(J(m.leafIds(L.tree)), ['prz', 'puls']);
  assert.equal(m.putPartBack(L, ksztalt, kotwica), true);
  assert.deepEqual(J(m.layoutRects(L.tree, 1920, 1046).wins), przed);
});

test('gdy sąsiadów już nie ma, część staje obok największego okna i nikt nie ginie', () => {
  const L = { tree: m.row(0.5, m.leaf('x'), m.leaf('y')) };
  m.putPartBack(L, m.col(0.5, m.leaf('kat'), m.leaf('karta')), { leaves: ['prz', 'puls'], side: 'right', share: 0.3 });
  assert.deepEqual(J(m.leafIds(L.tree)).sort(), ['karta', 'kat', 'x', 'y']);
});

test('część bez okien, których już nie ma (stare wpisy odcięte limitem), zostaje w swoim kształcie', () => {
  const p = m.prunePart(m.col(0.5, m.leaf('kat'), m.row(0.4, m.leaf('a'), m.leaf('b'))), new Set(['kat', 'b']));
  assert.deepEqual(J(m.leafIds(p)), ['kat', 'b']);
  assert.equal(p.d, 'col');
  assert.equal(m.prunePart(m.leaf('kat'), new Set()), null);
});

test('wstawienie jednego okna działa jak przedtem (wrap i splitAt na nowym wrapNode)', () => {
  const t = m.splitAt(m.row(0.5, m.leaf('a'), m.leaf('b')), 'b', 'bottom', 'c', 0.25);
  assert.deepEqual(J(m.leafIds(t)), ['a', 'b', 'c']);
  assert.equal(t.b.d, 'col');
  assert.equal(t.b.r, 0.75);
});

test('dwa okna uśpione po kolei wracają w tej samej kolejności do układu sprzed (Jozz nie musi pamiętać kolejności)', () => {
  // sen zapamiętuje układ razem z oknami, które już śpią (withAsleep), a powrót szuka miejsca w nim (anchorFor)
  const L = { tree: start(), floats: [] };
  const przed = J(m.layoutRects(L.tree, 1920, 1046).wins), closed = [];
  for (const id of ['kat', 'karta']) {
    closed.push({ key: 'c' + id, id, anchor: m.anchorOf(L.tree, id), before: m.withAsleep(JSON.parse(JSON.stringify(L.tree)), closed) });
    L.tree = m.without(L.tree, id);
  }
  assert.deepEqual(J(m.leafIds(L.tree)), ['prz', 'puls']);
  for (const id of ['kat', 'karta']) { // ta sama kolejność co przy usypianiu
    const c = closed.find((x) => x.id === id);
    L.floats.push({ id, x: 0, y: 0, w: 0.4, h: 0.4, anchor: m.anchorFor(L.tree, c.before, [id], c.anchor) });
    m.dockBack(L, id);
  }
  assert.deepEqual(J(m.layoutRects(L.tree, 1920, 1046).wins), przed);
});

test('w odwrotnej kolejności też wracają do układu sprzed', () => {
  const L = { tree: start(), floats: [] };
  const przed = J(m.layoutRects(L.tree, 1920, 1046).wins), closed = [];
  for (const id of ['kat', 'karta']) {
    closed.push({ key: 'c' + id, id, anchor: m.anchorOf(L.tree, id), before: m.withAsleep(JSON.parse(JSON.stringify(L.tree)), closed) });
    L.tree = m.without(L.tree, id);
  }
  for (const id of ['karta', 'kat']) {
    const c = closed.find((x) => x.id === id);
    L.floats.push({ id, x: 0, y: 0, w: 0.4, h: 0.4, anchor: m.anchorFor(L.tree, c.before, [id], c.anchor) });
    m.dockBack(L, id);
  }
  assert.deepEqual(J(m.layoutRects(L.tree, 1920, 1046).wins), przed);
});

// nagranie Jozza z 23 XII: gra | [druga gra | suwaki]; suwaki usnęły, potem druga gra, a suwaki wróciły na pół ekranu
const W = 1488, H = 800, prost = (L) => J(m.layoutRects(L.tree, W, H).wins);
const swiat = (tree) => { const L = { tree, wins: Object.fromEntries(m.leafIds(tree).map((id) => [id, { type: 'gra', st: {} }])), floats: [], closed: [], max: null, focus: null }; return L; };
const uspij = (L, id) => { const c = { key: 'c-' + id, id, side: 'right', pos: 0.5, float: null, anchor: m.anchorOf(L.tree, id), before: J(m.withAsleep(J(L.tree), L.closed)), byly: J(m.leafIds(L.tree)) }; L.tree = m.without(L.tree, id); L.closed.push(c); return c; };
const obudz = (L, id) => { const c = L.closed.find((x) => x.id === id); L.closed = L.closed.filter((x) => x !== c); return m.wrocNaMiejsce(L, m.leaf(id), c.before, c.byly, W, H); };

test('okno wraca takie, jakie było, choć sąsiad jeszcze śpi, a gdy wrócą wszyscy, układ jest ten sam co do piksela', () => {
  for (const kolejnosc of [['suwaki', 'druga'], ['druga', 'suwaki']]) {
    const L = swiat(m.row(0.5, m.leaf('gra'), m.row(0.5, m.leaf('druga'), m.leaf('suwaki')))), przed = prost(L); uspij(L, 'suwaki'); uspij(L, 'druga'); assert.equal(prost(L).gra.w, W);
    // suwaki usnęły przy drugiej grze (369), druga gra już bez nich (742): każde wraca takie, jak zasypiało
    assert.equal(obudz(L, kolejnosc[0]), true); const r = prost(L)[kolejnosc[0]], byl = kolejnosc[0] === 'suwaki' ? 369 : 742; assert.ok(Math.abs(r.w - byl) <= 1, kolejnosc[0] + ': ' + r.w + ' zamiast ' + byl);
    assert.equal(obudz(L, kolejnosc[1]), true); assert.deepEqual(prost(L), przed);
  }
});

test('granica, którą przesunął w tym czasie, zostaje, a okno i tak wraca obok swojego sąsiada', () => {
  const L = swiat(m.row(0.5, m.leaf('gra'), m.row(0.5, m.leaf('druga'), m.leaf('suwaki')))); uspij(L, 'suwaki'); L.tree.r = 0.7; assert.equal(obudz(L, 'suwaki'), true);
  assert.deepEqual([L.tree.r, J(m.leafIds(L.tree)), L.tree.b.r], [0.7, ['gra', 'druga', 'suwaki'], 0.5]);
  // kolumny w wierszu: ta sama reguła w drugą stronę
  const K = swiat(m.row(0.6, m.col(0.7, m.leaf('a'), m.leaf('b')), m.col(0.4, m.leaf('c'), m.leaf('d')))), przed = prost(K); for (const id of ['b', 'd', 'c']) uspij(K, id); for (const id of ['d', 'b', 'c']) assert.equal(obudz(K, id), true, id); assert.deepEqual(prost(K), przed);
});

test('przestawił okna, gdy tamto spało: stara droga, obok dawnego sąsiada', () => {
  const L = swiat(m.row(0.5, m.leaf('gra'), m.row(0.5, m.leaf('druga'), m.leaf('suwaki')))); uspij(L, 'suwaki'); L.tree = m.row(0.5, m.leaf('druga'), m.leaf('gra')); const t0 = J(L.tree);
  assert.equal(obudz(L, 'suwaki'), false); assert.deepEqual(J(L.tree), t0, 'niczego nie ruszyła'); assert.equal(m.wrocNaMiejsce(L, m.leaf('x'), null, null, W, H), false); assert.equal(m.wrocNaMiejsce(L, m.leaf('gra'), J(L.tree), ['gra'], W, H), false);
});

test('dla małego miejsca zostaje coś obu stronom', () => {
  const L = swiat(m.row(0.1, m.leaf('gra'), m.row(0.9, m.leaf('druga'), m.leaf('suwaki')))); const byl = prost(L); uspij(L, 'druga'); uspij(L, 'gra'); obudz(L, 'druga'); const r = prost(L); assert.ok(r.suwaki.w >= byl.suwaki.w && r.druga.w >= byl.druga.w, JSON.stringify([byl, r]));
});

test('panel przy oknie znika razem z oknem, a sierota i drugi panel tego samego okna nie wracają z zapisu', () => {
  const L = swiat(m.row(0.5, m.leaf('gra'), m.leaf('druga'))); L.wins.p = { type: 'g-1', st: {} }; L.floats.push({ id: 'p', x: 0.5, y: 0, w: 0.2, h: 1, anchor: null, przy: 'gra', szer: 300 }); L.focus = 'p';
  const kopia = J(L); m.closeWin(L, 'gra'); assert.deepEqual([J(L.floats), 'p' in L.wins, L.focus, J(m.leafIds(L.tree))], [[], false, null, ['druga']]);
  const znane = { gra: 1, 'g-1': 1, wybor: 1 }, Z = J(kopia); Z.wins.q = { type: 'g-1', st: {} }; Z.wins.s = { type: 'g-1', st: {} }; Z.wins.t = { type: 'g-1', st: {} }; Z.floats.push({ id: 'q', x: 0, y: 0, w: 0.2, h: 1, przy: 'gra' }, { id: 's', x: 0, y: 0, w: 0.2, h: 1, przy: 'niema' }, { id: 't', x: 0, y: 0, w: 0.2, h: 1, przy: 'p' });
  assert.equal(m.validLayout(Z, znane), true); assert.deepEqual([J(Z.floats.map((f) => f.id)), J(Object.keys(Z.wins)).sort()], [['p'], ['druga', 'gra', 'p']]);
});
