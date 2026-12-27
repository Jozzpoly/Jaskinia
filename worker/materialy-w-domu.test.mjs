// Jego modele z „Materiałów” w domu (24 XII 2026, twarz/jaskinia/57c-materialy-w-domu.js; potrzeba 472): co idzie, co da się wziąć, co zostaje i co, gdy dom zamilknie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { naBase64 } from './pliki.mjs';
const f = readFileSync(new URL('../twarz/jaskinia/57c-materialy-w-domu.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const kod = /const MAT_ODCISK = [^\n]+/.exec(f)[0] + '\n' + /\/\* <mat-dom>[\s\S]*?<\/mat-dom> \*\//.exec(f)[0], sha = (x) => createHash('sha256').update(x).digest('hex');
class CzytaPlik { readAsDataURL(b) { b.arrayBuffer().then((x) => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(x).toString('base64'); this.onload(); }); } }
// stół: biblioteka jednej przeglądarki i dom, w którym leżą pliki
function stol({ pliki = {}, dom = [], strona = 500 } = {}) {
  const S = { wyslane: [], pobrane: [], wziete: [], pytan: 0, dom, milczy: 0, padnie: 0, nieMa: new Set() }, blob = (t) => new Blob([t]);
  const env = { bezSieci: (e) => String((e && e.message) || e), arr: (x) => (Array.isArray(x) ? x : []), OKNO_WGRYWA: 1500000, MAT_MODEL: /\.(gltf|glb|obj|bbmodel|vox)$/i, extOf: (n) => n.split('.').pop().toLowerCase(), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), hasMiejsce: () => true, FileReader: CzytaPlik, location: { href: 'https://dom.test/jaskinia/' }, sha256: async (b) => sha(Buffer.from(await b.arrayBuffer())), fileBlob: async (s) => { if (!(s in pliki)) throw new Error('brakuje zapisanego pliku'); return blob(pliki[s]); },
    rzGet: async (u) => { S.pytan++; if (S.milczy) return { status: S.milczy, d: { blad: 'pula' } }; const q = new URL(u, 'https://dom.test').searchParams, od = +(q.get('pomin') || 0); return { status: 200, d: { rzeczy: S.dom.slice(od, od + strona).map((x) => ({ id: x.id, cechy: { nazwa: x.nazwa, rozmiar: x.rozmiar, tresc: x.tresc } })), razem: S.dom.length } }; },
    plikDoDomu: async (u8, nazwa, gdzie, op) => { if (S.padnie && S.wyslane.length + 1 === S.padnie) throw new Error('koniec dobowej puli'); S.wyslane.push([nazwa, gdzie.obszar, op]); return 'nowa' + S.wyslane.length; }, fetch: async (u) => { const id = new URL(u).searchParams.get('rzecz'); S.pobrane.push(id); return S.nieMa.has(id) ? { ok: false, status: 404 } : { ok: true, blob: async () => blob('x') }; }, matImport: async ([p]) => { S.wziete.push(p.name); return { done: [{ id: p.name, name: p.name }], skipped: [] }; } };
  return Object.assign(S, new Function(...Object.keys(env), 'let MAT_DOM = null;\n' + kod + '\nreturn { matDom, matOdcisk, matZnaki, matRoznica, matZostaw, matWez, pamieta: () => MAT_DOM };')(...Object.values(env)));
}
const m = (id, name, tresc, r = {}) => ({ id, kind: 'model', name: name.replace(/\.\w+$/, ''), main: { name, size: tresc.length, sha: sha(tresc) }, deps: [], ...r }), wDomu = (id, nazwa, tresc) => ({ id, nazwa, rozmiar: tresc.length, tresc: sha('bajty/1\n' + Buffer.from(tresc).toString('base64')) }), pliki = (...t) => Object.fromEntries(t.map((x) => [sha(x), x]));
const roznica = async (S, lokalne, wszystkie = lokalne) => { const d = await S.matDom(true); return S.matRoznica(lokalne, wszystkie, d, await S.matZnaki(wszystkie, d)); };

test('MM1. dom i przeglądarka nazywają te same bajty tak samo, a kostka przesunięta o piksel (plik tej samej długości) to inny model i idzie do domu', async () => {
  const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz' }), a = 'kostka na 1', b = 'kostka na 2', S = stol({ pliki: pliki(a, b), dom: [wDomu('d1', 'kolo.bbmodel', a)] }), u8 = new TextEncoder().encode(a);
  assert.equal(await S.matOdcisk(sha(a)), (await r.przygotujZapis({ rodzaj: 'bajty/1', tresc: naBase64(u8), prywatne: true })).id); assert.equal(a.length, b.length);
  const x = await roznica(S, [m('m2', 'kolo.bbmodel', b)]); assert.deepEqual([x.doDomu.map((q) => q.id), x.stad.map((q) => [q.id, q.nowsza])], [['m2'], [['d1', true]]]); const y = await roznica(S, [m('m1', 'kolo.bbmodel', a)]); assert.deepEqual([y.doDomu, y.stad], [[], []]);
});
test('MM2. z domu wraca najnowsza wersja, a stara nie wisi jako „nie ma jej tutaj”; co ma pliki obok albo jest za duże, zostaje i ma nazwę', async () => {
  const S = stol({ pliki: pliki('v1', 'v2', 'inne'), dom: [wDomu('d2', 'Kolo.bbmodel', 'v2'), wDomu('d1', 'kolo.bbmodel', 'v1'), wDomu('r', 'rama.gltf', 'rama'), { id: 'o', nazwa: 'zdjecie.png', rozmiar: 3, tresc: 'x' }] });
  assert.deepEqual((await roznica(S, [])).stad.map((x) => [x.id, x.nowsza]), [['d2', false], ['r', false]]); // świeży telefon
  const v1 = m('m1', 'kolo.bbmodel', 'v1'), v2 = m('m2', 'kolo.bbmodel', 'v2', { root: 'm1', ver: 2 }); assert.deepEqual((await roznica(S, [v2], [v1, v2])).stad.map((x) => x.id), ['r']); assert.deepEqual((await roznica(S, [v1])).stad.map((x) => [x.id, x.nowsza]), [['d2', true], ['r', false]]);
  const r = await roznica(S, [m('a', 'Duze.bbmodel', 'inne'), m('b', 'kola.gltf', 'g', { deps: [{ name: 'kola.bin' }] }), { ...m('c', 'wielkie.glb', 'w'), main: { name: 'wielkie.glb', size: 1500001, sha: 'x' } }, m('d', 'ab.obj', 'q'), { id: 't', kind: 'tekstura', name: 't', main: { name: 't.png', size: 3, sha: 't' } }]);
  assert.deepEqual([r.doDomu.map((x) => x.name), r.zostaja.map((x) => x.name)], [['ab', 'Duze'], ['kola', 'wielkie']]);
});
test('MM3. dom, który milczy, to nie pusty dom: okno to mówi i pyta znowu; długi spis czyta się do końca', async () => {
  const S = stol({ dom: Array.from({ length: 7 }, (_, i) => wDomu('d' + i, 'm' + i + '.glb', 'tresc' + i)), strona: 3 }); S.milczy = 500; await assert.rejects(S.matDom(), /nie powiedział teraz, co w nim leży \(500\)/); assert.equal(S.pamieta(), null); S.milczy = 0;
  assert.equal((await S.matDom()).najnowsze.size, 7); assert.equal(S.pytan, 4); await S.matDom(); assert.equal(S.pytan, 4, 'drugi raz z pamięci');
});
test('MM4. wysyłka: na widok, pod swoją nazwą, każda treść raz na godzinę, a przerwana w połowie mówi, ile weszło, i dalej idzie od tego miejsca', async () => {
  const S = stol({ pliki: pliki('aa', 'bbb', 'cccc') }), l = [m('1', 'aa.glb', 'aa'), m('2', 'model.gltf', 'bbb', { name: 'kadłub · model' }), m('3', 'cc.obj', 'cccc')], kroki = []; S.padnie = 2;
  await assert.rejects(S.matZostaw(l, (...x) => kroki.push(x)), (e) => e.ile === 1 && /po 1 z 3: koniec dobowej puli/.test(e.message)); S.padnie = 0; S.dom = [wDomu('d', 'aa.glb', 'aa')]; assert.deepEqual(kroki, [[1, 3, 'aa'], [2, 3, 'kadłub · model']]);
  assert.equal(await S.matZostaw(l, () => {}), 3); assert.deepEqual(S.wyslane.map((x) => x.slice(0, 2)), [['aa.glb', null], ['kadłub · model.gltf', null], ['cc.obj', null]], 'to, co już leży, nie idzie drugi raz'); for (const [, , op] of S.wyslane) assert.match(op, /^mat-[0-9a-f]{32}-\d+$/);
  const drugi = stol({ pliki: pliki('aa') }); await drugi.matZostaw([l[0]], () => {}); assert.equal(drugi.wyslane[0][2], S.wyslane[0][2], 'ta sama treść to ta sama czynność, więc zgubiona odpowiedź nie robi dubla');
});
test('MM5. „weź wszystkie”: każdy wchodzi osobno, więc jeden, którego dom nie oddał, nie zabiera reszty; gdy nie oddaje żadnego, po pięciu koniec', async () => {
  const S = stol(), l = Array.from({ length: 9 }, (_, i) => ({ id: 'd' + i, nazwa: 'm' + i + '.glb' })); S.nieMa.add('d3'); const w = await S.matWez(l, () => {}); assert.deepEqual([w.done.length, w.nie, S.wziete.length], [8, ['m3.glb'], 8]);
  const Z = stol(); l.forEach((x) => Z.nieMa.add(x.id)); assert.equal((await Z.matWez(l, () => {})).nie.length, 5);
});
