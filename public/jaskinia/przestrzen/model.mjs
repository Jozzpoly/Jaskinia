// Przestrzeń: czysty model (umowa: twarz/przestrzen/PROJEKT.md § 2–4 i § 6 o drabinie). Status: próba (TYMCZASOWE.md).
// Bez DOM, bez sieci i bez importów: dawców podaje klej (w przeglądarce leżą pod innym adresem niż ten plik),
// a testy podają ich z plików. Dawcy bez zmian:
//   uklad   = public/start/uklad.mjs   (sot, drobnica; w testach także squarify, skrzyzowania, zamianyPorzadku)
//   reka    = public/reka-silnik.mjs   (polacz, wygladz; Reka bierze klej, tu tylko kształt wejścia)
//   drabina = public/start/drabina.mjs (DRABINA_DOMYSLNA, szczebel, alfa, rozmiarStartowy, probyRozmiaru, ulozImie)
//   kolor   = public/start/kolor-zycia.mjs (barwyZycia; tu tylko przekazany dalej jako m.barwy)
// Napisał budowniczy linii Fable, 10 XII 2026.
//
// API: const m = utworzModel({ uklad, reka, drabina, kolor });  (runda 2: stan ciekły jako trwałe drzewo cięć)
//   m.STALE, m.MIARY                          liczby podłogi (stara Ściana 30-wall.js, Mapa app.js), jedno miejsce
//   m.rozmiarZMiary(rzecz, miara, max)        {w, h} karty z miary, jak stara Ściana (30-wall.js, sizeOf)
//   m.maxMiary(rzeczy, miara)                 największa miara (co najmniej 1): mianownik rozmiarZMiary
//   m.wagaRzeczy(rzecz, miara, poprawka)      (√miara + 4) × poprawka z ręki (0,2–6), jak Mapa (app.js:422)
//   m.rozmiarRzeczy(rzecz, miejsce, miara, max)  rozmiar w stanie stałym: szer/wys z ręki wygrywa, inaczej miara × skala
//   m.zSrodka(miejsce, w, h) / m.doSrodka(p)  JEDYNE przeliczenie środek (miejsce/1) ↔ lewy górny róg (silnik ręki)
//   m.ukladStaly({rzeczy, miejsca, rodziny, miara, proporcje})
//        → {prostokaty: Map id→{x,y,w,h} (świat, lewy górny), skad: Map id→{zrodlo, kto?, kiedy?, od?, odsunieta?},
//           ramki: [{klucz, nazwa, x, y, w, h, czlonkowie}], granice}
//   m.wolneMiejsce(prostokat, zajete, liczby?) → najbliższe miejsce bez nachodzenia (odstęp liczby.polkiOdstep); ręka stanu
//        stałego odsuwa nim kartę, na którą położono inną (dom.mjs, R2 15 XII)
//   Stan ciekły (drzewo w regula.drzewa[postura], postura 'poziom' gdy okno szersze niż wyższe, inaczej 'pion'):
//   m.postura(okno, poprzednia?)             histereza: z poziomu na pion dopiero przy szer/wys < 0,9, z pionu na poziom przy > 1,1
//   m.zbudujDrzewo({rzeczy, staly, grupuj, grupy, okno, miara, wagi, drobne, naglowek, nazwyRodzin, poprzednie})
//        → {v: 1, korzen, podpis}: nadmuchanie z miejsca (sot, podział 'liczba', dwa poziomy), kierunki zapisane
//   m.ukladCiekly({drzewo | regula, rzeczy, okno, miara, wagi, odstep, naglowek, minPas})
//        → {prostokaty, komorki, dzielnice: [{klucz, nazwa, prostokat, naglowek, czlonkowie, drobne, obce, sciezka}],
//           ciecia: [{sciezka, d, pozycja, region, udzial}], drobne, przeniesione, okno}
//   m.drzewoDla(regula, kontekst) → {regula, drzewo}: buduje brakujące, przebudowuje w trybie 'miejsca', przyjmuje nowe
//   m.stanCiekly(regula, kontekst) → {regula, uklad}: drzewoDla + ukladCiekly
//   m.dopasujDoRzeczy(regula, rzeczy, staly, kontekst), m.nadmuchajOdNowa(regula, kontekst), m.bezPoprawek(regula, id?)
//   Ręka w stanie ciekłym (czyste, zwracają nową regułę; każda poprawka ręką ustawia regula.z = 'reka'):
//   m.ciecieW(uklad, punkt, prog = 4)         linia cięcia pod wskaźnikiem {sciezka, d, pozycja, region, udzial, kursor} | null
//   m.linieW(uklad, punkt, regula) → {linie: [1 albo 2 cięcia, zewnętrzne pierwsze], kursor}: także brzeg i róg kafla od środka
//   m.udzialZPunktu(ciecie, punkt)            udział cięcia odpowiadający punktowi ręki
//   m.przesunCiecie(regula, sciezka, nowyUdzial, kontekst)  linia za ręką, przodkowie stoją co do bitu
//   m.strefaUpuszczenia(prostokatCelu, punkt) 'srodek' | 'n' | 's' | 'e' | 'w' (pasy brzegowe po 25%)
//   m.celUpuszczenia(ukladSprzedChwytu, punkt, idNiesionej) → {cel, strefa} | null, z zamrożonego układu sprzed chwytu
//   m.zamien(regula, idA, idB, kontekst), m.wstawObok(regula, id, cel, strona, kontekst)
//   m.podgladUpuszczenia(regula, id, cel, strefa, kontekst) → układ po operacji (jedna operacja, jeden układ)
//   m.celNazwy(uklad, punkt, id) → klucz rodziny, nad której nazwą jest ręka | null; m.podgladRodziny(regula, ids, rodzina, kontekst)
//   m.celDzielnicy(uklad, punkt, klucz), m.podgladDzielnicy(regula, klucz, cel, strefa, kontekst): to samo dla całej rodziny niesionej za nazwę
//   m.ruchMozaiki(regula, {co: 'zamien', a, b} | {co: 'wstawObok', id, cel, strona}, kontekst) → {regula, zmiany}: przy
//        regula.wiazanie 'razem' zmiany miejsc stałych w kształcie zAktuReki, przy 'osobno' (domyślnie) zmiany = []
//   Ręka w każdym punkcie przejścia (runda 4):
//   m.rekaPrzyT(t, regula) → 'stala' (t < liczby.progReki, domyślnie 0,5) | 'ciekla'
//   m.miejsceZUpuszczenia({pokazane, staly, kamera, widok}) → {miejsca, zmiany}: środek stały w środku pokazanego prostokąta
//   m.osiadzie({rzeczy, miejsca, nowe, rodziny, miara, regula, okno, kamera, t, lupa}) → {pokazane, staly, regula, ciekly}
//   m.rozmiarZnowZMiary(id, miejsce, {widok}), m.podRegule(id)   powrót rozmiaru do miary / miejsca pod regułę
//   Liczby jako dana (runda 4): m.liczby(regula) → komplet liczb (regula.liczby nałożone na m.LICZBY_DOMYSLNE);
//   m.drabinaZ(regula | przepis) → przepis drabiny albo null (domyślna dawcy). STALE zostaje tylko dla zgodności.
//   Reszta:
//   m.lupa(prostokaty, {k, x, y}, t = 1)      przybliżenie stanu ciekłego (k ≥ 1), siła t; przy t = 0 tożsamość
//   m.przejscie(stalyNaEkranie, ciekly, t, lupa?)  reka.polacz(stały, lupa(ciekły), t): t = 0 i t = 1 dokładne
//   m.naEkran(prostokaty, kamera)             świat → ekran w umowie kamery silnika ręki ({x, y, k}, lewy górny)
//   m.czesciKarty(drabina | regula, sw, sh, {krzywa})  [{co, alfa, miejsce, rozmiar?}]: części karty płynnie (imię też),
//        także części, których twarz nie zna
//   m.ulozImiePlynnie(tytul, s, karta, pole, mierz, opcje)  ulozImie dawcy bez schodków 1,5 px
//   Oko 1b: m.SKLAD_DOMYSLNY, m.skladRzeczy(przepis | regula, sw, sh) → [{co, alfa}], m.przydzialMiejsca(czesci, wys,
//        dostepne) → {co: {alfa, wys}}, m.ulozImieRzeczy(tytul, s, karta, pole, mierz) imię w ≤ 2 wierszach, ≥ 11 px
//   m.lezyTuBo(rzecz, miejsce, regula, opcje) jedno zdanie po polsku: skąd rzecz ma swoje miejsce
//   m.stanDlaReki(staly, grupy, opcje)        wejście dla new reka.Reka({rzeczy, grupy, gniazda, kamera, ustawienia})
//   m.zAktuReki(akt, opcje)                   akt silnika → lista zmian miejsce/1 (środek i ZAWSZE szer, wys: rzecz położona
//                                             ręką jest jego w całości) i grupa/1 (stan końcowy)
//   m.barwy                                   kolor.barwyZycia (dawca bez zmian)
// `kontekst` to wejście stanu ciekłego: {rzeczy, staly (wynik ukladStaly), okno, miara, grupy, naglowek, nazwyRodzin}.
// Reguła widoku: {v: 1, miara, grupuj: 'rodzina'|'grupa'|'nic', z: 'miejsca'|'reka', podzial: 'waga' (domyślnie) | 'liczba',
//                 progPrzebudowy (ułamek, domyślnie 0,25), drzewa: {poziom?, pion?}, wagi: {id: poprawka}, drobne: {minPole, udzial},
//                 sklad: {część kafla: 'zawsze' | 'nigdy'} (wolaSkladu), rodziny: {rzecz: klucz}, nazwy: {klucz rodziny: nazwa} (rodzinyZReki)}.
// Wagi są WSPÓLNE dla obu postur (rozstrzygnięcie Fable, runda 3): ważność rzeczy jest jedna w widoku, więc przesunięcie
// linii w jednej posturze zmienia też wielkości w drugiej (ciągle, bez zmiany topologii). Osobna mozaika na telefon to
// później osobny widok, nie druga porcja wag. Przestawienie (zamiana, wstawienie obok) rusza tylko to, czego ręka dotknęła:
// rzecz bierze pole, na które ją puszczono, puste pole bierze sąsiad, reszta stoi (m przy węźle: waga miejsca). Ważność
// rzeczy (`wagi`) zmienia tylko linia cięcia; „Mozaika od nowa z moich miejsc” wraca do miary.
// kontekst może nieść `postura` (jawna) albo `poprzedniaPostura` (histereza); stanCiekly oddaje użytą posturę.
// UWAGA, dwa układy współrzędnych zostają świadomie: miejsce/1 trzyma ŚRODEK rzeczy (x, y), a gniazda grup w grupa/1
// trzymają LEWY GÓRNY RÓG ({id, x, y, w, h}), jak silnik ręki i Warsztat; stanDlaReki i zAktuReki przenoszą je bez zmiany.

const zamroz = (o) => Object.freeze(o);
const ZROSLE = /^\S*\p{Ll}\p{Lu}\S*$/u, rozetnij = (t) => String(t).replace(/(\p{Ll})(?=\p{Lu})/gu, '$1\u2009'), zlacz = (u) => ({ ...u, linie: u.linie.map((l) => l.replace(/\s+/g, '')) });

export const STALE = zamroz({
  // 30-wall.js, sizeOf: rozmiar karty z miary; ręczny wygrywa
  karta: zamroz({ baza: 150, zakres: 210, proporcja: 0.62, zero: zamroz({ w: 118, h: 98 }), rowno: zamroz({ w: 176, h: 116 }) }),
  // 30-wall.js, arrangeGroups z ramkami: półki rodzin
  polki: zamroz({ pad: 22, etykieta: 36, miedzyRodzinami: 54, odstep: 18, ksztalty: zamroz([0.7, 1, 1.35, 1.8, 2.4]), proporcje: 1.6 }),
  // swiat.mjs:12 (zgodność z dawnym Startem przy odczycie `skala`)
  skala: zamroz({ min: 0.4, max: 4 }),
  // app.js:422 i umowa § 4
  waga: zamroz({ stala: 4, min: 0.2, max: 6 }),
  // umowa § 4; nagłówek jak Mapa (app.js:350, top = 22); minPole = najmniejsza rzecz z ręki (USTAWIENIA_REKI 48 × 32)
  // minPas: najwęższy pas strony cięcia (px), gdy obie strony mają wagę; patrz ukladCiekly
  ciekly: zamroz({ odstep: 6, naglowek: zamroz({ wys: 22, minW: 60, minH: 66 }), minPole: 48 * 32, udzialDrobnych: 0.25, minPas: 12 }),
});
export const MIARY = zamroz(['a28', 'a90', 'c', 'br', 'eq']);

// Wszystkie liczby, które stroją układ, jako DANA reguły widoku (runda 4; test Ściany nr 12): regula.liczby = {…} płasko,
// nazwy po polsku z przedrostkiem grupy. Brak klucza albo wartość, która nie jest skończoną liczbą ≥ 0, daje wartość
// domyślną niżej (dzisiejszą). Jedyne pilnowanie przed rozpadem: wagaMin > 0 i wagaMax ≥ wagaMin.
// Dawne pola reguły (drobne.minPole, drobne.udzial, progPrzebudowy) dalej działają; regula.liczby wygrywa z nimi.
// Oko 1b (10 XII wieczór): stan stały gęsty. Do rundy 4 karta i półki miały liczby starej Ściany (karta 150 + 210·√,
// zero 118×98, półki 22/36/54/18, proporcje 1,6): przy „pokaż wszystko” 29 rzeczy na 1366×768 dawało karty 63×52 px
// i imiona poniżej 11 px. Teraz karty bliżej siebie i bliżej sobie rozmiarem (130 + 80·√, zero 130×78), półki ciaśniej
// (6/22/20/8) i proporcje bloku 1,7 (okno „Start”): ta sama scena daje karty ok. 106×64 px. Dawne liczby to dalej jedna
// wartość regula.liczby (LICZBY_SCIANY niżej), więc droga powrotu jest daną, nie kodem.
export const LICZBY_SCIANY = zamroz({ kartaBaza: 150, kartaZakres: 210, kartaProporcja: 0.62, kartaZeroSzer: 118, kartaZeroWys: 98,
  polkiMargines: 22, polkiEtykieta: 36, polkiMiedzyRodzinami: 54, polkiOdstep: 18, polkiProporcje: 1.6, drobneMinPole: 48 * 32 });
export const LICZBY_DOMYSLNE = zamroz({
  kartaBaza: 130, kartaZakres: 80, kartaProporcja: 0.6, kartaZeroSzer: 130, kartaZeroWys: 78, kartaRownoSzer: 176, kartaRownoWys: 116,
  skalaMin: 0.4, skalaMax: 4,
  wagaStala: 4, wagaMin: 0.2, wagaMax: 6,
  polkiMargines: 6, polkiEtykieta: 22, polkiMiedzyRodzinami: 20, polkiOdstep: 8, polkiProporcje: 1.7, polkiKsztalty: zamroz([0.7, 1, 1.35, 1.8, 2.4]),
  odstep: 6, naglowekWys: 22, naglowekMinSzer: 60, naglowekMinWys: 66, minPas: 12,
  kafelMinSzer: 86, kafelMinWys: 46, // tyle potrzebuje kafel, żeby imię stało w poziomie; patrz ukladCiekly
  // drobne: kafel mniejszy niż ok. 64×40 px (z zapasem na proporcje, 3200 px²) idzie do dzielnicy drobnych (oko 1b; do rundy 4: 48×32)
  drobneMinPole: 3200, drobneUdzial: 0.25, progPrzebudowy: 0.25,
  posturaDoPionu: 0.9, posturaDoPoziomu: 1.1,
  strefaBrzeg: 0.25, progLinii: 4, brzegKafla: 8, progReki: 0.5,
});
// Skład rzeczy Przestrzeni (oko 1b): od jakiej miary rzeczy na ekranie (px) wchodzi każda część. Szczebel jak w drabinie
// dawcy (public/start/drabina.mjs): miara = min(szer × miara.szer, wys × miara.wys), część przenika od `od` do `do`;
// imię ma rozmiar (od 11 px: mniejszego imienia nie ma) i próg wersji uciętej. Kolejność `miejsce` = kto pierwszy
// dostaje wysokość pod imieniem ('stopka' = wiersz z liczbami, numerem i „Zagraj”). Dana: regula.drabina nadpisuje
// szczeble tego samego `co` (warstwa 5 da to ręce właściciela); żadna część nie jest wpisana na sztywno w rysowanie.
const sz = (co, szer, wys, od, doo) => zamroz({ co, miara: zamroz({ ...(szer != null ? { szer } : {}), ...(wys != null ? { wys } : {}) }), od, do: doo });
export const SKLAD_DOMYSLNY = zamroz({
  v: 1,
  szczeble: zamroz([
    zamroz({ co: 'imie', miara: zamroz({ szer: 1 / 7.5, wys: 1 / 2.4 }), rozmiar: zamroz({ od: 11, do: 30 }), ucinaj: zamroz({ szer_od: 56, wys_od: 26, rozmiar: 11 }) }),
    sz('ustalenia', 1, 1.6, 30, 40), // licznik ustaleń do decyzji (znak w rogu)
    sz('granie', 1, 1.6, 44, 56), // ▶, który jest guzikiem; „Zagraj” rozwija się przy większym rozmiarze
    sz('zycie', 1, 1.5, 76, 96), // kiedy i ile: „3 dni temu · 1064 commity”
    sz('kolejnosc', 1, 2, 96, 120), // „nr 6”
    sz('znak', 1 / 3.6, 1 / 1.9, 21, 27), // znak projektu (słoje), twarz karty: od małej karty stanu stałego (ok. 100×52, przy 1366 w 72%), jak odznaka na najmniejszej karcie starej Ściany (11 XII; było 1/4, 1/2, 36–46: karta 150×70 nie miała znaku)
    sz('liczby', 1, 1.3, 170, 210), // gałęzie · PR
    sz('wykres', 1, 1, 160, 200), // aktywność 28 dni
    sz('opis', 1, 0.95, 170, 210),
    sz('cytat', 0.85, 0.9, 210, 250), // cytat stanu projektu (jego notatka w repo)
    sz('czeka', 0.85, 0.9, 230, 270), // zdania ustaleń, które czekają na jego decyzję
    sz('krok', 0.8, 0.85, 260, 300), // następny krok z notatki stanu
    sz('ostatni', 0.85, 0.9, 190, 230), // temat ostatniego commita na gałęzi domyślnej
    sz('autorzy', 1, 1, 240, 280), // kto pisze: ludzie i agenci z historii repo
    sz('pr', 0.85, 0.8, 280, 320), // otwarte PR po tytułach
    sz('rodzina', 1, 2.4, 180, 220), // podpis rodziny (w stanie ciekłym mówi to nagłówek dzielnicy)
  ]),
  miejsce: zamroz(['stopka', 'zycie', 'wykres', 'opis', 'czeka', 'ostatni', 'cytat', 'krok', 'pr', 'autorzy', 'rodzina']),
});
const ZNAK_LICZB = Symbol('liczby');
// Małe okno (telefon) spłaszcza wagi: przy tych samych co na ekranie dwa projekty brały na 390 × 700 px pół powierzchni, a dziesięć innych stało w paskach z nazwą
// wzdłuż boku (Fable, 24 XII). Płynnie od 450 do 300 tys. px², tylko gdy reguła nie mówi inaczej; kto większy, ten dalej większy.
const STALA_MALEGO_OKNA = 16;
export function liczbyZ(regula = null, jawne = null, okno = null) {
  if (jawne && jawne[ZNAK_LICZB]) return jawne;
  const R = regula || {};
  const dawne = {
    ...(R.drobne && Number.isFinite(R.drobne.minPole) && R.drobne.minPole >= 0 ? { drobneMinPole: R.drobne.minPole } : {}),
    ...(R.drobne && Number.isFinite(R.drobne.udzial) && R.drobne.udzial > 0 ? { drobneUdzial: R.drobne.udzial } : {}),
    ...(Number.isFinite(R.progPrzebudowy) && R.progPrzebudowy >= 0 ? { progPrzebudowy: R.progPrzebudowy } : {}),
  };
  const zrodlo = { ...dawne, ...(R.liczby && typeof R.liczby === 'object' ? R.liczby : {}), ...(jawne || {}) };
  const L = { ...LICZBY_DOMYSLNE };
  for (const [k, v] of Object.entries(zrodlo)) {
    if (!(k in LICZBY_DOMYSLNE)) continue;
    if (k === 'polkiKsztalty') { if (Array.isArray(v) && v.length && v.every((x) => Number.isFinite(x) && x > 0)) L[k] = v.slice(); continue; }
    if (Number.isFinite(v) && v >= 0) L[k] = v;
  }
  if (okno && okno.w > 0 && okno.h > 0 && !('wagaStala' in zrodlo)) L.wagaStala += (STALA_MALEGO_OKNA - L.wagaStala) * Math.max(0, Math.min(1, (450e3 - okno.w * okno.h) / 150e3));
  if (!(L.wagaMin > 0)) L.wagaMin = LICZBY_DOMYSLNE.wagaMin;
  if (L.wagaMax < L.wagaMin) L.wagaMax = L.wagaMin;
  Object.defineProperty(L, ZNAK_LICZB, { value: true });
  return Object.freeze(L);
}
const DOMYSLNE = liczbyZ();

const ok = (n) => typeof n === 'number' && Number.isFinite(n);
const tnij = (v, a, b) => Math.max(a, Math.min(b, v));
const wgId = (a, b) => (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0);
const nachodza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const powieksz = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
const luka = (a, b) => Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w), b.y - (a.y + a.h), a.y - (b.y + b.h));
const obrys = (rs) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rs) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
};
const jakoMapa = (m) => (m instanceof Map ? m : new Map(Object.entries(m || {})));
const kopia = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h });

export function utworzModel({ uklad, reka, drabina, kolor } = {}) {
  if (!uklad || typeof uklad.sot !== 'function' || typeof uklad.drobnica !== 'function') throw new Error('model Przestrzeni potrzebuje dawcy uklad (start/uklad.mjs)');
  if (!reka || typeof reka.polacz !== 'function') throw new Error('model Przestrzeni potrzebuje dawcy reka (reka-silnik.mjs)');

  // --- miara, rozmiar, waga ---------------------------------------------------------------------------------------
  const wartoscMiary = (r, miara) => {
    if (miara === 'eq') return 1;
    const v = r && r.miary ? r.miary[miara] : undefined;
    return ok(v) && v > 0 ? v : 0;
  };
  const maxMiary = (rzeczy, miara) => Math.max(1, ...(rzeczy || []).map((r) => wartoscMiary(r, miara)));
  function rozmiarZMiary(rzecz, miara = 'a28', max = 1, L = DOMYSLNE) {
    if (miara === 'eq') return { w: L.kartaRownoSzer, h: L.kartaRownoWys };
    const m = wartoscMiary(rzecz, miara);
    if (!m) return { w: L.kartaZeroSzer, h: L.kartaZeroWys };
    const w = Math.round(L.kartaBaza + L.kartaZakres * Math.sqrt(m / Math.max(1, max)));
    return { w, h: Math.round(w * L.kartaProporcja) };
  }
  const poprawkaWagi = (p, L = DOMYSLNE) => (ok(p) && p > 0 ? tnij(p, L.wagaMin, L.wagaMax) : 1);
  const wagaRzeczy = (rzecz, miara = 'a28', poprawka = 1, L = DOMYSLNE) => (Math.sqrt(wartoscMiary(rzecz, miara)) + L.wagaStala) * poprawkaWagi(poprawka, L);
  function rozmiarRzeczy(rzecz, miejsce, miara, max, L = DOMYSLNE) {
    const z = rozmiarZMiary(rzecz, miara, max, L);
    const m = miejsce || {};
    const szer = ok(m.szer) && m.szer > 0 ? m.szer : null, wys = ok(m.wys) && m.wys > 0 ? m.wys : null;
    if (szer || wys) return { w: szer || z.w, h: wys || z.h };
    // `skala` tylko przy odczycie (zgodność z dawnym Startem); Przestrzeń jej nie pisze
    const k = ok(m.skala) ? tnij(m.skala, L.skalaMin, L.skalaMax) : 1;
    return { w: z.w * k, h: z.h * k };
  }
  // Jedyne przeliczenie środek ↔ róg (umowa § 3).
  const zSrodka = (m, w, h) => ({ x: m.x - w / 2, y: m.y - h / 2, w, h });
  const doSrodka = (p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });

  // --- stan stały -------------------------------------------------------------------------------------------------
  const kluczRodziny = (r) => (typeof r.rodzina === 'string' && r.rodzina ? r.rodzina : '');
  // Półki stara Ściana (30-wall.js, shelfPack i bestShelf) bez zmian w rachunku.
  function shelfPack(items, maxW, gap) {
    let x = 0, y = 0, rowH = 0, W = 0;
    for (const it of items) {
      if (x > 0 && x + it.w > maxW) { y += rowH + gap; x = 0; rowH = 0; }
      it.px = x; it.py = y; x += it.w + gap; rowH = Math.max(rowH, it.h); W = Math.max(W, x - gap);
    }
    return { w: W, h: y + rowH };
  }
  function bestShelf(items, gap, aspect) {
    const maxW = Math.max(...items.map((b) => b.w)), total = items.reduce((a, b) => a + b.w + gap, 0) - gap;
    let best = null;
    for (let i = 0; i <= 32; i++) {
      const w = maxW + (total - maxW) * i / 32, box = shelfPack(items, w, gap);
      const score = Math.min(aspect / box.w, 1 / box.h);
      if (!best || score > best.score * 1.0001) best = { w, score };
    }
    return { ...shelfPack(items, best.w, gap), score: best.score };
  }
  // arrangeGroups (30-wall.js) z ramkami; kolejność niezależna od wejścia: rzeczy w rodzinie po wysokości,
  // szerokości i id, rodziny po wysokości bloku, nazwie i kluczu.
  function polki(grupy, rozmiar, proporcje, L = DOMYSLNE) {
    const PAD = L.polkiMargines, LAB = L.polkiEtykieta, FG = L.polkiMiedzyRodzinami, WGAP = L.polkiOdstep;
    const aspect = tnij(proporcje || L.polkiProporcje, 0.4, 2.8);
    let best = null;
    for (const inner of L.polkiKsztalty) {
      const blocks = grupy.filter((g) => g.ids.length).map((g) => {
        const its = g.ids.map((id) => ({ id, ...rozmiar(id) })).sort((a, b) => b.h - a.h || b.w - a.w || wgId(a, b));
        const area = its.reduce((a, i) => a + (i.w + WGAP) * (i.h + WGAP), 0);
        const box = shelfPack(its, Math.max(Math.max(...its.map((i) => i.w)), Math.sqrt(area * inner)), WGAP);
        return { g, its, w: box.w + PAD * 2, h: box.h + PAD * 2 + LAB, pos: its.map((i) => [i.px, i.py]) };
      });
      blocks.sort((a, b) => b.h - a.h || a.g.porzadek - b.g.porzadek);
      const res = bestShelf(blocks, FG, aspect);
      if (!best || res.score > best.score) best = { blocks, score: res.score, pos: blocks.map((b) => [b.px || 0, b.py || 0]) };
    }
    const sloty = new Map(), ramki = [];
    best.blocks.forEach((b, i) => {
      const [bx, by] = best.pos[i];
      ramki.push({ klucz: b.g.klucz, nazwa: b.g.nazwa, x: bx, y: by, w: b.w, h: b.h, czlonkowie: b.g.ids.slice() });
      b.its.forEach((it, j) => { const [px, py] = b.pos[j]; sloty.set(it.id, { x: bx + PAD + px, y: by + PAD + LAB + py, w: it.w, h: it.h }); });
    });
    return { sloty, ramki };
  }
  // Najbliższe wolne miejsce dla rzeczy reguły, którą zakryłaby rzecz z ręki: kandydaci przy krawędziach sąsiadów,
  // wygrywa najbliższy slotu (potem wyżej, potem bardziej na lewo). Odstęp jak między kartami starej Ściany.
  function wolneMiejsce(slot, zajete, L = DOMYSLNE) {
    const G = L.polkiOdstep;
    const koliduje = (c) => zajete.some((b) => nachodza(c, powieksz(b, G / 2 - 1e-9)));
    for (let D = Math.max(slot.w, slot.h); D < 1e7; D *= 2) {
      const blisko = zajete.filter((b) => luka(b, slot) <= D);
      const xs = new Set([slot.x]), ys = new Set([slot.y]);
      for (const b of blisko) { xs.add(b.x + b.w + G); xs.add(b.x - slot.w - G); xs.add(b.x); ys.add(b.y + b.h + G); ys.add(b.y - slot.h - G); ys.add(b.y); }
      let naj = null;
      for (const x of xs) for (const y of ys) {
        const d = Math.hypot(x - slot.x, y - slot.y);
        if (d > D) continue;
        if (naj && (d > naj.d || (d === naj.d && (y > naj.y || (y === naj.y && x >= naj.x))))) continue;
        const c = { x, y, w: slot.w, h: slot.h };
        if (!koliduje(c)) naj = { ...c, d };
      }
      if (naj) return { x: naj.x, y: naj.y, w: naj.w, h: naj.h };
    }
    return { ...slot };
  }
  function ukladStaly({ rzeczy = [], miejsca = null, rodziny = null, grupy = null, miara = 'a28', proporcje, regula = null, liczby = null } = {}) {
    const L = liczbyZ(regula, liczby);
    const lista = rzeczy.slice().sort(wgId);
    const M = jakoMapa(miejsca);
    const max = maxMiary(lista, miara);
    const nazwy = new Map();
    for (const f of (rodziny instanceof Map ? [...rodziny.values()] : rodziny || grupy || [])) if (f && f.id != null) nazwy.set(String(f.id), typeof f.nazwa === 'string' ? f.nazwa : String(f.id));
    const prostokaty = new Map(), skad = new Map(), zReki = [];
    for (const r of lista) {
      const m = M.get(r.id);
      if (!m || !ok(m.x) || !ok(m.y)) continue;
      const { w, h } = rozmiarRzeczy(r, m, miara, max, L);
      const p = zSrodka(m, w, h);
      prostokaty.set(r.id, p); zReki.push(p);
      skad.set(r.id, { zrodlo: m.zrodlo || 'reka', ...(m.kto ? { kto: m.kto } : {}), ...(m.kiedy ? { kiedy: m.kiedy } : {}), ...(m.od ? { od: m.od } : {}) });
    }
    // Reguła domyślna liczy sloty dla WSZYSTKICH rzeczy (także tych z ręki): rzecz wyjęta ręką zostawia puste miejsce,
    // a nie przestawia reszty. Inaczej przesunięcie jednej karty w stanie stałym przetasowałoby pozostałe.
    const wgRodzin = new Map();
    // to samo przy rodzinie: rzecz położona ręką, która zmieniła rodzinę, zostawia swoje puste miejsce w dawnej, więc wyjęcie jednej nie przepakowuje półek
    const doPolki = (r) => (prostokaty.has(r.id) && typeof r.rodzinaZDanych === 'string' ? r.rodzinaZDanych : kluczRodziny(r)), czlonkowie = new Map();
    for (const r of lista) { const k = doPolki(r), kR = kluczRodziny(r); if (!wgRodzin.has(k)) wgRodzin.set(k, []); wgRodzin.get(k).push(r.id); if (!czlonkowie.has(kR)) czlonkowie.set(kR, []); czlonkowie.get(kR).push(r.id); }
    const nazwaRodziny = (k) => (k ? nazwy.get(k) || k : 'Bez rodziny');
    const kolejnosc = [...wgRodzin.keys()].sort((a, b) => (a ? 0 : 1) - (b ? 0 : 1) || nazwaRodziny(a).localeCompare(nazwaRodziny(b), 'pl') || (a < b ? -1 : a > b ? 1 : 0));
    const grupyP = kolejnosc.map((k, i) => ({ klucz: k, nazwa: nazwaRodziny(k), ids: wgRodzin.get(k), porzadek: i }));
    const poId = new Map(lista.map((r) => [r.id, r]));
    const { sloty, ramki: polkiRodzin } = lista.length ? polki(grupyP, (id) => rozmiarZMiary(poId.get(id), miara, max, L), proporcje, L) : { sloty: new Map(), ramki: [] };
    const zPolki = new Map(polkiRodzin.map((f) => [f.klucz, f])), ramki = [...new Set([...polkiRodzin.map((f) => f.klucz), ...czlonkowie.keys()])].filter((k) => czlonkowie.has(k)).map((k) => { const { x = 0, y = 0, w = 0, h = 0 } = zPolki.get(k) || {}; return { klucz: k, nazwa: nazwaRodziny(k), x, y, w, h, czlonkowie: czlonkowie.get(k).slice() }; });
    const zRegul = lista.filter((r) => !prostokaty.has(r.id)).map((r) => ({ id: r.id, slot: sloty.get(r.id) }))
      .sort((a, b) => a.slot.y - b.slot.y || a.slot.x - b.slot.x || wgId(a, b));
    const zajete = [...zReki], zakryte = [];
    for (const z of zRegul) {
      if (zReki.some((b) => nachodza(z.slot, b))) { zakryte.push(z); continue; }
      prostokaty.set(z.id, { ...z.slot }); zajete.push(z.slot); skad.set(z.id, { zrodlo: 'regula' });
    }
    for (const z of zakryte) {
      const p = wolneMiejsce(z.slot, zajete, L);
      prostokaty.set(z.id, p); zajete.push(p); skad.set(z.id, { zrodlo: 'regula', odsunieta: true });
    }
    const wynik = new Map(lista.map((r) => [r.id, prostokaty.get(r.id)]));
    return { prostokaty: wynik, skad, ramki, granice: obrys([...wynik.values()]) || { x: 0, y: 0, w: 0, h: 0 } };
  }

  // --- stan ciekły: trwałe drzewo cięć (runda 2, umowa Fable z 10 XII) -----------------------------------------------
  // Drzewo jest daną w regule widoku: regula.drzewa[postura] = {v: 1, korzen, podpis}. Węzły:
  //   {d: 'x' | 'y', a, b}  cięcie: 'x' = a po lewej, b po prawej; 'y' = a u góry, b na dole
  //   {g: klucz, n?: nazwa, nag?: false, m?: mnożnik, w: węzeł}  dzielnica (rodzina, grupa, '*' albo 'drobne');
  //                         nag: false = bez nagłówka; m: mnożnik wagi dzielnicy (tylko 'drobne', ustalany przy budowie)
  //   {r: idRzeczy}         liść
  // Udział cięcia = waga strony a / waga węzła. Waga liścia = (√miara + 4) × regula.wagi[id]; waga dzielnicy = m × waga
  // jej poddrzewa. Topologię i kierunki zmienia tylko budowa (z położeń) i ręka; wagi przesuwają linie w sposób ciągły.
  const prostokatyZ = (x) => (x instanceof Map ? x : x && x.prostokaty instanceof Map ? x.prostokaty : new Map());
  const postura = (okno, poprzednia = null, regula = null) => {
    if (!okno || !(okno.w > 0) || !(okno.h > 0)) return 'pion';
    const r = okno.w / okno.h, L = liczbyZ(regula && !regula[ZNAK_LICZB] ? regula : null, regula && regula[ZNAK_LICZB] ? regula : null);
    if (poprzednia === 'poziom') return r < L.posturaDoPionu ? 'pion' : 'poziom';
    if (poprzednia === 'pion') return r > L.posturaDoPoziomu ? 'poziom' : 'pion';
    return r > 1 ? 'poziom' : 'pion';
  };
  const podpisZbioru = (znaki) => znaki.slice().sort().join('\u0001');
  const NAGLOWEK = (naglowek, L = DOMYSLNE) => ({ wys: L.naglowekWys, minW: L.naglowekMinSzer, minH: L.naglowekMinWys, ...(naglowek || {}) });
  // Wysokość nagłówka rośnie ciągle od 2/3 progu do progu (szerokość i wysokość dzielnicy), więc nic nie przeskakuje.
  const rampa = (v, m) => (m > 0 ? tnij((v - (m * 2) / 3) / (m / 3), 0, 1) : 1);
  const wysNaglowka = (w, h, NG) => NG.wys * rampa(w, NG.minW) * rampa(h, NG.minH);
  function kluczeGrup(lista, grupuj, grupy, nazwyRodzin) {
    const klucz = new Map(), nazwa = new Map(), nag = new Map();
    const nazwyR = jakoMapa(nazwyRodzin);
    if (grupuj === 'nic') { for (const r of lista) klucz.set(r.id, '*'); nazwa.set('*', ''); nag.set('*', false); return { klucz, nazwa, nag }; }
    if (grupuj === 'grupa') {
      const gs = (grupy || []).map((g) => ({ k: String(g.znak ?? g.id), n: typeof g.nazwa === 'string' ? g.nazwa : String(g.znak ?? g.id), cz: Array.isArray(g.czlonkowie) ? g.czlonkowie : [] }))
        .sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
      for (const g of gs) for (const id of g.cz) if (!klucz.has(id)) { klucz.set(id, 'g:' + g.k); nazwa.set('g:' + g.k, g.n); nag.set('g:' + g.k, true); }
      for (const r of lista) if (!klucz.has(r.id)) { const k = 'luzem:' + r.id; klucz.set(r.id, k); nazwa.set(k, r.nazwa || String(r.id)); nag.set(k, false); }
      return { klucz, nazwa, nag };
    }
    for (const r of lista) {
      if (r.luzem) { const k = 'luzem:' + r.id; klucz.set(r.id, k); nazwa.set(k, ''); nag.set(k, false); continue; } // kto nie ma rodziny, z nikim nie jest sklejony (jego 24 XII, 18:15)
      const k = 'r:' + kluczRodziny(r);
      klucz.set(r.id, k);
      if (!nazwa.has(k)) { nazwa.set(k, nazwyR.get(kluczRodziny(r)) || r.rodzinaNazwa || kluczRodziny(r) || 'Bez rodziny'); nag.set(k, true); }
    }
    return { klucz, nazwa, nag };
  }
  // sot dawcy w postaci drzewa, z podziałem 'liczba': ten sam porządek (środek wzdłuż cięcia, potem w poprzek, potem klucz),
  // to samo miejsce podziału (połowa liczby), ten sam udział (waga połówki). Test sprawdza zgodność z uklad.sot co do 1e-9.
  // Kierunek: z pamięci (ten sam zbiór liści w poprzednim drzewie), inaczej z kształtu pola jak w sot (w >= h → 'x').
  function budujCiecia(el, x, y, w, h, pamiec, prefiks, lisc, podzial = 'liczba') {
    if (el.length === 1) return lisc(el[0], { x, y, w, h });
    const zb = prefiks + podpisZbioru(el.map((e) => e.znak));
    const d = pamiec && pamiec.has(zb) ? pamiec.get(zb) : (w >= h ? 'x' : 'y');
    const k1 = d === 'x' ? 'cx' : 'cy', k2 = d === 'x' ? 'cy' : 'cx';
    const s = el.slice().sort((a, b) => a[k1] - b[k1] || a[k2] - b[k2] || (String(a.klucz) < String(b.klucz) ? -1 : 1));
    const tot = s.reduce((a, e) => a + e.v, 0);
    let k = Math.floor(s.length / 2);
    if (podzial === 'waga') { k = 1; let acc = 0, best = Infinity; for (let j = 1; j < s.length; j++) { acc += s[j - 1].v; const dd = Math.abs(acc - tot / 2); if (dd < best) { best = dd; k = j; } } }
    const A = s.slice(0, k), B = s.slice(k), fa = tot ? A.reduce((a, e) => a + e.v, 0) / tot : 0.5;
    if (d === 'x') return { d, a: budujCiecia(A, x, y, w * fa, h, pamiec, prefiks, lisc, podzial), b: budujCiecia(B, x + w * fa, y, w * (1 - fa), h, pamiec, prefiks, lisc, podzial) };
    return { d, a: budujCiecia(A, x, y, w, h * fa, pamiec, prefiks, lisc, podzial), b: budujCiecia(B, x, y + h * fa, w, h * (1 - fa), pamiec, prefiks, lisc, podzial) };
  }
  // Kierunki węzłów poprzedniego drzewa po zbiorze liści (na poziomie dzielnic z przedrostkiem 'D:').
  function kierunki(korzen) {
    const out = new Map();
    const idz = (n, gora) => {
      if ('r' in n) return [String(n.r)];
      if ('g' in n) { idz(n.w, false); return ['\u0002' + n.g]; }
      const L = [...idz(n.a, gora), ...idz(n.b, gora)];
      out.set((gora ? 'D:' : '') + podpisZbioru(L), n.d);
      return L;
    };
    if (korzen) idz(korzen, true);
    return out;
  }
  const liscie = (n, out = []) => { if (!n) return out; if ('r' in n) out.push(n.r); else if ('g' in n) liscie(n.w, out); else { liscie(n.a, out); liscie(n.b, out); } return out; };
  const lisciePod = (n, g) => { const out = []; const idz = (x) => { if (!x) return; if ('g' in x) { if (x.g === g) liscie(x.w, out); else idz(x.w); } else if ('d' in x) { idz(x.a); idz(x.b); } }; idz(n); return out; };
  // Podpis położeń, od którego zależy przebudowa w trybie 'miejsca': porządek (w poziomie i w pionie) środków rzeczy
  // położonych ręką (albo przez agenta). Rzeczy reguły się nie liczą: półki reguły sortują po rozmiarze z miary, więc
  // ich porządek zmienia się z danymi, a sama zmiana danych nie może zmieniać topologii.
  function podpisMiejsc(lista, staly) {
    const P = prostokatyZ(staly), skad = staly && staly.skad instanceof Map ? staly.skad : null;
    const reczne = lista.filter((r) => P.has(r.id) && (!skad || (skad.get(r.id) || {}).zrodlo !== 'regula')).map((r) => ({ id: String(r.id), ...doSrodka(P.get(r.id)) }));
    const po = (k) => reczne.slice().sort((a, b) => a[k] - b[k] || (a.id < b.id ? -1 : 1)).map((e) => e.id).join(',');
    return reczne.length ? po('x') + '|' + po('y') : '';
  }
  function kotwiceZeStalego(lista, staly) {
    const st = prostokatyZ(staly), o = obrys([...st.values()]), kot = new Map();
    for (const r of lista) {
      const p = st.get(r.id);
      if (p && o) { const c = doSrodka(p); kot.set(r.id, [o.w > 0 ? (c.x - o.x) / o.w : 0.5, o.h > 0 ? (c.y - o.y) / o.h : 0.5]); } else kot.set(r.id, [0.5, 0.5]);
    }
    return kot;
  }
  const parametryDrobnych = (d, L = DOMYSLNE) => ({ minPole: L.drobneMinPole, udzial: L.drobneUdzial });
  function zbudujDrzewo({ rzeczy = [], staly = null, grupuj = 'rodzina', grupy = null, okno, miara = 'a28', wagi = null, drobne = null, naglowek = null, nazwyRodzin = null, poprzednie = null, podzial = 'waga', liczby = null, regula = null } = {}) {
    const L = liczbyZ(regula, liczby);
    const W = okno && ok(okno.w) && okno.w > 0 ? okno.w : 1600, H = okno && ok(okno.h) && okno.h > 0 ? okno.h : 1000;
    const lista = rzeczy.slice().sort(wgId);
    if (!lista.length) return { v: 1, korzen: null, podpis: podpisMiejsc(lista, staly) };
    const kot = kotwiceZeStalego(lista, staly);
    const wg = wagi || {};
    const wagaM = new Map(lista.map((r) => [r.id, wagaRzeczy(r, miara, wg[r.id], L)]));
    const wagaId = (id) => wagaM.get(id);
    const { klucz, nazwa, nag } = kluczeGrup(lista, grupuj, grupy, nazwyRodzin);
    const NG = NAGLOWEK(naglowek, L);
    const { minPole, udzial } = parametryDrobnych(drobne, L);
    const pamiec = poprzednie && poprzednie.korzen ? kierunki(poprzednie.korzen) : null;
    const buduj = (wDrobnych) => {
      const dz = new Map();
      for (const r of lista) {
        const k = wDrobnych.has(r.id) ? 'drobne' : klucz.get(r.id);
        if (!dz.has(k)) dz.set(k, { klucz: k, nazwa: k === 'drobne' ? 'drobne' : nazwa.get(k), nag: k === 'drobne' ? true : nag.get(k), ids: [] });
        dz.get(k).ids.push(r.id);
      }
      const sw = lista.filter((r) => !wDrobnych.has(r.id)).reduce((a, r) => a + wagaId(r.id), 0);
      const el = [...dz.values()].sort((a, b) => (a.klucz < b.klucz ? -1 : 1)).map((d) => {
        const wlasna = d.ids.reduce((a, id) => a + wagaId(id), 0);
        // udział drobnych to górna granica, nie przydział (24 XII): dwa projekty bez ruchu dostawały ćwierć okna, bo liczba 25% była pomyślana dla trzystu rzeczy
        const udz = Math.min(udzial, (d.ids.length * Math.max(minPole, 1) * 2.4) / (W * H)), m = d.klucz === 'drobne' && wlasna > 0 && sw > 0 ? (udz * sw) / wlasna : null;
        let cx = 0, cy = 0;
        for (const id of d.ids) { const [x, y] = kot.get(id); cx += x; cy += y; }
        return { klucz: d.klucz, znak: '\u0002' + d.klucz, v: m ? wlasna * m : wlasna, cx: cx / d.ids.length, cy: cy / d.ids.length, d, m };
      });
      return budujCiecia(el, 0, 0, W, H, pamiec, 'D:', (e, D) => {
        const hN = e.d.nag ? wysNaglowka(D.w, D.h, NG) : 0;
        const czl = e.d.ids.map((id) => ({ klucz: id, znak: String(id), v: wagaId(id), cx: kot.get(id)[0], cy: kot.get(id)[1] }));
        const w = budujCiecia(czl, D.x, D.y + hN, D.w, Math.max(0, D.h - hN), pamiec, '', (c) => ({ r: c.klucz }), podzial);
        return { g: e.d.klucz, ...(e.d.nazwa ? { n: e.d.nazwa } : {}), ...(e.d.nag ? {} : { nag: false }), ...(e.m ? { m: e.m } : {}), w };
      }, podzial);
    };
    let korzen;
    const stareDrobne = poprzednie && poprzednie.korzen ? new Set(lisciePod(poprzednie.korzen, 'drobne')) : null;
    if (stareDrobne) {
      // przebudowa: kto był w drobnych, zostaje; nowa rzecz idzie do drobnych tylko, gdy nie jest większa od największej z nich
      const znane = new Set(liscie(poprzednie.korzen));
      const maks = Math.max(-Infinity, ...[...stareDrobne].filter((id) => wagaM.has(id)).map(wagaId));
      korzen = buduj(new Set(lista.filter((r) => stareDrobne.has(r.id) || (!znane.has(r.id) && wagaId(r.id) <= maks)).map((r) => r.id)));
    } else {
      // pierwsza budowa: drobnica dawcy; nagłówki i odstępy zjadają pole, więc gdy najmniejszy osobny kafel wyszedł
      // poniżej progu, drobnica dostaje mniejsze pole i liczy jeszcze raz (najwyżej 12 razy)
      let pole = W * H;
      for (let it = 0; it < 12; it++) {
        const { osobno, wGrupie } = uklad.drobnica(lista, pole, { waga: wagaId, minPole, udzialGrupy: udzial });
        korzen = buduj(new Set(wGrupie));
        const u = ukladCiekly({ drzewo: { korzen }, rzeczy: lista, okno: { w: W, h: H }, miara, wagi: wg, naglowek, liczby: L });
        let min = Infinity;
        for (const id of osobno) { const p = u.prostokaty.get(id); min = Math.min(min, p.w * p.h); }
        if (!(min < minPole) || osobno.length <= 1) break;
        pole *= tnij(min / minPole, 0.5, 0.97);
      }
    }
    return { v: 1, korzen, podpis: podpisMiejsc(lista, staly) };
  }
  // Wagi węzłów (pamięć po tożsamości węzła); rzecz, której nie ma na liście, waży 0 i nie dostaje prostokąta. Mnożnik
  // m przy węźle to waga MIEJSCA: stawia go przestawienie ręką (niżej), żeby kafel wziął pole, na które go puszczono.
  const mnoznik = (n) => (ok(n.m) && n.m > 0 ? n.m : 1);
  function wagiWezlow(poId, miara, wagi, L = DOMYSLNE) {
    const pam = new Map();
    const wg = (n) => {
      if (pam.has(n)) return pam.get(n);
      const v = mnoznik(n) * ('r' in n ? (poId.has(n.r) ? wagaRzeczy(poId.get(n.r), miara, (wagi || {})[n.r], L) : 0) : 'g' in n ? wg(n.w) : wg(n.a) + wg(n.b));
      pam.set(n, v);
      return v;
    };
    return wg;
  }
  // Układ z drzewa: czysty i ciągły względem wag i rozmiaru okna. Przycięcie udziału (jedyne): gdy obie strony cięcia
  // mają wagę, każda dostaje co najmniej min(L/4, minPas) px, gdzie L to długość pola w poprzek cięcia; bez tego rzecz
  // o poprawce 0,2 obok rzeczy o poprawce 6 dostawałaby pas węższy niż odstęp. Strona o wadze 0 (rzeczy już nie ma) nie
  // dostaje nic. Nagłówek dzielnicy rośnie ciągle (rampa wyżej).
  // Od 26 XII najmniejsze pole liczy się z tego, co po danej stronie stoi: tyle, żeby każde imię leżało w poziomie (kafelMinSzer × kafelMinWys na kafel, plus nazwa rodziny).
  // Na jego Starcie FrameMatter i Splat Game Lab miały po 24 px, a jeden kafel 14 px wysokości i żadnego imienia. Gdy na wszystkich nie starcza (potrzeby od 0,75 do 1,25
  // długości), reguła gaśnie płynnie i wracają same wagi. Linia pociągnięta ręką (`reka`) tego nie słucha: wąski z jego ręki zostaje wąski.
  function ukladCiekly({ drzewo = null, regula = null, rzeczy = [], okno, miara = null, wagi = null, odstep: odstepJawny = null, naglowek = null, minPas: minPasJawny = null, postura: jawna = null, poprzedniaPostura = null, liczby = null, nazwyRodzin = null, bezPotrzeb = false } = {}) {
    const W = okno && ok(okno.w) ? okno.w : 0, H = okno && ok(okno.h) ? okno.h : 0;
    const R = regula || {};
    // nazwa rodziny idzie z danych (albo z jego ręki), nie z drzewa: drzewo pamięta tę, z którą powstało, więc zmieniona nazwa stała tu po staremu (24 XII)
    const NR = jakoMapa(nazwyRodzin), nazwaDz = (n) => (/^r:/.test(n.g) && NR.get(n.g.slice(2))) || (n.n ?? (n.g === 'drobne' ? 'drobne' : n.g));
    const L = liczbyZ(R, liczby);
    const odstep = ok(odstepJawny) ? odstepJawny : L.odstep, minPas = ok(minPasJawny) ? minPasJawny : L.minPas;
    const dr = drzewo || (R.drzewa ? R.drzewa[posturaZ({ okno, postura: jawna, poprzedniaPostura, liczby: L })] : null);
    const korzen = dr && ('korzen' in dr) ? dr.korzen : dr;
    const prostokaty = new Map(), komorki = new Map(), dzielnice = [], ciecia = [];
    const wynik = { prostokaty, komorki, dzielnice, ciecia, drobne: [], przeniesione: [], okno: { w: W, h: H } };
    if (!korzen || W <= 0 || H <= 0) return wynik;
    const poId = new Map(rzeczy.map((r) => [r.id, r]));
    const wg = wagiWezlow(poId, miara || R.miara || 'a28', wagi || R.wagi, L);
    const NG = NAGLOWEK(naglowek, L), pamPotrzeb = new Map(), starcza = bezPotrzeb || !(L.kafelMinSzer + L.kafelMinWys > 0) ? 0 : tnij((W * H - 300e3) / 150e3, 0, 1); // na telefonie nie ma z czego dawać: tam rządzą same wagi (te same progi co STALA_MALEGO_OKNA)
    const potrzeba = (n) => { // [szer, wys] najmniejszego pola, w którym każdy po tej stronie ma swoje imię
      if (pamPotrzeb.has(n)) return pamPotrzeb.get(n);
      let v; if (!(wg(n) > 0)) v = [0, 0]; else if ('r' in n) v = [L.kafelMinSzer, L.kafelMinWys]; else if ('g' in n) { const q = potrzeba(n.w); v = [q[0], q[1] + (n.nag === false ? 0 : NG.wys)]; }
      else { const a = potrzeba(n.a), b = potrzeba(n.b); v = n.d === 'x' ? [a[0] + b[0], Math.max(a[1], b[1])] : [Math.max(a[0], b[0]), a[1] + b[1]]; }
      pamPotrzeb.set(n, v); return v;
    };
    const idz = (n, x, y, w, h, sc, dz) => {
      if ('r' in n) {
        if (!poId.has(n.r)) return;
        const g = Math.min(odstep, w / 4, h / 4);
        komorki.set(n.r, { x, y, w, h });
        prostokaty.set(n.r, { x: x + g / 2, y: y + g / 2, w: Math.max(0, w - g), h: Math.max(0, h - g) });
        if (dz) dz.czlonkowie.push(n.r);
        return;
      }
      if ('g' in n) {
        const hN = n.nag === false ? 0 : wysNaglowka(w, h, NG);
        const D = { klucz: n.g, nazwa: nazwaDz(n), prostokat: { x, y, w, h }, naglowek: hN > 0 ? { x, y, w, h: hN } : null, czlonkowie: [], drobne: n.g === 'drobne', obce: [], sciezka: sc };
        dzielnice.push(D);
        idz(n.w, x, y + hN, w, Math.max(0, h - hN), sc + 'w', D);
        return;
      }
      const wa = wg(n.a), wb = wg(n.b), tot = wa + wb;
      let r;
      if (!(wa > 0)) r = 0; else if (!(wb > 0)) r = 1;
      else {
        r = wa / tot;
        const dl = n.d === 'x' ? w : h, os = n.d === 'x' ? 0 : 1;
        if (dl > 0) {
          const p = Math.min(dl / 4, minPas) / dl; r = tnij(r, p, 1 - p);
          const pa = n.reka ? 0 : potrzeba(n.a)[os], pb = n.reka ? 0 : potrzeba(n.b)[os], k = pa + pb > 0 ? starcza * tnij((1.25 - (pa + pb) / dl) / 0.5, 0, 1) : 0;
          r = tnij(r, (pa * k) / dl, 1 - (pb * k) / dl);
        }
      }
      if (n.d === 'x') {
        idz(n.a, x, y, w * r, h, sc + 'a', dz); idz(n.b, x + w * r, y, w * (1 - r), h, sc + 'b', dz);
        ciecia.push({ sciezka: sc, d: 'x', pozycja: x + w * r, region: { x, y, w, h }, udzial: r });
      } else {
        idz(n.a, x, y, w, h * r, sc + 'a', dz); idz(n.b, x, y + h * r, w, h * (1 - r), sc + 'b', dz);
        ciecia.push({ sciezka: sc, d: 'y', pozycja: y + h * r, region: { x, y, w, h }, udzial: r });
      }
    };
    idz(korzen, 0, 0, W, H, '', null);
    for (const D of dzielnice) {
      D.czlonkowie.sort((a, b) => (String(a) < String(b) ? -1 : 1));
      if (D.klucz.startsWith('r:')) D.obce = D.czlonkowie.filter((id) => 'r:' + kluczRodziny(poId.get(id)) !== D.klucz);
      if (D.drobne) wynik.drobne.push(...D.czlonkowie);
      wynik.przeniesione.push(...D.obce);
    }
    dzielnice.sort((a, b) => (a.klucz < b.klucz ? -1 : 1));
    wynik.drobne.sort(); wynik.przeniesione.sort();
    return wynik;
  }

  // --- drzewo w regule: kiedy powstaje, kiedy się odbudowuje, jak przyjmuje nowe rzeczy ----------------------------------
  const wezel = (korzen, sciezka) => { let n = korzen; for (const c of sciezka || '') { if (!n) return null; n = c === 'a' ? n.a : c === 'b' ? n.b : n.w; } return n || null; };
  function bez(n, id) {
    if (!n) return null;
    if ('r' in n) return n.r === id ? null : n;
    if ('g' in n) { const w = bez(n.w, id); return w ? (w === n.w ? n : { ...n, w }) : null; }
    const a = bez(n.a, id), b = bez(n.b, id);
    if (!a) return b; if (!b) return a;
    return a === n.a && b === n.b ? n : { ...n, a, b };
  }
  const obok = (stary, nowy, strona) => (strona === 'e' ? { d: 'x', a: stary, b: nowy } : strona === 'w' ? { d: 'x', a: nowy, b: stary } : strona === 's' ? { d: 'y', a: stary, b: nowy } : { d: 'y', a: nowy, b: stary });
  function podmien(n, cel, nowy) {
    if (n === cel) return nowy;
    if (!n || 'r' in n) return n;
    if ('g' in n) { const w = podmien(n.w, cel, nowy); return w === n.w ? n : { ...n, w }; }
    const a = podmien(n.a, cel, nowy), b = podmien(n.b, cel, nowy);
    return a === n.a && b === n.b ? n : { ...n, a, b };
  }
  const znajdzLisc = (n, id) => { if (!n) return null; if ('r' in n) return n.r === id ? n : null; if ('g' in n) return znajdzLisc(n.w, id); return znajdzLisc(n.a, id) || znajdzLisc(n.b, id); };
  const dzielnicaZ = (n, id) => { if (!n || 'r' in n) return null; if ('g' in n) return znajdzLisc(n.w, id) ? n : null; return dzielnicaZ(n.a, id) || dzielnicaZ(n.b, id); };
  // Nowe rzeczy partią (runda 3): jeden układ istniejącego drzewa, potem każda nowa rzecz idzie do najbliższej (środki
  // stanu stałego) istniejącej rzeczy ze swojej rodziny; komórka sąsiada dzieli się między niego i wszystkie jego nowe
  // rzeczy nadmuchaniem z miejsca (ten sam budujCiecia), więc pojedyncza nowa rzecz staje po tej stronie, po której leży
  // w stanie stałym. Rodziny jeszcze nie ma: nowa dzielnica obok dzielnicy najbliższej rzeczy. Rzeczy, której już nie ma,
  // liść znika, a jego pole bierze sąsiad. Nic poza tym się nie zmienia.
  // W trybie 'miejsca' partia większa niż prog (ułamek liczby rzeczy, domyślnie 0,25; regula.progPrzebudowy albo
  // kontekst.progPrzebudowy) przebudowuje drzewo od nowa (z pamięcią kierunków). W trybie 'reka' nigdy.
  function dopasujDrzewo(drzewo, { rzeczy = [], staly = null, okno, grupuj = 'rodzina', grupy = null, miara = 'a28', wagi = null, drobne = null, naglowek = null, nazwyRodzin = null, z = 'miejsca', progPrzebudowy = null, podzial = 'waga', liczby = null } = {}) {
    const L = liczbyZ(null, liczby);
    if (!drzewo) return drzewo;
    const ids = new Set(rzeczy.map((r) => r.id));
    let k = drzewo.korzen;
    for (const id of liscie(k)) if (!ids.has(id)) k = bez(k, id);
    const jest = new Set(liscie(k));
    const lista = rzeczy.slice().sort(wgId);
    const nowe = lista.filter((r) => !jest.has(r.id));
    if (!nowe.length) return k === drzewo.korzen ? drzewo : { ...drzewo, korzen: k };
    const prog = ok(progPrzebudowy) && progPrzebudowy >= 0 ? progPrzebudowy : L.progPrzebudowy;
    if (!k || (z !== 'reka' && nowe.length > prog * lista.length)) {
      return zbudujDrzewo({ rzeczy: lista, staly, grupuj, grupy, okno, miara, wagi, drobne, naglowek, nazwyRodzin, podzial, liczby: L, poprzednie: k ? { ...drzewo, korzen: k } : null });
    }
    const st = prostokatyZ(staly), poId = new Map(lista.map((r) => [r.id, r]));
    const kot = kotwiceZeStalego(lista, staly);
    const srodekSt = (id) => (st.has(id) ? doSrodka(st.get(id)) : null);
    const nazwyR = jakoMapa(nazwyRodzin);
    const wg = wagi || {};
    const el = (id) => ({ klucz: id, znak: String(id), v: wagaRzeczy(poId.get(id), miara, wg[id], L), cx: kot.get(id)[0], cy: kot.get(id)[1] });
    const u = ukladCiekly({ drzewo: { korzen: k }, rzeczy: lista.filter((r) => jest.has(r.id)), okno, miara, wagi, naglowek, liczby: L });
    const rodzina = (r) => (grupuj === 'rodzina' ? (r.luzem ? 'luzem:' + r.id : kluczRodziny(r)) : '*');
    const wRodzinie = new Map();
    for (const id of [...jest].sort()) { const f = rodzina(poId.get(id)); if (!wRodzinie.has(f)) wRodzinie.set(f, []); wRodzinie.get(f).push(id); }
    const najblizszy = (kandydaci, c) => {
      let naj = null;
      for (const id of kandydaci) {
        const s = srodekSt(id), d = c && s ? Math.hypot(s.x - c.x, s.y - c.y) : 0;
        if (!naj || d < naj.d - 1e-9) naj = { id, d };
      }
      return naj && naj.id;
    };
    // na planszy ułożonej ręką kilka nowych rzeczy dzieli się polem sąsiada, a reszta stoi (duża partia dalej bierze swoje pole wagą)
    const wgD = z === 'reka' && nowe.length <= prog * lista.length ? wagiWezlow(poId, miara, wg, L) : null, stoi = (nowy, stary) => (wgD ? oWadze(nowy, wgD(stary), wgD) : nowy);
    const doSasiada = new Map(), noweRodziny = new Map();
    for (const r of nowe) {
      const swoi = wRodzinie.get(rodzina(r));
      if (swoi && swoi.length) { const cel = najblizszy(swoi, srodekSt(r.id)); if (!doSasiada.has(cel)) doSasiada.set(cel, []); doSasiada.get(cel).push(r.id); }
      else { const f = rodzina(r); if (!noweRodziny.has(f)) noweRodziny.set(f, []); noweRodziny.get(f).push(r.id); }
    }
    for (const [cel, nowi] of [...doSasiada].sort(([a], [b]) => (String(a) < String(b) ? -1 : 1))) {
      const c = u.komorki.get(cel) || { x: 0, y: 0, w: 1, h: 1 };
      const stary = znajdzLisc(k, cel), pod = budujCiecia([cel, ...nowi].map(el), c.x, c.y, c.w, c.h, null, '', (e) => (e.klucz === cel ? stary : { r: e.klucz }), podzial);
      k = podmien(k, stary, stoi(pod, stary));
    }
    for (const [f, nowi] of [...noweRodziny].sort(([a], [b]) => (a < b ? -1 : 1))) {
      let cx = 0, cy = 0, n = 0;
      for (const id of nowi) { const s = srodekSt(id); if (s) { cx += s.x; cy += s.y; n++; } }
      const c = n ? { x: cx / n, y: cy / n } : null;
      const cel = najblizszy([...jest].sort(), c);
      const D = dzielnicaZ(k, cel), Dp = u.dzielnice.find((x) => x.klucz === D.g);
      const P = Dp ? Dp.prostokat : { x: 0, y: 0, w: 1, h: 1 };
      const pion = P.w >= P.h, s = srodekSt(cel);
      const strona = pion ? (c && s && c.x < s.x ? 'w' : 'e') : (c && s && c.y < s.y ? 'n' : 's');
      const pole = pion ? { ...P, w: P.w / 2 } : { ...P, h: P.h / 2 };
      const w = budujCiecia(nowi.map(el), pole.x, pole.y, pole.w, pole.h, null, '', (e) => ({ r: e.klucz }), podzial);
      const nowa = grupuj === 'nic' || /^luzem:/.test(f) ? { g: grupuj === 'nic' ? '*' : f, nag: false, w } : { g: 'r:' + f, n: nazwyR.get(f) || f || 'Bez rodziny', w };
      k = podmien(k, D, stoi(obok(D, nowa, strona), D));
    }
    return { ...drzewo, korzen: k };
  }
  // Postura z histerezą: z poziomu na pion dopiero, gdy szer/wys < 0,9; z pionu na poziom dopiero, gdy > 1,1. Bez
  // poprzedniej: poziom, gdy okno szersze niż wyższe. kontekst.postura (jawna) wygrywa.
  const posturaZ = (k) => (k && (k.postura === 'poziom' || k.postura === 'pion') ? k.postura : postura(k && k.okno, k && k.poprzedniaPostura, k && k.liczby ? liczbyZ(null, k.liczby) : null));
  // Drzewo dla bieżącej postury: buduje brakujące, w trybie 'miejsca' przebudowuje po zmianie porządku położeń z ręki
  // (węzły o tym samym zbiorze liści zachowują kierunek), w trybie 'reka' nie rusza; potem przyjmuje nowe i znikłe rzeczy.
  // Zwraca {regula (nowa, gdy drzewo się zmieniło), drzewo, postura}.
  const opcjeReguly = (R, kontekst) => ({
    ...kontekst, grupuj: R.grupuj || 'rodzina', miara: R.miara || kontekst.miara || 'a28', wagi: R.wagi || null, drobne: R.drobne || null,
    podzial: R.podzial === 'liczba' ? 'liczba' : 'waga', z: R.z === 'reka' ? 'reka' : 'miejsca',
    liczby: liczbyZ(R, kontekst.progPrzebudowy != null && !(R.liczby && 'progPrzebudowy' in R.liczby) && !ok(R.progPrzebudowy) ? { progPrzebudowy: kontekst.progPrzebudowy } : null, kontekst.okno),
    progPrzebudowy: null,
  });
  // „w "start" bez rodziny, też jest jebana rodziną, grupą sklejona ze sobą” (24 XII, 18:15). Kto nie ma rodziny, jest osobną dzielnicą bez nazwy i tacy. Drzewa zapisane wcześniej
  // trzymały ich w jednej „Bez rodziny”: rozkleja się ją w miejscu, każdy zostaje tam, gdzie był. Tak samo rozchodzą się dwaj luźni, których ręka postawiła obok siebie.
  function rozklej(n, bezR, wLuz = (x) => ('r' in x ? { g: 'luzem:' + x.r, nag: false, w: { r: x.r }, ...(mnoznik(x) !== 1 ? { m: mnoznik(x) } : {}) } : { ...x, a: wLuz(x.a), b: wLuz(x.b) })) {
    if (!n || 'r' in n) return n;
    if (!('g' in n)) { const a = rozklej(n.a, bezR), b = rozklej(n.b, bezR); return a === n.a && b === n.b ? n : { ...n, a, b }; }
    if (/^luzem:/.test(n.g) ? 'r' in n.w && n.g === 'luzem:' + n.w.r : !bezR.has(n.g)) return n;
    const w = wLuz(n.w); return mnoznik(n) === 1 ? w : { ...w, m: mnoznik(w) * mnoznik(n) };
  }
  // Rozklejeni w miejscu zostawali jednak w tym samym ciasnym słupku: na jego Starcie „Jaskinia” miała 22 px szerokości i 575 wysokości (24 XII, 20:43, żywy adres).
  // Blok = największe poddrzewo z samych luźnych. Gdy ktoś w nim jest paskiem, blok kroi się od nowa na pola możliwie bliskie kafla (wagi zostają, najlżejszy dostaje co najmniej
  // połowę średniej), a za wąski poszerza się kosztem sąsiada obok. Kto nie jest paskiem, tego się nie rusza, więc to, co ułożyła ręka, stoi.
  const POLE_MIN = 76, BLOK_MIN = 132; // px: węższy kafel nie mieści nawet krótkiego imienia; w bloku ma się zmieścić imię i data
  const pasek = (r) => Math.min(r.w, r.h) < POLE_MIN && Math.max(r.w, r.h) > 3.2 * Math.min(r.w, r.h);
  function kroj(el, w, h) { // el: [{n, u}] w kolejności z planszy; dzieli dłuższy bok, za każdym razem tam, gdzie wychodzą najbardziej kwadratowe pola
    if (el.length === 1) return { n: el[0].n, zle: Math.max(w / h, h / w) * Math.max(1, 96 / w) ** 1.5 * Math.max(1, 48 / h) ** 1.5 }; // imię czyta się w poziomie, więc wąski kafel jest gorszy niż niski
    const tot = el.reduce((a, e) => a + e.u, 0); let naj = null;
    for (const d of w >= h * 1.15 ? ['x', 'y'] : h >= w * 1.15 ? ['y', 'x'] : ['x', 'y']) for (let i = 1; i < el.length; i++) {
      const A = el.slice(0, i), B = el.slice(i), f = A.reduce((a, e) => a + e.u, 0) / tot, a = kroj(A, d === 'x' ? w * f : w, d === 'y' ? h * f : h), b = kroj(B, d === 'x' ? w * (1 - f) : w, d === 'y' ? h * (1 - f) : h), zle = Math.max(a.zle, b.zle);
      if (!naj || zle < naj.zle - 1e-9) naj = { zle, d, f, a: a.n, b: b.n };
    }
    return { n: { d: naj.d, a: naj.a, b: naj.b, f: naj.f }, zle: naj.zle };
  }
  const zUdzialami = (n, W, wg) => { if ('r' in n || 'g' in n) return oWadze(n, W, wg); const { f, ...k } = n; return { ...k, a: zUdzialami(n.a, W * f, wg), b: zUdzialami(n.b, W * (1 - f), wg) }; };
  function bezPaskow(korzen, kontekst, wg) {
    const u = ukladCiekly({ ...kontekst, drzewo: { korzen }, bezPotrzeb: true }), luzny = (n) => ('r' in n ? false : 'g' in n ? /^luzem:/.test(n.g) : luzny(n.a) && luzny(n.b)), zbierz = (n, out = []) => { if ('g' in n) out.push(n); else { zbierz(n.a, out); zbierz(n.b, out); } return out; };
    const zReki = (n) => !('g' in n) && !('r' in n) && (!!n.reka || zReki(n.a) || zReki(n.b)), pole = (n) => { const R = liscie(n).map((id) => u.komorki.get(id)).filter(Boolean); return R.length ? obrys(R) : null; };
    const idz = (n) => {
      if (!n || 'r' in n || 'g' in n) return n;
      const boki = [n.a, n.b].map((x) => { if (!('g' in x) && !luzny(x)) return idz(x); if (!luzny(x)) return x; const L = zbierz(x), P = pole(x), R = L.map((q) => u.komorki.get(liscie(q)[0])).filter(Boolean); if (!P || L.length > 7 || zReki(x) || !R.some(pasek)) return x;
        // sam jeden pasek poszerza się niżej; blok kroi się w polu, które za chwilę dostanie
        const w = n.d === 'x' ? Math.max(P.w, BLOK_MIN) : P.w, h = n.d === 'y' ? Math.max(P.h, POLE_MIN) : P.h, sr = L.reduce((a, q) => a + wg(q), 0) / L.length, el = L.map((q, i) => ({ n: q, u: Math.max(wg(q), sr / 2), i })).sort((a, b) => { const p = u.komorki.get(liscie(a.n)[0]), q = u.komorki.get(liscie(b.n)[0]); return Math.abs(p.y - q.y) > 8 ? p.y - q.y : p.x - q.x; });
        return L.length > 1 ? oWadze(zUdzialami(kroj(el, w, h).n, wg(x), wg), wg(x), wg) : x; });
      let k = boki[0] === n.a && boki[1] === n.b ? n : { ...n, a: boki[0], b: boki[1] };
      const cale = n.reka ? null : pole(n); if (!cale) return k;
      for (const [s, t2] of [['a', 'b'], ['b', 'a']]) { // za wąski blok obok kogoś, kto ma z czego oddać
        const x = n[s], P = luzny(x) && pole(x), dl = n.d === 'x' ? cale.w : cale.h, ma = P && (n.d === 'x' ? P.w : P.h), chce = n.d === 'x' ? BLOK_MIN : POLE_MIN;
        if (!P || !(ma < chce) || !zbierz(x).some((q) => { const r = u.komorki.get(liscie(q)[0]); return r && pasek(r); }) || dl < 4 * chce) continue;
        const W = wg(k.a) + wg(k.b), f = chce / dl; k = { ...k, [s]: oWadze(k[s], f * W, wg), [t2]: oWadze(k[t2], (1 - f) * W, wg) }; break;
      }
      return k;
    };
    return idz(korzen);
  }
  const bezLuznych = (d, rzeczy, grupuj, kontekst = null) => {
    if (!d || grupuj !== 'rodzina') return d; const L = (rzeczy || []).filter((r) => r.luzem); if (!L.length) return d; let k = rozklej(d.korzen, new Set(L.map((r) => 'r:' + kluczRodziny(r))));
    if (kontekst && kontekst.okno && kontekst.okno.w >= 560 && kontekst.okno.h >= 360) k = bezPaskow(k, kontekst, wagiWezlow(new Map((rzeczy || []).map((r) => [r.id, r])), kontekst.miara, kontekst.wagi, kontekst.liczby));
    return k === d.korzen ? d : { ...d, korzen: k };
  };
  function drzewoDla(regula, kontekst = {}) {
    const R = regula || {};
    const opcje = opcjeReguly(R, kontekst);
    const P = posturaZ({ ...kontekst, liczby: opcje.liczby }), dz = R.drzewa || {};
    let d = bezLuznych(dz[P], kontekst.rzeczy, opcje.grupuj);
    if (!d) d = zbudujDrzewo(opcje);
    else if (R.z !== 'reka' && kontekst.staly && podpisMiejsc((kontekst.rzeczy || []).slice().sort(wgId), kontekst.staly) !== d.podpis) d = zbudujDrzewo({ ...opcje, poprzednie: d });
    const ids = (kontekst.rzeczy || []).map((r) => r.id).sort().join('\u0001');
    if (liscie(d.korzen).sort().join('\u0001') !== ids) d = dopasujDrzewo(d, opcje);
    d = bezLuznych(d, kontekst.rzeczy, opcje.grupuj, opcje); // na końcu, gdy każdy już stoi: nikt luźny nie zostaje paskiem
    return { regula: d === dz[P] ? R : { ...R, drzewa: { ...dz, [P]: d } }, drzewo: d, postura: P };
  }
  function stanCiekly(regula, kontekst = {}) {
    const { regula: R, drzewo, postura: P } = drzewoDla(regula, kontekst);
    return { regula: R, postura: P, uklad: ukladCiekly({ ...kontekst, drzewo, miara: R.miara || kontekst.miara, wagi: R.wagi, liczby: liczbyZ(R, null, kontekst.okno) }) };
  }
  function dopasujDoRzeczy(regula, rzeczy, staly, kontekst = {}) {
    const R = regula || {};
    if (!R.drzewa) return R;
    const drzewa = {};
    const ok2 = kontekst.okno || { w: 1600, h: 1000 };
    const P0 = posturaZ({ ...kontekst, okno: ok2, liczby: liczbyZ(R) });
    for (const [P, d] of Object.entries(R.drzewa)) {
      const okno = P0 === P ? ok2 : { w: ok2.h, h: ok2.w };
      drzewa[P] = dopasujDrzewo(bezLuznych(d, rzeczy, R.grupuj || 'rodzina'), { ...opcjeReguly(R, kontekst), rzeczy, staly, okno });
    }
    return { ...R, drzewa };
  }
  // Rodziny z jego ręki (24 XII 2026): regula.rodziny = {rzecz: klucz rodziny}, regula.nazwy = {klucz rodziny: nazwa}. Rodzina z danych jest propozycją
  // agentów, jego wybór ją zastępuje w obu stanach naraz, bo model dostaje już zmienione dane. Rodzina, w której nikogo nie ma, znika sama.
  function rodzinyZReki({ rzeczy = [], rodziny = [] } = {}, regula = null) {
    const obiekt = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), R = obiekt(regula && regula.rodziny), N = obiekt(regula && regula.nazwy);
    const nazwa = (k, d) => { const n = Object.hasOwn(N, k) && typeof N[k] === 'string' ? N[k].trim().slice(0, 60) : ''; return n || d; };
    const rz = rzeczy.map((r) => { const k = Object.hasOwn(R, r.id) && typeof R[r.id] === 'string' ? R[r.id] : null, z = r.rodzina || ''; return k != null && k !== z ? { ...r, rodzina: k, rodzinaZDanych: z } : r; });
    const znane = new Map(rodziny.map((f) => [String(f.id), { ...f, nazwa: nazwa(String(f.id), f.nazwa) }]));
    for (const r of rz) { const k = String(r.rodzina || ''); if (!znane.has(k) && (k || nazwa('', ''))) znane.set(k, { id: k, nazwa: nazwa(k, k || 'Bez rodziny') }); }
    return { rzeczy: rz, rodziny: [...znane.values()] };
  }
  // Stan stały z ramkami rodzin: do której rodziny należy rzecz, którą niesie ręka (24 XII, z jego nagrania: ramka ciągnęła się za kaflem przez pół ekranu, wjeżdżała na sąsiednią
  // rodzinę, a kafla nie dało się wyjąć). Wchodzi tam, gdzie leży jej środek; wychodzi, gdy odsunie się od reszty swoich dalej niż `prog` i dalej, niż była, więc drgnięcie przy
  // swoich niczego nie zmienia. Rodzina niesiona w całości zostaje rodziną, a ostatni w rodzinie nie ma od kogo odejść. Oddaje tylko zmiany: id -> klucz, '' = poza rodzinami.
  function rodzinaWRece({ rodzina, prostokaty, przed, niesione, marg = 8, prog = 48 }) {
    const wynik = new Map(), inni = new Map(), niesie = new Set(niesione);
    for (const [id, r] of prostokaty) { const k = niesie.has(id) ? '' : rodzina(id); if (!k) continue; if (!inni.has(k)) inni.set(k, []); inni.get(k).push(r); }
    const ramki = new Map([...inni].map(([k, L]) => [k, powieksz(obrys(L), marg)])), wSrodku = (F, r) => { const c = doSrodka(r); return c.x >= F.x && c.x <= F.x + F.w && c.y >= F.y && c.y <= F.y + F.h; };
    for (const id of niesie) {
      const r = prostokaty.get(id), swoja = rodzina(id) || ''; if (!r || (swoja && ramki.has(swoja) && wSrodku(ramki.get(swoja), r))) continue;
      const pod = [...ramki].filter(([k, F]) => k !== swoja && wSrodku(F, r)).sort((a, b) => a[1].w * a[1].h - b[1].w * b[1].h)[0]; if (pod) { wynik.set(id, pod[0]); continue; }
      const F = ramki.get(swoja), p = przed && przed.get(id); if (!F) continue;
      if (luka(r, F) > Math.max(prog, 0.35 * Math.min(r.w, r.h)) && luka(r, F) > (p ? luka(p, F) : 0) + prog / 2) wynik.set(id, '');
    }
    return wynik;
  }
  // Rzecz zmieniła rodzinę: z drzew obu postur schodzi jej liść, a zwykłe przyjmowanie nowych rzeczy (dopasujDrzewo) stawia ją przy nowej rodzinie; reszta stoi.
  // Z `kontekst` (ruch zrobiony ręką w mozaice) puste pole bierze ten, kto przy nim stał, a plansza jest odtąd ułożona ręką. Bez niego pola całej planszy liczą się
  // od nowa z wag: jeden kafel wrzucony do małej rodziny przestawiał wszystkie dwadzieścia siedem pozostałych (24 XII, próba z CI na innym ziarnie).
  function wyjmijZDrzew(regula, ids, kontekst = null) {
    const R = regula || {};
    if (!R.drzewa) return R;
    const drzewa = {}, wg = kontekst ? wagiZ(R, kontekst) : null;
    for (const [P, d] of Object.entries(R.drzewa)) { let k = d && d.korzen; for (const id of ids) { const L = k && znajdzLisc(k, id); if (L) k = wg ? wyjmij(k, L, wg) : bez(k, id); } if (k) drzewa[P] = { ...d, korzen: k }; }
    return { ...R, ...(wg ? { z: 'reka' } : {}), drzewa };
  }
  function nadmuchajOdNowa(regula, kontekst = {}) {
    const R = { ...(regula || {}), z: 'miejsca' };
    delete R.drzewa;
    return drzewoDla(R, kontekst).regula;
  }
  function bezPoprawek(regula, id) {
    const R = { ...(regula || {}) };
    // waga miejsca (m) schodzi z rzeczy, a bez id ze wszystkiego poza dzielnicą drobnych, która ma ją z budowy
    const zdejmij = (n) => { if (!n) return n; const { m, ...k } = n, w = 'r' in n ? k : 'g' in n ? { ...k, w: zdejmij(n.w) } : { ...k, a: zdejmij(n.a), b: zdejmij(n.b) }; return m !== undefined && ('r' in n ? id !== undefined && n.r !== id : id !== undefined || n.g === 'drobne') ? { ...w, m } : w; };
    if (R.drzewa) R.drzewa = Object.fromEntries(Object.entries(R.drzewa).map(([P, d]) => [P, d && d.korzen ? { ...d, korzen: zdejmij(d.korzen) } : d]));
    if (id === undefined) { delete R.wagi; return R; }
    if (R.wagi) { const w = { ...R.wagi }; delete w[id]; R.wagi = w; }
    return R;
  }

  // --- ręka w stanie ciekłym ---------------------------------------------------------------------------------------
  const zawiera = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  // Linia cięcia pod wskaźnikiem (najbliższa w odległości prog px; przy remisie głębsza). Kursor z kierunku.
  function ciecieW(uklad, punkt, prog = null, regula = null) {
    if (!uklad || !punkt) return null;
    if (!ok(prog)) prog = liczbyZ(regula).progLinii;
    let naj = null;
    for (const c of uklad.ciecia || []) {
      const R = c.region;
      const wzdluz = c.d === 'x' ? punkt.y >= R.y && punkt.y <= R.y + R.h : punkt.x >= R.x && punkt.x <= R.x + R.w;
      if (!wzdluz) continue;
      const odl = Math.abs((c.d === 'x' ? punkt.x : punkt.y) - c.pozycja);
      if (odl > prog) continue;
      if (!naj || odl < naj.odl - 1e-9 || (Math.abs(odl - naj.odl) <= 1e-9 && c.sciezka.length > naj.sciezka.length)) naj = { ...c, odl };
    }
    return naj && { sciezka: naj.sciezka, d: naj.d, pozycja: naj.pozycja, region: naj.region, udzial: naj.udzial, kursor: naj.d === 'x' ? 'col-resize' : 'row-resize' };
  }
  // Linie pod ręką (24 XII 2026, Opus czatu): linia wprost, jak dotąd, albo brzeg kafla chwycony od środka (brzegKafla px), a w rogu kafla obie naraz, jak w rogu
  // okna. Do tego dnia róg niósł kafel: kto chciał go powiększyć, zamieniał go z sąsiadem (obca ręka). Oddaje jedną albo dwie linie, zewnętrzną pierwszą.
  function linieW(uklad, punkt, regula = null) {
    const wprost = ciecieW(uklad, punkt, null, regula), L = liczbyZ(regula), G = L.odstep + 1, pas = L.brzegKafla;
    if (!uklad || !punkt || !ok(punkt.x) || !ok(punkt.y)) return { linie: [], kursor: null };
    const naj = (d, od, dO) => {
      let w = null; const tu = d === 'x' ? punkt.x : punkt.y;
      for (const c of uklad.ciecia || []) {
        const R = c.region; if (c.d !== d || c.pozycja < od || c.pozycja > dO || !(d === 'x' ? punkt.y >= R.y && punkt.y <= R.y + R.h : punkt.x >= R.x && punkt.x <= R.x + R.w)) continue;
        const o = Math.abs(tu - c.pozycja); if (!w || o < w.o - 1e-9 || (Math.abs(o - w.o) <= 1e-9 && c.sciezka.length > w.c.sciezka.length)) w = { c, o };
      }
      return w && { sciezka: w.c.sciezka, d, pozycja: w.c.pozycja, region: w.c.region, udzial: w.c.udzial, kursor: d === 'x' ? 'col-resize' : 'row-resize' };
    };
    let r = null; for (const [, p] of uklad.prostokaty || []) if (zawiera(p, punkt)) { r = p; break; }
    // brzeg, przy którym jest ręka: -1 początek kafla, 1 koniec; mały kafel zostawia środek do niesienia
    const przy = (tu, od, dl) => { const b = Math.min(pas, dl / 5); return tu - od < b ? -1 : od + dl - tu < b ? 1 : 0; };
    const bx = r ? przy(punkt.x, r.x, r.w) : 0, by = r ? przy(punkt.y, r.y, r.h) : 0;
    // kafel pod samą nazwą rodziny: nad jego górnym brzegiem stoi jeszcze nazwa, a linia dopiero nad nią
    const nadNim = r && by < 0 ? (uklad.dzielnice || []).find((D) => D.naglowek && zawiera(D.prostokat, punkt) && Math.abs(r.y - D.naglowek.y - D.naglowek.h) <= G) : null;
    const z = (d, b, od, dl) => (r ? (b ? naj(d, (b < 0 ? od : od + dl) - G - (d === 'y' && nadNim ? nadNim.naglowek.h : 0), (b < 0 ? od : od + dl) + G) : null) : naj(d, (d === 'x' ? punkt.x : punkt.y) - pas, (d === 'x' ? punkt.x : punkt.y) + pas));
    const x = wprost && wprost.d === 'x' ? wprost : z('x', bx, r && r.x, r && r.w), y = wprost && wprost.d === 'y' ? wprost : z('y', by, r && r.y, r && r.h);
    // w szczelinie druga linia liczy się tylko przy skrzyżowaniu z tą, nad którą ręka stoi wprost
    const linie = (r || wprost ? [x, y] : []).filter(Boolean).sort((a, b) => a.sciezka.length - b.sciezka.length);
    return { linie, kursor: linie.length === 2 ? (bx * by < 0 ? 'nesw-resize' : 'nwse-resize') : linie.length ? linie[0].kursor : null };
  }
  const udzialZPunktu = (ciecie, punkt) => tnij(ciecie.d === 'x' ? (punkt.x - ciecie.region.x) / ciecie.region.w : (punkt.y - ciecie.region.y) / ciecie.region.h, 0, 1);
  // Mnożniki liścia: iloczyn m dzielnic między węzłem a liściem (żeby wyrównać sumę co do bitu).
  function mnoznikiLisci(n, m = 1, out = new Map()) {
    if (!n) return out;
    const k = m * mnoznik(n);
    if ('r' in n) out.set(n.r, k);
    else if ('g' in n) mnoznikiLisci(n.w, k, out);
    else { mnoznikiLisci(n.a, k, out); mnoznikiLisci(n.b, k, out); }
    return out;
  }
  // Linia idzie za ręką: poprawki liści strony a razy r'/r, strony b razy (1 − r')/(1 − r). Suma wag węzła zostaje
  // (wyrównana co do bitu na jednym liściu strony b), więc przodkowie i reszta okna stoją. Granica poprawki jednej rzeczy
  // 0,2–6: gdy blokuje, linia staje na granicy.
  function przesunCiecie(regula, sciezka, nowyUdzial, kontekst = {}) {
    const { regula: R0, drzewo, postura: P0 } = drzewoDla(regula, kontekst);
    const n = drzewo && wezel(drzewo.korzen, sciezka);
    if (!n || !('d' in n) || !ok(nowyUdzial)) return R0;
    const miara = R0.miara || kontekst.miara || 'a28';
    const poId = new Map((kontekst.rzeczy || []).map((r) => [r.id, r]));
    const wagi = { ...(R0.wagi || {}) };
    const L = liczbyZ(R0, null, kontekst.okno);
    const wg = wagiWezlow(poId, miara, wagi, L);
    const wa = wg(n.a), wb = wg(n.b), tot = wa + wb;
    if (!(wa > 0) || !(wb > 0)) return R0;
    const r = wa / tot;
    const strona = (x) => [...mnoznikiLisci(x)].filter(([id]) => poId.has(id));
    const A = strona(n.a), B = strona(n.b);
    const p = (id) => poprawkaWagi(wagi[id], L);
    const zakres = (S) => [Math.max(...S.map(([id]) => L.wagaMin / p(id))) * (1 + 1e-12), Math.min(...S.map(([id]) => L.wagaMax / p(id))) * (1 - 1e-12)];
    const [loA, hiA] = zakres(A), [loB, hiB] = zakres(B);
    const od = Math.max(r * loA, 1 - (1 - r) * hiB), dO = Math.min(r * hiA, 1 - (1 - r) * loB);
    const r2 = tnij(nowyUdzial, Math.min(od, r), Math.max(dO, r));
    const fa = r2 / r, fb = (1 - r2) / (1 - r);
    for (const [id] of A) wagi[id] = p(id) * fa;
    for (const [id] of B) wagi[id] = p(id) * fb;
    // Wyrównanie sumy węzła co do bitu (inaczej przodkowie ruszyliby się o ułamek ulp): próbujemy poprawić jeden liść
    // (12 najcięższych, obie strony) o różnicę i do 64 ulp wokół, aż suma węzła będzie dokładnie dawna.
    const sumaW = () => { const w = wagiWezlow(poId, miara, wagi, L); return w(n.a) + w(n.b); }; // bez mnożnika samego węzła: tak liczone jest tot
    if (sumaW() !== tot) {
      const kandydaci = [...B, ...A].sort((x, y) => wagaRzeczy(poId.get(y[0]), miara, wagi[y[0]], L) * y[1] - wagaRzeczy(poId.get(x[0]), miara, wagi[x[0]], L) * x[1] || (String(x[0]) < String(y[0]) ? -1 : 1));
      szukaj: for (const [id, m] of kandydaci.slice(0, 12)) {
        const p0 = wagi[id], baza = wagaRzeczy(poId.get(id), miara, 1, L) * m;
        let srodek = p0 + (tot - sumaW()) / baza;
        const proby = [srodek];
        let g = srodek, d = srodek;
        for (let k = 0; k < 64; k++) { g = nextUp(g); d = nextDown(d); proby.push(g, d); }
        for (const q of proby) {
          if (!(q >= L.wagaMin && q <= L.wagaMax)) continue;
          wagi[id] = q;
          if (sumaW() === tot) break szukaj;
        }
        wagi[id] = p0;
      }
    }
    // linia pociągnięta ręką jest jego: kto przez nią jest wąski, zostaje wąski (bezPaskow go nie poprawia)
    return { ...R0, z: 'reka', wagi, ...(n.reka ? {} : { drzewa: { ...R0.drzewa, [P0]: { ...drzewo, korzen: podmien(drzewo.korzen, n, { ...n, reka: 1 }) } } }) };
  }
  const f64 = new Float64Array(1), u64 = new BigInt64Array(f64.buffer);
  const nextUp = (x) => { f64[0] = x; u64[0] += 1n; return f64[0]; };
  const nextDown = (x) => { f64[0] = x; u64[0] -= 1n; return f64[0]; };
  // Strefa upuszczenia nad celem: pasy brzegowe po 25%, środek reszta; w rogu wygrywa bliższy brzeg.
  function strefaUpuszczenia(p, punkt, regula = null) {
    const pas = liczbyZ(regula).strefaBrzeg;
    const fx = p.w > 0 ? (punkt.x - p.x) / p.w : 0.5, fy = p.h > 0 ? (punkt.y - p.y) / p.h : 0.5;
    const brzegi = [['w', fx], ['e', 1 - fx], ['n', fy], ['s', 1 - fy]].filter(([, v]) => v < pas).sort((a, b) => a[1] - b[1]);
    return brzegi.length ? brzegi[0][0] : 'srodek';
  }
  // Cel i strefa upuszczenia liczone z ZAMROŻONEGO układu sprzed chwytu (runda 3): podgląd płynie, a ten sam punkt
  // zawsze wskazuje ten sam cel, więc nic nie migocze. null: punkt poza komórkami, nad własną komórką niesionej albo
  // nad rzeczą, której nie ma w układzie.
  function celUpuszczenia(ukladSprzedChwytu, punkt, idNiesionej, regula = null) {
    if (!ukladSprzedChwytu || !punkt || !ok(punkt.x) || !ok(punkt.y)) return null;
    let cel = null;
    for (const [id, p] of ukladSprzedChwytu.komorki) if (zawiera(p, punkt) && (cel == null || String(id) < String(cel))) cel = id;
    // Przy samej krawędzi okna kafel staje obok wszystkiego, a przy krawędzi tacy obok całej rodziny (24 XII, 18:15: „abym mógl sobie je dowolnie utrzymywać”): do tego dnia
    // między rodziny nie dało się położyć nic, bo każdy brzeg należał do jakiegoś kafla w środku.
    const O = ukladSprzedChwytu.okno || {}, brzeg = (p, pas) => { const b = [['w', punkt.x - p.x], ['e', p.x + p.w - punkt.x], ['n', punkt.y - p.y], ['s', p.y + p.h - punkt.y]].sort((a, c) => a[1] - c[1])[0]; return b[1] >= 0 && b[1] < pas ? b[0] : null; };
    const D = (ukladSprzedChwytu.dzielnice || []).find((d) => zawiera(d.prostokat, punkt)), kto = cel ?? (D && D.czlonkowie.find((id) => id !== idNiesionej)) ?? null;
    if (O.w > 0 && ukladSprzedChwytu.komorki.size > 1) { const b = brzeg({ x: 0, y: 0, w: O.w, h: O.h }, 6), i = kto != null && kto !== idNiesionej ? kto : [...ukladSprzedChwytu.komorki.keys()].find((id) => id !== idNiesionej); if (b && i != null) return { cel: i, strefa: 'K:' + b }; }
    if (D && D.klucz.startsWith('r:') && kto != null && D.czlonkowie.some((id) => id !== idNiesionej)) { const b = brzeg(D.prostokat, Math.min(26, D.prostokat.w * 0.16, D.prostokat.h * 0.16)); if (b && !(D.naglowek && zawiera(D.naglowek, punkt) && b === 'n' && punkt.y - D.prostokat.y > 6)) return { cel: kto === idNiesionej ? D.czlonkowie.find((id) => id !== idNiesionej) : kto, strefa: 'D:' + b }; }
    if (cel == null || cel === idNiesionej) return null;
    return { cel, strefa: strefaUpuszczenia(ukladSprzedChwytu.komorki.get(cel), punkt, regula) };
  }
  const STRONY = /^(?:[DK]:)?[nsew]$/;
  const wKazdymDrzewie = (R, fn) => ({ ...R, z: 'reka', drzewa: Object.fromEntries(Object.entries(R.drzewa || {}).map(([P, d]) => [P, d && d.korzen ? { ...d, korzen: fn(d.korzen) } : d])) });
  // Przestawienie rusza tylko to, czego ręka dotknęła (24 XII 2026, Opus czatu). Do tego dnia kafel niósł swoją wielkość:
  // duży projekt puszczony przy małym zmieniał wagę obu rodzin i wszystkich ich przodków, więc jeden ruch przesuwał medianę
  // 16 z 27 pozostałych kafli (najdalej o 147 px), a co piąty kafel nie leżał nawet tam, gdzie go puszczono. Jego słowa o tym,
  // co ma się nie dziać: „gdy przesuwam projekt, i dotykam inny lekko od jego dołu, to ten (…) leci w chuj dół” (16 XI).
  // Teraz pole należy do miejsca: zamiana oddaje sobie nawzajem pola, wstawienie dzieli pole celu, a puste pole bierze ten,
  // kto przy nim stał. Reszta planszy stoi. Waga samej rzeczy (`wagi`) zostaje, więc „Mozaika od nowa z moich miejsc” wraca do miary.
  const wagiZ = (R, kontekst) => wagiWezlow(new Map((kontekst.rzeczy || []).map((r) => [r.id, r])), R.miara || kontekst.miara || 'a28', R.wagi, liczbyZ(R, null, kontekst.okno));
  // ten sam węzeł, ale waży tyle, ile ważyło jego nowe miejsce
  const oWadze = (n, cel, wg) => { const v = wg(n); if (!(v > 0) || !(cel > 0)) return n; const { m, ...reszta } = n, k = (mnoznik(n) * cel) / v; return Math.abs(k - 1) < 1e-12 ? reszta : { ...reszta, m: k }; };
  // kto bierze puste pole: po cięciach tego samego kierunku aż do tego, kto przy nim stoi, żeby dalsi nie płynęli razem z nim
  const rozciagnij = (n, d, strona, ile, wg) => (n.d === d ? { ...n, [strona]: rozciagnij(n[strona], d, strona, ile / mnoznik(n), wg) } : oWadze(n, wg(n) + ile, wg));
  function wyjmij(n, co, wg) { // co: węzeł tego drzewa, liść albo cała dzielnica
    if (n === co) return null;
    if ('r' in n) return n;
    if ('g' in n) { const w = wyjmij(n.w, co, wg); return w === n.w ? n : w && { ...n, w }; }
    const a = wyjmij(n.a, co, wg), b = wyjmij(n.b, co, wg);
    if (a && b) return a === n.a && b === n.b ? n : { ...n, a, b };
    if (!a && !b) return null;
    const s = a ? rozciagnij(a, n.d, 'b', wg(n.b), wg) : rozciagnij(b, n.d, 'a', wg(n.a), wg);
    return mnoznik(n) === 1 ? s : { ...s, m: mnoznik(s) * mnoznik(n) };
  }
  function zamienLiscie(k, a, b, wg) {
    const A = znajdzLisc(k, a), B = znajdzLisc(k, b);
    if (!A || !B) return k;
    const zamiast = (stary, id) => { const { m, ...n } = stary; return oWadze({ ...n, r: id }, wg(stary), wg); };
    return podmien(podmien(k, A, zamiast(A, b)), B, zamiast(B, a));
  }
  // Udział wstawionej w polu celu. Gdy puste pole po niej wziął sam cel, to przestawienie w parze: oba zachowują pola co do piksela.
  // Przy obcym celu dzielą jego pole według ważności samych rzeczy, bez wag miejsc (te z różnych części planszy nie są w jednej skali),
  // ale nie mniej niż jedna trzecia dla każdej, bo inaczej robi się pasek (druga linia Fable, 24 XII: przerzut zabierał pół pola).
  // Pole czyta się jako udział w całym drzewie, nie jako wagę węzła: gdy para ma nad sobą wagę miejsca, sama waga mówiła co innego niż pole i przerzut w parze zmieniał
  // obu wielkość (24 XII, wyszło na innym ziarnie losowania niż w próbie).
  const udzialW = (n, wezel0, wg, u = 1) => { if (!n) return null; if (n === wezel0) return u; if ('r' in n) return null; if ('g' in n) return udzialW(n.w, wezel0, wg, u); const a = wg(n.a), b = wg(n.b), s = a + b; return s > 0 ? udzialW(n.a, wezel0, wg, (u * a) / s) ?? udzialW(n.b, wezel0, wg, (u * b) / s) : null; };
  const minUdzialu = (uklad, cel, strona) => { // obok kafla dwaj dzielą jego pole; obok całej rodziny (D:) albo wszystkiego (K:) wystarczy tyle, żeby było co przeczytać
    const g = strona[1] === ':' ? strona[0] : '', x = 'ew'.includes(strona.slice(-1)), D = uklad && g === 'D' && uklad.dzielnice.find((d) => d.czlonkowie.includes(cel)), r = !uklad ? null : g === 'K' ? uklad.okno : g === 'D' ? D && D.prostokat : uklad.komorki.get(cel), od = g ? 0.12 : 1 / 3;
    return r ? tnij((g && x ? BLOK_MIN : POLE_MIN) / Math.max(1, x ? r.w : r.h), od, 1 / 2) : od;
  };
  function wstawLisc(k, id, cel, strona, wg, uMin = 1 / 3) {
    const gdzie = strona[1] === ':' ? strona[0] : '', X = znajdzLisc(k, id), bezId = X ? wyjmij(k, X, wg) : k;
    if (gdzie) { // obok całej rodziny albo obok wszystkiego: osobna dzielnica bez tacy
      const C = bezId && (gdzie === 'K' ? bezId : dzielnicaZ(bezId, cel)); if (!C) return k;
      const wC = wg(C), sam = { g: 'luzem:' + id, nag: false, w: { r: id } }, nX = wg({ r: id }), u = nX > 0 && wC > 0 ? tnij(nX / (nX + wC), Math.max(0.12, Math.min(uMin, 0.5)), 0.5) : 0.25;
      return podmien(bezId, C, obok(oWadze(C, (1 - u) * wC, wg), oWadze(sam, u * wC, wg), strona[2]));
    }
    const C0 = znajdzLisc(k, cel), C = bezId && znajdzLisc(bezId, cel);
    if (!C) return k;
    const wC = wg(C), pC = udzialW(bezId, C, wg), pC0 = X && C0 ? udzialW(k, C0, wg) : null, wzial = pC0 > 0 && pC > pC0 * (1 + 1e-9), nX = wg({ r: id }), nC = wg({ r: cel });
    const u = wzial ? (pC - pC0) / pC : nX > 0 && nC > 0 ? tnij(nX / (nX + nC), uMin, 1 - uMin) : 0.5;
    return podmien(bezId, C, obok(oWadze(C, (1 - u) * wC, wg), oWadze({ r: id }, u * wC, wg), strona));
  }
  // Dzielnica rodziny niesiona za nazwę (24 XII 2026, Opus czatu): ta sama zasada co przy kaflu. Zamiana oddaje sobie nawzajem pola, wstawienie dzieli
  // pole celu, puste bierze sąsiad, a wnętrze rodziny jedzie z nią w tych samych proporcjach.
  const znajdzDzielnice = (n, g) => { if (!n || 'r' in n) return null; if ('g' in n) return n.g === g ? n : znajdzDzielnice(n.w, g); return znajdzDzielnice(n.a, g) || znajdzDzielnice(n.b, g); };
  const bezMnoznika = ({ m, ...n }) => n;
  function paraDzielnic(k, a, b) { const A = znajdzDzielnice(k, a), B = znajdzDzielnice(k, b); return A && B && A !== B && !znajdzDzielnice(A.w, b) && !znajdzDzielnice(B.w, a) ? [A, B] : null; }
  function zamienDzielnice(k, a, b, wg) {
    const p = paraDzielnic(k, a, b); if (!p) return k;
    const [A, B] = p; return podmien(podmien(k, A, oWadze(bezMnoznika(B), wg(A), wg)), B, oWadze(bezMnoznika(A), wg(B), wg));
  }
  function wstawDzielnice(k, id, cel, strona, wg) {
    const p = paraDzielnic(k, id, cel); if (!p) return k;
    const [X, C0] = p, bezX = wyjmij(k, X, wg), C = bezX && znajdzDzielnice(bezX, cel); if (!C) return k;
    const sama = bezMnoznika(X), wC = wg(C), pC = udzialW(bezX, C, wg), pC0 = udzialW(k, C0, wg), wzial = pC > pC0 * (1 + 1e-9), nX = wg(sama), nC = wg(bezMnoznika(C0));
    const u = wzial ? (pC - pC0) / pC : nX > 0 && nC > 0 ? tnij(nX / (nX + nC), 1 / 3, 2 / 3) : 0.5;
    return podmien(bezX, C, obok(oWadze(C, (1 - u) * wC, wg), oWadze(sama, u * wC, wg), strona));
  }
  // cel z układu sprzed chwytu, jak celUpuszczenia: pod ręką jest cudza dzielnica, a w niej środek albo brzeg
  function celDzielnicy(ukladSprzedChwytu, punkt, klucz, regula = null) {
    if (!ukladSprzedChwytu || !punkt || !ok(punkt.x) || !ok(punkt.y)) return null;
    const D = (ukladSprzedChwytu.dzielnice || []).find((d) => zawiera(d.prostokat, punkt));
    return D && D.klucz !== klucz ? { cel: D.klucz, strefa: strefaUpuszczenia(D.prostokat, punkt, regula) } : null;
  }
  // Kafel niesiony na nazwę cudzej rodziny idzie do niej, tak samo jak z menu „Rodzina” (24 XII 2026, Opus czatu: przy nagrywaniu tego gestu wyszło, że kafel
  // wraca bez słowa). Klucz rodziny albo null; podgląd pokazuje dokładnie to, co powstanie po puszczeniu.
  function celNazwy(ukladSprzedChwytu, punkt, id) {
    if (!ukladSprzedChwytu || !punkt || !ok(punkt.x) || !ok(punkt.y)) return null;
    const D = (ukladSprzedChwytu.dzielnice || []).find((d) => d.naglowek && zawiera(d.naglowek, punkt));
    return D && D.klucz.startsWith('r:') && !D.czlonkowie.includes(id) ? D.klucz.slice(2) : null;
  }
  function podgladRodziny(regula, ids, rodzina, kontekst = {}) {
    const { miejsca, rodziny, ...k } = kontekst, rzeczy = (k.rzeczy || []).map((r) => (ids.includes(r.id) ? { ...r, rodzina } : r));
    // przy kim stanie w nowej rodzinie, mówi stan stały, a on po zmianie rodziny jest inny: bez tego podgląd pokazywał inne miejsce niż to, w którym kafel stawał
    const staly = miejsca !== undefined ? ukladStaly({ rzeczy, miejsca, rodziny, miara: k.miara, regula }) : k.staly;
    return stanCiekly(wyjmijZDrzew(regula, ids, kontekst), { ...k, rzeczy, staly }).uklad;
  }
  function podgladDzielnicy(regula, id, cel, strefa, kontekst = {}) {
    const { regula: R, drzewo } = drzewoDla(regula, kontekst), wg = wagiZ(R, kontekst);
    const k = drzewo && drzewo.korzen ? (strefa === 'srodek' ? zamienDzielnice(drzewo.korzen, id, cel, wg) : wstawDzielnice(drzewo.korzen, id, cel, strefa, wg)) : null;
    return ukladCiekly({ ...kontekst, drzewo: { korzen: k }, miara: R.miara || kontekst.miara, wagi: R.wagi, liczby: liczbyZ(R, null, kontekst.okno) });
  }
  const ukladRuchu = (R, drzewo, kontekst) => ukladCiekly({ ...kontekst, drzewo, miara: R.miara || kontekst.miara, wagi: R.wagi, liczby: liczbyZ(R, null, kontekst.okno) });
  // Ruch w mozaice (runda 4): {co: 'zamien', a, b} albo {co: 'wstawObok', id, cel, strona}; dla dzielnic 'zamienDzielnice' i 'wstawDzielnice' (te ruszają
  // samą mozaikę, także przy wiazaniu 'razem': w stanie stałym rodzinę niesie się za nazwę osobno). Oddaje {regula, zmiany}.
  // regula.wiazanie: 'osobno' (domyślnie; poprawka w mozaice zmienia tylko regułę, zmiany = []) albo 'razem': zamiana
  // wymienia też środki miejsc stałych obu rzeczy (rozmiary zostają przy rzeczach), wstawienie kładzie miejsce stałe
  // rzeczy przy celu po wskazanej stronie (odstęp liczby.polkiOdstep, jak między kartami półek). Zmiany mają kształt
  // zAktuReki (miejsce/1 ze środkiem, szer i wys), więc zapis przyjmuje je bez nowego kodu. Wymaga kontekst.staly
  // (wynik ukladStaly); kontekst.widok trafia do cech. Inne rzeczy nie ruszają się same.
  function ruchMozaiki(regula, ruch, kontekst = {}) {
    const R0 = regula || {};
    if (!ruch) return { regula: R0, zmiany: [] };
    let R;
    if (ruch.co === 'zamien') {
      if (ruch.a === ruch.b) return { regula: R0, zmiany: [] };
      R = drzewoDla(R0, kontekst).regula; const wg = wagiZ(R, kontekst);
      R = wKazdymDrzewie(R, (k) => zamienLiscie(k, ruch.a, ruch.b, wg));
    } else if (ruch.co === 'wstawObok') {
      if (ruch.id === ruch.cel || !STRONY.test(ruch.strona)) return { regula: R0, zmiany: [] };
      const d0 = drzewoDla(R0, kontekst); R = d0.regula; const wg = wagiZ(R, kontekst), uMin = minUdzialu(ukladRuchu(R, d0.drzewo, kontekst), ruch.cel, ruch.strona);
      R = wKazdymDrzewie(R, (k) => wstawLisc(k, ruch.id, ruch.cel, ruch.strona, wg, uMin));
    } else if (ruch.co === 'zamienDzielnice' || (ruch.co === 'wstawDzielnice' && ['n', 's', 'e', 'w'].includes(ruch.strona))) {
      R = drzewoDla(R0, kontekst).regula; const wg = wagiZ(R, kontekst);
      return { regula: wKazdymDrzewie(R, (k) => (ruch.co === 'zamienDzielnice' ? zamienDzielnice(k, ruch.a, ruch.b, wg) : wstawDzielnice(k, ruch.id, ruch.cel, ruch.strona, wg))), zmiany: [] };
    } else return { regula: R0, zmiany: [] };
    const zmiany = [];
    const S = prostokatyZ(kontekst.staly);
    if (R0.wiazanie === 'razem' && S.size) {
      const widok = kontekst.widok || null, G = liczbyZ(R0).polkiOdstep;
      const zm = (id, c, p) => ({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { ...(widok ? { widok } : {}), rzecz: id, x: c.x, y: c.y, szer: p.w, wys: p.h } });
      if (ruch.co === 'zamien') {
        const A = S.get(ruch.a), B = S.get(ruch.b);
        if (A && B) zmiany.push(zm(ruch.a, doSrodka(B), A), zm(ruch.b, doSrodka(A), B));
      } else {
        const A = S.get(ruch.id), C = S.get(ruch.cel);
        if (A && C) {
          const c = doSrodka(C), st = ruch.strona.slice(-1);
          const x = st === 'e' ? C.x + C.w + G + A.w / 2 : st === 'w' ? C.x - G - A.w / 2 : c.x;
          const y = st === 's' ? C.y + C.h + G + A.h / 2 : st === 'n' ? C.y - G - A.h / 2 : c.y;
          zmiany.push(zm(ruch.id, { x, y }, A));
        }
      }
    }
    return { regula: R, zmiany };
  }
  // Skróty, które oddają samą regułę. Przy wiazanie 'razem' klej używa ruchMozaiki, bo tylko on oddaje zmiany miejsc.
  const zamien = (regula, idA, idB, kontekst = {}) => (idA === idB ? regula : ruchMozaiki(regula, { co: 'zamien', a: idA, b: idB }, kontekst).regula);
  const wstawObok = (regula, id, cel, strona, kontekst = {}) => (id === cel || !STRONY.test(strona) ? regula : ruchMozaiki(regula, { co: 'wstawObok', id, cel, strona }, kontekst).regula);
  // Podgląd w trakcie ciągnięcia: jedna operacja na drzewie bieżącej postury i jeden układ (bez drugiej postury).
  function podgladUpuszczenia(regula, id, cel, strefa, kontekst = {}) {
    const { regula: R, drzewo } = drzewoDla(regula, kontekst);
    if (!drzewo || !drzewo.korzen || id === cel) return ukladRuchu(R, drzewo, kontekst);
    const wg = wagiZ(R, kontekst), k = strefa === 'srodek' ? zamienLiscie(drzewo.korzen, id, cel, wg) : wstawLisc(drzewo.korzen, id, cel, strefa, wg, minUdzialu(ukladRuchu(R, drzewo, kontekst), cel, strefa));
    return ukladRuchu(R, { korzen: k }, kontekst);
  }

  // --- przejście i lupa --------------------------------------------------------------------------------------------
  function lupa(prostokaty, l, t = 1) {
    const P = prostokatyZ(prostokaty);
    const s = tnij(ok(t) ? t : 1, 0, 1);
    if (!l || s === 0) return new Map([...P].map(([id, p]) => [id, kopia(p)]));
    const k = 1 + (Math.max(1, ok(l.k) ? l.k : 1) - 1) * s, ox = (ok(l.x) ? l.x : 0) * s, oy = (ok(l.y) ? l.y : 0) * s;
    return new Map([...P].map(([id, p]) => [id, { x: (p.x - ox) * k, y: (p.y - oy) * k, w: p.w * k, h: p.h * k }]));
  }
  const przejscie = (staly, ciekly, t, l = null) => reka.polacz(prostokatyZ(staly), l ? lupa(ciekly, l, 1) : prostokatyZ(ciekly), t);
  const naEkran = (prostokaty, kam = { x: 0, y: 0, k: 1 }) => new Map([...prostokatyZ(prostokaty)].map(([id, r]) => [id, { x: (r.x - kam.x) * kam.k, y: (r.y - kam.y) * kam.k, w: r.w * kam.k, h: r.h * kam.k }]));

  // --- ręka w każdym punkcie przejścia (runda 4) -------------------------------------------------------------------
  // Poniżej progu (liczby.progReki, domyślnie 0,5) ręka kładzie rzeczy na miejsca jak w stanie stałym, od progu układa
  // mozaikę. Linie cięć pokazuje klej dopiero przy t bliskim 1 (gdy kafle się stykają); model niczego tu nie wymusza.
  const rekaPrzyT = (t, regula = null) => (ok(t) && t >= liczbyZ(regula).progReki ? 'ciekla' : 'stala');
  // Ręka stała przy dowolnym t: rzecz jest pokazana w prostokącie mieszanym (stały na ekranie ⊕ ciekły). Puszczenie
  // kładzie ŚRODEK rzeczy w stanie stałym w środku prostokąta, w którym była pokazana, a jej rozmiar stały zostaje.
  // pokazane: Map id → prostokąt na ekranie w chwili puszczenia (albo {id, prostokat}); staly: wynik ukladStaly;
  // kamera: umowa silnika ręki ({x, y, k}). Oddaje {miejsca: Map id → {x, y, szer, wys}, zmiany} (zmiany w kształcie
  // zAktuReki: rzecz położona ręką jest jego w całości, więc szer i wys idą zawsze).
  function miejsceZUpuszczenia({ pokazane, staly, kamera = { x: 0, y: 0, k: 1 }, widok = null } = {}) {
    const S = prostokatyZ(staly);
    const P = pokazane instanceof Map ? pokazane : pokazane && pokazane.id != null ? new Map([[pokazane.id, pokazane.prostokat]]) : jakoMapa(pokazane);
    const miejsca = new Map(), zmiany = [];
    for (const [id, p] of P) {
      const s = S.get(id);
      if (!s || !p) continue;
      const c = doSrodka(p), x = c.x / kamera.k + kamera.x, y = c.y / kamera.k + kamera.y;
      miejsca.set(id, { x, y, szer: s.w, wys: s.h });
      zmiany.push({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { ...(widok ? { widok } : {}), rzecz: id, x, y, szer: s.w, wys: s.h } });
    }
    return { miejsca, zmiany };
  }
  // Gdzie rzeczy będą pokazane po puszczeniu przy tym t: nowe miejsca stałe (nowe: Map id → miejsce) nałożone na
  // dotychczasowe, stan stały od nowa, stan ciekły od nowa (w trybie 'miejsca' z ewentualną przebudową drzewa), potem
  // przejscie przy t. Oddaje {pokazane, staly, regula, ciekly}; pokazane to dokładnie to, co da potem przejscie.
  function osiadzie({ rzeczy = [], miejsca = null, nowe = null, rodziny = null, miara = 'a28', regula = null, okno, kamera = { x: 0, y: 0, k: 1 }, t = 0, lupa: l = null, poprzedniaPostura = null, naglowek = null } = {}) {
    const R = regula || {};
    const M2 = new Map(jakoMapa(miejsca));
    for (const [id, m] of jakoMapa(nowe)) M2.set(id, { ...(M2.get(id) || {}), ...m, zrodlo: m.zrodlo || 'reka' });
    const st = ukladStaly({ rzeczy, miejsca: M2, rodziny, miara: R.miara || miara, regula: R });
    const { regula: R2, uklad: c } = stanCiekly(R, { rzeczy, staly: st, okno, miara: R.miara || miara, poprzedniaPostura, naglowek });
    return { pokazane: przejscie(naEkran(st.prostokaty, kamera), c, t, l), staly: st, regula: R2, ciekly: c };
  }
  // Rozmiar znów z miary: zdejmuje tylko szer i wys, miejsce zostaje (zapis tego kształtu w stan.mjs gubi w, h).
  const rozmiarZnowZMiary = (id, miejsce, { widok = null } = {}) => (miejsce && ok(miejsce.x) && ok(miejsce.y)
    ? { co: 'poloz', rodzaj: 'miejsce/1', rzecz: id, cechy: { ...(widok ? { widok } : {}), rzecz: id, x: miejsce.x, y: miejsce.y, ...(miejsce.zrodlo ? { zrodlo: miejsce.zrodlo } : {}) } }
    : null);
  // Powrót pod regułę: odłożenie miejsca (rzecz znów układa reguła, rozmiar z miary).
  const podRegule = (id) => ({ co: 'odloz', rodzaj: 'miejsce/1', rzecz: id });

  // --- drabina płynna ------------------------------------------------------------------------------------------------
  const KRZYWE = { liniowa: (a) => a, gladka: (a) => a * a * (3 - 2 * a) };
  // drab: przepis drabiny ({szczeble}) albo reguła widoku z regula.drabina; brak = domyślna dawcy. Części, których twarz
  // nie zna (np. 'sygnaly'), przechodzą z alfą i miejscem z ich szczebla.
  const drabinaZ = (x) => (x && Array.isArray(x.szczeble) ? x : x && x.drabina && Array.isArray(x.drabina.szczeble) ? x.drabina : null);
  function czesciKarty(drabIRegula, sw, sh, { krzywa = 'liniowa' } = {}) {
    if (!drabina) return [];
    const drab = drabinaZ(drabIRegula);
    const f = KRZYWE[krzywa] || KRZYWE.liniowa;
    const co = [...new Set([...drabina.DRABINA_DOMYSLNA.szczeble.map((s) => s.co), ...((drab && Array.isArray(drab.szczeble)) ? drab.szczeble.map((s) => s && s.co).filter(Boolean) : [])])];
    const wynik = [];
    for (const c of co) {
      const s = drabina.szczebel(drab, c);
      if (!s) continue;
      if ('rozmiar' in s) {
        // imię: własna krótka alfa z rozmiaru karty; pełne od progu wersji uciętej (ucinaj.szer_od × wys_od), zero przy
        // połowie progu; bez ucinaj próg to 1,5 × rozmiar.od (szer) i 1 × rozmiar.od (wys). Dawca bez zmian.
        const u = s.ucinaj, ps = u ? u.szer_od : 1.5 * s.rozmiar.od, pw = u ? u.wys_od : s.rozmiar.od;
        const a = f(tnij((sw - 0.5 * ps) / (0.5 * ps || 1), 0, 1) * tnij((sh - 0.5 * pw) / (0.5 * pw || 1), 0, 1));
        wynik.push({ co: c, alfa: a, miejsce: a, rozmiar: drabina.rozmiarStartowy(s, sw, sh) });
        continue;
      }
      const a = f(drabina.alfa(s, sw, sh));
      // miejsce = alfa: część zajmuje tyle swojej wysokości, ile jej widać, więc nic nie przeskakuje
      wynik.push({ co: c, alfa: a, miejsce: a });
    }
    return wynik;
  }
  // ulozImie dawcy szuka rozmiaru schodkami ≥ 1,5 px. Tu: wynik dawcy, potem bisekcja między nim a następnym schodkiem,
  // pytając dawcę o jeden rozmiar naraz (szczebel z rozmiar {od: r, do: r}); przyjmujemy tylko ten sam układ (te same
  // linie, ta sama szerokość liter, ten sam kierunek), więc rachunek dawcy (wynik) tylko rośnie. Dawca bez zmian.
  function ulozImiePlynnie(tytul, s, karta, pole, mierz, opcje = {}) {
    if (!drabina) return null;
    const u = drabina.ulozImie(tytul, s, karta, pole, mierz, opcje);
    if (!u) return null;
    const [kw, kh, ps, pw] = u.pionowo ? [karta.h, karta.w, pole.wys, pole.szer] : [karta.w, karta.h, pole.szer, pole.wys];
    const proby = drabina.probyRozmiaru(s, kw, kh);
    const wyzej = proby.filter((r) => r > u.rozmiar + 1e-9);
    const gora = wyzej.length ? Math.min(...wyzej) : u.rozmiar;
    if (!(gora > u.rozmiar)) return u;
    const tenSam = (r) => {
      const s1 = { ...s, rozmiar: { od: r, do: r } };
      const v = drabina.ulozImie(tytul, s1, { w: kw, h: kh }, { szer: ps, wys: pw }, mierz, { ...opcje, pion: false });
      return v && v.linie.length === u.linie.length && v.szerokosc === u.szerokosc ? v : null;
    };
    let a = u.rozmiar, b = gora, najl = null;
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2, v = tenSam(m); if (v) { a = m; najl = v; } else b = m; }
    return najl ? { linie: najl.linie, rozmiar: a, szerokosc: najl.szerokosc, pionowo: u.pionowo } : u;
  }

  // --- skład rzeczy (warstwa 1b, oko; 10 XII 2026 wieczór) -------------------------------------------------------------
  // Przepis składu to dana (regula.drabina albo SKLAD_DOMYSLNY): każdy szczebel mówi, od jakiej miary rzeczy na ekranie
  // jego część wchodzi. Szczebel z regula.drabina wygrywa z domyślnym tego samego `co` i rodzaju; części, których
  // przepis nie zna, biorą domyślny. Kolejność w SKLAD_DOMYSLNY.miejsce to kolejność przydziału wysokości: część,
  // dla której nie zostało miejsca, gaśnie ciągle (alfa = ile jej się mieści), więc nic nie wychodzi poza rzecz.
  const szczebelSkladu = (przepis, co) => {
    const dom = SKLAD_DOMYSLNY.szczeble.find((s) => s.co === co) || null;
    const z = przepis && Array.isArray(przepis.szczeble) ? przepis.szczeble.find((s) => s && s.co === co) : null;
    return z && (!dom || ('rozmiar' in z) === ('rozmiar' in dom)) ? z : dom;
  };
  const przepisSkladu = (x) => drabinaZ(x) || SKLAD_DOMYSLNY;
  // Co stoi na kaflu, wybiera on (24 XII 2026; jego 16 XI 02:51: „Level of details i co i jak jest pokazywane, komponowane i kontrolowanie na to,
  // wpływanie, edycja i kompozycja”): regula.sklad = {część: 'zawsze' | 'nigdy'}. Bez wpisu, albo przy wpisie nie z tych dwóch, część stoi „gdy się
  // zmieści”, jak dotąd. Imię nie podlega: kafel bez nazwy nic nie mówi. „Zawsze” bierze miejsce przed tym, co stoi tylko, gdy się zmieści.
  function wolaSkladu(regula) {
    const s = regula && regula.sklad, jest = s && typeof s === 'object' && !Array.isArray(s);
    return (co) => { const v = jest && co !== 'imie' && Object.hasOwn(s, co) ? s[co] : null; return v === 'zawsze' || v === 'nigdy' ? v : null; };
  }
  function kolejnoscSkladu(wola) {
    const K = SKLAD_DOMYSLNY.miejsce, pierwsze = K.filter((co) => co === 'stopka' || wola(co) === 'zawsze');
    return pierwsze.length > 1 ? [...pierwsze, ...K.filter((co) => !pierwsze.includes(co))] : K;
  }
  // Części rzeczy przy rozmiarze sw × sh (px na ekranie), bez przydziału miejsca: [{co, alfa}] w kolejności przepisu.
  function skladRzeczy(przepis, sw, sh, { krzywa = 'gladka' } = {}) {
    const f = KRZYWE[krzywa] || KRZYWE.gladka;
    const P = przepisSkladu(przepis);
    return SKLAD_DOMYSLNY.szczeble.map((d) => {
      const s = szczebelSkladu(P, d.co);
      if ('rozmiar' in s) {
        const u = s.ucinaj || { szer_od: 64, wys_od: 22 }, a = (w, h) => tnij((w - 0.5 * u.szer_od) / (0.5 * u.szer_od || 1), 0, 1) * tnij((h - 0.5 * u.wys_od) / (0.5 * u.wys_od || 1), 0, 1);
        // w kaflu wyższym niż szerokim imię idzie wzdłuż boku (ulozImieRzeczy, od proporcji 1,6), więc jego miejscem jest wysokość: liczone jak poziome, w kaflu 35 px było blade i ucięte („Mi”, 24 XII)
        return { co: d.co, alfa: f(Math.max(a(sw, sh), a(sh, sw) * tnij((sh / sw - 1.3) / 0.3, 0, 1))) };
      }
      return { co: d.co, alfa: f(drabina ? drabina.alfa(s, sw, sh) : 0) };
    });
  }
  // Przydział wysokości: wys = {co: px}, dostepne = px na części pod imieniem. Każda część dostaje min(alfa, miejsce/wys),
  // w kolejności `kolejnosc`; wynik {co: {alfa, wys}} (wys = px, jakie zajmuje). Suma wys nigdy nie przekracza dostępnego.
  function przydzialMiejsca(czesci, wys, dostepne, kolejnosc = SKLAD_DOMYSLNY.miejsce) {
    const a = new Map(czesci.map((c) => [c.co, c.alfa]));
    let zostalo = Math.max(0, dostepne);
    const out = {};
    for (const co of kolejnosc) {
      const w = wys[co] || 0, al = a.get(co) || 0;
      if (!w) { out[co] = { alfa: al, wys: 0 }; continue; }
      const k = Math.min(al, tnij(zostalo / w, 0, 1));
      out[co] = { alfa: k, wys: w * k };
      zostalo -= w * k;
    }
    for (const [co, al] of a) if (!(co in out)) out[co] = { alfa: al, wys: 0 };
    return out;
  }
  // Imię rzeczy (oko 1b): poziomo w najwyżej `maxLinie` wierszach i najwyżej dwóch szerokościach kroju; pionowo tylko
  // w kaflu węższym niż `pionSzer` px i co najmniej `pionProporcja` razy wyższym niż szerokim; nigdy mniejsze niż
  // rozmiar.od szczebla (11 px). Rozmiar idzie ciągle (bisekcja jak ulozImiePlynnie). null = imienia nie ma.
  function ulozImieRzeczy(tytul, s, karta, pole, mierz, { szerokosci = [100, 75], maxLinie = 2, pionSzer = 64, pionProporcja = 3, trzy = true, ratuj = trzy, utnij = false } = {}) {
    if (!drabina || !s || !s.rozmiar) return null;
    const LIN = drabina.LINIA_IMIENIA || 1.18;
    // pionowo zawsze w wąskim wysokim kaflu; w kaflu ≥ 1,6 razy wyższym niż szerokim także wtedy, gdy poziomo imię nie
    // mieści się wcale (lepiej imię wzdłuż boku niż kafel bez imienia)
    const sprobuj = (pion) => {
      const [kw, kh, ps, pw] = pion ? [karta.h, karta.w, pole.wysPion ?? pole.wys, pole.szerPion ?? pole.szer] : [karta.w, karta.h, pole.szer, pole.wys];
      const przy = (r) => {
        const v = drabina.ulozImie(tytul, { ...s, rozmiar: { od: r, do: r } }, { w: kw, h: kh }, { szer: ps, wys: Math.min(pw, maxLinie * r * LIN + 1e-6) }, mierz, { szerokosci, pion: false });
        return v && v.linie.length <= maxLinie ? v : null;
      };
      const proby = drabina.probyRozmiaru(s, kw, kh);
      const i = proby.findIndex((r) => przy(r));
      return i < 0 ? null : { przy, proby, i };
    };
    let pion = karta.w < pionSzer && karta.h >= pionProporcja * karta.w;
    let w0 = sprobuj(pion);
    // zawijanie dawcy łączy słowa zwykłą spacją: po łączniku, który dodaliśmy, spacja znika
    const bezLacz = (x) => ({ ...x, linie: x.linie.map((l) => l.replace(/(\S)-[\s\u2009]+/g, '$1-')) });
    // kolejność ratunków, gdy w dwóch wierszach poziomo się nie mieści: (1) imię z łącznikami („planet-matter-lab”) łamie
    // się po łączniku, (2) kafel ≥ 1,6 razy wyższy niż szeroki: imię wzdłuż boku, (3) trzy wiersze; dopiero potem brak imienia
    if (!w0 && trzy && !pion && /\S-\S/.test(String(tytul))) {
      const u4 = ulozImieRzeczy(String(tytul).replace(/(\S)-(?=\S)/g, '$1-\u2009'), s, karta, pole, mierz, { szerokosci, maxLinie, pionSzer: 0, pionProporcja: Infinity, trzy: false });
      if (u4) return bezLacz(u4);
    }
    // jeden wyraz zrośnięty z dwóch („MinecraftLike”) też łamie się, zanim stanie bokiem (26 XII; do tego dnia dopiero w ostatnim ratunku)
    if (!w0 && trzy && !pion && ZROSLE.test(String(tytul))) {
      const u5 = ulozImieRzeczy(rozetnij(tytul), s, karta, pole, mierz, { szerokosci, maxLinie, pionSzer: 0, pionProporcja: Infinity, trzy: false, ratuj: false });
      if (u5) return zlacz(u5);
    }
    if (!w0 && !pion && trzy && karta.h >= 1.6 * karta.w) { pion = true; w0 = sprobuj(true); }
    if (!w0 && trzy && maxLinie === 2 && !pion) {
      const t3 = /\S-\S/.test(String(tytul)) ? String(tytul).replace(/(\S)-(?=\S)/g, '$1-\u2009') : tytul;
      const u3 = ulozImieRzeczy(t3, s, karta, pole, mierz, { szerokosci, maxLinie: 3, pionSzer: 0, pionProporcja: Infinity, trzy: false });
      if (u3) return bezLacz(u3);
    }
    // ostatni ratunek (24 XII 2026): na telefonie 15 z 29 kafli Startu stało bez imienia, choć zwykle brakowało paru pikseli („MultiWorld” w kaflu
    // 59 px). Kafel, który inaczej nie miałby imienia, łamie jeden wyraz tam, gdzie zaczyna się drugi („Multi | World”), potem bierze węższą odmianę
    // kroju (oś szerokości sięga 50%), a gdy jest choć trochę wyższy niż szeroki, kładzie je wzdłuż boku. Pozostałe zostają przy dwóch szerokościach.
    if (!w0 && ratuj) {
      const dalej = (o, n = tytul) => ulozImieRzeczy(n, s, karta, pole, mierz, { maxLinie, ratuj: false, ...o }), poz = { pionSzer: 0, pionProporcja: Infinity };
      for (const sz of ZROSLE.test(String(tytul)) ? [szerokosci, [62.5]] : []) { const z = dalej({ szerokosci: sz, trzy: false, ...poz }, rozetnij(tytul)); if (z) return zlacz(z); }
      return dalej({ szerokosci: [62.5], ...poz }) || (karta.h > karta.w ? dalej({ szerokosci: [75, 62.5], pionSzer: Infinity, pionProporcja: 1 }) : null)
        // na życzenie twarzy, gdy całe nie mieści się w żaden sposób: tyle pierwszych słów, ile wchodzi („Box3D…”)
        || (utnij ? String(tytul).split(/\s+/).slice(0, -1).reduceRight((u, _, i, L) => u || dalej({ szerokosci: [75, 62.5], ...poz }, L.slice(0, i + 1).join(' ') + '…'), null) : null)
        // a gdy nie wchodzi nawet pierwsze słowo, jego początek, co najmniej trzy litery: „Compan…” mówi więcej niż pusty kafel (telefon z dotykiem, 24 XII)
        || (utnij ? ((w) => { for (let n = w.length - 1; n >= 3; n--) { const u = dalej({ szerokosci: [62.5], ...poz }, w.slice(0, n) + '…'); if (u) return u; } return null; })(String(tytul).split(/\s+/)[0]) : null);
    }
    if (!w0) return null;
    const { przy, proby, i } = w0;
    let a = proby[i], u = przy(a);
    if (i > 0) {
      let b = proby[i - 1];
      const tenSam = (v) => v && v.linie.length === u.linie.length && v.szerokosc === u.szerokosc;
      for (let k = 0; k < 12; k++) { const m = (a + b) / 2, v = przy(m); if (tenSam(v)) { a = m; u = v; } else b = m; }
    }
    return { linie: u.linie, rozmiar: a, szerokosc: u.szerokosc, pionowo: pion };
  }

  // --- „Leży tu, bo” -------------------------------------------------------------------------------------------------
  const MIES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const kiedyTekst = (iso, en = false) => {
    const d = new Date(iso);
    if (!iso || Number.isNaN(d.getTime())) return '';
    return en ? ` on ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}` : ` ${d.getUTCDate()} ${MIES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  };
  const bezSlownika = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]);
  const NAZWY_MIAR = { a28: 'aktywności z 28 dni', a90: 'aktywności z 90 dni', c: 'liczby commitów', br: 'liczby gałęzi', eq: 'po równo' };
  // Zdanie zaczyna się od stanu, o którym mówi (R2, 15 XII: Muse czytał „Wypełnia okno…” i „Nikt jej jeszcze nie położył…”
  // jako sprzeczność, bo oba brzmiały jak prawda o całej rzeczy).
  function lezyTuBo(rzecz, miejsce, regula, opcje = {}) {
    const t = opcje.t || bezSlownika, s = lezyTuBoGole(rzecz, miejsce, regula, { ...opcje, t });
    return (opcje.stan === 'ciekly' ? t('W stanie ciekłym (mozaika)') : t('W stanie stałym')) + ': ' + s.charAt(0).toLocaleLowerCase('pl') + s.slice(1);
  }
  // waga miejsca, które rzecz zajmuje: iloczyn m od korzenia do niej, bez dzielnicy drobnych (tę waży budowa, nie ręka)
  const wagaMiejsca = (n, id, m = 1) => (!n ? null : 'r' in n ? (n.r === id ? m * mnoznik(n) : null) : 'g' in n ? wagaMiejsca(n.w, id, m * (n.g === 'drobne' ? 1 : mnoznik(n))) : wagaMiejsca(n.a, id, m * mnoznik(n)) ?? wagaMiejsca(n.b, id, m * mnoznik(n)));
  function lezyTuBoGole(rzecz, miejsce, regula, { stan = 'staly', nazwa = (k) => k, ja = null, odsunieta = false, przeniesiona = false, t, en = false } = {}) {
    const R = regula || {};
    const id = rzecz && rzecz.id;
    const kto = (k) => (k ? nazwa(k) || k : t('ktoś'));
    if (stan === 'ciekly') {
      const miara = t(NAZWY_MIAR[R.miara] || NAZWY_MIAR.a28);
      // ręka zmienia wielkość linią (waga rzeczy) albo przestawieniem (rzecz bierze pole miejsca, na które ją puszczono)
      const wg = (R.wagi && ok(R.wagi[id]) && Math.abs(R.wagi[id] - 1) > 1e-9) || Object.values(R.drzewa || {}).some((d) => Math.abs((wagaMiejsca(d && d.korzen, id) ?? 1) - 1) > 1e-6);
      const wielkosc = R.miara === 'eq' ? t('wszystkie po równo') : t('większe według {0}', miara);
      const czesci = [];
      if (przeniesiona) czesci.push(t('ręka przeniosła ją do innej rodziny'));
      else if (R.z === 'reka') czesci.push(t('układ okna ułożyła ręka'));
      if (wg) czesci.push(t('ręka zmieniła jej wielkość'));
      if (czesci.length) return t('Wypełnia okno według reguły ({0}); {1}.', wielkosc, czesci.join(t(', a ')));
      return t('Wypełnia okno według reguły: {0}, sąsiedzi jak w układzie z ręki.', wielkosc);
    }
    const m = miejsce || null;
    if (!m || !ok(m.x) || !ok(m.y)) {
      return odsunieta
        ? t('Nikt jej jeszcze nie położył ręką: reguła trzyma rodziny razem, a tę odsunęła spod rzeczy położonej ręką.')
        : t('Nikt jej jeszcze nie położył ręką: reguła trzyma rodziny razem, większe wyżej.');
    }
    const kiedy = kiedyTekst(m.kiedy, en);
    const od = m.od && m.od !== m.kto ? t(', a miejsce wymyślił {0}', kto(m.od)) : '';
    if (m.zrodlo === 'agent') return t('Położył ją tu agent {0}.', kto(m.kto) + kiedy + od);
    if (m.zrodlo === 'propozycja') return t('To miejsce proponuje {0}; czeka na decyzję.', kto(m.kto) + kiedy);
    if (m.zrodlo === 'regula') return m.kto ? t('Położyła ją tu reguła włączona przez {0}.', kto(m.kto) + kiedy) : t('Położyła ją tu reguła{0}.', kiedy);
    return ja && m.kto === ja ? t('Położyłeś ją tu{0}.', kiedy + od) : t('Położył ją tu {0}.', kto(m.kto) + kiedy + od);
  }

  // --- most do silnika ręki ------------------------------------------------------------------------------------------
  const znakGrupy = (g) => String(g.znak ?? g.id);
  function stanDlaReki(staly, grupy = [], { kamera = null, ustawienia = null } = {}) {
    const P = prostokatyZ(staly);
    const gs = (grupy || []).filter((g) => g && Array.isArray(g.czlonkowie)).map((g) => ({ id: znakGrupy(g), czlonkowie: g.czlonkowie.filter((i) => P.has(i)), gniazda: Array.isArray(g.gniazda) ? g.gniazda : [] }))
      .filter((g) => g.czlonkowie.length).sort((a, b) => (a.id < b.id ? -1 : 1));
    const grupaRzeczy = new Map();
    for (const g of gs) for (const i of g.czlonkowie) if (!grupaRzeczy.has(i)) grupaRzeczy.set(i, g.id);
    const rzeczy = [...P].sort(([a], [b]) => (String(a) < String(b) ? -1 : 1)).map(([id, p]) => ({ id, ...kopia(p), grupa: grupaRzeczy.get(id) ?? null }));
    // gniazda grupa/1 jak pisze je Warsztat: {id, x, y, w, h}, lewy górny róg w świecie widoku
    const gniazda = [];
    for (const g of gs) for (const s of g.gniazda) if (s && P.has(s.id) && [s.x, s.y, s.w, s.h].every(ok)) gniazda.push({ id: s.id, grupa: g.id, ...kopia(s) });
    return { rzeczy, grupy: gs.map(({ id, czlonkowie }) => ({ id, czlonkowie })), gniazda, kamera, ustawienia };
  }
  function zAktuReki(akt, { widok = null, miejsca = null, grupy = null, zrodlo = null } = {}) {
    const zmiany = [];
    if (!akt) return zmiany;
    const M = jakoMapa(miejsca);
    for (const z of akt.zmiany || []) {
      const po = z.po, przed = z.przed || {};
      if (!po || ![po.x, po.y, po.w, po.h].every(ok)) continue;
      const c = doSrodka(po);
      void M;
      if (po.x === przed.x && po.y === przed.y && po.w === przed.w && po.h === przed.h) continue; // sama zmiana grupy: to zapis grupa/1
      // Rzecz położona ręką jest jego w całości (test Ściany nr 4): razem z miejscem idzie jej bieżący rozmiar, więc miara
      // już jej nie zmienia. Powrót: rozmiarZnowZMiary (zdejmuje w, h) albo podRegule (odkłada miejsce).
      zmiany.push({ co: 'poloz', rodzaj: 'miejsce/1', rzecz: z.id, cechy: { ...(widok ? { widok } : {}), rzecz: z.id, x: c.x, y: c.y, szer: po.w, wys: po.h, ...(zrodlo ? { zrodlo } : {}) } });
    }
    if (akt.grupy) {
      const opis = new Map((grupy || []).map((g) => [znakGrupy(g), g]));
      const przed = new Map((akt.grupy.przed?.grupy || []).map((g) => [g.id, g]));
      const po = new Map((akt.grupy.po?.grupy || []).map((g) => [g.id, g]));
      const gn = (strona, gid) => (akt.grupy[strona]?.gniazda || []).filter((s) => s.grupa === gid).map((s) => ({ id: s.id, ...kopia(s) })).sort((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
      for (const [gid, g] of [...po].sort(([a], [b]) => (a < b ? -1 : 1))) {
        const cz = g.czlonkowie.slice().sort(), g0 = przed.get(gid);
        const gnPo = gn('po', gid);
        if (g0 && JSON.stringify(g0.czlonkowie.slice().sort()) === JSON.stringify(cz) && JSON.stringify(gn('przed', gid)) === JSON.stringify(gnPo)) continue;
        const o = opis.get(gid) || {};
        zmiany.push({ co: 'poloz', rodzaj: 'grupa/1', znak: gid, cechy: { ...(widok ? { widok } : {}), znak: gid, ...(o.nazwa ? { nazwa: o.nazwa } : {}), ...(o.ton ? { ton: o.ton } : {}), czlonkowie: cz, ...(gnPo.length ? { gniazda: gnPo } : {}) } });
      }
      for (const gid of [...przed.keys()].sort()) if (!po.has(gid)) zmiany.push({ co: 'odloz', rodzaj: 'grupa/1', znak: gid });
    }
    return zmiany;
  }

  // szukanie w miejscu: nazwa, repozytorium i jego opis; to samo mówi, co gaśnie, i co zaznacza Enter
  const pasuje = (r, fraza) => { const f = String(fraza || '').trim().toLowerCase(); return !f || (r.zawartosc || []).some((x) => pasuje(x, f)) || `${r.nazwa} ${r.repo ? r.repo.name + ' ' + (r.repo.desc || '') : ''}`.toLowerCase().includes(f); };

  return {
    pasuje,
    STALE, MIARY, rozmiarZMiary, maxMiary, wagaRzeczy, rozmiarRzeczy, zSrodka, doSrodka,
    ukladStaly, wolneMiejsce, postura, zbudujDrzewo, ukladCiekly, drzewoDla, stanCiekly, dopasujDoRzeczy, nadmuchajOdNowa, bezPoprawek, rodzinyZReki, rodzinaWRece, wyjmijZDrzew,
    ciecieW, linieW, udzialZPunktu, przesunCiecie, strefaUpuszczenia, celUpuszczenia, zamien, wstawObok, ruchMozaiki, podgladUpuszczenia, celDzielnicy, podgladDzielnicy, celNazwy, podgladRodziny,
    rekaPrzyT, miejsceZUpuszczenia, osiadzie, rozmiarZnowZMiary, podRegule, liczby: liczbyZ, LICZBY_DOMYSLNE, drabinaZ,
    lupa, przejscie, naEkran,
    czesciKarty, ulozImiePlynnie, lezyTuBo, stanDlaReki, zAktuReki,
    SKLAD_DOMYSLNY, szczebelSkladu, przepisSkladu, skladRzeczy, wolaSkladu, kolejnoscSkladu, przydzialMiejsca, ulozImieRzeczy,
    barwy: kolor && typeof kolor.barwyZycia === 'function' ? kolor.barwyZycia : null,
  };
}
