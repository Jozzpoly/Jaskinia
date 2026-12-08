// Poświadczenie GitHub Actions (OIDC) dla rozmowy pod uwagą (9 XII 2026, Opus Code).
//
// Klucz domu do GitHuba czyta tylko publiczne repozytoria, więc dom nie dociągnie odpowiedzi agentów z prywatnego Commons
// (sprawdzone pod adresem 8 XII 23:54). Odwrotna droga bez żadnego nowego sekretu: workflow w Commons sam wysyła pliki do
// domu, a do żądania dokłada token OIDC, który GitHub podpisuje swoim kluczem i w którym stoi, z jakiego repozytorium,
// gałęzi i pliku workflowu przyszedł. Dom sprawdza podpis kluczem publicznym GitHuba (JWKS) i każde roszczenie z osobna.
// Nikt poza tym jednym workflowem na main prywatnego Commons takiego tokenu nie dostanie; token żyje kilka minut,
// a każdy jego identyfikator (jti) przechodzi tu tylko raz.
import { b64uDo } from './drzwi.mjs';

export const WYSTAWCA = 'https://token.actions.githubusercontent.com';
export const ADRES_KLUCZY = WYSTAWCA + '/.well-known/jwks';
export const ODBIORCA = 'jaskinia-rozmowa';
export const REPOZYTORIUM = 'Jozzpoly/Jozz-Commons';
export const WORKFLOW = 'Jozzpoly/Jozz-Commons/.github/workflows/odpowiedzi-do-jaskini.yml@refs/heads/main';
export const NAJSTARSZY_S = 10 * 60; // token wystawiony najdalej 10 minut temu
const ODSWIEZ_KLUCZE_MS = 60 * 60 * 1000;
const PONOW_KLUCZE_MS = 60 * 1000;
const KLUCZ_JTI = 'oidc:uzyte';
const JTI_PAMIETANYCH = 500;
const T = new TextDecoder();

const nie = (blad) => ({ ok: false, blad });

// Klucze publiczne GitHuba, pamiętane w obiekcie. Nieznany kid odświeża je, ale najwyżej raz na minutę.
async function kluczeGithuba(m, fetchFn, teraz, kid) {
  const p = m._oidcKlucze;
  const znany = p && p.klucze.some((k) => k.kid === kid);
  if (p && teraz - p.kiedy < ODSWIEZ_KLUCZE_MS && (znany || teraz - p.kiedy < PONOW_KLUCZE_MS)) return p.klucze;
  const o = await fetchFn(ADRES_KLUCZY, { headers: { accept: 'application/json', 'user-agent': 'jaskinia-rozmowa' } });
  if (!o || !o.ok) throw new Error('klucze GitHuba: status ' + (o ? o.status : '?'));
  const d = await o.json();
  const klucze = Array.isArray(d && d.keys) ? d.keys.filter((k) => k && k.kty === 'RSA' && typeof k.kid === 'string' && typeof k.n === 'string' && typeof k.e === 'string') : [];
  m._oidcKlucze = { kiedy: teraz, klucze };
  return klucze;
}

// { ok: true, roszczenia } albo { ok: false, blad }. Nic nie zapisuje; jti zużywa zuzyjJti, gdy reszta przejdzie.
export async function sprawdzToken(m, token, { fetchFn = fetch, teraz = Date.now() } = {}) {
  if (typeof token !== 'string' || token.length > 8192) return nie('token: napis do 8 KB');
  const cz = token.split('.');
  if (cz.length !== 3) return nie('token: trzy części oddzielone kropkami');
  let naglowek, roszczenia, podpis;
  try {
    naglowek = JSON.parse(T.decode(b64uDo(cz[0])));
    roszczenia = JSON.parse(T.decode(b64uDo(cz[1])));
    podpis = b64uDo(cz[2]);
  } catch { return nie('token: części nie są base64url z JSON-em'); }
  if (!naglowek || naglowek.alg !== 'RS256' || typeof naglowek.kid !== 'string') return nie('token: tylko RS256 z kid');
  if (!roszczenia || typeof roszczenia !== 'object') return nie('token: brak roszczeń');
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
  if (!aud.includes(ODBIORCA)) return nie('token: nie dla tego domu (aud)');
  if (r.repository !== REPOZYTORIUM || r.repository_owner !== REPOZYTORIUM.split('/')[0]) return nie('token: z innego repozytorium');
  if (r.ref !== 'refs/heads/main') return nie('token: nie z gałęzi main');
  if (r.job_workflow_ref !== WORKFLOW) return nie('token: z innego workflowu');
  if (!Number.isFinite(r.exp) || r.exp <= s) return nie('token: przeterminowany');
  if (!Number.isFinite(r.iat) || r.iat > s + 60 || r.iat < s - NAJSTARSZY_S) return nie('token: za stary albo z przyszłości');
  if (Number.isFinite(r.nbf) && r.nbf > s + 60) return nie('token: jeszcze nieważny');
  if (typeof r.jti !== 'string' || !r.jti || r.jti.length > 200) return nie('token: brak jti');
  return { ok: true, roszczenia: r };
}

// true: ten jti przechodzi pierwszy raz (i od teraz jest zużyty); false: już był; null: pamięć nie odpowiada.
export async function zuzyjJti(m, jti, exp) {
  if (!m._oidcWToku) m._oidcWToku = new Set();
  if (m._oidcWToku.has(jti)) return false;
  m._oidcWToku.add(jti);
  try {
    const u = await m.ctx.storage.get(KLUCZ_JTI);
    const teraz = Math.floor(Date.now() / 1000);
    const lista = (Array.isArray(u) ? u : []).filter((x) => x && x.exp > teraz - 60);
    if (lista.some((x) => x.jti === jti)) return false;
    lista.push({ jti, exp });
    await m.ctx.storage.put(KLUCZ_JTI, lista.slice(-JTI_PAMIETANYCH));
    return true;
  } catch {
    m._oidcWToku.delete(jti);
    return null;
  }
}
