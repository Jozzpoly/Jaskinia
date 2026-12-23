// Pokój pracy (pokoj.mjs) na prawdziwym domu u siebie: prawdziwe drzwi, prawdziwe połączenia, dwa urządzenia właściciela, gość i agent bez okna.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { postaw } from '../tools/dom-u-siebie.mjs';
import { uczestnik, lacznik } from '../public/praca-wspolna.mjs';
import { rowne } from '../public/praca-zywa.mjs';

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
  X.l = lacznik({ k, u, zasiew: o.zasiew || null, gniazdo: () => new WebSocket(dom.adres.replace('http', 'ws') + '/api/praca/' + id, { headers: H[kto] }), na: { nie: (d) => X.slowa.push(d), obecni: (l) => { X.obecni = l; }, stan: (d, s) => X.delty.push(s), gdzie: (d) => X.gdzie.push(d), punkt: (p) => { if (p.wersja) X.punkt = p; } } });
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
  const w = await nowa({ stan: lokalna.stan }), zapis = lokalna.zapis(), A = okno('jozz', w.rzecz, { zasiew: () => ({ zapis, wersja: w.wersja }) }); await A.wszedl(); assert.deepEqual(A.u.kroki.map((x) => [x.kto, x.nazwa]), [['ja', 'krok 1'], ['ja', 'krok 2'], ['ja', 'krok 3']]);
  const B = okno('jozz', w.rzecz); await B.wszedl(); assert.equal(B.u.kroki.length, 3); B.u.cofnij({ kto: 'ja' }); B.l.pchnij(); await az(() => A.u.stan.czas === 2, 'telefon cofa krok zrobiony na komputerze'); A.wyjdz(); B.wyjdz();
});
