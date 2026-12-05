// Sprawdziany powrotu okien Startu po zamknięciu karty (public/start/otwarte.mjs, 5 XII 2026, Opus czatu).
// Rachunek bez przeglądarki: co zapisać, co odczytać i co otworzyć po powrocie. Ręka w przeglądarce stoi w opisie
// zgłoszenia (scena: dwa światy, przeładowanie, te same okna w tej samej kolejności, schowane zostają schowane).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KLUCZ_OTWARTYCH, NAJWYZEJ, kluczOtwartych, zapisOtwartych, odczytOtwartych, doPrzywrocenia } from '../public/start/otwarte.mjs';

const projekt = (id, o = {}) => ({ id, tytul: 'P ' + id, zagraj: 'https://' + id + '.invalid/', ...o });

test('OT1. klucz osobno dla każdego uczestnika; zwiedzający ma swój', () => {
  assert.equal(kluczOtwartych('jozz'), KLUCZ_OTWARTYCH + ':jozz');
  assert.equal(kluczOtwartych(null), KLUCZ_OTWARTYCH + ':-');
  assert.equal(kluczOtwartych(''), KLUCZ_OTWARTYCH + ':-');
  assert.notEqual(kluczOtwartych('jozz'), kluczOtwartych('agent-a'));
});

test('OT2. zapis: tylko okna światów projektów, kolejność od spodu do wierzchu, powtórzone okno liczy się wyżej, najwyżej NAJWYZEJ z wierzchu', () => {
  const z = zapisOtwartych([
    { klucz: 'gra:a' }, { klucz: 'narzedzie:x' }, { klucz: 'gra:b', schowane: true }, null, { klucz: 'gra:a', schowane: 'tak' }, { klucz: 'gra:<script>' },
  ]);
  assert.deepEqual(z, { v: 1, okna: [{ klucz: 'gra:b', schowane: true }, { klucz: 'gra:a', schowane: false }] });
  const duzo = Array.from({ length: NAJWYZEJ + 3 }, (_, i) => ({ klucz: 'gra:p' + i }));
  const zd = zapisOtwartych(duzo);
  assert.equal(zd.okna.length, NAJWYZEJ);
  assert.equal(zd.okna.at(-1).klucz, 'gra:p' + (NAJWYZEJ + 2), 'zostaje wierzch');
  assert.deepEqual(zapisOtwartych('nie lista'), { v: 1, okna: [] });
});

test('OT3. odczyt: zły wpis to pusta lista, a dobry przechodzi przez te same reguły co zapis', () => {
  for (const zle of [null, '', 'nie json', '{"v":2,"okna":[]}', '{"v":1}', '{"v":1,"okna":"x"}', '[1,2]']) assert.deepEqual(odczytOtwartych(zle), [], String(zle));
  const dobry = JSON.stringify({ v: 1, okna: [{ klucz: 'gra:a', schowane: true }, { klucz: 'inne:z' }, { klucz: 'gra:b' }] });
  assert.deepEqual(odczytOtwartych(dobry), [{ klucz: 'gra:a', schowane: true }, { klucz: 'gra:b', schowane: false }]);
  // to, co zapisane, wraca tym samym odczytem
  const z = zapisOtwartych([{ klucz: 'gra:x' }, { klucz: 'gra:y', schowane: true }]);
  assert.deepEqual(odczytOtwartych(JSON.stringify(z)), z.okna);
});

test('OT4. do przywrócenia: tylko projekty, które są w świecie i grają w oknie, bez już otwartych; kolejność zostaje', () => {
  const lista = [{ klucz: 'gra:a', schowane: false }, { klucz: 'gra:zniknal' }, { klucz: 'gra:karta' }, { klucz: 'gra:bez' }, { klucz: 'gra:b', schowane: true }, { klucz: 'gra:c' }];
  const projekty = [projekt('a'), projekt('b'), projekt('c'), projekt('karta', { wKarcie: true }), projekt('bez', { zagraj: null })];
  const w = doPrzywrocenia(lista, projekty, new Set(['gra:c']));
  assert.deepEqual(w.map((x) => [x.p.id, x.schowane]), [['a', false], ['b', true]]);
  assert.deepEqual(doPrzywrocenia(null, projekty), []);
  assert.deepEqual(doPrzywrocenia(lista, null), []);
});

test('OT5. na telefonie wraca tylko okno z wierzchu; zła granica to NAJWYZEJ', () => {
  const lista = ['a', 'b', 'c'].map((id) => ({ klucz: 'gra:' + id }));
  const projekty = ['a', 'b', 'c'].map((id) => projekt(id));
  assert.deepEqual(doPrzywrocenia(lista, projekty, new Set(), 1).map((x) => x.p.id), ['c']);
  assert.deepEqual(doPrzywrocenia(lista, projekty, new Set(), 0).map((x) => x.p.id), ['a', 'b', 'c']);
  assert.deepEqual(doPrzywrocenia(lista, projekty, new Set(), 2.5).map((x) => x.p.id), ['a', 'b', 'c']);
});
