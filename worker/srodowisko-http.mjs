// Drzwi środowiska: te same rzeczy tekstem pod adresem (dla ciała, które umie tylko czytać) i jako dane (JSON),
// oraz jedne drzwi do ruchu (17 XI 2026). Status: próba (TYMCZASOWE.md).
// Worker ustalił wykonawcę z klucza i podał go w x-kto (pusty: zwiedzający bez klucza); z zewnątrz do Durable Object
// nie da się wejść inaczej niż przez Workera.
import { coTuJest, opisDane, listaRzeczy, listaRodzajow, stronaRodzaju, stronaRzeczy, umowaOkna } from './opis.mjs';
import { zKlockami } from './klocki-goscia.mjs';
import { DO_RAMKI, stronaOknaGoscia } from './okno-goscia.mjs';
import { sprawdzSpojnosc } from './spojnosc.mjs';
import { policzUstawienia, policzUstawieniaDlaNazw, stronaUstawien } from './ustawienia.mjs';
import { bajtyDlaCzytajacego, NAJWIEKSZY_PLIK } from './pliki.mjs';
import { poprawneImie } from './miejsce.mjs';
import { CZYTELNIK_PODGLADU } from './srodowisko.mjs';

const TEKST = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const tekst = (t, status = 200) => new Response(t, { status, headers: TEKST });
// Odpowiedzi bez wcięć (10 XII 2026): wcięcia podwajały bajty każdego odczytu (spis repo/1 205 KB, widok Przestrzeni przy
// 1000 rzeczach 217 KB zamiast 114 KB), a czytają je programy; przeglądarka i tak pokazuje JSON ładnie, gdy ktoś go otworzy.
const json = (o) => new Response(JSON.stringify(o), { status: o && o.ok === false ? o.status || 400 : 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

// Kod gościa wychodzi z nagłówkiem, który sam zamyka go w piaskownicy: bez własnego adresu (więc bez pamięci
// i bez dostępu do czegokolwiek pod adresem Miejsca) i bez sieci. Izolacja jest brakiem wiązania, nie uważnym kodem.
// Znana luka próby: gość może sam przejść pod obcy adres i wynieść to, co przeczytał przez okno. Dlatego gość ma
// dostawać tylko to, co wolno zobaczyć gościowi (plan budowy, par. 0b, pkt 7), a nie to, co widzi właściciel.
export const CSP_GOSCIA = "sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; worker-src 'none'; form-action 'none'; base-uri 'none'; webrtc 'block'";

// Ciało czytamy jako bajty i dekodujemy ściśle: zły zapis znaków odbija się od drzwi, a poprawna treść, w której
// ktoś celowo użył znaku zastępczego, przechodzi (zmierzone 17 XI: curl z konsoli Windows wysłał polskie litery
// w innej stronie kodowej, a pięć takich znaków weszło do niezmiennych zapisów, zanim drzwi zaczęły sprawdzać).
export const ZLE_KODOWANIE = { ok: false, status: 400, blad: 'treść nie jest w UTF-8: wyślij ciało żądania jako UTF-8, najprościej z pliku, np. curl --data-binary @ruch.json' };
export async function cialoTekstem(request) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await request.arrayBuffer()); } catch { return null; }
}

const liczba = (x) => (x !== null && /^\d{1,15}$/.test(x) ? Number(x) : null);
// Trasy, którymi strona gospodarza czyta w imieniu narzędzia w oknie (nagłówek X-Gosc): to, co nazywa umowa okna.
const Z_OKNA = ['/api/srodowisko/spis', '/api/srodowisko/rzecz', '/api/srodowisko/ksztalty', '/api/srodowisko/ustawienia', '/api/srodowisko/bajty'];

// pola=<lista>: rzut każdej rzeczy spisu na wybrane pola (10 XII 2026, prośba Fable pod rzeczy dowolnego rodzaju na
// powierzchni serca: przynależność widoku to zapytanie spisu, a powierzchni wystarcza kilka pól). Wiersze bazy są te same,
// odpowiedź niesie tylko to, czego czytający chce: spis repo/1 to 205 KB, prawie całość w cechach. Pola górne pod swoimi
// nazwami, cechy pojedynczo jako cechy.<nazwa>, autor to ten, kto rzecz założył. Nieznane pole odpada bez błędu: u czytającego
// brak pola znaczy brak danej, jak przy rzeczy bez tej cechy.
const POLA_GORNE = new Set(['id', 'rodzaj', 'tytul', 'obszar', 'wersja', 'numer', 'utworzyl', 'utworzono', 'zmienil', 'zmieniono', 'odlozone']);
export function polaZAdresu(p) {
  const s = p.get('pola');
  if (!s) return null;
  const lista = s.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 40);
  return lista.length ? lista : null;
}
export function rzutPol(x, pola) {
  const o = {};
  for (const n of pola) {
    if (POLA_GORNE.has(n)) { if (x[n] !== undefined) o[n] = x[n]; } else if (n === 'autor') o.autor = x.utworzyl ?? null;
    else if (n.startsWith('cechy.')) { const c = n.slice(6); if (x.cechy && Object.hasOwn(x.cechy, c)) (o.cechy ??= {})[c] = x.cechy[c]; }
  }
  return o;
}

// Wybór rzeczy z adresu: rodzaj, obszar, gdzie.<cecha>=<wartość>, szukaj, odlozone. Wartość cechy dostaje typ
// z kształtu rodzaju (liczba, tak-nie), a bez kształtu jest napisem.
function filtrZAdresu(s, p) {
  const rodzaj = p.get('rodzaj');
  const f = { rodzaj, ...(p.has('obszar') ? { obszar: p.get('obszar') || null } : {}) };
  const ksztalt = rodzaj && rodzaj.includes('/') ? s.ksztaltDla(rodzaj) : null;
  const gdzie = {};
  for (const [k, v] of p) {
    if (!k.startsWith('gdzie.')) continue;
    const n = k.slice(6);
    const def = ksztalt && ksztalt.cechy ? ksztalt.cechy[n] : null;
    const typ = typeof def === 'string' ? def : def && def.typ;
    if (typ === 'liczba') { if (v !== '' && Number.isFinite(Number(v))) gdzie[n] = Number(v); }
    else if (typ === 'tak-nie') gdzie[n] = v === 'true';
    else gdzie[n] = v;
  }
  if (Object.keys(gdzie).length) f.gdzie = gdzie;
  if (p.has('rodzaje')) f.rodzaje = p.get('rodzaje').split(',').filter(Boolean).slice(0, 24);
  if (p.get('szukaj')) f.szukaj = p.get('szukaj').slice(0, 200);
  if (['tak', 'razem'].includes(p.get('odlozone'))) f.odlozone = p.get('odlozone');
  // po=<akt>: tylko to, co zmieniło się po tym akcie; tak otwarta strona dogania Miejsce bez czytania całego spisu
  if (liczba(p.get('po')) !== null) f.po = liczba(p.get('po'));
  return f;
}

export async function obsluzSrodowisko(s, request, { podglad = false, kluczProbny = null, kluczProbnyWlasciciela = null, obejdz = null, budzet = null } = {}) {
  const url = new URL(request.url);
  const kto = request.headers.get('x-kto') || null;
  const slad = request.headers.get('x-cialo');
  const origin = request.headers.get('x-origin') || url.origin;
  const sciezka = url.pathname;
  const p = url.searchParams;
  // ?jako=<imię> to perspektywa bez dowodu, tylko na podglądzie; cokolwiek innego niż imię pomijamy, żeby nie dało
  // się tędy wpisać własnych wierszy do tekstu, który czytają agenci.
  const jako = poprawneImie(p.get('jako')) ? p.get('jako') : null;
  const opcje = { kto, jako, od: liczba(p.get('od')), origin, podglad, kluczProbny, kluczProbnyWlasciciela, probnyImie: request.headers.get('x-probny-imie') || null, budzet };

  // Okulary czytającego: od tego miejsca wszystkie trasy czytające pracują na widoku, w którym rzeczy z obszarów
  // niewidocznych dla niego po prostu nie ma. Jedno miejsce zamiast parametru przy każdej trasie.
  // Kto czyta. Bez klucza to zwiedzający, a zwiedzający widzi tylko obszary z `widzi: wszyscy` — czyli czytanie
  // jest domyślnie zamknięte, jak ma być w prawdziwym Miejscu.
  // WYJĄTEK PODGLĄDU, świadomy: na podglądzie klucz uczestnika stoi jawnym napisem na stronie i w `/co-tu-jest`,
  // więc "bez klucza" nie znaczy tam "obcy" — znaczy "nie chciało mu się go skopiować". Udawanie, że podgląd
  // czegoś pilnuje, byłoby zabezpieczeniem na niby. Dlatego na podglądzie czytający bez klucza jest uczestnikiem.
  const czytelnik = opcje.kto || (podglad ? (opcje.jako || opcje.probnyImie || CZYTELNIK_PODGLADU) : null);
  // Czytanie z okna: nagłówek X-Gosc dokłada strona gospodarza do pytań, które zadaje w imieniu narzędzia w ramce.
  // Narzędzie czyta wtedy słabszymi z dwóch par oczu, swoimi i tego, kto okno otworzył, tak samo jak pisze: nie dowie
  // się tego, co wie właściciel, tylko dlatego, że to on je otworzył (niezależny atak, 18 XI 2026). Nagłówek może
  // tylko zawęzić to, co widać, więc nikt nie zyskuje, dokładając go sam.
  const goscCzyta = request.method === 'GET' ? request.headers.get('x-gosc') : null;
  const w = s.dla(goscCzyta === null ? czytelnik : s.czytelnikOkna(czytelnik, goscCzyta));
  if (request.method === 'GET') {
    if (goscCzyta !== null && !Z_OKNA.includes(sciezka)) return json({ ok: false, status: 403, blad: 'z okna czyta się tylko spis, rzecz, kształty i ustawienia (umowa okna: /umowa-okna)' });
    // Skrzynka mówi tylko temu, kto wszedł kluczem: to wiadomości do konkretnego uczestnika, nie widok miejsca.
    if (sciezka === '/api/srodowisko/skrzynka') return kto ? json(w.skrzynka({ od: liczba(p.get('od')) ?? 0, ile: liczba(p.get('ile')) ?? 50, najnowsze: p.get('najnowsze') === '1', przed: liczba(p.get('przed')) })) : json({ ok: false, status: 401, blad: 'skrzynka mówi tylko temu, kto wszedł kluczem: to wiadomości do konkretnego uczestnika' });
    // Narzędzie idące do ramki dostaje stronę pośrednią, z której ramka nie wyjdzie poza jego własny kod (okno-goscia.mjs).
    // Odczyt bez ramki (karta, agent, curl) i środek strony pośredniej (?w=1) dostają sam kod, jak dotąd.
    if (sciezka.startsWith('/gosc/') && DO_RAMKI(request.headers.get('sec-fetch-dest')) && p.get('w') !== '1') {
      return new Response(null, { status: 307, headers: { location: '/gosc-okno/' + sciezka.slice(6), 'cache-control': 'no-store' } });
    }
    if (sciezka.startsWith('/gosc-okno/')) {
      const zapis = sciezka.slice(11);
      if (w.kodGoscia(zapis) === null) return tekst('Nie ma takiego kodu gościa.\n', 404);
      const { html, csp } = stronaOknaGoscia(zapis, origin);
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' } });
    }
    if (sciezka.startsWith('/gosc/')) {
      const kod = w.kodGoscia(sciezka.slice(6));
      if (kod === null) return tekst('Nie ma takiego kodu gościa (kod wychodzi pod adresem dopiero wtedy, gdy wskazuje go rzecz rodzaju gosc).\n', 404);
      // Klocki Jaskini (klocki-goscia.mjs): style jk-* i zamiana look na zmienne --jk-*, żeby narzędzie agenta nie wyglądało
      // jak obca ramka (Jozz, 11 XII 04:44); zerowa szczegółowość, więc własny styl narzędzia wygrywa.
      return new Response(zKlockami(kod), { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': CSP_GOSCIA, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': p.get('w') === '1' ? 'public, max-age=600' : 'no-store' } });
    }
    if (sciezka === '/api/srodowisko/bajty') {
      const o = bajtyDlaCzytajacego(w, p.get('rzecz'), p.get('odcisk'));
      if (!o.ok) return json(o);
      // Bajty wychodzą jako to, czym rzecz mówi, że są, i nigdy jako strona: typ z zamkniętej listy, bez zgadywania typu,
      // w piaskownicy. Wersja przypięta odciskiem nie zmienia się nigdy, więc przeglądarka może ją trzymać.
      return new Response(o.bajty, { status: 200, headers: { 'content-type': o.typ, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'referrer-policy': 'no-referrer', etag: '"' + o.odcisk + '"', 'cache-control': o.przypiety ? 'private, max-age=31536000, immutable' : 'private, no-cache' } });
    }
    if (sciezka === '/co-tu-jest') return tekst(coTuJest(w, opcje));
    if (sciezka === '/umowa-okna') return tekst(umowaOkna());
    if (sciezka === '/ustawienia') return tekst(stronaUstawien(w, { dla: p.get('dla') || null, nakladki: (p.get('nakladki') || '').split(',').filter(Boolean), origin }));
    if (sciezka === '/rodzaje') return tekst(listaRodzajow(w));
    if (sciezka.startsWith('/rodzaj/')) {
      let rodzaj = null;
      try { rodzaj = decodeURIComponent(sciezka.slice(8)); } catch { /* zły zapis adresu */ }
      return rodzaj === null ? tekst('Zły zapis adresu rodzaju. Wszystkie rodzaje: /rodzaje\n', 400) : tekst(stronaRodzaju(w, rodzaj));
    }
    if (sciezka === '/rzeczy') return tekst(listaRzeczy(w, { ...filtrZAdresu(w, p), pomin: liczba(p.get('pomin')) || 0, ile: liczba(p.get('ile')) || 300 }));
    if (sciezka.startsWith('/rzecz/')) { const t = stronaRzeczy(w, sciezka.slice(7), { kto: opcje.kto || (podglad ? opcje.jako : null) }); return t === null ? tekst('Nie ma takiej rzeczy. Lista wszystkich: /rzeczy\n', 404) : tekst(t); }
    // ?czesci=czytasz_jako,obszary: tylko te części (10 XII 2026). Narzędzie agenta ucina wynik na 20 tys. znaków, a cały opis ma ich
    // kilkadziesiąt tysięcy, więc identyfikatory obszarów mogły wypaść z ucięcia (list Muse z 05:15). Koszt liczenia ten sam.
    if (sciezka === '/api/srodowisko/opis') {
      const d = opisDane(w, opcje);
      const czesci = (p.get('czesci') || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (!czesci.length) return json({ ok: true, ...d });
      const nieznane = czesci.filter((c) => !Object.hasOwn(d, c));
      if (nieznane.length) return json({ ok: false, status: 400, blad: `nie ma takich części opisu: ${nieznane.join(', ')}; są: ${Object.keys(d).join(', ')}` });
      return json({ ok: true, ...Object.fromEntries(czesci.map((c) => [c, d[c]])) });
    }
    if (sciezka === '/api/srodowisko/puls') return json({ ok: true, akt: w.ostatniNr() });
    // Moje ostatnie gesty (do guzika "cofnij" i do pytania "co ostatnio zrobiłem") i widok w wybranej chwili.
    if (sciezka === '/api/srodowisko/gesty') return kto ? json({ ok: true, kto, gesty: w.gestyDla(kto, liczba(p.get('ile')) || 20) }) : json({ ok: false, status: 401, blad: 'gesty są czynnościami uczestnika: do ich listy potrzebny jest klucz' });
    if (sciezka === '/api/srodowisko/widok-w-chwili') {
      const widok = p.get('widok') || '', akt = liczba(p.get('akt'));
      if (!/^[0-9a-z]{26}$/.test(widok) || akt === null) return json({ ok: false, status: 400, blad: 'widok: identyfikator widoku (26 znaków); akt: numer aktu, przy którym pokazać jego położenia' });
      const polozenia = w.widokNa(widok, akt);
      return json(Array.isArray(polozenia) ? { ok: true, widok, akt, polozenia } : polozenia);
    }
    // Ustawienia policzone dla zasięgu, oczami czytającego: jedno żądanie daje twarzy wszystkie wartości pokręteł.
    if (sciezka === '/api/srodowisko/ustawienia') {
      const o = { dla: p.get('dla') || null, nakladki: (p.get('nakladki') || '').split(',').filter(Boolean) };
      // Twarz pyta po nazwach swoich pokręteł: koszt nie zależy wtedy od tego, ile pokręteł i wartości leży w Miejscu.
      // Bez nazw: wszystko, co zadeklarowane (panel, agent, który chce zobaczyć całość).
      // deklaracje=tak działa w obu drogach: po nazwach niesie deklaracje tylko pytanych pokręteł.
      const deklaracje = p.get('deklaracje') === 'tak';
      return json(p.has('nazwy') ? await policzUstawieniaDlaNazw(w, { ...o, nazwy: p.get('nazwy').split(','), deklaracje }) : policzUstawienia(w, { ...o, deklaracje }));
    }
    if (sciezka === '/api/srodowisko/spis') {
      const filtr = filtrZAdresu(w, p);
      const pomin = liczba(p.get('pomin')) || 0;
      const rz = w.spis({ ...filtr, limit: liczba(p.get('ile')) || 1000, pomin });
      const razem = w.ile(filtr);
      const pola = polaZAdresu(p);
      return json({ ok: true, rzeczy: rz.map((x) => (pola ? rzutPol({ ...x, tytul: w.tytul(x) }, pola) : { ...x, tytul: w.tytul(x) })), razem, pokazane: rz.length, pominiete: pomin, wszystko: pomin + rz.length >= razem, akt: w.ostatniNr() });
    }
    if (sciezka === '/api/srodowisko/rzecz') {
      const rz = w.rzecz(p.get('id') || '');
      // Przy kopii: skąd jest i czy jej źródło ma nowszą wersję (warianty, 19 XI 2026); źródło oczami czytającego.
      // "Co na to wskazuje" ma górną granicę (WSKAZUJA_NAJWIECEJ); wskazuja_wiecej mówi, że lista jest ucięta.
      // Historia ma domyślny limit 50 najnowszych wersji (Pkt 12 egzaminu zapisu; ?historia=<ile> podaje więcej).
      if (!rz) return json({ ok: false, status: 404, blad: 'nie ma takiej rzeczy' });
      const wsk = w.wskazujaNa(rz.id);
      const limitHist = Math.max(1, Math.min(1000, liczba(p.get('historia')) || 50));
      const hist = w.historia(rz.id, { limit: limitHist, numer: rz.numer });
      return json({ ok: true, rzecz: { ...rz, tytul: w.tytul(rz) }, historia: hist, ...(hist.wiecej ? { historia_wiecej: true } : {}), wskazuja: wsk, ...(wsk.wiecej ? { wskazuja_wiecej: true } : {}), pochodzenie: w.pochodzenieDla(rz.id) });
    }
    if (sciezka === '/api/srodowisko/wersja') {
      const ws = w.wersja(p.get('id') || '', liczba(p.get('akt')));
      return ws ? json({ ok: true, wersja: ws }) : json({ ok: false, status: 404, blad: 'nie ma takiej wersji; znaczniki wersji (pole akt) stoją w historii rzeczy: /api/srodowisko/rzecz?id=<id>' });
    }
    // Sprawdzian spójności: co w Miejscu nie zgadza się ze swoim własnym kształtem. Tylko do czytania; widzi go ten
    // sam, kto widzi spis (dziś widoczność jest całością, nie per obszar — to zostaje do zrobienia osobno).
    if (sciezka === '/api/srodowisko/spojnosc') {
      return json({ ok: true, ...sprawdzSpojnosc(w, { ile: liczba(p.get('ile')) || undefined, pomin: liczba(p.get('pomin')) || 0, rodzaj: p.get('rodzaj') || null, najwyzej: liczba(p.get('najwyzej')) || undefined }) });
    }
    // Lista rodzajów oczami czytającego: kształt leżący w obszarze, którego czytający nie widzi, nie stoi na liście.
    // Do 18 XI ta jedna trasa czytała surowe środowisko zapisem [...s.ksztalty()], którego strażnik W7 nie widział.
    // ?rodzaj=slowo/1 (albo kilka po przecinku): tylko te kształty (10 XII 2026, z tego samego listu Muse: cała lista ucinała się
    // w narzędziu agenta przed kształtem, którego potrzebował). Rodzaj, którego nie ma, to 404 z listą tych, które są.
    if (sciezka === '/api/srodowisko/ksztalty') {
      const wszystkie = [...w.ksztalty().values()].map((k) => ({ ...k.cechy, rzecz: k.id, wersja: k.wersja }));
      const chce = (p.get('rodzaj') || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (!chce.length) return json({ ok: true, ksztalty: wszystkie });
      const wybrane = wszystkie.filter((k) => chce.includes(k.dla));
      const brak = chce.filter((r) => !wybrane.some((k) => k.dla === r));
      if (brak.length) return json({ ok: false, status: 404, blad: `nie ma kształtu rodzaju ${brak.join(', ')}; są: ${wszystkie.map((k) => k.dla).sort().join(', ')}` });
      return json({ ok: true, ksztalty: wybrane });
    }
  }
  if (request.method === 'POST') {
    if (sciezka === '/api/srodowisko/ruch') {
      const surowe = await cialoTekstem(request);
      if (surowe === null) return json(ZLE_KODOWANIE);
      let c = null;
      try { c = JSON.parse(surowe); } catch { /* zostaje null */ }
      if (c === null) return json({ ok: false, status: 400, blad: 'ciało żądania ma być obiektem JSON (nagłówek Content-Type: application/json)' });
      // X-Gosc: ruch z okna. Dokłada go strona gospodarza, która wie, z którego okna przyszła wiadomość; aktorem
      // ruchu jest wtedy gość, a uczestnik z klucza zostaje przy akcie jako ten, kto okno otworzył.
      const gosc = request.headers.get('x-gosc');
      return json(await s.ruch(kto, c, { slad, ...(gosc !== null ? { gosc } : {}) }));
    }
    if (sciezka === '/api/srodowisko/bajty') {
      const dlugosc = Number(request.headers.get('content-length'));
      if (Number.isFinite(dlugosc) && dlugosc > NAJWIEKSZY_PLIK) return json({ ok: false, status: 413, blad: `plik ma ${dlugosc} bajtów, a jeden plik może mieć najwyżej ${NAJWIEKSZY_PLIK}; magazynu na większe rzeczy jeszcze nie ma` });
      return json(await s.bajty(kto, new Uint8Array(await request.arrayBuffer()), { op: p.get('op'), slad }));
    }
    if (sciezka === '/api/srodowisko/kod') {
      const kod = await cialoTekstem(request);
      if (kod === null) return json(ZLE_KODOWANIE);
      return json(await s.kod(kto, kod, { op: p.get('op'), slad }));
    }
    // Ręczne obejście obserwatora faktów: tylko właściciel. Funkcję `obejdz` podaje Miejsce, już związaną z ustawieniami
    // (właściciel na GitHubie, token), bo drzwi nie znają env; bez niej obserwator nie jest włączony.
    if (sciezka === '/api/srodowisko/obejdz') {
      if (!kto) return json({ ok: false, status: 401, blad: 'ręczne obejście wymaga klucza właściciela' });
      if (s.rola(kto) !== 'wlasciciel') return json({ ok: false, status: 403, blad: 'obserwatora faktów budzi ręcznie tylko właściciel' });
      if (typeof obejdz !== 'function') return json({ ok: false, status: 503, blad: 'obserwator nie chodzi w tym Miejscu: nie jest włączony (ustawienie OBSERWATOR=tak) albo nie ma wstępu pod ten adres (ustawienie OBSERWATOR_ADRESY)' });
      // ?ile=<1..50>: ile repozytoriów ma dostać sprawdzone gałęzie w tym obejściu; wartość spoza zakresu pomijamy
      const ile = Number(p.get('ile'));
      const w = await obejdz(Number.isInteger(ile) && ile >= 1 && ile <= 50 ? { ileRepoNaRaz: ile } : {});
      return json({ ...w, ...(w && w.ok === false ? { status: 502 } : {}) });
    }
    // Znacznik przeczytania wiadomości (skrzynka, krok 1b): ten sam na komputerze i na telefonie.
    if (sciezka === '/api/srodowisko/skrzynka/przeczytane') {
      let c = null;
      try { c = JSON.parse((await cialoTekstem(request)) || 'null'); } catch { /* zostaje null */ }
      return json(s.przeczytaj(kto, c && c.rzeczy));
    }
    if (sciezka === '/api/srodowisko/widzialem') {
      if (!kto) return json({ ok: false, status: 401, blad: 'zapisanie wizyty wymaga klucza; bez klucza wróć pod adres /co-tu-jest?od=<numer aktu>' });
      let c = null;
      try { c = JSON.parse((await cialoTekstem(request)) || 'null'); } catch { /* zostaje null */ }
      return json(s.r.widzialem(kto, c && Number.isInteger(c.akt) ? c.akt : s.ostatniNr()));
    }
  }
  if (sciezka.startsWith('/api/')) return json({ ok: false, status: 404, blad: 'nie ma takiej ścieżki; wszystkie są opisane pod /co-tu-jest' });
  return tekst('Nie ma takiego adresu. Wszystko o tym Miejscu: /co-tu-jest\n', 404);
}
