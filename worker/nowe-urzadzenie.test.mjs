// Pierwsze spotkanie przeglądarki z jego stanem w domu (twarz/jaskinia/15-store.js: startowy, pierwszyPrzodek, mergeStores z zDomu).
// Opus czatu, 23 XII 2026, z audytu Fable: po pierwszym wejściu z telefonu układ na komputerze był startowy. Ręką: proby/reka/nowe-urzadzenie.cjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8');
const clone = (x) => structuredClone(x);
const PAM = new Map(), S = new Function('localStorage', 'R', 'FRESH', 'clone',
  T('10-model.js') + '\n' + T('15-store.js') + '\nreturn { freshStore, mergeStores, pierwszyPrzodek, startowy, partsOf, zapamietajUrodzenie, cosGinie, zostaja, odnowStartowe, zUkladu, UKLADY, DAWNE_UKLADY, ksztaltUkladu, wzorUkladu };')(
  { getItem: (k) => PAM.get(k) ?? null, setItem: (k, v) => void PAM.set(k, v), removeItem: (k) => void PAM.delete(k) }, { gra: { name: 'gra' } }, [{ name: 'gra', pages: true, life: 'żywe' }], clone);
const swiezy = () => { const s = S.freshStore(); s.cur = 'przeglad'; return s; };
const u = (st, id) => st.spaces.find((x) => x.id === id);
const okna = (st, id) => Object.keys(u(st, id).L.wins).sort();
const ruszony = (st, id, f = () => {}) => { const sp = u(st, id); f(sp); delete sp.start; return st; }; // to samo, co robi pushUndo (50-shell.js) po ruchu ręki
const bezOkna = (st, id) => { const sp = u(st, id), a = sp.L.tree.a, w = Object.keys(sp.L.wins).filter((k) => JSON.stringify(sp.L.tree.b).includes(k)); sp.L.tree = a; for (const k of w) delete sp.L.wins[k]; return ruszony(st, id); };
const spotkanie = (nasz, ich) => S.mergeStores(S.pierwszyPrzodek(nasz), nasz, ich, true);

test('NU1. przeglądarka, w której nikt nic nie ruszył, bierze jego układ z domu bez słowa i niczego mu nie nadpisuje', () => {
  const nasz = swiezy(), ich = bezOkna(swiezy(), 'przeglad'), m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(ich, 'przeglad'));
  assert.deepEqual(okna(m.st, 'projekt'), okna(ich, 'projekt'), 'także układ startowy po obu stronach: okna z domu, więc drugie urządzenie nie widzi zmiany');
  assert.equal(m.lost.length, 0);
});

test('NU2. zakładka zamknięta na komputerze nie wraca z nowej przeglądarki, a jego własne i ich kolejność stoją jak w domu', () => {
  const nasz = swiezy(), ich = swiezy();
  ich.spaces = ich.spaces.filter((s) => s.id !== 'statystyki').reverse();
  ich.spaces.push({ ...clone(u(ich, 'projekt')), id: 'moj', name: 'Mój pulpit', preset: null });
  assert.deepEqual(spotkanie(nasz, ich).st.spaces.map((s) => s.id), ich.spaces.map((s) => s.id));
});

test('NU3. coś przestawił jako gość, a w domu ma swój układ: stoi ten z domu, tamten jest zgłoszony do kopii', () => {
  const nasz = bezOkna(swiezy(), 'granie'), ich = bezOkna(swiezy(), 'przeglad');
  ruszony(ich, 'granie', (sp) => { sp.L.tree.r = 0.5; }); // on też ruszył „Granie”
  const m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'granie'), okna(ich, 'granie'));
  assert.deepEqual(m.lost.map((x) => [x.kind, x.side, x.k]), [['space', 'ours', 'granie']]);
  assert.deepEqual(Object.keys(JSON.parse(m.lost[0].v).L.wins).sort(), okna(nasz, 'granie'), 'w kopii leży dokładnie to, co miał');
});

test('NU4. to, co stoi w domu, nie ustępuje nigdy, także układ ze znakiem „nikt nie ruszył”: filtr i szukanie znaku nie zdejmują', () => {
  // trzecia druga linia, 24 XII: na komputerze tylko „Lab” w szukaniu Katastru, a gość na nowej przeglądarce zamknął okno i wygrywał bez kopii
  const nasz = bezOkna(swiezy(), 'przeglad'), ich = swiezy(), kat = Object.values(u(ich, 'przeglad').L.wins).find((w) => w.type === 'kataster'); kat.st = { kat: { q: 'Lab' } }; assert.ok(S.startowy(u(ich, 'przeglad')));
  const m = spotkanie(nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(ich, 'przeglad')); assert.equal(Object.values(u(m.st, 'przeglad').L.wins).find((w) => w.type === 'kataster').st.kat.q, 'Lab');
  assert.deepEqual(m.lost.map((x) => [x.side, x.k]), [['ours', 'przeglad']], 'układ gościa jest zgłoszony do kopii, więc „Wolę tamten” go stawia');
});

test('NU5. notatki i własne zakładki z tej przeglądarki nie giną przy pierwszym spotkaniu', () => {
  const nasz = swiezy(), ich = swiezy();
  nasz.notes = { n1: { text: 'z telefonu', upd: 5 } }; ich.notes = { n2: { text: 'z komputera', upd: 3 } };
  nasz.spaces.push({ ...clone(u(nasz, 'projekt')), id: 'telefon', name: 'Telefon', preset: null });
  const m = spotkanie(nasz, ich);
  assert.deepEqual(Object.keys(m.st.notes).sort(), ['n1', 'n2']);
  assert.ok(u(m.st, 'telefon'));
  assert.equal(m.lost.length, 0);
});

test('NU6. dwie karty, które się już znają, scalają się jak dotąd: ruszone po obu stronach zostaje w tej karcie, a druga idzie do kopii', () => {
  const baza = swiezy(), nasz = clone(baza), ich = clone(baza);
  bezOkna(nasz, 'przeglad'); u(ich, 'przeglad').L.tree.r = 0.3;
  const m = S.mergeStores(S.partsOf(baza), nasz, ich);
  assert.deepEqual(okna(m.st, 'przeglad'), okna(nasz, 'przeglad'));
  assert.deepEqual(m.lost.map((x) => [x.kind, x.side]), [['space', 'theirs']]);
});

test('NU7. „nikt nie ruszył” mówi znak od założenia, a nie sam kształt; to, co okna dopisują same, znaku nie zdejmuje', () => {
  const s = swiezy(); for (const sp of s.spaces) assert.ok(S.startowy(sp), sp.id);
  const zm = (f) => { const x = clone(u(s, 'sciana')); f(x, Object.values(x.L.wins).find((w) => w.type === 'sciana')); return S.startowy(x); };
  assert.equal(zm((x, w) => { w.st = { v: 2, size: 'a28', cards: { gra: { x: 1, y: 2 } }, notes: [], panele: { n: { w: 320, zw: true } } }; }), true, 'ściana sama ułożyła karty');
  assert.equal(zm((x) => { delete x.start; }), false, 'układ sprzed znaku jest jego');
  assert.equal(zm((x) => { x.L.tree.r = 0.61; }), false, 'zmiana ze starszej strony pod /dom/, która znaku nie zdejmuje');
  assert.equal(zm((x, w) => { w.st = { notes: [{ id: 'n1' }] }; }), false, 'jego notatka na ścianie');
  assert.equal(zm((x) => { x.purpose = 'do grania z bratem'; }), false);
  assert.equal(zm((x) => { x.name = 'Dom'; }), false);
});

test('NU9. układ startowy zamknięty na komputerze nie wraca z przeglądarki, w której gość go ruszył; jego wersja jest zgłoszona, więc „Wolę tamten” ją stawia', () => {
  const nasz = bezOkna(swiezy(), 'granie'), ich = swiezy(); ich.spaces = ich.spaces.filter((s) => s.id !== 'granie');
  const m = spotkanie(nasz, ich); assert.equal(u(m.st, 'granie'), undefined); assert.deepEqual(m.lost.map((x) => [x.side, x.k]), [['ours', 'granie']]);
  nasz.spaces.push({ ...clone(u(nasz, 'granie')), id: 'moj-kat', name: 'Mój kąt', preset: null }); assert.ok(u(spotkanie(nasz, ich).st, 'moj-kat'), 'jego własna zakładka wchodzi jak dotąd');
});

test('NU10. kopia przy pierwszym spotkaniu powstaje tylko wtedy, gdy coś stąd zginęłoby: nietknięta przeglądarka nie zajmuje miejsca w dziesięciu kopiach', () => {
  const nasz = swiezy(), ich = bezOkna(swiezy(), 'przeglad'); S.zapamietajUrodzenie(nasz);
  const po = (o) => spotkanie(o, ich).st;
  assert.equal(S.cosGinie(nasz, po(nasz)), false, 'nikt nic nie ruszył');
  const zFiltrem = clone(nasz); Object.values(u(zFiltrem, 'przeglad').L.wins).find((w) => w.type === 'kataster').st = { kat: { q: 'Gry' } }; assert.equal(S.cosGinie(zFiltrem, po(zFiltrem)), true, 'samo słowo w szukaniu');
  const zKolejnoscia = clone(nasz); zKolejnoscia.spaces.reverse(); assert.equal(S.cosGinie(zKolejnoscia, po(zKolejnoscia)), true, 'kolejność zakładek');
  assert.equal(S.cosGinie(ich, po(ich)), false, 'dom ma dokładnie to samo'); PAM.clear(); assert.equal(S.cosGinie(nasz, po(nasz)), true, 'przeglądarka sprzed tej zmiany nie wie, z czym się urodziła: kopia');
});

test('NU11. gdy kopii jest za dużo, pierwsze odchodzą te robione samoczynnie; zrobiona ręką i sprzed usunięcia na zawsze zostaje', () => {
  const k = (why, at, forgotten) => ({ id: why + at, why, at, data: forgotten ? { forgotten } : {} }), auto = Array.from({ length: 9 }, (_, i) => k('auto', 100 - i));
  const l = S.zostaja([k('z innej karty', 200), ...auto, k('przed usunięciem na zawsze', 20, [{ id: 'x' }]), k('ręczna', 10)]);
  assert.equal(l.length, 10); assert.deepEqual(l.slice(-2).map((x) => x.why), ['przed usunięciem na zawsze', 'ręczna']); assert.equal(l[0].why, 'z innej karty');
  const same = Array.from({ length: 12 }, (_, i) => k('ręczna', 50 - i)); assert.deepEqual(S.zostaja(same), same.slice(0, 10), 'gdy wszystkie są cenne, odchodzi najstarsza');
  assert.equal(S.zostaja([k('auto', 99), ...same])[0].why, 'auto', 'najnowsza zostaje zawsze');
});

test('NU8. druga linia, 23 XII: jego treść nigdy nie ustępuje po cichu, po żadnej stronie', () => {
  // komputer: tylko notatka na Ścianie; druga przeglądarka: gość ruszył okno w tej samej zakładce
  const karta = (st, tekst) => ruszony(st, 'sciana', (sp) => { Object.values(sp.L.wins).find((w) => w.type === 'sciana').st = { notes: [{ id: tekst, x: 0, y: 0, w: 9, h: 9 }] }; });
  const notatki = (st) => Object.values(u(st, 'sciana').L.wins).flatMap((w) => (w.st.notes || []).map((n) => n.id));
  const a = spotkanie(bezOkna(swiezy(), 'sciana'), karta(swiezy(), 'komputer'));
  assert.deepEqual(notatki(a.st), ['komputer']); assert.deepEqual(a.lost.map((x) => [x.side, x.k]), [['ours', 'sciana']]);
  // gość przypiął notatkę, a kształtu nie ruszył; w domu też jego ściana
  const b = spotkanie(karta(swiezy(), 'telefon'), karta(swiezy(), 'komputer'));
  assert.deepEqual(notatki(b.st), ['komputer']); assert.deepEqual(notatki({ spaces: [JSON.parse(b.lost[0].v)] }), ['telefon'], 'notatka gościa leży w tym, co idzie do kopii');
  // „Po co ten układ” na komputerze; gość zamknął okno w tej zakładce
  const c = spotkanie(bezOkna(swiezy(), 'projekt'), ruszony(swiezy(), 'projekt', (sp) => { sp.purpose = 'cel'; }));
  assert.equal(u(c.st, 'projekt').purpose, 'cel'); assert.equal(c.lost.length, 1);
  // stan w domu sprzed znaku: wszystko jest jego
  const stary = swiezy(); for (const sp of stary.spaces) delete sp.start;
  const d = spotkanie(bezOkna(swiezy(), 'przeglad'), stary);
  assert.deepEqual(okna(d.st, 'przeglad'), okna(stary, 'przeglad')); assert.deepEqual(d.lost.map((x) => x.k), ['przeglad']);
});

const dawny = (id) => { let i = 0; const L = S.zUkladu(S.DAWNE_UKLADY[id], () => 'd' + id + ++i); return { id, name: { granie: 'Granie', projekt: 'Projekt', start: 'Start' }[id], preset: id, purpose: '', start: 1, L }; };
const typy = (sp) => Object.values(sp.L.wins).map((w) => w.type).sort();
test('NU-U1. układ startowy sprzed 24 XII, którego nikt nie ruszył, staje się dzisiejszym i niesie ze sobą to, co pamiętały okna; dwa urządzenia dają to samo', () => {
  const stan = () => { const s = swiezy(); s.spaces = [...s.spaces.filter((x) => !['granie', 'projekt'].includes(x.id)), dawny('granie'), dawny('projekt'), dawny('start')]; const gra = Object.entries(u(s, 'granie').L.wins).find(([, w]) => w.type === 'gra'); gra[1].st = { wersja: 'abc' }; s.views = { [gra[0]]: { z: 2 } }; return s; };
  const wspolny = stan(), a = clone(wspolny), b = clone(wspolny); assert.equal(S.odnowStartowe(a), 3); S.odnowStartowe(b);
  assert.deepEqual([typy(u(a, 'granie')), typy(u(a, 'projekt')), typy(u(a, 'start'))], [['gra', 'spis', 'zagraj'], ['galezie', 'karta', 'rytm'], ['karta', 'przestrzen']]);
  assert.equal(JSON.stringify(a.spaces), JSON.stringify(b.spaces), 'te same nazwy okien, więc spotkanie dwóch urządzeń nie jest sporem');
  const [id, gra] = Object.entries(u(a, 'granie').L.wins).find(([, w]) => w.type === 'gra'); assert.deepEqual([gra.st, a.views[id]], [{ wersja: 'abc' }, { z: 2 }], 'gra pamięta wersję i przybliżenie');
  assert.equal(S.odnowStartowe(a), 0, 'drugi raz nic nie robi'); for (const x of ['granie', 'projekt', 'start']) assert.ok(S.startowy(u(a, x)), x + ' dalej ma znak startowego');
  assert.equal(S.mergeStores(S.partsOf(wspolny), a, b).lost.length, 0);
});
test('NU-U2. układ z jego ręką zostaje: bez znaku, z notatką, z przypiętym oknem, z oknem luzem albo o innym kształcie', () => {
  const ruchy = [(sp) => delete sp.start, (sp) => { sp.name = 'Mój start'; }, (sp) => { Object.values(sp.L.wins)[0].pin = 'gra'; }, (sp) => { sp.L.tree.r = 0.55; }, (sp) => { sp.L.floats.push({ id: 'z' }); sp.L.wins.z = { type: 'notatki', st: {} }; }, (sp) => { sp.purpose = 'do pracy'; }];
  for (const f of ruchy) { const s = swiezy(), sp = dawny('start'); f(sp); s.spaces.push(sp); const przed = JSON.stringify(sp); S.odnowStartowe(s); assert.equal(JSON.stringify(u(s, 'start')), przed, f.toString()); }
  // kształt bez miary: po tym twarz poznaje, że to dawny układ tylko trochę przesunięty, i pyta raz
  const sp = dawny('start'); sp.L.tree.r = 0.55; assert.equal(S.ksztaltUkladu(sp.L, false), S.wzorUkladu(S.DAWNE_UKLADY.start, false)); assert.notEqual(S.ksztaltUkladu(sp.L), S.wzorUkladu(S.DAWNE_UKLADY.start));
});
