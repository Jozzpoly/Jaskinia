// Dane twarzy Jaskini z domu (8 XII 2026, Opus Code): dom trzyma plik faktów i składa z niego oraz ze swoich rzeczy dokładnie
// ten dokument, który twarz do dziś składała sama (twarz/dane-starej.mjs, zlozDane). Sieć podstawiona: nic nie wychodzi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { obejdz } from './obserwator.mjs';
import { ADRES_JASKINI, KLUCZ_PLIKU, KLUCZ_PLIKU_CZAS, DaneJaskini, zapamietajPlik, zlozWidok } from './jaskinia-dane.mjs';
import { zlozDane } from '../twarz/dane-starej.mjs';

const WLAS = 'Jozzpoly';
const BIBLIOTEKA = 'https://przyklad.test/dane/library.json';

const plikFaktow = (generated, commityJV = 2024) => ({
  estate: { generated, coverage: { expected: 2, collected: 2, public: 2, private: 0, empty: [], missing: [], unlisted: [] }, totals: { commits: 0 }, changes: { since: '2026-12-07T13:52+00:00', repos: [] } },
  families: [{ id: 'maszyny', name: 'Maszyny i pojazdy', question: 'Jak jeździ?', repos: ['JV-Web'], commits: 0, last_ts: 0, branches: 1 }],
  repos: [
    { name: 'JV-Web', short: 'JV Web', family: 'maszyny', private: false, default: 'main', head_sha: 'abcdef1234567', commits: commityJV, merges: 3,
      days: { '2026-12-06': 4, '2026-12-07': 2 }, active_days: 2, last_ts: 1796600000, first_ts: 1790000000,
      branches: [{ n: 'main', sha: 'abcdef1234', ts: 1796600000, a: 0, b: 0, s: 'baza', au: 'Jozzpoly', roles: ['domyślna'] }],
      prs: { total: 5, open: 1, draft: 0, merged: 4, closed: 0, first: '2026-11-04T00:13:18Z', open_list: [] },
      state: { title: 'AI Project Memory', path: 'AI_PROJECT_MEMORY.md', status: 'tak', status_line: 8, next: [], last_ts: 1789330603, sha: '0d19a54f80af3a8e7212fc4246cd767fa5ec4820' } },
    { name: 'Gloopipelago', short: 'Gloopipelago', private: false, default: 'main', commits: 10, days: { '2026-12-01': 1 }, branches: [] },
  ],
  prolog: ['Jaskinia jest domem.'], laws: [{ id: 'spokojne-wejscie', title: 'Spokojne wejście', text: 'Panorama otwiera się spokojnie.' }], dna: [], lessons: [], methods: [], cases: [], ledger: [], open: [],
});

// GitHub odmawia (403, jak adresom Cloudflare), więc obserwator idzie drogą pliku; plik podaje ta sama funkcja.
function siec(stan) {
  return async (url) => {
    const u = String(url);
    if (u === BIBLIOTEKA) { stan.plikow++; return new Response(JSON.stringify(stan.plik), { headers: { 'content-type': 'application/json' } }); }
    if (u.startsWith('https://api.github.com/')) return new Response('{"message":"API rate limit exceeded"}', { status: 403, headers: { 'content-type': 'application/json' } });
    throw new Error('sprawdzian: nieznany adres ' + u);
  };
}

async function swiat() {
  let t = Date.UTC(2026, 11, 8, 12, 0, 0);
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  return { r, s };
}

test('JD1. obserwator zapisuje w domu plik faktów tylko przy nowszym pliku, a dom składa z niego to samo, co twarz składała sama', async () => {
  const { r, s } = await swiat();
  const stan = { plik: plikFaktow('2026-12-08T04:30+00:00'), plikow: 0 };
  const dane = new DaneJaskini();
  assert.equal(dane.odpowiedz(r, s).status, 503, 'zanim obserwator przyniesie plik, dom mówi wprost, że danych jeszcze nie ma');

  assert.equal((await obejdz(s, { fetchFn: siec(stan), owner: WLAS, biblioteka: BIBLIOTEKA, teraz: Date.UTC(2026, 11, 8, 12) })).ok, true);
  assert.equal(r.meta(KLUCZ_PLIKU_CZAS), '2026-12-08T04:30:00.000Z');
  assert.deepEqual(JSON.parse(r.meta(KLUCZ_PLIKU)), stan.plik, 'plik leży w domu tak, jak przyszedł');

  const o = dane.odpowiedz(r, s);
  assert.equal(o.status, 200);
  const widok = JSON.parse(o.tekst);
  // dokładnie to, co twarz składała u siebie z pliku i z rzeczy repo/1 (ta sama funkcja), plus id rzeczy i numer aktu
  const repo = s.dla(null).wszystkie({ rodzaj: 'repo/1' });
  const sama = zlozDane(stan.plik, repo.map((x) => x.cechy));
  // od 10 XII (A1) dom dokłada: odcisk treści, chwilę potwierdzenia z GitHuba (tu jeszcze żadnej) i pochodzenie każdego pola
  const { repo_id: idy, akt, zlozone, odcisk, sprawdzone, pola, ...zrodla } = widok.estate.zrodla;
  // wiek, ciepło, feniks i życie dom liczy od chwili złożenia (A1); reszta dokładnie jak w twarzy
  const bezPochodnych = (r) => { const { age, heat, feniks, life, ...x } = r; return x; };
  const { feniks: _f, ...sumy } = widok.estate.totals;
  const { feniks: _g, ...sumySame } = sama.estate.totals || {};
  assert.deepEqual({ ...widok, repos: widok.repos.map(bezPochodnych), estate: { ...widok.estate, totals: sumy, zrodla } },
    JSON.parse(JSON.stringify({ ...sama, repos: sama.repos.map(bezPochodnych), estate: { ...sama.estate, totals: sumySame } })));
  const jv = widok.repos.find((x) => x.name === 'JV-Web');
  const wiek = (widok.estate.generated_ts - jv.last_ts) / 86400;
  assert.ok(Math.abs(jv.age - wiek) < 0.02, `wiek od chwili złożenia: ${jv.age} ~ ${wiek}`);
  assert.equal(jv.heat, wiek <= 1 ? 5 : 4);
  assert.equal(jv.life, 'żywe');
  assert.equal(jv.feniks, true);
  assert.equal(widok.estate.totals.feniks, widok.repos.filter((x) => x.feniks).length);
  assert.equal(pola.repo.life.dom, 2, 'życie liczy dom');
  assert.equal(zlozone, 'dom');
  assert.match(odcisk, /^[0-9a-f]{16}$/);
  assert.equal(odcisk, o.odcisk);
  assert.equal(sprawdzone, null, 'dom bez rzutu oka nie udaje, że coś sprawdził');
  assert.equal(pola.repo.readme, undefined, 'pole, którego nie ma w żadnym repozytorium, nie udaje pochodzenia');
  assert.equal(pola.repo.commits.plik, 2, 'commity z pliku, dopóki dom ich sam nie policzy');
  assert.equal(pola.repo.state.plik, 1);
  assert.equal(pola.calosc.laws.skad, 'plik');
  assert.equal(akt, s.ostatniNr());
  assert.deepEqual(Object.keys(idy).sort(), ['Gloopipelago', 'JV-Web']);
  assert.equal(idy['JV-Web'], repo.find((x) => x.cechy.nazwa === 'JV-Web').id);
  assert.equal(widok.repos.find((x) => x.name === 'JV-Web').state.sha, '0d19a54f80af3a8e7212fc4246cd767fa5ec4820', 'pola, których Miejsce nie niesie, idą z pliku w domu');
  assert.deepEqual(widok.laws, stan.plik.laws, 'wiedza całości też');

  // ten sam plik w następnym obejściu: bez nowego zapisu; inny czas (także STARSZY: cofnięcie starej) to nowy zapis
  const przed = r.meta(KLUCZ_PLIKU);
  assert.equal(zapamietajPlik(r, { napis: '{"inny":1}', zebrane: '2026-12-08T04:30:00.000Z' }), false, 'ten sam czas: bez zapisu');
  assert.equal(r.meta(KLUCZ_PLIKU), przed);
  const cofniety = JSON.stringify(plikFaktow('2026-12-07T04:30+00:00', 1999));
  assert.equal(zapamietajPlik(r, { napis: cofniety, zebrane: '2026-12-07T04:30:00.000Z' }), true, 'starszy (cofnięty w starej) też dochodzi do domu');
  assert.equal(JSON.parse(dane.odpowiedz(r, s).tekst).repos.find((x) => x.name === 'JV-Web').commits, 2024, 'większa z liczb pliku i Miejsca, jak w twarzy');

  // nowszy plik: dom go bierze, a dokument dla twarzy składa się od nowa (pamięć instancji nie trzyma starego)
  stan.plik = plikFaktow('2026-12-08T07:30+00:00', 2030);
  assert.equal((await obejdz(s, { fetchFn: siec(stan), owner: WLAS, biblioteka: BIBLIOTEKA, teraz: Date.UTC(2026, 11, 8, 13) })).ok, true);
  assert.equal(r.meta(KLUCZ_PLIKU_CZAS), '2026-12-08T07:30:00.000Z');
  const nowy = JSON.parse(dane.odpowiedz(r, s).tekst);
  assert.equal(nowy.repos.find((x) => x.name === 'JV-Web').commits, 2030);
  assert.equal(nowy.estate.generated, '2026-12-08T07:30+00:00');
});

test('JD2. dokument liczy się raz na chwilę domu, a zmiana w domu (nowy akt) daje nowy dokument', async () => {
  const { r, s } = await swiat();
  zapamietajPlik(r, { napis: JSON.stringify(plikFaktow('2026-12-08T04:30+00:00')), zebrane: '2026-12-08T04:30:00.000Z' });
  const dane = new DaneJaskini();
  const a = dane.odpowiedz(r, s);
  const b = dane.odpowiedz(r, s);
  assert.equal(a.tekst, b.tekst);
  assert.equal(a.znak, b.znak);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  r.ustawMeta('cokolwiek', '1');
  // akt zmienia się tylko ruchem w środowisku; bez niego dokument zostaje
  assert.equal(dane.odpowiedz(r, s).znak, a.znak);
});

test('JD3. trasa domu: gość bez klucza czyta dane Jaskini po obejściu obserwatora; przedtem 503 z powodem', async () => {
  const ctx = { storage: { sql: sqlZNode() } };
  const obiekt = new Miejsce(ctx, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', OBSERWATOR_WLASCICIEL: WLAS, OBSERWATOR_BIBLIOTEKA: BIBLIOTEKA });
  const zad = () => new Request('https://jaskinia.przyklad.test' + ADRES_JASKINI, { headers: { 'x-kto': '', 'x-origin': 'https://jaskinia.przyklad.test' } });
  const pierwsze = await obiekt.fetch(zad());
  assert.equal(pierwsze.status, 503);
  assert.match((await pierwsze.json()).blad, /obserwator/);

  const stan = { plik: plikFaktow('2026-12-08T04:30+00:00'), plikow: 0 };
  const oryginal = globalThis.fetch;
  globalThis.fetch = siec(stan);
  try { await obiekt.alarm(); } finally { globalThis.fetch = oryginal; }
  assert.equal(stan.plikow, 1);

  const odp = await obiekt.fetch(zad());
  assert.equal(odp.status, 200);
  assert.match(odp.headers.get('content-type'), /application\/json/);
  assert.ok(odp.headers.get('x-koszt'), 'koszt w nagłówku jak przy każdej trasie domu');
  const d = await odp.json();
  assert.deepEqual(d.repos.map((x) => x.name).sort(), ['Gloopipelago', 'JV-Web']);
  assert.equal(d.estate.zrodla.zlozone, 'dom');
  assert.ok(d.estate.zrodla.repo_id['JV-Web']);
});

test('JD4. zlozWidok pomija rzeczy odłożone i bierze większą z dwóch liczb commitów, jak twarz', () => {
  const plik = plikFaktow('2026-12-08T04:30+00:00', 2024);
  const rzeczy = [
    { id: 'r1', rodzaj: 'repo/1', cechy: { nazwa: 'JV-Web', commity: 2031, aktywnosc: { dni: { '2026-12-08': 7 } } } },
    { id: 'r2', rodzaj: 'repo/1', odlozone: true, cechy: { nazwa: 'Gloopipelago', commity: 999 } },
  ];
  const w = zlozWidok(plik, rzeczy, { akt: 12 });
  assert.equal(w.repos.find((x) => x.name === 'JV-Web').commits, 2031);
  assert.equal(w.repos.find((x) => x.name === 'JV-Web').days['2026-12-08'], 7);
  assert.equal(w.repos.find((x) => x.name === 'Gloopipelago').commits, 10, 'odłożona rzecz nie zmienia liczb');
  assert.deepEqual(w.estate.zrodla.repo_id, { 'JV-Web': 'r1' });
  assert.equal(w.estate.zrodla.akt, 12);
});

test('JD5. wywóz Miejsca nie niesie meta pochodnej (lustro pliku, stan liczenia): przeprowadzka nie łamie się na jej rozmiarze', async () => {
  const { r, s } = await swiat();
  zapamietajPlik(r, { napis: JSON.stringify(plikFaktow('2026-12-08T04:30+00:00')), zebrane: '2026-12-08T04:30:00.000Z' });
  r.ustawMeta('pochodne:commity:v2:jv-web', 'x'.repeat(10000));
  const e = r.eksport();
  assert.ok(!e.meta.some((m) => m.klucz.startsWith('pochodne:')), 'żadnego wpisu pochodnego w wywozie');
  assert.ok(e.meta.every((m) => m.wartosc.length <= 4000), 'wszystko, co wychodzi, wwóz przyjmie');
  assert.ok(e.jak_odbudowac.some((z) => z.includes('pochodne:')), 'wywóz mówi czytelnikowi, czego w nim nie ma i dlaczego');
  void s;
});

test('JD6. zły wpis w pliku (null w repos) odpada przy składaniu: trasa oddaje dokument, a nie wyjątek', async () => {
  const { r, s } = await swiat();
  const plik = plikFaktow('2026-12-08T04:30+00:00');
  plik.repos.push(null);
  zapamietajPlik(r, { napis: JSON.stringify(plik), zebrane: '2026-12-08T04:30:00.000Z' });
  const o = new DaneJaskini().odpowiedz(r, s);
  assert.equal(o.status, 200);
  assert.deepEqual(JSON.parse(o.tekst).repos.map((x) => x.name).sort(), ['Gloopipelago', 'JV-Web']);
});
