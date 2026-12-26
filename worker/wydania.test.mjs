// Wydania narzędzi z repozytorium (wydania.mjs, 16 XII 2026): scalona poprawka pliku sama staje się nową wersją narzędzia w domu.
// Sprawdziany idą całą drogą, jaką idzie dom: obiekt, wdrożenie nowej wersji kodu, alarm, drzwi. Nie wołają modułu wprost, więc na
// wersji bez tej drogi spadają na tym, czego człowiek by nie zobaczył, a nie na brakującym pliku.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { dopiszPunkt } from './czas.mjs';
import { dobaBajtow } from './pliki.mjs';

const ADRES = 'https://jaskinia.przyklad.test', SPIS = '/narzedzia/wydania.json', PLIK = '/narzedzia/edytor/guest.html', MINUTA = 60000;
const strona = (nr) => `<!doctype html><title>Edytor ${nr}</title><p>zażółć gęślą jaźń ${nr}</p>\n`;

// Dom, który da się „wdrożyć” jeszcze raz: ta sama baza, nowy obiekt, nowy identyfikator wersji kodu, pliki z mapy w pamięci.
async function dom({ env = {} } = {}) {
  let db = new DatabaseSync(':memory:'), sql = sqlZNode(db);
  const pytania = [], pliki = new Map(), czytane = [], alarmy = [];
  const liczacy = { exec: (q, ...p) => { pytania.push(q.replace(/\s+/g, ' ').trim()); return sql.exec(q, ...p); }, transakcja: (fn) => sql.transakcja(fn) };
  const ASSETS = { fetch: async (r) => {
    const sciezka = new URL(r.url).pathname, x = pliki.get(sciezka);
    czytane.push(sciezka);
    if (typeof x === 'function') return x();
    return x === undefined ? new Response(null, { status: 404 }) : new Response(x);
  } };
  const d = { pliki, pytania, czytane, alarmy, nr: 0, n: 0, teraz: Date.UTC(2026, 11, 16, 18, 0, 0) };
  // maszyna czasu tak, jak robi to Cloudflare: cała baza wraca do migawki naraz, a ślad odtworzenia dopisuje się już do niej (czas.mjs)
  d.migawka = () => { const k = mkdtempSync(join(tmpdir(), 'wydania-')), p = join(k, 'm.db'); db.exec(`VACUUM INTO '${p.replaceAll('\\', '/')}'`); return { k, p }; };
  d.wroc = (mg, slad) => { db = new DatabaseSync(':memory:'); db.exec(`ATTACH '${mg.p.replaceAll('\\', '/')}' AS z`); for (const { name, sql: s } of db.prepare(`SELECT name, sql FROM z.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).all()) { db.exec(s); db.exec(`INSERT INTO main."${name}" SELECT * FROM z."${name}"`); } db.exec('DETACH z'); sql = sqlZNode(db); try { rmSync(mg.k, { recursive: true, force: true }); } catch { /* Windows */ } d.obudz(); dopiszPunkt(d.m.rdzen, { rodzaj: 'odtworzenie', nazwa: 'cofnięcie domu', zakladka_cofniecia: 'zakladka-12345678', kto: 'jozz', ...slad }, d.teraz); };
  d.nowaBaza = () => { db = new DatabaseSync(':memory:'); sql = sqlZNode(db); d.obudz(); };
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

test('WY3. cofnięcie ręką Jozza zatrzymuje linię: ani ta wersja, ani następny commit zrobiony na niej nie wchodzą, dopóki spis nie powie, że wie', async () => {
  const d = await dom();
  d.pliki.set(PLIK, strona(2));
  await d.wdroz();
  const dwojka = (await d.rz()).cechy.kod;
  await d.cofnij();
  // jeszcze przed następnym wdrożeniem opis mówi, co to znaczy
  assert.equal((await d.wydania()).narzedzia[0].stan, 'zatrzymana');
  for (let i = 0; i < 2; i++) await d.wdroz();
  assert.equal(await d.tytul(), '1');
  // commit zrobiony na wersji, którą cofnął (literówka poprawiona na dwójce), też nie wchodzi
  d.pliki.set(PLIK, strona('2+literowka')); await d.wdroz();
  assert.equal(await d.tytul(), '1');
  const w = (await d.wydania()).narzedzia[0];
  assert.equal(w.stan, 'zatrzymana');
  assert.ok(w.czemu.includes('jozz cofnął wersję ' + dwojka.slice(0, 12)) && w.czemu.includes(`"cofniete": ["${dwojka.slice(0, 12)}"]`), w.czemu);
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /edytor\/guest\.html; LINIA ZATRZYMANA: jozz cofnął wersję/);
  // pamięć tej drogi zniknęła (przeprowadzka domu wywozem): to samo wie historia narzędzia
  d.m.rdzen.usunMeta('pochodne:wydania');
  await d.wdroz();
  assert.equal(await d.tytul(), '1');
  // linia mówi, że wie: następna wersja wchodzi, a cofnięta już nigdy sama nie wraca
  d.spis({ cofniete: [dwojka.slice(0, 12)] }); d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal(await d.tytul(), '3');
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal(await d.tytul(), '3');
  assert.match((await d.wydania()).narzedzia[0].czemu, /stoi w spisie jako cofnięta/);
});
test('WY4. wycofanie zmiany w repozytorium wraca do poprzedniej wersji i mówi to po imieniu; cofnięcie przez agenta zdejmuje tylko tę jedną wersję', async () => {
  const d = await dom();
  d.spis({ co: 'dwójka', kto: 'Astra' }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  d.spis({ co: 'trójka', kto: 'Astra' }); d.pliki.set(PLIK, strona(3)); await d.wdroz();
  d.pliki.set(PLIK, strona(2)); await d.wdroz(); // git revert: plik i zdanie w spisie wracają do dwójki
  assert.equal(await d.tytul(), '2');
  const s = (await slowa(d)).sort((a, b) => a.wersja - b.wersja).map((x) => [x.cechy.od || null, x.cechy.tresc]);
  assert.deepEqual(s.at(-1), [null, 'Wróciła wcześniejsza wersja z repozytorium (ktoś wycofał zmianę).'], 'bez starego zdania i bez cudzego podpisu');
  // agent cofa wersję tej linii: wraca tylko ona, następna wchodzi
  d.spis({ co: 'czwórka', kto: 'Astra' }); d.pliki.set(PLIK, strona(4)); await d.wdroz();
  await d.cofnij('agent-neon');
  await d.wdroz();
  assert.equal(await d.tytul(), '2');
  assert.match((await d.wydania()).narzedzia[0].czemu, /agent-neon ją cofnął/);
  d.pliki.set(PLIK, strona(5)); await d.wdroz();
  assert.equal(await d.tytul(), '5');
  // ręka sprzed ostatniej wersji tej linii już się nie liczy: linia poszła dalej, więc wycofanie piątki przywraca czwórkę
  d.pliki.set(PLIK, strona(4)); await d.wdroz();
  assert.equal(await d.tytul(), '4');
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

test('WY6. powrót do wersji sprzed tej linii: ręką agenta zdejmuje tylko tę wersję, ręką właściciela zatrzymuje linię', async () => {
  for (const [kto, potem] of [['agent-neon', '3'], ['jozz', '1']]) {
    const d = await dom();
    const pierwsza = (await d.zad('', '/api/srodowisko/rzecz?id=' + d.id)).historia[0].akt;
    await d.reka('agent-neon', strona('1b'));
    d.od = (await d.rz()).cechy.kod; d.spis();
    d.pliki.set(PLIK, strona(2)); await d.wdroz();
    await d.cofnij(kto, { do: pierwsza });
    await d.wdroz();
    assert.equal(await d.tytul(), '1');
    d.pliki.set(PLIK, strona(3)); await d.wdroz();
    assert.equal(await d.tytul(), potem, kto);
  }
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

test('WY15c. razem z nową wersją kodu na kartę narzędzia idzie kształt jego prac (format, czyta), a śmieci ze spisu tam nie trafiają', async () => {
  const d = await dom(); d.spis({ format: 'mapa-klockow/2', czyta: ['mapa-klockow/2', 'zly format', 7] }); d.pliki.set(PLIK, strona(2)); await d.wdroz(); const c = (await d.rz()).cechy; assert.deepEqual([c.format, c.czyta, c.polka], ['mapa-klockow/2', ['mapa-klockow/2'], 'tworzenie']);
  d.spis({ format: 'bez-numeru' }); d.pliki.set(PLIK, strona(3)); await d.wdroz(); assert.equal((await d.rz()).cechy.format, 'mapa-klockow/2', 'zły wpis niczego nie psuje');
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
  d.m.rdzen.ustawMeta('bajty:' + dzien + ':obserwator', String(dobaBajtow().uczestnik + 1e6));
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
    // skrypt narzędzia daje się przeczytać: do 17 XII nowe narzędzie ze zepsutym skryptem przechodziło całe CI (niezależny atak)
    for (const [, atrybuty, kod] of tekst.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/\bsrc=/.test(atrybuty) || !kod.trim() || /type="(?!module|text\/javascript)/.test(atrybuty)) continue;
      const k = mkdtempSync(join(tmpdir(), 'skrypt-')), plik = join(k, /type="module"/.test(atrybuty) ? 'a.mjs' : 'a.cjs');
      writeFileSync(plik, kod);
      const w = spawnSync(process.execPath, ['--check', plik], { encoding: 'utf8' });
      rmSync(k, { recursive: true, force: true });
      assert.equal(w.status, 0, `${n.plik}: skrypt się nie czyta: ${(w.stderr || '').split('\n').slice(0, 5).join(' ')}`);
    }
  }
});

// Znaleziska niezależnego ataku z 17 XII 2026 (Commons: opus-code/... raport ataku; skrypty a1–a16 obok niego). Każdy sprawdzian
// ma swoją kontrolę: tę samą drogę bez ręki albo z ręką, która niczego nie zmienia.
test('WY20. właściciel cofa cały dom maszyną czasu: wersja, przed którą uciekał, nie wraca przy pierwszym budziku, a linia czeka na spis', async () => {
  const d = await dom();
  await d.wdroz();
  const mg = d.migawka(); // „dobrze było”
  d.teraz += MINUTA;
  d.spis({ co: 'nowy układ guzików', kto: 'Astra' }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  const dwojka = (await d.rz()).cechy.kod;
  assert.equal(await d.tytul(), '2');
  d.teraz += MINUTA;
  d.wroc(mg, { kiedy: new Date(d.teraz).toISOString() });
  assert.equal(await d.tytul(), '1', 'cała baza wróciła');
  d.teraz += 2 * MINUTA; await d.m.alarm(); await d.wdroz();
  assert.equal(await d.tytul(), '1', 'ani budzik, ani następne wdrożenie nie kładą jej z powrotem');
  const w = (await d.wydania()).narzedzia[0];
  assert.equal(w.stan, 'zatrzymana');
  assert.ok(w.czemu.includes('cofnął cały dom maszyną czasu') && w.czemu.includes(dwojka.slice(0, 12)), w.czemu);
  d.spis({ co: 'guziki po staremu, tylko większe', kto: 'Astra', cofniete: [dwojka] }); d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal(await d.tytul(), '3');
});
test('WY21. cudza wersja zostaje cudza, ile razy ktoś by ją kładł: plik jej nie nadpisuje', async () => {
  const d = await dom();
  await d.reka('agent-neon', strona('neon'));
  const neon = (await d.rz()).cechy.kod;
  await d.cofnij('jozz'); // dla porównania wraca do jedynki…
  await d.reka('jozz', strona('neon')); // …i świadomie znowu do wersji Neona
  assert.equal((await d.rz()).cechy.kod, neon);
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal(await d.tytul(), 'neon');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'cudza');
});
test('WY22. nazwa nadana ręką zostaje przy następnej poprawce pliku; spis kładzie swoją tylko wtedy, gdy ją zmienił', async () => {
  const d = await dom();
  d.spis({ nazwa_w_domu: 'Stół z orbitami' }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal((await d.rz()).cechy.nazwa, 'Stół z orbitami');
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, cechy: { ...(await d.rz()).cechy, nazwa: 'Moja planeta' } });
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.deepEqual([(await d.rz()).cechy.nazwa, await d.tytul()], ['Moja planeta', '3'], 'literówka w pliku nie zdejmuje jego nazwy');
  d.spis({ nazwa_w_domu: 'Stół Materii' }); d.pliki.set(PLIK, strona(4)); await d.wdroz();
  assert.equal((await d.rz()).cechy.nazwa, 'Stół Materii', 'nowa nazwa w spisie to nowa decyzja autora');
});
test('WY23. zdanie wersji wgranej wcześniej ręką nie wraca przy następnej, a podpis ze spisu nie może udawać właściciela ani domu', async () => {
  const d = await dom();
  await d.reka('agent-neon', strona(2)); // ktoś z kluczem wgrał plik, zanim go scalono
  d.spis({ co: 'dwójka', kto: 'Neon', od: (await d.rz()).cechy.kod }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal((await d.wydania()).narzedzia[0].stan, 'stoi');
  d.pliki.set(PLIK, strona(3)); await d.wdroz(); // zdanie w spisie zostało stare
  assert.equal((await slowa(d)).length, 0, 'stare zdanie nie mówi o nowej wersji');
  for (const [kto, ma] of [['J0zz', null], ['Ty', null], ['Wlasciciel', null], ['Astra', 'Astra']]) {
    d.spis({ co: 'zdanie od ' + kto, kto }); d.pliki.set(PLIK, strona('od-' + kto)); await d.wdroz();
    assert.equal((await slowa(d)).find((s) => s.cechy.tresc === 'Nowa wersja: zdanie od ' + kto).cechy.od ?? null, ma, kto);
  }
});
test('WY24. przeszkoda, która znika bez wdrożenia (cudza zdjęta ręką, chwilowe 503), nie trzyma wersji do następnego commita', async () => {
  const d = await dom();
  await d.reka('agent-neon', strona('muse'));
  d.pliki.set(PLIK, strona(2)); await d.wdroz();
  assert.equal((await d.wydania()).narzedzia[0].stan, 'cudza');
  await d.cofnij('jozz'); // zdejmuje cudzą: to nie cofnięcie tej linii
  d.teraz += 61 * MINUTA; await d.m.alarm();
  assert.equal(await d.tytul(), '2', 'godzinę później, bez wdrożenia');
  const ok = d.pliki.get(SPIS);
  d.pliki.set(SPIS, () => new Response(null, { status: 503 }));
  d.pliki.set(PLIK, strona(3)); await d.wdroz();
  assert.equal(await d.tytul(), '2');
  d.pliki.set(SPIS, ok);
  d.teraz += 61 * MINUTA; await d.m.alarm();
  assert.equal(await d.tytul(), '3');
});
test('WY25. wpis, który na jedno wdrożenie wypadł ze spisu, nie kasuje pamięci: zdanie nie pada drugi raz, a opis go nie pokazuje', async () => {
  const d = await dom();
  d.spis({ co: 'dwójka', kto: 'Astra' }); d.pliki.set(PLIK, strona(2)); await d.wdroz();
  const spis = d.pliki.get(SPIS);
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [] })); await d.wdroz();
  assert.equal((await d.wydania()).narzedzia.length, 0);
  d.pliki.set(SPIS, spis); await d.wdroz();
  assert.equal((await slowa(d)).length, 1, 'jedno zdanie, nie dwa');
  assert.equal((await d.wydania()).narzedzia[0].stan, 'weszla');
});

// Nowe narzędzie ze spisu (25 XII 2026): wpis z polem nowe zamiast rzecz i od. „Outliner” jest wymyślony, w prawdziwym spisie go nie ma.
const OUT = '/narzedzia/outliner/guest.html', lista = (nr) => `<!doctype html><title>Outliner ${nr}</title><p>gałąź ${nr}</p>\n`;
const NOWY = { nazwa: 'Outliner', opis: 'Lista tego, co jest w pracy', nowe: 'outliner', plik: 'outliner/guest.html', kto: 'Astra', co: 'pokazuje, co z czego się składa' };
async function domZNowym({ env, plik = lista(1), wpis = {} } = {}) {
  const d = await dom({ env });
  d.zNowym = (zmiany = {}, stare = [{ nazwa: 'Edytor', rzecz: d.id, plik: 'edytor/guest.html', od: d.od }]) => d.pliki.set(SPIS, JSON.stringify({ narzedzia: [...stare, { ...NOWY, ...zmiany }] }));
  d.wszystkie = () => d.m.srod.wszystkie({ rodzaj: 'gosc/1', odlozone: 'razem' });
  d.outlinery = () => d.wszystkie().filter((r) => typeof r.cechy.kod === 'string' && /<title>Outliner/.test(d.m.srod.q('SELECT tresc FROM zapisy WHERE id = ?', r.cechy.kod)[0].tresc));
  d.stan = async (kto = '') => (await d.zad(kto, '/api/srodowisko/opis?czesci=wydania')).wydania.narzedzia.find((n) => /outliner/.test(n.plik)) ?? null;
  d.nr1 = (r) => /<title>Outliner ([^<]+)</.exec(d.m.srod.q('SELECT tresc FROM zapisy WHERE id = ?', r.cechy.kod)[0].tresc)[1];
  d.czekaja = async () => (await d.zad('jozz', '/api/srodowisko/spis?rodzaj=propozycja/1&gdzie.stan=czeka')).rzeczy;
  // przeprowadzka: wywóz całości do pustego domu; meta „pochodne:” nie jedzie, dziennik i identyfikatory tak
  d.przeprowadz = async () => {
    const wywoz = await d.zad('jozz', '/api/miejsce/eksport');
    assert.ok(!wywoz.meta.some((m) => m.klucz.startsWith('pochodne:')));
    d.nowaBaza();
    assert.equal((await d.zad('jozz', '/api/miejsce/import', JSON.stringify(wywoz))).ok, true);
  };
  d.zNowym(wpis); d.pliki.set(OUT, plik);
  return d;
}

test('WY26. narzędzie, którego w domu nie ma, zakłada się samo po wdrożeniu: tam, gdzie leżą narzędzia, ręką obserwatora, ze słowem autora; następne wydania to wersje tej samej rzeczy', async () => {
  const okno = { nazwa: 'Outliner', opis: 'Co z czego', grupa: 'tworz', znak: 'M2 2h4', obce: 1 };
  const d = await domZNowym({ wpis: { format: 'lista/1', czyta: ['lista/1'], okno } });
  await d.wdroz();
  let [o, ...wiecej] = d.outlinery();
  assert.ok(o, 'narzędzie stoi'); assert.equal(wiecej.length, 0);
  assert.deepEqual(o.cechy, { nazwa: 'Outliner', opis: 'Lista tego, co jest w pracy', umowa: 'okno/3', format: 'lista/1', czyta: ['lista/1'], okno: { nazwa: 'Outliner', opis: 'Co z czego', grupa: 'tworz', znak: 'M2 2h4' }, kod: o.cechy.kod });
  assert.deepEqual([o.utworzyl, o.obszar, o.odlozone ?? false], ['obserwator', (await d.rz()).obszar, false]);
  assert.equal((await d.zad('', '/gosc/' + o.cechy.kod + '?surowy=1')).tekst, lista(1), 'pod adresem narzędzia działa plik z repozytorium');
  assert.equal((await d.zad('', '/api/srodowisko/rzecz?id=' + o.id)).historia[0].cialo, 'wydanie z repo: outliner/guest.html');
  assert.deepEqual((await slowa(d)).map((x) => [x.cechy.tresc, x.cechy.od, x.cechy.dotyczy]), [['Nowe narzędzie: pokazuje, co z czego się składa', 'Astra', [o.id]]]);
  assert.deepEqual([(await d.stan()).stan, (await d.stan()).rzecz], ['weszla', o.id]);
  assert.match((await d.zad('', '/co-tu-jest')).tekst, /Outliner: public\/narzedzia\/outliner\/guest\.html; wersja z repozytorium weszła/);
  assert.equal(await d.tytul(), '1', 'stary wpis obok stoi, jak stał');
  // ta sama rzecz, zwykłe zasady: nowa wersja, cofnięcie ręką Jozza zatrzymuje, cofniete rusza dalej
  const id = o.id;
  d.zNowym({ co: 'zwija gałęzie' }); d.pliki.set(OUT, lista(2)); await d.wdroz();
  [o, ...wiecej] = d.outlinery();
  assert.deepEqual([o.id, d.nr1(o), wiecej.length], [id, '2', 0]);
  assert.ok((await slowa(d)).some((x) => x.cechy.tresc === 'Nowa wersja: zwija gałęzie'));
  const dwojka = o.cechy.kod;
  await d.R('jozz', { co: 'cofnij', rzecz: id, wersja: o.wersja });
  d.pliki.set(OUT, lista(3)); await d.wdroz();
  assert.deepEqual([d.nr1(d.outlinery()[0]), (await d.stan()).stan], ['1', 'zatrzymana']);
  d.zNowym({ cofniete: [dwojka.slice(0, 12)] }); d.pliki.set(OUT, lista(4)); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, d.nr1(r)]), [[id, '4']]);
});

test('WY27. drugie narzędzie nie powstaje nigdy: dwa alarmy naraz, awaria przed zapisem stanu i po nim, przeprowadzka domu, wpis zgubiony na jedno wdrożenie', async () => {
  const d = await domZNowym();
  d.nr++; d.teraz += 10 * MINUTA; d.obudz();
  // awaria w połowie: kod już leży, a ruch się nie udał
  await d.m._zasiew();
  const ruch = d.m.srod.ruch.bind(d.m.srod);
  d.m.srod.ruch = async () => { throw new Error('prąd'); };
  await d.m.alarm();
  assert.deepEqual([d.outlinery().length, (await d.stan()).stan, (await d.stan()).rzecz], [0, 'blad', null]);
  d.m.srod.ruch = ruch;
  // narzędzie powstało, a dom padł, zanim zapisał, co zrobił
  const ustaw = d.m.rdzen.ustawMeta.bind(d.m.rdzen); d.nr++;
  d.obudz(); await d.m._zasiew();
  d.m.rdzen.ustawMeta = (k, x) => { if (k === 'pochodne:wydania') throw new Error('zapis padł'); return ustaw(k, x); };
  await d.m.alarm();
  assert.equal(d.outlinery().length, 1);
  const id = d.outlinery()[0].id;
  d.obudz(); await Promise.all([d.m.alarm(), d.m.alarm()]);
  await d.wdroz();
  assert.deepEqual([d.outlinery().map((r) => r.id), (await d.stan()).stan], [[id], 'stoi']);
  // przeprowadzka, a w niej od razu nowa wersja pliku
  await d.przeprowadz(); d.pliki.set(OUT, lista(2)); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, d.nr1(r)]), [[id, '2']]);
  // ktoś je przemianował i przeniósł: to dalej ono, także po następnej przeprowadzce
  let o = d.outlinery()[0];
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: id, wersja: o.wersja, obszar: null, cechy: { ...o.cechy, nazwa: 'Spis części' } });
  await d.przeprowadz(); await d.wdroz();
  assert.equal(d.outlinery().length, 1);
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [] })); await d.wdroz(); d.zNowym(); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, r.cechy.nazwa]), [[id, 'Spis części']]);
  // dwa alarmy naraz na pustym miejscu, każdy z innym plikiem (dom u siebie, zapis w pół drogi)
  const e = await domZNowym(); e.nr++; e.obudz(); await e.m._zasiew();
  let n = 0; e.pliki.set(OUT, () => new Response(lista(++n)));
  await Promise.all([e.m.alarm(), e.m.alarm()]);
  assert.equal(n, 2, 'scena: oba alarmy czytały plik'); assert.equal(e.outlinery().length, 1);
});

test('WY28. narzędzie, które Jozz odłożył, nie wraca ani samo, ani po przeprowadzce; nowa wersja wchodzi do niego po cichu, a ono zostaje odłożone', async () => {
  const d = await domZNowym(); await d.wdroz();
  const o = d.outlinery()[0]; assert.ok(o);
  await d.R('jozz', { co: 'odloz', rzecz: o.id, wersja: o.wersja, powod: 'nie teraz' });
  await d.wdroz(); await d.przeprowadz(); await d.wdroz();
  const slow = (await slowa(d)).length;
  d.zNowym({ co: 'dwójka' }); d.pliki.set(OUT, lista(2)); await d.wdroz();
  const po = d.outlinery();
  assert.deepEqual(po.map((r) => [r.id, r.odlozone, r.powod, d.nr1(r)]), [[o.id, true, 'nie teraz', '2']]);
  assert.equal((await slowa(d)).length, slow, 'o odłożonym dom nie przypomina');
});

test('WY29. gdy w domu leży już narzędzie o tej nazwie położone ręką (także odłożone), dom nie robi bliźniaka i mówi, jakiego wpisu trzeba', async () => {
  for (const odlozone of [false, true]) {
    const d = await domZNowym(), kod = await d.kod('agent-neon', lista('reka'));
    const reczny = await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: ' outliner', opis: 'położony ręką', kod } });
    if (odlozone) await d.R('jozz', { co: 'odloz', rzecz: reczny.rzecz, wersja: reczny.wersja });
    await d.wdroz(); await d.wdroz();
    assert.deepEqual(d.outlinery().map((r) => r.id), [reczny.rzecz]);
    const w = await d.stan();
    assert.deepEqual([w.stan, w.rzecz, w.nazwa], ['blizniak', null, 'Outliner']);
    assert.ok(w.czemu.includes('rzecz: ' + reczny.rzecz) && w.czemu.includes('od: ' + kod), w.czemu);
    assert.match((await d.zad('', '/co-tu-jest')).tekst, /Outliner: public\/narzedzia\/outliner\/guest\.html; NIE WESZŁA: w domu leży już/);
    if (odlozone) continue;
    // zwykły wpis, o który dom prosił, działa
    d.zNowym({ nowe: undefined, rzecz: reczny.rzecz, od: kod }); await d.wdroz();
    assert.deepEqual(d.outlinery().map((r) => [r.id, d.nr1(r)]), [[reczny.rzecz, '1']]);
  }
  // przeszkoda znika bez wdrożenia: ktoś przemianował tamto, godzinę później nowe stoi obok
  const d = await domZNowym(), r = await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Outliner', opis: 'x', kod: d.od } });
  await d.wdroz(); assert.equal(d.outlinery().length, 0);
  await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', rzecz: r.rzecz, wersja: r.wersja, cechy: { nazwa: 'Coś innego', opis: 'x', kod: d.od } });
  d.teraz += 61 * MINUTA; await d.m.alarm();
  assert.equal(d.outlinery().length, 1);
  // bliźniak, którego czytający nie widzi, jest dla niego narzędziem, którego nie ma
  const e = await domZNowym(), skryty = (await e.R('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skryte', ile_wolno: 'prowadzic', widzi: 'wlasciciel' } })).rzecz;
  const tajny = (await e.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', obszar: skryty, cechy: { nazwa: 'Outliner', opis: 'x', kod: e.od } })).rzecz;
  await e.wdroz();
  assert.equal((await e.stan('jozz')).stan, 'blizniak');
  const obcy = await e.zad('agent-neon', '/api/srodowisko/opis?czesci=wydania');
  assert.ok(!obcy.tekst.includes(tajny) && !/outliner/i.test(obcy.tekst) && obcy.wydania.nie_ma_tu === 1, obcy.tekst);
});

test('WY30. gdy tam, gdzie leżą narzędzia, automat tylko proponuje, narzędzie czeka na przyjęcie: jedna propozycja, odrzucona nie wraca, przyjęta zakłada tę jedną rzecz', async () => {
  const d = await domZNowym();
  const przenies = async (obszar) => d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: d.id, wersja: (await d.rz()).wersja, obszar, cechy: (await d.rz()).cechy });
  await przenies(null); // obszar główny: agenci i automaty tylko proponują
  await d.wdroz(); await d.wdroz(); await d.przeprowadz(); await d.wdroz();
  assert.equal(d.outlinery().length, 0, 'bez zgody nic nie stoi');
  let p = await d.czekaja();
  assert.equal(p.length, 1, 'jedna propozycja, także po następnym wdrożeniu i po przeprowadzce');
  assert.deepEqual([p[0].cechy.od, p[0].obszar, (await d.stan()).stan, (await d.stan()).rzecz], ['obserwator', null, 'propozycja', null]);
  // nowsza wersja pliku zastępuje czekającą, a odrzucona nie wraca, także gdy zginęła pamięć tej drogi
  d.pliki.set(OUT, lista(2)); await d.wdroz();
  p = await d.czekaja(); assert.equal(p.length, 1);
  await d.R('jozz', { co: 'odrzuc', propozycja: p[0].id });
  await d.wdroz(); await d.przeprowadz(); await d.wdroz();
  assert.deepEqual([(await d.czekaja()).length, d.outlinery().length, (await d.stan()).stan], [0, 0, 'zdjeta']);
  d.pliki.set(OUT, lista(3)); await d.wdroz();
  p = await d.czekaja(); assert.equal(p.length, 1, 'następna wersja pliku pyta jeszcze raz, jak przy starych wpisach');
  const id = (await d.R('jozz', { co: 'przyjmij', propozycja: p[0].id })).rzecz;
  assert.deepEqual([(await d.stan()).stan, (await d.stan()).rzecz], ['stoi', id], 'opis wie od razu, bez czekania na wdrożenie');
  await d.wdroz(); await d.przeprowadz(); await d.wdroz();
  assert.deepEqual([d.outlinery().map((r) => [r.id, d.nr1(r)]), (await d.czekaja()).length], [[[id, '3']], 0]);
  // następna wersja to propozycja zmiany tej samej rzeczy, nie nowe narzędzie
  d.pliki.set(OUT, lista(4)); await d.wdroz();
  assert.deepEqual((await d.czekaja()).map((x) => x.cechy.rzecz), [id]);
  // obszar, w którym automatowi nie wolno nic: nic nie powstaje, a powód stoi w opisie
  const e = await domZNowym(), zamkniety = (await e.R('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tylko moje', ile_wolno: 'nic' } })).rzecz;
  await e.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: e.id, wersja: (await e.rz()).wersja, obszar: zamkniety, cechy: (await e.rz()).cechy });
  await e.wdroz();
  assert.deepEqual([e.outlinery().length, (await e.czekaja()).length, (await e.stan()).stan], [0, 0, 'odmowa']);
  assert.match((await e.stan()).czemu, /nie wolno nic/);
});

test('WY31. właściciel cofa cały dom do chwili sprzed narzędzia: ono samo nie wraca, dopóki wpis nie powie, że wie', async () => {
  const d = await domZNowym(); const spis = d.pliki.get(SPIS);
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [] })); await d.wdroz();
  const mg = d.migawka(); d.teraz += MINUTA;
  d.pliki.set(SPIS, spis); await d.wdroz();
  const kod = d.outlinery()[0].cechy.kod;
  d.teraz += MINUTA; d.wroc(mg, { kiedy: new Date(d.teraz).toISOString() });
  d.teraz += 2 * MINUTA; await d.m.alarm(); await d.wdroz(); d.pliki.set(OUT, lista(2)); await d.wdroz();
  assert.equal(d.outlinery().length, 0);
  assert.equal((await d.stan()).stan, 'zatrzymana');
  assert.ok((await d.stan()).czemu.includes('cofnął cały dom maszyną czasu') && (await d.stan()).czemu.includes(kod.slice(0, 12)), (await d.stan()).czemu);
  d.zNowym({ cofniete: [kod.slice(0, 12)] }); await d.wdroz();
  assert.deepEqual(d.outlinery().map(d.nr1), ['2']);
});

test('WY32. zły wpis nowego narzędzia odpada z powodem i nie zabiera reszty; ta sama rzecz dwiema drogami naraz też', async () => {
  const d = await domZNowym(), zle = [
    [{ nowe: 'Mój outliner' }, /^nowe: krótki stały klucz/], [{ nowe: null }, /^nowe: krótki/], [{ rzecz: d.id }, /^nowe albo rzecz i od/], [{ od: d.od }, /^nowe albo rzecz i od/],
    [{ co: ' ' }, /^co: /], [{ kto: undefined }, /^kto: /], [{ opis: undefined }, /^opis: /], [{ nazwa: undefined }, /^nazwa: /], [{ plik: '../tajne.html' }, /^plik: /], [{ okno: { grupa: 'tworz' } }, /^okno: /],
  ];
  d.pliki.set(PLIK, strona(2));
  d.pliki.set(SPIS, JSON.stringify({ narzedzia: [...zle.map(([z]) => ({ ...NOWY, ...z })), { nazwa: 'Edytor', rzecz: d.id, plik: 'edytor/guest.html', od: d.od }, NOWY, NOWY] }));
  await d.wdroz();
  const odrzucone = (await d.wydania()).odrzucone;
  assert.equal(odrzucone.length, zle.length + 1);
  zle.forEach(([z, powod], i) => assert.match(odrzucone[i].czemu, powod, JSON.stringify(z)));
  assert.match(odrzucone.at(-1).czemu, /stoi już w spisie wyżej/);
  assert.deepEqual([await d.tytul(), d.outlinery().length], ['2', 1]);
  const o = d.outlinery()[0];
  d.zNowym({}, [{ nazwa: 'Outliner', rzecz: o.id, plik: 'outliner/guest.html', od: o.cechy.kod }]); d.pliki.set(OUT, lista(2)); await d.wdroz();
  assert.deepEqual([(await d.wydania()).odrzucone.length, (await d.wydania()).narzedzia.length, d.nr1(d.outlinery()[0])], [1, 1, '2']);
});

test('WY33. cudza wersja nowego narzędzia: dom jej nie nadpisuje i mówi, że trzeba zwykłego wpisu; wdrożenie bez zmian kosztuje dalej jeden odczyt i jeden zapis', async () => {
  const d = await domZNowym(); await d.wdroz();
  const o = d.outlinery()[0];
  d.nr++; d.obudz(); await d.m._zasiew(); d.m.srod.ostatniNr(); d.pytania.length = 0; await d.m._wydania();
  assert.deepEqual(d.pytania.map((q) => q.split(' ').slice(0, 3).join(' ')), ['SELECT wartosc FROM', 'INSERT INTO meta']);
  const obca = await d.kod('agent-neon', lista('neon'));
  await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', rzecz: o.id, wersja: o.wersja, cechy: { ...o.cechy, kod: obca } });
  for (const w of [await d.stan(), (d.pliki.set(OUT, lista(2)), await d.wdroz(), await d.stan())]) assert.ok(w.czemu.includes(`zamień w jego wpisie nowe na rzecz: ${o.id} i od: ${obca}`), w.czemu);
  assert.equal(d.nr1(d.outlinery()[0]), 'neon');
  d.zNowym({ nowe: undefined, rzecz: o.id, od: obca }); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, d.nr1(r)]), [[o.id, '2']]);
});

test('WY34. bliźniaka poznaje się po obu nazwach z wpisu: tej ze spisu i tej, pod którą narzędzie ma stać w domu', async () => {
  for (const nazwa of ['Piła do modeli', 'pila']) {
  const d = await domZNowym({ wpis: { nazwa: 'pila', nazwa_w_domu: 'Piła do modeli' } }), kod = await d.kod('agent-neon', lista('reka'));
  const reczna = await d.R('agent-neon', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa, opis: 'położona ręką', kod } });
  await d.wdroz(); await d.wdroz();
  assert.deepEqual([d.outlinery().map((r) => r.id), (await d.stan()).stan], [[reczna.rzecz], 'blizniak'], nazwa);
  }
});

test('WY35. klucz zmieniony w spisie po przemianowaniu: to dalej to samo narzędzie, odłożone zostaje odłożone, a odrzucona propozycja nie pyta drugi raz', async () => {
  const d = await domZNowym(); await d.wdroz();
  let o = d.outlinery()[0]; assert.ok(o);
  await d.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: o.id, wersja: o.wersja, cechy: { ...o.cechy, nazwa: 'Spis części' } });
  d.zNowym({ nowe: 'spis-czesci' }); await d.wdroz(); await d.przeprowadz(); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, r.cechy.nazwa]), [[o.id, 'Spis części']]);
  d.pliki.set(OUT, lista(2)); await d.wdroz();
  o = d.outlinery()[0]; assert.deepEqual([d.outlinery().length, d.nr1(o)], [1, '2'], 'następna wersja wchodzi do niego');
  await d.R('jozz', { co: 'odloz', rzecz: o.id, wersja: o.wersja, powod: 'nie teraz' });
  d.zNowym({ nowe: 'jeszcze-inny' }); await d.wdroz();
  assert.deepEqual(d.outlinery().map((r) => [r.id, r.odlozone]), [[o.id, true]]);
  assert.equal((await slowa(d)).filter((x) => /^Nowe narzędzie/.test(x.cechy.tresc)).length, 1);
  // propozycja odrzucona pod starym kluczem
  const e = await domZNowym(), rz = await e.rz(); await e.R('jozz', { co: 'poloz', rodzaj: 'gosc/1', rzecz: e.id, wersja: rz.wersja, obszar: null, cechy: rz.cechy });
  await e.wdroz(); await e.R('jozz', { co: 'odrzuc', propozycja: (await e.czekaja())[0].id });
  e.zNowym({ nowe: 'spis-czesci' }); await e.wdroz();
  assert.deepEqual([(await e.czekaja()).length, e.outlinery().length, (await e.stan()).stan], [0, 0, 'zdjeta']);
  // dwa klucze z jednego pliku: drugi wpis odpada z powodem, a nie bierze cudzej rzeczy
  const f = await domZNowym(); f.pliki.set(SPIS, JSON.stringify({ narzedzia: [NOWY, { ...NOWY, nowe: 'drugi' }] })); await f.wdroz();
  assert.equal(f.outlinery().length, 1); assert.match((await f.zad('', '/api/srodowisko/opis?czesci=wydania')).tekst, /z tego samego pliku zakłada już/);
});

test('WY36. dom pada między założeniem narzędzia a zdaniem o nim: zdanie pada przy następnym obejściu, raz', async () => {
  const d = await domZNowym(); d.nr++; d.teraz += 10 * MINUTA; d.obudz(); await d.m._zasiew();
  const ruch = d.m.srod.ruch.bind(d.m.srod);
  d.m.srod.ruch = async (kto, x, ...reszta) => { if (/^wyd-slowo-nowe_/.test(x.op)) throw new Error('prąd'); return ruch(kto, x, ...reszta); };
  await d.m.alarm(); assert.equal(d.outlinery().length, 1);
  const zdania = async () => (await slowa(d)).filter((x) => /^Nowe narzędzie/.test(x.cechy.tresc)).length;
  assert.equal(await zdania(), 0, 'scena: narzędzie stoi, a zdania nie ma');
  d.obudz(); await d.wdroz(); assert.equal(await zdania(), 1);
  await d.wdroz(); await d.przeprowadz(); await d.wdroz(); assert.deepEqual([await zdania(), d.outlinery().length], [1, 1]);
});
