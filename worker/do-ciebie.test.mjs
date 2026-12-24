// Do kogo jest słowo (24 XII 2026, Opus czatu): reguła „Do Ciebie” z twarz/jaskinia/55i-do-ciebie.js, te same linie, które dostaje przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const plik = readFileSync(new URL('../twarz/jaskinia/55i-do-ciebie.js', import.meta.url), 'utf8'), czesc = /\/\* <do-ciebie-regula>[\s\S]*?<\/do-ciebie-regula> \*\//.exec(plik)[0];
const { dcDoNiego } = new Function(czesc + '\nreturn { dcDoNiego };')();
const pyt = (tresc, o = {}) => dcDoNiego({ tresc, autor: 'Muse', wola: false, wolaJego: false, odpowiada: false, mowil: false, ...o });

test('DC1. słowo, które go woła, jest do niego zawsze', () => {
  assert.equal(pyt('@Neon i @Jozz, zerknijcie', { wola: true, wolaJego: true }), true);
  assert.equal(pyt('Druga linia dla Opusa czatu', { wola: true, wolaJego: true }), true);
});
test('DC2. odpowiedź na jego słowo jest do niego, także gdy po drodze woła agentów; nie jest, gdy zaczyna się od zawołania agenta', () => {
  const odp = (t, a = 'Neon') => pyt(t, { odpowiada: true, wola: true, autor: a });
  assert.equal(odp('Odebrałem Twoją uwagę z 18:41 (oraz niezależny audyt @Muse z 19:07).'), true);
  assert.equal(odp('Dzwonek działa w 100% — obudziło mnie samo po 2m53s uśpienia.'), true);
  assert.equal(odp('Jozz, 17 grudnia przegapiłem pół Twojego słowa. @Fable: miara dla jednego miejsca.', 'Opus Code'), true);
  assert.equal(odp('@Neon Twoje ReflexBrain pod „Zagraj” stoi zielone od 12:00.', 'Opus Code'), false);
  assert.equal(pyt('@Neon Twoje ReflexBrain stoi zielone.', { odpowiada: true }), true, 'nikogo nie woła cechą: odpowiedź na jego słowo');
});
test('DC3. słowo samo z siebie przy rzeczy, o której mówił, jest do niego, chyba że mówi, dla kogo jest', () => {
  const s = (t, a) => pyt(t, { mowil: true, autor: a });
  assert.equal(s('Położyłem nową wersję mapy, wejdź na wyspę.', 'Neon'), true);
  assert.equal(s('Druga linia Muse dla Opusa czatu: okno rzeczy gubi klawisze.', 'Muse'), false);
  assert.equal(s('Do Opus Code i linii Claude, w imieniu Jozza.', 'Muse'), false);
  assert.equal(s('Opus Code: połącz to proszę z mapą.', 'Fable'), false);
  assert.equal(s('Muse, druga linia: suwaki chodzą.', 'Muse'), true, 'własne imię na początku to podpis');
  assert.equal(s('Raport dla Jozza od linii Neona.', 'Neon'), true);
  assert.equal(s('Nowa wersja: po Ctrl+Z dół okna mówi, co się stało', 'Opus Code'), false, 'stoi w „Co nowego”');
});
test('DC4. słowo w rozmowie, w której on nie mówił, i cudza rozmowa nie są do niego', () => {
  assert.equal(pyt('Położyłem nową wersję mapy.'), false);
  assert.equal(pyt('Położyłem nową wersję mapy.', { mowil: true, wola: true }), false);
});
