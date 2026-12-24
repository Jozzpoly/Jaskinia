// Wersje w twarzy (twarz/jaskinia/40-types.js: wersjaOkna, renderGame; twarz/app.js: rząd wersji). Sprawdzian uruchamia prawdziwe
// kawałki kodu na najmniejszych podstawkach. Ręka w Edge: proby/reka/wersje.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const zrodlo = (p) => readFileSync(new URL('../twarz/' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const wytnij = (t, od, po) => { const a = t.indexOf(od), b = t.indexOf(po, a); assert.ok(a >= 0 && b > a, 'kawałek kodu: ' + od); return t.slice(a, b); };

class El {
  constructor(tag, a, dzieci) { this.tag = tag; Object.assign(this, { a: a || {}, dzieci: dzieci.flat(9).filter((x) => x != null && x !== false) }); this.dataset = {}; this.classList = { contains: (k) => String(this.a.class || '').split(' ').includes(k) }; this.sluchacze = {}; }
  addEventListener(n, f) { this.sluchacze[n] = f; }
  closest() { return { dataset: { id: 'karta1' } }; }
  append(...e) { this.dzieci.push(...e); }
  get tekst() { return (this.a.text ?? '') + this.dzieci.map((x) => (x instanceof El ? x.tekst : String(x))).join(''); }
  wszystkie(f) { return [...(f(this) ? [this] : []), ...this.dzieci.flatMap((x) => (x instanceof El ? x.wszystkie(f) : []))]; }
}
const h = (tag, a, ...dzieci) => new El(tag, a, dzieci);
const V = (n, reszta = {}) => ({ commit: String(n).repeat(40), adres: `https://jozzpoly.github.io/JV/by-sha/${String(n).repeat(40)}/`, nazwa: 'wydanie ' + n, stan: 'zywa', kiedy: `2026-12-0${n}T10:00:00Z`, ...reszta });

const versionsOf = (r) => (r && r.wersje) || [], verGra = (v) => v.stan !== 'martwa' && !(v.stan === 'nieznany' && v.powod);
const verPewne = (r) => { const z = versionsOf(r).filter((v) => v.stan === 'zywa'); return z.length ? z : versionsOf(r).filter(verGra); }, verDomyslna = (r) => verPewne(r)[0] || null, OKNO = ['/* which version of its project a game window plays', '/* the header of a game window'];
function oknoGry({ wersje = [V(3), V(2), V(1)], st = {} } = {}) {
  const t = zrodlo('jaskinia/40-types.js');
  const kod = wytnij(t, ...OKNO) + wytnij(t, 'function renderGame(', 'function renderState(');
  const R = { JV: { name: 'JV', short: 'JV Web', pages: 'https://jozzpoly.github.io/JV/', life: 'żywe', branches: [], wersje }, Anvil: { name: 'Anvil', short: 'Anvil', pages: 'https://jozzpoly.github.io/Anvil/', life: 'żywe', branches: [] } };
  const L = { wins: { g1: { type: 'gra', pin: 'JV', st } } }, odlozone = [], wrocily = [];
  const g = { R, L, h, REPOS: Object.values(R), store: { sel: 'JV' }, t: (x) => x, noRepo: () => h('p'), pad: (...k) => h('div', null, k), sigil: () => null, gamesInWindow: () => true,
    B: { versionsOf, verGra, verDomyslna, verLabel: (v) => v.nazwa, tylkoWKarcie: () => false, doGrania: (r) => !!r.pages && r.life !== 'zakończone', kopieGry: (r) => r.kopie || [] }, guestForUrl: () => null, ramkaZTarcza: (f) => h('div', null, f), liveBar: () => h('div', { class: 'pasek' }),
    wrocDoGry: (c, box, url) => { const i = odlozone.findIndex((x) => x.e.url === url); if (i < 0) return null; const [x] = odlozone.splice(i, 1); wrocily.push(url); box.append(x.el); return x; },
    liveFrame: (url) => h('iframe', { src: url }), attachLive: (c, frame, url, title) => ({ url, title }), odlozGre: (e, el) => odlozone.push({ e, el }) };
  const { renderGame, wersjaOkna } = new Function(...Object.keys(g), kod + 'return { renderGame, wersjaOkna };')(...Object.values(g));
  let koniec = [];
  const rysuj = () => {
    for (const f of koniec.splice(0)) f();
    const box = h('div', null), w = L.wins.g1;
    renderGame(box, { id: 'g1', get win() { return L.wins.g1; }, repo: R[w.pin || g.store.sel], onDispose: (f) => koniec.push(f) });
    return box.wszystkie((x) => x.tag === 'iframe')[0].a.src;
  };
  return { L, R, store: g.store, rysuj, odlozone, wrocily, wersjaOkna };
}

test('WT1. zmiana wersji w tym samym oknie odkłada grę na bok i oddaje ją przy powrocie, tak samo jak zmiana projektu', () => {
  const o = oknoGry(), glowna = 'https://jozzpoly.github.io/JV/';
  assert.equal(o.rysuj(), V(3).adres, 'bez wyboru gra to, co „Zagraj”: najnowsza');
  o.L.wins.g1.st.wersja = 'glowna';
  assert.equal(o.rysuj(), glowna, 'strona główna jest wyborem, jak każda wersja');
  o.L.wins.g1.st.wersja = V(2).commit;
  assert.equal(o.rysuj(), V(2).adres);
  assert.deepEqual(o.odlozone.map((x) => x.e.url), [V(3).adres, glowna], 'poprzednie czekają na boku, nie giną');
  o.L.wins.g1.st.wersja = V(1).commit;
  o.rysuj();
  o.L.wins.g1.st.wersja = V(2).commit;
  assert.equal(o.rysuj(), V(2).adres);
  assert.deepEqual(o.wrocily, [V(2).adres], 'wraca ta sama strona, taka, jak ją zostawił');
  // to samo rysowane drugi raz (nic się nie zmieniło) niczego nie odkłada
  const ile = o.odlozone.length;
  o.rysuj();
  assert.equal(o.odlozone.length, ile);
});

test('WT2. okno, które poszło za zaznaczeniem do innego projektu, wraca z nim do wersji, w której był', () => {
  const o = oknoGry({ st: { wersja: V(1).commit } });
  o.L.wins.g1.pin = null;
  assert.equal(o.rysuj(), V(1).adres);
  o.store.sel = 'Anvil';
  assert.equal(o.rysuj(), 'https://jozzpoly.github.io/Anvil/', 'cudza wersja nie miesza się w inny projekt');
  assert.equal(o.wersjaOkna('g1'), null);
  o.store.sel = 'JV';
  assert.equal(o.rysuj(), V(1).adres);
  assert.deepEqual(o.wrocily, [V(1).adres]);
});

test('WT3. wersja, której adres umarł, oddaje okno najnowszej, ale gra już uruchomiona zostaje pod ręką', () => {
  const o = oknoGry({ wersje: [V(3), V(2, { stan: 'martwa' })], st: { wersja: V(2).commit } });
  assert.equal(o.rysuj(), V(3).adres);
  assert.equal(o.wersjaOkna('g1'), V(2).commit, 'klucz okna się nie zmienia, więc śmierć adresu nie wyrzuca gry w trakcie');
});

function rzad(r) {
  const t = zrodlo('app.js'), wolania = [];
  const kod = wytnij(t, 'function versionsOf(r) {', 'function playIcon() {');
  const g = { h, s: h, JASK: true, HOSTED: true, HOOK: { play: (repo, o) => { wolania.push([repo.name, o]); return true; } }, DS: { format: (d) => d.toISOString().slice(5, 10) }, DTF: { format: (d) => d.toISOString() }, tylkoWKarcie: () => false, openPlayer: () => {}, playIcon: () => null, ago: () => '2 godz. temu' };
  const f = new Function(...Object.keys(g), kod + 'return { versionsRow, newestVersion, adresGry };')(...Object.values(g));
  return { el: f.versionsRow(r), kafel: f.newestVersion(r), adres: f.adresGry(r), wolania };
}
const klik = (a, e = {}) => { let zatrzymany = false; a.sluchacze.click({ button: 0, preventDefault: () => { zatrzymany = true; }, ...e }); return zatrzymany; };
test('WT4. rząd: najnowsza pierwsza, klik gra, dwa okienka i Shift stawiają obok, martwa jest przekreślona i nie ma czego kliknąć', () => {
  assert.equal(rzad({ name: 'Anvil' }).el, null, 'projekt bez wersji nie dostaje rzędu');
  const { el, wolania, adres } = rzad({ name: 'JV', default: 'main', pages: 'https://jozzpoly.github.io/JV/', wersje: [V(3, { galaz: 'main' }), V(2), V(1, { stan: 'martwa', powod: 'adres odpowiada 404' })] });
  const linki = el.wszystkie((x) => x.tag === 'a');
  assert.deepEqual(linki.map((a) => a.a['data-wersja'][0] + (a.classList.contains('vr-b') ? ' obok' : '')), ['3', '3 obok', '2', '2 obok', 'g', 'g obok'], 'strona główna projektu stoi na końcu: z nią porównuje się nowe');
  assert.equal(adres, V(3).adres, '„Zagraj” i Ctrl+„Zagraj” prowadzą do najnowszej'); assert.equal(rzad({ name: 'Anvil', pages: 'https://a/' }).adres, 'https://a/', 'bez wersji: strona projektu');
  assert.equal(klik(linki[0]), true); assert.equal(klik(linki[2], { shiftKey: true }), true); assert.equal(klik(linki[3]), true);
  assert.equal(klik(linki[0], { ctrlKey: true }), false, 'Ctrl: nowa karta przeglądarki, jak wszędzie');
  assert.deepEqual(wolania.map(([n, o]) => [n, o.wersja[0], !!o.beside, o.zOkna]), [['JV', '3', false, 'karta1'], ['JV', '2', true, 'karta1'], ['JV', '2', true, 'karta1']], 'gra wie, z którego okna ją wzięto: staje obok niego');
  klik(linki[5]); assert.deepEqual([wolania[3][1].wersja, wolania[3][1].beside], [null, true], 'strona główna: wybór bez commita');
  assert.match(el.tekst, /Wersje do zagrania2 z 3 odpowiada/);
  assert.match(el.wszystkie((x) => x.tag === 's')[0].tekst, /wydanie 1/);
  assert.match(el.tekst, /przekreślona: adres odpowiada 404/);
});

test('WT5. wersja, której strona się jeszcze buduje, stoi w rzędzie, ale nie da się w nią kliknąć, a najnowszą jest ta, w którą da się zagrać', () => {
  const { el, kafel, wolania } = rzad({ name: 'JV', default: 'main', wersje: [V(4, { stan: 'nieznany', powod: 'adres odpowiada jeszcze 404' }), V(3), V(2, { stan: 'nieznany' })] });
  assert.deepEqual(el.wszystkie((x) => x.tag === 'a' && !x.classList.contains('vr-b')).map((a) => a.a['data-wersja'][0]), ['3', '2'], 'niesprawdzona jeszcze wersja (błąd sieci) daje się kliknąć');
  assert.match(el.tekst, /wydanie 4.*buduje się/);
  assert.match(el.wszystkie((x) => x.tag === 'li' && x.classList.contains('newest'))[0].tekst, /wydanie 3.*najnowsza/);
  assert.equal(klik(kafel), true);
  assert.deepEqual(wolania.map(([, o]) => o.wersja[0]), ['3'], 'kafel gra najnowszą, w którą da się zagrać');
});

test('WT6. kafel „Do zagrania”: świeża wersja mówi, że jest nowa i od kiedy, starsza podaje dzień, a projekt bez wersji nie mówi nic', () => {
  const teraz = new Date(Date.now() - 2 * 3600e3).toISOString();
  assert.match(rzad({ name: 'JV', wersje: [V(3, { kiedy: teraz }), V(2)] }).kafel.tekst, /^Nowa wersja2 godz\. temu$/);
  assert.equal(rzad({ name: 'JV', wersje: [V(2, { kiedy: '2026-11-25T00:32:08Z' })] }).kafel.tekst, 'Najnowsza wersja11-25');
  assert.equal(rzad({ name: 'JV', wersje: [V(2, { kiedy: undefined })] }).kafel.tekst, 'Najnowsza wersja', 'bez chwili wydania nie zgaduje');
  assert.equal(rzad({ name: 'Anvil' }).kafel, null);
});

test('WT7. nowa wersja, która przyszła, gdy strona stoi otwarta: jedno słowo, a klik gra ją obok otwartej gry; pierwsze wersje projektu i budująca się strona to nie nowina', () => {
  const kod = wytnij(zrodlo('jaskinia/53-dane-zywe.js'), 'const grajaceWersje', 'function jaskiniaPrzyjmij');
  const swiat = (przed, po, okna = {}) => {
    const REPOS = [{ name: 'Anvil', short: 'Anvil' }, { name: 'JV', short: 'JV Web', wersje: przed }], slowa = [], zagrane = [];
    const g = { REPOS, L: { wins: okna }, phone: false, store: { sel: 'JV' }, allIds: () => Object.keys(okna), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), jtoast: (tekst, guzik) => slowa.push([tekst, guzik]),
      B: { versionsOf, verPewne, verDomyslna, verLabel: (v) => v.nazwa, HOOK: { play: (r, o) => zagrane.push([r.name, o]) } } };
    const f = new Function(...Object.keys(g), kod + 'return { grajaceWersje, powiedzNowaWersje };')(...Object.values(g));
    const mapa = f.grajaceWersje();
    REPOS[1].wersje = po;
    f.powiedzNowaWersje(mapa);
    return { slowa, zagrane };
  };
  const a = swiat([V(2)], [V(3), V(2)], { w1: { type: 'gra', pin: 'JV' } });
  assert.deepEqual(a.slowa.map(([x, b]) => [x, b.label]), [['Nowa wersja do zagrania: JV Web, wydanie 3', 'Zagraj obok tej']]);
  a.slowa[0][1].act();
  assert.deepEqual(a.zagrane, [['JV', { wersja: V(3).commit, beside: true }]]);
  assert.equal(swiat([V(2)], [V(3), V(2)]).slowa[0][1].label, 'Zagraj', 'bez otwartej gry gra po prostu');
  assert.deepEqual(swiat(undefined, [V(3), V(2)]).slowa, [], 'pierwsze wersje projektu');
  assert.deepEqual(swiat([V(2)], [V(3, { stan: 'nieznany', powod: '404' }), V(2)]).slowa, [], 'strona się buduje');
  assert.deepEqual(swiat([V(3), V(2)], [V(3), V(2)]).slowa, []);
});

/* prawdziwe „Zagraj” (50-shell.js) z prawdziwym wersjaOkna: okna to zwykły obiekt, a układ zapisuje się od razu */
function gracz(wersje, okna = {}) {
  const R = { JV: { name: 'JV', short: 'JV Web', pages: 'https://jv/', wersje }, Anvil: { name: 'Anvil', short: 'Anvil', pages: 'https://a/' }, Bez: { name: 'Bez', short: 'Bez strony' } }, L = { wins: okna, focus: null }, nic = () => {}, slowa = [];
  let nr = 0;
  const g = { R, L, route: (h) => { slowa.push('karta ' + h); return true; }, B: { HOOK: {}, versionsOf, verGra, verDomyslna, verLabel: (v) => v.nazwa, tylkoWKarcie: () => false }, store: { sel: 'JV' }, t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), gamesInWindow: () => true, allIds: () => Object.keys(L.wins), logEv: nic, jtoast: (x) => slowa.push(x), RT: new Map(), phone: false, lastGameWin: null, rects: { wins: {} },
    select: (n) => { g.store.sel = n; }, focusWin: (id) => { L.focus = id; }, focusGame: nic, phoneSwitch: nic, isFloat: () => false, raiseFloat: nic, apply: nic, toggleMax: nic, obokOkna: () => ({}), winBeside: nic, commit: (_, f) => { f(); return true; }, newWinId: () => 'n' + (++nr),
    openWinOfType: (type, o) => { const id = 'n' + (++nr); L.wins[id] = { type, pin: o.pin, st: { ...(o.st || {}) } }; L.focus = id; return id; } };
  const kod = wytnij(zrodlo('jaskinia/40-types.js'), ...OKNO) + wytnij(zrodlo('jaskinia/50-shell.js'), '  B.HOOK.play = (r, o = {}) => {', '  new ResizeObserver(() => apply())') + wytnij(zrodlo('jaskinia/59-adresy.js'), 'const nieMa =', '/* returns true when') + wytnij(zrodlo('jaskinia/59-adresy.js'), 'function graZAdresu(', 'function showMaterial(');
  const { wersjaOkna, graZAdresu } = new Function(...Object.keys(g), kod + 'return { wersjaOkna, graZAdresu };')(...Object.values(g));
  return { R, L, slowa, adres: graZAdresu, zagraj: (n, o) => g.B.HOOK.play(R[n], o), gra: () => Object.fromEntries(Object.keys(L.wins).map((id) => [id, (wersjaOkna(id) || 'główna')[0]])) };
}
test('WT8. „Zagraj” daje najnowszą wersję, która odpowiada, a wersja, która przyszła w trakcie gry, nie wyrywa jej z ręki', () => {
  const x = gracz([V(5, { stan: 'nieznany', powod: 'adres odpowiada jeszcze 404' }), V(4, { stan: 'martwa' }), V(3), V(2)]);
  x.zagraj('JV');
  assert.deepEqual(x.gra(), { n1: '3' }, 'nie ta, która się buduje, i nie martwa');
  assert.deepEqual(x.L.wins.n1.st, {}, 'zwykłe „Zagraj” niczego nie wybiera na stałe, więc jutro da nowszą');
  x.R.JV.wersje = [V(5), V(3), V(2)];
  assert.deepEqual(x.gra(), { n1: '3' }, 'przyszła nowa: gra zostaje');
  x.zagraj('JV');
  assert.deepEqual(x.gra(), { n1: '5' }, 'dopiero „Zagraj” ją bierze, w tym samym oknie');
  const jutro = gracz([V(6), V(5)], { n1: { type: 'gra', pin: 'JV', st: {} } });
  assert.deepEqual(jutro.gra(), { n1: '6' }, 'następne otwarcie Jaskini też');
});
test('WT9. wybór zostaje wyborem: strona główna albo starsza wersja obok najnowszej, do następnego „Zagraj”', () => {
  const x = gracz([V(3), V(2), V(1)]);
  x.zagraj('JV'); x.zagraj('JV', { wersja: null, beside: true });
  assert.deepEqual(x.gra(), { n1: '3', n2: 'g' }, 'najnowsza i strona główna obok siebie');
  x.zagraj('JV', { wersja: V(1).commit, into: 'n2' });
  assert.deepEqual([x.gra(), x.L.wins.n2.st], [{ n1: '3', n2: '1' }, { wersja: V(1).commit }]);
  x.L.wins.n2.st.wersja = 'glowna'; x.L.focus = 'n2';
  x.zagraj('JV');
  assert.deepEqual(x.gra(), { n1: '3', n2: 'g' }, 'najnowsza już stoi: „Zagraj” wraca do niej, a wybranego okna nie rusza');
  assert.equal(x.L.focus, 'n1');
  delete x.L.wins.n1; x.zagraj('JV');
  assert.deepEqual([x.gra(), x.L.wins.n2.st], [{ n2: '3' }, {}], 'gdy nie stoi, okno idzie na najnowszą');
  x.zagraj('Anvil', { into: 'n2' });
  assert.deepEqual([x.gra(), x.L.wins.n2.st], [{ n2: 'g' }, {}], 'projekt bez wersji gra swoją stronę i niczego w oknie nie zostawia');
});
test('WT10. link od agenta: jeden klik stawia dwie wersje obok siebie, a drugi klik w ten sam link niczego nie mnoży', () => {
  const x = gracz([V(3), V(2), V(1)]);
  assert.equal(x.adres('JV~najnowsza+glowna'), true);
  assert.deepEqual(x.gra(), { n1: '3', n2: 'g' }); assert.deepEqual(x.L.wins.n1.st, {}, '„najnowsza” to nie wybór na stałe');
  x.adres('jv~najnowsza+glowna'); assert.deepEqual(x.gra(), { n1: '3', n2: 'g' });
  const y = gracz([V(3), V(2), V(1)]);
  y.adres('JV~' + V(2).commit.slice(0, 7) + '+' + V(1).commit); assert.deepEqual(y.gra(), { n1: '2', n2: '1' }, 'skrót commita i pełny');
  const z = gracz([V(3), V(2)]); z.adres('JV'); assert.deepEqual(z.gra(), { n1: '3' }, 'samo #gra~Nazwa to „Zagraj”');
  z.adres('JV~abcdef0'); assert.deepEqual([z.gra(), z.slowa], [{ n1: '3' }, ['Nie znam wersji „abcdef0”, więc gra najnowsza.']]);
  assert.equal(z.adres('Bez'), false); assert.equal(z.adres('Nie-ma'), false); assert.match(z.slowa.at(-1), /Nie znam gry „Nie-ma”/);
  z.adres('Anvil~glowna'); assert.equal(Object.values(z.gra()).includes('g'), true, 'projekt bez wersji gra swoją stronę');
});
