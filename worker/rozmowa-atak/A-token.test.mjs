// Atak A: podrobić albo powtórzyć token OIDC tak, żeby dom przyjął pliki. Druga linia (Opus Code, 9 XII 2026), nie autor.
// Konwencja: zwykły test = to, co się obroniło. Test z `todo: 'ZNALEZISKO …'` = bezpieczne oczekiwanie, które DZIŚ nie
// trzyma (node --test pokazuje go jako # TODO i nie psuje zestawu); linia diagnostyczna mówi, co zaobserwowano.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { siec, magazyn, miejsceNa, przygotuj, plik, wystawca, dobre, jwks, b64u, b64uJ, odpowiedziPod, ODBIORCA } from './wspolne.mjs';
import { przyjmijZAkcji } from '../rozmowa.mjs';
import { sprawdzToken, NAJSTARSZY_S } from '../oidc.mjs';

async function dom() {
  const mg = magazyn();
  const o = miejsceNa(mg);
  const { uwaga } = await przygotuj(o);
  return { mg, o, uwaga };
}

test('A1. alg inny niż dokładnie "RS256" (none, HS256, RS512, PS256, ES256, wielkość liter, spacje, tablica, brak) odbija się przed kluczami GitHuba', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a1.md', tekst: plik(uwaga, 'Fable', 'x') }];
  const p = b64uJ(dobre());
  for (const alg of ['none', 'None', 'NONE', 'HS256', 'HS512', 'RS384', 'RS512', 'PS256', 'ES256', 'EdDSA', 'rs256', 'RS256 ', ' RS256', 'RS256\u0000', ['RS256'], null, undefined, 256]) {
    const h = b64uJ({ alg, kid: 'k1' });
    const token = h + '.' + p + '.' + (await gh.podpiszSurowe(h, p));
    const w = await przyjmijZAkcji(o, { oidc: token, pliki }, { odbiorca: ODBIORCA, fetchFn: f });
    assert.equal(w.status, 401, JSON.stringify(alg));
    assert.match(w.blad, /RS256/, JSON.stringify(alg));
  }
  assert.equal(f.pytan, 0, 'zły alg nie budzi nawet pytania o klucze');
  assert.equal(odpowiedziPod(o, uwaga).length, 0);
});

test('A2. HS256 z modułem RSA (n), z JWK-iem i z PEM-em jako sekretem HMAC: odmowa (alg), a ten sam podpis HMAC pod nagłówkiem RS256 to zły podpis', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a2.md', tekst: plik(uwaga, 'Fable', 'x') }];
  const spki = Buffer.from(await crypto.subtle.exportKey('spki', gh.para.publicKey));
  const pem = '-----BEGIN PUBLIC KEY-----\n' + spki.toString('base64').replace(/(.{64})/g, '$1\n') + '\n-----END PUBLIC KEY-----\n';
  const sekrety = [Buffer.from(gh.jwk.n, 'base64url'), Buffer.from(gh.jwk.n), Buffer.from(JSON.stringify(gh.jwk)), Buffer.from(pem), spki];
  const p = b64uJ(dobre());
  for (const sekret of sekrety) {
    for (const alg of ['HS256', 'RS256']) {
      const h = b64uJ({ alg, kid: 'k1', typ: 'JWT' });
      const s = b64u(createHmac('sha256', sekret).update(h + '.' + p).digest());
      const w = await przyjmijZAkcji(o, { oidc: h + '.' + p + '.' + s, pliki }, { odbiorca: ODBIORCA, fetchFn: f });
      assert.equal(w.status, 401);
      assert.match(w.blad, alg === 'HS256' ? /RS256/ : /podpis/);
    }
  }
  assert.equal(odpowiedziPod(o, uwaga).length, 0);
});

test('A3. klucz włożony w nagłówek (jwk, jku, x5u, x5c) jest ignorowany: podpis obcym kluczem to zły podpis, a dom nie pyta adresów z nagłówka', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca(), zly = await wystawca('k1');
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a3.md', tekst: plik(uwaga, 'Fable', 'x') }];
  const naglowek = { alg: 'RS256', kid: 'k1', jwk: zly.jwk, jku: 'https://evil.example/jwks', x5u: 'https://evil.example/k.pem', x5c: ['AAAA'] };
  const w = await przyjmijZAkcji(o, { oidc: await zly.podpisz(dobre(), { naglowek }), pliki }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(w.status, 401);
  assert.match(w.blad, /podpis/);
  assert.deepEqual([...new Set(f.adresy)], ['https://token.actions.githubusercontent.com/.well-known/jwks']);
  assert.equal(odpowiedziPod(o, uwaga).length, 0);
});

test('A4. sztuczki z kid: __proto__, constructor, pusty, ze spacją, inną wielkością liter, liczbą, obiektem: nieznany klucz albo odmowa nagłówka', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  // w JWKS leży też śmieć z kid "__proto__" i kluczem nie-RSA: nie może dać skrótu do weryfikacji
  const f = jwks([gh.jwk, { kty: 'RSA', kid: '__proto__', n: 'AQAB', e: 'AQAB' }, { kty: 'EC', kid: 'ec', crv: 'P-256', x: 'a', y: 'b' }, null, 7]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a4.md', tekst: plik(uwaga, 'Fable', 'x') }];
  for (const kid of ['constructor', 'hasOwnProperty', 'toString', '', 'k1 ', 'K1', '../k1', 'ec']) {
    const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(), { naglowek: { alg: 'RS256', kid } }), pliki }, { odbiorca: ODBIORCA, fetchFn: f });
    assert.equal(w.status, 401, kid);
    assert.match(w.blad, /nieznany klucz|RS256 z kid/, kid); // od poprawek pusty albo zbyt długi kid odpada już na nagłówku
  }
  const proto = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(), { naglowek: { alg: 'RS256', kid: '__proto__' } }), pliki }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(proto.status, 401);
  assert.match(proto.blad, /podpis/, 'kid __proto__ trafia na śmieciowy klucz z JWKS i pada na podpisie');
  for (const kid of [1, null, { a: 1 }, ['k1'], true]) {
    const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(), { naglowek: { alg: 'RS256', kid } }), pliki }, { odbiorca: ODBIORCA, fetchFn: f });
    assert.equal(w.status, 401, JSON.stringify(kid));
    assert.match(w.blad, /RS256 z kid/, JSON.stringify(kid));
  }
  assert.equal(odpowiedziPod(o, uwaga).length, 0);
});

test('A5. kształt tokenu: 2 i 4 części, części nie-base64url, nagłówek nie-obiekt, token nie-napis, token ponad 8 KB: odmowa bez pytania o klucze', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const pliki = [{ sciezka: 'jaskinia/slowa/a5.md', tekst: plik(uwaga, 'Fable', 'x') }];
  const dobry = await gh.podpisz(dobre());
  for (const token of [dobry + '.x', dobry.split('.').slice(0, 2).join('.'), dobry.replace(/^[^.]+/, 'e30+'), dobry.replace(/^[^.]+/, b64uJ(null)), dobry.replace(/^[^.]+/, b64uJ('RS256')),
    dobry.replace(/^[^.]+/, b64uJ([])), dobry.replace(/\.[^.]+\./, '.' + b64uJ(null) + '.'), 12345, null, { oidc: dobry }, [dobry], 'a'.repeat(8193)]) {
    const w = await przyjmijZAkcji(o, { oidc: token, pliki }, { odbiorca: ODBIORCA, fetchFn: f });
    assert.equal(w.status, 401, String(token).slice(0, 40));
  }
  assert.equal(f.pytan, 0);
  // poprawnie podpisany, ale ponad 8 KB (wypełniacz w roszczeniach): odmowa długości, zanim cokolwiek się dekoduje
  const gruby = await gh.podpisz(dobre(Date.now(), { wypelniacz: 'x'.repeat(7000) }));
  assert.ok(gruby.length > 8192);
  const wg = await przyjmijZAkcji(o, { oidc: gruby, pliki }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(wg.status, 401);
  assert.match(wg.blad, /8 KB/);
  assert.equal(odpowiedziPod(o, uwaga).length, 0);
});

test('A6. roszczenia na granicach (podpisane kluczem udającym GitHuba): exp, iat, nbf, jti, liczby jako napisy, aud jako tablica', async (t) => {
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const teraz = Date.parse('2026-12-09T12:00:00Z'), s = Math.floor(teraz / 1000);
  const przypadki = [
    ['exp == teraz', { exp: s }, false],
    ['exp == teraz+1', { exp: s + 1 }, true],
    ['exp jako napis', { exp: String(s + 300) }, false],
    ['exp brak', { exp: undefined }, false],
    ['exp 1e308 (iat świeży)', { exp: 1e308 }, true],
    ['iat == teraz-600', { iat: s - NAJSTARSZY_S }, true],
    ['iat == teraz-601', { iat: s - NAJSTARSZY_S - 1 }, false],
    ['iat == teraz+60', { iat: s + 60 }, true],
    ['iat == teraz+61', { iat: s + 61 }, false],
    ['iat jako napis', { iat: String(s) }, false],
    ['iat brak', { iat: undefined }, false],
    ['nbf == teraz+60', { nbf: s + 60 }, true],
    ['nbf == teraz+61', { nbf: s + 61 }, false],
    ['nbf brak', { nbf: undefined }, true],
    ['jti 200 znaków', { jti: 'j'.repeat(200) }, true],
    ['jti 201 znaków', { jti: 'j'.repeat(201) }, false],
    ['jti pusty', { jti: '' }, false],
    ['jti liczbą', { jti: 42 }, false],
    ['aud brak', { aud: undefined }, false],
    ['aud tablicą z naszym', { aud: ['sts.amazonaws.com', ODBIORCA] }, true],
    ['aud tablicą bez naszego', { aud: ['sts.amazonaws.com'] }, false],
    ['aud w innej wielkości liter', { aud: ODBIORCA.toUpperCase() }, false],
    ['aud z przedłużeniem', { aud: ODBIORCA + '-evil' }, false],
    ['aud przedrostkiem', { aud: 'jaskinia' }, false],
    ['repository z zerową spacją', { repository: 'Jozzpoly/Jozz-Commons​' }, false],
    ['repository małymi', { repository: 'jozzpoly/jozz-commons' }, false],
    ['ref jako tablica', { ref: ['refs/heads/main'] }, false],
    ['job_workflow_ref z @main', { job_workflow_ref: 'Jozzpoly/Jozz-Commons/.github/workflows/odpowiedzi-do-jaskini.yml@main' }, false],
  ];
  for (const [co, inne, przechodzi] of przypadki) {
    const o = miejsceNa(magazyn());
    const w = await sprawdzToken(o, await gh.podpisz(dobre(teraz, inne)), { odbiorca: ODBIORCA, fetchFn: f, teraz });
    assert.equal(w.ok, przechodzi, co + ': ' + JSON.stringify(w.blad || 'ok'));
  }
  // nbf jako napis: do poprawek po tym ataku jego zły typ był przemilczany; od poprawek odpada jak exp i iat.
  const o = miejsceNa(magazyn());
  const w = await sprawdzToken(o, await gh.podpisz(dobre(teraz, { nbf: String(s + 86400) })), { odbiorca: ODBIORCA, fetchFn: f, teraz });
  t.diagnostic(`obserwacja A6: nbf="${s + 86400}" (napis, dzień w przyszłości) -> ok=${w.ok}`);
  assert.equal(w.ok, false, 'nbf napisem odpada (GitHub wydaje liczbę)');
});

test('A7. ten sam token po restarcie obiektu (nowa instancja na tym samym magazynie): 409, nic drugi raz', async () => {
  const mg = magazyn();
  const o1 = miejsceNa(mg);
  const { uwaga } = await przygotuj(o1);
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const token = await gh.podpisz(dobre());
  const w1 = await przyjmijZAkcji(o1, { oidc: token, pliki: [{ sciezka: 'jaskinia/slowa/a7.md', tekst: plik(uwaga, 'Fable', 'raz') }] }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(w1.status, 200, JSON.stringify(w1));
  const o2 = miejsceNa(mg); // restart: pamięć instancji (zbiór jti, klucze) przepada, baza i KV zostają
  const w2 = await przyjmijZAkcji(o2, { oidc: token, pliki: [{ sciezka: 'jaskinia/slowa/a7-inny.md', tekst: plik(uwaga, 'Fable', 'drugi raz, inny plik') }] }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(w2.status, 409, JSON.stringify(w2));
  assert.equal(odpowiedziPod(o2, uwaga).length, 1);
});

test('A7b. dwa zużyte tokeny, restart obiektu: oba powtórzone dostają 409 (lista w magazynie trzyma więcej niż ostatni wpis)', async () => {
  const mg = magazyn();
  const o1 = miejsceNa(mg);
  await przygotuj(o1);
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const t1 = await gh.podpisz(dobre()), t2 = await gh.podpisz(dobre());
  for (const tk of [t1, t2]) assert.equal((await przyjmijZAkcji(o1, { oidc: tk, pliki: [] }, { odbiorca: ODBIORCA, fetchFn: f })).status, 200);
  const o2 = miejsceNa(mg);
  for (const tk of [t1, t2]) assert.equal((await przyjmijZAkcji(o2, { oidc: tk, pliki: [] }, { odbiorca: ODBIORCA, fetchFn: f })).status, 409);
});

test('A8. dwa równoległe żądania z tym samym tokenem: dokładnie jedno 200 i jedno 409', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const token = await gh.podpisz(dobre());
  const w = await Promise.all([1, 2, 3].map((i) => przyjmijZAkcji(o, { oidc: token, pliki: [{ sciezka: `jaskinia/slowa/a8-${i}.md`, tekst: plik(uwaga, 'Fable', 'r' + i) }] }, { odbiorca: ODBIORCA, fetchFn: f })));
  assert.deepEqual(w.map((x) => x.status).sort(), [200, 409, 409]);
  assert.equal(odpowiedziPod(o, uwaga).length, 1);
});

test('A9. pamięć jti nie odpowiada (get albo put pada): 503 i token zostaje do ponowienia, nic nie powstaje', async () => {
  for (const psuj of [{ psujGet: true }, { psujPut: true }]) {
    const mg = magazyn(psuj);
    const o = miejsceNa(mg);
    const { uwaga } = await przygotuj(o);
    const gh = await wystawca();
    const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre()), pliki: [{ sciezka: 'jaskinia/slowa/a9.md', tekst: plik(uwaga, 'Fable', 'x') }] }, { odbiorca: ODBIORCA, fetchFn: jwks([gh.jwk]) });
    assert.equal(w.status, 503, JSON.stringify(psuj));
    assert.equal(odpowiedziPod(o, uwaga).length, 0);
    assert.equal(o._oidcWToku.size, 0, 'jti wraca do puli, żeby workflow mógł ponowić');
  }
});

test('A10. ZNALEZISKO (drobne): lista jti w magazynie trzyma 500 wpisów; po 501 tokenach i restarcie obiektu pierwszy token przechodzi drugi raz', async (t) => {
  const mg = magazyn();
  const o1 = miejsceNa(mg);
  const { uwaga } = await przygotuj(o1);
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const tokeny = [];
  for (let i = 0; i < 501; i++) tokeny.push(await gh.podpisz(dobre()));
  for (const tk of tokeny) assert.equal((await przyjmijZAkcji(o1, { oidc: tk, pliki: [] }, { odbiorca: ODBIORCA, fetchFn: f })).status, 200);
  const o2 = miejsceNa(mg);
  const w = await przyjmijZAkcji(o2, { oidc: tokeny[0], pliki: [{ sciezka: 'jaskinia/slowa/a10-powtorka.md', tekst: plik(uwaga, 'Fable', 'powtórzony token, dowolne pliki') }] }, { odbiorca: ODBIORCA, fetchFn: f });
  t.diagnostic(`zaobserwowano A10: powtórka tokenu nr 1 po 501 tokenach i restarcie -> status ${w.status}, nowych ${w.nowych}`);
  assert.equal(w.status, 409, 'bezpieczne oczekiwanie: token jeszcze ważny nie przechodzi drugi raz');
});

test('A11. ZNALEZISKO (drobne, warunkowe): token przyjęty w jednym domu przechodzi w drugim domu z INNYMI plikami (aud wspólne dla wszystkich domów, jti per obiekt, ciało niezwiązane z tokenem)', async (t) => {
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const mgA = magazyn(), mgB = magazyn();
  const a = miejsceNa(mgA), b = miejsceNa(mgB);
  const { uwaga: uA } = await przygotuj(a);
  const { uwaga: uB } = await przygotuj(b);
  assert.equal(uA, uB, 'deterministyczne id przy tym samym zasiewie? jeśli nie, podmieniamy niżej');
  const token = await gh.podpisz(dobre());
  assert.equal((await przyjmijZAkcji(a, { oidc: token, pliki: [{ sciezka: 'jaskinia/slowa/prawdziwy.md', tekst: plik(uA, 'Fable', 'prawdziwa odpowiedź') }] }, { odbiorca: ODBIORCA, fetchFn: f })).status, 200);
  // ten, kto dostał token w domu A (np. kod podglądu z dowolnej gałęzi), oddaje go w domu B (inny adres) z własnym plikiem
  const w = await przyjmijZAkcji(b, { oidc: token, pliki: [{ sciezka: 'jaskinia/slowa/podrzucony.md', tekst: plik(uB, 'Fable', 'podrzucona odpowiedź') }] }, { odbiorca: 'https://inny-dom.przyklad.test', fetchFn: f });
  t.diagnostic(`zaobserwowano A11: ten sam token w drugim domu z innym plikiem -> status ${w.status}, nowych ${w.nowych}; treść w B: ${JSON.stringify(odpowiedziPod(b, uB).map((x) => x.cechy.tresc))}`);
  assert.notEqual(w.status, 200, 'bezpieczne oczekiwanie: token związany z adresem domu (aud = origin) nie przechodzi gdzie indziej');
});

test('A12. JWKS działa: 200 tokenów z losowym nieznanym kid w tej samej minucie budzi najwyżej jedno pytanie o klucze; po 61 s jedno następne', async () => {
  const { o } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const teraz = Date.now();
  for (let i = 0; i < 200; i++) {
    const w = await sprawdzToken(o, b64uJ({ alg: 'RS256', kid: 'x' + i }) + '.' + b64uJ({}) + '.' + b64u(new Uint8Array(8)), { odbiorca: ODBIORCA, fetchFn: f, teraz: teraz + i * 100 });
    assert.equal(w.ok, false);
  }
  assert.equal(f.pytan, 1);
  await sprawdzToken(o, b64uJ({ alg: 'RS256', kid: 'nowy' }) + '.e30.AA', { odbiorca: ODBIORCA, fetchFn: f, teraz: teraz + 61_000 });
  assert.equal(f.pytan, 2);
  // znany kid w ciągu godziny nie pyta wcale, nawet gdy ktoś sypie nieznanymi
  await sprawdzToken(o, await gh.podpisz(dobre(teraz + 62_000)), { odbiorca: ODBIORCA, fetchFn: f, teraz: teraz + 62_000 });
  assert.equal(f.pytan, 2);
});

test('A13. ZNALEZISKO (drobne): JWKS GitHuba leży (503 albo wyjątek sieci): KAŻDE anonimowe żądanie z poprawnym nagłówkiem to jedno wyjście do GitHuba, bez przerwy na ponowienie', async (t) => {
  const { o } = await dom();
  const lezy = jwks([], { status: 503 });
  const teraz = Date.now();
  for (let i = 0; i < 50; i++) await sprawdzToken(o, b64uJ({ alg: 'RS256', kid: 'k1' }) + '.e30.AA', { odbiorca: ODBIORCA, fetchFn: lezy, teraz: teraz + i * 10 });
  // to samo, gdy klucze były w pamięci, ale ktoś sypie nieznanymi kid po upływie minuty
  const { o: o2 } = await dom();
  const gh = await wystawca();
  let zyje = true;
  const raz = async (url) => { raz.pytan++; return zyje ? new Response(JSON.stringify({ keys: [gh.jwk] }), { status: 200 }) : new Response('', { status: 503 }); };
  raz.pytan = 0;
  await sprawdzToken(o2, await gh.podpisz(dobre(teraz)), { odbiorca: ODBIORCA, fetchFn: raz, teraz });
  zyje = false;
  for (let i = 0; i < 50; i++) await sprawdzToken(o2, b64uJ({ alg: 'RS256', kid: 'zly' + i }) + '.e30.AA', { odbiorca: ODBIORCA, fetchFn: raz, teraz: teraz + 61_000 + i * 10 });
  const legalny = await sprawdzToken(o2, await gh.podpisz(dobre(teraz + 62_000)), { odbiorca: ODBIORCA, fetchFn: raz, teraz: teraz + 62_000 });
  t.diagnostic(`zaobserwowano A13: JWKS 503 -> ${lezy.pytan} wyjść do GitHuba na 50 anonimowych żądań w 0,5 s; z kluczami w pamięci i nieznanym kid -> ${raz.pytan - 1} wyjść na 50; ważny token z pamiętanym kid w tym czasie: ok=${legalny.ok}`);
  assert.ok(lezy.pytan <= 2 && raz.pytan - 1 <= 2, 'bezpieczne oczekiwanie: nieudane pobranie też wstrzymuje następne na minutę');
});

test('A14. ciało tokenu nie wybiera, kto pisze ani gdzie: roszczenia sub, actor, environment, run_id nie zmieniają aktora (obserwator) ani obszaru (Nowe)', async () => {
  const { o, uwaga } = await dom();
  const gh = await wystawca();
  const f = jwks([gh.jwk]);
  const w = await przyjmijZAkcji(o, { oidc: await gh.podpisz(dobre(Date.now(), { sub: 'jozz', actor: 'jozz', environment: 'wlasciciel', run_id: '<script>', kto: 'jozz', obszar: 'x' })),
    pliki: [{ sciezka: 'jaskinia/slowa/a14.md', tekst: plik(uwaga, 'Fable', 'x') }], kto: 'jozz', obszar: 'x' }, { odbiorca: ODBIORCA, fetchFn: f });
  assert.equal(w.status, 200, JSON.stringify(w));
  const [r] = odpowiedziPod(o, uwaga);
  assert.equal(r.utworzyl, 'obserwator');
  assert.equal(r.obszar, o.rdzen.meta('obszar_nowe'));
});
