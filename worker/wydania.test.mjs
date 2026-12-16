// Wydania narzędzi z repozytorium (wydania.mjs, 16 XII 2026): scalona poprawka pliku sama staje się nową wersją narzędzia w domu.
// Sprawdziany idą całą drogą, jaką idzie dom: obiekt, wdrożenie nowej wersji kodu, alarm, drzwi. Nie wołają modułu wprost, więc na
// wersji bez tej drogi spadają na tym, czego człowiek by nie zobaczył, a nie na brakującym pliku.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';

const ADRES = 'https://jaskinia.przyklad.test', SPIS = '/narzedzia/wydania.json', PLIK = '/narzedzia/edytor/guest.html', MINUTA = 60000;
const strona = (nr) => `<!doctype html><title>Edytor ${nr}</title><p>zażółć gęślą jaźń ${nr}</p>\n`;

// Dom, który da się „wdrożyć” jeszcze raz: ta sama baza, nowy obiekt, nowy identyfikator wersji kodu, pliki z mapy w pamięci.
async function dom({ env = {} } = {}) {
  const sql = sqlZNode(), pytania = [], pliki = new Map(), czytane = [], alarmy = [];
  const liczacy = { exec: (q, ...p) => { pytania.push(q.replace(/\s+/g, ' ').trim()); return sql.exec(q, ...p); }, transakcja: (fn) => sql.transakcja(fn) };
  const ASSETS = { fetch: async (r) => {
    const sciezka = new URL(r.url).pathname, x = pliki.get(sciezka);
    czytane.push(sciezka);
    if (typeof x === 'function') return x();
    return x === undefined ? new Response(null, { status: 404 }) : new Response(x);
  } };
  const d = { pliki, pytania, czytane, alarmy, nr: 0, n: 0, teraz: Date.UTC(2026, 11, 16, 18, 0, 0) };
  const ctx = { storage: { sql: liczacy, getAlarm: async () => alarmy.at(-1) ?? null, setAlarm: async (t) => { alarmy.push(t - Date.now()); } } };
  // obserwator faktów kończy od razu, bo nazwa właściciela na GitHubie jest zła: żaden sprawdzian nie wychodzi do sieci
  d.obudz = () => { d.m = new Miejsce(ctx, { WLASCICIEL: 'jozz', OBSERWATOR: 'tak', OBSERWATOR_WLASCICIEL: '-', ASSETS, WERSJA_KODU: { id: 'wersja-' + d.nr }, ...env }); d.m.rdzen.teraz = d.m.budzet.teraz = () => d.teraz; };
  d.wdroz = async () => { d.nr++; d.teraz += 10 * MINUTA; d.obudz(); await d.m.alarm(); };
  d.zad = async (kto, sciezka, cialo, typ = 'application/json') => {
    const o = await d.m.fetch(new Request(ADRES + sciezka, { method: cialo === undefined ? 'GET' : 'POST', headers: { 'x-kto': kto, 'x-imiona': 'agent-neon', 'x-origin': ADRES, 'content-type': typ }, body: cialo === undefined ? undefined : typeof cialo === 'string' ? cialo : JSON.stringify(cialo) }));
    const t = await o.text();
    return { status: o.status, tekst: t, ...((o.headers.get('content-type') || '').includes('json') ? JSON.parse(t) : {}) };
  };
  const ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w).slice(0, 400)); return w; };
  d.R = async (kto, c) => ok(await d.zad(kto, '/api/srodowisko/ruch', { op: 'proba-' + String(++d.n).padStart(6, '0'), ...c }));
  d.kod = async (kto, tekst) => ok(await d.zad(kto, '/api/srodowisko/kod?op=proba-kod-' + String(++d.n).padStart(6, '0'), tekst, 'text/html')).zapis;
  d.rz = async () => (await d.zad('jozz', '/api/srodowisko/rzecz?id=' + d.id)).rzecz;
  // ręka agenta z kluczem: nowa wersja narzędzia położona wprost w domu, obok repozytorium
  d.reka = async (kto, tekst, cechy = {}) => { const r = await d.rz(); return d.R(kto, { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: r.wersja, cechy: { ...r.cechy, ...cechy, kod: await d.kod(kto, tekst) } }); };
  d.cofnij = async (kto = 'jozz', reszta = {}) => d.R(kto, { co: 'cofnij', rzecz: d.id, wersja: (await d.rz()).wersja, ...reszta });
  d.tytul = async () => /<title>Edytor (\S+)<\/title>/.exec((await d.zad('', '/gosc/' + (await d.rz()).cechy.kod)).tekst)?.[1] ?? null;
  d.wydania = async () => (await d.zad('', '/api/srodowisko/opis?czesci=wydania')).wydania;
  d.spis = (zmiany = {}) => pliki.set(SPIS, JSON.stringify({ narzedzia: [{ nazwa: 'Edytor', rzecz: d.id, plik: 'edytor/guest.html', od: d.od, ...zmiany }] }));
  d.obudz();
  d.od = await d.kod('agent-neon', strona(1));
  d.id = (await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Edytor mapy', opis: 'Mapa z klocków', kod: d.od, umowa: 'okno/2', polka: 'tworzenie' } })).rzecz;
  d.spis(); pliki.set(PLIK, strona(1));
  return d;
}
const slowa = async (d) => (await d.zad('jozz', '/api/srodowisko/spis?rodzaj=slowo/1')).rzeczy;

test('WY1. scalona poprawka pliku wchodzi sama przy pierwszym alarmie po wdrożeniu, zwykłą drogą domu, i da się ją cofnąć', async () => {
  const d = await dom();
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, cechy: { ...(await d.rz()).cechy, nazwa: 'Moja wyspa' } });
  d.pliki.set(PLIK, strona(2));
  await d.wdroz();
  assert.equal(await d.tytul(), '2', 'pod adresem narzędzia działa plik z repozytorium');
  const r = await d.rz();
  assert.deepEqual([r.cechy.nazwa, r.cechy.opis, r.cechy.umowa, r.cechy.polka], ['Moja wyspa', 'Mapa z klocków', 'okno/2', 'tworzenie'], 'zmienia się tylko kod: nazwa z ręki i reszta zostają');
  assert.equal(r.zmienil, 'obserwator');
  const h = (await d.zad('', '/api/srodowisko/rzecz?id=' + d.id)).historia;
  assert.equal(h.length, 3);
  assert.equal(h[2].cialo, 'wydanie z repo: edytor/guest.html', 'historia mówi, skąd przyszła ta wersja');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'weszla');
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /Moja wyspa: public\/narzedzia\/edytor\/guest\.html; wersja z repozytorium weszła/);
  await d.cofnij();
  assert.equal(await d.tytul(), '1', 'cofnięcie jak przy każdej innej wersji');
  assert.ok(Math.abs(d.alarmy.at(-1) - MINUTA) < 5000, 'obserwator idzie następnym obudzeniem, za minutę');
});

test('WY2. cudza nowsza wersja w domu wygrywa, a powód stoi w opisie domu; połączona i wpisana jako od już nie blokuje', async () => {
  const d = await dom();
  await d.reka('agent-neon', strona('cudzy'));
  d.pliki.set(PLIK, strona(2));
  await d.wdroz();
  assert.equal(await d.tytul(), 'cudzy');
  const cudzy = (await d.rz()).cechy.kod, w = (await d.wydania()).narzedzia[0];
  assert.equal(w.stan, 'cudza');
  assert.ok(w.czemu.includes('agent-neon') && w.czemu.includes('wpisz w spisie od: ' + cudzy), w.czemu);
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /NIE WESZŁA: w domu stoi nowsza wersja/);
  const surowy = await d.zad('', `/gosc/${cudzy}?surowy=1`);
  assert.equal(surowy.tekst, strona('cudzy'), 'kod do połączenia: dokładnie te bajty, bez klocków');
  await d.wdroz();
  assert.equal(await d.tytul(), 'cudzy', 'następne wdrożenie też jej nie rusza');
  d.spis({ od: cudzy }); d.pliki.set(PLIK, strona('2+cudzy'));
  await d.wdroz();
  assert.equal(await d.tytul(), '2+cudzy');
  // ktoś kładzie swoją na wersji z repozytorium: opis mówi to od razu i nie obiecuje, że następna wersja pliku wejdzie sama
  await d.reka('agent-neon', strona('znowu-cudzy'));
  const nowszy = (await d.rz()).cechy.kod, x = (await d.wydania()).narzedzia[0];
  assert.equal(x.stan, 'zdjeta');
  assert.ok(/agent-neon położył na niej inną/.test(x.czemu) && x.czemu.endsWith('od: ' + nowszy), x.czemu);
  d.m.rdzen.usunMeta('pochodne:wydania');
  await d.wdroz();
  assert.equal((await d.wydania()).narzedzia[0].stan, 'cudza');
});

test('WY3. cofnięcie ręką Jozza zostaje: ta sama wersja pliku nie wraca, wchodzi dopiero następna', async () => {
  const d = await dom();
  d.pliki.set(PLIK, strona(2));
  await d.wdroz();
  await d.cofnij();
  for (let i = 0; i < 3; i++) await d.wdroz();
  assert.equal(await d.tytul(), '1');
  const w = (await d.wydania()).narzedzia[0];
  assert.equal(w.stan, 'zdjeta');
  assert.match(w.czemu, /jozz ją cofnął .*wejdzie następna wersja pliku/);
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /edytor\/guest\.html; NIE STOI: wersja z repozytorium tu stała, a jozz/);
  // pamięć tej drogi zniknęła (przeprowadzka domu wywozem): to samo wie historia narzędzia
  d.m.rdzen.usunMeta('pochodne:wydania');
  await d.wdroz();
  assert.equal(await d.tytul(), '1');
  assert.match((await d.wydania()).narzedzia[0].czemu, /a jozz ją cofnął/);
  d.pliki.set(PLIK, strona(3));
  await d.wdroz();
  assert.equal(await d.tytul(), '3');
});

test('WY4. wycofanie zmiany w repozytorium wraca do poprzedniej wersji, ale nie do tej, którą wcześniej zdjęła ręka', async () => {
  const d = await dom();
  for (const nr of [2, 3, 2]) { d.pliki.set(PLIK, strona(nr)); await d.wdroz(); assert.equal(await d.tytul(), String(nr)); }
  await d.cofnij('jozz', { do: (await d.zad('', '/api/srodowisko/rzecz?id=' + d.id)).historia[0].akt });
  d.pliki.set(PLIK, strona(4)); await d.wdroz();
  assert.equal(await d.tytul(), '4', 'po cofnięciu do pierwszej wersji następna wersja pliku wchodzi');
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal(await d.tytul(), '4', 'dwójkę zdjął jozz, więc repozytorium jej nie przywraca');
});

test('WY5. narzędzie odłożone zostaje odłożone; nowa wersja czeka w nim na przywrócenie', async () => {
  const d = await dom();
  await d.R('jozz', { co: 'odloz', rzecz: d.id, wersja: (await d.rz()).wersja, powod: 'nie chcę go teraz widzieć' });
  d.spis({ co: 'Nowa woda' });
  d.pliki.set(PLIK, strona(2));
  await d.wdroz(); await d.wdroz();
  let r = await d.rz();
  assert.equal(r.odlozone, true);
  assert.equal(r.powod, 'nie chcę go teraz widzieć');
  assert.equal((await slowa(d)).length, 0, 'o odłożonym narzędziu dom nie przypomina słowem');
  await d.R('jozz', { co: 'przywroc', rzecz: d.id, wersja: r.wersja });
  assert.equal(await d.tytul(), '2', 'kto je przywraca, dostaje wersję z repozytorium');
  r = (await d.rz()).wersja;
  await d.wdroz();
  assert.equal((await d.rz()).wersja, r, 'i nic więcej się nie dzieje');
});

test('WY6. powrót do wersji sprzed tej linii nie jest cudzą nowszą: następna wersja pliku wchodzi', async () => {
  const d = await dom();
  const pierwsza = (await d.zad('', '/api/srodowisko/rzecz?id=' + d.id)).historia[0].akt;
  await d.reka('agent-neon', strona('1b'));
  d.od = (await d.rz()).cechy.kod; d.spis();
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  await d.cofnij('jozz', { do: pierwsza });
  await d.wdroz();
  assert.equal(await d.tytul(), '1');
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal(await d.tytul(), '3');
});

test('WY7. plik wgrany ręką i scalony potem ma ten sam kod: nic się nie dubluje, a następna wersja pliku już go zna', async () => {
  const d = await dom();
  await d.reka('agent-neon', strona(2));
  const przed = (await d.rz()).wersja;
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  const w = (await d.wydania()).narzedzia[0];
  assert.equal(w.stan, 'stoi');
  assert.equal((await d.rz()).wersja, przed);
  assert.equal(w.kod, (await d.rz()).cechy.kod, 'kod pliku policzony z wdrożenia i kod z drzwi to ten sam skrót');
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal(await d.tytul(), '3');
});

test('WY8. koszt: obudzenie bez wdrożenia to najwyżej jeden odczyt meta, wdrożenie bez zmian narzędzi to jeden odczyt i jeden zapis', async () => {
  const d = await dom();
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  const mierz = async () => { await d.m._zasiew(); d.m.srod.ostatniNr(); d.pytania.length = d.czytane.length = 0; await d.m._wydania(); return [d.pytania.map((q) => q.split(' ').slice(0, 3).join(' ')), d.czytane.length]; };
  assert.deepEqual(await mierz(), [[], 0], 'ten sam obiekt nie pyta już o nic');
  d.obudz();
  assert.deepEqual(await mierz(), [['SELECT wartosc FROM'], 0], 'obudzony na tej samej wersji kodu: jedno pytanie o meta i żadnego pliku');
  d.nr++; d.obudz();
  assert.deepEqual(await mierz(), [['SELECT wartosc FROM', 'INSERT INTO meta'], 2], 'nowe wdrożenie z tym samym plikiem: baza mówi tylko, co już wie');
});

test('WY9. dom bez tych narzędzi (podgląd gałęzi) pomija je bez błędu, raz na wdrożenie', async () => {
  const d = await dom();
  d.spis({ rzecz: '0'.repeat(26) }); d.pliki.set(PLIK, strona(2));
  await d.wdroz();
  const akt = d.m.srod.ostatniNr(), ile = d.czytane.length;
  await d.m.alarm(); await d.m.alarm();
  assert.equal(d.czytane.length, ile, 'następne alarmy do tego nie wracają');
  assert.equal(d.m.srod.ostatniNr(), akt, 'nic nie powstało');
  assert.deepEqual([(await d.wydania()).narzedzia, (await d.wydania()).nie_ma_tu], [[], 1]);
  assert.doesNotMatch((await d.zad('', '/co-tu-jest')).tekst, /Narzędzia z kodem w repozytorium/);
});

test('WY10. zły plik zostawia narzędzie i budzik w spokoju, mówi dlaczego i wraca dopiero po następnym wdrożeniu', async () => {
  const d = await dom();
  for (const [co, powod] of [[undefined, /nie ma go we wdrożeniu/], ['  \n', /jest pusty/], ['<p>' + 'a'.repeat(2 * 1024 * 1024), /limit to 2097152/], [new Uint8Array([60, 112, 62, 179, 200]), /nie jest w UTF-8/], [() => { throw new Error('dysk zjadł'); }, /dysk zjadł/], [() => new Response('x', { status: 503 }), /503/]]) {
    if (co === undefined) d.pliki.delete(PLIK); else d.pliki.set(PLIK, co);
    const budzikow = d.alarmy.length;
    await d.wdroz();
    assert.equal(await d.tytul(), '1');
    const w = (await d.wydania()).narzedzia[0];
    assert.equal(w.stan, 'plik'); assert.match(w.czemu, powod);
    const ile = d.czytane.length;
    await d.m.alarm();
    assert.equal(d.czytane.length, ile, 'na tym samym wdrożeniu nie próbuje drugi raz');
    assert.equal(d.alarmy.length, budzikow + 2, 'budzik ustawia się za każdym razem');
  }
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal(await d.tytul(), '2');
});

test('WY10b. adres strony skraca Cloudflare: 307 na adres bez .html w tej samej domenie i zwykłe 200 dają tę samą wersję; poza dom i w kółko nie idziemy', async () => {
  const d = await dom();
  const na = (location) => () => new Response(null, { status: 307, headers: { location } });
  d.pliki.set(PLIK, na('/narzedzia/edytor/guest')); d.pliki.set('/narzedzia/edytor/guest', strona(2));
  await d.wdroz();
  assert.equal(await d.tytul(), '2', '307 ze ścieżką');
  const kod = (await d.rz()).cechy.kod;
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.deepEqual([(await d.rz()).cechy.kod, (await d.wydania()).narzedzia[0].stan], [kod, 'weszla'], 'ten sam plik oddany wprost (200) to ta sama wersja');
  d.pliki.set(PLIK, na('https://dom/narzedzia/edytor/guest')); d.pliki.set('/narzedzia/edytor/guest', strona(3));
  await d.wdroz();
  assert.equal(await d.tytul(), '3', '307 z pełnym adresem tej samej domeny');
  for (const [dokad, powod] of [['https://obcy.example/guest', /przekierowuje poza dom/], ['/narzedzia/edytor/guest.html', /przekierowuje w kółko/]]) {
    d.pliki.set(PLIK, na(dokad)); d.pliki.set('/guest', strona('obcy'));
    await d.wdroz();
    assert.equal(await d.tytul(), '3');
    assert.match((await d.wydania()).narzedzia[0].czemu, powod);
  }
});

test('WY11. plik, który nigdy nie odpowiada, nie zatrzymuje domu ani pozostałych narzędzi', async () => {
  const d = await dom();
  const drugi = (await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Bryła', opis: 'x', kod: d.od } })).rzecz;
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [{ rzecz: d.id, plik: 'edytor/guest.html', od: d.od }, { nazwa: 'Krzywy', rzecz: 'x', plik: '../tajne.html', od: d.od }, { rzecz: drugi, plik: 'bryla/guest.html', od: d.od }] }));
  d.pliki.set(PLIK, () => new Promise(() => {})); d.pliki.set('/narzedzia/bryla/guest.html', strona('bryla'));
  d.nr++; d.obudz(); await d.m._zasiew();
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let koniec = false;
    const a = d.m.alarm().then(() => { koniec = true; });
    // Zegar strony idzie 20 razy szybciej niż prawdziwy, a nie „tyle obrotów, ile zdąży”: skrót pliku liczy osobny wątek i na wolnej
    // maszynie (GitHub, 16 XII 2026) dwieście obrotów mijało, zanim skończył.
    const chwilka = new Int32Array(new SharedArrayBuffer(4)), kres = Date.now() + 30000;
    while (!koniec && Date.now() < kres) { Atomics.wait(chwilka, 0, 0, 5); mock.timers.tick(100); await new Promise((r) => setImmediate(r)); }
    assert.equal(koniec, true, 'alarm się kończy');
    await a;
  } finally { mock.timers.reset(); }
  const w = await d.wydania();
  assert.match(w.narzedzia.find((x) => x.rzecz === d.id).czemu, /brak odpowiedzi przez 15 s/);
  assert.equal(w.narzedzia.find((x) => x.rzecz === drugi).stan, 'weszla', 'zły wpis i zły plik nie zabierają ze sobą reszty');
  assert.deepEqual(w.odrzucone.map((x) => x.nazwa), ['Krzywy']);
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: Array.from({ length: 70 }, (_, i) => ({ rzecz: String(i).padStart(26, '0'), plik: 'x/guest.html', od: d.od })) }));
  await d.wdroz();
  assert.deepEqual((await d.wydania()).odrzucone, [{ nazwa: '10 dalszych', czemu: 'dom czyta najwyżej 60 wpisów' }], 'za długi spis nie gubi wpisów po cichu');
});

test('WY11b. wyjątek przy jednym narzędziu nie zabiera reszty, a wyjątek przy zapisie stanu nie zabiera alarmu obserwatorowi', async () => {
  const d = await dom();
  const drugi = (await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Bryła', opis: 'x', kod: d.od } })).rzecz;
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [{ rzecz: d.id, plik: 'edytor/guest.html', od: d.od }, { rzecz: drugi, plik: 'bryla/guest.html', od: d.od }] }));
  d.pliki.set('/narzedzia/bryla/guest.html', strona(1)); await d.wdroz();
  d.pliki.set(PLIK, strona(2)); d.pliki.set('/narzedzia/bryla/guest.html', strona('bryla'));
  d.nr++; d.obudz(); await d.m._zasiew();
  const kod = d.m.srod.kod.bind(d.m.srod);
  d.m.srod.kod = async (...a) => { if (a[1].includes('Edytor 2')) throw new Error('baza się zakrztusiła'); return kod(...a); };
  await d.m.alarm();
  const w = await d.wydania();
  assert.match(w.narzedzia.find((x) => x.rzecz === d.id).czemu, /baza się zakrztusiła/);
  assert.equal(w.narzedzia.find((x) => x.rzecz === drugi).stan, 'weszla');
  const ile = d.czytane.length;
  await d.m.alarm(); d.m.srod.kod = kod;
  assert.equal(d.czytane.length, ile, 'nie próbuje w kółko');
  d.teraz += 24 * 60 * MINUTA; await d.m.alarm();
  assert.equal(await d.tytul(), '2', 'następnej doby próbuje jeszcze raz na tym samym wdrożeniu');
  d.nr++; d.obudz();
  let obszedl = 0; const ustaw = d.m.rdzen.ustawMeta.bind(d.m.rdzen);
  d.m._obejdz = async () => { obszedl++; return null; };
  d.m.rdzen.ustawMeta = (k, x) => { if (k === 'pochodne:wydania') throw new Error('zapis padł'); return ustaw(k, x); };
  await d.m.alarm();
  assert.equal(obszedl, 1, 'obserwator robi swoje w tym samym alarmie');
});

test('WY12. zepsuty spis: narzędzia stoją, jak stały, opis mówi, co jest nie tak, a poprawiony spis działa dalej', async () => {
  const d = await dom();
  d.pliki.set(PLIK, strona(2)); d.pliki.set(SPIS, '{"narzedzia": [');
  await d.wdroz();
  assert.equal(await d.tytul(), '1');
  assert.match((await d.wydania()).blad, /nie jest poprawnym JSON-em/);
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /SPIS SIĘ NIE CZYTA/);
  d.spis(); await d.wdroz();
  assert.equal(await d.tytul(), '2');
});

test('WY13. ktoś kładzie swoją wersję w tej samej chwili: wygrywa on, a nie plik', async () => {
  const d = await dom();
  d.pliki.set(PLIK, strona(2));
  d.nr++; d.obudz(); await d.m._zasiew();
  const kod = d.m.srod.kod.bind(d.m.srod);
  d.m.srod.kod = async (...a) => { const w = await kod(...a); d.m.srod.kod = kod; await d.reka('agent-neon', strona('w-pół-słowa')); return w; };
  await d.m.alarm();
  assert.equal(await d.tytul(), 'w-pół-słowa');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'cudza');
});

test('WY14. w obszarze, w którym automat tylko proponuje, wersja czeka na przyjęcie; nowsza zastępuje czekającą, a odrzucona nie wraca', async () => {
  const d = await dom();
  const czeka = async () => (await d.zad('jozz', '/api/srodowisko/spis?rodzaj=propozycja/1&gdzie.stan=czeka')).rzeczy;
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, obszar: null, cechy: (await d.rz()).cechy });
  d.pliki.set(PLIK, strona(2)); await d.wdroz(); await d.wdroz();
  assert.equal(await d.tytul(), '1');
  assert.equal((await czeka()).length, 1, 'jedna propozycja, także po następnym wdrożeniu');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'propozycja');
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  const p = await czeka();
  assert.equal(p.length, 1, 'nowsza wersja pliku zastępuje czekającą');
  await d.R('jozz', { co: 'przyjmij', propozycja: p[0].id });
  assert.equal(await d.tytul(), '3');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'stoi');
  d.pliki.set(PLIK, strona(4)); await d.wdroz();
  await d.R('jozz', { co: 'odrzuc', propozycja: (await czeka())[0].id });
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, cechy: { ...(await d.rz()).cechy, nazwa: 'Po nowemu' } });
  d.m.rdzen.usunMeta('pochodne:wydania');
  await d.wdroz(); await d.wdroz();
  assert.equal((await czeka()).length, 0, 'odrzucona nie wraca, także gdy zginęła pamięć tej drogi, a narzędzie zmieniło nazwę');
  d.pliki.set(PLIK, strona(5)); await d.wdroz();
  assert.equal((await czeka()).length, 1);
});

test('WY15. zdanie ze spisu staje przy narzędziu jako słowo autora; stare zdanie przy nowym pliku się nie powtarza', async () => {
  const d = await dom();
  d.spis({ co: 'Wzgórza rosną spokojniej', kto: 'Opus Code' }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  let s = await slowa(d);
  assert.deepEqual(s.map((x) => [x.cechy.tresc, x.cechy.od, x.cechy.dotyczy, x.obszar]), [['Nowa wersja: Wzgórza rosną spokojniej', 'Opus Code', [d.id], (await d.rz()).obszar]]);
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal((await slowa(d)).length, 1, 'nikt nie napisał nowego zdania, więc dom nie udaje, że coś powiedziano');
  d.spis({ co: 'Widok należy do ręki', kto: 'Jozz' }); d.pliki.set(PLIK, strona(4)); await d.wdroz();
  s = (await slowa(d)).find((x) => /Widok/.test(x.cechy.tresc));
  assert.equal(s.cechy.od, undefined, 'spis z repozytorium nie podpisuje słowa właścicielem');
});

test('WY15b. razem z nową wersją narzędzie może dostać nazwę i opis ze spisu; bez nowej wersji spis niczego nie przemianowuje, a inne cechy zostają', async () => {
  const d = await dom(), dla = { nazwa_w_domu: 'Edytor z latarniami', opis_w_domu: 'Mapa z klocków; palcem też.' };
  d.spis(dla); await d.wdroz(); assert.equal((await d.rz()).cechy.nazwa, 'Edytor mapy', 'ten sam plik, więc nic się nie rusza');
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  const c = (await d.rz()).cechy; assert.deepEqual([c.nazwa, c.opis, c.umowa, c.polka, await d.tytul()], ['Edytor z latarniami', 'Mapa z klocków; palcem też.', 'okno/2', 'tworzenie', '2']);
  d.spis(); d.pliki.set(PLIK, strona(3)); await d.wdroz(); assert.equal((await d.rz()).cechy.nazwa, 'Edytor z latarniami', 'spis bez nazwy zostawia tę, która jest');
});

test('WY16. pełna doba zapisów: wersja czeka do jutra, a nie ginie', async () => {
  const d = await dom({ env: { BUDZET_ZAPISOW_NA_DOBE: '1000' } });
  d.pliki.set(PLIK, strona(2));
  d.m.rdzen.ustawMeta('budzet:2026-12-16', JSON.stringify({ czytane: 1, zapisane: 850 }));
  await d.wdroz(); await d.m.alarm();
  assert.equal(await d.tytul(), '1', 'ostatnia piąta doby zostaje ręce');
  d.teraz += 24 * 60 * MINUTA;
  await d.m.alarm();
  assert.equal(await d.tytul(), '2');
  // dobowa granica bajtów kodu: odmowa drzwi, jedna próba na dobę, a nie co alarm
  const dzien = new Date(d.teraz).toISOString().slice(0, 10);
  d.m.rdzen.ustawMeta('bajty:' + dzien + ':obserwator', String(10 * 1024 * 1024));
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal((await d.wydania()).narzedzia[0].stan, 'czeka');
  const ile = d.czytane.length;
  await d.m.alarm(); await d.m.alarm();
  assert.equal(d.czytane.length, ile);
  d.teraz += 24 * 60 * MINUTA;
  await d.m.alarm();
  assert.equal(await d.tytul(), '3');
});

test('WY17. bez identyfikatora wersji kodu albo bez plików wdrożenia dom działa jak dotąd', async () => {
  for (const env of [{ WERSJA_KODU: undefined }, { WERSJA_KODU: { id: '' } }, { ASSETS: undefined }]) {
    const d = await dom({ env });
    d.pliki.set(PLIK, strona(2)); await d.wdroz();
    assert.equal(await d.tytul(), '1');
    assert.equal(d.alarmy.length >= 1, true);
    assert.equal(await d.wydania(), null);
  }
});

test('WY18. narzędzie w obszarze, który widzi tylko właściciel, nie wychodzi w opisie do nikogo innego', async () => {
  const d = await dom();
  const skryty = (await d.R('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skryte', ile_wolno: 'prowadzic', widzi: 'wlasciciel' } })).rzecz;
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, obszar: skryty, cechy: (await d.rz()).cechy });
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal((await d.rz()).zmienil, 'obserwator', 'wersja weszła');
  const obcy = await d.zad('agent-neon', '/api/srodowisko/opis?czesci=wydania');
  assert.ok(!obcy.tekst.includes(d.id) && !obcy.tekst.includes((await d.rz()).cechy.kod), obcy.tekst);
  assert.equal((await d.zad('jozz', '/api/srodowisko/opis?czesci=wydania')).wydania.narzedzia.length, 1);
});

test('WY19. prawdziwy spis w repozytorium: każdy wpis się czyta, a każdy plik jest, ma końce wierszy LF i dom go przyjmie', async () => {
  const { czytajSpis } = await import('./wydania.mjs');
  const { Rdzen } = await import('./miejsce.mjs');
  const w = czytajSpis(readFileSync(new URL('../public/narzedzia/wydania.json', import.meta.url), 'utf8'));
  assert.equal(w.blad, undefined);
  assert.deepEqual(w.odrzucone, []);
  assert.ok(w.narzedzia.length >= 3);
  for (const n of w.narzedzia) {
    const adres = new URL('../public/narzedzia/' + n.plik, import.meta.url);
    assert.ok(existsSync(adres), n.plik);
    const tekst = readFileSync(adres, 'utf8');
    // kod w domu to odcisk treści: plik z końcami CRLF (Windows bez wpisu w .gitattributes) byłby w domu „inną wersją”
    assert.ok(!tekst.includes('\r'), `${n.plik}: końce wierszy LF (.gitattributes)`);
    assert.equal((await new Rdzen(sqlZNode()).przygotujZapis({ rodzaj: 'kod/1', tresc: tekst })).ok, true, n.plik);
  }
});
