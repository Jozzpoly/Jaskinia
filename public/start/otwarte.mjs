// Okna otwarte na Starcie wracają po zamknięciu karty (5 XII 2026, Opus czatu). Status: próba (TYMCZASOWE.md).
// Pierwsza scena tygodnia (STAN.md, § 4): „pod swoim adresem otwiera Start (…), otwiera świat w oknie, zamyka kartę, wraca
// i świat jest tam, gdzie go zostawił”. Położenie i rozmiar każdego okna pamięta już warstwa okien (okna-swiatow.mjs,
// pamięć przeglądarki pod kluczem Startu). Tu Start pamięta, KTÓRE okna były otwarte, w jakiej kolejności (od spodu do
// wierzchu) i czy leżały schowane pod „płótno”.
// TYMCZASOWE: pamięć tej przeglądarki, osobno dla każdego uczestnika. Docelowo okno/2 w Miejscu (między urządzeniami,
// z cofaniem), gdy światy Startu będą rzeczami gościa: okno/2 wymaga rzeczy gościa i widoku, a Start otwiera dziś zwykłe
// adresy „zagraj” projektów.
// Ten plik nie zna ani przeglądarki, ani Workera (sprawdziany: worker/start-otwarte.test.mjs).

export const KLUCZ_OTWARTYCH = 'jaskinia:start:otwarte:v1';
// Tyle okien wraca najwyżej. Na wąskim ekranie (telefon) okno leży na całym ekranie, więc wraca tylko to z wierzchu:
// kilka żywych światów pod spodem kosztowałoby telefon, a ręka i tak widzi jeden.
export const NAJWYZEJ = 6;
const WZOR_KLUCZA = /^gra:[0-9A-Za-z_-]{1,80}$/;

// Klucz w pamięci przeglądarki dla jednego uczestnika: kto inny w tej samej przeglądarce nie dostaje cudzych okien
// i nie nadpisuje swoją listą cudzej.
export function kluczOtwartych(kto) {
  return KLUCZ_OTWARTYCH + ':' + (typeof kto === 'string' && kto ? kto : '-');
}

// Wpis do zapisania: okna w kolejności od spodu do wierzchu, tylko okna światów projektów, najwyżej NAJWYZEJ z wierzchu.
export function zapisOtwartych(okna) {
  const lista = (Array.isArray(okna) ? okna : [])
    .filter((o) => o && typeof o.klucz === 'string' && WZOR_KLUCZA.test(o.klucz))
    .map((o) => ({ klucz: o.klucz, schowane: o.schowane === true }));
  const bezPowtorzen = [];
  for (const o of lista) {
    const i = bezPowtorzen.findIndex((x) => x.klucz === o.klucz);
    if (i >= 0) bezPowtorzen.splice(i, 1);
    bezPowtorzen.push(o); // to samo okno dwa razy: liczy się wyższe
  }
  return { v: 1, okna: bezPowtorzen.slice(-NAJWYZEJ) };
}

// Odczyt z pamięci przeglądarki: surowy napis albo null. Wszystko, co nie ma kształtu zapisu, to pusta lista (pamięć
// przeglądarki jest wygodą, nie źródłem prawdy, więc zły wpis niczego nie otwiera).
export function odczytOtwartych(surowe) {
  if (typeof surowe !== 'string' || !surowe) return [];
  let z;
  try { z = JSON.parse(surowe); } catch { return []; }
  if (!z || z.v !== 1 || !Array.isArray(z.okna)) return [];
  return zapisOtwartych(z.okna).okna;
}

// Co otworzyć teraz: okna z listy, których projekt jest w świecie i ma czym zagrać w oknie, bez tych już otwartych.
// Kolejność zostaje (od spodu do wierzchu), więc otwieranie po kolei kładzie na wierzch to samo okno co przed zamknięciem.
// najwyzej: ile okien z wierzchu (na telefonie 1). `zostaw` to okna, które wróciłyby na szerszym ekranie, a zostały
// pod spodem tylko przez tę granicę: zostają na liście (scalZZostawionymi), żeby chwilowo zwężone okno przeglądarki
// nie skracało zapamiętanego stołu (miara Neona pod #131, O5).
export function podzielDoPrzywrocenia(lista, projekty, otwarte = new Set(), najwyzej = NAJWYZEJ) {
  const poKluczu = new Map((Array.isArray(projekty) ? projekty : []).filter((p) => p && p.id).map((p) => ['gra:' + p.id, p]));
  const wynik = [];
  for (const o of Array.isArray(lista) ? lista : []) {
    const p = poKluczu.get(o.klucz);
    if (!p || typeof p.zagraj !== 'string' || !p.zagraj || p.wKarcie || otwarte.has(o.klucz)) continue;
    wynik.push({ p, schowane: o.schowane === true });
  }
  const ile = Number.isInteger(najwyzej) && najwyzej > 0 ? najwyzej : NAJWYZEJ;
  return {
    otworz: wynik.slice(-ile),
    zostaw: wynik.slice(0, Math.max(0, wynik.length - ile)).map((x) => ({ klucz: 'gra:' + x.p.id, schowane: x.schowane })),
  };
}
export function doPrzywrocenia(lista, projekty, otwarte = new Set(), najwyzej = NAJWYZEJ) {
  return podzielDoPrzywrocenia(lista, projekty, otwarte, najwyzej).otworz;
}

// Lista do zapisania: okna na stole (od spodu do wierzchu) i pod nimi te zostawione przez granicę wąskiego ekranu,
// o ile ręka nie otworzyła ich w międzyczasie (wtedy liczy się okno na stole).
export function scalZZostawionymi(okna, zostaw) {
  const naStole = Array.isArray(okna) ? okna.filter((o) => o && typeof o.klucz === 'string') : [];
  const juz = new Set(naStole.map((o) => o.klucz));
  const pod = (Array.isArray(zostaw) ? zostaw : []).filter((o) => o && typeof o.klucz === 'string' && !juz.has(o.klucz));
  return [...pod, ...naStole];
}
