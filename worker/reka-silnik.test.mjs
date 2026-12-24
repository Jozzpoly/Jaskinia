// Ręka (public/reka-silnik.mjs, 6 XII 2026, Opus czatu): sprawdziany zrobione z jego słów o "Ścianie pod ręką"
// z 16 XI 17:39 i 02:51 (dosłownie we wspólnej pamięci agentów, glos-jozza). Każdy sprawdzian mówi, czyje słowo pilnuje.
// Widok startowy: przybliżenie 1, początek w zerze, więc ekran = świat, dopóki sprawdzian go nie ruszy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Reka, polacz, przyciagnij, USTAWIENIA_REKI } from '../public/reka-silnik.mjs';
import { podepnijReke } from '../public/reka-wskaznik.mjs';

const R = (id, x, y, w = 100, h = 60) => ({ id, x, y, w, h });
const nowa = (rzeczy, opcje = {}) => new Reka({ rzeczy, ...opcje });
const prost = (r, id) => { const x = r.stan().rzeczy.find((q) => q.id === id); return { x: x.x, y: x.y, w: x.w, h: x.h }; };
const grupaRzeczy = (r, id) => r.stan().rzeczy.find((q) => q.id === id).grupa;
const klik = (r, sx, sy, mod = {}) => { r.wcisniecie({ sx, sy, przycisk: 0, ...mod }); r.puszczenie({ sx, sy }); };
const ciagnij = (r, [x0, y0], [x1, y1], mod = {}, przycisk = 0) => {
  r.wcisniecie({ sx: x0, sy: y0, przycisk, ...mod, t: 0 });
  for (let i = 1; i <= 6; i++) r.ruch({ sx: x0 + ((x1 - x0) * i) / 6, sy: y0 + ((y1 - y0) * i) / 6, przyciski: przycisk === 1 ? 4 : 1, t: i * 16, ...mod });
  r.puszczenie({ sx: x1, sy: y1 });
};
const zazn = (r) => [...r.stan().zaznaczone].sort();

test('środkowy przycisk przesuwa przestrzeń, także nad rzeczą, a niczego nie przesuwa ani nie zaznacza (16 XI: "przycisk skrola powinien przesuwać przestrzeń")', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0)]);
  ciagnij(r, [50, 30], [-50, -20], {}, 1);
  assert.deepEqual(r.stan().kamera, { x: 100, y: 50, k: 1 });
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(zazn(r), []);
});

test('lewy na pustym zaznacza ramką; dotknięta rzecz się liczy; nic się nie rusza (16 XI: "lewy jest od zaznaczania")', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0), R('c', 0, 300)]);
  ciagnij(r, [-20, -20], [310, 30]);
  assert.deepEqual(zazn(r), ['a', 'b']);
  assert.deepEqual(r.stan().kamera, { x: 0, y: 0, k: 1 });
  assert.deepEqual(prost(r, 'b'), { x: 300, y: 0, w: 100, h: 60 });
  ciagnij(r, [-20, 290], [10, 310], { shift: true }); // Shift dokłada
  assert.deepEqual(zazn(r), ['a', 'b', 'c']);
});

test('klik zaznacza, Shift dokłada i odejmuje, klik w puste odznacza', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0)]);
  klik(r, 50, 30); assert.deepEqual(zazn(r), ['a']);
  klik(r, 350, 30, { shift: true }); assert.deepEqual(zazn(r), ['a', 'b']);
  klik(r, 350, 30, { shift: true }); assert.deepEqual(zazn(r), ['a']);
  klik(r, 600, 600); assert.deepEqual(zazn(r), []);
});

test('przeciągnięcie niesie wszystkie zaznaczone; jeden gest to jeden akt; Ctrl+Z wraca co do piksela, Ctrl+Shift+Z ponawia', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0), R('c', 0, 400)]);
  const akty = []; r.naAkt((a) => akty.push(a));
  klik(r, 50, 30); klik(r, 350, 30, { shift: true });
  ciagnij(r, [50, 30], [70, 130]);
  assert.deepEqual(prost(r, 'a'), { x: 20, y: 100, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 320, y: 100, w: 100, h: 60 });
  assert.equal(akty.length, 1);
  assert.equal(akty[0].co, 'przesun');
  assert.deepEqual(akty[0].zmiany.map((z) => z.id).sort(), ['a', 'b']);
  assert.equal(r.klawisz({ klawisz: 'z', ctrl: true }), true);
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 300, y: 0, w: 100, h: 60 });
  assert.equal(akty[1].co, 'cofnij:przesun');
  r.klawisz({ klawisz: 'Z', ctrl: true, shift: true });
  assert.deepEqual(prost(r, 'a'), { x: 20, y: 100, w: 100, h: 60 });
  assert.equal(akty[2].co, 'ponow:przesun');
});

test('klik bez ruchu w jedną z kilku zaznaczonych zostawia tylko ją (jak w Figmie i Illustratorze)', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0)]);
  klik(r, 50, 30); klik(r, 350, 30, { shift: true });
  klik(r, 350, 30);
  assert.deepEqual(zazn(r), ['b']);
});

test('styk od dołu: trącona ustępuje w górę o tyle, ile weszło, a nie ucieka w dół (16 XI: "zamiast przesunąć się dorobine w gurę to leci (…) dół")', () => {
  const r = nowa([R('t', 0, 0), R('m', 10, 80)]); // odstęp 20, więc styk zaczyna się poniżej 8
  const akty = []; r.naAkt((a) => akty.push(a));
  klik(r, 50, 100);
  ciagnij(r, [50, 100], [50, 70]); // m jedzie 30 w górę
  assert.deepEqual(prost(r, 't'), { x: 0, y: -18, w: 100, h: 60 }); // w górę, odstęp 8 zostaje, w bok ani piksela
  assert.ok(prost(r, 't').y < 0);
  assert.deepEqual(akty[0].zmiany.map((z) => z.id).sort(), ['m', 't']); // akt niesie także trąconą: twarz zapisze obie
});

test('sąsiad wraca, gdy niesiona odjedzie: nic nie dryfuje, a samo złapanie nikogo nie odpycha', () => {
  const r = nowa([R('t', 0, 0), R('m', 10, 64)]); // odstęp 4: mniejszy niż odstepStyku
  klik(r, 50, 90);
  r.wcisniecie({ sx: 50, sy: 90, przycisk: 0 });
  r.ruch({ sx: 50, sy: 90.5, przyciski: 1 }); // poniżej progu: nic
  r.ruch({ sx: 54, sy: 90, przyciski: 1 }); // ruch w bok: odstęp ten sam, t stoi
  assert.deepEqual(prost(r, 't'), { x: 0, y: 0, w: 100, h: 60 });
  r.ruch({ sx: 54, sy: 70, przyciski: 1 }); // w górę: t ustępuje
  assert.ok(prost(r, 't').y < 0);
  r.ruch({ sx: 54, sy: 190, przyciski: 1 }); // daleko w dół: t wraca dokładnie
  assert.deepEqual(prost(r, 't'), { x: 0, y: 0, w: 100, h: 60 });
  r.puszczenie({});
  assert.deepEqual(prost(r, 't'), { x: 0, y: 0, w: 100, h: 60 });
});

test('styk idzie łańcuchem: trącona trąca następną w tę samą stronę', () => {
  const r = nowa([R('u', 0, -100), R('t', 0, 0), R('m', 0, 80)]);
  klik(r, 50, 100);
  ciagnij(r, [50, 100], [50, 40]); // m 60 w górę
  assert.equal(prost(r, 't').y, -48);
  assert.equal(prost(r, 'u').y, -116);
});

test('wyłącznik styku: rzeczy mogą na siebie nachodzić (16 XI: "to wszystko tez konfigurowalne on/off")', () => {
  const r = nowa([R('t', 0, 0), R('m', 10, 80)], { ustawienia: { styk: false } });
  klik(r, 50, 100);
  ciagnij(r, [50, 100], [50, 70]);
  assert.deepEqual(prost(r, 't'), { x: 0, y: 0, w: 100, h: 60 });
});

test('rozmiar z każdej krawędzi; Shift trzyma proporcje, Alt rośnie od środka, poniżej minimum nie schodzi (16 XI 02:51)', () => {
  const r = nowa([R('a', 100, 100, 200, 100)]);
  klik(r, 200, 150);
  ciagnij(r, [100, 150], [60, 150]); // lewa krawędź
  assert.deepEqual(prost(r, 'a'), { x: 60, y: 100, w: 240, h: 100 });
  ciagnij(r, [160, 100], [160, 80]); // górna krawędź
  assert.deepEqual(prost(r, 'a'), { x: 60, y: 80, w: 240, h: 120 });
  ciagnij(r, [300, 200], [360, 200], { shift: true }); // róg z Shiftem
  assert.deepEqual(prost(r, 'a'), { x: 60, y: 80, w: 300, h: 150 });
  ciagnij(r, [360, 155], [370, 155], { alt: true }); // prawa krawędź z Altem
  assert.deepEqual(prost(r, 'a'), { x: 50, y: 80, w: 320, h: 150 });
  ciagnij(r, [370, 155], [0, 155]); // za daleko: minimum
  assert.deepEqual(prost(r, 'a'), { x: 50, y: 80, w: USTAWIENIA_REKI.minW, h: 150 });
  assert.deepEqual(zazn(r), ['a']); // rozmiar nie zmienia zaznaczenia
});

test('grupa jak jedna rzecz: klik w członka zaznacza grupę, przeciągnięcie niesie całą (16 XI: "nie mogę zaznaczać przesuwać, modyfikować grup")', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  klik(r, 50, 30);
  assert.deepEqual(zazn(r), ['g']);
  ciagnij(r, [50, 30], [50, 130]);
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 100, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 120, y: 100, w: 100, h: 60 });
  assert.equal(grupaRzeczy(r, 'a'), 'g');
});

test('z grupy nic nie wypada niechcący, a wyjęte wraca jednym ruchem na dokładnie dawne miejsce (16 XI: "włożenie go spowrotem wydaje się niemożliwe")', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  ciagnij(r, [50, 30], [650, 30]); // bez wejścia: idzie cała grupa
  assert.equal(grupaRzeczy(r, 'a'), 'g');
  r.klawisz({ klawisz: 'z', ctrl: true });
  klik(r, 50, 30); klik(r, 50, 30); // drugi klik wchodzi w grupę
  assert.deepEqual(zazn(r), ['a']);
  assert.equal(r.stan().wejscie, 'g');
  ciagnij(r, [50, 30], [650, 30]); // teraz wychodzi
  assert.equal(grupaRzeczy(r, 'a'), null);
  assert.deepEqual(r.stan().gniazda, [{ id: 'a', grupa: 'g', x: 0, y: 0, w: 100, h: 60 }]);
  assert.deepEqual(prost(r, 'b'), { x: 120, y: 0, w: 100, h: 60 }); // przejście przez b nie zostawiło śladu
  klik(r, 650, 30);
  ciagnij(r, [650, 30], [60, 40]); // na gniazdo: wraca dokładnie, grupa nie ucieka spod ręki
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.equal(grupaRzeczy(r, 'a'), 'g');
  assert.deepEqual(r.stan().gniazda, []);
  assert.deepEqual(prost(r, 'b'), { x: 120, y: 0, w: 100, h: 60 });
});

test('wyjęte z grupy wraca też przez Ctrl+Z', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  klik(r, 50, 30); klik(r, 50, 30);
  ciagnij(r, [50, 30], [650, 30]);
  assert.equal(grupaRzeczy(r, 'a'), null);
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.equal(grupaRzeczy(r, 'a'), 'g');
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(r.stan().gniazda, []);
});

test('Ctrl+G grupuje zaznaczone, Ctrl+Shift+G rozgrupowuje, oba się cofają', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0)]);
  klik(r, 50, 30); klik(r, 170, 30, { shift: true });
  r.klawisz({ klawisz: 'g', ctrl: true });
  const [gid] = zazn(r);
  assert.ok(gid.startsWith('grupa-'));
  assert.deepEqual(r.stan().grupy.find((g) => g.id === gid).czlonkowie.sort(), ['a', 'b']);
  r.klawisz({ klawisz: 'G', ctrl: true, shift: true });
  assert.deepEqual(zazn(r), ['a', 'b']);
  assert.equal(r.stan().grupy.length, 0);
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.equal(r.stan().grupy.length, 1);
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.equal(r.stan().grupy.length, 0);
  assert.equal(grupaRzeczy(r, 'a'), null);
});

test('G bierze bez trzymania, X wiąże oś, liczba ustawia dokładnie, Shift drobniej, Enter kładzie, Esc odkłada (jak w Blenderze)', () => {
  const r = nowa([R('a', 0, 0)]);
  const akty = []; r.naAkt((a) => akty.push(a));
  klik(r, 50, 30);
  r.klawisz({ klawisz: 'g' });
  r.ruch({ sx: 80, sy: 70, przyciski: 0 });
  assert.deepEqual(prost(r, 'a'), { x: 30, y: 40, w: 100, h: 60 });
  r.ruch({ sx: 180, sy: 70, przyciski: 0, shift: true }); // Shift: 100 px ekranu to 10 świata
  assert.deepEqual(prost(r, 'a'), { x: 40, y: 40, w: 100, h: 60 });
  r.klawisz({ klawisz: 'x' });
  assert.equal(prost(r, 'a').y, 0);
  for (const k of ['1', '2', '5']) r.klawisz({ klawisz: k });
  assert.deepEqual(prost(r, 'a'), { x: 125, y: 0, w: 100, h: 60 });
  r.klawisz({ klawisz: 'Enter' });
  assert.equal(r.stan().tryb, 'spoczynek');
  assert.equal(akty.length, 1);
  r.klawisz({ klawisz: 'g' });
  r.ruch({ sx: 300, sy: 300, przyciski: 0 });
  r.klawisz({ klawisz: 'Escape' });
  assert.deepEqual(prost(r, 'a'), { x: 125, y: 0, w: 100, h: 60 });
  assert.equal(akty.length, 1);
  r.klawisz({ klawisz: 'g' }); // prawy klik też odkłada
  r.ruch({ sx: 400, sy: 400, przyciski: 0 });
  r.wcisniecie({ sx: 400, sy: 400, przycisk: 2 });
  assert.deepEqual(prost(r, 'a'), { x: 125, y: 0, w: 100, h: 60 });
});

test('strzałki przesuwają o 1, z Shiftem o 10', () => {
  const r = nowa([R('a', 0, 0)]);
  klik(r, 50, 30);
  r.klawisz({ klawisz: 'ArrowRight' });
  r.klawisz({ klawisz: 'ArrowDown', shift: true });
  assert.deepEqual(prost(r, 'a'), { x: 1, y: 10, w: 100, h: 60 });
});

test('puszczenie poza oknem (ruch bez żadnego przycisku) kończy gest', () => {
  const r = nowa([R('a', 0, 0)]);
  r.wcisniecie({ sx: 50, sy: 30, przycisk: 0 });
  r.ruch({ sx: 90, sy: 30, przyciski: 1 });
  r.ruch({ sx: 95, sy: 30, przyciski: 0 });
  assert.equal(r.stan().tryb, 'spoczynek');
  assert.equal(prost(r, 'a').x, 40);
});

test('nic nie przestaje reagować, nawet po kliknięciu wszystkiego (16 XI: "nagle cała sciana przestaje reagować")', () => {
  let ziarno = 1234567;
  const los = () => ((ziarno = (ziarno * 1103515245 + 12345) % 2147483648) / 2147483648);
  const wybierz = (t) => t[Math.floor(los() * t.length)];
  const rzeczy = [];
  for (let i = 0; i < 12; i++) rzeczy.push(R('p' + i, (i % 4) * 140, Math.floor(i / 4) * 100));
  const r = nowa(rzeczy, { grupy: [{ id: 'g1', czlonkowie: ['p0', 'p1'] }] });
  const klawisze = ['g', 'x', 'y', '1', '5', '.', 'Backspace', 'Enter', 'Escape', 'ArrowLeft', 'ArrowUp', 'f', 'Home'];
  for (let i = 0; i < 3000; i++) {
    const sx = los() * 700 - 50, sy = los() * 400 - 50, mod = { shift: los() < 0.2, ctrl: los() < 0.1, alt: los() < 0.1 };
    const co = los();
    if (co < 0.2) r.wcisniecie({ sx, sy, przycisk: wybierz([0, 0, 0, 1, 2]), dotyk: los() < 0.1, ...mod, t: i * 10 });
    else if (co < 0.6) r.ruch({ sx, sy, przyciski: wybierz([0, 1, 1, 4]), ...mod, t: i * 10 });
    else if (co < 0.75) r.puszczenie({ sx, sy });
    else if (co < 0.8) r.anulowanie();
    else if (co < 0.85) r.kolko({ sx, sy, dy: los() * 400 - 200 });
    else if (co < 0.97) r.klawisz({ klawisz: wybierz([...klawisze, 'z', 'g', 'a']), ...mod, W: 800, H: 600 });
    else r.dwuklik(sx, sy);
    if (los() < 0.05) r.krok(16);
    r.stan(); // twarz czyta stan w każdej chwili, także w środku gestu
  }
  r.puszczenie({}); r.anulowanie();
  const s = r.stan();
  assert.equal(s.tryb, 'spoczynek');
  for (const x of s.rzeczy) for (const k of ['x', 'y', 'w', 'h']) assert.ok(Number.isFinite(x[k]), `${x.id}.${k}`);
  for (const k of ['x', 'y', 'k']) assert.ok(Number.isFinite(s.kamera[k]) && s.kamera.k > 0);
  const znane = new Set([...s.rzeczy.map((x) => x.id), ...s.grupy.map((g) => g.id)]);
  for (const id of s.zaznaczone) assert.ok(znane.has(id), `zaznaczone ${id} istnieje`);
  for (const g of s.grupy) for (const c of g.czlonkowie) assert.equal(s.rzeczy.find((x) => x.id === c).grupa, g.id);
  // i ręka dalej przesuwa: najwyżej leżąca rzecz idzie dokładnie za wskaźnikiem
  const wierzch = s.rzeczy[s.rzeczy.length - 1];
  r.zazn = new Set(); r.wejscie = null;
  const e = r.naEkran(wierzch), sx = e.x + e.w / 2, sy = e.y + e.h / 2;
  ciagnij(r, [sx, sy], [sx + 37, sy + 23]);
  const po = prost(r, wierzch.id), k = s.kamera.k;
  assert.ok(Math.abs(po.x - (wierzch.x + 37 / k)) < 1e-6 && Math.abs(po.y - (wierzch.y + 23 / k)) < 1e-6);
});

test('współrzędne przy ruchu domyślnie wyłączone (16 XI: "mogły by być wyłączone defualtowo"), włączane w ustawieniach', () => {
  for (const [ustawienia, jest] of [[null, false], [{ wspolrzedne: true }, true]]) {
    const r = nowa([R('a', 0, 0)], { ustawienia });
    klik(r, 50, 30);
    r.wcisniecie({ sx: 50, sy: 30, przycisk: 0 });
    r.ruch({ sx: 90, sy: 30, przyciski: 1 });
    assert.equal(r.stan().odczyt !== null, jest);
    if (jest) assert.deepEqual(r.stan().odczyt, { x: 40, y: 0, w: 100, h: 60 });
  }
});

test('obrót wynika z miejsca chwytu: chwyt w środku nie obraca, chwyt nad środkiem i ruch w prawo obraca zgodnie z zegarem, wyłącznik zeruje (16 XI)', () => {
  const lot = (sy, ustawienia) => {
    const r = nowa([R('a', 0, 0)], { ustawienia });
    r.wcisniecie({ sx: 50, sy, przycisk: 0, t: 0 });
    r.ruch({ sx: 60, sy, przyciski: 1, t: 16 });
    r.ruch({ sx: 80, sy, przyciski: 1, t: 32 });
    return r.przechylCel();
  };
  assert.equal(lot(30), 0);
  assert.ok(lot(5) > 0);
  assert.ok(lot(55) < 0);
  assert.equal(lot(5, { przechyl: false }), 0);
  assert.ok(Math.abs(lot(5)) <= USTAWIENIA_REKI.przechylMax);
});

test('kółko przybliża w miejscu kursora: punkt pod kursorem zostaje pod kursorem', () => {
  const r = nowa([R('a', 0, 0)]);
  const p0 = r.naSwiat(200, 150);
  r.kolko({ sx: 200, sy: 150, dy: -300 });
  const p1 = r.naSwiat(200, 150);
  assert.ok(r.stan().kamera.k > 1);
  assert.ok(Math.abs(p0.x - p1.x) < 1e-9 && Math.abs(p0.y - p1.y) < 1e-9);
});

test('stały ↔ ciekły: t = 0 to dokładnie układ ręki, t = 1 dokładnie reguła, w połowie płynnie (16–17 XI: powrót co do piksela)', () => {
  const stale = new Map([['a', { x: 0, y: 0, w: 100, h: 60 }]]);
  const ciekle = new Map([['a', { x: 400, y: 200, w: 300, h: 180 }], ['b', { x: 5, y: 5, w: 10, h: 10 }]]);
  assert.deepEqual(polacz(stale, ciekle, 0).get('a'), stale.get('a'));
  assert.deepEqual(polacz(stale, ciekle, 1).get('a'), ciekle.get('a'));
  assert.deepEqual(polacz(stale, ciekle, 0.5).get('a'), { x: 200, y: 100, w: 200, h: 120 });
  assert.deepEqual(polacz(stale, ciekle, 0).get('b'), { x: 5, y: 5, w: 10, h: 10 });
  const w = polacz(stale, ciekle, 0); w.get('a').x = 999;
  assert.equal(stale.get('a').x, 0); // wynik to kopie: układ ręki zostaje nietknięty
});

test('nowa lista rzeczy w trakcie gestu najpierw cofa gest, a zaznaczenie trzyma tylko istniejące', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0)]);
  klik(r, 350, 30);
  r.wcisniecie({ sx: 50, sy: 30, przycisk: 0 });
  r.ruch({ sx: 90, sy: 30, przyciski: 1 });
  r.ustawRzeczy([R('a', 0, 0), R('c', 500, 0)]);
  assert.equal(r.stan().tryb, 'spoczynek');
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(zazn(r), ['a']);
});

test('druga linia D1–D4: Shift nie daje ujemnego rozmiaru ani NaN, gniazdo jedzie z grupą, styk nie przeskakuje pod spód, odłączenie czyści gest', () => {
  // D1: uchwyt z Shiftem przeciągnięty za przeciwległą krawędź i dokładnie w zero
  const r1 = nowa([R('a', 100, 100, 100, 60)]);
  klik(r1, 150, 130);
  ciagnij(r1, [200, 130], [100, 130], { shift: true }); // dokładnie W = 0 przed klamrą
  assert.ok(Number.isFinite(prost(r1, 'a').w) && prost(r1, 'a').w > 0);
  ciagnij(r1, [prost(r1, 'a').x + prost(r1, 'a').w, 130], [-400, -400], { shift: true });
  assert.ok(prost(r1, 'a').w >= USTAWIENIA_REKI.minW && prost(r1, 'a').h >= USTAWIENIA_REKI.minH);

  // D2: gniazdo wyjętej rzeczy jedzie z grupą przy jej przesunięciu i cofa się z Ctrl+Z
  const r2 = nowa([R('a', 0, 0), R('b', 110, 0), R('c', 220, 0)], { grupy: [{ id: 'g1', czlonkowie: ['a', 'b', 'c'] }] });
  klik(r2, 50, 30, { ctrl: true });
  ciagnij(r2, [50, 30], [50, 330]);
  klik(r2, 160, 30);
  ciagnij(r2, [160, 30], [660, 30]);
  assert.equal(r2.stan().gniazda[0].x, 500);
  r2.klawisz({ klawisz: 'z', ctrl: true });
  assert.equal(r2.stan().gniazda[0].x, 0);

  // D3: głęboki przejazd od dołu przez środek trąconej karty nigdy nie zrzuca jej w dół ani w bok
  const r3 = nowa([R('B', 0, 0, 100, 300), R('M', 0, 400, 100, 60)]);
  klik(r3, 50, 430);
  r3.wcisniecie({ sx: 50, sy: 430, przycisk: 0, t: 0 });
  for (let i = 1; i <= 35; i++) {
    r3.ruch({ sx: 50, sy: 430 - i * 12, przyciski: 1, t: i * 16 });
    assert.equal(prost(r3, 'B').x, 0);
    assert.ok(prost(r3, 'B').y <= 0);
  }
  r3.puszczenie({ sx: 50, sy: 10 });

  // D4: odłączenie łącznika w środku przeciągania anuluje gest i zeruje Spację
  const sluchacze = new Map();
  const el = {
    style: {}, clientWidth: 800, clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0 }), contains: () => false, setPointerCapture() {},
    addEventListener(n, f) { sluchacze.set(n, f); }, removeEventListener() {},
  };
  const r4 = nowa([R('a', 0, 0)]);
  r4.spacja = true;
  const odlacz = podepnijReke(el, r4, { klawiatura: null });
  r4.spacja = false;
  sluchacze.get('pointerdown')({ isPrimary: true, button: 0, pointerId: 1, clientX: 50, clientY: 30, pointerType: 'mouse', timeStamp: 0 });
  sluchacze.get('pointermove')({ isPrimary: true, clientX: 90, clientY: 30, buttons: 1, timeStamp: 16 });
  assert.equal(r4.stan().tryb, 'ruch');
  r4.spacja = true;
  odlacz();
  assert.equal(r4.stan().tryb, 'spoczynek');
  assert.equal(r4.spacja, false);
});

test('rozmiar zaznaczonej grupy z 8 uchwytów: skaluje wszystkich członków proporcjonalnie do obrysu, trzyma minimum i cofa się przez Ctrl+Z', () => {
  const r = nowa([R('a', 0, 0, 100, 60), R('b', 120, 0, 100, 60)], { grupy: [{ id: 'g1', czlonkowie: ['a', 'b'] }] });
  klik(r, 50, 30); // zaznacza grupę g1 (obrys członków: x=0..220, y=0..60; z marginesem 12: x=-12..232, y=-12..72)
  const st = r.stan();
  assert.equal(st.uchwyty.length, 8);
  const ue = st.uchwyty.find((u) => u.uchwyt === 'e');
  ciagnij(r, [ue.sx, ue.sy], [ue.sx + 220, ue.sy]); // dwukrotne poszerzenie obrysu członków (220 -> 440)
  assert.equal(prost(r, 'a').w, 200);
  assert.equal(prost(r, 'b').x, 240);
  assert.equal(prost(r, 'b').w, 200);
  // próba ściśnięcia poniżej minimum członków zatrzymuje się na minW/minH
  const ue2 = r.stan().uchwyty.find((u) => u.uchwyt === 'se');
  ciagnij(r, [ue2.sx, ue2.sy], [-1000, -1000], { shift: true });
  assert.ok(prost(r, 'a').w >= USTAWIENIA_REKI.minW && prost(r, 'a').h >= USTAWIENIA_REKI.minH);
  assert.ok(prost(r, 'b').w >= USTAWIENIA_REKI.minW && prost(r, 'b').h >= USTAWIENIA_REKI.minH);
  r.klawisz({ klawisz: 'z', ctrl: true });
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 120, y: 0, w: 100, h: 60 });
});

test('uchwyt twarzy niesie kilka rzeczy naraz: nagłówek rodziny jedzie z całą rodziną, jeden akt, Ctrl+Z wraca co do piksela (8 XII: "nie moge przesuwać rodzin")', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300), R('d', 600, 0)]);
  const akty = []; r.naAkt((a) => akty.push(a));
  assert.equal(r.chwycRzeczy(['a', 'b', 'c'], { sx: 10, sy: -20, przycisk: 0, t: 0 }), true);
  assert.deepEqual(zazn(r), ['a', 'b', 'c']); // wciśnięcie od razu bierze całą rodzinę; ruch zacznie się za progiem
  for (let i = 1; i <= 6; i++) r.ruch({ sx: 10 + i * 20, sy: -20 + i * 10, przyciski: 1, t: i * 16 });
  r.puszczenie({ sx: 130, sy: 40 });
  assert.deepEqual(prost(r, 'a'), { x: 120, y: 60, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 240, y: 60, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'c'), { x: 120, y: 360, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'd'), { x: 600, y: 0, w: 100, h: 60 }); // obca rzecz stoi
  assert.equal(akty.length, 1);
  assert.equal(akty[0].co, 'przesun');
  assert.deepEqual(akty[0].zmiany.map((z) => z.id).sort(), ['a', 'b', 'c']);
  assert.deepEqual(zazn(r), ['a', 'b', 'c']); // po puszczeniu rodzina zostaje zaznaczona: G i strzałki niosą ją dalej
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'c'), { x: 0, y: 300, w: 100, h: 60 });
});

test('uchwyt twarzy: klik zaznacza całość, Shift dokłada i zdejmuje, a obce, nieznane i zajęte wciśnięcia nic nie zmieniają', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300), R('d', 600, 0)]);
  klik(r, 650, 30); // d
  r.chwycRzeczy(['a', 'b'], { sx: 10, sy: -20, przycisk: 0 }); r.puszczenie({ sx: 10, sy: -20 });
  assert.deepEqual(zazn(r), ['a', 'b']);
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 }); // klik bez ruchu niczego nie przesuwa
  klik(r, 650, 30);
  r.chwycRzeczy(['a', 'b'], { sx: 10, sy: -20, przycisk: 0, shift: true }); r.puszczenie({ sx: 10, sy: -20 });
  assert.deepEqual(zazn(r), ['a', 'b', 'd']);
  r.chwycRzeczy(['a', 'b'], { sx: 10, sy: -20, przycisk: 0, shift: true }); r.puszczenie({ sx: 10, sy: -20 });
  assert.deepEqual(zazn(r), ['d']);
  // nie bierze: nieznane rzeczy, prawy przycisk, Spacja (przesuwa widok) i trwający gest
  assert.equal(r.chwycRzeczy(['x', 'y'], { sx: 10, sy: -20, przycisk: 0 }), false);
  assert.equal(r.chwycRzeczy(['a'], { sx: 10, sy: -20, przycisk: 2 }), false);
  r.spacja = true;
  assert.equal(r.chwycRzeczy(['a'], { sx: 10, sy: -20, przycisk: 0 }), false);
  r.spacja = false;
  r.wcisniecie({ sx: 650, sy: 30, przycisk: 0 });
  assert.equal(r.chwycRzeczy(['a'], { sx: 10, sy: -20, przycisk: 0 }), false);
  r.puszczenie({ sx: 650, sy: 30 });
  assert.deepEqual(zazn(r), ['d']);
});

test('uchwyt twarzy bierze rzeczy w całości: wychodzi z grupy, w którą weszła ręka, więc nikt z niej nie wypada przy okazji', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  klik(r, 50, 30); klik(r, 50, 30); // wejście w grupę g
  assert.equal(r.stan().wejscie, 'g');
  r.chwycRzeczy(['a', 'c'], { sx: 10, sy: 250, przycisk: 0, t: 0 });
  assert.equal(r.stan().wejscie, null);
  for (let i = 1; i <= 6; i++) r.ruch({ sx: 10 + i * 100, sy: 250, przyciski: 1, t: i * 16 });
  r.puszczenie({ sx: 610, sy: 250 });
  assert.equal(prost(r, 'a').x, 600);
  assert.equal(grupaRzeczy(r, 'a'), 'g'); // a pojechało z rodziną, ale z grupy nie wypadło
  assert.deepEqual(r.stan().gniazda, []);
});

test('łącznik: wciśnięcie na uchwycie twarzy łapie wskaźnik i niesie podane rzeczy; poza uchwytem wszystko idzie po staremu', () => {
  const sluchacze = new Map();
  let zlapany = null;
  const el = {
    style: {}, clientWidth: 800, clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0 }), contains: () => false, setPointerCapture(id) { zlapany = id; },
    addEventListener(n, f) { sluchacze.set(n, f); }, removeEventListener() {},
  };
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)]);
  const naglowek = { rodzina: ['a', 'b'] };
  const odlacz = podepnijReke(el, r, { klawiatura: null, chwyt: (e) => (e.target === naglowek ? naglowek.rodzina : null) });
  const zdarz = (n, e) => sluchacze.get(n)({ isPrimary: true, pointerId: 7, pointerType: 'mouse', timeStamp: 0, ...e });
  zdarz('pointerdown', { button: 0, clientX: 30, clientY: -15, target: naglowek });
  assert.equal(zlapany, 7);
  assert.deepEqual(zazn(r), ['a', 'b']);
  zdarz('pointermove', { clientX: 230, clientY: -15, buttons: 1, timeStamp: 16 });
  zdarz('pointerup', { button: 0, clientX: 230, clientY: -15, timeStamp: 32 });
  assert.deepEqual(prost(r, 'a'), { x: 200, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 320, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'c'), { x: 0, y: 300, w: 100, h: 60 });
  // poza uchwytem: zwykłe trafienie (klik w c zaznacza tylko c)
  zdarz('pointerdown', { button: 0, clientX: 50, clientY: 330, target: {} });
  zdarz('pointerup', { button: 0, clientX: 50, clientY: 330 });
  assert.deepEqual(zazn(r), ['c']);
  // środkowy na uchwycie dalej przesuwa przestrzeń
  zdarz('pointerdown', { button: 1, clientX: 30, clientY: -15, target: naglowek, preventDefault() {} });
  zdarz('pointermove', { clientX: 80, clientY: -15, buttons: 4, timeStamp: 48 });
  zdarz('pointerup', { button: 1, clientX: 80, clientY: -15 });
  assert.deepEqual(r.stan().kamera, { x: -50, y: 0, k: 1 });
  assert.deepEqual(prost(r, 'a'), { x: 200, y: 0, w: 100, h: 60 });
  odlacz();
});

test('cały układ jednym aktem (8 XII, R10: „zawsze dało się naprawić odzyskać, zresetować”): kładzie podane położenia, Ctrl+Z oddaje poprzednie co do piksela, grupy zostają', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  ciagnij(r, [50, 330], [450, 530]); // c gdzieś daleko
  const akty = []; r.naAkt((a) => akty.push(a));
  const akt = r.ustawUklad([{ id: 'a', x: 10, y: 10, w: 100, h: 60 }, { id: 'c', x: 0, y: 300, w: 100, h: 60 }, { id: 'zz', x: 1, y: 1, w: 5, h: 5 }, { id: 'b', x: NaN, y: 0, w: 1, h: 1 }], 'uklad-startowy');
  assert.equal(akt.co, 'uklad-startowy');
  assert.deepEqual(akty.map((a) => a.co), ['uklad-startowy']);
  assert.deepEqual(prost(r, 'a'), { x: 10, y: 10, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'b'), { x: 120, y: 0, w: 100, h: 60 }); // złe położenie pominięte, rzecz stoi
  assert.deepEqual(prost(r, 'c'), { x: 0, y: 300, w: 100, h: 60 });
  assert.equal(grupaRzeczy(r, 'a'), 'g');
  r.klawisz({ klawisz: 'z', ctrl: true });
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  assert.deepEqual(prost(r, 'c'), { x: 400, y: 500, w: 100, h: 60 });
  assert.equal(r.ustawUklad([{ id: 'a', x: 0, y: 0, w: 100, h: 60 }]), null); // nic się nie zmieniło: bez aktu
});

test('zaznaczenie z zewnątrz (menu twarzy): tylko znane rzeczy i grupy, wychodzi z grupy, w trakcie gestu nic nie robi', () => {
  const r = nowa([R('a', 0, 0), R('b', 120, 0), R('c', 0, 300)], { grupy: [{ id: 'g', czlonkowie: ['a', 'b'] }] });
  klik(r, 50, 30); klik(r, 50, 30); // wejście w g
  assert.equal(r.zaznacz(['c', 'a', 'nie-ma']), true);
  assert.deepEqual(zazn(r), ['a', 'c']);
  assert.equal(r.stan().wejscie, null);
  r.wcisniecie({ sx: 50, sy: 330, przycisk: 0 });
  r.ruch({ sx: 90, sy: 330, przyciski: 1 });
  assert.equal(r.zaznacz(['b']), false);
  r.puszczenie({ sx: 90, sy: 330 });
  assert.equal(r.zaznacz(['g']), true);
  assert.deepEqual(zazn(r), ['g']);
});

test('łącznik: na elemencie twarzy nie ma zaznaczania tekstu ani przeciągania przeglądarki (pointercancel zrywał gest), a odłączenie oddaje styl (8 XII)', () => {
  const sl = new Map();
  const el = {
    style: { userSelect: 'text' }, clientWidth: 800, clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0 }), contains: () => false, setPointerCapture() {},
    addEventListener(n, f) { sl.set(n, f); }, removeEventListener(n) { sl.delete(n); },
  };
  const odlacz = podepnijReke(el, nowa([R('a', 0, 0)]), { klawiatura: null });
  assert.equal(el.style.userSelect, 'none');
  let zablokowane = false;
  sl.get('dragstart')({ preventDefault() { zablokowane = true; } });
  assert.equal(zablokowane, true);
  odlacz();
  assert.equal(el.style.userSelect, 'text');
  assert.equal(sl.has('dragstart'), false);
});

test('dwa palce (8 XII, M2 jego 100%: „dwa palce przybliżają okno”): drugi palec oddaje niesioną rzecz, rozsunięcie przybliża wokół środka palców, a po puszczeniu jeden palec znów przesuwa widok', () => {
  const sl = new Map();
  const el = {
    style: {}, clientWidth: 800, clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0 }), contains: () => false, setPointerCapture() {},
    addEventListener(n, f) { sl.set(n, f); }, removeEventListener() {},
  };
  const r = nowa([R('a', 0, 0), R('b', 400, 300)]);
  const odlacz = podepnijReke(el, r, { klawiatura: null });
  const z = (n, e) => sl.get(n)({ pointerType: 'touch', button: 0, buttons: 1, timeStamp: 0, target: {}, ...e });
  z('pointerdown', { pointerId: 1, isPrimary: true, clientX: 50, clientY: 30 }); // palec na a
  for (let i = 1; i <= 4; i++) z('pointermove', { pointerId: 1, isPrimary: true, clientX: 50 + i * 10, clientY: 30, timeStamp: i * 16 });
  z('pointerdown', { pointerId: 2, isPrimary: false, clientX: 290, clientY: 30 }); // drugi palec
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 }); // a wróciło na miejsce
  // palce 90 i 290 (środek 190, odległość 200) rozsuwają się do -10 i 390 (środek ten sam, odległość 400)
  z('pointermove', { pointerId: 1, isPrimary: true, clientX: -10, clientY: 30 });
  z('pointermove', { pointerId: 2, isPrimary: false, clientX: 390, clientY: 30 });
  assert.deepEqual(r.stan().kamera, { k: 2, x: 95, y: 15 });
  const e = r.naEkran({ x: 190, y: 30, w: 0, h: 0 }); // punkt świata, który był pod środkiem palców, dalej tam jest
  assert.deepEqual([e.x, e.y], [190, 30]);
  z('pointerup', { pointerId: 2, isPrimary: false, clientX: 390, clientY: 30 });
  z('pointermove', { pointerId: 1, isPrimary: true, clientX: 60, clientY: 30 }); // palec, który został, niczego nie niesie
  z('pointerup', { pointerId: 1, isPrimary: true, clientX: 60, clientY: 30 });
  assert.deepEqual(r.stan().kamera, { k: 2, x: 95, y: 15 });
  assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 });
  z('pointerdown', { pointerId: 3, isPrimary: true, clientX: 700, clientY: 500 }); // jeden palec na pustym: przesuwa widok
  z('pointermove', { pointerId: 3, isPrimary: true, clientX: 600, clientY: 500 });
  z('pointerup', { pointerId: 3, isPrimary: true, clientX: 600, clientY: 500 });
  assert.deepEqual(r.stan().kamera, { k: 2, x: 145, y: 15 });
  odlacz();
});

test('dwa palce w silniku: przybliżenie ma granice ustawień, a bez startu ruch nic nie robi', () => {
  const r = nowa([R('a', 0, 0)]);
  assert.equal(r.szczypRuch({ sx: 10, sy: 10, d: 100 }), false);
  assert.equal(r.szczypStart({ sx: 100, sy: 100, d: 10 }), true);
  r.szczypRuch({ sx: 100, sy: 100, d: 100000 });
  assert.equal(r.stan().kamera.k, USTAWIENIA_REKI.kMax);
  r.szczypRuch({ sx: 100, sy: 100, d: 0 });
  assert.equal(r.stan().kamera.k, 0.1); // d0 = 10, d przycięte do 1: k = 1/10
  r.szczypKoniec();
  assert.equal(r.szczypRuch({ sx: 100, sy: 100, d: 50 }), false);
});

// --- pulpit Startu (24 XII 2026): przyciąganie, brzeg każdej rzeczy, mniejsza na wierzchu ---------------------------------
const PULPIT = { styk: false, przyciaganie: 7, odstepPrzyciagania: 8, brzegKazdej: true, mniejszeNaWierzchu: true };
const pulpit = (rzeczy, u = {}) => new Reka({ rzeczy, ustawienia: { ...PULPIT, ...u } });
const przeciagnij = (r, a, b, wiecej = {}) => { r.wcisniecie({ sx: a[0], sy: a[1], przycisk: 0 }); r.ruch({ sx: (a[0] + b[0]) / 2, sy: (a[1] + b[1]) / 2, ...wiecej }); r.ruch({ sx: b[0], sy: b[1], ...wiecej }); };
test('przyciąganie: krawędź do krawędzi, środek do środka i równy odstęp obok; dalej niż próg nic; najbliższa wygrywa', () => {
  const b = [{ x: 100, y: 100, w: 200, h: 100 }], tol = 7;
  assert.deepEqual(przyciagnij({ x: 104, y: 260, w: 80, h: 40 }, b, { tol }).dx, -4); assert.equal(przyciagnij({ x: 161, y: 260, w: 80, h: 40 }, b, { tol }).dx, -1, 'środek 200'); assert.equal(przyciagnij({ x: 305, y: 120, w: 80, h: 40 }, b, { tol }).dx, 3, 'odstęp 8 za prawą krawędzią');
  assert.equal(przyciagnij({ x: 320, y: 120, w: 80, h: 40 }, b, { tol }).dx, 0); const w = przyciagnij({ x: 103, y: 210, w: 80, h: 40 }, b, { tol }); assert.deepEqual([w.dx, w.dy, w.linie.map((l) => l.os)], [-3, -2, ['x', 'y']]); assert.deepEqual([w.linie[0].poz, w.linie[0].od, w.linie[0].do], [100, 100, 250]);
  assert.equal(przyciagnij({ x: 104, y: 2000, w: 80, h: 40 }, b, { tol, zasieg: 600 }).dx, 0, 'rzecz daleko w poprzek nie ciągnie'); assert.equal(przyciagnij({ x: 161, y: 400, w: 80, h: 40 }, b, { tol, zasieg: 600 }).dx, 0, 'środek i odstęp tylko u stojących tuż obok');
  assert.equal(przyciagnij({ x: 104, y: 210, w: 80, h: 40 }, [...b, { x: 107, y: 560, w: 90, h: 40 }], { tol, zasieg: 420 }).dx, -4, 'z dwóch podobnie bliskich wygrywa linia od bliższej rzeczy');
});
test('niesienie na pulpicie dosuwa do sąsiada i pokazuje linię; Ctrl w trakcie ruchu wyłącza; bez ustawienia wszystko jest po staremu', () => {
  const rz = [{ id: 'a', x: 0, y: 0, w: 100, h: 60 }, { id: 'b', x: 300, y: 200, w: 100, h: 60 }];
  const r = pulpit(rz); przeciagnij(r, [50, 30], [354, 131]); assert.deepEqual([r.rzeczy.get('a').x, r.gest.linie.length > 0], [300, true]); r.puszczenie(); assert.equal(r.rzeczy.get('a').x, 300); assert.equal(r.gest, null);
  const c = pulpit(rz); przeciagnij(c, [50, 30], [354, 131], { ctrl: true }); assert.equal(c.rzeczy.get('a').x, 304); const s = pulpit(rz, { przyciaganie: 0 }); przeciagnij(s, [50, 30], [354, 131]); assert.equal(s.rzeczy.get('a').x, 304);
  const sh = pulpit(rz); przeciagnij(sh, [50, 30], [354, 40], { shift: true }); assert.deepEqual([sh.rzeczy.get('a').x, sh.rzeczy.get('a').y], [300, 0], 'Shift trzyma oś, a w niej dalej przyciąga');
});
test('brzeg każdej rzeczy: rozmiar bez wcześniejszego zaznaczenia, z równaniem do sąsiada; środek dalej niesie', () => {
  const r = pulpit([{ id: 'a', x: 0, y: 0, w: 200, h: 120 }, { id: 'b', x: 0, y: 128, w: 260, h: 120 }]);
  assert.equal(r.kursor(197, 60), 'ew-resize'); assert.equal(r.kursor(197, 117), 'nwse-resize'); assert.equal(r.kursor(100, 60), 'grab'); przeciagnij(r, [197, 60], [254, 60]); assert.equal(r.rzeczy.get('a').w, 260, 'prawy brzeg równa do sąsiada'); assert.equal(r.rzeczy.get('a').x, 0); r.puszczenie(); assert.deepEqual([...r.zazn], ['a']);
  const s = new Reka({ rzeczy: [{ id: 'a', x: 0, y: 0, w: 200, h: 120 }] }); assert.equal(s.kursor(197, 60), 'grab', 'bez ustawienia brzeg łapie się dopiero po zaznaczeniu');
  const w = pulpit([{ id: 'w', x: 0, y: 0, w: 32, h: 400 }]); przeciagnij(w, [30, 200], [10, 200]); assert.equal(w.rzeczy.get('w').w, 32, 'węższa niż najmniejszy rozmiar nie rośnie od zwężania');
});
test('z leżących na sobie ręka bierze mniejszą, tak jak ją widać na wierzchu', () => {
  const rz = [{ id: 'mala', x: 40, y: 40, w: 60, h: 40 }, { id: 'duza', x: 0, y: 0, w: 300, h: 200 }]; assert.equal(pulpit(rz).rzeczPod(60, 60), 'mala'); assert.equal(pulpit(rz).rzeczPod(200, 100), 'duza'); assert.equal(new Reka({ rzeczy: rz }).rzeczPod(60, 60), 'duza'); assert.equal(pulpit(rz, { warstwa: (id) => (id === 'duza' ? 1 : 0) }).rzeczPod(60, 60), 'duza', 'położona ręką leży nad mniejszą');
});

test('Ctrl+klik dokłada rzecz do zaznaczenia i odejmuje, jak w Windowsie, a Ctrl+ciągnięcie niesie samą tę rzecz (obca ręka, 24 XII: z sześciu klikniętych zaznaczona zostawała ostatnia)', () => {
  const r = nowa([R('a', 0, 0), R('b', 300, 0), R('c', 600, 0)]); klik(r, 50, 30, { ctrl: true }); klik(r, 350, 30, { ctrl: true }); klik(r, 650, 30, { ctrl: true }); assert.deepEqual(zazn(r), ['a', 'b', 'c']);
  klik(r, 350, 30, { ctrl: true }); assert.deepEqual(zazn(r), ['a', 'c']); ciagnij(r, [350, 30], [350, 230], { ctrl: true }); assert.deepEqual(prost(r, 'b'), { x: 300, y: 200, w: 100, h: 60 }); assert.deepEqual(prost(r, 'a'), { x: 0, y: 0, w: 100, h: 60 }); assert.deepEqual(prost(r, 'c'), { x: 600, y: 0, w: 100, h: 60 });
});
