// Stan twarzy Jaskini w domu (8 XII 2026, Opus Code): jedna rzecz stan-jaskini/1 na osobę, każdy zapis to nowa wersja
// tej samej rzeczy (historia, cofanie), stan i kopie do 256 KiB, w obszarze właściciela.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko, NAJWIEKSZY_STAN_JASKINI } from './srodowisko.mjs';
import { GRANICA_B, naWyjscie } from '../twarz/stan-w-domu.mjs';
import { ziarna } from './ziarna.mjs';

let n = 0;
const op = () => 'stan-jaskini-' + String(++n).padStart(6, '0');
async function swiat() {
  let t = Date.UTC(2026, 11, 8, 19, 0, 0);
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const R = (kto, c) => s.ruch(kto, { op: op(), ...c });
  return { r, s, R };
}
// stan twarzy w kształcie jaskinia:v3 starej (zmierzony 8 XII na żywej /jaskinia/: ok. 2,9 KB)
const stanV3 = (nazwa) => ({ v: 3, cur: 'u1', sel: 'JV-Web', spaces: [{ id: 'u1', name: nazwa, tree: { t: 'okno', typ: 'przeglad' } }], notes: [], saved: [], trash: [], views: {}, par: {}, rev: 1 });

test('SJ1. właściciel zapisuje stan twarzy; drugi zapis to nowa wersja TEJ SAMEJ rzeczy (klucz: czyje), z historią', async () => {
  const { s, R } = await swiat();
  assert.ok(s.ksztaltDla('stan-jaskini/1'), 'rodzaj zasiany');
  const w1 = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'Jaskinia Jozza', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('Przegląd'), urzadzenie: 'komputer', zapisano: '2026-12-08T19:00:00Z' } });
  assert.equal(w1.ok, true, JSON.stringify(w1));
  const id = w1.rzecz;
  // drugi zapis podaje wersję, którą widział (dom pilnuje, żeby dwa urządzenia nie nadpisały się po cichu)
  const bez = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'Jaskinia Jozza', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('bez wersji') } });
  assert.equal(bez.status, 409, 'bez wersji z odczytu: kolizja, nie ciche nadpisanie');
  const widziana = s.rzecz(id).wersja;
  const w2 = await R('jozz', { co: 'poloz', rzecz: id, wersja: widziana, rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'Jaskinia Jozza', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('Mój układ'), urzadzenie: 'telefon', zapisano: '2026-12-08T19:05:00Z' } });
  assert.equal(w2.ok, true, JSON.stringify(w2));
  // komputer zapisuje ze starą wersją (nie widział zapisu z telefonu): kolizja, a stan z telefonu zostaje
  const stary = await R('jozz', { co: 'poloz', rzecz: id, wersja: widziana, rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'Jaskinia Jozza', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('stary z komputera'), urzadzenie: 'komputer' } });
  assert.equal(stary.status, 409);
  assert.equal(w2.rzecz, id, 'ta sama rzecz, nie druga');
  assert.equal(s.ile({ rodzaj: 'stan-jaskini/1' }), 1);
  assert.equal(s.rzecz(id).cechy.stan.spaces[0].name, 'Mój układ', 'drugie urządzenie widzi zapis pierwszego');
  assert.equal(s.rzecz(id).cechy.urzadzenie, 'telefon');
  assert.ok(s.rzecz(id).wersja > 1, 'nowa wersja tej samej rzeczy');
});

test('SJ2. stan leży w obszarze „Twoja Jaskinia”: widzi go tylko właściciel (jak dotąd w jednej przeglądarce), obcy nie zapisze', async () => {
  const { r, s, R } = await swiat();
  const w = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'Jaskinia Jozza', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('Przegląd') } });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(s.rzecz(w.rzecz).obszar, r.meta('obszar_twarzy'), 'bez podanego obszaru: obszar twarzy');
  assert.equal(s.dla(null).spis({ rodzaj: 'stan-jaskini/1' }).length, 0, 'gość nie widzi jego notatek i układów');
  assert.equal(s.dla(null).rzecz(w.rzecz), null, 'ani po identyfikatorze');
  assert.equal(s.dla('jozz').spis({ rodzaj: 'stan-jaskini/1' }).length, 1, 'właściciel widzi');
  const obcy = await R('ktos-obcy', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'x', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('podrzucony') } });
  assert.notEqual(obcy.ok, true, 'nieznany uczestnik nie pisze');
  assert.equal(s.rzecz(w.rzecz).cechy.stan.spaces[0].name, 'Przegląd');
});

test('SJ3. stan i kopie ponad 256 KiB odrzucone z powodem; bez wymaganych cech też', async () => {
  const { R } = await swiat();
  const duzy = { ...stanV3('duży'), notes: ['x'.repeat(NAJWIEKSZY_STAN_JASKINI)] };
  const z1 = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan: duzy } });
  assert.notEqual(z1.ok, true);
  assert.match(JSON.stringify(z1), /stan-jaskini: cecha stan mieści najwyżej/);
  const z2 = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('ok'), kopie: { a: 'x'.repeat(NAJWIEKSZY_STAN_JASKINI) } } });
  assert.notEqual(z2.ok, true);
  assert.match(JSON.stringify(z2), /cecha kopie mieści najwyżej/);
  const z3 = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3' } });
  assert.notEqual(z3.ok, true, 'bez stanu');
});

test('SJ4. bez zasianego obszaru „Twoja Jaskinia” zapis stanu jest odmową, nie cichym zapisem do jawnego obszaru', async () => {
  const { r, s, R } = await swiat();
  r.ustawMeta('obszar_twarzy', '');
  const w = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('x') } });
  assert.equal(w.status, 503);
  assert.equal(s.ile({ rodzaj: 'stan-jaskini/1' }), 0);
});

test('SJ5. Stan i kopie mają każdy swoją granicę w bajtach, karta na wyjściu liczy całe żądanie', async () => {
  const { s, R } = await swiat();
  assert.equal(GRANICA_B, NAJWIEKSZY_STAN_JASKINI);
  const pelny = (x, narzut = 0) => {
    const wolne = GRANICA_B - narzut - Buffer.byteLength(JSON.stringify(x));
    x.tekst = 'ę'.repeat(Math.floor(wolne / 2)) + 'x'.repeat(wolne % 2);
    return x;
  };
  const stan = pelny({ ...stanV3('próg'), tekst: '' }), kopie = [pelny({ tekst: '' }, 2)];
  assert.equal(Buffer.byteLength(JSON.stringify(stan)), GRANICA_B);
  assert.equal(Buffer.byteLength(JSON.stringify(kopie)), GRANICA_B);
  const z = await R('jozz', { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan, kopie } });
  assert.equal(z.ok, true, JSON.stringify(z));
  assert.deepEqual(s.rzecz(z.rzecz).cechy.stan, stan);
  assert.deepEqual(s.rzecz(z.rzecz).cechy.kopie, kopie);
  assert.equal(naWyjscie('a'.repeat(59999)), true);
  assert.equal(naWyjscie('ą'.repeat(30000)), false);
});

test('SJ6. stara karta po konflikcie pomija 80 KB kopii, ten sam ruch można ponowić nawet po wyczyszczeniu', async () => {
  const { s, R } = await swiat();
  const cechy = { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('przed') };
  const poloz = { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy };
  const a = await R('jozz', poloz), rzecz = a.rzecz;
  const kopie = [{ id: 'b', data: { tekst: 'x'.repeat(80000) } }];
  const b = await R('jozz', { ...poloz, rzecz, wersja: a.wersja, cechy: { ...cechy, kopie } });
  assert.equal(b.ok, true);
  const c = { ...poloz, rzecz, wersja: a.wersja, cechy: { ...cechy, stan: stanV3('po') } };
  assert.equal((await R('jozz', c)).status, 409);
  const ponow = { ...c, op: op(), wersja: b.wersja };
  const z = await R('jozz', ponow);
  assert.equal(z.ok, true);
  assert.equal(s.rzecz(rzecz).cechy.kopie?.[0].data.tekst.length, 80000);
  assert.deepEqual(s.rzecz(rzecz).cechy.stan, c.cechy.stan);
  assert.ok(!Object.hasOwn(ponow.cechy, 'kopie'));
  const czyste = await R('jozz', { ...poloz, rzecz, wersja: z.wersja, cechy: { ...cechy, kopie: [] } });
  assert.equal(czyste.ok, true);
  const raz = await R('jozz', ponow);
  assert.equal(raz.powtorzone, true);
  assert.equal(raz.wersja, z.wersja);
  assert.equal((await R('jozz', { ...ponow, cechy: { ...ponow.cechy, kopie: [] } })).status, 409);
  assert.deepEqual(s.rzecz(rzecz).cechy.kopie, []);
});

test('SJ7. przy przeniesieniu stanu do innego obszaru nie dokładamy kopii z poprzedniego', async () => {
  const { s, R } = await swiat();
  const cechy = { nazwa: 'J', czyje: 'jozz', format: 'jaskinia:v3', stan: stanV3('układ') };
  const poloz = { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy };
  const a = await R('jozz', { ...poloz, cechy: { ...cechy, kopie: [{ id: 'prywatna' }] } });
  const b = await R('jozz', { ...poloz, obszar: null, rzecz: a.rzecz, wersja: a.wersja });
  assert.equal(b.ok, true, JSON.stringify(b));
  assert.equal(s.rzecz(a.rzecz).cechy.kopie, undefined);
});
