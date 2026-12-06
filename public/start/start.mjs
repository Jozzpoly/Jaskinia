// Start: szkielet (17 XI 2026). Status: próba (TYMCZASOWE.md). Jego projekty w przestrzeni, w dwóch stanach:
// stałym (leżą tam, gdzie je położył) i ciekłym (wypełniają okno, ważniejsze większe), z przełącznikiem i suwakiem.
// Podział pracy (materiał Ściany, par. 8 pkt 1): świat osobno od rysowania. swiat.mjs liczy, co leży gdzie;
// ten plik tylko to rysuje na płótnie (rysuje to, co widać, i tylko po zmianie) i zamienia ruchy ręki w ruchy w Miejscu.
// Płótno, nie element strony na każdą rzecz: kampania Skala zmierzyła, że przy 579 rzeczach elementy strony gubią
// klatki przy przełączniku, a płótno nie (wizualność, par. 7).
// Co jest stanem oka (nie trafia do Miejsca): kamera, liczba stały/ciekły, wybrana rzecz. Co jest zapisem: położenie
// rzeczy z ręki, przy puszczeniu, jako rzecz rodzaju miejsce w widoku Start (więc ma autora, historię i prawa z obszaru).
import { Drzwi } from './drzwi.mjs';
import { stanOka } from '../oko.mjs';
import { czasownikiTwarzy } from '../reka.mjs';
import { NAZWY_POKRETEL, Pokretla, KOLORY, RODZAJE_USTAWIEN, krojNaCss, polaczPodglad } from '../pokretla.mjs';
import { rodzinaKroju } from '../kroje.mjs';
import { zamontujOkna, pamiecPrzegladarki } from '../okna-swiatow.mjs';
import { szczebel, alfa, ucieta, ulozImie, LINIA_IMIENIA } from './drabina.mjs';
import { barwyZycia } from './kolor-zycia.mjs';
// Koniec rampy życia (dawno): błękit starej mapy (jaskinia.css --g1), jasny i ciemny.
const DAWNE = { jasna: '#bcd2e6', ciemna: '#24507a' };
import { zbudujSwiat, ukladStaly, poleCieklego, ukladCiekly, miedzy, lagodnie, krotkieImie, zywosc, galezieWPolu, trafienie,
  kolejnoscRysowania, naEkran, naSwiat, kameraNa, przybliz, swiatPodAdresem, LEGENDA_ZYCIA, KARTA, SKALA } from './swiat.mjs';
import { przyjmijSygnaly, dopiszZdarzenie, punktyWykresu, opisSygnalu, opisZdarzen } from './mowa.mjs';
import { etykietaPokretla, pokazWartosc, grupuj, skadWartosci, ruchWartosci, wartoscZPola,
  ZMIENIALNE, CZYTANYCH_NAJWYZEJ, RZECZ_ID, ZESTAWY } from './suwaki.mjs';
import { utworzGospodarzaOkna } from '../gospodarz-okna.mjs';
import { kluczOtwartych, zapisOtwartych, odczytOtwartych, podzielDoPrzywrocenia, scalZZostawionymi } from './otwarte.mjs';

const $ = (id) => document.getElementById(id);
const el = (znacznik, cechy = {}, ...dzieci) => {
  const e = document.createElement(znacznik);
  for (const [k, w] of Object.entries(cechy)) {
    if (w === null || w === undefined || w === false) continue;
    if (k === 'tekst') e.textContent = w; else if (k === 'klik') e.addEventListener('click', w); else if (k === 'klasa') e.className = w; else e.setAttribute(k, w === true ? '' : w);
  }
  for (const d of dzieci.flat()) if (d !== null && d !== undefined && d !== false) e.append(d);
  return e;
};
// Wkłada dzieci do elementu, pomijając puste: zwykłe append(null) wpisałoby na stronę słowo "null".
const wloz = (rodzic, ...dzieci) => { rodzic.append(...dzieci.flat().filter((d) => d !== null && d !== undefined && d !== false)); return rodzic; };
const kiedy = (iso) => {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(min)) return '';
  if (min < 1) return 'przed chwilą';
  if (min < 60) return min + ' min temu';
  if (min < 60 * 36) return Math.round(min / 60) + ' godz. temu';
  const dni = Math.round(min / 1440);
  return dni < 60 ? dni + ' dni temu' : Math.round(dni / 30) + ' mies. temu';
};
const lp = (n, a, b, c) => `${n} ${n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c)}`;

// --- stan ------------------------------------------------------------------------------------------------------------
const OKO = 'jaskinia:start:oko';
const plotno = $('plotno'), ctx = plotno.getContext('2d');
const okno = { w: 1, h: 1 };
let dpr = 1, gora = 40, dol = 0;       // gora: wysokość paska, pod którym nie rysujemy rzeczy przy "cały widok"; dol: legenda życia u dołu
let swiat = null, staly = null, ciekly = null, pole = null, widok = null;
let t = (() => { try { const z = JSON.parse(localStorage.getItem(OKO) || 'null'); return z && Number.isFinite(z.t) ? Math.max(0, Math.min(1, z.t)) : 1; } catch { return 1; } })();
let kam = null, animT = null, animKam = null, suwakWRuchu = false;
let kamZReki = false;       // ręka ruszyła widok (przesunięcie, przybliżenie): odtąd widok nie kładzie się sam
const pokazane = new Map();           // id -> prostokąt świata, który teraz widać (dogania cel)
const wToku = new Map();              // id -> miejsce położone ręką, zanim Miejsce je potwierdzi
let kolejnosc = [], strefy = [];      // kolejność rysowania i miejsca do dotknięcia narysowane w ostatniej klatce
let wybrany = null, ciagnie = null, celZamiany = null, nad = null;
let zaplanowana = false, ostatniaKlatka = 0;
const drzwi = new Drzwi({ naZmiane: poZmianie, naStan: rysujPasek });
// Strona gospodarza: na pniu leży pod „/” (z ?zostan, żeby nie odbiła do Startu). Pod jego adresem od 1 XII (#116) „/”
// to jego strona główna, a strona gospodarza leży pod /srodowisko/; znak „Jaskinia”, „czeka” i „cała karta” prowadziły
// tam na jego stronę (druga linia po fakcie na #116, 2 XII). Jedno pytanie HEAD o plik statyczny mówi, gdzie ona jest;
// bazy nie rusza. Karta „#rzecz=” działa na stronie gospodarza pod każdym adresem (srodowisko.js, kartaZAdresu).
const adresGospodarza = { strona: '/?zostan', karta: '/#rzecz=' };
fetch('/srodowisko/', { method: 'HEAD', cache: 'no-store' }).then((o) => {
  if (!o.ok) return;
  adresGospodarza.strona = '/srodowisko/';
  adresGospodarza.karta = '/srodowisko/#rzecz=';
  for (const a of document.querySelectorAll('#pasek a.znak, #czeka')) a.setAttribute('href', adresGospodarza.strona);
  for (const a of document.querySelectorAll('a[data-karta]')) a.setAttribute('href', adresGospodarza.karta + a.dataset.karta);
}).catch(() => { /* bez odpowiedzi zostają adresy pnia */ });
// świat w oknie Startu (suwaki, krok 1; niżej przy przygotujSuwaki): sekcja okna -> { gosc, nazwa, czyta, dla, chce, … }
const swiatyOkien = new WeakMap();

// --- kolory z motywu (zmienne CSS), przeliczane przy zmianie jasny/ciemny --------------------------------------------
let K = {};
// Barwa jako [r, g, b, krycie]: krycie z dwóch ostatnich cyfr zapisu #rrggbbaa, bez nich 1.
const rgb = (hex) => { const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim()); const n = m ? parseInt(m[1], 16) : 0x808080; return [(n >> 16) & 255, (n >> 8) & 255, n & 255, m && m[2] ? parseInt(m[2], 16) / 255 : 1]; };
const mieszaj = (a, b, ile) => { const A = rgb(a), B = rgb(b), k = Math.max(0, Math.min(1, ile)), kanal = (i) => Math.round(A[i] + (B[i] - A[i]) * k), krycie = A[3] + (B[3] - A[3]) * k; return krycie >= 0.999 ? `rgb(${kanal(0)}, ${kanal(1)}, ${kanal(2)})` : `rgba(${kanal(0)}, ${kanal(1)}, ${kanal(2)}, ${Math.round(krycie * 1000) / 1000})`; };
function wczytajKolory() {
  const cs = getComputedStyle(document.documentElement);
  for (const n of ['tlo', 'plyta', 'tekst', 'ciche', 'akcent', 'linia', 'zywe', 'stare', 'znak', 'dawne']) K[n] = cs.getPropertyValue('--' + n).trim() || '#808080';
  pamiecBarw.clear();
  rysujLegende();
  popros();
}
// Kolor znaczy: im żywszy projekt, tym bardziej zielony, a dawny przechodzi w spokojny błękit, jak na starej mapie
// działek (kolor-zycia.mjs; do 2 XII płyta brała tylko 6–36% zieleni i stopnie legendy były nie do odróżnienia). Jedno
// miejsce dla kafelka, jego pasa życia, tuszu imienia i legendy (z: żywość od 0 do 1 albo null bez daty).
const pamiecBarw = new Map();
const barwy = (z) => { const klucz = z === null ? 'x' : Math.round(z * 50); let b = pamiecBarw.get(klucz); if (!b) { b = barwyZycia(z === null ? null : klucz / 50, K); pamiecBarw.set(klucz, b); } return b; };
const kolorPlyty = (z) => barwy(z).plyta;
const kolorPasa = (z) => (z === null ? K.stare : barwy(z).pas);
// Legenda życia w lewym dolnym rogu (1 XII 2026): bez niej zieleń kafelków nic nie mówiła ręce, która nie czytała kodu.
// Stara Jaskinia miała taką skalę pod mapą działek. Każdy stopień to mały kafelek w barwie płyty i pasa życia projektu,
// który ostatnio żył tyle dni temu; barwy idą za motywem, więc legenda przerysowuje się razem z nimi.
function rysujLegende() {
  const l = $('legenda');
  if (!l) return;
  if (!l.childNodes.length) {
    // ślepa ręka 1 XII: samo „żył:” nie mówiło, że chodzi o kolor kafelka; na szerokim ekranie zdanie wprost
    wloz(l, el('span', { klasa: 'legenda-tytul' }, el('span', { klasa: 'dlugi', tekst: 'kolor projektu mówi, kiedy ostatnio żył:' }), el('span', { klasa: 'krotki', tekst: 'żył:' })),
      LEGENDA_ZYCIA.map((s) => el('span', { klasa: 'legenda-stopien' }, el('i', { 'aria-hidden': 'true' }), el('span', { klasa: 'dlugi', tekst: s.dlugi }), el('span', { klasa: 'krotki', tekst: s.krotki }))));
  }
  const teraz = Date.now();
  l.querySelectorAll('.legenda-stopien i').forEach((znak, n) => {
    const z = zywosc(new Date(teraz - LEGENDA_ZYCIA[n].dni * 86400000).toISOString(), teraz);
    znak.style.background = kolorPlyty(z);
    znak.style.borderLeftColor = kolorPasa(z);
  });
}

// --- pokrętła: wygląd i odczucie są danymi w Miejscu, nie stałymi w tym pliku -------------------------------------------
// Wartości domyślne daje jedna tablica (public/pokretla.mjs), wartości z Miejsca drzwi /api/srodowisko/ustawienia,
// policzone dla widoku, który Start pokazuje. Zmiana pokrętła przez kogokolwiek dociera tu kanałem jak każda zmiana
// i twarz przerysowuje się bez przeładowania. Adres z ?bezpiecznie zostawia same wartości domyślne: wyjście z każdego
// zepsutego wyglądu.
const P = new Pokretla({ bezpiecznie: new URLSearchParams(location.search).has('bezpiecznie'), naZmiane: zastosujWyglad });
// Podgląd z panelu ustawień w innej karcie tego samego adresu: wartość w trakcie kręcenia, bez zapisu i bez serwera.
polaczPodglad(P);
// Dwie role kroju: tekst (liczby, podpisy, opisy) i imiona (nazwy rzeczy na kartach).
let KROJ = P.kroj('tekst').rodzina, KROJ_IMION = P.kroj('imiona').rodzina, GRUBOSC_IMION = 650;
let odciskUstawien = null, pytamOUstawienia = false;
function zastosujWyglad() {
  const system = matchMedia('(prefers-color-scheme: dark)').matches;
  const st = document.documentElement.style;
  for (const n of KOLORY) st.setProperty('--' + n, String(P.kolor(n, system)));
  st.setProperty('color-scheme', P.ciemna(system) ? 'dark' : 'light');
  // błękit dawnego życia (koniec rampy życia, kolor-zycia.mjs) idzie za jasnym albo ciemnym motywem; pokrętłem jeszcze nie jest
  st.setProperty('--dawne', P.ciemna(system) ? DAWNE.ciemna : DAWNE.jasna);
  const tekst = P.kroj('tekst'), imiona = P.kroj('imiona'), css = krojNaCss(tekst);
  // Krój z pliku w Miejscu: bajty przychodzą drzwiami i stają się krojem o własnej nazwie, który działa też na płótnie,
  // z osiami i grubością; dopóki się ładuje albo gdy pliku nie widać, zostaje rodzina zapasowa z wartości.
  const zBajtow = (k) => rodzinaKroju(k, { czytajBajty: (plik) => drzwi.bajty(plik), naGotowe: zastosujWyglad });
  KROJ = zBajtow(tekst);
  KROJ_IMION = zBajtow(imiona);
  GRUBOSC_IMION = imiona.grubosc === undefined ? 650 : Math.round(imiona.grubosc);
  // strona bierze rodzinę, grubość i osie; płótno rodzinę i grubość imion, a osie wtedy, gdy krój przyszedł z pliku
  document.body.style.fontFamily = KROJ;
  document.body.style.fontWeight = css.grubosc;
  document.body.style.fontVariationSettings = css.osie;
  wczytajKolory();
}
// Odcisk tego, co w spisie jest ustawieniem: ile takich rzeczy i która zmieniła się ostatnio. Inny odcisk znaczy
// "policz ustawienia od nowa"; ten sam znaczy, że zmiana dotyczyła czegoś innego i o ustawienia nie trzeba pytać.
const odciskZ = (rzeczy) => { let ile = 0, ostatnia = 0; for (const r of rzeczy) if (RODZAJE_USTAWIEN.includes(r.rodzaj)) { ile++; if (r.wersja > ostatnia) ostatnia = r.wersja; } return ile + ':' + ostatnia + ':' + (widok ? widok.id : ''); };
async function odswiezUstawienia() {
  if (P.bezpiecznie || pytamOUstawienia) return;
  pytamOUstawienia = true;
  try {
    for (let obieg = 0; obieg < 3; obieg++) {
      const odcisk = odciskZ(drzwi.rzeczy.values());
      if (odcisk === odciskUstawien) break;
      P.przyjmij(await drzwi.czytaj('/api/srodowisko/ustawienia?nazwy=' + NAZWY_POKRETEL + (widok ? '&dla=' + widok.id : '')));
      odciskUstawien = odcisk;
    }
  } catch { /* bez ustawień z Miejsca twarz zostaje przy wartościach, które ma */ } finally { pytamOUstawienia = false; }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', zastosujWyglad);

// --- zdanie o skutku --------------------------------------------------------------------------------------------------
function komunikat(tekst, zly = false) {
  const k = $('komunikat');
  k.textContent = tekst || '';
  k.className = zly ? 'komunikat zly' : 'komunikat';
  k.hidden = !tekst;
  clearTimeout(komunikat.zegar);
  if (tekst) komunikat.zegar = setTimeout(() => { k.hidden = true; }, zly ? 10000 : 4000);
}
$('komunikat').addEventListener('click', () => { $('komunikat').hidden = true; });

// --- świat z rzeczy ---------------------------------------------------------------------------------------------------
function poZmianie() {
  const rzeczy = [...drzwi.rzeczy.values()];
  widok = rzeczy.find((r) => r.rodzaj.startsWith('widok/') && r.cechy.nazwa === 'Start') || rzeczy.find((r) => r.rodzaj.startsWith('widok/')) || null;
  swiat = zbudujSwiat(rzeczy, { widok: widok ? widok.id : null, obszarWidoku: widok ? widok.obszar ?? null : null, wlasciciel: drzwi.opis ? drzwi.opis.wlasciciel : null });
  // Legenda tłumaczy kolor kafelków, więc bez kafelków jej nie ma: na pustym Miejscu, przy karcie „prywatne” i zanim
  // przyjdą dane (uwaga 2 Opusa Code pod #114: pusty Start pod jego adresem dostawał legendę koloru, którego nigdzie nie
  // było). Pas pod nią wraca wtedy płótnu (wymiar liczy dol z widocznej legendy).
  const lg = $('legenda'), bezKafelkow = !swiat.projekty.length;
  if (lg && lg.hidden !== bezKafelkow) { lg.hidden = bezKafelkow; wymiar(); }
  // położenie, które ręka właśnie zrobiła, zostaje na wierzchu, dopóki Miejsce nie odpowie
  for (const [id, m] of wToku) swiat.miejsca.set(id, { ...(swiat.miejsca.get(id) || {}), ...m });
  if (wybrany && !swiat.projekty.some((p) => p.id === wybrany)) wybrany = null;
  przelicz();
  if (!kam) kam = kameraNa(t >= 0.5 ? pole : staly.granice, okno, 20, gora, dol);
  rysujPasek(); rysujKarte(); rysujListe(); popros();
  rysujCofanie(); rysujUklady();
  odswiezUstawienia();
  powiedzSwiatom();
  przywrocOtwarte();
}
function przelicz() {
  if (!swiat) return;
  staly = ukladStaly(swiat);
  pole = poleCieklego(staly.granice, okno.w / Math.max(1, okno.h - gora - dol));
  ciekly = ukladCiekly(swiat, staly, pole);
  kolejnosc = null;
}
const poId = (id) => (swiat ? swiat.projekty.find((p) => p.id === id) : null);
// Gdzie rzecz ma teraz być (w świecie): między stanem stałym a ciekłym, a ciągnięta ręką pod palcem.
function cel(id) {
  const c = miedzy(staly.prostokaty.get(id), ciekly.get(id), lagodnie(t));
  if (ciagnie && ciagnie.id === id && ciagnie.ruszyl) return { x: ciagnie.x - c.w / 2, y: ciagnie.y - c.h / 2, w: c.w, h: c.h };
  return c;
}

// --- rysowanie --------------------------------------------------------------------------------------------------------
function popros() { if (!zaplanowana) { zaplanowana = true; requestAnimationFrame(klatka); } }
const pamiecLinii = new Map();
// Zawijanie tekstu po słowach (nazwa nie jest cięta w środku słowa); wynik pamiętany, bo liczy się w każdej klatce.
function zawin(tekst, czcionka, szer, ileLinii) {
  const klucz = czcionka + '|' + Math.round(szer) + '|' + ileLinii + '|' + tekst;
  let w = pamiecLinii.get(klucz);
  if (w) return w;
  ctx.font = czcionka;
  const slowa = String(tekst).split(/\s+/).filter(Boolean), linie = [];
  let linia = '', ucieto = false;
  for (const s of slowa) {
    // słowo, które samo nie mieści się w linii, zostaje ucięte z wielokropkiem, a nie ściśnięte
    if (!linia && ctx.measureText(s).width > szer) {
      let k = s;
      while (k.length > 1 && ctx.measureText(k + '…').width > szer) k = k.slice(0, -1);
      linie.push(k + '…'); ucieto = true; linia = '';
      break;
    }
    const proba = linia ? linia + ' ' + s : s;
    if (ctx.measureText(proba).width <= szer || !linia) { linia = proba; continue; }
    linie.push(linia); linia = s;
    if (linie.length === ileLinii) { ucieto = true; break; }
  }
  if (!ucieto && linia) linie.push(linia);
  if (linie.length > ileLinii) { linie.length = ileLinii; ucieto = true; }
  const zaSzeroka = linie.some((l) => ctx.measureText(l).width > szer);
  if (ucieto && linie.length && !linie[linie.length - 1].endsWith('…')) linie[linie.length - 1] = linie[linie.length - 1].replace(/[\s.,;:]*$/, '') + '…';
  w = { linie, zaSzeroka, ucieto };
  if (pamiecLinii.size > 4000) pamiecLinii.clear();
  pamiecLinii.set(klucz, w);
  return w;
}
// Szerokość napisu imienia przy piśmie 100 px w danej szerokości liter (ulozImie w ./drabina.mjs), pamiętana, bo imię
// układa się w każdej klatce; klucz ma krój i grubość, więc nowy krój liczy się od nowa. Szerokość liter to font-stretch
// płótna: krój, który jej nie ma, mierzy się tak samo jak zwykły, i wtedy drabina tę szerokość pomija.
const SLOWO_SZEROKOSCI = new Map([[100, 'normal'], [87.5, 'semi-condensed'], [75, 'condensed']]);
const pamiecMiar = new Map();
function mierzImie(tekst, st) {
  const klucz = GRUBOSC_IMION + '|' + KROJ_IMION + '|' + st + '|' + tekst;
  let w = pamiecMiar.get(klucz);
  if (w === undefined) {
    ctx.save();
    ctx.font = `${GRUBOSC_IMION} 100px ${KROJ_IMION}`; // shorthand zeruje szerokość liter, więc ona po nim
    ctx.fontStretch = SLOWO_SZEROKOSCI.get(st) || 'normal';
    w = ctx.measureText(tekst).width;
    ctx.restore();
    if (pamiecMiar.size > 8000) pamiecMiar.clear();
    pamiecMiar.set(klucz, w);
  }
  return w;
}
// Szczegół wchodzi płynnie, bez progu: kiedy który, mówi drabina przedstawień (./drabina.mjs), czytana z pokrętła
// `wyglad.karta.drabina` (wartość z Miejsca po sprawdzeniu regułą, w trybie bezpiecznym domyślna).
const drabina = () => P.w('wyglad.karta.drabina');
function zaokraglony(x, y, w, h, r) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y); ctx.arcTo(x + w, y, x + w, y + h, k); ctx.arcTo(x + w, y + h, x, y + h, k); ctx.arcTo(x, y + h, x, y, k); ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function klatka(teraz) {
  zaplanowana = false;
  const dt = Math.min(64, teraz - (ostatniaKlatka || teraz));
  ostatniaKlatka = teraz;
  if (!swiat || !K.tlo) return;
  let wRuchu = false;
  if (animT) {
    const k = animT.ms > 0 ? Math.min(1, (teraz - animT.od) / animT.ms) : 1;
    t = animT.z + (animT.na - animT.z) * lagodnie(k);
    $('suwak').value = String(Math.round(t * 100));
    if (k >= 1) { animT = null; zapiszOko(); rysujPasek(); } else wRuchu = true;
  }
  if (animKam) {
    const k = lagodnie(animKam.ms > 0 ? Math.min(1, (teraz - animKam.od) / animKam.ms) : 1);
    kam = { x: animKam.z.x + (animKam.na.x - animKam.z.x) * k, y: animKam.z.y + (animKam.na.y - animKam.z.y) * k, k: Math.exp(Math.log(animKam.z.k) + (Math.log(animKam.na.k) - Math.log(animKam.z.k)) * k) };
    if (k >= 1) animKam = null; else wRuchu = true;
  }
  // Rzeczy doganiają swój cel łagodnie, gdy układ zmienił się skokiem (puszczenie, zamiana, cudza zmiana na żywo).
  // Gdy cel sam płynie (suwak, przełącznik) albo rzecz jest pod palcem, idą za nim od razu.
  const wprost = suwakWRuchu || animT !== null;
  const tau = P.czas('odczucie.ruch.doganianie');
  const wsp = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
  for (const p of swiat.projekty) {
    const c = cel(p.id), s = pokazane.get(p.id);
    if (!s || wprost || (ciagnie && ciagnie.id === p.id)) { pokazane.set(p.id, c); continue; }
    const d = Math.max(Math.abs(c.x - s.x), Math.abs(c.y - s.y), Math.abs(c.w - s.w), Math.abs(c.h - s.h));
    if (d * kam.k < 0.5) pokazane.set(p.id, c);
    else { pokazane.set(p.id, { x: s.x + (c.x - s.x) * wsp, y: s.y + (c.y - s.y) * wsp, w: s.w + (c.w - s.w) * wsp, h: s.h + (c.h - s.h) * wsp }); wRuchu = true; }
  }
  for (const id of [...pokazane.keys()]) if (!staly.prostokaty.has(id)) pokazane.delete(id);
  rysuj();
  if (wRuchu) popros();
}

function rysuj() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = K.tlo;
  ctx.fillRect(0, 0, okno.w, okno.h);
  strefy = [];
  const teraz = Date.now();
  const st = lagodnie(t);
  // Podpisy rodzin: w stanie stałym nad rzeczami rodziny; w ciekłym gasną, bo tam o rodzinie mówi karta.
  const alfaRodzin = (1 - st) * 0.9;
  if (alfaRodzin > 0.02) {
    ctx.textBaseline = 'bottom'; ctx.textAlign = 'left';
    for (const r of staly.rodziny) {
      const e = naEkran(kam, okno, r);
      if (e.x > okno.w || e.y > okno.h || e.x + e.w < 0 || e.y + e.h < 0) continue;
      const rozmiar = Math.max(11, Math.min(30, 46 * kam.k));
      ctx.globalAlpha = alfaRodzin * alfa(szczebel(drabina(), 'podpis_rodziny'), e.w, e.h);
      ctx.fillStyle = K.ciche;
      ctx.font = `600 ${rozmiar}px ${KROJ}`;
      // podpis rodziny nie wychodzi poza swoje rzeczy: z daleka skraca się, zamiast wchodzić na sąsiednie karty
      const podpis = zawin(r.nazwa.toUpperCase(), ctx.font, Math.max(24, e.w), 1);
      ctx.fillText(podpis.linie[0] || '', e.x, e.y - 6);
    }
    ctx.globalAlpha = 1;
  }
  kolejnosc = kolejnoscRysowania(pokazane);
  if (ciagnie && ciagnie.ruszyl) kolejnosc = [...kolejnosc.filter((id) => id !== ciagnie.id), ciagnie.id];
  for (const id of kolejnosc) {
    const p = poId(id), s = pokazane.get(id);
    if (!p || !s) continue;
    const e = naEkran(kam, okno, s);
    if (e.x > okno.w || e.y > okno.h || e.x + e.w < 0 || e.y + e.h < 0 || e.w < 1 || e.h < 1) continue; // rysujemy tylko to, co widać
    rysujProjekt(p, e, teraz);
  }
  if (!swiat.projekty.length) {
    // Słowami ręki, w kilku liniach zamiast jednej ściśniętej (na telefonie zdanie zgniatało się do nieczytelnego paska).
    // Agent znajdzie drogę w /co-tu-jest; tu mówimy właścicielowi, co się stanie, nie jaki ruch to robi.
    ctx.fillStyle = K.ciche; ctx.font = '15px ' + KROJ; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const pusto = zawin('Tu jeszcze nic nie leży. Gdy agent albo obserwator faktów przyniesie projekty, pojawią się tu same.', ctx.font, Math.min(520, okno.w - 40), 4);
    const y0 = (gora + okno.h) / 2 - (pusto.linie.length - 1) * 11;
    pusto.linie.forEach((l, i) => ctx.fillText(l, okno.w / 2, y0 + i * 22));
  }
}

function rysujProjekt(p, e, teraz) {
  const z = zywosc(p.zycie, teraz);
  const ciagniety = ciagnie && ciagnie.ruszyl && ciagnie.id === p.id;
  const r = Math.min(Math.max(0, Number(P.w('wyglad.karta.rog')) || 0), e.w * 0.06, e.h * 0.1);
  ctx.save();
  if (ciagniety) { const c = P.w('odczucie.reka.cien_niesionej') || {}; ctx.shadowColor = typeof c.kolor === 'string' ? c.kolor : 'transparent'; ctx.shadowBlur = Math.max(0, Number(c.rozmycie) || 0); ctx.shadowOffsetX = Number(c.x) || 0; ctx.shadowOffsetY = Number(c.y) || 0; ctx.globalAlpha = 0.94; }
  zaokraglony(e.x, e.y, e.w, e.h, r);
  ctx.fillStyle = kolorPlyty(z);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = wybrany === p.id || celZamiany === p.id ? 2.5 : 1;
  ctx.strokeStyle = celZamiany === p.id ? K.znak : (wybrany === p.id ? K.akcent : K.linia);
  if (celZamiany === p.id) ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (e.w > 26 && e.h > 20) {
    ctx.save();
    zaokraglony(e.x, e.y, e.w, e.h, r);
    ctx.clip();
    // pasek życia przy lewej krawędzi
    ctx.fillStyle = kolorPasa(z);
    ctx.fillRect(e.x, e.y, Math.max(3, Math.min(6, e.w * 0.02)), e.h);
    rysujTresc(p, e, teraz);
    ctx.restore();
  }
  ctx.restore();
}

function rysujTresc(p, e, teraz) {
  const pad = Math.max(6, Math.min(16, e.w * 0.05));
  const szer = e.w - 2 * pad - 4;
  let y = e.y + pad;
  // Imię jest bohaterem: składa się jak plakat (ulozImie w ./drabina.mjs): 1–3 linie bez cięcia w środku słowa, węższe
  // litery, gdy krój je ma, a w wysokim wąskim kafelku wzdłuż boku; wygrywa największe pismo w granicach szczebla imienia.
  // Gdy wiersz życia na dole już wchodzi, imię zostawia mu miejsce; gdy imię bez tego miejsca by się nie zmieściło,
  // bierze je, a wiersz życia czeka. Gdy imię nie mieści się w żaden sposób, zostaje jego początek z wielokropkiem.
  const sImie = szczebel(drabina(), 'imie');
  const alfaMeta = alfa(szczebel(drabina(), 'zycie'), e.w, e.h);
  const wiersz = alfaMeta > 0.02 ? 14 : 0; // wiersz życia: pismo 12 px przy dolnym marginesie i odstęp
  const karta = { w: e.w, h: e.h };
  // opis stoi pod imieniem, więc kafelek, który już go pokazuje, ma imię poziomo
  const alfaOpis = alfa(szczebel(drabina(), 'opis'), e.w, e.h);
  const opcje = { pion: !(alfaOpis > 0.02 && p.opis) };
  let ulozenie = ulozImie(p.tytul, sImie, karta, { szer, wys: e.h - 2 * pad - wiersz }, mierzImie, opcje);
  let bezWiersza = false;
  if (!ulozenie && wiersz) { ulozenie = ulozImie(p.tytul, sImie, karta, { szer, wys: e.h - 2 * pad }, mierzImie, opcje); bezWiersza = !!ulozenie; }
  let rozmiar = ulozenie ? ulozenie.rozmiar : 0;
  let nazwa = ulozenie ? { linie: ulozenie.linie } : null;
  const pionowo = !!(ulozenie && ulozenie.pionowo);
  const szerokoscLiter = SLOWO_SZEROKOSCI.get(ulozenie ? ulozenie.szerokosc : 100) || 'normal';
  // Z daleka (działka nie szersza niż `ucinaj.szer_od` albo nie wyższa niż `ucinaj.wys_od` w drabinie; domyślnie 64 i 20 px)
  // zostaje sam kolor życia: trzy litery z wielokropkiem niczego nie mówią.
  // Imię wraca przy pierwszym przybliżeniu albo po dotknięciu (karta rzeczy).
  const rUcieta = nazwa ? null : ucieta(sImie, e.w, e.h);
  if (rUcieta) { rozmiar = rUcieta; nazwa = zawin(p.tytul, `${GRUBOSC_IMION} ${rozmiar}px ${KROJ_IMION}`, szer, Math.max(1, Math.min(3, Math.floor((e.h - 2 * pad) / (rozmiar * LINIA_IMIENIA))))); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  if (nazwa && pionowo) {
    // Wzdłuż boku, od dołu do góry, jak nazwa ulicy na mapie katastralnej; linie leżą obok siebie, pierwsza przy pasie życia.
    const dlugosc = e.h - 2 * pad - (bezWiersza ? 0 : wiersz);
    ctx.save();
    ctx.font = `${GRUBOSC_IMION} ${rozmiar}px ${KROJ_IMION}`;
    ctx.fontStretch = szerokoscLiter;
    ctx.translate(e.x + pad + 4, e.y + pad + dlugosc);
    ctx.rotate(-Math.PI / 2);
    // tusz stopnia życia, tak jak imię w poziomie: przy nowej rampie stały tusz motywu bywa nieczytelny na płycie (KZ2)
    ctx.fillStyle = barwy(zywosc(p.zycie, teraz)).tusz;
    let lx = 0;
    for (const l of nazwa.linie) { ctx.fillText(l, 0, lx, dlugosc); lx += rozmiar * LINIA_IMIENIA; }
    ctx.restore();
  } else if (nazwa) {
    // Gdy projekt jest większy niż okno, jego imię trzyma się widocznego rogu, żeby było wiadomo, w czym się jest.
    const wys = nazwa.linie.length * rozmiar * LINIA_IMIENIA;
    const nx = Math.max(e.x + pad + 4, Math.min(8, e.x + e.w - 120)), ny = Math.max(y, Math.min(gora + 8, e.y + e.h - pad - wys));
    const przyklejone = nx > e.x + pad + 4.5 || ny > y + 0.5;
    ctx.save();
    ctx.font = `${GRUBOSC_IMION} ${rozmiar}px ${KROJ_IMION}`;
    ctx.fontStretch = szerokoscLiter;
    if (przyklejone) {
      const sz = Math.max(...nazwa.linie.map((l) => ctx.measureText(l).width));
      ctx.fillStyle = mieszaj(K.plyta, K.tlo, 0.5); ctx.globalAlpha *= 0.9;
      zaokraglony(nx - 6, ny - 4, sz + 12, wys + 6, 6); ctx.fill();
      ctx.globalAlpha /= 0.9;
    }
    ctx.fillStyle = przyklejone ? K.tekst : barwy(zywosc(p.zycie, teraz)).tusz;
    let ly = ny;
    for (const l of nazwa.linie) { ctx.fillText(l, nx, ly, przyklejone ? undefined : szer); ly += rozmiar * LINIA_IMIENIA; }
    ctx.restore();
    y += wys;
  }
  // Obecność: kto z uczestników jest teraz przy tej rzeczy (prawdziwe połączenie, nie ozdoba).
  const przyTym = drzwi.obecni.lista.filter((o) => o.przy === p.id && o.kto !== drzwi.imie);
  if (przyTym.length && e.w > 70) {
    ctx.font = '600 11px ' + KROJ;
    const napis = przyTym.map((o) => o.kto).join(', ');
    const sz = Math.min(szer, ctx.measureText(napis).width + 14);
    ctx.fillStyle = K.akcent;
    zaokraglony(e.x + e.w - pad - sz, e.y + pad, sz, 18, 9); ctx.fill();
    ctx.fillStyle = K.tlo; ctx.textBaseline = 'middle';
    ctx.fillText(napis, e.x + e.w - pad - sz + 7, e.y + pad + 9.5, sz - 12);
    ctx.textBaseline = 'top';
  }
  const dol = e.y + e.h - pad;
  // Wiersz na dole: kiedy żyło, ile gałęzi, ile słów; wchodzi płynnie, gdy działka rośnie (miejsce zostawia mu imię wyżej).
  let metaGora = dol;
  if (alfaMeta > 0.02 && !bezWiersza) {
    const cz = [];
    if (p.zycie) cz.push('żyje: ' + kiedy(p.zycie));
    if (p.stan) cz.push(p.stan);
    const ileG = (swiat.galezie.get(p.id) || []).length || p.ileGalezi;
    if (ileG) cz.push(lp(ileG, 'gałąź', 'gałęzie', 'gałęzi'));
    const slow = swiat.ileSlow.get(p.id);
    if (slow) cz.push('słowa: ' + slow);
    ctx.globalAlpha *= alfaMeta;
    ctx.fillStyle = barwy(zywosc(p.zycie, teraz)).cichy || K.ciche; ctx.font = '12px ' + KROJ; ctx.textBaseline = 'bottom';
    const zagrajSzer = p.zagraj && e.w > 150 ? 84 : 0;
    const meta = zawin(cz.join(' · '), '12px ' + KROJ, szer - zagrajSzer, 1);
    ctx.font = '12px ' + KROJ;
    if (meta.linie.length) ctx.fillText(meta.linie[0], e.x + pad + 4, dol);
    ctx.globalAlpha /= alfaMeta;
    ctx.textBaseline = 'top';
    metaGora = dol - 18;
    // Wejście do grania: pigułka w rogu, którą da się dotknąć.
    if (zagrajSzer) {
      const pw = 74, ph = 24, px = e.x + e.w - pad - pw, py = dol - ph + 3;
      ctx.globalAlpha *= alfaMeta;
      ctx.fillStyle = K.akcent; zaokraglony(px, py, pw, ph, 12); ctx.fill();
      ctx.fillStyle = K.tlo; ctx.font = '600 12px ' + KROJ; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.wKarcie ? 'Zagraj ↗' : 'Zagraj', px + pw / 2, py + ph / 2 + 0.5);
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.globalAlpha /= alfaMeta;
      strefy.push({ typ: 'zagraj', id: p.id, x: px - 8, y: py - 10, w: pw + 16, h: ph + 20 });
    }
  }
  // Jedno zdanie, czym projekt jest.
  if (alfaOpis > 0.02 && p.opis && nazwa && !pionowo) {
    const wys = 13.5 * 1.35, miejsce = metaGora - y - 6;
    const ile = Math.max(0, Math.min(e.h > 420 ? 4 : 6, Math.floor(miejsce / wys)));
    if (ile >= 1) {
      const o = zawin(p.opis, '13.5px ' + KROJ, szer, ile);
      ctx.globalAlpha *= alfaOpis;
      ctx.fillStyle = barwy(zywosc(p.zycie, teraz)).cichy || K.ciche; ctx.font = '13.5px ' + KROJ;
      y += 4;
      for (const l of o.linie) { ctx.fillText(l, e.x + pad + 4, y, szer); y += wys; }
      ctx.globalAlpha /= alfaOpis;
    }
  }
  // Z bliska projekt otwiera się: gałęzie jako działki w środku, świeższe większe. Wchodzą płynnie, w trakcie
  // przybliżania, a nie po nim.
  const gal = swiat.galezie.get(p.id);
  const alfaGal = alfa(szczebel(drabina(), 'galezie'), e.w, e.h);
  if (gal && gal.length && alfaGal > 0.02 && !pionowo) {
    const g0 = y + 10, g1 = metaGora - 6;
    if (g1 - g0 > 60) {
      ctx.globalAlpha *= alfaGal;
      for (const [g, pr] of galezieWPolu(gal, { x: e.x + pad + 4, y: g0, w: szer, h: g1 - g0 }, teraz)) {
        if (pr.x > okno.w || pr.y > okno.h || pr.x + pr.w < 0 || pr.y + pr.h < 0 || pr.w < 2 || pr.h < 2) continue;
        const zg = zywosc(g.kiedy, teraz);
        ctx.fillStyle = zg === null ? mieszaj(K.tlo, K.stare, 0.25) : mieszaj(K.tlo, K.zywe, 0.12 + zg * 0.5);
        zaokraglony(pr.x + 1, pr.y + 1, pr.w - 2, pr.h - 2, 4); ctx.fill();
        if (pr.w > 54 && pr.h > 16) {
          const roz = Math.max(9.5, Math.min(13, pr.h / 2.6));
          const im = zawin(krotkieImie(g.nazwa), `${roz}px ${KROJ}`, pr.w - 10, pr.h > roz * 2.8 ? 2 : 1);
          ctx.fillStyle = K.tekst; ctx.font = `${roz}px ${KROJ}`;
          // imię gałęzi trzyma się widocznego rogu jej działki
          const gx = Math.max(pr.x + 6, Math.min(10, pr.x + pr.w - 60));
          let gy = Math.max(pr.y + 5, Math.min(gora + 46, pr.y + pr.h - im.linie.length * roz * 1.2 - 4));
          for (const l of im.linie) { ctx.fillText(l, gx, gy, pr.x + pr.w - gx - 4); gy += roz * 1.2; }
        }
      }
      ctx.globalAlpha /= alfaGal;
    }
  }
}

// --- pasek: stan, przełącznik, wejście --------------------------------------------------------------------------------
function rysujPasek() {
  if (!drzwi.opis) return;
  const d = drzwi.opis, ja = d.czytasz_jako.imie;
  const inni = drzwi.obecni.lista.filter((x) => x.kto !== ja);
  let tu = '';
  if (inni.length) tu = ' · są też: ' + inni.map((x) => x.kto).join(', ');
  else if (drzwi.obecni.ilu) tu = ' · z kluczem jest tu: ' + drzwi.obecni.ilu;
  // Karta repozytorium to fakt przyniesiony przez obserwatora, a nie dzieło wniesione do środka: liczymy je osobno,
  // żeby pasek nie mówił "28 projektów" tam, gdzie licznik przeniesienia mówi "0" (uwaga drugiej linii, 17 XI).
  const repo = swiat ? swiat.projekty.filter((p) => p.fakt).length : 0;
  const dziel = swiat ? swiat.projekty.length - repo : 0;
  const co = [dziel ? lp(dziel, 'dzieło', 'dzieła', 'dzieł') : null, repo || !dziel ? lp(repo, 'repozytorium', 'repozytoria', 'repozytoriów') : null].filter(Boolean).join(' i ');
  const obce = (swiat && swiat.obce ? ` · ${lp(swiat.obce, 'położenie leży', 'położenia leżą', 'położeń leży')} poza obszarem widoku i nie jest pokazane` : '')
    + (drzwi.uciete ? ` · UCIĘTE: wczytane ${drzwi.uciete.pokazane} z ${drzwi.uciete.razem} rzeczy, reszty tu nie widać` : '');
  $('stan').textContent = `${co} · akt ${drzwi.akt} · ${ja || 'zwiedzający'} · ${drzwi.zywe ? 'na żywo' : 'bez połączenia na żywo'}${tu}${obce}`;
  $('stan').title = drzwi.zywe ? 'Połączenie stoi: zmiany przychodzą same.' : 'Połączenie na żywo nie stoi: strona pyta o zmiany co kilka sekund.';
  // To, co czeka na właściciela (propozycje agentów, także położeń, i prośby), widać od razu; rozstrzyga się na
  // stronie gospodarza, bo szkielet nie ma jeszcze warstwy propozycji na płótnie.
  // ile czeka na właściciela: z rzeczy, które strona ma, nie z opisu (opisu po zmianie już nie czytamy)
  let ileCzeka = 0;
  for (const r of drzwi.rzeczy.values()) if ((r.rodzaj === 'propozycja/1' || r.rodzaj === 'prosba/1') && r.cechy.stan === 'czeka') ileCzeka++;
  $('czeka').hidden = !ileCzeka;
  $('czeka').textContent = 'czeka: ' + ileCzeka;
  $('czeka').title = 'Propozycje i prośby, które czekają na właściciela. Rozstrzyga się je na stronie gospodarza.';
  // słowa ręki zamiast „połóż / nadmuchaj” (ślepa ręka 1 XII: „połóż” brzmiało jak polecenie dla jednej rzeczy)
  $('przelacz').textContent = t >= 0.5 ? 'po mojemu' : 'mozaika';
  $('przelacz').title = t >= 0.5 ? 'Stan stały: kafelki wracają tam, gdzie je przeciągnąłeś' : 'Stan ciekły: kafelki wypełniają ekran jak mozaika, ważniejsze są większe';
  rysujWejscie();
}
// Guzik „Wejdź” i jego panel. Rysują się także bez opisu Miejsca: pod jego adresem Miejsce bez hasła nic nie mówi
// zwiedzającemu (401), a do 2 XII panel rysował się dopiero z opisu, więc „Wejdź” nic nie robił i hasła nie było gdzie
// wkleić (druga linia po fakcie na #116 i #117, sprawdzone lokalnie w trybie produkcji z ustawionym KLUCZE).
function rysujWejscie() {
  const d = drzwi.opis || {}, ja = d.czytasz_jako ? d.czytasz_jako.imie : null;
  const g = $('wejscie'), p = $('wejscie-panel');
  // Na wąskim ekranie imię stoi już w linii stanu, więc guzik mówi samo "wyjdź" i mieści się w jednym rzędzie.
  g.replaceChildren();
  if (drzwi.klucz && ja) { const imie = document.createElement('span'); imie.className = 'dlugi'; imie.textContent = ja + ' · '; g.append(imie, 'wyjdź'); g.title = 'Wszedłeś jako ' + ja; }
  else { g.append('Wejdź'); g.title = ''; }
  // „wyjdź” w Miejscu prywatnym: zwiedzający nie przeczyta tu nic, więc strona ładuje się od nowa i pokazuje kartę
  // „To Miejsce jest prywatne”, zamiast zostawiać na ekranie to, co widział wpuszczony (i „jozz · wyjdź” w pasku).
  if (drzwi.klucz && ja) { g.onclick = () => drzwi.wejdz('').then(() => komunikat('Wyszedłeś. Oglądasz jako zwiedzający.'), (b) => { if (/nie jest publiczne|potrzebny (jest )?klucz/.test(String(b && b.message))) { location.reload(); return; } komunikat(b.message, true); }); p.hidden = true; return; }
  g.onclick = () => pokazWejscie(p.hidden);
  const akt = String(d.klucz_probny_wlasciciela) + '|' + String(d.klucz_probny);
  if (p.dataset.akt === akt) return;
  p.dataset.akt = akt;
  p.textContent = '';
  // Jedno wejście naraz; puste pole niczego nie wysyła (dawniej wejdz('') zapominało klucz i pytało Miejsce).
  let wchodzi = false;
  const wejdz = (k) => {
    if (wchodzi) return;
    if (!String(k || '').trim()) { const q = p.querySelector('input'); if (q) q.focus(); return; }
    wchodzi = true;
    drzwi.wejdz(k).then(() => {
      p.hidden = true;
      if (zamkniete) { zamkniete = null; rysujZamkniete(); }
      // kanał i puls ruszają po każdym udanym wejściu, któremu nie poprzedził udany start (zamknięte Miejsce, 503 przy
      // wczytaniu, zapomniany klucz); drugi raz nie ruszą (atak na #120, uwaga 2)
      drzwi.polaczJesliTrzeba();
      komunikat('Jesteś jako ' + (drzwi.imie || '?') + '.');
    }, (b) => komunikat('Nie udało się wejść: ' + slowaBledu(b.message), true)).finally(() => { wchodzi = false; });
  };
  const poleKlucza = el('input', { type: 'password', placeholder: 'Twoje hasło', autocomplete: 'current-password', 'aria-label': 'Hasło (klucz uczestnika)' });
  poleKlucza.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) wejdz(poleKlucza.value); });
  wloz(p, el('p', { tekst: zamkniete ? 'To Miejsce widzi tylko ten, kto wszedł swoim hasłem. Hasło zostaje w tej przeglądarce.' : 'Wejście jest potrzebne tylko do układania. Hasło zostaje w tej przeglądarce.' }),
    d.klucz_probny_wlasciciela ? el('button', { klasa: 'glowny', tekst: 'Wejdź jako właściciel próbny', klik: () => wejdz(d.klucz_probny_wlasciciela) }) : null,
    d.klucz_probny ? el('button', { tekst: 'Wejdź jako agent próbny', klik: () => wejdz(d.klucz_probny) }) : null,
    poleKlucza, el('button', { tekst: 'Wejdź hasłem', klik: () => wejdz(poleKlucza.value) }));
}
// Panel wejścia: otwarty stawia kursor w polu hasła. Przy Miejscu zamkniętym karta na środku chowa się na ten czas, bo na
// telefonie panel leżał na jej nagłówku (atak na #120, uwaga 6), a panel mówi to samo zdaniem nad polem.
function pokazWejscie(widac) {
  const p = $('wejscie-panel');
  p.hidden = !widac;
  if (zamkniete) $('zamkniete').hidden = widac;
  if (widac) { const q = p.querySelector('input'); if (q) q.focus(); }
}
// Błąd z drzwi Miejsca słowami ręki, bez nagłówków HTTP; czego nie znamy, zostaje, jak przyszło.
function slowaBledu(tekst) {
  const t = String(tekst || '');
  if (/nieznany klucz|nie jest publiczne|potrzebny (jest )?klucz/.test(t)) return 'to nie jest hasło do tego Miejsca. Sprawdź, czy wkleiłeś całe, bez spacji.';
  if (/Miejsce zamknięte/.test(t)) return 'to Miejsce nie ma jeszcze hasła. Zrobi je strona /pierwsze-wejscie/ pod tym adresem.';
  return t;
}

// --- Miejsce zamknięte dla zwiedzającego ------------------------------------------------------------------------------
// Pod jego adresem Miejsce czyta tylko ten, kto wszedł hasłem. Do 2 XII Start pokazywał wtedy puste płótno i czerwone
// „…nagłówek Authorization: Bearer <klucz>”. Teraz płótno mówi to po ludzku i daje „Wejdź” na środku. Czy hasło w ogóle
// już jest, mówi /api/zdrowie (pole klucze), które bazy nie czyta; bez hasła prowadzi na stronę, która je robi.
let zamkniete = null; // null | 'bez-hasla' | 'prywatne'
async function zamknieteMiejsce(blad) {
  const tekst = String((blad && blad.message) || '');
  let zdrowie = null;
  try { const o = await fetch('/api/zdrowie', { cache: 'no-store' }); if (o.ok) zdrowie = await o.json(); } catch { /* zdrowie to tylko podpowiedź */ }
  const bezHasla = !!zdrowie && zdrowie.klucze === false;
  if (!bezHasla && !/nie jest publiczne|potrzebny (jest )?klucz|nieznany klucz/.test(tekst)) {
    $('stan').textContent = 'brak połączenia';
    komunikat('Nie udało się przeczytać Miejsca: ' + tekst + '. Spróbuję jeszcze raz sam.', true);
    rysujWejscie();
    sprobujZnowu();
    return;
  }
  zamkniete = bezHasla ? 'bez-hasla' : 'prywatne';
  $('stan').textContent = bezHasla ? 'czeka na hasło' : 'prywatne: wejdź hasłem';
  rysujWejscie();
  rysujZamkniete();
}
// Chwilowy błąd przy wczytaniu (503, sieć) nie może zostawić strony bez Miejsca do przeładowania ręką: start idzie jeszcze
// raz po 5, 10, 20, 30 s… (atak na #120, uwaga 2). Gdy ktoś w tym czasie wszedł hasłem, opis już jest i nic nie trzeba.
let ponowienia = 0;
function sprobujZnowu() {
  const za = Math.min(30000, 5000 * 2 ** ponowienia++);
  setTimeout(() => {
    if (drzwi.opis) return;
    drzwi.start().then(() => { ponowienia = 0; komunikat(''); }, zamknieteMiejsce);
  }, za);
}
function rysujZamkniete() {
  const z = $('zamkniete');
  z.hidden = !zamkniete;
  z.replaceChildren();
  if (!zamkniete) return;
  if (zamkniete === 'bez-hasla') {
    wloz(z, el('h2', { tekst: 'Twoja Jaskinia czeka na hasło' }),
      el('p', { tekst: 'To Miejsce otworzy się Twoim hasłem, a hasła jeszcze nie ma. Zrobi je strona „Twoje hasło”, w Twojej przeglądarce.' }),
      el('a', { klasa: 'guzik glowny', href: '/pierwsze-wejscie/', tekst: 'Zrób hasło' }),
      el('p', { klasa: 'ciche', tekst: 'Potem wróć tutaj i kliknij „Wejdź”.' }));
    return;
  }
  wloz(z, el('h2', { tekst: 'To Miejsce jest prywatne' }),
    el('p', { tekst: 'Widzi je tylko ten, kto wszedł swoim hasłem. Wkleisz je raz na każdym urządzeniu.' }),
    el('button', { type: 'button', klasa: 'glowny', tekst: 'Wejdź', klik: () => pokazWejscie(true) }));
}
function zapiszOko() { try { localStorage.setItem(OKO, JSON.stringify({ t: Math.round(t * 100) / 100 })); } catch { /* stan oka to wygoda */ } }
$('suwak').value = String(Math.round(t * 100));
$('suwak').addEventListener('input', () => { animT = null; suwakWRuchu = true; t = Number($('suwak').value) / 100; rysujPasek(); popros(); });
$('suwak').addEventListener('change', () => { suwakWRuchu = false; zapiszOko(); popros(); });
$('przelacz').addEventListener('click', () => {
  const na = t >= 0.5 ? 0 : 1;
  animT = { z: t, na, od: performance.now(), ms: P.czas('odczucie.ruch.przelacznik') };
  // przy nadmuchaniu kamera płynie tak, żeby mozaika wypełniła okno; przy powrocie zostaje, gdzie była
  if (na === 1 && pole) animKam = { z: kam, na: kameraNa(pole, okno, 8, gora, dol), od: performance.now(), ms: P.czas('odczucie.ruch.przelacznik') };
  popros();
});
$('caly').addEventListener('click', () => { if (!swiat) return; animKam = { z: kam, na: kameraNa(t >= 0.5 ? pole : staly.granice, okno, t >= 0.5 ? 8 : 28, gora, dol), od: performance.now(), ms: P.czas('odczucie.ruch.kamera_do_calosci') }; popros(); });
// Pomoc rysuje się z jednej tablicy czasowników ręki (public/reka.mjs): ta sama tablica mówi agentom, co umie ręka.
{
  const lista = document.querySelector('#pomoc ul');
  if (lista) {
    const ogolne = [...lista.querySelectorAll('li')].filter((li) => !li.querySelector('b'));
    lista.textContent = '';
    for (const c of czasownikiTwarzy('start')) lista.append(el('li', {}, el('b', { tekst: c.co + ':' }), ' ' + c.jak + '.'));
    lista.append(...ogolne);
  }
}
$('pomoc-guzik').addEventListener('click', () => { const p = $('pomoc'); p.hidden = !p.hidden; $('pomoc-guzik').setAttribute('aria-expanded', p.hidden ? 'false' : 'true'); });

// --- karta wybranej rzeczy: czym jest, skąd się tu wzięła, co da się z nią zrobić --------------------------------------
function wybierz(id) {
  wybrany = id;
  drzwi.przy(id);
  rysujKarte(); popros();
}
function rysujKarte() {
  const k = $('karta');
  const p = wybrany ? poId(wybrany) : null;
  if (!p) { k.hidden = true; return; }
  const szkic = k.querySelector('textarea') && k.dataset.id === p.id ? k.querySelector('textarea').value : '';
  const m = swiat.miejsca.get(p.id);
  const rodzina = p.rodzina && swiat.rodziny.get(p.rodzina);
  const slowa = [...drzwi.rzeczy.values()].filter((r) => r.rodzaj.startsWith('slowo/') && Array.isArray(r.cechy.dotyczy) && r.cechy.dotyczy.includes(p.id)).sort((a, b) => String(b.utworzono).localeCompare(String(a.utworzono)));
  const mowiacy = p.zagraj && !p.wKarcie && !p.swiatKodu ? swiatPodAdresem(p.zagraj, drzwi.rzeczy.values()) : null;
  const strona = p.swiatKodu ? p.strona : mowiacy ? p.zagraj : null; // sama strona projektu, gdy „Zagraj” otwiera świat
  k.textContent = '';
  k.dataset.id = p.id;
  k.hidden = false;
  const tekstSlowa = el('textarea', { placeholder: 'Twoje słowo o tym projekcie (przeczytają je agenci)', 'aria-label': 'Twoje słowo o tym projekcie' });
  tekstSlowa.value = szkic;
  wloz(k,
    el('button', { klasa: 'zamknij', tekst: '×', 'aria-label': 'Zamknij kartę', klik: () => wybierz(null) }),
    el('h2', { tekst: p.tytul }),
    el('p', { klasa: 'rodzina', tekst: (rodzina ? rodzina.nazwa : 'bez rodziny') + (p.stan ? ' · ' + p.stan : '') + (p.zycie ? ' · żyje: ' + kiedy(p.zycie) : '') }),
    p.opis ? el('p', { tekst: p.opis }) : null,
    p.wejscie ? el('p', { klasa: 'ciche', tekst: p.wejscie }) : null,
    // "tu, bo": każde miejsce wie, skąd się wzięło
    el('p', { klasa: 'bo', tekst: m && m.kto ? `Stoi tu, bo tu przeciągnął ją ${m.kto} ${kiedy(m.kiedy)}${m.skala !== 1 ? ' (kafelek ' + (m.skala > 1 ? 'powiększony' : 'zmniejszony') + ' do ' + Math.round(m.skala * 100) + '%)' : ''}.` : (m ? 'Właśnie ją przenosisz.' : 'Stoi na miejscu, które dał jej Start: nikt jej jeszcze nie przeciągnął. W stanie stałym przeciągnij ją tam, gdzie ma stać.') }),
    el('div', { klasa: 'ruchy' },
      p.zagraj ? (p.wKarcie ? el('a', { klasa: 'guzik glowny', href: p.zagraj, target: '_blank', rel: 'noopener', tekst: 'Zagraj w karcie' }) : el('button', { klasa: 'glowny', tekst: 'Zagraj', title: p.swiatKodu ? 'Otwiera w oknie świat „' + (p.swiatKodu.gosc.tytul || p.tytul) + '” z kodem tego projektu: w piaskownicy, bez sieci, rozmawia z Jaskinią umową okna.' + (p.strona ? ' Sama strona projektu: guzik „strona”.' : '') : mowiacy ? 'Otwiera w oknie świat „' + (mowiacy.tytul || p.tytul) + '”, który mówi z Jaskinią: co się u niego dzieje, stoi w pasku okna. Sama strona projektu: guzik „strona”.' : null, klik: () => otworzGre(p) })) : null,
      // sama strona projektu zostaje osiągalna, gdy „Zagraj” otwiera świat pod nią: to adres, który znał dotąd
      strona ? el('a', { klasa: 'guzik', href: strona, target: '_blank', rel: 'noopener', tekst: 'strona', title: 'Sama strona projektu, w nowej karcie, bez Jaskini: ' + strona }) : null,
      el('button', { tekst: 'większy kafelek', title: 'Powiększ kafelek tego projektu na płótnie (w mozaice zajmie więcej miejsca)', klik: () => zmienSkale(p.id, 1.25) }),
      el('button', { tekst: 'mniejszy kafelek', title: 'Zmniejsz kafelek tego projektu na płótnie', klik: () => zmienSkale(p.id, 0.8) }),
      m && m.id ? el('button', { tekst: 'miejsce od Startu', title: 'Zapomnij, gdzie go przeciągnąłeś: kafelek wraca na miejsce, które daje mu Start (Twoje położenie zostaje odłożone, nie skasowane)', klik: () => oddajSiatce(p.id) }) : null,
      p.zrodlo ? el('a', { klasa: 'guzik', href: p.zrodlo, target: '_blank', rel: 'noopener', title: 'Kod tego projektu, w nowej karcie przeglądarki', tekst: 'kod' }) : null,
      el('a', { klasa: 'guzik', href: adresGospodarza.karta + p.id, 'data-karta': p.id, title: 'Cała karta rzeczy na stronie gospodarza: cechy, historia, wskazujące', tekst: 'cała karta' })),
    tekstSlowa,
    el('div', { klasa: 'ruchy' }, el('button', { tekst: 'Zostaw słowo', klik: async (e) => {
      const w = tekstSlowa.value.trim(); if (!w) return;
      e.currentTarget.disabled = true;
      // Słowo niesie stan oka: co było widać, gdy je pisano (wersja twarzy, akt, widok, ekran, kamera, układ).
      const oko = await stanOka({ twarz: 'start', pliki: ['/start/start.mjs', '/start/drzwi.mjs', '/start/swiat.mjs', '/pokretla.mjs', '/kroje.mjs'], akt: drzwi.akt, widok: widok ? widok.id : null, ciemny: P.ciemna(matchMedia('(prefers-color-scheme: dark)').matches), bezpiecznie: P.bezpiecznie,
        stan: { ciekly: Math.round(t * 100) / 100, ...(kam ? { kamera: { x: Math.round(kam.x), y: Math.round(kam.y), k: Math.round(kam.k * 1000) / 1000 } } : {}) } }).catch(() => null);
      const o = await drzwi.ruch({ co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: w, dotyczy: [p.id], ...(oko ? { oko } : {}) } });
      if (!o.ok) { e.currentTarget.disabled = false; komunikat(o.blad, true); return; }
      tekstSlowa.value = '';
      await drzwi.dogon().catch(() => {});
      komunikat(o.dane.skutek === 'propozycja' ? 'Słowo poszło jako propozycja.' : 'Słowo zostawione przy: ' + p.tytul);
    } })),
    slowa.length ? el('ul', {}, slowa.slice(0, 5).map((s) => el('li', {}, s.cechy.tresc, ' ', el('span', { tekst: s.utworzyl + ' · ' + kiedy(s.utworzono) })))) : null);
}
// Lista tego samego, co na płótnie, dla czytnika ekranu, klawiatury i agenta czytającego tekst strony.
function rysujListe() {
  const l = $('lista');
  l.textContent = '';
  for (const p of swiat.projekty) l.append(el('a', { href: '/rzecz/' + p.id, tekst: p.tytul + (p.opis ? ': ' + p.opis : ''), klik: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); wybierz(p.id); naRzecz(p.id); } }));
}
function naRzecz(id) {
  const s = pokazane.get(id) || cel(id);
  const e = naEkran(kam, okno, s);
  if (e.x >= 0 && e.y >= gora && e.x + e.w <= okno.w && e.y + e.h <= okno.h) return;
  animKam = { z: kam, na: { ...kam, x: s.x + s.w / 2, y: s.y + s.h / 2 }, od: performance.now(), ms: P.czas('odczucie.ruch.kamera_do_karty') };
  popros();
}

// --- gesty ręki: cofnij, ponów, zapisane układy -------------------------------------------------------------------------
// Każdy ruch ręki niesie znak gestu (zamiana dwóch kart to jeden gest z dwóch zapisów). Znaki własnych gestów leżą
// w pamięci tej przeglądarki, więc "cofnij" działa także po przeładowaniu strony. Cofnięcie jest w Miejscu zwykłą
// czynnością z autorem: wraca wszystko, co gest ruszył, albo nic, gdy ktoś po drodze coś z niego zmienił.
const GESTY = 'jaskinia:start:gesty';
const nowyGest = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
let stosGestow = (() => { try { const z = JSON.parse(localStorage.getItem(GESTY) || 'null'); return z && Array.isArray(z.cofnij) && Array.isArray(z.ponow) ? z : { kto: null, cofnij: [], ponow: [] }; } catch { return { kto: null, cofnij: [], ponow: [] }; } })();
const zapiszStos = () => { try { localStorage.setItem(GESTY, JSON.stringify(stosGestow)); } catch { /* bez pamięci przeglądarki stos żyje do przeładowania */ } rysujCofanie(); };
function zapamietajGest(gest) {
  if (stosGestow.kto !== drzwi.imie) stosGestow = { kto: drzwi.imie, cofnij: [], ponow: [] };
  if (stosGestow.cofnij[stosGestow.cofnij.length - 1] !== gest) stosGestow.cofnij.push(gest);
  stosGestow.cofnij = stosGestow.cofnij.slice(-50);
  stosGestow.ponow = [];
  zapiszStos();
}
function rysujCofanie() {
  const moje = stosGestow.kto === drzwi.imie && !!drzwi.klucz;
  $('cofnij').disabled = !(moje && stosGestow.cofnij.length);
  $('ponow').disabled = !(moje && stosGestow.ponow.length);
}
async function cofnijAlboPonow(ponow) {
  const z = ponow ? stosGestow.ponow : stosGestow.cofnij, na = ponow ? stosGestow.cofnij : stosGestow.ponow;
  if (stosGestow.kto !== drzwi.imie || !z.length) return;
  const cofany = z[z.length - 1], gest = nowyGest();
  const o = await drzwi.ruch({ co: 'cofnij-gest', cofany, gest });
  if (!o.ok) {
    // Gest, którego Miejsce nie zna (inne Miejsce pod tym samym adresem, przywrócona starsza historia): wszystko, co
    // leży pod nim na liście, jest jeszcze starsze, więc lista czyści się cała, zamiast odbijać się po jednym geście.
    // Każda inna odmowa zostawia listę, jak była.
    if (/^nie ma gestu/.test(o.blad)) { z.length = 0; zapiszStos(); komunikat('Tego gestu to Miejsce już nie zna, więc lista cofania zaczyna się od nowa.', true); return; }
    komunikat(o.blad, true);
    return;
  }
  z.pop(); na.push(gest); zapiszStos();
  await drzwi.dogon().catch(() => {});
  const ile = o.dane.rzeczy || 0;
  komunikat((ponow ? 'Ponowione: ' : 'Cofnięte: ') + lp(ile, 'rzecz wróciła', 'rzeczy wróciły', 'rzeczy wróciło') + (ponow ? ' do stanu po geście.' : ' do stanu sprzed gestu.'));
}
$('cofnij').addEventListener('click', () => cofnijAlboPonow(false));
$('ponow').addEventListener('click', () => cofnijAlboPonow(true));
addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
  e.preventDefault();
  cofnijAlboPonow(e.shiftKey);
});
// Zapisany układ to nazwana chwila widoku (rzecz chwila/1). Powrót do niego jest gestem, więc "cofnij" go cofa.
function rysujUklady() {
  const p = $('uklady');
  if (p.hidden) return;
  const lista = widok ? [...drzwi.rzeczy.values()].filter((r) => r.rodzaj === 'chwila/1' && r.cechy.widok === widok.id).sort((a, b) => b.cechy.akt - a.cechy.akt) : [];
  p.textContent = '';
  p.append(el('p', { tekst: 'Zapisany układ pamięta, gdzie co leżało w tej chwili. Powrót do niego da się cofnąć.' }),
    el('button', { klasa: 'glowny', tekst: 'Zapisz obecny układ', disabled: drzwi.klucz && widok ? null : true, klik: async () => {
      const kiedy = new Date();
      const nazwa = 'Układ ' + kiedy.toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' }) + ', ' + kiedy.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
      const o = await drzwi.ruch({ co: 'poloz', rodzaj: 'chwila/1', cechy: { nazwa, widok: widok.id, akt: drzwi.akt } });
      if (!o.ok) { komunikat(o.blad, true); return; }
      await drzwi.dogon().catch(() => {});
      komunikat(o.dane.skutek === 'propozycja' ? 'Zapis układu poszedł jako propozycja.' : 'Zapisany: ' + nazwa + '.');
    } }),
    lista.length ? el('ul', { klasa: 'lista-ukladow' }, lista.map((u) => el('li', {}, el('span', { tekst: u.cechy.nazwa }),
      el('button', { tekst: 'wróć', title: 'Ustaw położenia tak, jak leżały w tym układzie', disabled: drzwi.klucz ? null : true, klik: async () => {
        const gest = nowyGest();
        const o = await drzwi.ruch({ co: 'przywroc-uklad', chwila: u.id, gest });
        if (!o.ok) { komunikat(o.blad, true); return; }
        if (o.dane.rzeczy) zapamietajGest(gest);
        await drzwi.dogon().catch(() => {});
        komunikat(o.dane.rzeczy ? 'Wrócił układ "' + u.cechy.nazwa + '": ' + lp(o.dane.rzeczy, 'położenie zmienione', 'położenia zmienione', 'położeń zmienionych') + '. Guzik ↶ to cofa.' : 'Układ "' + u.cechy.nazwa + '" jest już ustawiony.');
      } })))) : el('p', { klasa: 'ciche', tekst: 'Ten widok nie ma jeszcze zapisanych układów.' }));
}
$('uklady-guzik').addEventListener('click', () => { const p = $('uklady'); p.hidden = !p.hidden; $('uklady-guzik').setAttribute('aria-expanded', p.hidden ? 'false' : 'true'); rysujUklady(); });

// --- ruchy ręki, które trafiają do Miejsca (zapis przy puszczeniu, nigdy przy ruchu) -----------------------------------
// Położenie rzeczy to rzecz rodzaju miejsce z kluczem (widok, rzecz): każde przesunięcie jest nową wersją tego samego
// miejsca. "dowolna" to świadoma zgoda na nadpisanie: ręka jest najsilniejszym prawem, ostatnie położenie wygrywa.
async function poloz(id, miejsce, zdanie, gest = nowyGest()) {
  if (!widok) { komunikat('W tym Miejscu nie ma jeszcze widoku Start (rodzaj widok): nie ma gdzie zapisać położenia.', true); return false; }
  const bylo = swiat.miejsca.get(id) || null;
  const m = { x: Math.round(miejsce.x), y: Math.round(miejsce.y), skala: miejsce.skala ?? (bylo ? bylo.skala : 1) };
  wToku.set(id, m);
  swiat.miejsca.set(id, { ...(bylo || {}), ...m });
  przelicz(); rysujKarte(); popros();
  const o = await drzwi.ruch({ co: 'poloz', gest, rodzaj: 'miejsce/1', wersja: 'dowolna', cechy: { widok: widok.id, rzecz: id, x: m.x, y: m.y, ...(m.skala !== 1 ? { skala: Math.round(m.skala * 100) / 100 } : {}) } });
  wToku.delete(id);
  const propozycja = o.ok && o.dane.skutek === 'propozycja';
  if (!o.ok || propozycja) {
    // nie weszło (albo czeka jako propozycja): rzecz wraca tam, gdzie leży naprawdę
    if (bylo) swiat.miejsca.set(id, bylo); else swiat.miejsca.delete(id);
    przelicz(); rysujKarte(); popros();
    komunikat(propozycja ? 'Położenie poszło jako propozycja (' + (o.dane.powod || 'czeka na właściciela') + '). Rzecz zostaje na miejscu, dopóki nie zostanie przyjęta.' : o.blad, !propozycja);
    return false;
  }
  zapamietajGest(gest);
  await drzwi.dogon().catch(() => {});
  if (zdanie) komunikat(zdanie);
  return true;
}
function srodekStaly(id) { const s = staly.prostokaty.get(id); return { x: s.x + s.w / 2, y: s.y + s.h / 2 }; }
async function zmienSkale(id, mnoznik) {
  const bylo = swiat.miejsca.get(id), s = srodekStaly(id);
  const skala = Math.max(SKALA.min, Math.min(SKALA.max, (bylo ? bylo.skala : 1) * mnoznik));
  await poloz(id, { x: s.x, y: s.y, skala }, 'Wielkość z ręki: ' + Math.round(skala * 100) + '%.');
}
async function oddajSiatce(id) {
  const m = swiat.miejsca.get(id);
  if (!m || !m.id) return;
  const gest = nowyGest();
  const o = await drzwi.ruch({ co: 'odloz', gest, rzecz: m.id, wersja: 'dowolna', powod: 'oddane siatce domyślnej na Starcie' });
  if (!o.ok) { komunikat(o.blad, true); return; }
  if (o.dane.skutek !== 'propozycja') zapamietajGest(gest);
  await drzwi.dogon().catch(() => {});
  komunikat(o.dane.skutek === 'propozycja' ? 'Poszło jako propozycja.' : 'Kafelek wrócił na miejsce od Startu. Twoje położenie jest odłożone, nie skasowane.');
}
async function zamien(a, b) {
  const sa = srodekStaly(a), sb = srodekStaly(b);
  const pa = poId(a), pb = poId(b);
  const gest = nowyGest(); // zamiana to jeden gest z dwóch zapisów: cofa się w całości
  const ok = await poloz(a, sb, null, gest);
  if (!ok) return;
  if (await poloz(b, sa, null, gest)) komunikat(`Zamienione miejscami: ${pa.tytul} i ${pb.tytul}.`);
}

// --- okna światów --------------------------------------------------------------------------------------------------------
// Świat otwiera się w oknie warstwy (public/okna-swiatow.mjs, tor 1, 30 XI 2026): kilka naraz, do przesuwania, rozciągania
// i przyklejania. Układ pamięta ta przeglądarka pod własnym kluczem Startu (TYMCZASOWE.md: docelowo okno/2 w Miejscu).
// Poziomy zaufania jak na stronie gospodarza: adres z rzeczy, którą dołożył i ostatnio zmienił właściciel albo
// obserwator faktów, dostaje własną pamięć pod swoim adresem; każdy inny otwiera się bez niej.
// kod: świat z kodem gościa (/gosc/<kod>), ta sama piaskownica co na stronie gospodarza (bez allow-same-origin; serwer
// i tak podaje go z CSP sandbox bez sieci)
const PIASKOWNICE = { obcy: 'allow-scripts allow-pointer-lock', swoj: 'allow-scripts allow-same-origin allow-forms allow-pointer-lock allow-popups', kod: 'allow-scripts allow-pointer-lock' };
// jeden próg szerokiego ekranu dla warstwy okien i dla Startu: na wąskim okna leżą na całym ekranie, a kontener nie idzie za paskiem
const SZEROKI_OKNA = matchMedia('(min-width: 40.01rem)');
const stol = zamontujOkna($('okna-startu'), { obszar: 'kontener', szeroki: SZEROKI_OKNA, pamiec: pamiecPrzegladarki('jaskinia:start:okna:v1') });
// zamknięte okno oddaje obecność temu, przy czym ręka jest na płótnie
stol.naZmiane((z) => { if (z.co === 'zamknij') drzwi.przy(wybrany); });
// guzik „cały ekran” mówi, co zrobi, także po dwukliku na pasku; okno na wierzchu ma pełny cień i tytuł, pozostałe ciszej
function opiszPelny(s) {
  const b = s && s.querySelector('[data-start="pelny"]');
  if (!b) return;
  b.textContent = s.dataset.przedPelnym ? 'z powrotem' : 'cały ekran';
  b.title = s.dataset.przedPelnym ? 'Okno wraca na swoje miejsce (też dwuklik na pasku albo Esc)' : 'Okno na całą przestrzeń pod paskiem (też dwuklik na pasku)';
}
function oznaczWierzch() {
  const k = stol.naWierzchu();
  for (const o of $('okna-startu').children) o.classList.toggle('na-wierzchu', !!k && o.dataset.klucz === k);
}
stol.naZmiane((z) => { opiszPelny(z.okno); requestAnimationFrame(oznaczWierzch); });
$('okna-startu').addEventListener('pointerdown', () => requestAnimationFrame(oznaczWierzch), true);
// Klik w ramkę świata podnosi okno w module okien (z-index przy utracie fokusu przez stronę), ale pointerdown z ramki do
// strony nie dochodzi: wyróżnienie idzie więc też za zmianą stylu okien, raz na klatkę (druga linia Neona na 108, R1)
let wierzchWKolejce = false;
new MutationObserver(() => {
  if (wierzchWKolejce) return;
  wierzchWKolejce = true;
  requestAnimationFrame(() => { wierzchWKolejce = false; oznaczWierzch(); rysujGuzikiOkien(); });
}).observe($('okna-startu'), { attributes: true, attributeFilter: ['style', 'hidden'], subtree: true, childList: true });

// --- „obok siebie” i „zamknij wszystkie” (Project Hub z 2 VI miał „Układ siatki” i „Zamknij okna”; podłoga pulpitu P2, P3) --
// Guziki stoją w pasku tylko wtedy, gdy mają co robić: „obok siebie” przy dwóch oknach i więcej (na szerokim ekranie),
// „zamknij wszystkie” przy jednym i więcej (okna schowane pod „płótno” się liczą, ale wtedy oba guziki są wyszarzone).
// Zamknięcie gubi stan światów, więc pierwszy klik tylko pyta, drugi zamyka.
const wszystkieOkna = () => [...$('okna-startu').children].filter((o) => o.classList.contains('okno'));
const widoczneOkna = () => wszystkieOkna().filter((o) => !o.hidden);
// --- okna wracają po zamknięciu karty (5 XII 2026; rachunek w ./otwarte.mjs) -------------------------------------------
// Pierwsza scena tygodnia (STAN.md, § 4): „otwiera świat w oknie, zamyka kartę, wraca i świat jest tam, gdzie go
// zostawił”. Położenie okna pamięta warstwa; tu Start pamięta, które okna były otwarte, w jakiej kolejności i czy leżały
// schowane pod „płótno”, osobno dla każdego uczestnika. Lista wraca raz, gdy przyjdą projekty tego, kto czyta (pod jego
// adresem: po wejściu hasłem), a do tego czasu Start jej nie nadpisuje pustym stołem. Gry zaczynają od nowa: stan świata
// (siedlisko) to osobny krok (#129).
// Okno należy do tego, kto je otworzył albo komu wróciło (data-czyje), i tylko na jego listę idzie: po „wyjdź” na jawnym
// Miejscu okna właściciela zostają na ekranie, ale nie trafiają na listę zwiedzającego (O3 Neona pod #131).
let otwarteDla, zapisOtwartychCzeka = 0, zostawione = [];
const ktoCzytaStart = () => { const c = drzwi.opis && drzwi.opis.czytasz_jako; return c && typeof c.imie === 'string' && c.imie ? c.imie : null; };
const czyje = (kto) => (typeof kto === 'string' && kto ? kto : '-');
const poZ = (a, b) => (Number(a.style.zIndex) || 0) - (Number(b.style.zIndex) || 0);
function zapiszOtwarteTeraz() {
  clearTimeout(zapisOtwartychCzeka); zapisOtwartychCzeka = 0;
  if (otwarteDla === undefined) return;
  const moje = czyje(otwarteDla);
  const okna = wszystkieOkna().filter((o) => o.dataset.czyje === moje).sort(poZ).map((o) => ({ klucz: o.dataset.klucz, schowane: o.hidden }));
  try { localStorage.setItem(kluczOtwartych(otwarteDla), JSON.stringify(zapisOtwartych(scalZZostawionymi(okna, zostawione)))); } catch { /* bez pamięci przeglądarki okna nie wrócą, i tyle */ }
}
function zapamietajOtwarte() {
  if (otwarteDla === undefined) return;
  clearTimeout(zapisOtwartychCzeka);
  zapisOtwartychCzeka = setTimeout(zapiszOtwarteTeraz, 300);
}
// Karta się zamyka albo idzie w tło: zapis od razu, bez czekania 300 ms. Inaczej okno zamknięte tuż przed przeładowaniem
// wracało (O4 Neona pod #131).
addEventListener('pagehide', () => { if (zapisOtwartychCzeka) zapiszOtwarteTeraz(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && zapisOtwartychCzeka) zapiszOtwarteTeraz(); });
// Otwarcie, zamknięcie, schowanie, pokazanie i wierzch (z-index) to zmiany samych sekcji okien albo ich listy; zmiany
// głębiej (mowa świata w pasku i pod oknem, guziki paska) nie zmieniają listy, więc ich nie zapisujemy.
new MutationObserver((zmiany) => {
  if (zmiany.some((z) => z.type === 'childList' || (z.target.parentElement === $('okna-startu') && z.target.classList.contains('okno')))) zapamietajOtwarte();
}).observe($('okna-startu'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style'] });
function przywrocOtwarte() {
  const kto = ktoCzytaStart();
  if (otwarteDla === kto || !swiat || !swiat.projekty.length) return;
  // ktoś wszedł albo wyszedł: najpierw lista tego, kto był (jego okna, bez czekania), potem lista nowego
  if (otwarteDla !== undefined) zapiszOtwarteTeraz();
  otwarteDla = kto;
  let lista = [];
  try { lista = odczytOtwartych(localStorage.getItem(kluczOtwartych(kto))); } catch { lista = []; }
  // okno z jego listy, które już stoi na ekranie, jest teraz jego (nie otwiera się drugi raz)
  const naEkranie = new Map(wszystkieOkna().map((o) => [o.dataset.klucz, o]));
  for (const o of lista) { const s = naEkranie.get(o.klucz); if (s) s.dataset.czyje = czyje(kto); }
  const { otworz: wracaja, zostaw } = podzielDoPrzywrocenia(lista, swiat.projekty, new Set(naEkranie.keys()), SZEROKI_OKNA.matches ? undefined : 1);
  zostawione = zostaw;
  for (const { p, schowane } of wracaja) {
    otworzGre(p);
    const s = wszystkieOkna().find((o) => o.dataset.klucz === 'gra:' + p.id);
    if (s && schowane) stol.schowaj(s);
  }
  if (wracaja.length) {
    rysujGuzikiOkien(); requestAnimationFrame(oznaczWierzch);
    const ile = lp(wracaja.length, 'świat', 'światy', 'światów'), gry = wracaja.length === 1 ? 'gra zaczyna' : 'gry zaczynają';
    const schowanych = wracaja.filter((x) => x.schowane).length;
    // schowane pod „płótno” wracają schowane, więc zdanie mówi, gdzie ich szukać (miara Neona pod #131, O2)
    komunikat(schowanych === wracaja.length
      ? `Wróciły okna z poprzedniej wizyty: ${ile}, schowane jak przedtem; pokaże je guzik „okna (${schowanych})”, a ${gry} od nowa.`
      : `Wróciły okna z poprzedniej wizyty: ${ile}, na tych samych miejscach${schowanych ? ` (schowane czekają pod guzikiem „okna (${schowanych})”)` : ''}; ${gry} od nowa.`);
  }
}
let zamykanieCzeka = null;
let przywroc = null; // { klucze, bylo, zegar }: światy zamknięte jednym kliknięciem, do przywrócenia przez 10 s
function rysujGuzikiOkien() {
  const n = widoczneOkna().length, wszystkie = wszystkieOkna().length, schowane = wszystkie - n;
  // przy otwartych światach pasek robi miejsce na ich guziki: imię przy „wyjdź” znika (stoi i tak w linii stanu), żeby
  // pasek nie zawinął się do drugiego rzędu i nie zabrał światom wysokości. Liczą się też okna schowane pod „płótno”:
  // pasek wygląda tak samo przy oknach schowanych i pokazanych, więc guzik „płótno” nie ucieka spod kursora między klikami
  $('pasek').classList.toggle('z-oknami', wszystkie > 0);
  const p = $('plotno-pod-oknami');
  p.hidden = wszystkie < 1;
  p.classList.toggle('schowane', schowane > 0);
  const napis = schowane ? `okna (${schowane})` : 'płótno';
  if (p.textContent !== napis) p.textContent = napis;
  p.title = schowane
    ? `Połóż z powrotem schowane okna światów (${schowane}) tam, gdzie leżały; światy przez cały czas były wczytane`
    : 'Schowaj wszystkie okna światów naraz i zobacz płótno pod nimi; światy zostają wczytane, drugi klik kładzie je z powrotem';
  // „płótno” w pasku okna tylko na wąskim ekranie (otworzGre); atrybut zmienia się tylko przy zmianie, bo ten sam
  // obserwator patrzy na hidden w oknach i każdy zapis, nawet tej samej wartości, budziłby go znowu
  for (const b of $('okna-startu').querySelectorAll('[data-start="plotno"]')) if (b.hidden !== SZEROKI_OKNA.matches) b.hidden = SZEROKI_OKNA.matches;
  // przy oknach schowanych „obok siebie” i „zamknij wszystkie” stoją dalej w pasku, tylko wyszarzone: biorą tylko okna
  // widoczne, a pasek o tym samym składzie nie przestawia się, więc „okna (N)” stoi tam, gdzie stało „płótno”, także
  // przy pasku w dwóch rzędach (1024 px: bez tego guzik przeskakiwał z drugiego rzędu na koniec pierwszego)
  const ob = $('obok-siebie');
  ob.hidden = wszystkie < 2 || !SZEROKI_OKNA.matches;
  ob.disabled = n < 2;
  const z = $('zamknij-wszystkie');
  // nowy świat otwarty ręką kończy możliwość przywrócenia: „przywróć” dotyczy tylko tego, co zamknęło jedno kliknięcie.
  // Przy „płótno” (#121) „okna (N)” też daje widoczne okna, a nie otwiera nowego świata, więc liczy się nowe okno:
  // przywroc.bylo to okna, które zostały po zamknięciu (schowane), policzone przed zamknięciem (rozwiązanie E)
  if (przywroc && wszystkie > przywroc.bylo) { clearTimeout(przywroc.zegar); przywroc = null; zdejmijObietnice(); }
  // „przywróć” jest widoczne i czynne także wtedy, gdy reszta okien leży schowana pod „płótno” (uwaga Neona pod #118)
  z.hidden = wszystkie < 1 && !przywroc;
  z.disabled = n < 1 && !przywroc;
  if (n < 1 && zamykanieCzeka) { clearTimeout(zamykanieCzeka); zamykanieCzeka = null; }
  z.classList.toggle('potwierdz', !!zamykanieCzeka);
  z.classList.toggle('przywroc', !!przywroc);
  z.querySelector('.dlugi').textContent = przywroc ? `przywróć zamknięte (${przywroc.klucze.length})` : zamykanieCzeka ? 'na pewno? kliknij jeszcze raz' : 'zamknij wszystkie';
  z.querySelector('.krotki').textContent = przywroc ? `przywróć (${przywroc.klucze.length})` : zamykanieCzeka ? 'na pewno?' : '× wszystkie';
  z.title = przywroc ? 'Otwiera z powrotem światy zamknięte przed chwilą, na tych samych miejscach; gry zaczną od nowa' : 'Zamknij wszystkie okna światów; drugi klik potwierdza';
}
// siatka w obszarze okien: kolumny jak pierwiastek z liczby okien, ostatni rząd rozciąga się na całą szerokość;
// kolejność jak na ekranie (rzędami, w rzędzie od lewej), żeby ręka nie szukała okna po skoku
function obokSiebie() {
  const os = widoczneOkna();
  if (os.length < 2 || !SZEROKI_OKNA.matches) return;
  const r = $('okna-startu').getBoundingClientRect();
  const odst = 6, kol = Math.ceil(Math.sqrt(os.length)), rzedy = Math.ceil(os.length / kol);
  const h = Math.floor((r.height - odst * (rzedy + 1)) / rzedy);
  // kolejność jak na ekranie: najpierw pas rzędu nowej siatki, w którym leży środek okna, potem od lewej. Drugi klik na
  // gotowej siatce zostawia ją w miejscu (druga linia Neona na 109, O3b: sortowanie od lewej, potem od góry, przy układaniu
  // wierszami zamieniało okna na przekątnej siatki 2×2 przy każdym kliku)
  const pas = (q) => Math.floor((q.top + q.height / 2 - r.top) / Math.max(1, h + odst));
  const wgMiejsca = os.map((o) => ({ o, q: o.getBoundingClientRect() })).sort((a, b) => (pas(a.q) - pas(b.q)) || (Math.round(a.q.left) - Math.round(b.q.left))).map((x) => x.o);
  const lista = wgMiejsca.map((o, i) => {
    const rzad = Math.floor(i / kol), wRzedzie = rzad === rzedy - 1 ? os.length - kol * (rzedy - 1) : kol, k = i % kol;
    const w = Math.floor((r.width - odst * (wRzedzie + 1)) / wRzedzie);
    return { klucz: o.dataset.klucz, x: Math.round(r.left + odst + k * (w + odst)), y: Math.round(r.top + odst + rzad * (h + odst)), w, h };
  });
  stol.ustawUklad(lista);
  for (const o of os) opiszPelny(o);
  requestAnimationFrame(oznaczWierzch);
}
// Zamknięcie wszystkiego da się odwrócić przez 10 s (ślepa ręka 1 XII: „po zamknięciu nie da się tego cofnąć … bez
// komunikatu »zamknięto 3 światy«”): ten sam guzik mówi wtedy „przywróć zamknięte (3)” i otwiera je z powrotem tą
// samą drogą co „Zagraj”, więc wracają na swoje miejsca (pamięć układu), z paskiem życia i całym paskiem okna. Stanu
// gry to nie wraca: ramka ładuje świat od nowa, i komunikat to mówi.
// Komunikat „Zamknięte: … przez 10 s guzik „przywróć”…” obiecuje guzik; gdy guzika już nie ma (minęło 10 s albo ręka
// otworzyła nowy świat), obietnica znika razem z nim (atak na #118: zdanie zostawało, choć przywrócić już się nie dało).
function zdejmijObietnice() { const k = $('komunikat'); if (!k.hidden && k.textContent.startsWith('Zamknięte:')) komunikat(''); }
function zamknijWszystkie() {
  if (przywroc) { przywrocZamkniete(); return; }
  // pytanie „na pewno?” czeka 10 s, nie 5: ślepa ręka 2 XII na wolnej maszynie (ciężka gra w oknie) nie zdążała z drugim
  // kliknięciem, zanim pytanie zgasło; przypadkowemu zamknięciu i tak broni pytanie, a potem „przywróć”
  if (!zamykanieCzeka) { zamykanieCzeka = setTimeout(() => { zamykanieCzeka = null; rysujGuzikiOkien(); }, 10000); rysujGuzikiOkien(); return; }
  clearTimeout(zamykanieCzeka); zamykanieCzeka = null;
  // od spodu do wierzchu: „przywróć” otwiera w tej kolejności, więc na wierzch wraca ten świat, który tam leżał, a nie
  // ostatnio otwarty (druga linia Opusa Code na #118, Z5; tak samo układa „płótno” w #121)
  const okna = widoczneOkna().sort((a, b) => (Number(a.style.zIndex) || 0) - (Number(b.style.zIndex) || 0));
  const klucze = okna.map((o) => o.dataset.klucz).filter((k) => typeof k === 'string' && k.startsWith('gra:'));
  const bylo = wszystkieOkna().length - okna.length; // okna, które zostaną (schowane pod „płótno”)
  for (const o of okna) stol.zamknij(o.dataset.klucz);
  if (klucze.length) {
    przywroc = { klucze, bylo, zegar: setTimeout(() => { przywroc = null; zdejmijObietnice(); rysujGuzikiOkien(); }, 10000) };
    komunikat(`Zamknięte: ${lp(okna.length, 'świat', 'światy', 'światów')}. Przez 10 s guzik „przywróć” w pasku otwiera ${okna.length === 1 ? 'go' : 'je'} z powrotem na ${okna.length === 1 ? 'tym samym miejscu; gra zacznie' : 'tych samych miejscach; gry zaczną'} od nowa.`);
  }
  rysujGuzikiOkien();
}
function przywrocZamkniete() {
  const { klucze, zegar } = przywroc;
  clearTimeout(zegar);
  przywroc = null;
  let ile = 0;
  for (const k of klucze) { const p = poId(k.slice(4)); if (p && p.zagraj) { otworzGre(p); ile++; } }
  if (ile < klucze.length) komunikat(`Przywrócone: ${ile} z ${klucze.length}; reszty nie ma już na płótnie.`, true);
  else komunikat(`Przywrócone: ${lp(ile, 'świat', 'światy', 'światów')}, na tych samych miejscach.`);
  rysujGuzikiOkien();
}
// „płótno” pod oknami (2 XII 2026): jeden klik chowa wszystkie okna światów naraz, żeby ręka dostała płótno, a światy
// zostają wczytane, bo warstwa okien je tylko chowa (schowaj), nie zamyka: ramka, jej adres i stan gry zostają. Drugi klik,
// wtedy „okna (N)”, kładzie je z powrotem tam, gdzie leżały, z tym samym oknem na wierzchu. Okno wraca też samo, gdy ręka
// otworzy jego świat jeszcze raz (Zagraj, dwuklik): warstwa pokazuje wtedy to jedno, a guzik liczy dalej resztę schowanych.
// „Zamknij wszystkie” i „obok siebie” biorą tylko okna widoczne: schowanego świata nic nie zamyka bez wiedzy ręki.
// Esc okien nie przywraca (patrz obsługa Esc niżej).
function plotnoPodOknami() {
  const schowane = wszystkieOkna().filter((o) => o.hidden);
  // pytanie „na pewno?” dotyczy okien widocznych w chwili pytania: każda zmiana tego, co widać, je zdejmuje (atak na #121:
  // uzbrojone przy jednym widocznym, po „okna (2)” drugi klik zamykał trzy)
  if (zamykanieCzeka) { clearTimeout(zamykanieCzeka); zamykanieCzeka = null; }
  if (schowane.length) {
    // od najniższego do najwyższego: każde pokazanie kładzie okno na wierzch, więc okno, które było na wierzchu, wraca na
    // wierzch (warstwa trzyma kolejność w z-index także okien schowanych)
    schowane.sort((a, b) => (Number(a.style.zIndex) || 0) - (Number(b.style.zIndex) || 0));
    for (const o of schowane) stol.pokaz(o.dataset.klucz);
  } else {
    for (const o of wszystkieOkna()) stol.schowaj(o.dataset.klucz);
  }
  rysujGuzikiOkien();
  requestAnimationFrame(oznaczWierzch);
}
$('obok-siebie').addEventListener('click', obokSiebie);
$('zamknij-wszystkie').addEventListener('click', zamknijWszystkie);
$('plotno-pod-oknami').addEventListener('click', plotnoPodOknami);
SZEROKI_OKNA.addEventListener('change', rysujGuzikiOkien);
rysujGuzikiOkien();
// Mowa świata w pasku okna (1 XII 2026) i pod oknem (2 XII 2026). Świat, który zna umowę okna (worker/opis.mjs, UMOWA
// OKNA), mówi, co się u niego dzieje (state), a Start pisze to cicho obok tytułu, tak jak strona gospodarza; np. JV:
// „Plac · 42 km/h · Moc 1 · Hamulec 1”. Sygnały (signals: nazwy i liczby, np. km/h) i zdarzenia (event, flag) idą do
// wąskiego pasa pod oknem, jak na stronie gospodarza: do czterech nazw z wykresikiem ostatnich ok. 10 sekund i ostatnie
// zdarzenie (uwaga i błąd w barwie). Świat, który nic nie mówi, nie ma tu nic: pasek niczego nie udaje, a pasa pod oknem
// nie ma. Start jest gospodarzem pokolenia 1: tylko słucha (hi z v: 1), więc świat nie prosi go o rzeczy ani ustawienia,
// których Start nie podaje. Słuchamy wyłącznie ramek własnych okien (każdej; świat bez umowy po prostu nic nie mówi),
// a tekst idzie przez textContent, nigdy jako HTML. Granice, serie i poziomy liczy ./mowa.mjs.
const mowaOkien = new WeakMap(); // sekcja okna -> { pas, sygnaly, zdarzenia, widok, zdarzenie, rysuj }
function sluchajSwiata(s) {
  if (s.querySelector('.pasek .mowi')) return;
  const tytul = s.querySelector('.pasek .tytul');
  const ramka = s.querySelector('iframe');
  const tresc = s.querySelector('.tresc');
  if (!tytul || !ramka || !tresc) return;
  const mowi = el('span', { klasa: 'mowi', 'aria-live': 'off' });
  tytul.after(mowi);
  // pas pod oknem kładzie Start, nie moduł okien: w sekcji, za treścią, więc ramka ustępuje mu tylko wtedy, gdy jest
  const pas = el('div', { klasa: 'mowa-pod', hidden: true, 'aria-live': 'off' });
  tresc.after(pas);
  const m = { pas, sygnaly: new Map(), zdarzenia: [], widok: new Map(), zdarzenie: null, rysuj: 0 };
  mowaOkien.set(s, m);
  ramka.addEventListener('load', () => {
    // nowa strona w ramce (także przekierowanie): poprzednie zdanie, liczby i zdarzenia nie są już jej
    mowi.textContent = '';
    mowi.removeAttribute('title');
    clearTimeout(m.rysuj);
    m.rysuj = 0;
    m.sygnaly.clear();
    m.zdarzenia.length = 0;
    m.widok.clear();
    m.zdarzenie = null;
    pas.replaceChildren();
    pas.hidden = true;
    const sw = swiatyOkien.get(s);
    if (sw) { sw.czyta.clear(); sw.dla = null; sw.chce = []; sw.guzik.hidden = true; sw.panel.hidden = true; sw.panel.replaceChildren(); sw.guzik.setAttribute('aria-pressed', 'false'); sw.guzik.classList.remove('wcisniety'); }
    // Pokolenie 2 umowy okna, tylko czytanie (okno/2 bez okno/3): świat może zapytać o swoje pokrętła i o siebie, a pisać
    // nie może (suwaki, krok 1, 2 XII 2026). Do 2 XII Start mówił v: 1 i świat o nic nie pytał.
    try { if (ramka.contentWindow) ramka.contentWindow.postMessage(gospodarz.powitaj(oknoGospodarza(s)), '*'); } catch { /* okno mogło zniknąć */ }
  });
}
// Pas rysuje się najwyżej cztery razy na sekundę i w miejscu: elementy nazw zostają, zmienia się tekst w węźle tekstu
// i punkty łamanej. Dzięki temu podpowiedź pod wskaźnikiem (zakres serii, lista zdarzeń z godzinami) zdąży się pokazać,
// a obserwator okien (wyżej: style i dzieci) nie budzi się co ćwierć sekundy. Układ pasa zmienia się tylko przy nowej nazwie.
const SVG = 'http://www.w3.org/2000/svg';
function rysujMowePod(m) {
  if (!m.pas.isConnected) return;
  const nowe = [];
  for (const [k, s] of m.sygnaly) {
    let w = m.widok.get(k);
    if (!w) {
      const wartosc = document.createTextNode('');
      const linia = document.createElementNS(SVG, 'polyline');
      const svg = document.createElementNS(SVG, 'svg');
      svg.setAttribute('viewBox', '0 0 48 14');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      svg.append(linia);
      w = { span: el('span', { klasa: 'syg' }, el('span', { klasa: 'syg-nazwa', tekst: k }), el('span', { klasa: 'syg-wartosc' }, wartosc), svg), wartosc, linia, svg };
      m.widok.set(k, w);
    }
    const o = opisSygnalu(k, s);
    if (w.wartosc.data !== o.wartosc) w.wartosc.data = o.wartosc;
    w.span.title = o.tytul;
    const pkt = s.tekst === null ? punktyWykresu(s.probki) : '';
    w.linia.setAttribute('points', pkt);
    w.svg.classList.toggle('pusty', !pkt);
    nowe.push(w.span);
  }
  const z = m.zdarzenia[0];
  if (z) {
    if (!m.zdarzenie) { const t = document.createTextNode(''); m.zdarzenie = { span: el('span', {}, t), t }; }
    const tekst = (z.poziom === 'flag' ? '⚑ ' : '') + z.tekst;
    m.zdarzenie.span.className = 'zdarzenie ' + z.poziom;
    if (m.zdarzenie.t.data !== tekst) m.zdarzenie.t.data = tekst;
    m.zdarzenie.span.title = opisZdarzen(m.zdarzenia);
    nowe.push(m.zdarzenie.span);
  }
  const jest = [...m.pas.children];
  if (jest.length !== nowe.length || jest.some((x, i) => x !== nowe[i])) m.pas.replaceChildren(...nowe);
  m.pas.hidden = !nowe.length;
}
addEventListener('message', (e) => {
  const m = e.data;
  if (!m || typeof m !== 'object' || m.jaskinia !== 1 || !e.source) return;
  // tylko ramka własnego okna: nie strona Startu sama do siebie, nie cudza ramka, nie ramka w ramce świata
  const okno = [...$('okna-startu').children].find((o) => { const f = o.querySelector('iframe'); return !!f && f.contentWindow === e.source; });
  if (!okno) return;
  gospodarz.obsluzWiadomosc(oknoGospodarza(okno), m);
});
// --- suwaki świata na Starcie (krok 1, 2 XII 2026) -----------------------------------------------------------------------
// Jego słowa z 21 XI o karcie JV: „jest zagraj, nie ma ani suwaków ani ab”. Strona gospodarza ma suwaki świata od 21 XI;
// Start bierze z nich najmniej (rachunki w ./suwaki.mjs): odpowiada światu na odczyt jego pokręteł i jego samego, a gdy
// świat o pokrętła zapytał, w pasku okna staje guzik „suwaki” z panelem tych pokręteł. Zapis idzie dla tego jednego
// świata (wartosc/1 w zasięgu jego rzeczy gościa), tym samym ruchem co na stronie gospodarza. Presetów, historii i A/B
// tu nie ma. Inaczej niż strona gospodarza: Start pisze tylko w zasięgu rzeczy gościa tego okna (świat, który czyta dla
// innej rzeczy, dostaje panel do oglądania), nie pisze w imieniu świata (move: odmowa) i liczy pytania świata (kubełek).
function przygotujSuwaki(s, gosc, nazwa) {
  let sw = swiatyOkien.get(s);
  if (!sw) {
    const pasek = s.querySelector('.pasek'), tresc = s.querySelector('.tresc');
    if (!pasek || !tresc) return;
    const guzik = el('button', { type: 'button', 'data-start': 'suwaki', hidden: true, 'aria-pressed': 'false', title: 'Pokrętła, które ten świat czyta z Jaskini: strojenie tylko dla niego', tekst: 'suwaki' });
    pasek.insertBefore(guzik, pasek.querySelector('[data-start="pelny"]') || pasek.querySelector('.nowa-karta') || pasek.querySelector('[data-akcja]'));
    const panel = el('aside', { klasa: 'suwaki-start', hidden: true, 'aria-label': 'Suwaki świata' });
    tresc.append(panel);
    sw = { gosc: null, nazwa: '', czyta: new Set(), dla: null, chce: [], guzik, panel, nr: 0, trzyma: false, zalegle: false };
    guzik.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      guzik.setAttribute('aria-pressed', String(!panel.hidden));
      guzik.classList.toggle('wcisniety', !panel.hidden);
      if (!panel.hidden) rysujSuwakiStartu(sw);
    });
    panel.addEventListener('pointerdown', () => { sw.trzyma = true; });
    swiatyOkien.set(s, sw);
  }
  sw.gosc = gosc || null;
  sw.nazwa = nazwa || '';
}
// Czytanie w imieniu świata, jak strona gospodarza (czytajOknem): z rzeczą gościa nagłówek X-Gosc, czyli słabsze z dwóch
// par oczu (świata i tego, kto okno otworzył); okno bez rzeczy gościa czyta bez klucza, jak zwiedzający.
async function czytajDlaSwiata(sw, sciezka) {
  const o = await fetch(sciezka, { headers: sw.gosc ? drzwi.naglowki({ 'x-gosc': sw.gosc.id }) : { accept: 'application/json' }, cache: 'no-store' });
  const d = await o.json().catch(() => null);
  if (!o.ok || !d || d.ok === false) throw new Error((d && (d.blad || d.error)) || 'odpowiedź ' + o.status);
  return d;
}
// Rozmowę ze światem prowadzi wspólny gospodarz umowy okna (public/gospodarz-okna.mjs, #129): ten sam moduł co na
// stronie gospodarza, z ustawieniami Startu. Pokolenie 2, czyli świat czyta tylko siebie (ja) i swoje pokrętła
// (ustawienia), jak dotąd na Starcie; pisać nie może (move: odmowa), siedliska na Starcie jeszcze nie ma (save_state
// i emit_event: odmowa od razu), a pytania liczy kubełek 20 na 2 s. Start zostawia sobie to, co rysuje: mowę w pasku
// i pod oknem oraz panel suwaków.
const oknaGospodarza = new WeakMap(); // sekcja okna -> okno dla gospodarza: { id, sekcja, ramka, gosc }
function oknoGospodarza(s) {
  let o = oknaGospodarza.get(s);
  if (!o) { o = { id: s.dataset.klucz, sekcja: s }; oknaGospodarza.set(s, o); }
  const sw = swiatyOkien.get(s), g = sw && sw.gosc;
  o.ramka = s.querySelector('iframe');
  // bez domyslneDla: świat, który nie poda „dla”, czyta pokrętła całego Miejsca, jak dotąd na Starcie i na stronie gospodarza
  o.gosc = g ? { id: g.id, nazwa: g.tytul || (g.cechy && g.cechy.nazwa) || null, umowa: g.cechy && typeof g.cechy.umowa === 'string' ? g.cechy.umowa : null } : null;
  return o;
}
const gospodarz = utworzGospodarzaOkna({
  czytajSciezke: (o, sciezka) => czytajDlaSwiata(swiatyOkien.get(o.sekcja) || { gosc: null }, sciezka),
  zapiszRuch: () => Promise.reject(new Error('Start nie pisze w imieniu świata')),
  // uczestnik jak na stronie gospodarza i jak dotąd na Starcie: cały czytasz_jako z opisu Miejsca
  ktoCzyta: () => ({ uczestnik: drzwi.opis ? drzwi.opis.czytasz_jako || null : null, maKlucz: !!drzwi.klucz }),
  pokolenie: 2,
  czytania: ['ja', 'ustawienia'],
  wolnoRuch: false,
  wolnoSiedlisko: false,
  limitPytan: { ile: 20, oknoMs: 2000 },
  // Mowa ma w module jeden kubełek na sygnały, zdania, zdarzenia i znaczniki (domyślnie 120 na 2 s): świat, który nadaje
  // sygnały 60 razy na sekundę, zająłby go cały i rzadkie zdarzenie by przepadło (uwaga 3 Fable pod #129). Mowa jest
  // na Starcie tania (ucięta, a rysunek co 250 ms), więc sufit stoi wyżej: 300 wiadomości na sekundę.
  limitMowy: { ile: 600, oknoMs: 2000 },
  naPrzedstawienie: (o, { chce }) => { const sw = swiatyOkien.get(o.sekcja); if (sw) sw.chce = chce; },
  naMowe: (o, m) => mowaOkna(o.sekcja, m),
  naUstawienia: (o, { nazwy, dla }) => {
    const sw = swiatyOkien.get(o.sekcja);
    if (!sw) return;
    for (const n of nazwy) if (sw.czyta.size < CZYTANYCH_NAJWYZEJ) sw.czyta.add(n);
    // pierwsze „dla” ustawia panel, a „dla” rzeczy gościa tego okna wygrywa i zostaje: inaczej świat, który zapyta jeszcze
    // o ustawienia innej rzeczy, odbierał ręce zapis we własnym zasięgu (uwaga 3 Neona pod #123)
    if (typeof dla === 'string' && RZECZ_ID.test(dla) && (!sw.dla || (sw.gosc && dla === sw.gosc.id))) sw.dla = dla;
    if (sw.czyta.size) sw.guzik.hidden = false;
  },
});
// Mowa świata (state, signals, event, flag), już ucięta przez gospodarza: zdanie w pasku okna, liczby i zdarzenia pod nim.
function mowaOkna(s, m) {
  if (m.type === 'state') {
    const mowi = s.querySelector('.pasek .mowi');
    if (!mowi) return;
    mowi.textContent = m.tekst;
    if (m.tekst) mowi.title = 'Świat mówi: ' + m.tekst; else mowi.removeAttribute('title');
    return;
  }
  const mowa = mowaOkien.get(s);
  if (!mowa) return;
  const zmiana = m.type === 'signals' ? przyjmijSygnaly(mowa.sygnaly, m.values) : dopiszZdarzenie(mowa.zdarzenia, m.tekst, m.poziom);
  if (zmiana && !mowa.rysuj) mowa.rysuj = setTimeout(() => { mowa.rysuj = 0; rysujMowePod(mowa); }, 250);
}
// Miejsce się zmieniło: świat, który chce wiedzieć o rzeczach (hello z wants), słyszy „changed” i sam czyta, czego
// potrzebuje (strona gospodarza: powiedzGosciom); otwarte panele suwaków czytają od nowa, chyba że ręka w nich pisze.
function powiedzSwiatom() {
  for (const o of $('okna-startu').children) {
    const sw = swiatyOkien.get(o);
    if (!sw) continue;
    const f = o.querySelector('iframe');
    if ((sw.chce.includes('rzeczy') || sw.chce.includes('ustawienia')) && f && f.contentWindow) {
      try { f.contentWindow.postMessage({ jaskinia: 1, type: 'changed', akt: drzwi.akt }, '*'); } catch { /* okno mogło zniknąć */ }
    }
    if (!sw.panel.hidden) rysujSuwakiStartu(sw, { tlo: true });
  }
}
const piszeWPanelu = (sw) => { const a = document.activeElement; return !!a && sw.panel.contains(a) && /^(INPUT|SELECT)$/.test(a.tagName) && a.type !== 'range'; };
addEventListener('pointerup', () => {
  for (const o of $('okna-startu').children) {
    const sw = swiatyOkien.get(o);
    if (sw && sw.trzyma) { sw.trzyma = false; if (sw.zalegle) { sw.zalegle = false; rysujSuwakiStartu(sw); } }
  }
});
function poleSuwaka(d, w0, wolno, ustaw) {
  const nieczynne = wolno ? null : true;
  if (d.typ === 'tak-nie') {
    const p = el('input', { type: 'checkbox', checked: w0 === true ? true : null, disabled: nieczynne, 'aria-label': d.nazwa });
    p.addEventListener('change', () => ustaw(p.checked));
    return p;
  }
  if (d.typ === 'wybor') {
    const p = el('select', { disabled: nieczynne, 'aria-label': d.nazwa }, (d.wartosci || []).map((w) => el('option', { value: w, selected: w === w0 ? true : null, tekst: w })));
    p.addEventListener('change', () => { const w = wartoscZPola(d, p.value); if (w !== undefined) ustaw(w); });
    return p;
  }
  const z = d.zakres || {};
  const liczba = el('input', { type: 'number', value: String(w0), step: z.krok ? String(z.krok) : 'any', disabled: nieczynne, 'aria-label': d.nazwa });
  liczba.addEventListener('change', () => { const w = wartoscZPola(d, liczba.value); if (w !== undefined) ustaw(w); });
  if (!(Number.isFinite(z.od) && Number.isFinite(z.do))) return liczba;
  const suwak = el('input', { type: 'range', min: String(z.od), max: String(z.do), step: z.krok ? String(z.krok) : 'any', value: String(w0), disabled: nieczynne, 'aria-label': d.nazwa + ' (suwak)' });
  suwak.addEventListener('input', () => { liczba.value = suwak.value; });
  suwak.addEventListener('change', () => { const w = wartoscZPola(d, suwak.value); if (w !== undefined) ustaw(w); });
  return el('span', { klasa: 'ust-para' }, suwak, liczba, d.jednostka ? el('span', { klasa: 'bok', tekst: d.jednostka }) : null);
}
async function rysujSuwakiStartu(sw, { tlo = false } = {}) {
  const nazwy = [...sw.czyta];
  if (!nazwy.length || sw.panel.hidden) return;
  if (sw.trzyma || (tlo && piszeWPanelu(sw))) { sw.zalegle = true; return; }
  const nr = ++sw.nr;
  // Start pisze tylko dla rzeczy gościa tego okna: świat, który czyta dla innej rzeczy, dostaje panel do oglądania
  const zasieg = sw.gosc && sw.dla === sw.gosc.id ? sw.dla : null;
  let u;
  try { u = await drzwi.czytaj('/api/srodowisko/ustawienia?deklaracje=tak&nazwy=' + [...nazwy, ZESTAWY].join(',') + (sw.dla ? '&dla=' + sw.dla : '')); }
  catch (blad) { if (nr === sw.nr) sw.panel.replaceChildren(el('p', { klasa: 'bok', tekst: 'Nie udało się przeczytać pokręteł: ' + blad.message })); return; }
  if (nr !== sw.nr || sw.panel.hidden) return;
  if (sw.trzyma || (tlo && piszeWPanelu(sw))) { sw.zalegle = true; return; }
  const wolno = !!drzwi.klucz && !!zasieg;
  const zs = (u.wartosci || {})[ZESTAWY];
  const presetId = zs && zs.skad === 'wartosc' && zs.zasieg === zasieg && Array.isArray(zs.wartosc) && zs.wartosc.length ? zs.wartosc[zs.wartosc.length - 1] : null;
  const preset = presetId ? drzwi.rzeczy.get(presetId) : null;
  const wiersz = (d) => {
    const x = (u.wartosci || {})[d.nazwa] || { wartosc: d.domyslna, skad: 'domyslna' };
    const e = etykietaPokretla(d);
    const swoja = !!zasieg && x.skad === 'wartosc' && x.zasieg === zasieg;
    const ustaw = async (w) => {
      const r = ruchWartosci(d.nazwa, zasieg, w);
      if (!r) return;
      const o = await drzwi.ruch(r);
      if (!o.ok) { komunikat(o.blad, true); rysujSuwakiStartu(sw); return; }
      komunikat(o.dane.skutek === 'propozycja' ? 'Zmiana poszła jako propozycja (' + (o.dane.powod || 'czeka na właściciela') + ').' : 'Ustawione dla „' + sw.nazwa + '”: ' + e.nazwa + '.');
      rysujSuwakiStartu(sw); // podpis „skąd” od razu mówi „ustawione dla tego świata”, nie dopiero po wyjściu z pola
    };
    const pole = ZMIENIALNE.includes(d.typ) ? poleSuwaka(d, x.wartosc, wolno, ustaw) : el('span', { klasa: 'bok', tekst: pokazWartosc(x.wartosc, d.jednostka) });
    const wroc = swoja && wolno && x.rzecz ? el('button', { type: 'button', tekst: 'wróć do domyślnego', title: 'Odłóż wartość ustawioną dla tego świata: wraca wspólna albo domyślna', klik: async () => {
      const o = await drzwi.ruch({ co: 'odloz', rzecz: x.rzecz, wersja: 'dowolna', powod: 'powrót do wartości odziedziczonej' });
      komunikat(o.ok ? 'Wróciło dla „' + sw.nazwa + '”: ' + e.nazwa + '.' : o.blad, !o.ok);
      rysujSuwakiStartu(sw);
    } }) : null;
    return el('li', { title: d.nazwa + (d.opis ? '\n' + d.opis : '') },
      el('span', { klasa: 'nazwa', tekst: e.nazwa }),
      el('span', { klasa: 'skad' + (swoja ? ' swoja' : ''), tekst: skadWartosci(x, zasieg, d) }),
      pole, wroc);
  };
  const grupy = grupuj(u.deklaracje, sw.czyta);
  const wstep = !zasieg ? (sw.dla ? 'Ten świat czyta pokrętła dla innej rzeczy niż on sam; Start ich nie zmienia (strona gospodarza: /srodowisko/).' : 'Ten świat czyta pokrętła dla całego Miejsca: stroi się je w panelu ustawień strony gospodarza, tu tylko widać.')
    : !drzwi.klucz ? 'Żeby stroić, wejdź (guzik „Wejdź” u góry).'
      : 'Strojenie tylko dla tego świata, zapis przy puszczeniu suwaka; świat sam czyta nowe wartości.'
        + (preset ? ' Włączony preset „' + ((preset.cechy && preset.cechy.nazwa) || 'bez nazwy') + '”: to, co ustawisz tutaj, jest ważniejsze niż preset, a sam preset zmienia się na stronie gospodarza.' : '');
  const fokus = sw.panel.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
  sw.panel.replaceChildren(...[
    el('p', { klasa: 'bok', tekst: wstep }),
    ...[...grupy].map(([g, lista]) => el('details', { open: true }, el('summary', {}, g + ' ', el('span', { klasa: 'ile', tekst: String(lista.length) })), el('ul', {}, lista.map(wiersz)))),
    grupy.size ? null : el('p', { klasa: 'bok', tekst: 'Świat czyta pokrętła, których Miejsce nie zna: ' + nazwy.join(', ') + '.' }),
  ].filter(Boolean));
  if (fokus) { const x = [...sw.panel.querySelectorAll('[aria-label]')].find((q) => q.getAttribute('aria-label') === fokus); if (x) x.focus(); }
}
function otworzGre(p) {
  if (!p.zagraj) return;
  if (p.wKarcie) { window.open(p.zagraj, '_blank', 'noopener'); return; }
  // świat, który mówi z Jaskinią, leżący pod stroną projektu (swiat.mjs): otwiera się zamiast samej strony, jak na
  // stronie gospodarza; zaufanie liczy się wtedy z rzeczy świata, bo to ona podaje adres
  // świat z kodem projektu (kod/1, swiat.mjs: swiatyKodu): zawsze piaskownica „kod” i bez „nowa karta”, bo sam, bez
  // gospodarza, nie ma z kim mówić (bezpiecznik 3 Neona pod #123)
  const kodowy = p.swiatKodu || null;
  const mowiacy = kodowy ? null : swiatPodAdresem(p.zagraj, drzwi.rzeczy.values());
  const adres = kodowy ? p.zagraj : mowiacy ? mowiacy.cechy.adres : p.zagraj;
  const autor = mowiacy || p;
  const zaufani = [drzwi.opis.wlasciciel, 'obserwator'];
  let swoj = !kodowy && zaufani.includes(autor.utworzyl) && zaufani.includes(autor.zmienil);
  // adres pod własnym adresem Miejsca nigdy nie dostaje pełnych praw: w ramce mógłby zdjąć z siebie piaskownicę
  try { if (new URL(adres, location.href).origin === location.origin) swoj = false; } catch { swoj = false; }
  // Start nie ma doku, więc okno nie ma „zwiń” (atak Neona na 105, A4: zwinięte znikało z żywym światem w środku);
  // karta wybranego projektu zamyka się, żeby nie leżała nad otwartym światem (A1)
  const s = stol.otworz({ klucz: 'gra:' + p.id, tytul: p.tytul, adres, piaskownica: kodowy ? PIASKOWNICE.kod : swoj ? PIASKOWNICE.swoj : PIASKOWNICE.obcy, zwin: false, ...(kodowy ? { nowaKarta: false } : {}) });
  if (s) s.dataset.czyje = czyje(ktoCzytaStart()); // okno idzie na listę tego, kto je otworzył (powrót po zamknięciu karty)
  if (s) sluchajSwiata(s);
  // pas życia okna, ten sam co na kafelku (rysujProjekt): ułamek, a barwy liczy start.css z motywu
  const z = zywosc(p.zycie, Date.now());
  if (s) s.style.setProperty('--zycie', z === null ? '0%' : Math.round(z * 100) + '%');
  // „cały ekran” w pasku okna: ten sam ruch co dwuklik na pasku, tylko widoczny (Project Hub miał ▢; ślepa ręka 1 XII:
  // gest dwukliku był niewidoczny). Na wąskim ekranie okno i tak leży na całym ekranie, więc guzika tam nie widać.
  if (s && !s.querySelector('[data-start="pelny"]')) {
    const pasek = s.querySelector('.pasek');
    const b = el('button', { type: 'button', 'data-start': 'pelny', klik: () => { stol.pelny(s); opiszPelny(s); } });
    pasek.insertBefore(b, pasek.querySelector('.nowa-karta') || pasek.querySelector('[data-akcja]'));
    opiszPelny(s);
  }
  // „płótno” także w pasku okna, tylko na wąskim ekranie: tam okno leży na całym ekranie, także na pasku Startu, więc guzika
  // w pasku Startu nie da się dotknąć, a bez tego do płótna wracało się tylko przez „×”, czyli gubiąc świat. Po schowaniu
  // pasek Startu jest odkryty i ma „okna (N)”. Na szerokim guzik ma atrybut hidden (rysujGuzikiOkien), a nie tylko
  // display: none z arkusza: inaczej ręka albo przyrząd, który bierze pierwszy nieschowany guzik paska okna, łapie guzik
  // bez wymiarów (podłoga pulpitu, P6, 2 XII: chwyt w x = -10 i fałszywe „trzyma”)
  if (s && !s.querySelector('[data-start="plotno"]')) {
    const pasek = s.querySelector('.pasek');
    const b = el('button', { type: 'button', 'data-start': 'plotno', hidden: SZEROKI_OKNA.matches, title: 'Schowaj okna światów i zobacz płótno; światy zostają wczytane, wracają guzikiem „okna” u góry', tekst: 'płótno', klik: plotnoPodOknami });
    pasek.insertBefore(b, pasek.querySelector('[data-start="pelny"]') || pasek.querySelector('.nowa-karta') || pasek.querySelector('[data-akcja]'));
  }
  if (s) przygotujSuwaki(s, kodowy ? kodowy.gosc : mowiacy, p.tytul);
  requestAnimationFrame(oznaczWierzch);
  wybierz(null);
  drzwi.przy(p.id);
}

// --- ręka na płótnie ----------------------------------------------------------------------------------------------------
const palce = new Map();   // identyfikator wskaźnika -> { x, y }
let gest = null;           // { typ: 'czeka' | 'widok' | 'rzecz' | 'szczypta', … }
const wPlotnie = (e) => { const r = plotno.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function podPunktem(x, y) {
  for (let i = strefy.length - 1; i >= 0; i--) { const s = strefy[i]; if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return { strefa: s, id: s.id }; }
  const w = naSwiat(kam, okno, x, y);
  return { strefa: null, id: trafienie(pokazane, kolejnosc || [], w.x, w.y) };
}
plotno.addEventListener('pointerdown', (e) => {
  if (!swiat || !kam) return;
  if (e.button === 1) e.preventDefault(); // środkowy przycisk przesuwa widok, a nie włącza przewijanie przeglądarki
  try { plotno.setPointerCapture(e.pointerId); } catch { /* wskaźnik bez przechwycenia dalej działa nad płótnem */ }
  const p = wPlotnie(e);
  palce.set(e.pointerId, p);
  animKam = null;
  if (palce.size === 2) {
    const [a, b] = [...palce.values()];
    if (ciagnie) { ciagnie = null; celZamiany = null; }
    gest = { typ: 'szczypta', odl: Math.hypot(a.x - b.x, a.y - b.y), sx: (a.x + b.x) / 2, sy: (a.y + b.y) / 2 };
    return;
  }
  const pod = podPunktem(p.x, p.y);
  gest = { typ: 'czeka', x0: p.x, y0: p.y, x: p.x, y: p.y, id: e.button === 1 ? null : pod.id, strefa: pod.strefa, srodkowy: e.button === 1 };
});
plotno.addEventListener('pointermove', (e) => {
  const p = wPlotnie(e);
  if (!palce.has(e.pointerId)) {
    // sam ruch myszy: kursor mówi, czy pod nim jest rzecz
    if (swiat && kam && !gest) { const pod = podPunktem(p.x, p.y); if (pod.id !== nad) { nad = pod.id; plotno.classList.toggle('nad-rzecza', !!nad); } }
    return;
  }
  palce.set(e.pointerId, p);
  if (!gest) return;
  if (gest.typ === 'szczypta' && palce.size >= 2) {
    const [a, b] = [...palce.values()];
    const odl = Math.hypot(a.x - b.x, a.y - b.y), sx = (a.x + b.x) / 2, sy = (a.y + b.y) / 2;
    kamZReki = true;
    kam = przybliz(kam, okno, sx, sy, odl / Math.max(1, gest.odl));
    kam = { ...kam, x: kam.x - (sx - gest.sx) / kam.k, y: kam.y - (sy - gest.sy) / kam.k };
    gest.odl = odl; gest.sx = sx; gest.sy = sy;
    popros();
    return;
  }
  const dx = p.x - gest.x, dy = p.y - gest.y;
  if (gest.typ === 'czeka' && Math.hypot(p.x - gest.x0, p.y - gest.y0) > (Number(P.w('odczucie.reka.prog_przeciagania')) || 0)) {
    // Rusza się rzecz, jeśli palec ją trzyma i wolno układać; inaczej rusza się widok.
    if (gest.id && !gest.srodkowy && drzwi.klucz) {
      const s = pokazane.get(gest.id), w = naSwiat(kam, okno, gest.x0, gest.y0);
      // punkt chwytu zostaje pod palcem: rzecz nie przeskakuje środkiem pod kursor
      ciagnie = { id: gest.id, dx: s.x + s.w / 2 - w.x, dy: s.y + s.h / 2 - w.y, x: s.x + s.w / 2, y: s.y + s.h / 2, ruszyl: true };
      gest.typ = 'rzecz';
    } else {
      if (gest.id && !gest.srodkowy && !drzwi.klucz && !gest.powiedziane) { gest.powiedziane = true; komunikat('Żeby układać rzeczy, najpierw wejdź (guzik Wejdź u góry). Teraz przesuwasz widok.'); }
      gest.typ = 'widok';
    }
    plotno.classList.add('chwyt');
  }
  if (gest.typ === 'widok') { kamZReki = true; kam = { ...kam, x: kam.x - dx / kam.k, y: kam.y - dy / kam.k }; popros(); }
  else if (gest.typ === 'rzecz' && ciagnie) {
    const w = naSwiat(kam, okno, p.x, p.y);
    ciagnie.x = w.x + ciagnie.dx; ciagnie.y = w.y + ciagnie.dy;
    // w stanie ciekłym upuszczenie na inną rzecz zamienia je miejscami: pokazujemy, na którą
    celZamiany = t >= 0.5 ? trafienie(pokazane, (kolejnosc || []).filter((id) => id !== ciagnie.id), w.x, w.y) : null;
    popros();
  }
  gest.x = p.x; gest.y = p.y;
});
function koniecGestu(e, anulowany = false) {
  palce.delete(e.pointerId);
  plotno.classList.remove('chwyt');
  const g = gest;
  if (!g) return;
  if (g.typ === 'szczypta') { gest = palce.size ? { typ: 'widok', x: [...palce.values()][0].x, y: [...palce.values()][0].y } : null; return; }
  gest = null;
  if (g.typ === 'czeka' && !anulowany) {
    // dotknięcie bez ruchu: wejście do grania, wybór rzeczy albo zdjęcie wyboru
    if (g.strefa && g.strefa.typ === 'zagraj') { const p = poId(g.strefa.id); if (p) otworzGre(p); }
    else wybierz(g.id || null);
    return;
  }
  if (g.typ === 'rzecz' && ciagnie) {
    const c = ciagnie, zamiana = celZamiany;
    ciagnie = null; celZamiany = null;
    if (anulowany) { popros(); return; }
    if (t >= 0.5) { if (zamiana) zamien(c.id, zamiana); else komunikat('W stanie ciekłym upuść rzecz na inną, żeby zamieniły się miejscami. Dowolne miejsce wybierasz w stanie stałym.'); }
    else poloz(c.id, { x: c.x, y: c.y }, null);
    popros();
  }
}
plotno.addEventListener('pointerup', (e) => koniecGestu(e));
plotno.addEventListener('pointercancel', (e) => koniecGestu(e, true));
plotno.addEventListener('wheel', (e) => {
  if (!kam) return;
  e.preventDefault();
  const p = wPlotnie(e);
  animKam = null;
  kamZReki = true;
  kam = przybliz(kam, okno, p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)));
  popros();
}, { passive: false });
plotno.addEventListener('dblclick', (e) => {
  const p = wPlotnie(e), pod = podPunktem(p.x, p.y), pr = pod.id ? poId(pod.id) : null;
  if (pr && pr.zagraj) otworzGre(pr);
});
plotno.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
// Esc zdejmuje jedną warstwę naraz, od najlżejszej: pytanie „na pewno?” przy „zamknij wszystkie”, panel paska (pomoc,
// układy, wejście), potem kartę wybranej rzeczy,
// potem pełny ekran okna (okno wraca na swoje miejsce, jak w starej Jaskini). Świata Esc nie zamyka: zamknięcie gubi jego
// stan, a gracz wciska Esc odruchowo (ślepa ręka 1 XII: JV z jazdą zniknął bez śladu i bez cofnięcia); do tego jest „×”.
// Wcześniej pierwszy Esc zamykał świat także przy otwartej pomocy albo karcie (podłoga pulpitu, P14; zgłoszenie 106,
// „znane i nienaprawione”). Kolejność wybierze jego ręka; to jest ustawienie wyjściowe (TYMCZASOWE.md).
// Okien schowanych pod „płótno” Esc nie przywraca (2 XII): Esc tylko zdejmuje warstwy, a na płótnie ręka wciska go, żeby
// zamknąć kartę albo pomoc; drugi Esc nie ma zasypać płótna oknami, po które ręka nie sięgała. Okna wracają tym samym
// guzikiem („okna (N)”) albo pojedynczo przez Zagraj. Schowane okno nie jest też na wierzchu, więc Esc nie rusza jego
// pełnego ekranu.
const PANELE = [['pomoc', 'pomoc-guzik'], ['uklady', 'uklady-guzik'], ['wejscie-panel', null]];
// Panel suwaków świata to warstwa jak panele paska: Esc zdejmuje go przed oknem (uwaga 3 Neona pod #123), najpierw w oknie
// na wierzchu. Świat zostaje.
function zamknijSuwakiNaWierzchu() {
  const otwarte = [...$('okna-startu').querySelectorAll('.suwaki-start')].filter((x) => !x.hidden);
  if (!otwarte.length) return false;
  const naGorze = stol.naWierzchu();
  const panel = otwarte.find((x) => { const o = x.closest('.okno'); return !!o && o.dataset.klucz === naGorze; }) || otwarte[0];
  panel.hidden = true;
  const o = panel.closest('.okno'), g = o && o.querySelector('[data-start="suwaki"]');
  if (g) { g.setAttribute('aria-pressed', 'false'); g.classList.remove('wcisniety'); }
  return true;
}
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  // najlżejsza warstwa: uzbrojone „na pewno?” przy „zamknij wszystkie” (druga linia Neona na 109, miara: Esc go nie rozbrajał)
  if (zamykanieCzeka) { clearTimeout(zamykanieCzeka); zamykanieCzeka = null; rysujGuzikiOkien(); return; }
  const panel = PANELE.find(([id]) => $(id) && !$(id).hidden);
  // panel wejścia przez pokazWejscie: przy Miejscu zamkniętym wraca wtedy karta „prywatne” (druga linia Neona na #120, L2:
  // Esc zostawiał pusty ekran bez formularza i bez karty)
  if (panel && panel[0] === 'wejscie-panel') { pokazWejscie(false); return; }
  if (panel) { $(panel[0]).hidden = true; if (panel[1]) $(panel[1]).setAttribute('aria-expanded', 'false'); return; }
  if (zamknijSuwakiNaWierzchu()) return;
  if (wybrany) { wybierz(null); return; }
  const naGorze = stol.naWierzchu();
  if (!naGorze) return;
  const wierzch = [...$('okna-startu').children].find((x) => x.dataset.klucz === naGorze);
  if (wierzch && wierzch.dataset.przedPelnym) stol.pelny(naGorze);
});

// --- okno przeglądarki ---------------------------------------------------------------------------------------------------
function wymiar() {
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  const zmiana = w !== okno.w || h !== okno.h;
  okno.w = w; okno.h = h;
  const bylaGora = gora, bylDol = dol;
  gora = Math.ceil($('pasek').getBoundingClientRect().height);
  // legenda życia u dołu: widok kładzie się nad nią (dol to pas od jej górnej krawędzi do dołu okna, z odstępem)
  const lg = $('legenda');
  dol = lg && lg.getClientRects().length ? Math.max(0, Math.ceil(h - lg.getBoundingClientRect().top) + 4) : 0;
  // okna światów zaczynają się pod paskiem, także gdy pasek zawija się do dwóch rzędów (atak Neona na 105, A3);
  // na wąskim ekranie okna leżą na całym ekranie, a pasek ma tam wiele rzędów: kontener zostaje tam, gdzie był na szerokim,
  // żeby po powrocie okna wróciły na swoje miejsca (ręka Fable na 105: po wycieczce na telefon okno zjeżdżało o wysokość
  // paska telefonu, bo warstwa układa okna przy zdarzeniu resize wcześniej, niż Start przestawi kontener)
  if (SZEROKI_OKNA.matches) $('okna-startu').style.top = gora + 'px';
  // panele paska zaczynają się pod paskiem także wtedy, gdy ma kilka rzędów (zgłoszenie 106: stałe top: 3rem)
  document.documentElement.style.setProperty('--pasek-wys', gora + 'px');
  plotno.width = Math.round(w * dpr); plotno.height = Math.round(h * dpr);
  if (zmiana && swiat) przelicz();
  // pasek urósł albo zmalał po wczytaniu (np. dwa rzędy przy 1024 px), a widoku ręka jeszcze nie ruszała: widok kładzie się
  // od nowa pod paskiem, zamiast zostawić górne kafelki pod nim (ślepa ręka 1 XII: ucięte tytuły pod drugim rzędem paska)
  if ((gora !== bylaGora || dol !== bylDol) && swiat && kam && !kamZReki && !animKam) { if (!zmiana) przelicz(); kam = kameraNa(t >= 0.5 ? pole : staly.granice, okno, 20, gora, dol); }
  popros();
}
addEventListener('resize', wymiar);
wymiar();
// Pasek zmienia wysokość także bez zmiany okna przeglądarki: zawija się do dwóch rzędów, gdy po wczytaniu dojdą napis stanu
// i guziki. Wtedy okna światów mają dalej zaczynać się pod nim (ręka Fable na 105: przy 1024 px okno wchodziło na drugi
// rząd paska i dawało się położyć na guziku „Wejdź”, bo wysokość paska liczyła się tylko przy zdarzeniu resize).
if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (Math.ceil($('pasek').getBoundingClientRect().height) !== gora) wymiar(); }).observe($('pasek'));
zastosujWyglad();
// Widoczne wyjście do wyglądu domyślnego i z powrotem: guzik ma stałe barwy (start.css), nie barwy motywu, żeby dało
// się go znaleźć także wtedy, gdy wygląd z Miejsca jest nieczytelny.
if (P.bezpiecznie) { const w = $('wyjscie'); w.href = location.pathname; w.textContent = '◑'; w.title = 'Wróć do wyglądu z Miejsca'; w.setAttribute('aria-label', 'Wróć do wyglądu z Miejsca'); }
if (P.bezpiecznie) komunikat('Tryb bezpieczny: wygląd i odczucie mają wartości domyślne, bez ustawień z Miejsca. Zwykły adres: bez ?bezpiecznie.');
drzwi.start().catch(zamknieteMiejsce);
