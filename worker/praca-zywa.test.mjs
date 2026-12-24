// Serce żywej pracy (public/praca-zywa.mjs). Prawa sprawdzane na tysiącach losowych prac, nie na przykładach dobranych do kodu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roznica, zastosuj, szkic, odwroc, przenies, przemoz, rowne, adres, znajdz, dokument, polecenieZ } from '../public/praca-zywa.mjs';

function los(ziarno) { let a = ziarno >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.ile = (n) => Math.floor(r() * n); r.z = (l) => l[r.ile(l.length)]; return r; }
let nrId = 0;
const atom = (r) => r.z([0, 1, 2.5, true, false, null, '', 'a', '#ff8800', 'pzzzt', r.ile(5)]);
function drzewo(r, g = 0) {
  const t = g > 3 ? 0 : r.ile(5);
  if (t < 2) return atom(r);
  if (t === 2) return Array.from({ length: r.ile(6) }, () => drzewo(r, g + 1));
  if (t === 3) return Array.from({ length: r.ile(5) }, () => ({ id: 'k' + ++nrId, x: atom(r), w: drzewo(r, g + 2) }));
  return Object.fromEntries(Array.from({ length: r.ile(5) }, () => [r.z(['barwa', 'moc', 'mapa', 'x', 'y', 'nazwa']), drzewo(r, g + 1)]));
}
const korzen = (r) => ({ barwa: '#ffcc66', moc: r.ile(9), kolumny: Array.from({ length: 8 }, () => r.z(['pz', 'pzz', 'pzt'])), klocki: Array.from({ length: 1 + r.ile(4) }, () => ({ id: 'k' + ++nrId, x: r.ile(9), barwa: '#fff' })), reszta: drzewo(r) });
function zmien(r, x, g = 0) { // jedna losowa zmiana gdzieś w środku
  if (Array.isArray(x)) {
    const y = x.slice(), t = r.ile(5);
    if (t === 0 || !y.length) y.splice(r.ile(y.length + 1), 0, y.length && y[0] && y[0].id ? { id: 'k' + ++nrId, x: 1 } : drzewo(r, g + 1));
    else if (t === 1) y.splice(r.ile(y.length), 1 + r.ile(2));
    else { const i = r.ile(y.length); y[i] = zmien(r, y[i], g + 1); }
    return y;
  }
  if (x && typeof x === 'object') {
    const k = Object.keys(x).filter((q) => q !== 'id'), t = r.ile(6);
    if (t === 0 || !k.length) return { ...x, [r.z(['barwa', 'nowe', 'moc', 'y'])]: drzewo(r, g + 1) };
    const q = r.z(k); if (t === 1 && g) { const y = { ...x }; delete y[q]; return y; }
    return { ...x, [q]: zmien(r, x[q], g + 1) };
  }
  return atom(r);
}
const ILE = (n) => +process.env.PRACA_LOSOWYCH || n; // PRACA_LOSOWYCH=50000 przedłuża losowe sesje
const kilka = (r, x, n) => { for (let i = 0; i < n; i++) x = zmien(r, x); return x; };
const js = JSON.stringify, lista = Array.isArray;

test('PZ1. różnica i zastosowanie: z każdego stanu da się dojść do każdego innego, a z powrotem co do bajta (z kolejnością kluczy)', () => {
  for (let z = 1; z <= ILE(4000); z++) {
    const r = los(z), a = korzen(r), b = r.ile(8) ? kilka(r, a, 1 + r.ile(5)) : korzen(r), przed = js(a), l = roznica(a, b);
    const c = zastosuj(a, l);
    assert.ok(rowne(c, b), `ziarno ${z}: naprzód\n${js(a)}\n${js(b)}\n${js(l)}\n${js(c)}`);
    assert.ok(rowne(zastosuj(c, odwroc(l)), a), `ziarno ${z}: z powrotem\n${js(a)}\n${js(b)}\n${js(l)}\n${js(odwroc(l))}`);
    assert.equal(js(a), przed, 'stan wyjściowy jest nietknięty');
    if (rowne(a, b)) assert.deepEqual(l, []);
  }
});

test('PZ2. dwie ręce naraz: gdy nie ma sporu, obie kolejności dają to samo i nic nie ginie', () => {
  let zgodne = 0, sporne = 0;
  for (let z = 1; z <= ILE(6000); z++) {
    const r = los(z * 7919), a = korzen(r), moje = kilka(r, a, 1 + r.ile(3)), jego = kilka(r, a, 1 + r.ile(3));
    const x = roznica(a, moje), y = roznica(a, jego), py = przenies(y, x), px = przenies(x, y);
    assert.equal(!!py.sporne.length, !!px.sporne.length, `ziarno ${z}: spór widać z obu stron\n${js(x)}\n${js(y)}`);
    if (py.sporne.length) { sporne++; zastosuj(moje, py.latka); continue; } // część bezsporna i tak wchodzi bez wywrotki
    zgodne++;
    const w1 = zastosuj(moje, py.latka), w2 = zastosuj(jego, px.latka);
    const bezMiejsca = (l, k) => l.some((o) => 'i' in o && k.some((q) => 'i' in q && js(q.s) === js(o.s) && q.i === o.i)); // oboje wstawili w to samo miejsce: kolejność bywa różna, treść nie
    if (!bezMiejsca(x, y)) assert.ok(rowne(w1, w2), `ziarno ${z}\nbaza ${js(a)}\nja ${js(x)}\non ${js(y)}\n${js(w1)}\n${js(w2)}`);
  }
  assert.ok(zgodne > 2500 && sporne > 300, `próba sprawdza oba przypadki: zgodne ${zgodne}, sporne ${sporne}`);
});

test('PZ3. latarnia Astry: cofam grunt spod latarni postawionej obok, a ona zostaje; na tym samym polu to spór, nie zgadywanie', () => {
  const lad = { kolumny: ['pzzzt', 'pzzzt', 'pzzzt'] }, piasek = { kolumny: ['pzzzt', 'pzzzp', 'pzzzt'] };
  const krok = roznica(lad, piasek), cofniecie = odwroc(krok);
  const obok = { kolumny: ['pzzzt', 'pzzzp', 'pzzzto'] }, p = przenies(cofniecie, roznica(piasek, obok));
  assert.deepEqual([p.sporne.length, zastosuj(obok, p.latka)], [0, { kolumny: ['pzzzt', 'pzzzt', 'pzzzto'] }]);
  const na = { kolumny: ['pzzzt', 'pzzzpo', 'pzzzt'] };
  assert.equal(przenies(cofniecie, roznica(piasek, na)).sporne.length, 1);
});

test('PZ4. zmiana jest mała: jeden klocek w mapie 784 pól to jedna zmiana, wstawiona klatka to jedno cięcie, a rzecz z id zmienia się w miejscu', () => {
  const m = { kolumny: Array.from({ length: 784 }, (_, i) => (i % 3 ? 'pzzt' : 'pzw')) }, n = { kolumny: m.kolumny.slice() }; n.kolumny[411] += 'o';
  assert.deepEqual(roznica(m, n), [{ s: ['kolumny', 411], b: 'pzw', j: 'pzwo' }]);
  const k = { klatki: [1, 2, 3, 4, 5] };
  assert.deepEqual(roznica(k, { klatki: [1, 2, 9, 3, 4, 5] }), [{ s: ['klatki'], i: 2, u: [], w: [9] }]);
  const o = { klocki: [{ id: 'a', x: 1 }, { id: 'b', x: 2 }, { id: 'c', x: 3 }] };
  assert.deepEqual(roznica(o, { klocki: [{ id: 'b', x: 7 }, { id: 'c', x: 3 }] }), [{ s: ['klocki'], i: 0, u: [{ id: 'a', x: 1 }], w: [] }, { s: ['klocki', 1, 'x'], b: 2, j: 7 }]);
});

test('PZ5. adres części przeżywa przesunięcie: #id znajduje ten sam klocek, gdy przed nim coś doszło', () => {
  const o = { klocki: [{ id: 'a', barwa: '#111' }, { id: 'b', barwa: '#222' }] }, a = adres(o, ['klocki', 1, 'barwa']);
  assert.deepEqual(a, ['klocki', '#b', 'barwa']);
  const p = { klocki: [{ id: 'z', barwa: '#000' }, ...o.klocki] };
  assert.deepEqual(znajdz(p, a), { s: ['klocki', 2, 'barwa'], wartosc: '#222' });
  assert.equal(znajdz({ klocki: [] }, a), null);
});

test('PZ6. duża praca: 100 tysięcy części różni się i cofa szybciej, niż oko zauważy', () => {
  const a = { pola: Array.from({ length: 100000 }, (_, i) => i % 7) }, b = { pola: a.pola.slice() }; for (let i = 40000; i < 40300; i++) b.pola[i] = 9;
  const t0 = performance.now(), l = roznica(a, b), c = zastosuj(b, odwroc(l)), ms = performance.now() - t0;
  assert.ok(rowne(c, a)); assert.ok(l.length <= 300); assert.ok(ms < 400, ms + ' ms');
});

/* łańcuch kroków musi się zgadzać ze stanem po każdej czynności, inaczej kolejne cofnięcie psuje pracę */
function calosc(baza, d, z) {
  const { kroki, cofniete, stan } = d.zapis();
  assert.ok(rowne(kroki.reduce((s, k) => zastosuj(s, k.latka), baza), stan), `ziarno ${z}: początek + kroki = stan`);
  cofniete.slice().reverse().reduce((s, k) => zastosuj(s, k.latka), stan); // każdy cofnięty krok dalej pasuje
}

test('PD1. cofnij wszystko, ponów wszystko: praca wraca co do bajta, choć dwie osoby budowały na zmianę', () => {
  for (let z = 1; z <= ILE(1500); z++) {
    const r = los(z * 31), baza = korzen(r), d = dokument({ stan: baza });
    for (let i = 0, n = 1 + r.ile(9); i < n; i++) d.zmien({ nowy: zmien(r, d.stan), kto: r.z(['ja', 'Muse']) });
    const koniec = d.stan, ile = d.kroki.length;
    while (d.cofnij()) calosc(baza, d, z);
    assert.ok(rowne(d.stan, baza), 'ziarno ' + z); assert.equal(d.cofniete.length, ile);
    while (d.ponow()) calosc(baza, d, z);
    assert.ok(rowne(d.stan, koniec), 'ziarno ' + z);
  }
});

test('PD2. dowolna kolejność: cofanie ze środka, ponawianie, cudze zmiany i gesty; łańcuch zawsze zgadza się ze stanem', () => {
  let srodek = 0, spory = 0, razem = 0;
  for (let z = 1; z <= ILE(2500); z++) {
    const r = los(z * 104729), baza = korzen(r), d = dokument({ stan: baza });
    for (let i = 0; i < 14; i++) {
      const t = r.ile(10), k = d.kroki;
      if (t < 5 || !k.length) d.zmien({ nowy: zmien(r, d.stan), kto: r.z(['ja', 'ja', 'Muse']), ciag: r.ile(3) ? null : 'g' + r.ile(2) });
      else if (t < 7) { const x = d.cofnij({ nr: r.z(k).nr }); if (x.spor) spory++; else srodek++; }
      else if (t === 7) { const n = r.z(k).nr; const przed = d.stan, x = d.cofnij({ nr: n, razem: true }); razem++; assert.ok(!d.kroki.some((q) => q.nr === n) && rowne(x.latki.reduce((s, l) => zastosuj(s, l), przed), d.stan)); }
      else if (t === 8) d.ponow();
      else { const jej = kilka(r, baza, 1); d.przyjmij({ baza: d.stan, nowy: zmien(r, d.stan), kto: 'Muse' }); void jej; }
      calosc(baza, d, z);
    }
    const kopia = dokument(JSON.parse(JSON.stringify(d.zapis()))); // po odświeżeniu strony kroki dalej się cofają
    while (kopia.cofnij({ razem: true })) { /* do początku */ }
    assert.ok(rowne(kopia.stan, JSON.parse(JSON.stringify(baza))), 'ziarno ' + z + ': po odświeżeniu');
  }
  assert.ok(srodek > 1500 && spory > 300 && razem > 500, [srodek, spory, razem].join());
});

test('PD3. jeden gest to jeden krok, choć po drodze było sto zmian; gest, który wrócił do początku, nie zostawia kroku', () => {
  const d = dokument({ stan: { moc: 1, barwa: '#fff' } });
  for (let i = 2; i <= 100; i++) d.zmien({ nowy: { ...d.stan, moc: i }, ciag: 'g1', nazwa: 'moc' });
  d.zmien({ nowy: { ...d.stan, barwa: '#f00' }, ciag: 'g2', nazwa: 'barwa' });
  assert.deepEqual(d.kroki.map((k) => k.nazwa), ['moc', 'barwa']);
  d.cofnij(); d.cofnij(); assert.deepEqual(d.stan, { moc: 1, barwa: '#fff' });
  d.zmien({ nowy: { ...d.stan, moc: 5 }, ciag: 'g3' }); d.zmien({ nowy: { ...d.stan, moc: 1 }, ciag: 'g3' });
  assert.equal(d.kroki.length, 0);
});

test('PD4. agent zmienił swoją kopię, gdy ja dalej budowałem: wchodzi tylko to, co ruszył, jako jego krok, a cofnięcie go nie zabiera mojego', () => {
  const baza = { kolumny: ['pzt', 'pzt', 'pzt', 'pzt'], slonce: { barwa: '#fff', wys: 40 } }, d = dokument({ stan: baza });
  d.zmien({ nowy: { ...baza, kolumny: ['pzt', 'pzto', 'pzt', 'pzt'] }, nazwa: 'latarnia' });
  const jej = { kolumny: ['pzt', 'pzt', 'pzt', 'pzw'], slonce: { barwa: '#ff8800', wys: 40 } }, w = d.przyjmij({ baza, nowy: jej, kto: 'Muse', nazwa: 'zachód słońca' });
  assert.deepEqual(w.sporne, []);
  assert.deepEqual(d.stan, { kolumny: ['pzt', 'pzto', 'pzt', 'pzw'], slonce: { barwa: '#ff8800', wys: 40 } });
  d.cofnij({ kto: 'ja' }); assert.deepEqual(d.stan.kolumny, ['pzt', 'pzt', 'pzt', 'pzw'], 'moje Ctrl+Z cofa moje, nie jej');
  d.ponow(); d.cofnij({ nr: d.kroki.find((k) => k.kto === 'Muse').nr }); assert.deepEqual(d.stan, { ...baza, kolumny: ['pzt', 'pzto', 'pzt', 'pzt'] });
  // oboje w to samo miejsce: zostaje moje, a spór ma adres
  const s = dokument({ stan: { a: 1, b: 1 } }); s.zmien({ nowy: { a: 2, b: 1 } });
  const q = s.przyjmij({ baza: { a: 1, b: 1 }, nowy: { a: 3, b: 5 }, kto: 'Muse' }); assert.deepEqual([s.stan, q.sporne.map((o) => o.s)], [{ a: 2, b: 5 }, [['a']]]);
});

test('PZ7. ręka wygrywa z maszyną: jej zmiana wchodzi na każdy stan, który maszyna zostawiła, i nie robi drugiej rzeczy z tym samym id', () => {
  for (let z = 1; z <= ILE(6000); z++) {
    const r = los(z * 15013), a = korzen(r), moje = kilka(r, a, 1 + r.ile(3)), jej = r.ile(9) ? kilka(r, a, 1 + r.ile(4)) : korzen(r), x = roznica(a, moje), y = roznica(a, jej);
    const w = przemoz(x, y, jej), s = zastosuj(jej, w); assert.ok(rowne(zastosuj(s, odwroc(w)), jej), 'ziarno ' + z + ': da się cofnąć');
    for (const o of x) if (o.s.length === 1 && 'j' in o) assert.ok(rowne(s[o.s[0]], o.j), 'ziarno ' + z + ': stoi to, co ręka ustawiła'); // na wierzchu pracy miejsce jest zawsze
    if (s.klocki && jej.klocki) { const id = s.klocki.filter((e) => e && e.id).map((e) => e.id), byly = jej.klocki.filter((e) => e && e.id).map((e) => e.id); if (new Set(byly).size === byly.length) assert.equal(new Set(id).size, id.length, 'ziarno ' + z); }
  }
  // drzewo urosło, zanim ręka je cofnęła; liczbę ruszył zegar; listę podmieniono całą
  const las = { d: [{ id: 'a', w: 1 }], n: 0 }, po = { d: [{ id: 'a', w: 1 }, { id: 'b', w: 0 }], n: 5 }, cof = odwroc(roznica(las, po));
  const uroslo = { d: [{ id: 'a', w: 9 }, { id: 'b', w: 8 }], n: 7 }; assert.deepEqual(zastosuj(uroslo, przemoz(cof, roznica(po, uroslo), uroslo)), { d: [{ id: 'a', w: 9 }], n: 0 });
  const inna = { d: [{ id: 'x' }, { id: 'b', w: 3 }, { id: 'a', w: 2 }], n: 5 }; assert.deepEqual(zastosuj(inna, przemoz(cof, [{ s: ['d'], b: po.d, j: inna.d }], inna)).d.map((e) => e.id), ['x', 'a']);
});

test('PD5. maszyna nie robi kroków: jedno Ctrl+Z cofa ostatni ruch ręki, nic nie pyta o tyknięcie, a cofnięte czeka, ile trzeba', () => {
  let ponowionych = 0;
  for (let z = 1; z <= ILE(2500); z++) {
    const r = los(z * 6007), baza = korzen(r), d = dokument({ stan: baza }); let ostatni = 0;
    for (let i = 0; i < 16; i++) {
      const t = r.ile(12), ile = d.kroki.length, czeka = d.cofniete.length;
      if (t < 5) { d.zmien({ nowy: kilka(r, d.stan, 1 + r.ile(3)), samo: true }); assert.ok(d.kroki.length <= ile, 'ziarno ' + z); assert.equal(d.cofniete.length, czeka, `ziarno ${z}: tyknięcie nie zabiera cofniętych`); }
      else if (t < 9) d.zmien({ nowy: kilka(r, d.stan, 1), ciag: 'g' + (r.ile(3) ? ostatni : ++ostatni), po: !r.ile(4) });
      else if (t < 11) { const przed = d.stan, w = d.cofnij(); if (w) { assert.ok(!w.spor, `ziarno ${z}: maszyna nie robi sporu`); assert.ok(rowne(w.latki.reduce((s, l) => zastosuj(s, l), przed), d.stan), `ziarno ${z}: łatki mówią to samo co stan`); } }
      else { const przed = d.stan, w = d.ponow(); if (w) { ponowionych++; assert.ok(rowne(w.latki.reduce((s, l) => zastosuj(s, l), przed), d.stan)); } }
      const zap = d.zapis(); for (let q = 1; q < zap.kroki.length; q++) assert.ok(!(zap.kroki[q].m && zap.kroki[q - 1].m), 'jedna warstwa między krokami'); assert.ok(!zap.kroki.length || !zap.kroki[0].m);
    }
    const kopia = dokument(JSON.parse(JSON.stringify(d.zapis()))), n = kopia.kroki.length; for (let i = 0; i < n; i++) assert.ok(kopia.cofnij().krok); assert.equal(kopia.cofnij(), null); assert.equal(kopia.zapis().kroki.length, 0, 'ziarno ' + z);
    kopia.zmien({ nowy: zmien(r, kopia.stan), samo: true }); while (kopia.ponow()); // po godzinie tykania wszystko, co ma jeszcze miejsce, wraca
  }
  assert.ok(ponowionych > ILE(2500) / 4, ponowionych);
  const s = dokument({ stan: { moc: 0, czas: 0, klocki: [] } }), tyk = () => s.zmien({ nowy: { ...s.stan, czas: s.stan.czas + 1 }, samo: true });
  for (let i = 1; i <= 20; i++) { s.zmien({ nowy: { ...s.stan, moc: i }, ciag: 'g1' }); tyk(); } assert.equal(s.kroki.length, 1); s.cofnij(); assert.deepEqual(s.stan, { moc: 0, czas: 20, klocki: [] });
  s.ponow(); for (const id of ['dom', 'wieża', 'most']) { s.zmien({ nowy: { ...s.stan, klocki: [...s.stan.klocki, { id }] }, ciag: id }); tyk(); }
  while (s.cofnij()) tyk(); for (let i = 0; i < 9; i++) tyk(); assert.deepEqual([s.stan.klocki, s.stan.moc], [[], 0]); while (s.ponow()) tyk(); assert.deepEqual([s.stan.klocki.map((k) => k.id), s.stan.moc], [['dom', 'wieża', 'most'], 20]);
});

test('PD7. skutek gestu, który przyszedł po nim, należy do gestu: rozpęd wchodzi w ten sam krok, wynik liczony w tle robi własny, a echo cofniętego nic nie kasuje', () => {
  const d = dokument({ stan: { x: 0, teren: 'płaski' } }); for (let i = 1; i <= 5; i++) d.zmien({ nowy: { ...d.stan, x: i }, ciag: 'g1' }); for (let i = 6; i <= 30; i++) d.zmien({ nowy: { ...d.stan, x: i }, ciag: 'g1', po: true });
  assert.equal(d.kroki.length, 1); d.zmien({ nowy: { ...d.stan, teren: 'góry' }, ciag: 'g2', po: true, nazwa: 'Teren' }); assert.deepEqual(d.kroki.map((k) => k.nazwa).pop(), 'Teren');
  d.cofnij(); d.cofnij(); assert.deepEqual(d.stan, { x: 0, teren: 'płaski' }); d.zmien({ nowy: { ...d.stan, x: 1 }, ciag: 'g1', po: true }); assert.equal(d.cofniete.length, 2); d.ponow(); assert.equal(d.stan.x, 30);
  // krok może nieść coś obok stanu (połączenie): cofnięcie i ponowienie oddają to razem z nim, także gdy stan się nie zmienił
  d.zmien({ latka: [], obok: { dodane: ['l1'] }, nazwa: 'Połączone' }); assert.deepEqual(d.cofnij().obok, [{ dodane: ['l1'] }]); d.zmien({ nowy: { ...d.stan, teren: 'x' }, samo: true }); assert.deepEqual(d.ponow().obok, [{ dodane: ['l1'] }]);
});

test('PD6. ciężkie kroki nie zajmą całej pamięci: najstarsze odchodzą po wadze i po liczbie, ostatni zostaje zawsze, a cofanie dalej się zgadza', () => {
  const d = dokument({ stan: { obraz: '', n: 0 } }), obraz = (i) => String.fromCharCode(97 + i % 26).repeat(3e6);
  for (let i = 1; i <= 12; i++) d.zmien({ nowy: { ...d.stan, obraz: obraz(i) } });
  assert.ok(d.kroki.length >= 3 && d.kroki.length <= 6, 'kroków: ' + d.kroki.length); const ile = d.kroki.length;
  for (let i = 0; i < ile; i++) assert.ok(d.cofnij()); assert.equal(d.cofnij(), null); assert.equal(d.stan.obraz, obraz(12 - ile));
  for (let i = 0; i < ile; i++) d.ponow(); assert.equal(d.stan.obraz, obraz(12));
  const e = dokument({ stan: { n: 0 } }); for (let i = 1; i <= 1000; i++) e.zmien({ nowy: { n: i } }); assert.equal(e.kroki.length, 400); while (e.cofnij()); assert.equal(e.stan.n, 600);
  const o = dokument({ stan: { obraz: '' } }); o.zmien({ nowy: { obraz: 'x'.repeat(4e7) } }); o.zmien({ nowy: { obraz: 'y'.repeat(4e7) } }); assert.equal(o.kroki.length, 1, 'jeden krok cięższy niż granica zostaje'); o.cofnij(); assert.equal(o.stan.obraz[0], 'x');
});

test('PD8. dwie karty na jednej pracy: zapis jednej jest podłożem, a to, co ręka zrobiła w drugiej, stoi na nim w całości i dalej się cofa', () => {
  for (let z = 1; z <= ILE(2000); z++) {
    const r = los(z * 8191), baza = korzen(r); let A = dokument({ stan: baza }), B = dokument({ stan: baza }), dysk = A.zapis(), zn = { A: A.znak(), B: B.znak() };
    for (let i = 0; i < 12; i++) {
      const ja = r.ile(2) ? 'A' : 'B', d = ja === 'A' ? A : B, t = r.ile(8), id = 'n' + z + '-' + i; let moj = null;
      if (t < 3) { moj = id; d.zmien({ nowy: { ...d.stan, klocki: [...(d.stan.klocki || []), { id }] }, ciag: ja + i }); }
      else if (t < 5) d.zmien({ nowy: { ...d.stan, moc: (d.stan.moc || 0) + 1 }, samo: true });
      else if (t < 7) d.zmien({ nowy: zmien(r, d.stan), ciag: ja + i, kto: 'ja' });
      else d.cofnij();
      // zapis z łączeniem, jak robi to strona: najpierw to, co leży na dysku
      const n = d.scal(JSON.parse(js(dysk)), zn[ja]), q = n.zapis(), pocz = q.kroki.reduceRight((s, k) => zastosuj(s, odwroc(k.latka)), q.stan); calosc(pocz, n, z);
      if (moj && lista(n.stan.klocki)) assert.ok(n.stan.klocki.some((k) => k.id === moj), 'ziarno ' + z + ': ' + moj); dysk = n.zapis(); zn[ja] = n.znak(); if (ja === 'A') A = n; else B = n;
    }
    B = B.scal(JSON.parse(js(dysk)), zn.B); A = A.scal(JSON.parse(js(dysk)), zn.A); while (A.cofnij({ razem: true })); assert.equal(A.kroki.length, 0);
  }
  // pociągnięcie, w którego trakcie druga karta zapisuje swoje tyknięcia, zostaje jednym krokiem
  let C = dokument({ stan: { moc: 0, czas: 0 } }), D = dokument({ stan: { moc: 0, czas: 0 } }), dysk = C.zapis(), zC = C.znak(), zD = D.znak();
  for (let i = 1; i <= 30; i++) { C.zmien({ nowy: { ...C.stan, moc: i }, ciag: 'g' }); if (i % 2) { D.zmien({ nowy: { ...D.stan, czas: D.stan.czas + 1 }, samo: true }); D = D.scal(dysk, zD); dysk = D.zapis(); zD = D.znak(); } if (i % 3 === 0) { C = C.scal(dysk, zC); dysk = C.zapis(); zC = C.znak(); } }
  C = C.scal(dysk, zC); assert.deepEqual([C.kroki.length, C.stan], [1, { moc: 30, czas: 15 }]); C.cofnij(); assert.deepEqual(C.stan, { moc: 0, czas: 15 });
});

test('PZ8. szkic znaczy to samo co pełna kopia, dawnego stanu nie rusza, a czego funkcja nie dotknęła, zostaje tym samym obiektem', () => {
  const zam = (x) => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); for (const k in x) zam(x[k]); } return x; }; let n = 0, te = 0, wszystkich = 0;
  const rzecz = (r) => ({ id: 'k' + ++n, x: r.ile(9), w: { a: r.ile(5), l: [1, 2, { q: r.ile(4) }] }, t: [r.ile(3)] }), stan0 = (r) => zam({ l: Array.from({ length: 2 + r.ile(6) }, () => rzecz(r)), m: { a: rzecz(r), b: [3, 1, 2], c: null }, t: r.ile(9), kosz: [] });
  const co = [ // tak pisze się narzędzia
    (s) => { s.t++; }, (s, r) => { s.l[r.ile(s.l.length)].x = r.ile(99); }, (s, r) => { s.l.push({ id: 'n' + r.ile(1e6), w: { l: [] } }); }, (s, r) => { s.l.splice(r.ile(s.l.length + 1), r.ile(3)); }, (s, r) => { s.l.splice(r.ile(s.l.length + 1), r.ile(2), { id: 'q', w: s.m.a }); }, (s) => { s.l.reverse(); },
    (s) => { s.l.sort((a, b) => (a.x || 0) - (b.x || 0)); }, (s) => { s.l = s.l.filter((e) => (e.x || 0) % 2); }, (s) => { s.l = s.l.map((e) => ({ ...e, x: (e.x || 0) + 1 })); }, (s) => { const e = s.l.pop(); s.kosz.push(e); e.x = 7; e.w.nowe = 1; }, (s) => { const e = s.l.shift(); e.x = 5; s.m.a = e; },
    (s) => { delete s.m.c; s.m.d = { z: s.l.slice(0, 2) }; s.l[0].x = 42; }, (s, r) => { for (const e of s.l) e.w.l.push(r.ile(4)); }, (s) => { Object.assign(s.m, { b: [...s.m.b, 9], a: { ...s.m.a, x: 1 } }); }, (s) => { s.l.forEach((e, i) => { if (i % 2) e.x = i; }); }, (s) => { const e = s.l.find((q) => q.x > 3); e.t = [e.x]; }, (s) => { s.m.b.length = 1; },
    (s) => { s.kosz = JSON.parse(JSON.stringify(s.l)); }, (s) => { const [a, ...b] = s.l; s.l = b; s.m.a = a; }, (s) => { s.l.unshift(s.l[s.l.length - 1]); }, (s) => { if ('b' in s.m) s.m.ile = Object.keys(s.m).length; }, (s) => { s.m = { ...s.m, w: { ...s.m } }; }, (s) => { for (const [k, v] of Object.entries(s.m)) if (Array.isArray(v)) s.m[k] = v.concat([0]); },
    (s) => { s.l.fill(0, 1, 2); }, (s) => { s.l.copyWithin(0, 1); }, (s) => { [s.l[0], s.l[1]] = [s.l[1], s.l[0]]; }, (s) => { s.l.at(-1).w = s.l.at(0).w; s.l.at(0).w.a = 77; }, (s) => { const e = s.l[0]; s.kosz.push(e, e); e.x = -1; },
  ];
  for (let z = 1; z <= ILE(8000); z++) {
    const s = stan0(los(z)), przed = js(s), f = (q, r) => { for (let i = 0; i <= z % 4; i++) { const g = r.z(co); try { g(q, r); } catch (e) { q.blad = e.constructor.name; } } }, kopia = structuredClone(s); f(kopia, los(z * 7));
    const w = szkic(s, (q) => f(q, los(z * 7))); assert.equal(js(w.nowy), js(kopia), 'ziarno ' + z); assert.equal(js(s), przed, 'ziarno ' + z + ': dawny stan stoi'); assert.ok(rowne(zastosuj(s, roznica(s, w.nowy)), kopia)); for (const e of s.l) { wszystkich++; if (lista(w.nowy.l) && w.nowy.l.includes(e)) te++; }
  }
  assert.ok(te / wszystkich > 0.5, te / wszystkich); const s = zam({ a: { x: 1 }, b: { y: 1 } }); assert.equal(szkic(s, (q) => { q.a.x; q.a.x = 1; }).nowy, s, 'bez zmiany to ten sam stan'); assert.equal(szkic(s, (q) => { q.a.x = 2; }).nowy.b, s.b);
  assert.deepEqual([szkic(s, (q) => ({ ...q, c: 1 })).oddane, szkic(s, (q) => q.a).oddane, szkic(s, (q) => q).ten], [{ a: { x: 1 }, b: { y: 1 }, c: 1 }, undefined, true]);
});

test('PZ9. dwie ręce przestawiają te same rzeczy: każda stoi najwyżej raz, spór widać z obu stron, a gdy ręka ma wygrać, wygrywa cała', () => {
  let n = 0, zgodne = 0, sporne = 0; const ids = (s) => s.l.map((e) => e.id), raz = (s) => new Set(ids(s)).size === s.l.length;
  const ruch = (r, s) => { s = structuredClone(s); const l = s.l, t = r.ile(6), i = r.ile(l.length || 1); if (t === 0 || !l.length) l.splice(r.ile(l.length + 1), 0, { id: 'n' + ++n, x: 0 }); else if (t === 1) l.splice(i, 1 + r.ile(2)); else if (t < 4) { const [e] = l.splice(i, 1); l.splice(r.ile(l.length + 1), 0, e); } else if (t === 4) l[i].x = r.ile(50); else { const e = l.splice(i, 2); l.splice(r.ile(l.length + 1), 0, ...e); } return s; };
  for (let z = 1; z <= ILE(12000); z++) {
    const r = los(z), a = { l: Array.from({ length: 2 + r.ile(5) }, (_, i) => ({ id: 'abcdefg'[i], x: 0 })) }, k = (s, m) => { for (let i = 0; i < m; i++) s = ruch(r, s); return s; }, moje = k(a, 1 + r.ile(3)), jego = k(a, 1 + r.ile(3)), x = roznica(a, moje), y = roznica(a, jego), gdzie = `ziarno ${z}: ${ids(a).join('')} ja ${ids(moje).join(' ')} on ${ids(jego).join(' ')}`;
    const py = przenies(y, x), px = przenies(x, y, 'przed'), w1 = zastosuj(moje, py.latka), w2 = zastosuj(jego, px.latka); assert.ok(raz(w1) && raz(w2), gdzie); assert.equal(!!py.sporne.length, !!px.sporne.length, gdzie); if (py.sporne.length) sporne++; else { zgodne++; assert.ok(rowne(w1, w2), gdzie); }
    const m = zastosuj(jego, przemoz(x, y, jego)); assert.ok(raz(m), gdzie); const A = ids(a), M = ids(moje), J = ids(jego), W = ids(m);
    for (const e of M) if (!A.includes(e)) assert.ok(W.includes(e), 'moje dołożone stoi; ' + gdzie); for (const e of A) if (!M.includes(e)) assert.ok(!W.includes(e), 'moje zabrane nie wraca; ' + gdzie); for (const e of J) if (M.includes(e) || !A.includes(e)) assert.ok(W.includes(e), 'jego zostaje; ' + gdzie);
  }
  assert.ok(zgodne > sporne / 2 && sporne > ILE(12000) / 10, `próba sprawdza oba przypadki: ${zgodne}, ${sporne}`);
});

test('PZ10. cudza wersja: rzecz, którą mamy już obaj, stoi raz i jest moja, a spór o jedną zabraną nie zatrzymuje tej, która stanęła obok', () => {
  const l = (...k) => ({ l: k.map((id) => (typeof id === 'string' ? { id, x: 0 } : id)) }), d = dokument({ stan: l('a', 'b') }); d.zmien({ nowy: l('a', 'b', 'c'), kto: 'ja' }); d.zmien({ nowy: l({ id: 'a', x: 5 }, 'b', 'c'), kto: 'ja' });
  // agent czytał już wersję z „c”, a nazwał dawniejszą; „a” zabrał, a w jego miejscu postawił „n”
  const r = d.przyjmij({ baza: l('a', 'b'), nowy: l('n', 'b', 'c', 'm'), kto: 'Muse', nazwa: 'nowe' }); assert.deepEqual([d.stan.l.map((e) => e.id + e.x), r.sporne.length, d.kroki.at(-1).nazwa], [['n0', 'a5', 'b0', 'c0', 'm0'], 1, 'nowe']); d.cofnij({ nr: d.kroki.at(-1).nr }); assert.deepEqual(d.stan.l.map((e) => e.id + e.x), ['a5', 'b0', 'c0']);
  const e = dokument({ stan: l('a', 'b', 'c') }); e.zmien({ nowy: l('b', 'a', 'c'), kto: 'ja' }); assert.equal(e.przyjmij({ baza: l('a', 'b', 'c'), nowy: l('b', 'c', 'a', 'n'), kto: 'Muse' }).sporne.length > 0, true); assert.deepEqual(e.stan.l.map((q) => q.id), ['b', 'a', 'c', 'n'], 'spór o przestawione „a” zostawia moje, a „n”, które stało tuż za nim, wchodzi');
  const f = dokument({ stan: { l: [{ id: 'a', wiek: 1 }, { id: 'b', wiek: 1 }], godzina: 8, barwa: 'x' } }), baza = f.stan; f.zmien({ nowy: { l: [{ id: 'a', wiek: 9 }, { id: 'b', wiek: 9 }], godzina: 17, barwa: 'x' }, samo: true }); f.zmien({ nowy: { ...f.stan, barwa: 'moja' }, kto: 'ja' });
  const idzieSamo = (o) => ['l.*.wiek', 'godzina'].includes(o.s.map((k) => (typeof k === 'number' ? '*' : k)).join('.')), w = f.przyjmij({ baza, nowy: { l: [{ id: 'b', wiek: 1 }], godzina: 22, barwa: 'jego' }, kto: 'Muse', idzieSamo });
  assert.deepEqual([f.stan, w.sporne.length], [{ l: [{ id: 'b', wiek: 9 }], godzina: 22, barwa: 'moja' }, 1], 'agent wygrywa z zegarem, a z moją ręką nie');
});

test('PD9. kto robi najwięcej, ten traci najstarsze kroki: trzysta ruchów mieszkańca nie zabiera nikomu cofania jego własnej budowy', () => {
  const G = { krokow: 20, waga: 1e6 }, d = dokument({ stan: { wieza: 0, plot: 0 }, granice: G }), po = (kto, latka, nazwa) => d.zmien({ latka, kto, nazwa, ciag: null });
  po('ja', [{ s: ['wieza'], b: 0, j: 5 }], 'wieża'); for (let i = 0; i < 150; i++) po('fable', [{ s: ['x' + i], j: i }], 'klocek ' + i); po('ja', [{ s: ['plot'], b: 0, j: 7 }], 'płot'); for (let i = 150; i < 320; i++) po('fable', [{ s: ['x' + i], j: i }], 'klocek ' + i);
  assert.ok(d.kroki.length >= 20 && d.kroki.length <= 22, String(d.kroki.length)); assert.deepEqual(d.kroki.filter((k) => k.kto === 'ja').map((k) => k.nazwa), ['wieża', 'płot']); assert.equal(Object.keys(d.stan).length, 322, 'z pracy nic nie ubyło');
  assert.equal(d.kroki.at(-1).nazwa, 'klocek 319'); assert.equal(d.cofnij({ kto: 'ja' }).krok.nazwa, 'płot'); assert.equal(d.cofnij({ kto: 'ja' }).krok.nazwa, 'wieża'); assert.deepEqual([d.stan.wieza, d.stan.plot, d.stan.x0, d.stan.x319], [0, 0, 0, 319]); d.ponow(); d.ponow(); assert.deepEqual([d.stan.wieza, d.stan.plot], [5, 7]);
  const e = dokument({ stan: { n: 0 }, granice: G }); for (let i = 1; i <= 90; i++) e.zmien({ latka: [{ s: ['n'], b: i - 1, j: i }], kto: 'ja' }); assert.equal(e.kroki.length, 20, 'sam jeden: co do sztuki'); while (e.cofnij()); assert.equal(e.stan.n, 70);
});

test('PD10. losowo: kilku naraz ponad granicę kroków; łańcuch zgadza się ze stanem, nikt nie traci kroku, gdy ktoś inny ma ich więcej, a wszystko, co na liście, da się cofnąć i ponowić', () => {
  for (let z = 1; z <= ILE(600); z++) {
    const r = los(z * 6271), KR = 4 + r.ile(20), d = dokument({ stan: korzen(r), granice: { krokow: KR, waga: 1e7 } }), ludzie = ['ja', 'fable', 'neon', 'gość:Ola'].slice(0, 2 + r.ile(3));
    for (let i = 0; i < 90; i++) {
      const kto = r.ile(3) ? ludzie[ludzie.length - 1] : r.z(ludzie), przed = d.kroki, t = r.ile(12), ciag = r.ile(3) ? null : 'g' + r.ile(4);
      if (t < 9) d.zmien({ nowy: zmien(r, d.stan), kto, ciag, nazwa: 'k' + i }); else if (t < 11) d.zmien({ nowy: zmien(r, d.stan), samo: true }); else d.cofnij({ kto });
      const ile = (l, k) => l.filter((x) => x.kto === k).length, teraz = new Set(d.kroki.map((k) => k.nr));
      if (t < 9 && ciag === null && przed.length >= KR) for (const k of ludzie) { const ubylo = przed.filter((x) => x.kto === k && !teraz.has(x.nr)).length; if (ubylo) assert.ok(ile(przed, k) + 1 >= Math.max(...ludzie.map((q) => ile(d.kroki, q))), `ziarno ${z}: ${k} stracił krok, choć ktoś ma ich więcej`); }
      assert.ok(d.kroki.length <= KR + Math.floor(KR / 10) + 1, `ziarno ${z}: ${d.kroki.length} kroków przy granicy ${KR}`);
      const q = d.zapis(); let s = q.stan; for (const k of [...q.kroki].reverse()) s = zastosuj(s, odwroc(k.latka)); for (const k of q.kroki) s = zastosuj(s, k.latka); assert.ok(rowne(s, q.stan), 'ziarno ' + z + ': łańcuch'); assert.ok(!q.kroki.length || !q.kroki[0].m); for (let j = 1; j < q.kroki.length; j++) assert.ok(!(q.kroki[j].m && q.kroki[j - 1].m));
    }
    const koniec = d.stan, n = d.kroki.length, dawniej = d.cofniete.length; while (d.kroki.length) assert.ok(d.cofnij({ razem: true })); while (d.cofniete.length > dawniej) d.ponow(); assert.ok(rowne(d.stan, koniec), `ziarno ${z}: ${n} kroków w tył i w przód`);
  }
});

test('PZ11. polecenie poznaje się po opisie części: tylko pole rzeczy z listy i tylko wtedy, gdy cała zmiana to polecenia', () => {
  const stan = { kolumny: { '5,5': 'pt' }, mieszkancy: [{ id: 'fable', cel: { x: 1 } }, { id: 'neon' }, { nazwa: 'bez id' }] }, o = { edytor: { 'mieszkancy.nazwa': { nazwa: 'Imię' } }, gra: { 'mieszkancy.cel': { nazwa: 'Dokąd', polecenie: true }, 'mieszkancy.mowi': { polecenie: true } }, zla: { kolumny: { polecenie: true }, 'slonce.moc': { polecenie: true }, mieszkancy: { polecenie: true } } }, z = (...s) => polecenieZ(stan, s.map((x) => ({ s: x, j: 1 })), ...Object.values(o));
  assert.deepEqual([z(['mieszkancy', 0, 'cel']), z(['mieszkancy', 0, 'cel', 'x']), z(['mieszkancy', 1, 'mowi'], ['mieszkancy', 0, 'cel']), z(['mieszkancy', 2, 'cel'])], ['p:mieszkancy/:fable/cel', 'p:mieszkancy/:fable/cel', 'p:mieszkancy/:fable/cel|mieszkancy/:neon/mowi', 'p:mieszkancy/2/cel']);
  assert.deepEqual([z(['kolumny', '5,5']), z(['slonce', 'moc']), z(['mieszkancy', 0, 'nazwa']), z(['mieszkancy', 0, 'cel'], ['kolumny', '5,5']), z(['mieszkancy', 0]), z(['mieszkancy', 0, 'celownik']), z(), polecenieZ(stan, [{ s: ['mieszkancy'], i: 0, u: [], w: [{ id: 'x', cel: 1 }] }], ...Object.values(o)), polecenieZ(stan, [{ s: ['mieszkancy', 0, 'cel'], j: 1 }]), polecenieZ(null, [{ s: ['a'], j: 1 }], null, 'x', { a: null })], Array(10).fill(null), 'budowla, grupa i nowa postać nigdy nie są poleceniem, choćby opis tak mówił');
  const warstwa = { warstwy: [{ id: 'w1', kolumny: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i + ',0', 'ptccc'])), kto: 'a' }] }, oW = { x: { 'warstwy.kolumny': { polecenie: true }, 'warstwy.kto': { polecenie: true } } }; assert.deepEqual([polecenieZ(warstwa, [{ s: ['warstwy', 0, 'kolumny', '3,3'], j: 'pt' }], oW.x), polecenieZ(warstwa, [{ s: ['warstwy', 0, 'kto'], j: 'b' }], oW.x), polecenieZ(warstwa, [{ s: ['warstwy', 0, 'kto'], j: 'b'.repeat(500) }], oW.x)], [null, 'p:warstwy/:w1/kto', null], 'w czym się buduje, nie jest poleceniem');
});

test('PZ12. na wieży stoi cudzy dach, którego krok odszedł już z historii: cofnięcie pyta, zamiast zdjąć go po cichu, a zegar dalej ustępuje', () => {
  const d = dokument({ stan: { kolumny: { '5,5': 'pt', '6,5': 'pt' }, owce: [{ id: 'a', x: 1 }], d: 0 } }), z = (nazwa, kto, f, o = {}) => { const n = JSON.parse(JSON.stringify(d.stan)); f(n); return d.zmien({ nowy: n, nazwa, kto, ...o }); };
  z('wieża', 'ja', (s) => { s.kolumny['5,5'] = 'ptcccc'; }); z('nowa owca', 'ja', (s) => { s.owce.push({ id: 'b', x: 2 }); }); z('moje pole', 'ja', (s) => { s.pole = 1; });
  z('dach', 'agent', (s) => { s.kolumny['5,5'] = 'ptccccss'; s.kolumny['6,5'] = 'ptkk'; }); z('', 'zegar', (s) => { s.owce[1].x = 9; }, { samo: true }); for (let i = 1; i <= 460; i++) z('dalej ' + i, 'agent', (s) => { s.d = i; });
  assert.deepEqual([d.kroki.some((k) => k.nazwa === 'dach'), d.kroki.some((k) => k.nazwa === 'wieża')], [false, true], 'dach odszedł z historii, wieża jest');
  const przed = JSON.stringify(d.stan), w = d.kroki.find((k) => k.nazwa === 'wieża').nr, r = d.cofnij({ nr: w }); assert.deepEqual([r.spor && [r.spor.nazwa, r.spor.kto], r.krok.nazwa, JSON.stringify(d.stan) === przed], [['dach', 'agent'], 'wieża', true]);
  const kopia = dokument(JSON.parse(JSON.stringify(d.zapis()))); assert.equal(kopia.cofnij({ nr: w }).spor.nazwa, 'dach', 'pamięta to także zapis');
  assert.equal(d.cofnij({ nr: d.kroki.find((k) => k.nazwa === 'nowa owca').nr }).spor, undefined, 'owca, którą ruszył tylko zegar, schodzi od razu'); assert.equal(d.stan.owce.length, 1); d.ponow(); assert.deepEqual(d.stan.owce[1], { id: 'b', x: 9 });
  assert.equal(d.cofnij({ nr: w, razem: true }).spor, undefined); assert.deepEqual([d.stan.kolumny['5,5'], d.stan.kolumny['6,5']], ['pt', 'ptkk']); d.ponow(); assert.equal(d.stan.kolumny['5,5'], 'ptccccss', 'ponowienie oddaje także dach');
  assert.equal(d.cofnij({ nr: d.kroki.find((k) => k.nazwa === 'moje pole').nr }).spor, undefined, 'co nie stoi na niczym, schodzi bez pytania');
});

// Hurt (24 XII 2026, Fable): wiele kluczy jednej grupy naraz idzie jednym przejściem. Wzorcem jest droga sprzed tego dnia, klucz po kluczu, przepisana tu
// słowo w słowo: wynik ma być ten sam co do bajta i co do kolejności kluczy, a odmowa ta sama.
const maS = (o, k) => Object.prototype.hasOwnProperty.call(o, k), listaS = Array.isArray, ciecieS = (o) => maS(o, 'i'), obiektS = (x) => Object.prototype.toString.call(x) === '[object Object]';
function wstawKluczStary(o, k, v, po) { if (maS(o, k)) { o[k] = v; return o; } if (po === undefined || (po !== null && !maS(o, po))) { o[k] = v; return o; } const w = {}; if (po === null) w[k] = v; for (const x of Object.keys(o)) { w[x] = o[x]; if (x === po) w[k] = v; } return w; }
function zastosujStary(x, l, g = 0) {
  if (!l.length) return x; const calosc = l.find((o) => o.s.length === g && !ciecieS(o)); if (calosc) return calosc.j;
  if (!listaS(x) && !obiektS(x)) throw new Error('łatka nie pasuje: brak miejsca ' + l[0].s.slice(0, g + 1).join('.'));
  let y = listaS(x) ? x.slice() : { ...x }; const wg = new Map(); for (const o of l) if (o.s.length > g) { const k = o.s[g]; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(o); }
  for (const [k, lk] of wg) {
    const cel = lk.find((o) => o.s.length === g + 1 && !ciecieS(o));
    if (!cel) { if (!maS(x, k)) throw new Error('łatka nie pasuje: brak miejsca ' + lk[0].s.slice(0, g + 1).join('.')); y[k] = zastosujStary(x[k], lk, g + 1); }
    else if (!maS(cel, 'j')) delete y[k]; else if (listaS(y)) y[Math.min(k, y.length)] = cel.j; else y = wstawKluczStary(y, k, cel.j, cel.po);
  }
  const c = l.filter((q) => q.s.length === g && ciecieS(q)); for (const o of c.slice().sort((p, q) => q.i - p.i || !!q.u.length - !!p.u.length || c.indexOf(q) - c.indexOf(p))) y.splice(o.i, o.u.length, ...o.w);
  return y;
}
test('PZ13. hurt: wiele kluczy jednej grupy naraz daje to samo co klucz po kluczu, z kolejnością kluczy i z tą samą odmową (6000 losowych łatek), a mapa z 36 tys. kolumn przyjmuje 2000 nowych w ułamku sekundy', () => {
  let ziarno = 20261224; const los = () => { ziarno = (ziarno + 0x6d2b79f5) >>> 0; let t = ziarno; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, z = (n) => Math.floor(los() * n), wybierz = (l) => l[z(l.length)];
  const nazwa = () => (los() < 0.004 ? String(z(40)) : los() < 0.5 ? `${z(60)},${z(60)}` : 'k' + z(400)), wartosc = (gl = 0) => (los() < 0.6 || gl > 1 ? (los() < 0.5 ? 'p' + z(99) : z(99)) : los() < 0.5 ? Object.fromEntries(Array.from({ length: z(30) }, () => [nazwa(), wartosc(gl + 1)])) : Array.from({ length: z(4) }, () => z(9)));
  let hurtem = 0, odmow = 0;
  for (let proba = 0; proba < 6000; proba++) {
    const x = Object.fromEntries(Array.from({ length: z(50) }, () => [nazwa(), wartosc()])), l = [], doszly = [], znikly = [];
    const ile = los() < 0.7 ? 16 + z(50) : z(16), grupy = Object.keys(x).filter((k) => obiektS(x[k]));
    for (let i = 0; i < ile; i++) {
      const r = los(), sa = Object.keys(x);
      if (r < 0.2 && sa.length) { const k = wybierz(sa); l.push({ s: [k], b: x[k], j: wartosc() }); }
      else if (r < 0.32 && sa.length) { const k = wybierz(sa); l.push({ s: [k], b: x[k] }); znikly.push(k); }
      else if (r < 0.5 && grupy.length) { const gk = wybierz(grupy), w = Object.keys(x[gk]), n = los() < 0.5 && w.length ? wybierz(w) : nazwa(); l.push(maS(x[gk], n) && los() < 0.3 ? { s: [gk, n], b: x[gk][n] } : { s: [gk, n], j: wartosc(1), ...(los() < 0.7 ? { po: w.length && los() < 0.8 ? wybierz(w) : null } : {}) }); }
      else if (r < 0.503) l.push({ s: [nazwa(), 'w', 'glab'], j: 1 }); // część, której nie ma: odmowa ma być ta sama
      else { const k = nazwa(), q = los(), po = q < 0.15 ? undefined : q < 0.25 ? null : q < 0.55 && sa.length ? wybierz(sa) : q < 0.8 && doszly.length ? wybierz(doszly) : q < 0.9 && znikly.length ? wybierz(znikly) : 'nie-ma-' + z(9); l.push({ s: [k], j: wartosc(), ...(po === undefined ? {} : { po }) }); doszly.push(k); }
    }
    let a, b, ea = null, eb = null; try { a = zastosujStary(x, l); } catch (e) { ea = e.message; } try { b = zastosuj(x, l); } catch (e) { eb = e.message; }
    assert.equal(eb, ea, `próba ${proba}: odmowa`); if (ea) { odmow++; continue; }
    assert.equal(JSON.stringify(b), JSON.stringify(a), `próba ${proba}: ${JSON.stringify(l).slice(0, 300)}`);
    if (new Set(l.map((o) => o.s[0])).size >= 16 && ![...Object.keys(x), ...l.map((o) => o.s[0])].some((k) => /^(0|[1-9]\d{0,9})$/.test(k))) hurtem++; // tyle łatek poszło nową drogą
  }
  assert.ok(hurtem > 2500 && odmow > 100 && odmow < 2000, `nową drogą ${hurtem}, odmów ${odmow}`);
  // mapa rośnie: 2000 nowych kolumn, każda za poprzednią
  const mapa = { kolumny: Object.fromEntries(Array.from({ length: 36000 }, (_, i) => [`${i % 200},${Math.floor(i / 200)}`, 'pt'])) }, nowa = { kolumny: { ...mapa.kolumny, ...Object.fromEntries(Array.from({ length: 2000 }, (_, i) => [`900,${i}`, 'ptc'])) } };
  const lat = roznica(mapa, nowa), t0 = performance.now(), po = zastosuj(mapa, lat), ms = performance.now() - t0;
  assert.equal(lat.length, 2000); assert.equal(JSON.stringify(po), JSON.stringify(nowa)); assert.ok(ms < 2500, `2000 nowych kolumn w mapie 36 tys.: ${ms.toFixed(0)} ms (przedtem ok. 23 000)`);
});
