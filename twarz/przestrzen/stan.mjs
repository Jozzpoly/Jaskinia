// Przestrzeń: układ widoku jako JEDEN dokument w rzeczy widoku, najpierw lokalnie, do domu rzadko, ze scalaniem
// trójstronnym (10 XII 2026, runda 2, budowniczy linii Fable). Status: próba (TYMCZASOWE.md).
// Umowa: twarz/przestrzen/PROJEKT.md (zmiana Fable z 10 XII: cały układ leży w widok/1, cechy `uklad` i `regula`).
// Sprawdzian: worker/przestrzen-stan.test.mjs.
//
// Dlaczego jeden dokument: pomiar rundy 1 (raport B-S-stan) dał ok. 28 wierszy bazy na każde położenie zapisane jako
// osobna rzecz miejsce/1 i ok. 18 na cały widok, niezależnie od liczby rzeczy. Jedna chwila ciszy = jeden zapis widoku.
//
// Czysta logika bez DOM, bez fetch i bez globalnego zegara (wzór: twarz/stan-w-domu.mjs). Klej podaje:
//   czytaj(sciezka)            -> Promise<{ status, odp, date? }>   GET /api/srodowisko/<sciezka>; rzuca przy błędzie sieci;
//                                 date = nagłówek `date` odpowiedzi (napis HTTP albo ms): z pierwszej takiej odpowiedzi liczymy
//                                 przesunięcie zegara karty wobec domu; brak nagłówka = przesunięcie 0 (wstecznie zgodne)
//   pisz(cialo, { keepalive }) -> Promise<{ status, odp, koszt? }>  POST /api/srodowisko/ruch; rzuca przy błędzie sieci;
//                                 koszt = nagłówek x-koszt (napis) albo { zapisane, czytane }
//   lokalny                    -> { czytaj(klucz) -> tekst|null, pisz(klucz, tekst) }   (localStorage)
//   teraz(), zaplanuj(fn, ms) -> uchwyt, odwolaj(uchwyt), powiedz(kod, szczegoly), nowyOp()
//   dawcy: { ZnaneAkty } z public/warsztat/doganianie.mjs (moduły Przestrzeni nie importują dawców ścieżką)
//
// Dokument: { uklad: { miejsca: { id: {x, y, w?, h?, z, kto?, kiedy?} }, grupy: [{id, nazwa?, ton?, czlonkowie, gniazda?}] },
//             regula: {…} | null }. x, y to ŚRODEK rzeczy w jednostkach świata.
// Zasady:
// - praca lokalna nigdy nie staje; do domu idzie po `cisza` bez zmian, nie częściej niż co `odstep`, i przy schowaniu karty;
// - jeden ruch `poloz widok/1` z wersją z odczytu (nigdy "dowolna"), `op` jako klucz ponowienia; jeden zapis w locie;
// - 409: doczytaj widok i scal trójstronnie (przodek = ostatnia treść wspólna z domem), najwyżej PONOWIEN_409 razy;
// - błąd sieci: ta sama treść z tym samym op; 401/403: czeka na wejście; 429: przerwa do północy UTC; 5xx: przerwa rosnąca;
//   propozycja: nie udaje zapisu i nie wraca, dopóki ręka nie zmieni układu; gość: nic do domu, nic w pamięci przeglądarki;
// - strażnik budżetu: wiersze zapisane dziś przez Przestrzeń (z x-koszt własnych zapisów); po `budzetDzienny` odstęp 5 min.

export const CISZA_MS = 10000;
export const ODSTEP_MS = 30000;
export const ODSTEP_OSZCZEDNY_MS = 5 * 60000;
export const BUDZET_DZIENNY = 3000;
export const GRANICA_SCHOWANIA_B = 60 * 1024;
export const PONOWIEN_409 = 2;
export const PRZERWA_MS = 15000;
export const PRZERWA_NAJWYZEJ_MS = 5 * 60000;
export const STOS_WERSJI = 50;

// Jednostką cofania po przeładowaniu jest ZAPIS do domu, nie ruch ręki: ruchy w jednej ciszy (`cisza`) i w odstępie (`odstep`)
// idą jednym zapisem, a zapis na każdy ruch zjadłby dobowy budżet zapisów całego konta. Wpis stosu: { przed, po, kiedy?, ruchow? }.
// `ruchow` (ile ruchów ręki weszło w ten zapis) i `kiedy` mają tylko wpisy zrobione od tej zmiany; stare wpisy z pamięci przeglądarki
// ich nie mają i czytają się jako „nieznana liczba”. Format lokalny zostaje `v: 2` (pole dodane, nic nie zmienia znaczenia starych).
const dwie = (n) => String(n).padStart(2, '0');
export function godzinaZapisu(kiedy) {
  const d = new Date(kiedy);
  return Number.isNaN(d.getTime()) ? null : `${dwie(d.getHours())}:${dwie(d.getMinutes())}`;
}
// Zdanie po `cofnijWersje()` (wynik z ok: true). `t` to tłumaczenie powłoki z podstawianiem {0}.
export function zdanieCofniecia(w, t = (x, ...a) => x.replace(/\{(\d+)\}/g, (_, i) => a[i])) {
  const n = Number.isInteger(w && w.ruchow) && w.ruchow > 0 ? w.ruchow : null;
  if (w && w.gosc) return n > 1 ? t('Cofnięte naraz ruchy: {0}. Stoi układ z domu.', n) : t('Cofnięty ruch. Stoi układ z domu.');
  if (w && w.lokalnie) return n === 1 ? t('Cofnięty ostatni ruch (jeszcze niezapisany w domu)') : n ? t('Cofnięte naraz ruchy: {0} (jeszcze niezapisane w domu)', n) : t('Cofnięto niezapisane ruchy');
  const g = godzinaZapisu(w && w.kiedy);
  if (n === 1 && g) return t('Cofnięty ostatni ruch (zapis układu z {0})', g);
  if (n && g) return t('Cofnięte naraz ruchy: {1} (zapis układu z {0})', g, n);
  return t('Cofnięty poprzedni zapis układu (mógł mieć więcej niż jeden ruch)');
}
export const LICZBY_DOMYSLNE = Object.freeze({ cisza: CISZA_MS, odstep: ODSTEP_MS, odstepOszczedny: ODSTEP_OSZCZEDNY_MS, budzetDzienny: BUDZET_DZIENNY, granicaSchowania: GRANICA_SCHOWANIA_B });
export const KLUCZ = (widok) => 'jaskinia:przestrzen:' + widok;
export const KLUCZ_BUDZETU = 'jaskinia:przestrzen:budzet';
// Reguła: te klucze scalają się po polach (drzewa per postura, wagi per id rzeczy), reszta całością.
const MAPY_REGULY = ['drzewa', 'wagi', 'kotwice', 'sklad', 'rodziny', 'nazwy', 'dodane', 'ukryte'];

const enc = typeof TextEncoder === 'function' ? new TextEncoder() : null;
export const bajtow = (x) => { const s = typeof x === 'string' ? x : JSON.stringify(x); return enc ? enc.encode(s).length : s.length; };
export const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export const rowne = (a, b) => JSON.stringify(kanon(a ?? null)) === JSON.stringify(kanon(b ?? null));
export function kanon(v) { if (Array.isArray(v)) return v.map(kanon); if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])); return v; }
export function losowyOp() {
  const r = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
  return ('prz-' + Date.now().toString(36) + '-' + r).slice(0, 60);
}
export function polnocUtc(ms) { const d = new Date(ms); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); }
export const dzienUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
export function zapisaneZKosztu(k) {
  if (k && typeof k === 'object') return Number(k.zapisane) || 0;
  const m = /wiersze-zapisane=(\d+)/.exec(String(k || ''));
  return m ? Number(m[1]) : 0;
}
// Wersja formatu układu, którą ten moduł zna (runda 3). Dokument bez `v` to wersja 1. Dokument z wyższą wersją zostaje
// nietknięty: karta przechodzi w tryb tylko do odczytu, zamiast go przepisać i zgubić pola, których nie zna. Droga migracji:
// następna wersja dopisuje tu funkcję `zWersji[n]` (dokument wersji n -> n+1) i podnosi WERSJA_UKLADU.
export const WERSJA_UKLADU = 1;
export const pustyDokument = () => ({ uklad: { v: WERSJA_UKLADU, miejsca: {}, grupy: [] }, regula: null });
// Wersja dokumentu to większa z wersji układu i reguły (obie cechy mają własne `v`): nowsza reguła też otwiera kartę tylko do odczytu.
const wersjaCechy = (x) => (x && typeof x === 'object' && !Array.isArray(x) && Number.isInteger(x.v) ? x.v : 1);
export const wersjaUkladu = (cechy) => Math.max(wersjaCechy(cechy && cechy.uklad), wersjaCechy(cechy && cechy.regula));
// Wszystkie klucze, których moduł nie zna (w układzie, we wpisie miejsca, w grupie, w regule), przechodzą bez zmian.
export function normalnyDokument(cechy) {
  const u = cechy && cechy.uklad && typeof cechy.uklad === 'object' && !Array.isArray(cechy.uklad) ? kopia(cechy.uklad) : {};
  return {
    uklad: { ...u, v: Number.isInteger(u.v) ? u.v : WERSJA_UKLADU, miejsca: u.miejsca && typeof u.miejsca === 'object' && !Array.isArray(u.miejsca) ? u.miejsca : {}, grupy: Array.isArray(u.grupy) ? u.grupy : [] },
    regula: cechy && cechy.regula !== undefined ? kopia(cechy.regula) : null,
  };
}

// --- scalanie trójstronne ------------------------------------------------------------------------------------------
// Jedna wartość: zmieniona tylko u nas -> nasza; tylko tam -> ich; po obu stronach -> `ktoraNowsza(n, i)` ('n' | 'i').
// `ustap(n, i)` dostaje naszą przegraną wartość i zwycięską ich (undefined = usunięta po tej stronie).
function scalWartosc(a, n, i, ktoraNowsza, ustap = null) {
  const nZm = !rowne(a, n), iZm = !rowne(a, i);
  if (!nZm) return i;
  if (!iZm) return n;
  if (rowne(n, i)) return n;
  if (ktoraNowsza(n, i) === 'i') { if (ustap) ustap(n, i); return i; }
  return n;
}
function scalMape(a = {}, n = {}, i = {}, ktoraNowsza, ustap = null) {
  const w = {};
  for (const id of new Set([...Object.keys(a || {}), ...Object.keys(n || {}), ...Object.keys(i || {})])) {
    const v = scalWartosc(a?.[id], n?.[id], i?.[id], ktoraNowsza, ustap && ((nn, ii) => ustap(id, nn, ii)));
    if (v !== undefined) w[id] = kopia(v);
  }
  return w;
}
export const pusteUstapione = () => ({ miejsca: [], grupy: [], drzewa: [], wagi: [], reszta: [] });
export const ileUstapionych = (u) => (u ? u.miejsca.length + u.grupy.length + u.drzewa.length + u.wagi.length + u.reszta.length : 0);
const poId = (lista) => Object.fromEntries((lista || []).filter((g) => g && g.id != null).map((g) => [String(g.id), g]));
// `kiedy`: { nasz, ich } chwile ISO ostatniej zmiany po obu stronach (nasza: ostatnia zmiana ręki w tej karcie; ich: zapis
// widoku w domu). Miejsca niosą własne `kiedy`; grupy i reguła sądzą się tymi dwiema chwilami.
// Scalanie z raportem: `ustapione` mówi, które NASZE zmiany przegrały (z obiema wartościami), żeby nic istotnego nie
// zginęło bez wiedzy właściciela; `przywrocMoje` w stanie nakłada je z powrotem jako zwykłą nową zmianę.
// Kształt: { miejsca: [{id, nasze, ich}], grupy: [{id, nasze, ich}], drzewa: [{postura, nasze, ich}], wagi: [{id, nasze, ich}],
//            reszta: [{gdzie: 'regula'|'uklad', klucz, id?, nasze, ich}] }; `nasze`/`ich` undefined = usunięte po tej stronie.
export function scalZRaportem(przodek, nasz, ich, kiedy = {}) {
  const A = przodek || pustyDokument(), N = nasz || pustyDokument(), I = ich || pustyDokument();
  const u = pusteUstapione();
  const calosc = () => (String(kiedy.ich || '') > String(kiedy.nasz || '') ? 'i' : 'n');
  const miejsca = scalMape(A.uklad.miejsca, N.uklad.miejsca, I.uklad.miejsca,
    (n, i) => (n === undefined || i === undefined ? calosc() : String(i.kiedy || '') > String(n.kiedy || '') ? 'i' : 'n'),
    (id, nasze, ich2) => u.miejsca.push({ id, nasze: kopia(nasze), ich: kopia(ich2) }));
  const gA = poId(A.uklad.grupy), gN = poId(N.uklad.grupy), gI = poId(I.uklad.grupy);
  const gS = scalMape(gA, gN, gI, calosc, (id, nasze, ich2) => u.grupy.push({ id, nasze: kopia(nasze), ich: kopia(ich2) }));
  const kolejnosc = [...(N.uklad.grupy || []).map((g) => String(g.id)), ...(I.uklad.grupy || []).map((g) => String(g.id))];
  const grupy = [...new Set(kolejnosc)].filter((id) => gS[id]).map((id) => gS[id]);
  // pozostałe klucze układu (v i nieznane) scalają się całością i nie giną
  const uklad = {};
  for (const k of new Set([...Object.keys(A.uklad), ...Object.keys(N.uklad), ...Object.keys(I.uklad)])) {
    if (k === 'miejsca' || k === 'grupy') continue;
    const v = scalWartosc(A.uklad[k], N.uklad[k], I.uklad[k], calosc, (nasze, ich2) => u.reszta.push({ gdzie: 'uklad', klucz: k, nasze: kopia(nasze), ich: kopia(ich2) }));
    if (v !== undefined) uklad[k] = kopia(v);
  }
  let regula;
  const rA = A.regula, rN = N.regula, rI = I.regula;
  const obiekt = (r) => r && typeof r === 'object' && !Array.isArray(r);
  if (!obiekt(rN) || !obiekt(rI) || (rA != null && !obiekt(rA))) regula = scalWartosc(rA, rN, rI, calosc, (nasze, ich2) => u.reszta.push({ gdzie: 'regula', klucz: '*', nasze: kopia(nasze), ich: kopia(ich2) })) ?? null;
  else {
    const a = obiekt(rA) ? rA : {};
    regula = {};
    for (const k of new Set([...Object.keys(a), ...Object.keys(rN), ...Object.keys(rI)])) {
      const mapa = MAPY_REGULY.includes(k) && [a[k], rN[k], rI[k]].every((x) => x === undefined || obiekt(x));
      const ustap = mapa
        ? (id, nasze, ich2) => (k === 'drzewa' ? u.drzewa.push({ postura: id, nasze: kopia(nasze), ich: kopia(ich2) })
          : k === 'wagi' ? u.wagi.push({ id, nasze: kopia(nasze), ich: kopia(ich2) })
            : u.reszta.push({ gdzie: 'regula', klucz: k, id, nasze: kopia(nasze), ich: kopia(ich2) }))
        : (nasze, ich2) => u.reszta.push({ gdzie: 'regula', klucz: k, nasze: kopia(nasze), ich: kopia(ich2) });
      const v = mapa ? scalMape(a[k] || {}, rN[k] || {}, rI[k] || {}, calosc, ustap) : scalWartosc(a[k], rN[k], rI[k], calosc, ustap);
      if (v !== undefined) regula[k] = kopia(v);
    }
  }
  return { dokument: { uklad: { ...uklad, miejsca, grupy }, regula }, ustapione: u };
}
export function scal(przodek, nasz, ich, kiedy = {}) { return scalZRaportem(przodek, nasz, ich, kiedy).dokument; }

// Nałożenie naszych przegranych wartości na dokument (przywrocMoje). Miejsca dostają nowe `kiedy`, bo to nowa zmiana ręki.
export function nalozUstapione(dok, u, { kiedy }) {
  let ile = 0;
  const ustaw = (o, k, v) => { if (v === undefined) delete o[k]; else o[k] = kopia(v); ile++; };
  for (const x of u.miejsca || []) ustaw(dok.uklad.miejsca, x.id, x.nasze === undefined ? undefined : { ...x.nasze, kiedy });
  for (const x of u.grupy || []) {
    const i = dok.uklad.grupy.findIndex((g) => String(g.id) === String(x.id));
    if (x.nasze === undefined) { if (i >= 0) dok.uklad.grupy.splice(i, 1); } else if (i >= 0) dok.uklad.grupy[i] = kopia(x.nasze); else dok.uklad.grupy.push(kopia(x.nasze));
    ile++;
  }
  const r = () => { if (!dok.regula || typeof dok.regula !== 'object') dok.regula = {}; return dok.regula; };
  const mapa = (k) => { const R = r(); if (!R[k] || typeof R[k] !== 'object') R[k] = {}; return R[k]; };
  for (const x of u.drzewa || []) ustaw(mapa('drzewa'), x.postura, x.nasze);
  for (const x of u.wagi || []) ustaw(mapa('wagi'), x.id, x.nasze);
  for (const x of u.reszta || []) {
    if (x.gdzie === 'uklad') ustaw(dok.uklad, x.klucz, x.nasze);
    else if (x.klucz === '*') { dok.regula = kopia(x.nasze) ?? null; ile++; }
    else if (x.id !== undefined) ustaw(mapa(x.klucz), x.id, x.nasze);
    else ustaw(r(), x.klucz, x.nasze);
  }
  return ile;
}
// Jedno zdanie do paska; `t` to słownik twarzy (bez niego po polsku).
export function zdanieUstapionych(u, t = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i])) {
  const n = ileUstapionych(u);
  if (!n) return null;
  const cz = [], reszta = u.wagi.length + u.reszta.length;
  if (u.miejsca.length) cz.push(u.miejsca.length === 1 ? t('1 rzecz przesunięta później na drugim urządzeniu') : t('rzeczy przesunięte później na drugim urządzeniu: {0}', u.miejsca.length));
  if (u.grupy.length) cz.push(u.grupy.length === 1 ? t('1 grupa zmieniona gdzie indziej') : t('grupy zmienione gdzie indziej: {0}', u.grupy.length));
  if (u.drzewa.length) cz.push(t('podział {0} zmieniony gdzie indziej', u.drzewa.map((d) => t(d.postura)).join(t(' i '))));
  if (reszta) cz.push(reszta === 1 ? t('1 poprawka reguły z drugiej strony') : t('poprawki reguły z drugiej strony: {0}', reszta));
  return cz.join(', ') + t(': przyjąłem tamte; Twoje wersje można przywrócić');
}

// Zmiany ręki w języku modelu (model.zAktuReki, raport B-M): {co:'poloz', rodzaj:'miejsce/1', rzecz, cechy:{x, y, szer?, wys?,
// zrodlo?}}, {co:'poloz', rodzaj:'grupa/1', znak, cechy:{nazwa?, ton?, czlonkowie, gniazda?}}, {co:'odloz', rodzaj:'grupa/1', znak}.
// Przyjmuje też postać płaską ({rodzaj:'miejsce/1', rzecz, x, y, szer?, wys?}) i {co:'odloz', rodzaj:'miejsce/1', rzecz}
// (rzecz wraca pod regułę). Oddaje liczbę naniesionych zmian.
export function nanies(dok, zmiany, { kto = null, kiedy }) {
  let ile = 0;
  for (const z of zmiany || []) {
    if (!z || typeof z !== 'object') continue;
    const c = z.cechy && typeof z.cechy === 'object' ? z.cechy : z;
    if (z.rodzaj === 'miejsce/1') {
      const id = z.rzecz ?? c.rzecz;
      if (typeof id !== 'string' || !id) continue;
      if (z.co === 'odloz') { if (dok.uklad.miejsca[id]) { delete dok.uklad.miejsca[id]; ile++; } continue; }
      if (![c.x, c.y].every(Number.isFinite)) continue;
      // wpis zaczyna się od dotychczasowego: klucze, których moduł nie zna, zostają
      const w = { ...(kopia(dok.uklad.miejsca[id]) || {}), x: c.x, y: c.y };
      delete w.w; delete w.h;
      if (Number.isFinite(c.szer ?? c.w)) w.w = c.szer ?? c.w;
      if (Number.isFinite(c.wys ?? c.h)) w.h = c.wys ?? c.h;
      w.z = ['reka', 'regula', 'agent'].includes(c.zrodlo ?? c.z) ? (c.zrodlo ?? c.z) : 'reka';
      if (kto) w.kto = kto;
      w.kiedy = kiedy;
      dok.uklad.miejsca[id] = w;
      ile++;
    } else if (z.rodzaj === 'grupa/1') {
      const id = z.znak ?? c.znak ?? z.id;
      if (id == null) continue;
      const i = dok.uklad.grupy.findIndex((g) => String(g.id) === String(id));
      if (z.co === 'odloz' || z.odloz === true) { if (i >= 0) { dok.uklad.grupy.splice(i, 1); ile++; } continue; }
      if (!Array.isArray(c.czlonkowie)) continue;
      const byla = i >= 0 ? kopia(dok.uklad.grupy[i]) : {};
      for (const k of ['nazwa', 'ton', 'gniazda']) delete byla[k];
      // klucze grupy, których moduł nie zna, niesione w cechach (np. z migawki cofania), przechodzą; znane liczą się jak dotąd
      const obce = z.cechy && typeof z.cechy === 'object' ? Object.fromEntries(Object.entries(z.cechy).filter(([k]) => !['id', 'znak', 'nazwa', 'ton', 'czlonkowie', 'gniazda', 'widok'].includes(k))) : {};
      const g = { ...byla, ...kopia(obce), id: String(id), ...(c.nazwa ? { nazwa: c.nazwa } : {}), ...(c.ton ? { ton: c.ton } : {}), czlonkowie: [...c.czlonkowie], ...(Array.isArray(c.gniazda) && c.gniazda.length ? { gniazda: kopia(c.gniazda) } : {}) };
      if (i >= 0) dok.uklad.grupy[i] = g; else dok.uklad.grupy.push(g);
      ile++;
    }
  }
  return ile;
}

export function stanPrzestrzeni(o) {
  const { widok, czytaj, pisz, lokalny = null, teraz = () => Date.now(), zaplanuj = (f, ms) => setTimeout(f, ms), odwolaj = (u) => clearTimeout(u),
    powiedz = () => {}, nowyOp = losowyOp, wlasciciel = false, ja = null, dawcy = {}, probyOdczytu = [], pytajDalej = false } = o;
  // Liczby granic jako dane: jedno miejsce (`liczby`), z którego klej je poda (np. z pokręteł); pojedyncze parametry z rundy 2
  // dalej działają; stan() je oddaje, żeby pasek i okno ustawień mogły je pokazać.
  const liczby = Object.freeze({ ...LICZBY_DOMYSLNE, ...Object.fromEntries(Object.keys(LICZBY_DOMYSLNE).filter((k) => Number.isFinite(o[k])).map((k) => [k, o[k]])),
    ...Object.fromEntries(Object.entries(o.liczby || {}).filter(([k, v]) => k in LICZBY_DOMYSLNE && Number.isFinite(v))) });
  const { cisza, odstep, odstepOszczedny, budzetDzienny, granicaSchowania } = liczby;
  if (typeof widok !== 'string' || !widok) throw new Error('stanPrzestrzeni: widok (identyfikator rzeczy widok/1) jest wymagany');
  if (typeof czytaj !== 'function') throw new Error('stanPrzestrzeni: czytaj jest wymagane');
  if (wlasciciel && typeof pisz !== 'function') throw new Error('stanPrzestrzeni: właściciel potrzebuje pisz');
  if (typeof dawcy.ZnaneAkty !== 'function') throw new Error('stanPrzestrzeni: dawcy.ZnaneAkty (public/warsztat/doganianie.mjs) jest wymagany');
  const klucz = KLUCZ(widok) + (wlasciciel ? '' : ':gosc'); // gość ma własne miejsce w pamięci przeglądarki: kto potem wejdzie jako właściciel, zastaje układ z domu
  const s = {
    dom: null,               // { wersja, cechy, zmieniono } rzecz widoku z ostatniego odczytu albo własnego zapisu
    przodek: null,           // ostatnia treść wspólna z domem (dokument)
    nasz: pustyDokument(),   // dokument tej karty
    lokalnieKiedy: null,     // chwila ostatniej zmiany ręki w tej karcie (do sporów w grupach i regule)
    znane: new dawcy.ZnaneAkty(0),
    wersje: [],              // stos własnych zapisów { przed, po, kiedy?, ruchow? } (cofanie po przeładowaniu; jednostka = zapis)
    ruchy: 0,                // ruchy ręki od ostatniego udanego zapisu (do licznika `ruchow` we wpisie stosu)
    wlasna: null,            // wersja widoku, którą zrobiła ostatnia własna czynność (zapis albo cofnięcie)
    czeka: null,             // { tresc, op }: treść, która nie doszła przez błąd sieci, i jej op
    ustapione: pusteUstapione(), // nasze zmiany, które przy scaleniu przegrały (czekają na przywrocMoje albo zapomnij)
    nowszy: null,            // wersja formatu układu w domu wyższa niż znana: tylko odczyt
    odrzucona: null,         // treść, którą dom zamienił w propozycję albo odrzucił: nie wraca, dopóki ręka jej nie zmieni
    tryb: wlasciciel ? 'dom' : 'gosc', powod: null, zapisano: null,
    timer: null, wLocie: null, ponow: false, przerwaDo: 0, porazek: 0, ostatniaWysylka: -Infinity, zmienionoMs: -Infinity,
    licznik: { zapisow: 0, odczytow: 0, kolizji: 0, odmow: 0, bledowSieci: 0, propozycji: 0 },
    sluchacze: new Set(),
  };
  // Zegar karty poprawiony o przesunięcie względem domu (z nagłówka `date` pierwszej odpowiedzi): „nowsze wygrywa” nie zależy
  // od tego, ile spóźnia się albo śpieszy zegar urządzenia. Brak nagłówka = przesunięcie 0.
  const PROG_ZEGARA_MS = 5000;
  let przesuniecie = 0, przesuniecieZnane = false;
  const iso = () => new Date(teraz() + przesuniecie).toISOString();
  const niewyslane = () => !rowne(s.nasz, s.przodek || pustyDokument()); // bez przodka: czego nie było w pustym dokumencie, z którego ta karta wyszła
  const tresc = (d) => JSON.stringify(kanon(d));

  // --- pamięć lokalna ------------------------------------------------------------------------------------------------
  // Dwie karty tego samego urządzenia dzielą klucz: przed zapisem scalamy z tym, co tam leży (to samo `scalZRaportem`, przodek =
  // nasz), żeby niewysłana zmiana drugiej karty nie znikała, gdy ta zginie bez `pagehide`. Przy zgodności zapis bez zmian.
  // Obcą zmianą jest tylko to, czego nie zapisała ta karta (ostatnio zapisany albo wczytany dokument): własne cofnięcie nie wraca.
  let ostatniZapis = null;
  function zLokalnymi() {
    const inny = czytajLokalnie();
    if (!inny || !inny.nasz || !s.przodek || rowne(inny.nasz, s.nasz) || (ostatniZapis !== null && tresc(normalnyDokument(inny.nasz)) === ostatniZapis)) return s.nasz;
    try { return scalZRaportem(s.przodek, s.nasz, normalnyDokument(inny.nasz), { nasz: s.lokalnieKiedy, ich: inny.kiedy }).dokument; } catch { return s.nasz; }
  }
  function zapiszLokalnie() {
    if (!lokalny) return;
    if (!wlasciciel && !niewyslane()) { try { if (lokalny.czytaj(klucz)) lokalny.pisz(klucz, ''); } catch { /* jak niżej */ } return; } // gość, który tylko patrzy, niczego nie zostawia
    try {
      const nasz = zLokalnymi();
      ostatniZapis = tresc(nasz);
      lokalny.pisz(klucz, JSON.stringify({ v: 2, nasz, przodek: s.przodek, wersja: s.dom ? s.dom.wersja : null, kiedy: s.lokalnieKiedy,
        wersje: s.wersje, ruchy: s.ruchy, wlasna: s.wlasna, akt: s.znane.dane, czeka: s.czeka, odrzucona: s.odrzucona, ustapione: s.ustapione }));
    } catch { /* bez pamięci przeglądarki dokument żyje do zamknięcia karty */ }
  }
  function czytajLokalnie() {
    if (!lokalny) return null;
    try { const z = JSON.parse(lokalny.czytaj(klucz) || 'null'); return z && z.v === 2 ? z : null; } catch { return null; }
  }
  function budzet() {
    const dzien = dzienUtc(teraz());
    let b = null;
    try { b = lokalny ? JSON.parse(lokalny.czytaj(KLUCZ_BUDZETU) || 'null') : null; } catch { b = null; }
    if (!b || b.dzien !== dzien) b = { dzien, zapisane: 0 };
    s._budzet = b;
    return b;
  }
  function doliczKoszt(k) {
    const n = zapisaneZKosztu(k);
    if (!n) return;
    const b = budzet();
    b.zapisane += n;
    s._budzet = b;
    try { if (lokalny) lokalny.pisz(KLUCZ_BUDZETU, JSON.stringify(b)); } catch { /* licznik to wygoda */ }
  }
  const oszczednie = () => budzet().zapisane >= budzetDzienny;
  function zmiana() { for (const f of s.sluchacze) { try { f(stan()); } catch { /* słuchacz nie zatrzymuje stanu */ } } }

  // --- odczyt --------------------------------------------------------------------------------------------------------
  async function czytajJson(sciezka) {
    s.licznik.odczytow++;
    const w = await czytaj(sciezka);
    if (!przesuniecieZnane && w && w.date != null) {
      const ms = typeof w.date === 'number' ? w.date : Date.parse(String(w.date));
      // nagłówek `date` ma dokładność sekundy, a odpowiedź szła przez sieć: różnicę poniżej PROG_ZEGARA_MS traktujemy jako
      // dobry zegar (poprawka dołożyłaby do sekundy błędu tam, gdzie go nie było); poprawiamy tylko zegar wyraźnie rozjechany
      if (Number.isFinite(ms)) { const d = ms - teraz(); przesuniecie = Math.abs(d) > PROG_ZEGARA_MS ? d : 0; przesuniecieZnane = true; }
    }
    return { status: (w && w.status) || 0, odp: (w && w.odp) || {} };
  }
  // Rzecz widoku: trasa rzecz?id= (pomiar rundy 2 w raporcie B-S-stan wybiera ją dla startu i dla 409).
  async function czytajWidok() {
    const r = await czytajJson(`rzecz?id=${encodeURIComponent(widok)}&historia=1`);
    if (r.status !== 200 || !r.odp.rzecz) throw Object.assign(new Error('widok nie przyszedł'), { status: r.status });
    const x = r.odp.rzecz;
    return { wersja: x.wersja, cechy: x.cechy || {}, zmieniono: x.zmieniono || null };
  }
  // Treść z domu wchodzi do tej karty: bez własnych zmian po prostu ją bierzemy, z własnymi scalamy trójstronnie.
  // Ruchy zrobione, zanim dom pierwszy raz odpowiedział, wyrosły z pustego dokumentu, więc on jest ich przodkiem. Do 25 XII ginęły w chwili, gdy dom się odezwał, a po nich szła do domu stara treść (druga linia).
  // Sąsiadów taki ruch rozsunął na obrazie, który nie był jego układem, więc wchodzi tylko to, co niosła ręka. zastap: treść domu ma stanąć zamiast naszej (cofnięcie wersji)
  const tylkoReka = (dok) => { const d = kopia(dok), m = d.uklad.miejsca; for (const id of Object.keys(m)) if ((m[id].z || m[id].zrodlo || 'reka') !== 'reka') delete m[id]; return d; };
  function przyjmijZDomu(d, { zastap = false } = {}) {
    const v = wersjaUkladu(d.cechy);
    if (v > WERSJA_UKLADU) {
      // dokument nowszej wersji: niczego w nim nie przepisujemy; karta pokazuje, co umie, i nie zapisuje
      s.nowszy = v; s.tryb = 'tylko-odczyt'; s.powod = 'nowsza-wersja';
      s.dom = d; s.przodek = normalnyDokument(d.cechy); s.nasz = kopia(s.przodek);
      powiedz('nowsza-wersja', { v, znam: WERSJA_UKLADU });
      return;
    }
    if (s.nowszy) { s.nowszy = null; if (s.tryb === 'tylko-odczyt') { s.tryb = wlasciciel ? 'dom' : 'gosc'; s.powod = null; } }
    const ich = normalnyDokument(d.cechy);
    // W domu stoi co do litery to, co ta karta miała jeszcze za niewysłane: to nasz zapis z chwili zejścia ze strony (schowaj), a odpowiedź na niego zginęła razem z tamtą
    // stroną. Bez tego wpisu kafel przestawiony tuż przed odświeżeniem nie miał drogi powrotnej: „Nie ma wcześniejszego zapisu układu” (24 XII).
    if (wlasciciel && s.przodek && s.dom && Number.isInteger(s.dom.wersja) && d.wersja !== s.dom.wersja && niewyslane() && rowne(ich, normalnyDokument(s.nasz))) {
      s.wersje = [...s.wersje, { przed: s.dom.wersja, po: d.wersja, kiedy: s.lokalnieKiedy || iso(), ...(s.ruchy > 0 ? { ruchow: s.ruchy } : {}) }].slice(-STOS_WERSJI);
      s.wlasna = d.wersja; s.ruchy = 0;
    }
    const bezPrzodka = !s.przodek && !zastap && niewyslane();
    if (!bezPrzodka && (!s.przodek || !niewyslane())) s.nasz = kopia(ich);
    else {
      const w = scalZRaportem(s.przodek || pustyDokument(), bezPrzodka ? tylkoReka(s.nasz) : s.nasz, ich, { nasz: s.lokalnieKiedy, ich: d.zmieniono });
      s.nasz = w.dokument;
      if (wlasciciel && ileUstapionych(w.ustapione)) { dolozUstapione(w.ustapione); powiedz('ustapione', kopia(s.ustapione)); }
    }
    s.przodek = ich;
    s.dom = d;
    if (s.odrzucona && rowne(JSON.parse(s.odrzucona), s.nasz)) { /* dalej odrzucona */ } else s.odrzucona = null;
    if (czekaNaDom) { czekaNaDom = false; if (timerOdczytu) { odwolaj(timerOdczytu); timerOdczytu = null; } ponowienOdczytu = 0; if (s.powod === 'odczyt') s.powod = null; zmiana(); } // pierwszy raz od wejścia, któremu dom nie odpowiedział: obraz staje z tego, co przyszło, zanim cokolwiek wyjdzie
  }

  // Widok dla modelu: miejsca w nazwach miejsce/1 (szer, wys, zrodlo), bo tak czyta je model (rozmiarRzeczy, zAktuReki).
  // Nowe ustąpienia zastępują dawne o tym samym kluczu. Lista żyje, dopóki klej nie wywoła przywrocMoje albo zapomnijUstapione
  // (także po przeładowaniu: leży w pamięci lokalnej).
  function dolozUstapione(u) {
    const k = { miejsca: (x) => x.id, grupy: (x) => x.id, drzewa: (x) => x.postura, wagi: (x) => x.id, reszta: (x) => x.gdzie + '|' + x.klucz + '|' + (x.id ?? '') };
    for (const t of Object.keys(k)) {
      const m = new Map(s.ustapione[t].map((x) => [k[t](x), x]));
      for (const x of u[t]) m.set(k[t](x), x); // ta sama rzecz przegrana znowu: liczy się ostatnia nasza i ostatnia ich
      s.ustapione[t] = [...m.values()];
    }
  }
  function przywrocMoje(u = s.ustapione) {
    if (s.tryb === 'tylko-odczyt') return 0;
    const ile = nalozUstapione(s.nasz, u, { kiedy: iso() });
    zapomnijUstapione(u, { cicho: true });
    if (ile) poZmianie(); else zmiana();
    return ile;
  }
  function zapomnijUstapione(u = s.ustapione, { cicho = false } = {}) {
    if (u === s.ustapione) s.ustapione = pusteUstapione();
    else for (const t of Object.keys(s.ustapione)) s.ustapione[t] = s.ustapione[t].filter((x) => !u[t].includes(x) && !u[t].some((y) => rowne(y, x)));
    zapiszLokalnie();
    if (!cicho) zmiana();
  }
  function miejsca() {
    const m = new Map();
    const dom = s.przodek ? s.przodek.uklad.miejsca : {};
    for (const [id, w] of Object.entries(s.nasz.uklad.miejsca)) {
      m.set(id, { x: w.x, y: w.y, ...(w.w != null ? { szer: w.w } : {}), ...(w.h != null ? { wys: w.h } : {}), zrodlo: w.z || 'reka',
        ...(w.kto ? { kto: w.kto } : {}), ...(w.kiedy ? { kiedy: w.kiedy } : {}), ...(!rowne(dom[id], w) ? { niewyslane: true } : {}), ...(s.dom ? { wersja: s.dom.wersja } : {}) });
    }
    return m;
  }
  const grupy = () => new Map(s.nasz.uklad.grupy.map((g) => [String(g.id), { znak: String(g.id), ...kopia(g) }]));
  const obraz = () => ({ miejsca: miejsca(), grupy: grupy(), regula: kopia(s.nasz.regula), uklad: kopia(s.nasz.uklad), wersja: s.dom ? s.dom.wersja : null, akt: s.znane.dane });

  async function start() {
    const z = czytajLokalnie();
    if (z) {
      s.wersje = Array.isArray(z.wersje) ? z.wersje.slice(-STOS_WERSJI) : [];
      s.ruchy = Number.isInteger(z.ruchy) && z.ruchy > 0 ? z.ruchy : 0;
      s.wlasna = z.wlasna ?? null; s.czeka = z.czeka || null; s.odrzucona = z.odrzucona || null; s.lokalnieKiedy = z.kiedy || null;
      if (z.ustapione && typeof z.ustapione === 'object') s.ustapione = { ...pusteUstapione(), ...z.ustapione };
      if (z.przodek && z.nasz) { s.przodek = z.przodek; s.nasz = z.nasz; ostatniZapis = tresc(z.nasz); s.dom = { wersja: z.wersja, cechy: {}, zmieniono: null }; }
    }
    let blad = null;
    for (const ms of [0, ...probyOdczytu]) { // jedno zgubione pytanie to jeszcze nie „dom nie odpowiada”
      if (ms) await new Promise((ok) => zaplanuj(ok, ms));
      try {
        const akt = await aktDomu();
        const d = await czytajWidok();
        przyjmijZDomu(d);
        if (Number.isInteger(akt)) s.znane.przeczytane(akt, { calosc: true });
        blad = null; break;
      } catch (e) { blad = e; if (e && e.status && e.status < 500 && e.status !== 429) break; }
    }
    if (blad) {
      // dom nie odpowiedział: karta rysuje to, co ma (pamięć lokalna), a zapis spróbuje później
      s.powod = 'odczyt'; powiedz('odczyt', blad);
      if (!s.przodek) s.dom = null;
      czekaNaDom = true; zaplanujOdczyt();
    }
    zapiszLokalnie();
    if (wlasciciel && niewyslane()) zaplanujWysylke();
    zmiana();
    return obraz();
  }
  // Start, który nie doczekał się domu, pyta dalej, coraz rzadziej, i staje taki, jaki leży w domu, bez przeładowania strony (rysuje go ten, kto słucha naZmiane)
  const zDomu = () => !!(s.dom && s.dom.cechy && Object.keys(s.dom.cechy).length);
  let timerOdczytu = null, ponowienOdczytu = 0, czekaNaDom = false;
  function zaplanujOdczyt() {
    if (!pytajDalej || timerOdczytu) return;
    timerOdczytu = zaplanuj(async () => { timerOdczytu = null; if (czekaNaDom && !await doczytaj()) zaplanujOdczyt(); }, Math.min(300000, 5000 * 2 ** ponowienOdczytu++));
  }
  async function doczytaj() {
    if (zDomu()) return true;
    try { przyjmijZDomu(await czytajWidok()); } catch { return false; }
    zapiszLokalnie(); if (wlasciciel && niewyslane()) zaplanujWysylke(); zmiana(); return true;
  }
  async function aktDomu() { const r = await czytajJson('puls'); return r.status === 200 ? r.odp.akt : null; }

  // --- zmiany ręki ---------------------------------------------------------------------------------------------------
  function aktReki(zmiany) {
    const lista = Array.isArray(zmiany) ? zmiany : (zmiany && Array.isArray(zmiany.zmiany) ? zmiany.zmiany : []);
    const ile = nanies(s.nasz, lista, { kto: ja, kiedy: iso() });
    if (!ile) return 0;
    s.ruchy++;
    poZmianie();
    return ile;
  }
  function regula(nowa) {
    if (rowne(s.nasz.regula, nowa)) return false;
    s.nasz.regula = kopia(nowa) ?? null;
    s.ruchy++;
    poZmianie();
    return true;
  }
  function poZmianie() {
    s.lokalnieKiedy = iso();
    s.zmienionoMs = teraz();
    zapiszLokalnie();
    zaplanujWysylke();
    zmiana();
  }
  function zaplanujWysylke() {
    if (!wlasciciel || s.tryb === 'czeka-na-wejscie' || s.tryb === 'tylko-odczyt') return;
    if (s.timer) odwolaj(s.timer);
    const t = teraz();
    const gap = oszczednie() ? Math.max(odstep, odstepOszczedny) : odstep;
    const kiedy = Math.max(s.zmienionoMs + cisza, s.ostatniaWysylka + gap, s.przerwaDo, t);
    s.timer = zaplanuj(() => { s.timer = null; return wyslij(); }, Math.max(0, kiedy - t));
  }

  // --- wysyłka -------------------------------------------------------------------------------------------------------
  function przerwij(dlaczego, szczegoly, doKiedy = null) {
    s.porazek++;
    s.przerwaDo = doKiedy ?? teraz() + Math.min(PRZERWA_NAJWYZEJ_MS, PRZERWA_MS * 2 ** (s.porazek - 1));
    s.tryb = 'przerwa'; s.powod = dlaczego;
    powiedz(dlaczego, szczegoly);
    zaplanujWysylke(); // jedna próba po przerwie; każda porażka ją wydłuża
  }
  function cialo() {
    const t = tresc(s.nasz);
    const op = s.czeka && s.czeka.tresc === t ? s.czeka.op : nowyOp();
    s.czeka = { tresc: t, op };
    const cechy = { ...(s.dom ? s.dom.cechy : {}), uklad: kopia(s.nasz.uklad) };
    if (s.nasz.regula != null) cechy.regula = kopia(s.nasz.regula); else delete cechy.regula;
    return { t, c: { op, co: 'poloz', rodzaj: 'widok/1', rzecz: widok, wersja: s.dom.wersja, cechy } };
  }
  function wyslij() {
    if (!wlasciciel) return Promise.resolve('gosc');
    if (s.wLocie) { s.ponow = true; return s.wLocie; }
    s.wLocie = runda({ keepalive: false }).finally(() => {
      s.wLocie = null;
      if (s.ponow) { s.ponow = false; if (niewyslane()) zaplanujWysylke(); }
    });
    return s.wLocie;
  }
  async function runda({ keepalive }) {
    if (s.tryb === 'czeka-na-wejscie') return 'czeka-na-wejscie';
    if (s.tryb === 'tylko-odczyt') return 'tylko-odczyt';
    if (teraz() < s.przerwaDo) return 'przerwa';
    if (s.tryb === 'przerwa') { s.tryb = 'dom'; s.powod = null; }
    if (!niewyslane()) return 'bez-zmian';
    if (s.odrzucona && s.odrzucona === tresc(s.nasz)) return 'odrzucona';
    if (!s.dom || !Number.isInteger(s.dom.wersja) || !s.dom.cechy || !Object.keys(s.dom.cechy).length) {
      try { przyjmijZDomu(await czytajWidok()); } catch (e) { s.licznik.bledowSieci++; przerwij('siec', e); return 'blad-sieci'; }
      if (!niewyslane()) { zapiszLokalnie(); zmiana(); return 'bez-zmian'; }
    }
    for (let kolizji = 0; ; ) {
      const { t, c } = cialo();
      const ruchyWLocie = s.ruchy;
      s.ostatniaWysylka = teraz();
      let w;
      try { s.licznik.zapisow++; w = await pisz(c, { keepalive }); }
      catch (e) { s.licznik.bledowSieci++; przerwij('siec', e); zapiszLokalnie(); zmiana(); return 'blad-sieci'; }
      doliczKoszt(w && w.koszt);
      const status = (w && w.status) || 0, odp = (w && w.odp) || {};
      if (status >= 200 && status < 300 && odp.ok !== false) {
        s.czeka = null;
        if (odp.skutek === 'propozycja') {
          s.licznik.propozycji++;
          s.odrzucona = t; s.tryb = 'odmowa'; s.powod = 'propozycja';
          powiedz('propozycja', odp); zapiszLokalnie(); zmiana();
          return 'propozycja';
        }
        const przed = s.dom.wersja;
        if (Number.isInteger(odp.wersja) && odp.powtorzone !== true) s.znane.wlasny(odp.wersja - 1, odp.wersja);
        s.przodek = JSON.parse(t);
        s.dom = { wersja: odp.wersja, cechy: c.cechy, zmieniono: iso() };
        if (odp.powtorzone !== true || !s.wersje.length || s.wersje[s.wersje.length - 1].po !== odp.wersja) s.wersje.push({ przed, po: odp.wersja, kiedy: iso(), ...(ruchyWLocie > 0 ? { ruchow: ruchyWLocie } : {}) });
        s.ruchy = Math.max(0, s.ruchy - ruchyWLocie);
        s.wersje = s.wersje.slice(-STOS_WERSJI);
        s.wlasna = odp.wersja;
        s.zapisano = iso(); s.porazek = 0; s.przerwaDo = 0; s.odrzucona = null;
        if (s.tryb !== 'czeka-na-wejscie') { s.tryb = 'dom'; s.powod = oszczednie() ? 'budzet' : null; }
        zapiszLokalnie(); zmiana();
        return 'zapisane';
      }
      if (status === 409) {
        s.licznik.kolizji++;
        s.czeka = null;
        if (kolizji >= PONOWIEN_409) { s.powod = 'kolizja'; powiedz('kolizja', odp); zapiszLokalnie(); zmiana(); return 'kolizja'; }
        kolizji++;
        try { przyjmijZDomu(await czytajWidok()); } catch (e) { s.licznik.bledowSieci++; przerwij('siec', e); return 'blad-sieci'; }
        if (!niewyslane()) { zapiszLokalnie(); zmiana(); return 'zapisane'; } // po scaleniu nie ma już czego wysyłać
        continue;
      }
      s.licznik.odmow++;
      s.czeka = null;
      if (status === 401 || status === 403) { s.tryb = 'czeka-na-wejscie'; s.powod = 'wejdz'; powiedz('wejdz', { status, odp }); zmiana(); return 'czeka-na-wejscie'; }
      if (status === 429) { przerwij('limit-doby', { status, odp }, polnocUtc(teraz())); zmiana(); return 'przerwa'; }
      if (status >= 500 || status === 0) { przerwij('blad-domu', { status, odp }); zmiana(); return 'przerwa'; }
      s.odrzucona = t; s.tryb = 'odmowa'; s.powod = odp.blad || ('odmowa ' + status);
      powiedz('odmowa', { status, odp }); zapiszLokalnie(); zmiana();
      return 'odmowa';
    }
  }

  // Karta chowana: dokument idzie od razu (keepalive), bez czekania na ciszę i odstęp, jeśli mieści się w granicy keepalive.
  // Większy zostaje w pamięci lokalnej i pójdzie przy następnym otwarciu.
  function schowaj() {
    if (s.timer) { odwolaj(s.timer); s.timer = null; }
    zapiszLokalnie();
    if (!wlasciciel || !niewyslane() || s.wLocie || s.tryb === 'czeka-na-wejscie' || s.tryb === 'tylko-odczyt' || teraz() < s.przerwaDo || !s.dom || !Object.keys(s.dom.cechy || {}).length) return Promise.resolve('lokalnie');
    const b = bajtow(cialo().c);
    if (b > granicaSchowania) { powiedz('za-duzy-na-schowanie', { bajtow: b, granica: granicaSchowania }); return Promise.resolve('za-duzy'); }
    s.wLocie = runda({ keepalive: true }).finally(() => { s.wLocie = null; });
    return s.wLocie;
  }

  function wszedl() {
    if (!wlasciciel) return Promise.resolve('gosc');
    if (s.tryb === 'czeka-na-wejscie') { s.tryb = 'dom'; s.powod = null; }
    zmiana();
    return wyslij();
  }

  // --- doganianie ----------------------------------------------------------------------------------------------------
  // Nowy numer aktu (kanał albo powrót do karty). Własne akty bez czytania; inaczej sama różnica rodzaju widok/1 (pomiar
  // rundy 2: tańsza niż rzecz?id=). Oddaje { czytano, zmieniony, scalono, przesun: [{rzecz, z, do}], regula }.
  async function dogon(akt) {
    if (!s.znane.trzebaDogonic(akt)) return { czytano: false, zmieniony: false, scalono: false, przesun: [], regula: false };
    const r = await czytajJson(`spis?po=${s.znane.dane}&rodzaje=widok/1&odlozone=razem&ile=50`);
    let d = null;
    if (r.status === 200 && Array.isArray(r.odp.rzeczy) && r.odp.wszystko === true && Number.isInteger(r.odp.akt) && r.odp.akt >= s.znane.dane) {
      const x = r.odp.rzeczy.find((y) => y.id === widok);
      if (x) d = { wersja: x.wersja, cechy: x.cechy || {}, zmieniono: x.zmieniono || null };
      s.znane.przeczytane(r.odp.akt);
    } else {
      d = await czytajWidok();
      const a = await aktDomu();
      if (Number.isInteger(a)) s.znane.przeczytane(a, { calosc: true });
    }
    if (!d || (s.dom && d.wersja === s.dom.wersja)) { zapiszLokalnie(); return { czytano: true, zmieniony: false, scalono: false, przesun: [], regula: false }; }
    const przed = miejsca(), regPrzed = kopia(s.nasz.regula), mialZmiany = niewyslane();
    przyjmijZDomu(d);
    const po = miejsca(), przesun = [];
    for (const id of new Set([...przed.keys(), ...po.keys()])) {
      const a = przed.get(id), b = po.get(id);
      if (rowne(a && [a.x, a.y, a.szer, a.wys], b && [b.x, b.y, b.szer, b.wys])) continue;
      przesun.push({ rzecz: id, z: a ? { x: a.x, y: a.y, szer: a.szer, wys: a.wys } : null, do: b ? { x: b.x, y: b.y, szer: b.szer, wys: b.wys } : null });
    }
    zapiszLokalnie();
    if (niewyslane()) zaplanujWysylke();
    zmiana();
    return { czytano: true, zmieniony: true, scalono: mialZmiany, przesun, regula: !rowne(regPrzed, s.nasz.regula) };
  }

  // --- cofanie po przeładowaniu --------------------------------------------------------------------------------------
  // Niewysłane zmiany cofają się bez domu (karta wraca do treści wspólnej). Inaczej: ruch `cofnij` widoku do wersji sprzed
  // ostatniego własnego zapisu; schodzi wiele poziomów, dopóki nikt inny nie zapisał widoku po naszej ostatniej czynności.
  async function cofnijWersje() {
    if (!wlasciciel && !(s.przodek && niewyslane())) return { ok: false, powod: 'gosc' }; // swoje ruchy gość cofa jak każdy, wersji domu nie
    if (s.tryb === 'tylko-odczyt') return { ok: false, powod: 'nowsza-wersja' };
    if (niewyslane() && s.przodek) {
      const ruchowLokalnie = s.ruchy > 0 ? s.ruchy : null;
      s.ruchy = 0;
      s.nasz = kopia(s.przodek); s.czeka = null; s.odrzucona = null;
      if (s.timer) { odwolaj(s.timer); s.timer = null; }
      zapiszLokalnie(); zmiana();
      return { ok: true, lokalnie: true, ...(wlasciciel ? {} : { gosc: true }), ruchow: ruchowLokalnie, ...obraz() };
    }
    const g = s.wersje[s.wersje.length - 1];
    if (!g) return { ok: false, powod: 'pusto' };
    if (s.wlasna !== null && s.dom && s.dom.wersja !== s.wlasna) return { ok: false, powod: 'zmienione-po-zapisie' };
    let w;
    try { s.licznik.zapisow++; w = await pisz({ op: nowyOp(), co: 'cofnij', rzecz: widok, wersja: s.dom.wersja, do: g.przed }, { keepalive: false }); }
    catch (e) { powiedz('siec', e); return { ok: false, powod: 'siec' }; }
    doliczKoszt(w && w.koszt);
    const status = (w && w.status) || 0, odp = (w && w.odp) || {};
    if (status >= 200 && status < 300 && odp.ok !== false && odp.skutek !== 'propozycja') {
      s.wersje.pop();
      if (Number.isInteger(odp.wersja)) { s.znane.wlasny(odp.wersja - 1, odp.wersja); s.wlasna = odp.wersja; }
      try { const d = await czytajWidok(); s.przodek = null; przyjmijZDomu(d, { zastap: true }); } catch (e) { powiedz('odczyt', e); }
      zapiszLokalnie(); zmiana();
      return { ok: true, ruchow: Number.isInteger(g.ruchow) ? g.ruchow : null, kiedy: g.kiedy || null, ...obraz() };
    }
    powiedz(status === 409 ? 'kolizja' : 'odmowa', { status, odp });
    return { ok: false, powod: status === 409 ? 'zmienione-po-zapisie' : odp.skutek === 'propozycja' ? 'propozycja' : 'odmowa', status, blad: odp.blad || null };
  }

  function stan() {
    const b = budzet();
    const nU = ileUstapionych(s.ustapione);
    return { tryb: s.tryb, zapisano: s.zapisano, wersja: s.dom ? s.dom.wersja : null, wKolejce: niewyslane(), liczby,
      ...(nU ? { ustapione: kopia(s.ustapione), ustapioneZdanie: zdanieUstapionych(s.ustapione) } : {}),
      ...(s.nowszy ? { formatDomu: s.nowszy, formatZnany: WERSJA_UKLADU } : {}),
      ...(s.odrzucona ? { nieprzyjete: true } : {}), ...(s.powod ? { powod: s.powod } : {}),
      ...(s.tryb === 'przerwa' ? { do: new Date(s.przerwaDo).toISOString() } : {}),
      budzet: { dzis: b.zapisane, limit: budzetDzienny, oszczednie: b.zapisane >= budzetDzienny },
      ...(s.tryb === 'tylko-odczyt' ? { zdanie: `tylko do odczytu: układ w domu ma nowszą wersję (${s.nowszy}) niż ta strona (${WERSJA_UKLADU}); niczego tu nie zapiszę, żeby nie zgubić tego, czego nie znam` }
        : s.tryb === 'gosc' ? { zdanie: 'tylko u Ciebie: gość niczego nie zapisuje w domu' }
        : s.tryb === 'czeka-na-wejscie' ? { zdanie: 'wejdź, żeby zapisać w domu' }
          : b.zapisane >= budzetDzienny ? { zdanie: 'oszczędnie: Przestrzeń zapisała dziś swój przydział, do domu idzie co 5 minut' } : {}) };
  }
  function naZmiane(fn) { s.sluchacze.add(fn); return () => s.sluchacze.delete(fn); }

  return { start, doczytaj, aktReki, regula, wyslij, schowaj, wszedl, dogon, cofnijWersje, zdanieCofniecia, przywrocMoje, zapomnijUstapione, stan, naZmiane, obraz, miejsca, grupy,
    get dokument() { return kopia(s.nasz); }, get licznik() { return { ...s.licznik }; }, get wersje() { return kopia(s.wersje); } };
}
