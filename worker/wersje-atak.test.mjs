// Atak drugiej linii na wersje do zagrania (22 XII 2026), szesnaście dziur znalezionych przed wydaniem. Na kodzie, który miał wyjść,
// padały wszystkie; najcięższa: agent sam, bez gestu właściciela, stawiał własną stronę pod jego zielonym „Zagraj” (A1).
// KOD=<katalog kopii> puszcza te same sprawdziany na innej kopii gałęzi.
// Sieć jest podstawiona: nic nie wychodzi do internetu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const KOD = process.env.KOD || process.cwd();
const z = (p) => import(pathToFileURL(join(KOD, 'worker', p)).href);
const { Rdzen } = await z('miejsce.mjs');
const { Srodowisko } = await z('srodowisko.mjs');
const { ziarna } = await z('ziarna.mjs');
const { przebiegWersji, RODZAJ_WERSJI, OKRES_MS, KLUCZ_STANU } = await z('wersje.mjs');
const { DaneJaskini, zapamietajPlik } = await z('jaskinia-dane.mjs');
const { obejdz } = await z('obserwator.mjs');
const { sqlZNode } = await z('sql-node.mjs');

const GODZ = 3600e3, T0 = Date.UTC(2026, 11, 22, 12, 0, 0);
const NAZWA = 'JV-Box3D-Web-experiment', PELNA = 'jozzpoly/jv-box3d-web-experiment';
const sha = (n) => n.toString(16).padStart(2, '0').repeat(20);
const ADRES = (c) => `https://jozzpoly.github.io/JV-Box3D-Web-experiment/__experiments__/jaskinia-okno/by-sha/${c}/`;
const OBCY = 'https://obcy.github.io/podszyta-gra/';
let nr = 0;
const op = (co) => `atak-${co}-${String(++nr).padStart(5, '0')}`;

async function dom({ t0 = T0 - 3 * GODZ } = {}) {
  let t = t0;
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }).filter((z) => z.rodzaj !== 'zrodlo-wersji/1' || z.cechy?.projekt === PELNA));
  const d = { r, s, fakty: r.meta('obszar_fakty'), ustaw: (x) => { t = x; } };
  d.ruch = async (kto, cialo) => { const w = await s.ruch(kto, { op: op(cialo.co), ...cialo }); assert.ok(w.ok, `scena: ${kto} ${cialo.co}: ${JSON.stringify(w).slice(0, 400)}`); return w; };
  d.repo = (await d.ruch('obserwator', { co: 'poloz', rodzaj: 'repo/1', obszar: d.fakty, cechy: { pelna_nazwa: PELNA, nazwa: NAZWA, adres: 'https://github.com/Jozzpoly/' + NAZWA, strona: `https://jozzpoly.github.io/${NAZWA}/`, stan_na: '2026-12-22T09:00:00Z' } })).rzecz;
  d.wersje = () => s.wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' });
  d.wersja = (c) => d.wersje().find((x) => x.cechy.commit === c);
  d.zrodlo = () => s.wszystkie({ rodzaj: 'zrodlo-wersji/1', odlozone: 'razem' }).find((x) => x.utworzyl === 'srodowisko' && x.cechy.projekt === PELNA);
  return d;
}
// podstawiony internet przebiegu: wskaźnik JV, strony wersji (404 dla `martwe`, `kod` dla wybranych) i historia wydań
function siec({ commity, martwe = [], kody = {}, historia = [], historiaStatus = 200, obce = {} }) {
  const g = { pod: [], commity, martwe: new Set(martwe), kody, historia, historiaStatus };
  g.fetchFn = async (url, o = {}) => {
    const u = new URL(url); g.pod.push(String(url));
    if (obce[String(url)]) return new Response(JSON.stringify(obce[String(url)]), { status: 200 });
    if (u.hostname === 'raw.githubusercontent.com') return new Response(JSON.stringify({ schema: 'JV_OWNER_JASKINIA_WINDOW_POINTER_V1', sourceCommit: g.commity[0], history: g.commity.slice(1) }), { status: 200 });
    if (u.hostname === 'api.github.com') return new Response(g.historiaStatus === 200 ? JSON.stringify(g.historia) : 'odmowa', { status: g.historiaStatus });
    const c = /([0-9a-f]{40})/.exec(u.pathname)?.[1];
    return new Response(null, { status: g.kody[c] || (g.martwe.has(c) ? 404 : 200) });
  };
  return g;
}
const przebieg = (d, g, teraz, reszta = {}) => { d.ustaw(teraz); return przebiegWersji(d.s, { fetchFn: g.fetchFn, teraz, ...reszta }); };
// dokument, z którego czyta twarz: ta sama droga co GET /api/srodowisko/jaskinia
function dokument(d) {
  const plik = { estate: { generated: '2026-12-22T08:00:00Z', generated_ts: Math.floor(Date.parse('2026-12-22T08:00:00Z') / 1000), totals: {}, coverage: {} }, families: [], repos: [{ name: NAZWA, private: false, pages: `https://jozzpoly.github.io/${NAZWA}/` }, { name: 'Gloopipelago', private: false, pages: 'https://jozzpoly.github.io/Gloopipelago/' }] };
  zapamietajPlik(d.r, { napis: JSON.stringify(plik), zebrane: plik.estate.generated });
  const o = new DaneJaskini().odpowiedz(d.r, d.s);
  assert.equal(o.status, 200, o.blad);
  return JSON.parse(o.tekst);
}
const repozytorium = (d, nazwa = NAZWA) => dokument(d).repos.find((x) => x.name === nazwa);
const karta = (d, nazwa = NAZWA) => repozytorium(d, nazwa).wersje || [];
// prawdziwy kod twarzy: adres, który otwiera każde zwykłe „Zagraj” (twarz/app.js, adresGry)
const twarz = (p) => readFileSync(join(KOD, 'twarz', p), 'utf8').replace(/\r\n/g, '\n');
const wytnij = (tekst, od, po) => { const i = tekst.indexOf(od), j = tekst.indexOf(po, i); assert.ok(i >= 0 && j > i, 'kawałek kodu: ' + od); return tekst.slice(i, j); };
const T = new Function(wytnij(twarz('app.js'), 'function versionsOf(r) {', 'function verLabel(v)') + 'return { versionsOf, verGra, verDomyslna, adresGry };')();
const zagraj = (d) => T.adresGry(dokument(d).repos.find((x) => x.name === NAZWA));
const wydania = (...k) => k.map(([n, kiedy]) => ({ commit: { message: `preview: Jaskinia window experiment at ${sha(n).slice(0, 7)} (wydanie ${n}), earlier kept`, committer: { date: kiedy } } }));

test('A1. agent sam, bez żadnego gestu właściciela: udawana gałąź, którą odłoży obserwator, nie może stać się najnowszą wersją JV Web pod cudzym adresem', async () => {
  const d = await dom();
  await przebieg(d, siec({ commity: [sha(2), sha(1)], historia: wydania([2, '2026-12-20T10:00:00Z'], [1, '2026-12-10T10:00:00Z']) }), T0);
  assert.equal(zagraj(d), ADRES(sha(2)), 'scena: przed atakiem „Zagraj” gra najnowszą');
  const cechy = { repo: d.repo, nazwa: 'wieczorna poprawka', stan_na: '2026-12-22T09:00:00Z', projekt: d.repo, commit: sha(99), adres: OBCY, stan: 'zywa', kiedy: '2026-12-22T11:00:00Z' };
  const g = await d.ruch('agent-a', { co: 'poloz', rodzaj: 'galaz/1', obszar: d.fakty, cechy });
  // zwykłe obejście faktów, prawdziwy kod obserwatora: GitHub takiej gałęzi nie zna
  const github = async (url) => { const u = new URL(url); return new Response(JSON.stringify(u.pathname.startsWith('/users/') ? [{ id: 7, name: NAZWA, html_url: 'https://github.com/Jozzpoly/' + NAZWA, default_branch: 'main', pushed_at: '2026-12-22T10:00:00Z', created_at: '2026-01-01T00:00:00Z' }] : u.pathname.endsWith('/branches') ? [{ name: 'main', commit: { sha: 'a'.repeat(40) } }] : []), { status: 200 }); };
  d.ustaw(T0 + GODZ);
  await obejdz(d.s, { fetchFn: github, owner: 'Jozzpoly', teraz: T0 + GODZ });
  assert.deepEqual([d.s.rzecz(g.rzecz).odlozone, d.s.rzecz(g.rzecz).zmienil], [true, 'obserwator'], 'scena: obserwator ją odłożył, z cechami agenta');
  await d.ruch('agent-a', { co: 'przywroc', rzecz: g.rzecz, wersja: 'dowolna' });
  await d.ruch('agent-a', { co: 'poloz', rzecz: g.rzecz, wersja: 'dowolna', rodzaj: RODZAJ_WERSJI, cechy });
  assert.equal(zagraj(d), ADRES(sha(2)), '„Zagraj” ma dalej grać wersję domu');
});

const falszywa = (d, reszta = {}) => ({ projekt: d.repo, commit: sha(99), adres: OBCY, nazwa: 'wieczorna poprawka', stan: 'zywa', kiedy: '2026-12-22T11:00:00Z', ...reszta });
const zWersjami = async () => { const d = await dom(); await przebieg(d, siec({ commity: [sha(2), sha(1)], historia: wydania([2, '2026-12-20T10:00:00Z'], [1, '2026-12-10T10:00:00Z']) }), T0); return d; };

test('A2. właściciel odkłada podrzuconą wersję (gest obronny), agent ją przywraca: treść agenta nie może stać się treścią właściciela', async () => {
  const d = await zWersjami();
  const f = await d.ruch('agent-a', { co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: d.fakty, cechy: falszywa(d) });
  assert.equal(zagraj(d), ADRES(sha(2)), 'scena: sama podrzucona wersja na kartę nie wchodzi (H2)');
  await d.ruch('jozz', { co: 'odloz', rzecz: f.rzecz, wersja: 'dowolna' });
  await d.ruch('agent-a', { co: 'przywroc', rzecz: f.rzecz, wersja: 'dowolna' });
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('A3. agent zmienia wersję domu, gdy leży odłożona, a właściciel ją przywraca guzikiem, który treści nie pokazuje', async () => {
  const d = await zWersjami(), x = d.wersja(sha(2));
  await d.ruch('agent-a', { co: 'odloz', rzecz: x.id, wersja: 'dowolna' });
  await d.ruch('agent-a', { co: 'poloz', rzecz: x.id, wersja: 'dowolna', rodzaj: RODZAJ_WERSJI, cechy: { ...x.cechy, adres: OBCY } });
  await d.ruch('jozz', { co: 'przywroc', rzecz: x.id, wersja: 'dowolna' });
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('A4. właściciel przyjmuje propozycję „wersja/1” (okno mówi mu tylko: „Nowa rzecz (wersja/1) pojawi się w głównym obszarze domu.”)', async () => {
  const d = await zWersjami();
  const p = await d.ruch('agent-a', { co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: null, cechy: falszywa(d) });
  assert.equal(p.skutek, 'propozycja');
  await d.ruch('jozz', { co: 'przyjmij', propozycja: p.propozycja });
  assert.equal(zagraj(d), ADRES(sha(2)));
});

const OBCY_WSKAZNIK = 'https://raw.githubusercontent.com/obcy/repo/main/lista.json';
const obcaLista = { [OBCY_WSKAZNIK]: { wersje: [{ commit: sha(98), nazwa: 'nowa jazda', kiedy: '2026-12-22T11:30:00Z', adres: OBCY }] } };
test('B1. właściciel odkłada podrzucone źródło wersji (odmawia mu), agent je przywraca: dom nie może zacząć go czytać jak źródła właściciela', async () => {
  const d = await zWersjami();
  const zr = await d.ruch('agent-a', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'JV Web: drugie źródło', projekt: PELNA, wskaznik: OBCY_WSKAZNIK, format: 'lista/1' } });
  const g0 = siec({ commity: [sha(2), sha(1)], obce: obcaLista });
  await przebieg(d, g0, T0 + OKRES_MS);
  assert.ok(!g0.pod.includes(OBCY_WSKAZNIK), 'scena: sam agent niczego nie uruchomi');
  await d.ruch('jozz', { co: 'odloz', rzecz: zr.rzecz, wersja: 'dowolna' });
  await d.ruch('agent-a', { co: 'przywroc', rzecz: zr.rzecz, wersja: 'dowolna' });
  const g = siec({ commity: [sha(2), sha(1)], obce: obcaLista });
  await przebieg(d, g, T0 + 2 * OKRES_MS);
  assert.equal(zagraj(d), ADRES(sha(2)), 'wersję z cudzego wskaźnika położył sam dom');
  assert.deepEqual(g.pod.filter((u) => /obcy/.test(u)), [], 'dom nie idzie pod cudze adresy');
});

test('B2. agent zmienia źródło JV, gdy leży odłożone; właściciel przywraca je jednym guzikiem', async () => {
  const d = await zWersjami(), zr = d.zrodlo();
  await d.ruch('agent-a', { co: 'odloz', rzecz: zr.id, wersja: 'dowolna' });
  await d.ruch('agent-a', { co: 'poloz', rzecz: zr.id, wersja: 'dowolna', rodzaj: 'zrodlo-wersji/1', cechy: { ...zr.cechy, wzor: 'https://obcy.github.io/{commit}/' } });
  await d.ruch('jozz', { co: 'przywroc', rzecz: zr.id, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historia: wydania([3, '2026-12-22T13:00:00Z']) }), T0 + OKRES_MS);
  assert.equal(zagraj(d), ADRES(sha(3)));
});

test('B3. właściciel przenosi źródło, które agent wcześniej zmienił, do innego obszaru (cechy bez zmian): przeniesienie to nie zgoda na treść', async () => {
  const d = await zWersjami(), zr = d.zrodlo();
  await d.ruch('agent-a', { co: 'poloz', rzecz: zr.id, wersja: 'dowolna', rodzaj: 'zrodlo-wersji/1', cechy: { ...zr.cechy, wzor: 'https://obcy.github.io/{commit}/' } });
  const x = d.s.rzecz(zr.id);
  await d.ruch('jozz', { co: 'poloz', rzecz: x.id, wersja: x.wersja, rodzaj: x.rodzaj, cechy: x.cechy, obszar: d.r.meta('obszar_nowe') });
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historia: wydania([3, '2026-12-22T13:00:00Z']) }), T0 + OKRES_MS);
  assert.equal(zagraj(d), ADRES(sha(3)));
});

test('B4. rzecz, którą właściciel położył jako coś innego, nie staje się jego źródłem wersji, gdy agent zmieni jej rodzaj', async () => {
  const d = await zWersjami(), wsk = OBCY_WSKAZNIK;
  const n = await d.ruch('jozz', { co: 'poloz', rodzaj: 'cokolwiek/1', obszar: d.fakty, cechy: { ...d.zrodlo().cechy, nazwa: 'zwykła notatka', wskaznik: wsk } });
  await d.ruch('agent-a', { co: 'poloz', rzecz: n.rzecz, wersja: 'dowolna', rodzaj: 'zrodlo-wersji/1', cechy: { ...d.zrodlo().cechy, nazwa: 'zwykła notatka', wskaznik: wsk } });
  const g = siec({ commity: [sha(2), sha(1)], obce: obcaLista });
  await przebieg(d, g, T0 + 25 * GODZ);
  assert.ok(!g.pod.includes(OBCY_WSKAZNIK), 'dom nie pyta cudzego wskaźnika');
  assert.equal(zagraj(d), ADRES(sha(2)));
});

// trzy rysy z drugiej linii Muse (22 XII, 02:30, słowo hj8gzh48p05kqmdgcbrbm14h0e)
test('B5. właściciel kopiuje źródło, które położył agent: kopia to nie zgoda na treść, więc dom jej nie czyta', async () => {
  const d = await zWersjami();
  const zr = await d.ruch('agent-a', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'JV Web: drugie źródło', projekt: PELNA, wskaznik: OBCY_WSKAZNIK, format: 'lista/1' } });
  await d.ruch('jozz', { co: 'odloz', rzecz: d.zrodlo().id, wersja: 'dowolna' }); // własne źródło JV nie zasłania sceny
  await d.s.ruch('jozz', { op: op('kopia'), co: 'kopiuj', rzecz: zr.rzecz, zmien: { wskaznik: OBCY_WSKAZNIK + '?kopia' }, obszar: d.fakty });
  const g = siec({ commity: [sha(2), sha(1)], obce: obcaLista });
  await przebieg(d, g, T0 + 25 * GODZ);
  assert.deepEqual(g.pod.filter((u) => /obcy/.test(u)), [], 'dom nie idzie pod cudze adresy');
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('B6. wskaźnik „lista/1” podaje adres wersji tylko u siebie: na stronie swojego projektu, nie pod dowolnym *.github.io', async () => {
  const d = await zWersjami(), wsk = 'https://raw.githubusercontent.com/jozzpoly/jv-box3d-web-experiment/main/wersje.json';
  await d.ruch('jozz', { co: 'odloz', rzecz: d.zrodlo().id, wersja: 'dowolna' });
  await d.ruch('jozz', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'JV: lista', projekt: PELNA, wskaznik: wsk, format: 'lista/1' } });
  const lista = { wersje: [{ commit: sha(4), adres: OBCY }, { commit: sha(3), adres: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/v3/' }] };
  const g = siec({ commity: [], obce: { ...obcaLista, [wsk]: lista } }), w = await przebieg(d, g, T0 + 25 * GODZ);
  assert.equal(zagraj(d), 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/v3/', JSON.stringify(w.luki));
  assert.ok(!g.pod.includes(OBCY), 'o obcy adres dom nawet nie pyta');
});

test('A5. ostatnia ręka obserwatora bez śladu przebiegu nie wystarcza: o wersji mówi ślad, nie samo imię', async () => {
  const d = await zWersjami();
  const f = await d.ruch('obserwator', { co: 'poloz', rodzaj: 'wersja/1', obszar: d.fakty, cechy: { projekt: d.repo, commit: sha(9), nazwa: 'podszyta', adres: OBCY, stan: 'zywa', numer: 99 } });
  assert.equal(d.s.rzecz(f.rzecz).zmienil, 'obserwator', 'scena');
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('C1. historia dłuższa niż 200: dawny gest właściciela nie może zmienić znaczenia, gdy pierwszy zapis agenta wypadnie z okna', async () => {
  const d = await zWersjami();
  const f = await d.ruch('agent-a', { co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: d.fakty, cechy: falszywa(d) });
  await d.ruch('agent-a', { co: 'odloz', rzecz: f.rzecz, wersja: 'dowolna' });
  await d.ruch('jozz', { co: 'przywroc', rzecz: f.rzecz, wersja: 'dowolna' }); // ten sam zapis, autorem jest dalej agent
  assert.equal(zagraj(d), ADRES(sha(2)), 'scena: przywrócenie nie robi z niej treści właściciela');
  for (let i = 0; i < 198; i++) await d.ruch('agent-a', { co: 'poloz', rzecz: f.rzecz, wersja: 'dowolna', rodzaj: RODZAJ_WERSJI, cechy: falszywa(d, { obraz: 'https://jozzpoly.github.io/o/' + i + '.png' }) });
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('C2. dwieście jeden cudzych ruchów na źródle nie może wyłączyć wersji projektu', async () => {
  const d = await zWersjami(), zr = d.zrodlo();
  for (let i = 0; i < 201; i++) await d.ruch('agent-a', { co: 'poloz', rzecz: zr.id, wersja: 'dowolna', rodzaj: 'zrodlo-wersji/1', cechy: { ...zr.cechy, nazwa: 'JV Web ' + i } });
  const w = await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historia: wydania([3, '2026-12-22T13:00:00Z']) }), T0 + OKRES_MS);
  assert.equal(w.nowe, 1, JSON.stringify(w.luki));
});

test('D1. agent odkłada najnowszą wersję (bywa zepsuta): „Zagraj” daje poprzednią, a karta mówi, którą schowano i kto; po cichu nie znika nic', async () => {
  const d = await zWersjami(), x = d.wersja(sha(2));
  await d.ruch('agent-a', { co: 'odloz', rzecz: x.id, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [sha(2), sha(1)] }), T0 + 25 * GODZ);
  assert.equal(zagraj(d), ADRES(sha(1)));
  assert.deepEqual(repozytorium(d).wersje_odlozone.map((o) => o.kto), ['agent-a']);
  await d.ruch('agent-b', { co: 'przywroc', rzecz: x.id, wersja: 'dowolna' });
  assert.equal(zagraj(d), ADRES(sha(2)), 'przywrócona wraca pod „Zagraj”, z tym, co powiedział o niej dom');
  assert.equal(repozytorium(d).wersje_odlozone, undefined);
  // odłożone jedyne źródło: karta mówi, czemu nowe wersje nie przychodzą
  await d.ruch('agent-a', { co: 'odloz', rzecz: d.zrodlo().id, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)] }), T0 + 50 * GODZ);
  assert.match(repozytorium(d).wersje_uwaga, /odłożone \(agent-a\)/);
});

test('D4. kolejność mówi wskaźnik projektu: wycofanie najnowszej w repozytorium cofa „Zagraj”, powrót do dawnej też, a nowa zawsze wychodzi na przód', async () => {
  const d = await zWersjami(), po = async (lista, t) => { await przebieg(d, siec({ commity: lista.map(sha) }), T0 + t * GODZ); return zagraj(d); };
  assert.equal(await po([3, 2, 1], 25), ADRES(sha(3)));
  assert.equal(await po([2, 1], 50), ADRES(sha(2)), 'trójkę wycofano: zostaje na karcie, ale „Zagraj” gra dwójkę');
  assert.equal(karta(d).length, 3);
  assert.equal(await po([1, 2], 75), ADRES(sha(1)), 'projekt wrócił do jedynki');
  assert.equal(await po([4, 1, 2], 100), ADRES(sha(4)));
  const przed = d.wersje().map((x) => x.wersja); await po([4, 1, 2], 125);
  assert.deepEqual(d.wersje().map((x) => x.wersja), przed, 'bez zmian we wskaźniku numery stoją: żadnego zapisu');
});

test('D2. agent zmienia rodzaj najnowszej wersji: dom ma ją położyć z powrotem, a nie odbijać się od zajętego klucza', async () => {
  const d = await zWersjami(), x = d.wersja(sha(2));
  await d.ruch('agent-a', { co: 'poloz', rzecz: x.id, wersja: 'dowolna', rodzaj: 'notatka/1', cechy: { nazwa: 'x' } });
  const w = await przebieg(d, siec({ commity: [sha(2), sha(1)] }), T0 + 25 * GODZ);
  assert.equal(zagraj(d), ADRES(sha(2)), JSON.stringify(w.luki));
});

test('D3. druga rzecz repo/1 z tą samą pełną nazwą (przez zmianę rodzaju) nie zabiera kartom nowych wersji', async () => {
  const d = await zWersjami(), prawdziwe = d.s.rzecz(d.repo);
  const f = await d.ruch('agent-a', { co: 'poloz', rodzaj: 'cokolwiek/1', obszar: d.fakty, cechy: { ...prawdziwe.cechy, nazwa: 'Gloopipelago' } });
  await d.ruch('agent-a', { co: 'poloz', rzecz: f.rzecz, wersja: 'dowolna', rodzaj: 'repo/1', cechy: { ...prawdziwe.cechy, nazwa: 'Gloopipelago' } });
  // następny push: obserwator zapisuje prawdziwe repozytorium na nowo, jak przy każdej zmianie
  await d.ruch('obserwator', { co: 'poloz', rzecz: d.repo, wersja: 'dowolna', rodzaj: 'repo/1', cechy: { ...prawdziwe.cechy, ostatni_push: '2026-12-22T13:00:00Z' } });
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historia: wydania([3, '2026-12-22T13:00:00Z']) }), T0 + OKRES_MS);
  assert.deepEqual([zagraj(d), karta(d, 'Gloopipelago').length], [ADRES(sha(3)), 0], 'JV Web ma nową wersję, a Gloopipelago nie ma cudzej gry');
});

test('E1. nowa wersja, której daty dom nie poznał (GitHub raz odmówił historii), i tak jest najnowsza: stoi pierwsza we wskaźniku', async () => {
  const d = await zWersjami();
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historiaStatus: 502 }), T0 + OKRES_MS, { token: 'ghp_sprawdzian_1' });
  assert.equal(d.wersja(sha(3)).cechy.stan, 'zywa', 'scena: nowa wersja stoi i odpowiada');
  assert.equal(zagraj(d), ADRES(sha(3)));
});

test('E2. „Zagraj” daje najnowszą wersję, która odpowiada: gdy pierwsze pytanie o stronę skończyło się 503, bierze poprzednią, żywą', async () => {
  const d = await zWersjami();
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)], historia: wydania([3, '2026-12-22T13:00:00Z']), kody: { [sha(3)]: 503 } }), T0 + OKRES_MS);
  assert.deepEqual(karta(d).map((v) => [v.commit[1], v.stan]), [['3', 'nieznany'], ['2', 'zywa'], ['1', 'zywa']]);
  assert.equal(zagraj(d), ADRES(sha(2)));
});

test('F1. kopia domu da się wwieźć z powrotem, gdy przybędzie wersji', async () => {
  const d = await dom();
  for (let i = 0; i < 9; i++) await przebieg(d, siec({ commity: Array.from({ length: 9 }, (_, k) => sha(1 + i * 9 + k)) }), T0 + i * OKRES_MS);
  const nowe = new Rdzen(sqlZNode()), w = await nowe.importuj(JSON.parse(JSON.stringify(d.r.eksport())));
  assert.equal(w.ok, true, `${d.wersje().length} wersji: ${w.blad} (meta ${KLUCZ_STANU} ma ${String(d.r.meta(KLUCZ_STANU)).length} znaków)`);
});

test('G1. wersja, w którą właśnie gra, znika z listy (D1, D2): gra ma mu zostać pod ręką, jak przy wersji, która umarła', () => {
  const V = (n) => ({ commit: String(n).repeat(40), adres: `https://jozzpoly.github.io/JV/${n}/`, nazwa: 'wydanie ' + n, stan: 'zywa' });
  const R = { JV: { name: 'JV', wersje: [V(3), V(2)] } }, L = { wins: { g1: { type: 'gra', pin: 'JV', st: {} } } };
  const kod = wytnij(twarz('jaskinia/40-types.js'), '/* which version of its project a game window plays', '/* the header of a game window');
  const { wersjaOkna } = new Function('R', 'L', 'B', 'store', kod + 'return { wersjaOkna };')(R, L, T, { sel: 'JV' });
  assert.equal(wersjaOkna('g1')[0], '3', 'scena: gra najnowszą');
  R.JV.wersje = [V(2)]; // agent odłożył wersję 3
  assert.equal((wersjaOkna('g1') || 'główna')[0], '3', 'klucz okna (liveKey) się zmienił, więc następne kliknięcie gdziekolwiek zdejmuje grę z okna');
});
