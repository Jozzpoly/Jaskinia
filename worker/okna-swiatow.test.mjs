// Sprawdziany części warstwy okien, która nie potrzebuje przeglądarki (public/okna-swiatow.mjs): granice ekranu,
// przyklejanie, pełny ekran i pamięć układu. Zachowanie w oknie przeglądarki (ciągnięcie, róg, przyklejanie ręką,
// na wierzch, dwuklik, przeładowanie, telefon) sprawdza przyrząd okna-swobodne-proba.mjs (Edge przez DevTools)
// i sprawdzian podłogi pulpitu Opusa czatu. Opus Code, 27 XI 2026 (tor 1).
import test from 'node:test';
import assert from 'node:assert/strict';

const M = await import('../public/okna-swiatow.mjs');
// ekran 1440 px szerokości, pasek u góry kończy się na 60 px, dok zaczyna się na 860 px
const E = { szer: 1440, gora: 60, dol: 860 };

test('OS1. granice z paskiem (tak od 21 XI): okno wysunięte za krawędź zostawia 80 px paska, nie wchodzi na pasek ani pod dok i nie jest mniejsze niż 280 na 160', () => {
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, E), { x: 80 - 600, y: 60, w: 600, h: 400 });
  assert.deepEqual(M.wGranicach({ x: 5000, y: 5000, w: 600, h: 400 }, E), { x: 1440 - 80, y: 860 - 40, w: 600, h: 400 });
  assert.deepEqual(M.wGranicach({ x: 10, y: 100, w: 100, h: 50 }, E), { x: 10, y: 100, w: 280, h: 160 });
  assert.deepEqual(M.wGranicach({ x: 10, y: 100, w: 3000, h: 3000 }, E), { x: 10, y: 100, w: 1440, h: 800 });
  // domyślne granice to pasek: wywołanie bez trzeciego argumentu daje to samo
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, E, 'pasek'), M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, E));
});

test('OS2. granice „całe okno na ekranie” (czerwcowy pulpit): okno nie wychodzi za żadną krawędź, także dół zostaje nad dokiem', () => {
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, E, 'calosc'), { x: 0, y: 60, w: 600, h: 400 });
  assert.deepEqual(M.wGranicach({ x: 5000, y: 5000, w: 600, h: 400 }, E, 'calosc'), { x: 840, y: 460, w: 600, h: 400 });
  // okno szersze niż ekran dostaje szerokość ekranu i stoi przy lewej krawędzi
  assert.deepEqual(M.wGranicach({ x: 300, y: 100, w: 3000, h: 3000 }, E, 'calosc'), { x: 0, y: 60, w: 1440, h: 800 });
});

test('OS3. przyklejenie: połowy leżą obok siebie bez nakładania i bez szczeliny (także przy nieparzystej szerokości), całość to cały obszar między paskiem a dokiem', () => {
  assert.deepEqual(M.prostokatPrzyklejenia('lewo', E), { x: 0, y: 60, w: 720, h: 800 });
  assert.deepEqual(M.prostokatPrzyklejenia('prawo', E), { x: 720, y: 60, w: 720, h: 800 });
  assert.deepEqual(M.prostokatPrzyklejenia('calosc', E), { x: 0, y: 60, w: 1440, h: 800 });
  assert.equal(M.prostokatPrzyklejenia('gora', E), null);
  const N = { ...E, szer: 1441 };
  const l = M.prostokatPrzyklejenia('lewo', N), p = M.prostokatPrzyklejenia('prawo', N);
  assert.equal(l.x + l.w, p.x);
  assert.equal(p.x + p.w, 1441);
});

test('OS4. strefa przyklejania pod wskaźnikiem: górna krawędź daje cały ekran, lewa i prawa połowę, środek nic', () => {
  assert.deepEqual(M.strefaPrzyklejania(500, 60 + 12, E, 12), M.prostokatPrzyklejenia('calosc', E));
  assert.deepEqual(M.strefaPrzyklejania(12, 400, E, 12), M.prostokatPrzyklejenia('lewo', E));
  assert.deepEqual(M.strefaPrzyklejania(1440 - 12, 400, E, 12), M.prostokatPrzyklejenia('prawo', E));
  assert.equal(M.strefaPrzyklejania(500, 400, E, 12), null);
  assert.equal(M.strefaPrzyklejania(13, 400, E, 12), null);
});

test('OS5. pełny ekran rozpoznany z tolerancją zaokrągleń 2 px, a o 3 px obok już nie', () => {
  assert.equal(M.jestCaly({ x: 0, y: 60, w: 1440, h: 800 }, E), true);
  assert.equal(M.jestCaly({ x: 2, y: 58, w: 1438, h: 802 }, E), true);
  assert.equal(M.jestCaly({ x: 3, y: 60, w: 1440, h: 800 }, E), false);
});

// pamięć w stylu localStorage: getItem i setItem na zwykłej mapie
const magazyn = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };

test('OS6. pamięć przeglądarki czyta układ zapisany przed wydzieleniem modułu (ten sam wpis i format co okna-swobodne.js) i dopisuje do niego', () => {
  const stary = { 'B /gosc/abc': { x: 1, y: 2, w: 300, h: 200 }, '/gosc/abc': { x: 5, y: 6, w: 400, h: 300, przed: { x: 0, y: 0, w: 10, h: 10 } } };
  const mg = magazyn({ 'jaskinia:okna:uklad:v1': JSON.stringify(stary) });
  assert.equal(M.KLUCZ_PRZEGLADARKI, 'jaskinia:okna:uklad:v1');
  const p = M.pamiecPrzegladarki(undefined, mg);
  assert.deepEqual(p.czytaj('B /gosc/abc'), stary['B /gosc/abc']);
  assert.deepEqual(p.czytaj('/gosc/abc'), stary['/gosc/abc']);
  assert.equal(p.czytaj('nie ma'), null);
  // nazwa z prototypu obiektu nie jest zapamiętanym oknem
  assert.equal(p.czytaj('__proto__'), null);
  assert.equal(p.czytaj('toString'), null);
  p.zapisz('/gosc/nowy', { x: 9, y: 9, w: 300, h: 200 });
  assert.deepEqual(JSON.parse(mg.getItem('jaskinia:okna:uklad:v1')), { ...stary, '/gosc/nowy': { x: 9, y: 9, w: 300, h: 200 } });
});

test('OS7. zablokowana pamięć przeglądarki nie zatrzymuje warstwy: wyjątek przy samym dostępie do localStorage i przy zapisie, układ żyje do przeładowania', () => {
  const opis = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('dane strony zablokowane'); } });
  try {
    const p = M.pamiecPrzegladarki();
    assert.equal(p.czytaj('/gosc/abc'), null);
    p.zapisz('/gosc/abc', { x: 1, y: 2, w: 300, h: 200 });
    assert.deepEqual(p.czytaj('/gosc/abc'), { x: 1, y: 2, w: 300, h: 200 });
  } finally {
    if (opis) Object.defineProperty(globalThis, 'localStorage', opis); else delete globalThis.localStorage;
  }
  // zepsuty wpis (nie JSON) też nie zatrzymuje: warstwa zaczyna od pustego układu
  const zly = M.pamiecPrzegladarki(undefined, magazyn({ 'jaskinia:okna:uklad:v1': '{niejson' }));
  assert.equal(zly.czytaj('/gosc/abc'), null);
});

test('OS8. kaskada liczy tylko okna już przyjęte: dwa okna położone naraz (po przeładowaniu) stają jedno pod drugim, a nie jedno na drugim', () => {
  // jeden przebieg przyjmowania, jak w warstwie: okno dostaje znacznik przyjęcia, zanim policzy, ile leży przed nim
  const partia = [{ hidden: false, dataset: {} }, { hidden: false, dataset: {} }, { hidden: false, dataset: {} }];
  const kroki = partia.map((s) => { s.dataset.swobodne = '1'; return M.ileOkienPrzedNim(partia, s); });
  assert.deepEqual(kroki, [0, 1, 2], 'każde następne okno o jeden krok kaskady dalej');
  // okno schowane (zwinięte do doku) i okno spoza warstwy nie liczą się
  const stol = [{ hidden: false, dataset: { swobodne: '1' } }, { hidden: true, dataset: { swobodne: '1' } }, { hidden: false, dataset: {} }];
  const nowe = { hidden: false, dataset: { swobodne: '1' } };
  assert.equal(M.ileOkienPrzedNim([...stol, nowe], nowe), 1);
});

test('OS9. obszar okien w kontenerze z lewą krawędzią: granice, połowy i strefy przyklejania liczą się od niej, a obszar bez niej działa jak dotąd', () => {
  // kontener od 200 px w prawo, 1000 px szerokości, od 100 do 700 px w pionie
  const K = { lewo: 200, szer: 1000, gora: 100, dol: 700 };
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 400, h: 300 }, K), { x: 200 + 80 - 400, y: 100, w: 400, h: 300 });
  assert.deepEqual(M.wGranicach({ x: 5000, y: 5000, w: 400, h: 300 }, K), { x: 200 + 1000 - 80, y: 700 - 40, w: 400, h: 300 });
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 400, h: 300 }, K, 'calosc'), { x: 200, y: 100, w: 400, h: 300 });
  assert.deepEqual(M.wGranicach({ x: 5000, y: 5000, w: 400, h: 300 }, K, 'calosc'), { x: 800, y: 400, w: 400, h: 300 });
  assert.deepEqual(M.prostokatPrzyklejenia('lewo', K), { x: 200, y: 100, w: 500, h: 600 });
  assert.deepEqual(M.prostokatPrzyklejenia('prawo', K), { x: 700, y: 100, w: 500, h: 600 });
  assert.deepEqual(M.prostokatPrzyklejenia('calosc', K), { x: 200, y: 100, w: 1000, h: 600 });
  assert.deepEqual(M.strefaPrzyklejania(200 + 12, 400, K, 12), M.prostokatPrzyklejenia('lewo', K));
  assert.deepEqual(M.strefaPrzyklejania(12, 400, K, 12), M.prostokatPrzyklejenia('lewo', K), 'wskaźnik na lewo od kontenera też przykleja do lewej');
  assert.deepEqual(M.strefaPrzyklejania(1200 - 12, 400, K, 12), M.prostokatPrzyklejenia('prawo', K));
  assert.equal(M.strefaPrzyklejania(1200 - 13, 400, K, 12), null);
  assert.equal(M.jestCaly({ x: 200, y: 100, w: 1000, h: 600 }, K), true);
  // bez lewej krawędzi (i z lewą równą zeru) wynik jest ten sam co od 21 XI
  const E0 = { szer: 1440, gora: 60, dol: 860 };
  assert.deepEqual(M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, { ...E0, lewo: 0 }), M.wGranicach({ x: -1000, y: 0, w: 600, h: 400 }, E0));
});

test('OS10. rozmiar z każdej krawędzi i rogu (8 XII, R4: „powinienem moc każda ścianę moc przesunąć”): górna krawędź nie rusza dolnej i nie wchodzi na pasek, rogi łączą dwie krawędzie', () => {
  const S = { x: 400, y: 300, w: 600, h: 400 }; // dół na 700, prawa na 1000
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'n', 0, -100, E), { x: 400, y: 200, w: 600, h: 500 });
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'n', 0, -1000, E), { x: 400, y: 60, w: 600, h: 640 }); // nie wchodzi na pasek
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'n', 0, 1000, E), { x: 400, y: 700 - M.MIN_H, w: 600, h: M.MIN_H }); // nie mniej niż MIN_H, dół stoi
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'nw', -50, -50, E), { x: 350, y: 250, w: 650, h: 450 });
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'ne', 50, -50, E), { x: 400, y: 250, w: 650, h: 450 });
  // dawne krawędzie liczą się jak dotąd
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'e', 2000, 0, E), { x: 400, y: 300, w: 1040, h: 400 });
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'se', 10, 2000, E), { x: 400, y: 300, w: 610, h: 560 });
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'w', -1000, 0, E), { x: 0, y: 300, w: 1000, h: 400 });
  // obszar w kontenerze z lewą krawędzią: lewa krawędź okna nie wychodzi za nią
  assert.deepEqual(M.rozmiarOdKrawedzi(S, 'sw', -1000, 0, { ...E, lewo: 300 }), { x: 300, y: 300, w: 700, h: 400 });
});

test('OS11. okno na całym ekranie chwycone za pasek wraca do rozmiaru sprzed pełnego i zostaje pod ręką w tym samym miejscu paska (8 XII: „a pozniej to odsunąć”)', () => {
  const pelny = M.prostokatPrzyklejenia('calosc', E); // 0, 60, 1440, 800
  const przed = { x: 300, y: 200, w: 600, h: 400 };
  // chwyt w jednej czwartej szerokości paska: po powrocie ręka dalej trzyma jedną czwartą paska
  assert.deepEqual(M.startZPelnego(pelny, przed, 360), { x: 360 - 150, y: 60, w: 600, h: 400 });
  assert.deepEqual(M.startZPelnego(pelny, przed, 1440), { x: 1440 - 600, y: 60, w: 600, h: 400 });
  // bez zapamiętanego położenia (albo z uszkodzonym) okno jedzie w pełnym rozmiarze, jak dotąd
  assert.deepEqual(M.startZPelnego(pelny, null, 360), pelny);
  assert.deepEqual(M.startZPelnego(pelny, { x: 1, y: 2, w: 0, h: 5 }, 360), pelny);
});
