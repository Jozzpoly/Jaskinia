// Commity liczone przez dom (8 XII 2026, Opus Code). Identyfikatory w próbkach to prawdziwe skróty SHA-1 (inne GitHub odrzuca
// i tak samo robi kod). Podstawiony GraphQL z małym grafem commitów: gałęzie, scalenie, tag
// na commicie spoza gałęzi. Sprawdzian zgodności z prawdziwym plikiem starej leży osobno (commity-porownaj.mjs w schowku sesji,
// powtarzalny poleceniem z GH_TOKEN_LOKALNY): 8 XII 28 z 29 repozytoriów bez różnic, 29. puste.
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { ADRES_GRAFU } from './graf.mjs';
import { kolo, koloWDomu, agreguj, liczbyZDomu, wspolautorzyZTresci, kluczStanu, czytajStan, KLUCZ_ZNAKU } from './commity.mjs';
import { zlozWidok } from './jaskinia-dane.mjs';

const TOKEN = 'ghp_sprawdzian_commitow_123456';
// identyfikator jak prawdziwy: 40 znaków szesnastkowych bez wspólnych początków (dopełnienie zerami sklejało d1, d10 i d100)
const oid = (s) => createHash('sha1').update(String(s)).digest('hex');
const iso = (s, strefa = '+00:00') => {
  const d = new Date(s * 1000 + (strefa === '+00:00' ? 0 : (strefa.startsWith('-') ? -1 : 1) * (Number(strefa.slice(1, 3)) * 60 + Number(strefa.slice(4, 6))) * 60000));
  return d.toISOString().replace('.000Z', '') + strefa;
};
const C = (id, t, rodzice, extra = {}) => ({ oid: oid(id), t, rodzice: rodzice.map(oid), autor: 'Jozzpoly', strefa: '+00:00', wiadomosc: 'temat ' + id, ...extra });

// Podstawiony GitHub GraphQL: głowy gałęzi i tagów (aliasy r0…), historia od commita (aliasy s0…), strony po 100.
function swiatGrafu(repo) {
  const g = { zapytania: [], repo };
  const przodkowie = (start) => {
    const widziane = new Set(), kolejka = [start], lista = [];
    while (kolejka.length) {
      const o = kolejka.pop();
      if (widziane.has(o) || !repo.commity[o]) continue;
      widziane.add(o);
      lista.push(repo.commity[o]);
      kolejka.push(...repo.commity[o].rodzice);
    }
    return lista.sort((a, b) => b.t - a.t);
  };
  const wezel = (c) => ({ oid: c.oid, committedDate: iso(c.t), message: c.wiadomosc, author: { date: iso(c.t, c.strefa), name: c.autor }, parents: { totalCount: c.rodzice.length } });
  g.fetchFn = async (url, opcje = {}) => {
    if (String(url) !== ADRES_GRAFU) throw new Error('sprawdzian: nieznany adres ' + url);
    const { query, variables: v } = JSON.parse(opcje.body);
    g.zapytania.push(query.includes('history(') ? 'historia' : query.includes('refs/tags/') ? 'tagi' : 'galezie');
    if (opcje.headers.authorization !== 'Bearer ' + TOKEN) return new Response('{"message":"Bad credentials"}', { status: 401 });
    const data = {};
    if (query.includes('history(')) {
      for (const k of Object.keys(v).filter((x) => /^n\d+$/.test(x))) {
        const j = k.slice(1);
        const lista = przodkowie(v['h' + j]);
        if (!repo.commity[v['h' + j]]) { data['s' + j] = { object: null }; continue; }
        const od = v['p' + j] ? Number(v['p' + j]) : 0;
        data['s' + j] = { object: { history: { pageInfo: { hasNextPage: od + 100 < lista.length, endCursor: String(od + 100) }, nodes: lista.slice(od, od + 100).map(wezel) } } };
      }
    } else {
      const tagi = query.includes('refs/tags/');
      for (const k of Object.keys(v).filter((x) => /^n\d+$/.test(x))) {
        const j = k.slice(1);
        const nodes = tagi
          ? Object.entries(repo.tagi || {}).map(([name, o]) => ({ name, target: { __typename: 'Tag', oid: oid('tag' + name), target: { __typename: 'Commit', oid: o } } }))
          : Object.entries(repo.galezie).map(([name, o]) => ({ name, target: { __typename: 'Commit', oid: o } }));
        data['r' + k.slice(1)] = { defaultBranchRef: { name: repo.domyslna }, refs: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } };
      }
    }
    return new Response(JSON.stringify({ data }), { headers: { 'content-type': 'application/json' } });
  };
  return g;
}

function maly() {
  const lista = [
    C('c1', 1000, []), C('c2', 2000, ['c1']),
    C('f1', 2500, ['c2'], { autor: 'Fable', wiadomosc: 'f1\n\nAgent: Fable\nCo-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>' }),
    C('c3', 3000, ['c2'], { autor: 'Opus Code', strefa: '+01:00', wiadomosc: 'c3\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n\n# Conflicts:\n#\tplik' }),
    C('f2', 3500, ['f1'], { autor: 'Fable' }),
    C('c4', 4000, ['c3']),
    C('c5', 5000, ['c4', 'f2']),
    C('e1', 1500, ['c1'], { autor: 'Codex' }),
  ];
  return { domyslna: 'main', commity: Object.fromEntries(lista.map((c) => [c.oid, c])), galezie: { main: oid('c5'), f: oid('f2') }, tagi: { v0: oid('e1') } };
}

test('CM1. gałęzie i tagi, każdy commit raz; scalenie, współautorzy z treści, strefa autora; potem tylko głowy, a nowy commit to jedna strona', async () => {
  const g = swiatGrafu(maly());
  const stany = new Map();
  const w = await kolo({ fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['R'], stany, zapytan: 20 });
  const s = stany.get('R');
  assert.equal(s.gotowe, true);
  assert.equal(s.c.length, 8, 'c1–c5, f1–f2 i e1 (tylko z taga)');
  const a = agreguj(s);
  assert.equal(a.commits, 8);
  assert.equal(a.merges, 1);
  assert.deepEqual(a.authors, [['Jozzpoly', 4], ['Fable', 2], ['Opus Code', 1], ['Codex', 1]]);
  assert.deepEqual(a.coauthors, [['Claude Opus 5.5', 1], ['Claude Fable 5.2', 1]], 'linie # pomija, Co-Authored-By bez względu na wielkość liter');
  assert.deepEqual([a.hours[0], a.hours[1]], [5, 3], 'c3 o 00:50 UTC liczy się w godzinie 1 strefy +01:00 (bez strefy byłoby 6 i 2)');
  assert.equal(a.first_ts, 1000);
  assert.equal(a.last_ts, 5000);
  assert.equal(w.nowe, 8);
  // drugie koło bez zmian: tylko głowy gałęzi i tagów
  g.zapytania.length = 0;
  const w2 = await kolo({ fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['R'], stany, zapytan: 20 });
  assert.deepEqual(g.zapytania, ['galezie', 'tagi']);
  assert.equal(w2.nowe, 0);
  assert.equal(w2.zmienione.size, 0, 'nic się nie zmieniło, nic do zapisu');
  // nowy commit na main: jedna strona historii, +1
  g.repo.commity[oid('c6')] = C('c6', 6000, ['c5']);
  g.repo.galezie.main = oid('c6');
  g.zapytania.length = 0;
  const w3 = await kolo({ fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['R'], stany, zapytan: 20 });
  assert.equal(w3.nowe, 1);
  assert.deepEqual(g.zapytania, ['galezie', 'tagi', 'historia']);
  assert.equal(agreguj(stany.get('R')).commits, 9);
});

test('CM2. długa historia przy małym limicie zapytań: spacer czeka w stanie domu na następne koło; zanim skończy, twarz bierze plik', async () => {
  const lista = Array.from({ length: 250 }, (_, i) => C('d' + i, 1000 + i, i ? ['d' + (i - 1)] : []));
  const repo = { domyslna: 'main', commity: Object.fromEntries(lista.map((c) => [c.oid, c])), galezie: { main: oid('d249') } };
  const g = swiatGrafu(repo);
  const meta = new Map();
  const dom = { czytaj: (k) => meta.get(k) ?? null, zapisz: (k, v) => meta.set(k, v) };
  const k1 = await koloWDomu({ ...dom, fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['L'], zapytan: 3, teraz: 1 });
  assert.equal(k1.gotowe, 0);
  assert.equal(czytajStan(meta.get(kluczStanu('L'))).c.length, 100);
  assert.equal(liczbyZDomu(dom.czytaj, ['L']).size, 0, 'niegotowe repozytorium nie zastępuje pliku');
  assert.equal(meta.get(KLUCZ_ZNAKU), '1', 'znak zmiany dla dokumentu twarzy');
  await koloWDomu({ ...dom, fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['L'], zapytan: 3, teraz: 2 });
  const k3 = await koloWDomu({ ...dom, fetchFn: g.fetchFn, token: TOKEN, owner: 'Jozzpoly', nazwy: ['L'], zapytan: 3, teraz: 3 });
  assert.equal(k3.gotowe, 1);
  const l = liczbyZDomu(dom.czytaj, ['L']).get('L');
  assert.equal(l.commits, 250);
  assert.equal(l.stan_na, new Date(3).toISOString());
});

test('CM3. agreguj liczy jak collect_git.py: dzień i dzień tygodnia z czasu autora w UTC, remisy na korzyść nowszego', () => {
  const stan = { w: 1, a: ['A', 'B'], g: {}, k: [], gotowe: true, t: 0, c: [
    // [oid, czas autora, czas commita, strefa (min), autor, rodzice, współautorzy]
    ['a1', Date.UTC(2026, 11, 7, 23, 30) / 1000, Date.UTC(2026, 11, 7, 23, 30) / 1000, 60, 0, 1, []],
    ['a2', Date.UTC(2026, 11, 8, 10, 0) / 1000, Date.UTC(2026, 11, 8, 10, 0) / 1000, -300, 1, 2, [0]],
  ] };
  const a = agreguj(stan);
  assert.deepEqual(a.days, { '2026-12-07': 1, '2026-12-08': 1 });
  assert.equal(a.hours[0], 1, '23:30 UTC w strefie +01:00 to 00:xx');
  assert.equal(a.hours[5], 1, '10:00 UTC w strefie -05:00 to 05:xx');
  assert.equal(a.weekdays[0], 1, '7 XII 2026 to poniedziałek (0)');
  assert.equal(a.weekdays[1], 1);
  assert.deepEqual(a.max_day, ['2026-12-08', 1], 'remis: pierwszy widziany od najnowszego');
  assert.deepEqual(a.authors, [['B', 1], ['A', 1]]);
  assert.equal(a.merges, 1);
});

test('CM4. współautorzy jak git: ostatni akapit z samych przypisów, # pomijane, dopisek cherry-pick', () => {
  assert.deepEqual(wspolautorzyZTresci('T\n\nAgent: X\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n'), ['Claude Opus 5.5']);
  assert.deepEqual(wspolautorzyZTresci('T\nCo-authored-by: X'), [], 'pierwszy akapit to nie przypisy');
  assert.deepEqual(wspolautorzyZTresci('T\n\nzwykłe zdanie\nCo-authored-by: X'), []);
  assert.deepEqual(wspolautorzyZTresci('T\n\nCo-Authored-By: A <a@b>\n\n# Conflicts:\n#\tplik'), ['A']);
  assert.deepEqual(wspolautorzyZTresci('T\n\nCo-Authored-By: A <a@b>\nClaude-Session: https://x\n(cherry picked from commit abc)'), ['A']);
});

test('CM5. bez tokenu nic nie pyta; odmowa GraphQL zostawia stan i daje lukę bez tokenu w treści', async () => {
  const g = swiatGrafu(maly());
  const stany = new Map();
  assert.equal((await kolo({ fetchFn: g.fetchFn, token: null, owner: 'Jozzpoly', nazwy: ['R'], stany })).zapytan, 0);
  const zly = await kolo({ fetchFn: g.fetchFn, token: 'ghp_zly_token_0000000', owner: 'Jozzpoly', nazwy: ['R'], stany });
  assert.ok(zly.luki.length);
  assert.ok(!JSON.stringify(zly.luki).includes('ghp_zly_token'));
  assert.equal(stany.get('R'), undefined, 'bez odpowiedzi nie powstaje pusty stan udający zero');
});

test('CM6. dokument twarzy: liczby domu zastępują plik, sumy całości liczą się od nowa, chwila danych to czas liczenia domu', () => {
  const plik = { estate: { generated: '2026-12-08T04:30+00:00', totals: {} }, families: [{ id: 'f', name: 'F', repos: ['R'] }],
    repos: [{ name: 'R', private: false, commits: 5, days: { '2026-12-07': 5 }, last_ts: 100, merges: 0 }] };
  const wlasne = new Map([['R', { commits: 9, merges: 1, first_ts: 1, last_ts: Date.UTC(2026, 11, 8, 18) / 1000, active_days: 2, days: { '2026-12-07': 5, '2026-12-08': 4 }, hours: new Array(24).fill(0), weekdays: new Array(7).fill(0), authors: [['A', 9]], coauthors: [], max_day: ['2026-12-07', 5], stan_na: '2026-12-08T18:30:00.000Z' }]]);
  const d = zlozWidok(plik, [], { wlasne });
  const r = d.repos[0];
  assert.equal(r.commits, 9);
  assert.equal(r.last_ts, Date.UTC(2026, 11, 8, 18) / 1000, '„X temu” na karcie żyje');
  assert.equal(d.estate.totals.commits, 9);
  assert.deepEqual(d.estate.estate_days, { '2026-12-07': 5, '2026-12-08': 4 });
  assert.equal(d.families[0].commits, 9);
  assert.equal(d.estate.generated_ts, Date.parse('2026-12-08T18:30:00Z') / 1000, 'pasek mówi o czasie liczenia domu');
  assert.equal(d.estate.zrodla.wlasne.repo, 1);
});
