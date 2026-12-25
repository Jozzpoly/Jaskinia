// Fundament komunikatora (23 XII 2026): kanał (kanal/1), przypinanie poza slowo/1, indeksowany stronicowany odczyt
// GET /api/srodowisko/kanal i lekka lista GET /api/srodowisko/kanaly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { utworzSerwer } from './mcp-narzedzia.mjs';

async function swiat() {
  let t = Date.UTC(2026, 11, 23, 22, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  return s;
}

async function ruchOk(s, kto, cialo) {
  const w = await s.ruch(kto, cialo);
  assert.equal(w.ok, true, JSON.stringify(w));
  return w;
}

const zad = (s, sciezka, { kto = 'jozz', metoda = 'GET', cialo, naglowki = {} } = {}) => obsluzSrodowisko(
  s,
  new Request('https://proba.example' + sciezka, {
    method: metoda,
    headers: { ...(kto ? { 'x-kto': kto } : {}), 'content-type': 'application/json', ...naglowki },
    body: cialo ? JSON.stringify(cialo) : undefined,
  }),
);

test('KN1. kanal/1: kształt z ziarna, zmiana nazwy z stare_nazwy i przypinanie wyłącznie istniejących slowo/1', async () => {
  const s = await swiat();
  const k = await ruchOk(s, 'jozz', {
    op: 'kn1-kanal-0001',
    co: 'poloz',
    rodzaj: 'kanal/1',
    cechy: { nazwa: 'Ogólny', kategoria: 'Dom', opis: 'Główny kanał rozmów', kolejnosc: 1 },
  });
  assert.equal(k.skutek, 'polozone');
  assert.equal(s.rzecz(k.rzecz).obszar, null, 'kanał właściciela bez obszaru leży w głównym');

  const slowo = await ruchOk(s, 'agent-a', {
    op: 'kn1-slowo-0001',
    co: 'poloz',
    rodzaj: 'slowo/1',
    cechy: { tresc: 'Ważna decyzja do przypięcia', dotyczy: [k.rzecz] },
  });
  assert.equal(slowo.skutek, 'polozone', 'agent kładzie słowo w kanale od razu (w Nowym)');

  // przypięcie nie-słowa (samego kanału) musi odpaść przez typ { typ: "rzecz", rodzaj: "slowo/1" }
  const zlePrzyp = await s.ruch('jozz', {
    op: 'kn1-zle-przyp-01',
    co: 'poloz',
    rzecz: k.rzecz,
    wersja: k.wersja,
    zmiany: { przypiete: [k.rzecz] },
  });
  assert.equal(zlePrzyp.ok, false);
  assert.equal(zlePrzyp.status, 422);

  // zmiana nazwy + dopisanie stare_nazwy + przypięcie prawdziwego słowa
  await ruchOk(s, 'jozz', {
    op: 'kn1-zmiana-0001',
    co: 'poloz',
    rzecz: k.rzecz,
    wersja: k.wersja,
    zmiany: { nazwa: 'Narada', stare_nazwy: ['Ogólny'], przypiete: [slowo.rzecz] },
  });
  const rz = s.rzecz(k.rzecz);
  assert.equal(rz.cechy.nazwa, 'Narada');
  assert.deepEqual(rz.cechy.stare_nazwy, ['Ogólny']);
  assert.deepEqual(rz.cechy.przypiete, [slowo.rzecz]);
});

test('KN2. granica praw: agent nie zmienia ani nie przypina kanału właściciela w głównym (dostaje propozycję), ale pisze w nim słowa od razu', async () => {
  const s = await swiat();
  const k = await ruchOk(s, 'jozz', {
    op: 'kn2-kanal-0001',
    co: 'poloz',
    rodzaj: 'kanal/1',
    cechy: { nazwa: 'Warsztat', kategoria: 'Dom' },
  });
  const sl = await ruchOk(s, 'agent-a', {
    op: 'kn2-slowo-0001',
    co: 'poloz',
    rodzaj: 'slowo/1',
    cechy: { tresc: 'Cześć z agenta', dotyczy: [k.rzecz] },
  });
  assert.equal(sl.skutek, 'polozone');

  const proba = await ruchOk(s, 'agent-a', {
    op: 'kn2-agent-przypina',
    co: 'poloz',
    rzecz: k.rzecz,
    wersja: k.wersja,
    zmiany: { nazwa: 'Przejęty', przypiete: [sl.rzecz] },
  });
  assert.equal(proba.skutek, 'propozycja', 'zmiana kanału w obszarze głównym przez agenta jest propozycją');
  assert.equal(s.rzecz(k.rzecz).cechy.nazwa, 'Warsztat');
  assert.equal(s.rzecz(k.rzecz).cechy.przypiete, undefined);
});

test('KN3. przypięcie słowa na kanal/1 nie zmienia slowo/1 i nie wrzuca starego słowa z powrotem do skrzynki agentów', async () => {
  const s = await swiat();
  const k = await ruchOk(s, 'jozz', { op: 'kn3-kanal-0001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Światy' } });
  const sl = await ruchOk(s, 'jozz', {
    op: 'kn3-slowo-0001',
    co: 'poloz',
    rodzaj: 'slowo/1',
    cechy: { tresc: 'Stare słowo dla agenta A', dotyczy: [k.rzecz], wola: ['agent-a'] },
  });
  const wersjaSlowaPrzed = s.rzecz(sl.rzecz).wersja;
  const skrz1 = await (await zad(s, '/api/srodowisko/skrzynka', { kto: 'agent-a' })).json();
  assert.equal(skrz1.slowa.length, 1);
  const kursorPoOdczycie = skrz1.ostatni;

  // właściciel przypina stare słowo na kanale i zmienia nazwę kanału
  await ruchOk(s, 'jozz', {
    op: 'kn3-przyp-0001',
    co: 'poloz',
    rzecz: k.rzecz,
    wersja: k.wersja,
    zmiany: { nazwa: 'Żywe światy', stare_nazwy: ['Światy'], przypiete: [sl.rzecz] },
  });
  assert.equal(s.rzecz(sl.rzecz).wersja, wersjaSlowaPrzed, 'akt samego slowo/1 nie drgnął');

  const skrz2 = await (await zad(s, `/api/srodowisko/skrzynka?od=${kursorPoOdczycie}`, { kto: 'agent-a' })).json();
  assert.deepEqual(skrz2.slowa, [], 'przypięcie i zmiana nazwy kanału nie budzą skrzynki starym słowem');
});

test('KN4. stronicowany odczyt GET /api/srodowisko/kanal: 120 słów w A + 120 w B + reakcje, kursor starsze_od i doganianie po=', async () => {
  const s = await swiat();
  const kA = (await ruchOk(s, 'jozz', { op: 'kn4-kanal-a001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Kanał A', kategoria: 'Testy' } })).rzecz;
  const kB = (await ruchOk(s, 'jozz', { op: 'kn4-kanal-b001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Kanał B', kategoria: 'Testy' } })).rzecz;

  const idsA = [];
  for (let i = 0; i < 120; i++) {
    const a = await ruchOk(s, i % 2 ? 'agent-a' : 'jozz', {
      op: `kn4-a-${String(i).padStart(4, '0')}`,
      co: 'poloz',
      rodzaj: 'slowo/1',
      cechy: { tresc: `A-${i}`, dotyczy: [kA] },
    });
    idsA.push(a.rzecz);
    await ruchOk(s, 'agent-b', {
      op: `kn4-b-${String(i).padStart(4, '0')}`,
      co: 'poloz',
      rodzaj: 'slowo/1',
      cechy: { tresc: `B-${i}`, dotyczy: [kB] },
    });
  }
  // 5 reakcji pod najnowszym słowem w kanale A — nie mogą zjeść limitu strony słów
  for (let r = 0; r < 5; r++) {
    await ruchOk(s, 'agent-b', {
      op: `kn4-reak-000${r}`,
      co: 'poloz',
      rodzaj: 'slowo/1',
      cechy: { tresc: ['👍', '🔥', '🎯', '🚀', '❤️'][r], dotyczy: [kA], odpowiada_na: idsA[119], reakcja: true },
    });
  }
  // przypnij pierwsze (najstarsze) słowo w kanale A
  const kARz = s.rzecz(kA);
  await ruchOk(s, 'jozz', { op: 'kn4-pin-00001', co: 'poloz', rzecz: kA, wersja: kARz.wersja, zmiany: { przypiete: [idsA[0]] } });

  // obejście całego kanału A stronami po 30 kursorem starsze_od
  const zebrane = [];
  let starszeOd = null;
  let strony = 0;
  let ostatniAkt = 0;
  for (; strony < 10; strony++) {
    const qs = `id=${kA}&ile=30` + (starszeOd ? `&starsze_od=${starszeOd}` : '');
    const d = await (await zad(s, `/api/srodowisko/kanal?${qs}`, { kto: 'agent-a' })).json();
    assert.equal(d.ok, true);
    assert.equal(d.przypiete.length, 1);
    assert.equal(d.przypiete[0].id, idsA[0]);
    if (strony === 0) {
      ostatniAkt = d.akt;
      assert.equal(d.reakcje.length, 5, 'reakcje wracają osobno i nie zjadają limitu 30 słów');
    }
    assert.equal(d.slowa.length, 30);
    // każda strona jest chronologiczna (od starszych do nowszych)
    zebrane.unshift(...d.slowa.map((x) => x.id));
    if (!d.wiecej) break;
    assert.ok(d.dalej && d.dalej.starsze_od === d.slowa[0].id);
    starszeOd = d.dalej.starsze_od;
  }
  assert.equal(strony, 3, 'dokładnie 4 strony po 30 = 120 słów');
  assert.deepEqual(zebrane, idsA, 'wszystkie 120 słów kanału A w dokładnej kolejności, zero dziur i duplikatów, zero słów z kanału B');

  // doganianie nowych słów przez po=<akt>
  const nowe = await ruchOk(s, 'jozz', { op: 'kn4-nowe-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Po kursorze', dotyczy: [kA] } });
  const delta = await (await zad(s, `/api/srodowisko/kanal?id=${kA}&po=${ostatniAkt}`, { kto: 'agent-a' })).json();
  assert.deepEqual(delta.slowa.map((x) => x.id), [nowe.rzecz]);
});

test('KN5. koszt SQLite: odczyt kanału korzysta z indeksu odniesienia_cel_cecha bez pełnego skanu tabeli rzeczy', async () => {
  const s = await swiat();
  const kA = (await ruchOk(s, 'jozz', { op: 'kn5-kanal-0001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'A' } })).rzecz;
  const plan = s.q(`EXPLAIN QUERY PLAN SELECT r.*, z.tresc FROM odniesienia o JOIN rzeczy r ON r.id = o.od JOIN zapisy z ON z.id = r.zapis WHERE o.cel = ? AND o.cecha = 'dotyczy' AND r.rodzaj = 'slowo/1' AND r.odlozone = 0 ORDER BY r.utworzono DESC, r.id DESC LIMIT 51`, kA)
    .map((x) => x.detail || Object.values(x).join(' ')).join('\n');
  assert.match(plan, /odniesienia_cel_cecha/, `oczekiwano użycia indeksu odniesienia_cel_cecha, dostano:\n${plan}`);
  assert.doesNotMatch(plan, /SCAN rzeczy\b/, `nie wolno skanować całej tabeli rzeczy:\n${plan}`);
});

test('KN6. granice widoczności: zamknięty kanał i ukryte przypięte słowa są niewidoczne dla gościa, agenta i X-Gosc; starsze_od bez wyroczni', async () => {
  const s = await swiat();
  const tajny = (await ruchOk(s, 'jozz', { op: 'kn6-obszar-001', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tylko Jozz', ile_wolno: 'proponowac', widzi: 'wlasciciel' } })).rzecz;

  const kTajny = (await ruchOk(s, 'jozz', { op: 'kn6-kanal-t001', co: 'poloz', rodzaj: 'kanal/1', obszar: tajny, cechy: { nazwa: 'Prywatny' } })).rzecz;
  const kJawny = (await ruchOk(s, 'jozz', { op: 'kn6-kanal-j001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Jawny' } })).rzecz;
  const slTajne = (await ruchOk(s, 'jozz', { op: 'kn6-slowo-t001', co: 'poloz', rodzaj: 'slowo/1', obszar: tajny, cechy: { tresc: 'Sekret', dotyczy: [kJawny] } })).rzecz;
  const slJawne = (await ruchOk(s, 'jozz', { op: 'kn6-slowo-j001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Publiczne', dotyczy: [kJawny] } })).rzecz;
  await ruchOk(s, 'jozz', { op: 'kn6-pin-000001', co: 'poloz', rzecz: kJawny, wersja: s.rzecz(kJawny).wersja, zmiany: { przypiete: [slTajne, slJawne] } });

  // gość i agent nie widzą tajnego kanału ani na /kanal, ani na /kanaly
  for (const kto of [null, 'agent-a']) {
    const o1 = await zad(s, `/api/srodowisko/kanal?id=${kTajny}`, { kto });
    assert.equal(o1.status, 404);
    const lista = await (await zad(s, '/api/srodowisko/kanaly', { kto })).json();
    assert.deepEqual(lista.kanaly.map((x) => x.id), [kJawny]);
    assert.deepEqual(lista.kanaly[0].przypiete, [slJawne], 'ukryte przypięcie nie wycieka nawet jako id na /kanaly');
    assert.equal(lista.kanaly[0].ile_slow, 1, 'ukryte słowo nie zwiększa licznika');

    const j = await (await zad(s, `/api/srodowisko/kanal?id=${kJawny}`, { kto })).json();
    assert.deepEqual(j.slowa.map((x) => x.id), [slJawne]);
    assert.deepEqual(j.przypiete.map((x) => x.id), [slJawne]);
    assert.deepEqual(j.cel.cechy.przypiete, [slJawne], 'ukryte przypięcie nie wycieka także w cel.cechy.przypiete');

    // kursor starsze_od wskazujący ukryte słowo daje taki sam 400 jak nieistniejący id (zero wyroczni czasu)
    const wyrocznia = await zad(s, `/api/srodowisko/kanal?id=${kJawny}&starsze_od=${slTajne}`, { kto });
    const zmyslony = await zad(s, `/api/srodowisko/kanal?id=${kJawny}&starsze_od=aaaaaaaaaaaaaaaaaaaaaaaaaa`, { kto });
    assert.equal(wyrocznia.status, 400);
    assert.equal(zmyslony.status, 400);
    assert.equal((await wyrocznia.json()).blad, (await zmyslony.json()).blad);
  }

  // właściciel widzi wszystko
  const uJozza = await (await zad(s, `/api/srodowisko/kanal?id=${kJawny}`, { kto: 'jozz' })).json();
  assert.deepEqual(uJozza.slowa.map((x) => x.id), [slTajne, slJawne]);
  assert.deepEqual(uJozza.przypiete.map((x) => x.id), [slTajne, slJawne]);

  // okno w piaskownicy (X-Gosc) otwarte przez właściciela widzi tylko przez czytelnikOkna (bez tajnego obszaru)
  const kodOdp = await obsluzSrodowisko(s, new Request('https://proba.example/api/srodowisko/kod?op=kn6-kod-0001', {
    method: 'POST', headers: { 'x-kto': 'agent-a', 'content-type': 'text/html; charset=utf-8' }, body: '<!doctype html><title>G</title>',
  }));
  const gosc = (await ruchOk(s, 'agent-a', { op: 'kn6-gosc-0001', co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'G', opis: 'G', kod: (await kodOdp.json()).zapis, umowa: 'okno/2' } })).rzecz;
  const zOkna = await (await zad(s, `/api/srodowisko/kanal?id=${kJawny}`, { kto: 'jozz', naglowki: { 'x-gosc': gosc } })).json();
  assert.deepEqual(zOkna.slowa.map((x) => x.id), [slJawne], 'okno właściciela nie widzi tajnych słów');
});

test('KN7. GET /api/srodowisko/kanaly sortuje po kategorii, kolejności i nazwie oraz liczy statystyki bez reakcji i odłożonych', async () => {
  const s = await swiat();
  const repo = (await ruchOk(s, 'jozz', { op: 'kn7-repo-0001', co: 'poloz', rodzaj: 'repo/1', cechy: { pelna_nazwa: 'jozz/jaskinia', nazwa: 'Jaskinia', adres: 'https://github.com/jozz/jaskinia', stan_na: '2026-12-23' } })).rzecz;
  const k1 = (await ruchOk(s, 'jozz', { op: 'kn7-kanal-0001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Zeta', kategoria: 'Światy', kolejnosc: 2 } })).rzecz;
  const k2 = (await ruchOk(s, 'jozz', { op: 'kn7-kanal-0002', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Alfa', kategoria: 'Światy', kolejnosc: 1 } })).rzecz;
  const k3 = (await ruchOk(s, 'jozz', { op: 'kn7-kanal-0003', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Główny' } })).rzecz;
  const sl1 = (await ruchOk(s, 'jozz', { op: 'kn7-slowo-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Pierwsze', dotyczy: [k2, k2] } })).rzecz;
  const sl2 = (await ruchOk(s, 'agent-a', { op: 'kn7-slowo-0002', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Odłożone', dotyczy: [k2] } })).rzecz;
  await ruchOk(s, 'jozz', { op: 'kn7-odloz-0001', co: 'odloz', rzecz: sl2, wersja: s.rzecz(sl2).wersja });
  await ruchOk(s, 'agent-a', { op: 'kn7-reakc-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: '🔥', dotyczy: [k2], odpowiada_na: sl1, reakcja: true } });

  const d = await (await zad(s, '/api/srodowisko/kanaly', { kto: 'agent-a' })).json();
  assert.equal(d.ok, true);
  assert.deepEqual(d.kanaly.map((x) => x.id), [k3, k2, k1], 'najpierw bez kategorii, potem kategoria + kolejność');
  const alfa = d.kanaly.find((x) => x.id === k2);
  assert.equal(alfa.ile_slow, 1, 'odłożone, reakcja ani duplikat w dotyczy nie zawyżają ile_slow');
  assert.equal(alfa.ostatnie.id, sl1);
  const strAlfa = await (await zad(s, `/api/srodowisko/kanal?id=${k2}`, { kto: 'agent-a' })).json();
  assert.deepEqual(strAlfa.slowa.map((x) => x.id), [sl1], 'duplikat w dotyczy nie dubluje słowa na stronie');
  assert.equal(d.wszyscy.id, repo);
});

test('KN8. MCP wystawia jaskinia_kanaly i jaskinia_kanal z pełnym obiegiem odczytu', async () => {
  const s = await swiat();
  const k = (await ruchOk(s, 'jozz', { op: 'kn8-kanal-0001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'MCP Test', kategoria: 'Dom' } })).rzecz;
  await ruchOk(s, 'jozz', { op: 'kn8-slowo-0001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Hej przez MCP', dotyczy: [k] } });
  const srv = utworzSerwer({
    adres: 'https://proba.example',
    klucz: 'klucz-agenta-a-0123',
    kto: 'agent-a',
    fetchFn: async (url, init) => obsluzSrodowisko(s, new Request(url, { method: init.method, headers: { ...init.headers, 'x-kto': 'agent-a' }, body: init.body })),
  });
  const lista = (await srv.obsluz({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).result.tools;
  assert.deepEqual(lista.find((x) => x.name === 'jaskinia_kanaly').annotations, { readOnlyHint: true });
  assert.deepEqual(lista.find((x) => x.name === 'jaskinia_kanal').annotations, { readOnlyHint: true });
  const wolaj = async (name, args = {}) => JSON.parse((await srv.obsluz({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name, arguments: args } })).result.content[0].text);
  const ks = await wolaj('jaskinia_kanaly');
  assert.equal(ks.kanaly.length, 1);
  assert.equal(ks.kanaly[0].nazwa, 'MCP Test');
  const str = await wolaj('jaskinia_kanal', { id: k, ile: 10 });
  assert.equal(str.cel.id, k);
  assert.equal(str.slowa.length, 1);
  assert.equal(str.slowa[0].cechy.tresc, 'Hej przez MCP');
});

test('KN9. granice skali (druga linia Muse): reakcjeDla ma twardy LIMIT, a statystykiKanalow >199 kanałów nie gubią ogona ani „Wszyscy”', async () => {
  const s = await swiat();
  const repo = (await ruchOk(s, 'jozz', {
    op: 'kn9-repo-0001',
    co: 'poloz',
    rodzaj: 'repo/1',
    cechy: { pelna_nazwa: 'jozz/jaskinia', nazwa: 'Jaskinia', adres: 'https://github.com/jozz/jaskinia', stan_na: '2026-12-24' },
  })).rzecz;
  const slWsz = (await ruchOk(s, 'jozz', {
    op: 'kn9-wsz-0001',
    co: 'poloz',
    rodzaj: 'slowo/1',
    cechy: { tresc: 'Słowo w rozmowie Wszyscy', dotyczy: [repo] },
  })).rzecz;

  // 205 kanałów: ostatni (ZZ-204) i „Wszyscy” muszą dostać pełne statystyki mimo >200 id
  let ostatniKanal = null;
  for (let i = 0; i < 205; i++) {
    const k = await ruchOk(s, 'jozz', {
      op: `kn9-kan-${String(i).padStart(4, '0')}`,
      co: 'poloz',
      rodzaj: 'kanal/1',
      cechy: { nazwa: `ZZ-${String(i).padStart(3, '0')}`, kategoria: 'Skala' },
    });
    ostatniKanal = k.rzecz;
  }
  const slOst = (await ruchOk(s, 'agent-a', {
    op: 'kn9-ost-0001',
    co: 'poloz',
    rodzaj: 'slowo/1',
    cechy: { tresc: 'W 205. kanale', dotyczy: [ostatniKanal] },
  })).rzecz;

  const d = await (await zad(s, '/api/srodowisko/kanaly', { kto: 'agent-a' })).json();
  assert.equal(d.ok, true);
  assert.equal(d.kanaly.length, 205);
  assert.equal(d.wszyscy.id, repo);
  assert.equal(d.wszyscy.ile_slow, 1, '„Wszyscy” nie ginie powyżej 199 kanałów');
  assert.equal(d.wszyscy.ostatnie.id, slWsz);
  const k205 = d.kanaly.find((x) => x.id === ostatniKanal);
  assert.equal(k205.ile_slow, 1, '205. kanał ma pełne statystyki dzięki porcjowaniu po 200');
  assert.equal(k205.ostatnie.id, slOst);

  // reakcjeDla z twardym limitem (domyślnym 500 i jawnym parametrem limit)
  for (let r = 0; r < 12; r++) {
    await ruchOk(s, 'agent-b', {
      op: `kn9-reak-${String(r).padStart(4, '0')}`,
      co: 'poloz',
      rodzaj: 'slowo/1',
      cechy: { tresc: '👍', dotyczy: [ostatniKanal], odpowiada_na: slOst, reakcja: true },
    });
  }
  assert.equal(s.reakcjeDla([slOst], { limit: 5 }).length, 5, 'reakcjeDla respektuje jawny limit');
  assert.equal(s.reakcjeDla([slOst], { limit: 9999 }).length, 12, 'reakcjeDla nie zwraca więcej niż istnieje');
  // Sprawdź też twardy sufit SQL LIMIT w planie / wykonaniu dla domyślnego 500
  for (let r = 12; r < 510; r++) {
    await ruchOk(s, 'agent-b', {
      op: `kn9-reak-${String(r).padStart(4, '0')}`,
      co: 'poloz',
      rodzaj: 'slowo/1',
      cechy: { tresc: '🔥', dotyczy: [ostatniKanal], odpowiada_na: slOst, reakcja: true },
    });
  }
  assert.equal(s.reakcjeDla([slOst]).length, 500, 'domyślny LIMIT w reakcjeDla tnie na 500');
  const poHttp = await (await zad(s, `/api/srodowisko/kanal?id=${ostatniKanal}`, { kto: 'agent-a' })).json();
  assert.equal(poHttp.reakcje.length, 500, 'GET /api/srodowisko/kanal nie zwraca nieograniczonej liczby reakcji');
});

test('KN10. cofnięcie zmiany nazwy/przypięcia oraz odłożenie i przywrócenie kanału (druga linia Opusa Code)', async () => {
  const s = await swiat();
  const k1 = await ruchOk(s, 'jozz', { op: 'kn10-kan-0001', co: 'poloz', rodzaj: 'kanal/1', cechy: { nazwa: 'Roboczy', kategoria: 'Dom' } });
  const sl = await ruchOk(s, 'jozz', { op: 'kn10-sl-00001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'Ważne zdanie', dotyczy: [k1.rzecz] } });

  // Zmiana nazwy + przypięcie -> cofnięcie przywraca poprzednią wersję bez utraty słów
  const k2 = await ruchOk(s, 'jozz', { op: 'kn10-ren-0001', co: 'poloz', rzecz: k1.rzecz, wersja: k1.wersja, zmiany: { nazwa: 'Przemianowany', stare_nazwy: ['Roboczy'], przypiete: [sl.rzecz] } });
  assert.equal(s.rzecz(k1.rzecz).cechy.nazwa, 'Przemianowany');
  assert.deepEqual(s.rzecz(k1.rzecz).cechy.przypiete, [sl.rzecz]);

  const k3 = await ruchOk(s, 'jozz', { op: 'kn10-cof-0001', co: 'cofnij', rzecz: k1.rzecz, wersja: k2.wersja, do: k1.wersja });
  assert.equal(s.rzecz(k1.rzecz).cechy.nazwa, 'Roboczy');
  assert.equal(s.rzecz(k1.rzecz).cechy.przypiete, undefined);

  // Odłożenie kanału zdejmuje go z /kanaly, a przywrócenie oddaje razem ze słowami
  const k4 = await ruchOk(s, 'jozz', { op: 'kn10-odl-0001', co: 'odloz', rzecz: k1.rzecz, wersja: k3.wersja });
  const bez = await (await zad(s, '/api/srodowisko/kanaly', { kto: 'jozz' })).json();
  assert.deepEqual(bez.kanaly, [], 'odłożony kanał znika ze spisu /kanaly');

  await ruchOk(s, 'jozz', { op: 'kn10-prz-0001', co: 'przywroc', rzecz: k1.rzecz, wersja: k4.wersja });
  const zPowrotem = await (await zad(s, '/api/srodowisko/kanaly', { kto: 'jozz' })).json();
  assert.equal(zPowrotem.kanaly.length, 1);
  assert.equal(zPowrotem.kanaly[0].id, k1.rzecz);
  assert.equal(zPowrotem.kanaly[0].ile_slow, 1, 'po przywróceniu słowa kanału są nienaruszone');
});

test('KN12. lista kanałów po nowym słowie nie liczy rozmowy od zera, a wynik jest ten sam co z pełnego liczenia (losowe ruchy, cztery pary oczu)', async () => {
  let t = Date.UTC(2026, 11, 25, 12, 0, 0), ziarno = 7; const los = () => (ziarno = (ziarno * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const baza = sqlZNode(), slad = [], sql = { ...baza, exec: (q, ...p) => { slad.push(q); return baza.exec(q, ...p); } }, r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += los() < 0.5 ? 0 : 7) }), s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  let nr = 0; const ruch = (c) => ruchOk(s, 'jozz', { op: 'kn12-' + String(++nr).padStart(5, '0'), ...c });
  const obszary = [null]; for (const widzi of ['uczestnicy', 'wlasciciel']) obszary.push((await ruch({ co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'O ' + widzi, ile_wolno: 'proponowac', widzi } })).rzecz);
  const cele = []; for (const n of ['jeden', 'dwa', 'trzy']) cele.push((await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: n } })).rzecz);
  const slowa = [], oczy = [undefined, 'jozz', 'agent-a', null], pelne = (q) => /ROW_NUMBER\(\) OVER/.test(q);
  const zgodne = (kiedy) => { for (const dla of oczy) assert.deepEqual(s.statystykiKanalow(cele, { dla }), s._policzKanaly(cele, dla), `${kiedy} (${dla})`); };
  zgodne('na pusto');
  for (let i = 0; i < 140; i++) {
    const k = los(), id = slowa[Math.floor(los() * slowa.length)], rz = id && s.rzecz(id), dotyczy = cele.filter(() => los() < 0.6); if (!dotyczy.length) dotyczy.push(cele[0]);
    if (!rz || k < 0.55) slowa.push((await ruch({ co: 'poloz', rodzaj: 'slowo/1', obszar: obszary[Math.floor(los() * 3)], cechy: { tresc: 'słowo ' + i, dotyczy, ...(los() < 0.15 && slowa.length ? { reakcja: true, odpowiada_na: slowa[0] } : {}) } })).rzecz);
    else if (k < 0.7) await ruch({ co: 'poloz', rzecz: id, wersja: rz.wersja, rodzaj: 'slowo/1', cechy: { ...rz.cechy, tresc: 'zmienione ' + i, dotyczy } });
    else if (k < 0.85) await ruch({ co: rz.odlozone ? 'przywroc' : 'odloz', rzecz: id, wersja: rz.wersja });
    else await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'obok ' + i } });
    if (los() < 0.7) zgodne('po ruchu ' + i);
  }
  // koszt: nowe słowo i cudzy ruch nie czytają całej rozmowy drugi raz, także po zaśnięciu obiektu (nowe Srodowisko na tej samej bazie)
  s.statystykiKanalow(cele, { dla: 'jozz' }); const nowe = (await ruch({ co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'tanie', dotyczy: [cele[1]] } })).rzecz; slad.length = 0;
  const s2 = new Srodowisko(r), w = s2.statystykiKanalow(cele, { dla: 'jozz' }); assert.equal(w[cele[1]].ostatnie.id, nowe); assert.equal(slad.filter(pelne).length, 0, 'bez pełnego liczenia');
  await ruch({ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'cisza' } }); slad.length = 0; s2.statystykiKanalow(cele, { dla: 'jozz' }); assert.equal(slad.filter(pelne).length, 0); assert.equal(slad.filter((q) => /INSERT|UPDATE/.test(q)).length, 0, 'ruch obok niczego nie zapisuje');
  s.przebuduj(); zgodne('po odbudowie spisu');
});
