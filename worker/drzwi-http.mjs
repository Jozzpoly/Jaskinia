// Drzwi właściciela po stronie Miejsca: cztery kroki pod adresem (17 XI 2026, front B, Opus Code).
// Status: próba (TYMCZASOWE.md).
//
// Co tu jest, czego nie ma w drzwi.mjs: pamięć. Sprawdzenie podpisu jest czystą funkcją, ale wyzwanie musi być
// JEDNORAZOWE, a poświadczenie musi gdzieś leżeć. Samo wyzwanie nie leży nigdzie: niesie swój termin i podpis
// Miejsca (drzwi.mjs: zrobWyzwanie). Leży tylko krótka lista wyzwań JUŻ UŻYTYCH (storage klucz-wartość, nie spis
// rzeczy: to nie fakt o świecie, tylko pamięć drzwi na pięć minut). Poświadczenia leżą w spisie jako rzeczy
// rodzaju poswiadczenie/1 w obszarze Drzwi (widzi: wlasciciel) - bo to fakt o świecie i właściciel ma je widzieć,
// móc nazwać i móc odłożyć. Klucz PRYWATNY nie opuszcza jego urządzenia; my mamy publiczny, który nie jest sekretem.
//
// Czemu wyzwanie jest jednorazowe, a nie tylko krótkie: licznik podpisów authenticatora bywa zawsze zerowy
// (passkey Apple), więc licznik nie obroni przed powtórzeniem starego podpisu. Obroni wyzwanie, którego już nie ma.
//
// Po niezależnym ataku z 19 XI 2026 (wspólna pamięć agentów, narzedzia/atak-niezalezny-2026-11-19-drzwi/RAPORT.md) drzwi otwiera
// tylko poświadczenie, które same założyły: z pieczęcią, w obszarze Drzwi, z imieniem właściciela (znalezisko 1);
// próg prób nie zamyka już drzwi właścicielowi (znalezisko 2); obcy nie dowiaduje się, ile urządzeń ma właściciel
// ani jak ma na imię (znalezisko 4); sesja niesie skrót poświadczenia i pokolenie wyjść (znaleziska 6 i 7); a gdy
// pamięć obiektu nie odpowiada, drzwi odmawiają zamiast wpuszczać drugi raz (uwaga U1).
import { json } from './trasy.mjs';
import { skrot } from './miejsce.mjs';
import { Z_DRZWI } from './srodowisko.mjs';
import { sprawdzZalozenie, sprawdzWejscie, zrobSesje, czytajSesje, ciastkoNaglowek, ciastkoKoniec, b64uDo, b64uZ,
  sekretSesji, zrobWyzwanie, czytajWyzwanie, WYZWANIE_WAZNE_MS, SESJA_WAZNA_MS, CIASTEK_NAJWYZEJ,
  pieczecPoswiadczenia, pieczecZgodna, skrotPoswiadczenia, posSesji, czytajPosSesji } from './drzwi.mjs';

export const ADRES_DRZWI = '/api/drzwi/';
// Ile NIEUDANYCH prób na minutę przyjmują drzwi od jednego pukającego, i ile kroków na minutę od właściciela.
// Licznik stoi w PAMIĘCI instancji, nie w zapisie: kosztuje zero, a działa dokładnie wtedy, gdy ma działać - gdy ktoś
// wali w drzwi, obiekt jest obudzony. Po uśpieniu okno startuje od nowa i to jest w porządku: spanie znaczy, że nikt
// nie wali.
// Do 19 XI stał tu JEDEN licznik na całe Miejsce, liczony przed sprawdzeniem, kto puka: 30 pustych żądań obcego na
// minutę zamykało drzwi także właścicielowi, i to z kluczem (niezależny atak, 19 XI 2026, znalezisko 2). Komentarz nazywał
// to świadomą ceną; była to po prostu dziura w dostępności. Dziś:
// - wydanie wyzwania do wejścia nie czyta bazy ani nie zapisuje niczego, więc nie ma czego tu oszczędzać i nie liczy
//   się wcale (wyzwanie jest podpisane i przeterminowuje się samo);
// - właściciel z kluczem albo ciastkiem ma własny kubełek, do którego obcy nie sięga;
// - nieudana próba wejścia liczy się w kubełku poświadczenia, którym ktoś próbował wejść (obcy nie zna identyfikatora
//   poświadczenia właściciela, więc nie zapcha jego kubełka), a próba nieznanym poświadczeniem w kubełku adresu,
//   z którego przyszła (Worker podaje go w x-ip; bez adresu, czyli lokalnie, wszyscy obcy dzielą jeden kubełek).
export const WYZWAN_NA_MINUTE = 30;
// Ile kubełków naraz trzyma pamięć instancji. Ponad to nowi obcy dzielą jeden wspólny kubełek, więc pamięć ma granicę,
// a właściciel (kubełek z imienia albo z poświadczenia) dalej ma swój.
export const KUBELKOW_NAJWYZEJ = 512;
const MINUTA = 60000;
// Największe ciało żądania do drzwi. Najdłuższe prawdziwe (zapis z kluczem publicznym) ma kilka kilobajtów; do 19 XI
// granicy nie było i 16 MB bez klucza było czytane i parsowane (uwaga U3). Worker odmawia wcześniej, tu stoi druga granica.
export const CIALO_DRZWI_NAJWYZEJ = 32 * 1024;

function kubelek(m, klucz, teraz) {
  if (!m._drzwiKubelki) m._drzwiKubelki = new Map();
  const k = m._drzwiKubelki;
  let b = k.get(klucz);
  if (b && teraz - b.od > MINUTA) { k.delete(klucz); b = null; }
  if (b) return b;
  if (k.size >= KUBELKOW_NAJWYZEJ) for (const [kk, bb] of k) if (teraz - bb.od > MINUTA) k.delete(kk);
  if (k.size >= KUBELKOW_NAJWYZEJ && !klucz.startsWith('kto:') && !klucz.startsWith('pos:')) {
    klucz = 'reszta';
    b = k.get(klucz);
    if (b && teraz - b.od <= MINUTA) return b;
  }
  b = { od: teraz, ile: 0 };
  k.set(klucz, b);
  return b;
}
// Policz jedną próbę w kubełku i powiedz, czy przekroczyła próg.
const ponadProg = (m, klucz) => ++kubelek(m, klucz, Date.now()).ile > WYZWAN_NA_MINUTE;
const ZA_DUZO = 'za dużo prób otwarcia drzwi w ciągu minuty; spróbuj za chwilę';

// UŻYTE WYZWANIA: jedyny ślad drzwi w trwałej pamięci obiektu, i powstaje dopiero PO podpisie, który przeszedł.
// Wyzwania nie trzeba pamiętać od wydania do użycia, bo niesie swój termin i podpis Miejsca. Pamiętać trzeba tylko,
// że JUŻ go użyto: inaczej ten sam podpis dałoby się powtórzyć do końca terminu, a licznik podpisów bywa zawsze
// zerowy (passkey Apple), więc sam nie obroni. Obcy pukający nie zostawia tu nic; lista trzyma tylko wyzwania
// jeszcze ważne, najwyżej ZUZYTYCH_NAJWYZEJ (dopisać do niej może tylko urządzenie, które naprawdę otwiera drzwi).
// Historia dwóch pomyłek, obie moje (Opus Code): do 18 XI rano wyzwania szły do `ctx.storage.put` z opcją
// `expirationTtl`, której pamięć Durable Object NIE ZNA (to opcja Workers KV), więc każde pukanie obcego zostawało
// w Miejscu na zawsze (atak Fable). Potem przez pół dnia leżały w pamięci instancji, z komentarzem, że żyją dwie
// minuty - a obiekt zasypia po ok. 10 s ciszy i wyzwanie przepadało w połowie gestu (pierwsza próba Jozza na
// telefonie, DT11).
// Trzecia pomyłka, do 19 XI: błąd pamięci (get albo put) był połykany i drzwi wpuszczały, licząc na pamięć instancji,
// która po uśpieniu znika, więc ten sam podpis wpuszczał drugi raz (uwaga U1). Teraz błąd pamięci to odmowa: właściciel
// dotyka jeszcze raz, a powtórzenie podpisu nie przechodzi nigdy.
const KLUCZ_ZUZYTYCH = 'drzwi:zuzyte-wyzwania';
export const ZUZYTYCH_NAJWYZEJ = 64;
const JUZ_UZYTE = 'już go użyto: jedno wyzwanie otwiera drzwi tylko raz; zacznij od nowa';
const PAMIEC_NIE_ODPOWIADA = 'pamięć drzwi nie odpowiada; nic się nie zmieniło, dotknij jeszcze raz za chwilę';
// Oddaje true (zużyte teraz), false (już było użyte) albo null (pamięć nie odpowiedziała: odmowa).
async function zuzyj(m, los, az) {
  const teraz = Date.now();
  const st = m.ctx && m.ctx.storage;
  const maPamiec = !!st && typeof st.get === 'function' && typeof st.put === 'function';
  if (!m._zuzyte) m._zuzyte = new Map();
  for (const [k, d] of m._zuzyte) if (!(d > teraz)) m._zuzyte.delete(k);
  if (m._zuzyte.has(los)) return false;
  let lista = [];
  if (maPamiec) {
    try {
      const z = await st.get(KLUCZ_ZUZYTYCH);
      if (Array.isArray(z)) lista = z.filter((e) => Array.isArray(e) && e[1] > teraz);
    } catch { return null; }
    if (lista.some((e) => e[0] === los)) return false;
  }
  m._zuzyte.set(los, az);
  if (maPamiec) {
    lista.push([los, az]);
    try { await st.put(KLUCZ_ZUZYTYCH, lista.slice(-ZUZYTYCH_NAJWYZEJ)); } catch { return null; }
  }
  return true;
}

const maPamiec = (m) => {
  const st = m.ctx && m.ctx.storage;
  return !!st && typeof st.get === 'function' && typeof st.put === 'function';
};

// SEKRET DRZWI W SAMYM MIEJSCU (8 XII 2026, Opus Code). Do dziś drzwi pod adresem właściciela stały zamknięte, bo sekret
// sesji miał leżeć w ustawieniach Cloudflare, a tam nikt go nie wpisał: właściciel do Cloudflare nie wchodzi (jego słowa,
// wiele razy: repozytoria i ustawienia prowadzą agenci), a w kodzie sekretu nie trzyma się nigdy (zasada 12). Teraz, gdy
// ustawienia SEKRET_SESJI nie ma, Miejsce losuje swój sekret raz, przy pierwszej potrzebie, i trzyma go w trwałej pamięci
// obiektu (klucz-wartość, nie spis rzeczy: to nie fakt o świecie, więc nie wyjeżdża w wywozie i nie ma go w żadnej
// odpowiedzi). Sekret nie opuszcza obiektu: ciastko sesji sprawdza na prośbę Workera samo Miejsce (`sesjaZZetonow`,
// wewnętrzna ścieżka ADRES_SESJI_WEWN) i oddaje tylko imię i poświadczenie.
// Ustawienie SEKRET_SESJI, jeśli kiedyś stanie, wygrywa. Wtedy jednak pieczęcie urządzeń założonych z sekretem z pamięci
// przestaną się zgadzać i te urządzenia trzeba będzie dodać jeszcze raz (jedno dotknięcie na urządzenie).
// Odtworzenie bazy z maszyny czasu cofa sekret razem z poświadczeniami, bo leżą w tej samej bazie obiektu.
// Losowanie i zapis idą bez żadnego innego czekania pomiędzy (get, losowanie, put), więc w Cloudflare dwa żądania naraz
// nie wylosują dwóch różnych sekretów (bramka wejścia obiektu nie wpuszcza nowego zdarzenia w czasie operacji pamięci).
const KLUCZ_SEKRETU = 'drzwi:sekret-sesji';
// Po ataku z 8 XII (E1): dwa pierwsze żądania naraz poza Cloudflare (lokalny serwer, Node) losowały dwa różne sekrety.
// Teraz losowanie jest jedną obietnicą na instancję: kto przyjdzie w trakcie, czeka na tę samą.
export function sekretDrzwi(m) {
  const zUstawien = sekretSesji(m.env);
  if (zUstawien) return Promise.resolve(zUstawien);
  if (typeof m._sekretDrzwi === 'string') return Promise.resolve(m._sekretDrzwi);
  if (!maPamiec(m)) return Promise.resolve(null);
  if (!m._sekretDrzwiObietnica) {
    const st = m.ctx.storage;
    m._sekretDrzwiObietnica = (async () => {
      let s = await st.get(KLUCZ_SEKRETU);
      if (typeof s !== 'string' || s.length < 32) {
        s = b64uZ(crypto.getRandomValues(new Uint8Array(32)));
        await st.put(KLUCZ_SEKRETU, s);
      }
      return s;
    })().then((s) => { m._sekretDrzwi = s; return s; }, () => { m._sekretDrzwiObietnica = null; return null; });
  }
  return m._sekretDrzwiObietnica;
}

// Sesja z ciastka sprawdzana w Miejscu (Worker pyta, gdy nie ma ustawienia SEKRET_SESJI). Oddaje { imie, poswiadczenie }
// pierwszej sesji, która przejdzie podpis, albo null. Ścieżka jest wewnętrzna: Worker nie przekazuje jej z zewnątrz,
// a Miejsce i tak przyjmuje ją tylko z nagłówkiem x-wewnetrzne, którego Worker nie przepuszcza od nikogo.
export const ADRES_SESJI_WEWN = '/wewn/sesja';
export async function sesjaZZetonow(m, zetony) {
  if (!Array.isArray(zetony) || !zetony.length) return null;
  const sekret = await sekretDrzwi(m);
  if (!sekret) return null;
  for (const z of zetony.slice(0, CIASTEK_NAJWYZEJ)) {
    const s = await czytajSesje(sekret, z).catch(() => null);
    if (s && typeof s.imie === 'string') return { imie: s.imie, poswiadczenie: typeof s.poswiadczenie === 'string' ? s.poswiadczenie : '' };
  }
  return null;
}

// ZAPROSZENIE (8 XII 2026, Opus Code). Pierwsze urządzenie właściciela bez hasła do wklejania i bez kroku w Cloudflare.
// Agent wystawia jednorazowe zaproszenie: w ustawieniu ZAPROSZENIE_WLASCICIELA (jawnie, w wrangler.jsonc) stoi tylko
// ODCISK losowego żetonu (SHA-256) i termin, a sam żeton właściciel dostaje w linku, w części po „#”, której przeglądarka
// nie wysyła w żądaniu. Strona /zaproszenie/ wpuszcza jednym kliknięciem (krok link, od 8 XII wieczorem; na telefonie
// może też założyć wejście dotknięciem), a drzwi od razu wpuszczają właściciela. Zaproszenie otwiera tylko założenie wejścia
// (linkiem albo dotknięciem) i tylko raz: po użyciu jego odcisk ląduje na liście użytych w pamięci obiektu, więc ten sam
// link drugi raz nie zadziała, nawet przed terminem. Zaproszeń może być naraz kilka (zaproszeniaZUstawien), każde osobne.
// Kto może wystawić zaproszenie: ten, kto może zmienić kod pod adresem właściciela. To nie jest nowa władza (kto zmienia
// kod, ten i tak może wszystko), tylko jeden jawny, sprawdzalny i jednorazowy gest zamiast hasła przepisywanego ręką.
const KLUCZ_ZAPROSZEN = 'drzwi:zaproszenia-uzyte';
const ZAPROSZEN_PAMIETANYCH = 64;
const NIE_ZAPRASZA = 'to zaproszenie nie otwiera tych drzwi';
const ZAPROSZENIE_UZYTE = 'to zaproszenie już raz otworzyło drzwi; drugi raz nie otworzy (nowe urządzenie dodasz z wnętrza domu albo z nowego linku)';
// Od 8 XII wieczorem ustawienie może nieść kilka zaproszeń naraz (lista), każde jednorazowe i niezależne: jeden link na
// komputer, drugi na telefon, bez czekania, aż pierwszy zostanie użyty i agent wystawi następny. Dawny kształt (jeden
// obiekt) dalej działa. Wpis bez poprawnego odcisku albo terminu po prostu nie zaprasza; ponad ZAPROSZEN_NAJWYZEJ nie liczy się nic.
export const ZAPROSZEN_NAJWYZEJ = 4;
export function zaproszeniaZUstawien(env = {}) {
  let z = env.ZAPROSZENIE_WLASCICIELA;
  if (!z) return [];
  if (typeof z === 'string') { try { z = JSON.parse(z); } catch { return []; } }
  const lista = Array.isArray(z) ? z.slice(0, ZAPROSZEN_NAJWYZEJ) : [z];
  const out = [];
  for (const w of lista) {
    if (!w || typeof w !== 'object') continue;
    const s = typeof w.skrot === 'string' && /^[0-9a-f]{64}$/.test(w.skrot) ? w.skrot : null;
    const az = typeof w.wazne_do === 'string' ? Date.parse(w.wazne_do) : NaN;
    if (s && Number.isFinite(az)) out.push({ skrot: s, az });
  }
  return out;
}
const rowneNapisy = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};
// { ok: true, skrot } albo { ok: false, status, blad }. Wygasłe i użyte mówią o sobie dopiero temu, kto ma prawdziwy żeton.
async function sprawdzZaproszenie(m, zeton, teraz = Date.now()) {
  const wszystkie = zaproszeniaZUstawien(m.env);
  // Odcisk jest jawny, więc słaby żeton dałoby się złamać bez żadnego progu (atak 8 XII, I1): przyjmujemy tylko 32 losowe
  // bajty w base64url (43 znaki), czyli to, co wystawia tools/zaproszenie.mjs.
  if (!wszystkie.length || typeof zeton !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(zeton)) return { ok: false, status: 403, blad: NIE_ZAPRASZA };
  const s = await skrot(zeton);
  let z = null;
  for (const w of wszystkie) if (rowneNapisy(s, w.skrot) && !z) z = w;
  if (!z) return { ok: false, status: 403, blad: NIE_ZAPRASZA };
  if (!(teraz < z.az)) return { ok: false, status: 403, blad: 'to zaproszenie już wygasło; agent wystawi nowe' };
  if (!maPamiec(m)) return { ok: false, status: 503, blad: PAMIEC_NIE_ODPOWIADA };
  try {
    const u = await m.ctx.storage.get(KLUCZ_ZAPROSZEN);
    if (Array.isArray(u) && u.includes(z.skrot)) return { ok: false, status: 403, blad: ZAPROSZENIE_UZYTE };
  } catch {
    return { ok: false, status: 503, blad: PAMIEC_NIE_ODPOWIADA };
  }
  return { ok: true, skrot: z.skrot };
}
// true (zużyte teraz), false (już było użyte) albo null (pamięć nie odpowiedziała). Najpierw zajęcie w pamięci instancji,
// bez żadnego czekania: dwa dotknięcia tym samym linkiem naraz (dwie karty, podwójne kliknięcie) nie przejdą oba, nawet
// tam, gdzie między get a put wchodzi inne żądanie (w Cloudflare zamyka to bramka wejścia obiektu, w Node nic).
// Potem trwała lista użytych, która przeżywa uśpienie obiektu.
async function zuzyjZaproszenie(m, s) {
  if (!m._zaproszeniaWToku) m._zaproszeniaWToku = new Set();
  if (m._zaproszeniaWToku.has(s)) return false;
  m._zaproszeniaWToku.add(s);
  try {
    const u = await m.ctx.storage.get(KLUCZ_ZAPROSZEN);
    const lista = Array.isArray(u) ? u : [];
    if (lista.includes(s)) return false;
    lista.push(s);
    await m.ctx.storage.put(KLUCZ_ZAPROSZEN, lista.slice(-ZAPROSZEN_PAMIETANYCH));
    return true;
  } catch {
    m._zaproszeniaWToku.delete(s);
    return null;
  }
}
// Gdy zapis poświadczenia się nie udał, zaproszenie wraca, żeby właściciel mógł dotknąć jeszcze raz.
async function oddajZaproszenie(m, s) {
  try {
    const u = await m.ctx.storage.get(KLUCZ_ZAPROSZEN);
    if (Array.isArray(u)) await m.ctx.storage.put(KLUCZ_ZAPROSZEN, u.filter((x) => x !== s));
    if (m._zaproszeniaWToku) m._zaproszeniaWToku.delete(s);
  } catch { /* zostaje zużyte: agent wystawi nowe */ }
}

// `zgoda` (9 XII 2026): świeże dotknięcie właściciela, którym wpuszcza agenta (worker/agenci.mjs). Wyzwanie wydane do
// wejścia nie otwiera zgody i odwrotnie, bo każde niesie swój cel w podpisie.
const CELE = ['zaloz', 'wejdz', 'zgoda'];

const bajty = (s, ile) => {
  const u = b64uDo(s);
  if (ile && u.length > ile) throw new Error('za dużo bajtów');
  return u;
};

const ZA_DUZE = Symbol('za duże');
async function cialoJson(request) {
  const dl = Number(request.headers.get('content-length'));
  if (Number.isFinite(dl) && dl > CIALO_DRZWI_NAJWYZEJ) return ZA_DUZE;
  const t = await request.text();
  if (t.length > CIALO_DRZWI_NAJWYZEJ) return ZA_DUZE;
  if (!t) return {};
  try { const c = JSON.parse(t); return c && typeof c === 'object' && !Array.isArray(c) ? c : null; } catch { return null; }
}

// Adres, pod którym te drzwi stoją. Miejsce pamięta sam host (`m.host`), a przeglądarka w clientDataJSON podaje
// pełny origin, więc oba trzeba mieć osobno - i oba muszą pochodzić od Workera, nie od tego, kto pyta.
const adres = (m, request) => {
  for (const kandydat of [request.headers.get('x-origin'), m.host ? 'https://' + m.host : null, request.url]) {
    if (!kandydat) continue;
    try { const u = new URL(kandydat); return { origin: u.origin, nazwaStrony: u.hostname }; } catch { /* następny */ }
  }
  return { origin: null, nazwaStrony: null };
};

// Poświadczenia, które w ogóle mogą otworzyć drzwi: leżą w obszarze Drzwi i należą do właściciela. Pieczęć sprawdza się
// osobno (async), przy wejściu. Do 19 XI drzwi brały KAŻDĄ rzecz poswiadczenie/1, gdziekolwiek leżała i jakkolwiek
// powstała, więc agent kładł swoją propozycję poświadczenia, właściciel klikał "przyjmij" i agent wchodził jako on.
// Znacznik zamiast klucza publicznego dla wejścia z linku (krok link): nie jest punktem P-256, więc żaden podpis go nie otworzy.
export const KLUCZ_LINKU = 'brak-klucza:wejscie-z-linku';
export function poswiadczeniaDrzwi(m, { odlozone = 'nie' } = {}) {
  const obszar = m.rdzen.meta('obszar_drzwi') || null;
  const wlasciciel = m.rdzen.wlasciciel;
  return m.srod.wszystkie({ rodzaj: 'poswiadczenie/1', odlozone })
    .filter((p) => (p.obszar ?? null) === obszar && obszar !== null && p.cechy.imie === wlasciciel);
}

// Czy drzwi są w ogóle gotowe. O sekrecie kod może powiedzieć TYLKO, czy jest ustawiony (zasada 12).
// Liczbę urządzeń dostaje tylko właściciel (strona pokazuje mu "dodaj to urządzenie", gdy nie ma żadnego). Obcy
// dostaje tyle, ile potrzeba, żeby pokazać guzik wejścia: czy drzwi są gotowe. Do 19 XI dostawał dokładną liczbę
// urządzeń właściciela (znalezisko 4).
const stan = (m, request, dlaWlasciciela) => {
  // Gotowe są, gdy jest ustawienie SEKRET_SESJI albo pamięć obiektu, w której Miejsce trzyma własny sekret (sekretDrzwi).
  const gotowe = sekretSesji(m.env) !== null || maPamiec(m);
  return {
    sekret_sesji_ustawiony: gotowe,
    wejscie_dotknieciem: gotowe,
    ...(dlaWlasciciela ? { poswiadczen: poswiadczeniaDrzwi(m).length } : {}),
    nazwa_strony: adres(m, request).nazwaStrony,
    sesja_wazna_dni: Math.round(SESJA_WAZNA_MS / 86400000),
  };
};

// ŚWIEŻE DOTKNIĘCIE WŁAŚCICIELA BEZ SESJI (9 XII 2026, Opus Code, wejście agentów). Ten sam podpis co w kroku wejdz:
// wyzwanie z tych drzwi wydane do celu `cel`, poświadczenie założone przez te drzwi (z pieczęcią, nie wejście z linku),
// jednorazowość wyzwania i ślad licznika. Różnica: nie otwiera sesji. Służy gestom, które mają wagę dodania urządzenia,
// bo dają komuś trwałe wejście: dziś wpuszczeniu agenta (worker/agenci.mjs, krok zgoda). Sama sesja z ciastka na to nie
// wystarcza z tego samego powodu co przy nowym urządzeniu: ciastko niesie każde żądanie z tego adresu.
// Kroku wejdz nie przepinałem na tę funkcję, żeby nie ruszać drogi, którą właściciel wchodzi (sprawdziany DT jej pilnują).
// `opcje.los`: wyzwanie musi być TYM, które wydano do konkretnej sprawy (agenci.mjs wiąże je z jedną prośbą: po ataku
// z 9 XII, Z1, palec nie zatwierdzi innej prośby niż ta, do której wyzwanie wydano).
// Oddaje { ok: true, poswiadczenie: rzecz } albo { ok: false, status, blad }.
export async function dotkniecieWlasciciela(m, request, c, cel, opcje = {}) {
  if (!CELE.includes(cel)) return { ok: false, status: 500, blad: 'nieznany cel dotknięcia: ' + cel };
  const { origin, nazwaStrony } = adres(m, request);
  if (!origin) return { ok: false, status: 400, blad: 'Miejsce nie zna jeszcze własnego adresu; wejdź przez stronę, nie wprost do obiektu' };
  const sekret = await sekretDrzwi(m);
  if (!sekret) return { ok: false, status: 503, blad: 'drzwi właściciela nie są gotowe: Miejsce nie ma sekretu sesji' };
  const w = c && typeof c.wyzwanie === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(c.wyzwanie) ? c.wyzwanie : null;
  if (!w) return { ok: false, status: 400, blad: `wyzwanie: to, które wydały drzwi w kroku zacznij z celem "${cel}"` };
  const z = await czytajWyzwanie(sekret, w);
  if (!z.ok) return { ok: false, status: 400, blad: z.blad };
  if (z.cel !== cel) return { ok: false, status: 400, blad: `to wyzwanie było wydane do kroku ${z.cel}, nie do ${cel}` };
  if (opcje.los !== undefined && z.los !== opcje.los) return { ok: false, status: 400, blad: 'to wyzwanie wydano do innej sprawy; zacznij od nowa' };
  const id = typeof c.poswiadczenie === 'string' ? c.poswiadczenie : '';
  const rz = id ? poswiadczeniaDrzwi(m).find((p) => p.cechy.poswiadczenie === id && p.cechy.rodzaj_wejscia !== 'link') : null;
  if (!rz) {
    const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
    return { ok: false, status: ponad ? 429 : 401, blad: ponad ? ZA_DUZO : 'to poświadczenie nie otwiera tych drzwi' };
  }
  if (ponadProg(m, 'pos:' + (rz.cechy.skrot || rz.id))) return { ok: false, status: 429, blad: ZA_DUZO };
  let clientDataJSON, authenticatorData, podpis;
  try {
    clientDataJSON = bajty(c.clientDataJSON, 4096);
    authenticatorData = bajty(c.authenticatorData, 8192);
    podpis = bajty(c.podpis, 512);
  } catch (e) { return { ok: false, status: 400, blad: 'clientDataJSON, authenticatorData i podpis podaje się w base64url: ' + String(e.message || e) }; }
  const wy = await sprawdzWejscie({
    clientDataJSON, authenticatorData, podpis,
    kluczPubliczny: rz.cechy.klucz_publiczny, licznikZnany: Number(rz.cechy.licznik) || 0,
    wyzwanie: w, origin, nazwaStrony,
  });
  if (!wy.ok) return { ok: false, status: 401, blad: wy.blad };
  if (!(await pieczecZgodna(sekret, rz.cechy)) || rz.cechy.skrot !== (await skrotPoswiadczenia(rz.cechy.poswiadczenie))) {
    return { ok: false, status: 401, blad: 'tego urządzenia nie założyły te drzwi: dodaj je jeszcze raz' };
  }
  const zu = await zuzyj(m, z.los, z.az);
  if (zu === null) return { ok: false, status: 503, blad: PAMIEC_NIE_ODPOWIADA };
  if (!zu) return { ok: false, status: 401, blad: JUZ_UZYTE };
  if (wy.licznik > (Number(rz.cechy.licznik) || 0) && !m.budzet.przekroczony()) {
    await m.srod.ruch(m.rdzen.wlasciciel, { op: 'drzwi-licznik-' + rz.id.slice(0, 10) + '-' + wy.licznik, co: 'poloz', rzecz: rz.id, wersja: rz.wersja, rodzaj: 'poswiadczenie/1', obszar: rz.obszar, cechy: { ...rz.cechy, licznik: wy.licznik, uzyte: new Date(m.rdzen.teraz()).toISOString() } }, { slad: 'drzwi', drzwi: Z_DRZWI }).catch(() => null);
  }
  return { ok: true, poswiadczenie: rz };
}

export async function obsluzDrzwi(m, request) {
  const krok = new URL(request.url).pathname.slice(ADRES_DRZWI.length);
  const kto = request.headers.get('x-kto') || null;
  const { origin, nazwaStrony } = adres(m, request);
  const wlasciciel = m.rdzen.wlasciciel;
  const jestWlascicielem = !!kto && kto === wlasciciel;
  // Tożsamość z ciastka drzwi (Worker podaje wtedy poświadczenie sesji w x-sesja-pos); kluczem przychodzi bez niego.
  // Ciastko niesie każde żądanie z tego adresu, także skrypt cudzej strony podanej spod tego adresu (/dom/: atak 8 XII, L1),
  // więc sama sesja nie wystarcza do dodania NOWEGO urządzenia: trzeba świeżo dotknąć tym, które już jest.
  const zSesji = jestWlascicielem && !!request.headers.get('x-sesja-pos');

  if (krok === 'stan') {
    const odp = { ok: true, ...stan(m, request, jestWlascicielem) };
    // Wejście zostaje, dopóki go używasz (8 XII 2026 wieczorem). Każda strona pyta o stan drzwi przy otwarciu, więc tu
    // sesja z ciastka dostaje nowy miesiąc. Do 8 XII wygasała po 30 dniach od wejścia, a jego komputer nie ma czym dotknąć:
    // po miesiącu stałby znowu przed ścianą i czekał, aż agent wystawi mu nowy link. Odnowienie niesie to samo poświadczenie
    // i to samo pokolenie, więc odłożenie urządzenia i wyjście zamykają je jak dotąd (Miejsce sprawdziło to na wejściu
    // żądania: _poswiadczenieZyje). Nic nie zapisuje: sam podpis.
    if (zSesji) {
      const p = czytajPosSesji(request.headers.get('x-sesja-pos'));
      const sekret = p ? await sekretDrzwi(m).catch(() => null) : null;
      if (sekret) {
        const zeton = await zrobSesje(sekret, wlasciciel, { poswiadczenie: posSesji(p.skrot, p.pokolenie) });
        return json({ ...odp, sesja_odnowiona: true }, 200, { 'set-cookie': ciastkoNaglowek(zeton) });
      }
    }
    return json(odp);
  }
  if (request.method !== 'POST') return json({ ok: false, blad: 'te drzwi otwiera się żądaniem POST' }, 405);
  if (!origin) return json({ ok: false, blad: 'Miejsce nie zna jeszcze własnego adresu; wejdź przez stronę, nie wprost do obiektu' }, 400);
  const sekret = await sekretDrzwi(m);
  if (!sekret) {
    return json({ ok: false, blad: 'drzwi właściciela nie są gotowe: Miejsce nie ma sekretu sesji (ani ustawienia SEKRET_SESJI, ani pamięci obiektu, która by odpowiadała)', ...stan(m, request, jestWlascicielem) }, 503);
  }
  // Kroki właściciela (zakładanie, zapis) liczą się w jego własnym kubełku, zanim cokolwiek dotknie bazy.
  if (jestWlascicielem && (krok === 'zapisz' || krok === 'zacznij') && ponadProg(m, 'kto:' + kto)) return json({ ok: false, blad: ZA_DUZO }, 429);
  const c = await cialoJson(request);
  if (c === ZA_DUZE) return json({ ok: false, blad: `ciało żądania do drzwi może mieć najwyżej ${CIALO_DRZWI_NAJWYZEJ} bajtów` }, 413);
  if (c === null) return json({ ok: false, blad: 'ciało żądania ma być obiektem JSON' }, 400);

  // --- 1. wyzwanie ---------------------------------------------------------------------------------------------
  if (krok === 'zacznij') {
    const cel = CELE.includes(c.cel) ? c.cel : null;
    if (!cel) return json({ ok: false, blad: `cel: "zaloz" (nowe poświadczenie) albo "wejdz"` }, 400);
    // Nie-właściciel może zacząć zakładanie tylko z zaproszeniem (ZAPROSZENIE_WLASCICIELA). Nieudana próba zaproszenia
    // liczy się w kubełku adresu, jak nieudane wejście; bez zaproszenia odpowiedź jest taka jak zawsze.
    if (cel === 'zaloz' && !jestWlascicielem) {
      if (c.zaproszenie === undefined) return json({ ok: false, blad: 'nowe poświadczenie zakłada tylko właściciel, i tylko wtedy, gdy JUŻ jest wpuszczony (kluczem albo poprzednimi drzwiami), albo ten, kto ma zaproszenie' }, 403);
      const zap = await sprawdzZaproszenie(m, c.zaproszenie);
      if (!zap.ok) {
        const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
        return json({ ok: false, blad: ponad ? ZA_DUZO : zap.blad }, ponad ? 429 : zap.status);
      }
    }
    // Wyzwanie do wejścia dostaje każdy i zawsze, także wtedy, gdy w Miejscu nie ma jeszcze żadnego poświadczenia:
    // do 19 XI odpowiedź 404 przy zerze mówiła obcemu, czy właściciel ma jakiekolwiek urządzenie (uwaga P1b), a samo
    // liczenie czytało bazę przy każdym pukaniu. Wydanie nie czyta bazy i nie zostawia żadnego zapisu.
    const w = await zrobWyzwanie(sekret, cel);
    // Przy ZAKŁADANIU przeglądarka ma wiedzieć, czego nie zakładać drugi raz, i jak nazwać użytkownika - a o to prosi
    // tylko właściciel, który JUŻ jest wpuszczony (sprawdzone wyżej). Przy WEJŚCIU nie wydajemy niczego: poświadczenia
    // są odnajdywalne (discoverable), więc przeglądarka sama wie, czym wejść; lista identyfikatorów mówiła obcemu, ile
    // urządzeń ma właściciel (atak Fable, 18 XI), a imię właściciela mówiło mu, kogo szukać (niezależny atak, 19 XI).
    // Tylko ŻYWE poświadczenia (od 8 XII wieczorem, druga runda ataku na wejście z linku, P7). Do tego dnia lista brała też
    // odłożone, żeby przeglądarka nie zakładała drugi raz urządzenia odłożonego. Ale odłożenia nie da się już cofnąć ręką
    // (Z_DRZWI w srodowisko.mjs), więc odłożony telefon nie wracał wtedy ŻADNĄ drogą, dopóki właściciel nie skasował passkeya
    // w samym telefonie, a skrypt z jego sesją mógł tak wyłączyć każde urządzenie na stałe. Teraz telefon zakłada nowe
    // poświadczenie z nowym identyfikatorem; ten sam identyfikator dalej odbija się o "już zapisane" w kroku zapisz,
    // bo z pokoleniem 0 wskrzesiłby ciastka sprzed odłożenia.
    // Tylko poświadczenia z pieczęcią: urządzenie założone przed 19 XI (albo położone ruchem) drzwi już nie otwiera,
    // więc nie może też blokować dodania tego samego telefonu jeszcze raz - przeglądarka odmówiłaby założenia
    // poświadczenia, które Miejsce wymienia jako znane, i właściciel zostałby bez drogi z powrotem.
    const zaloz = cel === 'zaloz';
    let znane = null;
    if (zaloz) {
      znane = [];
      for (const p of poswiadczeniaDrzwi(m)) if (p.cechy.rodzaj_wejscia !== 'link' && await pieczecZgodna(sekret, p.cechy)) znane.push(p.cechy.poswiadczenie);
    }
    return json({
      ok: true, wyzwanie: w, wazne_ms: WYZWANIE_WAZNE_MS, nazwa_strony: nazwaStrony,
      ...(zaloz ? { imie: wlasciciel, juz_znane: znane } : {}),
      // Właściciel wpuszczony samym ciastkiem dodaje urządzenie dopiero po świeżym podpisie urządzeniem, które już ma
      // (to samo wyzwanie, krok get przed create). Strona musi o tym wiedzieć przed pierwszym dotknięciem.
      ...(zaloz && jestWlascicielem && zSesji ? { potwierdz: true } : {}),
    });
  }

  // Wyzwanie sprawdzamy jego własnym podpisem i terminem; czy już go użyto, mówi `zuzyj` - wołane dopiero PO
  // podpisie urządzenia, który przeszedł, bo tylko taki gest ma prawo zostawić ślad w Miejscu.
  const wezWyzwanie = async (cel) => {
    const w = typeof c.wyzwanie === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(c.wyzwanie) ? c.wyzwanie : null;
    if (!w) return { blad: 'wyzwanie: to, które wydały drzwi w kroku zacznij' };
    const z = await czytajWyzwanie(sekret, w);
    if (!z.ok) return { blad: z.blad };
    if (z.cel !== cel) return { blad: `to wyzwanie było wydane do kroku ${z.cel}, nie do ${cel}` };
    return { w, los: z.los, az: z.az };
  };

  // --- 2. założenie poświadczenia (jego ręką, raz na urządzenie) -----------------------------------------------
  if (krok === 'zapisz') {
    // Właściciel wpuszczony albo ten, kto ma ważne zaproszenie (sprawdzane tu drugi raz: zacznij niczego nie zapisuje).
    let zap = null;
    if (!jestWlascicielem) {
      if (c.zaproszenie === undefined) return json({ ok: false, blad: 'poświadczenie zakłada tylko właściciel' }, 403);
      zap = await sprawdzZaproszenie(m, c.zaproszenie);
      if (!zap.ok) {
        const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
        return json({ ok: false, blad: ponad ? ZA_DUZO : zap.blad }, ponad ? 429 : zap.status);
      }
    }
    // Zapis poświadczenia jest zwykłym zapisem i podlega dobowemu bezpiecznikowi jak każdy inny (budzet.mjs).
    if (m.budzet.przekroczony()) { const o = m.budzet.odmowa(); return json({ ok: false, blad: o.blad, ...o }, o.status || 429); }
    const wz = await wezWyzwanie('zaloz');
    if (wz.blad) return json({ ok: false, blad: wz.blad }, 400);
    let clientDataJSON, authenticatorData;
    try {
      clientDataJSON = bajty(c.clientDataJSON, 4096);
      authenticatorData = bajty(c.authenticatorData, 8192);
    } catch (e) { return json({ ok: false, blad: 'clientDataJSON i authenticatorData podaje się w base64url: ' + String(e.message || e) }, 400); }
    const z = await sprawdzZalozenie({ clientDataJSON, authenticatorData, wyzwanie: wz.w, origin, nazwaStrony });
    if (!z.ok) return json({ ok: false, blad: z.blad }, 400);
    if (zSesji) {
      const p = c.potwierdzenie && typeof c.potwierdzenie === 'object' ? c.potwierdzenie : null;
      const BEZ = 'z samej sesji nowe urządzenie dodaje się po dotknięciu urządzeniem, które już otwiera te drzwi (potwierdzenie tym samym wyzwaniem)';
      if (!p || typeof p.poswiadczenie !== 'string') return json({ ok: false, blad: BEZ }, 403);
      const rz = poswiadczeniaDrzwi(m).find((x) => x.cechy.poswiadczenie === p.poswiadczenie && x.cechy.rodzaj_wejscia !== 'link');
      if (!rz || !(await pieczecZgodna(sekret, rz.cechy))) return json({ ok: false, blad: BEZ }, 403);
      let pc, pa, pp;
      try { pc = bajty(p.clientDataJSON, 4096); pa = bajty(p.authenticatorData, 8192); pp = bajty(p.podpis, 512); }
      catch (e) { return json({ ok: false, blad: 'potwierdzenie: clientDataJSON, authenticatorData i podpis w base64url: ' + String(e.message || e) }, 400); }
      const pw = await sprawdzWejscie({ clientDataJSON: pc, authenticatorData: pa, podpis: pp, kluczPubliczny: rz.cechy.klucz_publiczny, licznikZnany: Number(rz.cechy.licznik) || 0, wyzwanie: wz.w, origin, nazwaStrony });
      if (!pw.ok) return json({ ok: false, blad: 'potwierdzenie: ' + pw.blad }, 403);
    }
    const zu = await zuzyj(m, wz.los, wz.az);
    if (zu === null) return json({ ok: false, blad: PAMIEC_NIE_ODPOWIADA }, 503);
    if (!zu) return json({ ok: false, blad: JUZ_UZYTE }, 400);
    const juz = m.srod.wszystkie({ rodzaj: 'poswiadczenie/1', odlozone: 'razem' }).find((p) => p.cechy.poswiadczenie === z.poswiadczenie);
    if (juz) return json({ ok: false, blad: 'to poświadczenie jest już zapisane', rzecz: juz.id }, 409);
    const obszar = m.rdzen.meta('obszar_drzwi') || null;
    if (!obszar) return json({ ok: false, blad: 'to Miejsce nie ma obszaru Drzwi; poświadczenie leży tylko tam' }, 500);
    const nazwa = typeof c.nazwa === 'string' && c.nazwa.trim() ? c.nazwa.trim().slice(0, 80) : 'urządzenie';
    const cechy = { nazwa, imie: wlasciciel, poswiadczenie: z.poswiadczenie, klucz_publiczny: z.kluczPubliczny, licznik: z.licznik, nazwa_strony: nazwaStrony, dodano: new Date(m.rdzen.teraz()).toISOString(), pokolenie: 0 };
    // Urządzenie z zaproszenia różni się w danych od dodanego ręką właściciela (atak 8 XII, H1): skąd założone i początek
    // odcisku zaproszenia ustawia serwer, a akt ma osobny ślad. Pieczęć tych pól nie obejmuje i nie musi: piszą je tylko drzwi.
    if (zap) { cechy.zalozone_z = 'zaproszenie'; cechy.zaproszenie = zap.skrot.slice(0, 12); }
    cechy.skrot = await skrotPoswiadczenia(z.poswiadczenie);
    cechy.pieczec = await pieczecPoswiadczenia(sekret, cechy);
    // Zaproszenie zużywamy dopiero teraz, po podpisie i po sprawdzeniu, że takiego poświadczenia jeszcze nie ma:
    // inaczej literówka w geście paliłaby jedyny link. Gdy zapis się nie uda, zaproszenie wraca.
    if (zap) {
      const zz = await zuzyjZaproszenie(m, zap.skrot);
      if (zz === null) return json({ ok: false, blad: PAMIEC_NIE_ODPOWIADA }, 503);
      if (!zz) return json({ ok: false, blad: ZAPROSZENIE_UZYTE }, 403);
    }
    let w;
    try {
      w = await m.srod.ruch(wlasciciel, {
        op: 'drzwi-zaloz-' + cechy.skrot.slice(0, 16),
        co: 'poloz', rodzaj: 'poswiadczenie/1', obszar, cechy,
      }, { slad: zap ? 'drzwi-zaproszenie' : 'drzwi', drzwi: Z_DRZWI });
    } catch (e) {
      // Wyjątek zamiast {ok:false} (np. błąd bazy) też oddaje zaproszenie (atak 8 XII, C1).
      w = { ok: false, status: 500, blad: 'poświadczenia nie udało się zapisać: ' + String((e && e.message) || e).slice(0, 200) };
    }
    if (!w.ok) {
      if (zap) await oddajZaproszenie(m, zap.skrot);
      return json({ ok: false, blad: w.blad || 'poświadczenia nie udało się zapisać', szczegoly: w }, w.status || 500);
    }
    // Z zaproszeniem właściciel nie był jeszcze wpuszczony, więc wpuszczamy go od razu tym, co właśnie założył:
    // jedno dotknięcie zamiast dwóch. Sesja niesie skrót tego poświadczenia, więc odłożenie urządzenia ją zamyka.
    if (zap) {
      const zeton = await zrobSesje(sekret, wlasciciel, { poswiadczenie: posSesji(cechy.skrot, 0) });
      return json({ ok: true, skutek: 'zalozone', rzecz: w.rzecz, poswiadczenie: z.poswiadczenie, sprawdzony: z.sprawdzony, nazwa, wpuszczone: true, imie: wlasciciel, sesja_wazna_dni: Math.round(SESJA_WAZNA_MS / 86400000) }, 200, { 'set-cookie': ciastkoNaglowek(zeton) });
    }
    return json({ ok: true, skutek: 'zalozone', rzecz: w.rzecz, poswiadczenie: z.poswiadczenie, sprawdzony: z.sprawdzony, nazwa });
  }

  // --- 2b. wejście samym linkiem zaproszenia (8 XII 2026 wieczorem) ----------------------------------------------
  // Jozz 8 XII ok. 19:55: komputer bez czytnika odcisku i bez kamery, a Chrome przy zakładaniu wejścia dotknięciem poprosił
  // o PIN menedżera haseł Google, którego nie zna. Link zaproszenia i tak pozwalał temu, kto go otworzy, założyć sobie wejście
  // dotknięciem, więc wejście samym linkiem niczego nie osłabia: ta sama siła (32 losowe bajty, jednorazowy, termin najwyżej
  // 72 h, w ustawieniach sam odcisk). Takie wejście jest rzeczą poswiadczenie/1 w obszarze Drzwi z rodzaj_wejscia 'link':
  // zamiast klucza publicznego ma znacznik, którym nie da się podpisać wejścia, więc otwiera drzwi tylko sesją, którą dostaje
  // tutaj. Właściciel widzi je na liście urządzeń i może je odłożyć, a odłożenie zamyka sesję jak przy każdym urządzeniu.
  // Sesja żyje miesiąc i odnawia się przy każdym pytaniu o stan drzwi (krok stan), więc wejście trwa, dopóki jest używane.
  // Wołany przez już wpuszczonego link nie zużywa żetonu: to najpewniej link dla drugiego urządzenia (strona mówi to wprost).
  if (krok === 'link') {
    if (jestWlascicielem) return json({ ok: true, skutek: 'juz_wpuszczony', imie: wlasciciel });
    if (c.zaproszenie === undefined) return json({ ok: false, blad: 'wejście z linku wymaga zaproszenia' }, 403);
    const zap = await sprawdzZaproszenie(m, c.zaproszenie);
    if (!zap.ok) {
      const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
      return json({ ok: false, blad: ponad ? ZA_DUZO : zap.blad }, ponad ? 429 : zap.status);
    }
    if (m.budzet.przekroczony()) { const o = m.budzet.odmowa(); return json({ ok: false, blad: o.blad, ...o }, o.status || 429); }
    const obszar = m.rdzen.meta('obszar_drzwi') || null;
    if (!obszar) return json({ ok: false, blad: 'to Miejsce nie ma obszaru Drzwi; wejście leży tylko tam' }, 500);
    const nazwa = typeof c.nazwa === 'string' && c.nazwa.trim() ? c.nazwa.trim().slice(0, 80) : 'wejście z linku';
    const cechy = {
      nazwa, imie: wlasciciel, poswiadczenie: b64uZ(crypto.getRandomValues(new Uint8Array(32))), klucz_publiczny: KLUCZ_LINKU,
      rodzaj_wejscia: 'link', licznik: 0, nazwa_strony: nazwaStrony, dodano: new Date(m.rdzen.teraz()).toISOString(), pokolenie: 0,
      zalozone_z: 'zaproszenie', zaproszenie: zap.skrot.slice(0, 12),
    };
    cechy.skrot = await skrotPoswiadczenia(cechy.poswiadczenie);
    cechy.pieczec = await pieczecPoswiadczenia(sekret, cechy);
    const zz = await zuzyjZaproszenie(m, zap.skrot);
    if (zz === null) return json({ ok: false, blad: PAMIEC_NIE_ODPOWIADA }, 503);
    if (!zz) return json({ ok: false, blad: ZAPROSZENIE_UZYTE }, 403);
    let w;
    try {
      w = await m.srod.ruch(wlasciciel, { op: 'drzwi-link-' + cechy.skrot.slice(0, 16), co: 'poloz', rodzaj: 'poswiadczenie/1', obszar, cechy }, { slad: 'drzwi-zaproszenie', drzwi: Z_DRZWI });
    } catch (e) {
      w = { ok: false, status: 500, blad: 'wejścia nie udało się zapisać: ' + String((e && e.message) || e).slice(0, 200) };
    }
    if (!w.ok) {
      await oddajZaproszenie(m, zap.skrot);
      return json({ ok: false, blad: w.blad || 'wejścia nie udało się zapisać', szczegoly: w }, w.status || 500);
    }
    const zeton = await zrobSesje(sekret, wlasciciel, { poswiadczenie: posSesji(cechy.skrot, 0) });
    return json({ ok: true, skutek: 'wpuszczone', wpuszczone: true, rzecz: w.rzecz, nazwa, imie: wlasciciel, sesja_wazna_dni: Math.round(SESJA_WAZNA_MS / 86400000) }, 200, { 'set-cookie': ciastkoNaglowek(zeton) });
  }

  // --- 3. wejście ----------------------------------------------------------------------------------------------
  if (krok === 'wejdz') {
    const wz = await wezWyzwanie('wejdz');
    if (wz.blad) return json({ ok: false, blad: wz.blad }, 400);
    const id = typeof c.poswiadczenie === 'string' ? c.poswiadczenie : '';
    // wejście z linku nie ma klucza do podpisu: dotknięciem go nie otworzy nikt (brzmi jak nieznane)
    const rz = id ? poswiadczeniaDrzwi(m).find((p) => p.cechy.poswiadczenie === id && p.cechy.rodzaj_wejscia !== 'link') : null;
    // Nie ma takiego poświadczenia, jest odłożone albo leży poza drzwiami: brzmi tak samo. Inaczej te drzwi mówiłyby
    // obcemu, czym właściciel kiedyś wchodził. Próba nieznanym poświadczeniem liczy się w kubełku adresu.
    const NIE_OTWIERA = 'to poświadczenie nie otwiera tych drzwi';
    if (!rz) {
      const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
      return json({ ok: false, blad: ponad ? ZA_DUZO : NIE_OTWIERA }, ponad ? 429 : 401);
    }
    const kubelekPos = 'pos:' + (rz.cechy.skrot || rz.id);
    if (ponadProg(m, kubelekPos)) return json({ ok: false, blad: ZA_DUZO }, 429);
    let clientDataJSON, authenticatorData, podpis;
    try {
      clientDataJSON = bajty(c.clientDataJSON, 4096);
      authenticatorData = bajty(c.authenticatorData, 8192);
      podpis = bajty(c.podpis, 512);
    } catch (e) { return json({ ok: false, blad: 'clientDataJSON, authenticatorData i podpis podaje się w base64url: ' + String(e.message || e) }, 400); }
    const w = await sprawdzWejscie({
      clientDataJSON, authenticatorData, podpis,
      kluczPubliczny: rz.cechy.klucz_publiczny, licznikZnany: Number(rz.cechy.licznik) || 0,
      wyzwanie: wz.w, origin, nazwaStrony,
    });
    if (!w.ok) return json({ ok: false, blad: w.blad }, 401);
    // Pieczęć dopiero po podpisie, który przeszedł: o tym, że urządzenie trzeba dodać jeszcze raz, dowiaduje się tylko
    // ten, kto trzyma jego klucz prywatny. Skrót identyfikatora też musi się zgadzać, bo na nim stoi sesja.
    if (!(await pieczecZgodna(sekret, rz.cechy)) || rz.cechy.skrot !== (await skrotPoswiadczenia(rz.cechy.poswiadczenie))) {
      return json({ ok: false, blad: 'tego urządzenia nie założyły te drzwi (albo założyły je przed 19 XI 2026, przed pieczęcią): wejdź kluczem i dodaj je jeszcze raz' }, 401);
    }
    const zu = await zuzyj(m, wz.los, wz.az);
    if (zu === null) return json({ ok: false, blad: PAMIEC_NIE_ODPOWIADA }, 503);
    if (!zu) return json({ ok: false, blad: JUZ_UZYTE }, 401);
    // Ślad wejścia zapisujemy, ale nie na każdym wejściu: zapis kosztuje wiersze, a licznik zerowy nic nie zmienia.
    // Po dojściu do dobowego limitu ŚLAD odpada, a wejście zostaje. To jest świadoma asymetria: bezpiecznik ma
    // zatrzymywać zmiany, nigdy zamykać właścicielowi drzwi do własnego Miejsca.
    if (w.licznik > (Number(rz.cechy.licznik) || 0) && !m.budzet.przekroczony()) {
      await m.srod.ruch(wlasciciel, { op: 'drzwi-licznik-' + rz.id.slice(0, 10) + '-' + w.licznik, co: 'poloz', rzecz: rz.id, wersja: rz.wersja, rodzaj: 'poswiadczenie/1', obszar: rz.obszar, cechy: { ...rz.cechy, licznik: w.licznik, uzyte: new Date(m.rdzen.teraz()).toISOString() } }, { slad: 'drzwi', drzwi: Z_DRZWI }).catch(() => null);
    }
    const zeton = await zrobSesje(sekret, wlasciciel, { poswiadczenie: posSesji(rz.cechy.skrot, Number(rz.cechy.pokolenie) || 0) });
    return json({ ok: true, skutek: 'wpuszczone', imie: wlasciciel, sesja_wazna_dni: Math.round(SESJA_WAZNA_MS / 86400000) }, 200, { 'set-cookie': ciastkoNaglowek(zeton) });
  }

  // --- 3b. spalenie zaproszenia ---------------------------------------------------------------------------------
  // Kto ma żeton, może go zużyć bez zakładania urządzenia: strona zaproszenia robi to, gdy właściciel jest już w środku,
  // bo inaczej żywy żeton zostaje w historii przeglądarki (a ta bywa synchronizowana). Nic poza tym nie otwiera.
  if (krok === 'spal') {
    const zap = await sprawdzZaproszenie(m, c.zaproszenie);
    if (!zap.ok) {
      const ponad = ponadProg(m, 'ip:' + (request.headers.get('x-ip') || '?'));
      return json({ ok: false, blad: ponad ? ZA_DUZO : zap.blad }, ponad ? 429 : zap.status);
    }
    const zz = await zuzyjZaproszenie(m, zap.skrot);
    if (zz === null) return json({ ok: false, blad: PAMIEC_NIE_ODPOWIADA }, 503);
    return json({ ok: true, skutek: zz ? 'spalone' : 'juz_uzyte' });
  }

  // --- 4. wyjście ----------------------------------------------------------------------------------------------
  // Wyjście z sesji drzwi podbija pokolenie poświadczenia, którym ją otwarto: żeton skopiowany wcześniej z tego
  // urządzenia przestaje działać od następnego żądania (do 19 XI wyjście czyściło tylko ciastko w tej przeglądarce,
  // a żeton działał do końca 30 dni: znalezisko 7). Kto wszedł kluczem, ten nie ma sesji drzwi do zamknięcia.
  if (krok === 'wyjdz') {
    const pos = jestWlascicielem ? czytajPosSesji(request.headers.get('x-sesja-pos')) : null;
    if (pos) {
      const rz = poswiadczeniaDrzwi(m).find((p) => p.cechy.skrot === pos.skrot);
      if (rz && (Number(rz.cechy.pokolenie) || 0) === pos.pokolenie) {
        const nast = pos.pokolenie + 1;
        const w = await m.srod.ruch(wlasciciel, { op: 'drzwi-wyjdz-' + rz.id.slice(0, 10) + '-' + nast, co: 'poloz', rzecz: rz.id, wersja: rz.wersja, rodzaj: 'poswiadczenie/1', obszar: rz.obszar, cechy: { ...rz.cechy, pokolenie: nast } }, { slad: 'drzwi', drzwi: Z_DRZWI }).catch(() => null);
        if (!w || !w.ok) return json({ ok: false, blad: 'nie udało się zamknąć sesji tego urządzenia; ciastko zostało, spróbuj jeszcze raz', szczegoly: w || null }, 503);
      }
    }
    return json({ ok: true, skutek: 'wyszedl' }, 200, { 'set-cookie': ciastkoKoniec() });
  }

  return json({ ok: false, blad: 'drzwi mają kroki: stan (GET), zacznij, zapisz, wejdz, link, spal, wyjdz' }, 404);
}
