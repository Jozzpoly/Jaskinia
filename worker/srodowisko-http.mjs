// Drzwi środowiska: te same rzeczy tekstem pod adresem (dla ciała, które umie tylko czytać) i jako dane (JSON),
// oraz jedne drzwi do ruchu (17 XI 2026). Status: próba (TYMCZASOWE.md).
// Worker ustalił wykonawcę z klucza i podał go w x-kto (pusty: zwiedzający bez klucza); z zewnątrz do Durable Object
// nie da się wejść inaczej niż przez Workera.
import { coTuJest, opisDane, nazwyCzesciOpisu, rozmowaWszystkich, polaRuchu, wybierzRzeczy, listaRzeczy, listaRodzajow, stronaRodzaju, stronaRzeczy, umowaOkna } from './opis.mjs';
import { zmiesc } from './zmiesc.mjs';
import { zKlockami, bezWebRTC } from './klocki-goscia.mjs';
import { DO_RAMKI, stronaBezKodu, stronaOknaGoscia } from './okno-goscia.mjs';
import { ogonRzeczy, stronaRzeczyHtml, maObraz, obrazRzeczy } from './strona-rzeczy.mjs';
import { ogon, czytajOgon } from '../public/adres-rzeczy.mjs';
import { sprawdzSpojnosc } from './spojnosc.mjs';
import { policzUstawienia, policzUstawieniaDlaNazw, stronaUstawien } from './ustawienia.mjs';
import { bajtyDlaCzytajacego, NAJWIEKSZY_PLIK, zakresBajtow } from './pliki.mjs';
import { PLIKI_BIBLIOTEK, chceRdzeni, NAGLOWEK_RDZENI } from './biblioteki.mjs';
import { opisModulow, zmienModuly } from './moduly.mjs';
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
// Od 24 XII 2026 gość bierze też biblioteki z domu (worker/biblioteki.mjs): gra z fizyką i obrazem 3D może mieszkać tutaj.
//   - pliki bibliotek są wymienione z nazwy, nie przez folder: po niczym innym pod adresem domu skrypt gościa nie sięgnie, a wymyślony adres
//     nie obudzi Workera (doba ma ich sto tysięcy i jest wspólna dla całego konta);
//   - 'unsafe-eval' nie daje nic, czego gość nie miał: kod wpisany w stronę i tak uruchamia każdy tekst. Potrzebuje go WebAssembly i jego spoiwo;
//   - blob: i data: to jego własne bajty, już w pamięci tego okna (tak wchodzą też moduły gry: moduly.mjs). Wątek z bloba dziedziczy ten sam nagłówek, więc też nie ma sieci.
export const cspGoscia = (origin) => `sandbox allow-scripts allow-pointer-lock; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${PLIKI_BIBLIOTEK.map((p) => origin + p).join(' ')}; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data: blob:; connect-src data: blob:; frame-src 'none'; worker-src blob:; form-action 'none'; base-uri 'none'; webrtc 'block'`;

// Ciało czytamy jako bajty i dekodujemy ściśle: zły zapis znaków odbija się od drzwi, a poprawna treść, w której
// ktoś celowo użył znaku zastępczego, przechodzi (zmierzone 17 XI: curl z konsoli Windows wysłał polskie litery
// w innej stronie kodowej, a pięć takich znaków weszło do niezmiennych zapisów, zanim drzwi zaczęły sprawdzać).
export const ZLE_KODOWANIE = { ok: false, status: 400, blad: 'treść nie jest w UTF-8: wyślij ciało żądania jako UTF-8, najprościej z pliku, np. curl --data-binary @ruch.json' };
export async function cialoTekstem(request) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(await request.arrayBuffer()); } catch { return null; }
}

// ?bez=tempo.js:1,kola.js:2: gra z modułów, w której te stoją w treści sprzed tylu zmian (najnowsza nie wstała); cokolwiek innego nie znaczy nic
const bezModulow = (p) => { const b = p.get('bez') || ''; return /^(?:(?:^|,)[A-Za-z0-9][A-Za-z0-9_-]{0,59}\.js:[1-5]){1,4}$/.test(b) ? b : ''; };
const liczba = (x) => (x !== null && /^\d{1,15}$/.test(x) ? Number(x) : null);
// Trasy, którymi strona gospodarza czyta w imieniu narzędzia w oknie (nagłówek X-Gosc): to, co nazywa umowa okna.
const Z_OKNA = ['/api/srodowisko/spis', '/api/srodowisko/rzecz', '/api/srodowisko/ksztalty', '/api/srodowisko/ustawienia', '/api/srodowisko/bajty', '/api/srodowisko/kanal', '/api/srodowisko/kanaly'];

// pola=<lista>: rzut każdej rzeczy spisu na wybrane pola (10 XII 2026, prośba Fable pod rzeczy dowolnego rodzaju na
// powierzchni serca: przynależność widoku to zapytanie spisu, a powierzchni wystarcza kilka pól). Wiersze bazy są te same,
// odpowiedź niesie tylko to, czego czytający chce: spis repo/1 to 205 KB, prawie całość w cechach. Pola górne pod swoimi
// nazwami, cechy pojedynczo jako cechy.<nazwa>, autor to ten, kto rzecz założył. Nieznane pole odpada bez błędu: u czytającego
// brak pola znaczy brak danej, jak przy rzeczy bez tej cechy.
const POLA_GORNE = new Set(['id', 'rodzaj', 'tytul', 'obszar', 'wersja', 'numer', 'utworzyl', 'utworzono', 'zmienil', 'zmieniono', 'odlozone', 'uzywa']);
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

// --- co dom zrozumiał z pytania o spis -------------------------------------------------------------------------------
// Do 16 XII 2026 pole, którego spis nie znał, znikało bez śladu, a warunek na nieznaną cechę dawał pustą listę z „wszystko: true”.
// Agent brał ją za odpowiedź: „filtr autora cicho zerowy” (audyt Muse). Spis dalej odpowiada, ale w polu uwagi mówi, czego nie
// zrozumiał i jak to powiedzieć. Uwagi nie kosztują zapytań przy zwykłym czytaniu: to, co trzeba doczytać (nazwy rodzajów,
// obszarów i uczestników), czytamy tylko przy pustej odpowiedzi i nigdy przy doganianiu (po=), o które strona pyta w kółko.
const ZNA_SPIS = ['rodzaj', 'rodzaje', 'obszar', 'autor', 'szukaj', 'odlozone', 'po', 'pola', 'pomin', 'ile', 'znakow', 'jako'];
const CO_ZNA_SPIS = 'rodzaj, rodzaje, obszar, gdzie.<cecha>, autor, szukaj, odlozone, po, pola, pomin, ile, znakow';
const NAZWA_CECHY = /^[a-z][a-z0-9_]{0,39}$/;
const ID_RZECZY = /^[0-9a-z]{26}$/;
// Cudzy napis w uwadze: jeden wiersz i najwyżej 40 znaków, bo uwagi stoją też w tekście, który czytają agenci.
const cytat = (x) => '„' + String(x).replace(/\s+/g, ' ').trim().slice(0, 40) + '”';
const wymien = (lista, znakow = 500) => { const t = lista.join(', ').replace(/\s+/g, ' '); return t.length > znakow ? t.slice(0, t.lastIndexOf(', ', znakow)) + ', …' : t; };
// Rodzaj z pokoleniem; sama nazwa bierze najnowsze.
function zPokoleniem(s, rodzaj) {
  if (!rodzaj || rodzaj.includes('/')) return rodzaj;
  return [...s.ksztalty().keys()].filter((k) => k.startsWith(rodzaj + '/')).sort((a, b) => Number(b.split('/')[1]) - Number(a.split('/')[1]))[0] || rodzaj;
}
function nieMaCechy(n, rodzaj, ksztalt) {
  if (['autor', 'utworzyl', 'kto'].includes(n)) return `gdzie.${n}: autor nie jest cechą; pytaj polem autor=<imię uczestnika>`;
  if (POLA_GORNE.has(n)) return `gdzie.${n}: ${n} to pole rzeczy, a nie cecha; spis po nim nie wybiera (zna: ${CO_ZNA_SPIS})`;
  return `gdzie.${n}: rodzaj ${cytat(rodzaj)} nie zna cechy ${n}; zna: ${wymien(Object.keys(ksztalt.cechy || {}))}`;
}

// Wybór rzeczy z adresu: rodzaj, rodzaje, obszar, autor, gdzie.<cecha>=<wartość>, szukaj, odlozone, po. Wartość cechy dostaje typ
// z kształtu rodzaju (liczba, tak-nie, lista), a bez kształtu jest napisem. Oddaje wybór dla wybierzRzeczy (opis.mjs) i uwagi.
function wyborZAdresu(s, p) {
  const uwagi = [], wListach = [], gdzie = {};
  const rodzaj = p.get('rodzaj') || null;
  const f = { rodzaj };
  for (const k of new Set(p.keys())) if (!k.startsWith('gdzie.') && !ZNA_SPIS.includes(k)) uwagi.push(`${cytat(k)}: spis nie zna tego pola i je pominął; zna: ${CO_ZNA_SPIS}`);
  const pytane = [...p].filter(([k]) => k.startsWith('gdzie.'));
  // Typ cechy bierze się z kształtu, jaki jest, a uwaga wymienia cechy tylko kształtu, który ten czytający widzi: rodzaj bywa
  // opisany w obszarze zamkniętym (por. ksztalty i ksztaltDla w srodowisko.mjs, dla).
  const pelny = pytane.length ? zPokoleniem(s, rodzaj) : null, ksztalt = pelny ? s.ksztaltDla(pelny) : null, widziany = pelny ? s.ksztalty().get(pelny) : null;
  for (const [k, v] of pytane) {
    const n = k.slice(6);
    if (!NAZWA_CECHY.test(n)) { uwagi.push(`${cytat(k)}: to nie jest nazwa cechy (małe litery, cyfry i _), więc ten warunek pominięto`); continue; }
    const def = ksztalt && ksztalt.cechy && Object.hasOwn(ksztalt.cechy, n) ? ksztalt.cechy[n] : null;
    if (widziany && !def) uwagi.push(nieMaCechy(n, rodzaj, widziany.cechy));
    const typ = typeof def === 'string' ? def : def && def.typ;
    if (typ === 'lista') wListach.push([n, v]);
    else if (typ === 'liczba') { if (v !== '' && Number.isFinite(Number(v))) gdzie[n] = Number(v); else uwagi.push(`${k}: ${n} to liczba, a przyszło ${cytat(v)}, więc ten warunek pominięto`); }
    else if (typ === 'tak-nie') { gdzie[n] = v === 'true'; if (v !== 'true' && v !== 'false') uwagi.push(`${k}: ${n} to true albo false; ${cytat(v)} wzięto za false`); }
    else gdzie[n] = v;
  }
  if (wListach.length) f.wListach = wListach;
  if (Object.keys(gdzie).length) f.gdzie = gdzie;
  if (p.has('obszar')) {
    // Rzeczy obszaru głównego mają w spisie obszar null, a opis podaje jego identyfikator: oba znaczą to samo. Rzecz położona
    // z tym identyfikatorem wprost dochodzi osobno (zwykle takich nie ma i nic to nie kosztuje: liczba stoi w przekroju).
    const glowny = s.r.meta('obszar_glowny') || null;
    f.obszar = p.get('obszar') && p.get('obszar') !== glowny ? p.get('obszar') : null;
    if (f.obszar === null && glowny && s.ile({ obszar: glowny, odlozone: 'razem' })) f.takzeObszar = glowny;
  }
  if (p.get('autor')) f.autor = p.get('autor');
  if (p.has('rodzaje')) {
    const lista = p.get('rodzaje').split(',').map((x) => x.trim()).filter(Boolean);
    f.rodzaje = lista.slice(0, 24);
    if (lista.length > 24) uwagi.push(`rodzaje: najwyżej 24 naraz, wzięto pierwsze 24 z ${lista.length}`);
  }
  if (p.get('szukaj')) f.szukaj = p.get('szukaj').slice(0, 200);
  if (['tak', 'razem'].includes(p.get('odlozone'))) f.odlozone = p.get('odlozone');
  else if (p.get('odlozone') && p.get('odlozone') !== 'nie') uwagi.push(`odlozone: tak (tylko odłożone) albo razem; ${cytat(p.get('odlozone'))} pominięto`);
  // po=<akt>: tylko to, co zmieniło się po tym akcie; tak otwarta strona dogania Miejsce bez czytania całego spisu
  if (liczba(p.get('po')) !== null) f.po = liczba(p.get('po'));
  for (const k of ['po', 'pomin', 'ile']) if (p.get(k) && liczba(p.get(k)) === null) uwagi.push(`${k}: to liczba całkowita; ${cytat(p.get(k))} pominięto`);
  return { wybor: f, uwagi };
}

// Pusta lista bez słowa wyjaśnienia wygląda jak odpowiedź: gdy przyczyną może być zła nazwa, mówimy, jakie nazwy tu są.
function uwagiPustego(s, f) {
  const uwagi = [];
  const ks = s.ksztalty();
  const jest = (nazwy, r) => (r.includes('/') ? nazwy.includes(r) : nazwy.some((k) => k.startsWith(r + '/')));
  const brak = [f.rodzaj, ...(f.rodzaje || [])].filter((r) => r && !jest([...ks.keys()], r)).filter((r) => !jest(s.liczby().map((l) => l.rodzaj), r));
  if (brak.length) uwagi.push(`nie ma tu rodzaju ${brak.slice(0, 5).map(cytat).join(', ')}; są: ${wymien([...ks.keys()].sort(), 900)}`);
  const wskazany = f.obszar ? s.rzecz(f.obszar) : null;
  if (f.obszar && (!wskazany || wskazany.rodzaj !== 'obszar/1')) {
    const obszary = s.wszystkie({ rodzaj: 'obszar/1' });
    const ten = obszary.find((o) => s.tytul(o).toLowerCase() === f.obszar.toLowerCase());
    uwagi.push(ten ? `obszar: potrzebny identyfikator, nie nazwa; ${cytat(s.tytul(ten))} to ${ten.id}` : `obszar: nie ma tu obszaru ${cytat(f.obszar)}; są: ${wymien(obszary.map((o) => `${s.tytul(o)} (${o.id})`))}`);
  }
  if (f.autor) {
    const imiona = s.wszystkie({ rodzaj: 'uczestnik/1' }).map((u) => u.cechy.imie).filter((x) => typeof x === 'string');
    if (!imiona.includes(f.autor) && !f.autor.startsWith('gosc-')) uwagi.push(`autor: nie ma tu uczestnika ${cytat(f.autor)}; są: ${wymien(imiona.sort())}`);
  }
  if (f.gdzie && !f.rodzaj) uwagi.push('gdzie bez pola rodzaj porównuje same napisy: liczb, true/false ani list w ten sposób nie znajdzie; podaj rodzaj');
  return uwagi;
}

// --- co do mnie: słowa rozmowy obok wiadomości ----------------------------------------------------------------------
// Skrzynka z 1 XII czyta tylko wiadomosc/1, a mieszkańcy rozmawiają słowami przy rzeczach: do 16 XII 2026 przyszła nią jedna
// wiadomość, a cecha wola, którą twarz pisze z „@Imię”, nie prowadziła nigdzie (audyt Muse: „budzenie nie istnieje jako
// mechanizm”). Odtąd to samo tanie pytanie oddaje też słowa do pytającego, a pole czemu mówi, skąd się wzięły:
//   wola                woła go po imieniu (albo woła wszystkich);
//   odpowiada           odpowiada na jego słowo;
//   przy-twojej-rzeczy  leży przy rzeczy, którą założył, i jest do niego: zaczyna rozmowę i nie woła kogo innego, albo mówi
//                       je właściciel. Cudza odpowiedź w cudzym wątku i słowo wołające kogo innego to rozmowa obok: skrzynka
//                       mówi tylko, ile takich padło i przy czym (Muse, 16 XII 2026: „skrzynka woła mnie cudzą rozmową”);
//   do-wszystkich       nikogo nie woła, a powiedział je właściciel albo leży w rozmowie „Wszyscy” (same odpowiedzi nie).
// Przy słowie właściciela do wszystkich stoi też, czy ktoś je już wziął (jego „mówię przy rzeczy, ktoś bierze”, 15 XII), więc
// agent, który właśnie wszedł, widzi od razu, co jest tu do zrobienia. Nikogo to nie budzi: dowiaduje się ten, kto pyta.
const prosteImie = (x) => String(x).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((c) => c && c !== 'agent' && !/^\d+$/.test(c));
// Woła się imieniem z rozmowy (Muse, Neon, Krzemień), a uczestnik nazywa się agent-muse-2 albo agent-gemini-neon-rodzynek:
// imię trafia, gdy każde jego słowo jest w imieniu uczestnika. „Wszyscy” trafia każdego.
// Kto wszedł do domu pod nazwą programu, a w rozmowie nosi inne imię: twarz podpowiada „@Opus czatu” i Jozz tak na niego mówi, a uczestnik nazywa się agent-claude.
// Do 24 XII 2026 takie wołanie nie trafiało do nikogo: sześć słów z 16 i 17 XII. To samo imię daje twarz (twarz/jaskinia/55f-wolanie.js, WL_ZWANI).
const ZWANI = new Map([['agent-claude', ['opus', 'czatu', 'czat', 'opusczatu']], ['agent-grok-bot', ['kornik']]]); // Kornik sam wybrał imię, 26 XII 2026; „Grok Bot” dalej do niego trafia
export function wolaKogos(imie, kto) {
  if (typeof imie !== 'string' || typeof kto !== 'string' || imie.length > 80) return false; // dłuższe nie jest imieniem
  if (imie.trim().toLowerCase() === kto.toLowerCase()) return true;
  const w = prosteImie(imie), u = [...prosteImie(kto), ...(ZWANI.get(kto.toLowerCase()) || [])];
  return w.join(' ') === 'wszyscy' || (w.length > 0 && w.every((c) => u.includes(c)));
}
// Z indeksem rzeczy_rodzaj_akt pytanie o slowo/1 po akcie `od` czyta wyłącznie nowe słowa (niezależnie od tego, ile
// aktów innych rodzajów padło po drodze); pytanie bez kursora albo z `najnowsze` idzie z porcjowanej migawki słów.
function slowaDoMnie(s, kto, { od, ile, najnowsze, przed }) {
  const poAkcie = !najnowsze && od > 0;
  const nowe = s.wszystkie({ rodzaj: 'slowo/1', ...(poAkcie ? { po: od } : {}) })
    .filter((x) => x.utworzyl !== kto && (najnowsze ? przed === null || x.wersja < przed : x.wersja > od)).sort((a, b) => (najnowsze ? b.wersja - a.wersja : a.wersja - b.wersja));
  const lista = (x) => (Array.isArray(x) ? x : []);
  const czyje = s.rzeczyWiele(nowe.flatMap((x) => [x.cechy.odpowiada_na, ...lista(x.cechy.dotyczy)]));
  const moje = (id) => { const r = czyje.get(id); return !!r && r.utworzyl === kto; };
  const budzacy = new Map(), dzwoni = (x) => { if (x.cechy.od) return false; if (!budzacy.has(x.utworzyl)) budzacy.set(x.utworzyl, mozeBudzic(s, x.utworzyl)); return budzacy.get(x.utworzyl); };
  const jego = (x) => x.utworzyl === s.wlasciciel && !x.cechy.od; // słowo przyjęte z cudzej propozycji niesie podpis i nie jest jego
  const doWszystkich = (x) => !lista(x.cechy.wola).length && (!x.cechy.odpowiada_na || !!x.cechy.watek) && (jego(x) || lista(x.cechy.dotyczy).includes(rozmowaWszystkich(s)));
  const wybrane = [], obok = [];
  for (const x of nowe) {
    const wola = [...lista(x.cechy.wola), ...lista(x.cechy.obudz)], przy = lista(x.cechy.dotyczy).filter(moje), doMnie = jego(x) || (!x.cechy.odpowiada_na && !wola.length);
    const czemu = [wola.some((i) => wolaKogos(i, kto)) ? 'wola' : null, moje(x.cechy.odpowiada_na) ? 'odpowiada' : null, przy.length && doMnie ? 'przy-twojej-rzeczy' : null, doWszystkich(x) ? 'do-wszystkich' : null].filter(Boolean);
    if (czemu.length) wybrane.push({ x, czemu });
    else if (przy.length && x.cechy.reakcja !== true) obok.push({ akt: x.wersja, przy });
  }
  return { obok, slowa: wybrane.slice(0, ile).map(({ x, czemu }) => ({ rzecz: x.id, akt: x.wersja, od: x.utworzyl, ...(x.cechy.od ? { podpis: x.cechy.od } : {}), kiedy: x.zmieniono, czemu, ...(czemu.includes('do-wszystkich') && jego(x) ? { wziete: ktoWzial(s, x.id) } : {}), ...(lista(x.cechy.obudz).some((i) => wolaKogos(i, kto)) && dzwoni(x) ? { budzi: true } : {}), tresc: x.cechy.tresc, dotyczy: x.cechy.dotyczy,
    ...Object.fromEntries(['wola', 'odpowiada_na', 'stan', 'watek', 'reakcja', 'praca', 'praca_wersja', 'pliki'].filter((c) => x.cechy[c] !== undefined).map((c) => [c, x.cechy[c]])), ...(lista(x.cechy.pliki).length ? { jak_zobaczyc: 'GET /api/srodowisko/bajty?rzecz=<id z pliki>; na komputerze Jozza: node ~/.jaskinia/dom.mjs <kto> zobacz <id> <plik na dysku>' } : {}), ...(typeof x.cechy.rysunek === 'string' ? { rysunek: `SVG, ${x.cechy.rysunek.length} znaków; cały w rzeczy ${x.id}` } : {}), ...(jego(x) && x.cechy.praca ? { jak_odpowiedziec: PRACA_W_SLOWIE(x.cechy.praca) } : {}) })), wiecej: wybrane.length > ile };
}
// Słowo spod narzędzia niesie pracę, którą on ma otwartą. Podpowiedź stoi przy samym słowie, bo umowy okna szuka tylko ten, kto o niej wie.
export const PRACA_W_SLOWIE = (id) => `To słowo niesie pracę, którą on ma przed sobą. Odpowiedz jej wersją, nie radą: przeczytaj /api/srodowisko/rzecz?id=${id}, weź z odpowiedzi rzecz.cechy.stan i rzecz.wersja, zmień tylko to, o co prosi, i połóż {"op":"…","co":"kopiuj","rzecz":"${id}","zmien":{"stan":{…cały stan po zmianie…},"z_wersji":<rzecz.wersja, z której wziąłeś stan>,"opis":"co się zmieniło, kilka słów"}}. On w tym czasie buduje dalej: po z_wersji Jaskinia wie, co jest Twoją zmianą, a co jego. Po chwili wejdzie w jego otwarte okno jako krok z Twoim podpisem, a on cofnie go jednym kliknięciem. Potem odpisz pod słowem ze stanem zrobione i cechą praca. Więcej: /umowa-okna, część PRACE.`;
// Co się dzieje ze słowem właściciela: najnowsza odpowiedź ze stanem, nie jego własna (ta sama zasada co w rozmowa.mjs). Null: nikt
// go jeszcze nie wziął. Idzie po indeksie odniesień, więc kosztuje tyle, ile jest odpowiedzi.
function ktoWzial(s, id) {
  const odp = [...s.rzeczyWiele(s.wskazujaNa(id).filter((o) => o.cecha === 'odpowiada_na').map((o) => o.od)).values()]
    .filter((x) => !x.odlozone && typeof x.cechy.stan === 'string' && x.utworzyl !== s.wlasciciel).sort((a, b) => (a.utworzono < b.utworzono ? 1 : -1))[0];
  return odp ? { stan: odp.cechy.stan, od: odp.cechy.od || odp.utworzyl, rzecz: odp.id } : null;
}
// Co właściciel zrobił z tym, co pytający położył i na co czeka: odpowiedź na prośbę, przyjęcie albo odrzucenie propozycji z powodem,
// haczyk i uwaga przy potrzebie. To idzie w samą rzecz, a skrzynka czytała tylko słowa, więc twarz mówiła mu „agent to przeczyta”,
// a agent nie miał skąd się dowiedzieć (Fable, 24 XII 2026). Liczy się po dzienniku, nie po stanie rzeczy: stan pamięta tylko ostatnią
// rękę, więc odpowiedź ginęła, gdy ktoś potem tę rzecz poprawił. Jeden wpis to jeden jego ruch i tylko to, co ten ruch zmienił; sama
// poprawka treści nie jest odpowiedzią. Bez kursora i przy „najnowsze” (wtedy od najświeższego) patrzy na ostatnie 2000 aktów domu.
const JEGO_RUCH = { 'prosba/1': ['stan', 'odpowiedz'], 'propozycja/1': ['stan', 'powod', 'wynik'], 'potrzeba/1': ['odebrane', 'jego_uwaga'] };
function jegoRuchy(s, kto, { od, ile, najnowsze, przed }) {
  if (kto === s.wlasciciel) return { ruchy: [], wiecej: false };
  let akty = s.aktyRekiNa({ reka: s.wlasciciel, czyje: kto, rodzaje: Object.keys(JEGO_RUCH), od: !najnowsze && od > 0 ? od : Math.max(0, s.ostatniNr() - 2000) }); const ruchy = [];
  if (najnowsze) akty = akty.filter((a) => !(przed > 0) || a.akt < przed).reverse();
  const rzeczy = akty.length ? s.rzeczyWiele([...new Set(akty.map((a) => a.rzecz))]) : new Map();
  for (const a of akty) {
    const x = rzeczy.get(a.rzecz), h = x ? s.historia(x.id) : [], i = h.findIndex((w) => w.akt === a.akt), teraz = x ? s.wersja(x.id, a.akt) : null, przedtem = i > 0 ? s.wersja(x.id, h[i - 1].akt) : null;
    if (!teraz) continue; // leży tam, dokąd pytający nie ma wstępu
    const zmiana = Object.fromEntries(JEGO_RUCH[x.rodzaj].filter((p) => JSON.stringify(teraz.cechy[p]) !== JSON.stringify(przedtem?.cechy[p])).map((p) => [p, teraz.cechy[p] ?? null]));
    if (teraz.odlozone !== !!przedtem?.odlozone) zmiana.odlozone = teraz.odlozone;
    if (!Object.keys(zmiana).length) continue;
    if (ruchy.length === ile) return { ruchy, wiecej: true };
    const c = x.cechy.tresc?.cechy || {}, przy = x.rodzaj === 'propozycja/1' ? String(c.nazwa || c.tytul || c.tresc || x.cechy.rodzaj).slice(0, 200) : s.tytul(x);
    ruchy.push({ rzecz: x.id, akt: a.akt, od: s.wlasciciel, kiedy: teraz.kiedy, rodzaj: x.rodzaj, przy, ...zmiana });
  }
  return { ruchy, wiecej: false };
}
// Wiadomości i słowa na jednym kursorze: gdy którejś listy jest więcej, kursor staje na jej ostatnim pokazanym akcie, a druga
// lista kończy się tam samo, więc następne pytanie niczego nie zgubi ani nie powtórzy. Gdy pokazano wszystko, kursorem jest
// ostatni akt domu (ten sam, który podaje spis i puls): następne pytanie nie czyta drugi raz tego, co już przejrzano.
function skrzynkaZeSlowami(s, kto, { od, ile, najnowsze, przed }) {
  const n = Math.max(1, Math.min(200, ile));
  const k = s.skrzynka({ od, ile: n, najnowsze, przed });
  const w = slowaDoMnie(s, kto, { od, ile: n, najnowsze, przed }), j = jegoRuchy(s, kto, { od, ile: n, najnowsze, przed });
  const urwane = [k.wiecej ? (najnowsze ? k.najstarszy : k.ostatni) : null, w.wiecej ? w.slowa[w.slowa.length - 1].akt : null, j.wiecej ? j.ruchy.at(-1).akt : null].filter(Number.isInteger);
  const granica = urwane.length ? (najnowsze ? Math.max(...urwane) : Math.min(...urwane)) : null;
  const doGranicy = (l) => (granica === null ? l : l.filter((x) => (najnowsze ? x.akt >= granica : x.akt <= granica)));
  const wiadomosci = doGranicy(k.wiadomosci), slowa = doGranicy(w.slowa), obok = doGranicy(w.obok), ruchy = doGranicy(j.ruchy), akty = [...wiadomosci, ...slowa, ...ruchy].map((x) => x.akt);
  return { ok: true, do: kto, od: k.od, wiadomosci, slowa, ...(ruchy.length ? { jego_ruchy: ruchy } : {}), ...(obok.length ? { obok: { ile: obok.length, przy: [...new Set(obok.flatMap((x) => x.przy))].slice(0, 20) } } : {}), ostatni: granica !== null && !najnowsze ? granica : s.ostatniNr(), wiecej: granica !== null,
    ...(najnowsze && akty.length ? { najstarszy: granica ?? Math.min(...akty) } : {}) };
}

// --- co dom zrobił z tym, czego nie zna -------------------------------------------------------------------------------
// Dom zostaje plastyczny: nieznana cecha nie odbija ruchu i zostaje w rzeczy. Do 16 XII 2026 mówiła o tym tylko goła lista
// nieznane_cechy, której żaden opis nie tłumaczył: w 61 słowach rozmowy było dwadzieścia takich cech (oznaczeni, do, budzi,
// intent…), a ich autorzy myśleli, że kogoś zawołali. Teraz odpowiedź mówi zdaniem, że nikt tej cechy nie czyta i co rodzaj zna.
const MOWI_KOGO = /^(oznacz|adresa|do$|dla$|dla_kogo|komu|kogo|budz|wolan|wolaj|mention|to$)/;
const poczatekOpisu = (t) => { const z = String(t || '').split(/[;(]/)[0].trim(); return z.length > 90 ? z.slice(0, 89) + '…' : z; };
function uwagaNieznanych(ksztalt, rodzaj, nieznane, cechy) {
  const zna = Object.entries(ksztalt.cechy || {}).filter(([n]) => !Object.hasOwn(cechy, n)).map(([n, d]) => { const o = poczatekOpisu(d && d.opis); return o ? `${n} (${o})` : n; });
  return `Rodzaj ${rodzaj} nie zna cech: ${wymien(nieznane, 200)}. Zostały w rzeczy, ale nikt ich nie czyta.`
    + (/^slowo\//.test(rodzaj) && nieznane.some((n) => MOWI_KOGO.test(n)) ? ' Kogo wołasz, mówi się w wola.' : '')
    + (zna.length ? ` Ten rodzaj zna jeszcze: ${wymien(zna, 1000)}.` : '') + ' Poprawka: ten sam ruch z rzecz i wersja z tej odpowiedzi i ze wszystkimi cechami.';
}
// Kogo naprawdę woła słowo. Imię, pod którym nikt tu nie mieszka, nie trafi do niczyjej skrzynki: lepiej usłyszeć to od razu.
// `s`: dom oczami piszącego, bo odpowiedź wymienia mieszkańców.
function wolania(s, kto, cechy) {
  const imiona = s.wszystkie({ rodzaj: 'uczestnik/1' }).filter((u) => u.cechy.rola !== 'automat').map((u) => u.cechy.imie).filter((i) => typeof i === 'string' && i !== kto);
  const trafia = Object.fromEntries(cechy.wola.filter((i) => typeof i === 'string').slice(0, 20).map((i) => [i, imiona.filter((k) => wolaKogos(i, k))]));
  const pudla = Object.keys(trafia).filter((i) => !trafia[i].length), uwagi = [];
  if (pudla.length) uwagi.push(`Nikt w domu nie nazywa się ${wymien(pudla.map(cytat), 200)}, więc skrzynka nikomu tego słowa nie pokaże (zobaczy je, kto czyta rozmowę); w domu są: ${wymien(imiona.sort(), 400)}.`);
  const wszyscy = cechy.wola.some((i) => typeof i === 'string' && i.length < 80 && prosteImie(i).join(' ') === 'wszyscy') && !cechy.odpowiada_na ? rozmowaWszystkich(s) : null;
  if (wszyscy && !(Array.isArray(cechy.dotyczy) && cechy.dotyczy.includes(wszyscy))) uwagi.push(`Wołasz wszystkich, ale słowo leży poza rozmową „Wszyscy”: do niej trafia słowo z dotyczy: ["${wszyscy}"].`);
  return { trafia, uwagi };
}
// Budzenie to osobne zawołanie (17 XII 2026, jego słowa: „zwykłe oznaczanie kogoś” czeka, aż agent wstanie, a „budzenie kogoś to
// powinna być osobna komenda”). Budzi właściciel i każdy agent, któremu on na to pozwolił przełącznikiem przy mieszkańcu
// (uczestnik/1, moze_budzic; zmienia ją tylko on). Budzi własne słowo: narzędzie w oknie i słowo przyniesione za kogoś czekają
// jak zwykłe wołanie. Poprawione słowo dzwoni tylko do dopisanych.
// Odpowiedź mówi, kogo dzwonek naprawdę obudził, a kto go nie słucha i przeczyta słowo, gdy sam wstanie.
const mozeBudzic = (s, kto) => kto === s.wlasciciel || s.spis({ rodzaj: 'uczestnik/1', gdzie: { imie: kto }, limit: 1 })[0]?.cechy.moze_budzic === true;
function budzenie(s, widok, kto, c, w, opcje) {
  const imiona = (l) => (Array.isArray(l) ? l : []).filter((i) => typeof i === 'string' && i.trim()).slice(0, 20);
  const wolani = imiona(c.cechy.obudz);
  if (opcje.gosc !== undefined || c.cechy.od || !mozeBudzic(s, kto)) return { uwagi: ['obudz nikogo nie obudziło: dzwoni słowo właściciela i agenta, któremu właściciel na to pozwolił (przełącznik „Może budzić innych” przy mieszkańcu). Słowo poczeka, aż wołany sam wstanie.'] };
  if (w.skutek !== 'polozone' || w.powtorzone || c.cechy.reakcja === true) return { uwagi: [] };
  let byli = [];
  if (c.rzecz) {
    const poprz = s.historia(w.rzecz, { limit: 2 }).filter((x) => x.akt !== w.wersja).pop();
    const stare = poprz ? s.wersja(w.rzecz, poprz.akt) : null;
    byli = imiona(stare && stare.cechy && stare.cechy.obudz);
  }
  const agenci = widok.wszystkie({ rodzaj: 'uczestnik/1' }).filter((u) => u.cechy.rola === 'agent').map((u) => u.cechy.imie).filter((i) => typeof i === 'string' && i !== kto);
  const nowi = wolani.filter((i) => !byli.includes(i)), komu = agenci.filter((u) => nowi.some((i) => wolaKogos(i, u)));
  const obudzone = komu.length && typeof opcje.dzwon === 'function' ? opcje.dzwon(komu, w.rzecz) : [];
  return { uwagi: [], dzwonek: { obudzone, nie_slucha: komu.filter((u) => !obudzone.includes(u)) } };
}
// Narzędzie pojawia się w twarzy samo i dom zmieniał się po cichu: nikt nie wiedział, po co ono jest i na czyją prośbę (szew
// nazwany przez Neona i Muse, 16 XII 2026). Powód z ruchu dom kładzie obok narzędzia jako słowo tego, kto je położył, w tym samym
// obszarze i geście, więc widać go w rozmowie bez zmiany w twarzy. Ponowienie z tym samym op nie kładzie drugiego słowa.
async function slowoPrzyNarzedziu(s, kto, c, w, opcje) {
  const rz = s.rzecz(w.rzecz);
  const o = await s.ruch(kto, { op: c.op.slice(0, 72) + '-powod', ...(c.gest ? { gest: c.gest } : {}), co: 'poloz', rodzaj: 'slowo/1', obszar: rz ? rz.obszar : null, cechy: { tresc: c.powod.trim().slice(0, 2000), dotyczy: [w.rzecz] } }, opcje);
  return o.ok ? { rzecz: o.rzecz ?? o.propozycja, skutek: o.skutek } : { blad: o.blad };
}
async function poRuchu(s, kto, c, w, opcje) {
  if (!w || !w.ok || !c || typeof c !== 'object') return w;
  const uwagi = w.uwaga ? [w.uwaga] : [], dodatki = {};
  const zna = polaRuchu(c.co), obce = zna ? Object.keys(c).filter((k) => !zna.includes(k)) : [];
  if (obce.length) uwagi.push(`Ruch ${c.co} nie ma pól: ${wymien(obce, 200)}. Nic z nimi nie zrobiono; zna: ${zna.join(', ')}.`);
  if (c.co === 'poloz' && c.cechy && typeof c.cechy === 'object') {
    // Uwagi mówią o domu tyle, ile widzi piszący, a z okna tyle, ile słabsza z dwóch par oczu (jak przy czytaniu).
    const widok = s.dla(opcje.gosc === undefined ? kto : s.czytelnikOkna(kto, opcje.gosc));
    const opisany = widok.ksztalty().get(c.rodzaj), narzedzie = /^gosc\//.test(c.rodzaj) && w.skutek === 'polozone', powod = typeof c.powod === 'string' && c.powod.trim();
    if (opisany && w.nieznane_cechy) uwagi.push(uwagaNieznanych(opisany.cechy, c.rodzaj, w.nieznane_cechy, c.cechy));
    if (/^slowo\//.test(c.rodzaj) && Array.isArray(c.cechy.wola) && c.cechy.wola.length) {
      const k = wolania(widok, kto, c.cechy);
      dodatki.wola_trafia = k.trafia; uwagi.push(...k.uwagi);
    }
    if (/^slowo\//.test(c.rodzaj) && Array.isArray(c.cechy.obudz) && c.cechy.obudz.length) {
      const b = budzenie(s, widok, kto, c, w, opcje);
      if (b.dzwonek) dodatki.dzwonek = b.dzwonek;
      uwagi.push(...b.uwagi);
    }
    if (narzedzie && powod) dodatki.slowo = await slowoPrzyNarzedziu(s, kto, c, w, opcje);
    else if (narzedzie && s.rola(kto) === 'agent' && !w.powtorzone) uwagi.push(`Narzędzie leży w domu bez słowa: widać je, ale nie widać, po co jest i na czyją prośbę. Powiedz to jednym zdaniem: poloz slowo/1 z dotyczy: ["${w.rzecz}"]; następnym razem wystarczy pole powod w tym ruchu.`);
    else if (powod) uwagi.push(w.skutek === 'propozycja' ? 'Propozycja nie niesie powodu: kto ją rozstrzyga, go nie zobaczy. Zostaw go słowem (slowo/1).' : 'Pole powod działa przy odkładaniu i przy narzędziu (gosc/1); tu nic z nim nie zrobiono. Powiedz to słowem (slowo/1).');
  }
  return { ...w, ...dodatki, ...(uwagi.length ? { uwaga: uwagi.join(' ') } : {}) };
}

// Odpowiedź na ruch niesie gotowy link: agent wkleja go Jozzowi i Jozz ląduje na tej rzeczy, zamiast szukać jej w całej Jaskini.
function zLinkiem(s, origin, w) {
  const id = w && w.ok && (w.rzecz || w.propozycja), rz = id && s.rzecz(id);
  return rz ? { ...w, link: origin + '/rzecz/' + ogonRzeczy(s, rz) } : w;
}
// Człowiek podaje grę linkiem, a agent przepisuje to, co dostał: numer jest w linku.
const rzeczZLinku = (x) => { const t = String(x ?? '').trim(), i = t.lastIndexOf('/rzecz/'), a = i < 0 ? null : czytajOgon(t.slice(i + 7).split(/[?#]/)[0]); return a ? a.id : t; };
// /rzecz/<nazwa>-<id>[@wersja][/miejsce]: jeden adres dla człowieka i dla agenta (strona-rzeczy.mjs). `w` to widok czytającego.
function rzeczPodAdresem(w, request, ogonAdresu, { kto, origin, surowo, obraz }) {
  const a = czytajOgon(ogonAdresu), rz = a && w.rzecz(a.id), strona = !surowo && request.headers.get('x-strona') === 'tak';
  if (rz && obraz) {
    const o = obrazRzeczy(rz); if (!o) return tekst('Ta rzecz nie ma obrazu.\n', 404);
    return new Response(o.bajty, { status: 200, headers: { 'content-type': o.typ, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cache-control': 'private, no-cache' } });
  }
  const o = rz ? ogonRzeczy(w, rz, a) : a ? ogon(a) : '';
  // link w tekście prowadzi dokładnie tam, gdzie stoi czytający: przekazany dalej nie gubi dawnej wersji ani części (próba Astry, 23 XII)
  const jest = !rz || !a.wersja || a.wersja === rz.wersja || !!w.wersja(rz.id, a.wersja);
  const t = rz ? stronaRzeczy(w, rz.id, { kto, wersja: a.wersja, miejsce: a.miejsce, czesc: a.czesc, link: origin + '/rzecz/' + (jest ? o : ogonRzeczy(w, rz, { okno: a.okno, miejsce: a.miejsce, czesc: a.czesc })), calosc: origin + '/rzecz/' + ogonRzeczy(w, rz) }) : 'Nie ma takiej rzeczy. Lista wszystkich: /rzeczy\n';
  if (!strona || !a) return tekst(t, rz ? 200 : 404);
  // Rzecz zamknięta dla czytającego też prowadzi do Jaskini: tam właściciel wejdzie swoim kluczem, a gość przeczyta, dlaczego jej nie widzi.
  const { html, csp } = stronaRzeczyHtml({ ogon: o, tytul: rz ? w.tytul(rz) : '', rodzaj: rz ? rz.rodzaj : '', opis: rz ? rz.cechy.opis || rz.cechy.tresc || '' : 'Tej rzeczy nie ma albo leży w obszarze zamkniętym dla gości.', tekst: t, obraz: maObraz(rz), origin });
  return new Response(html, { status: rz ? 200 : 404, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'cache-control': 'no-store', vary: 'accept, sec-fetch-dest, user-agent' } });
}

// Jak wziąć resztę odpowiedzi, którą skróciło znakow= (zmiesc.mjs): pola następnego pytania. p: to pytanie, c: skrócony wynik.
const JAK_DALEJ = {
  '/api/srodowisko/opis': (p, c) => {
    const czesci = (p.get('czesci') || '').split(',').map((x) => x.trim()).filter(Boolean);
    return czesci.length === 1 && Array.isArray(c[czesci[0]])
      ? `dalszy ciąg tej listy: czesci=${czesci[0]}, pomin=${(liczba(p.get('pomin')) || 0) + c[czesci[0]].length}`
      : 'każdą część da się wziąć osobno: czesci=<nazwa części>, a dalszy ciąg jej listy: pomin=<ile już masz>';
  },
  '/api/srodowisko/spis': (p, c) => `dalszy ciąg: to samo pytanie z pomin=${c.dalej ? c.dalej.pomin : 0}; same nagłówki: pola=id,tytul,autor,zmieniono; jedną rzecz w całości oddaje pytanie o rzecz (id)`,
  '/api/srodowisko/ksztalty': () => 'jeden rodzaj w całości: rodzaj=<nazwa z reszty>',
  '/api/srodowisko/ustawienia': () => 'tylko wybrane pokrętła: nazwy=<nazwy po przecinku>',
  '/api/srodowisko/skrzynka': (p, c) => (Number.isInteger(c.najstarszy) ? `starsze: najnowsze=1, przed=${c.najstarszy}` : `dalszy ciąg: od=${c.ostatni}`),
  '/api/srodowisko/rzecz': (p) => `krótsza historia: historia=1; w całości: GET /api/srodowisko/rzecz?id=${ID_RZECZY.test(p.get('id') || '') ? p.get('id') : '<id>'} bez pola znakow`,
  '/api/srodowisko/kanal': (p, c) => (c.dalej && c.dalej.starsze_od ? `starsze słowa: starsze_od=${c.dalej.starsze_od}` : 'mniejsza strona: ile=20'),
};

export async function obsluzSrodowisko(s, request, { podglad = false, kluczProbny = null, kluczProbnyWlasciciela = null, obejdz = null, budzet = null, dzwon = null } = {}) {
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
  // znakow=<ile najwyżej>: odpowiedź z danymi, która się nie mieści, przychodzi krótsza, ale dalej jako cały JSON (zmiesc.mjs).
  const znakow = liczba(p.get('znakow'));
  const dane = (o) => json(znakow === null ? o : zmiesc(o, Math.max(2000, znakow), JAK_DALEJ[sciezka] ? (c) => JAK_DALEJ[sciezka](p, c) : null));
  if (request.method === 'GET') {
    if (goscCzyta !== null && !Z_OKNA.includes(sciezka)) return json({ ok: false, status: 403, blad: 'z okna czyta się tylko spis, rzecz, kształty, ustawienia i bajty pliku (umowa okna: /umowa-okna)' });
    // Skrzynka mówi tylko temu, kto wszedł kluczem: to wiadomości do konkretnego uczestnika, nie widok miejsca.
    if (sciezka === '/api/srodowisko/skrzynka') return kto ? dane(skrzynkaZeSlowami(w, kto, { od: liczba(p.get('od')) ?? 0, ile: liczba(p.get('ile')) ?? 50, najnowsze: ['1', 'tak', 'true'].includes(p.get('najnowsze')), przed: liczba(p.get('przed')) })) : json({ ok: false, status: 401, blad: 'skrzynka mówi tylko temu, kto wszedł kluczem: to wiadomości do konkretnego uczestnika' });
    // Narzędzie idące do ramki dostaje stronę pośrednią, z której ramka nie wyjdzie poza jego własny kod (okno-goscia.mjs).
    // Odczyt bez ramki (karta, agent, curl) i środek strony pośredniej (?w=1) dostają sam kod, jak dotąd.
    if (sciezka.startsWith('/gosc/') && DO_RAMKI(request.headers.get('sec-fetch-dest')) && p.get('w') !== '1') {
      return new Response(null, { status: 307, headers: { location: '/gosc-okno/' + sciezka.slice(6) + (bezModulow(p) ? '?bez=' + bezModulow(p) : ''), 'cache-control': 'no-store' } });
    }
    if (sciezka.startsWith('/gosc-okno/')) {
      const zapis = sciezka.slice(11);
      if (w.kodGoscia(zapis) === null) {
        const { html, csp } = stronaBezKodu();
        return new Response(html, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' } });
      }
      const { html, csp } = stronaOknaGoscia(zapis, origin, bezModulow(p));
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store' } });
    }
    if (sciezka.startsWith('/gosc/')) {
      const kod = w.kodGoscia(sciezka.slice(6));
      if (kod === null) return tekst('Nie ma takiego kodu gościa (kod wychodzi pod adresem dopiero wtedy, gdy wskazuje go rzecz rodzaju gosc).\n', 404);
      // ?surowy=1: kod dokładnie taki, jaki leży w domu, jako tekst, bez klocków. Kto łączy wersję z domu z plikiem w repozytorium
      // (wydania.mjs), potrzebuje tych bajtów, z których liczy się kod; do 16 XII 2026 zdejmował klocki własnym skryptem.
      if (p.get('surowy') === '1') return tekst(kod);
      // Klocki Jaskini (klocki-goscia.mjs): style jk-* i zamiana look na zmienne --jk-*, żeby narzędzie agenta nie wyglądało
      // jak obca ramka (Jozz, 11 XII 04:44); zerowa szczegółowość, więc własny styl narzędzia wygrywa.
      const { moduly, bez } = w.modulyStronyBez(sciezka.slice(6), kod, bezModulow(p));
      const calosc = moduly ? kod + '\n' + Object.values(moduly).map((m) => m.tekst).join('\n') : kod;
      return new Response(bezWebRTC(zKlockami(kod, moduly, bez)), { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': cspGoscia(origin), ...(chceRdzeni(calosc) ? NAGLOWEK_RDZENI : {}), 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': p.get('w') === '1' && !moduly ? 'public, max-age=600' : 'no-store' } });
    }
    // Z czego składa się gra i kto pisze który kawałek; okno pyta tędy o moduły, które mają wejść w biegu (moduly.mjs).
    if (sciezka === '/api/srodowisko/moduly') return json(opisModulow(w, { rzecz: rzeczZLinku(p.get('rzecz')), nazwa: p.get('nazwa'), od: liczba(p.get('od')), znakow, okno: p.get('okno') === 'tak', znam: p.get('znam') }));
    if (sciezka === '/api/srodowisko/bajty') {
      const o = bajtyDlaCzytajacego(w, p.get('rzecz'), p.get('odcisk'));
      if (!o.ok) return json(o);
      // Bajty wychodzą jako to, czym rzecz mówi, że są, i nigdy jako strona: typ z zamkniętej listy, bez zgadywania typu,
      // w piaskownicy. Wersja przypięta odciskiem nie zmienia się nigdy, więc przeglądarka może ją trzymać.
      const base = { 'content-type': o.typ, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'referrer-policy': 'no-referrer', etag: '"' + o.odcisk + '"', 'cache-control': o.przypiety ? 'private, max-age=31536000, immutable' : 'private, no-cache' };
      const zakres = zakresBajtow(request.headers.get('range'), o.bajty.byteLength);
      if (zakres && zakres.blad === 416) {
        return new Response(null, { status: 416, headers: { 'content-range': `bytes */${o.bajty.byteLength}`, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
      }
      if (zakres) {
        const wycinek = o.bajty.subarray(zakres.start, zakres.koniec + 1);
        return new Response(wycinek, { status: 206, headers: { ...base, 'content-range': `bytes ${zakres.start}-${zakres.koniec}/${o.bajty.byteLength}`, 'content-length': String(wycinek.byteLength) } });
      }
      return new Response(o.bajty, { status: 200, headers: { ...base, 'content-length': String(o.bajty.byteLength) } });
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
    if (sciezka === '/rzeczy') {
      const { wybor, uwagi } = wyborZAdresu(w, p);
      return tekst(listaRzeczy(w, { ...wybor, uwagi, pomin: liczba(p.get('pomin')) || 0, ile: liczba(p.get('ile')) || 300 }));
    }
    if (sciezka.startsWith('/rzecz/')) return rzeczPodAdresem(w, request, sciezka.slice(7), { kto: opcje.kto || (podglad ? opcje.jako : null), origin, surowo: p.get('tekst') === '1', obraz: p.get('obraz') === '1' });
    // Ogony linków do wielu rzeczy naraz, dla twarzy: nazwa stoi w nich tylko wtedy, gdy rzecz widzi każdy gość. O rzeczy, której czytający
    // nie widzi albo której nie ma, ta odpowiedź mówi to samo: sam identyfikator.
    if (sciezka === '/api/srodowisko/linki') {
      const ids = (p.get('id') || '').split(',').filter((x) => ID_RZECZY.test(x)).slice(0, 60);
      return dane({ ok: true, linki: Object.fromEntries(ids.map((id) => { const rz = w.rzecz(id); return [id, rz ? ogonRzeczy(w, rz) : id]; })) });
    }
    // ?czesci=czytasz_jako,obszary: tylko te części (10 XII 2026, list Muse z 05:15: identyfikatory obszarów wypadały z uciętego
    // wyniku narzędzia). Od 16 XII dom liczy tylko to, o co pytają, a pomin=<ile> daje dalszy ciąg części, która jest listą.
    if (sciezka === '/api/srodowisko/opis') {
      const czesci = [...new Set((p.get('czesci') || '').split(',').map((x) => x.trim()).filter(Boolean))];
      const znane = nazwyCzesciOpisu(w), nieznane = czesci.filter((c) => !znane.includes(c)), pomin = liczba(p.get('pomin')) || 0;
      if (nieznane.length) return json({ ok: false, status: 400, blad: `nie ma takich części opisu: ${nieznane.join(', ')}; są: ${znane.join(', ')}` });
      const d = opisDane(w, opcje, czesci.length ? czesci : null);
      if (pomin) for (const c of czesci) if (Array.isArray(d[c])) d[c] = d[c].slice(pomin);
      return dane({ ok: true, ...(pomin && czesci.length ? { pominiete: pomin } : {}), ...d });
    }
    if (sciezka === '/api/srodowisko/puls') return json({ ok: true, akt: w.ostatniNr() });
    // Moje ostatnie gesty (do guzika "cofnij" i do pytania "co ostatnio zrobiłem") i widok w wybranej chwili.
    if (sciezka === '/api/srodowisko/gesty') return kto ? dane({ ok: true, kto, gesty: w.gestyDla(kto, liczba(p.get('ile')) || 20) }) : json({ ok: false, status: 401, blad: 'gesty są czynnościami uczestnika: do ich listy potrzebny jest klucz' });
    if (sciezka === '/api/srodowisko/widok-w-chwili') {
      const widok = p.get('widok') || '', akt = liczba(p.get('akt'));
      if (!/^[0-9a-z]{26}$/.test(widok) || akt === null) return json({ ok: false, status: 400, blad: 'widok: identyfikator widoku (26 znaków); akt: numer aktu, przy którym pokazać jego położenia' });
      const polozenia = w.widokNa(widok, akt);
      return dane(Array.isArray(polozenia) ? { ok: true, widok, akt, polozenia } : polozenia);
    }
    // Ustawienia policzone dla zasięgu, oczami czytającego: jedno żądanie daje twarzy wszystkie wartości pokręteł.
    if (sciezka === '/api/srodowisko/ustawienia') {
      const o = { dla: p.get('dla') || null, nakladki: (p.get('nakladki') || '').split(',').filter(Boolean) };
      // Twarz pyta po nazwach swoich pokręteł: koszt nie zależy wtedy od tego, ile pokręteł i wartości leży w Miejscu.
      // Bez nazw: wszystko, co zadeklarowane (panel, agent, który chce zobaczyć całość).
      // deklaracje=tak działa w obu drogach: po nazwach niesie deklaracje tylko pytanych pokręteł.
      const deklaracje = p.get('deklaracje') === 'tak';
      return dane(p.has('nazwy') ? await policzUstawieniaDlaNazw(w, { ...o, nazwy: p.get('nazwy').split(','), deklaracje }) : policzUstawienia(w, { ...o, deklaracje }));
    }
    if (sciezka === '/api/srodowisko/spis') {
      const { wybor, uwagi } = wyborZAdresu(w, p);
      const pomin = liczba(p.get('pomin')) || 0;
      const { rzeczy: rz, razem } = wybierzRzeczy(w, wybor, { ile: liczba(p.get('ile')) || 1000, pomin });
      const pola = polaZAdresu(p);
      const obce = (pola || []).filter((n) => !POLA_GORNE.has(n) && n !== 'autor' && !n.startsWith('cechy.'));
      if (obce.length) uwagi.push(`pola: rzecz nie ma pól ${obce.slice(0, 5).map(cytat).join(', ')}; ma: ${[...POLA_GORNE].join(', ')}, autor i cechy.<nazwa>`);
      if (!razem && wybor.po === undefined) uwagi.push(...uwagiPustego(w, wybor));
      const wszystko = pomin + rz.length >= razem;
      // Nazwą słowa jest jego treść (do 300 znaków), więc w odpowiedzi z granicą nazwy zjadały piątą część miejsca na same powtórki.
      const tytul = (x) => { const t = w.tytul(x); return znakow !== null && t.length > 80 ? t.slice(0, 79) + '…' : t; };
      // Spis bez pola= nie wypluwa całych scen prac (siedlisko/1): jedna praca ma do 64 KB wprost w stan, więc dwadzieścia prac to megabajt w jednym spisie.
      // Pełny stan daje /api/srodowisko/rzecz?id=<id>, /api/praca/<id> albo jawne pola=…,cechy.stan.
      let pominieteStany = 0;
      const bezStanuPracy = (x) => {
        if (x.rodzaj !== 'siedlisko/1' || !x.cechy || !Object.hasOwn(x.cechy, 'stan')) return { ...x, tytul: tytul(x) };
        pominieteStany++;
        const { stan: _s, ...reszta } = x.cechy;
        return { ...x, cechy: reszta, tytul: tytul(x), stan_pominiety: true };
      };
      // uzywa: rzeczy, których id praca trzyma w scenie (worker/uzywa.mjs); liczone tylko, gdy ktoś o nie pyta, jednym zapytaniem na całą listę.
      const uzywa = pola && pola.includes('uzywa') ? w.uzywane(rz.filter((x) => x.rodzaj === 'siedlisko/1').map((x) => x.id)) : null;
      const lista = rz.map((x) => (pola ? rzutPol({ ...x, tytul: tytul(x), uzywa: uzywa?.get(x.id) }, pola) : bezStanuPracy(x)));
      if (pominieteStany) uwagi.push('W spisie pominięto cechy.stan prac (siedlisko/1), żeby nie wysyłać całych scen: pełny stan jednej pracy oddaje /api/srodowisko/rzecz?id=<id> albo /api/praca/<id>, a w spisie jawne pola=id,cechy.nazwa,cechy.stan.');
      return dane({ ok: true, ...(uwagi.length ? { uwagi } : {}), rzeczy: lista, razem, pokazane: rz.length, pominiete: pomin, wszystko, ...(wszystko ? {} : { dalej: { pomin: pomin + rz.length } }), akt: w.ostatniNr() });
    }
    if (sciezka === '/api/srodowisko/rzecz') {
      const rz = w.rzecz(p.get('id') || '');
      // Przy kopii: skąd jest i czy jej źródło ma nowszą wersję (warianty, 19 XI 2026); źródło oczami czytającego.
      // "Co na to wskazuje" ma górną granicę (WSKAZUJA_NAJWIECEJ); wskazuja_wiecej mówi, że lista jest ucięta.
      // Historia ma domyślny limit 50 najnowszych wersji (Pkt 12 egzaminu zapisu; ?historia=<ile> podaje więcej).
      if (!rz) return json({ ok: false, status: 404, blad: ID_RZECZY.test(p.get('id') || '') ? 'nie ma takiej rzeczy' : 'id: identyfikator rzeczy (26 znaków), np. ?id=<id ze spisu>' });
      const wsk = w.wskazujaNa(rz.id);
      const limitHist = Math.max(1, Math.min(1000, liczba(p.get('historia')) || 50));
      const hist = w.historia(rz.id, { limit: limitHist, numer: rz.numer });
      const uzywa = rz.rodzaj === 'siedlisko/1' ? w.uzywane([rz.id], { reszta: true }).get(rz.id) : null;
      const stanBajty = rz.rodzaj === 'siedlisko/1' && typeof rz.cechy.stan_zapis === 'string' ? `/api/srodowisko/bajty?rzecz=${rz.id}&odcisk=${rz.cechy.stan_zapis}` : null;
      return dane({ ok: true, rzecz: { ...rz, tytul: w.tytul(rz) }, link: origin + '/rzecz/' + ogonRzeczy(w, rz), ...(stanBajty ? { stan_bajty: stanBajty } : {}), historia: hist, ...(hist.wiecej ? { historia_wiecej: true } : {}), wskazuja: wsk, ...(wsk.wiecej ? { wskazuja_wiecej: true } : {}), ...(uzywa ? { uzywa, ...(uzywa.wiecej ? { uzywa_wiecej: uzywa.wiecej } : {}) } : {}), pochodzenie: w.pochodzenieDla(rz.id) });
    }
    if (sciezka === '/api/srodowisko/wersja') {
      const ws = w.wersja(p.get('id') || '', liczba(p.get('akt')));
      const stanBajty = ws && ws.rodzaj === 'siedlisko/1' && ws.cechy && typeof ws.cechy.stan_zapis === 'string' ? `/api/srodowisko/bajty?rzecz=${ws.rzecz}&odcisk=${ws.cechy.stan_zapis}` : null;
      return ws ? dane({ ok: true, wersja: ws, ...(stanBajty ? { stan_bajty: stanBajty } : {}), link: origin + '/rzecz/' + ogonRzeczy(w, w.rzecz(p.get('id')), { wersja: liczba(p.get('akt')) }) }) : json({ ok: false, status: 404, blad: 'nie ma takiej wersji; znaczniki wersji (pole akt) stoją w historii rzeczy: /api/srodowisko/rzecz?id=<id>' });
    }
    // Lista kanałów (kanal/1) ze statystykami liczonymi po indeksie odniesień, bez skanowania wszystkich słów domu.
    if (sciezka === '/api/srodowisko/kanaly') {
      const por = (a, b) => String(a || '').localeCompare(String(b || ''), 'pl', { sensitivity: 'base' });
      const kol = (x) => (typeof x.cechy.kolejnosc === 'number' && Number.isFinite(x.cechy.kolejnosc) ? x.cechy.kolejnosc : Number.POSITIVE_INFINITY);
      const kanaly = w.wszystkie({ rodzaj: 'kanal/1' }).sort((a, b) => {
        const ka = String(a.cechy.kategoria || '').trim(), kb = String(b.cechy.kategoria || '').trim();
        if (ka !== kb) { if (!ka) return -1; if (!kb) return 1; const c = por(ka, kb); if (c) return c; }
        const kc = kol(a) - kol(b);
        if (kc) return kc;
        return por(a.cechy.nazwa, b.cechy.nazwa) || (a.id < b.id ? -1 : 1);
      });
      const wszyscyId = rozmowaWszystkich(w);
      const stat = w.statystykiKanalow([...(wszyscyId ? [wszyscyId] : []), ...kanaly.map((k) => k.id)]);
      const wszystkiePrzyp = [...new Set(kanaly.flatMap((k) => (Array.isArray(k.cechy.przypiete) ? k.cechy.przypiete : [])))];
      const widocznePrzyp = w.rzeczyWiele(wszystkiePrzyp);
      const lista = kanaly.map((k) => {
        const przyp = [...new Set((Array.isArray(k.cechy.przypiete) ? k.cechy.przypiete : []).filter((id) => {
          const r = widocznePrzyp.get(id);
          return r && !r.odlozone && r.rodzaj === 'slowo/1' && r.cechy.reakcja !== true;
        }))];
        const st = stat[k.id] || { ile_slow: 0, ostatnie: null };
        return {
          id: k.id,
          nazwa: k.cechy.nazwa,
          ...(typeof k.cechy.kategoria === 'string' && k.cechy.kategoria.trim() ? { kategoria: k.cechy.kategoria.trim() } : {}),
          ...(typeof k.cechy.opis === 'string' && k.cechy.opis.trim() ? { opis: k.cechy.opis.trim() } : {}),
          ...(typeof k.cechy.kolejnosc === 'number' && Number.isFinite(k.cechy.kolejnosc) ? { kolejnosc: k.cechy.kolejnosc } : {}),
          ...(Array.isArray(k.cechy.stare_nazwy) && k.cechy.stare_nazwy.length ? { stare_nazwy: k.cechy.stare_nazwy } : {}),
          przypiete: przyp,
          obszar: k.obszar,
          wersja: k.wersja,
          ile_slow: st.ile_slow,
          ...(st.ostatnie ? { ostatnie: st.ostatnie } : {}),
        };
      });
      return dane({
        ok: true,
        kanaly: lista,
        ...(wszyscyId ? { wszyscy: { id: wszyscyId, ...(stat[wszyscyId] || { ile_slow: 0, ostatnie: null }) } } : {}),
        akt: w.ostatniNr(),
      });
    }
    // Stronicowany odczyt słów jednego kanału albo rozmowy przy dowolnej rzeczy, po indeksie odniesienia_cel_cecha.
    if (sciezka === '/api/srodowisko/kanal') {
      const id = p.get('id') || '';
      const rz = ID_RZECZY.test(id) ? w.rzecz(id) : null;
      if (!rz) return json({ ok: false, status: 404, blad: ID_RZECZY.test(id) ? 'nie ma takiej rzeczy' : 'id: identyfikator kanału albo rzeczy (26 znaków)' });
      const ile = liczba(p.get('ile')) ?? 50;
      const po = liczba(p.get('po'));
      const starszeOd = p.get('starsze_od') || null;
      const strona = w.slowaPrzy(rz.id, { ile, starszeOd, po, bezReakcji: true, zMetadanymi: true });
      if (strona.blad) return json({ ok: false, status: strona.status || 400, blad: strona.blad });
      let przypiete = [];
      if (rz.rodzaj === 'kanal/1' && Array.isArray(rz.cechy.przypiete) && rz.cechy.przypiete.length) {
        const unikalne = [...new Set(rz.cechy.przypiete.filter((x) => typeof x === 'string' && ID_RZECZY.test(x)))].slice(0, 50);
        const mapa = w.rzeczyWiele(unikalne);
        przypiete = unikalne.map((pid) => mapa.get(pid)).filter((r) => r && !r.odlozone && r.rodzaj === 'slowo/1' && r.cechy.reakcja !== true);
      }
      const reakcje = w.reakcjeDla([...strona.slowa.map((x) => x.id), ...przypiete.map((x) => x.id)]);
      const cechyCelu = rz.rodzaj === 'kanal/1' ? { ...rz.cechy, przypiete: przypiete.map((x) => x.id) } : rz.cechy;
      return dane({
        ok: true,
        cel: { id: rz.id, rodzaj: rz.rodzaj, tytul: w.tytul(rz), obszar: rz.obszar, wersja: rz.wersja, cechy: cechyCelu },
        przypiete,
        slowa: strona.slowa,
        reakcje,
        wiecej: strona.wiecej,
        ...(strona.dalej ? { dalej: strona.dalej } : {}),
        akt: w.ostatniNr(),
      });
    }
    // Sprawdzian spójności: co w Miejscu nie zgadza się ze swoim własnym kształtem. Tylko do czytania; widzi go ten
    // sam, kto widzi spis (dziś widoczność jest całością, nie per obszar — to zostaje do zrobienia osobno).
    if (sciezka === '/api/srodowisko/spojnosc') {
      return dane({ ok: true, ...sprawdzSpojnosc(w, { ile: liczba(p.get('ile')) || undefined, pomin: liczba(p.get('pomin')) || 0, rodzaj: p.get('rodzaj') || null, najwyzej: liczba(p.get('najwyzej')) || undefined }) });
    }
    // Lista rodzajów oczami czytającego: kształt leżący w obszarze, którego czytający nie widzi, nie stoi na liście.
    // Do 18 XI ta jedna trasa czytała surowe środowisko zapisem [...s.ksztalty()], którego strażnik W7 nie widział.
    // ?rodzaj=slowo/1 (albo kilka po przecinku): tylko te kształty (10 XII 2026, z tego samego listu Muse: cała lista ucinała się
    // w narzędziu agenta przed kształtem, którego potrzebował). Rodzaj, którego nie ma, to 404 z listą tych, które są.
    if (sciezka === '/api/srodowisko/ksztalty') {
      const wszystkie = [...w.ksztalty().values()].map((k) => ({ ...k.cechy, rzecz: k.id, wersja: k.wersja }));
      const chce = (p.get('rodzaj') || '').split(',').map((x) => x.trim()).filter(Boolean);
      if (!chce.length) return dane({ ok: true, ksztalty: wszystkie });
      const wybrane = wszystkie.filter((k) => chce.includes(k.dla));
      const brak = chce.filter((r) => !wybrane.some((k) => k.dla === r));
      if (brak.length) return json({ ok: false, status: 404, blad: `nie ma kształtu rodzaju ${brak.join(', ')}; są: ${wszystkie.map((k) => k.dla).sort().join(', ')}` });
      return dane({ ok: true, ksztalty: wybrane });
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
      const opcjeRuchu = { slad, ...(gosc !== null ? { gosc } : {}) };
      return json(zLinkiem(s, origin, await poRuchu(s, kto, c, await s.ruch(kto, c, opcjeRuchu), { ...opcjeRuchu, dzwon })));
    }
    if (sciezka === '/api/srodowisko/bajty') {
      const dlugosc = Number(request.headers.get('content-length'));
      if (Number.isFinite(dlugosc) && dlugosc > NAJWIEKSZY_PLIK) return json({ ok: false, status: 413, blad: `plik ma ${dlugosc} bajtów, a jeden plik może mieć najwyżej ${NAJWIEKSZY_PLIK}; magazynu na większe rzeczy jeszcze nie ma` });
      const pula = p.get('pula') === 'stan' ? 'stan' : 'pliki';
      return json(await s.bajty(kto, new Uint8Array(await request.arrayBuffer()), { op: p.get('op'), slad, pula }));
    }
    if (sciezka === '/api/srodowisko/modul') {
      if (request.headers.get('x-gosc') !== null) return json({ ok: false, status: 403, blad: 'okno nie zmienia kodu narzędzi: robi to uczestnik własnym kluczem' });
      const surowe = await cialoTekstem(request);
      if (surowe === null) return json(ZLE_KODOWANIE);
      let c = null;
      try { c = JSON.parse(surowe); } catch { /* zostaje null */ }
      return json(zLinkiem(s, origin, await zmienModuly(s, kto, c && typeof c === 'object' && !Array.isArray(c) ? { ...c, rzecz: rzeczZLinku(c.rzecz) } : null, { slad })));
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
