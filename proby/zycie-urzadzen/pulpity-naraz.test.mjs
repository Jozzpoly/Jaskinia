// Ktoś wkłada karteczkę do pulpitu w pulpicie i od razu zamyka stronę, a na telefonie i drugim komputerze w tej samej sekundzie przybywa po jednej. Prawdziwe scalanie strony (pulpity.mjs), losowe odstępy i sieć.
// Druga para oczu, 25 XII: przed poprawką w twarz/pulpity-w-domu.mjs (przodkiem jest to, co mówi stan w domu, nie nowsza rzecz) ginęła jedna z nich w 128 z 400 prób, bez kopii.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gdzie, losowanie, swiat } from './pulpity.mjs';

test('PP15. trzy urządzenia w jednej sekundzie, w tym jedno zamykane zaraz po ruchu: stoją wszystkie karteczki, 60 układów czasu', async () => {
  const zle = [];
  for (let z = 1; z <= 60; z++) {
    const los = losowanie(z * 15485863), S = swiat({ los, siec: 150 }), k = await S.otworz(S.urzadzenie('komputer'), { ms: 15000 }), O = k.reka.nowyPulpitZakladka('Warsztat').id, X = k.reka.poloz({ r: 'notatka', tekst: 'X' }), W = k.reka.nowyWSrodku('Części');
    k.reka.doPulpitu([k.reka.poloz({ r: 'notatka', tekst: 'zerowa' })], W); const p = k.dod()[W].p; await S.czekaj(20000);
    const t = await S.otworz(S.urzadzenie('telefon', { telefon: true }), { ms: 15000 }), d = await S.otworz(S.urzadzenie('drugi'), { ms: 15000 }); await S.czekaj(20000); t.setSpace(O); d.setSpace(p);
    k.noteNew('ostatni pisał komputer'); k.persist(); await S.czekaj(20000); k.setSpace(O); k.reka.doPulpitu([X], W); await S.czekaj(1200); await k.zamknij(); await S.czekaj(15000); // jego zapis przy zamknięciu niesie oba pulpity w stanie, w całości
    const odstep = (los() - 0.5) * 2000, ids = {}, ruchy = [() => { ids.telefon = t.reka.poloz({ r: 'notatka', tekst: 'z telefonu' }); }, () => { ids.drugi = d.reka.poloz({ r: 'notatka', tekst: 'z drugiego' }); }]; if (odstep < 0) ruchy.reverse(); ruchy[0](); await S.czekaj(Math.abs(odstep)); ruchy[1]();
    await S.czekaj(60000); for (const q of [t, d]) { q.noteNew('puk'); q.persist(); await S.czekaj(20000); }
    const f = await S.otworz(S.urzadzenie('świeże'), { ms: 15000 }), stoi = [gdzie(f.store, X).join(), gdzie(f.store, ids.telefon).length, gdzie(f.store, ids.drugi).length].join(' | '); if (stoi !== 'Części:X | 1 | 1') zle.push(z + ': ' + stoi);
  }
  assert.deepEqual(zle, []);
});
