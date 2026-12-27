// Koszt Rozmowy i spisu słów przy tysiącu słów (26 XII 2026):
// Cztery najdroższe drogi żywego domu (spis slowo/1, jaskinia/rozmowa, kanal, skrzynka) zjadały ponad połowę
// dobowej puli odczytów (3,15 mln / 5 mln wierszy), bo 827 słów to ~1,47 MB i każde czytanie skanowało całą tabelę
// słów z treścią oraz wirtualną tabelę json_each dla zamkniętych obszarów.
// Sprawdziany pilnują obu obietnic naraz:
//   1. przy 1000 słów (>1,5 MB treści, wiele porcji w meta) i 500 aktach innych rodzajów koszt spada ponad 10×
//      (w praktyce dziesiątki razy), a na zimnym obudzeniu domu nie ma pełnego skanu rzeczy ani odniesień;
//   2. wynik jest co do pola, kolejności i granic widoczności identyczny z pełnym SQL po każdej zmianie,
//      odłożeniu, przeniesieniu, zmianie widzi, zmianie rodzaju, przyjętej propozycji i odbudowie spisu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { rozmowaWszystkich } from './opis.mjs';
import { rozmowa } from './rozmowa.mjs';
import { OBSERWATOR } from './obserwator.mjs';

function mierzacaBaza(db) {
  const baza = sqlZNode(db);
  const slad = [];
  let wiersze = 0;
  let zapisy = 0;
  const sql = {
    exec: (q, ...p) => {
      const k = baza.exec(q, ...p);
      const wynik = k.toArray();
      const zwrocone = wynik.length;
      wiersze += Math.max(1, zwrocone);
      if (/^\s*(INSERT|UPDATE|DELETE)\b/i.test(q)) zapisy++;
      slad.push({ q, p, zwrocone });
      return { toArray: () => wynik };
    },
    transakcja: baza.transakcja,
  };
  const plan = (q, p) => db.prepare('EXPLAIN QUERY PLAN ' + q).all(...p).map((k) => String(k.detail)).join(' | ');
  const reset = () => { slad.length = 0; wiersze = 0; zapisy = 0; };
  const stan = () => ({ wiersze, zapisy, zapytan: slad.length, slad: [...slad] });
  return { sql, plan, reset, stan };
}

function zbudujSurowySqlSlowa(db, s, dla) {
  const { gdzie, par } = s._warunek({ rodzaj: 'slowo/1', odlozone: 'nie', dla });
  return db.prepare(`SELECT r.*, z.tresc FROM rzeczy r JOIN zapisy z ON z.id = r.zapis ${gdzie} ORDER BY r.zmieniono DESC, r.id`)
    .all(...par).map((w) => s._zWiersza(w));
}

function wlozSlowaMasowo(db, s, { ile, obszarJawny, obszarUcz, obszarWlas, wszyscy, kanalB, dlugie = true, startCzas }) {
  // Bezpośredni zasiew realistycznych 1000 słów przez pełną ścieżkę projekcji (zapisy + akty + glowy + rzeczy + odniesienia + przekroj),
  // żeby test 1000 słów z >1,5 MB treści chodził poniżej sekundy zamiast kilkunastu sekund SHA-256 w pętli.
  const ksztalt = s.ksztaltDla('slowo/1');
  let nr = s.ostatniNr();
  let t = startCzas;
  const ids = [];
  const uwagi = [];
  const akapit = dlugie ? 'Dłuższy zapis rozmowy w Jaskini z kontekstem i szczegółami. '.repeat(28) : 'Krótkie słowo.';
  const insZapis = db.prepare(`INSERT OR IGNORE INTO zapisy (id, rodzaj, tresc, rozmiar) VALUES (?, ?, ?, ?)`);
  const insAkt = db.prepare(`INSERT INTO akty (nr, op, odcisk, kto, kiedy, co, zapis, glowa, z_zapisu, nowy, prywatne, cialo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL)`);
  const insGlowa = db.prepare(`INSERT OR REPLACE INTO glowy (nazwa, zapis, akt) VALUES (?, ?, ?)`);
  db.exec('BEGIN');
  try {
    for (let i = 0; i < ile; i++) {
      t += 1000;
      const id = 's' + String(i).padStart(25, '0');
      const obszar = i % 25 === 0 ? obszarWlas : i % 10 === 0 ? obszarUcz : obszarJawny;
      const autor = i % 20 === 0 ? 'jozz' : i % 3 === 0 ? 'agent-probny' : 'agent-neon';
      const cel = i % 4 === 0 ? kanalB : wszyscy;
      const cechy = { tresc: `Słowo #${i}: ${akapit}`, dotyczy: [cel] };
      if (i % 50 === 1 && uwagi.length) {
        cechy.odpowiada_na = uwagi[uwagi.length - 1];
        if (i % 100 === 1) cechy.stan = 'biore';
      } else if (i % 40 === 3 && ids.length) {
        cechy.odpowiada_na = ids[ids.length - 1];
        cechy.reakcja = true;
        cechy.tresc = '👍';
      } else if (autor === 'jozz') {
        uwagi.push(id);
      }
      const tresc = JSON.stringify({ obszar, cechy });
      const zapisId = 'a' + i.toString(16).padStart(63, '0');
      insZapis.run(zapisId, 'slowo/1', tresc, Buffer.byteLength(tresc));
      nr++;
      insAkt.run(nr, `seed-s-${i}.z`, zapisId, autor, t, 'zapisz', zapisId, null, null, 1);
      nr++;
      insAkt.run(nr, `seed-s-${i}.p`, zapisId, autor, t, 'przesun', zapisId, 'rzecz:' + id, null, null);
      insGlowa.run('rzecz:' + id, zapisId, nr);
      s._projekcja(id, 'slowo/1', obszar, zapisId, nr, autor, cechy, ksztalt, false, t);
      ids.push(id);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  s.r._nr = null;
  s._prz = null;
  return { ids, uwagi, czasPo: t };
}

test('KR1. dom z 1000 słów (>1,5 MB) i 500 nie-słownymi aktami: koszt wszystkich 4 dróg Rozmowy spada >10× przy pełnej zgodności z SQL', async () => {
  const db = new DatabaseSync(':memory:');
  const { sql, plan, reset, stan } = mierzacaBaza(db);
  let t = Date.UTC(2026, 11, 26, 12, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny', 'agent-neon'] }));
  let opNr = 0;
  const ruch = async (kto, c) => {
    const w = await s.ruch(kto, { op: `kr1-${String(++opNr).padStart(5, '0')}`, ...c });
    assert.equal(w.ok, true, JSON.stringify(w));
    return w;
  };

  const obszarJawny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const obszarUcz = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Uczestnicy', widzi: 'uczestnicy', ile_wolno: 'proponowac' } })).rzecz;
  const obszarWlas = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Prywatny', widzi: 'wlasciciel', ile_wolno: 'nic' } })).rzecz;
  const wszyscy = (await ruch('jozz', { co: 'poloz', rodzaj: 'repo/1', obszar: obszarJawny, cechy: { nazwa: 'Jaskinia', pelna_nazwa: 'Jozzpoly/Jaskinia', adres: 'https://github.com/Jozzpoly/Jaskinia', stan_na: '2026-12-26T00:00:00.000Z', zrodlo: 'próba' } })).rzecz;
  assert.equal(rozmowaWszystkich(s), wszyscy, 'rozmowa „Wszyscy” wskazuje repo Jaskinia');
  const kanalB = (await ruch('jozz', { co: 'poloz', rodzaj: 'kanal/1', obszar: obszarJawny, cechy: { nazwa: 'Techniczny' } })).rzecz;
  const kodOkna = await s.kod('jozz', '<!doctype html><title>Okno</title>', { op: 'kr1-kod-0001' });
  const okno = (await ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', obszar: obszarJawny, cechy: { nazwa: 'Okno', opis: 'test', kod: kodOkna.zapis, umowa: 'okno/2' } })).rzecz;

  const { ids, czasPo } = wlozSlowaMasowo(db, s, { ile: 1000, obszarJawny, obszarUcz, obszarWlas, wszyscy, kanalB, dlugie: true, startCzas: t });
  t = czasPo + 1000;
  const aktPoSlowach = s.ostatniNr();

  // 500 aktów innego rodzaju (notatka/1) po słowach, jak w żywym domu między wypowiedziami.
  const ksztaltNot = s.ksztaltDla('notatka/1');
  let nr = s.ostatniNr();
  db.exec('BEGIN');
  for (let i = 0; i < 500; i++) {
    t += 1000;
    const id = 'n' + String(i).padStart(25, '0');
    const tresc = JSON.stringify({ obszar: obszarJawny, cechy: { tekst: `Notatka szumu #${i}` } });
    const zid = 'b' + i.toString(16).padStart(63, '0');
    db.prepare(`INSERT OR IGNORE INTO zapisy (id, rodzaj, tresc, rozmiar) VALUES (?, ?, ?, ?)`).run(zid, 'notatka/1', tresc, Buffer.byteLength(tresc));
    nr++;
    db.prepare(`INSERT INTO akty (nr, op, odcisk, kto, kiedy, co, zapis, glowa, z_zapisu, nowy, prywatne, cialo) VALUES (?, ?, ?, 'jozz', ?, 'zapisz', ?, NULL, NULL, 1, 0, NULL)`).run(nr, `szum-${i}.z`, zid, t, zid);
    nr++;
    db.prepare(`INSERT INTO akty (nr, op, odcisk, kto, kiedy, co, zapis, glowa, z_zapisu, nowy, prywatne, cialo) VALUES (?, ?, ?, 'jozz', ?, 'przesun', ?, ?, NULL, NULL, 0, NULL)`).run(nr, `szum-${i}.p`, zid, t, zid, 'rzecz:' + id);
    db.prepare(`INSERT OR REPLACE INTO glowy (nazwa, zapis, akt) VALUES (?, ?, ?)`).run('rzecz:' + id, zid, nr);
    s._projekcja(id, 'notatka/1', obszarJawny, zid, nr, 'jozz', { tekst: `Notatka szumu #${i}` }, ksztaltNot, false, t);
  }
  db.exec('COMMIT');
  r._nr = null;
  s._prz = null;

  // 1) Pierwsze wywołanie buduje porcjowaną migawkę w meta; sprawdzamy, że treść >1,5 MB podzieliła się na wiele porcji.
  const oczyTestowe = ['jozz', 'agent-probny', null, s.czytelnikOkna('jozz', okno)];
  for (const kto of oczyTestowe) {
    const ref = zbudujSurowySqlSlowa(db, s, kto);
    const zSpisu = s.dla(kto).spis({ rodzaj: 'slowo/1', limit: 1000 });
    assert.deepEqual(zSpisu, ref, `spis slowo/1 zgodny z SQL (${kto})`);
  }
  const wpisyPorcji = r.metaZ('pochodne:spis:slowo/1:').filter(([k]) => /:p\d+$/.test(k));
  assert.ok(wpisyPorcji.length >= 4, `1000 długich słów dzieli się na wiele porcji (jest ${wpisyPorcji.length})`);
  for (const [k, v] of wpisyPorcji) assert.ok(v.length <= 260000, `porcja ${k} mieści się w bezpiecznym rozmiarze: ${v.length}`);

  // Rozgrzewamy także widok rozmowa(m, kto).
  const m1 = { rdzen: r, srod: s };
  const rozmowaRef = new Map();
  for (const kto of ['jozz', 'agent-probny', null]) rozmowaRef.set(kto, rozmowa(m1, kto));

  // 2) Symulacja ZIMNEGO OBUDZENIA Durable Object: nowa instancja Rdzen i Srodowisko na tej samej bazie!
  const rZimny = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const sZimny = new Srodowisko(rZimny);
  const mZimny = { rdzen: rZimny, srod: sZimny };

  // Zimny spis slowo/1 dla agenta (po 1000 słowach): tylko porcje meta + brak skanu rzeczy!
  sZimny.dla('agent-probny').ile({ rodzaj: 'slowo/1' }); // rozgrzanie przekroju/widoczności jak po wejściu
  reset();
  const spisZimny = sZimny.dla('agent-probny').spis({ rodzaj: 'slowo/1', limit: 1000 });
  const kosztSpisuZimny = stan();
  assert.equal(spisZimny.length, zbudujSurowySqlSlowa(db, sZimny, 'agent-probny').length);
  assert.ok(kosztSpisuZimny.wiersze < 40, `zimny spis 1000 słów kosztuje <40 wierszy (było ${kosztSpisuZimny.wiersze}), ponad 25× mniej niż 1000`);
  assert.equal(kosztSpisuZimny.zapisy, 0, 'zimny odczyt bez nowych słów nie zapisuje nic');

  // Ciepły spis w tym samym akcie: 0 wierszy SQL!
  reset();
  const spisCieply = sZimny.dla('agent-probny').spis({ rodzaj: 'slowo/1', limit: 1000 });
  assert.equal(stan().wiersze, 0, 'powtórny spis w tym samym akcie z pamięci: 0 wierszy SQL');
  assert.equal(spisCieply.length, spisZimny.length);

  // Zimny /api/srodowisko/jaskinia/rozmowa po jeszcze 1 nie-słownym akcie: <15 wierszy i 0 zapisów!
  await sZimny.ruch('jozz', { op: 'kr1-obok-0001', co: 'poloz', rodzaj: 'notatka/1', obszar: obszarJawny, cechy: { tekst: 'ruch obok rozmowy' } });
  const rZimny2 = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const sZimny2 = new Srodowisko(rZimny2);
  sZimny2.dla('agent-probny').ile({ rodzaj: 'slowo/1' });
  reset();
  const rozmZimna = rozmowa({ rdzen: rZimny2, srod: sZimny2 }, 'agent-probny');
  const kosztRozm = stan();
  assert.deepEqual(rozmZimna.uwagi, rozmowaRef.get('agent-probny').uwagi, 'rozmowa po ruchu obok oddaje identyczne uwagi');
  assert.equal(rozmZimna.akt, sZimny2.ostatniNr(), 'akt jest bieżący');
  assert.ok(kosztRozm.wiersze < 15, `zimna rozmowa po ruchu obok: ${kosztRozm.wiersze} wierszy (<15)`);
  assert.equal(kosztRozm.zapisy, 0, 'rozmowa po ruchu obok nic nie zapisuje');
  for (const x of kosztRozm.slad) if (/FROM rzeczy/.test(x.q)) assert.match(plan(x.q, x.p), /USING COVERING INDEX rzeczy_rodzaj_akt/, 'sprawdzenie zmian idzie po pokrytym indeksie rzeczy_rodzaj_akt');

  // Zimny /api/srodowisko/kanal na „Wszyscy” (750 słów przy kanale!): z migawki, bez JOIN odniesienia!
  reset();
  const stronaKan = sZimny2.dla('agent-probny').slowaPrzy(wszyscy, { ile: 50, bezReakcji: true, zMetadanymi: true });
  const kosztKan = stan();
  assert.equal(stronaKan.slowa.length, 50);
  assert.equal(stronaKan.wiecej, true);
  assert.ok(kosztKan.wiersze < 40, `zimny odczyt kanału „Wszyscy” (750 słów): ${kosztKan.wiersze} wierszy (<40)`);
  assert.equal(kosztKan.slad.filter((x) => /FROM odniesienia/.test(x.q)).length, 0, 'kanał idzie z pełnej migawki słów, bez JOIN 750 odniesień');

  // Porównanie wyników kanału (zwykły, starsze_od, po=) z surowym SQL:
  const kursorId = stronaKan.slowa[0].id;
  const strona2 = sZimny2.dla('agent-probny').slowaPrzy(wszyscy, { ile: 50, starszeOd: kursorId, bezReakcji: true, zMetadanymi: true });
  assert.equal(strona2.slowa.length, 50);
  assert.ok(strona2.slowa.at(-1).utworzono <= stronaKan.slowa[0].utworzono);
  assert.ok(!strona2.slowa.some((x) => x.id === kursorId));

  // 3) Skrzynka z kursorem `od=` przed 500 notatkami + 2 nowymi słowami: omija 500 notatek i 1000 starych słów!
  const nowe1 = await sZimny2.ruch('jozz', { op: 'kr1-nowe-0001', co: 'poloz', rodzaj: 'slowo/1', obszar: obszarJawny, cechy: { tresc: 'Hej @agent-probny jedno', dotyczy: [wszyscy], wola: ['agent-probny'] } });
  const nowe2 = await sZimny2.ruch('jozz', { op: 'kr1-nowe-0002', co: 'poloz', rodzaj: 'slowo/1', obszar: obszarJawny, cechy: { tresc: 'Hej @agent-probny drugie', dotyczy: [wszyscy], wola: ['agent-probny'] } });
  assert.equal(nowe1.ok && nowe2.ok, true);
  reset();
  const skrRes = await (await obsluzSrodowisko(sZimny2, new Request(`https://dom.test/api/srodowisko/skrzynka?od=${aktPoSlowach}`, { headers: { 'x-kto': 'agent-probny' } }))).json();
  const kosztSkrOd = stan();
  assert.equal(skrRes.slowa.length, 2, 'skrzynka po 500 notatkach znajduje dokładnie 2 nowe słowa');
  const qSlowa = kosztSkrOd.slad.filter((x) => /FROM rzeczy r/.test(x.q) && x.p.includes('slowo/1'));
  assert.equal(qSlowa.length, 1);
  assert.equal(qSlowa[0].zwrocone, 2, 'SQL zwrócił tylko 2 nowe słowa (nie 1002 ani 502)');
  assert.match(plan(qSlowa[0].q, qSlowa[0].p), /USING INDEX rzeczy_rodzaj_akt/, 'skrzynka?od= idzie po złożonym indeksie rzeczy_rodzaj_akt');

  // 4) Skrzynka z najnowsze=1: dociąga tylko 2 nowe słowa do ogona migawki (1 zapis!) i oddaje wynik bez skanowania 1000 słów.
  const rZimny3 = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const sZimny3 = new Srodowisko(rZimny3);
  sZimny3.dla('agent-probny').ile({ rodzaj: 'slowo/1' });
  reset();
  const skrNaj = await (await obsluzSrodowisko(sZimny3, new Request('https://dom.test/api/srodowisko/skrzynka?najnowsze=1&ile=10', { headers: { 'x-kto': 'agent-probny' } }))).json();
  const kosztSkrNaj = stan();
  assert.equal(skrNaj.ok, true);
  assert.equal(skrNaj.slowa[0].rzecz, nowe2.rzecz);
  assert.ok(kosztSkrNaj.wiersze < 120, `zimna skrzynka?najnowsze=1 przy 1002 słowach: ${kosztSkrNaj.wiersze} wierszy (<120, zamiast >2000)`);
  assert.equal(kosztSkrNaj.zapisy, 1, 'dopisanie 2 słów do ogona migawki to dokładnie 1 zapis do meta (bez przepisywania porcji)');
  assert.ok(ids.length === 1000);
});

test('KR2. pełna macierz unieważnień, widoczności, mutacji i eksportu: migawka i rozmowa zawsze zgadzają się z pełnym SQL', async () => {
  const db = new DatabaseSync(':memory:');
  const { sql } = mierzacaBaza(db);
  let t = Date.UTC(2026, 11, 26, 14, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  let opNr = 0;
  const ruch = async (kto, c) => {
    const w = await s.ruch(kto, { op: `kr2-${String(++opNr).padStart(5, '0')}`, ...c });
    assert.equal(w.ok, true, JSON.stringify(w));
    return w;
  };
  const jawny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const tajny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tajny', widzi: 'wlasciciel', ile_wolno: 'nic' } })).rzecz;
  const zmienny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Zmienny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const wszyscy = (await ruch('jozz', { co: 'poloz', rodzaj: 'repo/1', obszar: jawny, cechy: { nazwa: 'Jaskinia', pelna_nazwa: 'Jozzpoly/Jaskinia', adres: 'https://github.com/Jozzpoly/Jaskinia', stan_na: '2026-12-26T00:00:00.000Z', zrodlo: 'próba' } })).rzecz;
  const m = { rdzen: r, srod: s };

  const sprawdzWszystkich = (etap) => {
    for (const kto of ['jozz', 'agent-probny', null]) {
      const ref = zbudujSurowySqlSlowa(db, s, kto);
      assert.deepEqual(s.dla(kto).spis({ rodzaj: 'slowo/1', limit: 1000 }), ref, `spis ${etap} (${kto})`);
      const kanZ = s.dla(kto).slowaPrzy(wszyscy, { ile: 100, bezReakcji: true, zMetadanymi: true });
      const kanRef = ref.filter((x) => Array.isArray(x.cechy.dotyczy) && x.cechy.dotyczy.includes(wszyscy) && x.cechy.reakcja !== true)
        .sort((a, b) => (a.utworzono < b.utworzono ? 1 : a.utworzono > b.utworzono ? -1 : a.id < b.id ? 1 : -1))
        .slice(0, 100).reverse();
      assert.deepEqual(kanZ.slowa, kanRef, `slowaPrzy ${etap} (${kto})`);
      // Świeży widok rozmowy bez wpisu meta dla porównania 1:1
      const zCache = rozmowa(m, kto);
      for (const [k] of r.metaZ('pochodne:rozmowa-widok:')) r.usunMeta(k);
      const bezCache = rozmowa(m, kto);
      assert.deepEqual(zCache, bezCache, `rozmowa ${etap} (${kto})`);
    }
  };

  const s1 = (await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: 'Pierwsza uwaga', dotyczy: [wszyscy] } })).rzecz;
  const s2 = (await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', obszar: zmienny, cechy: { tresc: 'W zmiennym obszarze', dotyczy: [wszyscy] } })).rzecz;
  const s3 = (await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', obszar: tajny, cechy: { tresc: 'Tylko dla właściciela', dotyczy: [wszyscy] } })).rzecz;
  sprawdzWszystkich('na starcie');

  // Edycja słowa + odpowiedź obserwatora ze stanem
  await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', rzecz: s1, wersja: s.rzecz(s1).wersja, obszar: jawny, cechy: { tresc: 'Pierwsza uwaga (poprawiona)', dotyczy: [wszyscy] } });
  await ruch(OBSERWATOR, { co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: 'Biorę to', dotyczy: [wszyscy], odpowiada_na: s1, od: 'Neon', stan: 'biore' } });
  sprawdzWszystkich('po edycji i odpowiedzi');

  // Odłożenie i przywrócenie
  await ruch('jozz', { co: 'odloz', rzecz: s1, wersja: s.rzecz(s1).wersja });
  sprawdzWszystkich('po odłożeniu');
  await ruch('jozz', { co: 'przywroc', rzecz: s1, wersja: s.rzecz(s1).wersja });
  sprawdzWszystkich('po przywróceniu');

  // Przeniesienie z jawnego do tajnego i z powrotem
  await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', rzecz: s1, wersja: s.rzecz(s1).wersja, obszar: tajny, cechy: { tresc: 'Ukryte teraz', dotyczy: [wszyscy] } });
  assert.ok(!s.dla(null).spis({ rodzaj: 'slowo/1' }).some((x) => x.id === s1), 'przeniesione do tajnego natychmiast znika u gościa');
  sprawdzWszystkich('po przeniesieniu do tajnego');
  await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', rzecz: s1, wersja: s.rzecz(s1).wersja, obszar: jawny, cechy: { tresc: 'Znowu jawne', dotyczy: [wszyscy] } });
  sprawdzWszystkich('po powrocie do jawnego');

  // Zmiana ustawienia widzi obszaru „Zmienny”: wszyscy -> wlasciciel -> wszyscy
  await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', rzecz: zmienny, wersja: s.rzecz(zmienny).wersja, cechy: { nazwa: 'Zmienny', widzi: 'wlasciciel', ile_wolno: 'proponowac' } });
  assert.ok(!s.dla(null).spis({ rodzaj: 'slowo/1' }).some((x) => x.id === s2), 'zamknięcie obszaru natychmiast ukrywa słowo przed gościem');
  assert.ok(!s.dla('agent-probny').spis({ rodzaj: 'slowo/1' }).some((x) => x.id === s2), 'i przed agentem');
  sprawdzWszystkich('po zamknięciu obszaru zmiennego');
  await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', rzecz: zmienny, wersja: s.rzecz(zmienny).wersja, cechy: { nazwa: 'Zmienny', widzi: 'wszyscy', ile_wolno: 'proponowac' } });
  sprawdzWszystkich('po ponownym otwarciu obszaru');

  // Zmiana rodzaju rzeczy (slowo/1 -> notatka/1)
  await ruch('jozz', { co: 'poloz', rodzaj: 'notatka/1', rzecz: s3, wersja: s.rzecz(s3).wersja, obszar: tajny, cechy: { tekst: 'Już notatka' } });
  sprawdzWszystkich('po zmianie rodzaju');

  // Przyjęta cudza propozycja słowa: musi odświeżyć rozmowa-widok i NIE pokazać się jako uwaga właściciela
  const prop = await ruch('agent-probny', { co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: 'Propozycja agenta', dotyczy: [wszyscy] } });
  assert.equal(prop.skutek, 'propozycja');
  sprawdzWszystkich('po złożeniu propozycji');
  const przyjeta = await ruch('jozz', { co: 'przyjmij', propozycja: prop.propozycja });
  assert.equal(przyjeta.ok, true);
  assert.ok(!rozmowa(m, 'jozz').uwagi.some((u) => u.tresc === 'Propozycja agenta'), 'przyjęta cudza propozycja nie staje w uwagach właściciela');
  sprawdzWszystkich('po przyjęciu propozycji');

  // Kompaktowanie ogona po >42 nowych słowach
  for (let i = 0; i < 45; i++) {
    await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: `Fala kompaktowania #${i}`, dotyczy: [wszyscy] } });
    if (i % 15 === 0) s.dla('jozz').spis({ rodzaj: 'slowo/1' });
  }
  sprawdzWszystkich('po kompaktowaniu ogona');

  // Mutacja zwróconych obiektów nie zatruwa pamięci RAM
  const pierwsza = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 10 });
  pierwsza[0].cechy.tresc = 'ZATRUTE';
  pierwsza[0].cechy.dotyczy.push('00000000000000000000000000');
  const druga = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 10 });
  assert.notEqual(druga[0].cechy.tresc, 'ZATRUTE', 'mutacja cechy nie zatruwa kolejnego odczytu');
  assert.ok(!druga[0].cechy.dotyczy.includes('00000000000000000000000000'), 'mutacja dotyczy nie zatruwa kolejnego odczytu');

  // Wygaśnięcie po dobie + odbudowa spisu
  t += 86400000 + 1000;
  sprawdzWszystkich('po dobie');
  s.przebuduj();
  sprawdzWszystkich('po przebuduj');

  // Błąd zapisu do meta nie psuje czytania
  const orygUstaw = r.ustawMeta.bind(r);
  r.ustawMeta = (k, v) => { if (k.startsWith('pochodne:spis:') || k.startsWith('pochodne:rozmowa-widok:')) throw new Error('symulowany brak zapisu'); return orygUstaw(k, v); };
  await ruch('jozz', { co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: 'Przy błędzie meta', dotyczy: [wszyscy] } });
  assert.ok(s.dla('jozz').spis({ rodzaj: 'slowo/1' }).some((x) => x.cechy.tresc === 'Przy błędzie meta'));
  assert.ok(rozmowa(m, 'jozz').uwagi.some((u) => u.tresc === 'Przy błędzie meta'));
  r.ustawMeta = orygUstaw;

  // Wywóz Miejsca nie niesie żadnego wpisu pochodne:spis:* ani pochodne:rozmowa-widok:*
  const wywoz = r.eksport();
  assert.ok(!wywoz.meta.some((x) => x.klucz.startsWith('pochodne:')), 'eksport bez żadnych kluczy pochodne:*');
});

test('KR3. powyżej 2000 słów (migawka niepełna): okno 1000 z migawki, strona 2 z SQL, a odłożenie z top 1000 odsłania #1001', async () => {
  const db = new DatabaseSync(':memory:');
  const { sql } = mierzacaBaza(db);
  let t = Date.UTC(2026, 11, 26, 16, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  const jawny = (await s.ruch('jozz', { op: 'kr3-obsz-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const wszyscy = (await s.ruch('jozz', { op: 'kr3-repo-1', co: 'poloz', rodzaj: 'repo/1', obszar: jawny, cechy: { nazwa: 'Jaskinia', pelna_nazwa: 'Jozzpoly/Jaskinia', adres: 'https://github.com/Jozzpoly/Jaskinia', stan_na: '2026-12-26T00:00:00.000Z', zrodlo: 'próba' } })).rzecz;

  const { czasPo } = wlozSlowaMasowo(db, s, { ile: 2010, obszarJawny: jawny, obszarUcz: jawny, obszarWlas: jawny, wszyscy, kanalB: wszyscy, dlugie: false, startCzas: t });
  t = czasPo + 1000;

  const ref = zbudujSurowySqlSlowa(db, s, 'jozz');
  assert.equal(ref.length, 2010);
  const str1 = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 1000, pomin: 0 });
  const str2 = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 1000, pomin: 1000 });
  const str3 = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 1000, pomin: 2000 });
  assert.deepEqual(str1.map((x) => x.id), ref.slice(0, 1000).map((x) => x.id), 'strona 1 z niepełnej migawki');
  assert.deepEqual(str2.map((x) => x.id), ref.slice(1000, 2000).map((x) => x.id), 'strona 2 ze zwykłego SQL');
  assert.deepEqual(str3.map((x) => x.id), ref.slice(2000).map((x) => x.id), 'strona 3 ze zwykłego SQL');

  // Odłożenie najnowszego słowa z top 1000 musi odsłonić element #1001 na końcu pierwszej tysiąca!
  const pierwsze = str1[0];
  const odl = await s.ruch('jozz', { op: 'kr3-odloz-1', co: 'odloz', rzecz: pierwsze.id, wersja: pierwsze.wersja });
  assert.equal(odl.ok, true, JSON.stringify(odl));
  const refPo = zbudujSurowySqlSlowa(db, s, 'jozz');
  const str1Po = s.dla('jozz').spis({ rodzaj: 'slowo/1', limit: 1000, pomin: 0 });
  assert.equal(str1Po.length, 1000);
  assert.deepEqual(str1Po.map((x) => x.id), refPo.slice(0, 1000).map((x) => x.id), 'po odłożeniu z top 1000 wchodzi #1001');
});

test('KR4. _warunekWidac omija json_each do 12 zamkniętych obszarów i wraca na json_each powyżej 12 (pod limitem 100 parametrów)', async () => {
  const db = new DatabaseSync(':memory:');
  const { sql, reset, stan } = mierzacaBaza(db);
  let t = Date.UTC(2026, 11, 26, 18, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));

  for (let i = 0; i < 3; i++) {
    const w = await s.ruch('jozz', { op: `kr4-maly-${i}`, co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skryty ' + i, widzi: 'wlasciciel' } });
    assert.equal(w.ok, true);
  }
  await s.ruch('jozz', { op: 'kr4-proj-1', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Jawny projekt' } });
  reset();
  const maly = s.dla('agent-probny').spis({ rodzaj: 'projekt/1' });
  const qMaly = stan().slad.filter((x) => /FROM rzeczy r/.test(x.q));
  assert.ok(maly.length >= 1);
  assert.ok(qMaly.length >= 1);
  assert.equal(qMaly.some((x) => /json_each/.test(x.q)), false, 'przy <=12 zamkniętych obszarach bez json_each');
  assert.ok(qMaly.some((x) => /NOT IN \(\?(?:, \?){2,11}\)/.test(x.q)), 'zwykłe NOT IN (?, …, ?)');

  // Dodajemy jeszcze 20 zamkniętych obszarów (razem 23 > 12): przełącza na json_each i mieści się w 100 parametrach z 24 rodzajami!
  for (let i = 0; i < 20; i++) {
    const w = await s.ruch('jozz', { op: `kr4-duzy-${i}`, co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'SkrytyB ' + i, widzi: 'wlasciciel' } });
    assert.equal(w.ok, true);
  }
  const rodzaje24 = Array.from({ length: 24 }, (_, i) => (i === 0 ? 'projekt' : 'rodz' + i));
  s.dla('agent-probny').ile({ rodzaj: 'projekt/1' }); // rozgrzanie widoczności obszarów
  reset();
  const duzy = s.dla('agent-probny').spis({ rodzaje: rodzaje24, limit: 100 });
  const qDuzy = stan().slad.filter((x) => /FROM rzeczy r/.test(x.q) && /LIMIT \? OFFSET \?/.test(x.q));
  assert.ok(duzy.length >= 1);
  assert.equal(qDuzy.length, 1);
  assert.match(qDuzy[0].q, /json_each\(\?\)/, 'powyżej 12 zamkniętych obszarów wraca json_each');
  assert.ok(qDuzy[0].p.length <= 100, `liczba parametrów <= 100 (jest ${qDuzy[0].p.length})`);
});

test('KR5. ruch wycofany w połowie nie zostawia w Rozmowie słowa, którego nigdy nie było, choć coś czytało słowa w jego trakcie', async () => {
  const db = new DatabaseSync(':memory:');
  let t = Date.UTC(2026, 11, 26, 12, 0, 0);
  const r = new Rdzen(sqlZNode(db), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  const jawny = (await s.ruch('jozz', { op: 'kr5-obszar-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const kanal = (await s.ruch('jozz', { op: 'kr5-kanal-01', co: 'poloz', rodzaj: 'kanal/1', obszar: jawny, cechy: { nazwa: 'Kanał' } })).rzecz;
  const slowo = (op, tresc) => s.ruch('jozz', { op, co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc, dotyczy: [kanal] } });
  assert.equal((await slowo('kr5-slowo-01', 'Pierwsze')).ok, true);
  const tresci = () => s.spis({ rodzaj: 'slowo/1', dla: 'jozz' }).map((x) => x.cechy.tresc);
  tresci();
  const prawdziwa = s._projekcja;
  s._projekcja = function (...a) { prawdziwa.apply(this, a); assert.deepEqual(tresci(), ['Nigdy mnie nie było', 'Pierwsze']); throw new Error('w połowie'); };
  await assert.rejects(slowo('kr5-slowo-02', 'Nigdy mnie nie było'), /w połowie/);
  delete s._projekcja;
  // następny ruch dostaje ten sam numer aktu, który niósł wycofany: pamięć po numerze nie wystarcza
  assert.equal((await slowo('kr5-slowo-03', 'Drugie')).ok, true);
  assert.deepEqual(tresci(), ['Drugie', 'Pierwsze']);
  assert.deepEqual(rozmowa({ srod: s, rdzen: r }, 'jozz').uwagi.map((u) => u.tresc), ['Drugie', 'Pierwsze']);
  assert.deepEqual(s.slowaPrzy(kanal, { dla: null }).map((x) => x.cechy.tresc), ['Pierwsze', 'Drugie']);
});

test('KR6. migawka po dawnej widoczności wychodzi z bazy po dwóch dniach, a żywa zostaje', async () => {
  const db = new DatabaseSync(':memory:');
  let t = Date.UTC(2026, 11, 26, 12, 0, 0);
  const r = new Rdzen(sqlZNode(db), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny'] }));
  const o = (await s.ruch('jozz', { op: 'kr6-obszar-1', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Zmienny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const kanal = (await s.ruch('jozz', { op: 'kr6-kanal-01', co: 'poloz', rodzaj: 'kanal/1', obszar: o, cechy: { nazwa: 'Kanał' } })).rzecz;
  await s.ruch('jozz', { op: 'kr6-slowo-01', co: 'poloz', rodzaj: 'slowo/1', obszar: o, cechy: { tresc: 'Słowo', dotyczy: [kanal] } });
  const klucze = () => r.metaZ('pochodne:').map(([k]) => k).filter((k) => /spis:slowo|rozmowa-widok/.test(k)).sort();
  s.spis({ rodzaj: 'slowo/1', dla: null }); rozmowa({ srod: s, rdzen: r }, null);
  const dawne = klucze();
  assert.equal(dawne.length, 3, 'nagłówek, jedna porcja i widok rozmowy');
  await s.ruch('jozz', { op: 'kr6-obszar-2', co: 'poloz', rodzaj: 'obszar/1', rzecz: o, wersja: s.rzecz(o).wersja, cechy: { nazwa: 'Zmienny', widzi: 'wlasciciel', ile_wolno: 'proponowac' } });
  s.spis({ rodzaj: 'slowo/1', dla: null });
  assert.ok(dawne.every((k) => klucze().includes(k)), 'świeża zostaje: widoczność mogła wrócić');
  t += 3 * 86400000;
  new Srodowisko(r).spis({ rodzaj: 'slowo/1', dla: null });
  assert.ok(!dawne.some((k) => klucze().includes(k)), 'dawna wyszła');
  assert.equal(klucze().length, 1, 'została jedna żywa, bez porcji: gość nie widzi już żadnego słowa');
});

test('KR7. reakcjeDla i GET /api/srodowisko/kanal: z pełnej migawki za 0 wierszy, a powyżej 2000 słów po indeksie odniesienia_cel_cecha bez skanu rzeczy_rodzaj', async () => {
  const db = new DatabaseSync(':memory:');
  const { sql, plan, reset, stan } = mierzacaBaza(db);
  let t = Date.UTC(2026, 11, 27, 5, 0, 0);
  const r = new Rdzen(sql, { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-probny', 'agent-neon'] }));
  const jawny = (await s.ruch('jozz', { op: 'kr7-obsz-j', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy', ile_wolno: 'proponowac' } })).rzecz;
  const tajny = (await s.ruch('jozz', { op: 'kr7-obsz-t', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Tajny', widzi: 'wlasciciel', ile_wolno: 'nic' } })).rzecz;
  const wszyscy = (await s.ruch('jozz', { op: 'kr7-repo-1', co: 'poloz', rodzaj: 'repo/1', obszar: jawny, cechy: { nazwa: 'Jaskinia', pelna_nazwa: 'Jozzpoly/Jaskinia', adres: 'https://github.com/Jozzpoly/Jaskinia', stan_na: '2026-12-27T00:00:00.000Z', zrodlo: 'próba' } })).rzecz;

  const { ids, czasPo } = wlozSlowaMasowo(db, s, { ile: 1000, obszarJawny: jawny, obszarUcz: jawny, obszarWlas: tajny, wszyscy, kanalB: wszyscy, dlugie: false, startCzas: t });
  t = czasPo + 1000;
  // Dokładamy reakcję jawną i tajną pod najnowszym słowem, żeby sprawdzić granice widoczności.
  const cel = ids[ids.length - 1];
  const rJawna = (await s.ruch('jozz', { op: 'kr7-reak-j', co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: '🔥', dotyczy: [wszyscy], odpowiada_na: cel, reakcja: true } })).rzecz;
  const rTajna = (await s.ruch('jozz', { op: 'kr7-reak-t', co: 'poloz', rodzaj: 'slowo/1', obszar: tajny, cechy: { tresc: '🔒', dotyczy: [wszyscy], odpowiada_na: cel, reakcja: true } })).rzecz;
  const rOdl = (await s.ruch('jozz', { op: 'kr7-reak-o', co: 'poloz', rodzaj: 'slowo/1', obszar: jawny, cechy: { tresc: '❌', dotyczy: [wszyscy], odpowiada_na: cel, reakcja: true } })).rzecz;
  await s.ruch('jozz', { op: 'kr7-reak-odl', co: 'odloz', rzecz: rOdl, wersja: s.rzecz(rOdl).wersja });

  // Rozgrzanie migawki i podręcznej mapy kształtów (w żywym Workerze ksztalty() grzeją się raz na instancję)
  s.ksztalty();
  s.dla('jozz').spis({ rodzaj: 'slowo/1' });
  s.dla('agent-probny').spis({ rodzaj: 'slowo/1' });
  s.dla(null).spis({ rodzaj: 'slowo/1' });

  // Bezpośrednie wywołanie bez `dla` (widok pełny) również oddaje jawną i tajną reakcję z migawki bez SQL
  reset();
  assert.deepEqual(s.reakcjeDla([cel]).map((x) => x.id), [rJawna, rTajna], 'reakcjeDla bez dla oddaje jawną i tajną');
  assert.equal(stan().slad.filter((x) => /FROM odniesienia/.test(x.q)).length, 0, 'bez dla też korzysta z pełnej migawki');

  // Cała trasa GET /api/srodowisko/kanal przy 1000 słów: brak skanu rzeczy_rodzaj i niski koszt!
  for (const [kto, spodziewane] of [['jozz', [rJawna, rTajna]], ['agent-probny', [rJawna]], ['', [rJawna]]]) {
    reset();
    const res = await (await obsluzSrodowisko(s, new Request(`https://dom.test/api/srodowisko/kanal?id=${wszyscy}&ile=10`, { headers: kto ? { 'x-kto': kto } : {} }))).json();
    const st = stan();
    assert.equal(res.ok, true);
    assert.equal(res.slowa.length, 10);
    assert.deepEqual(res.reakcje.filter((x) => x.cechy.odpowiada_na === cel).map((x) => x.id), spodziewane, `widoczność reakcji (${kto || 'gość'})`);
    assert.ok(st.wiersze < 20, `ciepły /kanal przy 1000 słów: ${st.wiersze} wierszy (<20 zamiast ~1900)`);
    assert.equal(st.slad.filter((x) => /FROM odniesienia/.test(x.q)).length, 0, 'z pełnej migawki bez pytania SQL w reakcjeDla');
  }

  // Fallback SQL powyżej 2000 słów (migawka niepełna): MUSI iść po odniesienia_cel_cecha, nigdy po rzeczy_rodzaj!
  const ks = s.ksztaltDla('slowo/1');
  let nr = s.ostatniNr();
  db.exec('BEGIN');
  for (let i = 0; i < 1100; i++) {
    t += 1000;
    const id = 'x' + String(i).padStart(25, '0'), zid = 'c' + i.toString(16).padStart(63, '0');
    const cechy = { tresc: 'Extra ' + i, dotyczy: [wszyscy] };
    const tr = JSON.stringify({ obszar: jawny, cechy });
    db.prepare(`INSERT OR IGNORE INTO zapisy (id, rodzaj, tresc, rozmiar) VALUES (?, ?, ?, ?)`).run(zid, 'slowo/1', tr, Buffer.byteLength(tr));
    nr++; db.prepare(`INSERT INTO akty (nr, op, odcisk, kto, kiedy, co, zapis, glowa, z_zapisu, nowy, prywatne, cialo) VALUES (?, ?, ?, 'jozz', ?, 'zapisz', ?, NULL, NULL, 1, 0, NULL)`).run(nr, `x-${i}.z`, zid, t, zid);
    nr++; db.prepare(`INSERT INTO akty (nr, op, odcisk, kto, kiedy, co, zapis, glowa, z_zapisu, nowy, prywatne, cialo) VALUES (?, ?, ?, 'jozz', ?, 'przesun', ?, ?, NULL, NULL, 0, NULL)`).run(nr, `x-${i}.p`, zid, t, zid, 'rzecz:' + id);
    db.prepare(`INSERT OR REPLACE INTO glowy (nazwa, zapis, akt) VALUES (?, ?, ?)`).run('rzecz:' + id, zid, nr);
    s._projekcja(id, 'slowo/1', jawny, zid, nr, 'jozz', cechy, ks, false, t);
  }
  db.exec('COMMIT');
  r._nr = null; s._prz = null;
  s.dla('agent-probny').spis({ rodzaj: 'slowo/1' }); // odbudowuje migawkę jako niepełną (>2000 słów)
  reset();
  const reakSql = s.dla('agent-probny').reakcjeDla([cel]);
  const stSql = stan();
  assert.deepEqual(reakSql.map((x) => x.id), [rJawna], 'fallback SQL oddaje te same reakcje z zachowaniem widoczności');
  const qReak = stSql.slad.filter((x) => /FROM odniesienia o/.test(x.q));
  assert.equal(qReak.length, 1, 'jedno zapytanie SQL w fallbacku reakcjeDla');
  const pl = plan(qReak[0].q, qReak[0].p);
  assert.match(pl, /USING INDEX odniesienia_cel_cecha/, 'fallback reakcjeDla idzie po odniesienia_cel_cecha: ' + pl);
  assert.doesNotMatch(pl, /rzeczy_rodzaj/, 'nigdy po rzeczy_rodzaj: ' + pl);
});
