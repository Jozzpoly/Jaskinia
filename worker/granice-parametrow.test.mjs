// Baza w Cloudflare przyjmuje najwyżej 100 parametrów na zapytanie (worker/sql-node.mjs: te same granice w sprawdzianach). Listy, które
// rosną z danymi, idą więc jednym parametrem (json_each). Niezależny atak, 17 XII 2026: „przeczytane” od 100 identyfikatorów oraz spis
// gościa i /co-tu-jest przy kilkudziesięciu zamkniętych obszarach oddawały 500, a próbna baza bez granic tego nie widziała.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { sqlZNode } from './sql-node.mjs';

test('GP1. listy ponad granicę parametrów: przeczytane do 200, gość przy 60 zamkniętych obszarach, stany wielu rzeczy', async () => {
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz' }), s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  let n = 0;
  const op = () => 'gp1-ruch-' + String(++n).padStart(5, '0');
  for (let i = 0; i < 60; i++) { const w = await s.ruch('jozz', { op: op(), co: 'poloz', rodzaj: 'obszar/1', obszar: null, cechy: { nazwa: 'Prywatne ' + i, widzi: 'wlasciciel' } }); assert.equal(w.ok, true, JSON.stringify(w)); }
  const gosc = s.spis({ dla: null, limit: 500 });
  assert.ok(Array.isArray(gosc) && gosc.length > 0, 'gość czyta spis');
  assert.ok(!gosc.some((x) => x.rodzaj === 'obszar/1' && String(x.cechy.nazwa).startsWith('Prywatne')), 'i nie widzi zamkniętych obszarów');
  const ids = Array.from({ length: 200 }, (_, i) => String(i).padStart(26, '0'));
  assert.equal(s.przeczytaj('jozz', ids).ok, true);
  assert.equal(s.rzeczyWiele(gosc.slice(0, 150).map((x) => x.id)).size, Math.min(150, gosc.length));
});
