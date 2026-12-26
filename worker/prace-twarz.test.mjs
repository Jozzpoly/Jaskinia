// Prace w twarzy (16 XII 2026): część rachunkowa 52b-prace.js i droga stanu przez gospodarza i pamięć okna.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { utworzGospodarzaOkna } from '../public/gospodarz-okna.mjs';
import { utworzPamiecOkien, wybierzZapis } from '../public/pamiec-okna.mjs';

const T = (p) => readFileSync(new URL('../twarz/jaskinia/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const P = T('52b-prace.js'), od = P.indexOf('/* <prace>'), doKad = P.indexOf('/* </prace> */');
const { pracaSlad, pracaJson, pracaNazwa, pracaSt, pracaSkad } = new Function('DOM_PLIK', P.slice(od, doKad) + '\nreturn { pracaSlad, pracaJson, pracaNazwa, pracaSt, pracaSkad };')(65536);

test('PT1. ruch kamery, panel i klocek w ręku nie robią nowej wersji; klocek na mapie robi', () => {
  const a = { v: 1, mapa: { wiersze: ['w w'] }, widok: { u: 1 }, panel: { r: 260 }, wybrany: 't', narz: 'pedzel', rozm: 1 };
  assert.equal(pracaSlad(a), pracaSlad({ ...a, widok: { u: 9 }, panel: { r: 100 }, wybrany: 'd', rozm: 5 }));
  assert.notEqual(pracaSlad(a), pracaSlad({ ...a, mapa: { wiersze: ['w d'] } }));
  assert.equal(pracaSlad({ m: { a: 1, b: [1, 2] }, n: 2 }), pracaSlad({ n: 2, m: { b: [1, 2], a: 1 } }), 'kolejność kluczy to nie zmiana');
  assert.notEqual(pracaSlad({ b: [1, 2] }), pracaSlad({ b: [2, 1] }), 'kolejność na liście to zmiana');
});

test('PT2. do domu idzie tylko zwykły JSON do granicy domu (tu 64 KB); pliki i za duże stany dostają powód', () => {
  assert.deepEqual(pracaJson({ a: [1, 'ż', null] }).stan, { a: [1, 'ż', null] });
  assert.equal(pracaJson({ klatki: [new Blob(['x'])] }).powod, 'pliki');
  assert.equal(pracaJson({ m: new Map([[1, 2]]) }).powod, 'binarne');
  assert.equal(pracaJson({ b: new Uint8Array(3) }).powod, 'binarne', 'siatka w Uint8Array to nie plik (druga linia Neona)');
  const petla = {}; petla.ja = petla;
  assert.equal(pracaJson(petla).powod, 'ksztalt');
  // druga linia Muse, 16 XII: co JSON po cichu zamienia, nie idzie do domu, a część użyta dwa razy idzie
  for (const zle of [{ x: NaN }, { x: [1, Infinity] }, { x: [1, undefined] }, { x: 1n }]) assert.equal(pracaJson(zle).powod, 'ksztalt');
  assert.deepEqual(pracaJson({ a: 1, brak: undefined }).stan, { a: 1 });
  const kolor = { r: 1 }; assert.deepEqual(pracaJson({ dom: kolor, dach: kolor, lista: [kolor, kolor] }).stan, { dom: { r: 1 }, dach: { r: 1 }, lista: [{ r: 1 }, { r: 1 }] });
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

test('PT8. w menu okna narzędzia do tworzenia stoją zaraz po Warsztacie, każde zawsze na swoim miejscu; podglądy domu i części narzędzi czekają w Warsztacie', () => {
  const W = T('52c-warsztat.js'), P52 = T('52-przyrzady.js'), wytnij = (t, od, doKad) => t.slice(t.indexOf(od), t.indexOf(doKad, t.indexOf(od)));
  const polka = wytnij(W, 'function polkaNarzedzia', '/* </warsztat-polki> */');
  const wybor = wytnij(P52, 'const poStalemu', '/* the same tools in the menu');
  const naj = (uzyte, ile = 8) => new Function('liveRecent', 'GOSC_NA_LISCIE', polka + '\n' + wybor + '\nreturn narzedziaDoPracy;')(() => uzyte.map((id) => ({ gosc: { id } })), ile);
  const n = (id, tytul, kiedy, inne = {}) => ({ id, tytul, kiedy, od: kiedy, kto: 'agent', ...inne });
  const lista = [n('e', 'Edytor mapy', 5), n('d', 'Dzwonek: co czeka', 9), n('w', 'Zegar (wyspa)', 8), n('g', 'GIF Maker', 3), n('s', 'Stan', 7, { kto: 'srodowisko' }), n('m', 'Świat w kuli', 6, { polka: 'swiat' }), n('p', 'Pomocniczy', 10, { polka: 'podglad' })];
  assert.deepEqual(naj([])(lista).map((g) => g.id), ['g', 'e', 'm'], 'według dnia, w którym weszły do domu');
  assert.deepEqual(naj(['m', 'e'])(lista).map((g) => g.id), ['g', 'e', 'm'], 'użycie niczego nie przestawia');
  const poWydaniu = lista.map((g) => (g.id === 'g' ? { ...g, kiedy: 99 } : g));
  assert.deepEqual(naj([])(poWydaniu).map((g) => g.id), ['g', 'e', 'm'], 'nowe wydanie narzędzia też nie');
  assert.deepEqual(naj(['m'], 2)(lista).map((g) => g.id), ['g', 'm'], 'gdy nie wszystkie się mieszczą, używane jest wśród pokazanych i stoi na swoim miejscu');
  assert.deepEqual(naj([])([...lista, n('x', 'Zupełnie nowe', 50, { polka: 'tworzenie' })]).map((g) => g.id), ['g', 'e', 'm', 'x'], 'nowe staje na końcu');
  const S50 = T('50-shell.js'), typy = wytnij(S50, 'function typeItems', 'function typeMenu');
  const menu = (dom, ostatnio = []) => new Function('GROUPS', 'TYPES', 't', 'hasMiejsce', 'prefs', typy + '\nreturn typeItems;')([['tworz', 'Tworzenie'], ['misc', 'Inne']], { notatki: { key: 'notatki', group: 'misc', name: 'Notatki' }, materialy: { key: 'materialy', group: 'tworz', name: 'Materiały' }, warsztat: { key: 'warsztat', group: 'tworz', name: 'Warsztat' } }, (x) => x, () => dom, { recent: ostatnio })(null, () => {}, [{ label: 'Edytor mapy' }]).map((x) => x.head || x.label);
  assert.deepEqual(menu(true), ['Tworzenie', 'Materiały', 'Warsztat', 'Edytor mapy', 'Inne', 'Notatki']);
  assert.deepEqual(menu(false), ['Inne', 'Notatki'], 'kopia bez domu nie ma ani prac, ani narzędzi');
  assert.deepEqual(menu(true, ['materialy', 'niema', 'notatki']).slice(0, 4), ['Ostatnio', 'Materiały', 'Notatki', 'Tworzenie'], 'co miał w oknach ostatnio, stoi na górze');
});

// Znalezione atakiem 16 XII 2026: wersja bazowa leżała obok treści (w układzie i w localStorage), więc druga karta albo drugie
// urządzenie podkładały jej cudze pochodzenie, a zapis kładł starszą mapę na nowszą. Teraz znak leży w jednym zapisie z treścią.
test('PT9. czyja treść staje w oknie: nic niezapisanego nie ginie, a niczego starszego nie kładzie się na nowsze', () => {
  const P = 'p'.repeat(26), Q = 'q'.repeat(26), p = (wersja, slad) => ({ id: P, wersja, slad }), z = (id, w, s) => ({ id, w, s });
  const co = (tu, pr) => { const r = pracaSkad(tu, pr); return [r.co, r.baza ? r.baza.w : null, r.osobna ? 'osobna' : r.nowsza ? 'nowsza' : r.inna ? 'inna' : '']; };
  assert.deepEqual(co(null, p(3, 'a')), ['dom', null, ''], 'świeże urządzenie bierze z domu');
  assert.deepEqual(co({ slad: 'a', znak: z(P, 3, 'a') }, p(3, 'a')), ['tu', 3, '']);
  assert.deepEqual(co({ slad: 'b', znak: z(P, 3, 'a') }, p(3, 'a')), ['tu', 3, ''], 'niezapisane zmiany na tej samej wersji wracają');
  assert.deepEqual(co({ slad: 'a', znak: z(P, 3, 'a') }, p(5, 'c')), ['dom', null, ''], 'telefon zapisał nowszą, tu nic niezapisanego');
  assert.deepEqual(co({ slad: 'b', znak: z(P, 3, 'a') }, p(5, 'c')), ['tu', 3, 'nowsza'], 'telefon zapisał nowszą, a tu jest coś niezapisanego: zapis pójdzie przeciw wersji 3 i dom odpowie 409');
  assert.deepEqual(co({ slad: 'b', znak: z(P, 5, 'c') }, p(3, 'a')), ['tu', 5, ''], 'cofnięty krok układu nie cofa pracy');
  assert.deepEqual(co({ slad: 'b', znak: null }, p(3, 'a')), ['tu', null, 'osobna'], 'zbudowane tu, zanim układ z innego urządzenia podłożył temu oknu pracę');
  assert.deepEqual(co({ slad: 'a', znak: null }, p(3, 'a')), ['tu', 3, ''], 'strona znikła zaraz po zapisie: treść jest tą wersją');
  assert.deepEqual(co({ slad: 'b', znak: z(Q, 7, 'x') }, p(3, 'a')), ['tu', 7, 'inna'], 'niezapisana praca Q nie idzie do pracy P');
  assert.deepEqual(co({ slad: 'x', znak: z(Q, 7, 'x') }, p(3, 'a')), ['dom', null, '']);
  assert.deepEqual(co({ slad: 'b', znak: { id: 'zly', w: 1 } }, p(3, 'a')), ['tu', null, 'osobna'], 'zepsuty znak to brak znaku');
  assert.deepEqual(co({ slad: 'b', znak: z(P, 3, 'a') }, null), ['tu', 3, '']);
});

test('PT10. znak pochodzenia leży razem z treścią: zapisuje się z nią, wraca z nią i zmienia się po zapisie w domu, a treść zostaje', async () => {
  const s = sklad(), gosc = { id: 'g', nazwa: 'E', umowa: 'okno/2' }, a = { id: 'w1', gosc, znak: null }, P = 'p'.repeat(26);
  let zegar = 1e12; // każdy zapis ma swoją kolej od razu
  const karta = () => utworzPamiecOkien({ sklad: s, zaChwile: () => 0, teraz: () => (zegar += 5000) });
  const k1 = karta();
  await k1.zapisz(a, { m: 1 });
  assert.deepEqual([(await k1.ostatni(a)).state, (await k1.ostatni(a)).znak], [{ m: 1 }, null]);
  assert.equal(await k1.oznacz(a, { id: P, w: 4, s: 'x' }), true);
  assert.deepEqual([(await k1.ostatni(a)).state, (await k1.ostatni(a)).znak], [{ m: 1 }, { id: P, w: 4, s: 'x' }]);
  a.znak = { id: P, w: 4, s: 'x' };
  await k1.zapisz(a, { m: 2 });
  const po = await karta().wczytaj({ id: 'w1', gosc });
  assert.deepEqual([po.state, po.znak.w], [{ m: 2 }, 4], 'po przeładowaniu strona wie, z czego to wyrosło');
  assert.equal(await k1.oznacz({ id: 'inne', gosc }, { id: P, w: 9, s: 'y' }), false, 'okno bez własnego zapisu niczego nie oznacza, także cudzego');
  assert.equal((await k1.ostatni(a)).znak.w, 4);
});

test('PT11. niezapisane: praca po zamkniętym oknie jest do odzyskania, a kopie tego, co leży w domu, ani jej nie zasłaniają, ani nie wypychają', async () => {
  const s = sklad(), gosc = { id: 'g', nazwa: 'E', umowa: 'okno/2' }, zywe = new Set(['otwarte']);
  let zegar = 1e12;
  const pamiec = utworzPamiecOkien({ sklad: s, zaChwile: () => 0, teraz: () => (zegar += 5000), zyje: (id) => zywe.has(id) });
  const okno = (id, slad, znak = null) => ({ id, gosc, slad, znak });
  await pamiec.zapisz(okno('zgubione', 'a'), { m: 'moja' });
  await pamiec.zapisz(okno('otwarte', 'b'), { m: 'w pracy' });
  for (let i = 0; i < 6; i++) await pamiec.zapisz(okno('kopia' + i, 'z' + i, { id: 'p'.repeat(26), w: 3, s: 'z' + i }), { m: 'z domu ' + i });
  await pamiec.zapisz(okno('zmieniona', 'nowe', { id: 'p'.repeat(26), w: 3, s: 'stare' }), { m: 'z domu, zmieniona' });
  const ile = async () => (await pamiec.niezapisane()).map((o) => o.okno);
  assert.deepEqual(await ile(), ['zmieniona', 'zgubione']);
  await pamiec.posprzataj();
  assert.deepEqual(await ile(), ['zmieniona', 'zgubione'], 'sprzątanie zabiera kopie, nie ją');
  assert.deepEqual((await pamiec.ostatni({ id: 'zgubione', gosc, tylkoSwoje: true })).state, { m: 'moja' });
  await pamiec.zapomnij((await pamiec.niezapisane())[1].klucz);
  assert.deepEqual(await ile(), ['zmieniona'], 'zdjęta ręką schodzi z półki');
  assert.equal(await pamiec.przenies((await pamiec.niezapisane())[0].klucz, 'nowe-okno'), true);
  assert.deepEqual((await pamiec.ostatni({ id: 'nowe-okno', gosc, tylkoSwoje: true })).state, { m: 'z domu, zmieniona' }, 'otwarta z półki jest w nowym oknie cała');
  assert.deepEqual((await pamiec.niezapisane((id, rzecz) => id === 'nowe-okno' && rzecz === 'g')).map((o) => o.okno), ['otwarte'], 'pytający mówi, które okna ją pokazują');
  await pamiec.przenies((await pamiec.niezapisane())[0].klucz, 'zmieniona');
  zywe.add('zmieniona');
  assert.deepEqual(await ile(), [], 'otwarta w oknie nie jest zgubiona');
});

test('PT12. oglądanie należy do tego ekranu: zapisany układ go nie zna, więc druga karta go nie zamknie, a po przeładowaniu stoi to, co było', () => {
  const S15 = T('15-store.js'), kod = T('10-model.js') + S15.slice(S15.indexOf('const znakLinku'), S15.indexOf('function loadStore'));
  const bez = new Function('clamp', 'clone', 'arr', 'obj', kod + '\nreturn bezOkienKarty;')((x, a, b) => Math.min(b, Math.max(a, x)), (x) => structuredClone(x), (x) => (Array.isArray(x) ? x : []), (x) => x || {});
  const L = { tree: { t: 'w', id: 'a' }, floats: [{ id: 'f' }, { id: 'o' }], max: 'o', lens: true, focus: 'o', wins: { a: { type: 'przyrzad', st: {} }, f: { type: 'puls', st: {} }, o: { type: 'przyrzad', st: { oglad: { z: 'a', max: true } } } } };
  const st = { cur: 's', spaces: [{ id: 's', L }, { id: 'inna', L: { tree: null, floats: [], wins: {} } }] }, przed = JSON.stringify(st), w = bez(st);
  assert.deepEqual([Object.keys(w.spaces[0].L.wins), w.spaces[0].L.floats.map((f) => f.id), w.spaces[0].L.max, w.spaces[0].L.lens, w.spaces[0].L.focus], [['a', 'f'], ['f'], 'a', false, null]);
  assert.equal(JSON.stringify(st), przed, 'ekran się nie zmienia');
  assert.equal(bez(w), w, 'bez oglądania nic nie kopiuje');
});

test('PT13. „Nowa wyspa” nie zabiera poprzedniej: to, co stało w oknie, dostaje własne miejsce na półce, a okno pisze dalej pod nowym kluczem', async () => {
  const s = sklad(), gosc = { id: 'g', nazwa: 'E', umowa: 'okno/2' }, w1 = { id: 'w1', gosc, slad: 'a', znak: null };
  let zegar = 1e12;
  const p = utworzPamiecOkien({ sklad: s, zaChwile: () => 0, teraz: () => (zegar += 5000), zyje: (id) => id === 'w1' });
  await p.zapisz(w1, { m: 'pięć klocków' });
  const odlozenie = p.odloz(w1, 'odlozona'); // w tym samym kroku przychodzi już nowa wyspa
  const nowa = p.zapisz({ ...w1, slad: 'b' }, { m: 'nowa wyspa' });
  assert.equal(await odlozenie, true); await nowa;
  assert.deepEqual((await p.ostatni(w1)).state, { m: 'nowa wyspa' });
  assert.deepEqual((await p.niezapisane()).map((o) => o.okno), ['odlozona']);
  assert.deepEqual((await p.ostatni({ id: 'odlozona', gosc, tylkoSwoje: true })).state, { m: 'pięć klocków' });
  const po = utworzPamiecOkien({ sklad: s, zaChwile: () => 0, teraz: () => (zegar += 5000), zyje: (id) => id === 'w1' });
  assert.deepEqual((await po.wczytaj(w1)).state, { m: 'nowa wyspa' }, 'po przeładowaniu w oknie stoi nowa');
});

test('PT14. starsza Jaskinia spod /dom/ nie odbiera Startowi i Tworzeniu ustawień startowych, a to, co już odebrała, wraca', () => {
  const S15 = T('15-store.js'), kod = T('10-model.js') + S15.slice(0, S15.indexOf('/* ---------- windows of this card alone')) + '\nreturn { repair, presetLayout, validLayout, freshStore };';
  let nr = 0;
  const typy = Object.fromEntries(['mapa', 'puls', 'kataster', 'karta', 'zagraj', 'spis', 'gra', 'stan', 'rytm', 'wykres', 'zegar', 'ranking', 'rok', 'galezie', 'sciana', 'przestrzen', 'warsztat', 'wybor', 'notatki'].map((k) => [k, {}]));
  const X = new Function('clamp', 'TYPES', 'R', 'FRESH', 'uid', 'clone', 'localStorage', kod)((x, a, b) => Math.min(b, Math.max(a, x)), typy, { A: { name: 'A' } }, [{ name: 'A' }], (p) => p + (++nr).toString(36) + 'x', (x) => JSON.parse(JSON.stringify(x)), { getItem: () => null, setItem() {}, removeItem() {} });
  const st = X.freshStore();
  st.spaces.push({ id: 'start', name: 'Start', preset: 'start', purpose: '', L: X.presetLayout('start') }, { id: 'tworzenie', name: 'Moja pracownia', preset: 'tworzenie', purpose: '', L: X.presetLayout('tworzenie') },
    { id: 'u7', name: 'Mój układ', preset: null, purpose: '', L: X.presetLayout('sciana') }, { id: 's9', name: 'Start (kopia)', preset: 'start', purpose: '', L: X.presetLayout('start') });
  // to, co zapisuje starsza strona: nie zna dwóch układów ani okien Przestrzeń i Warsztat (pomiar Opusa czatu, 17 XII)
  const dawne = Object.fromEntries(Object.entries(typy).filter(([k]) => !['przestrzen', 'warsztat'].includes(k)));
  const zapis = JSON.parse(JSON.stringify(st));
  for (const sp of zapis.spaces) { assert.ok(X.validLayout(sp.L, dawne)); if (['start', 'tworzenie'].includes(sp.preset)) sp.preset = null; }
  assert.ok(Object.values(zapis.spaces.find((s) => s.id === 'tworzenie').L.wins).every((w) => w.type === 'wybor' && w.lost.type === 'warsztat'), 'zapis wygląda jak po starszej stronie');
  const po = X.repair(zapis), ma = (id) => po.spaces.find((s) => s.id === id);
  assert.deepEqual(['przeglad', 'granie', 'start', 'tworzenie'].map((id) => ma(id).preset), ['przeglad', 'granie', 'start', 'tworzenie']);
  assert.equal(ma('tworzenie').name, 'Moja pracownia', 'nazwa, którą dał on, zostaje');
  assert.deepEqual([Object.values(ma('tworzenie').L.wins).map((w) => w.type), Object.values(ma('start').L.wins).some((w) => w.type === 'przestrzen')], [['warsztat'], true], 'okna też wracają');
  assert.equal(ma('u7').preset, null, 'jego własny układ nie dostaje cudzego ustawienia startowego');
  assert.equal(ma('s9').preset, null, 'kopia ma własny identyfikator, więc jej nie zgadujemy');
});

test('PT15. malarz obrazków: kto nie zdążył, dostaje jeszcze jedną próbę na końcu kolejki; kto nie ma czego pokazać, nie jest pytany drugi raz; gra pod własnym adresem nie wczytuje się dla obrazka', async () => {
  const kod = P.slice(P.indexOf("const KEY_PRACE_OBRAZY"), P.indexOf('/* ---------- looking at a work')), pam = new Map(), obr = 'data:image/webp;base64,' + 'A'.repeat(40); let ramek = 0;
  const swiat = (adres, zachowanie) => { const proby = []; let slucha = null, zegary = [];
    const f = new Function('lsGet', 'lsSet', 'arr', 'pracaObrazOk', 'readGuests', 'guestNow', 'guestPath', 'liveFrame', 'goscSt', 'h', 'addEventListener', 'removeEventListener', 'guestLook', 'krojeDlaOkna', 'document', 'malyObraz', 't', 'setTimeout', kod + '\nreturn { pracaNarysuj };');
    const ramka = () => { ramek++; const okno = { postMessage: (m) => { if (m.type === 'portret?') { const w = zachowanie(proby.push(1)); if (w !== undefined) slucha({ source: okno, data: { jaskinia: 1, type: 'portret', blob: w } }); } } }; return { contentWindow: okno, addEventListener: (_, g) => queueMicrotask(g) }; };
    const api = f((k) => pam.get(k) ?? null, (k, v) => void pam.set(k, v), (x) => (Array.isArray(x) ? x : []), (o) => o === obr, async () => {}, () => ({ url: adres, tytul: 'N' }), (u) => /^\/gosc/.test(u), ramka, () => ({}), () => ({ remove() {} }), (_, g) => { slucha = g; }, () => {}, () => ({ type: 'look' }), () => ({ type: 'kroje', kroje: [] }), { hidden: false, body: { append() {} } }, async (b) => (b ? obr : null), (x) => x, (g, ms) => { zegary.push(setTimeout(g, ms / 100)); });
    return { proby, narysuj: (id) => api.pracaNarysuj({ id, wersja: 1, gosc: 'g' }, { a: 1 }) }; };
  const wolny = swiat('/gosc/a', (n) => (n === 1 ? undefined : 'blob')); assert.equal(await wolny.narysuj('wolny'), obr); assert.equal(wolny.proby.length, 2, 'druga próba po tej, która nie zdążyła');
  const lista = swiat('/gosc/b', () => null); assert.equal(await lista.narysuj('lista'), null); assert.equal(lista.proby.length, 1, 'narzędzie powiedziało, że obrazka nie ma');
  const przed = ramek, gra = swiat('https://jozzpoly.github.io/JV/', () => 'blob'); assert.equal(await gra.narysuj('gra'), null); assert.equal(ramek, przed, 'gra nie wczytuje się dla obrazka');
});
