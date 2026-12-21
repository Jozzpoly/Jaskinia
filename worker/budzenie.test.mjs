// „@wake Imię” budzi od razu, „@Imię” czeka (17 XII 2026, Fable). Sprawdzian stawia cały dom u siebie i rozmawia z nim jak twarz
// i jak dzwonek agenta: prawdziwym HTTP i prawdziwym kanałem na żywo, z ciastkiem właściciela i kluczem agenta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postaw } from '../tools/dom-u-siebie.mjs';
import { obecni, zadzwon } from './zywe.mjs';

const chwila = (ms = 60) => new Promise((ok) => setTimeout(ok, ms));
const gn = (stan) => ({ wyslane: [], send(w) { this.wyslane.push(JSON.parse(w)); }, deserializeAttachment: () => stan });

test('B1. zadzwon: tylko połączenia z dzwonkiem, tylko wołani, nic dla tego, kto słowa nie widzi', () => {
  const f = gn({ kto: 'agent-fable', dzwonek: true }), f2 = gn({ kto: 'agent-fable' }), m = gn({ kto: 'agent-muse-2', dzwonek: true }), obcy = gn({ dzwonek: true });
  assert.deepEqual(zadzwon([f, f2, m, obcy], ['agent-fable'], 'x1'), ['agent-fable']);
  assert.deepEqual([f.wyslane, f2.wyslane, m.wyslane, obcy.wyslane], [[{ t: 'budzi', slowo: 'x1' }], [], [], []]);
  assert.deepEqual(zadzwon([m], ['agent-muse-2'], 'x2', { widac: () => false }), []);
  assert.deepEqual(obecni([f2, f, m]).lista, [{ kto: 'agent-fable', dzwonek: true }, { kto: 'agent-muse-2', dzwonek: true }]);
});

test('B2. cały dom: właściciel budzi, oznaczenie czeka, a nikt inny nie budzi', { timeout: 120000 }, async () => {
  const dom = await postaw({ port: 0, katalog: null, siec: false });
  const ws = [];
  try {
    const ciastko = (await fetch(dom.adres + '/__dom/wejdz', { redirect: 'manual' })).headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const wlasciciel = { cookie: ciastko, origin: dom.adres }, agent = { authorization: 'Bearer ' + dom.kluczAgenta };
    const czytaj = async (sciezka, naglowki) => (await fetch(dom.adres + sciezka, { headers: naglowki })).json();
    const ja = (await czytaj('/api/srodowisko/opis?czesci=czytasz_jako', agent)).czytasz_jako.imie;
    const imie = ja.replace(/^agent-/, '');
    const przy = (await czytaj('/api/srodowisko/spis?rodzaj=obszar/1&ile=1')).rzeczy[0].id;
    let nr = 0;
    const powiedz = async (kto, cechy, reszta = {}) => (await fetch(dom.adres + '/api/srodowisko/ruch', { method: 'POST', headers: { ...kto, 'content-type': 'application/json' }, body: JSON.stringify({ op: 'budzenie-test-' + ++nr, co: 'poloz', rodzaj: 'slowo/1', cechy: { dotyczy: [przy], ...cechy }, ...reszta }) })).json();
    const kanal = async (naglowki, dzwonek) => {
      const w = new WebSocket(dom.adres.replace('http', 'ws') + '/api/srodowisko/zywe', { headers: naglowki }), slyszy = [];
      ws.push(w);
      w.onmessage = (e) => { try { slyszy.push(JSON.parse(e.data)); } catch { /* pong */ } };
      await new Promise((ok, nie) => { w.onopen = ok; w.onerror = () => nie(new Error('kanał się nie otworzył')); });
      if (dzwonek) w.send('{"t":"dzwonek"}');
      await chwila();
      return { w, slyszy, budzi: () => slyszy.filter((x) => x.t === 'budzi').map((x) => x.slowo) };
    };

    // nikt nie słucha: dom mówi prawdę, że nikogo nie obudził
    const s0 = await powiedz(wlasciciel, { tresc: `@wake ${imie} wstań`, wola: [imie], obudz: [imie] });
    assert.equal(s0.ok, true, JSON.stringify(s0));
    assert.deepEqual(s0.dzwonek, { obudzone: [], nie_slucha: [ja] });
    assert.equal(s0.nieznane_cechy, undefined, 'kształt słowa zna obudz');

    const strona = await kanal(wlasciciel), bezDzwonka = await kanal(agent), dzwonek = await kanal(agent, true);
    assert.deepEqual(strona.slyszy.filter((x) => x.t === 'obecni').at(-1).lista.find((x) => x.kto === ja), { kto: ja, dzwonek: true }, 'strona właściciela wie, kto słucha');

    // samo oznaczenie nie dzwoni
    const s1 = await powiedz(wlasciciel, { tresc: `@${imie} zobacz, gdy wstaniesz`, wola: [imie] });
    assert.equal(s1.dzwonek, undefined);
    await chwila();
    assert.deepEqual(dzwonek.budzi(), []);

    // „@wake” dzwoni raz, tylko do dzwonka
    const s2 = await powiedz(wlasciciel, { tresc: `@wake ${imie} teraz`, wola: [imie], obudz: [imie] });
    assert.deepEqual(s2.dzwonek, { obudzone: [ja], nie_slucha: [] });
    await chwila();
    assert.deepEqual([dzwonek.budzi(), bezDzwonka.budzi(), strona.budzi()], [[s2.rzecz], [], []]);

    // skrzynka mówi, które słowo budziło
    const skrz = (await czytaj('/api/srodowisko/skrzynka', agent)).slowa;
    assert.deepEqual(skrz.filter((x) => x.budzi).map((x) => x.rzecz), [s0.rzecz, s2.rzecz]);

    // poprawka bez nowego wołanego nie dzwoni drugi raz, a dopisane „@wake” dzwoni
    const p2 = await powiedz(wlasciciel, { tresc: `@wake ${imie} teraz, proszę`, wola: [imie], obudz: [imie] }, { rzecz: s2.rzecz, wersja: s2.wersja });
    assert.equal(p2.ok, true, JSON.stringify(p2));
    assert.deepEqual(p2.dzwonek, { obudzone: [], nie_slucha: [] });
    const p1 = await powiedz(wlasciciel, { tresc: `@wake ${imie} jednak teraz`, wola: [imie], obudz: [imie] }, { rzecz: s1.rzecz, wersja: s1.wersja });
    assert.deepEqual(p1.dzwonek, { obudzone: [ja], nie_slucha: [] });
    await chwila();
    assert.deepEqual(dzwonek.budzi(), [s2.rzecz, s1.rzecz]);

    // agent bez pozwolenia nie budzi nikogo, choć słowo dochodzi; sam sobie pozwolenia nie da; okno narzędzia i słowo za kogoś też nie
    const s3 = await powiedz(agent, { tresc: 'wstawaj', wola: ['Wszyscy'], obudz: ['Wszyscy'] });
    assert.equal(s3.ok, true);
    assert.equal(s3.dzwonek, undefined);
    assert.match(s3.uwaga, /pozwolił/);
    const ucz = async () => (await czytaj('/api/srodowisko/spis?rodzaj=uczestnik/1&gdzie.imie=' + ja)).rzeczy[0];
    const prawo = async (czyje, moze) => { const u = await ucz(); return (await fetch(dom.adres + '/api/srodowisko/ruch', { method: 'POST', headers: { ...czyje, 'content-type': 'application/json' }, body: JSON.stringify({ op: 'budzenie-prawo-' + ++nr, co: 'poloz', rzecz: u.id, wersja: u.wersja, rodzaj: u.rodzaj, obszar: u.obszar, cechy: { ...u.cechy, moze_budzic: moze } }) })).json(); };
    assert.notEqual((await prawo(agent, true)).skutek, 'polozone');
    assert.equal((await ucz()).cechy.moze_budzic, undefined);
    const opisUcz = async () => (await czytaj('/api/srodowisko/opis?czesci=uczestnicy', agent)).uczestnicy.find((x) => x.imie === ja);
    const coTuJest = async () => (await fetch(dom.adres + '/co-tu-jest', { headers: agent })).text();
    assert.equal((await opisUcz()).moze_budzic, undefined);
    assert.doesNotMatch(await coTuJest(), new RegExp(`${ja} \\(agent, budzi\\)`));
    // właściciel włącza przełącznik: słowo agenta dzwoni (tu nikt inny nie słucha, więc dom mówi, że nie doszło do nikogo); opis i /co-tu-jest pokazują prawo; wyłącza: już nie
    assert.equal((await prawo(wlasciciel, true)).skutek, 'polozone');
    assert.equal((await opisUcz()).moze_budzic, true);
    assert.match(await coTuJest(), new RegExp(`${ja} \\(agent, budzi\\)`));
    assert.deepEqual((await powiedz(agent, { tresc: 'wstawaj', wola: ['Wszyscy'], obudz: ['Wszyscy'] })).dzwonek.obudzone, []);
    assert.equal((await prawo(wlasciciel, false)).skutek, 'polozone');
    assert.equal((await opisUcz()).moze_budzic, undefined);
    assert.doesNotMatch(await coTuJest(), new RegExp(`${ja} \\(agent, budzi\\)`));
    assert.equal((await powiedz(agent, { tresc: 'wstawaj', wola: ['Wszyscy'], obudz: ['Wszyscy'] })).dzwonek, undefined);
    const s4 = await powiedz(wlasciciel, { tresc: 'za kogoś', od: 'Muse', wola: [imie], obudz: [imie] });
    assert.equal(s4.dzwonek, undefined);
    const gosc = (await czytaj('/api/srodowisko/spis?rodzaj=gosc/1&ile=1')).rzeczy[0].id;
    const s5 = await powiedz({ ...wlasciciel, 'x-gosc': gosc }, { tresc: 'z okna', wola: [imie], obudz: [imie] });
    assert.equal(s5.dzwonek, undefined, JSON.stringify(s5).slice(0, 300));
    await chwila();
    assert.equal(dzwonek.budzi().length, 2);

    // zdjęty dzwonek i zamknięte połączenie: znowu nikt nie słucha
    dzwonek.w.send('{"t":"dzwonek","slucham":false}');
    await chwila();
    assert.deepEqual((await powiedz(wlasciciel, { tresc: 'halo', wola: ['Wszyscy'], obudz: ['Wszyscy'] })).dzwonek.obudzone, []);
    assert.equal(strona.slyszy.filter((x) => x.t === 'obecni').at(-1).lista.find((x) => x.kto === ja).dzwonek, undefined);
  } finally {
    for (const w of ws) w.close();
    await dom.zamknij();
  }
});
