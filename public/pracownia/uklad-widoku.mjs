// Trwała kompozycja Pracowni (FM1a): zapisujemy strukturę stanowiska, nie prywatną zawartość okien.
// Źródło: /pracownia/uklad.mjs. Pole Miejsca: widok/1.cechy.uklad.pracownia.
// Pływające okna zapisujemy w ułamkach obszaru, żeby wracały w proporcjach na innym ekranie.
import * as U from './uklad.mjs';

export const WERSJA_KOMPOZYCJI = 1;
export const MAX_BAJTOW_KOMPOZYCJI = 44 * 1024;
const MAX_UKLADOW = 64;
const MAX_OKIEN = 500;
const RODZAJE = new Set(U.RODZAJE);

const obiekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const liczba = (x) => typeof x === 'number' && Number.isFinite(x);
const wymiar = (x) => obiekt(x) && liczba(x.szer) && liczba(x.wys) && x.szer > 0 && x.wys > 0;
const tekst = (x, max = 120) => typeof x === 'string' && x.length > 0 && x.length <= max;

function oknoDoZapisu(o) {
  if (!obiekt(o) || !tekst(o.id, 100) || !RODZAJE.has(o.rodzaj)) return null;
  const w = { id: o.id, rodzaj: o.rodzaj };
  // Zachowujemy wyłącznie referencję do projektu. URL jest odtwarzany z danych Miejsca.
  if (o.rodzaj === 'swiat' && tekst(o.projekt, 100)) w.projekt = o.projekt;
  if (o.rodzaj === 'karta' && tekst(o.przypiete, 100)) w.przypiete = o.przypiete;
  // Tekst notatek, szkice uwag, adresy URL i inne pola robocze celowo zostają lokalne.
  return w;
}

function drzewoDoZapisu(w) {
  if (!obiekt(w)) return null;
  if (Object.hasOwn(w, 'okno')) {
    if (!obiekt(w.okno)) return null;
    const okno = oknoDoZapisu(w.okno);
    return okno ? { okno } : null;
  }
  if (!Object.hasOwn(w, 'a') || !Object.hasOwn(w, 'b')) return null;
  const a = drzewoDoZapisu(w.a), b = drzewoDoZapisu(w.b);
  if (!a || !b) return null;
  return {
    podzial: w.podzial === 'pod' ? 'pod' : 'obok',
    udzial: liczba(w.udzial) ? Math.min(0.96, Math.max(0.04, w.udzial)) : 0.5,
    a, b,
  };
}

function zwinieteDoZapisu(lista, { scisle = false } = {}) {
  if (lista == null) return [];
  if (!Array.isArray(lista)) return scisle ? null : [];
  const wynik = [];
  for (const z of lista) {
    const okno = z && oknoDoZapisu(z.okno);
    if (!okno) { if (scisle) return null; continue; }
    const m = z.miejsce;
    let miejsce = null;
    if (m != null) {
      if (!obiekt(m) || !Array.isArray(m.sasiedzi)) { if (scisle) return null; }
      else miejsce = {
        podzial: m.podzial === 'pod' ? 'pod' : 'obok',
        przed: !!m.przed,
        udzial: liczba(m.udzial) ? Math.min(0.96, Math.max(0.04, m.udzial)) : 0.5,
        sasiedzi: m.sasiedzi.filter((id) => tekst(id, 100)).slice(0, 200),
      };
    }
    wynik.push({ okno, miejsce });
  }
  return wynik;
}

function oknoNaEkran(o, ekran) {
  if (!obiekt(o) || !obiekt(o.okno) || !wymiar(ekran) || !obiekt(o.rect)) return null;
  const r = o.rect;
  if (![r.x, r.y, r.w, r.h].every(liczba) || r.w <= 0 || r.h <= 0) return null;
  const okno = oknoDoZapisu(o.okno);
  if (!okno) return null;
  const ogranicz = (n) => Math.round(Math.max(-4, Math.min(4, n)) * 1e6) / 1e6;
  return {
    okno,
    rect: {
      x: ogranicz(r.x / ekran.szer),
      y: ogranicz(r.y / ekran.wys),
      w: ogranicz(r.w / ekran.szer),
      h: ogranicz(r.h / ekran.wys),
    },
  };
}

function oknoNaPiksele(o, ekran) {
  if (!obiekt(o) || !obiekt(o.okno) || !wymiar(ekran) || !obiekt(o.rect)) return null;
  const r = o.rect;
  if (![r.x, r.y, r.w, r.h].every(liczba) || r.w <= 0 || r.h <= 0) return null;
  const okno = oknoDoZapisu(o.okno);
  if (!okno) return null;
  return {
    okno,
    rect: {
      x: Math.round(r.x * ekran.szer),
      y: Math.round(r.y * ekran.wys),
      w: Math.max(U.MIN.w, Math.round(r.w * ekran.szer)),
      h: Math.max(U.MIN.h, Math.round(r.h * ekran.wys)),
    },
  };
}

function rozmiarTekstu(x) {
  const s = JSON.stringify(x);
  if (typeof s !== 'string') return Infinity;
  return new TextEncoder().encode(s).length;
}

/**
 * Zamienia lokalny stół Pracowni na wersjonowaną, przenośną kompozycję.
 * Zwraca {ok, wartosc, bajtow} albo {ok:false, powod}.
 */
export function zapiszKompozycje(stol, ekran) {
  if (!wymiar(ekran)) return { ok: false, powod: 'brak-wymiarow-ekranu' };
  if (!obiekt(stol) || !Array.isArray(stol.uklady) || !stol.uklady.length) return { ok: false, powod: 'brak-ukladow' };
  if (stol.uklady.length > MAX_UKLADOW) return { ok: false, powod: 'za-duzo-ukladow' };
  const naprawiony = U.naprawStol(stol);
  let ileOkien = 0;
  const uklady = naprawiony.uklady.map((wejscie) => {
    const u = U.naprawUklad(wejscie);
    const drzewo = drzewoDoZapisu(u.drzewo);
    if (!drzewo) return null;
    const plywajace = u.plywajace.map((p) => oknoNaEkran(p, ekran));
    if (plywajace.some((p) => !p)) return null;
    const zwiniete = zwinieteDoZapisu(u.zwiniete, { scisle: true });
    if (!zwiniete) return null;
    ileOkien += U.oknaDrzewa(drzewo).length + plywajace.length + zwiniete.length;
    return {
      id: u.id,
      nazwa: u.nazwa,
      start: u.start,
      drzewo,
      plywajace,
      zwiniete,
      pelne: typeof u.pelne === 'string' ? u.pelne : null,
    };
  });
  if (uklady.some((u) => !u)) return { ok: false, powod: 'bledny-stan-okna' };
  if (ileOkien > MAX_OKIEN) return { ok: false, powod: 'za-duzo-okien' };
  const wartosc = {
    v: WERSJA_KOMPOZYCJI,
    aktywny: naprawiony.aktywny,
    uklady,
  };
  const bajtow = rozmiarTekstu(wartosc);
  if (bajtow > MAX_BAJTOW_KOMPOZYCJI) return { ok: false, powod: 'kompozycja-za-duza', bajtow };
  return { ok: true, wartosc, bajtow };
}

/**
 * Odtwarza kompozycję w wymiarach bieżącego obszaru. Zachowuje tożsamość zakładek i paneli.
 * Nieznana wersja lub błędna treść zwraca odmowę zamiast cichego resetu.
 */
export function odtworzKompozycje(wartosc, ekran, { adresProjektu = () => null, stanLokalny = null } = {}) {
  if (!wymiar(ekran)) return { ok: false, powod: 'brak-wymiarow-ekranu' };
  if (!obiekt(wartosc) || wartosc.v !== WERSJA_KOMPOZYCJI || !Array.isArray(wartosc.uklady)
    || !wartosc.uklady.length || wartosc.uklady.length > MAX_UKLADOW) return { ok: false, powod: 'nieznana-lub-bledna-kompozycja' };
  let bajtow;
  try { bajtow = rozmiarTekstu(wartosc); } catch { return { ok: false, powod: 'bledna-kompozycja' }; }
  if (bajtow > MAX_BAJTOW_KOMPOZYCJI) return { ok: false, powod: 'kompozycja-za-duza', bajtow };
  const uklady = [];
  let ileOkien = 0;
  for (const x of wartosc.uklady) {
    if (!obiekt(x) || !tekst(x.id, 100) || !tekst(x.nazwa, 60)) return { ok: false, powod: 'bledny-uklad' };
    const drzewo = drzewoDoZapisu(x.drzewo);
    if (!drzewo) return { ok: false, powod: 'bledne-drzewo' };
    if (!drzewo) return { ok: false, powod: 'bledne-drzewo' };
    if (!Array.isArray(x.plywajace)) return { ok: false, powod: 'bledne-okna-plywajace' };
    const plywajace = x.plywajace.map((p) => oknoNaPiksele(p, ekran));
    if (plywajace.some((p) => !p)) return { ok: false, powod: 'bledne-okno-plywajace' };
    const zwiniete = zwinieteDoZapisu(x.zwiniete, { scisle: true });
    if (!zwiniete) return { ok: false, powod: 'bledne-okna-zwiniete' };
    ileOkien += U.oknaDrzewa(drzewo).length + plywajace.length + zwiniete.length;
    uklady.push({
      id: x.id,
      nazwa: x.nazwa,
      start: typeof x.start === 'string' ? x.start : null,
      drzewo,
      plywajace,
      zwiniete,
      pelne: typeof x.pelne === 'string' ? x.pelne : null,
    });
  }
  if (ileOkien > MAX_OKIEN) return { ok: false, powod: 'za-duzo-okien' };
  const stol = U.naprawStol({ wersja: 1, uklady, aktywny: wartosc.aktywny });
  // Prywatne szkice są przywracane tylko z lokalnej pamięci tego urządzenia, po tożsamości okna.
  // Nie trafiają do widoku ani do zapisu między urządzeniami.
  if (obiekt(stanLokalny) && Array.isArray(stanLokalny.uklady)) {
    const lokalne = new Map();
    for (const u of stanLokalny.uklady) {
      for (const o of U.oknaUkladu(u)) lokalne.set(o.id, o);
      for (const z of u.zwiniete || []) if (z && z.okno) lokalne.set(z.okno.id, z.okno);
    }
    const przywrocPrywatne = (o) => {
      const l = lokalne.get(o.id);
      if (!l || l.rodzaj !== o.rodzaj) return;
      if (o.rodzaj === 'notatki' && typeof l.tekst === 'string') o.tekst = l.tekst.slice(0, 20000);
      if (o.rodzaj === 'uwagi') {
        if (typeof l.szkic === 'string') o.szkic = l.szkic.slice(0, 20000);
        if (l.chwila && typeof l.chwila === 'object') o.chwila = l.chwila;
      }
    };
    for (const u of stol.uklady) {
      for (const o of U.oknaUkladu(u)) przywrocPrywatne(o);
      for (const z of u.zwiniete || []) if (z && z.okno) przywrocPrywatne(z.okno);
    }
  }
  // Adresy gier są rozwiązywane ponownie z rzeczy projektu, a nie przechowywane jako arbitralne URL-e.
  for (const u of stol.uklady) {
    const naprawOkno = (o) => {
      if (o.rodzaj === 'swiat' && tekst(o.projekt, 100)) {
        let adres = null;
        try { adres = adresProjektu(o.projekt); } catch { /* brak danych projektu: okno pozostaje puste, niczego nie zgadujemy */ }
        if (typeof adres === 'string' && (/^https:\/\//.test(adres) || /^\/(?!\/)/.test(adres))) o.adres = adres;
      }
    };
    for (const o of U.oknaDrzewa(u.drzewo)) naprawOkno(o);
    for (const p of u.plywajace) naprawOkno(p.okno);
    for (const z of u.zwiniete || []) naprawOkno(z.okno);
  }
  return { ok: true, stol };
}
