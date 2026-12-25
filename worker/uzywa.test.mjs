// Praca wie, czego używa, a rzecz użyta wie, kto jej używa (worker/uzywa.mjs, 24 XII 2026). Dom czyta to sam ze sceny; nikt niczego nie dopisuje.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { stronaRzeczy } from './opis.mjs';
import { uzyteWStanie, UZYWA_NAJWIECEJ } from './uzywa.mjs';

const TEN_SAM_KSZTALT = 'z'.repeat(26); // wygląda jak id, a takiej rzeczy w domu nie ma
async function dom() {
  let t = Date.UTC(2026, 11, 24, 22, 0, 0), n = 0; const sql = sqlZNode(), pytania = [], licz = { exec: (q, ...p) => { pytania.push(q); return sql.exec(q, ...p); } };
  const r = new Rdzen(licz, { wlasciciel: 'jozz', teraz: () => (t += 1000) }), s = new Srodowisko(r); await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a'] }));
  const D = { s, r, licz, pytania, nowe: r.meta('obszar_nowe') };
  D.ruch = async (kto, c) => { const w = await s.ruch(kto, { op: 'uzywa-' + String(++n).padStart(5, '0'), ...c }); assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  D.obszar = async (nazwa, widzi) => (await D.ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, ile_wolno: 'prowadzic', widzi } })).rzecz;
  D.jawny = await D.obszar('Jawny', 'wszyscy'); D.prywatny = await D.obszar('Tylko on', 'wlasciciel');
  const k = (await s.kod('jozz', '<!doctype html><title>N</title>', { op: 'uzywa-kod-1' })).zapis; D.gosc = (await D.ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', obszar: D.jawny, cechy: { nazwa: 'Auto z części', opis: 'gra', kod: k, umowa: 'okno/3' } })).rzecz;
  D.praca = async (nazwa, stan, { obszar = D.jawny, kto = 'jozz', ...wiecej } = {}) => (await D.ruch(kto, { co: 'poloz', rodzaj: 'siedlisko/1', obszar, cechy: { nazwa, gosc: D.gosc, ...(stan === undefined ? {} : { stan }), ...wiecej } })).rzecz;
  D.zmien = async (id, zmiany, kto = 'jozz') => D.ruch(kto, { co: 'poloz', rodzaj: 'siedlisko/1', rzecz: id, wersja: s.rzecz(id).wersja, zmiany });
  D.pod = async (kto, sciezka) => (await obsluzSrodowisko(s, new Request('https://proba.example' + sciezka, { headers: { 'x-kto': kto } }))).json();
  D.rzecz = (kto, id) => D.pod(kto, '/api/srodowisko/rzecz?id=' + id); D.lista = async (kto) => Object.fromEntries((await D.pod(kto, '/api/srodowisko/spis?rodzaj=siedlisko/1&pola=id,cechy.nazwa,uzywa')).rzeczy.map((x) => [x.cechy.nazwa, x.uzywa]));
  D.uzywaja = async (kto, id) => (await D.rzecz(kto, id)).wskazuja.filter((x) => x.cecha === 'uzywa').map((x) => x.od).sort();
  return D;
}
const MAPA = { rozmiar: 4, kolumny: { '0,0': 'zt' } }, AUTO = (mapa, wiecej = {}) => ({ swiat: { mapa, grawitacja: 9.8 }, czesci: [{ id: 'k1', typ: 'kolo' }], ...wiecej });

test('U1. auto trzyma id mapy w scenie, więc mapa wie, co na niej stoi, a auto, na czym; nazwa pola nie ma znaczenia', async () => {
  const D = await dom(), mapa = await D.praca('Duża wyspa', MAPA, { format: 'mapa-klockow/2' }), model = await D.praca('Koło', { b: 1 });
  const auto = await D.praca('Auto', AUTO(mapa, { czesci: [{ id: 'k1', plik: model }, { id: 'k2', plik: model }] })), gra = await D.praca('Gra, której nikt nie zna', { gdzies: { gleboko: [1, [mapa]] } }), klucz = await D.praca('Id jako nazwa pola', { sasiedzi: { [mapa]: { odleglosc: 3 } } });
  assert.deepEqual(await D.uzywaja('jozz', mapa), [auto, gra, klucz].sort()); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [mapa, model]); assert.equal('uzywa' in (await D.rzecz('jozz', mapa)), false, 'mapa niczego nie używa i nic o tym nie mówi');
  assert.deepEqual(await D.lista('jozz'), { 'Duża wyspa': undefined, Koło: undefined, Auto: [mapa, model], 'Gra, której nikt nie zna': [mapa], 'Id jako nazwa pola': [mapa] });
  const tekst = String(stronaRzeczy(D.s.dla('jozz'), auto, { kto: 'jozz' })), oMapie = String(stronaRzeczy(D.s.dla('jozz'), mapa, { kto: 'jozz' })); assert.match(tekst, /CZEGO UŻYWA \(2;/); assert.match(tekst, /Duża wyspa \[siedlisko\/1\] -> \/rzecz\//); assert.match(oMapie, /Auto \[siedlisko\/1\] używa jej w swojej scenie/);
});
test('U2. wzmianka, link, obcy napis tej samej długości i własne id to nie użycie', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), auto = await D.praca('Auto', { opis: 'stoi na ' + mapa, link: 'https://dom/rzecz/mapa-' + mapa, cytat: 'mówi "' + mapa + '" i jedzie', czesc: TEN_SAM_KSZTALT, duze: mapa.toUpperCase() });
  assert.equal((await D.rzecz('jozz', auto)).uzywa, undefined); assert.equal(D.s.q(`SELECT COUNT(*) AS ile FROM odniesienia WHERE cecha = 'uzywa'`)[0].ile, 0, 'nic nie leży w spisie na zapas');
  await D.zmien(auto, { stan: { ja: auto, mapa } }); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [mapa], 'sama siebie nie używa');
});
test('U3. rzecz zamknięta brzmi tak samo jak nieistniejąca: gość ani agent nie dowie się, że jest, w żadną stronę', async () => {
  const D = await dom(), tajna = await D.praca('Tajna mapa', MAPA, { obszar: D.prywatny }), jawna = await D.praca('Jawna mapa', MAPA), auto = await D.praca('Auto', AUTO(tajna)), jego = await D.praca('Tajne auto', AUTO(jawna), { obszar: D.prywatny }), puste = await D.praca('Auto znikąd', AUTO(TEN_SAM_KSZTALT));
  assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [tajna], 'on widzi'); assert.deepEqual(await D.uzywaja('jozz', jawna), [jego]);
  for (const kto of ['', 'agent-a']) {
    const a = await D.rzecz(kto, auto), p = await D.rzecz(kto, puste), bez = (o) => Object.keys(o).sort().join(); assert.equal(bez(a), bez(p), 'odpowiedź ma te same pola co przy id, którego nie ma'); assert.equal(a.uzywa, undefined);
    assert.deepEqual(await D.lista(kto), { Auto: undefined, 'Auto znikąd': undefined, 'Jawna mapa': undefined }); assert.deepEqual(await D.uzywaja(kto, jawna), []); assert.equal((await D.rzecz(kto, jawna)).wskazuja_wiecej, undefined);
    assert.equal(D.s.dla(kto || null).uzywane([auto, jego, tajna]).size, 0, 'także pytane wprost o pracę, której nie widzi'); assert.doesNotMatch(String(stronaRzeczy(D.s.dla(kto || null), auto, { kto: kto || null })), /Tajna mapa|CZEGO UŻYWA/);
  }
});
test('U4. zmiana mapy, cofnięcie, odłożenie i powrót: spis idzie za sceną, a scena jest jedynym źródłem', async () => {
  const D = await dom(), a = await D.praca('Wyspa A', MAPA), b = await D.praca('Wyspa B', MAPA), auto = await D.praca('Auto', AUTO(a)), kopia = (await D.ruch('jozz', { co: 'kopiuj', rzecz: auto })).rzecz;
  assert.deepEqual(await D.uzywaja('jozz', a), [auto, kopia].sort(), 'kopia to druga maszyna na tej samej mapie'); await D.zmien(auto, { stan: AUTO(b) }); assert.deepEqual([await D.uzywaja('jozz', a), await D.uzywaja('jozz', b)], [[kopia], [auto]]);
  await D.ruch('jozz', { co: 'cofnij', rzecz: auto, wersja: D.s.rzecz(auto).wersja }); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [a]);
  await D.ruch('jozz', { co: 'odloz', rzecz: a, wersja: D.s.rzecz(a).wersja, powod: 'próba' }); assert.equal((await D.rzecz('jozz', auto)).uzywa, undefined, 'odłożonej mapy auto nie pokazuje'); await D.ruch('jozz', { co: 'przywroc', rzecz: a, wersja: D.s.rzecz(a).wersja }); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [a], 'wraca sama');
  await D.zmien(auto, { nazwa: 'Auto po zmianie nazwy' }); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa, [a]); assert.deepEqual(D.s.q(`SELECT cel FROM odniesienia WHERE od = ? AND cecha = 'uzywa'`, auto).map((w) => w.cel), [a]);
});
test('U5. pętla: auto trzyma w scenie mapę, a mapa auto; każda strona widzi tylko sąsiada i nic nie krąży', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), auto = await D.praca('Auto', AUTO(mapa)); await D.zmien(mapa, { stan: { ...MAPA, garaz: [auto] } });
  assert.deepEqual([(await D.rzecz('jozz', auto)).uzywa, (await D.rzecz('jozz', mapa)).uzywa], [[mapa], [auto]]); assert.deepEqual([await D.uzywaja('jozz', auto), await D.uzywaja('jozz', mapa)], [[mapa], [auto]]);
});
test('U6. zapis pracy, w której nic się nie przestawiło, nie rusza spisu odniesień ani razu', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), auto = await D.praca('Auto', AUTO(mapa)), pisane = () => D.pytania.filter((q) => /^\s*(INSERT INTO|DELETE FROM) odniesienia/.test(q)).length; let z = pisane();
  for (let i = 0; i < 5; i++) await D.zmien(auto, { stan: AUTO(mapa, { obroty: i }) }); assert.equal(pisane() - z, 0, 'pięć zapisów jazdy'); z = pisane(); await D.zmien(auto, { stan: AUTO(null) }); assert.equal(pisane() - z, 1, 'zejście z mapy to jeden wiersz mniej');
});
test('U7. prace sprzed tej zmiany dom czyta raz, przy pierwszym starcie, i żadnej nie zapisuje od nowa; drugi start nie robi nic', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), auto = await D.praca('Auto', AUTO(mapa)), wersje = [mapa, auto].map((x) => D.s.rzecz(x).wersja), akt = D.r.ostatniNr();
  D.licz.exec(`DELETE FROM odniesienia WHERE cecha = 'uzywa'`); D.r.ustawMeta('spis:lezy_z', '3'); assert.equal((await D.rzecz('jozz', auto)).uzywa, undefined, 'tak stał dom do 24 XII');
  const s2 = new Srodowisko(D.r); assert.deepEqual(s2.uzywane([auto]).get(auto), [mapa]); assert.deepEqual([[mapa, auto].map((x) => s2.rzecz(x).wersja), D.r.ostatniNr()], [wersje, akt], 'żadnej nowej wersji ani aktu');
  const ile = D.pytania.length; new Srodowisko(D.r); assert.ok(!D.pytania.slice(ile).some((q) => /odniesienia/.test(q) && !/^\s*CREATE/.test(q)), 'drugi raz nie czyta ani jednej pracy');
});
test('U8. spis odbudowany z dziennika mówi to samo co liczony na bieżąco', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), tajna = await D.praca('Tajna', MAPA, { obszar: D.prywatny }), auto = await D.praca('Auto', AUTO(mapa, { druga: tajna })); await D.praca('Wersja agenta', AUTO(mapa), { kto: 'agent-a', obszar: D.nowe, z: auto });
  const obraz = () => D.s.q(`SELECT od, cecha, cel FROM odniesienia ORDER BY od, cecha, cel`), przed = obraz(); assert.ok(przed.filter((w) => w.cecha === 'uzywa').length === 3); D.s.przebuduj(); assert.deepEqual(obraz(), przed);
});
test('U9. duża scena leży w osobnym zapisie i też mówi, czego używa; raz przeczytana nie czyta się drugi raz', async () => {
  const D = await dom(), mapa = await D.praca('Mapa', MAPA), duza = JSON.stringify({ kolumny: Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [i + ',0', 'zzzt'])), garaz: mapa }); assert.ok(duza.length > 65536);
  const w = await obsluzSrodowisko(D.s, new Request('https://proba.example/api/srodowisko/bajty?op=uzywa-bajty-1&pula=stan', { method: 'POST', headers: { 'x-kto': 'jozz', 'content-type': 'application/octet-stream' }, body: duza })), b = await w.json(); assert.equal(b.ok, true, JSON.stringify(b));
  const id = await D.praca('Duża scena', undefined, { stan_zapis: b.zapis || b.odcisk || b.tresc }); assert.deepEqual((await D.rzecz('jozz', id)).uzywa, [mapa]); const ile = D.pytania.filter((q) => /SELECT rodzaj, tresc FROM zapisy WHERE id = \?/.test(q)).length; D.s._uzyteWPracy(id, D.s.rzecz(id).cechy); assert.equal(D.pytania.filter((q) => /SELECT rodzaj, tresc FROM zapisy WHERE id = \?/.test(q)).length, ile, 'z pamięci');
});
test('U10. scena pełna cudzych napisów i setek rzeczy ma granicę, a pierwsze ze sceny wchodzą', async () => {
  const D = await dom(), l = []; for (let i = 0; i < UZYWA_NAJWIECEJ + 6; i++) l.push(await D.praca('M' + i, { i })); const obce = Array.from({ length: 1200 }, (_, i) => 'q' + String(i).padStart(25, '0'));
  const auto = await D.praca('Magazyn', { obce, l }); assert.deepEqual((await D.rzecz('jozz', auto)).uzywa.slice().sort(), l.slice(0, UZYWA_NAJWIECEJ).sort()); assert.deepEqual(uzyteWStanie(undefined), []); assert.deepEqual(uzyteWStanie('nie json "' + l[0] + '"'), [l[0]]);
});
test('U11. rzecz, która nie mieści się w spisie, nie znika po cichu: praca mówi, ile ich jeszcze stoi w scenie, i liczy tylko te, które czytający widzi', async () => {
  const D = await dom(), l = []; for (let i = 0; i < UZYWA_NAJWIECEJ; i++) l.push(await D.praca('M' + i, { i })); const auto = await D.praca('Magazyn', { l }), pytaj = async (kto) => { const r = await D.rzecz(kto, auto); return [(r.uzywa || []).length, r.uzywa_wiecej]; };
  assert.deepEqual(await pytaj('jozz'), [UZYWA_NAJWIECEJ, undefined], 'dokładnie tyle, ile mieści spis: nic nie brakuje'); assert.doesNotMatch(String(stronaRzeczy(D.s.dla('jozz'), auto, { kto: 'jozz' })), /i jeszcze/);
  const jawna = await D.praca('Sześćdziesiąta piąta', { a: 1 }), tajna = await D.praca('Tajna', { a: 1 }, { obszar: D.prywatny }); await D.zmien(auto, { stan: { l: [...l, jawna] } }); assert.deepEqual(await pytaj('jozz'), [UZYWA_NAJWIECEJ, 1]);
  await D.zmien(auto, { stan: { l: [...l, tajna, jawna, TEN_SAM_KSZTALT] } }); assert.deepEqual([await pytaj('jozz'), await pytaj('agent-a'), await pytaj('')], [[UZYWA_NAJWIECEJ, 2], [UZYWA_NAJWIECEJ, 1], [UZYWA_NAJWIECEJ, 1]], 'o zamkniętej wie tylko on'); assert.match(String(stronaRzeczy(D.s.dla('jozz'), auto, { kto: 'jozz' })), new RegExp(`CZEGO UŻYWA \\(${UZYWA_NAJWIECEJ} i jeszcze 2`));
  await D.ruch('jozz', { co: 'odloz', rzecz: jawna, wersja: D.s.rzecz(jawna).wersja, powod: 'próba' }); assert.deepEqual([await pytaj('jozz'), await pytaj('agent-a')], [[UZYWA_NAJWIECEJ, 1], [UZYWA_NAJWIECEJ, undefined]], 'odłożona nie liczy się nikomu');
  await D.ruch('jozz', { co: 'odloz', rzecz: l[0], wersja: D.s.rzecz(l[0]).wersja, powod: 'próba' }); assert.deepEqual(await pytaj('jozz'), [UZYWA_NAJWIECEJ - 1, 1], 'pełny spis z jedną odłożoną dalej jest pełny'); assert.equal(D.s.q(`SELECT COUNT(*) AS ile FROM odniesienia WHERE cecha = 'uzywa'`)[0].ile, UZYWA_NAJWIECEJ, 'granica zapisu zostaje');
});
