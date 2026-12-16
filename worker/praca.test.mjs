// Praca z narzędzia robiona razem (16 XII 2026, Opus Code). Jozz 15 XII 21:50: „bede mugł mieć edytor mapy, palete koloruw czy
// blokuw a pod tym czat z wami !”. Słowo spod narzędzia niesie samą pracę, a agent kładzie obok własną wersję; jego zostaje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { OBSERWATOR } from './obserwator.mjs';
import { czytajPlik, rozmowa, zapiszOdpowiedzi } from './rozmowa.mjs';

const ADRES = 'https://jaskinia.przyklad.test';
const zad = (sciezka, { kto = '', metoda = 'GET', cialo } = {}) => new Request(ADRES + sciezka, { method: metoda, headers: { 'x-kto': kto, 'x-imiona': 'agent-a', 'x-origin': ADRES, 'content-type': 'application/json' }, body: cialo === undefined ? undefined : JSON.stringify(cialo) });
const MAPA = { v: 1, mapa: { format: 'mapa-klockow/1', nazwa: 'Wyspa', rozmiar: 2, wiersze: ['w w', 't t'] } };
async function swiat() {
  const kv = new Map();
  const ctx = { storage: { sql: sqlZNode(), put: async (k, v) => kv.set(k, v), get: async (k) => kv.get(k), delete: async (k) => kv.delete(k) } };
  const o = new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: undefined });
  await o.fetch(zad('/api/drzwi/stan'));
  const ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  let n = 0;
  const R = (kto, c, opcje) => o.srod.ruch(kto, { op: 'praca-' + String(++n).padStart(6, '0'), ...c }, opcje);
  const kod = ok(await o.srod.kod('jozz', '<!doctype html><title>Edytor</title>', { op: 'praca-kod-0001' })).zapis;
  const gosc = ok(await R('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Edytor mapy', opis: 'Mapa z klocków', kod, umowa: 'okno/2' } })).rzecz;
  const praca = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wyspa', gosc, stan: MAPA } }));
  const slowo = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'dołóżcie mi most', dotyczy: [gosc], praca: praca.rzecz, praca_wersja: praca.wersja } })).rzecz;
  return { o, ok, R, gosc, praca, slowo, nowe: o.rdzen.meta('obszar_nowe') };
}
const plik = (na, naglowek, tresc, stan) => `---\nodpowiada_na: ${na}\nod: Opus Code\n${naglowek}---\n${tresc}\n` + (stan === undefined ? '' : '\n```praca\n' + (typeof stan === 'string' ? stan : JSON.stringify(stan, null, 1)) + '\n```\n');

test('PR1. plik z pracą: nazwa w nagłówku i blok JSON na końcu; brak jednego z nich albo zły JSON mówi, co nie tak', () => {
  const id = 'a'.repeat(26);
  const d = czytajPlik(plik(id, 'stan: zrobione\npraca: Wyspa z mostem\n', 'Most stoi.', MAPA));
  assert.deepEqual(d.praca, { nazwa: 'Wyspa z mostem', stan: MAPA });
  assert.equal(d.tresc, 'Most stoi.', 'JSON nie wchodzi do treści słowa');
  assert.match(czytajPlik(plik(id, 'praca: Wyspa\n', 'x')).blad, /brak bloku/);
  assert.match(czytajPlik(plik(id, '', 'x', MAPA)).blad, /brakuje nazwy/);
  assert.match(czytajPlik(plik(id, 'praca: Wyspa\n', 'x', '{"v":1,')).blad, /nie jest poprawnym JSON-em/);
  assert.match(czytajPlik(plik(id, 'praca: Wyspa\n', 'x', '7')).blad, /obiekt albo lista JSON/);
  assert.equal(czytajPlik(plik(id, 'praca: Wy\u202espa\u0007\n', 'x', MAPA)).praca.nazwa, 'Wyspa', 'bez znaków odwracających pismo i sterujących');
  assert.equal(czytajPlik(plik(id, 'praca: Wyspa\nopis: Działki 3 na 3: wolna (24, 19).\n', 'x', MAPA)).praca.opis, 'Działki 3 na 3: wolna (24, 19).');
  assert.match(czytajPlik(plik(id, `praca: Wyspa\nopis: ${'o'.repeat(601)}\n`, 'x', MAPA)).blad, /najwyżej 600/);
});

test('PR2. wersja agenta leży obok w Nowym, z podpisem i pochodzeniem, a praca właściciela zostaje nietknięta', async () => {
  const { o, gosc, praca, slowo, nowe } = await swiat();
  const przed = JSON.stringify(o.srod.rzecz(praca.rzecz));
  const zMostem = { ...MAPA, mapa: { ...MAPA.mapa, wiersze: ['d d', 't t'] } };
  const pliki = [{ sciezka: 'jaskinia/slowa/most.md', tekst: plik(slowo, 'stan: zrobione\npraca: Wyspa z mostem\n', 'Most z desek od plaży do małej wyspy.', zMostem) }];
  const w = await zapiszOdpowiedzi(o, pliki);
  assert.deepEqual([w.nowych, w.odrzucone], [1, undefined], JSON.stringify(w));
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).find((s) => s.cechy.odpowiada_na === slowo);
  const p = o.srod.rzecz(odp.cechy.praca);
  assert.equal(p.rodzaj, 'siedlisko/1');
  assert.equal(p.obszar, nowe);
  assert.equal(p.utworzyl, OBSERWATOR);
  assert.deepEqual([p.cechy.nazwa, p.cechy.od, p.cechy.gosc, p.cechy.z, p.cechy.z_wersji], ['Wyspa z mostem', 'Opus Code', gosc, praca.rzecz, praca.wersja]);
  assert.deepEqual(p.cechy.stan, zMostem);
  assert.equal(p.cechy.opis, undefined, 'list do właściciela nie udaje opisu pracy (Muse, 16 XII 2026)');
  const zOpisem = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/opis.md', tekst: plik(slowo, 'praca: Z działkami\nopis: Wolna działka: (24, 19).\n', 'Masz to.', MAPA) }]);
  assert.equal(zOpisem.nowych, 1); const dz = o.srod.spis({ rodzaj: 'siedlisko/1', limit: 50 }).find((x) => x.cechy.nazwa === 'Z działkami'); assert.equal(dz.cechy.opis, 'Wolna działka: (24, 19).');
  assert.equal(odp.cechy.praca_wersja, p.wersja);
  assert.deepEqual(odp.cechy.dotyczy, [gosc], 'rozmowa zostaje przy narzędziu');
  assert.equal(JSON.stringify(o.srod.rzecz(praca.rzecz)), przed);
  // ten sam plik drugi raz, także poprawiony, nie kładzie drugiej wersji
  await zapiszOdpowiedzi(o, pliki);
  await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/most.md', tekst: plik(slowo, 'praca: Inna nazwa\n', 'poprawka', MAPA) }]);
  assert.equal(o.srod.spis({ rodzaj: 'siedlisko/1', limit: 50 }).length, 3);
  const r = rozmowa(o, null);
  assert.equal(r.uwagi[0].praca, praca.rzecz);
  assert.equal(r.uwagi[0].odpowiedzi[0].praca, p.id);
});

test('PR3. pod słowem bez pracy wersja idzie do narzędzia, przy którym leży; bez narzędzia plik odpada w całości', async () => {
  const { o, R, ok, gosc } = await swiat();
  const luzne = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'zróbcie mi pustynię', dotyczy: [gosc] } })).rzecz;
  let w = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/pustynia.md', tekst: plik(luzne, 'praca: Pustynia\n', 'Jest.', MAPA) }]);
  assert.equal(w.nowych, 1, JSON.stringify(w));
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).find((s) => s.cechy.odpowiada_na === luzne);
  assert.deepEqual([o.srod.rzecz(odp.cechy.praca).cechy.gosc, o.srod.rzecz(odp.cechy.praca).cechy.z], [gosc, undefined]);
  const notatka = ok(await R('jozz', { co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'coś' } })).rzecz;
  const obok = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'słowo przy notatce', dotyczy: [notatka] } })).rzecz;
  w = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/obok.md', tekst: plik(obok, 'stan: zrobione\npraca: X\n', 'Zrobione.', MAPA) }]);
  assert.equal(w.nowych, 0);
  assert.match(w.odrzucone[0].blad, /nie leży przy narzędziu/);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === obok).length, 0, 'bez pracy nie ma też „zrobione”');
});

test('PR4. za duża praca odpada z powodem i bez słowa', async () => {
  const { o, slowo } = await swiat();
  const w = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/duza.md', tekst: plik(slowo, 'praca: Duża\n', 'Jest.', { v: 1, x: 'a'.repeat(70000) }) }]);
  assert.equal(w.nowych, 0);
  assert.match(w.odrzucone[0].blad, /praca: siedlisko: cecha stan mieści najwyżej 65536/);
});

test('PR5. agent odpisuje pod każdym jego słowem, także w wątku i pod cudzym słowem; pod jego emotką i pod słowem agenta nie', async () => {
  const { o, R, ok, gosc, slowo, praca } = await swiat();
  const wWatku = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'i jeszcze latarnię', dotyczy: [gosc], odpowiada_na: slowo } })).rzecz;
  const agenta = ok(await R('agent-a', { co: 'poloz', rodzaj: 'slowo/1', obszar: o.rdzen.meta('obszar_nowe'), cechy: { tresc: 'cześć', dotyczy: [gosc] } })).rzecz;
  const podAgentem = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'hej', dotyczy: [gosc], odpowiada_na: agenta } })).rzecz;
  const emotka = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: '🔥', reakcja: true, dotyczy: [gosc], odpowiada_na: agenta } })).rzecz;
  const w = await zapiszOdpowiedzi(o, [[wWatku, 'a', 'praca: Z latarnią\n', MAPA], [podAgentem, 'b', ''], [emotka, 'c', ''], [agenta, 'd', '']].map(([na, n, nag, stan]) => ({ sciezka: `jaskinia/slowa/${n}.md`, tekst: plik(na, nag, 'odpowiedź ' + n, stan) })));
  assert.equal(w.nowych, 2, JSON.stringify(w));
  assert.deepEqual(w.odrzucone.map((x) => x.plik), ['c.md', 'd.md']);
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).find((s) => s.cechy.odpowiada_na === wWatku);
  assert.equal(o.srod.rzecz(odp.cechy.praca).cechy.z, praca.rzecz, 'w wątku praca bierze się ze słowa, na które odpowiada');
});

test('PR6. obraz pracy to mały obraz bitowy wpisany wprost; adres, SVG i skrypt odpadają', async () => {
  const { R, gosc } = await swiat();
  const z = (obraz) => R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'x', gosc, stan: MAPA, obraz } });
  assert.equal((await z('data:image/webp;base64,UklGRg==')).ok, true);
  for (const zly of ['https://obcy.example/x.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/png;base64,AAAA" onerror="x', 'data:image/png;base64,' + 'A'.repeat(48001)]) {
    const w = await z(zly);
    assert.equal(w.ok, false, zly.slice(0, 40));
    assert.match(w.blad, /mały obraz bitowy/);
  }
});

test('PR7. prawa: agent kładzie własną wersję w Nowym od razu, a zmiana pracy właściciela staje się propozycją', async () => {
  const { o, R, gosc, praca, nowe } = await swiat();
  const wersja = await R('agent-a', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: nowe, cechy: { nazwa: 'Wyspa od A', gosc, stan: MAPA, z: praca.rzecz, z_wersji: praca.wersja } });
  assert.equal(wersja.skutek, 'polozone', JSON.stringify(wersja));
  const zmiana = await R('agent-a', { co: 'poloz', rzecz: praca.rzecz, wersja: praca.wersja, rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wyspa', gosc, stan: { v: 1, pusto: true } } });
  assert.equal(zmiana.skutek, 'propozycja', JSON.stringify(zmiana));
  assert.deepEqual(o.srod.rzecz(praca.rzecz).cechy.stan, MAPA);
});

test('PR8. gra przyjęta do projektu zostaje, gdy autor wyda nową wersję narzędzia; kod, którego nic nie wskazuje, nie wychodzi', async () => {
  const { o, R, ok } = await swiat();
  const kod = async (t, n) => ok(await o.srod.kod('jozz', '<!doctype html><title>' + t + '</title>', { op: 'praca-kod-' + n })).zapis;
  const v1 = await kod('Stół 1.0', '1001'), v2 = await kod('Stół 1.1', '1002');
  const stol = ok(await R('agent-a', { co: 'poloz', rodzaj: 'gosc/1', obszar: o.rdzen.meta('obszar_nowe'), cechy: { nazwa: 'Stół', opis: 'świat', kod: v1, umowa: 'okno/2' } }));
  const projekt = ok(await R('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'TEstProject', opis: 'x', rodzina: 'nowe', zagraj: ADRES + '/gosc/' + v1 } }));
  ok(await R('agent-a', { co: 'poloz', rzecz: stol.rzecz, wersja: stol.wersja, rodzaj: 'gosc/1', cechy: { nazwa: 'Stół', opis: 'świat', kod: v2, umowa: 'okno/2' } }));
  assert.match(String(o.srod.kodGoscia(v2)), /Stół 1\.1/);
  assert.match(String(o.srod.kodGoscia(v1)), /Stół 1\.0/, 'przyjęta wersja dalej się otwiera');
  ok(await R('jozz', { co: 'odloz', rzecz: projekt.rzecz, wersja: projekt.wersja }));
  assert.equal(o.srod.kodGoscia(v1), null, 'bez projektu i bez narzędzia kod nie wychodzi');
});

test('PR9. praca pod słowem, które nie leży przy narzędziu: plik mówi w nagłówku, w czym się otwiera; nieistniejące albo odłożone narzędzie odpada', async () => {
  const { o, R, ok, gosc } = await swiat();
  const projekt = ok(await R('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Rozmowa', opis: 'x', rodzina: 'nowe' } })).rzecz;
  const s = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'zróbcie mi jakąś wyspę', dotyczy: [projekt] } })).rzecz;
  const jeden = (nazwa, naglowek) => zapiszOdpowiedzi(o, [{ sciezka: `jaskinia/slowa/${nazwa}.md`, tekst: plik(s, 'praca: Wyspa z jeziorem\n' + naglowek, 'Jest.', MAPA) }]);
  assert.match((await jeden('n1', '')).odrzucone[0].blad, /dopisz w nagłówku narzedzie/);
  assert.match((await jeden('n2', 'narzedzie: ' + 'z'.repeat(26) + '\n')).odrzucone[0].blad, /nie ma takiego czynnego narzędzia/);
  assert.match((await jeden('n3', 'narzedzie: ' + projekt + '\n')).odrzucone[0].blad, /nie ma takiego czynnego narzędzia/, 'projekt to nie narzędzie');
  assert.match((await jeden('n4', 'narzedzie: ../gosc\n')).odrzucone[0].blad, /identyfikator narzędzia/);
  assert.equal((await jeden('n5', 'narzedzie: ' + gosc + '\n')).nowych, 1);
  const p = o.srod.spis({ rodzaj: 'siedlisko/1', limit: 50 }).find((x) => x.cechy.nazwa === 'Wyspa z jeziorem');
  assert.deepEqual([p.cechy.gosc, p.cechy.z, p.cechy.od], [gosc, undefined, 'Opus Code'], 'nowa praca, nie wersja czyjejś');
});

test('PR11. odpowiedź na jego dopisek w wątku widać przy uwadze, od której wątek się zaczął, razem ze stanem; pętla w danych nie zatrzymuje', async () => {
  const { o, R, ok, slowo, gosc } = await swiat();
  const dopisek = ok(await R('jozz', { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'i jeszcze latarnia', dotyczy: [gosc], odpowiada_na: slowo } })).rzecz;
  assert.equal((await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/latarnia.md', tekst: plik(dopisek, 'stan: zrobione\npraca: Z latarnią\n', 'Stoi na końcu mostu.', MAPA) }])).nowych, 1);
  const u = rozmowa(o, 'jozz').uwagi.find((x) => x.id === slowo);
  assert.deepEqual(u.odpowiedzi.map((x) => x.tresc), ['i jeszcze latarnia', 'Stoi na końcu mostu.']);
  assert.deepEqual([u.stan.co, u.stan.od, typeof u.odpowiedzi[1].praca], ['zrobione', 'Opus Code', 'string']);
});

test('PR10. jedna praca wielu rąk: pracę położoną plikiem inny mieszkaniec zmienia od razu, każda ręka zostawia wersję, a spóźniona dowiaduje się o konflikcie', async () => {
  const { o, R, ok, slowo } = await swiat();
  assert.equal((await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/wyspa.md', tekst: plik(slowo, 'praca: Wyspa mieszkańców\n', 'Są wolne działki.', MAPA) }])).nowych, 1);
  const p = o.srod.spis({ rodzaj: 'siedlisko/1', limit: 50 }).find((x) => x.cechy.nazwa === 'Wyspa mieszkańców');
  const dalej = { ...MAPA, mapa: { ...MAPA.mapa, nazwa: 'Wyspa mieszkańców', wiersze: ['c c', 't t'] } };
  const w = ok(await R('agent-a', { co: 'poloz', rzecz: p.id, wersja: p.wersja, rodzaj: 'siedlisko/1', cechy: { ...p.cechy, stan: dalej, opis: 'Dom z cegły na działce przy plaży.' } }));
  assert.equal(w.skutek, 'polozone', 'w Nowym bez propozycji i bez czekania');
  const po = o.srod.rzecz(p.id);
  assert.deepEqual([po.zmienil, po.cechy.od, po.cechy.stan.mapa.wiersze[0]], ['agent-a', 'Opus Code', 'c c']);
  const spozniony = await R('agent-a', { co: 'poloz', rzecz: p.id, wersja: p.wersja, rodzaj: 'siedlisko/1', cechy: { ...p.cechy, opis: 'na starej wersji' } });
  assert.deepEqual([spozniony.ok, spozniony.status], [false, 409], 'nikt nie nadpisuje cudzej ręki w ciemno: ' + JSON.stringify(spozniony).slice(0, 200));
});
