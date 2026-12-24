// Strona pośrednia narzędzia w ramce (worker/okno-goscia.mjs): przekaz wiadomości i klawisze. Trasy i nagłówki sprawdza
// srodowisko.test.mjs, a samo zamknięcie wyjścia można zobaczyć tylko w przeglądarce (atak 15 XII 2026: 39 prób, 0 wyjść).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stronaOknaGoscia, DO_RAMKI } from './okno-goscia.mjs';

const KOD = 'ab'.repeat(32);
function uruchom({ fokus = false } = {}) {
  const js = /<script>([\s\S]*?)<\/script>/.exec(stronaOknaGoscia(KOD, 'https://dom.test').html)[1];
  const slad = [], okno = {}, sluch = {}, ramkaSluch = {}, czeka = [];
  const gra = { postMessage: (d) => slad.push(['do gry', d]), focus: () => slad.push(['klawisze', 'okno gry']) };
  const g = { contentWindow: gra, addEventListener: (t, f) => { ramkaSluch[t] = f; }, focus: () => slad.push(['klawisze', 'ramka']) };
  const twarz = { postMessage: (d) => slad.push(['do twarzy', d]) };
  const dok = { getElementById: () => g, hasFocus: () => stan.fokus };
  const stan = { fokus, reka: false };
  new Function('window', 'parent', 'document', 'addEventListener', 'setTimeout', 'navigator', js)(okno, twarz, dok, (t, f) => { sluch[t] = f; }, (f, ms) => czeka.push([f, ms]), { userActivation: { get isActive() { return stan.reka; } } });
  return { slad, stan, gra, twarz, sluch, wczytana: () => ramkaSluch.load(), czas: () => { for (const [f] of czeka.splice(0)) f(); } };
}

test('OG1. przekaz: od gry do twarzy, od twarzy do gry, od nikogo innego; co przyszło przed wczytaniem, dochodzi po kolei', () => {
  const s = uruchom();
  s.sluch.message({ source: s.twarz, data: 'hi' });
  s.sluch.message({ source: s.twarz, data: 'look' });
  assert.deepEqual(s.slad, [], 'gra się jeszcze wczytuje');
  s.wczytana();
  s.sluch.message({ source: s.gra, data: 'hello' });
  s.sluch.message({ source: {}, data: 'podszywam się' });
  s.sluch.message({ source: s.twarz, data: 'state?' });
  assert.deepEqual(s.slad, [['do gry', 'hi'], ['do gry', 'look'], ['do twarzy', 'hello'], ['do gry', 'state?']]);
});

test('OG2. klawisze: kto daje fokus tej stronie, daje go grze; także przy wczytaniu i drugi raz po chwili, ale nie wyrywa go ręce', () => {
  const s = uruchom({ fokus: true });
  s.wczytana(); // twarz oddała fokus, zanim gra się wczytała
  assert.deepEqual(s.slad, [['klawisze', 'ramka'], ['klawisze', 'okno gry']]);
  s.slad.length = 0;
  s.sluch.focus(); s.czas();
  assert.ok(s.slad.filter(([, co]) => co === 'okno gry').length >= 2, 'drugie oddanie po drugim focus() twarzy');
  s.slad.length = 0;
  s.sluch.focus(); s.slad.length = 0; s.stan.fokus = false; s.czas();
  assert.deepEqual(s.slad, [], 'ręka przeszła do okna pisania, więc klawisze zostają tam');
  const bez = uruchom({ fokus: false });
  bez.wczytana(); bez.czas();
  assert.deepEqual(bez.slad, [], 'gra, której nikt nie wybrał, nie zabiera klawiszy');
});

test('OG3. tylko ramki idą na stronę pośrednią, a strona niesie meta viewport dla telefonu', () => {
  for (const x of ['iframe', 'frame', 'embed', 'object', 'IFRAME']) assert.equal(DO_RAMKI(x), true, x);
  for (const x of ['document', 'empty', '', null, undefined]) assert.equal(DO_RAMKI(x), false, String(x));
  assert.match(stronaOknaGoscia(KOD, 'https://dom.test').html, /<meta name="viewport" content="width=device-width,initial-scale=1">/);
});

test('OG4. stempel ręki: strona pośrednia mówi, czy w tym oknie była przed chwilą ręka, na wierzch tego, co wpisało narzędzie', () => {
  const s = uruchom(); s.wczytana();
  s.sluch.message({ source: s.gra, data: { jaskinia: 1, type: 'move', reka: true } });
  s.stan.reka = true;
  s.sluch.message({ source: s.gra, data: { jaskinia: 1, type: 'move' } });
  s.sluch.keydown({ code: 'Space', ctrlKey: true, key: ' ', preventDefault() {} });
  s.stan.reka = false;
  s.sluch.message({ source: s.gra, data: { jaskinia: 1, type: 'skrot', co: 'calosc', reka: true } }); // skrót, którego nikt nie wcisnął, nie przechodzi wcale
  assert.deepEqual(s.slad.map(([, d]) => [d.type, d.reka]), [['move', false], ['move', true], ['skrot', true]]);
});
