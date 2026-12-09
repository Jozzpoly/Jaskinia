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
// 2. Przeglądarka, którą otworzył program, pokazuje KOD prośby. Właściciel zgadza się świeżym dotknięciem (odcisk), na
//    tym samym ekranie albo na telefonie po przepisaniu kodu, jak user_code w RFC 8628. Dotknięcie jest związane z tą
//    jedną prośbą (wyzwanie wydane do niej), a sama sesja z ciastka nie wystarcza, jak przy dodaniu urządzenia.
// 3. Klucz rodzi się w domu i idzie do programu przez tę przeglądarkę. Nie widzi go właściciel ani żaden agent. Nie leży
//    w żadnym pliku ani w rzeczach: w Miejscu leżą same skróty SHA-256.
// 4. Klucz dostępu żyje godzinę. Klucz odświeżenia żyje 30 dni i przy każdym użyciu przechodzi do następnego pokolenia;
//    klucz starszego pokolenia znaczy, że ktoś ma kopię, więc zamyka całe wejście.
// 5. Odebranie wejścia: jeden guzik na tej samej stronie. Zamyka też połączenia na żywo tego agenta.
//
// Co może agent z takim kluczem: to samo co każdy uczestnik z rolą agent (punkt 4 w /co-tu-jest). W obszarach z prawem
// prowadzic ruch ma skutek od razu, gdzie indziej jest propozycją do właściciela, a usunąć nie może niczego.
//
// Po niezależnym ataku z 9 XII (raport: wspólna pamięć agentów, narzedzia/atak-niezalezny-2026-12-09-agenci/RAPORT.md):
// - Z1: do 9 XII panel pokazywał listę cudzych próśb z guzikiem „Wpuść”, a kod dostawał każdy, kto założył prośbę. Teraz
//   zgoda wymaga kodu z ekranu prośby, a wyzwanie dotknięcia jest związane z prośbą (`los` wyzwania w prośbie);
// - Z2: rejestracja nic nie zapisuje (client_id to podpisany żeton), prośby mają próg na adres, ciała tylko JSON;
// - Z3: klucz odświeżenia niesie rodzinę i pokolenie, zamiast wspólnej listy zużytych, którą dało się przepełnić;
// - Z4: imię agenta zawsze z przedrostkiem `agent-` i nigdy nie przechodzi na nową zgodę;
// - Z5: odebranie zamyka gniazda kanału na żywo (próg gniazd na imię stoi w miejsce-do.mjs);
// - Z6: stan w osobnych wpisach, zapisywany PRZED podmianą w pamięci, długość adresu po normalizacji;
// - Z7: przy błędzie i odmowie strona nie odsyła sama pod obcy https;
// - Z8: znaki kierunku i niewidoczne wycięte z nazwy programu;
// - Z9: odczyty i zapisy pamięci obiektu liczą się w x-koszt i w dobowym bezpieczniku.
//
// Znane granice (TYMCZASOWE.md):
// - maszyna czasu cofa wpisy razem z całą bazą obiektu (rodzina P8/C2), więc odebrane wejście wraca po cofnięciu domu;
// - skrypt podany spod tego samego adresu (/dom/, rodzina L1 z 8 XII) może sam założyć prośbę i poprosić o dotknięcie:
//   okno systemu wygląda jak przy wejściu. Zamknie to dopiero zabranie cudzego HTML z adresu domu.
import { json } from './trasy.mjs';
import { skrot, poprawneImie } from './miejsce.mjs';
import { b64uZ, b64uDo, zrobWyzwanie, czytajWyzwanie, WYZWANIE_WAZNE_MS } from './drzwi.mjs';
import { dotkniecieWlasciciela, sekretDrzwi } from './drzwi-http.mjs';
import { IMIONA_ZASTRZEZONE, PRZEDROSTEK_GOSCIA } from './klucze.mjs';
import { stanGniazda, KOD_ZLY_KLUCZ } from './zywe.mjs';

export const ADRES_AGENTOW = '/api/agenci/';
// Wewnętrzna ścieżka: Worker pyta Miejsce, czyj jest klucz (rodzina i skrót), zanim ustali, kto przyszedł.
export const ADRES_AGENTA_WEWN = '/wewn/agent';
export const STRONA_ZGODY = '/wejscie-agenta/';
export const ADRES_MCP = '/mcp';
export const ZAKRES = 'jaskinia';
export const CIALO_AGENTOW_NAJWYZEJ = 16 * 1024;
export const PRZEDROSTEK_AGENTA = 'agent-';
// Kształt kluczy: rodzina (16 znaków) jawnie w kluczu, bo bez niej nie da się poznać kopii (Z3) ani znaleźć wejścia.
export const KLUCZ_DOSTEPU = /^jsk_([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{43})$/;
const KLUCZ_ODSWIEZENIA = /^jskr_([A-Za-z0-9_-]{16})\.(\d{1,9})\.([A-Za-z0-9_-]{43})$/;

const KLUCZ_PROSB = 'agenci:prosby';
const KLUCZ_RODZIN = 'agenci:rodziny';
const kluczRodziny = (id) => 'agenci:rodzina:' + id;
const PROSBA_WAZNA_MS = 10 * 60 * 1000;
const PO_ZGODZIE_MS = 5 * 60 * 1000;
const KOD_WAZNY_MS = 10 * 60 * 1000;
export const DOSTEP_WAZNY_MS = 60 * 60 * 1000;
export const ODSWIEZENIE_WAZNE_MS = 30 * 24 * 60 * 60 * 1000;
// Dwa odświeżenia naraz tym samym kluczem (np. dwie sesje programu na jednym zapisie) to nie kradzież (uwaga U1):
// drugie w tym oknie dostaje odmowę, ale wejście zostaje.
const LASKA_ODSWIEZENIA_MS = 30 * 1000;
const PROSB_NAJWYZEJ = 40;
const PROSB_Z_ADRESU = 3;
const RODZIN_NAJWYZEJ = 100;
const POWROT_NAJDLUZSZY = 500;
const POWROTOW_NAJWYZEJ = 3;
const PETLA = ['127.0.0.1', 'localhost', '[::1]'];
const BEZ_PAMIECI = { 'cache-control': 'no-store' };
// Token i rejestracja przychodzą od programów: odpowiedź może czytać każdy adres, bo ciastek tu nie ma, a rejestracja
// niczego nie zapisuje (Z2), więc obca strona nie ma czym tu zapchać domu.
const NAGLOWKI_OAUTH = { 'cache-control': 'no-store', pragma: 'no-cache', 'access-control-allow-origin': '*' };
const T = new TextEncoder();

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
// Kod wpisany ręką: bez myślnika, spacji i wielkości liter.
export const kodZWpisu = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const pkceS256 = async (weryfikator) => b64uZ(new Uint8Array(await crypto.subtle.digest('SHA-256', T.encode(weryfikator))));
const WERYFIKATOR = /^[A-Za-z0-9._~-]{43,128}$/;
const WYZWANIE_PKCE = /^[A-Za-z0-9_-]{43,128}$/;
const iso = (t) => new Date(t).toISOString();
// Znaki sterujące, kierunku i niewidoczne (Z8): RLO przewracał w karcie resztę wiersza razem z kodem.
const NIEWIDOCZNE = /[\u0000-\u001f\u007f؜​-‏‪-‮⁠-⁩﻿]/g;
export const czystaNazwa = (s) => String(s || '').replace(NIEWIDOCZNE, '').trim().slice(0, 80);
// Adres pukającego do progów: IPv6 liczy się całą siecią /64, bo jedno łącze ma ich miliardy.
const kubelekAdresu = (ip) => {
  const s = String(ip || '?');
  return s.includes(':') ? 'v6:' + s.split(':').slice(0, 4).join(':') : 'v4:' + s;
};

// Adres powrotu programu: https gdziekolwiek albo http tylko na tym samym komputerze (RFC 8252). Bez # i bez hasła.
// Długość liczy się PO normalizacji (Z6: znak spoza ASCII rósł do dziewięciu).
export function poprawnyPowrot(u) {
  if (typeof u !== 'string' || !u || u.length > POWROT_NAJDLUZSZY) return null;
  let x;
  try { x = new URL(u); } catch { return null; }
  if (x.hash || x.username || x.password || x.href.length > POWROT_NAJDLUZSZY) return null;
  if (x.protocol === 'https:') return x.href;
  if (x.protocol === 'http:' && PETLA.includes(x.hostname)) return x.href;
  return null;
}
const naPetli = (u) => { try { const x = new URL(u); return x.protocol === 'http:' && PETLA.includes(x.hostname); } catch { return false; } };
// Ten sam adres powrotu. Na tym samym komputerze port może się różnić (RFC 8252, 7.3): program co raz otwiera inny.
export function pasujePowrot(zarejestrowany, podany) {
  if (zarejestrowany === podany) return true;
  let a, b;
  try { a = new URL(zarejestrowany); b = new URL(podany); } catch { return false; }
  return a.protocol === 'http:' && b.protocol === 'http:' && PETLA.includes(a.hostname) && a.hostname === b.hostname
    && a.pathname === b.pathname && a.search === b.search && !b.hash && !b.username && !b.password;
}
const hostPowrotu = (u) => { try { return new URL(u).hostname; } catch { return '?'; } };
const dopisz = (u, pola) => {
  const x = new URL(u);
  for (const [k, v] of Object.entries(pola)) if (v !== undefined && v !== null && v !== '') x.searchParams.set(k, String(v));
  return x.href;
};
const zasobNasz = (r, origin) => [origin, origin + '/', origin + ADRES_MCP, origin + ADRES_MCP + '/'].includes(String(r));

// Imię agenta w Miejscu: zawsze z przedrostkiem `agent-` (Z4: `jozz-2`, `obserwator-2` czytały się w historii jak
// właściciel i automat), nigdy zajęte i nigdy przejęte z poprzedniej zgody tego samego programu.
export function imieDla(nazwa, zajete) {
  let baza = String(nazwa || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[łŁ]/g, 'l').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 26).replace(/-+$/, '');
  if (baza.startsWith('agent-')) baza = baza.slice(6);
  baza = PRZEDROSTEK_AGENTA + (baza || 'bez-nazwy');
  let imie = baza;
  for (let i = 2; zajete(imie) || !poprawneImie(imie) || imie.startsWith(PRZEDROSTEK_GOSCIA); i++) {
    if (i > 999) throw new Error('nie umiem nadać imienia temu agentowi');
    imie = baza.slice(0, 34) + '-' + i;
  }
  return imie;
}

// --- program agenta bez zapisu: client_id to podpisany żeton (Z2) -----------------------------------------------------
// Podpis kluczem wyprowadzonym z sekretu drzwi Miejsca; nic nie leży w pamięci, więc rejestracja nie ma czego zapchać.
async function kluczPodpisu(m) {
  if (m._agenciPodpis) return m._agenciPodpis;
  const s = await sekretDrzwi(m);
  if (!s) return null;
  m._agenciPodpis = await crypto.subtle.importKey('raw', T.encode('agenci/klient/1|' + s), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
  return m._agenciPodpis;
}
async function zrobKlienta(m, { nazwa, powroty, teraz }) {
  const k = await kluczPodpisu(m);
  if (!k) return null;
  const tresc = b64uZ(T.encode(JSON.stringify({ n: nazwa, r: powroty, t: Math.floor(teraz / 1000) })));
  const podpis = b64uZ(new Uint8Array(await crypto.subtle.sign('HMAC', k, T.encode('klient/1.' + tresc))));
  return 'jskp1.' + tresc + '.' + podpis;
}
async function czytajKlienta(m, id) {
  if (typeof id !== 'string' || id.length > 4096) return null;
  const c = id.split('.');
  if (c.length !== 3 || c[0] !== 'jskp1') return null;
  const k = await kluczPodpisu(m);
  if (!k) return null;
  let dobry = false;
  try { dobry = await crypto.subtle.verify('HMAC', k, b64uDo(c[2]), T.encode('klient/1.' + c[1])); } catch { dobry = false; }
  if (!dobry) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(b64uDo(c[1])));
    if (typeof d.n === 'string' && Array.isArray(d.r) && d.r.every((u) => typeof u === 'string')) return { id, nazwa: d.n, powroty: d.r };
  } catch { /* zły zapis: jak nieznany */ }
  return null;
}

// --- pamięć: osobne wpisy, zapis PRZED podmianą w pamięci instancji (Z6) ----------------------------------------------
// Odczyty i zapisy pamięci obiektu Cloudflare liczy jako wiersze konta, więc liczą się też tutaj (Z9: licznik z budzet.mjs
// jest źródłem x-koszt i sumy doby).
const liczCzytane = (m, n = 1) => { const l = m.sql && m.sql.licznik; if (l) l.czytane += n; };
const liczZapisane = (m, n = 1) => { const l = m.sql && m.sql.licznik; if (l) l.zapisane += n; };
const maPamiec = (m) => !!(m.ctx && m.ctx.storage && typeof m.ctx.storage.get === 'function' && typeof m.ctx.storage.put === 'function');
async function wez(m, klucz) { liczCzytane(m); return m.ctx.storage.get(klucz); }
async function poloz(m, klucz, wartosc) { await m.ctx.storage.put(klucz, wartosc); liczZapisane(m); }

async function prosby(m) {
  if (m._agenciProsby) return m._agenciProsby;
  const s = await wez(m, KLUCZ_PROSB);
  m._agenciProsby ??= Array.isArray(s) ? s : [];
  return m._agenciProsby;
}
async function zapiszProsby(m, nowe) { await poloz(m, KLUCZ_PROSB, nowe); m._agenciProsby = nowe; }
async function indeksRodzin(m) {
  if (m._agenciIndeks) return m._agenciIndeks;
  const s = await wez(m, KLUCZ_RODZIN);
  m._agenciIndeks ??= Array.isArray(s) ? s : [];
  return m._agenciIndeks;
}
async function rodzina(m, id) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(id)) return null;
  m._agenciRodziny ??= new Map();
  if (m._agenciRodziny.has(id)) return m._agenciRodziny.get(id);
  const g = await wez(m, kluczRodziny(id));
  if (!m._agenciRodziny.has(id)) m._agenciRodziny.set(id, g && typeof g === 'object' ? g : null);
  return m._agenciRodziny.get(id);
}
async function zapiszRodzine(m, g) {
  await poloz(m, kluczRodziny(g.rodzina), g);
  (m._agenciRodziny ??= new Map()).set(g.rodzina, g);
}

// Próg w pamięci instancji, jak w drzwiach: kosztuje zero. Przy przepełnieniu wypadają najstarsze kubełki, a nie wszystkie
// naraz (Z2: zerowanie całej mapy po 2001 adresach oddawało każdemu jego próg).
function ponad(m, kubelek, ile, okno = 60 * 60 * 1000) {
  const teraz = Date.now();
  const mapa = (m._agenciProgi ??= new Map());
  const k = mapa.get(kubelek);
  if (!k || k.od + okno < teraz) {
    mapa.delete(kubelek);
    mapa.set(kubelek, { od: teraz, ile: 1 });
    if (mapa.size > 2000) for (const klucz of mapa.keys()) { mapa.delete(klucz); if (mapa.size <= 1500) break; }
    return false;
  }
  return ++k.ile > ile;
}

// Ciało: JSON (forma tylko dla tokenu). Prosty POST z cudzej strony (text/plain) nie przechodzi (Z2).
async function cialo(request, { forma = false } = {}) {
  const ct = (request.headers.get('content-type') || '').toLowerCase();
  const t = await request.text();
  if (t.length > CIALO_AGENTOW_NAJWYZEJ) return { zaDuze: true, c: null };
  if (forma && ct.includes('application/x-www-form-urlencoded')) return { c: Object.fromEntries(new URLSearchParams(t)) };
  if (!ct.includes('application/json')) return { zlyTyp: true, c: null };
  if (!t) return { c: {} };
  try { const c = JSON.parse(t); return { c: c && typeof c === 'object' && !Array.isArray(c) ? c : null }; } catch { return { c: null }; }
}
const ZLY_TYP = 'ciało ma mieć Content-Type: application/json';
const bladOAuth = (error, opis, status = 400) => json({ error, error_description: opis }, status, NAGLOWKI_OAUTH);
const odmowa = (blad, status = 400) => json({ ok: false, blad }, status, BEZ_PAMIECI);

// Klucze: losowanie i skróty idą PRZED jakąkolwiek zmianą stanu.
async function noweKlucze(rodzinaId, pokolenie) {
  const dostep = `jsk_${rodzinaId}.${los(32)}`;
  const odswiez = `jskr_${rodzinaId}.${pokolenie}.${los(32)}`;
  const [hd, ho] = await Promise.all([skrot(dostep), skrot(odswiez)]);
  return { dostep, odswiez, hd, ho, pokolenie };
}
const odpowiedzKluczy = (n) => ({ access_token: n.dostep, token_type: 'Bearer', expires_in: Math.round(DOSTEP_WAZNY_MS / 1000), refresh_token: n.odswiez, scope: ZAKRES });

// Gniazda kanału na żywo tego agenta (Z5): odebrane wejście nie może dalej słuchać ani być „obecne”.
function zamknijGniazda(m, imie) {
  let n = 0;
  const lista = typeof m._gniazda === 'function' ? m._gniazda() : [];
  for (const ws of lista) {
    if (stanGniazda(ws).kto !== imie) continue;
    try { ws.close(KOD_ZLY_KLUCZ, 'wejście odebrane'); n++; } catch { /* już zamknięte */ }
  }
  return n;
}
async function zamknijRodzine(m, g, teraz, powod) {
  if (!g || g.odebrany) return g;
  const nowa = { ...g, odebrany: teraz, powod, dostep: null, odswiez: null };
  await zapiszRodzine(m, nowa);
  zamknijGniazda(m, g.imie);
  return nowa;
}

// Czyj jest klucz dostępu: Worker podaje rodzinę i skrót klucza. Nic nie zapisuje (ostatnia obecność tylko w pamięci).
export async function agentZTokenu(m, { rodzina: id, skrot: h } = {}) {
  if (typeof h !== 'string' || !/^[0-9a-f]{64}$/.test(h)) return null;
  if (!maPamiec(m)) return null;
  const g = await rodzina(m, id);
  if (!g || g.odebrany || !g.dostep || g.dostep.skrot !== h || !(g.dostep.az > Date.now())) return null;
  g.ostatnio = Date.now();
  return { imie: g.imie };
}

export async function obsluzAgentow(m, request) {
  const url = new URL(request.url);
  const krok = url.pathname.slice(ADRES_AGENTOW.length);
  const kto = request.headers.get('x-kto') || null;
  const wlasciciel = m.rdzen.wlasciciel;
  const jestWlascicielem = !!kto && kto === wlasciciel;
  const adres = kubelekAdresu(request.headers.get('x-ip'));
  const origin = (() => { try { return new URL(request.headers.get('x-origin') || request.url).origin; } catch { return null; } })();
  const teraz = Date.now();
  if (!maPamiec(m)) return odmowa('to Miejsce nie ma pamięci obiektu, więc nie wpuszcza agentów', 503);
  const budzetStoi = () => (m.budzet && typeof m.budzet.przekroczony === 'function' && m.budzet.przekroczony());
  // Każdy krok, który zmienia stan, kończy się zapisem; gdy zapis zawiedzie, nic się w pamięci nie zmieniło (Z6).
  const NIE_ZAPISALO = 'dom nie zapisał tej zmiany (pamięć obiektu nie odpowiedziała); nic się nie zmieniło, spróbuj jeszcze raz';
  try {
    // --- rejestracja programu (RFC 7591), bez zapisu -------------------------------------------------------------------
    if (krok === 'rejestracja') {
      if (request.method !== 'POST') return bladOAuth('invalid_request', 'rejestracja programu: POST z JSON (RFC 7591)', 405);
      if (ponad(m, 'rej:' + adres, 60)) return bladOAuth('invalid_request', 'za dużo rejestracji z tego adresu w ciągu godziny', 429);
      const { c, zaDuze, zlyTyp } = await cialo(request);
      if (zaDuze) return bladOAuth('invalid_request', `ciało rejestracji może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów`, 413);
      if (zlyTyp) return bladOAuth('invalid_client_metadata', ZLY_TYP);
      if (!c) return bladOAuth('invalid_client_metadata', 'ciało ma być obiektem JSON');
      const powroty = Array.isArray(c.redirect_uris) ? c.redirect_uris : [];
      if (!powroty.length || powroty.length > POWROTOW_NAJWYZEJ) return bladOAuth('invalid_redirect_uri', `redirect_uris: od 1 do ${POWROTOW_NAJWYZEJ} adresów`);
      const dobre = powroty.map(poprawnyPowrot);
      if (dobre.some((x) => !x)) return bladOAuth('invalid_redirect_uri', `adres powrotu: https albo http na tym samym komputerze (127.0.0.1, localhost, [::1]), bez # i hasła, najwyżej ${POWROT_NAJDLUZSZY} znaków`);
      if (c.grant_types !== undefined && (!Array.isArray(c.grant_types) || c.grant_types.some((g) => !['authorization_code', 'refresh_token'].includes(g)))) return bladOAuth('invalid_client_metadata', 'grant_types: tylko authorization_code i refresh_token');
      if (c.response_types !== undefined && (!Array.isArray(c.response_types) || c.response_types.some((r) => r !== 'code'))) return bladOAuth('invalid_client_metadata', 'response_types: tylko code');
      const nazwa = czystaNazwa(c.client_name) || 'program bez nazwy';
      const id = await zrobKlienta(m, { nazwa, powroty: dobre, teraz });
      if (!id) return bladOAuth('temporarily_unavailable', 'dom nie ma jeszcze sekretu drzwi', 503);
      return json({
        client_id: id, client_id_issued_at: Math.floor(teraz / 1000), client_name: nazwa, redirect_uris: dobre,
        grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none', scope: ZAKRES,
      }, 201, NAGLOWKI_OAUTH);
    }

    // --- prośba o wejście: zakłada ją strona zgody z parametrami OAuth z adresu, a potem pyta o jej los --------------
    if (krok === 'prosba' && request.method === 'POST') {
      if (ponad(m, 'pro:' + adres, 20)) return odmowa('za dużo próśb z tego adresu w ciągu godziny', 429);
      const { c, zaDuze, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      if (zaDuze || !c) return odmowa('prośba to obiekt JSON z parametrami OAuth z adresu strony', zaDuze ? 413 : 400);
      const klient = await czytajKlienta(m, c.client_id);
      if (!klient) return odmowa('nie znam tego programu (client_id): niech zarejestruje się jeszcze raz');
      const powrot = typeof c.redirect_uri === 'string' && c.redirect_uri ? c.redirect_uri : (klient.powroty.length === 1 ? klient.powroty[0] : null);
      if (!powrot || !poprawnyPowrot(powrot) || !klient.powroty.some((z) => pasujePowrot(z, powrot))) {
        return odmowa('ten adres powrotu nie należy do tego programu, więc nic tam nie wysyłam');
      }
      // Od tej chwili błąd wraca do programu jego adresem powrotu (RFC 6749, 4.1.2.1). Strona odsyła sama tylko na pętlę
      // zwrotną; pod https pokazuje adres do kliknięcia (Z7).
      const stan = typeof c.state === 'string' ? c.state : '';
      const zwrot = (error, opis) => json({ ok: false, blad: opis, powrot: dopisz(powrot, { error, error_description: opis, state: stan }), petla: naPetli(powrot) }, 400, BEZ_PAMIECI);
      if (stan.length > 1000) return zwrot('invalid_request', 'state ma najwyżej 1000 znaków');
      if (c.response_type !== 'code') return zwrot('unsupported_response_type', 'ten dom wydaje tylko kod (response_type=code)');
      if (c.code_challenge_method !== 'S256' || !WYZWANIE_PKCE.test(String(c.code_challenge || ''))) return zwrot('invalid_request', 'potrzebne PKCE: code_challenge z metodą S256');
      if (c.scope !== undefined && c.scope !== '' && !String(c.scope).split(' ').filter(Boolean).every((x) => x === ZAKRES)) return zwrot('invalid_scope', 'jedyny zakres to ' + ZAKRES);
      if (c.resource !== undefined && c.resource !== '' && !zasobNasz(c.resource, origin)) return zwrot('invalid_target', `ten dom wydaje klucze tylko do ${origin}${ADRES_MCP}`);
      if (budzetStoi()) return zwrot('temporarily_unavailable', 'dom doszedł do dobowego limitu zapisów; spróbuj po północy UTC');
      const sekretProsby = los(32);
      const hs = await skrot(sekretProsby);
      const lista = (await prosby(m)).filter((p) => p.az > teraz);
      if (lista.filter((p) => p.adres === adres && p.status === 'czeka').length >= PROSB_Z_ADRESU) return zwrot('temporarily_unavailable', `z tego adresu czekają już ${PROSB_Z_ADRESU} prośby; dokończ je albo poczekaj ${PROSBA_WAZNA_MS / 60000} minut`);
      if (lista.length >= PROSB_NAJWYZEJ) return zwrot('temporarily_unavailable', 'za dużo próśb czeka naraz; spróbuj za kilka minut');
      let kod;
      do kod = kodLudzki(); while (lista.some((p) => p.kod === kod));
      const p = { id: los(12), sekret: hs, klient: klient.id, program: klient.nazwa, powrot, pkce: c.code_challenge, stan, adres, kiedy: teraz, az: teraz + PROSBA_WAZNA_MS, status: 'czeka', kod };
      await zapiszProsby(m, [...lista, p]);
      return json({ ok: true, prosba: p.id, sekret: sekretProsby, kod, program: klient.nazwa, dokad: hostPowrotu(powrot), petla: naPetli(powrot), wazna_do: iso(p.az), wlasciciel_tu: jestWlascicielem }, 200, BEZ_PAMIECI);
    }
    if (krok === 'prosba' && request.method === 'GET') {
      const id = url.searchParams.get('id') || '';
      const sek = url.searchParams.get('sekret') || '';
      const hs = sek ? await skrot(sek) : '';
      const lista = await prosby(m);
      const p = lista.find((x) => x.id === id && x.az > teraz);
      if (!p || !hs || hs !== p.sekret) return odmowa('nie ma takiej prośby: wygasła albo już ją odebrano', 404);
      if (p.status === 'czeka') return json({ ok: true, status: 'czeka', kod: p.kod, wazna_do: iso(p.az) }, 200, BEZ_PAMIECI);
      if (p.status === 'odmowa') {
        await zapiszProsby(m, lista.filter((x) => x !== p));
        return json({ ok: true, status: 'odmowa', petla: naPetli(p.powrot), powrot: dopisz(p.powrot, { error: 'access_denied', error_description: 'właściciel nie wpuścił tego programu', state: p.stan }) }, 200, BEZ_PAMIECI);
      }
      if (p.status !== 'zgoda' || p.wydany) return odmowa('tę prośbę już odebrano', 404);
      // Zgoda: kod jednorazowy dostaje strona, która zna sekret prośby, i tylko raz. Leży w prośbie jako skrót.
      const kod = 'jskk_' + los(32);
      const hk = await skrot(kod);
      const teraz2 = await prosby(m);
      const p2 = teraz2.find((x) => x.id === id);
      if (!p2 || p2.status !== 'zgoda' || p2.wydany) return odmowa('tę prośbę już odebrano', 404);
      const wydana = { ...p2, wydany: true, kodSkrot: hk, az: teraz + KOD_WAZNY_MS };
      await zapiszProsby(m, teraz2.map((x) => (x === p2 ? wydana : x)));
      return json({ ok: true, status: 'zgoda', imie: p2.imie, powrot: dopisz(p2.powrot, { code: kod, state: p2.stan }) }, 200, BEZ_PAMIECI);
    }

    // --- prośba po kodzie z ekranu: to, co właściciel widzi na drugim urządzeniu (Z1) ------------------------------
    // Bez listy próśb: kto nie zna kodu, nie znajdzie prośby, a palec nie trafi w cudzą kartę.
    const poKodzie = async (c) => {
      const k = kodZWpisu(c && c.kod);
      if (k.length !== 6) return null;
      const lista = await prosby(m);
      return lista.find((p) => p.status === 'czeka' && p.az > teraz && kodZWpisu(p.kod) === k && (!c.prosba || c.prosba === p.id)) || null;
    };
    const opisProsby = (p, imie) => ({ prosba: p.id, kod: p.kod, program: p.program, dokad: hostPowrotu(p.powrot), petla: naPetli(p.powrot), kiedy: iso(p.kiedy), wazna_do: iso(p.az), ...(imie ? { imie } : {}) });
    const zajeteImiona = async () => {
      const znane = new Set([wlasciciel, ...IMIONA_ZASTRZEZONE, 'podglad', ...(request.headers.get('x-imiona') || '').split(',').filter(Boolean)]);
      for (const u of m.srod.wszystkie({ rodzaj: 'uczestnik/1', odlozone: 'razem' })) if (u.cechy && typeof u.cechy.imie === 'string') znane.add(u.cechy.imie);
      for (const id of await indeksRodzin(m)) { const g = await rodzina(m, id); if (g) znane.add(g.imie); }
      for (const p of await prosby(m)) if (p.imie) znane.add(p.imie);
      return znane;
    };

    if (request.method !== 'POST' && krok !== 'wpuszczeni') return odmowa('ten krok przyjmuje POST', 405);

    if (krok === 'znajdz') {
      if (ponad(m, 'zn:' + adres, 20, 10 * 60 * 1000)) return odmowa('za dużo prób kodu z tego adresu; poczekaj kilka minut', 429);
      const { c, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      const p = await poKodzie(c);
      if (!p) return odmowa('nie ma prośby z takim kodem (wygasła albo kod ma literówkę)', 404);
      const zajete = await zajeteImiona();
      return json({ ok: true, ...opisProsby(p, imieDla(p.program, (i) => zajete.has(i))) }, 200, BEZ_PAMIECI);
    }

    // Wyzwanie dotknięcia wydane do JEDNEJ prośby: jego los zostaje w prośbie, a zgoda przyjmie tylko to wyzwanie.
    if (krok === 'wyzwanie') {
      if (ponad(m, 'zn:' + adres, 20, 10 * 60 * 1000)) return odmowa('za dużo prób kodu z tego adresu; poczekaj kilka minut', 429);
      const { c, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      const sekret = await sekretDrzwi(m);
      if (!sekret) return odmowa('drzwi właściciela nie są gotowe', 503);
      const w = await zrobWyzwanie(sekret, 'zgoda');
      const z = await czytajWyzwanie(sekret, w);
      const p = await poKodzie(c);
      if (!p) return odmowa('nie ma prośby z takim kodem (wygasła albo kod ma literówkę)', 404);
      const lista = await prosby(m);
      if (!lista.includes(p)) return odmowa('tę prośbę właśnie ktoś rozstrzygnął', 409);
      await zapiszProsby(m, lista.map((x) => (x === p ? { ...p, los: z.los } : x)));
      let nazwaStrony = null;
      try { nazwaStrony = new URL(origin).hostname; } catch { /* zostaje null */ }
      return json({ ok: true, wyzwanie: w, nazwa_strony: nazwaStrony, wazne_ms: WYZWANIE_WAZNE_MS }, 200, BEZ_PAMIECI);
    }

    // --- zgoda: świeże dotknięcie właściciela wyzwaniem tej prośby ------------------------------------------------
    if (krok === 'zgoda') {
      const { c, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      const p0 = await poKodzie(c);
      if (!p0 || !p0.los) return odmowa('najpierw wyzwanie do tej prośby (kod z ekranu), potem dotknięcie', 404);
      if (budzetStoi()) return odmowa('dom doszedł do dobowego limitu zapisów; wpuszczenie wróci po północy UTC', 503);
      const d = await dotkniecieWlasciciela(m, request, c, 'zgoda', { los: p0.los });
      if (!d.ok) return odmowa(d.blad, d.status);
      const znane = await zajeteImiona();
      const lista = await prosby(m);
      const p = lista.find((x) => x.id === p0.id && x.status === 'czeka' && x.los === p0.los);
      if (!p) return odmowa('tej prośby już nie ma: wygasła albo ktoś ją rozstrzygnął', 404);
      let imie;
      try { imie = imieDla(p.program, (i) => znane.has(i)); } catch (e) { return odmowa(String(e.message || e), 500); }
      const indeks = await indeksRodzin(m);
      if (indeks.length >= RODZIN_NAJWYZEJ) {
        // Miejsce robią najstarsze odebrane wejścia; żywych nie wypychamy.
        let wolne = null;
        for (const id of indeks) { const g = await rodzina(m, id); if (!g || g.odebrany) { wolne = id; break; } }
        if (!wolne) return odmowa(`w domu jest już ${RODZIN_NAJWYZEJ} wejść agentów; odbierz któreś, zanim wpuścisz nowe`, 409);
        await poloz(m, KLUCZ_RODZIN, indeks.filter((x) => x !== wolne));
        m._agenciIndeks = indeks.filter((x) => x !== wolne);
      }
      const g = { rodzina: los(12), imie, program: p.program, klient: p.klient, powrot: hostPowrotu(p.powrot), od: teraz, urzadzenie: String(d.poswiadczenie.cechy.nazwa || '').slice(0, 80), dostep: null, odswiez: null };
      // Kolejność: najpierw uczestnik w rzeczach, potem wejście, na końcu prośba. Gdy coś po drodze zawiedzie, nie ma klucza
      // bez uczestnika ani zgody bez wejścia.
      await m.srod.zasiej([{ nazwa: 'uczestnik-' + imie, rodzaj: 'uczestnik/1', cechy: { imie, rola: 'agent', opis: `Agent wpuszczony przez właściciela dotknięciem na stronie ${STRONA_ZGODY} (program przedstawił się jako: ${p.program}). Wejście odbiera ta sama strona.` } }]);
      if (m.znani) m.znani.add(imie);
      await zapiszRodzine(m, g);
      const indeks2 = await indeksRodzin(m);
      await poloz(m, KLUCZ_RODZIN, [...indeks2, g.rodzina]);
      m._agenciIndeks = [...indeks2, g.rodzina];
      const lista2 = await prosby(m);
      await zapiszProsby(m, lista2.map((x) => (x.id === p.id ? { ...x, status: 'zgoda', imie, rodzina: g.rodzina, los: null, az: Math.max(x.az, teraz + PO_ZGODZIE_MS) } : x)));
      return json({ ok: true, skutek: 'wpuszczony', imie, program: p.program }, 200, BEZ_PAMIECI);
    }

    // Odmowa: właściciel, strona tej prośby (zna jej sekret) albo ktoś, kto widzi jej kod.
    if (krok === 'odmowa') {
      const { c, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      const lista = await prosby(m);
      let p = null;
      if (c && typeof c.sekret === 'string' && c.sekret) { const hs = await skrot(c.sekret); p = lista.find((x) => x.id === c.prosba && x.sekret === hs && x.status === 'czeka') || null; }
      if (!p && c && c.kod) p = await poKodzie(c);
      if (!p && jestWlascicielem && c) p = lista.find((x) => x.id === c.prosba && x.status === 'czeka') || null;
      if (!p) return odmowa('nie ma takiej czekającej prośby albo nie masz jej kodu', 404);
      const teraz2 = await prosby(m);
      await zapiszProsby(m, teraz2.map((x) => (x.id === p.id && x.status === 'czeka' ? { ...x, status: 'odmowa', az: Math.max(x.az, teraz + PO_ZGODZIE_MS) } : x)));
      return json({ ok: true, skutek: 'odmowa' }, 200, BEZ_PAMIECI);
    }

    // --- właściciel: kto ma klucz, i odebranie -------------------------------------------------------------------
    if (krok === 'wpuszczeni') {
      if (request.method !== 'GET') return odmowa('listę czyta się GET-em', 405);
      if (!jestWlascicielem) return odmowa('listę wejść agentów widzi tylko właściciel: wejdź drzwiami (odcisk) i wróć tutaj', 403);
      const wynik = [];
      for (const id of [...(await indeksRodzin(m))].reverse()) {
        const g = await rodzina(m, id);
        if (g) wynik.push({ rodzina: g.rodzina, imie: g.imie, program: g.program, dokad: g.powrot, od: iso(g.od), ostatnio: g.ostatnio ? iso(g.ostatnio) : null, ...(g.odebrany ? { odebrany: iso(g.odebrany), powod: g.powod || '' } : {}) });
      }
      const czeka = (await prosby(m)).filter((p) => p.status === 'czeka' && p.az > teraz).length;
      return json({ ok: true, wpuszczeni: wynik, czeka }, 200, BEZ_PAMIECI);
    }
    if (krok === 'odbierz') {
      if (!jestWlascicielem) return odmowa('wejście odbiera właściciel: wejdź drzwiami (odcisk) i wróć tutaj', 403);
      const { c, zlyTyp } = await cialo(request);
      if (zlyTyp) return odmowa(ZLY_TYP);
      const g = c ? await rodzina(m, c.rodzina) : null;
      if (!g) return odmowa('nie ma takiego wejścia', 404);
      const nowa = await zamknijRodzine(m, g, teraz, 'odebrał właściciel');
      return json({ ok: true, skutek: 'odebrane', imie: nowa.imie }, 200, BEZ_PAMIECI);
    }

    // --- token (RFC 6749 z PKCE, RFC 7636) -----------------------------------------------------------------------
    if (krok === 'token') {
      const { c, zaDuze, zlyTyp } = await cialo(request, { forma: true });
      if (zaDuze) return bladOAuth('invalid_request', `ciało może mieć najwyżej ${CIALO_AGENTOW_NAJWYZEJ} bajtów`, 413);
      if (zlyTyp || !c) return bladOAuth('invalid_request', 'ciało: application/x-www-form-urlencoded albo application/json');
      const klientId = typeof c.client_id === 'string' ? c.client_id : '';
      if (ponad(m, 'tok:' + adres, 120, 60 * 1000)) return bladOAuth('slow_down', 'za dużo prób w ciągu minuty', 429);
      if (c.grant_type === 'authorization_code') {
        const kod = typeof c.code === 'string' ? c.code : '';
        const weryfikator = typeof c.code_verifier === 'string' ? c.code_verifier : '';
        if (!kod || !klientId) return bladOAuth('invalid_request', 'potrzebne code i client_id');
        const hk = await skrot(kod);
        const pk = WERYFIKATOR.test(weryfikator) ? await pkceS256(weryfikator) : null;
        const lista = await prosby(m);
        const p = lista.find((x) => x.wydany && x.kodSkrot === hk);
        if (!p || !(p.az > teraz)) return bladOAuth('invalid_grant', 'ten kod nie istnieje, wygasł albo już go użyto');
        // Kod jest jednorazowy także wtedy, gdy próba się nie uda: inaczej dałoby się zgadywać weryfikator.
        await zapiszProsby(m, lista.filter((x) => x !== p));
        const g = await rodzina(m, p.rodzina);
        if (p.klient !== klientId || !g || g.odebrany) return bladOAuth('invalid_grant', 'ten kod wydano innemu programowi albo wejście już odebrano');
        if (typeof c.redirect_uri === 'string' && c.redirect_uri !== p.powrot) return bladOAuth('invalid_grant', 'redirect_uri inny niż w prośbie');
        if (!pk || pk !== p.pkce) return bladOAuth('invalid_grant', 'code_verifier nie pasuje do code_challenge (PKCE)');
        const n = await noweKlucze(g.rodzina, 1);
        const g2 = await rodzina(m, p.rodzina);
        if (!g2 || g2.odebrany) return bladOAuth('invalid_grant', 'wejście właśnie odebrano');
        await zapiszRodzine(m, { ...g2, dostep: { skrot: n.hd, az: teraz + DOSTEP_WAZNY_MS }, odswiez: { skrot: n.ho, pokolenie: 1, kiedy: teraz, az: teraz + ODSWIEZENIE_WAZNE_MS } });
        return json(odpowiedzKluczy(n), 200, NAGLOWKI_OAUTH);
      }
      if (c.grant_type === 'refresh_token') {
        const rt = typeof c.refresh_token === 'string' ? c.refresh_token : '';
        const r = KLUCZ_ODSWIEZENIA.exec(rt);
        if (!r) return bladOAuth('invalid_grant', 'to nie jest klucz odświeżenia tego domu');
        const pokolenie = Number(r[2]);
        const h = await skrot(rt);
        const n = await noweKlucze(r[1], pokolenie + 1);
        const g = await rodzina(m, r[1]);
        if (!g || g.odebrany || !g.odswiez) return bladOAuth('invalid_grant', 'wejście wygasło albo właściciel je odebrał');
        if (klientId && g.klient !== klientId) return bladOAuth('invalid_grant', 'ten klucz odświeżenia wydano innemu programowi');
        const biezace = g.odswiez;
        if (pokolenie < biezace.pokolenie) {
          // Starsze pokolenie: ktoś ma kopię. Wyjątek: poprzednie pokolenie w kilka sekund po zmianie (dwa odświeżenia naraz).
          if (pokolenie === biezace.pokolenie - 1 && teraz - biezace.kiedy < LASKA_ODSWIEZENIA_MS) return bladOAuth('invalid_grant', 'ten klucz odświeżenia właśnie się zmienił; użyj nowego');
          await zamknijRodzine(m, g, teraz, 'ponowne użycie starego klucza odświeżenia (ktoś ma kopię)');
          return bladOAuth('invalid_grant', 'ten klucz odświeżenia był już użyty; wejście zamknięte, właściciel musi wpuścić program jeszcze raz');
        }
        if (pokolenie !== biezace.pokolenie || h !== biezace.skrot) return bladOAuth('invalid_grant', 'ten klucz odświeżenia nie działa');
        if (!(biezace.az > teraz)) return bladOAuth('invalid_grant', 'klucz odświeżenia wygasł; właściciel musi wpuścić program jeszcze raz');
        await zapiszRodzine(m, { ...g, dostep: { skrot: n.hd, az: teraz + DOSTEP_WAZNY_MS }, odswiez: { skrot: n.ho, pokolenie: pokolenie + 1, kiedy: teraz, az: teraz + ODSWIEZENIE_WAZNE_MS } });
        return json(odpowiedzKluczy(n), 200, NAGLOWKI_OAUTH);
      }
      return bladOAuth('unsupported_grant_type', 'grant_type: authorization_code albo refresh_token');
    }
  } catch (e) {
    // Pamięć obiektu nie odpowiedziała w połowie: zapis jest przed podmianą w pamięci, więc stan jest taki jak przed krokiem.
    return odmowa(NIE_ZAPISALO + ' (' + String((e && e.message) || e).slice(0, 160) + ')', 503);
  }

  return odmowa('wejście agentów ma kroki: rejestracja, prosba (POST i GET), znajdz, wyzwanie, zgoda, odmowa, wpuszczeni (GET), odbierz, token', 404);
}
