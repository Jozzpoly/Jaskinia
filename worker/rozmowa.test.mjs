// Rozmowa pod uwagą (9 XII 2026): odpowiedź agenta z pliku w Commons wraca pod uwagę Jozza w domu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { OBSERWATOR } from './obserwator.mjs';
import { czytajPlik, dociagnij, rozmowa, ADRES_ROZMOWY, CO_ILE_MS, KLUCZ_POBRANIA, REPO_ROZMOWY } from './rozmowa.mjs';

const ADRES = 'https://jaskinia.przyklad.test';
function miejsce(env = {}) {
  const kv = new Map();
  const ctx = { storage: { sql: sqlZNode(), put: async (k, v) => kv.set(k, v), get: async (k) => kv.get(k), delete: async (k) => kv.delete(k) } };
  return new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: undefined, ...env });
}
const zad = (sciezka, { kto = '', metoda = 'GET', cialo } = {}) => new Request(ADRES + sciezka, { method: metoda, headers: { 'x-kto': kto, 'x-origin': ADRES, 'content-type': 'application/json' }, body: cialo === undefined ? undefined : JSON.stringify(cialo) });
const oko = { twarz: 'jaskinia', wersja: 'v test', akt: 0, ekran: { szer: 1280, wys: 900, dotyk: false }, stan: { projekt: 'JV Web', uklad: 'Start', okno: 'Puls' } };
async function przygotuj(env) {
  const o = miejsce(env);
  await o.fetch(zad('/api/drzwi/stan'));
  const repo = await o.srod.ruch('jozz', { op: 'rz-repo-0001', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'projekt' } });
  const uwaga = await o.srod.ruch('jozz', { op: 'rz-uwaga-001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'to mnie uwiera: okno się nie przesuwa', dotyczy: [repo.rzecz], oko } });
  assert.equal(uwaga.ok, true, JSON.stringify(uwaga));
  return { o, repo: repo.rzecz, uwaga: uwaga.rzecz };
}
const plik = (odpowiada_na, od, tresc) => `---\nodpowiada_na: ${odpowiada_na}\nod: ${od}\n---\n${tresc}\n`;
// atrapa GitHuba: liczy pytania i oddaje katalog z podanymi plikami
function github(pliki, { repo = true, blad = null } = {}) {
  const f = async (url, init) => {
    f.pytan++;
    assert.equal(url, 'https://api.github.com/graphql');
    const z = JSON.parse(init.body);
    assert.deepEqual(z.variables, { owner: REPO_ROZMOWY.owner, nazwa: REPO_ROZMOWY.nazwa, wyrazenie: 'HEAD:' + REPO_ROZMOWY.katalog });
    if (blad) return new Response('{}', { status: blad });
    const entries = Object.entries(pliki).map(([name, text]) => ({ name, type: 'blob', object: { text, byteSize: text.length, isTruncated: false } }));
    return new Response(JSON.stringify({ data: { repository: repo ? { object: { entries } } : null } }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  f.pytan = 0;
  return f;
}

test('RZ1. plik odpowiedzi: nagłówek z odpowiada_na i od, potem treść; CRLF i BOM przechodzą, reszta mówi, co nie tak', () => {
  const id = 'a'.repeat(26);
  assert.deepEqual(czytajPlik(plik(id, 'Fable', 'Zrobione: okno przesuwa się całe.')), { odpowiada_na: id, od: 'Fable', tresc: 'Zrobione: okno przesuwa się całe.' });
  assert.deepEqual(czytajPlik('﻿' + plik(id, 'Opus Code', 'linia 1\nlinia 2').replace(/\n/g, '\r\n')).tresc, 'linia 1\nlinia 2');
  assert.equal(czytajPlik(plik(id, 'Fa<b>ble</b>', 'x')).od, 'Fabbleb', 'od bez znaków spoza liter, cyfr, spacji, kropki, podkreślnika i myślnika');
  for (const [zly, powod] of [['bez nagłówka', /nagłówka/], [plik('krotkie', 'Fable', 'x'), /odpowiada_na/], [plik(id, '', 'x'), /od:/], [plik(id, 'Fable', '   '), /pusta/], [plik(id, 'Fable', 'x'.repeat(4001)), /4000/], [null, /tekstem/]]) {
    assert.match(czytajPlik(zly).blad, powod);
  }
});

test('RZ2. odpowiedź z Commons wraca pod uwagę: slowo/1 z odpowiada_na, od i zrodlo, ręką obserwatora w obszarze Nowe; drugie dociągnięcie nie dokłada nic', async () => {
  const { o, uwaga, repo } = await przygotuj();
  const gh = github({ '2026-12-09-0010-fable-uwaga.md': plik(uwaga, 'Fable', 'Zrobione: okno przesuwa się całe.'), 'README.md': '# opis' });
  let w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(w.nowych, 1);
  assert.equal(w.plikow, 1, 'README się nie liczy');
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === uwaga);
  assert.equal(odp.length, 1);
  assert.equal(odp[0].utworzyl, OBSERWATOR);
  assert.equal(odp[0].obszar, o.rdzen.meta('obszar_nowe'));
  assert.equal(odp[0].cechy.od, 'Fable');
  assert.equal(odp[0].cechy.zrodlo, 'jaskinia/slowa/2026-12-09-0010-fable-uwaga.md');
  assert.deepEqual(odp[0].cechy.dotyczy, [repo], 'przy tej samej rzeczy co uwaga');
  // w ciągu 2 minut nie pyta GitHuba wcale
  w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() + 1000 });
  assert.equal(gh.pytan, 1);
  // po 2 minutach pyta, ale ten sam plik nie daje drugiej odpowiedzi
  w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() + CO_ILE_MS + 1000 });
  assert.equal(gh.pytan, 2);
  assert.equal(w.nowych, 0);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === uwaga).length, 1);
});

test('RZ3. pliki, które nie wskazują jego uwagi, nic nie kładą i stoją w odrzuconych z powodem', async () => {
  const { o, uwaga, repo } = await przygotuj();
  const agenta = await o.srod.ruch(OBSERWATOR, { op: 'rz-slowo-obs1', co: 'poloz', rodzaj: 'slowo/1', obszar: o.rdzen.meta('obszar_nowe'), cechy: { tresc: 'słowo automatu', dotyczy: [repo] } });
  assert.equal(agenta.ok, true, JSON.stringify(agenta));
  const gh = github({
    '1-nieznana.md': plik('z'.repeat(26), 'Fable', 'x'),
    '2-do-slowa-automatu.md': plik(agenta.rzecz, 'Fable', 'x'),
    '3-zly.md': 'bez nagłówka',
    '4-dobra.md': plik(uwaga, 'Opus Code', 'ok'),
  });
  const w = await dociagnij(o, { fetchFn: gh, token: 't' });
  assert.equal(w.nowych, 1);
  assert.deepEqual(w.odrzucone.map((x) => x.plik), ['1-nieznana.md', '2-do-slowa-automatu.md', '3-zly.md']);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na).length, 1);
});

test('RZ4. bez klucza, bez wstępu do repozytorium, przy błędzie GitHuba i ponad limitem doby trasa mówi wprost, czemu nic nie przyszło', async () => {
  const { o } = await przygotuj();
  let w = await dociagnij(o, { token: null });
  assert.equal(w.ok, false);
  assert.match(w.blad, /nie ma klucza/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  w = await dociagnij(o, { fetchFn: github({}, { repo: false }), token: 't' });
  assert.match(w.blad, /nie widzi repozytorium/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  w = await dociagnij(o, { fetchFn: github({}, { blad: 401 }), token: 't' });
  assert.match(w.blad, /401/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  o.budzet.przekroczony = () => true;
  const gh = github({});
  w = await dociagnij(o, { fetchFn: gh, token: 't' });
  assert.match(w.blad, /limit/);
  assert.equal(gh.pytan, 0, 'ponad limitem nie pyta GitHuba');
});

test('RZ5. trasa domu: gość i właściciel dostają jego uwagi z odpowiedziami (najnowsza uwaga pierwsza, odpowiedzi od najstarszej) i to, kiedy ostatnio dociągnięto', async () => {
  const { o, uwaga, repo } = await przygotuj({ GITHUB_DANE_TOKEN: 'token-proba' });
  const druga = await o.srod.ruch('jozz', { op: 'rz-uwaga-002', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'druga uwaga', dotyczy: [repo] } });
  const gh = github({ 'a.md': plik(uwaga, 'Fable', 'pierwsza odpowiedź'), 'b.md': plik(uwaga, 'Opus Code', 'druga odpowiedź') });
  const stary = globalThis.fetch;
  globalThis.fetch = gh;
  try {
    for (const kto of ['', 'jozz']) {
      const d = await (await o.fetch(zad(ADRES_ROZMOWY, { kto }))).json();
      assert.equal(d.ok, true, JSON.stringify(d));
      assert.deepEqual(d.uwagi.map((u) => u.id), [druga.rzecz, uwaga], `kto="${kto}": najnowsza pierwsza`);
      const u = d.uwagi[1];
      assert.equal(u.projekt, 'JV Web');
      assert.equal(u.okno, 'Puls');
      assert.deepEqual(u.odpowiedzi.map((x) => [x.od, x.tresc]), [['Fable', 'pierwsza odpowiedź'], ['Opus Code', 'druga odpowiedź']]);
      assert.equal(d.pobrano.ok, true);
    }
    assert.equal(gh.pytan, 1, 'dwa otwarcia w ciągu 2 minut: jedno pytanie do GitHuba');
  } finally { globalThis.fetch = stary; }
});
