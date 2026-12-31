// Kopia pulpitu, pulpit ze wzoru, zamknięcie z tym, co w środku, i stan, który się nie mieści (59g-glebia.js, 50-shell.js, pulpity-w-domu.mjs). Znaleziska drugiej linii o #465, 25 XII.
import test from 'node:test';
import assert from 'node:assert/strict';
import { losowanie, swiat } from './pulpity.mjs';

const start = async (ziarno = 7) => { const S = swiat({ los: losowanie(ziarno), siec: 120 }), K = S.urzadzenie('komputer'), k = await S.otworz(K, { ms: 15000 }), O = k.reka.nowyPulpitZakladka('Warsztat').id; return { S, K, k, O }; };
const kartka = (k, sp) => { const w = Object.values(sp.L.wins).find((x) => x.type === 'notatki'); return w && w.st.note; }, tekst = (k, sp) => (k.store.notes[kartka(k, sp)] || {}).text, nazwy = (k) => k.store.spaces.map((s) => s.name), wKoszu = (k) => k.store.trash.filter((x) => x.kind === 'space').map((x) => x.data.sp.name);

test('PK1. okno notatek w kopii i w pulpicie ze wzoru ma własną kartkę: to, co na niej pisze, nie staje w pierwszym ani w następnym z tego wzoru', async () => {
  const { k, O } = await start(), n = k.noteNew('plan'), dom = () => k.store.spaces.find((s) => s.id === O); k.reka.okno('notatki', { note: n }); const W = k.reka.nowyWSrodku('Środek'); k.reka.wejdz(W); const m = k.noteNew('w środku'); k.reka.okno('notatki', { note: m }); k.reka.wyjdz(); const z = k.reka.zapisz(O);
  const a = k.reka.zZapisu(z.id); assert.notEqual(kartka(k, a), n); assert.equal(tekst(k, a), 'plan'); k.store.notes[kartka(k, a)].text = 'zmienione'; assert.equal(tekst(k, dom()), 'plan'); const b = k.reka.zZapisu(z.id); assert.equal(tekst(k, b), 'plan');
  const wSrodku = (sp) => k.store.spaces.find((s) => s.id === k.glWpisy(sp)[0][1].p); assert.notEqual(kartka(k, wSrodku(a)), kartka(k, wSrodku(b))); assert.equal(tekst(k, wSrodku(b)), 'w środku'); delete k.store.notes[n]; const c = k.reka.zZapisu(z.id); assert.equal(tekst(k, c), 'plan', 'skasowana notatka żyje we wzorze'); assert.ok(!k.store.notes[n], 'i nie wraca pod starym imieniem');
  k.setSpace(O); k.store.notes[n] = { text: 'plan', upd: 1 }; const d = k.reka.kopia(O); assert.notEqual(kartka(k, d), n); assert.equal(tekst(k, d), 'plan');
});
test('PK2. zamknięty pulpit bierze do kosza to, co leżało tylko w nim, i oddaje razem; co leży też gdzie indziej, zostaje', async () => {
  const { k, O } = await start(), W = k.reka.nowyWSrodku('Części'), p = k.dod()[W].p; k.reka.wejdz(W); const G = k.reka.nowyWSrodku('Głębiej'); k.reka.wejdz(G); const X = k.reka.poloz({ r: 'notatka', tekst: 'X' }); k.setSpace(O); const przed = nazwy(k).sort().join();
  const tr = k.deleteSpace(O); assert.ok(!nazwy(k).some((n) => /Warsztat|Części|Głębiej/.test(n)), nazwy(k).join()); assert.deepEqual(wKoszu(k).slice(0, 3), ['Warsztat', 'Części', 'Głębiej']); k.restoreTrash(tr.id); assert.equal(nazwy(k).sort().join(), przed); assert.equal(wKoszu(k).length, 0); assert.equal(k.space.id, O); assert.ok(k.store.spaces.find((s) => s.name === 'Głębiej').L.podloga.d.regula.dodane[X]);
  const inny = k.reka.nowyPulpitZakladka('Drugi'); k.reka.poloz({ r: 'pulpit', p, n: 'Części' }); k.setSpace(O); k.deleteSpace(O); assert.ok(nazwy(k).includes('Części') && nazwy(k).includes('Głębiej') && !nazwy(k).includes('Warsztat')); assert.ok(inny);
});
test('PK3. nowy pulpit to krok: Ctrl+Z go zabiera, bez śmieci w koszu i bez kartek bez okna, Ctrl+Y oddaje; z czymś jego w środku idzie do kosza', async () => {
  const { k, O } = await start(), n = k.noteNew('plan'); k.reka.okno('notatki', { note: n }); k.reka.wejdz(k.reka.nowyWSrodku('Środek')); k.reka.poloz({ r: 'notatka', tekst: 'S' }); k.setSpace(O); const z = k.reka.zapisz(O), przed = nazwy(k).join(), notatek = Object.keys(k.store.notes).length;
  const a = k.reka.zZapisu(z.id); assert.equal(k.space.id, a.id); k.undo(); assert.equal(nazwy(k).join(), przed); assert.equal(k.space.id, O); assert.equal(wKoszu(k).length, 0); assert.equal(Object.keys(k.store.notes).length, notatek); k.redo(); assert.equal(k.space.id, a.id); assert.equal(tekst(k, k.space), 'plan'); assert.equal(k.store.spaces.length, przed.split(',').length + 2);
  k.store.notes[kartka(k, k.space)].text = 'moje słowa'; k.undo(); assert.equal(nazwy(k).join(), przed); assert.ok(wKoszu(k).length >= 1, 'z jego słowami czeka w koszu'); k.redo(); assert.equal(tekst(k, k.space), 'moje słowa');
  k.setSpace(O); const b = k.reka.pusty(); k.reka.poloz({ r: 'notatka', tekst: 'Y' }); k.undo(); assert.equal(k.space.id, b.id); k.undo(); assert.ok(!k.store.spaces.some((s) => s.id === b.id)); assert.equal(k.space.id, O);
});
test('PK4. kółko pulpitów: pulpit ze wzoru ma w kółku siebie, a nie drugą kopię', async () => {
  const { k, O } = await start(), W = k.reka.nowyWSrodku('Środek'), p = k.dod()[W].p; k.reka.wejdz(W); assert.equal(k.space.id, p); k.reka.poloz({ r: 'pulpit', p: O, n: 'Warsztat' }); k.setSpace(O); const z = k.reka.zapisz(O), ile = k.store.spaces.length, a = k.reka.zZapisu(z.id); assert.equal(k.store.spaces.length, ile + 2); const w = k.store.spaces.find((s) => s.id === k.glWpisy(a)[0][1].p); assert.equal(k.glWpisy(w)[0][1].p, a.id);
});
test('PK5. za ciężkie zapisy nie zatrzymują reszty: do domu idzie wszystko poza długimi tekstami z zapisów, tutaj zostają całe, a zapis usunięty na drugim urządzeniu nie wraca', async () => {
  const { S, k, O } = await start(); for (let i = 0; i < 9; i++) { const n = k.noteNew('długi tekst ' + i + ' ' + 'x'.repeat(Math.ceil(S.granica / 6))); k.setSpace(O); const w = k.reka.okno('notatki', { note: n }); k.reka.zapisz(O); delete k.L.wins[w]; k.L.floats = k.L.floats.filter((f) => f.id !== w); delete k.store.notes[n]; } const X = k.reka.poloz({ r: 'notatka', tekst: 'X' }); k.persist(); await S.czekaj(60000);
  assert.ok(k.mowi.some(([c]) => c === 'bez-tekstow'), JSON.stringify(k.mowi.map((m) => m[0]))); assert.ok(!k.mowi.some(([c]) => c === 'za-duzy')); const l = await S.otworz(S.urzadzenie('laptop'), { ms: 20000 }), sp = l.store.spaces.find((s) => s.id === O); assert.ok(sp && sp.L.podloga.d.regula.dodane[X], 'karteczka doszła na drugie urządzenie'); assert.equal(l.store.saved.length, 9);
  const cale = () => k.store.saved.filter((x) => Object.values(x.data.notes).some((q) => String(q).length > Math.ceil(S.granica / 6))).length; assert.equal(cale(), 9); const ktory = l.store.saved[4].id; l.store.saved = l.store.saved.filter((x) => x.id !== ktory); l.persist(); await S.czekaj(60000); k.reka.poloz({ r: 'notatka', tekst: 'Y' }); await S.czekaj(60000); assert.ok(!k.store.saved.some((x) => x.id === ktory), 'usunięty na drugim nie wraca'); assert.equal(k.store.saved.length, 8); assert.equal(cale(), 8, 'a teksty pozostałych są tu dalej całe');
  l.store.saved[0].name = 'Inna nazwa'; const nz = l.store.saved[0].id; l.persist(); await S.czekaj(60000); k.reka.poloz({ r: 'notatka', tekst: 'Z' }); await S.czekaj(60000); const y = k.store.saved.find((x) => x.id === nz); assert.equal(y.name, 'Inna nazwa'); assert.equal(cale(), 8);
});
test('PK6. okno przeniesione na inny pulpit, gdy drugie urządzenie zmieniało któryś z tych dwóch, stoi raz, tam, gdzie je zaniósł, i z tym, co kto w nim zapisał', async () => {
  const { S, k, O } = await start(), D = k.reka.nowyPulpitZakladka('Drugi').id; k.setSpace(O); const w = k.reka.okno('notatki', { note: k.noteNew('plan') }), w2 = k.reka.okno('kataster', {}, .4); k.persist(); await S.czekaj(20000); const f = await S.otworz(S.urzadzenie('laptop'), { ms: 20000 });
  const puk = async () => { for (const q of [f, k, f]) { q.noteNew('puk'); q.persist(); await S.czekaj(20000); } }, pulpit = (q, id) => q.store.spaces.find((s) => s.id === id), cale = (q) => q.store.spaces.every(({ L }) => { const l = L.floats.map((x) => x.id); return new Set(l).size === l.length && l.every((id) => L.wins[id]); });
  const stoja = (co) => { for (const [q, kto] of [[k, 'komputer'], [f, 'laptop']]) { for (const [id, gdzie] of Object.entries(co)) assert.deepEqual(q.store.spaces.filter((s) => s.L.wins[id]).map((s) => s.name), [gdzie], kto); assert.ok(cale(q), kto); } };
  // tu okno idzie na „Drugi”, a tam w tej samej chwili ktoś przesuwa je na „Warsztacie” i coś w nim ustawia
  f.setSpace(O); f.reka.oknoRusz(w, .5); f.reka.oknoStan(w, { panele: { a: { zw: 1 } } }); f.persist(); k.reka.oknoNa(w, D); k.persist(); await S.czekaj(20000); await puk(); stoja({ [w]: 'Drugi', [w2]: 'Warsztat' }); for (const q of [k, f]) assert.deepEqual(pulpit(q, D).L.wins[w].st.panele, { a: { zw: 1 } });
  // drugie okno idzie na „Drugi”, a tam ktoś właśnie przesuwa pierwsze
  f.setSpace(D); f.reka.oknoRusz(w, .3); f.persist(); k.setSpace(O); k.reka.oknoNa(w2, D); k.persist(); await S.czekaj(20000); await puk(); stoja({ [w]: 'Drugi', [w2]: 'Drugi' });
  // z powrotem przez cofnięcie, a na „Drugim” leży już karteczka z tamtego urządzenia
  f.setSpace(D); f.reka.poloz({ r: 'notatka', tekst: 'z laptopa' }); f.persist(); k.setSpace(D); k.undo(); await S.czekaj(20000); await puk(); stoja({ [w]: 'Drugi', [w2]: 'Warsztat' }); for (const q of [k, f]) assert.ok(JSON.stringify(pulpit(q, D).L.podloga).includes('z laptopa'));
});
const dwa = async () => { const { S, k, O } = await start(), D = k.reka.nowyPulpitZakladka('Drugi').id; k.persist(); await S.czekaj(20000); const f = await S.otworz(S.urzadzenie('laptop'), { ms: 20000 }), puk = async () => { for (const q of [k, f, k, f]) { q.noteNew('puk'); q.persist(); await S.czekaj(20000); } }, gdzie = (q, id) => q.store.spaces.filter((s) => s.L.wins[id]).map((s) => s.name).join(); return { S, k, f, O, D, puk, gdzie }; };
test('PK7. dwa urządzenia dokładają okna na ten sam pulpit, zanim się zobaczą: stoją oba, w każdej kolejności zapisu; zamknięte tu nie wraca, bo tam ktoś dołożył inne; uśpione tam jest dalej uśpione', async () => {
  for (const najpierw of ['k', 'f']) { const { S, k, f, D, puk, gdzie } = await dwa(); k.setSpace(D); f.setSpace(D); const ruch = { k: () => k.reka.okno('kataster'), f: () => f.reka.okno('notatki', { note: f.noteNew('z laptopa') }, .5) }, id = {}; for (const x of najpierw === 'k' ? ['k', 'f'] : ['f', 'k']) { id[x] = ruch[x](); (x === 'k' ? k : f).persist(); await S.czekaj(400); } await puk(); for (const q of [k, f]) for (const x of ['k', 'f']) assert.equal(gdzie(q, id[x]), 'Drugi', najpierw + ' pierwszy, okno ' + x);
    k.reka.zamknijOkno(id.k); k.persist(); await S.czekaj(400); const w3 = f.reka.okno('puls', {}, .2); f.persist(); await puk(); for (const q of [k, f]) { assert.equal(gdzie(q, id.k), '', 'zamknięte zostaje zamknięte'); assert.equal(gdzie(q, w3), 'Drugi'); assert.equal(gdzie(q, id.f), 'Drugi'); } }
});
test('PK8. pulpit zamknięty na jednym urządzeniu nie wraca, bo drugie tylko stało otwarte; jedyna karteczka cofnięta tu nie wraca, bo tam ktoś dołożył coś obok', async () => {
  const { S, k, f, O, D, puk } = await dwa(); k.deleteSpace(D); k.persist(); await S.czekaj(20000); await puk(); for (const q of [k, f]) { assert.ok(!nazwy(q).includes('Drugi'), nazwy(q).join()); assert.equal(wKoszu(q).filter((n) => n === 'Drugi').length, 1); }
  k.setSpace(O); const x = k.reka.poloz({ r: 'notatka', tekst: 'X' }); k.persist(); await S.czekaj(20000); await puk(); f.setSpace(O); const y = f.reka.poloz({ r: 'notatka', tekst: 'Y' }, 500, 400); f.persist(); await S.czekaj(20000); k.undo(); k.persist(); await S.czekaj(20000); await puk(); for (const q of [k, f]) assert.deepEqual(Object.keys(q.store.spaces.find((s) => s.id === O).L.podloga.d.regula.dodane), [y]); assert.ok(x);
});
test('PK9. ciężki wzór wyrzucony na urządzeniu, które nie miało jego tekstu, zostaje tu w koszu z całym tekstem; ciężki kosz nie zatrzymuje reszty', async () => {
  const { S, k, O } = await start(); for (let i = 0; i < 9; i++) { const n = k.noteNew('długi ' + i + ' ' + 'x'.repeat(Math.ceil(S.granica / 6))); k.setSpace(O); const w = k.reka.okno('notatki', { note: n }); k.reka.zapisz(O); k.reka.zamknijOkno(w); delete k.store.notes[n]; } k.persist(); await S.czekaj(60000); const f = await S.otworz(S.urzadzenie('laptop'), { ms: 20000 }), dlugie = (l) => l.filter((x) => Object.values(((x.kind === 'saved' ? x.data : x).data || {}).notes || {}).some((q) => String(q).length > Math.ceil(S.granica / 6))).length;
  assert.equal(dlugie(k.store.saved), 9); const l = f.store.saved.find((x) => !dlugie([x])); assert.ok(l, 'laptop dostał choć jeden bez tekstu'); f.store.saved = f.store.saved.filter((x) => x !== l); f.store.trash.unshift({ id: 'kosz1', kind: 'saved', at: 1, data: l }); f.persist(); await S.czekaj(60000); k.reka.poloz({ r: 'notatka', tekst: 'a' }); await S.czekaj(60000);
  assert.ok(!k.store.saved.some((x) => x.id === l.id)); assert.equal(dlugie(k.store.trash.filter((x) => x.kind === 'saved')), 1, 'tekst jest w koszu'); for (const x of k.store.saved.splice(0, 5)) k.store.trash.unshift({ id: 'kosz-' + x.id, kind: 'saved', at: 2, data: x }); const X = k.reka.poloz({ r: 'notatka', tekst: 'b' }); k.persist(); await S.czekaj(60000); f.noteNew('puk'); f.persist(); await S.czekaj(20000);
  assert.ok(!k.mowi.some(([c]) => c === 'za-duzy')); assert.ok(f.store.spaces.find((s) => s.id === O).L.podloga.d.regula.dodane[X]); assert.equal(dlugie(k.store.trash.filter((x) => x.kind === 'saved')), 6);
});
test('PK10. świeża przeglądarka bierze jego układ z domu bez słowa: jej startowe układy, których nikt nie tknął, ustępują i nie robią kopii', async () => {
  const { S, k, O } = await start(); k.setSpace('przeglad'); k.reka.okno('kataster'); k.setSpace(O); k.reka.poloz({ r: 'notatka', tekst: 'X' }); k.persist(); await S.czekaj(30000);
  for (const telefon of [false, true]) { const f = await S.otworz(S.urzadzenie(telefon ? 'telefon' : 'laptop', { telefon }), { ms: 20000 }); assert.deepEqual(f.toasty.map((x) => x.m).filter((m) => /Stoi Twój układ|dwóch kartach/.test(m)), []); assert.equal(f.readBackups().length, 0); assert.equal(f.store.spaces.find((s) => s.id === 'przeglad').L.floats.length, 1); }
});

test('Dziewięć zapisanych układów po 12 KB. Drugie urządzenie otwiera każdy z jego własnym tekstem', async () => {
  const { S, k, O } = await start();
  for (let i = 0; i < 9; i++) {
    const note = k.noteNew('Tekst ' + i + ' ' + 'x'.repeat(12000));
    k.setSpace(O);
    const w = k.reka.okno('notatki', { note });
    k.reka.zapisz(O); k.reka.zamknijOkno(w);
    delete k.store.notes[note];
  }
  k.persist(); await S.czekaj(60000);
  const l = await S.otworz(S.urzadzenie('laptop'), { ms: 20000 });
  assert.equal(l.store.saved.length, 9);
  for (const x of k.store.saved) {
    const teksty = l.store.saved.find((z) => z.id === x.id).data.notes;
    assert.deepEqual(teksty, x.data.notes);
    assert.ok(Object.values(teksty).some((t) => t.length > 12000));
  }
  assert.ok(!k.mowi.some(([c]) => c === 'bez-tekstow' || c === 'za-duzy'));
});

test('Osobny układ z kopii bierze dawne teksty i wnętrze. Wspólna kartka zostaje wspólna tylko w odnodze', async () => {
  const { k, O } = await start();
  const n = k.noteNew('przed'), m = k.noteNew('wnętrze przed');
  k.reka.okno('notatki', { note: n });
  const w = k.reka.nowyWSrodku('Drugi');
  k.reka.wejdz(w); k.reka.okno('notatki', { note: m }); k.reka.okno('notatki', { note: n }); k.reka.wyjdz();
  const d = JSON.parse(JSON.stringify(k.store)), sp = d.spaces.find(s => s.id === O);
  const pierwotne = JSON.stringify(d);
  k.store.notes[n].text = 'teraz'; k.store.notes[m].text = 'wnętrze teraz';
  const wSrodku = a => k.store.spaces.find(s => s.id === k.glWpisy(a)[0][1].p);
  const oryginal = k.store.spaces.find(s => s.id === O);
  const kopia = k.reka.zKopii(sp, d), wew = wSrodku(kopia);
  assert.notEqual(wew.id, wSrodku(oryginal).id);
  assert.equal(tekst(k, kopia), 'przed'); assert.equal(tekst(k, oryginal), 'teraz');
  const kartki = Object.values(wew.L.wins).filter(x => x.type === 'notatki').map(x => x.st.note);
  assert.ok(kartki.includes(kartka(k, kopia)));
  assert.deepEqual(kartki.map(id => k.store.notes[id].text).sort(), ['przed', 'wnętrze przed']);
  k.store.notes[kartka(k, kopia)].text = 'trzecia wersja';
  assert.equal(tekst(k, oryginal), 'teraz'); assert.equal(k.store.notes[m].text, 'wnętrze teraz');
  assert.equal(JSON.stringify(d), pierwotne);
});

test('Kartka na Ścianie wziętej z kopii i w Notatkach pozostaje jedną osobną kartką. Ręczne podziały pamiętają obie', async () => {
  const { k, O } = await start();
  const n = k.noteNew('przed'), m = k.noteNew('tylko na ścianie');
  k.reka.okno('notatki', { note: n });
  const sciana = sp => Object.values(sp.L.wins).find(x => x.type === 'sciana').st;
  const pole = (a, b) => ({
    u: { o: 'x', p: .34, a: 'n:' + a, b: { r: 'f:1', d: { o: 'y', a: 'n:' + b, b: 'c:projekt' } } },
    dom: { ['n:' + b]: { r: 'f:1', s: null }, 'c:projekt': { r: 'f:1', s: null } },
  });
  const notes = [n, m].map((id, i) => ({ id, x: i * 320, y: 1, w: 200, h: 150 }));
  k.reka.okno('sciana', { notes, nad: pole(n, m) });
  const d = JSON.parse(JSON.stringify(k.store)), sp = d.spaces.find(s => s.id === O);
  k.store.notes[n].text = 'dziś'; k.store.notes[m].text = 'później';
  const kopia = k.reka.zKopii(sp, d), st = sciana(kopia);
  const [a, b] = st.notes.map(x => x.id);
  assert.notEqual(a, n); assert.notEqual(b, m); assert.equal(a, kartka(k, kopia));
  assert.equal(k.store.notes[a].text, 'przed'); assert.equal(k.store.notes[b].text, 'tylko na ścianie');
  assert.equal(st.notes[1].x, 320);
  assert.deepEqual(JSON.parse(JSON.stringify(st.nad)), pole(a, b));
  k.store.notes[a].text = 'odnoga';
  assert.equal(tekst(k, kopia), 'odnoga'); assert.equal(k.store.notes[n].text, 'dziś');
  assert.deepEqual(sciana(sp).nad, pole(n, m));
});
