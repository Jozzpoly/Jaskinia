// Kosz a wiadomości usunięte w Rozmowie (twarz/jaskinia/55h-popraw.js, rzZKosza): leżą w domu, a nie w przeglądarce, więc o tym, czy Kosz jest pusty, mówi dom.
// 26 XII druga linia znalazła, że strona mówiła „Kosz jest pusty.” nad leżącą wiadomością: gdy dom milczał, zaraz po odświeżeniu i gdy przed nią stało sześćdziesiąt zdjętych emotek.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';

const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n'), P = T('55h-popraw.js'), KOD = P.slice(P.indexOf('const RZ_POWOD_USUN'), P.indexOf('/* first the newest words')), FB = T('55-feedback.js'), DRZWI = FB.slice(FB.indexOf('let miejsceJa = null'), FB.indexOf('/* Adres przyrządu'));
async function dom() {
  let t = Date.UTC(2026, 11, 26, 10, 0, 0), n = 0; const s = new Srodowisko(new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) })); await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] })); const DOM = s.r.meta('obszar_glowny');
  const ruch = async (kto, c) => { const w = await s.ruch(kto, { op: 'kosz-' + String(++n).padStart(6, '0'), ...c }); assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  const slowo = (kto, tresc, reszta = {}) => ruch(kto, { co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc, dotyczy: [DOM], ...reszta } }), odloz = (kto, w, powod) => ruch(kto, { co: 'odloz', rzecz: w.rzecz, wersja: 'dowolna', powod });
  return { s, ruch, slowo, odloz, spis: async (sciezka, kto = 'jozz') => (await obsluzSrodowisko(s, new Request('https://dom.example' + sciezka, { headers: { 'x-kto': kto } }))) };
}
// strona: prawdziwe pytanie o drzwi i prawdziwe pytanie o Kosz; `d.cisza` udaje dom, który nie odpowiada, a `d.gosc` przeglądarkę gościa
function strona(d) {
  const RZ = { ucz: null, uczWait: null }, fetch = async (u) => { if (d.cisza) { if (d.cisza === 'siec') throw new TypeError('Failed to fetch'); return new Response('{}', { status: 503 }); } return new Response(JSON.stringify(d.gosc ? { ok: true } : { ok: true, poswiadczen: 2 })); };
  const rzGet = async (sc) => { if (d.cisza === 'siec') throw new TypeError('Failed to fetch'); if (d.cisza) return { status: 503, d: {} }; const o = await d.spis(sc); return { status: 200, d: o instanceof Response ? await o.json() : o.dane || o }; };
  const wejscia = [], f = new Function('document', 'CustomEvent', 'RZ', 'fetch', 'rzGet', 'arr', 'hasMiejsce', 'location', 'ruchWlasciciela', 'rodzDlaGoscia', 'rzUczestnicy', 'rzWlasciciel', DRZWI + KOD + '\nreturn { kosz: rzZKosza, ja: () => miejsceJa, milczy: () => drzwiMilcza, zapytaj: askDoor };')({ dispatchEvent: (e) => wejscia.push(e.type) }, class { constructor(type) { this.type = type; } }, RZ, fetch, rzGet, (x) => (Array.isArray(x) ? x : []), () => true, { href: 'https://dom.example/jaskinia/' }, () => {}, () => {}, () => { RZ.ucz = d.bezRol ? new Map() : new Map([['jozz', 'wlasciciel'], ['agent-a', 'agent']]); }, (k) => RZ.ucz.get(k) === 'wlasciciel');
  return { ...f, wejscia, slowa: async () => { const l = await f.kosz(); return l && l.map((x) => x.cechy.tresc); } };
}

test('KR1. usunięta wiadomość leży w Koszu, choćby po niej zdjęto setki emotek, a słowo, które agent odłożył sam, do Kosza właściciela nie trafia', async () => {
  const d = await dom(), S = strona(d), w = await d.slowo('jozz', 'Myśl, której nie ma nigdzie indziej'); await d.odloz('jozz', w, 'usunięte w Rozmowie'); assert.deepEqual(await S.slowa(), ['Myśl, której nie ma nigdzie indziej']);
  const pod = await d.slowo('jozz', 'Inne słowo'); for (let i = 0; i < 130; i++) await d.odloz(i % 2 ? 'jozz' : 'agent-a', await d.slowo(i % 2 ? 'jozz' : 'agent-a', '👍', { odpowiada_na: pod.rzecz, reakcja: true }), 'zdjęta reakcja');
  await d.odloz('agent-a', await d.slowo('agent-a', 'Słowo agenta'), 'usunięte w Rozmowie'); assert.deepEqual(await S.slowa(), ['Myśl, której nie ma nigdzie indziej']); d.bezRol = true; assert.equal((await strona(d).slowa()).length, 2, 'gdy nie wiadomo, kto jest kim, Kosz pokazuje raczej za dużo niż za mało');
  await d.ruch('jozz', { co: 'przywroc', rzecz: w.rzecz, wersja: 'dowolna' }); d.bezRol = false; assert.deepEqual(await S.slowa(), []);
});

test('KR2. gdy dom milczy, odpowiedzią jest „nie wiem”, a nie pusta lista: przy błędzie domu, bez sieci i zaraz po otwarciu strony; za drugim razem pyta od nowa, czyja to przeglądarka', async () => {
  const d = await dom(); await d.odloz('jozz', await d.slowo('jozz', 'Usunięte'), 'usunięte w Rozmowie');
  for (const cisza of ['503', 'siec']) { d.cisza = null; const S = strona(d); assert.equal(S.ja(), null); assert.deepEqual(await S.slowa(), ['Usunięte'], 'strona, która jeszcze nie pytała o drzwi, pyta sama'); d.cisza = cisza; assert.equal(await S.slowa(), null); d.cisza = null; assert.deepEqual(await S.slowa(), ['Usunięte']); }
  for (const cisza of ['503', 'siec']) { d.cisza = cisza; const S = strona(d); assert.equal(await S.slowa(), null); assert.deepEqual([S.ja(), S.milczy()], [false, true]); d.cisza = null; assert.deepEqual(await S.slowa(), ['Usunięte'], 'cisza przy otwarciu strony nie robi z właściciela gościa na zawsze'); }
});

test('KR3. gość ma w Koszu tylko swoje: o usunięte wiadomości nie pyta nawet domu', async () => { const d = await dom(); await d.odloz('jozz', await d.slowo('jozz', 'Usunięte'), 'usunięte w Rozmowie'); d.gosc = true; let pytan = 0; const spis = d.spis; d.spis = (...a) => { pytan++; return spis(...a); }; const S = strona(d); assert.deepEqual(await S.slowa(), []); assert.equal(pytan, 0); });

test('KR4. drzwi, które wróciły, wpuszczają go całego, a nie tylko do Kosza; cisza po „tak” niczego mu nie odbiera', async () => {
  const d = await dom(); await d.odloz('jozz', await d.slowo('jozz', 'Usunięte'), 'usunięte w Rozmowie'); d.cisza = '503'; const S = strona(d); await S.zapytaj(); assert.equal(S.ja(), false); d.cisza = null; assert.deepEqual(await S.slowa(), ['Usunięte']); assert.deepEqual([S.ja(), S.wejscia], [true, ['jk:wlasciciel']], 'reszta strony dowiaduje się tak samo jak po wejściu dotknięciem');
  await S.slowa(); assert.equal(S.wejscia.length, 1); const T = strona(d); assert.deepEqual(await T.slowa(), ['Usunięte']); assert.deepEqual(T.wejscia, [], 'zwykłe otwarcie strony niczego nie ogłasza drugi raz'); for (const cisza of ['503', 'siec']) { d.cisza = cisza; assert.equal(await T.zapytaj(), true); assert.equal(T.ja(), true); }
  d.cisza = null; d.gosc = true; assert.equal(await T.zapytaj(), false, 'odebrane wejście to co innego niż cisza');
});
