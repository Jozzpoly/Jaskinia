// Drabina przedstawień: kiedy karta (i blok rodziny) pokazuje imię, podpis rodziny, wiersz życia, opis i gałęzie.
// Czyste funkcje, bez DOM. Wartość domyślna to rachunek Startu z pnia 057c9a5 (start.mjs: podpis rodziny w. 242,
// imię w. 301–310, wiersz życia w. 343, opis w. 375, gałęzie w. 391), więc Start z nią rysuje to samo co przedtem.
// Opis wartości, sprawdzania i podziału pracy: wspólna pamięć agentów, wplywy/2026-11-19-opus-czat-orientacja-i-klocek-drabina.md.
// Ta wartość jest domyślną pokrętła `wyglad.karta.drabina` (public/pokretla.mjs; typ i reguła: public/drabina.mjs,
// worker/ustawienia.mjs). Start bierze drabinę z ustawień, a gdy Miejsce nic nie mówi albo jest tryb bezpieczny, z tej stałej.
// Napisał Opus czatu, 19 XI 2026.

const zamroz = (o) => Object.freeze(o);

// Liczby w pełnej precyzji: 1/9, 1/3,4, 1/1,5 i 1/1,4 to te same liczby, które stoją w opisie wartości.
export const DRABINA_DOMYSLNA = zamroz({
  szczeble: zamroz([
    zamroz({ co: 'imie', miara: zamroz({ szer: 1 / 9, wys: 1 / 3.4 }), rozmiar: zamroz({ od: 9, do: 34 }),
      ucinaj: zamroz({ szer_od: 64, wys_od: 20, rozmiar: 9.5 }) }),
    zamroz({ co: 'podpis_rodziny', miara: zamroz({ szer: 1 }), od: 60, do: 160 }),
    zamroz({ co: 'zycie', miara: zamroz({ szer: 1 / 1.5, wys: 1 }), od: 62, do: 96 }),
    zamroz({ co: 'opis', miara: zamroz({ szer: 1 / 1.4, wys: 1 }), od: 100, do: 150 }),
    zamroz({ co: 'galezie', miara: zamroz({ szer: 1, wys: 1.3 }), od: 300, do: 460 }),
  ]),
});

// Szczebel o danym `co`: z podanej drabiny, a gdy go w niej nie ma (albo drabiny nie ma), z wartości domyślnej.
// Szczebel o `co`, którego twarz nie zna, po prostu nigdy nie jest pytany.
// Reguła (public/drabina.mjs) dopuszcza dla każdego `co` oba rodzaje szczebla, bo nie zna elementów twarzy. Ta twarz
// czyta imię jako szczebel ciągły (rozmiar), a resztę jako przenikanie; szczebel innego rodzaju niż domyślny dla tego
// `co` traktuje jak brak i bierze domyślny. Bez tego wartość {co: "imie", od, do} wywróciłaby rysowanie.
const rodzaj = (s) => (s && 'rozmiar' in s ? 'rozmiar' : 'przenikanie');
export function szczebel(drabina, co) {
  const domyslny = DRABINA_DOMYSLNA.szczeble.find((s) => s.co === co) || null;
  const z = drabina && Array.isArray(drabina.szczeble) ? drabina.szczeble.find((s) => s && s.co === co) : null;
  return z && (!domyslny || rodzaj(z) === rodzaj(domyslny)) ? z : domyslny;
}

// Miara elementu dla szczebla: mniejsza z (szerokość × szer, wysokość × wys); wymiar bez pola nie ogranicza.
export function miara(s, w, h) {
  const m = (s && s.miara) || {};
  let x = Infinity;
  if (typeof m.szer === 'number') x = Math.min(x, w * m.szer);
  if (typeof m.wys === 'number') x = Math.min(x, h * m.wys);
  return x;
}

// Widoczność szczebla od 0 do 1. Przenika liniowo od `od` do `do` (jak dawne `plynnie`); gdy `od` = `do`, to próg;
// `od` = `do` = 0 znaczy „zawsze”.
export function alfa(s, w, h) {
  if (!s) return 0;
  const m = miara(s, w, h);
  if (!(s.do > s.od)) return m >= s.od ? 1 : 0;
  return Math.max(0, Math.min(1, (m - s.od) / (s.do - s.od)));
}

// Rozmiar, od którego imię zaczyna próbować: miara przycięta do [rozmiar.od, rozmiar.do]. Start schodzi z niego
// co 1,5 px (do rozmiar.od), aż imię zmieści się w najwyżej trzech liniach; krok i linie zostają w twarzy.
export function rozmiarStartowy(s, w, h) {
  const r = s.rozmiar;
  return Math.max(r.od, Math.min(r.do, miara(s, w, h)));
}

// Rozmiar wersji uciętej wielokropkiem, gdy imię nie mieści się nawet w rozmiar.od; null, gdy karta jest za wąska
// albo za niska (albo szczebel nie ma `ucinaj`): wtedy zostaje sam kolor życia. Nigdy większy niż wysokość karty:
// wartość z Miejsca nie może kazać twarzy rysować pisma większego niż to, na czym ma się zmieścić.
export function ucieta(s, w, h) {
  const u = s && s.ucinaj;
  return u && w > u.szer_od && h > u.wys_od ? Math.min(u.rozmiar, h) : null;
}

// Ciąg rozmiarów, które imię próbuje po kolei, od największego. Z wartością domyślną to dokładnie dawny ciąg Startu
// (rozmiar startowy, potem co 1,5 px, dopóki nie mniej niż rozmiar.od; najwyżej 17 prób). Wartość z Miejsca przechodzi
// regułę zaplecza, ale reguła nie zna kosztu rysowania; druga linia Opusa Code (20 XI 00:35, zgłoszenie 72) pokazała
// wartość, przy której pętla robiła do 2·10^8 prób na kartę w każdej klatce i zawieszała twarz. Dlatego dwie granice
// po stronie twarzy, niezależne od wartości:
// - nie zaczyna od rozmiaru większego niż wysokość karty (imię wyższe niż karta i tak się nie zmieści);
// - najwyżej NAJWIECEJ_PROB prób: krok rośnie, gdy zakres jest szeroki, ale nigdy nie jest mniejszy niż 1,5 px.
export const NAJWIECEJ_PROB = 24;
export function probyRozmiaru(s, w, h) {
  const od = s.rozmiar.od;
  const start = Math.min(rozmiarStartowy(s, w, h), Math.max(od, h));
  const krok = Math.max(1.5, (start - od) / (NAJWIECEJ_PROB - 1));
  const proby = [];
  for (let r = start; r >= od && proby.length < NAJWIECEJ_PROB; r -= krok) proby.push(r);
  return proby;
}

// --- Imię jak na plakacie (2 XII 2026, Opus czatu) ---------------------------------------------------------------------
// Ślepa ręka 1 XII na telefonie: wiele kafelków bez imienia albo z imieniem uciętym (Feniks Studio, MiniFeniks, JV Web
// Public). Stara mapa działek składała każde imię jak plakat (stara Jaskinia, src/app.js, fitParcelLabels; opis we
// wspólnej pamięci agentów, rundy/2026-11-17-wizualnosc.md, § 3 p. 2): 1, 2 albo 3 linie w kilku szerokościach liter,
// wygrywa największe pismo (węższe litery i każda linia więcej kosztują trochę), w wysokiej wąskiej działce imię biegnie
// wzdłuż boku jak nazwa ulicy na mapie katastralnej. Tu ten sam rachunek na rozmiarach z drabiny: szczebel imienia mówi
// dalej, od jakiego rozmiaru imię zaczyna i poniżej jakiego nie schodzi (probyRozmiaru), a wersja ucięta zostaje na
// ostatek, gdy imię nie mieści się w żaden sposób. Czysta funkcja; pismo mierzy twarz (mierz) i podaje tu tylko liczby.

// Szerokości liter, które imię próbuje (procent szerokości kroju, jak font-stretch): szeroka, półszeroka, zwykła,
// półwąska, wąska. Szersza i węższa liczą się tylko wtedy, gdy krój naprawdę je ma: twarz mierzy napis w tej szerokości,
// a gdy wychodzi tyle samo co w zwykłej (krój bez osi szerokości, np. krój urządzenia), ta szerokość odpada. Liter nie
// rozciągamy ani nie ściskamy sztucznie: to zmieniłoby krój, a nie szerokość. Szerokie litery (6 XII 2026, Opus czatu)
// wracają ze starej mapy działek, która próbowała 112, 100, 88, 76 i 64%: w niskiej, szerokiej działce imię stoi
// szeroko i grubo jak na plakacie; Archivo (public/kroje/archivo.css) ma oś szerokości od 62 do 125%.
export const SZEROKOSCI_IMIENIA = Object.freeze([125, 112.5, 100, 87.5, 75]);
export const LINIA_IMIENIA = 1.18; // wysokość linii imienia w rozmiarach pisma (jak dotąd na Starcie)
export const KOSZT_LINII = 1.4; // px rozmiaru, który kosztuje każda linia ponad pierwszą (jak na starej mapie)
const waga = (st) => (0.82 + 0.18 * (st - 64) / 48) / (0.82 + 0.18 * 36 / 48); // zwykła = 1; 75% ≈ 0,90
// Pionowo (od dołu do góry), tylko w kafelku wyższym niż szerokim: gdy poziomo imię nie mieści się wcale, albo gdy
// pionowo pismo wychodzi co najmniej PION.zysk razy większe (w polu węższym niż PION.szer px, jak „wąska działka” starej
// mapy, wystarczy PION.zysk_waskie, bo tam poziomo imię i tak stoi w najmniejszym rozmiarze). Stara mapa brała pion tylko
// w działce węższej niż 60 px i wyższej niż 2,4 jej szerokości; tu decyduje zysk, bo mozaika stanu ciekłego (zwłaszcza na
// telefonie) ma wiele wysokich kafelków, w których poziomo imię stało w najmniejszym rozmiarze drabiny.
export const PION = Object.freeze({ szer: 60, zysk_waskie: 1.25, zysk: 1.6 });

// Zawijanie po słowach do najwyżej `ile` linii o szerokości `szer` (px przy rozmiarze `r`); null, gdy się nie da.
// Słowo nie jest cięte w środku: słowo szersze niż linia znaczy „nie w tym rozmiarze”.
function zawinSlowa(slowa, szer, r, ile, dlugosc) {
  const linie = [];
  let linia = '';
  for (const s of slowa) {
    const proba = linia ? linia + ' ' + s : s;
    if (dlugosc(proba) * r <= szer) { linia = proba; continue; }
    if (!linia || dlugosc(s) * r > szer) return null;
    linie.push(linia); linia = s;
    if (linie.length >= ile) return null;
  }
  if (linia) linie.push(linia);
  return linie.length && linie.length <= ile ? linie : null;
}

// Najlepsze ułożenie w polu `szer` × `wys` (px) przy rozmiarach probyRozmiaru(s, mw, mh): dla każdej szerokości liter
// i każdego rozmiaru zawijanie po słowach; wynik = rozmiar × waga szerokości − koszt linii. null, gdy nic nie pasuje.
function ulozWPolu(slowa, s, mw, mh, szer, wys, mierz, szerokosci) {
  let naj = null;
  const zwykla = mierz(slowa.join(' '), 100);
  for (const st of szerokosci) {
    if (st !== 100) { // krój tej szerokości nie ma: napis wychodzi tak samo szeroki jak w zwykłej
      const m = mierz(slowa.join(' '), st);
      if (st < 100 ? m >= zwykla * 0.985 : m <= zwykla * 1.015) continue;
    }
    const dlugosc = (t) => mierz(t, st) / 100;
    for (const r of probyRozmiaru(s, mw, mh)) {
      if (r > wys) continue; // pismo wyższe niż całe pole
      const ile = Math.max(1, Math.min(3, Math.floor(wys / (r * LINIA_IMIENIA))));
      const linie = zawinSlowa(slowa, szer, r, ile, dlugosc);
      if (!linie) continue;
      const wynik = r * waga(st) - (linie.length - 1) * KOSZT_LINII;
      if (!naj || wynik > naj.wynik + 1e-9) naj = { linie, rozmiar: r, szerokosc: st, wynik };
    }
  }
  return naj;
}

// Imię dla kafelka: { linie, rozmiar, szerokosc, pionowo } albo null (wtedy twarz sięga po wersję uciętą z `ucieta`).
// karta: { w, h } kafelka na ekranie (miara szczebla); pole: { szer, wys } miejsce na imię w poziomie (bez marginesów,
// pasa życia i wiersza na dole). Pionowo pole się obraca: imię biegnie wzdłuż wysokości, a linie leżą obok siebie,
// i szczebel mierzy kafelek tak, jak widzi go imię (szerokość z wysokością na odwrót).
// mierz(tekst, szerokosc) to szerokość napisu w px przy piśmie 100 px w danej szerokości liter (twarz pamięta wyniki).
// opcje.pion = false: tylko poziomo (twarz tak robi, gdy kafelek pokazuje już opis, który stoi pod imieniem).
export function ulozImie(tytul, s, karta, pole, mierz, { szerokosci = SZEROKOSCI_IMIENIA, pion = true } = {}) {
  const slowa = String(tytul || '').split(/\s+/).filter(Boolean);
  if (!slowa.length || !s || !s.rozmiar || !(pole.szer > 0) || !(pole.wys > 0)) return null;
  const poziomo = ulozWPolu(slowa, s, karta.w, karta.h, pole.szer, pole.wys, mierz, szerokosci);
  const jako = (u, pionowo) => u && { linie: u.linie, rozmiar: u.rozmiar, szerokosc: u.szerokosc, pionowo };
  if (!pion || !(karta.h > karta.w)) return jako(poziomo, false);
  const wzdluz = ulozWPolu(slowa, s, karta.h, karta.w, pole.wys, pole.szer, mierz, szerokosci);
  const zysk = pole.szer < PION.szer ? PION.zysk_waskie : PION.zysk;
  return wzdluz && (!poziomo || wzdluz.rozmiar >= zysk * poziomo.rozmiar) ? jako(wzdluz, true) : jako(poziomo, false);
}
