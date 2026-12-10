// Otwarte PR, pierwszy PR i zgłoszenia w pamięci domu (A1 grupa 2, 10 XII 2026, Opus Code). Sieć podstawiona: nic nie wychodzi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { odswiezListy, listyDlaTwarzy, czytajListy, KLUCZ_PR, KLUCZ_PR_ZNAK, DLUGOSC_OPISU } from './pr-lista.mjs';

const T = Date.UTC(2026, 11, 10, 6, 0, 0);
const pamiec = () => { const m = new Map(); return { m, czytaj: (k) => m.get(k) ?? null, zapisz: (k, v) => m.set(k, String(v)) }; };
const nazwy = new Map([['jaskinia', { pelna: 'jozzpoly/jaskinia', nazwa: 'Jaskinia' }], ['splot', { pelna: 'jozzpoly/splot', nazwa: 'Splot' }]]);
const pr = (n, upd, extra = {}) => ({ n, t: 'PR ' + n, draft: false, head: 'g' + n, upd, ...extra });
const graf = (repo, pewne = [...repo.keys()]) => ({ repo, pewne: new Set(pewne) });

// GitHub od opisów: każde zapytanie aliasami b<j> o pullRequest(number); liczy zapytania i opisy
function siec(opisy, stan = { zapytan: 0, opisow: 0 }) {
  return async (url, init) => {
    stan.zapytan++;
    const { variables } = JSON.parse(init.body);
    const data = {};
    for (let j = 0; `n${j}` in variables; j++) {
      const klucz = variables[`n${j}`] + '#' + variables[`p${j}`];
      stan.opisow++;
      data[`b${j}`] = { pullRequest: { number: variables[`p${j}`], body: opisy[klucz] ?? null } };
    }
    return new Response(JSON.stringify({ data }), { headers: { 'content-type': 'application/json' } });
  };
}

test('PL1. pierwsze koło: listy z podsumowania, opisy obcięte jak w starej, najwyżej tyle zapytań, ile wolno; reszta czeka', async () => {
  const p = pamiec();
  const duzo = Array.from({ length: 20 }, (_, i) => pr(200 - i, '2026-12-10T05:00:00Z'));
  const opisy = Object.fromEntries(duzo.map((x) => ['Jaskinia#' + x.n, '  ' + 'x'.repeat(500) + '  ']));
  opisy['Splot#7'] = '## Po co\n\nkrótko';
  const stan = { zapytan: 0, opisow: 0 };
  const g = graf(new Map([
    ['jaskinia', { pr_lista: duzo, pr_pierwszy: '2026-11-04T00:13:18Z', zgloszenia_lista: [{ n: 5, t: 'Kompas' }] }],
    ['splot', { pr_lista: [pr(7, '2026-12-01T00:00:00Z')], pr_pierwszy: '2026-10-01T00:00:00Z', zgloszenia_lista: [] }],
  ]));
  const w = await odswiezListy({ fetchFn: siec(opisy, stan), token: 't', owner: 'Jozzpoly', graf: g, nazwy, ...p, teraz: T, zapytan: 1 });
  assert.equal(w.zapytan, 1, 'jedno zapytanie, bo tyle wolno');
  assert.equal(w.opisow, 15, 'po piętnaście opisów w zapytaniu');
  assert.equal(w.czeka, 6, '5 PR Jaskini i 1 Splotu czeka na następne koło');
  assert.equal(w.zmienione, 2);
  const s = czytajListy(p.czytaj(KLUCZ_PR));
  assert.equal(s.repo['jozzpoly/jaskinia'].lista[0].body.length, DLUGOSC_OPISU, 'opis obcięty do 420 znaków po zdjęciu spacji z brzegów');
  assert.ok(s.repo['jozzpoly/jaskinia'].lista[0].body.startsWith('x'));
  assert.equal(s.repo['jozzpoly/jaskinia'].pierwszy, '2026-11-04T00:13:18Z');
  assert.ok(p.czytaj(KLUCZ_PR_ZNAK), 'znak dla składania dokumentu');
  // twarz dostaje pusty opis tam, gdzie jeszcze go nie ma, i kształt pliku starej
  const t = listyDlaTwarzy(p.czytaj(KLUCZ_PR)).get('jozzpoly/splot');
  assert.deepEqual(t, { open_list: [{ n: 7, t: 'PR 7', draft: false, head: 'g7', upd: '2026-12-01T00:00:00Z', body: '' }], first: '2026-10-01T00:00:00Z', issues: [] });

  // drugie koło z tymi samymi listami: dociąga tylko brakujące opisy
  const stan2 = { zapytan: 0, opisow: 0 };
  const w2 = await odswiezListy({ fetchFn: siec(opisy, stan2), token: 't', owner: 'Jozzpoly', graf: g, nazwy, ...p, teraz: T + 60000, zapytan: 3 });
  assert.equal(stan2.opisow, 6);
  assert.equal(w2.czeka, 0);
  assert.equal(listyDlaTwarzy(p.czytaj(KLUCZ_PR)).get('jozzpoly/splot').open_list[0].body, '## Po co\n\nkrótko');

  // trzecie koło bez zmian: ani jednego zapytania i ani jednego zapisu
  const znak = p.czytaj(KLUCZ_PR_ZNAK);
  const stan3 = { zapytan: 0, opisow: 0 };
  const w3 = await odswiezListy({ fetchFn: siec(opisy, stan3), token: 't', owner: 'Jozzpoly', graf: g, nazwy, ...p, teraz: T + 120000, zapytan: 3 });
  assert.equal(stan3.zapytan, 0);
  assert.equal(w3.zmienione, 0);
  assert.equal(p.czytaj(KLUCZ_PR_ZNAK), znak, 'bez zmiany treści znak stoi, więc dokument twarzy nie składa się od nowa');
});

test('PL2. zmieniony PR: nowy opis tylko dla niego; zamknięty PR znika z listy; repozytorium bez pełnej odpowiedzi zostaje, jakie było', async () => {
  const p = pamiec();
  const opisy = { 'Jaskinia#1': 'pierwszy', 'Jaskinia#2': 'drugi', 'Splot#7': 'siódmy' };
  const g1 = graf(new Map([['jaskinia', { pr_lista: [pr(1, 'a1'), pr(2, 'a2')], pr_pierwszy: null, zgloszenia_lista: [] }], ['splot', { pr_lista: [pr(7, 'b7')], pr_pierwszy: null, zgloszenia_lista: [] }]]));
  await odswiezListy({ fetchFn: siec(opisy), token: 't', owner: 'Jozzpoly', graf: g1, nazwy, ...p, teraz: T, zapytan: 3 });
  opisy['Jaskinia#2'] = 'drugi po poprawce';
  const stan = { zapytan: 0, opisow: 0 };
  // PR 1 zamknięty, PR 2 zmieniony; Splot odpowiedział częściowo (nie ma go w pewne)
  const g2 = graf(new Map([['jaskinia', { pr_lista: [pr(2, 'a2-nowe')], pr_pierwszy: null, zgloszenia_lista: [{ n: 9, t: 'nowe zgłoszenie' }] }], ['splot', { pr_lista: [] }]]), ['jaskinia']);
  const w = await odswiezListy({ fetchFn: siec(opisy, stan), token: 't', owner: 'Jozzpoly', graf: g2, nazwy, ...p, teraz: T + 60000, zapytan: 3 });
  assert.equal(stan.opisow, 1, 'tylko zmieniony PR');
  assert.equal(w.zmienione, 1);
  const t = listyDlaTwarzy(p.czytaj(KLUCZ_PR));
  assert.deepEqual(t.get('jozzpoly/jaskinia').open_list.map((x) => [x.n, x.body]), [[2, 'drugi po poprawce']]);
  assert.deepEqual(t.get('jozzpoly/jaskinia').issues, [{ n: 9, t: 'nowe zgłoszenie' }]);
  assert.deepEqual(t.get('jozzpoly/splot').open_list.map((x) => x.n), [7], 'niepełna odpowiedź niczego nie kasuje');
});

test('PL3. błąd GitHuba przy opisach to luka, a lista zostaje z domu z pustymi opisami; bez tokenu nic się nie dzieje', async () => {
  const p = pamiec();
  const g = graf(new Map([['jaskinia', { pr_lista: [pr(1, 'a1')], pr_pierwszy: null, zgloszenia_lista: [] }]]));
  const w = await odswiezListy({ fetchFn: async () => new Response('{}', { status: 502 }), token: 't', owner: 'Jozzpoly', graf: g, nazwy, ...p, teraz: T, zapytan: 3 });
  assert.equal(w.luki.length, 1);
  assert.match(w.luki[0].blad, /502/);
  assert.equal(listyDlaTwarzy(p.czytaj(KLUCZ_PR)).get('jozzpoly/jaskinia').open_list[0].body, '');
  const q = pamiec();
  const bez = await odswiezListy({ fetchFn: async () => { throw new Error('nie powinno pytać'); }, token: null, owner: 'Jozzpoly', graf: g, nazwy, ...q, teraz: T });
  assert.deepEqual([bez.zapytan, q.m.size], [0, 0]);
  assert.deepEqual(czytajListy('zły napis'), { w: 1, repo: {} });
});
