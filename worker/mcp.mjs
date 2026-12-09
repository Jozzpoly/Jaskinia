// Drzwi MCP w samym Workerze (9 XII 2026, Opus Code, wejście agentów). Status: próba (TYMCZASOWE.md).
//
// Do 9 XII narzędzia Jaskini dla agenta istniały tylko jako proces na komputerze (proby/n1-narzedzia-agenta), więc agent
// w chmurze (Muse, Opus czatu) nie miał czym wejść. Tu ten sam rdzeń (mcp-narzedzia.mjs) stoi pod adresem domu: transport
// HTTP z MCP 2025-06-18, jedna wiadomość JSON-RPC w POST, odpowiedź JSON, bez strumienia i bez sesji po stronie serwera.
//
// Wpuszcza tylko z kluczem. Bez klucza odpowiada 401 z adresem opisu zasobu (RFC 9728), a program sam przechodzi drogę
// OAuth: rejestracja, prośba, zgoda właściciela dotknięciem, klucz (agenci.mjs). Kluczem może być też klucz z ustawienia
// KLUCZE. Każde narzędzie woła zwykłe drzwi domu (/api/srodowisko/...) wewnątrz tego samego Workera, z tym samym kluczem,
// więc prawa, koszty i historia są dokładnie takie, jak przy wołaniu domu wprost: wtyczka nie dokłada żadnej władzy.
import { utworzSerwer } from './mcp-narzedzia.mjs';
import { ADRES_MCP } from './agenci.mjs';

export const CORS_MCP = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'www-authenticate, mcp-session-id, mcp-protocol-version',
};
export const PREFLIGHT = {
  ...CORS_MCP,
  'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
  'access-control-allow-headers': 'authorization, content-type, accept, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-max-age': '86400',
};
const CIALO_MCP_NAJWYZEJ = 1024 * 1024;
const WERSJA = '0.2.0-wejscie-agentow';

async function tekstZGranica(request, granica) {
  const dl = Number(request.headers.get('content-length'));
  if (Number.isFinite(dl) && dl > granica) return null;
  const t = await request.text();
  return t.length > granica ? null : t;
}

// `ktoTo` i `opcje` jak w index.mjs; `wewnetrzny(request, kto)` woła drzwi środowiska w tym samym Workerze, z tożsamością
// już ustaloną tutaj (bez wychodzenia do sieci i bez drugiego pytania Miejsca o klucz).
export async function obsluzMcp(request, env, { ktoTo, opcje, wewnetrzny }) {
  const url = new URL(request.url);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: PREFLIGHT });
  const meta = url.origin + '/.well-known/oauth-protected-resource' + ADRES_MCP;
  const odmowa = (opis, blad) => new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32001, message: opis } }), {
    status: 401,
    headers: { 'content-type': 'application/json; charset=utf-8', 'www-authenticate': `Bearer resource_metadata="${meta}"${blad ? `, error="${blad}"` : ''}`, ...CORS_MCP },
  });
  const naglowek = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S{16,256})$/i.exec(naglowek);
  if (!m) return odmowa(`Ta wtyczka wpuszcza agentów z kluczem. O klucz program prosi sam (OAuth, opis: ${url.origin}/.well-known/oauth-authorization-server), a właściciel zgadza się dotknięciem. Bez klucza dom czyta się pod ${url.origin}/co-tu-jest.`, null);
  // Tożsamość tylko z klucza: ciastko właściciela tu nie wchodzi, bo wtyczkę woła program, nie strona.
  const k = await ktoTo(new Request(request.url, { headers: { authorization: naglowek } }), env, opcje);
  if (!k.ok) return odmowa('ten klucz nie otwiera tego domu (wygasł albo właściciel odebrał wejście): program poprosi o nowy', 'invalid_token');
  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ blad: 'ta wtyczka nie otwiera strumienia ani sesji: wiadomości wysyła się POST-em' }), { status: 405, headers: { allow: 'POST, OPTIONS', 'content-type': 'application/json; charset=utf-8', ...CORS_MCP } });
  }
  const t = await tekstZGranica(request, CIALO_MCP_NAJWYZEJ);
  if (t === null) return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `wiadomość może mieć najwyżej ${CIALO_MCP_NAJWYZEJ} bajtów` } }), { status: 413, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_MCP } });
  const serwer = utworzSerwer({
    adres: url.origin, klucz: m[1], kto: k.kto, wersja: WERSJA,
    // Ślad w historii: ruch zrobiony przez wtyczkę niesie ciało „mcp” (nagłówek X-Cialo, punkt 5 w /co-tu-jest).
    fetchFn: (u, init) => { const h = new Headers(init.headers); h.set('x-cialo', 'mcp'); return wewnetrzny(new Request(u, { ...init, headers: h }), k.kto); },
  });
  const r = await serwer.wiersz(t);
  if (r === null) return new Response(null, { status: 202, headers: CORS_MCP });
  return new Response(JSON.stringify(r), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_MCP } });
}
