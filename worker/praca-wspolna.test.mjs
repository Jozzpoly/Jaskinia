// Wspólna praca (public/praca-wspolna.mjs): kilka osób, maszyna i agent naraz, z opóźnieniami i zerwaniami. Prawa sprawdzane na losowych sesjach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roznica, zastosuj, odwroc, rowne } from '../public/praca-zywa.mjs';
import { pokoj, uczestnik, lacznik } from '../public/praca-wspolna.mjs';

const ILE = (n) => +process.env.PRACA_LOSOWYCH || n, js = JSON.stringify, klon = (x) => JSON.parse(js(x));
function los(ziarno) { let a = ziarno >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.ile = (n) => Math.floor(r() * n); r.z = (l) => l[r.ile(l.length)]; return r; }

// Sieć między domem a przeglądarkami: każda wiadomość czeka na swoją kolej, w jednym kierunku nic się nie wyprzedza, a przy zerwaniu ginie to, co w drodze.
// Wszystko przechodzi przez JSON, jak naprawdę.
let nrOkna = 0;
function sesja(r, stan, imiona, { trwale = false, granice = null, naraz } = {}) {
  let dom = pokoj({ zapis: { stan, ...(granice ? { granice } : {}) } }), ost = {}, baza = klon({ zapis: dom.zapis(), w: dom.w, ost });
  const ludzie = imiona.map((ja, n) => ({ ja, k: 'k' + n, u: null, doDomu: [], zDomu: [], jest: false }));
  const wejdz = (c) => { c.jest = true; c.wita = true; // przeglądarka odzywa się dopiero wtedy, gdy dom ją przywita
    c.doDomu = []; c.zDomu = [{ odnowa: klon(dom.zapis()), w: dom.w, ost: Object.fromEntries([c.k, ...c.u.dawne].map((k) => [k, ost[k] || 0])), trwale: trwale ? baza.w : dom.w }]; };
  for (const c of ludzie) { c.u = uczestnik({ ja: c.ja, k: c.k, zapis: klon(dom.zapis()), w: dom.w, naraz }); wejdz(c); }
  const rozeslij = (ruch, k, n) => { for (const c of ludzie) if (c.jest) c.zDomu.push(klon({ ...ruch, k, n, ...(trwale ? { trwale: baza.w } : {}) })); };
  const S = {
    ludzie, get dom() { return dom; },
    pcha: (c) => { if (!c.jest || c.wita) return; const m = c.u.doWyslania(); if (m) c.doDomu.push(klon(m)); },
    wDomu: (c) => {
      const m = c.doDomu.shift(); if (!m) return;
      const o = dom.przyjmij(m, m.kto || c.ja); if (o.nieaktualne) { c.zDomu.push({ odnowa: klon(dom.zapis()), w: dom.w, ost: ost[c.k] || 0, trwale: trwale ? baza.w : dom.w }); return; }
      ost[c.k] = m.n; if (o.ruch) rozeslij(o.ruch, c.k, m.n); else c.zDomu.push({ nie: m.n });
    },
    uNiego: (c) => {
      const m = c.zDomu.shift(); if (!m) return; const przed = c.u.stan; if (m.odnowa) c.wita = false;
      const d = m.odnowa ? c.u.odNowa(m.odnowa, m.w, m.ost, m.trwale) : m.nie ? c.u.odmowa(m.nie) : (() => { const o = c.u.zDomu(m); if (o.luka) { wejdz(c); return null; } return o.delta; })();
      if (d) assert.ok(rowne(zastosuj(przed, d), c.u.stan), 'różnica mówi dokładnie to, co zmieniło się na ekranie');
    },
    odswiez: (c) => { // strona znika i wstaje pod nowym imieniem z tym, co miała w pamięci; to, co wyszło, mogło jeszcze dojść albo nie
      const pam = klon(c.u.pamiec()); if (r.ile(2)) while (c.jest && c.doDomu.length) S.wDomu(c); c.k = 'n' + ++nrOkna; c.u = uczestnik({ ja: c.ja, k: c.k, ...pam, naraz }); wejdz(c); },
    zerwij: (c) => { c.jest = false; c.doDomu = []; c.zDomu = []; }, wejdz,
    agent: (kto, nazwa, f) => { const stanA = f(dom.stan), o = dom.wpusc({ baza: dom.stan, nowy: klon(stanA), kto, nazwa, i: 'a.' + r.ile(1e9) }); if (o.ruch) rozeslij(o.ruch, 'agent', 0); },
    zapisz: () => { baza = klon({ zapis: dom.zapis(), w: dom.w, ost }); }, // dom zapisał się w bazie
    pada: () => { dom = pokoj({ zapis: klon(baza.zapis), w: baza.w }); ost = klon(baza.ost); for (const c of ludzie) S.zerwij(c); }, // obiekt padł: zostaje to, co było w bazie
    doKonca: () => { for (const c of ludzie) if (!c.jest) wejdz(c); for (let i = 0; i < 4000 && ludzie.some((c) => c.doDomu.length || c.zDomu.length || c.u.czeka); i++) for (const c of ludzie) { S.uNiego(c); S.pcha(c); S.wDomu(c); } },
    zgoda: (z) => {
      const kroki = (l, f = (x) => x) => js(l.map((k) => [k.nr, k.nazwa, f(k.kto), k.i || null]));
      for (const c of ludzie) {
        assert.ok(rowne(c.u.stan, dom.stan), `ziarno ${z}, ${c.ja}: stan\n${js(roznica(dom.stan, c.u.stan)).slice(0, 600)}`);
        const tam = (kto) => (kto === 'ja' ? c.ja : kto);
        assert.equal(kroki(c.u.kroki, tam), kroki(dom.kroki), `ziarno ${z}, ${c.ja}: kroki`); assert.equal(kroki(c.u.cofniete, tam), kroki(dom.cofniete), `ziarno ${z}, ${c.ja}: cofnięte`);
      }
      const q = dom.zapis(); let s = q.stan; for (const k of [...q.kroki].reverse()) s = zastosuj(s, odwroc(k.latka)); for (const k of q.kroki) s = zastosuj(s, k.latka); assert.ok(rowne(s, q.stan), 'ziarno ' + z + ': łańcuch kroków zgadza się ze stanem');
      for (let i = 1; i < q.kroki.length; i++) assert.ok(!(q.kroki[i].m && q.kroki[i - 1].m), 'ziarno ' + z + ': najwyżej jedna warstwa maszyny między krokami');
    },
  };
  return S;
}
const START = () => ({ nazwa: 'Wyspa', czas: 0, slonce: { barwa: '#ffcc66', moc: 4 }, klocki: [{ id: 'a', x: 1, y: 1 }, { id: 'b', x: 5, y: 2 }, { id: 'c', x: 9, y: 9 }], mapa: ['pz', 'pzz', 'pzt', 'p'] });
let nrId = 0;
function ruchReki(r, s) { // jeden ruch ręki albo jego kawałek, na stanie s
  const t = r.ile(9), k = s.klocki;
  if (t < 3 && k.length) { const i = r.ile(k.length); return { ...s, klocki: k.map((x, n) => (n === i ? { ...x, [r.z(['x', 'y'])]: r.ile(20) } : x)) }; }
  if (t === 3) return { ...s, klocki: [...k.slice(0, r.ile(k.length + 1)), { id: 'n' + ++nrId, x: r.ile(9), y: 0 }, ...[]].concat(k.slice(0)).filter((x, n, l) => l.findIndex((q) => q.id === x.id) === n) };
  if (t === 4 && k.length) { const i = r.ile(k.length); return { ...s, klocki: k.filter((_, n) => n !== i) }; }
  if (t === 5) return { ...s, slonce: { ...s.slonce, barwa: '#' + (0x100000 + r.ile(0xefffff)).toString(16) } };
  if (t === 6) return { ...s, slonce: { ...s.slonce, moc: r.ile(10) } };
  if (t === 7) { const m = s.mapa.slice(); m[r.ile(m.length)] = r.z(['p', 'pz', 'pzz', 'pzt', 'pzw']); return { ...s, mapa: m }; }
  if (k.length > 1) { const i = r.ile(k.length), l = k.slice(), [x] = l.splice(i, 1); l.splice(r.ile(l.length + 1), 0, x); return { ...s, klocki: l }; } // przestawia
  return { ...s, nazwa: 'Wyspa ' + r.ile(99) };
}
const tyk = (s) => ({ ...s, czas: s.czas + 1, klocki: s.klocki.map((x, i) => (i === s.czas % 5 ? { ...x, wiek: (x.wiek || 0) + 1 } : x)) });

test('PW1. trzy osoby, zegar i agent naraz, z opóźnieniami i zerwaniami: gdy sieć ucichnie, wszyscy mają ten sam stan i te same kroki co dom', () => {
  let cofniec = 0, zerwan = 0, wspolnych = 0;
  for (let z = 1; z <= ILE(700); z++) {
    const r = los(z * 7907), S = sesja(r, START(), ['jozz', 'kasia', 'jozz']), gest = [0, 0, 0]; // jozz siedzi przy dwóch urządzeniach
    for (let i = 0; i < 120; i++) {
      const n = r.ile(3), c = S.ludzie[n], t = r.ile(40);
      if (t < 8) { if (!r.ile(4)) gest[n]++; c.u.zmien({ nowy: ruchReki(r, c.u.stan), ciag: 'g' + gest[n], kiedy: i, nazwa: 'ruch ' + gest[n] }); }
      else if (t < 10 && n === 0) c.u.zmien({ nowy: tyk(c.u.stan), samo: true });
      else if (t === 10) { const o = c.u.cofnij({ kto: 'ja' }); if (o && !o.spor) cofniec++; gest[n]++; }
      else if (t === 11) { c.u.ponow(); gest[n]++; }
      else if (t === 12 && c.u.kroki.length) { const o = c.u.cofnij({ nr: r.z(c.u.kroki).nr, razem: !r.ile(2) }); if (o && !o.spor) wspolnych++; }
      else if (t === 13) S.agent('fable', 'agent', (s) => ruchReki(r, s));
      else if (t === 14 && !r.ile(3)) { S.zerwij(c); zerwan++; }
      else if (t === 15 && !c.jest) S.wejdz(c);
      else if (t < 22) S.pcha(c);
      else if (t < 31) S.wDomu(c);
      else S.uNiego(c);
    }
    S.doKonca(); S.zgoda(z);
  }
  assert.ok(cofniec > ILE(700) / 2 && zerwan > ILE(700) / 8 && wspolnych > ILE(700) / 4, [cofniec, zerwan, wspolnych].join());
});

test('PW2. nic, co zrobiła ręka, nie ginie ani nie staje dwa razy: każdy dokłada swoje rzeczy, łącza się rwą, a dom raz pada przed zapisem', () => {
  for (let z = 1; z <= ILE(500); z++) {
    const r = los(z * 104723), S = sesja(r, START(), ['jozz', 'kasia', 'muse'], { trwale: true }), dolozone = [];
    for (let i = 0; i < 90; i++) {
      const c = r.z(S.ludzie), t = r.ile(20);
      if (t < 5) { const id = c.ja + '-' + i; dolozone.push(id); c.u.zmien({ nowy: { ...c.u.stan, klocki: [...c.u.stan.klocki, { id, x: i }] }, ciag: 'g' + i, kiedy: i, nazwa: id }); }
      else if (t === 5) c.u.zmien({ nowy: tyk(c.u.stan), samo: true });
      else if (t === 6) S.zerwij(c); else if (t === 7) { if (!c.jest) S.wejdz(c); }
      else if (t === 8) S.zapisz(); else if (t === 9 && !r.ile(4)) S.pada();
      else if (t < 13) S.pcha(c); else if (t < 16) S.wDomu(c); else S.uNiego(c);
    }
    S.doKonca(); S.zgoda(z);
    const jest = S.dom.stan.klocki.map((k) => k.id); assert.equal(new Set(jest).size, jest.length, 'ziarno ' + z + ': nic nie stoi dwa razy');
    assert.deepEqual(dolozone.filter((id) => !jest.includes(id)), [], 'ziarno ' + z + ': nic nie zginęło'); assert.equal(S.dom.kroki.length, dolozone.length, 'ziarno ' + z + ': każdy gest to jeden krok');
  }
});

test('PW3. dwie osoby ciągną naraz dwie różne rzeczy: dwa kroki, nie sto, a każda cofa swoje', () => {
  const r = los(5), S = sesja(r, START(), ['jozz', 'kasia']), [A, B] = S.ludzie; S.doKonca();
  const ciagnij = (c, id, x) => c.u.zmien({ nowy: { ...c.u.stan, klocki: c.u.stan.klocki.map((k) => (k.id === id ? { ...k, x } : k)) }, ciag: 'g1', kiedy: x, nazwa: id });
  for (let i = 1; i <= 60; i++) { ciagnij(A, 'a', 100 + i); ciagnij(B, 'b', 200 + i); if (i % 5 === 0) A.u.zmien({ nowy: { ...A.u.stan, czas: i }, samo: true }); for (const c of S.ludzie) { S.pcha(c); if (i % 2) S.wDomu(c); S.uNiego(c); } }
  S.doKonca(); S.zgoda(5); assert.deepEqual(S.dom.kroki.map((k) => [k.nazwa, k.kto]).sort(), [['a', 'jozz'], ['b', 'kasia']]);
  B.u.cofnij({ kto: 'ja' }); S.doKonca(); S.zgoda(5); assert.deepEqual(S.dom.stan.klocki.map((k) => k.x), [160, 5, 9]); assert.equal(S.dom.stan.czas, 60, 'zegara nikt nie cofa');
  A.u.cofnij({ kto: 'ja' }); B.u.ponow(); S.doKonca(); S.zgoda(5); assert.deepEqual(S.dom.stan.klocki.map((k) => k.x), [1, 260, 9]);
  A.u.ponow(); S.doKonca(); S.zgoda(5); assert.deepEqual(S.dom.stan.klocki.map((k) => k.x), [160, 260, 9], 'ponawiam swoje, choć ktoś cofał i ponawiał obok');
});

test('PW4. oboje trzymają tę samą rzecz: stoi to, co ruszyła ostatnia ręka, u wszystkich to samo', () => {
  const r = los(9), S = sesja(r, START(), ['jozz', 'kasia']), [A, B] = S.ludzie; S.doKonca();
  const ustaw = (c, x) => c.u.zmien({ nowy: { ...c.u.stan, slonce: { ...c.u.stan.slonce, moc: x } }, ciag: 'g', kiedy: x, nazwa: 'moc' });
  ustaw(A, 7); ustaw(B, 2); S.pcha(A); S.pcha(B); S.wDomu(A); S.wDomu(B); S.doKonca(); S.zgoda(9); assert.equal(S.dom.stan.slonce.moc, 2);
  const o = A.u.cofnij({ kto: 'ja' }); assert.ok(o.spor && o.spor.kto === 'kasia', 'na moim kroku stoi jej: nie zgaduję, pytam'); A.u.cofnij({ nr: o.krok.nr, razem: true }); S.doKonca(); S.zgoda(9); assert.equal(S.dom.stan.slonce.moc, 4);
});

test('PW5. bez sieci praca idzie dalej, przeżywa zamknięcie przeglądarki i wchodzi po powrocie na to, co inni zrobili w tym czasie', () => {
  for (let z = 1; z <= ILE(300); z++) {
    const r = los(z * 911), S = sesja(r, START(), ['jozz', 'kasia']), [A, B] = S.ludzie; S.doKonca(); S.zerwij(A);
    for (let i = 0; i < 12; i++) { A.u.zmien({ nowy: { ...A.u.stan, klocki: [...A.u.stan.klocki, { id: 'off' + i, x: i }] }, ciag: 'o' + i, nazwa: 'off' + i, kiedy: i }); if (i === 5) A.u.cofnij({ kto: 'ja' }); if (i % 3 === 0) A.u.zmien({ nowy: tyk(A.u.stan), samo: true }); }
    for (let i = 0; i < 8; i++) { B.u.zmien({ nowy: ruchReki(r, B.u.stan), ciag: 'b' + i, nazwa: 'b' + i, kiedy: i }); S.pcha(B); S.wDomu(B); S.uNiego(B); }
    const zPamieci = klon(A.u.pamiec()), przed = A.u.stan; A.u = uczestnik({ ja: 'jozz', k: 'k0', ...zPamieci }); assert.ok(rowne(A.u.stan, przed), 'ziarno ' + z + ': po otwarciu stoi to samo'); assert.equal(A.u.kroki.length, 11);
    S.doKonca(); S.zgoda(z); const id = S.dom.stan.klocki.map((k) => k.id); for (let i = 0; i < 12; i++) assert.equal(id.includes('off' + i), i !== 5, 'ziarno ' + z + ': off' + i);
  }
});

test('PW6. kto patrzy, ale nie może pisać, widzi zmiany innych na żywo, a swoje próby ma tylko u siebie', () => {
  const r = los(3), S = sesja(r, START(), ['jozz', 'gosc']), [A, G] = S.ludzie; S.doKonca(); G.u.pisze = false;
  G.u.zmien({ nowy: { ...G.u.stan, nazwa: 'moja próba' }, ciag: 'x', nazwa: 'próba' }); A.u.zmien({ nowy: { ...A.u.stan, czas: 5, slonce: { ...A.u.stan.slonce, moc: 9 } }, ciag: 'y', nazwa: 'moc' });
  for (let i = 0; i < 50; i++) for (const c of S.ludzie) { S.pcha(c); S.wDomu(c); S.uNiego(c); }
  assert.deepEqual([S.dom.stan.nazwa, S.dom.stan.slonce.moc], ['Wyspa', 9]); assert.deepEqual([G.u.stan.nazwa, G.u.stan.slonce.moc], ['moja próba', 9]);
});

test('PW7. dużo ruchu nie dławi: tysiąc klocków, trzy osoby ciągną i zegar tyka, a ruch u drugiej osoby staje w ułamku milisekundy na sztukę', () => {
  const s = { ...START(), klocki: Array.from({ length: 1000 }, (_, i) => ({ id: 'k' + i, x: i, y: 0 })) }, S = sesja(los(1), s, ['a', 'b', 'c']); S.doKonca(); const t0 = performance.now();
  for (let i = 0; i < 300; i++) { S.ludzie.forEach((c, n) => c.u.zmien({ nowy: { ...c.u.stan, klocki: c.u.stan.klocki.map((k, q) => (q === n ? { ...k, x: i } : k)) }, ciag: 'g', nazwa: 'x', kiedy: i })); S.ludzie[0].u.zmien({ nowy: { ...S.ludzie[0].u.stan, czas: i }, samo: true }); for (const c of S.ludzie) { S.pcha(c); S.wDomu(c); S.uNiego(c); S.uNiego(c); } }
  S.doKonca(); S.zgoda(1); const ms = performance.now() - t0; assert.equal(S.dom.kroki.length, 3); assert.ok(ms < 20000, Math.round(ms) + ' ms na 900 ruchów z JSON-em po drodze');
});

test('PW8. strona odświeżana w środku pracy, z ruchem w drodze albo bez: żaden ruch nie ginie, żaden nie wchodzi dwa razy, a imiona kroków są różne', () => {
  let odswiezen = 0, wDrodze = 0;
  for (let z = 1; z <= ILE(500); z++) {
    const r = los(z * 104729), S = sesja(r, { tokeny: [], czas: 0 }, ['jozz', 'kasia', 'jozz']), wszystkie = []; let gest = 0;
    for (let i = 0; i < 110; i++) {
      const n = r.ile(3), c = S.ludzie[n], t = r.ile(20);
      if (t < 7) { const id = 't' + z + '-' + i; wszystkie.push(id); if (!r.ile(3)) gest++; c.u.zmien({ nowy: { ...c.u.stan, tokeny: [...c.u.stan.tokeny, { id }] }, ciag: 'g' + gest, kiedy: i, nazwa: id }); }
      else if (t === 7 && n === 0) c.u.zmien({ nowy: { ...c.u.stan, czas: c.u.stan.czas + 1 }, samo: true });
      else if (t < 11) S.pcha(c); else if (t < 14) S.wDomu(c); else if (t < 17) S.uNiego(c);
      else if (t === 17) S.zerwij(c); else if (t === 18 && !c.jest) S.wejdz(c); else if (t === 19) { odswiezen++; if (c.u.wDrodze) wDrodze++; S.odswiez(c); }
    }
    S.doKonca(); S.zgoda(z); const sa = S.dom.stan.tokeny.map((x) => x.id); assert.equal(new Set(sa).size, sa.length, 'ziarno ' + z + ': coś weszło dwa razy'); assert.deepEqual([...sa].sort(), [...wszystkie].sort(), 'ziarno ' + z + ': coś zginęło');
    const imiona = S.dom.kroki.map((x) => x.i).filter(Boolean); assert.equal(new Set(imiona).size, imiona.length, 'ziarno ' + z + ': dwa kroki o jednym imieniu');
  }
  assert.ok(odswiezen > 300 && wDrodze > 60, 'próba naprawdę odświeża z ruchem w drodze: ' + odswiezen + ', ' + wDrodze);
});

test('PW9. historia pełna po brzegi: kroki odchodzą u wszystkich te same, także gdy sieć się rwie', () => {
  let odeszlo = 0;
  for (let z = 1; z <= ILE(400); z++) {
    const r = los(z * 5003), KR = 4 + r.ile(14), S = sesja(r, START(), ['jozz', 'kasia', 'jozz'], { granice: { krokow: KR, waga: 1e7 } }); let nr = 0, zrobione = 0;
    for (let i = 0; i < 160; i++) {
      const c = S.ludzie[r.ile(3)], t = r.ile(40);
      if (t < 9) { c.u.zmien({ nowy: ruchReki(r, c.u.stan), ciag: r.ile(3) ? null : 'g' + r.ile(5), kiedy: i, nazwa: 'ruch ' + ++nr }); zrobione++; } else if (t < 11 && c === S.ludzie[0]) c.u.zmien({ nowy: tyk(c.u.stan), samo: true });
      else if (t === 11) c.u.cofnij({ kto: 'ja' }); else if (t < 16) { S.agent('fable', 'agent', (s) => ruchReki(r, s)); zrobione++; } else if (t === 16 && !r.ile(3)) S.zerwij(c); else if (t === 17 && !c.jest) S.wejdz(c);
      else if (t < 24) S.pcha(c); else if (t < 32) S.wDomu(c); else S.uNiego(c);
    }
    S.doKonca(); S.zgoda(z); assert.ok(S.dom.kroki.length <= KR + Math.floor(KR / 10) + 1, `ziarno ${z}: ${S.dom.kroki.length} przy granicy ${KR}`); if (zrobione > S.dom.kroki.length + 5) odeszlo++;
  }
  assert.ok(odeszlo > ILE(400) / 2, String(odeszlo));
});
// Pokój usypia po kilku sekundach bez słowa i tylko wtedy nie kosztuje: dwie zostawione karty nie mogą mówić „gdzie” w kółko (24 XII 2026)
test('PW10. dwoje stoi dziesięć minut: poza pierwszym słowem o miejscu idzie tylko ping; kto wejdzie albo wróci, dostaje je jeszcze raz', () => {
  let t = 0, plan = [], ws = null; const wyslane = [], czekaj = (f, ms) => { const x = { f, kiedy: t + ms }; plan.push(x); return x; }, zdejmij = (x) => { plan = plan.filter((y) => y !== x); };
  const l = lacznik({ k: 'oknomoje01', u: uczestnik({ k: 'oknomoje01' }), teraz: () => t, czekaj, zdejmij, gniazdo: () => (ws = { send: (x) => wyslane.push(x), close: () => {} }) });
  const zDomu = (o) => ws.onmessage({ data: typeof o === 'string' ? o : JSON.stringify(o) }), ja = { k: 'oknomoje01' }, on = { k: 'oknojego01' };
  ws.onopen(); zDomu({ t: 'jestes', w: 1, zapis: pokoj({ zapis: { stan: {} } }).zapis(), ost: {}, ja: 'ja', pisze: true, obecni: [ja, on] }); wyslane.length = 0;
  const mija = (ms) => { for (const koniec = t + ms; t < koniec;) { t += 100; if (t % 300 === 0) l.gdzie({ o: 'auto', x: { p: [1, 2] } }); for (const x of plan.filter((y) => y.kiedy <= t)) { zdejmij(x); x.f(); zDomu('pong'); } } };
  mija(600000); const bezPingu = () => wyslane.filter((x) => x !== 'ping'); assert.equal(bezPingu().length, 1, bezPingu().slice(0, 4).join()); assert.ok(wyslane.length > 25, 'ping idzie dalej');
  zDomu({ t: 'obecni', lista: [ja, on] }); assert.equal(bezPingu().length, 1, 'ta sama lista nic nie zmienia');
  zDomu({ t: 'obecni', lista: [ja, on], pokaz: true }); assert.equal(bezPingu().length, 2, 'wrócił pod tym samym imieniem'); zDomu({ t: 'obecni', lista: [ja, on, { k: 'nowy000001' }] }); assert.equal(bezPingu().length, 3, 'nowy');
  l.gdzie({ o: 'auto', x: { p: [1, 3] } }); assert.equal(bezPingu().length, 4, 'ruch od razu'); l.gdzie({ o: 'auto', x: null }); assert.equal(bezPingu().length, 5, 'zniknięcie też'); l.zamknij();
});

// Ręka, 24 XII: Ctrl+Z w grze zamknął okno zamiast cofnąć klocek. Dom dokłada do ruchu listę zmienionych części pod słowem `kiedy`, a krok brał ją za swoją godzinę
test('PW11. krok po potwierdzeniu z domu ma dalej swoją godzinę, mój i cudzy, także gdy odpowiada starszy dom', () => {
  for (const nowy of [true, false]) {
    const dom = pokoj({ zapis: { stan: { a: 1, b: 1 } } }), okno = (ja, k) => uczestnik({ ja, k, zapis: klon(dom.zapis()), w: dom.w }), ja = okno('jozz', 'k1'), obok = okno('fable', 'k2');
    ja.zmien({ latka: [{ s: ['a'], b: 1, j: 2 }], nazwa: 'klocek w górę', kto: 'ja', kiedy: 5000 }); const m = klon(ja.doWyslania()), o = dom.przyjmij(m, 'jozz'), zDomu = klon({ ...o.ruch, ...(nowy ? { krokT: o.ruch.kiedy } : {}), kiedy: ['a'], czas: 5040 });
    ja.zDomu({ ...zDomu, moj: m.n }); obok.zDomu(zDomu); assert.deepEqual([ja.kroki.map((k) => k.kiedy), obok.kroki.map((k) => [k.kto, k.kiedy])], [[5000], [['jozz', nowy ? 5000 : 5040]]]); assert.deepEqual([ja.stan.a, obok.stan.a], [2, 2]);
  }
});

test('PW12. ruch cięższy niż wiadomość idzie po kawałku, a w historii jest jednym krokiem: losowe sesje z wiadomościami po kilkadziesiąt znaków', () => {
  let kawalkow = 0, krokow = 0, podwojnych = 0;
  for (let z = 1; z <= ILE(400); z++) {
    const r = los(z * 15485863), S = sesja(r, START(), ['jozz', 'kasia', 'muse'], { trwale: true, naraz: 60 + r.ile(120) }), dolozone = [];
    for (let i = 0; i < 90; i++) {
      const c = r.z(S.ludzie), t = r.ile(20);
      if (t < 3) { const ile = 1 + r.ile(6), nowe = Array.from({ length: ile }, (_, n) => ({ id: c.ja + '-' + i + '-' + n, x: i, opis: 'q'.repeat(r.ile(40)) })), l = c.u.stan.klocki.slice(); l.splice(r.ile(l.length + 1), 0, ...nowe); dolozone.push(...nowe.map((x) => x.id)); c.u.zmien({ nowy: { ...c.u.stan, klocki: l, ['pole' + r.ile(5)]: 'w'.repeat(r.ile(60)) }, ciag: r.ile(2) ? 'g' + i : null, kiedy: i, nazwa: 'dołożone ' + i }); }
      else if (t === 5) c.u.zmien({ nowy: tyk(c.u.stan), samo: true });
      else if (t === 6) S.zerwij(c); else if (t === 7) { if (!c.jest) S.wejdz(c); }
      else if (t === 8) S.zapisz(); else if (z % 2 && t === 9 && !r.ile(4)) S.pada(); else if (z % 2 === 0 && t === 10 && !r.ile(3)) S.odswiez(c); // osobno; razem: PW16
      else if (t < 13) { const bylo = c.doDomu.length; S.pcha(c); const m = c.doDomu[bylo]; if (m && m.ciag && c.u.czeka > 1) kawalkow++; } else if (t < 16) S.wDomu(c); else S.uNiego(c);
    }
    S.doKonca(); S.zgoda(z);
    const jest = S.dom.stan.klocki.map((k) => k.id); assert.equal(new Set(jest).size, jest.length, 'ziarno ' + z + ': nic nie stoi dwa razy'); assert.deepEqual(dolozone.filter((id) => !jest.includes(id)), [], 'ziarno ' + z + ': nic nie zginęło');
    const nazwy = S.dom.kroki.map((k) => k.nazwa); krokow += nazwy.length; podwojnych += nazwy.length - new Set(nazwy).size; // dwa kroki z jednego ruchu zdarzają się tylko wtedy, gdy między kawałki wszedł cudzy ruch w tym samym miejscu listy
  }
  assert.ok(kawalkow > ILE(400) / 4, 'w próbie naprawdę szły kawałki: ' + kawalkow); assert.ok(podwojnych < krokow * 0.1, `jeden ruch to jeden krok: ${podwojnych} z ${krokow}`); if (process.env.MOW) console.log({ kawalkow, krokow, podwojnych });
});

test('PW13. duży GIF: dwadzieścia klatek po 65 tys. znaków dochodzi do domu, Ctrl+Z zabiera wszystkie naraz, a następna kreska idzie zaraz za nim', () => {
  const S = sesja(los(5), { kafle: [{ id: 'deski', px: 'a' }] }, ['jozz', 'telefon']), [ja, tel] = S.ludzie; S.doKonca();
  const wiad = []; const pcha = () => { for (let i = 0; i < 40; i++) { const m = ja.u.doWyslania(); if (!m) { for (const c of S.ludzie) { S.wDomu(c); S.uNiego(c); } if (!ja.u.czeka) break; continue; } wiad.push(js(m).length); ja.doDomu.push(klon(m)); } };
  ja.u.zmien({ nowy: { ...ja.u.stan, kafle: [...ja.u.stan.kafle, ...Array.from({ length: 20 }, (_, n) => ({ id: 'gif-' + n, px: String(n % 10).repeat(65536) }))] }, nazwa: 'Wczytany: gif' });
  ja.u.zmien({ nowy: { ...ja.u.stan, kafle: ja.u.stan.kafle.map((k) => (k.id === 'deski' ? { ...k, px: 'b' } : k)) }, nazwa: 'Kreska' }); pcha();
  assert.ok(wiad.length >= 4 && Math.max(...wiad) < 900000, 'każda wiadomość mieści się w domu: ' + wiad.join()); assert.deepEqual(S.dom.kroki.map((k) => k.nazwa), ['Wczytany: gif', 'Kreska']); S.doKonca(); S.zgoda(5); assert.equal(tel.u.stan.kafle.length, 21); assert.equal(tel.u.stan.kafle[0].px, 'b');
  ja.u.cofnij({ kto: 'ja' }); ja.u.cofnij({ kto: 'ja' }); S.doKonca(); S.zgoda(5); assert.deepEqual(tel.u.stan.kafle.map((k) => k.id), ['deski']);
});

test('PW14. jedna rzecz cięższa niż wiadomość: dom odmawia bez numeru, ruch schodzi z ekranu, a praca nie staje', () => {
  const dom = pokoj({ zapis: { stan: { a: 1, duze: '' } } }), u = uczestnik({ ja: 'jozz', k: 'k1', zapis: klon(dom.zapis()), w: dom.w, naraz: 1000 });
  u.zmien({ nowy: { ...u.stan, duze: 'x'.repeat(5000) }, nazwa: 'za duże' }); u.zmien({ nowy: { ...u.stan, a: 2 }, nazwa: 'zwykła' }); const m = u.doWyslania(); assert.ok(js(m).length > 5000); assert.equal(u.doWyslania(), null);
  const d = u.odmowa(undefined); assert.ok(d.length, 'na ekranie widać, że nie weszło'); assert.equal(u.stan.duze, ''); assert.equal(u.stan.a, 2, 'to, co było po nim, zostaje'); const n = klon(u.doWyslania()), o = dom.przyjmij(n, 'jozz'); u.zDomu(klon({ ...o.ruch, k: 'k1', n: n.n })); assert.deepEqual([dom.stan.a, dom.stan.duze, u.czeka], [2, '', 0]);
});

// Podejrzenie z czytania kodu, 25 XII 2026: dom potwierdził ruch, ale nie zapisał go jeszcze w bazie, i w tej samej chwili padł dom i odświeżyła się strona. Pamięć strony
// niosła tylko to, na co dom jeszcze nie odpowiedział, więc klocek stał w odłożonym obrazie pracy, a po wejściu do domu znikał bez słowa. (PW12 omijała ten splot: 18 zgub na 1500 sesji.)
test('PW15. klocek potwierdzony przez dom, ale jeszcze nie w bazie, wraca po upadku domu i odświeżeniu strony naraz, i to raz', () => {
  const ma = (S) => S.dom.stan.klocki.map((k) => k.id).join(), klocek = (c, id) => c.u.zmien({ nowy: { ...c.u.stan, klocki: [...c.u.stan.klocki, { id, x: 7 }] }, ciag: id, nazwa: 'klocek ' + id, kiedy: 1 });
  const potwierdz = (S, c) => { S.pcha(c); S.wDomu(c); for (const x of S.ludzie) S.uNiego(x); }, nowaStrona = (S, c, pam) => { c.k = 'n' + ++nrOkna; c.u = uczestnik({ ja: c.ja, k: c.k, ...klon(pam) }); S.zerwij(c); };
  const start = (ludzie = ['jozz']) => { const S = sesja(los(15), START(), ludzie, { trwale: true }); S.doKonca(); S.zapisz(); return [S, ...S.ludzie]; };
  { const [S, A] = start(); klocek(A, 'n'); potwierdz(S, A); assert.deepEqual([ma(S), A.u.czeka], ['a,b,c,n', 0], 'dom potwierdził'); // dokładnie ta kolejność: ruch, potwierdzenie, dom pada bez zapisu, strona wstaje z odłożonej pamięci
    const pam = A.u.pamiec(); S.pada(); assert.equal(ma(S), 'a,b,c', 'dom wstał ze starego zapisu'); nowaStrona(S, A, pam); assert.equal(A.u.stan.klocki.length, 4, 'na ekranie klocek stoi od razu, zanim wróci dom');
    S.doKonca(); assert.equal(ma(S), 'a,b,c,n', 'i wraca do domu'); assert.deepEqual(S.dom.kroki.map((k) => [k.nazwa, k.kto]), [['klocek n', 'jozz']]); S.zgoda(15); }
  { const [S, A] = start(); klocek(A, 'n'); potwierdz(S, A); const pam = A.u.pamiec(); nowaStrona(S, A, pam); S.doKonca(); assert.equal(ma(S), 'a,b,c,n', 'dom nie padł: klocek nie wchodzi drugi raz'); assert.equal(S.dom.kroki.length, 1); assert.equal(S.dom.w, 2, 'dom nie dostał nic nowego'); }
  { const [S, A, B] = start(['jozz', 'kasia']); klocek(A, 'n'); potwierdz(S, A); const pam = A.u.pamiec(); S.zapisz(); // dom zapisał, a Kasia klocek zabrała; dawna pamięć (karta zamknięta, zanim to usłyszała) go nie wskrzesza
    S.zerwij(A); B.u.zmien({ nowy: { ...B.u.stan, klocki: B.u.stan.klocki.filter((k) => k.id !== 'n') }, nazwa: 'zabrany' }); S.pcha(B); S.wDomu(B); S.uNiego(B); S.zapisz(); S.pada(); nowaStrona(S, A, pam); S.doKonca(); assert.equal(ma(S), 'a,b,c'); S.zgoda(15); }
  { const [S, A, B] = start(['jozz', 'kasia']); klocek(A, 'n1'); potwierdz(S, A); klocek(B, 'k'); potwierdz(S, B); A.u.cofnij({ kto: 'ja' }); klocek(A, 'n2'); potwierdz(S, A); potwierdz(S, A); klocek(A, 'n3'); // przeplecione z cudzym, z cofnięciem i z ruchem, na który dom nie odpowiedział; strona odświeżona dwa razy, zanim dom wrócił
    const przed = A.u.stan, pam = A.u.pamiec(); S.pada(); nowaStrona(S, A, pam); assert.ok(rowne(A.u.stan, przed), 'po otwarciu stoi to samo'); nowaStrona(S, A, A.u.pamiec()); assert.ok(rowne(A.u.stan, przed)); S.doKonca(); S.zgoda(15);
    assert.deepEqual(S.dom.stan.klocki.map((k) => k.id).sort(), ['a', 'b', 'c', 'k', 'n2', 'n3']); }
  { const [S, A, B] = start(['jozz', 'kasia']); klocek(A, 'n1'); potwierdz(S, A); klocek(A, 'n2'); potwierdz(S, A); A.u.cofnij({ kto: 'ja' }); S.pcha(A); S.wDomu(A); nowaStrona(S, A, A.u.pamiec()); S.wejdz(A); S.uNiego(A); // cofnięcie doszło do domu, ale odpowiedź już nie wróciła
    A.u.pamiec(); klocek(B, 'k'); potwierdz(S, B); const pam = A.u.pamiec(); assert.equal(pam.potw.length, 3); assert.ok(pam.potw.every((x) => [x.l, ...x.d].flat().every((o) => o.s.length)), 'sama droga, bez kopii całej pracy'); S.pada(); nowaStrona(S, A, pam); S.doKonca(); S.zgoda(15); assert.deepEqual(S.dom.stan.klocki.map((k) => k.id).sort(), ['a', 'b', 'c', 'k', 'n1']); }
  { const [S, A] = start(); klocek(A, 'n'); const { potw: _p, ...dawna } = A.u.pamiec(); nowaStrona(S, A, dawna); S.doKonca(); assert.equal(ma(S), 'a,b,c,n', 'pamięć odłożona przez dawną stronę dalej się wczytuje');
    klocek(A, 'm'); potwierdz(S, A); S.zapisz(); klocek(A, 'o'); potwierdz(S, A); const pam = klon(A.u.pamiec()), glosno = console.error; for (const x of pam.potw) x.l = [{ s: ['nie', 'ma'], b: 1, j: 2 }]; S.pada(); nowaStrona(S, A, pam); console.error = () => {}; try { S.doKonca(); } finally { console.error = glosno; } S.zgoda(15); assert.equal(ma(S), 'a,b,c,n,m', 'zepsuta nie zamyka pracy'); }
  { const [S, A, B] = start(['jozz', 'kasia']); klocek(A, 'n'); potwierdz(S, A); for (let i = 0; i < 1200; i++) { B.u.zmien({ nowy: tyk(B.u.stan), samo: true }); potwierdz(S, B); if (i % 400 === 7) nowaStrona(S, A, A.u.pamiec()), S.wejdz(A); } // dom długo nie zapisuje, a zegar u Kasi tyka: pamięć nie rośnie z każdym tyknięciem
    S.doKonca(); const pam = A.u.pamiec(); assert.ok(pam.potw.length === 1 && pam.potw[0].d.length <= 501, String(pam.potw[0].d.length)); S.pada(); nowaStrona(S, A, pam); S.doKonca(); S.zgoda(15); assert.equal(ma(S), 'a,b,c,n'); }
});

test('PW16. dom pada przed zapisem, strony się odświeżają, łącza się rwą, a ciężkie ruchy idą po kawałku, wszystko naraz: nic nie ginie i nic nie staje dwa razy', () => {
  let razem = 0, cofniec = 0;
  for (let z = 1; z <= ILE(600); z++) {
    const r = los(z * 32452843), S = sesja(r, START(), ['jozz', 'kasia', 'jozz'], { trwale: true, ...(z % 2 ? { naraz: 60 + r.ile(120) } : {}) }), dolozone = [], cofniete = new Set(); let padl = -9;
    for (let i = 0; i < 100; i++) {
      const c = r.z(S.ludzie), t = r.ile(20);
      if (t < 4) { const nowe = Array.from({ length: 1 + r.ile(3) }, (_, n) => ({ id: c.ja + '-' + i + '-' + n, x: i })), l = c.u.stan.klocki.slice(); l.splice(r.ile(l.length + 1), 0, ...nowe); dolozone.push(...nowe.map((x) => x.id)); c.u.zmien({ nowy: { ...c.u.stan, klocki: l }, ciag: r.ile(3) ? 'g' + i : null, kiedy: i, nazwa: 'dołożone ' + i }); }
      else if (t === 5 && c === S.ludzie[0]) c.u.zmien({ nowy: tyk(c.u.stan), samo: true });
      else if (t === 4 && !r.ile(2)) { const o = c.u.cofnij({ kto: 'ja' }); if (o && !o.spor) { cofniete.add(o.krok.nazwa.split(' ')[1]); cofniec++; } } // cofa się cały krok, także kawałki, których to okno jeszcze nie widziało
      else if (t === 6) S.zerwij(c); else if (t === 7) { if (!c.jest) S.wejdz(c); }
      else if (t === 8 && !r.ile(2)) S.zapisz(); else if (t === 9 && !r.ile(3)) { S.pada(); padl = i; if (r.ile(2)) S.odswiez(c); }
      else if (t === 10 && !r.ile(2)) { S.odswiez(c); if (i - padl < 5) razem++; }
      else if (t < 13) S.pcha(c); else if (t < 16) S.wDomu(c); else S.uNiego(c);
    }
    S.doKonca(); S.zgoda(z);
    const jest = S.dom.stan.klocki.map((k) => k.id); assert.equal(new Set(jest).size, jest.length, 'ziarno ' + z + ': nic nie stoi dwa razy'); assert.deepEqual(dolozone.filter((id) => !jest.includes(id) && !cofniete.has(id.split('-')[1])), [], 'ziarno ' + z + ': nic nie zginęło');
  }
  assert.ok(razem > ILE(600) / 20 && cofniec > ILE(600) / 2, 'próba naprawdę odświeża stronę tuż po upadku domu i cofa: ' + [razem, cofniec]);
});
