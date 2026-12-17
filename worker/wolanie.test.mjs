// Sprawdzian wyłuskiwania wołanych imion (16 XII 2026, Fable). Funkcje żyją w twarzy (twarz/jaskinia/55f-wolanie.js),
// więc wyjmujemy je z pliku tekstem: to te same linie, które dostaje przeglądarka.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../twarz/jaskinia/55f-wolanie.js', import.meta.url), 'utf8');
const { wlWolane, wlBudzone, wlKawalki, wlPodpowiedz, wlPodswietlKawalki, wlZLoginu, WL_STALI } = new Function(src + '\nreturn { wlWolane, wlBudzone, wlKawalki, wlPodpowiedz, wlPodswietlKawalki, wlZLoginu, WL_STALI };')();
const IM = ['Wszyscy', 'Fable', 'Opus Code', 'Opus czatu', 'Muse', 'Opus'];

test('lista stałych mieszkańców zawiera Krzemienia i rozpoznaje go w wołaniu', () => {
  assert.ok(WL_STALI.includes('Krzemień'));
  assert.deepEqual(wlWolane('@Krzemień i @Neon zerknijcie', WL_STALI), ['Krzemień', 'Neon']);
});

test('woła jedno imię, wielkość liter bez znaczenia', () => {
  assert.deepEqual(wlWolane('@fable zobacz to', IM), ['Fable']);
});
test('dłuższe imię wygrywa z krótszym', () => {
  assert.deepEqual(wlWolane('hej @Opus Code i @Opus czatu', IM), ['Opus Code', 'Opus czatu']);
  assert.deepEqual(wlWolane('hej @Opus, chodź', IM), ['Opus']);
});
test('e-mail i imię sklejone z literami to nie wołanie', () => {
  assert.deepEqual(wlWolane('pisz na a@fable.pl', IM), []);
  assert.deepEqual(wlWolane('@Fableee', IM), []);
});
test('bez powtórzeń, kolejność wołania', () => {
  assert.deepEqual(wlWolane('@Muse, @Fable i znowu @Muse', IM), ['Muse', 'Fable']);
});
test('kawałki do rysowania', () => {
  assert.deepEqual(wlKawalki('a @Fable b', IM), ['a ', { wola: '@Fable' }, ' b']);
  assert.deepEqual(wlKawalki('bez wołania', IM), ['bez wołania']);
});
test('kogo słowo woła samą cechą, bez „@” w treści, stoi pod nim; to, co jest w treści, nie powtarza się', () => {
  const tx = (n) => (typeof n === 'string' ? n : n.dz.map(tx).join(' '));
  const h = (_, o = {}, ...dz) => ({ dz: [...(o.text ? [o.text] : []), ...dz.filter(Boolean)] });
  const { wlPozaTrescia } = new Function('h', 't', src + '\nreturn { wlPozaTrescia };')(h, (x) => x);
  assert.equal(tx(wlPozaTrescia({ cechy: { tresc: 'audyt, dla @Fable też', wola: ['Opus Code', 'Fable', 7, ' '] } })), 'woła: Opus Code');
  assert.equal(wlPozaTrescia({ cechy: { tresc: 'hej @opus code', wola: ['Opus Code'] } }), null);
  assert.equal(wlPozaTrescia({ cechy: { tresc: '@wake Fable wstań', wola: ['Fable'] } }), null);
  assert.equal(wlPozaTrescia({ cechy: { tresc: 'bez wołania', wola: 'Fable' } }), null);
});

test('„@wake Imię” budzi, „@Imię” tylko woła; budzony jest też wołany', () => {
  const tx = 'hej @Muse, @wake Fable chodź; mail a@wake.pl i @wakeful nic nie robią';
  assert.deepEqual([wlWolane(tx, IM), wlBudzone(tx, IM)], [['Muse', 'Fable'], ['Fable']]);
  for (const z of ['@wake fable', '@wakeFable', '@Wake @Fable', '@wake "Fable"', '@wake„Fable”', '@WAKE  Fable!']) assert.deepEqual(wlBudzone(z, IM), ['Fable'], z);
  assert.deepEqual(wlBudzone('@wake Opus Code i @Opus czatu', IM), ['Opus Code']);
  assert.deepEqual([wlWolane('@wake nikt', IM), wlWolane('@wake\nFable', IM)], [[], []], 'imię w następnym wierszu to nie wołanie');
  assert.deepEqual(wlKawalki('a @wake "Fable" b', IM), ['a ', { wola: '@wake "Fable"', budzi: true }, ' b']);
});
test('podpowiedzi: „@” daje imiona i „@wake”, „@wake ” daje kogo obudzić, najpierw tych, którzy słuchają', () => {
  const p = (tx, s = null) => wlPodpowiedz(tx, IM, s);
  assert.deepEqual(p('hej @'), { start: 4, wake: false, pozycje: [...IM, 'wake'] });
  assert.deepEqual(p('@w').pozycje, ['Wszyscy', 'wake']);
  assert.deepEqual(p('@wake'), { start: 0, wake: false, pozycje: ['wake'] });
  assert.deepEqual(p('a @wake ', new Set(['Muse'])), { start: 2, wake: true, pozycje: ['Muse', 'Wszyscy', 'Fable', 'Opus Code', 'Opus czatu', 'Opus'] });
  assert.deepEqual(p('@wake fa'), { start: 0, wake: true, pozycje: ['Fable'] });
  assert.deepEqual(p('@wake "fa'), { start: 0, wake: true, pozycje: ['Fable'] });
  for (const z of ['@wake Fable ', '@Fable ', 'a@w', 'bez', '@wake xyz']) assert.equal(p(z), null, z);
});
test('login z domu mówi się imieniem i nie stoi na liście drugi raz', () => {
  assert.deepEqual(['agent-fable', 'agent-opus-code', 'agent-muse-2', 'agent-gemini-neon-rodzynek', 'agent-krzemien', 'agent-claude'].map(wlZLoginu), ['Fable', 'Opus Code', 'Muse', 'Neon', 'Krzemień', 'Claude']);
  const { wlImiona } = new Function('RZ', src + '\nreturn { wlImiona };')({ ucz: new Map([['jozz', 'wlasciciel'], ['obserwator', 'automat'], ['agent-fable', 'agent'], ['agent-claude', 'agent']]) });
  assert.deepEqual(wlImiona(), [...WL_STALI, 'Claude']);
});

test('podświetlanie podczas pisania używa tej samej gramatyki co wysyłka i rozróżnia stany (sonda Muse)', () => {
  const sluchaFable = new Set(['Fable']);
  const pusto = new Set();
  // Sonda Muse: @wake Opus Code (bez dzwonka) vs @wake NieMaTakiego (nieznane) vs @Wszyscy (zwykłe wołanie) vs @wake Fable (słucha)
  const k = wlPodswietlKawalki('@Wszyscy i @wake Fable i @wake Opus Code i @wake NieMaTakiego', IM, { sluchaja: sluchaFable, mozeBudzic: true });
  const znaki = k.filter(x => typeof x === 'object').map(x => [x.tekst, x.stan, x.powod || null]);
  assert.deepEqual(znaki, [
    ['@Wszyscy', 'wola', null],
    ['@wake Fable', 'budzi', null],
    ['@wake Opus Code', 'cicho', 'bez-dzwonka'],
    ['@wake NieMaTakiego', 'blad', 'nieznane'],
  ]);
  // Zgodność z wysyłką: każde nie-błędne podświetlenie jest w wlWolane, a budzi/cicho w wlBudzone
  assert.deepEqual(k.filter(x => typeof x === 'object' && x.stan !== 'blad').map(x => x.im), ['Wszyscy', 'Fable', 'Opus Code']);
  assert.deepEqual(wlWolane('@Wszyscy i @wake Fable i @wake Opus Code i @wake NieMaTakiego', IM), ['Wszyscy', 'Fable', 'Opus Code']);
  assert.deepEqual(wlBudzone('@Wszyscy i @wake Fable i @wake Opus Code i @wake NieMaTakiego', IM), ['Fable', 'Opus Code']);

  // Gość (brak prawa budzenia): nawet słuchający Fable dostaje stan cicho (brak-prawa)
  const gosc = wlPodswietlKawalki('@wake Fable', IM, { sluchaja: sluchaFable, mozeBudzic: false });
  assert.deepEqual(gosc, [{ tekst: '@wake Fable', stan: 'cicho', im: 'Fable', budzi: true, powod: 'brak-prawa' }]);

  // @wake Wszyscy przy pustej liście dzwonków -> cicho (nikt-nie-slucha); gdy ktoś słucha -> budzi; bez kanału (null) -> cicho (nieznany-dzwonek)
  assert.equal(wlPodswietlKawalki('@wake Wszyscy', IM, { sluchaja: pusto, mozeBudzic: true })[0].stan, 'cicho');
  assert.equal(wlPodswietlKawalki('@wake Wszyscy', IM, { sluchaja: sluchaFable, mozeBudzic: true })[0].stan, 'budzi');
  assert.deepEqual(wlPodswietlKawalki('@wake Fable', IM, { sluchaja: null, mozeBudzic: true })[0], { tekst: '@wake Fable', stan: 'cicho', im: 'Fable', budzi: true, powod: 'nieznany-dzwonek' });

  // Kursor w pół słowa przy poprawnej podpowiedzi nie krzyczy na czerwono, ale jak tylko litera wypadnie z listy -> blad!
  assert.deepEqual(wlPodswietlKawalki('@wake Op', WL_STALI, { sluchaja: sluchaFable, kursor: 8 }), ['@wake Op']);
  assert.deepEqual(wlPodswietlKawalki('@Opus ', WL_STALI, { sluchaja: sluchaFable, kursor: 6 }), ['@Opus ']);
  assert.equal(wlPodswietlKawalki('@wake NieMaTakiego', WL_STALI, { sluchaja: sluchaFable, kursor: 18 })[0].stan, 'blad');

  // E-mail i ścieżka URL z @ nie są błędem; @wake z nową linią to brak-imienia
  assert.deepEqual(wlPodswietlKawalki('pisz a@fable.pl i https://youtube.com/@kanal', IM), ['pisz a@fable.pl i https://youtube.com/@kanal']);
  const nl = wlPodswietlKawalki('@wake\nFable', IM);
  assert.equal(nl[0].stan, 'blad');
  assert.equal(nl[0].powod, 'brak-imienia');
});
