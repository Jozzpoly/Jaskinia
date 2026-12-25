// Rodzina nadana na Starcie obowiązuje w każdym oknie (twarz/jaskinia/54e-rodziny.js; 25 XII 2026, Opus czatu). Ręka: proby/reka/rodziny-wszedzie.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kod = readFileSync(new URL('../twarz/jaskinia/54e-rodziny.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), J = (x) => JSON.parse(JSON.stringify(x));
function swiat() {
  const repo = (name, family, commits, last_ts) => ({ name, family, commits, last_ts, branches: [1, 2] });
  const REPOS = [repo('JV', 'pojazdy', 10, 100), repo('Dron', 'pojazdy', 5, 300), repo('Anvil', 'narzedzia', 7, 200), repo('Medium', 'inne', 3, 50), repo('Nowy', 'inne', 1, 60)], R = Object.fromEntries(REPOS.map((r) => [r.name, r]));
  const D = { estate: { zrodla: { repo_id: { JV: 'id-jv', Dron: 'id-dron' } } }, families: [{ id: 'pojazdy', name: 'Pojazdy', question: 'q', repos: ['JV', 'Dron'] }, { id: 'narzedzia', name: 'Narzędzia', repos: ['Anvil'] }, { id: 'inne', name: 'Bez rodziny', repos: ['Medium', 'Nowy'] }] }, B = { FAM: {} }, store = { ust: {} }, slad = { zapisy: 0, rysowania: 0 };
  const F = new Function('D', 'R', 'REPOS', 'B', 'store', 'obj', 't', 'ustRazem', 'persist', 'przerysujDane', kod + '\nreturn { rodzNaloz, rodzNoweDane, rodzZeStartu };')(D, R, REPOS, B, store, obj, (s) => s, (x) => x, () => { slad.zapisy++; }, () => { slad.rysowania++; });
  return { REPOS, R, D, B, store, slad, ...F, zycie: () => Object.fromEntries(D.families.map((f) => [f.name, f.repos.slice()])) };
}
const zStartu = (regula) => ({ obraz: () => ({ regula }) });

test('RW1. bez jego wyboru dane zostają co do znaku', () => { const s = swiat(), przed = J(s.D.families); assert.equal(s.rodzNaloz(), false); assert.deepEqual(J(s.D.families).map(({ id, name, repos }) => ({ id, name, repos })), przed.map(({ id, name, repos }) => ({ id, name, repos }))); assert.equal(s.B.FAM.pojazdy, s.D.families[0], 'okna widzą ten sam obiekt'); });

test('RW2. przeniesiony na Starcie jest w nowej rodzinie wszędzie, jego własna rodzina ma jego nazwę, a pusta znika', () => {
  const s = swiat(); s.rodzNaloz(); s.rodzZeStartu(zStartu({ rodziny: { 'id-dron': 'moja:a1', Anvil: 'moja:a1' }, nazwy: { 'moja:a1': 'Latające', pojazdy: 'Auta' } }));
  assert.deepEqual(s.zycie(), { Auta: ['JV'], 'Bez rodziny': ['Medium', 'Nowy'], Latające: ['Dron', 'Anvil'] }); assert.equal(s.R.Dron.family, 'moja:a1'); assert.equal(s.R.Dron.family0, 'pojazdy'); assert.equal(s.B.FAM['moja:a1'].name, 'Latające');
  const f = s.B.FAM['moja:a1']; assert.deepEqual([f.commits, f.last_ts, f.branches], [12, 300, 4], 'sumy idą za projektami'); assert.deepEqual(s.slad, { zapisy: 1, rysowania: 1 });
  s.rodzZeStartu(zStartu({ nazwy: { pojazdy: 'Auta', 'moja:a1': 'Latające' }, rodziny: { Anvil: 'moja:a1', 'id-dron': 'moja:a1' } })); assert.deepEqual(s.slad, { zapisy: 1, rysowania: 1 }, 'to samo powiedziane drugi raz niczego nie rusza');
});

test('RW3. poza rodzinami, powrót do swojej i nowe dane z domu', () => {
  const s = swiat(); s.rodzNaloz(); s.rodzZeStartu(zStartu({ rodziny: { 'id-jv': '' } })); assert.equal(s.R.JV.family, 'inne', 'luzem na Starcie to „Bez rodziny” gdzie indziej');
  s.D.families.splice(0, 9, { id: 'pojazdy', name: 'Pojazdy 2', repos: ['JV', 'Dron'] }, { id: 'inne', name: 'Bez rodziny', repos: ['Medium', 'Nowy', 'Anvil'] }); for (const r of s.REPOS) { delete r.family0; r.family = { JV: 'pojazdy', Dron: 'pojazdy' }[r.name] || 'inne'; } s.rodzNoweDane();
  assert.deepEqual(s.zycie(), { 'Pojazdy 2': ['Dron'], 'Bez rodziny': ['JV', 'Medium', 'Nowy', 'Anvil'] }); s.rodzZeStartu(zStartu({})); assert.deepEqual(s.zycie(), { 'Pojazdy 2': ['JV', 'Dron'], 'Bez rodziny': ['Medium', 'Nowy', 'Anvil'] }); assert.equal(s.R.JV.family, 'pojazdy');
});
