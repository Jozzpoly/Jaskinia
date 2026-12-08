// Strona zaproszenia (8 XII 2026): żeton z części po „#”, nazwa urządzenia i granice strony.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zetonZAdresu, nazwaUrzadzenia } from '../public/zaproszenie/zaproszenie.mjs';

const Z = 'a'.repeat(43);

test('ZS1. żeton z linku: tylko z części po #, tylko w kształcie base64url, inaczej nic', () => {
  assert.equal(zetonZAdresu('#z=' + Z), Z);
  assert.equal(zetonZAdresu('#x=1&z=' + Z), Z);
  assert.equal(zetonZAdresu('#z=' + Z + '&x=1'), Z);
  for (const zle of ['', '#', '#z=', '#z=krotki', '#z=' + 'a'.repeat(300), '#z=' + Z.slice(0, 40) + '!!!', '#zz=' + Z, null, undefined]) {
    assert.equal(zetonZAdresu(zle), null, String(zle));
  }
});

test('ZS2. nazwa urządzenia mówi tylko, jaki to system', () => {
  assert.equal(nazwaUrzadzenia({ userAgentData: { platform: 'Windows' } }), 'wejście z zaproszenia (Windows)');
  assert.equal(nazwaUrzadzenia({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), 'wejście z zaproszenia (iPhone)');
  assert.equal(nazwaUrzadzenia({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)' }), 'wejście z zaproszenia (Mac)');
  assert.equal(nazwaUrzadzenia({}), 'wejście z zaproszenia');
});

test('ZS3. strona nie ma skryptów w treści, łączy się tylko ze swoim adresem, nie daje się osadzić i nie zostaje w pamięci podręcznej', () => {
  const html = readFileSync(new URL('../public/zaproszenie/index.html', import.meta.url), 'utf8');
  assert.match(html, /script-src 'self'/);
  assert.match(html, /connect-src 'self'/);
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'żadnego skryptu w treści strony');
  const naglowki = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8');
  const blok = naglowki.slice(naglowki.indexOf('/zaproszenie/*'));
  for (const musi of ["frame-ancestors 'none'", 'X-Frame-Options: DENY', 'Cache-Control: no-store', 'Referrer-Policy: no-referrer']) assert.ok(blok.includes(musi), musi);
});
