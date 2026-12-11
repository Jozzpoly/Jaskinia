// Zgranie modelu i zapisu Przestrzeni (runda 3): prawdziwy twarz/przestrzen/model.mjs + prawdziwy twarz/przestrzen/stan.mjs
// + prawdziwy silnik ręki, dom jako atrapa w pamięci (ta sama budowa co w worker/przestrzen-stan.test.mjs, część 1).
// Sprawdza drogę: ręka → model.zAktuReki → stan.aktReki → stan.miejsca()/grupy() → model.ukladStaly, regułę z drzewami
// przez wysyłkę i odczyt (JSON, jak z domu), dwa urządzenia z 409 i scaleniem, przeładowanie karty z niewysłanym.
// Napisał budowniczy linii Fable, 10 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as uklad from '../public/start/uklad.mjs';
import * as reka from '../public/reka-silnik.mjs';
import * as drabina from '../public/start/drabina.mjs';
import { ZnaneAkty } from '../public/warsztat/doganianie.mjs';
import { utworzModel } from '../twarz/przestrzen/model.mjs';
import { stanPrzestrzeni } from '../twarz/przestrzen/stan.mjs';
import { PROJEKTY, RODZINY } from './przestrzen-dane.mjs';

const M = utworzModel({ uklad, reka, drabina });
const W = 'widok-start-000000000000000';
const OKNO = { w: 1920, h: 1046 };

// --- atrapa domu (jedna rzecz widoku z historią) i zegar; wzór: worker/przestrzen-stan.test.mjs ----------------------------
class Atrapa {
  constructor() {
    this.akt = 10; this.zapisy = []; this.wymus = []; this.opy = new Map();
    this.widok = { id: W, rodzaj: 'widok/1', cechy: { nazwa: 'Start' }, wersja: 10, zmieniono: '2026-12-10T08:00:00.000Z', zmienil: 'jozz' };
  }
  zapisz(cechy, kto = 'jozz') {
    this.akt += 2;
    this.widok = { ...this.widok, cechy: JSON.parse(JSON.stringify(cechy)), wersja: this.akt, zmienil: kto, zmieniono: new Date(Date.UTC(2026, 11, 10, 8) + this.akt * 1000).toISOString() };
  }
  async czytaj(sciezka) {
    const [trasa, q] = sciezka.split('?');
    const p = new URLSearchParams(q);
    if (trasa === 'puls') return { status: 200, odp: { ok: true, akt: this.akt } };
    if (trasa === 'rzecz') return p.get('id') === W ? { status: 200, odp: JSON.parse(JSON.stringify({ ok: true, rzecz: this.widok })) } : { status: 404, odp: { ok: false } };
    const l = p.has('po') && this.widok.wersja <= Number(p.get('po')) ? [] : [JSON.parse(JSON.stringify(this.widok))];
    return { status: 200, odp: { ok: true, rzeczy: l, razem: l.length, wszystko: true, akt: this.akt } };
  }
  async pisz(c) {
    this.zapisy.push(JSON.parse(JSON.stringify(c)));
    const w = this.wymus.length ? this.wymus.shift() : null;
    if (w && w.siec) throw new Error('sieć');
    if (c.wersja !== this.widok.wersja) return { status: 409, odp: { ok: false, blad: 'rzecz zmieniła się po Twoim odczycie', wersja: this.widok.wersja } };
    this.zapisz(c.cechy);
    return { status: 200, odp: { ok: true, skutek: 'polozone', rzecz: W, wersja: this.akt }, koszt: 'wiersze-czytane=13; wiersze-zapisane=18' };
  }
}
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
function karta({ dom, lokalny = pamiec(), z = zegar() }) {
  const st = stanPrzestrzeni({ widok: W, czytaj: (s) => dom.czytaj(s), pisz: (c, o) => dom.pisz(c, o), lokalny, teraz: z.teraz, zaplanuj: z.zaplanuj, odwolaj: z.odwolaj,
    nowyOp: () => 'op-z-' + String(++licz).padStart(6, '0'), wlasciciel: true, ja: 'jozz', dawcy: { ZnaneAkty } });
  return { st, z, lokalny };
}
const staly = (miejsca) => M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
const kont = (st) => ({ rzeczy: PROJEKTY, staly: st, okno: OKNO, miara: 'c' });
const posortowane = (m) => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
const sr = (p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });

// Silnik ręki zbudowany z tego, co widzi model po odczycie stanu; akt silnika idzie do stanu przez model.
function zReki(st, stA) {
  const R = new reka.Reka({ ...M.stanDlaReki(stA, [...st.grupy().values()]) });
  const akty = [];
  R.naAkt((a) => akty.push(a));
  const przekaz = () => { const a = akty.splice(0); for (const akt of a) st.aktReki(M.zAktuReki(akt, { widok: W, miejsca: st.miejsca(), grupy: [...st.grupy().values()] })); return a.length; };
  return { R, przekaz };
}
const ciagnij = (R, [x0, y0], [x1, y1], mod = {}) => {
  R.wcisniecie({ sx: x0, sy: y0, przycisk: 0, ...mod });
  for (let i = 1; i <= 6; i++) R.ruch({ sx: x0 + ((x1 - x0) * i) / 6, sy: y0 + ((y1 - y0) * i) / 6, przyciski: 1 });
  R.puszczenie({ sx: x1, sy: y1 });
};
// położenia i rozmiary z ręki = położenia i rozmiary z modelu po drodze przez stan (do 1e-9 px: środek ↔ róg to dzielenie)
function zgodne(R, st, opis) {
  const S = staly(st.miejsca());
  let najw = 0;
  for (const r of R.stan().rzeczy) {
    const p = S.prostokaty.get(r.id);
    for (const k of ['x', 'y', 'w', 'h']) najw = Math.max(najw, Math.abs(p[k] - r[k]));
  }
  assert.ok(najw <= 1e-9, `${opis}: model po stanie różni się od ręki o ${najw} px`);
  const gr = new Map(R.stan().grupy.map((g) => [g.id, g.czlonkowie.slice().sort()]));
  const gs = new Map([...st.grupy().values()].map((g) => [g.znak, g.czlonkowie.slice().sort()]));
  assert.deepEqual(posortowane(gs), posortowane(gr), `${opis}: grupy`);
  return najw;
}

test('Z-a) akt silnika ręki → zAktuReki → stan.aktReki → stan.miejsca()/grupy() → ukladStaly: te same położenia, rozmiary i grupy co w silniku (do 1e-9 px)', async () => {
  const dom = new Atrapa(), { st, z } = karta({ dom });
  await st.start();
  const { R, przekaz } = zReki(st, staly(st.miejsca()));
  const S0 = staly(st.miejsca());
  const c = (id) => { const p = S0.prostokaty.get(id); return [p.x + p.w / 2, p.y + p.h / 2]; };
  const wyniki = [];
  // jedna rzecz w puste miejsce (nad wszystkim)
  R.zaznacz(['p01']); ciagnij(R, c('p01'), [c('p01')[0], -600]);
  assert.equal(przekaz(), 1, 'jeden akt');
  assert.ok(Math.abs(st.miejsca().get('p01').y - -600) < 1e-9, 'p01 w stanie na nowym miejscu');
  wyniki.push(['jedna', zgodne(R, st, 'przesunięcie jednej')]);
  // wiele naraz (ramka zaznaczenia przez zaznacz) daleko w prawo, ze stykiem
  R.zaznacz(['p02', 'p03', 'p04']); ciagnij(R, c('p02'), [c('p02')[0] + 2400, c('p02')[1]]);
  assert.equal(przekaz(), 1);
  for (const id of ['p02', 'p03', 'p04']) assert.ok(Math.abs(st.miejsca().get(id).x - (c(id)[0] + 2400)) < 1e-9, `${id} przesunięta o 2400`);
  wyniki.push(['wiele', zgodne(R, st, 'przesunięcie wielu')]);
  // zmiana rozmiaru: prawy bok p01 o +60
  const p1 = R.stan().rzeczy.find((r) => r.id === 'p01');
  R.zaznacz(['p01']); ciagnij(R, [p1.x + p1.w + 2, p1.y + p1.h / 2], [p1.x + p1.w + 62, p1.y + p1.h / 2]);
  przekaz(); wyniki.push(['rozmiar', zgodne(R, st, 'zmiana rozmiaru')]);
  assert.equal(st.miejsca().get('p01').szer, p1.w + 60);
  // potem samo przesunięcie p01: rozmiar z ręki zostaje
  ciagnij(R, [p1.x + 20, p1.y + 20], [p1.x + 20, p1.y - 180]);
  przekaz(); wyniki.push(['ruch po rozmiarze', zgodne(R, st, 'ruch po rozmiarze')]);
  // zgrupowanie i rozgrupowanie
  R.zaznacz(['p10', 'p11']); R.grupuj();
  przekaz();
  assert.equal(st.grupy().size, 1);
  wyniki.push(['grupuj', zgodne(R, st, 'zgrupowanie')]);
  const gid = R.stan().grupy[0].id;
  // grupa jedzie jak jedna rzecz
  const g0 = R.stan().grupy[0].obrys;
  R.zaznacz([gid]); ciagnij(R, [g0.x + 20, g0.y + 20], [g0.x + 20, g0.y + 1400]);
  przekaz(); wyniki.push(['grupa w ruchu', zgodne(R, st, 'ruch grupy')]);
  R.zaznacz([gid]); R.rozgrupuj();
  przekaz(); wyniki.push(['rozgrupuj', zgodne(R, st, 'rozgrupowanie')]);
  // po wysyłce i odczycie w nowej karcie to samo
  await z.minie(10000);
  const b = karta({ dom });
  await b.st.start();
  zgodne(R, b.st, 'druga karta po odczycie z domu');
  assert.equal(st.grupy().size, 0);
  console.log(`[Z-a] miejsc z ręki w stanie: ${st.miejsca().size}`);
  console.log('[Z-a] największa różnica ręka ↔ model po stanie: ' + wyniki.map(([k, v]) => `${k} ${v.toExponential(1)} px`).join(', '));
});

test('Z-b) reguła z drzewami po przesunCiecie, zamien, wstawObok → stan.regula → wysyłka → odczyt w nowej karcie (JSON) → ukladCiekly bit w bit', async () => {
  const dom = new Atrapa(), { st, z } = karta({ dom });
  await st.start();
  const S = staly(st.miejsca()), k = kont(S);
  let { regula, uklad: u } = M.stanCiekly({ v: 1 }, k);
  const cc = u.ciecia[3];
  regula = M.przesunCiecie(regula, cc.sciezka, cc.udzial * 1.07, k);
  regula = M.zamien(regula, 'p02', 'p20', k);
  regula = M.wstawObok(regula, 'p05', 'p09', 'e', k);
  regula = M.stanCiekly(regula, { ...k, okno: { w: 700, h: 1100 } }).regula; // druga postura
  const przed = M.stanCiekly(regula, k).uklad, przedPion = M.stanCiekly(regula, { ...k, okno: { w: 700, h: 1100 } }).uklad;
  st.regula(regula);
  await z.minie(10000);
  assert.ok(dom.widok.cechy.regula && dom.widok.cechy.regula.drzewa.poziom && dom.widok.cechy.regula.drzewa.pion);
  const b = karta({ dom });
  const o = await b.st.start();
  assert.deepStrictEqual(o.regula, JSON.parse(JSON.stringify(regula)));
  const S2 = staly(b.st.miejsca()), k2 = kont(S2);
  const po = M.stanCiekly(o.regula, k2), poPion = M.stanCiekly(o.regula, { ...k2, okno: { w: 700, h: 1100 } });
  assert.equal(po.regula, o.regula, 'odczytana reguła nie wymaga przebudowy ani dopasowania');
  assert.deepStrictEqual(posortowane(po.uklad.prostokaty), posortowane(przed.prostokaty));
  assert.deepStrictEqual(posortowane(poPion.uklad.prostokaty), posortowane(przedPion.prostokaty));
  assert.deepStrictEqual(po.uklad.dzielnice, przed.dzielnice);
});

async function dwaUrzadzenia(zmianaA, zmianaB) {
  const dom = new Atrapa();
  const a = karta({ dom }), z = a.z;
  await a.st.start();
  const k = kont(staly(a.st.miejsca()));
  const baza = M.stanCiekly({ v: 1 }, k).regula;
  a.st.regula(baza);
  await z.minie(10000);
  const b = karta({ dom, z });
  await b.st.start();
  const rA = zmianaA(baza, k), rB = zmianaB(baza, k);
  a.st.regula(rA);
  b.st.regula(rB);
  await z.minie(45000);
  await z.minie(45000);
  const c = karta({ dom });
  const o = await c.st.start();
  return { dom, rA, rB, baza, wynik: o.regula, k, zapisy: dom.zapisy.length, stanA: a.st.stan(), stanB: b.st.stan() };
}
function poprawna(regula, k) {
  for (const [P, d] of Object.entries(regula.drzewa)) {
    const okno = P === 'poziom' ? OKNO : { w: 700, h: 1100 };
    const u = M.ukladCiekly({ ...k, okno, regula, postura: P });
    assert.equal(u.prostokaty.size, PROJEKTY.length, `${P}: każda rzecz ma kafel`);
    let suma = 0;
    for (const [id, c] of u.komorki) { suma += c.w * c.h; assert.ok(c.w >= 0 && c.h >= 0, id); }
    for (const dz of u.dzielnice) if (dz.naglowek) suma += dz.naglowek.w * dz.naglowek.h;
    assert.ok(Math.abs(suma - okno.w * okno.h) <= 1e-6 * okno.w * okno.h, `${P}: okno wypełnione (${suma})`);
    const ids = new Set(); const idz = (n) => { if ('r' in n) { assert.ok(!ids.has(n.r), `${n.r} dwa razy`); ids.add(n.r); } else if ('g' in n) idz(n.w); else { idz(n.a); idz(n.b); } };
    idz(d.korzen);
    assert.equal(ids.size, PROJEKTY.length, `${P}: każdy liść raz`);
  }
}

test('Z-c) dwa urządzenia: jedno zmienia drzewo (zamiana), drugie wagi (linia) → 409 → scal → drzewo całe z jednej strony, wagi z drugiej, układ wypełnia okno', async () => {
  const lin = (r, k) => { const u = M.stanCiekly(r, k).uklad; const cc = u.ciecia[2]; return M.przesunCiecie(r, cc.sciezka, cc.udzial * 0.9, k); };
  const zam = (r, k) => M.zamien(r, 'p03', 'p21', k);
  const w = await dwaUrzadzenia(zam, lin);
  assert.ok(w.zapisy >= 3, `zapisy: ${w.zapisy}`);
  assert.deepEqual([w.stanA.wKolejce, w.stanB.wKolejce], [false, false]);
  assert.equal(JSON.stringify(w.wynik.drzewa.poziom), JSON.stringify(w.rA.drzewa.poziom), 'drzewo z urządzenia, które je zmieniło');
  assert.deepEqual(w.wynik.wagi, w.rB.wagi, 'wagi z urządzenia, które przesunęło linię');
  poprawna(w.wynik, w.k);
  // oba zmieniają drzewo tej samej postury: całe drzewo z jednej strony, nigdy mieszanka
  const w2 = await dwaUrzadzenia(zam, (r, k) => M.wstawObok(r, 'p01', 'p25', 's', k));
  const s = JSON.stringify(w2.wynik.drzewa.poziom);
  assert.ok(s === JSON.stringify(w2.rA.drzewa.poziom) || s === JSON.stringify(w2.rB.drzewa.poziom), 'drzewo jest mieszanką');
  poprawna(w2.wynik, w2.k);
  console.log(`[Z-c] drzewo + linia: ${w.zapisy} zapisów (z kolizją), wynik poprawny; dwa drzewa: wygrało ${s === JSON.stringify(w2.rA.drzewa.poziom) ? 'pierwsze' : 'drugie'} urządzenie w całości`);
});

test('Z-d) przeładowanie karty z niewysłanymi zmianami: po start() model dostaje to samo, co przed przeładowaniem', async () => {
  const dom = new Atrapa(), lokalny = pamiec();
  const a = karta({ dom, lokalny });
  await a.st.start();
  const { R, przekaz } = zReki(a.st, staly(a.st.miejsca()));
  const S0 = staly(a.st.miejsca());
  const p = S0.prostokaty.get('p07');
  R.zaznacz(['p07']); ciagnij(R, [p.x + p.w / 2, p.y + p.h / 2], [p.x + p.w / 2 + 3000, p.y + p.h / 2]);
  R.zaznacz(['p12', 'p13']); R.grupuj();
  przekaz();
  let { regula } = M.stanCiekly({ v: 1 }, kont(staly(a.st.miejsca())));
  regula = M.zamien(regula, 'p04', 'p18', kont(staly(a.st.miejsca())));
  a.st.regula(regula);
  dom.wymus.push({ siec: true });
  await a.z.minie(10000);
  assert.equal(a.st.stan().wKolejce, true, 'wysyłka nie przeszła');
  const przed = { miejsca: a.st.miejsca(), grupy: a.st.grupy(), regula: a.st.obraz().regula };
  const b = karta({ dom, lokalny });
  const o = await b.st.start();
  const bez = (m) => new Map([...m].map(([id, x]) => { const { wersja, ...r } = x; void wersja; return [id, r]; }));
  assert.deepStrictEqual(posortowane(bez(o.miejsca)), posortowane(bez(przed.miejsca)));
  assert.deepStrictEqual(posortowane(o.grupy), posortowane(przed.grupy));
  assert.deepStrictEqual(o.regula, przed.regula);
  const S1 = staly(przed.miejsca), S2 = staly(o.miejsca);
  assert.deepStrictEqual(posortowane(S2.prostokaty), posortowane(S1.prostokaty));
  assert.deepStrictEqual(posortowane(M.stanCiekly(o.regula, kont(S2)).uklad.prostokaty), posortowane(M.stanCiekly(przed.regula, kont(S1)).uklad.prostokaty));
  // i po chwili idzie do domu
  await b.z.minie(10000);
  assert.equal(b.st.stan().wKolejce, false);
  assert.deepStrictEqual(dom.widok.cechy.regula, JSON.parse(JSON.stringify(przed.regula)));
  void sr;
});

test('Z-e) runda 4 przez prawdziwy stan: rozmiar z ręki przeżywa zmianę danych, „rozmiar znów z miary” zdejmuje w/h, wiązanie „razem” i puszczenie przy t = 0,3 idą przez aktReki bez nowego kodu', async () => {
  const dom = new Atrapa(), { st, z } = karta({ dom });
  await st.start();
  const S0 = staly(st.miejsca());
  const { R, przekaz } = zReki(st, S0);
  const p = S0.prostokaty.get('p06');
  R.zaznacz(['p06']); ciagnij(R, [p.x + 5, p.y + 5], [p.x + 5, p.y - 900]);
  przekaz();
  assert.deepEqual([st.miejsca().get('p06').szer, st.miejsca().get('p06').wys], [p.w, p.h], 'rozmiar zapisany z miejscem');
  const dane = PROJEKTY.map((x) => ({ ...x, miary: { ...x.miary, c: x.miary.c * 1.5 + 40 } }));
  const zDanymi = M.ukladStaly({ rzeczy: dane, miejsca: st.miejsca(), rodziny: RODZINY, miara: 'c' });
  assert.deepStrictEqual(zDanymi.prostokaty.get('p06'), staly(st.miejsca()).prostokaty.get('p06'), 'nowe dane nie ruszają rzeczy z ręki');
  // rozmiar znów z miary: zapis gubi w/h, miejsce zostaje
  st.aktReki([M.rozmiarZnowZMiary('p06', st.miejsca().get('p06'), { widok: W })]);
  assert.equal(st.miejsca().get('p06').szer, undefined);
  assert.ok(st.miejsca().has('p06'));
  // wiązanie razem: zamiana w mozaice wymienia też środki miejsc stałych
  const k = { ...kont(staly(st.miejsca())), widok: W };
  const { regula } = M.stanCiekly({ v: 1, wiazanie: 'razem' }, k);
  const ruch = M.ruchMozaiki(regula, { co: 'zamien', a: 'p02', b: 'p20' }, k);
  st.aktReki(ruch.zmiany); st.regula(ruch.regula);
  const S1 = staly(st.miejsca());
  assert.deepStrictEqual(sr(S1.prostokaty.get('p02')), sr(k.staly.prostokaty.get('p20')));
  // puszczenie przy t = 0,3: zmiany z miejsceZUpuszczenia przez stan dają ten sam stan stały co osiadzie
  const kam = { x: -50, y: -20, k: 0.6 };
  const c = M.stanCiekly(ruch.regula, kont(S1)).uklad;
  const D = M.przejscie(M.naEkran(S1.prostokaty, kam), c, 0.3).get('p09');
  const pusc = M.miejsceZUpuszczenia({ pokazane: { id: 'p09', prostokat: { ...D, x: D.x + 120 } }, staly: S1, kamera: kam, widok: W });
  const o = M.osiadzie({ rzeczy: PROJEKTY, miejsca: st.miejsca(), nowe: pusc.miejsca, rodziny: RODZINY, miara: 'c', regula: ruch.regula, okno: OKNO, kamera: kam, t: 0.3 });
  st.aktReki(pusc.zmiany);
  assert.deepStrictEqual(posortowane(staly(st.miejsca()).prostokaty), posortowane(o.staly.prostokaty));
  // i wszystko wraca z domu
  await z.minie(10000);
  const b = karta({ dom });
  await b.st.start();
  assert.deepStrictEqual(posortowane(staly(b.st.miejsca()).prostokaty), posortowane(o.staly.prostokaty));
  assert.equal(JSON.stringify(b.st.obraz().regula), JSON.stringify(ruch.regula));
});
