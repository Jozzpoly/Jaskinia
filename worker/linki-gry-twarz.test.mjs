// Link i odświeżenie przy oknie gry (twarz/jaskinia/59a-linki.js: adresOkna, graNarzedzia; 50-shell.js: przyszedlZLinku). Obca ręka, 24 XII: po „Zagraj” i odświeżeniu JV Web stał w dwóch
// oknach, jedno na drugim, bo pasek adresu nazywał narzędzie za grą, a po odświeżeniu to narzędzie otwierało się osobno; ten sam link, wysłany znajomemu, otwierał grę w środku cudzego układu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const czytaj = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const wytnij = (t, od, po) => { const a = t.indexOf(od), b = t.indexOf(po, a); assert.ok(a >= 0 && b > a, 'kawałek kodu: ' + od); return t.slice(a, b); };
const linki = czytaj('59a-linki.js'), powloka = czytaj('50-shell.js');
const NARZ = 'n'.repeat(26), WER = 'v'.repeat(26), PRACA = 'p'.repeat(26), V = { id: WER, commit: 'c'.repeat(40), adres: 'https://gra.test/v/', nazwa: 'dziś' };

function okna({ typ = 'gra', kroki = [], moja = true, dom = null } = {}) {
  const g = { L: { wins: { w: { type: typ, pin: 'JV', st: typ === 'przyrzad' ? { gosc: { id: NARZ } } : {} }, k: { type: 'karta', pin: null, st: {} } } }, R: { JV: { name: 'JV', short: 'JV Web', pages: 'https://gra.test/' } }, store: { sel: 'JV', notes: {} }, LIVE: new Map([['w', { zywa: 'z' }]]), ZYWE: new Map([['z', { gosc: NARZ, nazwa: 'nowa praca', dom, d: { kroki } }]]),
    GOSC_ID: /^[0-9a-z]{26}$/, TYPES: {}, ROUTE_WIN: {}, D: {}, typeOf: () => ({}), winTitle: () => 'okno', pracaOkna: () => null, wersjaOkna: () => V.commit, wersjaGry: () => V, zywaNarz: () => NARZ, zywaMoja: () => moja, praceLista: () => [], t: (x) => x,
    B: { versionsOf: () => [V], verLabel: (v) => v.nazwa }, guestForUrl: (u) => (u === V.adres ? { id: NARZ } : null) };
  return new Function(...Object.keys(g), wytnij(linki, 'function adresOkna(', '/* a link carries a version') + 'const dawnaWersja = () => null, adresWatku = () => null, adresProjektu = () => null;' + wytnij(linki, 'function graNarzedzia(', '/* each kind lands') + 'return { adresOkna, graNarzedzia };')(...Object.values(g));
}
test('link z okna gry prowadzi do tej wersji gry, a nie do narzędzia za nią', () => {
  assert.deepEqual(okna().adresOkna('w'), { id: WER, nazwa: 'JV Web dziś' }); assert.deepEqual(okna({ moja: false }).adresOkna('w'), { id: WER, nazwa: 'JV Web dziś' }); assert.deepEqual(okna({ moja: false, kroki: [1] }).adresOkna('w'), { id: WER, nazwa: 'JV Web dziś' }, 'gość: jego suwaki zostają u niego');
});
test('ustawienia, które sam ruszył, i praca, która leży w domu, dalej mają swój link; okno narzędzia bez zmian', () => {
  assert.deepEqual(okna({ kroki: [1] }).adresOkna('w'), { zostaw: 'w', nazwa: 'nowa praca' }); assert.equal(okna({ dom: { id: PRACA, nazwa: 'nastawy' } }).adresOkna('w').id, PRACA);
  assert.deepEqual(okna({ typ: 'przyrzad', moja: false }).adresOkna('w'), { id: NARZ, nazwa: 'okno' });
});
test('link do narzędzia poznaje grę, która już je pokazuje', () => { const o = okna(); assert.equal(o.graNarzedzia('w'), NARZ); assert.equal(o.graNarzedzia('k'), null); assert.equal(okna({ typ: 'przyrzad' }).graNarzedzia('w'), null); });

test('kto przyszedł z linkiem, a kto tylko odświeżył', () => {
  const karta = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const strona = (sessionStorage, pathname, hash = '') => new Function('sessionStorage', 'location', 'readHash', wytnij(powloka, "const KEY_ZL =", 'function wszedlGlebiej(') + 'return { przyszedlZLinku, pasekZapisz };')(sessionStorage, { pathname, hash }, (h) => h.replace(/^#/, ''));
  const s = karta(); assert.equal(strona(s, '/rzecz/jv-' + WER).przyszedlZLinku('rzecz~jv-' + WER), true, 'świeża karta: link');
  strona(s, '/rzecz/inna-nazwa-' + WER).pasekZapisz(); assert.equal(strona(s, '/jaskinia/').przyszedlZLinku('rzecz~jv-' + WER), true, 'odświeżył, zanim wszedł głębiej'); s.removeItem('jaskinia:z-linku'); // wszedł głębiej
  assert.equal(strona(s, '/jaskinia/').przyszedlZLinku('rzecz~jv-' + WER), false, 'odświeżył u siebie'); assert.equal(strona(s, '/jaskinia/').przyszedlZLinku('rzecz~x-' + PRACA), true, 'wkleił inny link w tej samej karcie');
  const g = karta(); strona(g, '/jaskinia/', '#gra~JV~abc1234').pasekZapisz(); assert.equal(strona(g, '/jaskinia/').przyszedlZLinku('gra~JV~abc1234'), false); assert.equal(strona(g, '/jaskinia/').przyszedlZLinku('gra~JV'), true);
  const bez = { getItem() { throw new Error('nie ma sesji'); }, setItem() { throw new Error('nie ma sesji'); } }; assert.equal(strona(bez, '/jaskinia/').przyszedlZLinku('gra~JV'), true);
});
