// Sprawdziany świata z kodem projektu na Starcie (kod/1, public/start/swiat.mjs: swiatyKodu i zbudujSwiat; 6 XII 2026).
// Relacja relacja/1 { skad: gość, dokad: projekt, jaka: 'swiat-projektu' } i trzy bezpieczniki rodziny Gemini pod #123:
// zaufana relacja (ten sam obszar co projekt albo położona i ostatnio zmieniona przez właściciela), pierwszeństwo przed
// adresem „zagraj” (który zostaje pod „strona”) i zawsze okno (piaskownicę „kod” daje otworzGre w start.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zbudujSwiat, swiatyKodu, KOD_GOSCIA } from '../public/start/swiat.mjs';

const KOD = 'a'.repeat(64), KOD2 = 'b'.repeat(64), WL = 'jozz', NOWE = 'n'.repeat(26), FAKTY = 'f'.repeat(26);
const id = (z) => z.repeat(26).slice(0, 26);
const projekt = (i, o = {}) => ({ id: id(i), rodzaj: 'projekt/1', obszar: null, cechy: { nazwa: 'P' + i, zagraj: 'https://p' + i + '.invalid/' }, utworzyl: WL, zmienil: WL, ...o });
const gosc = (i, kod = KOD, o = {}) => ({ id: id(i), rodzaj: 'gosc/1', obszar: NOWE, tytul: 'Świat ' + i, cechy: { nazwa: 'Świat ' + i, kod, umowa: 'okno/2' }, utworzyl: 'agent-a', zmienil: 'agent-a', ...o });
const relacja = (i, skad, dokad, o = {}) => ({ id: id(i), rodzaj: 'relacja/1', obszar: null, cechy: { skad, dokad, jaka: 'swiat-projektu' }, utworzyl: WL, zmienil: WL, zmieniono: '2026-12-06T00:00:0' + i, ...o });
const swiat = (rzeczy) => zbudujSwiat(rzeczy, { wlasciciel: WL });
const p = (s, i) => s.projekty.find((x) => x.id === id(i));

test('KS1. relacja w obszarze projektu daje „Zagraj” ze światem z kodem; dawny adres zostaje pod „strona”, zawsze w oknie', () => {
  const s = swiat([projekt('a', { cechy: { nazwa: 'A', zagraj: 'https://a.invalid/', karta: true } }), gosc('g'), relacja('1', id('g'), id('a'))]);
  const a = p(s, 'a');
  assert.equal(a.zagraj, '/gosc/' + KOD);
  assert.equal(a.strona, 'https://a.invalid/');
  assert.equal(a.wKarcie, false, 'świat z kodem nigdy w osobnej karcie');
  assert.equal(a.swiatKodu.gosc.id, id('g'));
  assert.equal(a.swiatKodu.relacja, id('1'));
  assert.ok(KOD_GOSCIA.test(KOD));
});

test('KS2. relacja agenta z obszaru „Nowe” przy projekcie właściciela nie podmienia „Zagraj” (bezpiecznik 1)', () => {
  const s = swiat([projekt('a'), gosc('g'), relacja('1', id('g'), id('a'), { obszar: NOWE, utworzyl: 'agent-a', zmienil: 'agent-a' })]);
  assert.equal(p(s, 'a').zagraj, 'https://pa.invalid/');
  assert.equal(p(s, 'a').swiatKodu, undefined);
  // ta sama relacja przy projekcie agenta w jego obszarze działa: tam rządzi prawo tego obszaru
  const s2 = swiat([projekt('b', { obszar: NOWE, utworzyl: 'agent-a', zmienil: 'agent-a' }), gosc('g'), relacja('1', id('g'), id('b'), { obszar: NOWE, utworzyl: 'agent-a', zmienil: 'agent-a' })]);
  assert.equal(p(s2, 'b').zagraj, '/gosc/' + KOD);
});

test('KS3. relacja z innego obszaru liczy się tylko wtedy, gdy położył ją i ostatnio zmienił właściciel', () => {
  const repo = { id: id('r'), rodzaj: 'repo/1', obszar: FAKTY, cechy: { nazwa: 'R', ladna_nazwa: 'R', strona: 'https://r.invalid/' }, utworzyl: 'obserwator', zmienil: 'obserwator' };
  assert.equal(p(swiat([repo, gosc('g'), relacja('1', id('g'), id('r'))]), 'r').zagraj, '/gosc/' + KOD, 'właściciel wskazał świat repozytorium z Faktów');
  assert.equal(p(swiat([repo, gosc('g'), relacja('1', id('g'), id('r'), { zmienil: 'agent-a' })]), 'r').zagraj, 'https://r.invalid/', 'agent zmienił relację właściciela');
  assert.equal(p(swiat([repo, gosc('g'), relacja('1', id('g'), id('r'), { utworzyl: 'agent-a' })]), 'r').zagraj, 'https://r.invalid/', 'agent ją położył');
  assert.equal(p(zbudujSwiat([repo, gosc('g'), relacja('1', id('g'), id('r'))]), 'r').zagraj, 'https://r.invalid/', 'bez znanego właściciela nie ma drugiej drogi');
});

test('KS4. odłożone, zła cecha kod, inne „jaka”, brakujący gość albo projekt: nic się nie zmienia', () => {
  const przypadki = [
    [projekt('a'), gosc('g'), relacja('1', id('g'), id('a'), { odlozone: true })],
    [projekt('a'), gosc('g', KOD, { odlozone: true }), relacja('1', id('g'), id('a'))],
    [projekt('a'), gosc('g', 'ZLY'), relacja('1', id('g'), id('a'))],
    [projekt('a'), gosc('g', 'A'.repeat(64)), relacja('1', id('g'), id('a'))],
    [projekt('a'), gosc('g'), relacja('1', id('g'), id('a'), { cechy: { skad: id('g'), dokad: id('a'), jaka: 'wersja-czego' } })],
    [projekt('a'), relacja('1', id('g'), id('a'))],
    [projekt('a'), gosc('g'), relacja('1', id('g'), id('x'))],
  ];
  for (const [i, rz] of przypadki.entries()) assert.equal(p(swiat(rz), 'a').zagraj, 'https://pa.invalid/', 'przypadek ' + i);
  assert.deepEqual([...swiatyKodu(null, null, null)], []);
});

test('KS5. kilka zaufanych relacji: wygrywa ostatnio zmieniona; projekt bez adresu dostaje „Zagraj”, a „strona” zostaje pusta', () => {
  const s = swiat([projekt('a', { cechy: { nazwa: 'A' } }), gosc('g'), gosc('h', KOD2), relacja('2', id('h'), id('a')), relacja('1', id('g'), id('a'))]);
  assert.equal(p(s, 'a').zagraj, '/gosc/' + KOD2, 'relacja 2 jest nowsza');
  assert.equal(p(s, 'a').strona, null);
});
