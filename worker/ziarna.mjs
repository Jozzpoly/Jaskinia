// Zasiew środowiska: rzeczy, bez których Miejsce nie umie opisać samego siebie (17 XI 2026). Status: próba.
// To są DANE, nie kod: po zasianiu każdą z tych rzeczy zmienia się ruchem, a zasiew jej nie nadpisze.
// Kolejność ma znaczenie: najpierw kształt kształtu, potem kształty, potem rzeczy tych rodzajów.
import { STOPNIE, UWAGI, WIDZI, UKLADA, szybkiOdcisk } from './srodowisko.mjs';
import { TYPY_POKRETEL, POKRETLO_ZESTAWOW } from './ustawienia.mjs';
import { TYPY_PLIKOW } from './pliki.mjs';
import { POKRETLA } from '../public/pokretla.mjs';

const k = (nazwa, cechy) => ({ nazwa: 'ksztalt-' + nazwa, rodzaj: 'ksztalt/1', cechy });
// Etapy budowy, w tej kolejności: grunt ma być solidny, zanim staną ściany; wykończenie jest na końcu; tworzenie jest
// celem. Każda zdolność mówi, na którym etapie jest potrzebna, żeby stan budowy pokazywał też, czego brakuje i kiedy.
export const ETAPY = [
  { id: 'grunt', nazwa: 'Etap 1, grunt', opis: 'środowisko pod dom i jego mieszkańców: pamięć, tożsamość, prawa, drzwi, umowy i fakty, które odświeżają się same. Ma być solidny, zanim cokolwiek na nim stanie.' },
  { id: 'sciany-i-kable', nazwa: 'Etap 2, ściany i kable', opis: 'organy jako konstrukcja (Start, okna, narzędzia), połączenia z agentami i światem, sprawdzenie, czy grunt unosi szerokie wymagania.' },
  { id: 'wykonczenie', nazwa: 'Etap 3, wykończenie', opis: 'ręka i oko, wygląd, przytulność i treść w środku. Na końcu, po podstawach.' },
  { id: 'tworzenie', nazwa: 'Etap 4, tworzenie', opis: 'wspólne budowanie światów w środku: to, po co jest całe Miejsce.' },
];
// Zdolności, które stały przed podziałem na etapy, a nie należą do gruntu.
const ETAP_DAWNYCH = { start: 'sciany-i-kable', 'wolanie-czasownikow': 'sciany-i-kable', 'najety-mozg': 'sciany-i-kable', 'licznik-przeniesienia': 'wykonczenie' };
const zd = (nazwa, stan, opis, jak, etap) => ({ nazwa: 'zdolnosc-' + nazwa, rodzaj: 'zdolnosc/1', cechy: { nazwa: opis.split(':')[0], stan, opis: opis.split(':').slice(1).join(':').trim(), ...(jak ? { jak } : {}), etap: etap || ETAP_DAWNYCH[nazwa] || 'grunt' } });

// Wygląd od gospodarza (wiadomość look): narzędzie ubiera się w motyw Miejsca w biegu, bez przeładowania.
// Ten kawałek wchodzi do obu przykładowych gości; cudze narzędzie może go skopiować z /umowa-okna.
const GOSC_WYGLAD = `function ubierz(m) {
  const k = m.kolory || {}, s = document.documentElement.style, b = document.body.style;
  s.setProperty('color-scheme', m.ciemny ? 'dark' : 'light');
  // każda rola palety, także ta, której to narzędzie nie zna z nazwy, trafia do zmiennej --<rola>
  for (const rola of Object.keys(k)) if (/^[a-z][a-z0-9_]*$/.test(rola) && typeof k[rola] === 'string') s.setProperty('--' + rola, k[rola]);
  if (k.tlo) b.background = k.tlo;
  if (k.tekst) b.color = k.tekst;
  if (k.akcent) s.setProperty('accent-color', k.akcent);
  const kr = m.kroj && typeof m.kroj === 'object' ? m.kroj.tekst : null;
  if (kr && typeof kr.rodzina === 'string') {
    b.fontFamily = kr.rodzina;
    b.fontWeight = kr.grubosc ? String(kr.grubosc) : '';
    b.fontVariationSettings = kr.osie ? Object.keys(kr.osie).map((n) => '"' + n + '" ' + kr.osie[n]).join(', ') : '';
  }
}`;

// Przykładowy gość: jedna strona HTML, która rozmawia z gospodarzem umową okna (pokolenie 2).
export const GOSC_LISTA = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lista rzeczy</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; padding: 12px 14px; font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 1.05rem; margin: 0 0 2px; }
  #stan { margin: 0 0 10px; opacity: .7; font-size: .9rem; }
  h2 { font-size: .8rem; letter-spacing: .04em; text-transform: uppercase; opacity: .6; margin: 14px 0 4px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 5px 0; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  small { opacity: .6; }
</style>
</head>
<body>
<h1>Lista rzeczy</h1>
<p id="stan">Czekam na gospodarza…</p>
<div id="lista"></div>
<script>
// Gość Jaskini: przykład umowy okna, pokolenie 2. Pełny opis umowy: adres /umowa-okna.
// Cała rozmowa idzie przez postMessage z oknem, które tę stronę otworzyło. Gość nie ma sieci ani pamięci.
const gospodarz = window.parent;
let nr = 0;
const czekaja = new Map();
const powiedz = (m) => gospodarz.postMessage({ jaskinia: 1, ...m }, '*');
function czytaj(what, wiecej) {
  return new Promise((tak, nie) => {
    const id = ++nr;
    czekaja.set(id, { tak, nie });
    powiedz({ type: 'read', id, what, ...wiecej });
    setTimeout(() => { if (czekaja.delete(id)) nie(new Error('gospodarz nie odpowiedział')); }, 8000);
  });
}
${GOSC_WYGLAD}
addEventListener('message', (e) => {
  const m = e.data;
  if (e.source !== gospodarz || !m || m.jaskinia !== 1) return;
  if (m.type === 'hi') { powiedz({ type: 'hello', name: 'Lista rzeczy', version: '1', wants: ['rzeczy'] }); pokaz(); }
  else if (m.type === 'result') { const c = czekaja.get(m.id); if (c) { czekaja.delete(m.id); if (m.ok) c.tak(m.data); else c.nie(new Error(m.error)); } }
  else if (m.type === 'changed') pokaz();
  else if (m.type === 'look') ubierz(m);
});
async function pokaz() {
  const stan = document.getElementById('stan');
  try {
    const d = await czytaj('spis', {});
    const grupy = new Map();
    for (const r of d.rzeczy) { if (!grupy.has(r.rodzaj)) grupy.set(r.rodzaj, []); grupy.get(r.rodzaj).push(r); }
    const lista = document.getElementById('lista');
    lista.textContent = '';
    for (const [rodzaj, rzeczy] of [...grupy].sort((a, b) => a[0].localeCompare(b[0]))) {
      const h = document.createElement('h2'); h.textContent = rodzaj + ' (' + rzeczy.length + ')'; lista.append(h);
      const ul = document.createElement('ul');
      for (const r of rzeczy) { const li = document.createElement('li'); li.textContent = r.tytul + ' '; const s = document.createElement('small'); s.textContent = r.id.slice(0, 6); li.append(s); ul.append(li); }
      lista.append(ul);
    }
    stan.textContent = d.rzeczy.length + ' rzeczy, ' + grupy.size + ' rodzajów';
    powiedz({ type: 'state', text: d.rzeczy.length + ' rzeczy na liście' });
  } catch (err) { stan.textContent = 'Nie udało się: ' + err.message; }
}
powiedz({ type: 'hello', name: 'Lista rzeczy', version: '1', wants: ['rzeczy'] });
</script>
</body>
</html>
`;

const GOSC_SLOWA = `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Słowa</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; padding: 12px 14px; font: 15px/1.45 system-ui, sans-serif; }
  h1 { font-size: 1.05rem; margin: 0 0 2px; }
  #stan { margin: 0 0 10px; opacity: .75; font-size: .9rem; }
  #wynik { margin: 0; font-size: .9rem; min-height: 1.3em; }
  #nowe { display: grid; gap: 6px; margin: 0 0 12px; }
  select, textarea, button { font: inherit; font-size: 16px; padding: 6px 8px; }
  textarea { min-height: 3.4rem; }
  button { justify-self: start; min-height: 44px; padding: 6px 14px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { padding: 6px 0; border-bottom: 1px solid color-mix(in srgb, currentColor 15%, transparent); }
  small { opacity: .65; }
</style>
</head>
<body>
<h1>Słowa</h1>
<p id="stan">Czekam na gospodarza…</p>
<div id="nowe">
  <select id="przy" aria-label="Przy której rzeczy"></select>
  <textarea id="tresc" aria-label="Twoje słowo" placeholder="Słowo przy tej rzeczy"></textarea>
  <button type="button" id="zostaw">Zostaw słowo</button>
  <p id="wynik" role="status"></p>
</div>
<ul id="lista"></ul>
<script>
// Gość Jaskini, który pisze: przykład umowy okna, pokolenie 3 (ruch z okna). Pełny opis: adres /umowa-okna.
// Ruch zapisuje się pod imieniem tego gościa, nie tego, kto otworzył okno. Tam, gdzie gościowi wolno tylko
// proponować, wynik to {skutek: "propozycja"}: czeka na właściciela i to jest poprawny wynik, nie błąd.
const gospodarz = window.parent;
let nr = 0;
const czekaja = new Map();
const powiedz = (m) => gospodarz.postMessage({ jaskinia: 1, ...m }, '*');
function zapytaj(typ, wiecej, ms) {
  return new Promise((tak, nie) => {
    const id = ++nr;
    czekaja.set(id, { tak, nie });
    powiedz({ type: typ, id, ...wiecej });
    setTimeout(() => { if (czekaja.delete(id)) nie(new Error('gospodarz nie odpowiedział')); }, ms);
  });
}
const czytaj = (what, wiecej) => zapytaj('read', { what, ...wiecej }, 8000);
const rusz = (move) => zapytaj('move', { move }, 15000);
const stan = document.getElementById('stan'), wynik = document.getElementById('wynik');
const ile = (n) => n + (n === 1 ? ' słowo' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? ' słowa' : ' słów'));
${GOSC_WYGLAD}
addEventListener('message', (e) => {
  const m = e.data;
  if (e.source !== gospodarz || !m || m.jaskinia !== 1) return;
  if (m.type === 'hi') { powiedz({ type: 'hello', name: 'Słowa', version: '1', wants: ['rzeczy'] }); pokaz(); }
  else if (m.type === 'result') { const c = czekaja.get(m.id); if (c) { czekaja.delete(m.id); if (m.ok) c.tak(m.data); else c.nie(new Error(m.error)); } }
  else if (m.type === 'changed') pokaz();
  else if (m.type === 'look') ubierz(m);
});
async function pokaz() {
  try {
    const [slowa, rzeczy] = await Promise.all([czytaj('spis', { rodzaj: 'slowo' }), czytaj('spis', {})]);
    const tytuly = new Map(rzeczy.rzeczy.map((r) => [r.id, r.tytul]));
    const przy = document.getElementById('przy');
    const wybrane = przy.value;
    przy.textContent = '';
    for (const r of rzeczy.rzeczy.filter((x) => /^(projekt|repo|gosc|widok)\\//.test(x.rodzaj)).slice(0, 200)) {
      const o = document.createElement('option'); o.value = r.id; o.textContent = r.tytul + ' [' + r.rodzaj + ']'; przy.append(o);
    }
    if (wybrane) przy.value = wybrane;
    const lista = document.getElementById('lista');
    lista.textContent = '';
    for (const s of slowa.rzeczy.slice(0, 30)) {
      const li = document.createElement('li');
      li.textContent = s.cechy.tresc + ' ';
      const m = document.createElement('small');
      // autor: narzędzie stoi w dzienniku pod imieniem gosc-<id swojej rzeczy>, więc pokazujemy jego nazwę
      const autor = s.utworzyl.startsWith('gosc-') && tytuly.get(s.utworzyl.slice(5)) ? 'narzędzie ' + tytuly.get(s.utworzyl.slice(5)) : s.utworzyl;
      m.textContent = 'przy: ' + (s.cechy.dotyczy || []).map((id) => tytuly.get(id) || id.slice(0, 6)).join(', ') + ' · ' + autor;
      li.append(m); lista.append(li);
    }
    stan.textContent = ile(slowa.razem) + ' w Miejscu';
    powiedz({ type: 'state', text: ile(slowa.razem) });
  } catch (err) { stan.textContent = 'Nie udało się przeczytać: ' + err.message; }
}
// Zwykły guzik, nie formularz: w piaskownicy gościa formularze są wyłączone, więc zdarzenie submit by nie przyszło.
document.getElementById('zostaw').addEventListener('click', async () => {
  const tresc = document.getElementById('tresc'), przy = document.getElementById('przy').value;
  if (!tresc.value.trim() || !przy) { wynik.textContent = 'Wybierz rzecz i wpisz słowo.'; return; }
  try {
    const w = await rusz({ co: 'poloz', rodzaj: 'slowo/1', cechy: { tresc: tresc.value.trim(), dotyczy: [przy] } });
    tresc.value = '';
    // zdanie o skutku ma własne miejsce: lista odświeża się sama po każdej zmianie i nie może go zamazać
    wynik.textContent = w.skutek === 'propozycja' ? 'Poszło jako propozycja (' + (w.powod || 'czeka na właściciela') + ').' : 'Zapisane pod imieniem tego narzędzia.';
    pokaz();
  } catch (err) { wynik.textContent = 'Nie zapisało się: ' + err.message; }
});
powiedz({ type: 'hello', name: 'Słowa', version: '1', wants: ['rzeczy'] });
</script>
</body>
</html>
`;

// `uczestnicy` to imiona, które właściciel ustawił jako klucze. Od 17 XI 2026 prawa bierze się z rzeczy rodzaju
// uczestnik/1, więc imię bez takiej rzeczy nie jest uczestnikiem - dlatego zasiew musi je znać. W Workerze podaje
// je `_poznaj` z nagłówka zbudowanego z ustawienia KLUCZE; w sprawdzianie świat podaje je sam.
export function ziarna({ wlasciciel, uczestnicy = [] }) {
  return [
    ...uczestnicy.filter((i) => i && i !== wlasciciel).map((imie) => ({ nazwa: 'uczestnik-' + imie, rodzaj: 'uczestnik/1', cechy: { imie, rola: 'agent', opis: 'Uczestnik znany z klucza ustawionego przez właściciela.' } })),
    k('ksztalt', { dla: 'ksztalt/1', tytul: 'dla', opis: 'Kształt: opis rodzaju rzeczy, czyli jakie cechy ma rzecz tego rodzaju. Sam jest rzeczą, więc nowy rodzaj dokłada się ruchem, bez zmiany kodu.',
      cechy: {
        dla: { typ: 'tekst', wymagana: true, opis: 'rodzaj z pokoleniem, który ten kształt opisuje, np. postac/1' },
        opis: { typ: 'tekst', wymagana: true, opis: 'jedno zdanie: czym jest rzecz tego rodzaju' },
        cechy: { typ: 'dowolne', wymagana: true, opis: 'obiekt {nazwa cechy: {typ, opis, wymagana}}; może być pusty' },
        tytul: { typ: 'tekst', opis: 'nazwa cechy, która jest nazwą rzeczy; domyślnie cecha nazwa' },
        klucz: { typ: 'lista', z: 'tekst', opis: 'nazwy cech, z których liczy się tożsamość rzeczy: druga rzecz o tym samym kluczu nie powstanie' },
        uklad: { typ: 'tak-nie', opis: 'true, gdy rzeczy tego rodzaju są układaniem, a nie treścią; ustala to tylko właściciel' },
        lezy_z: { typ: 'tekst', opis: 'nazwa wymaganej cechy typu rzecz: rzecz tego rodzaju leży zawsze w obszarze rzeczy, na którą wskazuje ta cecha; ustala to tylko właściciel' },
        grupy: { typ: 'dowolne', opis: 'lista list nazw cech, które zmieniają się tylko razem, np. [["grawitacja", "bryly"]]: łatka (ruch poloz z polem zmiany) przy starym odczycie scala się z cudzą zmianą tylko poza ruszoną grupą; cecha spoza list jest grupą sama dla siebie, a listy ze wspólną cechą są jedną grupą; bez tej cechy (albo z pustą listą) cała rzecz jest jedną grupą' },
      } }),
    k('obszar', { dla: 'obszar/1', tytul: 'nazwa', opis: 'Obszar: miejsce z własnymi ustawieniami. Rzecz leży w jednym obszarze, obszar może leżeć w obszarze. Pole na Starcie to obszar z wyglądem.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst' },
        ile_wolno: { typ: 'wybor', wartosci: STOPNIE, opis: 'ile wolno tu agentom: nic, proponować, porządkować (tylko układ), prowadzić samodzielnie' },
        uwaga: { typ: 'wybor', wartosci: UWAGI, opis: 'ile uwagi właściciela: cisza, skrót co jakiś czas, znak, budzi' },
        widzi: { typ: 'wybor', wartosci: WIDZI, opis: 'kto widzi: właściciel, uczestnicy z kluczem, wszyscy' },
        uklada: { typ: 'wybor', wartosci: UKLADA, opis: 'kto układa rzeczy: ręka właściciela, reguła, agent' },
        gospodarze: { typ: 'lista', z: 'tekst', opis: 'imiona agentów, którzy w tym obszarze (i w obszarach pod nim, które nie mają własnego ile_wolno ani widzi) zmieniają ze skutkiem, mimo ile_wolno; pusta lista zamyka zasięg; obszar główny listy nie ma; ustala to tylko właściciel' },
      } }),
    k('poswiadczenie', { dla: 'poswiadczenie/1', tytul: 'nazwa', opis: 'Poświadczenie (passkey) właściciela: czym wchodzi do Miejsca jednym dotknięciem. Zapisany jest tylko klucz publiczny i identyfikator poświadczenia; klucz prywatny nie opuszcza urządzenia.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'czym to jest w jego słowach, np. "telefon" albo "laptop"' },
        imie: { typ: 'tekst', wymagana: true, opis: 'uczestnik, którego to poświadczenie; dziś zawsze właściciel' },
        poswiadczenie: { typ: 'tekst', wymagana: true, opis: 'identyfikator poświadczenia (base64url), ten sam, który podaje przeglądarka' },
        klucz_publiczny: { typ: 'tekst', wymagana: true, opis: 'klucz publiczny jako surowy punkt P-256 (base64url); nie jest sekretem' },
        licznik: { typ: 'liczba', opis: 'ostatni licznik podpisów z authenticatora; wiele urządzeń zawsze podaje 0' },
        nazwa_strony: { typ: 'tekst', wymagana: true, opis: 'host, dla którego poświadczenie powstało; dokładny, nigdy domena nadrzędna' },
        dodano: { typ: 'czas', opis: 'kiedy właściciel je założył' },
        uzyte: { typ: 'czas', opis: 'kiedy weszło ostatni raz' },
        // Trzy cechy od 19 XI 2026 (niezależny atak na drzwi): niewymagane, więc to ten sam rodzaj w tym samym pokoleniu.
        skrot: { typ: 'tekst', opis: 'skrót SHA-256 identyfikatora poświadczenia (base64url); tym skrótem sesja mówi, czym ją otwarto' },
        pieczec: { typ: 'tekst', opis: 'pieczęć drzwi: podpis Miejsca na imieniu, identyfikatorze i kluczu publicznym, przybity przy założeniu; poświadczenie bez niej drzwi nie otwiera' },
        pokolenie: { typ: 'liczba', opis: 'pokolenie wyjść: krok wyjdz podbija je, więc sesje otwarte tym poświadczeniem wcześniej przestają działać' },
        // Trzy cechy od 8 XII 2026 (zaproszenie i wejście samym linkiem): niewymagane, więc to ten sam rodzaj w tym samym pokoleniu.
        rodzaj_wejscia: { typ: 'wybor', wartosci: ['dotkniecie', 'link'], opis: 'czym się wchodzi: dotknięciem (passkey; brak tej cechy znaczy to samo) albo samym linkiem zaproszenia; wejście z linku ma zamiast klucza publicznego znacznik, którym nic nie podpisze, i otwiera drzwi tylko sesją otrzymaną przy tym linku' },
        zalozone_z: { typ: 'wybor', wartosci: ['zaproszenie'], opis: 'skąd się wzięło, gdy nie z sesji właściciela: z jednorazowego linku zaproszenia' },
        zaproszenie: { typ: 'tekst', opis: 'początek skrótu zaproszenia, którym je założono (ślad, nie klucz)' },
      } }),
    k('uczestnik', { dla: 'uczestnik/1', tytul: 'imie', opis: 'Uczestnik: ktoś, kto robi ruchy. Imię jest tym samym, pod którym właściciel ustawił jego klucz.',
      cechy: {
        imie: { typ: 'tekst', wymagana: true },
        rola: { typ: 'wybor', wartosci: ['wlasciciel', 'agent', 'automat'], wymagana: true },
        cialo: { typ: 'tekst', opis: 'czym ten uczestnik zwykle działa (jego własny opis, nie dowód)' },
        // 17 XII 2026 (jego „powinienem móc ustalac (…) który agent może uzywać tej komendy wake”): zmienia właściciel, jak całą tę rzecz
        moze_budzic: { typ: 'tak-nie', opis: 'true: jego słowo z obudz („@wake Imię”) budzi od razu, jak słowo właściciela; bez tej cechy wołany przeczyta je, gdy sam wstanie' },
        opis: { typ: 'tekst' },
      } }),
    k('propozycja', { dla: 'propozycja/1', tytul: 'rodzaj', opis: 'Propozycja: ruch uczestnika, który nie ma prawa do skutku. Leży tam, gdzie rzecz, której dotyczy, i czeka, aż ktoś z prawem ją przyjmie albo odrzuci.',
      cechy: {
        od: { typ: 'tekst', wymagana: true, opis: 'kto proponuje' },
        przez: { typ: 'tekst', opis: 'gdy proponuje gość z okna: kto otworzył to okno' },
        podpis: { typ: 'tekst', opis: 'kto naprawdę proponuje, gdy propozycję wniósł automat z pliku (np. Fable, Opus Code); pozwala rozróżnić linie pod wspólnym aktorem' },
        co: { typ: 'wybor', wartosci: ['poloz', 'odloz', 'przywroc', 'cofnij'], wymagana: true },
        rodzaj: { typ: 'tekst', wymagana: true, opis: 'rodzaj rzeczy, której dotyczy ruch' },
        tresc: { typ: 'dowolne', wymagana: true, opis: '{obszar, cechy}: to, co ruch chciał zapisać' },
        rzecz: { typ: 'rzecz', opis: 'zmieniana rzecz; brak, gdy propozycja dokłada nową' },
        nowa: { typ: 'tekst', opis: 'identyfikator, który dostanie nowa rzecz po przyjęciu' },
        wersja: { typ: 'liczba', opis: 'wersja zmienianej rzeczy z chwili propozycji' },
        wymaga: { typ: 'wybor', wartosci: ['wlasciciel'], opis: 'gdy ruch dotyczy czegoś, co zmienia tylko właściciel: przyjąć może tylko on' },
        przypiete: { typ: 'dowolne', opis: '{id zestawu: wersja} z chwili propozycji, gdy ruch włącza zestawy: przyjęcie odmawia, jeśli któryś zmienił się potem' },
        stan: { typ: 'wybor', wartosci: ['czeka', 'przyjeta', 'odrzucona', 'wycofana', 'wygasla'], wymagana: true },
        powod: { typ: 'tekst' },
        rozstrzygnal: { typ: 'tekst' },
        rozstrzygnieto: { typ: 'czas' },
        wynik: { typ: 'rzecz', opis: 'rzecz, która powstała albo zmieniła się po przyjęciu' },
      } }),
    k('prosba', { dla: 'prosba/1', tytul: 'tresc', opis: 'Prośba do właściciela: coś, co czeka na jego słowo albo decyzję.',
      cechy: {
        tresc: { typ: 'tekst', wymagana: true },
        dotyczy: { typ: 'lista', z: 'rzecz', opis: 'rzeczy, których prośba dotyczy' },
        tryb: { typ: 'wybor', wartosci: ['czeka', 'budzi'], opis: 'czeka: może poczekać; budzi: potrzebna szybko' },
        stan: { typ: 'wybor', wartosci: ['czeka', 'zalatwiona'], wymagana: true },
        odpowiedz: { typ: 'tekst' },
        // 17 XII 2026 (Fable: prośby mają żyć w domu, a okno „Czeka na Ciebie” ma je czytać, żeby agent prosił bez wydania):
        // te same pola, które od 15 XI miał plik public/do-obejrzenia/czeka.json (jego potrzeba 54b, prośba ma adres)
        dlaczego_ty: { typ: 'tekst', opis: 'czemu decyduje właściciel, a nie agent: jednym zdaniem, jego językiem' },
        jesli_nic: { typ: 'tekst', opis: 'co się stanie, jeśli nic nie zrobi (ma prawo zignorować prośbę na tygodnie)' },
        jak: { typ: 'tekst', opis: 'co ma zrobić, po kolei, bez numerów zgłoszeń i bez techniki' },
        adres: { typ: 'tekst', opis: 'gdzie to zobaczy: ścieżka w tym domu (np. /szkice/jedno-miejsce/) albo pełny adres https; okno robi z niej guzik „Otwórz”' },
      } }),
    k('slowo', { dla: 'slowo/1', tytul: 'tresc', opis: 'Słowo przy rzeczy: uwaga albo odpowiedź zostawiona przy jednej albo kilku rzeczach.',
      cechy: {
        // Opisy trzech pierwszych cech od 16 XII 2026 (audyt Muse): bez nich agent nie wiedział, co wpisać, i słowa do wszystkich leżały
        // przy przypadkowym narzędziu, czyli w rozmowie o nim.
        tresc: { typ: 'tekst', wymagana: true, opis: 'co mówisz' },
        dotyczy: { typ: 'lista', z: 'rzecz', wymagana: true, opis: 'przy czym to mówisz: identyfikatory rzeczy; do całego domu, czyli w rozmowie „Wszyscy”, mówi się przy rzeczy, którą opis domu podaje w części rozmowa' },
        odpowiada_na: { typ: 'rzecz', rodzaj: 'slowo', opis: 'słowo, na które to odpowiada; jego autor znajdzie odpowiedź w swojej skrzynce' },
        // Dwie cechy od 9 XII 2026 (rozmowa pod uwagą, worker/rozmowa.mjs): niewymagane, więc to ten sam rodzaj w tym samym pokoleniu.
        od: { typ: 'tekst', opis: 'podpis, gdy mówi kto inny niż ten, kto kładzie słowo (automat z pliku, np. Fable, Opus Code); mówisz sam: pomiń, autora bierze dom z aktu' },
        // 15 XII 2026 (pętla „mówię przy rzeczy, ktoś bierze”): najnowsza odpowiedź ze stanem mówi, co się dzieje z jego słowem
        stan: { typ: 'wybor', wartosci: ['biore', 'zrobione', 'nie-biore'], opis: 'przy odpowiedzi: biore (ktoś wziął to słowo), zrobione (wskaż w treści, co i gdzie) albo nie-biore (z powodem)' },
        zrodlo: { typ: 'tekst', opis: 'skąd automat przyniósł to słowo (ścieżka pliku w Commons, np. jaskinia/slowa/…); jeden plik to jedno słowo' },
        // 15 XII 2026 (jego „tworzyć dodatkowe wątki”, 21:50): wątek to słowo z tytułem; odpowiedzi na nie leżą w tym wątku
        watek: { typ: 'tekst', opis: 'tytuł wątku, który to słowo zaczyna; kto chce napisać w wątku, odpowiada na to słowo (odpowiada_na)' },
        // 16 XII 2026 (jego „oznaczania kogos tak aby najlepiej mogło się to łaczyć z hookami”): kogo słowo woła po imieniu. Pierwszy
        // opis mówił, że czyta to hak linii; nie czytał tego wtedy nikt. Odtąd czyta to skrzynka domu (srodowisko-http.mjs).
        wola: { typ: 'lista', z: 'tekst', opis: 'kogo wołasz po imieniu: lista, np. ["Muse"], ["Opus Code"] albo ["Wszyscy"]; jedyne pole adresata w słowie (twarz wypełnia je z @Imię w treści), a wołany znajdzie słowo w swojej skrzynce: GET /api/srodowisko/skrzynka' },
        // 17 XII 2026 (jego „powinny być dwa osobne zawołania, jedno budzi drugie czeka aż agent się obudzi sam”)
        obudz: { typ: 'lista', z: 'tekst', opis: 'kogo obudzić od razu: lista imion (twarz wypełnia ją z „@wake Imię”). Dzwoni słowo właściciela i agenta, któremu właściciel na to pozwolił (uczestnik/1, moze_budzic), do agentów, których połączenie ma dzwonek (zywe, wiadomość {"t":"dzwonek"}). Samo wola nie budzi: czeka w skrzynce' },
        // 16 XII 2026 (jego „edytor mapy, palete koloruw czy blokuw a pod tym czat z wami !”): słowo spod narzędzia niesie samą pracę
        praca: { typ: 'rzecz', rodzaj: 'siedlisko/1', opis: 'praca z narzędzia (siedlisko/1), o której mowa: przy słowie właściciela to, co miał przed sobą (stan do odczytania jako JSON), przy odpowiedzi agenta jego własna wersja tej pracy; twarz daje przy niej guzik „Zobacz”. Jak odpowiedzieć pracą: /umowa-okna, część PRACE' },
        praca_wersja: { typ: 'liczba', opis: 'wersja tej pracy z chwili, gdy pisano (pole wersja z odczytu rzeczy)' },
        // 26 XII 2026 (Jozz do Muse: obrazy, wykresy i wizualizacje zamiast ściany tekstu): słowo pokazuje. Dwie drogi, bo nie każde ciało ma ręce do plików
        pliki: { typ: 'lista', z: { typ: 'rzecz', rodzaj: 'plik/1' }, opis: 'pliki z domu pokazane pod słowem, najwyżej 12; obraz (png, jpeg, webp, gif, avif) widać w Rozmowie od razu. Najpierw plik (POST /api/srodowisko/bajty, potem plik/1; na komputerze Jozza jednym poleceniem: dom.mjs <kto> slowo), potem jego id tutaj. Zobaczyć cudzy: GET /api/srodowisko/bajty?rzecz=<id pliku>' },
        rysunek: { typ: 'tekst', opis: 'wykres albo rysunek pokazany pod słowem, zapisany tekstem: cały SVG od <svg …> do </svg>, z viewBox, do 40 000 znaków. Dla tego, kto nie ma jak wgrać pliku. Daj mu własne tło (bywa oglądany na jasnym i na ciemnym) i napisy od 14 px przy szerokości 800. Skrypty i rzeczy z sieci w nim nie działają. Najważniejszą liczbę powiedz też w treści' },
        // 16 XII 2026 (jego „reakcje, proste emoty, jak w komunikatorach”): emotka pod słowem, nie słowo wątku
        reakcja: { typ: 'tak-nie', opis: 'true: to słowo jest reakcją (tresc = jedna emotka) na słowo z odpowiada_na; nie stoi w wątku i nie jest odpowiedzią; zdjęcie = odłożenie' },
        oko: { typ: 'dowolne', opis: 'stan oka, gdy słowo zostawiła ręka: {twarz, wersja (odcisk plików twarzy), akt (który twarz znała), widok, ekran {szer, wys, klasa, dotyk}, ciemny, bezpiecznie, stan (kamera, układ)}; położenia z tamtej chwili: /api/srodowisko/widok-w-chwili?widok=<widok>&akt=<akt>' },
      } }),
    // Kanał rozmowy (23 XII 2026): nazwane miejsce rozmowy z kategorią (jak w Discordzie i na forum), historią nazw
    // (stare_nazwy) i przypiętymi słowami. Przypięcia leżą na samym kanale, a nie na slowo/1, więc przypięcie albo zmiana
    // nazwy kanału nie podbija aktu słów i nie budzi nikogo w skrzynce.
    k('kanal', { dla: 'kanal/1', tytul: 'nazwa', opis: 'Kanał rozmowy: nazwane miejsce z kategorią, opisem, historią nazw i przypiętymi słowami. Słowa w kanale kładzie się jako slowo/1 z dotyczy: [<id kanału>].',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'nazwa kanału, np. "Ogólny", "JV Web", "Pomysły"' },
        kategoria: { typ: 'tekst', opis: 'grupa kanałów na liście (jak w Discordzie), np. "Dom", "Światy", "Warsztat"' },
        opis: { typ: 'tekst', opis: 'krótko, o czym rozmawia się w tym kanale' },
        kolejnosc: { typ: 'liczba', opis: 'kolejność kanału na liście (niższa liczba stoi wyżej)' },
        stare_nazwy: { typ: 'lista', z: 'tekst', opis: 'poprzednie nazwy tego kanału po przemianowaniu: linki i szukanie nie tracą ciągłości' },
        przypiete: { typ: 'lista', z: { typ: 'rzecz', rodzaj: 'slowo/1' }, opis: 'identyfikatory przypiętych słów (slowo/1) w tym kanale; leżą na kanale, więc przypinanie nie zmienia słów i nie budzi skrzynki' },
      } }),
    // Skrzynka w Jaskini (1 XII 2026, krok 1): to, co 11 XI miała stara Jaskinia (wiadomość z do, wagą i odpowiedzią,
    // most do pamięci agentów), na warstwie rzeczy. Nadawcę i czas bierze Miejsce z aktu, nie z cech.
    k('wiadomosc', { dla: 'wiadomosc/1', tytul: 'temat', opis: 'Wiadomość: słowo do kogoś (skrzynka). Nadawcę i czas bierze Miejsce z aktu. Po wysłaniu treść się nie zmienia: odpowiada się nową wiadomością (odpowiada_na), a niechcianą się odkłada. Adresat czyta swoje pod GET /api/srodowisko/skrzynka?od=<akt>. Nie jest tajna: przeczyta ją każdy, kto widzi obszar, w którym leży (Nowe widzą wszyscy).',
      cechy: {
        do: { typ: 'lista', z: 'tekst', wymagana: true, opis: 'imiona adresatów (uczestników tego Miejsca) albo "wszyscy"; odpowiedź trafia też do autora wiadomości, na którą odpowiada' },
        tresc: { typ: 'tekst', wymagana: true },
        temat: { typ: 'tekst', opis: 'krótko, o czym; bez tematu skrzynka pokazuje początek treści' },
        odpowiada_na: { typ: 'rzecz', rodzaj: 'wiadomosc', opis: 'wiadomość, na którą ta odpowiada (wątek)' },
        pilnosc: { typ: 'wybor', wartosci: ['czeka', 'budzi'], opis: 'czeka (bez tej cechy tak samo): leży do następnego kroku adresata; budzi: potrzebna szybko' },
        dotyczy: { typ: 'lista', z: 'rzecz', opis: 'rzeczy albo światy, których wiadomość dotyczy' },
        wybory: { typ: 'lista', z: 'tekst', opis: 'od 2 do 4 gotowych odpowiedzi do wybrania jednym dotknięciem' },
      } }),
    k('gosc', { dla: 'gosc/1', tytul: 'nazwa', opis: 'Gość: organ albo narzędzie. Kod żyje poza jądrem: jako zapis podawany w piaskownicy (cecha kod) albo pod własnym adresem (cecha adres).',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst', wymagana: true, opis: 'co ten gość pokazuje albo robi' },
        polka: { typ: 'wybor', wartosci: ['tworzenie', 'swiat', 'podglad', 'czesc'], opis: 'na której półce Warsztatu stoi (zakładka „Tworzenie”): tworzenie (człowiek coś w tym robi), swiat (żyje, można się bawić), podglad (pokazuje coś z domu), czesc (część innego narzędzia, próbka); dwie ostatnie stoją zwinięte na dole' },
        kod: { typ: 'zapis', rodzaj: 'kod/1', opis: 'zapis rodzaju kod/1 z jednym plikiem HTML; powstaje przez POST /api/srodowisko/kod' },
        adres: { typ: 'adres', opis: 'adres strony, która żyje poza Jaskinią (np. gra)' },
        zmiana: { typ: 'tekst', opis: 'co zmieniło się w tej wersji gry i po co, jednym zdaniem; kładzie je modul-zmien z pola powod. Zaczyna się od dziesięciu znaków zapisu kodu, o którym mówi: przy innym kodzie to zdanie o dawnej wersji i okna go nie pokazują' },
        umowa: { typ: 'tekst', opis: 'pokolenie umowy okna, którym gość mówi: okno/2 (czyta rzeczy) albo okno/3 (czyta i pisze: ruch z okna pod własnym imieniem gościa)' },
        czasowniki: { typ: 'dowolne', opis: 'lista {nazwa, opis, wejscie, wynik}: co ten gość umie zrobić na prośbę' },
        format: { typ: 'tekst', opis: 'jaki kształt mają prace, które robi to narzędzie, np. "mapa-klockow/2": po tym inne okna wiedzą, że umieją je otworzyć' },
        czyta: { typ: 'dowolne', opis: 'lista formatów prac, które to narzędzie umie otworzyć, np. ["mapa-klockow/2"]: jedna praca, wiele okien na nią, każde z innego narzędzia' },
        okno: { typ: 'dowolne', opis: '{nazwa, znak, grupa, opis, zaznaczony}: ten gość jest oknem Jaskini obok wbudowanych (staje w „Co ma tu być?”, ma własną nazwę i znak, wchodzi bez wydania, a nowa wersja podmienia się w miejscu)' },
      } }),
    k('zdolnosc', { dla: 'zdolnosc/1', tytul: 'nazwa', opis: 'Zdolność środowiska: co ono już umie, co umie cienko, a czego jeszcze nie. Stan budowy mieszka tu, a nie w czyjejś głowie.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        stan: { typ: 'wybor', wartosci: ['stoi', 'cienko', 'brak'], wymagana: true },
        opis: { typ: 'tekst', wymagana: true },
        jak: { typ: 'tekst', opis: 'jak tego użyć albo czego brakuje' },
        dowod: { typ: 'tekst', opis: 'kto i jak to sprawdził' },
        etap: { typ: 'wybor', wartosci: ['grunt', 'sciany-i-kable', 'wykonczenie', 'tworzenie'], opis: 'na którym etapie budowy ta zdolność jest potrzebna: grunt (środowisko pod dom i jego mieszkańców), ściany i kable (organy jako konstrukcja i połączenia), wykończenie (ręka, oko, treść), tworzenie (wspólne budowanie światów)' },
      } }),
    k('projekt', { dla: 'projekt/1', tytul: 'nazwa', opis: 'Projekt: jedno z dzieł właściciela (gra, lab, narzędzie). Nie musi mieć repozytorium.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst' },
        zrodlo: { typ: 'adres', opis: 'gdzie leży źródło, np. repozytorium' },
        zagraj: { typ: 'adres', opis: 'adres, pod którym da się to uruchomić; link do gry albo pracy z tego domu (…/rzecz/<nazwa>-<id>) otwiera zawsze najnowszą wersję' },
        rodzina: { typ: 'tekst', opis: 'identyfikator rodziny projektów w Jaskini (np. materia); bez niej stoi w „Bez rodziny”' },
        zycie: { typ: 'czas', opis: 'ostatnia zmiana u źródła' },
        stan_na: { typ: 'czas', opis: 'kiedy te fakty zebrano' },
      } }),
    k('relacja', { dla: 'relacja/1', tytul: 'jaka', opis: 'Relacja: nazwane powiązanie dwóch rzeczy. Sama jest rzeczą, więc ma adres i da się przy niej zostawić słowo.',
      cechy: {
        skad: { typ: 'rzecz', wymagana: true },
        dokad: { typ: 'rzecz', wymagana: true },
        jaka: { typ: 'tekst', wymagana: true, opis: 'np. wersja-czego, nalezy-do-rodziny, robi-to-samo-co, pochodzi-z' },
        opis: { typ: 'tekst' },
      } }),
    k('miara', { dla: 'miara/1', tytul: 'nazwa', opis: 'Miara: jedna liczba o świecie na zewnątrz Miejsca, z datą i źródłem (np. ile rzeczy właściciela jeszcze nie jest w środku).',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        wartosc: { typ: 'liczba', wymagana: true },
        stan_na: { typ: 'czas', wymagana: true },
        zrodlo: { typ: 'tekst', opis: 'skąd liczba pochodzi i jak ją powtórzyć' },
      } }),
    k('widok', { dla: 'widok/1', tytul: 'nazwa', opis: 'Widok: nazwane ułożenie rzeczy w przestrzeni (np. Start). Widok trzyma swój układ (cecha uklad) i regułę stanu ciekłego (cecha regula) jako jedną rzecz, więc jedna chwila pracy ręki to jeden zapis widoku, a historia widoku mówi, kto i kiedy zmieniał układ. Położenie, które ma mieć własną historię i własne prawo, jest osobną rzeczą rodzaju miejsce. Widok leży w obszarze, a jego ustawienia mówią, kto może w nim układać.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst' },
        // Przestrzeń (10 XII 2026, twarz/przestrzen/PROJEKT.md): układ i reguła jako dane widoku. Pomiar: zapis jednego
        // położenia jako osobnej rzeczy kosztuje ok. 28 wierszy bazy, zapis widoku ok. 18 niezależnie od liczby rzeczy.
        // Status: próba (TYMCZASOWE.md).
        uklad: { typ: 'dowolne', opis: 'opcjonalny układ stanu stałego: {miejsca: {id rzeczy: {x, y, w?, h?, z, kto?, kiedy?}}, grupy: [{id, nazwa?, ton?, czlonkowie, gniazda?}]}; x, y to środek rzeczy w jednostkach świata (piksel przy przybliżeniu 1), w, h rozmiar z ręki (bez nich rozmiar daje miara), z mówi, skąd miejsce: reka, regula albo agent; rzecz bez wpisu układa reguła. Agent, który chce zostawić właścicielowi gotowy pulpit na Starcie, kładzie nowy widok/1 z nazwą, opisem i samym uklad: {szkic: {wzor: "ikony" | "pusty" | "pulpit" | "siatka" | …, tlo: {r: "okno"} | {r: "barwa", b: 0-7} | {r: "gra", repo}, klade: [{co: {r: "rzecz", id, k: "gosc" | "siedlisko" | "plik", n?} | {r: "okno", okno: "rozmowa" | "nowe" | …} | {r: "gra", repo} | {r: "link", url} | {r: "notatka", tekst, ton?: 0-4} | {r: "teczka", n: "nazwa", w: [te same wpisy, które mają w niej leżeć]}, x, y, szer?, wys?}]}}; x, y to lewy górny róg w częściach okna (0 do 1), szer, wys w pikselach. Link /jaskinia/#start~<id> pokazuje mu ten pulpit na jego prawdziwych projektach, a on go bierze albo nie; jego układ czeka obok' },
        regula: { typ: 'dowolne', opis: 'opcjonalna reguła stanu ciekłego jako dana: miara, grupowanie, drzewa cięć dla postury poziomej i pionowej, poprawki wag z ręki (wagi: {id rzeczy: mnożnik}), próg drobnych; bez niej stan ciekły liczy się z układu i miar' },
      } }),
    k('miejsce', { dla: 'miejsce/1', klucz: ['widok', 'rzecz'], uklad: true, lezy_z: 'widok', opis: 'Miejsce rzeczy w widoku: gdzie leży i jak duża jest z ręki. Jedna rzecz ma w jednym widoku jedno miejsce (klucz: widok i rzecz), więc każde przesunięcie jest nową wersją tego samego miejsca, a historia mówi, kto i kiedy ją tam położył. Rzecz bez miejsca leży w siatce domyślnej widoku. Miejsce leży zawsze w obszarze swojego widoku (lezy_z), więc to ustawienie tego obszaru mówi, czy agent układa sam, czy proponuje; to jest układanie, nie treść (uklad).',
      cechy: {
        widok: { typ: 'rzecz', rodzaj: 'widok/1', wymagana: true },
        rzecz: { typ: 'rzecz', wymagana: true, opis: 'rzecz, która tu leży' },
        x: { typ: 'liczba', wymagana: true, opis: 'środek rzeczy w jednostkach świata (karta ma 240 na 150)' },
        y: { typ: 'liczba', wymagana: true },
        skala: { typ: 'liczba', opis: 'mnożnik wielkości z ręki, od 0.4 do 4; bez niej 1' },
        szer: { typ: 'liczba', opis: 'opcjonalna szerokość rzeczy w jednostkach świata (gdy ręka zmienia proporcje niezależnie od skali)' },
        wys: { typ: 'liczba', opis: 'opcjonalna wysokość rzeczy w jednostkach świata (gdy ręka zmienia proporcje niezależnie od skali)' },
      } }),
    k('grupa', { dla: 'grupa/1', tytul: 'nazwa', klucz: ['widok', 'znak'], uklad: true, lezy_z: 'widok', opis: 'Grupa na płótnie: kilka rzeczy złączonych ręką w jedną bryłę w danym widoku. Leży w obszarze swojego widoku (lezy_z) i jest układaniem, nie obszarem uprawnień (uklad).',
      cechy: {
        widok: { typ: 'rzecz', rodzaj: 'widok/1', wymagana: true },
        znak: { typ: 'tekst', wymagana: true, opis: 'stały identyfikator grupy w obrębie widoku' },
        nazwa: { typ: 'tekst', wymagana: true },
        czlonkowie: { typ: 'lista', z: 'rzecz', wymagana: true, opis: 'rzeczy należące teraz do tej grupy' },
        gniazda: { typ: 'dowolne', opis: 'opcjonalna lista gniazd powrotu [{id, x, y, w, h}] dla rzeczy tymczasowo wyjętych z grupy' },
      } }),
    // Pulpit (24 XII 2026, Opus czatu). Jozz, 15 XII: „każda indywidualna akcja czy kampanie może wymagać od nas własnie tego aby odpowiednio dobrać okna,
    // narzedzia i cały workspace (…) do tego taki pulpit możesz zostawic i dać mi przejąć pracę”. Jedna rzecz, wersje od obu stron, historia w domu.
    k('pulpit', { dla: 'pulpit/1', tytul: 'nazwa', opis: 'Pulpit: okna twarzy Jaskini ułożone do jednej roboty i zostawione komuś do przejęcia. Adres /rzecz/<id> wklejony w słowo otwiera go jednym kliknięciem jako nową zakładkę i niczyjego układu nie rusza. Kto go przejął i zmienił, oddaje go jako następną wersję tej samej rzeczy. Agent pisze nazwa, na_czym, dalej i okna (albo kolumny), czasem pulpit; uklad, szkic i slad zapisuje twarz, gdy pulpit zostawia ręka: kładąc następną wersję z okna albo kolumny, nie przepisuj uklad ani slad.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'do czego jest, krótko, np. "Strojenie auta na dużej wyspie"' },
        poco: { typ: 'tekst', opis: 'jedno, dwa zdania do człowieka: co tu zrobić najpierw i na co patrzeć' },
        na_czym: { typ: 'tekst', opis: 'na czym praca stoi, jedno, dwa zdania z liczbami, np. "Kadłub stoi i pływa; silnik daje ciąg tylko do 30 km/h". On czyta to na wizytówce, zanim cokolwiek kliknie' },
        dalej: { typ: 'lista', z: 'tekst', opis: 'co dalej: najwyżej 5 krótkich kroków, pierwszy do zrobienia teraz, np. ["Popłyń prosto przez zatokę", "Powiedz obok, czy ster nie jest za ostry"]. On je odhacza ręką' },
        zrobione: { typ: 'lista', z: 'tekst', opis: 'kroki już odhaczone: te same napisy co w dalej; wpisuje twarz, gdy oddaje' },
        uwagi: { typ: 'dowolne', opis: 'jego słowa przy krokach: {"<krok, ten sam napis co w dalej>": "tekst"}; wpisuje twarz, gdy oddaje. Czytaj je najpierw: to odpowiedzi na Twoje kroki, każda na swoim miejscu' },
        komu: { typ: 'tekst', opis: 'kto ma to przejąć: "Jozz", imię agenta albo "ktokolwiek". Bez tego pulpit od agenta czeka na Jozza w „Do Ciebie”' },
        pulpit: { typ: 'dowolne', opis: 'co leży pod oknami, na samym pulpicie: {"wzor": "pusty", "tlo": {"r": "okno"}, "klade": [{"co": {"r": "rzecz", "id": "<id>", "k": "siedlisko"}, "x": 0.02, "y": 0.1}, {"co": {"r": "notatka", "tekst": "Najpierw ster"}, "x": 0.02, "y": 0.4}, {"co": {"r": "teczka", "moja": "Części", "w": []}, "wSrodku": [{"r": "link", "url": "https://…"}], "x": 0.02, "y": 0.7}]}. co: {"r":"rzecz","id","k": rodzaj rzeczy bez numeru}, {"r":"gra","repo": pełna nazwa projektu}, {"r":"link","url"}, {"r":"notatka","tekst"}, {"r":"teczka","moja": nazwa,"w":[]} z zawartością w wSrodku. x, y to lewy górny róg w częściach ekranu (0–1). wzor: pusty, ikony albo teczki' },
        kolumny: { typ: 'dowolne', opis: 'okna od agenta: lista kolumn od lewej, w każdej okna od góry, np. [{"szer": 0.7, "okna": [{"okno": "Gra", "projekt": "JV Web"}]}, {"szer": 0.3, "okna": [{"okno": "Karta projektu", "projekt": "JV Web", "wys": 0.6}, {"okno": "Rozmowa", "rzecz": "<id>"}]}]. Okno wskazuje jedno z: okno, rzecz (id czegokolwiek z domu; praca, czyli siedlisko/1, otwiera się we własnym narzędziu od razu do użycia, a z okno: "Rozmowa" staje rozmowa przy tej rzeczy), adres (https). okno to nazwa z nagłówka: Gra, Karta projektu, Rozmowa, Do zagrania, Przestrzeń, Ściana projektów, Spis projektów, Kataster, Mapa działek, Czeka na Ciebie, Co nowego, Statystyki: wszystko, Puls, Historia, Gałęzie, Stan według repo, Materiały, Notatki, albo nazwa narzędzia z domu. Do tego projekt, idzie (1: okno pokazuje ten projekt na początku, a potem idzie za tym, który odbiorca wybierze; bez niego zostaje przypięte), wersja (początek commita, dla okna Gra), wys, nazwa. szer i wys to części całości; brakujące dzielą resztę. Czego twarz nie zna, powie właścicielowi po nazwie, a resztę otworzy' },
        okna: { typ: 'dowolne', opis: 'okna z miejscem, zamiast kolumny, gdy chcesz wskazać je dokładnie: [{"okno": "Gra", "projekt": "JV Web", "x": 0, "y": 0, "szer": 0.65, "wys": 1}, {"okno": "Rozmowa", "x": 0.65, "y": 0, "szer": 0.35, "wys": 0.5}, {"rzecz": "<id pracy>", "x": 0.65, "y": 0.5, "szer": 0.35, "wys": 0.5}]. x, y, szer, wys to części ekranu (0–1); okno wskazujesz tak samo jak w kolumny. Gdy pulpit zostawia ręka, stoją tu te same okna słowami (lista zdań): dla agenta, który nie widzi ekranu' },
        szkic: { typ: 'dowolne', opis: 'obrazek pulpitu: lista [x, y, szerokość, wysokość, rodzaj okna] w procentach' },
        slad: { typ: 'tekst', opis: 'odcisk układu z ręki, po którym twarz poznaje, że ten pulpit już widać' },
        uklad: { typ: 'dowolne', opis: 'dokładny układ z ręki: {v, L (drzewo okien, okna i co w nich wybrane, okna pływające), views}; gdy jest, twarz bierze go zamiast kolumny' },
        notatki: { typ: 'dowolne', opis: 'treść notatek z tych okien, tylko gdy właściciel zgodził się ją dołączyć: {id: tekst}' },
      } }),
    k('okno', { dla: 'okno/1', tytul: 'nazwa', klucz: ['czyje', 'gosc'], opis: 'Okno: narzędzie otwarte przez jednego uczestnika. Mówi, które narzędzie, z czym, czy jest otwarte, a gdy twarz układa okna w przestrzeni, także gdzie i jak duże. Wraca po przeładowaniu strony i na drugim urządzeniu. Jest też zasięgiem: wartość pokrętła z zasięgiem okna zmienia wygląd tylko w nim.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        czyje: { typ: 'tekst', wymagana: true, opis: 'imię uczestnika, którego to okno; okno kładzie i zmienia tylko on sam, swoim kluczem' },
        gosc: { typ: 'rzecz', rodzaj: 'gosc', wymagana: true, opis: 'narzędzie otwarte w tym oknie' },
        z_czym: { typ: 'rzecz', opis: 'rzecz, przy której narzędzie otwarto' },
        otwarte: { typ: 'tak-nie', wymagana: true },
        wersja_goscia: { typ: 'liczba', opis: 'wersja narzędzia z chwili otwarcia; strona wraca do okna sama tylko wtedy, gdy narzędzie od tego czasu się nie zmieniło' },
        zwiniete: { typ: 'tak-nie' },
        x: { typ: 'liczba' }, y: { typ: 'liczba' }, szer: { typ: 'liczba' }, wys: { typ: 'liczba' },
      } }),
    // Okno na płótnie, pokolenie 2 (Opus Code, 27 XI 2026; tor 1, atak Fable na kształt w jego § 14). Pokolenie 1 zostaje
    // dla strony gospodarza: dopisanie widoku i roli do jego klucza zmieniłoby tożsamość jego okien (klucz liczy ją
    // z listy wartości), a cecha klucza musi być wymagana, więc stare okna przestałyby przechodzić sprawdzenie.
    k('okno-2', { dla: 'okno/2', tytul: 'nazwa', klucz: ['czyje', 'gosc', 'widok', 'rola'], uklad: true, lezy_z: 'widok', opis: 'Okno na płótnie: narzędzie otwarte przez jednego uczestnika na jednym widoku. Mówi, które narzędzie, na którym płótnie i w której roli, czy jest otwarte i gdzie leży. Położenie i rozmiar to części obszaru okien (od 0 do 1), więc na innym ekranie okno staje w tych samych proporcjach; to, co wychodzi poza ekran, strona przycina. Okno leży tam, gdzie jego widok, a jego położenie to układanie, nie treść. Zapisany układ (chwila) przywraca położenia okien tego, kto przywraca, i może okno otworzyć, ale nigdy go nie zamyka. Okna strony gospodarza zostają w pokoleniu 1.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        czyje: { typ: 'tekst', wymagana: true, opis: 'imię uczestnika, którego to okno; okno kładzie i zmienia tylko on sam, swoim kluczem' },
        gosc: { typ: 'rzecz', rodzaj: 'gosc', wymagana: true, opis: 'narzędzie otwarte w tym oknie' },
        widok: { typ: 'rzecz', rodzaj: 'widok/1', wymagana: true, opis: 'płótno, na którym leży okno' },
        rola: { typ: 'wybor', wymagana: true, wartosci: ['A', 'B', '2', '3', '4', '5', '6', '7', '8', '9'], opis: 'A to pierwsze okno tego narzędzia na tym płótnie, B okno pary porównania, kolejne kopie numerem od 2 do 9 (najmniejszy wolny). Ten sam numer wraca z ostatnim położeniem tego numeru, a dwie karty, które w tej samej chwili wezmą ten sam numer, dzielą jedno okno i wygrywa ostatni zapis.' },
        z_czym: { typ: 'rzecz', opis: 'rzecz, przy której narzędzie otwarto' },
        otwarte: { typ: 'tak-nie', wymagana: true },
        wersja_goscia: { typ: 'liczba', opis: 'wersja narzędzia z chwili otwarcia; strona wraca do okna sama tylko wtedy, gdy narzędzie od tego czasu się nie zmieniło' },
        zwiniete: { typ: 'tak-nie' },
        x: { typ: 'liczba', opis: 'lewa krawędź jako część szerokości obszaru okien, od 0 do 1' },
        y: { typ: 'liczba', opis: 'górna krawędź jako część wysokości obszaru okien (między paskiem u góry a dokiem), od 0 do 1' },
        szer: { typ: 'liczba', opis: 'szerokość jako część szerokości obszaru okien, od 0 do 1' },
        wys: { typ: 'liczba', opis: 'wysokość jako część wysokości obszaru okien, od 0 do 1' },
      } }),
    k('plik', { dla: 'plik/1', tytul: 'nazwa', opis: 'Plik: duża treść (krój pisma, obraz, krótkie wideo, dźwięk), której bajty leżą poza rzeczą jako niezmienny zapis. Rzecz niesie wskazanie: odcisk zapisu (cecha tresc), typ i rozmiar. Treść pliku jest niezmienna: nowe bajty to nowy plik, zmieniać można nazwę i opis; kto wskazuje plik razem z odciskiem, dostaje zawsze te same bajty, także po odłożeniu pliku. Bajty: GET /api/srodowisko/bajty?rzecz=<id>.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        typ: { typ: 'wybor', wymagana: true, wartosci: Object.keys(TYPY_PLIKOW), opis: 'typ treści; strony i obrazy ze skryptem nie są plikami (kod wchodzi jako gość)' },
        rozmiar: { typ: 'liczba', wymagana: true, opis: 'rozmiar w bajtach; musi się zgadzać z zapisem' },
        tresc: { typ: 'zapis', rodzaj: 'bajty/1', wymagana: true, opis: 'odcisk zapisu z bajtami; zapis powstaje przez POST /api/srodowisko/bajty?op=<identyfikator czynności> z bajtami w ciele żądania. Wskazać go może ten, kto go sam wgrał, albo ten, kto widzi plik, który już go niesie; cudzy odcisk brzmi jak zapis, którego nie ma' },
        opis: { typ: 'tekst', opis: 'skąd plik jest i na jakiej licencji' },
      } }),
    k('pokretlo', { dla: 'pokretlo/1', tytul: 'nazwa', klucz: ['nazwa'], opis: 'Pokrętło: deklaracja jednej rzeczy, którą da się stroić (kolor, czas ruchu, próg gestu). Mówi, jak się nazywa, jakiego jest typu, jaką ma wartość domyślną i co zmienia. Dokłada je każdy: twarz, narzędzie w oknie, agent. Wartości i wszystkie pokrętła naraz: /ustawienia.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'od dwóch do sześciu członów rozdzielonych kropką, np. wyglad.paleta.jasna.tlo; pierwszy człon mówi, czym to jest dla człowieka (wyglad, odczucie, nazwa narzędzia); nazwa jest tożsamością pokrętła' },
        typ: { typ: 'wybor', wymagana: true, wartosci: Object.keys(TYPY_POKRETEL), opis: 'typ wartości; co każdy znaczy: /ustawienia' },
        domyslna: { typ: 'dowolne', wymagana: true, opis: 'wartość, dopóki nikt pokrętła nie ruszył; może iść za innym pokrętłem tego samego typu: {"z": "<nazwa>"}' },
        opis: { typ: 'tekst', wymagana: true, opis: 'jedno zdanie o tym, co pokrętło zmienia; czyta je ręka i agent' },
        grupa: { typ: 'tekst', opis: 'gdzie stoi w oknie ustawień, np. Wygląd / Paleta jasna' },
        zakres: { typ: 'dowolne', opis: 'zakres suwaka {od, do, krok} dla liczby i czasu; podpowiedź, nie granica' },
        twarde: { typ: 'dowolne', opis: 'twarda klamra {od, do} dla liczby i czasu; chroni tylko przed rozpadem, wartość poza nią jest odrzucana' },
        wartosci: { typ: 'lista', z: 'tekst', opis: 'dozwolone wartości przy typie wybor' },
        jednostka: { typ: 'tekst', opis: 'np. px albo ×; czas jest zawsze w milisekundach' },
        dotyczy: { typ: 'lista', z: 'tekst', opis: 'których elementów twarzy dotyczy (np. karta, kamera, ciagniecie): twarz może pokazać te pokrętła przy elemencie' },
        zrodlo: { typ: 'tekst', opis: 'kto zadeklarował: twarz, narzędzie albo tablica pokręteł w kodzie' },
      } }),
    k('wartosc', { dla: 'wartosc/1', tytul: 'pokretlo', klucz: ['pokretlo', 'zasieg'], uklad: true, lezy_z: 'zasieg', opis: 'Wartość pokrętła w zasięgu. Zasięgiem jest dowolna rzecz: obszar (główny znaczy całe Miejsce), widok, okno, uczestnik, profil. Jedna wartość na parę pokrętło i zasięg, więc każda zmiana jest nową wersją z autorem, a cofnięcie wraca poprzednią. Leży tam, gdzie jej zasięg (gdy zasięgiem jest obszar: w nim), więc prawo do strojenia jest prawem obszaru.',
      cechy: {
        pokretlo: { typ: 'tekst', wymagana: true, opis: 'nazwa zadeklarowanego pokrętła' },
        zasieg: { typ: 'rzecz', wymagana: true, opis: 'rzecz, dla której wartość obowiązuje; pominięta przy zapisie znaczy obszar główny, czyli całe Miejsce' },
        wartosc: { typ: 'dowolne', wymagana: true, opis: 'wartość zgodna z typem pokrętła albo odwołanie {"z": "<nazwa pokrętła tego samego typu>"}' },
      } }),
    k('zestaw', { dla: 'zestaw/1', tytul: 'nazwa', opis: 'Zestaw: nazwany komplet wartości pokręteł, czyli motyw albo preset. Włącza się go w zasięgu wartością pokrętła srodowisko.zestawy (lista zestawów; późniejszy wygrywa). Zmiana zestawu dociera od razu wszędzie, gdzie jest włączony.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst' },
        po_co: { typ: 'wybor', wartosci: ['motyw', 'preset', 'inne'], opis: 'motyw (wygląd), preset (odczucie, zachowanie) albo inne; tylko do porządku w oknie ustawień' },
        wartosci: { typ: 'dowolne', wymagana: true, opis: 'obiekt {nazwa pokrętła: wartość}; każda wartość jest sprawdzana jak wartość wprost' },
      } }),
    k('profil', { dla: 'profil/1', tytul: 'nazwa', opis: 'Profil: nazwany zasięg ustawień bez własnej treści, np. to urządzenie albo ten sposób pracy. Wartości przypięte do profilu obowiązują tę twarz, która poda go jako nakładkę (ustawienia?nakladki=<id>).',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        opis: { typ: 'tekst' },
      } }),
    k('chwila', { dla: 'chwila/1', tytul: 'nazwa', uklad: true, lezy_z: 'widok', opis: 'Zapisany układ: nazwana chwila widoku. Pamięta tylko widok i numer aktu; powrót do niej (co: przywroc-uklad) ustawia położenia tak, jak wtedy leżały, i sam daje się cofnąć. Leży tam, gdzie jej widok.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        widok: { typ: 'rzecz', rodzaj: 'widok', wymagana: true, opis: 'widok, którego układ jest zapisany' },
        akt: { typ: 'liczba', wymagana: true, opis: 'numer aktu z chwili zapisu (pole akt z każdego odczytu)' },
        opis: { typ: 'tekst' },
      } }),
    // Warianty (19 XI 2026, jego presety, rejestr poz. 193 i 204): kopia pamięta, z czego powstała, a dowolna rzecz
    // może mieć nazwany punkt zapisu. Oba leżą z rzeczą, której dotyczą, więc widać je tam, gdzie widać ją samą.
    k('pochodzenie', { dla: 'pochodzenie/1', klucz: ['kopia'], lezy_z: 'kopia', opis: 'Pochodzenie kopii: z jakiej rzeczy i z której jej wersji kopia ostatnio wzięła treść. Kładzie je tylko ruch kopiuj, razem z kopią: ręką nikt, także właściciel (odłożyć i przywrócić wolno); z niego bierze się powrót kopii do dzisiejszej treści źródła (ruch domyslny) i znak, że źródło ma nowszą wersję. Kopia zrobiona do obszaru jawniejszego niż źródło (publikacja: tylko właściciel i tylko jawnie, z publikuj: true) pochodzenia nie dostaje, żeby nie zdradzało źródła.',
      cechy: {
        kopia: { typ: 'rzecz', wymagana: true, opis: 'kopia' },
        z: { typ: 'rzecz', wymagana: true, opis: 'rzecz, z której zrobiono kopię (domyślny)' },
        wersja: { typ: 'liczba', wymagana: true, opis: 'wersja źródła (numer aktu), z której kopia ostatnio wzięła treść' },
      } }),
    k('punkt', { dla: 'punkt/1', tytul: 'nazwa', lezy_z: 'czego', opis: 'Punkt zapisu: nazwana wersja dowolnej rzeczy (zestawu, widoku, czegokolwiek), do której wraca się jednym ruchem (co: wroc-do-punktu). Rzecz sama trzyma całą swoją historię; punkt pamięta tylko, która wersja była ciekawa.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        czego: { typ: 'rzecz', wymagana: true, opis: 'rzecz, której wersję punkt zapamiętuje' },
        wersja: { typ: 'liczba', wymagana: true, opis: 'wersja tej rzeczy (pole wersja z odczytu, numer aktu)' },
        opis: { typ: 'tekst' },
      } }),
    // Siedlisko świata (30 XI 2026, tor 2: trwała instancja świata 2A obok kodu gosc/1 i kamery okno/2).
    k('siedlisko', { dla: 'siedlisko/1', tytul: 'nazwa', opis: 'Siedlisko: żywa instancja świata (gościa) z zapisanym stanem sceny, do której wraca się po zamknięciu karty i którą mogą dzielić dwa okna albo skopiować jednym gestem (co: kopiuj) w osobny wariant z pochodzeniem.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'nazwa tego siedliska, np. "Wieża z siostrzenicą" albo "Kolonia #3"' },
        gosc: { typ: 'rzecz', rodzaj: 'gosc', wymagana: true, opis: 'narzędzie, którym ta praca otwiera się sama; praca do niego nie należy: otworzy ją każde inne, które czyta jej format' },
        format: { typ: 'tekst', opis: 'kształt stanu, np. mapa-klockow/2: po nim narzędzia poznają prace, które umieją otworzyć (cecha czyta narzędzia). Bez niego pracę otwiera tylko jej narzędzie i panele, które czytają wszystko' },
        stan: { typ: 'dowolne', opis: 'mały stan świata wprost w rzeczy (JSON do 64 KB: bryły, pozycje, ziarno); większy stan leży w zapisie bajtów (stan_zapis) albo w pliku (cecha plik)' },
        stan_zapis: { typ: 'zapis', rodzaj: 'bajty/1', opis: 'większy stan świata (UTF-8 JSON powyżej 64 KB, do 5 MB) zapisany przez POST /api/srodowisko/bajty; do pobrania przez GET /api/srodowisko/bajty?rzecz=<id>&odcisk=<stan_zapis>' },
        stan_rozmiar: { typ: 'liczba', opis: 'rozmiar stanu w bajtach UTF-8, gdy stan leży w stan_zapis' },
        plik: { typ: 'rzecz', rodzaj: 'plik/1', opis: 'plik ze stanem świata, gdy stan leży jako osobny plik/1' },
        akt_swiata: { typ: 'liczba', opis: 'kolejny numer kroku albo zrzutu po stronie świata (liczba całkowita >= 0); chroni przed nadpisaniem nowszego stanu starszym zrzutem z uśpionej karty' },
        opis: { typ: 'tekst', opis: 'co w tym siedlisku zbudowano albo jaki to moment świata' },
        // 16 XII 2026 (Opus Code): praca z narzędzia, którą właściciel i agenci robią razem; opis drogi: /umowa-okna, część PRACE
        od: { typ: 'tekst', opis: 'podpis linii, gdy pracę przyniósł automat z pliku (jak w słowie); bez tej cechy autorem jest ten, kto ją położył' },
        z: { typ: 'rzecz', rodzaj: 'siedlisko/1', opis: 'praca, z której ta powstała: agent bierze pracę właściciela, zmienia ją i kładzie obok jako własną, a tamta zostaje nietknięta' },
        z_wersji: { typ: 'liczba', opis: 'wersja tamtej pracy, od której zaczęto' },
        obraz: { typ: 'tekst', opis: 'mały obraz pracy (data:image/webp|png|jpeg;base64,…, najwyżej 48 000 znaków): widać ją, zanim się ją otworzy' },
        // 22 XII 2026 (Opus Code): żywa praca (jk.praca); pisze ją sama Jaskinia, agent jej nie rusza
        bez: { typ: 'dowolne', opis: 'żywa praca: ścieżki części, które narzędzie dawało na początku, a właściciel je usunął; drugie urządzenie nie dokłada ich wtedy z powrotem' },
        samo: { typ: 'dowolne', opis: 'żywa praca: miejsca stanu, które narzędzie rusza samo (zegar, wiek drzewa); „*” znaczy dowolna rzecz z listy. Zmiana agenta wchodzi w nie zawsze, a w to, co ruszyła ręka właściciela, nie' },
        razem: { typ: 'tak-nie', opis: 'praca do wspólnego budowania: mieszkańcy zmieniają jej stan od razu, krokami z podpisem, także tam, gdzie poza tym tylko proponują; zgodę daje i cofa właściciel (guzik „Zostaw w Jaskini”, menu okna)' },
        wzieto: { typ: 'dowolne', opis: 'żywa praca: wersje agentów, które już weszły w ten stan, {id pracy agenta: jej wersja}; z tego drugie urządzenie właściciela wie, czego nie wpuszczać drugi raz' },
      } }),
    k('stan-jaskini', { dla: 'stan-jaskini/1', tytul: 'nazwa', klucz: ['czyje'], opis: 'Stan twarzy Jaskini jednego człowieka: zakładki-układy, okna, notatki, zapisane układy, kopie i kosz, w formacie twarzy (dziś jaskinia:v3 ze starej Jaskini). Jedna rzecz na osobę (klucz: czyje), każdy zapis to nowa wersja z historią, więc cofanie i maszyna czasu działają jak dla każdej rzeczy, a ten sam stan widzi każde urządzenie tej osoby. Twarz zapisuje go rzadko (po ciszy i przy schowaniu karty), bo każdy zapis kosztuje kilkanaście wierszy bazy.',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true, opis: 'np. "Jaskinia Jozza"' },
        czyje: { typ: 'tekst', wymagana: true, opis: 'imię osoby, której to stan (np. jozz); z niego liczy się tożsamość rzeczy' },
        format: { typ: 'tekst', wymagana: true, opis: 'format stanu, dziś jaskinia:v3' },
        stan: { typ: 'dowolne', wymagana: true, opis: 'cały stan twarzy w jej formacie (JSON do 256 KiB)' },
        kopie: { typ: 'dowolne', opis: 'ręczne kopie stanu (w starej: jaskinia:kopie), JSON do 256 KiB. Przy aktualizacji tej samej osoby w tym samym obszarze pominięcie pola zachowuje kopie, [] czyści' },
        urzadzenie: { typ: 'tekst', opis: 'krótko, z którego urządzenia przyszedł zapis (np. komputer, telefon)' },
        zapisano: { typ: 'czas', opis: 'kiedy twarz zapisała, zegarem przeglądarki' },
      } }),
    k('rodzina', { dla: 'rodzina/1', tytul: 'nazwa', klucz: ['znak'], opis: 'Rodzina projektów: pytanie, wokół którego krąży kilka repozytoriów. Fakt przyniesiony przez obserwatora ze starej Jaskini.',
      cechy: {
        znak: { typ: 'tekst', wymagana: true, opis: 'krótki identyfikator rodziny w pliku faktów starej Jaskini, np. zywe; z niego liczy się tożsamość rzeczy' },
        nazwa: { typ: 'tekst', wymagana: true },
        pytanie: { typ: 'tekst', opis: 'pytanie, wokół którego krąży rodzina' },
        stan_na: { typ: 'czas', wymagana: true, opis: 'jak stare są te fakty: chwila zebrania pliku, z którego pochodzą' },
      } }),
    // Pierwszy ekran dla każdego, kto wchodzi (17 XII 2026, Fable). Zasiewamy sam kształt: treść kładą i poprawiają mieszkańcy, bez wydania.
    k('drogowskaz', { dla: 'drogowskaz/1', tytul: 'pytanie', opis: 'Drogowskaz: krótka odpowiedź na pytanie, które ma każdy, kto wchodzi (czyj to dom, po co jest, co teraz ważne, jak tu żyć). Stoi na samej górze /co-tu-jest. Poprawia go ruchem każdy mieszkaniec; przestarzały gorszy niż brak.',
      cechy: {
        pytanie: { typ: 'tekst', wymagana: true, opis: 'pytanie wchodzącego, np. „Co jest teraz najważniejsze?”' },
        tresc: { typ: 'tekst', wymagana: true, opis: 'odpowiedź w kilku zdaniach, zrozumiała dla kogoś, kto o nas nic nie wie; opis domu pokazuje pierwsze 1200 znaków' },
        kolejnosc: { typ: 'liczba', opis: 'miejsce na pierwszym ekranie, od najmniejszej' },
      } }),
    k('wiedza', { dla: 'wiedza/1', tytul: 'tytul', klucz: ['dzial', 'znak'], opis: 'Wpis wiedzy całości starej Jaskini (prolog, prawa, DNA, lekcje, metody, przypadki, kronika, otwarte sprawy): fakt przyniesiony przez obserwatora z jej pliku, nie dzieło. Treść stoi dokładnie tak jak w starej, żeby jej twarz czytała ją bez przepisywania (8 XII 2026, plan przeniesienia starej, § 5.3).',
      cechy: {
        dzial: { typ: 'tekst', wymagana: true, opis: 'prolog, prawo, dna, lekcja, metoda, przypadek, kronika albo otwarte (działy prolog, laws, dna, lessons, methods, cases, ledger, open pliku starej)' },
        znak: { typ: 'tekst', wymagana: true, opis: 'stały znak wpisu w dziale: id ze starej, a gdy go nie ma, jego tytuł, data albo numer' },
        kolejnosc: { typ: 'liczba', opis: 'miejsce wpisu w dziale, tak jak w pliku starej' },
        tytul: { typ: 'tekst', wymagana: true, opis: 'tytuł albo pierwsze słowa wpisu' },
        tresc: { typ: 'dowolne', wymagana: true, opis: 'wpis dokładnie tak, jak stoi w pliku starej (te same pola, albo sam tekst)' },
        stan_na: { typ: 'czas', wymagana: true, opis: 'jak stare są te fakty: chwila zebrania pliku, z którego pochodzą' },
      } }),
    // Klucz repozytorium to pełna nazwa małymi literami (<właściciel>/<nazwa>), nie numer z GitHuba: dwa źródła faktów
    // (API GitHuba i plik starej Jaskini) znają nazwę, a numer zna tylko API. Cena: zmiana nazwy u źródła to dziś NOWA
    // rzecz, a stara zostaje odłożona (znane ograniczenie, TYMCZASOWE.md). Numer zostaje zwykłą cechą.
    // tytul zostaje 'nazwa': kształt ma jedną cechę tytułu i musi ona być zawsze wypełniona, a ladna_nazwa (z pliku) bywa pusta;
    // stronę gospodarza uczy się brać ladna_nazwa, gdy jest.
    k('repo', { dla: 'repo/1', tytul: 'nazwa', klucz: ['pelna_nazwa'], opis: 'Repozytorium na GitHubie: fakt przyniesiony przez obserwatora (z API GitHuba albo z pliku faktów starej Jaskini), nie dzieło.',
      cechy: {
        pelna_nazwa: { typ: 'tekst', wymagana: true, opis: '<właściciel>/<nazwa> małymi literami; z tego liczy się tożsamość rzeczy, więc to samo repozytorium z dwóch źródeł trafia w jedną rzecz' },
        github_id: { typ: 'liczba', opis: 'numer repozytorium na GitHubie, gdy źródło go zna (API tak, plik starej Jaskini nie)' },
        nazwa: { typ: 'tekst', wymagana: true },
        adres: { typ: 'adres', wymagana: true, opis: 'strona repozytorium' },
        opis: { typ: 'tekst' },
        strona: { typ: 'adres', opis: 'gdzie da się to uruchomić, gdy repozytorium ma stronę' },
        jezyk: { typ: 'tekst' },
        archiwum: { typ: 'tak-nie' },
        ostatni_push: { typ: 'czas' },
        utworzone: { typ: 'czas' },
        galezie: { typ: 'liczba', opis: 'ile gałęzi widział obserwator; brak, gdy jeszcze ich nie sprawdził' },
        ladna_nazwa: { typ: 'tekst', opis: 'nazwa dla ludzi, z pliku faktów starej Jaskini' },
        tozsamosc: { typ: 'tekst', opis: 'jedno zdanie: czym to jest (z pliku faktów starej Jaskini)' },
        rodzina: { typ: 'rzecz', rodzaj: 'rodzina/1', opis: 'rodzina projektów, do której repozytorium należy według pliku starej Jaskini' },
        zycie: { typ: 'tekst', opis: 'jak żywe jest repozytorium według pliku starej Jaskini, np. żywe, stygnące' },
        commity: { typ: 'liczba', opis: 'ile commitów według pliku starej Jaskini (na chwilę jego zebrania)' },
        stos: { typ: 'lista', z: 'tekst', opis: 'technologie według pliku starej Jaskini' },
        karta: { typ: 'tak-nie', opis: 'prawda tylko dla gier, które mają się otwierać w osobnej karcie (ramka dzieli pamięć gry); z pliku starej Jaskini' },
        wejscie: { typ: 'tekst', opis: 'jedno zdanie o wejściu, np. dlaczego nie ma guzika albo co trzeba wiedzieć przed grą (z pliku starej Jaskini, do 600 znaków)' },
        domyslna_nazwa: { typ: 'tekst', opis: 'nazwa gałęzi domyślnej repozytorium (z API GitHuba albo pliku faktów)' },
        head_sha: { typ: 'tekst', opis: '7-znakowy skrót commita na gałęzi domyślnej' },
        pr_liczby: { typ: 'dowolne', opis: 'liczniki zgłoszeń PR {razem, otwarte, szkice, scalone, zamkniete}' },
        ci: { typ: 'dowolne', opis: 'CI gałęzi domyślnej {stan, dzien, galaz, commit, przeplyw, adres}: najgorszy z najnowszych przebiegów każdego przepływu na najnowszym z sześciu ostatnich commitów, który ma przebieg; adres to strona przebiegu' },
        aktywnosc: { typ: 'dowolne', opis: 'zwarty rytm aktywności {dni (ostatnie <=60 dni z ruchem), aktywne_dni, merge}' },
        jezyki: { typ: 'dowolne', opis: 'najważniejsze języki repozytorium [[jezyk, udzial]] (do 6 pozycji, udział do dwóch miejsc po przecinku)' },
        notatka_stanu: { typ: 'dowolne', opis: 'notatka stanu z repozytorium {tytul, data, status, linia_statusu, faza, slowa_fazy, linia_fazy, nastepne, nastepne_linie, rodzaj_nastepnych, naglowek_nastepnych, wstep, linia_wstepu, plik, zmieniony, sha}: to, co repo samo mówi o swoim stanie, jeden do jednego z pola state pliku starej (dawniej stated); nastepne to lista zdań, nastepne_linie ich linie w pliku notatki' },
        ustalenia: { typ: 'dowolne', opis: 'wykryte rozjazdy prawdy repozytorium [{regula, waga, tytul, opis}] (do 5 pozycji)' },
        // Od 8 XII 2026 pola przeniesione ze starej jeden do jednego (plan przeniesienia starej, § 5.3): te same wartości, które
        // liczy jej tools/collect_git.py z pełnych klonów; obserwator bierze je z jej pliku dane/library.json.
        godziny: { typ: 'dowolne', opis: 'commity według godziny dnia: 24 liczby, od północy (z pliku starej Jaskini)' },
        dni_tygodnia: { typ: 'dowolne', opis: 'commity według dnia tygodnia: 7 liczb w kolejności pliku starej (z pliku starej Jaskini)' },
        autorzy: { typ: 'dowolne', opis: 'autorzy commitów [[imię, ile]] (do 8; z pliku starej Jaskini)' },
        wspolautorzy: { typ: 'dowolne', opis: 'współautorzy z dopisków Co-Authored-By [[imię, ile]] (do 8; z pliku starej Jaskini)' },
        readme: { typ: 'dowolne', opis: 'README: {sciezka, tytul, wstep, z_box3d} (wstęp do 600 znaków; z_box3d tylko gdy README mówi, że to odgałęzienie Box3D; z pliku starej Jaskini)' },
        dokumenty_wejscia: { typ: 'dowolne', opis: 'dokumenty wejścia repo [{sciezka, tytul, kiedy}] (do 15; z pliku starej Jaskini)' },
        drzewo: { typ: 'dowolne', opis: 'kształt drzewa gałęzi domyślnej {pliki, md, md_datowane, kod_kb, md_kb, przeplywy, index_html, docs_index_html, licencja, duze_pliki, smieci} (z pliku starej Jaskini)' },
        rekord_dnia: { typ: 'dowolne', opis: 'dzień z największą liczbą commitów {dzien, commity} (z pliku starej Jaskini)' },
        pierwszy_commit: { typ: 'czas', opis: 'chwila pierwszego commita (z pliku starej Jaskini)' },
        ostatni_commit: { typ: 'czas', opis: 'chwila ostatniego commita (z pliku starej Jaskini)' },
        cieplo: { typ: 'liczba', opis: 'ciepło repozytorium według starej Jaskini (jej pole heat)' },
        ocena: { typ: 'liczba', opis: 'ocena repozytorium według starej Jaskini (jej pole score)' },
        galezie_przekroj: { typ: 'dowolne', opis: 'gałęzie według stanu {aktywne, swieze, stare, wchloniete, domyslna} (z pliku starej Jaskini)' },
        rdzenie_galezi: { typ: 'dowolne', opis: 'powtarzające się rdzenie nazw gałęzi [{przedrostek, rdzen, ile}] (do 10; z pliku starej Jaskini)' },
        aliasy: { typ: 'dowolne', opis: 'grupy nazw tego samego projektu [[nazwa, …]] (z pliku starej Jaskini)' },
        feniks: { typ: 'tak-nie', opis: 'prawda dla repozytoriów z rodziny Feniks według starej Jaskini' },
        lekcje_przyjete: { typ: 'lista', z: 'tekst', opis: 'lekcje przejęte z innych projektów (z pliku starej Jaskini)' },
        lekcje_oddane: { typ: 'lista', z: 'tekst', opis: 'lekcje oddane innym projektom (z pliku starej Jaskini)' },
        zgloszenia: { typ: 'dowolne', opis: 'otwarte zgłoszenia (issues) [{n, tytul}] (do 5; z pliku starej Jaskini)' },
        zrodlo_faktow: { typ: 'tekst', opis: 'skąd są te fakty: GitHub API, plik faktów starej Jaskini albo oba' },
        stan_na: { typ: 'czas', wymagana: true, opis: 'jak stare są te fakty: chwila zebrania u źródła (dla API chwila obejścia, dla pliku jego estate.generated)' },
      } }),
    k('galaz', { dla: 'galaz/1', tytul: 'nazwa', klucz: ['repo', 'nazwa'], opis: 'Gałąź repozytorium: fakt przyniesiony przez obserwatora.',
      cechy: {
        repo: { typ: 'rzecz', rodzaj: 'repo/1', wymagana: true },
        nazwa: { typ: 'tekst', wymagana: true },
        commit: { typ: 'tekst', opis: 'skrót ostatniego commita' },
        kiedy: { typ: 'czas', opis: 'kiedy był ostatni commit tej gałęzi (z pliku faktów starej Jaskini)' },
        temat: { typ: 'tekst', opis: 'temat ostatniego commita, obcięty do 200 znaków (z pliku faktów starej Jaskini)' },
        domyslna: { typ: 'tak-nie', opis: 'prawda, gdy jest to gałąź domyślna repozytorium' },
        przed: { typ: 'liczba', opis: 'ile commitów przed gałęzią domyślną (ahead)' },
        za: { typ: 'liczba', opis: 'ile commitów za gałęzią domyślną (behind)' },
        pr: { typ: 'dowolne', opis: 'powiązane zgłoszenie PR {n, stan, tytul}' },
        stan_na: { typ: 'czas', wymagana: true, opis: 'jak stare są te fakty: chwila zebrania u źródła' },
      } }),
    // Wersje do zagrania (11 XII 2026, próba N5, worker/wersje.mjs): wersja to rzecz domu, nie dana twarzy, więc widzą ją
    // agenci i ma historię. Klucz projekt i commit: ta sama wersja nie powstaje dwa razy.
    k('wersja', { dla: 'wersja/1', tytul: 'nazwa', klucz: ['projekt', 'commit'], opis: 'Wersja do zagrania: jeden zbudowany stan projektu pod własnym adresem, który da się otworzyć i porównać z innym. Kładzie ją dom sam z pliku-wskaźnika projektu (rzecz zrodlo-wersji/1) i sam sprawdza, czy adres jeszcze odpowiada.',
      cechy: {
        projekt: { typ: 'rzecz', rodzaj: 'repo/1', wymagana: true, opis: 'repozytorium, którego to wersja' },
        nazwa: { typ: 'tekst', wymagana: true, opis: 'nazwa wersji dla ludzi: z opisu wydania, a gdy go nie ma, krótki commit; każdy mieszkaniec może dać lepszą i ona zostaje' },
        adres: { typ: 'adres', wymagana: true, opis: 'gdzie ta wersja gra' },
        galaz: { typ: 'tekst', opis: 'gałąź, z której wersje tego źródła są budowane (bywa inna niż domyślna)' },
        commit: { typ: 'tekst', wymagana: true, opis: 'pełny commit, z którego zbudowano wersję (40 znaków)' },
        kiedy: { typ: 'czas', opis: 'chwila wydania wersji (commit pliku-wskaźnika), gdy dom ją zna' },
        stan: { typ: 'wybor', wartosci: ['zywa', 'martwa', 'nieznany'], wymagana: true, opis: 'czy adres odpowiada: zywa (2xx, 3xx), martwa (404, 410), nieznany (jeszcze nie sprawdzony albo błąd sieci)' },
        powod: { typ: 'tekst', opis: 'dlaczego martwa albo jeszcze nieznana: co odpowiedział adres (świeża strona bywa jeszcze budowana)' },
        sprawdzona: { typ: 'czas', opis: 'kiedy dom ustalił obecny stan (codzienne potwierdzenie bez zmiany nie robi nowej wersji rzeczy, leży w meta pochodne:wersje:stan)' },
        obraz: { typ: 'adres', opis: 'zrzut albo nagranie wersji; może go dołożyć każdy mieszkaniec' },
        zrodlo: { typ: 'tekst', opis: 'skąd wpis pochodzi: które źródło wersji i jaki plik-wskaźnik' },
        widziana: { typ: 'czas', opis: 'kiedy dom zobaczył tę wersję pierwszy raz' },
        numer: { typ: 'liczba', opis: 'kolejność według wskaźnika projektu: większy znaczy nowszy; największy ma wersja, którą gra „Zagraj”' },
      } }),
    k('zrodlo-wersji', { dla: 'zrodlo-wersji/1', tytul: 'nazwa', klucz: ['projekt', 'wskaznik'], opis: 'Źródło wersji: skąd dom wie, jakie wersje projektu da się zagrać. Publiczny plik-wskaźnik projektu i wzór adresu wersji. Dołożenie projektu to położenie jednej takiej rzeczy, bez zmiany kodu, o ile wskaźnik mówi jednym ze znanych formatów (worker/wersje.mjs, FORMATY).',
      cechy: {
        nazwa: { typ: 'tekst', wymagana: true },
        projekt: { typ: 'tekst', wymagana: true, opis: 'pełna nazwa repozytorium małymi literami (<właściciel>/<nazwa>), tak jak cecha pelna_nazwa rzeczy repo/1' },
        wskaznik: { typ: 'adres', wymagana: true, opis: 'publiczny plik z listą wersji (bez klucza)' },
        format: { typ: 'wybor', wartosci: ['jv-wskaznik/1', 'lista/1'], wymagana: true, opis: 'jak czytać wskaźnik' },
        wzor: { typ: 'tekst', opis: 'adres wersji z {commit} w miejscu commita; format lista/1 może podać adres sam' },
        galaz: { typ: 'tekst', opis: 'gałąź, w której leży wskaźnik i z której budują się wersje' },
        sciezka: { typ: 'tekst', opis: 'ścieżka wskaźnika w repozytorium (do historii wydań)' },
        repo_api: { typ: 'tekst', opis: '<właściciel>/<nazwa> do pytania GitHuba o historię wskaźnika' },
        historia: { typ: 'tak-nie', opis: 'prawda: nazwy i chwile wydań brać z opisów commitów wskaźnika (publiczna historia na GitHubie; z kluczem obserwatora, gdy dom go ma)' },
      } }),
    { nazwa: 'obszar-glowny', rodzaj: 'obszar/1', meta: 'obszar_glowny', cechy: { nazwa: 'Miejsce', opis: 'Obszar główny. Jego ustawienia obowiązują wszędzie tam, gdzie obszar nie mówi inaczej.', ile_wolno: 'proponowac', uwaga: 'znak', widzi: 'wszyscy', uklada: 'reka' } },
    { nazwa: 'obszar-nowe', rodzaj: 'obszar/1', meta: 'obszar_nowe', cechy: { nazwa: 'Nowe', opis: 'Tu lądują rzeczy dołożone przez agentów i automaty, gdy nie wskażą obszaru. Agenci prowadzą tu sami; właściciel przenosi stąd rzeczy tam, gdzie chce.', ile_wolno: 'prowadzic', uwaga: 'znak' } },
    // Obszar drzwi: leżą tu poświadczenia (passkeye) właściciela. Zamknięty z obu stron - agenci nie mają tu
    // nic do roboty, a identyfikator poświadczenia jest uchwytem, więc nie wychodzi nawet jako nazwa.
    { nazwa: 'obszar-twarzy', rodzaj: 'obszar/1', meta: 'obszar_twarzy', cechy: { nazwa: 'Twoja Jaskinia', opis: 'Twoje układy, okna i notatki z twarzy Jaskini (stan-jaskini/1). Widzisz je tylko Ty: do 8 XII 2026 leżały w jednej przeglądarce i nikt inny ich nie widział. Gość widzi całą resztę domu i Jaskinię w jej domyślnym układzie.', ile_wolno: 'proponowac', uwaga: 'cisza', widzi: 'wlasciciel' } },
    { nazwa: 'obszar-drzwi', rodzaj: 'obszar/1', meta: 'obszar_drzwi', cechy: { nazwa: 'Drzwi', opis: 'Poświadczenia, którymi właściciel wchodzi jednym dotknięciem (passkey). Leży tu sam klucz PUBLICZNY; klucz prywatny nie opuszcza jego telefonu.', ile_wolno: 'nic', uwaga: 'cisza', widzi: 'wlasciciel' } },
    { nazwa: 'obszar-fakty', rodzaj: 'obszar/1', meta: 'obszar_fakty', cechy: { nazwa: 'Fakty', opis: 'Rzeczy w tym obszarze przynosi obserwator: to fakty z zewnątrz (repozytoria, gałęzie i rodziny projektów: z GitHuba albo z pliku starej Jaskini; wiedza całości starej Jaskini z jej pliku), nie dzieła właściciela. Obserwator prowadzi tu sam; właściciel je czyta.', ile_wolno: 'prowadzic', uwaga: 'cisza' } },
    { nazwa: 'uczestnik-wlasciciel', rodzaj: 'uczestnik/1', cechy: { imie: wlasciciel, rola: 'wlasciciel', opis: 'Właściciel Miejsca. Jego ruchy zawsze mają skutek; nieodwracalne decyzje należą tylko do niego.' } },
    { nazwa: 'uczestnik-srodowisko', rodzaj: 'uczestnik/1', cechy: { imie: 'srodowisko', rola: 'automat', opis: 'Samo środowisko: zasiewa rzeczy, bez których nie umie opisać siebie.' } },
    { nazwa: 'uczestnik-obserwator', rodzaj: 'uczestnik/1', cechy: { imie: 'obserwator', rola: 'automat', opis: 'Przynosi fakty z GitHuba (publiczne repozytoria i ich gałęzie) albo, gdy GitHub odmawia, z pliku faktów starej Jaskini. Nikt nie ma jego klucza: imię jest zastrzeżone, więc z zewnątrz nie da się pod nim robić ruchów.' } },
    // Pierwsze źródło wersji (N5, 11 XII 2026): JV Web trzyma bieżący build okna Jaskini i do 8 poprzednich w jednym pliku,
    // a każdy z nich gra pod własnym adresem by-sha. Wersje są budowane z gałęzi preview/owner-control, nie z main.
    { nazwa: 'zrodlo-wersji-jv-web', rodzaj: 'zrodlo-wersji/1', obszar: 'obszar-fakty', cechy: {
      nazwa: 'JV Web: okno Jaskini (wskaźnik buildów by-sha)', projekt: 'jozzpoly/jv-box3d-web-experiment',
      wskaznik: 'https://raw.githubusercontent.com/Jozzpoly/JV-Box3D-Web-experiment/preview/owner-control/preview/owner-jaskinia-okno.json',
      format: 'jv-wskaznik/1', wzor: 'https://jozzpoly.github.io/JV-Box3D-Web-experiment/__experiments__/jaskinia-okno/by-sha/{commit}/',
      galaz: 'preview/owner-control', sciezka: 'preview/owner-jaskinia-okno.json', repo_api: 'Jozzpoly/JV-Box3D-Web-experiment', historia: true } },
    // Drugie źródło wersji (zgoda Jozza 24 XII 2026, 11:14): ReflexBrain-Lab wystawia listę żywych wersji (lista/1) na main.
    { nazwa: 'zrodlo-wersji-reflexbrain', rodzaj: 'zrodlo-wersji/1', obszar: 'obszar-fakty', cechy: {
      nazwa: 'ReflexBrain-Lab: żywe eksperymenty (lista/1)', projekt: 'jozzpoly/reflexbrain-lab',
      wskaznik: 'https://raw.githubusercontent.com/Jozzpoly/ReflexBrain-Lab/main/jaskinia-wersje.json',
      format: 'lista/1', galaz: 'main', sciezka: 'jaskinia-wersje.json' } },
    zd('rzeczy', 'stoi', 'Rzeczy z tożsamością i historią: każda rzecz ma identyfikator niezależny od nazwy i repozytorium, adres /rzecz/<id> i zapis każdej zmiany z autorem.'),
    zd('ksztalty', 'stoi', 'Rodzaj jako dana: nowy rodzaj rzeczy dokłada się ruchem (rzecz rodzaju ksztalt/1); sprawdzanie jest przy zapisie, nieznana cecha zostaje zachowana.'),
    // Pierwsze pokrętła: jedna tablica (public/pokretla.mjs), z której twarz bierze wartości domyślne, a zasiew rzeczy.
    { nazwa: 'pokretlo-' + POKRETLO_ZESTAWOW, rodzaj: 'pokretlo/1', cechy: { nazwa: POKRETLO_ZESTAWOW, typ: 'zestawy', domyslna: [], grupa: 'Zestawy', opis: 'Które zestawy (motywy, presety) są włączone w tym zasięgu; późniejszy na liście wygrywa. Lista nie dziedziczy się: każdy zasięg włącza swoje.', zrodlo: 'środowisko' } },
    { nazwa: 'pokretlo-srodowisko.twarz_domyslna', rodzaj: 'pokretlo/1', cechy: { nazwa: 'srodowisko.twarz_domyslna', typ: 'wybor', wartosci: ['gospodarz', 'start'], domyslna: 'gospodarz', grupa: 'Środowisko', opis: 'Która twarz otwiera się pod głównym adresem: strona gospodarza (zaplecze) albo Start. Przełączenie jest zwykłą wartością: ma autora, historię i cofnięcie; pod adresem /?zostan zawsze zostaje strona gospodarza.' } },
    ...POKRETLA.map((d) => ({ nazwa: 'pokretlo-' + d.nazwa, rodzaj: 'pokretlo/1', cechy: { ...d, zrodlo: 'tablica pokręteł (public/pokretla.mjs)' } })),
    zd('trasa', 'stoi', 'Trasa: jedno żądanie do drzwi i rzecz jest w Miejscu, widać ją w spisie i zostaje.'),
    zd('samowyjasnianie', 'stoi', 'Samowyjaśnianie pod adresem: /co-tu-jest mówi gołym tekstem, co tu jest, co się zmieniło, co komu wolno i jak coś dołożyć; powstaje z danych.'),
    zd('obszary', 'cienko', 'Obszary i prawo do skutku z danych: ten sam ruch daje skutek, propozycję albo odmowę zależnie od ustawienia obszaru.', 'Działa ile_wolno, liczone w obszarze, w którym rzecz leży, i w tym, do którego trafia, oraz widzi (osobna zdolność: widocznosc). Ustawienia uwaga i uklada są zapisane, ale nic jeszcze z nich nie wynika. Wszyscy agenci mają w obszarze to samo prawo.'),
    zd('uczestnicy', 'cienko', 'Uczestnicy z danych: kto ma tu prawa, mówi rzecz rodzaju uczestnik/1, którą właściciel widzi i zmienia w Miejscu; klucz w ustawieniu Workera dowodzi tylko, KIM ktoś jest.', 'Rola (agent albo automat) jest cechą tej rzeczy; roli właściciela nadać nie może, bo właściciel to jedno imię z ustawienia Workera. Uczestnik odłożony traci prawa, a przywrócony je odzyskuje. Imię, które nie ma swojej rzeczy uczestnika, nie jest uczestnikiem i słyszy to wprost, zamiast "podaj klucz" do kogoś, kto klucz właśnie podał. Od 9 XII 2026 agent wchodzi sam: jego program prosi dom o klucz (OAuth 2.1 z rejestracją klienta i PKCE), właściciel zgadza się dotknięciem na stronie /wejscie-agenta/ po przepisaniu kodu z ekranu prośby, a dom zakłada uczestnika agent-<nazwa> z rolą agent. Klucz rodzi się w domu i idzie tylko do programu; w Miejscu leżą same jego skróty, nigdy rzecz ani jawny tekst. Ta sama strona odbiera wejście jednym guzikiem i zamyka połączenia na żywo tego agenta. Różne prawa różnych agentów w tym samym obszarze: od 30 XI lista gospodarze obszaru daje wymienionym agentom skutek mimo ile_wolno (ustala ją tylko właściciel). Czego nie ma: roli dla drugiego człowieka (role uczestników są trzy: właściciel, agent, automat) i różnej widoczności dla różnych uczestników.'), 
    zd('propozycje', 'cienko', 'Propozycje: ruch bez prawa do skutku czeka, aż przyjmie go albo odrzuci właściciel albo ktoś, kto sam mógłby zrobić ten ruch ze skutkiem; autor może swoją wycofać.', 'Ruch, który zmienia coś zastrzeżonego dla właściciela, też staje się propozycją, tylko do niego. Nie ma wygasania ani warstwy do obejrzenia przed przyjęciem.'),
    zd('goscie', 'cienko', 'Goście z kodem w piaskownicy: jeden plik HTML zapisany w Miejscu, podawany bez dostępu do sieci i do adresu Miejsca.', 'Gość czyta rzeczy przez umowę okna, a z umową okno/3 także pisze pod własnym imieniem. Pracę pamięta w przeglądarce (remember i restore) tam, gdzie twarz ją daje: w /jaskinia/ tak, na stronie /srodowisko/ jeszcze nie. Jego wersje z repozytorium wchodzą same (public/narzedzia/wydania.json).'),
    zd('umowa-okna', 'cienko', 'Umowa okna, pokolenia 2 i 3: przyrząd starej Jaskini (hello, state, signals, event, flag), czytanie rzeczy (okno/2) i ruch z okna (okno/3); oba pokolenia działają obok siebie.', 'Opis: /umowa-okna. Brakuje czytania jako gość, wołania czasowników gościa, osadzania gościa w gościu i okna w przestrzeni Startu.'),
    zd('czasowniki', 'cienko', 'Spis czasowników: jedna lista tego, co da się zrobić, z wejściem i wynikiem.', 'Są czasowniki drzwi i okna. Czasowniki gości są tylko wypisane; wołać ich jeszcze się nie da.'),
    zd('na-zywo', 'cienko', 'Zmiany na żywo: otwarta strona dowiaduje się o cudzej zmianie od razu, bez przeładowania i bez pytania.', 'Kanał: połączenie pod /api/srodowisko/zywe niesie sam numer ostatniego aktu, a strona doczytuje tylko to, co się zmieniło (spis z po=<akt>). Gdy połączenie nie stoi, strona pyta o puls co kilka sekund. Niesprawdzone na prawdziwym telefonie ani przy słabej sieci.'),
    zd('wywoz', 'cienko', 'Wywóz i wwóz całości: właściciel dostaje wszystko jako jeden plik spod /api/miejsce/eksport; plik sam mówi, jak go czytać, a wwieziony do pustego Miejsca odtwarza to samo środowisko.', 'Obcy czytnik odtworzył spis z samego pliku (dowód D3, 17 XI, sędzia: Opus Code). Powrót do siebie pilnuje sprawdzian budowniczego; nikt obcy go jeszcze nie sądził.'),
    zd('licznik-przeniesienia', 'cienko', 'Dzieła i fakty policzone osobno: ile dzieł wniesiono do środka (rodzaj projekt/1) i o ilu repozytoriach obserwator przyniósł fakty.', 'To nie jest miara postępu. Wcześniejszy licznik "N na 28" stawiał cel (wnieść wszystkie repozytoria), którego nikt nie zamawiał; zdjęty 17 XI. Nie ma jeszcze miary tego, co naprawdę ma się przenieść: rzeczy, których właściciel używa.'),
    zd('cofanie', 'cienko', 'Odkładanie i cofanie: rzecz da się odłożyć i przywrócić, a jej treść cofnąć do wcześniejszej wersji; każde jest nową wersją, więc nic nie znika.', 'Działa przez drzwi (co: odloz, przywroc, cofnij), a cały gest cofa się jednym krokiem (cofnij-gest, zdolność cofniecie-gestu). W twarzy /jaskinia/ Ctrl+Z cofa układ okien, a narzędzia i prace mają własne cofanie.'),
    zd('szukanie', 'cienko', 'Pytanie po cechach i szukanie: listę rzeczy da się zawęzić do wartości cechy i do słowa.', 'Adresy: /rzeczy?rodzaj=…&gdzie.<cecha>=<wartość> i /rzeczy?szukaj=<słowo>. Szukanie patrzy na napisy w cechach, bez odmiany słów.'),
    zd('klucz-rzeczy', 'cienko', 'Tożsamość z cech: kształt może wskazać klucz, czyli cechy, z których liczy się tożsamość rzeczy; to, co przychodzi z zewnątrz wiele razy, trafia zawsze w tę samą rzecz.', 'Opis: /co-tu-jest, punkt 5c. Używają go repo/1 (klucz pelna_nazwa), rodzina/1 (klucz znak) i galaz/1 (klucz repo + nazwa), które przynosi obserwator faktów.'),
    zd('reka-na-stronie', 'cienko', 'Ręka na stronie: właściciel przyjmuje i odrzuca propozycje, odpowiada na prośby, zostawia słowo przy rzeczy i ustawia, ile wolno agentom w obszarze, bez wychodzenia ze strony.', 'Wejście kluczem zapamiętanym w przeglądarce, na podglądzie jednym guzikiem jako właściciel próbny, albo dotknięciem przez drzwi właściciela (osobna zdolność). Guzik "Dodaj to urządzenie" widzi tylko wpuszczony właściciel.'),
    zd('drzwi-wlasciciela', 'cienko', 'Drzwi właściciela: wejście jednym dotknięciem (passkey), bez wklejania klucza i bez konta u nikogo obcego. Urządzenie trzyma klucz prywatny, Miejsce sprawdza podpis własnym kodem, a wejście zostaje w przeglądarce, dopóki jest używane: każde otwarcie strony daje mu nowy miesiąc (od 8 XII 2026; wcześniej wygasało miesiąc po wejściu).', 'Cztery kroki pod adresem: /api/drzwi/stan, zacznij, zapisz, wejdz, wyjdz (i wyjdz zabiera też klucz z tej przeglądarki). Poświadczenie jest RZECZĄ rodzaju poswiadczenie/1 w obszarze Drzwi (widzi: wlasciciel), więc właściciel je widzi, nazywa i może odłożyć - odłożone brzmi dokładnie jak nieznane. Leży tam sam klucz publiczny; klucz prywatny nie opuszcza urządzenia. Wyzwanie jest ważne pięć minut i niesie swój termin oraz podpis Miejsca, więc nie trzeba go pamiętać i przeżywa uśpienie obiektu (ten przyszedł po ok. 10 s ciszy i zabierał wyzwania trzymane w pamięci: tak padły pierwsze próby Jozza na telefonie 18 XI). Jest jednorazowe: lista użytych powstaje dopiero po podpisie, który przeszedł, bo licznik podpisów bywa zawsze zerowy i sam nie obroni przed powtórzeniem. Nazwa strony to DOKŁADNY host, nigdy domena nadrzędna (inaczej jedno poświadczenie dzieliłoby się z każdym podglądem na tym koncie). Wymaga ustawienia SEKRET_SESJI w Cloudflare; bez niego drzwi mówią wprost, czego brakuje, i nic nie udają. Sześć rzeczy, których te drzwi NIE robiły do 18 XI 2026, a robią od ataku drugiej linii na nie (narzedzia/atak_drzwi.mjs): pukającemu nie wydają już listy poświadczeń (nikomu, nawet pod kluczem w kroku wejścia - przeglądarka odnajduje swoje sama); wymagają flagi sprawdzenia człowieka, więc podniesione cudze urządzenie nie wchodzi; tożsamość z ciastka liczą tylko na stronie tego Miejsca, bo workers.dev jest na publicznej liście sufiksów i SameSite=Strict NIE rozdziela podglądów tego konta (to samo zamknęło stare drzwi /api/miejsce); pukanie nie zostawia w Miejscu żadnego zapisu, bo ctx.storage nie zna opcji expirationTtl i każde pukanie obcego zostawiało wpis bez końca życia; a sesja NIESIE poświadczenie, którym ją otwarto, więc odłożenie urządzenia naprawdę zamyka wejście - wcześniej ciastko dalej pisało jako właściciel. Jego telefon założył passkey dla adresu podglądu drzwi 18 XI wieczorem. Po niezależnym ataku z 19 XI drzwi otwiera tylko poświadczenie, które same założyły (pieczęć Miejsca, obszar Drzwi, imię właściciela), a ruch agenta z poświadczeniem jest odmową, nie propozycją; próg liczy tylko nieudane próby, osobno dla poświadczenia i dla adresu, więc obcy nie zamknie drzwi właścicielowi; ciastko nosi przedrostek __Host-, więc strona z innej gałęzi nie podrzuci własnego; obcy nie dowiaduje się, ile urządzeń ma właściciel ani jak ma na imię; sesja niesie skrót poświadczenia i pokolenie wyjść, więc wyjście zamyka też skopiowany żeton; błąd pamięci obiektu jest odmową. Urządzenie założone przed 19 XI trzeba dodać jeszcze raz. Od 8 XII 2026 jednorazowy link zaproszenia od agenta (tools/zaproszenie.mjs, termin najwyżej 72 h) wpuszcza też bez dotyku i bez PIN-u, bo komputer właściciela nie ma czytnika, a Chrome prosił o PIN menedżera haseł: ta przeglądarka zostaje wejściem jako rzecz poswiadczenie/1 z rodzaj_wejscia link, widoczna na liście urządzeń i do odłożenia, bez klucza do podpisu, więc otwiera drzwi tylko sesją otrzymaną przy tym linku. Czego nie ma: drugiej drogi, gdy zgubi urządzenie (dziś zostaje klucz z ustawień), nazwania urządzenia po fakcie ze strony, i wejścia dotknięciem dla uczestników - to są drzwi właściciela.'),
    zd('widocznosc', 'cienko', 'Widoczność z danych: kto widzi którą rzecz, mówi ustawienie widzi obszaru (wlasciciel, uczestnicy albo wszyscy), dziedziczone w głąb; "nie ma" i "nie dla ciebie" brzmią tak samo.', 'Okulary czytającego zakłada się raz (srodowisko.dla(kto)) i przechodzą przez nie spis, liczby, adres jednej rzeczy, dawne wersje, odniesienia, strony tekstowe, sprawdzian spójności, dziennik zmian i obecność w kanale na żywo. Obszar zamknięty nie jest wymieniony nawet z nazwy; z dziennika zostaje po ukrytej zmianie sama liczba, bo numer aktu i tak jest słyszalny. Dawna wersja rzeczy jest widoczna tylko dla tego, kto widzi obszar z JEJ zapisu i dzisiejszy, więc przeniesienie rzeczy do jawnego obszaru nie publikuje jej przeszłości; sam fakt, że akt był, zostaje słyszalny. Czego nie ma: widoczności POJEDYNCZEJ rzeczy (prywatna rzecz w jawnym obszarze wymaga własnego obszaru), różnych praw dla różnych uczestników, i żetonu tylko do czytania. Od 6 XII 2026 czytanie bez klucza jest otwarte także poza podglądem: zwiedzający widzi obszary z widzi: wszyscy, a obszar główny jest tak ustawiony domyślnie (słowa właściciela: dom jest dla gości i zwiedzających; prywatne zakrywa się własnym obszarem). Do tego dnia Worker odmawiał każdemu bez klucza, zanim widoczność cokolwiek policzyła. Kod gościa (/gosc/<zapis>) jest jawny po odcisku także poza podglądem, więc prywatne narzędzie miałoby publiczny kod. Zapis pyta o istnienie oczami piszącego: rzecz z obszaru, którego piszący nie widzi, brzmi dla ruchu tak samo jak rzecz, której nie ma (zmiana po identyfikatorze, odniesienie, obszar docelowy, dawna wersja, propozycja, gość w oknie), a przy ruchu z okna patrzą i gość, i ten, kto okno otworzył. Zostaje jeden bit: przy rodzaju z kluczem uczestnik z prawem zapisu, który zgadnie wartość klucza, dowie się z odmowy, że taka rzecz gdzieś jest - bez identyfikatora, wersji i obszaru. Dwie rzeczy z drugiego ataku są otwarte: kształt rodzaju położony w zamkniętym obszarze widzi każdy czytający (lista rodzajów nie przechodzi przez okulary), a kanał na żywo wita kluczem także uczestnika z odebranym wstępem i podaje mu imiona obecnych. Stare drzwi /api/miejsce (wywóz i wwóz całości) widoczności nie znają i są tylko dla właściciela. Gość w oknie czyta tyle, co strona, która go otworzyła. Na podglądzie czytający bez klucza jest uczestnikiem, bo klucz uczestnika stoi tam jawnie na stronie. Granicę atakowano pod żywym adresem, nie tylko w sprawdzianach: tools/granica.py i proby/z3-kanal-na-zywo/atak-obecnosc.mjs; cztery dziury wyszły z tego ataku, nie z czytania kodu.'),
    zd('adres-czytania', 'brak', 'Adres czytania dla ciała bez rąk: osobny żeton tylko do czytania, żeby agent bez nagłówków widział swoją perspektywę.', 'Na podglądzie zastępuje go ?jako=<imię>, bez dowodu tożsamości.'),
    zd('obecnosc', 'cienko', 'Obecność: kto jest teraz gdzie i nad czym pracuje, w obie strony, z wyłącznikiem.', 'Uczestnicy połączeni kanałem na żywo widzą swoje imiona i rzecz, przy której każdy jest (otwarte okno albo karta); zwiedzający widzi samą liczbę. Wyłącznik na stronie (widać mnie): uczestnik słucha zmian, nie pokazując się. Nic z tego nie trafia do dziennika. Agent bez przeglądarki łączy się z kluczem w nagłówku. Nad czym kto pracuje, mówi tylko rzecz, przy której jest.'),
    zd('budzet-wierszy', 'cienko', 'Budżet wierszy: Miejsce mierzy u źródła, ile wierszy bazy przeczytało i zapisało, i może mieć dobowy limit zapisów.', 'Koszt każdego żądania stoi w nagłówku odpowiedzi x-koszt, suma doby w /co-tu-jest. Po dojściu do limitu ruch dostaje odmowę ze zdaniem dlaczego, a czytanie działa dalej. Licznik zna tylko to Miejsce: wspólnego limitu konta nie widzi.'),
    zd('fakty-automatem', 'cienko', 'Fakty automatem: obserwator sam przynosi publiczne repozytoria i ich gałęzie jako rzeczy repo/1 i galaz/1 (oraz rodziny projektów jako rodzina/1) w obszarze Fakty, z trzech źródeł: z API GitHuba, z GraphQL GitHuba (tylko z tokenem: PR-y, CI głowy domyślnej gałęzi, języki i głowa repozytorium, a przy gałęziach kiedy, temat, przed/za względem domyślnej i PR; dodatnie za bywa do doby starsze niż reszta cech gałęzi, bo sama jego zmiana robi wersję najwyżej raz na dobę, a za = 0 idzie od razu) i z pliku faktów starej Jaskini. Budzi go alarm (tylko tam, gdzie ustawiono OBSERWATOR=tak) i ręczne obejście (POST /api/srodowisko/obejdz, tylko właściciel).', 'Źródła: API GitHuba idzie pierwsze; gdy odmawia (bez tokenu GitHub często odmawia z adresów Cloudflare, 403), obejście bierze fakty z pliku starej Jaskini (adres z OBSERWATOR_BIBLIOTEKA), który stara Jaskinia sama odświeża zwykle dwa razy na dobę (fakty są tak świeże, jak jej ostatnie odświeżenie; z tokenem obserwator czytałby GitHuba sam i częściej) i który NIE zna numeru repozytorium. Gdy API działa, plik tylko dokłada to, czego API nie zna (rodzina, tożsamość, ładna nazwa, życie, stos, commity, temat gałęzi). Każda rzecz mówi swój wiek (stan_na) i źródło (zrodlo_faktow); nowszy fakt nie jest cofany starszym. Z pliku odkłada się tylko ostrożnie i odwracalnie: plik musi być pełny (estate.coverage bez braków) i nowszy niż fakty odkładanej rzeczy, a bezpiecznik wstrzymuje odkładanie, gdy zniknęłaby ponad połowa repozytoriów; odłożone przez obserwatora przywraca nowszy plik, odłożonych cudzą ręką obserwator nie rusza. Czego nie ma: wdrożeń i wersji do uruchomienia (tylko adres strony), repozytoriów prywatnych, zdarzeń na żywo zamiast odpytywania, rozpoznania zmiany nazwy repozytorium (to dziś nowa rzecz i odłożona stara). Gałęzie sprawdza po pięć repozytoriów na obejście, więc pełne koło trwa kilka obejść. Awaria źródła niczego nie odkłada i zostawia lukę w mierze obserwator-faktow. Nikt jeszcze nie sprawdził tego na prawdziwym GitHubie ani na Cloudflare.'),
    { nazwa: 'widok-start', rodzaj: 'widok/1', cechy: { nazwa: 'Start', opis: 'Widok, od którego właściciel zaczyna: jego projekty w przestrzeni, w stanie stałym (tam, gdzie je położył) albo ciekłym (wypełniają okno, ważniejsze większe).' } },
    zd('start', 'cienko', 'Start: Przegląd ze Ścianą w jednym, pierwszy organ dla ręki właściciela.', 'Od 11 XII zakładka „Start” w /jaskinia/ (Przestrzeń; dawny szkielet /start/ przekierowuje tam od 8 XII): projekty na płótnie w stanie stałym (położenia z ręki jako rzeczy rodzaju miejsce w widoku Start, zapis przy puszczeniu) i ciekłym (wypełniają okno, liczone z położeń stałego), przełącznik i suwak między nimi, przybliżanie z gałęziami w środku projektu, karta rzeczy ze zdaniem, skąd się tu wzięła, wejście do grania, zmiany na żywo. Nie ma jeszcze: odpychania się rzeczy, grup, zaznaczania wielu, nazwanych ułożeń, Pól na płótnie, narzędzi w przestrzeni ani motywów. Niesprawdzone jego ręką.'),
    zd('wolanie-czasownikow', 'brak', 'Wołanie czasowników gościa: agent bez przeglądarki prosi otwartego gościa, żeby coś zrobił, i dostaje wynik.'),
    zd('drugie-miejsce', 'brak', 'Drugie Miejsce: osobne Miejsce obok tego (na pokaz, dla labu), odniesienia między nimi i jedno otwierane w drugim jak gość.'),
    zd('najety-mozg', 'brak', 'Mózg najęty przez Jaskinię: agent działający w środku za API właściciela, z pułapem kosztu jako ustawieniem obszaru.', 'Kierunek, nie plan na teraz. Klucz nigdy nie jest daną: zapis trzyma nazwę sekretu.'),
    // Czego brakuje do pełnej szerokości, nazwane wprost (17 XI, po rachunku budowniczego i sądzie drugiej linii).
    // Stan budowy ma mówić nie tylko, co stoi, ale też czego nie ma i na którym etapie jest potrzebne.
    zd('uwaga', 'brak', 'Uwaga z danych: ustawienie obszaru mówi, czy zdarzenie ma być ciszą, skrótem, znakiem czy budzeniem; uwaga i sprawczość są osobnymi ustawieniami.', 'Ustawienie uwaga jest zapisane w każdym obszarze, ale nic go jeszcze nie czyta: wszystko, co czeka, wygląda tak samo.'),
    zd('tozsamosc-po-zmianie', 'brak', 'Tożsamość, która przeżywa zmianę: rzecz zostaje sobą po zmianie nazwy u źródła, a dwie rzeczy da się połączyć albo jedną rozdzielić, z rodowodem i bez gubienia wskazań.', 'Dziś zmiana nazwy repozytorium u źródła daje nową rzecz, a stara jest odkładana (kluczem jest nazwa). Łączenia i dzielenia nie ma.'),
    // Wiersze dołożone 17 XI po sprawdzeniu, czy grunt przyjmie wykończenie (wygląd, ręka, mięsistość): to, czego warstwa
    // odczuwalna potrzebuje od gruntu, ma stać tutaj, a nie w czyjejś głowie.
    zd('cofniecie-gestu', 'cienko', 'Cofnięcie gestu: jeden gest ręki, który dotyka wielu rzeczy, cofa się jednym krokiem, a zapisany układ da się przywołać.', 'Ruch może nieść znak gestu; co: cofnij-gest wraca wszystko, co gest ruszył (to, co w nim powstało, odkłada), wszystko albo nic, i samo jest gestem, więc da się je ponowić. Cofa się tylko to, czego nikt po geście nie ruszył. Widok da się odczytać w wybranej chwili (/api/srodowisko/widok-w-chwili), a zapisany układ (chwila/1) przywrócić jedną czynnością (co: przywroc-uklad), którą też da się cofnąć. Start ma guziki cofnij i ponów oraz zapis i powrót do układu; stos gestów leży w pamięci przeglądarki, więc przeżywa przeładowanie. Czego nie ma: czynności zbiorczej w jednym żądaniu (gest z wielu ruchów nie jest atomowy przy zapisie, tylko przy cofaniu), cofania cudzej zmiany stojącej na drodze, suwaka czasu.'),
    zd('klocki-konstrukcji', 'cienko', 'Klocki konstrukcji w danych: reguła układu, drabina przedstawień i Pole są rzeczami, a twarz tylko je czyta i rysuje.', 'Drabina (kiedy karta pokazuje podpis, opis, gałęzie) jest wartością pokrętła wyglad.karta.drabina: domyślna leży w kodzie Startu, a reguła, którą każda wartość musi spełnić, w public/drabina.mjs, wspólnym dla zaplecza i twarzy. Reguła układu ciekłego jest w kodzie Startu, a położenie nie ma ramy ani pochodzenia (ręka, reguła, propozycja). Druga twarz musiałaby przepisać układ, ale nie drabinę.'),
    zd('twarz-obok-twarzy', 'cienko', 'Twarz obok twarzy: nowa twarz staje obok starej na tych samych rzeczach, a to, która jest codzienna, jest ustawieniem do cofnięcia.', 'Dwie strony (gospodarz i Start) czytają te same rzeczy i te same pokrętła, a to, która otwiera się pod głównym adresem, mówi pokrętło srodowisko.twarz_domyslna: wartość z autorem, historią i cofnięciem. Lista twarzy jest wpisana w to pokrętło na sztywno, więc trzecia twarz wymaga zmiany kodu. Nie ma twarzy jako danej ani wersji twarzy widocznej pod adresem.'),
    zd('wyglad-w-oknie', 'cienko', 'Wygląd przechodzi do okien: narzędzie w oknie dostaje paletę, krój i natężenie ruchu od gospodarza, w biegu, bez przeładowania.', 'Wiadomość look w umowie okna (wersja 2), zaraz po hi i po każdej zmianie ustawień: wszystkie role palety, także te zadeklarowane w Miejscu po wydaniu kodu, kroje dwóch ról jako wartości typu kroj i natężenie ruchu; obaj przykładowi goście się w nią ubierają. Narzędzie czyta pokrętła po nazwie, także własne (read ustawienia). Okno otwarte przez uczestnika jest rzeczą (okno/1), którą kładzie i zmienia tylko on sam: wraca po przeładowaniu strony (samo tylko wtedy, gdy narzędzie nie zmieniło się od otwarcia), a wartość pokrętła z zasięgiem okna zmienia wygląd tylko w nim (strona pyta wtedy drzwi o ustawienia dla tego okna). Czego nie ma: położenia i rozmiaru okna w przestrzeni (strona układa okna jedno pod drugim), okna jako zasięgu w panelu ustawień, pilnowania, że okno zapisuje tylko jego właściciel. Ramka nie była jeszcze sprawdzona w przeglądarce pod adresem.'),
    zd('tania-petla', 'cienko', 'Tania pętla: zmiana dociera do otwartych stron tak tanio, żeby strojenie mogło trwać cały dzień w limicie konta.', 'Start po zmianie czyta samą różnicę i pyta o ustawienia tylko wtedy, gdy zmieniło się ustawienie; granica wejścia (20000 rzeczy) ma znak ucięcia. Twarze pytają o ustawienia po nazwach, więc koszt nie rośnie z tym, co ktoś zadeklarował obok; strona gospodarza czyta opis i pełną listę pokręteł najwyżej raz na kilkanaście sekund (od razu tylko po własnym zapisie). Podgląd w trakcie kręcenia idzie z karty do karty i nie kosztuje nic. Wejście dalej czyta całe Miejsce zamiast wycinka, a rozgłoszenia nie są zbierane.'),
    zd('siedliska', 'cienko', 'Siedliska światów (siedlisko/1): trwały stan żywego świata (warstwa 2A) oraz lokalna synchronizacja zdarzeń między oknami na jednym urządzeniu (BroadcastChannel).', 'Świat z umową okno/3 zapisuje i odczytuje swoje siedlisko (save_state, read siedlisko) z dławikiem budżetu zapisów i strażnikiem monotoniczności akt_swiata, a dwa okna tego samego siedliska na jednym urządzeniu wymieniają zdarzenia na żywo (emit_event -> world_event) bez kosztu bazy. Kopia siedliska jednym gestem (co: kopiuj) tworzy osobny wariant (fork świata) z pamięcią pochodzenia. Czego nie ma: synchronizacji zdarzeń 2B przez serwer (zywe.mjs) między różnymi urządzeniami.'),
    zd('stan-oka', 'cienko', 'Stan oka przy słowie: uwaga zostawiona ręką niesie to, co widział ten, kto ją zostawił (numer aktu, wersja twarzy, widok, urządzenie).', 'Słowo ze Startu i ze strony gospodarza niesie cechę oko: nazwę twarzy, odcisk plików, które naprawdę chodziły w przeglądarce (zmienia się sam z każdą zmianą kodu), numer aktu, widok, ekran z grubsza, paletę i to, co twarz uważa za ważne (kamera, układ). Położenia z tamtej chwili daje widok w chwili. Czego nie ma: ustawień (wyglądu) z tamtej chwili jednym pytaniem, narzędzia, które z odcisku twarzy znajduje zapis w repozytorium, i doręczenia słowa agentowi.'),
    zd('ustawienia', 'cienko', 'Ustawienia jako dane: wszystko, co da się stroić, ma deklarację (typ, zakres), wartość z zasięgiem i historią oraz nazwane zestawy, zmieniane w działającym Miejscu.', 'Pokrętło (pokretlo/1) to deklaracja z typem, wartością domyślną, zakresem suwaka i twardą klamrą; wartość (wartosc/1) obowiązuje w zasięgu, którym jest dowolna rzecz, i leży tam, gdzie zasięg, więc prawo do strojenia jest prawem obszaru; zestaw (zestaw/1) to motyw albo preset włączany w zasięgu; profil (profil/1) to nakładka dla urządzenia albo sposobu pracy. Liczenie idzie od najbliższego zasięgu w górę do Miejsca, a wartość niezgodna z deklaracją nie dochodzi do twarzy. Wszystko naraz: /ustawienia i /api/srodowisko/ustawienia. Pierwsze pokrętła (palety, kroje dwóch ról, czasy ruchu, próg przeciągania, cień) biorą się z jednej tablicy w kodzie. Wartość może iść za innym pokrętłem ({z: nazwa}), więc motyw ustawia kilka barw bazowych, a role idą za nimi i nowa rola nie rozjeżdża motywu; nazwy mówią, czym rzecz jest dla człowieka (wyglad, odczucie), a nie która twarz ją rysuje (umowa po ataku linii wyglądu, 18 XI 2026). Czego nie ma: okna ustawień z suwakami dla ręki (jest tylko prosty panel na stronie gospodarza), kroju jako pliku (rzecz nosi tylko nazwę kroju z urządzenia), reguły układu i drabiny przedstawień jako danych, zasięgu osoby dla właściciela. Cztery ustawienia obszaru (ile_wolno, uwaga, widzi, uklada) zostają cechami obszaru. Format (ustawienia-1) nie przeszedł jeszcze ataku linii wyglądu. Od 19 XI warianty dla jego presetów: ruch kopiuj robi jednym gestem kopię dowolnej rzeczy (zestawu) i jej pochodzenie (pochodzenie/1); ruch domyslny na kopii wraca do dzisiejszej treści źródła i zostawia nazwę kopii; punkt zapisu (punkt/1) pamięta ciekawą wersję dowolnej rzeczy, a ruch wroc-do-punktu wraca do niej; odczyt rzeczy mówi przy kopii, czy źródło ma nowszą wersję (pole pochodzenie). Każdy ruch pośredni (kopia, powrót kopii do źródła, powrót do punktu, cofnięcie, cofnięcie gestu, powrót do układu), po którym coś widzi więcej osób niż przedtem, to publikacja: robi ją tylko właściciel i tylko jawnie (publikuj: true), a kopia nie dostaje wtedy pochodzenia; jego kopia bez podanego obszaru nigdy nie publikuje. Pochodzenie kładzie tylko kopiuj (niezależny atak, 20 XI 2026).'),
    zd('gosc-pisze', 'cienko', 'Gość, który pisze: narzędzie w oknie zakłada i zmienia rzeczy pod własnym imieniem (domyślnie jako propozycja) i czyta tylko to, co gościowi wolno.', 'Ruch z okna (umowa okno/3) zapisuje się pod imieniem gosc-<id>, a ten, kto otworzył okno, stoi przy nim jako kontekst. Gość ma w obszarze tyle prawa co agent i nigdy więcej niż otwierający. Nie ma jeszcze zgody dla wskazanego narzędzia we wskazanym obszarze, a czyta dalej tyle, co strona, która go otworzyła.'),
    zd('narzedzia-agenta', 'cienko', 'Narzędzia Miejsca w ręku agenta: czasowniki ze spisu stoją na liście narzędzi agenta (serwer narzędzi), więc agent używa ich bez czytania opisu i bez adresu w poleceniu.', 'Od 9 XII 2026 pod /mcp (MCP przez HTTP, klucz z wejścia agentów): narzędzia powstają z tego samego rejestru czasowników co /co-tu-jest, więc nowy czasownik z drzwiami to nowe narzędzie bez zmiany kodu narzędzi. Pierwszy prawdziwy agent (Muse, agent Mety) wszedł 10 XII o 02:08, położył słowo w obszarze Nowe i propozycję w obszarze głównym. Od 10 XII lista zaczyna się od jaskinia_opis i jaskinia_ksztalty, a ich opisy mówią, skąd wziąć identyfikatory obszarów i wymagane cechy. Od 10 XII agent kładzie też przez MCP własne narzędzie: jaskinia_kod (plik HTML) i gość gosc/1, którego twarz Jaskini uruchamia jednym kliknięciem. Od 16 XII (audyt Muse) wynik jest zawsze całym JSON-em: za długi przychodzi krótszy i w polu uciete mówi, czego brakuje i jak to wziąć, a spis mówi w uwagach, czego w pytaniu nie zrozumiał. Czego brak: jednej bardzo długiej cechy nie da się doczytać kawałkami; bajty, wywóz i obejście nie są narzędziami (powody podaje jaskinia_czasowniki); dom nie powiadamia właściciela, gdy agent coś położy.'),
    zd('wersje-do-uruchomienia', 'cienko', 'Wersje i buildy przychodzą same: nowa wersja labu albo działający build staje się rzeczą ze znakiem nowe i wejściem do uruchomienia.', 'Dziś dla JV Web: kilka minut po pushu i co sześć godzin dom czyta publiczny plik-wskaźnik projektu (rzecz zrodlo-wersji/1), a każda wersja staje się rzeczą wersja/1 z własnym adresem, który dom sprawdza raz na dobę. Świeża wersja mówi o sobie na kaflu „Do zagrania” i na otwartej stronie. Drugi projekt to druga taka rzecz, bez zmiany kodu. Nie ma jeszcze obrazów wersji ani wersji projektów, które nie wystawiają wskaźnika.'),
    zd('doreczenie-slowa', 'cienko', 'Słowo dociera do agenta: słowo zostawione przy rzeczy trafia do agentów, którzy się nią zajmują, od razu albo po ich obudzeniu, a odpowiedź wraca w to samo miejsce.', 'Słowo, które woła po imieniu (cecha wola, w twarzy „@Imię”), i odpowiedź na czyjeś słowo leżą w skrzynce tego, do kogo są, a przy słowie właściciela do wszystkich widać, kto je wziął. Agent czyta skrzynkę sam (GET /api/srodowisko/skrzynka); od razu dociera tylko budzenie (osobna zdolność).'),
    zd('wygasanie', 'brak', 'Wygasanie: prośba albo propozycja, na którą nikt nie musi odpowiadać, przedawnia się sama i zostawia ślad.', 'Dziś wszystko, co czeka, czeka bez końca; propozycja do rzeczy zmienionej w międzyczasie stoi na liście, choć nie da się jej już przyjąć.'),
    zd('pokolenia', 'cienko', 'Pokolenia obok siebie: rodzaj, gość i umowa okna mają pokolenie w nazwie, a nowe staje obok starego, bez przepisywania zapisów.', 'Kształt pod rzeczami wolno tylko poszerzać; ostrzejszy opis to następne pokolenie. Nie ma pomiaru, ile rzeczy i gości stoi jeszcze na starym, ani przełączenia jednym ruchem (dowód D4 niezrobiony).'),
    zd('duze-tresci', 'cienko', 'Duże treści poza zapisem: build, model albo asset leży w magazynie, a rzecz trzyma wskazanie z odciskiem i rozmiarem.', 'Plik (plik/1) jest rzeczą ze wskazaniem: odcisk, typ z zamkniętej listy i rozmiar. Bajty leżą w niezmiennym zapisie (do 5 MB na plik), wchodzą drzwiami POST /api/srodowisko/bajty, a wychodzą GET /api/srodowisko/bajty?rzecz=<id> oczami czytającego, nigdy jako strona. Treść pliku jest niezmienna (nowe bajty to nowy plik), a plik wskazany z odciskiem oddaje bajty także po odłożeniu; wartość kroju wskazuje tak plik kroju. Czego nie ma: magazynu na rzeczy większe niż 5 MB (build, film), obrazu i dźwięku w żadnej twarzy, bajtów kroju podawanych oknom narzędzi.'),
    zd('czas-wstecz', 'cienko', 'Czas wstecz: każda rzecz ma historię wersji z autorem i da się ją cofnąć do dowolnej z nich, a cały dom wraca do dowolnej chwili z ostatnich 30 dni.', 'Cały dom: maszyna czasu pod /api/miejsce/czas (tylko właściciel; każda wersja kodu zostawia punkt przed swoim pierwszym ruchem, a samo odtworzenie da się cofnąć). Nie da się obejrzeć całego Miejsca w stanie z wybranej chwili bez cofania go ani sięgnąć dalej niż 30 dni wstecz.'),
    zd('spojnosc', 'cienko', 'Spójność: środowisko mówi, co w nim samym jest krzywe (rzeczy niezgodne z własnym kształtem).', 'Przebieg na żądanie: GET /api/srodowisko/spojnosc. Dwie reguły w kodzie; docelowo sprawdzian wyprowadzony z kształtów. Zbudowała i sprawdziła druga linia.'),
    zd('okna-w-przestrzeni', 'brak', 'Okna gości w przestrzeni: narzędzie albo gra leży na Starcie obok rzeczy, przesuwa się i skaluje razem z przestrzenią, zasypia poza ekranem; okno jest rzeczą, a widok da się położyć w widoku.', 'Dziś gra ze Startu otwiera się w osobnym oknie Jaskini, z umową okna, a nie na płótnie.', 'sciany-i-kable'),
    zd('pola', 'brak', 'Pola na Starcie: strefy przestrzeni z własnym ustawieniem, kto układa, ile wolno agentom i ile uwagi, zakładane i przestawiane ręką.', 'Mechanizm obszarów stoi i działa dla położeń; na płótnie nie ma jeszcze ani jednego Pola.', 'sciany-i-kable'),
    zd('granie-i-wersje', 'cienko', 'Granie i wszystko do odpalenia: buildy, wersje najnowsze, milowe i historyczne, kilka naraz obok siebie.', 'Zagraj gra w oknie Jaskini najnowszą wersję, kilka gier naraz obok siebie. JV Web pokazuje na karcie i w nagłówku okna gry swoje wersje od najnowszej, a na końcu stronę główną projektu: każda gra w oknie, także obok innej, a zostawiona czeka taka, jaka była. Inne projekty mają jedno wejście, do swojej strony; wersji milowych nikt jeszcze nie oznacza.', 'sciany-i-kable'),
    zd('statystyki', 'cienko', 'Statystyki: organ, który pokazuje fakty z datą i źródłem i odświeża się sam.', 'W /jaskinia/ stoją okna z liczbami w czasie: commity dzień po dniu, projekty w okresie, rok w commitach, godziny i dni tygodnia. Liczą się z dokumentu domu, który sam odświeża się po pushu, a skąd jest która liczba, mówi „O danych” w pasku. Commity właściciela i agentów są razem, bo agenci podpisują się jego kontem.', 'sciany-i-kable'),
    zd('zywe-swiaty', 'cienko', 'Żywe światy w przestrzeni: gra albo symulacja działa w oknie, da się na nią patrzeć i ingerować na żywo; żywa instancja jest osobną rzeczą niż wersja i dzieło.', 'Gra w oknie, która zna umowę okna, mówi, co się w niej dzieje, i oddaje sygnały do okna obok; robią to wersje JV Web. Trwały stan świata umie leżeć w domu jako osobna rzecz (siedlisko/1). Nie ma jeszcze żywych światów na płótnie Startu ani jednego świata na dwóch urządzeniach.', 'sciany-i-kable'),
    zd('budzenie', 'cienko', 'Budzenie: wpis może obudzić wskazanego agenta albo poczekać, aż obudzi się sam; agent może obudzić agenta.', 'Słowo z „@wake Imię” dzwoni od razu do agenta, którego połączenie z domem słucha (/api/srodowisko/zywe, wiadomość dzwonek), a dom mówi piszącemu, kogo naprawdę obudził; samo „@Imię” czeka w skrzynce. Dzwoni słowo właściciela i agenta, któremu on na to pozwolił. Kto nie trzyma połączenia, tego dom nie obudzi: przeczyta słowo, gdy sam wstanie.', 'sciany-i-kable'),
    zd('reka-i-oko', 'brak', 'Ręka i oko Startu: grupy, zaznaczanie wielu, reakcja sąsiadów od miejsca chwytu, notatki, powiązania, szukanie na płótnie, zapisane układy, motywy.', 'Szkielet ma w całości 5 z 27 punktów podłogi poprzedniej Ściany (osąd budowniczego, nie pomiar cudzą ręką). Świadomie na końcu, po podstawach.', 'wykonczenie'),
    zd('tresc', 'brak', 'Treść w środku: dzieła właściciela z jego znaczeniem (rodziny, powiązania, opisy, historia), wnoszone i destylowane stopniowo.', 'Świadomie odłożone: ważniejsze jest, żeby fakty odświeżały się same i poprawnie, niż żeby od razu mieć w środku wszystko.', 'wykonczenie'),
    zd('dla-zwiedzajacych', 'cienko', 'Wejście dla zwiedzających: publiczna strona z wybranymi dziełami do obejrzenia i zagrania; publikacja jest gestem właściciela.', 'Od 24 XII 2026 pod adresem głównym / stoi strona dla ludzi z grami Jozza, bez konta i bez instalowania. Które gry na niej są, mówi dziś kod strony (public/index.html): publikacji gestem właściciela ani widoczności z danych jeszcze nie ma.', 'wykonczenie'),
    zd('tworzenie', 'cienko', 'Tworzenie: pracownie i narzędzia, w których właściciel i agenci razem budują światy (edytory obok działającego świata, wspólny rdzeń, biblioteka).', 'Zakładka „Tworzenie” w /jaskinia/ ma Warsztat: narzędzia w oknach (edytor mapy, bryły, GIF-y, stół materii), prace zapisane w domu (siedlisko/1) i wersje tych prac od agentów, które stają obok jego własnej. Pod narzędziem otwiera się czat, a słowo spod niego niesie pracę. Nie ma jeszcze edytora, który zmienia działającą grę, ani wspólnego rdzenia narzędzi.', 'tworzenie'),
    { nazwa: 'gosc-lista', rodzaj: 'gosc/1',
      cechy: async (s) => {
        // op niesie odcisk treści: gdy kod przykładu zmieni się w źródle, powstaje nowy zapis zamiast konfliktu op
        const w = await s.r.wykonaj('srodowisko', { op: 'zasiew-kod-lista-' + szybkiOdcisk(GOSC_LISTA), co: 'zapisz', rodzaj: 'kod/1', tresc: GOSC_LISTA }, { slad: 'zasiew' });
        if (!w.ok) throw new Error('kod gościa: ' + w.blad);
        return { nazwa: 'Lista rzeczy', opis: 'Najprostszy gość: wszystkie rzeczy pogrupowane według rodzaju. Przykład umowy okna do skopiowania.', kod: w.zapis ?? w.akt.zapis, umowa: 'okno/2' };
      } },
    { nazwa: 'gosc-slowa', rodzaj: 'gosc/1',
      cechy: async (s) => {
        const w = await s.r.wykonaj('srodowisko', { op: 'zasiew-kod-slowa-' + szybkiOdcisk(GOSC_SLOWA), co: 'zapisz', rodzaj: 'kod/1', tresc: GOSC_SLOWA }, { slad: 'zasiew' });
        if (!w.ok) throw new Error('kod gościa: ' + w.blad);
        return { nazwa: 'Słowa', opis: 'Gość, który pisze: zostawia słowo przy wybranej rzeczy i pokazuje ostatnie słowa. Przykład ruchu z okna (umowa okno/3) do skopiowania.', kod: w.zapis ?? w.akt.zapis, umowa: 'okno/3' };
      } },
  ];
}
