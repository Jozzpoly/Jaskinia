// Część układu okien (jedno okno albo kilka) idzie spać jako jedno i wraca w tym samym kształcie, obok tych samych
// sąsiadów, z tym samym udziałem (twarz/jaskinia/10-model.js). Jozz, 15 XII 21:10: „nadal nie mogę przesunąć okna
// całkowicie aż zniknie”. Opus czatu, 15 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const kod = readFileSync(new URL('../twarz/jaskinia/10-model.js', import.meta.url), 'utf8');
const M = vm.createContext({ clamp: (v, a, b) => Math.max(a, Math.min(b, v)), R: {} });
vm.runInContext(kod + '\n;globalThis.__m = { leaf, row, col, leafIds, layoutRects, nodeOf, anchorOf, anchorOfPart, anchorFor, withAsleep, prunePart, putPartBack, dockBack, without, wrap, wrapWhere, splitAt };', M);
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
