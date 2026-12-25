// Rzeczy i okna między pulpitem a pulpitem, który na nim leży (59g-glebia.js, 50-shell.js). Każdy z tych przypadków znalazła druga para oczu 25 XII; przedtem karteczka albo okno ginęły.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gdzie, losowanie, swiat } from './pulpity.mjs';

// O = „Warsztat”, na nim leży obraz pulpitu W = „Części”; X to karteczka
const start = async (ziarno = 7) => {
  const S = swiat({ los: losowanie(ziarno), siec: 120 }), K = S.urzadzenie('komputer'), k = await S.otworz(K, { ms: 15000 }), O = k.reka.nowyPulpitZakladka('Warsztat').id, X = k.reka.poloz({ r: 'notatka', tekst: 'X' }), W = k.reka.nowyWSrodku('Części');
  k.reka.doPulpitu([k.reka.poloz({ r: 'notatka', tekst: 'zerowa' })], W); await S.czekaj(20000); return { S, K, k, O, X, W, p: k.dod()[W].p };
};
const lezy = (k, id) => gdzie(k.store, id).join(' + ') || 'NIGDZIE', pulpit = (k, n) => k.store.spaces.find((s) => s.name === n);

test('PP1. Ctrl+Z w środku cofa to, co zrobił w środku; to, co przyszło z zewnątrz, zostaje, także po następnym ruchu i po odświeżeniu', async () => {
  const { S, K, k, O, X, W } = await start(); k.reka.wejdz(W); const Z = k.reka.poloz({ r: 'notatka', tekst: 'Z' }); k.setSpace(O); k.reka.doPulpitu([X], W); k.reka.wejdz(W); k.undo();
  assert.deepEqual([lezy(k, X), lezy(k, Z)], ['Części:X', 'NIGDZIE']); k.reka.poloz({ r: 'notatka', tekst: 'nowa' }); assert.equal(lezy(k, X), 'Części:X'); await S.czekaj(20000); await k.zamknij(); assert.equal(lezy(await S.otworz(K, { ms: 20000 }), X), 'Części:X');
});
test('PP2. poprawił ją w środku: Ctrl+Z na zewnątrz oddaje ją poprawioną, Ctrl+Y wkłada poprawioną, i zawsze jest jedna', async () => {
  const { S, K, k, O, X, W } = await start(); k.reka.doPulpitu([X], W); k.reka.wejdz(W); k.reka.zmien(X, { tekst: 'X poprawione' }); k.setSpace(O); k.undo(); assert.equal(lezy(k, X), 'Warsztat:X poprawione'); k.redo(); assert.equal(lezy(k, X), 'Części:X poprawione');
  await S.czekaj(20000); const sesja = await k.zamknij(), k2 = await S.otworz(K, { ms: 15000, sesja }); k2.setSpace(O); k2.undo(); assert.equal(lezy(k2, X), 'Warsztat:X poprawione', 'krok przeżywa odświeżenie strony');
});
test('PP3. wyrzucił ją w środku: Ctrl+Z na zewnątrz oddaje ją z ostatnim tekstem', async () => { const { k, O, X, W } = await start(); k.reka.doPulpitu([X], W); k.reka.wejdz(W); k.reka.zmien(X, { tekst: 'X ostatnie' }); k.reka.zdejmij([X]); k.setSpace(O); k.undo(); assert.equal(lezy(k, X), 'Warsztat:X ostatnie'); });
test('PP4. zamknięty pulpit: Ctrl+Z bierze rzecz z kosza, a Ctrl+Y otwiera go z powrotem i wkłada', async () => {
  const { k, O, X, W, p } = await start(); k.reka.doPulpitu([X], W); k.deleteSpace(p); k.setSpace(O); k.undo(); assert.equal(lezy(k, X), 'Warsztat:X'); k.redo(); assert.equal(lezy(k, X), 'Części:X'); assert.ok(pulpit(k, 'Części')); assert.equal(k.store.trash.filter((x) => x.kind === 'space').length, 0);
});
test('PP5. przełożona dalej: Ctrl+Z na pierwszym pulpicie bierze ją stamtąd, gdzie leży, i żaden krok po drodze nie oddaje drugiej', async () => {
  const { k, O, X, W } = await start(), J = k.reka.nowyWSrodku('Jota'), pJ = k.dod()[J].p; k.reka.doPulpitu([X], W); k.reka.wejdz(W); const J2 = k.reka.poloz({ r: 'pulpit', p: pJ, n: 'Jota' }); k.reka.doPulpitu([X], J2); assert.equal(lezy(k, X), 'Jota:X');
  k.setSpace(O); k.undo(); assert.equal(lezy(k, X), 'Warsztat:X'); k.setSpace(pulpit(k, 'Części').id); k.undo(); assert.equal(lezy(k, X), 'Warsztat:X');
});
test('PP6. w środku leży już rzecz o tym imieniu (kopia pulpitu): stoją obie, a Ctrl+Z zabiera swoją', async () => {
  const { k, O, X, W, p } = await start(); k.reka.powiel(O); const kopia = pulpit(k, 'Warsztat (kopia)'); k.setSpace(kopia.id); k.reka.zmien(X, { tekst: 'X w kopii' }); k.reka.doPulpitu([X], W); k.setSpace(O); k.reka.doPulpitu([X], W);
  const teksty = () => Object.values(k.store.spaces.find((s) => s.id === p).L.podloga.d.regula.dodane).filter((w) => /^X/.test(w.tekst || '')).map((w) => w.tekst).sort(); assert.deepEqual(teksty(), ['X', 'X w kopii']); k.undo(); assert.deepEqual(teksty(), ['X w kopii']); assert.equal(k.dod()[X].tekst, 'X');
});
test('PP7. projekt, który już tam leżał, zostaje na swoim miejscu, a Ctrl+Z go stamtąd nie zabiera', async () => {
  const { k, O, W, p } = await start(), sp = () => k.store.spaces.find((s) => s.id === p), poloz = (s, x) => { s.L.podloga.d.regula.tylko.gra = 1; s.L.podloga.d.uklad.miejsca.gra = { x, y: 300, w: 132, h: 92 }; }; poloz(k.space, 500); poloz(sp(), 777);
  const z = { p, n: 'Części', rz: [{ id: 'gra', w: 132, h: 92 }] }; k.glWloz(sp(), z.rz, {}); assert.equal(z.rz[0].byl, 1); assert.equal(sp().L.podloga.d.uklad.miejsca.gra.x, 777); k.glCofa(z, structuredClone(k.L)); assert.equal(sp().L.podloga.d.regula.tylko.gra, 1); assert.equal(k.store.cur, O);
});
test('PP8. pusty pulpit z nazwą, tłem albo celem: zdjęty obraz oddaje go do kosza, a Ctrl+Z i wejście oddają go całego; nietknięty znika bez śladu', async () => {
  const { S, k, O } = await start(), P = k.reka.nowyWSrodku('Pusty'); k.reka.wejdz(P); const sp = k.space; sp.L.podloga.d.regula.tlo = { wzor: 'las' }; sp.purpose = 'na zdjęcia'; k.setSpace(O); k.reka.zdejmij([P]); await S.czekaj(50); assert.equal(pulpit(k, 'Pusty'), undefined);
  assert.equal(k.store.trash[0].data.sp.name, 'Pusty'); k.undo(); k.reka.wejdz(P); assert.deepEqual([k.space.name, k.space.purpose, k.L.podloga.d.regula.tlo.wzor], ['Pusty', 'na zdjęcia', 'las']);
  k.setSpace(O); const N = k.reka.nowyWSrodku('Nowy'); k.reka.wejdz(N); k.setSpace(O); const kosz = k.store.trash.length; k.reka.zdejmij([N]); await S.czekaj(50); assert.equal(pulpit(k, 'Nowy'), undefined); assert.equal(k.store.trash.length, kosz);
});
test('PP9. obraz pulpitu przełożony do innego pulpitu: nic nie znika i nikt nie mówi, że stoi znowu między zakładkami', async () => {
  const { S, k, O, X, W } = await start(), J = k.reka.nowyWSrodku('Jota'); k.reka.doPulpitu([X], W); k.reka.wejdz(J); k.setSpace(O); const ile = k.toasty.length; k.reka.doPulpitu([W], J); await S.czekaj(50); assert.deepEqual(k.toasty.slice(ile).map((x) => x.m), []); assert.equal(lezy(k, X), 'Części:X'); assert.deepEqual(k.glWidoczne().map((s) => s.name).filter((n) => ['Warsztat', 'Części', 'Jota'].includes(n)), ['Warsztat']);
});
test('PP10. pełny pulpit, pulpit ze Startem pod oknami i pulpit, który dopiero idzie z domu, odmawiają, zanim cokolwiek zejdzie z tego', async () => {
  const { k, X, W, p } = await start(), sp = () => k.store.spaces.find((s) => s.id === p), byl = structuredClone(sp().L.podloga); for (let i = 0; i < 20; i++) sp().L.podloga.d.regula.dodane['d:pelny' + String(i).padStart(3, '0')] = { r: 'notatka', tekst: 'ż'.repeat(3500) };
  assert.equal(k.reka.doPulpitu([X], W), false); assert.match(k.toasty.at(-1).m, /„Części” jest pełny/); sp().L.podloga = { v: 1, start: 1, st: {} }; assert.equal(k.reka.doPulpitu([X], W), false); assert.match(k.toasty.at(-1).m, /leży Start/);
  sp().L.podloga = { v: 1, w: 'x'.repeat(26), h: 'abc', a: 5 }; assert.equal(k.reka.doPulpitu([X], W), false); assert.match(k.toasty.at(-1).m, /dopiero idzie z domu/); assert.equal(lezy(k, X), 'Warsztat:X'); sp().L.podloga = byl; assert.equal(k.reka.doPulpitu([X], W), true); assert.equal(lezy(k, X), 'Części:X');
});
test('PP11. okno, które wróciło od Ctrl+Z z drugiej strony, nie znika od starszych kroków tutaj i nie zostawia drugiego tam', async () => {
  const okna = (k, id) => k.store.spaces.filter((s) => s.L.wins[id]).map((s) => s.name + ':' + s.L.wins[id].st.q).join(' + '), { k, O, W, p } = await start(), id = k.reka.okno('spis', { q: 'szukam' }); k.reka.oknoNa(id, p); k.reka.wejdz(W); k.reka.oknoStan(id, { q: 'co innego' }); k.setSpace(O); k.undo(); assert.equal(okna(k, id), 'Warsztat:co innego'); k.reka.wejdz(W); k.undo(); assert.equal(okna(k, id), 'Warsztat:co innego', 'Ctrl+Z w środku nie kładzie drugiego');
  k.setSpace(O); k.reka.oknoNa(id, p); k.reka.poloz({ r: 'notatka', tekst: 'po oknie' }); k.reka.wejdz(W); k.undo(); assert.equal(okna(k, id), 'Warsztat:co innego'); k.setSpace(O); k.undo(); assert.equal(okna(k, id), 'Warsztat:co innego', 'Ctrl+Z starszego ruchu nie zabiera okna, które wróciło');
});
test('PP12. kopia pulpitu ma w środku własne pulpity: karteczka przełożona w kopii zostaje w oryginale; kółko pulpitów nie kręci się bez końca', async () => {
  const { k, O, X, W, p } = await start(); k.reka.doPulpitu([X], W); k.reka.wejdz(W); const G = k.reka.nowyWSrodku('Głębiej'); k.reka.wejdz(G); const Z = k.reka.poloz({ r: 'notatka', tekst: 'Z' }); k.setSpace(O); const n = k.reka.powiel(O, true), wK = Object.values(n.L.podloga.d.regula.dodane).find((w) => w.r === 'pulpit');
  assert.notEqual(wK.p, p); const W2 = k.store.spaces.find((s) => s.id === wK.p); assert.equal(W2.name, 'Części 2'); assert.deepEqual(lezy(k, X), 'Części:X + Części 2:X'); assert.deepEqual(lezy(k, Z), 'Głębiej:Z + Głębiej 2:Z'); k.setSpace(W2.id); k.reka.zdejmij([X]); assert.equal(lezy(k, X), 'Części:X'); assert.deepEqual(k.glWidoczne().map((s) => s.name).filter((x) => /Warsztat|Części|Głębiej/.test(x)), ['Warsztat', 'Warsztat (kopia)']);
  k.setSpace(p); k.reka.poloz({ r: 'pulpit', p: O, n: 'Warsztat' }); const ile = k.store.spaces.length; k.reka.powiel(O, true); assert.ok(k.store.spaces.length - ile <= 4, 'kółko skopiowane raz');
});
const obrazy = (sp) => Object.values(sp.L.podloga.d.regula.dodane).filter((w) => w.r === 'pulpit'), teksty = (sp) => Object.values(sp.L.podloga.d.regula.dodane).filter((w) => w.r === 'notatka').map((w) => w.tekst).sort().join(', ');
test('PP13. pulpit zapisany do pliku staje na innym komputerze razem z tym, co leży w pulpitach w nim; cała Jaskinia z pliku prowadzi do swoich zakładek, nie do cudzych', async () => {
  const { k, O, X, W } = await start(); k.reka.doPulpitu([X], W); const sam = k.reka.plik(O), cala = k.reka.plik(null), inny = async () => { const S2 = swiat({ los: losowanie(11), siec: 120 }); return S2.otworz(S2.urzadzenie('laptop'), { ms: 15000 }); };
  const a = await inny(), sp = a.reka.zPliku(sam), wSrodku = a.store.spaces.find((s) => s.id === obrazy(sp)[0].p); assert.equal(sp.name, 'Warsztat'); assert.equal(wSrodku.name, 'Części'); assert.equal(teksty(wSrodku), 'X, zerowa'); assert.notEqual(wSrodku.id, k.dod()[W].p);
  const b = await inny(); b.reka.zPliku(cala); const w1 = b.store.spaces.filter((s) => s.name === 'Części'), o1 = b.store.spaces.find((s) => s.name.startsWith('Warsztat')); assert.equal(w1.length, 1, 'bez drugiego takiego samego'); assert.equal(obrazy(o1)[0].p, w1[0].id); assert.equal(teksty(w1[0]), 'X, zerowa');
});
test('PP14. „Przywróć do” zapisanego: obraz prowadzi do tego samego pulpitu, a jeśli tamtego już nigdzie nie ma, wraca taki, jaki był przy zapisie', async () => {
  const { k, O, X, W, p } = await start(); k.reka.doPulpitu([X], W); const z = k.reka.zapisz(O).id; k.reka.wejdz(W); k.reka.poloz({ r: 'notatka', tekst: 'później' }); k.setSpace(O); k.reka.przywroc(z, O); const ma = () => k.store.spaces.find((s) => s.id === p);
  assert.equal(teksty(ma()), 'X, później, zerowa', 'stojącego nie rusza'); k.deleteSpace(p); k.store.trash.length = 0; k.reka.przywroc(z, O); assert.equal(obrazy(k.space)[0].p, p); assert.equal(teksty(ma()), 'X, zerowa');
});
