// Prace w twarzy (16 XII 2026): część rachunkowa 52b-prace.js i droga stanu przez gospodarza i pamięć okna.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { utworzGospodarzaOkna } from '../public/gospodarz-okna.mjs';
import { utworzPamiecOkien, wybierzZapis } from '../public/pamiec-okna.mjs';

const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const P = T('52b-prace.js'), od = P.indexOf('/* <prace>'), doKad = P.indexOf('/* </prace> */');
const { pracaSlad, pracaJson, pracaNazwa, pracaSt } = new Function('PRACA_NAJWIECEJ', P.slice(od, doKad) + '\nreturn { pracaSlad, pracaJson, pracaNazwa, pracaSt };')(65536);

test('PT1. ruch kamery, panel i klocek w ręku nie robią nowej wersji; klocek na mapie robi', () => {
  const a = { v: 1, mapa: { wiersze: ['w w'] }, widok: { u: 1 }, panel: { r: 260 }, wybrany: 't', narz: 'pedzel', rozm: 1 };
  assert.equal(pracaSlad(a), pracaSlad({ ...a, widok: { u: 9 }, panel: { r: 100 }, wybrany: 'd', rozm: 5 }));
  assert.notEqual(pracaSlad(a), pracaSlad({ ...a, mapa: { wiersze: ['w d'] } }));
});

test('PT2. do domu idzie tylko zwykły JSON do 64 KB; pliki i za duże stany dostają powód', () => {
  assert.deepEqual(pracaJson({ a: [1, 'ż', null] }).stan, { a: [1, 'ż', null] });
  assert.equal(pracaJson({ klatki: [new Blob(['x'])] }).powod, 'pliki');
  assert.equal(pracaJson({ m: new Map([[1, 2]]) }).powod, 'pliki');
  assert.equal(pracaJson({ b: new Uint8Array(3) }).powod, 'pliki');
  const petla = {}; petla.ja = petla;
  assert.equal(pracaJson(petla).powod, 'pliki');
  assert.equal(pracaJson({ x: 'ż'.repeat(40000) }).powod, 'duza', 'liczą się bajty, nie znaki');
  assert.equal(pracaJson(null).powod, 'pusto');
});

test('PT3. nazwa bierze się z pracy, potem z narzędzia, i nie powtarza jego innych prac', () => {
  assert.equal(pracaNazwa({ mapa: { nazwa: 'Wyspa' } }, 'Edytor mapy'), 'Wyspa');
  assert.equal(pracaNazwa({ x: 1 }, 'Edytor mapy'), 'Edytor mapy');
  assert.equal(pracaNazwa({ nazwa: 'Wyspa' }, 'E', ['Wyspa', 'Wyspa 2']), 'Wyspa 3');
  assert.equal(pracaNazwa({ nazwa: ' \u202eWy\u0000spa ' }, 'E'), 'Wyspa');
});

test('PT4. zapis okna o pracy: cudze pola i praca innego narzędzia odpadają', () => {
  const id = 'a'.repeat(26), g = 'b'.repeat(26);
  assert.equal(pracaSt({ id, wersja: 3, gosc: g }, 'c'.repeat(26)), null);
  assert.equal(pracaSt({ id: 'x', wersja: 3, gosc: g }, g), null);
  assert.equal(pracaSt({ id, wersja: '3', gosc: g }, g), null);
  const p = pracaSt({ id, wersja: 3, gosc: g, nazwa: 'Wyspa', moja: true, od: 'Muse', zlosliwe: 1 }, g);
  assert.deepEqual([p.nazwa, p.moja, p.od, 'zlosliwe' in p], ['Wyspa', true, null, false]);
});

const sklad = () => {
  const O = new Map(), S = new Map();
  return { zapisz: async ({ stany = [], opisy = [], usun = [], usunStany = [] }) => { for (const [k, s] of stany) S.set(k, structuredClone(s)); for (const o of opisy) O.set(o.klucz, o); for (const k of [...usun]) { O.delete(k); S.delete(k); } for (const k of usunStany) S.delete(k); },
    opisy: async (rz) => [...O.values()].filter((o) => !rz || o.rzecz === rz), stan: async (k) => S.get(k) };
};
test('PT5. okno z pracą z domu nie bierze ostatniej pracy innego okna; okno bez pracy bierze ją jak dotąd', async () => {
  const opisy = [{ klucz: 'k1', rzecz: 'g', okno: 'w1', kiedy: 5 }];
  assert.equal(wybierzZapis(opisy, { rzecz: 'g', okno: 'w2' }).klucz, 'k1');
  assert.equal(wybierzZapis(opisy, { rzecz: 'g', okno: 'w2', tylkoOkno: true }), null);
  const pamiec = utworzPamiecOkien({ sklad: sklad(), zaChwile: () => 0 }), gosc = { id: 'g', nazwa: 'E', umowa: 'okno/2' };
  await pamiec.zapisz({ id: 'w1', gosc }, { a: 1 });
  assert.deepEqual((await pamiec.ostatni({ id: 'w2', gosc })).state, { a: 1 });
  assert.equal(await pamiec.ostatni({ id: 'w2', gosc, tylkoSwoje: true }), null);
});

test('PT6. gospodarz: najpierw pyta o nowszą wersję z domu, potem oddaje pamięć przeglądarki, a na końcu pracę z domu; mówi, czyja', async () => {
  const gosc = { id: 'g', nazwa: 'E', umowa: 'okno/2' }, ramka = {};
  const proba = async ({ wPamieci, zDomu }) => {
    const poszlo = [], pytania = [];
    const go = utworzGospodarzaOkna({ pokolenie: 2, umie: [], czytajSciezke: async () => ({}), zapiszRuch: async () => ({}), pamiec: { zapisz: async () => ({ ok: true }), wczytaj: async () => wPamieci } });
    const o = { id: 'w', ramka, gosc, zDomu: async (k) => { pytania.push(k); return zDomu[k] || null; } };
    await go.przypomnij(o, 1, (w) => poszlo.push(w));
    return [poszlo.map((w) => [w.state, w.praca]), pytania];
  };
  assert.deepEqual(await proba({ wPamieci: { state: 'tu', at: 'x' }, zDomu: {} }), [[['tu', undefined]], ['najpierw']]);
  assert.deepEqual(await proba({ wPamieci: { state: 'tu', at: 'x' }, zDomu: { najpierw: { state: 'nowszy', at: 'y', praca: { nazwa: 'W' } } } }), [[['nowszy', { nazwa: 'W' }]], ['najpierw']]);
  assert.deepEqual(await proba({ wPamieci: null, zDomu: { potem: { state: 'agenta', at: 'y', praca: { nazwa: 'W', od: 'Muse' } } } }), [[['agenta', { nazwa: 'W', od: 'Muse' }]], ['najpierw', 'potem']]);
  assert.deepEqual(await proba({ wPamieci: null, zDomu: {} }), [[], ['najpierw', 'potem']]);
});

test('PT7. umowa okna mówi agentowi całą drogę: skąd wziąć pracę, gdzie położyć własną wersję i jak odpisać', async () => {
  const { umowaOkna } = await import('./opis.mjs');
  const tekst = typeof umowaOkna === 'function' ? umowaOkna({}) : readFileSync(new URL('./opis.mjs', import.meta.url), 'utf8');
  for (const m of [/PRACE: to, co właściciel buduje/, /cechy\.stan/, /w obszarze Nowe/, /z: <praca>/, /praca_wersja/, /window\.jkPortret/]) assert.match(tekst, m);
});

test('PT8. w menu okna narzędzia do tworzenia stoją zaraz po Warsztacie, użyte najpierw; podglądy domu i części narzędzi czekają w Warsztacie', () => {
  const W = T('52c-warsztat.js'), P52 = T('52-przyrzady.js'), wytnij = (t, od, doKad) => t.slice(t.indexOf(od), t.indexOf(doKad, t.indexOf(od)));
  const polka = wytnij(W, 'function polkaNarzedzia', '/* </warsztat-polki> */');
  const wybor = wytnij(P52, 'function wKolejnosciUzycia', '/* the same tools in the menu');
  const naj = (uzyte) => new Function('liveRecent', polka + '\n' + wybor + '\nreturn narzedziaDoPracy;')(() => uzyte.map((id) => ({ gosc: { id } })));
  const n = (id, tytul, kiedy, inne = {}) => ({ id, tytul, kiedy, kto: 'agent', ...inne });
  const lista = [n('e', 'Edytor mapy', 5), n('d', 'Dzwonek: co czeka', 9), n('w', 'Zegar (wyspa)', 8), n('g', 'GIF Maker', 3), n('s', 'Stan', 7, { kto: 'srodowisko' }), n('m', 'Świat w kuli', 6, { polka: 'swiat' }), n('p', 'Pomocniczy', 10, { polka: 'podglad' })];
  assert.deepEqual(naj([])(lista).map((g) => g.id), ['m', 'e', 'g']);
  assert.deepEqual(naj(['g'])(lista).map((g) => g.id), ['g', 'm', 'e'], 'to, czego użył, stoi pierwsze');
  const S50 = T('50-shell.js'), typy = wytnij(S50, 'function typeItems', 'function typeMenu');
  const menu = (dom) => new Function('GROUPS', 'TYPES', 't', 'hasMiejsce', typy + '\nreturn typeItems;')([['tworz', 'Tworzenie'], ['misc', 'Inne']], { notatki: { key: 'notatki', group: 'misc', name: 'Notatki' }, materialy: { key: 'materialy', group: 'tworz', name: 'Materiały' }, warsztat: { key: 'warsztat', group: 'tworz', name: 'Warsztat' } }, (x) => x, () => dom)(null, () => {}, [{ label: 'Edytor mapy' }]).map((x) => x.head || x.label);
  assert.deepEqual(menu(true), ['Tworzenie', 'Materiały', 'Warsztat', 'Edytor mapy', 'Inne', 'Notatki']);
  assert.deepEqual(menu(false), ['Inne', 'Notatki'], 'kopia bez domu nie ma ani prac, ani narzędzi');
});
