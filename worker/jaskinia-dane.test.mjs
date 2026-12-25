// Dane twarzy Jaskini z domu (8 XII 2026, Opus Code): dom trzyma plik faktów i składa z niego oraz ze swoich rzeczy dokładnie
// ten dokument, który twarz do dziś składała sama (twarz/dane-starej.mjs, zlozDane). Sieć podstawiona: nic nie wychodzi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { obejdz, ZR_API, ZR_OBA, ZR_PLIK } from './obserwator.mjs';
import { ADRES_JASKINI, KLUCZ_PLIKU, KLUCZ_PLIKU_CZAS, DaneJaskini, zapamietajPlik, zlozWidok, ZRODLO_API } from './jaskinia-dane.mjs';
import { KLUCZ_GRAF_CZASY } from './graf.mjs';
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

// 25 XII 2026: dom padł o 0:20 na dobowej puli wierszy, a dokument składał się od nowa po każdym słowie w Rozmowie i co dwie minuty przy dzwonku
test('JD10. słowo i okno nie składają dokumentu od nowa, projekt tak; obudzony obiekt zna odcisk bez składania, a nowa wersja kodu mu nie ufa', async () => {
  const { r, s } = await swiat(); await s.zasiej(ziarna({ wlasciciel: 'jozz' })); zapamietajPlik(r, { napis: JSON.stringify(plikFaktow('2026-12-08T04:30+00:00')), zebrane: '2026-12-08T04:30:00.000Z' });
  let skladal = 0; const dla = s.dla.bind(s); s.dla = (k) => { const w = dla(k); return new Proxy(w, { get: (o, n) => (n === 'wszystkie' ? (f) => { if (f.rodzaj === 'repo/1') skladal++; return o.wszystkie(f); } : typeof o[n] === 'function' ? o[n].bind(o) : o[n]) }); };
  let nr = 0; const ruch = async (c) => { const w = await s.ruch('jozz', { op: 'jd10-ruch-' + ++nr, ...c }); assert.equal(w.ok, true, JSON.stringify(w)); return w; }, d = new DaneJaskini('kod-a'), a = d.odpowiedz(r, s); assert.equal(a.status, 200); assert.equal(skladal, 1);
  const p = await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Wyspa', opis: 'próba', rodzina: 'nowe' } }), b = d.odpowiedz(r, s); assert.equal(skladal, 2, 'projekt wchodzi do dokumentu'); assert.notEqual(b.odcisk, a.odcisk);
  await ruch({ co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'hej', dotyczy: [p.rzecz] } }); const c = d.odpowiedz(r, s); assert.equal(skladal, 2, 'słowo nie'); assert.equal(c.odcisk, b.odcisk); assert.notEqual(c.znak, b.znak); assert.equal(JSON.parse(c.tekst).estate.zrodla.akt, s.ostatniNr(), 'numer aktu dalej prawdziwy');
  const e = new DaneJaskini('kod-a').stan(r, s); assert.deepEqual([e.status, e.odcisk, skladal], [200, b.odcisk, 2], 'obiekt wstał z pustą pamięcią, a dzwonek zna odcisk'); assert.equal(new DaneJaskini('kod-b').stan(r, s).status, 200); assert.equal(skladal, 3, 'nowy kod może złożyć inny dokument');
  await ruch({ co: 'poloz', rzecz: p.rzecz, wersja: p.wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'Wyspa druga', opis: 'próba', rodzina: 'nowe' } }); const f = new DaneJaskini('kod-a').stan(r, s); assert.equal(skladal, 4); assert.notEqual(f.odcisk, b.odcisk, 'a po zmianie projektu składa i mówi nowy');
});

// Drugie spojrzenie Neona, 25 XII 2026: pytanie „co ruszyło się po akcie N” nie widzi rzeczy, która przestała być projektem, ani domu odbudowanego z kopii
test('JD11. projekt zamieniony w słowo znika gościowi od razu; dom po odbudowie z kopii składa dokument od nowa, także gdy numery aktów są niższe', async () => {
  const { r, s } = await swiat(); await s.zasiej(ziarna({ wlasciciel: 'jozz' })); zapamietajPlik(r, { napis: JSON.stringify(plikFaktow('2026-12-08T04:30+00:00')), zebrane: '2026-12-08T04:30:00.000Z' });
  let nr = 0; const ruch = async (c) => { const w = await s.ruch('jozz', { op: 'jd11-ruch-' + ++nr, ...c }); assert.equal(w.ok, true, JSON.stringify(w)); return w; }, d = new DaneJaskini('kod-a'), jest = (o) => o.tekst.includes('Wyspa Sekretna');
  const p = await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Wyspa Sekretna', opis: 'próba', rodzina: 'nowe' } }), inna = await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Druga', opis: 'próba', rodzina: 'nowe' } }); assert.equal(jest(d.odpowiedz(r, s)), true); const przed = d.stan(r, s).odcisk;
  await ruch({ co: 'poloz', rzecz: p.rzecz, wersja: p.wersja, rodzaj: 'slowo/1', cechy: { tresc: 'to już nie projekt', dotyczy: [inna.rzecz] } });
  assert.notEqual(new DaneJaskini('kod-a').stan(r, s).odcisk, przed, 'obudzony obiekt nie ufa staremu odciskowi'); assert.equal(jest(d.odpowiedz(r, s)), false, 'gość nie widzi projektu, którego nie ma');
  const pok = s.pokolenie(); s.przebuduj(); assert.notEqual(s.pokolenie(), pok); let skladal = 0; const dla = s.dla.bind(s); s.dla = (k) => { skladal++; return dla(k); }; d.akt = 100000; d.odpowiedz(r, s); assert.ok(skladal > 0, 'po wwozie dokument trzymany w pamięci nie przeżywa');
});

test('JD12. zapis pracy, której dokument nie pokazuje, każe go złożyć raz, a nie przy każdym następnym obudzeniu', async () => {
  const { r, s } = await swiat(); await s.zasiej(ziarna({ wlasciciel: 'jozz' })); zapamietajPlik(r, { napis: JSON.stringify(plikFaktow('2026-12-08T04:30+00:00')), zebrane: '2026-12-08T04:30:00.000Z' }); let nr = 0; const ruch = async (c) => { const w = await s.ruch('jozz', { op: 'jd12-ruch-' + ++nr, ...c }); assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  const kod = (await s.kod('jozz', '<p>x', { op: 'jd12-kod-1' })).zapis, g = (await ruch({ co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Edytor', opis: 'x', kod } })).rzecz, praca = (await ruch({ co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Szkic', gosc: g, stan: { a: 1 } } })).rzecz; new DaneJaskini('kod-a').odpowiedz(r, s);
  let zlozen = 0; const w0 = s.wszystkie.bind(s); s.wszystkie = (f) => { if (f.rodzaj === 'repo/1') zlozen++; return w0(f); }; await ruch({ co: 'poloz', rzecz: praca, wersja: 'dowolna', zmiany: { stan: { a: 2 } } }); for (let i = 0; i < 10; i++) new DaneJaskini('kod-a').stan(r, s); assert.ok(zlozen <= 1, `złożeń: ${zlozen} na 10 obudzeń`);
});

test('JD3. trasa domu: gość bez klucza czyta dane Jaskini po obejściu obserwatora; przedtem 503 z powodem', async () => {
  const ctx = { storage: { sql: sqlZNode() } };
  const env = { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', OBSERWATOR_WLASCICIEL: WLAS, OBSERWATOR_BIBLIOTEKA: BIBLIOTEKA };
  const obiekt = new Miejsce(ctx, env);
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
  // które wydanie to oddało: w nagłówku, nie w dokumencie, więc samo wydanie nie zmienia odcisku danych
  assert.equal(odp.headers.get('x-wdrozenie'), null, 'bez wiązania z wersją kodu nic nie mówi');
  const odcisk = odp.headers.get('x-jaskinia-odcisk');
  env.WERSJA_KODU = { id: '0123456789abcdef', tag: '', timestamp: '2026-12-17T05:00:00.000Z' };
  const poWydaniu = await obiekt.fetch(zad());
  assert.equal(poWydaniu.headers.get('x-wdrozenie'), '01234567 2026-12-17T05:00:00.000Z');
  assert.equal(poWydaniu.headers.get('x-jaskinia-odcisk'), odcisk);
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

// A1 grupa 1 (10 XII 2026): pola, które dom zna sam z GitHuba, idą do dokumentu z domu, a ich pochodzenie mówi lista pól.
const CHWILA = Date.UTC(2026, 11, 8, 12, 0, 0);
const zApi = (nazwa, cechy = {}) => ({ id: 'id-' + nazwa, rodzaj: 'repo/1', cechy: { pelna_nazwa: 'jozzpoly/' + nazwa.toLowerCase(), nazwa, adres: 'https://github.com/Jozzpoly/' + nazwa,
  zrodlo_faktow: ZR_OBA, stan_na: '2026-12-08T11:00:00.000Z', ...cechy } });
const plikZPustym = ({ bezGloopipelago = false } = {}) => {
  const p = plikFaktow('2026-12-08T04:30+00:00');
  // pola, które ma każde repozytorium pliku starej (tu: Gloopipelago, którego rzecz przyszła z samego pliku)
  Object.assign(p.repos[1], { url: 'https://github.com/Jozzpoly/Gloopipelago', desc: null, created: '2026-03-01T00:00:00Z', pushed: '2026-12-01T00:00:00Z',
    head_sha: 'feedbee1234567', empty: false, langs: [['Lua', 1]], ci: { runs: 2, def: { c: 'success', t: '2026-12-01T00:00:00Z', name: 'x', url: 'https://github.com/Jozzpoly/Gloopipelago/actions/runs/1' }, any: null },
    api: true, api_gaps: [], api_fetched: '2026-12-08T04:00:00Z', prs: { total: 3, open: 1, draft: 0, merged: 2, closed: 0, open_list: [] } });
  p.repos[0].langs = [['JavaScript', 0.701], ['HTML', 0.299]];
  p.repos[0].ci = { runs: 40, def: { c: 'success', t: '2026-12-07T10:00:00Z', name: 'stary', url: 'https://github.com/Jozzpoly/JV-Web/actions/runs/7' }, any: { c: 'success', t: '2026-12-07T10:00:00Z', br: 'main' } };
  p.repos[0].api = true; p.repos[0].api_gaps = []; p.repos[0].api_fetched = '2026-12-08T04:00:00Z'; p.repos[0].desc = 'stary opis'; p.repos[0].created = '2026-01-01T00:00:00Z'; p.repos[0].pushed = '2026-12-07T10:00:00Z';
  p.repos.push({ name: 'Puste', short: 'Puste', private: false, default: null, empty: true, commits: 0, days: {}, branches: [], langs: [], ci: { runs: 0, def: null, any: null }, prs: { total: 0, open: 0, draft: 0, merged: 0, closed: 0, open_list: [] }, api: true, api_gaps: [] });
  p.estate.totals = { ...p.estate.totals, prs: 8, prs_open: 2, prs_merged: 6, ci_runs: 42 };
  if (bezGloopipelago) p.repos = p.repos.filter((r) => r.name !== 'Gloopipelago');
  return p;
};
const rzeczyGrupy1 = () => [
  zApi('JV-Web', { opis: 'Pojazdy w przeglądarce', utworzone: '2026-01-02T03:04:05Z', ostatni_push: '2026-12-08T11:00:00Z', domyslna_nazwa: 'main', head_sha: '1234567',
    jezyki: [['JavaScript', 0.7], ['HTML', 0.3]], pr_liczby: { razem: 9, otwarte: 2, szkice: 1, scalone: 6, zamkniete: 1 },
    ci: { stan: 'failure', dzien: '2026-12-08T10:00:00Z', galaz: 'main', commit: '1234567', przeplyw: 'ci', adres: 'https://github.com/Jozzpoly/JV-Web/actions/runs/9' } }),
  // obejście z samego pliku (API nie odpowiadało) nadpisało tę rzecz wartościami z pliku: nic z niej nie jest z domu
  { id: 'id-Gloopipelago', rodzaj: 'repo/1', cechy: { pelna_nazwa: 'jozzpoly/gloopipelago', nazwa: 'Gloopipelago', adres: 'https://github.com/Jozzpoly/Gloopipelago', opis: 'z pliku', head_sha: '7654321', zrodlo_faktow: ZR_PLIK, stan_na: '2026-12-08T04:30:00.000Z' } },
  // puste repozytorium: API podaje gałąź domyślną „main”, GraphQL w pełnej odpowiedzi nie ma głowy, CI ani języków
  zApi('Puste', { domyslna_nazwa: 'main', utworzone: '2026-09-24T18:54:21Z', ostatni_push: '2026-09-24T18:54:21Z', zrodlo_faktow: ZR_API, pr_liczby: { razem: 0, otwarte: 0, szkice: 0, scalone: 0, zamkniete: 0 } }),
];

test('JD7. pola z GitHuba, które dom zna (lista API i GraphQL), idą z domu; potwierdzenie starsze niż 6 godzin i rzecz z samego pliku zostają plikiem', () => {
  assert.equal(ZRODLO_API, ZR_API, 'składanie rozpoznaje rzecz z API po tym samym początku, który pisze obserwator');
  const swieze = { 'jozzpoly/jv-web': CHWILA - 10 * 60000, 'jozzpoly/gloopipelago': CHWILA - 60000, 'jozzpoly/puste': CHWILA - 20 * 60000 };
  const w = zlozWidok(plikZPustym(), rzeczyGrupy1(), { graf: { czasy: swieze, teraz: CHWILA } });
  const jv = w.repos.find((x) => x.name === 'JV-Web');
  assert.equal(jv.desc, 'Pojazdy w przeglądarce');
  assert.equal(jv.created, '2026-01-02T03:04:05Z');
  assert.equal(jv.pushed, '2026-12-08T11:00:00Z');
  assert.equal(jv.head_sha, '1234567', 'głowa w siedmiu znakach, jak w całym domu');
  assert.equal(jv.empty, false);
  assert.deepEqual(jv.langs, [['JavaScript', 0.7], ['HTML', 0.3]]);
  assert.deepEqual(jv.ci, { runs: 40, any: { c: 'success', t: '2026-12-07T10:00:00Z', br: 'main' },
    def: { c: 'failure', t: '2026-12-08T10:00:00Z', name: 'ci', url: 'https://github.com/Jozzpoly/JV-Web/actions/runs/9', sha: '1234567' } }, 'CI gałęzi domyślnej z domu, liczba przebiegów jeszcze z pliku');
  assert.deepEqual({ ...jv.prs }, { total: 9, open: 2, draft: 1, merged: 6, closed: 1, first: '2026-11-04T00:13:18Z', open_list: [] }, 'liczby PR z domu bez względu na wiek rzeczy, lista otwartych jeszcze z pliku');
  assert.equal(jv.api, true);
  assert.deepEqual(jv.api_gaps, []);
  assert.equal(jv.api_fetched, '2026-12-08T11:50:00Z');
  // obejście z samego pliku: rzecz mówi „plik”, więc dokument zostaje przy pliku, choć potwierdzenie GraphQL jest świeże
  const gl = w.repos.find((x) => x.name === 'Gloopipelago');
  assert.equal(gl.desc, null, 'opis Gloopipelago zostaje taki, jaki jest w pliku (tu: brak)');
  assert.equal(gl.head_sha, 'feedbee1234567');
  assert.equal(gl.prs.total, 3);
  // puste repozytorium: bez gałęzi domyślnej, choć API podaje „main”
  const pu = w.repos.find((x) => x.name === 'Puste');
  assert.equal(pu.empty, true);
  assert.equal(pu.default, null);
  assert.equal(pu.head_sha, null);
  assert.deepEqual(pu.langs, []);
  assert.equal(pu.ci.def, null);
  // sumy PR całości liczone od nowa z repozytoriów (w pliku 8, 2, 6): JV-Web 9 z domu, Puste 0 z domu, Gloopipelago 3 z pliku
  assert.equal(w.estate.totals.prs, 12);
  assert.equal(w.estate.totals.prs_open, 3);
  assert.equal(w.estate.totals.prs_merged, 8);
  assert.equal(w.estate.totals.ci_runs, 42, 'przebiegi CI całości jeszcze z pliku');
  const P = w.estate.zrodla.pola;
  for (const p of ['name', 'url', 'private', 'desc', 'created', 'pushed']) assert.deepEqual([p, P.repo[p].dom, P.repo[p].plik], [p, 2, 1], `${p}: dwie rzeczy z API, jedna z samego pliku`);
  assert.deepEqual([P.repo.default.dom, P.repo.default.plik], [2, 1], 'gałąź domyślna pustego repozytorium (null) też jest wiedzą domu');
  for (const p of ['head_sha', 'empty', 'langs', 'ci.def', 'api', 'api_gaps', 'api_fetched', 'prs.liczby']) assert.deepEqual([p, P.repo[p].dom, P.repo[p].plik], [p, 2, 1], `${p}: GraphQL potwierdził dwa`);
  assert.deepEqual([P.repo['ci.runs'].dom, P.repo['ci.runs'].plik], [0, 3], 'liczba przebiegów CI jeszcze z pliku we wszystkich');
  assert.equal(P.calosc['estate.totals.prs'].skad, 'plik', 'liczby PR Gloopipelago są z pliku, więc suma nie jest w całości z domu');

  // potwierdzenie GraphQL sprzed ponad 6 godzin: głowa, języki, CI i PR wracają do pliku, lista API zostaje z domu
  const stare = { 'jozzpoly/jv-web': CHWILA - 7 * 3600000, 'jozzpoly/puste': CHWILA - 7 * 3600000 };
  const w2 = zlozWidok(plikZPustym(), rzeczyGrupy1(), { graf: { czasy: stare, teraz: CHWILA } });
  const jv2 = w2.repos.find((x) => x.name === 'JV-Web');
  assert.equal(jv2.desc, 'Pojazdy w przeglądarce', 'lista API nie zależy od GraphQL');
  assert.equal(jv2.head_sha, 'abcdef1234567', 'głowa z pliku');
  assert.deepEqual(jv2.langs, [['JavaScript', 0.701], ['HTML', 0.299]]);
  assert.equal(jv2.ci.def.name, 'stary');
  assert.equal(jv2.api_fetched, '2026-12-08T04:00:00Z');
  assert.equal(w2.estate.zrodla.pola.repo.head_sha.dom, 0);
  assert.equal(w2.estate.zrodla.pola.repo.desc.dom, 2);
  // puste repozytorium bez świeżego GraphQL: pustość z pliku, a z nią brak gałęzi domyślnej
  assert.equal(w2.repos.find((x) => x.name === 'Puste').default, null);
  assert.deepEqual([w2.estate.zrodla.pola.repo.default.dom, w2.estate.zrodla.pola.repo.default.plik], [1, 2], 'gałąź domyślna pustego idzie za pochodzeniem pustości');

  // bez meta obserwatora (twarz złożona przed pierwszym obejściem z tokenem) albo bez obiektu graf: nic z GraphQL
  const w3 = zlozWidok(plikZPustym(), rzeczyGrupy1(), { graf: { czasy: null, teraz: CHWILA } });
  assert.equal(w3.repos.find((x) => x.name === 'JV-Web').head_sha, 'abcdef1234567');
  const w4 = zlozWidok(plikZPustym(), rzeczyGrupy1());
  assert.equal(w4.repos.find((x) => x.name === 'JV-Web').desc, 'stary opis', 'bez obiektu graf składanie jest takie jak przed A1 grupa 1 (twarz u siebie)');
});

test('JD8. dom składa dokument z chwilami potwierdzeń GraphQL z meta obserwatora: wszystkie liczby PR z domu dają sumy PR z domu', () => {
  const meta = new Map([[KLUCZ_PLIKU_CZAS, '2026-12-08T04:30:00.000Z'], [KLUCZ_PLIKU, JSON.stringify(plikZPustym({ bezGloopipelago: true }))],
    [KLUCZ_GRAF_CZASY, JSON.stringify({ 'jozzpoly/jv-web': CHWILA - 60000, 'jozzpoly/puste': CHWILA - 60000 })]]);
  const rdzen = { meta: (k) => meta.get(k) ?? null, teraz: () => CHWILA };
  const rzeczy = rzeczyGrupy1().filter((x) => x.cechy.nazwa !== 'Gloopipelago');
  const srod = { ostatniNr: () => 7, dla: () => ({ wszystkie: () => rzeczy }) };
  const o = new DaneJaskini().odpowiedz(rdzen, srod);
  assert.equal(o.status, 200);
  const d = JSON.parse(o.tekst);
  assert.equal(d.repos.find((x) => x.name === 'JV-Web').head_sha, '1234567');
  assert.equal(d.estate.zrodla.pola.repo.head_sha.dom, 2);
  // bez Gloopipelago wszystkie liczby PR są z domu, więc i ich suma
  assert.equal(d.estate.zrodla.pola.calosc['estate.totals.prs'].skad, 'dom');
  assert.equal(d.estate.totals.prs, 9);
});

test('JD9. lista otwartych PR, pierwszy PR i zgłoszenia z pamięci domu (A1 grupa 2): nie stoi już obok liczb z domu stara lista z pliku', () => {
  const swieze = { 'jozzpoly/jv-web': CHWILA - 60000, 'jozzpoly/puste': CHWILA - 60000 };
  const pr = new Map([['jozzpoly/jv-web', { open_list: [{ n: 12, t: 'Nowy PR', draft: false, head: 'opus-code/x', upd: '2026-12-08T11:00:00Z', body: 'Po co' }], first: '2026-11-04T00:13:18Z', issues: [{ n: 3, t: 'Zgłoszenie' }] }]]);
  const plik = plikZPustym();
  plik.repos[0].prs.open_list = [{ n: 1, t: 'Stary z pliku', draft: false, head: 'x', upd: '2026-11-01T00:00:00Z', body: '' }];
  plik.repos[0].issues = [{ n: 1, t: 'stare' }];
  const w = zlozWidok(plik, rzeczyGrupy1(), { graf: { czasy: swieze, teraz: CHWILA, pr } });
  const jv = w.repos.find((x) => x.name === 'JV-Web');
  assert.deepEqual(jv.prs.open_list.map((p) => p.n), [12], 'lista z domu zastępuje listę z pliku');
  assert.equal(jv.prs.first, '2026-11-04T00:13:18Z');
  assert.deepEqual(jv.issues, [{ n: 3, t: 'Zgłoszenie' }]);
  assert.equal(jv.prs.open, 2, 'liczby PR dalej z domu');
  const P = w.estate.zrodla.pola.repo;
  assert.deepEqual([P['prs.open_list'].dom, P.issues.dom], [1, 1], 'tylko JV-Web ma listy w pamięci domu');
  // potwierdzenie GraphQL sprzed ponad 6 godzin: listy wracają do pliku razem z resztą faktów GraphQL
  const w2 = zlozWidok(plikZPustym(), rzeczyGrupy1(), { graf: { czasy: { 'jozzpoly/jv-web': CHWILA - 7 * 3600000 }, teraz: CHWILA, pr } });
  assert.deepEqual(w2.repos.find((x) => x.name === 'JV-Web').prs.open_list, []);
  assert.equal(w2.estate.zrodla.pola.repo['prs.open_list'].dom, 0);
});
