// Przyrządy ataku drugiej linii na drogę z akcji (POST rozmowy z tokenem OIDC GitHuba). 9 XII 2026, Opus Code (druga linia,
// nie autor zmiany). Wszystko lokalnie: sieć jest zamknięta strażnikiem, klucze to lokalne pary RSA, GitHub to atrapa.
import assert from 'node:assert/strict';
import { Miejsce } from '../miejsce-do.mjs';
import { sqlZNode } from '../sql-node.mjs';
import { WYSTAWCA, REPOZYTORIUM, WORKFLOW, ADRES_KLUCZY, ID_REPOZYTORIUM, ID_WLASCICIELA } from '../oidc.mjs';

// --- strażnik sieci: żaden sprawdzian nie wyjdzie do GitHuba ani nigdzie indziej ---------------------------------------
// Sprawdzian, który chce odpowiedzi z „sieci”, ustawia siec.obsluga = async (url, init) => Response.
export const siec = { obsluga: null, proby: [] };
globalThis.fetch = async (url, init) => {
  const u = String(url && typeof url === 'object' && 'url' in url ? url.url : url);
  siec.proby.push(u);
  if (siec.obsluga) return siec.obsluga(u, init);
  throw new Error('strażnik sieci: zablokowane wyjście do ' + u);
};

export const ADRES = 'https://jaskinia.przyklad.test';
// Od poprawek po tym ataku token jest wystawiany dla JEDNEGO domu: aud to adres domu (A11).
export const ODBIORCA = ADRES;

// Baza licząca jak w worker/budzet.test.mjs: zapytanie zmieniające to jeden zapisany wiersz, czytane po odczytaniu wyniku.
// To podłoga (Cloudflare liczy też indeksy), nie miara.
export function bazaLiczaca() {
  const sql = sqlZNode();
  return {
    transakcja: sql.transakcja,
    exec(q, ...p) {
      const k = sql.exec(q, ...p);
      const pisze = /^\s*(INSERT|UPDATE|DELETE)/i.test(q);
      let odcz = false;
      return { toArray() { odcz = true; return k.toArray(); }, get rowsRead() { return odcz && !pisze ? k.toArray().length : 0; }, get rowsWritten() { return pisze ? 1 : 0; }, [Symbol.iterator]() { odcz = true; return k.toArray()[Symbol.iterator](); } };
    },
  };
}

// Magazyn obiektu, który przeżywa „restart”: nowy Miejsce na tym samym ctx traci pamięć instancji, baza i KV zostają.
// KV klonuje wartości jak prawdziwy ctx.storage.
export function magazyn({ liczaca = false, psujGet = false, psujPut = false } = {}) {
  const kv = new Map();
  const storage = {
    sql: liczaca ? bazaLiczaca() : sqlZNode(),
    put: async (k, v) => { if (psujPut) throw new Error('put padł'); kv.set(k, structuredClone(v)); },
    get: async (k) => { if (psujGet) throw new Error('get padł'); return structuredClone(kv.get(k)); },
    delete: async (k) => kv.delete(k),
  };
  return { ctx: { storage }, kv };
}
export const miejsceNa = (mg, env = {}) => new Miejsce(mg.ctx, { WLASCICIEL: 'jozz', SEKRET_SESJI: undefined, ...env });

export const zad = (sciezka, { kto = '', metoda = 'GET', cialo, naglowki = {} } = {}) => new Request(ADRES + sciezka, {
  method: metoda, headers: { 'x-kto': kto, 'x-origin': ADRES, 'content-type': 'application/json', ...naglowki },
  body: cialo === undefined ? undefined : typeof cialo === 'string' ? cialo : JSON.stringify(cialo),
});

// Dom z jedną rzeczą projektu i jedną uwagą właściciela (jak przygotuj() w worker/rozmowa.test.mjs).
export async function przygotuj(o) {
  await o.fetch(zad('/api/drzwi/stan'));
  const repo = await o.srod.ruch('jozz', { op: 'at-repo-0001', co: 'poloz', rodzaj: 'notatka/1', cechy: { tytul: 'projekt' } });
  const uwaga = await o.srod.ruch('jozz', { op: 'at-uwaga-001', co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: 'to mnie uwiera', dotyczy: [repo.rzecz] } });
  assert.equal(uwaga.ok, true, JSON.stringify(uwaga));
  return { repo: repo.rzecz, uwaga: uwaga.rzecz };
}
export const plik = (odpowiada_na, od, tresc, naglowek = '') => `---\nodpowiada_na: ${odpowiada_na}\nod: ${od}\n${naglowek}---\n${tresc}\n`;

// --- wystawca tokenów: lokalna para RSA udająca klucz GitHuba -----------------------------------------------------------
export const b64u = (u8) => Buffer.from(u8).toString('base64url');
export const b64uJ = (o) => b64u(Buffer.from(JSON.stringify(o)));
export async function wystawca(kid = 'k1') {
  const para = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', para.publicKey)), kid };
  const podpiszSurowe = async (h, p) => b64u(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', para.privateKey, new TextEncoder().encode(h + '.' + p))));
  const podpisz = async (roszczenia, { naglowek = { alg: 'RS256', kid, typ: 'JWT' } } = {}) => {
    const h = b64uJ(naglowek), p = typeof roszczenia === 'string' ? roszczenia : b64uJ(roszczenia);
    return h + '.' + p + '.' + (await podpiszSurowe(h, p));
  };
  return { jwk, podpisz, podpiszSurowe, para };
}
export const dobre = (teraz = Date.now(), inne = {}) => ({
  iss: WYSTAWCA, aud: ODBIORCA, repository: REPOZYTORIUM, repository_owner: 'Jozzpoly', repository_id: ID_REPOZYTORIUM, repository_owner_id: ID_WLASCICIELA, event_name: 'push', ref: 'refs/heads/main', job_workflow_ref: WORKFLOW,
  iat: Math.floor(teraz / 1000) - 5, nbf: Math.floor(teraz / 1000) - 5, exp: Math.floor(teraz / 1000) + 300, jti: crypto.randomUUID(), run_id: '4242', ...inne,
});
// Atrapa JWKS GitHuba: liczy pytania; status != 200 udaje awarię.
export function jwks(klucze, { status = 200 } = {}) {
  const f = async (url) => {
    f.pytan++;
    f.adresy.push(url);
    if (url !== ADRES_KLUCZY) return new Response('nie ten adres', { status: 404 });
    return new Response(JSON.stringify({ keys: klucze }), { status });
  };
  f.pytan = 0;
  f.adresy = [];
  return f;
}
// Odpowiedzi tej samej uwagi widziane przez dom (wszystkie, bez okularów).
export const odpowiedziPod = (o, uwaga) => o.srod.spis({ rodzaj: 'slowo/1', limit: 1000 }).filter((s) => s.cechy.odpowiada_na === uwaga);
