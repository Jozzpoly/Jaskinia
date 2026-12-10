// Atak C: wyjątek frontu (POST bez klucza na trasę rozmowy). Czy przecieka inna ścieżka albo metoda, czy klient podrzuci
// tożsamość w nagłówku, i ile ciała front czyta bez klucza. Konwencja jak w A-token.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADRES, magazyn, miejsceNa, przygotuj, ODBIORCA } from './wspolne.mjs';
import worker from '../index.mjs';
import { CIALO_DRZWI_NAJWYZEJ } from '../drzwi-http.mjs';

// Front z atrapą obiektu Miejsca, która pamięta, co do niej doszło (ścieżka, metoda, nagłówki, długość ciała).
function front(doMiejsca = null) {
  const doszlo = [];
  const env = {
    WLASCICIEL: 'jozz', KLUCZE: JSON.stringify({}),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: async (z) => {
      const wpis = { sciezka: new URL(z.url).pathname, metoda: z.method, naglowki: Object.fromEntries(z.headers), dlugosc: null };
      doszlo.push(wpis);
      if (doMiejsca) return doMiejsca(z, wpis);
      if (z.method !== 'GET' && z.method !== 'HEAD') wpis.dlugosc = (await z.arrayBuffer()).byteLength;
      return new Response('{"ok":true,"z":"atrapa Miejsca"}', { status: 299, headers: { 'content-type': 'application/json' } });
    } }) },
    ASSETS: { fetch: async () => new Response('aktywa', { status: 404 }) },
  };
  return { env, doszlo };
}

test('C1. bez klucza do Miejsca dochodzi tylko POST na dokładną ścieżkę rozmowy (i jej wersje, które URL i tak sprowadza do tej samej ścieżki)', async () => {
  const sprawdz = async (metoda, sciezka) => {
    const { env, doszlo } = front();
    const r = await worker.fetch(new Request(ADRES + sciezka, { method: metoda, headers: { 'content-type': 'application/json' }, body: metoda === 'GET' || metoda === 'HEAD' ? undefined : '{}' }), env);
    return { status: r.status, doszlo: doszlo.map((d) => d.metoda + ' ' + d.sciezka) };
  };
  const dochodzi = [
    ['POST', '/api/srodowisko/jaskinia/rozmowa'],
    ['POST', '/api/srodowisko/jaskinia/rozmowa?x=1&y=/../ruch'],
    ['POST', '/api/srodowisko/jaskinia/x/../rozmowa'],
    ['POST', '/api/srodowisko/jaskinia/%2e/rozmowa'],
    ['POST', '\\api\\srodowisko\\jaskinia\\rozmowa'],
    ['GET', '/api/srodowisko/jaskinia/rozmowa'],
  ];
  for (const [m, p] of dochodzi) {
    const w = await sprawdz(m, p);
    assert.deepEqual(w.doszlo, [m + ' /api/srodowisko/jaskinia/rozmowa'], m + ' ' + p + ' -> ' + JSON.stringify(w));
  }
  const nieDochodzi = [
    ['POST', '/api/srodowisko/jaskinia/rozmowa/'], ['POST', '/api/srodowisko/jaskinia/rozmowa//'], ['POST', '/api/srodowisko/jaskinia/Rozmowa'],
    ['POST', '/api/srodowisko/jaskinia%2Frozmowa'], ['POST', '/api/srodowisko/jaskinia/rozmow%61'], ['POST', '/api/srodowisko/jaskinia/rozmowa%00'],
    ['POST', '/api/srodowisko/jaskinia/rozmowa;x'], ['POST', '/api/srodowisko/jaskinia/rozmowa/..'], ['POST', '/api/srodowisko/jaskinia/rozmowa/../ruch'],
    ['POST', '/api/srodowisko/jaskinia/%2e%2e/ruch'], ['POST', '/api/srodowisko/jaskinia/rozmowa%2f..%2f..%2fruch'], ['POST', '/api/srodowisko/ruch'],
    ['POST', '/api/srodowisko/jaskinia/rozmowa.json'], ['POST', '/API/srodowisko/jaskinia/rozmowa'], ['POST', '//api/srodowisko/jaskinia/rozmowa'],
    ['PUT', '/api/srodowisko/jaskinia/rozmowa'], ['PATCH', '/api/srodowisko/jaskinia/rozmowa'], ['DELETE', '/api/srodowisko/jaskinia/rozmowa'],
    ['HEAD', '/api/srodowisko/jaskinia/rozmowa'], ['OPTIONS', '/api/srodowisko/jaskinia/rozmowa'], ['post', '/api/srodowisko/jaskinia/rozmowa'.replace('rozmowa', 'Rozmowa')],
  ];
  for (const [m, p] of nieDochodzi) {
    const w = await sprawdz(m, p);
    assert.deepEqual(w.doszlo, [], m + ' ' + p + ' -> ' + JSON.stringify(w));
  }
});

test('C2. nagłówki tożsamości od klienta nie przechodzą: x-kto, x-wewnetrzne, x-sesja-pos, x-imiona, x-ip, x-probny-imie są budowane od zera (x-gosc i x-cialo przechodzą, trasa rozmowy ich nie czyta)', async () => {
  const { env, doszlo } = front();
  await worker.fetch(new Request(ADRES + '/api/srodowisko/jaskinia/rozmowa', { method: 'POST', body: '{}', headers: {
    'content-type': 'application/json', 'x-kto': 'jozz', 'x-wewnetrzne': 'tak', 'x-sesja-pos': 'abc', 'x-imiona': 'jozz,fable', 'x-ip': '1.2.3.4', 'x-probny-imie': 'jozz',
    'x-gosc': 'g'.repeat(26), 'x-cialo': 'proba', 'cf-connecting-ip': '9.9.9.9' } }), env);
  assert.equal(doszlo.length, 1);
  const h = doszlo[0].naglowki;
  assert.equal(h['x-kto'], '');
  for (const n of ['x-wewnetrzne', 'x-sesja-pos', 'x-ip', 'x-probny-imie']) assert.equal(h[n], undefined, n);
  assert.notEqual(h['x-imiona'], 'jozz,fable', 'imiona tylko z ustawienia KLUCZE, nie od klienta');
  assert.equal(h['x-gosc'], 'g'.repeat(26));
  // ten sam żądany adres z prawdziwym Miejscem: tożsamości nie ma, jest tylko odmowa tokenu
  const o = miejsceNa(magazyn());
  await przygotuj(o);
  const prawdziwe = { ...env, MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => o.fetch(z) }) } };
  const r = await worker.fetch(new Request(ADRES + '/api/srodowisko/jaskinia/rozmowa', { method: 'POST', body: JSON.stringify({ oidc: 'a.b.c', pliki: [] }), headers: { 'content-type': 'application/json', 'x-kto': 'jozz' } }), prawdziwe);
  assert.equal(r.status, 401);
  assert.match((await r.json()).blad, /token/);
});

// Strumień N MiB, który liczy, ile z niego wyciągnięto.
function strumien(mib) {
  const kawalek = new Uint8Array(1024 * 1024).fill(0x61);
  const s = { wyciagnieto: 0 };
  let i = 0;
  s.body = new ReadableStream({ pull(c) { if (i++ >= mib) { c.close(); return; } s.wyciagnieto += kawalek.byteLength; c.enqueue(kawalek); } });
  return s;
}
const MIB = 48;

test('C3. ZNALEZISKO (poważne): front czyta bez klucza całe ciało POST-a na trasę rozmowy, bez granicy (drzwi mają granicę 32 KB, ruch bez klucza nie czyta nic), i przekazuje je w całości do obiektu Miejsca', async (t) => {
  const pomiar = async (sciezka, doMiejsca = null) => {
    const { env, doszlo } = front(doMiejsca);
    const s = strumien(MIB);
    const r = await worker.fetch(new Request(ADRES + sciezka, { method: 'POST', body: s.body, duplex: 'half', headers: { 'content-type': 'application/json', 'content-length': String(MIB * 1024 * 1024) } }), env);
    return { status: r.status, wyciagnieto: s.wyciagnieto, doMiejsca: doszlo[0] ? doszlo[0].dlugosc : null };
  };
  const ruch = await pomiar('/api/srodowisko/ruch');
  const drzwi = await pomiar('/api/drzwi/zacznij');
  const rozmowa = await pomiar('/api/srodowisko/jaskinia/rozmowa');
  // to samo z prawdziwym Miejscem: obiekt czyta całe ciało (request.text()) i dopiero wtedy mówi „do 1 MB”
  const o = miejsceNa(magazyn());
  await przygotuj(o);
  let wDO = null;
  const zDO = await pomiar('/api/srodowisko/jaskinia/rozmowa', async (z, wpis) => { const kopia = z.clone(); wpis.dlugosc = (await kopia.arrayBuffer()).byteLength; const odp = await o.fetch(z); wDO = odp.status; return odp; });
  t.diagnostic(`zaobserwowano C3 (ciało ${MIB} MiB, content-length ${MIB * 1024 * 1024}): ruch bez klucza -> ${ruch.status}, front wyciągnął ${ruch.wyciagnieto} B; drzwi -> ${drzwi.status}, wyciągnął ${drzwi.wyciagnieto} B (granica ${CIALO_DRZWI_NAJWYZEJ}); rozmowa -> ${rozmowa.status}, wyciągnął ${rozmowa.wyciagnieto} B i przekazał do Miejsca ${rozmowa.doMiejsca} B; z prawdziwym Miejscem: przekazane ${zDO.doMiejsca} B, Miejsce odpowiedziało ${wDO}`);
  assert.ok(rozmowa.wyciagnieto <= 2 * 1024 * 1024 && (rozmowa.doMiejsca ?? 0) <= 1024 * 1024 + 1, 'bezpieczne oczekiwanie: front czyta bez klucza najwyżej ~1 MB (jak drzwi: cialoZGranica) i nie przekazuje reszty');
});
