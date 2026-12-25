// Trzy przypadki drugiej pary oczu z 25 XII: obraz pulpitu na nim samym, drugie Ctrl+Z z rzędu, motyw oddany po usunięciu, gdy zegar innego urządzenia się spieszy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gdzie, losowanie, swiat } from './pulpity.mjs';
import { swiat as swiatUstawien, losowanie as losowanieU } from './swiat.mjs';

const lezy = (k, id) => gdzie(k.store, id).join(' + ') || 'NIGDZIE';
const start = async () => { const S = swiat({ los: losowanie(7), siec: 120 }), k = await S.otworz(S.urzadzenie('komputer'), { ms: 15000 }), O = k.reka.nowyPulpitZakladka('Warsztat').id; return { S, k, O }; };

test('PP16. karteczka puszczona na obraz pulpitu, na którym sama leży, zostaje na miejscu, także po następnym ruchu', async () => {
  const { k } = await start(), W = k.reka.nowyWSrodku('Części'), p = k.dod()[W].p; k.reka.wejdz(W); const X = k.reka.poloz({ r: 'notatka', tekst: 'X' }), sam = k.reka.poloz({ r: 'pulpit', p, n: 'Części' }); // obraz skopiowany na zewnątrz i wklejony w środku
  assert.equal(k.reka.doPulpitu([X], sam), false); k.reka.poloz({ r: 'notatka', tekst: 'po' }); assert.equal(lezy(k, X), 'Części:X');
});
test('PP17. poprawiona w środku: drugie Ctrl+Z z rzędu, o innej rzeczy, nie oddaje jej starego tekstu; Ctrl+Z jego własnej poprawki sprzed włożenia oddaje', async () => {
  const { k, O } = await start(), X = k.reka.poloz({ r: 'notatka', tekst: 'X' }), Y = k.reka.poloz({ r: 'notatka', tekst: 'Y' }), W = k.reka.nowyWSrodku('Części'); k.reka.zmien(Y, { tekst: 'Y na zewnątrz' }); k.reka.doPulpitu([X], W); k.reka.doPulpitu([Y], W);
  k.reka.wejdz(W); k.reka.zmien(Y, { tekst: 'Y poprawione' }); k.setSpace(O); k.undo(); k.undo(); assert.deepEqual([lezy(k, X), lezy(k, Y)], ['Warsztat:X', 'Warsztat:Y poprawione']); k.undo(); assert.equal(lezy(k, Y), 'Warsztat:Y', 'to był jego krok na tym pulpicie');
});
test('U1. motyw usunięty i oddany („Cofnij”) stoi z ostatnim suwakiem, choć inne urządzenie zna starszy z chwilą z przyszłości', async () => {
  const S = swiatUstawien({ los: losowanieU(8) }), K = S.urzadzenie('komputer'), T = S.urzadzenie('laptop', { skos: 3600e3 }), t = await S.otworz(T, { ms: 20000 }); t.odpowie('Mój las'); t.motywZrob(); const id = t.prefs.motyw; t.strojUstaw('ah', 20); await S.czekaj(20000);
  const k = await S.otworz(K, { ms: 20000 }); T.zasieg = false; k.motywWez(id); k.strojUstaw('ah', 50); await S.czekaj(15000); k.motywUsun(id); const cofnij = k.toasty.at(-1).act; await S.czekaj(4000); cofnij(); await S.czekaj(20000); T.zasieg = true; await t.zamknij();
  const t2 = await S.otworz(T, { ms: 35000 }); await k.zamknij(); const k2 = await S.otworz(K, { ms: 35000 }); for (const q of [k2, t2]) assert.equal((q.prefs.stroj || {})[id]?.ah, 50);
});
