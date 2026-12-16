// Rozmowa pod uwagą (9 XII 2026): odpowiedź agenta z pliku w Commons wraca pod uwagę Jozza w domu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import { sqlZNode } from './sql-node.mjs';
import { OBSERWATOR } from './obserwator.mjs';
import { TYLKO_PROPOZYCJA } from './srodowisko.mjs';
import { czytajPlik, dociagnij, rozmowa, zapiszOdpowiedzi, ADRES_ROZMOWY, CO_ILE_MS, KLUCZ_POBRANIA, REPO_ROZMOWY } from './rozmowa.mjs';

const ADRES = 'https://jaskinia.przyklad.test';
function miejsce(env = {}) {
  const kv = new Map();
  const ctx = { storage: { sql: sqlZNode(), put: async (k, v) => kv.set(k, v), get: async (k) => kv.get(k), delete: async (k) => kv.delete(k) } };
  return new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: undefined, ...env });
}
const zad = (sciezka, { kto = '', metoda = 'GET', cialo } = {}) => new Request(ADRES + sciezka, { method: metoda, headers: { 'x-kto': kto, 'x-origin': ADRES, 'content-type': 'application/json' }, body: cialo === undefined ? undefined : JSON.stringify(cialo) });
const oko = { twarz: 'jaskinia', wersja: 'v test', akt: 0, ekran: { szer: 1280, wys: 900, dotyk: false }, stan: { projekt: 'JV Web', uklad: 'Start', okno: 'Puls' } };
async function przygotuj(env) {
  const o = miejsce(env);
  await o.fetch(zad('/api/drzwi/stan'));
  const repo = await o.srod.ruch('jozz', { op: 'rz-repo-0001', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'projekt' } });
  const uwaga = await o.srod.ruch('jozz', { op: 'rz-uwaga-001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'to mnie uwiera: okno się nie przesuwa', dotyczy: [repo.rzecz], oko } });
  assert.equal(uwaga.ok, true, JSON.stringify(uwaga));
  return { o, repo: repo.rzecz, uwaga: uwaga.rzecz };
}
const plik = (odpowiada_na, od, tresc) => `---\nodpowiada_na: ${odpowiada_na}\nod: ${od}\n---\n${tresc}\n`;
// atrapa GitHuba: liczy pytania i oddaje katalog z podanymi plikami
function github(pliki, { repo = true, blad = null } = {}) {
  const f = async (url, init) => {
    f.pytan++;
    assert.equal(url, 'https://api.github.com/graphql');
    const z = JSON.parse(init.body);
    assert.deepEqual(z.variables, { owner: REPO_ROZMOWY.owner, nazwa: REPO_ROZMOWY.nazwa, wyrazenie: 'HEAD:' + REPO_ROZMOWY.katalog });
    if (blad) return new Response('{}', { status: blad });
    const entries = Object.entries(pliki).map(([name, text]) => ({ name, type: 'blob', object: { text, byteSize: text.length, isTruncated: false } }));
    return new Response(JSON.stringify({ data: { repository: repo ? { object: { entries } } : null } }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  f.pytan = 0;
  return f;
}

test('RZ1. plik odpowiedzi: nagłówek z odpowiada_na i od, potem treść; CRLF i BOM przechodzą, reszta mówi, co nie tak', () => {
  const id = 'a'.repeat(26);
  assert.deepEqual(czytajPlik(plik(id, 'Fable', 'Zrobione: okno przesuwa się całe.')), { odpowiada_na: id, od: 'Fable', tresc: 'Zrobione: okno przesuwa się całe.' });
  assert.deepEqual(czytajPlik('﻿' + plik(id, 'Opus Code', 'linia 1\nlinia 2').replace(/\n/g, '\r\n')).tresc, 'linia 1\nlinia 2');
  assert.equal(czytajPlik(plik(id, 'Fa<b>ble</b>', 'x')).od, 'Fabbleb', 'od bez znaków spoza liter, cyfr, spacji, kropki, podkreślnika i myślnika');
  for (const [zly, powod] of [['bez nagłówka', /nagłówka/], [plik('krotkie', 'Fable', 'x'), /odpowiada_na/], [plik(id, '', 'x'), /od:/], [plik(id, 'Fable', '   '), /pusta/], [plik(id, 'Fable', 'x'.repeat(4001)), /4000/], [null, /tekstem/]]) {
    assert.match(czytajPlik(zly).blad, powod);
  }
});

test('RZ2. odpowiedź z Commons wraca pod uwagę: slowo/1 z odpowiada_na, od i zrodlo, ręką obserwatora w obszarze Nowe; drugie dociągnięcie nie dokłada nic', async () => {
  const { o, uwaga, repo } = await przygotuj();
  const gh = github({ '2026-12-09-0010-fable-uwaga.md': plik(uwaga, 'Fable', 'Zrobione: okno przesuwa się całe.'), 'README.md': '# opis' });
  let w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(w.nowych, 1);
  assert.equal(w.plikow, 1, 'README się nie liczy');
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === uwaga);
  assert.equal(odp.length, 1);
  assert.equal(odp[0].utworzyl, OBSERWATOR);
  assert.equal(odp[0].obszar, o.rdzen.meta('obszar_nowe'));
  assert.equal(odp[0].cechy.od, 'Fable');
  assert.equal(odp[0].cechy.zrodlo, 'jaskinia/slowa/2026-12-09-0010-fable-uwaga.md');
  assert.deepEqual(odp[0].cechy.dotyczy, [repo], 'przy tej samej rzeczy co uwaga');
  // w ciągu 2 minut nie pyta GitHuba wcale
  w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() + 1000 });
  assert.equal(gh.pytan, 1);
  // po 2 minutach pyta, ale ten sam plik nie daje drugiej odpowiedzi
  w = await dociagnij(o, { fetchFn: gh, token: 't', teraz: Date.now() + CO_ILE_MS + 1000 });
  assert.equal(gh.pytan, 2);
  assert.equal(w.nowych, 0);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === uwaga).length, 1);
});

test('RZ3. pliki, które nie wskazują jego uwagi, nic nie kładą i stoją w odrzuconych z powodem', async () => {
  const { o, uwaga, repo } = await przygotuj();
  const agenta = await o.srod.ruch(OBSERWATOR, { op: 'rz-slowo-obs1', co: 'poloz', rodzaj: 'slowo/1', obszar: o.rdzen.meta('obszar_nowe'), cechy: { tresc: 'słowo automatu', dotyczy: [repo] } });
  assert.equal(agenta.ok, true, JSON.stringify(agenta));
  const gh = github({
    '1-nieznana.md': plik('z'.repeat(26), 'Fable', 'x'),
    '2-do-slowa-automatu.md': plik(agenta.rzecz, 'Fable', 'x'),
    '3-zly.md': 'bez nagłówka',
    '4-dobra.md': plik(uwaga, 'Opus Code', 'ok'),
  });
  const w = await dociagnij(o, { fetchFn: gh, token: 't' });
  assert.equal(w.nowych, 1);
  assert.deepEqual(w.odrzucone.map((x) => x.plik), ['1-nieznana.md', '2-do-slowa-automatu.md', '3-zly.md']);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na).length, 1);
});

test('RZ4. bez klucza, bez wstępu do repozytorium, przy błędzie GitHuba i ponad limitem doby trasa mówi wprost, czemu nic nie przyszło', async () => {
  const { o } = await przygotuj();
  let w = await dociagnij(o, { token: null });
  assert.equal(w.ok, false);
  assert.match(w.blad, /nie ma klucza/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  w = await dociagnij(o, { fetchFn: github({}, { repo: false }), token: 't' });
  assert.match(w.blad, /nie widzi repozytorium/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  w = await dociagnij(o, { fetchFn: github({}, { blad: 401 }), token: 't' });
  assert.match(w.blad, /401/);
  o.rdzen.ustawMeta(KLUCZ_POBRANIA, '');
  o.budzet.przekroczony = () => true;
  const gh = github({});
  w = await dociagnij(o, { fetchFn: gh, token: 't' });
  assert.match(w.blad, /limit/);
  assert.equal(gh.pytan, 0, 'ponad limitem nie pyta GitHuba');
});

test('RZ5. trasa domu: gość i właściciel dostają jego uwagi z odpowiedziami (najnowsza uwaga pierwsza, odpowiedzi od najstarszej) i to, kiedy ostatnio dociągnięto', async () => {
  const { o, uwaga, repo } = await przygotuj({ GITHUB_DANE_TOKEN: 'token-proba' });
  const druga = await o.srod.ruch('jozz', { op: 'rz-uwaga-002', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'druga uwaga', dotyczy: [repo] } });
  const gh = github({ 'a.md': plik(uwaga, 'Fable', 'pierwsza odpowiedź'), 'b.md': plik(uwaga, 'Opus Code', 'druga odpowiedź') });
  const stary = globalThis.fetch;
  globalThis.fetch = gh;
  try {
    for (const kto of ['', 'jozz']) {
      const d = await (await o.fetch(zad(ADRES_ROZMOWY, { kto }))).json();
      assert.equal(d.ok, true, JSON.stringify(d));
      assert.deepEqual(d.uwagi.map((u) => u.id), [druga.rzecz, uwaga], `kto="${kto}": najnowsza pierwsza`);
      const u = d.uwagi[1];
      assert.equal(u.projekt, 'JV Web');
      assert.equal(u.okno, 'Puls');
      assert.deepEqual(u.odpowiedzi.map((x) => [x.od, x.tresc]), [['Fable', 'pierwsza odpowiedź'], ['Opus Code', 'druga odpowiedź']]);
      assert.equal(d.pobrano.ok, true);
    }
    assert.equal(gh.pytan, 1, 'dwa otwarcia w ciągu 2 minut: jedno pytanie do GitHuba');
  } finally { globalThis.fetch = stary; }
});

// --- droga z akcji: workflow prywatnego Commons wysyła pliki z tokenem OIDC GitHuba (oidc.mjs) ----------------------------
import { przyjmijZAkcji } from './rozmowa.mjs';
import { WYSTAWCA, REPOZYTORIUM, WORKFLOW, ADRES_KLUCZY, NAJSTARSZY_S, ID_REPOZYTORIUM, ID_WLASCICIELA } from './oidc.mjs';
import worker from './index.mjs';

const b64u = (u8) => Buffer.from(u8).toString('base64url');
async function wystawca(kid = 'k1') {
  const para = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', para.publicKey)), kid };
  const podpisz = async (roszczenia, { naglowek = { alg: 'RS256', kid, typ: 'JWT' }, klucz = para.privateKey } = {}) => {
    const h = b64u(Buffer.from(JSON.stringify(naglowek))), p = b64u(Buffer.from(JSON.stringify(roszczenia)));
    const s = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', klucz, new TextEncoder().encode(h + '.' + p)));
    return h + '.' + p + '.' + b64u(s);
  };
  return { jwk, podpisz, prywatny: para.privateKey };
}
const dobre = (teraz = Date.now(), inne = {}) => ({ iss: WYSTAWCA, aud: ADRES, repository: REPOZYTORIUM, repository_owner: 'Jozzpoly', repository_id: ID_REPOZYTORIUM, repository_owner_id: ID_WLASCICIELA, event_name: 'push', ref: 'refs/heads/main', job_workflow_ref: WORKFLOW,
  iat: Math.floor(teraz / 1000) - 5, nbf: Math.floor(teraz / 1000) - 5, exp: Math.floor(teraz / 1000) + 300, jti: crypto.randomUUID(), run_id: '4242', ...inne });
function jwks(klucze) {
  const f = async (url) => { f.pytan++; assert.equal(url, ADRES_KLUCZY); return new Response(JSON.stringify({ keys: klucze }), { status: 200 }); };
  f.pytan = 0;
  return f;
}

test('RZ6. workflow Commons z ważnym tokenem kładzie odpowiedź; ten sam token drugi raz to 409, nowy token z tym samym plikiem nie dokłada nic', async () => {
  const { o, uwaga } = await przygotuj();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/2026-12-09-001000-fable-x.md', tekst: plik(uwaga, 'Fable', 'Zrobione z akcji.') }];
  const token = await gh.podpisz(dobre());
  let w = await przyjmijZAkcji(o, { oidc: token, pliki }, { fetchFn: f, odbiorca: ADRES });
  assert.equal(w.status, 200, JSON.stringify(w));
  assert.equal(w.nowych, 1);
  const odp = o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((s) => s.cechy.odpowiada_na === uwaga);
  assert.deepEqual(odp.map((s) => [s.cechy.od, s.cechy.tresc, s.utworzyl]), [['Fable', 'Zrobione z akcji.', OBSERWATOR]]);
  w = await przyjmijZAkcji(o, { oidc: token, pliki }, { fetchFn: f, odbiorca: ADRES });
  assert.equal(w.status, 409, 'jti drugi raz');
  w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre()), pliki }, { fetchFn: f, odbiorca: ADRES });
  assert.equal(w.status, 200);
  assert.equal(w.nowych, 0, 'ten sam plik: bez drugiej odpowiedzi');
  assert.equal(f.pytan, 1, 'klucze GitHuba pamiętane');
  const r = rozmowa(o, 'jozz');
  assert.equal(r.z_akcji.ok, true);
  assert.equal(r.z_akcji.przebieg, '4242', 'właściciel widzi przebieg');
  assert.deepEqual(Object.keys(rozmowa(o).z_akcji).sort(), ['kiedy', 'ok'], 'gość widzi tylko, czy i kiedy (atak D4)');
});

test('RZ7. token, który nie jest z tego workflowu na main prywatnego Commons, nie kładzie nic (każde roszczenie osobno, podpis, alg, kid)', async () => {
  const { o, uwaga } = await przygotuj();
  const gh = await wystawca(), obcy = await wystawca('k1');
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a.md', tekst: plik(uwaga, 'Fable', 'x') }];
  const teraz = Date.now(), s = Math.floor(teraz / 1000);
  const zle = [
    ['inny wystawca', dobre(teraz, { iss: 'https://evil.example' }), /wystawca/],
    ['inny odbiorca', dobre(teraz, { aud: 'sts.amazonaws.com' }), /aud/],
    ['wspólna nazwa zamiast adresu domu', dobre(teraz, { aud: 'jaskinia-rozmowa' }), /aud/],
    ['inny dom (podgląd)', dobre(teraz, { aud: 'https://abc-jaskinia.jozzpoly.workers.dev' }), /aud/],
    ['inny identyfikator repozytorium', dobre(teraz, { repository_id: '1' }), /identyfikator/],
    ['inny identyfikator właściciela', dobre(teraz, { repository_owner_id: '2' }), /identyfikator/],
    ['inne zdarzenie', dobre(teraz, { event_name: 'pull_request_target' }), /zdarzenia/],
    ['inne repozytorium', dobre(teraz, { repository: 'Jozzpoly/Jaskinia' }), /repozytorium/],
    ['inny właściciel', dobre(teraz, { repository_owner: 'evil' }), /repozytorium/],
    ['inna gałąź', dobre(teraz, { ref: 'refs/heads/zly' }), /main/],
    ['inny workflow', dobre(teraz, { job_workflow_ref: 'Jozzpoly/Jozz-Commons/.github/workflows/inny.yml@refs/heads/main' }), /workflowu/],
    ['workflow z innej gałęzi', dobre(teraz, { job_workflow_ref: WORKFLOW.replace('refs/heads/main', 'refs/heads/zly') }), /workflowu/],
    ['przeterminowany', dobre(teraz, { exp: s - 1 }), /przeterminowany/],
    ['za stary', dobre(teraz, { iat: s - NAJSTARSZY_S - 5 }), /za stary/],
    ['z przyszłości', dobre(teraz, { iat: s + 600 }), /za stary albo z przyszłości/],
    ['bez jti', dobre(teraz, { jti: undefined }), /jti/],
  ];
  for (const [co, roszczenia, powod] of zle) {
    const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(roszczenia), pliki }, { fetchFn: f, teraz, odbiorca: ADRES });
    assert.equal(w.status, 401, co);
    assert.match(w.blad, powod, co);
  }
  // podpis innym kluczem z tym samym kid, alg none, HS256, podmieniona treść, nieznany kid
  assert.match((await przyjmijZAkcji(o, { oidc: await obcy.podpisz(dobre(teraz)), pliki }, { fetchFn: f, teraz, odbiorca: ADRES })).blad, /podpis/);
  const [h, p] = (await gh.podpisz(dobre(teraz))).split('.');
  const bezPodpisu = b64u(Buffer.from(JSON.stringify({ alg: 'none', kid: 'k1' }))) + '.' + p + '.';
  assert.match((await przyjmijZAkcji(o, { oidc: bezPodpisu, pliki }, { fetchFn: f, teraz, odbiorca: ADRES })).blad, /RS256/);
  assert.match((await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(teraz), { naglowek: { alg: 'HS256', kid: 'k1' } }), pliki }, { fetchFn: f, teraz, odbiorca: ADRES })).blad, /RS256/);
  const podmieniona = (await gh.podpisz(dobre(teraz))).split('.');
  podmieniona[1] = b64u(Buffer.from(JSON.stringify(dobre(teraz, { repository: 'Jozzpoly/Jozz-Commons', ref: 'refs/heads/main', run_id: 'inny' }))));
  assert.match((await przyjmijZAkcji(o, { oidc: podmieniona.join('.'), pliki }, { fetchFn: f, teraz, odbiorca: ADRES })).blad, /podpis/);
  assert.match((await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(teraz), { naglowek: { alg: 'RS256', kid: 'nieznany' } }), pliki }, { fetchFn: f, teraz, odbiorca: ADRES })).blad, /nieznany klucz/);
  assert.equal(o.srod.spis({ rodzaj: 'slowo/1', limit: 50 }).filter((x) => x.cechy.odpowiada_na).length, 0, 'nic nie powstało');
  assert.ok(f.pytan <= 2, 'nieznany kid odświeża klucze najwyżej raz na minutę: ' + f.pytan);
  void h;
});

test('RZ8. ścieżki spoza jaskinia/slowa/, README, za dużo plików i za długi tekst odbijają się, zanim dom zapyta GitHuba o klucze', async () => {
  const { o, uwaga } = await przygotuj();
  const f = jwks([]);
  const tekst = plik(uwaga, 'Fable', 'x');
  for (const [pliki, status] of [
    [[{ sciezka: 'jaskinia/slowa/../sekret.md', tekst }], 400],
    [[{ sciezka: 'glos-jozza/x.md', tekst }], 400],
    [[{ sciezka: 'jaskinia/slowa/README.md', tekst }], 400],
    [[{ sciezka: 'jaskinia/slowa/a.txt', tekst }], 400],
    [Array.from({ length: 301 }, (_, i) => ({ sciezka: `jaskinia/slowa/${i}.md`, tekst })), 413],
    [[{ sciezka: 'jaskinia/slowa/a.md', tekst: 'x'.repeat(8001) }], 413],
  ]) {
    const w = await przyjmijZAkcji(o, { oidc: 'a.b.c', pliki }, { fetchFn: f, odbiorca: ADRES });
    assert.equal(w.status, status, JSON.stringify(w));
  }
  assert.equal(f.pytan, 0);
});

test('RZ9. front domu przepuszcza bez klucza tylko POST na trasę rozmowy (dalej sprawdza token Miejsce); każdy inny zapis bez klucza dalej jest odmową frontu', async () => {
  const o = miejsce();
  const env = { WLASCICIEL: 'jozz', KLUCZE: JSON.stringify({}), MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => o.fetch(z) }) }, ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const post = (sciezka, cialo) => worker.fetch(new Request(ADRES + sciezka, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADRES }, body: JSON.stringify(cialo) }), env);
  const w = await post(ADRES_ROZMOWY, { oidc: 'zly', pliki: [] });
  assert.equal(w.status, 401);
  assert.match((await w.json()).blad, /token/, 'odmowa z Miejsca (token), nie z frontu (klucz)');
  const inny = await post('/api/srodowisko/ruch', { op: 'rz9-proba-01', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'x' } });
  assert.equal(inny.status, 401);
  assert.match((await inny.json()).blad, /potrzebny jest klucz/);
});

test('RZ10. odpowiedzi nie czekają, gdy obserwator zużył swój udział w dobie (8 XII wieczorem: pierwsze liczenie commitów), ale stają przed 80% dobowego limitu: ostatnia piąta zostaje jego ręce', async () => {
  const { o, uwaga } = await przygotuj();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  // baza w Node nie liczy zapisanych wierszy, więc stan doby podstawiamy wprost: udział automatu (60%) zużyty, dom przy 70%
  let zapisane = 700;
  o.budzet.limit = 1000;
  o.budzet.dzis = () => ({ dzien: 'proba', czytane: 0, zapisane });
  assert.equal(o.budzet.automatMaDosc(), true, 'kontrola: automat ma dość');
  let w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre()), pliki: [{ sciezka: 'jaskinia/slowa/rz10-a.md', tekst: plik(uwaga, 'Fable', 'mimo faktów') }] }, { fetchFn: f, odbiorca: ADRES });
  assert.equal(w.nowych, 1, JSON.stringify(w));
  // dom przy 80% dobowego limitu: odpowiedzi czekają, a ręka właściciela pisze dalej
  zapisane = 800;
  w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre()), pliki: [{ sciezka: 'jaskinia/slowa/rz10-b.md', tekst: plik(uwaga, 'Fable', 'za dużo') }] }, { fetchFn: f, odbiorca: ADRES });
  assert.equal(w.nowych, 0);
  assert.match(w.odrzucone[0].blad, /80% dobowego limitu/);
  assert.equal(o.budzet.przekroczony(), false, 'właściciel ma jeszcze swoją piątą');
});

test('RZ12. „ktoś bierze i to widać”: odpowiedź ze stanem mówi przy jego słowie, kto je wziął; najnowszy stan wygrywa, zły stan odpada', async () => {
  const { o, uwaga } = await przygotuj();
  const zStanem = (nazwa, od, stan, tresc = '') => ({ sciezka: `jaskinia/slowa/${nazwa}.md`, tekst: `---\nodpowiada_na: ${uwaga}\nod: ${od}\nstan: ${stan}\n---\n${tresc}\n` });
  assert.deepEqual(rozmowa(o, 'jozz').uwagi[0].stan, null, 'nikt jeszcze nie wziął');
  const b = await zapiszOdpowiedzi(o, [zStanem('rz12-biore', 'Fable', 'biorę')]);
  assert.equal(b.nowych, 1, JSON.stringify(b));
  let u = rozmowa(o, 'jozz').uwagi[0];
  assert.equal(u.stan.co, 'biore');
  assert.equal(u.stan.od, 'Fable');
  assert.equal(u.odpowiedzi[0].tresc, 'Biorę to.', '„biorę” nie wymaga treści');
  const z = await zapiszOdpowiedzi(o, [zStanem('rz12-zrobione', 'Fable', 'zrobione', 'Stoi w zakładce Start: menu na pustym miejscu.')]);
  assert.equal(z.nowych, 1, JSON.stringify(z));
  u = rozmowa(o, 'jozz').uwagi[0];
  assert.equal(u.stan.co, 'zrobione', 'najnowszy stan wygrywa');
  assert.equal(u.odpowiedzi.length, 2);
  assert.equal(czytajPlik(`---\nodpowiada_na: ${uwaga}\nod: Fable\nstan: moze\n---\nx`).blad, 'stan: biore, zrobione, nie-biore (albo bez tego pola)');
  assert.match(czytajPlik(`---\nodpowiada_na: ${uwaga}\nod: Fable\nstan: zrobione\n---\n`).blad, /pusta treść/);
});

test('RZ11. słowo przyjęte z cudzej propozycji nie jest jego uwagą: nie stoi w uwagach, nie dostaje odpowiedzi z pliku; słowo z cechą od też nie', async () => {
  const { o, repo, uwaga } = await przygotuj();
  const ruchAgenta = (op, cechy) => o.fetch(new Request(ADRES + '/api/srodowisko/ruch', { method: 'POST',
    headers: { 'x-kto': 'agent-a', 'x-imiona': 'agent-a', 'x-origin': ADRES, 'content-type': 'application/json' },
    body: JSON.stringify({ op, co: 'poloz', rodzaj: 'slowo/1', obszar: null, cechy }) })).then((r) => r.json());
  const p = await ruchAgenta('rz11-prop-0001', { tresc: 'słowo agenta, które czeka na właściciela', dotyczy: [repo] });
  assert.equal(p.skutek, 'propozycja', JSON.stringify(p));
  const w = await o.srod.ruch('jozz', { op: 'rz11-przyjmij-1', co: 'przyjmij', propozycja: p.propozycja });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal(o.srod.rzecz(w.rzecz).utworzyl, 'jozz', 'przyjmujący jest autorem aktu (tak działa dom)');
  assert.equal(o.srod.rzecz(w.rzecz).cechy.od, 'agent-a', 'dom dopisuje proponującego w cesze od');
  const zOd = await o.srod.ruch('jozz', { op: 'rz11-od-00001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'cudze zdanie z podpisem', dotyczy: [repo], od: 'Muse' } });
  assert.equal(zOd.ok, true, JSON.stringify(zOd));
  const r = rozmowa(o, 'jozz');
  assert.deepEqual(r.uwagi.map((u) => u.id), [uwaga], 'tylko jego własna uwaga');
  const odp = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/rz11.md', tekst: plik(w.rzecz, 'Fable', 'odpowiedź pod cudzym słowem') }]);
  assert.equal(odp.nowych, 0);
  assert.match(odp.odrzucone[0].blad, /nie wskazuje jawnej uwagi/);
});

async function przygotujProjekt(obszar = null) {
  const o = miejsce();
  await o.fetch(zad('/api/drzwi/stan'));
  const proj = await o.srod.ruch('jozz', { op: 'rz-proj-0001', co: 'poloz', rodzaj: 'projekt/1', ...(obszar ? { obszar } : {}),
    cechy: { nazwa: 'TEstProject', opis: 'Zobaczymy ;p', rodzina: 'nowe' } });
  assert.equal(proj.ok, true, JSON.stringify(proj));
  const uwaga = await o.srod.ruch('jozz', { op: 'rz-proj-uw01', co: 'poloz', rodzaj: 'slowo/1',
    cechy: { tresc: 'Zobaczymy ;p', dotyczy: [proj.rzecz], oko } });
  assert.equal(uwaga.ok, true, JSON.stringify(uwaga));
  return { o, proj: proj.rzecz, uwaga: uwaga.rzecz };
}
const plikZagraj = (odpowiada_na, od, zagraj, tresc, stan = 'zrobione') =>
  `---\nodpowiada_na: ${odpowiada_na}\nod: ${od}\nstan: ${stan}\nzagraj: ${zagraj}\n---\n${tresc}\n`;

test('RZ13. pole zagraj: NIGDY nie zmienia projektu bez ręki właściciela (nawet gdy projekt leży w obszarze z prawem prowadzenia); zachowuje cechy i wpuszcza tylko https', async () => {
  // 1. Walidacja adresu zagraj w czytajPlik
  const id = 'a'.repeat(26);
  assert.equal(czytajPlik(plikZagraj(id, 'Fable', 'https://gra.example/v1/', 'Pierwsza wersja.')).zagraj, 'https://gra.example/v1/');
  for (const zly of ['http://bez-s.example/', 'javascript:alert(1)', 'data:text/html,<h1>x</h1>', '/gosc/abcd', 'https://zla spacja.example/', 'https://user:pass@evil.example/']) {
    assert.match(czytajPlik(plikZagraj(id, 'Fable', zly, 'x')).blad, /zagraj:/, zly);
  }
  // 2. Projekt w głównym obszarze: plik z zagraj kładzie słowo i propozycję (wymaga: wlasciciel), nie zmienia samego projektu!
  const { o, proj, uwaga } = await przygotujProjekt();
  const przed = o.srod.rzecz(proj);
  const w = await zapiszOdpowiedzi(o, [{ sciezka: 'jaskinia/slowa/rz13-fable.md', tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/v1/', 'Pierwsza gra do kliknięcia.') }]);
  assert.equal(w.nowych, 1, JSON.stringify(w));
  assert.equal(w.propozycji, 1, JSON.stringify(w));
  assert.equal(o.srod.rzecz(proj).wersja, przed.wersja, 'projekt nie został zmieniony bez ręki właściciela');
  assert.equal(o.srod.rzecz(proj).cechy.zagraj, undefined);
  const props = o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 });
  assert.equal(props.length, 1);
  assert.equal(props[0].cechy.od, OBSERWATOR);
  assert.equal(props[0].cechy.podpis, 'Fable');
  assert.equal(props[0].cechy.wymaga, 'wlasciciel');
  assert.deepEqual(props[0].cechy.tresc.cechy, { nazwa: 'TEstProject', opis: 'Zobaczymy ;p', rodzina: 'nowe', zagraj: 'https://fable.example/v1/' });
  // Obserwator ani inny agent NIE może przyjąć propozycji; dopiero właściciel ją przyjmuje
  const obsPrzyjm = await o.srod.ruch(OBSERWATOR, { op: 'rz13-obs-pr1', co: 'przyjmij', propozycja: props[0].id });
  assert.equal(obsPrzyjm.ok, false);
  await o.srod.ruch('jozz', { op: 'rz13-ucz-ag1', co: 'poloz', rodzaj: 'uczestnik/1', cechy: { imie: 'agent-b', rola: 'agent' } });
  const agPrzyjm = await o.srod.ruch('agent-b', { op: 'rz13-ag-pr01', co: 'przyjmij', propozycja: props[0].id });
  assert.equal(agPrzyjm.ok, false);
  const jozzPrzyjm = await o.srod.ruch('jozz', { op: 'rz13-jozz-p1', co: 'przyjmij', propozycja: props[0].id });
  assert.equal(jozzPrzyjm.ok, true, JSON.stringify(jozzPrzyjm));
  assert.deepEqual(o.srod.rzecz(proj).cechy, { nazwa: 'TEstProject', opis: 'Zobaczymy ;p', rodzina: 'nowe', zagraj: 'https://fable.example/v1/' });
  // 3. Nawet gdy projekt leży w obszarze „Nowe” (gdzie agenci/automat prowadzą), TYLKO_PROPOZYCJA nadal tworzy propozycję i blokuje przyjęcie przez agenta!
  const o2 = miejsce();
  await o2.fetch(zad('/api/drzwi/stan'));
  const nowe = o2.rdzen.meta('obszar_nowe');
  const pNowe = await o2.srod.ruch('jozz', { op: 'rz13-pnowe01', co: 'poloz', rodzaj: 'projekt/1', obszar: nowe, cechy: { nazwa: 'WNowym', opis: 'x' } });
  const uNowe = await o2.srod.ruch('jozz', { op: 'rz13-unowe01', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'zrób', dotyczy: [pNowe.rzecz] } });
  await o2.srod.ruch('jozz', { op: 'rz13-ag-n001', co: 'poloz', rodzaj: 'uczestnik/1', cechy: { imie: 'agent-c', rola: 'agent' } });
  const wn = await zapiszOdpowiedzi(o2, [{ sciezka: 'jaskinia/slowa/rz13-nowe.md', tekst: plikZagraj(uNowe.rzecz, 'Fable', 'https://nowe.example/gra/', 'Gra w Nowym.') }]);
  assert.equal(wn.propozycji, 1, JSON.stringify(wn));
  assert.equal(o2.srod.rzecz(pNowe.rzecz).cechy.zagraj, undefined, 'w obszarze Nowe też nie zmienia bez ręki właściciela');
  const prNowe = o2.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: pNowe.rzecz }, limit: 10 })[0];
  assert.equal(prNowe.cechy.wymaga, 'wlasciciel');
  const agNowe = await o2.srod.ruch('agent-c', { op: 'rz13-ag-prn1', co: 'przyjmij', propozycja: prNowe.id });
  assert.equal(agNowe.ok, false, 'agent nie przyjmie propozycji z wymaga: wlasciciel nawet w obszarze Nowe');
  assert.equal(agNowe.status, 403);
  // 4. Uwaga, która NIE dotyczy projekt/1, odrzuca plik z zagraj zanim położy słowo
  const { o: o3, uwaga: uNotatka } = await przygotuj();
  const bezProj = await zapiszOdpowiedzi(o3, [{ sciezka: 'jaskinia/slowa/rz13-bezproj.md', tekst: plikZagraj(uNotatka, 'Fable', 'https://x.example/', 'x') }]);
  assert.equal(bezProj.nowych, 0);
  assert.match(bezProj.odrzucone[0].blad, /projekt\/1/);
});

test('RZ14. odrzucona propozycja z zagraj: NIE wraca przy ponownym czytaniu tego samego pliku, nawet po edycji projektu przez właściciela', async () => {
  const { o, proj, uwaga } = await przygotujProjekt();
  const pl = [{ sciezka: 'jaskinia/slowa/rz14-fable.md', tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/odrzuc/', 'Spróbuj to.') }];
  const w1 = await zapiszOdpowiedzi(o, pl);
  assert.equal(w1.nowych, 1);
  assert.equal(w1.propozycji, 1);
  const pr = o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 })[0];
  const odrz = await o.srod.ruch('jozz', { op: 'rz14-odrzuc1', co: 'odrzuc', propozycja: pr.id, powod: 'nie ten kierunek' });
  assert.equal(odrz.ok, true, JSON.stringify(odrz));
  // Właściciel zmienia opis projektu w międzyczasie
  const rz = o.srod.rzecz(proj);
  await o.srod.ruch('jozz', { op: 'rz14-ed-0001', co: 'poloz', rzecz: proj, rodzaj: 'projekt/1', wersja: rz.wersja, cechy: { ...rz.cechy, opis: 'Inny opis po odrzuceniu' } });
  // Ponowne wczytanie tego samego pliku: zero nowych, zero odrzuceń, zero wracającej propozycji!
  const w2 = await zapiszOdpowiedzi(o, pl);
  assert.equal(w2.nowych, 0, JSON.stringify(w2));
  assert.equal(w2.propozycji, undefined);
  assert.equal(w2.odrzucone, undefined);
  assert.equal(o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 }).length, 0);
});

test('RZ15. dwie linie (Fable i Opus czatu) nie kolidują przez od: obserwator (brak 409), nowszy plik tej samej linii wycofuje jej starszą, a ponowny przebieg niczego nie cofa; TYLKO_PROPOZYCJA nie wzmacnia odmowy', async () => {
  const { o, proj, uwaga } = await przygotujProjekt();
  const pF1 = { sciezka: 'jaskinia/slowa/rz15-1-fable-v1.md', tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/v1/', 'Fable v1') };
  const pO1 = { sciezka: 'jaskinia/slowa/rz15-2-opus-v1.md', tekst: plikZagraj(uwaga, 'Opus czatu', 'https://opus.example/v1/', 'Opus v1') };
  const w1 = await zapiszOdpowiedzi(o, [pF1, pO1]);
  assert.equal(w1.nowych, 2, JSON.stringify(w1));
  assert.equal(w1.propozycji, 2, JSON.stringify(w1));
  let czekaja = o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 });
  assert.deepEqual(czekaja.map((x) => x.cechy.podpis).sort(), ['Fable', 'Opus czatu'], 'obie linie czekają równolegle bez 409');
  const idF1 = czekaja.find((x) => x.cechy.podpis === 'Fable').id;
  const idO1 = czekaja.find((x) => x.cechy.podpis === 'Opus czatu').id;
  // Nowszy plik od Fable wycofuje starszą propozycję Fable i kładzie v2; propozycja Opusa czatu nietknięta!
  const pF2 = { sciezka: 'jaskinia/slowa/rz15-3-fable-v2.md', tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/v2/', 'Fable v2') };
  const w2 = await zapiszOdpowiedzi(o, [pF1, pO1, pF2]);
  assert.equal(w2.nowych, 1, JSON.stringify(w2));
  assert.equal(w2.propozycji, 1, JSON.stringify(w2));
  assert.equal(o.srod.rzecz(idF1).cechy.stan, 'wycofana', 'starsza propozycja Fable wycofana');
  assert.equal(o.srod.rzecz(idO1).cechy.stan, 'czeka', 'propozycja Opusa czatu zostaje nietknięta');
  czekaja = o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 });
  assert.equal(czekaja.length, 2);
  assert.equal(czekaja.find((x) => x.cechy.podpis === 'Fable').cechy.tresc.cechy.zagraj, 'https://fable.example/v2/');
  // Ponowny przebieg całej listy [pF1, pO1, pF2]: stare pF1 NIE cofa nowszego pF2!
  const w3 = await zapiszOdpowiedzi(o, [pF1, pO1, pF2]);
  assert.equal(w3.nowych, 0, JSON.stringify(w3));
  assert.equal(o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 }).length, 2);
  // TYLKO_PROPOZYCJA nie wzmacnia odmowy (np. uczestnik bez prawa / zamknięty obszar z ile_wolno: nic)
  const zamk = await o.srod.ruch('jozz', { op: 'rz15-obs-nic', co: 'poloz', rodzaj: 'obszar/1', cechy: { nazwa: 'TylkoJozz', ile_wolno: 'nic', widzi: 'wszyscy' } });
  const pNic = await o.srod.ruch('jozz', { op: 'rz15-p-nic01', co: 'poloz', rodzaj: 'projekt/1', obszar: zamk.rzecz, cechy: { nazwa: 'Tajny' } });
  await o.srod.ruch('jozz', { op: 'rz15-ucz-ag2', co: 'poloz', rodzaj: 'uczestnik/1', cechy: { imie: 'agent-nic', rola: 'agent' } });
  const odm = await o.srod.ruch('agent-nic', { op: 'rz15-odm-001', co: 'poloz', rzecz: pNic.rzecz, rodzaj: 'projekt/1', obszar: zamk.rzecz, wersja: pNic.wersja, cechy: { nazwa: 'Tajny', zagraj: 'https://x.example/' } }, { slad: 'proba', tylkoPropozycja: TYLKO_PROPOZYCJA, podpis: 'Fable' });
  assert.equal(odm.ok, false, 'TYLKO_PROPOZYCJA nie zamienia odmowy w propozycję');
  assert.equal(odm.status, 403);
});

test('RZ16. druga linia #236: poprawiony plik z nowym zagraj zastępuje stary, URL kanonizuje cyrylicę i BiDi, rozszerzone zakazane podpisy, TYLKO_PROPOZYCJA blokuje kopiuj/przyjmij, opis nie myli z prawami', async () => {
  // 1. Kanonizacja URL (punycode + procentowe BiDi RLO)
  const id = 'a'.repeat(26);
  const cyr = czytajPlik(plikZagraj(id, 'Fable', 'https://j\u0430skinia.test/\u202Egra', 'x'));
  assert.match(cyr.zagraj, /^https:\/\/xn--.*\/%E2%80%AEgra$/, cyr.zagraj);
  // 2. Zakazane podpisy (J0zz, Wlasciciel domu, Twoja Jaskinia, srodowisko, dom)
  const { o, proj, uwaga } = await przygotujProjekt();
  for (const zlyOd of ['J0zz', 'Wlasciciel domu', 'Twoja Jaskinia', 'srodowisko', 'dom', 'system']) {
    const r = await zapiszOdpowiedzi(o, [{ sciezka: `jaskinia/slowa/rz16-od-${zlyOd.replace(/\s+/g, '')}.md`, tekst: plikZagraj(uwaga, zlyOd, 'https://a.example/', 'x') }]);
    assert.equal(r.nowych, 0, zlyOd);
    assert.match(r.odrzucone[0].blad, /podpis agenta/, zlyOd);
  }
  // 3. Poprawiony ten sam plik (nowy adres zagraj w tym samym pliku) wycofuje starą i kładzie nową; poprzedni wycofany adres nie wraca
  const sciezka = 'jaskinia/slowa/rz16-edit.md';
  const w1 = await zapiszOdpowiedzi(o, [{ sciezka, tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/v1/', 'v1') }]);
  assert.equal(w1.nowych, 1);
  assert.equal(w1.propozycji, 1);
  const w2 = await zapiszOdpowiedzi(o, [{ sciezka, tekst: plikZagraj(uwaga, 'Fable', 'https://fable.example/v2/', 'v2') }]);
  assert.equal(w2.nowych, 0, 'słowo z tego pliku już leży');
  assert.equal(w2.propozycji, 1, 'nowy adres z poprawionego pliku składa propozycję');
  const czekaja = o.srod.spis({ rodzaj: 'propozycja/1', gdzie: { stan: 'czeka', rzecz: proj }, limit: 10 });
  assert.equal(czekaja.length, 1);
  assert.equal(czekaja[0].cechy.tresc.cechy.zagraj, 'https://fable.example/v2/');
  // 4. Opis (/co-tu-jest) pokazuje podpis z pliku i nie mówi „ZMIENIA PRAWA ALBO UCZESTNIKÓW” dla projekt/1
  const tekst = await o.fetch(zad('/co-tu-jest', { kto: 'jozz' })).then((r) => r.text());
  assert.match(tekst, /Fable \(podpis z pliku, przez obserwator\) \[przyjmuje tylko właściciel\]/);
  assert.doesNotMatch(tekst, /ZMIENIA PRAWA ALBO UCZESTNIKÓW/);
  // 5. TYLKO_PROPOZYCJA odmawia dla co innych niż poloz/odloz/przywroc/cofnij (np. kopiuj, przyjmij)
  const kop = await o.srod.ruch('jozz', { op: 'rz16-kop-001', co: 'kopiuj', rzecz: proj }, { slad: 'proba', tylkoPropozycja: TYLKO_PROPOZYCJA });
  assert.equal(kop.ok, false);
  assert.equal(kop.status, 403);
  const prz = await o.srod.ruch('jozz', { op: 'rz16-prz-001', co: 'przyjmij', propozycja: czekaja[0].id }, { slad: 'proba', tylkoPropozycja: TYLKO_PROPOZYCJA });
  assert.equal(prz.ok, false);
  assert.equal(prz.status, 403);
});
