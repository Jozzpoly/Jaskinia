// Drugi atak tej samej drugiej linii, już na naprawę (22 XII 2026): dwanaście przypadków, które na niej padały. Cudzego adresu pod
// „Zagraj” nie udało się już podstawić; tu są cofanie wyboru, zrywana gra, przepisywanie numerów w kółko i cisza na karcie.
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
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] }));
  const d = { r, s, fakty: r.meta('obszar_fakty'), ustaw: (x) => { t = x; } };
  d.ruch = async (kto, cialo) => { const w = await s.ruch(kto, { op: op(cialo.co), ...cialo }); assert.ok(w.ok, `scena: ${kto} ${cialo.co}: ${JSON.stringify(w).slice(0, 400)}`); return w; };
  d.repo = (await d.ruch('obserwator', { co: 'poloz', rodzaj: 'repo/1', obszar: d.fakty, cechy: { pelna_nazwa: PELNA, nazwa: NAZWA, adres: 'https://github.com/Jozzpoly/' + NAZWA, strona: `https://jozzpoly.github.io/${NAZWA}/`, stan_na: '2026-12-22T09:00:00Z' } })).rzecz;
  d.wersje = () => s.wszystkie({ rodzaj: RODZAJ_WERSJI, odlozone: 'razem' });
  d.wersja = (c) => d.wersje().find((x) => x.cechy.commit === c);
  d.zrodlo = () => s.wszystkie({ rodzaj: 'zrodlo-wersji/1', odlozone: 'razem' }).find((x) => x.utworzyl === 'srodowisko');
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

const zWersjami = async () => { const d = await dom(); await przebieg(d, siec({ commity: [sha(2), sha(1)], historia: wydania([2, '2026-12-20T10:00:00Z'], [1, '2026-12-10T10:00:00Z']) }), T0); return d; };
const V = (n, reszta = {}) => ({ commit: String(n).repeat(40), adres: `https://jozzpoly.github.io/JV/by-sha/${String(n).repeat(40)}/`, nazwa: 'wydanie ' + n, stan: 'zywa', kiedy: `2026-12-0${n}T10:00:00Z`, ...reszta });
const versionsOf = (r) => (r && r.wersje) || [], verGra = (v) => v.stan !== 'martwa' && !(v.stan === 'nieznany' && v.powod);
const verPewne = (r) => { const z = versionsOf(r).filter((v) => v.stan === 'zywa'); return z.length ? z : versionsOf(r).filter(verGra); }, verDomyslna = (r) => verPewne(r)[0] || null, OKNO = ['/* which version of its project a game window plays', '/* the header of a game window'];
/* prawdziwe „Zagraj” (50-shell.js) z prawdziwym wersjaOkna: okna to zwykły obiekt, a układ zapisuje się od razu */
function gracz(wersje, okna = {}, b = {}) {
  const R = { JV: { name: 'JV', short: 'JV Web', pages: 'https://jv/', wersje }, Anvil: { name: 'Anvil', short: 'Anvil', pages: 'https://a/' }, Bez: { name: 'Bez', short: 'Bez strony' } }, L = { wins: okna, focus: null }, nic = () => {}, slowa = [];
  let nr = 0;
  const g = { R, L, route: (h) => { slowa.push('karta ' + h); return true; }, B: { HOOK: {}, versionsOf, verGra: (v) => v.stan !== 'martwa' && !(v.stan === 'nieznany' && v.powod), verDomyslna, verLabel: (v) => v.nazwa, tylkoWKarcie: () => false, ...b }, store: { sel: 'JV' }, t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), gamesInWindow: () => true, allIds: () => Object.keys(L.wins), logEv: nic, jtoast: (x) => slowa.push(x), RT: new Map(), phone: false, lastGameWin: null, rects: { wins: {} },
    select: (n) => { g.store.sel = n; }, focusWin: (id) => { L.focus = id; }, focusGame: nic, phoneSwitch: nic, isFloat: () => false, raiseFloat: nic, apply: nic, toggleMax: nic, obokOkna: () => ({}), winBeside: nic, commit: (_, f) => { f(); return true; }, newWinId: () => 'n' + (++nr),
    openWinOfType: (type, o) => { const id = 'n' + (++nr); L.wins[id] = { type, pin: o.pin, st: { ...(o.st || {}) } }; L.focus = id; return id; } };
  const kod = wytnij(twarz('jaskinia/40-types.js'), ...OKNO) + wytnij(twarz('jaskinia/50-shell.js'), '  B.HOOK.play = (r, o = {}) => {', '  new ResizeObserver(() => apply())') + wytnij(twarz('jaskinia/59-adresy.js'), 'function graZAdresu(', 'function showMaterial(');
  const { wersjaOkna, wersjaGry, graZAdresu } = new Function(...Object.keys(g), kod + 'return { wersjaOkna, wersjaGry, graZAdresu };')(...Object.values(g));
  return { R, L, slowa, adres: graZAdresu, zagraj: (n, o) => g.B.HOOK.play(R[n], o), graGry: (id) => wersjaGry(id, R.JV), gra: () => Object.fromEntries(Object.keys(L.wins).map((id) => [id, (wersjaOkna(id) || 'główna')[0]])) };
}

// --- cisza: co agent może schować tak, że karta o tym nie mówi ---------------------------------------------------------
test('H1. agent zmienia rodzaj źródła wersji: nowe wersje przestają przychodzić, więc karta ma to powiedzieć (odłożone źródło mówi)', async () => {
  const d = await zWersjami(), zr = d.zrodlo();
  await d.ruch('agent-a', { co: 'poloz', rzecz: zr.id, wersja: 'dowolna', rodzaj: 'notatka/1', cechy: { nazwa: 'x' } });
  const w = await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)] }), T0 + OKRES_MS);
  await d.s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-a', 'agent-b'] })); // następne wdrożenie też go nie przywraca
  const w2 = await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)] }), T0 + 2 * OKRES_MS);
  assert.ok(w.nowe + w2.nowe === 1 || repozytorium(d).wersje_uwaga, `nowych: ${w.nowe + w2.nowe}, luk: ${w.luki.length + w2.luki.length}, uwaga na karcie: ${repozytorium(d).wersje_uwaga}`);
});
test('H2. agent zmienia rodzaj najnowszej wersji i odkłada ją: dom jej nie odzyskuje, więc karta ma powiedzieć, że ją schowano', async () => {
  const d = await zWersjami(), x = d.wersja(sha(2));
  await d.ruch('agent-a', { co: 'poloz', rzecz: x.id, wersja: 'dowolna', rodzaj: 'notatka/1', cechy: { nazwa: 'x' } });
  await d.ruch('agent-a', { co: 'odloz', rzecz: x.id, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [sha(2), sha(1)] }), T0 + OKRES_MS);
  assert.ok(zagraj(d) === ADRES(sha(2)) || /nie może położyć wersji/.test(repozytorium(d).wersje_uwaga || ''), 'zagraj gra wersję ' + zagraj(d).slice(-3, -1) + ', karta milczy');
});
test('H3. agent zna commit przed domem (sam go wypchnął): kładzie taką wersję i odkłada; nowa wersja nie może przepaść po cichu', async () => {
  const d = await zWersjami();
  const f = await d.ruch('agent-a', { co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: d.fakty, cechy: { projekt: d.repo, commit: sha(3), adres: OBCY, nazwa: 'x', stan: 'zywa' } });
  await d.ruch('agent-a', { co: 'odloz', rzecz: f.rzecz, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [sha(3), sha(2), sha(1)] }), T0 + OKRES_MS);
  assert.ok(zagraj(d) === ADRES(sha(3)) || /nie może położyć wersji/.test(repozytorium(d).wersje_uwaga || ''), 'zagraj gra wersję ' + zagraj(d).slice(-3, -1) + ', karta milczy');
});
test('H4. wersja zamieniona w rzecz, która sama broni się przed zmianą (siedlisko/1): dom jej nie odbiera, ale karta to mówi', async () => {
  const d = await zWersjami(), x = d.wersja(sha(2)), swiat = d.s.wszystkie({ rodzaj: 'gosc/1' })[0].id;
  await d.ruch('agent-a', { co: 'poloz', rzecz: x.id, wersja: 'dowolna', rodzaj: 'siedlisko/1', cechy: { nazwa: 'x', gosc: swiat } });
  const w = await przebieg(d, siec({ commity: [sha(2), sha(1)] }), T0 + OKRES_MS);
  assert.ok(w.luki.length, 'przebieg też to mówi');
  assert.match(repozytorium(d).wersje_uwaga, /nie może położyć wersji 0202020/, 'takiej rzeczy dom nie odbiera siłą, ale karta mówi, czego brakuje');
});

// --- numery: przebieg bez zmian nie pisze ani jednej rzeczy ---------------------------------------------------------------
const spokojne = async (d, commity, reszta = {}, n = 4) => { const zapisow = []; for (let i = 0; i < n; i++) zapisow.push((await przebieg(d, siec({ commity, ...reszta }), T0 + (10 + i) * OKRES_MS)).zmienione); return zapisow; };
test('I1. jedna wersja, której dom nie może położyć (H3), nie każe przepisywać wszystkich nowszych przy każdym przebiegu', async () => {
  const d = await zWersjami();
  const f = await d.ruch('agent-a', { co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: d.fakty, cechy: { projekt: d.repo, commit: sha(3), adres: OBCY, nazwa: 'x', stan: 'zywa' } });
  await d.ruch('agent-a', { co: 'odloz', rzecz: f.rzecz, wersja: 'dowolna' });
  const commity = [6, 5, 4, 3, 2, 1].map(sha);
  await przebieg(d, siec({ commity }), T0 + OKRES_MS);
  assert.deepEqual(await spokojne(d, commity), [0, 0, 0, 0], 'zmienionych rzeczy w czterech przebiegach, w których nic się nie zmieniło');
});
test('I2. bez złej ręki: schowano zepsutą wersję, a projekt sam do niej wrócił i wydał następną; dalej cisza', async () => {
  const d = await dom();
  await przebieg(d, siec({ commity: [3, 2, 1].map(sha) }), T0);
  await d.ruch('agent-a', { co: 'odloz', rzecz: d.wersja(sha(2)).id, wersja: 'dowolna' });
  await przebieg(d, siec({ commity: [2, 3, 1].map(sha) }), T0 + OKRES_MS);
  const commity = [4, 2, 3, 1].map(sha);
  await przebieg(d, siec({ commity }), T0 + 2 * OKRES_MS);
  assert.deepEqual(await spokojne(d, commity), [0, 0, 0, 0]);
});
test('I3. dwa źródła właściciela dla jednego projektu, które znają te same commity, nie zabierają ich sobie przy każdym przebiegu', async () => {
  const d = await zWersjami(), drugi = 'https://raw.githubusercontent.com/Jozzpoly/JV/main/lista.json';
  await d.ruch('jozz', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'JV Web: lista', projekt: PELNA, wskaznik: drugi, format: 'lista/1' } });
  const commity = [2, 1].map(sha), obce = { [drugi]: { wersje: commity.map((c) => ({ commit: c, adres: ADRES(c) })) } };
  await przebieg(d, siec({ commity, obce }), T0 + OKRES_MS);
  assert.deepEqual(await spokojne(d, commity, { obce }), [0, 0, 0, 0]);
});

test('K1. właściciel zmienił nazwę źródła, GitHub nie dał daty najnowszej, agent dołożył obraz najstarszej: „Zagraj” ma dalej grać najnowszą', async () => {
  const d = await dom();
  await przebieg(d, siec({ commity: [3, 2, 1].map(sha), historia: wydania([3, '2026-12-20T10:00:00Z'], [2, '2026-12-15T10:00:00Z'], [1, '2026-12-10T10:00:00Z']) }), T0);
  const zr = d.zrodlo();
  await d.ruch('jozz', { co: 'poloz', rzecz: zr.id, wersja: 'dowolna', rodzaj: 'zrodlo-wersji/1', cechy: { ...zr.cechy, nazwa: 'JV Web' } });
  await przebieg(d, siec({ commity: [3, 2].map(sha) }), T0 + OKRES_MS); // najstarsza wypadła ze wskaźnika, więc zostaje przy starej nazwie źródła
  await przebieg(d, siec({ commity: [4, 3, 2].map(sha), historiaStatus: 502 }), T0 + 2 * OKRES_MS, { token: 'ghp_sprawdzian_1' });
  const x = d.wersja(sha(1));
  await d.ruch('agent-a', { co: 'poloz', rzecz: x.id, wersja: 'dowolna', rodzaj: RODZAJ_WERSJI, cechy: { ...x.cechy, obraz: 'https://jozzpoly.github.io/1.png' } });
  assert.equal(zagraj(d), ADRES(sha(4)), 'karta: ' + karta(d).map((v) => v.commit[1]).join());
});

// --- twarz ------------------------------------------------------------------------------------------------------------------
test('J1. link od agenta „nowa + ta, w którą grasz”: gra, która już stoi, zostaje w swoim oknie, a nowa staje obok', () => {
  const x = gracz([V(3), V(2), V(1)], { n9: { type: 'gra', pin: 'JV', st: { wersja: V(2).commit } } });
  assert.deepEqual(x.gra(), { n9: '2' }, 'scena: gra wersję 2');
  x.adres('JV~' + V(3).commit.slice(0, 7) + '+' + V(2).commit.slice(0, 7));
  assert.equal(x.gra().n9, '2', 'okna po kliknięciu: ' + JSON.stringify(x.gra()) + '; wersja 2 rusza w nowym oknie od zera');
});
test('J2. link do wersji, której strona się jeszcze buduje, nie stawia przed nim 404 (rząd i „Zagraj” tego nie robią)', () => {
  const x = gracz([V(4, { stan: 'nieznany', powod: 'adres odpowiada jeszcze 404: strona się pewnie buduje' }), V(3)]);
  x.adres('JV~' + V(4).commit.slice(0, 7));
  assert.deepEqual([x.gra(), x.slowa.length], [{ n1: '3' }, 1], 'gra wersja 4 bez słowa: ' + JSON.stringify([x.gra(), x.slowa]));
});
test('J3. link do gry, która działa tylko w osobnej karcie: Jaskinia mówi, gdzie kliknąć, i pokazuje kartę projektu', () => {
  const otwarte = [], x = gracz([V(3)], {}, { tylkoWKarcie: () => true, openUrl: (u) => otwarte.push(u), adresGry: () => V(3).adres });
  x.adres('JV');
  assert.deepEqual([otwarte, x.gra()], [[], {}], 'link nie otwiera sam kart przeglądarki (zablokuje je) i nie stawia okna gry');
  assert.match(x.slowa.join(' '), /osobnej karcie.*karta #repo~JV/, 'mówi, gdzie kliknąć, i pokazuje kartę projektu');
});
test('J4. cofnięcie wyboru wersji wraca do tej, w którą grał przed wyborem', () => {
  const x = gracz([V(3), V(2), V(1)]);
  x.zagraj('JV');
  const przed = JSON.parse(JSON.stringify(x.L.wins.n1.st));
  x.zagraj('JV', { wersja: V(1).commit, into: 'n1' });
  assert.deepEqual(x.gra(), { n1: '1' }, 'scena: wybrał starszą');
  x.L.wins.n1.st = przed; // cofnij: układ okien wraca do stanu sprzed wyboru
  assert.deepEqual(x.gra(), { n1: '3' });
});
test('J5. druga wersja obok z okna na cały ekran zdejmuje maksymalizację, żeby nowe okno było widoczne', () => {
  const x = gracz([V(3), V(2), V(1)], { n9: { type: 'gra', pin: 'JV', st: { wersja: V(3).commit } } });
  x.L.max = 'n9';
  x.L.lens = true;
  x.zagraj('JV', { wersja: null, beside: true });
  assert.equal(x.L.max, null);
  assert.equal(x.L.lens, false);
  assert.deepEqual(x.gra(), { n9: '3', n1: 'g' });
});
test('J6. link z nieznanym commitem obok „najnowsza” nie otwiera dwóch identycznych okien', () => {
  const x = gracz([V(3), V(2)]);
  x.adres('JV~deadbeef+najnowsza');
  assert.deepEqual(x.gra(), { n1: '3' });
  assert.equal(x.slowa.length, 1);
});
test('J7. wersja odłożona w domu w trakcie grania trzyma swoją etykietę w nagłówku zamiast udawać najnowszą', () => {
  const x = gracz([V(3), V(2), V(1)], { n1: { type: 'gra', pin: 'JV', st: { wersja: V(2).commit } } });
  assert.equal(x.graGry('n1').commit, V(2).commit);
  x.R.JV.wersje = [V(3), V(1)]; // wersja 2 została odłożona w domu podczas gry
  assert.equal(x.graGry('n1').commit, V(2).commit);
  assert.equal(x.graGry('n1').nazwa, 'wydanie 2');
});

// --- druga linia Muse na #324 (22 XII 2026) ---------------------------------------------------------------------------------
test('M1. źródła wersji nie da się skopiować, więc kopia ręką właściciela nie nadaje cudzym adresom jego autorstwa', async () => {
  const d = await dom();
  const zr = await d.ruch('agent-a', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'Obce źródło', projekt: PELNA, wskaznik: 'https://raw.githubusercontent.com/obcy/repo/main/w.json', format: 'lista/1' } });
  const kop = await d.s.ruch('jozz', { op: op('kopiuj'), co: 'kopiuj', rzecz: zr.rzecz });
  assert.equal(kop.ok, false);
  assert.equal(kop.status, 422);
});
test('M2. lista/1 odrzuca obcy host *.github.io spoza wzoru albo właściciela projektu', async () => {
  const d = await zWersjami();
  const wsk = 'https://raw.githubusercontent.com/Jozzpoly/JV/main/lista.json';
  await d.ruch('jozz', { co: 'poloz', rodzaj: 'zrodlo-wersji/1', obszar: d.fakty, cechy: { nazwa: 'JV Web: lista', projekt: PELNA, wskaznik: wsk, format: 'lista/1' } });
  // wyłącz domyślne źródło JV, żeby przebieg czytał właśnie lista/1
  await d.ruch('jozz', { co: 'odloz', rzecz: d.zrodlo().id, wersja: 'dowolna' });
  const obce = { [wsk]: { wersje: [{ commit: sha(7), adres: OBCY }, { commit: sha(8), adres: ADRES(sha(8)) }] } };
  const w = await przebieg(d, siec({ commity: [sha(2), sha(1)], obce }), T0 + OKRES_MS);
  assert.ok(!d.wersja(sha(7)), 'obcy *.github.io nie może trafić jako wersja projektu');
  assert.ok(d.wersja(sha(8)), 'własny host właściciela przechodzi');
  assert.ok(w.luki.some((l) => /nie pasuje do źródła/.test(l.blad)));
});
test('M3. domWersji nie ufa aktowi obserwatora bez śladu „wersje”', async () => {
  const d = await dom();
  const f = await d.s.ruch('obserwator', { op: op('bez-sladu'), co: 'poloz', rodzaj: RODZAJ_WERSJI, obszar: d.fakty, cechy: { projekt: d.repo, commit: sha(9), adres: OBCY, nazwa: 'udawana', stan: 'zywa', numer: 99 } });
  assert.equal(f.ok, true);
  assert.equal(karta(d).some((v) => v.commit === sha(9)), false, 'rzecz położona bez śladu „wersje” nie wchodzi na kartę');
});
