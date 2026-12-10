// Druga linia (atak) na format układu widoku Przestrzeni: widok/1 z cechami uklad i regula (twarz/przestrzen/PROJEKT.md § 5,
// twarz/przestrzen/stan.mjs). Opus Code, 10 XII 2026, na prośbę Fable z 10 XII 07:15. Nie powtarza testów budowniczego:
// każdy sprawdzian stawia jedną tezę umowy pod ścianą i mówi, czy trzyma. Sprawdziany z nazwą „LUKA” przechodzą, gdy luka
// JEST (opisują dzisiejsze zachowanie); po poprawce trzeba je odwrócić.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stanPrzestrzeni, nanies, pustyDokument, WERSJA_UKLADU } from '../twarz/przestrzen/stan.mjs';
import { ZnaneAkty } from '../public/warsztat/doganianie.mjs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';

const dawcy = { ZnaneAkty };
function zegar(start = Date.UTC(2026, 11, 10, 12, 0, 0)) {
  const z = { t: start, timery: new Map(), nr: 0 };
  z.teraz = () => z.t;
  z.zaplanuj = (f, ms) => { const id = ++z.nr; z.timery.set(id, { f, kiedy: z.t + ms }); return id; };
  z.odwolaj = (id) => z.timery.delete(id);
  z.minie = async (ms) => {
    const cel = z.t + ms;
    for (;;) {
      const gotowe = [...z.timery].filter(([, x]) => x.kiedy <= cel).sort((a, b) => a[1].kiedy - b[1].kiedy);
      if (!gotowe.length) break;
      const [id, x] = gotowe[0]; z.timery.delete(id); z.t = Math.max(z.t, x.kiedy); await x.f();
      for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
    }
    z.t = cel;
    for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
  };
  return z;
}
function pamiec() { const m = new Map(); return { m, czytaj: (k) => (m.has(k) ? m.get(k) : null), pisz: (k, v) => m.set(k, v) }; }
let licz = 0;
const m = (rzecz, x, y, inne = {}) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz, cechy: { rzecz, x, y, ...inne } });

async function domPrawdziwy(start = Date.UTC(2026, 11, 10, 9, 0, 0)) {
  let t = start;
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const widok = s.spis({ rodzaj: 'widok/1', limit: 5 }).find((w) => w.cechy.nazwa === 'Start');
  const projekty = [];
  for (let i = 0; i < 6; i++) projekty.push((await s.ruch('jozz', { op: 'atak-projekt-' + i, co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Projekt ' + i } })).rzecz);
  const transport = (kto) => ({
    czytaj: async (sciezka) => {
      const o = await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/' + sciezka, { headers: kto ? { 'x-kto': kto } : {} }));
      return { status: o.status, odp: await o.json() };
    },
    pisz: async (cialo) => {
      const o = await obsluzSrodowisko(s, new Request('https://dom.test/api/srodowisko/ruch', { method: 'POST', body: JSON.stringify(cialo), headers: { 'content-type': 'application/json', ...(kto ? { 'x-kto': kto } : {}) } }));
      return { status: o.status, odp: await o.json() };
    },
  });
  return { r, s, widok, projekty, transport };
}
function urzadzenie(d, kto, { lokalny = pamiec(), z = zegar() } = {}) {
  const st = stanPrzestrzeni({ widok: d.widok.id, ...d.transport(kto), lokalny, teraz: z.teraz, zaplanuj: z.zaplanuj, odwolaj: z.odwolaj, wlasciciel: true, ja: kto, dawcy,
    nowyOp: () => 'atak-op-' + String(++licz).padStart(6, '0') });
  return { st, z, lokalny };
}
const przyjmij = (d, propozycja) => d.s.ruch('jozz', { op: 'atak-przyjmij-' + (++licz), co: 'przyjmij', propozycja });

// Teza umowy (§ 5): „propozycja agenta to cały układ do obejrzenia jako warstwa”. Dom przyjmuje propozycję tylko wtedy,
// gdy rzecz nie zmieniła wersji od chwili propozycji (srodowisko.mjs, _rozstrzygnij: „rzecz zmieniła się od czasu
// propozycji”). Przestrzeń zapisuje układ właściciela po 10 s ciszy, więc pierwszy ruch jego ręki po propozycji ją zabija.
test('AT1 LUKA. propozycja całego układu umiera przy pierwszym zapisie ręki właściciela: przyjęcie odpowiada 409', async () => {
  const d = await domPrawdziwy();
  const agent = urzadzenie(d, 'agent-a');
  await agent.st.start();
  agent.st.aktReki([m(d.projekty[0], 5, 6, { zrodlo: 'agent' })]);
  await agent.z.minie(10000);
  const prop = d.s.spis({ rodzaj: 'propozycja/1' })[0];
  assert.equal(prop.cechy.stan, 'czeka');
  const jozz = urzadzenie(d, 'jozz');
  await jozz.st.start();
  jozz.st.aktReki([m(d.projekty[3], 900, 900)]); // inna rzecz niż ta, której dotyczy propozycja
  await jozz.z.minie(10000);
  assert.equal(jozz.st.stan().tryb, 'dom');
  const w = await przyjmij(d, prop.id);
  assert.equal(w.status, 409, JSON.stringify(w));
  assert.match(w.blad, /zmieniła się od czasu propozycji/);
});

// Kontrola uczciwej drogi: bez zapisu właściciela w międzyczasie przyjęcie przechodzi i niesie cały układ agenta.
test('AT1-kontrola. bez ruchu właściciela propozycja całego układu przechodzi', async () => {
  const d = await domPrawdziwy();
  const agent = urzadzenie(d, 'agent-a');
  await agent.st.start();
  agent.st.aktReki([m(d.projekty[0], 5, 6, { zrodlo: 'agent' })]);
  await agent.z.minie(10000);
  const prop = d.s.spis({ rodzaj: 'propozycja/1' })[0];
  const w = await przyjmij(d, prop.id);
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[0]].z, 'agent');
});

// Dwa urządzenia: „Wróć pod regułę” (usunięcie wpisu) na jednym, przesunięcie tej samej rzeczy na drugim. Nic nie może
// zginąć bez wiedzy właściciela: przegrany ruch ma stać w `ustapione` i dać się przywrócić.
test('AT2. usunięcie wpisu wobec przesunięcia na drugim urządzeniu: przegrany w ustapione, przywrocMoje działa', async () => {
  const d = await domPrawdziwy(Date.UTC(2026, 11, 10, 12, 0, 0)); // zegar domu zgodny z zegarami urządzeń
  const a = urzadzenie(d, 'jozz');
  await a.st.start();
  a.st.aktReki([m(d.projekty[1], 10, 10)]);
  await a.z.minie(10000);
  const b = urzadzenie(d, 'jozz', { z: zegar(Date.UTC(2026, 11, 10, 12, 5, 0)) });
  await b.st.start();
  a.st.aktReki([{ co: 'odloz', rodzaj: 'miejsce/1', rzecz: d.projekty[1] }]); // a: pod regułę, 12:00:10
  b.st.aktReki([m(d.projekty[1], 400, 400)]);                                  // b: przesunięcie, 12:05:00
  await b.z.minie(10000);
  await a.z.minie(40000);
  const dom = d.s.rzecz(d.widok.id).cechy.uklad.miejsca;
  assert.equal(dom[d.projekty[1]].x, 400, 'nowsze (przesunięcie) wygrało');
  const u = a.st.stan().ustapione;
  assert.ok(u && u.miejsca.length === 1 && u.miejsca[0].nasze === undefined, JSON.stringify(u));
  assert.match(a.st.stan().ustapioneZdanie, /przywrócić/);
  a.st.przywrocMoje();
  await a.z.minie(40000);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[1]], undefined, 'po przywróceniu rzecz znów pod regułą');
});

// Teza: „po obu stronach wygrywa nowsze”. „Nowsze” liczy się zegarem urządzenia (iso() z teraz() karty), nie domu.
// Telefon z zegarem 10 minut do tyłu przegrywa ruchem, który zrobił PÓŹNIEJ.
test('AT3 LUKA. zegar urządzenia rozstrzyga spór: późniejszy ruch z urządzenia o spóźnionym zegarze przegrywa', async () => {
  const d = await domPrawdziwy();
  const a = urzadzenie(d, 'jozz', { z: zegar(Date.UTC(2026, 11, 10, 12, 0, 0)) });
  const b = urzadzenie(d, 'jozz', { z: zegar(Date.UTC(2026, 11, 10, 11, 50, 0)) }); // zegar b 10 min do tyłu
  await a.st.start(); await b.st.start();
  a.st.aktReki([m(d.projekty[2], 100, 100)]);
  await a.z.minie(10000);          // a zapisuje pierwszy
  b.st.aktReki([m(d.projekty[2], 200, 200)]); // b rusza tę samą rzecz PO zapisie a (w prawdziwym czasie)
  await b.z.minie(10000);
  assert.equal(b.st.licznik.kolizji, 1);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[2]].x, 100, 'wygrał wcześniejszy ruch a');
  assert.equal(b.st.stan().ustapione.miejsca[0].nasze.x, 200, 'późniejszy ruch b stoi jako ustąpiony');
});

// Teza § 5: „nowsza, nieznana wersja formatu otwiera się tylko do odczytu”. Strażnik patrzy tylko na uklad.v;
// reguła ma własne `v` w umowie, ale reguła w nowszej wersji nie przełącza karty w tryb tylko do odczytu.
test('AT4 LUKA. reguła w nowszej wersji (v: 2) nie przełącza karty w tryb tylko do odczytu', async () => {
  const d = await domPrawdziwy();
  const w = d.s.rzecz(d.widok.id);
  const r = await d.s.ruch('jozz', { op: 'atak-nowsza-regula', co: 'poloz', rodzaj: 'widok/1', rzecz: w.id, wersja: w.wersja,
    cechy: { ...w.cechy, uklad: { v: 1, miejsca: {}, grupy: [] }, regula: { v: 2, drzewa: { poziom: { nowy_format: true } }, miara: 'a28' } } });
  assert.equal(r.ok, true, JSON.stringify(r));
  const a = urzadzenie(d, 'jozz');
  await a.st.start();
  assert.notEqual(a.st.stan().tryb, 'tylko-odczyt');
  assert.equal(WERSJA_UKLADU, 1);
  a.st.regula({ v: 1, miara: 'c', drzewa: { poziom: ['stary-format'] } }); // stara twarz przepisuje regułę w swoim formacie
  await a.z.minie(10000);
  assert.deepEqual(d.s.rzecz(d.widok.id).cechy.regula.drzewa, { poziom: ['stary-format'] }, 'reguła nowszej wersji nadpisana starym formatem');
});

// Cofanie z powłoki (dom.mjs, przywroc: grupa wraca jako {znak, czlonkowie, gniazda}) przechodzi przez `nanies`, który
// zdejmuje nazwę i ton, jeśli zmiana ich nie niesie. Grupa z nazwą traci ją po Ctrl+Z.
test('AT5 LUKA. zmiana grupy bez nazwy i tonu (kształt z cofania w dom.mjs) zdejmuje nazwę i ton', () => {
  const dok = pustyDokument();
  nanies(dok, [{ co: 'poloz', rodzaj: 'grupa/1', znak: 'g1', cechy: { znak: 'g1', nazwa: 'Silniki', ton: 'ciepły', czlonkowie: ['a', 'b'] } }], { kiedy: 'k1' });
  assert.equal(dok.uklad.grupy[0].nazwa, 'Silniki');
  nanies(dok, [{ co: 'poloz', rodzaj: 'grupa/1', znak: 'g1', cechy: { znak: 'g1', czlonkowie: ['a', 'b'] } }], { kiedy: 'k2' });
  assert.equal(dok.uklad.grupy[0].nazwa, undefined);
  assert.equal(dok.uklad.grupy[0].ton, undefined);
});

// Dwie karty na jednym urządzeniu mają ten sam klucz pamięci lokalnej (KLUCZ(widok)). Niewysłana zmiana karty A znika
// z pamięci, gdy karta B zapisze swój stan; jeśli A zginie bez pagehide (telefon zabija kartę), zmiana przepada.
test('AT6 LUKA. dwie karty, jeden klucz pamięci: niewysłana zmiana jednej karty znika z pamięci po ruchu drugiej', async () => {
  const d = await domPrawdziwy();
  const wspolna = pamiec();
  const a = urzadzenie(d, 'jozz', { lokalny: wspolna });
  const b = urzadzenie(d, 'jozz', { lokalny: wspolna });
  await a.st.start(); await b.st.start();
  a.st.aktReki([m(d.projekty[4], 77, 77)]);   // a: niewysłane (cisza jeszcze nie minęła)
  b.st.aktReki([m(d.projekty[5], 88, 88)]);   // b: zapisuje SWÓJ stan pod tym samym kluczem
  // a ginie bez schowaj(); po ponownym otwarciu karta czyta pamięć lokalną
  const a2 = urzadzenie(d, 'jozz', { lokalny: wspolna });
  await a2.st.start();
  assert.equal(a2.st.dokument.uklad.miejsca[d.projekty[4]], undefined, 'zmiana karty a przepadła');
  assert.equal(a2.st.dokument.uklad.miejsca[d.projekty[5]].x, 88);
});

// Bajty: jądro domu ma granicę treści jednej wersji 2 MiB (413). Układ w jednej rzeczy dochodzi do niej przy ok. 15–16
// tysiącach rzeczy w jednym widoku (ok. 130 B na wpis). stan.mjs czyta 413 jako odmowę: treść nie wraca, dopóki ręka jej
// nie zmieni, a każda następna zmiana dostaje znów 413. Do domu nie idzie już nic z tego widoku.
test('AT7. ściana 2 MiB: widok z ok. 22 tys. wpisów dostaje 413, a karta przestaje zapisywać ten widok w domu', async () => {
  const d = await domPrawdziwy();
  const w = d.s.rzecz(d.widok.id);
  const miejsca = {};
  for (let i = 0; i < 22000; i++) miejsca['r' + String(i).padStart(26, '0')] = { x: i * 13.5, y: i * 7.25, w: 240, h: 150, z: 'reka', kto: 'jozz', kiedy: '2026-12-10T12:00:00.000Z' };
  const cechy = { ...w.cechy, uklad: { v: 1, miejsca, grupy: [] } };
  const bajty = Buffer.byteLength(JSON.stringify(cechy));
  assert.ok(bajty > 2.5e6, String(bajty));
  const r = await d.s.ruch('jozz', { op: 'atak-wielki', co: 'poloz', rodzaj: 'widok/1', rzecz: w.id, wersja: w.wersja, cechy });
  assert.equal(r.status, 413, JSON.stringify(r).slice(0, 300));
  assert.match(r.blad, /limit to 2097152 B/);
  // ta sama ściana od strony karty: odmowa, nie przerwa
  const a = urzadzenie(d, 'jozz');
  await a.st.start();
  a.st.aktReki(Object.entries(miejsca).map(([id, p]) => m(id, p.x, p.y, { szer: 240, wys: 150 })));
  await a.z.minie(10000);
  assert.deepEqual([a.st.stan().tryb, a.st.stan().nieprzyjete], ['odmowa', true]);
  assert.match(a.st.stan().powod, /limit to 2097152 B/);
});
