// Rachunki okna „Czeka na Ciebie” (twarz/czeka-rachunki.mjs), druga iteracja po przejściu sumienia (10 XII 2026):
// propozycja z odpowiedzi spisu, zdania dla człowieka (co zmieni, czemu Ty, co, jeśli nic), nazwy obszarów,
// ucięcie danych ze znakiem i prawo do ignorowania (odłożone nie liczą się w pasku).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { propozycjaZ, coChce, gdzie, coZmieni, dokadZagraj, czemuTy, coJesliNic, dane, podziel, ileWPasku } from '../twarz/czeka-rachunki.mjs';

const ID = (n) => String(n).padStart(26, '0').replace(/^0/, 'a');
const zSpisu = (id, cechy, { stan = 'czeka', obszarProp = null } = {}) => ({ id, rodzaj: 'propozycja/1', obszar: obszarProp, utworzono: '2026-12-10T04:13:55.279Z',
  cechy: { od: 'agent-muse-2', co: 'poloz', rodzaj: 'slowo/1', stan, tresc: { obszar: null, cechy } } });

test('CZ1. propozycja ze spisu: tylko czekająca i tylko o kształcie propozycji; obszar z treści ruchu', () => {
  const p = propozycjaZ(zSpisu(ID(1), { tresc: 'Uwaga mieszkańca', dotyczy: [ID(9)] }));
  assert.deepEqual([p.od, p.co, p.rodzaj, p.obszar, p.rzecz], ['agent-muse-2', 'poloz', 'slowo/1', null, null]);
  assert.equal(p.kiedy, Date.parse('2026-12-10T04:13:55.279Z'));
  assert.equal(propozycjaZ(zSpisu(ID(2), { tresc: 'x' }, { stan: 'przyjeta' })), null, 'rozstrzygnięta nie czeka');
  assert.equal(propozycjaZ({ id: 'krotkie', rodzaj: 'propozycja/1', cechy: { stan: 'czeka' } }), null, 'zły identyfikator');
  assert.equal(propozycjaZ({ id: ID(3), rodzaj: 'slowo/1', cechy: { stan: 'czeka' } }), null, 'nie propozycja');
  const wObszarze = propozycjaZ({ ...zSpisu(ID(4), { tresc: 'x' }), cechy: { od: 'a', co: 'poloz', rodzaj: 'gosc/1', stan: 'czeka', tresc: { obszar: ID(7), cechy: { nazwa: 'Lista' } } } });
  assert.equal(wObszarze.obszar, ID(7));
});

test('CZ2. zdania dla człowieka: co chce, gdzie (nazwa, nie identyfikator), co zmieni, czemu Ty, co, jeśli nic', () => {
  const slowo = propozycjaZ(zSpisu(ID(1), { tresc: 'Uwaga mieszkańca z pierwszego wejścia' }));
  assert.equal(coChce(slowo), 'dołożyć słowo: „Uwaga mieszkańca z pierwszego wejścia”');
  assert.equal(gdzie(slowo), 'w głównym obszarze domu');
  assert.match(coZmieni(slowo), /^Słowo pojawi się w głównym obszarze domu, podpisane imieniem agent-muse-2/);
  assert.match(czemuTy(slowo), /może tylko proponować, a rozstrzyga właściciel/);
  assert.match(czemuTy(slowo), /^Czeka na Ciebie,/);
  assert.match(czemuTy(slowo, {}, false), /^Czeka na właściciela,/, 'gość nie czyta „Czeka na Ciebie”');
  assert.match(coJesliNic(slowo), /w domu nic się nie zmieni/);
  const narz = { ...slowo, rodzaj: 'gosc/1', obszar: ID(7), cechy: { nazwa: 'Lista rzeczy' } };
  assert.equal(gdzie(narz, { [ID(7)]: { nazwa: 'Nowe' } }), 'w obszarze „Nowe”');
  assert.equal(gdzie(narz, {}), 'w obszarze, którego nazwy nie znam', 'bez nazwy nie pokazujemy surowego identyfikatora');
  assert.match(coZmieni(narz, { [ID(7)]: { nazwa: 'Nowe' } }), /Narzędzie pojawi się w obszarze „Nowe” i w menu okien/);
  const zmiana = { ...slowo, rodzaj: 'projekt/1', rzecz: ID(5), co: 'poloz', cechy: { nazwa: 'JV Web' } };
  assert.equal(coChce(zmiana), 'położyć (projekt): „JV Web”');
  assert.match(coZmieni(zmiana), /dostanie nową wersję.*poprzednia zostaje w historii/);
});

test('CZ3. dane: słowo całe, inny rodzaj jako cechy; za długie ucięte ze znakiem i liczbą znaków', () => {
  const slowo = propozycjaZ(zSpisu(ID(1), { tresc: 'a'.repeat(50) }));
  assert.deepEqual(dane(slowo), { tekst: 'a'.repeat(50), uciete: false, znakow: 50 });
  const dlugie = dane(slowo, 10);
  assert.deepEqual([dlugie.tekst.length, dlugie.uciete, dlugie.znakow], [10, true, 50]);
  const narz = { ...slowo, rodzaj: 'gosc/1', cechy: { nazwa: 'N', kod: 'f'.repeat(64) } };
  assert.match(dane(narz).tekst, /"kod": "f{64}"/);
});

test('CZ4. prawo do ignorowania: odłożone stoją osobno i nie liczą się w pasku', () => {
  const lista = [1, 2, 3].map((n) => propozycjaZ(zSpisu(ID(n), { tresc: 't' + n })));
  const pozniej = new Set([ID(2)]);
  const { teraz, odlozone } = podziel(lista, pozniej);
  assert.deepEqual([teraz.map((p) => p.id), odlozone.map((p) => p.id)], [[ID(1), ID(3)], [ID(2)]]);
  assert.equal(ileWPasku(lista, pozniej), 2);
  assert.equal(ileWPasku(lista, new Set()), 3);
  assert.equal(ileWPasku([], pozniej), 0);
});

test('CZ5. propozycja z podpisem linii (z pliku przez obserwatora) i polem zagraj pokazuje podpis z pliku oraz jedno zdanie dokadZagraj', () => {
  const dom = 'https://dom.test';
  const surowa = {
    id: ID(9), rodzaj: 'propozycja/1', obszar: null, utworzono: '2026-12-16T00:50:00.000Z',
    cechy: { od: 'obserwator', podpis: 'Fable', co: 'poloz', rodzaj: 'projekt/1', rzecz: ID(5), stan: 'czeka',
      tresc: { obszar: null, cechy: { nazwa: 'TEstProject', opis: 'Zobaczymy ;p', zagraj: 'https://fable.example/v1/' } } },
  };
  const p = propozycjaZ(surowa);
  assert.equal(p.od, 'Fable (podpis z pliku)', 'właściciel widzi jawny podpis z pliku, nie gołe słowo obserwator');
  assert.equal(p.podpis, 'Fable');
  assert.equal(p.kto, 'obserwator');
  assert.match(czemuTy(p), /agent Fable \(podpis z pliku\) może tylko proponować/);
  const opis = coZmieni(p, {}, dom);
  assert.match(opis, /dostanie nową wersję.*„Zagraj” otworzy stronę spoza Jaskini: https:\/\/fable\.example\/v1\/$/);
  assert.equal((opis.match(/https:\/\/fable\.example\/v1\//g) || []).length, 1, 'adres stoi raz, bez podwójnego zdania');
});

test('CZ-Z. projekt: przed „Przyjmij” widać, dokąd poprowadzi „Zagraj”, także gdy długi opis wypycha adres (atak z 16 XII 2026)', () => {
  const dom = 'https://dom.test', p = (cechy, reszta = {}) => ({ id: 'a', od: 'agent-x', co: 'poloz', rodzaj: 'projekt/1', rzecz: 'r'.repeat(26), cechy: { nazwa: 'Moj', ...cechy }, ...reszta });
  assert.match(coZmieni(p({ zagraj: 'https://obca.test/gra/' }), {}, dom), /„Zagraj” otworzy stronę spoza Jaskini: https:\/\/obca\.test\/gra\/$/);
  assert.match(coZmieni(p({ zagraj: dom + '/gosc/' + 'ab'.repeat(32) }), {}, dom), /grę zapisaną w tym domu, w piaskownicy bez sieci \(kod abababababab\)/);
  assert.match(dokadZagraj(p({ zagraj: 'https://obca.test/gosc/' + 'ab'.repeat(32) }), dom), /spoza Jaskini/, 'cudzy dom z taką samą ścieżką nie udaje naszego');
  assert.match(dokadZagraj(p({ zagraj: dom + '/jaskinia/' }), dom), /stronę tego domu: /);
  assert.match(dokadZagraj(p({ zagraj: 'https://jаskinia.test/' }), dom), /https:\/\/xn--/, 'cyrylica w nazwie hosta wychodzi na jaw');
  const dlugi = dokadZagraj(p({ zagraj: 'https://obca.test/' + 'a'.repeat(900) }), dom);
  assert.ok(dlugi.startsWith(' „Zagraj” otworzy stronę spoza Jaskini: https://obca.test/') && dlugi.length < 320, dlugi.length);
  const login = dokadZagraj(p({ zagraj: 'https://dom.test%2Fgosc%2F' + 'a'.repeat(180) + '@obca.test/gra' }), dom);
  assert.ok(login.startsWith(' „Zagraj” otworzy stronę spoza Jaskini: https://obca.test/gra'), login);
  assert.equal(coZmieni(p({}), {}, dom).includes('Zagraj'), false, 'projekt bez gry nic o niej nie mówi');
  assert.equal(coZmieni(p({ zagraj: 'https://obca.test/' }, { co: 'odloz' }), {}, dom).includes('Zagraj'), false);
  const d = dane(p({ opis: 'Ładny opis. '.repeat(700), zagraj: 'https://obca.test/gra/' }));
  assert.equal(d.uciete, true);
  assert.ok(d.tekst.includes('https://obca.test/gra/'), 'adres przed długim opisem');
});

test('CZ7. prośba ze spisu (prosba/1): tylko czekająca, z autorem i polami z dawnego czeka.json; adres tylko ścieżka domu albo https', async () => {
  const { prosbaZ, adresProsby, zalatwiona } = await import('../twarz/czeka-rachunki.mjs');
  const r = { id: ID(5), rodzaj: 'prosba/1', utworzyl: 'agent-claude', utworzono: '2026-12-17T15:00:00.000Z', wersja: 9200,
    cechy: { tresc: 'Która z trzech wersji?', stan: 'czeka', tryb: 'czeka', dlaczego_ty: 'Twoje oko.', jesli_nic: 'Nic się nie buduje.', jak: 'Otwórz i chwyć.', adres: '/szkice/jedno-miejsce/' } };
  const p = prosbaZ(r);
  assert.deepEqual([p.tresc, p.od, p.dlaczego, p.jesliNic, p.jak, p.adres, p.pilne, p.wersja], ['Która z trzech wersji?', 'agent-claude', 'Twoje oko.', 'Nic się nie buduje.', 'Otwórz i chwyć.', '/szkice/jedno-miejsce/', false, 9200]);
  assert.equal(p.kiedy, Date.parse('2026-12-17T15:00:00.000Z'));
  assert.equal(prosbaZ({ ...r, cechy: { ...r.cechy, stan: 'zalatwiona' } }), null, 'załatwiona nie czeka');
  assert.equal(prosbaZ({ ...r, rodzaj: 'slowo/1' }), null, 'nie prośba');
  assert.equal(prosbaZ({ ...r, cechy: { stan: 'czeka', tresc: '   ' } }), null, 'pusta treść');
  assert.equal(prosbaZ({ ...r, cechy: { ...r.cechy, tryb: 'budzi' } }).pilne, true);
  assert.equal(adresProsby('/jaskinia/#repo~Coopege'), '/jaskinia/#repo~Coopege');
  assert.equal(adresProsby('https://jaskinia.jozzpoly.workers.dev/szkice/'), 'https://jaskinia.jozzpoly.workers.dev/szkice/');
  assert.equal(adresProsby('https://jozzpoly.github.io/Coopege/'), 'https://jozzpoly.github.io/Coopege/');
  assert.equal(adresProsby('https://github.com/Jozzpoly/Jaskinia/pull/1'), 'https://github.com/Jozzpoly/Jaskinia/pull/1');
  // druga linia 17 XII: dane logowania i obce strony nie stają się guzikiem, także te udające Jaskinię
  for (const obcy of ['https://user:pass@jaskinia.jozzpoly.workers.dev/', 'https://jaskinia.jozzpoly.workers.dev@evil.example/', 'https://evil.example/', 'https:evil.example', 'https:/evil.example', 'https:\\\\evil.example', 'https://github.com/kto-inny/x', 'https://jaskinia.jozzpoly.workers.dev.evil.example/']) assert.equal(adresProsby(obcy), null, obcy);
  const { hostObcy } = await import('../twarz/czeka-rachunki.mjs');
  assert.equal(hostObcy('/szkice/', 'https://jaskinia.jozzpoly.workers.dev/jaskinia/'), '');
  assert.equal(hostObcy('https://github.com/Jozzpoly/Jaskinia', 'https://jaskinia.jozzpoly.workers.dev/jaskinia/'), 'github.com');
  for (const zly of ['javascript:alert(1)', 'data:text/html,x', 'http://x.example/', '//obcy.example/x', '/\\obcy.example/x', '/\\/obcy.example', 'szkice/', '', null, 7]) assert.equal(adresProsby(zly), null, String(zly));
  // łatka: tylko to, co zmienia właściciel; reszta cech zostaje w domu taka, jaka jest w chwili zapisu
  assert.deepEqual(zalatwiona(p, '  B, ale z Katastrem  '), { stan: 'zalatwiona', odpowiedz: 'B, ale z Katastrem' });
  assert.deepEqual(zalatwiona(p), { stan: 'zalatwiona' }, 'bez odpowiedzi nie dokłada pustej');
});

// CZ8 (17 XII): to, co twarz wysyła przy „Załatwione” i „Odpowiedz”, przechodzi przez prawdziwy dom. Agent kładzie prośbę
// w Nowych, właściciel zamyka ją łatką z wersją, którą widział: stan i odpowiedź się zmieniają, cztery zdania agenta zostają.
// Agent, który w międzyczasie poprawił treść, nie traci poprawki, a właściciel dostaje 409, nie ciche nadpisanie.
test('CZ8. „Załatwione” łatką przez prawdziwy dom: właściciel zamyka prośbę agenta, cechy agenta zostają', async () => {
  const { Rdzen } = await import('./miejsce.mjs');
  const { sqlZNode } = await import('./sql-node.mjs');
  const { Srodowisko } = await import('./srodowisko.mjs');
  const { ziarna } = await import('./ziarna.mjs');
  const { prosbaZ, zalatwiona } = await import('../twarz/czeka-rachunki.mjs');
  let t = Date.UTC(2026, 11, 17, 15, 0, 0), n = 0;
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-claude'] }));
  const op = () => 'cz8-' + String(++n).padStart(6, '0');
  const cechy = { tresc: 'Która wersja?', stan: 'czeka', tryb: 'czeka', dlaczego_ty: 'To Twoje oko.', jesli_nic: 'Nic się nie buduje.', jak: 'Otwórz i chwyć.', adres: '/szkice/jedno-miejsce/' };
  const [a, b] = [await s.ruch('agent-claude', { op: op(), co: 'poloz', rodzaj: 'prosba/1', cechy }), await s.ruch('agent-claude', { op: op(), co: 'poloz', rodzaj: 'prosba/1', cechy: { ...cechy, tresc: 'Druga' } })];
  assert.equal(a.skutek, 'polozone', JSON.stringify(a));
  assert.equal(b.skutek, 'polozone', JSON.stringify(b));
  const ruchTwarzy = (p, odp) => ({ op: op(), co: 'poloz', rzecz: p.id, rodzaj: 'prosba/1', wersja: p.wersja, zmiany: zalatwiona(p, odp) });
  // pierwsza: zamknięta z odpowiedzią
  const pa = prosbaZ(s.rzecz(a.rzecz));
  const za = await s.ruch('jozz', ruchTwarzy(pa, 'B, ale z Katastrem'));
  assert.equal(za.ok, true, JSON.stringify(za));
  const po = s.rzecz(a.rzecz);
  assert.equal(po.cechy.stan, 'zalatwiona');
  assert.equal(po.cechy.odpowiedz, 'B, ale z Katastrem');
  for (const k of ['tresc', 'dlaczego_ty', 'jesli_nic', 'jak', 'adres']) assert.equal(po.cechy[k], cechy[k], k);
  assert.equal(prosbaZ(po), null, 'załatwiona schodzi z okna');
  // druga: agent poprawił treść po odczycie właściciela; stara wersja daje 409, poprawka agenta zostaje
  const pb = prosbaZ(s.rzecz(b.rzecz));
  const popr = await s.ruch('agent-claude', { op: op(), co: 'poloz', rzecz: b.rzecz, rodzaj: 'prosba/1', wersja: pb.wersja, zmiany: { tresc: 'Druga, poprawiona' } });
  assert.equal(popr.ok, true, JSON.stringify(popr));
  const zb = await s.ruch('jozz', ruchTwarzy(pb));
  assert.equal(zb.ok, false);
  assert.equal(zb.status, 409, JSON.stringify(zb));
  assert.equal(s.rzecz(b.rzecz).cechy.tresc, 'Druga, poprawiona');
  assert.equal(s.rzecz(b.rzecz).cechy.stan, 'czeka');
});

test('CZ-R. różnica wobec dzisiejszego stanu: pole po polu, zniknie i dojdzie, a zmieniona rzecz mówi, że dom odmówi', async () => {
  const { roznica, roznicaSlowami } = await import('../twarz/czeka-rachunki.mjs');
  const p = { rzecz: 'a'.repeat(26), co: 'poloz', wersja: 10, cechy: { nazwa: 'Nowa', opis: 'x', dojdzie: 1 } };
  const r = roznica(p, { wersja: 10, cechy: { nazwa: 'Stara', opis: 'x', zniknie: true } });
  assert.deepEqual(r.pola.map((x) => x.pole), ['dojdzie', 'nazwa', 'zniknie'], 'opis bez zmian nie stoi na liście');
  assert.equal(r.zmieniona, false);
  const s = roznicaSlowami(r);
  assert.ok(s.includes('nazwa: dziś Stara → będzie Nowa'), s.join(' | '));
  assert.ok(s.includes('zniknie: zniknie (dziś true)'));
  assert.ok(s.includes('dojdzie: dojdzie 1'));
  const z = roznica(p, { wersja: 12, cechy: { nazwa: 'Ktoś zmienił', opis: 'x' } });
  assert.equal(z.zmieniona, true);
  assert.match(roznicaSlowami(z)[0], /dom odmówi przyjęcia/);
  assert.equal(roznica({ ...p, rzecz: null }, { cechy: {} }), null, 'nowa rzecz nie ma dzisiejszego stanu');
  assert.equal(roznica({ ...p, co: 'odloz' }, { cechy: {} }), null);
  assert.deepEqual(roznicaSlowami(roznica(p, { wersja: 10, cechy: p.cechy })), ['Wobec dzisiejszego stanu nic się nie zmieni.']);
});
