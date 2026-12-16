// Sprawdziany trzeciego źródła obserwatora: GraphQL GitHuba (7 XII 2026, Opus Code). Kształty odpowiedzi wzięte z prawdziwych
// zapytań do GitHuba z 7 XII (repozytorium Jaskinia), skrócone do tego, czego używamy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obejdz, zBiblioteki } from './obserwator.mjs';
import { faktyRepo, stanPr, podsumowanie, szczegolyGalezi, ADRES_GRAFU } from './graf.mjs';
import { KLUCZ_PR, listyDlaTwarzy } from './pr-lista.mjs';

const WLAS = 'Jozzpoly';
const TOKEN = 'token-sprawdzianu-grafu-0001';
const T0 = Date.UTC(2026, 11, 7, 21, 0, 0);
const odp = (cialo, status = 200) => new Response(JSON.stringify(cialo), { status, headers: { 'content-type': 'application/json' } });

// Repozytorium Jaskinia z prawdziwej odpowiedzi z 7 XII (skrócone): aplikacja bez przepływu (Workers Builds) ma zestaw bez
// workflowRun i nie jest CI; zestaw w kolejce jest starszy niż ukończony.
const JASKINIA = {
  nameWithOwner: 'Jozzpoly/Jaskinia',
  defaultBranchRef: { name: 'main', target: { oid: '12bacd937a40cbcb72cb4b8f18f1a676e06fa6bc', history: { nodes: [
    { oid: '12bacd937a40cbcb72cb4b8f18f1a676e06fa6bc', checkSuites: { nodes: [
      { conclusion: 'SUCCESS', status: 'COMPLETED', updatedAt: '2026-12-07T18:34:31Z', workflowRun: null },
      { conclusion: null, status: 'QUEUED', updatedAt: '2026-12-07T18:32:41Z', workflowRun: null },
      { conclusion: 'SUCCESS', status: 'COMPLETED', updatedAt: '2026-12-07T18:33:31Z', workflowRun: { workflow: { name: 'ci' } } },
    ] } },
    { oid: '7d97700aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', checkSuites: { nodes: [{ conclusion: 'FAILURE', status: 'COMPLETED', updatedAt: '2026-12-07T01:41:40Z', workflowRun: { workflow: { name: 'ci' } } }] } },
  ] } } },
  otwarte: { totalCount: 12, nodes: [...Array(11).fill({ isDraft: false }), { isDraft: true }] },
  scalone: { totalCount: 116 }, zamkniete: { totalCount: 13 },
  languages: { totalSize: 5164360, edges: [
    { size: 2676654, node: { name: 'HTML' } }, { size: 2394763, node: { name: 'JavaScript' } },
    { size: 83842, node: { name: 'CSS' } }, { size: 8902, node: { name: 'Python' } },
  ] },
};

test('G1. fakty repozytorium z prawdziwego kształtu odpowiedzi: głowa, PR-y, CI przepływu (nie aplikacji), języki', () => {
  const f = faktyRepo(JASKINIA);
  assert.equal(f.head_sha, '12bacd9');
  assert.equal(f.domyslna_nazwa, 'main');
  assert.deepEqual(f.pr_liczby, { razem: 141, otwarte: 12, szkice: 1, scalone: 116, zamkniete: 13 });
  assert.deepEqual(f.ci, { stan: 'success', dzien: '2026-12-07T18:33:31Z', galaz: 'main', commit: '12bacd9', przeplyw: 'ci' });
  assert.deepEqual(f.jezyki, [['HTML', 0.52], ['JavaScript', 0.46], ['CSS', 0.02], ['Python', 0]]);
  // puste repozytorium w pełnej odpowiedzi: brak głowy, CI i języków to wiedza (null), a nie zera
  const puste = faktyRepo({ defaultBranchRef: null, otwarte: { totalCount: 0, nodes: [] }, scalone: { totalCount: 0 }, zamkniete: { totalCount: 0 }, languages: { totalSize: 0, edges: [] } });
  assert.equal(puste.head_sha, null);
  assert.equal(puste.ci, null);
  assert.equal(puste.jezyki, null);
  // ta sama odpowiedź jako częściowa (z błędami): brak to niewiedza, pól nie ma wcale
  const czesc = faktyRepo({ defaultBranchRef: null, otwarte: { totalCount: 0, nodes: [] }, scalone: null, zamkniete: { totalCount: 0 }, languages: null }, { pewne: false });
  assert.deepEqual(Object.keys(czesc), []);
  // ostatnie commity bez przepływu Actions w pełnej odpowiedzi: CI nie ma (aplikacja bez przepływu się nie liczy)
  const bezCi = faktyRepo({ defaultBranchRef: { name: 'main', target: { oid: 'b'.repeat(40), history: { nodes: [{ oid: 'b'.repeat(40), checkSuites: { nodes: [{ conclusion: 'SUCCESS', status: 'COMPLETED', updatedAt: '2026-12-07T18:34:31Z', workflowRun: null }] } }] } } } });
  assert.equal(bezCi.ci, null);
  // głowa bez przebiegu, poprzedni commit z przebiegiem: CI z tamtego commita, podpisane jego numerem (jak w starej)
  const wczesniej = faktyRepo({ defaultBranchRef: { name: 'main', target: { oid: 'd'.repeat(40), history: { nodes: [
    { oid: 'd'.repeat(40), checkSuites: { nodes: [] } },
    { oid: 'e'.repeat(40), checkSuites: { nodes: [{ conclusion: 'FAILURE', status: 'COMPLETED', updatedAt: '2026-12-07T13:40:00Z', workflowRun: { workflow: { name: 'ci' } } }] } },
  ] } } } });
  assert.deepEqual(wczesniej.ci, { stan: 'failure', dzien: '2026-12-07T13:40:00Z', galaz: 'main', commit: 'eeeeeee', przeplyw: 'ci' });
  // G1 Fable: najgorszy z najnowszych przebiegów każdego przepływu, a nie najnowszy w ogóle
  const commitZ = (zestawy) => faktyRepo({ defaultBranchRef: { name: 'main', target: { oid: 'f'.repeat(40), history: { nodes: [{ oid: 'f'.repeat(40), checkSuites: { nodes: zestawy } }] } } } }).ci;
  const zs = (przeplyw, conclusion, updatedAt, status = 'COMPLETED') => ({ conclusion, status, updatedAt, workflowRun: { workflow: { name: przeplyw } } });
  assert.equal(commitZ([zs('ci', 'FAILURE', '2026-12-06T20:54:16Z'), zs('dom pod adresem', 'SUCCESS', '2026-12-07T00:22:32Z'), zs('dom pod adresem', 'SUCCESS', '2026-12-07T04:59:10Z')]).stan, 'failure', 'zaplanowany przebieg innego przepływu nie przykrywa czerwonego ci');
  assert.equal(commitZ([zs('ci', 'FAILURE', '2026-12-06T20:54:16Z'), zs('dom pod adresem', 'SKIPPED', '2026-12-07T00:22:32Z')]).przeplyw, 'ci', 'pominięty nie przykrywa niepowodzenia');
  assert.equal(commitZ([zs('ci', 'FAILURE', '2026-12-06T20:54:16Z'), zs('ci', 'SUCCESS', '2026-12-06T21:10:00Z')]).stan, 'success', 'ponowienie tego samego przepływu na zielono daje zielone');
  assert.equal(commitZ([zs('ci', null, '2026-12-07T00:00:00Z', 'IN_PROGRESS'), zs('dom', 'SUCCESS', '2026-12-07T00:01:00Z')]).stan, 'in_progress');
  assert.equal(commitZ([zs('ci', 'SKIPPED', '2026-12-07T00:00:00Z')]).stan, 'skipped', 'sam pominięty, gdy nic innego nie ma');
  assert.equal(wczesniej.head_sha, 'ddddddd');
  assert.deepEqual(puste.pr_liczby, { razem: 0, otwarte: 0, szkice: 0, scalone: 0, zamkniete: 0 });
  // przepływ w toku: stan to status, nie wynik
  const wToku = faktyRepo({ defaultBranchRef: { name: 'main', target: { oid: 'a'.repeat(40), history: { nodes: [{ oid: 'a'.repeat(40), checkSuites: { nodes: [{ conclusion: null, status: 'IN_PROGRESS', updatedAt: '2026-12-07T19:00:00Z', workflowRun: { workflow: { name: 'ci' } } }] } }] } } } });
  assert.equal(wToku.ci.stan, 'in_progress');
});

test('G2. stan PR-a tymi słowami, których używa plik starej', () => {
  assert.equal(stanPr('OPEN', false), 'otwarty');
  assert.equal(stanPr('OPEN', true), 'szkic');
  assert.equal(stanPr('MERGED', false), 'scalony');
  assert.equal(stanPr('CLOSED', false), 'zamknięty');
  assert.equal(stanPr('INNY', false), null);
});

function grafGitHub({ repos = {}, galezie = {}, awaria = null } = {}) {
  const g = { zapytania: [] };
  g.fetchFn = async (url, opcje = {}) => {
    if (String(url) !== ADRES_GRAFU) throw new Error('sprawdzian: nieznany adres ' + url);
    const cialo = JSON.parse(opcje.body);
    g.zapytania.push({ cialo, auth: opcje.headers.authorization });
    if (awaria === 'siec') throw new Error('gniazdo zerwane');
    if (typeof awaria === 'number') return odp({ message: 'odmowa' }, awaria);
    if (awaria === 'limit') return odp({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] });
    const v = cialo.variables;
    if (/refs\(refPrefix/.test(cialo.query)) {
      const wszystkie = galezie[v.n] || [];
      const od = v.po ? Number(v.po) : 0;
      const strona = wszystkie.slice(od, od + 100);
      return odp({ data: { repository: { refs: { pageInfo: { hasNextPage: od + 100 < wszystkie.length, endCursor: String(od + 100) }, nodes: strona } } } });
    }
    // opisy PR (pr-lista.mjs): aliasy b<j> z pullRequest(number: $p<j>)
    if (/pullRequest\(number/.test(cialo.query)) {
      const dane = {};
      for (const [k, nazwa] of Object.entries(v)) if (/^n\d+$/.test(k)) dane['b' + k.slice(1)] = { pullRequest: { number: v['p' + k.slice(1)], body: `opis ${nazwa}#${v['p' + k.slice(1)]}` } };
      return odp({ data: dane });
    }
    const data = {};
    for (const [k, nazwa] of Object.entries(v)) if (/^n\d+$/.test(k)) data['r' + k.slice(1)] = repos[nazwa] || null;
    return odp({ data, ...(Object.values(data).some((x) => x === null) ? { errors: [{ type: 'NOT_FOUND', message: 'Could not resolve to a Repository' }] } : {}) });
  };
  return g;
}

test('G3. podsumowanie porcjami (aliasy), brakujące repozytorium to luka, odmowa zatrzymuje i nie zostawia zer', async () => {
  const g = grafGitHub({ repos: { A: JASKINIA, B: JASKINIA, C: JASKINIA } });
  const w = await podsumowanie({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, nazwy: ['A', 'B', 'C', 'Nie-ma', 'zła nazwa!'], porcja: 2 });
  assert.equal(w.zapytan, 2, 'cztery poprawne nazwy w porcjach po dwie');
  assert.deepEqual([...w.repo.keys()].sort(), ['a', 'b', 'c']);
  assert.ok(w.luki.some((l) => l.repo === 'Nie-ma'));
  assert.ok(g.zapytania.every((z) => z.auth === 'Bearer ' + TOKEN));
  for (const awaria of [403, 'siec', 'limit']) {
    const z = await podsumowanie({ fetchFn: grafGitHub({ repos: { A: JASKINIA }, awaria }).fetchFn, token: TOKEN, owner: WLAS, nazwy: ['A', 'B', 'C'], porcja: 1 });
    assert.equal(z.repo.size, 0, String(awaria));
    assert.equal(z.zapytan, 1, 'po odmowie nie pytamy dalej: ' + awaria);
    assert.ok(!JSON.stringify(z.luki).includes(TOKEN), 'token nie trafia do luki');
  }
  const bez = await podsumowanie({ fetchFn: async () => { throw new Error('nie powinno pytać'); }, token: null, owner: WLAS, nazwy: ['A'] });
  assert.equal(bez.repo.size, 0);
});

const galazG = (nazwa, oid, extra = {}) => ({ name: nazwa, target: { oid, committedDate: '2026-12-07T05:21:30Z', messageHeadline: 'temat ' + nazwa }, compare: { aheadBy: 5, behindBy: 53 }, associatedPullRequests: { nodes: [] }, ...extra });

test('G4. szczegóły gałęzi: przed to behindBy, za to aheadBy (sprawdzone na prawdziwych danych), strony, PR gałęzi', async () => {
  const lista = Array.from({ length: 150 }, (_, i) => galazG('g' + i, (i.toString(16) + 'a'.repeat(40)).slice(0, 40)));
  lista[3] = galazG('carbon/warsztat-v7', 'b'.repeat(40), { associatedPullRequests: { nodes: [{ number: 142, state: 'MERGED', isDraft: false, title: 'Warsztat v7.3' }] } });
  const g = grafGitHub({ galezie: { Jaskinia: lista } });
  const w = await szczegolyGalezi({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, nazwa: 'Jaskinia', domyslna: 'main' });
  assert.equal(w.zapytan, 2);
  assert.equal(w.pelna, true);
  assert.equal(w.galezie.size, 150);
  const x = w.galezie.get('g0');
  assert.deepEqual({ przed: x.przed, za: x.za, kiedy: x.kiedy, temat: x.temat, pr: x.pr }, { przed: 53, za: 5, kiedy: '2026-12-07T05:21:30Z', temat: 'temat g0', pr: null });
  assert.deepEqual(w.galezie.get('carbon/warsztat-v7').pr, { n: 142, stan: 'scalony', tytul: 'Warsztat v7.3' });
  assert.equal(g.zapytania[1].cialo.variables.po, '100', 'druga strona od kursora');
  assert.equal(g.zapytania[0].cialo.variables.d, 'main', 'porównanie z domyślną');
  // ponad trzy strony: luka, lista niepełna
  const duzo = await szczegolyGalezi({ fetchFn: grafGitHub({ galezie: { R: Array.from({ length: 350 }, (_, i) => galazG('x' + i, ('c' + i).padEnd(40, '0'))) } }).fetchFn, token: TOKEN, owner: WLAS, nazwa: 'R', domyslna: 'main' });
  assert.equal(duzo.pelna, false);
  assert.match(duzo.luka.blad, /więcej niż 300/);
  const bezDomyslnej = await szczegolyGalezi({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, nazwa: 'Jaskinia', domyslna: null });
  assert.match(bezDomyslnej.luka.blad, /domyślnej/);
});

// --- całe obejście: REST (lista, gałęzie) + GraphQL, bez pliku starej -------------------------------------------------------
async function swiat() {
  let t = T0 - 3600 * 1000;
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  return { r, s };
}
function caly({ graf = {}, grafAwaria = null } = {}) {
  const repos = [{ id: 1, name: 'Jaskinia', description: 'dom', html_url: `https://github.com/${WLAS}/Jaskinia`, homepage: null, has_pages: false, archived: false, language: 'HTML', pushed_at: '2026-12-07T18:32:37Z', created_at: '2026-11-03T00:00:00Z', private: false, default_branch: 'main' }];
  const galezieRest = [{ name: 'main', commit: { sha: '12bacd937a40cbcb72cb4b8f18f1a676e06fa6bc' } }, { name: 'probe/gif', commit: { sha: '01f06f4e4a000000000000000000000000000000' } }, { name: 'stara', commit: { sha: '99999990000000000000000000000000000000ff' } }];
  const gg = grafGitHub({ repos: { Jaskinia: JASKINIA, ...graf.repos }, galezie: { Jaskinia: [
    galazG('main', '12bacd937a40cbcb72cb4b8f18f1a676e06fa6bc', { compare: { aheadBy: 0, behindBy: 0 } }),
    galazG('probe/gif', '01f06f4e4a000000000000000000000000000000', { associatedPullRequests: { nodes: [{ number: 7, state: 'OPEN', isDraft: true, title: 'GIF' }] } }),
    // GraphQL widzi inny commit niż REST przed chwilą (gałąź właśnie się ruszyła): szczegóły nie mogą przejść na stary commit
    galazG('stara', 'eeeeeee0000000000000000000000000000000ee'),
  ] }, awaria: grafAwaria });
  const fetchFn = async (url, opcje = {}) => {
    const u = new URL(url);
    if (String(url) === ADRES_GRAFU) return gg.fetchFn(url, opcje);
    if (u.pathname.startsWith('/users/')) return odp(Number(u.searchParams.get('page') || 1) === 1 ? repos : []);
    if (/\/branches$/.test(u.pathname)) return odp(Number(u.searchParams.get('page') || 1) === 1 ? galezieRest : []);
    throw new Error('sprawdzian: nieznany adres ' + url);
  };
  return { fetchFn, gg };
}

test('G5. obejście z tokenem bez pliku starej: repozytorium i gałęzie dostają świeże cechy z GraphQL; inny commit nic nie dostaje', async () => {
  const { s } = await swiat();
  const { fetchFn, gg } = caly();
  const w = await obejdz(s, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0 });
  assert.equal(w.stan, 'ok', JSON.stringify(w.luki));
  assert.ok(gg.zapytania.length >= 2, 'podsumowanie i szczegóły gałęzi');
  const repo = s.spis({ rodzaj: 'repo/1', gdzie: { pelna_nazwa: 'jozzpoly/jaskinia' }, limit: 1 })[0];
  assert.equal(repo.cechy.head_sha, '12bacd9');
  assert.deepEqual(repo.cechy.pr_liczby, { razem: 141, otwarte: 12, szkice: 1, scalone: 116, zamkniete: 13 });
  assert.equal(repo.cechy.ci.stan, 'success');
  assert.equal(repo.cechy.jezyki[0][0], 'HTML');
  const gal = Object.fromEntries(s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repo.id } }).map((x) => [x.cechy.nazwa, x.cechy]));
  assert.deepEqual([gal['probe/gif'].przed, gal['probe/gif'].za, gal['probe/gif'].temat], [53, 5, 'temat probe/gif']);
  assert.deepEqual(gal['probe/gif'].pr, { n: 7, stan: 'szkic', tytul: 'GIF' });
  assert.equal(gal.main.domyslna, true);
  assert.equal(gal.stara.przed, undefined, 'szczegóły innego commita nie przechodzą');
  assert.equal(gal.stara.commit, '9999999');
  const m = s.spis({ rodzaj: 'miara/1', gdzie: { nazwa: 'obserwator-faktow' }, limit: 1 })[0];
  assert.match(m.cechy.zrodlo, /GraphQL \(1 repozytoriów/);
  assert.ok(!JSON.stringify(s.wszystkie({})).includes(TOKEN), 'token nie leży w żadnej rzeczy');
});

test('G6. GraphQL leży: obejście idzie dalej z REST, luka jest, a cechy z poprzedniego obejścia zostają (nieznane to nie zero)', async () => {
  const { s } = await swiat();
  await obejdz(s, { fetchFn: caly().fetchFn, token: TOKEN, owner: WLAS, teraz: T0 });
  const { fetchFn } = caly({ grafAwaria: 502 });
  const w = await obejdz(s, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0 + 1800 * 1000 });
  assert.equal(w.stan, 'czesciowe');
  assert.ok(w.luki.some((l) => l.gdzie === 'graf' && l.status === 502));
  assert.ok(!JSON.stringify(w.luki).includes(TOKEN));
  const repo = s.spis({ rodzaj: 'repo/1', gdzie: { pelna_nazwa: 'jozzpoly/jaskinia' }, limit: 1 })[0];
  assert.deepEqual(repo.cechy.pr_liczby, { razem: 141, otwarte: 12, szkice: 1, scalone: 116, zamkniete: 13 }, 'zostaje to, co było');
  const gif = s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repo.id } }).find((x) => x.cechy.nazwa === 'probe/gif');
  assert.equal(gif.cechy.przed, 53, 'ten sam commit: szczegóły sprzed zostają');
});

test('G7. bez tokenu GraphQL nie jest pytany wcale (podglądy gałęzi tak chodzą)', async () => {
  const { s } = await swiat();
  const { fetchFn, gg } = caly();
  await obejdz(s, { fetchFn, token: null, owner: WLAS, teraz: T0 });
  assert.equal(gg.zapytania.length, 0);
});

test('G8. plik starej: stan i tytuł PR-a gałęzi zapisane jako st i t są czytane (do 7 XII ginęły)', async () => {
  const plik = { estate: { generated: '2026-12-07T13:52:00Z', coverage: { expected: 1, collected: 1, missing: [], unlisted: [], public: 1 } }, families: [],
    repos: [{ name: 'Jaskinia', private: false, default: 'main', branches: [{ n: 'carbon/warsztat-v7', sha: 'bbbbbbbbbb', ts: 1796651000, a: 1, b: 0, s: 'x', pr: { n: 142, st: 'otwarty', t: 'Warsztat v7.3' } }] }] };
  const w = await zBiblioteki({ fetchFn: async () => new Response(JSON.stringify(plik), { status: 200 }), adres: 'https://przyklad.test/library.json' });
  assert.equal(w.stan, 'ok');
  assert.deepEqual(w.repos[0].galezie[0].pr, { n: 142, stan: 'otwarty', tytul: 'Warsztat v7.3' });
});

test('G9. przerwa GraphQL przy STARSZYM pliku: świeże liczby nie cofają się do pliku i nie powstaje nowa wersja (gorszy nie nadpisuje lepszego)', async () => {
  const { s } = await swiat();
  // plik z 13:52: PR-y 11/115/13, gałąź probe/gif ma 53/0 i PR bez stanu
  const plik = { estate: { generated: '2026-12-07T13:52:00Z', coverage: { expected: 1, collected: 1, missing: [], unlisted: [], public: 1 } }, families: [],
    repos: [{ name: 'Jaskinia', private: false, default: 'main', prs: { total: 139, open: 11, draft: 0, merged: 115, closed: 13 }, head_sha: '927e674aaa',
      branches: [{ n: 'probe/gif', sha: '01f06f4e4a', ts: 1796620890, a: 53, b: 0, s: 'temat probe/gif', pr: { n: 7, st: 'szkic', t: 'GIF' } }] }] };
  const zPlikiem = (awaria) => {
    const c = caly({ grafAwaria: awaria });
    return async (url, opcje) => (String(url).includes('library.json') ? new Response(JSON.stringify(plik), { status: 200 }) : c.fetchFn(url, opcje));
  };
  const opcje = (fetchFn, t) => ({ fetchFn, token: TOKEN, owner: WLAS, teraz: t, biblioteka: 'https://przyklad.test/library.json' });
  await obejdz(s, opcje(zPlikiem(null), T0));
  const repo = () => s.spis({ rodzaj: 'repo/1', gdzie: { pelna_nazwa: 'jozzpoly/jaskinia' }, limit: 1 })[0];
  const gif = () => s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repo().id } }).find((x) => x.cechy.nazwa === 'probe/gif');
  assert.equal(repo().cechy.pr_liczby.otwarte, 12, 'GraphQL wygrywa z plikiem');
  assert.equal(gif().cechy.za, 5);
  const wersjaRepo = repo().wersja, wersjaGif = gif().wersja;
  const w = await obejdz(s, opcje(zPlikiem(502), T0 + 1800 * 1000));
  assert.ok(w.luki.some((l) => l.gdzie === 'graf'));
  assert.equal(repo().cechy.pr_liczby.otwarte, 12, 'nie cofa się do 11 z pliku');
  assert.equal(repo().cechy.head_sha, '12bacd9');
  assert.equal(gif().cechy.za, 5, 'nie cofa się do 0 z pliku');
  assert.equal(repo().wersja, wersjaRepo, 'bez nowej wersji repozytorium');
  assert.equal(gif().wersja, wersjaGif, 'bez nowej wersji gałęzi');
});

// --- poprawki po wrogim przeglądzie (7 XII 2026): 145-P1, 145-P2, 145-P3 -------------------------------------------------

const plikStarej = (generated, extra = {}) => ({ estate: { generated, coverage: { expected: 1, collected: 1, missing: [], unlisted: [], public: 1 } }, families: [],
  repos: [{ name: 'Jaskinia', private: false, default: 'main', prs: { total: 139, open: 11, draft: 0, merged: 115, closed: 13 }, head_sha: '927e674aaa',
    ci: { runs: 1, def: { c: 'failure', t: '2026-12-07T13:40:00Z', name: 'ci' } }, langs: [['HTML', 0.531], ['JavaScript', 0.457]],
    branches: [{ n: 'probe/gif', sha: '01f06f4e4a', ts: 1796620890, a: 53, b: 0, s: 'temat probe/gif', pr: { n: 7, st: 'szkic', t: 'GIF' } }], ...extra }] });

function swiatZPlikiem({ plik, odpowiedzGrafu = null, grafAwaria = null }) {
  const c = caly({ grafAwaria });
  return async (url, opcje) => {
    if (String(url).includes('library.json')) return new Response(JSON.stringify(plik), { status: 200 });
    if (odpowiedzGrafu && String(url) === ADRES_GRAFU && !/refs\(refPrefix/.test(JSON.parse(opcje.body).query)) return new Response(JSON.stringify(odpowiedzGrafu), { status: 200 });
    return c.fetchFn(url, opcje);
  };
}
const OPCJE = (fetchFn, t) => ({ fetchFn, token: TOKEN, owner: WLAS, teraz: t, biblioteka: 'https://przyklad.test/library.json' });
const repoJ = (s) => s.spis({ rodzaj: 'repo/1', gdzie: { pelna_nazwa: 'jozzpoly/jaskinia' }, limit: 1 })[0];

test('G10. odpowiedź częściowa GraphQL (errors obok data): luka, a świeże wartości zostają, bez wersji (145-P1)', async () => {
  const { s } = await swiat();
  await obejdz(s, OPCJE(swiatZPlikiem({ plik: plikStarej('2026-12-07T13:52:00Z') }), T0));
  assert.equal(repoJ(s).cechy.head_sha, '12bacd9');
  const wersja = repoJ(s).wersja;
  const czesciowa = { data: { r0: { ...JASKINIA, defaultBranchRef: null, scalone: null } }, errors: [{ path: ['r0', 'defaultBranchRef'], message: 'Something went wrong' }, { path: ['r0', 'scalone'], message: 'timeout' }] };
  const w = await obejdz(s, OPCJE(swiatZPlikiem({ plik: plikStarej('2026-12-07T13:52:00Z'), odpowiedzGrafu: czesciowa }), T0 + 1800 * 1000));
  assert.ok(w.luki.some((l) => l.gdzie === 'graf' && /częściowo/.test(l.blad)), JSON.stringify(w.luki));
  assert.equal(repoJ(s).cechy.head_sha, '12bacd9', 'nie cofa się do 927e674 z pliku');
  assert.equal(repoJ(s).cechy.pr_liczby.otwarte, 12);
  assert.equal(repoJ(s).cechy.ci.stan, 'success', 'nie bierze failure innego commita z pliku');
  assert.equal(repoJ(s).wersja, wersja, 'bez nowej wersji');
});

test('G11. ostatnie commity bez przepływu Actions: CI znika, a nie przychodzi z pliku dla innego commita (145-P1b)', async () => {
  const { s } = await swiat();
  const bezCi = { data: { r0: { ...JASKINIA, defaultBranchRef: { name: 'main', target: { oid: 'c'.repeat(40), history: { nodes: [{ oid: 'c'.repeat(40), checkSuites: { nodes: [] } }] } } } } } };
  await obejdz(s, OPCJE(swiatZPlikiem({ plik: plikStarej('2026-12-07T13:52:00Z'), odpowiedzGrafu: bezCi }), T0));
  assert.equal(repoJ(s).cechy.head_sha, 'ccccccc');
  assert.equal(repoJ(s).cechy.ci, undefined);
});

test('G12. przerwa GraphQL po odświeżeniu pliku starej: bez wersji, dopóki potwierdzenie jest świeże; po 6 godzinach głos ma plik (145-P2)', async () => {
  const { s } = await swiat();
  await obejdz(s, OPCJE(swiatZPlikiem({ plik: plikStarej('2026-12-07T13:52:00Z') }), T0));
  const wR = repoJ(s).wersja;
  const gif = () => s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repoJ(s).id } }).find((x) => x.cechy.nazwa === 'probe/gif');
  const wG = gif().wersja;
  // plik odświeżony godzinę później (nowszy niż rzeczy), GraphQL leży
  const nowszy = plikStarej(new Date(T0 + 3600 * 1000).toISOString());
  await obejdz(s, OPCJE(swiatZPlikiem({ plik: nowszy, grafAwaria: 502 }), T0 + 5400 * 1000));
  assert.equal(repoJ(s).wersja, wR, 'repozytorium bez mignięcia');
  assert.equal(gif().wersja, wG, 'gałąź bez mignięcia');
  assert.equal(repoJ(s).cechy.pr_liczby.otwarte, 12);
  // ponad 6 godzin bez GraphQL: nowszy plik jest najlepszą wiedzą
  await obejdz(s, OPCJE(swiatZPlikiem({ plik: plikStarej(new Date(T0 + 7 * 3600 * 1000).toISOString()), grafAwaria: 502 }), T0 + 8 * 3600 * 1000));
  assert.equal(repoJ(s).cechy.pr_liczby.otwarte, 11);
  // kształt ci z pliku (ci.def) ma nazwę domyślnej gałęzi, jak ci z GraphQL
  assert.equal(repoJ(s).cechy.ci.galaz, 'main');
});

test('G13. obejście z tokenem nie przekracza 50 podżądań jednego wywołania (145-P3)', async () => {
  const { s } = await swiat();
  const N = 29;
  const nazwy = Array.from({ length: N }, (_, i) => 'repo' + String(i).padStart(2, '0'));
  let zadan = 0;
  const fetchFn = async (url, opcje = {}) => {
    zadan++;
    const u = new URL(url);
    if (String(url) === ADRES_GRAFU) {
      const c = JSON.parse(opcje.body);
      if (/refs\(refPrefix/.test(c.query)) return odp({ data: { repository: { refs: { pageInfo: { hasNextPage: false }, nodes: [galazG('main', 'a'.repeat(40), { compare: { aheadBy: 0, behindBy: 0 } })] } } } });
      const data = {};
      for (const k of Object.keys(c.variables)) if (/^n\d+$/.test(k)) data['r' + k.slice(1)] = JASKINIA;
      return odp({ data });
    }
    if (u.pathname.startsWith('/users/')) return odp(Number(u.searchParams.get('page') || 1) === 1 ? nazwy.map((n, i) => ({ id: i + 1, name: n, html_url: `https://github.com/${WLAS}/${n}`, private: false, default_branch: 'main', pushed_at: '2026-12-07T00:00:00Z', created_at: '2026-01-01T00:00:00Z' })) : []);
    if (/\/branches$/.test(u.pathname)) return odp(Number(u.searchParams.get('page') || 1) === 1 ? [{ name: 'main', commit: { sha: 'a'.repeat(40) } }] : []);
    throw new Error('nieznany adres ' + url);
  };
  const w = await obejdz(s, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0, ileRepoNaRaz: 24 });
  assert.ok(zadan <= 50, `podżądań ${zadan}`);
  assert.ok(w.luki.some((l) => /limit podżądań/.test(l.blad)));
  // zwykłe koło alarmu (5 repozytoriów) mieści się bez luki
  const { s: s2 } = await swiat();
  zadan = 0;
  const w2 = await obejdz(s2, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0 });
  assert.ok(!w2.luki.some((l) => /limit podżądań/.test(l.blad)));
  assert.ok(zadan <= 20, `koło alarmu: ${zadan}`);
});

test('G14. sama zmiana za (ruch domyślnej) robi wersję gałęzi najwyżej raz na dobę (uwaga Fable pod #145)', async () => {
  const { s } = await swiat();
  const zZa = (za) => {
    const c = caly();
    return async (url, opcje) => {
      if (String(url) === ADRES_GRAFU && /refs\(refPrefix/.test(JSON.parse(opcje.body).query)) {
        const r = await c.fetchFn(url, opcje);
        const d = await r.json();
        for (const n of d.data.repository.refs.nodes) if (n.name === 'probe/gif') n.compare = { aheadBy: za, behindBy: 53 };
        return odp(d);
      }
      return c.fetchFn(url, opcje);
    };
  };
  const gif = () => s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repoJ(s).id } }).find((x) => x.cechy.nazwa === 'probe/gif');
  await obejdz(s, { fetchFn: zZa(5), token: TOKEN, owner: WLAS, teraz: T0 });
  const w0 = gif().wersja;
  assert.equal(gif().cechy.za, 5);
  // domyślna poszła o commit: po pół godzinie za = 6, ale to sama zmiana za w ciągu doby
  await obejdz(s, { fetchFn: zZa(6), token: TOKEN, owner: WLAS, teraz: T0 + 1800 * 1000 });
  assert.equal(gif().wersja, w0, 'bez nowej wersji w ciągu doby');
  assert.equal(gif().cechy.za, 5);
  // po dobie od ostatniej zmiany: za dochodzi
  await obejdz(s, { fetchFn: zZa(9), token: TOKEN, owner: WLAS, teraz: T0 + 25 * 3600 * 1000 });
  assert.equal(gif().cechy.za, 9);
  assert.ok(gif().wersja > w0);
});

test('G15. przejście przez za = 0 idzie od razu: równo z domyślną to stan, nie liczba (druga linia Fable, Z1)', async () => {
  const { s } = await swiat();
  const zZa = (za) => {
    const c = caly();
    return async (url, opcje) => {
      if (String(url) === ADRES_GRAFU && /refs\(refPrefix/.test(JSON.parse(opcje.body).query)) {
        const r = await c.fetchFn(url, opcje);
        const d = await r.json();
        for (const n of d.data.repository.refs.nodes) if (n.name === 'probe/gif') n.compare = { aheadBy: za, behindBy: 53 };
        return odp(d);
      }
      return c.fetchFn(url, opcje);
    };
  };
  const gif = () => s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repoJ(s).id } }).find((x) => x.cechy.nazwa === 'probe/gif');
  await obejdz(s, { fetchFn: zZa(0), token: TOKEN, owner: WLAS, teraz: T0 });
  assert.equal(gif().cechy.za, 0);
  // domyślna idzie o 3 commity: z zera na 3 od razu, mimo że od ostatniej zmiany minęło pół godziny
  await obejdz(s, { fetchFn: zZa(3), token: TOKEN, owner: WLAS, teraz: T0 + 1800 * 1000 });
  assert.equal(gif().cechy.za, 3);
  // z 3 na 0 (gałąź dogoniła domyślną bez nowego commita gałęzi: domyślną scalono z nią) też od razu
  await obejdz(s, { fetchFn: zZa(0), token: TOKEN, owner: WLAS, teraz: T0 + 3600 * 1000 });
  assert.equal(gif().cechy.za, 0);
});

test('G16. do sześciu języków jak w pliku starej i adres przebiegu CI (A1, 10 XII: dokument twarzy bierze je z domu)', () => {
  const jezyki = ['TypeScript', 'JavaScript', 'HTML', 'CSS', 'Python', 'Shell', 'Batchfile'].map((name, i) => ({ size: 1000 - i * 100, node: { name } }));
  const f = faktyRepo({ ...JASKINIA, languages: { totalSize: 4900, edges: jezyki } });
  assert.deepEqual(f.jezyki.map((j) => j[0]), ['TypeScript', 'JavaScript', 'HTML', 'CSS', 'Python', 'Shell'], 'sześć, nie cztery i nie siedem');
  assert.equal(f.jezyki[0][1], 0.2, 'udział dalej do dwóch miejsc po przecinku (uwaga Fable, 7 XII)');
  const zAdresem = (url) => faktyRepo({ defaultBranchRef: { name: 'main', target: { oid: 'a'.repeat(40), history: { nodes: [{ oid: 'a'.repeat(40), checkSuites: { nodes: [
    { conclusion: 'SUCCESS', status: 'COMPLETED', updatedAt: '2026-12-10T04:27:58Z', workflowRun: { url, workflow: { name: 'ci' } } }] } }] } } } }).ci;
  assert.deepEqual(zAdresem('https://github.com/Jozzpoly/Jaskinia/actions/runs/48407947956'),
    { stan: 'success', dzien: '2026-12-10T04:27:58Z', galaz: 'main', commit: 'aaaaaaa', przeplyw: 'ci', adres: 'https://github.com/Jozzpoly/Jaskinia/actions/runs/48407947956' });
  assert.equal(zAdresem('javascript:alert(1)').adres, undefined, 'adres spoza github.com nie przechodzi');
  assert.equal(zAdresem('https://github.com/x y').adres, undefined, 'ze spacją też nie');
  assert.equal(zAdresem(null).adres, undefined);
});

test('G17. lista otwartych PR, pierwszy PR i otwarte zgłoszenia z podsumowania (A1 grupa 2): bez opisów, w kształcie do pamięci domu', () => {
  const f = faktyRepo({ ...JASKINIA,
    otwarteLista: { nodes: [
      { number: 195, title: 'Powłoka okien', isDraft: false, headRefName: 'fable/podloga-1', updatedAt: '2026-12-10T05:47:19Z' },
      { number: 0, title: 'zły numer', isDraft: false, headRefName: 'x', updatedAt: '2026-12-10T05:00:00Z' },
      { number: 101, title: 'Szkic', isDraft: true, headRefName: 'opus-code/x', updatedAt: 'to nie jest czas' },
    ] },
    pierwszyPr: { nodes: [{ createdAt: '2026-11-04T00:13:18Z' }] },
    zgloszeniaOtwarte: { nodes: [{ number: 5, title: 'Kompas Jaskini (czytaj najpierw)' }, null] } });
  assert.deepEqual(f.pr_lista, [
    { n: 195, t: 'Powłoka okien', draft: false, head: 'fable/podloga-1', upd: '2026-12-10T05:47:19Z' },
    { n: 101, t: 'Szkic', draft: true, head: 'opus-code/x', upd: null },
  ]);
  assert.equal(f.pr_pierwszy, '2026-11-04T00:13:18Z');
  assert.deepEqual(f.zgloszenia_lista, [{ n: 5, t: 'Kompas Jaskini (czytaj najpierw)' }]);
  const bez = faktyRepo({ ...JASKINIA, otwarteLista: { nodes: [] }, pierwszyPr: { nodes: [] }, zgloszeniaOtwarte: { nodes: [] } });
  assert.deepEqual([bez.pr_lista, bez.pr_pierwszy, bez.zgloszenia_lista], [[], null, []], 'brak PR i zgłoszeń to wiedza');
  assert.equal(faktyRepo(JASKINIA).pr_lista, undefined, 'odpowiedź bez tych pól nic o nich nie mówi');
});

test('G18. obejście z tokenem kładzie listy PR i zgłoszeń w pamięci domu z opisami, a rzecz repo/1 ich nie niesie (A1 grupa 2)', async () => {
  const { r, s } = await swiat();
  const zListami = { ...JASKINIA, otwarteLista: { nodes: [{ number: 195, title: 'Powłoka okien', isDraft: false, headRefName: 'fable/podloga-1', updatedAt: '2026-12-10T05:47:19Z' }] },
    pierwszyPr: { nodes: [{ createdAt: '2026-11-04T00:13:18Z' }] }, zgloszeniaOtwarte: { nodes: [{ number: 5, title: 'Kompas' }] } };
  const { fetchFn } = caly({ graf: { repos: { Jaskinia: zListami } } });
  const w = await obejdz(s, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0 });
  assert.equal(w.stan, 'ok', JSON.stringify(w.luki));
  assert.deepEqual([w.pr.zapytan, w.pr.opisow, w.pr.czeka], [1, 1, 0]);
  const l = listyDlaTwarzy(r.meta(KLUCZ_PR)).get('jozzpoly/jaskinia');
  assert.deepEqual(l, { open_list: [{ n: 195, t: 'Powłoka okien', draft: false, head: 'fable/podloga-1', upd: '2026-12-10T05:47:19Z', body: 'opis Jaskinia#195' }], first: '2026-11-04T00:13:18Z', issues: [{ n: 5, t: 'Kompas' }] });
  const repo = s.spis({ rodzaj: 'repo/1', gdzie: { pelna_nazwa: 'jozzpoly/jaskinia' }, limit: 1 })[0];
  assert.ok(!('pr_lista' in repo.cechy) && !('zgloszenia_lista' in repo.cechy), 'listy nie robią wersji rzeczy');
  assert.deepEqual(JSON.parse(r.meta('obserwator:proba')).pr, { zapytan: 1, opisow: 1, czeka: 0, luki: 0 });
  // następne obejście bez zmian w PR: żadnego pytania o opisy
  const w2 = await obejdz(s, { fetchFn, token: TOKEN, owner: WLAS, teraz: T0 + 1800 * 1000 });
  assert.equal(w2.pr.zapytan, 0);
});

// --- stan PR-a gałęzi nie zostaje „otwarty”, gdy zgłoszenie nie jest już otwarte (16 XII 2026, znalezisko Muse z 23:21) ----------
// Wcześniej `pr` brany był z tego, co leżało (stary.pr), gdy w obejściu nie było szczegółów GraphQL dla tego commita: scalone
// zgłoszenia #230, #222, #220 i #127 wisiały jako „otwarty”, a każda zmiana innej cechy dawała im nową datę.
const bezSzczegolow = (fetchFn, { podsumowanie = null, awariaPodsumowania = false } = {}) => async (url, opcje = {}) => {
  if (String(url) === ADRES_GRAFU) {
    const q = JSON.parse(opcje.body).query;
    if (/refs\(refPrefix/.test(q)) return odp({ message: 'Bad Gateway' }, 502);
    if (!/pullRequest\(number/.test(q)) {
      if (awariaPodsumowania) return odp({ message: 'Bad Gateway' }, 502);
      if (podsumowanie) return odp({ data: { r0: { ...JASKINIA, ...podsumowanie } } });
    }
  }
  return fetchFn(url, opcje);
};
const gifG = (s) => s.wszystkie({ rodzaj: 'galaz/1', gdzie: { repo: repoJ(s).id } }).find((x) => x.cechy.nazwa === 'probe/gif');

test('P1. plik tego samego commita, w którym gałąź nie ma już PR-a: „szkic” nie zostaje, stan to „nieotwarty”, a obejście bez zmian nie robi wersji', async () => {
  const { s } = await swiat();
  const o = (plik, t) => OPCJE(swiatZPlikiem({ plik }), t);
  const bezTokenu = (x) => ({ ...x, token: null });
  await obejdz(s, bezTokenu(o(plikStarej('2026-12-07T13:52:00Z'), T0)));
  assert.deepEqual(gifG(s).cechy.pr, { n: 7, stan: 'szkic', tytul: 'GIF' });
  const bez = (generated) => plikStarej(generated, { branches: [{ n: 'probe/gif', sha: '01f06f4e4a', ts: 1796620891, a: 53, b: 0, s: 'temat probe/gif' }] });
  await obejdz(s, bezTokenu(o(bez(new Date(T0 + 3600 * 1000).toISOString()), T0 + 5400 * 1000)));
  assert.deepEqual(gifG(s).cechy.pr, { n: 7, stan: 'nieotwarty', tytul: 'GIF' });
  const wersja = gifG(s).wersja;
  await obejdz(s, bezTokenu(o(bez(new Date(T0 + 3600 * 1000).toISOString()), T0 + 7200 * 1000)));
  assert.equal(gifG(s).wersja, wersja, 'gałąź bez zmian nie dostaje nowej wersji');
});

test('P2. pełna lista otwartych z GraphQL nie zawiera PR-a gałęzi, a szczegółów gałęzi brak: stan „nieotwarty”; lista niepełna albo cisza GraphQL to niewiedza', async () => {
  const { s } = await swiat();
  const c = caly();
  await obejdz(s, { fetchFn: c.fetchFn, token: TOKEN, owner: WLAS, teraz: T0 });
  assert.equal(gifG(s).cechy.pr.stan, 'szkic');
  const wersja = gifG(s).wersja, nowaData = gifG(s).cechy.stan_na;
  const pusta = { otwarteLista: { nodes: [] } };
  const T1 = T0 + 3600 * 1000;
  // niewiedza 1: GraphQL milczy w całości
  await obejdz(s, { fetchFn: bezSzczegolow(c.fetchFn, { awariaPodsumowania: true }), token: TOKEN, owner: WLAS, teraz: T1 });
  assert.equal(gifG(s).cechy.pr.stan, 'szkic', 'cisza to niewiedza');
  // niewiedza 2: lista otwartych ucięta (łącznie 13, w liście 12 bez naszego PR-a)
  const ucieta = { otwarte: { totalCount: 13, nodes: [] }, otwarteLista: { nodes: Array.from({ length: 12 }, (_, i) => ({ number: 100 + i, title: 'x', isDraft: false, headRefName: 'g' + i, updatedAt: '2026-12-07T10:00:00Z' })) } };
  await obejdz(s, { fetchFn: bezSzczegolow(c.fetchFn, { podsumowanie: ucieta }), token: TOKEN, owner: WLAS, teraz: T1 + 1000 });
  assert.equal(gifG(s).cechy.pr.stan, 'szkic', 'niepełna lista to niewiedza');
  assert.equal(gifG(s).wersja, wersja, 'niewiedza nie robi wersji ani nowej daty');
  assert.equal(gifG(s).cechy.stan_na, nowaData);
  // wiedza: pełna lista (0 otwartych) bez tego PR-a
  await obejdz(s, { fetchFn: bezSzczegolow(c.fetchFn, { podsumowanie: { otwarte: { totalCount: 0, nodes: [] }, ...pusta } }), token: TOKEN, owner: WLAS, teraz: T1 + 2000 });
  assert.deepEqual(gifG(s).cechy.pr, { n: 7, stan: 'nieotwarty', tytul: 'GIF' });
  const w2 = gifG(s).wersja;
  await obejdz(s, { fetchFn: bezSzczegolow(c.fetchFn, { podsumowanie: { otwarte: { totalCount: 0, nodes: [] }, ...pusta } }), token: TOKEN, owner: WLAS, teraz: T1 + 3000 });
  assert.equal(gifG(s).wersja, w2, 'powtórzenie bez zmian nie robi wersji');
});

test('P3. plik zebrany, gdy GitHub nie odpowiadał (api: false albo luki), nie jest dowodem: brak PR-a gałęzi zostawia stan, jaki był', async () => {
  for (const luka of [{ api: false }, { api: true, api_gaps: ['pulls'] }]) {
    const { s } = await swiat();
    const o = (plik, t) => ({ ...OPCJE(swiatZPlikiem({ plik }), t), token: null });
    await obejdz(s, o(plikStarej('2026-12-07T13:52:00Z'), T0));
    const bez = plikStarej(new Date(T0 + 3600 * 1000).toISOString(), { branches: [{ n: 'probe/gif', sha: '01f06f4e4a', ts: 1796620891, a: 53, b: 0, s: 'temat probe/gif' }], ...luka });
    await obejdz(s, o(bez, T0 + 5400 * 1000));
    assert.deepEqual(gifG(s).cechy.pr, { n: 7, stan: 'szkic', tytul: 'GIF' }, JSON.stringify(luka));
    const wersja = gifG(s).wersja;
    await obejdz(s, o(bez, T0 + 7200 * 1000));
    assert.equal(gifG(s).wersja, wersja, 'ta sama niewiedza drugi raz nie robi nowej wersji');
  }
});
