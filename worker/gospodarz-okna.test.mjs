// Sprawdziany wspólnego gospodarza umowy okna (public/gospodarz-okna.mjs):
//   GO1: pokolenia umowy (1: tylko słucha, 2: okno/2 czytanie, 3: okno/2 + okno/3), zwykły adres zagraj bez gościa (v: 1) i wyłączone siedlisko;
//   GO2: jawne odmowy od razu (bez wiszenia na timeoucie) dla read, move, save_state, emit_event, export_file, pokolenia 1 i nieznanego typu z id;
//   GO3: mowa świata (state, signals, event, flag, hello, played) z cięciem ogromnego tekstu przed regexem i ochroną przed prototypem;
//   GO4: czytanie spis/rzecz/ksztalty/ustawienia (deduplikacja Set, limit 200, wzorzec m.dla, nakładka, historia<=1000, cięcie błędów do 300);
//   GO5: kubełek zapytań i mowy (limitPytan z ułamkiem, dławienie powodzi nieznanych id i mowy, czyszczenie przy spluczOkno);
//   GO6: międzytwarzowa synchronizacja siedliska/1 na żywo między stroną gospodarza (/srodowisko/) a Startem (/start/, wolnoRuch: false, wolnoSiedlisko: true);
//   GO7: granica zapisu z okna (move: klucz, okno/3, dozwolone co, wzorzec op, pola ruchu z do, powtorzone, poZapisie) oraz odporność na wyjątki (B1–B4);
//   GO8–GO10: eksport Blob, prawa, limity, odmowy i błędy odbiornika;
//   GO11: nazwy plików Windows, rozszerzenia końcowe i znaki bidi;
//   GO12: jawne ogłaszanie zdolności konkretnej twarzy przez hi.umie.

import test from 'node:test';
import assert from 'node:assert/strict';
import { utworzGospodarzaOkna, bezpiecznyTekstMowy } from '../public/gospodarz-okna.mjs';

function tworzKanalyPamieci() {
  const rejestr = new Map();
  return class KanalPamieci {
    constructor(nazwa) {
      this.nazwa = nazwa;
      this.onmessage = null;
      this._zamkniety = false;
      if (!rejestr.has(nazwa)) rejestr.set(nazwa, new Set());
      rejestr.get(nazwa).add(this);
    }
    postMessage(dane) {
      if (this._zamkniety) return;
      const kopia = JSON.parse(JSON.stringify(dane));
      for (const inny of rejestr.get(this.nazwa) || []) {
        if (inny !== this && !inny._zamkniety && typeof inny.onmessage === 'function') {
          inny.onmessage({ data: kopia });
        }
      }
    }
    close() {
      this._zamkniety = true;
      const zb = rejestr.get(this.nazwa);
      if (zb) zb.delete(this);
    }
  };
}

test('GO1. powitanie (hi) zależy od pokolenia twarzy, rzeczy gościa i flagi wolnoSiedlisko', () => {
  const g1 = utworzGospodarzaOkna({ pokolenie: 1 });
  const g2 = utworzGospodarzaOkna({ pokolenie: 2, umie: ['look'] });
  const g3BezSiedliska = utworzGospodarzaOkna({ pokolenie: 3, wolnoSiedlisko: false });
  const g3Start = utworzGospodarzaOkna({ pokolenie: 3, tylkoSluchajBezGoscia: true, umie: ['look'], opcjeSiedliska: { Kanal: null } });

  const zGosciem = { id: 'okno-1', gosc: { id: 'a'.repeat(26), nazwa: 'Świat', umowa: 'okno/3' } };
  const bezGoscia = { id: 'okno-2', gosc: null };

  assert.equal(g3BezSiedliska.mostSiedliska, null, 'wyłączone wolnoSiedlisko nie tworzy mostu siedliska');
  assert.deepEqual(g1.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 1 });
  assert.deepEqual(g2.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 2, umowy: ['okno/2'], umie: ['look'] });
  assert.deepEqual(g3Start.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 2, umowy: ['okno/2', 'okno/3'], umie: ['look'] });
  assert.deepEqual(g3Start.powitaj(bezGoscia), { jaskinia: 1, type: 'hi', v: 1 }, 'zwykły adres zagraj bez rzeczy gościa na Starcie dostaje v: 1');
});

test('GO2. jawna odmowa od razu dla wyłączonych czasowników, pokolenia 1, nieznanego czytania i brak reakcji bez jaskinia: 1', async () => {
  const g1 = utworzGospodarzaOkna({ pokolenie: 1 });
  const odp1 = [];
  assert.equal(await g1.obsluzWiadomosc({ id: 'o1', gosc: null }, { type: 'read', id: 99, what: 'ja' }, (w) => odp1.push(w)), false);
  assert.equal(odp1.length, 0, 'wiadomość bez jaskinia: 1 jest odrzucana na wejściu');
  await g1.obsluzWiadomosc({ id: 'o1', gosc: null }, { jaskinia: 1, type: 'read', id: 1, what: 'ja' }, (w) => odp1.push(w));
  assert.equal(odp1[0].ok, false);
  assert.match(odp1[0].error, /pokolenie 1/);

  let kluczAktywny = true;
  let siedliskoDlaOkna = false;
  const gStart = utworzGospodarzaOkna({
    pokolenie: 3,
    czytania: ['ja', 'ustawienia', 'siedlisko'],
    wolnoRuch: false,
    wolnoSiedlisko: () => siedliskoDlaOkna,
    tylkoSluchajBezGoscia: true,
    ktoCzyta: () => ({ uczestnik: kluczAktywny ? { imie: 'jozz', rola: 'wlasciciel' } : null, maKlucz: kluczAktywny }),
    czytajSciezke: async () => ({ wartosci: {}, akt: 1, format: 'ustawienia-1' }),
    opcjeSiedliska: { Kanal: null },
  });

  const okno = { id: 'okno-1', gosc: { id: 'b'.repeat(26), nazwa: 'JV', umowa: 'okno/3' } };
  const bezGoscia = { id: 'okno-zwykle', gosc: null };
  const odebrane = [];
  const wyslij = (w) => odebrane.push(w);

  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 1, what: 'ja' }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 2, what: 'spis' }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 3, what: 'nieistniejace' }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 4, what: 'siedlisko' }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'save_state', id: 5, stan: { x: 1 }, akt_swiata: 1 }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'emit_event', id: 6, event: { k: 1 } }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'move', id: 7, move: { co: 'poloz', rodzaj: 'notatka/1', cechy: {} } }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'przyszle_zapytanie', id: 8 }, wyslij);
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'telemetria_tla' }, wyslij);

  assert.equal(odebrane.length, 8);
  assert.equal(odebrane[0].ok, true);
  assert.deepEqual(odebrane[0].data.uczestnik, { imie: 'jozz', rola: 'wlasciciel' });
  assert.equal(odebrane[0].data.pisze, false, 'wolnoRuch: false daje pisze: false nawet w pokoleniu 3');
  assert.equal(odebrane[0].data.siedlisko, false, 'wolnoSiedlisko(okno)=false daje siedlisko: false w read ja');
  assert.match(odebrane[2].error, /nie znam takiego czytania/);
  for (let i = 1; i < 8; i++) {
    assert.equal(odebrane[i].id, i + 1);
    assert.equal(odebrane[i].ok, false);
  }

  // Okno bez gościa przy tylkoSluchajBezGoscia ma pOkna = 1 < 3 mimo włączonego siedliska na twarzy:
  siedliskoDlaOkna = true;
  const odpBezGoscia = [];
  await gStart.obsluzWiadomosc(bezGoscia, { jaskinia: 1, type: 'save_state', id: 20, stan: { x: 1 } }, (w) => odpBezGoscia.push(w));
  await gStart.obsluzWiadomosc(bezGoscia, { jaskinia: 1, type: 'emit_event', id: 21, event: { x: 1 } }, (w) => odpBezGoscia.push(w));
  assert.match(odpBezGoscia[0].error, /ta twarz nie zapisuje/);
  assert.match(odpBezGoscia[1].error, /ta twarz nie przekazuje/);

  // Bez klucza uczestnika read ja i save_state odmawiają zapisu:
  kluczAktywny = false;
  const odpBezKlucza = [];
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 30, what: 'ja' }, (w) => odpBezKlucza.push(w));
  await gStart.obsluzWiadomosc(okno, { jaskinia: 1, type: 'save_state', id: 31, stan: { x: 1 } }, (w) => odpBezKlucza.push(w));
  assert.equal(odpBezKlucza[0].data.pisze, false);
  assert.equal(odpBezKlucza[0].data.siedlisko, false);
  assert.equal(odpBezKlucza[1].ok, false);
  assert.match(odpBezKlucza[1].error, /wszedł kluczem/);

  // Również przy wolnoRuch: true brak klucza wyłącza pisze w read ja:
  const gGospBezKlucza = utworzGospodarzaOkna({ pokolenie: 3, wolnoRuch: true, ktoCzyta: () => ({ uczestnik: null, maKlucz: false }), opcjeSiedliska: { Kanal: null } });
  const odpGospJa = [];
  await gGospBezKlucza.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 32, what: 'ja' }, (w) => odpGospJa.push(w));
  assert.equal(odpGospJa[0].data.pisze, false);
});

test('GO3. mowa świata, hello i played: cięcie przed regexem, ochrona przed prototypem i limity tablic', async () => {
  const mowy = [], przedstawienia = [], programyOdebrane = [];
  const g = utworzGospodarzaOkna({
    pokolenie: 1,
    naMowe: (_o, w) => mowy.push(w),
    naPrzedstawienie: (_o, info) => przedstawienia.push(info),
    naOdpowiedzProgramu: (_o, m) => programyOdebrane.push(m),
  });
  const okno = { id: 'okno-mowa', gosc: null };

  // Dowód cięcia WEJŚCIA przed regexem (960 znaków): tekst za 1000 spacjami nie może przedostać się po złożeniu spacji!
  assert.equal(bezpiecznyTekstMowy('poczatek' + ' '.repeat(1000) + 'ZA_GRANICA'), 'poczatek');

  const wielki = '   start\n\t  środek   ' + 'x'.repeat(2_000_000);
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'state', text: wielki });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'signals', values: { kmh: 42 } });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'event', text: '  uwaga z JV  ', level: 'uwaga' });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'event', text: 'prototyp', level: 'constructor' });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'flag', label: '  punkt kontrolny  ' });
  await g.obsluzWiadomosc(okno, {
    jaskinia: 1,
    type: 'hello',
    name: '  ' + 'N'.repeat(80),
    wants: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    umie: ['play'],
    programy: ['wejscie/1', 'zly program!', 'p'.repeat(50) + '/1'],
  });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'played', id: 'ab-1', przebieg: {} });

  assert.equal(mowy.length, 5);
  assert.equal(mowy[0].tekst.length, 240);
  assert.deepEqual(mowy[1], { type: 'signals', values: { kmh: 42 } });
  assert.deepEqual(mowy[2], { type: 'event', tekst: 'uwaga z JV', poziom: 'warn' });
  assert.deepEqual(mowy[3], { type: 'event', tekst: 'prototyp', poziom: 'info' });
  assert.deepEqual(mowy[4], { type: 'flag', tekst: 'punkt kontrolny', poziom: 'flag' });
  assert.equal(przedstawienia[0].nazwa.length, 60);
  assert.equal(przedstawienia[0].chce.length, 8);
  assert.deepEqual(przedstawienia[0].programy, ['wejscie/1']);
  assert.equal(programyOdebrane.length, 1);
  assert.equal(bezpiecznyTekstMowy(null), '');
});

test('GO4. czytanie ustawień, spisu i rzeczy: limity, wzorce, nakładka, kodowanie id i cięcie błędów do 300 znaków', async () => {
  const sciezki = [], zgloszone = [];
  const goscId = 'g'.repeat(26);
  const nakladkaId = 'n'.repeat(26);
  let rzucBlad = false;
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    czytania: ['ustawienia', 'spis', 'rzecz', 'ksztalty'],
    czytajSciezke: async (_o, s) => {
      if (rzucBlad) throw new Error('B'.repeat(500));
      sciezki.push(s);
      return { wartosci: { 'swiat.ziarno': { wartosc: 7 } }, akt: 12, format: 'ustawienia-1', rzeczy: [], razem: 0, ksztalty: [] };
    },
    naUstawienia: (_o, info) => zgloszone.push(info),
  });
  const okno = { id: 'okno-u', gosc: { id: goscId, nazwa: 'ReflexBrain', umowa: 'okno/2' }, domyslneDla: goscId, nakladka: nakladkaId };
  const odp = [];

  const ponad200 = Array.from({ length: 205 }, (_, i) => `swiat.p${i}`);
  await g.obsluzWiadomosc(okno, {
    jaskinia: 1,
    type: 'read',
    id: 10,
    what: 'ustawienia',
    dla: 'ZLY_WZORZEC',
    nazwy: ['swiat.ziarno', 'swiat.ziarno', 'z'.repeat(50_000), 'zle znaki!', ...ponad200],
  }, (w) => odp.push(w));

  assert.equal(odp[0].ok, true);
  assert.equal(zgloszone[0].nazwy.length, 200, 'najwyżej 200 unikalnych pokręteł w jednym pytaniu');
  assert.deepEqual(zgloszone[0].nazwy.slice(0, 2), ['swiat.ziarno', 'swiat.p0'], 'duplikat swiat.ziarno został usunięty');
  assert.equal(zgloszone[0].dla, null, 'niepoprawne m.dla jest odrzucane i nie nadpisuje okno.dla');
  assert.match(sciezki[0], new RegExp(`&dla=${goscId}&nakladki=${nakladkaId}$`));

  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 11, what: 'spis', pomin: 5, po: 10, odlozone: 'zly_parametr' }, (w) => odp.push(w));
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 12, what: 'spis', odlozone: 'razem' }, (w) => odp.push(w));
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 13, what: 'rzecz', rzecz: 'a/b?c=1', historia: 5000 }, (w) => odp.push(w));
  assert.equal(sciezki[1], '/api/srodowisko/spis?pomin=5&po=10');
  assert.equal(sciezki[2], '/api/srodowisko/spis?odlozone=razem');
  assert.equal(sciezki[3], '/api/srodowisko/rzecz?id=a%2Fb%3Fc%3D1&historia=1000');

  rzucBlad = true;
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 14, what: 'ksztalty' }, (w) => odp.push(w));
  assert.equal(odp[4].ok, false);
  assert.equal(odp[4].error.length, 300);
});

test('GO5. kubełek zapytań i mowy: ułamkowe ile, dławienie powodzi nieznanych id i mowy oraz czyszczenie przy spluczOkno', async () => {
  let czas = 1000, mowy = 0;
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    czytania: ['ja'],
    limitPytan: { ile: 3.9, oknoMs: 2000 }, // ułamkowe ile -> podłoga 3, nie wyłącza limitu!
    teraz: () => czas,
    naMowe: () => { mowy++; },
    ktoCzyta: () => ({ uczestnik: null, maKlucz: false }),
  });
  const oA = { id: 'okno-a', gosc: { id: 'a'.repeat(26), nazwa: 'A', umowa: 'okno/2' } };
  const oB = { id: 'okno-b', gosc: { id: 'b'.repeat(26), nazwa: 'B', umowa: 'okno/2' } };
  const odpA = [], odpB = [];

  for (let i = 1; i <= 4; i++) await g.obsluzWiadomosc(oA, { jaskinia: 1, type: 'read', id: i, what: 'ja' }, (w) => odpA.push(w));
  await g.obsluzWiadomosc(oB, { jaskinia: 1, type: 'read', id: 1, what: 'ja' }, (w) => odpB.push(w));

  assert.deepEqual(odpA.map((x) => x.ok), [true, true, true, false]);
  assert.match(odpA[3].error, /za dużo pytań/);
  assert.equal(odpB[0].ok, true, 'drugie okno ma własny kubełek');

  // Odpięcie zamkniętego okna czyści jego kubełek:
  await g.spluczOkno('okno-a', { odpinaj: true });
  await g.obsluzWiadomosc(oA, { jaskinia: 1, type: 'read', id: 5, what: 'ja' }, (w) => odpA.push(w));
  assert.equal(odpA[4].ok, true, 'spluczOkno z odpinaj: true czyści kubełek okna');

  // Po wyczerpaniu kubełka i odczekaniu okna czasu kubełek odnawia się:
  for (let i = 0; i < 3; i++) await g.obsluzWiadomosc(oA, { jaskinia: 1, type: 'read', id: 10 + i, what: 'ja' }, (w) => odpA.push(w));
  assert.equal(odpA[odpA.length - 1].ok, false);
  czas += 2001;
  await g.obsluzWiadomosc(oA, { jaskinia: 1, type: 'read', id: 20, what: 'ja' }, (w) => odpA.push(w));
  assert.equal(odpA[odpA.length - 1].ok, true);

  // Powódź 500 nieznanych typów z id i 500 wiadomości mowy w 0 ms nie zalewa strony (F6 / A3):
  const odpPowodz = [];
  for (let i = 0; i < 500; i++) {
    await g.obsluzWiadomosc(oB, { jaskinia: 1, type: 'nieznany_' + i, id: i }, (w) => odpPowodz.push(w));
    await g.obsluzWiadomosc(oB, { jaskinia: 1, type: 'event', text: 'spam ' + i });
  }
  assert.ok(odpPowodz.length <= 6, 'powódź nieznanych typów z id jest dławiona kubełkiem: ' + odpPowodz.length);
  assert.equal(mowy, 120, 'powódź mowy z okna jest przycięta do sufitu 120 / okno czasu');
});

test('GO6. międzytwarzowa synchronizacja siedliska/1 na żywo: Start (wolnoRuch: false) <-> strona gospodarza przez wspólny BroadcastChannel', async () => {
  const Kanal = tworzKanalyPamieci();
  let zapisyBazy = 0, poZapisieSiedliska = 0;
  const baza = new Map();
  const goscId = 'r'.repeat(26);
  const siedliskoId = 's'.repeat(26);

  const wspolneDrzwi = {
    czytajSciezke: async (_o, sciezka) => {
      if (sciezka.startsWith('/api/srodowisko/spis?')) return { rzeczy: [...baza.values()] };
      const id = new URL('https://j.test' + sciezka).searchParams.get('id');
      return { rzecz: baza.get(id) || null };
    },
    zapiszRuch: async (_o, cialo, opc) => {
      assert.equal(opc.zSiedliska, true);
      assert.notEqual(cialo.op, 'zly op!');
      assert.match(String(cialo.op || ''), /^[A-Za-z0-9_-]{8,80}$/, 'ciało ruchu z siedliska niesie poprawny znak op dla drzwi HTTP');
      zapisyBazy++;
      const wersja = zapisyBazy;
      baza.set(siedliskoId, { id: siedliskoId, rodzaj: 'siedlisko/1', odlozone: false, wersja, cechy: cialo.cechy });
      return { ok: true, skutek: 'polozone', rzecz: siedliskoId, wersja, numer: wersja };
    },
    ktoCzyta: () => ({ uczestnik: { imie: 'jozz', rola: 'wlasciciel' }, maKlucz: true }),
  };

  let zegar = 10_000;
  const startHost = utworzGospodarzaOkna({
    ...wspolneDrzwi,
    pokolenie: 3,
    czytania: ['ja', 'ustawienia', 'siedlisko'],
    wolnoRuch: false,
    wolnoSiedlisko: true,
    teraz: () => zegar,
    poZapisie: (_o, _d, info) => { if (info && info.zSiedliska) poZapisieSiedliska++; },
    opcjeSiedliska: { Kanal, ustawTimer: () => 1, czyscTimer: () => {} },
  });
  const gospHost = utworzGospodarzaOkna({
    ...wspolneDrzwi,
    pokolenie: 3,
    teraz: () => zegar,
    opcjeSiedliska: { Kanal, ustawTimer: () => 1, czyscTimer: () => {} },
  });

  const oknoStart = { id: 'okno-1', nazwa: 'Anvil', gosc: { id: goscId, nazwa: 'Anvil', umowa: 'okno/3' } };
  const oknoGosp = { id: 'okno-1', nazwa: 'Anvil', gosc: { id: goscId, nazwa: 'Anvil', umowa: 'okno/3' } };
  const doStartu = [], doGosp = [];
  startHost.podlaczOkno(oknoStart, (w) => doStartu.push(w));
  gospHost.podlaczOkno(oknoGosp, (w) => doGosp.push(w));

  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'move', id: 'm1', move: { co: 'poloz', rodzaj: 'notatka/1', cechy: {} } }, (w) => doStartu.push(w));
  assert.equal(doStartu[0].ok, false);
  assert.match(doStartu[0].error, /nie wykonuje ogólnych ruchów/);

  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'save_state', id: 's1', op: 'zly op!', stan: { bryly: 3 }, akt_swiata: 1 }, (w) => doStartu.push(w));
  assert.equal(doStartu[1].ok, true);
  assert.equal(zapisyBazy, 1);
  assert.equal(poZapisieSiedliska, 1, 'poZapisie wywołane przy zapisie bezpośrednim');
  assert.equal(doGosp[0].type, 'load_state');
  assert.deepEqual(doGosp[0].stan, { bryly: 3 });

  zegar += 5000;
  await gospHost.obsluzWiadomosc(oknoGosp, { jaskinia: 1, type: 'emit_event', id: 'e1', event: { rzut: 'kostka' } }, (w) => doGosp.push(w));
  assert.ok(doGosp.some((x) => x.type === 'result' && x.id === 'e1' && x.ok === true));

  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'save_state', id: 's2', stan: { bryly: 4 }, akt_swiata: 2 }, (w) => doStartu.push(w));
  assert.equal(zapisyBazy, 1, 'dławik trzyma zapis w pamięci: 0 nowych zapisów w bazie');
  assert.equal(poZapisieSiedliska, 1, 'odroczony zapis w dławiku nie woła poZapisie przedwcześnie');
  assert.ok(doStartu.some((x) => x.type === 'world_event' && x.event.rzut === 'kostka'));
  assert.ok(doGosp.some((x) => x.type === 'load_state' && x.stan && x.stan.bryly === 4));

  await startHost.spluczOkno('okno-1', { odpinaj: true });
  assert.equal(zapisyBazy, 2);
  assert.equal(baza.get(siedliskoId).cechy.akt_swiata, 2);
});

test('GO7. granica zapisu z okna (move) oraz odporność na wyjątki w poZapisie, ktoCzyta i martwym rodzeństwie (B1–B4)', async () => {
  let maKlucz = false, rzucKtoCzyta = false, rzucPoZapisie = false;
  const ciala = [], zapisyInfo = [];
  const goscId = 'k'.repeat(26);
  const rzeczId = 'z'.repeat(26);

  const g = utworzGospodarzaOkna({
    pokolenie: 3,
    wolnoRuch: true,
    ktoCzyta: () => {
      if (rzucKtoCzyta) throw new Error('awaria ktoCzyta');
      return { uczestnik: maKlucz ? { imie: 'jozz' } : null, maKlucz };
    },
    zapiszRuch: async (_o, cialo, opc) => {
      ciala.push({ cialo, opc });
      return { ok: true, skutek: 'polozone', rzecz: rzeczId, wersja: 3, numer: 3, powtorzone: true };
    },
    poZapisie: (_o, wynik, info) => {
      zapisyInfo.push({ wynik, info });
      if (rzucPoZapisie) throw new Error('boom po zapisie');
    },
    opcjeSiedliska: { Kanal: null },
  });

  const okno2 = { id: 'o2', gosc: { id: goscId, nazwa: 'W2', umowa: 'okno/2' } };
  const okno3 = { id: 'o3', gosc: { id: goscId, nazwa: 'W3', umowa: 'okno/3' } };

  // M07: umowa okno/2 nie pisze przez move
  let odp = [];
  maKlucz = true;
  await g.obsluzWiadomosc(okno2, { jaskinia: 1, type: 'move', id: 1, move: { co: 'poloz', rodzaj: 'notatka/1', cechy: {} } }, (w) => odp.push(w));
  assert.equal(odp[0].ok, false);
  assert.match(odp[0].error, /okno\/3/);

  // M06: brak klucza uczestnika odmawia move
  maKlucz = false;
  odp = [];
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'move', id: 2, move: { co: 'poloz', rodzaj: 'notatka/1', cechy: {} } }, (w) => odp.push(w));
  assert.equal(odp[0].ok, false);
  assert.match(odp[0].error, /Wejdź/);

  // M08: rozstrzygnij/kopiuj niedozwolone z okna
  maKlucz = true;
  odp = [];
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'move', id: 3, move: { co: 'rozstrzygnij', rzecz: rzeczId } }, (w) => odp.push(w));
  assert.equal(odp[0].ok, false);

  // M09, M10, M11, M52, M53, M54, M60 + B1 (rzucające poZapisie nie wysyła drugiej odpowiedzi!):
  rzucPoZapisie = true;
  odp = [];
  await g.obsluzWiadomosc(okno3, {
    jaskinia: 1,
    type: 'move',
    id: 4,
    op: 'zly op ze spacjami!',
    move: { co: 'cofnij', rzecz: rzeczId, wersja: 2, do: 5, powod: 'powrót' },
  }, (w) => odp.push(w));
  assert.equal(odp.length, 1, 'rzucające poZapisie nie może wysłać drugiej odpowiedzi pod tym samym id (B1)');
  assert.equal(odp[0].ok, true);
  assert.equal(odp[0].data.rzecz, rzeczId);
  assert.equal(odp[0].data.powtorzone, true);
  assert.equal(ciala[0].opc.zSiedliska, false);
  assert.notEqual(ciala[0].cialo.op, 'zly op ze spacjami!');
  assert.match(ciala[0].cialo.op, /^[A-Za-z0-9_-]{8,80}$/);
  assert.equal(ciala[0].cialo.do, 5);
  assert.equal(zapisyInfo.length, 1);
  assert.equal(zapisyInfo[0].info.zSiedliska, false);
  rzucPoZapisie = false;

  // B2 i B2b: wyjątek w ktoCzyta kończy się jedną odpowiedzią ok: false bez wycieku wyjątku
  rzucKtoCzyta = true;
  odp = [];
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'move', id: 5, move: { co: 'poloz' } }, (w) => odp.push(w));
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'save_state', id: 6, stan: { a: 1 } }, (w) => odp.push(w));
  assert.deepEqual(odp.map((x) => x.ok), [false, false]);
  rzucKtoCzyta = false;

  // B3 i B4: martwe rodzeństwo rzucające w wyslij nie przerywa emit_event ani save_state
  const martwe = { id: 'martwe', gosc: { id: goscId, nazwa: 'W3', umowa: 'okno/3' } };
  g.podlaczOkno(martwe, () => { throw new Error('zamknięta ramka'); });
  odp = [];
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'emit_event', id: 7, event: { ping: 1 } }, (w) => odp.push(w));
  await g.obsluzWiadomosc(okno3, { jaskinia: 1, type: 'save_state', id: 8, stan: { k: 2 }, pilne: true }, (w) => odp.push(w));
  assert.deepEqual(odp.map((x) => x.ok), [true, true]);
});


test('GO8. eksport Blob z okna/2 trafia do gospodarza bez klucza właściciela; nazwa jest oczyszczana', async () => {
  const przyjete = [];
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    wolnoRuch: false,
    ktoCzyta: () => { throw new Error('eksport nie może pytać o klucz'); },
    naEksportPliku: (okno, plik) => { przyjete.push({ id: okno.id, ...plik }); return { ok: true }; },
  });
  const okno = { id: 'eksport-1', gosc: { id: 'g'.repeat(26), nazwa: 'Warsztat', umowa: 'okno/2' } };
  const blob = new Blob(['obraz'], { type: 'image/png' });
  const odpowiedzi = [];

  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id: 1, nazwa: '../render.png', blob }, (w) => odpowiedzi.push(w));

  assert.equal(odpowiedzi.length, 1);
  assert.equal(odpowiedzi[0].ok, true);
  assert.deepEqual(odpowiedzi[0].data, { nazwa: 'render.png', typ: 'image/png', rozmiar: blob.size });
  assert.equal(przyjete.length, 1);
  assert.equal(przyjete[0].blob, blob);
  assert.equal(przyjete[0].id, 'eksport-1');
});

test('GO9. eksport odmawia obcym oknom, pokoleniu 1, aktywnym plikom i przekroczeniu rozmiaru', async () => {
  const przyjete = [];
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    limitEksportu: 4,
    naEksportPliku: (_o, plik) => { przyjete.push(plik); return { ok: true }; },
  });
  const okno = { id: 'eksport-2', gosc: { id: 'h'.repeat(26), nazwa: 'Warsztat', umowa: 'okno/2' } };
  const wyslij = async (nadawca, wiadomosc, numer) => {
    const odp = [];
    await g.obsluzWiadomosc(nadawca, { jaskinia: 1, type: 'export_file', id: numer, ...wiadomosc }, (w) => odp.push(w));
    return odp[0];
  };

  assert.equal((await wyslij(okno, { nazwa: 'duzy.png', blob: new Blob(['12345'], { type: 'image/png' }) }, 1)).ok, false);
  assert.equal((await wyslij(okno, { nazwa: 'strona.txt', blob: new Blob(['<script>'], { type: 'text/html' }) }, 2)).ok, false);
  assert.equal((await wyslij(okno, { nazwa: 'program.js', blob: new Blob(['x'], { type: 'application/octet-stream' }) }, 3)).ok, false);
  assert.equal((await wyslij({ id: 'bez-goscia', gosc: null }, { nazwa: 'obraz.png', blob: new Blob(['x']) }, 4)).ok, false);

  const g1 = utworzGospodarzaOkna({ pokolenie: 1, naEksportPliku: (_o, p) => { przyjete.push(p); return { ok: true }; } });
  const odpowiedzi = [];
  await g1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id: 5, nazwa: 'obraz.png', blob: new Blob(['x']) }, (w) => odpowiedzi.push(w));

  assert.equal(odpowiedzi[0].ok, false);
  assert.equal(przyjete.length, 0);
});

test('GO10. eksport podlega limitowi zapytań i jawnie odmawia po błędzie odbiornika', async () => {
  let przyjecia = 0;
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    limitPytan: { ile: 1, oknoMs: 60_000 },
    naEksportPliku: () => { przyjecia++; return { ok: true }; },
  });
  const okno = { id: 'eksport-3', gosc: { id: 'i'.repeat(26), nazwa: 'Warsztat', umowa: 'okno/2' } };
  const blob = new Blob(['x'], { type: 'application/octet-stream' });
  const odpowiedzi = [];
  for (const id of [1, 2]) {
    await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id, nazwa: 'plik.bin', blob }, (w) => odpowiedzi.push(w));
  }
  assert.deepEqual(odpowiedzi.map((w) => w.ok), [true, false]);
  assert.equal(przyjecia, 1);

  const gBlad = utworzGospodarzaOkna({ pokolenie: 2, naEksportPliku: () => { throw new Error('odbiornik nie działa'); } });
  const blad = [];
  await gBlad.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id: 3, nazwa: 'plik.bin', blob }, (w) => blad.push(w));
  assert.equal(blad.length, 1);
  assert.equal(blad[0].ok, false);
  assert.match(blad[0].error, /odbiornik nie działa/);
});


test('GO11. nazwa eksportu nie może obejść kontroli przez kropki końcowe, nazwy urządzeń ani znaki kierunku', async () => {
  const przyjete = [];
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    naEksportPliku: (_o, plik) => { przyjete.push(plik); return { ok: true }; },
  });
  const okno = { id: 'eksport-4', gosc: { id: 'j'.repeat(26), nazwa: 'Warsztat', umowa: 'okno/2' } };
  const blob = new Blob(['x'], { type: 'application/octet-stream' });
  const wyslij = async (nazwa, id) => {
    const odp = [];
    await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'export_file', id, nazwa, blob }, (w) => odp.push(w));
    return odp[0];
  };

  for (const [id, nazwa] of [
    [1, 'invoice.exe.'],
    [2, 'report.html '],
    [3, 'preview.svgz'],
    [4, 'CON.txt'],
    [5, 'NUL'],
    [6, 'setup.msi...'],
    [7, 'payload.png:launch.exe'],
  ]) {
    const wynik = await wyslij(nazwa, id);
    assert.equal(wynik.ok, false, 'odmowa dla nazwy: ' + nazwa);
  }

  const rlo = String.fromCodePoint(0x202e);
  const bezpieczna = await wyslij('folder' + String.fromCharCode(92) + 'portrait' + rlo + 'final.png', 8);
  assert.equal(bezpieczna.ok, true);
  assert.equal(bezpieczna.data.nazwa, 'portraitfinal.png');
  assert.equal(przyjete.length, 1);
});


test('GO12. gospodarz ogłasza organowi jawnie zdolności konkretnej twarzy', () => {
  const g = utworzGospodarzaOkna({ pokolenie: 2, umie: ['look', 'export_file'] });
  const okno = { id: 'eksport-5', gosc: { id: 'k'.repeat(26), nazwa: 'Warsztat', umowa: 'okno/2' } };
  assert.deepEqual(g.powitaj(okno), {
    jaskinia: 1,
    type: 'hi',
    v: 2,
    umowy: ['okno/2'],
    umie: ['look', 'export_file'],
  });
});
