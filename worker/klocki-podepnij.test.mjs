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
  const daj = (m) => J.LIVE.get('a').daj({ jaskinia: 1, ...m }), klatka = async (ile = 1) => { for (let i = 0; i < ile; i++) { klatki.splice(0).forEach((f) => f()); await new Promise((ok) => setTimeout(ok, 0)); } await J.spokoj(); }; // jak w przeglądarce: między klatkami mija pętla zdarzeń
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
  await nacisnij(G, 'klik', 'gra.skok = 9;'); await G.klatka(14); assert.equal(G.w.p.stan.skok, 9);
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

// „Od nowa” i ręka gracza. Najpierw cztery miejsca, które Fable wskazał z czytania kodu, potem jego pomiar ręką na scalonej wersji (24 XII): skok 7, suwak Jaskini na 29, „od nowa” w tym
// samym obiekcie i nastawa ginęła, bo gra biegnie już od chwili, gdy Jaskinia się z nią wita. Gra tutaj żyje: x i y rosną co klatkę, jak w prawdziwej
const POSTAC = "var gra = { skok: 7, cialo: { masa: 80 }, biega: false, x: 3, y: 1, tarcza: 100 };", ustaw = async (G, f) => { G.w.zdarzenie('pointerdown'); G.w.p.zmien(f); G.w.zdarzenie('pointerup'); await G.klatka(2); }, kroki = async (G) => { const k = await G.w.p.kroki(); await G.J.spokoj(); return JSON.stringify(k); };
const biegnij = async (G, ile = 24, kod = 'gra.x += 0.1; gra.y += 0.04;') => { for (let i = 0; i < ile; i++) { if (kod) vm.runInContext(kod, G.w); await G.J.minelo(16); await G.klatka(); } }; // tyle klatek jazdy
const nacisnij = async (G, jak, kod) => { if (jak === 'klik') { G.w.zdarzenie('pointerdown', { target: { tagName: 'CANVAS' } }); G.w.zdarzenie('pointerup', { target: { tagName: 'CANVAS' } }, () => vm.runInContext(kod, G.w)); } else G.w.zdarzenie('keydown', { key: jak, code: 'Key' + jak.toUpperCase() }, () => vm.runInContext(kod, G.w)); };
for (const jak of ['klik', 'r']) for (const [co, gra0, podepnij, odNowa, bieg] of [
  ['obiekt z miejscem, które rośnie i wraca', POSTAC, '() => gra', 'gra.skok = 7; gra.x = 0; gra.y = 0;', undefined],
  ['obiekt samych nastaw', 'var gra = { skok: 7 };', '() => gra', 'gra.skok = 7;', ''],
  ['nastawy w innym obiekcie niż stan', 'var gra = { skok: 7 }, stan = { y: 1 };', '() => gra', 'gra.skok = 7; stan.y = 0;', 'stan.y += 0.1;'],
]) test(`PP14. „od nowa” (${jak === 'klik' ? 'guzik' : 'klawisz'}), ${co}: jego nastawa zostaje i nie ma z tego kroku`, async () => {
  const G = await gra(gra0, `jk.podepnij(${podepnij}, { opis: { skok: { nazwa: 'Skok', od: 0, do: 40 } } })`); await G.wstan(); await biegnij(G, 30, bieg); await ustaw(G, (s) => { s.skok = 29; }); await biegnij(G, 70, bieg); const k0 = await kroki(G);
  await nacisnij(G, jak, odNowa); await biegnij(G, 40, bieg); assert.equal(G.obiekt().skok, 29); assert.equal(G.w.p.stan.skok, 29); assert.equal(await kroki(G), k0); await nacisnij(G, jak, odNowa); await biegnij(G, 40, bieg); assert.equal(G.obiekt().skok, 29, 'i drugi raz pod rząd');
});
test('PP21. obiekt samych nastaw, w którym nic nie biegnie: „Retry” i R to nowy bieg, a „Domyślne”, zestaw i Q to jego ręka', async () => {
  const guzik = (slowa) => ({ tagName: 'BUTTON', closest: () => ({ textContent: slowa, title: '', getAttribute: () => null }) }), O = "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok', od: 0, do: 40 } } })";
  for (const [co, ma] of [['RETRY CONTRACT', 29], ['Od nowa', 29], ['Domyślne', 7], ['Reset nastaw', 7], ['Zwykły', 7], ['klawisz r', 29], ['klawisz q', 7]]) {
    const G = await gra('var gra = { skok: 7 };', O); await G.wstan(); await biegnij(G, 14, ''); await ustaw(G, (s) => { s.skok = 29; }); await biegnij(G, 14, ''); const wtedy = () => vm.runInContext('gra.skok = 7;', G.w);
    if (co.startsWith('klawisz')) G.w.zdarzenie('keydown', { key: co.at(-1), code: 'Key' + co.at(-1).toUpperCase() }, wtedy); else { G.w.zdarzenie('pointerdown', { target: guzik(co) }); G.w.zdarzenie('pointerup', { target: guzik(co) }, wtedy); } await biegnij(G, 14, ''); assert.equal(G.obiekt().skok, ma, co); assert.equal(G.w.p.stan.skok, ma, co);
  }
});
test('PP15. klawisz gry, który wraca jedną liczbą do początku, gdy postać biegnie dalej: jego ręka jest ważniejsza od nastawy ze sceny, i jest krokiem', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await biegnij(G); await ustaw(G, (s) => { s.skok = 29; s.biega = true; }); await biegnij(G, 70);
  await nacisnij(G, 'b', 'gra.biega = false;'); await biegnij(G); assert.equal(G.obiekt().biega, false); assert.equal(G.w.p.stan.biega, false); await nacisnij(G, 'k', 'gra.skok = 7;'); await biegnij(G); assert.equal(G.obiekt().skok, 7); await G.w.p.cofnij(); await G.J.spokoj(); assert.equal(G.obiekt().skok, 29, 'i jest krokiem');
});
test('PP16. guzik „Domyślne” w panelu gry zostawia domyślne, gdy postać biegnie dalej; Ctrl+Z oddaje jego nastawy jednym krokiem', async () => {
  const G = await gra(POSTAC, `jk.podepnij(() => gra, { opis: ${OPIS} })`); await G.wstan(); await biegnij(G); await ustaw(G, (s) => { s.skok = 20; s.cialo.masa = 120; }); await biegnij(G, 40);
  await nacisnij(G, 'klik', 'gra.skok = 7; gra.cialo.masa = 80;'); await biegnij(G); assert.equal(G.obiekt().skok, 7); assert.equal(G.w.p.stan.cialo.masa, 80); await G.w.p.cofnij(); await G.J.spokoj(); assert.deepEqual([G.obiekt().skok, G.obiekt().cialo.masa], [20, 120]);
});
test('PP17. tarcza spada, gdy gracz stuka w klawisze: żaden cios nie jest krokiem, a bez opisu pole schodzi ze sceny; miejsca i życia w ogóle tam nie ma', async () => {
  const G = await gra(POSTAC.replace('tarcza: 100', 'tarcza: 100, hp: 5, naZiemi: true'), 'jk.podepnij(() => gra)'); await G.wstan(); assert.ok('tarcza' in G.w.p.stan); assert.ok(!('x' in G.w.p.stan) && !('hp' in G.w.p.stan) && !('naZiemi' in G.w.p.stan), JSON.stringify(G.w.p.stan)); const k0 = await kroki(G);
  for (let i = 0; i < 4; i++) { await nacisnij(G, 'w', ''); await biegnij(G, 14); vm.runInContext('gra.tarcza -= 10;', G.w); await biegnij(G, 6); }
  assert.equal(await kroki(G), k0, 'bez śmieci w krokach'); assert.ok(!('tarcza' in G.w.p.stan), JSON.stringify(G.w.p.stan)); assert.equal(G.obiekt().tarcza, 60, 'gra ma swoje'); assert.equal(G.w.p.stan.skok, 7);
});
test('PP20. dwadzieścia dwa naciśnięcia własnego klawisza gry, 29 do 7: suwak zostaje, a ostatnie nie odbija się do nastawy; tak samo w obiekcie samych nastaw', async () => {
  for (const [g, bieg] of [[POSTAC, undefined], ['var gra = { skok: 7 };', '']]) { const G = await gra(g, "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok', od: 0, do: 40 } } })"); await G.wstan(); await biegnij(G, 20, bieg); await ustaw(G, (s) => { s.skok = 29; }); await biegnij(G, 20, bieg);
    for (let i = 0; i < 22; i++) { await nacisnij(G, 'j', 'gra.skok -= 1;'); await biegnij(G, 9, bieg); } assert.equal(G.obiekt().skok, 7); assert.equal(G.w.p.stan.skok, 7, JSON.stringify(G.w.p.stan)); }
});
test('PP18. () => ({ postac, swiat }): dwa obiekty, składane przy każdym pytaniu, a zmiana z gry i nowa postać działają jak przy jednym', async () => {
  const G = await gra("var gra = { skok: 7, x: 0 }, swiat = { g: 9.8 };", "jk.podepnij(() => ({ postac: gra, swiat }), { opis: { 'postac.skok': { nazwa: 'Skok' }, 'swiat.g': { nazwa: 'Grawitacja' } } })"); await G.wstan(); await ustaw(G, (s) => { s.swiat.g = 3; }); assert.equal(vm.runInContext('swiat.g', G.w), 3);
  await nacisnij(G, 'klik', 'gra.skok = 12;'); await G.klatka(24); assert.equal(G.w.p.stan.postac.skok, 12, 'zmiana z gry dochodzi do sceny'); assert.equal(G.obiekt().skok, 12); vm.runInContext('gra = { skok: 7, x: 0 };', G.w); await G.klatka(3); assert.equal(G.obiekt().skok, 12, 'nowa postać ma jego skok');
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
// Jozz, 25 XII 2026, Coopege: „są suwaki, ale gra nie reaguje na zmiany”. Ustawił prędkość na ekranie klas, a wybór klasy wpisał swoją
test('PP21. wybór klasy nie kasuje tego, co ustawił suwakiem; resztę bierze od klasy, R wraca do jej liczb z jego nastawami, a zestaw liczb w grze dalej wygrywa z suwakiem', async () => {
  const KLASA = "Object.assign(gra, { szybkosc: 130, sila: 15, krytyk: 0.1, hp: 180, mhp: 180, mp: 30, mmp: 30, zasieg: 48, x: 0, y: 0, czas: 0, klasa: 'Wojownik' })", G = await gra("var gra = { szybkosc: 140, sila: 8, krytyk: 0.05, hp: 80, mhp: 80, mp: 50, mmp: 50, zasieg: 32, x: 0, y: 0, czas: 0, klasa: '' }; (function k() { if (gra.klasa) { gra.x += 4; gra.y += 3; gra.czas += 1; } requestAnimationFrame(k); })();", "jk.podepnij(() => gra, { opis: { szybkosc: { nazwa: 'Prędkość' }, sila: { nazwa: 'Siła' }, krytyk: { nazwa: 'Krytyk' } } })"); await G.wstan();
  const suwak = async (k, v) => { G.w.zdarzenie('pointerdown'); G.w.p.zmien(k, (s) => { s[k] = v; }); G.w.zdarzenie('pointerup'); await G.klatka(14); }, plotno = { target: { tagName: 'CANVAS', closest: () => null } }, klik = async (kod) => { G.w.zdarzenie('pointerdown', plotno); G.w.zdarzenie('pointerup', plotno, () => vm.runInContext(kod, G.w)); await G.klatka(14); }, sc = () => ({ ...G.w.p.stan });
  await suwak('szybkosc', 382); assert.equal(G.obiekt().szybkosc, 382); await klik(KLASA);
  assert.deepEqual([G.obiekt().szybkosc, G.obiekt().sila, G.obiekt().krytyk, G.obiekt().hp], [382, 15, 0.1, 180], 'jego prędkość, siła i życie wojownika'); assert.deepEqual(sc(), { szybkosc: 382, sila: 15, krytyk: 0.1 });
  await suwak('sila', 40); await G.klatka(48); await klik(KLASA); assert.deepEqual([G.obiekt().szybkosc, G.obiekt().sila, G.obiekt().krytyk], [382, 40, 0.1], 'jeszcze raz ta sama klasa: obie nastawy stoją'); assert.deepEqual(sc(), { szybkosc: 382, sila: 40, krytyk: 0.1 });
  await G.klatka(48); await klik('Object.assign(gra, { szybkosc: 200, sila: 20 })'); assert.deepEqual([G.obiekt().szybkosc, G.obiekt().sila, sc().szybkosc], [200, 20, 200], 'zestaw liczb wybrany w grze: reszta obiektu ani drgnęła, więc to jego wybór'); assert.deepEqual(G.w.bledy, []);
});

test('PP22. panel wie, od czego gra zaczyna: każda liczba niesie swój początek, a po wyborze klasy początkiem są liczby tej klasy; opis autora ma pierwszeństwo', async () => {
  const G = await gra("var gra = { skok: 7, masa: 80, x: 0, y: 0, t: 0, hp: 0 };", "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok', od: 0, do: 40 }, masa: { nazwa: 'Masa', domyslna: 75 } } })"); await G.wstan(); assert.deepEqual([G.p().opis.skok.domyslna, G.p().opis.masa.domyslna], [7, 75]);
  G.w.p.zmien('Skok', (s) => { s.skok = 20; }); await G.J.spokoj(); assert.equal(G.p().opis.skok.domyslna, 7, 'zmiana ręki nie przesuwa początku');
  await G.klatka(14); G.w.zdarzenie('keydown', { key: '1' }); vm.runInContext('Object.assign(gra, { skok: 9, masa: 120, x: 50, y: 60, t: 1, hp: 200 })', G.w); await new Promise((ok) => setTimeout(ok, 5)); await G.klatka(16); assert.equal(G.p().d.stan.skok, 20, 'jego skok zostaje'); assert.equal(G.p().opis.skok.domyslna, 9, 'a „wróć do początku” oddaje skok tej klasy');
});

const CZEKA = "zaWczesnie: () => stan !== 'gra' && 'Najpierw wybierz postać.'", czekaNa = (G) => G.J.S.zywaCzekaNa(G.p());
test('PP23. gra mówi panelowi, na co jeszcze czeka, i przestaje, gdy ma na kim pokazać zmianę; zamknięta gra na nic nie czeka', async () => {
  const G = await gra("var stan = 'wybor', gra = { skok: 7 };", `jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' } }, ${CZEKA} })`); await G.wstan(); assert.equal(czekaNa(G), 'Najpierw wybierz postać.');
  vm.runInContext("stan = 'gra'", G.w); await G.klatka(14); assert.equal(czekaNa(G), null); vm.runInContext("stan = 'wybor'", G.w); await G.klatka(14); assert.equal(czekaNa(G), 'Najpierw wybierz postać.'); const p = G.p(); G.w.zamknij(); assert.equal(G.J.S.zywaCzekaNa(p), null, 'okna nie ma, więc i zdania nie ma');
});

test('PP24. dwa okna na jedną grę: zdanie stoi tylko wtedy, gdy czekają oba, a po zamknięciu jednego mówi to drugie; dwa podpięcia na stronie nie kasują sobie zdań', async () => {
  const J = jaskinia(), okno = async (id, stan, st) => { const w = J.okno(id, '', st), kl = []; w.requestAnimationFrame = (f) => { kl.push(f); }; w.document.title = 'Gra'; w.document.body = {}; w.document.hidden = false; w.setInterval = () => 0; vm.runInContext(SKRYPT_PODEPNIJ, w); vm.runInContext(`var stan = '${stan}', gra = { skok: 7 };`, w); const x = vm.runInContext(`jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' } }, ${CZEKA} })`, w); J.LIVE.get(id).daj({ jaskinia: 1, type: 'hi', v: 2 }); w.p = await x; await J.spokoj(); w.klatka = async (n) => { for (let i = 0; i < n; i++) { kl.splice(0).forEach((f) => f()); await new Promise((ok) => setTimeout(ok, 0)); } await J.spokoj(); }; return w; };
  const A = await okno('a', 'gra'), B = await okno('b', 'wybor', { ...J.L.wins.a.st }), p = [...J.ZYWE.values()][0]; assert.equal(J.ZYWE.size, 1); assert.equal(J.S.zywaCzekaNa(p), null, 'w A gra biegnie, więc jest na kim pokazać zmianę');
  vm.runInContext("stan = 'wybor'", A); await A.klatka(14); assert.equal(J.S.zywaCzekaNa(p), 'Najpierw wybierz postać.'); vm.runInContext("stan = 'gra'", A); await A.klatka(14); assert.equal(J.S.zywaCzekaNa(p), null); A.zamknij(); assert.equal(J.S.zywaCzekaNa(p), 'Najpierw wybierz postać.', 'zostało samo B'); B.zamknij(); assert.equal(J.S.zywaCzekaNa(p), null);
  const G = await gra("var postac = null, mapa = null, gra = { skok: 7 }, swiat = { rosa: 3 };", "(jk.podepnij(() => swiat, { nazwa: 'Świat', opis: { rosa: { nazwa: 'Rosa' } }, zaWczesnie: () => !mapa && 'Mapa się wczytuje.' }), jk.podepnij(() => gra, { nazwa: 'Postać', opis: { skok: { nazwa: 'Skok' } }, zaWczesnie: () => !postac && 'Najpierw wybierz postać.' }))"); await G.wstan(); await G.klatka(14); assert.equal(czekaNa(G), 'Mapa się wczytuje.');
  vm.runInContext('mapa = 1', G.w); await G.klatka(14); assert.equal(czekaNa(G), 'Najpierw wybierz postać.', 'mapa gotowa, a postaci dalej nie ma'); vm.runInContext('postac = 1', G.w); await G.klatka(14); assert.equal(czekaNa(G), null);
});

test('PP25. klasa, która wczytuje się chwilę po kliknięciu, też przesuwa początek: „Wróć do” oddaje jej liczby, a nie te sprzed wyboru; liczba, którą on ustawił, trzyma swój początek', async () => {
  const G = await gra("var gra = { skok: 7, masa: 80, x: 0, y: 0, t: 0, hp: 0 };", "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' }, masa: { nazwa: 'Masa' } } })"); await G.wstan(); await G.klatka(14); vm.runInContext('Object.assign(gra, { skok: 9, masa: 120, x: 50, y: 60, t: 1, hp: 200 })', G.w); await G.klatka(16);
  assert.deepEqual([G.p().d.stan.skok, G.p().opis.skok.domyslna, G.p().opis.masa.domyslna, G.p().d.kroki.length], [9, 9, 120, 0], 'nikt niczego nie ruszył, więc nic nie jest „inne niż na początku” i nie ma kroku');
  G.w.zdarzenie('pointerdown'); G.w.p.zmien('Skok', (s) => { s.skok = 20; }); G.w.zdarzenie('pointerup'); await G.klatka(14); vm.runInContext('gra.skok = 15', G.w); await G.klatka(16); assert.equal(G.p().opis.skok.domyslna, 9);
});

test('PP26. ręka ciągnie suwak w panelu, a gra w tej samej chwili zaczyna: ostatni ruch, tuż po starcie albo tuż przed nim, stoi wszędzie: w panelu, w domu i w grze', async () => {
  for (const zwl of [1, 3]) for (let przesun = 0; przesun < 28; przesun += 1) {
    const J = jaskinia({ zwloka: () => zwl }), kl = [], w = J.okno('a', ''); w.requestAnimationFrame = (f) => kl.push(f); w.document.title = 'Gra'; w.document.body = {}; w.document.hidden = false; w.setInterval = () => 0; vm.runInContext(SKRYPT_PODEPNIJ, w); vm.runInContext('var gotowe = false, gra = { skok: 7, masa: 80 };', w);
    const o = vm.runInContext("jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' }, masa: { nazwa: 'Masa' } }, zaWczesnie: () => !gotowe && 'Świat się wczytuje.' })", w); J.LIVE.get('a').daj({ jaskinia: 1, type: 'hi', v: 2 }); await o; await J.spokoj(); J.dotknij('a'); const r = J.okno('r', "window.p = await jk.praca('pod-reka');"); await r.gotowe; await J.spokoj();
    r.zdarzenie('pointerdown'); for (let i = 0; i <= 100; i++) { const v = { 0: 11, 54: 15, 60: 19 }[i]; if (v) r.p.zmien('Skok', (s) => { s.skok = v; }); if (i === 60 - przesun) { vm.runInContext('gotowe = true; gra.masa = 120', w); for (let k = 0; k < 12; k++) kl.splice(0).forEach((f) => f()); } await chwila(0); }
    r.zdarzenie('pointerup'); await J.spokoj(); await new Promise((ok) => setTimeout(ok, 5)); await J.spokoj(); const p = [...J.ZYWE.values()][0]; assert.deepEqual([r.p.stan.skok, p.d.stan.skok, vm.runInContext('gra.skok', w)], [19, 19, 19], `opóźnienie ${zwl}, start ${przesun} obiegów przed ostatnim ruchem`);
  }
});

test('PP27. po klasie, która wczytała się chwilę po kliknięciu, „od nowa” oddaje jego liczbę, a druga klasa wnosi swoje', async () => {
  const start = async (kod = 'var gra = { skok: 7, masa: 80, x: 0, y: 0, t: 0, hp: 5 };') => { const G = await gra(kod, "jk.podepnij(() => gra, { opis: { skok: { nazwa: 'Skok' }, masa: { nazwa: 'Masa' } } })"); await G.wstan(); const biegnij = async (n) => { for (let i = 0; i < n; i++) { vm.runInContext('if ("t" in gra) { gra.t += 16; gra.x += 3; gra.y += 2; }', G.w); await G.klatka(1); } }, klawisz = async (key, k) => { G.w.zdarzenie('keydown', { key }); vm.runInContext(k, G.w); await new Promise((ok) => setTimeout(ok, 5)); await biegnij(16); }; await biegnij(30); return { ...G, biegnij, klawisz, suwak: async (v) => { G.w.zdarzenie('pointerdown'); G.w.p.zmien('Skok', (s) => { s.skok = v; }); G.w.zdarzenie('pointerup'); await biegnij(14); await G.J.minelo(5000); await biegnij(14); } }; };
  const KLASA = 'Object.assign(gra, { skok: 9, masa: 120, x: 50, y: 60, t: 1, hp: 200 })';
  { const G = await start(); vm.runInContext(KLASA, G.w); await G.biegnij(30); await G.suwak(20); await G.klawisz('r', KLASA); assert.equal(G.obiekt().skok, 20, 'jego skok zostaje po „od nowa”'); assert.equal(G.p().opis.skok.domyslna, 9); }
  { const G = await start(); vm.runInContext(KLASA, G.w); await G.biegnij(30); await G.klawisz('2', 'Object.assign(gra, { skok: 12, masa: 60, x: 5, y: 6, t: 1, hp: 90 })'); assert.deepEqual([G.obiekt().skok, G.obiekt().masa, G.p().opis.skok.domyslna, G.p().opis.masa.domyslna], [12, 60, 12, 60], 'druga klasa chodzi ze swoimi liczbami'); }
  { const G = await start('var gra = { skok: 7, masa: 80 };'); vm.runInContext('Object.assign(gra, { skok: 9, masa: 120 })', G.w); await G.biegnij(30); await G.suwak(20); await G.klawisz('r', 'Object.assign(gra, { skok: 9, masa: 120 })'); assert.equal(G.obiekt().skok, 20, 'to samo, gdy obiekt to same nastawy'); }
});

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
