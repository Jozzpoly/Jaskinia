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

// ---- Sprawdziany po niezależnym ataku drugiej linii (Fable, 1 XII 2026). Przyrządy ataku: wspólna pamięć,
// narzedzia/druga-linia-100/atak-siedlisko-2a*.mjs (w procesie, przez drzwi i w prawdziwej przeglądarce). ----

// Karty jednej przeglądarki: każda ma własny most, kanał niesie kopię danych do pozostałych kart.
function kartyPrzegladarki() {
  const kanaly = new Map();
  return class {
    constructor(nazwa) { this.nazwa = nazwa; this.onmessage = null; if (!kanaly.has(nazwa)) kanaly.set(nazwa, new Set()); kanaly.get(nazwa).add(this); }
    postMessage(dane) { for (const ch of kanaly.get(this.nazwa) || []) if (ch !== this && typeof ch.onmessage === 'function') ch.onmessage({ data: structuredClone(dane) }); }
    close() { kanaly.get(this.nazwa)?.delete(this); }
  };
}
const GOSC_PROBNY = { id: 'gosc0000000000000000000001', nazwa: 'Anvil', umowa: 'okno/3' };

test('SD7. dwie karty, w każdej okno o tym samym numerze (strona numeruje okna od okno-1 w każdej karcie): zdarzenie i stan dochodzą do bliźniaka, bez echa do nadawcy', async () => {
  const Kanal = kartyPrzegladarki();
  const zapisy = [];
  const most = () => utworzMostSiedliska({ Kanal, zapiszRuch: async (okno, ruch) => { zapisy.push(ruch); return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: zapisy.length }; }, czytajSpis: async () => ({ rzeczy: [] }) });
  const karta1 = most(), karta2 = most();
  const a = [], b = [], b2 = [];
  const oknoA = { id: 'okno-1', gosc: GOSC_PROBNY }, oknoB = { id: 'okno-1', gosc: GOSC_PROBNY }, oknoB2 = { id: 'okno-2', gosc: GOSC_PROBNY };
  karta1.podlaczOkno(oknoA, (w) => a.push(w));
  karta2.podlaczOkno(oknoB, (w) => b.push(w));
  karta2.podlaczOkno(oknoB2, (w) => b2.push(w));

  karta1.nadajZdarzenie(oknoA, { event: { bryla: 7 } });
  assert.equal(a.length, 0, 'nadawca nie dostaje echa');
  assert.deepEqual(b.map((w) => w.type), ['world_event'], 'bliźniak z tym samym numerem okna w drugiej karcie dostaje zdarzenie');
  assert.deepEqual(b2.map((w) => w.type), ['world_event'], 'drugie okno tego świata w drugiej karcie też, dokładnie raz');

  await karta1.zapiszStan(oknoA, { stan: { wieza: 40 }, akt_swiata: 1 });
  assert.equal(b.filter((w) => w.type === 'load_state').length, 1);
  assert.equal(b.find((w) => w.type === 'load_state').stan.wieza, 40);
  assert.equal(a.length, 0);

  // w drugą stronę: nadaje pierwsze okno karty 2
  karta2.nadajZdarzenie(oknoB, { event: { bryla: 8 } });
  assert.deepEqual(a.map((w) => w.type), ['world_event'], 'karta 1 słyszy kartę 2');
  assert.equal(b2.filter((w) => w.type === 'world_event').length, 2, 'okno obok nadawcy na tej samej stronie dostaje zdarzenie z pamięci karty');
  assert.equal(b.filter((w) => w.type === 'world_event').length, 1, 'nadawca w karcie 2 nie dostaje echa');
});

test('SD8. zapis odroczony przez dławik kończy się wiadomością state_saved: świat dowiaduje się, że drzwi odmówiły albo że stan wszedł', async () => {
  let zegar = 1_000_000, nrT = 0, proba = 0;
  const timery = new Map();
  const most = utworzMostSiedliska({
    teraz: () => zegar,
    ustawTimer: (fn, ms) => { const id = ++nrT; timery.set(id, { fn, kiedy: zegar + ms }); return id; },
    czyscTimer: (id) => timery.delete(id),
    Kanal: null,
    zapiszRuch: async () => (++proba === 2 ? { ok: false, status: 409, blad: 'siedlisko ma już nowszy stan' } : { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: proba }),
    czytajSpis: async () => ({ rzeczy: [] }),
  });
  const uplyw = async (ms) => { zegar += ms; for (const [id, t] of [...timery]) if (t.kiedy <= zegar) { timery.delete(id); t.fn(); } await new Promise((r) => setImmediate(r)); };
  const doOkna = [];
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, (w) => doOkna.push(w));

  assert.equal((await most.zapiszStan(okno, { stan: { krok: 1 }, akt_swiata: 1 })).data.odroczone, false);
  await uplyw(5000);
  assert.equal((await most.zapiszStan(okno, { stan: { krok: 2 }, akt_swiata: 2 })).data.odroczone, true);
  assert.equal(doOkna.length, 0, 'dopóki zapis czeka, okno nie dostaje nic');

  // dławik puszcza zapis, drzwi odmawiają: okno to słyszy
  await uplyw(60000);
  assert.equal(doOkna.length, 1);
  assert.deepEqual({ type: doOkna[0].type, ok: doOkna[0].ok, akt_swiata: doOkna[0].akt_swiata }, { type: 'state_saved', ok: false, akt_swiata: 2 });
  assert.match(doOkna[0].error, /nowszy stan/);

  // następny odroczony zapis wchodzi i świat też to słyszy
  await uplyw(5000);
  assert.equal((await most.zapiszStan(okno, { stan: { krok: 3 }, akt_swiata: 3 })).data.odroczone, true);
  await uplyw(60000);
  assert.equal(doOkna.length, 2);
  assert.deepEqual({ type: doOkna[1].type, ok: doOkna[1].ok, skutek: doOkna[1].skutek, akt_swiata: doOkna[1].akt_swiata }, { type: 'state_saved', ok: true, skutek: 'polozone', akt_swiata: 3 });

  // schowanie karty (spluczWszystkie) też mówi oknu, co się stało z oczekującym stanem
  await uplyw(5000);
  assert.equal((await most.zapiszStan(okno, { stan: { krok: 4 }, akt_swiata: 4 })).data.odroczone, true);
  await most.spluczWszystkie();
  assert.equal(doOkna.length, 3);
  assert.deepEqual({ type: doOkna[2].type, ok: doOkna[2].ok, akt_swiata: doOkna[2].akt_swiata }, { type: 'state_saved', ok: true, akt_swiata: 4 });
});

test('SD9. sieć pada przy zapisie: odpowiedź {ok: false} zamiast wyjątku, a nieudana próba nie zjada odstępu dławika', async () => {
  let zegar = 1_000_000, pada = true;
  const zapisy = [];
  const most = utworzMostSiedliska({
    teraz: () => zegar, ustawTimer: () => 1, czyscTimer: () => {}, Kanal: null,
    zapiszRuch: async (okno, ruch) => { if (pada) throw new TypeError('Failed to fetch'); zapisy.push(ruch); return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: 1 }; },
    czytajSpis: async () => ({ rzeczy: [] }),
  });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  const w1 = await most.zapiszStan(okno, { stan: { krok: 1 }, akt_swiata: 1 });
  assert.equal(w1.ok, false);
  assert.match(w1.error, /nie udało się połączyć/);
  pada = false;
  zegar += 1000;
  const w2 = await most.zapiszStan(okno, { stan: { krok: 1 }, akt_swiata: 1 });
  assert.equal(w2.ok, true);
  assert.equal(w2.data.odroczone, false, 'sekundę po nieudanej próbie zapis idzie od razu, nie czeka 60 s');
  assert.equal(zapisy.length, 1);
});

test('SD10. siedlisko z licznikiem akt_swiata nie przyjmuje zwykłego zapisu bez licznika: stary stan nie zdejmie strażnika', async () => {
  const { s, ok, R, gosc } = await swiat();
  const z = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira', gosc, stan: { krok: 25 }, akt_swiata: 25 } }));
  const bez = await R('jozz', { co: 'poloz', rzecz: z.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira', gosc, stan: { krok: 12 } } });
  assert.equal(bez.status, 409);
  assert.match(bez.blad, /bez akt_swiata/);
  assert.equal(s.rzecz(z.rzecz).cechy.stan.krok, 25);
  assert.equal(s.rzecz(z.rzecz).cechy.akt_swiata, 25);
  // po odbitym zapisie mniejszy licznik dalej nie wchodzi
  assert.equal((await R('jozz', { co: 'poloz', rzecz: z.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira', gosc, stan: { krok: 3 }, akt_swiata: 3 } })).status, 409);
  // siedlisko, które nigdy nie miało licznika, dalej zapisuje się bez niego
  const bezLicznika = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Bez licznika', gosc, stan: { a: 1 } } }));
  ok(await R('jozz', { co: 'poloz', rzecz: bezLicznika.rzecz, wersja: bezLicznika.wersja, rodzaj: 'siedlisko/1', cechy: { nazwa: 'Bez licznika', gosc, stan: { a: 2 } } }));
  assert.equal(s.rzecz(bezLicznika.rzecz).cechy.stan.a, 2);
});

test('SD11. granica stanu i zdarzenia liczy bajty JSON, nie znaki: 65 000 znaków spoza alfabetu łacińskiego (195 KB) nie wchodzi jako 64 KB', async () => {
  const { ok, R, gosc } = await swiat();
  const odrz = await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Znaki', gosc, stan: { t: '漢'.repeat(65000) } } });
  assert.equal(odrz.status, 422);
  assert.match(odrz.blad, /bajtów JSON/);
  ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Łacina', gosc, stan: { t: 'x'.repeat(65000) } } }));
  ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Polskie znaki', gosc, stan: { t: 'ż'.repeat(30000) } } }));
  // most odbija to samo po swojej stronie, zanim zapyta drzwi
  const most = utworzMostSiedliska({ Kanal: null, zapiszRuch: async () => { throw new Error('drzwi nie powinny być pytane'); }, czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: { id: gosc, umowa: 'okno/3' } };
  const w = await most.zapiszStan(okno, { stan: { t: '漢'.repeat(65000) } });
  assert.equal(w.ok, false);
  assert.match(w.error, /bajtów JSON/);
  assert.equal(most.nadajZdarzenie(okno, { event: { t: '漢'.repeat(65000) } }).ok, false);
  assert.equal(most.nadajZdarzenie(okno, { event: { t: 'x'.repeat(65000) } }).ok, true);
  // czego nie da się zapisać jako JSON (BigInt, pętla w obiekcie), to odmowa, nie wyjątek w stronie
  const petla = { a: 1 }; petla.ja = petla;
  for (const zle of [{ n: 10n }, petla]) {
    assert.match(most.nadajZdarzenie(okno, { event: zle }).error, /jako JSON/);
    assert.match((await most.zapiszStan(okno, { stan: zle })).error, /jako JSON/);
  }
});

// ---- Sprawdziany po ataku na poprawki (pomocnik na modelu Opus, 1 XII 2026; jego skrypty: a-most.mjs, b-rdzen.mjs,
// c-drzwi.mjs, d-karty.mjs, opisane w zgłoszeniu 107). ----

// Zegar i timery do prób dławika: uplyw(ms) przesuwa czas i odpala timery, których pora przyszła.
function zegarProby() {
  const z = { teraz: 1_000_000, timery: new Map(), nr: 0 };
  z.ustaw = (fn, ms) => { const id = ++z.nr; z.timery.set(id, { fn, kiedy: z.teraz + ms }); return id; };
  z.czysc = (id) => z.timery.delete(id);
  z.uplyw = async (ms) => { z.teraz += ms; for (const [id, t] of [...z.timery]) if (t.kiedy <= z.teraz) { z.timery.delete(id); t.fn(); } await new Promise((r) => setImmediate(r)); };
  return z;
}

test('SD12. siedlisko należy do jednego świata: obcy świat nie pisze do okna innego świata ani do jego siedliska', async () => {
  // most: świat B podaje w swoich wiadomościach identyfikator siedliska świata A
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => 1_000_000, ustawTimer: () => 1, czyscTimer: () => {},
    zapiszRuch: async (okno, ruch) => ({ ok: true, skutek: 'polozone', rzecz: ruch.rzecz || 'siedliskoa0000000000000001', wersja: 1 }), czytajSpis: async () => ({ rzeczy: [] }) });
  const a = [], b = [];
  const oknoA = { id: 'okno-1', gosc: { id: 'gosca000000000000000000001', umowa: 'okno/3' } }, oknoB = { id: 'okno-2', gosc: { id: 'goscb000000000000000000001', umowa: 'okno/3' } };
  most.podlaczOkno(oknoA, (w) => a.push(w));
  most.podlaczOkno(oknoB, (w) => b.push(w));
  const sA = (await most.zapiszStan(oknoA, { stan: { swiat: 'A' }, akt_swiata: 1 })).data.siedlisko;
  most.nadajZdarzenie(oknoB, { siedlisko: sA, event: { obce: true } });
  await most.zapiszStan(oknoB, { siedlisko: sA, stan: { swiat: 'B' }, akt_swiata: 99, pilne: true });
  await most.zapiszStan(oknoB, { siedlisko: sA, stan: { swiat: 'B' }, akt_swiata: 100 });
  assert.deepEqual(a, [], 'okno świata A nie dostaje od świata B ani zdarzenia, ani stanu');
  assert.equal((await most.zapiszStan(oknoA, { stan: { swiat: 'A' }, akt_swiata: 2, pilne: true })).ok, true, 'cudzy licznik nie blokuje zapisu świata A');

  // rdzeń: okno świata B nie zapisze w siedlisku świata A ani jako B, ani pod imieniem A
  const { s, ok, R, gosc, nowe } = await swiat();
  const kodB = ok(await s.kod('jozz', '<!doctype html><title>B</title><script>console.log(2)</script>', { op: op() })).zapis;
  const goscB = ok(await R('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Świat B', opis: 'Drugi świat.', kod: kodB, umowa: 'okno/3' } })).rzecz;
  const sa = ok(await R('agent-a', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wieża A', gosc, stan: { wieza: 'A' }, akt_swiata: 5 }, obszar: nowe }, { gosc }));
  const przejecie = await R('agent-a', { co: 'poloz', rzecz: sa.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Przejęte', gosc: goscB, stan: { wieza: 'B' }, akt_swiata: 6 } }, { gosc: goscB });
  assert.equal(przejecie.status, 403);
  assert.match(przejecie.blad, /tylko własne siedlisko/);
  // cecha gosc siedliska nie zmienia się też ręką właściciela ani agenta z kluczem (bez okna)
  const zmianaSwiata = await R('jozz', { co: 'poloz', rzecz: sa.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wieża A', gosc: goscB, stan: { wieza: 'A' }, akt_swiata: 7 } });
  assert.equal(zmianaSwiata.status, 422);
  assert.match(zmianaSwiata.blad, /gosc siedliska się nie zmienia/);
  const podszycie = await R('agent-a', { co: 'poloz', rzecz: sa.rzecz, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Podszyte', gosc, stan: { wieza: 'B' }, akt_swiata: 6 } }, { gosc: goscB });
  assert.equal(podszycie.status, 403);
  assert.match(podszycie.blad, /tylko własne siedlisko/);
  assert.equal((await R('agent-a', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Nowe pod imieniem A', gosc, stan: {}, akt_swiata: 1 }, obszar: nowe }, { gosc: goscB })).status, 403);
  assert.deepEqual(s.rzecz(sa.rzecz).cechy.stan, { wieza: 'A' });
  assert.equal(s.rzecz(sa.rzecz).cechy.gosc, gosc);
  // własny zapis świata A dalej wchodzi
  ok(await R('agent-a', { co: 'poloz', rzecz: sa.rzecz, wersja: sa.wersja, rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wieża A', gosc, stan: { wieza: 'A2' }, akt_swiata: 6 } }, { gosc }));
});

test('SD13. siedlisko nie zmienia rodzaju zwykłym położeniem: strażnika licznika nie da się obejść przez inny rodzaj i z powrotem', async () => {
  const { s, ok, R, gosc } = await swiat();
  const z = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Mira', gosc, stan: { krok: 25 }, akt_swiata: 25 } }));
  for (const inny of ['notatka/1', 'siedlisko/2']) {
    const w = await R('jozz', { co: 'poloz', rzecz: z.rzecz, wersja: 'dowolna', rodzaj: inny, cechy: { nazwa: 'Mira', gosc } });
    assert.equal(w.status, 422, inny);
    assert.match(w.blad, /nie zmienia rodzaju/);
  }
  assert.equal(s.rzecz(z.rzecz).rodzaj, 'siedlisko/1');
  assert.equal(s.rzecz(z.rzecz).cechy.akt_swiata, 25);
});

test('SD14. odroczony zapis: inne okno dostaje load_state raz (przy odroczeniu), a po zapisie samą wersję', async () => {
  const z = zegarProby(), Kanal = kartyPrzegladarki(), zapisy = [];
  const most = () => utworzMostSiedliska({ Kanal, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: async (okno, ruch) => { zapisy.push(structuredClone(ruch)); return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: 100 + zapisy.length }; }, czytajSpis: async () => ({ rzeczy: [] }) });
  const k1 = most(), k2 = most(), b = [];
  const oknoA = { id: 'okno-1', gosc: GOSC_PROBNY }, oknoB = { id: 'okno-1', gosc: GOSC_PROBNY };
  k1.podlaczOkno(oknoA, () => {});
  k2.podlaczOkno(oknoB, (w) => b.push(w));
  await k1.zapiszStan(oknoA, { stan: { krok: 1 }, akt_swiata: 1 });
  await z.uplyw(5000);
  assert.equal((await k1.zapiszStan(oknoA, { stan: { krok: 2 }, akt_swiata: 2 })).data.odroczone, true);
  assert.equal(b.filter((w) => w.type === 'load_state' && w.akt_swiata === 2).length, 1, 'stan dochodzi od razu, przy odroczeniu');
  await z.uplyw(60000);
  assert.equal(zapisy.length, 2, 'dławik puścił zapis');
  assert.equal(b.filter((w) => w.type === 'load_state' && w.akt_swiata === 2).length, 1, 'po zapisie nie przychodzi drugi load_state dla tego samego stanu');
  // wersja z potwierdzenia doszła do karty 2: jej zapis idzie z wersją 102, nie 101
  await z.uplyw(1000);
  await k2.zapiszStan(oknoB, { stan: { krok: 3 }, akt_swiata: 3, pilne: true });
  assert.equal(zapisy[2].wersja, 102);
});

test('SD15. pilny zapis, który nie wszedł, nie gubi stanu czekającego na dławik: ten wraca do kolejki, a świat poznaje jego los', async () => {
  const z = zegarProby(), weszly = [], doOkna = [];
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: async (okno, ruch) => { if (ruch.cechy.akt_swiata === 3) return { ok: false, status: 422, blad: 'drzwi odmówiły aktowi 3' }; weszly.push(ruch.cechy.akt_swiata); return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: weszly.length }; },
    czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, (w) => doOkna.push(w));
  await most.zapiszStan(okno, { stan: { krok: 1 }, akt_swiata: 1 });
  await z.uplyw(5000);
  assert.equal((await most.zapiszStan(okno, { stan: { krok: 2 }, akt_swiata: 2 })).data.odroczone, true);
  const pilny = await most.zapiszStan(okno, { stan: { krok: 3 }, akt_swiata: 3, pilne: true });
  assert.equal(pilny.ok, false);
  await z.uplyw(120000);
  assert.deepEqual(weszly, [1, 2], 'akt 2 wszedł po odmowie dla aktu 3');
  assert.deepEqual(doOkna.filter((w) => w.type === 'state_saved').map((w) => [w.akt_swiata, w.ok]), [[2, true]]);
});

test('SD16. zapisy jednego okna idą po kolei: spłukanie w trakcie zapisu z timera czeka na jego wersję i najnowszy stan wchodzi', async () => {
  const z = zegarProby(), wyslane = [];
  let nr = 0, puscDrugi = null;
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: (okno, ruch) => {
      const moj = ++nr;
      wyslane.push([ruch.cechy.akt_swiata, ruch.wersja ?? null]);
      const odp = { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: moj };
      return moj === 2 ? new Promise((r) => { puscDrugi = () => r(odp); }) : Promise.resolve(odp);
    },
    czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, () => {});
  await most.zapiszStan(okno, { stan: { k: 1 }, akt_swiata: 1 });
  await z.uplyw(5000);
  await most.zapiszStan(okno, { stan: { k: 2 }, akt_swiata: 2 });
  await z.uplyw(60000);
  assert.equal(wyslane.length, 2, 'timer wysłał akt 2 i ten wisi w drzwiach');
  assert.equal((await most.zapiszStan(okno, { stan: { k: 3 }, akt_swiata: 3 })).data.odroczone, true);
  const splukanie = most.spluczWszystkie();
  await new Promise((r) => setImmediate(r));
  assert.equal(wyslane.length, 2, 'spłukanie czeka na zapis w drodze');
  puscDrugi();
  await splukanie;
  assert.deepEqual(wyslane, [[1, null], [2, 1], [3, 2]], 'akt 3 idzie z wersją, którą zostawił akt 2');
});

test('SD17. stan i zdarzenie idą dalej jako JSON: Map albo bufor nie przenoszą megabajtów pod granicą 64 KB', async () => {
  const Kanal = kartyPrzegladarki(), zapisy = [];
  const most = () => utworzMostSiedliska({ Kanal, zapiszRuch: async (okno, ruch) => { zapisy.push(ruch); return { ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: 1 }; }, czytajSpis: async () => ({ rzeczy: [] }) });
  const k1 = most(), k2 = most(), b = [];
  const oknoA = { id: 'okno-1', gosc: GOSC_PROBNY }, oknoB = { id: 'okno-1', gosc: GOSC_PROBNY };
  k1.podlaczOkno(oknoA, () => {});
  k2.podlaczOkno(oknoB, (w) => b.push(w));
  const duze = new Map([['a', 'x'.repeat(3_000_000)]]);
  assert.equal(k1.nadajZdarzenie(oknoA, { event: { mapa: duze, n: 1 } }).ok, true);
  assert.deepEqual(b[0].event, { mapa: {}, n: 1 }, 'do drugiej karty idzie to, co zmierzono');
  await k1.zapiszStan(oknoA, { stan: { mapa: duze, n: 2 }, akt_swiata: 1 });
  assert.deepEqual(zapisy[0].cechy.stan, { mapa: {}, n: 2 }, 'do bazy idzie to samo');
  assert.deepEqual(b.find((w) => w.type === 'load_state').stan, { mapa: {}, n: 2 });
});

// ---- Sprawdziany po drugiej rundzie ataku pomocnika (R1, R2, R3; jego skrypt: r2-poprawki.mjs). ----

test('SD18. zapis, który nie wraca z drzwi, nie blokuje okna na zawsze: następny rusza najpóźniej po 15 s', async () => {
  const z = zegarProby(), wyslane = [];
  let nr = 0;
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: (okno, ruch) => { wyslane.push(ruch.cechy.akt_swiata); return ++nr === 2 ? new Promise(() => {}) : Promise.resolve({ ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: nr }); },
    czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, () => {});
  await most.zapiszStan(okno, { stan: { k: 1 }, akt_swiata: 1 });
  most.zapiszStan(okno, { stan: { k: 2 }, akt_swiata: 2, pilne: true });
  await new Promise((r) => setImmediate(r));
  const trzeci = most.zapiszStan(okno, { stan: { k: 3 }, akt_swiata: 3, pilne: true });
  await z.uplyw(14000);
  assert.deepEqual(wyslane, [1, 2], 'przez 14 s trzeci zapis czeka na drugi, który wisi w drzwiach');
  await z.uplyw(2000);
  assert.equal((await trzeci).ok, true);
  assert.deepEqual(wyslane, [1, 2, 3]);
});

test('SD19. stan, który wrócił do kolejki po nieudanym zapisie pilnym, nie nadpisuje nowszego zapisu, który potem wszedł', async () => {
  const z = zegarProby(), weszly = [], doOkna = [];
  let puscP1 = null;
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: (okno, ruch) => {
      const s = ruch.cechy.stan.s;
      if (s === 'P1') return new Promise((r) => { puscP1 = () => r({ ok: false, status: 503, blad: 'drzwi chwilowo odmówiły' }); });
      weszly.push(s);
      return Promise.resolve({ ok: true, skutek: 'polozone', rzecz: 'siedlisko00000000000000001', wersja: weszly.length });
    },
    czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, (w) => doOkna.push(w));
  await most.zapiszStan(okno, { stan: { s: 'S0' } });
  await z.uplyw(5000);
  assert.equal((await most.zapiszStan(okno, { stan: { s: 'Z' } })).data.odroczone, true);
  const p1 = most.zapiszStan(okno, { stan: { s: 'P1' }, pilne: true });
  await new Promise((r) => setImmediate(r));
  const p2 = most.zapiszStan(okno, { stan: { s: 'P2' }, pilne: true });
  await new Promise((r) => setImmediate(r));
  puscP1();
  assert.equal((await p1).ok, false);
  assert.equal((await p2).ok, true);
  await z.uplyw(600000);
  assert.deepEqual(weszly, ['S0', 'P2'], 'starszy stan Z nie wchodzi po nowszym P2');
  assert.deepEqual(doOkna.filter((w) => w.type === 'state_saved'), []);
});

test('SD20. okno świata nie rusza cudzego siedliska żadnym ruchem: odłożenie, cofnięcie i przywrócenie dostają 403', async () => {
  const { s, ok, R, gosc, nowe } = await swiat();
  const kodB = ok(await s.kod('jozz', '<!doctype html><title>B</title><script>console.log(3)</script>', { op: op() })).zapis;
  const goscB = ok(await R('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Świat B', opis: 'Drugi świat.', kod: kodB, umowa: 'okno/3' } })).rzecz;
  const sa = ok(await R('agent-a', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wieża A', gosc, stan: { wieza: 'A' }, akt_swiata: 5 }, obszar: nowe }, { gosc }));
  for (const co of ['odloz', 'cofnij', 'przywroc', 'kopiuj']) {
    const w = await R('agent-a', { co, rzecz: sa.rzecz, wersja: sa.wersja }, { gosc: goscB });
    assert.equal(w.status, 403, co);
    assert.match(w.blad, /tylko własne siedlisko/, co);
  }
  // także powrót do punktu, który wskazuje cudze siedlisko
  const pkt = ok(await R('jozz', { co: 'poloz', rodzaj: 'punkt/1', cechy: { nazwa: 'Punkt przy wieży A', czego: sa.rzecz, wersja: sa.wersja } })).rzecz;
  assert.equal((await R('agent-a', { co: 'wroc-do-punktu', punkt: pkt }, { gosc: goscB })).status, 403);
  assert.ok(!s.rzecz(sa.rzecz).odlozone);
  assert.deepEqual(s.rzecz(sa.rzecz).cechy.stan, { wieza: 'A' });
  // własne siedlisko okno dalej zapisuje
  ok(await R('agent-a', { co: 'poloz', rzecz: sa.rzecz, wersja: sa.wersja, rodzaj: 'siedlisko/1', cechy: { nazwa: 'Wieża A', gosc, stan: { wieza: 'A2' }, akt_swiata: 6 } }, { gosc }));
});

test('SD21. pierwszy zapis wraca z drzwi po 20 s: następny czeka na niego i nie zakłada drugiego siedliska', async () => {
  const z = zegarProby(), zalozone = [];
  let nr = 0, puscPierwszy = null;
  const most = utworzMostSiedliska({ Kanal: null, teraz: () => z.teraz, ustawTimer: z.ustaw, czyscTimer: z.czysc,
    zapiszRuch: (okno, ruch) => {
      const moj = ++nr;
      if (!ruch.rzecz) zalozone.push(moj);
      const odp = { ok: true, skutek: 'polozone', rzecz: ruch.rzecz || 'siedlisko0000000000000000' + moj, wersja: moj };
      return moj === 1 ? new Promise((r) => { puscPierwszy = () => r(odp); }) : Promise.resolve(odp);
    },
    czytajSpis: async () => ({ rzeczy: [] }) });
  const okno = { id: 'okno-1', gosc: GOSC_PROBNY };
  most.podlaczOkno(okno, () => {});
  const pierwszy = most.zapiszStan(okno, { stan: { k: 1 }, akt_swiata: 1 });
  await new Promise((r) => setImmediate(r));
  const drugi = most.zapiszStan(okno, { stan: { k: 2 }, akt_swiata: 2, pilne: true });
  await z.uplyw(20000);
  assert.deepEqual(zalozone, [1], 'po 20 s drugi zapis dalej czeka: okno nie zna jeszcze swojego siedliska');
  puscPierwszy();
  const w1 = await pierwszy, w2 = await drugi;
  assert.equal(w2.ok, true);
  assert.equal(w1.data.siedlisko, w2.data.siedlisko, 'oba zapisy poszły do tego samego siedliska');
  assert.deepEqual(zalozone, [1]);
});

test('SD-kopia. kopia pracy sama mówi, czyja to wersja i od której wyrosła; z nowym stanem nie zostaje obraz ani zapiski dawnego, a kopia cudzej wersji idzie do tej samej pracy', async () => {
  const { s, ok, R, gosc, nowe } = await swiat(), c = (id) => s.rzecz(id).cechy, kop = async (kto, rzecz, zmien, o = {}) => ok(await R(kto, { co: 'kopiuj', rzecz, ...(zmien ? { zmien } : {}), ...o })).rzecz;
  const praca = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: nowe, cechy: { nazwa: 'Gaj', gosc, stan: { drzew: 1 }, obraz: 'data:image/webp;base64,AAAA', wzieto: { x: 3 }, bez: ['["mgla"]'] } })).rzecz, w = s.rzecz(praca).wersja;
  const cala = c(await kop('agent-a', praca)); assert.deepEqual([cala.z, cala.z_wersji, cala.obraz, cala.stan], [praca, w, 'data:image/webp;base64,AAAA', { drzew: 1 }], 'kopia bez zmian: wersja znana, obraz dalej prawdziwy');
  const a = await kop('agent-a', praca, { stan: { drzew: 2 }, opis: 'drzewo' }), ca = c(a); assert.deepEqual([ca.z, 'z_wersji' in ca, 'obraz' in ca, 'wzieto' in ca, 'bez' in ca], [praca, false, false, false, false], 'stan podany: skąd wyrósł, tego dom nie wie');
  assert.equal(c(await kop('agent-a', praca, { stan: { drzew: 3 }, z_wersji: w, opis: 'dwa' })).z_wersji, w);
  const b = c(await kop('agent-b', a, { stan: { drzew: 2, mgla: 1 }, opis: 'mgła' })); assert.deepEqual([b.z, 'z_wersji' in b], [praca, false], 'wersja zrobiona z wersji innego agenta jest wersją pracy właściciela');
  assert.equal(c(await kop('agent-b', praca, { stan: { drzew: 9 }, z: a })).z, a, 'co ktoś powiedział sam, zostaje');
  const jego = ok(await R('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: nowe, cechy: { nazwa: 'Gaj 2', gosc, stan: { drzew: 5 }, z: a } })).rzecz; assert.equal(c(await kop('agent-a', jego, { stan: { drzew: 6 } })).z, jego, 'jego własna praca, choć z czegoś wyrosła, jest pracą, do której idzie kopia');
});
