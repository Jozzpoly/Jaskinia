// Żywa praca między oknami: prawdziwa strona Jaskini (twarz/jaskinia/52f-zywa-praca.js, część <zywa>) rozmawia z prawdziwą stroną
// narzędzia (wstawki z klocki-goscia.mjs i klocki-praca.mjs, dokładnie te, które dostaje kod w ramce). Wiadomości idą jak w
// przeglądarce: kopią i z opóźnieniem, więc zderzenia są prawdziwe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import * as ZS from '../public/praca-zywa.mjs';
import { zKlockami } from './klocki-goscia.mjs';
import { PRZYKLAD, UMOWA_PRACY } from './umowa-praca.mjs';
import { umowaOkna } from './opis.mjs';

const twarz = readFileSync(new URL('../twarz/jaskinia/52f-zywa-praca.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const CZESC = twarz.slice(twarz.indexOf('/* <zywa>'), twarz.indexOf('/* </zywa> */'));
const WSTAWKI = [...zKlockami('<!doctype html><head></head><body><script>jk.praca({})</script>').matchAll(/<script id="(jaskinia-okno|jaskinia-praca)">([\s\S]*?)<\/script>/g)].map((m) => m[2]);
const chwila = async (n = 0) => { do await new Promise((r) => setImmediate(r)); while (n-- > 0); }; // n obiegów pętli zdarzeń, nie milisekund: zegar Windows ma 15 ms

function jaskinia({ zwloka = () => 0, dysk = new Map(), ostatnia = null } = {}) {
  let leci = 0; const slowa = []; const L = { wins: {}, focus: null }, LIVE = new Map(), narzedzia = new Map();
  const g = { ZS, ZYWE: new Map(), ZYWA_KLUCZ: /^p-[a-z0-9]{6,24}$/, zywaReka: null, zywaSerce: async () => ZS, LIVE, L, oknoStan: (id) => L.wins[id] || null, persist() {}, arr: (x) => (Array.isArray(x) ? x : []),
    lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), uid: (p) => p + Math.random().toString(36).slice(2), winTitle: (id) => 'okno ' + id, focusWin: (id) => { L.focus = id; S.zywaFokus(id); }, zywaGuziki() {}, zywaGuzik() {}, zywaOstatnia: ostatnia, ramkaReki: null, zywaPoruszona() {}, zywaStanZDomu: async () => undefined, zywaNiePrzyszla() {}, zywaSluchajDomu() {}, zywaPamietajReke() {},
    zywaCzytaj: async (k) => { if (dysk.get(k) === 'zepsuty') throw new Error('nie oddaje'); return dysk.has(k) ? structuredClone(dysk.get(k)) : null; }, zywaNieOdczytana: (e, err) => slowa.push(err.message),
    zywaZapisz(p) { clearTimeout(p.tm); p.tm = 0; if (!p.brudna || p.bezZapisu) return; dysk.set(p.klucz, structuredClone({ klucz: p.klucz, laczy: p.laczy, zapis: p.d.zapis(), kiedy: Date.now() })); p.brudna = false; },
    liveTalk(e, m) { const kopia = structuredClone({ jaskinia: 1, ...m }); leci++; e.kolejka = e.kolejka.then(() => chwila(zwloka())).then(() => { leci--; e.daj(kopia); }); } };
  const S = new Function(...Object.keys(g), CZESC + '\nreturn { zywaWiadomosc, zywaFokus, zywaCofnij, zywaTeraz, zapisz: (p) => zywaZapisz(p), reka: () => zywaReka };')(...Object.values(g));
  // jedno okno: własny świat (vm) z wstawkami domu i kodem autora
  function okno(id, kod, st = {}) {
    L.wins[id] = { st }; const slucha = {}, bledy = [];
    const e = { id, kolejka: Promise.resolve(), gosc: { id: 'g' }, daj: (m) => { if (m.type === 'result' && !m.ok) bledy.push(m.error); (slucha.message || []).forEach((f) => f({ source: parent, data: m })); } };
    let doGory = Promise.resolve();
    const parent = { postMessage: (m) => { const k = structuredClone(m); leci++; doGory = doGory.then(() => chwila(zwloka())).then(() => { leci--; if (k.type === 'blad') bledy.push(k.tekst); if (k.type === 'praca') return void S.zywaWiadomosc(e, k); }); } };
    const w = { parent, addEventListener: (n, f) => (slucha[n] ||= []).push(f), removeEventListener() {}, document: { addEventListener() {}, activeElement: null }, getSelection: () => null, setTimeout, clearTimeout, structuredClone, console, Date };
    w.window = w; vm.createContext(w); for (const s of WSTAWKI) vm.runInContext(s, w);
    LIVE.set(id, e); narzedzia.set(id, w); w.bledy = bledy;
    w.zdarzenie = (n, x = {}) => (slucha[n] || []).forEach((f) => f({ type: n, ...x }));
    w.gotowe = vm.runInContext('(async()=>{' + kod + '})()', w);
    w.zamknij = () => { LIVE.delete(id); delete L.wins[id]; };
    return w;
  }
  const spokoj = async () => { for (let cicho = 0; cicho < 6;) { await chwila(1); cicho = leci ? 0 : cicho + 1; } }; // cisza: nic nie jest w drodze
  return { S, L, LIVE, okno, spokoj, dysk, slowa, ZYWE: g.ZYWE, dotknij: (id) => { L.focus = id; S.zywaFokus(id); } };
}
const NARZEDZIE = (pocz, nazwa = 'Lampa', opis = '{}') => `window.widzi=[]; window.p = await jk.praca({ nazwa: '${nazwa}', poczatek: ${JSON.stringify(pocz)}, opis: ${opis} }); p.na((s, i) => widzi.push([JSON.parse(JSON.stringify(s)), i]));`;
const reka = (w, f) => { w.zdarzenie('pointerdown'); f(); w.zdarzenie('pointerup'); };
const stan = (w) => JSON.parse(JSON.stringify(w.p.stan));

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

test('ZO4. to, co narzędzie robi samo (zegar, animacja), nie jest krokiem ręki: Ctrl+Z cofa jego ruch, nie ruch zegara', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ moc: 0, czas: 0 })); await a.gotowe; J.dotknij('a');
  const D = class extends Date { static now() { return Date.now() + a.przesun; } }; a.przesun = 0; a.Date = D;
  reka(a, () => a.p.zmien((s) => { s.moc = 5; })); await J.spokoj(); await new Promise((r) => setTimeout(r, 40)); a.przesun = 5000;
  for (let i = 1; i < 5; i++) { a.p.zmien((s) => { s.czas = i; }); await J.spokoj(); }
  const p = J.S.zywaTeraz(); assert.deepEqual(p.d.kroki.map((k) => k.kto), ['ja', 'samo'], 'ruchy zegara łączą się w jeden');
  J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(stan(a), { moc: 0, czas: 4 });
  // zegar chodzi także wtedy, gdy ręka ciągnie: cofnięcie oddaje to, co zrobiła ręka, a zegara nie cofa
  a.przesun = 9000; a.zdarzenie('pointerdown'); a.p.zmien((s) => { s.moc = 7; s.czas = 5; }); a.zdarzenie('pointerup'); await J.spokoj(); await new Promise((r) => setTimeout(r, 40)); a.przesun = 15000;
  a.p.zmien((s) => { s.czas = 6; }); await J.spokoj(); J.S.zywaCofnij(p); await J.spokoj(); assert.deepEqual(stan(a), { moc: 0, czas: 6 });
});

test('ZO5. dwa narzędzia, które się nie znają: barwa jednego idzie za barwą drugiego, liczby trzymają miejsce w zakresie, cofnięcie cofa oba', async () => {
  const J = jaskinia(), a = J.okno('a', NARZEDZIE({ barwa: '#fff', moc: 0.5 }, 'Lampa', "{ moc: { od: 0, do: 1 } }")), b = J.okno('b', NARZEDZIE({ niebo: { barwa: '#000', wysokosc: 0 } }, 'Niebo', "{ 'niebo.wysokosc': { od: 0, do: 90 } }")); await a.gotowe; await b.gotowe;
  J.dotknij('b'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe;
  const od = J.LIVE.get('a').zywa;
  await r.p.polacz({ klucz: od, adres: ['barwa'] }, ['niebo', 'barwa']); await r.p.polacz({ klucz: od, adres: ['moc'] }, ['niebo', 'wysokosc']); await J.spokoj();
  assert.deepEqual(stan(b), { niebo: { barwa: '#fff', wysokosc: 45 } }); assert.deepEqual(r.p.laczy.map((x) => x.nazwa), ['Lampa · barwa', 'Lampa · moc']);
  J.dotknij('a'); reka(a, () => a.p.zmien((s) => { s.barwa = '#f80'; s.moc = 1; })); await J.spokoj();
  assert.deepEqual(stan(b), { niebo: { barwa: '#f80', wysokosc: 90 } });
  J.S.zywaCofnij(J.S.zywaTeraz()); await J.spokoj(); assert.deepEqual([stan(a), stan(b)], [{ barwa: '#fff', moc: 0.5 }, { niebo: { barwa: '#fff', wysokosc: 45 } }]);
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
  const K = jaskinia({ ostatnia: 'p-druga1' }), x = K.okno('x', NARZEDZIE({ a: 1 }, 'Pierwsza'), { zywa: 'p-pierw1' }); await x.gotowe; const y = K.okno('y', NARZEDZIE({ b: 1 }, 'Druga'), { zywa: 'p-druga1' }); await y.gotowe;
  assert.equal(K.S.reka(), 'p-druga1');
});
