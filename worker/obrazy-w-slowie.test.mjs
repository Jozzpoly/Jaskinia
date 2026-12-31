// Obraz w słowie (26 XII 2026, Opus Code): słowo niesie pliki domu i rysunek pisany tekstem. Dom pilnuje granic i widoczności, a skrzynka mówi agentowi, że jest co zobaczyć.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { obsluzSrodowisko } from './srodowisko-http.mjs';
import { NAJDLUZSZY_RYSUNEK, NAJWIECEJ_PLIKOW_SLOWA } from './pliki.mjs';

const SVG = '<svg viewBox="0 0 80 40"><rect width="80" height="40" fill="#123"/></svg>', PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 1, 2, 3]);
async function swiat() {
  let t = Date.UTC(2026, 11, 26, 2, 0, 0), nr = 0;
  const s = new Srodowisko(new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) })); await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const op = () => 'obraz-proba-' + nr++, ok = (w) => { assert.equal(w.ok, true, JSON.stringify(w)); return w; };
  const poloz = (kto, rodzaj, cechy, reszta = {}) => s.ruch(kto, { op: op(), co: 'poloz', rodzaj, cechy, ...reszta });
  const kanal = ok(await poloz('jozz', 'kanal/1', { nazwa: 'Obrazy' })).rzecz, slowo = (kto, cechy) => poloz(kto, 'slowo/1', { tresc: 'Popatrz.', dotyczy: [kanal], ...cechy });
  const plik = async (kto, cechy = {}, reszta = {}) => ok(await poloz(kto, 'plik/1', { nazwa: 'zrzut.png', typ: 'image/png', rozmiar: PNG.length, tresc: ok(await s.bajty(kto, PNG, { op: op() })).zapis, ...cechy }, reszta)).rzecz;
  const czytaj = async (sciezka, kto) => obsluzSrodowisko(s, new Request('https://proba.example' + sciezka, { headers: kto ? { 'x-kto': kto } : {} }));
  return { s, ok, poloz, slowo, plik, czytaj, kanal };
}

test('OB1. słowo z obrazem: agent widzi je w skrzynce razem z drogą do bajtów, a bajty czyta też gość', async () => {
  const { ok, slowo, plik, czytaj } = await swiat(), id = await plik('jozz'), w = ok(await slowo('jozz', { pliki: [id], wola: ['agent-a'] })); assert.ok(!w.nieznane?.length, 'kształt zna cechę pliki');
  const sk = (await (await czytaj('/api/srodowisko/skrzynka?od=0', 'agent-a')).json()).slowa.find((x) => x.rzecz === w.rzecz); assert.deepEqual(sk.pliki, [id]); assert.match(sk.jak_zobaczyc, /bajty\?rzecz=/);
  const b = await czytaj('/api/srodowisko/bajty?rzecz=' + id, null); assert.equal(b.status, 200); assert.equal(b.headers.get('content-type'), 'image/png'); assert.deepEqual(new Uint8Array(await b.arrayBuffer()), PNG);
});
test('OB2. rysunek pisany tekstem wchodzi cały, a skrzynka podaje tylko jego długość; to, co nie jest całym SVG albo jest za długie, odpada ze zdaniem', async () => {
  const { s, ok, slowo, czytaj } = await swiat(), w = ok(await slowo('agent-a', { rysunek: SVG, wola: ['agent-b'] })); assert.equal(s.rzecz(w.rzecz).cechy.rysunek, SVG);
  const sk = (await (await czytaj('/api/srodowisko/skrzynka?od=0', 'agent-b')).json()).slowa.find((x) => x.rzecz === w.rzecz); assert.match(sk.rysunek, new RegExp(`${SVG.length} znaków`)); assert.ok(!sk.rysunek.includes('<svg'));
  for (const [rysunek, co] of [['<p>nie</p>', /całym rysunkiem SVG/], ['patrz: ' + SVG, /całym rysunkiem SVG/], [SVG + ' koniec', /całym rysunkiem SVG/], ['<svg>' + ' '.repeat(NAJDLUZSZY_RYSUNEK) + '</svg>', /najwyżej 40000/]]) { const x = await slowo('agent-a', { rysunek }); assert.equal(x.status, 422); assert.match(x.blad, co); }
});
test('OB3. pliki: tylko istniejące plik/1, najwyżej dwanaście; cudzy plik z zamkniętego obszaru brzmi jak plik, którego nie ma', async () => {
  const { ok, poloz, slowo, plik, kanal } = await swiat(), id = await plik('agent-a');
  assert.equal((await slowo('agent-a', { pliki: [kanal] })).status, 422); assert.equal((await slowo('agent-a', { pliki: ['0'.repeat(26)] })).status, 422);
  assert.match((await slowo('agent-a', { pliki: Array(NAJWIECEJ_PLIKOW_SLOWA + 1).fill(id) })).blad, /najwyżej 12/); ok(await slowo('agent-a', { pliki: Array(NAJWIECEJ_PLIKOW_SLOWA).fill(id) }));
  const zamkniety = ok(await poloz('jozz', 'obszar/1', { nazwa: 'Tylko moje', widzi: 'wlasciciel' })).rzecz, tajny = await plik('jozz', {}, { obszar: zamkniety });
  const x = await slowo('agent-a', { pliki: [tajny] }); assert.equal(x.status, 422); assert.match(x.blad, /nie ma rzeczy/);
});
test('OB4. twarz: rysunek staje się tylko adresem obrazu, obcy tekst niczym, a tekst skopiowany razem z obrazem zostaje tekstem', () => {
  const f = readFileSync(new URL('../twarz/jaskinia/55j-obrazy.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), kod = /\/\* <obrazy>[\s\S]*?<\/obrazy> \*\//.exec(f)[0];
  const S = new Function('OB_RYSUNEK_ZNAKOW', kod + '\nreturn { obAdresRysunku, obZeSlowa, obZSchowka };')(NAJDLUZSZY_RYSUNEK), id = 'a'.repeat(26);
  const a = S.obAdresRysunku(SVG); assert.ok(a.startsWith('data:image/svg+xml')); assert.match(decodeURIComponent(a), /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="80" height="40" viewBox/); assert.equal(S.obAdresRysunku('<img src=x onerror=1>'), null); assert.equal(S.obAdresRysunku('<svgx></svgx>'), null);
  assert.deepEqual(S.obZeSlowa({ pliki: [id, 'zly', 7], rysunek: SVG }, 's').map((x) => [x.plik, x.nr, x.ile]), [[id, 1, 2], [null, 2, 2]]); assert.deepEqual(S.obZeSlowa({ tresc: 'x' }), []);
  const obraz = { type: 'image/png' }, sch = (tekst, files) => ({ getData: () => tekst, files }); assert.deepEqual(S.obZSchowka(sch('', [obraz, { type: 'text/plain' }])), [obraz]); assert.deepEqual(S.obZSchowka(sch('zdanie z Worda', [obraz])), []); assert.deepEqual(S.obZSchowka(null), []);
  const mp4 = { type: 'video/mp4' }, webm = { type: 'video/webm' }, mov = { type: 'video/quicktime' };
  assert.deepEqual(S.obZSchowka(sch('', [mp4, webm, mov])), [mp4, webm]);
  assert.deepEqual(S.obZSchowka(sch('tekst z wideo', [mp4])), []);
});

test('OB5. słowo z krótkim wideo MP4/WebM i rozpoznawanie bajtów w twarzy (MP4, WebM, AVIF)', async () => {
  const { ok, slowo, plik, czytaj } = await swiat();
  const MP4 = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 2, 0]);
  const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 0, 0, 0]);
  const AVIF = new Uint8Array([0, 0, 0, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]);
  const id = await plik('jozz', { nazwa: 'dab.mp4', typ: 'video/mp4', rozmiar: MP4.length, tresc: ok(await (await swiat()).s.bajty('jozz', MP4, { op: 'ob5-noop' })).zapis }).catch(() => null);
  assert.equal(id, null, 'odcisk z innego świata nie przechodzi');
  // prawdziwy plik w tym świecie
  const sw = await swiat();
  const z = sw.ok(await sw.s.bajty('jozz', MP4, { op: 'ob5-mp4-b' }));
  const pid = sw.ok(await sw.poloz('jozz', 'plik/1', { nazwa: 'dab.mp4', typ: 'video/mp4', rozmiar: MP4.length, tresc: z.zapis })).rzecz;
  const w = sw.ok(await sw.slowo('jozz', { pliki: [pid], wola: ['agent-a'] }));
  const b = await sw.czytaj('/api/srodowisko/bajty?rzecz=' + pid, null);
  assert.equal(b.status, 200); assert.equal(b.headers.get('content-type'), 'video/mp4'); assert.equal(b.headers.get('accept-ranges'), 'bytes');
  assert.ok(w.rzecz);
  // oknoTypPliku w 52d-okno-rzecz.js: rozróżnia MP4, WebM i AVIF, a NIE przepuszcza HEIC/MIF1/M4A/QT jako video/mp4 (ochrona metadanych zdjęć z telefonu)
  const f = readFileSync(new URL('../twarz/jaskinia/52d-okno-rzecz.js', import.meta.url), 'utf8');
  const linia = /const oknoTypPliku = [^\n]+/.exec(f)[0];
  const oknoTypPliku = new Function(linia + '\nreturn oknoTypPliku;')();
  const ftyp = (marka) => new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, ...[...marka].map((c) => c.charCodeAt(0))]);
  assert.equal(oknoTypPliku(MP4), 'video/mp4');
  assert.equal(oknoTypPliku(ftyp('mp42')), 'video/mp4');
  assert.equal(oknoTypPliku(ftyp('avc1')), 'video/mp4');
  assert.equal(oknoTypPliku(WEBM), 'video/webm');
  assert.equal(oknoTypPliku(AVIF), 'image/avif');
  for (const obca of ['heic', 'mif1', 'M4A ', 'qt  ']) {
    assert.equal(oknoTypPliku(ftyp(obca)), 'application/octet-stream', 'marka ' + obca + ' nie może wejść jako video/mp4');
  }
});
