// Próba ręki (24 XII 2026): grę zepsutą jednym modułem otwiera ktoś od nowa. Fable zmierzył rano, że była wtedy martwa dla każdego, dopóki ktoś nie cofnął.
// Trzy literówki: nawias bez pary, błąd przy starcie i błąd w pierwszej klatce. Za każdym razem gra ma jechać na poprzednim kawałku, pasek ma mówić, na którym
// i dlaczego, a poprawka ma wejść w biegu. node proby/okna/moduly-od-nowa.mjs <adres domu> <plik z wydrukiem domu> <folder na zrzuty>
import { readFileSync } from 'node:fs'; import { otworz, pauza } from '../reka/cdp.mjs';
const [, , DOM, WYDRUK, ZRZUTY] = process.argv, klucz = /Klucz agenta, tylko do tego domu: (\S+)/.exec(readFileSync(WYDRUK, 'utf8'))[1], H = { authorization: 'Bearer ' + klucz };
let ok = 0, raz = 0, nr = Date.now(); const spr = (n, tak, co) => { raz++; if (tak) ok++; console.log(tak ? 'TAK' : 'NIE', n, '— ' + JSON.stringify(co ?? null).slice(0, 420)); };
const post = async (droga, c) => (await fetch(DOM + '/api/srodowisko/' + droga, { method: 'POST', headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify({ op: 'odnowa-' + nr++, ...c }) })).json();
const STRONA = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><title>Kropka</title></head><body style="margin:0;background:#123"><canvas id="c" width="600" height="400"></canvas><script type="module">
import { tempo } from './tempo.js';
const p = await jk.praca({ nazwa: 'Kropka', poczatek: { barwa: '#ffcc44' } }), c = document.getElementById('c').getContext('2d'); let x = 0, klatek = 0;
function klatka() { x += tempo(p.stan); klatek++; c.fillStyle = '#123'; c.fillRect(0, 0, 600, 400); c.fillStyle = p.stan.barwa; c.fillRect(x % 600, 180, 40, 40); requestAnimationFrame(klatka); } klatka();
globalThis.PROBA = { x: () => x, klatek: () => klatek, tempo: () => tempo(p.stan) };
</script></body></html>`;
const TEMPO = (cialo, przed = '') => `// Tempo: ile kropka jedzie na klatkę\nexport const zywy = true;\n${przed}export const tempo = (s) => ${cialo};\n`;
const kod = (await (await fetch(`${DOM}/api/srodowisko/kod?op=o${nr++}`, { method: 'POST', headers: { ...H, 'content-type': 'text/html' }, body: STRONA })).json()).zapis, gra = (await post('ruch', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Kropka', opis: 'próba', kod, umowa: 'okno/3' } })).rzecz;
const zmien = async (tresc) => { const zapis = ((await (await fetch(DOM + '/api/srodowisko/moduly?rzecz=' + gra, { headers: H })).json()).moduly || []).find((m) => m.nazwa === 'tempo.js')?.zapis, o = await post('modul', { rzecz: gra, nazwa: 'tempo.js', tresc, ...(zapis ? { po: zapis } : {}) }); if (!o.ok) throw new Error(JSON.stringify(o)); return o; };
const J = await otworz({ szer: 1300, wys: 800, port: 9983, zrzuty: ZRZUTY, wolnoPisac: true }), G = await otworz({ szer: 390, wys: 844, port: 9984, zrzuty: ZRZUTY });
const w = async (X, k) => { try { return JSON.parse(await X.wRamce('/gosc/', `JSON.stringify((() => (${k}))() ?? null)`)); } catch { return null; } }, az = async (f, ms = 9000) => { const od = Date.now(); while (Date.now() - od < ms) { if (await f()) return Date.now() - od; await pauza(60); } return null; }, pasek = (X) => X.js(`[...document.querySelectorAll('.lv-newer')].filter((x) => x.offsetParent).map((x) => x.textContent).join(' | ')`);
try {
  await zmien(TEMPO('2')); await J.idz(DOM + '/__dom/wejdz'); await pauza(800);
  const ZLE = [['nawias bez pary', '// Tempo\nexport const zywy = true;\nexport const tempo = (s) => { return 3;\n', /tempo\.js:\d+/], ['błąd przy starcie', TEMPO('4', 'nieMaTakiejFunkcji();\n'), /tempo\.js:3: .*nieMaTakiejFunkcji/], ['błąd w pierwszej klatce', TEMPO('s.nie.ma'), /tempo\.js:3/]]; let dobre = 2;
  for (const [i, [nazwa, tresc, mowi]] of ZLE.entries()) {
    const o = await zmien(tresc); if (i === 0) spr('O1. dom mówi autorowi, który nawias nie ma pary', /nawias \{ z wiersza 3 nie ma pary/.test(o.uwaga || ''), o.uwaga);
    await Promise.all([J, G].map((X) => X.idz(DOM + '/rzecz/' + gra))); const [a, g] = await Promise.all([J, G].map((X) => az(async () => (await w(X, 'PROBA.klatek()')) > 20, 14000))); await pauza(400);
    spr(`O${i + 2}. ${nazwa}: gra otwarta od nowa jedzie na poprzednim kawałku, u właściciela i u gościa`, a !== null && g !== null && (await w(J, 'PROBA.tempo()')) === dobre && (await w(G, 'PROBA.tempo()')) === dobre, { a, g, tempo: await w(J, 'PROBA.tempo()') }); const s = await pasek(J); spr(`O${i + 2}b. pasek mówi, który i dlaczego, i nie proponuje wczytania tego samego`, /nie wstał/.test(s) && mowi.test(s) && !/wczytaj/.test(s), s); if (i === 0) await J.zrzut('od-nowa');
    dobre += 5; await zmien(TEMPO(String(dobre))); const weszlo = await az(async () => (await w(J, 'PROBA.tempo()')) === dobre, 9000), k = await w(J, 'PROBA.klatek()'); await pauza(1900); spr(`O${i + 2}c. poprawka wchodzi w biegu, a pasek już nie skarży`, weszlo !== null && (await w(J, 'PROBA.klatek()')) > k && !/nie wstał|błąd/.test(await pasek(J)), { weszlo, pasek: await pasek(J) });
  }
  await zmien(TEMPO('s.nie.ma')); await zmien('// Tempo\nexport const zywy = true;\nexport const tempo = (s) => (7;\n'); await J.idz(DOM + '/rzecz/' + gra); const t = await az(async () => (await w(J, 'PROBA.klatek()')) > 20, 20000); spr('O5. dwie zepsute treści z rzędu: okno cofa się dalej, do ostatniej, która wstaje', t !== null && (await w(J, 'PROBA.tempo()')) === dobre, { t, tempo: await w(J, 'PROBA.tempo()'), pasek: await pasek(J) });
} catch (e) { console.log('PRZERWANE', e.message); } finally { await Promise.all([J.zamknij(), G.zamknij()]); }
console.log(ok + '/' + raz); process.exit(0);
