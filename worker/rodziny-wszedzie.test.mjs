// Rodzina nadana na Starcie obowiązuje w każdym oknie (twarz/jaskinia/54e-rodziny.js; 25 XII 2026, Opus czatu). Ręka: proby/reka/rodziny-wszedzie.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kod = readFileSync(new URL('../twarz/jaskinia/54e-rodziny.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), J = (x) => JSON.parse(JSON.stringify(x));
const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), wytnij = (p, od, doo) => { const x = T(p), i = x.indexOf(od), j = x.indexOf(doo, i + 1); assert.ok(i >= 0 && j > i, p + ': ' + od); return x.slice(i, j); };
const USTAWIENIA = wytnij('15-store.js', 'const UST_ILE', 'function repair(') + wytnij('46b-ustawienia.js', 'const ustJ =', ', ustGrupa') + ';' + wytnij('46b-ustawienia.js', 'function ustWpisz(', '/* what stands here'); // prawdziwe wpisywanie ustawień, bez kopii w przeglądarce
const MAPA = wytnij('54f-mapa-pod-reka.js', 'const MAPA = ', 'const mapaOkna');
function swiat() {
  const repo = (name, family, commits, last_ts) => ({ name, family, commits, last_ts, branches: [1, 2] });
  const REPOS = [repo('JV', 'pojazdy', 10, 100), repo('Dron', 'pojazdy', 5, 300), repo('Anvil', 'narzedzia', 7, 200), repo('Medium', 'inne', 3, 50), repo('Nowy', 'inne', 1, 60)], R = Object.fromEntries(REPOS.map((r) => [r.name, r]));
  const D = { estate: { zrodla: { repo_id: { JV: 'id-jv', Dron: 'id-dron' } } }, families: [{ id: 'pojazdy', name: 'Pojazdy', question: 'q', repos: ['JV', 'Dron'] }, { id: 'narzedzia', name: 'Narzędzia', repos: ['Anvil'] }, { id: 'inne', name: 'Bez rodziny', repos: ['Medium', 'Nowy'] }] }, B = { FAM: {}, HOOK: {}, bezRodziny: (f) => !!f && f.name === 'Bez rodziny' }, store = { ust: {} }, slad = { zapisy: 0, rysowania: 0 };
  const F = new Function('D', 'R', 'REPOS', 'B', 'store', 'obj', 't', 'ustObca', 'ustKopia', 'persist', 'przerysujDane', USTAWIENIA + kod + MAPA + '\nreturn { MAPA, rodzNaloz, rodzNoweDane, rodzZeStartu, ustRazem };')(D, R, REPOS, B, store, obj, (s) => s, () => false, () => {}, () => { slad.zapisy++; }, () => { slad.rysowania++; });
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

test('RW4. Start otwarty od wczoraj na drugim komputerze pokazuje dawne rodziny: ruszony na nim kafel niczego nie zmienia, a jego decyzja tam zmienia tylko tę jedną rzecz', () => {
  const a = swiat(), b = swiat(), wczoraj = { rodziny: { Anvil: 'pojazdy' } }; a.rodzNaloz(); b.rodzNaloz(); a.rodzZeStartu(zStartu(wczoraj)); b.rodzZeStartu(zStartu(wczoraj)); assert.equal(a.store.ust['rodzina.Anvil'].t, 1, 'to, co zastał, nie ma chwili wyboru');
  a.rodzZeStartu(zStartu({ rodziny: { Anvil: 'pojazdy', 'id-dron': 'moja:a1' }, nazwy: { 'moja:a1': 'Latające' } })); b.store.ust = b.ustRazem(b.store.ust, a.store.ust); b.rodzNaloz(); const zap = b.slad.zapisy;
  b.rodzZeStartu(zStartu({ ...wczoraj, ruszone: { x: 1 } })); assert.equal(b.slad.zapisy, zap); assert.equal(b.R.Dron.family, 'moja:a1', 'Start tego komputera jeszcze tego nie wie, a reszta twarzy tak');
  b.rodzZeStartu(zStartu({ rodziny: { Anvil: 'pojazdy', Medium: 'pojazdy' } })); a.store.ust = a.ustRazem(a.store.ust, b.store.ust); a.rodzNaloz(); for (const s of [a, b]) assert.deepEqual(s.zycie(), { Pojazdy: ['JV', 'Anvil', 'Medium'], 'Bez rodziny': ['Nowy'], Latające: ['Dron'] });
});
test('RW5. dzień planu mapy z ustawień: dobry obowiązuje i jest zmianą, śmieci nie', () => { const s = swiat(); s.rodzNaloz(); s.store.ust.mapaDzien = { w: '2026-12-20', t: 5 }; assert.equal(s.rodzNaloz(), true); assert.equal(s.B.HOOK.dzienMapy(), '2026-12-20'); assert.equal(s.rodzNaloz(), false); for (const w of ['wczoraj', 20261220, null, { a: 1 }, '2026-12-20T10:00']) { s.store.ust.mapaDzien = { w, t: 6 }; s.rodzNaloz(); assert.equal(s.B.HOOK.dzienMapy(), null, String(w)); } });
