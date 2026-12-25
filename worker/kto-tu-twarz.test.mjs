// „Na tej mapie” i „Stoi na: …” w menu okna (twarz/jaskinia/52n-kto-tu-stoi.js): z listy prac, którą dał dom, i ze sceny, która stoi w oknie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const plik = readFileSync(new URL('../twarz/jaskinia/52n-kto-tu-stoi.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), KOD = plik.slice(plik.indexOf('/* <kto-tu>'), plik.indexOf('/* </kto-tu> */'));
const id = (z) => z.repeat(26).slice(0, 26), MAPA = id('m'), AUTO = id('a'), DRON = id('d'), STEROWIEC = id('s'), INNA = id('i');
const P = (i, nazwa, wiecej = {}) => ({ id: i, nazwa, gosc: 'g-' + i[0], format: null, uzywa: [], z: null, od: 'Fable', jego: false, kiedy: 1, ...wiecej });
const LISTA = [P(MAPA, 'Duża wyspa', { format: 'mapa-klockow/2', jego: true }), P(AUTO, 'JV na wyspie', { uzywa: [MAPA, id('p')], jego: true }), P(DRON, 'Dron', { uzywa: [MAPA] }), P(STEROWIEC, 'Sterowiec', { uzywa: [MAPA] }), P(INNA, 'Mała wyspa', { format: 'mapa-klockow/2' })];
function twarz(lista, { zywe = [], ja = true } = {}) {
  const otwarte = [], pytano = [], S = { arr: (x) => (Array.isArray(x) ? x : []), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), PRACE: { lista }, praceCzytaj: () => { pytano.push(1); return Promise.resolve(lista); }, praceLista: () => lista || [], ZYWE: new Map(zywe.map((p, i) => [i, p])), zywaKto: (q) => (q.zamkniete ? [] : [{}]), guestNow: (g) => ({ tytul: 'Narzędzie ' + g.slice(2) }), miejsceJa: ja, ktoTuOtworz: (x, z) => otwarte.push([x.id, z]) };
  return { ...new Function(...Object.keys(S), KOD + '\nreturn { ktoTuMenu, ktoTuZwiazki, uzyteWScenie };')(...Object.values(S)), otwarte, pytano };
}
const okno = (d, stan = {}, format = null) => ({ d: { stan }, dom: d ? { id: d } : null, format }), napisy = (m) => m.map((x) => (x.sep ? '—' : x.head ? '# ' + x.head : x.note ? '… ' + x.note : x.label));

test('KT1. mapa mówi, co na niej stoi, a klik otwiera maszynę przy oknie, z którego pytał', () => {
  const T = twarz(LISTA), m = T.ktoTuMenu('w1', okno(MAPA, { kolumny: {} }, 'mapa-klockow/2')); assert.deepEqual(napisy(m), ['—', '# Na tej mapie', 'JV na wyspie', 'Dron', 'Sterowiec']); assert.deepEqual(m.slice(2).map((x) => x.desc), ['Narzędzie a · Ty', 'Narzędzie d · Fable', 'Narzędzie s · Fable']);
  m[3].act(); assert.deepEqual(T.otwarte, [[DRON, 'w1']]);
});
test('KT2. maszyna mówi, na czym stoi, ze sceny w oknie, więc także zaraz po zmianie mapy, zanim dom o niej usłyszy', () => {
  const T = twarz(LISTA); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(AUTO, { swiat: { mapa: MAPA } }))), ['—', 'Stoi na: Duża wyspa']); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(AUTO, { swiat: { mapa: INNA } }))), ['—', 'Stoi na: Mała wyspa']); assert.deepEqual(T.ktoTuMenu('w', okno(AUTO, { swiat: {} })), []);
  assert.deepEqual(napisy(T.ktoTuMenu('w', okno(null, { mapa: MAPA }))), ['—', 'Stoi na: Duża wyspa'], 'praca, która jest tylko w tej przeglądarce, też'); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(AUTO, { silnik: DRON }))), ['—', 'Używa: Dron']);
});
test('KT3. auto w oknie obok, właśnie przestawione, jest na tej mapie od razu, a z poprzedniej znika', () => {
  const zywe = [okno(DRON, { swiat: { mapa: INNA } })], T = twarz(LISTA, { zywe }); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(INNA, {}, 'mapa-klockow/2'))), ['—', '# Na tej mapie', 'Dron']); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(MAPA, {}, 'mapa-klockow/2'))), ['—', '# Na tej mapie', 'JV na wyspie', 'Sterowiec']);
  // praca, w której budują razem, nie jest jego (dom: null), tylko ma źródło w domu; tak stoi u niego auto agenta. Dawna wersja, na którą tylko patrzy, niczego nie przestawia
  const wspolna = (dawna) => [{ ...okno(null, { swiat: { mapa: INNA } }), zrodlo: { id: DRON, ...(dawna ? { dawna: true } : {}) } }], m = (l) => napisy(twarz(LISTA, { zywe: l }).ktoTuMenu('w', okno(MAPA, {}, 'mapa-klockow/2'))); assert.deepEqual(m(wspolna(false)), ['—', '# Na tej mapie', 'JV na wyspie', 'Sterowiec']); assert.equal(m(wspolna(true)).length, 5);
});
// Fable, 25 XII: auto otwarte z menu mapy i zamknięte, a potem przestawione na inną wyspę w drugiej karcie, stało na tej mapie aż do odświeżenia strony
test('KT6. praca, której okno jest już zamknięte, nie zasłania tego, co wie dom', () => {
  const lista = LISTA.map((x) => (x.id === DRON ? { ...x, uzywa: [INNA] } : x)), stara = { ...okno(DRON, { swiat: { mapa: MAPA } }), zamkniete: true }, m = (zywe, mapa) => napisy(twarz(lista, { zywe }).ktoTuMenu('w', okno(mapa, {}, 'mapa-klockow/2')));
  assert.deepEqual(m([stara], MAPA), ['—', '# Na tej mapie', 'JV na wyspie', 'Sterowiec']); assert.deepEqual(m([stara], INNA), ['—', '# Na tej mapie', 'Dron']); assert.deepEqual(m([{ ...stara, zamkniete: false }], MAPA), ['—', '# Na tej mapie', 'JV na wyspie', 'Dron', 'Sterowiec'], 'w otwartym oknie liczy się okno');
});
test('KT4. wersja agenta położona obok pracy nie jest drugą maszyną; gdy samej pracy już tu nie ma, wersja się pokazuje', () => {
  const v = P(id('v'), 'JV, wersja Muse', { uzywa: [MAPA], z: AUTO }), T = twarz([...LISTA, v]); assert.deepEqual(T.ktoTuZwiazki([...LISTA, v], MAPA).stoja.map((x) => x.nazwa), ['JV na wyspie', 'Dron', 'Sterowiec']);
  assert.deepEqual(T.ktoTuZwiazki([...LISTA.filter((x) => x.id !== AUTO), v], MAPA).stoja.map((x) => x.nazwa), ['Dron', 'Sterowiec', 'JV, wersja Muse']);
});
test('KT5. pętla, praca nieznana domowi, tłum na jednej mapie i lista, której jeszcze nie ma', () => {
  const dwie = [P(MAPA, 'Mapa', { format: 'mapa-klockow/2', uzywa: [AUTO] }), P(AUTO, 'Auto', { uzywa: [MAPA] })], T = twarz(dwie); assert.deepEqual(napisy(T.ktoTuMenu('w', okno(MAPA, { a: AUTO }, 'mapa-klockow/2'))), ['—', '# Na tej mapie', 'Auto', '—', 'Używa: Auto']);
  const tlum = [LISTA[0], ...Array.from({ length: 40 }, (_, i) => P(String(i).padStart(26, '0'), 'Gość ' + i, { uzywa: [MAPA] }))], m = napisy(twarz(tlum, { ja: false }).ktoTuMenu('w', okno(MAPA, {}, 'mapa-klockow/2'))); assert.equal(m.length, 9); assert.equal(m.at(-1), '… i jeszcze 34: są w Warsztacie');
  const N = twarz(null); assert.deepEqual(N.ktoTuMenu('w', okno(MAPA)), []); assert.equal(N.pytano.length, 1, 'i pyta o nią dom'); const kolo = {}; kolo.ja = kolo; assert.deepEqual(N.uzyteWScenie(kolo), []); assert.deepEqual(N.uzyteWScenie({ a: MAPA, b: 'przy ' + MAPA, [DRON]: 1 }), [MAPA, DRON]);
  assert.deepEqual(napisy(twarz(LISTA).ktoTuMenu('w', okno(MAPA))), ['—', '# Na tej mapie', 'JV na wyspie', 'Dron', 'Sterowiec'], 'format z listy, gdy okno go nie podało'); assert.equal(napisy(twarz([P(MAPA, 'Koło'), LISTA[1]]).ktoTuMenu('w', okno(MAPA)))[1], '# Używają tego');
});
