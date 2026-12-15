// Słowo zostawione z okna gry albo narzędzia leży przy tym, co w nim działa (twarz/jaskinia/52-przyrzady.js, część <slowo-z-okna>).
// Przedtem szło do projektu zaznaczonego gdzie indziej, a bez zaznaczenia nie wychodziło z przeglądarki, choć okno pisania
// obiecywało „Pójdzie do domu i do agentów” (15 XII 2026: w domu leżała jedna jego uwaga, z 8 XII).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zrodlo = readFileSync(new URL('../twarz/jaskinia/52-przyrzady.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const czesc = /\/\* <slowo-z-okna>[^\n]*\n([\s\S]*?)\/\* <\/slowo-z-okna> \*\//.exec(zrodlo);
const KOD = '3fa9'.repeat(16), GOSC = 'vtr3h5gm8bk8x7a4s6vemdyygt';
const R0 = {
  PlanetMatter: { name: 'PlanetMatter', short: 'Planeta', pages: 'https://przyklad.github.io/PlanetMatter/' },
  Stara: { name: 'Stara', short: 'Stara gra', pages: 'https://przyklad.github.io/Stara' },
  StaraDwa: { name: 'StaraDwa', short: 'Stara dwa', pages: 'https://przyklad.github.io/Stara/dwa/' },
  Jaskinia: { name: 'Jaskinia', short: 'Jaskinia' },
};
const IDY = { PlanetMatter: 'p'.repeat(26), Stara: 's'.repeat(26), StaraDwa: 'd'.repeat(26), Jaskinia: 'j'.repeat(26) };
function twarz({ okna = {}, zaznaczony = null, goscie = [], idy = IDY } = {}) {
  assert.ok(czesc, 'część <slowo-z-okna> stoi w pliku');
  return new Function('L', 'store', 'R', 'REPOS', 'D', 'guestNow', 'liveName', 't', czesc[1] + '\nreturn { liveSlowo, liveAdres, liveProjekt };')(
    { wins: okna }, { sel: zaznaczony }, R0, Object.values(R0), { estate: { zrodla: { repo_id: idy } } },
    (id) => goscie.find((g) => g.id === id) || null, (e) => (e.hello ? e.hello.name + (e.hello.version ? ' ' + e.hello.version : '') : e.title || new URL(e.url).host + new URL(e.url).pathname), // jak liveName i hostOf w twarzy
    (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]));
}
const okoOd = (s) => s.dolozOko({ twarz: 'jaskinia', stan: { uklad: 'Start', przyrzad: 'https://x/?token=tajne' } }).stan;

test('SO1. narzędzie agenta: słowo leży przy narzędziu i niesie kod, który wtedy działał, nie przy zaznaczonym projekcie', () => {
  const e = { id: 'o1', url: 'https://dom/gosc/' + KOD, gosc: { id: GOSC, nazwa: 'GIF' }, hello: { name: 'GIF Maker F1', version: '1.1' } };
  const s = twarz({ okna: { o1: { type: 'przyrzad', st: {} } }, zaznaczony: 'Stara', goscie: [{ id: GOSC, tytul: 'GIF Maker' }] }).liveSlowo(e);
  assert.deepEqual(s.dotyczy, [GOSC]);
  assert.equal(s.przy, 'GIF Maker');
  assert.equal(okoOd(s).przyrzad, 'GIF Maker F1 1.1 · kod 3fa93fa93fa9');
  assert.equal(okoOd(s).uklad, 'Start', 'reszta oka zostaje');
});

test('SO2. okno „Gra” i strona projektu: słowo przy tej grze, także gdy zaznaczony jest inny projekt albo okno jest przypięte', () => {
  const url = R0.PlanetMatter.pages;
  const gra = twarz({ okna: { o1: { type: 'gra', pin: 'PlanetMatter', st: {} } }, zaznaczony: 'Stara' }).liveSlowo({ id: 'o1', url, title: 'Planeta' });
  assert.deepEqual(gra.dotyczy, [IDY.PlanetMatter]);
  assert.equal(gra.przy, 'Planeta');
  const idzie = twarz({ okna: { o1: { type: 'gra', pin: null, st: {} } }, zaznaczony: 'Stara' }).liveSlowo({ id: 'o1', url: R0.Stara.pages });
  assert.deepEqual(idzie.dotyczy, [IDY.Stara], 'nieprzypięte okno gry idzie za zaznaczeniem');
  const przyrzad = twarz({ okna: { o1: { type: 'przyrzad', st: { project: 'PlanetMatter' } } } }).liveSlowo({ id: 'o1', url });
  assert.deepEqual(przyrzad.dotyczy, [IDY.PlanetMatter]);
});

test('SO3. adres wklejony ręką: projekt, którego strona to jest (najdłuższy pasujący adres)', () => {
  const f = twarz({ okna: { o1: { type: 'przyrzad', st: {} } } });
  assert.deepEqual(f.liveSlowo({ id: 'o1', url: 'https://przyklad.github.io/PlanetMatter/v7/index.html?seed=42' }).dotyczy, [IDY.PlanetMatter]);
  assert.deepEqual(f.liveSlowo({ id: 'o1', url: 'https://przyklad.github.io/Stara/dwa/?x=1' }).dotyczy, [IDY.StaraDwa]);
  assert.deepEqual(f.liveSlowo({ id: 'o1', url: 'https://przyklad.github.io/Stara' }).dotyczy, [IDY.Stara]);
  assert.deepEqual(f.liveSlowo({ id: 'o1', url: 'https://przyklad.github.io/Staranna/' }).dotyczy, [IDY.Jaskinia], 'podobna nazwa to nie ten projekt');
});

test('SO4. strona, której dom nie zna: słowo i tak dochodzi (przy zaznaczonym, a bez zaznaczenia przy Jaskini) i mówi gdzie leży', () => {
  const e = { id: 'o1', url: 'https://obca.example/gra', title: 'Obca gra' }, okna = { o1: { type: 'przyrzad', st: {} } };
  const bez = twarz({ okna }).liveSlowo(e);
  assert.deepEqual(bez.dotyczy, [IDY.Jaskinia]);
  assert.equal(bez.przy, 'Obca gra (w domu leży przy: Jaskinia)');
  const z = twarz({ okna, zaznaczony: 'Stara' }).liveSlowo(e);
  assert.deepEqual(z.dotyczy, [IDY.Stara]);
  assert.equal(z.przy, 'Obca gra (w domu leży przy: Stara gra)');
  const bezDomu = twarz({ okna, idy: {} }).liveSlowo(e);
  assert.deepEqual(bezDomu.dotyczy, []);
  assert.equal(bezDomu.przy, 'Obca gra');
});

test('SO5. do domu, którego słowa czyta każdy gość, nie idą tokeny z adresu ani ścieżki z dysku', () => {
  const f = twarz({ okna: { o1: { type: 'przyrzad', st: {} } } });
  const adres = (url) => f.liveAdres({ url });
  assert.equal(adres('https://przyklad.github.io/PlanetMatter/v7/?seed=42&token=abc123&view=entrance#k=tajne'), 'https://przyklad.github.io/PlanetMatter/v7?seed=42&view=entrance');
  assert.equal(adres('https://uzytkownik:haslo@obca.example/gra/?key=1'), 'https://obca.example/gra');
  assert.equal(adres('https://obca.example/?seed=' + 'a'.repeat(60)), 'https://obca.example');
  assert.equal(adres('file:///C:/Users/Ktos/Documents/Moja%20gra.html'), 'plik Moja gra.html');
  const s = f.liveSlowo({ id: 'o1', url: 'https://obca.example/gra?token=tajne' });
  assert.equal(okoOd(s).przyrzad, 'https://obca.example/gra', 'strona bez nazwy mówi tylko, gdzie stoi; adresu z tokenem, który kładzie powłoka, już nie ma');
  const dlugi = s.dolozOko({ twarz: 'jaskinia', stan: { uklad: 'u'.repeat(1990) } });
  assert.ok(JSON.stringify(dlugi).length <= 2000, 'oko mieści się w tym, co przyjmie dom');
  assert.match(dlugi.stan.przyrzad, /obca\.example/);
});
