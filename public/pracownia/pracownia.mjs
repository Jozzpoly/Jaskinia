// Pracownia: nowa twarz Jaskini (8 XII 2026, Opus czatu). Rewolucja zamiast łatania Warsztatu: jego słowa z 8 XII 03:05
// („potrzebujemy rewolucji (…) wersja carbona (…) jest krytycznie daleko”) i jego 100% (wspólna pamięć agentów,
// rundy/2026-12-08-odzyskanie-zrozumienia/sto-procent.md). Wiersze, które ta twarz realizuje, stoją przy kodzie.
//
// Cały ekran to obszary jak w Blenderze (uklad.mjs): dzielisz je i łączysz bez limitu, każdy sam wybiera, co pokazuje
// (Ściana z ręką, gra, karta projektu, lista, puls, notatki), każdy można wyjąć na wolne miejsce, dać na cały obszar
// i wrócić. Zakładki-układy jak w Photoshopie: startowe od agentów, jego kopie, powrót do startowego.
// Podłoga to zachowanie powłoki starej Jaskini, nie jej kod (N8). Z nowego biorę silnik ręki (reka-silnik.mjs),
// łącznik (reka-wskaznik.mjs), geometrię okien (okna-swiatow.mjs) i Miejsce (spis rzeczy).
// FM1a: kompozycja okien i zakładek może żyć jako prywatny widok/1 w „Twojej Jaskini”; treść notatek i szkiców zostaje lokalna.

import { Reka } from '../reka-silnik.mjs';
import { podepnijReke } from '../reka-wskaznik.mjs';
import { prostokatPrzyklejenia, strefaPrzyklejania, rozmiarOdKrawedzi, MIN_W, MIN_H } from '../okna-swiatow.mjs';
import * as U from './uklad.mjs';
import { zbudujDane, kiedyLudzko, swiezosc, sumaDni, jakSprawdzicGre } from './dane.mjs';
import { KARTECZKA, naprawKarteczki, jestIdKarteczki, pierwszaLinia, karteczkiNaBok } from './karteczki.mjs';
// Doganianie Miejsca różnicą i spis stronami: ten sam moduł co w Warsztacie (#147), czyste funkcje bez DOM.
import { calySpis, powodCalosci, wlozRoznice, listaJakSpis } from '../warsztat/doganianie.mjs';
import { podlaczPamiecPracowni } from './pamiec.mjs';

const $ = (id) => document.getElementById(id);
function el(tag, cechy = {}, ...dzieci) {
  const n = document.createElement(tag);
  for (const [k, w] of Object.entries(cechy)) {
    if (w === null || w === undefined || w === false) continue;
    if (k === 'klasa') n.className = w;
    else if (k === 'tekst') n.textContent = w;
    else if (k === 'styl') n.style.cssText = w;
    else if (k.startsWith('on') && typeof w === 'function') n.addEventListener(k.slice(2), w);
    else n.setAttribute(k, w === true ? '' : String(w));
  }
  for (const d of dzieci.flat()) if (d !== null && d !== undefined && d !== false) n.append(d);
  return n;
}
const czytaj = (k, domyslnie = null) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : domyslnie; } catch { return domyslnie; } };
const pisz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bez pamięci przeglądarki: do przeładowania */ } };
const KLUCZ_STOLU = 'jaskinia:pracownia:stol:v1';
// Brak lokalnego zapisu oznacza świeże urządzenie, nie konkurencyjną kompozycję do ochrony.
const STOL_PRZED_STARTEM = czytaj(KLUCZ_STOLU);
const STOL_MIAL_LOKALNY_ZAPIS_PRZED_STARTEM = (() => { try { return localStorage.getItem(KLUCZ_STOLU) !== null; } catch { return false; } })();
const KLUCZ_SCIANY = 'jaskinia:pracownia:sciana:v1';
const KLUCZ_UWAG = 'jaskinia:pracownia:uwagi:v1';
const KLUCZ_KARTECZEK = 'jaskinia:pracownia:karteczki:v1';
const KLUCZ_GRUP = 'jaskinia:pracownia:grupy:v1';
// Karteczki (R19): tekst pod tym kluczem, miejsce w ręce Ściany razem z kartami (karteczki.mjs).

let komunikatZegar = 0;
function komunikat(tekst) {
  const t = $('komunikat');
  t.textContent = tekst;
  t.hidden = false;
  clearTimeout(komunikatZegar);
  komunikatZegar = setTimeout(() => { t.hidden = true; }, 3800);
}

// --- stan ------------------------------------------------------------------------------------------------------------
const stan = {
  dane: { projekty: [], rodziny: [], akt: null },
  wczytano: 0,            // kiedy ostatnio przyszły dane (ms)
  wybrany: null,          // id projektu zaznaczonego w całej Jaskini (stara: jedno zaznaczenie dla wszystkich okien)
  stol: U.naprawStol(czytaj(KLUCZ_STOLU)),
  wstecz: [], naprzod: [], // cofanie układu okien (stara: 120 kroków na układ)
  ostatnieOknoGry: null,  // tu idzie zwykłe „Zagraj” (G1)
  oknoTelefonu: null,     // na telefonie widać jedno okno układu naraz (S12)
  karteczki: naprawKarteczki(czytaj(KLUCZ_KARTECZEK)), // id karteczki → { tekst, kiedy } (R19)
  zdrowie: new Map(),     // id projektu → { ok, opis, kiedy }: czy link gry odpowiada (G7)
  zdrowieKiedy: 0,
};
const zapiszKarteczki = () => pisz(KLUCZ_KARTECZEK, { w: 1, karteczki: stan.karteczki });
// Grupa jest rzeczą (R8: „założyć, nazwać, pokolorować, zmienić rozmiar, przesunąć z zawartością”): nazwa i kolor grupy
// ręki, po id grupy. Rodzin od agentów na Ścianie nie ma (N2), więc nazwana grupa to jego własna rodzina.
const KOLORY_GRUP = { fiolet: '#a78bfa', blekit: '#60a5fa', morski: '#2dd4bf', roz: '#f472b6', szary: '#94a3b8' };
const NAZWY_KOLOROW = { fiolet: 'fiolet', blekit: 'błękit', morski: 'morski', roz: 'róż', szary: 'szary' };
const naprawGrupy = (v) => {
  const o = {};
  for (const [id, g] of Object.entries(v?.grupy || {})) {
    if (typeof id !== 'string' || id.length > 80 || !g || typeof g !== 'object') continue;
    const nazwa = typeof g.nazwa === 'string' ? g.nazwa.trim().slice(0, 60) : '';
    const kolor = KOLORY_GRUP[g.kolor] ? g.kolor : null;
    if (nazwa || kolor) o[id] = { nazwa, kolor };
  }
  return o;
};
stan.grupy = naprawGrupy(czytaj(KLUCZ_GRUP));
const zapiszGrupy = () => pisz(KLUCZ_GRUP, { w: 1, grupy: stan.grupy });
function ustawGrupe(gid, zmiana) {
  const g = { nazwa: '', kolor: null, ...(stan.grupy[gid] || {}), ...zmiana };
  if (!g.nazwa && !g.kolor) delete stan.grupy[gid]; else stan.grupy[gid] = g;
  zapiszGrupy();
  rysujSciane();
}
const jestKarteczka = (id) => jestIdKarteczki(id) && !!stan.karteczki[id];
// Telefon (S12, M1: „mobilna wersja ma być wsparciem (…) ale fundamentalnie i architekturalnie jak najbardziej zdolna”):
// ten sam układ, tylko jedno okno naraz na całym ekranie, a przełącznik okien na dole.
const TELEFON = matchMedia('(max-width: 700px)');
const projekt = (id) => stan.dane.projekty.find((p) => p.id === id) || null;
const uklad = () => stan.stol.uklady.find((u) => u.id === stan.stol.aktywny) || stan.stol.uklady[0];
let pamiecPracowni = null;
let licznikZmianStolu = 0;
// Punkt odniesienia musi powstać przed pierwszym await-em (wczytajDane), bo użytkownik
// może już wtedy zmieniać układ. Adapter porówna później, czy od tego momentu zaszły gesty.
const LICZNIK_ZMIAN_STOLU_PRZY_WEJSCIU = licznikZmianStolu;
function stanPamieciPracowni(w) {
  const etykieta = $('stan-pracowni');
  if (etykieta) {
    etykieta.textContent = w?.opis || (w?.tryb === 'w-domu' ? 'Układ prywatny w Miejscu' : 'Układ tylko w tej przeglądarce');
    etykieta.title = w?.powod ? String(w.powod) : '';
    etykieta.dataset.tryb = w?.tryb || 'lokalnie';
  }
  const wejscie = $('wejdz-pracownia');
  if (wejscie) wejscie.hidden = !(w?.tryb === 'lokalnie' && ['nie-wlasciciel', 'brak-wejscia'].includes(w?.powod) && window.Drzwi?.umieDotkniecie?.());
  const odzyskaj = $('przywroc-pracownia');
  if (odzyskaj) {
    odzyskaj.hidden = typeof w?.odzyskaj !== 'function';
    odzyskaj.textContent = w?.odzyskajNazwa || 'Przywróć moje';
    odzyskaj.onclick = typeof w?.odzyskaj === 'function' ? async () => {
      odzyskaj.disabled = true;
      try { await w.odzyskaj(); } catch (e) { komunikat('Nie udało się odzyskać układu: ' + String(e?.message || e)); }
      finally { odzyskaj.disabled = false; }
    } : null;
  }
  const przyjmij = $('przyjmij-pracownia');
  if (przyjmij) {
    przyjmij.hidden = typeof w?.przyjmij !== 'function';
    przyjmij.textContent = w?.przyjmijNazwa || 'Użyj nowszego';
    przyjmij.onclick = typeof w?.przyjmij === 'function' ? async () => {
      przyjmij.disabled = true;
      try {
        if (!(await w.przyjmij())) komunikat('Nie udało się przyjąć nowszego układu.');
      } catch (e) { komunikat('Nie udało się przyjąć nowszego układu: ' + String(e?.message || e)); }
      finally { przyjmij.disabled = false; }
    } : null;
  }
}
const zapiszStol = () => {
  licznikZmianStolu++;
  pisz(KLUCZ_STOLU, stan.stol);
  pamiecPracowni?.zapisz(stan.stol);
};

// Zmiana układu: nowy układ zastępuje aktywny, stary idzie na stos cofania (o ile zmiana coś zmieniła).
function zmienUklad(nowy, { doHistorii = true } = {}) {
  const stary = uklad();
  if (nowy === stary) return;
  if (doHistorii) { stan.wstecz.push(stary); if (stan.wstecz.length > 120) stan.wstecz.shift(); stan.naprzod = []; }
  // Na telefonie widać jedno okno naraz (S12): okno, które właśnie powstało (podział, gra, karta na 90%), wychodzi na wierzch.
  if (TELEFON.matches) {
    const byly = new Set(U.oknaUkladu(stary).map((o) => o.id));
    const nowe = U.oknaUkladu(nowy).filter((o) => !byly.has(o.id));
    if (nowe.length) stan.oknoTelefonu = nowe[nowe.length - 1].id;
  }
  stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((u) => (u.id === stary.id ? nowy : u)) };
  zapiszStol();
  rysuj();
}
function cofnijUklad(ponow = false) {
  const z = ponow ? stan.naprzod : stan.wstecz, na = ponow ? stan.wstecz : stan.naprzod;
  const u = z.pop();
  if (!u) return false;
  const teraz = uklad();
  if (u.id !== teraz.id) { z.length = 0; return false; } // inna zakładka: historia tamtej nie cofa tej
  na.push(teraz);
  stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === teraz.id ? u : x)) };
  zapiszStol();
  rysuj();
  komunikat(ponow ? 'Ponowione w układzie okien.' : 'Cofnięte w układzie okien. Ctrl+Y ponawia.');
  return true;
}

// --- dane z Miejsca (Z3: odświeżają się same) ---------------------------------------------------------------------
let czytamDane = false;
// Trzymane rzeczy (id -> rzecz) i numer aktu, do którego są przeczytane. Kolejne odświeżenie pyta tylko o różnicę od tego
// aktu: pod adresem właściciela 8 XII cały spis to 2 232 wiersze bazy i 783 KB, a różnica, gdy nic się nie zmieniło,
// 14 wierszy i 116 B (karta otwarta przez dobę przy pełnym spisie co 5 minut to ok. 13% dobowego limitu całego konta).
// Całość czytamy stronami, bo jeden kawałek spisu to najwyżej 1000 rzeczy, a dom miał wtedy 741.
let mapaRzeczy = null, aktDanych = 0, bazaPelna = false;
const czytajSpis = (sciezka) => fetch(sciezka, { headers: { accept: 'application/json' } }).then((o) => (o.ok ? o.json() : null)).catch(() => null);
async function wczytajDane({ calosc = false } = {}) {
  if (czytamDane) return;
  czytamDane = true;
  try {
    let spis = null;
    if (!calosc && mapaRzeczy && bazaPelna) {
      const r = await czytajSpis('/api/srodowisko/spis?odlozone=razem&po=' + aktDanych);
      if (!powodCalosci({ roznica: r, od: aktDanych, bazaPelna })) {
        aktDanych = r.akt;
        if (!r.rzeczy.length && stan.dane) {
          stan.wczytano = Date.now();
          opiszDane();
          if (Date.now() - stan.zdrowieKiedy > ZDROWIE_CO) sprawdzGry();
          return;
        }
        wlozRoznice(mapaRzeczy, r.rzeczy);
        spis = { ...r, rzeczy: listaJakSpis(mapaRzeczy), wszystko: true };
      }
    }
    if (!spis) {
      const caly = await calySpis((pomin) => czytajSpis('/api/srodowisko/spis' + (pomin ? '?pomin=' + pomin : '')));
      if (!caly || !Array.isArray(caly.rzeczy)) throw new Error('spis');
      spis = caly;
      mapaRzeczy = new Map(caly.rzeczy.map((x) => [x.id, x]));
      bazaPelna = caly.wszystko === true;
      aktDanych = Number.isInteger(caly.akt) ? caly.akt : 0;
    }
    stan.dane = zbudujDane(spis);
    stan.wczytano = Date.now();
    if (!stan.wybrany || !projekt(stan.wybrany)) stan.wybrany = stan.dane.projekty[0]?.id || null;
    polozScianeZDanych();
    rysuj();
    if (Date.now() - stan.zdrowieKiedy > ZDROWIE_CO) sprawdzGry();
  } catch (e) {
    $('stan-danych').textContent = 'Miejsce nie odpowiada; spróbuję za chwilę';
    $('stan-danych').classList.add('ostrzezenie');
  } finally { czytamDane = false; }
}
// G7: raz na pół godziny (i przy każdym wejściu) przeglądarka puka do każdej gry. Martwy link widać na karcie, w Liście,
// w Karcie i w pasku u góry, a „▶” przy nim mówi, kiedy ostatnio nie odpowiedział.
const ZDROWIE_CO = 30 * 60 * 1000;
let sprawdzamGry = false;
async function sprawdzGry() {
  if (sprawdzamGry || !stan.wczytano) return;
  sprawdzamGry = true;
  try {
    await Promise.all(stan.dane.projekty.filter((p) => p.gra).map(async (p) => {
      const jak = jakSprawdzicGre(p.gra, location.origin);
      if (!jak) return;
      const ac = new AbortController(), zegar = setTimeout(() => ac.abort(), 12000);
      let ok = false, opis;
      try {
        const r = await fetch(jak.adres, { method: 'HEAD', mode: jak.tryb, cache: 'no-store', signal: ac.signal });
        ok = jak.prawda ? r.ok : true;
        opis = !jak.prawda ? 'odpowiada' : r.ok ? 'odpowiada' : `odpowiada błędem ${r.status}`;
      } catch { opis = jak.tryb === 'cors' ? 'nie odpowiada albo strony już nie ma' : 'nie odpowiada'; }
      finally { clearTimeout(zegar); }
      stan.zdrowie.set(p.id, { ok, opis, kiedy: Date.now() });
    }));
    stan.zdrowieKiedy = Date.now();
  } finally { sprawdzamGry = false; }
  odswiezRodzaj('lista'); odswiezRodzaj('karta'); rysujSciane(); opiszDane();
}
const martwa = (p) => !!p?.gra && stan.zdrowie.get(p.id)?.ok === false;
const godzina = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
const opisMartwej = (p) => { const z = stan.zdrowie.get(p.id); return `Link gry ${z.opis} (sprawdzone o ${godzina(z.kiedy)}); „▶” spróbuje mimo to.`; };
function opiszDane() {
  const g = $('stan-danych');
  if (!stan.wczytano) { g.textContent = 'Wczytuję Miejsce…'; return; }
  const p = stan.dane.projekty;
  g.classList.remove('ostrzezenie');
  const zle = p.filter(martwa).length;
  g.replaceChildren(`${p.length} projektów · ${p.filter((x) => x.gra).length} gier`,
    zle ? el('span', { klasa: 'martwe', tekst: ` · ${zle} ${zle === 1 ? 'gra nie odpowiada' : 'gry nie odpowiadają'}` }) : '',
    ` · dane ${kiedyLudzko(stan.wczytano)}`);
  g.title = `Miejsce, akt #${stan.dane.akt ?? '?'}. Odświeża się samo co 5 minut i po powrocie do karty; klik: teraz.`;
}

// --- Ściana: jedna ręka, rysowana w oknie rodzaju „sciana” (S2, R2–R10) ----------------------------------------------
const reka = new Reka({ ustawienia: { styk: true, przechyl: true, wspolrzedne: false } });
let rekaGotowa = false, odlaczReke = null, scianaEl = null;
const karty = new Map(); // id projektu → element karty na Ścianie
const kartki = new Map(); // id karteczki → jej element na Ścianie

// Układ startowy od agentów: siatka od najżywszych (kolejność z dane.mjs), karty jednej wielkości. Rodzin jako wysp nie
// ma (N2: „wyspy i rodziny bedą budowane i projektowane od zera”).
const KARTA = { w: 232, h: 138, odstep: 18 };
// Tyle kolumn, żeby siatka miała kształt okna Ściany: cały ekran bez pustych boków (R1: „uzywać cały ekra, a nie ze boki są puste”).
// Na telefonie (S12) cała ściana w jednym ekranie to karty po 90 pikseli z uciętymi nazwami, więc tam kolumn jest tyle,
// żeby karta miała co najmniej 170 pikseli szerokości, a reszta ściany jest pod palcem (jeden przesuwa, dwa przybliżają).
function kolumnySiatki(n) {
  const W = scianaEl?.clientWidth || 1200, H = scianaEl?.clientHeight || 900;
  if (TELEFON.matches) return Math.max(1, Math.min(n, Math.floor((W - 48) / 170)));
  let naj = 6, roz = Infinity;
  for (let c = 2; c <= 12; c++) {
    const r = Math.ceil(n / c);
    const d = Math.abs(Math.log((c * (KARTA.w + KARTA.odstep)) / (r * (KARTA.h + KARTA.odstep)) / (W / H)));
    if (d < roz) { roz = d; naj = c; }
  }
  return naj;
}
function ukladStartowySciany(projekty) {
  const k = kolumnySiatki(projekty.length);
  return projekty.map((p, i) => ({ id: p.id, x: (i % k) * (KARTA.w + KARTA.odstep), y: Math.floor(i / k) * (KARTA.h + KARTA.odstep), w: KARTA.w, h: KARTA.h, grupa: null }));
}
function zapiszSciane() {
  const s = reka.stan();
  pisz(KLUCZ_SCIANY, { w: 1, rzeczy: s.rzeczy.map(({ id, x, y, w, h, grupa }) => ({ id, x, y, w, h, grupa })), grupy: s.grupy.map((g) => ({ id: g.id, czlonkowie: g.czlonkowie })), gniazda: s.gniazda, kamera: s.kamera });
}
reka.naAkt(() => { zapiszSciane(); rysujSciane(); });
// Widok (kółko, dwa palce, przesunięcie) nie jest aktem, więc zapisuje się przy wyjściu ze strony: odświeżenie oddaje go co do
// piksela (S4).
const zapiszWidokSciany = () => { if (rekaGotowa) zapiszSciane(); };
addEventListener('pagehide', zapiszWidokSciany);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') zapiszWidokSciany(); });

// Dane przyszły: rzeczy ręki to projekty; miejsca z pamięci tej przeglądarki, nowe projekty dostają miejsce za resztą.
// W trakcie gestu lista czeka (silnik cofnąłby gest), a kładzie się przy następnym odświeżeniu.
function polozScianeZDanych() {
  if (reka.gest) return;
  const pamiec = czytaj(KLUCZ_SCIANY);
  const zPamieci = new Map((pamiec?.rzeczy || []).filter((r) => [r.x, r.y, r.w, r.h].every(Number.isFinite) && r.w > 0 && r.h > 0).map((r) => [r.id, r]));
  const start = ukladStartowySciany(stan.dane.projekty);
  let dol = Math.max(0, ...[...zPamieci.values()].map((r) => r.y + r.h));
  let k = 0;
  const lista = start.map((r) => {
    const m = zPamieci.get(r.id) || (rekaGotowa ? reka.rzeczy.get(r.id) : null);
    if (m) return { id: r.id, x: m.x, y: m.y, w: m.w, h: m.h, grupa: m.grupa ?? null };
    if (!zPamieci.size && !rekaGotowa) return r;
    const kol = kolumnySiatki(stan.dane.projekty.length);
    const n = { ...r, x: (k % kol) * (KARTA.w + KARTA.odstep), y: dol + KARTA.odstep * 2 + Math.floor(k / kol) * (KARTA.h + KARTA.odstep) };
    k++;
    return n;
  });
  // karteczki stoją tam, gdzie je zostawił; bez zapisanego miejsca (np. pamięć Ściany wyczyszczona) idą na prawo od reszty
  const prawo = Math.max(0, ...lista.map((r) => r.x + r.w)), gora = Math.min(0, ...lista.map((r) => r.y));
  let bezMiejsca = 0;
  for (const id of Object.keys(stan.karteczki)) {
    const m = zPamieci.get(id) || (rekaGotowa ? reka.rzeczy.get(id) : null);
    if (m) { lista.push({ id, x: m.x, y: m.y, w: m.w, h: m.h, grupa: m.grupa ?? null }); continue; }
    lista.push({ id, x: prawo + 60, y: gora + bezMiejsca++ * (KARTECZKA.h + 24), w: KARTECZKA.w, h: KARTECZKA.h, grupa: null });
  }
  if (!rekaGotowa && pamiec?.grupy) {
    const gr = new Map();
    for (const g of pamiec.grupy) for (const c of g.czlonkowie || []) gr.set(c, g.id);
    for (const r of lista) if (gr.has(r.id)) r.grupa = gr.get(r.id);
  }
  reka.ustawRzeczy(lista);
  if (!rekaGotowa) {
    rekaGotowa = true;
    const kam = pamiec?.kamera;
    if (kam && [kam.x, kam.y, kam.k].every(Number.isFinite) && kam.k > 0) reka.kam = { x: kam.x, y: kam.y, k: kam.k };
    else requestAnimationFrame(() => poczatekSciany());
  }
}
// szerokosc === true: ściana na całą szerokość okna od górnego rzędu, reszta niżej pod palcem (start na telefonie).
function calaSciana(szerokosc) {
  if (!scianaEl) return;
  const s = reka.stan().rzeczy;
  if (!s.length) return;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of s) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h); }
  const W = Math.max(200, scianaEl.clientWidth), H = Math.max(150, scianaEl.clientHeight), M = 24;
  let h = y1 - y0;
  if (szerokosc === true) h = Math.min(h, ((H - 2 * M) * (x1 - x0)) / (W - 2 * M)); // wysokość, przy której szerokość decyduje
  reka.dopasuj({ x: x0, y: y0, w: x1 - x0, h }, W, H, M);
  rysujSciane();
}
const poczatekSciany = () => calaSciana(TELEFON.matches);
function przywrocStartowaSciane() {
  const start = ukladStartowySciany(stan.dane.projekty);
  // karteczka nie zostaje na karcie siatki: idzie w kolumnę na prawo, w tym samym akcie (Ctrl+Z oddaje wszystko)
  const naBok = karteczkiNaBok(start, rzeczyReki().filter((r) => jestKarteczka(r.id)));
  const akt = reka.ustawUklad([...start, ...naBok], 'uklad-startowy');
  poczatekSciany();
  komunikat(akt ? 'Ściana w układzie startowym. Ctrl+Z nad Ścianą oddaje Twój poprzedni.' : 'Ściana już jest w układzie startowym.');
}

function zawartoscKarty(p) {
  const zyw = swiezosc(p.ostatni);
  const k = el('article', { klasa: 'karta', 'data-id': p.id, 'data-zycie': p.zycie, styl: `--zyw:${zyw.toFixed(3)}` },
    el('div', { klasa: 'karta-gora' },
      el('strong', { klasa: 'karta-tytul', tekst: p.tytul }),
      p.gra ? el('button', { type: 'button', klasa: 'zagraj' + (martwa(p) ? ' martwa' : ''), title: martwa(p) ? opisMartwej(p) : 'Zagraj w oknie gry (Shift: obok, Ctrl: w nowej karcie)', tekst: '▶', onclick: (e) => { e.stopPropagation(); zagraj(p, e); } }) : null),
    el('div', { klasa: 'karta-zycie' }, el('span', { klasa: 'zycie-znak', tekst: p.zycie }), el('span', { tekst: kiedyLudzko(p.ostatni) })),
    p.opis ? el('p', { klasa: 'karta-opis', tekst: p.opis }) : null,
    el('div', { klasa: 'karta-dol', tekst: `${p.commity.toLocaleString('pl-PL')} kom. · ${p.ileGalezi} gał.` }));
  return k;
}
// Karteczka: pasek u góry niesie ją ręką (jak kartę, z grupą i Ctrl+Z), a pole tekstu należy do pisania, więc wciśnięcie
// w nim nie dochodzi do ręki. Z daleka zostaje pierwsza linia.
function elementKarteczki(id) {
  const ta = el('textarea', { klasa: 'karteczka-tekst', placeholder: 'Karteczka…', 'aria-label': 'Karteczka na Ścianie', spellcheck: 'true' });
  ta.value = stan.karteczki[id]?.tekst || '';
  const mini = el('p', { klasa: 'karteczka-mini', tekst: pierwszaLinia(ta.value) });
  let zegar = 0;
  const zapisz = () => {
    clearTimeout(zegar);
    const k = stan.karteczki[id];
    if (!k || k.tekst === ta.value) return;
    k.tekst = ta.value; k.kiedy = Date.now();
    zapiszKarteczki();
    mini.textContent = pierwszaLinia(ta.value);
  };
  ta.addEventListener('input', () => { clearTimeout(zegar); zegar = setTimeout(zapisz, 400); });
  ta.addEventListener('blur', zapisz);
  ta.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!reka.gest && reka.rzeczy.has(id)) { reka.zaznacz([reka.celKliku(id)]); rysujSciane(); }
  });
  ta.addEventListener('wheel', (e) => { if (ta.scrollHeight > ta.clientHeight + 1) e.stopPropagation(); }, { passive: true });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); ta.blur(); } });
  // Pasek ma własny klik: bez niego przeglądarka telefonu „poprawia” dotyk na najbliższe pole tekstu (dopasowanie dotyku),
  // więc palec na pasku trafiał w pole i karteczka nie jechała (sonda na emulowanym iPhonie, 8 XII).
  const pasek = el('div', { klasa: 'karteczka-pasek', title: 'Ciągnij, żeby przenieść karteczkę', onclick: () => { if (!reka.gest && reka.rzeczy.has(id)) { reka.zaznacz([reka.celKliku(id)]); rysujSciane(); } } });
  return el('div', { klasa: 'karteczka', 'data-id': id }, pasek, ta, mini);
}
function rysujKarteczke(r, W, H) {
  const e = reka.naEkran(r);
  let k = kartki.get(r.id);
  const widac = e.x < W + 40 && e.y < H + 40 && e.x + e.w > -40 && e.y + e.h > -40;
  if (!widac) { if (k && !k.contains(document.activeElement)) k.hidden = true; return false; }
  if (!k) { k = elementKarteczki(r.id); scianaEl.querySelector('.sciana-karteczki').append(k); kartki.set(r.id, k); }
  k.hidden = false;
  k.style.transform = `translate(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px)`;
  k.style.width = e.w.toFixed(1) + 'px';
  k.style.height = e.h.toFixed(1) + 'px';
  k.classList.toggle('mala', e.w < 120 || e.h < 76);
  k.classList.toggle('zaznaczona', r.zaznaczona);
  k.classList.toggle('niesiona', r.niesiona);
  return true;
}
const rzeczyReki = () => reka.stan().rzeczy.map(({ id, x, y, w, h, grupa }) => ({ id, x, y, w, h, grupa }));
// Nowa karteczka w punkcie ekranu Ściany (dwuklik w puste albo menu): od razu zaznaczona i z kursorem w polu.
function nowaKarteczka(sx, sy, tekst = '') {
  if (!scianaEl || !rekaGotowa || reka.gest) return null;
  let id;
  do id = 'n:' + Math.random().toString(36).slice(2, 10); while (stan.karteczki[id] || reka.rzeczy.has(id));
  // pasek tam, gdzie kliknął, ale cała karteczka w oknie Ściany (przy krawędzi przesuwa się do środka)
  const k = reka.kam.k, W = scianaEl.clientWidth, H = scianaEl.clientHeight, ew = KARTECZKA.w * k, eh = KARTECZKA.h * k;
  const ex = Math.min(Math.max(sx - ew / 2, 8), Math.max(8, W - ew - 8)), ey = Math.min(Math.max(sy - 10, 8), Math.max(8, H - eh - 8));
  const p = reka.naSwiat(ex, ey);
  stan.karteczki[id] = { tekst, kiedy: Date.now() };
  zapiszKarteczki();
  reka.ustawRzeczy([...rzeczyReki(), { id, x: Math.round(p.x), y: Math.round(p.y), w: KARTECZKA.w, h: KARTECZKA.h, grupa: null }]);
  reka.zaznacz([id]);
  zapiszSciane();
  rysujSciane();
  requestAnimationFrame(() => kartki.get(id)?.querySelector('textarea')?.focus({ preventScroll: true }));
  return id;
}
// Usuwa karteczki, a komunikat przez kilka sekund daje „Przywróć” (tekst i miejsce wracają).
function usunKarteczki(ids) {
  const usuwane = [...new Set(ids)].filter(jestKarteczka);
  if (!usuwane.length) return false;
  const przed = rzeczyReki();
  const kopie = usuwane.map((id) => ({ id, tresc: { ...stan.karteczki[id] }, rzecz: przed.find((r) => r.id === id) }));
  for (const id of usuwane) delete stan.karteczki[id];
  zapiszKarteczki();
  reka.ustawRzeczy(przed.filter((r) => !usuwane.includes(r.id)));
  zapiszSciane();
  rysujSciane();
  komunikatZPrzywroceniem(usuwane.length === 1 ? `Karteczka „${pierwszaLinia(kopie[0].tresc.tekst)}” usunięta.` : `Usunięte karteczki: ${usuwane.length}.`, () => {
    for (const k of kopie) stan.karteczki[k.id] = k.tresc;
    zapiszKarteczki();
    reka.ustawRzeczy([...rzeczyReki(), ...kopie.filter((k) => k.rzecz).map((k) => ({ ...k.rzecz, grupa: null }))]);
    zapiszSciane();
    rysujSciane();
  });
  return true;
}
const etykietaGrupyPod = (e) => document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains('grupa-nazwa')) || null;
// Nazwa grupy wpisywana w miejscu nazwy (jak nazwa zakładki): Enter zapisuje, Esc odpuszcza, pusta zdejmuje nazwę.
function nazwijGrupe(gid) {
  if (!scianaEl || !reka.grupy.has(gid)) return;
  if (!reka.stan().zaznaczone.includes(gid)) { reka.zaznacz([gid]); }
  rysujSciane();
  const et = scianaEl.querySelector(`.sciana-grupy [data-grupa="${CSS.escape(gid)}"]`);
  if (!et) return;
  const pole = el('input', { klasa: 'grupa-pole', value: stan.grupy[gid]?.nazwa || '', maxlength: '60', placeholder: 'nazwa grupy', 'aria-label': 'Nazwa grupy' });
  et.replaceChildren(pole);
  pole.addEventListener('pointerdown', (e) => e.stopPropagation());
  pole.focus(); pole.select();
  let koniec = false;
  const zatwierdz = (tak) => { if (koniec) return; koniec = true; et.textContent = ''; if (tak) ustawGrupe(gid, { nazwa: pole.value.trim().slice(0, 60) }); else rysujSciane(); };
  pole.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') zatwierdz(true); else if (e.key === 'Escape') zatwierdz(false); });
  pole.addEventListener('blur', () => zatwierdz(true));
}
// Karteczki do usunięcia klawiszem: zaznaczone wprost, a z zaznaczonej grupy tylko wtedy, gdy cała jest z karteczek
// (grupa karta + karteczka to karteczka przyklejona do rzeczy; Delete nie odkleja jej po cichu).
function zaznaczoneKarteczki() {
  const s = reka.stan();
  return s.zaznaczone.flatMap((i) => {
    if (!reka.grupy.has(i)) return jestKarteczka(i) ? [i] : [];
    const cz = reka.grupy.get(i).czlonkowie;
    return cz.every(jestKarteczka) ? cz : [];
  });
}

function rysujSciane() {
  if (!scianaEl) return;
  const warstwa = scianaEl.querySelector('.sciana-karty'), nak = scianaEl.querySelector('.sciana-reka');
  const s = reka.stan();
  const W = scianaEl.clientWidth, H = scianaEl.clientHeight;
  const widziane = new Set();
  for (const r of s.rzeczy) {
    if (jestKarteczka(r.id)) { if (rysujKarteczke(r, W, H)) widziane.add(r.id); continue; }
    const p = projekt(r.id);
    if (!p) continue;
    const e = reka.naEkran(r);
    const widac = e.x < W + 40 && e.y < H + 40 && e.x + e.w > -40 && e.y + e.h > -40;
    let k = karty.get(r.id);
    if (!widac) { if (k) k.hidden = true; continue; }
    if (!k || k.dataset.zycie !== p.zycie || k.dataset.tytul !== p.tytul || k.dataset.martwa !== String(martwa(p))) {
      const nowa = zawartoscKarty(p);
      nowa.dataset.tytul = p.tytul;
      nowa.dataset.martwa = String(martwa(p));
      if (k) k.replaceWith(nowa); else warstwa.append(nowa);
      k = nowa;
      karty.set(r.id, k);
    }
    k.hidden = false;
    widziane.add(r.id);
    const obrot = r.niesiona && s.przechyl ? `rotate(${s.przechyl.toFixed(2)}deg)` : '';
    k.style.transform = `translate(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px) ${obrot}`;
    k.style.width = e.w.toFixed(1) + 'px';
    k.style.height = e.h.toFixed(1) + 'px';
    // z bliska więcej treści, nie większa karta (O4): opis tylko wtedy, gdy się zmieści
    k.classList.toggle('mala', e.h < 96 || e.w < 150);
    k.classList.toggle('duza', e.h > 210 && e.w > 260);
    k.classList.toggle('zaznaczona', r.zaznaczona);
    k.classList.toggle('niesiona', r.niesiona);
    k.classList.toggle('potracona', r.potracona);
    k.classList.toggle('wybrana', stan.wybrany === r.id);
  }
  for (const [id, k] of karty) if (!widziane.has(id) && !k.hidden) k.hidden = true;
  for (const [id, k] of kartki) {
    if (!jestKarteczka(id)) { k.remove(); kartki.delete(id); continue; }
    if (!widziane.has(id) && !k.hidden && !k.contains(document.activeElement)) k.hidden = true;
  }
  const nakladki = [];
  const etykiety = scianaEl.querySelector('.sciana-grupy'), widaneGrupy = new Set();
  for (const g of s.grupy) {
    if (!g.obrys) continue;
    const e = reka.naEkran(g.obrys);
    const m = stan.grupy[g.id], kolor = m?.kolor ? KOLORY_GRUP[m.kolor] : null;
    nakladki.push(el('div', { klasa: 'obrys-grupy' + (g.zaznaczona ? ' zaznaczona' : ''), styl: `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px${kolor ? `;--kolor-grupy:${kolor}` : ''}` }));
    // nazwa grupy: jak legenda na obrysie; ciągnięta niesie całą grupę, dwuklik zmienia nazwę. Grupa bez nazwy pokazuje
    // „＋ nazwij grupę”, gdy jest zaznaczona ona albo wszyscy jej członkowie (uchwyt nazwy zaznacza członków)
    const wybrana = g.zaznaczona || (g.czlonkowie.length > 0 && g.czlonkowie.every((c) => s.zaznaczone.includes(c)));
    if (!m?.nazwa && !wybrana) continue;
    let et = etykiety.querySelector(`[data-grupa="${CSS.escape(g.id)}"]`);
    if (!et) { et = el('div', { klasa: 'grupa-nazwa', 'data-grupa': g.id }); etykiety.append(et); }
    widaneGrupy.add(g.id);
    et.style.cssText = `left:${(e.x + 10).toFixed(1)}px;top:${(e.y - 10).toFixed(1)}px${kolor ? `;--kolor-grupy:${kolor}` : ''}`;
    if (et.querySelector('input')) continue; // właśnie wpisuje nazwę: pole zostaje, jedzie tylko miejsce
    const tekst = m?.nazwa || '＋ nazwij grupę';
    if (et.textContent !== tekst) et.textContent = tekst;
    et.title = m?.nazwa ? 'Ciągnij: cała grupa jedzie. Dwuklik: zmień nazwę. Prawy: kolor.' : 'Dwuklik: nazwij tę grupę';
    et.classList.toggle('bez-nazwy', !m?.nazwa);
    et.classList.toggle('zaznaczona', wybrana);
  }
  for (const et of [...etykiety.children]) if (et.dataset.grupa && !widaneGrupy.has(et.dataset.grupa) && !et.querySelector('input')) et.remove();
  for (const gn of s.gniazda) {
    const e = reka.naEkran(gn);
    nakladki.push(el('div', { klasa: 'gniazdo', styl: `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px` }));
  }
  for (const u of s.uchwyty) nakladki.push(el('div', { klasa: 'uchwyt', styl: `left:${u.sx}px;top:${u.sy}px` }));
  if (s.ramka) nakladki.push(el('div', { klasa: 'ramka', styl: `left:${s.ramka.x}px;top:${s.ramka.y}px;width:${s.ramka.w}px;height:${s.ramka.h}px` }));
  nak.replaceChildren(...nakladki);
}
function zamontujSciane(tresc) {
  if (scianaEl && scianaEl !== tresc && odlaczReke) { odlaczReke(); odlaczReke = null; }
  karty.clear();
  kartki.clear();
  scianaEl = tresc;
  tresc.classList.add('sciana');
  tresc.replaceChildren(el('div', { klasa: 'sciana-karty' }), el('div', { klasa: 'sciana-karteczki' }), el('div', { klasa: 'sciana-reka' }), el('div', { klasa: 'sciana-grupy' }));
  if (!tresc.dataset.karteczki) { // dwuklik w puste miejsce przykleja karteczkę (stara: „double-click empty: a new note”)
    tresc.dataset.karteczki = '1';
    tresc.addEventListener('dblclick', (e) => {
      if (scianaEl !== tresc || e.target.closest?.('.karta, .karteczka, button, textarea, input') || etykietaGrupyPod(e)) return;
      const b = tresc.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top;
      if (reka.rzeczPod(sx, sy) != null) return;
      nowaKarteczka(sx, sy);
    });
  }
  odlaczReke = podepnijReke(tresc, reka, {
    naZmiane: (s) => {
      if (s.zaznaczone.length === 1 && projekt(s.zaznaczone[0]) && stan.wybrany !== s.zaznaczone[0]) wybierz(s.zaznaczone[0], { zeSciany: true });
      rysujSciane();
    },
    naDwuklik: (id) => { if (projekt(id)) otworzKarte90(id); },
    // nazwa grupy jest jej uchwytem: wciśnięcie na niej bierze od razu całą grupę (jak nagłówek rodziny w Warsztacie)
    chwyt: (e) => { const et = e.target.closest?.('.grupa-nazwa'); const g = et && reka.grupy.get(et.dataset.grupa); return g && !et.querySelector('input') ? g.czlonkowie : null; },
  });
  if (!tresc.dataset.grupy) {
    tresc.dataset.grupy = '1';
    // cel dwukliku bywa samą Ścianą (łącznik ręki łapie wskaźnik), więc nazwę grupy szukamy po miejscu, nie po celu
    tresc.addEventListener('dblclick', (e) => { const et = etykietaGrupyPod(e); if (et) { e.stopPropagation(); nazwijGrupe(et.dataset.grupa); } }, true);
  }
  if (rekaGotowa) requestAnimationFrame(() => { if (!reka.stan().rzeczy.some((r) => { const e = reka.naEkran(r); return e.x < tresc.clientWidth && e.y < tresc.clientHeight && e.x + e.w > 0 && e.y + e.h > 0; })) poczatekSciany(); else rysujSciane(); });
}
function odmontujSciane(tresc) {
  if (scianaEl !== tresc) return;
  if (odlaczReke) { odlaczReke(); odlaczReke = null; }
  scianaEl = null;
  karty.clear();
  kartki.clear();
}

// --- wybór projektu: jeden dla wszystkich okien -------------------------------------------------------------------------
function wybierz(id, { zeSciany = false } = {}) {
  stan.wybrany = id;
  if (!zeSciany && reka.rzeczy.has(id) && !reka.gest) { reka.zaznacz?.([reka.celKliku(id)]); }
  odswiezRodzaj('karta');
  odswiezRodzaj('lista');
  odswiezRodzaj('puls');
  rysujSciane();
}

// --- Zagraj (G1): zwykły klik zmienia grę w oknie gry, Shift otwiera obok, Ctrl w nowej karcie -------------------------
function zagraj(p, e = {}) {
  if (!p || !p.gra) return;
  // martwy link (G7): ostrzeżenie wygrywa z każdym innym komunikatem, a gra i tak się otwiera, bo link mógł wrócić
  const ostrzez = martwa(p) ? `${p.tytul}: link gry ${stan.zdrowie.get(p.id).opis} przy sprawdzeniu o ${godzina(stan.zdrowie.get(p.id).kiedy)}. Otwieram mimo to.` : null;
  if (ostrzez) { komunikat(ostrzez); sprawdzGry(); }
  if (e.ctrlKey || e.metaKey) { window.open(p.gra, '_blank', 'noopener'); return; }
  const u = uklad();
  const gry = U.oknaUkladu(u).filter((o) => o.rodzaj === 'swiat');
  const ostatnie = gry.find((o) => o.id === stan.ostatnieOknoGry) || gry[gry.length - 1] || null;
  if (ostatnie && !e.shiftKey) {
    stan.ostatnieOknoGry = ostatnie.id;
    if (TELEFON.matches) stan.oknoTelefonu = ostatnie.id; // na telefonie widać jedno okno naraz: gra wychodzi na wierzch
    zmienUklad(U.zmienOkno(u, ostatnie.id, { adres: p.gra, projekt: p.id }));
    return;
  }
  const nowe = U.noweOkno('swiat', { adres: p.gra, projekt: p.id });
  stan.ostatnieOknoGry = nowe.id;
  if (TELEFON.matches) stan.oknoTelefonu = nowe.id;
  const obok = ostatnie && U.oknaDrzewa(u.drzewo).some((o) => o.id === ostatnie.id) ? ostatnie.id : U.najwiekszeOkno(u, obszarRect());
  zmienUklad(U.podziel(u, obok, 'obok', nowe, { udzial: ostatnie ? 0.5 : 0.42 }));
  if (!ostrzez) komunikat(e.shiftKey ? `${p.tytul}: nowe okno gry obok.` : `${p.tytul} w nowym oknie gry. Następne „▶” zmienia grę tutaj, Shift otwiera obok.`);
}

// --- okna: rodzaje ----------------------------------------------------------------------------------------------------
const NAZWY = { sciana: 'Ściana', swiat: 'Gra', karta: 'Karta', lista: 'Lista', puls: 'Puls', notatki: 'Notatki', uwagi: 'Uwagi', pusty: 'Pusty' };
const OPISY = {
  sciana: 'Wszystkie projekty jako karty: układasz ręką, grupujesz, przybliżasz.',
  swiat: 'Gra w oknie: „▶” przy projekcie zmienia grę tutaj.',
  karta: 'Wszystko o zaznaczonym projekcie (albo przypiętym).',
  lista: 'Wszystkie projekty w tabeli: szukaj, sortuj, graj.',
  puls: 'Rytm commitów dzień po dniu, wszystkich albo zaznaczonego.',
  notatki: 'Twoja notatka w tym oknie; zostaje po odświeżeniu.',
  uwagi: '„To mnie uwiera”: uwaga przypięta do chwili, z całym układem, dla agentów (Ctrl+.).',
  pusty: 'Wybierz, co ma pokazywać to okno.',
};

// Sandbox ramki gry jak w Warsztacie, z bezpiecznikiem Startu: adres pod tym samym adresem co Jaskinia nigdy nie dostaje
// allow-same-origin (inaczej mógłby zdjąć z siebie piaskownicę); świat z kodem w Miejscu (/gosc/) najwęższy.
function piaskownica(adres) {
  if (/^\/gosc\//.test(adres)) return 'allow-scripts allow-pointer-lock';
  try { if (new URL(adres, location.href).origin === location.origin) return 'allow-scripts allow-forms allow-pointer-lock'; } catch { return 'allow-scripts'; }
  return 'allow-scripts allow-same-origin allow-forms allow-pointer-lock';
}

const RODZAJ = {
  sciana: {
    tytul: () => '',
    utworz: (tresc) => zamontujSciane(tresc),
    zniszcz: (tresc) => odmontujSciane(tresc),
    zmiana: () => rysujSciane(),
  },
  swiat: {
    tytul: (o) => projekt(o.projekt)?.tytul || '',
    utworz: (tresc, o) => rysujSwiat(tresc, o),
    odswiez: (tresc, o) => { if (tresc.dataset.adres !== (o.adres || '')) rysujSwiat(tresc, o); },
  },
  karta: { tytul: (o) => (o.przypiete ? `przypięta: ${projekt(o.przypiete)?.tytul || ''}` : projekt(stan.wybrany)?.tytul || ''), utworz: (t, o) => rysujKarte(t, o), odswiez: (t, o) => rysujKarte(t, o) },
  lista: { tytul: () => `${stan.dane.projekty.length} projektów`, utworz: (t, o) => rysujListe(t, o), odswiez: (t, o) => rysujListe(t, o, true) },
  puls: { tytul: () => '', utworz: (t, o) => rysujPuls(t, o), odswiez: (t, o) => rysujPuls(t, o) },
  notatki: { tytul: () => '', utworz: (t, o) => rysujNotatki(t, o) },
  uwagi: { tytul: () => `${czytajUwagi().length} zachowanych`, utworz: (t, o) => rysujUwagi(t, o) },
  pusty: { tytul: () => '', utworz: (t, o) => rysujPusty(t, o) },
};

function rysujSwiat(tresc, o) {
  tresc.dataset.adres = o.adres || '';
  if (!o.adres) {
    tresc.replaceChildren(el('div', { klasa: 'puste-okno' },
      el('p', { tekst: 'Tu zagra gra.' }),
      el('p', { klasa: 'ciche', tekst: '„▶” przy projekcie na Ścianie, w Liście albo w Karcie zmienia grę w tym oknie; Shift + „▶” otwiera grę obok, Ctrl + „▶” w nowej karcie przeglądarki.' })));
    return;
  }
  const ramka = el('iframe', { src: o.adres, title: projekt(o.projekt)?.tytul || 'Gra', sandbox: piaskownica(o.adres), allow: 'fullscreen; gamepad; autoplay', referrerpolicy: 'no-referrer' });
  tresc.replaceChildren(ramka);
}

function sparkline(dni, ileDni = 90, w = 300, h = 34) {
  const dzis = new Date();
  const wart = [];
  for (let i = ileDni - 1; i >= 0; i--) {
    const d = new Date(dzis.getTime() - i * 86400000).toISOString().slice(0, 10);
    wart.push(Number(dni[d]) || 0);
  }
  const max = Math.max(1, ...wart);
  const bw = w / wart.length;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('class', 'iskry');
  svg.setAttribute('preserveAspectRatio', 'none');
  wart.forEach((v, i) => {
    if (!v) return;
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const bh = Math.max(1.5, (v / max) * h);
    r.setAttribute('x', (i * bw).toFixed(2)); r.setAttribute('y', (h - bh).toFixed(2));
    r.setAttribute('width', Math.max(1, bw - 0.6).toFixed(2)); r.setAttribute('height', bh.toFixed(2));
    svg.append(r);
  });
  return svg;
}

function rysujKarte(tresc, o) {
  const p = projekt(o.przypiete || stan.wybrany);
  if (!p) {
    tresc.replaceChildren(el('div', { klasa: 'puste-okno' }, el('p', { tekst: 'Zaznacz projekt na Ścianie albo w Liście.' }), el('p', { klasa: 'ciche', tekst: 'Karta pokazuje zaznaczony projekt; „przypnij” zostawia go tu na stałe.' })));
    return;
  }
  const rodzina = stan.dane.rodziny.find((r) => r.id === p.rodzina);
  const fakt = (n, w) => el('div', { klasa: 'fakt' }, el('span', { tekst: n }), el('strong', { tekst: w }));
  tresc.replaceChildren(el('div', { klasa: 'karta-okno', 'data-zycie': p.zycie, styl: `--zyw:${swiezosc(p.ostatni).toFixed(3)}` },
    el('header', { klasa: 'ko-gora' },
      el('h2', { tekst: p.tytul }),
      el('div', { klasa: 'ko-przyciski' },
        p.gra ? el('button', { type: 'button', klasa: 'glowny' + (martwa(p) ? ' martwa' : ''), tekst: '▶ Zagraj', title: martwa(p) ? opisMartwej(p) : 'W oknie gry (Shift: obok, Ctrl: w nowej karcie)', onclick: (e) => zagraj(p, e) }) : null,
        el('button', { type: 'button', tekst: o.przypiete ? 'odepnij' : 'przypnij', title: o.przypiete ? 'Karta znowu pokazuje zaznaczony projekt' : 'Karta zostaje przy tym projekcie', onclick: () => zmienUklad(U.zmienOkno(uklad(), o.id, { przypiete: o.przypiete ? null : p.id })) }))),
    el('div', { klasa: 'ko-zycie' }, el('span', { klasa: 'zycie-znak', tekst: p.zycie }), el('span', { tekst: `ostatni push ${kiedyLudzko(p.ostatni)}` }), rodzina ? el('span', { klasa: 'ciche', tekst: rodzina.nazwa }) : null),
    martwa(p) ? el('p', { klasa: 'ko-ostrzezenie', tekst: opisMartwej(p) }) : null,
    p.opis ? el('p', { klasa: 'ko-opis', tekst: p.opis }) : el('p', { klasa: 'ko-opis ciche', tekst: 'Repo nie ma jeszcze opisu tożsamości.' }),
    el('div', { klasa: 'ko-fakty' },
      fakt('commity', p.commity.toLocaleString('pl-PL')),
      fakt('gałęzie', String(p.ileGalezi)),
      fakt('PR (otwarte)', `${p.pr.razem} (${p.pr.otwarte})`),
      fakt('powstało', p.utworzone ? new Date(p.utworzone).toLocaleDateString('pl-PL') : '—'),
      fakt('języki', p.jezyki.slice(0, 3).map((j) => `${j.nazwa} ${Math.round(j.udzial * 100)}%`).join(', ') || '—')),
    el('div', { klasa: 'ko-sekcja' }, el('h3', { tekst: 'Ostatnie 90 dni' }), sparkline(p.dni)),
    p.galezie.length ? el('div', { klasa: 'ko-sekcja' }, el('h3', { tekst: `Gałęzie (${p.galezie.length}), najświeższe` }),
      el('ul', { klasa: 'ko-galezie' }, ...p.galezie.slice(0, 8).map((g) => el('li', {},
        el('code', { tekst: g.nazwa }), el('span', { klasa: 'ciche', tekst: ` ${kiedyLudzko(g.kiedy)}${g.przed ? ` · +${g.przed} przed głównym` : ''}` }))))) : null,
    el('div', { klasa: 'ko-linki' },
      p.gra ? el('a', { href: p.gra, target: '_blank', rel: 'noopener', tekst: '↗ gra w nowej karcie' }) : null,
      p.zrodlo ? el('a', { href: p.zrodlo, target: '_blank', rel: 'noopener', tekst: '↗ kod' }) : null)));
}

function rysujListe(tresc, o, tylkoWybor = false) {
  // tabelę rysujemy od nowa tylko wtedy, gdy zmieniły się dane, szukanie albo sortowanie; sam wybór przestawia wiersze
  const klucz = `${stan.wczytano}|${stan.zdrowieKiedy}|${o.szukaj || ''}|${o.sort || ''}`;
  if (tylkoWybor && tresc.querySelector('table')) {
    for (const tr of tresc.querySelectorAll('tbody tr')) tr.classList.toggle('wybrany', tr.dataset.id === stan.wybrany);
    if (tresc.dataset.klucz === klucz) return;
  }
  tresc.dataset.klucz = klucz;
  const sort = o.sort || 'zycie', szukaj = (o.szukaj || '').toLowerCase();
  const KOL = [['tytul', 'Projekt'], ['zycie', 'Życie'], ['ostatni', 'Ostatnio'], ['commity', 'Kom.'], ['ileGalezi', 'Gał.']];
  let lista = stan.dane.projekty.filter((p) => !szukaj || `${p.tytul} ${p.nazwa} ${p.opis}`.toLowerCase().includes(szukaj));
  if (sort === 'tytul') lista = [...lista].sort((a, b) => a.tytul.localeCompare(b.tytul, 'pl'));
  else if (sort === 'ostatni' || sort === 'commity' || sort === 'ileGalezi') lista = [...lista].sort((a, b) => b[sort] - a[sort]);
  const pole = el('input', { type: 'search', klasa: 'lista-szukaj', placeholder: 'Szukaj projektu…', value: o.szukaj || '' });
  pole.addEventListener('input', () => { o.szukaj = pole.value; zmienUklad(U.zmienOkno(uklad(), o.id, { szukaj: pole.value }), { doHistorii: false }); });
  const tabela = el('table', { klasa: 'lista' },
    el('thead', {}, el('tr', {}, ...KOL.map(([k, n]) => el('th', { klasa: sort === k ? 'sort' : null, title: 'Sortuj', onclick: () => zmienUklad(U.zmienOkno(uklad(), o.id, { sort: k }), { doHistorii: false }) }, n)), el('th', {}, ''))),
    el('tbody', {}, ...lista.map((p) => el('tr', { 'data-id': p.id, 'data-zycie': p.zycie, klasa: stan.wybrany === p.id ? 'wybrany' : null, onclick: () => wybierz(p.id), ondblclick: () => otworzKarte90(p.id) },
      el('td', {}, el('strong', { tekst: p.tytul }), p.nazwa !== p.tytul ? el('span', { klasa: 'ciche', tekst: ' ' + p.nazwa }) : null),
      el('td', {}, el('span', { klasa: 'zycie-znak', tekst: p.zycie })),
      el('td', { tekst: kiedyLudzko(p.ostatni) }),
      el('td', { klasa: 'liczba', tekst: p.commity.toLocaleString('pl-PL') }),
      el('td', { klasa: 'liczba', tekst: String(p.ileGalezi) }),
      el('td', {}, p.gra ? el('button', { type: 'button', klasa: 'zagraj' + (martwa(p) ? ' martwa' : ''), tekst: '▶', title: martwa(p) ? opisMartwej(p) : 'Zagraj (Shift: obok, Ctrl: w nowej karcie)', onclick: (e) => { e.stopPropagation(); zagraj(p, e); } }) : null)))));
  const fokus = document.activeElement && tresc.contains(document.activeElement) && document.activeElement.classList.contains('lista-szukaj');
  tresc.replaceChildren(el('div', { klasa: 'lista-okno' }, pole, el('div', { klasa: 'lista-przewijana' }, tabela)));
  if (fokus) { pole.focus(); pole.setSelectionRange(pole.value.length, pole.value.length); }
}

function rysujPuls(tresc) {
  const p = projekt(stan.wybrany);
  const wszystkie = sumaDni(stan.dane.projekty), jego = p ? sumaDni([p]) : null;
  const ileDni = 180, dzis = Date.now();
  const dni = [];
  for (let i = ileDni - 1; i >= 0; i--) { const d = new Date(dzis - i * 86400000).toISOString().slice(0, 10); dni.push(d); }
  const W = Math.max(320, tresc.clientWidth - 24), H = Math.max(120, Math.min(260, tresc.clientHeight - 90));
  const max = Math.max(1, ...dni.map((d) => wszystkie.get(d) || 0));
  const bw = W / dni.length;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('class', 'puls-wykres');
  dni.forEach((d, i) => {
    const v = wszystkie.get(d) || 0, j = jego ? jego.get(d) || 0 : 0;
    if (!v) return;
    const g = document.createElementNS(ns, 'g');
    const t = document.createElementNS(ns, 'title'); t.textContent = `${d}: ${v} commitów${p ? `, w tym ${p.tytul}: ${j}` : ''}`; g.append(t);
    const r = document.createElementNS(ns, 'rect');
    const skala = (x) => Math.sqrt(x / max) * (H - 4); // pierwiastek: jeden dzień z tysiącem commitów nie spłaszcza reszty
    const bh = Math.max(1.5, skala(v));
    r.setAttribute('x', (i * bw).toFixed(2)); r.setAttribute('y', (H - bh).toFixed(2)); r.setAttribute('width', Math.max(1, bw - 1).toFixed(2)); r.setAttribute('height', bh.toFixed(2)); r.setAttribute('class', 'wszystkie');
    g.append(r);
    if (j) {
      const r2 = document.createElementNS(ns, 'rect');
      const jh = Math.max(1.5, skala(j));
      r2.setAttribute('x', (i * bw).toFixed(2)); r2.setAttribute('y', (H - jh).toFixed(2)); r2.setAttribute('width', Math.max(1, bw - 1).toFixed(2)); r2.setAttribute('height', jh.toFixed(2)); r2.setAttribute('class', 'jego');
      g.append(r2);
    }
    svg.append(g);
  });
  const tydzien = stan.dane.projekty.map((x) => ({ x, n: dni.slice(-7).reduce((s, d) => s + (Number(x.dni[d]) || 0), 0) })).filter((y) => y.n > 0).sort((a, b) => b.n - a.n).slice(0, 6);
  const suma = dni.reduce((s, d) => s + (wszystkie.get(d) || 0), 0);
  tresc.replaceChildren(el('div', { klasa: 'puls-okno' },
    el('div', { klasa: 'puls-naglowek' },
      el('strong', { tekst: `${suma.toLocaleString('pl-PL')} commitów w ${ileDni} dni` }),
      el('span', { klasa: 'ciche', tekst: p ? ` · na złoto: ${p.tytul}` : ' · zaznacz projekt, żeby zobaczyć jego udział' }),
      el('span', { klasa: 'ciche prawo', tekst: `najwyżej ${max} dziennie · skala pierwiastkowa` })),
    svg,
    el('div', { klasa: 'puls-tydzien' }, el('span', { klasa: 'ciche', tekst: 'Ostatnie 7 dni: ' }),
      ...(tydzien.length ? tydzien.map((y) => el('button', { type: 'button', klasa: 'puls-projekt' + (y.x.id === stan.wybrany ? ' wybrany' : ''), tekst: `${y.x.tytul} ${y.n}`, onclick: () => wybierz(y.x.id) })) : [el('span', { klasa: 'ciche', tekst: 'cisza' })]))));
}

function rysujNotatki(tresc, o) {
  const pole = el('textarea', { klasa: 'notatki-pole', placeholder: 'Pisz tu; notatka zostaje w tym oknie i w tym układzie (w tej przeglądarce).' });
  pole.value = o.tekst || '';
  let zegar = 0;
  pole.addEventListener('input', () => { clearTimeout(zegar); zegar = setTimeout(() => zmienUklad(U.zmienOkno(uklad(), o.id, { tekst: pole.value.slice(0, 20000) }), { doHistorii: false }), 400); });
  tresc.replaceChildren(pole);
}

// --- „To mnie uwiera” (K9, S7; Z6: bez pętli uwag w chwili użycia system nie budzi się w używaniu) -------------------
// Ctrl+. albo okno Uwagi: uwaga przypięta do chwili. Chwila to to, co było na ekranie w sekundzie otwarcia: układ okien
// (rodzaje i rozmiary), okno pod ręką, zaznaczony projekt, widok Ściany, rozmiar ekranu. „Kopiuj dla agentów” kładzie
// uwagę z chwilą do schowka, do wklejenia w rozmowie; zachowane uwagi czekają w tej przeglądarce (bez klucza Miejsce
// nie przyjmie zapisu; skrzynka w Jaskini to następny krok).
const czytajUwagi = () => { const x = czytaj(KLUCZ_UWAG, []); return Array.isArray(x) ? x : []; };
function chwila(oknoPodReka = podWskaznikiem) {
  const u = uklad(), A = obszarRect();
  const { okna } = U.prostokaty(u.drzewo, A);
  const rodzaj = new Map(U.oknaUkladu(u).map((o) => [o.id, o]));
  const s = reka.stan();
  return {
    kiedy: new Date().toISOString(),
    uklad: u.nazwa,
    okna: [...okna.map((p) => `${NAZWY[rodzaj.get(p.id)?.rodzaj] || '?'} ${p.w}×${p.h}`), ...u.plywajace.map((p) => `${NAZWY[p.okno.rodzaj]} ${p.rect.w}×${p.rect.h} (wolne)`)],
    pelne: u.pelne ? NAZWY[rodzaj.get(u.pelne)?.rodzaj] : null,
    zwiniete: (u.zwiniete || []).map((z) => NAZWY[z.okno.rodzaj]),
    podReka: oknoPodReka ? NAZWY[rodzaj.get(oknoPodReka)?.rodzaj] || null : null,
    zaznaczony: projekt(stan.wybrany)?.tytul || null,
    gry: U.oknaUkladu(u).filter((o) => o.rodzaj === 'swiat' && o.projekt).map((o) => projekt(o.projekt)?.tytul).filter(Boolean),
    sciana: { kamera: s.kamera, zaznaczone: s.zaznaczone.map((id) => projekt(id)?.tytul || (jestKarteczka(id) ? `karteczka „${pierwszaLinia(stan.karteczki[id].tekst)}”` : id)), karteczek: Object.keys(stan.karteczki).length },
    ekran: `${innerWidth}×${innerHeight}`,
    przegladarka: navigator.userAgent.slice(0, 120),
  };
}
const tekstDlaAgentow = (uw) => [
  `Uwaga z Pracowni (${new Date(uw.chwila.kiedy).toLocaleString('pl-PL')}):`,
  '',
  uw.tekst.trim() || '(bez tekstu)',
  '',
  'Chwila:',
  `- układ: ${uw.chwila.uklad}; okna: ${uw.chwila.okna.join(', ')}${uw.chwila.pelne ? `; na całym obszarze: ${uw.chwila.pelne}` : ''}`,
  `- pod ręką: ${uw.chwila.podReka || '—'}; zaznaczony projekt: ${uw.chwila.zaznaczony || '—'}${uw.chwila.gry.length ? `; gry w oknach: ${uw.chwila.gry.join(', ')}` : ''}`,
  `- Ściana: zaznaczone ${uw.chwila.sciana.zaznaczone.join(', ') || '—'}, widok ${JSON.stringify(uw.chwila.sciana.kamera)}`,
  `- ekran ${uw.chwila.ekran}; ${uw.chwila.przegladarka}`,
].join('\n');
async function kopiuj(tekst) {
  try { await navigator.clipboard.writeText(tekst); komunikat('Skopiowane: wklej agentowi w rozmowie.'); }
  catch {
    const t = el('textarea', { styl: 'position:fixed;left:-9999px' });
    t.value = tekst; document.body.append(t); t.select();
    try { document.execCommand('copy'); komunikat('Skopiowane: wklej agentowi w rozmowie.'); } catch { komunikat('Przeglądarka nie dała schowka; zaznacz tekst ręcznie.'); }
    t.remove();
  }
}
function rysujUwagi(tresc, o) {
  const ch = o.chwila || chwila();
  const pole = el('textarea', { klasa: 'uwagi-pole', placeholder: 'Co uwiera? Pisz, jak do agenta; chwila z ekranu dołączy się sama.' });
  pole.value = o.szkic || '';
  let zegar = 0;
  pole.addEventListener('input', () => { clearTimeout(zegar); zegar = setTimeout(() => zmienUklad(U.zmienOkno(uklad(), o.id, { szkic: pole.value.slice(0, 20000) }), { doHistorii: false }), 400); });
  const zapisane = czytajUwagi();
  const zachowaj = () => {
    const uw = { tekst: pole.value.trim(), chwila: ch };
    if (!uw.tekst) { komunikat('Najpierw napisz, co uwiera.'); return null; }
    pisz(KLUCZ_UWAG, [uw, ...czytajUwagi()].slice(0, 200));
    // chwila zostaje ta sama (druga uwaga o tym samym bywa częsta); nową łapie „teraz” albo Ctrl+.
    zmienUklad(U.zmienOkno(uklad(), o.id, { szkic: '', chwila: ch }), { doHistorii: false });
    const w = oknaDom.get(o.id);
    if (w) rysujUwagi(w.tresc, U.znajdzOkno(uklad(), o.id));
    return uw;
  };
  tresc.replaceChildren(el('div', { klasa: 'uwagi-okno' },
    el('div', { klasa: 'uwagi-chwila', title: 'Chwila zapisana przy otwarciu: dołączy się do uwagi' },
      el('span', { klasa: 'ciche', tekst: `Chwila ${new Date(ch.kiedy).toLocaleTimeString('pl-PL')}: ` }),
      el('span', { tekst: `${ch.uklad} · ${ch.okna.length} okien${ch.podReka ? ` · pod ręką ${ch.podReka}` : ''}${ch.zaznaczony ? ` · ${ch.zaznaczony}` : ''}` }),
      el('button', { type: 'button', klasa: 'uwagi-mini', tekst: 'teraz', title: 'Złap chwilę jeszcze raz (to, co widać teraz)', onclick: () => { zmienUklad(U.zmienOkno(uklad(), o.id, { chwila: chwila() }), { doHistorii: false }); const w = oknaDom.get(o.id); if (w) rysujUwagi(w.tresc, U.znajdzOkno(uklad(), o.id)); } })),
    pole,
    el('div', { klasa: 'uwagi-przyciski' },
      el('button', { type: 'button', klasa: 'glowny', tekst: 'Kopiuj dla agentów', title: 'Uwaga z chwilą do schowka; zachowuje się też tutaj', onclick: () => { const uw = zachowaj(); if (uw) kopiuj(tekstDlaAgentow(uw)); } }),
      el('button', { type: 'button', tekst: 'Zachowaj', title: 'Zachowaj w tej przeglądarce', onclick: () => { if (zachowaj()) komunikat('Uwaga zachowana tutaj.'); } }),
      zapisane.length ? el('button', { type: 'button', tekst: `Kopiuj wszystkie (${zapisane.length})`, onclick: () => kopiuj(zapisane.map(tekstDlaAgentow).join('\n\n---\n\n')) }) : null),
    zapisane.length ? el('ul', { klasa: 'uwagi-lista' }, ...zapisane.slice(0, 30).map((uw) => el('li', {},
      el('span', { klasa: 'ciche', tekst: `${new Date(uw.chwila.kiedy).toLocaleString('pl-PL')} · ${uw.chwila.uklad}${uw.chwila.podReka ? ` · ${uw.chwila.podReka}` : ''}` }),
      el('p', { tekst: uw.tekst }),
      el('button', { type: 'button', klasa: 'uwagi-mini', tekst: 'kopiuj', onclick: () => kopiuj(tekstDlaAgentow(uw)) })))) : null));
  if (!o.szkic) setTimeout(() => pole.focus({ preventScroll: true }), 0);
}
// Ctrl+. : okno Uwag na wolnym miejscu z chwilą z tej sekundy (albo to, które już jest, z nową chwilą).
function toMnieUwiera() {
  const u = uklad();
  const ch = chwila();
  const jest = U.oknaUkladu(u).find((o) => o.rodzaj === 'uwagi');
  if (jest) { zmienUklad(U.zmienOkno(u, jest.id, { chwila: ch }), { doHistorii: false }); const w = oknaDom.get(jest.id); if (w) rysujUwagi(w.tresc, U.znajdzOkno(uklad(), jest.id)); return; }
  const R = obszarRect();
  const w = Math.min(460, R.w - 40), h = Math.min(420, R.h - 40);
  zmienUklad(U.dodajPlywajace(u, U.noweOkno('uwagi', { chwila: ch }), { x: R.w - w - 16, y: 16, w, h }));
}

function rysujPusty(tresc, o) {
  tresc.replaceChildren(el('div', { klasa: 'pusty-wybor' },
    el('p', { klasa: 'pusty-pytanie', tekst: 'Co ma pokazywać to okno?' }),
    el('div', { klasa: 'pusty-siatka' }, ...U.RODZAJE.filter((r) => r !== 'pusty').map((r) => el('button', { type: 'button', onclick: () => zmienRodzaj(o.id, r) },
      el('strong', { tekst: NAZWY[r] }), el('span', { tekst: OPISY[r] }))))));
}

// --- powłoka: obszar, okna, szczeliny, pływające, cały obszar -------------------------------------------------------------
const oknaDom = new Map(); // id okna → { el, rodzaj, tresc }
const obszarRect = () => { const r = $('obszar').getBoundingClientRect(); return { x: 0, y: 0, w: Math.round(r.width), h: Math.round(r.height) }; };

function zmienRodzaj(id, rodzaj) {
  const u = uklad();
  if (rodzaj === 'sciana') {
    // Ściana jest jedna (jedna ręka): przechodzi do tego okna, a dotychczasowe zostaje puste
    const stara = U.oknaUkladu(u).find((o) => o.rodzaj === 'sciana' && o.id !== id);
    let nowy = u;
    if (stara) nowy = U.zmienOkno(nowy, stara.id, { rodzaj: 'pusty' });
    zmienUklad(U.zmienOkno(nowy, id, { rodzaj }));
    if (stara) komunikat('Ściana jest jedna: przeszła do tego okna.');
    return;
  }
  zmienUklad(U.zmienOkno(u, id, { rodzaj }));
}

function naglowek(o, plywa) {
  const wybor = el('select', { klasa: 'rodzaj', title: 'Co ma pokazywać to okno?', 'aria-label': 'Co ma pokazywać to okno?' },
    ...U.RODZAJE.map((r) => el('option', { value: r, selected: r === o.rodzaj, tekst: NAZWY[r] })));
  wybor.addEventListener('change', () => zmienRodzaj(o.id, wybor.value));
  const u = uklad(), pelne = u.pelne === o.id;
  const g = (tekst, title, akcja, klasa = '') => el('button', { type: 'button', klasa: 'ng ' + klasa, title, tekst, onclick: (e) => { e.stopPropagation(); akcja(e); } });
  return el('header', { klasa: 'naglowek', 'data-id': o.id },
    wybor,
    el('span', { klasa: 'ng-tytul', tekst: RODZAJ[o.rodzaj]?.tytul(o) || '' }),
    el('span', { klasa: 'ng-przyciski' },
      o.rodzaj === 'swiat' && o.adres ? g('↗', 'Ta gra w nowej karcie przeglądarki', () => window.open(o.adres, '_blank', 'noopener')) : null,
      o.rodzaj === 'swiat' && o.adres ? g('⟳', 'Wczytaj grę od nowa', () => { const t = oknaDom.get(o.id)?.tresc; if (t) rysujSwiat(t, o); }) : null,
      !plywa ? g('⇆', 'Podziel obok (nowe okno z prawej)', () => zmienUklad(U.podziel(uklad(), o.id, 'obok'))) : null,
      !plywa ? g('⇅', 'Podziel pod spodem', () => zmienUklad(U.podziel(uklad(), o.id, 'pod'))) : null,
      g(plywa ? '⊟' : '⧉', plywa ? 'Wstaw z powrotem do układu' : 'Wyjmij na wolne miejsce (okno pływające)', () => (plywa ? zmienUklad(U.wstaw(uklad(), o.id)) : wyjmijOkno(o.id))),
      g('⛶', pelne ? 'Z powrotem (też dwuklik na pasku albo Esc)' : 'Na cały obszar (też dwuklik na pasku albo Ctrl+Spacja)', () => zmienUklad(U.pelne(uklad(), o.id)), pelne ? 'aktywny' : ''),
      daSieZwinac(o, plywa)
        ? g('×', 'Zwiń okno do małego guzika przy krawędzi: guzik oddaje je takie, jakie było (Ctrl+Z też)', () => zwinOkno(o.id), 'zamknij')
        : g('×', 'Zamknij okno (sąsiad bierze jego miejsce; Ctrl+Z wraca)', () => zmienUklad(U.zamknij(uklad(), o.id)), 'zamknij')));
}
// R5: zwija się okno drzewa z treścią; pływające (jak karta na 90%) i puste zamyka się od razu, jedyne okno nie znika.
const daSieZwinac = (o, plywa) => !plywa && o.rodzaj !== 'pusty' && U.oknaDrzewa(uklad().drzewo).length > 1;
let pierwszeZwiniecie = true;
function zwinOkno(id) {
  zmienUklad(U.zwin(uklad(), id));
  if (pierwszeZwiniecie) { pierwszeZwiniecie = false; komunikat('Okno zwinięte do małego guzika przy krawędzi: klik oddaje je takie, jakie było. Na dobre: × na guziku.'); }
}
const rozwinOkno = (id) => zmienUklad(U.rozwin(uklad(), id));

function wyjmijOkno(id) {
  const r = oknaDom.get(id)?.el.getBoundingClientRect(), a = $('obszar').getBoundingClientRect();
  const R = obszarRect();
  const w = Math.min(R.w - 40, Math.max(MIN_W, r ? r.width * 0.8 : R.w * 0.5)), h = Math.min(R.h - 40, Math.max(MIN_H, r ? r.height * 0.8 : R.h * 0.6));
  const x = r ? r.left - a.left + 24 : (R.w - w) / 2, y = r ? r.top - a.top + 24 : (R.h - h) / 2;
  zmienUklad(U.wyjmij(uklad(), id, { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) }));
}

// Okno Karty na 90% obszaru (R3: dwuklik „aby zajmował 90% ekranu”), pływające i przypięte; Esc albo × zamyka.
function otworzKarte90(id) {
  const R = obszarRect();
  zmienUklad(U.dodajPlywajace(uklad(), U.noweOkno('karta', { przypiete: id }), { x: Math.round(R.w * 0.05), y: Math.round(R.h * 0.05), w: Math.round(R.w * 0.9), h: Math.round(R.h * 0.9) }));
}

function rysujOknoTresc(wpis, o) {
  const r = RODZAJ[o.rodzaj];
  if (wpis.rodzaj !== o.rodzaj) {
    const stary = RODZAJ[wpis.rodzaj];
    if (stary && stary.zniszcz) stary.zniszcz(wpis.tresc);
    wpis.tresc.className = 'tresc';
    wpis.tresc.removeAttribute('data-adres');
    wpis.tresc.replaceChildren();
    wpis.rodzaj = o.rodzaj;
    r.utworz(wpis.tresc, o);
  } else if (r.odswiez) r.odswiez(wpis.tresc, o);
  else if (r.zmiana) r.zmiana(wpis.tresc, o);
}

function rysuj() {
  const u = uklad();
  const A = obszarRect();
  const { okna: prost, szczeliny } = U.prostokaty(u.drzewo, A);
  const wszystkie = U.oknaUkladu(u);
  const zwiniete = u.zwiniete || [];
  const tel = TELEFON.matches;
  const naTelefonie = tel ? (wszystkie.find((o) => o.id === stan.oknoTelefonu) || wszystkie.find((o) => o.id === u.pelne) || wszystkie.find((o) => o.rodzaj === 'sciana') || wszystkie[0]) : null;
  // zwinięte okno (R5) nie jest niszczone: czeka schowane razem z grą w ramce, więc guzik oddaje je takie, jakie było
  const znane = new Set([...wszystkie, ...zwiniete.map((z) => z.okno)].map((o) => o.id));
  for (const z of zwiniete) oknaDom.get(z.okno.id)?.el.classList.add('zwiniete');
  for (const [id, wpis] of oknaDom) {
    if (znane.has(id)) continue;
    const r = RODZAJ[wpis.rodzaj];
    if (r && r.zniszcz) r.zniszcz(wpis.tresc);
    wpis.el.remove();
    oknaDom.delete(id);
  }
  const obszar = $('obszar');
  const polozenie = new Map(prost.map((p) => [p.id, p]));
  u.plywajace.forEach((p, i) => polozenie.set(p.okno.id, { ...p.rect, plywa: true, z: 10 + i }));
  for (const o of wszystkie) {
    let wpis = oknaDom.get(o.id);
    if (!wpis) {
      const sek = el('section', { klasa: 'okno', 'data-id': o.id });
      const tresc = el('div', { klasa: 'tresc' });
      sek.append(el('header'), tresc);
      obszar.append(sek);
      wpis = { el: sek, tresc, rodzaj: null };
      oknaDom.set(o.id, wpis);
      podepnijOkno(sek, o.id);
    }
    wpis.el.classList.remove('zwiniete');
    const p = polozenie.get(o.id);
    const pel = tel ? naTelefonie === o : u.pelne === o.id;
    const R = pel || tel ? A : p;
    wpis.el.classList.toggle('plywa', !!p.plywa && !pel && !tel);
    wpis.el.classList.toggle('pelne', pel);
    wpis.el.classList.toggle('za-pelnym', tel ? !pel : !!u.pelne && !pel);
    wpis.el.style.cssText = `left:${R.x}px;top:${R.y}px;width:${R.w}px;height:${R.h}px;z-index:${pel ? 40 : p.plywa ? p.z : 1}`;
    wpis.el.querySelector(':scope > header').replaceWith(naglowek(o, !!p.plywa));
    if (p.plywa && !wpis.el.querySelector(':scope > .uchwyt-okna')) for (const k of ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']) wpis.el.append(el('div', { klasa: 'uchwyt-okna', 'data-k': k }));
    if (!p.plywa) for (const x of wpis.el.querySelectorAll(':scope > .uchwyt-okna')) x.remove();
    rysujOknoTresc(wpis, o);
  }
  // szczeliny: ciągnięte ręką, dwuklik wyrównuje (stara: „dwuklik w szczelinę wyrównuje”)
  const warstwa = $('szczeliny');
  rysujPrzelacznikTelefonu(tel ? wszystkie : [], naTelefonie, tel ? zwiniete : []);
  rysujZwiniete(tel || u.pelne ? [] : zwiniete, A, prost);
  warstwa.replaceChildren(...(u.pelne || tel ? [] : szczeliny.map((s) => el('div', {
    klasa: 'szczelina ' + s.podzial, 'data-sciezka': s.sciezka,
    styl: `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px`,
    title: 'Przeciągnij, żeby zmienić podział; dwuklik wyrównuje',
  }))));
  for (const d of warstwa.children) {
    const s = szczeliny.find((x) => x.sciezka === d.dataset.sciezka);
    d.addEventListener('pointerdown', (e) => ciagnijSzczeline(e, s));
    d.addEventListener('dblclick', () => zmienUklad(U.ustawUdzial(uklad(), s.sciezka, 0.5)));
  }
  rysujZakladki();
  opiszDane();
  requestAnimationFrame(rysujSciane);
}

function rysujPrzelacznikTelefonu(okna, teraz, zwiniete = []) {
  const nav = $('telefon');
  document.body.classList.toggle('telefon', okna.length > 0);
  nav.hidden = !okna.length;
  nav.replaceChildren(...okna.map((o) => el('button', {
    type: 'button', klasa: 'tel-okno' + (o === teraz ? ' aktywne' : ''),
    onclick: () => { stan.oknoTelefonu = o.id; rysuj(); },
  }, el('strong', { tekst: NAZWY[o.rodzaj] }), RODZAJ[o.rodzaj]?.tytul(o) ? el('span', { tekst: RODZAJ[o.rodzaj].tytul(o) }) : null)),
  ...zwiniete.map((z) => el('button', {
    type: 'button', klasa: 'tel-okno zwiniete', title: 'Zwinięte: dotknij, żeby wróciło',
    onclick: () => rozwinOkno(z.okno.id),
  }, el('strong', { tekst: '▸ ' + NAZWY[z.okno.rodzaj] }), RODZAJ[z.okno.rodzaj]?.tytul(z.okno) ? el('span', { tekst: RODZAJ[z.okno.rodzaj].tytul(z.okno) }) : null)));
}

// Guziki zwiniętych okien (R5): mały guzik przy krawędzi sąsiadów, po tej stronie, po której stało okno, jak strzałka
// schowanego panelu w Blenderze. Klik oddaje okno takie, jakie było; × na guziku zamyka je na dobre.
const STRZALKA = { lewa: '▸', prawa: '◂', gora: '▾', dol: '▴' };
function rysujZwiniete(zwiniete, A, prost) {
  const warstwa = $('zwiniete-guziki');
  const gdzie = new Map(prost.map((p) => [p.id, p]));
  const zajete = new Map(); // ta sama krawędź tych samych sąsiadów: kolejne guziki obok siebie
  warstwa.replaceChildren(...zwiniete.map((z) => {
    const m = z.miejsce, o = z.okno;
    const sas = (m?.sasiedzi || []).map((i) => gdzie.get(i)).filter(Boolean);
    let strona = 'gora', x, y;
    if (sas.length) {
      const x0 = Math.min(...sas.map((r) => r.x)), y0 = Math.min(...sas.map((r) => r.y)), x1 = Math.max(...sas.map((r) => r.x + r.w)), y1 = Math.max(...sas.map((r) => r.y + r.h));
      strona = m.podzial === 'obok' ? (m.przed ? 'lewa' : 'prawa') : (m.przed ? 'gora' : 'dol');
      const klucz = `${strona}:${x0}:${y0}:${x1}:${y1}`, n = zajete.get(klucz) || 0;
      zajete.set(klucz, n + 1);
      if (strona === 'lewa' || strona === 'prawa') { x = strona === 'lewa' ? x0 + 2 : x1 - 26; y = (y0 + y1) / 2 - 56 + n * 120; }
      else { x = (x0 + x1) / 2 - 70 + n * 150; y = strona === 'gora' ? y0 + 30 : y1 - 26; }
    } else {
      const n = zajete.get('rog') || 0;
      zajete.set('rog', n + 1);
      x = A.w - 150 - n * 150; y = 30;
    }
    x = Math.max(2, Math.min(x, A.w - 26)); y = Math.max(2, Math.min(y, A.h - 26));
    const tytul = RODZAJ[o.rodzaj]?.tytul(o) || '';
    return el('div', { klasa: `zwiniety ${strona}`, styl: `left:${Math.round(x)}px;top:${Math.round(y)}px`, 'data-id': o.id },
      el('button', { type: 'button', klasa: 'zw-wroc', title: `Przywróć okno: ${NAZWY[o.rodzaj]}${tytul ? ` (${tytul})` : ''}, takie, jakie było`, onclick: () => rozwinOkno(o.id) },
        el('span', { klasa: 'zw-strzalka', tekst: STRZALKA[strona] }), el('span', { klasa: 'zw-nazwa', tekst: tytul ? `${NAZWY[o.rodzaj]} · ${tytul}` : NAZWY[o.rodzaj] })),
      el('button', { type: 'button', klasa: 'zw-zamknij', title: 'Zamknij to okno na dobre (Ctrl+Z wraca)', tekst: '×', onclick: () => zmienUklad(U.zapomnij(uklad(), o.id)) }));
  }));
}

function ciagnijSzczeline(e, s) {
  if (e.button !== 0) return;
  e.preventDefault();
  const przed = uklad();
  const a = $('obszar').getBoundingClientRect();
  document.body.classList.add('ciagnie');
  const ruch = (ev) => {
    const u = U.ustawUdzial(uklad(), s.sciezka, U.udzialZWskaznika(s, ev.clientX - a.left, ev.clientY - a.top));
    stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === u.id ? u : x)) };
    rysuj();
  };
  const koniec = () => {
    removeEventListener('pointermove', ruch); removeEventListener('pointerup', koniec); removeEventListener('pointercancel', koniec);
    document.body.classList.remove('ciagnie');
    const po = uklad();
    stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === po.id ? przed : x)) };
    zmienUklad(po);
  };
  addEventListener('pointermove', ruch); addEventListener('pointerup', koniec); addEventListener('pointercancel', koniec);
}

// Okno: pasek niesie (pływające przesuwa się i przykleja, okno układu zamienia się miejscami z oknem, na które je upuścisz),
// dwuklik na pasku daje cały obszar, uchwyty pływającego zmieniają rozmiar z każdej krawędzi i rogu (R3, R4).
function podepnijOkno(sek, id) {
  sek.addEventListener('pointerdown', (e) => {
    const u = uklad();
    const o = U.znajdzOkno(u, id);
    if (o && o.rodzaj === 'swiat') stan.ostatnieOknoGry = id;
    const plywa = u.plywajace.some((p) => p.okno.id === id);
    if (plywa && u.plywajace[u.plywajace.length - 1].okno.id !== id) zmienUklad(U.naWierzch(u, id), { doHistorii: false });
    const uchwyt = e.target.closest('.uchwyt-okna');
    if (uchwyt && e.button === 0) { e.preventDefault(); return gestOkna(e, id, uchwyt.dataset.k); }
    const pasek = e.target.closest('header.naglowek');
    if (!pasek || e.button !== 0 || e.target.closest('button, select, input, a')) return;
    e.preventDefault();
    gestOkna(e, id, 'ruch');
  }, true);
  sek.addEventListener('dblclick', (e) => {
    if (!e.target.closest('header.naglowek') || e.target.closest('button, select, input, a')) return;
    zmienUklad(U.pelne(uklad(), id));
  });
}

function gestOkna(e, id, tryb) {
  const u0 = uklad();
  const plywa = u0.plywajace.find((p) => p.okno.id === id);
  const a = $('obszar').getBoundingClientRect();
  const E = { lewo: 0, szer: Math.round(a.width), gora: 0, dol: Math.round(a.height) };
  const x0 = e.clientX, y0 = e.clientY;
  let ruszyl = false, cel = null, przyklej = null;
  const start = plywa ? { ...plywa.rect } : null;
  document.body.classList.add('ciagnie');
  const zarys = $('zarys');
  const ruch = (ev) => {
    const dx = ev.clientX - x0, dy = ev.clientY - y0;
    if (!ruszyl && Math.hypot(dx, dy) < 5) return;
    ruszyl = true;
    if (plywa) {
      let g = tryb === 'ruch' ? { ...start, x: start.x + dx, y: start.y + dy } : rozmiarOdKrawedzi(start, tryb, dx, dy, E);
      g = { x: Math.round(Math.min(Math.max(g.x, 60 - g.w), E.szer - 60)), y: Math.round(Math.min(Math.max(g.y, 0), E.dol - 30)), w: Math.round(Math.max(MIN_W, g.w)), h: Math.round(Math.max(MIN_H, g.h)) };
      const u = U.przesunPlywajace(uklad(), id, g);
      stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === u.id ? u : x)) };
      const w = oknaDom.get(id);
      if (w) Object.assign(w.el.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
      if (tryb === 'ruch') {
        przyklej = strefaPrzyklejania(ev.clientX - a.left, ev.clientY - a.top, E, 14);
        pokazZarys(przyklej, a);
      }
      if (scianaEl && w && w.el.contains(scianaEl)) rysujSciane();
      return;
    }
    // okno układu: cel zamiany to okno pod wskaźnikiem
    zarys.hidden = true;
    const pod = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest && x.closest('section.okno')).find((x) => x && x.dataset.id !== id && !x.classList.contains('plywa'));
    cel = pod ? pod.dataset.id : null;
    for (const [oid, w] of oknaDom) w.el.classList.toggle('cel-zamiany', oid === cel);
    oknaDom.get(id)?.el.classList.add('niesione');
  };
  const koniec = () => {
    removeEventListener('pointermove', ruch); removeEventListener('pointerup', koniec); removeEventListener('pointercancel', koniec);
    document.body.classList.remove('ciagnie');
    zarys.hidden = true;
    for (const w of oknaDom.values()) w.el.classList.remove('cel-zamiany', 'niesione');
    if (!ruszyl) return;
    if (plywa) {
      const po = uklad();
      stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === po.id ? u0 : x)) };
      if (przyklej) zmienUklad(U.przesunPlywajace(po, id, przyklej));
      else zmienUklad(po);
      return;
    }
    if (cel) { zmienUklad(U.zamien(uklad(), id, cel)); komunikat('Okna zamienione miejscami. Ctrl+Z wraca.'); }
  };
  addEventListener('pointermove', ruch); addEventListener('pointerup', koniec); addEventListener('pointercancel', koniec);
}
function pokazZarys(g, a) {
  const z = $('zarys');
  if (!g) { z.hidden = true; return; }
  Object.assign(z.style, { left: a.left + g.x + 'px', top: a.top + g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
  z.hidden = false;
}

function odswiezRodzaj(rodzaj) {
  for (const o of U.oknaUkladu(uklad())) {
    if (o.rodzaj !== rodzaj) continue;
    const w = oknaDom.get(o.id);
    if (!w) continue;
    const r = RODZAJ[rodzaj];
    if (r.odswiez) r.odswiez(w.tresc, o);
    const t = w.el.querySelector('.ng-tytul');
    if (t) t.textContent = r.tytul(o);
  }
}

// --- zakładki-układy (R11, R12) -----------------------------------------------------------------------------------------
function rysujZakladki() {
  const pas = $('zakladki');
  pas.replaceChildren(...stan.stol.uklady.map((u) => el('button', {
    type: 'button', klasa: 'zakladka' + (u.id === stan.stol.aktywny ? ' aktywna' : ''), 'data-id': u.id,
    title: 'Klik: ten układ · dwuklik: zmień nazwę · prawy: menu układu',
    onclick: () => { if (u.id !== stan.stol.aktywny) { stan.stol = { ...stan.stol, aktywny: u.id }; stan.wstecz = []; stan.naprzod = []; zapiszStol(); rysuj(); } },
    ondblclick: () => zmienNazwe(u.id),
    oncontextmenu: (e) => { e.preventDefault(); menuZakladki(u.id, e.clientX, e.clientY); },
  }, u.nazwa)), el('button', { type: 'button', klasa: 'zakladka plus', title: 'Nowy układ', tekst: '+', onclick: (e) => menuNowejZakladki(e.clientX, e.clientY) }));
}
function zmienNazwe(id) {
  const btn = $('zakladki').querySelector(`[data-id="${id}"]`);
  const u = stan.stol.uklady.find((x) => x.id === id);
  if (!btn || !u) return;
  const pole = el('input', { klasa: 'zakladka-pole', value: u.nazwa, maxlength: '60' });
  btn.replaceWith(pole);
  pole.focus(); pole.select();
  const zatwierdz = (tak) => {
    const n = pole.value.trim();
    if (tak && n && n !== u.nazwa) { stan.stol = { ...stan.stol, uklady: stan.stol.uklady.map((x) => (x.id === id ? { ...x, nazwa: n.slice(0, 60) } : x)) }; zapiszStol(); }
    rysujZakladki();
  };
  pole.addEventListener('keydown', (e) => { if (e.key === 'Enter') zatwierdz(true); else if (e.key === 'Escape') zatwierdz(false); });
  pole.addEventListener('blur', () => zatwierdz(true));
}
function dodajUklad(u) {
  stan.stol = { ...stan.stol, uklady: [...stan.stol.uklady, u], aktywny: u.id };
  stan.wstecz = []; stan.naprzod = [];
  zapiszStol(); rysuj();
}
function menuZakladki(id, x, y) {
  const u = stan.stol.uklady.find((q) => q.id === id);
  if (!u) return;
  otworzMenu(x, y, `Układ „${u.nazwa}”`, [
    { nazwa: 'Zmień nazwę', skrot: '2× klik', wyk: () => zmienNazwe(id) },
    { nazwa: 'Powiel', opis: 'Kopia pod nową nazwą: psuj ją śmiało', wyk: () => dodajUklad(U.powiel(u)) },
    { nazwa: 'Przywróć ustawienie startowe', opis: u.start ? `Startowy „${U.STARTOWE[u.start]().nazwa}” od agentów; Ctrl+Z wraca` : 'Startowy „Przegląd”', wyk: () => { if (id !== stan.stol.aktywny) { stan.stol = { ...stan.stol, aktywny: id }; } zmienUklad(U.przywrocStartowy(uklad())); komunikat('Układ w ustawieniu startowym. Ctrl+Z wraca.'); } },
    '-',
    { nazwa: 'Usuń układ', wylaczone: stan.stol.uklady.length < 2, wyk: () => {
      const zostaja = stan.stol.uklady.filter((q) => q.id !== id);
      const kosz = u;
      stan.stol = { ...stan.stol, uklady: zostaja, aktywny: stan.stol.aktywny === id ? zostaja[0].id : stan.stol.aktywny };
      stan.wstecz = []; stan.naprzod = [];
      zapiszStol(); rysuj();
      komunikatZPrzywroceniem(`Usunięty układ „${kosz.nazwa}”.`, () => dodajUklad(kosz));
    } },
  ]);
}
function menuNowejZakladki(x, y) {
  otworzMenu(x, y, 'Nowy układ', [
    { nazwa: 'Pusty', opis: 'Jedno okno: wybierasz, co pokazuje, i dzielisz dalej', wyk: () => dodajUklad({ id: U.noweId('u'), nazwa: 'Mój układ', start: null, drzewo: { okno: U.noweOkno('pusty') }, plywajace: [], pelne: null }) },
    { nazwa: 'Kopia tego', wyk: () => dodajUklad(U.powiel(uklad())) },
    '-',
    ...Object.keys(U.STARTOWE).map((k) => ({ nazwa: `Startowy: ${U.STARTOWE[k]().nazwa}`, wyk: () => dodajUklad(U.ukladStartowy(k)) })),
  ]);
}
function komunikatZPrzywroceniem(tekst, przywroc) {
  const t = $('komunikat');
  t.replaceChildren(el('span', { tekst: tekst + ' ' }), el('button', { type: 'button', tekst: 'Przywróć', onclick: () => { t.hidden = true; przywroc(); } }));
  t.hidden = false;
  clearTimeout(komunikatZegar);
  komunikatZegar = setTimeout(() => { t.hidden = true; }, 7000);
}

// --- menu (R17): na karcie Ściany, na pustej Ścianie, na pasku okna, na zakładce -----------------------------------------
let menuEl = null;
function zamknijMenu() { if (!menuEl) return false; menuEl.remove(); menuEl = null; return true; }
function otworzMenu(x, y, naglowekTekst, pozycje) {
  zamknijMenu();
  const m = el('div', { klasa: 'menu', role: 'menu' },
    el('div', { klasa: 'menu-naglowek', tekst: naglowekTekst }),
    ...pozycje.filter(Boolean).map((p) => (p === '-' ? el('div', { klasa: 'menu-kreska' }) : el('button', {
      type: 'button', role: 'menuitem', klasa: 'menu-pozycja', disabled: !!p.wylaczone, title: p.opis || null,
      onclick: (e) => { zamknijMenu(); p.wyk(e); },
    }, el('span', { tekst: p.nazwa }), p.skrot ? el('kbd', { tekst: p.skrot }) : null))));
  m.addEventListener('keydown', (e) => {
    const g = [...m.querySelectorAll('button:not([disabled])')];
    const i = g.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (g.length) g[(i + (e.key === 'ArrowDown' ? 1 : g.length - 1) + g.length) % g.length].focus(); }
  });
  m.addEventListener('contextmenu', (e) => e.preventDefault());
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.round(Math.max(4, Math.min(x, innerWidth - r.width - 4))) + 'px';
  m.style.top = Math.round(Math.max(4, Math.min(y, innerHeight - r.height - 4))) + 'px';
  menuEl = m;
  m.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
}
function menuSciany(e) {
  const k = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.karta');
  const kt = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.karteczka');
  const s = reka.stan();
  const b = scianaEl.getBoundingClientRect(), sx = e.clientX - b.left, sy = e.clientY - b.top;
  if (kt && jestKarteczka(kt.dataset.id)) {
    const id = kt.dataset.id;
    if (!s.zaznaczone.includes(id) && !s.zaznaczone.includes(reka.celKliku(id))) { reka.zaznacz([reka.celKliku(id)]); rysujSciane(); }
    const s2 = reka.stan();
    otworzMenu(e.clientX, e.clientY, `Karteczka: ${pierwszaLinia(stan.karteczki[id].tekst)}`, [
      { nazwa: 'Pisz', wyk: () => kt.querySelector('textarea')?.focus({ preventScroll: true }) },
      { nazwa: 'Usuń karteczkę', skrot: 'Delete', wyk: () => usunKarteczki([id]) },
      '-',
      { nazwa: 'Grupuj zaznaczone', skrot: 'Ctrl+G', opis: 'Karteczka zgrupowana z kartą jeździ razem z nią', wylaczone: s2.zaznaczone.length < 2, wyk: () => { reka.grupuj(); rysujSciane(); } },
      { nazwa: 'Rozgrupuj', skrot: 'Ctrl+Shift+G', wylaczone: !s2.zaznaczone.some((i) => reka.grupy.has(i)), wyk: () => { reka.rozgrupuj(); rysujSciane(); } },
    ]);
    return;
  }
  const ogolne = [
    { nazwa: 'Nowa karteczka tutaj', skrot: '2× klik', wyk: () => nowaKarteczka(sx, sy) },
    '-',
    { nazwa: 'Całość: pokaż wszystkie', wyk: calaSciana },
    { nazwa: 'Zaznacz wszystko', skrot: 'Ctrl+A', wyk: () => { reka.zaznaczWszystko(); rysujSciane(); } },
    { nazwa: '↶ Cofnij na Ścianie', skrot: 'Ctrl+Z', wylaczone: !s.daSieCofnac, wyk: () => { reka.cofnij(); rysujSciane(); } },
    { nazwa: '↷ Ponów na Ścianie', skrot: 'Ctrl+Y', wylaczone: !s.daSiePonowic, wyk: () => { reka.ponow(); rysujSciane(); } },
    { nazwa: 'Przywróć układ startowy Ściany', opis: 'Siatka od najżywszych; Ctrl+Z oddaje Twój', wyk: przywrocStartowaSciane },
  ];
  if (!k) { otworzMenu(e.clientX, e.clientY, 'Ściana', ogolne); return; }
  const p = projekt(k.dataset.id);
  if (!p) return;
  const z = s.zaznaczone, cel = reka.celKliku(p.id);
  if (!z.includes(p.id) && !z.includes(cel)) { reka.zaznacz([cel]); rysujSciane(); }
  const s2 = reka.stan();
  const gid = reka.rzeczy.get(p.id)?.grupa;
  const ile = new Set(s2.zaznaczone.flatMap((i) => (reka.grupy.has(i) ? reka.grupy.get(i).czlonkowie : [i]))).size;
  otworzMenu(e.clientX, e.clientY, p.tytul, [
    p.gra ? { nazwa: '▶ Zagraj', skrot: 'klik ▶', opis: 'W oknie gry', wyk: () => zagraj(p) } : null,
    p.gra ? { nazwa: '▶ Zagraj obok', skrot: 'Shift', wyk: () => zagraj(p, { shiftKey: true }) } : null,
    p.gra ? { nazwa: '↗ Zagraj w nowej karcie', skrot: 'Ctrl', wyk: () => zagraj(p, { ctrlKey: true }) } : null,
    { nazwa: 'Karta na 90%', skrot: '2× klik', wyk: () => otworzKarte90(p.id) },
    '-',
    { nazwa: 'Grupuj zaznaczone', skrot: 'Ctrl+G', wylaczone: ile < 2, wyk: () => { reka.grupuj(); rysujSciane(); } },
    { nazwa: 'Rozgrupuj', skrot: 'Ctrl+Shift+G', wylaczone: !s2.zaznaczone.some((i) => reka.grupy.has(i)), wyk: () => { reka.rozgrupuj(); rysujSciane(); } },
    gid && reka.grupy.has(gid) ? { nazwa: stan.grupy[gid]?.nazwa ? `Zmień nazwę grupy „${stan.grupy[gid].nazwa}”` : 'Nazwij grupę', skrot: '2× klik nazwy', wyk: () => nazwijGrupe(gid) } : null,
    gid && reka.grupy.has(gid) ? { nazwa: 'Kolor grupy…', wyk: () => menuKoloruGrupy(gid, e.clientX, e.clientY) } : null,
    '-',
    ...ogolne,
  ]);
}
function menuKoloruGrupy(gid, x, y) {
  otworzMenu(x, y, stan.grupy[gid]?.nazwa ? `Kolor: ${stan.grupy[gid].nazwa}` : 'Kolor grupy', [
    ...Object.keys(KOLORY_GRUP).map((k) => ({ nazwa: (stan.grupy[gid]?.kolor === k ? '● ' : '○ ') + NAZWY_KOLOROW[k], wyk: () => ustawGrupe(gid, { kolor: k }) })),
    { nazwa: 'bez koloru', wyk: () => ustawGrupe(gid, { kolor: null }) },
  ]);
  for (const [i, b] of [...menuEl.querySelectorAll('.menu-pozycja')].entries()) { const k = Object.keys(KOLORY_GRUP)[i]; if (k) b.style.color = KOLORY_GRUP[k]; }
}
function menuOkna(id, x, y) {
  const u = uklad(), o = U.znajdzOkno(u, id);
  if (!o) return;
  const plywa = u.plywajace.some((p) => p.okno.id === id);
  otworzMenu(x, y, `Okno: ${NAZWY[o.rodzaj]}`, [
    ...U.RODZAJE.filter((r) => r !== o.rodzaj).map((r) => ({ nazwa: `Pokaż: ${NAZWY[r]}`, opis: OPISY[r], wyk: () => zmienRodzaj(id, r) })),
    '-',
    !plywa ? { nazwa: 'Podziel obok', wyk: () => zmienUklad(U.podziel(uklad(), id, 'obok')) } : null,
    !plywa ? { nazwa: 'Podziel pod spodem', wyk: () => zmienUklad(U.podziel(uklad(), id, 'pod')) } : null,
    { nazwa: plywa ? 'Wstaw do układu' : 'Wyjmij na wolne miejsce', wyk: () => (plywa ? zmienUklad(U.wstaw(uklad(), id)) : wyjmijOkno(id)) },
    { nazwa: u.pelne === id ? 'Z powrotem z całego obszaru' : 'Na cały obszar', skrot: 'Ctrl+Spacja', wyk: () => zmienUklad(U.pelne(uklad(), id)) },
    daSieZwinac(o, plywa) ? { nazwa: 'Zwiń do guzika', skrot: '×', opis: 'Mały guzik przy krawędzi oddaje okno takie, jakie było', wyk: () => zwinOkno(id) } : null,
    { nazwa: 'Zamknij na dobre', wyk: () => zmienUklad(U.zamknij(uklad(), id)) },
  ]);
}

// --- pomoc (O7: samowytłumaczalność) ------------------------------------------------------------------------------------
function przelaczPomoc() { $('pomoc').hidden = !$('pomoc').hidden; $('guzik-pomoc').classList.toggle('aktywny', !$('pomoc').hidden); }

// --- klawisze ----------------------------------------------------------------------------------------------------------
let nadSciana = false, podWskaznikiem = null;
addEventListener('pointerover', (e) => {
  nadSciana = !!(scianaEl && scianaEl.contains(e.target));
  podWskaznikiem = e.target.closest?.('section.okno')?.dataset.id || null;
}, true);
addEventListener('keydown', (e) => {
  const pisze = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') || e.target.isContentEditable;
  if (e.key === 'Escape') {
    if (zamknijMenu()) { e.preventDefault(); return; }
    if (!$('pomoc').hidden) { przelaczPomoc(); return; }
    const u = uklad();
    if (u.pelne) { zmienUklad(U.pelne(u, u.pelne)); return; }
    const top = u.plywajace[u.plywajace.length - 1];
    if (top && top.okno.rodzaj === 'karta' && top.okno.przypiete && !nadSciana) { zmienUklad(U.zamknij(u, top.okno.id)); return; }
    return;
  }
  if (pisze) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && scianaEl && !reka.gest && !e.ctrlKey && !e.metaKey) {
    if (usunKarteczki(zaznaczoneKarteczki())) { e.preventDefault(); return; }
  }
  if (e.code === 'Space' && (e.ctrlKey || e.metaKey) && podWskaznikiem) { e.preventDefault(); zmienUklad(U.pelne(uklad(), podWskaznikiem)); return; }
  if ((e.ctrlKey || e.metaKey) && !nadSciana && !reka.gest) {
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { if (cofnijUklad(false)) e.preventDefault(); return; }
    if (k === 'y' || (k === 'z' && e.shiftKey)) { if (cofnijUklad(true)) e.preventDefault(); return; }
  }
  if (e.key === '?' || (e.key === 'F1')) { e.preventDefault(); przelaczPomoc(); }
  if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); toMnieUwiera(); }
});
addEventListener('pointerdown', (e) => { if (menuEl && !menuEl.contains(e.target)) zamknijMenu(); }, true);

// --- karta ze Ściany na inne okno (R16: „przeciąganie między oknami”, z okna do okna) ----------------------------------------
// Ręka niesie jedną kartę poza Ścianę: nad oknem Gry gra ją tam (gdy projekt ma grę), nad Kartą albo pustym oknem przypina
// ją tam. Puszczenie robi swoje, a karta wraca na swoje miejsce na Ścianie (ten sam akt się nie zapisuje). Przy wskaźniku
// idzie mała etykieta, bo poza Ścianą samej karty nie widać.
function oknoPodWskaznikiem(e) {
  for (const x of document.elementsFromPoint(e.clientX, e.clientY)) {
    const sek = x.closest?.('section.okno');
    if (sek && !sek.classList.contains('zwiniete') && !sek.classList.contains('za-pelnym')) return sek;
  }
  return null;
}
function niesionyProjekt() {
  if (!scianaEl || !reka.gest) return null;
  const s = reka.stan();
  if (s.tryb !== 'ruch') return null;
  const n = s.rzeczy.filter((r) => r.niesiona);
  return n.length === 1 ? projekt(n[0].id) : null;
}
function celUpuszczenia(e) {
  const p = niesionyProjekt();
  if (!p) return null;
  const sek = oknoPodWskaznikiem(e);
  if (!sek || sek.contains(scianaEl)) return { p, sek: null };
  const o = U.znajdzOkno(uklad(), sek.dataset.id);
  if (o && o.rodzaj === 'swiat' && p.gra) return { p, sek, o, co: 'graj' };
  if (o && (o.rodzaj === 'karta' || o.rodzaj === 'pusty')) return { p, sek, o, co: 'karta' };
  return { p, sek: null };
}
let podswietlone = null;
function pokazUpuszczenie(c, e) {
  const sek = c?.sek || null;
  if (podswietlone !== sek) { podswietlone?.classList.remove('cel-upuszczenia'); podswietlone = sek; sek?.classList.add('cel-upuszczenia'); }
  const duch = $('duch');
  const pozaSciana = c && scianaEl && !scianaEl.contains(document.elementFromPoint(e.clientX, e.clientY));
  if (!pozaSciana) { duch.hidden = true; return; }
  duch.textContent = c.co === 'graj' ? `▶ ${c.p.tytul}: zagraj tutaj` : c.co === 'karta' ? `${c.p.tytul}: Karta tutaj` : c.p.tytul;
  duch.classList.toggle('trafia', !!c.co);
  duch.style.left = e.clientX + 14 + 'px'; duch.style.top = e.clientY + 12 + 'px';
  duch.hidden = false;
}
addEventListener('pointermove', (e) => { if (reka.gest) pokazUpuszczenie(celUpuszczenia(e), e); else if (podswietlone || !$('duch').hidden) pokazUpuszczenie(null, e); }, true);
addEventListener('pointerup', (e) => {
  if (!reka.gest || !scianaEl || reka.stan().tryb !== 'ruch') { pokazUpuszczenie(null, e); return; }
  const c = celUpuszczenia(e);
  pokazUpuszczenie(null, e);
  const pod = document.elementFromPoint(e.clientX, e.clientY);
  if (pod && scianaEl.contains(pod)) return; // zwykłe puszczenie na Ścianie: robi je ręka
  // poza Ścianą: niesione wraca na swoje miejsce (inaczej wylądowałoby poza widokiem); łącznik ręki dostaje zaraz
  // puszczenie bez gestu
  reka.anulowanie();
  rysujSciane();
  if (!c || !c.co) { komunikat('Poza Ścianą nie ma gdzie tego położyć, więc wróciło na swoje miejsce. Kartę z grą przyjmuje okno Gry, każdą kartę Karta i puste okno.'); return; }
  if (c.co === 'graj') {
    stan.ostatnieOknoGry = c.o.id;
    zmienUklad(U.zmienOkno(uklad(), c.o.id, { adres: c.p.gra, projekt: c.p.id }));
    komunikat(`${c.p.tytul}: gra w tym oknie; karta wróciła na Ścianę.`);
  } else {
    zmienUklad(U.zmienOkno(uklad(), c.o.id, { rodzaj: 'karta', przypiete: c.p.id }));
    komunikat(`${c.p.tytul}: Karta przypięta w tym oknie; karta wróciła na Ścianę.`);
  }
}, true);
addEventListener('pointercancel', (e) => pokazUpuszczenie(null, e), true);
addEventListener('resize', () => rysuj());
TELEFON.addEventListener('change', () => rysuj());
addEventListener('contextmenu', (e) => {
  if (menuEl && menuEl.contains(e.target)) return;
  if (scianaEl && scianaEl.contains(e.target)) { e.preventDefault(); menuSciany(e); return; }
  const n = e.target.closest?.('header.naglowek');
  if (n) { e.preventDefault(); menuOkna(n.dataset.id, e.clientX, e.clientY); }
});

// --- start ----------------------------------------------------------------------------------------------------------
function pelnyEkran() {
  if (document.fullscreenElement) { document.exitFullscreen?.().catch(() => {}); return; }
  const p = document.documentElement.requestFullscreen?.();
  if (p) p.catch(() => komunikat('Przeglądarka nie dała pełnego ekranu; F11 robi to samo.'));
}
function menuZnaku(x, y) {
  otworzMenu(x, y, 'Jaskinia', [
    { nazwa: document.fullscreenElement ? 'Wyjdź z pełnego ekranu' : 'Pełny ekran', skrot: 'F11', wyk: pelnyEkran },
    { nazwa: 'Odśwież dane z Miejsca', wyk: () => wczytajDane({ calosc: true }) },
    { nazwa: 'Jak to działa', skrot: '?', wyk: przelaczPomoc },
    '-',
    { nazwa: 'Przywróć wszystkie układy startowe', opis: 'Twoje układy zostają; startowe wracają jako nowe zakładki', wyk: () => { for (const u of U.ukladyStartowe()) stan.stol.uklady.push(u); stan.stol = { ...stan.stol }; zapiszStol(); rysuj(); } },
  ]);
}
$('znak').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuZnaku(r.left, r.bottom + 2); });
$('guzik-pelny').addEventListener('click', pelnyEkran);
$('guzik-pomoc').addEventListener('click', przelaczPomoc);
$('guzik-uwaga').addEventListener('click', () => toMnieUwiera());
$('stan-danych').addEventListener('click', () => wczytajDane());
$('wejdz-pracownia')?.addEventListener('click', async (e) => {
  const b = e.currentTarget;
  if (!window.Drzwi?.umieDotkniecie?.()) return komunikat('Ta przeglądarka nie udostępnia wejścia dotknięciem.');
  b.disabled = true;
  try {
    await window.Drzwi.wejdzDotknieciem();
    location.reload();
  } catch (blad) {
    komunikat('Nie udało się wejść: ' + String(blad?.message || blad));
  } finally { if (b.isConnected) b.disabled = false; }
});
document.addEventListener('fullscreenchange', () => $('guzik-pelny').classList.toggle('aktywny', !!document.fullscreenElement));
addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - stan.wczytano > 120000) wczytajDane(); });
setInterval(() => { if (document.visibilityState === 'visible') wczytajDane(); }, 5 * 60000);
setInterval(opiszDane, 30000);
addEventListener('pagehide', zapiszSciane);

function przywrocStolZMiejsca(nowy, { wymagajTrwalegoZapisu = false } = {}) {
  const przywracany = U.naprawStol(nowy);
  let trwaleZapisano = false;
  try {
    const tresc = JSON.stringify(przywracany);
    localStorage.setItem(KLUCZ_STOLU, tresc);
    trwaleZapisano = localStorage.getItem(KLUCZ_STOLU) === tresc;
  } catch { /* bez trwałego zapisu zachowujemy dotychczasowy stół i dziennik odzyskiwania */ }
  if (wymagajTrwalegoZapisu && !trwaleZapisano) return false;
  stan.stol = przywracany;
  stan.wstecz = [];
  stan.naprzod = [];
  rysuj();
  return true;
}
async function polaczPamiecPracowni() {
  try {
    pamiecPracowni = await podlaczPamiecPracowni({
      stol: stan.stol,
      stolPrzedStartem: STOL_PRZED_STARTEM || stan.stol,
      getStolLokalny: () => stan.stol,
      getLicznikZmianLokalnych: () => licznikZmianStolu,
      licznikZmianPrzyWejsciu: LICZNIK_ZMIAN_STOLU_PRZY_WEJSCIU,
      czyLokalnyZapisIstnial: STOL_MIAL_LOKALNY_ZAPIS_PRZED_STARTEM,
      przywroc: przywrocStolZMiejsca,
      adresProjektu: (id) => projekt(id)?.gra || null,
      onStatus: stanPamieciPracowni,
    });
  } catch (e) {
    stanPamieciPracowni({ tryb: 'problem', powod: 'inicjalizacja', opis: 'Nie udało się podłączyć prywatnej pamięci: ' + String(e?.message || e) });
  }
}

rysuj();
void (async () => {
  await wczytajDane();
  await polaczPamiecPracowni();
})();
