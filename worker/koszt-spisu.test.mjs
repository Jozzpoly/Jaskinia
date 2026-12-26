// Koszt spisu (20 XI 2026, Opus Code): dwa pytania, które Start zadaje najczęściej, nie mogą czytać całego wycinka.
// Pod adresem pnia (nagłówek x-koszt, 20 XI, przy 664 rzeczach wycinka):
// - doganianie po zmianie kosztowało 1361 wierszy, choć oddało zero rzeczy;
// - wejście kosztowało 2688 wierszy, z czego połowa szła na samo `razem`.
// Indeks aktu powstał właśnie dla doganiania, ale od wycinka (rodzaje=) planista wybierał indeks rodzaju, a obietnicę
// pilnował tylko komentarz. Tu pilnują jej sprawdziany. Każdy pyta też o wynik, nie tylko o drogę: tania droga, która
// oddaje złą liczbę albo pokazuje gościowi zmianę w obszarze, którego nie widzi, jest gorsza niż droga droga.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';

const W = ['repo', 'projekt', 'rodzina', 'galaz', 'miejsce', 'widok', 'chwila', 'slowo', 'propozycja', 'prosba', 'pokretlo', 'wartosc', 'zestaw', 'gosc', 'relacja'], WYCINEK = W.join(','); // to samo pytanie co w tools/koszt.mjs

async function swiat() {
  const db = new DatabaseSync(':memory:');
  const baza = sqlZNode(db);
  const slad = [];
  const sql = { exec: (q, ...p) => { slad.push([q, p]); return baza.exec(q, ...p); } };
  let t = Date.UTC(2026, 10, 20, 17, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  let nr = 0;
  const ruch = async (c) => {
    const w = await s.ruch('jozz', { op: `koszt-spisu-${String(++nr).padStart(4, '0')}`, ...c });
    assert.equal(w.ok, true, JSON.stringify(w));
    return w;
  };
  const odloz = (id) => ruch({ co: 'odloz', rzecz: id, wersja: s.rzecz(id).wersja });
  // Trzy obszary o trzech widocznościach; w każdym trzy żywe projekty i jeden odłożony. Do tego projekt w głównym.
  const obszary = {};
  for (const [nazwa, widzi] of [['Jawny', 'wszyscy'], ['Dla uczestnikow', 'uczestnicy'], ['Tylko wlasciciel', 'wlasciciel']]) {
    const o = await ruch({ co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, ile_wolno: 'proponowac', widzi } });
    obszary[widzi] = o.rzecz;
    for (let i = 0; i < 3; i++) await ruch({ co: 'poloz', rodzaj: 'projekt/1', obszar: o.rzecz, cechy: { nazwa: `${nazwa} ${i}` } });
    await odloz((await ruch({ co: 'poloz', rodzaj: 'projekt/1', obszar: o.rzecz, cechy: { nazwa: `${nazwa} odlozony` } })).rzecz);
  }
  await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'W glownym' } });
  const plan = (q, p) => db.prepare('EXPLAIN QUERY PLAN ' + q).all(...p).map((k) => String(k.detail)).join(' | ');
  return { s, slad, plan, obszary, ruch, odloz };
}

const CZYTAJACY = [undefined, 'jozz', 'agent-probny', null];
const oczami = (s, kto) => (kto === undefined ? s : s.dla(kto));

test('KS1. doganianie po zmianie idzie po indeksie aktu, nie po całym wycinku, i oddaje dokładnie zmiany', async () => {
  const { s, slad, plan, obszary, ruch, odloz } = await swiat();
  const akt = s.ostatniNr();
  const f = { po: akt, rodzaje: W, odlozone: 'razem' };
  for (const kto of CZYTAJACY) {
    const czyta = oczami(s, kto);
    czyta.spis(f); czyta.ile(f); // rozgrzanie: role i widoczność czytają się raz, nie przy każdym doganianiu
    slad.length = 0;
    assert.deepEqual(czyta.spis(f), [], 'nic się nie zmieniło');
    assert.equal(czyta.ile(f), 0);
    const poAkcie = slad.filter(([q]) => /r\.akt > \?/.test(q));
    assert.equal(poAkcie.length, 2, 'spis i liczenie: oba pytają po akcie');
    for (const [q, p] of poAkcie) {
      const pl = plan(q, p);
      assert.match(pl, /USING (COVERING )?INDEX rzeczy_akt/, `doganianie (${kto}) idzie po indeksie aktu: ${pl}`);
      assert.doesNotMatch(pl, /rzeczy_rodzaj|SCAN r\b/, `i nie czyta całego wycinka (${kto}): ${pl}`);
    }
  }
  // Wynik, nie tylko droga: nowa rzecz w jawnym obszarze i rzecz odłożona w obszarze właściciela.
  const nowa = await ruch({ co: 'poloz', rodzaj: 'projekt/1', obszar: obszary.wszyscy, cechy: { nazwa: 'Po znaczniku' } });
  const ukryta = s.spis({ rodzaj: 'projekt/1', obszar: obszary.wlasciciel, limit: 1 })[0];
  await odloz(ukryta.id);
  const zmiany = (kto) => oczami(s, kto).spis(f).map((x) => [x.id, Boolean(x.odlozone)]).sort();
  assert.deepEqual(zmiany('jozz'), [[nowa.rzecz, false], [ukryta.id, true]].sort());
  assert.equal(s.dla('jozz').ile(f), 2);
  assert.deepEqual(zmiany(null), [[nowa.rzecz, false]], 'gość nie dowiaduje się o zmianie w obszarze, którego nie widzi');
  assert.equal(s.dla(null).ile(f), 1);
  assert.deepEqual(oczami(s, 'jozz').spis({ ...f, odlozone: 'nie' }).map((x) => x.id), [nowa.rzecz], 'bez odłożonych: tylko żywe');
});

test('KS-goly. goły spis czyta tyle, o ile pytano: idzie po indeksie aktu, nie przegląda i nie sortuje całej tabeli, a oddaje tę samą kolejność', async () => {
  const { s, slad, plan, ruch, odloz } = await swiat();
  // rzeczy różnych rodzajów zmieniane na przemian, żeby kolejność po zmianie nie była kolejnością powstania
  const a = (await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Goly A' } })).rzecz;
  const b = (await ruch({ co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Goly B', ile_wolno: 'proponowac', widzi: 'wszyscy' } })).rzecz;
  await ruch({ co: 'poloz', rzecz: a, wersja: s.rzecz(a).wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'Goly A po zmianie' } });
  await odloz((await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Goly odlozony' } })).rzecz);
  const poCzasie = (l) => [...l].sort((x, y) => (x.zmieniono < y.zmieniono ? 1 : x.zmieniono > y.zmieniono ? -1 : x.id < y.id ? -1 : 1)).map((x) => x.id);
  let sprawdzonych = 0;
  for (const kto of CZYTAJACY) for (const odlozone of ['nie', 'tak', 'razem']) {
    const czyta = oczami(s, kto), f = { odlozone };
    const wszystkie = czyta.spis({ ...f, limit: 2000 });
    assert.deepEqual(wszystkie.map((x) => x.id), poCzasie(wszystkie), `ta sama kolejność co po czasie zmiany (${kto} ${odlozone})`);
    slad.length = 0;
    const kawalek = czyta.spis({ ...f, limit: 3, pomin: 1 });
    assert.deepEqual(kawalek.map((x) => x.id), wszystkie.slice(1, 4).map((x) => x.id), `kawałek zgadza się z całością (${kto} ${odlozone})`);
    const pytania = slad.filter(([q]) => /FROM rzeczy r/.test(q) && /LIMIT \? OFFSET \?/.test(q));
    assert.equal(pytania.length, 1, 'jedno pytanie o listę');
    const pl = plan(...pytania[0]);
    assert.match(pl, /USING INDEX rzeczy_akt/, `goły spis idzie po indeksie aktu (${kto} ${odlozone}): ${pl}`);
    assert.doesNotMatch(pl, /SCAN r\b(?! USING INDEX rzeczy_akt)/, `i nie przegląda całej tabeli: ${pl}`);
    assert.doesNotMatch(pl, /USE TEMP B-TREE FOR ORDER BY/, `ani nie sortuje wszystkiego przed oddaniem trzech rzeczy: ${pl}`);
    sprawdzonych++;
  }
  assert.equal(sprawdzonych, CZYTAJACY.length * 3);
  // Pytanie z rodzajem, wycinkiem, obszarem, cechą albo szukaniem zostaje przy swojej dawnej drodze i kolejności.
  for (const f of [{ rodzaj: 'projekt/1' }, { rodzaje: W }, { obszar: null }, { gdzie: { nazwa: 'Goly B' } }, { szukaj: 'goly' }]) {
    slad.length = 0; s.spis({ ...f, limit: 3 });
    const q = slad.find(([x]) => /LIMIT \? OFFSET \?/.test(x))[0];
    assert.match(q, /ORDER BY r\.zmieniono DESC, r\.id/, `dawna kolejność: ${JSON.stringify(f)}`);
    assert.doesNotMatch(q, /INDEXED BY rzeczy_akt/, `bez wymuszonego indeksu aktu: ${JSON.stringify(f)}`);
  }
});

test('KS-autor. spis po autorze odsiewa baza: ta sama lista i liczba co odsianie w pamięci, bez czytania całego spisu z treścią', async () => {
  const { s, slad, ruch } = await swiat();
  const { wybierzRzeczy } = await import('./opis.mjs');
  // drugi autor: uczestnik kładzie słowo; trzeci to samo środowisko (ziarna)
  const w = await s.ruch('agent-probny', { op: 'koszt-spisu-autor-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Słowo uczestnika', dotyczy: [] } });
  assert.equal(w.ok, true, JSON.stringify(w));
  await ruch({ co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Słowo właściciela', dotyczy: [] } });
  const autorzy = [...new Set(s.spis({ odlozone: 'razem', limit: 2000 }).map((x) => x.utworzyl))];
  assert.ok(autorzy.length >= 2 && autorzy.includes('agent-probny') && autorzy.includes('jozz'), 'jest co odsiewać: ' + autorzy.join(', '));
  let sprawdzonych = 0;
  for (const kto of CZYTAJACY) for (const odlozone of ['nie', 'tak', 'razem']) for (const autor of [...autorzy, 'nikt-taki']) for (const reszta of [{}, { rodzaj: 'projekt/1' }, { rodzaj: 'slowo' }, { rodzaje: ['projekt', 'slowo/1'] }, { obszar: null }]) {
    const czyta = oczami(s, kto), f = { odlozone, ...reszta };
    const recznie = czyta.spis({ ...f, limit: 2000 }).filter((x) => x.utworzyl === autor).map((x) => x.id);
    slad.length = 0;
    const { rzeczy, razem } = wybierzRzeczy(czyta, { ...f, autor }, { ile: 2000 });
    const opis = `${kto} ${odlozone} ${autor} ${JSON.stringify(reszta)}`;
    assert.deepEqual(rzeczy.map((x) => x.id), recznie, 'ta sama lista w tej samej kolejności: ' + opis);
    assert.equal(razem, recznie.length, 'ta sama liczba: ' + opis);
    const listy = slad.filter(([q]) => /FROM rzeczy r/.test(q) && /LIMIT \? OFFSET \?/.test(q));
    assert.equal(listy.length, 1, 'jedno pytanie o listę, nie cały spis kawałkami: ' + opis);
    assert.match(listy[0][0], /r\.utworzyl = \?/, 'autora odsiewa baza: ' + opis);
    const licz = slad.filter(([q]) => /SELECT COUNT\(\*\) AS n FROM rzeczy r/.test(q));
    assert.equal(licz.length, 1, 'jedno liczenie: ' + opis);
    assert.match(licz[0][0], /r\.utworzyl = \?/, 'liczy tylko rzeczy autora: ' + opis);
    assert.doesNotMatch(licz[0][0], /JOIN zapisy/, 'liczenie nie czyta treści: ' + opis);
    if (recznie.length > 2) assert.deepEqual(wybierzRzeczy(czyta, { ...f, autor }, { ile: 2, pomin: 1 }).rzeczy.map((x) => x.id), recznie.slice(1, 3), 'kawałek zgadza się z całością: ' + opis);
    sprawdzonych++;
  }
  assert.equal(sprawdzonych, CZYTAJACY.length * 3 * (autorzy.length + 1) * 5);
  // Ta sama droga przez adres, którym pytają linie i podglądy: spis?autor=…&odlozone=razem
  const czytaj = async (q, kto) => (await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/spis?' + q, { headers: { 'x-kto': kto } }))).json();
  for (const kto of ['jozz', 'agent-probny']) {
    const recznie = s.dla(kto).spis({ odlozone: 'razem', limit: 2000 }).filter((x) => x.utworzyl === 'jozz').map((x) => x.id);
    slad.length = 0;
    const d = await czytaj('autor=jozz&odlozone=razem&ile=5&pola=id', kto);
    assert.deepEqual(d.rzeczy.map((x) => x.id), recznie.slice(0, 5), 'adres oddaje pierwsze pięć rzeczy autora: ' + kto);
    assert.equal(d.razem, recznie.length, 'i mówi, ile ich jest: ' + kto);
    const bez = slad.filter(([q]) => /FROM rzeczy r/.test(q) && /LIMIT \? OFFSET \?/.test(q) && !/r\.utworzyl = \?/.test(q) && !/r\.rodzaj = \?/.test(q)); // pytania o jeden rodzaj (kształty) trasa zadaje zawsze i są tanie
    assert.equal(bez.length, 0, 'żadne pytanie o cały spis nie idzie bez autora: ' + kto + ' ' + JSON.stringify(bez).slice(0, 600));
  }
  // Goły spis z samym autorem dalej idzie po indeksie aktu i kończy po limicie.
  slad.length = 0; s.spis({ autor: 'jozz', limit: 3 });
  assert.match(slad.find(([q]) => /LIMIT \? OFFSET \?/.test(q))[0], /INDEXED BY rzeczy_akt/);
});

// Niezależna od kodu Miejsca odpowiedź: liczona tutaj z pełnej listy, którą widzi czytający.
const POPRAWNY = /^[a-z][a-z0-9_.-]{0,79}(\/[1-9][0-9]{0,5})?$/;
function policzRecznie(wszystkie, { rodzaje, odlozone, obszar }) {
  const lista = Array.isArray(rodzaje) ? [...new Set(rodzaje)].filter((x) => typeof x === 'string' && POPRAWNY.test(x)).slice(0, 24) : [];
  return wszystkie.filter((r) => lista.some((x) => (x.includes('/') ? r.rodzaj === x : r.rodzaj.split('/')[0] === x))
    && (odlozone === 'razem' || Boolean(r.odlozone) === (odlozone === 'tak'))
    && (obszar === undefined || (r.obszar ?? null) === obszar)).length;
}

test('KS2. razem wycinka z przekroju: bez przeglądu rzeczy, ta sama liczba co spis, dla każdego czytającego', async () => {
  const { s, slad, obszary } = await swiat();
  const listy = [
    W, ['projekt/1'], ['projekt'], ['projekt', 'projekt/1', 'projekt'], ['obszar'], [], ['ZLE', 'projekt/0', 'projekt'],
    [...Array.from({ length: 24 }, (_, i) => 'nic' + i), 'projekt'], // dwudziesty piąty rodzaj już się nie liczy
    'projekt', // nie lista: nic
    [...W, 'obszar/1'],
  ];
  let sprawdzonych = 0;
  for (const kto of CZYTAJACY) {
    const czyta = oczami(s, kto);
    const wszystkie = czyta.spis({ odlozone: 'razem', limit: 2000 });
    for (const rodzaje of listy) for (const odlozone of ['nie', 'tak', 'razem']) for (const obszar of [undefined, obszary.wszyscy, obszary.wlasciciel, null]) {
      const f = { rodzaje, odlozone, ...(obszar === undefined ? {} : { obszar }) };
      czyta.ile(f); // rozgrzanie przekroju i widoczności
      slad.length = 0;
      const n = czyta.ile(f);
      const opis = `${kto} ${JSON.stringify(f)}`;
      assert.equal(slad.filter(([q]) => /COUNT\(\*\)[\s\S]*FROM rzeczy/.test(q)).length, 0, `liczenie wycinka bez przeglądu rzeczy: ${opis}`);
      assert.equal(n, czyta.spis({ ...f, limit: 2000 }).length, `liczba zgodna ze spisem: ${opis}`);
      assert.equal(n, policzRecznie(wszystkie, { rodzaje, odlozone, obszar }), `liczba zgodna z policzoną ręcznie: ${opis}`);
      sprawdzonych++;
    }
  }
  assert.equal(sprawdzonych, CZYTAJACY.length * 10 * 3 * 4);
  // Sprawdzian, który nie może zaliczyć pustego świata: wycinek Startu dla właściciela ma tu co najmniej 13 projektów.
  assert.ok(s.dla('jozz').ile({ rodzaje: W, odlozone: 'razem' }) >= 13);
});

test('KS3. trasa spisu: razem wycinka zgadza się z tym, co oddała, dla gościa, uczestnika i właściciela', async () => {
  const { s } = await swiat();
  const zap = async (sciezka, kto = '') => (await obsluzSrodowisko(s, new Request('https://przyklad.test' + sciezka, { headers: { 'x-kto': kto } }), { podglad: false })).json();
  for (const kto of ['', 'agent-probny', 'jozz']) {
    const calosc = await zap('/api/srodowisko/spis?rodzaje=' + WYCINEK, kto);
    assert.equal(calosc.ok, true);
    assert.equal(calosc.razem, calosc.rzeczy.length, `razem = oddane (${kto || 'gość'})`);
    assert.equal(calosc.wszystko, true);
    const kawalek = await zap('/api/srodowisko/spis?ile=2&rodzaje=' + WYCINEK, kto);
    assert.equal(kawalek.razem, calosc.razem, 'razem nie zależy od kawałka');
    assert.equal(kawalek.wszystko, calosc.razem <= 2);
  }
});

test('KS-pola. pola= oddaje z każdej rzeczy tylko wybrane pola (górne, autor, cechy pojedynczo); nieznane pole odpada; bez pola= rzecz cała', async () => {
  const { polaZAdresu, rzutPol } = await import('./srodowisko-http.mjs');
  const r = new Rdzen(sqlZNode(new DatabaseSync(':memory:')), { wlasciciel: 'jozz' });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  const p = await s.ruch('jozz', { op: 'ks-pola-0001', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Pole próby', opis: 'długi opis, którego powierzchnia nie potrzebuje' } });
  assert.equal(p.ok, true, JSON.stringify(p));
  const czytaj = async (q) => (await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/spis?' + q, { headers: { 'x-kto': 'jozz' } }))).json();
  const z = await czytaj('rodzaj=projekt/1&pola=id,tytul,autor,cechy.nazwa,cechy.brak,nieznane');
  assert.deepEqual(z.rzeczy, [{ id: p.rzecz, tytul: 'Pole próby', autor: 'jozz', cechy: { nazwa: 'Pole próby' } }]);
  const calosc = await czytaj('rodzaj=projekt/1');
  assert.equal(calosc.rzeczy[0].cechy.opis, 'długi opis, którego powierzchnia nie potrzebuje');
  assert.equal(polaZAdresu(new URLSearchParams('pola=')), null);
  assert.deepEqual(rzutPol({ id: 'a', rodzaj: 'x/1' }, ['rodzaj', 'cechy.nazwa']), { rodzaj: 'x/1' });
  // odpowiedź bez wcięć: ten sam JSON, mniej bajtów
  const surowa = await (await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/spis?rodzaj=projekt/1', { headers: { 'x-kto': 'jozz' } }))).text();
  assert.ok(!surowa.includes('\n'), 'bez wcięć i nowych linii');
});

test('KS-kod. kod narzędzia agenta idzie po indeksie rodzaju, a nie po całej tabeli rzeczy, i wychodzi tylko dla zgłoszonego gościa', async () => {
  const { s, slad, plan, ruch, odloz } = await swiat();
  const k = await s.kod('agent-probny', '<!doctype html><title>Próba kosztu</title>', { op: 'koszt-kodu-0001' });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.equal(s.kodGoscia(k.zapis), null, 'niezgłoszony kod nie wychodzi');
  const g = await ruch({ co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Próba kosztu', opis: 'narzędzie do sprawdzianu kosztu', kod: k.zapis, umowa: 'okno/2' } });
  slad.length = 0;
  assert.match(String(s.kodGoscia(k.zapis)), /Próba kosztu/);
  const pytania = slad.filter(([q]) => /FROM rzeczy/.test(q));
  assert.ok(pytania.length > 0);
  for (const [q, p] of pytania) {
    const pl = plan(q, p);
    assert.match(pl, /rzeczy_rodzaj/, 'plan: ' + pl);
    assert.doesNotMatch(pl, /SCAN r\b|SCAN rzeczy/, 'cała tabela rzeczy przy otwarciu narzędzia: ' + pl);
  }
  await odloz(g.rzecz);
  assert.equal(s.kodGoscia(k.zapis), null, 'odłożony gość nie wydaje kodu');
});
