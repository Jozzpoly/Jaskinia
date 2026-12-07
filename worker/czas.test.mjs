// Sprawdziany maszyny czasu (7 XII 2026, Opus Code). Platformy tu nie ma: dziennik zmian bazy udaje mała atrapa
// z tymi samymi trzema metodami, więc te sprawdziany pilnują NASZEJ logiki (kto, kiedy, co do czego, ślad), a to, czy
// Cloudflare naprawdę odtwarza bazę, sprawdza się na podglądzie gałęzi (lokalnie dziennika zmian nie ma).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sqlZNode } from './sql-node.mjs';
import { Rdzen, skrot } from './miejsce.mjs';
import worker from './index.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { ADRES_CZASU, ZASIEG_MS, NAJWIECEJ_PUNKTOW, punkty, dopiszPunkt, celOdtworzenia, dopiszOdtworzenie, powodBrakuChwili } from './czas.mjs';

const DZIEN = 24 * 60 * 60 * 1000;

function dziennikZmian() {
  const d = { wywolania: [], nr: 0 };
  d.getCurrentBookmark = async () => { d.wywolania.push('teraz'); return 'zakladka-' + String(++d.nr).padStart(4, '0'); };
  d.getBookmarkForTime = async (t) => { d.wywolania.push(['chwila', Number(t)]); return 'zakladka-chwila-' + Number(t); };
  d.onNextSessionRestoreBookmark = async (z) => { d.wywolania.push(['odtworz', z]); return 'zakladka-cofniecia-0001'; };
  return d;
}

function obiekt({ sql = sqlZNode(), pitr = true, env = {}, dziennik = dziennikZmian() } = {}) {
  const przerwania = [];
  const ctx = { id: 'obiekt-probny', storage: { sql, ...(pitr ? dziennik : {}) }, abort: (m) => przerwania.push(m) };
  const m = new Miejsce(ctx, { WLASCICIEL: 'jozz', ...env });
  return { m, sql, dziennik, przerwania };
}

const zad = (m, sciezka, { metoda = 'GET', kto = 'jozz', cialo, naglowki = {} } = {}) => m.fetch(new Request('https://przyklad.test' + sciezka, {
  method: metoda, headers: { 'x-kto': kto, 'content-type': 'application/json', ...naglowki }, ...(cialo !== undefined ? { body: JSON.stringify(cialo) } : {}),
}));
const czekaj = (ms) => new Promise((r) => setTimeout(r, ms));

test('C1. bez dziennika zmian (lokalnie) maszyna czasu mówi to wprost, zamiast udawać', async () => {
  const { m } = obiekt({ pitr: false });
  const o = await (await zad(m, ADRES_CZASU)).json();
  assert.equal(o.ok, true);
  assert.equal(o.umie, false);
  assert.match(o.czemu_nie, /dziennika zmian/);
  for (const s of ['/cofnij', '/punkt']) {
    const r = await zad(m, ADRES_CZASU + s, { metoda: 'POST', cialo: { do: Date.now() - 60000 } });
    assert.equal(r.status, 501, s);
    assert.match((await r.json()).blad, /tylko na Cloudflare/);
  }
});

test('C2. tylko właściciel: cofnięcie dotyka całego domu, razem z cudzą pracą', async () => {
  const { m, dziennik } = obiekt();
  for (const [s, metoda] of [['', 'GET'], ['/punkt', 'POST'], ['/cofnij', 'POST']]) {
    const r = await zad(m, ADRES_CZASU + s, { metoda, kto: 'agent', cialo: metoda === 'POST' ? { do: Date.now() - 60000 } : undefined });
    assert.equal(r.status, 403, s);
  }
  const bez = await zad(m, ADRES_CZASU, { kto: '' });
  assert.equal(bez.status, 403);
  assert.ok(!dziennik.wywolania.some((w) => Array.isArray(w) && w[0] === 'odtworz'), 'nikt obcy niczego nie odtworzył');
});

test('C3. punkt właściciela leży na liście z zakładką i numerem aktu; podgląd chwili niczego nie cofa', async () => {
  const { m, dziennik } = obiekt();
  const r = await (await zad(m, ADRES_CZASU + '/punkt', { metoda: 'POST', cialo: { nazwa: 'przed Żniwiarzem' } })).json();
  assert.equal(r.ok, true);
  assert.equal(r.punkt.rodzaj, 'reczny');
  assert.match(r.punkt.zakladka, /^zakladka-\d{4}$/);
  const lista = await (await zad(m, ADRES_CZASU)).json();
  assert.equal(lista.umie, true);
  assert.match(lista.teraz.zakladka, /^zakladka-/);
  assert.ok(lista.punkty.some((p) => p.nazwa === 'przed Żniwiarzem' && p.zakladka === r.punkt.zakladka && p.kto === 'jozz'));
  assert.ok(Date.parse(lista.najdalej) <= Date.now() - ZASIEG_MS + 5000);
  // podgląd chwili bez cofania: zakładka z platformy, nic nie odtworzone
  const godzina = Date.now() - 60 * 60 * 1000;
  const pod = await (await zad(m, ADRES_CZASU + '?chwila=' + new Date(godzina).toISOString())).json();
  assert.equal(pod.chwila.zakladka, 'zakladka-chwila-' + godzina);
  assert.match((await (await zad(m, ADRES_CZASU + '?chwila=jutro')).json()).chwila.blad, /nie rozumiem/);
  assert.match((await (await zad(m, ADRES_CZASU + '?chwila=' + (Date.now() + 60000))).json()).chwila.blad, /przyszłości/);
  assert.ok(!dziennik.wywolania.some((w) => Array.isArray(w) && w[0] === 'odtworz'), 'podgląd chwili niczego nie odtworzył');
});

test('C4. cofnięcie do chwili: zakładka z platformy, odpowiedź z zakładką cofnięcia, potem restart obiektu', async () => {
  const { m, dziennik, przerwania } = obiekt();
  const chwila = Date.now() - 60 * 60 * 1000;
  const r = await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: new Date(chwila).toISOString() } });
  assert.equal(r.status, 200, await r.clone().text());
  const o = await r.json();
  assert.equal(o.zakladka, 'zakladka-chwila-' + chwila);
  assert.equal(o.zakladka_cofniecia, 'zakladka-cofniecia-0001');
  assert.match(o.jak_cofnac, /zakladka-cofniecia-0001/);
  assert.deepEqual(dziennik.wywolania.filter((w) => Array.isArray(w) && w[0] === 'odtworz'), [['odtworz', 'zakladka-chwila-' + chwila]]);
  // drugie cofnięcie i zwykła zmiana czekają, bo i tak by zniknęły
  assert.equal((await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: chwila } })).status, 409);
  assert.equal((await zad(m, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'x', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'x' } } })).status, 503);
  assert.equal(przerwania.length, 0, 'odpowiedź wychodzi przed restartem');
  await czekaj(320);
  assert.equal(przerwania.length, 1);
  assert.match(przerwania[0], /maszyna czasu/);
});

test('C5. prośba o cofnięcie: dokładnie jedno z trzech, chwila z przeszłości i nie dalej niż 30 dni', () => {
  const teraz = Date.parse('2026-12-07T20:00:00Z');
  const ok = (c) => celOdtworzenia(c, { teraz });
  assert.match(ok({}).blad, /dokładnie jedno/);
  assert.match(ok({ do: teraz - 1000 * 60, zakladka: 'zakladka-0001' }).blad, /dokładnie jedno/);
  assert.match(ok({ do: teraz + 60000 }).blad, /przyszłości/);
  assert.match(ok({ do: teraz - 31 * DZIEN }).blad, /30 dni/);
  assert.match(ok({ do: 'wczoraj' }).blad, /nie rozumiem/);
  assert.match(ok({ zakladka: 'zła zakładka!' }).blad, /zakładka/);
  assert.equal(ok({ do: '2026-12-07T18:00:00Z' }).kiedy, Date.parse('2026-12-07T18:00:00Z'));
  assert.equal(ok({ zakladka: 'zakladka-0007' }).zakladka, 'zakladka-0007');
  const lista = [
    { id: '000001765130000000', rodzaj: 'reczny', nazwa: 'a', kiedy: '2026-12-07T18:00:00.000Z', zakladka: 'zakladka-0003', obiekt: 'obiekt-probny' },
    { id: '000001765130000001', rodzaj: 'odtworzenie', nazwa: 'b', kiedy: '2026-12-07T19:00:00.000Z', zakladka: 'zakladka-0004', zakladka_cofniecia: 'zakladka-0005', obiekt: 'obiekt-probny' },
    { id: '000001765130000002', rodzaj: 'reczny', nazwa: 'c', kiedy: '2026-12-07T19:30:00.000Z', zakladka: 'zakladka-0006', obiekt: 'inny-obiekt' },
  ];
  assert.equal(celOdtworzenia({ punkt: lista[0].id }, { teraz, listaPunktow: lista, obiekt: 'obiekt-probny' }).zakladka, 'zakladka-0003');
  assert.equal(celOdtworzenia({ punkt: lista[1].id }, { teraz, listaPunktow: lista, obiekt: 'obiekt-probny' }).zakladka, 'zakladka-0005', 'punkt odtworzenia cofa odtworzenie');
  assert.match(celOdtworzenia({ punkt: lista[2].id }, { teraz, listaPunktow: lista, obiekt: 'obiekt-probny' }).blad, /innego obiektu/);
  assert.match(celOdtworzenia({ punkt: 'nie-ma' }, { teraz, listaPunktow: lista }).blad, /nie ma punktu/);
});

test('C6. ślad odtworzenia trafia dopiero do odtworzonej bazy: stary obiekt odpowiada 409, nowy zapisuje', async () => {
  const sql = sqlZNode();
  const { m } = obiekt({ sql });
  const o = await (await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 2 * 60 * 60 * 1000 } })).json();
  const slad = { kiedy: o.kiedy, do: o.do, zakladka: o.zakladka, zakladka_cofniecia: o.zakladka_cofniecia };
  const z = (obj, naglowki) => zad(obj, ADRES_CZASU + '/zapisz-odtworzenie', { metoda: 'POST', cialo: slad, naglowki });
  assert.equal((await z(m, {})).status, 404, 'z zewnątrz (bez nagłówka Workera) tej ścieżki nie ma');
  assert.equal((await z(m, { 'x-wewnetrzne': 'tak' })).status, 409, 'stary obiekt żyje jeszcze w starym stanie');
  // restart: nowy obiekt na tej samej bazie
  const { m: po } = obiekt({ sql });
  const w = await z(po, { 'x-wewnetrzne': 'tak' });
  assert.equal(w.status, 200, await w.clone().text());
  const lista = (await (await zad(po, ADRES_CZASU)).json()).punkty;
  const p = lista.find((x) => x.rodzaj === 'odtworzenie');
  assert.ok(p, 'ślad leży na liście');
  assert.equal(p.zakladka_cofniecia, 'zakladka-cofniecia-0001');
  assert.equal(p.kiedy, o.kiedy);
  // cofnięcie odtworzenia po punkcie
  const c = await (await zad(po, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { punkt: p.id } })).json();
  assert.equal(c.zakladka, 'zakladka-cofniecia-0001');
});

test('C7. każda nowa wersja kodu zostawia punkt przed swoim pierwszym ruchem, raz', async () => {
  const sql = sqlZNode();
  const a = obiekt({ sql, env: { WERSJA_KODU: { id: 'wersja-1-abcdef', tag: 'pierwsza' } } });
  await zad(a.m, ADRES_CZASU + '/punkt', { metoda: 'POST', cialo: { nazwa: 'ręczny' } });
  assert.equal(a.dziennik.wywolania[0], 'teraz', 'zakładka wersji wzięta przed czymkolwiek innym');
  await zad(a.m, ADRES_CZASU);
  let lista = (await (await zad(a.m, ADRES_CZASU)).json()).punkty;
  assert.equal(lista.filter((p) => p.rodzaj === 'wersja').length, 1);
  const pw = lista.find((p) => p.rodzaj === 'wersja');
  assert.equal(pw.zakladka, 'zakladka-0001');
  assert.match(pw.nazwa, /pierwsza/);
  // restart tej samej wersji: bez nowego punktu
  const b = obiekt({ sql, env: { WERSJA_KODU: { id: 'wersja-1-abcdef', tag: 'pierwsza' } } });
  await zad(b.m, ADRES_CZASU);
  // nowa wersja: nowy punkt
  const c = obiekt({ sql, env: { WERSJA_KODU: { id: 'wersja-2-123456' } } });
  lista = (await (await zad(c.m, ADRES_CZASU)).json()).punkty;
  assert.equal(lista.filter((p) => p.rodzaj === 'wersja').length, 2);
  assert.ok(lista.some((p) => p.rodzaj === 'wersja' && /wersja-2/.test(p.nazwa)));
});

test('C8. cofnięcie działa także po wyczerpaniu dobowego limitu zapisów: to droga wyjścia właśnie wtedy', async () => {
  const { m } = obiekt({ env: { BUDZET_ZAPISOW_NA_DOBE: '1' } });
  m.budzet.przekroczony = () => true;
  const zwykla = await zad(m, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'y', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'y' } } });
  assert.equal(zwykla.status, 429, 'zwykła zmiana stoi na bezpieczniku');
  const r = await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60000 } });
  assert.equal(r.status, 200, await r.clone().text());
  await czekaj(300);
});

test('C9. Worker dopisuje ślad, czekając, aż stary obiekt ustąpi; inny błąd przerywa od razu', async () => {
  const odpowiedzi = [409, 409, 200];
  const wyslane = [];
  const w = await dopiszOdtworzenie(async (s) => { wyslane.push(s); return { status: odpowiedzi.shift() }; }, { zakladka_cofniecia: 'zakladka-0009' }, { czekaj: async () => {} });
  assert.deepEqual(w, { ok: true, proba: 3 });
  assert.equal(wyslane.length, 3);
  assert.deepEqual(await dopiszOdtworzenie(async () => ({ status: 500 }), {}, { czekaj: async () => {} }), { ok: false, status: 500 });
  assert.deepEqual(await dopiszOdtworzenie(async () => ({ status: 409 }), {}, { czekaj: async () => {}, proby: 3 }), { ok: false, status: 409 });
  let rzucone = 0;
  assert.deepEqual(await dopiszOdtworzenie(async () => { if (rzucone++ < 2) throw new Error('obiekt w restarcie'); return { status: 200 }; }, {}, { czekaj: async () => {} }), { ok: true, proba: 3 });
});

test('C10. punkty starsze niż 30 dni i nadmiar ponad limit są wydalane; każdy wpis mieści się w wwozie', () => {
  const r = new Rdzen(sqlZNode());
  const teraz = Date.parse('2026-12-07T20:00:00Z');
  dopiszPunkt(r, { rodzaj: 'reczny', nazwa: 'stary', zakladka: 'zakladka-0001' }, teraz - 40 * DZIEN);
  dopiszPunkt(r, { rodzaj: 'reczny', nazwa: 'świeży', zakladka: 'zakladka-0002' }, teraz - DZIEN);
  dopiszPunkt(r, { rodzaj: 'reczny', nazwa: 'x'.repeat(5000), zakladka: 'zakladka-0003' }, teraz);
  const lista = punkty(r);
  assert.deepEqual(lista.map((p) => p.nazwa.slice(0, 6)), ['xxxxxx', 'świeży']);
  for (const w of r.q(`SELECT wartosc FROM meta WHERE klucz LIKE 'czas:punkt:%'`)) assert.ok(w.wartosc.length <= 4000, 'wwóz przyjmuje meta do 4000 znaków');
  for (let i = 0; i < NAJWIECEJ_PUNKTOW + 5; i++) dopiszPunkt(r, { rodzaj: 'reczny', nazwa: 'p' + i, zakladka: 'zakladka-0004' }, teraz + i);
  assert.equal(punkty(r).length, NAJWIECEJ_PUNKTOW);
  assert.equal(r.meta('czas:punkt:' + String(teraz - 40 * DZIEN).padStart(15, '0')), null, 'pamięć instancji wie o wydaleniu');
  assert.throws(() => dopiszPunkt(r, { rodzaj: 'cokolwiek' }, teraz), /nieznany rodzaj/);
});

test('C11. droga przez Workera: klient nie podrobi nagłówka wewnętrznego, a ślad odtworzenia idzie po odpowiedzi', async () => {
  const KLUCZ = 'klucz-wlasciciela-do-sprawdzianu-czasu-0001';
  const doObiektu = [];
  let sladow = 0;
  const env = {
    PODGLAD: 'nie', WLASCICIEL: 'jozz', KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: async (z) => {
      const sciezka = new URL(z.url).pathname;
      doObiektu.push({ sciezka, kto: z.headers.get('x-kto'), wewn: z.headers.get('x-wewnetrzne'), cialo: z.method === 'POST' ? await z.clone().text() : '' });
      if (sciezka === ADRES_CZASU + '/cofnij') return new Response(JSON.stringify({ ok: true, kiedy: '2026-12-07T20:00:00.000Z', do: 'chwila 2026-12-07T19:00:00.000Z', zakladka: 'zakladka-0001', zakladka_cofniecia: 'zakladka-0002' }), { headers: { 'content-type': 'application/json' } });
      if (sciezka === ADRES_CZASU + '/zapisz-odtworzenie') return new Response('{}', { status: ++sladow < 2 ? 409 : 200 });
      return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
    } }) },
  };
  const czekamy = [];
  const ctx = { waitUntil: (p) => czekamy.push(p) };
  const r = await worker.fetch(new Request('https://przyklad.test' + ADRES_CZASU + '/cofnij', {
    method: 'POST', headers: { authorization: 'Bearer ' + KLUCZ, 'x-wewnetrzne': 'tak', 'content-type': 'application/json' }, body: JSON.stringify({ do: '2026-12-07T19:00:00Z' }),
  }), env, ctx);
  assert.equal(r.status, 200);
  assert.equal(doObiektu[0].kto, 'jozz');
  assert.equal(doObiektu[0].wewn, null, 'nagłówek wewnętrzny od klienta nie dochodzi do obiektu');
  assert.equal(czekamy.length, 1, 'ślad idzie po odpowiedzi, w tle');
  await Promise.all(czekamy);
  const slady = doObiektu.filter((x) => x.sciezka === ADRES_CZASU + '/zapisz-odtworzenie');
  assert.equal(slady.length, 2, 'pierwsza próba trafia w stary obiekt (409), druga w odtworzony');
  assert.ok(slady.every((x) => x.wewn === 'tak' && x.kto === 'jozz'));
  assert.equal(JSON.parse(slady[1].cialo).zakladka_cofniecia, 'zakladka-0002');
  // inne ścieżki maszyny czasu nie zostawiają śladu
  czekamy.length = 0;
  await worker.fetch(new Request('https://przyklad.test' + ADRES_CZASU + '/punkt', { method: 'POST', headers: { authorization: 'Bearer ' + KLUCZ }, body: '{}' }), env, ctx);
  assert.equal(czekamy.length, 0);
  // bez klucza Worker nie wpuszcza do maszyny czasu wcale
  const bez = await worker.fetch(new Request('https://przyklad.test' + ADRES_CZASU, {}), env, ctx);
  assert.equal(bez.status, 401);
});

test('C12. odmowy platformy (zapisane z podglądu 7 XII) dostają wyjaśnienie, co zrobić; trasa je podaje', async () => {
  assert.match(powodBrakuChwili('Requested time is before this database existed.'), /punktem z listy/);
  assert.match(powodBrakuChwili('This database has no history.'), /za chwilę/);
  assert.equal(powodBrakuChwili('coś innego'), null);
  const d = dziennikZmian();
  d.getBookmarkForTime = async () => { throw new Error('Requested time is before this database existed.'); };
  const { m } = obiekt({ dziennik: d });
  const r = await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60000 } });
  assert.equal(r.status, 400);
  assert.match((await r.json()).co_zrobic, /punktem z listy/);
  const pod = await (await zad(m, ADRES_CZASU + '?chwila=' + (Date.now() - 60000))).json();
  assert.match(pod.chwila.co_zrobic, /punktem z listy/);
});

// --- poprawki po wrogim przeglądzie (7 XII 2026): 144-A, 144-B, 144-C, 144-D --------------------------------------------------

test('C13. dwa cofnięcia naraz: jedno 200, drugie 409, a platforma dostaje jedno odtworzenie (144-A)', async () => {
  const { m, dziennik } = obiekt();
  const [a, b] = await Promise.all([
    zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60 * 60 * 1000 } }),
    zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 2 * 60 * 60 * 1000 } }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(dziennik.wywolania.filter((w) => Array.isArray(w) && w[0] === 'odtworz').length, 1);
  // nieudane cofnięcie zdejmuje zamek
  const { m: m2 } = obiekt();
  assert.equal((await zad(m2, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: 'jutro' } })).status, 400);
  assert.equal((await zad(m2, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60000 } })).status, 200);
  await czekaj(300);
});

test('C14. punkt w oknie przed restartem dostaje 409, a nie 200, które by zniknęło (144-B)', async () => {
  const { m } = obiekt();
  assert.equal((await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60000 } })).status, 200);
  const r = await zad(m, ADRES_CZASU + '/punkt', { metoda: 'POST', cialo: { nazwa: 'zniknąłby' } });
  assert.equal(r.status, 409);
  await czekaj(300);
});

test('C15. odtworzenie nie zeruje dobowej sumy zapisów: bezpiecznik dalej trzyma (144-C)', async () => {
  const sql = sqlZNode();
  const env = { BUDZET_ZAPISOW_NA_DOBE: '25000', PODGLAD: 'tak' };
  const { m } = obiekt({ sql, env });
  const dzien = m.budzet.dzis().dzien;
  // stan sprzed odtworzenia: limit doby wyczerpany
  m.rdzen.ustawMeta('budzet:' + dzien, JSON.stringify({ czytane: 90000, zapisane: 25000 }));
  m.budzet.stan = null;
  assert.equal(m.budzet.przekroczony(), true);
  const o = await (await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 60000 } })).json();
  assert.equal(o.budzet.zapisane, 25000, 'odpowiedź niesie sumę sprzed odtworzenia');
  // odtworzona baza: suma z porannej chwili
  m.rdzen.ustawMeta('budzet:' + dzien, JSON.stringify({ czytane: 3000, zapisane: 1000 }));
  const { m: po } = obiekt({ sql, env });
  assert.equal(po.budzet.przekroczony(), false, 'bez poprawki zapętlony pisarz dostałby drugą pulę');
  const w = await (await zad(po, ADRES_CZASU + '/zapisz-odtworzenie', { metoda: 'POST', cialo: { kiedy: o.kiedy, do: o.do, zakladka: o.zakladka, zakladka_cofniecia: o.zakladka_cofniecia, akt_przed: o.akt_przed, budzet: o.budzet }, naglowki: { 'x-wewnetrzne': 'tak' } })).json();
  assert.equal(w.suma_doby_podniesiona, true);
  assert.equal(po.budzet.przekroczony(), true, 'bezpiecznik trzyma po odtworzeniu');
  assert.equal((await zad(po, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'c15', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'x', dotyczy: [] } } })).status, 429);
  await czekaj(300);
});

test('C16. doganianie numerem sprzed odtworzenia dostaje wszystko: false, a nowe akty nie powtarzają starych numerów (144-D)', async () => {
  const sql = sqlZNode();
  const env = { PODGLAD: 'tak' };
  const { m } = obiekt({ sql, env });
  const poloz = (obj, i) => zad(obj, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'c16-ruch-' + i, co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'słowo ' + i, dotyczy: [] } } });
  for (let i = 0; i < 3; i++) assert.equal((await poloz(m, i)).status, 200);
  const R = m.srod.ostatniNr();
  // stara historia rośnie dalej (to cofnie odtworzenie): strona widziała akt M
  for (let i = 3; i < 6; i++) assert.equal((await poloz(m, i)).status, 200);
  const M = m.srod.ostatniNr();
  assert.ok(M > R);
  // odtworzenie do chwili po R: atrapa nie cofa bazy, więc stan odtworzony robimy ręcznie (usuwamy akty po R), jak zrobiłaby platforma
  const o = await (await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 1000 } })).json();
  await czekaj(300);
  sql.exec('DELETE FROM akty WHERE nr > ?', R);
  sql.exec(`UPDATE sqlite_sequence SET seq = ? WHERE name = 'akty'`, R);
  const { m: po } = obiekt({ sql, env });
  const w = await (await zad(po, ADRES_CZASU + '/zapisz-odtworzenie', { metoda: 'POST', cialo: { kiedy: new Date(Date.now()).toISOString(), do: o.do, zakladka: o.zakladka, zakladka_cofniecia: o.zakladka_cofniecia, akt_przed: M }, naglowki: { 'x-wewnetrzne': 'tak' } })).json();
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(w.punkt.akt_przed, M);
  assert.equal(w.punkt.akt_po, R);
  assert.equal(w.punkt.akt_granica, M);
  assert.equal(w.numeracja, true);
  // nowy akt w nowej historii: numer wyżej niż wszystko sprzed odtworzenia
  assert.equal((await poloz(po, 'nowy')).status, 200);
  assert.ok(po.srod.ostatniNr() > M, `nowy akt ${po.srod.ostatniNr()} ma numer wyższy niż ${M}`);
  const spis = async (n) => (await zad(po, '/api/srodowisko/spis?odlozone=razem&po=' + n)).json();
  const stary = await spis(R + 1);
  assert.equal(stary.wszystko, false, 'numer z podmienionej historii: przeczytaj całość');
  assert.equal(stary.po_odtworzeniu.akt_granica, M);
  assert.equal((await spis(M)).wszystko, false);
  assert.equal((await spis(R)).wszystko, false, 'wspólnego początku nie liczymy (F4): jedno pełne czytanie zamiast zgadywania');
  assert.equal((await spis(po.srod.ostatniNr())).wszystko, true, 'numer z nowej historii: różnica jest prawdziwa');
});

test('C17. akt zapisany po restarcie, a przed śladem, nie zostawia dziury: granica obejmuje jego numer (Fable F4)', async () => {
  const sql = sqlZNode();
  const env = { PODGLAD: 'tak' };
  const { m } = obiekt({ sql, env });
  const poloz = (obj, i) => zad(obj, '/api/srodowisko/ruch', { metoda: 'POST', cialo: { op: 'c17-ruch-' + i, co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'c17 ' + i, dotyczy: [] } } });
  for (let i = 0; i < 2; i++) await poloz(m, i);
  const R = m.srod.ostatniNr();
  for (let i = 2; i < 4; i++) await poloz(m, i);
  const M = m.srod.ostatniNr();
  const o = await (await zad(m, ADRES_CZASU + '/cofnij', { metoda: 'POST', cialo: { do: Date.now() - 1000 } })).json();
  await czekaj(300);
  sql.exec('DELETE FROM akty WHERE nr > ?', R);
  sql.exec(`UPDATE sqlite_sequence SET seq = ? WHERE name = 'akty'`, R);
  const { m: po } = obiekt({ sql, env });
  // akt w oknie: po restarcie, przed śladem; dostaje numer z dawnej historii
  assert.equal((await poloz(po, 'okno')).status, 200);
  const W = po.srod.ostatniNr();
  assert.ok(W > R && W <= M, 'akt z okna ma numer z dawnej historii (to jest choroba, którą łata granica)');
  const w = await (await zad(po, ADRES_CZASU + '/zapisz-odtworzenie', { metoda: 'POST', cialo: { kiedy: o.kiedy, do: o.do, zakladka: o.zakladka, zakladka_cofniecia: o.zakladka_cofniecia, akt_przed: M }, naglowki: { 'x-wewnetrzne': 'tak' } })).json();
  assert.equal(w.punkt.akt_granica, M);
  const spis = async (n) => (await zad(po, '/api/srodowisko/spis?odlozone=razem&po=' + n)).json();
  assert.equal((await spis(W)).wszystko, false, 'strona zsynchronizowana na akcie z okna czyta całość');
  await poloz(po, 'dalej');
  assert.ok(po.srod.ostatniNr() > M);
});

test('C18. punkt wersji ma zakładkę sprzed migracji konstruktora (start pod blockConcurrencyWhile; Fable F1)', async () => {
  const sql = sqlZNode();
  let zapisy = 0;
  const liczaca = { exec(q, ...p) { if (/^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)/i.test(q)) zapisy++; return sql.exec(q, ...p); } };
  const d = dziennikZmian();
  let zapisowPrzedZakladka = null;
  const zwykla = d.getCurrentBookmark;
  d.getCurrentBookmark = async () => { if (zapisowPrzedZakladka === null) zapisowPrzedZakladka = zapisy; return zwykla(); };
  const ctx = { id: 'obiekt-probny', storage: { sql: liczaca, ...d }, abort: () => {}, blockConcurrencyWhile: (fn) => fn() };
  const m = new Miejsce(ctx, { WLASCICIEL: 'jozz', WERSJA_KODU: { id: 'wersja-z-migracja', tag: 'nowa' } });
  const lista = (await (await zad(m, ADRES_CZASU)).json()).punkty;
  assert.equal(zapisowPrzedZakladka, 0, 'zakładka startu przed pierwszym zapisem (także przed migracjami Rdzenia)');
  const pw = lista.find((p) => p.rodzaj === 'wersja');
  assert.equal(pw.zakladka, 'zakladka-0001', 'punkt wersji ma zakładkę startu');
});

