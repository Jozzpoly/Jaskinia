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
  return new Function('B', 'L', 'store', 'R', 'REPOS', 'D', 'guestNow', 'liveName', 't', czesc[1] + '\nreturn { liveSlowo, liveAdres, liveProjekt };')(
    { versionsOf: (r) => (r && r.wersje) || [] }, { wins: okna }, { sel: zaznaczony }, R0, Object.values(R0), { estate: { zrodla: { repo_id: idy } } },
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

// --- powitanie przy przeładowaniu i klawisze po zamknięciu okna słowa (16 XII 2026) ---
const powitanie = /\/\* <powitanie> \*\/\n([\s\S]*?)\/\* <\/powitanie> \*\//.exec(zrodlo);
const przyLoad = new Function(powitanie[1] + '\nreturn przyLoad;')();
const hello = (e, t) => { e.hello = { name: 'Gra' }; e.helloT = t; e.state = { t }; };

test('SO6. powitanie przed pierwszym load zostaje', () => {
  const e = { hello: null, state: null }; hello(e, 1000); przyLoad(e, 1000 + 5000);
  assert.ok(e.hello, 'pierwszy load niczego nie zapomina, choćby powitanie było stare');
  assert.equal(e.loads, 1);
});

test('SO7. przeładowanie przez powłokę (znamy moment): milcząca strona zapomina stare powitanie, także w ciągu 3 s', () => {
  const e = { hello: null, state: null, loads: 1 }; hello(e, 10000);
  e.navT = 10500; przyLoad(e, 11000); // 0,5 s po powitaniu poprzedniej: reguła trzech sekund by je zostawiła
  assert.equal(e.hello, null); assert.equal(e.state, null); assert.equal(e.navT, null);
});

test('SO8. przeładowanie przez powłokę: strona, która przedstawiła się po starcie nawigacji, a przed load, zachowuje nowe', () => {
  const e = { hello: null, state: null, loads: 1 }; hello(e, 10000);
  e.navT = 20000; hello(e, 20400); przyLoad(e, 20500);
  assert.ok(e.hello);
});

test('SO9. przejście, którego moment nieznany (link w stronie): zostaje powitanie z ostatnich 3 s, starsze znika', () => {
  const nowe = { hello: null, loads: 1 }; hello(nowe, 50000); przyLoad(nowe, 50900);
  assert.ok(nowe.hello);
  const stare = { hello: null, loads: 1 }; hello(stare, 50000); przyLoad(stare, 53500);
  assert.equal(stare.hello, null);
  // granica reguły, której nie da się domknąć bez sygnału o starcie nawigacji: milcząca strona w 3 s od powitania poprzedniej
  const szybka = { hello: null, loads: 1 }; hello(szybka, 50000); przyLoad(szybka, 51000);
  assert.ok(szybka.hello, 'znane ograniczenie: tylko przeładowanie przez powłokę (navT) jest tu dokładne');
});

const klawisze = new Function('document', /function klawiszeDoGry[^\n]*/.exec(zrodlo)[0] + '\nreturn klawiszeDoGry;')({ body: 'BODY' });

test('SO10. klawisze wracają do gry po Esc (fokus na guziku otwierającym), ale nie wyrywamy ich spod świadomego kliknięcia', () => {
  assert.equal(klawisze(null, 'GUZIK'), true, 'nic nie ma fokusu');
  assert.equal(klawisze('BODY', 'GUZIK'), true, 'body');
  assert.equal(klawisze('GUZIK', 'GUZIK'), true, 'Esc: fokus zostaje na guziku, który otworzył okno');
  assert.equal(klawisze('POLE', 'GUZIK'), false, 'pole wyszukiwania');
  assert.equal(klawisze('INNY', null), false, 'brak guzika otwierającego: tylko body lub nic');
});

test('SO11. gra spoza domu ma wszystko, czego potrzebuje, poza jednym: nie podmieni całej karty Jaskini (atak z 16 XII 2026)', async () => {
  const { readFileSync } = await import('node:fs');
  const zrodlo = readFileSync(new URL('../twarz/jaskinia/52-przyrzady.js', import.meta.url), 'utf8');
  const kod = /\/\* <piaskownica> \*\/([\s\S]*?)\/\* <\/piaskownica> \*\//.exec(zrodlo)[1];
  const GOSC = 'allow-scripts allow-pointer-lock', location = { href: 'https://dom.test/jaskinia/', origin: 'https://dom.test' };
  const guestPath = (u) => { try { const x = new URL(u, location.href); return x.origin === location.origin && x.pathname.startsWith('/gosc/'); } catch { return false; } };
  const f = new Function('location', 'guestPath', 'GOSC_PIASKOWNICA', kod + '; return piaskownicaRamki;')(location, guestPath, GOSC);
  assert.equal(f('/gosc/' + 'ab'.repeat(32)), GOSC);
  assert.equal(f('/gosc/' + 'ab'.repeat(32), { id: 'x' }), GOSC, 'narzędzie z domu zawsze w wąskiej piaskownicy');
  assert.equal(f('https://obca.test/gra/', { id: 'x' }), GOSC + ' allow-same-origin', 'gra z własnym adresem ma tylko to więcej, że widać, kto mówi: swoje pochodzenie, nie nasze');
  assert.equal(f('/srodowisko/', { id: 'x' }), GOSC, 'strona tego domu podana jako narzędzie nie dostaje praw domu');
  for (const u of ['https://jozzpoly.github.io/gra/', 'https://dom.test.obca.pl/jaskinia/', 'http://dom.test/jaskinia/']) {
    const s = String(f(u)).split(' ');
    assert.ok(s.includes('allow-scripts') && s.includes('allow-same-origin') && s.includes('allow-pointer-lock'), u);
    assert.ok(!s.some((x) => x.startsWith('allow-top-navigation')), u);
  }
  assert.equal(f('/srodowisko/'), null, 'własne strony domu jak dotąd');
  for (const u of ['https://[', 'data:text/html,x', 'javascript:alert(1)']) assert.equal(f(u), GOSC, u + ': najwęższa, bo działałaby z prawami tej strony');
  assert.equal((zrodlo.match(/h\('iframe'/g) || []).length, 2, 'każda nowa ramka przyrządu ma przejść przez piaskownicaRamki');
});

test('SO12. okno „Gra” z adresem /gosc/<kod> dostaje kontrakt gościa (guestForUrl), a Ctrl+. nadal przypina słowo do projektu', () => {
  const cz = /\/\* <gosc-z-gry>[^\n]*\n([\s\S]*?)\/\* <\/gosc-z-gry> \*\//.exec(zrodlo);
  assert.ok(cz, 'część <gosc-z-gry> stoi w pliku');
  const location = { href: 'https://dom.test/jaskinia/', origin: 'https://dom.test' };
  const guestPath = (u) => { try { const x = new URL(u, location.href); return x.origin === location.origin && x.pathname.startsWith('/gosc/'); } catch { return false; } };
  const GOSC_ID = /^[0-9a-z]{26}$/;
  const lstr = (v, n) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '';
  const goscSt = (g) => ({ id: g.id, nazwa: lstr(g.nazwa ?? g.tytul, 60) || null, umowa: g.umowa || null });
  const zbuduj = (guests, R = {}) => new Function('location', 'guestPath', 'guests', 'goscSt', 'D', 'GOSC_ID', 'lstr', 'R', cz[1] + '\nreturn guestForUrl;')(
    location, guestPath, guests, goscSt, { estate: { zrodla: { repo_id: IDY } } }, GOSC_ID, lstr, R);

  const adresGoscia = 'https://dom.test/gosc/' + KOD;
  const zListy = zbuduj({ list: [{ id: GOSC, url: adresGoscia, tytul: 'Stół Materii', umowa: 'okno/2' }], tried: true });
  assert.deepEqual(zListy(adresGoscia, 'Planeta', 'PlanetMatter'), { id: GOSC, nazwa: 'Stół Materii', umowa: 'okno/2', gra: true });
  assert.equal(zListy('https://jozzpoly.github.io/gra/', 'JV', 'PlanetMatter'), null, 'zewnętrzna strona nie dostaje kontraktu gościa');

  const przypiety = zbuduj({ list: [], tried: true });
  const lok = przypiety(adresGoscia, 'Planeta', 'PlanetMatter');
  assert.equal(lok.id, IDY.PlanetMatter, 'starsza przypięta wersja kluczy się na id projektu');
  assert.equal(lok.gra, true);
  assert.equal(lok.tylkoLokalne, true);
  assert.equal(lok.zAdresu, false);

  const przedSpisem = zbuduj({ list: null, tried: false })(adresGoscia, 'Planeta', 'PlanetMatter');
  assert.equal(przedSpisem.zAdresu, true, 'przed wczytaniem spisu oznacza, że greetLive ma dopytać listę gości');

  // Gra projektu, która mieszka w domu (24 XII): to ta sama gra w każdej wersji, więc okno zna ją po id, także zanim spis zdąży się wczytać
  const Z = { Ultimate: { gra: { id: GOSC, nazwa: 'Auto z części' } } }, zyje = zbuduj({ list: [{ id: GOSC, url: 'https://dom.test/gosc/' + 'f'.repeat(64), tytul: 'Auto z części', umowa: 'okno/3' }], tried: true }, Z);
  assert.deepEqual(zyje(adresGoscia, 'Ultimate', 'Ultimate'), { id: GOSC, nazwa: 'Auto z części', umowa: 'okno/3', gra: true, zyje: true }, 'inny kod niż w spisie, ta sama gra');
  const zanim = zbuduj({ list: null, tried: false }, Z)(adresGoscia, 'Ultimate', 'Ultimate'); assert.deepEqual([zanim.id, zanim.zyje, zanim.zAdresu, zanim.tylkoLokalne], [GOSC, true, true, undefined]);

  // Słowo z okna Gra (Ctrl+.) dalej leży przy projekcie, nawet gdy e.gosc jest ustawione
  const gra = twarz({ okna: { o1: { type: 'gra', pin: 'PlanetMatter', st: {} } }, goscie: [{ id: GOSC, tytul: 'Stół Materii' }] })
    .liveSlowo({ id: 'o1', url: adresGoscia, title: 'Planeta', gosc: { id: GOSC, nazwa: 'Stół Materii', gra: true } });
  assert.deepEqual(gra.dotyczy, [IDY.PlanetMatter]);
  assert.equal(gra.przy, 'Planeta');
});

test('SO13. słowo pod grą pamięta, która wersja chodziła i jakie były nastawy, a rozmowa o projekcie zostaje jedna', () => {
  const W = { id: 'w'.repeat(26), commit: '4'.repeat(40), adres: 'https://przyklad.github.io/PlanetMatter/by-sha/' + '4'.repeat(40) + '/' }, okna = { o1: { type: 'gra', pin: 'PlanetMatter', st: {} } };
  R0.PlanetMatter.wersje = [W];
  try {
    const f = twarz({ okna }), stan = { text: 'Plac · 48 km/h · Moc 1,5× · Hamulec 1×' };
    const s = f.liveSlowo({ id: 'o1', url: W.adres + '?widok=1#x', hello: { name: 'JV Web', version: '444444444444' }, state: stan });
    assert.deepEqual(okoOd(s).gra, { wersja: W.id, commit: W.commit, stan: stan.text });
    assert.match(okoOd(s).przyrzad, /^JV Web 444444444444 · /, 'osobno: co o sobie mówi sama gra');
    assert.deepEqual(s.dotyczy, [IDY.PlanetMatter], 'słowo leży przy projekcie, więc rozmowa się nie rozpada');
    assert.deepEqual(okoOd(f.liveSlowo({ id: 'o1', url: R0.PlanetMatter.pages })).gra, { wersja: 'glowna' }, 'strona główna projektu też ma nazwę');
    assert.deepEqual(okoOd(f.liveSlowo({ id: 'o1', url: R0.PlanetMatter.pages + 'inna/' })).gra, undefined, 'czego nie wiemy, tego nie piszemy');
    const duze = s.dolozOko({ twarz: 'jaskinia', stan: { uklad: 'x'.repeat(1900) } }).stan;
    assert.deepEqual([duze.uklad, duze.gra.commit], [undefined, W.commit], 'gdy oko za duże, ginie układ, nie wersja');
    R0.PlanetMatter.private = true;
    assert.equal(okoOd(f.liveSlowo({ id: 'o1', url: W.adres, state: stan })).gra.stan, undefined, 'prywatny świat nie mówi o sobie gościom');
    assert.equal(okoOd(twarz({ okna: { o1: { type: 'przyrzad', st: {} } } }).liveSlowo({ id: 'o1', url: 'https://obca.example/gra', state: stan })).gra, undefined, 'obca strona też nie');
  } finally { delete R0.PlanetMatter.wersje; delete R0.PlanetMatter.private; }
  const bez = twarz({ okna }).liveSlowo({ id: 'o1', url: R0.PlanetMatter.pages });
  assert.equal(okoOd(bez).gra, undefined, 'projekt bez wersji: oko jak dotąd');
});
