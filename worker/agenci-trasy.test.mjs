// Wejście agentów PRZEZ ADRES (9 XII 2026, Opus Code): cała droga tak, jak przejdzie ją program agenta i właściciel.
// Rejestracja programu, prośba ze strony zgody, zgoda dotknięciem telefonu, kod, klucz, wtyczka /mcp, ruch w domu jako
// agent, odnowienie klucza, ponowne użycie starego (kradzież) i odebranie wejścia. Każdy krok idzie przez worker.fetch,
// czyli przez te same drzwi co pod adresem (zasada z drzwi-trasy.test.mjs: mechanizm z adresem ma sprawdzian z adresem).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import worker from './index.mjs';
import { sqlZNode } from './sql-node.mjs';
import { skrot } from './miejsce.mjs';
import { b64uZ, nazwaStronyZAdresu } from './drzwi.mjs';
import { ktoTo } from './klucze.mjs';
import { imieDla, pasujePowrot, poprawnyPowrot } from './agenci.mjs';

const SEKRET = 'sekret-sesji-do-sprawdzianu-32-znaki';
const KLUCZ_WLASCICIELA = 'klucz-wlasciciela-do-sprawdzianu';
const ADRES = 'https://jaskinia.przyklad.test';
const NAZWA = nazwaStronyZAdresu(ADRES);
const T = new TextEncoder();
const skrot256 = async (u8) => new Uint8Array(await crypto.subtle.digest('SHA-256', u8));

// --- udawany telefon (ten sam co w drzwi-trasy.test.mjs) -------------------------------------------------------------
const surowyNaDer = (sur) => {
  const ci = (v) => { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; const z = v.slice(i); return z[0] & 0x80 ? new Uint8Array([0, ...z]) : z; };
  const r = ci(sur.slice(0, 32)), s = ci(sur.slice(32));
  const t = new Uint8Array([0x02, r.length, ...r, 0x02, s.length, ...s]);
  return new Uint8Array([0x30, t.length, ...t]);
};
async function telefon(nazwaStrony = NAZWA) {
  const para = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const sur = new Uint8Array(await crypto.subtle.exportKey('raw', para.publicKey));
  const bs = (v) => new Uint8Array([0x58, v.length, ...v]);
  const cose = new Uint8Array([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, ...bs(sur.slice(1, 33)), 0x22, ...bs(sur.slice(33, 65))]);
  const idP = crypto.getRandomValues(new Uint8Array(16));
  const skrotNazwy = await skrot256(T.encode(nazwaStrony));
  const cd = (typ, w, origin = ADRES) => T.encode(JSON.stringify({ type: typ, challenge: w, origin, crossOrigin: false }));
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
    zaloz: (w) => ({ clientDataJSON: b64uZ(cd('webauthn.create', w)), authenticatorData: b64uZ(ad({ zPoswiadczeniem: true })) }),
    async podpisz(w, { licznik = 0 } = {}) {
      const clientDataJSON = cd('webauthn.get', w);
      const a = ad({ licznik });
      const doP = new Uint8Array(a.length + 32); doP.set(a); doP.set(await skrot256(clientDataJSON), a.length);
      const p = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, para.privateKey, doP));
      return { poswiadczenie: b64uZ(idP), clientDataJSON: b64uZ(clientDataJSON), authenticatorData: b64uZ(a), podpis: b64uZ(surowyNaDer(p)) };
    },
  };
}

// --- dom: Miejsce z pamięcią klucz-wartość i Worker przed nim -------------------------------------------------------
async function dom() {
  const kv = new Map();
  const ctx = { storage: {
    sql: sqlZNode(),
    put: async (k, v) => { kv.set(k, structuredClone(v)); },
    get: async (k) => (kv.has(k) ? structuredClone(kv.get(k)) : undefined),
    delete: async (k) => { kv.delete(k); },
  } };
  const obiekt = new Miejsce(ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET });
  const env = {
    WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET,
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => obiekt.fetch(z) }) },
  };
  const we = async (sciezka, { metoda = 'POST', cialo, klucz, forma, naglowki = {} } = {}) => {
    const h = { ...naglowki };
    if (klucz) h.authorization = 'Bearer ' + klucz;
    let body;
    if (forma) { h['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(forma).toString(); }
    else if (cialo !== undefined) { h['content-type'] = 'application/json'; body = typeof cialo === 'string' ? cialo : JSON.stringify(cialo); }
    const o = await worker.fetch(new Request(ADRES + sciezka, { method: metoda, headers: h, body: metoda === 'GET' ? undefined : body }), env, { waitUntil() {} });
    const tekst = await o.text();
    let d = null;
    try { d = JSON.parse(tekst); } catch { d = tekst; }
    return { status: o.status, d, h: o.headers };
  };
  // Właściciel zakłada telefon (kluczem z ustawienia, jak przy pierwszym wejściu), żeby było czym dotknąć.
  const t = await telefon();
  const z = await we('/api/drzwi/zacznij', { klucz: KLUCZ_WLASCICIELA, cialo: { cel: 'zaloz' } });
  assert.equal(z.d.ok, true, JSON.stringify(z.d));
  const zap = await we('/api/drzwi/zapisz', { klucz: KLUCZ_WLASCICIELA, cialo: { wyzwanie: z.d.wyzwanie, nazwa: 'telefon', ...t.zaloz(z.d.wyzwanie) } });
  assert.equal(zap.d.ok, true, JSON.stringify(zap.d));
  let licznik = 0;
  // Dotknięcie z celem: wyzwanie z drzwi, podpis telefonu.
  const dotknij = async (cel = 'zgoda', tel = t) => {
    const w = await we('/api/drzwi/zacznij', { cialo: { cel } });
    assert.equal(w.d.ok, true, JSON.stringify(w.d));
    return { wyzwanie: w.d.wyzwanie, ...(await tel.podpisz(w.d.wyzwanie, { licznik: ++licznik })) };
  };
  return { obiekt, env, we, t, dotknij, kv };
}

const pkce = async () => {
  const weryfikator = b64uZ(crypto.getRandomValues(new Uint8Array(48)));
  return { weryfikator, wyzwanie: b64uZ(await skrot256(T.encode(weryfikator))) };
};

// Program agenta: rejestruje się, zakłada prośbę (tak jak strona zgody z parametrami z adresu) i oddaje, co trzeba dalej.
async function program(d, { nazwa = 'Claude Code', powrot = 'http://localhost:33418/callback', powrotProsby } = {}) {
  const r = await d.we('/api/agenci/rejestracja', { cialo: { client_name: nazwa, redirect_uris: [powrot], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' } });
  assert.equal(r.status, 201, JSON.stringify(r.d));
  const p = await pkce();
  const stan = 'stan-' + Math.random().toString(36).slice(2);
  const pr = await d.we('/api/agenci/prosba', { cialo: { client_id: r.d.client_id, redirect_uri: powrotProsby || powrot, response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256', state: stan, scope: 'jaskinia', resource: ADRES + '/mcp' } });
  assert.equal(pr.d.ok, true, JSON.stringify(pr.d));
  return { klient: r.d.client_id, pkce: p, stan, prosba: pr.d, powrot: powrotProsby || powrot };
}
const odbierzKod = async (d, pr) => {
  const s = await d.we(`/api/agenci/prosba?id=${encodeURIComponent(pr.prosba.prosba)}&sekret=${encodeURIComponent(pr.prosba.sekret)}`, { metoda: 'GET' });
  return s;
};
const rpc = (d, klucz, method, params = {}, id = 1) => d.we('/mcp', { klucz, cialo: { jsonrpc: '2.0', id, method, params } });

test('AG1. opis dla programów: skąd klucz do /mcp i jak przebiega zgoda (RFC 9728, RFC 8414)', async () => {
  const d = await dom();
  const z = await d.we('/.well-known/oauth-protected-resource/mcp', { metoda: 'GET' });
  assert.equal(z.status, 200);
  assert.equal(z.d.resource, ADRES + '/mcp');
  assert.deepEqual(z.d.authorization_servers, [ADRES]);
  const s = await d.we('/.well-known/oauth-authorization-server', { metoda: 'GET' });
  assert.equal(s.d.issuer, ADRES);
  assert.equal(s.d.authorization_endpoint, ADRES + '/wejscie-agenta/');
  assert.equal(s.d.token_endpoint, ADRES + '/api/agenci/token');
  assert.equal(s.d.registration_endpoint, ADRES + '/api/agenci/rejestracja');
  assert.deepEqual(s.d.code_challenge_methods_supported, ['S256']);
  assert.equal(s.h.get('access-control-allow-origin'), '*');
  // bez klucza wtyczka mówi, gdzie jest opis zasobu, i nic więcej nie robi
  const bez = await d.we('/mcp', { cialo: { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} } });
  assert.equal(bez.status, 401);
  assert.match(bez.h.get('www-authenticate'), /^Bearer resource_metadata="https:\/\/jaskinia\.przyklad\.test\/\.well-known\/oauth-protected-resource\/mcp"$/);
});

test('AG2. cała droga: rejestracja, prośba, zgoda dotknięciem, kod, klucz, wtyczka i ruch w domu jako agent', async () => {
  const d = await dom();
  const pr = await program(d);
  assert.equal(pr.prosba.program, 'Claude Code');
  assert.match(pr.prosba.kod, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  assert.match(pr.prosba.dokad, /localhost/);
  assert.equal((await odbierzKod(d, pr)).d.status, 'czeka', 'przed zgodą prośba czeka');

  // właściciel widzi prośbę (kluczem albo z sesji), agent i obcy nie
  const lista = await d.we('/api/agenci/prosby', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(lista.d.prosby.length, 1);
  assert.equal(lista.d.prosby[0].kod, pr.prosba.kod);
  assert.equal((await d.we('/api/agenci/prosby', { metoda: 'GET' })).status, 403);

  // zgoda samym kluczem właściciela, bez dotknięcia: nie (waga dodania urządzenia)
  const bezDotyku = await d.we('/api/agenci/zgoda', { klucz: KLUCZ_WLASCICIELA, cialo: { prosba: pr.prosba.prosba } });
  assert.notEqual(bezDotyku.status, 200);
  const zg = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('zgoda')) } });
  assert.equal(zg.d.ok, true, JSON.stringify(zg.d));
  assert.equal(zg.d.imie, 'claude-code');

  // strona z sekretem prośby dostaje adres powrotu z kodem i state, raz
  const s = await odbierzKod(d, pr);
  assert.equal(s.d.status, 'zgoda');
  const powrot = new URL(s.d.powrot);
  assert.equal(powrot.origin + powrot.pathname, 'http://localhost:33418/callback');
  assert.equal(powrot.searchParams.get('state'), pr.stan);
  const kod = powrot.searchParams.get('code');
  assert.match(kod, /^jskk_/);
  assert.equal((await odbierzKod(d, pr)).status, 404, 'kod wychodzi tylko raz');

  // wymiana kodu: forma jak w RFC 6749
  const tk = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, redirect_uri: pr.powrot, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } });
  assert.equal(tk.status, 200, JSON.stringify(tk.d));
  assert.equal(tk.d.token_type, 'Bearer');
  assert.equal(tk.d.expires_in, 3600);
  assert.match(tk.d.access_token, /^jsk_/);
  assert.match(tk.d.refresh_token, /^jskr_/);
  assert.equal(tk.h.get('cache-control'), 'no-store');
  // klucz nie leży w pamięci domu, tylko jego skrót
  const pamiec = JSON.stringify([...d.kv.values()]);
  assert.ok(!pamiec.includes(tk.d.access_token) && !pamiec.includes(tk.d.refresh_token) && !pamiec.includes(kod), 'w pamięci obiektu same skróty');
  // ten sam kod drugi raz: nic
  const drugi = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } });
  assert.equal(drugi.d.error, 'invalid_grant');

  // wtyczka: przywitanie, lista narzędzi, czytanie i ruch
  const init = await rpc(d, tk.d.access_token, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sprawdzian', version: '1' } });
  assert.equal(init.status, 200, JSON.stringify(init.d));
  assert.equal(init.d.result.serverInfo.name, 'jaskinia');
  assert.match(init.d.result.instructions, /wchodzisz jako uczestnik claude-code/);
  const pow = await d.we('/mcp', { klucz: tk.d.access_token, cialo: { jsonrpc: '2.0', method: 'notifications/initialized' } });
  assert.equal(pow.status, 202, 'powiadomienie: 202 bez treści');
  const narz = await rpc(d, tk.d.access_token, 'tools/list');
  const nazwy = narz.d.result.tools.map((n) => n.name);
  for (const n of ['jaskinia_poloz', 'jaskinia_spis', 'jaskinia_rzecz', 'jaskinia_czasowniki']) assert.ok(nazwy.includes(n), 'brak narzędzia ' + n);
  const poloz = await rpc(d, tk.d.access_token, 'tools/call', { name: 'jaskinia_poloz', arguments: { rodzaj: 'projekt/1', cechy: { nazwa: 'Pierwsza rzecz agenta', opis: 'dołożona wtyczką' } } });
  const tekst = poloz.d.result.content[0].text;
  assert.ok(!poloz.d.result.isError, tekst);
  assert.match(tekst, /"skutek": "polozone"/);
  assert.match(tekst, /HTTP 200/);
  const id = /"rzecz": "([0-9a-z]{26})"/.exec(tekst)[1];
  const rz = d.obiekt.srod.rzecz(id);
  assert.equal(rz.utworzyl, 'claude-code', 'w historii stoi agent, nie właściciel ani automat');
  assert.ok(!JSON.stringify(poloz.d).includes(tk.d.access_token), 'klucz nie wraca w odpowiedzi wtyczki');
  // ten sam klucz działa też na zwykłych drzwiach domu
  const ruch = await d.we('/api/srodowisko/ruch', { klucz: tk.d.access_token, cialo: { op: 'ag2-wprost-0001', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Druga rzecz agenta' } } });
  assert.equal(ruch.status, 200, JSON.stringify(ruch.d));
  // uczestnik jest w rzeczach z rolą agent
  const u = d.obiekt.srod.wszystkie({ rodzaj: 'uczestnik/1' }).find((x) => x.cechy.imie === 'claude-code');
  assert.equal(u.cechy.rola, 'agent');

  // właściciel widzi wpuszczonego i odbiera mu klucz: od następnego żądania nie wejdzie
  const l2 = await d.we('/api/agenci/prosby', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(l2.d.wpuszczeni.length, 1);
  assert.equal(l2.d.wpuszczeni[0].imie, 'claude-code');
  assert.equal((await d.we('/api/agenci/odbierz', { klucz: tk.d.access_token, cialo: { rodzina: l2.d.wpuszczeni[0].rodzina } })).status, 403, 'agent sam sobie nie odbiera ani innym');
  const odb = await d.we('/api/agenci/odbierz', { klucz: KLUCZ_WLASCICIELA, cialo: { rodzina: l2.d.wpuszczeni[0].rodzina } });
  assert.equal(odb.d.ok, true);
  const po = await rpc(d, tk.d.access_token, 'tools/list');
  assert.equal(po.status, 401);
  assert.match(po.h.get('www-authenticate'), /error="invalid_token"/);
  const odsw = await d.we('/api/agenci/token', { forma: { grant_type: 'refresh_token', refresh_token: tk.d.refresh_token, client_id: pr.klient } });
  assert.equal(odsw.d.error, 'invalid_grant', 'odebranego wejścia nie odnowi');
});

test('AG3. odnowienie zmienia klucz, a ponowne użycie starego zamyka całe wejście (ktoś ma kopię)', async () => {
  const d = await dom();
  const pr = await program(d, { nazwa: 'Konektor Claude', powrot: 'https://claude.ai/api/mcp/auth_callback' });
  await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('zgoda')) } });
  const kod = new URL((await odbierzKod(d, pr)).d.powrot).searchParams.get('code');
  const tk = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, redirect_uri: pr.powrot, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } });
  assert.equal(tk.status, 200);
  const n1 = await d.we('/api/agenci/token', { forma: { grant_type: 'refresh_token', refresh_token: tk.d.refresh_token, client_id: pr.klient } });
  assert.equal(n1.status, 200, JSON.stringify(n1.d));
  assert.notEqual(n1.d.refresh_token, tk.d.refresh_token);
  assert.equal((await rpc(d, tk.d.access_token, 'tools/list')).status, 401, 'stary klucz dostępu gaśnie przy odnowieniu');
  assert.equal((await rpc(d, n1.d.access_token, 'tools/list')).status, 200);
  // ktoś używa starego klucza odświeżenia: odmowa i koniec całej rodziny
  const kradziez = await d.we('/api/agenci/token', { forma: { grant_type: 'refresh_token', refresh_token: tk.d.refresh_token, client_id: pr.klient } });
  assert.equal(kradziez.d.error, 'invalid_grant');
  assert.equal((await rpc(d, n1.d.access_token, 'tools/list')).status, 401, 'po ponownym użyciu wejście zamknięte');
  const lista = await d.we('/api/agenci/prosby', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.match(lista.d.wpuszczeni[0].powod, /ponowne użycie/);
});

test('AG4. zgoda tylko świeżym dotknięciem właściciela, z wyzwaniem do zgody, dla tej jednej prośby', async () => {
  const d = await dom();
  const pr = await program(d);
  // wyzwanie wydane do wejścia nie otwiera zgody
  const zle = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('wejdz')) } });
  assert.equal(zle.status, 400);
  assert.match(zle.d.blad, /wydane do kroku wejdz/);
  // obcy telefon (nie założony w tych drzwiach) nie otwiera
  const obcy = await telefon();
  const w = await d.we('/api/drzwi/zacznij', { cialo: { cel: 'zgoda' } });
  const zObcego = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, wyzwanie: w.d.wyzwanie, ...(await obcy.podpisz(w.d.wyzwanie, { licznik: 1 })) } });
  assert.equal(zObcego.status, 401);
  // ten sam podpis drugi raz: nie
  const dt = await d.dotknij('zgoda');
  const raz = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...dt } });
  assert.equal(raz.d.ok, true);
  const pr2 = await program(d, { nazwa: 'Drugi program' });
  const dwa = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr2.prosba.prosba, ...dt } });
  assert.notEqual(dwa.status, 200, 'jedno dotknięcie wpuszcza jedną prośbę');
  // agent z kluczem nie dostanie wyzwania do zakładania urządzeń ani nie zobaczy próśb
  const kod = new URL((await odbierzKod(d, pr)).d.powrot).searchParams.get('code');
  const tk = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } });
  assert.equal((await d.we('/api/drzwi/zacznij', { klucz: tk.d.access_token, cialo: { cel: 'zaloz' } })).status, 403);
  assert.equal((await d.we('/api/agenci/prosby', { metoda: 'GET', klucz: tk.d.access_token })).status, 403);
  assert.equal((await d.we('/api/agenci/odmowa', { klucz: tk.d.access_token, cialo: { prosba: pr2.prosba.prosba } })).status, 403);
});

test('AG5. rejestracja i prośba odbijają złe adresy powrotu, a błędy po sprawdzeniu adresu wracają do programu', async () => {
  const d = await dom();
  for (const zly of ['http://przyklad.test/cb', 'javascript:alert(1)', 'https://x.test/cb#frag', 'https://user:pass@x.test/cb', 'ftp://x.test/cb']) {
    const r = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'zły', redirect_uris: [zly] } });
    assert.equal(r.status, 400, zly);
    assert.equal(r.d.error, 'invalid_redirect_uri', zly);
  }
  const pr = await program(d);
  const p = await pkce();
  // adres spoza rejestracji: odmowa bez odsyłania (nie wiemy, czy to program)
  const obcy = await d.we('/api/agenci/prosba', { cialo: { client_id: pr.klient, redirect_uri: 'https://zly.test/cb', response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256' } });
  assert.equal(obcy.status, 400);
  assert.equal(obcy.d.powrot, undefined);
  // ten sam komputer, inny port: wolno (RFC 8252); inna ścieżka: nie
  assert.equal(pasujePowrot('http://localhost:33418/callback', 'http://localhost:51234/callback'), true);
  assert.equal(pasujePowrot('http://localhost:33418/callback', 'http://localhost:51234/inna'), false);
  assert.equal(pasujePowrot('https://claude.ai/api/mcp/auth_callback', 'https://claude.ai/api/mcp/auth_callback/'), false);
  assert.equal(poprawnyPowrot('http://127.0.0.1:9/x'), 'http://127.0.0.1:9/x');
  // bez PKCE: błąd wraca do programu jego adresem, ze state
  const bezPkce = await d.we('/api/agenci/prosba', { cialo: { client_id: pr.klient, redirect_uri: pr.powrot, response_type: 'code', state: 'abc' } });
  assert.equal(bezPkce.status, 400);
  const u = new URL(bezPkce.d.powrot);
  assert.equal(u.searchParams.get('error'), 'invalid_request');
  assert.equal(u.searchParams.get('state'), 'abc');
  // zły weryfikator PKCE pali kod
  await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('zgoda')) } });
  const kod = new URL((await odbierzKod(d, pr)).d.powrot).searchParams.get('code');
  const zly = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, client_id: pr.klient, code_verifier: 'x'.repeat(50) } });
  assert.equal(zly.d.error, 'invalid_grant');
  const potem = await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } });
  assert.equal(potem.d.error, 'invalid_grant', 'po złej próbie kod nie działa nawet z dobrym weryfikatorem');
});

test('AG6. imię agenta nigdy nie jest cudzym: właściciel, automaty, goście, klucze z ustawienia', async () => {
  const zajete = (i) => ['jozz', 'obserwator', 'srodowisko', 'podglad', 'claude-code'].includes(i);
  assert.equal(imieDla('Jozz', zajete), 'jozz-2');
  assert.equal(imieDla('obserwator', zajete), 'obserwator-2');
  assert.equal(imieDla('Claude Code', zajete), 'claude-code-2');
  assert.equal(imieDla('gosc-123', zajete).startsWith('gosc-'), false);
  assert.equal(imieDla('Łódź Agent', () => false), 'lodz-agent');
  assert.equal(imieDla('123', () => false), 'agent-123');
  assert.equal(imieDla('', () => false), 'agent');
  // Worker drugi raz, niezależnie od Miejsca: imię właściciela ani klucza z ustawienia nie przejdzie z kluczem agenta
  const env = { KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA), 'agent-probny': await skrot('klucz-agenta-probnego-16') }), WLASCICIEL: 'jozz' };
  const zad = new Request(ADRES + '/x', { headers: { authorization: 'Bearer jsk_' + 'a'.repeat(43) } });
  for (const imie of ['jozz', 'agent-probny', 'obserwator', 'srodowisko', 'gosc-abc', 'Zle Imie']) {
    const k = await ktoTo(zad, env, { agentZMiejsca: async () => ({ imie }) });
    assert.equal(k.ok, false, imie);
  }
  const dobry = await ktoTo(zad, env, { agentZMiejsca: async () => ({ imie: 'muse' }) });
  assert.deepEqual([dobry.ok, dobry.kto, dobry.skad], [true, 'muse', 'agent']);
  // w domu: program nazwany „Jozz” dostaje inne imię i nie pisze jako właściciel
  const d = await dom();
  const pr = await program(d, { nazwa: 'Jozz' });
  const zg = await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('zgoda')) } });
  assert.equal(zg.d.ok, true);
  assert.notEqual(zg.d.imie, 'jozz');
});

test('AG7. wtyczka: zła wiadomość to błąd protokołu, nie wyjątek; GET i paczki odbija; za duże ciało 413', async () => {
  const d = await dom();
  const pr = await program(d);
  await d.we('/api/agenci/zgoda', { cialo: { prosba: pr.prosba.prosba, ...(await d.dotknij('zgoda')) } });
  const kod = new URL((await odbierzKod(d, pr)).d.powrot).searchParams.get('code');
  const tk = (await d.we('/api/agenci/token', { forma: { grant_type: 'authorization_code', code: kod, client_id: pr.klient, code_verifier: pr.pkce.weryfikator } })).d;
  const nieJson = await d.we('/mcp', { klucz: tk.access_token, cialo: '{nie json' });
  assert.equal(nieJson.d.error.code, -32700);
  const paczka = await d.we('/mcp', { klucz: tk.access_token, cialo: [{ jsonrpc: '2.0', id: 1, method: 'ping' }] });
  assert.equal(paczka.d.error.code, -32600);
  const nieznane = await rpc(d, tk.access_token, 'tools/call', { name: 'jaskinia_nie_ma', arguments: {} });
  assert.equal(nieznane.d.error.code, -32602);
  assert.equal((await d.we('/mcp', { metoda: 'GET', klucz: tk.access_token })).status, 405);
  const duze = await d.we('/mcp', { klucz: tk.access_token, cialo: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'a'.repeat(1100000) } }) });
  assert.equal(duze.status, 413);
  // OPTIONS (narzędzia w przeglądarce) bez klucza: 204 z nagłówkami
  const opt = await worker.fetch(new Request(ADRES + '/mcp', { method: 'OPTIONS' }), d.env, {});
  assert.equal(opt.status, 204);
  assert.match(opt.headers.get('access-control-allow-headers'), /authorization/);
});
