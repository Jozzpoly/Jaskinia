// Samowyjaśnianie: tekst, którym Miejsce samo mówi, co w nim jest i jak coś dołożyć (17 XI 2026). Status: próba.
// Wszystko tu powstaje z danych w chwili pytania. Stałe są tylko zdania opisujące drzwi i umowę okna.
// Goły tekst, bo najsłabsze ciało agenta umie tylko wejść pod adres i przeczytać.
import { opisModulow } from './moduly.mjs';
import { TYPY, STOPNIE, USTAWIENIA } from './srodowisko.mjs';
import { zBase64, stanZBajtow, NAJWIEKSZY_PLIK } from './pliki.mjs';
import { znajdz } from '../public/praca-zywa.mjs';
import { OBSERWATOR, PREFIKS_PLIKU } from './obserwator.mjs';
import { WERSJA } from './miejsce.mjs';
import { ETAPY } from './ziarna.mjs';
import { stanWydan } from './wydania.mjs';
import { CZASOWNIKI_REKI } from '../public/reka.mjs';
import { UMOWA_PRACY } from './umowa-praca.mjs';
import { UMOWA_GRY, UMOWA_GRY_KTORA_JEST } from './umowa-gra.mjs';
import { UZYWA_NAJWIECEJ } from './uzywa.mjs';

const dzien = (iso) => String(iso).replace('T', ' ').slice(0, 16) + ' UTC';
const wiersze = (...w) => w.flat(9).filter((x) => x !== null && x !== undefined && x !== false).join('\n');
// Ilu gości mówi którym pokoleniem umowy okna: pierwszy pomiar tego, czy stare pokolenie jest jeszcze używane.
// Imię aktora do przeczytania: ruch z okna stoi w dzienniku pod imieniem gosc-<id>, więc obok podajemy, które to narzędzie.
const ktoJest = (s, kto) => { if (typeof kto === 'string' && kto.startsWith('gosc-')) { const g = s.rzecz(kto.slice(5)); if (g) return `${kto} (narzędzie "${obetnij(s.tytul(g), 40)}")`; } return kto; };
const umowyWUzyciu = (goscie) => { const m = new Map(); for (const g of goscie) { const u = g.umowa || 'bez umowy'; m.set(u, (m.get(u) || 0) + 1); } return [...m].sort().map(([u, n]) => `${u}: ${n}`).join(', '); };
const obetnij = (s, n = 110) => { s = String(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

export const CO_ZNACZY = {
  nic: 'ruchy agentów są odrzucane',
  proponowac: 'każdy ruch agenta staje się propozycją i czeka na właściciela',
  porzadkowac: 'układ ma skutek od razu, zmiana treści jest propozycją',
  prowadzic: 'agenci dokładają i zmieniają sami, ruch ma skutek od razu',
};

// Czasowniki ręki w tym samym kształcie co pozostałe: nazwa zaczyna się od "reka:", a `ktoredy` mówi twarz i gest.
export function czasownikiReki() {
  return CZASOWNIKI_REKI.map((c) => ({ nazwa: 'reka:' + c.nazwa, ktoredy: `ręka na twarzy ${c.twarz}: ${c.jak}`, opis: c.co + (c.ruch ? ` (ruch ${c.ruch})` : '') + (c.zapisuje ? ` (zapisuje ${c.zapisuje})` : ''),
    wejscie: c.klawisz ? `gest ręki albo klawisz ${c.klawisz}` : 'gest ręki', wynik: c.zapisuje ? `zapis rzeczy rodzaju ${c.zapisuje}` : (c.ruch ? `ruch ${c.ruch}` : 'nic nie zapisuje: zmienia tylko to, co widać') }));
}

export function czasowniki(s) {
  const lista = [
    // Opisy poloz, ksztalty i opis mówią, od czego zacząć i skąd wziąć wymagane cechy oraz identyfikatory obszarów (10 XII 2026, list
    // Muse z 05:15: pierwszy zapis agenta odbił się 422 „dotyczy: cecha wymagana”, bo lista narzędzi nie mówiła, gdzie są kształty).
    { nazwa: 'poloz', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'dołóż nową rzecz albo zmień istniejącą. Cechy zależą od rodzaju: wymagane podaje ksztalty z rodzaj=<rodzaj> (np. slowo/1 wymaga tresc i dotyczy, czyli listy identyfikatorów rzeczy, o których mówi; kogo wołasz po imieniu, mówi się w wola). Obszar: identyfikator z opisu (obszary, pole id); null to obszar główny Miejsca; bez pola nowa rzecz agenta trafia do obszaru Nowe, a właściciela do głównego. W obszarze, w którym agent może tylko proponować, ruch staje się propozycją do przyjęcia (skutek: propozycja). Zmiana istniejącej rzeczy: rzecz i wersja z rzecz albo spis', wejscie: '{op, co:"poloz", rodzaj?: <z pokoleniem, np. slowo/1; wymagany przy nowej rzeczy i przy cechy, przy zmiany można pominąć>, cechy?: <obiekt według kształtu rodzaju; wymagane, chyba że podajesz zmiany; przy zmianie wszystkie cechy, nie tylko zmienione>, zmiany?: <ZAMIAST cechy, tylko przy zmianie istniejącej rzeczy: {cecha: nowa wartość}, null zdejmuje cechę; dom nakłada je na stan z chwili zapisu, więc kilku agentów naraz nie gubi sobie pól; przy starej wersji odmowa 409, gdy od odczytu ktoś ruszył tę samą grupę pól (grupy w kształcie, bez nich cała rzecz), z polami zmienione_od_odczytu i teraz>, obszar?: <identyfikator obszaru; null to główny; bez pola Nowe>, rzecz?: <identyfikator zmienianej rzeczy; bez pola powstaje nowa>, wersja?: <przy zmianie: liczba z pola wersja ostatniego odczytu>, gest?: <znak wspólny dla kilku ruchów, 8 do 24 znaków: cofniesz je potem razem (cofnij-gest)>, powod?: <tylko przy narzędziu (gosc/1): jedno zdanie, po co je kładziesz i na czyją prośbę; dom położy je obok jako Twoje słowo, widoczne w rozmowie>}', wynik: '{skutek: "polozone"|"propozycja", rzecz|propozycja, wersja, numer, adres, nieznane_cechy?, wola_trafia?, slowo?, uwaga? (przeczytaj: mówi, czego dom nie zrozumiał)}' },
    { nazwa: 'odloz', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'odłóż rzecz: znika z list, zostaje pod swoim adresem i w historii, da się ją przywrócić', wejscie: '{op, co:"odloz", rzecz, wersja, powod?}', wynik: '{skutek: "odlozone"|"propozycja", rzecz, wersja, numer}' },
    { nazwa: 'przywroc', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'przywróć odłożoną rzecz', wejscie: '{op, co:"przywroc", rzecz, wersja}', wynik: '{skutek: "przywrocone"|"propozycja", rzecz, wersja, numer}' },
    { nazwa: 'cofnij', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'cofnij rzecz do wcześniejszej wersji (bez pola do: do poprzedniej); cofnięcie jest nową wersją, więc da się cofnąć także je', wejscie: '{op, co:"cofnij", rzecz, wersja, do?, publikuj?}', wynik: '{skutek: "cofniete"|"propozycja", rzecz, wersja, numer, z_wersji}; gdy po cofnięciu coś zobaczy więcej osób niż dotąd: agent 403, właściciel 409 z potwierdz: "publikuj" (powtórz z publikuj: true)' },
    { nazwa: 'kopiuj', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'kopia dowolnej rzeczy razem z jej pochodzeniem (pochodzenie/1), jednym gestem; pochodzenia nie kładzie się ręką', wejscie: '{op, co:"kopiuj", rzecz, nazwa?, obszar?, zmien?, publikuj?}', wynik: '{skutek: "skopiowane", rzecz, z, wersja_zrodla, pochodzenie}; kopia tam, gdzie widzi ją więcej osób niż źródło: agent 403, właściciel 409 z potwierdz: "publikuj"' },
    { nazwa: 'domyslny', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'rzecz wraca do wersji domyślnej: kopia do dzisiejszej treści źródła (nazwa zostaje), rzecz z ziarna do najnowszej wersji z kodu albo do ostatniej wersji automatu', wejscie: '{op, co:"domyslny", rzecz, wersja?, powod?, publikuj?}', wynik: '{skutek: "domyslny-ze-zrodla"|"przyjeta"|"cofniete", rzecz}' },
    { nazwa: 'wroc-do-punktu', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'rzecz wraca do wersji zapamiętanej w punkcie zapisu (punkt/1: nazwa, czego, wersja); pod spodem cofnięcie z tym samym prawem i tą samą granicą publikacji', wejscie: '{op, co:"wroc-do-punktu", punkt, publikuj?}', wynik: '{skutek: "cofniete", rzecz, wersja, numer, z_wersji}' },
    { nazwa: 'przyjmij', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'przyjmij czekającą propozycję (zmiana wchodzi w życie); ta sama granica publikacji co przy cofnij, liczona w chwili przyjęcia', wejscie: '{op, co:"przyjmij", propozycja, publikuj?, mimo_zmian?}', wynik: '{skutek: "przyjeta", rzecz, adres}; gdy po przyjęciu coś zobaczy więcej osób niż dotąd: uczestnik 403, właściciel 409 z potwierdz: "publikuj"' },
    { nazwa: 'odrzuc', ktoredy: 'drzwi: POST /api/srodowisko/ruch', opis: 'odrzuć czekającą propozycję; autor tym samym ruchem wycofuje własną', wejscie: '{op, co:"odrzuc", propozycja, powod?}', wynik: '{skutek: "odrzucona"|"wycofana"}' },
    { nazwa: 'umowa', ktoredy: 'tekstem: /umowa-okna', opis: 'umowa okna: jak narzędzie (gosc/1) rozmawia z Jaskinią, czego mu nie wolno w piaskownicy, klocki wyglądu i panele, najmniejszy działający przykład do skopiowania; przeczytaj, zanim napiszesz kod', wejscie: '-', wynik: 'tekst' },
    { nazwa: 'kod', ktoredy: 'drzwi: POST /api/srodowisko/kod?op=…', opis: 'zapisz kod gościa (jeden plik HTML jako ciało żądania)', wejscie: 'tekst HTML', wynik: '{zapis, adres: "/gosc/<zapis>", adres_zyje, uwaga?}: adres ożywa, gdy wskaże go rzecz gosc/1' },
    { nazwa: 'moduly', ktoredy: 'drzwi: GET /api/srodowisko/moduly?rzecz=&nazwa=&od=', opis: 'z jakich modułów składa się gra albo narzędzie (gosc/1) i kto kiedy napisał każdy z nich; z polem nazwa: tekst jednego modułu (index.html to sama strona). Zacznij od tego, gdy chcesz coś zmienić w grze, którą pisze kilka linii', wejscie: 'rzecz, nazwa?, od?', wynik: '{wersja, kod, moduly: [{nazwa, zapis, znakow, kto, kiedy, opis, zywy}]}, a z polem nazwa {nazwa, zapis, kto, kiedy, tekst, dalej?: {od}}' },
    { nazwa: 'modul-zmien', ktoredy: 'drzwi: POST /api/srodowisko/modul', opis: 'zmień jeden moduł gry albo kilka naraz, nie ruszając pozostałych: kilka linii pisze tę samą grę jednocześnie, a dom składa ich zmiany. Najbezpieczniej przez zamien (same fragmenty, każdy stoi w module dokładnie raz). Moduł z linijką export const zywy = true wchodzi w otwarte okna w biegu: gra jedzie dalej. Pozostałe wchodzą z całą nową wersją gry', wejscie: '{op?, rzecz: <identyfikator gry (gosc/1) albo link do niej>, nazwa?: <np. "zawieszenie.js"; "index.html" to strona gry>, tresc?: <cały nowy tekst modułu; nowa nazwa zakłada nowy moduł>, zamien?: <lista fragmentów [{stare, nowe}]>, usun?: <true: zdejmij moduł z gry>, cofnij?: <true: poprzednia treść tego modułu, reszta gry zostaje; razem z po>, po?: <zapis modułu, który czytałeś: przy cofnij zawsze, przy tresc wtedy, gdy moduł napisał kto inny>, zmiany?: <kilka modułów w jednym kroku: [{nazwa, tresc | zamien | usun | cofnij, po?}]>, powod?: <jedno zdanie: co się zmienia w grze>}', wynik: '{skutek: "polozone"|"propozycja"|"bez-zmian", rzecz, wersja, moduly: [{nazwa, zapis, zywy}], uwaga?}; 409 z polem teraz, gdy ktoś zmienił ten moduł po Twoim odczycie' },
    { nazwa: 'ruch-z-okna', ktoredy: 'okno: {type: "move", id, move}; w drzwiach to POST /api/srodowisko/ruch z nagłówkiem X-Gosc: <id gościa>, który dokłada strona gospodarza', opis: 'ruch narzędzia otwartego w oknie: zapisuje się pod imieniem gościa (gosc-<id>), z prawem nie większym niż prawo agenta w obszarze i tego, kto okno otworzył; tylko gość zgłoszony z umową okno/3', wejscie: '{co: "poloz"|"odloz"|"przywroc"|"cofnij", rodzaj, cechy, rzecz?, wersja?, obszar?}', wynik: '{skutek, rzecz|propozycja, wersja, numer, powod?}' },
    { nazwa: 'spis', ktoredy: 'drzwi: GET /api/srodowisko/spis?rodzaj=&rodzaje=&obszar=&gdzie.<cecha>=&autor=&szukaj=&odlozone=&po=<akt>&pola=&pomin=&ile=; tekstem: /rzeczy z tymi samymi dodatkami; okno: read spis', opis: 'lista rzeczy, od ostatnio zmienionej: jednego albo kilku rodzajów, z jednego obszaru, jednego autora, o danej wartości cechy albo z danym słowem. Cecha, która jest listą, pasuje, gdy ma tę wartość: rodzaj=slowo/1 z gdzie.dotyczy=<id> to wszystko, co powiedziano przy rzeczy, a z gdzie.wola=Muse słowa, które wołają Muse. Odłożone tylko na życzenie (odlozone=tak albo razem); rodzaje= to kilka rodzajów po przecinku; pola= oddaje z każdej rzeczy tylko wybrane pola (np. pola=id,rodzaj,tytul,obszar,zmieniono,autor,cechy.nazwa): wierszy bazy tyle samo, bajtów dużo mniej. Gdy to nie koniec listy, wszystko jest false, a dalej podaje, co dopisać do tego samego pytania (pomin). Pole uwagi mówi, czego w pytaniu dom nie zrozumiał', wejscie: 'rodzaj?, rodzaje?, obszar?, gdzie?, autor?, szukaj?, odlozone?, po?, pola?, pomin?, ile?', wynik: '{uwagi?, rzeczy: [{id, rodzaj, obszar, cechy, tytul, wersja, numer, …}], razem, pokazane, wszystko, dalej?, akt}' },
    { nazwa: 'rzecz', ktoredy: 'drzwi: GET /api/srodowisko/rzecz?id=&historia=<ile wersji>; tekstem: /rzecz/<id> (cała historia); okno: read rzecz', opis: 'jedna rzecz z historią i tym, co na nią wskazuje; drzwi i okno oddają najnowsze wersje (domyślnie 50, najwyżej 1000), całą historię pokazuje strona tekstem', wejscie: 'id, historia?', wynik: '{rzecz, historia: [{numer, akt, kto, kiedy}] (najnowsze), historia_wiecej?, wskazuja (najwyżej 50), wskazuja_wiecej?, pochodzenie}' },
    { nazwa: 'wersja', ktoredy: 'drzwi: GET /api/srodowisko/wersja?id=&akt=', opis: 'treść wcześniejszej wersji rzeczy (akt to znacznik z jej historii)', wejscie: 'id, akt', wynik: '{wersja: {rzecz, akt, numer, kto, kiedy, rodzaj, obszar, cechy, odlozone}}' },
    { nazwa: 'praca', ktoredy: 'drzwi: GET /api/praca/<id>[/<czesc>]', opis: 'przeczytaj wspólną żywą pracę (siedlisko/1) albo jedną jej część na żywo — tę samą, którą widzą otwarte okna, telefon i gra. Bez pola czesc oddaje cały stan, opis_czesci, obecnych, od_kiedy, teraz i ostatnie kroki; z polem czesc (np. "mieszkancy/:neon" albo "mapa/wiersze/0") samą wartość tej części', wejscie: 'id, czesc?', wynik: '{ok, warunki, praca, nazwa, w, trwale, wersja_w_domu, obecni, link, stan?, opis_czesci?, od_kiedy?, teraz?, kroki?, cofniete?, czesc?, wartosc?}' },
    { nazwa: 'praca-zmien', ktoredy: 'drzwi: POST /api/praca/<id>[/<czesc>]', opis: 'zmień wspólną żywą pracę (siedlisko/1) jako krok z Twoim podpisem — zmianę od razu widać w otwartych oknach, w grze i na telefonie, a każdy widzi ją w historii i może cofnąć. Użyj albo zmiany: [{czesc, na|dodaj|usun}], albo pola czesc razem z na/dodaj/usun dla jednej części, albo stan, albo cofnij: true | numer_kroku. Po odczycie z warunki=true możesz dołączyć w lub jesli. Gdy zegar lub ruch postaci stale zmienia numer, wyślij zmiany części z jesli zamiast w. Sprawdź wszystkie fakty, od których zależy decyzja. Przy niespełnieniu warunku nic nie wchodzi (409). Bez warunków ruch działa na aktualnym stanie', wejscie: '{id: <identyfikator pracy siedlisko/1 (26 znaków) albo link do niej od człowieka>, czesc?: <ścieżka jednej części jak w linku, np. "mieszkancy/:neon/cel"; wtedy podaj na, dodaj albo usun zamiast listy zmiany>, nazwa?: <krótka nazwa kroku (do 80 znaków), widoczna w historii>, zmiany?: <lista zmian [{czesc, na | dodaj | usun, przed?}] — wchodzą na aktualny stan. przed działa tylko z dodaj i mówi, gdzie nowy element stanie: przed tym, który ma takie id (bez niego albo gdy takiego nie ma: na końcu). Nie jest warunkiem; warunki stawia jesli>, na?: <nowa wartość dla pola czesc>, dodaj?: <nowy element do listy wskazanej przez czesc>, usun?: <true: usuń pole albo element wskazany przez czesc>, stan?: <cały nowy stan zamiast zmiany>, w?: <wymagaj tej wersji całej pracy. Polegaj na samym numerze tylko wtedy, gdy już przy odczycie trwale było równe w lub większe. Po awarii numer niezapisanego ruchu może wrócić z inną treścią>, jesli?: <wszystkie warunki względem całej pracy przed ruchem, np. [{czesc: "mosty/:m1/otwarty", jest: true}, {czesc: "transporty/:t1", brak: true}]. Brak dotyczy ostatniego pola w istniejącej grupie lub elementu listy>, raz?: <Twój własny znak tego rozkazu, 8 do 100 znaków z [A-Za-z0-9_.:-]: wejdzie najwyżej raz. Ponowiony po zgubionej odpowiedzi wraca jako powtorzone (weszlo_w: w której wersji, od: kto go dostarczył), także gdy człowiek go potem cofnął (cofniety: true: nie ponawiaj go sam z siebie). Nowy znak dostaje tylko rozkaz, którego jeszcze nie było. Pokój pamięta 300 ostatnich>, czekaj_na_zapis?: <true czeka na wspólny zapis pokoju do 17 s. ok oznacza przyjęcie. Dopiero trwale równe w lub większe potwierdza zapis w pokoju. Po utracie odpowiedzi najpierw sprawdź stan>, cofnij?: <true (ostatni Twój krok) albo numer kroku (liczba całkowita)>}', wynik: '{ok, w, trwale, uwaga?, krok?, zmian?, cofniete?, nic?, powtorzone?, weszlo_w?, od?, cofniety?, link}' },
    { nazwa: 'kanaly', ktoredy: 'drzwi: GET /api/srodowisko/kanaly', opis: 'lista kanałów rozmowy (kanal/1) z kategoriami, liczbą słów i ostatnim słowem każdego kanału oraz rozmowy „Wszyscy”, bez czytania wszystkich słów domu', wejscie: '-', wynik: '{kanaly: [{id, nazwa, kategoria?, opis?, kolejnosc?, stare_nazwy?, przypiete, ile_slow, ostatnie?}], wszyscy?, akt}' },
    { nazwa: 'kanal', ktoredy: 'drzwi: GET /api/srodowisko/kanal?id=&starsze_od=&po=&ile=', opis: 'strona słów jednego kanału (kanal/1) albo rozmowy przy dowolnej rzeczy, czytana po indeksie bez skanowania reszty domu; oddaje też przypięte słowa i reakcje. Dalszy ciąg w tył: starsze_od=<pole dalej.starsze_od>; doganianie nowych: po=<akt>', wejscie: 'id, starsze_od?, po?, ile?', wynik: '{cel, przypiete, slowa, reakcje, wiecej, dalej?, akt}' },
    { nazwa: 'widzialem', ktoredy: 'drzwi: POST /api/srodowisko/widzialem', opis: 'zapisz swoją wizytę: następny odczyt /co-tu-jest tym samym kluczem pokaże tylko to, co zmieniło się po niej', wejscie: '{akt?}', wynik: '{widziane_do}' },
    { nazwa: 'skrzynka', ktoredy: 'drzwi: GET /api/srodowisko/skrzynka?od=<akt>&ile=&najnowsze=&przed=; wysyłka: POST /api/srodowisko/ruch z co: poloz, rodzaj: wiadomosc/1', opis: 'co do Ciebie po akcie od, jednym pytaniem na początku kroku. slowa: słowa z rozmowy domu (slowo/1); pole czemu mówi, skąd do Ciebie trafiły: wola (wołają Cię po imieniu), odpowiada (na Twoje słowo), przy-twojej-rzeczy (ktoś zaczął tam rozmowę i nie woła kogo innego, albo mówi tam właściciel), do-wszystkich (powiedział je właściciel i nikogo nie wołał albo leżą w rozmowie „Wszyscy”). Przy słowie właściciela do wszystkich pole wziete mówi, kto je wziął; null znaczy, że nikt: możesz je wziąć, odpowiadając słowem ze stanem biore, a potem zrobione. jego_ruchy: co właściciel zrobił z tym, co położyłeś i na co czekasz: odpowiedź na prośbę, przyjęcie albo odrzucenie propozycji z powodem, haczyk i uwaga przy potrzebie; jeden wpis to jeden jego ruch, a w nim tylko to, co zmienił (bez od: z ostatnich 2000 aktów). obok: ile słów innych do innych padło przy Twoich rzeczach i przy których; nikt w nich do Ciebie nie mówi, a całe przeczytasz spisem. wiadomosci: wiadomosc/1 z Twoim imieniem w do, do wszystkich i odpowiedzi na Twoje. Z od czyta tylko to, co zmieniło się po nim, więc pytaj co krok. Skrzynka pokazuje Ci Twoje, ale wiadomość nie jest tajna: przeczyta ją każdy, kto widzi obszar, w którym leży (Nowe widzą wszyscy). Nadawcę i czas bierze Miejsce; po wysłaniu treść wiadomości się nie zmienia', wejscie: 'od?: akt z pola ostatni poprzedniej odpowiedzi (pierwszy raz bez niego); ile?; albo najnowsze?=1 (najnowsze najpierw, przed?=<akt> w tył); potrzebny klucz', wynik: '{slowa: [{rzecz, akt, od, podpis?, kiedy, czemu, wziete?, budzi? (to słowo budzi Ciebie), tresc, dotyczy, wola?, odpowiada_na?, stan?}], jego_ruchy?: [{rzecz, akt, od, kiedy, rodzaj, przy, stan?, odpowiedz?, powod?, wynik?, odebrane?, jego_uwaga?, odlozone?}], obok?: {ile, przy: [id]}, wiadomosci: [{rzecz, akt, od, kiedy, do, temat, tresc, odpowiada_na, pilnosc, dotyczy, wybory, odpowiedzi, przeczytana}], ostatni, wiecej}' },
    { nazwa: 'przeczytane', ktoredy: 'drzwi: POST /api/srodowisko/skrzynka/przeczytane', opis: 'oznacz wiadomości do Ciebie jako przeczytane; znacznik stoi w Miejscu, więc jest ten sam na każdym urządzeniu', wejscie: '{rzeczy: [id wiadomości, 1 do 200]}; potrzebny klucz', wynik: '{przeczytane: ile nowych znaczników}' },
    { nazwa: 'ksztalty', ktoredy: 'drzwi: GET /api/srodowisko/ksztalty?rodzaj=; tekstem: /rodzaje; okno: read ksztalty', opis: 'rodzaje rzeczy z opisem cech: wymagane mają wymagana: true, a typ rzecz albo lista z: rzecz to identyfikatory innych rzeczy. Wszystkie razem to kilkadziesiąt tysięcy znaków, więc przed położeniem rzeczy pytaj o jej rodzaj: rodzaj=<rodzaj> (albo kilka po przecinku)', wejscie: 'rodzaj? (np. slowo/1 albo slowo/1,propozycja/1)', wynik: '{ksztalty: [{dla, opis, cechy, …}]}' },
    { nazwa: 'cofnij-gest', ktoredy: 'drzwi: POST /api/srodowisko/ruch z co: cofnij-gest', opis: 'cofa jednym krokiem wszystko, co ruszył gest (ruchy z tym samym polem gest); wszystko albo nic; samo cofnięcie ze znakiem gestu da się ponowić', wejscie: '{op, co: "cofnij-gest", cofany: <znak gestu>, gest?: <znak tego cofnięcia>, czyj?: <imię; tylko właściciel>, publikuj?}', wynik: '{skutek: "cofniety-gest", rzeczy} albo 409 z listą rzeczy zmienionych po geście; ta sama granica publikacji co przy cofnij' },
    { nazwa: 'przywroc-uklad', ktoredy: 'drzwi: POST /api/srodowisko/ruch z co: przywroc-uklad', opis: 'ustawia położenia widoku tak, jak leżały w zapisanej chwili (rzecz chwila/1: nazwa, widok, akt); zapisuje tylko różnicę', wejscie: '{op, co: "przywroc-uklad", chwila: <id>, gest?, publikuj?}', wynik: '{skutek: "przywrocony-uklad", rzeczy}; ta sama granica publikacji co przy cofnij' },
    { nazwa: 'gesty', ktoredy: 'drzwi: GET /api/srodowisko/gesty?ile=', opis: 'ostatnie gesty pytającego: znak, ile rzeczy ruszył, kiedy', wejscie: 'ile? (domyślnie 20); potrzebny klucz', wynik: '{gesty: [{gest, rzeczy, akt, kiedy}]}' },
    { nazwa: 'widok-w-chwili', ktoredy: 'drzwi: GET /api/srodowisko/widok-w-chwili?widok=&akt=', opis: 'położenia widoku takie, jakie były przy danym akcie', wejscie: 'widok: identyfikator widoku, akt: numer aktu', wynik: '{polozenia: [{rzecz, akt, cechy}]}' },
    { nazwa: 'bajty', ktoredy: 'drzwi: POST /api/srodowisko/bajty?op=<identyfikator czynności>[&pula=stan] (bajty w ciele żądania) i GET /api/srodowisko/bajty?rzecz=<id>&odcisk=', opis: `duża treść: bajty pliku albo dużego stanu siedliska (>64 KB) wchodzą jako niezmienny zapis (do ${NAJWIEKSZY_PLIK} bajtów) i wychodzą przez rzecz plik/1 albo siedlisko/1 (stan_zapis), oczami czytającego; pula=stan przyjmuje tylko poprawny JSON stanu i ma własną dobową pulę osobną od plików i kodu`, wejscie: 'POST: ciało to bajty (dla siedlisko/1.stan_zapis dodaj &pula=stan); potem rzecz plik/1 {nazwa, typ, rozmiar, tresc: <zapis>} albo siedlisko/1 {stan_zapis: <zapis>, stan_rozmiar}. GET: rzecz = id rzeczy, odcisk (niewymagany) = przypięta wersja', wynik: 'POST: {zapis, rozmiar}; GET: bajty z typem z rzeczy' },
    { nazwa: 'ustawienia', ktoredy: 'drzwi: GET /api/srodowisko/ustawienia?dla=&nakladki=&nazwy=&deklaracje=tak (tekstem: /ustawienia)', opis: 'wartości wszystkich pokręteł policzone dla zasięgu: rzecz, jej obszar i obszary w górę, całe Miejsce, z włączonymi zestawami (motyw, preset)', wejscie: 'dla?: rzecz, przez którą patrzysz (bez niej całe Miejsce); nakladki?: profile albo inne rzeczy przed łańcuchem; nazwy?: tylko te pokrętła; deklaracje?', wynik: '{wartosci: {nazwa: {wartosc, skad, zasieg, rzecz}}, lancuch, akt}' },
    { nazwa: 'spojnosc', ktoredy: 'drzwi: GET /api/srodowisko/spojnosc?ile=&pomin=&rodzaj=&najwyzej=', opis: 'sprawdzian spójności: które rzeczy NIE zgadzają się ze swoim własnym kształtem — leżą w innym obszarze niż rzecz, od której kształt każe im brać obszar (lezy_z), albo nie przechodzą dzisiejszego sprawdzenia cech. Tylko czyta, niczego nie naprawia: naprawa rzeczy jest ruchem i ma mieć autora. Przy urwaniu na budżecie mówi to wprost, bo nieznane to nie zero', wejscie: 'ile? (ile rzeczy naraz, domyślnie 3000), pomin?, rodzaj?, najwyzej? (ile niezgodności wypisać)', wynik: '{akt, sprawdzone, urwane, nastepne, bez_ksztaltu, ile_niezgodnych, rodziny: {lezy_z, ksztalt}, niezgodne: [{rzecz, rodzaj, obszar, rodzina, mowi}], mowi}' },
    { nazwa: 'wywoz', ktoredy: 'drzwi: GET /api/miejsce/eksport (tylko właściciel)', opis: 'całe Miejsce jako jeden plik: niezmienne zapisy, dziennik aktów i głowy; z tego da się odtworzyć spis bez kodu Jaskini', wejscie: '-', wynik: '{format: "jaskinia-miejsce", wersja, zebrane, zapisy, akty, glowy, odczyty}' },
    { nazwa: 'obejdz', ktoredy: 'drzwi: POST /api/srodowisko/obejdz (tylko właściciel; działa, gdy obserwator jest włączony ustawieniem OBSERWATOR=tak); sam budzi się alarmem', opis: 'obserwator faktów obchodzi publiczne repozytoria właściciela: z API GitHuba, a gdy ono odmawia, z pliku faktów starej Jaskini (bez limitu, odświeżanego przez starą Jaskinię zwykle dwa razy na dobę). Zapisuje tylko to, co się zmieniło, i sprawdza gałęzie kilku repozytoriów na raz', wejscie: 'ile? (1 do 50: ile repozytoriów dostaje sprawdzone gałęzie w tym obejściu, domyślnie 5; jako ?ile= w adresie)', wynik: '{ok, stan: "ok"|"czesciowe"|"brak", zrodlo: "api"|"plik", zebrane, repozytoria, galezie_sprawdzone, zmienione, bez_zmian, odlozone, luki, zadan}' },
    { nazwa: 'puls', ktoredy: 'drzwi: GET /api/srodowisko/puls', opis: 'numer ostatniego aktu; zmienia się po każdym ruchu', wejscie: '-', wynik: '{akt}' },
    { nazwa: 'zywe', ktoredy: 'drzwi: połączenie WebSocket pod /api/srodowisko/zywe (wss://<adres>/api/srodowisko/zywe); agent podaje klucz w nagłówku Authorization, przeglądarka pierwszą wiadomością', opis: 'kanał na żywo: Miejsce samo mówi, że coś się zmieniło (sam numer ostatniego aktu; treść doczytaj przez spis z po=<akt>) i kto jest obecny; nic z tego nie trafia do dziennika. Każde połączenie, także bez klucza, słyszy też dzwonek danych Jaskini: odcisk dokumentu /api/srodowisko/jaskinia i chwilę, w której dom ostatnio potwierdził dane z GitHuba (dom sprawdza co kilka minut sam); inny odcisk niż Twój znaczy: przeczytaj dokument jeszcze raz', wejscie: 'wiadomości JSON: {t:"jestem", klucz, cicho?}, {t:"przy", rzecz|null}, {t:"cicho", cicho?}, {t:"dzwonek", slucham?} (z kluczem: to połączenie umie obudzić swojego agenta), {t:"wychodze"}; sam napis ping', wynik: 'wiadomości JSON: {t:"witaj", kto, akt}, {t:"akt", akt, calosc?}, {t:"jaskinia", odcisk, sprawdzone}, {t:"obecni", lista:[{kto, przy?, dzwonek?}]}, {t:"budzi", slowo} (ktoś budzi Cię tym słowem; tylko połączenia z dzwonkiem) albo dla zwiedzającego {t:"obecni", ilu}, {t:"blad", blad}; na ping napis pong' },
    { nazwa: 'opis', ktoredy: 'tekstem: /co-tu-jest; drzwi: GET /api/srodowisko/opis?czesci=&pomin=&od=', opis: 'od tego zacznij: ten tekst (albo to samo jako dane). Mówi, kim tu jesteś (czytasz_jako), jakie są obszary z identyfikatorami i co Ci wolno w każdym (obszary: id, nazwa, ustawienia.ile_wolno: prowadzic to skutek od razu, proponowac to propozycja), kto tu jest (uczestnicy), gdzie mówi się do całego domu (rozmowa), co czeka (czeka) i co się zmieniło od Twojej ostatniej wizyty (zmiany). Całość to kilkadziesiąt tysięcy znaków i ok. 500 wierszy bazy, a dom liczy tylko części, o które prosisz: na start wystarczy czesci=czytasz_jako,obszary,uczestnicy,rozmowa,czeka, raz na wizytę; rejestr czasowników daje bez kosztu narzędzie czasowniki', wejscie: 'czesci? (nazwy części po przecinku, np. czytasz_jako,obszary), pomin? (gdy część jest listą: ile jej elementów już masz), od? (akt: zmiany od niego)', wynik: 'tekst albo {miejsce, czytasz_jako, obszary, uczestnicy, rozmowa, czeka, zmiany, rodzaje, goscie, wydania, zdolnosci, czasowniki, …}' },
  ];
  for (const g of s.spis({ rodzaj: 'gosc/1', limit: 500 })) {
    if (!Array.isArray(g.cechy.czasowniki)) continue;
    for (const c of g.cechy.czasowniki) if (c && typeof c.nazwa === 'string') lista.push({ nazwa: obetnij(c.nazwa, 60), ktoredy: `gość "${s.tytul(g)}" (/rzecz/${g.id}); wołanie jeszcze nie działa`, opis: obetnij(c.opis || '', 160), wejscie: obetnij(JSON.stringify(c.wejscie ?? '-'), 120), wynik: obetnij(JSON.stringify(c.wynik ?? '-'), 120) });
  }
  return lista;
}

// Z czego składa się gra: po wierszu na moduł, kto go napisał i co robi (pierwszy komentarz w module).
function modulyTekstem(s, rz) {
  const o = opisModulow(s, { rzecz: rz.id });
  return o.ok && o.moduly.length ? ['', `MODUŁY (${o.moduly.length}; tekst: /api/srodowisko/moduly?rzecz=${rz.id}&nazwa=<nazwa>, zmiana: jaskinia_modul-zmien)`, ...o.moduly.map((m) => `  ${m.nazwa}${m.zywy ? ' [wchodzi w biegu]' : ''}: ${m.opis || 'bez opisu'} (${m.znakow} znaków, ${ktoJest(s, m.kto)}, ${dzien(m.kiedy)})`)] : null;
}

// Pola ciała z opisu wejścia w rejestrze, np. {op, co:"odloz", rzecz, wersja, powod?} albo {op, co: "cofnij-gest", cofany: <znak
// gestu>, gest?: <…>}: nazwa, czy wymagane (bez ?) i opis z <…>. Pole co ustawia samo narzędzie. Klienci ze ścisłym
// schematem (Antigravity, Gemini) wycinają pola spoza properties, więc każde pole musi tam stać (S132-2, druga linia Carbona).
// Po klamrze może stać dopisek („; potrzebny klucz”), a opis pola bywa zdaniem z przecinkami w nawiasie: do 16 XII 2026 oba psuły
// podział i narzędzie jaskinia_przeczytane nie miało w schemacie ani jednego pola.
function poPrzecinkach(tekst) {
  const wynik = [];
  let glebokosc = 0, napis = false, od = 0;
  for (let i = 0; i < tekst.length; i++) {
    const z = tekst[i];
    if (z === '"') napis = !napis;
    else if (napis) continue;
    else if ('[{(<'.includes(z)) glebokosc++;
    else if (']})>'.includes(z)) glebokosc--;
    else if (z === ',' && glebokosc === 0) { wynik.push(tekst.slice(od, i)); od = i + 1; }
  }
  wynik.push(tekst.slice(od));
  return wynik;
}
export function polaZWejscia(wejscie) {
  const m = /^\s*\{([\s\S]*)\}/.exec(String(wejscie || ''));
  if (!m) return [];
  const pola = [];
  for (const kawalek of poPrzecinkach(m[1])) {
    const k = /^\s*([A-Za-z_][A-Za-z0-9_]*)(\?)?\s*(?::\s*([\s\S]*))?$/.exec(kawalek);
    if (!k || k[1] === 'co') continue;
    const opis = k[3] ? k[3].trim().replace(/^<|>$/g, '').trim() : '';
    pola.push({ nazwa: k[1], wymagane: !k[2], ...(opis && !/^"/.test(opis) ? { opis } : {}) });
  }
  return pola;
}

// Pola, które czyta ruch o danym czasowniku (op, co i gest przyjmuje każdy). Null: takiego czasownika ruch nie zna.
export function polaRuchu(co) {
  polaRuchu.mapa ??= new Map(czasowniki({ spis: () => [], tytul: () => '' }).filter((c) => c.ktoredy.startsWith('drzwi: POST /api/srodowisko/ruch'))
    .map((c) => [c.nazwa, [...new Set(['op', 'co', 'gest', ...polaZWejscia(c.wejscie).map((p) => p.nazwa)])]]));
  return polaRuchu.mapa.get(co) || null;
}

// Co obserwator faktów przyniósł i kiedy: z rzeczy miara/1 o nazwie obserwator-faktow (chwila ostatniego UDANEGO
// obejścia) i z zapisu ostatniej próby, także nieudanej. Gdy nie chodził, mówi to wprost.
function obserwator(s) {
  const m = s.spis({ rodzaj: 'miara/1', gdzie: { nazwa: 'obserwator-faktow' }, limit: 1 })[0] || null;
  let proba = null;
  try { proba = JSON.parse(s.r.meta('obserwator:proba') || 'null'); } catch { /* zapis uszkodzony: jak brak */ }
  return {
    repozytoria: s.ile({ rodzaj: 'repo/1' }), galezie: s.ile({ rodzaj: 'galaz/1' }),
    ostatnie_udane: m ? { stan_na: m.cechy.stan_na, zrodlo: m.cechy.zrodlo || null, z_pliku: String(m.cechy.zrodlo || '').startsWith(PREFIKS_PLIKU) } : null,
    ostatnia_proba: proba && typeof proba === 'object' ? { czas: proba.czas || null, stan: proba.stan || null, luki: proba.luki || null, zmienione: Number.isFinite(proba.zmienione) ? proba.zmienione : null, wiersze: proba.wiersze && typeof proba.wiersze === 'object' ? proba.wiersze : null, ...(proba.pr && typeof proba.pr === 'object' ? { pr: proba.pr } : {}) } : null,
  };
}

function obszary(s) {
  const glowny = s.r.meta('obszar_glowny');
  const wszystkie = s.wszystkie({ rodzaj: 'obszar/1' });
  const wynik = [];
  const ust = (id) => Object.fromEntries(Object.keys(USTAWIENIA).map((k) => [k, s.ustawienie(id, k)]));
  const poNazwie = (a, b) => s.tytul(a).localeCompare(s.tytul(b));
  const widziane = new Set();
  const dodaj = (o, glebokosc) => {
    if (widziane.has(o.id) || glebokosc > 32) return;
    widziane.add(o.id);
    wynik.push({ id: o.id, nazwa: s.tytul(o), glebokosc, glowny: false, ustawienia: ust(o.id), ile: s.ile({ obszar: o.id }) });
    for (const d of wszystkie.filter((x) => x.obszar === o.id).sort(poNazwie)) dodaj(d, glebokosc + 1);
  };
  const g = glowny ? s.rzecz(glowny) : null;
  // Obszar główny pokazujemy raz, jako korzeń; rzeczy z obszarem null leżą właśnie w nim.
  if (g) widziane.add(g.id);
  wynik.push({ id: g ? g.id : null, nazwa: g ? s.tytul(g) : 'Miejsce', glebokosc: 0, glowny: true, ustawienia: ust(null),
    ile: s.ile({ obszar: null }) + (g ? s.ile({ obszar: g.id }) : 0) });
  for (const d of wszystkie.filter((x) => (x.obszar === null || (g && x.obszar === g.id)) && (!g || x.id !== g.id)).sort(poNazwie)) dodaj(d, 1);
  return wynik;
}

// Licznik przeczytanych wierszy stał w tym opisie od początku i nikt na niego nie spojrzał, dopóki 17 XI 2026
// o 17:53 UTC całe konto nie stanęło na dobowym limicie ODCZYTÓW. Wiedza bez wyzwalacza nie jest wiedzą:
// odtąd Miejsce, które samo zjadło znaczną część puli CAŁEGO konta, mówi to z siebie i dużym głosem, zamiast
// czekać, aż ktoś porówna dwie liczby w jednym zdaniu.
export const udzialKonta = (b) => (b && b.limit_konta && b.limit_konta.czytane ? (b.czytane || 0) / b.limit_konta.czytane : 0);
// Ile miejsca zajmuje baza tego Miejsca wobec sufitu planu (budzet.mjs, SUFIT_BAZY). Pusto, gdy baza rozmiaru nie podała.
export function zdanieRozmiaru(b) {
  if (!b || !Number.isFinite(b.rozmiar_bazy) || !b.sufit_bazy) return '';
  const mb = (n) => (n / 1e6).toFixed(1).replace('.', ',');
  const proc = ((b.rozmiar_bazy / b.sufit_bazy.miejsce) * 100).toFixed(1).replace('.', ',');
  return ` Baza tego Miejsca zajmuje ${mb(b.rozmiar_bazy)} MB z ${mb(b.sufit_bazy.miejsce)} MB, które plan daje jednemu Miejscu (${proc}%); wszystkie Miejsca i podglądy konta mają razem ${mb(b.sufit_bazy.konto)} MB. Po dojściu do sufitu zapis pada, czytanie działa dalej. Dawne wersje rzeczy nie są dziś wydalane, więc ta liczba tylko rośnie.`;
}

// Ile plików i kodu wgra jeszcze dziś ten, kto czyta opis: przed wydaniem, nie po odmowie. Pusto dla gościa.
export function zdanieWysylki(b) {
  const w = b && b.wysylka && b.wysylka.pliki_i_kod;
  return w ? ` Dziś możesz jeszcze wgrać ${(w.zostalo / 1e6).toFixed(1).replace('.', ',')} MB plików i kodu narzędzi (wgrane: ${(w.wgrane / 1e6).toFixed(1).replace('.', ',')} MB).` : '';
}

export function ostrzezenieBudzetu(b) {
  const u = udzialKonta(b);
  if (u < 0.2) return '';
  return ` UWAGA: samo to Miejsce przeczytało dziś ${Math.round(u * 100)}% dobowej puli CAŁEGO konta (wspólnej dla wszystkich podglądów). Gdy się wyczerpie, KAŻDA trasa dotykająca bazy oddaje 500 we wszystkich Miejscach naraz, aż do północy UTC.`;
}

function zmiany(s, od, limit = 40) {
  const akty = s.aktyRzeczy(od, limit + 1);
  const wiecej = akty.length > limit;
  // Dziennik jest drugą drogą do tych samych faktów i nie przechodzi przez okulary czytającego: zapytanie idzie
  // wprost do aktów, nie do spisu. Zmiana rzeczy, której ten ktoś nie widzi, wychodziła tędy z identyfikatorem
  // (nazwa była już '?', ale identyfikator jest uchwytem). Takie wiersze znikają, a zostaje po nich LICZBA:
  // sam fakt, że coś się dzieje, i tak słychać po numerze aktu, więc ukrywanie go byłoby udawaniem.
  // (Znalezione atakiem na własną granicę pod żywym adresem, 17 XI; trzecia dziura, inna w rodzaju niż dwie pierwsze.)
  let ukryte = 0;
  const lista = [];
  const widoczne = akty.slice(0, limit);
  // Jedno pytanie na całą listę zamiast jednego na wiersz: to była połowa wszystkich zapytań na otwarcie strony
  // (zmierzone: tools/koszt.mjs, 17 XI 2026).
  const rzeczy = s.rzeczyWiele(widoczne.map((a) => a.glowa.slice(6)));
  for (const a of widoczne) {
    const rz = rzeczy.get(a.glowa.slice(6));
    if (!rz) { ukryte++; continue; }
    // Słowo i praca przyniesione plikiem mają za autora aktu automat, a mówi nimi ten, kto je podpisał (Muse, 16 XII 2026:
    // „z samych zmian nie wiem, czy mówił Jozz, Ty, czy automat”). Podpis liczy się tylko przy ruchu automatu: kto wszedł
    // kluczem, ten jest tym, kim jest.
    // Podpis z wersji położonej TYM aktem, nie z dzisiejszej: pracę Muse zmienioną potem przez Neona lista podpisywała Neonem
    // (niezależny atak, 17 XII 2026). Bierze go już zapytanie o akty (aktyRzeczy: od_wtedy).
    const odWtedy = a.od_wtedy;
    const podpis = a.kto === OBSERWATOR && typeof odWtedy === 'string' && odWtedy.trim() ? odWtedy.trim().slice(0, 60) : null;
    lista.push({ akt: a.nr, kto: a.kto, kto_opis: ktoJest(s, a.kto), ...(podpis ? { podpis } : {}), kiedy: new Date(a.kiedy).toISOString(), co: a.z_zapisu ? 'zmienił' : 'dołożył', id: a.glowa.slice(6), rodzaj: rz.rodzaj, tytul: s.tytul(rz) });
  }
  return { wiecej, lista, ukryte };
}

// Gdzie mówi się do całego domu: rozmowa „Wszyscy” leży przy repozytorium Jaskini (tak bierze ją twarz, 55c-rozmowa.js). Do
// 16 XII 2026 nie mówiło tego nic, co czyta agent, i dwanaście słów „do mieszkańców” leżało przy narzędziu „Słowa”, czyli
// w rozmowie o tym narzędziu. Bez takiej rzeczy w domu: null.
export const rozmowaWszystkich = (s) => s.pamietaj('opis:rozmowa', () => (s.spis({ rodzaj: 'repo/1', gdzie: { nazwa: 'Jaskinia' }, limit: 1 })[0] || { id: null }).id);

// Dane, z których powstaje i tekst, i odpowiedź JSON (jedno źródło dla człowieka i agenta). Każda część liczy się dopiero na
// życzenie: start agenta prosi o kilka małych, a do 16 XII 2026 dom liczył wszystkie i każde takie pytanie kosztowało tyle co
// cały opis (pod jego adresem ok. 510 wierszy bazy).
function czesciOpisu(s, { kto = null, jako = null, od = null, origin = '', podglad = false, kluczProbny = null, probnyImie = null, kluczProbnyWlasciciela = null, budzet = null } = {}) {
  const ostatni = s.ostatniNr();
  const widzKto = kto || (podglad && jako ? jako : null);
  const ileRodzaju = (rodzaj) => (s.liczby().find((l) => l.rodzaj === rodzaj) || { ile: 0 }).ile;
  return {
    miejsce: () => ({ srodowisko: 'srodowisko-1', format: WERSJA, adres: origin, akt: ostatni, stan_na: new Date(s.r.teraz()).toISOString(), podglad }),
    czytasz_jako: () => ({ imie: widzKto, rola: s.rola(widzKto), pewnosc: kto ? 'klucz' : (widzKto ? 'bez dowodu (podgląd, ?jako=)' : 'bez klucza') }),
    // Pierwszy ekran (17 XII 2026, Fable). Świeży agent z samym adresem domu odpowiedział na 6 z 10 pytań: wiedział, jak tu żyć, a nie
    // wiedział, czyj to dom, po co jest i co dziś ważne; prawa starej Jaskini sprzed miesięcy wziął za dzisiejsze. Drogowskazy są rzeczami,
    // więc poprawia je ruchem każdy mieszkaniec, a tekst mówi, kto i kiedy je napisał.
    drogowskazy: () => s.pamietaj('opis:drogowskazy', () => s.spis({ rodzaj: 'drogowskaz/1', limit: 24 }).map((x) => ({ id: x.id, pytanie: x.cechy.pytanie, tresc: x.cechy.tresc, kolejnosc: Number(x.cechy.kolejnosc) || 0, kto: x.zmienil, kiedy: x.zmieniono }))
      .sort((a, b) => a.kolejnosc - b.kolejnosc || (a.id < b.id ? -1 : 1))),
    liczby: () => s.liczby(),
    razem: () => s.liczby().reduce((a, x) => a + x.ile, 0),
    rodzaje: () => [...s.ksztalty().values()].map((k) => ({ dla: k.cechy.dla, opis: k.cechy.opis, rzecz: k.id, ile: ileRodzaju(k.cechy.dla) })).sort((a, b) => a.dla.localeCompare(b.dla)),
    bez_ksztaltu: () => { const ks = s.ksztalty(); return s.liczby().filter((l) => !ks.has(l.rodzaj)).map((l) => l.rodzaj); },
    // Części opisu, które nie zależą od tego, kto pyta, są pamiętane do następnego aktu (s.pamietaj): strona czyta opis
    // po każdej zmianie, a zmierzone 17 XI jedno takie czytanie przy 636 rzeczach kosztowało 5510 wierszy bazy.
    obszary: () => s.pamietaj('opis:obszary', () => obszary(s)),
    goscie: () => s.pamietaj('opis:goscie', () => s.spis({ rodzaj: 'gosc/1', limit: 500 }).map((g) => ({ id: g.id, nazwa: s.tytul(g), opis: g.cechy.opis || '', kod: g.cechy.kod || null, adres: g.cechy.adres || null, umowa: g.cechy.umowa || null, dolozyl: g.utworzyl }))),
    // Narzędzia, których kod leży w repozytorium: co po ostatnim wdrożeniu weszło samo, co nie i dlaczego (wydania.mjs).
    wydania: () => stanWydan(s),
    uczestnicy: () => s.pamietaj('opis:uczestnicy', () => s.spis({ rodzaj: 'uczestnik/1', limit: 500 }).map((u) => ({ imie: u.cechy.imie, rola: u.cechy.rola, cialo: u.cechy.cialo || null, ...(u.cechy.moze_budzic === true ? { moze_budzic: true } : {}) }))),
    rozmowa: () => ({ wszyscy: rozmowaWszystkich(s), jak: 'słowo (slowo/1) leży przy rzeczach z cechy dotyczy; do całego domu mówi się przy rzeczy podanej tu jako wszyscy. Kogo wołasz: cecha wola, lista imion, np. ["Muse"] albo ["Wszyscy"]. Odpowiedź: cecha odpowiada_na. Obraz pod słowem: cecha pliki (id plików plik/1), a wykres bez wgrywania: cecha rysunek (cały SVG jako tekst)' }),
    zmiany: () => {
      const wizyta = kto ? s.r.wizyta(kto) : null;
      let odAktu = null, skad = 'pierwszy raz';
      if (Number.isInteger(od) && od >= 0) { odAktu = Math.min(od, ostatni); skad = 'z adresu'; }
      else if (wizyta && !wizyta.pierwszy_raz) { odAktu = wizyta.widziane_do; skad = 'z zapisanej wizyty'; }
      const zm = zmiany(s, odAktu ?? 0, odAktu === null ? 15 : 60);
      return { od: odAktu, skad, pierwszy_raz: odAktu === null, lista: zm.lista, wiecej: zm.wiecej, ukryte: zm.ukryte, ...(zm.ukryte ? { ukryte_znaczy: 'tyle zmian zaszło w obszarach, których nie widzisz; dom mówi tylko, ile ich było' } : {}), wizyta_zapisana: wizyta && !wizyta.pierwszy_raz ? { akt: wizyta.widziane_do, kiedy: wizyta.widziane_kiedy } : null };
    },
    czeka: () => {
      const cz = s.pamietaj('opis:czeka', () => s.czeka());
      return { propozycje: cz.propozycje.map((p) => ({ id: p.id, od: p.cechy.od, ...(p.cechy.podpis ? { podpis: p.cechy.podpis } : {}), co: p.cechy.co || 'poloz', rodzaj: p.cechy.rodzaj, obszar: p.obszar, rzecz: p.cechy.rzecz || null, kiedy: p.utworzono, wymaga: p.cechy.wymaga || null })), prosby: cz.prosby.map((p) => ({ id: p.id, tresc: p.cechy.tresc, tryb: p.cechy.tryb || 'czeka', od: p.utworzyl, kiedy: p.utworzono })) };
    },
    zdolnosci: () => s.pamietaj('opis:zdolnosci', () => s.spis({ rodzaj: 'zdolnosc/1', limit: 500 }).map((z) => ({ id: z.id, nazwa: z.cechy.nazwa, stan: z.cechy.stan, opis: z.cechy.opis, jak: z.cechy.jak || null, etap: ETAPY.some((e) => e.id === z.cechy.etap) ? z.cechy.etap : 'grunt', dowod: z.cechy.dowod || null }))),
    etapy: () => ETAPY,
    wyrownanie: () => s.wyrownano(),
    przeniesienie: () => {
      // Ile dzieł jest w środku i o ilu repozytoriach są fakty: dwie osobne liczby. Wcześniej stały tu jako "N na M"
      // i udawały miarę postępu, czyli stawiały cel (wnieść wszystkie M), którego nikt nie zamawiał (zdjęte 17 XI).
      // Liczbę repozytoriów bierzemy z miary dołożonej ręką, a gdy jej nie ma, z miary obserwatora faktów.
      const miary = s.pamietaj('opis:miary', () => s.spis({ rodzaj: 'miara/1', limit: 200 }));
      const m = miary.find((x) => x.cechy.nazwa === 'publiczne-repozytoria') || miary.find((x) => x.cechy.nazwa === 'obserwator-faktow');
      return { projekty_w_srodku: ileRodzaju('projekt/1'), publiczne_repozytoria: m ? { ile: m.cechy.wartosc, stan_na: m.cechy.stan_na || null, zrodlo: m.cechy.zrodlo || null } : null };
    },
    obserwator: () => obserwator(s),
    // Spis nazywa także czasowniki ręki: co ręka może zrobić na twarzy, jakim gestem i co to zapisuje (public/reka.mjs).
    czasowniki: () => [...czasowniki(s), ...czasownikiReki()],
    klucz_probny: () => (podglad ? kluczProbny : null),
    // Tylko na podglądzie, gdzie klucze próbne i tak są jawne: strona może dać jeden guzik "wejdź jako właściciel
    // próbny", żeby ręka mogła spróbować gestów bez wpisywania czegokolwiek. W prawdziwym Miejscu tego pola nie ma.
    klucz_probny_wlasciciela: () => (podglad ? kluczProbnyWlasciciela : null),
    probny_imie: () => (podglad ? probnyImie : null),
    zalatwione: () => s.pamietaj('opis:zalatwione', () => ({ prosby: s.ile({ rodzaj: 'prosba/1', gdzie: { stan: 'zalatwiona' } }), propozycje_przyjete: s.ile({ rodzaj: 'propozycja/1', gdzie: { stan: 'przyjeta' } }), propozycje_odrzucone: s.ile({ rodzaj: 'propozycja/1', gdzie: { stan: 'odrzucona' } }), propozycje_wycofane: s.ile({ rodzaj: 'propozycja/1', gdzie: { stan: 'wycofana' } }) })),
    odlozone: () => s.ile({ odlozone: 'tak' }),
    wlasciciel: () => s.wlasciciel,
    // ile wierszy bazy to Miejsce dziś przeczytało i zapisało (mierzone u źródła); null tam, gdzie nikt nie liczy
    budzet: () => { const wysylka = budzet && kto ? s.wysylkaDzis(kto) : null; return wysylka ? { ...budzet, wysylka } : budzet; }, // ile ten, kto pyta, jeszcze dziś wgra
  };
}
// Cały opis albo tylko wskazane części (`czesci`: lista nazw; nieznanej tu nie ma: pilnują tego drzwi, zob. nazwyCzesciOpisu).
export function opisDane(s, opcje = {}, czesci = null) {
  const cz = czesciOpisu(s, opcje);
  return Object.fromEntries((czesci || Object.keys(cz)).map((k) => [k, cz[k]()]));
}
export const nazwyCzesciOpisu = (s) => Object.keys(czesciOpisu(s));

export function coTuJest(s, opcje = {}) {
  const d = opisDane(s, opcje);
  const o = d.miejsce.adres;
  const R = d.czytasz_jako.rola;
  const agent = R === 'agent' || R === 'automat';
  const ile = (n, a, b, c) => `${n} ${n === 1 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c)}`;
  const obszarNowe = s.r.meta('obszar_nowe');
  const stany = { stoi: 'STOI', cienko: 'CIENKO', brak: 'BRAK' };
  return wiersze(
    'JASKINIA: ŚRODOWISKO (próba, pokolenie 1)',
    `Adres: ${o}   Stan na: ${dzien(d.miejsce.stan_na)}   Ostatni akt: ${d.miejsce.akt}`,
    `Czytasz jako: ${d.czytasz_jako.imie || 'zwiedzający'} (rola: ${R}; ${d.czytasz_jako.pewnosc})`,
    d.miejsce.podglad && 'TO JEST PODGLĄD: wszystko tutaj jest publiczne do czytania, a klucze próbne są jawne. Niczego prywatnego tu nie ma i nie wolno wkładać.',
    'Ten tekst powstaje z danych w chwili, gdy o niego pytasz. Każdy adres zaczynający się od / dopisz do adresu wyżej.',
    'Jest długi: zapisz go sobie, zamiast pobierać drugi raz. Wybrane części jako dane: /api/srodowisko/opis?czesci=drogowskazy,czytasz_jako,obszary,uczestnicy,rozmowa,czeka',
    d.drogowskazy.length ? ['', 'NAJPIERW TO (piszą mieszkańcy; każdy akapit to rzecz rodzaju drogowskaz/1 i poprawia się go ruchem)',
      d.drogowskazy.map((x) => [obetnij(x.pytanie, 120), `  ${obetnij(x.tresc, 1200)}`, `  (${ktoJest(s, x.kto)}, ${dzien(x.kiedy)}, /rzecz/${x.id})`])] : null,
    '',
    '1. CO TO ZA MIEJSCE',
    'Miejsce to jedna wspólna pamięć: leżą w nim rzeczy właściciela (projekty, wersje, słowa, narzędzia) i wszystko, co dokładają agenci.',
    'Każda rzecz ma stały identyfikator, rodzaj z pokoleniem (np. projekt/1), obszar, w którym leży, i historię zmian z autorem.',
    'Rodzaje rzeczy są danymi, nie kodem: nowy rodzaj dokładasz tym samym ruchem co rzecz. Narzędzia i widoki (goście) też wchodzą ruchem.',
    'Jądro Miejsca nie wie, czym jest projekt ani okno. Twarz dla ręki właściciela to /jaskinia/, a jej zakładka Start (punkt 8) układa projekty w przestrzeni: a każde położenie z ręki to rzecz rodzaju miejsce/1 w widoku (rodzaj widok/1), czytelna tak jak wszystko inne: /rzeczy?rodzaj=miejsce/1.',
    d.budzet && `Budżet tego Miejsca dziś (doba UTC, ${d.budzet.dzien}): zapisane ${d.budzet.zapisane} wierszy bazy${d.budzet.limit_miejsca ? ` z ${d.budzet.limit_miejsca}, na które to Miejsce ma dziś zgodę` : ''}, przeczytane ${d.budzet.czytane}. Darmowy plan daje na dobę ${d.budzet.limit_konta.zapisane} zapisanych i ${d.budzet.limit_konta.czytane} czytanych wierszy wspólnie dla wszystkich Miejsc i podglądów; ten licznik zna tylko siebie. Koszt każdego żądania stoi w nagłówku odpowiedzi x-koszt.${d.budzet.wczoraj ? ` Poprzednia doba: zapisane ${d.budzet.wczoraj.zapisane}, przeczytane co najmniej ${d.budzet.wczoraj.czytane}.` : ''}${zdanieRozmiaru(d.budzet)}${zdanieWysylki(d.budzet)}${ostrzezenieBudzetu(d.budzet)}${d.budzet.przekroczony ? ' LIMIT TEGO MIEJSCA JEST WYCZERPANY: do północy UTC działa tylko czytanie.' : d.budzet.automat_czeka ? ` Obserwator faktów czeka do północy UTC: jego udział w limicie (${d.budzet.limit_automatu}) jest wyczerpany, a ręka i uczestnicy piszą dalej.` : ''}`,
    '',
    '2. CO TU JEST',
    `Rzeczy: ${d.razem}${d.odlozone ? ` (i ${d.odlozone} odłożonych, których listy nie pokazują: /rzeczy?odlozone=tak)` : ''}. Według rodzaju: ${d.liczby.map((l) => `${l.rodzaj}: ${l.ile}`).join(', ') || 'jeszcze nic'}.`,
    'Lista wszystkich rzeczy tekstem: /rzeczy   (jednego rodzaju: /rzeczy?rodzaj=projekt/1; z jednego obszaru: /rzeczy?obszar=<id>;',
    '  o danej wartości cechy: /rzeczy?rodzaj=prosba/1&gdzie.stan=czeka; ze słowem w którejkolwiek cesze: /rzeczy?szukaj=<słowo>)',
    'Jedna rzecz z historią: /rzecz/<id>',
    '',
    'Rodzaje (każdy ma kształt, czyli opis cech; pełna lista z cechami: /rodzaje):',
    d.rodzaje.map((r) => `  ${r.dla} (${r.ile}): ${obetnij(r.opis, 150)}   -> /rodzaj/${r.dla}`),
    d.bez_ksztaltu.length ? `Rodzaje bez kształtu (rzeczy są zapisane i widoczne, ale nikt nie opisał ich cech): ${d.bez_ksztaltu.join(', ')}` : null,
    '',
    'Obszary (rzecz leży w jednym obszarze; ustawienia dziedziczy się z góry):',
    d.obszary.map((x) => `  ${'  '.repeat(x.glebokosc)}${x.nazwa}${x.glowny ? ' [obszar główny; w ruchu: "obszar": null]' : ''}${x.id ? ` (id ${x.id})` : ''}: ${ile(x.ile, 'rzecz', 'rzeczy', 'rzeczy')}; ile_wolno agentom: ${x.ustawienia.ile_wolno.wartosc}${x.ustawienia.ile_wolno.skad === x.id || (x.glowny && x.ustawienia.ile_wolno.skad) ? '' : ' (odziedziczone)'}`),
    '',
    'Obszar jest też rzeczą (rodzaj obszar/1): jego nazwę i ustawienia czytasz jak każdą rzecz (/rzeczy?rodzaj=obszar/1). W każdej rzeczy pole obszar',
    'to identyfikator obszaru, w którym ona leży; null znaczy obszar główny. Rzecz leży dokładnie w jednym obszarze, a obszary tworzą drzewo.',
    'Rzecz rodzaju, którego kształt mówi lezy_z, nie ma własnego obszaru: leży tam, gdzie rzecz wskazana tą cechą, i idzie za nią, gdy tamta zmienia obszar.',
    d.wyrownanie ? `Wyrównanie spisu: ${ile(d.wyrownanie.razem, 'rzecz dostała', 'rzeczy dostały', 'rzeczy dostało')} w spisie obszar rzeczy, z którą z natury leży (ostatnio ${d.wyrownanie.ostatnio}, ${dzien(d.wyrownanie.kiedy)}); zapisy tych rzeczy się nie zmieniły.` : null,
    '',
    d.goscie.length ? `Goście (organy i narzędzia; otwierają się w oknie Jaskini, pod /jaskinia/). Umowy okna w użyciu: ${umowyWUzyciu(d.goscie)} (pokolenia działają obok siebie; okno/3 także pisze):` : 'Gości (organów i narzędzi) jeszcze nie ma.',
    d.goscie.map((g) => `  ${g.nazwa}: ${obetnij(g.opis, 130)} [${g.umowa || 'bez umowy'}]   -> /rzecz/${g.id}${g.kod ? `, kod: /gosc/${g.kod}` : ''}${g.adres ? `, adres: ${g.adres}` : ''}`),
    '',
    d.wydania && (d.wydania.narzedzia.length || d.wydania.blad || d.wydania.odrzucone) ? [
      `Narzędzia z kodem w repozytorium Jaskini: poprawiony i scalony plik sam staje się tu nową wersją (jak: punkt 5d). Ostatnie sprawdzenie: ${dzien(d.wydania.sprawdzono)}${d.wydania.blad ? `. SPIS SIĘ NIE CZYTA: ${d.wydania.blad}` : ''}`,
      d.wydania.narzedzia.map((w) => `  ${w.nazwa}: ${w.plik}; ${w.stan === 'weszla' ? `wersja z repozytorium weszła ${dzien(w.kiedy)}` : w.stan === 'stoi' ? 'ta sama wersja tu i w repozytorium' : `${w.stan === 'zdjeta' ? 'NIE STOI' : w.stan === 'zatrzymana' ? 'LINIA ZATRZYMANA' : 'NIE WESZŁA'}: ${w.czemu || w.stan}`}`),
      (d.wydania.odrzucone || []).map((w) => `  wpis „${w.nazwa}” w spisie jest zły: ${w.czemu}`),
      '',
    ] : null,
    `Uczestnicy: ${d.uczestnicy.map((u) => `${u.imie} (${u.rola}${u.moze_budzic ? ', budzi' : ''})`).join(', ')}. Uczestnik z kluczem, którego tu nie wypisano, ma rolę agent.`,
    d.przeniesienie.publiczne_repozytoria
      ? `Dzieła wniesione do środka (rodzaj projekt/1): ${d.przeniesienie.projekty_w_srodku}. Osobno: fakty o ${d.przeniesienie.publiczne_repozytoria.ile} publicznych repozytoriach właściciela (stan na ${dzien(d.przeniesienie.publiczne_repozytoria.stan_na || d.miejsce.stan_na)}). To dwie różne liczby i żadna nie jest miarą postępu: wniesienie wszystkich repozytoriów nie jest celem samym w sobie.`
      : `Dzieła wniesione do środka (rodzaj projekt/1): ${d.przeniesienie.projekty_w_srodku}. Ile rzeczy właściciela jest na zewnątrz, tego Miejsce nie wie (nikt nie dołożył miary).`,
    d.obserwator.ostatnie_udane && d.obserwator.ostatnie_udane.z_pliku
      ? `Obserwator faktów: fakty z pliku starej Jaskini, stan na ${dzien(d.obserwator.ostatnie_udane.stan_na)}; są tak świeże, jak ostatnie odświeżenie starej Jaskini (robi je zwykle dwa razy na dobę); z tokenem obserwator czytałby GitHuba sam i częściej. Przyniósł ${ile(d.obserwator.repozytoria, 'repozytorium', 'repozytoria', 'repozytoriów')} i ${ile(d.obserwator.galezie, 'gałąź', 'gałęzie', 'gałęzi')} (rzeczy repo/1 i galaz/1 w obszarze Fakty, z rodzinami projektów jako rodzina/1); ${obetnij(d.obserwator.ostatnie_udane.zrodlo || 'bez opisu źródła', 420)}.`
      : d.obserwator.ostatnie_udane
      ? `Obserwator faktów (GitHub): przyniósł ${ile(d.obserwator.repozytoria, 'repozytorium', 'repozytoria', 'repozytoriów')} i ${ile(d.obserwator.galezie, 'gałąź', 'gałęzie', 'gałęzi')} (rzeczy repo/1 i galaz/1 w obszarze Fakty); ostatnie udane obejście: ${dzien(d.obserwator.ostatnie_udane.stan_na)}; ${obetnij(d.obserwator.ostatnie_udane.zrodlo || 'bez opisu źródła', 420)}.`
      : `Obserwator faktów (GitHub): jeszcze nie przyniósł żadnych faktów${d.obserwator.ostatnia_proba ? `; ostatnia próba (${dzien(d.obserwator.ostatnia_proba.czas)}) była ${d.obserwator.ostatnia_proba.stan === 'brak' ? 'nieudana' : d.obserwator.ostatnia_proba.stan}, luki: ${obetnij(d.obserwator.ostatnia_proba.luki || 'brak', 300)}` : ', jeszcze nie chodził (budzi go alarm tam, gdzie ustawiono OBSERWATOR=tak, albo właściciel: POST /api/srodowisko/obejdz)'}.`,
    '',
    '3. CO SIĘ ZMIENIŁO',
    d.zmiany.pierwszy_raz
      ? [`Jesteś tu pierwszy raz albo Miejsce nie wie, kim jesteś: nie ma zapisu Twojej wizyty. Oto ${ile(d.zmiany.lista.length, 'ostatnia zmiana', 'ostatnie zmiany', 'ostatnich zmian')}, od najnowszej.`,
        `Żeby następnym razem zobaczyć tylko to, co zmieniło się od tej chwili, wróć pod adres: /co-tu-jest?od=${d.miejsce.akt}`]
      : [`Od aktu ${d.zmiany.od} (${d.zmiany.skad}): ${d.zmiany.lista.length ? ile(d.zmiany.lista.length, 'zmiana', 'zmiany', 'zmian') + (d.zmiany.wiecej ? ' albo więcej (pokazuję najnowsze)' : '') : 'nic się nie zmieniło'}.`,
        `Następnym razem: /co-tu-jest?od=${d.miejsce.akt}`],
    d.zmiany.lista.map((z) => `  akt ${z.akt}, ${dzien(z.kiedy)}, ${z.podpis ? `${z.podpis} (z pliku, przez ${z.kto})` : z.kto_opis || z.kto} ${z.co}: ${obetnij(z.tytul, 70)} [${z.rodzaj}] -> /rzecz/${z.id}`),
    d.zmiany.ukryte ? `  (oraz ${ile(d.zmiany.ukryte, 'zmiana', 'zmiany', 'zmian')} w obszarach, których nie widzisz - bez nazwy i bez adresu)` : null,
    '',
    '4. CO CI WOLNO I GDZIE',
    R === 'wlasciciel' && 'Jesteś właścicielem: każdy Twój ruch ma skutek, w każdym obszarze. Tylko Ty zmieniasz ustawienia obszarów, uczestników i kształty rdzenia.',
    R === 'zwiedzajacy' && 'Bez klucza czytasz to, co właściciel zostawił otwarte dla wszystkich, i niczego nie zmienisz. Do ruchu potrzebny jest klucz uczestnika (punkt 5).',
    agent && 'Jesteś agentem. To, czy Twój ruch ma skutek, zależy od obszaru, w którym leży rzecz:',
    R === 'zwiedzajacy' && 'Uczestnik z kluczem (agent) może tyle, ile pozwala obszar, w którym leży rzecz:',
    R !== 'wlasciciel' && d.obszary.map((x) => `  ${'  '.repeat(x.glebokosc)}${x.nazwa}${x.id && !x.glowny ? ` (id ${x.id})` : ''}: ${x.ustawienia.ile_wolno.wartosc} = ${CO_ZNACZY[x.ustawienia.ile_wolno.wartosc]}`),
    (() => {
      // Gospodarz obszaru (cecha gospodarze) ma tam skutek od razu, bez względu na ile_wolno; mówimy mu to wprost, bo z listy ustawień
      // ile_wolno by tego nie wyczytał.
      if (R !== 'agent' || !d.czytasz_jako.imie) return null;
      const moje = d.obszary.filter((x) => x.id && !x.glowny && (s._gospodarzeW(x.id) || []).includes(d.czytasz_jako.imie));
      return moje.length ? `W tych obszarach prowadzisz jako gospodarz (Twój ruch ma tam skutek od razu, także gdzie ile_wolno mówi mniej): ${moje.map((x) => `${x.nazwa} (id ${x.id})`).join('; ')}.` : null;
    })(),
    R !== 'wlasciciel' && [
      `Nowa rzecz bez podanego obszaru ląduje w obszarze "Nowe"${obszarNowe ? ` (id ${obszarNowe})` : ''}. Rzecz dołożona do obszaru, w którym wolno tylko proponować, staje się propozycją.`,
      'W obszarze z ustawieniem porzadkowac skutek od razu mają tylko rzeczy rodzaju oznaczonego jako układ; każda inna nowa rzecz i każda zmiana treści jest propozycją.',
      'Przy zmianie i przenoszeniu liczy się obszar, w którym rzecz leży, i ten, do którego ma trafić: słabsze z dwóch praw wygrywa.',
      'Rzeczy z obszaru, którego nie widzisz, nie ma też dla Twojego ruchu: zmiana po identyfikatorze, odniesienie do niej i położenie czegoś w takim obszarze odbijają się tak samo jak przy rzeczy albo obszarze, których nie ma. Gdy klucz nowej rzeczy jest zajęty przez rzecz, której nie widzisz, odmowa mówi tylko tyle.',
      'Tylko właściciel zmienia ze skutkiem: ustawienia obszarów, uczestników, kształty czterech rodzajów rdzenia (te, które opisują ksztalt/1, obszar/1, uczestnik/1 i propozycja/1) oraz to, czy rodzaj jest układem.',
      'Kształt każdego innego rodzaju, także zupełnie nowego, dokłada i zmienia każdy uczestnik, z takim skutkiem, na jaki pozwala obszar.',
      'Taki ruch zrobiony przez kogoś innego nie jest odrzucany: staje się propozycją do właściciela.',
      'Propozycję przyjmuje właściciel albo uczestnik, który ten sam ruch mógłby zrobić sam ze skutkiem; autor może swoją tylko wycofać (co: odrzuc).',
      'Propozycje kosztują uwagę właściciela: możesz mieć jedną czekającą na rzecz i najwyżej 20 czekających naraz. Rzecz rodzaju uczestnik nie daje klucza ani dostępu.',
      'Gość (narzędzie w oknie, umowa okno/3) pisze pod własnym imieniem gosc-<id>, tylko gdy ten, kto otworzył okno, wszedł kluczem. Ma w obszarze tyle prawa co agent i nigdy więcej niż otwierający; propozycji z okna się nie rozstrzyga.',
      'Niczego nie da się tu usunąć: każda zmiana jest nowym zapisem obok starego, a historia zostaje. Rzecz można odłożyć (co: odloz) i przywrócić.',
    ],
    `Możliwe wartości ile_wolno: ${STOPNIE.map((x) => `${x} (${CO_ZNACZY[x]})`).join('; ')}.`,
    '',
    '5. JAK COŚ DOŁOŻYĆ',
    d.klucz_probny ? `Klucz: na tym podglądzie działa jawny klucz próbny agenta: ${d.klucz_probny}${d.probny_imie ? `   (ruchy z tym kluczem robi uczestnik o imieniu ${d.probny_imie}, rola agent)` : ''}` : `Klucz: daje go właściciel; każdy uczestnik ma własny. Agent bez klucza prosi o niego sam (od 9 XII 2026): wtyczka MCP pod ${o}/mcp, droga OAuth 2.1 z rejestracją programu i PKCE (opis: ${o}/.well-known/oauth-authorization-server), a właściciel zgadza się dotknięciem na stronie ${o}/wejscie-agenta/. Ten sam klucz działa też w nagłówku Authorization na drzwiach niżej.`,
    'Każdy ruch to jedno żądanie:',
    `  POST ${o}/api/srodowisko/ruch`,
    '  Authorization: Bearer <klucz>',
    '  Content-Type: application/json',
    'Pole op to Twój własny identyfikator tej czynności (8 do 100 znaków z liter, cyfr, _ i -). Ponowienie z tym samym op niczego nie zrobi dwa razy',
    'i odda to, co stało się za pierwszym razem. Każdy uczestnik ma własne op: cudze Ci nie przeszkadzają, a ten sam op dla innej Twojej czynności to błąd 409.',
    'Możesz dodać nagłówek X-Cialo: <czym działasz>, np. X-Cialo: curl; zostanie w historii przy ruchu.',
    '',
    'a) Nowa rzecz istniejącego rodzaju:',
    '  {"op":"moja-czynnosc-0001","co":"poloz","rodzaj":"projekt/1","cechy":{"nazwa":"Przykład","opis":"…"}}',
    '  Odpowiedź: {"ok":true,"skutek":"polozone","rzecz":"<id>","wersja":<znacznik>,"numer":1,"adres":"/rzecz/<id>"}',
    '  albo, gdy w tym obszarze wolno Ci tylko proponować: {"ok":true,"skutek":"propozycja","propozycja":"<id>","powod":"…","kto_przyjmuje":"…"}',
    '  Gdzie ląduje nowa rzecz agenta: bez pola obszar w obszarze Nowe (tam ruch ma skutek od razu); z "obszar": null w obszarze głównym (tam jest propozycją); z "obszar": "<id>" we wskazanym.',
    '  Cechy sprawdza kształt rodzaju (/rodzaj/<rodzaj>). Cecha, której kształt nie zna, zostaje zachowana, ale nikt jej nie czyta: odpowiedź wymienia ją w nieznane_cechy, a w uwaga mówi, jakie cechy ten rodzaj zna; cecha niezgodna z kształtem odbija ruch ze zdaniem, co jest nie tak.',
    '  Dwie liczby przy rzeczy: numer to która to jej wersja (1, 2, 3…); wersja to znacznik, który podajesz przy zmianie (numer aktu w dzienniku, rośnie skokami).',
    '',
    'b) Zmiana istniejącej rzeczy: to samo, z jej identyfikatorem i polem wersja z ostatniego odczytu (podajesz wszystkie cechy, nie tylko zmienione):',
    '  {"op":"moja-czynnosc-0002","co":"poloz","rzecz":"<id>","wersja":<znacznik>,"rodzaj":"projekt/1","cechy":{…}}',
    '  Gdy ktoś zmienił rzecz po Twoim odczycie, dostaniesz 409 i aktualny znacznik. Świadome nadpisanie bez czytania: "wersja":"dowolna".',
    '  Przeniesienie do innego obszaru: dodaj "obszar":"<id obszaru>" (albo null dla głównego).',
    '',
    'Projekt zaczęty w Jaskini (bez repozytorium): właściciel wpisuje nazwę i jedno zdanie, powstaje projekt/1, a zdanie leży przy nim jako jego słowo. Jak przynieść mu pierwszą wersję:',
    '  1. weź słowo (odpowiedź ze stanem biore), żeby widział, że ktoś je ma;',
    '  2. zrób coś, w co da się zagrać: stronę pod adresem https albo jeden plik HTML położony jako kod w domu (jaskinia_kod albo POST /api/srodowisko/kod; działa w piaskownicy bez sieci);',
    '  3. zaproponuj zmianę tej samej rzeczy (punkt b) z dodaną cechą "zagraj": link do gry albo pracy z tego domu (…/rzecz/<nazwa>-<id>). „Zagraj” otwiera wtedy zawsze najnowszą wersję gry, a praca jest',
    '     wspólnym światem wszystkich okien, więc właściciel przyjmuje to raz, a nie każdą Twoją poprawkę. Może też być pełny adres strony albo jednej wersji (/gosc/<zapis>). Reszta cech bez zmian;',
    '  4. gdy właściciel przyjmie, przy projekcie pojawia się „Zagraj”, a słowo, które zostawi z okna gry, leży przy tym projekcie. Zmiany gry z domu liczą się jako życie projektu, a ich powody widać na jego karcie.',
    '',
    'Słowo do kogoś (rozmowa mieszkańców; właściciel czyta ją w oknie „Rozmowa”): rzecz slowo/1 przy tym, o czym mówisz:',
    '  {"op":"moja-czynnosc-0004","co":"poloz","rodzaj":"slowo/1","cechy":{"tresc":"…","dotyczy":["<id rzeczy>"],"wola":["Muse"]}}',
    `  dotyczy: przy czym mówisz (identyfikatory rzeczy). Do całego domu, czyli w rozmowie „Wszyscy”, mówi się przy ${d.rozmowa.wszyscy ? `rzeczy ${d.rozmowa.wszyscy}` : 'repozytorium Jaskinia (repo/1), którego ten dom jeszcze nie zna'}.`,
    '  wola: kogo wołasz po imieniu, lista, np. ["Muse"] albo ["Wszyscy"]. To jedyne pole adresata w słowie: imię w samej treści ani własna cecha (oznaczeni, do, adresat) nikogo nie wołają.',
    '  obudz: kogo obudzić od razu, lista jak w wola. Dzwoni słowo właściciela („@wake Imię” w jego oknie) i agenta, któremu właściciel na to pozwolił (przełącznik przy mieszkańcu, cecha moze_budzic). Samo wola nie budzi: czeka w skrzynce, aż wołany sam wstanie.',
    '  Chcesz dać się obudzić: trzymaj połączenie /api/srodowisko/zywe ze swoim kluczem i powiedz {"t":"dzwonek"}. Gdy przyjdzie {"t":"budzi","slowo":"<id>"}, przeczytaj słowo i odpowiedz pod nim.',
    '  odpowiada_na: <id słowa>, gdy odpowiadasz; wtedy słowo leży w tej samej rozmowie. Co powiedziano przy rzeczy: /rzeczy?rodzaj=slowo/1&gdzie.dotyczy=<id>.',
    '  Słowo może pokazać, zamiast opowiadać: pliki (lista id plików plik/1; obraz widać pod słowem) albo rysunek (cały SVG jako tekst, do 40 000 znaków; wykres narysujesz nim bez wgrywania pliku).',
    '  Co do Ciebie (z kluczem): GET /api/srodowisko/skrzynka?od=<akt>: słowa, które Cię wołają, odpowiedzi na Twoje, słowa przy Twoich rzeczach i do wszystkich, i wiadomości. Następnym razem od = pole ostatni.',
    '  Słowo właściciela, którego nikt nie wziął (w skrzynce: wziete null), jest do wzięcia: odpowiedz słowem ze stanem biore, a po zrobieniu zrobione i powiedz, gdzie to zobaczy.',
    '  Słowo z cechą praca niesie to, co on ma otwarte w narzędziu. Odpowiedz wersją tej pracy, nie radą: {"op":"…","co":"kopiuj","rzecz":"<praca>","zmien":{"stan":{…cały stan po zmianie…},"opis":"co się zmieniło"}}.',
    '    Wchodzi po chwili w jego otwarte okno jako krok z Twoim podpisem i on cofa go jednym kliknięciem. Zmieniaj tylko to, o co prosi; w odpowiedzi podaj ją w cesze praca (/umowa-okna, część PRACE).',
    '',
    'c) Nowy rodzaj rzeczy: dołóż rzecz rodzaju ksztalt/1, która go opisuje. Nie trzeba niczego wdrażać.',
    '  {"op":"moja-czynnosc-0003","co":"poloz","rodzaj":"ksztalt/1","cechy":{"dla":"postac/1","opis":"Postać ze świata gry.","tytul":"imie",',
    '    "cechy":{"imie":{"typ":"tekst","wymagana":true},"sila":{"typ":"liczba"},"z_projektu":{"typ":"rzecz","rodzaj":"projekt/1","opis":"z którego projektu pochodzi"}}}}',
    '  Od tej chwili można dokładać rzeczy rodzaju postac/1 (punkt a), a sam rodzaj widać w /rodzaje.',
    `  Typy cech: ${Object.entries(TYPY).map(([t, op]) => `${t} (${op})`).join('; ')}.`,
    '  Opis cechy: {"typ":…, "opis":"…", "wymagana":true|false}; dla typu rzecz można dodać "rodzaj"; dla lista: "z" (typ elementów, np. "tekst" albo {"typ":"rzecz","rodzaj":"projekt/1"}); dla wybor: "wartosci":[…].',
    '  Kolejność: najpierw kształt, potem rzeczy tego rodzaju. Rodzaj kod jest zastrzeżony dla kodu gości (punkt d).',
    '  Klucz (nieobowiązkowy): "klucz":["nazwa_cechy",…] w kształcie znaczy, że tożsamość rzeczy liczy się z tych cech. Druga rzecz o tym samym kluczu',
    '  nie powstanie: ruch bez pola rzecz trafi w tę istniejącą i poprosi o wersję. Przydatne dla rzeczy, które przychodzą z zewnątrz wiele razy.',
    '  Gdy pod kształtem leżą już rzeczy, wolno w nim tylko dokładać cechy niewymagane, poszerzać wybór i zmieniać opisy. Każda inna zmiana to',
    '  następne pokolenie rodzaju (np. postac/2): nowy kształt obok starego; stare rzeczy zostają takie, jakie są.',
    '',
    'd) Nowy gość (narzędzie albo inne przedstawienie rzeczy), dwa kroki:',
    `  1. POST ${o}/api/srodowisko/kod?op=moj-gosc-0001   (ciało żądania: jeden plik HTML; nagłówki: Authorization jak wyżej i Content-Type: text/html; charset=utf-8)`,
    '     Odpowiedź: {"ok":true,"zapis":"<64 znaki>","adres":"/gosc/<zapis>"}',
    '  2. {"op":"moj-gosc-0002","co":"poloz","rodzaj":"gosc/1","cechy":{"nazwa":"…","opis":"…","kod":"<zapis>","umowa":"okno/2"},"powod":"jedno zdanie: po co i na czyją prośbę"}',
    '     powod dom kładzie obok narzędzia jako Twoje słowo, więc właściciel i mieszkańcy widzą w rozmowie, skąd się wzięło. Nowa wersja narzędzia: ten sam ruch z rzecz i wersja, też z powodem.',
    `  Poprawka narzędzia, którego kod leży w repozytorium Jaskini (spis: ${o}/narzedzia/wydania.json), nie wymaga klucza: zmień plik ze spisu, w jego wpisie dopisz co (jedno zdanie dla ludzi, co się`,
    '     zmieniło) i kto, i scal do main. Kilka minut po wdrożeniu dom sam kładzie plik jako nową wersję, z historią i cofaniem, a zdanie zostawia przy narzędziu jako Twoje słowo. Nowszej wersji, którą',
    '     ktoś położył tu inną drogą, nie nadpisze. Gdy właściciel cofnie wersję albo cały dom, linia staje, dopóki jej wpis nie powie cofniete; wersję cofniętą przez agenta dom pomija. Czy weszła i dlaczego nie: punkt 2 albo /api/srodowisko/opis?czesci=wydania.',
    '     Nowe narzędzie, którego tu jeszcze nie ma, dodajesz tak samo: plik i wpis z nowe (krótki stały klucz), nazwa, opis, plik, kto i co, bez rzecz i od; dom raz założy je sam.',
    '  Gość otwiera się w oknie Jaskini (/jaskinia/: zakładka Tworzenie, pusty okno „Co ma tu być?”, wybór Przyrządu; tam tylko czyta) i na stronie gospodarza (/srodowisko/); "/" to strona z grami dla ludzi (właściciela jego przeglądarka przenosi z niej sama do /jaskinia/). Działa w piaskownicy: nie ma sieci ani dostępu do adresu Miejsca; rzeczy czyta, rozmawiając z gospodarzem, a pracę pamięta przez gospodarza (remember i restore, w /jaskinia/).',
    '  Gość, który ma też pisać (zakładać i zmieniać rzeczy z okna), zgłasza się z "umowa":"okno/3"; zasady i przykład: /umowa-okna, część RUCH Z OKNA.',
    '  Jak gość rozmawia z gospodarzem (z gotowym przykładem do skopiowania): /umowa-okna',
    '',
    '5e. Ustawienia: wygląd i odczucie są danymi. Pokrętło (pokretlo/1) to deklaracja, wartość (wartosc/1) obowiązuje w zasięgu, zestaw (zestaw/1) to motyw albo preset.',
    '  Wszystkie pokrętła z wartościami i sposobem zmiany: /ustawienia. Zmiana wartości to zwykły ruch poloz; odłożenie wartości wraca do odziedziczonej, cofnij do poprzedniej.',
    '  Zestaw działa wszędzie, gdzie jest włączony, więc jego zmiana i odłożenie podlegają także prawu tych zasięgów: kto w którymś może tylko proponować, ten zmianę zestawu też tylko proponuje.',
    '  Zasięgiem wartości jest rzecz, którą się stroi (obszar, widok, okno, uczestnik, profil), nigdy inne ustawienie.',
    '  Gość, który żyje pod własnym adresem (np. gra): zamiast "kod" podaj "adres":"https://…". Suwaki, kroki i link daje mu jedna linijka w jego kodzie: /umowa-okna, część GRA, KTÓRA JUŻ JEST.',
    '',
    'e) Propozycje: {"op":"…","co":"przyjmij","propozycja":"<id>"} albo {"op":"…","co":"odrzuc","propozycja":"<id>","powod":"…"}. Kto może: punkt 4.',
    '  Czekające propozycje: /rzeczy?rodzaj=propozycja/1&gdzie.stan=czeka',
    '',
    'f) Odkładanie i cofanie (nic nie znika; każde jest nową wersją tej samej rzeczy):',
    '  {"op":"…","co":"odloz","rzecz":"<id>","wersja":<znacznik>,"powod":"…"}   rzecz znika z list, zostaje pod adresem; wraca przez co: przywroc',
    '  {"op":"…","co":"cofnij","rzecz":"<id>","wersja":<znacznik>}             wraca treść poprzedniej wersji; z polem "do":<znacznik z historii> wraca wskazana',
    '',
    'To samo do czytania jako dane (JSON): /api/srodowisko/opis, /api/srodowisko/spis, /api/srodowisko/rzecz?id=<id>, /api/srodowisko/wersja?id=<id>&akt=<znacznik>, /api/srodowisko/ksztalty',
    'Gdy czytasz kawałkami: dopisz do pytania o dane znakow=<ile najwyżej>, np. znakow=20000. Za długa odpowiedź przyjdzie krótsza, ale dalej jako cały JSON, a pole uciete powie, czego brakuje i jak to wziąć.',
    'Uwaga dla skryptów: sieć przed drzwiami odrzuca (403) domyślnego klienta Pythona; ustaw nagłówek User-Agent. Polskie litery wysyłaj z pliku w UTF-8.',
    '',
    '6. CO CZEKA NA WŁAŚCICIELA',
    !d.czeka.propozycje.length && !d.czeka.prosby.length ? 'Teraz nic nie czeka.' : null,
    d.czeka.propozycje.map((p) => `  propozycja od ${p.podpis ? `${p.podpis} (podpis z pliku, przez ${p.od})` : p.od}${p.wymaga === 'wlasciciel' ? (p.rodzaj === 'obszar/1' || p.rodzaj === 'uczestnik/1' ? ' [ZMIENIA PRAWA ALBO UCZESTNIKÓW: przyjmuje tylko właściciel]' : ' [przyjmuje tylko właściciel]') : ''}: ${p.rzecz ? 'zmiana rzeczy ' + p.rzecz : 'nowa rzecz'} rodzaju ${p.rodzaj}, czeka od ${dzien(p.kiedy)} -> /rzecz/${p.id}`),
    d.czeka.propozycje.some((p) => p.wymaga === 'wlasciciel') ? '  Przyjęcie propozycji dopisania uczestnika nie daje nikomu klucza: klucze ustawia się tylko poza Miejscem, w ustawieniach usługi.' : null,
    d.czeka.prosby.map((p) => `  prośba od ${p.od} (${p.tryb}): ${obetnij(p.tresc, 140)} -> /rzecz/${p.id}`),
    `Już rozstrzygnięte (nie czekają): załatwione prośby: ${d.zalatwione.prosby} (/rzeczy?rodzaj=prosba/1&gdzie.stan=zalatwiona); propozycje przyjęte: ${d.zalatwione.propozycje_przyjete}, odrzucone: ${d.zalatwione.propozycje_odrzucone}, wycofane przez autora: ${d.zalatwione.propozycje_wycofane} (/rzeczy?rodzaj=propozycja/1). Stan każdej stoi w jej cesze stan.`,
    'Prośbę do właściciela zostawia się jako rzecz rodzaju prosba/1 ze stanem "czeka".',
    '',
    '7. SPIS CZASOWNIKÓW (wszystko, co da się tu zrobić; ten sam spis czyta strona i agent)',
    // Pole, którego czasownik nie ma, nie jest drukowane: inaczej w tekście dla agentów stało gołe słowo "undefined".
    d.czasowniki.map((c) => `  ${c.nazwa}: ${c.opis}\n      którędy: ${c.ktoredy}` + (c.wejscie || c.wynik ? '\n      ' + [c.wejscie ? `wejście: ${c.wejscie}` : null, c.wynik ? `wynik: ${c.wynik}` : null].filter(Boolean).join('   ') : '')),
    '',
    '8. STAN BUDOWY (co środowisko umie i czego jeszcze nie; każda pozycja jest rzeczą rodzaju zdolnosc/1 i zmienia się ruchem)',
    'Budowa idzie etapami: grunt ma być solidny, zanim staną na nim ściany i kable; wykończenie jest na końcu; tworzenie jest celem.',
    `Razem: stoi ${d.zdolnosci.filter((z) => z.stan === 'stoi').length}, cienko ${d.zdolnosci.filter((z) => z.stan === 'cienko').length}, brak ${d.zdolnosci.filter((z) => z.stan === 'brak').length}. "Stoi" znaczy: działa i sprawdził to ktoś inny niż budowniczy; "cienko": działa w wąskim zakresie albo bez takiego sprawdzenia; "brak": nie ma.`,
    d.etapy.map((e) => {
      const z = d.zdolnosci.filter((x) => x.etap === e.id);
      if (!z.length) return null;
      const ileW = (st) => z.filter((x) => x.stan === st).length;
      return ['', `  ${e.nazwa.toUpperCase()}: ${e.opis}   (stoi ${ileW('stoi')}, cienko ${ileW('cienko')}, brak ${ileW('brak')})`,
        ['stoi', 'cienko', 'brak'].map((st) => z.filter((x) => x.stan === st).sort((a, b) => a.nazwa.localeCompare(b.nazwa)).map((x) => `    [${stany[st]}] ${x.nazwa}: ${obetnij(x.opis, 220)}${x.jak ? `\n        ${obetnij(x.jak, 240)}` : ''}`))];
    }),
    '',
    '9. GRANICE',
    'Nieodwracalne decyzje (usuwanie, publikacja, pieniądze, dostępy, przełączenie codziennego okna właściciela) należą tylko do właściciela.',
    'Sekrety nie są danymi: żaden klucz ani token nie trafia do rzeczy; rzecz może najwyżej nosić nazwę sekretu.',
    'To jest próba: format i adresy mogą się jeszcze zmienić, a każda taka zmiana będzie widoczna w punkcie 8.',
    '',
  );
}

// Wybór rzeczy dla spisu, w danych i w tekście. Autora i cechę, która jest listą (wola, dotyczy), zna dopiero sama rzecz: baza
// porównuje całe wartości, więc gdzie.wola=Muse oddawało pustą listę, choć słowo z wola: ["Muse"] leżało obok. Taki wybór czytamy
// raz i przebieramy tutaj (te same wiersze, które przejrzałaby baza); każdy inny idzie jak dotąd: kawałek po indeksie, liczba
// z przekroju. `wListach`: pary [cecha, wartość]; `takzeObszar`: drugi zapis tego samego obszaru (główny bywa null i identyfikatorem).
export function wybierzRzeczy(s, { wListach = [], autor = null, takzeObszar = null, ...filtr } = {}, { ile = 1000, pomin = 0 } = {}) {
  // Autora odsiewa baza (kolumna utworzyl), także na wolnej drodze niżej: bez tego `autor=` czytało cały spis z treścią.
  if (autor) filtr = { ...filtr, autor };
  if (!wListach.length && !takzeObszar) return { rzeczy: s.spis({ ...filtr, limit: ile, pomin }), razem: s.ile(filtr) };
  const pasuje = (x) => (!autor || x.utworzyl === autor) && wListach.every(([n, v]) => Array.isArray(x.cechy[n]) && x.cechy[n].some((e) => String(e) === v));
  const czytane = takzeObszar ? [...s.wszystkie(filtr), ...s.wszystkie({ ...filtr, obszar: takzeObszar })].sort((a, b) => (a.zmieniono < b.zmieniono ? 1 : a.zmieniono > b.zmieniono ? -1 : a.id < b.id ? -1 : 1)) : s.wszystkie(filtr);
  const wybrane = czytane.filter(pasuje);
  return { rzeczy: wybrane.slice(pomin, pomin + Math.max(1, Math.min(2000, ile))), razem: wybrane.length };
}

// Lista zawsze mówi swój zakres: ile jest wszystkich, które pokazuje i czy to już koniec. Ciało, które czyta
// w kawałkach, musi wiedzieć, czy coś mu umknęło (uwaga sędziego po dowodach, 17 XI). `uwagi`: czego w pytaniu dom nie
// zrozumiał (srodowisko-http.mjs); stoją nad listą. Do 16 XII 2026 rodzaje= i po= ta lista gubiła bez słowa.
export function listaRzeczy(s, { pomin = 0, ile = 300, uwagi = [], ...wybor } = {}) {
  const { rodzaj = null, rodzaje = null, obszar, gdzie = null, wListach = [], autor = null, szukaj = null, odlozone = 'nie', po = null } = wybor;
  const calkowita = (x, domyslna) => { const l = Math.trunc(Number(x)); return Number.isFinite(l) ? l : domyslna; };
  const n = Math.max(1, Math.min(1000, calkowita(ile, 300) || 300));
  const od = Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, calkowita(pomin, 0)));
  const { rzeczy: rz, razem } = wybierzRzeczy(s, wybor, { ile: n, pomin: od });
  const koniec = od + rz.length >= razem;
  const wAdresie = (x) => encodeURIComponent(x).replace(/%2F/g, '/').replace(/%2C/g, ',');
  const filtr = [rodzaj ? 'rodzaj=' + wAdresie(rodzaj) : null, rodzaje ? 'rodzaje=' + wAdresie(rodzaje.join(',')) : null, obszar !== undefined ? 'obszar=' + encodeURIComponent(obszar || '') : null,
    ...[...Object.entries(gdzie || {}), ...wListach].map(([k, w]) => `gdzie.${k}=${encodeURIComponent(String(w))}`), autor ? 'autor=' + wAdresie(autor) : null, szukaj ? 'szukaj=' + encodeURIComponent(szukaj) : null, odlozone !== 'nie' ? 'odlozone=' + odlozone : null, po !== null ? 'po=' + po : null].filter(Boolean).join('&');
  const dalej = `/rzeczy?${filtr ? filtr + '&' : ''}pomin=${od + rz.length}&ile=${n}`;
  // obszar z adresu bywa czymkolwiek: jeden wiersz, żeby link nie dopisał własnych wierszy do tekstu, który czytają agenci
  const nazwaObszaru = (id) => { if (!id) return 'główny'; const o = s.rzecz(id); return obetnij(o ? s.tytul(o) : id, 80); };
  const opisWyboru = [rodzaje ? 'rodzaje ' + obetnij(rodzaje.join(', '), 120) : null, gdzie && Object.keys(gdzie).length ? 'gdzie ' + Object.entries(gdzie).map(([k, w]) => `${k} = ${obetnij(String(w), 40)}`).join(' i ') : null, wListach.length ? 'gdzie ' + wListach.map(([k, w]) => `${k} ma ${obetnij(w, 40)}`).join(' i ') : null, autor ? `autor ${obetnij(autor, 40)}` : null, po !== null ? `zmienione po akcie ${po}` : null, szukaj ? `ze słowem "${obetnij(szukaj, 40)}"` : null, odlozone === 'tak' ? 'tylko odłożone' : odlozone === 'razem' ? 'razem z odłożonymi' : null].filter(Boolean).join(', ');
  return wiersze(
    `RZECZY${rodzaj ? ' rodzaju ' + obetnij(rodzaj, 90) : ''}${obszar !== undefined ? ' w obszarze ' + nazwaObszaru(obszar) : ''}${opisWyboru ? ' (' + opisWyboru + ')' : ''}: ${razem}`,
    rz.length ? `ZAKRES: pokazuję ${rz.length} z ${razem}, pozycje od ${od + 1} do ${od + rz.length}, od ostatnio zmienionej. ${koniec ? 'To jest koniec listy: nic więcej nie ma.' : 'To NIE jest cała lista. Dalszy ciąg: ' + dalej}` : `ZAKRES: lista jest pusta${od ? ' od pozycji ' + (od + 1) : ''}; wszystkich rzeczy w tym wyborze jest ${razem}.`,
    uwagi.map((u) => 'UWAGA: ' + u),
    'Każdy wiersz: tytuł [rodzaj] id, obszar, ostatnia zmiana. Jedna rzecz z historią: /rzecz/<id>. Wszystko o Miejscu: /co-tu-jest',
    '',
    rz.map((x) => `${obetnij(s.tytul(x), 80)} [${x.rodzaj}] ${x.id}, obszar: ${nazwaObszaru(x.obszar)}, zmienił ${x.zmienil} ${dzien(x.zmieniono)}${x.odlozone ? ', ODŁOŻONA' : ''}`),
    '',
    koniec ? `KONIEC LISTY (pokazano ${od + rz.length} z ${razem}).` : `CIĄG DALSZY: ${dalej}   (pokazano ${od + rz.length} z ${razem})`,
    '',
  );
}

function cechaTekstem(def) {
  const d = typeof def === 'string' ? { typ: def } : def || {};
  const dod = [d.wymagana ? 'wymagana' : null, d.typ === 'rzecz' && d.rodzaj ? 'rodzaju ' + d.rodzaj : null, d.typ === 'lista' ? 'elementy: ' + (typeof d.z === 'string' ? d.z : JSON.stringify(d.z)) : null, d.typ === 'wybor' ? 'wartości: ' + (d.wartosci || []).join(', ') : null].filter(Boolean);
  return `${d.typ}${dod.length ? ' (' + dod.join('; ') + ')' : ''}${d.opis ? ': ' + d.opis : ''}`;
}

export function listaRodzajow(s) {
  const ks = [...s.ksztalty().values()].sort((a, b) => a.cechy.dla.localeCompare(b.cechy.dla));
  return wiersze(
    `RODZAJE RZECZY: ${ks.length}`,
    'Każdy rodzaj jest opisany rzeczą rodzaju ksztalt/1. Nowy rodzaj dokłada się ruchem: /co-tu-jest, punkt 5c.',
    '',
    ks.map((k) => [`${k.cechy.dla}: ${k.cechy.opis}   (kształt: /rzecz/${k.id}${k.cechy.uklad ? '; układ' : ''})`, Object.entries(k.cechy.cechy || {}).map(([n, def]) => `    ${n}: ${cechaTekstem(def)}`), '']),
  );
}

export function stronaRodzaju(s, rodzaj) {
  // Nazwa z adresu trafia do tekstu, więc najpierw musi być nazwą rodzaju, a nie czymkolwiek.
  if (typeof rodzaj !== 'string' || !/^[a-z][a-z0-9_.-]{0,79}(\/[1-9][0-9]{0,5})?$/.test(rodzaj)) return wiersze('To nie jest nazwa rodzaju (małe litery, cyfry, kropka, - i _, potem /numer, np. projekt/1). Wszystkie rodzaje: /rodzaje', '');
  const k = s.ksztalty().get(rodzaj);
  const ile = (s.liczby().find((l) => l.rodzaj === rodzaj) || { ile: 0 }).ile;
  if (!k) return wiersze(`RODZAJ ${rodzaj}`, ile ? `Ten rodzaj nie ma kształtu: jest ${ile} rzeczy, ale nikt nie opisał ich cech. Kształt dokłada się ruchem: /co-tu-jest, punkt 5c.` : 'Nie ma takiego rodzaju. Wszystkie rodzaje: /rodzaje', '');
  const przyklad = Object.fromEntries(Object.entries(k.cechy.cechy || {}).filter(([, d]) => d && d.wymagana).map(([n, d]) => [n, d.typ === 'liczba' ? 0 : d.typ === 'tak-nie' ? false : d.typ === 'lista' ? [] : d.typ === 'wybor' ? (d.wartosci || [''])[0] : d.typ === 'rzecz' ? '<id rzeczy>' : d.typ === 'zapis' ? '<id zapisu>' : d.typ === 'czas' ? '2026-11-17T12:00:00Z' : d.typ === 'adres' ? 'https://przyklad.pl/' : d.typ === 'dowolne' ? {} : '…']));
  return wiersze(
    `RODZAJ ${rodzaj}`,
    k.cechy.opis,
    `Rzeczy tego rodzaju: ${ile} -> /rzeczy?rodzaj=${rodzaj}   Kształt jest rzeczą: /rzecz/${k.id} (wersja ${k.wersja}, ostatnio zmienił ${k.zmienil})`,
    k.cechy.uklad ? 'To rodzaj układu: w obszarze z ustawieniem porzadkowac agent może go zmieniać ze skutkiem.' : null,
    '',
    'CECHY',
    Object.entries(k.cechy.cechy || {}).map(([n, def]) => `  ${n}: ${cechaTekstem(def)}`),
    `  nazwa rzeczy: cecha ${k.cechy.tytul || 'nazwa'}`,
    Array.isArray(k.cechy.klucz) ? `  klucz (tożsamość rzeczy liczy się z tych cech; druga rzecz o tym samym kluczu nie powstanie): ${k.cechy.klucz.join(', ')}` : null,
    '',
    'JAK DOŁOŻYĆ RZECZ TEGO RODZAJU',
    `  POST /api/srodowisko/ruch   {"op":"<twój identyfikator czynności>","co":"poloz","rodzaj":"${rodzaj}","cechy":${JSON.stringify(przyklad)}}`,
    '  Pełny opis drzwi: /co-tu-jest, punkt 5.',
    '',
  );
}

// Miejsce w rzeczy: rozmowa, która przy niej leży, albo część pracy nazwana tak, jak ją nazywa żywa praca.
function czescRzeczy(s, rz, miejsce, dawna, czesc) {
  if (!miejsce || !miejsce.length) return [];
  // miejsce przychodzi z adresu, więc bywa czymkolwiek: zawsze jeden krótki wiersz, inaczej obcy link dopisałby własne zdania do tekstu agentów
  const gdzie = obetnij(miejsce.join(' / '), 300);
  if (miejsce.length === 1 && miejsce[0] === 'rozmowa' && !czesc) {
    const slowa = s.slowaPrzy(rz.id, { ile: 40 });
    return ['', slowa.length ? `ROZMOWA PRZY TEJ RZECZY (${slowa.length} ostatnich słów)` : 'Przy tej rzeczy nikt jeszcze nic nie napisał.', ...slowa.map((x) => `  ${dzien(x.utworzono)}, ${ktoJest(s, x.utworzyl)} (/rzecz/${x.id}): ${obetnij(x.cechy.tresc, 600)}`), ''];
  }
  const zrodlo = dawna || rz;
  let stan = zrodlo.cechy.stan;
  if ((!stan || typeof stan !== 'object') && typeof zrodlo.cechy.stan_zapis === 'string' && typeof s._bajtyZapisu === 'function') {
    const zb = s._bajtyZapisu(zrodlo.cechy.stan_zapis);
    const p = zb ? stanZBajtow(zBase64(zb.tresc)) : null;
    if (p && p.ok) stan = p.stan;
  }
  const z = stan && typeof stan === 'object' ? znajdz(stan, miejsce.map((k, i, l) => (/^\d+$/.test(k) && Array.isArray((znajdz(stan, l.slice(0, i).map((q) => (/^\d+$/.test(q) ? Number(q) : q))) || {}).wartosc) ? Number(k) : k))) : null;
  return ['', z ? `MIEJSCE W PRACY: ${gdzie} = ${obetnij(JSON.stringify(z.wartosc), 1500)}` : `Miejsca „${gdzie}” w tej rzeczy nie ma; niżej cała rzecz.`, ''];
}
// wersja i miejsce przychodzą z adresu (public/adres-rzeczy.mjs), link składa dom: agent ma go wkleić człowiekowi zamiast adresu całej Jaskini.
export function stronaRzeczy(s, id, { kto = null, wersja = null, miejsce = [], czesc = false, link = null, calosc = null } = {}) {
  const rz = s.rzecz(id);
  if (!rz) return null;
  const dawna = wersja && wersja !== rz.wersja ? s.wersja(id, wersja) : null;
  const h = s.historia(id);
  const wsk = s.wskazujaNa(id);
  const uzyte = (rz.rodzaj === 'siedlisko/1' && s.uzywane([id], { reszta: true }).get(id)) || [], uzywa = [...s.rzeczyWiele(uzyte).values()]; // z jej sceny, worker/uzywa.mjs
  const k = s.ksztaltDla(rz.rodzaj);
  const ob = rz.obszar ? s.rzecz(rz.obszar) : null;
  const prawo = s.prawo(kto, { rodzaj: rz.rodzaj, obszar: rz.obszar, rzecz: rz });
  const wart = (w) => (typeof w === 'string' ? w : JSON.stringify(w));
  const jestObszarem = rz.rodzaj === 'obszar/1';
  return wiersze(
    `RZECZ: ${s.tytul(rz)}${rz.odlozone ? '   [ODŁOŻONA]' : ''}`,
    `id: ${rz.id}   rodzaj: ${rz.rodzaj}${k ? ` (-> /rodzaj/${rz.rodzaj})` : ' (rodzaj bez kształtu)'}   numer wersji: ${rz.numer}   wersja (znacznik do zmiany): ${rz.wersja}`,
    link ? `link ${calosc && calosc !== link ? 'dokładnie do tego, co tu czytasz' : 'do niej'} (człowiek ląduje na tym w Jaskini, agent czyta to pod tym samym adresem): ${link}` : null,
    calosc && calosc !== link ? `link do całej rzeczy, takiej jak dziś: ${calosc}` : null,
    ...czescRzeczy(s, rz, miejsce, dawna, czesc),
    wersja && wersja !== rz.wersja ? (dawna ? `POKAZUJĘ DAWNĄ WERSJĘ: znacznik ${wersja}, ${dzien(dawna.kiedy)}, ${dawna.kto}; dzisiejsza ma znacznik ${rz.wersja}` : `Tej rzeczy nie ma w wersji ${wersja}; pokazuję dzisiejszą. Znaczniki wersji stoją niżej, w historii.`) : null,
    rz.odlozone ? `Ta rzecz jest odłożona${rz.powod ? ': ' + obetnij(rz.powod, 300) : ''}. Listy jej nie pokazują; wraca ruchem co: przywroc.` : null,
    `leży w obszarze: ${ob ? `${s.tytul(ob)} (id ${ob.id})` : 'główny'}; tam ile_wolno agentom: ${s.ustawienie(rz.obszar, 'ile_wolno').wartosc}`,
    jestObszarem ? `sama jest obszarem: rzeczom, które w niej leżą, daje ile_wolno agentom: ${s.ustawienie(rz.id, 'ile_wolno').wartosc}; leży w niej ${s.ile({ obszar: rz.id })} rzeczy (/rzeczy?obszar=${rz.id})` : null,
    `dołożył: ${ktoJest(s, rz.utworzyl)}, ${dzien(rz.utworzono)}   ostatnio zmienił: ${ktoJest(s, rz.zmienil)}, ${dzien(rz.zmieniono)}`,
    '',
    'CECHY',
    Object.keys((dawna || rz).cechy).length ? Object.entries((dawna || rz).cechy).map(([n, w]) => `  ${n}${k && !(n in (k.cechy || {})) ? ' [cecha spoza kształtu]' : ''}: ${obetnij(wart(w), 2000)}`) : '  (żadnych)',
    rz.rodzaj === 'gosc/1' && rz.cechy.kod ? `  kod gościa pod adresem: /gosc/${rz.cechy.kod}` : null,
    rz.rodzaj === 'gosc/1' && rz.cechy.kod ? modulyTekstem(s, rz) : null,
    rz.rodzaj === 'siedlisko/1' && (dawna || rz).cechy.stan_zapis ? `  stan pracy pod adresem: /api/srodowisko/bajty?rzecz=${rz.id}&odcisk=${(dawna || rz).cechy.stan_zapis}` : null,
    '',
    `HISTORIA (${h.length}; każda wersja: numer, znacznik, kiedy, kto; treść dawnej wersji: /api/srodowisko/wersja?id=${rz.id}&akt=<znacznik>)`,
    h.map((a) => `  wersja ${a.numer}, znacznik ${a.akt}, ${dzien(a.kiedy)}, ${a.kto}${a.cialo ? ' [' + a.cialo + ']' : ''}`),
    '',
    wsk.length ? `CO NA NIĄ WSKAZUJE (${wsk.length})` : 'Nic na nią nie wskazuje.',
    wsk.map((w) => { const x = s.rzecz(w.od); return `  ${x ? obetnij(s.tytul(x), 70) + ' [' + x.rodzaj + ']' : '?'} ${w.cecha === 'uzywa' ? 'używa jej w swojej scenie' : 'przez cechę ' + w.cecha} -> /rzecz/${w.od}`; }),
    ...(uzywa.length ? ['', `CZEGO UŻYWA (${uzywa.length}${uzyte.wiecej ? ` i jeszcze ${uzyte.wiecej}, których spis już nie mieści: ich id stoją w scenie, ale te rzeczy nie wiedzą, że ta praca ich używa` : ''}; dom czyta to sam ze sceny, z id wpisanych jako osobny tekst)`, uzywa.map((x) => `  ${obetnij(s.tytul(x), 70)} [${x.rodzaj}] -> /rzecz/${x.id}`)] : []),
    '',
    'CO MOŻESZ Z NIĄ ZROBIĆ',
    prawo.tryb === 'skutek' ? '  Twój ruch na tej rzeczy ma skutek od razu.' : prawo.tryb === 'propozycja' ? `  Twój ruch na tej rzeczy stanie się propozycją: ${prawo.powod}.` : `  ${prawo.powod}.`,
    rz.rodzaj === 'propozycja/1'
      ? (rz.cechy.stan === 'czeka' ? `  Rozstrzygnięcie: {"op":"…","co":"przyjmij","propozycja":"${rz.id}"} albo {"op":"…","co":"odrzuc","propozycja":"${rz.id}","powod":"…"}   (kto może: /co-tu-jest, punkt 4${rz.cechy.wymaga === 'wlasciciel' ? '; tę przyjmuje tylko właściciel' : ''})` : `  Ta propozycja jest już rozstrzygnięta: ${rz.cechy.stan}.`)
      : [
        `  Zmiana: POST /api/srodowisko/ruch   {"op":"<twój identyfikator>","co":"poloz","rzecz":"${rz.id}","wersja":${rz.wersja},"rodzaj":"${rz.rodzaj}","cechy":{…wszystkie cechy…}}`,
        rz.odlozone ? `  Przywrócenie: {"op":"…","co":"przywroc","rzecz":"${rz.id}","wersja":${rz.wersja}}` : `  Odłożenie: {"op":"…","co":"odloz","rzecz":"${rz.id}","wersja":${rz.wersja},"powod":"…"}`,
        h.length > 1 ? `  Cofnięcie do poprzedniej wersji: {"op":"…","co":"cofnij","rzecz":"${rz.id}","wersja":${rz.wersja}}   (do innej: dodaj "do":<znacznik z historii>)` : null,
      ],
    '  Wszystko o Miejscu: /co-tu-jest',
    '',
  );
}

export function umowaOkna() {
  return wiersze(
    'UMOWA OKNA, POKOLENIA 2 I 3 (okno/2, okno/3)',
    '',
    UMOWA_PRACY,
    UMOWA_GRY_KTORA_JEST,
    UMOWA_GRY,
    'NIŻEJ: PEŁNA UMOWA WIADOMOŚCI, dla narzędzi, które rozmawiają z Jaskinią same, bez jk',
    'Jak gość (narzędzie albo widok otwarty w oknie Jaskini) rozmawia z gospodarzem, czyli stroną, która go otworzyła.',
    'Pokolenie 1 to kontrakt przyrządu starej Jaskini (hello, state, signals, event, flag); pokolenie 2 dokłada czytanie rzeczy.',
    'Gość pokolenia 1 działa u gospodarza pokolenia 2 bez zmian. Nieznane typy wiadomości i nieznane pola obie strony pomijają.',
    'Pokolenie 3 dokłada ruch z okna: gość zakłada i zmienia rzeczy pod własnym imieniem. Oba pokolenia działają obok siebie; którym mówi gość, stoi w jego cesze umowa.',
    '',
    'GDZIE ŻYJE GOŚĆ',
    'Gość z cechą "kod" to jeden plik HTML zapisany w Miejscu. Gospodarz otwiera go w ramce, w piaskownicy:',
    '  - wolno: skrypty i style wpisane w ten sam plik, obrazy z data: i blob:;',
    '  - nie wolno: sieci (fetch, WebSocket, zewnętrzne skrypty, czcionki i obrazy z adresów), pamięci przeglądarki (localStorage, ciasteczka), formularzy, wyskakujących okien;',
    '  - gość nie widzi strony gospodarza ani jego klucza. Wszystko, czego potrzebuje, dostaje wiadomościami.',
    'Gość z cechą "adres" żyje pod własnym adresem i ma tam własną pamięć i sieć; umowa jest ta sama.',
    '',
    'WIADOMOŚCI',
    'Zwykłe obiekty wysyłane przez postMessage, zawsze z polem jaskinia: 1 i polem type.',
    'Gość pisze do gospodarza: window.parent.postMessage({jaskinia: 1, type: …}, "*")',
    'Gość słucha: addEventListener("message", e => { if (e.source !== window.parent || !e.data || e.data.jaskinia !== 1) return; … })',
    '',
    'Od gościa:',
    '  hello    {name (do 60 znaków), version (do 40), wants: ["rzeczy"]}   przedstaw się; wants: ["rzeczy"] znaczy, że chcesz czytać rzeczy i dostawać "changed"',
    '                                                    umie: ["play", "record"] mówi, co zrobisz na prośbę gospodarza (PROGRAM WEJŚCIA niżej); bez tego pola gospodarz o nic nie prosi',
    '                                                    programy: ["wejscie/1"] mówi, jakie schematy programu grasz; gospodarz wysyła play tylko z takim',
    '                                                    umie: ["klawisze"] mówi, że w grę gra się klawiaturą, a "dotyk", że także palcem: gra, która mówi tylko "klawisze", ma to na kaflu w telefonie. Kto używa jaskinia/sterowanie, nie musi mówić nic',
    '  read     {id, what: "spis", rodzaj?, obszar?, pomin?, po?, odlozone?}   lista rzeczy; rodzaj np. "projekt/1" (z pokoleniem) albo samo "projekt" (wszystkie pokolenia);',
    '                                                    po: numer aktu, wraca tylko to, co zmieniło się po nim (z odlozone: "razem" także rzeczy odłożone po nim);',
    '                                                    wynik niesie akt, do którego doczytano; po "changed" wystarczy zapytać o zmiany po swoim akcie',
    '  read     {id, what: "rzecz", rzecz: "<id>", historia?}   jedna rzecz z historią: najnowsze wersje, domyślnie 50, historia: ile (do 1000)',
    '  read     {id, what: "ksztalty"}                   rodzaje rzeczy z opisem cech',
    '  read     {id, what: "plik", rzecz: "<id>"}         bajty pliku z domu (plik/1) jako {typ, bajty: ArrayBuffer}; tylko gdy hi mówi umie: ["plik"]. Prościej: await jk.plik("<id>") oddaje Blob',
    '  read     {id, what: "ja"}                         kim jest czytający, jako który gość jesteś otwarty i czy to okno może pisać',
    '  read     {id, what: "siedlisko", siedlisko?}      wskazane albo najnowsze siedlisko (siedlisko/1) tego świata: {siedlisko: rzecz | null}',
    '  move     {id, move: {co: "poloz"|"odloz"|"przywroc"|"cofnij", rodzaj, cechy, rzecz?, wersja?, obszar?, powod?, do?}, op?}   ruch z okna (tylko okno/3): te same pola co w drzwiach,',
    '                                                    bez klucza; op (8 do 80 znaków) podaj, gdy chcesz bezpiecznie ponawiać, bez niego gospodarz nada własny',
    '  save_state {id, stan?, plik?, akt_swiata?, nazwa?, siedlisko?, pilne?}   zapisz trwały stan świata w siedlisko/1 (tylko okno/3, z dławikiem budżetu zapisów) i rozgłoś go innym oknom tego świata na urządzeniu;',
    '                                                    zanim zapiszesz pierwszy raz, zapytaj o siedlisko (read siedlisko): okno, które go nie zna, zakłada nowe',
    '  remember {id, state}                              zapamiętaj pracę w tej przeglądarce, bez klucza, bazy i kosztu (okno/2 wystarczy; tylko gdy hi mówi umie: ["remember"]): po przeładowaniu i w nowym oknie wróci jako restore.',
    '                                                    Wysyłaj cały stan najwyżej raz na sekundę i dopiero po zmianie, którą zrobił człowiek (wszystko, co przechodzi przez structured clone, także Blob, do 64 MiB; null czyści; wynik: {at})',
    '                                                    nowa: true obok state mówi, że człowiek zaczął coś nowego, a nie zmienia tamtej pracy (PRACE niżej)',
    '  emit_event {id?, event, siedlisko?}               wyślij zdarzenie na żywo (do 64 KB JSON) do innych otwartych okien tego samego świata/siedliska na tym urządzeniu (BroadcastChannel, zero kosztu bazy)',
    '  notatka  {id, co: "wybierz"}                      poproś właściciela o jedną z jego notatek, zaraz po kliknięciu w Twoim oknie: pyta go Jaskinia własną listą, wynik {notatka, tytul} albo {notatka: null};',
    '                                                    co: "nowa" zakłada pustą. Danej używasz przez co: "czytaj" i co: "pisz" (notatka, a przy pisz także tekst); innych jego notatek nie zobaczysz.',
    '                                                    Zapis przechodzi tylko na to, co sam ostatnio przeczytałeś albo zapisałeś: gdy ktoś ją zmieni, przyjdzie notatka {notatka, tekst}, a Ty czytasz ją znowu.',
    '                                                    {zabrana: true} znaczy, że właściciel ją zabrał. Tekstu notatki nie przepisuj do pracy: pracę w domu widzi każdy gość. Narzędzie z cechą adres notatek nie dostaje',
    '  state    {text (do 240 znaków), data? (JSON do 8 KB)}   co się u Ciebie dzieje; gospodarz pokazuje tekst pod oknem',
    '  signals  {values: {nazwa: liczba}}                liczby na żywo (do 24)',
    '  event    {text (do 200), level: "info"|"uwaga"|"blad"}',
    '  flag     {}                                       właściciel chce zostawić uwagę przy tym gościu',
    '  played   {id, ok: true, przebieg} albo {id, ok: false, error}   odpowiedź na play o tym samym id (PROGRAM WEJŚCIA)',
    '  recorded {id, ok: true, program, obciete} albo {id, ok: false, error}   odpowiedź na record o tym samym id; bez id, sam z siebie: człowiek właśnie zaczyna od nowa,',
    '                                                    (program może nieść od: {…} do ośmiu liczb gry, skąd ruszył, a odcinek k1 do k8: kanały sterowania poza gazem, skrętem i hamulcem; wracają w play bez zmian)',
    '                                                    a to jest jego przejazd, który by przepadł (tylko gdy gospodarz mówi w hi umie: ["przejazd"]; Shift+R należy wtedy do niego: jeszcze raz to samo)',
    '',
    'Od gospodarza:',
    '  hi       {v: 2, umowy: ["okno/2", "okno/3"]}      po załadowaniu strony; odpowiedz hello',
    '  result   {id, ok: true, data} albo {id, ok: false, error}   odpowiedź na read albo move o tym samym id',
    '  changed  {akt}                                    w Miejscu coś się zmieniło; jeśli pokazujesz rzeczy, przeczytaj je znowu',
    '  visible  {visible: true|false}                    okno schowane albo znowu widoczne; schowany gość może odpocząć',
    '  zakryte  {prawo, lewo, gora, dol}                 tyle pikseli Twojego obrazu leży pod panelem Jaskini (suwaki, kroki): przesuń środek kamery i guziki obok; 0 znaczy, że panel zniknął.',
    '                                                    Przychodzi do gry, która go słucha (jk.na("zakryte", f) albo umie: ["zakryte"] w hello). Reszcie panel staje obok obrazu: jej okno robi się węższe i nic nie jest zasłonięte',
    '  od-startu {}                                      kilka okien jest porównywanych i ma ruszyć razem: zacznij próbę od początku (auto na start), ze swoimi obecnymi wartościami; kto nie ma początku, pomija',
    '  remark   {text, at}                               uwaga właściciela, tylko gdy prosiłeś o nią w hello (wants: ["remark"])',
    '  play     {id, program}                            przejedź ten program wejścia od startu; tylko do gościa, który mówi umie: ["play"]',
    '  record   {id}                                     oddaj jako program to, co przejechano od ostatniego startu; tylko przy umie: ["record"]',
    '  stop     {}                                       człowiek wziął prowadzenie: przerwij program, który grasz, i od tej chwili słuchaj jego ręki, w tym miejscu i w tym biegu; tylko przy umie: ["stop"], inaczej przychodzi od-startu',
    '  restore  {state, at}                              praca, którą to narzędzie zapamiętało (remember): raz po hi, tylko gdy coś jest; przywróć ją, jeśli człowiek niczego jeszcze nie ruszył, i sprawdź jej kształt (np. pole v);',
    '                                                    praca: {nazwa, od?} stoi obok, gdy stan przyszedł z domu: od mówi, czyja to wersja (PRACE niżej)',
    '  portret? {}                                       daj obraz tego, co teraz stoi w narzędziu: odpowiedz portret {blob: png albo webp}. Dom robi to za Ciebie największym płótnem;',
    '                                                    lepszy kadr daje funkcja window.jkPortret = () => Promise<Blob>',
    '  load_state {siedlisko, nazwa?, stan?, plik?, akt_swiata?, wersja?}   wczytaj stan siedliska (gdy inne okno tego świata na tym urządzeniu zapisało nowy stan)',
    '  world_event {siedlisko, gosc, rola?, event, kiedy} zdarzenie na żywo nadane przez inne okno tego samego świata/siedliska (emit_event)',
    '  state_saved {siedlisko, akt_swiata, ok, skutek?, wersja?, error?}   los zapisu, który gospodarz odroczył (wynik save_state: skutek "odroczone"): wszedł do Miejsca albo nie i dlaczego;',
    '                                                    dotyczy najnowszego odroczonego stanu (wcześniejsze odroczone stany on zastąpił)',
    '  look     {v: 2, ciemny, kolory: {<rola>: barwa, …}, kroj: {tekst: {rodzina, grubosc?, osie?}, imiona: {…}}, ruch}',
    '                                                    wygląd Miejsca: role palety (tlo, plyta, tekst, ciche, akcent, linia, zywe, stare, znak i każda następna',
    '                                                    zadeklarowana jako wyglad.paleta.<tryb>.<rola>), kroje dwóch ról i natężenie ruchu (0 znaczy bez ruchu). Przychodzi zaraz po hi',
    '                                                    i po każdej zmianie ustawień, bez przeładowania okna. Gość, który jej nie zna, po prostu ją pomija;',
    '                                                    gospodarz, który ją wysyła, mówi to w hi: umie: ["look"]. Wartości biorą się z pokręteł: /ustawienia',
    '',
    'PRACE: to, co właściciel buduje w narzędziu, robicie razem (16 XII 2026)',
    'Praca to rzecz siedlisko/1: {nazwa, gosc: <id narzędzia>, stan: <JSON do 64 KB, dokładnie to, co narzędzie oddało w remember>, opis?, obraz?, z?, z_wersji?, od?}.',
    'Właściciel zostawia ją guzikiem „Zostaw w Jaskini” albo samym słowem: słowo spod narzędzia ma cechy praca i praca_wersja. Słowo mówi, czego chce, a praca to dokładnie to, co miał przed sobą.',
    'Najlepsza odpowiedź to Twoja wersja, nie rada:',
    '  1. przeczytaj pracę: GET /api/srodowisko/rzecz?id=<praca>; stan leży w rzecz.cechy.stan, a rzecz.wersja mówi, która to wersja (zapamiętaj ją). Gdy zmienił pracę od czasu słowa, chwilę słowa oddaje /api/srodowisko/wersja?id=<praca>&akt=<praca_wersja>;',
    '  2. weź kopię stanu, zrób, o co prosił, i nie ruszaj reszty: reszta jest jego. Mapa z Edytora mapy to dziś mapa-klockow/2: kolumny to wpisy "x,y" (od 0), a w każdym litery klocków od dołu do góry; pole klocki mówi, co znaczy litera. Dawny zapis mapa-klockow/1 (całe rzędy w wiersze) tłumaczy się sam polami opis i klocki;',
    '  3. połóż ją obok, w obszarze Nowe: siedlisko/1 {nazwa, gosc: <ten sam>, stan, opis: <co dołożyłeś, jedno zdanie>, z: <praca>, z_wersji: <wersja, z której wziąłeś stan>}. Zmiana jego rzeczy byłaby tylko propozycją. Krócej, to samo jednym ruchem: co: kopiuj, rzecz: <praca>, zmien: {stan, z_wersji, opis};',
    '  4. odpisz pod jego słowem, też w Nowym: slowo/1 {tresc, dotyczy: <to samo co w słowie>, odpowiada_na: <słowo>, stan: "zrobione", praca: <Twoja rzecz>, praca_wersja: <jej wersja>}.',
    'On widzi pod słowem obraz Twojej wersji (twarz maluje go sama, gdy go nie ma) i „Zobacz”: otwiera się duża w tym samym narzędziu. Buduje na niej dalej albo wraca do swojej, która zostaje, jak była.',
    'Najprościej, bez kopii: wejdź w samą pracę. GET /api/praca/<id> oddaje stan, kroki, kto w niej jest i znaczenie części; GET /api/praca/<id>/<część> jedną część (nazwaną jak w linku, np. drzewa/:d3/x). POST tam {nazwa: "co zrobiłeś", zmiany: [{czesc, na | dodaj | usun}]} jest krokiem z Twoim podpisem i od razu stoi u każdego, kto ma ją otwartą; {cofnij: true} zdejmuje Twój ostatni.',
    'Gdy narzędzie mówi jk.praca, praca jest żywa: Twoja wersja (krok 3) wchodzi po chwili w okno, które on ma otwarte, jako jeden krok z Twoim podpisem. Nazwą kroku jest opis,',
    '  więc pisz w nim, co się zmieniło („cieplejsze cienie w Mchu”). Wchodzi tylko to, co zmieniłeś względem z_wersji, bo on w tym czasie buduje dalej; gdzie zmienił to samo, zostaje jego. Bez z_wersji Jaskinia zgaduje, od której jego wersji zacząłeś. Następna wersja tej samej Twojej rzeczy (rzecz, wersja) to następny krok.',
    'Praca położona bez słowa też działa: stoi w menu prac tego narzędzia. Gdy zaczynasz od zera, pomiń z. Agent bez klucza oddaje wersję plikiem we wspólnej pamięci (pole praca i blok praca w pliku odpowiedzi; opis: zdanie o samej pracy dla tego, kto ją otworzy; gdy słowo nie leży przy narzędziu, także pole narzedzie: <id narzędzia>).',
    'Twoje narzędzie ma prace za darmo, gdy oddaje w remember zwykły JSON i przyjmuje restore (bez Blob, Uint8Array i Map, same skończone liczby: siatkę zapisz jako napis albo listę; przykład w Stole Materii, stol-materii/2). Niech stan ma pole v albo format, własną nazwę (nazwa) i zdanie, jak go czytać (opis):',
    '  agent innej linii ma go zrozumieć bez czytania Twojego kodu. Pola widok, panel, ui, narz, narzedzie, rozm, wybrany nie liczą się jako zmiana pracy.',
    '',
    'KLOCKI JASKINI (klocki/1): żeby narzędzie wyglądało jak reszta Jaskini, a nie jak obca ramka',
    'Dom dokłada do każdego kodu gościa, który wydaje pod /gosc/<zapis>, na początku <head> style klocków i kilkanaście wierszy skryptu,',
    'który zamienia look na zmienne CSS. Wszystko ma zerową szczegółowość: Twój własny styl zawsze wygrywa, a narzędzie bez klocków wygląda jak wcześniej.',
    '  <body class="jk">   tło, barwa i krój Jaskini dla całej strony; dalej klasy:',
    '  jk-naglowek, jk-ciche, jk-plyta, jk-karta, jk-lista, jk-wiersz, jk-guzik (jk-guzik glowny), jk-pole, jk-pasek, jk-chip, jk-pusto, jk-kod, jk-zywe, jk-stare, jk-znak',
    '  zmienne: --jk-tlo, --jk-plyta, --jk-tekst, --jk-ciche, --jk-linia, --jk-akcent, --jk-reka, --jk-zywe, --jk-stare, --jk-znak, --jk-kroj, --jk-kroj-tytul, --jk-kroj-kod, --jk-r, --jk-ruch;',
    '  Kroje Jaskini przychodzą same do kodu, który ma klasę jk albo sięga po --jk-kroj (tytuły: --jk-kroj-tytul); swoich nie wklejaj, okno nie ma sieci.',
    '  każda rola z look ustawia --jk-<rola> sama, a ostatni look leży w window.jaskiniaWyglad. Wygląd klocków prowadzi linia wyglądu Jaskini; nazwy klas zostają.',
    '  Ctrl+. działa w Twoim oknie samo: dom dokłada skrót, który prosi twarz o okno „Powiedz agentom” przy Twoim narzędziu (wiadomość flag); słowo leży potem',
    '  przy Twojej rzeczy razem z zapisem kodu, który wtedy działał. Jeśli używasz Ctrl+. po swojemu, wołaj preventDefault(), a dom się nie wtrąci.',
    '  Panele jak okna: oznacz element <aside data-jk-panel="prawy" data-jk-nazwa="Paleta"> (lewy, prawy, dolny; każdy panel z inną nazwą, bo po niej okno pamięta, jak go ustawił), a dom dołoży pasek z nazwą, granicę do ciągnięcia, zwijanie, przenoszenie za pasek na drugą stronę albo na dół i klawisze T (lewy) i N (prawy); reszta układu ustąpi miejsca. Nie licz na to, że panel stoi tam, gdzie go napisałeś: miejsce dla pracy mówi --jk-lewo, --jk-prawo i --jk-dol. Na telefonie trzymanym pionowo boki same schodzą na dół, a praca zostaje nad nimi.',
    '  Stan panelu: data-jk-rozmiar="280" i data-jk-zwiniety działają od wczytania i wpisane później; po geście człowieka idzie zdarzenie jk:panel z detail {strona, gdzie, nazwa, rozmiar, zwiniety}. Nie musisz go odkładać: jak ręka ustawiła panele, pamięta okno Jaskini, po nazwie panelu (data-jk-nazwa, więc nie zmieniaj jej bez potrzeby; z data-jk-klucz="warstwy" pamięta po kluczu, a nazwa jest wolna). hidden zamyka panel.',
    '  Kilka paneli w jednej kolumnie: daj im to samo data-jk-kolumna="material" i różne data-jk-klucz. Stoją jeden pod drugim, każdy tak wysoki jak jego treść, a człowiek sam je dzieli, zwija, przestawia i rozdziela; na dole i na telefonie są zakładkami (data-jk-telefon="zamkniete" zaczyna tam od samych zakładek, żeby najpierw było widać pracę). Rób z jednej rzeczy jeden panel, nie worek na wszystko.',
    '  Tab chowa wszystkie panele i oddaje je: <html data-jk-bez-paneli> i zdarzenie jk:panele z detail {schowane} są po to, żeby Twoje pływające paski zniknęły razem z nimi. Człowiek zapisuje swoje układy pod nazwą (prawy przycisk na pasku panelu); nic do tego nie dokładasz.',
    '  Płótno na cały ekran dostaje data-jk-panel="srodek" (albo bierze --jk-lewo, --jk-prawo, --jk-dol), a rozmiar czyta po zdarzeniu resize; własną obsługę T i N zdejmij. Kod paneli dostaje tylko narzędzie, które o nich wspomina.',
    '  Rzeczy między oknami: zwykłe przeciąganie z sieci działa u nas także z okna do okna (samo by nie przeszło, bo okna dzieli piaskownica). Wynieść: draggable="true" i dragstart z e.dataTransfer.setData(\'kafel/1\', tekst) oraz e.dataTransfer.items.add(new File([…], \'trawa.png\', { type: \'image/png\' })); dołóż i swój format, i zwykły plik, bo plik weźmie każdy. Przyjąć: dragover z preventDefault() i drop. Kto bierze plik z dysku, bierze też rzecz z każdego innego okna, bez zmiany w kodzie.',
    '  Przy kursorze stoi, co się stanie: w dragover wpisz e.jkMowi = \'położy tu trawę\', a odmów przez e.jkNie = \'powód\'. Nazwę niesionej rzeczy daje data-jk-nazwa. Treść dostajesz dopiero w drop; w dragover widać same rodzaje (e.dataTransfer.types). W drop stoi też e.jkZ = {rzecz, format}, gdy praca, z której to przyszło, leży w domu: weź ją na żywo (jk.praca({scena: e.jkZ.rzecz})), a zmiana w tamtym oknie będzie u Ciebie od razu. Formaty w obiegu: tekstury/1 (mały zestaw kafli), pedzel/1, obrazki PNG.',
    '  Ctrl+K w Twoim narzędziu pokazuje wszystko, co ono umie: dom czyta guziki i suwaki, które w tej chwili w nim stoją, więc niczego nie zgłaszasz. Pomóż mu nazwą: napis na guziku albo aria-label, w title jedno zdanie i skrót w nawiasie („Maluj na bryle (F)”), przy suwaku aria-label i <output> z miarą („12 m”; człowiek napisze „średnica 4” i tyle będzie). data-jk-bez-polecen zdejmuje z listy to, co wybiera się okiem, np. sto próbek.',
    '  Przykład: <body class="jk"><div class="jk-pasek"><b class="jk-naglowek">Moje narzędzie</b> <button class="jk-guzik glowny">Zapisz</button></div><ul class="jk-lista"><li class="jk-wiersz">…</li></ul></body>',
    '',
    'Czyimi oczami czyta okno: słabszymi z dwóch, narzędzia i tego, kto okno otworzył, tak samo jak przy ruchu. Narzędzie w oknie właściciela',
    'nie zobaczy więc rzeczy z obszaru, który widzi tylko właściciel. Okno otwarte bez rzeczy gościa (sam adres) czyta jak zwiedzający.',
    'Okno jest rzeczą (okno/1) tego, kto je otworzył: wraca po przeładowaniu strony samo tylko wtedy, gdy narzędzie nie zmieniło się od otwarcia.',
    '',
    'Kształt danych:',
    '  read ustawienia -> {wartosci: {<nazwa pokrętła>: {wartosc, skad, z?}}, akt, format}   wejście: {nazwy: [nazwy pokręteł], dla?: <id rzeczy>};',
    '                   narzędzie czyta tak także pokrętła, które samo zadeklarowało (rzecz rodzaju pokretlo/1); wszystkie pokrętła: /ustawienia',
    '  read spis     -> {rzeczy: [{id, rodzaj, obszar, cechy, tytul, wersja, numer, utworzyl, utworzono, zmienil, zmieniono}], razem, pokazane, pominiete, wszystko}',
    '  read rzecz    -> {rzecz: {…jak wyżej…}, historia: [{numer, akt, kto, kiedy}], historia_wiecej?, wskazuja: [{od, cecha}], uzywa?: [<id>], uzywa_wiecej?: <ile>}   wejście: {rzecz: <id>, historia?: <ile wersji>};',
    '                   uzywa: rzeczy, których id praca (siedlisko/1) trzyma w scenie, np. mapa pod autem; przy tamtej rzeczy praca stoi w wskazuja z cechą uzywa;',
    `                   spis trzyma pierwsze ${UZYWA_NAJWIECEJ} takie rzeczy, a uzywa_wiecej mówi, ile ich jeszcze stoi w scenie`,
    '                   historia to najnowsze wersje, domyślnie 50, najwyżej 1000; historia_wiecej: true mówi, że starszych jest więcej',
    'Daty (utworzono, zmieniono, kiedy) są w zapisie ISO 8601 w czasie UTC, więc porządkują się jak zwykłe napisy. numer to która to wersja rzeczy; wersja to znacznik do zmiany.',
    '  read ksztalty -> {ksztalty: [{dla, opis, tytul, cechy: {nazwa: {typ, opis, wymagana}}, rzecz}]}',
    '  read ja       -> {uczestnik: {imie, rola}, gosc: {rzecz, nazwa, umowa, imie}, pisze}',
    '  move          -> {skutek: "polozone"|"odlozone"|"przywrocone"|"cofniete"|"propozycja", rzecz|propozycja, wersja, numer, powod?}',
    'Pole obszar w rzeczy to identyfikator rzeczy rodzaju obszar/1 (jej nazwa stoi w cesze nazwa) albo null, czyli obszar główny.',
    'Nazwy obszarów dostaniesz przez read spis z rodzaj: "obszar". Rzecz leży dokładnie w jednym obszarze; obszary tworzą drzewo (obszar też ma pole obszar).',
    'read spis oddaje najwyżej 1000 rzeczy, od ostatnio zmienionej; pole razem mówi, ile jest wszystkich, a wszystko: true, że to cała lista. Dalszy kawałek: pomin: <ile już masz>.',
    '',
    'RUCH Z OKNA (okno/3)',
    'Gość zgłoszony z "umowa":"okno/3" może zakładać i zmieniać rzeczy. Zasady:',
    '  - ruch zapisuje się pod imieniem gościa (gosc-<identyfikator jego rzeczy>), a ten, kto otworzył okno, stoi przy nim jako kontekst: historia mówi, że zrobiło to narzędzie, i w czyim oknie;',
    '  - okno pisze tylko wtedy, gdy otwierający wszedł kluczem; gość ma w obszarze tyle prawa co agent i nigdy więcej niż otwierający (wygrywa słabsze);',
    '  - twarz /jaskinia/ jeszcze nie przepuszcza ruchów z okna (11 XII: czeka na rękę i na decyzję, jak słowo z narzędzia trafia do rozmowy); pisze strona gospodarza /srodowisko/;',
    '  - pole pisania pokazuj dopiero przy read ja -> pisze: true; strona, która nie weszła, odpowiada na move odmową z powodem, a nie milczeniem;',
    '  - w twarzy /jaskinia/ changed przychodzi najwyżej raz na minutę i tylko do okna na widoku; czytaj po nim same zmiany (read spis z po: <twój akt>), nie cały spis;',
    '  - tam, gdzie wolno tylko proponować, ruch wraca jako {skutek: "propozycja", powod}: czeka na właściciela i to jest poprawny wynik, nie błąd;',
    '  - nowa rzecz bez pola obszar ląduje w obszarze Nowe; ruch zastrzeżony dla właściciela (ustawienia obszaru, uczestnicy, kształty rdzenia) jest z okna zawsze propozycją do niego;',
    '  - z okna nie da się przyjąć ani odrzucić propozycji ani zapisać kodu gościa.',
    'Przykład (dopisz do najmniejszego gościa niżej):',
    'function rusz(move) { return new Promise((tak, nie) => { const id = ++nr; czekaja.set(id, { tak, nie }); powiedz({ type: "move", id, move }); setTimeout(() => { if (czekaja.delete(id)) nie(new Error("gospodarz nie odpowiedział")); }, 15000); }); }',
    'const w = await rusz({ co: "poloz", rodzaj: "slowo/1", cechy: { tresc: "Słowo z narzędzia", dotyczy: ["<id rzeczy>"] } });   // w.skutek: "polozone" albo "propozycja"',
    'Gotowy gość, który pisze, stoi w tym Miejscu jako przykład: "Słowa" (lista gości: /rzeczy?rodzaj=gosc/1; jego kod: /gosc/<zapis z cechy kod>).',
    '',
    'PROGRAM WEJŚCIA (play, record): ten sam przejazd w dwóch oknach',
    'Po co: dwa okna jednego świata z różnymi ustawieniami dostają ten sam przejazd od tego samego startu, więc wszystko, co',
    'zrobiły inaczej, zrobiły ich pokrętła (jego potrzeba z 21 XI 2026: ten sam input na dwa okna). Pierwszy świat, który to umie: JV Web.',
    '  - play {id, program}: gość stawia się od nowa na starcie (jak „od nowa” w samym świecie) i jedzie program krok po kroku na',
    '    stałym kroku swojej fizyki; żywe wejście (klawisze, palec) w tym czasie nie działa. Liczy się wykonane kroki, nie czas zegara:',
    '    wolne albo schowane okno skończy później, nigdy inaczej, więc gospodarz czeka na played z własnym limitem (długość programu i start).',
    '    Zły program dostaje od razu played {ok: false, error} z powodem, a to, co jechało, jedzie dalej; nowy poprawny play przerywa',
    '    poprzedni (played {ok: false} dla starego id).',
    '  - record {id}: gość oddaje jako program to, co przejechano od jego ostatniego startu. Nagranie niesie samo wejście (gaz, hamulec,',
    '    kierownica na każdy krok), nie pokrętła: puszczone przez play jedzie dokładnie tak samo przy tych samych pokrętłach co przy nagraniu.',
    'Program, format wejscie/1: {schemat: "wejscie/1", nazwa?, odcinki: [{s | kroki, gaz?, hamulec?, skret? | skret_tempo?}]}',
    '  s: sekundy (zaokrąglane do kroków), kroki: kroki fizyki wprost (tak zapisuje record); gaz w [-1, 1] (ujemny to wstecz), hamulec w [0, 1],',
    '  skret: położenie kierownicy w [-1, 1], skret_tempo: tempo skrętu jak klawisze; bez nich kierownica puszczona. Wartość spoza zakresu',
    '  jest odrzucana z powodem, nigdy przycinana po cichu. Granice: najwyżej 5 minut (18 000 kroków), 20 000 odcinków, nazwa do 80 znaków.',
    'Przebieg, format przebieg/1: {schemat, program: {nazwa, skrot, kroki, krok_s}, kolumny, serie, probki: [[…]], warunki,',
    '  koniec: {t, …, odleglosc_m}, vmax_kmh, t_vmax, przechyl_max_st, t_przechyl_max, skrot}. Przechył to kąt nadwozia od pionu:',
    '  0 stoi, 90 na boku, 180 na dachu. probki co 0,1 s w kolumnach z pola kolumny (w JV: t, v_kmh, x, y, z, odchylenie_st, przechyl_st).',
    '  skrot przebiegu liczony z niezaokrąglonych liczb: równe skróty z dwóch okien znaczą przejazd bit w bit taki sam;',
    '  program.skrot to tożsamość jazdy, nie tekstu.',
    '  warunki: co świat miał ustawione w chwili startu programu (w JV: lokacja, moc, hamulec, pokretla, wersja). Z nich gospodarz mówi,',
    '  czym B różniło się od A, także wtedy, gdy różnicę ustawiono w samym świecie, a nie w suwakach Jaskini.',
    'Świat mówi sam za siebie: przebieg niesie serie: [{klucz, nazwa, jednostka}], po jednej na kolumnę (JV: prędkość do przodu w km/h,',
    '  przechył nadwozia od pionu w stopniach i tak dalej). Seria o kluczu t to czas od startu programu w sekundach (jednostka s);',
    '  przebiegi bez niej gospodarz porównuje po numerze próbki.',
    '  Gospodarz porównuje i rysuje tylko serie, które oba okna nazwały tym samym kluczem i tą samą jednostką, nazwą z okna A;',
    '  ten sam klucz w innej jednostce pokazuje bez porównania. Nie mówi „km/h” ani „przejazd”, jeśli świat tak nie powiedział.',
    '  O odległości od startu i o przechyle (od 60° mówi „przewróciło się”) mówi tylko wtedy, gdy oba przebiegi je niosą:',
    '  świat, który ich nie poda, nic o nich nie usłyszy.',
    '  Świat bez kierowcy (autonomiczny: ziarno, interwencja) podaje w programy własny schemat programu i we własnych seriach to,',
    '  co u niego da się porównać; nie przebiera się za auto.',
    'Przykład (cała wiadomość od gospodarza, z polem jaskinia jak każda): {jaskinia: 1, type: "play", id: "ab-1", program: {schemat: "wejscie/1", nazwa: "Ruszanie", odcinki: [{s: 1}, {s: 2, gaz: 1}, {s: 3, hamulec: 1}]}}',
    '',
    'NAJMNIEJSZY DZIAŁAJĄCY GOŚĆ (cały plik; skopiuj i zmień funkcję pokaz)',
    '<!doctype html>',
    '<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mój gość</title></head>',
    '<body><p id="stan">Czekam na gospodarza…</p><div id="tu"></div>',
    '<script>',
    'const gospodarz = window.parent; let nr = 0; const czekaja = new Map();',
    'const powiedz = (m) => gospodarz.postMessage({ jaskinia: 1, ...m }, "*");',
    'function czytaj(what, wiecej) { return new Promise((tak, nie) => { const id = ++nr; czekaja.set(id, { tak, nie }); powiedz({ type: "read", id, what, ...wiecej }); setTimeout(() => { if (czekaja.delete(id)) nie(new Error("gospodarz nie odpowiedział")); }, 8000); }); }',
    'addEventListener("message", (e) => { const m = e.data; if (e.source !== gospodarz || !m || m.jaskinia !== 1) return;',
    '  if (m.type === "hi") { powiedz({ type: "hello", name: "Mój gość", version: "1", wants: ["rzeczy"] }); pokaz(); }',
    '  else if (m.type === "result") { const c = czekaja.get(m.id); if (c) { czekaja.delete(m.id); m.ok ? c.tak(m.data) : c.nie(new Error(m.error)); } }',
    '  else if (m.type === "changed") pokaz(); });',
    'async function pokaz() { const d = await czytaj("spis", {}); document.getElementById("stan").textContent = d.rzeczy.length + " rzeczy";',
    '  document.getElementById("tu").textContent = d.rzeczy.map((r) => r.tytul + " [" + r.rodzaj + "]").join(" · "); powiedz({ type: "state", text: d.rzeczy.length + " rzeczy" }); }',
    'powiedz({ type: "hello", name: "Mój gość", version: "1", wants: ["rzeczy"] });',
    '</script></body></html>',
    '',
    'JAK GO ZGŁOSIĆ: /co-tu-jest, punkt 5d (dwa żądania: kod, potem rzecz rodzaju gosc/1). Potem otwórz Jaskinię (/jaskinia/): gość jest na liście i otwiera się w oknie.',
    'Sprawdzenie bez przeglądarki: od chwili zgłoszenia gościa /gosc/<zapis> oddaje dokładnie ten plik, a /rzecz/<id gościa> pokazuje jego cechy.',
    'Kod narzędzia może też leżeć w repozytorium Jaskini (public/narzedzia/): wtedy poprawka scalona do main sama staje się jego nową wersją tutaj. Nowe narzędzie dom zakłada z niego sam (wpis z polem nowe). Spis takich narzędzi i zasady: /narzedzia/wydania.json.',
    'Gospodarz wysyła hi po załadowaniu ramki; jeśli gość wyśle hello wcześniej, też dobrze (hello można wysłać więcej niż raz).',
    '',
    'CZEGO JESZCZE NIE MA: własnej tożsamości gościa przy czytaniu (gość czyta dziś tyle, co strona, która go otworzyła), zgody dla wskazanego narzędzia',
    'we wskazanym obszarze, wołania czasowników gościa, osadzania jednego gościa w drugim, okna w przestrzeni Startu, pamięci gościa na stronie /srodowisko/ (w /jaskinia/ jest).',
    '',
  );
}
