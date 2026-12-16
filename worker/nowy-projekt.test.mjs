// Projekt bez repozytorium (projekt/1) między projektami Jozza (15 XII 2026): worker/jaskinia-dane.mjs, rekordProjektu.
// Jego słowa z 16 XI o rodzeniu nowych projektów razem z Jaskinią: „To jest dla mnie w chuj ważne!”.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { DaneJaskini, rekordProjektu, zapamietajPlik, POLA_REPO } from './jaskinia-dane.mjs';

// kształt pustego repozytorium z pliku starej (MinecraftLike, 8 XII 2026): nowy projekt ma mieć te same pola, bo czytają je okna
const PUSTE = { name: 'MinecraftLike-Fun-Project', short: 'MinecraftLike', family: 'poczatki', private: false, desc: null, api: true, api_gaps: [], api_fetched: null, identity: 'Puste repo bez żadnego commita, czyli miejsce zostawione na pomysł.',
  stated: [], readme: { lead: null }, url: 'https://github.com/Jozzpoly/MinecraftLike-Fun-Project', pages: null, tab: false, wejscie: null, created: '2026-09-24T18:54:19Z', pushed: '2026-09-24T18:54:21Z', default: null, empty: true,
  last_ts: null, age: null, heat: -1, feniks: false, commits: 0, merges: 0, first_ts: null, active_days: 0, days: {}, hours: null, weekdays: null, authors: null, coauthors: null, max_day: null, branches: [], alias_groups: [], stems: [],
  prs: { total: 0, open: 0, draft: 0, merged: 0, closed: 0, first: null, open_list: [] }, ci: { runs: 0, def: null, any: null }, issues: [],
  tree: { files: null, md: null, dated_md: null, code_kb: null, md_kb: null, workflows: null, root_index_html: null, big_files: [] }, state: null, head_sha: null, stack: [], langs: [], docs: [], pkg: null, lessons_out: [], lessons_in: [],
  life: 'puste', mix: { aktywne: 0, swieze: 0, stare: 0, wchloniete: 0, domyslna: 0 }, findings: [], score: 0 };
const plik = () => ({ estate: { generated: '2026-12-15T04:30+00:00', generated_ts: 1797309000, totals: { commits: 0 }, coverage: {} },
  families: [{ id: 'materia', name: 'Materia i świat', repos: ['Planeta'] }, { id: 'poczatki', name: 'Pierwsze próby', repos: [PUSTE.name] }, { id: 'nowe', name: 'Bez rodziny', repos: [] }],
  repos: [{ ...PUSTE, name: 'Planeta', short: 'Planeta', family: 'materia', empty: false, commits: 12, days: { '2026-12-10': 12 }, life: 'żywe' }, PUSTE], prolog: [], laws: [], dna: [], lessons: [], methods: [], cases: [], ledger: [], open: [], estate_stated: [] });

async function dom() {
  let t = Date.UTC(2026, 11, 15, 20, 0, 0);
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-x'] }));
  zapamietajPlik(r, { napis: JSON.stringify(plik()), zebrane: '2026-12-15T04:30:00.000Z' });
  const dane = new DaneJaskini();
  let n = 0;
  return { r, s, dane, widok: () => { const o = dane.odpowiedz(r, s); assert.equal(o.status, 200, o.blad); return JSON.parse(o.tekst); }, ruch: (kto, x) => s.ruch(kto, { op: 'np-test-' + String(++n).padStart(4, '0'), ...x }) };
}

test('NP1. projekt właściciela staje między jego projektami: w rodzinie, z identyfikatorem do słów, we wszystkich polach, które czytają okna', async () => {
  const { widok, ruch, dane } = await dom();
  const przed = widok(), odcisk = dane.odcisk;
  assert.equal(przed.repos.length, 2);
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Świat z gliny', opis: 'Planeta, którą lepię palcem.', rodzina: 'materia' } });
  assert.equal(w.ok, true, JSON.stringify(w));
  const po = widok(), p = po.repos.at(-1);
  assert.equal(po.repos.length, 3);
  assert.equal(p.short, 'Świat z gliny');
  assert.equal(p.name, 'Swiat-z-gliny', 'klucz bez spacji i polskich znaków: idzie do adresów i selektorów');
  assert.equal(p.projekt, w.rzecz);
  assert.equal(p.identity, 'Planeta, którą lepię palcem.');
  assert.equal(p.url, null, 'nie udaje repozytorium');
  assert.equal(po.estate.zrodla.repo_id['Swiat-z-gliny'], w.rzecz, 'słowo przy nim ma gdzie leżeć');
  assert.deepEqual(po.families.find((f) => f.id === 'materia').repos, ['Planeta', 'Swiat-z-gliny']);
  assert.deepEqual(Object.keys(PUSTE).filter((k) => !(k in p)), [], 'żadnego pola pustego repozytorium nie brakuje');
  assert.notEqual(dane.odcisk, odcisk, 'otwarte strony dostaną dzwonek');
  assert.deepEqual([po.estate.totals.commits, po.estate.estate_days], [przed.estate.totals.commits, przed.estate.estate_days], 'sumy całości bez zmian');
  for (const [klucz, x] of Object.entries(po.estate.zrodla.pola.repo)) assert.equal(x.dom + x.plik, po.repos.filter((q) => klucz.split('.')[0] in q).length, klucz);
  assert.ok(POLA_REPO.length > 0);
});

test('NP2. projekt agenta nie wchodzi między jego projekty bez jego ręki; przyjęta propozycja wchodzi; odłożony znika', async () => {
  const { widok, ruch } = await dom();
  const a = await ruch('agent-x', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Pomysł agenta' } });
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal(widok().repos.length, 2);
  const j = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Mój' } });
  assert.equal(widok().repos.length, 3);
  const r = await ruch('jozz', { co: 'odloz', rzecz: j.rzecz, wersja: j.wersja });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(widok().repos.length, 2);
});

test('NP3. nazwy: kolizja, sama interpunkcja, brak rodziny, adres do grania', () => {
  const p = (cechy, id = 'a1'.repeat(13)) => ({ id, rodzaj: 'projekt/1', utworzono: '2026-12-15T20:00:00.000Z', cechy });
  const rodziny = new Map([['materia', {}], ['nowe', {}]]);
  assert.equal(rekordProjektu(p({ nazwa: 'Planeta' }), { zajete: new Set(['Planeta', 'Planeta-2']), rodziny }).name, 'Planeta-3');
  assert.equal(rekordProjektu(p({ nazwa: '???' }), { rodziny }).name, 'projekt-a1a1a1');
  assert.equal(rekordProjektu(p({ nazwa: 'Żółw "x"/..' }), { rodziny }).name, 'Zolw-x');
  assert.equal(rekordProjektu(p({ nazwa: 'A', rodzina: 'nie-ma-takiej' }), { rodziny }).family, 'nowe');
  assert.equal(rekordProjektu(p({ nazwa: 'A', zagraj: 'https://przyklad.test/gra/' }), { rodziny }).pages, 'https://przyklad.test/gra/');
  for (const n of ['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty']) {
    const r = rekordProjektu(p({ nazwa: n }), { rodziny });
    assert.equal(r.name in {}, false, n + ': klucz nie może być tym, co ma każdy obiekt');
    assert.equal(r.short, n, 'nazwa na ekranie zostaje jego');
  }
  assert.equal(rekordProjektu(p({ nazwa: '   ' }), { rodziny }), null);
  assert.equal(rekordProjektu({ ...p({ nazwa: 'A' }), odlozone: true }, { rodziny }), null);
});
