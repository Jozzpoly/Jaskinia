// Sekwencja GIF Makera (sekwencja.mjs): wyrzucanie, przesuwanie, sortowanie i historia kroków.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LIMIT_KROKOW, uklad, wlaczone, indeksyWlaczonych, przesunKlatke, mozeWyrzucic, wyrzucKlatke, wrocKlatke, ulozWedlug, najblizszaWlaczona, nowaHistoria } from './sekwencja.mjs';

const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((nazwa) => ({ nazwa, valid: true }));
const zla = { nazwa: 'x', valid: false };
const dobra = (klatka) => klatka.valid;
const nazwy = (klatki) => klatki.map((k) => k.nazwa).join('');

function proba(u, limit) {
  const historia = nowaHistoria(limit);
  let teraz = u;
  return {
    historia,
    get u() { return teraz; },
    zrob(f, ...reszta) { const po = f(teraz, ...reszta); historia.zapisz(teraz, po); teraz = po; },
    cofnij() { teraz = historia.cofnij(teraz) || teraz; },
    ponow() { teraz = historia.ponow(teraz) || teraz; },
  };
}

test('S1. wyrzuć i cofnij: klatka zostaje na swoim miejscu, tylko się nie liczy', () => {
  const p = proba(uklad([a, b, c]));
  p.zrob(wyrzucKlatke, b, dobra);
  assert.equal(nazwy(p.u.kolejnosc), 'abc');
  assert.equal(nazwy(wlaczone(p.u)), 'ac');
  assert.deepEqual(indeksyWlaczonych(p.u), [0, 2]);
  p.cofnij();
  assert.equal(nazwy(wlaczone(p.u)), 'abc');
  p.ponow();
  assert.equal(nazwy(wlaczone(p.u)), 'ac');
  p.zrob(wrocKlatke, b);
  assert.equal(nazwy(wlaczone(p.u)), 'abc');
  p.cofnij();
  assert.equal(nazwy(wlaczone(p.u)), 'ac', 'przywrócenie też jest krokiem');
});

test('S2. przesuń, cofnij i ponów; nowy ruch kasuje „ponów”, a ruch bez skutku niczego nie rusza', () => {
  const p = proba(uklad([a, b, c]));
  p.zrob(przesunKlatke, 0, 2);
  assert.equal(nazwy(p.u.kolejnosc), 'bca');
  p.cofnij();
  assert.equal(nazwy(p.u.kolejnosc), 'abc');
  assert.equal(p.historia.moznaCofnac, false);
  p.zrob(przesunKlatke, 0, 0); p.zrob(przesunKlatke, -1, 1); p.zrob(przesunKlatke, 0, 3); p.zrob(wrocKlatke, a);
  assert.equal(p.historia.moznaPonowic, true, 'pusty ruch nie kasuje „ponów”');
  assert.equal(p.historia.moznaCofnac, false);
  p.ponow();
  assert.equal(nazwy(p.u.kolejnosc), 'bca');
  p.cofnij(); p.zrob(przesunKlatke, 2, 0);
  assert.equal(p.historia.moznaPonowic, false);
});

test('S3. ostatniej włączonej dobrej klatki nie da się wyrzucić, uszkodzoną zawsze', () => {
  const p = proba(uklad([a, zla, b]));
  p.zrob(wyrzucKlatke, a, dobra);
  assert.equal(mozeWyrzucic(p.u, b, dobra), false, 'obok stoi tylko uszkodzona');
  p.zrob(wyrzucKlatke, b, dobra);
  assert.equal(nazwy(wlaczone(p.u)), 'xb');
  p.zrob(wyrzucKlatke, zla, dobra);
  assert.equal(nazwy(wlaczone(p.u)), 'b');
  assert.equal(mozeWyrzucic(uklad([zla]), zla, dobra), true, 'sama uszkodzona ma wyjście');
  assert.equal(mozeWyrzucic(p.u, a, dobra), false, 'drugi raz tej samej się nie wyrzuca');
  assert.equal(mozeWyrzucic(p.u, d, dobra), false, 'obcej się nie wyrzuca');
});

test('S4. sortowanie po wyrzuceniu: wyrzucona zostaje wyrzucona, a cofnięcie oddaje kolejność i grupę', () => {
  const p = proba(uklad([c, a, b], [], 'grupa'));
  p.zrob(wyrzucKlatke, a, dobra);
  p.zrob(ulozWedlug, [a, b, c], 'reczna');
  assert.equal(nazwy(p.u.kolejnosc), 'abc');
  assert.equal(nazwy(wlaczone(p.u)), 'bc');
  assert.equal(p.u.grupa, 'reczna');
  p.cofnij();
  assert.equal(nazwy(p.u.kolejnosc), 'cab');
  assert.equal(p.u.grupa, 'grupa');
  assert.equal(nazwy(wlaczone(p.u)), 'cb');
  assert.equal(ulozWedlug(p.u, [c, a, b]), p.u, 'ta sama kolejność to żaden krok');
});

test('S5. po wyrzuceniu zaznaczenie idzie na następną włączoną, z końca na poprzednią', () => {
  assert.equal(najblizszaWlaczona(uklad([a, b, c, d], [b, c]), 1), 3);
  assert.equal(najblizszaWlaczona(uklad([a, b, c], [c]), 2), 1);
  assert.equal(najblizszaWlaczona(uklad([a], [a]), 0), -1);
});

test('S6. historia trzyma najwyżej 100 kroków i da się wyzerować', () => {
  assert.equal(LIMIT_KROKOW, 100);
  const p = proba(uklad([a, b]));
  for (let i = 0; i < 105; i++) p.zrob(przesunKlatke, 0, 1);
  let cofniec = 0;
  while (p.historia.moznaCofnac) { p.cofnij(); cofniec++; }
  assert.equal(cofniec, 100);
  p.historia.wyczysc();
  assert.equal(p.historia.moznaPonowic, false);
});
