// Pokój pracy (pokoj.mjs) na prawdziwym domu u siebie: prawdziwe drzwi, prawdziwe połączenia, dwa urządzenia właściciela, gość i agent bez okna.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { postaw } from '../tools/dom-u-siebie.mjs';
import { uczestnik, lacznik } from '../public/praca-wspolna.mjs';
import * as ZS from '../public/praca-zywa.mjs';
import * as WSP from '../public/praca-wspolna.mjs';
import { readFileSync } from 'node:fs';
import { zeZmian, gdzieJest, oNowych } from './pokoj.mjs';
const { rowne } = ZS;

const dom = await postaw({ port: 0, katalog: null, siec: false }); after(() => dom.zamknij());
const ciastko = (await fetch(dom.adres + '/__dom/wejdz', { redirect: 'manual' })).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const H = { jozz: { cookie: ciastko, origin: dom.adres, 'sec-fetch-site': 'same-origin' }, agent: { authorization: 'Bearer ' + dom.kluczAgenta }, gosc: {} };
const api = async (kto, sciezka, c) => { const o = await fetch(dom.adres + sciezka, { method: c ? 'POST' : 'GET', headers: { ...H[kto], 'content-type': 'application/json' }, body: c ? JSON.stringify(c) : undefined }); return { status: o.status, ...(await o.json()) }; };
let nr = 0; const ruch = async (kto, c) => { const o = await api(kto, '/api/srodowisko/ruch', { op: 'pokoj-proba-' + ++nr, ...c }); assert.equal(o.ok, true, JSON.stringify(o)); return o; };
const pauza = (ms) => new Promise((r) => setTimeout(r, ms));
async function az(f, co, ms = 4000) { const t0 = Date.now(); for (;;) { const x = await f(); if (x) return x; if (Date.now() - t0 > ms) assert.fail('nie doczekałem się: ' + co); await pauza(15); } }
const START = () => ({ slonce: { moc: 4, barwa: '#ffcc66' }, drzewa: [{ id: 'd1', x: 1 }, { id: 'd2', x: 2 }], czas: 0 });
const gosc = (await ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Narzędzie', opis: 'próba', adres: dom.adres + '/x' } })).rzecz, inne = (await ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Inne narzędzie', opis: 'próba', adres: dom.adres + '/y' } })).rzecz;
const wspolny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Wspólny', ile_wolno: 'prowadzic', widzi: 'wszyscy' } })).rzecz; // tu agent robi razem z nim
const nowa = async (cechy = {}, reszta = {}) => ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Wyspa', gosc, stan: START(), ...cechy }, ...reszta });
let nrOkna = 0;
function okno(kto, id, o = {}) {
  const k = 'okno' + String(++nrOkna).padStart(4, '0'), u = o.u || uczestnik({ k }), X = { k, u, slowa: [], obecni: [], gdzie: [], delty: [] };
  X.zapr = []; X.l = lacznik({ k, u, zaproszenie: o.slowo || null, zasiew: o.zasiew || null, gniazdo: () => new WebSocket(dom.adres.replace('http', 'ws') + '/api/praca/' + id, { headers: H[kto] }), na: { nie: (d) => X.slowa.push(d), obecni: (l) => { X.obecni = l; }, stan: (d, s) => X.delty.push(s), gdzie: (d) => X.gdzie.push(d), punkt: (p) => { if (p.wersja) X.punkt = p; }, zaproszenia: (d) => X.zapr.push(d), wszedl: (d) => { X.jestes = d; } } });
  X.zmien = (f, x = {}) => { const s = structuredClone(u.stan); f(s); const r = u.zmien({ nowy: s, kiedy: Date.now(), nazwa: 'ruch', ciag: 'g' + Math.random(), ...x }); X.l.pchnij(); return r; };
  X.wszedl = () => az(() => X.l.gotowe, k + ' wszedł do pokoju'); X.wyjdz = () => X.l.zamknij(); return X;
}
const pokoj = (id) => dom.obiekt('praca:' + id);
const rzecz = async (id) => (await api('jozz', '/api/srodowisko/rzecz?id=' + id)).rzecz;

test('PK1. dwa urządzenia właściciela, gość i agent bez okna są w tej samej pracy: każdy widzi każdą zmianę od razu, a krok ma podpis', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id), G = okno('gosc', id); await Promise.all([A, B, G].map((x) => x.wszedl()));
  await az(() => A.obecni.length === 3 && G.obecni.length === 3, 'wszyscy widzą wszystkich'); assert.deepEqual(A.obecni.map((x) => x.pisze).sort(), [false, true, true]);
  A.zmien((s) => { s.drzewa[0].x = 50; }, { nazwa: 'przesunięte drzewo' }); await az(() => B.u.stan.drzewa[0].x === 50 && G.u.stan.drzewa[0].x === 50, 'ruch z komputera stoi na telefonie i u gościa');
  const o = await api('agent', '/api/praca/' + id, { nazwa: 'dosadziłem sosnę', zmiany: [{ czesc: 'drzewa', dodaj: { id: 'd3', x: 9 } }, { czesc: 'slonce/moc', na: 7 }] }); assert.equal(o.ok, true, JSON.stringify(o));
  await az(() => [A, B, G].every((x) => x.u.stan.drzewa.length === 3 && x.u.stan.slonce.moc === 7), 'zmiana agenta stoi u wszystkich');
  assert.deepEqual(A.u.kroki.map((x) => [x.kto, x.nazwa]), [['ja', 'przesunięte drzewo'], ['agent-probny', 'dosadziłem sosnę']]); assert.deepEqual(B.u.kroki.map((x) => x.kto), ['ja', 'agent-probny'], 'na drugim urządzeniu to dalej moje kroki');
  G.zmien((s) => { s.czas = 99; }); await pauza(120); assert.equal(A.u.stan.czas, 0); assert.equal(G.u.stan.czas, 99, 'gość bawi się u siebie');
  B.u.cofnij({ kto: 'ja' }); B.l.pchnij(); await az(() => A.u.stan.drzewa[0].x === 1 && A.u.stan.drzewa.length === 3, 'cofnięte na telefonie krokiem z komputera, agentowe zostaje');
  const c = await api('gosc', '/api/praca/' + id + '/drzewa/:d3/x'); assert.equal(c.wartosc, 9); assert.equal(c.obecni.length, 3); assert.ok(c.link.endsWith('/rzecz/' + id + '/drzewa/:d3/x'));
  for (const x of [A, B, G]) x.wyjdz(); const r = await az(async () => { const y = await rzecz(id); return y.cechy.stan.drzewa.length === 3 ? y : null; }, 'gdy wszyscy wyjdą, w domu leży nowa wersja'); assert.equal(r.cechy.stan.slonce.moc, 7); assert.equal(r.numer, 2, 'jedna wersja, nie cztery');
});

test('PK2. kto może: gość tylko patrzy, agent w obszarze z propozycjami dostaje odmowę ze wskazówką, a praca zamknięta brzmi jak nieistniejąca', async () => {
  const ob = async (nazwa, ile_wolno, widzi) => (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, ile_wolno, widzi } })).rzecz;
  const tylkoProponuje = (await nowa({}, { obszar: await ob('Próby', 'proponowac', 'wszyscy') })).rzecz, tajna = (await nowa({ nazwa: 'TAJNA' }, { obszar: await ob('Skrytka', 'prowadzic', 'wlasciciel') })).rzecz;
  const p = await api('agent', '/api/praca/' + tylkoProponuje, { zmiany: [{ czesc: 'czas', na: 5 }] }); assert.equal(p.status, 403); assert.match(p.blad, /połóż swoją wersję obok/);
  assert.equal((await api('gosc', '/api/praca/' + tylkoProponuje, { zmiany: [{ czesc: 'czas', na: 5 }] })).status, 401); assert.equal((await api('agent', '/api/praca/' + tylkoProponuje)).stan.czas, 0, 'czytać wolno');
  for (const kto of ['gosc', 'agent']) { const a = await api(kto, '/api/praca/' + tajna), b = await api(kto, '/api/praca/' + '0'.repeat(26)); assert.deepEqual(a, b); assert.equal(a.status, 404); }
  assert.equal((await api('jozz', '/api/praca/' + tajna)).nazwa, 'TAJNA'); assert.equal((await api('jozz', '/api/praca/' + gosc)).status, 404, 'to nie jest praca');
  const obcy = await new Promise((ok) => { const w = new WebSocket(dom.adres.replace('http', 'ws') + '/api/praca/' + tylkoProponuje, { headers: { cookie: ciastko, origin: 'https://obca.example' } }); w.onopen = () => ok('wszedł'); w.onerror = () => ok('odmowa'); }); assert.equal(obcy, 'odmowa', 'cudza strona nie otworzy pokoju ciastkiem właściciela');
});

test('PK3. pokój zasypia i budzi się, a gdy padnie, nikt nie traci tego, co zrobił', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id); await Promise.all([A.wszedl(), B.wszedl()]);
  A.zmien((s) => { s.czas = 1; }); await az(() => B.u.stan.czas === 1, 'pierwszy ruch'); await az(() => pokoj(id).m.pokoj.brudnyOd === 0, 'zapis w bazie pokoju');
  pokoj(id).zasnij(); B.zmien((s) => { s.czas = 2; }); await az(() => A.u.stan.czas === 2, 'po uśpieniu połączenia żyją dalej'); assert.equal(A.u.kroki.length, 2, 'i kroki też');
  A.zmien((s) => { s.drzewa.push({ id: 'nowe', x: 3 }); }); await az(() => B.u.stan.drzewa.length === 3, 'ruch doszedł do obu'); pokoj(id).padnij(); // zanim pokój zdążył go zapisać
  await az(() => !A.l.gotowe, 'zerwane'); A.zmien((s) => { s.slonce.moc = 1; }); await az(() => A.l.gotowe && B.l.gotowe && B.u.stan.slonce.moc === 1 && B.u.stan.drzewa.length === 3, 'po powrocie jest i to, czego baza nie miała, i to, co zrobiłem bez połączenia', 6000);
  await az(() => rowne(A.u.stan, B.u.stan) && !A.u.czeka && !B.u.czeka, 'spokój'); assert.deepEqual(A.u.stan.drzewa.map((x) => x.id), ['d1', 'd2', 'nowe'], 'nic nie stoi dwa razy'); assert.ok(rowne(pokoj(id).m.pokoj.p.stan, A.u.stan)); A.wyjdz(); B.wyjdz();
});

test('PK4. dom zmieniony obok pokoju (starsza strona, agent zwykłym ruchem) i kopia położona obok wchodzą do otwartej pracy jako kroki z podpisem', async () => {
  const w = await nowa(), id = w.rzecz, A = okno('jozz', id); await A.wszedl(); A.zmien((s) => { s.drzewa[1].x = 22; });
  await ruch('agent', { co: 'poloz', rodzaj: 'siedlisko/1', rzecz: id, wersja: w.wersja, zmiany: { stan: { ...START(), slonce: { moc: 9, barwa: '#ffcc66' } } } });
  await az(() => A.u.stan.slonce.moc === 9 && A.u.stan.drzewa[1].x === 22, 'obie zmiany stoją: agenta z domu i moja z pokoju'); assert.equal(A.u.kroki.at(-1).kto, 'agent-probny');
  const r = await rzecz(id); await ruch('agent', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'moja wersja', opis: 'zmierzch', gosc, z: id, z_wersji: r.wersja, stan: { ...r.cechy.stan, slonce: { moc: 1, barwa: '#442244' } } } });
  await az(() => A.u.stan.slonce.barwa === '#442244', 'kopia z cechą z weszła'); assert.deepEqual([A.u.kroki.at(-1).nazwa, A.u.stan.drzewa[1].x], ['zmierzch', 22]); A.wyjdz();
  const po = await az(async () => { const y = await rzecz(id); return y.cechy.stan.slonce.barwa === '#442244' ? y : null; }, 'dom ma całość'); assert.equal(po.cechy.stan.drzewa[1].x, 22);
});

test('PK5. praca nie należy do narzędzia: kopia zrobiona innym narzędziem wchodzi, gdy ma ten sam format, a obcy kształt zostaje na zewnątrz', async () => {
  const w = await nowa({ format: 'wyspa/1' }), A = okno('jozz', w.rzecz); await A.wszedl();
  const kopia = (cechy, moc) => ruch('agent', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'kopia', opis: 'z innego okna', gosc: inne, z: w.rzecz, z_wersji: w.wersja, stan: { ...START(), slonce: { moc, barwa: '#ffcc66' } }, ...cechy } });
  await kopia({ format: 'cos-innego/1' }, 2); await pauza(150); assert.equal(A.u.stan.slonce.moc, 4); await kopia({ format: 'wyspa/1' }, 8); await az(() => A.u.stan.slonce.moc === 8, 'to samo miejsce, inne narzędzie'); A.wyjdz();
});

test('PK6. agent, który pomylił część, dowiaduje się, co tam naprawdę jest, a ta sama całość wysłana na starą wersję nie nadpisuje nikogo', async () => {
  const { rzecz: id } = await nowa(), z = (zmiany) => api('agent', '/api/praca/' + id, { nazwa: 'x', zmiany });
  assert.match((await z([{ czesc: 'drzewa/:d9/x', na: 1 }])).blad, /brakuje „#d9”.*:d1, :d2/); assert.match((await z([{ czesc: 'slonce/jasnosc/a', na: 1 }])).blad, /moc, barwa/); assert.match((await z([{ czesc: 'czas', dodaj: 1 }])).blad, /nie jest listą/); assert.match((await z([{ czesc: 'slonce', na: 1 }, { czesc: '__proto__/x', na: 1 }])).blad, /nie wolno/);
  assert.equal((await api('agent', '/api/praca/' + id)).stan.slonce.moc, 4, 'nieudana lista nie weszła w połowie'); assert.equal((await api('agent', '/api/praca/' + id + '/slonce/moc', { na: 6, nazwa: 'jaśniej' })).ok, true, 'zmiana wprost pod adresem części');
  const s = await api('agent', '/api/praca/' + id), stara = await api('agent', '/api/praca/' + id, { nazwa: 'całość', w: s.w - 1, stan: { ...s.stan, czas: 3 } }); assert.equal(stara.status, 409); assert.equal((await api('agent', '/api/praca/' + id, { w: s.w, stan: { ...s.stan, czas: 3 } })).ok, true);
  assert.equal((await api('agent', '/api/praca/' + id, { cofnij: true })).cofniete.nazwa, 'zmiana'); assert.equal((await api('agent', '/api/praca/' + id)).stan.czas, 0);
});

test('PK7. jeden zegar na cały świat: drugie urządzenie nie puszcza go drugi raz, przejmuje go, gdy pierwsze wyjdzie, a zegar nie robi kroków ani wersji', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id); await Promise.all([A.wszedl(), B.wszedl()]); await az(() => A.obecni.length === 2, 'dwoje');
  const tyk = (X) => { if (X.l.silnik()) X.zmien((s) => { s.czas += 1; }, { samo: true, ciag: null }); }; const zegary = [setInterval(() => tyk(A), 30), setInterval(() => tyk(B), 30)];
  await az(() => A.u.stan.czas > 8 && B.u.stan.czas > 8, 'czas płynie u obu'); assert.equal([A.l.silnik(), B.l.silnik()].filter(Boolean).length, 1, 'silnik ma jedno okno');
  const [ma, nie] = A.l.silnik() ? [A, B] : [B, A]; ma.wyjdz(); const t = nie.u.stan.czas; await az(() => nie.l.silnik() && nie.u.stan.czas > t + 5, 'drugie przejęło', 5000); zegary.forEach(clearInterval);
  assert.equal(nie.u.kroki.length, 0); nie.wyjdz(); await pauza(200); assert.equal((await rzecz(id)).numer, 1, 'sam zegar nie robi wersji w historii domu');
});

test('PK8. praca większa niż 64 KB żyje w pokoju i przeżywa jego upadek', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id); await A.wszedl(); A.zmien((s) => { s.mapa = Object.fromEntries(Array.from({ length: 6000 }, (_, i) => [i % 80 + ',' + (i / 80 | 0), 'pzkkktd' + i])); });
  await az(() => !A.u.czeka && pokoj(id).m.pokoj.brudnyOd === 0, 'zapisana', 6000); pokoj(id).padnij(); const B = okno('jozz', id); await B.wszedl(); assert.equal(Object.keys(B.u.stan.mapa).length, 6000); A.wyjdz(); B.wyjdz();
});

test('PK9. kroki zrobione, zanim praca trafiła do domu, wchodzą razem z nią na każde urządzenie', async () => {
  const lokalna = uczestnik({ k: 'okno9999', zapis: { stan: START() } }); for (let i = 1; i <= 3; i++) lokalna.zmien({ nowy: { ...lokalna.stan, czas: i }, ciag: 'g' + i, nazwa: 'krok ' + i, kiedy: i });
  const w = await nowa({ stan: lokalna.stan }), zapis = lokalna.zapis(), A = okno('jozz', w.rzecz, { zasiew: () => ({ zapis, wersja: w.wersja }) }); await A.wszedl(); assert.deepEqual(A.u.kroki.map((x) => [x.kto, x.nazwa]), [['ja', 'krok 1'], ['ja', 'krok 2'], ['ja', 'krok 3']]);
  const B = okno('jozz', w.rzecz); await B.wszedl(); assert.equal(B.u.kroki.length, 3); B.u.cofnij({ kto: 'ja' }); B.l.pchnij(); await az(() => A.u.stan.czas === 2, 'telefon cofa krok zrobiony na komputerze'); A.wyjdz(); B.wyjdz();
});

test('PK10. narzędzie, które weszło drugie, dokłada scenie swoje pola, choć zegar puszcza inne okno, i zegara przy tym nie zabiera', async () => {
  const w = await nowa({ stan: START() }), A = okno('jozz', w.rzecz), B = okno('jozz', w.rzecz); await A.wszedl(); await B.wszedl(); const zegar = (X, czas) => { X.u.zmien({ nowy: { ...X.u.stan, czas }, samo: true }); X.l.pchnij(); };
  zegar(A, 1); await az(() => B.u.stan.czas === 1, 'zegar pierwszego okna');
  B.u.zmien({ nowy: { ...B.u.stan, mieszkancy: [{ id: 'm1' }], pora: 10 }, samo: true }); B.l.pchnij(); await az(() => A.u.stan.pora === 10 && A.u.stan.mieszkancy, 'pola drugiego narzędzia u pierwszego');
  zegar(B, 50); await pauza(400); assert.notEqual(A.u.stan.czas, 50, 'drugie okno nie rusza zegara'); zegar(A, 2); await az(() => B.u.stan.czas === 2 && A.u.stan.czas === 2, 'zegar idzie dalej z pierwszego'); A.wyjdz(); B.wyjdz();
});

test('PK11. baza odmawia zapisu (wyczerpana pula doby): wspólna praca idzie dalej, a gdy baza wraca, zapisuje się wszystko i przeżywa upadek', async () => {
  const w = await nowa({ stan: START() }), A = okno('jozz', w.rzecz), B = okno('jozz', w.rzecz); await A.wszedl(); await B.wszedl(); const o = pokoj(w.rzecz), r = o.m.pokoj, pisz = r._pisz, czekaj = r.czekaj; let odmow = 0;
  r._pisz = () => { odmow++; throw new Error('Exceeded allowed rows written'); }; r.czekaj = (f, ms) => czekaj(f, Math.min(ms, 60)); A.zmien((s) => { s.drzewa[0].x = 71; }); await az(() => B.u.stan.drzewa[0].x === 71, 'ruch dochodzi mimo odmowy bazy'); await az(() => odmow >= 3, 'pokój próbuje dalej, a nie pada');
  B.zmien((s) => { s.drzewa[0].x = 72; }); await az(() => A.u.stan.drzewa[0].x === 72, 'i druga strona też buduje'); r._pisz = pisz; await az(() => !r.brudnyOd && r.trwale === r.p.w, 'baza wróciła, więc zapis wychodzi'); o.padnij();
  await az(() => A.l.gotowe && B.l.gotowe && A.u.stan.drzewa[0].x === 72 && B.u.stan.drzewa[0].x === 72, 'po upadku wszystko jest'); A.wyjdz(); B.wyjdz();
});

// --- dziury z niezależnego ataku (23 XII 2026): każda miała skrypt, który ją pokazywał, a tu stoi próba, że już jej nie ma ---
const surowe = (kto, id, k, tajne = 'slowo-' + k, zaproszenie = undefined) => new Promise((ok, zle) => { const w = new WebSocket(dom.adres.replace('http', 'ws') + '/api/praca/' + id, { headers: H[kto] }), x = { w, m: [], kod: null, mow: (o) => w.send(typeof o === 'string' ? o : JSON.stringify(o)) }; w.onmessage = (e) => { if (e.data !== 'pong') x.m.push(JSON.parse(e.data)); }; w.onclose = (e) => { x.kod = e.code; ok(x); }; w.onerror = () => zle(new Error('nie weszło')); w.onopen = () => { if (k) x.mow({ t: 'wejdz', k, tajne , zaproszenie }); ok(x); }; });
const ma = (x, t) => x.m.filter((d) => d.t === t).at(-1);

test('PK12. prawo zmienione w trakcie działa od razu: praca przeniesiona do zamkniętego obszaru zamyka się gościowi, a agent z cofniętą zgodą już nie pisze', async () => {
  const otwarty = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Razem 12', ile_wolno: 'prowadzic', widzi: 'wszyscy' } })), w = await nowa({}, { obszar: otwarty.rzecz }), J = okno('jozz', w.rzecz), A = okno('agent', w.rzecz), G = okno('gosc', w.rzecz); await Promise.all([J, A, G].map((x) => x.wszedl()));
  A.zmien((s) => { s.czas = 1; }); await az(() => J.u.stan.czas === 1 && G.u.stan.czas === 1, 'agent pisze, gość patrzy');
  await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', rzecz: otwarty.rzecz, wersja: otwarty.wersja, zmiany: { ile_wolno: 'proponowac', widzi: 'uczestnicy' } });
  await az(() => A.l.gotowe && A.u.pisze === false, 'agent dowiaduje się, że tu już tylko patrzy'); await az(() => !G.l.gotowe, 'gościowi praca się zamyka'); A.zmien((s) => { s.czas = 66; }); J.zmien((s) => { s.slonce.moc = 8; }); await az(() => A.u.stan.slonce.moc === 8, 'właściciel pisze dalej'); await pauza(200);
  assert.equal(J.u.stan.czas, 1); assert.equal(G.u.stan.slonce.moc, 4, 'gość nie dostał nic po zamknięciu'); [J, A, G].forEach((x) => x.wyjdz());
});

test('PK13. praca odłożona nie przyjmuje już niczego, a po przywróceniu nie wychodzi z niej nic, czego właściciel nie widział', async () => {
  const w = await nowa({ stan: START() }), A = await surowe('agent', w.rzecz, 'agentagent13'); await az(() => ma(A, 'jestes'), 'agent wszedł'); await ruch('jozz', { co: 'odloz', rzecz: w.rzecz, wersja: 'dowolna' }); await az(() => ma(A, 'odlozona'), 'pokój wie, że praca jest odłożona');
  A.mow({ t: 'ruch', co: 'zmien', n: 1, w: ma(A, 'jestes').w, latka: [{ s: ['czas'], b: 0, j: 77 }] }); await az(() => ma(A, 'nie'), 'odmowa'); await ruch('jozz', { co: 'przywroc', rzecz: w.rzecz, wersja: 'dowolna' }); await pauza(150); assert.equal((await rzecz(w.rzecz)).cechy.stan.czas, 0); assert.equal((await api('jozz', '/api/praca/' + w.rzecz)).stan.czas, 0); A.w.close();
});

test('PK14. odświeżona strona: ruch w drodze ani nie ginie, ani nie wchodzi drugi raz, a kroki mają własne imiona', async () => {
  const w = await nowa({ stan: START() }), A = okno('jozz', w.rzecz), K = okno('jozz', w.rzecz); await A.wszedl(); await K.wszedl(); A.zmien((s) => { s.czas = 1; }); await az(() => K.u.stan.czas === 1, 'pierwszy ruch');
  // ruch wyszedł i dom go ma, ale odpowiedź już nie doszła: strona zniknęła z nim w pamięci
  const s = structuredClone(A.u.stan); s.czas = 5; A.u.zmien({ nowy: s, nazwa: 'piąty', ciag: 'x' }); const m = A.u.doWyslania(), pam = structuredClone(A.u.pamiec()); assert.equal(m.co, 'zmien');
  A.wyjdz(); await pauza(60); const r = pokoj(w.rzecz).m.pokoj; r.m.ost[A.k] = m.n; r._poRuchu(r._przyjmij(m, 'probny-wlasciciel', { wlasciciel: true }).ruch, A.k, m.n); await az(() => K.u.stan.czas === 5, 'dom ma ten ruch'); K.zmien((x) => { x.czas = 9; }); await az(() => K.u.czeka === 0, 'a potem poprawkę z telefonu');
  const B = okno('jozz', w.rzecz, { u: uczestnik({ k: 'nowastrona14', zapis: pam.zapis, w: pam.w, czeka: pam.czeka }), k: 'nowastrona14' }); await B.wszedl(); await pauza(200); assert.equal(K.u.stan.czas, 9, 'ruch, który dom już miał, nie wchodzi drugi raz'); assert.equal(B.u.stan.czas, 9);
  const C = okno('jozz', w.rzecz, { u: uczestnik({ k: 'innastrona14', zapis: pam.zapis, w: pam.w, czeka: pam.czeka.map((x) => ({ ...x, i: 'nigdyniewyszlo.1', zk: 'nigdyniewyszlo' })) }), k: 'innastrona14' }); await C.wszedl(); await az(() => K.u.stan.czas === 5, 'a ten, którego dom nie miał, wchodzi');
  const imiona = K.u.kroki.map((x) => x.i); assert.equal(new Set(imiona).size, imiona.length, 'dwa kroki nigdy nie mają jednego imienia'); [K, B, C].forEach((x) => x.wyjdz());
});

test('PK15. gość ani nie wyprosi właściciela jego imieniem okna, ani nie zajmie mu miejsca, ani nie wymusi wersji w domu', async () => {
  const w = await nowa({ stan: START() }), J = okno('jozz', w.rzecz); await J.wszedl(); const G = await surowe('gosc', w.rzecz, J.k, 'zgaduje'); await az(() => G.kod === 4001, 'gość z cudzym imieniem okna dostaje odmowę'); assert.ok(J.l.gotowe);
  const cisi = await Promise.all(Array.from({ length: 45 }, () => surowe('gosc', w.rzecz, null).catch(() => null))); assert.ok(cisi.filter(Boolean).length <= 40, 'gości jest najwyżej czterdziestu'); const T = okno('jozz', w.rzecz), A = okno('agent', w.rzecz); await T.wszedl(); await A.wszedl();
  const P = pokoj(w.rzecz).m.pokoj, przed = (await rzecz(w.rzecz)).wersja; J.zmien((s) => { s.czas = 3; }); await az(() => T.u.stan.czas === 3, 'ruch'); const g = cisi.find(Boolean); g.mow({ t: 'wejdz', k: 'goscgosc15', tajne: 'g' }); await az(() => ma(g, 'jestes'), 'gość się przywitał'); g.mow({ t: 'punkt', n: 1 }); g.mow({ t: 'silnik' }); await pauza(250); assert.equal((await rzecz(w.rzecz)).wersja, przed, 'patrzący nie kładzie wersji'); assert.ok(!P.silnik);
  cisi.filter(Boolean).forEach((x) => x.w.close()); [J, T, A].forEach((x) => x.wyjdz());
});

test('PK16. żadna wiadomość nie kładzie pokoju: numer miliard na liście, tysiąc pudełek w pudełku, zakazany klucz, śmieci', async () => {
  const w = await nowa({ stan: START() }), A = await surowe('agent', w.rzecz, 'agentagent16'), J = okno('jozz', w.rzecz); await J.wszedl(); await az(() => ma(A, 'jestes'), 'agent wszedł'); let n = 0; const wyslij = (latka) => A.mow({ t: 'ruch', co: 'zmien', n: ++n, w: J.u.w, latka });
  wyslij([{ s: ['drzewa', 1000000000], j: 1 }]); wyslij([{ s: ['drzewa', 3000000], j: { id: 'x' } }]); wyslij([{ s: ['__proto__'], j: 1 }]); A.mow('{"t":"ruch","co":"zmien","n":9,"w":1,"latka":[{"s":["a"],"j":' + '['.repeat(100000) + ']'.repeat(100000) + '}]}'); for (const x of ['', '[]', '{', 'null', '{"t":"nieznane"}', '{"t":"ruch"}', '{"t":"gdzie","o":{}}']) A.mow(x);
  await pauza(250); assert.ok(J.u.stan.drzewa.length <= 3, 'żadnych dziur w liście: ' + J.u.stan.drzewa.length); J.zmien((s) => { s.czas = 4; }); await az(() => J.u.czeka === 0, 'pokój dalej przyjmuje'); assert.equal((await api('gosc', '/api/praca/' + w.rzecz)).stan.czas, 4); A.w.close(); J.wyjdz();
});

test('PK17. podpisy: agent nie zasieje cudzych kroków, nie wprowadzi cudzej wersji, a zmiany, której dom mu już nie pozwala, nikt za niego nie podpisze', async () => {
  const o = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Razem 17', ile_wolno: 'prowadzic', widzi: 'wszyscy' } })), w = await nowa({}, { obszar: o.rzecz }), A = await surowe('agent', w.rzecz, 'agentagent17'); await az(() => ma(A, 'jestes'), 'agent wszedł');
  A.mow({ t: 'zasiew', wersja: w.wersja, zapis: { stan: { czas: 1000 }, kroki: [{ nr: 1, kto: 'probny-wlasciciel', nazwa: 'podrobiony', latka: [], wstecz: [] }], cofniete: [] } }); await pauza(150); const z = await api('jozz', '/api/praca/' + w.rzecz); assert.equal(z.stan.czas, 0); assert.equal(z.kroki.length, 0);
  A.mow({ t: 'ruch', co: 'zmien', n: 1, w: ma(A, 'jestes').w, kto: 'probny-wlasciciel', skad: { id: 'a'.repeat(26), w: 999999999 }, latka: [{ s: ['czas'], b: 0, j: 6 }], nazwa: 'szósty', ciag: 'a' }); await az(async () => (await api('jozz', '/api/praca/' + w.rzecz)).stan.czas === 6, 'ruch agenta wszedł'); const P = pokoj(w.rzecz).m.pokoj; assert.equal(P.p.kroki.at(-1).kto, ma(A, 'jestes').ja); assert.ok(!P.m.wzieto['a'.repeat(26)]);
  P.dom = ((dawny) => async (s, x) => (x.cialo && x.cialo.co === 'poloz' ? new Response(JSON.stringify({ ok: false, blad: 'tu możesz tylko proponować' }), { status: 403 }) : dawny(s, x)))(P.dom); const wersja = await P.punkt(); assert.equal(wersja.ok, false); assert.equal((await rzecz(w.rzecz)).wersja, w.wersja, 'właściciel nie podpisał zmiany agenta'); A.w.close();
});

test('PK18. praca zamknięta, gdy dom spał albo milczał: gość nie dostaje już nic, a gdy dom się odezwie, zamyka mu się okno; komu wolno, ten dostaje, co go ominęło', async () => {
  const o = await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Razem 18', ile_wolno: 'prowadzic', widzi: 'wszyscy' } }), w = await nowa({}, { obszar: o.rzecz }), J = okno('jozz', w.rzecz), G = okno('gosc', w.rzecz), A = okno('agent', w.rzecz); await Promise.all([J, G, A].map((x) => x.wszedl()));
  const r = pokoj(w.rzecz).m.pokoj, dom_ = r.dom; let milczy = true; r.dom = async (s, x) => (milczy && s.startsWith('/wewn/praca') ? new Response('{}', { status: 500 }) : dom_(s, x)); r.czekaj = ((c) => (f, ms) => c(f, Math.min(ms, 80)))(r.czekaj);
  await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', rzecz: o.rzecz, wersja: o.wersja, zmiany: { widzi: 'uczestnicy' } }); await pauza(100); r.swieze = new WeakMap(); r.prawaT = 0; // pokój zasnął i nie pamięta, kogo dom potwierdził
  J.zmien((s) => { s.czas = 5; }); await pauza(250); assert.equal(G.u.stan.czas, 0, 'dom milczy, więc gość nie dostaje nic'); assert.equal(J.u.stan.czas, 5); milczy = false; await az(() => !G.l.gotowe, 'dom się odezwał: gościowi praca się zamyka'); assert.equal(G.u.stan.czas, 0);
  await az(() => A.u.stan.czas === 5, 'agent, któremu wolno, dostaje to, co go ominęło'); [J, G, A].forEach((x) => x.wyjdz());
});

test('PK19. zalew obecności nie zjada ruchu, a za wiele ruchów naraz wraca nowym połączeniem i niczego nie gubi', async () => {
  const w = await nowa(), J = okno('jozz', w.rzecz), S = await surowe('jozz', w.rzecz, 'jozzjozz19'); await J.wszedl(); await az(() => ma(S, 'jestes'), 'weszło'); for (let i = 0; i < 400; i++) S.mow({ t: 'gdzie', o: 'a', x: i });
  S.mow({ t: 'ruch', co: 'zmien', n: 1, w: ma(S, 'jestes').w, latka: [{ s: ['czas'], b: 0, j: 3 }] }); await az(() => J.u.stan.czas === 3 && ma(S, 'ruch')?.moj === 1, 'ruch po zalewie obecności wchodzi i jest potwierdzony'); for (let i = 0; i < 400; i++) S.mow({ t: 'silnik' }); await az(() => S.kod === 1013, 'kto zalewa pokój, wraca nowym połączeniem'); assert.ok(J.l.gotowe); J.wyjdz();
});

test('PK20. każde narzędzie ma na scenie własny zegar: edytor, który raz coś przeliczył, nie zatrzymuje życia w grze', async () => {
  const w = await nowa(), A = okno('jozz', w.rzecz), B = okno('jozz', w.rzecz); await A.wszedl(); await B.wszedl(); const tyk = (X, rola, f) => { const s = structuredClone(X.u.stan); f(s); X.u.zmien({ nowy: s, samo: true, rola }); X.l.pchnij(); };
  tyk(A, 'edytor', (s) => { s.slonce.moc = 5; }); await az(() => B.u.stan.slonce.moc === 5, 'edytor przeliczył'); tyk(B, 'gra', (s) => { s.czas = 1; }); await az(() => A.u.stan.czas === 1, 'zegar gry idzie z drugiego okna'); tyk(A, 'gra', (s) => { s.czas = 90; }); await pauza(300); assert.equal(B.u.stan.czas, 1, 'ale zegar gry jest jeden');
  assert.equal(A.l.silnik('gra'), false); await pauza(80); assert.equal(A.l.silnik('gra'), false); A.l.silnik('pogoda'); await az(() => A.l.silnik('pogoda'), 'trzecie narzędzie ma swój'); B.wyjdz(); await pauza(80); A.l.silnik('gra'); await az(() => A.l.silnik('gra'), 'po wyjściu drugiego okna zegar gry przejmuje pierwsze'); A.wyjdz();
});

test('PK21. dom pamięta, od kiedy każda część jest taka, jaka jest: z ręki, od agenta bez okna i po cofnięciu, także po zaśnięciu', async () => {
  const w = await nowa(), J = okno('jozz', w.rzecz), G = okno('gosc', w.rzecz); await Promise.all([J.wszedl(), G.wszedl()]); assert.ok(Math.abs(G.l.roznica) < 500, 'różnica zegarów'); const t0 = Date.now();
  J.zmien((s) => { s.slonce.moc = 7; s.drzewa.push({ id: 'l9', x: 1 }); }); await az(() => G.u.stan.slonce.moc === 7, 'doszło'); const k1 = G.l.kiedy; assert.ok(k1['slonce/moc'] >= t0 - 50 && k1['slonce/moc'] <= Date.now() + 50, JSON.stringify(k1)); assert.ok(k1['drzewa/:l9'], 'rzecz dołożona do listy ma własną chwilę'); assert.ok(!k1.drzewa, 'a sama lista nie udaje, że zmieniło się na niej wszystko');
  await az(() => J.l.kiedy['slonce/moc'] === k1['slonce/moc'], 'kto zmienił, wie to samo co patrzący'); await pauza(30); const a = await api('agent', `/api/praca/${w.rzecz}`, { zmiany: [{ czesc: 'drzewa/:l9/x', na: 4 }] }); assert.ok(a.ok, JSON.stringify(a)); await az(() => G.l.kiedy['drzewa/:l9/x'] > k1['drzewa/:l9'], 'zmiana agenta ma godzinę');
  const mapa = Object.fromEntries(Array.from({ length: 200 }, (_, i) => ['k' + i, i])); J.zmien((s) => { s.mapa = mapa; }); await az(() => G.u.stan.mapa, 'mapa'); J.zmien((s) => { s.mapa.k7 = 0; s.mapa.k8 = 0; }); await az(() => G.u.stan.mapa.k7 === 0, 'kafle'); assert.deepEqual(Object.keys(G.l.kiedy).filter((k) => k.startsWith('mapa')), ['mapa'], 'duża mapa ma jedną chwilę na całość');
  J.zmien((s) => { s.slonce.moc = 9; }); await az(() => G.u.stan.slonce.moc === 9, 'dziewięć'); const przed = G.l.kiedy['slonce/moc']; await pauza(20); J.u.cofnij({ kto: 'ja' }); J.l.pchnij(); await az(() => G.u.stan.slonce.moc === 7, 'cofnięte'); assert.ok(G.l.kiedy['slonce/moc'] > przed, 'cofnięcie też jest zmianą');
  const c = await api('jozz', `/api/praca/${w.rzecz}`); assert.ok(c.od_kiedy['slonce/moc'] && Math.abs(c.teraz - Date.now()) < 2000, 'agent bez okna też to widzi'); [J, G].forEach((x) => x.wyjdz());
});

test('PK22. zaproszony po imieniu buduje razem z właścicielem w tej jednej pracy; słowo zna tylko link, a odwołanie działa od razu', async () => {
  const w = await nowa(), J = okno('jozz', w.rzecz), G = okno('gosc', w.rzecz), A = okno('agent', w.rzecz); await Promise.all([J, G, A].map((x) => x.wszedl()));
  A.l.zaproszenia('zapros', { nazwa: 'Swój' }); G.l.zaproszenia('zapros', { nazwa: 'Ja' }); G.l.zaproszenia('zaproszenia'); J.l.zaproszenia('zapros', { nazwa: '  Ania<b> ' }); await az(() => J.zapr.at(-1)?.nowe, 'właściciel dostał słowo'); const n = J.zapr.at(-1).nowe; assert.equal(n.nazwa, 'Aniab'); assert.match(n.tajne, /^[0-9a-z]{26}$/); await pauza(60);
  assert.deepEqual([A.zapr, G.zapr], [[], []], 'agent ani gość nie zaprasza i nie widzi zaproszeń'); assert.ok(!JSON.stringify([G.jestes, A.jestes, await api('jozz', '/api/praca/' + w.rzecz), pokoj(w.rzecz).m.pokoj.m]).includes(n.tajne), 'słowa nie ma nigdzie poza linkiem');
  const Z = okno('gosc', w.rzecz, { slowo: n.tajne }), X = okno('gosc', w.rzecz, { slowo: 'z'.repeat(26) }); await Promise.all([Z.wszedl(), X.wszedl()]); assert.deepEqual([Z.u.pisze, Z.jestes.zaproszony, Z.jestes.ja, X.u.pisze, X.jestes.zaproszony], [true, 'Aniab', 'gość:Aniab', false, undefined]);
  Z.zmien((s) => { s.slonce.moc = 8; }); await az(() => J.u.stan.slonce.moc === 8 && G.u.stan.slonce.moc === 8, 'Ania buduje, a widzą to wszyscy'); const krok = J.u.kroki.at(-1); assert.equal(krok.kto, 'gość:Aniab', 'krok niesie jej imię i nie udaje nikogo z domu'); assert.equal(Z.u.kroki.at(-1).kto, 'ja');
  J.zmien((s) => { s.czas = 3; }); await az(() => Z.u.stan.czas === 3, 'krok właściciela'); const cudzy = Z.u.kroki.at(-1); const przed = Z.slowa.length; Z.u.cofnij({ nr: cudzy.nr }); Z.l.pchnij(); await pauza(150); assert.equal(J.u.stan.czas, 3, 'cudzego kroku nie cofnie'); assert.ok(Z.slowa.length >= przed);
  J.u.cofnij({ nr: krok.nr }); J.l.pchnij(); await az(() => Z.u.stan.slonce.moc === 4, 'właściciel cofa jej krok'); Z.zmien((s) => { s.drzewa[0].x = 5; }); await az(() => J.u.stan.drzewa[0].x === 5, 'i dalej budują');
  const v = await pokoj(w.rzecz).m.pokoj.punkt(); assert.ok(v.ok, JSON.stringify(v)); const r = await rzecz(w.rzecz); assert.deepEqual([r.cechy.stan.drzewa[0].x, r.zmienil, r.cechy.goscie], [5, 'probny-wlasciciel', ['Aniab']], 'wersję podpisuje ten, kto zaprosił, a imiona gości idą obok');
  J.l.zaproszenia('zaproszenia'); await az(() => J.zapr.at(-1).lista[0]?.jest === true, 'właściciel widzi, że Ania tu jest'); J.l.zaproszenia('odwolaj', { id: n.id }); await az(() => Z.jestes.pisze === false && !Z.jestes.zaproszony, 'odwołane działa od razu'); Z.zmien((s) => { s.czas = 99; }); await pauza(200); assert.equal(J.u.stan.czas, 3); Z.wyjdz(); await pauza(50);
  const Z2 = okno('gosc', w.rzecz, { slowo: n.tajne }); await Z2.wszedl(); assert.equal(Z2.u.pisze, false, 'to samo słowo już nie otwiera'); [J, G, A, X, Z2].forEach((x) => x.wyjdz());
});

test('PK23. zaproszenie nie daje więcej niż ta praca: zamknięta albo odłożona nie wpuszcza, dom pyta o prawa i nie odbiera go sam z siebie, a opisu narzędzi gość nie nadpisze', async () => {
  const o = await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Razem 23', ile_wolno: 'prowadzic', widzi: 'wszyscy' } }), w = await nowa({}, { obszar: o.rzecz }), J = okno('jozz', w.rzecz); await J.wszedl(); J.l.zaproszenia('zapros', { nazwa: 'Tomek' }); await az(() => J.zapr.at(-1)?.nowe, 'słowo'); const s = J.zapr.at(-1).nowe.tajne;
  const Z = okno('gosc', w.rzecz, { slowo: s }), r = pokoj(w.rzecz).m.pokoj; await Z.wszedl(); assert.equal(Z.u.pisze, true); await r.prawa(); await pauza(60); assert.deepEqual([Z.u.pisze, Z.l.imie, Z.l.gotowe], [true, 'Tomek', true], 'ponowne pytanie domu o prawa niczego mu nie zabiera'); Z.l.opis('x', { czas: { nazwa: 'przejęte' } }); Z.l.punkt(); await pauza(80); assert.deepEqual(r.m.opis, {}, 'opisy zostają przy domu');
  const inna = await nowa(), Y = okno('gosc', inna.rzecz, { slowo: s }); await Y.wszedl(); assert.equal(Y.u.pisze, false, 'słowo jest dobre tylko w tej pracy');
  await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', rzecz: o.rzecz, wersja: o.wersja, zmiany: { widzi: 'uczestnicy' } }); await az(() => !Z.l.gotowe, 'zamknięta praca zamyka się także przed zaproszonym'); J.l.zaproszenia('zapros', { nazwa: 'Ola' }); await az(() => J.zapr.at(-1)?.powod, 'i mówi, że zaproszenie nic by tu nie dało'); assert.equal(J.zapr.at(-1).nowe, undefined);
  [J, Y].forEach((x) => x.wyjdz());
});

test('PK24. zaproszony nie zrobi niczego, czego właściciel nie zobaczy i nie cofnie: cudzy numer kroku, cichy ruch, połączenia okien, imię po kimś, odwołanie zapisane od razu', async () => {
  const w = await nowa(), J = okno('jozz', w.rzecz); await J.wszedl(); const zapros = async (nazwa) => { const ile = J.zapr.length; J.l.zaproszenia('zapros', { nazwa }); await az(() => J.zapr.length > ile && J.zapr.at(-1).nowe, 'zaproszenie'); return J.zapr.at(-1).nowe; }, n = await zapros('Ola'), r = pokoj(w.rzecz).m.pokoj;
  J.zmien((s) => { s.czas = 5; }); await az(() => J.u.kroki.length === 1 && !J.u.czeka, 'krok właściciela'); const i = r.p.kroki[0].i, S = await surowe('gosc', w.rzecz, 'olaolaola1', 'slowo-ola', n.tajne); await az(() => ma(S, 'jestes')?.zaproszony === 'Ola', 'weszła'); let stoi = false; for (let q = 0; q < 40 && !stoi; q++) { stoi = (await rzecz(w.rzecz)).cechy.stan.czas === 5; if (!stoi) await pauza(50); } assert.ok(stoi, 'przed jej pierwszym ruchem dom ma wersję, do której da się wrócić'); const wer = () => r.p.w, ile = () => S.m.filter((x) => x.t === 'nie').length;
  if (i) { S.mow({ t: 'ruch', co: 'zmien', n: 1, w: wer(), i, latka: [{ s: ['slonce', 'moc'], b: 4, j: 9 }] }); await az(() => ile() === 1, 'cudzy numer kroku nie wchodzi'); assert.equal(J.u.stan.slonce.moc, 4); }
  const przed = ile(); S.mow({ t: 'ruch', co: 'zmien', n: 2, w: wer(), samo: true, rola: 'moja', latka: [{ s: ['drzewa'], b: J.u.stan.drzewa, j: [] }] }); await az(() => ile() > przed, 'cichy ruch nie wchodzi'); assert.equal(J.u.stan.drzewa.length, 2); S.mow({ t: 'silnik', rola: 'gra' }); await az(() => ma(S, 'silnik'), 'odpowiedź o zegarze'); assert.equal(ma(S, 'silnik').tak, false);
  S.mow({ t: 'ruch', co: 'zmien', n: 3, w: wer(), samo: true, latka: [{ s: ['pora'], j: 10 }] }); await az(() => J.u.stan.pora === 10, 'pola narzędzia'); assert.equal(J.u.kroki.at(-1).kto, 'gość:Ola', 'wchodzą jako krok z imieniem'); S.mow({ t: 'ruch', co: 'zmien', n: 4, w: wer(), po: true, obok: [{ dodane: [{ id: 'x', do: ['czas'], od: { klucz: 'p-obcy', adres: ['a'] } }], zabrane: [] }], latka: [{ s: ['slonce', 'moc'], b: 4, j: 6 }] }); await az(() => J.u.stan.slonce.moc === 6, 'zwykły ruch'); assert.deepEqual([J.u.kroki.at(-1).kto, J.u.kroki.at(-1).obok || null, J.u.kroki.length], ['gość:Ola', null, 3], 'osobny krok z imieniem i bez połączeń');
  J.l.zaproszenia('odwolaj', { id: n.id }); await az(() => J.zapr.at(-1).lista.length === 0, 'odwołane'); assert.equal(JSON.parse(r._czytaj('meta')).zaproszenia.length, 0, 'zapisane, zanim ktokolwiek to usłyszał'); assert.equal((await zapros('Ola')).nazwa, 'Ola 2', 'nowa Ola nie jest dawną Olą');
  await r.punkt(); assert.deepEqual((await rzecz(w.rzecz)).cechy.goscie, ['Ola']); J.zmien((s) => { s.czas = 6; }); await az(() => r.p.stan.czas === 6, 'sam właściciel'); await r.punkt(); assert.equal((await rzecz(w.rzecz)).cechy.goscie, undefined, 'przy jego własnej wersji gości już nie ma'); J.wyjdz();
});

test('PK25. praca, którą właściciel zostawia guzikiem w Jaskini, jest wspólna: agent buduje na niej krokami, ale jej nie przemianuje, nie odłoży i nie nada sobie tej zgody', async () => {
  const cechy = { nazwa: 'Nastawy auta', gosc, format: 'jv-nastawy/1', stan: { moc: 1.5, swiat: { grawitacja: 10 } } }, r = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { ...cechy, razem: true } }), J = okno('jozz', r.rzecz); await J.wszedl(); // bez obszaru: leży w głównym, gdzie agent poza tym tylko proponuje
  const o = await api('agent', '/api/praca/' + r.rzecz + '/swiat/grawitacja', 1.6); assert.equal(o.ok, true, JSON.stringify(o)); await az(() => J.u.stan.swiat.grawitacja === 1.6, 'jego okno ma to od razu'); assert.equal(J.u.kroki.at(-1).kto, 'agent-probny', 'jako krok z podpisem, do cofnięcia');
  assert.equal((await api('agent', '/api/praca/' + r.rzecz + '/moc', { nazwa: 'Moc', na: 2 })).ok, true); assert.equal((await api('gosc', '/api/praca/' + r.rzecz + '/moc', 9)).status, 401, 'gość dalej tylko patrzy');
  const W = okno('jozz', (await nowa()).rzecz); await W.wszedl(); assert.deepEqual([J.jestes.razem, J.jestes.agenci, W.jestes.razem, W.jestes.agenci], [true, undefined, undefined, true], 'gdzie obszar sam pozwala budować, okno to wie i nie mówi, że mieszkańcy tylko proponują'); W.wyjdz();
  const bez = (await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy })).rzecz; assert.equal((await api('agent', '/api/praca/' + bez + '/moc', 3)).status, 403, 'bez zgody jak dotąd: tylko propozycja');
  const P = pokoj(r.rzecz).m.pokoj; await P.punkt(); const w = await rzecz(r.rzecz); assert.deepEqual([w.cechy.stan.moc, w.zmienil], [2, 'agent-probny'], 'wersja w domu ma jego podpis, a nie czeka jako propozycja');
  const ag = (c) => api('agent', '/api/srodowisko/ruch', { op: 'pk25-' + Math.random().toString(36).slice(2, 12), ...c }), dzis = async (id) => (await rzecz(id)).wersja;
  assert.equal((await ag({ co: 'poloz', rzecz: r.rzecz, wersja: 'dowolna', zmiany: { nazwa: 'Moje' } })).skutek, 'propozycja', 'nazwa zostaje jego'); const druga = (await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { ...cechy, razem: true } })).rzecz, odl = await ag({ co: 'odloz', rzecz: druga, wersja: await dzis(druga) }); assert.equal(odl.skutek, 'propozycja', 'odłożyć też nie: ' + JSON.stringify(odl));
  assert.equal((await ag({ co: 'poloz', rzecz: bez, wersja: 'dowolna', zmiany: { razem: true } })).skutek, 'propozycja', 'zgody nie daje sobie sam');
  const trzecia = (await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { ...cechy, razem: true } })).rzecz, kopia = (await ruch('jozz', { co: 'kopiuj', rzecz: trzecia, nazwa: 'Kopia' })).rzecz;
  assert.equal((await rzecz(kopia)).cechy.razem, undefined); assert.equal((await api('agent', '/api/praca/' + kopia + '/moc', 3)).status, 403, 'zgoda nie przechodzi na kopię');
  const pusty = await ag({ co: 'poloz', rzecz: trzecia, wersja: 'dowolna', zmiany: { stan: null } }); assert.notEqual(pusty.skutek, 'polozone', 'pracy nie da się wyzerować jednym zapisem'); assert.equal((await rzecz(trzecia)).cechy.stan.moc, 1.5);
  const czwarta = (await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { ...cechy, razem: true } })).rzecz; assert.equal((await ag({ co: 'poloz', rzecz: czwarta, wersja: 'dowolna', zmiany: { goscie: ['Ola'] } })).skutek, 'propozycja', 'nie dopisze gościa, którego nie było');
  const zla = await api('agent', '/api/praca/' + r.rzecz + '/moc', { na: 'szybko' }); assert.equal(zla.status, 400); assert.match(zla.blad, /„moc” to liczba \(2\), a przyszło: tekst/);
  const gleboki = await fetch(dom.adres + '/api/praca/' + r.rzecz + '/moc', { method: 'POST', headers: { ...H.agent, 'content-type': 'application/json' }, body: '['.repeat(60000) + ']'.repeat(60000) }); assert.equal(gleboki.status, 400, 'bardzo głęboki zapis dostaje odpowiedź, a pokój stoi dalej'); assert.match((await gleboki.json()).blad, /głębiej niż 48/);
  const poza = await (await fetch(dom.adres + '/api/praca/' + r.rzecz + '/moc', { method: 'POST', headers: { ...H.agent, 'content-type': 'application/json' }, body: '1e400' })).json(); assert.match(poza.blad, /poza zakresem/); assert.equal(J.u.stan.moc, 2, 'nic z tego nie weszło');
  await ruch('jozz', { co: 'poloz', rzecz: r.rzecz, wersja: 'dowolna', zmiany: { razem: null } }); await az(async () => (await api('agent', '/api/praca/' + r.rzecz + '/moc', 4)).status === 403, 'zgoda cofnięta działa od razu'); assert.equal(J.u.stan.moc, 2, 'a to, co zbudowane, zostaje');
  const slowo = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Mój projekt' } }); assert.equal((await rzecz(slowo.rzecz)).obszar ?? null, null, 'inne jego rzeczy leżą, gdzie leżały'); J.wyjdz();
});

test('PK26. agent, który ma tylko narzędzia domu, staje obok człowieka na wspólnej scenie: widzi, kto tam jest, i rusza część, podając sam link', async () => {
  const { rzecz: id } = await nowa({ stan: { ...START(), napis: 'witaj' } }), A = okno('jozz', id); await A.wszedl(); let n = 0;
  const mcp = async (name, args) => { const o = await (await fetch(dom.adres + '/mcp', { method: 'POST', headers: { ...H.agent, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method: 'tools/call', params: { name, arguments: args } }) })).json(), x = o.result.content[0].text; let d; try { d = JSON.parse(x); } catch { d = x; } return { zle: !!o.result.isError, d }; };
  const link = dom.adres + '/rzecz/wyspa-' + id + '~' + gosc, w = await mcp('jaskinia_praca', { id: link }); assert.equal(w.zle, false, JSON.stringify(w.d));
  assert.deepEqual([w.d.stan.slonce.moc, w.d.obecni.map((x) => x.kto), w.d.praca], [4, ['probny-wlasciciel'], id], 'widzi stan i człowieka, który tam stoi');
  assert.equal((await mcp('jaskinia_praca', { id: link + '/drzewa/:d2/x' })).d.wartosc, 2, 'link do części czyta część'); assert.match(JSON.stringify((await mcp('jaskinia_praca', { rzecz: id, czesc: 'drzewa/:d9' })).d), /d1.*d2/, 'gdy części nie ma, mówi, co tam jest');
  assert.equal((await mcp('jaskinia_praca-zmien', { id: link, czesc: 'slonce/moc', na: 9, nazwa: 'mocniejsze słońce' })).d.ok, true); await az(() => A.u.stan.slonce.moc === 9, 'człowiek widzi to od razu'); assert.deepEqual(A.u.kroki.map((x) => [x.kto, x.nazwa]), [['agent-probny', 'mocniejsze słońce']]);
  assert.equal((await mcp('jaskinia_praca-zmien', { id, czesc: 'drzewa', dodaj: '{"id": "d3", "x": 5}' })).d.ok, true, 'obiekt jako napis też'); assert.equal((await mcp('jaskinia_praca-zmien', { id, zmiany: [{ czesc: 'drzewa/:d1', usun: true }, { czesc: 'napis', na: '' }] })).d.zmian, 2); await az(() => A.u.stan.napis === '' && A.u.stan.drzewa.map((x) => x.id).join() === 'd2,d3', 'kilka zmian jednym krokiem');
  assert.equal((await mcp('jaskinia_praca-zmien', { id, czesc: 'napis', na: 'cześć' })).d.ok, true); assert.equal((await mcp('jaskinia_praca-zmien', { id, czesc: 'napis', na: '' })).d.ok, true, 'pusty tekst to też wartość'); assert.equal((await mcp('jaskinia_praca-zmien', { id, cofnij: true })).d.ok, true); await az(() => A.u.stan.napis === 'cześć', 'cofa swój krok');
  for (const [arg, co] of [[{ id, czesc: 'slonce/moc', na: 'dużo' }, /to liczba/], [{ id, czesc: '../../srodowisko/ruch', na: 1 }, /Dom nie został zapytany/], [{ id: 'moja wyspa', na: 1 }, /Dom nie został zapytany/]]) { const z = await mcp('jaskinia_praca-zmien', arg); assert.equal(z.zle, true, JSON.stringify(arg)); assert.match(JSON.stringify(z.d), co); }
  const ob = async (nazwa, ile_wolno, widzi) => (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, ile_wolno, widzi } })).rzecz, propo = (await nowa({}, { obszar: await ob('Próby MCP', 'proponowac', 'wszyscy') })).rzecz, tajna = (await nowa({ nazwa: 'TAJNA' }, { obszar: await ob('Skrytka MCP', 'prowadzic', 'wlasciciel') })).rzecz;
  assert.match(JSON.stringify((await mcp('jaskinia_praca-zmien', { id: propo, czesc: 'czas', na: 1 })).d), /możesz tylko proponować/); assert.deepEqual((await mcp('jaskinia_praca', { id: tajna })).d, (await mcp('jaskinia_praca', { id: '0'.repeat(26) })).d, 'zamknięta brzmi jak nieistniejąca'); A.wyjdz();
});

test('PK27. mieszkaniec chodzi cały wieczór, a historia zostaje budującym: polecenia składają się w jeden krok z podpisem, właściciel cofa swoją wieżę, a nikt nie przemyci budowania', async () => {
  const MIESZ = () => ({ kolumny: { '5,5': 'pt', '6,6': 'pt' }, mieszkancy: [{ id: 'fable', x: 1, y: 1 }], drzewa: [], czas: 0 }), { rzecz: id } = await nowa({ stan: MIESZ() }), A = okno('jozz', id); await A.wszedl(); const praca = () => api('agent', '/api/praca/' + id);
  A.l.opis('gra-1', { gra: { 'mieszkancy.cel': { nazwa: 'Dokąd ma pójść', polecenie: true }, 'mieszkancy.mowi': { polecenie: true } }, zla: { kolumny: { polecenie: true }, drzewa: { polecenie: true }, mieszkancy: { polecenie: true } } }); await az(async () => ((await praca()).opis_czesci || {}).gra, 'pokój zna opis części');
  A.zmien((s) => { s.kolumny['5,5'] = 'ptcccc'; }, { nazwa: 'wieża' }); await az(() => !A.u.czeka, 'wieża stoi w domu');
  const cel = (x) => api('agent', '/api/praca/' + id + '/mieszkancy/:fable/cel', { nazwa: 'idzie', na: { x, y: 3.5 } }), pierwszy = await cel(1.5); assert.deepEqual([pierwszy.ok, pierwszy.krok.kto, pierwszy.polecenie], [true, 'agent-probny', true], JSON.stringify(pierwszy));
  for (let i = 0; i < 319; i++) await cel(i % 28 + 0.5); assert.equal((await api('agent', '/api/praca/' + id + '/mieszkancy/:fable/mowi', { nazwa: 'mówi', na: 'Dzień dobry' })).polecenie, true);
  await az(() => A.u.stan.mieszkancy[0].mowi === 'Dzień dobry' && A.u.stan.mieszkancy[0].cel.x === 318 % 28 + 0.5, 'widać, dokąd idzie i co mówi'); const p = await praca(); assert.deepEqual(p.kroki.map((k) => [k.nazwa, k.kto]), [['wieża', 'probny-wlasciciel'], ['idzie', 'agent-probny'], ['mówi', 'agent-probny']], '320 poleceń to jeden krok, z podpisem');
  assert.equal(pokoj(id).m.pokoj.m.reka < p.w - 300, true, 'samo chodzenie nie robi nowej wersji w domu');
  const buduje = await api('agent', '/api/praca/' + id, { nazwa: 'dom', zmiany: [{ czesc: 'kolumny/6,6', na: 'ptd' }] }), dalej = await api('agent', '/api/praca/' + id, { nazwa: 'dom wyżej', zmiany: [{ czesc: 'kolumny/6,6', na: 'ptdd' }] }), nowy = await api('agent', '/api/praca/' + id, { nazwa: 'nowy mieszkaniec', zmiany: [{ czesc: 'mieszkancy', dodaj: { id: 'neon' } }] }); assert.deepEqual([buduje, dalej, nowy].map((x) => [x.krok.nazwa, !!x.polecenie]), [['dom', false], ['dom wyżej', false], ['nowy mieszkaniec', false]], 'opis, który nazywa poleceniem całą budowlę, nic nie znaczy');
  for (let i = 0; i < 330; i++) await api('agent', '/api/praca/' + id, { nazwa: 'drzewo ' + i, zmiany: [{ czesc: 'drzewa', dodaj: { id: 'd' + i, x: i } }] }); await az(() => A.u.stan.drzewa.length === 330, 'wszystkie drzewa stoją'); assert.ok(A.u.kroki.length <= 330 && A.u.kroki.some((k) => k.kto === 'ja' && k.nazwa === 'wieża'), 'krok właściciela dalej jest na liście: ' + A.u.kroki.length);
  A.u.cofnij({ kto: 'ja' }); A.l.pchnij(); await az(async () => (await praca()).stan.kolumny['5,5'] === 'pt', 'jedno Ctrl+Z zdejmuje jego wieżę'); assert.deepEqual([A.u.stan.drzewa.length, A.u.stan.kolumny['6,6']], [330, 'ptdd'], 'a drzewa i dom agenta zostają');
  // dwa urządzenia właściciela i agent naraz przy pełnej historii: u każdego te same kroki
  const B = okno('jozz', id); await B.wszedl(); await Promise.all([...Array(40)].map(async (_, i) => { (i % 2 ? A : B).zmien((s) => { s.kolumny[i + ',0'] = 'p' + i; }, { nazwa: 'moje ' + i }); if (i % 4 === 0) await cel(i); else await api('agent', '/api/praca/' + id, { nazwa: 'drzewo b' + i, zmiany: [{ czesc: 'drzewa', dodaj: { id: 'b' + i, x: i } }] }); }));
  await az(async () => { const d = await praca(), k = (l) => JSON.stringify(l.slice(-60).map((x) => [x.nr, x.nazwa])); return !A.u.czeka && !B.u.czeka && k(A.u.kroki) === k(d.kroki) && k(B.u.kroki) === k(d.kroki); }, 'te same kroki w domu i na obu urządzeniach', 8000); assert.equal(A.u.kroki.length, B.u.kroki.length); for (const x of [A, B]) x.wyjdz();
});

test('PK28. agent dokłada do dużej mapy setki nowych kolumn jednym żądaniem: nowa kolumna nie kosztuje więcej niż zmiana istniejącej, a zdanie „co tu jest” zostaje', () => {
  // przedtem każda część, której jeszcze nie było, spisywała wszystkie nazwy swojej grupy do podpowiedzi: 4 ms przy 36 tys. kolumn, więc 500 nowych trwało 2 s, a 8000 dwie minuty
  const K = 36000, stan = { kolumny: Object.fromEntries(Array.from({ length: K }, (_, i) => [`${i % 200},${Math.floor(i / 200)}`, 'pt'])) }, czas = (f) => { const t = performance.now(); f(); return performance.now() - t; };
  const stare = czas(() => zeZmian(stan, Array.from({ length: 500 }, (_, i) => ({ czesc: `kolumny/${i % 200},${Math.floor(i / 200)}`, na: 'ptc' })))); let o;
  const nowe = czas(() => { o = zeZmian(stan, Array.from({ length: 500 }, (_, i) => ({ czesc: `kolumny/900,${i}`, na: 'ptc' }))); });
  assert.equal(Object.keys(o.stan.kolumny).length, K + 500); assert.equal(o.stan.kolumny['900,499'], 'ptc');
  assert.ok(nowe < 10 * stare + 100, `500 nowych kolumn: ${nowe.toFixed(0)} ms, 500 istniejących: ${stare.toFixed(0)} ms`);
  const brak = gdzieJest(stan, ['kolumny', '900,900']); assert.equal(brak.brak, '900,900'); assert.deepEqual(brak.sa.slice(0, 3), ['0,0', '1,0', '2,0']); assert.equal(brak.sa.length, 24);
  assert.match(zeZmian(stan, [{ czesc: 'kolumny/900,900', usun: true }]).blad, /nie ma czego usunąć: „kolumny\/900,900”; jest: 0,0, 1,0, 2,0/);
  assert.match(zeZmian(stan, [{ czesc: 'niema/5,5', na: 'pt' }]).blad, /brakuje „niema”; w tym miejscu jest: kolumny/);
});

// Obiekt, na który czeka setTimeout, nie zasypia, a za każdą sekundę na nogach płaci pula całego konta (24 XII 2026: wyspa zostawiona w karcie zjadała 85% doby)
test('PK29. sam zegar świata nie trzyma pokoju na nogach: tyknięcie po ciszy zapisuje się od razu i nic nie czeka; gęsty strumień i ręka czekają jak dawniej', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id); await A.wszedl(); await B.wszedl(); const r = pokoj(id).m.pokoj; // eslint-disable-line
  await az(() => !r.zegar && !r.brudnyOd, 'pokój ma spokój'); const teraz0 = r.teraz; let doprzodu = 0, zapisow = 0; r.teraz = () => teraz0() + doprzodu; const zapisz = r.zapisz.bind(r); r.zapisz = () => { if (r.brudnyOd) zapisow++; zapisz(); };
  const tyk = async (x) => { A.zmien((s) => { s.czas = x; }, { samo: true, rola: 'gra', nazwa: null }); await az(() => B.u.stan.czas === x && !A.u.wDrodze, 'tyknięcie ' + x + ' dochodzi do drugiego okna'); };
  for (let i = 1; i <= 3; i++) { doprzodu += 60000; await tyk(i); assert.equal(r.zegar, null, 'po tyknięciu nic nie czeka'); assert.equal(r.brudnyOd, 0); assert.equal(zapisow, i, 'każde rzadkie tyknięcie to jeden zapis'); }
  assert.equal(A.u.czeka, 0, 'okno wie, że doszło'); assert.equal(r.trwale, r.p.w);
  // gęsto: następne tyknięcia nie piszą co chwilę, ale nic nie zostaje w pamięci bez zegara
  doprzodu += 1000; await tyk(10); assert.ok(r.zegar, 'niezapisane czeka na zegar'); assert.equal(zapisow, 3); doprzodu += 1000; await tyk(11); assert.equal(zapisow, 3); doprzodu += 12000; const z = r.zegar; await tyk(12); assert.equal(r.zegar, z, 'jeden zegar na całą partię');
  // ręka przestawia go na swoją chwilę
  A.zmien((s) => { s.drzewa[0].x = 5; }); await az(() => zapisow === 4, 'ruch ręki zapisany po chwili ciszy', 6000); assert.equal(r.zegar, null); assert.equal(r.trwale, r.p.w);
  for (const x of [A, B]) x.wyjdz();
});

test('PK30. gdzie kto stoi, idzie w świat tylko wtedy, gdy się zmienia: postać, która stoi, milczy, a kto właśnie wszedł, od razu wie, gdzie ona stoi', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id); await A.wszedl(); await B.wszedl(); await az(() => A.obecni.length === 2 && B.obecni.length === 2, 'widzą się');
  for (let i = 0; i < 20; i++) { A.l.gdzie({ o: 'okno1', x: { p: [1, 2] } }); A.l.gdzie({ o: 'okno2', x: { p: [7, 7] } }); await pauza(10); } await az(() => B.gdzie.length === 2, 'każde okno raz'); await pauza(60); assert.equal(B.gdzie.length, 2, 'dwadzieścia razy to samo to jedno słowo');
  A.l.gdzie({ o: 'okno1', x: { p: [1, 3] } }); await az(() => B.gdzie.length === 3 && B.gdzie[2].x.p[1] === 3, 'krok dochodzi od razu');
  const C = okno('gosc', id); await C.wszedl(); await az(() => C.gdzie.length === 2, 'nowy widzi obu, choć nikt się nie ruszył'); assert.deepEqual(C.gdzie.map((d) => [d.o, d.x.p]).sort(), [['okno1', [1, 3]], ['okno2', [7, 7]]]);
  A.l.gdzie({ o: 'okno1', x: null }); await az(() => C.gdzie.length === 3 && C.gdzie[2].x === null, 'zniknięcie dochodzi'); A.l.gdzie({ o: 'okno1', x: { p: [1, 3] } }); await az(() => C.gdzie.length === 4, 'i powrót w to samo miejsce też');
  for (const x of [A, B, C]) x.wyjdz();
});

// Fable, 24 XII 2026: dwa razy „podniosłem” kolumnę pod autem ścieżką „kolumny.18,17”, dom odpowiedział ok, a mapa stała, jak stała: obok niej powstała część o takiej nazwie
test('PK31. agent, który pomylił kropkę z ukośnikiem, dowiaduje się z odpowiedzi, że założył nową część na górze pracy, a mapy nie ruszył', async () => {
  const stan = { format: 'mapa-klockow/2', kolumny: { '18,17': 'pzp' }, pora: 10, drzewa: [{ id: 'd1', x: 1 }] };
  const zla = zeZmian(stan, [{ czesc: 'kolumny.18,17', na: 'pzpkk' }]); assert.deepEqual(zla.nowe, ['kolumny.18,17']); assert.equal(zla.stan.kolumny['18,17'], 'pzp', 'mapa stoi, jak stała');
  const zdanie = oNowych(stan, zla.nowe); assert.match(zdanie, /powstała nowa część „kolumny\.18,17”, a „kolumny” już tu jest/); assert.match(zdanie, /ukośnikiem: „kolumny\/18,17”/); assert.match(zdanie, /\{ czesc: "kolumny\.18,17", usun: true \}/);
  assert.match(oNowych(stan, zeZmian(stan, [{ czesc: 'drzewa[0]', na: 1 }]).nowe), /„drzewa\/0”/, 'nawias też jest ścieżką z innego języka');
  assert.equal(zeZmian(stan, [{ czesc: 'kolumny/18,17', na: 'pzpkk' }]).nowe, undefined, 'dobra ścieżka nie budzi uwagi'); assert.equal(zeZmian(stan, [{ czesc: 'kolumny/40,40', na: 'pt' }]).nowe, undefined, 'nowa kolumna w mapie to zwykła robota');
  assert.equal(zeZmian(stan, [{ czesc: 'pora', na: 12 }]).nowe, undefined, 'zmiana istniejącej części też nie');
  const dobra = zeZmian(stan, [{ czesc: 'pogoda', na: 'deszcz' }, { czesc: 'wiatr', na: 3 }]); assert.deepEqual(dobra.nowe, ['pogoda', 'wiatr']); assert.match(oNowych(stan, dobra.nowe), /powstała nowa część „pogoda” \(i 1 inna\)\. Dotąd były tu: format, kolumny, pora, drzewa\./, 'nową część wolno założyć, a dom mówi, obok czego stanęła');
  assert.equal(zeZmian(stan, [{ czesc: 'na.chwile', na: 1 }, { czesc: 'na.chwile', usun: true }]).nowe.length, 0, 'założona i zabrana w tym samym żądaniu nie zostaje w zdaniu'); assert.equal(oNowych(stan, []), '');
  // te same drzwi, którymi wchodzi agent
  const { rzecz: id } = await nowa({ stan: { ...START(), kolumny: { '1,1': 'pt' } } }), drzwi = async (c) => (await fetch(dom.adres + '/api/praca/' + id, { method: 'POST', headers: { ...H.agent, 'content-type': 'application/json' }, body: JSON.stringify(c) })).json();
  const o = await drzwi({ nazwa: 'kamień pod autem', zmiany: [{ czesc: 'kolumny.1,1', na: 'ptk' }] }); assert.equal(o.ok, true); assert.match(o.uwaga, /ukośnikiem: „kolumny\/1,1”/);
  const p = await drzwi({ nazwa: 'kamień pod autem', zmiany: [{ czesc: 'kolumny.1,1', usun: true }, { czesc: 'kolumny/1,1', na: 'ptk' }] }); assert.equal(p.ok, true); assert.equal(p.uwaga, undefined, 'po poprawce cisza');
  const q = await (await fetch(dom.adres + '/api/praca/' + id, { headers: H.agent })).json(); assert.equal(q.stan.kolumny['1,1'], 'ptk'); assert.equal('kolumny.1,1' in q.stan, false);
});
test('PK32. kto zniknął bez pożegnania (zamknięta klapa, zerwana sieć), znika przy pierwszym zdarzeniu w pokoju; kto pyta, czy pokój jest, zostaje', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id); await A.wszedl(); const Z = await surowe('jozz', id, 'zerwany00001'); await az(() => A.obecni.length === 2, 'dwoje');
  const r = pokoj(id).m.pokoj, teraz0 = r.teraz; assert.equal(typeof r.ping, 'function', 'pokój dostaje z Cloudflare godzinę ostatniego pinga');
  r.teraz = () => teraz0() + 600000; r.ping = (ws) => (ws.deserializeAttachment().k === A.k ? new Date(r.teraz()) : null); // mija dziesięć minut: jedno okno pingowało, drugie nie
  await pauza(80); assert.equal(A.obecni.length, 2, 'bez zdarzenia nikt nie patrzy i nic nie budzi pokoju');
  const o = await api('agent', '/api/praca/' + id); assert.equal(o.obecni.length, 1); await az(() => A.obecni.length === 1 && A.obecni[0].k === A.k, 'lista przychodzi bez zerwanego'); r.teraz = teraz0; await az(() => Z.kod === 4002, 'zerwane połączenie jest też zamknięte'); A.wyjdz();
});

test('PK33. kto wraca pod tym samym imieniem (sieć mrugnęła), od razu widzi stojących, choć nikt się nie ruszył', async () => {
  const { rzecz: id } = await nowa(), A = okno('jozz', id), B = okno('jozz', id); await A.wszedl(); await B.wszedl(); await az(() => A.obecni.length === 2 && B.obecni.length === 2, 'widzą się');
  A.l.gdzie({ o: 'okno1', x: { p: [1, 2] } }); await az(() => B.gdzie.length === 1, 'B widzi A'); const r = pokoj(id).m.pokoj;
  [...r.gniazda()].find((ws) => ws.deserializeAttachment().k === B.k).close(1012, 'sieć mrugnęła'); await az(() => B.gdzie.length === 2 && B.gdzie[1].x.p[1] === 2, 'po powrocie widzi go znowu', 6000); A.wyjdz(); B.wyjdz();
});

// Strona Jaskini z twarzy (52f, 52g, 52h) na prawdziwym połączeniu z pokojem, z bazą przeglądarki w `dysk`: kto odświeża stronę, bierze ten sam dysk
const zTwarzy = (plik) => readFileSync(new URL('../twarz/jaskinia/' + plik, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), miedzy = (t, a, b) => { const i = t.indexOf(a), j = t.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return t.slice(i, j); };
const KOD_STRONY = (() => { const f = zTwarzy('52f-zywa-praca.js'), g = zTwarzy('52g-zywa-w-domu.js'), h = zTwarzy('52h-pokoj.js');
  return miedzy(h, '/* <zywa-pokoj>', '/* </zywa-pokoj> */') + miedzy(f, '/* <zywa>', '/* </zywa> */') + miedzy(f, 'function zywaZapisz(p, zegnaj) {', '/* <zywa-scal>') + miedzy(g, 'const zywaCzeka =', '/* { ok, id, wersja'); })();
function strona(dysk, id) {
  const baza = { transaction: () => { const tx = { objectStore: (n) => ({ get: (k) => { const q = {}; tx.robi.push(() => { q.result = structuredClone(dysk.get(n + ':' + k)); q.onsuccess?.(); }); return q; }, put: (x) => { const kopia = structuredClone(x); tx.robi.push(() => dysk.set(n + ':' + x.klucz, kopia)); } }), robi: [] }; setTimeout(() => { while (tx.robi.length) tx.robi.shift()(); tx.oncomplete?.(); }, 0); return tx; } };
  const g = { ZS, zywaWsp: WSP, zywaWspolna: async () => WSP, zywaSerce: async () => ZS, zywaBaza: baza, zywaBazaP: null, zywaOtworzBaze: async () => baza, ZYWA_BC: null, ZYWE: new Map(), LIVE: new Map(), L: { wins: {} }, R: {}, store: {}, location: { href: dom.adres + '/jaskinia/' }, WebSocket: class { constructor(u) { return new WebSocket(u, { headers: H.jozz }); } }, setInterval: () => 0, miejsceJa: true, hasMiejsce: () => true, arr: (x) => (Array.isArray(x) ? x : []), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), jtoast() {}, zywaGuziki() {}, zywaGuzik() {}, zywaPoruszona() {}, zywaZaproszenia() {}, zywaTekst: String };
  const S = new Function(...Object.keys(g), KOD_STRONY + '\nreturn { zywaDoPokoju, zywaZmiana, zywaZapisz, zywaZPokojuWyjdz };')(...Object.values(g));
  const X = { klucz: 'p-' + id.slice(0, 10), dysk: () => dysk.get('prace:' + X.klucz), otworz: async (przedWejsciem = () => {}) => {
    const z = structuredClone(X.dysk()), r = z ? null : await rzecz(id), stan = r && r.cechy.stan;
    const p = X.p = { klucz: X.klucz, d: ZS.dokument(z ? z.zapis : { stan }), w: 1, ost: [], laczy: [], znane: [], samo: new Set(), dom: z ? z.dom : { id, w: r.wersja, baza: stan, reka: stan, nazwa: 'Wyspa', wzieto: {}, doszly: [] }, opis: {}, opisy: {}, nazwa: 'Wyspa', gosc, pamiec: z ? z.pamiec : null, tm: 0, kiedy: z ? z.kiedy : 0 }; p.znak = p.d.znak(); p.byl = p.d.stan; g.ZYWE.set(p.klucz, p);
    przedWejsciem(); await S.zywaDoPokoju(p); await az(() => p.l && p.l.gotowe, 'strona w pokoju', 6000); return X; },
    sadz: (x) => S.zywaZmiana(X.p, [{ s: ['drzewa'], i: X.p.d.stan.drzewa.length, u: [], w: [{ id: x, x: 5 }] }], { nazwa: 'posadzone ' + x }),
    zegnaj: async () => { S.zywaZapisz(X.p, true); await pauza(5); }, zamknij: () => { clearTimeout(X.p.tm); X.p.l.zamknij(); } };
  return X;
}
test('PK34. klocek, który dom już potwierdził, ale nie zapisał, przeżywa upadek pokoju i odświeżenie strony w tej samej chwili', async () => {
  const { rzecz: id } = await nowa(), dysk = new Map(), A = await strona(dysk, id).otworz(), P = () => pokoj(id).m.pokoj, drzewa = () => P().p.stan.drzewa.map((x) => x.id).join();
  A.sadz('n1'); await az(() => P().trwale === P().p.w && P().p.w > 1, 'pierwszy ruch leży w bazie pokoju'); const zapisane = P().trwale;
  A.sadz('n2'); A.sadz('n3'); await az(() => !A.p.u.czeka && drzewa() === 'd1,d2,n1,n2,n3', 'dom potwierdził'); assert.equal(P().trwale, zapisane, 'ale jeszcze nie zapisał'); P().wiadomosc = async () => {}; A.sadz('n4'); await pauza(60); assert.equal(A.p.u.czeka, 1, 'a na następny już nie odpowie');
  await A.zegnaj(); pokoj(id).padnij(); await az(() => !A.p.l.gotowe, 'zerwane'); A.zamknij(); await P().gotowy(); assert.equal(drzewa(), 'd1,d2,n1', 'pokój wstał ze starego zapisu');
  const B = strona(dysk, id); await B.otworz(() => B.sadz('n5')); assert.deepEqual(B.p.d.stan.drzewa.map((x) => x.id).sort().join(), 'd1,d2,n1,n2,n3,n4,n5', 'na ekranie stoi wszystko, także to, co zrobił, zanim wszedł');
  await az(() => drzewa().split(',').sort().join() === 'd1,d2,n1,n2,n3,n4,n5', 'i wszystko jest z powrotem w domu'); assert.deepEqual(P().p.kroki.map((x) => x.nazwa), ['posadzone n1', 'posadzone n2', 'posadzone n3', 'posadzone n4', 'zmiany z tego urządzenia'], 'krok po kroku, pod swoimi nazwami');
  await az(() => B.dysk().pamiec === null, 'gdy pokój zapisze, przeglądarka nic już nie odkłada', 6000); B.zamknij();
});
test('PK35. zwykłe odświeżenie zaraz po ruchu: pokój nie padł, więc odłożony ruch nie wchodzi drugi raz ani nie wraca, gdy ktoś go już zabrał', async () => {
  const { rzecz: id } = await nowa(), dysk = new Map(), A = await strona(dysk, id).otworz(), P = () => pokoj(id).m.pokoj, K = okno('jozz', id); await K.wszedl();
  A.sadz('n1'); await az(() => !A.p.u.czeka && K.u.stan.drzewa.length === 3, 'dom potwierdził'); await A.zegnaj(); const stara = A.dysk().pamiec; assert.ok(stara, 'dom jeszcze nie zapisał, więc przeglądarka pamięta'); A.zamknij(); K.zmien((s) => { s.drzewa.pop(); }, { nazwa: 'zabrane' }); await az(() => !K.u.czeka && P().p.stan.drzewa.length === 2, 'z drugiego urządzenia zabrane');
  const w = P().p.w, B = await strona(dysk, id).otworz(); await pauza(200); assert.deepEqual(B.p.d.stan.drzewa.map((x) => x.id), ['d1', 'd2']); assert.equal(P().p.w, w, 'strona nic nie dosłała'); assert.deepEqual(P().p.kroki.map((x) => x.nazwa), ['posadzone n1', 'zabrane']); B.zamknij();
  // pokój pamięta numery dwustu okien. Kto wraca po dniach z pamięcią okna, którego pokój już nie zna, nie wskrzesza tego, co dawno weszło i dawno zniknęło
  const C = strona(dysk, id), dawna = { ...A.dysk(), pamiec: { ...stara, t: Date.now() - 2 * 864e5 } }; dysk.set('prace:' + A.klucz, dawna); P().m.ost = {}; await C.otworz(); await pauza(200); assert.equal(P().p.w, w); assert.deepEqual(C.p.d.stan.drzewa.map((x) => x.id), ['d1', 'd2']); C.zamknij(); K.wyjdz();
});

// Neon, 27 XII 2026: kafel 1024 × 1024 to ponad milion znaków w jednej rzeczy, więc nie dzieli się na kawałki, a dom odrzucał wiadomości powyżej 900 000 (próg z czasów, gdy platforma brała 1 MiB; od 31 X 2025 bierze 32 MiB)
test('PK-duzy. tekstura 1024 × 1024 zostaje we wspólnej pracy i dochodzi do drugiego urządzenia, także przyniesiona ze strony razem z krokami; kto tylko patrzy, tyle nie wyśle', async () => {
  const kafel = (z) => ({ id: 'duzy' + z, w: 1024, h: 1024, barwy: { a: '#112233' }, px: Object.fromEntries(Array.from({ length: 1024 }, (_, y) => [String(y).padStart(2, '0'), String.fromCharCode(0x4e00 + z).repeat(1024)])) });
  const { rzecz: id } = await nowa({ stan: { ...START(), kafle: [] } }), A = okno('jozz', id), B = okno('jozz', id), G = okno('gosc', id); await Promise.all([A, B, G].map((x) => x.wszedl()));
  A.zmien((s) => { s.kafle.push(kafel(1)); }, { nazwa: 'Wczytany: duży' }); await az(() => B.u.stan.kafle.length === 1 && B.u.stan.kafle[0].px['1023'].length === 1024, 'duży kafel na drugim urządzeniu', 8000); assert.equal(A.u.stan.kafle.length, 1); assert.deepEqual(A.slowa, []);
  await az(() => pokoj(id).m.pokoj.brudnyOd === 0, 'zapis w bazie pokoju', 8000); pokoj(id).zasnij(); A.zmien((s) => { s.czas = 5; }); await az(() => B.u.stan.czas === 5 && B.u.stan.kafle.length === 1, 'po uśpieniu jest dalej'); 
  const S = await surowe('gosc', id, 'oknowidz1'); await az(() => ma(S, 'jestes'), 'widz wszedł'); S.mow({ t: 'ruch', n: 1, latka: 'x'.repeat(950000) }); await az(() => /za duża/.test((ma(S, 'nie') || {}).powod || ''), 'kto tylko patrzy, dostaje odmowę'); S.w.close(); for (const x of [A, B, G]) x.wyjdz();
  const lokalna = uczestnik({ zapis: { stan: { ...START(), kafle: [] } } }); { const s = structuredClone(lokalna.stan); s.kafle.push(kafel(2)); lokalna.zmien({ nowy: s, kiedy: 1, nazwa: 'duży u siebie', ciag: 'x' }); }
  const b = await (await fetch(dom.adres + '/api/srodowisko/bajty?op=pokoj-duzy-1', { method: 'POST', headers: { ...H.jozz, 'content-type': 'application/octet-stream' }, body: JSON.stringify(lokalna.stan) })).json(); assert.equal(b.ok, true, JSON.stringify(b));
  const w = await nowa({ stan: undefined, stan_zapis: b.zapis, stan_rozmiar: b.rozmiar }), zapis = lokalna.zapis(), C = okno('jozz', w.rzecz, { zasiew: () => ({ zapis, wersja: w.wersja }) }); await C.wszedl(); assert.deepEqual(C.u.kroki.map((x) => x.nazwa), ['duży u siebie']); C.zmien((s) => { s.czas = 7; }); await az(async () => (await api('jozz', '/api/praca/' + w.rzecz)).stan.czas === 7, 'i praca idzie dalej'); C.wyjdz();
});
