// Sprawdziany budżetu wierszy (17 XI 2026): licznik, suma doby, dobowy bezpiecznik i wstęp obserwatora pod adres.
// To podłoga budowniczego, nie miara: prawdziwe liczby wierszy podaje dopiero baza na Cloudflare (nagłówek x-koszt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { liczacySql, Budzet, naglowekKosztu, LIMIT_KONTA, UDZIAL_AUTOMATU, drogaZadania } from './budzet.mjs';
import { Miejsce } from './miejsce-do.mjs';

// Baza, która podaje liczby wierszy tak jak baza Durable Object: na kursorze. Uproszczenie sprawdzianu: zapytanie
// zmieniające to jeden zapisany wiersz, a czytane wiersze pojawiają się dopiero po odczytaniu wyniku.
function sqlZLiczbami() {
  const sql = sqlZNode();
  return {
    exec(q, ...p) {
      const k = sql.exec(q, ...p);
      const pisze = /^\s*(INSERT|UPDATE|DELETE)/i.test(q);
      let odczytane = false;
      return {
        toArray() { odczytane = true; return k.toArray(); },
        get rowsRead() { return odczytane && !pisze ? k.toArray().length : 0; },
        get rowsWritten() { return pisze ? 1 : 0; },
      };
    },
  };
}

test('B1. licznik dolicza wiersze każdego zapytania, także te, które baza policzyła dopiero po odczytaniu wyniku', () => {
  const s = liczacySql(sqlZLiczbami());
  s.exec('CREATE TABLE t (a INTEGER)');
  s.exec('INSERT INTO t (a) VALUES (?)', 1);
  s.exec('INSERT INTO t (a) VALUES (?)', 2);
  assert.deepEqual(s.licznik, { czytane: 0, zapisane: 2 });
  const k = s.exec('SELECT a FROM t WHERE a > ?', 0);
  assert.equal(s.licznik.czytane, 0, 'przed odczytaniem wyniku baza nie policzyła jeszcze wierszy');
  assert.equal(k.toArray().length, 2);
  assert.deepEqual(s.licznik, { czytane: 2, zapisane: 2 });
  k.toArray();
  assert.equal(s.licznik.czytane, 2, 'drugi odczyt tego samego wyniku niczego nie dolicza');
  assert.equal(naglowekKosztu({ czytane: 2, zapisane: 5 }), 'wiersze-czytane=2; wiersze-zapisane=5');
});

test('B2. licznik bez liczb od bazy (sprawdziany w Node) stoi na zerze i niczego nie psuje', () => {
  const s = liczacySql(sqlZNode());
  s.exec('CREATE TABLE t (a INTEGER)');
  s.exec('INSERT INTO t (a) VALUES (?)', 1);
  assert.equal(s.exec('SELECT a FROM t WHERE a = ?', 1).toArray().length, 1);
  assert.deepEqual(s.licznik, { czytane: 0, zapisane: 0 });
});

test('B3. suma doby: zapisuje się po żądaniu, które coś zapisało; samo czytanie jej nie rusza; limit i nowa doba', () => {
  let teraz = Date.UTC(2026, 10, 17, 10, 0, 0);
  const sql = liczacySql(sqlZLiczbami());
  const r = new Rdzen(sql, { teraz: () => teraz });
  const b = new Budzet(r, sql.licznik, { limit: 8, teraz: () => teraz });
  const z1 = b.otworz();
  r.meta('cokolwiek');
  assert.equal(b.zamknij(z1).zapisane, 0);
  assert.equal(r.meta('budzet:2026-11-17'), null, 'czytanie nie zapisuje sumy');

  const z2 = b.otworz();
  r.ustawMeta('a', 1);
  r.ustawMeta('b', 2);
  assert.equal(b.zamknij(z2).zapisane, 2);
  assert.equal(JSON.parse(r.meta('budzet:2026-11-17')).zapisane, 2);
  assert.equal(b.dzis().zapisane, 3, 'sam zapis sumy też jest zapisem i dolicza się do doby');
  assert.equal(b.przekroczony(), false);

  // obiekt zasnął i wstał: nowa suma zaczyna od tego, co było zapisane trwale
  const b2 = new Budzet(r, sql.licznik, { limit: 8, teraz: () => teraz });
  assert.equal(b2.dzis().zapisane, 2);

  const z3 = b.otworz();
  for (let i = 0; i < 5; i++) r.ustawMeta('c' + i, i);
  b.zamknij(z3);
  assert.equal(b.przekroczony(), true);
  assert.match(b.odmowa().blad, /dobowego limitu \(8\)/);
  assert.equal(b.odmowa().status, 429);
  assert.deepEqual(b.opis().limit_konta, LIMIT_KONTA);

  teraz += 24 * 60 * 60 * 1000;
  assert.equal(b.dzis().dzien, '2026-11-18');
  assert.equal(b.dzis().zapisane, 0, 'nowa doba liczy od zera');
  assert.deepEqual(b.opis().wczoraj, { dzien: '2026-11-17', czytane: JSON.parse(r.meta('budzet:2026-11-17')).czytane, zapisane: 8 }, 'a opis pamięta poprzednią');
  assert.equal(b.przekroczony(), false);
  assert.equal(new Budzet(r, sql.licznik, { limit: 'nie liczba' }).limit, null, 'zły limit znaczy: tylko licz');
});

test('B4. Miejsce z limitem: po jego wyczerpaniu ruch dostaje 429 ze zdaniem dlaczego, czytanie działa, każda odpowiedź niesie koszt', async () => {
  const baza = sqlZLiczbami();
  const naglowki = { 'x-kto': 'jozz', 'x-origin': 'https://przyklad.test', 'content-type': 'application/json' };
  const zad = (obiekt, sciezka, opcje = {}) => obiekt.fetch(new Request('https://przyklad.test' + sciezka, { ...opcje, headers: naglowki }));
  // pierwsze Miejsce bez limitu: zasiew przy pierwszym wejściu sam kosztuje, więc najpierw mierzymy, ile
  const bezLimitu = new Miejsce({ storage: { sql: baza } }, { WLASCICIEL: 'jozz', PODGLAD: 'tak' });
  const pierwsza = await zad(bezLimitu, '/api/srodowisko/opis');
  assert.match(pierwsza.headers.get('x-koszt'), /^wiersze-czytane=\d+; wiersze-zapisane=\d+$/);
  const poZasiewie = (await pierwsza.json()).budzet;
  assert.ok(poZasiewie.zapisane > 0, 'zasiew został policzony');
  assert.equal(poZasiewie.limit_miejsca, null);

  // to samo Miejsce po uśpieniu, tym razem z limitem o kilkadziesiąt wierszy wyższym niż dotychczasowa suma
  const limit = poZasiewie.zapisane + 40;
  const zLimitem = new Miejsce({ storage: { sql: baza } }, { WLASCICIEL: 'jozz', PODGLAD: 'tak', BUDZET_ZAPISOW_NA_DOBE: String(limit) });
  let odmowa = null, ruchow = 0;
  for (let i = 0; i < 100 && !odmowa; i++) {
    const o = await zad(zLimitem, '/api/srodowisko/ruch', { method: 'POST', body: JSON.stringify({ op: 'budzet-' + i, co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'slowo ' + i, dotyczy: [] } }) });
    if (o.status === 429) odmowa = o;
    else { assert.equal(o.status, 200, await o.clone().text()); assert.match(o.headers.get('x-koszt'), /wiersze-zapisane=[1-9]/); ruchow++; }
  }
  assert.ok(ruchow >= 1, 'przed limitem ruchy przechodzą');
  assert.ok(odmowa, 'limit w końcu zatrzymuje ruch');
  const tresc = await odmowa.json();
  assert.match(tresc.blad, new RegExp('dobowego limitu \\(' + limit + '\\)'));
  assert.match(tresc.blad, /czytanie działa dalej/);
  const czytanie = await zad(zLimitem, '/co-tu-jest');
  assert.equal(czytanie.status, 200);
  const tekst = await czytanie.text();
  assert.match(tekst, /Budżet tego Miejsca dziś/);
  assert.match(tekst, /LIMIT TEGO MIEJSCA JEST WYCZERPANY/);
});

test('B5. obserwator chodzi tylko pod adresami z listy: gdzie indziej nie ustawia alarmu, alarm gaśnie, a ręczne drzwi mówią 503', async () => {
  const st = { alarm: null };
  const ctx = () => ({ storage: { sql: sqlZNode(), getAlarm: async () => st.alarm, setAlarm: async (t) => { st.alarm = t; } } });
  const env = { OBSERWATOR: 'tak', OBSERWATOR_ADRESY: 'fable-srodowisko-, fable-automat-faktow-', WLASCICIEL: 'jozz', PODGLAD: 'tak' };
  const zad = (obiekt, host, sciezka, metoda = 'GET') => obiekt.fetch(new Request(`https://${host}${sciezka}`, { method: metoda, headers: { 'x-kto': 'jozz', 'x-origin': `https://${host}` } }));

  const obcy = new Miejsce(ctx(), env);
  await zad(obcy, 'inna-galaz-jaskinia.przyklad.test', '/api/srodowisko/puls');
  assert.equal(st.alarm, null, 'pod adresem spoza listy alarm nie powstaje');
  const reczne = await zad(obcy, 'inna-galaz-jaskinia.przyklad.test', '/api/srodowisko/obejdz', 'POST');
  assert.equal(reczne.status, 503);
  assert.match(await reczne.text(), /nie ma wstępu pod ten adres/);
  await obcy.alarm();
  assert.equal(st.alarm, null, 'alarm, który został po dawnym ustawieniu, gaśnie');

  const swoj = new Miejsce(ctx(), env);
  await zad(swoj, 'fable-srodowisko-jaskinia.przyklad.test', '/api/srodowisko/puls');
  assert.ok(st.alarm > 0, 'pod adresem z listy alarm jest ustawiony');

  // bez listy obserwator chodzi wszędzie, gdzie jest włączony (tak jak dotąd)
  st.alarm = null;
  const bezListy = new Miejsce(ctx(), { OBSERWATOR: 'tak', WLASCICIEL: 'jozz', PODGLAD: 'tak' });
  await zad(bezListy, 'cokolwiek.przyklad.test', '/api/srodowisko/puls');
  assert.ok(st.alarm > 0);
});

test('B5. Miejsce, które zjadło znaczną część puli CAŁEGO konta, mówi to samo z siebie', async () => {
  // Licznik przeczytanych wierszy stał w opisie od początku i nikt na niego nie spojrzał, dopóki 17 XI 2026
  // o 17:53 UTC konto nie stanęło na limicie ODCZYTÓW: pięć podglądów naraz zaczęło oddawać 500. Liczba bez
  // wyzwalacza nie jest ostrzeżeniem. Pytamy z dwóch stron: że milczy, gdy jest spokojnie, i krzyczy, gdy nie.
  const { ostrzezenieBudzetu, udzialKonta } = await import('./opis.mjs');
  const limit_konta = { czytane: 5000000, zapisane: 100000 };
  assert.equal(ostrzezenieBudzetu({ czytane: 10000, limit_konta }), '', 'przy zwykłym ruchu nie straszy');
  assert.equal(ostrzezenieBudzetu({ czytane: 999999, limit_konta }), '', 'tuż pod progiem też nie');
  const duzo = ostrzezenieBudzetu({ czytane: 2500000, limit_konta });
  assert.match(duzo, /50% dobowej puli CAŁEGO konta/);
  assert.match(duzo, /wszystkich Miejscach naraz/, 'i mówi, co się stanie innym, bo to jest cała rzecz');
  assert.equal(Math.round(udzialKonta({ czytane: 1250000, limit_konta }) * 100), 25);
  assert.equal(udzialKonta(null), 0);
  assert.equal(ostrzezenieBudzetu(null), '');
});

test('B6. obserwator ma w dobowym limicie swój udział: po nim nie zaczyna koła, a ręka właściciela pisze dalej', async () => {
  const baza = sqlZLiczbami();
  const st = { alarm: null };
  const ctx = () => ({ storage: { sql: baza, getAlarm: async () => st.alarm, setAlarm: async (t) => { st.alarm = t; } } });
  const naglowki = { 'x-kto': 'jozz', 'x-origin': 'https://przyklad.test', 'content-type': 'application/json' };
  const zad = (obiekt, sciezka, opcje = {}) => obiekt.fetch(new Request('https://przyklad.test' + sciezka, { ...opcje, headers: naglowki }));
  const ruch = (obiekt, i) => zad(obiekt, '/api/srodowisko/ruch', { method: 'POST', body: JSON.stringify({ op: 'udzial-ruch-' + i, co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'slowo ' + i, dotyczy: [] } }) });
  const budzet = async (obiekt) => (await (await zad(obiekt, '/api/srodowisko/opis')).json()).budzet;

  // zasiew przy pierwszym wejściu sam kosztuje, więc najpierw mierzymy go w Miejscu bez limitu
  const bezLimitu = new Miejsce(ctx(), { WLASCICIEL: 'jozz', PODGLAD: 'tak' });
  const poZasiewie = (await budzet(bezLimitu)).zapisane;
  assert.equal((await budzet(bezLimitu)).limit_automatu, null, 'bez limitu Miejsca automat nie ma progu');
  assert.equal((await budzet(bezLimitu)).automat_czeka, false);

  // limit dobrany tak, żeby udział automatu leżał kilkadziesiąt wierszy nad zasiewem
  const limit = Math.ceil((poZasiewie + 60) / UDZIAL_AUTOMATU);
  const m = new Miejsce(ctx(), { WLASCICIEL: 'jozz', PODGLAD: 'tak', OBSERWATOR: 'tak', BUDZET_ZAPISOW_NA_DOBE: String(limit) });
  let kol = 0;
  m._obejdz = async () => { kol++; return { zrodlo: 'api' }; };
  const b0 = await budzet(m);
  assert.equal(b0.limit_automatu, Math.floor(limit * UDZIAL_AUTOMATU));
  assert.equal(b0.automat_czeka, false);
  await m.alarm();
  assert.equal(kol, 1, 'pod progiem obserwator zaczyna koło');

  // ktoś pisze, aż Miejsce przejdzie udział automatu (do limitu Miejsca jeszcze daleko)
  let i = 0;
  for (; i < 200 && !(await budzet(m)).automat_czeka; i++) assert.equal((await ruch(m, i)).status, 200);
  const b1 = await budzet(m);
  assert.equal(b1.automat_czeka, true, 'udział automatu wyczerpany');
  assert.equal(b1.przekroczony, false, 'limit Miejsca nie jest wyczerpany');
  await m.alarm();
  assert.equal(kol, 1, 'po swoim udziale obserwator nie zaczyna koła');
  assert.ok(st.alarm > 0, 'ale budzik zostaje ustawiony: jutro obserwator wraca sam');

  // ręka właściciela pisze dalej, a /co-tu-jest mówi, kto czeka
  assert.equal((await ruch(m, 'po-progu-automatu')).status, 200, 'ręka nie dostaje odmowy przez automat');
  const tekst = await (await zad(m, '/co-tu-jest')).text();
  assert.match(tekst, /Obserwator faktów czeka do północy UTC/);
  assert.doesNotMatch(tekst, /LIMIT TEGO MIEJSCA JEST WYCZERPANY/);
});

test('B7. opis budżetu niesie rozmiar bazy i sufity planu; zdanie mówi, ile z sufitu zajęte; bez rozmiaru zdania nie ma', async () => {
  const { rozmiarBazy, SUFIT_BAZY } = await import('./budzet.mjs');
  const { zdanieRozmiaru } = await import('./opis.mjs');
  const sql = sqlZNode();
  const zRozmiarem = { exec: (q, ...p) => sql.exec(q, ...p), get databaseSize() { return 123456789; } };
  const r = new Rdzen(zRozmiarem, { wlasciciel: 'jozz' });
  const b = new Budzet(r, { czytane: 0, zapisane: 0 });
  assert.equal(rozmiarBazy(r), 123456789);
  assert.deepEqual([b.opis().rozmiar_bazy, b.opis().sufit_bazy], [123456789, SUFIT_BAZY]);
  assert.match(zdanieRozmiaru(b.opis()), /zajmuje 123,5 MB z 1000,0 MB.*\(12,3%\).*5000,0 MB/);
  // baza w Node rozmiaru nie podaje: null i brak zdania, nic się nie wywraca
  const r2 = new Rdzen(sqlZNode(), { wlasciciel: 'jozz' });
  const b2 = new Budzet(r2, { czytane: 0, zapisane: 0 });
  assert.equal(b2.opis().rozmiar_bazy, null);
  assert.equal(zdanieRozmiaru(b2.opis()), '');
});

// 25 XII 2026: dom padł o 0:20, a suma doby nie mówiła, co ją zjadło
test('B8. opis mówi, którędy schodzi pula: żądania z różnymi id to jedna droga, obudzenie obiektu osobno, a po zaśnięciu i po północy nic nie ginie', () => {
  const d = (m, u) => drogaZadania(m, new URL('https://dom.test' + u)), id = '1jwahfvwh9hanxymxwjs3412vg'; assert.deepEqual([d('GET', '/api/srodowisko/spis?rodzaj=gosc/1&ile=5'), d('GET', '/rzecz/coopege-' + id), d('GET', '/api/praca/' + id), d('POST', '/api/srodowisko/ruch'), d('GET', '/gosc/' + 'a'.repeat(64)), d('GET', '/api/srodowisko/spis?od=7')],
    ['/api/srodowisko/spis gosc/1', '/rzecz/<id>', '/api/praca/<id>', 'POST /api/srodowisko/ruch', '/gosc/<zapis>', '/api/srodowisko/spis od']);
  let teraz = Date.UTC(2026, 11, 25, 10); const sql = liczacySql(sqlZLiczbami()), r = new Rdzen(sql, { teraz: () => teraz }), b = new Budzet(r, sql.licznik, { teraz: () => teraz });
  for (let i = 0; i < 3; i++) { const z = b.otworz(); r.ustawMeta('a' + i, i); b.zamknij(z, 'POST /api/srodowisko/ruch'); } b.dolicz('rozruch obiektu', { czytane: 5000, zapisane: 0 }); const z = b.otworz(); r.ustawMeta('x', 1); b.zamknij(z, '/api/x');
  const pierwsze = b.opis().drogi; assert.deepEqual([pierwsze[0].droga, pierwsze[0].czytane, pierwsze.find((x) => x.droga === 'POST /api/srodowisko/ruch').razy], ['rozruch obiektu', 5000, 3]);
  const b2 = new Budzet(r, sql.licznik, { teraz: () => teraz }); assert.deepEqual(b2.opis().drogi, pierwsze, 'obiekt zasnął i wstał'); for (let i = 0; i < 100; i++) b2.dolicz('/droga' + i, { czytane: 1 }); assert.ok(b2.drogi.size <= 61); assert.ok(b2.drogi.get('inne')[0] > 30);
  teraz += 86400000; const jutro = new Budzet(r, sql.licznik, { teraz: () => teraz }); assert.deepEqual(jutro.opis().drogi, []); assert.equal(jutro.opis().wczoraj.drogi[0].droga, 'rozruch obiektu');
});

test('B9. odczyty bez zapisu też zostają: po czterystu wierszach suma idzie do trwałego zapisu, więc zaśnięcie obiektu ich nie gubi', () => {
  const teraz = Date.UTC(2026, 11, 25, 10), sql = liczacySql(sqlZLiczbami()), r = new Rdzen(sql, { teraz: () => teraz }), b = new Budzet(r, sql.licznik, { teraz: () => teraz });
  const czyta = (ile) => { const z = b.otworz(); sql.licznik.czytane += ile; b.zamknij(z, '/api/srodowisko/spis slowo/1'); }; czyta(150); czyta(150); assert.equal(r.meta('budzet:2026-12-25'), null, 'trzysta czeka w pamięci'); czyta(150);
  const b2 = new Budzet(r, sql.licznik, { teraz: () => teraz }); assert.ok(b2.dzis().czytane >= 450, 'obiekt zasnął i wstał'); assert.deepEqual(b2.opis().drogi.map((d) => [d.droga, d.razy, d.czytane]), [['/api/srodowisko/spis slowo/1', 3, 450]]);
});

test('B10. przy drogim pytaniu dom pamięta, kto je zadał: tanie nie zostawiają śladu, gość imion nie widzi, a po zaśnięciu i po północy nic się nie miesza', () => {
  let teraz = Date.UTC(2026, 11, 25, 10); const sql = liczacySql(sqlZLiczbami()), r = new Rdzen(sql, { teraz: () => teraz }), nowy = () => new Budzet(r, sql.licznik, { teraz: () => teraz }), b = nowy();
  const pyta = (x, kto, ile, droga = '/api/srodowisko/spis') => { const z = x.otworz(); sql.licznik.czytane += ile; x.zamknij(z, droga, kto); };
  pyta(b, 'agent-a', 12000); pyta(b, 'agent-a', 13000); pyta(b, 'gość', 5000, '/warsztat'); pyta(b, 'jozz', 999);
  const drogie = (x) => x.opis({ mieszkaniec: true }).drogie.map((d) => [d.droga, d.razy, d.czytane]), oczekiwane = [['agent-a · /api/srodowisko/spis', 2, 25000], ['gość · /warsztat', 1, 5000]];
  assert.deepEqual(drogie(b), oczekiwane); assert.equal(Object.hasOwn(b.opis(), 'drogie'), false, 'bez wejścia imion nie widać'); assert.deepEqual(drogie(nowy()), oczekiwane, 'obiekt zasnął i wstał');
  const c = nowy(); for (let i = 0; i < 90; i++) pyta(c, 'agent-' + i, 2000); assert.ok(c.drogie.size <= 41); teraz += 86400000; assert.equal(Object.hasOwn(nowy().opis({ mieszkaniec: true }), 'drogie'), false, 'nowa doba zaczyna od zera');
});
