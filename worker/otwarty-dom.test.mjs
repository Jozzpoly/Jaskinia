// Otwarty dom (6 XII 2026). Jego słowa (rejestr poz. 333–335): Jaskinia ma być dla gości i zwiedzających, większość
// czyta się bez hasła, prywatne można lekko zakryć, a zarządzanie jest dla właściciela i osób, którym da prawa.
// Do tego dnia front Workera odmawiał każdemu bez klucza poza podglądem, więc jawność z danych (`widzi`) nigdy nie
// zadziałała pod jego adresem. Te sprawdziany idą przez drzwi Workera w trybie adresu właściciela (bez PODGLAD)
// i pytają z dwóch stron: gość widzi to, co jawne, i nie widzi ani nie zmienia tego, co nie jest dla niego.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.mjs';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { Rdzen, skrot } from './miejsce.mjs';
import { Srodowisko } from './srodowisko.mjs';
import { ziarna } from './ziarna.mjs';

const ADRES = 'https://jaskinia.przyklad.test';
const KLUCZ_WLASCICIELA = 'klucz-wlasciciela-do-sprawdzianu-otwartego-domu';
const KLUCZ_AGENTA = 'klucz-agenta-do-sprawdzianu-otwartego-domu';

async function dom(dodatkowe = {}) {
  const kv = new Map();
  const ctx = { storage: { sql: sqlZNode(), put: async (k, v) => { kv.set(k, structuredClone(v)); }, get: async (k) => (kv.has(k) ? structuredClone(kv.get(k)) : undefined), delete: async (k) => { kv.delete(k); } } };
  const zmienne = { WLASCICIEL: 'jozz', KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA), 'agent-a': await skrot(KLUCZ_AGENTA) }), ...dodatkowe };
  const obiekt = new Miejsce(ctx, zmienne);
  const env = { ...zmienne, MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => obiekt.fetch(z) }) }, ASSETS: { fetch: async () => new Response('zasób', { status: 200 }) } };
  const we = async (sciezka, { klucz = null, cialo, metoda } = {}) => {
    const o = await worker.fetch(new Request(ADRES + sciezka, {
      method: metoda || (cialo === undefined ? 'GET' : 'POST'),
      headers: { ...(klucz ? { authorization: 'Bearer ' + klucz } : {}), ...(cialo === undefined ? {} : { 'content-type': 'application/json' }) },
      body: cialo === undefined ? undefined : JSON.stringify(cialo),
    }), env);
    const tekst = await o.text();
    let dane = null;
    try { dane = JSON.parse(tekst); } catch { /* strona tekstowa */ }
    return { status: o.status, tekst, dane };
  };
  let n = 0;
  const ruch = (klucz, cialo) => we('/api/srodowisko/ruch', { klucz, cialo: { op: 'otwarty-dom-' + String(++n).padStart(5, '0'), ...cialo } });
  const dobrze = async (klucz, cialo) => { const w = await ruch(klucz, cialo); assert.equal(w.dane && w.dane.ok, true, w.tekst.slice(0, 300)); return w.dane; };
  return { obiekt, we, ruch, dobrze };
}

// Trasy czytające, którymi gość może iść bez klucza. Lista nie musi być pełna: pełnej pilnuje sprawdzian widoczności,
// który wylicza trasy z kodu; tutaj idziemy przez front Workera, czyli tak, jak przyjdzie obcy.
const TRASY = (id) => ['/api/srodowisko/opis', '/api/srodowisko/spis', '/api/srodowisko/spis?rodzaj=projekt', '/api/srodowisko/spis?rodzaj=obszar',
  '/api/srodowisko/ksztalty', '/api/srodowisko/puls', '/rzeczy', '/co-tu-jest', '/rodzaje', '/ustawienia',
  ...id.flatMap((x) => ['/api/srodowisko/rzecz?id=' + x + '&historia=5', '/rzecz/' + x])];

test('OD1. gość bez klucza pod adresem właściciela czyta jako zwiedzający i nie dostaje żadnego klucza', async () => {
  const { we } = await dom();
  const opis = await we('/api/srodowisko/opis');
  assert.equal(opis.status, 200, opis.tekst.slice(0, 200));
  assert.equal(opis.dane.czytasz_jako.rola, 'zwiedzajacy');
  assert.equal(opis.dane.czytasz_jako.imie, null);
  assert.notEqual(opis.dane.miejsce.podglad, true, 'to nie jest podgląd');
  for (const pole of ['klucz_probny', 'klucz_probny_wlasciciela']) assert.ok(opis.dane[pole] == null, `gość nie dostaje pola ${pole}`);
  for (const sciezka of ['/co-tu-jest', '/rzeczy', '/rodzaje', '/umowa-okna']) {
    const o = await we(sciezka);
    assert.equal(o.status, 200, sciezka);
    for (const sekret of [KLUCZ_WLASCICIELA, KLUCZ_AGENTA]) assert.equal(o.tekst.includes(sekret), false, sciezka + ' niesie klucz');
  }
});

test('OD2. jawne tak, zakryte nie: gość widzi obszar główny, a nie widzi obszaru dla uczestników ani dla właściciela', async () => {
  const { we, dobrze } = await dom();
  const prywatne = (await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Obszar-ZAKRYTY-PRYWATNY', widzi: 'wlasciciel', ile_wolno: 'nic' } })).rzecz;
  const dlaSwoich = (await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Obszar-ZAKRYTY-DLA-SWOICH', widzi: 'uczestnicy', ile_wolno: 'proponowac' } })).rzecz;
  const jawny = (await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'ZNAK-JAWNY-7f3' } })).rzecz;
  const tajny = (await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'projekt/1', obszar: prywatne, cechy: { nazwa: 'ZNAK-PRYWATNY-9a1' } })).rzecz;
  const swoich = (await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'projekt/1', obszar: dlaSwoich, cechy: { nazwa: 'ZNAK-UCZESTNICY-4c2' } })).rzecz;
  const wszystko = async (klucz) => (await Promise.all(TRASY([jawny, tajny, swoich, prywatne, dlaSwoich]).map((s) => we(s, { klucz })))).map((o) => o.tekst).join('\n');

  const gosc = await wszystko(null);
  assert.ok(gosc.includes('ZNAK-JAWNY-7f3'), 'gość widzi rzecz z obszaru głównego');
  for (const slad of ['ZNAK-PRYWATNY-9a1', 'ZNAK-UCZESTNICY-4c2', 'Obszar-ZAKRYTY-PRYWATNY', 'Obszar-ZAKRYTY-DLA-SWOICH', tajny, swoich, prywatne, dlaSwoich]) {
    assert.equal(gosc.includes(slad), false, 'gość widzi ślad zakrytego: ' + slad);
  }
  // zakryta rzecz brzmi dla gościa tak samo jak rzecz, której nie ma
  const nieMa = await we('/api/srodowisko/rzecz?id=' + 'z'.repeat(26));
  const zakryta = await we('/api/srodowisko/rzecz?id=' + tajny);
  assert.deepEqual([zakryta.status, zakryta.dane], [nieMa.status, nieMa.dane]);
  // kontrola z drugiej strony: uczestnik z kluczem widzi obszar dla swoich, właściciel wszystko
  const agent = await wszystko(KLUCZ_AGENTA);
  assert.ok(agent.includes('ZNAK-UCZESTNICY-4c2') && agent.includes('ZNAK-JAWNY-7f3'), 'uczestnik widzi jawne i to, co dla uczestników');
  assert.equal(agent.includes('ZNAK-PRYWATNY-9a1'), false, 'uczestnik nie widzi obszaru tylko dla właściciela');
  const wlasciciel = await wszystko(KLUCZ_WLASCICIELA);
  for (const znak of ['ZNAK-JAWNY-7f3', 'ZNAK-PRYWATNY-9a1', 'ZNAK-UCZESTNICY-4c2']) assert.ok(wlasciciel.includes(znak), 'właściciel: ' + znak);
});

test('OD3. gość niczego nie zmienia: ruch bez klucza dostaje odmowę i nic po nim nie zostaje', async () => {
  const { we, ruch, obiekt } = await dom();
  await we('/api/srodowisko/opis');
  const przed = obiekt.srod.ostatniNr();
  for (const cialo of [{ co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'wpis gościa' } }, { co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'obszar gościa', widzi: 'wszyscy' } }]) {
    const w = await ruch(null, cialo);
    assert.equal(w.status, 401, w.tekst.slice(0, 200));
  }
  for (const [sciezka, metoda] of [['/api/srodowisko/ruch', 'PUT'], ['/api/srodowisko/ruch', 'DELETE'], ['/api/srodowisko/kod?op=otwarty-dom-kod-1', 'POST'], ['/api/srodowisko/bajty?op=otwarty-dom-baj-1', 'POST']]) {
    assert.equal((await we(sciezka, { metoda, cialo: {} })).status, 401, metoda + ' ' + sciezka);
  }
  assert.equal(obiekt.srod.ostatniNr(), przed, 'żaden akt nie powstał');
});

test('OD4. klucze urządzeń właściciela zostają zakryte: obszaru Drzwi i poświadczeń gość nie widzi nawet z nazwy', async () => {
  const { we, obiekt } = await dom();
  const opis = (await we('/api/srodowisko/opis')).dane;
  assert.equal(opis.obszary.some((o) => o.nazwa === 'Drzwi'), false, 'gość nie widzi obszaru Drzwi na liście obszarów');
  assert.ok(opis.obszary.some((o) => o.glowny), 'ale obszar główny widzi');
  const drzwi = obiekt.rdzen.meta('obszar_drzwi');
  assert.ok(drzwi, 'kontrola: obszar Drzwi jest zasiany');
  assert.equal((await we('/api/srodowisko/rzecz?id=' + drzwi)).status, 404);
  assert.equal((await we('/api/srodowisko/spis?rodzaj=poswiadczenie')).dane.razem, 0);
  assert.equal((await we('/api/srodowisko/spis?rodzaj=obszar')).tekst.includes(drzwi), false);
  // kontrola: właściciel go widzi
  assert.equal((await we('/api/srodowisko/rzecz?id=' + drzwi, { klucz: KLUCZ_WLASCICIELA })).status, 200);
});

test('OD5. zasiew otwiera dom, którego nikt nie ruszał, a ustawienie zmienione ręką właściciela zostawia jako propozycję', async () => {
  const stare = (z) => (z.meta === 'obszar_glowny' ? { ...z, cechy: { ...z.cechy, widzi: 'uczestnicy' } } : z);
  const swiat = async () => {
    let t = Date.UTC(2026, 11, 6, 15, 0, 0);
    const r = new Rdzen(sqlZNode(), { wlasciciel: 'jozz', teraz: () => (t += 1000) });
    const s = new Srodowisko(r);
    await s.zasiej(ziarna({ wlasciciel: 'jozz' }).map(stare));
    assert.equal(s.ustawienie(null, 'widzi').wartosc, 'uczestnicy', 'kontrola: dom zasiany po staremu jest zamknięty');
    return { r, s };
  };
  // a) dom, którego nikt nie ruszał: nowy zasiew sam go otwiera
  const a = await swiat();
  await a.s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  assert.equal(a.s.ustawienie(null, 'widzi').wartosc, 'wszyscy', 'nietknięty obszar główny idzie za nową domyślną jawnością');
  assert.equal(a.s.ustawienie(a.r.meta('obszar_drzwi'), 'widzi').wartosc, 'wlasciciel', 'Drzwi zostają zakryte');
  // b) właściciel zmienił coś w obszarze głównym ręką: jego wersja wygrywa, nowa domyślna czeka jako propozycja
  const b = await swiat();
  const g = b.s.rzecz(b.r.meta('obszar_glowny'));
  const w = await b.s.ruch('jozz', { op: 'od5-reka-wlasciciela', co: 'poloz', rzecz: g.id, wersja: g.wersja, rodzaj: g.rodzaj, cechy: { ...g.cechy, ile_wolno: 'porzadkowac' } });
  assert.equal(w.ok, true, JSON.stringify(w));
  const propozycjiPrzed = b.s.ile({ rodzaj: 'propozycja/1' });
  await b.s.zasiej(ziarna({ wlasciciel: 'jozz' }));
  assert.equal(b.s.ustawienie(null, 'widzi').wartosc, 'uczestnicy', 'ustawienia zmienionego ręką zasiew nie nadpisuje');
  assert.equal(b.s.ustawienie(null, 'ile_wolno').wartosc, 'porzadkowac');
  assert.ok(b.s.ile({ rodzaj: 'propozycja/1' }) > propozycjiPrzed, 'nowa domyślna czeka na niego jako propozycja');
});

test('OD6. ręka właściciela: zakrycie i odsłonięcie obszaru to jego zwykły ruch, a agent niczego nie odsłoni', async () => {
  const { we, ruch, dobrze, obiekt } = await dom();
  await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'ZNAK-JAWNY-7f3' } });
  const widziGosc = async () => (await we('/api/srodowisko/spis?rodzaj=projekt')).tekst.includes('ZNAK-JAWNY-7f3');
  assert.equal(await widziGosc(), true, 'kontrola: na start gość widzi');
  const glowny = () => obiekt.srod.rzecz(obiekt.rdzen.meta('obszar_glowny'));
  // zakrycie: zwykły ruch właściciela
  let g = glowny();
  await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rzecz: g.id, wersja: g.wersja, rodzaj: g.rodzaj, cechy: { ...g.cechy, widzi: 'uczestnicy' } });
  assert.equal(await widziGosc(), false, 'po zakryciu gość nie widzi');
  // agent nie odsłoni niczego: ustawienia obszarów zmienia tylko właściciel
  g = glowny();
  for (const dodatek of [{}, { publikuj: true }]) {
    const agent = await ruch(KLUCZ_AGENTA, { co: 'poloz', rzecz: g.id, wersja: g.wersja, rodzaj: g.rodzaj, cechy: { ...g.cechy, widzi: 'wszyscy' }, ...dodatek });
    assert.notEqual(agent.dane && agent.dane.skutek, 'polozone', agent.tekst.slice(0, 200));
    assert.equal(await widziGosc(), false, 'ruch agenta niczego nie odsłonił');
  }
  assert.equal(glowny().cechy.widzi, 'uczestnicy', 'ustawienie obszaru zostało takie, jak zostawił je właściciel');
  // odsłonięcie: zwykły ruch właściciela, jego ręka jest tu gestem
  g = glowny();
  await dobrze(KLUCZ_WLASCICIELA, { co: 'poloz', rzecz: g.id, wersja: g.wersja, rodzaj: g.rodzaj, cechy: { ...g.cechy, widzi: 'wszyscy' } });
  assert.equal(await widziGosc(), true, 'po ruchu właściciela gość znów widzi');
});
