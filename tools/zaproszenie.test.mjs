// Narzędzie zaproszenia (8 XII 2026): silny żeton, krótki termin, w pliku tylko odcisk, zdejmowanie po użyciu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { noweZaproszenie, wpisz, zdejmij } from './zaproszenie.mjs';

const WRANGLER = '{\n  "vars": {\n    "KLUCZE": "{\\"jozz\\":\\"abc\\"}",\n    "OBSERWATOR": "tak"\n  },\n  // komentarz zostaje\n  "previews": { "vars": { "KLUCZE": "x" } }\n}\n';

test('ZN1. żeton to 32 losowe bajty (43 znaki), w pliku stoi tylko jego odcisk i termin najwyżej 72 h', () => {
  const t0 = Date.UTC(2026, 11, 8, 6, 0, 0);
  const z = noweZaproszenie(24, t0);
  assert.match(z.zeton, /^[A-Za-z0-9_-]{43}$/);
  const w = JSON.parse(z.wartosc);
  assert.equal(w.skrot, createHash('sha256').update(z.zeton).digest('hex'));
  assert.equal(w.wazne_do, new Date(t0 + 24 * 3600e3).toISOString());
  assert.ok(!z.wartosc.includes(z.zeton), 'żetonu nie ma w tym, co trafia do pliku');
  assert.throws(() => noweZaproszenie(73), /72/);
  assert.throws(() => noweZaproszenie(0), /72/);
});

test('ZN2. wpis trafia do produkcyjnego bloku zaraz po KLUCZE, podmienia poprzedni i nie rusza reszty; zdjęcie usuwa go całego', () => {
  const raz = wpisz(WRANGLER, '{"skrot":"aa","wazne_do":"x"}');
  assert.ok(raz.includes('"KLUCZE": "{\\"jozz\\":\\"abc\\"}",\n    "ZAPROSZENIE_WLASCICIELA": "{\\"skrot\\":\\"aa\\",\\"wazne_do\\":\\"x\\"}",\n    "OBSERWATOR"'));
  assert.ok(raz.includes('// komentarz zostaje'));
  const dwa = wpisz(raz, '{"skrot":"bb","wazne_do":"y"}');
  assert.equal((dwa.match(/ZAPROSZENIE_WLASCICIELA/g) || []).length, 1, 'jedno zaproszenie naraz');
  assert.ok(dwa.includes('\\"bb\\"'));
  assert.equal(zdejmij(dwa), WRANGLER);
});

test('ZN3. plik z końcami CRLF (Windows): wpis trafia po produkcyjnym KLUCZE z tym samym końcem linii, zdjęcie usuwa go całego', () => {
  const crlf = WRANGLER.split('\n').join('\r\n');
  const z = noweZaproszenie(24, Date.UTC(2026, 11, 8, 19, 0, 0));
  const po = wpisz(crlf, z.wartosc);
  assert.ok(po.includes('"ZAPROSZENIE_WLASCICIELA": ' + JSON.stringify(z.wartosc) + ',\r\n'), 'ten sam koniec linii co reszta pliku');
  assert.ok(po.indexOf('ZAPROSZENIE_WLASCICIELA') < po.indexOf('"previews"'), 'w produkcyjnym bloku');
  assert.equal(zdejmij(po), crlf, 'zdjęcie oddaje dokładnie plik sprzed wpisu');
});

test('ZN4. kilka niezależnych zaproszeń naraz: różne żetony, w pliku lista samych odcisków z terminem, od 1 do 4', async () => {
  const { noweZaproszenia } = await import('./zaproszenie.mjs');
  const { zaproszeniaZUstawien } = await import('../worker/drzwi-http.mjs');
  const t0 = Date.UTC(2026, 11, 8, 21, 0, 0);
  const z = noweZaproszenia(2, 48, t0);
  assert.equal(z.zetony.length, 2);
  assert.notEqual(z.zetony[0], z.zetony[1]);
  for (const zeton of z.zetony) { assert.match(zeton, /^[A-Za-z0-9_-]{43}$/); assert.ok(!z.wartosc.includes(zeton), 'żetonu nie ma w pliku'); }
  const lista = JSON.parse(z.wartosc);
  assert.deepEqual(lista.map((w) => w.skrot), z.zetony.map((x) => createHash('sha256').update(x).digest('hex')));
  assert.ok(lista.every((w) => w.wazne_do === new Date(t0 + 48 * 3600e3).toISOString()));
  // drzwi czytają dokładnie to, co narzędzie wpisuje (ten sam napis, który stoi w wrangler.jsonc)
  assert.equal(zaproszeniaZUstawien({ ZAPROSZENIE_WLASCICIELA: z.wartosc }).length, 2);
  assert.throws(() => noweZaproszenia(0), /od 1 do 4/);
  assert.throws(() => noweZaproszenia(5), /od 1 do 4/);
  assert.throws(() => noweZaproszenia(2, 100), /72/);
});
