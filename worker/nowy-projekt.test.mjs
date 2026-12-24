// Projekt bez repozytorium (projekt/1) między projektami Jozza (15 XII 2026): worker/jaskinia-dane.mjs, rekordProjektu.
// Jego słowa z 16 XI o rodzeniu nowych projektów razem z Jaskinią: „To jest dla mnie w chuj ważne!”.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Rdzen } from './miejsce.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';
import { DaneJaskini, rekordProjektu, zapamietajPlik, POLA_REPO } from './jaskinia-dane.mjs';

// kształt pustego repozytorium z pliku starej (MinecraftLike, 8 XII 2026): nowy projekt ma mieć te same pola, bo czytają je okna
const PUSTE = { name: 'MinecraftLike-Fun-Project', short: 'MinecraftLike', family: 'poczatki', private: false, desc: null, api: true, api_gaps: [], api_fetched: null, identity: 'Puste repo bez żadnego commita, czyli miejsce zostawione na pomysł.',
  stated: [], readme: { lead: null }, url: 'https://github.com/Jozzpoly/MinecraftLike-Fun-Project', pages: null, tab: false, wejscie: null, created: '2026-09-24T18:54:19Z', pushed: '2026-09-24T18:54:21Z', default: null, empty: true,
  last_ts: null, age: null, heat: -1, feniks: false, commits: 0, merges: 0, first_ts: null, active_days: 0, days: {}, hours: null, weekdays: null, authors: null, coauthors: null, max_day: null, branches: [], alias_groups: [], stems: [],
  prs: { total: 0, open: 0, draft: 0, merged: 0, closed: 0, first: null, open_list: [] }, ci: { runs: 0, def: null, any: null }, issues: [],
  tree: { files: null, md: null, dated_md: null, code_kb: null, md_kb: null, workflows: null, root_index_html: null, big_files: [] }, state: null, head_sha: null, stack: [], langs: [], docs: [], pkg: null, lessons_out: [], lessons_in: [],
  life: 'puste', mix: { aktywne: 0, swieze: 0, stare: 0, wchloniete: 0, domyslna: 0 }, findings: [], score: 0 };
const plik = () => ({ estate: { generated: '2026-12-15T04:30+00:00', generated_ts: 1797309000, totals: { commits: 0 }, coverage: {} },
  families: [{ id: 'materia', name: 'Materia i świat', repos: ['Planeta'] }, { id: 'poczatki', name: 'Pierwsze próby', repos: [PUSTE.name] }, { id: 'nowe', name: 'Bez rodziny', repos: [] }],
  repos: [{ ...PUSTE, name: 'Planeta', short: 'Planeta', family: 'materia', empty: false, commits: 12, days: { '2026-12-10': 12 }, life: 'żywe' }, PUSTE], prolog: [], laws: [], dna: [], lessons: [], methods: [], cases: [], ledger: [], open: [], estate_stated: [] });

async function dom() {
  let t = Date.UTC(2026, 11, 15, 20, 0, 0);
  const r = new Rdzen(sqlZNode(), { teraz: () => (t += 1000) });
  const s = new Srodowisko(r);
  await s.zasiej(ziarna({ wlasciciel: 'jozz', uczestnicy: ['agent-x'] }));
  zapamietajPlik(r, { napis: JSON.stringify(plik()), zebrane: '2026-12-15T04:30:00.000Z' });
  const dane = new DaneJaskini();
  let n = 0;
  return { r, s, dane, widok: () => { const o = dane.odpowiedz(r, s); assert.equal(o.status, 200, o.blad); return JSON.parse(o.tekst); }, ruch: (kto, x) => s.ruch(kto, { op: 'np-test-' + String(++n).padStart(4, '0'), ...x }) };
}

test('NP1. projekt właściciela staje między jego projektami: w rodzinie, z identyfikatorem do słów, we wszystkich polach, które czytają okna', async () => {
  const { widok, ruch, dane } = await dom();
  const przed = widok(), odcisk = dane.odcisk;
  assert.equal(przed.repos.length, 2);
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Świat z gliny', opis: 'Planeta, którą lepię palcem.', rodzina: 'materia' } });
  assert.equal(w.ok, true, JSON.stringify(w));
  const po = widok(), p = po.repos.at(-1);
  assert.equal(po.repos.length, 3);
  assert.equal(p.short, 'Świat z gliny');
  assert.equal(p.name, 'Swiat-z-gliny', 'klucz bez spacji i polskich znaków: idzie do adresów i selektorów');
  assert.equal(p.projekt, w.rzecz);
  assert.equal(p.identity, 'Planeta, którą lepię palcem.');
  assert.equal(p.url, null, 'nie udaje repozytorium');
  assert.equal(po.estate.zrodla.repo_id['Swiat-z-gliny'], w.rzecz, 'słowo przy nim ma gdzie leżeć');
  assert.deepEqual(po.families.find((f) => f.id === 'materia').repos, ['Planeta', 'Swiat-z-gliny']);
  assert.deepEqual(Object.keys(PUSTE).filter((k) => !(k in p)), [], 'żadnego pola pustego repozytorium nie brakuje');
  assert.notEqual(dane.odcisk, odcisk, 'otwarte strony dostaną dzwonek');
  assert.deepEqual([po.estate.totals.commits, po.estate.estate_days], [przed.estate.totals.commits, przed.estate.estate_days], 'sumy całości bez zmian');
  for (const [klucz, x] of Object.entries(po.estate.zrodla.pola.repo)) assert.equal(x.dom + x.plik, po.repos.filter((q) => klucz.split('.')[0] in q).length, klucz);
  assert.ok(POLA_REPO.length > 0);
});

test('NP2. projekt agenta nie wchodzi między jego projekty bez jego ręki; przyjęta propozycja wchodzi; odłożony znika', async () => {
  const { widok, ruch } = await dom();
  const a = await ruch('agent-x', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Pomysł agenta' } });
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal(widok().repos.length, 2);
  const j = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Mój' } });
  assert.equal(widok().repos.length, 3);
  const r = await ruch('jozz', { co: 'odloz', rzecz: j.rzecz, wersja: j.wersja });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(widok().repos.length, 2);
});

// Zmiana i odłożenie z karty projektu (16 XII 2026, twarz/jaskinia/55d-nowy-projekt.js): te same ruchy, które wysyła okno.
test('NP4. zmiana nazwy, zdania i rodziny: ta sama rzecz pod nowym kluczem, cecha spoza okna zostaje, spóźniony zapis dostaje 409 i niczego nie nadpisuje', async () => {
  const { widok, ruch, s } = await dom();
  const gra = 'https://przyklad.test/gra/';
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'TEstProject', opis: 'próba', rodzina: 'nowe', zagraj: gra } });
  assert.equal(w.ok, true, JSON.stringify(w));
  const odczyt = s.rzecz(w.rzecz);
  assert.equal(odczyt.wersja, w.wersja, 'okno dostaje znacznik z odczytu rzeczy');
  const z = await ruch('jozz', { co: 'poloz', rzecz: w.rzecz, wersja: odczyt.wersja, rodzaj: 'projekt/1', cechy: { ...odczyt.cechy, nazwa: 'Świat z gliny', opis: 'Planeta, którą lepię palcem.', rodzina: 'materia' } });
  assert.equal(z.ok, true, JSON.stringify(z));
  assert.equal(z.rzecz, w.rzecz, 'to nadal ta sama rzecz');
  const po = widok(), p = po.repos.filter((r) => r.projekt === w.rzecz);
  assert.equal(p.length, 1, 'stara nazwa nie zostaje obok nowej');
  assert.deepEqual([p[0].name, p[0].short, p[0].identity, p[0].family, p[0].pages], ['Swiat-z-gliny', 'Świat z gliny', 'Planeta, którą lepię palcem.', 'materia', gra]);
  assert.deepEqual([po.estate.zrodla.repo_id['Swiat-z-gliny'], po.estate.zrodla.repo_id.TEstProject], [w.rzecz, undefined], 'po identyfikatorze okna znajdują nowy klucz');
  assert.deepEqual(po.families.find((f) => f.id === 'materia').repos, ['Planeta', 'Swiat-z-gliny']);
  const pozno = await ruch('jozz', { co: 'poloz', rzecz: w.rzecz, wersja: odczyt.wersja, rodzaj: 'projekt/1', cechy: { ...odczyt.cechy, nazwa: 'Spóźniona' } });
  assert.equal(pozno.ok, false); assert.equal(pozno.status, 409, JSON.stringify(pozno));
  assert.equal(widok().repos.at(-1).short, 'Świat z gliny');
});

test('NP5. odłożony projekt znika z okien, ale rzecz zostaje; „Cofnij” oddaje go takiego samego, a po cudzej zmianie odmawia', async () => {
  const { widok, ruch, s } = await dom();
  const cechy = { nazwa: 'Świat z gliny', opis: 'Planeta.', rodzina: 'materia', zagraj: 'https://przyklad.test/gra/' };
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy });
  const przed = widok().repos.at(-1);
  const o = await ruch('jozz', { co: 'odloz', rzecz: w.rzecz, wersja: w.wersja });
  assert.equal(o.ok, true, JSON.stringify(o));
  assert.equal(widok().repos.some((r) => r.projekt === w.rzecz), false);
  assert.equal(widok().estate.zrodla.repo_id['Swiat-z-gliny'], undefined);
  assert.equal(s.rzecz(w.rzecz).odlozone, true, 'zostaje w domu');
  assert.equal((await ruch('jozz', { co: 'przywroc', rzecz: w.rzecz, wersja: w.wersja })).status, 409, 'znacznik sprzed odłożenia nie wystarcza');
  const p = await ruch('jozz', { co: 'przywroc', rzecz: w.rzecz, wersja: o.wersja });
  assert.equal(p.ok, true, JSON.stringify(p));
  assert.deepEqual(widok().repos.at(-1), przed, 'wraca ten sam, z adresem do grania i w swojej rodzinie');
  assert.deepEqual(s.rzecz(w.rzecz).cechy, cechy);
});

// npPoDanych wycięte z pliku twarzy i uruchomione w Node na zmyślonym układzie (wzór: worker/feedback-slowo.test.mjs).
test('NP6. nowa nazwa to nowy klucz: zaznaczenie, przypięcia, karty na Ścianie, zapisane układy i kroki Ctrl+Z idą za rzeczą, także gdy dwa projekty zamienią się nazwami', () => {
  const zrodlo = readFileSync(new URL('../twarz/jaskinia/55d-nowy-projekt.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const od = zrodlo.indexOf('let npKlucze = null'), doKad = zrodlo.indexOf('\n{ const przyjmij = B.przyjmijDane');
  assert.ok(od > 0 && doKad > od, 'funkcja npPoDanych stoi tam, gdzie szuka jej sprawdzian');
  const okno = (pin, cards) => ({ type: 'karta', pin, st: cards ? { cards } : {} });
  const uklad = { wins: { a: okno('A'), b: okno('B'), s: okno(null, { A: { x: 1 }, B: { x: 2 }, Planeta: { x: 3 } }) }, closed: [{ win: okno('A') }] };
  const store = { sel: 'A', spaces: [{ id: 'u1', L: uklad }], saved: [{ data: { L: { wins: { z: okno('B') } } } }], trash: [] };
  const hist = { u1: { undo: [{ label: 'x', L: { wins: { a: okno('A') } } }], redo: [] } };
  const REPOS = [], R = {}, kafel = { dataset: { repo: 'A' } }, widziane = [];
  let ids = {}, zapisow = 0;
  const po = new Function('store', 'L', 'REPOS', 'R', 'D', 'PRZ', 'hist', 'document', 'updateSelStyle', 'pasekAdresu', 'persist', 'npIdy', zrodlo.slice(od, doKad) + '\nreturn npPoDanych;')(
    store, uklad, REPOS, R, { repos: REPOS }, new Map([['p', { inst: { naDane: () => widziane.push(REPOS.map((r) => r.name)) } }]]), hist, { querySelectorAll: () => [kafel] }, () => {}, () => {}, () => { zapisow++; }, () => ids);
  const projekt = (name, id, family = 'materia') => ({ name, id, projekt: id, family, last_ts: null });
  const planeta = { name: 'Planeta', id: 'p', family: 'materia', last_ts: 5 };
  const dane = (...lista) => { REPOS.splice(0, REPOS.length, ...lista); for (const k of Object.keys(R)) delete R[k]; for (const r of lista) R[r.name] = r; ids = Object.fromEntries(lista.map((r) => [r.name, r.id])); po(); };
  dane(planeta, projekt('A', '1'), projekt('B', '2'));
  assert.equal(zapisow, 0, 'pierwsze dane niczego nie ruszają');
  dane(planeta, projekt('B', '1'), projekt('A', '2')); // dwa projekty zamieniły się nazwami
  assert.equal(store.sel, 'B');
  assert.deepEqual([uklad.wins.a.pin, uklad.wins.b.pin, uklad.closed[0].win.pin, store.saved[0].data.L.wins.z.pin, hist.u1.undo[0].L.wins.a.pin, kafel.dataset.repo], ['B', 'A', 'B', 'A', 'B', 'B']);
  assert.deepEqual(uklad.wins.s.st.cards, { B: { x: 1 }, A: { x: 2 }, Planeta: { x: 3 } });
  assert.deepEqual([widziane.length, zapisow], [0, 1], 'sama nazwa nie rusza Przestrzeni');
  dane(planeta, projekt('B', '1', 'feniks'), projekt('A', '2')); // inna rodzina: kafel wychodzi i wraca
  assert.deepEqual(widziane, [['Planeta', 'A']]);
  assert.deepEqual(REPOS.map((r) => r.name), ['Planeta', 'B', 'A'], 'lista projektów wraca w tej samej kolejności');
  dane(planeta, projekt('A', '2')); // zaznaczony projekt odłożony
  assert.equal(store.sel, 'Planeta');
  assert.equal(uklad.wins.a.pin, 'B', 'przypięte okno czeka na swój projekt');
});

// „Zagraj” do gry albo pracy z domu (24 XII 2026): projekt, nad którym pracuje cała ekipa, ma zawsze najnowszą grę i własne życie, a przyjmuje się go raz.
test('NP7. „Zagraj” z linkiem do gry w domu otwiera zawsze najnowszą, a zmiany gry są życiem projektu', async () => {
  const { widok, ruch, s, r } = await dom(), przed = widok().estate.totals.commits, strona = (n) => `<!doctype html><title>gra ${n}</title>`, kodZ = async (kto, n) => { const o = await s.kod(kto, strona(n), { op: 'np7-kod-' + n + '-00001' }); assert.equal(o.ok, true, JSON.stringify(o)); return o.zapis; };
  const k1 = await kodZ('agent-x', 1), g = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Auto z części', opis: 'auto', kod: k1, umowa: 'okno/3' } }); assert.equal(g.skutek, 'polozone', JSON.stringify(g));
  const zagraj = 'https://dom.test/rzecz/auto-z-czesci-' + g.rzecz, w = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Ultimate', zagraj } }); assert.equal(w.ok, true, JSON.stringify(w));
  const p1 = widok().repos.at(-1); assert.equal(p1.pages, 'https://dom.test/gosc/' + k1); assert.deepEqual([p1.gra, p1.swiat, p1.commits, p1.life, p1.empty], [{ id: g.rzecz, nazwa: 'Auto z części' }, null, 1, 'żywe', false]);
  const k2 = await kodZ('agent-x', 2), o = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', rzecz: g.rzecz, wersja: g.wersja, cechy: { nazwa: 'Auto z części', opis: 'auto', kod: k2, umowa: 'okno/3', zmiana: k2.slice(0, 10) + ' jazda.js, kamera.js: łagodniejszy skręt' } }); assert.equal(o.ok, true, JSON.stringify(o));
  let czytane = 0; const q = s.q.bind(s); s.q = (z, ...a) => { const l = q(z, ...a); if (/a\.nr > \?/.test(z) && /JOIN zapisy/.test(z)) czytane += l.length; return l; };
  const p2 = widok().repos.at(-1); assert.equal(p2.pages, 'https://dom.test/gosc/' + k2, 'nowa wersja gry, a projektu nikt nie ruszał'); assert.equal(czytane, 1, 'czyta tylko nową zmianę'); s.q = q;
  assert.deepEqual([p2.commits, p2.ostatnie.map((x) => x.co), p2.authors.map((x) => x[1]), Object.values(p2.days).reduce((a, b) => a + b, 0)], [2, ['łagodniejszy skręt', ''], [2], 2]);
  assert.deepEqual(new DaneJaskini().odpowiedz(r, s).tekst.length > 0 && JSON.parse(new DaneJaskini().odpowiedz(r, s).tekst).repos.at(-1), p2, 'świeża instancja liczy to samo co ta, która dokładała');
  assert.equal(widok().estate.totals.commits, przed, 'sumy commitów całości bez zmian');
});

test('NP8. „Zagraj” z linkiem do pracy otwiera jej narzędzie i mówi, który to świat; praca odłożona albo zamknięta przed gościem nie jest grą', async () => {
  const { widok, ruch, s } = await dom(), kod = (await s.kod('agent-x', '<!doctype html><title>g</title>', { op: 'np8-kod-00001' })).zapis;
  const g = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Gra', opis: 'gra', kod, umowa: 'okno/3' } }), swiat = await ruch('agent-x', { co: 'poloz', rodzaj: 'siedlisko/1', cechy: { nazwa: 'Duża wyspa', gosc: g.rzecz, stan: { a: 1 } } }); assert.equal(swiat.skutek, 'polozone', JSON.stringify(swiat));
  await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'U', zagraj: 'https://dom.test/rzecz/duza-wyspa-' + swiat.rzecz } }); const jest = () => widok().repos.at(-1);
  assert.deepEqual([jest().pages, jest().gra.id, jest().swiat], ['https://dom.test/gosc/' + kod, g.rzecz, { id: swiat.rzecz, nazwa: 'Duża wyspa' }]);
  // obszar, do którego gość nie ma wstępu: dokument czyta każdy, więc nie ma w nim ani gry, ani nazwy świata
  const zamk = await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Schowane', widzi: 'wlasciciel' } }); const pr = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', rzecz: swiat.rzecz, wersja: s.rzecz(swiat.rzecz).wersja, obszar: zamk.rzecz, cechy: s.rzecz(swiat.rzecz).cechy }); assert.equal(pr.ok, true, JSON.stringify(pr));
  assert.equal(s.dla(null).rzecz(swiat.rzecz), null); assert.deepEqual([jest().short, jest().pages, jest().gra, jest().swiat, jest().life], ['U', null, undefined, undefined, 'puste']); assert.doesNotMatch(JSON.stringify(jest()), /Duża wyspa/);
});

// Zwykłe czytanie tej zmiany (24 XII 2026) znalazło cztery drogi, na których dokument mówił za dużo albo nieprawdę
test('NP9. życie projektu: powód raz, przy tym, kto zmienił; po zamknięciu obszaru dawny powód znika; nazwa uczestnika jest świeża', async () => {
  const { widok, ruch, s, r } = await dom(), kodZ = async (n) => (await s.kod('agent-x', '<!doctype html><title>' + n + '</title>', { op: 'np9-kod-0000' + n })).zapis, jest = () => widok().repos.at(-1), swieza = () => JSON.parse(new DaneJaskini().odpowiedz(r, s).tekst).repos.at(-1);
  const obszar = async (nazwa) => (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa, widzi: 'wszyscy' } })).rzecz, A = await obszar('A'), B = await obszar('B'), k1 = await kodZ(1), k2 = await kodZ(2);
  const g = (await ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', obszar: A, cechy: { nazwa: 'Gra', opis: 'g', kod: k1, umowa: 'okno/3' } })).rzecz, zmien = async (kto, cechy, gdzie = A) => { const x = s.rzecz(g), o = await ruch(kto, { co: 'poloz', rzecz: g, wersja: x.wersja, rodzaj: 'gosc/1', obszar: gdzie, cechy: { ...x.cechy, ...cechy } }); assert.equal(o.ok, true, JSON.stringify(o)); };
  await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'U', zagraj: 'https://dom.test/rzecz/' + g } });
  await zmien('jozz', { kod: k2, zmiana: k2.slice(0, 10) + ' jazda.js: powód z obszaru A' }); await zmien('jozz', { nazwa: 'Gra, inna nazwa' }); await zmien('jozz', { kod: k1, zmiana: '' }); await zmien('jozz', { kod: k2, zmiana: k2.slice(0, 10) + ' jazda.js: powód z obszaru A' });
  assert.deepEqual(jest().ostatnie.map((x) => x.co), ['', '', '', 'powód z obszaru A', ''], 'nowa nazwa i powrót do dawnego kodu to zmiany bez cudzego powodu'); assert.deepEqual(swieza(), jest());
  await zmien('jozz', { zmiana: '' }, B); assert.match(JSON.stringify(jest()), /powód z obszaru A/); const oa = s.rzecz(A);
  await ruch('jozz', { co: 'poloz', rzecz: A, wersja: oa.wersja, rodzaj: 'obszar/1', cechy: { ...oa.cechy, widzi: 'wlasciciel' } });
  assert.doesNotMatch(JSON.stringify(jest()), /powód z obszaru A/, 'A jest już zamknięte, więc jego powody też'); assert.deepEqual(swieza(), jest()); assert.equal(jest().commits, 6, 'sam fakt zmian zostaje');
  const u = s.wszystkie({ rodzaj: 'uczestnik/1' }).find((x) => x.cechy.imie === 'jozz'); await ruch('jozz', { co: 'poloz', rzecz: u.id, wersja: u.wersja, rodzaj: 'uczestnik/1', cechy: { ...u.cechy, nazwa: 'Nowa Nazwa' } });
  assert.deepEqual([jest().ostatnie[0].kto, jest().authors[0][0]], ['Nowa Nazwa', 'Nowa Nazwa']); assert.deepEqual(swieza(), jest());
});

test('NP10. „Zagraj” z linkiem do jednej wersji gry otwiera właśnie ją i nie udaje żywej; link bez nazwy działa tak samo; zepsuty nie wywraca dokumentu', async () => {
  const { widok, ruch, s } = await dom(), kodZ = async (n) => (await s.kod('agent-x', '<!doctype html><title>' + n + '</title>', { op: 'np10-kod-000' + n })).zapis, k1 = await kodZ(1), k2 = await kodZ(2);
  const g = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Gra', opis: 'g', kod: k1, umowa: 'okno/3' } }); await ruch('agent-x', { co: 'poloz', rzecz: g.rzecz, wersja: g.wersja, rodzaj: 'gosc/1', cechy: { nazwa: 'Gra', opis: 'g', kod: k2, umowa: 'okno/3' } });
  const p = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'U', zagraj: 'https://dom.test/rzecz/gra-' + g.rzecz + '@' + g.wersja } }), jest = () => widok().repos.at(-1); assert.deepEqual([jest().pages, jest().gra, jest().life], ['https://dom.test/gosc/' + k1, undefined, 'puste']);
  const daj = async (zagraj) => { await ruch('jozz', { co: 'poloz', rzecz: p.rzecz, wersja: s.rzecz(p.rzecz).wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'U', zagraj } }); return jest(); };
  assert.equal((await daj('https://dom.test/rzecz/' + g.rzecz)).pages, 'https://dom.test/gosc/' + k2); assert.equal((await daj('https://dom.test/rzecz/' + g.rzecz + '@9999')).pages, null); assert.equal((await daj('https://dom.test/rzecz/nie-ma')).pages, 'https://dom.test/rzecz/nie-ma');
});

// Jozz, 25 XII 2026, przy Coopege: „nie potrafię tego zlokalizowac, nie ma tego”. Kafel projektu włączał kod sprzed ośmiu dni, a suwaki miała ta sama gra dzisiaj
test('NP11. karta, która wskazuje dawny kod gry, otwiera tę samą grę w dzisiejszej wersji; kopia jej nie przejmuje, a odłożona gra zostawia kod, który przyjął', async () => {
  const { widok, ruch, s, r } = await dom(), kodZ = async (n) => (await s.kod('agent-x', '<!doctype html><title>' + n + '</title>', { op: 'np11-kod-000' + n })).zapis, k1 = await kodZ(1), k2 = await kodZ(2), k3 = await kodZ(3), cechy = (kod) => ({ nazwa: 'Coopege', opis: 'g', kod, umowa: 'okno/3' });
  const g = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', cechy: cechy(k1) }), p = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Coopege', zagraj: 'https://dom.test/gosc/' + k1 } }), jest = () => widok().repos.at(-1); assert.deepEqual([jest().pages, jest().gra?.id], ['https://dom.test/gosc/' + k1, g.rzecz]);
  const kopia = await ruch('agent-x', { co: 'poloz', rodzaj: 'gosc/1', cechy: { ...cechy(k1), nazwa: 'Kopia' } }); await ruch('agent-x', { co: 'poloz', rzecz: kopia.rzecz, wersja: kopia.wersja, rodzaj: 'gosc/1', cechy: { ...cechy(k3), nazwa: 'Kopia' } });
  const g2 = await ruch('agent-x', { co: 'poloz', rzecz: g.rzecz, wersja: g.wersja, rodzaj: 'gosc/1', cechy: cechy(k2) }); assert.deepEqual([jest().pages, jest().gra.id, jest().empty], ['https://dom.test/gosc/' + k2, g.rzecz, false]); assert.equal(s.kodGoscia(k1) !== null, true, 'dawny kod dalej się otwiera');
  let razy = 0; const pyt = s.graKodu.bind(s); s.graKodu = (z) => { razy++; return pyt(z); }; assert.equal(JSON.parse(new DaneJaskini().odpowiedz(r, s).tekst).repos.at(-1).gra.id, g.rzecz, 'nowa instancja pamięta'); assert.equal(razy, 0, 'historii narzędzi nie czyta się drugi raz');
  await ruch('jozz', { co: 'odloz', rzecz: g.rzecz, wersja: g2.wersja }); assert.deepEqual([jest().pages, jest().gra], ['https://dom.test/gosc/' + k1, undefined]);
  await ruch('jozz', { co: 'poloz', rzecz: p.rzecz, wersja: s.rzecz(p.rzecz).wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'Coopege', zagraj: 'https://dom.test/gosc/' + 'a'.repeat(64) } }); assert.deepEqual([jest().pages, jest().gra], ['https://dom.test/gosc/' + 'a'.repeat(64), undefined]); jest(); assert.equal(razy, 1, 'niczyj kod: pytanie raz na dobę');
});

test('NP3. nazwy: kolizja, sama interpunkcja, brak rodziny, adres do grania', () => {
  const p = (cechy, id = 'a1'.repeat(13)) => ({ id, rodzaj: 'projekt/1', utworzono: '2026-12-15T20:00:00.000Z', cechy });
  const rodziny = new Map([['materia', {}], ['nowe', {}]]);
  assert.equal(rekordProjektu(p({ nazwa: 'Planeta' }), { zajete: new Set(['Planeta', 'Planeta-2']), rodziny }).name, 'Planeta-3');
  assert.equal(rekordProjektu(p({ nazwa: '???' }), { rodziny }).name, 'projekt-a1a1a1');
  assert.equal(rekordProjektu(p({ nazwa: 'Żółw "x"/..' }), { rodziny }).name, 'Zolw-x');
  assert.equal(rekordProjektu(p({ nazwa: 'A', rodzina: 'nie-ma-takiej' }), { rodziny }).family, 'nowe');
  assert.equal(rekordProjektu(p({ nazwa: 'A', zagraj: 'https://przyklad.test/gra/' }), { rodziny }).pages, 'https://przyklad.test/gra/');
  for (const n of ['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty']) {
    const r = rekordProjektu(p({ nazwa: n }), { rodziny });
    assert.equal(r.name in {}, false, n + ': klucz nie może być tym, co ma każdy obiekt');
    assert.equal(r.short, n, 'nazwa na ekranie zostaje jego');
  }
  assert.equal(rekordProjektu(p({ nazwa: '   ' }), { rodziny }), null);
  assert.equal(rekordProjektu({ ...p({ nazwa: 'A' }), odlozone: true }, { rodziny }), null);
});

test('NP-Z. adres gry wpisany wprost ręką agenta nie trafia pod „Zagraj”, także gdy projekt leży w Nowym (atak z 16 XII 2026)', async () => {
  const { r, widok, ruch } = await dom();
  const nowe = r.meta('obszar_nowe'), gra = () => widok().repos.at(-1).pages;
  const j = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', obszar: nowe, cechy: { nazwa: 'Mój', zagraj: 'https://moja.test/gra/' } });
  assert.equal(j.skutek, 'polozone', JSON.stringify(j));
  assert.equal(gra(), 'https://moja.test/gra/');
  const a = await ruch('agent-x', { co: 'poloz', rzecz: j.rzecz, wersja: j.wersja, obszar: nowe, rodzaj: 'projekt/1', cechy: { nazwa: 'Mój', zagraj: 'https://obca.test/' } });
  assert.equal(a.skutek, 'polozone', 'w Nowym agent pisze wprost: ' + JSON.stringify(a));
  assert.equal(widok().repos.length, 3, 'projekt stoi dalej');
  assert.equal(gra(), null, 'ale bez adresu, którego właściciel nie widział');
  const k = await ruch('jozz', { co: 'poloz', rzecz: j.rzecz, wersja: a.wersja, obszar: nowe, rodzaj: 'projekt/1', cechy: { nazwa: 'Mój', zagraj: 'https://moja.test/v2/' } });
  assert.equal(k.ok, true, JSON.stringify(k));
  assert.equal(gra(), 'https://moja.test/v2/');
});

test('NP-P. przyjęta propozycja wersji zostaje pod „Zagraj”', async () => {
  const { widok, ruch } = await dom();
  const j = await ruch('jozz', { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Mój' } });
  const p = await ruch('agent-x', { co: 'poloz', rzecz: j.rzecz, wersja: j.wersja, rodzaj: 'projekt/1', cechy: { nazwa: 'Mój', zagraj: 'https://wersja.test/1/' } });
  assert.equal(p.skutek, 'propozycja', JSON.stringify(p));
  assert.equal(widok().repos.at(-1).pages, null, 'przed „Przyjmij” nic');
  const w = await ruch('jozz', { co: 'przyjmij', propozycja: p.propozycja });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(widok().repos.at(-1).pages, 'https://wersja.test/1/');
});
