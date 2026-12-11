// Słowo zostawione prosto z serca: czyste składanie tego, co słowo niesie (przy czym leży i jakie jest oko chwili).
// Status: próba (TYMCZASOWE.md). Napisał budowniczy linii Fable, 11 XII 2026. Moduł ES bez importów i bez DOM-u,
// żeby dało się go sprawdzić w Node (worker/przestrzen-slowo.test.mjs); okno pisania i wysyłka są w 55-feedback.js,
// klej w 54-przestrzen.js, pozycje menu w dom.mjs.
//
// Słowo (slowo/1) ma `dotyczy` (lista rzeczy w domu) i `oko` (worker/oko.mjs: {twarz, wersja, akt, widok?, ekran?, stan?},
// najwyżej 2000 znaków zapisu). Przestrzeń dokłada do oka `widok` (identyfikator rzeczy widoku) i `stan.przestrzen`
// ({t, kamera, lupa, zaznaczone}). Nowych cech w domu nie ma.

// Identyfikator rzeczy w domu: 26 znaków [0-9a-z]. Klej Przestrzeni używa nazwy projektu tam, gdzie domu nie zna rzeczy.
export const JEST_ID_DOMU = /^[0-9a-z]{26}$/;
export const LIMIT_OKA = 2000;
export const MAKS_ZAZNACZONYCH_W_OKU = 12; // dłuższa lista tylko liczy się w oku; pełna jest w `dotyczy`

const liczba = (v, miejsca = 3) => (typeof v === 'number' && Number.isFinite(v) ? +v.toFixed(miejsca) : null);

// ids: to, przy czym piszemy (identyfikatory z Przestrzeni); nazwa(id) daje nazwę do pokazania.
// -> { dotyczy: identyfikatory z domu (bez powtórek, w kolejności), nazwy: wszystkie nazwy, pominiete: nazwy bez miejsca w domu }
export function przyRzeczach({ ids, nazwa }) {
  const widziane = new Set(), dotyczy = [], nazwy = [], pominiete = [];
  for (const id of Array.isArray(ids) ? ids : []) {
    if (typeof id !== 'string' || widziane.has(id)) continue;
    widziane.add(id);
    const n = String((nazwa && nazwa(id)) || id);
    nazwy.push(n);
    if (JEST_ID_DOMU.test(id)) dotyczy.push(id); else pominiete.push(n);
  }
  return { dotyczy, nazwy, pominiete };
}

// Napis „przy: a, b, c i 4 innych”: długie zaznaczenie nie rozpycha okna pisania (pełna lista idzie w `title`).
export function napisPrzy(nazwy, ile = 5) {
  const n = Array.isArray(nazwy) ? nazwy : [];
  return n.length <= ile ? n.join(', ') : n.slice(0, ile).join(', ') + ' +' + (n.length - ile);
}

// To, co Przestrzeń wie o chwili: widok (tylko gdy to identyfikator rzeczy), stan stały/ciekły, kamera, lupa, zaznaczenie.
export function okoPrzestrzeni({ widok, t, kamera, lupa, zaznaczone, maks = MAKS_ZAZNACZONYCH_W_OKU }) {
  const k3 = (o) => (o && typeof o === 'object' ? { k: liczba(o.k), x: liczba(o.x, 1), y: liczba(o.y, 1) } : null);
  const zazn = (Array.isArray(zaznaczone) ? zaznaczone : []).filter((x) => typeof x === 'string');
  const przestrzen = { t: liczba(t, 3), kamera: k3(kamera), lupa: k3(lupa), zaznaczone: zazn.length <= maks ? zazn : { ile: zazn.length } };
  const wynik = { przestrzen };
  if (typeof widok === 'string' && JEST_ID_DOMU.test(widok)) wynik.widok = widok;
  return wynik;
}

// Dokłada dodatek do oka złożonego przez twarz; zwraca NOWE oko (wejścia nie rusza). Gdy zapis przekracza 2000 znaków,
// najpierw gubi listę zaznaczonych (zostaje ich liczba), potem kamerę i lupę, bo to najdroższe i najmniej ważne.
export function dolozOko(oko, dod, limit = LIMIT_OKA) {
  const z = JSON.parse(JSON.stringify(oko || {}));
  if (!dod) return z;
  if (dod.widok) z.widok = dod.widok;
  z.stan = { ...(z.stan && typeof z.stan === 'object' ? z.stan : {}), przestrzen: JSON.parse(JSON.stringify(dod.przestrzen || {})) };
  const dl = () => JSON.stringify(z).length;
  const p = z.stan.przestrzen;
  if (dl() > limit && Array.isArray(p.zaznaczone)) p.zaznaczone = { ile: p.zaznaczone.length };
  if (dl() > limit) { delete p.kamera; delete p.lupa; }
  if (dl() > limit) { delete z.stan.przestrzen; }
  return z;
}

// Co mówi pozycja menu i czy da się nią coś zrobić; powód (zdanie) gdy nie. `dom`: czy piszący jest właścicielem z domem
// (gość i strona bez domu zostawiają uwagę tylko w przeglądarce, jak Ctrl+., więc im identyfikatory nie są potrzebne).
export function mozeZostawicSlowo({ ids, nazwa, dom }) {
  const p = przyRzeczach({ ids, nazwa });
  if (!p.nazwy.length) return { ok: false, powod: 'nic' };
  if (dom && !p.dotyczy.length) return { ok: false, powod: 'bez-domu' };
  return { ok: true, powod: null, ...p };
}
