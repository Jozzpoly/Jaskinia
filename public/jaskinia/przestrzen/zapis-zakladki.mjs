// Zapis pulpitu zakładki (24 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md). Sprawdzian: worker/przestrzen-zapis-zakladki.test.mjs, ręka: proby/reka/pulpit-zakladka.cjs.
//
// Jozz, 24 XII 18:15: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w linuxach, w tą stronę będziemy się rozwijać.”
// Start zapisuje się w domu (stan.mjs), a jego kroki cofania żyją osobno od okien. Pulpit pod oknami zakładki leży w tym samym układzie co okna (L.podloga.d), więc ruch ikony i ruch okna
// stoją w jednej historii, w kolejności, w jakiej zrobiła je ręka, i jedno Ctrl+Z cofa ten ostatni. Ten moduł mówi do dom.mjs tak samo jak stan.mjs, tylko zamiast wysyłać do domu,
// oddaje cały dokument powłoce. Czysta logika bez DOM; powłoka (twarz/jaskinia/54c-podloga.js) podaje:
//   wez()                             -> dokument zakładki, którą widać, { uklad, regula }, albo null, gdy jeszcze nie przyszedł
//   daj(etykieta | null, dok, { sklej }) -> wkłada go do układu: z etykietą jako krok cofania, bez niej po cichu (do kroku, który już jest). Fałsz: nie zmieścił się
import { nanies, normalnyDokument, pustyDokument } from './stan.mjs';

const kopia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const kanon = (v) => (Array.isArray(v) ? v.map(kanon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, kanon(v[k])])) : v);
const rowne = (a, b) => JSON.stringify(kanon(a ?? null)) === JSON.stringify(kanon(b ?? null));
const l = (v) => Math.round(v * 10) / 10;

// Cały stan zakładek jedzie do domu w jednym kawałku 60 KB, więc pulpit niesie tylko to, czego nie da się policzyć: bez śladów, kto i kiedy położył, bez wartości domyślnych,
// a drzewa mozaiki, których ręka nie dotknęła, liczą się od nowa z miejsc.
export function zwiezly(dok) {
  const u = (dok && dok.uklad) || {}, R = kopia((dok && dok.regula) || { v: 1 }), miejsca = {};
  for (const [id, m] of Object.entries(u.miejsca || {})) if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) miejsca[id] = { x: l(m.x), y: l(m.y), ...(Number.isFinite(m.w) ? { w: l(m.w) } : {}), ...(Number.isFinite(m.h) ? { h: l(m.h) } : {}), ...(m.z && m.z !== 'reka' ? { z: m.z } : {}) };
  if (R.z !== 'reka') { delete R.drzewa; delete R.z; }
  if (R.miara === 'a28') delete R.miara;
  if (R.grupuj === 'rodzina') delete R.grupuj;
  return { uklad: { v: 1, miejsca, grupy: kopia(u.grupy || []), t: Number.isFinite(u.t) ? Math.round(u.t * 1000) / 1000 : 0 }, regula: R };
}

export function zapisZakladki({ wez, daj, powiedz = () => {} }) {
  const sluchacze = new Set();
  let nasz = zwiezly(pustyDokument()), jest = false, brudny = false, licznik = { zapisow: 0 };
  const zmiana = (odmowa) => { for (const f of sluchacze) { try { f(odmowa ? { ...stan(), odmowa: true } : stan()); } catch { /* słuchacz nie zatrzymuje zapisu */ } } };
  // Zmiana, po której nie przyszedł krok (nowa nazwa układu, wielkości przeliczone po cichu), i tak ma trafić do układu; w tym samym obrocie pętli krok zdąży ją zabrać
  const poChwili = () => { if (brudny) return; brudny = true; queueMicrotask(() => { if (brudny) oddaj(null); }); };
  function oddaj(etykieta, o = {}) {
    brudny = false; licznik.zapisow++;
    if (daj(etykieta, kopia(nasz), o) !== false) return true;
    powiedz('pelny'); wczytaj({ cicho: true, sila: true }); zmiana(true); return false; // nie zmieścił się: na ekranie zostaje to, co naprawdę jest zapisane (dom.mjs zna już ten dokument i bez słowa `odmowa` nie rysowałby go drugi raz)
  }
  // Dokument zmienił się poza tą ręką: cofnięcie, druga karta, drugi komputer, inna zakładka. Oddaje true, gdy jest co pokazać; `cicho`: silnik i tak zaraz przeczyta całość (inna zakładka)
  function wczytaj({ cicho = false, sila = false } = {}) {
    const d = wez(); jest = !!d; if (!d) return false;
    const n = zwiezly(normalnyDokument(d)); if (!sila && rowne(n, nasz)) return false;
    nasz = n; brudny = false; if (!cicho) zmiana(); return true;
  }
  function aktReki(zmiany) {
    const lista = Array.isArray(zmiany) ? zmiany : (zmiany && Array.isArray(zmiany.zmiany) ? zmiany.zmiany : []), dok = kopia(nasz), ile = nanies(dok, lista, { kto: null, kiedy: undefined });
    if (!ile) return 0; nasz = zwiezly(dok); poChwili(); zmiana(); return ile;
  }
  function regula(nowa) { const n = zwiezly({ uklad: nasz.uklad, regula: nowa }); if (rowne(n.regula, nasz.regula)) return false; nasz = n; poChwili(); zmiana(); return true; }
  // Przejście między pulpitem a mozaiką należy do dokumentu, więc też jest krokiem; suwak ciągnięty przez chwilę to jeden krok
  function ustawStan(t, etykieta) { const v = Math.round(Math.max(0, Math.min(1, t)) * 1000) / 1000; if (nasz.uklad.t === v) return false; nasz = { ...nasz, uklad: { ...nasz.uklad, t: v } }; return oddaj(etykieta, { sklej: 'stan' }); }
  function miejsca() {
    const m = new Map(); for (const [id, w] of Object.entries(nasz.uklad.miejsca)) m.set(id, { x: w.x, y: w.y, ...(w.w != null ? { szer: w.w } : {}), ...(w.h != null ? { wys: w.h } : {}), zrodlo: w.z || 'reka' }); return m;
  }
  const grupy = () => new Map(nasz.uklad.grupy.map((g) => [String(g.id), { znak: String(g.id), ...kopia(g) }]));
  const obraz = () => ({ miejsca: miejsca(), grupy: grupy(), regula: { miara: 'a28', grupuj: 'rodzina', z: 'miejsca', ...kopia(nasz.regula) }, uklad: kopia(nasz.uklad), wersja: null, akt: 0 });
  const stan = () => ({ tryb: 'zakladka', zapisano: null, wersja: null, wKolejce: false, zdanie: '' });
  wczytaj({ cicho: true, sila: true });
  return {
    start: async () => { wczytaj({ cicho: true, sila: true }); return obraz(); }, aktReki, regula, krok: (etykieta) => oddaj(etykieta || 'pulpit'), dolacz: () => (brudny ? oddaj(null) : true), ustawStan, wczytaj, miejsca, grupy, obraz, stan,
    naZmiane(fn) { sluchacze.add(fn); return () => sluchacze.delete(fn); }, przywrocMoje: () => 0, zapomnijUstapione() {}, wyslij: async () => 'zakladka', schowaj: async () => { if (brudny) oddaj(null); return 'zakladka'; }, wszedl: async () => 'zakladka',
    dogon: async () => ({ czytano: false, zmieniony: false, scalono: false, przesun: [], regula: false }), // z innych urządzeń przychodzi razem z całym układem zakładki (15-store.js, scalPodloge)
    get jest() { return jest; }, get dokument() { return kopia(nasz); }, get licznik() { return { ...licznik }; }, get wersje() { return []; },
  };
}
