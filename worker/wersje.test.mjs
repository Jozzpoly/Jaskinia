// Sprawdziany wersji do zagrania (N5, 11 XII 2026). Sieć jest podstawiona: żadne żądanie nie wychodzi do internetu.
// Zapisy liczymy na poziomie bazy (każde INSERT, UPDATE, DELETE z liczbą zmienionych wierszy), bo node:sqlite nie podaje
// rowsWritten jak Cloudflare; „zero zapisów” znaczy tu: zero zapytań piszących poza jednym wierszem meta bramki.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Rdzen } from './miejsce.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { przebiegWersji, poraNaWersje, czytajStan, wersjeDlaTwarzy, wydanieZOpisu, KLUCZ_STANU, OKRES_MS, RODZAJ_WERSJI } from './wersje.mjs';
import { DaneJaskini, zapamietajPlik } from './jaskinia-dane.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { skrot } from './miejsce.mjs';
import worker from './index.mjs';

const T0 = Date.UTC(2026, 11, 11, 12, 0, 0);
const GODZ = 60 * 60 * 1000;
const PELNA = 'jozzpoly/jv-box3d-web-experiment';
const sha = (n) => (n.toString(16).padStart(2, '0')).repeat(20);
const ADRES = (c) => `https://jozzpoly.github.io/JV-Box3D-Web-experiment/__experiments__/jaskinia-okno/by-sha/${c}/`;

// sql jak w Durable Object, który pamięta, co pisał
function sqlLiczacy() {
  const db = new DatabaseSync(':memory:');
  const zapisy = [];
  let licz = false;
  let nr = 0;
  return {
    db, zapisy,
    start() { zapisy.length = 0; licz = true; },
    stop() { licz = false; },
    exec(q, ...p) {
      if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(q)) {
        const w = db.prepare(q).run(...p);
        if (licz) zapisy.push({ q: q.replace(/\s+/g, ' ').trim().slice(0, 80), n: Number(w.changes) });
        return { toArray: () => [] };
      }
      const rows = p.length || /^\s*(SELECT|PRAGMA|WITH)/i.test(q) ? db.prepare(q).all(...p) : (db.exec(q), []);
      return { toArray: () => rows };
    },
    transakcja(fn) {
      const n = 'tr' + ++nr;
      db.exec(`SAVEPOINT ${n}`);
      try { const w = fn(); db.exec(`RELEASE ${n}`); return w; } catch (e) { db.exec(`ROLLBACK TO ${n}`); db.exec(`RELEASE ${n}`); throw e; }
    },
  };
}

async function swiat({ zRepo = true } = {}) {
  let t = T0 - 3 * GODZ;
  const sql = sqlLiczacy();
  const r = new Rdzen(sql, { teraz: () => (t += 1000), transakcja: (fn) => sql.transakcja(fn) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  let repoId = null;
  if (zRepo) {
    const w = await s.ruch('obserwator', { op: 'obs-repo-jv-web', co: 'poloz', rodzaj: 'repo/1', obszar: r.meta('obszar_fakty'), cechy: {
      pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment',
      strona: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/', domyslna_nazwa: 'main', stan_na: '2026-12-11T09:00:00Z' } });
    assert.ok(w.ok, JSON.stringify(w));
    repoId = w.rzecz;
  }
  return { r, s, sql, repoId };
}

// Podstawiony internet: wskaźnik, adresy wersji i historia wskaźnika. `martwe` to commity, których adres odpowiada 404.
function siec({ commity, martwe = [], wskaznik = null, historia = null, bladSieci = [] } = {}) {
  const g = { zapytania: [], commity, martwe: new Set(martwe), wskaznik, historia, bladSieci: new Set(bladSieci) };
  g.fetchFn = async (url, o = {}) => {
    const u = new URL(url);
    g.zapytania.push(`${o.method || 'GET'} ${u.hostname}${u.pathname}`);
    if (u.hostname === 'raw.githubusercontent.com') {
      if (g.wskaznik === 'siec') throw new Error('gniazdo zerwane');
      if (typeof g.wskaznik === 'number') return new Response('nie ma', { status: g.wskaznik });
      if (typeof g.wskaznik === 'string') return new Response(g.wskaznik, { status: 200 });
      return new Response(JSON.stringify({ schema: 'JV_OWNER_JASKINIA_WINDOW_POINTER_V1', sourceCommit: g.commity[0], history: g.commity.slice(1) }), { status: 200 });
    }
    if (u.hostname === 'jozzpoly.github.io') {
      const c = /by-sha\/([0-9a-f]{40})\//.exec(u.pathname)?.[1];
      if (g.bladSieci.has(c)) throw new Error('przekroczony czas');
      return new Response(null, { status: g.martwe.has(c) ? 404 : 200 });
    }
    if (u.hostname === 'api.github.com') {
      assert.match(String(o.headers?.authorization || ''), /^Bearer /);
      return new Response(JSON.stringify(g.historia || []), { status: 200 });
    }
    throw new Error('sprawdzian: żądanie poza podstawionym internetem: ' + url);
  };
  return g;
}

const wersje = (s) => s.wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' });
const piszaceRzeczy = (sql) => sql.zapisy.filter((z) => !/^(INSERT|UPDATE) (INTO )?meta\b/i.test(z.q.replace(/^INSERT OR REPLACE/i, 'INSERT')) && !/meta \(klucz/i.test(z.q));

test('kształty: wersja/1 i zrodlo-wersji/1 są w ziarnach, a pierwsze źródło (JV Web) leży w obszarze Fakty', async () => {
  const { s, r } = await swiat();
  const k = s.ksztaltDla('wersja/1');
  assert.ok(k, 'kształt wersja/1');
  assert.deepEqual(k.klucz, ['projekt', 'commit']);
  for (const c of ['projekt', 'nazwa', 'adres', 'galaz', 'commit', 'kiedy', 'stan', 'sprawdzona', 'obraz', 'zrodlo']) assert.ok(k.cechy[c], 'cecha ' + c);
  assert.deepEqual(k.cechy.stan.wartosci, ['zywa', 'martwa', 'nieznany']);
  const z = s.wszystkie({ rodzaj: 'zrodlo-wersji/1' });
  assert.equal(z.length, 1);
  assert.equal(z[0].cechy.projekt, PELNA);
  assert.equal(z[0].cechy.format, 'jv-wskaznik/1');
  assert.equal(z[0].obszar, r.meta('obszar_fakty'));
  // kształt odrzuca stan spoza listy
  const zly = await s.ruch('obserwator', { op: 'zly-stan-wersji', co: 'poloz', rodzaj: 'wersja/1', obszar: r.meta('obszar_fakty'), cechy: { projekt: z[0].id, nazwa: 'x', adres: 'https://a.example/', commit: sha(1), stan: 'umarla' } });
  assert.equal(zly.ok, false);
});

test('pierwszy przebieg: dziewięć wersji z wskaźnika, każda raz, z HEAD; drugi przebieg bez zmian nie pisze żadnej rzeczy', async () => {
  const { s, sql, r, repoId } = await swiat();
  const C = Array.from({ length: 9 }, (_, i) => sha(i + 1));
  const g = siec({ commity: C });
  sql.start();
  const w1 = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  sql.stop();
  assert.equal(w1.ok, true, JSON.stringify(w1.luki));
  assert.equal(w1.nowe, 9);
  assert.equal(w1.sprawdzone_head, 9);
  assert.equal(w1.zadan, 10); // wskaźnik i dziewięć HEAD, bez klucza nie ma pytania o historię
  const W = wersje(s);
  assert.equal(W.length, 9);
  assert.ok(W.every((x) => x.cechy.projekt === repoId && x.cechy.stan === 'zywa' && x.cechy.adres === ADRES(x.cechy.commit)));
  assert.ok(W.every((x) => x.utworzyl === 'obserwator'));
  const pierwszy = { zapytan: sql.zapisy.length, wierszy: sql.zapisy.reduce((a, z) => a + z.n, 0) };
  console.log('POMIAR pierwszy przebieg (9 wersji): zapytań piszących', pierwszy.zapytan, 'zmienionych wierszy', pierwszy.wierszy);

  // drugi przebieg po bramce, wszystkie HEAD jeszcze świeże: zero zapisów rzeczy, jeden wiersz meta (bramka)
  const t2 = T0 + OKRES_MS;
  assert.equal(poraNaWersje(r, t2), true);
  assert.equal(poraNaWersje(r, t2 - 1000), false);
  sql.start();
  const w2 = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: t2 });
  sql.stop();
  assert.equal(w2.ok, true);
  assert.equal(w2.nowe + w2.zmienione, 0);
  assert.equal(w2.bez_zmian, 9);
  assert.equal(w2.sprawdzone_head, 0);
  assert.equal(w2.zadan, 1);
  assert.deepEqual(piszaceRzeczy(sql), [], 'przebieg bez zmian nie pisze rzeczy ani aktów');
  assert.equal(sql.zapisy.length, 1, 'jeden zapis: wiersz meta bramki ' + JSON.stringify(sql.zapisy));
  console.log('POMIAR przebieg bez zmian: zapytań piszących', sql.zapisy.length, JSON.stringify(sql.zapisy));
  assert.equal(wersje(s).length, 9);
});

test('klucz: ten sam commit dwa razy we wskaźniku i drugi przebieg nie robią drugiej wersji', async () => {
  const { s } = await swiat();
  const g = siec({ commity: [sha(1), sha(2), sha(1), sha(2).toUpperCase()] });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 2 * OKRES_MS });
  const W = wersje(s);
  assert.equal(W.length, 2);
  assert.equal(new Set(W.map((x) => x.cechy.commit)).size, 2);
  // ręką położona druga rzecz o tym samym kluczu nie powstaje obok
  const x = W[0];
  const drugi = await s.ruch('jozz', { op: 'reka-druga-wersja', co: 'poloz', rodzaj: 'wersja/1', obszar: x.obszar, cechy: { ...x.cechy, nazwa: 'kopia' } });
  assert.equal(wersje(s).length, 2, JSON.stringify(drugi).slice(0, 200));
});

test('nowa wersja: wydanie dokłada jedną rzecz na górze, reszta bez zmian', async () => {
  const { s, sql } = await swiat();
  const C = Array.from({ length: 9 }, (_, i) => sha(i + 1));
  const g = siec({ commity: C });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  g.commity = [sha(40), ...C.slice(0, 8)]; // wskaźnik trzyma 8 poprzednich: najstarsza wypada z pliku
  sql.start();
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + OKRES_MS });
  sql.stop();
  assert.equal(w.nowe, 1);
  assert.equal(w.zmienione, 0);
  assert.equal(w.sprawdzone_head, 1);
  const W = wersje(s);
  assert.equal(W.length, 10, 'wersja, której nie ma już we wskaźniku, zostaje');
  const mapa = wersjeDlaTwarzy(W);
  const lista = [...mapa.values()][0];
  assert.equal(lista[0].commit, sha(40), 'najnowsza (zobaczona później) jest pierwsza');
  assert.equal(lista[1].commit, sha(1));
  assert.equal(lista[9].commit, sha(9));
  console.log('POMIAR przebieg z jedną nową wersją: zapytań piszących', sql.zapisy.length, 'zmienionych wierszy', sql.zapisy.reduce((a, z) => a + z.n, 0));
});

test('wersja martwa: 404 robi stan martwa z powodem, a powrót adresu robi ją żywą; błąd sieci niczego nie zmienia', async () => {
  const { s } = await swiat();
  const C = [sha(1), sha(2), sha(3)];
  const g = siec({ commity: C, martwe: [sha(2)] });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  const po = (c) => wersje(s).find((x) => x.cechy.commit === c).cechy;
  assert.equal(po(sha(2)).stan, 'martwa');
  assert.match(po(sha(2)).powod, /404/);
  assert.equal(po(sha(1)).stan, 'zywa');
  // dzień później sha(3) ma błąd sieci, sha(2) wraca
  g.martwe = new Set(); g.bladSieci = new Set([sha(3)]);
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 25 * GODZ });
  assert.equal(po(sha(2)).stan, 'zywa');
  assert.equal(po(sha(2)).powod, undefined);
  assert.equal(po(sha(3)).stan, 'zywa', 'błąd sieci to nie śmierć');
  assert.ok(w.luki.some((l) => /HEAD/.test(l.blad)));
  // HEAD najwyżej raz na dobę: przebieg sześć godzin później nie pyta adresów, które sprawdzono przed chwilą
  const g2 = siec({ commity: C });
  await przebiegWersji(s, { fetchFn: g2.fetchFn, teraz: T0 + 31 * GODZ });
  assert.equal(g2.zapytania.filter((z) => z.startsWith('HEAD')).length, 1, 'tylko sha(3), którego HEAD się nie udał: ' + g2.zapytania.join(', '));
});

test('sufit zapisów: przebieg przestaje pisać po sufit ruchach, a reszta przychodzi w następnym', async () => {
  const { s } = await swiat();
  const C = Array.from({ length: 12 }, (_, i) => sha(i + 1));
  const g = siec({ commity: C });
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0, sufitRuchow: 5, najwiecejHead: 12 });
  assert.equal(w.nowe, 5);
  assert.equal(w.sufit, true);
  assert.equal(wersje(s).length, 5);
  const w2 = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + OKRES_MS, sufitRuchow: 5 });
  assert.equal(w2.nowe, 5);
  // sufit wierszy (gdy Miejsce je liczy): licznik, który już przekroczył próg, nie pozwala na żaden ruch
  const licznik = { czytane: 0, zapisane: 0 };
  const sl = { get czytane() { return 0; }, get zapisane() { return licznik.zapisane; } };
  const s3 = (await swiat()).s;
  const z = siec({ commity: C });
  // podstawiona funkcja podbija licznik przy pierwszym HEAD tak, jakby każdy zapis kosztował 400 wierszy
  const w3 = await przebiegWersji(s3, { fetchFn: async (u, o) => { licznik.zapisane += 400; return z.fetchFn(u, o); }, teraz: T0, licznik: sl, sufitWierszy: 600 });
  assert.equal(w3.nowe, 0);
  assert.equal(w3.sufit, true);
});

test('bramka czasu: stan w meta, poraNaWersje przed i po okresie, zepsuty stan to brak stanu', async () => {
  const { s, r } = await swiat();
  assert.equal(poraNaWersje(r, T0), true, 'pierwszy raz zawsze pora');
  await przebiegWersji(s, { fetchFn: siec({ commity: [sha(1)] }).fetchFn, teraz: T0 });
  assert.equal(czytajStan(r).ostatni, T0);
  assert.equal(poraNaWersje(r, T0 + OKRES_MS - 1), false);
  assert.equal(poraNaWersje(r, T0 + OKRES_MS), true);
  r.ustawMeta(KLUCZ_STANU, '{zepsute');
  assert.equal(poraNaWersje(r, T0 + 1), true);
});

test('zepsuty wskaźnik: dom nie pada i nie rusza tego, co ma', async () => {
  const { s } = await swiat();
  const C = [sha(1), sha(2)];
  const g = siec({ commity: C });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  const przed = JSON.stringify(wersje(s).map((x) => [x.id, x.wersja, x.cechy]));
  for (const [i, zly] of ['{nie json', 'siec', 500, JSON.stringify({ schema: 'cos innego' }), JSON.stringify({ schema: 'X_POINTER', sourceCommit: 'nie-sha' }), JSON.stringify(null)].entries()) {
    g.wskaznik = zly;
    const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 1000 + i });
    assert.equal(w.ok, false);
    assert.ok(w.luki.some((l) => /wskaźnik/.test(l.blad)), JSON.stringify(w.luki));
    assert.equal(w.nowe + w.zmienione, 0);
  }
  assert.equal(JSON.stringify(wersje(s).map((x) => [x.id, x.wersja, x.cechy])), przed);
  // pusta historia we wskaźniku (sam sourceCommit) też niczego nie odkłada
  g.wskaznik = null; g.commity = [sha(3)];
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 7 * GODZ });
  assert.equal(wersje(s).filter((x) => !x.odlozone).length, 3);
});

test('bez repozytorium w domu przebieg czeka (luka), nie zgaduje projektu', async () => {
  const { s } = await swiat({ zRepo: false });
  const w = await przebiegWersji(s, { fetchFn: siec({ commity: [sha(1)] }).fetchFn, teraz: T0 });
  assert.equal(w.nowe, 0);
  assert.ok(w.luki.some((l) => /nie zna jeszcze repozytorium/.test(l.blad)));
});

test('z kluczem: nazwy i chwile wydań z historii wskaźnika, raz; klucz nie trafia do luk', async () => {
  const { s } = await swiat();
  const C = [sha(1), sha(2)];
  const historia = [
    { commit: { message: `preview: Jaskinia window experiment at ${sha(1).slice(0, 7)} (a run carries the conditions it ran with), x kept\n\nAgent: ktoś`, committer: { date: '2026-11-25T00:32:08Z' } } },
    { commit: { message: `preview: Jaskinia window experiment at ${sha(2).slice(0, 7)} (first read quiet), earlier versions kept`, committer: { date: '2026-11-21T13:39:18Z' } } },
  ];
  const g = siec({ commity: C, historia });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0, token: 'ghp_sprawdzian_123' });
  const W = wersje(s);
  const c1 = W.find((x) => x.cechy.commit === sha(1)).cechy;
  assert.equal(c1.nazwa, 'a run carries the conditions it ran with');
  assert.equal(c1.kiedy, '2026-11-25T00:32:08Z');
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com')).length, 1);
  // drugi przebieg: wszystko ma nazwę i chwilę, więc nie pyta o historię
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + OKRES_MS, token: 'ghp_sprawdzian_123' });
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com')).length, 1);
  // wersja, której historia nie nazywa (pierwsze wydanie bez „at <commit>”), nie każe pytać co przebieg: najwyżej raz na dobę
  g.commity = [sha(1), sha(2), sha(3)];
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 2 * OKRES_MS, token: 'ghp_sprawdzian_123' });
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com')).length, 2, 'nowa wersja: pyta');
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 3 * OKRES_MS, token: 'ghp_sprawdzian_123' });
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com')).length, 2, 'bez nowej, przed upływem doby: nie pyta');
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 2 * OKRES_MS + 25 * GODZ, token: 'ghp_sprawdzian_123' });
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com')).length, 3, 'po dobie: pyta raz');
  assert.ok(!JSON.stringify(wersje(s).map((x) => x.cechy)).includes('ghp_sprawdzian'));
  assert.deepEqual(wydanieZOpisu('preview: earlier Jaskinia window versions stay playable'), null);
});

test('dokument twarzy: repozytorium dostaje wersje od najnowszej; gość czyta je bez klucza', async () => {
  const { s, r } = await swiat();
  const C = [sha(1), sha(2), sha(3)];
  await przebiegWersji(s, { fetchFn: siec({ commity: C, martwe: [sha(3)] }).fetchFn, teraz: T0 });
  const plik = { estate: { generated: '2026-12-11T08:00:00Z', generated_ts: Math.floor(Date.parse('2026-12-11T08:00:00Z') / 1000), totals: {}, coverage: {} }, families: [], repos: [{ name: 'JV-Box3D-Web-experiment', private: false, pages: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/' }] };
  zapamietajPlik(r, { napis: JSON.stringify(plik), zebrane: plik.estate.generated });
  const d = new DaneJaskini();
  const o = d.odpowiedz(r, s);
  assert.equal(o.status, 200, o.blad);
  const dane = JSON.parse(o.tekst);
  const jv = dane.repos.find((x) => x.name === 'JV-Box3D-Web-experiment');
  assert.equal(jv.wersje.length, 3);
  assert.deepEqual(jv.wersje.map((v) => v.commit), C);
  assert.equal(jv.wersje[2].stan, 'martwa');
  assert.ok(dane.estate.zrodla.pola.repo.wersje, 'pochodzenie pola wersje');
  assert.equal(s.dla(null).wszystkie({ rodzaj: 'wersja/1' }).length, 3, 'gość widzi wersje');
});

test('dom: alarm z WERSJE=tak kładzie wersje zamiast obejścia faktów i wraca po minucie; gość je czyta, a zapisać nic nie może', async () => {
  const kv = new Map();
  let alarm = null;
  const ctx = { storage: { sql: sqlZNode(), put: async (k, v) => { kv.set(k, v); }, get: async (k) => kv.get(k), delete: async (k) => { kv.delete(k); }, getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t; } } };
  const zmienne = { WLASCICIEL: 'jozz', KLUCZE: JSON.stringify({ jozz: await skrot('klucz-wlasciciela-sprawdzian-wersji') }), OBSERWATOR: 'tak', WERSJE: 'tak' };
  const obiekt = new Miejsce(ctx, zmienne);
  const env = { ...zmienne, MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => obiekt.fetch(z) }) }, ASSETS: { fetch: async () => new Response('zasób', { status: 200 }) } };
  const we = async (sciezka, { cialo } = {}) => {
    const o = await worker.fetch(new Request('https://jaskinia.przyklad.test' + sciezka, { method: cialo ? 'POST' : 'GET', headers: cialo ? { 'content-type': 'application/json' } : {}, body: cialo ? JSON.stringify(cialo) : undefined }), env);
    return { status: o.status, tekst: await o.text() };
  };
  await we('/api/srodowisko/opis');
  const r0 = await obiekt.srod.ruch('obserwator', { op: 'obs-repo-jv-web-dom', co: 'poloz', rodzaj: 'repo/1', obszar: obiekt.rdzen.meta('obszar_fakty'), cechy: { pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  assert.ok(r0.ok);
  const plik = { estate: { generated: '2026-12-11T08:00:00Z', generated_ts: 1797000000, totals: {}, coverage: {} }, families: [], repos: [{ name: 'JV-Box3D-Web-experiment', private: false, pages: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/' }] };
  zapamietajPlik(obiekt.rdzen, { napis: JSON.stringify(plik), zebrane: plik.estate.generated });
  const g = siec({ commity: [sha(1), sha(2)] });
  const zwykly = globalThis.fetch;
  globalThis.fetch = g.fetchFn;
  const t0 = Date.now();
  try { await obiekt.alarm(); } finally { globalThis.fetch = zwykly; }
  assert.equal(g.zapytania.filter((z) => z.includes('api.github.com/users')).length, 0, 'obejście faktów nie szło w tym obudzeniu');
  assert.equal(obiekt.srod.wszystkie({ rodzaj: 'wersja/1' }).length, 2);
  assert.ok(alarm && alarm - t0 <= 61 * 1000, 'następne obudzenie po minucie');
  // drugie obudzenie przed upływem okresu nie dotyka wskaźnika
  globalThis.fetch = g.fetchFn;
  const ile = g.zapytania.length;
  try { await obiekt.alarm(); } catch { /* obejście faktów bez sieci: nieważne tutaj */ } finally { globalThis.fetch = zwykly; }
  assert.equal(g.zapytania.slice(ile).filter((z) => z.includes('raw.githubusercontent.com')).length, 0);
  // gość: dokument Jaskini z wersjami, bez klucza
  const d = await we('/api/srodowisko/jaskinia');
  assert.equal(d.status, 200, d.tekst.slice(0, 200));
  const jv = JSON.parse(d.tekst).repos.find((x) => x.name === 'JV-Box3D-Web-experiment');
  assert.equal(jv.wersje.length, 2);
  const przed = obiekt.srod.ostatniNr();
  const w = await we('/api/srodowisko/ruch', { cialo: { op: 'gosc-wersja-0001', co: 'poloz', rodzaj: 'wersja/1', cechy: { projekt: r0.rzecz, nazwa: 'gość', adres: 'https://a.example/', commit: sha(9), stan: 'zywa' } } });
  assert.equal(w.status, 401);
  assert.equal(obiekt.srod.ostatniNr(), przed);
});

test('dom bez WERSJE=tak: alarm nie czyta wskaźnika wcale', async () => {
  const ctx = { storage: { sql: sqlZNode(), setAlarm: async () => {}, getAlarm: async () => null } };
  const obiekt = new Miejsce(ctx, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak' });
  const zap = [];
  const zwykly = globalThis.fetch;
  globalThis.fetch = async (u) => { zap.push(String(u)); return new Response('[]', { status: 403 }); };
  try { await obiekt.alarm(); } finally { globalThis.fetch = zwykly; }
  assert.equal(zap.filter((u) => u.includes('raw.githubusercontent.com') || u.includes('by-sha')).length, 0);
});
