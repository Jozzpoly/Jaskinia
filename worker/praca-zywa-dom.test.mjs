// Żywa praca w domu: prawdziwa strona Jaskini (części <zywa> i <zywa-dom>) i mały dom na drugim końcu, z tymi samymi zasadami co prawdziwy:
// każdy zapis to nowa wersja, zapis na starej wersji to 409, ten sam op drugi raz to ta sama odpowiedź. Agent robi to, co mówi /umowa-okna:
// czyta pracę i kładzie obok swoją wersję z cechami z i z_wersji.
import { POKOJ } from './praca-zywa-stol.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ZS from '../public/praca-zywa.mjs';

const plik = (n) => readFileSync(new URL('../twarz/jaskinia/' + n, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const czesc = (t, n) => { const i = t.indexOf(`/* <${n}>`), j = t.indexOf(`/* </${n}> */`); assert.ok(i >= 0 && j > i, 'jest część ' + n); return t.slice(i, j); };
const KOD = czesc(plik('52f-zywa-praca.js'), 'zywa') + '\n' + czesc(plik('52g-zywa-w-domu.js'), 'zywa-dom');
const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

function dom() {
  let akt = 100; const rzeczy = new Map(), opy = new Map(), bajty = new Map(), D = { rzeczy, bajty, zgubOdpowiedz: 0, milczy: false, zapisow: 0 };
  const id = (n) => (n + 'x'.repeat(26)).slice(0, 26);
  const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0').repeat(8); };
  D.zapiszBajty = (u8) => { const t = new TextDecoder().decode(u8), z = hash(t); bajty.set(z, t); return { status: 200, d: { ok: true, zapis: z, rozmiar: u8.length } }; };
  D.ruch = (kto, c) => {
    if (opy.has(c.op)) return opy.get(c.op);
    const r = c.rzecz ? rzeczy.get(c.rzecz) : null; let w;
    if (c.rzecz && !r) w = { status: 404, d: { ok: false, blad: 'nie ma' } };
    else if (r && r.wersja !== c.wersja) w = { status: 409, d: { ok: false, blad: 'nowsza', wersja: r.wersja } };
    else {
      const g = r || { id: id('r' + (++akt).toString(36)), utworzyl: kto, wersje: new Map() };
      g.wersja = ++akt;
      const baza = r ? { ...g.wersje.get([...g.wersje.keys()].pop()) } : {};
      const cechy = c.zmiany ? { ...baza, ...c.zmiany } : kopia(c.cechy);
      for (const [k, v] of Object.entries(cechy)) if (v === null) delete cechy[k];
      g.wersje.set(g.wersja, kopia(cechy));
      rzeczy.set(g.id, g); D.zapisow++; w = { status: 200, d: { ok: true, rzecz: g.id, wersja: g.wersja } };
    }
    if (w.status === 200) opy.set(c.op, w); return w;
  };
  D.stan = (i, w) => {
    const r = rzeczy.get(i), c = r && r.wersje.get(w || r.wersja);
    if (!c) return c;
    if (c.stan_zapis && !c.stan && bajty.has(c.stan_zapis)) return { ...c, stan: JSON.parse(bajty.get(c.stan_zapis)) };
    return c;
  };
  // agent: wersja obok, tak jak każe umowa; `swoja` to jego następna wersja tej samej rzeczy
  D.agent = (kto, praca, zmien, { opis, zWersji, swoja } = {}) => {
    const zw = zWersji || rzeczy.get(praca).wersja, stan = kopia(swoja ? D.stan(swoja).stan : D.stan(praca, zw).stan); zmien(stan);
    return D.ruch(kto, { op: Math.random() + '', co: 'poloz', ...(swoja ? { rzecz: swoja, wersja: rzeczy.get(swoja).wersja } : {}), cechy: { nazwa: 'wersja', gosc: 'g', stan, opis, z: praca, ...(zWersji === null ? {} : { z_wersji: zw }) } }).d.rzecz;
  };
  return D;
}
// jedna strona Jaskini (urządzenie) nad tym domem
function strona(D, { dysk = new Map(), kto = 'jozz', st = {} } = {}) {
  const slowa = [], L = { wins: { a: { type: 'g-g', st } }, focus: 'a' }, e = { id: 'a', gosc: { id: 'g' } }, LIVE = new Map([['a', e]]), powiedziane = [], PRACE = { lista: null };
  const g = { ZS, localStorage: { getItem: (k) => (k === 'jaskinia:przegladarka' ? 'dom1' : null), setItem() {} }, document: { hidden: false, addEventListener() {} }, ZYWE: new Map(), ZYWA_KLUCZ: /^p-[a-z0-9]{6,24}$/, zywaReka: null, zywaOstatnia: null, zywaPamietajReke() {}, ramkaReki: null, rekaWOknie: () => true, rekaTu: () => true, rekaPrzyszla: () => false, zywaSerce: async () => ZS, LIVE, L, store: { spaces: [{ L }] }, oknoStan: (i) => L.wins[i] || null, persist() {},
    arr: (x) => (Array.isArray(x) ? x : []), lstr: (x, n) => (typeof x === 'string' ? x.slice(0, n) : ''), t: (x, ...a) => x.replace(/\{(\d)\}/g, (_, i) => a[i]), uid: (p) => p + Math.random().toString(36).slice(2), winTitle: () => 'okno', focusWin() {}, zywaGuziki() {}, zywaGuzik() {},
    liveTalk: (x, m) => powiedziane.push(kopia(m)), jtoast: (tekst, act) => slowa.push([tekst, act || null]), zywaNieOdczytana() {}, zywaNiePrzyszla: () => slowa.push(['dom nie oddał']), zywaTekst: (x) => String(x && x.message || x), zywaSluchajDomu() {}, zywaPowiedzCofniete() {}, obejrzyjPrace() {}, pracaWidziana() {},
    zywaKluczDomu: async (_, id) => ([...g.ZYWE.values()].find((p) => p.dom && p.dom.id === id) || [...dysk.values()].find((z) => z && z.dom && z.dom.id === id) || {}).klucz || null, 
    zywaCzytaj: async (k) => (dysk.has(k) ? structuredClone(dysk.get(k)) : null),
    zywaZapisz(p) { clearTimeout(p.tm); p.tm = 0; if (!p.brudna || p.bezZapisu) return; dysk.set(p.klucz, structuredClone(S.zywaRekord(p, 1))); p.brudna = false; },
    miejsceJa: true, hasMiejsce: () => true, location: { href: 'https://dom/' }, PRACE, GOSC_ID: /^[0-9a-z]{26}$/, portretOkna: async () => null, pracaNazwa: (_, n, zajete) => (zajete.includes(n) ? n + ' 2' : n),
    praceCzytaj: async () => { if (D.milczy) return null; return (PRACE.lista = [...D.rzeczy.values()].map((r) => ({ id: r.id, wersja: r.wersja, utworzyl: r.utworzyl, cechy: r.wersje.get(r.wersja) }))); },
    praceLista: (gosc) => (PRACE.lista || []).filter((r) => r.cechy.gosc === gosc).map((r) => ({ id: r.id, wersja: r.wersja, nazwa: r.cechy.nazwa, opis: r.cechy.opis, z: r.cechy.z || null, jego: r.utworzyl === 'jozz', od: r.utworzyl })).reverse(),
    pracaHistoria: async (i) => (D.milczy || !D.rzeczy.get(i) ? [] : [...D.rzeczy.get(i).wersje.keys()].sort((a, b) => b - a)),
    pracaPelna: async (i, w) => { if (D.milczy) return null; const r = D.rzeczy.get(i), c = r && D.stan(i, w || r.wersja); return c ? kopia({ id: i, wersja: w || r.wersja, cechy: c }) : null; },
    pracaWersja: async (i, w) => { const r = D.rzeczy.get(i), c = !D.milczy && r && D.stan(i, w); return c ? kopia(c) : null; },
    fetch: async (u, o) => {
      if (D.milczy) throw new Error('sieć');
      if (String(u).includes('/api/srodowisko/bajty')) { const w = D.zapiszBajty(o.body); return { status: w.status, json: async () => kopia(w.d) }; }
      const w = D.ruch(kto, JSON.parse(o.body)); if (D.zgubOdpowiedz-- > 0) throw new Error('odpowiedź zginęła'); return { status: w.status, json: async () => kopia(w.d) };
    } };
  const S = new Function(...Object.keys(g), POKOJ + KOD + '\nreturn { zywaRekord, zywaOtworz, zywaZmiana, zywaCofnij, zywaDoDomu, zywaZDomu, zywaPoruszona, zywaDoSlowa: null };')(...Object.values(g));
  return { S, D, L, dysk, slowa, powiedziane, otworz: (poczatek) => S.zywaOtworz(e, { poczatek, nazwa: 'Paleta', opis: {} }),
    zmien: (p, f, nazwa) => { const n = kopia(p.d.stan); f(n); const l = ZS.roznica(p.d.stan, n); clearTimeout(p.tm); const r = l.length ? S.zywaZmiana(p, l, { nazwa, ciag: Math.random() + '' }) : null; clearTimeout(p.tDom); clearTimeout(p.tm); return r; }, cisza: (p) => { clearTimeout(p.tDom); clearTimeout(p.tm); } };
}
const kroki = (p) => p.d.kroki.map((k) => k.kto + ': ' + k.nazwa);
const POCZ = { barwy: [{ id: 'k', nazwa: 'Kamień', barwa: '#666' }, { id: 'm', nazwa: 'Mech', barwa: '#4f6' }], moc: 0.5 };

test('PDM1. zostawiam pracę, agent kładzie obok swoją wersję, a w moim oknie staje jego podpisany krok; cofnięcie zdejmuje tylko jego', async () => {
  const D = dom(), A = strona(D), p = await A.otworz(POCZ); A.zmien(p, (s) => { s.moc = 0.7; }, 'jaśniej');
  const r = await A.S.zywaDoDomu(p); assert.deepEqual([r.ok, r.nowa, D.rzeczy.size, A.L.wins.a.st.zywaDom], [true, true, 1, r.id]);
  assert.equal((await A.S.zywaDoDomu(p)).bezZmian, true); assert.equal(D.zapisow, 1, 'bez zmiany nic nie idzie');
  D.agent('Muse', r.id, (s) => { s.barwy[1].barwa = '#386'; s.barwy.push({ id: 'g', nazwa: 'Glina', barwa: '#863' }); }, { opis: 'cieplejszy mech i glina' });
  assert.equal(await A.S.zywaZDomu(p), true); A.cisza(p);
  assert.deepEqual([kroki(p), p.d.stan.barwy.map((b) => b.barwa), p.d.stan.moc], [['ja: jaśniej', 'Muse: cieplejszy mech i glina'], ['#666', '#386', '#863'], 0.7]);
  assert.match(A.slowa.at(-1)[0], /^Muse · Paleta: cieplejszy mech i glina\./); assert.equal(A.powiedziane.at(-1).kto, 'Muse', 'okno narzędzia słyszy, kto to zrobił');
  A.slowa.at(-1)[1].act(); A.cisza(p); assert.deepEqual([p.d.stan.barwy.length, p.d.stan.moc], [2, 0.7]);
  await A.S.zywaZDomu(p); assert.equal(p.d.stan.barwy.length, 2, 'cofnięta wersja nie wchodzi drugi raz');
  await A.S.zywaDoDomu(p); assert.deepEqual(D.stan(r.id).stan, kopia(p.d.stan)); assert.deepEqual(D.stan(r.id).nazwa, 'Paleta');
});

test('PDM2. agent zaczął od dawnej wersji, a ja budowałem dalej: jego zmiana wchodzi obok mojej, a na tym samym miejscu zostaje moje i jest to powiedziane', async () => {
  const D = dom(), A = strona(D), p = await A.otworz(POCZ), r = await A.S.zywaDoDomu(p), w0 = r.wersja;
  A.zmien(p, (s) => { s.moc = 0.9; s.barwy.unshift({ id: 'n', nazwa: 'Nowa', barwa: '#fff' }); }, 'moje'); await A.S.zywaDoDomu(p);
  D.agent('Neon', r.id, (s) => { s.moc = 0.1; s.barwy[1].barwa = '#0f0'; }, { opis: 'zieleń', zWersji: w0 }); await A.S.zywaZDomu(p); A.cisza(p);
  assert.deepEqual([p.d.stan.moc, p.d.stan.barwy.map((b) => b.id + b.barwa)], [0.9, ['n#fff', 'k#666', 'm#0f0']]); assert.match(A.slowa.at(-1)[0], /zostało Twoje \(1\)/);
});

test('PDM3. następna wersja tego samego agenta wnosi tylko to, co doszło, a żadna nie wchodzi drugi raz, także po odświeżeniu', async () => {
  const D = dom(), A = strona(D), p = await A.otworz(POCZ), r = await A.S.zywaDoDomu(p);
  const jego = D.agent('Muse', r.id, (s) => { s.moc = 0.6; }, { opis: 'raz' }); await A.S.zywaZDomu(p); A.zmien(p, (s) => { s.moc = 0.2; }, 'po mojemu');
  D.agent('Muse', r.id, (s) => { s.barwy[0].barwa = '#111'; }, { opis: 'dwa', swoja: jego }); await A.S.zywaZDomu(p); A.cisza(p);
  assert.deepEqual([kroki(p), p.d.stan.moc, p.d.stan.barwy[0].barwa], [['Muse: raz', 'ja: po mojemu', 'Muse: dwa'], 0.2, '#111']);
  p.brudna = true; for (const x of [p]) { A.dysk.set(x.klucz, structuredClone({ klucz: x.klucz, laczy: [], zapis: x.d.zapis(), dom: x.dom, kiedy: 1 })); }
  const B = strona(D, { dysk: A.dysk, st: { zywa: p.klucz } }), q = await B.otworz(POCZ); await B.S.zywaZDomu(q); B.cisza(q); assert.equal(q.d.kroki.length, 3); assert.equal(q.dom.id, r.id);
});

test('PDM4. drugie urządzenie otwiera tę samą pracę z domu, a gdy dom milczy, nie zaczyna od czysta w ciszy', async () => {
  const D = dom(), A = strona(D), p = await A.otworz(POCZ); A.zmien(p, (s) => { s.moc = 0.33; }); await A.S.zywaDoDomu(p);
  const B = strona(D, { st: { ...A.L.wins.a.st } }), q = await B.otworz(POCZ); assert.deepEqual([kopia(q.d.stan), q.dom.id, q.dom.w], [kopia(p.d.stan), p.dom.id, p.dom.w]);
  B.zmien(q, (s) => { s.barwy[0].barwa = '#abc'; }); A.zmien(p, (s) => { s.moc = 0.44; }); await A.S.zywaDoDomu(p); const r = await B.S.zywaDoDomu(q); assert.equal(r.ok, true, 'zapis na starej wersji najpierw bierze nowszą');
  await A.S.zywaZDomu(p); A.cisza(p); B.cisza(q); assert.deepEqual([kopia(p.d.stan), D.stan(p.dom.id).stan.moc, D.stan(p.dom.id).stan.barwy[0].barwa], [kopia(q.d.stan), 0.44, '#abc']);
  D.milczy = true; const C = strona(D, { st: { ...A.L.wins.a.st } }), z = await C.otworz(POCZ); assert.deepEqual([C.slowa, z.bezZapisu, C.L.wins.a.st.zywaDom], [[['dom nie oddał']], true, p.dom.id]);
  assert.equal((await A.S.zywaDoDomu(p)).bezZmian, true); A.zmien(p, (s) => { s.moc = 1; }); assert.equal((await A.S.zywaDoDomu(p)).siec, true); D.milczy = false; assert.equal((await A.S.zywaDoDomu(p)).ok, true);
});

test('PDM5. co popsułoby narzędzie, nie wchodzi, a zgubiona odpowiedź domu nie robi drugiej wersji', async () => {
  const D = dom(), A = strona(D), p = await A.otworz(POCZ); D.zgubOdpowiedz = 1; const r = await A.S.zywaDoDomu(p); assert.deepEqual([r.ok, D.rzeczy.size, D.zapisow], [true, 1, 1]);
  D.agent('Muse', r.id, (s) => { s.moc = 'mocno'; s.barwy = { zle: true }; }, { opis: 'źle' }); await A.S.zywaZDomu(p); assert.deepEqual([kopia(p.d.stan), p.d.kroki.length], [POCZ, 0]); assert.match(A.slowa.at(-1)[0], /nic z niej nie weszło/);
  D.agent('Muse', r.id, (s) => { delete s.barwy; s.moc = 0.8; }, { opis: 'pół na pół' }); await A.S.zywaZDomu(p); A.cisza(p); assert.deepEqual(kopia(p.d.stan), { ...POCZ, moc: 0.8 });
  const duza = dom(), W1 = strona(duza), w1 = await W1.otworz({ t: 'x'.repeat(90000) });
  const okDuza = await W1.S.zywaDoDomu(w1);
  assert.equal(okDuza.ok, true, 'praca 90 KB wchodzi teraz przez stan_zapis');
  assert.ok(duza.rzeczy.get(okDuza.id).wersje.get(okDuza.wersja).stan_zapis, 'zapisana jako stan_zapis bez inline stan');
  assert.equal(duza.rzeczy.get(okDuza.id).wersje.get(okDuza.wersja).stan, undefined);
  const W2 = strona(duza, { st: { ...W1.L.wins.a.st } }), w2 = await W2.otworz({});
  assert.equal(w2.d.stan.t.length, 90000, 'drugie urządzenie wczytuje 90 KB ze stan_zapis');
  const wielka = strona(dom()), w = await wielka.otworz({ t: 'x'.repeat(5050000) }); const o = await wielka.S.zywaDoDomu(w); assert.deepEqual([o.ok, o.duza], [false, true], 'ponad 5 MB nadal zostaje w przeglądarce');
});

test('PDM6. losowo: dwa urządzenia i dwóch agentów naraz; na końcu wszędzie stoi to samo, a zmiany na osobnych miejscach żadna nie ginie', async () => {
  for (let z = 1; z <= (+process.env.PRACA_LOSOWYCH || 150); z++) {
    let x = z * 7919; const los = (n) => (x = (x * 1103515245 + 12345) % 2147483648) % n;
    const D = dom(), A = strona(D), p = await A.otworz({ l: Array.from({ length: 6 }, (_, i) => ({ id: 'e' + i, v: 0 })), n: [-1, -2, -3] }), numery = [-1, -2, -3]; await A.S.zywaDoDomu(p);
    const B = strona(D, { st: { ...A.L.wins.a.st } }), q = await B.otworz({}), mam = [[A, p], [B, q]], moje = new Map(), rzeczy = {};
    // każdy ma swój element, więc sporu nie ma i nic nie może zginąć; do tego każdy wstawia własne rzeczy
    for (let i = 0; i < 12; i++) {
      const kto = los(4), v = i + 1, f = (s) => { const e = s.l.find((y) => y.id === 'e' + kto); e.v = v; if (los(3) === 0) s.l.splice(los(s.l.length + 1), 0, { id: 'n' + z + '-' + i, v }); s.n.splice(los(s.n.length + 1), 0, v); };
      moje.set(kto, v); numery.push(v);
      if (kto < 2) mam[kto][0].zmien(mam[kto][1], f); else rzeczy[kto] = D.agent('agent' + kto, p.dom.id, f, { opis: 'a' + i, swoja: rzeczy[kto] });
      for (const [S, w] of mam) { if (los(3) === 0) await S.S.zywaZDomu(w); if (los(3) === 0) await S.S.zywaDoDomu(w); S.cisza(w); }
    }
    for (let i = 0; i < 4; i++) for (const [S, w] of mam) { await S.S.zywaZDomu(w); await S.S.zywaDoDomu(w); S.cisza(w); }
    assert.deepEqual(kopia(p.d.stan), kopia(q.d.stan), 'ziarno ' + z + ': oba urządzenia'); assert.deepEqual(D.stan(p.dom.id).stan, kopia(p.d.stan), 'ziarno ' + z + ': dom');
    for (const [kto, v] of moje) assert.equal(p.d.stan.l.find((y) => y.id === 'e' + kto).v, v, `ziarno ${z}: ostatnia zmiana ${kto}`);
    assert.equal(new Set(p.d.stan.l.map((y) => y.id)).size, p.d.stan.l.length, 'ziarno ' + z + ': nic się nie podwoiło');
    assert.deepEqual([...p.d.stan.n].sort((a, b) => a - b), numery.sort((a, b) => a - b), 'ziarno ' + z + ': lista bez id: każda liczba raz');
  }
});

test('PDM7. strona znika, zanim dom odpowie: następna wysyła ten sam zapis jeszcze raz i niczego nie wbudowuje dwa razy', async () => {
  const D = dom(), A = strona(D), p = await A.otworz({ n: [1, 2] }); await A.S.zywaDoDomu(p); A.zmien(p, (s) => { s.n.push(3); }); D.zgubOdpowiedz = 1;
  assert.equal((await A.S.zywaDoDomu(p, { zegnaj: true })).siec, true); assert.equal(D.stan(p.dom.id).stan.n.length, 3, 'zapis doszedł, odpowiedź nie');
  const T = strona(D, { st: { ...A.L.wins.a.st, zywa: undefined } }), q = await T.otworz({}); T.zmien(q, (s) => { s.n.push(4); }); await T.S.zywaDoDomu(q); // telefon buduje dalej
  const B = strona(D, { dysk: A.dysk, st: { ...A.L.wins.a.st } }), r = await B.otworz({}); assert.ok(r.wDrodze, 'zapis w drodze przeżył odświeżenie');
  await B.S.zywaZDomu(r); B.cisza(r); assert.deepEqual([kopia(r.d.stan.n), r.wDrodze], [[1, 2, 3, 4], null]);
});

test('PDM8. nowa praca w tym samym oknie nie wraca do starej przez dom, a dawna wzięta z listy odzyskuje swoje miejsce w domu', async () => {
  const wstaw = new Function('L', 'LIVE', 'commit', 't', 'typeOf', 'restartLive', 'ZYWE', 'zywaZnak', plik('52f-zywa-praca.js').match(/function zywaWstaw\(id, klucz[^)]*\) \{[\s\S]*?\n\}/)[0] + '\nreturn zywaWstaw;');
  const D = dom(), A = strona(D), p = await A.otworz(POCZ); A.zmien(p, (s) => { s.moc = 0.9; }); await A.S.zywaDoDomu(p); const st = A.L.wins.a.st, dawna = st.zywa;
  const f = wstaw(A.L, { get: () => ({}) }, (_, g) => g(), (x) => x, () => ({ name: '' }), () => {}, new Map(), () => 'dom1'); f('a', null); assert.deepEqual([st.zywa, st.zywaDom], [undefined, undefined]);
  const q = await A.otworz(POCZ); assert.deepEqual([q.dom, q.d.stan.moc], [null, 0.5]); f('a', dawna); const r = await A.otworz(POCZ); assert.deepEqual([r === p, st.zywaDom], [true, p.dom.id]);
});

test('PDM9. agent nie powiedział, od czego zaczął, albo podał wersję ze słowa, a przeczytał nowszą: moje późniejsze zmiany nie wracają jako jego', async () => {
  const D = dom(), A = strona(D), p = await A.otworz({ n: [1], moc: 0.5, barwa: '#111' }), r = await A.S.zywaDoDomu(p), zeSlowa = r.wersja;
  A.zmien(p, (s) => { s.n.push(2); s.moc = 0.6; }); await A.S.zywaDoDomu(p); const czytana = kopia(D.stan(r.id).stan);
  A.zmien(p, (s) => { s.n.push(3); }); await A.S.zywaDoDomu(p); // buduję dalej, gdy on myśli
  const poloz = (kto, stan, wiecej) => D.ruch(kto, { op: Math.random() + '', co: 'poloz', cechy: { nazwa: 'Paleta, chłodna', gosc: 'g', z: r.id, stan, ...wiecej } });
  poloz('Muse', { ...czytana, barwa: '#0af' }, {}); poloz('Neon', { ...czytana, n: [...czytana.n, 9] }, { z_wersji: zeSlowa }); poloz('Astra', czytana, { z_wersji: zeSlowa });
  const ile = A.slowa.length; await A.S.zywaZDomu(p); A.cisza(p); assert.deepEqual([kopia(p.d.stan), kroki(p).slice(-2)], [{ n: [1, 2, 3, 9], moc: 0.6, barwa: '#0af' }, ['Muse: Paleta, chłodna', 'Neon: Paleta, chłodna']]);
  assert.equal(A.slowa.length, ile + 2, 'dosłowna kopia nic nie mówi'); await A.S.zywaZDomu(p); assert.equal(p.d.kroki.length, 4, 'i nikt nie wraca');
});

test('PDM10. klocek przestawiony, gdy obraz albo bajty dużej pracy jeszcze idą do domu, też tam dochodzi, i nie cofa go wersja z telefonu', async () => {
  const D = dom(), A = strona(D), p = await A.otworz({ mapa: 'x'.repeat(200000), klocek: 1 }), oryg = D.zapiszBajty, wTrakcie = (v) => { D.zapiszBajty = (u8) => { D.zapiszBajty = oryg; const w = oryg(u8); A.zmien(p, (s) => { s.klocek = v; }, 'Klocek ' + v); return w; }; };
  wTrakcie(2); const { id } = await A.S.zywaDoDomu(p); assert.equal(D.stan(id).stan.klocek, 1); assert.equal((await A.S.zywaDoDomu(p, { sama: true })).bezZmian, undefined, 'ruch z pierwszej wysyłki czeka na następną'); assert.equal(D.stan(id).stan.klocek, 2);
  A.zmien(p, (s) => { s.lampa = 1; }, 'Lampa'); wTrakcie(3); await A.S.zywaDoDomu(p, { sama: true }); assert.equal(D.stan(id).stan.klocek, 2); const T = strona(D, { dysk: new Map(), st: { zywaDom: id } }), q = await T.otworz({}); T.zmien(q, (s) => { s.okno = 1; }, 'Okno z telefonu'); await T.S.zywaDoDomu(q, { sama: true }); await A.S.zywaZDomu(p); assert.deepEqual([p.d.stan.klocek, p.d.stan.okno], [3, 1]);
  await A.S.zywaDoDomu(p, { sama: true }); assert.deepEqual([D.stan(id).stan.klocek, D.stan(id).stan.okno, D.stan(id).stan.lampa], [3, 1, 1]); const ile = D.zapisow; await A.S.zywaDoDomu(p, { sama: true }); assert.equal(D.zapisow, ile, 'a gdy nic się nie ruszyło, nic nie idzie'); A.cisza(p); T.cisza(q);
});

test('PDM11. im cięższa praca, tym rzadziej idzie do domu, bo żadna jej wersja stamtąd nie znika: zwykła co dwadzieścia sekund, megabajt co minutę, pięć co pięć minut', () => {
  const odstep = new Function(/const ZYWA_CISZA = [^\n]+/.exec(KOD)[0] + '\n' + /const zywaOdstep = [^\n]+/.exec(KOD)[0] + '\nreturn zywaOdstep;')(); assert.deepEqual([{}, { domBajtow: 60000 }, { domBajtow: 1e6 }, { domBajtow: 5e6 }].map(odstep), [20000, 20000, 60000, 300000]);
});
