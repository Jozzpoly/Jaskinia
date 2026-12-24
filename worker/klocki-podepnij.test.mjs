// jk.podepnij (worker/klocki-podepnij.mjs): gra, która już jest, trzyma swoje liczby po swojemu, a scena w Jaskini jest ich odbiciem.
// Stół (praca-zywa-stol.mjs) daje prawdziwą stronę Jaskini i prawdziwe wstawki; tu dochodzi kod podpięcia i klatki, które puszcza test.
// Suwaki ze strony gry sprawdza ręka w przeglądarce: proby/okna/podpieta-gra.mjs. Uruchomienie: node --test worker/klocki-podepnij.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { jaskinia, chwila } from './praca-zywa-stol.mjs';
import { SKRYPT_PODEPNIJ, plikJk, maPodepnij, DOM_JASKINI } from './klocki-podepnij.mjs';
import { SKRYPT_OKNA, zKlockami } from './klocki-goscia.mjs';

const OPIS = "{ skok: { nazwa: 'Skok', od: 0, do: 40 }, 'cialo.masa': { nazwa: 'Masa' }, biega: { nazwa: 'Biega' } }";
// gra: obiekt ze swoimi liczbami i czymś, co zmienia sama; `podepnij` to jedyna linijka mostu
async function gra(kodGry, podepnij, { st } = {}) {
  const J = jaskinia(), w = J.okno('a', '', st), klatki = []; w.requestAnimationFrame = (f) => { klatki.push(f); }; w.document.title = 'Gra próbna — laboratorium'; w.document.body = {}; w.document.hidden = false; w.setInterval = () => 0;
  vm.runInContext(SKRYPT_PODEPNIJ, w); vm.runInContext(kodGry, w); w.wynik = vm.runInContext(podepnij, w);
  const daj = (m) => J.LIVE.get('a').daj({ jaskinia: 1, ...m }), klatka = async (ile = 1) => { for (let i = 0; i < ile; i++) { klatki.splice(0).forEach((f) => f()); } await J.spokoj(); };
  return { J, w, daj, klatka, wstan: async () => { daj({ type: 'hi', v: 2 }); w.p = await w.wynik; await J.spokoj(); return w.p; }, p: () => [...J.ZYWE.values()][0], obiekt: () => JSON.parse(vm.runInContext('JSON.stringify(gra)', w)) };
}
const GRA = "var gra = { skok: 7, cialo: { masa: 80 }, biega: false, pozycja: [0, 1, 2] };";

test('PP1. bez hi z Jaskini gra stoi sama i nic nie wysyła; po hi scena ma jej liczby, nazwy i zakresy', async () => {
  const G = await gra(GRA, `jk.podepnij(() => gra, { nazwa: 'Postać', opis: ${OPIS} })`); await G.klatka(3); assert.equal(G.J.ZYWE.size, 0, 'cisza, dopóki Jaskinia się nie odezwie');
  await G.wstan(); assert.deepEqual(JSON.parse(JSON.stringify(G.p().d.stan)), { skok: 7, cialo: { masa: 80 }, biega: false }, 'pozycja nie jest nastawą'); assert.equal(G.p().opis.skok.nazwa, 'Skok'); assert.equal(G.w.p.nazwa, 'Postać');
});

test('PP2. zmiana w scenie jest w grze od razu, a gra dowiaduje się, które liczby przeliczyć', async () => {
  const G = await gra(GRA + 'var ruszone = [];', `jk.podepnij(() => gra, { opis: ${OPIS}, poZmianie: (k) => ruszone.push(...k) })`); await G.wstan();
  G.w.zdarzenie('pointerdown'); G.w.p.zmien('Masa', (s) => { s.cialo.masa = 95; }); G.w.zdarzenie('pointerup'); await G.J.spokoj();
  assert.equal(G.obiekt().cialo.masa, 95); assert.deepEqual(vm.runInContext('[...ruszone]', G.w).join(), 'cialo.masa');
  await G.w.p.cofnij(); await G.J.spokoj(); assert.equal(G.obiekt().cialo.masa, 80, 'cofnięcie też wchodzi do gry');
});

test('PP3. „od nowa” z nowym obiektem: nowa postać dostaje jego nastawy, nie początkowe', async () => {
  const G = await gra(GRA, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); G.w.zdarzenie('pointerdown'); G.w.p.zmien((s) => { s.skok = 20; }); G.w.zdarzenie('pointerup'); await G.klatka(2);
  vm.runInContext('gra = { skok: 7, cialo: { masa: 80 }, biega: false };', G.w); await G.klatka(2); assert.equal(G.obiekt().skok, 20); assert.equal(G.w.p.stan.skok, 20);
});

test('PP4. „od nowa” w tym samym obiekcie, z klawisza: nastawy wracają do gry, scena nie traci ich po cichu', async () => {
  const G = await gra(GRA, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); G.w.zdarzenie('pointerdown'); G.w.p.zmien((s) => { s.skok = 20; s.biega = true; }); G.w.zdarzenie('pointerup'); await G.klatka(2); await G.J.minelo(5000);
  G.w.zdarzenie('keydown', { key: 'r', code: 'KeyR' }); vm.runInContext('gra.skok = 7; gra.biega = false;', G.w); await G.klatka(14); assert.equal(G.obiekt().skok, 20); assert.equal(G.obiekt().biega, true); assert.equal(G.w.p.stan.skok, 20);
});

test('PP5. kliknięcie w panel samej gry jest krokiem z nazwą i daje się cofnąć także w grze', async () => {
  const G = await gra(GRA, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await G.J.minelo(5000);
  G.w.zdarzenie('pointerdown'); G.w.zdarzenie('pointerup'); vm.runInContext('gra.skok = 9;', G.w); await G.klatka(14); assert.equal(G.w.p.stan.skok, 9);
  const k = await G.w.p.kroki(); await G.J.spokoj(); assert.match(JSON.stringify(k), /Skok/); await G.w.p.cofnij(); await G.J.spokoj(); await G.klatka(14); assert.equal(G.obiekt().skok, 7);
});

test('PP6. co gra zmienia bez przerwy, nie jest nastawą: schodzi ze sceny, a reszta zostaje', async () => {
  const G = await gra('var gra = { skok: 7, licznik: 0 };', 'jk.podepnij(() => gra)'); await G.wstan(); assert.ok('licznik' in G.w.p.stan);
  for (let i = 0; i < 8; i++) { vm.runInContext('gra.licznik += 3;', G.w); await G.klatka(12); } await G.J.minelo(100); await G.klatka(12);
  assert.ok(!('licznik' in G.w.p.stan), JSON.stringify(G.w.p.stan)); assert.equal(G.w.p.stan.skok, 7); assert.equal((await G.w.p.kroki()).filter?.((x) => /licznik/i.test(JSON.stringify(x))).length || 0, 0, 'bez śmieci w krokach');
});

test('PP7. postaci jeszcze nie ma: podpięcie czeka i łapie ją, gdy powstanie; pole, którego nie ma, jest nazwane', async () => {
  const G = await gra('let postac;', `jk.podepnij(() => { if (!postac) throw new Error('nie teraz'); return postac; }, { opis: { skok: { nazwa: 'Skok' }, skokk: { nazwa: 'Literówka' } } })`);
  G.daj({ type: 'hi', v: 2 }); await chwila(3); assert.equal(G.J.ZYWE.size, 0); vm.runInContext('postac = { skok: 3 };', G.w); await new Promise((r) => setTimeout(r, 260)); G.w.p = await G.w.wynik; await G.J.spokoj();
  assert.deepEqual(JSON.parse(JSON.stringify(G.w.p.stan)), { skok: 3 }); assert.match(G.w.bledy.join(' '), /skokk/);
});

test('PP8. gra zamrożona na jakiejś liczbie mówi o tym i nie udaje, że ją przyjęła', async () => {
  const G = await gra("var gra = Object.freeze({ skok: 7 });", "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' } } })"); await G.wstan(); G.w.zdarzenie('pointerdown'); G.w.p.zmien((s) => { s.skok = 12; }); G.w.zdarzenie('pointerup'); await G.J.spokoj(); await new Promise((r) => setTimeout(r, 15)); await G.J.spokoj();
  assert.equal(G.w.p.stan.skok, 7, 'suwak wraca do prawdy'); assert.match(G.w.bledy.join(' '), /nie przyjmuje zmian/);
});

test('PP9. dom dokłada podpięcie tylko do gry, która o nie prosi, razem ze słowami okna i pracy', () => {
  const z = zKlockami('<!doctype html><head></head><body><script>window.jk?.podepnij()</script>'), bez = zKlockami('<!doctype html><head></head><body><script>jk.praca({})</script>');
  for (const id of ['jaskinia-okno', 'jaskinia-praca', 'jaskinia-podepnij']) assert.ok(z.includes(`id="${id}"`), id); assert.ok(!bez.includes('jaskinia-podepnij')); assert.ok(maPodepnij('jk.podepnij(x)') && !maPodepnij('jk.praca({})'));
});

test('PP13. dwa podpięcia na jednej stronie to jedna scena: drugie stoi w niej jako grupa ze swoją nazwą, a zmiany trafiają do właściwego obiektu', async () => {
  const G = await gra("var gra = { spd: 5 }, potwory = { szczur: { spd: 2 } };", `(() => { const a = jk.podepnij(() => gra, { nazwa: 'Postać', format: 'postac/1', opis: { spd: { nazwa: 'Chód' } } }), b = jk.podepnij(() => potwory, { nazwa: 'Potwory z łąki', format: 'potwory/1', opis: { 'szczur.spd': { nazwa: 'Szczur' } } }); return Promise.all([a, b]).then((l) => l[0]); })()`); await G.wstan(); await G.klatka(2);
  assert.equal(G.J.ZYWE.size, 1); assert.deepEqual(JSON.parse(JSON.stringify(G.w.p.stan)), { spd: 5, potwory_z_laki: { szczur: { spd: 2 } } }); const o = G.p().opis; assert.equal(o.potwory_z_laki.nazwa, 'Potwory z łąki'); assert.equal(o['potwory_z_laki.szczur.spd'].nazwa, 'Szczur'); assert.equal(G.w.p.nazwa, 'Postać');
  G.w.zdarzenie('pointerdown'); G.w.p.zmien((s) => { s.potwory_z_laki.szczur.spd = 9; }); G.w.zdarzenie('pointerup'); await G.J.spokoj(); assert.equal(vm.runInContext('potwory.szczur.spd', G.w), 9); assert.equal(G.obiekt().spd, 5); assert.deepEqual(G.w.bledy, []);
});

// Cztery miejsca, które Fable wskazał z czytania kodu (24 XII): nastawa wracała albo znikała, a do kroków szły śmieci
const POSTAC = "var gra = { skok: 7, cialo: { masa: 80 }, biega: false, x: 0, zycie: 100 };", KLIK = (G, kod) => { G.w.zdarzenie('pointerdown'); G.w.zdarzenie('pointerup'); if (kod) vm.runInContext(kod, G.w); }, ustaw = async (G, f) => { G.w.zdarzenie('pointerdown'); G.w.p.zmien(f); G.w.zdarzenie('pointerup'); await G.klatka(2); await G.J.minelo(5000); };
test('PP14. „od nowa” po kliknięciu guzika w grze, w tym samym obiekcie: wraca też miejsce postaci, więc to nowy bieg, a nie jego krok', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await ustaw(G, (s) => { s.skok = 20; }); vm.runInContext('gra.x = 41;', G.w); await G.klatka(24);
  KLIK(G, 'gra.skok = 7; gra.x = 0;'); await G.klatka(24); assert.equal(G.obiekt().skok, 20); assert.equal(G.w.p.stan.skok, 20);
});
test('PP15. klawisz gry, który wraca jedną liczbą do początku, dalej działa: jego ręka jest ważniejsza od nastawy ze sceny', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await ustaw(G, (s) => { s.biega = true; }); vm.runInContext('gra.x = 41;', G.w); await G.klatka(24);
  G.w.zdarzenie('keydown', { key: 'b', code: 'KeyB' }); vm.runInContext('gra.biega = false;', G.w); await G.klatka(24); assert.equal(G.obiekt().biega, false); assert.equal(G.w.p.stan.biega, false); await G.w.p.cofnij(); await G.J.spokoj(); assert.equal(G.obiekt().biega, true, 'i jest krokiem');
});
test('PP16. guzik „Domyślne” w panelu gry zostawia domyślne; Ctrl+Z oddaje jego nastawy jednym krokiem', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await ustaw(G, (s) => { s.skok = 20; s.cialo.masa = 120; }); vm.runInContext('gra.x = 41;', G.w); await G.klatka(24);
  KLIK(G, 'gra.skok = 7; gra.cialo.masa = 80;'); await G.klatka(24); assert.equal(G.obiekt().skok, 7); assert.equal(G.w.p.stan.cialo.masa, 80); await G.w.p.cofnij(); await G.J.spokoj(); assert.deepEqual([G.obiekt().skok, G.obiekt().cialo.masa], [20, 120]);
});
test('PP17. życie, które spada, gdy gracz trzyma klawisze: żaden cios nie jest krokiem, a bez opisu pole schodzi ze sceny po trzecim', async () => {
  const G = await gra(POSTAC, 'jk.podepnij(() => gra)'); await G.wstan(); assert.ok('zycie' in G.w.p.stan); const ile = async () => { const k = await G.w.p.kroki(); await G.J.spokoj(); return JSON.stringify(k); }, k0 = await ile();
  for (let i = 0; i < 4; i++) { G.w.zdarzenie('keydown', { key: 'w', code: 'KeyW', repeat: i > 0 }); await G.klatka(3); await G.J.minelo(1500); G.w.zdarzenie('keydown', { key: 'w', code: 'KeyW', repeat: true }); vm.runInContext('gra.zycie -= 10;', G.w); await G.klatka(12); }
  assert.equal(await ile(), k0, 'bez śmieci w krokach'); assert.ok(!('zycie' in G.w.p.stan), JSON.stringify(G.w.p.stan)); assert.equal(G.obiekt().zycie, 60, 'gra ma swoje'); assert.equal(G.w.p.stan.skok, 7);
});
test('PP18. () => ({ postac, swiat }): dwa obiekty, składane przy każdym pytaniu, a zmiana z gry i nowa postać działają jak przy jednym', async () => {
  const G = await gra("var gra = { skok: 7, x: 0 }, swiat = { g: 9.8 };", "jk.podepnij(() => ({ postac: gra, swiat }), { opis: { 'postac.skok': { nazwa: 'Skok' }, 'swiat.g': { nazwa: 'Grawitacja' } } })"); await G.wstan(); await ustaw(G, (s) => { s.swiat.g = 3; }); assert.equal(vm.runInContext('swiat.g', G.w), 3);
  KLIK(G, 'gra.skok = 12;'); await G.klatka(24); assert.equal(G.w.p.stan.postac.skok, 12, 'zmiana z gry dochodzi do sceny'); assert.equal(G.obiekt().skok, 12); vm.runInContext('gra = { skok: 7, x: 0 };', G.w); await G.klatka(3); assert.equal(G.obiekt().skok, 12, 'nowa postać ma jego skok');
});
test('PP19. suwak, który gra narysowała sama (nie na płótnie): całe przeciągnięcie to jeden krok po puszczeniu, a pole zostaje nastawą', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await G.J.minelo(5000); const ile = async () => { const k = await G.w.p.kroki(); await G.J.spokoj(); return JSON.stringify(k); }, k0 = await ile();
  G.w.zdarzenie('pointerdown', { target: { tagName: 'DIV' } }); for (let i = 1; i <= 10; i++) { vm.runInContext('gra.skok += 1;', G.w); await G.klatka(12); await G.J.minelo(150); } G.w.zdarzenie('pointerup', { target: { tagName: 'DIV' } }); await G.klatka(14); assert.equal(G.w.p.stan.skok, 17); assert.notEqual(await ile(), k0); await G.w.p.cofnij(); await G.J.spokoj(); assert.equal(G.obiekt().skok, 7, 'jedno Ctrl+Z oddaje wartość sprzed przeciągnięcia'); assert.deepEqual(G.w.bledy, []);
});

// plik dla gry pod własnym adresem: co wychodzi z niej, dokąd i kiedy
function strona({ nad = null, sama = false, dokument = {} } = {}) {
  const wyslane = [], parent = { postMessage: (m, dokad) => wyslane.push([dokad, m]) }, slucha = {}, w = { document: { currentScript: null, readyState: 'interactive', addEventListener() {}, title: 'Gra', ...dokument }, location: { ancestorOrigins: nad ? [nad] : undefined }, URL, setTimeout, clearTimeout, structuredClone, addEventListener: (n, f) => (slucha[n] ||= []).push(f), getSelection: () => null };
  w.window = w; w.parent = sama ? w : parent; vm.createContext(w); vm.runInContext(plikJk(SKRYPT_OKNA), w); return { w, wyslane, daj: (origin, data) => (slucha.message || []).forEach((f) => f({ source: parent, origin, data })) };
}
test('PP10. poza Jaskinią plik milczy: gra sama i gra w cudzej ramce mają tylko podepnij, które nic nie robi', async () => {
  for (const o of [{ sama: true }, { nad: 'https://obca.example' }]) { const s = strona(o); assert.deepEqual(Object.keys(s.w.jk).sort(), ['podepnij', 'poza']); assert.equal(await s.w.jk.podepnij({}), null); assert.equal(s.wyslane.length, 0); }
});
test('PP11. w Jaskini słowa idą tylko pod jej adres i tylko stamtąd są słuchane; dom próbny i podgląd też są Jaskinią', async () => {
  for (const [nad, dokad] of [[DOM_JASKINI, DOM_JASKINI], ['http://127.0.0.1:8962', 'http://127.0.0.1:8962'], ['https://abc123-jaskinia.jozzpoly.workers.dev', 'https://abc123-jaskinia.jozzpoly.workers.dev'], [null, DOM_JASKINI]]) {
    const s = strona({ nad }); assert.equal(typeof s.w.jk.praca, 'function'); s.w.jk.mow('state', { text: 'x' }); assert.deepEqual(s.wyslane.map((x) => x[0]), [dokad]);
    let slyszal = 0; s.w.jk.na('look', () => { slyszal++; }); s.daj('https://obca.example', { jaskinia: 1, type: 'look' }); assert.equal(slyszal, 0); s.daj(dokad, { jaskinia: 1, type: 'look' }); assert.equal(slyszal, 1);
  }
});
test('PP12. wczytany po stronie prosi o powitanie jeszcze raz, a wczytany przed nią czeka na nie w ciszy', () => {
  const po = strona({ nad: DOM_JASKINI, dokument: { readyState: 'complete' } }); assert.deepEqual(po.wyslane.map(([, m]) => [m.type, m.czekam]), [['hello', true]]); assert.equal(strona({ nad: DOM_JASKINI }).wyslane.length, 0);
});
