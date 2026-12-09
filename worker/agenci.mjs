// WEJŚCIE AGENTÓW (9 XII 2026, Opus Code). Status: próba (TYMCZASOWE.md).
//
// Po co. Jego słowa z 16 XI (rejestr potrzeb, poz. 112): „Jaskinia ma być też przedeewszystkim oczami i rękami i uszami
// agentów, cudo gdyby kiedyś mogli agenci wywoływać narzędzia w jaskini bezpośrednio tak jak tetaz możecie z operą czy
// githubem”. Do 9 XII dom miał opis dla agenta (/co-tu-jest) i drzwi do ruchu z kluczem, ale żaden agent nie miał klucza.
// Klucz był „jego decyzją o dostępie”, a on 7 XII zapytał: „jak dawac te klucze agentom aby nie mogły im wyciec ?”. Nikt
// mu nie odpowiedział mechanizmem. 9 XII o 02:50 Muse (agent Mety) powiedział mu, że Jaskinia nie jest gotowa na agenta,
// a on nam, że mamy go prowadzić, bo on tego nie rozumie i nie ma takich kompetencji.
//
// Jak. Tak jak konektor w Claude:
// 1. Program agenta sam prosi dom o wejście: OAuth 2.1 z rejestracją klienta (RFC 7591) i PKCE (S256).
// 2. Właściciel widzi na stronie /wejscie-agenta/ jedno zdanie i dotyka odciskiem. To ten sam podpis co przy wejściu
//    do drzwi, z celem „zgoda”: sama sesja z ciastka nie wystarcza, jak przy dodaniu urządzenia.
// 3. Klucz rodzi się w domu i idzie prosto do programu agenta. Nie widzi go właściciel ani żaden agent. Nie leży w żadnym
//    pliku ani w rzeczach: w Miejscu leżą same skróty SHA-256.
// 4. Klucz dostępu żyje godzinę. Klucz odświeżenia żyje 30 dni i zmienia się przy każdym użyciu; ponowne użycie starego
//    znaczy, że ktoś go skopiował, więc zamyka całą rodzinę kluczy tego wejścia.
// 5. Odebranie wejścia: jeden guzik na tej samej stronie.
//
// Co może agent z takim kluczem: to samo co każdy uczestnik z rolą agent (punkt 4 w /co-tu-jest). W obszarach z prawem
// prowadzic ruch ma skutek od razu, gdzie indziej jest propozycją do właściciela, a usunąć nie może niczego.
//
// Gdzie leży stan: jeden wpis w pamięci klucz-wartość obiektu (agenci:stan), nie w spisie rzeczy, bo to nie fakt o świecie
// i nie jedzie w wywozie. Uczestnik (uczestnik/1, rola agent) powstaje w rzeczach przy zgodzie, bo od 17 XI prawa bierze się
// z rzeczy uczestnika (miejsce-do.mjs: _poznaj).
//
// Znane granice (TYMCZASOWE.md):
// - maszyna czasu cofa ten wpis razem z całą bazą obiektu (rodzina P8/C2), więc odebrany klucz odświeżenia wraca po
//   cofnięciu domu do chwili sprzed odebrania;
// - nazwę programu podaje sam program, więc strona zgody pokazuje też, dokąd pójdzie klucz, i kod do porównania na dwóch
//   ekranach.
import { json } from './trasy.mjs';
import { skrot, poprawneImie } from './miejsce.mjs';
import { b64uZ } from './drzwi.mjs';
import { dotkniecieWlasciciela } from './drzwi-http.mjs';
import { IMIONA_ZASTRZEZONE, PRZEDROSTEK_GOSCIA } from './klucze.mjs';

export const ADRES_AGENTOW = '/api/agenci/';
// Wewnętrzna ścieżka: Worker pyta Miejsce, czyj jest klucz (skrót), zanim ustali, kto przyszedł. Z zewnątrz jej nie ma.
export const ADRES_AGENTA_WEWN = '/wewn/agent';
export const STRONA_ZGODY = '/wejscie-agenta/';
export const ADRES_MCP = '/mcp';
export const ZAKRES = 'jaskinia';
export const CIALO_AGENTOW_NAJWYZEJ = 16 * 1024;

const KLUCZ_STANU = 'agenci:stan';
const PROSBA_WAZNA_MS = 15 * 60 * 1000;
const PO_ZGODZIE_MS = 5 * 60 * 1000;
const KOD_WAZNY_MS = 10 * 60 * 1000;
export const DOSTEP_WAZNY_MS = 60 * 60 * 1000;
export const ODSWIEZENIE_WAZNE_MS = 30 * 24 * 60 * 60 * 1000;
const KLIENT_BEZ_ZGODY_MS = 24 * 60 * 60 * 1000;
const KLIENTOW_NAJWYZEJ = 200;
const PROSB_NAJWYZEJ = 20;
const KODOW_NAJWYZEJ = 40;
const WPUSZCZONYCH_NAJWYZEJ = 100;
const ZETONOW_NAJWYZEJ = 600;
const ZUZYTYCH_NAJWYZEJ = 400;
const REJESTRACJI_NA_GODZINE = 20;
const PROSB_NA_GODZINE = 40;
const PETLA = ['127.0.0.1', 'localhost', '[::1]'];
const BEZ_PAMIECI = { 'cache-control': 'no-store' };
// Token i rejestracja przychodzą od programów, nie od tej strony (np. narzędzie w przeglądarce): odpowiedź może czytać
// każdy adres, bo ciastek tu nie ma, a wszystko niesie samo ciało żądania.
const NAGLOWKI_OAUTH = { 'cache-control': 'no-store', pragma: 'no-cache', 'access-control-allow-origin': '*' };

// --- opis dla programów (RFC 9728 i RFC 8414): czyste funkcje, podaje je sam Worker bez Miejsca ----------------------------
export const metadaneZasobu = (origin) => ({
  resource: origin + ADRES_MCP,
  authorization_servers: [origin],
  scopes_supported: [ZAKRES],
  bearer_methods_supported: ['header'],
  resource_name: 'Jaskinia',
  resource_documentation: origin + '/co-tu-jest',
});
export const metadaneSerwera = (origin) => ({
  issuer: origin,
  authorization_endpoint: origin + STRONA_ZGODY,
  token_endpoint: origin + ADRES_AGENTOW + 'token',
  registration_endpoint: origin + ADRES_AGENTOW + 'rejestracja',
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: [ZAKRES],
  service_documentation: origin + '/co-tu-jest',
});

// --- drobne -------------------------------------------------------------------------------------------------------------
const los = (n = 32) => b64uZ(crypto.getRandomValues(new Uint8Array(n)));
const ALFABET_KODU = 'ACDEFHJKLMNPRTUVWXY34679';
const kodLudzki = () => {
  const z = Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => ALFABET_KODU[x % ALFABET_KODU.length]).join('');
  return z.slice(0, 3) + '-' + z.slice(3);
};
const pkceS256 = async (weryfikator) => b64uZ(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(weryfikator))));
const WERYFIKATOR = /^[A-Za-z0-9._~-]{43,128}$/;
const WYZWANIE_PKCE = /^[A-Za-z0-9_-]{43,128}$/;
const iso = (t) => new Date(t).toISOString();

// Adres powrotu programu: https gdziekolwiek albo http tylko na tym samym komputerze (RFC 8252). Bez # i bez hasła w adresie.
export function poprawnyPowrot(u) {
  if (typeof u !== 'string' || !u || u.length > 500) return null;
  let x;
  try { x = new URL(u); } catch { return null; }
  if (x.hash || x.username || x.password) return null;
  if (x.protocol === 'https:') return x.href;
  if (x.protocol === 'http:' && PETLA.includes(x.hostname)) return x.href;
  return null;
}
// Ten sam adres powrotu. Na tym samym komputerze port może się różnić (RFC 8252, 7.3): program co raz otwiera inny.
export function pasujePowrot(zarejestrowany, podany) {
  if (zarejestrowany === podany) return true;
  let a, b;
  try { a = new URL(zarejestrowany); b = new URL(podany); } catch { return false; }
  return a.protocol === 'http:' && b.protocol === 'http:' && PETLA.includes(a.hostname) && a.hostname === b.hostname
    && a.pathname === b.pathname && a.search === b.search && !b.hash && !b.username && !b.password;
}
const opisPowrotu = (u) => {
  try {
    const x = new URL(u);
    return PETLA.includes(x.hostname) ? `program na komputerze, na którym otwarto tę prośbę (${x.hostname})` : x.hostname;
  } catch { return '?'; }
};
const dopisz = (u, pola) => {
  const x = new URL(u);
  for (const [k, v] of Object.entries(pola)) if (v !== undefined && v !== null && v !== '') x.searchParams.set(k, String(v));
  return x.href;
};
const zasobNasz = (r, origin) => [origin, origin + '/', origin + ADRES_MCP, origin + ADRES_MCP + '/'].includes(String(r));

// Imię agenta w Miejscu, z nazwy programu. Nigdy imię właściciela, automatu, gościa ani nikogo, kto już tu jest.
export function imieDla(nazwa, zajete) {
  let baza = String(nazwa || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[łŁ]/g, 'l').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');
  if (!/^[a-z]/.test(baza) || baza.startsWith(PRZEDROSTEK_GOSCIA)) baza = ('agent-' + baza).replace(/-+$/, '').slice(0, 30).replace(/-+$/, '');
  let imie = baza;
  for (let i = 2; zajete(imie) || !poprawneImie(imie); i++) {
    if (i > 999) throw new Error('nie umiem nadać imienia temu agentowi');
    imie = baza.slice(0, 34) + '-' + i;
  }
  return imie;
}

// --- pamięć: jeden wpis, w instancji trzymany jako źródło prawdy ---------------------------------------------------------
// Zmiany robimy synchronicznie na obiekcie w pamięci i dopiero potem zapisujemy; każde czekanie (skrót, dotknięcie) jest
// PRZED zmianą, a po nim szukamy rzeczy jeszcze raz. Dzięki temu dwa żądania naraz nie zgubią sobie zmian.
const pusty = () => ({ wersja: 1, klienci: {}, prosby: [], kody: [], zetony: {}, zuzyte: {}, wpuszczeni: [] });
const maPamiec = (m) => !!(m.ctx && m.ctx.storage && typeof m.ctx.storage.get === 'function' && typeof m.ctx.storage.put === 'function');
async function stanAgentow(m) {
  if (m._agenci) return m._agenci;
  if (!maPamiec(m)) throw new Error('brak pamięci obiektu');
  if (!m._agenciObietnica) {
    m._agenciObietnica = Promise.resolve(m.ctx.storage.get(KLUCZ_STANU)).then((s) => {
      m._agenci = s && typeof s === 'object' && s.wersja === 1 ? { ...pusty(), ...s } : pusty();
      return m._agenci;
    }, (e) => { m._agenciObietnica = null; throw e; });
  }
  return m._agenciObietnica;
}
const zapiszStan = (m) => m.ctx.storage.put(KLUCZ_STANU, m._agenci);

function sprzatnij(s, teraz) {
  s.prosby = s.prosby.filter((p) => p.az > teraz);
  s.kody = s.kody.filter((k) => k.az > teraz);
  for (const [h, z] of Object.entries(s.zetony)) if (!(z.az > teraz)) delete s.zetony[h];
  for (const [h, z] of Object.entries(s.zuzyte)) if (!(z.az > teraz)) delete s.zuzyte[h];
  const uzywani = new Set([...s.wpuszczeni.map((w) => w.klient), ...s.prosby.map((p) => p.klient)]);
  for (const [id, k] of Object.entries(s.klienci)) if (!uzywani.has(id) && !(k.kiedy + KLIENT_BEZ_ZGODY_MS > teraz)) delete s.klienci[id];
}

// Próg w pamięci instancji, jak w drzwiach: kosztuje zero, działa wtedy, gdy ktoś wali w drzwi.
function ponad(m, kubelek, ile, okno = 60 * 60 * 1000) {
  const teraz = Date.now();
  if (!m._agenciProgi || m._agenciProgi.size > 2000) m._agenciProgi = new Map();
  const k = m._agenciProgi.get(kubelek);
  if (!k || k.od + okno < teraz) { m._agenciProgi.set(kubelek, { od: teraz, ile: 1 }); return false; }
  return ++k.ile > ile;
}

async function cialo(request) {
  const t = await request.text();
  if (t.length > CIALO_AGENTOW_NAJWYZEJ) return { zaDuze: true, c: null };
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/x-www-form-urlencoded')) return { c: Object.fromEntries(new URLSearchParams(t)) };
  if (!t) return { c: {} };
  try { const c = JSON.parse(t); return { c: c && typeof c === 'object' && !Array.isArray(c) ? c : null }; } catch { return { c: null }; }
}
const bladOAuth = (error, opis, status = 400) => json({ error, error_description: opis }, status, NAGLOWKI_OAUTH);

// Wydanie pary kluczy w rodzinie (jedno wpuszczenie = jedna rodzina). Losowanie i skróty idą PRZED jakąkolwiek zmianą
// stanu (noweKlucze), a wstawienie jest synchroniczne (wstawKlucze): między sprawdzeniem a zapisem nie ma czekania.
async function noweKlucze() {
  const dostep = 'jsk_' + los(32);
  const odswiez = 'jskr_' + los(32);
  const [hd, ho] = await Promise.all([skrot(dostep), skrot(odswiez)]);
  return { dostep, odswiez, hd, ho };
}
function wstawKlucze(s, n, { imie, klient, rodzina }, teraz) {
  s.zetony[n.hd] = { imie, klient, rodzina, rodzaj: 'dostep', az: teraz + DOSTEP_WAZNY_MS };
  s.zetony[n.ho] = { imie, klient, rodzina, rodzaj: 'odswiez', az: teraz + ODSWIEZENIE_WAZNE_MS };
  const nadmiar = Object.keys(s.zetony).length - ZETONOW_NAJWYZEJ;
  if (nadmiar > 0) {
    const najstarsze = Object.entries(s.zetony).sort((a, b) => a[1].az - b[1].az).slice(0, nadmiar);
    for (const [h] of najstarsze) delete s.zetony[h];
  }
  return { access_token: n.dostep, token_type: 'Bearer', expires_in: Math.round(DOSTEP_WAZNY_MS / 1000), refresh_token: n.odswiez, scope: ZAKRES };
}
function zamknijRodzine(s, rodzina, teraz, powod) {
  for (const [h, z] of Object.entries(s.zetony)) if (z.rodzina === rodzina) delete s.zetony[h];
  s.kody = s.kody.filter((k) => k.rodzina !== rodzina);
  const w = s.wpuszczeni.find((x) => x.rodzina === rodzina);
  if (w && !w.odebrany) { w.odebrany = teraz; w.powod = powod; }
}

// Czyj jest klucz dostępu (Worker pyta przy każdym żądaniu z kluczem, którego nie ma w ustawieniu KLUCZE). Nic nie zapisuje.
export async function agentZTokenu(m, h) {
  if (typeof h !== 'string' || !/^[0-9a-f]{64}$/.test(h)) return null;
  const s = await stanAgentow(m);
  const z = s.zetony[h];
  const teraz = Date.now();
  if (!z || z.rodzaj !== 'dostep' || !(z.az > teraz)) return null;
  const w = s.wpuszczeni.find((x) => x.rodzina === z.rodzina);
  if (!w || w.odebrany) return null;
  w.ostatnio = teraz;
  return { imie: z.imie };
}

export async function obsluzAgentow(m, request) {
  const url = new URL(request.url);
  const krok = url.pathname.slice(ADRES_AGENTOW.length);
  const kto = request.headers.get('x-kto') || null;
  const wlasciciel = m.rdzen.wlasciciel;
  const jestWlascicielem = !!kto && kto === wlasciciel;
  const ip = request.headers.get('x-ip') || '?';
  const origin = (() => { try { return new URL(request.headers.get('x-origin') || request.url).origin; } catch { return null; } })();
  const teraz = Date.now();
  let s;
  try { s = await stanAgentow(m); } catch { return json({ ok: false, blad: 'pamięć wejścia agentów nie odpowiada; spróbuj za chwilę' }, 503, BEZ_PAMIECI); }
  sprzatnij(s, teraz);
  const budzetStoi = () => (m.budzet && typeof m.budzet.przekroczony === 'function' && m.budzet.przekroczony());

  // --- rejestracja programu (RFC 7591) -----------------------------------------------------------------------------------
  if (krok === 'rejestracja') {
    if (request.method !== 'POST') return bladOAuth('invalid_request', 'rejestracja programu: POST z JSON (RFC 7591)', 405);
    if (ponad(m, 'rej:' + ip, REJESTRACJI_NA_GODZINE)) return bladOAuth('invalid_request', 'za dużo rejestracji z tego adresu w ciągu godziny', 429);
    const { c, zaDuze } = await cialo(request);
    if (zaDuze) return bladOAuth('invalid_request', `ciało rejestracji może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów`, 413);
    if (!c) return bladOAuth('invalid_client_metadata', 'ciało ma być obiektem JSON');
    const powroty = Array.isArray(c.redirect_uris) ? c.redirect_uris : [];
    if (!powroty.length || powroty.length > 5) return bladOAuth('invalid_redirect_uri', 'redirect_uris: od 1 do 5 adresów');
    const dobre = powroty.map(poprawnyPowrot);
    if (dobre.some((x) => !x)) return bladOAuth('invalid_redirect_uri', 'adres powrotu musi być https albo http na tym samym komputerze (127.0.0.1, localhost, [::1]), bez # i bez hasła');
    if (c.grant_types !== undefined && (!Array.isArray(c.grant_types) || c.grant_types.some((g) => !['authorization_code', 'refresh_token'].includes(g)))) return bladOAuth('invalid_client_metadata', 'grant_types: tylko authorization_code i refresh_token');
    if (c.response_types !== undefined && (!Array.isArray(c.response_types) || c.response_types.some((r) => r !== 'code'))) return bladOAuth('invalid_client_metadata', 'response_types: tylko code');
    if (budzetStoi()) return bladOAuth('temporarily_unavailable', 'dom doszedł do dobowego limitu zapisów; rejestracja wróci po północy UTC', 503);
    if (Object.keys(s.klienci).length >= KLIENTOW_NAJWYZEJ) return bladOAuth('temporarily_unavailable', 'za dużo zarejestrowanych programów bez zgody właściciela; spróbuj za dobę', 503);
    const nazwa = typeof c.client_name === 'string' && c.client_name.trim() ? c.client_name.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80) : 'program bez nazwy';
    const id = 'jsk-klient-' + los(16);
    s.klienci[id] = { nazwa, powroty: dobre, kiedy: teraz };
    await zapiszStan(m);
    return json({
      client_id: id, client_id_issued_at: Math.floor(teraz / 1000), client_name: nazwa, redirect_uris: dobre,
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: ZAKRES,
    }, 201, NAGLOWKI_OAUTH);
  }

  // --- prośba o wejście: zakłada ją strona zgody z parametrami OAuth, a potem pyta o jej los -----------------------------
  if (krok === 'prosba' && request.method === 'POST') {
    if (ponad(m, 'pro:' + ip, PROSB_NA_GODZINE)) return json({ ok: false, blad: 'za dużo próśb z tego adresu w ciągu godziny' }, 429, BEZ_PAMIECI);
    const { c, zaDuze } = await cialo(request);
    if (zaDuze || !c) return json({ ok: false, blad: 'prośba to obiekt JSON z parametrami OAuth z adresu strony' }, zaDuze ? 413 : 400, BEZ_PAMIECI);
    const klient = typeof c.client_id === 'string' && Object.prototype.hasOwnProperty.call(s.klienci, c.client_id) ? s.klienci[c.client_id] : null;
    if (!klient) return json({ ok: false, blad: 'nie znam tego programu (client_id); niech zarejestruje się jeszcze raz' }, 400, BEZ_PAMIECI);
    const powrot = typeof c.redirect_uri === 'string' && c.redirect_uri ? c.redirect_uri : (klient.powroty.length === 1 ? klient.powroty[0] : null);
    if (!powrot || !poprawnyPowrot(powrot) || !klient.powroty.some((z) => pasujePowrot(z, powrot))) {
      return json({ ok: false, blad: 'ten adres powrotu nie należy do tego programu, więc nic tam nie wysyłam' }, 400, BEZ_PAMIECI);
    }
    // Od tej chwili błąd wraca do programu jego adresem powrotu (RFC 6749, 4.1.2.1): strona mówi go i odsyła.
    const stan = typeof c.state === 'string' ? c.state : '';
    const zwrot = (error, opis) => json({ ok: false, blad: opis, powrot: dopisz(powrot, { error, error_description: opis, state: stan }) }, 400, BEZ_PAMIECI);
    if (stan.length > 1000) return zwrot('invalid_request', 'state ma najwyżej 1000 znaków');
    if (c.response_type !== 'code') return zwrot('unsupported_response_type', 'ten dom wydaje tylko kod (response_type=code)');
    if (c.code_challenge_method !== 'S256' || !WYZWANIE_PKCE.test(String(c.code_challenge || ''))) return zwrot('invalid_request', 'potrzebne PKCE: code_challenge z metodą S256');
    if (c.scope !== undefined && c.scope !== '' && !String(c.scope).split(' ').filter(Boolean).every((x) => x === ZAKRES)) return zwrot('invalid_scope', 'jedyny zakres to ' + ZAKRES);
    if (c.resource !== undefined && c.resource !== '' && !zasobNasz(c.resource, origin)) return zwrot('invalid_target', `ten dom wydaje klucze tylko do ${origin}${ADRES_MCP}`);
    if (budzetStoi()) return zwrot('temporarily_unavailable', 'dom doszedł do dobowego limitu zapisów; spróbuj po północy UTC');
    if (s.prosby.length >= PROSB_NAJWYZEJ) return zwrot('temporarily_unavailable', 'za dużo próśb czeka naraz; spróbuj za kwadrans');
    const sekretProsby = los(32);
    const hs = await skrot(sekretProsby);
    const p = { id: los(12), sekret: hs, klient: c.client_id, powrot, pkce: c.code_challenge, stan, kiedy: teraz, az: teraz + PROSBA_WAZNA_MS, status: 'czeka', kod: kodLudzki() };
    s.prosby.push(p);
    await zapiszStan(m);
    return json({ ok: true, prosba: p.id, sekret: sekretProsby, kod: p.kod, program: klient.nazwa, dokad: opisPowrotu(powrot), wazna_do: iso(p.az), wlasciciel_tu: jestWlascicielem }, 200, BEZ_PAMIECI);
  }
  if (krok === 'prosba' && request.method === 'GET') {
    const id = url.searchParams.get('id') || '';
    const sek = url.searchParams.get('sekret') || '';
    const p0 = s.prosby.find((x) => x.id === id);
    const hs = sek ? await skrot(sek) : '';
    const p = s.prosby.find((x) => x.id === id && x === p0);
    if (!p || !hs || hs !== p.sekret) return json({ ok: false, blad: 'nie ma takiej prośby: wygasła albo już ją odebrano' }, 404, BEZ_PAMIECI);
    if (p.status === 'czeka') return json({ ok: true, status: 'czeka', kod: p.kod, wazna_do: iso(p.az) }, 200, BEZ_PAMIECI);
    if (p.status === 'odmowa') {
      s.prosby = s.prosby.filter((x) => x !== p);
      await zapiszStan(m);
      return json({ ok: true, status: 'odmowa', powrot: dopisz(p.powrot, { error: 'access_denied', error_description: 'właściciel nie wpuścił tego programu', state: p.stan }) }, 200, BEZ_PAMIECI);
    }
    // zgoda: kod jednorazowy dostaje tylko ta strona, która zna sekret prośby, i tylko raz
    const kod = 'jskk_' + los(32);
    const hk = await skrot(kod);
    if (!s.prosby.includes(p) || p.status !== 'zgoda') return json({ ok: false, blad: 'tę prośbę już odebrano' }, 404, BEZ_PAMIECI);
    s.prosby = s.prosby.filter((x) => x !== p);
    s.kody.push({ skrot: hk, klient: p.klient, powrot: p.powrot, pkce: p.pkce, imie: p.imie, rodzina: p.rodzina, az: teraz + KOD_WAZNY_MS });
    if (s.kody.length > KODOW_NAJWYZEJ) s.kody.splice(0, s.kody.length - KODOW_NAJWYZEJ);
    await zapiszStan(m);
    return json({ ok: true, status: 'zgoda', imie: p.imie, powrot: dopisz(p.powrot, { code: kod, state: p.stan }) }, 200, BEZ_PAMIECI);
  }

  // --- właściciel: co czeka i kto jest w środku ----------------------------------------------------------------------
  if (krok === 'prosby') {
    if (!jestWlascicielem) return json({ ok: false, blad: 'prośby i listę wpuszczonych widzi tylko właściciel: wejdź drzwiami (odcisk) i wróć tutaj' }, 403, BEZ_PAMIECI);
    return json({
      ok: true,
      prosby: s.prosby.filter((p) => p.status === 'czeka').map((p) => ({ id: p.id, kod: p.kod, program: (s.klienci[p.klient] || {}).nazwa || 'program', dokad: opisPowrotu(p.powrot), kiedy: iso(p.kiedy), wazna_do: iso(p.az) })),
      wpuszczeni: s.wpuszczeni.slice().reverse().map((w) => ({ rodzina: w.rodzina, imie: w.imie, program: w.nazwa, od: iso(w.od), ostatnio: w.ostatnio ? iso(w.ostatnio) : null, ...(w.odebrany ? { odebrany: iso(w.odebrany), powod: w.powod || '' } : {}) })),
    }, 200, BEZ_PAMIECI);
  }

  if (request.method !== 'POST') return json({ ok: false, blad: 'ten krok przyjmuje POST' }, 405, BEZ_PAMIECI);

  // --- zgoda: świeże dotknięcie właściciela (to samo co dodanie urządzenia) ----------------------------------------
  if (krok === 'zgoda') {
    const { c, zaDuze } = await cialo(request);
    if (zaDuze || !c) return json({ ok: false, blad: 'zgoda to obiekt JSON: prosba i podpis dotknięcia' }, 400, BEZ_PAMIECI);
    if (!s.prosby.some((x) => x.id === c.prosba && x.status === 'czeka')) return json({ ok: false, blad: 'tej prośby już nie ma: wygasła albo ktoś ją rozstrzygnął' }, 404, BEZ_PAMIECI);
    if (budzetStoi()) return json({ ok: false, blad: 'dom doszedł do dobowego limitu zapisów; wpuszczenie wróci po północy UTC' }, 503, BEZ_PAMIECI);
    const d = await dotkniecieWlasciciela(m, request, c, 'zgoda');
    if (!d.ok) return json({ ok: false, blad: d.blad }, d.status, BEZ_PAMIECI);
    const p = s.prosby.find((x) => x.id === c.prosba && x.status === 'czeka');
    if (!p) return json({ ok: false, blad: 'tej prośby już nie ma: wygasła albo ktoś ją rozstrzygnął' }, 404, BEZ_PAMIECI);
    const klient = s.klienci[p.klient] || { nazwa: 'program' };
    const poprzedni = s.wpuszczeni.slice().reverse().find((w) => w.klient === p.klient);
    const znane = new Set([wlasciciel, ...IMIONA_ZASTRZEZONE, 'podglad', ...(request.headers.get('x-imiona') || '').split(',').filter(Boolean)]);
    for (const u of m.srod.wszystkie({ rodzaj: 'uczestnik/1', odlozone: 'razem' })) if (u.cechy && typeof u.cechy.imie === 'string') znane.add(u.cechy.imie);
    const cudze = new Set(s.wpuszczeni.filter((w) => w.klient !== p.klient).map((w) => w.imie));
    let imie;
    if (poprzedni && !cudze.has(poprzedni.imie)) imie = poprzedni.imie;
    else {
      try { imie = imieDla(klient.nazwa, (i) => znane.has(i) || cudze.has(i) || i.startsWith(PRZEDROSTEK_GOSCIA)); } catch (e) { return json({ ok: false, blad: String(e.message || e) }, 500, BEZ_PAMIECI); }
    }
    const rodzina = los(12);
    p.status = 'zgoda';
    p.imie = imie;
    p.rodzina = rodzina;
    p.az = Math.max(p.az, teraz + PO_ZGODZIE_MS);
    s.wpuszczeni.push({ rodzina, imie, klient: p.klient, nazwa: klient.nazwa, od: teraz, urzadzenie: String(d.poswiadczenie.cechy.nazwa || '').slice(0, 80) });
    if (s.wpuszczeni.length > WPUSZCZONYCH_NAJWYZEJ) {
      const stare = s.wpuszczeni.findIndex((w) => w.odebrany);
      if (stare >= 0) s.wpuszczeni.splice(stare, 1);
    }
    await zapiszStan(m);
    // Uczestnik w rzeczach: prawa bierze się z jego rzeczy (rola agent), a historia ma pokazać, kto to jest.
    try {
      await m.srod.zasiej([{ nazwa: 'uczestnik-' + imie, rodzaj: 'uczestnik/1', cechy: { imie, rola: 'agent', opis: `Agent wpuszczony przez właściciela dotknięciem na stronie ${STRONA_ZGODY} (program: ${klient.nazwa}). Wejście odbiera ta sama strona.` } }]);
      if (m.znani) m.znani.add(imie);
    } catch (e) {
      zamknijRodzine(s, rodzina, teraz, 'uczestnik się nie zapisał');
      p.status = 'odmowa';
      await zapiszStan(m);
      return json({ ok: false, blad: 'agenta nie udało się zapisać jako uczestnika: ' + String((e && e.message) || e).slice(0, 200) }, 500, BEZ_PAMIECI);
    }
    return json({ ok: true, skutek: 'wpuszczony', imie, program: klient.nazwa }, 200, BEZ_PAMIECI);
  }

  if (krok === 'odmowa') {
    if (!jestWlascicielem) return json({ ok: false, blad: 'odmawia właściciel: wejdź drzwiami (odcisk) i wróć tutaj' }, 403, BEZ_PAMIECI);
    const { c } = await cialo(request);
    const p = c ? s.prosby.find((x) => x.id === c.prosba && x.status === 'czeka') : null;
    if (!p) return json({ ok: false, blad: 'tej prośby już nie ma' }, 404, BEZ_PAMIECI);
    p.status = 'odmowa';
    p.az = Math.max(p.az, teraz + PO_ZGODZIE_MS);
    await zapiszStan(m);
    return json({ ok: true, skutek: 'odmowa' }, 200, BEZ_PAMIECI);
  }

  if (krok === 'odbierz') {
    if (!jestWlascicielem) return json({ ok: false, blad: 'wejście odbiera właściciel: wejdź drzwiami (odcisk) i wróć tutaj' }, 403, BEZ_PAMIECI);
    const { c } = await cialo(request);
    const w = c ? s.wpuszczeni.find((x) => x.rodzina === c.rodzina) : null;
    if (!w) return json({ ok: false, blad: 'nie ma takiego wejścia' }, 404, BEZ_PAMIECI);
    zamknijRodzine(s, w.rodzina, teraz, 'odebrał właściciel');
    await zapiszStan(m);
    return json({ ok: true, skutek: 'odebrane', imie: w.imie }, 200, BEZ_PAMIECI);
  }

  // --- token (RFC 6749 z PKCE, RFC 7636) -----------------------------------------------------------------------------
  if (krok === 'token') {
    const { c, zaDuze } = await cialo(request);
    if (zaDuze) return bladOAuth('invalid_request', `ciało może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów`, 413);
    if (!c) return bladOAuth('invalid_request', 'ciało: application/x-www-form-urlencoded albo JSON');
    const klientId = typeof c.client_id === 'string' ? c.client_id : '';
    if (ponad(m, 'tok:' + ip, 120, 60 * 1000)) return bladOAuth('slow_down', 'za dużo prób w ciągu minuty', 429);
    if (c.grant_type === 'authorization_code') {
      const kod = typeof c.code === 'string' ? c.code : '';
      const weryfikator = typeof c.code_verifier === 'string' ? c.code_verifier : '';
      if (!kod || !klientId) return bladOAuth('invalid_request', 'potrzebne code i client_id');
      const hk = await skrot(kod);
      const pk = WERYFIKATOR.test(weryfikator) ? await pkceS256(weryfikator) : null;
      const n = await noweKlucze();
      const k = s.kody.find((x) => x.skrot === hk);
      // Kod jest jednorazowy także wtedy, gdy próba się nie uda: inaczej dałoby się zgadywać weryfikator.
      if (k) s.kody = s.kody.filter((x) => x !== k);
      if (!k || !(k.az > teraz)) { if (k) await zapiszStan(m); return bladOAuth('invalid_grant', 'ten kod nie istnieje, wygasł albo już go użyto'); }
      const w = s.wpuszczeni.find((x) => x.rodzina === k.rodzina);
      if (k.klient !== klientId || !w || w.odebrany) { await zapiszStan(m); return bladOAuth('invalid_grant', 'ten kod wydano innemu programowi albo wejście już odebrano'); }
      if (typeof c.redirect_uri === 'string' ? c.redirect_uri !== k.powrot : false) { await zapiszStan(m); return bladOAuth('invalid_grant', 'redirect_uri inny niż w prośbie'); }
      if (!pk || pk !== k.pkce) { await zapiszStan(m); return bladOAuth('invalid_grant', 'code_verifier nie pasuje do code_challenge (PKCE)'); }
      const klucze = wstawKlucze(s, n, { imie: k.imie, klient: k.klient, rodzina: k.rodzina }, teraz);
      await zapiszStan(m);
      return json(klucze, 200, NAGLOWKI_OAUTH);
    }
    if (c.grant_type === 'refresh_token') {
      const rt = typeof c.refresh_token === 'string' ? c.refresh_token : '';
      if (!rt) return bladOAuth('invalid_request', 'potrzebny refresh_token');
      const h = await skrot(rt);
      const n = await noweKlucze();
      const z = s.zetony[h];
      if (!z || z.rodzaj !== 'odswiez') {
        // Ponowne użycie zużytego klucza odświeżenia: ktoś ma jego kopię. Zamykamy całą rodzinę (RFC 9700, 4.14).
        const zz = s.zuzyte[h];
        if (zz) { zamknijRodzine(s, zz.rodzina, teraz, 'ponowne użycie zużytego klucza odświeżenia'); await zapiszStan(m); }
        return bladOAuth('invalid_grant', 'ten klucz odświeżenia nie działa (wygasł, odebrany albo już użyty)');
      }
      if (klientId && z.klient !== klientId) return bladOAuth('invalid_grant', 'ten klucz odświeżenia wydano innemu programowi');
      const w = s.wpuszczeni.find((x) => x.rodzina === z.rodzina);
      if (!(z.az > teraz) || !w || w.odebrany) return bladOAuth('invalid_grant', 'wejście wygasło albo właściciel je odebrał');
      delete s.zetony[h];
      s.zuzyte[h] = { rodzina: z.rodzina, az: teraz + ODSWIEZENIE_WAZNE_MS };
      const nadmiar = Object.keys(s.zuzyte).length - ZUZYTYCH_NAJWYZEJ;
      if (nadmiar > 0) for (const k of Object.keys(s.zuzyte).slice(0, nadmiar)) delete s.zuzyte[k];
      // Stare klucze dostępu tej rodziny gasną razem z odświeżeniem: działa zawsze tylko ostatni.
      for (const [hh, zz] of Object.entries(s.zetony)) if (zz.rodzina === z.rodzina && zz.rodzaj === 'dostep') delete s.zetony[hh];
      const klucze = wstawKlucze(s, n, { imie: z.imie, klient: z.klient, rodzina: z.rodzina }, teraz);
      await zapiszStan(m);
      return json(klucze, 200, NAGLOWKI_OAUTH);
    }
    return bladOAuth('unsupported_grant_type', 'grant_type: authorization_code albo refresh_token');
  }

  return json({ ok: false, blad: 'wejście agentów ma kroki: rejestracja, prosba (POST i GET), prosby, zgoda, odmowa, odbierz, token' }, 404, BEZ_PAMIECI);
}
