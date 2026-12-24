// Decyzja podejmowana nad sceną, gdy ktoś inny nadal w niej tworzy.
// Prawdziwy pokój i MCP, bez sieci zewnętrznej i bez danych z żywego domu.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { postaw } from '../tools/dom-u-siebie.mjs';

const dom = await postaw({ port: 0, katalog: null, siec: false });
after(() => dom.zamknij());
const wejscie = await fetch(dom.adres + '/__dom/wejdz', { redirect: 'manual' });
const reka = { cookie: wejscie.headers.getSetCookie().map((c) => c.split(';')[0]).join('; '), origin: dom.adres, 'sec-fetch-site': 'same-origin' };
const agent = { authorization: 'Bearer ' + dom.kluczAgenta };

async function api(kto, droga, dane) {
  const r = await fetch(dom.adres + droga, {
    method: dane ? 'POST' : 'GET',
    headers: { ...kto, 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: dane ? JSON.stringify(dane) : undefined,
  });
  return { status: r.status, ...await r.json() };
}

async function poloz(rodzaj, cechy, obszar) {
  const r = await api(reka, '/api/srodowisko/ruch', { co: 'poloz', rodzaj, op: crypto.randomUUID(), cechy, obszar });
  assert.equal(r.ok, true, r.blad);
  return r.rzecz;
}
const gosc = await poloz('gosc/1', { nazwa: 'Edytor', opis: 'Próba', adres: dom.adres + '/x' });
const obszar = await poloz('obszar/1', { nazwa: 'Wspólny', ile_wolno: 'prowadzic', widzi: 'wszyscy' });

async function scena() {
  const stan = { mosty: [{ id: 'm1', otwarty: true }], zapas: 30, transporty: [], wiatr: 0, znak: null };
  const id = await poloz('siedlisko/1', { nazwa: 'Przeprawa', gosc, stan }, obszar);
  const droga = '/api/praca/' + id;
  return {
    id, stan,
    czytaj: () => api(agent, droga),
    zmien: (d, gdzie = '', kto = agent) => api(kto, droga + gdzie, d),
    async mcp(d) {
      const o = await api(agent, '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call',
        params: { name: 'jaskinia_praca-zmien', arguments: { id, ...d } } });
      assert.ok(o.result, JSON.stringify(o.error));
      return { bladMCP: !!o.result.isError, ...JSON.parse(o.result.content[0].text) };
    },
  };
}

const wyprawa = {
  nazwa: 'Wyślij 10 jednostek drewna przez most',
  jesli: [{ czesc: 'mosty/:m1/otwarty', jest: true }, { czesc: 'zapas', jest: 30 }, { czesc: 'transporty/:t1', brak: true }],
  zmiany: [{ czesc: 'zapas', na: 20 }, { czesc: 'transporty', dodaj: { id: 't1', ilosc: 10 } }],
};

test('przyjęcie po czasie: zamknięty most zatrzymuje cały ruch, choć agent pisze tylko w magazynie i transporcie', async () => {
  const s = await scena();
  const przed = await s.czytaj();
  const most = await s.zmien({ na: false }, '/mosty/:m1/otwarty', reka);
  assert.equal(most.w, przed.w + 1);
  const wynik = await s.mcp(wyprawa);
  const po = await s.czytaj();
  assert.deepEqual([po.stan.zapas, po.stan.transporty.length, po.kroki.length, po.w], [30, 0, 1, most.w]);
  assert.equal(wynik.bladMCP, true);
  assert.equal(wynik.w, most.w);
  assert.match(wynik.blad, /mosty\/:m1\/otwarty/);
});

test('utrata odpowiedzi: wiatr i zmiana kolejności nie blokują, ponowienie po uśpieniu nie wysyła drugiego transportu', async () => {
  const s = await scena();
  await s.zmien({ zmiany: [{ czesc: 'wiatr', na: 5 }, { czesc: 'mosty', dodaj: { id: 'm2', otwarty: false }, przed: 'm1' }] }, '', reka);
  const raz = await s.zmien(wyprawa);
  assert.equal(raz.status, 200);
  const obiekt = dom.obiekt('praca:' + s.id);
  obiekt.m.pokoj.zapisz();
  obiekt.zasnij();
  const drugi = await s.zmien(wyprawa);
  const po = await s.czytaj();
  assert.deepEqual([po.stan.zapas, po.stan.transporty.length, po.stan.wiatr, po.kroki.length, po.w], [20, 1, 5, 2, raz.w]);
  assert.equal(drugi.status, 409);
});

test('przekazana wersja chroni także pojedynczą część przed nadpisaniem i cofnięcie przed powtórzeniem', async () => {
  const s = await scena();
  const { w } = await s.czytaj();
  const r = await s.zmien({ na: 55 }, '/zapas', reka);
  assert.equal((await s.zmien({ na: 18, w }, '/zapas')).status, 409);
  assert.equal((await s.czytaj()).stan.zapas, 55);
  const a = await s.zmien({ na: 3, w: r.w }, '/wiatr');
  const b = await s.zmien({ na: 2, w: a.w }, '/wiatr');
  assert.equal((await s.zmien({ cofnij: true, w: b.w })).status, 200);
  assert.equal((await s.zmien({ cofnij: true, w: b.w })).status, 409);
  assert.equal((await s.czytaj()).stan.wiatr, 3);
});

test('gdy świat rusza się podczas namysłu, podpowiedź prowadzi do decyzji zależnej od wybranych faktów', async () => {
  const s = await scena(), start = await s.czytaj();
  assert.match(start.pisac, /zegar.*jesli/);
  assert.match(start.pisac, /trwale >= w.*awarii/);
  for (let tyk = 1; tyk <= 12; tyk++) {
    const widok = await s.czytaj();
    assert.equal((await s.zmien({ na: tyk }, '/wiatr', reka)).status, 200);
    const o = await s.zmien({ w: widok.w, na: 20 }, '/zapas');
    assert.equal(o.status, 409);
    assert.match(o.blad, /zegar.*jesli/);
  }
  const widok = await s.czytaj();
  assert.equal((await s.zmien({ na: 13 }, '/wiatr', reka)).status, 200);
  assert.equal((await s.zmien({ jesli: [{ czesc: 'zapas', jest: widok.stan.zapas }], na: 20 }, '/zapas')).status, 200);
  const po = await s.czytaj();
  assert.deepEqual([po.stan.zapas, po.stan.wiatr], [20, 13]);
});

test('po awarii warunek na wartości zatrzymuje ruch, nawet gdy wróci numer utraconego odczytu', async () => {
  const s = await scena();
  const stary = await s.zmien({ na: 29 }, '/zapas');
  assert.ok(stary.trwale < stary.w);
  dom.obiekt('praca:' + s.id).padnij();
  assert.equal((await s.zmien({ na: 99 }, '/zapas', reka)).status, 200);
  const o = await s.zmien({ w: stary.w, jesli: [{ czesc: 'zapas', jest: 29 }], na: 28 }, '/zapas');
  assert.equal(o.status, 409);
  assert.equal((await s.czytaj()).stan.zapas, 99);
});

test('dwie decyzje naraz o tym samym zapasie: jedna przyjęta, druga potrzebuje nowego odczytu', async () => {
  const s = await scena();
  const r = await Promise.all([20, 18].map(na => s.zmien({ jesli: [{ czesc: 'zapas', jest: 30 }], na }, '/zapas')));
  assert.deepEqual(r.map(o => o.status).sort(), [200, 409]);
  assert.equal((await s.czytaj()).kroki.length, 1);
});

test('sprawdzam także wynik pośredni oraz brak ostatniego pola, nigdy brak rodzica', async () => {
  const s = await scena();
  const teraz = await s.czytaj();
  assert.equal(teraz.warunki, true, 'przed wysłaniem można odróżnić starszy dom');
  const ok = await s.mcp({
    czesc: 'wiatr', na: 1,
    jesli: [{ czesc: 'znak', jest: null }, { czesc: 'mosty/:m1', jest: { otwarty: true, id: 'm1' } }, { czesc: 'mosty/:m1/limit', brak: true }],
  });
  assert.equal(ok.ok, true, ok.blad);
  for (const warunek of [
    { czesc: 'znak', brak: true }, { czesc: 'mosty/:m1/limit', jest: null },
    { czesc: 'mosty/:m2/limit', brak: true }, { czesc: 'znak/limit', brak: true },
  ]) {
    const odp = await s.zmien({ na: 12, jesli: [warunek] }, '/wiatr');
    assert.equal(odp.status, 409);
    assert.equal(odp.w, ok.w);
    assert.equal(odp.czesc, warunek.czesc);
  }
  assert.equal((await s.czytaj()).stan.wiatr, 1);
});

test('źle podany warunek zatrzymuje ruch, klient bez warunków zachowuje dotychczasowe działanie', async () => {
  const s = await scena();
  for (const jesli of [null, true, [], [{}], [null], [{ czesc: 'zapas' }], [{ czesc: 'zapas', jest: 30, brak: true }],
    [{ czesc: '', jest: s.stan }], [{ czesc: 'zapas', brak: false }], [{ czesc: 'zapas', jest: 30, oznacza: 1 }]]) {
    assert.equal((await s.zmien({ na: 4, jesli }, '/zapas')).status, 400, JSON.stringify(jesli));
  }
  assert.equal((await s.zmien({ w: 'dawna', na: 20 }, '/zapas')).status, 400);
  for (const warunek of [{ czesc: 'zapas' }, { czesc: 'zapas', jest: 30, brak: true }, { czesc: 'zapas', brak: false }]) {
    const o = await s.mcp({ czesc: 'zapas', na: 20, jesli: [warunek] });
    assert.equal(o.bladMCP, true);
    assert.match(o.blad, /warunek 1/);
  }
  assert.deepEqual((await s.czytaj()).stan, s.stan);
  assert.equal((await s.zmien({ na: 4 }, '/zapas')).status, 200);
});

test('cały stan, osobna część i cofnięcie mają tę samą granicę decyzji', async () => {
  const s = await scena();
  const { w } = await s.czytaj();
  const z = await s.zmien({ w, na: 31 }, '/zapas');
  const jesli = [{ czesc: 'zapas', jest: 30 }];
  for (const ruch of [{ stan: s.stan }, { cofnij: true }, { zmiany: [{ czesc: 'wiatr', na: 2 }] }]) {
    const o = await s.zmien({ ...ruch, jesli, w: z.w });
    assert.equal(o.status, 409);
    assert.equal(o.w, z.w);
  }
  const po = await s.czytaj();
  assert.deepEqual([po.w, po.stan.zapas, po.kroki.length], [z.w, 31, 1]);
});

test('dwie decyzje mogą poczekać na jeden zwykły zapis pokoju, bez oddzielnego zapisu na ruch', async () => {
  const s = await scena(), obiekt = dom.obiekt('praca:' + s.id);
  await s.czytaj();
  const p = obiekt.m.pokoj, zapis = p._pisz.bind(p);
  let zapisy = 0;
  p._pisz = (k, v) => { if (k === 'meta') zapisy++; zapis(k, v); };
  const odpowiedzi = await Promise.all([
    s.mcp({ ...wyprawa, czekaj_na_zapis: true }),
    s.zmien({ na: 9, czekaj_na_zapis: true }, '/wiatr'),
  ]);
  assert.equal(zapisy, 1);
  for (const o of odpowiedzi) {
    assert.equal(o.ok, true);
    assert.ok(o.trwale >= o.w);
  }
  assert.deepEqual(odpowiedzi.map(o => o.w).sort(), [2, 3], 'każdy ma wersję własnego ruchu');
  obiekt.padnij();
  const po = await s.czytaj();
  assert.deepEqual([po.trwale, po.w, po.stan.zapas, po.stan.wiatr, po.stan.transporty.length], [3, 3, 20, 9, 1]);
  assert.equal((await s.zmien(wyprawa)).status, 409);
});

test('zwykły ruch wraca od razu z informacją, do której wersji pokój zdążył zapisać', async () => {
  const s = await scena();
  const wynik = await s.zmien(wyprawa);
  assert.ok(wynik.trwale < wynik.w);
  const obiekt = dom.obiekt('praca:' + s.id);
  const przed = obiekt.m.pokoj;
  try {
    obiekt.padnij();
    assert.equal(przed.zegar, null, 'po upadku stary pokój nie może zapisać stanu ponad nowym');
  } finally { przed.koniec(); }
  const po = await s.czytaj();
  assert.equal(po.stan.transporty.length, 0, 'tu zasymulowaliśmy utratę nieutrwalonego ruchu');
  assert.equal(po.w, 1);
});

test('odmowa zapisu odróżnia przyjęty ruch od utrwalenia i pozostawia pokój zdolny do zapisu', async () => {
  const s = await scena();
  await s.czytaj();
  const p = dom.obiekt('praca:' + s.id).m.pokoj;
  const pisz = p._pisz, czekaj = p.czekaj;
  p._pisz = () => { throw new Error('test odmowy zapisu'); };
  p.czekaj = (f, ms) => czekaj(f, ms === 1500 ? 20 : ms);
  let o;
  try {
    o = await s.zmien({ ...wyprawa, czekaj_na_zapis: true });
  } finally { p._pisz = pisz; p.czekaj = czekaj; }
  assert.equal(o.ok, true, 'widzowie widzieli ruch');
  assert.ok(o.trwale < o.w);
  assert.match(o.uwaga, /zapis/);
  assert.equal((await s.zmien(wyprawa)).status, 409);
  p.zapisz();
  const po = await s.czytaj();
  assert.equal(po.trwale, o.w);
  assert.equal(po.stan.transporty.length, 1);
});

test('duży świat: decyzja sprawdza jedną część, a po restarcie pokoju praca ma obie zmiany', async () => {
  const s = await scena(), start = await s.czytaj();
  const mapa = Array.from({ length: 128 }, () => Array(128).fill('las'));
  assert.ok(JSON.stringify(mapa).length > 65536);
  const a = await s.zmien({ na: mapa, w: start.w }, '/mapa', reka);
  assert.equal(a.status, 200);
  const b = await s.zmien({ na: 'droga', jesli: [{ czesc: 'mapa/127/42', jest: 'las' }], czekaj_na_zapis: true }, '/mapa/127/42');
  assert.equal(b.status, 200, b.blad);
  assert.ok(b.trwale >= b.w);
  const obiekt = dom.obiekt('praca:' + s.id);
  obiekt.padnij();
  const odczyt = await api(agent, '/api/praca/' + s.id + '/mapa/127/42');
  assert.deepEqual([odczyt.wartosc, odczyt.w, odczyt.trwale, odczyt.warunki], ['droga', b.w, b.w, true]);
});
