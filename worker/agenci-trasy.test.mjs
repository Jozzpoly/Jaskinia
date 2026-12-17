// Wejście agentów PRZEZ ADRES (9 XII 2026, Opus Code): cała droga tak, jak przejdzie ją program agenta i właściciel.
// Rejestracja programu, prośba ze strony zgody, kod z ekranu przepisany na telefonie, dotknięcie, kod autoryzacji, klucz,
// wtyczka /mcp, ruch w domu jako agent, odnowienie, kopia klucza, odebranie, kanał na żywo. Każdy krok idzie przez
// worker.fetch, czyli przez te same drzwi co pod adresem (zasada z drzwi-trasy.test.mjs).
// AG8–AG12 to znaleziska niezależnego ataku z 9 XII (Z1–Z9; wspólna pamięć agentów,
// narzedzia/atak-niezalezny-2026-12-09-agenci/RAPORT.md), odwrócone w sprawdziany: atak, który przechodził, ma się odbić.
// Zaplecze (dom z kanałem na żywo w Node, zepsuty zapis, restart obiektu) wzięte z prób atakującego, wspolne.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Miejsce } from './miejsce-do.mjs';
import worker from './index.mjs';
import { sqlZNode } from './sql-node.mjs';
import { skrot } from './miejsce.mjs';
import { b64uZ, nazwaStronyZAdresu } from './drzwi.mjs';
import { ktoTo } from './klucze.mjs';
import { imieDla, pasujePowrot, poprawnyPowrot, czystaNazwa, konektorClaude } from './agenci.mjs';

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
  let licznik = 0;
  return {
    id: b64uZ(idP),
    zaloz: (w) => ({ clientDataJSON: b64uZ(cd('webauthn.create', w)), authenticatorData: b64uZ(ad({ zPoswiadczeniem: true })) }),
    async podpisz(w) {
      const clientDataJSON = cd('webauthn.get', w);
      const a = ad({ licznik: ++licznik });
      const doP = new Uint8Array(a.length + 32); doP.set(a); doP.set(await skrot256(clientDataJSON), a.length);
      const p = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, para.privateKey, doP));
      return { poswiadczenie: b64uZ(idP), clientDataJSON: b64uZ(clientDataJSON), authenticatorData: b64uZ(a), podpis: b64uZ(surowyNaDer(p)) };
    },
  };
}

// --- kanał na żywo w Node (jak w lokalnie-prod.mjs i w próbach atakującego) --------------------------------------
let zyweGotowe = false;
function wlaczZywe() {
  if (zyweGotowe) return;
  zyweGotowe = true;
  const R = globalThis.Response;
  globalThis.Response = class extends R {
    constructor(cialo, init = {}) {
      if (init && init.status === 101) { super(null, { ...init, status: 200 }); this._kanal = true; this.webSocket = init.webSocket; } else super(cialo, init);
    }
    get status() { return this._kanal ? 101 : super.status; }
  };
  class Koniec {
    constructor() { this.drugi = null; this.zalacznik = null; this.odebrane = []; this.zamkniete = false; this.kodZamkniecia = null; }
    przyjmij(t) { this.odebrane.push(JSON.parse(t)); }
    send(t) { if (!this.zamkniete && this.drugi) this.drugi.przyjmij(String(t)); }
    close(kod = 1000) { if (this.zamkniete) return; this.zamkniete = true; this.kodZamkniecia = kod; if (this.drugi) { this.drugi.zamkniete = true; this.drugi.kodZamkniecia = kod; } }
    serializeAttachment(s) { this.zalacznik = JSON.parse(JSON.stringify(s)); }
    deserializeAttachment() { return this.zalacznik; }
  }
  globalThis.WebSocketPair = class { constructor() { const a = new Koniec(), b = new Koniec(); a.drugi = b; b.drugi = a; this[0] = a; this[1] = b; } };
}

// --- dom: Miejsce z pamięcią klucz-wartość i Worker przed nim -------------------------------------------------------
async function dom({ zepsujPut = null, zywe = false } = {}) {
  if (zywe) wlaczZywe();
  const kv = new Map();
  const licz = { put: 0, doMiejsca: 0 };
  const gniazda = new Set();
  const storage = {
    sql: sqlZNode(),
    put: async (k, v) => { if (zepsujPut && zepsujPut(k, v)) throw new Error('udawany błąd pamięci obiektu'); licz.put++; kv.set(k, structuredClone(v)); },
    get: async (k) => (kv.has(k) ? structuredClone(kv.get(k)) : undefined),
    delete: async (k) => { kv.delete(k); },
  };
  const ctx = () => (zywe ? { storage, acceptWebSocket: (ws) => { gniazda.add(ws); }, getWebSockets: () => [...gniazda].filter((g) => !g.zamkniete) } : { storage });
  const envDO = { WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET };
  const stan = { obiekt: new Miejsce(ctx(), envDO) };
  const env = {
    WLASCICIEL: 'jozz', SEKRET_SESJI: SEKRET,
    KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA) }),
    MIEJSCE: { idFromName: (n) => n, get: () => ({ fetch: (z) => { licz.doMiejsca++; return stan.obiekt.fetch(z); } }) },
  };
  const we = async (sciezka, { metoda = 'POST', cialo, klucz, forma, naglowki = {}, ip, typ } = {}) => {
    const h = { ...naglowki };
    if (klucz) h.authorization = 'Bearer ' + klucz;
    if (ip) h['cf-connecting-ip'] = ip;
    let body;
    if (forma) { h['content-type'] = 'application/x-www-form-urlencoded'; body = new URLSearchParams(forma).toString(); }
    else if (cialo !== undefined) { h['content-type'] = typ || 'application/json'; body = typeof cialo === 'string' ? cialo : JSON.stringify(cialo); }
    const o = await worker.fetch(new Request(ADRES + sciezka, { method: metoda, headers: h, body: metoda === 'GET' ? undefined : body }), env, { waitUntil() {} });
    const tekst = await o.text();
    let d = null;
    try { d = JSON.parse(tekst); } catch { d = tekst; }
    return { status: o.status, d, h: o.headers };
  };
  const t = await telefon();
  const z = await we('/api/drzwi/zacznij', { klucz: KLUCZ_WLASCICIELA, cialo: { cel: 'zaloz' } });
  assert.equal(z.d.ok, true, JSON.stringify(z.d));
  const zap = await we('/api/drzwi/zapisz', { klucz: KLUCZ_WLASCICIELA, cialo: { wyzwanie: z.d.wyzwanie, nazwa: 'telefon', ...t.zaloz(z.d.wyzwanie) } });
  assert.equal(zap.d.ok, true, JSON.stringify(zap.d));
  const restart = () => { stan.obiekt = new Miejsce(ctx(), envDO); return stan.obiekt; };
  const kanal = async (klucz) => {
    const o = await worker.fetch(new Request(ADRES + '/api/srodowisko/zywe', { method: 'GET', headers: { upgrade: 'websocket', authorization: 'Bearer ' + klucz } }), env, { waitUntil() {} });
    return o.status === 101 ? { status: 101, ws: o.webSocket } : { status: o.status, d: await o.json().catch(() => null) };
  };
  return { get obiekt() { return stan.obiekt; }, env, we, t, kv, licz, restart, kanal };
}

const pkce = async () => {
  const weryfikator = b64uZ(crypto.getRandomValues(new Uint8Array(48)));
  return { weryfikator, wyzwanie: b64uZ(await skrot256(T.encode(weryfikator))) };
};
// Program agenta: rejestracja i prośba (to robi strona zgody z parametrami z adresu).
async function program(d, { nazwa = 'Claude Code', powrot = 'http://localhost:33418/callback', powrotProsby, ip, klient } = {}) {
  let id = klient;
  if (!id) {
    const r = await d.we('/api/agenci/rejestracja', { ip, cialo: { client_name: nazwa, redirect_uris: [powrot], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' } });
    assert.equal(r.status, 201, JSON.stringify(r.d));
    id = r.d.client_id;
  }
  const p = await pkce();
  const stan = 'stan-' + Math.random().toString(36).slice(2);
  const pr = await d.we('/api/agenci/prosba', { ip, cialo: { client_id: id, redirect_uri: powrotProsby || powrot, response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256', state: stan, scope: 'jaskinia', resource: ADRES + '/mcp' } });
  assert.equal(pr.d.ok, true, JSON.stringify(pr.d));
  return { klient: id, pkce: p, stan, prosba: pr.d, powrot: powrotProsby || powrot };
}
// Właściciel na telefonie: wpisuje kod z ekranu prośby, dostaje wyzwanie do TEJ prośby i dotyka.
async function zgodaKodem(d, kod, { tel = d.t, ip } = {}) {
  const z = await d.we('/api/agenci/znajdz', { ip, cialo: { kod } });
  if (z.status !== 200) return z;
  const w = await d.we('/api/agenci/wyzwanie', { ip, cialo: { prosba: z.d.prosba, kod } });
  if (w.status !== 200) return w;
  return d.we('/api/agenci/zgoda', { ip, cialo: { prosba: z.d.prosba, kod, wyzwanie: w.d.wyzwanie, ...(await tel.podpisz(w.d.wyzwanie)) } });
}
const odpytaj = (d, pr) => d.we(`/api/agenci/prosba?id=${encodeURIComponent(pr.prosba.prosba)}&sekret=${encodeURIComponent(pr.prosba.sekret)}`, { metoda: 'GET' });
const wymien = (d, pr, kod, { weryfikator = pr.pkce.weryfikator, ip } = {}) => d.we('/api/agenci/token', { ip, forma: { grant_type: 'authorization_code', code: kod, redirect_uri: pr.powrot, client_id: pr.klient, code_verifier: weryfikator } });
const odswiez = (d, pr, rt, ip) => d.we('/api/agenci/token', { ip, forma: { grant_type: 'refresh_token', refresh_token: rt, client_id: pr.klient } });
const rpc = (d, klucz, method, params = {}, id = 1) => d.we('/mcp', { klucz, cialo: { jsonrpc: '2.0', id, method, params } });
// Cała droga do klucza: prośba, zgoda kodem, odbiór kodu, wymiana.
async function wpuszczony(d, opcje = {}) {
  const pr = await program(d, opcje);
  const zg = await zgodaKodem(d, pr.prosba.kod);
  assert.equal(zg.d.ok, true, JSON.stringify(zg.d));
  const s = await odpytaj(d, pr);
  assert.equal(s.d.status, 'zgoda', JSON.stringify(s.d));
  const kod = new URL(s.d.powrot).searchParams.get('code');
  const tk = await wymien(d, pr, kod);
  assert.equal(tk.status, 200, JSON.stringify(tk.d));
  return { pr, tk: tk.d, imie: zg.d.imie, kod };
}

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
  const bez = await d.we('/mcp', { cialo: { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} } });
  assert.equal(bez.status, 401);
  assert.match(bez.h.get('www-authenticate'), /^Bearer resource_metadata="https:\/\/jaskinia\.przyklad\.test\/\.well-known\/oauth-protected-resource\/mcp"$/);
});

test('AG2. cała droga: prośba z kodem, zgoda kodem na telefonie, kod, klucz, wtyczka, ruch jako agent, odebranie', async () => {
  const d = await dom();
  const pr = await program(d);
  assert.equal(pr.prosba.program, 'Claude Code');
  assert.match(pr.prosba.kod, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
  assert.equal(pr.prosba.dokad, 'localhost');
  assert.equal(pr.prosba.petla, true);
  assert.equal(pr.prosba.konektor, false);
  assert.equal((await odpytaj(d, pr)).d.status, 'czeka');
  // telefon: kod wpisany ręką, małymi literami i bez myślnika, znajduje tę prośbę i mówi, jak agent będzie się nazywał
  const zn = await d.we('/api/agenci/znajdz', { cialo: { kod: pr.prosba.kod.toLowerCase().replace('-', '') } });
  assert.equal(zn.status, 200, JSON.stringify(zn.d));
  assert.equal(zn.d.prosba, pr.prosba.prosba);
  assert.equal(zn.d.imie, 'agent-claude-code');
  const zg = await zgodaKodem(d, pr.prosba.kod);
  assert.equal(zg.d.ok, true, JSON.stringify(zg.d));
  assert.equal(zg.d.imie, 'agent-claude-code');
  const s = await odpytaj(d, pr);
  assert.equal(s.d.status, 'zgoda');
  const powrot = new URL(s.d.powrot);
  assert.equal(powrot.origin + powrot.pathname, 'http://localhost:33418/callback');
  assert.equal(powrot.searchParams.get('state'), pr.stan);
  const kod = powrot.searchParams.get('code');
  assert.match(kod, /^jskk_/);
  assert.equal((await odpytaj(d, pr)).status, 404, 'kod wychodzi tylko raz');
  const tk = await wymien(d, pr, kod);
  assert.equal(tk.status, 200, JSON.stringify(tk.d));
  assert.equal(tk.d.token_type, 'Bearer');
  assert.equal(tk.d.expires_in, 3600);
  assert.match(tk.d.access_token, /^jsk_[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{43}$/);
  assert.match(tk.d.refresh_token, /^jskr_[A-Za-z0-9_-]{16}\.1\.[A-Za-z0-9_-]{43}$/);
  const pamiec = JSON.stringify([...d.kv.values()]);
  assert.ok(!pamiec.includes(tk.d.access_token) && !pamiec.includes(tk.d.refresh_token) && !pamiec.includes(kod), 'w pamięci obiektu same skróty');
  assert.equal((await wymien(d, pr, kod)).d.error, 'invalid_grant', 'ten sam kod drugi raz: nic');
  // wtyczka
  const init = await rpc(d, tk.d.access_token, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'sprawdzian', version: '1' } });
  assert.equal(init.status, 200, JSON.stringify(init.d));
  assert.match(init.d.result.instructions, /wchodzisz jako uczestnik agent-claude-code/);
  assert.equal((await d.we('/mcp', { klucz: tk.d.access_token, cialo: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status, 202);
  const nazwy = (await rpc(d, tk.d.access_token, 'tools/list')).d.result.tools.map((n) => n.name);
  for (const n of ['jaskinia_poloz', 'jaskinia_spis', 'jaskinia_rzecz', 'jaskinia_czasowniki']) assert.ok(nazwy.includes(n), 'brak narzędzia ' + n);
  const przed = d.licz.doMiejsca;
  const poloz = await rpc(d, tk.d.access_token, 'tools/call', { name: 'jaskinia_poloz', arguments: { rodzaj: 'projekt/1', cechy: { nazwa: 'Pierwsza rzecz agenta', opis: 'dołożona wtyczką' } } });
  assert.ok(d.licz.doMiejsca - przed <= 2, `jedno narzędzie to najwyżej 2 żądania do obiektu (było ${d.licz.doMiejsca - przed}; Z9)`);
  const tekst = poloz.d.result.content[0].text;
  assert.ok(!poloz.d.result.isError, tekst);
  assert.match(tekst, /"skutek": "polozone"/);
  const id = /"rzecz": "([0-9a-z]{26})"/.exec(tekst)[1];
  assert.equal(d.obiekt.srod.rzecz(id).utworzyl, 'agent-claude-code', 'w historii stoi agent');
  assert.ok(!JSON.stringify(poloz.d).includes(tk.d.access_token));
  const ruch = await d.we('/api/srodowisko/ruch', { klucz: tk.d.access_token, cialo: { op: 'ag2-wprost-0001', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Druga rzecz agenta' } } });
  assert.equal(ruch.status, 200, JSON.stringify(ruch.d));
  const ruchMale = await d.we('/api/srodowisko/ruch', { naglowki: { authorization: 'bearer ' + tk.d.access_token }, cialo: { op: 'ag2-male-00001', co: 'poloz', rodzaj: 'projekt/1', cechy: { nazwa: 'Trzecia' } } });
  assert.equal(ruchMale.status, 200, 'schemat Bearer bez względu na wielkość liter (U3)');
  const u = d.obiekt.srod.wszystkie({ rodzaj: 'uczestnik/1' }).find((x) => x.cechy.imie === 'agent-claude-code');
  assert.equal(u.cechy.rola, 'agent');
  // właściciel widzi klucze; agent nie
  const l = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(l.d.wpuszczeni.length, 1);
  assert.equal(l.d.wpuszczeni[0].imie, 'agent-claude-code');
  assert.equal((await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: tk.d.access_token })).status, 403);
  assert.equal((await d.we('/api/agenci/odbierz', { klucz: tk.d.access_token, cialo: { rodzina: l.d.wpuszczeni[0].rodzina } })).status, 403);
  const odb = await d.we('/api/agenci/odbierz', { klucz: KLUCZ_WLASCICIELA, cialo: { rodzina: l.d.wpuszczeni[0].rodzina } });
  assert.equal(odb.d.ok, true);
  const po = await rpc(d, tk.d.access_token, 'tools/list');
  assert.equal(po.status, 401);
  assert.match(po.h.get('www-authenticate'), /error="invalid_token"/);
  assert.equal((await odswiez(d, pr, tk.d.refresh_token)).d.error, 'invalid_grant', 'odebranego wejścia nie odnowi');
});

test('AG3. odnowienie przechodzi do następnego pokolenia; starsze pokolenie zamyka wejście, także po zalewie odświeżeń (Z3)', async () => {
  const d = await dom();
  const { pr, tk } = await wpuszczony(d, { nazwa: 'Konektor Claude', powrot: 'https://claude.ai/api/mcp/auth_callback' });
  const n1 = await odswiez(d, pr, tk.refresh_token);
  assert.equal(n1.status, 200, JSON.stringify(n1.d));
  assert.match(n1.d.refresh_token, /^jskr_[A-Za-z0-9_-]{16}\.2\./);
  assert.equal((await rpc(d, tk.access_token, 'tools/list')).status, 401, 'stary klucz dostępu gaśnie przy odnowieniu');
  assert.equal((await rpc(d, n1.d.access_token, 'tools/list')).status, 200);
  // złodziej odświeża swoją gałąź wiele razy (z wielu adresów, żeby nie zatrzymał go próg); stara lista zużytych
  // dawała się tak przepełnić, a pokolenie nie
  let biezacy = n1.d;
  for (let i = 0; i < 150; i++) {
    const n = await odswiez(d, pr, biezacy.refresh_token, '10.0.' + Math.floor(i / 100) + '.' + (i % 100));
    assert.equal(n.status, 200, JSON.stringify(n.d));
    biezacy = n.d;
  }
  // prawdziwy program przychodzi ze swoim (starym) kluczem: wejście się zamyka, złodziej wylatuje
  const stary = await odswiez(d, pr, tk.refresh_token);
  assert.equal(stary.d.error, 'invalid_grant');
  assert.equal((await rpc(d, biezacy.access_token, 'tools/list')).status, 401, 'po ponownym użyciu starego pokolenia wejście zamknięte');
  const lista = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.match(lista.d.wpuszczeni[0].powod, /ponowne użycie/);
});

test('AG3b. dwa odświeżenia naraz tym samym kluczem to nie kradzież: drugie dostaje odmowę, wejście zostaje (U1)', async () => {
  const d = await dom();
  const { pr, tk } = await wpuszczony(d);
  const [a, b] = await Promise.all([odswiez(d, pr, tk.refresh_token), odswiez(d, pr, tk.refresh_token)]);
  const udane = [a, b].filter((x) => x.status === 200);
  assert.equal(udane.length, 1, JSON.stringify([a.d, b.d]));
  assert.equal((await rpc(d, udane[0].d.access_token, 'tools/list')).status, 200, 'wejście żyje');
});

test('AG4. zgoda tylko przez kod z ekranu, dotknięcie wiąże się z jedną prośbą, a obcy nie dostaje niczego (Z1)', async () => {
  const d = await dom();
  // obcy zakłada prośbę z adresem prawdziwego konektora; prawdziwa prośba obok
  const obcy = await program(d, { nazwa: 'Claude', powrot: 'https://claude.ai/api/mcp/auth_callback', ip: '203.0.113.9' });
  const prawdziwa = await program(d, { nazwa: 'Claude', powrot: 'https://claude.ai/api/mcp/auth_callback', ip: '198.51.100.7' });
  // listy cudzych próśb nie ma żadną drogą
  assert.equal((await d.we('/api/agenci/prosby', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA })).status, 405);
  const lista = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(lista.d.czeka, 2, 'właściciel widzi liczbę, nie karty');
  assert.ok(!JSON.stringify(lista.d).includes(obcy.prosba.kod));
  // wyzwanie z samych drzwi (nie do prośby) nie otwiera zgody
  const w0 = await d.we('/api/drzwi/zacznij', { cialo: { cel: 'zgoda' } });
  const bezWiazania = await d.we('/api/agenci/zgoda', { cialo: { prosba: prawdziwa.prosba.prosba, kod: prawdziwa.prosba.kod, wyzwanie: w0.d.wyzwanie, ...(await d.t.podpisz(w0.d.wyzwanie)) } });
  assert.notEqual(bezWiazania.status, 200, JSON.stringify(bezWiazania.d));
  // wyzwanie wydane do prośby obcego nie zatwierdzi prawdziwej, i odwrotnie
  const wo = await d.we('/api/agenci/wyzwanie', { cialo: { prosba: obcy.prosba.prosba, kod: obcy.prosba.kod } });
  const wp = await d.we('/api/agenci/wyzwanie', { cialo: { prosba: prawdziwa.prosba.prosba, kod: prawdziwa.prosba.kod } });
  const zamiana = await d.we('/api/agenci/zgoda', { cialo: { prosba: prawdziwa.prosba.prosba, kod: prawdziwa.prosba.kod, wyzwanie: wo.d.wyzwanie, ...(await d.t.podpisz(wo.d.wyzwanie)) } });
  assert.notEqual(zamiana.status, 200, 'wyzwanie innej prośby');
  // bez kodu prośby nie da się jej zatwierdzić
  const bezKodu = await d.we('/api/agenci/zgoda', { cialo: { prosba: prawdziwa.prosba.prosba, wyzwanie: wp.d.wyzwanie, ...(await d.t.podpisz(wp.d.wyzwanie)) } });
  assert.equal(bezKodu.status, 404);
  // właściciel wpisuje kod ze swojego ekranu: wpuszczona jest tylko ta prośba
  const zg = await zgodaKodem(d, prawdziwa.prosba.kod);
  assert.equal(zg.d.ok, true, JSON.stringify(zg.d));
  assert.equal((await odpytaj(d, obcy)).d.status, 'czeka', 'obcy nie dostał ani zgody, ani kodu');
  assert.equal((await odpytaj(d, prawdziwa)).d.status, 'zgoda');
  // ten sam program drugi raz: nowe imię, nigdy przejęte z poprzedniej zgody (A1c)
  const drugi = await program(d, { klient: prawdziwa.klient, powrot: prawdziwa.powrot });
  const zg2 = await zgodaKodem(d, drugi.prosba.kod);
  assert.equal(zg2.d.ok, true);
  assert.notEqual(zg2.d.imie, zg.d.imie);
  // obcy telefon nie otwiera
  const trzeci = await program(d);
  const obcyTel = await telefon();
  const zObcego = await zgodaKodem(d, trzeci.prosba.kod, { tel: obcyTel });
  assert.equal(zObcego.status, 401);
});

test('AG5. złe adresy powrotu odbijają się; błąd po sprawdzeniu adresu wraca do programu, a strona wie, czy to pętla (Z7)', async () => {
  const d = await dom();
  for (const zly of ['http://przyklad.test/cb', 'javascript:alert(1)', 'https://x.test/cb#frag', 'https://user:pass@x.test/cb', 'ftp://x.test/cb', 'https://x.test/' + '€'.repeat(100)]) {
    const r = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'zły', redirect_uris: [zly] } });
    assert.equal(r.status, 400, zly);
    assert.equal(r.d.error, 'invalid_redirect_uri', zly);
  }
  assert.equal(pasujePowrot('http://localhost:33418/callback', 'http://localhost:51234/callback'), true);
  assert.equal(pasujePowrot('http://localhost:33418/callback', 'http://localhost:51234/inna'), false);
  assert.equal(poprawnyPowrot('http://127.0.0.1:9/x'), 'http://127.0.0.1:9/x');
  const r = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'konektor', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'] } });
  const p = await pkce();
  const obcy = await d.we('/api/agenci/prosba', { cialo: { client_id: r.d.client_id, redirect_uri: 'https://zly.test/cb', response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256' } });
  assert.equal(obcy.status, 400);
  assert.equal(obcy.d.powrot, undefined, 'adres spoza rejestracji: nic nie odsyłamy');
  const bezPkce = await d.we('/api/agenci/prosba', { cialo: { client_id: r.d.client_id, redirect_uri: 'https://claude.ai/api/mcp/auth_callback', response_type: 'code', state: 'abc' } });
  assert.equal(bezPkce.status, 400);
  assert.equal(new URL(bezPkce.d.powrot).searchParams.get('error'), 'invalid_request');
  assert.equal(bezPkce.d.petla, false, 'pod https strona pokaże link, nie odeśle sama');
  // odmowa właściciela: program dostaje access_denied; dla https też tylko link
  const pr = await program(d, { nazwa: 'Konektor', powrot: 'https://claude.ai/api/mcp/auth_callback' });
  const od = await d.we('/api/agenci/odmowa', { cialo: { prosba: pr.prosba.prosba, kod: pr.prosba.kod } });
  assert.equal(od.d.ok, true, JSON.stringify(od.d));
  const s = await odpytaj(d, pr);
  assert.equal(s.d.status, 'odmowa');
  assert.equal(new URL(s.d.powrot).searchParams.get('error'), 'access_denied');
  assert.equal(s.d.petla, false);
  // zły weryfikator PKCE pali kod
  const pr2 = await program(d);
  await zgodaKodem(d, pr2.prosba.kod);
  const kod = new URL((await odpytaj(d, pr2)).d.powrot).searchParams.get('code');
  assert.equal((await wymien(d, pr2, kod, { weryfikator: 'x'.repeat(50) })).d.error, 'invalid_grant');
  assert.equal((await wymien(d, pr2, kod)).d.error, 'invalid_grant', 'po złej próbie kod nie działa nawet z dobrym weryfikatorem');
});

test('AG6. imię agenta zawsze z przedrostkiem agent- i nigdy cudze; Worker sprawdza to drugi raz (Z4)', async () => {
  const zajete = (i) => ['jozz', 'obserwator', 'srodowisko', 'podglad', 'agent-claude-code'].includes(i);
  assert.equal(imieDla('Jozz', zajete), 'agent-jozz');
  assert.equal(imieDla('Obserwator', zajete), 'agent-obserwator');
  assert.equal(imieDla('Claude Code', zajete), 'agent-claude-code-2');
  assert.equal(imieDla('agent probny', () => false), 'agent-probny');
  assert.equal(imieDla('Łódź Agent', () => false), 'agent-lodz-agent');
  assert.equal(imieDla('', () => false), 'agent-bez-nazwy');
  assert.equal(imieDla('gosc-123', () => false), 'agent-gosc-123');
  const env = { KLUCZE: JSON.stringify({ jozz: await skrot(KLUCZ_WLASCICIELA), 'agent-probny': await skrot('klucz-agenta-probnego-16') }), WLASCICIEL: 'jozz' };
  const zad = new Request(ADRES + '/x', { headers: { authorization: 'Bearer jsk_' + 'a'.repeat(16) + '.' + 'b'.repeat(43) } });
  for (const imie of ['jozz', 'agent-probny', 'obserwator', 'srodowisko', 'gosc-abc', 'Zle Imie']) {
    assert.equal((await ktoTo(zad, env, { agentZMiejsca: async () => ({ imie }) })).ok, false, imie);
  }
  const dobry = await ktoTo(zad, env, { agentZMiejsca: async () => ({ imie: 'agent-muse' }) });
  assert.deepEqual([dobry.ok, dobry.kto, dobry.skad], [true, 'agent-muse', 'agent']);
});

test('AG7. wtyczka: zła wiadomość to błąd protokołu, nie wyjątek; GET i paczki odbija; za duże ciało 413', async () => {
  const d = await dom();
  const { tk } = await wpuszczony(d);
  assert.equal((await d.we('/mcp', { klucz: tk.access_token, cialo: '{nie json' })).d.error.code, -32700);
  assert.equal((await d.we('/mcp', { klucz: tk.access_token, cialo: [{ jsonrpc: '2.0', id: 1, method: 'ping' }] })).d.error.code, -32600);
  assert.equal((await rpc(d, tk.access_token, 'tools/call', { name: 'jaskinia_nie_ma', arguments: {} })).d.error.code, -32602);
  assert.equal((await d.we('/mcp', { metoda: 'GET', klucz: tk.access_token })).status, 405);
  assert.equal((await d.we('/mcp', { klucz: tk.access_token, cialo: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: { x: 'a'.repeat(1100000) } }) })).status, 413);
  const opt = await worker.fetch(new Request(ADRES + '/mcp', { method: 'OPTIONS' }), d.env, {});
  assert.equal(opt.status, 204);
  assert.match(opt.headers.get('access-control-allow-headers'), /authorization/);
});

test('AG8. obcy nie zapycha wejścia: rejestracja bez zapisu, tylko JSON, próg czekających próśb na adres (Z2)', async () => {
  const d = await dom();
  const przed = d.licz.put;
  for (let i = 0; i < 30; i++) {
    const r = await d.we('/api/agenci/rejestracja', { ip: '203.0.113.' + (i % 5), cialo: { client_name: 'zalew ' + i, redirect_uris: ['https://zly.test/cb' + i] } });
    assert.equal(r.status, 201);
  }
  assert.equal(d.licz.put, przed, 'rejestracja niczego nie zapisuje');
  for (const sciezka of ['/api/agenci/rejestracja', '/api/agenci/prosba']) {
    const r = await d.we(sciezka, { typ: 'text/plain', cialo: { client_name: 'x', redirect_uris: ['https://x.test/cb'] } });
    assert.equal(r.status, 400, sciezka + ': prosty POST z cudzej strony');
  }
  // jeden adres: trzy czekające prośby, czwarta odbita; inny adres dalej może
  for (let i = 0; i < 3; i++) await program(d, { ip: '203.0.113.50' });
  const r4 = await d.we('/api/agenci/rejestracja', { ip: '203.0.113.50', cialo: { client_name: 'czwarta', redirect_uris: ['http://localhost:1/cb'] } });
  const p = await pkce();
  const czwarta = await d.we('/api/agenci/prosba', { ip: '203.0.113.50', cialo: { client_id: r4.d.client_id, redirect_uri: 'http://localhost:1/cb', response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256' } });
  assert.equal(czwarta.status, 400);
  assert.match(czwarta.d.blad, /czekają już 3/);
  const inny = await program(d, { ip: '198.51.100.20' });
  assert.equal(inny.prosba.ok, true);
  // podrobiony albo zmieniony client_id
  const zly = await d.we('/api/agenci/prosba', { cialo: { client_id: r4.d.client_id.slice(0, -2) + 'AA', redirect_uri: 'http://localhost:1/cb', response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256' } });
  assert.equal(zly.status, 400);
  assert.match(zly.d.blad, /nie znam tego programu/);
});

test('AG9. nieudany zapis niczego nie udaje: odebranie, które się nie zapisało, nie pokazuje się jako odebrane (Z6); nazwa bez znaków kierunku (Z8)', async () => {
  let psuj = false;
  const d = await dom({ zepsujPut: (k) => psuj && k.startsWith('agenci:rodzina:') });
  const { tk } = await wpuszczony(d);
  const l = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  psuj = true;
  const odb = await d.we('/api/agenci/odbierz', { klucz: KLUCZ_WLASCICIELA, cialo: { rodzina: l.d.wpuszczeni[0].rodzina } });
  assert.equal(odb.status, 503, JSON.stringify(odb.d));
  assert.match(odb.d.blad, /nie zapisał/);
  const l2 = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(l2.d.wpuszczeni[0].odebrany, undefined, 'panel nie udaje odebrania');
  psuj = false;
  assert.equal((await d.we('/api/agenci/odbierz', { klucz: KLUCZ_WLASCICIELA, cialo: { rodzina: l.d.wpuszczeni[0].rodzina } })).d.ok, true);
  d.restart();
  assert.equal((await rpc(d, tk.access_token, 'tools/list')).status, 401, 'po restarcie obiektu odebrane zostaje odebrane');
  assert.equal(czystaNazwa('Claude‮ Code​'), 'Claude Code');
  const r = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'Zły‮edoC', redirect_uris: ['http://localhost:2/cb'] } });
  assert.equal(r.d.client_name, 'ZłyedoC');
});

test('AG10. odebranie zamyka kanał na żywo agenta, a jedno imię ma najwyżej 8 połączeń (Z5)', async () => {
  const d = await dom({ zywe: true });
  const { tk } = await wpuszczony(d);
  const gn = [];
  for (let i = 0; i < 8; i++) {
    const k = await d.kanal(tk.access_token);
    assert.equal(k.status, 101, JSON.stringify(k.d));
    gn.push(k.ws);
  }
  const dziewiate = await d.kanal(tk.access_token);
  assert.equal(dziewiate.status, 429, 'dziewiąte połączenie jednego agenta');
  const l = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  await d.we('/api/agenci/odbierz', { klucz: KLUCZ_WLASCICIELA, cialo: { rodzina: l.d.wpuszczeni[0].rodzina } });
  assert.ok(gn.every((ws) => ws.zamkniete), 'wszystkie gniazda agenta zamknięte po odebraniu');
  assert.equal((await d.kanal(tk.access_token)).status, 401, 'nowego nie otworzy');
});

test('AG11. obcy bez dotknięcia właściciela nie zapisuje nic; zapisy po dotknięciu liczą się w liczniku kosztu (Z9, R1)', async () => {
  const d = await dom();
  const przed = d.licz.put;
  const prosby = [];
  for (let i = 0; i < 6; i++) prosby.push(await program(d, { ip: '203.0.113.' + (60 + i) }));
  for (let i = 0; i < 60; i++) {
    const pr = prosby[i % 6];
    const ip = '198.51.100.' + (i % 30);
    await d.we('/api/agenci/znajdz', { ip, cialo: { kod: pr.prosba.kod } });
    const w = await d.we('/api/agenci/wyzwanie', { ip, cialo: { prosba: pr.prosba.prosba, kod: pr.prosba.kod } });
    assert.equal(w.status, 200, JSON.stringify(w.d));
    await odpytaj(d, pr);
  }
  await d.we('/api/agenci/odmowa', { cialo: { prosba: prosby[0].prosba.prosba, sekret: prosby[0].prosba.sekret } });
  assert.equal(d.licz.put, przed, 'rejestracja, prośby, szukanie, wyzwania, odpytywanie i odmowa nie zapisują nic (R1)');
  assert.equal(d.obiekt.budzet.przekroczony(), false);
  const l = d.obiekt.sql.licznik;
  const zap = l.zapisane;
  await wpuszczony(d);
  assert.ok(l.zapisane > zap, 'wejście po dotknięciu to zapisy widoczne w liczniku');
});

test('AG12. druga runda ataku: typ treści dokładnie, sufit próśb, IPv6 siecią /64, adres powrotu poza domem (R2, R3, R5)', async () => {
  const d = await dom();
  for (const sciezka of ['/api/agenci/rejestracja', '/api/agenci/prosba', '/api/agenci/wyzwanie', '/api/agenci/odmowa', '/api/agenci/zgoda']) {
    const r = await d.we(sciezka, { typ: 'text/plain; application/json', cialo: { client_name: 'x', redirect_uris: ['https://x.test/cb'], kod: 'AAA-AAA' } });
    assert.equal(r.status, 400, sciezka);
  }
  // 20 adresów po 3 prośby: dawny sufit 40 już nie zamyka drzwi prawdziwemu programowi
  for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) await program(d, { ip: '192.0.2.' + i });
  const prawdziwy = await program(d, { ip: '198.51.100.99' });
  assert.equal(prawdziwy.prosba.ok, true);
  // ta sama sieć /64 w różnych zapisach to jeden kubełek
  const { kubelekAdresu } = await import('./agenci.mjs');
  assert.equal(kubelekAdresu('2001:db8:0:0::1'), kubelekAdresu('2001:0db8:0000:0000:ffff::2'));
  assert.equal(kubelekAdresu('2001:db8::3'), kubelekAdresu('2001:db8:0:0:1:2:3:4'));
  assert.notEqual(kubelekAdresu('2001:db8:0:1::1'), kubelekAdresu('2001:db8::1'));
  assert.equal(kubelekAdresu('::ffff:203.0.113.5'), 'v4:203.0.113.5');
  for (const ip of ['2001:db8:0:0::1', '2001:db8::2', '2001:0db8:0000:0000::3']) await program(d, { ip });
  const r4 = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'czwarta', redirect_uris: ['http://localhost:7/cb'] } });
  const p = await pkce();
  const czwarta = await d.we('/api/agenci/prosba', { ip: '2001:db8:0:0:dead:beef::9', cialo: { client_id: r4.d.client_id, redirect_uri: 'http://localhost:7/cb', response_type: 'code', code_challenge: p.wyzwanie, code_challenge_method: 'S256' } });
  assert.equal(czwarta.status, 400, 'czwarta prośba z tej samej sieci /64');
  const naDomu = await d.we('/api/agenci/rejestracja', { cialo: { client_name: 'dom', redirect_uris: [ADRES + '/dom/zly'] } });
  assert.equal(naDomu.d.error, 'invalid_redirect_uri');
});

test('AG13. podróbka klucza odświeżenia z jawnej rodziny nie zamyka wejścia (R4); dwie zgody naraz dają różne imiona (R11)', async () => {
  const d = await dom();
  const { pr, tk } = await wpuszczony(d);
  const n1 = await odswiez(d, pr, tk.refresh_token);
  assert.equal(n1.status, 200);
  const rodzina = /^jskr_([A-Za-z0-9_-]{16})\./.exec(tk.refresh_token)[1];
  const podrobka = `jskr_${rodzina}.1.${b64uZ(crypto.getRandomValues(new Uint8Array(32)))}`;
  assert.equal((await odswiez(d, pr, podrobka)).d.error, 'invalid_grant');
  assert.equal((await rpc(d, n1.d.access_token, 'tools/list')).status, 200, 'wejście żyje: podróbka nic nie zamknęła');
  const lista = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(lista.d.wpuszczeni[0].odebrany, undefined);
  // dwie prośby tego samego programu zatwierdzone naraz
  const a = await program(d, { ip: '198.51.100.31' });
  const b = await program(d, { ip: '198.51.100.32' });
  const [za, zb] = await Promise.all([zgodaKodem(d, a.prosba.kod), zgodaKodem(d, b.prosba.kod)]);
  assert.equal(za.d.ok && zb.d.ok, true, JSON.stringify([za.d, zb.d]));
  assert.notEqual(za.d.imie, zb.d.imie);
});

test('AG14. zgoda, której wejście się nie zapisało, mówi prawdę i nie zostawia działającego klucza (R7); obce klucze nie puchną w pamięci (R8); znaki tagów wycięte (R9); próg prób kodu (R10)', async () => {
  let psuj = false;
  const d = await dom({ zepsujPut: (k) => psuj && k.startsWith('agenci:rodzina:') });
  const pr = await program(d);
  psuj = true;
  const zg = await zgodaKodem(d, pr.prosba.kod);
  assert.equal(zg.status, 503, JSON.stringify(zg.d));
  assert.match(zg.d.blad, /nową prośbę/);
  psuj = false;
  assert.equal((await odpytaj(d, pr)).d.status, 'czeka', 'prośba nie udaje zgody');
  const l = await d.we('/api/agenci/wpuszczeni', { metoda: 'GET', klucz: KLUCZ_WLASCICIELA });
  assert.equal(l.d.wpuszczeni.length, 0, 'na liście nie ma wejścia, które się nie zapisało');
  const { tk } = await wpuszczony(d, { ip: '198.51.100.40' });
  assert.equal((await rpc(d, tk.access_token, 'tools/list')).status, 200, 'nowa prośba działa');
  for (let i = 0; i < 40; i++) {
    const obcy = `jsk_${b64uZ(crypto.getRandomValues(new Uint8Array(12)))}.${b64uZ(crypto.getRandomValues(new Uint8Array(32)))}`;
    assert.equal((await rpc(d, obcy, 'tools/list')).status, 401);
  }
  assert.ok((d.obiekt._agenciRodziny ? d.obiekt._agenciRodziny.size : 0) <= 2, 'braków się nie zapamiętuje');
  assert.equal(czystaNazwa('Claude\u{E0041}\u{E0042} Code\u00ad'), 'Claude Code');
  const pr2 = await program(d, { ip: '198.51.100.41' });
  let ostatni;
  for (let i = 0; i < 21; i++) ostatni = await d.we('/api/agenci/zgoda', { ip: '203.0.113.77', cialo: { prosba: pr2.prosba.prosba, kod: 'ZZZ-ZZ' + (i % 10) } });
  assert.equal(ostatni.status, 429, 'zgadywanie kodu ma próg');
});

test('AG-K. konektor Claude ocenia dom z pełnego adresu; okno dostaje sam host i flagę (rysa Neona i Muse, 17 XII 2026)', () => {
  assert.equal(konektorClaude('https://claude.ai/api/mcp/auth_callback'), true);
  assert.equal(konektorClaude('https://claude.ai/inna/sciezka'), false, 'sam host claude.ai to jeszcze nie konektor');
  assert.equal(konektorClaude('https://claude.ai:8443/api/mcp/x'), false);
  assert.equal(konektorClaude('http://claude.ai/api/mcp/x'), false);
  assert.equal(konektorClaude('https://claude.ai.obcy.test/api/mcp/x'), false);
  assert.equal(konektorClaude('http://127.0.0.1:8977/powrot'), false);
  assert.equal(konektorClaude('nie adres'), false);
});
