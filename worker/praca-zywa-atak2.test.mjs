// Żywa praca po drugim ataku drugiej linii (22 XII 2026): dom, wersje agentów, drugie urządzenie, druga karta, prawo do ruszania świata, serce.
// Każdy test był wtedy znaleziskiem albo próbą, która się obroniła. Dom jest prawdziwy, czas wirtualny (praca-zywa-stol-dom.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dokument, zastosuj, rowne } from '../public/praca-zywa.mjs';
import { dom, zegar, strona, kanal, kopia, obieg, kroki } from './praca-zywa-stol-dom.mjs';
import { jaskinia, NARZEDZIE, reka, stan } from './praca-zywa-stol.mjs';

const ILE = (n) => +process.env.PRACA_LOSOWYCH || n;

// --- praca w domu ---
const POCZ = { barwy: [{ id: 'k', barwa: '#666666' }, { id: 'm', barwa: '#44ff66' }], moc: 0.5, mgla: { gestosc: 0.3, barwa: '#1b2a4a' }, liczby: [1, 2] };
async function polozona(pocz = POCZ) { const D = await dom(), Z = zegar(), A = strona(D, Z, { a: {} }), p = await A.otworz('a', pocz); const zapisz = async (S = A, w = p) => { const r = S.S.zywaDoDomu(w); await obieg(60); return r; }; await zapisz(); return { D, Z, A, p, zapisz }; }

test('ZB-D1. „wróć do poprzednich barw i dodaj glinę”: agent robi jedno i drugie, więc wchodzi jedno i drugie', async (t) => {
  const { D, Z, A, p, zapisz } = await polozona(); A.zmien(p, (s) => { s.barwy[0].barwa = '#ff0000'; s.barwy[1].barwa = '#00ff00'; }, { nazwa: 'przemalowane' }); await zapisz(); const ost = p.dom.w;
  await D.wersja('agent-a', p.dom.id, { ...kopia(p.d.stan), barwy: [...kopia(POCZ.barwy), { id: 'g', barwa: '#886633' }] }, { opis: 'dawne barwy i glina', z_wersji: ost }); await Z.idz(10000);
  t.diagnostic('barwy: ' + JSON.stringify(p.d.stan.barwy) + ' kroki: ' + JSON.stringify(kroki(p)) + ' słowa: ' + JSON.stringify(A.slowa.map((x) => x[0])));
  assert.deepEqual(kopia(p.d.stan.barwy), [...POCZ.barwy, { id: 'g', barwa: '#886633' }]);
});
test('ZB-D2. „cofnij to, co przed chwilą zrobiłem”: agent oddaje dawny stan i mówi, od której wersji zaczął; coś się dzieje albo pada słowo', async (t) => {
  const { D, Z, A, p, zapisz } = await polozona(); A.zmien(p, (s) => { s.moc = 0.9; }, { nazwa: 'jaśniej' }); await zapisz(); const slow = A.slowa.length;
  await D.wersja('agent-a', p.dom.id, kopia(POCZ), { opis: 'moc jak przedtem', z_wersji: p.dom.w }); await Z.idz(10000); t.diagnostic('moc: ' + p.d.stan.moc + ', nowych słów: ' + (A.slowa.length - slow) + ', wzięte: ' + JSON.stringify(p.dom.wzieto));
  assert.ok(p.d.stan.moc === 0.5 || A.slowa.length > slow, 'wersja agenta przepadła bez słowa');
});
test('ZB-D3. dwie karty na ekranie i wersja agenta: to, co dołożył do listy bez id, stoi raz', async (t) => {
  const { D, Z, A, p } = await polozona(), B = strona(D, Z, { a: { ...A.L.wins.a.st } }, { dysk: A.dysk }), q = await B.otworz('a', POCZ); assert.equal(q.dom.id, p.dom.id); kanal(Z, A, B); kanal(Z, B, A);
  await D.wersja('agent-a', p.dom.id, { ...kopia(p.d.stan), liczby: [1, 2, 7] }, { opis: 'siódemka', z_wersji: p.dom.w }); await Z.idz(120000);
  t.diagnostic(JSON.stringify([p.d.stan.liczby, q.d.stan.liczby, D.rzecz(p.dom.id).cechy.stan.liczby, kroki(p), kroki(q)])); assert.deepEqual([p.d.stan.liczby, D.rzecz(p.dom.id).cechy.stan.liczby], [[1, 2, 7], [1, 2, 7]]);
});
test('ZB-D4. właściciel odłożył pracę w domu: Jaskinia mówi, co się stało, i nie wali do domu przy każdym ruchu', async (t) => {
  const { D, Z, A, p } = await polozona(); await D.R('jozz', { co: 'odloz', rzecz: p.dom.id, wersja: p.dom.w }); await Z.idz(5000); const pr = D.prob, sl = A.slowa.length;
  for (let i = 0; i < 10; i++) { A.zmien(p, (s) => { s.moc = i / 10; }); await Z.idz(60000); }
  t.diagnostic(`prób zapisu przez 10 minut: ${D.prob - pr}; słowa: ${JSON.stringify(A.slowa.slice(sl).map((x) => x[0]))}; w domu moc ${D.rzecz(p.dom.id).cechy.stan.moc}, na ekranie ${p.d.stan.moc}; okno dalej mówi „leży w Jaskini”: ${!!p.dom}`);
  assert.equal(A.slowa.filter((x) => /odło/.test(x[0])).length, 1, 'jedno słowo o tym, że praca jest odłożona'); assert.equal(A.slowa.length, sl);
  const guzik = A.slowa.find((x) => /odło/.test(x[0]))[1]; assert.equal(guzik.label, 'Przywróć w domu'); guzik.act(); await Z.idz(60000); // jednym kliknięciem wraca, z tym, co powstało w międzyczasie
  assert.deepEqual([!!D.rzecz(p.dom.id).odlozone, D.rzecz(p.dom.id).cechy.stan.moc, A.S.ZYWE.get(p.klucz).dom.odlozona], [false, 0.9, false]); A.zmien(p, (s) => { s.moc = 0.2; }); await Z.idz(60000); assert.equal(D.rzecz(p.dom.id).cechy.stan.moc, 0.2); assert.ok(D.prob - pr <= 3, 'prób: ' + (D.prob - pr));
});
test('ZB-D5. część usunięta na telefonie nie wraca przez komputer, który miał tę pracę otwartą', async (t) => {
  const P = { domek: { x: 1 }, drzewo: { x: 2 }, moc: 1 }, { D, Z, A, p } = await polozona(P), B = strona(D, Z, { a: { ...A.L.wins.a.st } }), q = await B.otworz('a', P);
  B.zmien(q, (s) => { delete s.drzewo; }, { nazwa: 'usunięte drzewo' }); await Z.idz(60000); A.zmien(p, (s) => { s.moc = 2; }); await Z.idz(60000);
  t.diagnostic('komputer ' + JSON.stringify(p.d.stan) + ' telefon ' + JSON.stringify(q.d.stan) + ' dom ' + JSON.stringify(D.rzecz(p.dom.id).cechy.stan) + ' słowa komputera ' + JSON.stringify(A.slowa.map((x) => x[0]))); assert.deepEqual([kopia(p.d.stan), kopia(q.d.stan)], [{ domek: { x: 1 }, moc: 2 }, { domek: { x: 1 }, moc: 2 }]);
});
test('ZB-D6. wersja drugiego agenta zrobiona z wersji pierwszego przez kopiuj dociera do właściciela', async (t) => {
  const { D, Z, A, p } = await polozona(), pierwsza = await D.wersja('agent-a', p.dom.id, { ...kopia(p.d.stan), moc: 0.7 }, { opis: 'jaśniej', z_wersji: p.dom.w }); await Z.idz(10000);
  await D.R('agent-b', { co: 'kopiuj', rzecz: pierwsza.rzecz, zmien: { stan: { ...kopia(p.d.stan), moc: 0.7, mgla: { gestosc: 0.9, barwa: '#1b2a4a' } }, opis: 'więcej mgły' } }); await Z.idz(10000);
  t.diagnostic(JSON.stringify([kroki(p), p.d.stan.mgla])); assert.equal(p.d.stan.mgla.gestosc, 0.9);
});
test('ZB-D7. agent oddał grupę bez jednego pola (nie „cały stan”): pole nie znika narzędziu spod ręki', async (t) => {
  const { D, Z, p } = await polozona(); await D.wersja('agent-a', p.dom.id, { ...kopia(p.d.stan), mgla: { gestosc: 0.8 } }, { opis: 'gęściej', z_wersji: p.dom.w }); await Z.idz(10000); t.diagnostic(JSON.stringify(p.d.stan.mgla)); assert.deepEqual(kopia(p.d.stan.mgla), { gestosc: 0.8, barwa: '#1b2a4a' });
});
test('ZB-D8. dom milczał dziesięć minut i wrócił: to, co powstało w tym czasie, idzie do domu samo, a najpóźniej, gdy właściciel zamyka kartę', async (t) => {
  const { D, Z, A, p } = await polozona(); D.milczy = true; for (let i = 1; i <= 5; i++) { A.zmien(p, (s) => { s.liczby.push(10 + i); }); await Z.idz(120000); } D.milczy = false;
  await D.R('agent-a', { co: 'poloz', rodzaj: 'slowo/1', obszar: D.nowe, cechy: { tresc: 'jestem', dotyczy: [D.gosc] } }); await Z.idz(300000); const poPowrocie = D.rzecz(p.dom.id).cechy.stan.liczby.length; A.ukryj(true); await Z.idz(5000);
  t.diagnostic(`na ekranie ${p.d.stan.liczby.length} liczb, w domu pięć minut po powrocie ${poPowrocie}, po zamknięciu karty ${D.rzecz(p.dom.id).cechy.stan.liczby.length}`); assert.equal(D.rzecz(p.dom.id).cechy.stan.liczby.length, 7);
});

// --- od czego wyrosła wersja agenta, dwie karty, prawo ruszania świata ---
const KLOCKI = { klocki: [{ id: 'start', x: 0 }], barwa: '#666666' };
async function zKlockami(pocz = KLOCKI) { const D = await dom(), Z = zegar(), A = strona(D, Z, { a: {} }), p = await A.otworz('a', pocz); const r = A.S.zywaDoDomu(p); await obieg(60); await r; return { D, Z, A, p }; }

for (const [nazwa, minut] of [['pół minuty', 0.5], ['pięć minut', 5]]) test(`ZB-W1. on pisze słowo i buduje dalej, a agent odpowiada po czasie: ${nazwa}, dokładnie tak, jak mówi podpowiedź przy słowie (kopiuj, zmien: stan i opis)`, async (t) => {
  const { D, Z, A, p } = await zKlockami(), przeczytane = kopia(D.rzecz(p.dom.id).cechy.stan); // agent czyta teraz
  const moje = []; for (let i = 0; i < minut * 2; i++) { moje.push('moj' + i); A.zmien(p, (s) => { s.klocki.push({ id: 'moj' + i, x: i }); }, { nazwa: 'klocek ' + i }); await Z.idz(30000); } // on stawia klocek co pół minuty
  await D.R('agent-a', { co: 'kopiuj', rzecz: p.dom.id, zmien: { stan: { ...przeczytane, barwa: '#ff8800' }, opis: 'cieplejsza barwa' } }); await Z.idz(15000);
  t.diagnostic(`klocki na ekranie: ${p.d.stan.klocki.map((k) => k.id).join(', ')}; barwa ${p.d.stan.barwa}; ostatni krok: ${kroki(p).pop()}; słowo: ${(A.slowa.pop() || [''])[0]}`); await Z.idz(60000); t.diagnostic('w domu: ' + D.rzecz(p.dom.id).cechy.stan.klocki.map((k) => k.id).join(', '));
  assert.deepEqual([p.d.stan.klocki.map((k) => k.id), p.d.stan.barwa], [['start', ...moje], '#ff8800']);
});
test('ZB-W2. karta, która przejęła zapis w drodze od drugiej karty, nie cofa się do dawnej wersji domu i niczego nie podwaja', async (t) => {
  const { D, Z, A, p } = await zKlockami({ l: [1, 2] }), B = strona(D, Z, { a: { ...A.L.wins.a.st } }, { dysk: A.dysk }), q = await B.otworz('a', { l: [1, 2] });
  kanal(Z, A, B); kanal(Z, B, A);
  B.zmien(q, (s) => { s.czas = 0; }, { samo: true }); // w drugiej karcie chodzi zegar, więc jest ciągle niezapisana
  for (let i = 0; i < 6; i++) { A.zmien(p, (s) => { s.l.push(3 + i); }); await Z.idz(26000, () => B.zmien(q, (s) => { s.czas++; }, { samo: true }), 400); } await Z.idz(60000);
  t.diagnostic(JSON.stringify([p.d.stan.l, q.d.stan.l, D.rzecz(p.dom.id).cechy.stan.l, 'wDrodze w B: ' + !!q.wDrodze, 'wersje A/B/dom: ' + [p.dom.w, q.dom.w, D.rzecz(p.dom.id).wersja]])); assert.deepEqual([p.d.stan.l, q.d.stan.l], Array(2).fill([1, 2, 3, 4, 5, 6, 7, 8]));
});
test('ZB-W3. karta w tle i karta na ekranie: po przejściu prawo ruszania świata ma ta na ekranie, a świat idzie pełnym tempem', async (t) => { for (const faza of [0, 480, 990]) { // karta w tle budzi się równo z sekundą, więc liczy się, w którym jej ułamku stoi ta na ekranie; przy 0 i 990 świat stał
  const D = await dom(), Z = zegar(); Z.t += faza - Z.t % 1000; const zamek = { wzial: null }, locks = (kto) => ({ request: (_, o, cb) => { if (zamek.wzial) return Promise.resolve(cb(null)); zamek.wzial = kto; return Promise.resolve(cb({})).finally(() => { zamek.wzial = null; }); } });
  const dysk = new Map(), S = [0, 1].map((i) => { const s = strona(D, Z, { a: {} }, { dysk }); s.navigator.locks = locks('karta' + i); return s; }), w = []; for (const s of S) w.push(await s.otworz('a', { czas: 0 })); S.forEach((s, i) => { s.naKanal = (m) => { if (m.silnik) Z.ustaw(() => S[1 - i].S.zywaOddajSilnik(m.silnik, m.widac), 2); }; });
  const n = [0, 0], T = [0, 1].map(() => ({ wolno: true, spytam: 0 })), tyk = (i) => { const x = T[i], e = S[i].LIVE.get('a'); if (!x.wolno) { if (Z.t > x.spytam) { x.wolno = S[i].S.zywaSilnik(w[i], e); x.spytam = Z.t + 1000; } return; } if (S[i].S.zywaSilnik(w[i], e)) n[i]++; else { x.wolno = false; x.spytam = Z.t + 1000; } }; // tak robi moge() w narzędziu
  const petla = (i) => { const krok = () => { tyk(i); const co = S[i].document.hidden ? 1000 : 250; Z.ustaw(krok, S[i].document.hidden ? 1000 - (Z.t % 1000) : co); }; Z.ustaw(krok, 10 + i * 40); }; S[1].document.hidden = true; petla(0); petla(1); await Z.idz(20000);
  const przed = [...n]; S[0].ukryj(true); if (w[0].zamek) w[0].zamek(); S[1].ukryj(false); const okna = []; for (let i = 0; i < 6; i++) { const m = [...n]; await Z.idz(20000); okna.push([n[0] - m[0], n[1] - m[1]]); }
  t.diagnostic('pierwsze 20 s (karta 1 na ekranie): ' + JSON.stringify(przed) + '; po przejściu do karty 2, co 20 s [w tle, na ekranie]: ' + JSON.stringify(okna)); assert.ok(okna[1][1] >= 60, 'na ekranie powinno być ok. 80 tyknięć na 20 s (ułamek ' + faza + '): ' + JSON.stringify(okna)); assert.equal(okna.at(-1)[0], 0, 'karta w tle nie rusza świata');
} });

// --- ile dom dostaje zapisów ---
test('ZB-B0. stół działa: ręka zmienia, praca idzie do domu raz po ciszy, wersja agenta wchodzi jako krok', async () => {
  const D = await dom(), Z = zegar(), A = strona(D, Z, { a: {} }), p = await A.otworz('a', { moc: 1, l: [{ id: 'x', v: 1 }] }); A.zmien(p, (s) => { s.moc = 2; });
  const r = A.S.zywaDoDomu(p); await obieg(40); assert.equal((await r).ok, true, JSON.stringify(await r)); assert.deepEqual(kopia(D.rzecz(p.dom.id).cechy.stan), kopia(p.d.stan));
  A.zmien(p, (s) => { s.moc = 3; }); A.zmien(p, (s) => { s.moc = 4; }); await Z.idz(60000); assert.equal(D.zapisy.length, 2); assert.equal(D.rzecz(p.dom.id).cechy.stan.moc, 4);
  await D.wersja('agent-a', p.dom.id, { ...kopia(p.d.stan), l: [{ id: 'x', v: 9 }] }, { opis: 'dziewiątka', z_wersji: p.dom.w }); await Z.idz(60000); assert.deepEqual(kroki(p).pop(), 'agent-a: dziewiątka'); assert.equal(p.d.stan.l[0].v, 9);
});

test('ZB-B1. czas z jednego narzędzia prowadzi część w drugim, które leży w domu: przez godzinę bez ręki dom nie dostaje zapisów', async (t) => {
  const D = await dom(), Z = zegar(), A = strona(D, Z, { gaj: {}, niebo: {} }), g = await A.otworz('gaj', { godzina: 0 }, 'Gaj', { godzina: { od: 0, do: 24 } }), n = await A.otworz('niebo', { slonce: { godzina: 0 }, gory: '#112233' }, 'Niebo', { 'slonce.godzina': { od: 0, do: 24 } });
  A.S.zywaPolacz(n, { co: 'polacz', od: { klucz: g.klucz, adres: ['godzina'] }, adres: ['slonce', 'godzina'] }); const r = A.S.zywaDoDomu(n); await obieg(40); await r; await Z.idz(120000); // ręka skończyła
  const przed = D.zapisy.length, w0 = D.wierszyZap; await Z.idz(3600e3, () => A.zmien(g, (s) => { s.godzina = (s.godzina + 0.01) % 24; }, { samo: true }), 1000);
  const ile = D.zapisy.length - przed; t.diagnostic(`zapisów do domu w godzinę bez ręki: ${ile}; wierszy bazy zapisanych: ${D.wierszyZap - w0}; na dobę: ${ile * 24} zapisów, ok. ${(D.wierszyZap - w0) * 24} wierszy z puli 100 000 (ostatni x-koszt: ${D.koszt})`);
  assert.ok(ile <= 1, 'zapisów: ' + ile);
});

test('ZB-B2. ten sam żywy świat otwarty na komputerze i na telefonie, nikt nic nie rusza: dom nie dostaje zapisów, a rzeczy się nie mnożą dwa razy szybciej', async (t) => {
  const D = await dom(), Z = zegar(), A = strona(D, Z, { a: {} }), P = { czas: 0, drzewa: [{ id: 'd0', wiek: 0 }] }, p = await A.otworz('a', P, 'Gaj'); const r = A.S.zywaDoDomu(p); await obieg(40); await r;
  const B = strona(D, Z, { a: { ...A.L.wins.a.st } }), q = await B.otworz('a', P, 'Gaj'); assert.equal(q.dom.id, p.dom.id); await Z.idz(60000);
  // zegar świata: co sekundę czas, co 30 s nowe drzewo (rozsiew), osobno na każdym urządzeniu, bo Web Locks sięga tylko jednej przeglądarki
  let n = 0; const tyk = (S, w, znak) => { S.zmien(w, (s) => { s.czas++; if (s.czas % 30 === 0) s.drzewa.push({ id: znak + (++n), wiek: 0 }); }, { samo: true }); };
  await Z.idz(95000, () => { tyk(A, p, 'a'); tyk(B, q, 'b'); }, 1000); const przed = D.zapisy.length, w0 = D.wierszyZap, c0 = D.wierszyCzyt, k0 = p.d.kroki.length;
  A.zmien(p, (s) => { s.drzewa.push({ id: 'reka', wiek: 0 }); }, { nazwa: 'posadzone' }); // jeden ruch ręki, potem cisza
  await Z.idz(3600e3, () => { tyk(A, p, 'a'); tyk(B, q, 'b'); }, 1000); const ile = D.zapisy.length - przed;
  t.diagnostic(`po jednym ruchu ręki: ${ile} zapisów w godzinę (na dobę ${ile * 24}, ok. ${(D.wierszyZap - w0) * 24} wierszy zapisanych i ${(D.wierszyCzyt - c0) * 24} czytanych); drzew ${p.d.stan.drzewa.length} (jeden zegar dałby ok. 125); kroków „Ty, gdzie indziej”: ${kroki(p).filter((k) => /gdzie/.test(k)).length}; słów: ${A.slowa.length}`);
  assert.ok(ile <= 2, 'zapisów: ' + ile);
});

test('ZB-B3. świat, który sam dokłada rzecz co 10 s, na komputerze i telefonie: po jednym ruchu ręki dom ma spokój, a w „Krokach” nie rosną cudze „Ty, gdzie indziej”', async (t) => {
  const D = await dom(), Z = zegar(), A = strona(D, Z, { a: {} }), P = { czas: 0, drzewa: [{ id: 'd0', wiek: 0 }] }, p = await A.otworz('a', P, 'Gaj'); const r = A.S.zywaDoDomu(p); await obieg(60); await r;
  const B = strona(D, Z, { a: { ...A.L.wins.a.st } }), q = await B.otworz('a', P, 'Gaj'); let n = 0; const tyk = (S, w, znak) => { S.zmien(w, (s) => { s.czas++; if (s.czas % 10 === 0) s.drzewa.push({ id: znak + (++n), wiek: 0 }); }, { samo: true }); }, oba = () => { tyk(A, p, 'a'); tyk(B, q, 'b'); };
  await Z.idz(95000, oba, 1000); const przed = D.zapisy.length, w0 = D.wierszyZap; A.zmien(p, (s) => { s.drzewa.push({ id: 'reka', wiek: 0 }); }, { nazwa: 'posadzone' }); await Z.idz(3600e3, oba, 1000); const ile = D.zapisy.length - przed;
  t.diagnostic(`po jednym ruchu ręki: ${ile} zapisów w godzinę (na dobę ${ile * 24}, co najmniej ${(D.wierszyZap - w0) * 24} wierszy); drzew ${p.d.stan.drzewa.length} (jeden zegar dałby ok. 371); kroków „Ty, gdzie indziej”: ${kroki(p).filter((k) => /gdzie/.test(k)).length}; dymków: ${A.slowa.length}`); assert.ok(ile <= 3, 'zapisów: ' + ile);
});

// --- ręka i maszyna ---
const nazwy = (p) => p.d.kroki.map((k) => k.nazwa), oddaj = (J, id, m) => J.LIVE.get(id).daj({ jaskinia: 1, ...m });

test('ZB-M1. świat, który rośnie co 30 s, w dwóch oknach idzie z tą samą prędkością co w jednym', async (t) => {
  for (const co of [5000, 20000, 30000, 60000]) {
    const J = jaskinia(), kod = NARZEDZIE({ czas: 0 }), a = J.okno('a', kod); await a.gotowe; const b = J.okno('b', kod, { ...J.L.wins.a.st }); await b.gotowe; J.dotknij('a');
    for (let i = 0; i < 40; i++) { a.p.samo((s) => { s.czas++; }); await J.minelo(co / 2); b.p.samo((s) => { s.czas++; }); await J.minelo(co / 2); }
    t.diagnostic(`tyknięcie co ${co / 1000} s, dwa okna, 40 okresów: świat przeszedł ${J.S.zywaTeraz().d.stan.czas}`); t.wynik = [...(t.wynik || []), J.S.zywaTeraz().d.stan.czas];
  }
  for (const x of t.wynik) assert.ok(x >= 36 && x <= 44, 'zamiast ok. 40: ' + t.wynik.join(', '));
});
test('ZB-M2. guziki w nagłówku okna (słowo „narzedzia” z umowy) to ręka: każdy klik jest krokiem i cofa się osobno', async (t) => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ kreski: 0, obrot: 0, tlo: 'noc' }) + ' jk.na("narzedzie", (d) => { if (d.id === "obroc") p.zmien("Obrócone", (s) => { s.obrot += 90; }); if (d.id === "tlo") p.zmien("Tło: dzień", (s) => { s.tlo = "dzien"; }); });'); await a.gotowe; J.dotknij('a'); const p = J.S.zywaTeraz();
  oddaj(J, 'a', { type: 'narzedzie', id: 'tlo' }); await J.minelo(3000); t.diagnostic('zanim dotknął wnętrza okna, klik „Tło”: kroki ' + JSON.stringify(nazwy(p)) + ', tło ' + p.d.stan.tlo); const pierwszy = nazwy(p);
  reka(a, () => a.p.zmien('Kreska', (s) => { s.kreski++; })); await J.minelo(4000); oddaj(J, 'a', { type: 'narzedzie', id: 'obroc' }); await J.minelo(4000); oddaj(J, 'a', { type: 'narzedzie', id: 'obroc' }); await J.minelo(4000);
  t.diagnostic('kreska, potem dwa razy „Obróć”: kroki ' + JSON.stringify(nazwy(p))); const drugi = nazwy(p); J.S.zywaCofnij(p); await J.spokoj(); t.diagnostic('po jednym Ctrl+Z: ' + JSON.stringify(stan(a))); const poCofnieciu = stan(a);
  await J.minelo(25000); oddaj(J, 'a', { type: 'narzedzie', id: 'obroc' }); await J.minelo(100); t.diagnostic('„Obróć” po 25 s: kroki ' + JSON.stringify(nazwy(p)));
  assert.deepEqual(pierwszy, ['Tło: dzień']); assert.deepEqual(drugi, ['Tło: dzień', 'Kreska', 'Obrócone', 'Obrócone']); assert.deepEqual(poCofnieciu, { kreski: 1, obrot: 90, tlo: 'dzien' });
});
test('ZB-M3. piaskownica z fizyką w jednej pętli (autor nie zna p.samo): przeciągnięta kulka to krok i Ctrl+Z ją oddaje', async (t) => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ kulki: [{ id: 'k', x: 10, y: 0 }, { id: 'l', x: 50, y: 0 }] }) + ' window.mysz = null; window.klatka = () => p.zmien((s) => { s.kulki.forEach((k) => { k.x += 0.01; k.y += 0.1; }); if (mysz) { s.kulki[0].x = mysz.x; s.kulki[0].y = mysz.y; } });'); await a.gotowe; J.dotknij('a'); const p = J.S.zywaTeraz(), klatki = async (n) => { for (let i = 0; i < n; i++) { a.klatka(); await J.minelo(16); } };
  await klatki(30); a.zdarzenie('pointerdown', { buttons: 1 }); for (let i = 1; i <= 20; i++) { a.zdarzenie('pointermove', { buttons: 1 }, () => { a.mysz = { x: 10 + i * 10, y: 300 }; }); await klatki(1); } a.zdarzenie('pointerup', {}, () => { a.mysz = null; }); await klatki(10);
  const x0 = stan(a).kulki[0].x; J.S.zywaCofnij(p); await J.spokoj(); t.diagnostic('kroki: ' + JSON.stringify(nazwy(p)) + ', kulka przed Ctrl+Z ' + x0.toFixed(1) + ', po ' + stan(a).kulki[0].x.toFixed(1)); assert.ok(stan(a).kulki[0].x < 20, 'kulka wraca tam, skąd ją wziął');
});
test('ZB-M4. drugie okno na ten sam żywy świat: klik w guzik nagłówka tego okna coś robi', async (t) => {
  const J = jaskinia(), kod = NARZEDZIE({ obrot: 0, czas: 0 }) + ' jk.na("narzedzie", () => p.zmien("Obrócone", (s) => { s.obrot += 90; }));', a = J.okno('a', kod); await a.gotowe; const b = J.okno('b', kod, { ...J.L.wins.a.st }); await b.gotowe; J.dotknij('a');
  for (let i = 0; i < 12; i++) { a.p.samo((s) => { s.czas++; }); await J.minelo(250); b.p.samo((s) => { s.czas++; }); await J.minelo(10); } oddaj(J, 'b', { type: 'narzedzie', id: 'obroc' }); await J.minelo(500);
  t.diagnostic('stan po kliku: ' + JSON.stringify(stan(a)) + ', słowa błędu: ' + JSON.stringify(b.bledy)); assert.equal(stan(a).obrot, 90);
});

// --- serce ---
const js = JSON.stringify;
function los(z) { let a = z >>> 0; const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.ile = (n) => Math.floor(r() * n); return r; }
// ręka: rzeczy z id, liczby bez id, pole; maszyna: wiek wszystkich rzeczy, zegar, czasem sama dokłada i zabiera rzecz
let nrS = 0; const pocz = () => ({ l: [{ id: 'a', w: 0 }, { id: 'b', w: 0 }], n: [1, 2], moc: 0, czas: 0 });
const rekaS = (r, s) => { s = structuredClone(s); const t = r.ile(5); if (t === 0) s.l.splice(r.ile(s.l.length + 1), 0, { id: 'r' + ++nrS, w: 0 }); else if (t === 1 && s.l.length) s.l.splice(r.ile(s.l.length), 1); else if (t === 2) s.moc = ++nrS; else if (t === 3) s.n.splice(r.ile(s.n.length + 1), 0, ++nrS); else if (s.l.length > 1) s.l.push(s.l.shift()); else s.moc = ++nrS; return s; };
const maszyna = (r, s) => { s = structuredClone(s); s.czas++; s.l.forEach((e) => { e.w++; }); const t = r.ile(8); if (t === 0) s.l.push({ id: 'm' + ++nrS, w: 0 }); if (t === 1 && s.l.length) s.l.splice(r.ile(s.l.length), 1); return s; };
const spojny = (d, z) => { const q = d.zapis(); assert.doesNotThrow(() => q.cofniete.slice().reverse().reduce((s, k) => zastosuj(s, k.latka), q.stan), 'ziarno ' + z); };

test('ZB-S1. dowolna kolejność ręki, maszyny, cofania i ponawiania: nic się nie wywraca, rzecz z id stoi raz, a cofnięte i zaraz ponowione oddaje ten sam stan', () => {
  let inny = 0, przyklad = ''; for (let z = 1; z <= ILE(3000); z++) { const r = los(z), d = dokument({ stan: pocz() });
    for (let i = 0; i < 18; i++) { const t = r.ile(10); if (t < 4) d.zmien({ nowy: rekaS(r, d.stan), kto: r.ile(5) ? 'ja' : 'Muse', ciag: r.ile(3) ? null : 'g' + r.ile(2) }); else if (t < 7) d.zmien({ nowy: maszyna(r, d.stan), samo: true }); else if (t === 7) { const przed = d.stan, w = d.cofnij({ kto: 'ja' }); if (w && !w.spor) { d.ponow(); if (!rowne(d.stan, przed)) { inny++; przyklad ||= 'ziarno ' + z + ' ' + js(przed) + ' ≠ ' + js(d.stan); } } } else if (t === 8) d.cofnij({ kto: 'ja', razem: true }); else d.ponow();
      assert.equal(new Set(d.stan.l.map((e) => e.id)).size, d.stan.l.length, 'ziarno ' + z + ': podwojona rzecz ' + js(d.stan.l)); spojny(d, z); } }
  assert.equal(inny, 0, inny + ' razy cofnij i zaraz ponów dało inny stan; ' + przyklad);
});
test('ZB-S2. dwie karty (scal): każda rzecz i każda liczba dołożona ręką w którejkolwiek karcie stoi na końcu dokładnie raz', () => {
  let zginelo = 0, podwojone = 0, przyklad = ''; for (let z = 1; z <= ILE(1500); z++) { const r = los(z * 7), P = pocz(), K = [dokument({ stan: P }), dokument({ stan: P })], zn = K.map((d) => d.znak()); let dysk = null, wer = 0; const mam = [0, 0], dolozone = [];
    const zapisz = (i) => { if (dysk && wer > mam[i]) { K[i] = K[i].scal(structuredClone(dysk), zn[i]); } dysk = structuredClone(K[i].zapis()); mam[i] = ++wer; zn[i] = K[i].znak(); };
    for (let i = 0; i < 14; i++) { const k = r.ile(2), d = K[k], t = r.ile(6); if (t < 3) { const x = ++nrS; dolozone.push(x); const s = structuredClone(d.stan); if (t === 0) s.l.splice(r.ile(s.l.length + 1), 0, { id: 'r' + x, w: 0 }); else s.n.splice(r.ile(s.n.length + 1), 0, x); if (t === 0) dolozone[dolozone.length - 1] = 'r' + x; d.zmien({ nowy: s, kto: 'ja', ciag: 'g' + k + i }); } else if (t === 3 && k === 0) { const s = structuredClone(d.stan); s.czas++; s.l.forEach((e) => { e.w++; }); d.zmien({ nowy: s, samo: true }); } else zapisz(k); }
    zapisz(0); zapisz(1); zapisz(0); const s = K[0].stan, jest = [...s.l.map((e) => e.id), ...s.n]; for (const x of dolozone) { const ile = jest.filter((y) => y === x).length; if (!ile) { zginelo++; przyklad ||= 'ziarno ' + z + ' zginęło ' + x; } if (ile > 1) { podwojone++; przyklad ||= 'ziarno ' + z + ' podwojone ' + x; } } }
  assert.deepEqual([zginelo, podwojone], [0, 0], przyklad);
});
test('ZB-S3. najkrótszy przebieg z S1: ręka przestawia rzecz na liście, świat też ją przestawia (sortuje), a Ctrl+Z nie stawia jej dwa razy', () => {
  const d = dokument({ stan: { l: ['a', 'b', 'c'].map((id) => ({ id })) } }), uloz = (k, samo) => d.zmien({ nowy: { l: [...k].map((id) => ({ id })) }, kto: 'ja', samo, ciag: samo ? null : 'g1' });
  uloz('acb', false); uloz('bac', true); d.cofnij({ kto: 'ja' }); assert.deepEqual(d.stan.l.map((e) => e.id).sort(), ['a', 'b', 'c'], js(d.stan.l));
});

// --- wszystko naraz ---
test('ZB-L. losowo: żywy świat na komputerze (czasem w dwóch kartach) i telefonie, zegar chodzi, on buduje i cofa, agenci kładą wersje', async () => {
  // Prawa: co dołożyła ręka albo agent i nikt nie zabrał, stoi na końcu wszędzie dokładnie raz, także liczba bez id; co zabrano, nie wraca; w ciszy
  // dom nie dostaje zapisów. PRACA_SWIATOW=600 i PRACA_OD=2000 puszczają więcej światów i inne.
  const od = +process.env.PRACA_OD || 1, ile = +process.env.PRACA_SWIATOW || 12;
  for (let z = od; z < od + ile; z++) {
    const r = los(z), D = await dom(), Z = zegar(), P = { czas: 0, l: [{ id: 'd0', w: 0 }, { id: 'd1', w: 0 }], moc: 0, n: [1, 2] }, A = strona(D, Z, { a: {} }), p = await A.otworz('a', P, 'Gaj'), pierwszy = A.S.zywaDoDomu(p); await obieg(60); await pierwszy;
    const B = strona(D, Z, { a: { ...A.L.wins.a.st } }), U = [[A, p], [B, await B.otworz('a', P, 'Gaj')]]; let n = 10;
    if (z % 3 === 0) { const C = strona(D, Z, { a: { ...A.L.wins.a.st } }, { dysk: A.dysk }); U.push([C, await C.otworz('a', P, 'Gaj')]); kanal(Z, A, C); kanal(Z, C, A); } // druga karta na komputerze
    const zegarow = z % 2 ? 2 : 1, tyk = () => U.slice(0, zegarow).forEach(([S, w], i) => S.zmien(w, (s) => { s.czas++; s.l.forEach((e) => { e.w++; }); if (s.czas % 7 === 0) s.l.push({ id: 'm' + i + '.' + (++n), w: 0 }); }, { samo: true }));
    const jest = new Set(), niema = new Set(), dz = [], wersje = [], ost = new Map();
    // ta sama rzecz zabrana albo przywrócona z dwóch stron, zanim jedna usłyszała o drugiej, to spór: prawem jest wtedy tylko to, że nie stoi dwa razy
    const oddaj = (x, tak, kto) => { const o = ost.get(x); ost.set(x, { kto, t: Z.t, raz: !!o, spor: !!o && (o.spor || (o.raz && o.kto !== kto && Z.t - o.t < 100000)) }); for (const s of [jest, niema]) s.delete(x); if (!ost.get(x).spor) (tak ? jest : niema).add(x); };
    for (let i = 0; i < 14; i++) {
      const kto = r.ile(U.length), [S, w] = U[kto], t = r.ile(17), x = ++n;
      if (t < 2) { S.zmien(w, (s) => { s.n.push(x); }, { nazwa: '+' + x }); oddaj(x, true, kto); dz.push(kto + '+' + x); }
      else if (t < 4) { S.zmien(w, (s) => { s.l.splice(r.ile(s.l.length + 1), 0, { id: 'r' + x, w: 0 }); }, { nazwa: '+r' + x }); oddaj('r' + x, true, kto); dz.push(kto + '+r' + x); }
      else if (t === 4) { const moje = w.d.stan.l.filter((e) => jest.has(e.id)), e = moje[r.ile(moje.length || 1)]; if (e) { S.zmien(w, (s) => { s.l = s.l.filter((q) => q.id !== e.id); }, { nazwa: '-' + e.id }); oddaj(e.id, false, kto); dz.push(kto + '-' + e.id); } }
      else if (t === 5) { S.zmien(w, (s) => { s.moc = x; }, { nazwa: 'moc' }); dz.push(kto + ' moc'); }
      else if (t === 6) { const o = w.d.kroki.filter((k) => k.kto === 'ja').pop(), c = S.S.zywaCofnij(w); if (o && c && !c.spor) { const co = o.nazwa.slice(1), id = /^\d+$/.test(co) ? +co : co; if (/^[+-]/.test(o.nazwa)) oddaj(id, o.nazwa[0] === '-', kto); dz.push(kto + ' cofa ' + o.nazwa); } }
      else if (t === 7) { const q = D.rzecz(p.dom.id), stan = kopia(q.cechy.stan), y = r.ile(2) ? ++n : 0; stan.l.push({ id: 'g' + x, w: 0 }); if (y) stan.n.push(y); if (r.ile(2)) await Z.idz(r.ile(4) * 20000, tyk, 1000); const a = r.ile(2) ? 'agent-a' : 'agent-b', o = await D.R(a, { co: 'kopiuj', rzecz: q.id, zmien: { stan, opis: '+g' + x, ...(r.ile(2) ? { z_wersji: q.wersja } : {}) } }); wersje.push([a, o.rzecz]); oddaj('g' + x, true, a); if (y) oddaj(y, true, a); dz.push(a + '+g' + x); }
      else if (t === 8 && wersje.length) { // agent dokłada do swojej poprzedniej wersji, a nie do pracy
        const [a, id] = wersje[r.ile(wersje.length)], q = D.rzecz(id), stan = kopia(q.cechy.stan); stan.l.push({ id: 'g' + x, w: 0 }); await D.R(a, { co: 'poloz', rzecz: id, wersja: q.wersja, zmiany: { stan, opis: 'i jeszcze g' + x } }); oddaj('g' + x, true, a); dz.push(a + ' dalej +g' + x); }
      else if (t === 9) { // agent zabiera rzecz, o którą go poproszono; tę, którą widział w domu
        const q = D.rzecz(p.dom.id), l = q.cechy.stan.l.filter((e) => jest.has(e.id)), e = l[r.ile(l.length || 1)]; if (e) { const stan = kopia(q.cechy.stan); stan.l = stan.l.filter((v) => v.id !== e.id); await D.R('agent-b', { co: 'kopiuj', rzecz: q.id, zmien: { stan, opis: 'bez ' + e.id, z_wersji: q.wersja } }); oddaj(e.id, false, 'agent-b'); dz.push('agent-b-' + e.id); await Z.idz(8000, tyk, 1000); } }
      else if (t === 10) { S.zmien(w, (s) => { const i = s.l.findIndex((e) => e.id === 'd' + r.ile(2)), [e] = s.l.splice(i, i < 0 ? 0 : 1); if (e) s.l.splice(r.ile(s.l.length + 1), 0, e); }, { nazwa: 'przestawione' }); dz.push(kto + ' przestawia'); } // tylko rzeczy, których nikt nie zabiera: przestawione tu i zabrane tam to spór i zostaje
      else if (t === 11) { if (r.ile(2)) { D.zgub = 1; dz.push('zgubiona odpowiedź'); } else { D.milczy = true; await Z.idz(r.ile(3) * 40000, tyk, 1000); D.milczy = false; dz.push('dom milczał'); } }
      else if (t === 12 && U.length === 2) { // strona odświeżona albo zamknięta w pół drogi i otwarta później
        S.zamknij(); if (r.ile(2)) await Z.idz(30000, () => { const [S1, w1] = U[1 - kto]; if (1 - kto < zegarow) S1.zmien(w1, (s) => { s.czas++; }, { samo: true }); }, 1000); const N = strona(D, Z, { a: { ...S.L.wins.a.st } }, { dysk: S.dysk }); U[kto] = [N, await N.otworz('a', P, 'Gaj')]; dz.push(kto + ' odświeżona'); }
      else { const ms = [500, 3000, 25000, 70000][t % 4]; await Z.idz(ms, tyk, 1000); dz.push(ms / 1000 + 's'); }
      await obieg(4);
    }
    await Z.idz(240000, tyk, 1000); const przed = D.zapisy.length; await Z.idz(600000, tyk, 1000); assert.equal(D.zapisy.length, przed, `ziarno ${z}: zapisy w ciszy`);
    const wszedzie = [...U.map((x) => x[1].d.stan), D.rzecz(p.dom.id).cechy.stan], opis = () => `ziarno ${z}: ${dz.join(', ')} | ${wszedzie.map((s) => [...s.l.map((e) => e.id).filter((x) => x[0] !== 'm'), ...s.n].join(' ')).join(' || ')}`;
    for (const s of wszedzie) { const tu = [...s.l.map((e) => e.id), ...s.n]; assert.equal(new Set(tu).size, tu.length, 'dwa razy; ' + opis()); for (const x of jest) assert.ok(tu.includes(x), 'zginęło ' + x + '; ' + opis()); for (const x of niema) assert.ok(!tu.includes(x), 'wróciło ' + x + '; ' + opis()); assert.equal(s.moc, wszedzie[0].moc, opis()); }
    for (const [S] of U) assert.deepEqual(S.slowa.filter((x) => /^BŁĄD/.test(x[0])), [], opis());
  }
});
