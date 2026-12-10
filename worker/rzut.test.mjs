// Żywy dom (A1, 10 XII 2026): rzut oka co kilka minut, pełne obejście po pushu albo co pół godziny, chwila potwierdzenia
// z GitHuba w dokumencie Jaskini i dzwonek do każdego otwartego połączenia, także gościa. Sieć podstawiona: nic nie wychodzi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sqlZNode } from './sql-node.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { rzutOka, roznica, czytajPchniecia, KLUCZ_PCHNIEC } from './rzut.mjs';
import { KLUCZ_PLIKU, KLUCZ_PLIKU_CZAS, KLUCZ_SPRAWDZONE, ADRES_JASKINI } from './jaskinia-dane.mjs';

const WLAS = 'Jozzpoly';
const MINUTA = 60 * 1000;
const TOKEN = 'ghp_rzut_1234567890';

// Podstawiony GitHub, który zna tylko zapytanie rzutu oka. `pchniecia` da się zmieniać między obudzeniami.
function github(stan = {}) {
  const g = { pchniecia: { 'JV-Web': '2026-12-10T01:00:00Z', Gloopipelago: '2026-12-01T00:00:00Z' }, tryb: null, zapytan: 0, ...stan };
  g.fetchFn = async (url, opcje = {}) => {
    if (String(url) !== 'https://api.github.com/graphql') throw new Error('sprawdzian: nieznany adres ' + url);
    g.zapytan++;
    assert.equal(opcje.headers.authorization, 'Bearer ' + TOKEN);
    const cialo = JSON.parse(opcje.body);
    assert.match(cialo.query, /pushedAt/);
    assert.equal(cialo.variables.o, WLAS);
    if (g.tryb === 'limit') return new Response(JSON.stringify({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }), { headers: { 'content-type': 'application/json' } });
    if (g.tryb === 'siec') throw new Error('gniazdo zerwane z ' + TOKEN);
    const nodes = Object.entries(g.pchniecia).map(([name, pushedAt]) => ({ name, pushedAt }));
    return new Response(JSON.stringify({ data: { user: { repositories: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } } } }), { headers: { 'content-type': 'application/json' } });
  };
  return g;
}

test('RZ1. rzut oka: różnica map pushów, zły zapis w domu to pusta mapa, błąd GitHuba niczego nie ogłasza i nie niesie tokenu', async () => {
  assert.deepEqual(roznica({ a: '1', b: '2' }, { a: '1', b: '3', c: '4' }), ['b', 'c']);
  assert.deepEqual(roznica({ a: '1', z: '9' }, { a: '1' }), ['z'], 'zniknięte repozytorium to też zmiana');
  assert.deepEqual(czytajPchniecia('nie json'), {});
  assert.deepEqual(czytajPchniecia(JSON.stringify({ 'zła nazwa': 'x', ok: '2026-12-10T00:00:00Z', liczba: 5 })), { ok: '2026-12-10T00:00:00Z' });

  const g = github();
  const pierwszy = await rzutOka({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, czytaj: () => null });
  assert.equal(pierwszy.ok, true);
  assert.deepEqual(pierwszy.zmiany, ['Gloopipelago', 'JV-Web'], 'bez zapisanej mapy wszystko jest nowe');
  const zapis = { [KLUCZ_PCHNIEC]: JSON.stringify(pierwszy.mapa) };
  const drugi = await rzutOka({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, czytaj: (k) => zapis[k] });
  assert.deepEqual(drugi.zmiany, [], 'nic nie wypchnięto: bez zmian');
  g.pchniecia['JV-Web'] = '2026-12-10T03:30:00Z';
  assert.deepEqual((await rzutOka({ fetchFn: g.fetchFn, token: TOKEN, owner: WLAS, czytaj: (k) => zapis[k] })).zmiany, ['JV-Web']);

  assert.equal((await rzutOka({ fetchFn: g.fetchFn, token: null, owner: WLAS })).ok, false, 'bez tokenu nie ma rzutu oka');
  for (const tryb of ['limit', 'siec']) {
    const zly = github({ tryb });
    const w = await rzutOka({ fetchFn: zly.fetchFn, token: TOKEN, owner: WLAS });
    assert.equal(w.ok, false, tryb);
    assert.ok(!JSON.stringify(w).includes(TOKEN), 'token nie trafia do błędu');
  }
});

// Miejsce pod „jego adresem” (bez PODGLAD) z tokenem i rytmem rzutu. Pełne obejście podstawione: liczy wywołania i oddaje
// wynik, jaki chce sprawdzian (pewny albo z luką). Zegar Miejsca podstawiony, żeby minuty mijały bez czekania.
function zywyDom({ env = {}, wynik = () => ({ ok: true, commity: { luki: [], w_toku: 0, nowe: 0 } }) } = {}) {
  const st = { alarm: null, ustawienia: [] };
  const ctx = { storage: { sql: sqlZNode(), getAlarm: async () => st.alarm, setAlarm: async (t) => { st.alarm = t; st.ustawienia.push(t - Date.now()); } } };
  const obiekt = new Miejsce(ctx, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', GITHUB_DANE_TOKEN: TOKEN, OBSERWATOR_WLASCICIEL: WLAS, OBSERWATOR_RZUT_MIN: '2', ...env });
  let teraz = Date.UTC(2026, 11, 10, 4, 0, 0);
  obiekt.rdzen.teraz = () => teraz;
  const pelne = [];
  obiekt._obejdz = async () => { pelne.push(teraz); return wynik(); };
  return { obiekt, st, pelne, minie: (min) => { teraz += min * MINUTA; }, teraz: () => teraz };
}
async function zGithubem(g, fn) {
  const oryginal = globalThis.fetch;
  globalThis.fetch = g.fetchFn;
  try { return await fn(); } finally { globalThis.fetch = oryginal; }
}
const ostatniAlarmMin = (st) => Math.round(st.ustawienia[st.ustawienia.length - 1] / MINUTA);

test('RZ2. żywy dom: rzut oka co 2 minuty, pełne obejście po pushu (najwyżej co 5 minut) i raz jeszcze po 5, potwierdzenie tylko po pełnym bez luk', async () => {
  const g = github();
  const d = zywyDom();
  await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 1, 'pierwsze obudzenie: pełne obejście (nic jeszcze nie wiadomo)');
  assert.equal(ostatniAlarmMin(d.st), 2, 'następny rzut za 2 minuty');
  assert.deepEqual(JSON.parse(d.obiekt.rdzen.meta(KLUCZ_PCHNIEC)), g.pchniecia, 'mapa pushów zapisana po udanym obejściu');
  assert.equal(d.obiekt.rdzen.meta(KLUCZ_SPRAWDZONE), new Date(d.teraz()).toISOString(), 'pełne obejście bez luk potwierdza stan');

  // cisza: same rzuty oka, każdy przesuwa chwilę potwierdzenia, żadnego pełnego obejścia
  for (let i = 0; i < 3; i++) { d.minie(2); await zGithubem(g, () => d.obiekt.alarm()); }
  assert.equal(d.pelne.length, 1, 'bez pushu nie ma pełnego obejścia');
  assert.equal(d.obiekt.rdzen.meta(KLUCZ_SPRAWDZONE), new Date(d.teraz()).toISOString(), 'rzut oka bez zmian potwierdza stan na tę chwilę');
  assert.equal(g.zapytan, 4, 'jedno zapytanie na obudzenie');

  // push: pełne obejście od razu (minęło 6 minut od poprzedniego), potem dogonienie po 5 minutach
  g.pchniecia['JV-Web'] = '2026-12-10T04:07:00Z';
  d.minie(2);
  await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 2, 'push wywołał pełne obejście');
  d.minie(2); await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 2, 'przed dogonieniem tylko rzut oka');
  d.minie(3); await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 3, 'dogonienie 5 minut po zmianie (CI kończy się chwilę po pushu)');
  d.minie(2); await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 3, 'dogonienie jest jedno, nie łańcuch');

  // seria pushów co minutę: pełne obejście najwyżej co 5 minut, a alarm czeka dokładnie do końca odstępu
  g.pchniecia['JV-Web'] = '2026-12-10T04:20:00Z';
  d.minie(1); await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 3, '3 minuty po poprzednim pełnym: zmiana czeka na odstęp');
  assert.equal(ostatniAlarmMin(d.st), 2, 'alarm przychodzi, gdy odstęp minie (nie później niż rzut)');
  d.minie(2); await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.pelne.length, 4, 'po odstępie zmiana dostaje swoje pełne obejście');

  // pół godziny ciszy: pełne obejście z samego zegara (PR-y i CI zmieniają się bez pushu)
  const przed = d.pelne.length;
  for (let i = 0; i < 18; i++) { d.minie(2); await zGithubem(g, () => d.obiekt.alarm()); }
  assert.equal(d.pelne.length, przed + 2, 'jedno dogonienie 5 minut po zmianie i jedno 30 minut po nim, w ciszy');
});

test('RZ3. luka w liczeniu commitów: brak potwierdzenia (pasek pokaże rosnący wiek), ale też brak pełnego obejścia co 5 minut przez całą dobę', async () => {
  const g = github();
  const d = zywyDom({ wynik: () => ({ ok: true, commity: { luki: [{ gdzie: 'commity', repo: 'JV-Web', blad: 'GitHub 502' }], w_toku: 0, nowe: 0 } }) });
  await zGithubem(g, () => d.obiekt.alarm());
  assert.equal(d.obiekt.rdzen.meta(KLUCZ_SPRAWDZONE), null, 'niepełne liczenie niczego nie potwierdza');
  for (let i = 0; i < 5; i++) { d.minie(2); await zGithubem(g, () => d.obiekt.alarm()); }
  assert.equal(d.pelne.length, 1, 'uparta luka nie budzi pełnego obejścia przy każdym rzucie');
  assert.equal(d.obiekt.rdzen.meta(KLUCZ_SPRAWDZONE), null, 'rzut oka nie potwierdza stanu, którego pełne obejście nie policzyło');

  // GitHub odmawia rzutu oka: nic się nie potwierdza, następny rzut i tak przychodzi
  const zly = github({ tryb: 'limit' });
  d.minie(2); await zGithubem(zly, () => d.obiekt.alarm());
  assert.equal(ostatniAlarmMin(d.st), 2);
});

test('RZ4. podgląd i dom bez rytmu w ustawieniach chodzą po staremu: co 30 minut, a po dobie ciszy zasypiają', async () => {
  const g = github();
  for (const env of [{ PODGLAD: 'tak' }, { OBSERWATOR_RZUT_MIN: '' }, { GITHUB_DANE_TOKEN: '' }]) {
    const d = zywyDom({ env });
    await zGithubem(g, () => d.obiekt.alarm());
    assert.equal(ostatniAlarmMin(d.st), 30, JSON.stringify(env));
    assert.equal(g.zapytan, 0, 'bez żywego domu nie ma rzutu oka');
  }
});

// Gniazdo do sprawdzianu: zbiera wysłane wiadomości.
function gniazdo() {
  const g = { wyslane: [], stan: null };
  g.send = (t) => g.wyslane.push(JSON.parse(t));
  g.serializeAttachment = (x) => { g.stan = x; };
  g.deserializeAttachment = () => g.stan;
  g.close = () => {};
  return g;
}

test('RZ5. dzwonek danych Jaskini: do każdego połączenia (także gościa bez klucza), tylko przy zmianie odcisku albo chwili potwierdzenia, bez numeru aktu', async () => {
  const g = github();
  const d = zywyDom();
  const plik = { estate: { generated: '2026-12-09T21:24+00:00', coverage: { expected: 1, collected: 1 }, totals: {} }, families: [], repos: [{ name: 'JV-Web', private: false, commits: 5, days: {}, branches: [] }], prolog: [], laws: [], dna: [], lessons: [], methods: [], cases: [], ledger: [], open: [] };
  d.obiekt.rdzen.ustawMeta(KLUCZ_PLIKU, JSON.stringify(plik));
  d.obiekt.rdzen.ustawMeta(KLUCZ_PLIKU_CZAS, '2026-12-09T21:24:00.000Z');
  const gosc = gniazdo();
  d.obiekt.ctx.getWebSockets = () => [gosc];
  await zGithubem(g, () => d.obiekt.alarm());
  const pierwszy = gosc.wyslane.filter((w) => w.t === 'jaskinia');
  assert.equal(pierwszy.length, 1, 'gość bez klucza dostaje dzwonek danych otwartych');
  assert.match(pierwszy[0].odcisk, /^[0-9a-f]{16}$/);
  assert.equal(pierwszy[0].sprawdzone, new Date(d.teraz()).toISOString());
  assert.equal('akt' in pierwszy[0], false, 'dzwonek nie mówi gościowi o ruchach w domu');
  assert.equal(gosc.wyslane.some((w) => w.t === 'akt'), false, 'numer aktu idzie tylko do połączeń z kluczem (jak dotąd)');

  // trasa oddaje ten sam odcisk w nagłówku i w treści, z chwilą potwierdzenia i chwilą danych z niej
  const odp = await d.obiekt.fetch(new Request('https://jaskinia.przyklad.test' + ADRES_JASKINI, { headers: { 'x-kto': '', 'x-origin': 'https://jaskinia.przyklad.test' } }));
  assert.equal(odp.status, 200);
  const dok = await odp.json();
  assert.equal(odp.headers.get('x-jaskinia-odcisk'), pierwszy[0].odcisk);
  assert.equal(dok.estate.zrodla.odcisk, pierwszy[0].odcisk);
  assert.equal(dok.estate.zrodla.sprawdzone, pierwszy[0].sprawdzone);
  assert.equal(dok.estate.generated_ts, Math.floor(d.teraz() / 1000), 'chwila danych to chwila potwierdzenia');
  assert.equal(typeof dok.estate.zrodla.akt, 'number');

  // rzut oka bez zmian: ten sam odcisk, nowa chwila potwierdzenia, jeden dzwonek; ruch w domu nie zmienia odcisku
  d.minie(2);
  await zGithubem(g, () => d.obiekt.alarm());
  const drugi = gosc.wyslane.filter((w) => w.t === 'jaskinia');
  assert.equal(drugi.length, 2);
  assert.equal(drugi[1].odcisk, pierwszy[0].odcisk, 'treść ta sama');
  assert.notEqual(drugi[1].sprawdzone, pierwszy[0].sprawdzone);
  // dwa dzwonki z tym samym stanem to jeden
  d.obiekt._dzwonekJaskini();
  assert.equal(gosc.wyslane.filter((w) => w.t === 'jaskinia').length, 2);
  // nowe połączenie dostaje stan od razu
  const nowy = gniazdo();
  d.obiekt._dzwonekJaskini(nowy);
  assert.deepEqual(nowy.wyslane, [drugi[1]]);
});
