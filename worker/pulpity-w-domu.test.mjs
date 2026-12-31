// Pulpity zakładek w domu (twarz/pulpity-w-domu.mjs): pełny stan w przeglądarce, wskazania w stanie domu, treść w osobnych rzeczach.
// Dom w pamięci z historią wersji jak prawdziwy; dwie przeglądarki z prawdziwym stanWDomu i prawdziwym scalaniem pulpitu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stanWDomu, bajtow, GRANICA_B } from '../twarz/stan-w-domu.mjs';
import { pulpityWDomu, scalPodloge, zamien, waga, odciskD, lzejszyStan } from '../twarz/pulpity-w-domu.mjs';

const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const napis = (x) => JSON.stringify(x);

function dom() {
  const d = { rzeczy: new Map(), akt: 100, nr: 0, opy: new Map(), ruchy: [], odmowy: 0, psuj: null, odczyty: [] };
  d.gluchy = false; // karta już zamknięta: dom przyjmuje, a odpowiedzi nikt nie słyszy
  d.zapisz = async (c) => { const w = await d.przyjmij(c); return d.gluchy ? new Promise(() => {}) : w; };
  d.przyjmij = async (c) => {
    c = kopia(c);
    if (d.psuj) { const w = d.psuj(c); if (w) return w; }
    if (d.opy.has(c.op)) return { status: 200, odp: { ...d.opy.get(c.op), powtorzone: true } };
    for (const k of ['stan', 'kopie']) if (c.rodzaj === 'stan-jaskini/1' && c.cechy[k] !== undefined && bajtow(c.cechy[k]) > GRANICA_B) { d.odmowy++; return { status: 422, odp: { ok: false } }; }
    let rz = c.rzecz ? d.rzeczy.get(c.rzecz) : c.rodzaj === 'stan-jaskini/1' ? [...d.rzeczy.values()].find((x) => x.rodzaj === c.rodzaj) : null;
    if (c.rzecz && !rz) return { status: 404, odp: { ok: false } };
    if (rz && c.wersja !== rz.wersja) return { status: 409, odp: { ok: false, rzecz: rz.id, wersja: rz.wersja } };
    d.ruchy.push(c);
    if (!rz) { rz = { id: 'rz' + String(++d.nr).padStart(24, '0'), rodzaj: c.rodzaj, obszar: c.obszar || 'twarzy', historia: new Map() }; d.rzeczy.set(rz.id, rz); }

    const zachowaj = c.rodzaj === 'stan-jaskini/1' && rz.cechy?.kopie !== undefined && !Object.hasOwn(c.cechy, 'kopie');
    rz.wersja = ++d.akt; rz.cechy = zachowaj ? { ...c.cechy, kopie: rz.cechy.kopie } : c.cechy; rz.historia.set(rz.wersja, rz.cechy);
    const odp = { ok: true, rzecz: rz.id, wersja: rz.wersja };
    d.opy.set(c.op, odp);
    return { status: 200, odp };
  };
  d.pobierz = async (adres) => {
    d.odczyty.push(adres);
    if (d.psuj) { const w = d.psuj({ adres }); if (w) return w; }
    const u = new URL(adres, 'http://x'), rz = d.rzeczy.get(u.searchParams.get('id'));
    const c = rz && (u.pathname.endsWith('/wersja') ? rz.historia.get(+u.searchParams.get('akt')) : rz.cechy);
    if (!c) return { status: 404, odp: { ok: false } };
    return { status: 200, odp: u.pathname.endsWith('/wersja') ? { wersja: { cechy: kopia(c) } } : { rzecz: { id: rz.id, wersja: rz.wersja, cechy: kopia(c) } } };
  };
  d.stan = () => [...d.rzeczy.values()].find((x) => x.rodzaj === 'stan-jaskini/1');
  d.pulpity = () => [...d.rzeczy.values()].filter((x) => x.rodzaj === 'widok/1');
  return d;
}

// scalanie przeglądarki, uproszczone do zakładek (jak mergeStores + hak w mergeSpace)
function scal(b, o, t) {
  const m = (x) => new Map(((x && x.spaces) || []).map((s) => [s.id, s])), B = m(b), O = m(o), T = m(t), przegrane = [];
  const spaces = [...new Set([...T.keys(), ...O.keys()])].map((id) => {
    const bs = B.get(id), os = O.get(id), ts = T.get(id);
    if (napis(os) === napis(ts)) return os;
    if (napis(os) === napis(bs)) return ts;
    if (napis(ts) === napis(bs)) return os;
    if (!os) return ts; if (!ts) return os;
    const p = scalPodloge(bs && bs.L.podloga, os.L.podloga, ts.L.podloga);
    if (p.przegrany) przegrane.push(p.przegrany);
    return { ...os, L: { ...os.L, ...(p.v ? { podloga: p.v } : {}) } };
  }).filter(Boolean);
  return { st: { ...t, spaces }, przegrane };
}
let numer = 0;
function przegladarka(d, spaces = [], pam = {}) {
  const u = { stan: { v: 2, spaces: kopia(spaces), saved: [], trash: [], notes: {} }, kopie: [], baza: null, przegrane: [], powiedziane: [], pam };
  const pu = pulpityWDomu({
    lokalny: () => kopia({ stan: u.stan, kopie: u.kopie }), baza: () => kopia(u.baza),
    czytaj: async () => (d.stan() ? kopia({ id: d.stan().id, wersja: d.stan().wersja, obszar: d.stan().obszar, cechy: d.stan().cechy }) : null),
    zapisz: (c, o) => d.zapisz(c, o), pobierz: (a) => d.pobierz(a), obszarDomyslny: async () => 'twarzy',
    pamiec: { czytaj: () => kopia(u.pam.x), pisz: (x) => { u.pam.x = kopia(x); } },
    powiedz: (k) => u.powiedziane.push(k),
  });
  const nr = ++numer; let n = 0;
  u.pu = pu;
  u.s = stanWDomu({
    czyje: 'jozz', czytaj: pu.czytaj, zapisz: pu.zapisz, waga: pu.waga, zaplanuj: () => 1, odwolaj: () => {}, nowyOp: () => 'op-' + nr + '-' + ++n, teraz: () => u.zegar, powiedz: (k) => u.powiedziane.push(k),
    lokalny: () => kopia({ stan: u.stan, kopie: u.kopie }),
    przyjmij: (s, k, o) => { const w = scal(u.baza, u.stan, kopia(s)); u.przegrane.push(...w.przegrane); u.stan = w.st; u.baza = kopia((o && o.wspolny) || s); for (const x of k || []) if (!u.kopie.some((y) => y.id === x.id)) u.kopie.push(kopia(x)); },
    zapisano: (s) => { u.baza = kopia(s); },
  });
  u.zegar = 1e6;
  u.wyslij = () => { u.zegar += 10 * 60000; return u.s.wyslij(); };
  u.pulpit = (id) => u.stan.spaces.find((x) => x.id === id).L.podloga;
  return u;
}

const rzeczNa = (i, rozmiar = 40) => [`d:a${String(i).padStart(5, '0')}`, { r: 'notatka', tekst: 'x'.repeat(rozmiar) + i }];
const pulpit = (ile, rozmiar = 40) => ({ v: 1, d: { uklad: { v: 1, miejsca: Object.fromEntries(Array.from({ length: ile }, (_, i) => [rzeczNa(i)[0], { x: i, y: 2 * i, z: 'reka' }])), grupy: [], t: 0 }, regula: { v: 1, dodane: Object.fromEntries(Array.from({ length: ile }, (_, i) => rzeczNa(i, rozmiar))) } } });
const zakladka = (id, podloga) => ({ id, name: 'Zakładka ' + id, L: { tree: null, wins: {}, ...(podloga ? { podloga } : {}) } });

test('rozdzielenie i sklejenie to tożsamość; w stanie domu są same wskazania; rzeczy prywatne', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(5)), zakladka('u2', { v: 1, start: 1 }), zakladka('u3')]);
  await a.s.start(); await a.wyslij();
  const w = d.stan().cechy.stan.spaces;
  assert.equal(w[0].L.podloga.d, undefined); assert.ok(w[0].L.podloga.w && w[0].L.podloga.h);
  assert.deepEqual(w[1].L.podloga, { v: 1, start: 1 });
  assert.equal(d.pulpity().length, 1);
  assert.equal(d.pulpity()[0].obszar, 'twarzy');
  assert.equal(d.pulpity()[0].cechy.uklad.z, 'zakladka');
  const b = przegladarka(d);
  await b.s.start();
  assert.deepEqual(b.stan.spaces, a.stan.spaces);
});

test('kolejność: najpierw pulpit, potem stan, który na niego wskazuje; bez zmiany treści pulpit nie jest pisany drugi raz', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  assert.deepEqual(d.ruchy.map((c) => c.rodzaj), ['widok/1', 'stan-jaskini/1']);
  a.stan.spaces[0].purpose = 'inaczej'; await a.wyslij(); // sama nazwa idzie też do rzeczy pulpitu (niżej)
  assert.deepEqual(d.ruchy.slice(2).map((c) => c.rodzaj), ['stan-jaskini/1']);
});

test('pulpit nie doszedł: stan idzie ze starym wskazaniem i znakiem; przy następnej okazji dochodzi; nic się nie cofa', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  const stary = d.stan().cechy.stan.spaces[0].L.podloga;
  a.stan.spaces[0].L.podloga = pulpit(4);
  d.psuj = (c) => (c.rodzaj === 'widok/1' ? { status: 500, odp: {} } : null);
  await a.wyslij();
  assert.deepEqual(d.stan().cechy.stan.spaces[0].L.podloga, { ...stary, czeka: 1 });
  // odświeżenie w tym czasie: stare w domu nie przykrywa nowego w przeglądarce
  const a2 = przegladarka(d, a.stan.spaces, a.pam); a2.baza = kopia(a.baza);
  await a2.s.start();
  assert.deepEqual(a2.pulpit('u1'), pulpit(4));
  d.psuj = null; await a2.wyslij();
  assert.equal(d.stan().cechy.stan.spaces[0].L.podloga.czeka, undefined);
  const b = przegladarka(d); await b.s.start();
  assert.deepEqual(b.pulpit('u1'), pulpit(4));
});

test('pulpit, który nigdy nie doszedł: drugie urządzenie nie dostaje pustego zamiast swojego, a potem dostaje treść', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  d.psuj = (c) => (c.rodzaj === 'widok/1' ? { status: 500, odp: {} } : null);
  await a.s.start(); await a.wyslij();
  assert.equal(d.stan().cechy.stan.spaces[0].L.podloga.w, undefined);
  const b = przegladarka(d); await b.s.start(); await b.wyslij();
  assert.ok(b.pulpit('u1').czeka, 'wskazanie z czekaniem, nie pusty pulpit');
  const a2 = przegladarka(d, a.stan.spaces, a.pam); a2.baza = kopia(a.baza);
  d.psuj = null; await a2.s.start(); await a2.wyslij();
  assert.deepEqual(a2.pulpit('u1'), pulpit(3));
  b.zegar += 10 * 60000; b.stan.spaces[0].name = 'b'; await b.wyslij();
  assert.deepEqual(b.pulpit('u1'), pulpit(3));
});

test('409: dwie przeglądarki ruszają ten sam pulpit; różne rzeczy sumują się, ta sama: ręka tutaj wygrywa, druga zostaje', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  const b = przegladarka(d); await b.s.start();
  a.pulpit('u1').d.regula.dodane['d:odA000'] = { r: 'notatka', tekst: 'z komputera' };
  a.pulpit('u1').d.uklad.miejsca['d:a00000'].x = 111;
  b.pulpit('u1').d.regula.dodane['d:odB000'] = { r: 'notatka', tekst: 'z telefonu' };
  b.pulpit('u1').d.uklad.miejsca['d:a00000'].x = 222;
  delete b.pulpit('u1').d.uklad.miejsca['d:a00001']; delete b.pulpit('u1').d.regula.dodane['d:a00001'];
  await a.wyslij(); await b.wyslij();
  const p = b.pulpit('u1').d;
  assert.ok(p.regula.dodane['d:odA000'] && p.regula.dodane['d:odB000']);
  assert.equal(p.regula.dodane['d:a00001'], undefined, 'zdjęte zostaje zdjęte');
  assert.equal(p.uklad.miejsca['d:a00000'].x, 222);
  assert.equal(b.przegrane.length, 1);
  assert.equal(b.przegrane[0].d.uklad.miejsca['d:a00000'].x, 111);
  const c = przegladarka(d); await c.s.start();
  assert.deepEqual(c.pulpit('u1'), b.pulpit('u1'));
});

// Strona sprzed pulpitów, otwarta od wczoraj: przepisuje wskazania, których nie rozumie, pisze tylko pola, które zna, a widoki `p:` wyrzuca.
const dawnaPisze = async (d, stan) => { const { pulpity: _z, ...st } = kopia(stan), r = d.stan(); st.views = {}; const w = await d.zapisz({ op: 'dawna-' + Math.random(), co: 'poloz', rodzaj: 'stan-jaskini/1', rzecz: r.id, wersja: r.wersja, cechy: { ...kopia(r.cechy), stan: st } }); assert.equal(w.status, 200); };
test('strona sprzed pulpitów obok nowej: jej stare wskazanie nie cofa pulpitu, a miejsce oka nad nim zostaje', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3)), zakladka('u2')]);
  a.stan.views = { 'p:u1': { x: 5, y: 6, s: 1 }, w9: { x: 1 } }; await a.s.start(); await a.wyslij();
  const uDawnej = kopia(d.stan().cechy.stan); assert.equal(uDawnej.pulpity, 1);
  a.stan.spaces[0].L.podloga.d.regula.dodane['d:nowa'] = { r: 'notatka', tekst: 'z komputera' }; await a.wyslij();
  uDawnej.spaces[0].L.floats = [{ id: 'w1', x: 0.1 }]; await dawnaPisze(d, uDawnej); // zderzyła się i wygrała kształtem okien
  assert.equal(d.stan().cechy.stan.pulpity, undefined);
  const wzor = kopia(a.pulpit('u1')), swieza = przegladarka(d);
  for (const u of [a, swieza]) { await u.s.start(); assert.deepEqual(u.pulpit('u1'), wzor); assert.equal(u.przegrane.length, 0); assert.equal('pulpity' in u.stan, false); }
  assert.deepEqual(a.baza.views, { 'p:u1': { x: 5, y: 6, s: 1 } });
  assert.deepEqual(a.pulpit('u1').d.regula.dodane['d:nowa'], { r: 'notatka', tekst: 'z komputera' });
  // następny zapis nowej strony przywraca znak i świeże wskazanie
  a.stan.spaces[1].name = 'inna'; await a.wyslij(); assert.equal(d.stan().cechy.stan.pulpity, 1); assert.equal(d.stan().cechy.stan.spaces[0].L.podloga.h, odciskD(wzor.d));
});
test('strona sprzed pulpitów powieliła zakładkę ze wskazaniem: pulpit zostaje przy pierwszej, kopia dostaje swój', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]); await a.s.start(); await a.wyslij();
  const st = kopia(d.stan().cechy.stan); st.spaces.unshift({ ...kopia(st.spaces[0]), id: 'kopia', name: 'Kopia' }); await dawnaPisze(d, st);
  const b = przegladarka(d); await b.s.start(); assert.deepEqual(b.pulpit('kopia'), b.pulpit('u1'));
  b.stan.spaces.find((x) => x.id === 'kopia').L.podloga.d.regula.dodane['d:w-kopii'] = { r: 'notatka', tekst: 'tylko w kopii' }; await b.wyslij();
  assert.equal(d.pulpity().length, 2); const c = przegladarka(d); await c.s.start();
  assert.ok(c.pulpit('kopia').d.regula.dodane['d:w-kopii']); assert.equal(c.pulpit('u1').d.regula.dodane['d:w-kopii'], undefined);
  // i odwrotnie: zmiana pierwszej nie przychodzi do kopii
  c.stan.spaces.find((x) => x.id === 'u1').L.podloga.d.regula.dodane['d:w-pierwszej'] = { r: 'notatka', tekst: 'tylko tu' }; await c.wyslij(); await b.s.start();
  assert.ok(b.pulpit('u1').d.regula.dodane['d:w-pierwszej']); assert.equal(b.pulpit('kopia').d.regula.dodane['d:w-pierwszej'], undefined);
});

const chwila = () => new Promise((f) => setTimeout(f, 20));
test('karta zamknięta zaraz po ruchu: wszystko w jednym żądaniu, drugie urządzenie ma je od razu, a pulpity wracają potem do swoich rzeczy', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3)), zakladka('u2', pulpit(2))]); await a.s.start(); await a.wyslij(); assert.equal(d.pulpity().length, 2);
  a.stan.spaces[0].L.podloga.d.regula.dodane['d:nowa'] = { r: 'notatka', tekst: 'sekundę przed zamknięciem' }; a.stan.spaces[0].L.floats = [{ id: 'okno', x: 0.2 }];
  a.stan.spaces.push(zakladka('u3', pulpit(1))); const przed = d.ruchy.length; d.gluchy = true; a.zegar += 10 * 60000; a.s.schowaj(); await chwila();
  assert.equal(d.ruchy.length - przed, 1); d.gluchy = false; const w = d.stan().cechy.stan.spaces;
  assert.ok(w[0].L.podloga.d && w[0].L.podloga.w && w[2].L.podloga.d && !w[2].L.podloga.w && !w[1].L.podloga.d, 'zmieniony i nowy jadą całe, nietknięty wskazaniem');
  const b = przegladarka(d); await b.s.start(); for (const id of ['u1', 'u2', 'u3']) assert.deepEqual(b.pulpit(id), a.pulpit(id)); assert.deepEqual(b.stan.spaces[0].L.floats, [{ id: 'okno', x: 0.2 }]); assert.equal(Object.keys(b.pulpit('u1')).join(), 'v,d');
  // drugie urządzenie rusza dalej: treść wraca do rzeczy, w stanie znów same wskazania, żadna rzecz się nie mnoży
  b.stan.spaces[0].L.podloga.d.regula.dodane['d:zb'] = { r: 'notatka', tekst: 'z drugiego' }; await b.wyslij();
  assert.ok(d.stan().cechy.stan.spaces.every((s) => !s.L.podloga.d && s.L.podloga.w)); assert.equal(d.pulpity().length, 3);
  // pierwsze otwarte na nowo, z pamięcią sprzed zamknięcia: ma jedno i drugie, bez sporu
  const a2 = przegladarka(d, a.stan.spaces, a.pam); a2.baza = kopia(a.baza); await a2.s.start(); const n = Object.keys(a2.pulpit('u1').d.regula.dodane); assert.ok(n.includes('d:nowa') && n.includes('d:zb')); assert.equal(a2.przegrane.length, 0);
  a2.stan.spaces[2].L.podloga.d.regula.dodane['d:z3'] = { r: 'notatka', tekst: 'trzeci' }; await a2.wyslij(); assert.equal(d.pulpity().length, 3); assert.equal(d.odmowy, 0);
});
test('pulpit, który przyjechał w stanie cały, a stara strona trzyma go od wczoraj: rządzi rzecz, która poszła dalej', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]); await a.s.start(); await a.wyslij();
  a.stan.spaces[0].L.podloga.d.regula.dodane['d:x'] = { r: 'notatka', tekst: 'x' }; a.zegar += 10 * 60000; await a.s.schowaj(); const uDawnej = kopia(d.stan().cechy.stan); assert.ok(uDawnej.spaces[0].L.podloga.d);
  await dawnaPisze(d, uDawnej); const c = przegladarka(d); await c.s.start(); assert.ok(c.pulpit('u1').d.regula.dodane['d:x'], 'rzecz stoi jeszcze na dawnej wersji: rządzi to, co przyjechało');
  a.stan.spaces[0].L.podloga.d.regula.dodane['d:y'] = { r: 'notatka', tekst: 'y' }; await a.wyslij(); await dawnaPisze(d, uDawnej);
  const b = przegladarka(d); await b.s.start(); assert.ok(b.pulpit('u1').d.regula.dodane['d:x'] && b.pulpit('u1').d.regula.dodane['d:y']);
});
test('nazwa zakładki idzie do rzeczy pulpitu, a zgubiona odpowiedź przy nowym pulpicie i zmiana nazwy zaraz potem go nie gubią', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(2))]); await a.s.start(); let raz = true; d.psuj = (c) => { if (raz && c.rodzaj === 'widok/1') { raz = false; d.psuj = null; d.przyjmij(c); throw new Error('zerwane'); } };
  await a.wyslij(); a.stan.spaces[0].name = 'Buduję statek'; await a.wyslij(); const p = d.stan().cechy.stan.spaces[0].L.podloga; assert.ok(p.w && !p.czeka); assert.equal(d.rzeczy.get(p.w).cechy.nazwa, 'Buduję statek');
  a.stan.spaces[0].name = 'Statek'; await a.wyslij(); assert.equal(d.rzeczy.get(d.stan().cechy.stan.spaces[0].L.podloga.w).cechy.nazwa, 'Statek');
});
test('pamięć znanych zapisów ma granicę', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(1))]); await a.s.start(); for (let i = 0; i < 460; i++) { a.stan.spaces[0].L.podloga.d.uklad.t = i / 1000; await a.wyslij(); } assert.ok(Object.keys(a.pam.x.znane).length <= 400); assert.equal(d.pulpity().length, 1);
});

test('własny zapis bez usłyszanej odpowiedzi (odświeżenie w locie) nie udaje cudzej zmiany', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  a.stan.spaces[0].L.podloga = pulpit(4);
  const prawdziwy = d.zapisz;
  d.zapisz = async (c) => { await prawdziwy(c); throw new Error('strona zgasła'); };
  await a.wyslij();
  d.zapisz = prawdziwy;
  const a2 = przegladarka(d, a.stan.spaces, a.pam); a2.baza = kopia(a.baza);
  a2.stan.spaces[0].L.podloga = pulpit(2);
  await a2.s.start(); await a2.wyslij();
  assert.equal(a2.przegrane.length, 0);
  assert.deepEqual(a2.pulpit('u1'), pulpit(2));
});

test('chwilowy błąd odczytu pulpitu przerywa cały odczyt: nic nie jest zastępowane pustym', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  const b = przegladarka(d);
  d.psuj = (c) => (c.adres ? { status: 503, odp: {} } : null);
  await b.s.start();
  assert.equal(b.stan.spaces.length, 0);
  assert.ok(b.powiedziane.includes('siec'));
});

test('zapisane układy, kosz i kopie: wskazania w domu, pełna treść po drugiej stronie, także dawna', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(3))]);
  await a.s.start(); await a.wyslij();
  a.stan.saved = [{ id: 'z1', kind: 'space', data: { L: { podloga: pulpit(3) } } }, { id: 'z2', kind: 'all', data: { spaces: [zakladka('u1', pulpit(7))] } }];
  a.stan.trash = [{ id: 'k1', kind: 'space', data: { sp: zakladka('u9', pulpit(6)) } }];
  a.kopie = [{ id: 'b1', at: 1, data: { spaces: [zakladka('u1', pulpit(8))] } }];
  const przed = d.pulpity().length;
  await a.wyslij();
  assert.equal(d.pulpity().length, przed + 3, 'treść już znana nie ma drugiej rzeczy');
  assert.ok(!napis(d.stan().cechy).includes('"miejsca"'), 'w stanie domu nie ma ani jednej treści pulpitu');
  a.stan.spaces[0].L.podloga = pulpit(5); await a.wyslij();
  const przyjete = await przegladarka(d).pu.czytaj();
  assert.deepEqual(przyjete.cechy.stan.saved, a.stan.saved);
  assert.deepEqual(przyjete.cechy.stan.trash, a.stan.trash);
  assert.deepEqual(przyjete.cechy.kopie, a.kopie);
  assert.deepEqual(przyjete.cechy.stan.spaces, a.stan.spaces);
});

test('granica: dziesięć pulpitów po 8 KB przechodzi, stan w domu < 30 KB, dom nie odmówił', async () => {
  const d = dom(), a = przegladarka(d, Array.from({ length: 10 }, (_, i) => zakladka('u' + i, pulpit(40, 120 + i))));
  assert.ok(bajtow(a.stan) > 80000, 'bez rozdzielenia nie przeszłoby: ' + bajtow(a.stan));
  assert.ok(waga(a.stan) < 30000);
  await a.s.start(); assert.equal(await a.wyslij(), 'zapisane');
  assert.ok(bajtow(d.stan().cechy.stan) < 30000);
  assert.equal(d.odmowy, 0);
});

test('blisko granicy mówi raz', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1')]);
  a.stan.notes = { n1: { text: 'x'.repeat(Math.ceil(0.81 * GRANICA_B)) } };
  await a.s.start(); await a.wyslij();
  a.stan.notes.n1.text += 'y'; await a.wyslij();
  assert.equal(a.powiedziane.filter((x) => x === 'blisko').length, 1);
});

test('gość i strona bez domu nie wołają tego pliku; stary stan bez pulpitów idzie co do bajtu i bez dodatkowych ruchów', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1'), zakladka('u2')]);
  a.kopie = [{ id: 'b', at: 1, data: { spaces: [zakladka('u1')] } }];
  await a.s.start(); await a.wyslij();
  assert.equal(d.ruchy.length, 1);
  assert.equal(napis(d.ruchy[0].cechy.stan), napis(a.stan));
  assert.equal(napis(d.ruchy[0].cechy.kopie), napis(a.kopie));
  assert.equal(d.odczyty.length, 0);
  const x = { a: [1, { b: 2 }] };
  assert.equal(zamien(x, () => { throw new Error('nie tu'); }), x);
});

test('treść nie ustępuje wskazaniu bez rzeczy, a niedoszłe „wspólne” nie pozwala po cichu przykryć tutejszej pracy', () => {
  const o = pulpit(2), t = pulpit(3), cz = { v: 1, h: odciskD(o.d), czeka: 1 };
  assert.equal(scalPodloge(o, o, { v: 1, h: 'inny', czeka: 1 }).v, o);
  assert.ok(Object.keys(scalPodloge(cz, o, t).v.d.regula.dodane).length === 3);
  assert.equal(scalPodloge(cz, o, t).przegrany, null);
  const t2 = { v: 1, d: { uklad: { v: 1, miejsca: {}, grupy: [], t: 0 }, regula: { v: 1, dodane: { 'd:inne00': { r: 'notatka', tekst: 'z innego' } } } } };
  assert.ok(scalPodloge(cz, o, t2).v.d.regula.dodane[rzeczNa(0)[0]], 'to, co było tylko tutaj, zostaje');
});

test('stara karta tej samej przeglądarki wpisuje do wspólnej pamięci gołe wskazanie z domu: treść, którą ta karta ma, zostaje; odwrotnie treść wypiera wskazanie', () => {
  const t = pulpit(3), inna = pulpit(2), w = { v: 1, w: 'rz1', h: odciskD(inna.d), a: 5 };
  for (const b of [undefined, t, inna, w, { ...w, h: odciskD(t.d) }]) assert.deepEqual(scalPodloge(b, t, w), { v: t, przegrany: null });
  assert.deepEqual(scalPodloge(w, w, t).v, t); assert.deepEqual(scalPodloge(undefined, w, t).v, t);
});

test('odcisk nie zależy od kolejności pól', () => {
  assert.equal(odciskD({ uklad: { a: 1, b: 2 } }), odciskD({ uklad: { b: 2, a: 1 } }));
});

test('stan za ciężki o przejazdy: ustępują one, nie teksty notatek w zapisanych układach; lżejszy nic nie traci', () => {
  const przejazdy = Object.fromEntries([1, 2].map((i) => [`przejazd.kom123.${i}:9`, { w: { n: 'jv', p: null, pola: 'kroki gaz', odcinki: '30,1;'.repeat(1150) }, t: i }])), stan = (n) => ({ spaces: [], notes: {}, ust: { motyw: { w: 'neon', t: 1 }, ...przejazdy }, saved: [{ id: 's1', name: 'Zapis', data: { notes: { n1: { text: 'x'.repeat(n) } } } }] });
  const l = lzejszyStan(stan(52000), 60 * 1024); assert.deepEqual(l.bez, [], 'żaden tekst nie wypadł'); assert.equal(l.stan.saved[0].data.notes.n1.text.length, 52000); assert.deepEqual(Object.keys(l.stan.ust), ['motyw']);
  const za = lzejszyStan(stan(70000), 60 * 1024); assert.deepEqual(za.bez, ['Zapis'], 'gdy i to za mało, idzie jak dotąd');
});

test('schowanie karty nie zdejmuje z domu kopii, która nie mieści się w jednym krótkim żądaniu', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(2))]);
  const kopia = { id: 'k', at: 1, data: { notes: { n: { text: 'ą'.repeat(28000) } } } };
  a.kopie = [kopia];
  await a.s.start(); await a.wyslij();
  assert.deepEqual(d.stan().cechy.kopie, [kopia]);
  a.stan.notes = { x: { text: '🌱'.repeat(3000) } };
  await a.s.schowaj();
  assert.equal(d.stan().cechy.kopie?.[0]?.id, kopia.id);
  const b = przegladarka(d); await b.s.start();
  assert.deepEqual(b.kopie, [kopia]);
  assert.deepEqual(b.stan.notes, a.stan.notes);
});

test('zbyt duża nowa kopia nie zabiera drugiemu urządzeniu ostatniej dobrej ani ruchu okna', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1')]);
  const k = { id: 'k', at: 1, data: { spaces: [zakladka('przed')] } };
  a.kopie = [k]; await a.s.start(); await a.wyslij();
  const b = przegladarka(d); await b.s.start();
  b.kopie.push({ id: 'duza', at: 2, data: { tekst: 'x'.repeat(GRANICA_B + 1) } });
  b.stan.spaces[0].name = 'po';
  await b.wyslij();
  assert.equal(d.stan().cechy.stan.spaces[0].name, 'po');
  assert.deepEqual(d.stan().cechy.kopie, [k]);
  assert.equal(b.kopie.length, 2);
  assert.ok(b.powiedziane.includes('kopie-za-duze'));
});

test('w małym żądaniu mieści się ruch okna i poprzednia kopia, nowa dochodzi po powrocie', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(2))]);
  const k = { id: 'mala', at: 1, data: { spaces: [zakladka('przed')] } };
  a.kopie = [k]; await a.s.start(); await a.wyslij();
  a.kopie.push({ id: 'nowa', at: 2, data: { tekst: 'ą'.repeat(36000) } });
  a.stan.spaces[0].name = 'po';
  const n = d.ruchy.length;
  await a.s.schowaj();
  assert.equal(d.ruchy.length, n + 1);
  assert.ok(bajtow(d.ruchy.at(-1)) < 60000);
  assert.equal(d.stan().cechy.stan.spaces[0].name, 'po');
  assert.deepEqual(d.stan().cechy.kopie, [k]);
  assert.equal(a.s.stan.brudne, true);
  await a.wyslij();
  assert.deepEqual(d.stan().cechy.kopie, a.kopie);
  a.kopie = []; await a.wyslij();
  assert.deepEqual(d.stan().cechy.kopie, []);
});

test('po kolizji zbyt duża kopia zachowuje najnowszą kopię drugiego urządzenia', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1')]);
  await a.s.start(); await a.wyslij();
  const b = przegladarka(d); await b.s.start();
  b.kopie = [{ id: 'z-b', at: 2, data: { spaces: [zakladka('b')] } }];
  await b.wyslij();
  a.kopie = [{ id: 'z-a', at: 3, data: { tekst: 'x'.repeat(GRANICA_B) } }];
  a.stan.spaces[0].name = 'okno z A';
  assert.equal(await a.wyslij(), 'zapisane');
  assert.equal(a.s.stan.licznik.kolizji, 1);
  assert.deepEqual(d.stan().cechy.kopie, b.kopie);
  assert.equal(d.stan().cechy.stan.spaces[0].name, 'okno z A');
});

test('ostatnia przyjęta kopia jest niezależna od późniejszej zmiany przekazanej tablicy', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1')]);
  const kopie = [{ id: 'mala', at: 1, data: { tekst: 'przed' } }];
  const ruch = { co: 'poloz', rodzaj: 'stan-jaskini/1', cechy: { stan: a.stan } };
  const z = a.pu.zapisz({ ...ruch, op: 'op-mala', cechy: { ...ruch.cechy, kopie } }, {});
  kopie[0].data.tekst = 'zmienione w locie';
  const w = await z;
  assert.equal(w.odp.ok, true);
  kopie.push({ id: 'za-duza', at: 2, data: { tekst: 'x'.repeat(GRANICA_B) } });
  const wynik = await a.pu.zapisz({ ...ruch, op: 'op-duza', rzecz: w.odp.rzecz, wersja: w.odp.wersja }, {});
  assert.equal(wynik.status, 200);
  assert.deepEqual(d.stan().cechy.kopie, [{ id: 'mala', at: 1, data: { tekst: 'przed' } }]);
});

test('stara karta schowana po pracy B. Przerwany odczyt po 409, powrót wysyła obie zmiany bez kolejnego ruchu', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('a', pulpit(2)), zakladka('b')]);
  await a.s.start(); await a.wyslij();
  const b = przegladarka(d); await b.s.start();
  b.stan.spaces[1].name = 'B'; b.kopie = [{ id: 'b', at: 1, data: { tekst: 'B' } }]; await b.wyslij();
  a.stan.spaces[0].name = 'A'; a.s.brudne();
  const stan = d.stan;
  d.stan = () => { throw Error('brak połączenia'); };
  assert.equal(await a.s.schowaj(), 'blad-sieci');
  assert.equal(a.s.stan.licznik.kolizji, 1);
  assert.ok(a.s.stan.brudne);
  d.stan = stan; a.zegar += 60000;
  assert.equal(await a.s.dogladnij(), 'zapisane');
  assert.deepEqual(d.stan().cechy.stan.spaces.map(x => x.name), ['A', 'B']);
  assert.deepEqual(d.stan().cechy.kopie, b.kopie);
  assert.equal(a.s.stan.brudne, false);
});

test('stan na granicy uwzględnia znak pulpitów i długą wersję wskazania', async () => {
  const d = dom(), a = przegladarka(d, [zakladka('u1', pulpit(2))]);
  d.akt = 10000000000;
  a.stan.notes = { n: { text: '' } };
  a.stan.notes.n.text = 'x'.repeat(GRANICA_B - waga(a.stan));
  await a.s.start();
  assert.equal(await a.wyslij(), 'zapisane');
  assert.ok(bajtow(d.stan().cechy.stan) <= GRANICA_B);
  assert.equal(d.odmowy, 0);
  a.stan.notes.n.text += 'x';
  assert.equal(await a.wyslij(), 'za-duzy');
  assert.ok(a.powiedziane.includes('za-duzy'));
});
