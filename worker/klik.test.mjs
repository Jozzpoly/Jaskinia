// Klik nie ginie, gdy coś przychodzi samo (twarz/jaskinia/53-dane-zywe.js, „a hand that presses”). Prawdziwy kawałek kodu na
// podstawionym zegarze. W przeglądarce: proby/reka/klik.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zrodlo = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
function reka() {
  const t = zrodlo('53-dane-zywe.js'), od = t.indexOf('const HAND_MAX'), po = t.indexOf('const przerysujDane', od);
  assert.ok(od > 0 && po > od, 'kawałek kodu o ręce');
  let teraz = 1000, nr = 0;
  const budziki = [], ucho = {}, zrobione = [];
  const uplyw = (ms) => { // czas idzie, budziki dzwonią po kolei
    const koniec = teraz + ms;
    for (;;) { const b = budziki.filter((x) => x.o <= koniec).sort((a, c) => a.o - c.o || a.nr - c.nr)[0]; if (!b) break; budziki.splice(budziki.indexOf(b), 1); teraz = Math.max(teraz, b.o); b.f(); }
    teraz = koniec;
  };
  const { gdyRekaWolna, menu } = new Function('addEventListener', 'setTimeout', 'Date', 'console', 'let openPop = null;' + t.slice(od, po) + 'return { gdyRekaWolna, menu(otwarte) { openPop = otwarte ? { od: Date.now() } : null; if (!otwarte) setTimeout(zrobOdlozone, HAND_CLICK); } };')(
    (n, f) => { (ucho[n] ||= []).push(f); }, (f, ms) => budziki.push({ o: teraz + ms, f, nr: nr++ }), { now: () => teraz }, { error: (e) => zrobione.push('błąd: ' + e.message) });
  return { menu, zdarzenie: (n) => { for (const f of ucho[n] || []) f({}); }, przychodzi: (co) => gdyRekaWolna(typeof co === 'function' ? co : () => zrobione.push(co)), klik: () => zrobione.push('klik'), uplyw, zrobione };
}

test('KL1. bez wciśniętego przycisku to, co przychodzi, staje od razu; pod ręką czeka, aż klik się wykona', () => {
  const r = reka();
  r.przychodzi('stan'); assert.deepEqual(r.zrobione, ['stan']);
  r.zdarzenie('pointerdown'); r.uplyw(90); r.przychodzi('dane'); r.przychodzi('druga karta'); r.uplyw(30);
  assert.deepEqual(r.zrobione, ['stan'], 'przycisk pod ręką stoi ten sam');
  r.zdarzenie('pointerup'); r.uplyw(20); r.klik(); // klik palca przychodzi chwilę po puszczeniu
  assert.deepEqual(r.zrobione, ['stan', 'klik']);
  r.uplyw(100); assert.deepEqual(r.zrobione, ['stan', 'klik', 'dane', 'druga karta'], 'potem wszystko, po kolei');
  r.przychodzi('stan 2'); assert.equal(r.zrobione.at(-1), 'stan 2');
});

test('KL2. dwuklik nie wpuszcza niczego w środek, a kolejność zostaje', () => {
  const r = reka();
  r.zdarzenie('pointerdown'); r.przychodzi('a'); r.zdarzenie('pointerup'); r.uplyw(20); r.klik();
  r.zdarzenie('pointerdown'); r.uplyw(80); r.przychodzi('b'); assert.deepEqual(r.zrobione, ['klik']);
  r.zdarzenie('pointerup'); r.uplyw(20); r.klik(); r.uplyw(100);
  assert.deepEqual(r.zrobione, ['klik', 'klik', 'a', 'b']);
});

test('KL3. dom nie czeka bez końca: długie przeciąganie, zgubione puszczenie, wyjście do innego programu i błąd po drodze', () => {
  const r = reka();
  r.zdarzenie('pointerdown'); r.uplyw(1000); r.przychodzi('stan'); r.uplyw(6000); assert.deepEqual(r.zrobione, []);
  r.uplyw(3000); assert.deepEqual(r.zrobione, ['stan'], 'puszczenia strona nie usłyszała, a stan i tak stanął');
  r.zdarzenie('pointerdown'); r.przychodzi(() => { throw new Error('x'); }); r.przychodzi('po błędzie');
  r.zdarzenie('blur'); r.uplyw(100); assert.deepEqual(r.zrobione, ['stan', 'błąd: x', 'po błędzie']);
  r.zdarzenie('pointerdown'); r.przychodzi('dotyk'); r.zdarzenie('pointercancel'); r.uplyw(100); assert.equal(r.zrobione.at(-1), 'dotyk');
});

test('KL6. otwarte menu to też ręka: stan z domu nie zamyka go pod kursorem, wchodzi po wyborze, a najpóźniej po pół minuty', () => {
  const r = reka(); r.menu(true); r.przychodzi('stan'); r.uplyw(5000); r.zdarzenie('pointerdown'); r.zdarzenie('pointerup'); r.uplyw(4000); assert.deepEqual(r.zrobione, [], 'klik w środku menu niczego nie wpuszcza');
  r.menu(false); r.klik(); r.uplyw(100); assert.deepEqual(r.zrobione, ['klik', 'stan']);
  r.menu(true); r.przychodzi('stan 2'); r.uplyw(29000); assert.equal(r.zrobione.length, 2); r.uplyw(2000); assert.equal(r.zrobione.at(-1), 'stan 2');
  const S = zrodlo('50-shell.js'); assert.match(S, /openPop = null; setTimeout\(zrobOdlozone, HAND_CLICK\);/); assert.match(S, /openPop = \{ el, close, anchor, od: Date\.now\(\)/);
});

test('KL4. przez tę samą bramkę idą wszystkie trzy: świeże dane, stan z domu i zapis z innej karty', () => {
  assert.match(zrodlo('53-dane-zywe.js'), /const przerysujDane = \(\) => gdyRekaWolna\(rysujDane\);/);
  assert.match(zrodlo('55-feedback.js'), /czytaj: \(\) => pulpity\.czytaj\(\)\.then\([^\n]*gdyRekaWolna\(/);
  assert.match(zrodlo('50-shell.js'), /gdyRekaWolna\(\(\) => takeForeign\(e\.newValue\)\)/);
});

test('KL5. dom oddał to samo, co już stoi: nic się nie buduje od nowa, menu zostaje otwarte; inny stan staje jak dotąd', () => {
  const M = zrodlo('15-store.js'), S = zrodlo('50-shell.js'), wytnij = (t, od, po) => { const a = t.indexOf(od), b = t.indexOf(po, a); assert.ok(a >= 0 && b > a, od); return t.slice(a, b); };
  const uklad = (typ) => ({ tree: { t: 'w', id: 'w1' }, wins: { w1: { type: typ, z: 1, pin: null, st: {} } }, floats: [], closed: [], max: null, focus: null, stats: {} });
  const stan = (reszta = {}) => ({ v: 2, cur: 'a', sel: 'JV', spaces: [{ id: 'a', name: 'A', preset: null, purpose: '', L: uklad('mapa') }], notes: {}, views: {}, saved: [], trash: [], rev: 'r1', par: 'r0', ...reszta });
  const zrobione = [], wziete = [], zapisz = (n) => () => { zrobione.push(n); };
  const g = { obj: (x) => x || {}, arr: (x) => x || [], zDrutu: (x) => x, hist: {}, RT: new Map(), allWinIds: () => new Set(['w1']), dropWin: zapisz('zdjęte'), allIds: () => ['w1'], document: { activeElement: null, dispatchEvent: zapisz('jk:stan') }, CustomEvent: class {}, polaNieznane: () => ({}), ustWez: () => { wziete.push(x.store.ust); },
    ...Object.fromEntries(['closeMenusWTle', 'renderTabs', 'updateUndoUI', 'updateSelStyle', 'renderSelBox', 'renderDock', 'apply', 'refreshWin'].map((n) => [n, zapisz(n)])) };
  const x = new Function(...Object.keys(g), 'pocz', 'let store = pocz, space = pocz.spaces[0], L = space.L;' + 'const bezOkienKarty = (x) => x, bezPatrzenia = (x) => x;' + wytnij(M, 'const asMap =', 'function synced(') + wytnij(M, 'const sameMap =', '/* each map:') + wytnij(S, 'function adoptStore(', 'function restoreBackup(') + 'return { adoptStore, get store() { return store; } };')(...Object.values(g), stan());
  const ust = { theme: { w: 'neon', t: 5 } }; x.adoptStore(stan({ rev: 'r5', par: 'r4', ust }));
  assert.deepEqual(zrobione, [], 'ten sam stan: ani jednego przerysowania');
  assert.deepEqual([x.store.rev, x.store.par], ['r5', 'r4'], 'ale karta wie, od którego zapisu idzie dalej');
  assert.deepEqual(wziete, [ust], 'a ustawienia z innego urządzenia wchodzą także wtedy');
  x.adoptStore(stan({ spaces: [{ id: 'a', name: 'A', preset: null, purpose: '', L: uklad('puls') }] }));
  assert.ok(zrobione.includes('renderTabs') && zrobione.includes('refreshWin') && zrobione.includes('jk:stan'));
  assert.equal(x.store.spaces[0].L.wins.w1.type, 'puls');
  zrobione.length = 0; x.adoptStore({ ...x.store, sel: 'Anvil' }); assert.ok(zrobione.includes('renderSelBox'), 'inne zaznaczenie to też zmiana');
});
