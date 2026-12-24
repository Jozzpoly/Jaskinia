// Sprawdziany wersji do zagrania (N5, 11 XII 2026). Sieć jest podstawiona: żadne żądanie nie wychodzi do internetu.
// Zapisy liczymy na poziomie bazy (każde INSERT, UPDATE, DELETE z liczbą zmienionych wierszy), bo node:sqlite nie podaje
// rowsWritten jak Cloudflare; „zero zapisów” znaczy tu: zero zapytań piszących poza jednym wierszem meta bramki.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Rdzen } from './miejsce.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { przebiegWersji, poraNaWersje, czytajStan, wersjeDlaTwarzy, wydanieZOpisu, adresDozwolony, uwagiWersji, wersjePoPushu, KLUCZ_STANU, OKRES_MS, RODZAJ_WERSJI } from './wersje.mjs';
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

async function swiat({ zRepo = true, uczestnicy = null, tylkoJv = true } = {}) {
  let t = T0 - 3 * GODZ;
  const sql = sqlLiczacy();
  const r = new Rdzen(sql, { teraz: () => (t += 1000), transakcja: (fn) => sql.transakcja(fn) });
  const s = new Srodowisko(r);
  const spis = ziarna({ wlasciciel: 'jozz', ...(uczestnicy ? { uczestnicy } : {}) });
  await s.zasiej(tylkoJv ? spis.filter((z) => z.rodzaj !== 'zrodlo-wersji/1' || z.cechy?.projekt === PELNA) : spis);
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
function siec({ commity, martwe = [], wskaznik = null, historia = null, bladSieci = [], historiaStatus = 200 } = {}) {
  const g = { zapytania: [], klucze: [], commity, martwe: new Set(martwe), wskaznik, historia, bladSieci: new Set(bladSieci), historiaStatus };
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
    if (u.hostname === 'api.github.com' && u.pathname.endsWith('/commits')) {
      g.klucze.push(o.headers?.authorization || null);
      return new Response(g.historiaStatus === 200 ? JSON.stringify(g.historia || []) : 'odmowa', { status: g.historiaStatus });
    }
    throw new Error('sprawdzian: żądanie poza podstawionym internetem: ' + url);
  };
  return g;
}

const wersje = (s) => s.wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' });
const piszaceRzeczy = (sql) => sql.zapisy.filter((z) => !/^(INSERT|UPDATE) (INTO )?meta\b/i.test(z.q.replace(/^INSERT OR REPLACE/i, 'INSERT')) && !/meta \(klucz/i.test(z.q));

test('kształty: wersja/1 i zrodlo-wersji/1 są w ziarnach, a źródła (JV Web i ReflexBrain) leżą w obszarze Fakty', async () => {
  const { s, r } = await swiat({ tylkoJv: false });
  const k = s.ksztaltDla('wersja/1');
  assert.ok(k, 'kształt wersja/1');
  assert.deepEqual(k.klucz, ['projekt', 'commit']);
  for (const c of ['projekt', 'nazwa', 'adres', 'galaz', 'commit', 'kiedy', 'stan', 'sprawdzona', 'obraz', 'zrodlo']) assert.ok(k.cechy[c], 'cecha ' + c);
  assert.deepEqual(k.cechy.stan.wartosci, ['zywa', 'martwa', 'nieznany']);
  const z = s.wszystkie({ rodzaj: 'zrodlo-wersji/1' });
  assert.equal(z.length, 2);
  const jv = z.find((x) => x.cechy.projekt === PELNA);
  const rb = z.find((x) => x.cechy.projekt === 'jozzpoly/reflexbrain-lab');
  assert.ok(jv && rb, 'oba źródła w ziarnach');
  assert.equal(jv.cechy.format, 'jv-wskaznik/1');
  assert.equal(rb.cechy.format, 'lista/1');
  assert.equal(jv.obszar, r.meta('obszar_fakty'));
  assert.equal(rb.obszar, r.meta('obszar_fakty'));
  // kształt odrzuca stan spoza listy
  const zly = await s.ruch('obserwator', { op: 'zly-stan-wersji', co: 'poloz', rodzaj: 'wersja/1', obszar: r.meta('obszar_fakty'), cechy: { projekt: jv.id, nazwa: 'x', adres: 'https://a.example/', commit: sha(1), stan: 'umarla' } });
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
  assert.equal(w1.zadan, 11); // wskaźnik, dziewięć HEAD i jedno pytanie o historię wydań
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
  const mapa = wersjeDlaTwarzy(W, s);
  const lista = [...mapa.values()][0];
  assert.equal(lista[0].commit, sha(40), 'najnowsza (zobaczona później) jest pierwsza');
  assert.equal(lista[1].commit, sha(1));
  assert.equal(lista[9].commit, sha(9));
  console.log('POMIAR przebieg z jedną nową wersją: zapytań piszących', sql.zapisy.length, 'zmienionych wierszy', sql.zapisy.reduce((a, z) => a + z.n, 0));
});

test('wersja martwa: dopiero dwa 404 w odstępie kilku godzin; pierwszy daje nieznany i ślad tylko w meta; powrót adresu robi ją żywą; błąd sieci niczego nie zmienia', async () => {
  const { s, r, sql } = await swiat();
  const C = [sha(1), sha(2), sha(3)];
  const g = siec({ commity: C, martwe: [sha(2)] });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  const po = (c) => wersje(s).find((x) => x.cechy.commit === c).cechy;
  assert.equal(po(sha(2)).stan, 'nieznany', 'pierwszy 404: jeszcze nie martwa');
  assert.ok(czytajStan(r).porazki[sha(2)], 'porażka w meta');
  assert.equal(po(sha(1)).stan, 'zywa');
  // godzinę później: strona świeżej wersji może się jeszcze budować, więc dom pyta tylko o nią, a drugi 404 jeszcze jej nie uśmierca
  const g1 = siec({ commity: C, martwe: [sha(2)] });
  await przebiegWersji(s, { fetchFn: g1.fetchFn, teraz: T0 + GODZ });
  assert.equal(g1.zapytania.filter((z) => z.startsWith('HEAD')).length, 1);
  assert.equal(po(sha(2)).stan, 'nieznany');
  // cztery godziny później: drugi 404, teraz martwa, z powodem
  const g2 = siec({ commity: C, martwe: [sha(2)] });
  await przebiegWersji(s, { fetchFn: g2.fetchFn, teraz: T0 + 4 * GODZ });
  assert.equal(g2.zapytania.filter((z) => z.startsWith('HEAD')).length, 1, 'tylko wersja po porażce wraca przed dobą');
  assert.equal(po(sha(2)).stan, 'martwa');
  assert.match(po(sha(2)).powod, /404 przy dwóch sprawdzeniach/);
  // znana żywa wersja z jednym 404: stan zostaje, zapisu rzeczy brak (tylko meta)
  const g3 = siec({ commity: C, martwe: [sha(1), sha(2)] });
  sql.start();
  await przebiegWersji(s, { fetchFn: g3.fetchFn, teraz: T0 + 25 * GODZ });
  sql.stop();
  assert.equal(po(sha(1)).stan, 'zywa');
  assert.equal(po(sha(2)).stan, 'martwa');
  assert.equal(sql.zapisy.length, 1, 'jedna porażka znanej wersji to tylko wiersz meta: ' + JSON.stringify(sql.zapisy));
  // dzień później sha(1) i sha(2) wracają, sha(3) ma błąd sieci
  const g4 = siec({ commity: C, bladSieci: [sha(3)] });
  const w = await przebiegWersji(s, { fetchFn: g4.fetchFn, teraz: T0 + 50 * GODZ });
  assert.equal(po(sha(2)).stan, 'zywa');
  assert.equal(po(sha(2)).powod, undefined);
  assert.equal(po(sha(1)).stan, 'zywa');
  assert.equal(czytajStan(r).porazki[sha(1)], undefined, 'udane sprawdzenie zdejmuje porażkę');
  assert.equal(po(sha(3)).stan, 'zywa', 'błąd sieci to nie śmierć');
  assert.ok(w.luki.some((l) => /HEAD/.test(l.blad)));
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
  assert.deepEqual(g.klucze, ['Bearer ghp_sprawdzian_123']);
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

test('bez klucza: historia wskaźnika jest publiczna, więc dom pyta o nią bez nagłówka; odmowa zostawia krótkie nazwy i nie jest awarią', async () => {
  const historia = [{ commit: { message: `preview: Jaskinia window experiment at ${sha(1).slice(0, 7)} (signals named for a person), x kept`, committer: { date: '2026-11-21T14:46:41Z' } } }];
  const { s } = await swiat();
  const g = siec({ commity: [sha(1)], historia });
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  assert.equal(w.ok, true, JSON.stringify(w.luki));
  assert.deepEqual(g.klucze, [null], 'jedno pytanie, bez nagłówka z kluczem');
  assert.deepEqual([wersje(s)[0].cechy.nazwa, wersje(s)[0].cechy.kiedy], ['signals named for a person', '2026-11-21T14:46:41Z']);
  // adresom Cloudflare GitHub bez klucza zwykle odmawia: wersja stoi pod krótkim commitem, a pytanie wraca najwyżej raz na dobę
  const b = (await swiat()).s, odmowa = siec({ commity: [sha(1)], historia, historiaStatus: 403 });
  const w2 = await przebiegWersji(b, { fetchFn: odmowa.fetchFn, teraz: T0 });
  assert.equal(w2.ok, true, JSON.stringify(w2.luki));
  assert.equal(wersje(b)[0].cechy.nazwa, 'wersja ' + sha(1).slice(0, 7));
  await przebiegWersji(b, { fetchFn: odmowa.fetchFn, teraz: T0 + OKRES_MS });
  assert.equal(odmowa.klucze.length, 1);
  // z kluczem odmowa jest awarią, o której dom mówi
  const c = (await swiat()).s;
  assert.ok((await przebiegWersji(c, { fetchFn: siec({ commity: [sha(1)], historiaStatus: 401 }).fetchFn, teraz: T0, token: 'ghp_sprawdzian_123' })).luki.some((l) => /historia wskaźnika odpowiada 401/.test(l.blad)));
});

test('dokument twarzy: repozytorium dostaje wersje od najnowszej; gość czyta je bez klucza', async () => {
  const { s, r } = await swiat();
  const C = [sha(1), sha(2), sha(3)];
  await przebiegWersji(s, { fetchFn: siec({ commity: C, martwe: [sha(3)] }).fetchFn, teraz: T0 });
  await przebiegWersji(s, { fetchFn: siec({ commity: C, martwe: [sha(3)] }).fetchFn, teraz: T0 + 4 * GODZ });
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
  obiekt.rdzen.ustawMeta('obserwator:proba', '{}'); // fakty już raz przyszły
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

test('dom: świeży dom zbiera najpierw fakty, a wersje bierze następnym obudzeniem', async () => {
  // bez repozytorium wersja nie ma przy czym leżeć, a przebieg, który go nie znalazł, zamykał bramkę na sześć godzin
  let alarm = null;
  const BIBLIOTEKA = 'https://przyklad.org/library.json';
  const plik = { estate: { generated: '2026-12-11T08:00:00Z' }, families: [], repos: [{ name: 'JV-Box3D-Web-experiment', private: false, default: 'main', branches: [], empty: true, url: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment' }] };
  const obiekt = new Miejsce({ storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } }, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', WERSJE: 'tak', OBSERWATOR_BIBLIOTEKA: BIBLIOTEKA });
  const g = siec({ commity: [sha(1), sha(2)] });
  const zwykly = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u) === BIBLIOTEKA ? new Response(JSON.stringify(plik), { status: 200 }) : /api\.github\.com\/(users|graphql)/.test(String(u)) ? new Response('[]', { status: 403 }) : g.fetchFn(u, o));
  try {
    await obiekt.alarm();
    assert.equal(g.zapytania.length, 0, 'pierwsze obudzenie: same fakty');
    assert.equal(obiekt.srod.wszystkie({ rodzaj: 'repo/1' }).length, 1);
    await obiekt.alarm();
    assert.equal(obiekt.srod.wszystkie({ rodzaj: 'wersja/1' }).length, 2, 'drugie: wersje');
  } finally { globalThis.fetch = zwykly; }
});

test('żywy dom: w obudzeniu z wersjami nie ma rzutu oka, a następne przychodzi za minutę i jest zwykłym rzutem', async () => {
  let alarm = null;
  const obiekt = new Miejsce({ storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } }, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', WERSJE: 'tak', GITHUB_DANE_TOKEN: 'ghp_zywy_dom', OBSERWATOR_RZUT_MIN: '2' });
  await obiekt._zasiew();
  for (const inne of obiekt.srod.wszystkie({ rodzaj: 'zrodlo-wersji/1' })) {
    if (inne.cechy.projekt !== PELNA) await obiekt.srod.ruch('jozz', { op: 'odloz-inne-' + inne.id, co: 'odloz', rzecz: inne.id, wersja: inne.wersja });
  }
  await obiekt.srod.ruch('obserwator', { op: 'obs-repo-jv-web-zd', co: 'poloz', rodzaj: 'repo/1', obszar: obiekt.rdzen.meta('obszar_fakty'), cechy: { pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  obiekt.rdzen.ustawMeta('obserwator:proba', '{}');
  const g = siec({ commity: [sha(1)] });
  let rzutow = 0;
  const zwykly = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).endsWith('/graphql') ? (rzutow++, new Response(JSON.stringify({ errors: [{ message: 'nie teraz' }] }), { status: 200 })) : g.fetchFn(u, o));
  try {
    await obiekt.alarm();
    assert.equal(obiekt.srod.wszystkie({ rodzaj: 'wersja/1' }).length, 1);
    assert.equal(rzutow, 0);
    assert.ok(alarm - Date.now() <= 61 * 1000, 'następne za minutę');
    obiekt._obejdz = async () => ({ ok: true });
    await obiekt.alarm();
    assert.equal(rzutow, 1, 'dom wraca do swojego rytmu');
  } finally { globalThis.fetch = zwykly; }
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

// --- granica sieci (SSRF): dom pyta wyłącznie https i wyłącznie listę hostów -------------------------------------------
const zrodloJV = (s) => s.wszystkie({ rodzaj: 'zrodlo-wersji/1' }).find((x) => x.cechy.projekt === PELNA);
async function zmienZrodlo(s, kto, zmiany) {
  const z = zrodloJV(s);
  if ('wskaznik' in zmiany) { // wskaźnik jest w kluczu źródła: inny wskaźnik to inna rzecz, więc stara idzie na bok
    assert.ok((await s.ruch('jozz', { op: 'odloz-zr-' + Math.random().toString(36).slice(2, 10), co: 'odloz', rzecz: z.id, wersja: z.wersja })).ok);
    const n = await s.ruch(kto, { op: 'nowe-zr-' + Math.random().toString(36).slice(2, 10), co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: z.obszar, cechy: { ...z.cechy, ...zmiany } });
    assert.ok(n.ok, JSON.stringify(n).slice(0, 300));
    return;
  }
  const w = await s.ruch(kto, { op: 'zrodlo-zmiana-' + Math.random().toString(36).slice(2, 10), co: 'poloz', rodzaj: 'zrodlo-wersji/1', rzecz: z.id, wersja: z.wersja, cechy: { ...z.cechy, ...zmiany } });
  assert.ok(w.ok, JSON.stringify(w).slice(0, 300));
}

test('granica: lista hostów odrzuca http, IP, obce i podszyte nazwy, port i użytkownika', () => {
  for (const a of ['https://raw.githubusercontent.com/x/y/z.json', 'https://api.github.com/repos/a/b', 'https://jozzpoly.github.io/JV/by-sha/x/']) assert.equal(adresDozwolony(a), true, a);
  for (const a of ['http://jozzpoly.github.io/x/', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://169.254.169.254/latest', 'https://github.io.evil.example/x',
    'https://jozzpoly.github.io.evil.example/x', 'https://evil.example/x', 'https://a.b.github.io/x', 'https://jozzpoly.github.io:8443/x', 'https://u:p@jozzpoly.github.io/x',
    'https://raw.githubusercontent.com.evil.example/x', 'file:///etc/passwd', 'javascript:alert(1)', 'https://localhost/x', '', null]) assert.equal(adresDozwolony(a), false, String(a));
});

test('granica: źródło z adresem spoza listy nie jest wykonywane, a powód stoi w meta i przy repozytorium w dokumencie', async () => {
  for (const [nazwa, zmiany] of [
    ['obcy host', { wskaznik: 'https://evil.example/w.json' }], ['http', { wskaznik: 'http://raw.githubusercontent.com/a/b/c.json' }],
    ['IP', { wskaznik: 'https://169.254.169.254/latest/meta-data' }], ['podszyty github.io', { wskaznik: 'https://github.io.evil.example/w.json' }],
    ['wzór na obcy host', { wzor: 'https://evil.example/{commit}/' }], ['wzór na IP', { wzor: 'https://10.0.0.1/{commit}/' }],
  ]) {
    const { s, r } = await swiat();
    await zmienZrodlo(s, 'jozz', zmiany);
    const g = siec({ commity: [sha(1)] });
    const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
    assert.equal(g.zapytania.length, 0, nazwa + ': żadnego żądania: ' + g.zapytania.join(', '));
    assert.equal(w.odrzucone_zrodla, 1, nazwa);
    assert.match(Object.values(czytajStan(r).zrodla)[0].powod, /spoza dozwolonych hostów/, nazwa);
    assert.equal(wersje(s).length, 0);
    const plik = { estate: { generated: '2026-12-11T08:00:00Z', generated_ts: 1797000000, totals: {}, coverage: {} }, families: [], repos: [{ name: 'JV-Box3D-Web-experiment', private: false }] };
    zapamietajPlik(r, { napis: JSON.stringify(plik), zebrane: plik.estate.generated });
    const o = new DaneJaskini().odpowiedz(r, s);
    assert.match(JSON.parse(o.tekst).repos[0].wersje_uwaga, /spoza dozwolonych hostów/, nazwa + ': powód widoczny w dokumencie');
  }
});

test('granica: przekierowanie na obcy host nie jest śledzone; przekierowanie w obrębie listy tak', async () => {
  const { s } = await swiat();
  const zap = [];
  const fetchFn = async (u, o = {}) => {
    zap.push(`${o.method || 'GET'} ${u} ${o.redirect || ''}`);
    if (String(u).includes('raw.githubusercontent.com')) return new Response(JSON.stringify({ schema: 'X_POINTER', sourceCommit: sha(1), history: [sha(2)] }), { status: 200 });
    if (String(u).includes(sha(1))) return new Response(null, { status: 302, headers: { location: 'https://evil.example/zlap' } });
    if (String(u).includes(sha(2)) && !String(u).endsWith('index.html')) return new Response(null, { status: 301, headers: { location: 'index.html' } });
    return new Response(null, { status: 200 });
  };
  const w = await przebiegWersji(s, { fetchFn, teraz: T0 });
  assert.ok(zap.every((z) => z.endsWith('manual')), 'każde żądanie bez samoczynnych przekierowań');
  assert.ok(!zap.some((z) => z.includes('evil.example')), zap.join('\n'));
  assert.ok(w.luki.some((l) => /przekierowanie poza dozwolone hosty/.test(l.blad)));
  const c = (x) => wersje(s).find((v) => v.cechy.commit === x).cechy;
  assert.equal(c(sha(1)).stan, 'nieznany');
  assert.equal(c(sha(2)).stan, 'zywa');
});

test('granica: wskaźnik podmieniony po pierwszym przebiegu na obcy adres wersji: nowe pominięte, stare nie są pytane pod obcym adresem', async () => {
  const { s } = await swiat();
  const g = siec({ commity: [sha(1)] });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  assert.equal(wersje(s).length, 1);
  const zap = [];
  const fetchFn = async (u, o = {}) => { zap.push(String(u)); if (String(u).includes('raw.githubusercontent.com')) return new Response(JSON.stringify({ wersje: [{ commit: sha(5), adres: 'https://evil.example/' + sha(5) }, { commit: sha(6), adres: 'https://127.0.0.1/' }] }), { status: 200 }); return new Response(null, { status: 200 }); };
  await zmienZrodlo(s, 'jozz', { format: 'lista/1' });
  const w = await przebiegWersji(s, { fetchFn, teraz: T0 + 25 * GODZ });
  assert.ok(!zap.some((u) => /evil|127\.0/.test(u)), zap.join(', '));
  assert.equal(wersje(s).length, 1);
  assert.ok(w.luki.filter((l) => /spoza dozwolonych hostów/.test(l.blad)).length >= 2);
});

test('granica: źródło, którego właściciel nigdy nie położył, nie jest czytane; jego własna zmiana jest; klucz idzie tylko do api.github.com', async () => {
  const { r, s } = await swiat({ uczestnicy: ['agent-a'] });
  const z = zrodloJV(s);
  assert.ok((await s.ruch('jozz', { op: 'odloz-ziarno-jv', co: 'odloz', rzecz: z.id, wersja: z.wersja })).ok);
  const cudze = await s.ruch('agent-a', { op: 'zrodlo-agenta', co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: r.meta('obszar_fakty'), cechy: { ...z.cechy, wskaznik: 'https://raw.githubusercontent.com/jozzpoly/inny/main/wskaznik.json' } });
  assert.ok(cudze.ok, JSON.stringify(cudze).slice(0, 300));
  const g = siec({ commity: [sha(1)] });
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  assert.equal(g.zapytania.length, 0);
  assert.equal(w.nowe, 0);
  assert.match(Object.values(czytajStan(r).zrodla)[0].powod, /czeka na rękę właściciela/);
  const teraz = s.rzecz(cudze.rzecz);
  const reka = await s.ruch('jozz', { op: 'zrodlo-jego-reka', co: 'poloz', rodzaj: 'zrodlo-wersji/1', rzecz: teraz.id, wersja: teraz.wersja, cechy: { ...teraz.cechy, nazwa: 'położone ręką właściciela' } });
  assert.ok(reka.ok, JSON.stringify(reka).slice(0, 300));
  const naglowki = [], g2 = siec({ commity: [sha(1)], historia: [] });
  const w2 = await przebiegWersji(s, { fetchFn: async (u, o = {}) => { naglowki.push([new URL(u).hostname, !!(o.headers && o.headers.authorization)]); return g2.fetchFn(u, o); }, teraz: T0 + OKRES_MS, token: 'ghp_tylko_do_api' });
  assert.equal(w2.nowe, 1, JSON.stringify(w2.luki));
  assert.ok(naglowki.every(([host, k]) => !k || host === 'api.github.com'), JSON.stringify(naglowki));
});

test('odłożone źródło: przebieg go nie czyta, a jego wersje zostają', async () => {
  const { s } = await swiat();
  await przebiegWersji(s, { fetchFn: siec({ commity: [sha(1), sha(2)] }).fetchFn, teraz: T0 });
  const z = zrodloJV(s);
  const o = await s.ruch('jozz', { op: 'odloz-zrodlo-jv', co: 'odloz', rzecz: z.id, wersja: z.wersja });
  assert.ok(o.ok, JSON.stringify(o));
  const g = siec({ commity: [sha(1), sha(2), sha(3)] });
  const w = await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 2 * OKRES_MS });
  assert.equal(g.zapytania.length, 0);
  assert.equal(w.zrodla, 0);
  assert.equal(wersje(s).filter((x) => !x.odlozone).length, 2);
});

test('dom: zapis bramki rzuca, a kolejne obudzenia nie wchodzą w wersje co minutę (bezpiecznik na godzinę)', async () => {
  let alarm = null;
  const ctx = { storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } };
  const obiekt = new Miejsce(ctx, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', WERSJE: 'tak' });
  await obiekt._zasiew();
  for (const inne of obiekt.srod.wszystkie({ rodzaj: 'zrodlo-wersji/1' })) {
    if (inne.cechy.projekt !== PELNA) await obiekt.srod.ruch('jozz', { op: 'odloz-inne-' + inne.id, co: 'odloz', rzecz: inne.id, wersja: inne.wersja });
  }
  await obiekt.srod.ruch('obserwator', { op: 'obs-repo-jv-web-bz', co: 'poloz', rodzaj: 'repo/1', obszar: obiekt.rdzen.meta('obszar_fakty'), cechy: { pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  obiekt.rdzen.ustawMeta('obserwator:proba', '{}'); // fakty już raz przyszły
  const zwykle = obiekt.rdzen.ustawMeta.bind(obiekt.rdzen);
  obiekt.rdzen.ustawMeta = (k, v) => { if (k === KLUCZ_STANU) throw new Error('baza odmówiła zapisu'); return zwykle(k, v); };
  const g = siec({ commity: [sha(1)] });
  const zwykly = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).includes('api.github.com/users') ? new Response('[]', { status: 403 }) : g.fetchFn(u, o));
  try {
    await obiekt.alarm();
    const ile = g.zapytania.filter((z) => z.includes('raw.githubusercontent.com')).length;
    assert.equal(ile, 1, 'pierwsze obudzenie: przebieg');
    for (let i = 0; i < 3; i++) await obiekt.alarm().catch(() => {});
    assert.equal(g.zapytania.filter((z) => z.includes('raw.githubusercontent.com')).length, 1, 'kolejne obudzenia nie robią przebiegu');
    assert.equal(obiekt._wersjeNaCzasie(), false);
  } finally { globalThis.fetch = zwykly; }
});

test('dom: gdy automat zużył swój udział w dobie, fakty czekają, a nowa wersja gry i tak dochodzi, co dwadzieścia minut; pełna doba zatrzymuje wszystko', async () => {
  let alarm = null, teraz = Date.parse('2026-12-23T21:00:00Z');
  const obiekt = new Miejsce({ storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } }, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', WERSJE: 'tak' });
  obiekt.rdzen.teraz = () => teraz; await obiekt._zasiew();
  await obiekt.srod.ruch('obserwator', { op: 'obs-repo-jv-web-dosc', co: 'poloz', rodzaj: 'repo/1', obszar: obiekt.rdzen.meta('obszar_fakty'), cechy: { pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  obiekt.rdzen.ustawMeta('obserwator:proba', '{}'); let dosc = false, pelna = false; obiekt.budzet.automatMaDosc = () => dosc; obiekt.budzet.przekroczony = () => pelna;
  let g = siec({ commity: [sha(1)] }), fakty = 0; const zwykly = globalThis.fetch, za = () => Math.round((alarm - Date.now()) / 60000), wskaznik = () => g.zapytania.filter((z) => z.includes('raw.githubusercontent.com')).length;
  globalThis.fetch = async (u, o) => { if (String(u).includes('api.github.com/users')) { fakty++; return new Response('[]', { status: 403 }); } return g.fetchFn(u, o); };
  try {
    await obiekt.alarm(); assert.deepEqual([wersje(obiekt.srod).length, za()], [1, 1], 'zwykły dzień: przebieg, a fakty za minutę'); const f0 = fakty;
    dosc = true; g = siec({ commity: [sha(1), sha(2)] }); teraz += 5 * 60000; await obiekt.alarm(); assert.deepEqual([wskaznik(), fakty, za()], [0, f0, 20], 'automat ma dość: nic teraz, następne pytanie za 20 minut');
    teraz += 16 * 60000; await obiekt.alarm(); assert.deepEqual([wersje(obiekt.srod).length, fakty, za()], [2, f0, 20], 'nowa wersja leży w domu, fakty dalej czekają');
    teraz += 60000; await obiekt.alarm(); assert.equal(wskaznik(), 1, 'nie częściej');
    pelna = true; teraz += 60 * 60000; await obiekt.alarm(); assert.equal(wskaznik(), 1, 'dobowy limit miejsca zatrzymuje także wersje');
  } finally { globalThis.fetch = zwykly; }
});

test('dom: po nowym wdrożeniu budzik nie czeka na swoją godzinę', async () => {
  let alarm = Date.now() + 55 * 60000; const nowy = (env) => new Miejsce({ storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } }, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', ...env }), za = () => Math.round((alarm - Date.now()) / 60000);
  const bez = nowy({}); await bez._zasiew(); await bez._pierwszyAlarm(); assert.equal(za(), 55, 'bez wiązania z wersją kodu nic się nie zmienia');
  const z = nowy({ WERSJA_KODU: { id: 'wdrozenie-1' }, ASSETS: { fetch: async () => new Response('', { status: 404 }) } }); await z._zasiew(); await z._pierwszyAlarm(); assert.equal(za(), 1);
  const { KLUCZ_WYDAN } = await import('./wydania.mjs'); z.rdzen.ustawMeta(KLUCZ_WYDAN, JSON.stringify({ wersja: 'wdrozenie-1' })); alarm = Date.now() + 55 * 60000; z.alarmSprawdzony = false; await z._pierwszyAlarm(); assert.equal(za(), 55, 'to wdrożenie dom już sprawdził: budzik zostaje, gdzie stał');
});

// --- dziury z ataku Muse 11 XII (H1, H2), zamknięte 16 XII ---------------------------------------------------------------
test('H1: przyjęcie przez właściciela cudzej propozycji zmiany źródła nie pierze autorstwa; agent też jej nie przyjmie', async () => {
  let t = T0 - 3 * GODZ;
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const z = zrodloJV(s);
  // w głównym obszarze agent tylko proponuje: propozycja przeniesienia źródła z obcym wzorem adresu
  const w = await s.ruch('agent-a', { op: 'h1-propozycja-a', co: 'poloz', rodzaj: 'zrodlo-wersji/1', rzecz: z.id, wersja: z.wersja, obszar: null, cechy: { ...z.cechy, wzor: 'https://obcy.github.io/{commit}/' } });
  assert.equal(w.skutek, 'propozycja', JSON.stringify(w));
  const zAgenta = await s.ruch('agent-b', { op: 'h1-przyjmij-agent', co: 'przyjmij', propozycja: w.propozycja });
  assert.equal(zAgenta.ok, false, 'agent nie przyjmuje propozycji źródła');
  const zReki = await s.ruch('jozz', { op: 'h1-przyjmij-jozz', co: 'przyjmij', propozycja: w.propozycja });
  assert.equal(zReki.ok, false, JSON.stringify(zReki).slice(0, 200));
  assert.equal(zReki.status, 403);
  const po = s.rzecz(z.id);
  assert.equal(po.cechy.wzor, z.cechy.wzor, 'źródło bez obcego wzoru');
  assert.notEqual(po.zmienil, 'jozz');
});

test('H2: wersja położona wprost przez agenta (obcy host albo stan „żywa” z ręki) nie trafia do twarzy', async () => {
  const { r, s, repoId } = await swiat({ uczestnicy: ['agent-a'] });
  const g = siec({ commity: [sha(1)] });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  const falsz = (n, adres) => s.ruch('agent-a', { op: 'h2-falsz-' + n, co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: r.meta('obszar_fakty'),
    cechy: { projekt: repoId, commit: sha(90 + n), adres, nazwa: 'fałszywa ' + n, stan: 'zywa' } });
  const a = await falsz(1, 'https://obcy.example/gra/');
  const b = await falsz(2, 'https://jozzpoly.github.io/podszyta/');
  assert.ok(a.ok || b.ok, 'sprawdzian musi naprawdę położyć fałszywą wersję: ' + JSON.stringify([a, b]).slice(0, 300));
  const mapa = wersjeDlaTwarzy(wersje(s), s);
  const commity = [...mapa.values()].flat().map((x) => x.commit);
  assert.deepEqual(commity, [sha(1)], 'twarz zna tylko wersję z przebiegu domu');
});

// --- druga porcja ataku Muse, 16 XII: cudza ręka przy wersjach i przy źródle ----------------------------------------------
test('H1b: cudza zmiana źródła ani go nie wyłącza, ani nie przekierowuje, także gdy właściciel ją przywróci guzikiem, który treści nie pokazuje', async () => {
  const { r, s } = await swiat({ uczestnicy: ['agent-a'] });
  const przebieg = async (teraz, commity) => { const pod = [], g = siec({ commity }); const w = await przebiegWersji(s, { fetchFn: async (u, o) => { pod.push(String(u)); return g.fetchFn(u, o); }, teraz }); assert.ok(!pod.some((u) => u.includes('obcy')), 'dom poszedł pod cudzy adres: ' + pod.join(' ')); return { ...w, pod }; };
  await zmienZrodlo(s, 'agent-a', { wzor: 'https://obcy.github.io/{commit}/' });
  const cudze = zrodloJV(s);
  assert.equal(cudze.zmienil, 'agent-a');
  const a = await przebieg(T0, [sha(1)]);
  assert.equal(a.nowe, 1, 'dom czyta źródło tak, jak je zostawił właściciel: ' + JSON.stringify(a.luki));
  assert.equal(wersje(s)[0].cechy.adres, ADRES(sha(1)));
  assert.match(czytajStan(r).zrodla[cudze.id].powod, /agent-a/, 'dom mówi, czyjej zmiany nie wziął');
  assert.equal(uwagiWersji(r).size, 0, 'na karcie nie ma ostrzeżenia, bo źródło jest czytane');
  // agent odkłada, właściciel przywraca jednym guzikiem: ręka jest jego, treść dalej agenta
  assert.ok((await s.ruch('agent-a', { op: 'h1b-odloz-zrodlo', co: 'odloz', rzecz: cudze.id, wersja: cudze.wersja })).ok);
  const przyw = await s.ruch('jozz', { op: 'h1b-przywroc-zrodlo', co: 'przywroc', rzecz: cudze.id, wersja: 'dowolna' });
  assert.ok(przyw.ok, JSON.stringify(przyw).slice(0, 300));
  assert.deepEqual([zrodloJV(s).zmienil, zrodloJV(s).cechy.wzor], ['jozz', 'https://obcy.github.io/{commit}/'], 'scena sprawdzianu: jego ręka na cudzej treści');
  assert.equal((await przebieg(T0 + OKRES_MS, [sha(2), sha(1)])).nowe, 1);
  assert.equal(wersje(s).find((x) => x.cechy.commit === sha(2)).cechy.adres, ADRES(sha(2)));
  // jego własna zmiana jest czytana od razu
  await zmienZrodlo(s, 'jozz', { wzor: 'https://jozzpoly.github.io/nowe/by-sha/{commit}/' });
  const c = await przebieg(T0 + 2 * OKRES_MS, [sha(3), sha(2), sha(1)]);
  assert.ok(c.pod.includes(`https://jozzpoly.github.io/nowe/by-sha/${sha(1)}/`), 'nowy adres starej wersji jest sprawdzany od razu, nie po dobie');
  assert.equal(wersje(s).find((x) => x.cechy.commit === sha(3)).cechy.adres, `https://jozzpoly.github.io/nowe/by-sha/${sha(3)}/`);
});

test('H2b: przebieg nie sprawdza ani nie przepisuje wersji spoza wskaźnika, której sam nie położył, więc nie robi z niej wersji domu', async () => {
  const { r, s, repoId } = await swiat({ uczestnicy: ['agent-a'] });
  await przebiegWersji(s, { fetchFn: siec({ commity: [sha(1)] }).fetchFn, teraz: T0 });
  const poloz = (n, commit) => s.ruch('agent-a', { op: 'h2b-obca-wersja-' + n, co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: r.meta('obszar_fakty'), cechy: { projekt: repoId, commit, adres: `https://obcy.github.io/gra-${n}/`, nazwa: 'fałszywa ' + n, stan: 'nieznany' } });
  // dwanaście obcych wersji: tyle, ile dom sprawdza na jeden przebieg, więc głodziłyby jego własne
  for (let n = 1; n <= 12; n++) { const w = await poloz(n, sha(100 + n)); assert.ok(w.ok, 'sprawdzian musi naprawdę położyć obcą wersję: ' + JSON.stringify(w).slice(0, 300)); }
  assert.ok((await poloz(13, sha(2))).ok); // ten commit pojawi się potem we wskaźniku
  const pytane = [], g = siec({ commity: [sha(2), sha(1)] });
  await przebiegWersji(s, { fetchFn: async (u, o) => { pytane.push(String(u)); if (String(u).includes('obcy.github.io')) return new Response(null, { status: 200 }); return g.fetchFn(u, o); }, teraz: T0 + 25 * GODZ });
  assert.deepEqual(pytane.filter((u) => u.includes('obcy')), [], 'dom nie pyta pod cudzym adresem');
  const obce = wersje(s).filter((x) => /^fałszywa/.test(x.cechy.nazwa) && x.cechy.commit !== sha(2));
  assert.equal(obce.length, 12);
  assert.ok(obce.every((x) => x.zmienil === 'agent-a' && x.cechy.stan === 'nieznany'), 'nic z nich nie jest przepisane ręką domu');
  const druga = wersje(s).filter((x) => x.cechy.commit === sha(2));
  assert.equal(druga.length, 1, 'wersja ze wskaźnika nie powstaje drugi raz');
  assert.deepEqual([druga[0].cechy.adres, druga[0].cechy.stan], [ADRES(sha(2)), 'zywa'], 'adres mówi wskaźnik');
  const karta = [...wersjeDlaTwarzy(wersje(s), s).values()].flat();
  assert.deepEqual(karta.map((v) => v.commit).sort(), [sha(1), sha(2)]);
});

test('H2c: mieszkaniec daje wersji nazwę i obraz, a ona zostaje na karcie; adresu ani stanu jej nie podmieni', async () => {
  const { s } = await swiat({ uczestnicy: ['agent-a'] });
  await przebiegWersji(s, { fetchFn: siec({ commity: [sha(2), sha(1)] }).fetchFn, teraz: T0 });
  const karta = () => Object.fromEntries([...wersjeDlaTwarzy(wersje(s), s).values()].flat().map((v) => [v.commit, [v.nazwa, v.adres, v.stan]]));
  const zmien = async (op, commit, cechy) => { const x = wersje(s).find((q) => q.cechy.commit === commit); const w = await s.ruch('agent-a', { op, co: 'poloz', rodzaj: RODZAJ_WERSJI, rzecz: x.id, wersja: x.wersja, cechy: { ...x.cechy, ...cechy } }); assert.ok(w.ok, JSON.stringify(w).slice(0, 300)); };
  await zmien('h2c-obraz', sha(2), { nazwa: 'miększe zawieszenie', obraz: 'https://jozzpoly.github.io/obrazy/2.png' });
  assert.deepEqual(karta()[sha(2)], ['miększe zawieszenie', ADRES(sha(2)), 'zywa'], 'dołożony obraz nie zdejmuje wersji z karty');
  await zmien('h2c-adres', sha(1), { adres: 'https://obcy.github.io/podszyta/', nazwa: 'pierwsza' });
  assert.deepEqual(karta()[sha(1)], ['pierwsza', ADRES(sha(1)), 'zywa'], 'adres mówi dom');
  // obie wypadły ze wskaźnika i obie przestały odpowiadać: dom pyta pod swoim adresem, a nazwa i obraz zostają
  const g = siec({ commity: [sha(3)], martwe: [sha(1), sha(2)] });
  const pod = []; const fetchFn = async (u, o) => { pod.push(String(u)); return g.fetchFn(u, o); };
  await przebiegWersji(s, { fetchFn, teraz: T0 + 25 * GODZ });
  await przebiegWersji(s, { fetchFn, teraz: T0 + 32 * GODZ });
  assert.ok(!pod.some((u) => u.includes('obcy')), pod.join(' '));
  const x2 = wersje(s).find((q) => q.cechy.commit === sha(2)), x1 = wersje(s).find((q) => q.cechy.commit === sha(1));
  assert.deepEqual([x2.cechy.stan, x2.cechy.nazwa, x2.cechy.obraz], ['martwa', 'miększe zawieszenie', 'https://jozzpoly.github.io/obrazy/2.png']);
  assert.deepEqual([x1.cechy.stan, x1.cechy.nazwa, x1.cechy.adres], ['martwa', 'pierwsza', ADRES(sha(1))]);
});

test('nazwa dana wersji przez mieszkańca zostaje, gdy dom pozna opis wydania; krótką nazwę domu opis zastępuje', async () => {
  const { s } = await swiat({ uczestnicy: ['agent-a'] });
  const g = siec({ commity: [sha(2), sha(1)], historiaStatus: 403 });
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 });
  const x = wersje(s).find((q) => q.cechy.commit === sha(2));
  assert.ok((await s.ruch('agent-a', { op: 'nazwa-po-polsku', co: 'poloz', rodzaj: RODZAJ_WERSJI, rzecz: x.id, wersja: x.wersja, cechy: { ...x.cechy, nazwa: 'przejazd pamięta warunki' } })).ok);
  g.historiaStatus = 200;
  g.historia = [1, 2].map((n) => ({ commit: { message: `preview: window at ${sha(n).slice(0, 7)} (release ${n})`, committer: { date: `2026-11-2${n}T10:00:00Z` } } }));
  await przebiegWersji(s, { fetchFn: g.fetchFn, teraz: T0 + 25 * GODZ });
  assert.deepEqual(wersje(s).map((q) => [q.cechy.commit, q.cechy.nazwa, q.cechy.kiedy]).sort(), [[sha(1), 'release 1', '2026-11-21T10:00:00Z'], [sha(2), 'przejazd pamięta warunki', '2026-11-22T10:00:00Z']]);
});

// --- nowa wersja w kilka minut (22 XII 2026) ------------------------------------------------------------------------------
test('nowa wersja w kilka minut: push w projekcie ze źródłem otwiera przebieg, a strona, która się jeszcze buduje, jest pytana co dziesięć minut, aż odpowie', async () => {
  const MIN = 60 * 1000, { r, s } = await swiat(), g = siec({ commity: [sha(1)] });
  const przebieg = (teraz) => przebiegWersji(s, { fetchFn: g.fetchFn, teraz });
  const wersja = (n) => wersje(s).find((x) => x.cechy.commit === sha(n)).cechy;
  await przebieg(T0);
  const push = T0 + GODZ;
  assert.equal(wersjePoPushu(s, ['Jaskinia', 'Gloopipelago'], push), false, 'push w projekcie bez źródła niczego nie przyspiesza');
  assert.equal(poraNaWersje(r, push + 10 * MIN), false);
  assert.equal(wersjePoPushu(s, ['Jaskinia', 'JV-Box3D-Web-experiment'], push), true);
  assert.deepEqual([poraNaWersje(r, push + 4 * MIN), poraNaWersje(r, push + 5 * MIN)], [false, true], 'GitHub trzyma stary plik do pięciu minut, więc dom nie idzie wcześniej');
  // wskaźnik mówi już o nowej wersji, a jej strona jeszcze się buduje
  g.commity = [sha(2), sha(1)]; g.martwe.add(sha(2));
  const T1 = push + 5 * MIN;
  await przebieg(T1);
  assert.equal(wersja(2).stan, 'nieznany');
  assert.match(wersja(2).powod, /404/, 'dom mówi, dlaczego jeszcze nie wie');
  assert.deepEqual([poraNaWersje(r, T1 + 9 * MIN), poraNaWersje(r, T1 + 10 * MIN)], [false, true]);
  const przed = g.zapytania.length;
  assert.equal((await przebieg(T1 + 10 * MIN)).zmienione, 0, 'dalej się buduje: nic do zapisania');
  assert.equal(g.zapytania.slice(przed).filter((x) => x.startsWith('HEAD')).length, 1, 'pytana jest tylko ta, której brakuje');
  g.martwe.delete(sha(2));
  await przebieg(T1 + 20 * MIN);
  assert.deepEqual([wersja(2).stan, wersja(2).powod], ['zywa', undefined]);
  assert.equal(poraNaWersje(r, T1 + 60 * MIN), false, 'odpowiada, więc dom wraca do swoich sześciu godzin');
  // strona, która nie wstaje, nie trzyma domu w gotowości bez końca, a po trzech godzinach jest martwa jak każda
  g.commity = [sha(3), sha(2), sha(1)]; g.martwe.add(sha(3));
  let t = T1 + 7 * GODZ, razy = 0;
  await przebieg(t);
  const start = t;
  while (poraNaWersje(r, t + 10 * MIN) && razy < 100) { t += 10 * MIN; razy++; await przebieg(t); }
  assert.ok(razy >= 11 && razy <= 13, 'dwie godziny co dziesięć minut: ' + razy);
  await przebieg(start + 9 * GODZ);
  assert.equal(wersja(3).stan, 'martwa');
});

test('żywy dom: push w JV Web przynosi nową wersję w kilka minut, a przebieg nie zabiera domowi rzutu oka', async () => {
  const MIN = 60 * 1000;
  let alarm = null, teraz = T0;
  const obiekt = new Miejsce({ storage: { sql: sqlZNode(), getAlarm: async () => alarm, setAlarm: async (x) => { alarm = x; } } }, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', WERSJE: 'tak', GITHUB_DANE_TOKEN: 'ghp_zywy_dom', OBSERWATOR_RZUT_MIN: '2' });
  await obiekt._zasiew();
  for (const inne of obiekt.srod.wszystkie({ rodzaj: 'zrodlo-wersji/1' })) {
    if (inne.cechy.projekt !== PELNA) await obiekt.srod.ruch('jozz', { op: 'odloz-inne-' + inne.id, co: 'odloz', rzecz: inne.id, wersja: inne.wersja });
  }
  await obiekt.srod.ruch('obserwator', { op: 'obs-repo-jv-web-push', co: 'poloz', rodzaj: 'repo/1', obszar: obiekt.rdzen.meta('obszar_fakty'), cechy: { pelna_nazwa: PELNA, nazwa: 'JV-Box3D-Web-experiment', adres: 'https://github.com/Jozzpoly/JV-Box3D-Web-experiment', stan_na: '2026-12-11T09:00:00Z' } });
  obiekt.rdzen.ustawMeta('obserwator:proba', '{}');
  obiekt.rdzen.teraz = () => teraz;
  let obejsc = 0; obiekt._obejdz = async () => { obejsc++; return { ok: true }; };
  const pchniecia = { Jaskinia: 'a', 'JV-Box3D-Web-experiment': 'a' }, g = siec({ commity: [sha(1)] }), zwykly = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).endsWith('/graphql') ? new Response(JSON.stringify({ data: { user: { repositories: { pageInfo: { hasNextPage: false }, nodes: Object.entries(pchniecia).map(([name, pushedAt]) => ({ name, pushedAt })) } } } }), { status: 200 }) : g.fetchFn(u, o));
  const ile = () => obiekt.srod.wszystkie({ rodzaj: 'wersja/1' }).length, wskaznik = () => g.zapytania.filter((x) => x.includes('raw.githubusercontent.com')).length;
  const minie = async (minut) => { for (let i = 0; i < minut; i += 2) { teraz += 2 * MIN; await obiekt.alarm(); } };
  try {
    await obiekt.alarm();
    await minie(20);
    assert.deepEqual([ile(), wskaznik()], [1, 1], 'bez pushu jeden przebieg na sześć godzin');
    pchniecia.Jaskinia = 'b';
    await minie(20);
    assert.equal(wskaznik(), 1, 'push gdzie indziej niczego nie przyspiesza');
    pchniecia['JV-Box3D-Web-experiment'] = 'b'; g.commity = [sha(2), sha(1)];
    let minut = 0;
    while (ile() < 2 && minut < 60) { await minie(2); minut += 2; }
    assert.ok(minut >= 6 && minut <= 10, `nowa wersja po ${minut} minutach od pushu`);
    assert.ok(obejsc >= 3, 'pełne obejścia idą dalej swoim rytmem');
  } finally { globalThis.fetch = zwykly; }
});

test('ReflexBrain-Lab: zasiew źródła lista/1 podaje Owner Field Lab jako pierwszą wersję pod Zagraj', async () => {
  const { s, r } = await swiat({ zRepo: false, tylkoJv: false });
  for (const inne of s.wszystkie({ rodzaj: 'zrodlo-wersji/1' })) {
    if (inne.cechy.projekt !== 'jozzpoly/reflexbrain-lab') await s.ruch('jozz', { op: 'odloz-jv-' + inne.id, co: 'odloz', rzecz: inne.id, wersja: inne.wersja });
  }
  const rbRepo = await s.ruch('obserwator', { op: 'obs-repo-rb', co: 'poloz', rodzaj: 'repo/1', obszar: r.meta('obszar_fakty'), cechy: {
    pelna_nazwa: 'jozzpoly/reflexbrain-lab', nazwa: 'ReflexBrain-Lab', adres: 'https://github.com/Jozzpoly/ReflexBrain-Lab',
    strona: 'https://jozzpoly.github.io/ReflexBrain-Lab/', domyslna_nazwa: 'main', stan_na: '2026-12-24T11:00:00Z' } });
  assert.ok(rbRepo.ok);
  const lista = {
    format: 'lista/1',
    wersje: [
      { commit: sha(10), nazwa: 'Owner Field Lab', kiedy: '2026-11-10T12:00:00Z', adres: 'https://jozzpoly.github.io/ReflexBrain-Lab/probes/owner-field-lab.html' },
      { commit: sha(11), nazwa: 'World D1', kiedy: '2026-10-11T05:39:58Z', adres: 'https://jozzpoly.github.io/ReflexBrain-Lab/world-d1/' },
      { commit: sha(12), nazwa: 'Playmat S0', kiedy: '2026-10-11T19:22:07Z', adres: 'https://jozzpoly.github.io/ReflexBrain-Lab/playmat-s0/' },
    ],
  };
  const fetchFn = async (url) => {
    const u = new URL(url);
    if (u.hostname === 'raw.githubusercontent.com' && u.pathname === '/Jozzpoly/ReflexBrain-Lab/main/jaskinia-wersje.json') return new Response(JSON.stringify(lista), { status: 200 });
    if (u.hostname === 'jozzpoly.github.io' && u.pathname.startsWith('/ReflexBrain-Lab/')) return new Response(null, { status: 200 });
    throw new Error('nieoczekiwany adres: ' + url);
  };
  const w = await przebiegWersji(s, { fetchFn, teraz: T0 });
  assert.equal(w.ok, true, JSON.stringify(w.luki));
  assert.equal(w.nowe, 3);
  const dlaTwarzy = wersjeDlaTwarzy(s.wszystkie({ rodzaj: RODZAJ_WERSJI }), s).get(rbRepo.rzecz);
  assert.equal(dlaTwarzy.length, 3);
  assert.equal(dlaTwarzy[0].adres, 'https://jozzpoly.github.io/ReflexBrain-Lab/probes/owner-field-lab.html');
  assert.equal(dlaTwarzy[0].stan, 'zywa');
});
