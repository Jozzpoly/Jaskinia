// Klucze do Miejsca: kto pisze i czyta wspólny stan (11 XI 2026). Status: próba (TYMCZASOWE.md).
// Bez Cloudflare Access (Jozz, 4 XI: Zero Trust nie jest domyślnym fundamentem). Zamiast tego każdy uczestnik ma
// własny klucz, a Worker zna tylko ich skróty SHA-256, zapisane w ustawieniu KLUCZE jako JSON {imię: skrót}.
// Imię `jozz` to właściciel. Sam klucz zna tylko jego posiadacz; nie trafia do repo, rozmowy ani dziennika.
// Bez ustawienia KLUCZE Miejsce jest zamknięte i mówi to wprost.
import { skrot, poprawneImie } from './miejsce.mjs';
import { ciastkaZNaglowka, czytajSesje, sekretSesji } from './drzwi.mjs';

// Właściciel: jedno imię z ustawienia Workera (ta sama domyślna wartość co w rdzeniu Miejsca).
export const wlascicielZUstawien = (env = {}) => (typeof env.WLASCICIEL === 'string' && poprawneImie(env.WLASCICIEL) ? env.WLASCICIEL : 'jozz');

// Czy w żądaniu jest w ogóle cokolwiek, czym można się przedstawić. Drzwi właściciela nie dają klucza
// w nagłówku, tylko ciastko sesji, więc front musi wiedzieć, że warto zapytać.
export const maTozsamosc = (request) => request.headers.has('authorization') || ciastkaZNaglowka(request.headers.get('cookie')).length > 0;

// Imiona, których nie może nosić żaden klucz: pod nimi działa samo środowisko, więc klucz o takim imieniu
// podszywałby się pod nie w dzienniku (znalezisko niezależnego ataku, 17 XI 2026). `obserwator` to automat, który
// przynosi fakty z GitHuba: chodzi zwykłym ruchem, więc jedyną ochroną jest to, że żaden klucz nie może nosić tego imienia.
export const IMIONA_ZASTRZEZONE = ['srodowisko', 'obserwator'];
// Imiona zaczynające się od "gosc-" należą do gości w oknach: pod takim imieniem zapisuje się ruch narzędzia
// (gosc-<identyfikator rzeczy gościa>). Żaden klucz nie może go nosić, bo podszywałby się pod narzędzie w dzienniku.
export const PRZEDROSTEK_GOSCIA = 'gosc-';

export function wczytajKlucze(env = {}) {
  if (!env.KLUCZE) return { ok: false, status: 503, blad: 'Miejsce zamknięte: właściciel nie ma jeszcze hasła; zrobi je strona /pierwsze-wejscie/ pod tym adresem, a odcisk wpisuje agent (ustawienie KLUCZE)' };
  let mapa;
  try { mapa = typeof env.KLUCZE === 'string' ? JSON.parse(env.KLUCZE) : env.KLUCZE; } catch { mapa = null; }
  if (!mapa || typeof mapa !== 'object') return { ok: false, status: 500, blad: 'ustawienie KLUCZE nie jest poprawnym JSON {imię: skrót}' };
  const wpisy = Object.entries(mapa).filter(([imie, s]) => poprawneImie(imie) && !IMIONA_ZASTRZEZONE.includes(imie) && !imie.startsWith(PRZEDROSTEK_GOSCIA) && /^[0-9a-f]{64}$/.test(String(s)));
  if (!wpisy.length) return { ok: false, status: 500, blad: 'ustawienie KLUCZE nie ma żadnego poprawnego wpisu' };
  return { ok: true, wpisy };
}

// `opcje.sesjaZMiejsca(zetony)`: gdy nie ma ustawienia SEKRET_SESJI, sekret sesji leży w samym Miejscu (drzwi-http.mjs:
// sekretDrzwi) i ciastko sprawdza Miejsce; Worker dostaje od niego tylko { imie, poswiadczenie } albo null.
export async function ktoTo(request, env = {}, opcje = {}) {
  const k = wczytajKlucze(env);
  if (!k.ok) return k;
  const naglowek = request.headers.get('authorization') || '';
  // Schemat bez względu na wielkość liter (RFC 6750; uwaga U3 z ataku 9 XII).
  const m = /^Bearer\s+(\S{16,256})$/i.exec(naglowek);
  if (m) {
    const s = await skrot(m[1]);
    const traf = k.wpisy.find(([, h]) => h === s);
    if (traf) return { ok: true, kto: traf[0], skad: 'klucz' };
    // Klucz agenta wpuszczonego przez właściciela dotknięciem (9 XII 2026, agenci.mjs). W ustawieniu KLUCZE go nie ma:
    // jego skrót zna tylko Miejsce (`opcje.agentZMiejsca(skrót)` oddaje { imie } albo null). Tu drugi raz, niezależnie od
    // Miejsca: takie imię nigdy nie jest imieniem właściciela, automatu, gościa ani nikogo z ustawienia KLUCZE.
    if (typeof opcje.agentZMiejsca === 'function') {
      const a = await Promise.resolve().then(() => opcje.agentZMiejsca(s, m[1])).catch(() => null);
      const imie = a && typeof a.imie === 'string' ? a.imie : '';
      if (imie && poprawneImie(imie) && !IMIONA_ZASTRZEZONE.includes(imie) && !imie.startsWith(PRZEDROSTEK_GOSCIA)
        && imie !== wlascicielZUstawien(env) && !k.wpisy.some(([i]) => i === imie)) return { ok: true, kto: imie, skad: 'agent' };
    }
    return { ok: false, status: 401, blad: 'nieznany klucz' };
  }
  // Drugie wejście: sesja z drzwi właściciela (ciastko podpisane sekretem z ustawień Workera). Niesie tylko
  // imię właściciela, bo tylko on ma poświadczenie; cudze imię w podpisanym ciastku i tak tu nie wejdzie.
  // Ciastek o tej nazwie może przyjść kilka: bierzemy pierwsze, które przejdzie podpis, a nie pierwsze z nagłówka
  // (podrzucone stało przed prawdziwym i odbierało właścicielowi tożsamość: niezależny atak, 19 XI 2026).
  const zetony = ciastkaZNaglowka(request.headers.get('cookie'));
  const sekret = sekretSesji(env);
  const pytajMiejsce = !sekret && typeof opcje.sesjaZMiejsca === 'function';
  let cisza = false; // Miejsce nie odpowiedziało, czyja to sesja: to nie to samo, co „niczyja”
  if (zetony.length && (sekret || pytajMiejsce)) {
    let sesja = null;
    if (sekret) {
      for (const zeton of zetony) {
        sesja = await czytajSesje(sekret, zeton).catch(() => null);
        if (sesja) break;
      }
    } else {
      sesja = await Promise.resolve().then(() => opcje.sesjaZMiejsca(zetony)).catch(() => { cisza = true; return null; });
    }
    // SĄSIEDNI ADRES NIE JEST OBCY DLA PRZEGLĄDARKI. `workers.dev` stoi na publicznej liście sufiksów, więc
    // wszystkie podglądy tego konta (`<galaz>-jaskinia.jozzpoly.workers.dev`) dzielą jedną domenę rejestrowalną
    // i `SameSite=Strict` ich NIE rozdziela: strona z cudzej gałęzi wysyłała żądanie do prawdziwego Miejsca,
    // przeglądarka dokładała ciastko właściciela i ruch przechodził jako jego (atak Fable, 18 XI 2026 — przeszło
    // zarówno nowymi drzwiami środowiska, jak i starymi /api/miejsce). Dlatego tożsamość Z CIASTKA liczy się
    // tylko wtedy, gdy żądanie przyszło z tego samego adresu. Klucz w nagłówku tego nie potrzebuje: żadna
    // przeglądarka nie dokłada go sama.
    const skadStrona = request.headers.get('origin');
    let mojOrigin = null;
    try { mojOrigin = new URL(request.url).origin; } catch { mojOrigin = null; }
    // Po ataku z 8 XII (D1): GET bez Origin (obrazek, skrypt, nawigacja) z sąsiedniego podglądu niósł ciastko właściciela.
    // Przeglądarka mówi w Sec-Fetch-Site, skąd naprawdę jest żądanie: tożsamość z ciastka tylko z tej samej strony albo
    // z wejścia ręką (adres wpisany, zakładka). Bez tego nagłówka (nie przeglądarka) zostaje dawna reguła.
    const sfs = request.headers.get('sec-fetch-site');
    const zTejStrony = !sfs || sfs === 'same-origin' || sfs === 'none';
    const zTegoAdresu = zTejStrony && (skadStrona ? skadStrona === mojOrigin : request.method === 'GET');
    if (sesja && sesja.imie === wlascicielZUstawien(env)) {
      if (!zTegoAdresu) {
        return { ok: false, status: 403, blad: 'wejście właściciela działa tylko na stronie tego Miejsca: to żądanie przyszło z innego adresu' };
      }
      return { ok: true, kto: sesja.imie, skad: 'sesja', poswiadczenie: sesja.poswiadczenie };
    }
  }
  return { ok: false, status: 401, ...(cisza ? { cisza } : {}), blad: 'potrzebny klucz: nagłówek Authorization: Bearer <klucz>, co najmniej 16 znaków (albo wejście drzwiami właściciela)' };
}
