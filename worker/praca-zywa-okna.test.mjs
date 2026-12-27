// Żywa praca między oknami: co umie każde narzędzie, które mówi jk.praca, choć nikt o tym w nim nie napisał. Stół: praca-zywa-stol.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { jaskinia, NARZEDZIE, reka, stan, chwila, swoja } from './praca-zywa-stol.mjs';
import { PRZYKLAD, UMOWA_PRACY } from './umowa-praca.mjs';
import { umowaOkna } from './opis.mjs';

test('ZO1. dwa okna na jedną pracę: zmiana w jednym jest w drugim, a autor narzędzia nic o drugim nie wie', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1, barwa: '#fff' })); await a.gotowe;
  const b = J.okno('b', NARZEDZIE({ moc: 1, barwa: '#fff' }), { ...J.L.wins.a.st }); await b.gotowe;
  reka(a, () => a.p.zmien('moc światła', (s) => { s.moc = 2; })); await J.spokoj();
  assert.deepEqual([stan(b), J.ZYWE.size], [{ moc: 2, barwa: '#fff' }, 1]);
  assert.deepEqual({ ...b.widzi.at(-1)[1] }, { moja: false, kto: 'ja', krok: 'moc światła', cofa: false });
  reka(b, () => b.p.zmien((s) => { s.barwa = '#f80'; })); await J.spokoj(); assert.deepEqual(stan(a), { moc: 2, barwa: '#f80' });
  assert.deepEqual([a.bledy, b.bledy], [[], []]);
});

test('ZO2. „Pod ręką”: jedno okno widzi części tego, co ręka ruszyła ostatnio, i zmienia je, choć żadne narzędzie go nie zna', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 })), b = J.okno('b', NARZEDZIE({ tlo: '#000' }, 'Scena')); await a.gotowe; await b.gotowe;
  const r = J.okno('r', "window.zmiany=[]; window.p = await jk.praca('pod-reka'); p.na((s,i)=>zmiany.push([p.nazwa, i.inna===true]));"); await r.gotowe;
  assert.deepEqual([r.p.nazwa, stan(r)], ['Lampa', { moc: 1 }]);
  b.zdarzenie('pointerdown'); b.zdarzenie('pointerup'); await J.spokoj(); assert.deepEqual([r.p.nazwa, stan(r), J.L.focus], ['Scena', { tlo: '#000' }, 'b'], 'samo dotknięcie okna wystarcza');
  J.dotknij('r'); await J.spokoj(); assert.equal(r.p.nazwa, 'Scena', 'dotknięcie panelu nie zmienia tego, na co patrzy');
  reka(r, () => r.p.zmien((s) => { s.tlo = '#123'; })); await J.spokoj();
  assert.deepEqual([stan(b), stan(a)], [{ tlo: '#123' }, { moc: 1 }]);
  assert.deepEqual(J.ZYWE.get(J.LIVE.get('b').zywa).d.kroki.map((k) => [k.nazwa, k.kto]), [['tlo: #000 → #123', 'ja']], 'krok ma nazwę, choć nikt jej nie podał');
});

test('ZO3. granicę kroku daje ręka: sto zmian w jednym pociągnięciu to jeden krok, a cofnięcie widzą wszystkie okna', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 0, n: 0 })); await a.gotowe; J.dotknij('a');
  const b = J.okno('b', NARZEDZIE({ moc: 0, n: 0 }), { ...J.L.wins.a.st }); await b.gotowe;
  reka(a, () => { for (let i = 1; i <= 100; i++) { if (i === 40) a.zdarzenie('blur'); a.zdarzenie('pointermove', { buttons: 1 }); a.p.zmien((s) => { s.moc = i; }); } }); await J.spokoj(); // klawiatura w połowie przeszła gdzie indziej
  reka(a, () => a.p.zmien((s) => { s.n = 1; })); await J.spokoj();
  const p = J.S.zywaTeraz(); assert.deepEqual(p.d.kroki.map((k) => k.nazwa), ['moc: 0 → 100', 'n: 0 → 1']);
  J.S.zywaCofnij(p); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(a), stan(b)], [{ moc: 0, n: 0 }, { moc: 0, n: 0 }]);
  J.S.zywaCofnij(p, { ponow: true }); await J.spokoj(); assert.deepEqual([stan(a), stan(b)], [{ moc: 100, n: 0 }, { moc: 100, n: 0 }]);
});

test('ZO3a. dwa puszczenia z innego okna to dwa kroki, również przy tej samej nazwie i bez pointerdown w celu', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ x: 0, y: 0 }));
  await a.gotowe; J.dotknij('a');
  const b = J.okno('b', NARZEDZIE({ x: 0, y: 0 }), { ...J.L.wins.a.st }); await b.gotowe;
  for (const n of [1, 2]) {
    a.zdarzenie('drop', { isTrusted: false }, () => {
      a.p.zmien('Kafel', s => { s.x = n; });
      a.p.zmien('Kafel', s => { s.y = n; });
    });
    await J.spokoj();
  }
  const p = J.S.zywaTeraz();
  assert.equal(p.d.kroki.length, 2);
  for (const n of [1, 0]) {
    J.S.zywaCofnij(p); await J.spokoj();
    assert.deepEqual(stan(a), { x: n, y: n });
    assert.deepEqual(stan(b), stan(a));
  }
  J.S.zywaCofnij(p, { ponow: true }); await J.spokoj();
  assert.deepEqual(stan(b), { x: 1, y: 1 });
});

test('ZO4. to, co narzędzie robi samo (zegar, animacja), nie jest krokiem: Ctrl+Z cofa ruch ręki, a zegara nie widać ani nie cofa', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 0, czas: 0 })); await a.gotowe; J.dotknij('a');
  reka(a, () => a.p.zmien((s) => { s.moc = 5; })); await J.minelo(6000);
  for (let i = 1; i < 5; i++) { a.p.samo((s) => { s.czas = i; }); await J.spokoj(); }
  const p = J.S.zywaTeraz(); assert.deepEqual(p.d.kroki.map((k) => [k.kto, k.nazwa]), [['ja', 'moc: 0 → 5']]); assert.deepEqual({ ...a.widzi.at(-1)[1] }, { moja: true, samo: true });
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(stan(a), { moc: 0, czas: 4 });
  // zegar chodzi także wtedy, gdy ręka ciągnie: cofnięcie oddaje to, co zrobiła ręka
  a.zdarzenie('pointerdown'); a.p.zmien((s) => { s.moc = 7; }); a.p.samo((s) => { s.czas = 5; }); a.zdarzenie('pointerup'); await J.minelo(6000);
  a.p.samo((s) => { s.czas = 6; }); await J.spokoj(); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(stan(a), { moc: 0, czas: 6 });
});

test('ZO5. dwa narzędzia, które się nie znają: barwa jednego idzie za barwą drugiego, liczby trzymają miejsce w zakresie, cofnięcie cofa oba', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ barwa: '#fff', moc: 0.5 }, 'Lampa', "{ moc: { od: 0, do: 1 } }")), b = J.okno('b', NARZEDZIE({ niebo: { barwa: '#000', wysokosc: 0 } }, 'Niebo', "{ 'niebo.wysokosc': { od: 0, do: 90 } }")); await a.gotowe; await b.gotowe;
  J.dotknij('b'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe;
  const od = J.LIVE.get('a').zywa;
  await r.p.polacz({ klucz: od, adres: ['barwa'] }, ['niebo', 'barwa']); await r.p.polacz({ klucz: od, adres: ['moc'] }, ['niebo', 'wysokosc']); await J.spokoj();
  assert.deepEqual(stan(b), { niebo: { barwa: '#ffffff', wysokosc: 45 } }); // skrócona barwa idzie pełna: tamto narzędzie może dopisać do niej przezroczystość
  assert.deepEqual(r.p.laczy.map((x) => x.nazwa), ['Lampa · barwa', 'Lampa · moc']);
  J.dotknij('a'); reka(a, () => a.p.zmien((s) => { s.barwa = '#f80'; s.moc = 1; })); await J.spokoj();
  assert.deepEqual(stan(b), { niebo: { barwa: '#ff8800', wysokosc: 90 } });
  J.S.zywaCofnij(J.S.zywaTeraz()); await J.spokoj(); assert.deepEqual([stan(a), stan(b)], [{ barwa: '#fff', moc: 0.5 }, { niebo: { barwa: '#ffffff', wysokosc: 45 } }]);
  await assert.rejects(r.p.polacz({ klucz: od, adres: ['moc'] }, ['barwa']), /różne rodzaje/);
  // w kółko też się zatrzyma
  J.dotknij('a'); await J.spokoj(); await r.p.polacz({ klucz: J.LIVE.get('b').zywa, adres: ['niebo', 'barwa'] }, ['barwa']); reka(a, () => a.p.zmien((s) => { s.barwa = '#123456'; })); await J.spokoj();
  assert.deepEqual([stan(a).barwa, stan(b).niebo.barwa], ['#123456', '#123456']);
});

test('ZO6. po odświeżeniu strony praca, jej kroki i połączenia są; nowe pole z nowszej wersji narzędzia dochodzi samo i nie jest krokiem', async () => {
  const dysk = new Map(), J = jaskinia({ dysk }), a = J.okno('a', NARZEDZIE({ moc: 1 })); await a.gotowe;
  reka(a, () => a.p.zmien((s) => { s.moc = 7; })); await J.spokoj(); await new Promise((r) => setTimeout(r, 300));
  const st = { ...J.L.wins.a.st }, J2 = jaskinia({ dysk }), a2 = J2.okno('a', NARZEDZIE({ moc: 1, mgla: 0.3 }), st); await a2.gotowe; J2.dotknij('a');
  assert.deepEqual(stan(a2), { moc: 7, mgla: 0.3 });
  J2.S.zywaCofnij(J2.S.zywaTeraz()); await J2.spokoj(); assert.deepEqual(stan(a2), { moc: 1, mgla: 0.3 });
});

test('ZO6b. liczba dopisana w środku jazdy (p.dopisz): stoi w scenie, w drugim oknie i w suwakach, nikt nic nie wczytuje, a co człowiek ustawił albo usunął, zostaje', async () => {
  const J = jaskinia(), O = "{ moc: { nazwa: 'Moc', od: 0, do: 9 } }", a = J.okno('a', NARZEDZIE({ moc: 1, kolo: { r: 0.4 }, zbedne: 1 }, 'Auto', O)); await a.gotowe; const b = J.okno('b', NARZEDZIE({ moc: 1, kolo: { r: 0.4 }, zbedne: 1 }, 'Auto', O), { ...J.L.wins.a.st }); await b.gotowe;
  J.dotknij('a'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; reka(a, () => a.p.zmien((s) => { s.moc = 7; delete s.zbedne; })); await J.spokoj();
  await vm.runInContext("p.dopisz({ poczatek: { moc: 1, zbedne: 1, kolo: { r: 0.4, cisnienie: 2 }, mgla: 0.3 }, opis: { mgla: { nazwa: 'Mgła', od: 0, do: 1 } } })", a); await J.spokoj();
  for (const [kto, w] of [['to okno', a], ['drugie okno', b], ['panel', r]]) assert.deepEqual(stan(w), { moc: 7, kolo: { r: 0.4, cisnienie: 2 }, mgla: 0.3 }, kto);
  for (const [kto, w] of [['to okno', a], ['panel', r]]) assert.deepEqual([Object.keys(w.p.opis).sort(), w.p.opis.mgla?.nazwa], [['mgla', 'moc'], 'Mgła'], kto);
  assert.deepEqual(J.ZYWE.get(J.LIVE.get('a').zywa).d.kroki.length, 1, 'to nie jest krok'); reka(r, () => r.p.zmien((s) => { s.mgla = 0.9; })); await J.spokoj(); assert.equal(stan(a).mgla, 0.9);
  await vm.runInContext("p.dopisz({ poczatek: { mgla: 0.1 } })", a); await J.spokoj(); assert.equal(stan(a).mgla, 0.9, 'nowa liczba początkowa nie nadpisuje tego, co stoi');
  assert.match(await vm.runInContext("p.dopisz({ poczatek: { x: 1 } }).then(() => 'weszło', (e) => e.message)", r), /tylko patrzy/); assert.deepEqual(J.slowa, []);
  // w trakcie próby nowego modułu (worker/moduly.mjs): w p.stan od razu, do sceny dopiero, gdy moduł zostaje; cofnięty nie zostawia po sobie nic
  vm.runInContext("window.__jkModuly = { proba: new Promise((ok) => { window.koniec = ok; }) }; window.q = p.dopisz({ poczatek: { moc: 1, zbedne: 1, wiatr: { sila: 3 } }, opis: { 'wiatr.sila': { nazwa: 'Wiatr' } } })", a);
  assert.deepEqual([stan(a).wiatr, 'zbedne' in stan(a), stan(b).wiatr, stan(a).moc], [{ sila: 3 }, false, undefined, 7], 'gra liczy z nowej liczby od następnej klatki'); vm.runInContext('koniec(false)', a); await vm.runInContext('q', a); await J.spokoj();
  assert.deepEqual([stan(a).wiatr, stan(b).wiatr, a.p.opis['wiatr.sila']], [undefined, undefined, undefined], 'moduł cofnięty');
  vm.runInContext("window.__jkModuly = { proba: Promise.resolve(true) }; window.q = p.dopisz({ poczatek: { wiatr: { sila: 420 } }, opis: { 'wiatr.sila': { nazwa: 'Wiatr' } } })", a); await vm.runInContext('q', a); await J.spokoj();
  assert.deepEqual([stan(a).wiatr, stan(b).wiatr, r.p.opis['wiatr.sila']?.nazwa], [{ sila: 420 }, { sila: 420 }, 'Wiatr'], 'poprawiony wchodzi ze swoją liczbą');
  const n = J.ZYWE.get(J.LIVE.get('a').zywa).poczatki.length; for (let i = 0; i < 12; i++) await vm.runInContext("p.dopisz({ poczatek: { moc: 1 } })", a); assert.equal(J.ZYWE.get(J.LIVE.get('a').zywa).poczatki.length, n, 'to samo jeszcze raz niczego nie dokłada');
});

test('ZO7. okno dostaje tylko swoją pracę: cudzego klucza nie przeczyta ani nie zmieni', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ tajne: 1 })), b = J.okno('b', NARZEDZIE({ x: 1 })); await a.gotowe; await b.gotowe;
  const k = J.LIVE.get('a').zywa, proba = (m) => vm.runInContext(`jk.pytaj('praca', ${JSON.stringify({ klucz: k, ...m })}).then(d => JSON.stringify(d), e => 'odmowa: ' + e.message)`, b);
  assert.match(await proba({ co: 'stan' }), /^odmowa/); assert.match(await proba({ co: 'kroki' }), /^odmowa/); assert.match(await proba({ co: 'cofnij' }), /^odmowa/);
  assert.equal(await proba({ co: 'zmien', w: 1, latka: [{ s: ['tajne'], b: 1, j: 2 }] }), '{"nieaktualne":true}'); await J.spokoj(); assert.deepEqual(stan(a), { tajne: 1 });
  assert.match(await vm.runInContext("jk.pytaj('praca', { co: 'zmien', klucz: p.klucz, w: 1, latka: [{ s: ['nie', 'ma'], j: 2 }] }).then(() => 'weszło', e => e.message)", b), /brak miejsca/);
  assert.deepEqual(stan(b), { x: 1 });
});

test('ZO8. zderzenie: trzy okna naraz szarpią jedną pracę z losowym opóźnieniem i wszystkie kończą w tym samym stanie', async () => {
  for (let z = 1; z <= 60; z++) {
    let s = z * 7919; const los = (n) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    const J = jaskinia({ zwloka: () => los(4) }), pocz = { a: 0, b: 0, lista: [1, 2, 3], w: { c: 0 } }, a = J.okno('a', NARZEDZIE(pocz)); await a.gotowe;
    const b = J.okno('b', NARZEDZIE(pocz), { ...J.L.wins.a.st }); await b.gotowe; J.dotknij('a'); const r = J.okno('r', "window.widzi=[]; window.p = await jk.praca('pod-reka');"); await r.gotowe;
    let dodane = 0;
    for (let i = 0; i < 40; i++) {
      const w = [a, b, r][los(3)], v = los(1000);
      reka(w, () => { const t = los(5); if (t < 2) w.p.zmien((q) => { q[t ? 'a' : 'b'] = v; }); else if (t === 2) { dodane++; w.p.zmien((q) => { q.lista.push(v); }); } else if (t === 3) w.p.zmien((q) => { q.w.c = v; }); else if (los(3) === 0) J.S.zywaCofnij(J.S.zywaTeraz()); else w.p.zmien((q) => { q.a++; }); });
      if (los(2)) await chwila(los(5));
    }
    await J.spokoj();
    const prawda = JSON.parse(JSON.stringify(J.S.zywaTeraz().d.stan));
    assert.deepEqual([stan(a), stan(b), stan(r)], [prawda, prawda, prawda], 'bieg ' + z);
    assert.deepEqual([...a.bledy, ...b.bledy, ...r.bledy], [], 'bieg ' + z); assert.ok(dodane > 0);
  }
});

test('ZO9. p.zmien nie da się użyć tak, żeby skasowało pracę: brak nazwy, brak funkcji i zły stan kończą się słowem, nie pustką', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 })); await a.gotowe;
  reka(a, () => { a.p.zmien(null, (s) => { s.moc = 2; }); a.p.zmien(undefined, (s) => { s.moc++; }); }); await J.spokoj(); assert.deepEqual([stan(a), a.bledy], [{ moc: 3 }, []]);
  for (const zle of [[], [null], ['nazwa'], ['nazwa', null], ['nazwa', 5], [7]]) assert.equal(a.p.zmien(...zle), false); await J.spokoj();
  assert.deepEqual([stan(a), a.bledy.length], [{ moc: 3 }, 6]);
  reka(a, () => a.p.zmien('od nowa', { moc: 9, x: [1] })); await J.spokoj(); assert.deepEqual(stan(a), { moc: 9, x: [1] });
});

test('ZO10. przykład z umowy działa tak, jak stoi: agent, który go skopiuje, dostaje okno z cofaniem, a umowa zaczyna się od niego', async () => {
  const skrypt = /<script>([\s\S]*)<\/script>/.exec(PRZYKLAD)[1], J = jaskinia(), plotno = { clientWidth: 100, clientHeight: 100, getContext: () => ({ fillRect() { a.rysowan = (a.rysowan || 0) + 1; }, createRadialGradient: () => ({ addColorStop() {} }) }) };
  const a = J.okno('a', 'await new Promise(r => { start = r; });'); a.document.getElementById = () => plotno; a.devicePixelRatio = 1; vm.runInContext(skrypt, a); await J.spokoj(); J.dotknij('a');
  assert.deepEqual(a.bledy, []); const przed = a.rysowan; assert.ok(przed > 0, 'narysowało się samo');
  a.zdarzenie('pointerdown'); for (let i = 1; i < 9; i++) plotno.onpointermove({ buttons: 1, offsetX: 50 + i, offsetY: 30 }); a.zdarzenie('pointerup'); await J.spokoj();
  const p = J.S.zywaTeraz(); assert.deepEqual([p.d.kroki.length, p.d.stan.miejsce], [1, { x: 0.58, y: 0.3 }]); assert.ok(a.rysowan > przed + 8);
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(p.d.stan.miejsce, { x: 0.5, y: 0.6 });
  const u = umowaOkna(); assert.ok(u.indexOf('ZACZNIJ TUTAJ') < 80 && u.includes(PRZYKLAD) && UMOWA_PRACY.join('\n').length < 7000, 'krótko i na początku');
});

test('ZO11. połączenie mówi, o którą rzecz z listy chodzi, i trzyma się jej, gdy lista się przesunie', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ barwy: [{ id: 'k', nazwa: 'Kamień', barwa: '#111111' }, { id: 'm', nazwa: 'Mech', barwa: '#222222' }] }, 'Paleta')), b = J.okno('b', NARZEDZIE({ gory: '#000000' }, 'Niebo')); await a.gotowe; await b.gotowe;
  J.dotknij('b'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; await r.p.polacz({ klucz: J.LIVE.get('a').zywa, adres: ['barwy', '#m', 'barwa'] }, ['gory']); await J.spokoj();
  assert.deepEqual([stan(b).gory, r.p.laczy[0].nazwa], ['#222222', 'Paleta · Mech · barwa']);
  reka(a, () => a.p.zmien((s) => { s.barwy.unshift({ id: 'z', nazwa: 'Nowa', barwa: '#999999' }); })); await J.spokoj(); assert.equal(stan(b).gory, '#222222');
  reka(a, () => a.p.zmien((s) => { s.barwy.find((x) => x.id === 'm').barwa = '#333333'; })); await J.spokoj(); assert.equal(stan(b).gory, '#333333');
});

test('ZO12. praca, której przeglądarka nie oddała, nie zostaje nadpisana początkiem: okno mówi o tym i niczego nie zapisuje', async () => {
  const dysk = new Map([['p-stara1', 'zepsuty']]), J = jaskinia({ dysk }), a = J.okno('a', NARZEDZIE({ moc: 1 }), { zywa: 'p-stara1' }); await a.gotowe;
  reka(a, () => a.p.zmien((s) => { s.moc = 9; })); await J.spokoj(); for (const p of J.ZYWE.values()) J.S.zapisz(p);
  assert.deepEqual([stan(a), J.slowa, dysk.get('p-stara1'), J.L.wins.a.st.zywa], [{ moc: 9 }, ['nie oddaje'], 'zepsuty', 'p-stara1']);
});

test('ZO13. funkcja, data albo liczba bez końca w stanie: okno mówi to od razu, nic nie wchodzi i praca idzie dalej', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 })); await a.gotowe;
  for (const zle of ['s.f = () => 1', 's.kiedy = new Date()', 's.moc = 1 / 0', 's.moc = NaN', 's.m = new Map()', 's.d = new Uint8Array(3)', 's.nic.x = 1']) reka(a, () => vm.runInContext('p.zmien((s) => { ' + zle + '; })', a));
  await J.spokoj(); assert.deepEqual([stan(a), a.bledy.length], [{ moc: 1 }, 7]); assert.match(a.bledy[1], /Date.*kiedy.*zwykły JSON/);
  reka(a, () => a.p.zmien((s) => { s.moc = 2; })); await J.spokoj(); assert.deepEqual([stan(a), J.S.zywaTeraz().d.stan], [{ moc: 2 }, { moc: 2 }]);
  const b = J.okno('b', "window.p = await jk.praca({ poczatek: { f() {} } });"); await assert.rejects(b.gotowe, /zwykły JSON/);
});

test('ZO14. kto oddaje nowy stan zamiast zmieniać kopię, też jest zrozumiany; to, co funkcja oddała przy okazji, stanem się nie staje', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1, l: [1, 2, 3], g: { x: 1 } })); await a.gotowe;
  reka(a, () => vm.runInContext('p.zmien((s) => ({ ...s, moc: 5 }))', a)); await J.spokoj(); assert.deepEqual(stan(a), { moc: 5, l: [1, 2, 3], g: { x: 1 } });
  reka(a, () => vm.runInContext('p.zmien((s) => s.l.splice(0, 1)); p.zmien((s) => s.l.push(9)); p.zmien((s) => (s.g = { x: 2 })); p.zmien((s) => s.g); p.zmien((s) => s.l.filter((x) => x > 5));', a)); await J.spokoj();
  assert.deepEqual([stan(a), a.bledy], [{ moc: 5, l: [2, 3, 9], g: { x: 2 } }, []]);
});

test('ZO15. pierwszy gest po restarcie narzędzia jest nowym krokiem, a panel po odświeżeniu patrzy na tę samą pracę co przed nim', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 })); await a.gotowe; reka(a, () => a.p.zmien((s) => { s.moc = 2; })); await J.spokoj(); await new Promise((r) => setTimeout(r, 5));
  const st = J.L.wins.a.st, a2 = J.okno('a', NARZEDZIE({ moc: 1 }), st); await a2.gotowe; reka(a2, () => a2.p.zmien((s) => { s.moc = 3; })); await J.spokoj();
  assert.deepEqual(J.ZYWE.get(st.zywa).d.kroki.map((k) => k.nazwa), ['moc: 1 → 2', 'moc: 2 → 3']);
  const K = jaskinia({ ostatnia: swoja('druga') }), x = K.okno('x', NARZEDZIE({ a: 1 }, 'Pierwsza'), { zywa: swoja('pierwsza') }); await x.gotowe; const y = K.okno('y', NARZEDZIE({ b: 1 }, 'Druga'), { zywa: swoja('druga') }); await y.gotowe;
  assert.equal(K.S.reka(), swoja('druga'));
});

test('ZO16. panel idzie za ręką albo zostaje przy pracy, którą mu wskazano, także po odświeżeniu, gdy ona wstanie po nim', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 })), b = J.okno('b', NARZEDZIE({ tlo: '#000' }, 'Scena')); await a.gotowe; await b.gotowe; J.dotknij('a');
  const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; const st = J.L.wins.r.st, uklad = () => J.S.zywaUklad(J.LIVE.get('r'), st);
  st.zywaPrzy = J.LIVE.get('a').zywa; uklad(); J.dotknij('b'); await J.spokoj(); assert.equal(r.p.nazwa, 'Lampa', 'zostaje');
  reka(r, () => r.p.zmien((s) => { s.moc = 5; })); reka(b, () => b.p.zmien((s) => { s.tlo = '#123456'; })); await J.spokoj(); assert.deepEqual([stan(a), stan(b), stan(r)], [{ moc: 5 }, { tlo: '#123456' }, { moc: 5 }]);
  delete st.zywaPrzy; uklad(); await J.spokoj(); assert.deepEqual([r.p.nazwa, r.bledy], ['Scena', []], 'znowu za ręką');
  const K = jaskinia(), q = K.okno('r', "window.p = await jk.praca('pod-reka');", { zywaPrzy: swoja('dawna') }); await q.gotowe; const x = K.okno('x', NARZEDZIE({ x: 1 }, 'Inna')); await x.gotowe; K.dotknij('x'); await K.spokoj(); assert.equal(q.p.nazwa, 'Inna');
  const y = K.okno('y', NARZEDZIE({ y: 1 }, 'Dawna'), { zywa: swoja('dawna') }); await y.gotowe; await K.spokoj(); assert.equal(q.p.nazwa, 'Dawna');
});

test('ZO17. duża praca: jeden ruch kopiuje tylko to, czego dotknął, a structuredClone rzeczy ze stanu działa jak zawsze', async () => {
  const J = jaskinia(), a = J.okno('a', "const l = []; for (let i = 0; i < 4000; i++) l.push({ id: 'k' + i, x: i, barwa: '#ffffff' }); window.p = await jk.praca({ nazwa: 'Mapa', poczatek: { klocki: l, wybrany: null } });"); await a.gotowe; J.dotknij('a'); const s0 = a.p.stan;
  reka(a, () => a.p.zmien((s) => { s.klocki.find((k) => k.id === 'k2000').x = -1; })); assert.deepEqual([a.p.stan.klocki[2000].x, a.p.stan.klocki[1999] === s0.klocki[1999], s0.klocki[2000].x], [-1, true, 2000]);
  reka(a, () => vm.runInContext("p.zmien('Powielony', (s) => { const k = structuredClone(s.klocki[7]); k.id = 'nowy'; s.klocki.push(k); s.wybrany = structuredClone({ kto: s.klocki[8] }).kto.id; })", a)); await J.spokoj();
  assert.deepEqual([a.bledy, { ...a.p.stan.klocki.at(-1) }, a.p.stan.wybrany, J.S.zywaTeraz().d.stan.klocki.length], [[], { id: 'nowy', x: 7, barwa: '#ffffff' }, 'k8', 4001]);
});

test('ZO18. literówka w polu jk.praca mówi, czego nie zna i co zna, a narzędzie działa dalej', async () => {
  const J = jaskinia(), a = J.okno('a', "window.p = await jk.praca({ nazwa: 'L', poczatki: { moc: 1 }, opisy: {}, poczatek: { n: 2 } });"); await a.gotowe; await J.spokoj();
  assert.deepEqual([stan(a), a.bledy], [{ n: 2 }, ['jk.praca: nie znam pól: poczatki, opisy; znam: nazwa, poczatek, opis, format, czyta, widok, ktora, umie, programy, scena, zmieniam']]);
});

// „Pod ręką” naprawdę, na tyle strony, ile jej trzeba, żeby narysowała części
const PANEL = /<script>([\s\S]*)<\/script>/.exec(readFileSync(new URL('../public/narzedzia/pod-reka/guest.html', import.meta.url), 'utf8'))[1];
function panel(J) {
  const el = (tag) => ({ tag, children: [], dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }, textContent: '', setAttribute() {}, append(...d) { this.children.push(...d); }, replaceChildren(...d) { this.children = d; } });
  const main = el('main'), inne = new Map([['#m', main]]), w = J.okno('r', 'await new Promise(r => { start = r; });');
  Object.assign(w.document, { createElement: el, querySelector: (s) => (s === '#m :active' ? null : inne.get(s) || inne.set(s, el(s)).get(s)), querySelectorAll: () => [], body: el('body'), hasFocus: () => false });
  w.requestAnimationFrame = (f) => setTimeout(f, 0); vm.runInContext(PANEL, w);
  const slowa = (x) => (typeof x === 'string' ? [x] : x.children.length ? x.children.flatMap(slowa) : x.textContent ? [x.textContent] : []);
  return { w, napisy: () => slowa(main) };
}

test('ZO19. „Pod ręką” odróżnia rzeczy z jednej listy (imię albo numer) i nie pisze zer po przecinku', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ drzewa: [{ id: 'x', wys: 1 }, { id: 'y', wys: 0.5 }, { id: 'z', nazwa: 'Dąb', wys: 20 }], bez: [{ id: 'q', n: 0 }] }, 'Las', "{ drzewa: { nazwa: 'Drzewa' }, 'drzewa.wys': { nazwa: 'Wysokość', od: 0, do: 20, krok: 0.001 } }")); await a.gotowe; J.dotknij('a');
  const r = panel(J); await J.spokoj(); await new Promise((q) => setTimeout(q, 20)); const n = r.napisy();
  assert.deepEqual(r.w.bledy, []);
  assert.deepEqual(n.filter((x) => /^(Drzewa|Dąb)/.test(x)), ['Drzewa', 'Drzewa 1', 'Drzewa 2', 'Dąb']);
  assert.deepEqual(n.filter((x) => /^\d+(,\d+)?$/.test(x)), ['3', '1', '0,5', '20', '1', '1', '0']); // długość listy, trzy wysokości, długość drugiej, numer rzeczy bez opisu, zero
});

test('ZO20. umowa radzi trzymać w stanie samą wartość rzeczy wybranej, nie tylko jej id, i dalej jest krótka', () => {
  const u = UMOWA_PRACY.join('\n');
  assert.match(u, /wybrane[^\n]*samą wartość[^\n]*kolor: "#rrggbb"[^\n]*nie tylko id/); assert.ok(u.length < 7000, String(u.length));
});

// dwa narzędzia na jedną scenę, każde ze swoim imieniem (gosc): właściciel pracy i to, które otwiera ją drugie
const LAMPA = (opis) => `window.p = await jk.praca({ nazwa: 'Lampa', poczatek: { moc: 0.5 }, opis: ${opis} });`;
const SCENA = (opis) => `window.p = await jk.praca({ nazwa: 'Niebo', format: 'niebo/1', czyta: ['niebo/1'], poczatek: { wys: 0 }, opis: ${opis} });`;
for (const [kiedy, swoj, drugi, przed, po] of [
  ['ma swój zakres', '{ wys: { od: 0, do: 90 } }', '{ wys: { od: 0, do: 1000 } }', 45, 90],
  ['nie mówi o tej części nic', '{}', '{ wys: { od: 0, do: 90, krok: 10 } }', 0.5, 1],
]) test('ZO21. właściciel pracy ' + kiedy + ': drugie narzędzie z innym zakresem nie zmienia skali połączenia', async () => {
  const dysk = new Map(), J = jaskinia({ dysk }), a = J.okno('a', LAMPA('{ moc: { od: 0, do: 1 } }')), b = J.okno('b', SCENA(swoj)); J.LIVE.get('b').gosc = { id: 'niebo' }; await a.gotowe; await b.gotowe;
  J.dotknij('b'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; await r.p.polacz({ klucz: J.LIVE.get('a').zywa, adres: ['moc'] }, ['wys']); await J.spokoj();
  assert.equal(stan(b).wys, przed);
  const c = J.okno('c', SCENA(drugi), { ...J.L.wins.b.st }); J.LIVE.get('c').gosc = { id: 'inne' }; await c.gotowe; await J.spokoj();
  assert.deepEqual([stan(b).wys, stan(c).wys], [przed, przed], 'samo otwarcie niczego nie przestawia');
  J.dotknij('a'); reka(a, () => a.p.zmien((s) => { s.moc = 1; })); await J.spokoj(); assert.equal(stan(b).wys, po);
  // i po odświeżeniu strony
  await new Promise((q) => setTimeout(q, 300)); const J2 = jaskinia({ dysk }), a2 = J2.okno('a', LAMPA('{ moc: { od: 0, do: 1 } }'), { ...J.L.wins.a.st }), c2 = J2.okno('c', SCENA(drugi), { ...J.L.wins.c.st }); J2.LIVE.get('c').gosc = { id: 'inne' }; await a2.gotowe; await c2.gotowe;
  J2.dotknij('a'); reka(a2, () => a2.p.zmien((s) => { s.moc = 0.5; })); await J2.spokoj(); assert.deepEqual([stan(c2).wys, a2.bledy, c2.bledy], [przed, [], []]);
});

test('ZO22. gra szybsza niż dom: okno poznaje swoje narzędzie i swoją pracę, gdy lista przyjdzie później, a dom, który milczał, jest pytany jeszcze raz', async () => {
  const { readFileSync } = await import('node:fs'), kod = /\/\* <czyja-gra>[^\n]*\n([\s\S]*?)\/\* <\/czyja-gra> \*\//.exec(readFileSync(new URL('../twarz/jaskinia/52h-pokoj.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'))[1];
  const karta = { id: 'jv', zewn: true, url: 'https://jozz.github.io/JV/__experiments__/okno/', czyta: ['jv-nastawy/1'] }, stol = (listy) => {
    const s = { pytan: 0, narysowane: [], zapisane: 0, potem: [] }, guests = { list: undefined, t: 0 }, LIVE = new Map(), ZYWE = new Map();
    const readGuests = async (force) => { if (!force && guests.list) return guests.list; s.pytan++; const l = listy.shift(); if (l) { guests.list = l; guests.t = Date.now() - 10000; } return guests.list; };
    const f = new Function('location', 'guests', 'readGuests', 'arr', 'zywaFormat', 'LIVE', 'ZYWE', 'zywaZapisz', 'zywaGuzik', 'setTimeout', kod + '\nreturn { czyjaGra, graPoznaj };')({ href: 'https://dom.test/jaskinia/' }, guests, readGuests, (x) => (Array.isArray(x) ? x : []), (x) => x || null, LIVE, ZYWE, () => s.zapisane++, (id) => s.narysowane.push(id), (g) => s.potem.push(g));
    const e = { id: 'w1', url: 'https://jozz.github.io/JV/', gosc: null }; LIVE.set('w1', e); return { s, f, e, guests, ZYWE };
  };
  const a = stol([null, null, [karta]]); await a.f.czyjaGra(a.e, { format: 'jv-nastawy/1' }); assert.deepEqual([a.e.graNarz, a.s.pytan, a.s.potem.length], [null, 2, 1], 'dom milczy: gra jedzie bez karty, a pytanie wróci');
  const p = { gosc: null }; a.ZYWE.set('p-1', p); a.e.zywa = 'p-1'; await a.s.potem[0](); a.f.graPoznaj(); assert.deepEqual([a.e.graNarz, p.gosc, a.s.zapisane, a.s.narysowane], ['jv', 'jv', 1, ['w1']], 'okno i praca wiedzą, czyje są, a nagłówek rysuje się od nowa');
  const b = stol([[], [karta]]); await b.f.czyjaGra(b.e, { format: 'jv-nastawy/1' }); assert.deepEqual([b.e.graNarz, b.s.pytan], ['jv', 2], 'karta młodsza niż lista: lista jest pytana jeszcze raz');
  const c = stol([[karta]]); await c.f.czyjaGra(c.e, { format: 'jv-nastawy/1' }); await c.f.czyjaGra(c.e, { format: 'jv-nastawy/1' }); assert.deepEqual([c.e.graNarz, c.s.pytan], ['jv', 1], 'gdy lista jest, wystarcza jedno pytanie');
  const d = stol([[karta], [karta]]); d.e.url = 'https://ktos.github.io/JV/'; await d.f.czyjaGra(d.e, { format: 'jv-nastawy/1' }); d.f.graPoznaj(); assert.equal(d.e.graNarz, null, 'cudza strona nie zostaje naszą grą');
});

test('ZO23. gdzie ktoś jest: przez sieć idzie najwyżej co 90 ms, ale ostatnie słowo dochodzi zawsze, także „już mnie nie ma”', async () => {
  const kod = /\/\* <gdzie-dalej>[^\n]*\n([\s\S]*?)\/\* <\/gdzie-dalej> \*\//.exec(readFileSync(new URL('../twarz/jaskinia/52h-pokoj.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'))[1];
  let teraz = 1000, plan = []; const f = new Function('Date', 'setTimeout', kod + '\nreturn zywaGdzieDalej;')({ now: () => teraz }, (g, ms) => { plan.push([teraz + ms, g]); return plan.length; });
  const mija = (ms) => { for (const do_ = teraz + ms; ;) { plan.sort((a, b) => a[0] - b[0]); if (!plan.length || plan[0][0] > do_) { teraz = do_; return; } const [t, g] = plan.shift(); teraz = t; g(); } };
  const praca = () => { const l = []; return { l: { gdzie: (d) => l.push([teraz, d.x]) }, poszlo: l }; }, e = {}, p = praca();
  f(e, p, { x: 1 }); assert.deepEqual(p.poszlo, [[1000, 1]], 'pierwsze idzie od razu');
  for (const x of [2, 3, null]) { mija(20); f(e, p, { x }); } mija(500); assert.deepEqual(p.poszlo, [[1000, 1], [1090, null]], 'ze środka idzie ostatnie: auto znika u innych od razu, a nie po siedmiu sekundach');
  const q = praca(), s = {}; for (let i = 0; i < 31; i++) { f(s, q, { x: i }); mija(33); } mija(200); assert.ok(q.poszlo.length <= 13, String(q.poszlo.length)); assert.equal(q.poszlo.at(-1)[1], 30); for (let i = 1; i < q.poszlo.length; i++) assert.ok(q.poszlo[i][0] - q.poszlo[i - 1][0] >= 90);
  const a = praca(), b = praca(), o = {}; f(o, a, { x: 'a' }); mija(10); f(o, a, { x: 'a2' }); mija(10); f(o, b, { x: 'b' }); mija(300); assert.deepEqual([a.poszlo.map((z) => z[1]), b.poszlo.map((z) => z[1])], [['a'], ['b']], 'okno przeszło do innej pracy: jego miejsce idzie do niej, nie do tamtej');
  f({}, { l: null }, { x: 1 }); f(o, { l: null }, { x: 2 }); mija(300);
});

test('ZO24. polecenia w pracy tej przeglądarki: posłać kogoś można sto razy i to jest jeden krok, a budowanie w środku zostaje osobno', async () => {
  const J = jaskinia(), a = J.okno('a', "window.p = await jk.praca({ nazwa: 'Wyspa', poczatek: { wieza: 0, ludzie: [{ id: 'f', cel: null }] }, opis: { 'ludzie.cel': { nazwa: 'Dokąd', polecenie: true } } }); p.na(() => {});"); await a.gotowe;
  for (let i = 0; i < 100; i++) { if (i === 50) reka(a, () => a.p.zmien('wieża', (s) => { s.wieza = 5; })); reka(a, () => a.p.zmien((s) => { s.ludzie[0].cel = { x: i }; })); } await J.spokoj();
  const p = J.S.zywaTeraz(); assert.deepEqual([p.d.kroki.length, p.d.kroki[1].nazwa, stan(a).ludzie[0].cel], [2, 'wieża', { x: 99 }]); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(a).wieza, stan(a).ludzie[0].cel], [0, { x: 99 }]); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual([stan(a).ludzie[0].cel, a.bledy], [null, []], 'całe chodzenie cofa się naraz');
});

// Dziura znaleziona przez Fable'a 24 XII: narzędzie po jednym kliknięciu zwinęło całą historię układu okien właściciela
test('ZO26. okno prosi o cofnięcie całego domu: najwyżej pięć razy na pięć sekund i tylko tuż po naciśnięciu, które widziała przeglądarka', async () => {
  const kod = /function zywaCofaReka\(e\) \{\n[\s\S]*?\n\}/.exec(readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'))[0], slowa = [], S = { navigator: { userActivation: { isActive: true } }, jtoast: (x) => slowa.push(x), t: (x) => x, teraz: 1000 }; S.Date = { now: () => S.teraz }; vm.createContext(S); vm.runInContext(kod, S);
  const e = {}, ile = (n) => { let k = 0; for (let i = 0; i < n; i++) k += S.zywaCofaReka(e) ? 1 : 0; return k; };
  assert.deepEqual([ile(60), slowa.length], [5, 1]); S.teraz += 5001; assert.equal(ile(1), 1, 'ręka może cofać dalej'); assert.equal(S.zywaCofaReka({}), true, 'każde okno liczy swoje');
  S.navigator.userActivation.isActive = false; S.teraz += 60000; assert.equal(ile(10), 0, 'nikt niczego nie nacisnął'); S.navigator = {}; assert.equal(ile(10), 5, 'przeglądarka, która tego nie mówi, zostaje przy samym liczniku');
});

/* ---------- druga scena w tym samym oknie (24 XII 2026): auto stoi na mapie, którą ktoś buduje obok ---------- */
const zwykle = (x) => JSON.parse(JSON.stringify(x)), MAPA = 'a'.repeat(26), DOM = () => new Map([[MAPA, { id: MAPA, wersja: 7, cechy: { nazwa: 'Wyspa z domu', format: 'mapa-klockow/2', gosc: 'b'.repeat(26), stan: { nazwa: 'Wyspa', kolumny: { '0,0': 'p' } } } }]]);
const AUTO = NARZEDZIE({ moc: 1 }, 'Auto') + ` window.mapy = []; window.m = await jk.praca({ scena: '${MAPA}' }); m.na((s, i) => mapy.push([s.kolumny['0,0'], i.kto || (i.start ? 'start' : 'całość')]));`;
test('ZO27. auto i mapa w jednym oknie: klocek postawiony w edytorze jest pod autem od razu, a auto mapy nie zmienia', async () => {
  const J = jaskinia({ dom: DOM() }), e = J.okno('e', NARZEDZIE({ nazwa: 'Wyspa', kolumny: { '0,0': 'p' } }, 'Edytor')); await e.gotowe; J.ZYWE.get(J.LIVE.get('e').zywa).dom = { id: MAPA };
  const a = J.okno('a', AUTO); await a.gotowe; assert.deepEqual([J.ZYWE.size, a.m.nazwa, a.m.patrze, a.p.patrze], [2, 'Wyspa', true, false], 'ta sama scena, nie druga kopia');
  reka(e, () => e.p.zmien((s) => { s.kolumny['0,0'] = 'pt'; })); await J.spokoj(); assert.deepEqual([zwykle(a.mapy), stan(a)], [[['p', 'start'], ['pt', 'ja']], { moc: 1 }]);
  let tam = null; e.p.naObecnych((l) => { tam = l.map((x) => x.x); }); a.m.tu({ x: 3.5, y: 4 }); await J.spokoj(); assert.deepEqual(zwykle(tam), [{ x: 3.5, y: 4 }], 'edytor widzi, gdzie jest auto');
  assert.deepEqual([reka(a, () => a.m.zmien((s) => { s.nazwa = 'moja'; })), a.m.samo((s) => { s.nazwa = 'moja'; })], [undefined, false]); await J.spokoj(); assert.deepEqual([stan(e).nazwa, a.bledy.length, /tylko czyta/.test(a.bledy[0])], ['Wyspa', 2, true]);
  reka(a, () => a.p.zmien((s) => { s.moc = 2; })); await J.spokoj(); J.dotknij('a'); J.S.zywaCofnij(J.S.zywaTeraz()); await J.spokoj(); assert.deepEqual([stan(a), stan(e).kolumny], [{ moc: 1 }, { '0,0': 'pt' }], 'Ctrl+Z w aucie cofa auto, nie mapę');
  J.S.zywaPoPodmianie(J.LIVE.get('a')); await J.spokoj(); assert.deepEqual(zwykle(a.mapy.at(-1)), ['pt', 'całość'], 'nowa wersja gry dostaje obie');
});
test('ZO28. mapy nikt tu nie ma otwartej: przychodzi z domu, dwa okna mają jedną, przeglądarka jej nie zapisuje; złe id i obca strona słyszą „nie”', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', AUTO), b = J.okno('b', AUTO); await Promise.all([a.gotowe, b.gotowe]); const sceny = [...J.ZYWE.values()].filter((p) => p.tylkoScena);
  assert.deepEqual([sceny.length, a.m.stan.kolumny['0,0'], a.m.format, a.m.klucz === b.m.klucz], [1, 'p', 'mapa-klockow/2', true]); sceny[0].brudna = true; J.S.zapisz(sceny[0]); assert.equal(J.dysk.has(sceny[0].klucz), false);
  const c = J.okno('c', "window.b1 = await jk.praca({ scena: 'z'.repeat(26) }).catch((e) => String(e.message)); window.b2 = await jk.praca({ scena: 'krótkie' }).catch((e) => String(e.message));"); await c.gotowe; assert.deepEqual([/nie oddał/.test(c.b1), /26 znaków/.test(c.b2)], [true, true]);
  const d = J.okno('d', `await new Promise((r) => setTimeout(r, 0)); window.b1 = await jk.praca({ scena: '${MAPA}' }).catch((e) => String(e.message));`); J.LIVE.get('d').url = 'https://gdzies.example/'; await d.gotowe; assert.match(d.b1, /tylko okno z tego domu/);
});
// Maszyna, która zmienia świat, po którym jeździ (24 XII): hak bierze klocek z mapy, a dziura jest w edytorze obok
const HAK = (wiecej = '') => NARZEDZIE({ moc: 1 }, 'Auto') + ` window.mapy = []; window.m = await jk.praca({ scena: '${MAPA}', czyta: ['mapa-klockow/2'], zmieniam: true${wiecej} }); m.na((s) => mapy.push(s.kolumny['0,0'])); window.bierz = () => m.zmien('Hak: klocek w górę', (s) => { s.kolumny['0,0'] = s.kolumny['0,0'].slice(0, -1); }); window.staw = () => m.zmien('Hak: klocek na ziemię', (s) => { s.kolumny['0,0'] += 't'; });`;
const wPokoju = (p, moge = true) => Object.assign(p, { l: { gotowe: true, pchnij() {}, opis() {} }, moge });
test('ZO33. hak zmienia mapę, na której stoi: edytor obok widzi dziurę, krok ma jego nazwę, a Ctrl+Z w aucie cofa to, co było ostatnie, klocek albo moc, i nigdy kroku z edytora', async () => {
  const J = jaskinia({ dom: DOM() }), e = J.okno('e', NARZEDZIE({ nazwa: 'Wyspa', kolumny: { '0,0': 'ptt' } }, 'Edytor')); await e.gotowe; const mapa = J.ZYWE.get(J.LIVE.get('e').zywa); Object.assign(mapa, { dom: { id: MAPA }, format: 'mapa-klockow/2' });
  const a = J.okno('a', HAK()); await a.gotowe; assert.equal(a.m.zmieniam, true); J.dotknij('a'); const cofnij = async (ponow = false) => { await J.minelo(20); const r = J.S.zywaKlawisz(ponow); await J.spokoj(); return r; }, teraz = () => [stan(e).kolumny['0,0'], stan(a).moc];
  reka(a, () => a.p.zmien((s) => { s.moc = 2; })); await J.minelo(2000); reka(a, () => a.bierz()); await J.minelo(2000); assert.deepEqual([teraz(), a.m.stan.kolumny['0,0'], mapa.d.kroki.map((k) => k.nazwa)], [['pt', 2], 'pt', ['Hak: klocek w górę']]);
  assert.equal(J.S.zywaKolej(false).label, 'Hak: klocek w górę', 'strzałka u góry mówi, co cofnie'); await cofnij(); assert.deepEqual(teraz(), ['ptt', 2], 'najpierw wraca klocek'); await cofnij(); assert.deepEqual(teraz(), ['ptt', 1], 'potem moc'); await cofnij(true); assert.deepEqual(teraz(), ['ptt', 2]);
  await J.minelo(2000); reka(a, () => a.staw()); await J.minelo(2000); reka(e, () => e.p.zmien('edytor', (s) => { s.nazwa = 'Moja'; })); await J.minelo(2000); J.dotknij('a'); await cofnij(); assert.deepEqual([teraz(), stan(e).nazwa], [['ptt', 2], 'Moja'], 'późniejszy krok z edytora zostaje, choć mapa jest ta sama');
  await cofnij(true); assert.equal(stan(e).kolumny['0,0'], 'pttt', 'ponów w aucie oddaje klocek'); assert.deepEqual(a.bledy, []);
});
test('ZO34. drzwi do mapy są wąskie: bez zmieniam, bez formatu, bez ręki, z zegara gry i tam, gdzie wolno tylko patrzeć, mapa zostaje, a gra słyszy, dlaczego', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', HAK()); await a.gotowe; const mapa = [...J.ZYWE.values()].find((p) => p.tylkoScena), e = J.LIVE.get('a'), zostaje = async (co, slowo) => { await J.spokoj(); assert.equal(mapa.d.stan.kolumny['0,0'], 'p', co); assert.match(a.bledy.join(' | '), slowo, co); a.bledy.length = 0; await J.minelo(1500); };
  reka(a, () => a.bierz()); await zostaje('nie ma połączenia z domem, więc zmiana by przepadła', /tylko do patrzenia/); wPokoju(mapa, false); reka(a, () => a.bierz()); await zostaje('gość patrzy', /tylko do patrzenia/); J.S.zywaCalosc(mapa); await J.spokoj(); assert.equal(a.m.zmieniam, false, 'gra wie to z góry i może nie proponować'); mapa.moge = true; J.S.zywaCalosc(mapa); await J.spokoj(); assert.equal(a.m.zmieniam, true);
  e.reka = false; reka(a, () => a.bierz()); await zostaje('nikt niczego nie nacisnął', /kliknięto albo naciśnięto/); e.reka = true; assert.equal(a.m.samo((s) => { s.kolumny['0,0'] = ''; }), false); await zostaje('zegar gry', /tylko czyta/);
  J.S.zywaWiadomosc(e, { type: 'praca', co: 'zmien', klucz: mapa.klucz, id: 'x', w: mapa.w, samo: true, latka: [{ s: ['nazwa'], j: 'x' }] }); await zostaje('wprost, z pominięciem strony gry', /ręka, nie zegar/); mapa.l.gotowe = false; reka(a, () => a.bierz()); await zostaje('połączenie z domem zerwane', /nie ma teraz połączenia/); mapa.l.gotowe = true; reka(a, () => a.bierz()); await J.spokoj(); assert.equal(mapa.d.stan.kolumny['0,0'], '', 'a teraz wolno');
  for (const [co, kod] of [['bez zmieniam', AUTO], ['nie czyta tego formatu', HAK().replace("czyta: ['mapa-klockow/2'], ", '')]]) { const J2 = jaskinia({ dom: DOM() }), b = J2.okno('b', kod); await b.gotowe; const m2 = wPokoju([...J2.ZYWE.values()].find((p) => p.tylkoScena)); assert.equal(b.m.zmieniam, false, co); reka(b, () => b.m.zmien((s) => { s.nazwa = 'moja'; })); J2.S.zywaWiadomosc(J2.LIVE.get('b'), { type: 'praca', co: 'zmien', klucz: m2.klucz, id: 'x', w: m2.w, latka: [{ s: ['nazwa'], j: 'x' }] }); await J2.spokoj(); assert.equal(m2.d.stan.nazwa, 'Wyspa', co); }
});
// Znalazła druga linia (Fable, 24 XII), zanim drzwi weszły
test('ZO35. po kliknięciu zegar gry nie zapisuje mapy bez końca, gra bez własnej pracy też cofa klocek, a klocek w drodze do domu przeżywa otwarcie edytora', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', `window.m = await jk.praca({ scena: '${MAPA}', czyta: ['mapa-klockow/2'], zmieniam: true }); m.na(() => {}); window.pisz = (n) => m.zmien('zegar ' + n, (s) => { s.nazwa = 'n' + n; }, { krok: 'z' + n });`); await a.gotowe; const mapa = wPokoju([...J.ZYWE.values()].find((p) => p.tylkoScena)); J.dotknij('a');
  reka(a, () => a.pisz(0)); await J.minelo(50); for (let n = 1; n < 20; n++) { a.pisz(n); await J.minelo(100); } await J.spokoj(); assert.ok(mapa.d.kroki.length <= 7, 'z zegara weszło najwyżej sześć: ' + mapa.d.kroki.length); assert.ok(a.bledy.some((x) => /za często/.test(x)));
  const bylo = mapa.d.kroki.length; assert.equal(J.S.zywaKlawisz(false), true, 'nie ma własnej pracy, a Ctrl+Z i tak oddaje'); assert.equal(mapa.d.kroki.length, bylo - 1);
  const K = jaskinia({ dom: DOM() }), b = K.okno('b', HAK()); await b.gotowe; const sc = wPokoju([...K.ZYWE.values()].find((p) => p.tylkoScena)); reka(b, () => b.bierz()); await K.spokoj(); sc.l.zamknij = () => {}; sc.u = { czeka: 1, pamiec: () => null, zapis: () => sc.d.zapis(), potwierdzony: { nazwa: 'Wyspa', kolumny: { '0,0': 'p' } }, get stan() { return sc.d.stan; } };
  const e = K.okno('e', NARZEDZIE({ nazwa: 'Wyspa', kolumny: { '0,0': 'p' } }, 'Edytor')); await e.gotowe; const p = K.ZYWE.get(K.LIVE.get('e').zywa); Object.assign(p, { dom: { id: MAPA }, format: 'mapa-klockow/2' }); K.S.zywaPrzejmijSceny(p); await K.spokoj(); assert.ok(K.ZYWE.has(sc.klucz), 'scena czeka, aż ruch dojdzie');
  K.S.zywaPrzejmijSceny(p, 20); await K.spokoj(); assert.deepEqual([K.ZYWE.has(sc.klucz), stan(e).kolumny['0,0'], b.m.stan.kolumny['0,0']], [false, '', ''], 'nie doszedł, więc przechodzi z ręki');
});
// Do 25 XII m.zmien mówiło „tak” także o zmianie, której mapa nigdy nie weźmie: hak trzymał wtedy klocek, który dalej stał na wyspie
test('ZO37. zmiana mapy, która nie wejdzie, oddaje false: bez ręki, z zegara gry i w odpowiedzi na cudzą zmianę; gdy dom odmówi dopiero po chwili, mapa sama wraca, a gra to słyszy', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', HAK() + " window.odp = []; p.na((s, i) => { if (i.kto) odp.push(bierz()); });"); await a.gotowe; const mapa = wPokoju([...J.ZYWE.values()].find((p) => p.tylkoScena)), teraz = async () => { await J.spokoj(); return [mapa.d.stan.kolumny['0,0'], a.m.stan.kolumny['0,0']]; };
  assert.deepEqual([a.bierz(), await teraz()], [false, ['p', 'p']], 'nikt w tym oknie niczego jeszcze nie dotknął'); assert.match(a.bledy.join(' | '), /kliknięto albo naciśnięto/); a.bledy.length = 0;
  reka(a, () => {}); await J.minelo(12000); assert.deepEqual([a.bierz(), await teraz()], [false, ['p', 'p']], 'ręka była tu dwanaście sekund temu, a dom czeka dziesięć');
  J.dotknij('a'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; reka(a, () => {}); reka(r, () => r.p.zmien((s) => { s.moc = 2; })); await J.spokoj(); assert.equal(a.p.stan.moc, 2);
  assert.deepEqual([[...a.odp], await teraz()], [[false], ['p', 'p']], 'to nie ręka, tylko odpowiedź na cudzy suwak'); assert.match(a.bledy.join(' | '), /ręka, nie zegar gry/); a.bledy.length = 0;
  let t; reka(a, () => { t = a.bierz(); }); assert.deepEqual([t, await teraz()], [true, ['', '']], 'a z ręki wchodzi i mówi tak'); await J.minelo(1500);
  mapa.l.gotowe = false; const przed = a.mapy.length; reka(a, () => { t = a.staw(); }); assert.deepEqual([t, a.m.stan.kolumny['0,0']], [true, 't'], 'o zerwanym połączeniu okno jeszcze nie wie'); assert.deepEqual(await teraz(), ['', '']); assert.deepEqual([...a.mapy].slice(przed), ['t', ''], 'gra dostaje klocek i zaraz jego brak');
});
test('ZO29. gra, która mapy jeszcze nie wybrała, dostaje „nie”, a nie własną pracę pod nazwą mapy; okno, które tylko czyta scenę, też się wita', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', NARZEDZIE({ moc: 1 }, 'Auto') + " window.zle = []; for (const scena of [undefined, null, '', 7]) zle.push(await jk.praca({ scena }).then((m) => m.klucz, (e) => 'nie: ' + e.message));"); await a.gotowe;
  assert.ok([...a.zle].every((x) => /^nie: .*26 znaków/.test(x)), String(a.zle)); assert.deepEqual([stan(a), J.ZYWE.size], [{ moc: 1 }, 1]);
  const powitania = []; const c = J.okno('c', `window.m = await jk.praca({ scena: '${MAPA}' });`); c.parent.postMessage = ((f) => (m) => { if (m.type === 'hello') powitania.push([m.name, [...m.umie]]); return f(m); })(c.parent.postMessage); await c.gotowe; await new Promise((r) => setTimeout(r, 700)); assert.equal(powitania.length, 1, 'sama scena: też „jestem gotowy”');
  const b = J.okno('b', `window.m = await jk.praca({ scena: '${MAPA}' }); await new Promise((r) => setTimeout(r, 700)); window.p = await jk.praca({ nazwa: 'Gra', poczatek: { a: 1 }, umie: ['play'] }); p.na(() => {});`), pow2 = []; b.parent.postMessage = ((f) => (m) => { if (m.type === 'hello') pow2.push([m.name, [...m.umie]]); return f(m); })(b.parent.postMessage); await b.gotowe; await new Promise((r) => setTimeout(r, 50)); assert.deepEqual(pow2.at(-1), ['Gra', ['play']], 'własna praca mówi potem, co umie');
});
test('ZO30. najpierw gra, potem edytor tej mapy: dalej jeden dokument, a klocek jest pod kołami także bez sieci', async () => {
  const J = jaskinia({ dom: DOM() }), a = J.okno('a', AUTO); await a.gotowe; const stary = a.m.klucz, e = J.okno('e', NARZEDZIE({ nazwa: '', kolumny: {} }, 'Edytor'), { zywaDom: MAPA }); await e.gotowe; await J.spokoj();
  assert.deepEqual([J.ZYWE.has(stary), a.m.klucz === e.p.klucz, J.ZYWE.size, a.m.stan.kolumny['0,0']], [false, true, 2, 'p']); reka(e, () => e.p.zmien((s) => { s.kolumny['0,0'] = 'ptt'; })); await J.spokoj(); assert.equal(a.m.stan.kolumny['0,0'], 'ptt'); assert.deepEqual(a.bledy, []);
  const b = J.okno('b', AUTO); await b.gotowe; assert.equal(b.m.klucz, e.p.klucz, 'następna gra wchodzi od razu do tego samego');
});
test('ZO31. scenę, której gra już nie potrzebuje, oddaje; naraz trzyma najwyżej osiem', async () => {
  const id = (n) => 'abcdefghijk'[n].repeat(26), dom = new Map(Array.from({ length: 10 }, (_, n) => [id(n), { ...DOM().get(MAPA), id: id(n) }])), J = jaskinia({ dom }), a = J.okno('a', `window.l = []; for (const c of 'abcdefgh') l.push(await jk.praca({ scena: c.repeat(26) })); window.dziewiata = await jk.praca({ scena: 'i'.repeat(26) }).catch((e) => String(e.message)); window.ile = 0; l[0].na(() => { ile++; }); await l[0].zamknij(); window.potem = await jk.praca({ scena: 'i'.repeat(26) }).then((m) => m.nazwa);`); await a.gotowe;
  assert.match(a.dziewiata, /najwyżej 8 scen/); assert.deepEqual([a.potem, a.ile, J.LIVE.get('a').sceny.size, a.l[0].klucz && J.LIVE.get('a').sceny.has(a.l[0].klucz)], ['Wyspa', 1, 8, false]);
});
test('ZO32. prawdziwy zapis w przeglądarce omija pracę, która jest tylko sceną gry', () => {
  const f = readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = f.indexOf('function zywaZapisz(p, zegnaj) {'), kod = f.slice(i, f.indexOf('\n}\n', i) + 3); let baza = 0; const zapisz = new Function('zywaBaza', 'zywaOtworzBaze', 'clearTimeout', kod + '\nreturn zywaZapisz;')(null, () => { baza++; return Promise.resolve(null); }, () => {});
  zapisz({ brudna: true, tylkoScena: true }); assert.equal(baza, 0); zapisz({ brudna: true }); assert.equal(baza, 1, 'a zwykłą pisze');
});

// Jozz, 25 XII 2026, przy kafelku Coopege sprzed suwaków: „pod ręką (…) wykrywa coopege i są suwaki, ale gra nie reaguje na zmiany”
test('ZO36. gra pod ręką bez suwaków: panel mówi to wprost, a nie udaje, że cudze suwaki są jej; projekt na belce idzie za grą, w którą się gra', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 1 }, 'Auto')); await a.gotowe; J.dotknij('a'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; assert.equal(r.p.reka ?? null, null, 'nad autem nie ma o czym mówić');
  const c = J.okno('c', ''), l = J.okno('l', ''); await c.gotowe; Object.assign(J.LIVE.get('c'), { gra: true, nazwa: 'Coopege' }); J.dotknij('c'); await J.spokoj(); assert.deepEqual([{ ...r.p.reka }, r.p.nazwa, r.p.stan.moc], [{ nazwa: 'Coopege', otwarta: true }, 'Auto', 1], 'suwaki auta zostają, tylko podpisane'); const r2 = J.okno('r2', "window.p = await jk.praca('pod-reka');"); await r2.gotowe; assert.equal(r2.p.reka.nazwa, 'Coopege', 'panel otwarty dopiero teraz wie to od razu'); r2.zamknij();
  await l.gotowe; J.dotknij('l'); J.dotknij('r'); await J.spokoj(); assert.equal(r.p.reka.nazwa, 'Coopege', 'lista i sam panel po drodze niczego nie zmieniają'); J.L.wins.r.st.zywaPrzy = J.LIVE.get('a').zywa; J.dotknij('a'); await J.spokoj(); J.dotknij('c'); await J.spokoj(); assert.equal(r.p.reka.nazwa, 'Coopege', 'przypięty do auta mówi to samo'); delete J.L.wins.r.st.zywaPrzy; J.dotknij('a'); await J.spokoj(); assert.equal(r.p.reka, null);
  a.zamknij(); J.dotknij('c'); await J.spokoj(); assert.deepEqual({ ...r.p.reka }, { nazwa: 'Coopege', otwarta: false }, 'okna z tą pracą już nie ma');
  J.L.wins.c = { type: 'gra', pin: 'Coopege', st: {} }; J.R.Coopege = {}; J.R.Auto = { gra: { id: 'g' } }; J.dotknij('c'); assert.equal(J.store.sel, 'Coopege'); J.L.wins.d = { type: 'gra', st: {} }; J.store.sel = 'Planeta'; J.dotknij('c'); assert.equal(J.store.sel, 'Planeta', 'okno gry, które idzie za belką, zmieniłoby grę pod ręką');
  delete J.L.wins.d; J.dotknij('l'); assert.equal(J.store.sel, 'Auto', 'gra z domu należy do projektu, którego „Zagraj” do niej prowadzi');
});

test('WP1. kto odświeży albo zaraz wróci tym samym linkiem, zastaje pracę tak, jak na nią patrzył; po dłuższej przerwie zaczyna od nowa, a okno do budowania obok nie mówi za pracę', async () => {
  const { readFileSync } = await import('node:fs'), kod = /\/\* <widok-pracy>[^\n]*\n([\s\S]*?)\/\* <\/widok-pracy> \*\//.exec(readFileSync(new URL('../twarz/jaskinia/52h-pokoj.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'))[1];
  const pam = new Map(); let teraz = 1e12; const strona = () => new Function('localStorage', 'zywaWidokKlucz', 'zywaGrupa', 'Date', kod + '\nreturn { zywaWidokZapisz, zywaWidokWez };')({ getItem: (k) => pam.get(k) ?? null, setItem: (k, v) => void pam.set(k, v) }, (e, p) => (e.zywaPatrzy ? 'patrzy:' + p.klucz : e.id) + ':' + e.gosc.id, (x) => Object.prototype.toString.call(x) === '[object Object]', { now: () => teraz });
  const e = (id, x = {}) => ({ id, gosc: { id: 'gra' }, ...x }), p = (klucz, id = 'sterowiec') => ({ klucz, zrodlo: { id } }), lot = { stoi: { x: 5, z: 7, h: 13 } };
  strona().zywaWidokZapisz(e('w1'), p('p-1'), lot); let s = strona(); assert.deepEqual(s.zywaWidokWez(e('w2'), p('p-2')), lot, 'po F5 okno i klucz są nowe, a praca ta sama');
  s.zywaWidokZapisz(e('w3'), p('p-2'), { buduje: true, drugie: true }); s.zywaWidokZapisz(e('w4'), p('p-2'), { kamera: true }); s.zywaWidokZapisz(e('w5', { zywaPatrzy: true }), p('p-2'), { panel: 1 }); s = strona(); assert.deepEqual(s.zywaWidokWez(e('w6'), p('p-3')), lot, 'podnośnik obok, kamera i panel mają swój widok');
  assert.deepEqual(s.zywaWidokWez(e('w3'), p('p-2')), { buduje: true, drugie: true }, 'okno, które stoi, ma swój własny'); assert.equal(s.zywaWidokWez(e('w7'), p('p-4', 'dron')), null); assert.equal(s.zywaWidokWez(e('w7', { gosc: { id: 'edytor' } }), p('p-3')), null, 'inne narzędzie patrzy po swojemu'); assert.equal(s.zywaWidokWez(e('w8', { zywaPatrzy: true }), p('p-9')), null);
  teraz += 46 * 60000; assert.equal(s.zywaWidokWez(e('w9'), p('p-5')), null, 'kto wraca później, zaczyna od startu'); assert.deepEqual(s.zywaWidokWez(e('w1'), p('p-1')), lot, 'okno, które przetrwało, dalej pamięta'); teraz -= 9e9; assert.equal(s.zywaWidokWez(e('w9'), p('p-5')), null, 'cofnięty zegar nie robi z dawnego świeżego');
  for (const zly of ['{', '7', '{"praca:sterowiec:gra":7}', '{"praca:sterowiec:gra":{"t":1,"w":"x"}}']) { pam.set('jaskinia:widoki', zly); assert.equal(strona().zywaWidokWez(e('w9'), p('p-5')), null, zly); }
  const w = strona(); for (let i = 0; i < 300; i++) w.zywaWidokZapisz(e('o' + i), p('k' + i, 'r' + i), lot); assert.ok(Object.keys(JSON.parse(pam.get('jaskinia:widoki'))).length <= 120);
});

// Nagranie Jozza z 26 XII: „Na cały ekran”, a świat zaczął się od nowa. Jaskinia stała w dwóch kartach i każda założyła w tym samym oknie własną, pustą pracę.
test('ZO40. to samo okno otwarte w dwóch kartach zaczyna jedną pracę, nie dwie, a „Nowa praca w tym oknie” dalej daje nową', async () => {
  const dysk = new Map(), A = jaskinia({ dysk }), B = jaskinia({ dysk }), a = A.okno('w1', NARZEDZIE({ moc: 1 })), b = B.okno('w1', NARZEDZIE({ moc: 1 })); await a.gotowe; await b.gotowe; const k = A.L.wins.w1.st.zywa;
  assert.equal(B.L.wins.w1.st.zywa, k); assert.match(k, /^p-[a-z0-9]{6,24}$/); reka(a, () => a.p.zmien((s) => { s.moc = 7; })); await A.spokoj(); const p = A.ZYWE.get(k); p.brudna = true; A.S.zapisz(p);
  const C = jaskinia({ dysk }), c = C.okno('w1', NARZEDZIE({ moc: 1 })); await c.gotowe; assert.deepEqual(stan(c), { moc: 7 }, 'karta, która doszła później, ma to, co zrobiła ręka w pierwszej');
  const inne = [['w2', {}], ['w1', { nr: 1, nowaPraca: 1 }], ['w1', { zywaDom: 'q'.repeat(26) }]]; for (const [id, st] of inne) { const D = jaskinia({ dysk: new Map() }); const d = D.okno(id, NARZEDZIE({ moc: 1 }), st); await d.gotowe.catch(() => {}); assert.notEqual(D.L.wins[id].st.zywa, k, id + JSON.stringify(st)); }
});

test('ZO41. układ z drugiej karty, który zgubił albo podmienił numer pracy, nie zabiera okna temu, co w nim gra', async () => {
  const J = jaskinia(), a = J.okno('w1', NARZEDZIE({ moc: 1 })); await a.gotowe; const e = J.LIVE.get('w1'), k = e.zywa, uklad = async (st) => { J.L.wins.w1 = { st }; J.S.zywaUklad(e, st); await J.spokoj(); return [J.L.wins.w1.st.zywa, J.slowa.length]; };
  assert.deepEqual(await uklad({}), [k, 0], 'numer zgubiony po drodze wraca'); assert.deepEqual(await uklad({ zywa: 'p-obcapusta1' }), [k, 0], 'numeru, którego nikt nie zna, okno nie słucha');
  assert.deepEqual(await uklad({ zywa: 'p-obcapusta1' }), ['p-obcapusta1', 0], 'odpowiada raz, żeby dwie strony nie poprawiały się bez końca'); reka(a, () => a.p.zmien((s) => { s.moc = 3; })); await J.spokoj(); assert.deepEqual(stan(a), { moc: 3 });
  assert.deepEqual(await uklad({ nr: 1, nowaPraca: 'tele' }), [undefined, 0], 'o nową pracę poprosiła ręka na innym urządzeniu: tu nic się nie rusza'); assert.deepEqual(await uklad({ nr: 2, nowaPraca: 'stol' }), [undefined, 1], 'a w drugiej karcie tej przeglądarki: okno idzie za ręką'); const K = jaskinia(), b = K.okno('w1', NARZEDZIE({ moc: 1 })); await b.gotowe; const st = { zywaDom: 'q'.repeat(26) }; K.L.wins.w1 = { st }; K.S.zywaUklad(K.LIVE.get('w1'), st); assert.equal(K.slowa.length, 1, 'inna rzecz z domu to wybór ręki');
});

test('ZO42. układ podmieniony w chwili, gdy narzędzie czeka na swoją pracę: numer trafia do nowego układu, nie do starego', async () => {
  let pusc = null; const J = jaskinia({ dysk: { has: () => true, get: () => null, set() {} } }), stary = { st: {} }; void pusc; J.L.wins.w1 = stary; const a = J.okno('w1', NARZEDZIE({ moc: 1 })), podmien = J.L.wins.w1; J.L.wins.w1 = { st: {} }; await a.gotowe; assert.equal(podmien.st.zywa, undefined); assert.equal(J.L.wins.w1.st.zywa, J.LIVE.get('w1').zywa);
});

test('ZO43. „Nowa praca” po cofniętej „Nowej pracy” jest naprawdę nowa: numer liczy czas, nie krok', async () => {
  const zrodlo = readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), i = zrodlo.indexOf('function zywaWstaw(id, klucz'), L = { wins: { w1: { st: { zywa: 'p-pierwsza' } } } }; let teraz = 1e12;
  const wstaw = new Function('L', 'LIVE', 'commit', 't', 'typeOf', 'restartLive', 'ZYWE', 'zywaZnak', 'Date', zrodlo.slice(i, zrodlo.indexOf('\n}\n', i) + 3) + 'return zywaWstaw;')(L, new Map([['w1', {}]]), (_, f) => f(), (x) => x, () => ({ name: 'x' }), () => {}, new Map(), () => 'stol', { now: () => teraz });
  const przed = structuredClone(L.wins.w1); wstaw('w1', null); const a = L.wins.w1.st.nr; L.wins.w1 = structuredClone(przed); teraz += 5000; wstaw('w1', null); const b = L.wins.w1.st.nr; assert.notEqual(a, b, 'po cofnięciu ten sam numer oddałby cofniętą pracę'); wstaw('w1', null); assert.ok(L.wins.w1.st.nr > b, 'dwa razy w tej samej chwili też są różne');
});
