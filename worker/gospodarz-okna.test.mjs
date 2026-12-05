// Sprawdziany wspólnego gospodarza umowy okna (public/gospodarz-okna.mjs):
//   GO1: pokolenia umowy (1: tylko słucha, 2: okno/2 czytanie, 3: okno/2 + okno/3) i zwykły adres zagraj bez gościa (v: 1);
//   GO2: jawne odmowy od razu (bez wiszenia na timeoucie) dla czytania, move, save_state, emit_event i nieznanego typu z id;
//   GO3: mowa świata (state, signals, event, flag) z cięciem ogromnego tekstu przed wyrażeniem regularnym;
//   GO4: czytanie pokręteł (ustawienia): deduplikacja Set, cięcie przed regexem, zachowanie domyślnego dla gościa (szew #123);
//   GO5: kubełek zapytań na okno (limitPytan, jak 20 / 2 s na Starcie);
//   GO6: międzytwarzowa synchronizacja siedliska/1 na żywo między stroną gospodarza (/srodowisko/) a Startem (/start/, wolnoRuch: false, wolnoSiedlisko: true)!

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

test('GO1. powitanie (hi) zależy od pokolenia twarzy i od tego, czy okno ma rzecz gościa', () => {
  const g1 = utworzGospodarzaOkna({ pokolenie: 1 });
  const g2 = utworzGospodarzaOkna({ pokolenie: 2, umie: ['look'] });
  const g3Start = utworzGospodarzaOkna({ pokolenie: 3, tylkoSluchajBezGoscia: true, umie: ['look'] });

  const zGosciem = { id: 'okno-1', gosc: { id: 'a'.repeat(26), nazwa: 'Świat', umowa: 'okno/3' } };
  const bezGoscia = { id: 'okno-2', gosc: null };

  assert.deepEqual(g1.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 1 });
  assert.deepEqual(g2.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 2, umowy: ['okno/2'], umie: ['look'] });
  assert.deepEqual(g3Start.powitaj(zGosciem), { jaskinia: 1, type: 'hi', v: 2, umowy: ['okno/2', 'okno/3'], umie: ['look'] });
  assert.deepEqual(g3Start.powitaj(bezGoscia), { jaskinia: 1, type: 'hi', v: 1 }, 'zwykły adres zagraj bez rzeczy gościa na Starcie dostaje v: 1');
});

test('GO2. jawna odmowa od razu dla wyłączonych czasowników (brak cichego wiszenia do timeoutu)', async () => {
  const gStartKrok1 = utworzGospodarzaOkna({
    pokolenie: 2,
    czytania: ['ja', 'ustawienia'],
    wolnoRuch: false,
    wolnoSiedlisko: false,
    tylkoSluchajBezGoscia: true,
    ktoCzyta: () => ({ uczestnik: { imie: 'jozz', rola: 'wlasciciel' }, maKlucz: true }),
    czytajSciezke: async () => ({ wartosci: {}, akt: 1, format: 'ustawienia-1' }),
  });

  const okno = { id: 'okno-1', gosc: { id: 'b'.repeat(26), nazwa: 'JV', umowa: 'okno/3' } };
  const odebrane = [];
  const wyslij = (w) => odebrane.push(w);

  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 1, what: 'ja' }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 2, what: 'spis' }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'read', id: 3, what: 'siedlisko' }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'save_state', id: 4, stan: { x: 1 }, akt_swiata: 1 }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'emit_event', id: 5, event: { k: 1 } }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'move', id: 6, move: { co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'x', tekst: 'y' } } }, wyslij);
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'przyszle_zapytanie', id: 7 }, wyslij);
  // Wiadomość bez id spoza umowy jest pomijana po cichu:
  await gStartKrok1.obsluzWiadomosc(okno, { jaskinia: 1, type: 'telemetria_tla' }, wyslij);

  assert.equal(odebrane.length, 7);
  assert.equal(odebrane[0].ok, true);
  assert.equal(odebrane[0].data.pisze, false, 'na Starcie z wolnoRuch: false read ja uczciwie mówi pisze: false');
  for (let i = 1; i < 7; i++) {
    assert.equal(odebrane[i].id, i + 1);
    assert.equal(odebrane[i].ok, false, 'każda wyłączona operacja z id dostaje natychmiast ok: false');
    assert.equal(typeof odebrane[i].error, 'string');
  }
});

test('GO3. mowa świata tnie ogromny tekst przed składaniem białych znaków i normalizuje poziomy zdarzeń', async () => {
  const mowy = [];
  const g = utworzGospodarzaOkna({ pokolenie: 1, naMowe: (_o, w) => mowy.push(w) });
  const okno = { id: 'okno-mowa', gosc: null };

  // 2 MB białych znaków i tekstu nie może trzymać wątku w regexie:
  const wielki = '   start\n\t  środek   ' + 'x'.repeat(2_000_000);
  const t0 = Date.now();
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'state', text: wielki });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'event', text: '  uwaga z JV  ', level: 'uwaga' });
  await g.obsluzWiadomosc(okno, { jaskinia: 1, type: 'flag', label: '  punkt kontrolny  ' });
  const ms = Date.now() - t0;

  assert.ok(ms < 200, 'cięcie 2 MB tekstu trwa ułamek sekundy: ' + ms + ' ms');
  assert.equal(mowy.length, 3);
  assert.equal(mowy[0].tekst.length, 240);
  assert.ok(mowy[0].tekst.startsWith('start środek xxx'));
  assert.deepEqual(mowy[1], { type: 'event', tekst: 'uwaga z JV', poziom: 'warn' });
  assert.deepEqual(mowy[2], { type: 'flag', tekst: 'punkt kontrolny', poziom: 'flag' });
  assert.equal(bezpiecznyTekstMowy(null), '');
});

test('GO4. czytanie ustawień: deduplikacja Set, odrzucenie za długich nazw przed regexem i zachowanie domyslneDla gościa', async () => {
  const sciezki = [], zgloszone = [];
  const goscId = 'g'.repeat(26);
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    czytania: ['ustawienia'],
    czytajSciezke: async (_o, s) => { sciezki.push(s); return { wartosci: { 'swiat.ziarno': { wartosc: 7 } }, akt: 12, format: 'ustawienia-1' }; },
    naUstawienia: (_o, info) => zgloszone.push(info),
  });
  const okno = { id: 'okno-u', gosc: { id: goscId, nazwa: 'ReflexBrain', umowa: 'okno/2' }, domyslneDla: goscId };
  const odp = [];

  await g.obsluzWiadomosc(okno, {
    jaskinia: 1,
    type: 'read',
    id: 10,
    what: 'ustawienia',
    nazwy: ['swiat.ziarno', 'swiat.ziarno', 'z'.repeat(50_000), 'zle znaki!', 'swiat.widok'],
  }, (w) => odp.push(w));

  assert.equal(odp[0].ok, true);
  assert.equal(sciezki[0], `/api/srodowisko/ustawienia?nazwy=swiat.ziarno,swiat.widok&dla=${goscId}`);
  assert.deepEqual(zgloszone[0].nazwy, ['swiat.ziarno', 'swiat.widok']);
  assert.equal(zgloszone[0].dla, null, 'brak jawnego m.dla nie nadpisuje okno.dla null-em po stronie twarzy');
});

test('GO5. kubełek zapytań (limitPytan) dławi nadmiar zapytań z jednego okna, nie blokując drugiego', async () => {
  let czas = 1000;
  const g = utworzGospodarzaOkna({
    pokolenie: 2,
    czytania: ['ja'],
    limitPytan: { ile: 3, oknoMs: 2000 },
    teraz: () => czas,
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

  czas += 2001;
  await g.obsluzWiadomosc(oA, { jaskinia: 1, type: 'read', id: 5, what: 'ja' }, (w) => odpA.push(w));
  assert.equal(odpA[4].ok, true, 'po upływie okna czasu kubełek odnawia się');
});

test('GO6. międzytwarzowa synchronizacja siedliska/1 na żywo: Start (wolnoRuch: false) <-> strona gospodarza przez wspólny BroadcastChannel', async () => {
  const Kanal = tworzKanalyPamieci();
  let zapisyBazy = 0;
  const baza = new Map();
  const goscId = 'r'.repeat(26);
  const siedliskoId = 's'.repeat(26);

  const wspolneDrzwi = {
    czytajSciezke: async (_o, sciezka) => {
      if (sciezka.startsWith('/api/srodowisko/spis?')) return { rzeczy: [...baza.values()] };
      const id = new URL('https://j.test' + sciezka).searchParams.get('id');
      return { rzecz: baza.get(id) || null };
    },
    zapiszRuch: async (_o, cialo) => {
      assert.match(String(cialo.op || ''), /^[A-Za-z0-9_-]{8,80}$/, 'ciało ruchu z siedliska niesie poprawny znak op dla drzwi HTTP');
      zapisyBazy++;
      const wersja = zapisyBazy;
      baza.set(siedliskoId, { id: siedliskoId, rodzaj: 'siedlisko/1', odlozone: false, wersja, cechy: cialo.cechy });
      return { ok: true, skutek: 'polozone', rzecz: siedliskoId, wersja, numer: wersja };
    },
    ktoCzyta: () => ({ uczestnik: { imie: 'jozz', rola: 'wlasciciel' }, maKlucz: true }),
  };

  let zegar = 10_000;
  // Twarz 1: Start (/start/) — ogólne move wyłączone, ale siedlisko/1 (read siedlisko, save_state, emit_event) włączone!
  const startHost = utworzGospodarzaOkna({
    ...wspolneDrzwi,
    pokolenie: 3,
    czytania: ['ja', 'ustawienia', 'siedlisko'],
    wolnoRuch: false,
    wolnoSiedlisko: true,
    teraz: () => zegar,
    opcjeSiedliska: { Kanal },
  });
  // Twarz 2: strona gospodarza (/srodowisko/) w drugiej karcie tej samej przeglądarki
  const gospHost = utworzGospodarzaOkna({
    ...wspolneDrzwi,
    pokolenie: 3,
    teraz: () => zegar,
    opcjeSiedliska: { Kanal },
  });

  // Oba okna mają nawet ten sam lokalny identyfikator 'okno-1' w swoich kartach!
  const oknoStart = { id: 'okno-1', nazwa: 'Anvil', gosc: { id: goscId, nazwa: 'Anvil', umowa: 'okno/3' } };
  const oknoGosp = { id: 'okno-1', nazwa: 'Anvil', gosc: { id: goscId, nazwa: 'Anvil', umowa: 'okno/3' } };
  const doStartu = [], doGosp = [];
  startHost.podlaczOkno(oknoStart, (w) => doStartu.push(w));
  gospHost.podlaczOkno(oknoGosp, (w) => doGosp.push(w));

  // 1. Na Starcie ogólny move jest odmówiony od razu, ale save_state wchodzi i od razu synchronizuje kartę gospodarza:
  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'move', id: 'm1', move: { co: 'poloz', rodzaj: 'notatka/1', cechy: {} } }, (w) => doStartu.push(w));
  assert.equal(doStartu[0].ok, false);

  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'save_state', id: 's1', stan: { bryly: 3 }, akt_swiata: 1 }, (w) => doStartu.push(w));
  assert.equal(doStartu[1].ok, true);
  assert.equal(zapisyBazy, 1);
  assert.equal(doGosp.length, 1);
  assert.equal(doGosp[0].type, 'load_state');
  assert.deepEqual(doGosp[0].stan, { bryly: 3 });

  // 2. Zdarzenie z karty gospodarza (emit_event) i odroczony zapis w dławiku (0 zapisów w bazie!) wracają na żywo do okna na Starcie:
  zegar += 5000; // wewnątrz 60 s dławika
  await gospHost.obsluzWiadomosc(oknoGosp, { jaskinia: 1, type: 'emit_event', id: 'e1', event: { rzut: 'kostka' } }, (w) => doGosp.push(w));
  await startHost.obsluzWiadomosc(oknoStart, { jaskinia: 1, type: 'save_state', id: 's2', stan: { bryly: 4 }, akt_swiata: 2 }, (w) => doStartu.push(w));

  assert.equal(zapisyBazy, 1, 'dławik trzyma zapis w pamięci: 0 nowych zapisów w bazie');
  assert.ok(doStartu.some((x) => x.type === 'world_event' && x.event.rzut === 'kostka'), 'okno na Starcie odebrało zdarzenie z gospodarza');
  assert.ok(doGosp.some((x) => x.type === 'load_state' && x.stan && x.stan.bryly === 4), 'okno na gospodarzu odebrało odroczony stan ze Startu');

  // 3. Zamknięcie okna na Starcie spłukuje odroczony stan do Miejsca:
  await startHost.spluczOkno('okno-1', { odpinaj: true });
  assert.equal(zapisyBazy, 2, 'zamknięcie okna spłukało odroczony stan do Miejsca');
  assert.equal(baza.get(siedliskoId).cechy.akt_swiata, 2);
});
