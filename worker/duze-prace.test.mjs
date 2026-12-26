// Duże prace (>64 KB do 1,5 MB) i lekki spis siedlisk (24 XII 2026).
// Sprawdza: stan_zapis w bajty/1, wersje dużych prac w PokojPracy i ich przejście w dół pod 64 KB,
// pracę razem: true w głównym obszarze dla dużej pracy, cofanie i kopie dużych prac, granice widoczności
// (zamknięty obszar, kradzież hasha, tajna historia po przeniesieniu) oraz lekki /api/srodowisko/spis.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { postaw } from '../tools/dom-u-siebie.mjs';
import { uczestnik, lacznik } from '../public/praca-wspolna.mjs';
import { CZESC_WOLNEGO } from './pliki.mjs';
import { SUFIT_BAZY } from './budzet.mjs';

const dom = await postaw({ port: 0, katalog: null, siec: false });
after(() => dom.zamknij());

const ciastko = (await fetch(dom.adres + '/__dom/wejdz', { redirect: 'manual' }))
  .headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
const H = {
  jozz: { cookie: ciastko, origin: dom.adres, 'sec-fetch-site': 'same-origin' },
  agent: { authorization: 'Bearer ' + dom.kluczAgenta },
  gosc: {},
};

const api = async (kto, sciezka, c) => {
  const o = await fetch(dom.adres + sciezka, {
    method: c !== undefined ? 'POST' : 'GET',
    headers: { ...H[kto], ...(c !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: c !== undefined ? JSON.stringify(c) : undefined,
  });
  return { status: o.status, headers: o.headers, ...(await o.json()) };
};
let nr = 0;
const op = () => 'duze-prace-' + String(++nr).padStart(4, '0');
const ruch = async (kto, c) => {
  const o = await api(kto, '/api/srodowisko/ruch', { op: op(), ...c });
  assert.equal(o.ok, true, JSON.stringify(o));
  return o;
};
const wgrajBajty = async (kto, dane, typ = 'application/json', pula = '') => {
  const u8 = dane instanceof Uint8Array ? dane : new TextEncoder().encode(typeof dane === 'string' ? dane : JSON.stringify(dane));
  const q = (pula ? 'pula=' + encodeURIComponent(pula) + '&' : '') + 'op=' + op();
  const o = await fetch(dom.adres + '/api/srodowisko/bajty?' + q, {
    method: 'POST',
    headers: { ...H[kto], 'content-type': typ },
    body: u8,
  });
  return { status: o.status, rozmiar: u8.length, ...(await o.json()) };
};
const pauza = (ms) => new Promise((r) => setTimeout(r, ms));
async function az(f, co, ms = 5000) {
  const t0 = Date.now();
  for (;;) {
    const x = await f();
    if (x) return x;
    if (Date.now() - t0 > ms) assert.fail('nie doczekałem się: ' + co);
    await pauza(20);
  }
}

const gosc = (await ruch('jozz', { co: 'poloz', rodzaj: 'gosc/1', cechy: { nazwa: 'Edytor Dużych Map', opis: 'próba', adres: dom.adres + '/duzy' } })).rzecz;
const wspolny = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Wspólny Duży', ile_wolno: 'prowadzic', widzi: 'wszyscy' } })).rzecz;
const tajnyObszar = (await ruch('jozz', { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Skarbiec Duży', ile_wolno: 'prowadzic', widzi: 'wlasciciel' } })).rzecz;

const duzaMapa = (znak, wierszy = 120) => ({
  tytul: 'Kraina ' + znak,
  slonce: { moc: 5 },
  siatka: Array.from({ length: wierszy }, (_, y) => `${znak}-${y}-` + 'łąka_woda_kamień_'.repeat(55)),
});
const pokoj = (id) => dom.obiekt('praca:' + id);
const rzecz = async (id, kto = 'jozz') => (await api(kto, '/api/srodowisko/rzecz?id=' + id)).rzecz;

let nrOkna = 0;
function okno(kto, id, na = {}) {
  const k = 'duze' + String(++nrOkna).padStart(4, '0');
  const u = uczestnik({ k });
  const X = { k, u };
  X.l = lacznik({
    k, u,
    gniazdo: () => new WebSocket(dom.adres.replace('http', 'ws') + '/api/praca/' + id, { headers: H[kto] }),
    na,
  });
  X.zmien = (f, nazwa = 'ruch') => {
    const s = structuredClone(u.stan);
    f(s);
    const r = u.zmien({ nowy: s, kiedy: Date.now(), nazwa, ciag: 'g' + Math.random() });
    X.l.pchnij();
    return r;
  };
  X.wszedl = () => az(() => X.l.gotowe, k + ' wszedł do pokoju');
  X.wyjdz = () => X.l.zamknij();
  return X;
}

test('DP1. duża praca (>64 KB) wchodzi przez stan_zapis, ma link stan_bajty i działa w /rzecz/<id>/<część>', async () => {
  const mapa = duzaMapa('żółw', 130); // ~180 KB UTF-8 JSON
  const b = await wgrajBajty('jozz', mapa);
  assert.equal(b.ok, true);
  assert.ok(b.rozmiar > 120000, 'testowa mapa przekracza 64 KB: ' + b.rozmiar);

  const w = await ruch('jozz', {
    co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny,
    cechy: { nazwa: 'Wielka Wyspa', gosc, format: 'mapa/1', stan_zapis: b.zapis, stan_rozmiar: b.rozmiar },
  });

  const odczyt = await api('gosc', '/api/srodowisko/rzecz?id=' + w.rzecz);
  assert.equal(odczyt.ok, true);
  assert.equal(odczyt.rzecz.cechy.stan, undefined);
  assert.equal(odczyt.rzecz.cechy.stan_zapis, b.zapis);
  assert.equal(odczyt.rzecz.cechy.stan_rozmiar, b.rozmiar);
  assert.equal(odczyt.stan_bajty, `/api/srodowisko/bajty?rzecz=${w.rzecz}&odcisk=${b.zapis}`);

  const pobrane = await fetch(dom.adres + odczyt.stan_bajty);
  assert.equal(pobrane.status, 200);
  assert.equal(pobrane.headers.get('content-type'), 'application/json');
  assert.equal(pobrane.headers.get('x-content-type-options'), 'nosniff');
  assert.match(pobrane.headers.get('content-security-policy'), /sandbox/);
  assert.equal(pobrane.headers.get('cache-control'), 'private, max-age=31536000, immutable');
  const json = await pobrane.json();
  assert.equal(json.tytul, 'Kraina żółw');
  assert.equal(json.siatka.length, 130);

  // /rzecz/<id>/<część>?tekst=1 czyta konkretną część również ze stan_zapis
  const czesc = await (await fetch(dom.adres + `/rzecz/${w.rzecz}/slonce/moc?tekst=1`)).text();
  assert.match(czesc, /MIEJSCE W PRACY: slonce \/ moc = 5/);
  assert.match(czesc, /stan pracy pod adresem: \/api\/srodowisko\/bajty\?rzecz=/);
});

test('DP2. PokojPracy zapisuje wersje pracy >64 KB w historii domu, przeżywa zimny start i schodzi z powrotem pod 64 KB', async () => {
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Rosnąca Mapa', gosc, stan: { slonce: { moc: 2 }, siatka: [] } } });
  const A = okno('jozz', w.rzecz);
  await A.wszedl();

  const wielka = duzaMapa('las', 140); // ~190 KB
  A.zmien((s) => { s.tytul = wielka.tytul; s.siatka = wielka.siatka; }, 'wielka siatka');
  await az(() => !A.u.czeka && pokoj(w.rzecz).m.pokoj.p.stan.siatka.length === 140, 'siatka w pokoju');

  // Wyjście ostatniej osoby wyzwala punkt() — teraz powstaje prawdziwa wersja w domu (stan_zapis)!
  A.wyjdz();
  const po = await az(async () => {
    const r = await rzecz(w.rzecz);
    return r && r.numer === 2 ? r : null;
  }, 'duża praca zapisała wersję nr 2 w domu');
  assert.equal(po.cechy.stan, undefined, 'powyżej 64 KB nie ma inline stan');
  assert.match(po.cechy.stan_zapis, /^[0-9a-f]{64}$/);
  assert.ok(po.cechy.stan_rozmiar > 120000);

  // Zimny start pokoju (czysta pamięć + świeża baza pokoju) wczytuje całe 190 KB ze stan_zapis!
  const pObj = pokoj(w.rzecz);
  pObj.db.exec('DELETE FROM pokoj');
  pObj.padnij();
  const B = okno('jozz', w.rzecz);
  await B.wszedl();
  assert.equal(B.u.stan.siatka.length, 140, 'zimny start wczytał całą 190 KB siatkę ze stan_zapis');
  assert.equal(B.u.stan.tytul, 'Kraina las');

  // Zmniejszenie pracy z powrotem poniżej 64 KB wraca czysto na inline stan i zdejmuje stan_zapis/stan_rozmiar
  B.zmien((s) => { s.siatka = ['mały']; }, 'przycięcie');
  await az(() => !B.u.czeka && pokoj(w.rzecz).m.pokoj.p.stan.siatka.length === 1, 'przycięta w pokoju');
  B.wyjdz();
  const mala = await az(async () => {
    const r = await rzecz(w.rzecz);
    return r && r.numer === 3 ? r : null;
  }, 'wersja nr 3 wróciła pod 64 KB');
  assert.deepEqual(mala.cechy.stan.siatka, ['mały']);
  assert.equal(mala.cechy.stan_zapis, undefined);
  assert.equal(mala.cechy.stan_rozmiar, undefined);
});

test('DP3. praca razem: true w głównym obszarze (>64 KB): agent buduje krokami i zapisuje wersję w domu pod własnym imieniem, ale jej nie przemianuje ani nie wyzeruje', async () => {
  const mapa = duzaMapa('wspólna', 100);
  const b = await wgrajBajty('jozz', mapa);
  // bez obszaru = główny obszar (proponowac)
  const w = await ruch('jozz', {
    co: 'poloz', rodzaj: 'siedlisko/1',
    cechy: { nazwa: 'Wspólna Duża', gosc, format: 'wsp/1', razem: true, stan_zapis: b.zapis, stan_rozmiar: b.rozmiar },
  });
  const J = okno('jozz', w.rzecz);
  await J.wszedl();
  try {
    assert.equal(J.u.stan.siatka.length, 100);

    const z = await api('agent', '/api/praca/' + w.rzecz + '/slonce/moc', { nazwa: 'jaśniej', na: 9 });
    assert.equal(z.ok, true, JSON.stringify(z));
    await az(() => J.u.stan.slonce.moc === 9, 'właściciel widzi zmianę agenta');

    const pkt = await pokoj(w.rzecz).m.pokoj.punkt();
    assert.equal(pkt.ok, true, JSON.stringify(pkt));
    const po = await rzecz(w.rzecz);
    assert.equal(po.zmienil, 'agent-probny', 'wersja dużej pracy ma podpis agenta, a nie propozycję');
    assert.ok(po.cechy.stan_zapis && po.cechy.stan_zapis !== b.zapis);
    const pobrane = await (await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${w.rzecz}&odcisk=${po.cechy.stan_zapis}`, { headers: H.jozz })).json();
    assert.equal(pobrane.slonce.moc, 9);

    // Agent nadal nie może wyzerować dużej pracy ani zmienić jej nazwy (osobne rzeczy, bo jedna rzecz ma jedną oczekującą propozycję agenta)
    const zero = await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rzecz: w.rzecz, wersja: 'dowolna', zmiany: { stan: null, stan_zapis: null, stan_rozmiar: null } });
    assert.notEqual(zero.skutek, 'polozone', 'dużej pracy razem nie da się wyzerować');
    const druga = await ruch('jozz', {
      co: 'poloz', rodzaj: 'siedlisko/1',
      cechy: { nazwa: 'Wspólna Duża 2', gosc, format: 'wsp/1', razem: true, stan_zapis: b.zapis, stan_rozmiar: b.rozmiar },
    });
    const nazwa = await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rzecz: druga.rzecz, wersja: 'dowolna', zmiany: { nazwa: 'Przejęta' } });
    assert.equal(nazwa.skutek, 'propozycja', 'nazwy agent nie zmienia');
  } finally {
    J.wyjdz();
  }
});

test('DP4. historia, cofanie i kopia dużej pracy (z, z_wersji): cofnięcie w domu i kopia agenta wchodzą do otwartego pokoju', async () => {
  const m1 = duzaMapa('v1', 90), m2 = { ...duzaMapa('v1', 90), slonce: { moc: 8 } };
  const b1 = await wgrajBajty('jozz', m1), b2 = await wgrajBajty('jozz', m2);
  const w1 = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Historia Duża', gosc, format: 'hist/1', stan_zapis: b1.zapis, stan_rozmiar: b1.rozmiar } });
  const w2 = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', rzecz: w1.rzecz, wersja: w1.wersja, zmiany: { stan_zapis: b2.zapis, stan_rozmiar: b2.rozmiar } });

  // Dawna wersja V1 jest dostępna po swoim odcisku nawet po nadpisaniu przez V2
  const staryPob = await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${w1.rzecz}&odcisk=${b1.zapis}`);
  assert.equal(staryPob.status, 200);
  assert.equal((await staryPob.json()).slonce.moc, 5);

  const J = okno('jozz', w1.rzecz);
  await J.wszedl();
  assert.equal(J.u.stan.slonce.moc, 8);

  // Cofnięcie w domu do V1 wchodzi do pokoju (_zDomu)
  await ruch('jozz', { co: 'cofnij', rzecz: w1.rzecz, wersja: w2.wersja, do: w1.wersja });
  await az(() => J.u.stan.slonce.moc === 5, 'cofnięcie dużej pracy w domu weszło do otwartego pokoju');

  // Agent robi kopię dużej pracy z cechą z i z_wersji przez stan_zapis -> wchodzi do pokoju (_zKopii)
  const poCof = await rzecz(w1.rzecz);
  const m3 = { ...m1, slonce: { moc: 11 } };
  const b3 = await wgrajBajty('agent', m3);
  await ruch('agent', {
    co: 'kopiuj', rzecz: w1.rzecz, obszar: wspolny,
    zmien: { nazwa: 'Kopia Duża', opis: 'moc 11', stan_zapis: b3.zapis, stan_rozmiar: b3.rozmiar, z_wersji: poCof.wersja },
  });
  await az(() => J.u.stan.slonce.moc === 11, 'kopia dużej pracy agenta weszła jako krok do pokoju');
  assert.equal(J.u.kroki.at(-1).nazwa, 'moc 11');
  J.wyjdz();
});

test('DP5. bezpieczeństwo i granice: zamknięty obszar, kradzież hasha, tajna historia po przeniesieniu i śmieci w stan_zapis', async () => {
  const tajna = duzaMapa('SEKRET', 85);
  const bTajne = await wgrajBajty('jozz', tajna);
  const wTaj = await ruch('jozz', {
    co: 'poloz', rodzaj: 'siedlisko/1', obszar: tajnyObszar,
    cechy: { nazwa: 'Tajna Mapa', gosc, stan_zapis: bTajne.zapis, stan_rozmiar: bTajne.rozmiar },
  });

  // Zamknięta duża praca daje 404 gościowi i agentowi — także z dokładnym odciskiem
  for (const kto of ['gosc', 'agent']) {
    const r1 = await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}`, { headers: H[kto] });
    const r2 = await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}&odcisk=${bTajne.zapis}`, { headers: H[kto] });
    assert.equal(r1.status, 404);
    assert.equal(r2.status, 404);
  }
  assert.equal((await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}`, { headers: H.jozz })).status, 200);

  // Kradzież hasha: agent NIE może położyć własnego siedliska ani pliku z odciskiem tajnej pracy
  const kradziez = await api('agent', '/api/srodowisko/ruch', {
    op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny,
    cechy: { nazwa: 'Kradzież', gosc, stan_zapis: bTajne.zapis, stan_rozmiar: bTajne.rozmiar },
  });
  assert.equal(kradziez.status, 422, 'agent nie wskaże cudzego tajnego stan_zapis');

  // Przeniesienie z zamkniętego do jawnego obszaru + nowa jawna wersja V2:
  // tajna wersja V1 NIE wycieka po przeniesieniu przez ?odcisk=bTajne!
  const jawna = duzaMapa('JAWNA', 85);
  const bJawne = await wgrajBajty('jozz', jawna);
  await ruch('jozz', {
    co: 'poloz', rodzaj: 'siedlisko/1', rzecz: wTaj.rzecz, wersja: wTaj.wersja, obszar: wspolny, publikuj: true,
    cechy: { nazwa: 'Już Jawna Mapa', gosc, stan_zapis: bJawne.zapis, stan_rozmiar: bJawne.rozmiar },
  });
  assert.equal((await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}&odcisk=${bJawne.zapis}`)).status, 200, 'jawna V2 jest widoczna');
  assert.equal((await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}&odcisk=${bTajne.zapis}`)).status, 404, 'tajna V1 sprzed przeniesienia NIE wycieka gościowi');
  assert.equal((await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}&odcisk=${bTajne.zapis}`, { headers: H.agent })).status, 404, 'tajna V1 NIE wycieka agentowi');
  assert.equal((await fetch(dom.adres + `/api/srodowisko/bajty?rzecz=${wTaj.rzecz}&odcisk=${bTajne.zapis}`, { headers: H.jozz })).status, 200, 'właściciel widzi swoją tajną V1');

  // Walidacja śmieci w stan_zapis
  const nieJson = await wgrajBajty('agent', 'to nie jest json {{{', 'application/octet-stream');
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Zły', gosc, stan_zapis: nieJson.zapis, stan_rozmiar: nieJson.rozmiar } })).status, 422);

  const prymityw = await wgrajBajty('agent', '"tylko napis"');
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Prymityw', gosc, stan_zapis: prymityw.zapis } })).status, 422);

  const gleboki = await wgrajBajty('agent', '['.repeat(60) + ']'.repeat(60));
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Głęboki', gosc, stan_zapis: gleboki.zapis } })).status, 422);

  const dobry = await wgrajBajty('agent', { a: 1 });
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Zły rozmiar', gosc, stan_zapis: dobry.zapis, stan_rozmiar: 999 } })).status, 422);
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Oba naraz', gosc, stan: { a: 1 }, stan_zapis: dobry.zapis } })).status, 422);
  assert.equal((await api('agent', '/api/srodowisko/ruch', { op: op(), co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Sierocy rozmiar', gosc, stan: { a: 1 }, stan_rozmiar: 7 } })).status, 422);
});

test('DP6. spis prac nie wysyła całych stanów bez pola=, a jawne pola=...,cechy.stan i /rzecz oddają stan normalnie', async () => {
  const stan30k = { dane: 'a'.repeat(30000) };
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Ciężka Inline', gosc, stan: stan30k } });

  const spis = await api('gosc', '/api/srodowisko/spis?rodzaj=siedlisko/1');
  assert.equal(spis.ok, true);
  const ta = spis.rzeczy.find((x) => x.id === w.rzecz);
  assert.ok(ta, 'praca jest na spisie');
  assert.equal(ta.cechy.stan, undefined, 'spis bez pola= nie wypluwa 30 KB stanu');
  assert.equal(ta.stan_pominiety, true);
  assert.ok(Array.isArray(spis.uwagi) && spis.uwagi.some((u) => /cechy\.stan/.test(u)), 'spis mówi, jak wziąć pełny stan');
  assert.ok(JSON.stringify(spis).length < 25000, 'cały spis prac zostaje lekki');

  // Jawne pola=id,cechy.stan nadal oddaje stan
  const zPolami = await api('gosc', '/api/srodowisko/spis?rodzaj=siedlisko/1&pola=id,cechy.nazwa,cechy.stan');
  const zStanem = zPolami.rzeczy.find((x) => x.id === w.rzecz);
  assert.equal(zStanem.cechy.stan.dane.length, 30000);

  // /api/srodowisko/rzecz nadal oddaje pełny stan inline
  const cala = await rzecz(w.rzecz, 'gosc');
  assert.equal(cala.cechy.stan.dane.length, 30000);
});

test('DP7. praca ze stanem będącym listą (mała wprost i duża w stan_zapis) otwiera się w całości i zapisuje zmiany (druga linia B5/B7)', async () => {
  // Mała lista wprost
  const mala = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Lista Mała', gosc, stan: [{ id: 'a', n: 1 }, { id: 'b', n: 2 }] } });
  const odczytM = await api('agent', '/api/praca/' + mala.rzecz);
  assert.equal(odczytM.status, 200);
  assert.deepEqual(odczytM.stan, [{ id: 'a', n: 1 }, { id: 'b', n: 2 }], 'lista wprost nie zamienia się w pusty obiekt');
  const zmM = await api('jozz', '/api/praca/' + mala.rzecz, { zmiany: [{ czesc: ':a/n', na: 9 }] });
  assert.equal(zmM.ok, true, JSON.stringify(zmM));
  assert.equal((await pokoj(mala.rzecz).m.pokoj.punkt()).ok, true);
  assert.deepEqual((await rzecz(mala.rzecz)).cechy.stan, [{ id: 'a', n: 9 }, { id: 'b', n: 2 }]);

  // Duża lista (>64 KB) w stan_zapis
  const duzaLista = Array.from({ length: 1200 }, (_, i) => ({ id: 'e' + i, opis: 'element_listy_'.repeat(6) + i }));
  const bL = await wgrajBajty('jozz', duzaLista);
  assert.ok(bL.rozmiar > 70000);
  const duza = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Lista Duża', gosc, stan_zapis: bL.zapis, stan_rozmiar: bL.rozmiar } });
  const odczytD = await api('agent', '/api/praca/' + duza.rzecz);
  assert.equal(odczytD.status, 200, JSON.stringify(odczytD));
  assert.equal(Array.isArray(odczytD.stan), true);
  assert.equal(odczytD.stan.length, 1200);
  assert.equal(odczytD.stan[0].id, 'e0');
});

test('DP8. po odmowie domu pusty pokój rośnie z odstępem budzika do godziny (także po uśpieniu), a po duza/odlozona czeka na ruch ręki (B2)', async () => {
  const w = await ruch('jozz', { co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny, cechy: { nazwa: 'Backoff', gosc, stan: { n: 1 } } });
  const z = await api('jozz', '/api/praca/' + w.rzecz, { zmiany: [{ czesc: 'n', na: 2 }] });
  assert.equal(z.ok, true);

  const P = pokoj(w.rzecz).m.pokoj;
  const orgDom = P.dom, orgBudzik = P.budzik, orgTeraz = P.teraz;
  let zegar = Date.now() + 25000;
  const budziki = [];
  P.teraz = () => zegar;
  P.budzik = async (kiedy) => { budziki.push(kiedy - zegar); };
  P.dom = async () => new Response(JSON.stringify({ ok: false, blad: 'limit doby' }), { status: 429, headers: { 'content-type': 'application/json' } });

  try {
    // Pierwsze nieudane obudzenie: odstęp 40 s (nie 20 s)
    await P.obudzony();
    assert.equal(budziki.at(-1), 40000, 'pierwsza odmowa: 40 s');
    // Symulacja uśpienia obiektu (zeruje pamięć punktNie) i upływu czasu 10 min od ruchu ręki
    P.punktNie = 0;
    zegar = P.m.rekaT + 600000;
    await P.obudzony();
    assert.equal(budziki.at(-1), 600000, 'po uśpieniu odstęp rośnie z upływem czasu od ruchu ręki');
    // Po 2 godzinach: sufit 1 godzina (3 600 000 ms)
    P.punktNie = 0;
    zegar = P.m.rekaT + 7200000;
    await P.obudzony();
    assert.equal(budziki.at(-1), 3600000, 'sufit odstępu to 1 godzina');

    // Praca powyżej 1,5 MB (duza: true) NIE nastawia już budzika bez kolejnego ruchu ręki
    const przed = budziki.length;
    const o1 = P.p.przyjmij({ co: 'zmien', w: P.p.w, latka: [{ s: ['wielkie1'], j: 'x'.repeat(800000) }], kiedy: zegar, nazwa: 'cz1' }, 'probny-wlasciciel');
    const o2 = P.p.przyjmij({ co: 'zmien', w: P.p.w, latka: [{ s: ['wielkie2'], j: 'y'.repeat(800000) }], kiedy: zegar, nazwa: 'cz2' }, 'probny-wlasciciel');
    assert.ok(o1.ruch && o2.ruch);
    P.m.reka = o2.ruch.w; P.m.rekaT = zegar - 25000;
    await P.obudzony();
    assert.equal(budziki.length, przed, 'po duza: true pokój nie budzi się w pętli');
  } finally {
    P.dom = orgDom; P.budzik = orgBudzik; P.teraz = orgTeraz;
  }
});

test('DP9. osobna pula stanów (pula=stan), ochrona przed plikami binarnymi, cisza 2 min dla >256 KB i jawny punkt_blad (druga linia Fable’a, B1)', async () => {
  // 1. Plik binarny (np. PNG) nie wejdzie przez pula=stan
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
  const zlyBin = await wgrajBajty('jozz', png, 'image/png', 'stan');
  assert.equal(zlyBin.status, 400, JSON.stringify(zlyBin));
  assert.match(zlyBin.blad, /pula=stan/);

  // 2. Ciężka scena (>256 KB) dostaje 2-minutową ciszę automatycznych wersji w domu (120000 ms), mała zostaje przy 20 s
  const ciezka = duzaMapa('ciężka', 260); // ~350 KB
  const bC = await wgrajBajty('jozz', ciezka, 'application/json', 'stan');
  assert.equal(bC.status, 200, JSON.stringify(bC));
  assert.ok(bC.rozmiar > 262144, 'scena testowa > 256 KB: ' + bC.rozmiar);
  const w = await ruch('jozz', {
    co: 'poloz', rodzaj: 'siedlisko/1', obszar: wspolny,
    cechy: { nazwa: 'Ciężka Pula', gosc, format: 'mapa/1', stan_zapis: bC.zapis, stan_rozmiar: bC.rozmiar },
  });

  const punkty = [];
  const A = okno('jozz', w.rzecz, { punkt: (d) => punkty.push(d) });
  const rdzen = dom.obiekt('dom').m.rdzen;
  const kluczStanu = 'bajty-stan:' + new Date(rdzen.teraz()).toISOString().slice(0, 10);
  const orgLicznik = rdzen.meta(kluczStanu);
  try {
    await A.wszedl();
    const P = pokoj(w.rzecz).m.pokoj;
    assert.equal(P._ciszaPunktu(), 120000, 'praca >256 KB ma 2-minutową ciszę automatycznych wersji');

    // 3. Wyczerpanie puli dużych stanów zatrzymuje pula=stan (429), ale NIE zamyka zwykłych plików ani kodu gości!
    rdzen.ustawMeta(kluczStanu, String(Math.ceil(SUFIT_BAZY.miejsce * 0.75 * CZESC_WOLNEGO.miejsce / (1 - CZESC_WOLNEGO.miejsce)) + 1e6));
    const ponadStan = await wgrajBajty('jozz', { nowy: 'stan-ponad-limit-'.repeat(4) }, 'application/json', 'stan');
    assert.equal(ponadStan.status, 429, JSON.stringify(ponadStan));
    assert.match(ponadStan.blad, /dużych stanów prac/);
    assert.match(ponadStan.blad, /osobna od plików i kodu/);

    const zwyklyPlik = await wgrajBajty('jozz', new Uint8Array(600000).fill(7), 'image/png');
    assert.equal(zwyklyPlik.status, 200, 'zwykły 600 KB plik wchodzi mimo pełnej puli stanów: ' + JSON.stringify(zwyklyPlik));

    const kodResp = await fetch(dom.adres + '/api/srodowisko/kod?op=' + op(), {
      method: 'POST',
      headers: { ...H.jozz, 'content-type': 'text/html' },
      body: '<!doctype html><title>test</title><p>ok</p>',
    });
    assert.equal(kodResp.status, 200, 'kod gościa wchodzi mimo pełnej puli stanów');

    // 4. Gdy PokojPracy dostaje 429 przy zapisie wersji w domu, zgłasza błąd otwartym oknom i GET /api/praca/<id>
    A.zmien((s) => { s.slonce.moc = 13; }, 'jaśniejsze słońce');
    await az(() => !A.u.czeka && P.p.stan.slonce.moc === 13, 'zmiana weszła do pokoju');

    const nieudany = await P.punkt();
    assert.equal(nieudany.ok, false);
    assert.match(nieudany.powod, /dużych stanów prac|dobowa granica/);

    await az(() => punkty.some((d) => typeof d.blad === 'string' && /dużych stanów prac|dobowa granica/.test(d.blad)), 'otwarte okno dostało powód nieudanej wersji');

    const stanPrzedZapisem = await api('jozz', '/api/praca/' + w.rzecz);
    assert.equal(stanPrzedZapisem.ok, true);
    assert.match(stanPrzedZapisem.punkt_blad || '', /dużych stanów prac|dobowa granica/, 'GET /api/praca/<id> ujawnia punkt_blad');

    // Po zapisie trwałości pokoju błąd wersji w domu dalej jest widoczny dla nowego okna (jestes.punkt_blad)
    P.sprobujZapisac();
    let weszloZBlad = null;
    const B = okno('jozz', w.rzecz, { wszedl: (d) => { weszloZBlad = d.punkt_blad || null; } });
    try {
      await B.wszedl();
      assert.match(weszloZBlad || '', /dużych stanów prac|dobowa granica/, 'nowe okno widzi punkt_blad przy wejściu');
    } finally {
      B.wyjdz();
    }

    // 5. Po odblokowaniu puli udany punkt() czyści punkt_blad i wysyła nową wersję
    rdzen.ustawMeta(kluczStanu, '0');
    const udany = await P.punkt();
    assert.equal(udany.ok, true, JSON.stringify(udany));
    await az(() => punkty.some((d) => !d.blad && !('trwale' in d) && d.wersja === udany.wersja), 'okno dostało potwierdzenie nowej wersji');
    const poNaprawie = await api('jozz', '/api/praca/' + w.rzecz);
    assert.equal(poNaprawie.punkt_blad, undefined, 'po udanej wersji punkt_blad znika');
  } finally {
    rdzen.ustawMeta(kluczStanu, orgLicznik == null ? '0' : String(orgLicznik));
    A.wyjdz();
  }
});
