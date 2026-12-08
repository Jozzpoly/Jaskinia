// Sprawdzian danych twarzy starej na fundamencie nowej (twarz/dane-starej.mjs). Opus czatu, 8 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { polaczDni, zlozDane, idyRepo } from '../twarz/dane-starej.mjs';

const plik = () => ({
  estate: { generated: '2026-12-08T04:30+00:00', totals: { repos: 2, commits: 15, branches: 7, ci_runs: 40 }, estate_days: { '2026-12-01': 15 } },
  families: [{ id: 'zywe', name: 'Żywe istoty', question: '?', repos: ['A', 'B'], commits: 15, last_ts: 100 }],
  repos: [
    { name: 'A', commits: 10, days: { '2026-12-01': 10 }, active_days: 1, last_ts: 100, pushed: '2026-12-01T10:00:00Z', hours: [1, 2], state: { title: 'stan A' },
      prs: { total: 3, open: 1, draft: 0, merged: 1, closed: 1, first: '2026-08-01', open_list: [] } },
    { name: 'B', commits: 5, days: { '2026-12-01': 5 }, active_days: 1, last_ts: 90, pushed: '2026-12-01T09:00:00Z', readme: { lead: 'B' } },
  ],
  prolog: [{ when: '1', what: 'x' }], laws: [{ id: 'l' }], dna: [], lessons: [], methods: [], cases: [], ledger: [], open: [],
});

test('dni z dwóch źródeł: dla każdego dnia większa liczba, nic nie maleje', () => {
  assert.deepEqual(polaczDni({ a: 3, b: 5 }, { b: 4, c: 2 }), { a: 3, b: 5, c: 2 });
  assert.deepEqual(polaczDni(null, { x: 1 }), { x: 1 });
});

test('kształt starej zostaje cały, a pola, których Miejsce nie ma, idą z pliku', () => {
  const d = zlozDane(plik(), [{ nazwa: 'A', commity: 12, aktywnosc: { dni: { '2026-12-02': 2 } } }]);
  for (const k of ['estate', 'families', 'repos', 'prolog', 'laws', 'dna', 'lessons', 'methods', 'cases', 'ledger', 'open']) assert.ok(k in d, k);
  const a = d.repos.find((r) => r.name === 'A');
  assert.deepEqual(a.hours, [1, 2]);
  assert.equal(a.state.title, 'stan A');
  assert.equal(d.repos.find((r) => r.name === 'B').readme.lead, 'B');
});

test('commity i dni z Miejsca, gdy są świeższe; sumy całości liczone na nowo', () => {
  const d = zlozDane(plik(), [{ nazwa: 'A', commity: 12, aktywnosc: { dni: { '2026-12-01': 10, '2026-12-02': 2 }, aktywne_dni: 2 } }]);
  const a = d.repos.find((r) => r.name === 'A');
  assert.equal(a.commits, 12);
  assert.deepEqual(a.days, { '2026-12-01': 10, '2026-12-02': 2 });
  assert.equal(a.active_days, 2);
  assert.deepEqual(d.estate.estate_days, { '2026-12-01': 15, '2026-12-02': 2 });
  assert.equal(d.estate.totals.commits, 17);
  assert.equal(d.estate.totals.active_days, 2);
  assert.deepEqual(d.estate.totals.busiest_day, ['2026-12-01', 15]);
  assert.equal(d.estate.totals.ci_runs, 40, 'sumy, których nie liczymy na nowo, zostają z pliku');
  assert.equal(d.families[0].commits, 17);
});

test('starsze Miejsce niczego nie cofa', () => {
  const d = zlozDane(plik(), [{ nazwa: 'A', commity: 8, aktywnosc: { dni: { '2026-12-01': 7 } } }]);
  const a = d.repos.find((r) => r.name === 'A');
  assert.equal(a.commits, 10);
  assert.equal(a.days['2026-12-01'], 10);
});

test('czas ostatniego commita i pushu zostaje z pliku (push na dowolną gałąź to nie commit)', () => {
  const d = zlozDane(plik(), [{ nazwa: 'A', ostatni_push: '2026-12-08T05:00:00Z' }]);
  const a = d.repos.find((r) => r.name === 'A');
  assert.equal(a.last_ts, 100);
  assert.equal(a.pushed, '2026-12-01T10:00:00Z');
});

test('liczby PR z Miejsca tylko wtedy, gdy Miejsce jest świeższe niż plik', () => {
  const pr = { razem: 4, otwarte: 0, szkice: 0, scalone: 3, zamkniete: 1 };
  const nowsze = zlozDane(plik(), [{ nazwa: 'A', stan_na: '2026-12-08T05:00:00Z', pr_liczby: pr }]).repos.find((r) => r.name === 'A');
  assert.equal(nowsze.prs.total, 4);
  assert.equal(nowsze.prs.first, '2026-08-01', 'pola, których Miejsce nie ma, zostają');
  const starsze = zlozDane(plik(), [{ nazwa: 'A', stan_na: '2026-12-08T03:00:00Z', pr_liczby: pr }]).repos.find((r) => r.name === 'A');
  assert.equal(starsze.prs.total, 3);
});

test('wiadomo, skąd są dane', () => {
  const d = zlozDane(plik(), [{ nazwa: 'A', stan_na: '2026-12-08T05:00:00Z' }]);
  assert.equal(d.estate.zrodla.plik, '2026-12-08T04:30+00:00');
  assert.equal(d.estate.zrodla.miejsce, '2026-12-08T05:00:00.000Z');
  assert.equal(d.estate.zrodla.repo_z_miejsca, 1);
});

test('chwila danych: czas pliku, chyba że Miejsce dało świeższe commity (od niej liczą się „x temu” i koniec wykresów)', () => {
  const t = (iso) => Date.parse(iso) / 1000;
  // Miejsce obeszło później, ale commity ma te same co plik: dane są tak stare jak plik
  const sameCzasy = zlozDane(plik(), [{ nazwa: 'A', commity: 10, stan_na: '2026-12-08T05:00:00Z' }]);
  assert.equal(sameCzasy.estate.generated_ts, t('2026-12-08T04:30:00Z'));
  assert.equal(sameCzasy.estate.zrodla.repo_z_nowszymi_commitami, 0);
  // Miejsce ma więcej commitów: dane są tak świeże jak Miejsce
  const nowsze = zlozDane(plik(), [{ nazwa: 'A', commity: 12, aktywnosc: { dni: { '2026-12-08': 2 } }, stan_na: '2026-12-08T05:00:00Z' }]);
  assert.equal(nowsze.estate.generated_ts, t('2026-12-08T05:00:00Z'));
  assert.equal(nowsze.estate.zrodla.repo_z_nowszymi_commitami, 1);
  assert.equal(zlozDane(plik(), []).estate.generated_ts, t('2026-12-08T04:30:00Z'));
});

test('plik nie jest zmieniany w miejscu', () => {
  const p = plik();
  zlozDane(p, [{ nazwa: 'A', commity: 99 }]);
  assert.equal(p.repos[0].commits, 10);
});

test('idyRepo: identyfikatory rzeczy repo/1 po nazwie, do przypinania słów właściciela', () => {
  const rzeczy = [
    { id: 'a'.repeat(26), rodzaj: 'repo/1', cechy: { nazwa: 'JV-Box3D-Web-experiment' } },
    { id: 'b'.repeat(26), rodzaj: 'galaz/1', cechy: { nazwa: 'main' } },
    { id: 'c'.repeat(26), rodzaj: 'repo/1', cechy: {} },
    null,
  ];
  assert.deepEqual(idyRepo(rzeczy), { 'JV-Box3D-Web-experiment': 'a'.repeat(26) });
  assert.deepEqual(idyRepo(undefined), {});
});

