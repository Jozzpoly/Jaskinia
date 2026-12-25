// Model Przestrzeni (twarz/przestrzen/model.mjs), rundy 2 i 3: stan ciekły jako trwałe drzewo cięć w regule widoku.
// Własności z umowy twarz/przestrzen/PROJEKT.md § 4 (wersja Fable z 10 XII po rundzie 1) i § 6 (drabina). Dawcy podani
// z plików, jak zrobi to klej w przeglądarce. Liczby stoją w nazwie albo w komunikacie testu ([n] w wydruku).
// Napisał budowniczy linii Fable, 10 XII 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as uklad from '../public/start/uklad.mjs';
import * as reka from '../public/reka-silnik.mjs';
import * as drabina from '../public/start/drabina.mjs';
import * as kolor from '../public/start/kolor-zycia.mjs';
import { utworzModel, LICZBY_SCIANY } from '../twarz/przestrzen/model.mjs';
import { PROJEKTY, RODZINY, generuj, los, tasuj } from './przestrzen-dane.mjs';

const M = utworzModel({ uklad, reka, drabina, kolor });
const OKNA = [[1920, 1046], [766, 521], [390, 733]];
const zestaw = (n) => (n === 29 ? PROJEKTY : generuj(n, 100 + n));
const sr = (p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
const pole = (p) => p.w * p.h;
const zawiera = (r, p) => p.x >= r.x - 1e-9 && p.x <= r.x + r.w + 1e-9 && p.y >= r.y - 1e-9 && p.y <= r.y + r.h + 1e-9;
const wewnatrz = (a, b, eps = 1e-6) => a.x >= b.x - eps && a.y >= b.y - eps && a.x + a.w <= b.x + b.w + eps && a.y + a.h <= b.y + b.h + eps;
const czescWspolna = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const posortowane = (m) => [...m].sort(([a], [b]) => (a < b ? -1 : 1));
const pct = (a, n) => (100 * a / n).toFixed(1) + '%';
const kontekst = (rzeczy, staly, [w, h], miara = 'c') => ({ rzeczy, staly, okno: { w, h }, miara });
const kameraNa = (g, W, H, marg = 24) => { const k = Math.min((W - 2 * marg) / g.w, (H - 2 * marg) / g.h); return { k, x: g.x + g.w / 2 - W / 2 / k, y: g.y + g.h / 2 - H / 2 / k }; };
const STALY29 = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miara: 'c' });
const topologia = (regula, P = 'poziom') => JSON.stringify(regula.drzewa[P].korzen);
const liscie = (n, out = []) => { if (!n) return out; if ('r' in n) out.push(n.r); else if ('g' in n) liscie(n.w, out); else { liscie(n.a, out); liscie(n.b, out); } return out; };
const wezel = (k, sc) => { let n = k; for (const c of sc) n = c === 'a' ? n.a : c === 'b' ? n.b : n.w; return n; };
const sciezki = (n, sc = '', out = new Map()) => { if ('r' in n) out.set(n.r, sc); else if ('g' in n) sciezki(n.w, sc + 'w', out); else { sciezki(n.a, sc + 'a', out); sciezki(n.b, sc + 'b', out); } return out; };
const stan = (regula, kont) => M.stanCiekly(regula, kont);
// same wagi, bez miejsca na imię (26 XII): na tym sprawdza się ruch ręki co do piksela; ile kosztuje miejsce na imię, mówi osobny sprawdzian („każde imię ma swoje miejsce”)
const SAME_WAGI = { liczby: { kafelMinSzer: 0, kafelMinWys: 0 } };

// --- § 4: liczby ze starej Ściany i Mapy ---------------------------------------------------------------------------
test('rozmiar z miary jak stara Ściana: 150 + 210·√(m/max), h = 0,62·w; zero 118×98; „równo” 176×116; waga (√m + 4) × poprawka w 0,2–6', () => {
  const r = { miary: { c: 2600, a28: 0 } };
  // liczby starej Ściany są dziś jedną wartością regula.liczby (LICZBY_SCIANY); domyślne są gęstsze (oko 1b, 10 XII)
  const LS = M.liczby({ liczby: LICZBY_SCIANY });
  assert.deepEqual(M.rozmiarZMiary(r, 'c', 2600, LS), { w: 360, h: 223 });
  assert.deepEqual(M.rozmiarZMiary({ miary: { c: 650 } }, 'c', 2600, LS), { w: 255, h: 158 });
  assert.deepEqual(M.rozmiarZMiary(r, 'a28', 300, LS), { w: 118, h: 98 });
  assert.deepEqual(M.rozmiarZMiary(r, 'c', 2600), { w: 210, h: 126 }, 'gęste domyślne: 130 + 80');
  assert.deepEqual(M.rozmiarZMiary(r, 'a28', 300), { w: 130, h: 78 });
  assert.deepEqual(M.rozmiarZMiary(r, 'eq', 1), { w: 176, h: 116 });
  assert.equal(M.wagaRzeczy({ miary: { c: 100 } }, 'c'), 14);
  assert.equal(M.wagaRzeczy({ miary: { c: 100 } }, 'c', 2), 28);
  assert.equal(M.wagaRzeczy({ miary: { c: 100 } }, 'c', 100), 14 * 6);
  assert.equal(M.wagaRzeczy({ miary: { c: 100 } }, 'c', 0.01), 14 * 0.2);
  // środek ↔ róg w jednym miejscu, w obie strony
  const p = M.zSrodka({ x: 100, y: 50 }, 40, 20);
  assert.deepEqual(p, { x: 80, y: 40, w: 40, h: 20 });
  assert.deepEqual(M.doSrodka(p), { x: 100, y: 50 });
});

// --- 1. stan ciekły wypełnia okno --------------------------------------------------------------------------------
test('1. stan ciekły wypełnia okno: kafle + odstępy + nagłówki = pole okna, nic nie nachodzi, wszystko w oknie (1, 2, 29, 600 rzeczy; 1920×1046, 766×521, 390×733)', () => {
  const opis = [];
  for (const [W, H] of OKNA) for (const n of [1, 2, 29, 600]) {
    const rz = zestaw(n), st = n === 29 ? STALY29 : M.ukladStaly({ rzeczy: rz, miara: 'c' });
    const { uklad: c } = stan({}, kontekst(rz, st, [W, H]));
    assert.equal(c.prostokaty.size, n);
    let kafle = 0, odstepy = 0, naglowki = 0;
    for (const r of rz) {
      const p = c.prostokaty.get(r.id), k = c.komorki.get(r.id);
      assert.ok(wewnatrz(p, { x: 0, y: 0, w: W, h: H }), `${r.id} poza oknem ${W}×${H}`);
      assert.ok(wewnatrz(p, k) && k.w - p.w <= 6 + 1e-9 && k.h - p.h <= 6 + 1e-9);
      kafle += pole(p); odstepy += pole(k) - pole(p);
    }
    for (const d of c.dzielnice) if (d.naglowek) naglowki += pole(d.naglowek);
    const suma = kafle + odstepy + naglowki;
    assert.ok(Math.abs(suma - W * H) <= 1e-6 * W * H, `${W}×${H}, ${n}: suma ${suma} ≠ ${W * H}`);
    const ids = rz.map((r) => r.id);
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++)
      assert.ok(czescWspolna(c.komorki.get(ids[i]), c.komorki.get(ids[j])) <= 1e-6, `${ids[i]} i ${ids[j]} nachodzą (${W}×${H}, ${n})`);
    opis.push(`${W}×${H}/${n}: kafle ${pct(kafle, W * H)}, odstępy ${pct(odstepy, W * H)}, nagłówki ${pct(naglowki, W * H)}`);
  }
  console.log('[1] ' + opis.join('; '));
});

// --- drzewo to sot dawcy ---------------------------------------------------------------------------------------------
test('drzewo cięć przy budowie to sot dawcy (podział waga, domyślny, i liczba): komórki zgodne z uklad.sot co do 1e-9 (29 i 600 rzeczy, trzy okna)', () => {
  for (const podzial of ['waga', 'liczba']) for (const n of [29, 600]) for (const [W, H] of OKNA) {
    const rz = zestaw(n), st = n === 29 ? STALY29 : M.ukladStaly({ rzeczy: rz, miara: 'c' });
    const regula = { ...SAME_WAGI, grupuj: 'nic', drobne: { minPole: 0 }, ...(podzial === 'liczba' ? { podzial } : {}) };
    const kont = { ...kontekst(rz, st, [W, H]), naglowek: { wys: 0 }, odstep: 0, minPas: 0 };
    const { uklad: c } = stan(regula, kont);
    const o = st.granice;
    const el = rz.map((r, i) => { const s = sr(st.prostokaty.get(r.id)); return { i, v: M.wagaRzeczy(r, 'c', 1, M.liczby(null, null, { w: W, h: H })), cx: (s.x - o.x) / o.w, cy: (s.y - o.y) / o.h, klucz: r.id }; });
    for (const [i, p] of uklad.sot(el, 0, 0, W, H, { podzial })) {
      const q = c.komorki.get(rz[i].id);
      for (const k of ['x', 'y', 'w', 'h']) assert.ok(Math.abs(q[k] - p[k]) <= 1e-9 * Math.max(W, H), `${podzial} ${rz[i].id}.${k}: ${q[k]} ≠ ${p[k]}`);
    }
  }
});

// --- 2. powrót co do piksela ---------------------------------------------------------------------------------------
test('2. powrót co do piksela: przejście(…, 0) = stały bit w bit, przejście(…, 1) = ciekły; lupa przy t = 0 nic nie zmienia; żadna poprawka ręki w ciekłym nie rusza stanu stałego', () => {
  const [W, H] = [1920, 1046];
  const miejsca = new Map([['p03', { x: 2400, y: 300 }], ['p10', { x: 100, y: 1400, szer: 300, wys: 120 }]]);
  const st = M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
  const migawka = JSON.stringify(posortowane(st.prostokaty));
  const E = M.naEkran(st.prostokaty, kameraNa(st.granice, W, H));
  const kont = kontekst(PROJEKTY, st, [W, H]);
  let { regula, uklad: c } = stan({ v: 1 }, kont);
  assert.deepStrictEqual(M.przejscie(E, c, 0), E);
  assert.deepStrictEqual(M.przejscie(E, c, 0, { k: 3, x: 200, y: 100 }), E);
  assert.deepStrictEqual(M.przejscie(E, c, 1), c.prostokaty);
  assert.deepStrictEqual(M.lupa(c, { k: 2.5, x: 40, y: 30 }, 0), c.prostokaty);
  const r = los(3), ids = PROJEKTY.map((p) => p.id);
  for (let i = 0; i < 15; i++) {
    regula = Object.freeze(regula);
    const a = ids[Math.floor(r() * ids.length)], b = ids[Math.floor(r() * ids.length)];
    if (i % 3 === 0) { const cc = c.ciecia[Math.floor(r() * c.ciecia.length)]; regula = M.przesunCiecie(regula, cc.sciezka, cc.udzial * (0.8 + 0.4 * r()), kont); }
    else if (i % 3 === 1) regula = M.zamien(regula, a, b, kont);
    else regula = M.wstawObok(regula, a, b, ['n', 's', 'e', 'w'][i % 4], kont);
    c = stan(regula, kont).uklad;
    assert.deepStrictEqual(M.przejscie(E, c, 0), E);
    assert.deepStrictEqual(M.przejscie(E, c, 1), c.prostokaty);
  }
  assert.equal(JSON.stringify(posortowane(st.prostokaty)), migawka, 'stan stały się zmienił');
  assert.equal(regula.z, 'reka');
  const pusta = M.bezPoprawek(regula);
  const bezM = (t) => t.replace(/,"m":[\d.e+-]+/g, '');
  assert.equal(pusta.wagi, undefined); assert.equal(topologia(pusta), bezM(topologia(regula)), 'bez poprawek: te same miejsca w drzewie, bez wag miejsc'); assert.notEqual(topologia(regula), bezM(topologia(regula)));
});

// --- 3. sąsiedztwa ---------------------------------------------------------------------------------------------------
test('3. sąsiedztwa: budowa drzewa daje przejście stały → ciekły z mniejszą liczbą skrzyżowań dróg i zamian porządku niż squarify w kolejności czytania', () => {
  const wiersze = [];
  for (const [W, H] of OKNA) for (const [nazwa, miejsca] of [['reguła', null], ['rozrzucone ręką', rozrzuc(PROJEKTY, 17)]]) {
    const st = M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
    const E = M.naEkran(st.prostokaty, kameraNa(st.granice, W, H));
    const ids = PROJEKTY.map((p) => p.id);
    const nasz = stan({}, kontekst(PROJEKTY, st, [W, H])).uklad.prostokaty;
    const czyt = ids.slice().sort((a, b) => sr(E.get(a)).y - sr(E.get(b)).y || sr(E.get(a)).x - sr(E.get(b)).x);
    const sq = new Map(uklad.squarify(czyt.map((id, i) => ({ i, v: M.wagaRzeczy(PROJEKTY.find((p) => p.id === id), 'c') })), 0, 0, W, H).map(([i, p]) => [czyt[i], p]));
    const drogi = (B) => ids.map((id) => [[sr(E.get(id)).x, sr(E.get(id)).y], [sr(B.get(id)).x, sr(B.get(id)).y]]);
    const a = { s: uklad.skrzyzowania(drogi(nasz)), z: uklad.zamianyPorzadku(E, nasz, ids) };
    const b = { s: uklad.skrzyzowania(drogi(sq)), z: uklad.zamianyPorzadku(E, sq, ids) };
    wiersze.push(`${W}×${H} ${nazwa}: skrzyżowania ${a.s} (squarify ${b.s}), zamiany ${a.z} (squarify ${b.z})`);
    assert.ok(a.s < b.s && a.z < b.z, wiersze.at(-1));
  }
  console.log('[3] ' + wiersze.join('; '));
});
function rozrzuc(rzeczy, ziarno) {
  const r = los(ziarno);
  return new Map(rzeczy.map((p) => [p.id, { x: Math.round(r() * 3000), y: Math.round(r() * 1800) }]));
}

// --- ciągłość -----------------------------------------------------------------------------------------------------------
test('ciągłość: zmiana wagi jednej rzeczy o 1% nie zmienia topologii i rusza każdy bok najwyżej o 1% dłuższego boku okna; wszystkie wagi ±20% (dane z dnia na dzień) też bez zmiany topologii', () => {
  const [W, H] = [1920, 1046];
  const miejsca = new Map(PROJEKTY.slice(0, 6).map((p, i) => [p.id, { x: 400 * i, y: -500 }]));
  const st = M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
  const kont = kontekst(PROJEKTY, st, [W, H]);
  const { regula, uklad: c0 } = stan({}, kont);
  const top = topologia(regula);
  let najBok = 0;
  for (const p of PROJEKTY) {
    const r1 = { ...regula, wagi: { [p.id]: 1.01 } };
    const { regula: r2, uklad: c1 } = stan(r1, kont);
    assert.equal(topologia(r2), top);
    for (const [id, a] of c0.prostokaty) { const b = c1.prostokaty.get(id); najBok = Math.max(najBok, Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.x + a.w - b.x - b.w), Math.abs(a.y + a.h - b.y - b.h)); }
  }
  assert.ok(najBok <= 0.01 * W, `bok ${najBok}`);
  // ±20%: raz jako poprawki w regule, raz jako dane (miary), w trybie 'miejsca', ze stanem stałym liczonym od nowa
  const r = los(21);
  let najSrodek = 0;
  for (let proba = 0; proba < 20; proba++) {
    const wagi = Object.fromEntries(PROJEKTY.map((p) => [p.id, 0.8 + 0.4 * r()]));
    const { regula: r2, uklad: c1 } = stan({ ...regula, wagi }, kont);
    assert.equal(topologia(r2), top);
    const dane = PROJEKTY.map((p) => ({ ...p, miary: { ...p.miary, c: Math.round(p.miary.c * (0.8 + 0.4 * r())) } }));
    const st2 = M.ukladStaly({ rzeczy: dane, miejsca, rodziny: RODZINY, miara: 'c' });
    const { regula: r3 } = stan(regula, kontekst(dane, st2, [W, H]));
    assert.equal(topologia(r3), top, 'zmiana danych zmieniła topologię');
    for (const [id, a] of c0.prostokaty) { const b = c1.prostokaty.get(id); najSrodek = Math.max(najSrodek, Math.hypot(sr(a).x - sr(b).x, sr(a).y - sr(b).y)); }
  }
  console.log(`[ciągłość] waga jednej rzeczy +1%: największy ruch boku ${najBok.toFixed(2)} px; wszystkie wagi ±20%: największy ruch środka ${najSrodek.toFixed(0)} px = ${(najSrodek / W).toFixed(3)} szerokości okna`);
  assert.ok(najSrodek <= 0.25 * W, `środek ${najSrodek}`);
});

// --- linia za ręką -----------------------------------------------------------------------------------------------------
test('linia za ręką: przesunCiecie o 10 px kładzie linię ±0,5 px od ręki, a wszystko poza poddrzewem tego węzła zostaje co do bitu', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula, uklad: c0 } = stan({}, kont);
  let za = 0, stoi = 0, n = 0;
  for (const cc of c0.ciecia) for (const znak of [1, -1]) {
    const cel = cc.pozycja + 10 * znak;
    const pkt = cc.d === 'x' ? { x: cel, y: cc.region.y + cc.region.h / 2 } : { x: cc.region.x + cc.region.w / 2, y: cel };
    const r2 = M.przesunCiecie(regula, cc.sciezka, M.udzialZPunktu(cc, pkt), kont);
    const c1 = stan(r2, kont).uklad;
    const nowe = c1.ciecia.find((x) => x.sciezka === cc.sciezka);
    n++;
    if (Math.abs(nowe.pozycja - cel) <= 0.5) za++;
    else { stoi++; assert.ok(Object.values(r2.wagi || {}).some((p) => Math.abs(p - 0.2) < 1e-6 || Math.abs(p - 6) < 1e-6), `linia ${cc.sciezka} nie poszła (${nowe.pozycja} zamiast ${cel}), a granica nie blokuje`); }
    const pod = new Set(liscie(wezel(regula.drzewa.poziom.korzen, cc.sciezka)));
    for (const [id, p] of c0.prostokaty) if (!pod.has(id)) assert.deepStrictEqual(c1.prostokaty.get(id), p, `${id} poza poddrzewem ${cc.sciezka} się ruszył`);
    for (const x of c0.ciecia) if (!x.sciezka.startsWith(cc.sciezka)) assert.equal(c1.ciecia.find((y) => y.sciezka === x.sciezka).pozycja, x.pozycja);
  }
  console.log(`[linia] ${n} ruchów o 10 px: linia za ręką ${za}, stanęła na granicy 0,2–6 ${stoi}`);
  assert.ok(za >= 0.9 * n, `za ręką tylko ${za}/${n}`);
});

// --- upuszczenie: ważność zostaje przy rzeczy, pole należy do miejsca (24 XII; do 23 XII kafel niósł swoją wielkość) ---------
const ruszone = (przed, po, bez = [], eps = 0.01) => [...przed.komorki].filter(([id, a]) => { const b = po.komorki.get(id); return !bez.includes(id) && (!b || Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h)) > eps); }).map(([id]) => id);
const suma = (u) => [...u.komorki.values(), ...u.dzielnice.map((D) => D.naglowek).filter(Boolean)].reduce((a, p) => a + pole(p), 0); // kafle i nagłówki rodzin: razem całe okno
test('przestawienie rusza tylko to, czego ręka dotknęła: poza niesionym i celem najwyżej 3 kafle z 29 (8 z 600), a kafel leży tam, gdzie go puszczono', () => {
  for (const [n, granica0] of [[29, 3], [600, 8]]) for (const o of OKNA) {
    const granica = n === 29 && o[0] * o[1] < 300e3 ? 6 : granica0; // na telefonie wagi są płaskie, więc puste pole bierze czasem cały rząd małych kafli
    const rz = zestaw(n), st = n === 29 ? STALY29 : M.ukladStaly({ rzeczy: rz, miara: 'c' }), kont = kontekst(rz, st, o), { regula, uklad: przed } = stan(SAME_WAGI, kont), r = los(71), ids = rz.map((p) => p.id);
    let ile = 0, pod = 0, najw = 0;
    for (let i = 0; i < (n === 29 ? 600 : 80); i++) {
      const id = ids[Math.floor(r() * ids.length)], pkt = { x: r() * o[0], y: r() * o[1] }, c = M.celUpuszczenia(przed, pkt, id); if (!c || c.strefa.includes(':')) continue; // krawędź tacy i okna: osobny gest, przestrzen-luzem.test.mjs
      const po = stan(M.ruchMozaiki(regula, c.strefa === 'srodek' ? { co: 'zamien', a: id, b: c.cel } : { co: 'wstawObok', id, cel: c.cel, strona: c.strefa }, kont).regula, kont).uklad;
      const inne = ruszone(przed, po, [id, c.cel]); ile++; najw = Math.max(najw, inne.length); if (zawiera(po.komorki.get(id), pkt)) pod++;
      assert.ok(Math.abs(suma(po) - o[0] * o[1]) < 1, 'okno dalej wypełnione');
      if (c.strefa === 'srodek') { assert.deepEqual(inne, [], 'zamiana nie rusza nikogo poza dwoma'); for (const [x, y] of [[id, c.cel], [c.cel, id]]) for (const k of 'xywh') assert.ok(Math.abs(po.komorki.get(x)[k] - przed.komorki.get(y)[k]) < 0.01, 'zamiana to zamiana pól'); }
    }
    console.log(`[przestawienie] ${n} rzeczy, ${o.join('×')}: ${ile} ruchów, najwięcej ruszonych innych ${najw}, puszczony pod ręką ${pct(pod, ile)}`);
    assert.ok(najw <= granica, `${n} rzeczy, ${o}: ruszyło się ${najw} innych`); assert.ok(pod / ile >= 0.98, `${n}, ${o}: pod ręką ${pct(pod, ile)}`);
  }
});
// 26 XII 2026, Opus czatu. Na jego Starcie (układ „Pulpit 2”, pole 1404 × 860, 39 kafli) FrameMatter i Splat Game Lab miały po 24 px szerokości, a „JURE” 14 px wysokości i żadnego imienia.
test('każde imię ma swoje miejsce: na komputerze żaden kafel nie jest paskiem, ważniejszy dalej większy, a ruch ręki prawie nikogo więcej nie rusza; telefon bez zmian; wąski z jego ręki zostaje', () => {
  for (const o of [[1920, 1046], [1404, 860], [1100, 700]]) for (const miara of ['c', 'a28']) {
    const kont = kontekst(PROJEKTY, STALY29, o, miara), { regula, uklad: u } = stan({}, kont), K = [...u.komorki.values()]; assert.ok(K.every((k) => k.w >= 70 && k.h >= 40), `${o} ${miara}: ${K.filter((k) => k.w < 70 || k.h < 40).map((k) => `${k.w | 0}×${k.h | 0}`)}`); assert.ok(Math.abs(suma(u) - o[0] * o[1]) < 1);
    let zle = 0, par = 0; for (const a of PROJEKTY) for (const b of PROJEKTY) { const wa = M.wagaRzeczy(a, miara), wb = M.wagaRzeczy(b, miara); if (!(wa > wb)) continue; par++; if (pole(u.komorki.get(a.id)) < pole(u.komorki.get(b.id))) zle++; } assert.ok(zle / par < 0.08, `${o} ${miara}: ${pct(zle, par)} par w złej kolejności`);
    const r = los(71), ids = PROJEKTY.map((p) => p.id), trzeci = []; for (let i = 0; i < 200; i++) { const id = ids[Math.floor(r() * ids.length)], c = M.celUpuszczenia(u, { x: r() * o[0], y: r() * o[1] }, id); if (!c || c.strefa.includes(':')) continue; const po = stan(M.ruchMozaiki(regula, c.strefa === 'srodek' ? { co: 'zamien', a: id, b: c.cel } : { co: 'wstawObok', id, cel: c.cel, strona: c.strefa }, kont).regula, kont).uklad;
      trzeci.push([...u.komorki].filter(([k]) => k !== id && k !== c.cel).map(([k, a]) => Math.max(...['x', 'y', 'w', 'h'].map((q) => Math.abs(a[q] - po.komorki.get(k)[q])))).sort((a, b) => b - a)[2]); }
    trzeci.sort((a, b) => a - b); console.log(`[miejsce na imię] ${o.join('×')} ${miara}: najwęższy ${Math.min(...K.map((k) => k.w)) | 0}, najniższy ${Math.min(...K.map((k) => k.h)) | 0}; w złej kolejności ${pct(zle, par)}; trzeci ruszony kafel w 90% ruchów ${trzeci[Math.floor(trzeci.length * 0.9)].toFixed(0)} px, najdalej ${trzeci.at(-1).toFixed(0)}`); assert.ok(trzeci[Math.floor(trzeci.length * 0.9)] < 4 && trzeci.at(-1) < 100);
  }
  const tel = kontekst(PROJEKTY, STALY29, [390, 733]); assert.deepStrictEqual(posortowane(stan({}, tel).uklad.komorki), posortowane(stan(SAME_WAGI, tel).uklad.komorki), 'telefon: same wagi');
  // linia pociągnięta ręką staje tam, gdzie stałaby bez tej reguły (granicę daje dalej tylko najmniejsza waga rzeczy, nie imię)
  const kont = kontekst(PROJEKTY, STALY29, [1404, 860]), { regula, uklad: u } = stan({}, kont); let wezszych = 0;
  for (const c of u.ciecia.filter((x) => x.region.w > 180 && x.region.h > 100)) { const po = (R) => { const k = stan(M.przesunCiecie(R, c.sciezka, 30 / (c.d === 'x' ? c.region.w : c.region.h), kont), kont).uklad.ciecia.find((x) => x.sciezka === c.sciezka); return k.udzial; }, a = po(regula), b = po({ ...regula, ...SAME_WAGI }); assert.ok(Math.abs(a - b) < 1e-9, `${c.sciezka}: ${a} ≠ ${b}`); if (a * (c.d === 'x' ? c.region.w : c.region.h) < 80) wezszych++; }
  assert.ok(wezszych >= 3, 'ręka robi też wąskie: ' + wezszych);
});
test('sto ruchów ręką: okno wypełnione, nic nie nachodzi, każdy kafel jest; „Ułóż od nowa według reguły” oddaje układ, jakby ręki nie było', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), { regula: R0, uklad: c0 } = stan({}, kont), r = los(83), ids = PROJEKTY.map((p) => p.id); let R = R0, u = c0;
  for (let i = 0; i < 100; i++) {
    const id = ids[Math.floor(r() * ids.length)], c = M.celUpuszczenia(u, { x: r() * 1920, y: r() * 1046 }, id); if (!c) continue;
    R = JSON.parse(JSON.stringify(c.strefa === 'srodek' ? M.zamien(R, id, c.cel, kont) : M.wstawObok(R, id, c.cel, c.strefa, kont))); u = stan(R, kont).uklad;
  }
  assert.equal(u.komorki.size, 29); assert.ok(Math.abs(suma(u) - 1920 * 1046) < 1, 'całe okno'); const P = [...u.komorki.values()]; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) assert.ok(czescWspolna(P[i], P[j]) < 0.5);
  const cofniete = stan(M.nadmuchajOdNowa(M.bezPoprawek(R), kont), kont).uklad; assert.deepEqual(ruszone(c0, cofniete), []);
});
// Rodzina niesiona za nazwę i róg kafla (24 XII 2026, Opus czatu; obca ręka: „rodzina: nic się nie dzieje”, „róg zamienia kafle”)
test('rodzina na środku innej zamienia się z nią polami, na brzegu staje obok; reszta rodzin stoi, wnętrza jadą w tych samych proporcjach, podgląd = wynik', () => {
  for (const o of OKNA) {
    const kont = kontekst(PROJEKTY, STALY29, o), { regula, uklad: u } = stan(SAME_WAGI, kont), D = (x, k) => x.dzielnice.find((d) => d.klucz === k), klucze = u.dzielnice.map((d) => d.klucz); let zamian = 0, obok = 0, najw = 0;
    for (const a of klucze) for (const b of klucze) for (const strefa of ['srodek', 'n', 's', 'e', 'w']) { if (a === b) continue;
      const w = M.ruchMozaiki(regula, strefa === 'srodek' ? { co: 'zamienDzielnice', a, b } : { co: 'wstawDzielnice', id: a, cel: b, strona: strefa }, kont), po = stan(w.regula, kont).uklad; assert.deepEqual(w.zmiany, []); assert.equal(w.regula.z, 'reka');
      assert.deepStrictEqual(posortowane(M.podgladDzielnicy(regula, a, b, strefa, kont).prostokaty), posortowane(po.prostokaty), 'podgląd = wynik'); assert.ok(Math.abs(suma(po) - o[0] * o[1]) < 1, 'okno dalej wypełnione'); assert.equal(po.komorki.size, 29);
      const inne = klucze.filter((k) => k !== a && k !== b && ['x', 'y', 'w', 'h'].some((q) => Math.abs(D(po, k).prostokat[q] - D(u, k).prostokat[q]) > 0.01)); najw = Math.max(najw, inne.length);
      if (strefa === 'srodek') { zamian++; assert.deepEqual(inne, []); for (const q of ['x', 'y', 'w', 'h']) { assert.ok(Math.abs(D(po, a).prostokat[q] - D(u, b).prostokat[q]) < 0.01); assert.ok(Math.abs(D(po, b).prostokat[q] - D(u, a).prostokat[q]) < 0.01); } }
      else { obok++; const A = D(po, a).prostokat, B = D(po, b).prostokat, d = strefa === 'e' ? A.x - (B.x + B.w) : strefa === 'w' ? B.x - (A.x + A.w) : strefa === 's' ? A.y - (B.y + B.h) : B.y - (A.y + A.h); assert.ok(Math.abs(d) < 0.01, 'stoi przy wskazanym brzegu'); }
      const udzial = (x, k) => { const cz = D(x, k).czlonkowie, pola = cz.map((i) => pole(x.komorki.get(i))), s0 = pola.reduce((p, q) => p + q, 0); return pola.map((p) => p / s0); }; udzial(po, a).forEach((v, i) => assert.ok(Math.abs(v - udzial(u, a)[i]) < 0.02, 'wnętrze jedzie z rodziną')); }
    console.log(`[rodziny] ${o.join('×')}: ${zamian} zamian, ${obok} wstawień, najwięcej ruszonych innych rodzin ${najw}`); assert.ok(najw <= (o[0] * o[1] < 450e3 ? 5 : 3), String(najw));
  }
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), { regula, uklad: u } = stan({}, kont), D = u.dzielnice[0], E = u.dzielnice[1], sr = (p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
  assert.deepEqual(M.celDzielnicy(u, sr(E.prostokat), D.klucz), { cel: E.klucz, strefa: 'srodek' }); assert.equal(M.celDzielnicy(u, sr(D.prostokat), D.klucz), null, 'nad sobą nic nie robi'); assert.equal(M.celDzielnicy(u, { x: -5, y: 3 }, D.klucz), null);
  for (const r of [{ co: 'zamienDzielnice', a: D.klucz, b: 'nie ma' }, { co: 'wstawDzielnice', id: D.klucz, cel: D.klucz, strona: 'e' }]) assert.deepStrictEqual(posortowane(stan(M.ruchMozaiki(regula, r, kont).regula, kont).uklad.prostokaty), posortowane(u.prostokaty)); assert.equal(M.ruchMozaiki(regula, { co: 'wstawDzielnice', id: D.klucz, cel: E.klucz, strona: 'x' }, kont).regula, regula);
});
test('kafel puszczony na nazwę cudzej rodziny idzie do niej: podgląd mówi prawdę, nikt nie ginie, a nad własną nazwą nic się nie dzieje', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), { regula, uklad: u } = stan({}, kont), zNazwa = u.dzielnice.filter((d) => d.naglowek && d.klucz.startsWith('r:')), nad = (d) => ({ x: d.naglowek.x + 20, y: d.naglowek.y + d.naglowek.h / 2 }); let ruchow = 0, inaczej = 0; assert.ok(zNazwa.length >= 4);
  for (const A of zNazwa) for (const B of zNazwa) { const id = A.czlonkowie[0], k = M.celNazwy(u, nad(B), id); if (A === B) { assert.equal(k, null, 'nad własną nazwą'); continue; }
    assert.equal(k, B.klucz.slice(2)); assert.equal(M.celUpuszczenia(u, nad(B), id, regula), null, 'nazwa nie jest żadnym kaflem');
    const R = { ...M.wyjmijZDrzew(regula, [id], kont), rodziny: { [id]: k } }, rz = M.rodzinyZReki({ rzeczy: PROJEKTY, rodziny: RODZINY }, R).rzeczy, po = stan(R, { ...kont, rzeczy: rz, staly: M.ukladStaly({ rzeczy: rz, rodziny: RODZINY, miara: 'c', regula: R }) }).uklad; ruchow++; assert.equal(po.komorki.size, 29); assert.ok(po.dzielnice.find((d) => d.klucz === B.klucz).czlonkowie.includes(id));
    assert.deepStrictEqual(posortowane(M.podgladRodziny(regula, [id], k, { ...kont, miejsca: null, rodziny: RODZINY }).prostokaty), posortowane(po.prostokaty), 'podgląd = wynik'); if (JSON.stringify(posortowane(M.podgladRodziny(regula, [id], k, kont).prostokaty)) !== JSON.stringify(posortowane(po.prostokaty))) inaczej++; }
  console.log(`[nazwa rodziny] ${ruchow} ruchów; w ${inaczej} podgląd ze starego stanu stałego pokazałby inne miejsce`); assert.ok(inaczej > 0, 'to rozróżnienie coś znaczy'); assert.equal(M.celNazwy(null, { x: 1, y: 1 }, 'x'), null); assert.equal(M.celNazwy(u, null, 'x'), null);
});
test('róg kafla daje dwie linie, brzeg jedną, środek żadnej; ciągnięty róg rośnie w obie strony i idzie za ręką', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), { regula, uklad: u } = stan({}, kont); let rogow = 0, dwie = 0, za = 0, ciagnietych = 0;
  for (const [id, r] of u.prostokaty) { assert.deepEqual(M.linieW(u, { x: r.x + r.w / 2, y: r.y + r.h / 2 }, regula).linie, [], 'środek niesie: ' + id);
    for (const [kx, ky, kur] of [[1, 1, 'nwse-resize'], [0, 0, 'nwse-resize'], [1, 0, 'nesw-resize'], [0, 1, 'nesw-resize']]) { const q = { x: kx ? r.x + r.w - 3 : r.x + 3, y: ky ? r.y + r.h - 3 : r.y + 3 }, L = M.linieW(u, q, regula); if ((kx ? r.x + r.w > 1912 : r.x < 8) || (ky ? r.y + r.h > 1038 : r.y < 34)) continue; rogow++; if (L.linie.length !== 2) continue; dwie++; assert.equal(L.kursor, kur); assert.deepEqual(L.linie.map((c) => c.d).sort(), ['x', 'y']); assert.ok(L.linie[0].sciezka.length <= L.linie[1].sciezka.length);
      const cel = { x: q.x + (kx ? 14 : -14), y: q.y + (ky ? 14 : -14) }; let R = regula, uk = u; for (const c of L.linie) { R = M.przesunCiecie(R, c.sciezka, M.udzialZPunktu(uk.ciecia.find((x) => x.sciezka === c.sciezka), { x: c.d === 'x' ? cel.x + c.pozycja - q.x : cel.x, y: c.d === 'y' ? cel.y + c.pozycja - q.y : cel.y }), kont); uk = stan(R, kont).uklad; }
      const p = uk.prostokaty.get(id); ciagnietych++; if (Math.abs((kx ? p.x + p.w - (r.x + r.w) : r.x - p.x) - 14) < 1 && Math.abs((ky ? p.y + p.h - (r.y + r.h) : r.y - p.y) - 14) < 1) za++; } }
  console.log(`[róg] ${dwie} z ${rogow} rogów wewnątrz okna daje dwie linie; ${za} z ${ciagnietych} idzie za ręką w obie strony`); assert.ok(dwie / rogow > 0.8, `${dwie}/${rogow}`); assert.ok(za / ciagnietych > 0.85, `${za}/${ciagnietych}`);
  assert.deepEqual(M.linieW(null, { x: 1, y: 1 }), { linie: [], kursor: null }); assert.deepEqual(M.linieW(u, null), { linie: [], kursor: null });
});
// Druga linia (Fable, 24 XII): kafel przerzucony na drugą stronę sąsiada tracił blisko połowę pola, a sąsiad rósł do trzech razy.
const poRuchach = (n, kont, ziarno) => { const ids = PROJEKTY.map((p) => p.id), r = los(ziarno); let { regula: R, uklad: u } = stan(SAME_WAGI, kont); for (let i = 0; i < n; i++) { const id = ids[Math.floor(r() * ids.length)], c = M.celUpuszczenia(u, { x: r() * kont.okno.w, y: r() * kont.okno.h }, id); if (!c || c.strefa.includes(':')) continue; R = c.strefa === 'srodek' ? M.zamien(R, id, c.cel, kont) : M.wstawObok(R, id, c.cel, c.strefa, kont); u = stan(R, kont).uklad; } return { R, u }; };
const paryLisci = (n, L = []) => { if (n && 'g' in n) paryLisci(n.w, L); else if (n && n.a) { if ('r' in n.a && 'r' in n.b) L.push([n.a.r, n.b.r], [n.b.r, n.a.r]); paryLisci(n.a, L); paryLisci(n.b, L); } return L; };
test('przerzut na drugą stronę sąsiada z tej samej pary zostawia oba pola bez zmian i nie rusza nikogo innego, na świeżej planszy i po 40 ruchach', () => {
  // osiem ziaren na dużym oknie: do 24 XII pola czytało się z wagi węzła, a gdy para miała nad sobą wagę miejsca, przerzut zmieniał obie wielkości (ziarno 97 tego nie pokazywało)
  for (const [o, ziarna] of [[[1920, 1046], [97, 1, 2, 3, 4, 5, 6, 7]], [[390, 733], [97]]]) for (const ziarno of ziarna) for (const ile of ziarno === 97 ? [0, 40] : [40]) {
    const kont = kontekst(PROJEKTY, STALY29, o), { R, u } = poRuchach(ile, kont, ziarno), d = R.drzewa[Object.keys(R.drzewa).find((P) => R.drzewa[P] && R.drzewa[P].korzen)].korzen, pary = paryLisci(d); assert.ok(pary.length >= 8, 'są pary do sprawdzenia: ' + pary.length);
    for (const [x, c] of pary) for (const strona of ['n', 's', 'e', 'w']) {
      const po = stan(M.wstawObok(R, x, c, strona, kont), kont).uklad; assert.deepEqual(ruszone(u, po, [x, c]), [], `${x} przy ${c} (${strona}) rusza innych`);
      for (const k of [x, c]) assert.ok(Math.abs(pole(po.komorki.get(k)) / pole(u.komorki.get(k)) - 1) < 1e-6, `${k}: pole ${pole(u.komorki.get(k)).toFixed(0)} → ${pole(po.komorki.get(k)).toFixed(0)}`);
    }
  }
});
test('„wszystkie wielkości z miary”: po 40 ruchach ręką drzewo zostaje to samo, a pola wracają do miary; „Leży tu, bo” mówi o ręce także wtedy, gdy wagę niesie grupa nad kaflem', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), { R, u } = poRuchach(40, kont, 97), Z = M.bezPoprawek(R), po = stan(Z, kont).uklad, bezM = (n) => JSON.stringify(n, (k, v) => (k === 'm' ? undefined : v));
  for (const P of Object.keys(R.drzewa)) assert.equal(bezM(Z.drzewa[P].korzen), bezM(R.drzewa[P].korzen), 'te same miejsca');
  const waga = (id) => M.wagaRzeczy(PROJEKTY.find((p) => p.id === id), 'c'), razem = PROJEKTY.reduce((a, p) => a + waga(p.id), 0), odchyl = (w) => [...w.komorki].map(([id, k]) => pole(k) / (1920 * 1046) / (waga(id) / razem)), [przed, teraz] = [odchyl(u), odchyl(po)];
  console.log(`[wielkości z miary] pole wobec miary przed: ${Math.min(...przed).toFixed(2)}–${Math.max(...przed).toFixed(2)}, po: ${Math.min(...teraz).toFixed(2)}–${Math.max(...teraz).toFixed(2)}`);
  assert.ok(Math.min(...teraz) > 0.6 && Math.max(...teraz) < 1.15); assert.ok(Math.max(...przed) > 2, 'było co przywracać');
  const zdanie = (reg, id) => M.lezyTuBo(PROJEKTY.find((p) => p.id === id), null, reg, { stan: 'ciekly' }), oderwane = [...u.komorki.keys()].filter((id, i) => Math.abs(przed[i] / teraz[i] - 1) > 0.5);
  assert.ok(oderwane.length > 5); for (const id of oderwane) assert.match(zdanie(R, id), /ręka zmieniła jej wielkość/, id); for (const id of u.komorki.keys()) assert.doesNotMatch(zdanie(Z, id), /zmieniła jej wielkość/, id);
});
test('nowa rzecz na planszy ułożonej ręką dzieli pole najbliższego sąsiada, a reszta stoi; gdy zniknie, sąsiad ma swoje pole z powrotem', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]), R = M.wstawObok(stan({}, kont).regula, 'p01', 'p22', 'e', kont), przed = stan(R, kont).uklad;
  for (const nowa of [{ id: 'p99', nazwa: 'Projekt-99', rodzina: 'rod-b', miary: { c: 300, a28: 10 } }, { id: 'p98', nazwa: 'Projekt-98', rodzina: 'rod-z', miary: { c: 50 } }]) {
    const rz = [...PROJEKTY, nowa], k2 = kontekst(rz, M.ukladStaly({ rzeczy: rz, rodziny: RODZINY, miara: 'c' }), [1920, 1046]), s2 = stan(R, k2), inne = ruszone(przed, s2.uklad);
    assert.ok(s2.uklad.komorki.has(nowa.id)); assert.ok(inne.length >= 1 && inne.length <= (nowa.rodzina === 'rod-z' ? 7 : 1), `${nowa.id}: ruszyło się ${inne}`);
  }
});

test('upuszczenie a) podgląd = wynik: podgladUpuszczenia oddaje bit w bit układ po zamien albo wstawObok (29 i 600 rzeczy, każda strefa)', () => {
  for (const n of [29, 600]) {
    const rz = zestaw(n), st = n === 29 ? STALY29 : M.ukladStaly({ rzeczy: rz, miara: 'c' });
    const kont = kontekst(rz, st, [1920, 1046]);
    const { regula } = stan({}, kont);
    const r = los(31), ids = rz.map((p) => p.id);
    for (let i = 0; i < 40; i++) {
      const a = ids[Math.floor(r() * ids.length)], b = ids[Math.floor(r() * ids.length)];
      if (a === b) continue;
      const strefa = ['srodek', 'n', 's', 'e', 'w'][i % 5];
      const po = strefa === 'srodek' ? M.zamien(regula, a, b, kont) : M.wstawObok(regula, a, b, strefa, kont);
      const wynik = stan(po, kont).uklad, podglad = M.podgladUpuszczenia(regula, a, b, strefa, kont);
      assert.deepStrictEqual(posortowane(podglad.prostokaty), posortowane(wynik.prostokaty), `${n}: ${a} → ${b} (${strefa})`);
      assert.deepStrictEqual(podglad.dzielnice, wynik.dzielnice);
      // przestawienie nie zmienia ważności rzeczy: wagi te same, pole niesie miejsce
      assert.deepStrictEqual(po.wagi, regula.wagi);
    }
  }
});

test('upuszczenie b) cel i strefa z zamrożonego układu sprzed chwytu: ten sam punkt daje ten sam cel, jakikolwiek podgląd jest pokazany', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula, uklad: przed } = stan({}, kont);
  const r = los(41);
  let rozne = 0, punkty = 0;
  for (let i = 0; i < 300; i++) {
    const pkt = { x: r() * 1920, y: r() * 1046 };
    const c = M.celUpuszczenia(przed, pkt, 'p01');
    // podgląd po poprzednim celu płynie pod kursorem; cel liczony z układu sprzed chwytu się nie zmienia
    const podglad = c ? M.podgladUpuszczenia(regula, 'p01', c.cel, c.strefa, kont) : przed;
    assert.deepStrictEqual(M.celUpuszczenia(przed, pkt, 'p01'), c);
    const zPodgladu = M.celUpuszczenia(podglad, pkt, 'p01');
    if (JSON.stringify(zPodgladu) !== JSON.stringify(c)) rozne++;
    punkty++;
    if (c && !c.strefa.includes(':')) { assert.notEqual(c.cel, 'p01'); assert.ok(zawiera(przed.komorki.get(c.cel), pkt)); assert.equal(c.strefa, M.strefaUpuszczenia(przed.komorki.get(c.cel), pkt)); }
  }
  assert.equal(M.celUpuszczenia(przed, sr(przed.komorki.get('p01')), 'p01'), null, 'nad własną komórką nie ma celu');
  console.log(`[upuszczenie b] w ${rozne} z ${punkty} punktów cel liczony z pokazanego podglądu byłby inny niż z układu sprzed chwytu (to byłoby migotanie)`);
});

// c) Pomiar: jak często punkt upuszczenia leży w nowym polu niesionej rzeczy i jak daleko od niego jest to pole.
function pomiarUpuszczenia([W, H], ziarno = 51, proby = 2000) {
  const kont = kontekst(PROJEKTY, STALY29, [W, H]);
  const { regula, uklad: przed } = stan({}, kont);
  const r = los(ziarno), ids = PROJEKTY.map((p) => p.id);
  const wyn = { srodek: [], brzeg: [] };
  for (let i = 0; i < proby; i++) {
    const id = ids[Math.floor(r() * ids.length)];
    const pkt = { x: r() * W, y: r() * H };
    const c = M.celUpuszczenia(przed, pkt, id);
    if (!c) continue;
    const po = c.strefa === 'srodek' ? M.zamien(regula, id, c.cel, kont) : M.wstawObok(regula, id, c.cel, c.strefa, kont);
    const k = stan(po, kont).uklad.komorki.get(id);
    const dx = Math.max(k.x - pkt.x, 0, pkt.x - (k.x + k.w)), dy = Math.max(k.y - pkt.y, 0, pkt.y - (k.y + k.h));
    wyn[c.strefa === 'srodek' ? 'srodek' : 'brzeg'].push(Math.hypot(dx, dy));
  }
  const opis = (L) => { const s = L.slice().sort((a, b) => a - b), q = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))]; return { n: s.length, w: s.filter((d) => d === 0).length / s.length, med: q(0.5), p90: q(0.9), max: s[s.length - 1] }; };
  return { srodek: opis(wyn.srodek), brzeg: opis(wyn.brzeg) };
}
const POMIAR_UPUSZCZENIA = [[1920, 1046], [390, 733]].map((o) => ({ o, ...pomiarUpuszczenia(o) }));
const opisUpuszczenia = POMIAR_UPUSZCZENIA.map(({ o, srodek: z, brzeg: b }) => `${o[0]}×${o[1]}: zamiana ${pct(z.w * z.n, z.n)} w nowym polu (n ${z.n}; odległość mediana ${z.med.toFixed(0)}, 90% ${z.p90.toFixed(0)}, najwięcej ${z.max.toFixed(0)} px), wstawienie ${pct(b.w * b.n, b.n)} (n ${b.n}; ${b.med.toFixed(0)} / ${b.p90.toFixed(0)} / ${b.max.toFixed(0)} px)`).join('; ');
// Progi z pomiaru (ziarno 51, 2000 punktów): do 23 XII punkt leżał w nowym polu przy 68–70% zamian i 83–85% wstawień, bo wielkość
// szła za rzeczą; od 24 XII pole należy do miejsca, więc zamiana trafia zawsze, a wstawienie prawie zawsze.
test(`upuszczenie c) punkt upuszczenia w nowym polu niesionej rzeczy: ${opisUpuszczenia}`, () => {
  console.log('[upuszczenie c] ' + opisUpuszczenia);
  for (const { o, srodek: z, brzeg: b } of POMIAR_UPUSZCZENIA) {
    assert.ok(z.w === 1 && b.w >= 0.97, `${o}: zamiana ${z.w}, wstawienie ${b.w}`);
    assert.ok(z.max === 0 && b.p90 === 0, `${o}: zamiana ${z.max}, 90. centyl wstawienia ${b.p90}`);
  }
});

// --- postura z histerezą -------------------------------------------------------------------------------------------------
test('postura z histerezą: z poziomu na pion dopiero poniżej 0,9, z pionu na poziom dopiero powyżej 1,1; bez poprzedniej jak dotąd; stanCiekly ją oddaje', () => {
  assert.equal(M.postura({ w: 1000, h: 1000 }), 'pion');
  assert.equal(M.postura({ w: 1001, h: 1000 }), 'poziom');
  assert.equal(M.postura({ w: 950, h: 1000 }, 'poziom'), 'poziom');
  assert.equal(M.postura({ w: 899, h: 1000 }, 'poziom'), 'pion');
  assert.equal(M.postura({ w: 1050, h: 1000 }, 'pion'), 'pion');
  assert.equal(M.postura({ w: 1101, h: 1000 }, 'pion'), 'poziom');
  const kont = kontekst(PROJEKTY, STALY29, [950, 1000]);
  const a = stan({}, { ...kont, poprzedniaPostura: 'poziom' }), b = stan({}, kont);
  assert.deepEqual([a.postura, b.postura], ['poziom', 'pion']);
  assert.ok(a.regula.drzewa.poziom && !a.regula.drzewa.pion);
  assert.deepStrictEqual(posortowane(M.ukladCiekly({ ...kont, regula: a.regula, poprzedniaPostura: 'poziom' }).prostokaty), posortowane(a.uklad.prostokaty));
});

// --- partia nowych rzeczy --------------------------------------------------------------------------------------------------
test('partia nowych rzeczy: w trybie „reka” 600 nowych wchodzi bez przebudowy drzewa ręki; w trybie „miejsca” mała partia wchodzi obok, duża (> 25%) przebudowuje', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula } = stan({}, kont);
  const reka = M.zamien(regula, 'p01', 'p02', kont);
  const nowe = generuj(600, 77).map((r) => ({ ...r, rodzina: 'rod-' + 'abcdefghij'[Number(r.rodzina.slice(4)) % 10] }));
  const rz = [...PROJEKTY, ...nowe], st = M.ukladStaly({ rzeczy: rz, rodziny: RODZINY, miara: 'c' });
  const t0 = performance.now();
  const po = M.dopasujDoRzeczy(reka, rz, st, kont);
  const czas = performance.now() - t0;
  const bezNowych = (k) => { let x = k; for (const r of nowe) x = usun(x, r.id); return x; };
  for (const P of Object.keys(reka.drzewa)) assert.equal(JSON.stringify(bezNowych(po.drzewa[P].korzen)), JSON.stringify(reka.drzewa[P].korzen), `${P}: drzewo ręki przebudowane`);
  assert.equal(liscie(po.drzewa.poziom.korzen).length, 629);
  const u = M.ukladCiekly({ ...kont, rzeczy: rz, regula: po });
  assert.equal(u.prostokaty.size, 629);
  // przez stanCiekly ta sama droga
  const t1 = performance.now();
  const s2 = stan(reka, kontekst(rz, st, [1920, 1046]));
  const czas2 = performance.now() - t1;
  assert.equal(JSON.stringify(bezNowych(s2.regula.drzewa.poziom.korzen)), JSON.stringify(reka.drzewa.poziom.korzen));
  // miejsca: trzy nowe → wchodzą obok; 600 nowych → przebudowa
  const trzy = nowe.slice(0, 3), rz3 = [...PROJEKTY, ...trzy], st3 = M.ukladStaly({ rzeczy: rz3, rodziny: RODZINY, miara: 'c' });
  const m3 = stan(regula, kontekst(rz3, st3, [1920, 1046])).regula;
  let x = m3.drzewa.poziom.korzen; for (const r of trzy) x = usun(x, r.id);
  assert.equal(JSON.stringify(x), JSON.stringify(regula.drzewa.poziom.korzen));
  const m600 = stan(regula, kontekst(rz, st, [1920, 1046])).regula;
  assert.equal(JSON.stringify(m600.drzewa.poziom.korzen), JSON.stringify(M.zbudujDrzewo({ rzeczy: rz, staly: st, okno: { w: 1920, h: 1046 }, miara: 'c', poprzednie: regula.drzewa.poziom }).korzen));
  const prog = stan({ ...regula, progPrzebudowy: 1 }, kontekst(rz, st, [1920, 1046])).regula;
  x = prog.drzewa.poziom.korzen; for (const r of nowe) x = usun(x, r.id);
  assert.equal(JSON.stringify(x), JSON.stringify(regula.drzewa.poziom.korzen), 'próg z reguły: partia wchodzi obok');
  console.log(`[partia] 600 nowych do drzewa ręki: dopasujDoRzeczy (obie postury) ${czas.toFixed(1)} ms, stanCiekly (jedna postura z układem) ${czas2.toFixed(1)} ms`);
  assert.ok(czas < 500, `${czas} ms`);
});
function usun(n, id) {
  if (!n) return null;
  if ('r' in n) return n.r === id ? null : n;
  if ('g' in n) { const w = usun(n.w, id); return w ? (w === n.w ? n : { ...n, w }) : null; }
  const a = usun(n.a, id), b = usun(n.b, id);
  if (!a) return b; if (!b) return a;
  return a === n.a && b === n.b ? n : { ...n, a, b };
}

// --- okno -------------------------------------------------------------------------------------------------------------------
test('okno: zmiana rozmiaru w tej samej posturze skaluje komórki dokładnie do wysokości nagłówków (bez nagłówków co do 1e-9), zmiana postury bierze drugie drzewo', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula } = stan({}, kont);
  for (const naglowek of [{ wys: 0 }, null]) {
    const k = 1600 / 1920;
    const a = M.ukladCiekly({ ...kont, regula, naglowek }), b = M.ukladCiekly({ ...kont, regula, naglowek, okno: { w: 1600, h: 1046 * k } });
    let najw = 0;
    for (const [id, p] of a.komorki) { const q = b.komorki.get(id); for (const x of ['x', 'y', 'w', 'h']) najw = Math.max(najw, Math.abs(q[x] - p[x] * k)); }
    console.log(`[okno] ${naglowek ? 'bez nagłówków' : 'z nagłówkami 22 px'}: największe odchylenie komórki od skali ${najw.toExponential(2)} px`);
    if (naglowek) assert.ok(najw <= 1e-9, `${najw}`);
  }
  const { regula: r2 } = stan(regula, kontekst(PROJEKTY, STALY29, [733, 1200]));
  assert.ok(r2.drzewa.pion && r2.drzewa.poziom);
  assert.equal(topologia(r2, 'poziom'), topologia(regula, 'poziom'));
  assert.equal(M.postura({ w: 733, h: 1200 }), 'pion');
});

// --- tryb ---------------------------------------------------------------------------------------------------------------
test('tryb: „miejsca” przebudowuje drzewo po zmianie porządku położeń z ręki (te same zbiory liści zachowują kierunek), sama zmiana danych nie; „reka” jest zamrożona; nadmuchajOdNowa wraca do miejsc', () => {
  const [W, H] = [1920, 1046];
  const miejsca = new Map(PROJEKTY.slice(0, 8).map((p, i) => [p.id, { x: 300 * i, y: (i % 3) * 400 }]));
  const st = M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
  const { regula } = stan({}, kontekst(PROJEKTY, st, [W, H]));
  const m2 = new Map(miejsca); m2.set('p01', { x: 5000, y: 2000 });
  const st2 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: m2, rodziny: RODZINY, miara: 'c' });
  const { regula: r2 } = stan(regula, kontekst(PROJEKTY, st2, [W, H]));
  assert.notEqual(topologia(r2), topologia(regula));
  const kier = (k) => { const out = new Map(); const idz = (n) => { if ('r' in n) return [n.r]; if ('g' in n) { idz(n.w); return ['#' + n.g]; } const L = [...idz(n.a), ...idz(n.b)]; out.set(L.slice().sort().join(','), n.d); return L; }; idz(k); return out; };
  const k1 = kier(regula.drzewa.poziom.korzen), k2 = kier(r2.drzewa.poziom.korzen);
  let wspolne = 0;
  for (const [zb, d] of k2) if (k1.has(zb)) { wspolne++; assert.equal(d, k1.get(zb), `kierunek węzła ${zb}`); }
  console.log(`[tryb] po przełożeniu jednej rzeczy ${wspolne} z ${k2.size} węzłów ma ten sam zbiór liści i ten sam kierunek`);
  const dane = PROJEKTY.map((p) => ({ ...p, miary: { ...p.miary, c: p.miary.c * 3 + 7 } }));
  const st3 = M.ukladStaly({ rzeczy: dane, miejsca, rodziny: RODZINY, miara: 'c' });
  assert.equal(stan(regula, kontekst(dane, st3, [W, H])).regula, regula);
  const rr = M.zamien(regula, 'p02', 'p20', kontekst(PROJEKTY, st, [W, H]));
  assert.equal(rr.z, 'reka');
  assert.equal(stan(rr, kontekst(PROJEKTY, st2, [W, H])).regula, rr);
  const od = M.nadmuchajOdNowa(rr, kontekst(PROJEKTY, st2, [W, H]));
  assert.equal(od.z, 'miejsca');
  assert.equal(JSON.stringify(od.drzewa.poziom.korzen), JSON.stringify(M.zbudujDrzewo({ rzeczy: PROJEKTY, staly: st2, okno: { w: W, h: H }, miara: 'c' }).korzen));
});

// --- dopasowanie do rzeczy ---------------------------------------------------------------------------------------------
test('nowa rzecz wchodzi obok najbliższej ze swojej rodziny, znikła wychodzi, a reszta drzewa się nie zmienia', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula } = stan({}, kont);
  const nowa = { id: 'p99', nazwa: 'Projekt-99', rodzina: 'rod-b', miary: { c: 300, a28: 10 } };
  const rz = [...PROJEKTY, nowa], st = M.ukladStaly({ rzeczy: rz, rodziny: RODZINY, miara: 'c' });
  const { regula: r2, uklad: c2 } = stan(regula, kontekst(rz, st, [1920, 1046]));
  const s1 = sciezki(regula.drzewa.poziom.korzen), s2 = sciezki(r2.drzewa.poziom.korzen);
  const zmienione = [...s1.keys()].filter((id) => s2.get(id) !== s1.get(id));
  assert.equal(zmienione.length, 1, `zmienione miejsca w drzewie: ${zmienione}`);
  const sasiad = zmienione[0];
  assert.equal(s2.get(sasiad).slice(0, -1), s1.get(sasiad));
  assert.equal(PROJEKTY.find((p) => p.id === sasiad).rodzina, 'rod-b');
  assert.ok(c2.dzielnice.find((d) => d.klucz === 'r:rod-b').czlonkowie.includes('p99'));
  const { regula: r3 } = stan(r2, kont);
  assert.equal(topologia(r3), topologia(regula), 'po zniknięciu wraca poprzednie drzewo');
  const obca = { id: 'p98', nazwa: 'Projekt-98', rodzina: 'rod-z', miary: { c: 50 } };
  const { uklad: c4 } = stan(regula, kontekst([...PROJEKTY, obca], M.ukladStaly({ rzeczy: [...PROJEKTY, obca], miara: 'c' }), [1920, 1046]));
  assert.deepEqual(c4.dzielnice.find((d) => d.klucz === 'r:rod-z').czlonkowie, ['p98']);
  const { regula: rp } = stan(regula, kontekst(PROJEKTY, STALY29, [700, 1100]));
  const rd = M.dopasujDoRzeczy(rp, rz, st, kont);
  assert.ok(liscie(rd.drzewa.poziom.korzen).includes('p99') && liscie(rd.drzewa.pion.korzen).includes('p99'));
});

// --- 7. determinizm ------------------------------------------------------------------------------------------------
test('7. ta sama treść w innej kolejności wejścia daje identyczny stan stały, drzewo i układ ciekły (29 i 600 rzeczy)', () => {
  for (const n of [29, 600]) {
    const rz = zestaw(n), miejsca = new Map(rz.slice(0, 5).map((p, i) => [p.id, { x: 300 * i, y: -400 }]));
    const a = M.ukladStaly({ rzeczy: rz, miejsca, miara: 'c' }), b = M.ukladStaly({ rzeczy: tasuj(rz, 3), miejsca: new Map(tasuj([...miejsca], 4)), miara: 'c' });
    assert.deepStrictEqual(posortowane(a.prostokaty), posortowane(b.prostokaty));
    for (const [W, H] of OKNA) {
      const ca = stan({}, kontekst(rz, a, [W, H])), cb = stan({}, kontekst(tasuj(rz, 9), b, [W, H]));
      assert.equal(JSON.stringify(ca.regula), JSON.stringify(cb.regula));
      assert.deepStrictEqual(posortowane(ca.uklad.prostokaty), posortowane(cb.uklad.prostokaty));
      assert.deepStrictEqual(ca.uklad.dzielnice, cb.uklad.dzielnice);
    }
  }
});

// --- 8. rodziny ----------------------------------------------------------------------------------------------------
test('8. rodziny: członkowie jednej rodziny leżą w jednym prostokącie dzielnicy, dzielnice nie nachodzą; rzecz przeniesiona ręką do innej rodziny zostaje tam i wynik to mówi', () => {
  for (const n of [29, 600]) for (const [W, H] of OKNA) {
    const rz = zestaw(n), st = n === 29 ? STALY29 : M.ukladStaly({ rzeczy: rz, miara: 'c' });
    const { uklad: c } = stan({}, kontekst(rz, st, [W, H]));
    const gdzie = new Map();
    for (const d of c.dzielnice) for (const id of d.czlonkowie) {
      assert.ok(!gdzie.has(id)); gdzie.set(id, d);
      assert.ok(wewnatrz(c.komorki.get(id), d.prostokat), `${id} poza dzielnicą ${d.klucz}`);
    }
    assert.equal(gdzie.size, n);
    for (const r of rz) { const d = gdzie.get(r.id); if (!d.drobne) assert.equal(d.klucz, 'r:' + r.rodzina); }
    assert.equal(c.przeniesione.length, 0);
    for (let i = 0; i < c.dzielnice.length; i++) for (let j = i + 1; j < c.dzielnice.length; j++)
      assert.ok(czescWspolna(c.dzielnice[i].prostokat, c.dzielnice[j].prostokat) <= 1e-6, 'dzielnice nachodzą');
  }
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula } = stan({}, kont);
  const { uklad: c } = stan(M.wstawObok(regula, 'p01', 'p07', 'e', kont), kont);
  assert.deepEqual(c.przeniesione, ['p01']);
  const d = c.dzielnice.find((x) => x.czlonkowie.includes('p01'));
  assert.equal(d.klucz, 'r:rod-b'); assert.deepEqual(d.obce, ['p01']);
  assert.match(M.lezyTuBo(PROJEKTY[0], null, regula, { stan: 'ciekly', przeniesiona: true }), /przeniosła ją do innej rodziny/);
});

// --- 9. drobne -----------------------------------------------------------------------------------------------------
test('9. drobne: przy 600 rzeczach najmniejszy osobny kafel ma co najmniej minPole, reszta w dzielnicy „drobne”; przy 29 rzeczach na 1920×1046 jej nie ma; udział jako dana', () => {
  const wiersze = [];
  for (const [W, H] of OKNA) {
    const rz = zestaw(600), { uklad: c } = stan({}, kontekst(rz, M.ukladStaly({ rzeczy: rz, miara: 'c' }), [W, H]));
    const dr = c.dzielnice.find((d) => d.drobne);
    assert.ok(dr); assert.deepEqual(dr.czlonkowie, c.drobne);
    let min = Infinity;
    for (const r of rz) if (!c.drobne.includes(r.id)) min = Math.min(min, pole(c.prostokaty.get(r.id)));
    assert.ok(min >= M.STALE.ciekly.minPole, `${W}×${H}: ${min}`);
    wiersze.push(`${W}×${H}: osobno ${600 - c.drobne.length}, w drobnych ${c.drobne.length}, najmniejszy osobny ${min.toFixed(0)} px², drobne zajmują ${pct(pole(dr.prostokat), W * H)}`);
  }
  assert.equal(stan({}, kontekst(PROJEKTY, STALY29, [1920, 1046])).uklad.drobne.length, 0);
  const rz = zestaw(600), st = M.ukladStaly({ rzeczy: rz, miara: 'c' });
  const a = stan({ drobne: { udzial: 0.1 } }, kontekst(rz, st, [1920, 1046])).uklad, b = stan({ drobne: { udzial: 0.4 } }, kontekst(rz, st, [1920, 1046])).uklad;
  const pd = (u) => pole(u.dzielnice.find((d) => d.drobne).prostokat);
  assert.ok(pd(a) < pd(b), 'udział drobnych z reguły działa');
  wiersze.push(`udział 0,1 → ${pct(pd(a), 1920 * 1046)} okna, 0,4 → ${pct(pd(b), 1920 * 1046)}`);
  console.log('[9] minPole ' + M.STALE.ciekly.minPole + ' px²; ' + wiersze.join('; '));
});

// --- 10. stan stały ------------------------------------------------------------------------------------------------
test('10. stan stały: rzeczy z ręki dokładnie na miejscach, reguła nie kładzie niczego na rzeczy z ręki, nowa rzecz i wyjęcie jednej ręką nie przestawiają pozostałych', () => {
  const baza = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miara: 'c' });
  // ręka kładzie trzy rzeczy na środkach cudzych slotów (żeby zakryły rzeczy reguły) i jedną daleko
  const nad = (id) => sr(baza.prostokaty.get(id));
  const miejsca = new Map([
    ['p01', { ...nad('p12'), szer: 400, wys: 260, kto: 'jozz', kiedy: '2026-12-09T20:00:00Z' }],
    ['p15', { ...nad('p20') }],
    ['p09', { ...nad('p25'), skala: 2 }],
    ['p29', { x: -900, y: -900, zrodlo: 'agent', kto: 'agent-x' }],
  ]);
  const st = M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' });
  const max = M.maxMiary(PROJEKTY, 'c');
  for (const [id, m] of miejsca) {
    const r = PROJEKTY.find((p) => p.id === id), { w, h } = M.rozmiarRzeczy(r, m, 'c', max);
    assert.deepStrictEqual(st.prostokaty.get(id), { x: m.x - w / 2, y: m.y - h / 2, w, h });
    assert.equal(st.skad.get(id).zrodlo, m.zrodlo || 'reka');
  }
  assert.deepEqual(st.prostokaty.get('p01').w, 400);
  const zReki = [...miejsca.keys()].map((id) => st.prostokaty.get(id));
  let odsuniete = 0;
  for (const p of PROJEKTY) {
    if (miejsca.has(p.id)) continue;
    assert.equal(st.skad.get(p.id).zrodlo, 'regula');
    if (st.skad.get(p.id).odsunieta) odsuniete++;
    for (const h of zReki) assert.equal(czescWspolna(st.prostokaty.get(p.id), h), 0, `${p.id} leży na rzeczy z ręki`);
    for (const q of PROJEKTY) if (q.id < p.id && !miejsca.has(q.id)) assert.equal(czescWspolna(st.prostokaty.get(p.id), st.prostokaty.get(q.id)), 0, `${p.id} na ${q.id}`);
  }
  assert.ok(odsuniete >= 3, `odsunięte spod ręki: ${odsuniete}`);
  // nowa rzecz: rzeczy z ręki stoją
  const nowa = { id: 'p99', nazwa: 'Projekt-99', rodzina: 'rod-a', miary: { c: 3000, a28: 50 } };
  const st2 = M.ukladStaly({ rzeczy: [...PROJEKTY, nowa], miejsca, rodziny: RODZINY, miara: 'c' });
  // środek stoi zawsze; prostokąt w całości tylko u rzeczy z szer/wys z ręki (bez nich rozmiar daje miara, a nowa
  // rzecz o większej mierze zmienia maksimum: tak każe umowa § 3, zob. luka w raporcie)
  for (const [id, m] of miejsca) {
    assert.deepStrictEqual(sr(st2.prostokaty.get(id)), sr(st.prostokaty.get(id)));
    if (m.szer) assert.deepStrictEqual(st2.prostokaty.get(id), st.prostokaty.get(id));
  }
  for (const h of zReki) assert.equal(czescWspolna(st2.prostokaty.get('p99'), h), 0);
  // ręka wyjmuje jedną rzecz daleko: pozostałe rzeczy reguły stoją (jej slot zostaje pusty)
  const st3 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: new Map([['p05', { x: 5000, y: 0 }]]), rodziny: RODZINY, miara: 'c' });
  for (const p of PROJEKTY) if (p.id !== 'p05') assert.deepStrictEqual(st3.prostokaty.get(p.id), baza.prostokaty.get(p.id));
});

// --- 11. drabina płynna ------------------------------------------------------------------------------------------------
test('11. drabina płynna: przy rozmiarze rosnącym o 1 px żadna część nie zmienia alfy ani miejsca o więcej niż 0,05 (imię: 0,1, krótka alfa); na krańcach alfa jak u dawcy', () => {
  for (const krzywa of ['liniowa', 'gladka']) {
    let poprz = null, najw = 0, najwImie = 0;
    for (let sw = 1; sw <= 900; sw++) {
      const cz = M.czesciKarty(drabina.DRABINA_DOMYSLNA, sw, sw * 0.62, { krzywa });
      if (poprz) for (const c of cz) {
        const p = poprz.find((x) => x.co === c.co), d = Math.max(Math.abs(c.alfa - p.alfa), Math.abs(c.miejsce - p.miejsce));
        if (c.co === 'imie') najwImie = Math.max(najwImie, d); else najw = Math.max(najw, d);
        if (c.rozmiar != null) assert.ok(Math.abs(c.rozmiar - p.rozmiar) <= 0.3);
      }
      poprz = cz;
    }
    assert.ok(najw <= 0.05 && najwImie <= 0.1, `${krzywa}: ${najw}, imię ${najwImie}`);
    console.log(`[11] ${krzywa}: największy krok alfy/miejsca na 1 px: części ${najw.toFixed(4)}, imię ${najwImie.toFixed(4)}`);
  }
  const imie = (sw, sh) => M.czesciKarty(drabina.DRABINA_DOMYSLNA, sw, sh).find((c) => c.co === 'imie').alfa;
  assert.equal(imie(20, 8), 0); assert.equal(imie(64, 20), 1); assert.ok(imie(48, 15) > 0 && imie(48, 15) < 1);
  for (const [sw, sh] of [[1, 1], [5000, 3100]]) for (const c of M.czesciKarty(drabina.DRABINA_DOMYSLNA, sw, sh, { krzywa: 'gladka' })) {
    if (c.rozmiar != null) continue;
    assert.equal(c.alfa, drabina.alfa(drabina.szczebel(drabina.DRABINA_DOMYSLNA, c.co), sw, sh));
  }
});
test('11a. imię bez schodków: ulozImiePlynnie rośnie ciągle tam, gdzie dawca skacze o 1,5 px (ten sam układ linii)', () => {
  // pismo zmyślone, ale stałe: znak ma 0,55 rozmiaru przy zwykłej szerokości, 0,48 przy półwąskiej (krój ma oś szerokości)
  const mierz = (t, st) => t.length * 55 * (st === 100 ? 1 : st === 87.5 ? 0.873 : 0.76);
  const s = drabina.szczebel(drabina.DRABINA_DOMYSLNA, 'imie');
  const IMIE = 'Laboratoriumdzwieku'; // jedno długie słowo: nie zawija się, więc rozmiar ogranicza szerokość karty
  let skokiDawcy = 0, skokiNasze = 0, kroki = 0, najwDawcy = 0, najwNasze = 0, prev = null;
  for (let w = 80; w <= 420; w++) {
    const h = Math.round(w * 0.62), karta = { w, h }, polek = { szer: w - 16, wys: h - 20 };
    const d = drabina.ulozImie(IMIE, s, karta, polek, mierz), p = M.ulozImiePlynnie(IMIE, s, karta, polek, mierz);
    if (!d || !p) { prev = null; continue; }
    assert.ok(p.rozmiar >= d.rozmiar - 1e-9 && p.linie.length === d.linie.length && p.szerokosc === d.szerokosc);
    if (prev && prev.d.linie.length === d.linie.length && prev.d.szerokosc === d.szerokosc) {
      kroki++;
      const dd = Math.abs(d.rozmiar - prev.d.rozmiar), dp = Math.abs(p.rozmiar - prev.p.rozmiar);
      najwDawcy = Math.max(najwDawcy, dd); najwNasze = Math.max(najwNasze, dp);
      if (dd > 0.75) skokiDawcy++;
      if (dp > 0.75) skokiNasze++;
    }
    prev = { d, p };
  }
  console.log(`[11a] ${kroki} kroków po 1 px: skoki > 0,75 px u dawcy ${skokiDawcy} (największy ${najwDawcy.toFixed(2)}), płynnie ${skokiNasze} (największy ${najwNasze.toFixed(2)})`);
  assert.ok(skokiNasze === 0 && skokiDawcy > 0);
});

// --- 12. akt silnika ręki → miejsce/1 i grupa/1 -------------------------------------------------------------------------
test('12. zAktuReki: przesunięcie dwóch rzeczy, zmiana rozmiaru i grupowanie z silnika dają miejsce/1 ze ŚRODKIEM i rozmiarem (runda 4) oraz grupa/1', () => {
  const st = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miara: 'c' });
  const wejscie = M.stanDlaReki(st, [{ znak: 'g-stara', nazwa: 'Stara', czlonkowie: ['p27', 'p28'] }]);
  assert.equal(wejscie.rzeczy.find((r) => r.id === 'p27').grupa, 'g-stara');
  const R = new reka.Reka({ ...wejscie, ustawienia: { styk: false } });
  const akty = [];
  R.naAkt((a) => akty.push(a));
  const ekr = (id) => { const p = st.prostokaty.get(id); return { sx: p.x + p.w / 2, sy: p.y + p.h / 2 }; };
  // dwie naraz: klik, Shift+klik, przeciągnięcie o (+50, +30)
  const a = ekr('p01'), b = ekr('p02');
  R.wcisniecie({ sx: a.sx, sy: a.sy, przycisk: 0 }); R.puszczenie({ sx: a.sx, sy: a.sy });
  R.wcisniecie({ sx: b.sx, sy: b.sy, przycisk: 0, shift: true }); R.puszczenie({ sx: b.sx, sy: b.sy });
  R.wcisniecie({ sx: a.sx, sy: a.sy, przycisk: 0 });
  for (let i = 1; i <= 5; i++) R.ruch({ sx: a.sx + 10 * i, sy: a.sy + 6 * i, przyciski: 1 });
  R.puszczenie({ sx: a.sx + 50, sy: a.sy + 30 });
  let z = M.zAktuReki(akty.at(-1), { widok: 'w1' });
  assert.equal(z.length, 2);
  for (const id of ['p01', 'p02']) {
    const c = z.find((x) => x.rzecz === id), p = st.prostokaty.get(id);
    assert.deepEqual(c, { co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { widok: 'w1', rzecz: id, x: p.x + p.w / 2 + 50, y: p.y + p.h / 2 + 30, szer: p.w, wys: p.h } });
  }
  // rozmiar: zaznacz p05, ciągnij prawy bok o +40
  const p5 = st.prostokaty.get('p05');
  R.zaznacz(['p05']);
  R.wcisniecie({ sx: p5.x + p5.w + 2, sy: p5.y + p5.h / 2, przycisk: 0 });
  R.ruch({ sx: p5.x + p5.w + 42, sy: p5.y + p5.h / 2, przyciski: 1 });
  R.puszczenie({ sx: p5.x + p5.w + 42, sy: p5.y + p5.h / 2 });
  z = M.zAktuReki(akty.at(-1), { widok: 'w1' });
  assert.deepEqual(z, [{ co: 'poloz', rodzaj: 'miejsce/1', rzecz: 'p05', cechy: { widok: 'w1', rzecz: 'p05', x: p5.x + (p5.w + 40) / 2, y: p5.y + p5.h / 2, szer: p5.w + 40, wys: p5.h } }]);
  // grupowanie: Ctrl+G dwóch rzeczy; stara grupa zostaje bez zmian, więc nie wraca w zapisie
  R.zaznacz(['p10', 'p11']);
  R.grupuj();
  z = M.zAktuReki(akty.at(-1), { widok: 'w1', grupy: [{ znak: 'g-stara', nazwa: 'Stara' }] });
  const g = z.filter((x) => x.rodzaj === 'grupa/1');
  assert.equal(g.length, 1);
  assert.deepEqual(g[0].cechy.czlonkowie, ['p10', 'p11']);
  assert.equal(z.filter((x) => x.rodzaj === 'miejsce/1').length, 0, 'samo grupowanie nie pisze położeń');
  // rozgrupowanie: odłożenie grupa/1
  R.rozgrupuj();
  z = M.zAktuReki(akty.at(-1), { widok: 'w1' });
  assert.deepEqual(z, [{ co: 'odloz', rodzaj: 'grupa/1', znak: g[0].znak }]);
  // przesunięcie rzeczy, która ma już rozmiar z ręki, pisze też szer/wys (poloz zastępuje cechy)
  const st2 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: new Map([['p01', { x: 0, y: 0, szer: 200, wys: 100 }]]), miara: 'c' });
  const akt = { co: 'przesun', zmiany: [{ id: 'p01', przed: { ...st2.prostokaty.get('p01'), grupa: null }, po: { x: -90, y: -50, w: 200, h: 100, grupa: null } }] };
  assert.deepEqual(M.zAktuReki(akt, { miejsca: new Map([['p01', { x: 0, y: 0, szer: 200, wys: 100 }]]) })[0].cechy, { rzecz: 'p01', x: 10, y: 0, szer: 200, wys: 100 });
});

// --- „leży tu, bo” -----------------------------------------------------------------------------------------------------
test('„Leży tu, bo”: jedno zdanie po polsku z pochodzenia (ręka z kim i kiedy, agent, propozycja, reguła, stan ciekły)', () => {
  const r = PROJEKTY[0];
  assert.equal(M.lezyTuBo(r, { x: 1, y: 2, kto: 'u1', kiedy: '2026-12-09T20:00:00Z' }, null, { nazwa: () => 'Jozz' }), 'W stanie stałym: położył ją tu Jozz 9 XII 2026.');
  assert.equal(M.lezyTuBo(r, { x: 1, y: 2, kto: 'właściciel', kiedy: '2026-12-24T14:00:00Z' }, null, { ja: 'właściciel' }), 'W stanie stałym: położyłeś ją tu 24 XII 2026.', 'do niego, nie o nim');
  assert.match(M.lezyTuBo(r, { x: 1, y: 2, zrodlo: 'agent', kto: 'Muse' }, null), /^W stanie stałym: położył ją tu agent Muse\.$/);
  assert.match(M.lezyTuBo(r, { x: 1, y: 2, zrodlo: 'propozycja', kto: 'Fable' }, null), /proponuje Fable; czeka na decyzję/);
  assert.match(M.lezyTuBo(r, null, null), /nikt jej jeszcze nie położył/);
  assert.match(M.lezyTuBo(r, null, null, { odsunieta: true }), /odsunęła/);
  assert.match(M.lezyTuBo(r, null, { miara: 'c', z: 'reka', wagi: { p01: 2 } }, { stan: 'ciekly' }), /układ okna ułożyła ręka, a ręka zmieniła jej wielkość/);
  for (const s of [M.lezyTuBo(r, null, { miara: 'eq' }, { stan: 'ciekly' }), M.lezyTuBo(r, null, null)]) assert.ok(s.length < 140 && /\.$/.test(s));
  // R2 (15 XII): każde zdanie mówi, o którym stanie jest, więc dwa stany nie brzmią jak sprzeczność o całej rzeczy
  assert.match(M.lezyTuBo(r, null, null, { stan: 'ciekly' }), /^W stanie ciekłym \(mozaika\): wypełnia okno/);
  assert.match(M.lezyTuBo(r, null, null, { stan: 'staly' }), /^W stanie stałym: nikt jej jeszcze nie położył ręką/);
});

// --- czas ---------------------------------------------------------------------------------------------------------------
test('czas: budowa drzewa i układ dla 600 rzeczy (Node, ta maszyna)', () => {
  const rz = zestaw(600), st = M.ukladStaly({ rzeczy: rz, miara: 'c' });
  const kont = kontekst(rz, st, [1920, 1046]);
  const ile = (fn, n) => { const t = performance.now(); for (let i = 0; i < n; i++) fn(); return (performance.now() - t) / n; };
  const tb = ile(() => M.zbudujDrzewo({ ...kont }), 10);
  const { regula } = stan({}, kont);
  const tu = ile(() => M.ukladCiekly({ ...kont, regula }), 50);
  const c = M.ukladCiekly({ ...kont, regula });
  const id = c.drobne[0], cel = [...c.prostokaty.keys()].find((x) => !c.drobne.includes(x));
  const tp = ile(() => M.podgladUpuszczenia(regula, id, cel, 'e', kont), 50);
  const tl = ile(() => M.przesunCiecie(regula, c.ciecia[0].sciezka, c.ciecia[0].udzial * 1.01, kont), 20);
  console.log(`[czas] 600 rzeczy: budowa ${tb.toFixed(1)} ms, układ ${tu.toFixed(2)} ms, podgląd upuszczenia ${tp.toFixed(2)} ms, przesunięcie linii ${tl.toFixed(2)} ms`);
  assert.ok(tu < 16, 'układ mieści się w klatce');
});

// =====================================================================================================================
// Runda 4 (audyt umowy wobec słów właściciela): rzecz z ręki jest jego w całości, liczby jako dana, ręka w każdym
// punkcie przejścia, wiązanie mozaiki z miejscami.
// =====================================================================================================================
const zmianyNaMiejsca = (zmiany, M0 = new Map()) => {
  // to, co robi zapis (stan.mjs nanies + miejsca()): poloz kładzie wpis od nowa, brak szer/wys znaczy rozmiar z miary
  const M = new Map(M0);
  for (const z of zmiany) {
    if (z.rodzaj !== 'miejsce/1') continue;
    if (z.co === 'odloz') { M.delete(z.rzecz); continue; }
    const c = z.cechy;
    M.set(z.rzecz, { x: c.x, y: c.y, ...(c.szer != null ? { szer: c.szer } : {}), ...(c.wys != null ? { wys: c.wys } : {}), zrodlo: c.zrodlo || 'reka' });
  }
  return M;
};

test('R4-1. rzecz położona ręką jest jego w całości: zAktuReki pisze miejsce RAZEM z rozmiarem; miary ±50% nie ruszają ani miejsca, ani rozmiaru rzeczy z ręki, a rzeczy reguły dalej rosną z miarą', () => {
  const st = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miara: 'c' });
  const R = new reka.Reka({ ...M.stanDlaReki(st, []), ustawienia: { styk: false } });
  const akty = []; R.naAkt((a) => akty.push(a));
  const p = st.prostokaty.get('p05');
  R.zaznacz(['p05']);
  R.wcisniecie({ sx: p.x + 10, sy: p.y + 10, przycisk: 0 });
  R.ruch({ sx: p.x + 10, sy: p.y - 700, przyciski: 1 });
  R.puszczenie({ sx: p.x + 10, sy: p.y - 700 });
  const zmiany = M.zAktuReki(akty.at(-1), { widok: 'w1' });
  assert.deepEqual(zmiany[0].cechy, { widok: 'w1', rzecz: 'p05', x: p.x + p.w / 2, y: p.y + p.h / 2 - 710, szer: p.w, wys: p.h });
  const miejsca = zmianyNaMiejsca(zmiany);
  const r = los(61);
  let rosnie = 0;
  for (let i = 0; i < 20; i++) {
    const dane = PROJEKTY.map((x) => ({ ...x, miary: { ...x.miary, c: Math.round(x.miary.c * (0.5 + r())) } }));
    const s2 = M.ukladStaly({ rzeczy: dane, miejsca, rodziny: RODZINY, miara: 'c' });
    assert.deepStrictEqual(s2.prostokaty.get('p05'), M.ukladStaly({ rzeczy: PROJEKTY, miejsca, rodziny: RODZINY, miara: 'c' }).prostokaty.get('p05'));
    const reg = (s) => s.prostokaty.get('p02');
    if (reg(s2).w !== st.prostokaty.get('p02').w) rosnie++;
  }
  assert.ok(rosnie > 10, `rzecz reguły zmieniła rozmiar w ${rosnie}/20 losowań`);
  // powrót: rozmiar znów z miary (miejsce zostaje) i pod regułę (miejsce odłożone)
  const zm = M.rozmiarZnowZMiary('p05', miejsca.get('p05'), { widok: 'w1' });
  assert.deepEqual(zm, { co: 'poloz', rodzaj: 'miejsce/1', rzecz: 'p05', cechy: { widok: 'w1', rzecz: 'p05', x: miejsca.get('p05').x, y: miejsca.get('p05').y, zrodlo: 'reka' } });
  const m2 = zmianyNaMiejsca([zm], miejsca);
  const dane = PROJEKTY.map((x) => (x.id === 'p05' ? { ...x, miary: { ...x.miary, c: 2000 } } : x));
  const s3 = M.ukladStaly({ rzeczy: dane, miejsca: m2, rodziny: RODZINY, miara: 'c' });
  assert.deepStrictEqual(sr(s3.prostokaty.get('p05')), { x: miejsca.get('p05').x, y: miejsca.get('p05').y });
  assert.notEqual(s3.prostokaty.get('p05').w, p.w, 'po zdjęciu rozmiaru miara znów działa');
  assert.deepEqual(M.podRegule('p05'), { co: 'odloz', rodzaj: 'miejsce/1', rzecz: 'p05' });
  assert.equal(M.ukladStaly({ rzeczy: PROJEKTY, miejsca: zmianyNaMiejsca([M.podRegule('p05')], miejsca), rodziny: RODZINY, miara: 'c' }).skad.get('p05').zrodlo, 'regula');
});

// Odcisk rundy 3: te same wejścia, model z rundy 3 (scratchpad/model-runda3.mjs, polecenie: node odcisk.mjs <model>).
const ODCISK_RUNDY_3 = 'd3608f8d055a5bb196206538863f70b8e8132bc55622bad4fe693eb4f785fe54';
test('R4-2a. bez regula.liczby i regula.drabina wynik jest bit w bit taki jak w rundzie 3 (odcisk sha256 stałego, ciekłego, drzew, wag, stref, linii, drabiny)', async () => {
  const { createHash } = await import('node:crypto');
  const h = createHash('sha256');
  // od oka 1b domyślne liczby są gęstsze; odcisk rundy 3 trzyma się przy liczbach starej Ściany podanych jako dana
  // (regula.liczby = LICZBY_SCIANY), a samo pole `liczby` nie wchodzi do odcisku: ten sam rachunek, te same wyniki
  const dodaj = (x) => h.update(JSON.stringify(x, (k, v) => (k === 'liczby' ? undefined : v instanceof Map ? [...v].sort(([a], [b]) => (a < b ? -1 : 1)) : v)));
  const RS = { liczby: { ...LICZBY_SCIANY, wagaStala: 4, kafelMinSzer: 0, kafelMinWys: 0 } }; // stała wagi wprost: od 24 XII małe okno spłaszcza wagi samo, gdy reguła milczy
  for (const rz of [PROJEKTY, generuj(600, 3)]) {
    const miejsca = new Map(rz.slice(0, 5).map((p, i) => [p.id, { x: 300 * i, y: -400 }]));
    const st = M.ukladStaly({ rzeczy: rz, miejsca, rodziny: RODZINY, miara: 'c', regula: RS });
    dodaj(st.prostokaty); dodaj(st.ramki);
    for (const okno of [{ w: 1920, h: 1046 }, { w: 390, h: 733 }]) {
      const k = { rzeczy: rz, staly: st, okno, miara: 'c' };
      const { regula, uklad: u } = M.stanCiekly({ ...RS }, k);
      dodaj(regula); dodaj(u.prostokaty); dodaj(u.dzielnice); dodaj(u.ciecia);
      const c = u.ciecia[1];
      dodaj(M.przesunCiecie(regula, c.sciezka, c.udzial * 1.1, k).wagi);
      dodaj(M.strefaUpuszczenia(u.komorki.get(rz[0].id), { x: u.komorki.get(rz[0].id).x + 2, y: u.komorki.get(rz[0].id).y + 30 }));
      dodaj(M.ciecieW(u, { x: c.pozycja + 3, y: c.region.y + 5 }));
    }
  }
  for (let sw = 1; sw < 600; sw += 7) dodaj(M.czesciKarty(drabina.DRABINA_DOMYSLNA, sw, sw * 0.62));
  dodaj(M.rozmiarZMiary({ miary: { c: 100 } }, 'c', 2600, M.liczby(RS))); dodaj(M.wagaRzeczy({ miary: { c: 100 } }, 'c', 9));
  dodaj(M.postura({ w: 950, h: 1000 }, 'poziom'));
  assert.equal(h.digest('hex'), ODCISK_RUNDY_3);
});

test('R4-2b. regula.liczby: zmieniona liczba zmienia dokładnie to, czego dotyczy; zła wartość wraca do domyślnej', () => {
  const kont = kontekst(PROJEKTY, STALY29, [1920, 1046]);
  const { regula, uklad: u0 } = stan({}, kont);
  const zL = (liczby) => ({ ...regula, liczby });
  const ciekly = (r, extra = {}) => M.ukladCiekly({ ...kont, regula: r, ...extra });
  // karta: stały rośnie, ciekły (to samo drzewo) bez zmian
  const s1 = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miara: 'c', regula: zL({ kartaBaza: 200 }) });
  assert.equal(s1.prostokaty.get('p01').w, STALY29.prostokaty.get('p01').w + (200 - M.LICZBY_DOMYSLNE.kartaBaza));
  assert.deepStrictEqual(posortowane(ciekly(zL({ kartaBaza: 200 })).prostokaty), posortowane(u0.prostokaty));
  assert.deepEqual(M.rozmiarZMiary({ miary: {} }, 'c', 1, M.liczby({ liczby: { kartaZeroSzer: 90, kartaZeroWys: 60 } })), { w: 90, h: 60 });
  // nagłówek: te same dzielnice, inne nagłówki
  const n1 = ciekly(zL({ naglowekWys: 30 }));
  assert.deepStrictEqual(n1.dzielnice.map((d) => d.prostokat), u0.dzielnice.map((d) => d.prostokat));
  assert.ok(n1.dzielnice.some((d) => d.naglowek && d.naglowek.h === 30));
  // odstęp: komórki te same, kafle mniejsze
  const o1 = ciekly(zL({ odstep: 10 }));
  assert.deepStrictEqual(posortowane(o1.komorki), posortowane(u0.komorki));
  assert.ok([...o1.prostokaty].every(([id, p]) => p.w <= u0.prostokaty.get(id).w));
  // granice wagi: linia staje przy wagaMax 1,5
  const cc = u0.ciecia[0];
  const r6 = M.przesunCiecie(zL({ wagaMax: 1.5 }), cc.sciezka, 0.99, kont);
  assert.ok(Object.values(r6.wagi).every((p) => p <= 1.5 + 1e-9));
  // strefy, linia, postura, ręka
  const k = { x: 0, y: 0, w: 100, h: 100 };
  assert.equal(M.strefaUpuszczenia(k, { x: 30, y: 50 }), 'srodek');
  assert.equal(M.strefaUpuszczenia(k, { x: 30, y: 50 }, { liczby: { strefaBrzeg: 0.4 } }), 'w');
  const pkt = { x: cc.pozycja + 8, y: cc.region.y + 5 };
  if (cc.d === 'y') { pkt.x = cc.region.x + 5; pkt.y = cc.pozycja + 8; }
  assert.equal(M.ciecieW(u0, pkt), null);
  assert.equal(M.ciecieW(u0, pkt, null, { liczby: { progLinii: 10 } }).sciezka, cc.sciezka);
  assert.equal(M.postura({ w: 930, h: 1000 }, 'poziom'), 'poziom');
  assert.equal(M.postura({ w: 930, h: 1000 }, 'poziom', { liczby: { posturaDoPionu: 0.95 } }), 'pion');
  assert.equal(M.rekaPrzyT(0.3, {}), 'stala');
  assert.equal(M.rekaPrzyT(0.3, { liczby: { progReki: 0.2 } }), 'ciekla');
  // drobne: udział z liczb
  const rz = zestaw(600), st = M.ukladStaly({ rzeczy: rz, miara: 'c' });
  const pd = (r) => { const u = stan(r, kontekst(rz, st, [1920, 1046])).uklad; return pole(u.dzielnice.find((d) => d.drobne).prostokat); };
  assert.ok(pd({ liczby: { drobneUdzial: 0.4 } }) > pd({}));
  // złe wartości: domyślne
  const L = M.liczby({ liczby: { kartaBaza: -5, odstep: 'x', wagaMin: 0, minPas: NaN, nieznana: 3 } });
  assert.deepEqual([L.kartaBaza, L.odstep, L.wagaMin, L.minPas, L.nieznana], [M.LICZBY_DOMYSLNE.kartaBaza, 6, 0.2, 12, undefined]);
  assert.deepEqual(M.linieW(u0, pkt, { liczby: { brzegKafla: 0 } }).linie, [], 'brzeg kafla o grubości 0: zostaje sama linia'); assert.ok(M.linieW(u0, pkt).linie.some((c) => c.sciezka === cc.sciezka));
  assert.deepEqual(Object.keys(M.LICZBY_DOMYSLNE).length, 34);
});

test('R4-2c. drabina z reguły: regula.drabina zastępuje domyślną, części nieznane twarzy (sygnaly) przechodzą z alfą i miejscem; bez niej to samo co domyślna', () => {
  const regula = { drabina: { szczeble: [
    { co: 'imie', miara: { szer: 1 / 9, wys: 1 / 3.4 }, rozmiar: { od: 9, do: 34 }, ucinaj: { szer_od: 64, wys_od: 20, rozmiar: 9.5 } },
    { co: 'opis', miara: { szer: 1 / 1.4, wys: 1 }, od: 40, do: 60 },
    { co: 'sygnaly', miara: { szer: 1 }, od: 100, do: 200 },
  ] } };
  const cz = M.czesciKarty(regula, 150, 93);
  const s = cz.find((c) => c.co === 'sygnaly');
  assert.ok(s && Math.abs(s.alfa - 0.5) < 1e-12 && s.miejsce === s.alfa);
  assert.equal(cz.find((c) => c.co === 'opis').alfa, 1);
  assert.ok(cz.find((c) => c.co === 'zycie'), 'szczeble domyślne, których reguła nie wymienia, zostają');
  assert.deepStrictEqual(M.czesciKarty({}, 150, 93), M.czesciKarty(drabina.DRABINA_DOMYSLNA, 150, 93));
  assert.deepStrictEqual(M.czesciKarty(null, 150, 93), M.czesciKarty(drabina.DRABINA_DOMYSLNA, 150, 93));
});

// --- ręka w każdym punkcie przejścia ------------------------------------------------------------------------------------
test('R4-3a. ręka przy t = 0: miejsceZUpuszczenia daje to samo miejsce i rozmiar co ruch silnika ręki (kamera z przybliżeniem i przesunięciem)', () => {
  const st = STALY29, kam = { x: -120, y: -80, k: 0.7 };
  const R = new reka.Reka({ ...M.stanDlaReki(st, []), kamera: kam, ustawienia: { styk: false } });
  const p = st.prostokaty.get('p08'), E = M.naEkran(st.prostokaty, kam).get('p08');
  const [dx, dy] = [137, -61];
  R.zaznacz(['p08']);
  R.wcisniecie({ sx: E.x + 5, sy: E.y + 5, przycisk: 0 });
  R.ruch({ sx: E.x + 5 + dx, sy: E.y + 5 + dy, przyciski: 1 });
  R.puszczenie({ sx: E.x + 5 + dx, sy: E.y + 5 + dy });
  const r = R.stan().rzeczy.find((x) => x.id === 'p08');
  const { miejsca } = M.miejsceZUpuszczenia({ pokazane: { id: 'p08', prostokat: { ...E, x: E.x + dx, y: E.y + dy } }, staly: st, kamera: kam });
  const m = miejsca.get('p08');
  assert.ok(Math.abs(m.x - (r.x + r.w / 2)) < 1e-9 && Math.abs(m.y - (r.y + r.h / 2)) < 1e-9, `${m.x},${m.y} wobec ${r.x + r.w / 2},${r.y + r.h / 2}`);
  assert.deepEqual([m.szer, m.wys], [p.w, p.h]);
  assert.deepEqual([r.w, r.h], [p.w, p.h]);
});

test('R4-3b. ręka przy t = 0,3: po puszczeniu rzecz jest pokazana o wygladz(t) × (komórka − punkt) od punktu puszczenia; osiadzie zgadza się z tym, co potem daje przejście; czas', () => {
  const kam = { x: -60, y: -40, k: 0.55 }, okno = { w: 1920, h: 1046 }, t = 0.3;
  const miejsca0 = new Map([['p01', { ...sr(STALY29.prostokaty.get('p01')), zrodlo: 'reka' }]]);
  const st0 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: miejsca0, rodziny: RODZINY, miara: 'c' });
  const { regula, uklad: c0 } = stan({}, kontekst(PROJEKTY, st0, [1920, 1046]));
  const D = M.przejscie(M.naEkran(st0.prostokaty, kam), c0, t).get('p09');
  const upuszczony = { ...D, x: D.x + 250, y: D.y - 90 };
  const { miejsca: nowe } = M.miejsceZUpuszczenia({ pokazane: { id: 'p09', prostokat: upuszczony }, staly: st0, kamera: kam });
  const o = M.osiadzie({ rzeczy: PROJEKTY, miejsca: miejsca0, nowe, rodziny: RODZINY, miara: 'c', regula, okno, kamera: kam, t });
  const P = sr(upuszczony), C = sr(o.ciekly.prostokaty.get('p09')), k = reka.wygladz(t), S = sr(o.pokazane.get('p09'));
  assert.ok(Math.abs(S.x - (P.x + k * (C.x - P.x))) < 1e-9 && Math.abs(S.y - (P.y + k * (C.y - P.y))) < 1e-9);
  assert.ok(Math.abs(sr(M.naEkran(o.staly.prostokaty, kam).get('p09')).x - P.x) < 1e-9, 'środek stały w punkcie puszczenia');
  assert.deepEqual([o.staly.prostokaty.get('p09').w, o.staly.prostokaty.get('p09').h], [st0.prostokaty.get('p09').w, st0.prostokaty.get('p09').h]);
  // to samo potem z prawdziwej drogi: miejsca → stały → stan ciekły → przejście
  const m2 = new Map([...miejsca0, ['p09', { ...nowe.get('p09'), zrodlo: 'reka' }]]);
  const st2 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: m2, rodziny: RODZINY, miara: 'c' });
  const c2 = stan(regula, kontekst(PROJEKTY, st2, [1920, 1046])).uklad;
  assert.deepStrictEqual(posortowane(M.przejscie(M.naEkran(st2.prostokaty, kam), c2, t)), posortowane(o.pokazane));
  // czas
  const czasy = [];
  for (const n of [29, 600]) {
    const rz = zestaw(n), s = n === 29 ? st0 : M.ukladStaly({ rzeczy: rz, miara: 'c' }), reg = stan({}, kontekst(rz, s, [1920, 1046])).regula;
    const id = rz[3].id, nw = new Map([[id, { x: 10, y: 10, szer: 200, wys: 120 }]]);
    const t0 = performance.now();
    for (let i = 0; i < 10; i++) M.osiadzie({ rzeczy: rz, miejsca: null, nowe: nw, miara: 'c', regula: reg, okno, kamera: kam, t });
    czasy.push(`${n} rzeczy ${((performance.now() - t0) / 10).toFixed(1)} ms`);
  }
  console.log(`[R4-3b] przesunięcie po puszczeniu = wygladz(${t}) = ${k.toFixed(3)} × (komórka − punkt), nie ${t} ×: przejście dawcy (polacz) wygładza t; osiadzie: ${czasy.join(', ')}`);
});

// --- wiązanie mozaiki z miejscami ---------------------------------------------------------------------------------------
test('R4-4. wiazanie: „osobno” (domyślne) zmienia tylko regułę jak w rundzie 3; „razem” oddaje też zmiany miejsc: zamiana wymienia środki (rozmiary zostają), wstawienie kładzie rzecz przy celu z odstępem 18', () => {
  const kont = { ...kontekst(PROJEKTY, STALY29, [1920, 1046]), widok: 'w1' };
  const { regula } = stan({}, kont);
  const o = M.ruchMozaiki(regula, { co: 'zamien', a: 'p02', b: 'p20' }, kont);
  assert.deepEqual(o.zmiany, []);
  assert.deepStrictEqual(o.regula, M.zamien(regula, 'p02', 'p20', kont));
  const raz = { ...regula, wiazanie: 'razem' };
  const z = M.ruchMozaiki(raz, { co: 'zamien', a: 'p02', b: 'p20' }, kont);
  assert.equal(JSON.stringify(z.regula.drzewa), JSON.stringify(o.regula.drzewa), 'mozaika ta sama w obu trybach');
  const A = STALY29.prostokaty.get('p02'), B = STALY29.prostokaty.get('p20');
  assert.deepEqual(z.zmiany, [
    { co: 'poloz', rodzaj: 'miejsce/1', rzecz: 'p02', cechy: { widok: 'w1', rzecz: 'p02', ...sr(B), szer: A.w, wys: A.h } },
    { co: 'poloz', rodzaj: 'miejsce/1', rzecz: 'p20', cechy: { widok: 'w1', rzecz: 'p20', ...sr(A), szer: B.w, wys: B.h } },
  ]);
  const st2 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: zmianyNaMiejsca(z.zmiany), rodziny: RODZINY, miara: 'c' });
  assert.deepStrictEqual(sr(st2.prostokaty.get('p02')), sr(B));
  assert.deepEqual([st2.prostokaty.get('p02').w, st2.prostokaty.get('p20').w], [A.w, B.w]);
  const w = M.ruchMozaiki(raz, { co: 'wstawObok', id: 'p03', cel: 'p11', strona: 'e' }, kont);
  const C = STALY29.prostokaty.get('p11'), A3 = STALY29.prostokaty.get('p03');
  const st3 = M.ukladStaly({ rzeczy: PROJEKTY, miejsca: zmianyNaMiejsca(w.zmiany), rodziny: RODZINY, miara: 'c' });
  const p3 = st3.prostokaty.get('p03');
  assert.equal(w.zmiany.length, 1);
  assert.ok(Math.abs(p3.x - (C.x + C.w + M.LICZBY_DOMYSLNE.polkiOdstep)) < 1e-9 && Math.abs(sr(p3).y - sr(C).y) < 1e-9 && p3.w === A3.w);
  for (const id of ['p01', 'p05', 'p11']) assert.deepStrictEqual(st3.prostokaty.get(id), STALY29.prostokaty.get(id), `${id} ruszył się sam`);
  const wn = M.ruchMozaiki(regula, { co: 'wstawObok', id: 'p03', cel: 'p11', strona: 'e' }, kont);
  assert.deepEqual(wn.zmiany, []);
  assert.equal(JSON.stringify(wn.regula.drzewa), JSON.stringify(w.regula.drzewa));
});

// --- oko 1b: skład rzeczy jako dana, przydział miejsca, imię (budowniczy linii Fable, 10 XII 2026 wieczór) ------------
const mierzProsto = (t, st) => t.length * (st === 100 ? 58 : st === 87.5 ? 51 : 44);
test('skład rzeczy: każda część rośnie monotonicznie z rozmiarem; mały kafel nie ma opisu ani wykresu, duży ma wszystko', () => {
  const R = { drabina: null };
  let poprz = null, naruszen = 0;
  for (let w = 20; w <= 480; w += 4) {
    const c = new Map(M.skladRzeczy(R, w, w * 0.75).map((x) => [x.co, x.alfa]));
    if (poprz) for (const [co, a] of c) if (a + 1e-9 < poprz.get(co)) naruszen++;
    poprz = c;
  }
  assert.equal(naruszen, 0, `[${naruszen}] spadków alfy przy rosnącym rozmiarze`);
  const maly = new Map(M.skladRzeczy(R, 70, 44).map((x) => [x.co, x.alfa]));
  assert.equal(maly.get('opis'), 0); assert.equal(maly.get('wykres'), 0);
  const duzy = new Map(M.skladRzeczy(R, 420, 360).map((x) => [x.co, x.alfa]));
  for (const co of ['imie', 'zycie', 'kolejnosc', 'ustalenia', 'granie', 'opis', 'wykres', 'liczby', 'cytat', 'czeka', 'krok']) assert.equal(duzy.get(co), 1, co);
});
test('skład jako dana: szczebel z regula.drabina wygrywa z domyślnym (opis od zera widać w małym kaflu)', () => {
  const R = { drabina: { szczeble: [{ co: 'opis', miara: { szer: 1 }, od: 0, do: 0 }] } };
  const a = new Map(M.skladRzeczy(R, 80, 50).map((x) => [x.co, x.alfa]));
  assert.equal(a.get('opis'), 1);
  assert.equal(a.get('wykres'), 0, 'reszta zostaje z przepisu domyślnego');
});
test('przydział miejsca: suma wysokości części nigdy nie przekracza miejsca pod imieniem (2000 losowań)', () => {
  const l = los(7);
  let zle = 0;
  for (let i = 0; i < 2000; i++) {
    const czesci = M.SKLAD_DOMYSLNY.miejsce.map((co) => ({ co, alfa: l() }));
    const wys = Object.fromEntries(M.SKLAD_DOMYSLNY.miejsce.map((co) => [co, 5 + 40 * l()]));
    const dost = 200 * l();
    const p = M.przydzialMiejsca(czesci, wys, dost);
    const suma = Object.values(p).reduce((a, x) => a + x.wys, 0);
    if (suma > dost + 1e-6) zle++;
    for (const c of czesci) if (p[c.co].alfa > c.alfa + 1e-9) zle++;
  }
  assert.equal(zle, 0, `[${zle}] przekroczeń`);
});
test('imię rzeczy: najwyżej 2 wiersze (3 tylko, gdy w 2 nie mieści się w 11 px), nigdy mniej niż 11 px, pionowo tylko w kaflu węższym niż 64 px i ≥ 3× wyższym albo ≥ 1,6× wyższym, gdy poziomo się nie mieści; najwęższa odmiana i pion w kaflu ledwie wyższym tylko tam, gdzie inaczej nie byłoby imienia', () => {
  const s = M.SKLAD_DOMYSLNY.szczeble.find((x) => x.co === 'imie');
  let zle = 0, pionow = 0, bez = 0, ratunki = 0;
  for (const nazwa of ['JV Web', 'Box3D Character Controller', 'planet-matter-lab', 'Voxel Aeronautics Workshop', 'JURE']) {
    for (let w = 30; w <= 400; w += 10) for (const h of [24, 40, 60, 120, 200, 300]) {
      const u = M.ulozImieRzeczy(nazwa, s, { w, h }, { szer: w - 16, wys: h * 0.6 }, mierzProsto);
      if (!u) { bez++; continue; }
      if (u.rozmiar < 11 - 1e-9) zle++;
      const zwykle = M.ulozImieRzeczy(nazwa, s, { w, h }, { szer: w - 16, wys: h * 0.6 }, mierzProsto, { ratuj: false }); if (zwykle) assert.deepEqual(u, zwykle, 'ratunek nie zmienia kafla, który imię już ma'); else { ratunki++; assert.ok(u.szerokosc === 62.5 || (u.pionowo && h > w)); assert.equal(u.linie.join('').replace(/\s/g, ''), nazwa.replace(/\s/g, ''), 'całe imię'); continue; }
      if (u.linie.length > 2 && (u.linie.length > 3 || M.ulozImieRzeczy(nazwa, s, { w, h }, { szer: w - 16, wys: h * 0.6 }, mierzProsto, { maxLinie: 2, pionSzer: 0, pionProporcja: Infinity, trzy: false }) || u.pionowo)) zle++;
      if (u.pionowo) { pionow++; if (!(w < 64 && h >= 3 * w) && !(h >= 1.6 * w)) zle++; }
    }
  }
  assert.equal(zle, 0, `[${zle}] naruszeń (pionowo: ${pionow}, bez imienia: ${bez})`); for (const [nazwa, linie] of [['MultiWorld', 'Multi World'], ['ReflexBrain', 'Reflex Brain']]) assert.equal(M.ulozImieRzeczy(nazwa, s, { w: 59, h: 46 }, { szer: 40, wys: 40 }, mierzProsto)?.linie.join(' '), linie); assert.equal(M.ulozImieRzeczy('MultiWorld', s, { w: 160, h: 60 }, { szer: 150, wys: 50 }, mierzProsto).linie.join('|'), 'MultiWorld', 'gdzie się mieści, stoi w całości');
  const dlugie = (o) => M.ulozImieRzeczy('Box3D Character Controller', s, { w: 47, h: 61 }, { szer: 38, wys: 50 }, mierzProsto, o); assert.equal(dlugie(), null); assert.equal(dlugie({ utnij: true })?.linie.join(' '), 'Box3D…', 'gdy całe nie wchodzi, zostaje początek, ale tylko na życzenie twarzy');
  console.log(`[imię] ratunek dał imię ${ratunki} kaflom, bez imienia zostało ${bez}`);
});
test('imię rzeczy: rozmiar rośnie ciągle z szerokością (bez schodków większych niż 1,5 px na 2 px szerokości)', () => {
  const s = M.SKLAD_DOMYSLNY.szczeble.find((x) => x.co === 'imie');
  let poprz = null, skok = 0;
  for (let w = 120; w <= 360; w += 2) {
    const u = M.ulozImieRzeczy('planet-matter-lab', s, { w, h: 200 }, { szer: w - 16, wys: 120 }, mierzProsto);
    if (poprz && u && u.linie.length === poprz.linie.length) skok = Math.max(skok, Math.abs(u.rozmiar - poprz.rozmiar));
    poprz = u;
  }
  assert.ok(skok <= 1.5, `największy skok ${skok.toFixed(2)} px`);
});
test('imię z łącznikami łamie się po łączniku, gdy całe słowo nie mieści się w wierszu (planet-matter-lab w polu 80 px)', () => {
  const s = M.SKLAD_DOMYSLNY.szczeble.find((x) => x.co === 'imie');
  const u = M.ulozImieRzeczy('planet-matter-lab', s, { w: 110, h: 180 }, { szer: 80, wys: 100 }, mierzProsto);
  assert.ok(u && u.linie.length >= 2 && u.linie.join('') === 'planet-matter-lab', JSON.stringify(u));
});

test('skład kafla z ręki (24 XII): „nigdy” i „zawsze” czyta tylko z tych dwóch słów, imię nie podlega, a „zawsze” bierze miejsce pierwsze', () => {
  for (const zly of [null, undefined, {}, { sklad: null }, { sklad: 'zawsze' }, { sklad: ['zawsze'] }, { sklad: { opis: 'czasem', wykres: 1, imie: 'nigdy' } }]) {
    const w = M.wolaSkladu(zly);
    for (const co of ['opis', 'wykres', 'imie', 'constructor', '__proto__', 'toString']) assert.equal(w(co), null, `${JSON.stringify(zly)} ${co}`);
    assert.equal(M.kolejnoscSkladu(w), M.SKLAD_DOMYSLNY.miejsce, 'bez wyboru kolejność jest ta sama co dotąd');
  }
  const w = M.wolaSkladu({ sklad: { krok: 'zawsze', opis: 'nigdy', ostatni: 'zawsze' } });
  assert.deepEqual([w('krok'), w('opis'), w('zycie')], ['zawsze', 'nigdy', null]);
  const K = M.kolejnoscSkladu(w);
  assert.deepEqual(K.slice(0, 3), ['stopka', 'ostatni', 'krok'], 'stopka („Zagraj”), potem to, co ma być zawsze');
  assert.deepEqual(K.slice().sort(), M.SKLAD_DOMYSLNY.miejsce.slice().sort(), 'nic nie ginie i nic się nie powtarza');
  // przy ciasnym kaflu miejsce dostaje „krok”, choć normalnie jest na końcu
  const cz = [{ co: 'zycie', alfa: 1 }, { co: 'opis', alfa: 0 }, { co: 'krok', alfa: 1 }], wys = { zycie: 15, opis: 49, krok: 19 };
  const bez = M.przydzialMiejsca(cz, wys, 20), z = M.przydzialMiejsca(cz, wys, 20, K);
  assert.ok(bez.zycie.alfa === 1 && bez.krok.alfa < 0.3 && z.krok.alfa === 1 && z.zycie.alfa < 0.1, JSON.stringify([bez, z]));
});
test('skład kafli jest częścią reguły widoku: zmiana danych, nadmuchanie i nowe drzewo go nie gubią', () => {
  const rz = Array.from({ length: 6 }, (_, i) => ({ id: 'r' + i, nazwa: 'R' + i, rodzina: i < 3 ? 'a' : 'b', miary: { a28: i + 1 } }));
  const staly = M.ukladStaly({ rzeczy: rz, miejsca: new Map(), rodziny: [], miara: 'a28', regula: null }), kont = { rzeczy: rz, staly, okno: { w: 900, h: 600 }, miara: 'a28' };
  const R0 = { v: 1, miara: 'a28', grupuj: 'rodzina', z: 'miejsca', sklad: { opis: 'nigdy' } };
  const R1 = M.stanCiekly(R0, kont).regula, R2 = M.nadmuchajOdNowa(R1, kont), R3 = M.bezPoprawek(R2);
  for (const R of [R1, R2, R3]) assert.deepEqual(R.sklad, { opis: 'nigdy' });
});

const RODZINY_Z_DANYCH = [{ id: 'a', nazwa: 'Maszyny' }, { id: 'b', nazwa: 'Istoty' }];
const rzeczyRodzin = () => Array.from({ length: 9 }, (_, i) => ({ id: 'r' + i, nazwa: 'Projekt ' + i, rodzina: i < 4 ? 'a' : i < 8 ? 'b' : '', miary: { a28: 10 + i * 3 } }));
test('rodziny z ręki (24 XII): jego wybór zastępuje rodzinę z danych, nowa rodzina ma jego nazwę, a zły zapis nic nie psuje', () => {
  const rz = rzeczyRodzin();
  for (const zla of [null, {}, { rodziny: null, nazwy: 7 }, { rodziny: ['x'], nazwy: [] }, { rodziny: { r0: 5, nieMa: 'b' }, nazwy: { a: 3 } }]) {
    const w = M.rodzinyZReki({ rzeczy: rz, rodziny: RODZINY_Z_DANYCH }, zla);
    assert.deepEqual(w.rzeczy.map((r) => r.rodzina), rz.map((r) => r.rodzina)); assert.deepEqual(w.rodziny.map((f) => f.nazwa), ['Maszyny', 'Istoty']);
  }
  const w = M.rodzinyZReki({ rzeczy: rz, rodziny: RODZINY_Z_DANYCH }, { rodziny: { r0: 'moja:1', r5: 'moja:1', r8: 'b', r1: 'a' }, nazwy: { 'moja:1': '  Auta i ciała  ', b: 'Żywe' } });
  assert.deepEqual(['r0', 'r5', 'r8', 'r1'].map((id) => { const r = w.rzeczy.find((x) => x.id === id); return [r.rodzina, r.rodzinaZDanych]; }), [['moja:1', 'a'], ['moja:1', 'b'], ['b', ''], ['a', undefined]]);
  assert.deepEqual(w.rodziny.map((f) => [f.id, f.nazwa]), [['a', 'Maszyny'], ['b', 'Żywe'], ['moja:1', 'Auta i ciała']]);
  assert.equal(rz[0].rodzina, 'a', 'dane zostają nietknięte');
  assert.deepEqual(M.rodzinyZReki({ rzeczy: rz, rodziny: RODZINY_Z_DANYCH }, { nazwy: { '': 'Luzem' } }).rodziny.at(-1), { id: '', nazwa: 'Luzem' }, 'także „Bez rodziny” da się nazwać');
});
test('rodziny z ręki: w obu stanach rzecz stoi w nowej rodzinie, w mozaice rusza się tylko ona, a powrót oddaje dawną', () => {
  const rz = rzeczyRodzin(), okno = { w: 1200, h: 800 };
  const uloz = (regula, rodziny0 = rz) => { const d = M.rodzinyZReki({ rzeczy: rodziny0, rodziny: RODZINY_Z_DANYCH }, regula), staly = M.ukladStaly({ rzeczy: d.rzeczy, miejsca: new Map(), rodziny: d.rodziny, miara: 'a28', regula });
    const w = M.stanCiekly(regula, { rzeczy: d.rzeczy, staly, okno, miara: 'a28', nazwyRodzin: new Map(d.rodziny.map((f) => [f.id, f.nazwa])) }); return { staly, ...w, dz: Object.fromEntries(w.uklad.dzielnice.map((D) => [D.klucz, D.czlonkowie.slice().sort()])) }; };
  const A = uloz({ v: 1, miara: 'a28', grupuj: 'rodzina', z: 'reka' });
  const R1 = M.wyjmijZDrzew({ ...A.regula, rodziny: { r0: 'moja:1', r5: 'moja:1' }, nazwy: { 'moja:1': 'Razem' } }, ['r0', 'r5']);
  const B = uloz(R1);
  const moja = B.uklad.dzielnice.find((D) => D.klucz === 'r:moja:1');
  assert.deepEqual([moja && moja.nazwa, moja && moja.czlonkowie.slice().sort()], ['Razem', ['r0', 'r5']], 'mozaika ma nową tacę');
  assert.deepEqual(B.staly.ramki.find((f) => f.klucz === 'moja:1').czlonkowie.slice().sort(), ['r0', 'r5'], 'stan stały też');
  assert.ok(!B.dz['r:a'].includes('r0') && !B.dz['r:b'].includes('r5'));
  // porządek pozostałych w ich rodzinach się nie zmienia
  const kol = (x, k) => { const D = x.uklad.dzielnice.find((d) => d.klucz === k); return D.czlonkowie.filter((i) => !['r0', 'r5'].includes(i)); };
  for (const k of ['r:a', 'r:b']) assert.deepEqual(kol(B, k), kol(A, k), k);
  assert.equal([...B.uklad.prostokaty.keys()].length, 9, 'nikt nie zginął');
  const C = uloz(M.wyjmijZDrzew((({ rodziny, nazwy, ...r }) => r)(B.regula), ['r0', 'r5']));
  assert.deepEqual(C.dz, A.dz, 'po powrocie każdy jest u siebie');
  assert.deepEqual(M.wyjmijZDrzew({ v: 1 }, ['r0']), { v: 1 }); assert.deepEqual(M.wyjmijZDrzew(A.regula, ['nieMa']).drzewa, A.regula.drzewa, 'rzecz, której nie ma w drzewie, niczego nie rusza');
});
test('rodziny z ręki: wszyscy w jednej rodzinie i z powrotem, bez pustych drzew', () => {
  const rz = rzeczyRodzin(), ids = rz.map((r) => r.id), okno = { w: 700, h: 900 };
  const d0 = M.rodzinyZReki({ rzeczy: rz, rodziny: RODZINY_Z_DANYCH }, null), staly = M.ukladStaly({ rzeczy: d0.rzeczy, miejsca: new Map(), rodziny: d0.rodziny, miara: 'a28', regula: null });
  const A = M.stanCiekly({ v: 1, miara: 'a28', grupuj: 'rodzina', z: 'miejsca' }, { rzeczy: d0.rzeczy, staly, okno, miara: 'a28' });
  const R = M.wyjmijZDrzew({ ...A.regula, rodziny: Object.fromEntries(ids.map((i) => [i, 'moja:x'])) }, ids);
  assert.deepEqual(R.drzewa, {}, 'pustego drzewa nie zostawia');
  const d = M.rodzinyZReki({ rzeczy: rz, rodziny: RODZINY_Z_DANYCH }, R), s2 = M.ukladStaly({ rzeczy: d.rzeczy, miejsca: new Map(), rodziny: d.rodziny, miara: 'a28', regula: R });
  const B = M.stanCiekly(R, { rzeczy: d.rzeczy, staly: s2, okno, miara: 'a28' });
  assert.equal(B.uklad.prostokaty.size, 9); assert.deepEqual(B.uklad.dzielnice.filter((D) => !D.drobne).map((D) => D.klucz), ['r:moja:x']);
});
test('małe okno spłaszcza wagi (24 XII): na telefonie największy kafel nie zjada nazw pozostałych; duże okno i reguła, która mówi sama, bez zmian', () => {
  const st = (w, h, r = null) => M.liczby(r, null, { w, h }).wagaStala;
  assert.deepEqual([st(1920, 1046), st(951, 517), st(800, 562.5)], [4, 4, 4], 'od 450 tys. px² jak dotąd'); assert.equal(st(390, 733), 16); assert.ok(st(700, 536) > 4 && st(700, 536) < 16, 'pomiędzy płynnie');
  assert.equal(st(390, 733, { liczby: { wagaStala: 4 } }), 4, 'reguła wygrywa'); assert.equal(M.liczby().wagaStala, 4);
  const udzialNaj = (liczby) => { const { uklad: u } = stan({ ...(liczby ? { liczby } : {}) }, kontekst(PROJEKTY, STALY29, [390, 733])), P = [...u.komorki.values()]; return Math.max(...P.map(pole)) / (390 * 733); };
  const przed = udzialNaj({ wagaStala: 4 }), po = udzialNaj(null); console.log(`[telefon] największy kafel: ${pct(przed, 1)} → ${pct(po, 1)} okna`); assert.ok(po < przed);
});

// --- kafel z ręki a rodzina w stanie stałym (24 XII 2026, z jego nagrania: „kafla nie da się wyjąć z rodziny, ramka ciągnie się za nim”) ---------------------------
test('RW1. wychodzi, gdy odsunie się od swoich; drgnięcie przy nich nic nie zmienia; wchodzi tam, gdzie leży jego środek', () => {
  const R = { a: 'x', b: 'x', c: 'y', d: 'y', luzem: '' }, P0 = new Map([['a', { x: 0, y: 0, w: 100, h: 60 }], ['b', { x: 110, y: 0, w: 100, h: 60 }], ['c', { x: 600, y: 0, w: 100, h: 60 }], ['d', { x: 710, y: 0, w: 100, h: 60 }], ['luzem', { x: 0, y: 500, w: 100, h: 60 }]]);
  const nies = (id, x, y, wiecej = []) => { const po = new Map(P0); for (const i of [id, ...wiecej]) { const r = P0.get(i); po.set(i, { ...r, x: r.x + x - P0.get(id).x, y: r.y + y - P0.get(id).y }); } return [...M.rodzinaWRece({ rodzina: (i) => R[i], prostokaty: po, przed: P0, niesione: [id, ...wiecej] })]; };
  assert.deepEqual(nies('a', 20, 12), [], 'drgnięcie'); assert.deepEqual(nies('a', -30, 0), [], 'odrobinę dalej'); assert.deepEqual(nies('a', 0, 260), [['a', '']], 'odniesiony na bok wychodzi'); assert.deepEqual(nies('a', 640, 10), [['a', 'y']], 'położony między cudzymi wchodzi do nich');
  assert.deepEqual(nies('a', 0, 300, ['b']), [], 'cała rodzina w ręku zostaje rodziną'); assert.deepEqual(nies('luzem', 50, 5), [['luzem', 'x']]); assert.deepEqual(nies('luzem', 300, 700), []);
  const sam = new Map([['s', { x: 0, y: 0, w: 90, h: 60 }]]); assert.equal(M.rodzinaWRece({ rodzina: () => 'z', prostokaty: new Map([['s', { x: 900, y: 0, w: 90, h: 60 }]]), przed: sam, niesione: ['s'] }).size, 0, 'ostatni nie ma od kogo odejść');
});
test('RW2. wyjęty z rodziny zostawia po sobie puste miejsce na półce: nikt inny w stanie stałym nie drgnie, a w ramkach są ci, którzy w rodzinie naprawdę są', () => {
  const kto = PROJEKTY.find((r) => r.rodzina && PROJEKTY.filter((x) => x.rodzina === r.rodzina).length > 2), a = M.ukladStaly({ rzeczy: PROJEKTY, rodziny: RODZINY, miejsca: null }), p = a.prostokaty.get(kto.id), miejsca = new Map([[kto.id, { x: p.x + 2000, y: p.y + 900, szer: p.w, wys: p.h, zrodlo: 'reka' }]]);
  for (const klucz of ['', PROJEKTY.find((r) => r.rodzina && r.rodzina !== kto.rodzina).rodzina]) { const d = M.rodzinyZReki({ rzeczy: PROJEKTY, rodziny: RODZINY }, { rodziny: { [kto.id]: klucz } }), b = M.ukladStaly({ rzeczy: d.rzeczy, rodziny: d.rodziny, miejsca });
    for (const [id, r] of a.prostokaty) if (id !== kto.id) assert.deepEqual(b.prostokaty.get(id), r, id); assert.ok(!b.ramki.find((f) => f.klucz === kto.rodzina).czlonkowie.includes(kto.id)); assert.ok(b.ramki.find((f) => f.klucz === klucz).czlonkowie.includes(kto.id)); }
});

test('„Leży tu, bo” i słowo o dwóch urządzeniach mówią językiem twarzy (26 XII: do tego dnia tylko po polsku)', async () => {
  const slownik = { 'W stanie stałym': 'In solid state', 'Położyłeś ją tu{0}.': 'You laid it here{0}.' }, t = (s, ...a) => (slownik[s] || s).replace(/\{(\d)\}/g, (_, i) => a[i]);
  assert.equal(M.lezyTuBo(PROJEKTY[0], { x: 1, y: 2, kto: 'ja', kiedy: '2026-12-24T14:00:00Z' }, null, { ja: 'ja', t, en: true }), 'In solid state: you laid it here on 24 Dec 2026.');
  const { zdanieUstapionych } = await import('../twarz/przestrzen/stan.mjs'), u = { miejsca: [1, 2], grupy: [], drzewa: [{ postura: 'poziom' }], wagi: [], reszta: [] };
  assert.equal(zdanieUstapionych(u), 'rzeczy przesunięte później na drugim urządzeniu: 2, podział poziom zmieniony gdzie indziej: przyjąłem tamte; Twoje wersje można przywrócić');
  assert.match(zdanieUstapionych(u, (s, ...a) => (s === 'poziom' ? 'wide' : s).replace(/\{(\d)\}/g, (_, i) => a[i])), /wide/);
});
