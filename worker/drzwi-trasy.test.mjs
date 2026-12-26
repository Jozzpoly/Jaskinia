// Drzwi właściciela PRZEZ DRZWI: cała droga pod adresem, nie w samej funkcji (17 XI 2026).
// Po co osobny plik: 17 XI jedna mechaniczna zmiana nazwy w trasie wywracała `/api/srodowisko/wersja` na KAŻDYM
// żądaniu, a `node --check` i 339 sprawdzianów były zielone, bo żaden nie szedł przez te drzwi. Odtąd każdy
// mechanizm, który ma adres, ma sprawdzian idący tym adresem.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import worker from './index.mjs';
import { sqlZNode } from './sql-node.mjs';
import { skrot } from './miejsce.mjs';
import { b64uZ, b64uDo, CIASTKO, zrobSesje, czytajSesje, nazwaStronyZAdresu, WYZWANIE_WAZNE_MS, cbor } from './drzwi.mjs';
import { WYZWAN_NA_MINUTE, CIALO_DRZWI_NAJWYZEJ } from './drzwi-http.mjs';
import { Z_DRZWI } from './srodowisko.mjs';

const SEKRET = 'sekret-sesji-do-sprawdzianu-32-znaki';
const KLUCZ_WLASCICIELA = 'klucz-wlasciciela-do-sprawdzianu';
const ADRES = 'https://jaskinia.przyklad.test';
const NAZWA = nazwaStronyZAdresu(ADRES);
const T = new TextEncoder();
const skrot256 = async (u8) => new Uint8Array(await crypto.subtle.digest('SHA-256', u8));

// --- udawany telefon (ten sam co w drzwi.test.mjs, tu potrzebny po raz drugi) ----------------------------------
const surowyNaDer = (sur) => {
  const ci = (v) => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; const z = v.slice(i); return z[0] & 0x80 ? new Uint8Array([0, ...z]) : z; };
  const r = ci(sur.slice(0, 32)), s = ci(sur.slice(32));
  const t = new Uint8Array([0x02, r.length, ...r, 0x02, s.length, ...s]);
  return new Uint8Array([0x30, t.length, ...t]);
};
async function telefon(nazwaStrony = NAZWA, { dlugoscId = 16 } = {}) {
  const para = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const sur = new Uint8Array(await crypto.subtle.exportKey('raw', para.publicKey));
  const bs = (v) => new Uint8Array([0x58, v.length, ...v]);
  const cose = new Uint8Array([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, ...bs(sur.slice(1, 33)), 0x22, ...bs(sur.slice(33, 65))]);
  const idP = crypto.getRandomValues(new Uint8Array(dlugoscId));
  const skrotNazwy = await skrot256(T.encode(nazwaStrony));
  const cd = (typ, w, origin = ADRES, crossOrigin = false) => T.encode(JSON.stringify({ type: typ, challenge: w, origin, crossOrigin }));
  const ad = ({ licznik = 0, zPoswiadczeniem = false } = {}) => {
    const dl = zPoswiadczeniem ? 16 + 2 + idP.length + cose.length : 0;
    const u = new Uint8Array(37 + dl);
    u.set(skrotNazwy, 0); u[32] = zPoswiadczeniem ? 0x45 : 0x05;
    new DataView(u.buffer).setUint32(33, licznik);
    if (zPoswiadczeniem) { new DataView(u.buffer).setUint16(53, idP.length); u.set(idP, 55); u.set(cose, 55 + idP.length); }
    return u;
  };
  return {
    id: b64uZ(idP),
    kluczPubliczny: b64uZ(sur),
    zaloz: (w) => ({ clientDataJSON: b64uZ(cd('webauthn.create', w)), authenticatorData: b64uZ(ad({ zPoswiadczeniem: true })) }),
    async wejdz(w, { licznik = 0, origin = ADRES, crossOrigin = false } = {}) {
      const clientDataJSON = cd('webauthn.get', w, origin, crossOrigin);
      const a = ad({ licznik });
      const doP = new Uint8Array(a.length + 32); doP.set(a); doP.set(await skrot256(clientDataJSON), a.length);
      const p = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, para.privateKey, doP));
      return { clientDataJSON: b64uZ(clientDataJSON), authenticatorData: b64uZ(a), podpis: b64uZ(surowyNaDer(p)) };
    },
  };
}

// --- Miejsce z pamięcią klucz-wartość ---------------------------------------------------------------------------
// `poprzednie` = to samo Miejsce po uśpieniu: nowa instancja (konstruktor od nowa, pamięć obiektu pusta) na TEJ SAMEJ
// trwałej pamięci. Tak wygląda obudzenie obiektu Cloudflare po ok. 10 s ciszy. Wartości są kopiowane przy zapisie
// i odczycie, jak w prawdziwej pamięci obiektu, żeby sprawdzian nie przeszedł dzięki wspólnej referencji.
function miejsce(dodatkowe = {}, poprzednie = null) {
  const kv = poprzednie ? poprzednie.kv : new Map();
  const ctx = poprzednie ? poprzednie.ctx : {
    storage: {
      sql: sqlZNode(),
      put: async (k, v) => { kv.set(k, structuredClone(v)); },
      get: async (k) => (kv.has(k) ? structuredClone(kv.get(k)) : undefined),
      delete: async (k) => { kv.delete(k); },
    },
  };
  return { obiekt: new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET, ...dodatkowe }), kv, ctx };
}
const zad = (sciezka, { kto = '', cialo, metoda = 'POST', naglowki = {} } = {}) =>
  new Request(ADRES + sciezka, { method: metoda, headers: { 'x-kto': kto, 'x-origin': ADRES, 'x-imiona': 'agent-probny', 'content-type': 'application/json', ...naglowki }, body: cialo === undefined ? undefined : JSON.stringify(cialo) });
const dane = async (o) => o.json();

test('DT1. cała droga pod adresem: właściciel zakłada poświadczenie kluczem, potem wchodzi nim bez klucza', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();

  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.equal(z1.ok, true, JSON.stringify(z1));
  assert.equal(z1.nazwa_strony, NAZWA, 'nazwa strony to dokładny host, nie domena nadrzędna');
  assert.deepEqual(z1.juz_znane, []);

  const zap = await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, nazwa: 'telefon', ...t.zaloz(z1.wyzwanie) } })));
  assert.equal(zap.ok, true, JSON.stringify(zap));
  assert.equal(zap.poswiadczenie, t.id);

  // poświadczenie jest rzeczą w Miejscu, w obszarze Drzwi, i widzi je tylko właściciel
  const rz = obiekt.srod.rzecz(zap.rzecz);
  assert.equal(rz.rodzaj, 'poswiadczenie/1');
  assert.equal(rz.cechy.nazwa, 'telefon');
  assert.equal(rz.obszar, obiekt.rdzen.meta('obszar_drzwi'));
  assert.equal(obiekt.srod.dla('agent-probny').rzecz(zap.rzecz), null, 'uczestnik nie widzi, czym właściciel wchodzi');
  assert.ok(!JSON.stringify(rz.cechy).includes('PRIVATE'), 'leży tu tylko klucz publiczny');
  assert.equal(b64uDo(rz.cechy.klucz_publiczny)[0], 4, 'klucz publiczny jako surowy punkt');

  // wejście: BEZ klucza w nagłówku, tylko podpisem telefonu
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  // Drzwi NIE mówią pukającemu, czym można wejść: poświadczenia są odnajdywalne, a lista identyfikatorów
  // mowiła każdemu obcemu, ile urządzeń ma właściciel (atak Fable na te drzwi, 18 XI 2026).
  assert.equal(z2.poswiadczenia, undefined, 'lista poświadczeń nie wychodzi z drzwi');
  assert.equal(z2.juz_znane, undefined, 'przy wejściu nie wychodzi też pod inną nazwą');
  assert.ok(!JSON.stringify(z2).includes(t.id), 'ani nigdzie indziej w odpowiedzi');
  const odp = await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z2.wyzwanie, { licznik: 1 })) } }));
  const we = await dane(odp);
  assert.equal(we.ok, true, JSON.stringify(we));
  assert.equal(we.imie, 'jozz');
  const ciastko = odp.headers.get('set-cookie');
  assert.match(ciastko, new RegExp(`^${CIASTKO}=`));
  for (const musi of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(ciastko.includes(musi), `brak ${musi}`);
  assert.equal(obiekt.srod.rzecz(zap.rzecz).cechy.licznik, 1, 'ślad wejścia: licznik urósł w danych');
});

test('DT2. wyzwanie zużywa się raz, a cudzy krok nim nie wejdzie', async () => {
  const { obiekt, kv } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } }));

  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const cialo = { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z2.wyzwanie, { licznik: 1 })) };
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo })))).ok, true);
  const drugi = await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo })));
  assert.equal(drugi.ok, false, 'ten sam podpis drugi raz nie wchodzi');
  // Tu odmawia już licznik (urósł do 1 przy pierwszym wejściu). Ścieżkę bez licznika, jak w passkey Apple,
  // gdzie broni WYŁĄCZNIE jednorazowość wyzwania, sprawdza DT11.
  assert.match(drugi.blad, /już go użyto|przeterminowa|licznik authenticatora nie urósł/);
  assert.deepEqual([...kv.keys()], ['drzwi:zuzyte-wyzwania'], 'w trwałej pamięci drzwi leży tylko lista użytych wyzwań');
  assert.equal(kv.get('drzwi:zuzyte-wyzwania').length, 2, 'dwa udane otwarcia (założenie i wejście) i nic więcej');

  // wyzwanie wydane do zakładania nie otwiera wejścia
  const z3 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const nie = await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z3.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z3.wyzwanie, { licznik: 2 })) } })));
  assert.equal(nie.ok, false);
  assert.match(nie.blad, /wydane do kroku zaloz/);
});

test('DT3. nowego poświadczenia nie założy nikt oprócz wpuszczonego właściciela', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();
  for (const kto of ['', 'agent-probny']) {
    const o = await obiekt.fetch(zad('/api/drzwi/zacznij', { kto, cialo: { cel: 'zaloz' } }));
    assert.equal(o.status, 403, `${kto || 'bez klucza'} nie dostaje nawet wyzwania do zakładania`);
    assert.equal((await dane(o)).ok, false);
  }
  // Wyzwanie do wejścia dostaje każdy, także tam, gdzie nie ma jeszcze żadnego poświadczenia. Do 19 XI drzwi
  // odpowiadały wtedy 404 i mówiły obcemu, czy właściciel ma jakiekolwiek urządzenie (niezależny atak, P1b), a w
  // odpowiedzi stało imię właściciela (P1c). Wydanie nie czyta bazy, więc nie ma tu czego oszczędzać.
  const puste = await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } }));
  assert.equal(puste.status, 200);
  const pusteD = await dane(puste);
  assert.equal(pusteD.imie, undefined, 'obcy nie dostaje imienia właściciela');
  const z0 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.equal(z0.imie, 'jozz', 'imię dostaje właściciel przy zakładaniu, bo przeglądarka nazywa nim użytkownika');
  await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z0.wyzwanie, ...t.zaloz(z0.wyzwanie) } }));
  const we = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  assert.equal(we.ok, true);
  assert.deepEqual(Object.keys(we).sort(), Object.keys(pusteD).sort(), 'z poświadczeniem i bez niego odpowiedź ma ten sam kształt');
  // i samo zapisanie też jest zamknięte, nawet z poprawnym wyzwaniem wziętym przez właściciela
  const zw = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const proba = await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'agent-probny', cialo: { wyzwanie: zw.wyzwanie, ...t.zaloz(zw.wyzwanie) } }));
  assert.equal(proba.status, 403);
  assert.equal((await dane(proba)).ok, false);
});

test('DT4. bez ustawienia SEKRET_SESJI Miejsce losuje własny sekret i trzyma go u siebie; bez pamięci obiektu drzwi mówią wprost, czego brakuje', async () => {
  // Od 8 XII 2026 drzwi pod adresem właściciela nie czekają na sekret w ustawieniach Cloudflare (tam nikt go nie wpisze).
  const { obiekt, kv, ctx } = miejsce({ SEKRET_SESJI: undefined });
  const o = await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } }));
  const d = await dane(o);
  assert.equal(o.status, 200, JSON.stringify(d));
  const sekret = kv.get('drzwi:sekret-sesji');
  assert.equal(typeof sekret, 'string');
  assert.ok(sekret.length >= 32, 'sekret ma 256 bitów');
  assert.ok(!JSON.stringify(d).includes(sekret), 'odpowiedź nie niesie sekretu');
  const stan = await dane(await obiekt.fetch(zad('/api/drzwi/stan', { metoda: 'GET' })));
  assert.equal(stan.sekret_sesji_ustawiony, true, 'kod mówi tylko, CZY sekret jest (zasada 12)');
  assert.equal(stan.wejscie_dotknieciem, true);
  assert.equal(stan.poswiadczen, undefined, 'obcy nie dostaje liczby urządzeń właściciela (od 19 XI, znalezisko 4)');
  const stanW = await dane(await obiekt.fetch(zad('/api/drzwi/stan', { metoda: 'GET', kto: 'jozz' })));
  assert.equal(stanW.poswiadczen, 0, 'właściciel dostaje');
  assert.ok(!JSON.stringify(stan).includes(sekret) && !JSON.stringify(stanW).includes(sekret), 'i nigdzie nie podaje jego wartości');
  // ten sam sekret po uśpieniu obiektu (nowa instancja na tej samej pamięci): wyzwanie sprzed snu dalej się zgadza
  const t2 = await telefon();
  const poSnie = miejsce({ SEKRET_SESJI: undefined }, { kv, ctx }).obiekt;
  const zap = await dane(await poSnie.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: d.wyzwanie, nazwa: 'telefon', ...t2.zaloz(d.wyzwanie) } })));
  assert.equal(zap.ok, true, JSON.stringify(zap));
  assert.equal(kv.get('drzwi:sekret-sesji'), sekret, 'sekret losuje się raz');
  // spis rzeczy nie niesie sekretu: leży w pamięci klucz-wartość, nie w rzeczach, więc nie wyjeżdża w wywozie
  assert.ok(!JSON.stringify(poSnie.srod.wszystkie({ odlozone: 'razem' })).includes(sekret), 'sekretu nie ma w żadnej rzeczy');

  // bez pamięci obiektu (Miejsce bez get/put) nie ma gdzie trzymać sekretu: drzwi mówią to wprost i nic nie udają
  const bezPamieci = new Miejsce({ storage: { sql: sqlZNode() } }, { WLASCICIEL: 'jozz' });
  const o2 = await bezPamieci.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } }));
  assert.equal(o2.status, 503);
  assert.match((await dane(o2)).blad, /SEKRET_SESJI/);
  assert.equal((await dane(await bezPamieci.fetch(zad('/api/drzwi/stan', { metoda: 'GET' })))).wejscie_dotknieciem, false, 'bez sekretu nie ma czym wpuszczać');
});
test('DT5. nieznane poświadczenie brzmi tak samo jak odłożone: drzwi nie mówią, czym właściciel wchodził', async () => {
  const { obiekt } = miejsce();
  const t = await telefon(), inny = await telefon(), zostaje = await telefon();
  const zaloz = async (tel) => {
    const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
    return dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z.wyzwanie, ...tel.zaloz(z.wyzwanie) } })));
  };
  const zap = await zaloz(t);
  // drugie urządzenie zostaje w Miejscu, żeby drzwi dalej miały czym wpuszczać: inaczej obie próby odbiłyby się
  // już na wyzwaniu i nie powiedziałyby nic o tym, co nas tu interesuje
  await zaloz(zostaje);
  const rz = obiekt.srod.rzecz(zap.rzecz);
  await obiekt.srod.ruch('jozz', { op: 'drzwi-test-odloz-1', co: 'odloz', rzecz: rz.id, wersja: rz.wersja, powod: 'telefon zgubiony' });

  const sprobuj = async (id, tel) => {
    const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
    const o = await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z.wyzwanie, poswiadczenie: id, ...(await tel.wejdz(z.wyzwanie, { licznik: 3 })) } }));
    return [o.status, (await dane(o)).blad];
  };
  const odlozone = await sprobuj(t.id, t);
  const nieznane = await sprobuj(inny.id, inny);
  assert.deepEqual(odlozone, nieznane, 'odłożone i nieznane brzmią co do znaku tak samo');
  assert.equal(odlozone[0], 401);
  // Lista poświadczeń nie wychodzi wcale, więc nie ma też czego z niej wykreślać; za to właściciel, który JUŻ
  // jest wpuszczony, dostaje przy zakładaniu listę tego, czego nie zakładać drugi raz. Od 8 XII wieczorem (P7) są w niej
  // tylko żywe: odłożony telefon zakłada sobie NOWE poświadczenie, bo odłożenia nie da się już cofnąć ręką.
  const zz = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.ok(Array.isArray(zz.juz_znane) && zz.juz_znane.includes(zostaje.id), 'drugie urządzenie jest wśród znanych');
  assert.ok(!zz.juz_znane.includes(t.id), 'odłożone nie: telefon ma móc wrócić nowym poświadczeniem');
  assert.ok(!zz.juz_znane.includes(inny.id), 'a nieznane nie');
  // ten sam identyfikator dalej nie wraca (z pokoleniem 0 wskrzesiłby ciastka sprzed odłożenia), nowy wraca i otwiera
  assert.equal((await zaloz(t)).ok, false, 'ten sam identyfikator: już zapisane');
  const nowy = await telefon();
  assert.equal((await zaloz(nowy)).ok, true, 'nowe poświadczenie tego samego telefonu');
  const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  assert.equal((await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z.wyzwanie, poswiadczenie: nowy.id, ...(await nowy.wejdz(z.wyzwanie, { licznik: 1 })) } }))).status, 200);
});

test('DT6. front Workera: do drzwi wolno przyjść bez niczego, a ciastko sesji jest tożsamością właściciela', async () => {
  let doObiektu = null;
  const env = {
    PODGLAD: 'nie', WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET,
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: async (z) => { doObiektu = z; return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }); } }) },
  };
  const we = (sciezka, naglowki = {}, metoda = 'POST') => worker.fetch(new Request(ADRES + sciezka, { method: metoda, headers: naglowki, body: metoda === 'GET' ? undefined : '{}' }), env);

  // bez niczego: zwykły ruch odmawia, a drzwi przepuszczają
  assert.equal((await we('/api/srodowisko/ruch')).status, 401);
  const d = await we('/api/drzwi/zacznij');
  assert.equal(d.status, 200, 'drzwi dostają szansę się odezwać');
  assert.equal(doObiektu.headers.get('x-kto'), '', 'i Miejsce wie, że nikt się jeszcze nie przedstawił');
  assert.equal(doObiektu.headers.get('x-origin'), ADRES, 'oraz pod jakim adresem stoi, bo od tego zależy nazwa strony');

  // z ciastkiem sesji: właściciel bez nagłówka Authorization, ale TYLKO ze strony tego Miejsca
  const zeton = await zrobSesje(SEKRET, 'jozz', { poswiadczenie: 'pos-telefon' });
  const zCiastkiem = await we('/api/srodowisko/ruch', { cookie: `cos=1; ${CIASTKO}=${zeton}`, origin: ADRES });
  assert.equal(zCiastkiem.status, 200, 'ruch bez klucza, a z sesją, przechodzi');
  assert.equal(doObiektu.headers.get('x-kto'), 'jozz');
  assert.equal(doObiektu.headers.get('cookie'), null, 'nagłówki do Miejsca budujemy od zera: ciastko nie leci dalej');
  assert.equal(doObiektu.headers.get('x-sesja-pos'), 'pos-telefon', 'Miejsce dostaje poświadczenie, żeby sprawdzić, czy jeszcze żyje');

  // SĄSIEDNI PODGLĄD TO DLA PRZEGLĄDARKI TEN SAM SITE (workers.dev jest na publicznej liście sufiksów), więc
  // SameSite=Strict go nie rozdziela i ciastko leci. Tożsamość z ciastka liczy się tylko z adresu tego Miejsca.
  const SASIAD = 'https://jakas-galaz-jaskinia.jozzpoly.workers.dev';
  const zSasiada = await we('/api/srodowisko/ruch', { cookie: `${CIASTKO}=${zeton}`, origin: SASIAD });
  assert.equal(zSasiada.status, 403, 'ruch z sąsiedniego adresu z ciastkiem właściciela nie przechodzi');
  const zSasiadaStare = await we('/api/miejsce/wywoz', { cookie: `${CIASTKO}=${zeton}`, origin: SASIAD }, 'GET');
  assert.equal(zSasiadaStare.status, 403, 'także starymi drzwiami /api/miejsce');

  // podrobione i cudze ciastko nie jest tożsamością, a czytanie leci dalej jak bez klucza
  for (const z of [`${CIASTKO}=${zeton}x`, `${CIASTKO}=` + (await zrobSesje(SEKRET, 'agent-probny'))]) {
    const o = await we('/api/srodowisko/spis', { cookie: z }, 'GET');
    assert.equal(o.status, 200, 'podrobione albo cudze ciastko czyta jak każdy bez klucza: jako zwiedzający (od 6 XII czytanie jest otwarte)');
  }
  const zly = await we('/api/drzwi/wejdz', { cookie: `${CIASTKO}=nie.jest.zetonem` });
  assert.equal(zly.status, 200, 'stare ciastko w przeglądarce nie zamyka drogi do drzwi');
  assert.equal(doObiektu.headers.get('x-kto'), '');
});

test('DT7. wyjście zabiera ciastko', async () => {
  const { obiekt } = miejsce();
  const o = await obiekt.fetch(zad('/api/drzwi/wyjdz', { kto: 'jozz', cialo: {} }));
  assert.equal((await dane(o)).skutek, 'wyszedl');
  assert.match(o.headers.get('set-cookie'), /Max-Age=0/);
});

test('DT8. jawny sekret podglądu nie staje się sekretem prawdziwego Miejsca przez skopiowanie linii', async () => {
  // Na podglądzie sekret sesji stoi jawnie w wrangler.jsonc, jak wszystkie klucze podglądu. Gdyby ta sama
  // wartość zadziałała w prawdziwym Miejscu, kto ją przeczytał w repo, podpisałby sobie sesję właściciela.
  // Od 8 XII prawdziwe Miejsce bez prawdziwego ustawienia bierze WŁASNY sekret z pamięci, więc jawny dalej nic nie otwiera.
  const jawny = 'podglad-sekret-sesji-jawny-nie-dla-wlasciciela';
  const naPodgladzie = miejsce({ SEKRET_SESJI: jawny, PODGLAD: 'tak' }).obiekt;
  assert.equal((await dane(await naPodgladzie.fetch(zad('/api/drzwi/stan', { metoda: 'GET' })))).sekret_sesji_ustawiony, true);

  const { obiekt: prawdziwe, kv } = miejsce({ SEKRET_SESJI: jawny, PODGLAD: 'nie' });
  const o = await prawdziwe.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } }));
  assert.equal(o.status, 200);
  assert.notEqual(kv.get('drzwi:sekret-sesji'), jawny, 'poza podglądem wartość z przedrostkiem podglad- nie jest sekretem: Miejsce wylosowało własny');

  // sesja podpisana jawnym sekretem nie jest tożsamością w prawdziwym Miejscu: ani w Workerze, ani w samym obiekcie
  const { ktoTo } = await import('./klucze.mjs');
  const env = { KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }), WLASCICIEL: 'jozz', SEKRET_SESJI: jawny };
  const zeton = await zrobSesje(jawny, 'jozz', { poswiadczenie: 'pos-telefon' });
  const zCiastkiem = new Request(ADRES, { headers: { cookie: `${CIASTKO}=${zeton}`, origin: ADRES } });
  assert.equal((await ktoTo(zCiastkiem, { ...env, PODGLAD: 'tak' })).kto, 'jozz', 'na podglądzie wchodzi');
  assert.equal((await ktoTo(zCiastkiem, { ...env, PODGLAD: 'nie' })).ok, false, 'a w prawdziwym Miejscu nie');
  const pytaj = async (zetony) => dane(await prawdziwe.fetch(new Request('https://miejsce/wewn/sesja', { method: 'POST', headers: { 'x-wewnetrzne': 'tak', 'content-type': 'application/json' }, body: JSON.stringify({ zetony }) })));
  assert.equal((await ktoTo(zCiastkiem, { ...env, PODGLAD: 'nie' }, { sesjaZMiejsca: async (z) => { const s = await pytaj(z); return s.ok ? s : null; } })).ok, false, 'Miejsce też nie uzna podpisu jawnym sekretem');
});
test('DT9. bezpiecznik budżetu zatrzymuje ZAPIS poświadczenia, ale nigdy nie zamyka właścicielowi drzwi', async () => {
  // Świadoma asymetria: dobowy limit zapisów ma zatrzymywać zmiany, a nie zamykać go poza własnym Miejscem.
  // Wejście samo w sobie nie potrzebuje zapisu (sesja jest podpisana, nie zapamiętana); zapisem jest tylko ślad.
  const { obiekt } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const zap = await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } })));

  obiekt.budzet.przekroczony = () => true;
  const drugi = await telefon();
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const nie = await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z2.wyzwanie, ...drugi.zaloz(z2.wyzwanie) } }));
  assert.ok(nie.status === 429 || nie.status === 503, `zapis poświadczenia podlega bezpiecznikowi (było ${nie.status})`);

  const z3 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const we = await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z3.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z3.wyzwanie, { licznik: 7 })) } }));
  assert.equal(we.status, 200, 'a wejście działa dalej');
  assert.match(we.headers.get('set-cookie'), /jaskinia_wejscie=/);
  assert.equal(obiekt.srod.rzecz(zap.rzecz).cechy.licznik, 0, 'tylko ślad wejścia odpada, bo to jest zapis');
});

test('DT10. zalewanie drzwi: prośba o wyzwanie nie czyta bazy, nieudane próby odmawiają po progu, a właściciel dalej wchodzi', async () => {
  // Do 19 XI jeden licznik na całe Miejsce zamykał drzwi także właścicielowi: 30 pustych żądań obcego na minutę
  // wystarczało (niezależny atak, znalezisko 2). Teraz prośba o wyzwanie nie kosztuje bazy ani zapisu, więc nie ma progu;
  // próg liczy NIEUDANE próby wejścia, osobno dla każdego poświadczenia i osobno dla adresu, z którego przyszła próba
  // nieznanym poświadczeniem.
  const { obiekt, kv } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } }));
  const przed = kv.size;
  let czytane = 0, zapisane = 0;
  for (let i = 0; i < WYZWAN_NA_MINUTE + 10; i++) {
    const o = await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } }));
    assert.equal(o.status, 200, 'prośba o wyzwanie nie ma progu');
    const k = o.headers.get('x-koszt') || '';
    czytane += Number((/wiersze-czytane=(\d+)/.exec(k) || [0, 0])[1]);
    zapisane += Number((/wiersze-zapisane=(\d+)/.exec(k) || [0, 0])[1]);
  }
  assert.equal(czytane + zapisane, 0, `prośba o wyzwanie nie dotyka bazy (czytane ${czytane}, zapisane ${zapisane})`);
  const obcy = await telefon();
  const proba = async (tel, ip, licznik = 0) => {
    const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
    return obiekt.fetch(zad('/api/drzwi/wejdz', { naglowki: ip ? { 'x-ip': ip } : {}, cialo: { wyzwanie: z.wyzwanie, poswiadczenie: tel.id, ...(await tel.wejdz(z.wyzwanie, { licznik })) } }));
  };
  let odmowy = 0;
  for (let i = 0; i < WYZWAN_NA_MINUTE + 5; i++) if ((await proba(obcy, '203.0.113.7')).status === 429) odmowy++;
  assert.equal(odmowy, 5, 'po progu nieudane próby z jednego adresu odmawiają');
  assert.equal((await proba(obcy, '198.51.100.9')).status, 401, 'inny adres ma własny kubełek');
  assert.equal(kv.size - przed, 0, `pukanie nie zapisuje niczego (przybyło ${kv.size - przed} wpisów)`);
  // właściciel z tego samego adresu i bez adresu, tuż po zalewie: jego próba liczy się w kubełku jego poświadczenia
  assert.equal((await proba(t, '203.0.113.7', 1)).status, 200, 'właściciel wchodzi mimo zalewu z jego adresu');
  assert.equal((await proba(t, null, 2)).status, 200, 'i bez adresu (lokalnie wszyscy obcy dzielą jeden kubełek)');
  const zaloz = await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } }));
  assert.equal(zaloz.status, 200, 'a z kluczem ma własny kubełek');
});

test('DT11. wyzwanie przeżywa uśpienie obiektu: wydane przed snem otwiera po przebudzeniu, ale tylko raz', async () => {
  // Jozz 18 XI 2026 na telefonie: pierwsza, wolna próba dodania urządzenia i pierwsza próba wejścia padły, druga,
  // szybka, przeszła. Przyczyna: obiekt Miejsca zasypia po ok. 10 s bez żądań (dokumentacja Cloudflare, „Durable
  // Object Lifecycle”: „when hibernated, the in-memory state is discarded”), a wyzwania leżały w pamięci obiektu.
  const pierwszy = miejsce();
  const t = await telefon();
  const z1 = await dane(await pierwszy.obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const poSnie = miejsce({}, pierwszy);
  const zap = await dane(await poSnie.obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, nazwa: 'telefon', ...t.zaloz(z1.wyzwanie) } })));
  assert.equal(zap.ok, true, 'założenie po przebudzeniu: ' + JSON.stringify(zap));

  const z2 = await dane(await poSnie.obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  // licznik 0, jak w passkey Apple: przed powtórzeniem broni WYŁĄCZNIE jednorazowość wyzwania
  const cialo = { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z2.wyzwanie, { licznik: 0 })) };
  const we = await dane(await miejsce({}, pierwszy).obiekt.fetch(zad('/api/drzwi/wejdz', { cialo })));
  assert.equal(we.ok, true, 'wejście po przebudzeniu: ' + JSON.stringify(we));

  // jednorazowość nie może zależeć od tego, czy obiekt w międzyczasie spał
  const znowu = await dane(await miejsce({}, pierwszy).obiekt.fetch(zad('/api/drzwi/wejdz', { cialo })));
  assert.equal(znowu.ok, false, 'ten sam podpis po kolejnym śnie: ' + JSON.stringify(znowu));
  assert.match(znowu.blad, /już go użyto/);
});

test('DT12. wyzwania nie trzeba pamiętać, bo jest podpisane: podrobione, przeterminowane i cudze nie otwierają', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } })))).ok, true);
  const wejdzZ = async (w) => dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: w, poswiadczenie: t.id, ...(await t.wejdz(w)) } })));

  // 1. podrobione: przestawiony jeden bit terminu ważności, a urządzenie podpisuje właśnie to podrobione
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const b = b64uDo(z2.wyzwanie);
  b[5] ^= 0x40;
  const podrobione = await wejdzZ(b64uZ(b));
  assert.equal(podrobione.ok, false, JSON.stringify(podrobione));
  assert.match(podrobione.blad, /nie pochodzi od tych drzwi/);

  // 2. przeterminowane: ten sam zegar Miejsca, termin plus sekunda
  const z3 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const zegar = Date.now;
  try {
    Date.now = () => zegar() + WYZWANIE_WAZNE_MS + 1000;
    const stare = await wejdzZ(z3.wyzwanie);
    assert.equal(stare.ok, false, JSON.stringify(stare));
    assert.match(stare.blad, /przeterminowało/);
  } finally { Date.now = zegar; }
  // to samo wyzwanie przed terminem dalej otwiera: nieudana próba go nie zużyła
  assert.equal((await wejdzZ(z3.wyzwanie)).ok, true, 'przeterminowanie sprawdzono na zegarze, nie na zużyciu');

  // 3. cudze: wydane przez Miejsce z innym sekretem (np. z podglądu) nie otwiera tego Miejsca
  const obce = miejsce({ SEKRET_SESJI: 'zupelnie-inny-sekret-podgladu-32zn' });
  const zObce = await dane(await obce.obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const t2 = await telefon();
  const cudze = await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: zObce.wyzwanie, ...t2.zaloz(zObce.wyzwanie) } })));
  assert.equal(cudze.ok, false, JSON.stringify(cudze));
  assert.match(cudze.blad, /nie pochodzi od tych drzwi/);
});

test('DT13. jedno wyzwanie nie daje nieskończenie wielu prób, a próg stoi przed pierwszym pytaniem do bazy', async () => {
  // Regresja z tego samego wieczoru (18 XI 2026, Opus Code): wyzwanie zużywa się dopiero po podpisie, który przeszedł,
  // więc próg tylko przy wydawaniu wyzwań przestał ograniczać próby wejścia. Jedno wyzwanie, dużo śmieciowych podpisów.
  const { obiekt } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } }));
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const smiec = { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, clientDataJSON: 'e30', authenticatorData: 'AAAA', podpis: 'AAAA' };
  const statusy = [];
  for (let i = 0; i < WYZWAN_NA_MINUTE + 5; i++) statusy.push((await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: smiec }))).status);
  assert.ok(statusy.filter((s) => s === 429).length >= 5, `po progu odmowa 429, a było: ${statusy.join(',')}`);
  assert.ok(statusy.slice(0, WYZWAN_NA_MINUTE - 3).every((s) => s !== 429), 'przed progiem drzwi odpowiadają na treść, nie progiem');
});

test('DT14. gest z ramki na cudzej stronie (crossOrigin) nie otwiera drzwi, choć podpis jest prawdziwy', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z1.wyzwanie, ...t.zaloz(z1.wyzwanie) } })))).ok, true);
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const prawdziwe = await t.wejdz(z2.wyzwanie);
  // ta sama ceremonia, tylko przeglądarka mówi, że odbyła się w ramce osadzonej na cudzej stronie
  const cd = JSON.parse(new TextDecoder().decode(b64uDo(prawdziwe.clientDataJSON)));
  assert.equal(cd.crossOrigin, false, 'udawany telefon podaje crossOrigin jak przeglądarka');
  const wRamce = await t.wejdz(z2.wyzwanie, { crossOrigin: true });
  const we = await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...wRamce } })));
  assert.equal(we.ok, false, JSON.stringify(we));
  assert.match(we.blad, /ramce na cudzej stronie/);
  // to samo wyzwanie z prawdziwej strony dalej otwiera: odmowa w ramce go nie zużyła
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...prawdziwe } })))).ok, true);
});

// --- po niezależnym ataku z 19 XI 2026 (wspólna pamięć agentów: narzedzia/atak-niezalezny-2026-11-19-drzwi/RAPORT.md) -------------
// Każdy sprawdzian ma kontrolę: prawdziwy właściciel z udawanym telefonem naprawdę wchodzi tą samą drogą.
const zalozDrzwiami = async (obiekt, tel, nazwa = 'telefon') => {
  const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  return dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z.wyzwanie, nazwa, ...tel.zaloz(z.wyzwanie) } })));
};
const wejdzDrzwiami = async (obiekt, tel, { licznik = 0, naglowki = {} } = {}) => {
  const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  return obiekt.fetch(zad('/api/drzwi/wejdz', { naglowki, cialo: { wyzwanie: z.wyzwanie, poswiadczenie: tel.id, ...(await tel.wejdz(z.wyzwanie, { licznik })) } }));
};
const posZOdpowiedzi = async (odp) => {
  const zeton = (odp.headers.get('set-cookie') || '').split(';')[0].slice(CIASTKO.length + 1);
  const s = await czytajSesje(SEKRET, zeton);
  return s && s.poswiadczenie;
};

test('DT15. agent nie wejdzie drzwiami przez poświadczenie położone ruchem: ruch agenta to odmowa, a bez pieczęci drzwi nie otwierają', async () => {
  const { obiekt } = miejsce();
  await obiekt.fetch(zad('/api/drzwi/stan', { metoda: 'GET' })); // drzwi poznają uczestnika agent-probny
  const agenta = await telefon();
  const cechy = { nazwa: 'telefon', imie: 'jozz', poswiadczenie: agenta.id, klucz_publiczny: agenta.kluczPubliczny, nazwa_strony: NAZWA };
  // 1. ruch agenta z poświadczeniem: odmowa, nie propozycja (do 19 XI powstawała propozycja "do właściciela")
  const a = await obiekt.srod.ruch('agent-probny', { op: 'dt15-agent', co: 'poloz', rodzaj: 'poswiadczenie/1', cechy });
  assert.equal(a.ok, false, JSON.stringify(a));
  assert.equal(a.status, 403);
  assert.equal(obiekt.srod.spis({ rodzaj: 'propozycja/1', limit: 50 }).filter((p) => p.cechy.rodzaj === 'poswiadczenie/1').length, 0, 'i nie ma propozycji do przyjęcia');
  // 2. to samo poświadczenie położone zwykłym ruchem ręki właściciela: od 8 XII odmowa (zapisują je tylko drzwi, D1)
  const reka = await obiekt.srod.ruch('jozz', { op: 'dt15-reka', co: 'poloz', rodzaj: 'poswiadczenie/1', obszar: obiekt.rdzen.meta('obszar_drzwi'), cechy });
  assert.equal(reka.ok, false, JSON.stringify(reka));
  assert.equal(reka.status, 403);
  // a gdy takie leży mimo to (dane sprzed 8 XII, wwóz pliku; tu kładzie je sprawdzian znakiem drzwi), nawet w obszarze
  // Drzwi: bez pieczęci drzwi nie otwierają, a agent z podpisem nie dostaje ciastka
  const r = await obiekt.srod.ruch('jozz', { op: 'dt15-dane', co: 'poloz', rodzaj: 'poswiadczenie/1', obszar: obiekt.rdzen.meta('obszar_drzwi'), cechy }, { drzwi: Z_DRZWI });
  assert.equal(r.ok, true, JSON.stringify(r));
  const o = await wejdzDrzwiami(obiekt, agenta);
  assert.equal(o.status, 401);
  assert.match((await dane(o)).blad, /nie założyły te drzwi/);
  assert.equal(o.headers.get('set-cookie'), null);
  // poświadczenie bez pieczęci nie stoi też na liście "już znanych": inaczej przeglądarka nie dałaby właścicielowi
  // dodać jeszcze raz telefonu, którego urządzenie sprzed pieczęci drzwi już nie otwiera
  const zz = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.ok(!zz.juz_znane.includes(agenta.id), 'bez pieczęci nie blokuje ponownego dodania');
  // 3. podrobiona pieczęć też nie otwiera
  const rz = obiekt.srod.rzecz(r.rzecz);
  await obiekt.srod.ruch('jozz', { op: 'dt15-pieczec', co: 'poloz', rzecz: rz.id, wersja: rz.wersja, rodzaj: 'poswiadczenie/1', obszar: rz.obszar, cechy: { ...rz.cechy, pieczec: 'A'.repeat(43), skrot: 'B'.repeat(43) } }, { drzwi: Z_DRZWI });
  assert.equal((await wejdzDrzwiami(obiekt, agenta)).status, 401);
  // kontrola: urządzenie założone drzwiami otwiera
  const t = await telefon();
  assert.equal((await zalozDrzwiami(obiekt, t)).ok, true);
  assert.equal((await wejdzDrzwiami(obiekt, t, { licznik: 1 })).status, 200);
});

test('DT16. podrzucone ciastko o tej samej nazwie nie odbiera właścicielowi tożsamości, a ciastko o dawnej nazwie nic nie otwiera', async () => {
  let doObiektu = null;
  const env = {
    PODGLAD: 'nie', WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET,
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: async (z) => { doObiektu = z; return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } }); } }) },
  };
  const we = (cookie) => worker.fetch(new Request(ADRES + '/api/srodowisko/ruch', { method: 'POST', headers: { cookie, origin: ADRES }, body: '{}' }), env);
  assert.ok(CIASTKO.startsWith('__Host-'), 'przeglądarka nie przyjmie takiego ciastka z Domain ani od innego hosta');
  const zeton = await zrobSesje(SEKRET, 'jozz', { poswiadczenie: 'A'.repeat(43) + '~0' });
  const o = await we(`${CIASTKO}=smiec.smiec.1.smiec; ${CIASTKO}=${zeton}`);
  assert.equal(o.status, 200, 'podrzucone przed prawdziwym nie zamyka wejścia');
  assert.equal(doObiektu.headers.get('x-kto'), 'jozz');
  assert.equal((await we(`jaskinia_wejscie=${zeton}`)).status, 401, 'ciastko o dawnej nazwie nie jest już wejściem');
});

test('DT17. kanał na żywo i każde żądanie żyją tylko tak długo, jak poświadczenie sesji; martwa sesja poza podglądem to 401', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();
  const zap = await zalozDrzwiami(obiekt, t);
  const odp = await wejdzDrzwiami(obiekt, t, { licznik: 1 });
  assert.equal(odp.status, 200);
  const pos = await posZOdpowiedzi(odp);
  assert.ok(pos && pos.length <= 64, `sesja niesie skrót poświadczenia i pokolenie (${pos})`);
  // kontrola: żywa sesja ma wstęp i czyta
  assert.equal(obiekt._maWstep('jozz', { pos }), true);
  assert.equal((await obiekt.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': pos } }))).status, 200);
  // zgubiony telefon: właściciel odkłada poświadczenie
  const rz = obiekt.srod.rzecz(zap.rzecz);
  assert.equal((await obiekt.srod.ruch('jozz', { op: 'dt17-odloz', co: 'odloz', rzecz: rz.id, wersja: rz.wersja, powod: 'zgubiony' })).ok, true);
  assert.equal(obiekt._maWstep('jozz', { pos }), false, 'gniazdo otwarte tym ciastkiem traci wstęp (znalezisko 5)');
  assert.equal(obiekt._maWstep('jozz', {}), true, 'gniazdo z kluczem w wiadomości dalej ma wstęp');
  const martwa = await obiekt.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': pos } }));
  assert.equal(martwa.status, 200, 'martwa sesja czyta jak każdy bez klucza (od 6 XII czytanie jest otwarte)');
  assert.equal((await dane(martwa)).czytasz_jako.rola, 'zwiedzajacy', 'ale czyta jako zwiedzający, nie jako właściciel');
  const martwyRuch = await obiekt.fetch(zad('/api/srodowisko/ruch', { kto: 'jozz', naglowki: { 'x-sesja-pos': pos }, cialo: { op: 'dt17-martwy-ruch', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'nie powinno wejść' } } }));
  assert.equal(martwyRuch.status, 401, 'ruch z martwą sesją dalej dostaje odmowę wprost');
  const drzwi = await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', naglowki: { 'x-sesja-pos': pos }, cialo: { cel: 'wejdz' } }));
  assert.equal(drzwi.status, 200, 'a drzwi zostają otwarte, bo tędy wraca się po nowe wejście');
  const naPodgladzie = miejsce({ PODGLAD: 'tak' }).obiekt;
  assert.equal((await naPodgladzie.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': pos } }))).status, 200, 'na podglądzie martwa sesja czyta jak zwiedzający, bo tam wszystko jest jawne');
});

test('DT18. długi identyfikator poświadczenia (600 bajtów) daje sesję, która naprawdę otwiera', async () => {
  const { obiekt } = miejsce();
  const t = await telefon(NAZWA, { dlugoscId: 600 });
  assert.equal((await zalozDrzwiami(obiekt, t)).ok, true);
  const odp = await wejdzDrzwiami(obiekt, t, { licznik: 1 });
  assert.equal(odp.status, 200);
  const pos = await posZOdpowiedzi(odp);
  assert.ok(pos.length < 256, 'nagłówek x-sesja-pos (ucinany do 256 znaków) mieści poświadczenie sesji');
  assert.ok(odp.headers.get('set-cookie').split(';')[0].length < 1024, 'żeton mieści się w granicy czytajSesje');
  assert.equal((await obiekt.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': pos } }))).status, 200, 'i ta sesja czyta (do 19 XI drzwi mówiły "wpuszczone", a nic się nie otwierało)');
});

test('DT19. wyjście zamyka sesje tego poświadczenia także tam, gdzie ktoś skopiował żeton', async () => {
  const { obiekt } = miejsce();
  const t = await telefon();
  await zalozDrzwiami(obiekt, t);
  const pos = await posZOdpowiedzi(await wejdzDrzwiami(obiekt, t, { licznik: 1 }));
  const wyj = await obiekt.fetch(zad('/api/drzwi/wyjdz', { kto: 'jozz', naglowki: { 'x-sesja-pos': pos }, cialo: {} }));
  assert.equal((await dane(wyj)).skutek, 'wyszedl');
  const poWyjsciu = await obiekt.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': pos } }));
  assert.equal(poWyjsciu.status, 200, 'skopiowany żeton po wyjściu czyta tylko tak jak każdy bez klucza (od 6 XII czytanie jest otwarte)');
  assert.equal((await dane(poWyjsciu)).czytasz_jako.rola, 'zwiedzajacy', 'skopiowany żeton nie czyta po wyjściu jako właściciel (znalezisko 7)');
  // kontrola: to samo urządzenie wchodzi jeszcze raz i nowa sesja działa
  const nowy = await posZOdpowiedzi(await wejdzDrzwiami(obiekt, t, { licznik: 2 }));
  assert.notEqual(nowy, pos);
  assert.equal((await obiekt.fetch(zad('/api/srodowisko/opis', { metoda: 'GET', kto: 'jozz', naglowki: { 'x-sesja-pos': nowy } }))).status, 200);
});

test('DT20. gdy pamięć obiektu nie odpowiada, drzwi odmawiają zamiast wpuszczać drugi raz', async () => {
  const { obiekt, ctx } = miejsce();
  const t = await telefon();
  await zalozDrzwiami(obiekt, t);
  const { get, put } = ctx.storage;
  ctx.storage.get = async () => { throw new Error('pamięć nie odpowiada'); };
  const bezGet = await wejdzDrzwiami(obiekt, t, { licznik: 1 });
  assert.equal(bezGet.status, 503, 'błąd odczytu: odmowa (uwaga U1)');
  assert.equal(bezGet.headers.get('set-cookie'), null);
  ctx.storage.get = get;
  ctx.storage.put = async () => { throw new Error('pamięć nie odpowiada'); };
  const bezPut = await wejdzDrzwiami(obiekt, t, { licznik: 2 });
  assert.equal(bezPut.status, 503, 'błąd zapisu: odmowa');
  ctx.storage.put = put;
  assert.equal((await wejdzDrzwiami(obiekt, t, { licznik: 3 })).status, 200, 'kontrola: z działającą pamięcią wchodzi');
});

test('DT21. ciało żądania do drzwi ma granicę, a CBOR nie wierzy zadeklarowanej długości', async () => {
  const { obiekt } = miejsce();
  const duze = JSON.stringify({ cel: 'wejdz', smiec: 'x'.repeat(CIALO_DRZWI_NAJWYZEJ) });
  const o = await obiekt.fetch(new Request(ADRES + '/api/drzwi/zacznij', { method: 'POST', headers: { 'x-kto': '', 'x-origin': ADRES, 'content-type': 'application/json' }, body: duze }));
  assert.equal(o.status, 413, 'obiekt Miejsca odmawia (uwaga U3)');
  const env = { PODGLAD: 'nie', WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET, KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: async () => new Response('{"ok":true}') }) } };
  const w = await worker.fetch(new Request(ADRES + '/api/drzwi/zacznij', { method: 'POST', body: duze }), env);
  assert.equal(w.status, 413, 'Worker odmawia, zanim cokolwiek trafi do obiektu');
  const kontrola = await worker.fetch(new Request(ADRES + '/api/drzwi/zacznij', { method: 'POST', body: '{"cel":"wejdz"}' }), env);
  assert.equal(kontrola.status, 200, 'kontrola: zwykłe ciało przechodzi');
  const start = Date.now();
  assert.throws(() => cbor(new Uint8Array([0x9a, 0xff, 0xff, 0xff, 0xff])), /zadeklarowana długość/);
  assert.ok(Date.now() - start < 100, 'odmowa od razu, bez 4,3 mld obrotów (uwaga U4)');
});

// --- 8 XII 2026: sekret w samym Miejscu i zaproszenie (Opus Code) -----------------------------------------------------
const pytajOSesje = async (obiekt, zetony, naglowki = { 'x-wewnetrzne': 'tak' }) =>
  obiekt.fetch(new Request('https://miejsce/wewn/sesja', { method: 'POST', headers: { 'content-type': 'application/json', ...naglowki }, body: JSON.stringify({ zetony }) }));
const zetonZCiastka = (naglowek) => naglowek.split(';')[0].slice(CIASTKO.length + 1);

test('DT22. zaproszenie: link otwiera jedno założenie i od razu wpuszcza, a drugi raz ten sam link nie otwiera', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });
  const t = await telefon();

  assert.equal((await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz' } }))).status, 403, 'bez zaproszenia obcy nie zacznie zakładania');
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  assert.equal(z1.ok, true, JSON.stringify(z1));
  assert.equal(z1.imie, 'jozz', 'zakłada się poświadczenie właściciela');
  // drugie wyzwanie z tym samym zaproszeniem, zanim pierwsze zostanie użyte (np. dwa kliknięcia w link)
  const z1b = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  assert.equal(z1b.ok, true);

  const odp = await obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: z1.wyzwanie, nazwa: 'laptop', zaproszenie: zeton, ...t.zaloz(z1.wyzwanie) } }));
  const zap = await dane(odp);
  assert.equal(zap.ok, true, JSON.stringify(zap));
  assert.equal(zap.wpuszczone, true, 'jedno dotknięcie: założone i wpuszczone');
  const ciastko = odp.headers.get('set-cookie');
  assert.match(ciastko, new RegExp(`^${CIASTKO}=`));
  for (const musi of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(ciastko.includes(musi), `brak ${musi}`);
  const rz = obiekt.srod.rzecz(zap.rzecz);
  assert.equal(rz.cechy.imie, 'jozz');
  assert.equal(rz.obszar, obiekt.rdzen.meta('obszar_drzwi'));

  // ciastko z założenia jest sesją TEGO poświadczenia, a rozpoznaje je tylko Miejsce (sekret jest tylko w nim)
  const s = await dane(await pytajOSesje(obiekt, [zetonZCiastka(ciastko)]));
  assert.equal(s.ok, true, JSON.stringify(s));
  assert.equal(s.imie, 'jozz');
  assert.equal(obiekt._poswiadczenieZyje(s.poswiadczenie), true, 'sesja stoi na żywym poświadczeniu');
  assert.deepEqual(Object.keys(s).sort(), ['imie', 'ok', 'poswiadczenie'], 'Miejsce oddaje tylko imię i poświadczenie');

  // ten sam link drugi raz: ani nowe wyzwanie, ani zapis drugim, wcześniej wydanym wyzwaniem
  const z3 = await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } }));
  assert.equal(z3.status, 403);
  assert.match((await dane(z3)).blad, /już raz/);
  const t2 = await telefon();
  const drugi = await obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: z1b.wyzwanie, nazwa: 'obcy', zaproszenie: zeton, ...t2.zaloz(z1b.wyzwanie) } }));
  assert.equal(drugi.status, 403, 'wyzwanie wydane przed użyciem zaproszenia nie zakłada drugiego urządzenia');
  assert.equal(poswiadczeniaWMiejscu(obiekt), 1, 'jedno zaproszenie, jedno urządzenie');

  // potem właściciel wchodzi tym urządzeniem zwyczajnie
  const z4 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const we = await dane(await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z4.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z4.wyzwanie, { licznik: 1 })) } })));
  assert.equal(we.ok, true, JSON.stringify(we));
});
const poswiadczeniaWMiejscu = (obiekt) => obiekt.srod.wszystkie({ rodzaj: 'poswiadczenie/1', odlozone: 'razem' }).length;

test('DT23. zaproszenie: zły żeton, wygasłe, brak albo popsute ustawienie nic nie otwierają, a nieudane próby trafiają na próg adresu', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const godzina = 60 * 60 * 1000;
  const ustaw = async (az) => JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(az).toISOString() });
  const zacznij = (o, zap, ip = '192.0.2.1') => o.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zap }, naglowki: { 'x-ip': ip } }));

  let r = await zacznij(miejsce({ SEKRET_SESJI: undefined }).obiekt, zeton);
  assert.equal(r.status, 403, 'bez ustawienia zaproszenia nie ma');
  assert.match((await dane(r)).blad, /nie otwiera/);
  for (const zle of ['nie-json', JSON.stringify({ skrot: 'abc', wazne_do: new Date(Date.now() + godzina).toISOString() }), JSON.stringify({ skrot: await skrot(zeton) }), JSON.stringify({ skrot: await skrot(zeton), wazne_do: 'jutro' })]) {
    assert.equal((await zacznij(miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: zle }).obiekt, zeton)).status, 403, zle);
  }
  r = await zacznij(miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: await ustaw(Date.now() - 1000) }).obiekt, zeton);
  assert.equal(r.status, 403);
  assert.match((await dane(r)).blad, /wygasło/, 'o terminie dowiaduje się tylko ten, kto ma prawdziwy żeton');

  const { obiekt: o } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: await ustaw(Date.now() + godzina) });
  const zly = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  r = await zacznij(o, zly, '203.0.113.7');
  assert.equal(r.status, 403);
  assert.match((await dane(r)).blad, /nie otwiera/);
  for (const dziwny of [123, '', 'krotki', 'x'.repeat(300), 'zly znak!'.repeat(5)]) assert.equal((await zacznij(o, dziwny, '203.0.113.8')).status, 403, String(dziwny).slice(0, 20));
  let ostatni = 0;
  for (let i = 0; i < WYZWAN_NA_MINUTE + 1; i++) ostatni = (await zacznij(o, zly, '203.0.113.7')).status;
  assert.equal(ostatni, 429, 'nieudane próby zaproszenia trafiają na próg adresu');
  // prawdziwy żeton z innego adresu dalej działa: próg jest na adres, nie na całe drzwi
  const zz = await dane(await zacznij(o, zeton, '198.51.100.2'));
  assert.equal(zz.ok, true, JSON.stringify(zz));

  const t = await telefon();
  const zapisz = (cialo, ip = '198.51.100.3') => o.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: zz.wyzwanie, nazwa: 'x', ...t.zaloz(zz.wyzwanie), ...cialo }, naglowki: { 'x-ip': ip } }));
  assert.equal((await zapisz({ zaproszenie: zly })).status, 403, 'zapis ze złym żetonem nie przechodzi');
  assert.equal((await zapisz({})).status, 403, 'bez zaproszenia i bez właściciela zapis nie przechodzi');
  assert.equal(poswiadczeniaWMiejscu(o), 0);
  const ok = await zapisz({ zaproszenie: zeton }, '198.51.100.2');
  assert.equal(ok.status, 200, 'nieudane próby nie spaliły prawdziwego zaproszenia');
});

test('DT24. Worker bez ustawienia SEKRET_SESJI pyta Miejsce o sesję: ciastko z tego adresu otwiera, z cudzego nie, podrobione nie, a ścieżki wewnętrznej nie wywoła nikt z zewnątrz', async () => {
  const { obiekt, kv } = miejsce({ SEKRET_SESJI: undefined });
  const env = {
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }), WLASCICIEL: 'jozz',
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => obiekt.fetch(z) }) },
    ASSETS: { fetch: async () => new Response('nie ma takiej strony', { status: 404 }) },
  };
  const we = (sciezka, naglowki = {}, cialo) => worker.fetch(new Request(ADRES + sciezka, { method: cialo === undefined ? 'GET' : 'POST', headers: { ...(cialo === undefined ? {} : { 'content-type': 'application/json' }), ...naglowki }, body: cialo === undefined ? undefined : JSON.stringify(cialo) }), env);
  const t = await telefon();
  const kl = { authorization: 'Bearer ' + KLUCZ_WLASCICIELA, origin: ADRES };
  const z1 = await dane(await we('/api/drzwi/zacznij', kl, { cel: 'zaloz' }));
  assert.equal(z1.ok, true, JSON.stringify(z1));
  const zap = await dane(await we('/api/drzwi/zapisz', kl, { wyzwanie: z1.wyzwanie, nazwa: 'telefon', ...t.zaloz(z1.wyzwanie) }));
  assert.equal(zap.ok, true, JSON.stringify(zap));
  const z2 = await dane(await we('/api/drzwi/zacznij', { origin: ADRES }, { cel: 'wejdz' }));
  const odp = await we('/api/drzwi/wejdz', { origin: ADRES }, { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z2.wyzwanie, { licznik: 1 })) });
  assert.equal(odp.status, 200, JSON.stringify(await odp.clone().json()));
  const ciastko = odp.headers.get('set-cookie').split(';')[0];

  const stanW = await dane(await we('/api/drzwi/stan', { cookie: ciastko, origin: ADRES }));
  assert.equal(stanW.poswiadczen, 1, 'Worker rozpoznał właściciela z ciastka, choć sekret jest tylko w Miejscu');
  assert.equal((await we('/api/drzwi/stan', { cookie: ciastko, origin: 'https://obca-galaz-jaskinia.jozzpoly.workers.dev' })).status, 403, 'ciastko z cudzej strony nie otwiera');
  const podrobione = `${CIASTKO}=${await zrobSesje('zupelnie-inny-sekret-do-podrobienia-32', 'jozz', { poswiadczenie: 'x' })}`;
  assert.equal((await dane(await we('/api/drzwi/stan', { cookie: podrobione, origin: ADRES }))).poswiadczen, undefined, 'podrobione ciastko nie daje tożsamości');
  // Miejsce wstaje od nowa przy każdym wdrożeniu: „nie wiem” to nie „gość”
  const zdrowe = env.MIEJSCE.get; for (const pada of [() => { throw new Error('Durable Object reset because its code was updated.'); }, () => new Response('{}', { status: 503 })]) {
    env.MIEJSCE.get = () => ({ fetch: async (z) => (new URL(z.url).pathname === '/wewn/sesja' ? pada() : obiekt.fetch(z)) });
    assert.equal((await we('/api/drzwi/stan', { cookie: ciastko, origin: ADRES })).status, 503, 'gdy sprawdzenie sesji pada, strona słyszy ciszę, a nie „gość”'); assert.equal((await we('/api/drzwi/stan')).status, 200, 'kto przyszedł bez ciastka, dalej jest gościem'); assert.equal((await we('/co-tu-jest', { cookie: ciastko })).status, 200, 'czytać wolno dalej');
  } env.MIEJSCE.get = zdrowe;

  // ścieżka wewnętrzna: przez Worker jej nie ma, a sam obiekt bez x-wewnetrzne udaje, że jej nie ma
  const zZewnatrz = await we('/wewn/sesja', { 'x-wewnetrzne': 'tak' }, { zetony: [zetonZCiastka(ciastko)] });
  const tekst = await zZewnatrz.text();
  assert.ok(!tekst.includes('"imie"'), 'Worker nie przekazuje ścieżki wewnętrznej: ' + tekst.slice(0, 80));
  assert.equal((await pytajOSesje(obiekt, [zetonZCiastka(ciastko)], {})).status, 404);
  // i nigdzie w drodze nie wychodzi sam sekret
  const sekret = kv.get('drzwi:sekret-sesji');
  for (const o of [stanW, z1, zap, z2, tekst]) assert.ok(!JSON.stringify(o).includes(sekret), 'sekret nie wychodzi z obiektu');
});

test('DT25. dwa dotknięcia tym samym zaproszeniem naraz (dwie karty) zakładają jedno urządzenie, nie dwa', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  const { obiekt, ctx } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });
  // Pamięć, w której między odczytem listy użytych zaproszeń a zapisem może wejść drugie żądanie (tak jak poza Cloudflare,
  // gdzie nie ma bramki wejścia obiektu): odczyt listy czeka chwilę, więc oba żądania przeczytają ją pustą.
  const get = ctx.storage.get;
  ctx.storage.get = async (k) => { const v = await get(k); if (k === 'drzwi:zaproszenia-uzyte') await new Promise((r) => setTimeout(r, 20)); return v; };
  const [ta, tb] = [await telefon(), await telefon()];
  const za = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  const zb = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  const [oa, ob] = await Promise.all([
    obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: za.wyzwanie, nazwa: 'karta 1', zaproszenie: zeton, ...ta.zaloz(za.wyzwanie) } })),
    obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: zb.wyzwanie, nazwa: 'karta 2', zaproszenie: zeton, ...tb.zaloz(zb.wyzwanie) } })),
  ]);
  assert.deepEqual([oa.status, ob.status].sort(), [200, 403], `jedno przechodzi, drugie nie: ${oa.status}, ${ob.status}`);
  assert.equal(poswiadczeniaWMiejscu(obiekt), 1);
});

// --- 8 XII 2026: poprawki po niezależnym ataku na sekret w Miejscu i zaproszenie -------------------------------------
async function stosBezSekretu(dodatkowe = {}) {
  const m = miejsce({ SEKRET_SESJI: undefined, ...dodatkowe });
  const env = {
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }), WLASCICIEL: 'jozz', ...dodatkowe,
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => m.obiekt.fetch(z) }) },
    ASSETS: { fetch: async () => new Response('nie ma takiej strony', { status: 404 }) },
  };
  const we = (sciezka, naglowki = {}, cialo) => worker.fetch(new Request(ADRES + sciezka, { method: cialo === undefined ? 'GET' : 'POST', headers: { ...(cialo === undefined ? {} : { 'content-type': 'application/json' }), ...naglowki }, body: cialo === undefined ? undefined : JSON.stringify(cialo) }), env);
  return { ...m, env, we };
}
async function wejdzKluczemIDotknij(s) {
  const t = await telefon();
  const kl = { authorization: 'Bearer ' + KLUCZ_WLASCICIELA, origin: ADRES };
  const z1 = await dane(await s.we('/api/drzwi/zacznij', kl, { cel: 'zaloz' }));
  assert.equal((await dane(await s.we('/api/drzwi/zapisz', kl, { wyzwanie: z1.wyzwanie, nazwa: 'telefon', ...t.zaloz(z1.wyzwanie) }))).ok, true);
  const z2 = await dane(await s.we('/api/drzwi/zacznij', { origin: ADRES }, { cel: 'wejdz' }));
  const odp = await s.we('/api/drzwi/wejdz', { origin: ADRES }, { wyzwanie: z2.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(z2.wyzwanie, { licznik: 1 })) });
  assert.equal(odp.status, 200);
  return { t, kl, ciastko: odp.headers.get('set-cookie').split(';')[0] };
}

test('DT26. sama sesja (ciastko) nie dodaje nowego urządzenia: skrypt cudzej strony spod tego adresu ma ciastko, ale nie ma palca; świeże dotknięcie istniejącym urządzeniem albo klucz tak', async () => {
  const s = await stosBezSekretu();
  const { t, kl, ciastko } = await wejdzKluczemIDotknij(s);
  const zc = { cookie: ciastko, origin: ADRES };
  const obcy = await telefon();
  const z = await dane(await s.we('/api/drzwi/zacznij', zc, { cel: 'zaloz' }));
  assert.equal(z.ok, true);
  assert.equal(z.potwierdz, true, 'strona dowiaduje się przed pierwszym dotknięciem, że trzeba potwierdzić');
  const bez = await s.we('/api/drzwi/zapisz', zc, { wyzwanie: z.wyzwanie, nazwa: 'obcy', ...obcy.zaloz(z.wyzwanie) });
  assert.equal(bez.status, 403, 'bez potwierdzenia: odmowa');
  // potwierdzenie cudzym urządzeniem (którego drzwi nie znają) ani podpisem innego wyzwania nie przechodzi
  const zle1 = await s.we('/api/drzwi/zapisz', zc, { wyzwanie: z.wyzwanie, nazwa: 'obcy', ...obcy.zaloz(z.wyzwanie), potwierdzenie: { poswiadczenie: obcy.id, ...(await obcy.wejdz(z.wyzwanie)) } });
  assert.equal(zle1.status, 403);
  const inne = await dane(await s.we('/api/drzwi/zacznij', { origin: ADRES }, { cel: 'wejdz' }));
  const zle2 = await s.we('/api/drzwi/zapisz', zc, { wyzwanie: z.wyzwanie, nazwa: 'obcy', ...obcy.zaloz(z.wyzwanie), potwierdzenie: { poswiadczenie: t.id, ...(await t.wejdz(inne.wyzwanie, { licznik: 2 })) } });
  assert.equal(zle2.status, 403, 'podpis innego wyzwania nie potwierdza tego zakładania');
  assert.equal(s.obiekt.srod.wszystkie({ rodzaj: 'poswiadczenie/1', odlozone: 'razem' }).length, 1, 'nic nie przybyło');
  // świeży podpis TEGO wyzwania urządzeniem, które już otwiera drzwi: nowe urządzenie dochodzi
  const nowy = await telefon();
  const dobre = await dane(await s.we('/api/drzwi/zapisz', zc, { wyzwanie: z.wyzwanie, nazwa: 'drugi telefon', ...nowy.zaloz(z.wyzwanie), potwierdzenie: { poswiadczenie: t.id, ...(await t.wejdz(z.wyzwanie, { licznik: 3 })) } }));
  assert.equal(dobre.ok, true, JSON.stringify(dobre));
  // klucz (nie ciastko) potwierdzenia nie potrzebuje: kto ma klucz, ten jest właścicielem bez względu na stronę
  const zk = await dane(await s.we('/api/drzwi/zacznij', kl, { cel: 'zaloz' }));
  assert.equal(zk.potwierdz, undefined);
  const trzeci = await telefon();
  assert.equal((await dane(await s.we('/api/drzwi/zapisz', kl, { wyzwanie: zk.wyzwanie, nazwa: 'trzeci', ...trzeci.zaloz(zk.wyzwanie) }))).ok, true);
});

test('DT27. zaproszenie da się spalić bez zakładania (właściciel już w środku otwiera link): potem link nie otwiera; zły żeton niczego nie pali', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 3600e3).toISOString() });
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });
  const zly = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  assert.equal((await obiekt.fetch(zad('/api/drzwi/spal', { cialo: { zaproszenie: zly } }))).status, 403);
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/spal', { cialo: { zaproszenie: zeton } })))).skutek, 'spalone');
  assert.equal((await obiekt.fetch(zad('/api/drzwi/spal', { cialo: { zaproszenie: zeton } }))).status, 403, 'spalone już nie jest ważne');
  const z = await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } }));
  assert.equal(z.status, 403);
  assert.match((await dane(z)).blad, /już raz/);
  // słaby żeton (inny niż 43 znaki base64url) nie jest przyjmowany wcale, nawet gdy odcisk się zgadza
  const slaby = 'a'.repeat(40);
  const { obiekt: o2 } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: JSON.stringify({ skrot: await skrot(slaby), wazne_do: new Date(Date.now() + 3600e3).toISOString() }) });
  assert.equal((await o2.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: slaby } }))).status, 403);
});

test('DT28. zapis poświadczenia, który rzuca wyjątkiem, oddaje zaproszenie; urządzenie z zaproszenia ma w danych ślad, skąd się wzięło', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 3600e3).toISOString() });
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });
  const t = await telefon();
  const z1 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  const ruch = obiekt.srod.ruch.bind(obiekt.srod);
  obiekt.srod.ruch = async () => { throw new Error('SQLITE_FULL: udawany'); };
  const pad = await obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: z1.wyzwanie, nazwa: 'laptop', zaproszenie: zeton, ...t.zaloz(z1.wyzwanie) } }));
  assert.equal(pad.status, 500);
  obiekt.srod.ruch = ruch;
  const z2 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } })));
  assert.equal(z2.ok, true, 'zaproszenie wróciło: ' + JSON.stringify(z2));
  const zap = await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { cialo: { wyzwanie: z2.wyzwanie, nazwa: 'laptop', zaproszenie: zeton, ...t.zaloz(z2.wyzwanie) } })));
  assert.equal(zap.ok, true, JSON.stringify(zap));
  const c = obiekt.srod.rzecz(zap.rzecz).cechy;
  assert.equal(c.zalozone_z, 'zaproszenie');
  assert.equal(c.zaproszenie, (await skrot(zeton)).slice(0, 12));
  // urządzenie dodane ręką właściciela (kluczem) takiego śladu nie ma
  const tw = await telefon();
  const zw = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  const zapW = await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: zw.wyzwanie, nazwa: 'telefon', ...tw.zaloz(zw.wyzwanie) } })));
  assert.equal(obiekt.srod.rzecz(zapW.rzecz).cechy.zalozone_z, undefined);
});

test('DT29. tożsamość z ciastka tylko z tej samej strony: Sec-Fetch-Site same-site (sąsiedni podgląd) albo cross-site nie jest właścicielem, same-origin i wejście ręką są', async () => {
  const s = await stosBezSekretu();
  const { ciastko } = await wejdzKluczemIDotknij(s);
  const stan = async (naglowki) => (await dane(await s.we('/api/drzwi/stan', { cookie: ciastko, ...naglowki }))).poswiadczen;
  assert.equal(await stan({ 'sec-fetch-site': 'same-site' }), undefined, 'GET bez Origin z sąsiedniego podglądu: gość');
  assert.equal(await stan({ 'sec-fetch-site': 'cross-site' }), undefined);
  assert.equal(await stan({ 'sec-fetch-site': 'same-origin', origin: ADRES }), 1);
  assert.equal(await stan({ 'sec-fetch-site': 'none' }), 1, 'adres wpisany ręką albo zakładka');
});

test('DT30. dwa pierwsze żądania naraz do świeżego Miejsca nie losują dwóch sekretów (także poza Cloudflare)', async () => {
  const { obiekt, kv, ctx } = miejsce({ SEKRET_SESJI: undefined });
  // Odczyt sekretu czeka chwilę, więc drugie żądanie wchodzi, zanim pierwsze zapisze wylosowany (tak jak poza Cloudflare,
  // gdzie nie ma bramki wejścia obiektu; atak 8 XII, E1).
  const get = ctx.storage.get;
  ctx.storage.get = async (k) => { const v = await get(k); if (k === 'drzwi:sekret-sesji') await new Promise((r) => setTimeout(r, 10)); return v; };
  const [a, b] = await Promise.all([
    obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })),
    obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })),
  ]);
  const [da, db] = [await dane(a), await dane(b)];
  const t1 = await telefon();
  const t2 = await telefon();
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: da.wyzwanie, nazwa: 'a', ...t1.zaloz(da.wyzwanie) } })))).ok, true);
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: db.wyzwanie, nazwa: 'b', ...t2.zaloz(db.wyzwanie) } })))).ok, true, 'oba wyzwania pochodzą od jednego sekretu');
  assert.equal(typeof kv.get('drzwi:sekret-sesji'), 'string');
});

test('DT31. wejście samym linkiem (8 XII wieczorem): jedno kliknięcie wpuszcza bez dotyku; link działa raz; wejście z linku leży w Drzwiach, nie otwiera dotknięciem i zamyka się odłożeniem', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });

  assert.equal((await obiekt.fetch(zad('/api/drzwi/link', { cialo: {} }))).status, 403, 'bez zaproszenia nic');
  const zly = await obiekt.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: b64uZ(crypto.getRandomValues(new Uint8Array(32))) }, naglowki: { 'x-ip': '192.0.2.9' } }));
  assert.equal(zly.status, 403, 'cudzy żeton nie otwiera');

  const odp = await obiekt.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: zeton, nazwa: 'wejście z linku (Windows)' } }));
  const d = await dane(odp);
  assert.equal(d.ok, true, JSON.stringify(d));
  assert.equal(d.wpuszczone, true);
  const ciastko = odp.headers.get('set-cookie');
  assert.match(ciastko, new RegExp(`^${CIASTKO}=`));
  for (const musi of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(ciastko.includes(musi), `brak ${musi}`);
  const rz = obiekt.srod.rzecz(d.rzecz);
  assert.equal(rz.obszar, obiekt.rdzen.meta('obszar_drzwi'), 'leży w Drzwiach: właściciel widzi je na liście urządzeń');
  assert.equal(rz.cechy.rodzaj_wejscia, 'link');
  assert.equal(rz.cechy.zalozone_z, 'zaproszenie');

  // sesja z linku jest sesją tego wejścia: Miejsce ją rozpoznaje
  const s = await dane(await pytajOSesje(obiekt, [zetonZCiastka(ciastko)]));
  assert.equal(s.ok, true, JSON.stringify(s));
  assert.equal(obiekt._poswiadczenieZyje(s.poswiadczenie), true);

  // link drugi raz: nic (ani wejście, ani założenie dotknięciem)
  assert.equal((await obiekt.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: zeton } }))).status, 403);
  assert.equal((await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'zaloz', zaproszenie: zeton } }))).status, 403);
  assert.equal(poswiadczeniaWMiejscu(obiekt), 1);

  // wejście z linku nie otwiera drzwi dotknięciem (nie ma klucza), nawet gdy ktoś poda jego identyfikator
  const t = await telefon();
  const z4 = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const we = await obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: z4.wyzwanie, poswiadczenie: rz.cechy.poswiadczenie, ...(await t.wejdz(z4.wyzwanie, { licznik: 1 })) } }));
  assert.equal(we.status, 401);

  // przy zakładaniu dotknięciem przez właściciela jego identyfikator nie trafia do listy znanych
  const zk = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.ok(!(zk.juz_znane || []).includes(rz.cechy.poswiadczenie));

  // odłożenie wejścia (ręką właściciela) zamyka jego sesję
  const odl = await obiekt.srod.ruch('jozz', { op: 'odloz-link-dt31', co: 'odloz', rzecz: rz.id, wersja: rz.wersja, powod: 'koniec' });
  assert.equal(odl.ok, true, JSON.stringify(odl));
  assert.equal(obiekt._poswiadczenieZyje(s.poswiadczenie), false, 'odłożone wejście nie otwiera');
});

test('DT32. wejście zostaje, dopóki go używasz: stan drzwi z sesją z ciastka oddaje nowe ciastko z tym samym poświadczeniem i pełnym miesiącem; obcemu, kluczowi i sesji po wyjściu nic', async () => {
  const zeton = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const ZAPROSZENIE_WLASCICIELA = JSON.stringify({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + 60 * 60 * 1000).toISOString() });
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA });
  const odp = await obiekt.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: zeton } }));
  assert.equal(odp.status, 200);
  const s = await dane(await pytajOSesje(obiekt, [zetonZCiastka(odp.headers.get('set-cookie'))]));
  assert.equal(s.ok, true, JSON.stringify(s));

  // obcy i właściciel kluczem (bez sesji z ciastka): stan bez nowego ciastka
  for (const kto of ['', 'jozz']) {
    const o = await obiekt.fetch(zad('/api/drzwi/stan', { kto, metoda: 'GET' }));
    assert.equal(o.status, 200);
    assert.equal(o.headers.get('set-cookie'), null, `kto="${kto}"`);
  }
  // podrobione poświadczenie w nagłówku: Miejsce odbiera tożsamość na wejściu, więc nic się nie odnawia
  const podrob = await obiekt.fetch(zad('/api/drzwi/stan', { kto: 'jozz', metoda: 'GET', naglowki: { 'x-sesja-pos': 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA~0' } }));
  assert.equal(podrob.headers.get('set-cookie'), null, 'nieznane poświadczenie nie dostaje ciastka');

  // właściciel z ciastka: nowe ciastko, to samo poświadczenie, termin znowu pełny miesiąc
  const o = await obiekt.fetch(zad('/api/drzwi/stan', { kto: 'jozz', metoda: 'GET', naglowki: { 'x-sesja-pos': s.poswiadczenie } }));
  const d = await dane(o);
  assert.equal(d.sesja_odnowiona, true, JSON.stringify(d));
  const nowe = o.headers.get('set-cookie');
  assert.match(nowe, new RegExp(`^${CIASTKO}=`));
  for (const musi of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Max-Age=2592000']) assert.ok(nowe.includes(musi), `brak ${musi}`);
  const s2 = await dane(await pytajOSesje(obiekt, [zetonZCiastka(nowe)]));
  assert.equal(s2.ok, true, JSON.stringify(s2));
  assert.equal(s2.poswiadczenie, s.poswiadczenie, 'to samo poświadczenie i pokolenie');
  // termin czytamy z samego żetonu: sekret leży w pamięci Miejsca (sekret w samym Miejscu, DT24)
  assert.equal(typeof obiekt._sekretDrzwi, 'string');
  const c1 = await czytajSesje(obiekt._sekretDrzwi, zetonZCiastka(odp.headers.get('set-cookie')));
  const c2 = await czytajSesje(obiekt._sekretDrzwi, zetonZCiastka(nowe));
  assert.equal(c2.poswiadczenie, c1.poswiadczenie);
  assert.ok(c2.do >= c1.do, 'termin nie krótszy');
  assert.ok(c2.do - Date.now() > 29 * 86400000, 'termin od nowa: miesiąc od teraz');

  // wyjście podbija pokolenie: stara sesja przestaje żyć i nie dostaje już odnowienia
  const wyj = await obiekt.fetch(zad('/api/drzwi/wyjdz', { kto: 'jozz', naglowki: { 'x-sesja-pos': s.poswiadczenie }, cialo: {} }));
  assert.equal(wyj.status, 200);
  const po = await obiekt.fetch(zad('/api/drzwi/stan', { kto: 'jozz', metoda: 'GET', naglowki: { 'x-sesja-pos': s2.poswiadczenie } }));
  assert.equal(po.headers.get('set-cookie'), null, 'po wyjściu nic się nie odnawia');
  assert.equal((await dane(po)).poswiadczen, undefined, 'i nie jest już właścicielem');
});

test('DT33. dwa zaproszenia naraz (komputer i telefon): każde otwiera raz i niezależnie; cudzy żeton, zepsuty wpis i wpis ponad granicą nie zapraszają; dawny kształt dalej działa', async () => {
  const za = new Date(Date.now() + 3600e3).toISOString();
  const nowy = () => b64uZ(crypto.getRandomValues(new Uint8Array(32)));
  const [komputer, telefon, piaty] = [nowy(), nowy(), nowy()];
  const lista = [
    { skrot: await skrot(komputer), wazne_do: za },
    { skrot: 'nie-odcisk', wazne_do: za },
    { skrot: await skrot(telefon), wazne_do: za },
    { skrot: await skrot(nowy()), wazne_do: za },
    { skrot: await skrot(piaty), wazne_do: za }, // piąty wpis: ponad ZAPROSZEN_NAJWYZEJ
  ];
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: JSON.stringify(lista) });
  const link = (zeton, ip = '192.0.2.33') => obiekt.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: zeton }, naglowki: { 'x-ip': ip } }));

  assert.equal((await link(piaty)).status, 403, 'wpis ponad granicą nie zaprasza');
  assert.equal((await link(nowy())).status, 403, 'cudzy żeton nic');
  const k = await link(komputer);
  assert.equal(k.status, 200, JSON.stringify(await k.clone().json()));
  assert.equal((await link(komputer)).status, 403, 'link komputera drugi raz nic');
  const t = await link(telefon);
  assert.equal(t.status, 200, 'link telefonu działa po użyciu linku komputera');
  assert.equal((await link(telefon)).status, 403);
  assert.equal(poswiadczeniaWMiejscu(obiekt), 2, 'dwa wejścia: komputer i telefon');

  // dawny kształt: jeden obiekt
  const jeden = nowy();
  const { obiekt: o2 } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: JSON.stringify({ skrot: await skrot(jeden), wazne_do: za }) });
  assert.equal((await o2.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: jeden } }))).status, 200);
  // lista pusta albo zepsuta: nikt nie wchodzi
  for (const zle of ['[]', '[null, 5, "x"]', '{"skrot":1}', 'nie-json']) {
    const { obiekt: o3 } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: zle });
    assert.equal((await o3.fetch(zad('/api/drzwi/link', { cialo: { zaproszenie: jeden } }))).status, 403, zle);
  }
});

// --- 8 XII 2026 wieczorem: niezależny atak na wejście z linku (sprawdziany pomocnika, przeniesione tutaj) ---------------
// Każdy z nich łapał mutanta, którego wcześniejsze sprawdziany przepuszczały, albo dziurę D1–D4 z raportu ataku.
const UZYTE_ZAPROSZENIA = 'drzwi:zaproszenia-uzyte';
const nowyZeton = () => b64uZ(crypto.getRandomValues(new Uint8Array(32)));
const wpisZaproszenia = async (zeton, ms = 3600e3) => ({ skrot: await skrot(zeton), wazne_do: new Date(Date.now() + ms).toISOString() });
const jednoZaproszenie = async (zeton) => ({ ZAPROSZENIE_WLASCICIELA: JSON.stringify(await wpisZaproszenia(zeton)) });
const linkiem = (o, zeton, { kto = '', naglowki = {} } = {}) => o.fetch(zad('/api/drzwi/link', { kto, naglowki, cialo: { zaproszenie: zeton } }));
const zTejStrony = (ciastko, inne = {}) => ({ cookie: ciastko, origin: ADRES, 'sec-fetch-site': 'same-origin', ...inne });
const ciastkoZ = (odp) => odp.headers.get('set-cookie').split(';')[0];
const posZCiastkaMiejsca = async (obiekt, naglowek) => (await dane(await pytajOSesje(obiekt, [zetonZCiastka(naglowek)]))).poswiadczenie;
const wlascicielZCiastka = async (s, c) => (await dane(await s.we('/api/drzwi/stan', { cookie: c, 'sec-fetch-site': 'same-origin' }))).poswiadczen !== undefined;

test('DT34. bliźniak wejścia (D1, D1b): sesja właściciela nie położy drugiego poświadczenia, a gdy dwa żywe niosą ten sam skrót, żadne nie otwiera; odłożenie i wyjście zamykają skradzione ciastko', async () => {
  const zeton = nowyZeton();
  const s = await stosBezSekretu(await jednoZaproszenie(zeton));
  const o = await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: zeton, nazwa: 'wejście z linku (Windows)' });
  assert.equal(o.status, 200);
  const c = ciastkoZ(o);
  const idOryg = (await dane(o)).rzecz;
  const oryg = s.obiekt.srod.rzecz(idOryg);
  // złodziej z kopią ciastka (albo skrypt spod /dom/) próbuje położyć bliźniaka zwykłym ruchem: odmowa
  const r = await dane(await s.we('/api/srodowisko/ruch', { cookie: c, origin: ADRES }, { op: 'dt34-bliznak', co: 'poloz', rodzaj: 'poswiadczenie/1', obszar: oryg.obszar, cechy: { ...oryg.cechy } }));
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 200));
  assert.equal(r.status, 403);
  // druga zapora: bliźniak, który i tak leży (dane sprzed 8 XII), zamyka oba wejścia zamiast trzymać ciastko przy życiu
  const b = await s.obiekt.srod.ruch('jozz', { op: 'dt34-dane', co: 'poloz', rodzaj: 'poswiadczenie/1', obszar: oryg.obszar, cechy: { ...oryg.cechy, nazwa: 'telefon', poswiadczenie: 'X'.repeat(22) } }, { drzwi: Z_DRZWI });
  assert.equal(b.ok, true, JSON.stringify(b));
  assert.equal(await wlascicielZCiastka(s, c), false, 'dwa żywe poświadczenia z tym samym skrótem nie otwierają nic');
  await s.obiekt.srod.ruch('jozz', { op: 'dt34-sprzatnij', co: 'odloz', rzecz: b.rzecz, wersja: 'dowolna' });
  assert.equal(await wlascicielZCiastka(s, c), true, 'kontrola: bez bliźniaka ciastko znowu otwiera');
  // właściciel odkłada wejście: skradzione ciastko jest martwe i nie dostaje odnowienia
  assert.equal((await s.obiekt.srod.ruch('jozz', { op: 'dt34-odloz', co: 'odloz', rzecz: idOryg, wersja: 'dowolna', powod: 'skradzione' })).ok, true);
  const po = await s.we('/api/drzwi/stan', { cookie: c, 'sec-fetch-site': 'same-origin' });
  assert.equal((await dane(po)).poswiadczen, undefined);
  assert.equal(po.headers.get('set-cookie'), null);
});

test('DT35. odcięcia nie da się odwrócić ręką (D2, D2b): odłożonego wejścia nie przywróci ani nie cofnie nikt, także właściciel, a cofnięcie wyjścia i przyjęcie propozycji poświadczenia to odmowa', async () => {
  const [z1, z2] = [nowyZeton(), nowyZeton()];
  const s = await stosBezSekretu({ ZAPROSZENIE_WLASCICIELA: JSON.stringify([await wpisZaproszenia(z1), await wpisZaproszenia(z2)]) });
  const o = await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: z1 });
  const skradzione = ciastkoZ(o);
  const id = (await dane(o)).rzecz;
  // wyjście z tej przeglądarki, potem próba cofnięcia aktu wyjścia
  assert.equal((await s.we('/api/drzwi/wyjdz', zTejStrony(skradzione), {})).status, 200);
  assert.equal(await wlascicielZCiastka(s, skradzione), false);
  const cof = await s.obiekt.srod.ruch('jozz', { op: 'dt35-cofnij', co: 'cofnij', rzecz: id, wersja: 'dowolna' });
  assert.equal(cof.ok, false, JSON.stringify(cof).slice(0, 200));
  assert.equal(await wlascicielZCiastka(s, skradzione), false, 'cofnięcie wyjścia nie wskrzesza ciastka');
  // odłożenie (ręką właściciela wolno), potem przywrócenie z nowej sesji właściciela (skrypt spod /dom/ w czasie wizyty)
  assert.equal((await s.obiekt.srod.ruch('jozz', { op: 'dt35-odloz', co: 'odloz', rzecz: id, wersja: 'dowolna' })).ok, true);
  const nowe = ciastkoZ(await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: z2 }));
  const p = await dane(await s.we('/api/srodowisko/ruch', zTejStrony(nowe), { op: 'dt35-przywroc', co: 'przywroc', rzecz: id, wersja: 'dowolna' }));
  assert.equal(p.ok, false, JSON.stringify(p).slice(0, 200));
  assert.equal(p.status, 403);
  assert.equal((await s.obiekt.srod.ruch('jozz', { op: 'dt35-przywroc-klucz', co: 'przywroc', rzecz: id, wersja: 'dowolna' })).ok, false, 'także właściciel kluczem');
  // zmiana żywego wejścia ręką (np. pokolenie w dół) też nie przechodzi
  const zywe = s.obiekt.srod.wszystkie({ rodzaj: 'poswiadczenie/1' })[0];
  const zm = await s.obiekt.srod.ruch('jozz', { op: 'dt35-zmien', co: 'poloz', rzecz: zywe.id, wersja: zywe.wersja, rodzaj: 'poswiadczenie/1', obszar: zywe.obszar, cechy: { ...zywe.cechy, nazwa: 'inna nazwa' } });
  assert.equal(zm.ok, false);
  // cofnięcie gestu, w którym właściciel odłożył urządzenie, też go nie przywróci (ruch zbiorczy idzie inną drogą zapisu)
  assert.equal((await s.obiekt.srod.ruch('jozz', { op: 'dt35-odloz-gest', gest: 'gestdt35a', co: 'odloz', rzecz: zywe.id, wersja: 'dowolna' })).ok, true);
  const cg = await s.obiekt.srod.ruch('jozz', { op: 'dt35-cofnij-gest', co: 'cofnij-gest', cofany: 'gestdt35a' });
  assert.equal(cg.ok, false, JSON.stringify(cg).slice(0, 200));
  assert.equal(s.obiekt.srod.rzecz(zywe.id).odlozone, true);
});

test('DT36. odłożenie urządzenia przechodzi także przy wyczerpanym limicie doby (D4); inne zapisy dalej czekają na północ, a wyjście działa', async () => {
  const zeton = nowyZeton();
  const s = await stosBezSekretu(await jednoZaproszenie(zeton));
  const o = await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: zeton });
  const skradzione = ciastkoZ(o);
  const id = (await dane(o)).rzecz;
  s.obiekt.budzet.przekroczony = () => true;
  const klucz = { authorization: 'Bearer ' + KLUCZ_WLASCICIELA, origin: ADRES };
  const inny = await s.we('/api/srodowisko/ruch', klucz, { op: 'dt36-inny', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'x' } });
  assert.equal(inny.status, 429, 'zwykły zapis dalej odbija się o bezpiecznik');
  const odl = await s.we('/api/srodowisko/ruch', klucz, { op: 'dt36-odloz', co: 'odloz', rzecz: id, wersja: 'dowolna', powod: 'skradzione' });
  assert.equal(odl.status, 200, JSON.stringify(await odl.clone().json()).slice(0, 200));
  assert.equal(await wlascicielZCiastka(s, skradzione), false, 'skradzione ciastko odcięte mimo limitu');
  // agent nie korzysta z wyjątku
  const z2 = nowyZeton();
  const s2 = await stosBezSekretu(await jednoZaproszenie(z2));
  const id2 = (await dane(await s2.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: z2 }))).rzecz;
  s2.obiekt.budzet.przekroczony = () => true;
  assert.equal((await s2.obiekt.fetch(zad('/api/srodowisko/ruch', { kto: 'agent-probny', cialo: { op: 'dt36-agent', co: 'odloz', rzecz: id2, wersja: 'dowolna' } }))).status, 429);
});

test('DT37. link otwarty przez już wpuszczoną przeglądarkę nie zużywa żetonu (D3/D8: to link dla drugiego urządzenia), a właściciel z kluczem niczego nim nie zakłada', async () => {
  const [x, y] = [nowyZeton(), nowyZeton()];
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ZAPROSZENIE_WLASCICIELA: JSON.stringify([await wpisZaproszenia(x), await wpisZaproszenia(y)]) });
  const pos = await posZCiastkaMiejsca(obiekt, (await linkiem(obiekt, x)).headers.get('set-cookie'));
  const juz = await linkiem(obiekt, y, { kto: 'jozz', naglowki: { 'x-sesja-pos': pos } });
  assert.equal((await dane(juz)).skutek, 'juz_wpuszczony');
  assert.equal(juz.headers.get('set-cookie'), null);
  const klucz = await linkiem(obiekt, y, { kto: 'jozz' });
  assert.equal((await dane(klucz)).skutek, 'juz_wpuszczony');
  assert.equal(poswiadczeniaWMiejscu(obiekt), 1, 'nic nowego nie powstało');
  assert.equal((await linkiem(obiekt, y)).status, 200, 'telefon dalej wchodzi swoim linkiem');
});

test('DT38. wyścigi i błędy zapisu przy linku: dwie karty naraz to jedno wejście; odmowa i wyjątek zapisu oddają zaproszenie; bezpiecznik odmawia przed zużyciem', async () => {
  const spowolnij = (ctx, ms = 20) => { const get = ctx.storage.get; ctx.storage.get = async (k) => { const v = await get(k); if (k === UZYTE_ZAPROSZENIA) await new Promise((r) => setTimeout(r, ms)); return v; }; };
  // dwie karty naraz
  const z1 = nowyZeton();
  const m1 = miejsce({ SEKRET_SESJI: undefined, ...(await jednoZaproszenie(z1)) });
  spowolnij(m1.ctx);
  const [a, b] = await Promise.all([linkiem(m1.obiekt, z1), linkiem(m1.obiekt, z1)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 403]);
  assert.equal(poswiadczeniaWMiejscu(m1.obiekt), 1);
  assert.equal([a, b].filter((o) => o.headers.get('set-cookie')).length, 1, 'jedno ciastko');
  // zapis odmawia, potem rzuca wyjątkiem: zaproszenie wraca za każdym razem
  const z2 = nowyZeton();
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined, ...(await jednoZaproszenie(z2)) });
  const ruch = obiekt.srod.ruch.bind(obiekt.srod);
  obiekt.srod.ruch = async () => ({ ok: false, status: 422, blad: 'udawana odmowa' });
  const o1 = await linkiem(obiekt, z2);
  assert.equal(o1.status, 422);
  assert.equal(o1.headers.get('set-cookie'), null);
  obiekt.srod.ruch = async () => { throw new Error('udawany błąd bazy'); };
  assert.equal((await linkiem(obiekt, z2)).status, 500);
  obiekt.srod.ruch = ruch;
  assert.equal(poswiadczeniaWMiejscu(obiekt), 0);
  assert.equal((await linkiem(obiekt, z2)).status, 200, 'zaproszenie wróciło');
  // bezpiecznik: 429 przed zużyciem, potem zaproszenie dalej działa
  const z3 = nowyZeton();
  const m3 = miejsce({ SEKRET_SESJI: undefined, ...(await jednoZaproszenie(z3)) });
  const pp = m3.obiekt.budzet.przekroczony.bind(m3.obiekt.budzet);
  m3.obiekt.budzet.przekroczony = () => true;
  assert.equal((await linkiem(m3.obiekt, z3)).status, 429);
  assert.equal(poswiadczeniaWMiejscu(m3.obiekt), 0);
  m3.obiekt.budzet.przekroczony = pp;
  assert.equal((await linkiem(m3.obiekt, z3)).status, 200);
});

test('DT39. identyfikator wejścia z linku brzmi w drzwiach jak nieznany: w wejdz (kubełek adresu, nie poświadczenia) i w potwierdzeniu nowego urządzenia z samej sesji', async () => {
  const zeton = nowyZeton();
  const s = await stosBezSekretu(await jednoZaproszenie(zeton));
  const o = await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: zeton });
  const c = ciastkoZ(o);
  const id = s.obiekt.srod.rzecz((await dane(o)).rzecz).cechy.poswiadczenie;
  const t = await telefon();
  const z = await dane(await s.obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
  const we = await s.obiekt.fetch(zad('/api/drzwi/wejdz', { naglowki: { 'x-ip': '203.0.113.70' }, cialo: { wyzwanie: z.wyzwanie, poswiadczenie: id, ...(await t.wejdz(z.wyzwanie, { licznik: 1 })) } }));
  assert.equal(we.status, 401);
  assert.equal((await dane(we)).blad, 'to poświadczenie nie otwiera tych drzwi');
  assert.equal([...(s.obiekt._drzwiKubelki || new Map()).keys()].filter((k) => k.startsWith('pos:')).length, 0, 'próba w kubełku adresu, nie poświadczenia');
  const zz = await dane(await s.we('/api/drzwi/zacznij', zTejStrony(c), { cel: 'zaloz' }));
  assert.equal(zz.potwierdz, true);
  const nowy = await telefon(), dowolny = await telefon();
  const r = await s.we('/api/drzwi/zapisz', zTejStrony(c), { wyzwanie: zz.wyzwanie, nazwa: 'obcy', ...nowy.zaloz(zz.wyzwanie), potwierdzenie: { poswiadczenie: id, ...(await dowolny.wejdz(zz.wyzwanie, { licznik: 1 })) } });
  assert.equal(r.status, 403);
  assert.match((await dane(r)).blad, /z samej sesji nowe urządzenie dodaje się po dotknięciu/);
  assert.equal(poswiadczeniaWMiejscu(s.obiekt), 1);
});

test('DT40. odnowienie: tylko właściciel z ciastka, z tym samym pokoleniem (także po wyjściu i ponownym wejściu dotknięciem)', async () => {
  const zeton = nowyZeton();
  const m1 = miejsce({ SEKRET_SESJI: undefined, ...(await jednoZaproszenie(zeton)) });
  const pos = await posZCiastkaMiejsca(m1.obiekt, (await linkiem(m1.obiekt, zeton)).headers.get('set-cookie'));
  assert.equal(m1.obiekt._poswiadczenieZyje(pos), true);
  const agent = await m1.obiekt.fetch(zad('/api/drzwi/stan', { kto: 'agent-probny', metoda: 'GET', naglowki: { 'x-sesja-pos': pos } }));
  assert.equal(agent.headers.get('set-cookie'), null, 'agent z żywym x-sesja-pos nie dostaje ciastka właściciela');
  // pokolenie 1: wejście dotknięciem, wyjście, wejście jeszcze raz, odnowienie
  const { obiekt } = miejsce({ SEKRET_SESJI: undefined });
  const t = await telefon();
  const z = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { kto: 'jozz', cialo: { cel: 'zaloz' } })));
  assert.equal((await dane(await obiekt.fetch(zad('/api/drzwi/zapisz', { kto: 'jozz', cialo: { wyzwanie: z.wyzwanie, nazwa: 'telefon', ...t.zaloz(z.wyzwanie) } })))).ok, true);
  const wejdz = async (licznik) => {
    const w = await dane(await obiekt.fetch(zad('/api/drzwi/zacznij', { cialo: { cel: 'wejdz' } })));
    return obiekt.fetch(zad('/api/drzwi/wejdz', { cialo: { wyzwanie: w.wyzwanie, poswiadczenie: t.id, ...(await t.wejdz(w.wyzwanie, { licznik })) } }));
  };
  const pos0 = await posZCiastkaMiejsca(obiekt, (await wejdz(1)).headers.get('set-cookie'));
  assert.equal((await obiekt.fetch(zad('/api/drzwi/wyjdz', { kto: 'jozz', naglowki: { 'x-sesja-pos': pos0 }, cialo: {} }))).status, 200);
  const pos1 = await posZCiastkaMiejsca(obiekt, (await wejdz(2)).headers.get('set-cookie'));
  assert.match(pos1, /~1$/);
  const o = await obiekt.fetch(zad('/api/drzwi/stan', { kto: 'jozz', metoda: 'GET', naglowki: { 'x-sesja-pos': pos1 } }));
  assert.equal((await dane(o)).sesja_odnowiona, true);
  const pos2 = await posZCiastkaMiejsca(obiekt, o.headers.get('set-cookie'));
  assert.equal(pos2, pos1, 'odnowiona sesja niesie to samo pokolenie');
  assert.equal(obiekt._poswiadczenieZyje(pos2), true);
});

test('DT41. obszar Drzwi jest zawsze zamknięty (Q3): sesja ani klucz właściciela nie otworzą go, nie przeniosą ani nie zmienią; obcy dalej nie widzi poświadczeń', async () => {
  const zeton = nowyZeton();
  const s = await stosBezSekretu(await jednoZaproszenie(zeton));
  const c = ciastkoZ(await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: zeton }));
  const idDrzwi = s.obiekt.rdzen.meta('obszar_drzwi');
  const drzwi = s.obiekt.srod.rzecz(idDrzwi);
  const zmiany = [
    { ...drzwi.cechy, widzi: 'wszyscy' },
    { ...drzwi.cechy, nazwa: 'Drzwi otwarte' },
  ];
  for (const [i, cechy] of zmiany.entries()) {
    const zSesji = await dane(await s.we('/api/srodowisko/ruch', zTejStrony(c), { op: 'dt41-sesja-' + i, co: 'poloz', rzecz: idDrzwi, wersja: 'dowolna', rodzaj: 'obszar/1', obszar: drzwi.obszar ?? null, cechy }));
    assert.equal(zSesji.status, 403, JSON.stringify(zSesji).slice(0, 200));
    const kluczem = await s.obiekt.srod.ruch('jozz', { op: 'dt41-klucz-' + i, co: 'poloz', rzecz: idDrzwi, wersja: 'dowolna', rodzaj: 'obszar/1', obszar: drzwi.obszar ?? null, cechy });
    assert.equal(kluczem.status, 403, 'także kluczem właściciela');
  }
  // przeniesienie pod inny obszar
  const inny = await s.obiekt.srod.ruch('jozz', { op: 'dt41-inny', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'Jawny', widzi: 'wszyscy' } });
  assert.equal(inny.ok, true, JSON.stringify(inny));
  assert.equal((await s.obiekt.srod.ruch('jozz', { op: 'dt41-przenies', co: 'poloz', rzecz: idDrzwi, wersja: 'dowolna', rodzaj: 'obszar/1', obszar: inny.rzecz, cechy: drzwi.cechy })).status, 403);
  assert.deepEqual(s.obiekt.srod.rzecz(idDrzwi).cechy, drzwi.cechy, 'obszar Drzwi bez zmian');
  // obcy bez klucza nie widzi poświadczeń
  const obcy = await dane(await s.we('/api/srodowisko/spis?rodzaj=poswiadczenie/1'));
  assert.equal((obcy.rzeczy || []).length, 0, JSON.stringify(obcy).slice(0, 200));
});

test('DT42. wyjątek od limitu doby jest wąski: tylko odłożenie ŻYWEGO poświadczenia ręką właściciela; inne odłożenie, inny ruch na poświadczeniu i ciało z dwoma polami co dalej czekają na północ', async () => {
  const zeton = nowyZeton();
  const s = await stosBezSekretu(await jednoZaproszenie(zeton));
  const id = (await dane(await s.we('/api/drzwi/link', { origin: ADRES }, { zaproszenie: zeton }))).rzecz;
  const zwykla = await s.obiekt.srod.ruch('jozz', { op: 'dt42-zwykla', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'zwykła rzecz' } });
  assert.equal(zwykla.ok, true, JSON.stringify(zwykla));
  s.obiekt.budzet.przekroczony = () => true;
  const klucz = { authorization: 'Bearer ' + KLUCZ_WLASCICIELA, origin: ADRES };
  assert.equal((await s.we('/api/srodowisko/ruch', klucz, { op: 'dt42-odloz-zwykla', co: 'odloz', rzecz: zwykla.rzecz, wersja: 'dowolna' })).status, 429, 'odłożenie zwykłej rzeczy');
  assert.equal((await s.we('/api/srodowisko/ruch', klucz, { op: 'dt42-poloz-posw', co: 'poloz', rzecz: id, wersja: 'dowolna', rodzaj: 'poswiadczenie/1', cechy: {} })).status, 429, 'inny ruch na poświadczeniu');
  assert.equal((await s.we('/api/srodowisko/ruch', klucz, { op: 'dt42-gest', co: 'cofnij-gest', cofany: 'gestdt42aa', rzecz: id })).status, 429, 'cofnięcie gestu z polem rzecz');
  // surowe ciało z dwoma polami co: JSON.parse bierze ostatnie, tak samo w wyjątku i w trasie ruchu
  const surowe = `{"op":"dt42-dwa-co","co":"odloz","rzecz":"${id}","wersja":"dowolna","co":"poloz"}`;
  const dwa = await s.env.MIEJSCE.get('dom').fetch(new Request(ADRES + '/api/srodowisko/ruch', { method: 'POST', headers: { 'x-kto': 'jozz', 'x-origin': ADRES, 'content-type': 'application/json' }, body: surowe }));
  assert.equal(dwa.status, 429, 'dwa pola co');
  assert.ok(!s.obiekt.srod.rzecz(id).odlozone, 'poświadczenie nietknięte');
  // kontrola: samo odłożenie żywego poświadczenia przechodzi
  assert.equal((await s.we('/api/srodowisko/ruch', klucz, { op: 'dt42-odloz-posw', co: 'odloz', rzecz: id, wersja: 'dowolna' })).status, 200);
});
