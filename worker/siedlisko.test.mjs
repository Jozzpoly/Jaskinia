// Sprawdziany siedliska świata (30 XI 2026, tor 2: warstwa trwała 2A + lokalny przekaz 2B dla jednego urządzenia).
// Sprawdzają kształt siedlisko/1, strażnika rozmiaru stanu (64 KB vs plik/1), strażnika monotoniczności akt_swiata
// (uśpiona karta nie nadpisuje nowszego stanu, a cofnij i wroc-do-punktu działają), forka siedliska jednym gestem
// (co: kopiuj z pochodzenie/1 i powrotem domyslny), prawa obszarów i gospodarzy oraz most public/siedlisko-most.mjs
// (dławik budżetu zapisów 60s -> 120s -> 300s, spłukanie przy zamknięciu okna i żywy przekaz między oknami przez
// pamięć karty i BroadcastChannel).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko, NAJWIEKSZY_STAN_SIEDLISKA } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { utworzMostSiedliska } from '../public/siedlisko-most.mjs';

let n = 0;
const op = () => 'siedlisko-' + String(++n).padStart(6, '0');

async function swiat() {
  let t = Date.UTC(2026, 10, 30, 23, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  const R = (kto, c, o) => s.ruch(kto, { op: op(), ...c }, o);
  const kod = ok(await s.kod('jozz', '<!doctype html><title>Anvil</title><script>console.log(1)</script>', { op: op() })).zapis;
  const gosc = ok(await R('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Anvil 3D', opis: 'Piaskownica fizyki.', kod, umowa: 'okno/3' } })).rzecz;
  return { r, s, ok, R, gosc, nowe: r.meta('obszar_nowe'), glowny: r.meta('obszar_glowny') };
}

test('SD1. kształt siedlisko/1 jest zasiany i jest kształtem rdzenia (zmienia go tylko właściciel)', async () => {
  const { s, R } = await swiat();
  const k = s.ksztaltDla('siedlisko/1');
  assert.ok(k, 'kształt siedlisko/1 istnieje po zasiewie');
  assert.equal(k.tytul, 'nazwa');
  assert.equal(k.cechy.gosc.rodzaj, 'gosc');
  const idK = s.ksztalty().get('siedlisko/1').id;
  const w = s.rzecz(idK).wersja;
  const proba = await R('agent-a', { co: 'poloz', rzecz: idK, wersja: w, rodzaj: 'ksztalt/1', cechy: { ...k, opis: 'Zmieniony przez agenta' } });
  assert.equal(proba.skutek, 'propozycja');
  assert.equal(proba.kto_przyjmuje, 'wlasciciel');
  assert.match(proba.powod, /kształt rodzaju siedlisko\/1 zmienia tylko właściciel/);
});

test('SD2. zapis i odczyt siedliska: mały stan JSON wprost w rzeczy, duży powyżej 64 KB odrzucony ze wskazaniem na plik/1', async () => {
  const { s, ok, R, gosc } = await swiat();
  const bryly = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, x: i * 2, y: 10, z: -5, grawitacja: false }));
  const zapis = ok(await R('jozz', {
    co: 'poloz',
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Wieża z siostrzenicą', gosc, stan: { grawitacja: 0, bryly }, akt_swiata: 1, opis: '40 brył bez grawitacji.' },
  }));
  const rz = s.rzecz(zapis.rzecz);
  assert.equal(rz.cechy.nazwa, 'Wieża z siostrzenicą');
  assert.equal(rz.cechy.stan.bryly.length, 40);
  assert.equal(rz.cechy.akt_swiata, 1);

  const zaDuzy = 'x'.repeat(NAJWIEKSZY_STAN_SIEDLISKA + 10);
  const odrz = await R('jozz', {
    co: 'poloz',
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Za duże inline', gosc, stan: { dane: zaDuzy } },
  });
  assert.equal(odrz.status, 422);
  assert.match(odrz.blad, /plik\/1/);

  // Duży stan przez plik/1 przechodzi czysto
  const bajty = new TextEncoder().encode(JSON.stringify({ duzaScena: 'y'.repeat(80000) }));
  const zb = ok(await s.bajty('jozz', bajty, { op: op() }));
  const pl = ok(await R('jozz', { co: 'poloz', rodzaj: 'plik/1', cechy: { nazwa: 'scena.bin', typ: 'application/octet-stream', rozmiar: bajty.length, tresc: zb.zapis } }));
  const zPlikiem = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Skan z drona', gosc, plik: pl.rzecz, akt_swiata: 2 } }));
  assert.equal(s.rzecz(zPlikiem.rzecz).cechy.plik, pl.rzecz);
});

test('SD3. strażnik monotoniczności akt_swiata: uśpiona karta z mniejszym akt_swiata dostaje 409, a cofnij i wroc-do-punktu działają', async () => {
  const { s, ok, R, gosc } = await swiat();
  const s1 = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira i Mirek', gosc, stan: { krok: 10 }, akt_swiata: 10 } }));
  const v10 = s1.wersja;
  const pkt = ok(await R('jozz', { co: 'poloz', rodzaj: 'punkt/1', cechy: { nazwa: 'Przed wyprawą Miry', czego: s1.rzecz, wersja: v10 } })).rzecz;

  ok(await R('jozz', { co: 'poloz', rzecz: s1.rzecz, wersja: v10, rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira i Mirek', gosc, stan: { krok: 25 }, akt_swiata: 25 } }));

  // Uśpiona karta próbuje nadpisać stan starszym akt_swiata (12 < 25), nawet z wersja: "dowolna"
  const stare = await R('jozz', { co: 'poloz', rzecz: s1.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira i Mirek', gosc, stan: { krok: 12 }, akt_swiata: 12 } });
  assert.equal(stare.status, 409);
  assert.match(stare.blad, /nowszy stan/);
  assert.equal(s.rzecz(s1.rzecz).cechy.akt_swiata, 25);

  // Niepoprawny akt_swiata (ujemny albo ułamkowy) daje 422
  for (const zly of [-1, 1.5, '10']) {
    const w = await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Zły akt', gosc, akt_swiata: zly } });
    assert.equal(w.status, 422);
  }

  // Świadomy powrót przez wroc-do-punktu albo cofnij przywraca dawny stan z akt_swiata: 10
  const wroc = ok(await R('jozz', { co: 'wroc-do-punktu', punkt: pkt }));
  assert.equal(wroc.skutek, 'cofniete');
  assert.equal(s.rzecz(s1.rzecz).cechy.akt_swiata, 10);
});

test('SD4. fork siedliska o 180 stopni (co: kopiuj): kopia niesie pochodzenie/1, można ją zmieniać osobno i wrócić do źródła (co: domyslny)', async () => {
  const { s, ok, R, gosc, nowe } = await swiat();
  const bazowe = ok(await R('jozz', {
    co: 'poloz',
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Podwórko z rampami', gosc, stan: { rampy: 5, auta: 3 }, akt_swiata: 1 },
  })).rzecz;

  // Agent (albo ziomek) robi forka siedliska jednym gestem kopiuj
  const fork = ok(await R('agent-a', {
    co: 'kopiuj',
    rzecz: bazowe,
    nazwa: 'Podwórko Ziomka — bez grawitacji',
    obszar: nowe,
    zmien: { stan: { rampy: 12, auta: 6, grawitacja: 0 }, akt_swiata: 2 },
  }));
  assert.equal(fork.skutek, 'skopiowane');
  const rzFork = s.rzecz(fork.rzecz);
  assert.equal(rzFork.cechy.stan.rampy, 12);
  assert.equal(s.rzecz(bazowe).cechy.stan.rampy, 5, 'oryginalne siedlisko nietknięte');

  const poch = s.pochodzenieDla(fork.rzecz, 'agent-a');
  assert.equal(poch.z, bazowe);
  assert.equal(poch.nowsze, false);

  // Gdy bazowe siedlisko pójdzie naprzód, fork widzi znak nowsze: true i może wrócić ruchem domyslny
  ok(await R('jozz', {
    co: 'poloz',
    rzecz: bazowe,
    wersja: s.rzecz(bazowe).wersja,
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Podwórko z rampami', gosc, stan: { rampy: 8, auta: 4 }, akt_swiata: 3 },
  }));
  assert.equal(s.pochodzenieDla(fork.rzecz, 'agent-a').nowsze, true);
  const powrot = ok(await R('agent-a', { co: 'domyslny', rzecz: fork.rzecz }));
  assert.equal(powrot.skutek, 'domyslny-ze-zrodla');
  assert.equal(s.rzecz(fork.rzecz).cechy.stan.rampy, 8);
  assert.equal(s.rzecz(fork.rzecz).cechy.nazwa, 'Podwórko Ziomka — bez grawitacji');
});

test('SD5. ruch z okna (okno/3) i cecha gospodarze: świat zapisuje siedlisko w Nowe, a w zamkniętym obszarze działa granica', async () => {
  const { s, ok, R, gosc, nowe } = await swiat();
  const zamk = ok(await R('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skarbiec', ile_wolno: 'nic' } })).rzecz;
  const zOkna = await R('agent-a', {
    co: 'poloz',
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Zapis z gry', gosc, stan: { punkty: 42 }, akt_swiata: 1 },
    obszar: nowe,
  }, { gosc });
  assert.equal(zOkna.skutek, 'polozone');
  assert.equal(s.rzecz(zOkna.rzecz).utworzyl, 'gosc-' + gosc);

  const wZamknietym = await R('agent-a', {
    co: 'poloz',
    rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'W skarbcu', gosc, stan: { punkty: 99 }, akt_swiata: 1 },
    obszar: zamk,
  }, { gosc });
  assert.equal(wZamknietym.status, 403);
});

test('SD6. most siedliska: dławik budżetu zapisów (60s -> 120s -> 300s), natychmiastowy przekaz między oknami i spłukanie przy zamknięciu okna', async () => {
  let zegar = 1_000_000;
  const timery = new Map();
  let nrT = 0;
  const zapisyBazy = [];

  // Symulacja BroadcastChannel między dwiema kartami przeglądarki
  const kanaly = new Map();
  class FakeBroadcastChannel {
    constructor(nazwa) {
      this.nazwa = nazwa;
      this.onmessage = null;
      if (!kanaly.has(nazwa)) kanaly.set(nazwa, new Set());
      kanaly.get(nazwa).add(this);
    }
    postMessage(dane) {
      for (const ch of kanaly.get(this.nazwa) || []) {
        if (ch !== this && typeof ch.onmessage === 'function') ch.onmessage({ data: structuredClone(dane) });
      }
    }
    close() { kanaly.get(this.nazwa)?.delete(this); }
  }

  const stworzMost = () => utworzMostSiedliska({
    teraz: () => zegar,
    ustawTimer: (fn, ms) => { const id = ++nrT; timery.set(id, { fn, kiedy: zegar + ms }); return id; },
    czyscTimer: (id) => timery.delete(id),
    Kanal: FakeBroadcastChannel,
    odstepyMs: [60000, 120000, 300000],
    maxZapisowOkna: 5,
    zapiszRuch: async (okno, ruch) => {
      zapisyBazy.push({ okno: okno.id, ruch: structuredClone(ruch), kiedy: zegar });
      return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: zapisyBazy.length };
    },
    czytajSpis: async () => ({
      rzeczy: zapisyBazy.length
        ? [{ id: 'siedlisko00000000000000001', rodzaj: 'siedlisko/1', wersja: zapisyBazy.length, cechy: zapisyBazy[zapisyBazy.length - 1].ruch.cechy }]
        : [],
    }),
  });

  const mostKarta1 = stworzMost();
  const mostKarta2 = stworzMost();

  const odebraneA = [], odebraneB = [], odebraneKarta2 = [];
  const goscObj = { id: 'gosc0000000000000000000001', nazwa: 'Live LLM NPC', umowa: 'okno/3' };
  const oknoA = { id: 'okno-1', nazwa: 'Mira A', rola: 'A', gosc: goscObj };
  const oknoB = { id: 'okno-2', nazwa: 'Mira B', rola: 'B', gosc: goscObj };
  const oknoKarta2 = { id: 'okno-k2', nazwa: 'Mira Karta 2', gosc: goscObj };

  mostKarta1.podlaczOkno(oknoA, (w) => odebraneA.push(w));
  mostKarta1.podlaczOkno(oknoB, (w) => odebraneB.push(w));
  mostKarta2.podlaczOkno(oknoKarta2, (w) => odebraneKarta2.push(w));

  // 1. Zdarzenie na żywo (emit_event): dociera od razu do okna B w tej samej karcie i do okna w Karcie 2 (0 zapisów bazy, brak echa do A)
  const evRes = mostKarta1.nadajZdarzenie(oknoA, { event: { kto: 'Mira', idzie: 'w lewo', x: 14 } });
  assert.equal(evRes.ok, true);
  assert.equal(odebraneA.length, 0, 'nadawca nie dostaje własnego echa');
  assert.equal(odebraneB.length, 1);
  assert.deepEqual(odebraneB[0].event, { kto: 'Mira', idzie: 'w lewo', x: 14 });
  assert.equal(odebraneKarta2.length, 1);
  assert.deepEqual(odebraneKarta2[0].event, { kto: 'Mira', idzie: 'w lewo', x: 14 });
  assert.equal(zapisyBazy.length, 0, 'emit_event kosztuje 0 zapisów bazy');

  // 2. Pierwszy save_state zapisuje się w bazie od razu, a oba bliźniacze okna dostają load_state
  const s1 = await mostKarta1.zapiszStan(oknoA, { nazwa: 'Dom Miry', stan: { miraX: 14 }, akt_swiata: 1 });
  assert.equal(s1.ok, true);
  assert.equal(s1.data.odroczone, false);
  assert.equal(zapisyBazy.length, 1);
  assert.equal(odebraneB.filter((x) => x.type === 'load_state').length, 1);
  assert.equal(odebraneKarta2.filter((x) => x.type === 'load_state').length, 1);

  // 3. Kolejne dwa save_state w ciągu 10 sekund są odroczone dla bazy (dławik 60 s), ale okna widzą stan od razu!
  zegar += 5000;
  const s2 = await mostKarta1.zapiszStan(oknoA, { nazwa: 'Dom Miry', stan: { miraX: 20 }, akt_swiata: 2 });
  assert.equal(s2.data.odroczone, true);
  zegar += 5000;
  const s3 = await mostKarta1.zapiszStan(oknoA, { nazwa: 'Dom Miry', stan: { miraX: 35 }, akt_swiata: 3 });
  assert.equal(s3.data.odroczone, true);
  assert.equal(zapisyBazy.length, 1, 'dławik wstrzymał zapisy do bazy');
  assert.equal(odebraneB.filter((x) => x.type === 'load_state').pop().stan.miraX, 35, 'bliźniacze okno ma już najnowszy stan 35');

  // 4. Próba cofnięcia akt_swiata w tym samym oknie (2 < 3) odbija się od razu
  const cof = await mostKarta1.zapiszStan(oknoA, { nazwa: 'Dom Miry', stan: { miraX: 10 }, akt_swiata: 2 });
  assert.equal(cof.ok, false);
  assert.match(cof.error, /nowszy akt_swiata/);

  // 5. Zamknięcie okna A (spluczOkno) natychmiast spłukuje oczekujący stan (miraX: 35, akt_swiata: 3) do bazy, więc nic nie paruje!
  await mostKarta1.spluczOkno(oknoA.id, { odpinaj: true });
  assert.equal(zapisyBazy.length, 2, 'zamknięcie okna spłukało oczekujący stan do bazy');
  assert.equal(zapisyBazy[1].ruch.cechy.stan.miraX, 35);
  assert.equal(zapisyBazy[1].ruch.cechy.akt_swiata, 3);

  // 6. Nowo otwarte okno czyta siedlisko i dostaje stan miraX: 35
  const odczyt = await mostKarta2.czytajSiedlisko(oknoKarta2, {});
  assert.equal(odczyt.siedlisko.cechy.stan.miraX, 35);
});
