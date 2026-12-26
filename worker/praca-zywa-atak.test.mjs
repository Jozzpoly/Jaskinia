// Żywa praca po ataku drugiej linii (22 XII 2026). Każdy test był wtedy znaleziskiem: tak gubiła się albo blokowała praca człowieka, gdy
// narzędzie żyje własnym czasem, gdy jedna wartość idzie za drugą i gdy tę samą pracę trzymają dwie karty. Stół: praca-zywa-stol.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { jaskinia, NARZEDZIE, reka, stan, swoja } from './praca-zywa-stol.mjs';
import { PRZYKLAD } from './umowa-praca.mjs';

const kr = (p) => p.d.kroki.map((k) => k.nazwa), POD_REKA = "window.p = await jk.praca('pod-reka');";
// jedno narzędzie z zegarem: tyk() to jedno tyknięcie; `slowo` mówi, czy autor użył p.samo, czy zapomniał i pisze przez p.zmien
async function zywe(pocz, slowo = 'samo') {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ ...pocz, czas: 0 })); await a.gotowe; J.dotknij('a');
  const tyk = async (ile = 1, co = 250) => { for (let i = 0; i < ile; i++) { a.p[slowo]((s) => { s.czas++; }); await J.minelo(co); } };
  return { J, a, tyk, p: J.S.zywaTeraz(), cofnij: async (o) => { a.zdarzenie('keydown', { key: 'z', ctrlKey: true }); const r = J.S.zywaCofnij(J.S.zywaTeraz(), o); await J.spokoj(); return r; } };
}

test('ZA1. w narzędziu chodzi zegar: jedno Ctrl+Z cofa ostatni ruch ręki, a cofnięte czeka na ponowienie, ile trzeba', async () => {
  for (const slowo of ['samo', 'zmien']) {
    const { J, a, tyk, p, cofnij } = await zywe({ moc: 0, klocki: [] }, slowo); await tyk(4);
    a.zdarzenie('pointerdown', { buttons: 1 }); for (let i = 1; i <= 5; i++) { a.zdarzenie('pointermove', { buttons: 1 }, () => a.p.zmien((s) => { s.moc = i; })); await tyk(1, 20); } a.zdarzenie('pointerup'); await tyk(12);
    assert.deepEqual(kr(p), ['moc: 0 → 5'], slowo); await cofnij(); assert.equal(stan(a).moc, 0); await tyk(9);
    await cofnij({ ponow: true }); assert.equal(stan(a).moc, 5, slowo + ': cofnięty ruch wraca'); assert.deepEqual([a.bledy, stan(a).czas > 20], [[], true]);
  }
});

test('ZA2. pociągnięcie w „Pod ręką” nad żywym narzędziem to jeden krok', async () => {
  const { J, a, tyk, p, cofnij } = await zywe({ moc: 0 }), r = J.okno('r', POD_REKA); await r.gotowe;
  r.zdarzenie('pointerdown'); for (let i = 1; i <= 20; i++) { r.p.zmien((s) => { s.moc = i; }); await J.spokoj(); if (i % 4 === 0) await tyk(1, 50); } r.zdarzenie('pointerup'); await J.spokoj();
  assert.deepEqual(kr(p), ['moc: 0 → 20']); await cofnij(); assert.deepEqual([stan(a).moc, stan(a).czas], [0, 5]);
});

test('ZA3. powrót do dawnej chwili w „Krokach” nie kasuje tego, co po niej: ani zegar, ani wartość idąca za innym narzędziem', async () => {
  const { J, a, tyk, p } = await zywe({ klocki: [], barwa: '#000000' }), b = J.okno('b', NARZEDZIE({ barwa: '#111111' }, 'Paleta')); await b.gotowe;
  const r = J.okno('r', POD_REKA); await r.gotowe; await r.p.polacz({ klucz: J.LIVE.get('b').zywa, adres: ['barwa'] }, ['barwa']);
  for (const id of ['dom', 'wieża', 'most', 'brama']) { reka(a, () => a.p.zmien((s) => { s.klocki.push({ id }); })); await tyk(2); }
  const l = p.d.kroki; for (let j = l.length - 1; j > 1; j--) J.S.zywaCofnij(p, { nr: l[j].nr }); await J.spokoj(); assert.deepEqual([stan(a).klocki.length, p.d.cofniete.length], [1, 3]); // to robi „Wróć do tej chwili”
  await tyk(5); reka(b, () => b.p.zmien((s) => { s.barwa = '#ff0000'; })); await J.spokoj(); assert.equal(p.d.cofniete.length, 3); assert.equal(stan(a).barwa, '#ff0000');
  while (J.S.zywaCofnij(p, { ponow: true })) await tyk(); await J.spokoj(); assert.deepEqual(stan(a).klocki.map((k) => k.id), ['dom', 'wieża', 'most', 'brama']);
});

test('ZA4. co przyszło po geście, należy do gestu: rzut z rozpędem to jeden krok, a „Generuj”, które liczyło dwie sekundy, da się cofnąć', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ x: 0, teren: 'płaski', domy: 0 })); await a.gotowe; J.dotknij('a'); const p = J.S.zywaTeraz();
  a.zdarzenie('pointerdown'); for (let i = 1; i <= 10; i++) { a.p.zmien((s) => { s.x = i * 10; }); await J.minelo(10); } a.zdarzenie('pointerup');
  for (let i = 0; i < 50; i++) { await J.minelo(50); a.p.zmien((s) => { s.x += 2; }); } await J.spokoj(); assert.equal(stan(a).x, 200);
  J.S.zywaCofnij(p); await J.spokoj(); assert.equal(stan(a).x, 0, 'rzecz wraca tam, skąd ją wziął');
  reka(a, () => a.p.zmien('Postawiony dom', (s) => { s.domy = 1; })); await J.minelo(9000); a.zdarzenie('pointerdown'); a.zdarzenie('pointerup'); await J.minelo(2000);
  a.p.zmien('Wygenerowany teren', (s) => { s.teren = 'góry'; }); await J.spokoj(); assert.equal(kr(p).pop(), 'Wygenerowany teren');
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(a).teren, stan(a).domy], ['płaski', 1]);
});

test('ZA5. posadzone drzewo urosło: Ctrl+Z zabiera to drzewo bez pytania, a inne zostają w swoim wieku', async () => {
  const { J, a, p, cofnij } = await zywe({ drzewa: [{ id: 'stare', wiek: 10 }] });
  reka(a, () => a.p.zmien('Posadzone drzewo', (s) => { s.drzewa.push({ id: 'nowe', wiek: 0 }); })); for (let i = 0; i < 5; i++) { await J.minelo(1000); a.p.samo((s) => { s.drzewa.forEach((d) => { d.wiek++; }); }); } await J.spokoj();
  const r = await cofnij(); assert.equal(r.spor ?? null, null); assert.deepEqual(stan(a).drzewa, [{ id: 'stare', wiek: 15 }]);
  await cofnij({ ponow: true }); assert.deepEqual([stan(a).drzewa.map((d) => d.id), kr(p)], [['stare', 'nowe'], ['Posadzone drzewo']]);
});

test('ZA6. połączenie jest ruchem ręki: Ctrl+Z je zabiera i oddaje dawną wartość, a połączona część trzyma się swojej', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ barwa: '#ffffff' })), b = J.okno('b', NARZEDZIE({ gory: '#112233', wieze: 0 }, 'Niebo')); await a.gotowe; await b.gotowe; J.dotknij('b');
  reka(b, () => b.p.zmien('Postawiona wieża', (s) => { s.wieze = 1; })); await J.spokoj(); const p = J.S.zywaTeraz(), r = J.okno('r', POD_REKA); await r.gotowe;
  await r.p.polacz({ klucz: J.LIVE.get('a').zywa, adres: ['barwa'] }, ['gory']); await J.spokoj(); assert.deepEqual([stan(b).gory, kr(p)], ['#ffffff', ['Postawiona wieża', 'gory idzie za: Lampa · barwa']]);
  reka(b, () => b.p.zmien((s) => { s.gory = '#abcdef'; })); await J.spokoj(); assert.deepEqual([stan(b).gory, p.d.kroki.length, J.slowa.length], ['#ffffff', 2, 1], 'ręka na prowadzonej części: wraca, mówi dlaczego i nie zostawia pustego kroku');
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(b), p.laczy], [{ gory: '#112233', wieze: 1 }, []]); reka(a, () => a.p.zmien((s) => { s.barwa = '#ff0000'; })); await J.spokoj(); assert.equal(stan(b).gory, '#112233');
  J.S.zywaCofnij(p, { ponow: true }); await J.spokoj(); assert.deepEqual([stan(b).gory, p.laczy.length], ['#ff0000', 1], 'ponowione od razu stoi tam, gdzie jego źródło');
  J.dotknij('b'); await J.spokoj(); await r.p.rozlacz(['gory']); await J.spokoj(); assert.equal(p.laczy.length, 0); J.S.zywaCofnij(p); await J.spokoj(); assert.equal(p.laczy.length, 1, 'rozłączenie też się cofa');
});

test('ZA7. dwie części jednej pracy, z których jedna idzie za drugą: pociągnięcie to dalej jeden krok', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ x: 0, cien: 0 })); await a.gotowe; J.dotknij('a'); const r = J.okno('r', POD_REKA), p = J.S.zywaTeraz(); await r.gotowe;
  await r.p.polacz({ klucz: J.LIVE.get('a').zywa, adres: ['x'] }, ['cien']); await J.spokoj();
  a.zdarzenie('pointerdown'); for (let i = 1; i <= 30; i++) { a.p.zmien((s) => { s.x = i; }); if (i % 3) await J.spokoj(); } a.zdarzenie('pointerup'); await J.spokoj(); assert.deepEqual([stan(a), p.d.kroki.length], [{ x: 30, cien: 30 }, 2]);
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(stan(a), { x: 0, cien: 0 });
});

test('ZA8. połączenie pilnuje tego, co autor powiedział o części: zakres, krok i wybór; kopia z tym samym id nie zabiera połączenia oryginałowi', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ punkty: 5000, podpis: 'Ala ma kota', barwa: '#ff0000' }, 'Licznik')); await a.gotowe;
  const b = J.okno('b', NARZEDZIE({ mgla: { gestosc: 0.3 }, pietra: 2, pora: 'noc', lampy: [{ id: 'a', barwa: '#000000' }, { id: 'a', barwa: '#000000' }] }, 'Scena', "{ 'mgla.gestosc': { od: 0, do: 1 }, pietra: { od: 1, do: 12, krok: 1 }, pora: { wybor: [['noc', 'Noc'], ['dzien', 'Dzień']] } }")); await b.gotowe; J.dotknij('b');
  const r = J.okno('r', POD_REKA), od = (x) => ({ klucz: J.LIVE.get('a').zywa, adres: [x] }); await r.gotowe;
  await r.p.polacz(od('punkty'), ['mgla', 'gestosc']); await r.p.polacz(od('punkty'), ['pietra']); await assert.rejects(r.p.polacz(od('podpis'), ['pora']), /do wyboru/); await J.spokoj(); assert.deepEqual([stan(b).mgla.gestosc, stan(b).pietra, stan(b).pora], [1, 12, 'noc']);
  reka(a, () => a.p.zmien((s) => { s.punkty = 3.4; })); await J.spokoj(); assert.deepEqual([stan(b).mgla.gestosc, stan(b).pietra], [1, 3]);
  J.dotknij('b'); await J.spokoj(); await r.p.polacz(od('barwa'), vm.runInContext("p.adres(['lampy', 1, 'barwa'])", r)); await J.spokoj(); assert.deepEqual(stan(b).lampy.map((l) => l.barwa), ['#000000', '#ff0000']);
  // przykład z umowy dalej rysuje, gdy gęstość jego mgły idzie za licznikiem: promień ujemny byłby w przeglądarce błędem
  const c = J.okno('c', 'await new Promise(r => { start = r; });'), plotno = { clientWidth: 100, clientHeight: 100, getContext: () => ({ fillRect() {}, createRadialGradient: (x, y, q, x1, y1, r1) => { if (r1 < 0) throw new Error('IndexSizeError'); return { addColorStop() {} }; } }) };
  c.document.getElementById = () => plotno; c.devicePixelRatio = 1; vm.runInContext(/<script>([\s\S]*)<\/script>/.exec(PRZYKLAD)[1], c); await J.spokoj(); J.dotknij('c'); await J.spokoj(); await r.p.polacz(od('punkty'), ['mgla', 'gestosc']); await J.spokoj(); assert.deepEqual(c.bledy, []);
});

test('ZA9. pole z nowszej wersji narzędzia dochodzi także w grupie, a co człowiek usunął, nie wraca: ani po odświeżeniu, ani w drugim oknie', async () => {
  const dysk = new Map(), P = { moc: 1, mgla: { gestosc: 0.3 }, domek: { x: 1 }, drzewo: { x: 2 } }, J = jaskinia({ dysk }), a = J.okno('a', NARZEDZIE(P)); await a.gotowe;
  reka(a, () => a.p.zmien('Usunięte drzewo', (s) => { delete s.drzewo; s.moc = 7; })); await J.spokoj(); const b = J.okno('b', NARZEDZIE(P), { ...J.L.wins.a.st }); await b.gotowe; await J.spokoj();
  assert.deepEqual([stan(b), stan(a)], Array(2).fill({ moc: 7, mgla: { gestosc: 0.3 }, domek: { x: 1 } })); for (const p of J.ZYWE.values()) J.S.zapisz(p);
  const K = jaskinia({ dysk }), c = K.okno('a', NARZEDZIE({ ...P, mgla: { gestosc: 0.3, wiatr: { kier: 90 } }, pora: 'noc' }), { ...J.L.wins.a.st }); await c.gotowe; await K.spokoj(); K.dotknij('a');
  assert.deepEqual(stan(c), { moc: 7, mgla: { gestosc: 0.3, wiatr: { kier: 90 } }, domek: { x: 1 }, pora: 'noc' }); assert.deepEqual(kr(K.S.zywaTeraz()), ['Usunięte drzewo'], 'to nie jest krok');
  K.S.zywaCofnij(K.S.zywaTeraz()); await K.spokoj(); assert.deepEqual([stan(c).moc, stan(c).drzewo], [1, { x: 2 }]);
});

test('ZA10. własna praca i „pod-reka” w jednym oknie widzą to samo; funkcja async kończy się słowem, a nie ciszą', async () => {
  const J = jaskinia(), a = J.okno('a', "window.p = await jk.praca({ nazwa: 'L', poczatek: { l: ['a', 'b', 'c'] } }); window.q = await jk.praca('pod-reka');"); await a.gotowe; J.dotknij('a'); await J.spokoj();
  reka(a, () => a.p.zmien((s) => { s.l.unshift('nowy'); })); await J.spokoj(); reka(a, () => a.q.zmien((s) => { s.l.splice(s.l.indexOf('c'), 1); })); await J.spokoj();
  assert.deepEqual([J.S.zywaTeraz().d.stan.l, [...a.p.stan.l], a.bledy], [['nowy', 'a', 'b'], ['nowy', 'a', 'b'], []]);
  reka(a, () => vm.runInContext("p.zmien(async (s) => { s.l = await Promise.resolve([]); })", a)); await J.spokoj(); assert.match(a.bledy.join(), /async/); assert.equal(stan(a).l.length, 3);
});

test('ZA11. jedna praca, jeden zegar: drugie okno na ten sam świat nie puszcza go dwa razy szybciej, a gdy pierwsze zniknie, przejmuje', async () => {
  const J = jaskinia(), kod = NARZEDZIE({ czas: 0, moc: 0 }), a = J.okno('a', kod); await a.gotowe; const b = J.okno('b', kod, { ...J.L.wins.a.st }); await b.gotowe; J.dotknij('a'); const p = J.S.zywaTeraz();
  const oba = async (n) => { for (let i = 0; i < n; i++) { a.p.samo((s) => { s.czas++; }); await J.minelo(100); if (J.LIVE.has('b')) b.p.samo((s) => { s.czas++; }); await J.minelo(100); } };
  await oba(20); assert.deepEqual([stan(a).czas, stan(b).czas, p.d.stan.czas], [20, 20, 20]); reka(b, () => b.p.zmien((s) => { s.moc = 3; })); await J.spokoj(); assert.equal(stan(a).moc, 3, 'ręka nigdy nie pyta o prawo');
  a.zamknij(); const t0 = p.d.stan.czas; for (let i = 0; i < 40; i++) { b.p.samo((s) => { s.czas++; }); await J.minelo(100); } assert.ok(p.d.stan.czas - t0 > 20, 'przejęło: ' + (p.d.stan.czas - t0)); assert.deepEqual([a.bledy, b.bledy], [[], []]);
});

test('ZA12. dwie karty na jednej pracy: nic nie ginie, choć obie zapisują, a pociągnięcie w trakcie zapisu zostaje jednym krokiem', async () => {
  const dysk = new Map(), kod = NARZEDZIE({ klocki: [], moc: 0, czas: 0 }), st = { zywa: swoja('wspolna') }, J = jaskinia({ dysk }), K = jaskinia({ dysk }), a = J.okno('a', kod, { ...st }), b = K.okno('b', kod, { ...st }); await a.gotowe; J.dotknij('a');
  J.ZYWE.get(swoja('wspolna')).brudna = true; J.S.zapisz(J.ZYWE.get(swoja('wspolna'))); await b.gotowe; K.dotknij('b'); const p = () => J.ZYWE.get(swoja('wspolna')), q = () => K.ZYWE.get(swoja('wspolna'));
  for (let i = 0; i < 8; i++) { const [X, w, d] = i % 2 ? [J, a, p] : [K, b, q]; reka(w, () => w.p.zmien('Klocek ' + i, (s) => { s.klocki.push({ id: 'k' + i }); })); b.p.samo((s) => { s.czas++; }); await X.minelo(40); X.S.zapisz(d()); if (i % 3 === 0) (X === J ? K : J).S.zapisz((X === J ? q : p)()); await J.spokoj(); await K.spokoj(); }
  a.zdarzenie('pointerdown'); for (let i = 1; i <= 12; i++) { a.p.zmien((s) => { s.moc = i; }); await J.minelo(30); if (i % 2) { b.p.samo((s) => { s.czas++; }); await K.minelo(30); K.S.zapisz(q()); } if (i % 3 === 0) J.S.zapisz(p()); await J.spokoj(); } a.zdarzenie('pointerup'); await J.minelo(30);
  J.S.zapisz(p()); q().brudna = true; K.S.zapisz(q()); await J.spokoj(); await K.spokoj();
  assert.deepEqual(q().d.stan.klocki.map((k) => k.id).sort(), Array.from({ length: 8 }, (_, i) => 'k' + i)); assert.deepEqual([q().d.stan.moc, stan(b).moc, stan(a).moc], [12, 12, 12]); assert.equal(kr(q()).filter((n) => /moc/.test(n)).length, 1, kr(q()).join(' | '));
  K.S.zywaCofnij(q()); await K.spokoj(); assert.equal(stan(b).moc, 0); for (let i = 0; i < 8; i++) K.S.zywaCofnij(q()); await K.spokoj(); assert.deepEqual(stan(b).klocki, []);
});

test('ZA12b. dwie karty i dom: wersja agenta, którą wzięła jedna z nich, nie wchodzi drugi raz przez drugą', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ l: ['x'] })); await a.gotowe; const p = [...J.ZYWE.values()][0], scal = (moj, tamten) => { p.dom = moj; J.S.zywaScal(p, { zapis: p.d.zapis(), laczy: [], znane: [], kiedy: p.kiedy + 1, dom: tamten }); return p.dom; }, X = { id: 'X', w: 7, baza: {}, latka: [] }, Y = { id: 'Y', w: 3, baza: {}, latka: [] };
  const S = p.d.stan, d = (o) => ({ id: 'd', baza: S, reka: S, wzieto: {}, doszly: [], ...o });
  assert.deepEqual(scal(d({ w: 5 }), d({ w: 5, wzieto: { X: 7 }, doszly: [X] })), d({ w: 5, wzieto: { X: 7 }, doszly: [X] }));
  assert.deepEqual(scal(d({ w: 5, wzieto: { X: 7, Y: 3 }, doszly: [X, Y] }), d({ w: 6, wzieto: { X: 7 } })), d({ w: 6, wzieto: { X: 7, Y: 3 }, doszly: [Y] }), 'co poszło do domu, nie czeka już na wspólny grunt');
  assert.deepEqual([scal(null, d({ w: 1 })).id, scal(d({ w: 1 }), null).id, scal(null, null)], ['d', 'd', null]);
});

test('ZA13. układ mówi, że w oknie stoi inna praca (Ctrl+Z nad „Nowa praca w tym oknie”): okno wstaje z nią od razu i tylko raz', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ x: 0 })), b = J.okno('b', NARZEDZIE({ x: 0 })); await a.gotowe; await b.gotowe; reka(b, () => b.p.zmien((s) => { s.x = 4; })); await J.spokoj(); const e = J.LIVE.get('a'), dawna = J.LIVE.get('b').zywa, pb = J.ZYWE.get(dawna); pb.brudna = true; J.S.zapisz(pb);
  J.S.zywaUklad(e, { zywa: e.zywa }); assert.deepEqual(J.slowa, []); for (let i = 0; i < 3; i++) { J.L.wins.a = { st: { zywa: dawna } }; J.S.zywaUklad(e, J.L.wins.a.st); } await J.spokoj(); assert.deepEqual(J.slowa, ['od nowa: a'], 'trzy słowa układu to jedno wczytanie');
  // praca leży w przeglądarce, ale ta strona jej jeszcze nie otwierała: idzie do niej tak samo, po zajrzeniu na dysk
  const K = jaskinia({ dysk: J.dysk }), c = K.okno('a', NARZEDZIE({ x: 0 })); await c.gotowe; const st = K.L.wins.a.st; st.zywa = dawna; K.S.zywaUklad(K.LIVE.get('a'), st); await K.spokoj(); assert.deepEqual(K.slowa, ['od nowa: a']);
});

test('ZA14. po otwarciu strony wartość idąca za innym narzędziem stoi tam, gdzie ono, w dowolnej kolejności okien', async () => {
  const dysk = new Map(), J = jaskinia({ dysk }), a = J.okno('a', NARZEDZIE({ barwa: '#ffffff' })), b = J.okno('b', NARZEDZIE({ gory: '#112233' }, 'Niebo')); await a.gotowe; await b.gotowe; J.dotknij('b'); const r = J.okno('r', POD_REKA); await r.gotowe;
  await r.p.polacz({ klucz: J.LIVE.get('a').zywa, adres: ['barwa'] }, ['gory']); await J.spokoj(); b.zamknij(); reka(a, () => a.p.zmien((s) => { s.barwa = '#ff8800'; })); await J.spokoj(); for (const p of J.ZYWE.values()) { p.brudna = true; J.S.zapisz(p); }
  const zapis = dysk.get(J.L.wins.a.st.zywa); zapis.zapis.stan = { barwa: '#00ff00' }; // a ruszyło się, gdy b spało
  for (const kolej of [['a', 'b'], ['b', 'a']]) { const K = jaskinia({ dysk: new Map(dysk) }), w = {}; for (const id of kolej) { w[id] = K.okno(id, id === 'a' ? NARZEDZIE({ barwa: '#ffffff' }) : NARZEDZIE({ gory: '#112233' }, 'Niebo'), { zywa: id === 'a' ? J.L.wins.a.st.zywa : [...dysk.keys()].find((k) => k !== J.L.wins.a.st.zywa) }); await w[id].gotowe; } await K.spokoj(); assert.equal(stan(w.b).gory, '#00ff00', kolej.join()); }
});

test('ZA15. autor zapomniał o p.samo: przeliczona suma i miasto, które rośnie po kliknięciu, zachowują się tak, jak człowiek się spodziewa', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ x: 1, suma: 1, domy: [] }) + ' p.na((s, i) => { if (!i.moja) p.zmien((q) => { q.suma = q.x * 10; }); });'); await a.gotowe; J.dotknij('a'); a.zdarzenie('pointerdown'); a.zdarzenie('pointerup'); const p = J.S.zywaTeraz(), r = J.okno('r', POD_REKA); await r.gotowe; await J.minelo(100);
  reka(r, () => r.p.zmien((s) => { s.x = 5; })); await J.spokoj(); assert.deepEqual([stan(a).suma, kr(p)], [50, ['x: 1 → 5']], 'suma to nie krok'); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(a).x, stan(a).suma, p.d.kroki.length], [1, 10, 0]);
  for (let raz = 1; raz < 4; raz++) { a.zdarzenie('pointerdown'); a.zdarzenie('pointerup'); for (let i = 0; i < 30; i++) { await J.minelo(400); a.p.zmien((s) => { s.domy.push({ id: raz + '-' + i }); }); } await J.minelo(5000); assert.equal(p.d.kroki.length, raz); } // miasto rośnie 12 s po każdym kliknięciu
  J.S.zywaCofnij(p); J.S.zywaCofnij(p); await J.spokoj(); assert.equal(stan(a).domy.length, 30, 'jedno Ctrl+Z zabiera całe miasto z jednego kliknięcia');
});

// Losowe zderzenia, które napisała druga linia
function los(ziarno) { let a = ziarno >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.ile = (n) => Math.floor(r() * n); r.z = (l) => l[r.ile(l.length)]; return r; }
test('ZA16. trzy prace w pętli połączeń, zegar, cofanie, restarty okien i losowe opóźnienie: każde okno kończy z tym, co trzyma Jaskinia, bez błędów', async () => {
  for (let z = 1; z <= (+process.env.PRACA_LOSOWYCH || 60); z++) {
    const r = los(z * 101), J = jaskinia({ zwloka: () => r.ile(4) }), P = (n) => NARZEDZIE({ v: n, l: [{ id: 'a', v: n }], c: 0 }, 'P' + n), O = []; for (const [i, id] of ['a', 'b', 'c'].entries()) { O.push(J.okno(id, P(i))); await O[i].gotowe; }
    const a2 = J.okno('a2', P(0), { ...J.L.wins.a.st }); await a2.gotowe; O.push(a2); J.dotknij('a'); const p = J.okno('p', POD_REKA), K = (id) => J.LIVE.get(id).zywa; await p.gotowe;
    for (const [od, d] of [['a', 'b'], ['b', 'c'], ['c', 'a']]) { J.dotknij(d); await J.spokoj(); await p.p.polacz({ klucz: K(od), adres: r.ile(2) ? ['v'] : ['l', '#a', 'v'] }, r.ile(2) ? ['v'] : ['l', '#a', 'v']); await J.spokoj(); }
    for (let i = 0; i < 40; i++) {
      const w = O[r.ile(4)], v = r.ile(99), t = r.ile(10);
      if (t < 3) reka(w, () => w.p.zmien((s) => { s.v = v; })); else if (t < 5) reka(w, () => w.p.zmien((s) => { s.l[s.l.length - 1].v = v; })); else if (t === 5) w.p.zmien((s) => { s.c++; }); else if (t === 6) J.S.zywaCofnij(J.S.zywaTeraz(), { ponow: r.ile(3) === 0 });
      else if (t === 7) reka(w, () => w.p.zmien((s) => { s.l.unshift({ id: 'n' + i, v }); })); else if (t === 8) w.p.samo((s) => { s.c++; s.l.forEach((e) => { e.wiek = (e.wiek || 0) + 1; }); }); else if (r.ile(4) === 0) { await J.spokoj(); const k = r.ile(3), id = ['a', 'b', 'c'][k]; O[k] = J.okno(id, P(k), J.L.wins[id].st); await O[k].gotowe; }
      for (let n = r.ile(8); n > 0; n--) await new Promise((q) => setImmediate(q));
    }
    await J.spokoj(); for (const [i, id] of ['a', 'b', 'c', 'a2'].entries()) assert.deepEqual(stan(O[i]), JSON.parse(JSON.stringify(J.ZYWE.get(K(id)).d.stan)), 'bieg ' + z + ' okno ' + id); assert.deepEqual(O.flatMap((o) => o.bledy), [], 'bieg ' + z);
  }
});
