// Sprawdziany mowy świata pod oknem Startu (public/start/mowa.mjs): czyste rachunki, bez przeglądarki. 2 XII 2026.
// Kto może mówić do paska (tylko ramki własnych okien) sprawdza przejście ręką; tu tylko to, co pasek liczy z cudzej mowy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAZW, PROBEK, ZDARZEN, DL_NAZWY, DL_ZDARZENIA, nazwaSygnalu, dopiszProbke, przyjmijSygnaly, poziomZdarzenia,
  dopiszZdarzenie, liczba, punktyWykresu, opisSygnalu, opisZdarzen } from '../public/start/mowa.mjs';

test('M1. sygnały: liczby skończone do serii, napis i prawda/fałsz jako słowo, reszta pominięta; najwyżej cztery nazwy', () => {
  const s = new Map();
  assert.equal(przyjmijSygnaly(s, { 'km/h': 42.3, fps: 31 }), true);
  assert.equal(przyjmijSygnaly(s, { 'km/h': 44, tryb: 'jazda', hamulec: true }), true);
  assert.deepEqual([...s.keys()], ['km/h', 'fps', 'tryb', 'hamulec']);
  assert.deepEqual(s.get('km/h').probki, [42.3, 44]);
  assert.equal(s.get('tryb').tekst, 'jazda');
  assert.equal(s.get('hamulec').tekst, 'true');
  assert.equal(NAZW, 4);
  assert.equal(przyjmijSygnaly(s, { piata: 1 }), false, 'piąta nazwa nie wchodzi');
  assert.ok(!s.has('piata'));
  assert.equal(przyjmijSygnaly(s, { fps: NaN, 'km/h': Infinity, tryb: { x: 1 }, hamulec: null }), false, 'nic skończonego');
  assert.deepEqual(s.get('km/h').probki, [42.3, 44]);
  for (const zle of [null, 42, 'km/h', [1, 2], undefined]) assert.equal(przyjmijSygnaly(new Map(), zle), false, String(zle));
});

test('M2. nazwy i słowa z ramki: jedna linia, ucięte; klucze z prototypu i dalsze niż 64. pomijamy', () => {
  const s = new Map();
  przyjmijSygnaly(s, { ['  bardzo\n długa   nazwa ' + 'x'.repeat(60)]: 1, '   ': 2, slowo: '  a\n\nb  ' + 'y'.repeat(60) });
  const [k] = s.keys();
  assert.equal(k.length, DL_NAZWY);
  assert.ok(k.startsWith('bardzo długa nazwa x'));
  assert.equal(s.size, 2, 'pusta nazwa nie wchodzi');
  assert.ok(s.get('slowo').tekst.startsWith('a b y'));
  assert.ok(s.get('slowo').tekst.length <= 24);
  assert.equal(nazwaSygnalu(' a \t b '), 'a b');
  const zDziedzictwem = Object.create({ wkradzione: 5 });
  zDziedzictwem.wlasne = 1;
  const s2 = new Map();
  przyjmijSygnaly(s2, zDziedzictwem);
  assert.deepEqual([...s2.keys()], ['wlasne']);
  const duzo = {};
  for (let i = 0; i < 1000; i++) duzo['smiec' + i] = { nie: 'liczba' };
  duzo.ostatni = 7;
  const s3 = new Map();
  assert.equal(przyjmijSygnaly(s3, duzo), false, 'po 64 kluczach dalej nie patrzymy');
});

test('M3. seria: najnowsze na końcu, najwyżej PROBEK (domyślnie 40), od najstarszej ucinane', () => {
  const p = [];
  for (let i = 1; i <= 50; i++) dopiszProbke(p, i);
  assert.equal(PROBEK, 40);
  assert.equal(p.length, 40);
  assert.equal(p[0], 11);
  assert.equal(p[39], 50);
  assert.deepEqual(dopiszProbke([1, 2, 3], 4, 3), [2, 3, 4]);
  const s = new Map();
  for (let i = 0; i < 45; i++) przyjmijSygnaly(s, { v: i }, { probek: 5 });
  assert.deepEqual(s.get('v').probki, [40, 41, 42, 43, 44]);
});

test('M4. poziom zdarzenia: info, uwaga, blad (i warn, error ze starej Jaskini), flag; reszta to info, także pola prototypu', () => {
  assert.deepEqual(['info', 'uwaga', 'warn', 'blad', 'error', 'flag'].map(poziomZdarzenia), ['info', 'uwaga', 'uwaga', 'blad', 'blad', 'flag']);
  for (const p of ['constructor', '__proto__', 'toString', 'hasOwnProperty', '', 'BLAD', undefined, null, 3, {}]) assert.equal(poziomZdarzenia(p), 'info', String(p));
});

test('M5. zdarzenia: najnowsze pierwsze, najwyżej ZDARZEN, jedna linia do 200 znaków, puste nic nie dopisuje', () => {
  const l = [];
  const t0 = new Date('2026-12-02T00:10:00Z');
  for (let i = 1; i <= 10; i++) assert.equal(dopiszZdarzenie(l, 'zdarzenie ' + i, i === 10 ? 'blad' : 'info', t0), true);
  assert.equal(ZDARZEN, 8);
  assert.equal(l.length, 8);
  assert.equal(l[0].tekst, 'zdarzenie 10');
  assert.equal(l[0].poziom, 'blad');
  assert.equal(l[7].tekst, 'zdarzenie 3');
  for (const zle of ['', '   \n ', null, 5, { text: 'x' }]) assert.equal(dopiszZdarzenie(l, zle, 'uwaga'), false, String(zle));
  assert.equal(l.length, 8);
  dopiszZdarzenie(l, '  Wypadek\n\nna   torze ' + 'z'.repeat(300), 'uwaga', t0);
  assert.equal(l[0].tekst.length, DL_ZDARZENIA);
  assert.ok(l[0].tekst.startsWith('Wypadek na torze z'));
  const opis = opisZdarzen(l.slice(0, 2));
  assert.equal(opis.split('\n').length, 2);
  assert.match(opis.split('\n')[0], /uwaga: Wypadek na torze/);
  assert.match(opis.split('\n')[1], /błąd: zdarzenie 10$/);
  const zn = [];
  dopiszZdarzenie(zn, 'znacznik', 'flag', t0);
  dopiszZdarzenie(zn, 'tu jest skok', 'flag', t0);
  assert.deepEqual(opisZdarzen(zn).split('\n').map((x) => x.replace(/^\S+ /, '')), ['znacznik: tu jest skok', 'znacznik'], 'znacznik bez opisu bez powtórzenia');
});

test('M6. wykresik: najnowsza próbka przy prawej krawędzi, krótka seria rośnie od prawej, stała to kreska w połowie', () => {
  assert.equal(punktyWykresu([]), '');
  assert.equal(punktyWykresu([5]), '');
  const pelna = Array.from({ length: 40 }, (_, i) => i);
  const pkt = punktyWykresu(pelna, 48, 14).split(' ').map((p) => p.split(',').map(Number));
  assert.equal(pkt.length, 40);
  assert.deepEqual(pkt[0], [0, 13], 'najstarsza i najmniejsza: lewy dół');
  assert.deepEqual(pkt[39], [48, 1], 'najnowsza i największa: prawa góra');
  const krotka = punktyWykresu([1, 2, 3], 48, 14).split(' ').map((p) => p.split(',').map(Number));
  assert.equal(krotka[2][0], 48);
  assert.ok(krotka[0][0] > 40, 'trzy próbki zajmują tylko prawy brzeg: szerokość to zawsze ten sam czas');
  const stala = punktyWykresu([7, 7, 7], 48, 14).split(' ').map((p) => Number(p.split(',')[1]));
  assert.deepEqual(stala, [7, 7, 7]);
  const skrajne = punktyWykresu([-1e308, 1e308, 0, Number.MAX_VALUE], 48, 14);
  assert.doesNotMatch(skrajne, /NaN|Infinity/);
  for (const p of skrajne.split(' ')) { const y = Number(p.split(',')[1]); assert.ok(y >= 1 && y <= 13, p); }
});

test('M7. co widać i co mówi podpowiedź: liczba po polsku, zakres serii z odmianą, słowo bez wykresu, ogromne krótko', () => {
  assert.equal(liczba(42.3), '42,3');
  assert.equal(liczba(1234.56), '1235', 'od 100 bez części ułamkowej; cztery cyfry po polsku bez odstępu');
  assert.equal(liczba(12345.6), '12 346');
  assert.equal(liczba(1e300), '1,00e+300');
  assert.ok(liczba(-5e12).length < 12);
  assert.deepEqual(opisSygnalu('km/h', { probki: [], tekst: null }), { wartosc: '–', tytul: 'km/h' });
  assert.deepEqual(opisSygnalu('km/h', { probki: [12], tekst: null }), { wartosc: '12', tytul: 'km/h: 12' });
  const o = opisSygnalu('km/h', { probki: [12, 48.25, 30.5], tekst: null });
  assert.equal(o.wartosc, '30,5');
  assert.equal(o.tytul, 'km/h: 30,5; ostatnie 3 próbki, od 12 do 48,25');
  assert.match(opisSygnalu('fps', { probki: Array(22).fill(30), tekst: null }).tytul, /ostatnie 22 próbki/);
  assert.match(opisSygnalu('fps', { probki: Array(12).fill(30), tekst: null }).tytul, /ostatnie 12 próbek/);
  assert.match(opisSygnalu('fps', { probki: Array(40).fill(30), tekst: null }).tytul, /ostatnie 40 próbek/);
  assert.deepEqual(opisSygnalu('tryb', { probki: [1, 2], tekst: 'jazda' }), { wartosc: 'jazda', tytul: 'tryb: jazda' });
});

test('M8. ogromny tekst od świata: najpierw ucięcie, potem białe znaki (10 MB nie trzyma strony), wynik jak dla krótkiego', () => {
  // niezależny atak na #122, 2 XII: 100 MB zdarzenia trzymało stronę Startu 8,2 s, bo zamiana białych znaków szła po całości
  const lista = [], s = new Map();
  const ogromny = 'a  b\n'.repeat(2_000_000); // 10 MB
  const t0 = performance.now();
  assert.equal(dopiszZdarzenie(lista, ogromny, 'blad'), true);
  przyjmijSygnaly(s, { ['n' + ' '.repeat(5_000_000) + 'x']: 1, stan: 'z  '.repeat(3_000_000) });
  const ms = performance.now() - t0;
  assert.ok(ms < 150, 'trwało ' + Math.round(ms) + ' ms');
  assert.ok(lista[0].tekst.length <= DL_ZDARZENIA);
  assert.equal(lista[0].tekst.slice(0, 7), 'a b a b');
  assert.ok([...s.keys()].every((k) => k.length <= 24));
  assert.ok(s.get('stan').tekst.length <= 24);
  // obiekt zamiast napisu nie jest zamieniany na tekst (String(ogromnej tablicy) też kosztowało)
  assert.equal(dopiszZdarzenie(lista, ['x'.repeat(10)], 'info'), false);
});
