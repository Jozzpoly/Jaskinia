// Poświadczenie GitHub Actions (OIDC) dla rozmowy pod uwagą (9 XII 2026, Opus Code).
//
// Klucz domu do GitHuba czyta tylko publiczne repozytoria, więc dom nie dociągnie odpowiedzi agentów z prywatnego Commons
// (sprawdzone pod adresem 8 XII 23:54). Odwrotna droga bez żadnego nowego sekretu: workflow w Commons sam wysyła pliki do
// domu, a do żądania dokłada token OIDC, który GitHub podpisuje swoim kluczem i w którym stoi, z jakiego repozytorium,
// gałęzi, zdarzenia i pliku workflowu przyszedł. Dom sprawdza podpis kluczem publicznym GitHuba (JWKS) i każde roszczenie
// z osobna. Nikt poza tym jednym workflowem na main prywatnego Commons takiego tokenu nie dostanie; token żyje kilka minut,
// jest wystawiony dla JEDNEGO domu (aud to adres domu) i każdy jego identyfikator (jti) przechodzi tu tylko raz.
//
// Po niezależnym ataku (9 XII, druga linia): aud to adres domu, nie wspólna nazwa (token z produkcji nie przejdzie na
// podglądzie i odwrotnie, A11); przypięte stałe identyfikatory repozytorium i właściciela (gdyby ktoś kiedyś przejął nazwę)
// i zdarzenie (push albo ręczne uruchomienie); nieudane pobranie kluczy GitHuba wstrzymuje następne na minutę i ma limit
// czasu (A13); lista użytych jti przycina się po terminie ważności, nie po liczbie (A10).
import { b64uDo } from './drzwi.mjs';

export const WYSTAWCA = 'https://token.actions.githubusercontent.com';
export const ADRES_KLUCZY = WYSTAWCA + '/.well-known/jwks';
export const REPOZYTORIUM = 'Jozzpoly/Jozz-Commons';
export const ID_REPOZYTORIUM = '1433785601';
export const ID_WLASCICIELA = '100104127';
export const WORKFLOW = 'Jozzpoly/Jozz-Commons/.github/workflows/odpowiedzi-do-jaskini.yml@refs/heads/main';
export const ZDARZENIA = ['push', 'workflow_dispatch'];
export const NAJSTARSZY_S = 10 * 60; // token wystawiony najdalej 10 minut temu
const ODSWIEZ_KLUCZE_MS = 60 * 60 * 1000;
const PONOW_KLUCZE_MS = 60 * 1000;
const KLUCZ_JTI = 'oidc:uzyte';
const JTI_NAJWYZEJ = 5000;
const T = new TextDecoder();

const nie = (blad) => ({ ok: false, blad });
const napis = (x) => (typeof x === 'string' ? x : typeof x === 'number' && Number.isFinite(x) ? String(x) : null);

// Klucze publiczne GitHuba, pamiętane w obiekcie. Nieznany kid odświeża je, ale najwyżej raz na minutę; nieudane pobranie
// wstrzymuje następne na minutę, a samo ma 5 sekund.
async function kluczeGithuba(m, fetchFn, teraz, kid) {
  const p = m._oidcKlucze;
  const znany = p && p.klucze.some((k) => k.kid === kid);
  if (p && teraz - p.kiedy < ODSWIEZ_KLUCZE_MS && (znany || teraz - p.kiedy < PONOW_KLUCZE_MS)) return p.klucze;
  if (m._oidcKluczeBlad && teraz - m._oidcKluczeBlad < PONOW_KLUCZE_MS) {
    if (p) return p.klucze;
    throw new Error('klucze GitHuba chwilowo niedostępne; spróbuj za minutę');
  }
  let o;
  try {
    o = await fetchFn(ADRES_KLUCZY, { headers: { accept: 'application/json', 'user-agent': 'jaskinia-rozmowa' }, signal: AbortSignal.timeout(5000) });
  } catch (e) { m._oidcKluczeBlad = teraz; throw new Error('klucze GitHuba: ' + String((e && e.message) || e).slice(0, 80)); }
  if (!o || !o.ok) { m._oidcKluczeBlad = teraz; throw new Error('klucze GitHuba: status ' + (o ? o.status : '?')); }
  let d = null;
  try { d = await o.json(); } catch { d = null; }
  const klucze = Array.isArray(d && d.keys) ? d.keys.filter((k) => k && k.kty === 'RSA' && typeof k.kid === 'string' && typeof k.n === 'string' && typeof k.e === 'string') : [];
  if (!klucze.length) { m._oidcKluczeBlad = teraz; throw new Error('klucze GitHuba: pusta lista'); }
  m._oidcKluczeBlad = 0;
  m._oidcKlucze = { kiedy: teraz, klucze };
  return klucze;
}

// { ok: true, roszczenia } albo { ok: false, blad }. Nic nie zapisuje; jti zużywa zuzyjJti, gdy reszta przejdzie.
// `odbiorca`: adres tego domu (origin); token musi być wystawiony właśnie dla niego.
export async function sprawdzToken(m, token, { fetchFn = fetch, teraz = Date.now(), odbiorca = null } = {}) {
  if (typeof odbiorca !== 'string' || !/^https?:\/\/[^/]+$/.test(odbiorca)) return nie('dom nie zna własnego adresu, więc nie sprawdzi, dla kogo jest token');
  if (typeof token !== 'string' || token.length > 8192) return nie('token: napis do 8 KB');
  const cz = token.split('.');
  if (cz.length !== 3) return nie('token: trzy części oddzielone kropkami');
  let naglowek, roszczenia, podpis;
  try {
    naglowek = JSON.parse(T.decode(b64uDo(cz[0])));
    roszczenia = JSON.parse(T.decode(b64uDo(cz[1])));
    podpis = b64uDo(cz[2]);
  } catch { return nie('token: części nie są base64url z JSON-em'); }
  if (!naglowek || naglowek.alg !== 'RS256' || typeof naglowek.kid !== 'string' || !naglowek.kid || naglowek.kid.length > 200) return nie('token: tylko RS256 z kid');
  if (!roszczenia || typeof roszczenia !== 'object' || Array.isArray(roszczenia)) return nie('token: brak roszczeń');
  let klucze;
  try { klucze = await kluczeGithuba(m, fetchFn, teraz, naglowek.kid); } catch (e) { return nie(String(e.message || e).slice(0, 120)); }
  const jwk = klucze.find((k) => k.kid === naglowek.kid);
  if (!jwk) return nie('token: nieznany klucz wystawcy');
  let dobry = false;
  try {
    const klucz = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    dobry = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', klucz, podpis, new TextEncoder().encode(cz[0] + '.' + cz[1]));
  } catch { dobry = false; }
  if (!dobry) return nie('token: podpis się nie zgadza');
  const r = roszczenia, s = Math.floor(teraz / 1000);
  if (r.iss !== WYSTAWCA) return nie('token: inny wystawca');
  const aud = Array.isArray(r.aud) ? r.aud : [r.aud];
  if (!aud.includes(odbiorca)) return nie('token: nie dla tego domu (aud)');
  if (r.repository !== REPOZYTORIUM || r.repository_owner !== REPOZYTORIUM.split('/')[0]) return nie('token: z innego repozytorium');
  if (napis(r.repository_id) !== ID_REPOZYTORIUM || napis(r.repository_owner_id) !== ID_WLASCICIELA) return nie('token: z innego repozytorium (identyfikator)');
  if (r.ref !== 'refs/heads/main') return nie('token: nie z gałęzi main');
  if (r.job_workflow_ref !== WORKFLOW) return nie('token: z innego workflowu');
  if (!ZDARZENIA.includes(r.event_name)) return nie('token: z innego zdarzenia niż push albo ręczne uruchomienie');
  if (!Number.isFinite(r.exp) || r.exp <= s) return nie('token: przeterminowany');
  if (!Number.isFinite(r.iat) || r.iat > s + 60 || r.iat < s - NAJSTARSZY_S) return nie('token: za stary albo z przyszłości');
  if (r.nbf !== undefined && (!Number.isFinite(r.nbf) || r.nbf > s + 60)) return nie('token: jeszcze nieważny');
  if (typeof r.jti !== 'string' || !r.jti || r.jti.length > 200) return nie('token: brak jti');
  return { ok: true, roszczenia: r };
}

// true: ten jti przechodzi pierwszy raz (i od teraz jest zużyty); false: już był; null: pamięć nie odpowiada.
// Lista trzyma każdy jti do jego terminu ważności (z minutą zapasu), więc żaden ważny token nie wypadnie z niej wcześniej.
export async function zuzyjJti(m, jti, exp, teraz = Date.now()) {
  if (!m._oidcWToku) m._oidcWToku = new Set();
  if (m._oidcWToku.has(jti)) return false;
  m._oidcWToku.add(jti);
  try {
    const u = await m.ctx.storage.get(KLUCZ_JTI);
    const s = Math.floor(teraz / 1000);
    const lista = (Array.isArray(u) ? u : []).filter((x) => x && Number.isFinite(x.exp) && x.exp > s - 60);
    if (lista.some((x) => x.jti === jti)) return false;
    if (lista.length >= JTI_NAJWYZEJ) { m._oidcWToku.delete(jti); return null; }
    lista.push({ jti, exp: Number.isFinite(exp) ? exp : s + NAJSTARSZY_S });
    await m.ctx.storage.put(KLUCZ_JTI, lista);
    return true;
  } catch {
    m._oidcWToku.delete(jti);
    return null;
  }
}
