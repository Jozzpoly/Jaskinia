// Sprawdzian zapisu i doganiania Przestrzeni (twarz/przestrzen/stan.mjs), runda 2 (10 XII 2026, budowniczy linii Fable):
// cały układ widoku to jeden dokument w rzeczy widok/1 (cechy uklad i regula).
// Część 1 (PS1–PS16): atrapa domu w pamięci, żeby wymusić każdą ścieżkę (cisza i odstęp, 409 ze scaleniem, sieć, 401, 429,
// 5xx, propozycja, gość, doganianie, przeładowanie, cofanie wielu poziomów, strażnik budżetu).
// Część 2 (PD1–PD6): PRAWDZIWE jądro domu w Node przez prawdziwe drzwi (worker/srodowisko-http.mjs) z ziarnami z worker/ziarna.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stanPrzestrzeni, KLUCZ, KLUCZ_BUDZETU, scal, scalZRaportem, nanies, pustyDokument, normalnyDokument, polnocUtc, zapisaneZKosztu, LICZBY_DOMYSLNE, WERSJA_UKLADU } from '../twarz/przestrzen/stan.mjs';
import { ZnaneAkty } from '../public/warsztat/doganianie.mjs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';

const dawcy = { ZnaneAkty };
const W = 'widok-start-000000000000000';

// --- atrapa domu: jedna rzecz widoku z historią -------------------------------------------------------------------
class Atrapa {
  constructor() {
    this.akt = 10; this.zapisy = []; this.odczyty = []; this.wymus = []; this.opy = new Map(); this.koszt = 18;
    this.widok = { id: W, rodzaj: 'widok/1', cechy: { nazwa: 'Start' }, wersja: 10, zmieniono: '2026-12-10T08:00:00.000Z', zmienil: 'jozz' };
    this.historia = [structuredClone(this.widok)];
  }
  zapisz(cechy, kto = 'jozz', kiedy = null) {
    this.akt += 2;
    this.widok = { ...this.widok, cechy: structuredClone(cechy), wersja: this.akt, zmienil: kto, zmieniono: kiedy || new Date(Date.UTC(2026, 11, 10, 8) + this.akt * 1000).toISOString() };
    this.historia.push(structuredClone(this.widok));
  }
  cudzaZmiana(f, kiedy) { const c = structuredClone(this.widok.cechy); f(c); this.zapisz(c, 'jozz', kiedy); }
  async czytaj(sciezka) {
    this.odczyty.push(sciezka);
    const w = this.wymus.length && this.wymus[0].czytaj ? this.wymus.shift() : null;
    if (w) { if (w.siec) throw new Error('sieć'); return { status: w.status, odp: w.odp || { ok: false } }; }
    const [trasa, q] = sciezka.split('?');
    const p = new URLSearchParams(q);
    if (trasa === 'puls') return { status: 200, odp: { ok: true, akt: this.akt } };
    if (trasa === 'rzecz') return p.get('id') === W ? { status: 200, odp: { ok: true, rzecz: structuredClone(this.widok) } } : { status: 404, odp: { ok: false } };
    const l = p.has('po') && this.widok.wersja <= Number(p.get('po')) ? [] : [structuredClone(this.widok)];
    return { status: 200, odp: { ok: true, rzeczy: l, razem: l.length, wszystko: true, akt: this.akt } };
  }
  async pisz(c, opcje) {
    this.zapisy.push({ c: structuredClone(c), opcje });
    const w = this.wymus.length && !this.wymus[0].czytaj ? this.wymus.shift() : null;
    if (w) { if (w.siec) throw new Error('sieć'); if (w.przed) w.przed(this); if (w.status) return { status: w.status, odp: w.odp || { ok: false, blad: 'wymuszone' } }; }
    const tresc = JSON.stringify(c);
    if (this.opy.has(c.op)) { const b = this.opy.get(c.op); return b.tresc === tresc ? { status: 200, odp: { ...b.odp, powtorzone: true }, koszt: 'wiersze-czytane=5; wiersze-zapisane=0' } : { status: 409, odp: { ok: false, blad: 'op zajęty' } }; }
    if (c.wersja === 'dowolna') return { status: 400, odp: { ok: false, blad: 'bez dowolna' } };
    if (c.wersja !== this.widok.wersja) return { status: 409, odp: { ok: false, blad: 'rzecz zmieniła się po Twoim odczycie', wersja: this.widok.wersja } };
    if (this.agent) return { status: 200, odp: { ok: true, skutek: 'propozycja', propozycja: 'prop-1' }, koszt: 'wiersze-czytane=20; wiersze-zapisane=25' };
    if (c.co === 'cofnij') {
      const cel = this.historia.find((h) => h.wersja === c.do);
      if (!cel) return { status: 404, odp: { ok: false, blad: 'nie ma wersji' } };
      this.zapisz(cel.cechy);
    } else this.zapisz(c.cechy);
    const odp = { ok: true, skutek: c.co === 'cofnij' ? 'cofniete' : 'polozone', rzecz: W, wersja: this.akt };
    this.opy.set(c.op, { tresc, odp });
    return { status: 200, odp, koszt: `wiersze-czytane=13; wiersze-zapisane=${this.koszt}` };
  }
}

function zegar(start = Date.UTC(2026, 11, 10, 12, 0, 0)) {
  const z = { t: start, timery: new Map(), nr: 0 };
  z.teraz = () => z.t;
  z.zaplanuj = (f, ms) => { const id = ++z.nr; z.timery.set(id, { f, kiedy: z.t + ms, ms }); return id; };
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
function zbuduj({ dom = new Atrapa(), z = zegar(), lokalny = pamiec(), wlasciciel = true, powiedziane = [], ...reszta } = {}) {
  const st = stanPrzestrzeni({ widok: W, czytaj: (s) => dom.czytaj(s), pisz: (c, o) => dom.pisz(c, o), lokalny, teraz: z.teraz, zaplanuj: z.zaplanuj, odwolaj: z.odwolaj,
    powiedz: (k, d) => powiedziane.push([k, d]), nowyOp: () => 'op-' + String(++licz).padStart(6, '0'), wlasciciel, ja: 'jozz', dawcy, ...reszta });
  return { st, dom, z, lokalny, powiedziane };
}
// zmiany w kształcie, który oddaje model.zAktuReki (raport B-M)
const m = (rzecz, x, y, inne = {}) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz, cechy: { widok: W, rzecz, x, y, ...inne } });
const g = (znak, czlonkowie, inne = {}) => ({ co: 'poloz', rodzaj: 'grupa/1', znak, cechy: { widok: W, znak, czlonkowie, ...inne } });

test('PS1. jeden ruch widoku na chwilę ciszy: cały układ i reguła w cechach widoku, wersja z odczytu, op, środek', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  st.aktReki([m('a', 10, 20), m('b', 30, 40, { szer: 200, wys: 120 })]);
  st.aktReki([m('a', 11, 21), g('g1', ['a', 'b'], { nazwa: 'Rodzina', ton: 'ciepły' })]);
  st.regula({ v: 1, miara: 'a28', drzewa: { poziom: [1], pion: [2] } });
  assert.equal(dom.zapisy.length, 0);
  assert.equal(st.stan().wKolejce, true);
  await z.minie(10000);
  assert.equal(dom.zapisy.length, 1, 'jedna chwila ciszy = jeden zapis');
  const c = dom.zapisy[0].c;
  assert.deepEqual([c.co, c.rodzaj, c.rzecz, c.wersja], ['poloz', 'widok/1', W, 10]);
  assert.ok(c.op.length >= 8 && c.op.length <= 100);
  assert.equal(c.cechy.nazwa, 'Start', 'inne cechy widoku zostają');
  assert.deepEqual(c.cechy.uklad.miejsca.a, { x: 11, y: 21, z: 'reka', kto: 'jozz', kiedy: '2026-12-10T12:00:00.000Z' });
  assert.deepEqual([c.cechy.uklad.miejsca.b.w, c.cechy.uklad.miejsca.b.h], [200, 120]);
  assert.deepEqual(c.cechy.uklad.grupy, [{ id: 'g1', nazwa: 'Rodzina', ton: 'ciepły', czlonkowie: ['a', 'b'] }]);
  assert.deepEqual(c.cechy.regula.drzewa, { poziom: [1], pion: [2] });
  assert.deepEqual([st.stan().wKolejce, st.stan().wersja, st.stan().tryb], [false, 12, 'dom']);
  assert.equal(st.miejsca().get('b').szer, 200, 'model czyta nazwy miejsce/1');
});

test('PS2. cisza i odstęp: zmiana przesuwa wysyłkę; dwa zapisy dzieli co najmniej odstęp; jeden zapis w locie', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  for (let i = 0; i < 4; i++) { st.aktReki([m('a', i, i)]); await z.minie(9000); }
  assert.equal(dom.zapisy.length, 0);
  await z.minie(1000);
  assert.equal(dom.zapisy.length, 1);
  const t1 = z.t;
  st.aktReki([m('a', 100, 100)]);
  await z.minie(10000);
  assert.equal(dom.zapisy.length, 1, 'cisza minęła, ale odstęp 30 s jeszcze nie');
  await z.minie(20000);
  assert.equal(dom.zapisy.length, 2);
  assert.ok(z.t - t1 >= 30000);
  // jeden w locie: wolny dom, druga prośba czeka na pierwszą
  let pusc;
  const wolny = new Promise((r) => { pusc = r; });
  const stary = dom.pisz.bind(dom);
  dom.pisz = async (c, o) => { await wolny; return stary(c, o); };
  st.aktReki([m('a', 1, 1)]);
  const p1 = st.wyslij();
  st.aktReki([m('a', 2, 2)]);
  const p2 = st.wyslij();
  assert.equal(p1, p2, 'druga wysyłka dołącza do tej w locie');
  pusc(); await p1;
  assert.equal(dom.zapisy.length, 3);
  assert.equal(st.stan().wKolejce, true, 'zmiana z czasu lotu czeka na następną wysyłkę');
});

test('PS3. 409: doczytaj widok i scal trójstronnie (miejsca po id, grupy po id, reguła po kluczach); najwyżej dwa razy', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  st.aktReki([m('a', 1, 1), m('b', 1, 1), g('g1', ['a'])]);
  st.regula({ v: 1, miara: 'a28', wagi: { a: 1 }, drzewa: { poziom: 'P0', pion: 'V0' } });
  await z.minie(10000);
  // tu zmieniamy a i wagę a; drugie urządzenie zmienia b, wagę b, drzewo pionowe i dokłada grupę g2
  st.aktReki([m('a', 50, 50)]);
  st.regula({ v: 1, miara: 'a28', wagi: { a: 2 }, drzewa: { poziom: 'P1', pion: 'V0' } });
  dom.cudzaZmiana((c) => { c.uklad.miejsca.b = { x: 9, y: 9, z: 'reka', kto: 'jozz', kiedy: '2026-12-10T12:00:20.000Z' }; c.regula.wagi.b = 3; c.regula.drzewa.pion = 'V1'; c.uklad.grupy.push({ id: 'g2', czlonkowie: ['b'] }); });
  await z.minie(40000);
  const ost = dom.zapisy.at(-1).c;
  assert.equal(dom.zapisy.length, 3, 'pierwszy zapis, kolizja, zapis po scaleniu');
  assert.notEqual(dom.zapisy[1].c.op, ost.op, 'po kolizji nowy op');
  assert.equal(ost.wersja, dom.widok.wersja - 2);
  assert.deepEqual([ost.cechy.uklad.miejsca.a.x, ost.cechy.uklad.miejsca.b.x], [50, 9], 'obie zmiany');
  assert.deepEqual(ost.cechy.regula, { v: 1, miara: 'a28', wagi: { a: 2, b: 3 }, drzewa: { poziom: 'P1', pion: 'V1' } });
  assert.deepEqual(ost.cechy.uklad.grupy.map((x) => x.id), ['g1', 'g2']);
  // trzy kolizje z rzędu: dwie próby po doczytaniu, potem zostaje lokalnie
  const b = zbuduj();
  await b.st.start();
  const k = { przed: (d) => d.cudzaZmiana((c) => { c.n = (c.n || 0) + 1; }) };
  b.dom.wymus.push(k, k, k);
  b.st.aktReki([m('a', 7, 8)]);
  await b.z.minie(10000);
  assert.equal(b.dom.zapisy.length, 3);
  assert.deepEqual([b.st.stan().wKolejce, b.st.stan().powod], [true, 'kolizja']);
  assert.ok(b.powiedziane.some(([x]) => x === 'kolizja'));
});

test('PS4. scal: ta sama rzecz zmieniona po obu stronach → nowsze kiedy; usunięcie po jednej stronie się liczy', () => {
  const A = { uklad: { miejsca: { a: { x: 0, y: 0, kiedy: 't1' }, b: { x: 0, y: 0, kiedy: 't1' }, c: { x: 1, y: 1, kiedy: 't1' } }, grupy: [] }, regula: { miara: 'a28' } };
  const N = { uklad: { miejsca: { a: { x: 5, y: 5, kiedy: 't3' }, b: { x: 6, y: 6, kiedy: 't2' } }, grupy: [] }, regula: { miara: 'c' } };
  const I = { uklad: { miejsca: { a: { x: 7, y: 7, kiedy: 't2' }, b: { x: 8, y: 8, kiedy: 't4' }, c: { x: 1, y: 1, kiedy: 't1' }, d: { x: 2, y: 2, kiedy: 't4' } }, grupy: [] }, regula: { miara: 'br' } };
  const w = scal(A, N, I, { nasz: 't5', ich: 't4' });
  assert.deepEqual(Object.fromEntries(Object.entries(w.uklad.miejsca).map(([k, v]) => [k, v.x])), { a: 5, b: 8, d: 2 }, 'a nasze nowsze, b ich nowsze, c usunięte u nas, d dodane tam');
  assert.equal(w.regula.miara, 'c', 'nasza zmiana reguły nowsza');
  assert.equal(scal(A, N, I, { nasz: 't1', ich: 't4' }).regula.miara, 'br');
  const d = pustyDokument();
  assert.equal(nanies(d, [{ co: 'odloz', rodzaj: 'grupa/1', znak: 'x' }], { kiedy: 't' }), 0);
  assert.equal(zapisaneZKosztu('wiersze-czytane=3; wiersze-zapisane=18'), 18);
});

test('PS5. błąd sieci: przerwa, potem ta sama treść z tym samym op; dom oddaje powtorzone', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  dom.wymus.push({ siec: true });
  st.aktReki([m('a', 1, 2)]);
  await z.minie(10000);
  assert.deepEqual([st.stan().tryb, st.stan().powod], ['przerwa', 'siec']);
  await z.minie(30000);
  const [a, b] = dom.zapisy.map((x) => x.c);
  assert.equal(a.op, b.op);
  assert.deepEqual([st.stan().tryb, st.stan().wKolejce], ['dom', false]);
  assert.equal((await dom.pisz(b, {})).odp.powtorzone, true);
});

test('PS6. 401/403: dokument zostaje lokalnie, stan mówi "wejdź", bez pętli; po wszedl() idzie', async () => {
  for (const status of [401, 403]) {
    const { st, z, dom, lokalny } = zbuduj();
    await st.start();
    dom.wymus.push({ status });
    st.aktReki([m('a', 1, 2)]);
    await z.minie(10000);
    assert.equal(st.stan().tryb, 'czeka-na-wejscie');
    assert.match(st.stan().zdanie, /wejdź/);
    st.aktReki([m('a', 3, 4)]);
    await z.minie(600000);
    assert.equal(dom.zapisy.length, 1);
    assert.equal(JSON.parse(lokalny.czytaj(KLUCZ(W))).nasz.uklad.miejsca.a.x, 3);
    await st.wszedl();
    assert.equal(dom.zapisy.length, 2);
    assert.equal(dom.widok.cechy.uklad.miejsca.a.x, 3);
  }
});

test('PS7. 429: przerwa do północy UTC; 5xx: przerwa rośnie do 5 minut', async () => {
  const z = zegar(Date.UTC(2026, 11, 10, 21, 30, 0));
  const { st, dom } = zbuduj({ z });
  await st.start();
  dom.wymus.push({ status: 429 });
  st.aktReki([m('a', 1, 2)]);
  await z.minie(10000);
  assert.deepEqual([st.stan().tryb, st.stan().powod, st.stan().do], ['przerwa', 'limit-doby', '2026-12-11T00:00:00.000Z']);
  assert.equal(polnocUtc(Date.UTC(2026, 11, 31, 23, 59)), Date.UTC(2027, 0, 1));
  st.aktReki([m('a', 5, 5)]);
  await z.minie(3600000);
  assert.equal(dom.zapisy.length, 1, 'zmiana w przerwie jej nie skraca');
  await z.minie(2 * 3600000);
  assert.equal(dom.zapisy.length, 2);
  const b = zbuduj();
  await b.st.start();
  for (let i = 0; i < 7; i++) b.dom.wymus.push({ status: 503 });
  b.st.aktReki([m('a', 1, 2)]);
  await b.z.minie(10000);
  const odstepy = [];
  for (let i = 0; i < 6; i++) { const t = [...b.z.timery.values()][0]; odstepy.push(t.kiedy - b.z.t); await b.z.minie(t.kiedy - b.z.t); }
  assert.deepEqual(odstepy, [30000, 30000, 60000, 120000, 240000, 300000], 'pierwsze dwie przerwy (15 s, 30 s) wydłuża odstęp 30 s');
});

test('PS8. propozycja: dom nie przyjął układu; stan tego nie udaje i ta sama treść nie wraca', async () => {
  const { st, z, dom, powiedziane } = zbuduj();
  dom.agent = true;
  await st.start();
  st.aktReki([m('a', 1, 2)]);
  await z.minie(10000);
  assert.deepEqual([st.stan().tryb, st.stan().powod, st.stan().nieprzyjete, st.stan().wKolejce], ['odmowa', 'propozycja', true, true]);
  assert.ok(powiedziane.some(([k]) => k === 'propozycja'));
  await st.wyslij(); await z.minie(600000);
  assert.equal(dom.zapisy.length, 1);
  st.aktReki([m('a', 9, 9)]);
  await z.minie(40000);
  assert.equal(dom.zapisy.length, 2, 'nowa zmiana ręki idzie znowu');
});

test('PS9. gość: żadnych zapisów w domu; kto tylko patrzy, nic po sobie nie zostawia, a co ruszył, stoi w tej przeglądarce także po odświeżeniu', async () => {
  const lokalny = pamiec(), dom = new Atrapa(), a = zbuduj({ dom }); await a.st.start(); a.st.aktReki([m('b', 7, 7)]); await a.z.minie(40000); const zapisow = dom.zapisy.length; // układ właściciela
  const { st, z } = zbuduj({ dom, wlasciciel: false, lokalny, pisz: undefined }); await st.start(); await st.schowaj(); assert.deepEqual([...lokalny.m.values()].filter(Boolean), []);
  st.aktReki([m('a', 1, 2)]); await z.minie(600000); await st.schowaj(); assert.equal(dom.zapisy.length, zapisow); assert.match(st.stan().zdanie, /tylko u Ciebie/); assert.equal(st.miejsca().get('a').x, 1);
  // odświeżył stronę, a właściciel przestawił w tym czasie co innego: jego ruch stoi, cudzy doszedł, dom dalej o niczym nie wie
  dom.cudzaZmiana((x) => { x.uklad.miejsca.r = { x: 3, y: 3, z: 'reka' }; });
  const n = zbuduj({ dom, wlasciciel: false, lokalny, pisz: undefined }); await n.st.start(); assert.deepEqual([n.st.miejsca().get('a').x, n.st.miejsca().get('b').x, n.st.miejsca().get('r').x, dom.zapisy.length], [1, 7, 3, zapisow]);
  const w = await n.st.cofnijWersje(); assert.deepEqual([w.ok, w.gosc, w.ruchow, n.st.miejsca().has('a'), n.st.miejsca().get('r').x], [true, true, 1, false, 3]); assert.match(n.st.zdanieCofniecia(w), /^Cofnięty ruch\. Stoi układ z domu\.$/);
  assert.deepEqual(await n.st.cofnijWersje(), { ok: false, powod: 'gosc' }); assert.deepEqual([...lokalny.m.values()].filter(Boolean), []);
  // ta sama przeglądarka, już jako właściciel: układ z domu, bez śladu po gościu
  st.aktReki([m('a', 9, 9)]); const j = zbuduj({ dom, lokalny }); await j.st.start(); assert.equal(j.st.miejsca().has('a'), false);
});

test('PS10. doganianie: własny akt bez czytania; cudza zmiana bez zmian lokalnych → przyjęta z listą przesunięć; ze zmianami → scalona', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  st.aktReki([m('a', 1, 1), m('b', 2, 2)]);
  await z.minie(10000);
  const n = dom.odczyty.length;
  assert.equal((await st.dogon(dom.akt)).czytano, false, 'własny zapis');
  assert.equal(dom.odczyty.length, n);
  dom.cudzaZmiana((c) => { c.uklad.miejsca.b = { x: 300, y: 400, z: 'agent', kiedy: '2026-12-10T12:00:30.000Z' }; });
  const w = await st.dogon(dom.akt);
  assert.match(dom.odczyty.at(-1), /^spis\?po=\d+&rodzaje=widok\/1/);
  assert.deepEqual([w.zmieniony, w.scalono, w.przesun.map((x) => [x.rzecz, x.do.x])], [true, false, [['b', 300]]]);
  assert.equal(st.stan().wKolejce, false);
  // zmiana lokalna i cudza naraz
  st.aktReki([m('a', 77, 77)]);
  dom.cudzaZmiana((c) => { c.uklad.miejsca.b.x = 301; });
  const w2 = await st.dogon(dom.akt);
  assert.deepEqual([w2.scalono, st.miejsca().get('a').x, st.miejsca().get('b').x], [true, 77, 301]);
  await z.minie(40000);
  assert.deepEqual([dom.widok.cechy.uklad.miejsca.a.x, dom.widok.cechy.uklad.miejsca.b.x], [77, 301], 'zapis po scaleniu bez kolizji');
  // akt, który zmienił coś innego niż ten widok: czytamy różnicę, widoku nie ruszamy
  dom.akt += 2;
  assert.deepEqual((await st.dogon(dom.akt)).zmieniony, false);
});

test('PS11. przeładowanie z niewysłanym: nowa karta bierze dokument z pamięci lokalnej, scala z domem i wysyła', async () => {
  const lokalny = pamiec();
  const dom = new Atrapa();
  const a = zbuduj({ dom, lokalny });
  await a.st.start();
  dom.wymus.push({ siec: true });
  a.st.aktReki([m('a', 1, 2)]);
  await a.z.minie(10000);
  dom.cudzaZmiana((c) => { c.uklad = { miejsca: { x: { x: 5, y: 5, z: 'reka' } }, grupy: [] }; });
  const b = zbuduj({ dom, lokalny });
  const o = await b.st.start();
  assert.deepEqual([o.miejsca.get('a').x, o.miejsca.get('a').niewyslane, o.miejsca.get('x').x], [1, true, 5]);
  await b.z.minie(10000);
  assert.deepEqual(Object.keys(dom.widok.cechy.uklad.miejsca).sort(), ['a', 'x']);
  assert.equal(b.st.stan().wKolejce, false);
});

test('PS12. cofanie: niewysłane cofają się bez domu; potem ruch cofnij widoku schodzi wiele poziomów, także po przeładowaniu', async () => {
  const lokalny = pamiec();
  const dom = new Atrapa();
  const a = zbuduj({ dom, lokalny });
  await a.st.start();
  for (const x of [1, 2, 3]) { a.st.aktReki([m('a', x, x)]); await a.z.minie(40000); }
  assert.equal(dom.zapisy.length, 3);
  a.st.aktReki([m('a', 99, 99)]);
  const l = await a.st.cofnijWersje();
  assert.deepEqual([l.ok, l.lokalnie, a.st.miejsca().get('a').x, dom.zapisy.length], [true, true, 3, 3], 'bez ruchu w domu');
  const b = zbuduj({ dom, lokalny });
  await b.st.start();
  assert.equal(b.st.wersje.length, 3);
  const w1 = await b.st.cofnijWersje();
  assert.equal(w1.ok, true, JSON.stringify(w1));
  assert.deepEqual([dom.zapisy.at(-1).c.co, b.st.miejsca().get('a').x], ['cofnij', 2]);
  await b.st.cofnijWersje();
  assert.equal(b.st.miejsca().get('a').x, 1);
  await b.st.cofnijWersje();
  assert.equal(b.st.miejsca().has('a'), false, 'stan sprzed pierwszego zapisu');
  assert.deepEqual(await b.st.cofnijWersje(), { ok: false, powod: 'pusto' });
  // ktoś zapisał po naszej czynności: nie cofamy po nim
  const c = zbuduj({ dom, lokalny: pamiec() });
  await c.st.start();
  c.st.aktReki([m('q', 1, 1)]); await c.z.minie(10000);
  dom.cudzaZmiana((x) => { x.uklad.miejsca.r = { x: 1, y: 1, z: 'reka' }; });
  await c.st.dogon(dom.akt);
  assert.equal((await c.st.cofnijWersje()).powod, 'zmienione-po-zapisie');
});

test('PS12a. cofanie po odświeżeniu tuż po ruchu: zapis poszedł przy zejściu ze strony, odpowiedź zginęła razem z nią, a krok dalej da się cofnąć', async () => {
  const lokalny = pamiec(), dom = new Atrapa(), a = zbuduj({ dom, lokalny }); await a.st.start();
  a.st.aktReki([m('a', 1, 1)]); await a.z.minie(40000); a.st.aktReki([m('a', 2, 2)]); a.st.aktReki([m('b', 5, 5)]);
  const zostalo = new Map(lokalny.m); await a.st.schowaj(); assert.equal(dom.zapisy.length, 2); lokalny.m.clear(); for (const [k, v] of zostalo) lokalny.m.set(k, v); // strony już nie było, gdy dom odpowiedział
  const b = zbuduj({ dom, lokalny }); await b.st.start(); assert.equal(b.st.stan().wKolejce, false, 'nic nie idzie drugi raz');
  const w = await b.st.cofnijWersje(); assert.deepEqual([w.ok, w.ruchow, b.st.miejsca().get('a').x, b.st.miejsca().has('b')], [true, 2, 1, false]);
  await b.st.cofnijWersje(); assert.equal(b.st.miejsca().has('a'), false); assert.deepEqual(await b.st.cofnijWersje(), { ok: false, powod: 'pusto' });
  // ktoś inny zmienił w tym czasie układ: jego zapis nie staje się naszym krokiem
  const l2 = pamiec(), d2 = new Atrapa(), c = zbuduj({ dom: d2, lokalny: l2 }); await c.st.start(); c.st.aktReki([m('a', 1, 1)]); await c.z.minie(40000); c.st.aktReki([m('a', 2, 2)]);
  d2.cudzaZmiana((x) => { x.uklad.miejsca.r = { x: 1, y: 1, z: 'reka' }; }); const e = zbuduj({ dom: d2, lokalny: l2 }); await e.st.start(); assert.deepEqual([e.st.wersje.length, e.st.miejsca().get('a').x, e.st.miejsca().has('r')], [1, 2, true]);
});

test('PS12b. cofanie: wpis stosu niesie licznik ruchów i godzinę; stary wpis bez pól czyta się jako nieznana liczba; zdania', async () => {
  const lokalny = pamiec();
  const dom = new Atrapa();
  const a = zbuduj({ dom, lokalny });
  await a.st.start();
  a.st.aktReki([m('a', 1, 1)]); a.st.aktReki([m('b', 2, 2)]); a.st.aktReki([m('c', 3, 3)]); await a.z.minie(40000);
  a.st.aktReki([m('a', 9, 9)]); await a.z.minie(40000);
  assert.deepEqual(a.st.wersje.map((w) => w.ruchow), [3, 1]);
  assert.ok(a.st.wersje.every((w) => typeof w.kiedy === 'string'));
  const b = zbuduj({ dom, lokalny });
  await b.st.start();
  const w1 = await b.st.cofnijWersje();
  assert.deepEqual([w1.ok, w1.ruchow], [true, 1]);
  assert.match(b.st.zdanieCofniecia(w1), /^Cofnięty ostatni ruch \(zapis układu z \d\d:\d\d\)$/);
  const w3 = await b.st.cofnijWersje();
  assert.equal(w3.ruchow, 3);
  assert.match(b.st.zdanieCofniecia(w3), /^Cofnięte naraz ruchy: 3 \(zapis układu z \d\d:\d\d\)$/);
  assert.equal((await b.st.cofnijWersje()).powod, 'pusto');
  // stary wpis (pamięć sprzed tej zmiany): { przed, po } bez ruchow, kiedy
  const stary = pamiec();
  const domS = new Atrapa();
  const x = zbuduj({ dom: domS, lokalny: stary });
  await x.st.start();
  x.st.aktReki([m('q', 1, 1)]); await x.z.minie(40000);
  const k0 = [...stary.m.keys()][0];
  const surowy = JSON.parse(stary.m.get(k0));
  surowy.wersje = surowy.wersje.map(({ przed, po }) => ({ przed, po }));
  delete surowy.ruchy;
  stary.m.set(k0, JSON.stringify(surowy));
  const y = zbuduj({ dom: domS, lokalny: stary });
  await y.st.start();
  assert.equal(y.st.wersje.length, 1);
  assert.equal(y.st.wersje[0].ruchow, undefined);
  const wy = await y.st.cofnijWersje();
  assert.deepEqual([wy.ok, wy.ruchow, wy.kiedy], [true, null, null]);
  assert.equal(y.st.zdanieCofniecia(wy), 'Cofnięty poprzedni zapis układu (mógł mieć więcej niż jeden ruch)');
  // niezapisane ruchy cofane bez domu niosą liczbę
  const l = zbuduj({ dom: new Atrapa() });
  await l.st.start();
  l.st.aktReki([m('a', 1, 1)]); l.st.aktReki([m('b', 2, 2)]);
  const wl = await l.st.cofnijWersje();
  assert.deepEqual([wl.lokalnie, wl.ruchow], [true, 2]);
});

test('PS13. schowanie karty: od razu, keepalive, bez czekania na ciszę i odstęp; za duży dokument zostaje lokalnie', async () => {
  const { st, dom, z } = zbuduj();
  await st.start();
  st.aktReki([m('a', 1, 1)]);
  await st.schowaj();
  assert.deepEqual([dom.zapisy.length, dom.zapisy[0].opcje.keepalive], [1, true]);
  st.aktReki([m('b', 1, 1)]);
  await st.schowaj();
  assert.equal(dom.zapisy.length, 2, 'schowanie omija odstęp');
  const maly = zbuduj({ granicaSchowania: 300 });
  await maly.st.start();
  const duzo = []; for (let i = 0; i < 20; i++) duzo.push(m('r' + i, i, i));
  maly.st.aktReki(duzo);
  assert.equal(await maly.st.schowaj(), 'za-duzy');
  assert.equal(maly.dom.zapisy.length, 0);
  assert.ok(maly.powiedziane.some(([k]) => k === 'za-duzy-na-schowanie'));
  void z;
});

test('PS14. strażnik budżetu: wiersze z x-koszt własnych zapisów, doba UTC; po przydziale odstęp 5 minut, praca lokalna idzie dalej', async () => {
  const lokalny = pamiec();
  const { st, z, dom } = zbuduj({ lokalny, budzetDzienny: 50 });
  await st.start();
  st.aktReki([m('a', 1, 1)]); await z.minie(40000);
  st.aktReki([m('a', 2, 2)]); await z.minie(40000);
  st.aktReki([m('a', 3, 3)]); await z.minie(40000);
  assert.deepEqual(st.stan().budzet, { dzis: 54, limit: 50, oszczednie: true });
  assert.match(st.stan().zdanie, /oszczędnie/);
  const przed = dom.zapisy.length;
  st.aktReki([m('a', 4, 4)]);
  assert.equal(st.miejsca().get('a').x, 4, 'ręka działa');
  await z.minie(200000);
  assert.equal(dom.zapisy.length, przed, 'odstęp 5 minut');
  await z.minie(200000);
  assert.equal(dom.zapisy.length, przed + 1);
  assert.equal(JSON.parse(lokalny.czytaj(KLUCZ_BUDZETU)).zapisane, 72);
  await z.minie(24 * 3600000);
  assert.deepEqual(st.stan().budzet.oszczednie, false, 'nowa doba UTC');
});

test('PS15. zmiany z modelu: rozgrupowanie, rzecz wraca pod regułę, rozmiar tylko gdy model go podał', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  st.aktReki([m('a', 1, 1, { szer: 50, wys: 40 }), m('b', 2, 2), g('g1', ['a', 'b'], { gniazda: [{ id: 'a', x: 0, y: 0, w: 1, h: 1 }] })]);
  await z.minie(10000);
  st.aktReki([{ co: 'odloz', rodzaj: 'grupa/1', znak: 'g1' }, { co: 'odloz', rodzaj: 'miejsce/1', rzecz: 'b' }, m('a', 5, 5)]);
  await z.minie(40000);
  const u = dom.widok.cechy.uklad;
  assert.deepEqual([u.grupy, Object.keys(u.miejsca), u.miejsca.a.w], [[], ['a'], undefined]);
});

test('PS16. odczyt nie przyszedł: karta działa na pamięci lokalnej i mówi to', async () => {
  const { st, dom, powiedziane } = zbuduj();
  dom.wymus.push({ czytaj: true, siec: true });
  const o = await st.start();
  assert.equal(o.miejsca.size, 0);
  assert.ok(powiedziane.some(([k]) => k === 'odczyt'));
  st.aktReki([m('a', 1, 1)]);
  assert.equal(st.miejsca().get('a').x, 1);
});

// --- runda 3: nic nie ginie bez jego wiedzy, wersja formatu, liczby jako dane ------------------------------------
test('PS17. 409 na tej samej rzeczy: przegrany dostaje ustapione z obiema wartościami, pasek to mówi; przywrocMoje → w domu jego wersja', async () => {
  const { st, z, dom, powiedziane } = zbuduj();
  await st.start();
  st.aktReki([m('a', 1, 1), m('b', 1, 1)]);
  await z.minie(10000);
  st.aktReki([m('a', 50, 50)]); // nasza zmiana o 12:00:10
  dom.cudzaZmiana((c) => { c.uklad.miejsca.a = { ...c.uklad.miejsca.a, x: 70, y: 70, kiedy: '2026-12-10T12:00:20.000Z' }; }); // tam później
  await z.minie(40000);
  assert.equal(dom.widok.cechy.uklad.miejsca.a.x, 70, 'nowsze wygrało');
  const s1 = st.stan();
  assert.deepEqual([s1.ustapione.miejsca.length, s1.ustapione.miejsca[0].id, s1.ustapione.miejsca[0].nasze.x, s1.ustapione.miejsca[0].ich.x], [1, 'a', 50, 70]);
  assert.match(s1.ustapioneZdanie, /1 rzecz przesunięta później na drugim urządzeniu: przyjąłem tamte/);
  assert.ok(powiedziane.some(([k]) => k === 'ustapione'), 'zdarzenie dla kleju');
  assert.equal(st.przywrocMoje(), 1);
  assert.equal(st.stan().ustapione, undefined, 'lista pusta po przywróceniu');
  await z.minie(40000);
  assert.deepEqual([dom.widok.cechy.uklad.miejsca.a.x, dom.widok.cechy.uklad.miejsca.b.x], [50, 1], 'w domu jego wersja, nic innego nie ruszone');
});

test('PS18. drzewo tej samej postury z drugiego urządzenia: ustąpione całe, z obiema wartościami; przywrocMoje oddaje nasze; zapomnij czyści', async () => {
  const { st, z, dom } = zbuduj();
  await st.start();
  st.regula({ v: 1, drzewa: { poziom: { c: 'A' }, pion: { c: 'V' } }, wagi: { a: 1 } });
  await z.minie(10000);
  st.regula({ v: 1, drzewa: { poziom: { c: 'NASZE' }, pion: { c: 'V' } }, wagi: { a: 2 } });
  dom.cudzaZmiana((c) => { c.regula.drzewa.poziom = { c: 'ICH' }; c.regula.wagi.a = 3; }, '2026-12-10T13:00:00.000Z'); // tam później
  await z.minie(40000);
  assert.deepEqual(dom.widok.cechy.regula.drzewa.poziom, { c: 'ICH' });
  const u = st.stan().ustapione;
  assert.deepEqual(u.drzewa, [{ postura: 'poziom', nasze: { c: 'NASZE' }, ich: { c: 'ICH' } }]);
  assert.deepEqual(u.wagi, [{ id: 'a', nasze: 2, ich: 3 }]);
  assert.match(st.stan().ustapioneZdanie, /podział poziom/);
  st.przywrocMoje({ ...u, wagi: [] }); // tylko drzewo
  await z.minie(40000);
  assert.deepEqual([dom.widok.cechy.regula.drzewa.poziom, dom.widok.cechy.regula.wagi.a], [{ c: 'NASZE' }, 3]);
  assert.equal(st.stan().ustapione.wagi.length, 1, 'waga dalej czeka na decyzję');
  st.zapomnijUstapione();
  assert.equal(st.stan().ustapione, undefined);
});

test('PS19. doganianie: cudza zmiana nadpisuje naszą niewysłaną → ustapione (nic nie znika po cichu); przeżywa przeładowanie', async () => {
  const lokalny = pamiec();
  const dom = new Atrapa();
  const { st, z } = zbuduj({ dom, lokalny });
  await st.start();
  st.aktReki([m('a', 1, 1)]); await z.minie(10000);
  st.aktReki([m('a', 5, 5)]);
  dom.cudzaZmiana((c) => { c.uklad.miejsca.a = { ...c.uklad.miejsca.a, x: 9, kiedy: '2026-12-10T23:00:00.000Z' }; });
  const w = await st.dogon(dom.akt);
  assert.equal(w.scalono, true);
  assert.deepEqual(st.stan().ustapione.miejsca.map((x) => [x.nasze.x, x.ich.x]), [[5, 9]]);
  const b = zbuduj({ dom, lokalny });
  await b.st.start();
  assert.equal(b.st.stan().ustapione.miejsca[0].nasze.x, 5, 'lista ustąpień leży w pamięci lokalnej');
});

test('PS20. wersja formatu: bez v to wersja 1; nieznane klucze w układzie, wpisie, grupie i regule przechodzą przez scalanie i zapis bez strat', async () => {
  assert.equal(WERSJA_UKLADU, 1);
  assert.equal(normalnyDokument({ uklad: { miejsca: {} } }).uklad.v, 1);
  const { st, z, dom } = zbuduj();
  const obce = { 'x-obce': { cos: [1, 2] } };
  dom.cudzaZmiana((c) => {
    c.uklad = { miejsca: { a: { x: 1, y: 1, z: 'reka', kiedy: 't0', 'x-obce': 7 } }, grupy: [{ id: 'g1', czlonkowie: ['a'], 'x-obce': 'g' }], ...obce };
    c.regula = { v: 1, liczby: { k: 0.3 }, drabina: { szczeble: [1, 2] }, wiazanie: 'mocne', ...obce, drzewa: { poziom: 'P' } };
  });
  await st.start();
  st.aktReki([m('a', 2, 2), g('g1', ['a'], { nazwa: 'N' })]);
  st.regula({ ...st.obraz().regula, drzewa: { poziom: 'P2' } });
  dom.cudzaZmiana((c) => { c.regula.wiazanie = 'mocne'; c.uklad.miejsca.b = { x: 3, y: 3, z: 'agent', 'x-obce': 1 }; }); // wymusza 409 i scalenie
  await z.minie(10000);
  const u = dom.widok.cechy.uklad, r = dom.widok.cechy.regula;
  assert.deepEqual([u.v, u['x-obce'], u.miejsca.a['x-obce'], u.miejsca.a.x, u.grupy[0]['x-obce'], u.grupy[0].nazwa, u.miejsca.b['x-obce']], [1, { cos: [1, 2] }, 7, 2, 'g', 'N', 1]);
  assert.deepEqual([r.liczby, r.drabina, r.wiazanie, r['x-obce'], r.drzewa.poziom], [{ k: 0.3 }, { szczeble: [1, 2] }, 'mocne', { cos: [1, 2] }, 'P2']);
  const w = scalZRaportem(pustyDokument(), { uklad: { v: 1, miejsca: {}, grupy: [], q: 1 }, regula: null }, { uklad: { v: 1, miejsca: {}, grupy: [], z2: 2 }, regula: null });
  assert.deepEqual([w.dokument.uklad.q, w.dokument.uklad.z2], [1, 2]);
});

test('PS21. nieznana wyższa wersja układu w domu: tylko odczyt, dokument nietknięty, pasek to mówi; nic nie idzie do domu', async () => {
  const { st, z, dom, powiedziane } = zbuduj();
  dom.cudzaZmiana((c) => { c.uklad = { v: 2, miejsca: { a: { x: 1, y: 1, nowe: true } }, grupy: [], warstwy: [{ id: 'w1' }] }; });
  const przed = structuredClone(dom.widok);
  const o = await st.start();
  assert.equal(o.miejsca.get('a').x, 1, 'pokazuje, co umie');
  assert.deepEqual([st.stan().tryb, st.stan().powod, st.stan().formatDomu, st.stan().formatZnany], ['tylko-odczyt', 'nowsza-wersja', 2, 1]);
  assert.match(st.stan().zdanie, /tylko do odczytu/);
  assert.ok(powiedziane.some(([k]) => k === 'nowsza-wersja'));
  st.aktReki([m('a', 9, 9)]);
  await z.minie(600000);
  await st.schowaj(); await st.wyslij();
  assert.equal(dom.zapisy.length, 0);
  assert.deepEqual(dom.widok, przed);
  assert.equal((await st.cofnijWersje()).powod, 'nowsza-wersja');
});

test('PS22. liczby granic jako dane: obiekt liczby z kleju, domyślne jak dotąd, stan() je oddaje i działają', async () => {
  const a = zbuduj();
  assert.deepEqual(a.st.stan().liczby, { cisza: 10000, odstep: 30000, odstepOszczedny: 300000, budzetDzienny: 3000, granicaSchowania: 61440 });
  assert.deepEqual(a.st.stan().liczby, { ...LICZBY_DOMYSLNE });
  const b = zbuduj({ liczby: { cisza: 2000, odstep: 5000, nieznana: 1, budzetDzienny: 'x' } });
  assert.deepEqual([b.st.stan().liczby.cisza, b.st.stan().liczby.odstep, b.st.stan().liczby.budzetDzienny, 'nieznana' in b.st.stan().liczby], [2000, 5000, 3000, false]);
  await b.st.start();
  b.st.aktReki([m('a', 1, 1)]);
  await b.z.minie(2000);
  assert.equal(b.dom.zapisy.length, 1, 'cisza z liczb');
});

// --- część 2: prawdziwe jądro domu ---------------------------------------------------------------------------------
async function domPrawdziwy() {
  let t = Date.UTC(2026, 11, 10, 9, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const widok = s.spis({ rodzaj: 'widok/1', limit: 5 }).find((w) => w.cechy.nazwa === 'Start');
  const projekty = [];
  for (let i = 0; i < 29; i++) projekty.push((await s.ruch('jozz', { op: 'przestrzen-projekt-' + i, co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Projekt ' + i } })).rzecz);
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
function naPrawdziwym(d, kto, { wlasciciel = true, lokalny = pamiec(), z = zegar() } = {}) {
  const st = stanPrzestrzeni({ widok: d.widok.id, ...d.transport(kto), lokalny, teraz: z.teraz, zaplanuj: z.zaplanuj, odwolaj: z.odwolaj, wlasciciel, ja: kto, dawcy,
    nowyOp: () => 'prz-op-' + String(++licz).padStart(6, '0') });
  return { st, z, lokalny };
}

test('PD1. kształty: widok/1 zna uklad i regula (dowolne, nieobowiązkowe); miejsce/1 i grupa/1 jak na main; bez nowego pokolenia', async () => {
  const { s } = await domPrawdziwy();
  const kw = s.ksztaltDla('widok/1');
  assert.deepEqual([kw.cechy.uklad.typ, kw.cechy.regula.typ, kw.cechy.uklad.wymagana, kw.cechy.regula.wymagana], ['dowolne', 'dowolne', undefined, undefined]);
  assert.match(kw.opis, /trzyma swój układ/);
  assert.deepEqual(Object.keys(s.ksztaltDla('miejsce/1').cechy), ['widok', 'rzecz', 'x', 'y', 'skala', 'szer', 'wys']);
  assert.deepEqual(Object.keys(s.ksztaltDla('grupa/1').cechy), ['widok', 'znak', 'nazwa', 'czlonkowie', 'gniazda']);
  const { niezgodnosciKsztaltu } = await import('./srodowisko.mjs');
  const dawny = ziarnaDawne({ wlasciciel: 'jozz' }).find((z) => z.nazwa === 'ksztalt-widok').cechy;
  assert.deepEqual(niezgodnosciKsztaltu(dawny, ziarna({ wlasciciel: 'jozz' }).find((z) => z.nazwa === 'ksztalt-widok').cechy), []);
});

// Ziarna sprzed zmiany (tak stoi dziś dom pod jego adresem): kształt widoku bez uklad i regula, z dawnym opisem.
function ziarnaDawne(o) {
  return ziarna(o).map((z) => {
    if (z.nazwa !== 'ksztalt-widok') return z;
    const cechy = structuredClone(z.cechy);
    delete cechy.cechy.uklad; delete cechy.cechy.regula;
    cechy.opis = 'Widok: nazwane ułożenie rzeczy w przestrzeni (np. Start). Sam widok nie trzyma położeń: każde położenie jest osobną rzeczą rodzaju miejsce, więc ma własną historię i autora. Widok leży w obszarze, a jego ustawienia mówią, kto może w nim układać.';
    return { ...z, cechy };
  });
}

test('PD2. właściciel: układ 29 rzeczy i reguła jednym zapisem; czyta je z powrotem; cofnij do wersji oddaje stan sprzed', async () => {
  const d = await domPrawdziwy();
  const { st, z } = naPrawdziwym(d, 'jozz');
  await st.start();
  const nr = d.s.ostatniNr();
  st.aktReki(d.projekty.map((p, i) => m(p, 100 + i * 250, 200, i % 2 ? { szer: 240, wys: 150 } : {})));
  st.regula({ v: 1, miara: 'a28', drzewa: { poziom: ['x'], pion: ['y'] }, wagi: { [d.projekty[0]]: 2 } });
  await z.minie(10000);
  assert.equal(d.s.ostatniNr(), nr + 2, 'jeden ruch = dwa akty');
  const w = d.s.rzecz(d.widok.id);
  assert.equal(Object.keys(w.cechy.uklad.miejsca).length, 29);
  assert.equal(w.cechy.nazwa, 'Start');
  const b = naPrawdziwym(d, 'jozz');
  const o = await b.st.start();
  assert.deepEqual([o.miejsca.get(d.projekty[1]).x, o.miejsca.get(d.projekty[1]).szer, o.regula.wagi[d.projekty[0]]], [350, 240, 2]);
  st.aktReki([m(d.projekty[0], 9999, 9999)]);
  await z.minie(40000);
  const c = await st.cofnijWersje();
  assert.equal(c.ok, true, JSON.stringify(c));
  assert.equal(c.miejsca.get(d.projekty[0]).x, 100);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[0]].x, 100);
  const c2 = await st.cofnijWersje();
  assert.equal(c2.ok, true, JSON.stringify(c2));
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad, undefined, 'widok jak przed pierwszym zapisem');
});

test('PD3. drugie urządzenie ze starą wersją zmienia inną rzecz: 409, scalenie, w domu są obie zmiany', async () => {
  const d = await domPrawdziwy();
  const a = naPrawdziwym(d, 'jozz');
  await a.st.start();
  a.st.aktReki([m(d.projekty[0], 1, 1), m(d.projekty[1], 2, 2)]);
  await a.z.minie(10000);
  const b = naPrawdziwym(d, 'jozz');
  await b.st.start();
  a.st.aktReki([m(d.projekty[0], 500, 500)]);
  await a.z.minie(40000);
  b.st.aktReki([m(d.projekty[1], 700, 700)]); // b ma starą wersję
  await b.z.minie(10000);
  assert.equal(b.st.licznik.kolizji, 1);
  const u = d.s.rzecz(d.widok.id).cechy.uklad.miejsca;
  assert.deepEqual([u[d.projekty[0]].x, u[d.projekty[1]].x], [500, 700]);
  assert.equal(b.st.stan().wKolejce, false);
});

test('PD4. agent bez prawa: cały układ idzie jako propozycja, stan tego nie udaje', async () => {
  const d = await domPrawdziwy();
  const { st, z } = naPrawdziwym(d, 'agent-a');
  await st.start();
  st.aktReki([m(d.projekty[0], 5, 6, { zrodlo: 'agent' })]);
  await z.minie(10000);
  assert.deepEqual([st.stan().tryb, st.stan().powod], ['odmowa', 'propozycja']);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad, undefined);
  const p = d.s.spis({ rodzaj: 'propozycja/1' })[0];
  assert.equal(p.cechy.tresc.cechy.uklad.miejsca[d.projekty[0]].z, 'agent');
});

test('PD5. gość czyta układ i regułę właściciela; niczego nie zapisuje', async () => {
  const d = await domPrawdziwy();
  const w = naPrawdziwym(d, 'jozz');
  await w.st.start();
  w.st.aktReki([m(d.projekty[2], 10, 20)]);
  w.st.regula({ v: 1, miara: 'c' });
  await w.z.minie(10000);
  const g2 = naPrawdziwym(d, null, { wlasciciel: false });
  const o = await g2.st.start();
  assert.deepEqual([o.miejsca.get(d.projekty[2]).x, o.regula.miara], [10, 'c']);
  const nr = d.s.ostatniNr();
  g2.st.aktReki([m(d.projekty[2], 50, 50)]);
  await g2.z.minie(600000);
  assert.equal(d.s.ostatniNr(), nr);
  assert.equal(g2.st.stan().tryb, 'gosc');
});

test('PD6. dom, który już stoi: zasiew odświeża kształt widoku sam; zapis układu przechodzi i przed odświeżeniem', async () => {
  let t = Date.UTC(2026, 11, 10, 9, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarnaDawne({ wlasciciel: 'jozz' }));
  const w = s.spis({ rodzaj: 'widok/1', limit: 5 }).find((x) => x.cechy.nazwa === 'Start');
  const przed = await s.ruch('jozz', { op: 'przestrzen-przed-ksztaltem', co: 'poloz', rodzaj: 'widok/1', rzecz: w.id, wersja: w.wersja, cechy: { ...w.cechy, uklad: { miejsca: {}, grupy: [] } } });
  assert.equal(przed.ok, true, JSON.stringify(przed));
  assert.deepEqual(przed.nieznane_cechy, ['uklad']);
  const zrobione = await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  assert.ok(zrobione.includes('ksztalt-widok (odświeżone)'), JSON.stringify(zrobione));
  assert.equal(s.ksztaltDla('widok/1').cechy.uklad.typ, 'dowolne');
  assert.deepEqual(await s.zasiej(ziarna({ wlasciciel: 'jozz' })), []);
});

test('PD7. prawdziwe jądro: dwa urządzenia ruszają tę samą rzecz; przegrany widzi ustapione, przywrocMoje → w domu jego wersja', async () => {
  const d = await domPrawdziwy();
  const a = naPrawdziwym(d, 'jozz');
  await a.st.start();
  a.st.aktReki([m(d.projekty[0], 1, 1)]);
  await a.z.minie(10000);
  const b = naPrawdziwym(d, 'jozz', { z: zegar(Date.UTC(2026, 11, 10, 12, 5, 0)) }); // drugie urządzenie, później
  await b.st.start();
  a.st.aktReki([m(d.projekty[0], 100, 100)]); // a: 12:00:10, czeka na odstęp
  b.st.aktReki([m(d.projekty[0], 200, 200)]); // b: 12:05:00, nowsze
  await b.z.minie(10000);
  await a.z.minie(40000);
  assert.equal(a.st.licznik.kolizji, 1);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[0]].x, 200, 'nowsze wygrało');
  const u = a.st.stan().ustapione.miejsca[0];
  assert.deepEqual([u.nasze.x, u.ich.x], [100, 200]);
  a.st.przywrocMoje();
  await a.z.minie(40000);
  assert.equal(d.s.rzecz(d.widok.id).cechy.uklad.miejsca[d.projekty[0]].x, 100, 'po przywróceniu w domu jego wersja');
});

test('skład kafli (regula.sklad) scala się po częściach: dwa urządzenia zmieniają co innego i oba wybory zostają', () => {
  const dok = (sklad) => ({ uklad: { v: 1, miejsca: {}, grupy: [] }, regula: { v: 1, miara: 'a28', ...(sklad ? { sklad } : {}) } });
  const { dokument, ustapione } = scalZRaportem(dok({ opis: 'nigdy' }), dok({ opis: 'nigdy', obraz: 'zawsze' }), dok({ opis: 'nigdy', zycie: 'nigdy' }), { nasz: '2026-12-24T10:00:00Z', ich: '2026-12-24T11:00:00Z' });
  assert.deepEqual(dokument.regula.sklad, { opis: 'nigdy', obraz: 'zawsze', zycie: 'nigdy' });
  assert.equal(ustapione.reszta.length, 0, 'nikt nikomu nie ustąpił');
  // ta sama część wybrana inaczej: wygrywa późniejszy zapis, a raport mówi, co ustąpiło
  const x = scalZRaportem(dok(null), dok({ opis: 'zawsze' }), dok({ opis: 'nigdy' }), { nasz: '2026-12-24T10:00:00Z', ich: '2026-12-24T11:00:00Z' });
  assert.equal(x.dokument.regula.sklad.opis, 'nigdy');
  assert.deepEqual(x.ustapione.reszta.map((r) => [r.klucz, r.id, r.nasze, r.ich]), [['sklad', 'opis', 'zawsze', 'nigdy']]);
});

// Druga linia, 25 XII: strona weszła, dom akurat milczał, on przestawił kafel i zmienił rodzinę. Gdy dom się odezwał, jego ruch ginął, a do domu szła stara treść.
const zUkladem = () => { const dom = new Atrapa(); dom.zapisz({ nazwa: 'Start', uklad: { miejsca: { a: { x: 1, y: 1, z: 'reka' }, b: { x: 2, y: 2, z: 'reka' }, c: { x: 3, y: 3, z: 'reka' } }, grupy: [] }, regula: { v: 1, miara: 'a28', rodziny: { stary: 'f1' } } }, 'jozz', '2026-12-10T09:00:00.000Z'); return dom; };
test('PS23. ruch zrobiony, zanim dom pierwszy raz odpowiedział, zostaje: wchodzi do jego układu z domu, a sąsiadów rozsuniętych na cudzym obrazie nie niesie', async () => {
  const dom = zUkladem(), { st, z } = zbuduj({ dom }); dom.wymus = [{ czytaj: 1, siec: 1 }]; await st.start(); assert.equal(st.stan().wersja, null);
  st.aktReki([m('a', 50, 60), m('b', 90, 90, { zrodlo: 'regula' })]); st.regula({ v: 1, miara: 'a28', rodziny: { nowy: 'moja:x' } }); await z.minie(60000);
  const w = dom.widok.cechy; assert.deepEqual([w.uklad.miejsca.a.x, w.uklad.miejsca.a.y], [50, 60]); assert.deepEqual([w.uklad.miejsca.b.x, w.uklad.miejsca.c.x], [2, 3], 'reszta jego układu stoi'); assert.deepEqual(w.regula.rodziny, { stary: 'f1', nowy: 'moja:x' }); assert.equal(st.stan().wKolejce, false);
});
test('PS23b. ten sam ruch, gdy pierwszy odzywa się dom pytany przy wysyłaniu: strona dowiaduje się o scalonym układzie przed zapisem, nie dopiero po przeładowaniu', async () => {
  const dom = zUkladem(), { st, z } = zbuduj({ dom, pytajDalej: true }); dom.wymus = [1, 2].map(() => ({ czytaj: 1, siec: 1 })); await st.start(); const widziane = []; st.naZmiane(() => widziane.push([st.dokument.uklad.miejsca.a?.x, st.dokument.uklad.miejsca.b?.x, dom.zapisy.length]));
  st.aktReki([m('a', 50, 60)]); await z.minie(60000); assert.ok(widziane.some(([a, b, n]) => a === 50 && b === 2 && n === 0), JSON.stringify(widziane)); assert.equal(dom.widok.cechy.uklad.miejsca.b.x, 2);
});
test('PS24. dom milczy przy wejściu: Start pyta dalej sam i staje taki, jaki leży w domu; bez jego ruchów nic nie idzie do domu', async () => {
  const dom = zUkladem(); let narysowany = 0; const { st, z, powiedziane } = zbuduj({ dom, pytajDalej: true }); dom.wymus = [1, 2, 3].map(() => ({ czytaj: 1, siec: 1 })); await st.start(); assert.equal(st.stan().powod, 'odczyt'); assert.equal(st.dokument.uklad.miejsca.a, undefined); let odcisk = JSON.stringify(st.dokument); st.naZmiane(() => queueMicrotask(() => { const o = JSON.stringify(st.dokument); if (o !== odcisk) { odcisk = o; narysowany++; } })); // tak rysuje strona (dom.mjs, zDomu)
  await z.minie(5000); assert.equal(narysowany, 0); await z.minie(60000); assert.equal(narysowany, 1); assert.equal(st.dokument.uklad.miejsca.a.x, 1); assert.ok(!st.stan().powod); assert.equal(dom.zapisy.length, 0); assert.equal(powiedziane.filter(([k]) => k === 'odczyt').length, 1); await z.minie(600000); assert.equal(narysowany, 1, 'raz');
});
test('PS25. jedno zgubione pytanie to jeszcze nie „dom nie odpowiada”, a cofnięcie wersji dalej stawia treść domu zamiast naszej', async () => {
  const dom = zUkladem(), { st, z, powiedziane } = zbuduj({ dom, probyOdczytu: [700, 2200] }); dom.wymus = [{ czytaj: 1, siec: 1 }]; const start = st.start(); await new Promise((r) => setImmediate(r)); await z.minie(5000); await start; assert.equal(powiedziane.length, 0); assert.equal(st.dokument.uklad.miejsca.a.x, 1);
  st.aktReki([m('a', 50, 60)]); await z.minie(30000); assert.equal(dom.widok.cechy.uklad.miejsca.a.x, 50); const w = await st.cofnijWersje(); assert.ok(w.ok); assert.equal(st.dokument.uklad.miejsca.a.x, 1); assert.equal(st.stan().wKolejce, false);
});
