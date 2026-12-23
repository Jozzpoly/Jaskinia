// Adres rzeczy (public/adres-rzeczy.mjs): składnia, na której stoi każdy link w Jaskini.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slug, ogon, czytajOgon, adresRzeczy, czytajLink } from '../public/adres-rzeczy.mjs';
const ID = 'c5n9fn3t97az2n5zqxgmd34jsb', TU = 'https://jaskinia.example/jaskinia/#repo~X';

test('AR1. nazwa w linku jest dla ludzi, a adresem jest identyfikator', () => {
  assert.equal(adresRzeczy({ id: ID, nazwa: 'Mała wyspa, która żyje' }), '/rzecz/mala-wyspa-ktora-zyje-' + ID);
  for (const t of [ID, 'mala-wyspa-' + ID, 'zupelnie-inna-nazwa-' + ID, '/' + ID + '/']) assert.deepEqual(czytajOgon(t), { id: ID, wersja: null, miejsce: [] }, t);
  for (const t of ['', 'rozmowa', ID.slice(1), ID + 'x', 'Duże-' + ID, ID + '@', ID + '@abc', '-'.repeat(3), '../' + ID]) assert.equal(czytajOgon(t), null, t);
});
test('AR2. wersja i miejsce w rzeczy wracają takie, jakie weszły', () => {
  const miejsca = [['rozmowa'], ['drzewa', '#d3', 'x'], ['kratki', '0', '12'], ['z / ukośnikiem', '100% pewne', ':nie id', 'zażółć'], ['#a/b', '#:c']];
  for (const miejsce of miejsca) for (const wersja of [null, 11046]) assert.deepEqual(czytajOgon(ogon({ id: ID, nazwa: 'Gaj', wersja, miejsce })), { id: ID, wersja, miejsce });
  assert.equal(czytajOgon(ID + '/%zz'), null, 'zepsuty zapis nie jest adresem, zamiast wywracać stronę');
});
test('AR3. slug: bez polskich liter, bez linków z treści, całe słowa i nigdy nie udaje identyfikatora', () => {
  assert.equal(slug('Zażółć gęślą JAŹŃ — łąka'), 'zazolc-gesla-jazn-laka');
  assert.equal(slug('Możesz tego dotknąć: https://jaskinia.example/x#y i dalej'), 'mozesz-tego-dotknac-i-dalej');
  assert.ok(slug('słowo '.repeat(40)).length <= 40 && !slug('słowo '.repeat(40)).endsWith('-'));
  assert.equal(slug('  ***  '), ''); assert.equal(slug(null), '');
  assert.deepEqual(czytajOgon(ogon({ id: ID, nazwa: 'a'.repeat(26) })), { id: ID, wersja: null, miejsce: [] });
});
test('AR4. link rozpoznany w każdym kształcie, w jakim się go wkleja, a cudzy adres nie', () => {
  for (const l of ['https://jaskinia.example/rzecz/gaj-' + ID, '/rzecz/' + ID, '#rzecz~gaj-' + ID, 'https://jaskinia.example/jaskinia/#rzecz~' + ID, 'https://jaskinia.example/rzecz/' + ID + '?x=1']) assert.equal((czytajLink(l, TU) || {}).id, ID, l);
  for (const l of ['https://inny.example/rzecz/' + ID, '/rzeczy', '/rzecz/', '#repo~' + ID, 'javascript:alert(1)', 'nie link']) assert.equal(czytajLink(l, TU), null, l);
});
