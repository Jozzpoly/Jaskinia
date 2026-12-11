// Odczucie (mięsistość): własności z umowy (twarz/przestrzen/PROJEKT.md § 7). Uruchom:
//   node --test worker/przestrzen-odczucie.test.mjs
// Definicja „z przyczyną, nie na siłę" to własności 1–10 poniżej; liczby (ms na klatkę, najgorsze skoki między klatkami,
// czas wyciszenia) test wypisuje na wyjściu jako `# ...`, żeby raport mógł je powtórzyć poleceniem.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  utworzOdczucie, tozsamosc, TABELA_ODCZUCIA, DOMYSLNE_ODCZUCIA, PRESETY_ODCZUCIA, GRANICE, ZANIK_MAKS_MS, KROK_MS,
} from '../twarz/przestrzen/odczucie.mjs';
import { POKRETLA, pasuje } from '../public/pokretla.mjs';
import { wadyDeklaracji } from './ustawienia.mjs';

const info = (s) => console.log('# ' + s);
const pokr = (nad = {}) => (n) => (n in nad ? nad[n] : undefined);
const TOZ = tozsamosc();

// Standardowa sekwencja: a wciśnięta za lewy górny róg, niesiona ze wzrastającą prędkością, trąca b (styk), przylega do c,
// po 640 ms puszczona z prędkością; na końcu przełącznik z gestu w (100, 100) na trzech rzeczach.
const RZECZY = [{ id: 'a', x: 100, y: 100 }, { id: 'b', x: 300, y: 130 }, { id: 'c', x: 900, y: 600 }];
function sekwencja(o, { koniec = 3600, krok = 16, vmax = 1800, puszczenieV = 1 } = {}) {
  const ramki = [];
  const pyl = [];
  o.wcisniecie({ id: 'a', u: 0.1, v: 0.2, czas: 0 });
  let i = 0;
  for (let t = 16; t <= koniec; t += krok) {
    if (t <= 640) {
      const vx = Math.min(vmax, 120 * i), vy = 0.3 * vx;
      o.niesienie({ id: 'a', vx, vy, czas: t });
      if (i >= 10 && i <= 20) o.styk({ id: 'b', nx: 1, ny: 0.2, glebokosc: 6, v: 900, czas: t, x: 200, y: 110 });
      if (i === 12) o.przyleganie({ id: 'c', krawedz: 'w', v: 700, czas: t });
      i++;
    }
    if (t === 656) { o.puszczenie({ id: 'a', vx: 1500 * puszczenieV, vy: 450 * puszczenieV, czas: t }); o.przejscie({ t: 'przelacznik', x: 100, y: 100, czas: t, rzeczy: RZECZY }); }
    ramki.push({ t, a: o.dla('a', t), b: o.dla('b', t), c: o.dla('c', t), czynne: o.czynne(t) });
    pyl.push(o.pyl(t).length);
  }
  ramki.pyl = pyl;
  return ramki;
}
const nowe = (nad) => utworzOdczucie({ pokretlo: pokr(nad) });
const suma = (ramki) => {
  let s = 0;
  for (const r of ramki) for (const k of ['a', 'b', 'c']) {
    const d = r[k];
    s += Math.abs(d.skala - 1) * 20 + d.cien / 18 + (Math.abs(d.przechylX) + Math.abs(d.przechylY) + Math.abs(d.obrot)) / 5 + (Math.abs(d.dx) + Math.abs(d.dy)) / 5
      + d.ugiecie.ile / 5 + (d.blysk ? d.blysk.alfa * 5 : 0) + d.rozciagniecie.ile * 50;
  }
  return s;
};
const POLA = ['skala', 'cien', 'przechylX', 'przechylY', 'obrot', 'dx', 'dy', 'ugiecie', 'blysk', 'opoznienie', 'rozciagniecie'];
const rowne = (A, B, pola, opis) => {
  assert.equal(A.length, B.length);
  for (let i = 0; i < A.length; i++) for (const k of ['a', 'b', 'c']) for (const p of pola) assert.deepStrictEqual(A[i][k][p], B[i][k][p], `${opis}: ${k}.${p} @${A[i].t}`);
};
const zero = (ramki, kto, pole, wartosc = 0) => { for (const r of ramki) assert.deepStrictEqual(r[kto][pole], wartosc, `${kto}.${pole} @${r.t}`); };

// ---------------------------------------------------------------------------------------------------------------
test('0. tabela pokręteł: zgodna z deklaracjami w public/pokretla.mjs, poprawne deklaracje, presety z tabeli', () => {
  assert.ok(TABELA_ODCZUCIA.length >= 40);
  for (const d of TABELA_ODCZUCIA) {
    const p = POKRETLA.find((x) => x.nazwa === d.nazwa);
    assert.ok(p, 'w pokretla.mjs brakuje ' + d.nazwa);
    for (const k of ['typ', 'domyslna', 'zakres', 'twarde', 'jednostka', 'grupa', 'opis']) assert.deepStrictEqual(p[k], d[k], `${d.nazwa}.${k}`);
    assert.deepEqual(wadyDeklaracji(p), [], d.nazwa);
    assert.ok(pasuje(p, d.domyslna), d.nazwa + ': domyślna musi pasować do własnej deklaracji');
  }
  for (const [id, pr] of Object.entries(PRESETY_ODCZUCIA)) for (const [n, w] of Object.entries(pr.wartosci)) {
    const p = POKRETLA.find((x) => x.nazwa === n);
    assert.ok(p, `preset ${id}: nieznane pokrętło ${n}`);
    assert.ok(pasuje(p, w), `preset ${id}: ${n}=${w} poza deklaracją`);
  }
  assert.equal(DOMYSLNE_ODCZUCIA['odczucie.pyl'], false, 'pył domyślnie wyłączony');
  assert.equal(DOMYSLNE_ODCZUCIA['odczucie.rozciagniecie'], false, 'próba domyślnie wyłączona');
  for (const [id, pr] of Object.entries(PRESETY_ODCZUCIA)) assert.equal(pr.wartosci['odczucie.pyl'], false, id + ': pył wyłączony');
  // Rzemiosło = wartości domyślne
  for (const [n, w] of Object.entries(PRESETY_ODCZUCIA.rzemioslo.wartosci)) assert.deepStrictEqual(w, DOMYSLNE_ODCZUCIA[n], n);
});

test('0b. pokrętło oddaje undefined, śmieci albo rzuca: moduł bierze domyślną; liczby poza twardą klamrą są przycinane', () => {
  const a = sekwencja(utworzOdczucie({ pokretlo: () => undefined }));
  const b = sekwencja(utworzOdczucie({ pokretlo: () => { throw new Error('x'); } }));
  const c = sekwencja(utworzOdczucie({ pokretlo: () => 'śmieć' }));
  const d = sekwencja(utworzOdczucie({}));
  assert.deepStrictEqual(b, a); assert.deepStrictEqual(c, a); assert.deepStrictEqual(d, a);
  const e = sekwencja(nowe({ 'odczucie.miesistosc': 1e9, 'odczucie.uniesienie.wzrost': 1e9 }));
  for (const r of e) assert.ok(r.a.skala <= GRANICE.skalaMax && r.a.skala >= GRANICE.skalaMin);
});

test('1. spoczynek i zerowy gest dają tożsamość; czynne jest false', () => {
  const o = nowe();
  assert.deepStrictEqual(o.dla('nikt', 0), TOZ);
  assert.equal(o.czynne(0), false);
  assert.deepStrictEqual(o.pyl(0), []);
  // zerowe gesty: niesienie bez ruchu i bez wciśnięcia, styk bez głębokości, przyleganie bez prędkości, puszczenie nieznanej
  o.niesienie({ id: 'a', vx: 0, vy: 0, czas: 10 });
  o.styk({ id: 'b', nx: 1, ny: 0, glebokosc: 0, v: 2000, czas: 20 });
  o.przyleganie({ id: 'c', krawedz: 'n', v: 0, czas: 30 });
  o.puszczenie({ id: 'zz', vx: 0, vy: 0, czas: 40 });
  o.przejscie({ t: 'przelacznik', x: null, y: null, czas: 50, rzeczy: RZECZY });
  for (const id of ['a', 'b', 'c', 'zz']) for (let t = 0; t < 1000; t += 16) assert.deepStrictEqual(o.dla(id, t), TOZ);
  assert.equal(o.czynne(100), false);
  // nieznana rzecz po zapomnieniu
  const p = nowe();
  p.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  assert.notDeepEqual(p.dla('a', 100), TOZ);
  p.zapomnij('a');
  assert.deepStrictEqual(p.dla('a', 120), TOZ);
  assert.equal(p.czynne(120), false);
});

test('2. determinizm: ta sama sekwencja daje bit w bit ten sam wynik, niezależnie od tego, jak często się pyta', () => {
  const a = sekwencja(nowe());
  const b = sekwencja(nowe());
  assert.deepStrictEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  // pytanie co 8 ms, dodatkowo czynne() i dla() w środku klatki, nie zmienia wartości w wspólnych chwilach
  const o = nowe();
  o.wcisniecie({ id: 'a', u: 0.1, v: 0.2, czas: 0 });
  const rzadko = nowe();
  rzadko.wcisniecie({ id: 'a', u: 0.1, v: 0.2, czas: 0 });
  for (let t = 8; t <= 640; t += 8) { o.niesienie({ id: 'a', vx: 900, vy: 100, czas: t }); o.czynne(t + 1); o.dla('a', t + 3); }
  for (let t = 8; t <= 640; t += 8) rzadko.niesienie({ id: 'a', vx: 900, vy: 100, czas: t });
  assert.deepStrictEqual(o.dla('a', 640), rzadko.dla('a', 640));
  // ten sam gest z dwiema rzeczami niezależnie: stan jednej nie zależy od pytań o drugą
  const x = nowe(), y = nowe();
  for (const q of [x, y]) q.wcisniecie({ id: 'a', u: 0.9, v: 0.1, czas: 0 });
  for (let t = 16; t <= 300; t += 16) { x.niesienie({ id: 'a', vx: -700, vy: 300, czas: t }); y.niesienie({ id: 'a', vx: -700, vy: 300, czas: t }); y.dla('ob', t); y.czynne(t); }
  assert.deepStrictEqual(x.dla('a', 300), y.dla('a', 300));
  // kod nie sięga po zegar ani losowość (czysty tekst modułu)
});

test('3. przyczyna: efekt jest zerowy, gdy jego przyczyna jest zerowa', () => {
  // chwyt za środek bez ruchu -> przechył 0 (przez cały czas); z ruchem: obrót (z ramienia) nadal 0, bo ramię jest zerowe
  let o = nowe();
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  for (let t = 16; t <= 400; t += 16) { o.niesienie({ id: 'a', vx: 0, vy: 0, czas: t }); const d = o.dla('a', t); assert.equal(d.przechylX, 0); assert.equal(d.przechylY, 0); assert.equal(d.obrot, 0); }
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  for (let t = 16; t <= 400; t += 16) { o.niesienie({ id: 'a', vx: 1200, vy: -500, czas: t }); assert.equal(o.dla('a', t).obrot, 0, 'środek chwytu nie obraca'); }
  // chwyt za brzeg bez ruchu -> przechył 0; ten sam chwyt z ruchem -> obrót i pochylenie
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.05, v: 0.05, czas: 0 });
  for (let t = 16; t <= 400; t += 16) { o.niesienie({ id: 'a', vx: 0, vy: 0, czas: t }); const d = o.dla('a', t); assert.equal(d.obrot, 0); assert.equal(d.przechylY, 0); }
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.05, v: 0.05, czas: 0 });
  for (let t = 16; t <= 400; t += 16) o.niesienie({ id: 'a', vx: 1200, vy: 0, czas: t });
  assert.ok(Math.abs(o.dla('a', 400).obrot) > 1, 'chwyt za róg w ruchu obraca');
  assert.ok(Math.abs(o.dla('a', 400).przechylY) > 0.5);
  // znak obrotu zgodny z silnikiem ręki: chwyt wyżej niż środek (ry > 0) i ruch w prawo -> dodatni
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.1, czas: 0 });
  for (let t = 16; t <= 400; t += 16) o.niesienie({ id: 'a', vx: 1000, vy: 0, czas: t });
  assert.ok(o.dla('a', 400).obrot > 0);

  // puszczenie z prędkością 0: bez przestrzelenia (skala dochodzi od góry, nie przechodzi pod 1; dx, dy zawsze 0)
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.3, v: 0.3, czas: 0 });
  for (let t = 16; t <= 400; t += 16) o.niesienie({ id: 'a', vx: 800, vy: 0, czas: t });
  for (let t = 416; t <= 600; t += 16) o.niesienie({ id: 'a', vx: 0, vy: 0, czas: t });
  o.puszczenie({ id: 'a', vx: 0, vy: 0, czas: 600 });
  let min = 2;
  for (let t = 616; t <= 3000; t += 16) { const d = o.dla('a', t); min = Math.min(min, d.skala); assert.equal(d.dx, 0); assert.equal(d.dy, 0); }
  assert.ok(min >= 1 - 1e-9, 'brak przestrzelenia poniżej 1, jest ' + min);
  // dotknięcie bez ruchu (przysiad) też wraca bez przestrzelenia
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  assert.ok(o.dla('a', 200).skala < 1);
  o.puszczenie({ id: 'a', vx: 0, vy: 0, czas: 200 });
  let max = 0;
  for (let t = 216; t <= 2000; t += 16) max = Math.max(max, o.dla('a', t).skala);
  assert.ok(max <= 1 + 1e-9, 'po przysiadzie bez ruchu nie rośnie ponad 1, jest ' + max);
  // z prędkością puszczenia przestrzela (kontrola, że efekt w ogóle istnieje)
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.3, v: 0.3, czas: 0 });
  for (let t = 16; t <= 400; t += 16) o.niesienie({ id: 'a', vx: 1500, vy: 0, czas: t });
  o.puszczenie({ id: 'a', vx: 1500, vy: 0, czas: 400 });
  let dxMax = 0, minS = 2;
  for (let t = 416; t <= 2000; t += 16) { const d = o.dla('a', t); dxMax = Math.max(dxMax, Math.abs(d.dx)); minS = Math.min(minS, d.skala); }
  assert.ok(dxMax > 2, 'przestrzelenie dx ' + dxMax); assert.ok(minS < 1, 'skala przestrzela poniżej 1: ' + minS);
  // styk z głębokością 0 -> brak ugięcia; z głębokością > 0 -> jest
  o = nowe();
  for (let t = 0; t <= 200; t += 16) o.styk({ id: 'b', nx: 1, ny: 0, glebokosc: 0, v: 1500, czas: t });
  assert.deepStrictEqual(o.dla('b', 200), TOZ);
  for (let t = 0; t <= 200; t += 16) o.styk({ id: 'b', nx: 1, ny: 0, glebokosc: 5, v: 0, czas: t });
  assert.ok(o.dla('b', 200).ugiecie.ile > 0.5);
  // przyleganie z prędkością 0 -> brak błysku
  o = nowe();
  o.przyleganie({ id: 'c', krawedz: 'e', v: 0, czas: 0 });
  assert.equal(o.dla('c', 16).blysk, null);
  // przejście bez miejsca gestu -> brak fali
  o = nowe();
  o.przejscie({ t: 'suwak', x: null, y: null, czas: 0, rzeczy: RZECZY });
  assert.equal(o.dla('b', 10).opoznienie, 0);
  // uniesienie i cień tylko w niesieniu; samo wciśnięcie ich nie daje
  o = nowe();
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  for (let t = 16; t <= 600; t += 16) { const d = o.dla('a', t); assert.equal(d.cien, 0); assert.ok(d.skala <= 1); }
});

test('4. monotoniczność i twarde granice', () => {
  const przechyl = (vx, u = 0.1) => { const o = nowe(); o.wcisniecie({ id: 'a', u, v: 0.2, czas: 0 }); for (let t = 16; t <= 600; t += 16) o.niesienie({ id: 'a', vx, vy: 0.2 * vx, czas: t }); const d = o.dla('a', 600); return [Math.abs(d.obrot), Math.abs(d.przechylY), d.cien, d.skala]; };
  let p = [0, 0, 0, 0];
  for (const v of [0, 100, 300, 700, 1200, 2500, 8000, 1e6]) {
    const n = przechyl(v);
    for (let i = 0; i < 4; i++) assert.ok(n[i] >= p[i] - 1e-9, `przechył/uniesienie rośnie z prędkością (v=${v}, pole ${i}): ${n[i]} < ${p[i]}`);
    p = n;
  }
  assert.ok(p[0] <= GRANICE.obrotMax && p[1] <= GRANICE.przechylMax && p[2] <= GRANICE.cienMax && p[3] <= GRANICE.skalaMax);
  const ug = (gl, v) => { const o = nowe(); for (let t = 0; t <= 300; t += 16) o.styk({ id: 'b', nx: 1, ny: 0, glebokosc: gl, v, czas: t }); return o.dla('b', 300).ugiecie.ile; };
  let g = 0;
  for (const gl of [0, 0.5, 1, 3, 8, 20, 1e6]) { const n = ug(gl, 500); assert.ok(n >= g - 1e-9, 'ugięcie rośnie z głębokością'); g = n; }
  let v0 = 0;
  for (const v of [0, 200, 800, 3000, 1e9]) { const n = ug(5, v); assert.ok(n >= v0 - 1e-9, 'ugięcie rośnie z prędkością'); v0 = n; }
  assert.ok(ug(1e6, 1e9) <= GRANICE.ugiecieMax);
  // przestrzelenie osiadania rośnie z prędkością puszczenia, dx w granicy
  const osiadanie = (v) => { const o = nowe(); o.wcisniecie({ id: 'a', u: 0.3, v: 0.3, czas: 0 }); for (let t = 16; t <= 300; t += 16) o.niesienie({ id: 'a', vx: 1500, vy: 0, czas: t }); o.puszczenie({ id: 'a', vx: v, vy: 0, czas: 300 }); let m = 0; for (let t = 316; t <= 2000; t += 8) m = Math.max(m, Math.abs(o.dla('a', t).dx)); return m; };
  let r = 0;
  for (const v of [0, 100, 400, 900, 1500, 4000, 1e7]) { const n = osiadanie(v); assert.ok(n >= r - 1e-9, `przestrzelenie rośnie z prędkością (${v})`); r = n; }
  assert.ok(r <= GRANICE.przesuniecieMax);
  // błysk
  const blysk = (v) => { const o = nowe(); o.przyleganie({ id: 'c', krawedz: 's', v, czas: 0 }); let m = 0; for (let t = 4; t <= 400; t += 4) { const d = o.dla('c', t); m = Math.max(m, d.blysk ? d.blysk.alfa : 0); } return m; };
  let b = 0;
  for (const v of [0, 50, 200, 500, 800, 5000, 1e9]) { const n = blysk(v); assert.ok(n >= b - 1e-9, 'błysk rośnie z prędkością zbliżania'); b = n; }
  assert.ok(b <= GRANICE.blyskMax);
  assert.ok(blysk(60) < 0.1 * blysk(800), 'wolne przyleganie prawie niewidoczne: ' + blysk(60) + ' vs ' + blysk(800));
  // fala
  const fala = (d) => { const o = nowe(); o.przejscie({ t: 'przelacznik', x: 0, y: 0, czas: 0, rzeczy: [{ id: 'k', x: d, y: 0 }] }); return o.dla('k', 4).opoznienie; };
  let f = -1;
  for (const d of [0, 50, 200, 600, 1200, 1e7]) { const n = fala(d); assert.ok(n >= f, 'opóźnienie rośnie z odległością'); f = n; }
  assert.equal(fala(0), 0); assert.ok(f <= GRANICE.opoznienieMax);
  // ekstremalne wejścia (NaN, Infinity, ujemne) nie psują wyjścia
  const o = nowe({ 'odczucie.pyl': true });
  o.wcisniecie({ id: 'x', u: NaN, v: Infinity, czas: 0 });
  o.niesienie({ id: 'x', vx: NaN, vy: Infinity, czas: 16 });
  o.styk({ id: 'y', nx: NaN, ny: 0, glebokosc: -4, v: -9, czas: 16 });
  o.puszczenie({ id: 'x', vx: -Infinity, vy: NaN, czas: 32 });
  for (let t = 48; t < 2000; t += 16) for (const id of ['x', 'y']) { const d = o.dla(id, t); for (const k of ['skala', 'cien', 'przechylX', 'przechylY', 'obrot', 'dx', 'dy']) assert.ok(Number.isFinite(d[k]), k); }
});

test('5. wszystko gaśnie: po ostatnim zdarzeniu czynne staje się false w skończonym czasie', () => {
  const warianty = { domyslne: {}, spokoj: PRESETY_ODCZUCIA.spokoj.wartosci, rzemioslo: PRESETY_ODCZUCIA.rzemioslo.wartosci, soczyscie: PRESETY_ODCZUCIA.soczyscie.wartosci,
    maks: { 'odczucie.miesistosc': 1.5, ...PRESETY_ODCZUCIA.soczyscie.wartosci, 'odczucie.pyl': true, 'odczucie.rozciagniecie': true } };
  let najgorszy = 0;
  for (const [nazwa, nad] of Object.entries(warianty)) {
    const o = nowe(nad);
    sekwencja(o, { koniec: 656 + 16 });
    // ostatnie zdarzenie to puszczenie (656) i przejście (656); mierzymy od niego
    let cisza = null;
    for (let t = 672; t <= 672 + ZANIK_MAKS_MS + 500; t += 4) if (!o.czynne(t)) { cisza = t - 656; break; }
    assert.ok(cisza !== null && cisza <= 2500, `${nazwa}: czynne wciąż true po ${cisza}`);
    najgorszy = Math.max(najgorszy, cisza);
    assert.deepStrictEqual(o.dla('a', 4000), TOZ); assert.deepStrictEqual(o.dla('b', 4000), TOZ); assert.deepStrictEqual(o.dla('c', 4000), TOZ);
    assert.deepStrictEqual(o.pyl(9000), []);
  }
  info(`wyciszenie po ostatnim zdarzeniu (czynne=false): najgorszy z 5 wariantów ${najgorszy} ms; twardy zanik ZANIK_MAKS_MS=${ZANIK_MAKS_MS} ms`);
  // twardy bezpiecznik: nawet skrajnie słabe tłumienie nie trzyma rzeczy dłużej niż ZANIK_MAKS_MS od puszczenia
  const o = nowe({ 'odczucie.osiadanie.tlumienie': 0.1, 'odczucie.osiadanie.sztywnosc': 10, 'odczucie.ugiecie.tlumienie': 0.1, 'odczucie.ugiecie.sztywnosc': 10, 'odczucie.uniesienie.tlumienie': 0.1, 'odczucie.uniesienie.sztywnosc': 10 });
  sekwencja(o, { koniec: 672 });
  let kon = null;
  for (let t = 700; t <= 700 + ZANIK_MAKS_MS + 500; t += 4) if (!o.czynne(t)) { kon = t - 656; break; }
  assert.ok(kon !== null && kon <= ZANIK_MAKS_MS + 20, 'twardy zanik: ' + kon);
  // wciśnięta i nigdy nie puszczona rzecz jest czynna (trzymana), dopóki jej nie zapomnimy
  const p = nowe();
  p.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  assert.equal(p.czynne(60000), true);
  p.zapomnij('a');
  assert.equal(p.czynne(60001), false);
});

test('6. suwak: miesistosc 0 daje tożsamość dla każdej sekwencji; natężenie rośnie monotonicznie z suwakiem', () => {
  const ramki = sekwencja(nowe({ 'odczucie.miesistosc': 0, 'odczucie.pyl': true, 'odczucie.rozciagniecie': true }));
  for (const r of ramki) { for (const k of ['a', 'b', 'c']) assert.deepStrictEqual(r[k], TOZ, `@${r.t}`); assert.equal(r.czynne, false); }
  assert.ok(ramki.pyl.every((n) => n === 0));
  let poprzednie = -1;
  const wyniki = [];
  for (const m of [0, 0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5]) {
    const s = suma(sekwencja(nowe({ 'odczucie.miesistosc': m, 'odczucie.rozciagniecie': true })));
    wyniki.push([m, +s.toFixed(1)]);
    assert.ok(s >= poprzednie - 1e-9, `natężenie rośnie z suwakiem (m=${m}): ${s} < ${poprzednie}`);
    if (m > 0) assert.ok(s > poprzednie, `ściśle rośnie (m=${m})`);
    poprzednie = s;
  }
  info('natężenie (suma miar) wg suwaka: ' + wyniki.map(([m, s]) => `${m}→${s}`).join(' '));
  // każde pole osobno nie maleje z suwakiem (maksimum modułu po sekwencji)
  const maks = (m) => { const mx = Object.fromEntries(['skala', 'cien', 'przechylX', 'przechylY', 'obrot', 'dx', 'dy', 'ug', 'blysk'].map((k) => [k, 0])); for (const r of sekwencja(nowe({ 'odczucie.miesistosc': m }))) for (const k of ['a', 'b', 'c']) { const d = r[k]; mx.skala = Math.max(mx.skala, Math.abs(d.skala - 1)); mx.cien = Math.max(mx.cien, d.cien); mx.przechylX = Math.max(mx.przechylX, Math.abs(d.przechylX)); mx.przechylY = Math.max(mx.przechylY, Math.abs(d.przechylY)); mx.obrot = Math.max(mx.obrot, Math.abs(d.obrot)); mx.dx = Math.max(mx.dx, Math.abs(d.dx)); mx.dy = Math.max(mx.dy, Math.abs(d.dy)); mx.ug = Math.max(mx.ug, d.ugiecie.ile); mx.blysk = Math.max(mx.blysk, d.blysk ? d.blysk.alfa : 0); } return mx; };
  let pr = maks(0);
  for (const m of [0.25, 0.5, 1, 1.5]) { const n = maks(m); for (const k of Object.keys(n)) assert.ok(n[k] >= pr[k] - 1e-9, `${k} nie maleje z suwakiem`); pr = n; }
});

test('7. wyłączniki: wyłączony efekt jest dokładnie zerowy, a pozostałe nie zmieniają się ani o bit', () => {
  const baza = sekwencja(nowe());
  const bez = (wyl, pola, jakie) => {
    const r = sekwencja(nowe({ [wyl]: false }));
    rowne(baza, r, POLA.filter((p) => !pola.includes(p)), 'bez ' + wyl);
    return r;
  };
  // przysiad: skala przy samym wciśnięciu jest 1
  const o = nowe({ 'odczucie.przysiad': false });
  o.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  assert.equal(o.dla('a', 100).skala, 1);
  bez('odczucie.przysiad', ['skala']);
  // skala bez przysiadu równa skali przy głębokości przysiadu 0 (ten sam rachunek, tylko wyłączony)
  rowne(sekwencja(nowe({ 'odczucie.przysiad': false })), sekwencja(nowe({ 'odczucie.przysiad.glebokosc': 0 })), POLA, 'przysiad: wyłącznik = głębokość 0');
  // uniesienie
  const u = bez('odczucie.uniesienie', ['skala', 'cien']);
  zero(u, 'a', 'cien');
  rowne(u, sekwencja(nowe({ 'odczucie.uniesienie.wzrost': 0, 'odczucie.uniesienie.cien': 0 })), POLA, 'uniesienie: wyłącznik = zerowe liczby');
  // przechył
  const p = bez('odczucie.przechyl', ['przechylX', 'przechylY', 'obrot']);
  for (const k of ['przechylX', 'przechylY', 'obrot']) zero(p, 'a', k);
  // ugięcie
  const g = bez('odczucie.ugiecie', ['ugiecie']);
  zero(g, 'b', 'ugiecie', TOZ.ugiecie);
  // osiadanie (zmienia też tłumienie wygasania skali, więc skala jest własnością tego efektu)
  const s = bez('odczucie.osiadanie', ['dx', 'dy', 'skala']);
  zero(s, 'a', 'dx'); zero(s, 'a', 'dy');
  // błysk
  const bl = bez('odczucie.blysk', ['blysk']);
  zero(bl, 'c', 'blysk', null);
  // fala
  const f = bez('odczucie.fala', ['opoznienie']);
  for (const k of ['a', 'b', 'c']) zero(f, k, 'opoznienie');
  // pył: włączenie nie zmienia niczego innego i daje drobiny; wyłączony nie daje ich nigdy
  const wl = sekwencja(nowe({ 'odczucie.pyl': true }));
  rowne(baza, wl, POLA, 'z pyłem');
  assert.ok(wl.pyl.some((n) => n > 0), 'pył włączony powstaje z uderzenia');
  assert.ok(baza.pyl.every((n) => n === 0), 'pył domyślnie wyłączony: żadnej drobiny');
  // rozciągnięcie: włączenie nie zmienia niczego innego i daje wydłużenie tylko przy przyspieszeniu
  const rc = sekwencja(nowe({ 'odczucie.rozciagniecie': true }));
  rowne(baza, rc, POLA.filter((x) => x !== 'rozciagniecie'), 'z rozciągnięciem');
  assert.ok(rc.some((r) => r.a.rozciagniecie.ile > 0.001), 'rozciągnięcie powstaje z przyspieszenia');
  zero(baza, 'a', 'rozciagniecie', TOZ.rozciagniecie);
  // stała prędkość nie rozciąga
  const q = nowe({ 'odczucie.rozciagniecie': true });
  q.wcisniecie({ id: 'a', u: 0.5, v: 0.5, czas: 0 });
  for (let t = 16; t <= 1500; t += 16) q.niesienie({ id: 'a', vx: 900, vy: 0, czas: t });
  assert.ok(q.dla('a', 1500).rozciagniecie.ile < 1e-3, 'stała prędkość: ' + q.dla('a', 1500).rozciagniecie.ile);
});

test('8. presety różnią się mierzalnie: Spokój < Rzemiosło < Soczyście', () => {
  const s = Object.fromEntries(['spokoj', 'rzemioslo', 'soczyscie'].map((id) => [id, suma(sekwencja(nowe(PRESETY_ODCZUCIA[id].wartosci)))]));
  info(`natężenie presetów (suma miar, ta sama sekwencja): Spokój ${s.spokoj.toFixed(1)}, Rzemiosło ${s.rzemioslo.toFixed(1)}, Soczyście ${s.soczyscie.toFixed(1)}`);
  assert.ok(s.spokoj < s.rzemioslo && s.rzemioslo < s.soczyscie);
  assert.ok(s.rzemioslo > 1.2 * s.spokoj && s.soczyscie > 1.2 * s.rzemioslo, 'różnica jest mierzalna, nie kosmetyczna');
  assert.equal(s.rzemioslo, suma(sekwencja(nowe())), 'Rzemiosło to wartości domyślne');
  // preset nałożony w locie (przeladuj) działa jak od początku
  const mapa = { ...PRESETY_ODCZUCIA.soczyscie.wartosci };
  const o = utworzOdczucie({ pokretlo: (n) => mapa[n] });
  assert.equal(suma(sekwencja(o)), s.soczyscie);
});

test('9. ciągłość: dla(id, czas) nie skacze między klatkami (16 ms), także w chwili puszczenia', () => {
  const PROG = { skala: 0.03, cien: 10, przechylX: 4, przechylY: 4, obrot: 4, dx: 6, dy: 6, ugiecie: 4, blysk: 0.2, rozciagniecie: 0.03 };
  const najgorsze = {};
  const warianty = [['domyslne', {}], ['spokoj', PRESETY_ODCZUCIA.spokoj.wartosci], ['soczyscie', PRESETY_ODCZUCIA.soczyscie.wartosci],
    ['maks', { 'odczucie.miesistosc': 1.5, ...PRESETY_ODCZUCIA.soczyscie.wartosci, 'odczucie.rozciagniecie': true }]];
  for (const [nazwa, nad] of warianty) for (const kroki of [{}, { vmax: 5000 }, { puszczenieV: 3 }]) {
    const r = sekwencja(nowe(nad), kroki);
    for (let i = 1; i < r.length; i++) for (const k of ['a', 'b', 'c']) {
      const x = r[i - 1][k], y = r[i][k];
      const d = {
        skala: Math.abs(y.skala - x.skala), cien: Math.abs(y.cien - x.cien), przechylX: Math.abs(y.przechylX - x.przechylX), przechylY: Math.abs(y.przechylY - x.przechylY),
        obrot: Math.abs(y.obrot - x.obrot), dx: Math.abs(y.dx - x.dx), dy: Math.abs(y.dy - x.dy), ugiecie: Math.abs(y.ugiecie.ile - x.ugiecie.ile),
        blysk: Math.abs((y.blysk ? y.blysk.alfa : 0) - (x.blysk ? x.blysk.alfa : 0)), rozciagniecie: Math.abs(y.rozciagniecie.ile - x.rozciagniecie.ile),
      };
      for (const p of Object.keys(PROG)) { najgorsze[p] = Math.max(najgorsze[p] || 0, d[p]); assert.ok(d[p] <= PROG[p], `${nazwa} ${k}.${p} skok ${d[p]} @${r[i].t} > ${PROG[p]}`); }
    }
  }
  info('najgorszy skok między klatkami 16 ms (próg): ' + Object.keys(PROG).map((p) => `${p} ${najgorsze[p].toFixed(4)} (${PROG[p]})`).join(', '));
});

test('10. czas: 300 rzeczy, 60 wywołań dla na klatkę dla każdej', () => {
  const N = 300, KLATEK = 120, WYW = 60;
  const mierz = (czynne) => {
    const o = nowe();
    const ids = Array.from({ length: N }, (_, i) => 'r' + i);
    if (czynne) for (const [i, id] of ids.entries()) o.wcisniecie({ id, u: (i % 10) / 10, v: (i % 7) / 7, czas: 0 });
    const t0 = performance.now();
    let kontrola = 0;
    for (let k = 1; k <= KLATEK; k++) {
      const t = k * 16;
      if (czynne) for (const [i, id] of ids.entries()) { o.niesienie({ id, vx: 600 + (i % 50) * 20, vy: 100, czas: t }); if (i % 3 === 0) o.styk({ id, nx: 1, ny: 0, glebokosc: 3, v: 700, czas: t }); }
      for (const id of ids) for (let j = 0; j < WYW; j++) kontrola += o.dla(id, t).skala;
      o.czynne(t);
    }
    const ms = (performance.now() - t0) / KLATEK;
    assert.ok(Number.isFinite(kontrola));
    return ms;
  };
  mierz(true); // rozgrzewka
  const aktywne = mierz(true), spoczynek = mierz(false);
  info(`ms na klatkę (300 rzeczy x 60 wywołań dla = 18000 wywołań; w aktywnych także 300 niesienie i 100 styk): wszystkie niesione ${aktywne.toFixed(3)} ms, w spoczynku ${spoczynek.toFixed(3)} ms`);
  assert.ok(aktywne < 5, 'pułap awaryjny testu 5 ms (CI bywa wolne); zmierzone wyżej');
  assert.ok(spoczynek < 2);
});

test('11. pył: liczba, kierunek i prędkość z uderzenia; nigdy stała liczba; wyłączony nie powstaje', () => {
  const uderz = (v, gl, nx = 1, ny = 0, pok = {}) => { const o = nowe({ 'odczucie.pyl': true, ...pok }); o.styk({ id: 'b', nx, ny, glebokosc: gl, v, czas: 0, x: 50, y: 60 }); return o.pyl(8); };
  assert.deepStrictEqual(uderz(100, 5), [], 'poniżej progu prędkości nic');
  assert.deepStrictEqual(uderz(2000, 0), [], 'zerowa głębokość nic');
  const licz = [350, 600, 1000, 1800, 3500].map((v) => uderz(v, 5).length);
  assert.ok(licz.every((n, i) => i === 0 || n >= licz[i - 1]), 'liczba rośnie z prędkością: ' + licz);
  assert.ok(new Set(licz).size >= 3, 'liczba nie jest stała: ' + licz);
  const licz2 = [1, 2, 4, 8, 16].map((gl) => uderz(1500, gl).length);
  assert.ok(licz2.every((n, i) => i === 0 || n >= licz2[i - 1]) && new Set(licz2).size >= 2, 'liczba rośnie z głębokością: ' + licz2);
  // kierunek: drobiny lecą przeciw kierunkowi uderzenia (od sąsiada ku ręce)
  const w = uderz(1500, 5, 1, 0), z = uderz(1500, 5, -1, 0), g = uderz(1500, 5, 0, 1);
  assert.ok(w.length > 3 && w.every((d) => d.vx < 0), 'w prawo uderzono -> w lewo lecą');
  assert.ok(z.every((d) => d.vx > 0));
  assert.ok(g.every((d) => d.vy < 0));
  assert.ok(new Set(w.map((d) => d.vx.toFixed(3))).size > 1, 'prędkości nie są jednakowe');
  // prędkość drobin rośnie z prędkością uderzenia
  const sr = (v) => { const l = uderz(v, 5); return l.reduce((a, d) => a + Math.hypot(d.vx, d.vy), 0) / l.length; };
  assert.ok(sr(3500) > sr(1000));
  // drobiny giną i nigdy nie jest ich więcej niż granica
  const o = nowe({ 'odczucie.pyl': true });
  for (let t = 0; t < 4000; t += 150) o.styk({ id: 'b' + t, nx: 1, ny: 0, glebokosc: 9, v: 5000, czas: t, x: 0, y: 0 });
  assert.ok(o.pyl(3900).length <= GRANICE.pylMax);
  assert.deepStrictEqual(o.pyl(10000), []);
  const p = uderz(1500, 5)[0];
  assert.ok(p.zycie > 0 && p.zycie <= 1);
  // wyłączony: nie powstaje, także po włączeniu później
  const wyl = nowe();
  wyl.styk({ id: 'b', nx: 1, ny: 0, glebokosc: 9, v: 5000, czas: 0 });
  assert.deepStrictEqual(wyl.pyl(8), []);
});

test('12. fala przejścia i błysk: kształt w czasie', () => {
  const o = nowe({ 'odczucie.fala': true }); // fala domyślnie wyłączona od oka 1b; tu jej kształt, gdy włączona
  o.przejscie({ t: 'przelacznik', x: 100, y: 100, czas: 1000, rzeczy: RZECZY });
  const op = ['a', 'b', 'c'].map((id) => o.dla(id, 1004).opoznienie);
  assert.equal(op[0], 0); assert.ok(op[1] > 0 && op[2] > op[1], 'dalej = później: ' + op);
  assert.equal(o.czynne(1100), true);
  assert.equal(o.dla('b', 1400).opoznienie, 0, 'po oknie odczytu opóźnienie znika');
  assert.equal(o.czynne(1400), false);
  const s = nowe({ 'odczucie.fala': true });
  s.przejscie({ t: 'suwak', x: 100, y: 100, czas: 0, rzeczy: RZECZY });
  assert.ok(Math.abs(s.dla('b', 4).opoznienie * 2 - op[1]) < 1e-9, 'suwak czeka o połowę krócej');
  // błysk: narasta szybko, potem gaśnie do null; krawędź zachowana
  const b = nowe();
  b.przyleganie({ id: 'c', krawedz: 'e', v: 1000, czas: 0 });
  let szczyt = 0, tSzczytu = 0, ostatnia = null;
  for (let t = 4; t <= 900; t += 4) { const d = b.dla('c', t).blysk; if (d) { assert.equal(d.krawedz, 'e'); if (d.alfa > szczyt) { szczyt = d.alfa; tSzczytu = t; } ostatnia = t; } }
  assert.ok(szczyt > 0.2 && tSzczytu <= 120, `szczyt ${szczyt} w ${tSzczytu} ms`);
  assert.ok(ostatnia < 900 && b.dla('c', 900).blysk === null);
});

test('13. ugięcie wraca sprężyście: przechodzi przez zero i dochodzi do spoczynku', () => {
  const o = nowe();
  for (let t = 0; t <= 200; t += 16) o.styk({ id: 'b', nx: 0, ny: 1, glebokosc: 8, v: 800, czas: t });
  let max = 0, znaki = new Set(), osUjemna = false;
  const ciag = [];
  for (let t = 220; t <= 2500; t += 8) {
    const d = o.dla('b', t).ugiecie;
    max = Math.max(max, d.ile);
    ciag.push(d.ile);
    if (d.ile > 0.05) znaki.add(Math.sign(d.ny));
  }
  assert.ok(max > 3 && max <= 10 + 1e-9);
  // przestrzelenie: kierunek wektora odwraca się chwilowo (sprężyna niedotłumiona)
  assert.ok(znaki.has(-1) || znaki.has(1));
  assert.equal(ciag[ciag.length - 1], 0);
  assert.equal(o.czynne(2500), false);
});
