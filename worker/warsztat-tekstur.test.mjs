// Warsztat tekstur bez ekranu (twarz/warsztat-tekstur.mjs): warstwy, mapy, kształty, zaznaczenie, barwy. 25 XII 2026, Opus czatu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../twarz/warsztat-tekstur.mjs';
import { kafel, piksele, barwyKafla, rgba, wiersz, klatkiZ } from '../twarz/tekstury.mjs';

const nowy = (px, barwy, wiecej = {}) => ({ format: 'tekstury/1', bok: px.length, kafle: [{ id: 'k', nazwa: 'K', w: px[0].length, h: px.length, barwy, px: Object.fromEntries(px.map((t, y) => [String(y).padStart(2, '0'), t])), ...wiecej }] });
const rzedy = (s, id = 'k') => { const k = kafel(s, id); return Array.from({ length: k.h }, (_, y) => wiersz(s, k, y)); };
const B = { a: '#000000', b: '#808080', c: '#ffffff' };

const rgb = (s, x, y, id = 'k') => { const k = kafel(s, id), i = (y * k.w + x) * 4; return [...piksele(s, k).slice(i, i + 4)]; };

test('kafel bez warstw jest jedną warstwą, a rozwarstwiony i spłaszczony wraca do tego samego', () => {
  const s = nowy(['ab', 'c.'], { ...B }), przed = JSON.stringify(s.kafle[0]); W.rozwarstw(s, 'k'); assert.equal(kafel(s, 'k').warstwy.length, 1); assert.equal(kafel(s, 'k').px, undefined, 'jedno źródło obrazu'); assert.deepEqual(rgb(s, 1, 0), [128, 128, 128, 255]); assert.deepEqual(rgb(s, 1, 1), [0, 0, 0, 0]);
  W.splaszcz(s, 'k'); assert.deepEqual(JSON.parse(przed), JSON.parse(JSON.stringify(s.kafle[0])));
});
test('górna warstwa zasłania, pusty piksel odsłania, ukryta nie liczy się wcale, a spód zostaje cały', () => {
  const s = nowy(['aa', 'aa'], { ...B }), w = W.nowaWarstwa(s, 'k'), k = kafel(s, 'k'); W.maluj(s, 'k', [[0, 0, 'c']], w); assert.deepEqual(rgb(s, 0, 0), [255, 255, 255, 255]); assert.equal(k.warstwy[0].px['00'], 'aa'); W.maluj(s, 'k', [[0, 0, '.'], [1, 1, 'b']], w); assert.deepEqual(rgb(s, 0, 0), [0, 0, 0, 255]); assert.deepEqual(rgb(s, 1, 1), [128, 128, 128, 255]);
  W.warstwa(k, w).ukryta = 1; assert.deepEqual(rgb(s, 1, 1), [0, 0, 0, 255]); W.maluj(s, 'k', [[1, 0, 'c']]); assert.equal(k.warstwy[1].px['00'], '.c', 'bez nazwy warstwy maluje się na wierzchniej'); assert.equal(W.warstwa(k, 'nie ma').id, w);
});
test('krycie i tryby jak w każdym edytorze z warstwami, a paleta człowieka się od nich nie zmienia', () => {
  const s = nowy(['aa', 'c.'], { ...B }), w = W.nowaWarstwa(s, 'k', { moc: 50 }), k = kafel(s, 'k'); W.maluj(s, 'k', [[0, 0, 'c'], [0, 1, 'a'], [1, 1, 'c']], w); assert.deepEqual(rgb(s, 0, 0), [128, 128, 128, 255]); assert.deepEqual(rgb(s, 0, 1), [128, 128, 128, 255]); assert.deepEqual(rgb(s, 1, 1), [255, 255, 255, 128], 'na pustym barwa zostaje sobą');
  delete W.warstwa(k, w).moc; W.warstwa(k, w).tryb = 'mnoz'; assert.deepEqual(rgb(s, 0, 0), [0, 0, 0, 255], 'czerń razy biel to czerń'); W.maluj(s, 'k', [[0, 1, 'b']], w); assert.deepEqual(rgb(s, 0, 1), [128, 128, 128, 255], 'biel razy szary to szary'); W.warstwa(k, w).tryb = 'dodaj'; assert.deepEqual(rgb(s, 0, 0), [255, 255, 255, 255]); W.warstwa(k, w).tryb = 'zlosliwy'; assert.deepEqual(rgb(s, 0, 1), [128, 128, 128, 255], 'nieznany tryb to zwykła warstwa'); W.warstwa(k, w).tryb = '__proto__'; assert.deepEqual(rgb(s, 0, 1), [128, 128, 128, 255]);
  assert.deepEqual(Object.keys(k.barwy), ['a', 'b', 'c']);
});
test('scalenie w dół i spłaszczenie nie zmieniają obrazu, a dochodzą tylko barwy, których nie było', () => {
  const zrob = () => { const s = nowy(['ab', 'bc'], { ...B }), w = W.nowaWarstwa(s, 'k', { moc: 40 }); W.maluj(s, 'k', [[0, 0, 'c'], [1, 1, 'a'], [1, 0, 'b']], w); return [s, w]; };
  for (const jak of ['scal', 'splaszcz']) { const [s, w] = zrob(), przed = [...piksele(s, kafel(s, 'k'))]; if (jak === 'scal') assert.equal(W.scalWDol(s, 'k', w), ''); else W.splaszcz(s, 'k'); const k = kafel(s, 'k'); assert.equal(k.warstwy, undefined, 'jedna zwykła warstwa to znowu zwykły kafel'); assert.deepEqual([...piksele(s, k)], przed); assert.equal(Object.keys(k.barwy).length, 5); }
  const [s, w] = zrob(); assert.equal(W.usunWarstwe(s, 'k', w), ''); assert.deepEqual(rzedy(s), ['ab', 'bc']); assert.equal(W.usunWarstwe(s, 'k', 'w1'), null, 'ostatniej się nie usuwa');
});
test('odmiana z warstwami dokłada barwy u siebie, a wzór zostaje przy swoich', () => {
  const s = nowy(['aa', 'cc'], { ...B }); s.kafle.push({ id: 'k-2', nazwa: 'K 2', w: 2, h: 2, odmiana: 'k', barwy: {}, px: { '00': 'aa', '01': 'cc' } }); const w = W.nowaWarstwa(s, 'k-2', { moc: 25 }); W.maluj(s, 'k-2', [[0, 0, 'c']], w); assert.deepEqual(rgb(s, 0, 0, 'k-2'), [64, 64, 64, 255]); W.splaszcz(s, 'k-2'); assert.deepEqual(Object.keys(kafel(s, 'k').barwy), ['a', 'b', 'c']); assert.equal(Object.keys(kafel(s, 'k-2').barwy).length, 1); assert.deepEqual(W.zbedneBarwy(s, 'k'), ['b']);
});
test('mapy: jedna cyfra na piksel, domyślna wartość nie zajmuje miejsca, dopóki nikt nie rusza', () => {
  const s = nowy(['abc', 'abc', 'abc'], { ...B }), k = kafel(s, 'k'); assert.equal(W.mapa(s, k, 'wys'), null); W.wpiszMape(s, 'k', 'wys', [[1, 1, 15]]); assert.deepEqual(k.wys, { '00': '777', '01': '7f7', '02': '777' }); assert.equal(W.wpiszMape(s, 'k', 'wys', [[1, 1, 15]]), 0);
  W.wypukloscZBarw(s, 'k'); assert.deepEqual([...W.mapa(s, k, 'wys')].slice(0, 3), [0, 8, 15]); assert.equal(W.wpiszMape(s, 'k', 'barwa', [[0, 0, 1]]), 0, 'nieznana mapa nie powstaje');
});
test('kształty: elipsa jest symetryczna i zamknięta, pusta w środku jest brzegiem pełnej', () => {
  for (const [w, h] of [[1, 1], [2, 2], [5, 5], [8, 8], [9, 5], [16, 11]]) { const p = W.elipsa([0, 0], [w - 1, h - 1], true), b = W.elipsa([0, 0], [w - 1, h - 1], false), S = new Set(p.map(String)); assert.ok(p.every(([x, y]) => S.has([w - 1 - x, y].join()) && S.has([x, h - 1 - y].join())), w + '×' + h); assert.ok(b.every((q) => S.has(String(q)))); assert.ok(p.some(([x]) => x === 0) && p.some(([, y]) => y === 0), 'dotyka brzegów'); }
  assert.equal(W.prostokat([3, 3], [0, 1], true).length, 12); assert.equal(W.prostokat([0, 0], [3, 3], false).length, 12); assert.equal(W.pedzel(5, true).length, 21); assert.equal(W.pedzel(3).length, 9);
});
test('kreska z ręki bez schodków i symetria', () => {
  assert.deepEqual(W.bezRogow([[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]]), [[0, 0], [1, 1], [2, 2]]); assert.deepEqual(W.symetria([[0, 0]], 4, 4, { x: true, y: true }).map(String).sort(), ['0,0', '0,3', '3,0', '3,3']);
});
test('obszar przechodzi przez szew, a próg bierze podobne barwy', () => {
  const t = ['abba', 'bbbb', 'bbbb', 'abba'], pal = new Map(Object.entries({ a: [0, 0, 0, 255], b: [10, 10, 10, 255] })); assert.equal(W.obszar(t, 4, 4, [0, 0], pal).length, 4, 'cztery rogi to jedna plama'); assert.equal(W.obszar(t, 4, 4, [0, 0], pal, 12).length, 16); assert.equal(W.obszar(['ab', 'ba'], 2, 2, [0, 0], pal, 0, true).length, 2);
});
test('przejście: skrajne barwy na końcach, raster pośrodku, tylko w zaznaczeniu', () => {
  const l = W.przejscie([0, 0], [15, 0], ['a', 'c'], 16, 4); assert.equal(l.length, 64); assert.ok(l.filter(([x]) => x === 0).every(([, , z]) => z === 'a')); assert.ok(l.filter(([x]) => x === 15).every(([, , z]) => z === 'c')); const sr = l.filter(([x]) => x === 7 || x === 8).map(([, , z]) => z); assert.ok(sr.includes('a') && sr.includes('c'));
  const m = W.maskaZ([[2, 2]], 16, 4); assert.equal(W.przejscie([0, 0], [15, 0], ['a', 'c'], 16, 4, m).length, 1);
});
test('zaznaczenie: dodawanie, odejmowanie, obrys, lasso', () => {
  let m = W.maskaZ(W.prostokat([1, 1], [3, 2], true), 6, 6); m = W.maskaZ([[5, 5]], 6, 6, m, 'dodaj'); assert.deepEqual(W.maskaObrys(m, 6, 6), { x: 1, y: 1, w: 5, h: 5 }); m = W.maskaZ([[5, 5]], 6, 6, m, 'odejmij'); assert.deepEqual(W.maskaObrys(m, 6, 6), { x: 1, y: 1, w: 3, h: 2 }); assert.equal(W.maskaOdwroc(m).reduce((a, b) => a + b, 0), 30); assert.ok(W.maskaPusta(W.maskaZ([], 6, 6)));
  assert.equal(W.lasso([[1, 1], [5, 1], [5, 5], [1, 5]], 6, 6).length, 16);
});
test('wycięty kawałek obraca się i odbija bez strat, razem ze swoją wypukłością', () => {
  const s = nowy(['abc', 'cba'], { ...B }), k = kafel(s, 'k'); W.wpiszMape(s, 'k', 'wys', [[0, 0, 15], [2, 1, 1]]); const c = W.wytnij(s, k, null, null); assert.deepEqual([c.t, c.mapy.wys, c.m], [['abc', 'cba'], ['f77', '771'], ['111', '111']]);
  assert.deepEqual(W.obroc(c, 'poziomo').t, ['cba', 'abc']); assert.deepEqual(W.obroc(c, 'pionowo').mapy.wys, ['771', 'f77']); const p = W.obroc(c, 'wPrawo'); assert.deepEqual([p.w, p.h, p.t, p.mapy.wys], [2, 3, ['ca', 'bb', 'ac'], ['7f', '77', '17']]); assert.deepEqual(W.obroc(p, 'wLewo').t, c.t); assert.deepEqual(W.obroc(W.obroc(c, 'wPrawo'), 'wPrawo').t, W.obroc(W.obroc(c, 'poziomo'), 'pionowo').t); assert.deepEqual(W.skaluj(c, 6, 4).t, ['aabbcc', 'aabbcc', 'ccbbaa', 'ccbbaa']);
  const m = W.maskaZ([[1, 0], [1, 1]], 3, 2), q = W.wytnij(s, k, null, m); assert.deepEqual([q.x, q.y, q.w, q.h, q.t, q.b], [1, 0, 1, 2, ['b', 'b'], { b: '#808080' }]);
});
test('niesiony drugi raz oddaje to, co było pod nim; w innym kaflu bierze jego znaki, a barwa, której tam nie było, dochodzi', () => {
  const s = nowy(['aaaa', 'aaaa', 'bbbb', 'bbbb'], { ...B }), c = { x: 0, y: 0, w: 2, h: 1, t: ['c.'], b: { c: '#ffffff' }, m: ['11'], mapy: {} }; const przed = rzedy(s), pod = W.poloz(s, 'k', null, c, 3, 1); assert.deepEqual(rzedy(s), ['aaaa', 'aaac', 'bbbb', 'bbbb'], 'dziura w kawałku nie wymazuje'); W.odloz(s, 'k', null, pod); assert.deepEqual(rzedy(s), przed); W.poloz(s, 'k', null, { ...c, t: ['cc'] }, 3, 2); assert.deepEqual(rzedy(s)[2], 'cbbc', 'przez szew');
  s.kafle.push({ id: 'inny', nazwa: 'Inny', w: 2, h: 2, barwy: { a: '#112233' }, px: { '00': 'aa', '01': 'aa' } }); W.poloz(s, 'inny', null, c, 0, 0); assert.deepEqual(kafel(s, 'inny').barwy, { a: '#112233', b: '#ffffff' }); assert.deepEqual(rzedy(s, 'inny'), ['ba', 'aa']);
  const m = W.maskaKawalka(c, 3, 3, 4, 4); assert.deepEqual([...m].map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [12, 15]);
});
test('cały kafel: obrót, odbicie i przesunięcie biorą wszystkie warstwy i mapy', () => {
  const s = nowy(['ab', 'cc'], { ...B }), k = kafel(s, 'k'); W.wpiszMape(s, 'k', 'wys', [[0, 0, 15]]); const w = W.nowaWarstwa(s, 'k'); W.maluj(s, 'k', [[1, 1, 'a']], w); W.calyKafel(s, 'k', 'poziomo'); assert.deepEqual([k.warstwy[0].px, k.warstwy[1].px, k.wys], [{ '00': 'ba', '01': 'cc' }, { '00': '..', '01': 'a.' }, { '00': '7f', '01': '77' }]); W.calyKafel(s, 'k', [1, 1]); assert.deepEqual([k.warstwy[0].px, k.warstwy[1].px, k.wys], [{ '00': 'cc', '01': 'ab' }, { '00': '.a', '01': '..' }, { '00': '77', '01': 'f7' }]); W.calyKafel(s, 'k', 'wPrawo'); assert.deepEqual(k.warstwy[0].px, { '00': 'ac', '01': 'bc' });
});
test('przepis: ten sam numer daje ten sam kafel, inny inny; zawija się, mieści w zwykłym zapisie i ma własną wypukłość', () => {
  for (const n of Object.keys(W.PRZEPISY)) for (const bok of [16, 32, 64]) { const a = W.zPrzepisu(n, { bok, los: 3 }), b = W.zPrzepisu(n, { bok, los: 3 }), c = W.zPrzepisu(n, { bok, los: 4 }); assert.deepEqual(a, b, n); if (!['krata', 'szklo'].includes(n)) assert.notDeepEqual(a.px, c.px, n + ' ' + bok); assert.equal(Object.keys(a.px).length, bok); for (const m of [a.px, a.wys, a.polysk, a.swiatlo]) if (m) assert.ok(Object.values(m).every((t) => t.length === bok), n + ' ' + bok); assert.ok(Object.keys(a.barwy).length <= 12, n); const uz = new Set(Object.values(a.px).join('')); uz.delete('.'); assert.deepEqual([...uz].sort(), Object.keys(a.barwy).sort(), n + ': w palecie tylko to, co jest na kaflu'); assert.ok(new Set(Object.values(a.wys).join('')).size > 1, n + ': nie jest płaski'); }
  assert.equal(W.zPrzepisu('nie-ma'), null); assert.notDeepEqual(W.zPrzepisu('cegla', { barwa: '#4060a0' }).barwy, W.zPrzepisu('cegla').barwy);
});
test('rampa: od ciemnej do jasnej, barwa w środku nietknięta, cień chłodniejszy od światła', () => {
  for (const b of ['#c08a50', '#4a7a35', '#5560a8', '#8a8a8a', '#d03030']) { const r = W.rampa(b, 7), j = r.map((x) => W.hsl(x)[2]); assert.equal(r[3], b); assert.ok(j.every((v, i) => !i || v > j[i - 1]), b + ' ' + r); assert.equal(new Set(r).size, 7); }
  const [ch] = W.hsl(W.rampa('#c08a50', 5)[0]), [ci] = W.hsl(W.rampa('#c08a50', 5)[4]); assert.ok(ch < 30 || ch > 200, 'cień ' + ch); assert.ok(ci > 30, 'światło ' + ci);
  for (const b of ['#c08a50', '#123456', '#ffffff', '#000000', '#00ff80']) assert.equal(W.zHsl(...W.hsl(b)), b);
});
test('uproszczenie zostawia najczęstsze barwy i działa także na warstwach i odmianach', () => {
  const s = nowy(['abcd', 'abcd'], { a: '#000000', b: '#040404', c: '#fafafa', d: '#ffffff' }); s.kafle.push({ id: 'k-2', nazwa: 'K 2', w: 4, h: 2, odmiana: 'k', barwy: {}, px: { '00': 'bbbb', '01': 'dddd' } }); W.nowaWarstwa(s, 'k'); assert.equal(W.uproscBarwy(s, 'k', 2), 2); assert.deepEqual(Object.keys(kafel(s, 'k').barwy), ['b', 'd'], 'częstsza wygrywa'); assert.deepEqual(rzedy(s), ['bbdd', 'bbdd']); assert.deepEqual(rzedy(s, 'k-2'), ['bbbb', 'dddd']);
});
test('kreska na warstwie rusza tylko swoje wiersze i przechodzi przez szew', () => {
  const s = nowy(Array.from({ length: 8 }, () => 'aaaaaaaa'), { ...B }), w = W.nowaWarstwa(s, 'k'), l = W.warstwa(kafel(s, 'k'), w); assert.equal(W.maluj(s, 'k', [[3, 2, 'c'], [4, 2, 'c'], [-1, 9, 'b']], w), 3); assert.deepEqual(Object.keys(l.px), ['02', '01']); assert.equal(l.px['01'], '.......b');
});
test('paleta z pliku: Lospec .hex, GIMP .gpl, JASC .pal, sam tekst', () => {
  assert.deepEqual(W.paletaZTekstu('0d2b45\n203c56\n0d2b45\n'), ['#0d2b45', '#203c56']); assert.deepEqual(W.paletaZTekstu('GIMP Palette\nName: Zima\n#\n 13  43  69\tnoc\n255 236 214 śnieg\n'), ['#0d2b45', '#ffecd6']); assert.deepEqual(W.paletaZTekstu('JASC-PAL\r\n0100\r\n2\r\n13 43 69\r\n32 60 86\r\n'), ['#0d2b45', '#203c56']); assert.deepEqual(W.paletaZTekstu('barwy: #FF00aa, #00ff00'), ['#ff00aa', '#00ff00']); assert.deepEqual(W.paletaZTekstu('nic tu nie ma'), []);
  const s = nowy(['ab'], { ...B }); assert.deepEqual(W.paletaZTekstu(W.paletaDoHex(s, kafel(s, 'k'))), ['#000000', '#808080', '#ffffff']);
});
test('klatki: nowa staje za tą, na której stoi ręka, a przestawiane są obrazy, więc pod id kafla stoi zawsze pierwsza', () => {
  const s = nowy(['ab', 'ab'], { ...B }), px = (id) => rzedy(s, id).join('/'); s.kafle.push({ id: 'inny', nazwa: 'Inny', w: 2, h: 2, barwy: {}, px: {} }); const k2 = W.nowaKlatka(s, 'k'), k3 = W.nowaKlatka(s, k2, { pusta: true }); assert.deepEqual(klatkiZ(s, 'k'), ['k', k2, k3]); assert.deepEqual(s.kafle.map((k) => k.id), ['k', k2, k3, 'inny']);
  assert.equal(px(k2), 'ab/ab'); assert.equal(px(k3), '../..'); assert.equal(kafel(s, k2).barwy, undefined); W.maluj(s, k2, [[0, 0, 'c']]); W.maluj(s, k3, [[1, 1, 'c']]); const srodek = W.nowaKlatka(s, 'k'); assert.deepEqual(klatkiZ(s, 'k'), ['k', srodek, k2, k3], 'za pierwszą, nie na końcu'); W.usunKlatke(s, srodek);
  assert.equal(W.przestawKlatke(s, k3, 0), 'k'); assert.deepEqual(klatkiZ(s, 'k').map(px), ['../.c', 'ab/ab', 'cb/ab'], 'trzecia na początek: jej obraz staje pod id kafla'); assert.deepEqual(klatkiZ(s, 'k'), ['k', k3, k2]);
  assert.equal(W.przestawKlatke(s, 'k', 2), k3); assert.deepEqual(klatkiZ(s, 'k').map(px), ['ab/ab', 'cb/ab', '../.c'], 'pierwsza na koniec'); assert.deepEqual(klatkiZ(s, 'k'), ['k', k2, k3]); assert.equal(W.przestawKlatke(s, k2, 9), k2); assert.deepEqual(klatkiZ(s, 'k'), ['k', k3, k2], 'dalsze niosą swoje id ze sobą'); assert.equal(W.przestawKlatke(s, k2, 1), k2); assert.deepEqual(klatkiZ(s, 'k').map(px), ['ab/ab', 'cb/ab', '../.c']); assert.equal(s.kafle.at(-1).id, 'inny');
  assert.equal(W.usunKlatke(s, 'k'), 'k', 'usunięta pierwsza: druga wchodzi na jej miejsce'); assert.deepEqual(klatkiZ(s, 'k').map(px), ['cb/ab', '../.c']); assert.equal(W.usunKlatke(s, k3), 'k'); assert.equal(W.usunKlatke(s, 'k'), null, 'ostatnia zostaje'); assert.deepEqual(s.kafle.map((k) => k.id), ['k', 'inny']);
});
test('klatki niosą warstwy i mapy, a pasek z obrazka tnie się w pionie i w poziomie', () => {
  const s = nowy(['ab', 'cc', '.a', 'bb'], { ...B }, { wys: { '00': '0f', '02': '3' } }); W.nowaWarstwa(s, 'k', { n: 'Cień', px: { '03': 'aa' }, moc: 50, tryb: 'mnoz' }); assert.equal(W.tnijNaKlatki(s, 'k', 3), 0, 'na trzy się nie dzieli'); assert.equal(W.tnijNaKlatki(s, 'k', 2), 2); const [a, b] = klatkiZ(s, 'k').map((id) => kafel(s, id));
  assert.deepEqual([a.w, a.h, b.w, b.h], [2, 2, 2, 2]); assert.deepEqual([a.warstwy.map((l) => l.px), b.warstwy.map((l) => l.px)], [[{ '00': 'ab', '01': 'cc' }, {}], [{ '00': '.a', '01': 'bb' }, { '01': 'aa' }]]); assert.deepEqual([a.wys, b.wys], [{ '00': '0f' }, { '00': '3' }]); assert.deepEqual([b.warstwy[1].moc, b.warstwy[1].tryb], [50, 'mnoz']); assert.equal(W.tnijNaKlatki(s, 'k', 2), 0, 'pocięty już jest');
  const p = nowy(['abcc', 'ba..'], { ...B }); assert.equal(W.tnijNaKlatki(p, 'k', 2, { wBok: true }), 2); assert.deepEqual(klatkiZ(p, 'k').map((id) => rzedy(p, id)), [['ab', 'ba'], ['cc', '..']]);
});
test('kafel z klatkami powiela się i usuwa cały, a barwa używana tylko w klatce nie jest zbędna', () => {
  const s = nowy(['ab', 'ab'], { ...B, d: '#ff0000', e: '#00ff00' }), k2 = W.nowaKlatka(s, 'k'); W.maluj(s, k2, [[0, 0, 'd']]); assert.deepEqual(W.zbedneBarwy(s, 'k').sort(), ['c', 'e']); const o = W.powielKafel(s, k2, { odmiana: true }), n = W.powielKafel(s, 'k'); assert.deepEqual(s.kafle.map((k) => k.id), ['k', k2, n, n + '-k2', o, o + '-k2']);
  assert.equal(kafel(s, o).odmiana, 'k'); assert.deepEqual(kafel(s, o).barwy, {}); assert.deepEqual(barwyKafla(s, kafel(s, o + '-k2')), barwyKafla(s, kafel(s, 'k')), 'klatka odmiany maluje barwami wzoru'); assert.deepEqual(rgb(s, 0, 0, o + '-k2'), [255, 0, 0, 255]); assert.equal(kafel(s, n).odmiana, undefined); assert.equal(kafel(s, n + '-k2').klatkaZ, n);
  W.usunKafel(s, k2); assert.deepEqual(s.kafle.map((k) => k.id), [n, n + '-k2', o, o + '-k2']); assert.equal(kafel(s, o).odmiana, undefined); assert.deepEqual(rgb(s, 0, 0, o + '-k2'), [255, 0, 0, 255], 'odmiana przejmuje barwy po usuniętym wzorze'); W.usunKafel(s, o); assert.deepEqual(s.kafle.map((k) => k.id), [n, n + '-k2']);
});

test('duży obrazek schodzi do jednego kafla: mało barw, zawsze tak samo, a jaskrawy szczegół zostaje', () => { // Opus Code, 27 XII: zrzut z Rozmowy puszczony na „Tekstury” dawał 96 kafli
  const w = 640, h = 360, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(Math.hypot(x - 320, y - 180) < 9 ? [255, 0, 120, 255] : [60 + ((x * 7 + y * 13) % 40), 120 + ((x + y) % 60), 50, 255], (y * w + x) * 4);
  const k = W.zObrazu(d, w, h), b = Object.values(k.barwy); assert.deepEqual([k.w, k.h], [64, 64]); assert.ok(b.length > 4 && b.length <= 16, 'barw: ' + b.length); for (const x of b) assert.match(x, /^#[0-9a-f]{6}$/); assert.deepEqual(W.zObrazu(d, w, h), k); assert.ok(b.map(rgba).some(([r, g]) => r > 200 && g < 60), 'różowa kropka: ' + b.join(' '));
  const pusty = W.zObrazu(new Uint8ClampedArray(300 * 300 * 4), 300, 300); assert.equal(Object.keys(pusty.barwy).length, 0); const jedna = W.zObrazu(Uint8ClampedArray.from({ length: 300 * 300 * 4 }, (_, i) => [10, 200, 30, 255][i % 4]), 300, 300); assert.deepEqual(Object.values(jedna.barwy), ['#0ac81e']); });
