// Pamięć GIF Makera (pamiec.mjs): tempo wysyłania, kształt stanu i zdania, które on czyta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMIT_PAMIECI, dobryStan, opisKlatek, opisChwili, zdanieWrocilo, zdanieZaDuzo, utworzPamiec } from './pamiec.mjs';

const spokoj = async () => { for (let i = 0; i < 5; i++) await null; };
function proba(zloz) {
  const poszlo = [], wyniki = [], zegary = [], chwila = { ms: 5000 };
  const pamiec = utworzPamiec({ zloz, czas: () => chwila.ms, wyslij: (w) => poszlo.push(w), naWynik: (w) => wyniki.push(w), zegar: (f, ms) => zegary.push({ f, ms }), stopZegar: (n) => { zegary[n - 1] = null; } });
  return { pamiec, poszlo, wyniki, zegary, chwila, tik: async () => { const z = zegary.splice(0).filter(Boolean); for (const { f } of z) f(); await spokoj(); return z.length; } };
}
const stan = (zmiany = {}) => ({ v: 1, pliki: [{ nazwa: 'a.png', dane: new Blob(['abc']) }, { nazwa: 'b.png', blad: 'nie PNG' }], kolejnosc: [1, 0], ...zmiany });

test('P1. gospodarz bez remember: nic nie idzie, także po zmianach i po „Zacznij od nowa”', async () => {
  const { pamiec, poszlo, tik } = proba(() => stan());
  pamiec.zmiana(); pamiec.powitanie(['look', 'export_file']); pamiec.zmiana(); await tik(); pamiec.zapomnij();
  assert.deepEqual(poszlo, []);
  assert.equal(pamiec.umie, false);
});

test('P2. pierwsza zmiana prawie od razu, następne najwyżej raz na sekundę, a wygrywa ostatni stan', async () => {
  let teraz = 1;
  const { pamiec, poszlo, zegary, chwila, tik } = proba(() => ({ n: teraz }));
  pamiec.powitanie(['remember']);
  await tik();
  assert.equal(poszlo.length, 0, 'bez zmiany nie wysyła nic');
  for (; teraz <= 20; teraz++) pamiec.zmiana();
  assert.equal(zegary.length, 1);
  assert.equal(zegary[0].ms, 50);
  await tik();
  assert.deepEqual(poszlo.map((w) => [w.type, w.state.n]), [['remember', 21]]);
  assert.equal(await tik(), 0, 'po wysłaniu cisza aż do następnej zmiany');
  chwila.ms += 200; pamiec.zmiana();
  assert.equal(zegary[0].ms, 800, 'druga czeka, aż minie sekunda od poprzedniej');
  await tik(); chwila.ms += 60000; pamiec.zmiana();
  assert.equal(zegary[0].ms, 50);
});

test('P3. zmiana sprzed powitania nie ginie, a starsze składanie przegrywa z nowszym', async () => {
  const kolejka = [];
  const { pamiec, poszlo, tik } = proba(() => new Promise((r) => kolejka.push(r)));
  pamiec.zmiana();
  pamiec.powitanie(['remember']);
  await tik(); pamiec.zmiana(); await tik();
  assert.equal(kolejka.length, 2);
  kolejka[1]({ n: 'nowszy' }); await spokoj();
  kolejka[0]({ n: 'starszy' }); await spokoj();
  assert.deepEqual(poszlo.map((w) => w.state.n), ['nowszy']);
});

test('P4. „Zacznij od nowa” czyści i unieważnia to, co się właśnie składało', async () => {
  const kolejka = [];
  const { pamiec, poszlo, tik } = proba(() => new Promise((r) => kolejka.push(r)));
  pamiec.powitanie(['remember']); pamiec.zmiana(); await tik(); pamiec.zmiana();
  pamiec.zapomnij(); kolejka[0]({ n: 1 }); await spokoj(); await tik();
  assert.deepEqual(poszlo.map((w) => w.state), [null]);
});

test('P5. odmowa gospodarza i za duża praca mówią to zdaniem, cudza odpowiedź nic nie mówi', async () => {
  const { pamiec, poszlo, wyniki, tik } = proba(() => ({ n: 1 }));
  pamiec.powitanie(['remember']); pamiec.zmiana(); await tik();
  pamiec.wynik({ id: 7, ok: false, error: 'to o pliku' });
  assert.deepEqual(wyniki, []);
  pamiec.wynik({ id: poszlo[0].id, ok: false, error: 'brak miejsca' });
  assert.deepEqual(wyniki, [{ ok: false, zdanie: 'Jaskinia nie zapamiętała tej pracy: brak miejsca' }]);
  const duza = proba(() => { throw new Error(zdanieZaDuzo(70 * 1024 * 1024)); });
  duza.pamiec.powitanie(['remember']); duza.pamiec.zmiana(); await duza.tik();
  assert.deepEqual(duza.poszlo, []);
  assert.match(duza.wyniki[0].zdanie, /nie zapamięta.*70 MB.*64 MB.*Pracuj dalej/);
  assert.match(zdanieZaDuzo(LIMIT_PAMIECI + 1), /64,1 MB, a mieści się 64 MB/, 'przekroczenie o bajt nie wygląda jak równo');
});

test('P6. stan o nieznanym kształcie odpada w całości', () => {
  assert.equal(dobryStan(stan()), true);
  for (const zly of [null, 'x', [], stan({ v: 2 }), stan({ pliki: [] }), stan({ pliki: [{ nazwa: 'a' }] }), stan({ pliki: [{ dane: new Blob([]) }] }), stan({ kolejnosc: [2] }), stan({ kolejnosc: [0, 0] }), stan({ kolejnosc: undefined })]) assert.equal(dobryStan(zly), false);
});

test('P8. wyrzucone klatki w zapisie; zapis sprzed 24 XII bez tego pola czyta się jak dotąd', () => {
  assert.equal('wylaczone' in stan(), false);
  assert.equal(dobryStan(stan()), true);
  assert.equal(dobryStan(stan({ wylaczone: [] })), true);
  assert.equal(dobryStan(stan({ wylaczone: [1] })), true);
  for (const wylaczone of [null, 1, [2], [-1], [0, 0], ['0']]) assert.equal(dobryStan(stan({ wylaczone })), false, JSON.stringify(wylaczone));
});

test('P7. zdanie po polsku: liczba klatek i chwila', () => {
  const teraz = new Date(2026, 11, 16, 2, 5), wtedy = (...d) => new Date(2026, ...d).toISOString();
  assert.equal(zdanieWrocilo(30, wtedy(11, 15, 21, 14), teraz), 'Wróciło 30 klatek z wczoraj, 21:14.');
  assert.equal(zdanieWrocilo(1, wtedy(11, 16, 0, 5), teraz), 'Wróciła 1 klatka z dzisiaj, 0:05.');
  assert.equal(zdanieWrocilo(34, wtedy(11, 13, 9, 30), teraz), 'Wróciły 34 klatki z 13 grudnia, 9:30.');
  assert.equal(opisChwili('2025-12-30T12:00:00Z', teraz).startsWith('z 30 grudnia 2025'), true);
  assert.equal(opisChwili(undefined, teraz), 'z poprzedniej pracy');
  assert.deepEqual([2, 5, 12, 13, 22, 112, 0].map(opisKlatek), ['2 klatki', '5 klatek', '12 klatek', '13 klatek', '22 klatki', '112 klatek', '0 klatek']);
});
