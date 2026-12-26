# Przestrzeń: jedna powierzchnia zamiast Mapy działek i Ściany

Projekt Fable. Wersja 3 z 10 XII 2026 (poprawiona po drugim przejściu), po niezależnym przejściu „sumienia” (pomocnicy porównali wersję 2 ze słowami
właściciela: dowoziła w całości 18 z 91 wierszy jego listy i w dziesięciu miejscach szła wbrew jego słowom). Status: próba
(wpis w `TYMCZASOWE.md`). Ten plik jest umową dla budujących i dla drugiej linii.

**Miarą nie jest ten plik, tylko słowa właściciela.** We wspólnej pamięci: `rundy/2026-11-16-sciana.md` § 1–3 i § 7a
(intencja, osiemnaście testów „Przegrywa, jeśli…”, stały ↔ ciekły, Pola, podłoga ręki i oka),
`rundy/2026-12-08-odzyskanie-zrozumienia/sto-procent.md` (wiersze S, R, O, G, T, zasady Z, „czego nie” N) i księga tygodnia
`rundy/2026-12-10-tydzien-fable/` (`pokrycie.md`: wiersze nurtu N1; `sumienie/serce-wobec-100.md`: czego brakowało;
`wykopaliska/ksiega-prob.md`: co już chwalił, czego nie chce, gdzie leży kod). Każde sprawdzenie zaczyna się od nich.

## 1. Co to jest

Nowy **rodzaj okna** `przestrzen` w istniejącej twarzy `/jaskinia/` (nie nowa strona). Te same rzeczy (projekty, potem
karteczki, słowa, narzędzia, wersje, Pola) w dwóch stanach:

- **stały:** leżą tam, gdzie położyła je ręka; nic nie rusza się samo;
- **ciekły:** reguła wypełnia nimi całe okno, ważniejsze większe, sąsiedztwa ze stanu stałego zostają.

Między stanami jest **szybki przełącznik** (rzeczy płyną, nie przeskakują) i **płynne, sterowane przejście** (suwak `t` od
0 do 1), oba naraz; każdy punkt pośredni można zatrzymać. Wejście otwiera stan ciekły: zwarto, całe okno, bez wybierania
czegokolwiek. **Ręka działa w każdym punkcie przejścia** (§ 6). Powrót ze stanu ciekłego oddaje stan stały co do piksela.

Trzy osobne ruchy, których nie sklejamy: **miejsce i rozmiar** (ręka), **przybliżenie** (kółko do kursora, środkowy
przycisk przesuwa), **szczebel** (ile rzecz pokazuje: wynika z rozmiaru na ekranie; skład i przypięcie to warstwa 5).
Zmiana wielkości nigdy rzeczy nie przestawia, a przestawienie rusza tylko to, czego ręka dotknęła (w mozaice od 24 XII, § 4).

**Emergencja.** Jego zdanie: stara „designem, emergencją i ergonomią” bije nową. Przestrzeń ma więc być prymitywem, nie
ekranem: każda rzecz dowolnego rodzaju leży na tej samej powierzchni, daje się upuścić na każde okno powłoki, każde okno
może pokazać dowolny widok, i nic nie wymaga osobnego trybu ani ekranu konfiguracji. Sprawdzian w § 9.

Stare okna `mapa` i `sciana` zostają, dopóki jego ręka nie uzna, że Przestrzeń je przebiła. Potem usuwamy je sami.

## 2. Nie piszemy od nowa tego, co leży

| Potrzeba | Dawca | Jak |
| --- | --- | --- |
| nadmuchanie z miejsca, scalanie drobnych, miary skrzyżowań | `public/start/uklad.mjs` | bez zmian |
| ręka w stanie stałym: wiele naraz, ramka, rozmiar z 8 stron, grupy z gniazdem powrotu, styk sąsiada, chwyt G, strzałki, cofanie, kamera, przechył z miejsca chwytu | `public/reka-silnik.mjs` (34 sprawdziany) | bez zmian |
| zdarzenia wskaźnika (środkowy, kółko, dwa palce, klawisze) | `public/reka-wskaznik.mjs` | bez zmian |
| drabina szczegółu jako dana, przenikanie części, rozmiar imienia | `public/drabina.mjs`, `public/start/drabina.mjs` | przepis jako dana reguły (§ 4) |
| kolor życia | `public/start/kolor-zycia.mjs` | bez zmian |
| doganianie po numerze aktu | `public/warsztat/doganianie.mjs` | bez zmian |
| pokrętła jako deklaracje, ustawienia jako dane | `public/pokretla.mjs`; w domu `zestaw/1`, `profil/1` | bez zmian |
| mięsistość strojona z presetami, informacje przy przesuwaniu, skład karty, „?” z językiem gestów | Ściana druga (wspólna pamięć: `rundy/2026-11-16-sciana-druga/szablon.html`, opis w `README.md`) | przenieść liczby i zachowania, które pochwalił; naiwne części (stały pył, fala, losowy obrót) zastąpić przyczyną z gestu |
| karteczki | dawna Pracownia (`public/pracownia/karteczki.mjs`, usunięta 26 XII) | warstwa 2 |
| para A/B, rentgen gałęzi, okna światów | `public/warsztat/`, `public/okna-swiatow.mjs`, `public/gospodarz-okna.mjs` | warstwa 6 |
| liczby podłogi (rozmiar karty z miary, progi, gesty) | `twarz/jaskinia/30-wall.js`, `twarz/app.js` | wartości domyślne danych reguły, nie stałe w kodzie |

Czego żaden dawca nie ma i co tu powstaje: trwałe drzewo cięć stanu ciekłego z ręką, ręka w każdym punkcie przejścia, jeden
układ współrzędnych, układ widoku jako jedna rzecz w domu, mięsistość liczona z gestu (`odczucie.mjs`), Pola.

## 3. Jeden układ współrzędnych i jedna kamera

- Świat w jednostkach „piksel przy przybliżeniu 1”. W zapisanym układzie `x`, `y` to **środek** rzeczy, `w`, `h` rozmiar.
- W silniku ręki rzecz to `{id, x, y, w, h}` z lewym górnym rogiem; przeliczenie robi model, w jednym miejscu.
- Kamera ma umowę silnika ręki (`{x, y, k}`). Stan ciekły liczy się w pikselach okna; przejście to `polacz(stały na ekranie,
  ciekły, t)`. Lupa stanu ciekłego działa na wynik i przy `t = 0` jest tożsamością.

## 4. Model (`twarz/przestrzen/model.mjs`, czysty; API i liczby: raport budowniczego w księdze tygodnia, `serce/`)

- **Rozmiar z miary** dla rzeczy, których ręka nie dotknęła: wzór ze starej Ściany, ale jako dane reguły.
- **Rzecz położona ręką jest jego w całości:** zapis miejsca niesie też rozmiar z chwili gestu; odtąd ani miejsce, ani
  rozmiar nie zmieniają się bez jego gestu (test 4). „Wróć pod regułę” i „rozmiar znów z miary” to osobne ruchy w menu.
- **Stan ciekły to trwałe drzewo cięć** zapisane w regule widoku, nie układ liczony od nowa przy rysowaniu. Wagi ustawiają
  wyłącznie udziały cięć, więc zmiana wagi (ręką albo z codziennych danych) przesuwa linie w sposób ciągły i nigdy nie
  tasuje okna. Pomiar: układ liczony z kotwic ruszał sąsiadów o medianę 43–143 px przy zmianie wagi o 10 px; w drzewie
  wszystkie wagi ±20% przesuwają środek kafla najwyżej o 56 px na oknie 1920 px, bez zmiany topologii.
- **Budowa drzewa** to nadmuchanie z miejsca, podział po wadze (mniej skrzyżowań dróg przy przejściu: 2 wobec 7 przy
  podziale po liczbie; squarify 61), osobne drzewo dla okna poziomego i pionowego, zmiana postury z histerezą i z płynięciem.
  Wagi są wspólne dla obu postur (ważność rzeczy jest jedna w widoku). Tryb `miejsca`: drzewo przebudowuje się tylko wtedy,
  gdy zmienił się porządek rzeczy położonych ręką; tryb `reka`: zamrożone od pierwszej poprawki w mozaice. Nowa rzecz
  wchodzi obok najbliższej w rodzinie, także setkami naraz, bez przebudowy mozaiki ułożonej ręką.
- **Ręka w mozaice:** linia między kaflami idzie za ręką jak szczelina między oknami powłoki i rusza tylko swoje poddrzewo
  (56/56 ruchów w ±0,5 px, reszta okna co do bitu); kafel upuszczony na środek innego zamienia się z nim, przy brzegu staje
  po tej stronie. Cel upuszczenia liczy się z układu zamrożonego w chwili chwytu (bez tego podgląd migotał w 247 z 300
  punktów), a podgląd jest bit w bit tym, co powstanie po puszczeniu.
- **Pole należy do miejsca (24 XII, Opus czatu; zmienia rozstrzygnięcie z 10 XII).** Do tego dnia wielkość szła za rzeczą i czekało
  to na ocenę ręki. Obca ręka oceniła 23 XII: „jeden ruch przestawił cały układ”. Zmierzone na 29 projektach: jeden puszczony kafel
  ruszał medianę 16 z 27 pozostałych (na mniejszym oknie wszystkie), najdalej o 147 px w medianie, a w 21% prób nie leżał nawet
  tam, gdzie go puszczono. Teraz zamiana oddaje sobie nawzajem pola, wstawienie dzieli pole celu według ważności obu rzeczy (każda
  strona co najmniej jedną trzecią; przerzut na drugą stronę sąsiada z tej samej pary zostawia oba pola bez zmian), a puste pole bierze ten, kto przy nim stał: ruszają się najwyżej trzy inne kafle z 29, a z 600 pięć, i kafel leży pod
  ręką w 99–100% prób. Waga miejsca (`m` przy węźle drzewa) jest osobna od ważności rzeczy (`wagi`), więc „Mozaika od nowa z moich
  miejsc” wraca do miary. Cena reguły: po wielu przestawieniach wielkość odrywa się od miary (po 40 ruchach 15 z 29 kafli ma pole ponad
  2× inne), dlatego menu ma „Wszystkie wielkości z miary”: pola wracają do 0,75–1,03 miary i zostaje 40 z 42 par sąsiadów, za to 12 z 29 kafli bywa paskiem, tyle co przed 24 XII (skrypt Fable'a). Kilka nowych rzeczy na planszy ułożonej ręką dzieli pole najbliższego sąsiada, a reszta stoi.
- **Co robi poprawka w mozaice, wybiera jego ręka** (materiał o Ścianie zostawia to otwarte). Dana `regula.wiazanie`:
  `osobno` (domyślnie: mozaika ma własną pamięć, miejsca stałe nietknięte) albo `razem` (zamiana i wstawienie przenoszą
  się też na miejsca stałe). Przełącza się małym guzikiem trybu w pasku okna (§ 6).
- **Wszystko, co stroi, jest daną reguły z dzisiejszą wartością jako domyślną** (test 12): `regula.liczby` (wzór rozmiaru,
  nagłówek dzielnicy, najmniejszy pas, granice poprawki wagi, progi drobnych, próg przebudowy, histereza postury, strefy
  upuszczenia, próg ręki), `regula.drabina` (przepis szczebli), `regula.drobne`, `regula.podzial`, `regula.wiazanie`.
- **„Leży tu, bo”:** dla każdej rzeczy zdanie z pochodzenia: ręka (kto, kiedy), reguła (która), agent, propozycja.
- Własności pilnowane testami: okno wypełnione bez nachodzenia; powrót co do piksela; ciągłość względem wag i okna; linia za
  ręką; podgląd równy wynikowi; nic nie zależy od kolejności wejścia; rzecz z ręki nie rusza się od danych; bez danych
  strojenia wynik jest bit w bit domyślny.

## 5. Dane w domu

**Cały układ widoku leży w jednej rzeczy: w samym widoku.** `widok/1` ma dwie nieobowiązkowe cechy:

- `uklad` (`v: 1`): `miejsca`: id rzeczy → `{x, y, w?, h?, z, kto?, kiedy?}` (`z`: `reka` | `regula` | `agent`), `grupy`.
- `regula` (`v: 1`): `{miara, grupuj, z, podzial, wiazanie, drzewa: {poziom, pion}, wagi, drobne, liczby?, drabina?}`.

Dlaczego jedna rzecz, a nie `miejsce/1` na każdą rzecz. Pomiar na prawdziwej klasie domu: jedno położenie jako osobna
rzecz to 28–29 wierszy zapisu, gest z 29 położeń 812; zapis widoku to 18 wierszy niezależnie od rozmiaru (29, 300 i 1000
rzeczy). Ważniejsze od kosztu jest to, co ten kształt daje jemu: wersja widoku to cały układ naraz (powrót do dowolnej
chwili, cofnięcie całego gestu), kopia widoku to zapisany układ. Propozycji agenta jako całego układu format sam nie
załatwia: przeterminowuje się przy pierwszym zapisie ręki (akapit „Po ataku drugiej linii” niżej). **Limit nie jest tu kształtem kodu:** model nie wie, jak układ jest zapisany; zapis jest adapterem
(`stan.mjs`, transport wstrzyknięty) i format ma wersję. Na większym planie zmieniają się tylko liczby strażnika.
`miejsce/1` zostaje w domu dla położeń, które mają mieć własną historię i prawo. Nowsza, nieznana wersja formatu otwiera
się tylko do odczytu, a nieznane klucze przechodzą przez zapis bez strat.

**Pole to widok w widoku** (warstwa 4; miejsce na nie jest od dziś): osobna rzecz `widok/1` we własnym obszarze domu,
położona w układzie rodzica jak każda rzecz, ze swoim układem i regułą w środku. Prawo obszaru mówi, kto układa i ile wolno
agentom (`proponowac` albo `prowadzic`, lista gospodarzy), a jawność obszaru, kto widzi. Czyli każde Pole ma własne prawo,
własną historię i własne ustawienie, bez zmiany formatu. Ruch rzeczy przez granicę Pola to dwa zapisy z jednym gestem.
To jest hipoteza do sprawdzenia przed warstwą 4, nie fakt: dom nie ma dziś strażnicy cykli dla widoku w widoku,
a ustawienia obszaru „kto układa” nic jeszcze nie czyta. Dawcy rysowania propozycji i edycji praw obszaru leżą
w `public/srodowisko.js` i `public/warsztat/warsztat.mjs`.

**Układy** (warstwa 3; stoi od 24 XII, `uklady.mjs`, sprawdzian `worker/przestrzen-uklady.test.mjs`, ręka
`proby/reka/start-uklady.cjs`). Układ to migawka `{miejsca, grupy, regula, t}`. Ten, na który patrzy, leży dalej w widoku
„Start”, a `regula.uklad = {id, nazwa}` mówi, który to z listy. Pozostałe to osobne rzeczy `widok/1` w obszarze głównym:
`uklad.z` (id Startu), `uklad.klucz` (nadaje go twarz, zanim dom odpowie), `uklad.punkt` (stan, do którego wraca „Wróć do
zapamiętanego”) i `uklad.wzor` (z którego wzoru wyszedł). Gość ma swoje w przeglądarce.
- Przejście z A do B zapisuje A tak, jak je zostawił, więc próba niczego nie niszczy, a jest jednym krokiem Ctrl+Z.
- Wzory to czyste funkcje z rzeczy i kształtu okna, nie zapisane układy: nowy projekt w nich jest od razu, a poprawa wzoru nie
  rusza jego kopii. Nietknięta kopia wzoru ustępuje następnej, żeby same przymiarki nie zostawiały stosu.
- Ręka na obrazku pokazuje układ na jego projektach: `podglad` w `dom.mjs` podmienia to, z czego liczy się ekran, a zapis i
  cofanie o tym nie wiedzą. Podgląd kończy się, zanim ręka czegokolwiek dotknie. Przestrzeń cofa się wtedy cała pod pas.
- Do układu, nie do okna, należą też: ramki rodzin, kafle pełną barwą, przyciąganie i to, czy sąsiad ustępuje.
- Nie ma jeszcze: wiadomości „wzór się zmienił, weź albo zostaw”, suwaka czasu.

**Start jak pulpit** (24 XII, 18:15, jego słowa: „potrzebujemy własnego systemu operacyjnego niemal. pulpitu jak windowsie i w
linuxach, w tą stronę będziemy się rozwijać”; `polozone.mjs`, twarz `54b-na-starcie.js`, sprawdzian
`worker/przestrzen-polozone.test.mjs`, ręka `proby/reka/start-pulpit.cjs`). Na Starcie leżą nie tylko projekty:
- `regula.dodane` = {`d:<klucz>`: wpis}. Wpis to skrót, nie kopia: `okno`, `rzecz` (id z domu i rodzaj), `gra`, `link`, `notatka`.
  Położenie i wielkość niosą zwykłe `miejsca`, więc ręka, rodziny, mozaika, cofanie i kopia układu nie wiedzą o niczym nowym.
- `regula.ukryte` = {id projektu: 1}: projekt zdjęty z tego układu. Sam projekt i jego miejsce zostają. Wzór „Pusty pulpit” zdejmuje wszystkie.
- Teczka to wpis `{r: 'teczka', w: [id…]}` (`teczka.mjs`; ręka `proby/reka/teczki.cjs`). Trzyma to, co on do niej włoży: projekt albo położoną
  rzecz, nigdy drugą teczkę; każda rzecz leży w jednej. Miejsce rzeczy na pulpicie zostaje w zapisie, więc wyjęta wraca skąd weszła albo staje pod ręką.
  Rodzina trzyma projekty razem, bo tak mówią dane; teczka, bo tak chciał on. Wzór rozpakowuje teczki, a te, które sam zrobił (`auto`), gasną
  bez pytania; szkic agenta może nieść teczkę z rzeczami w środku.
- Dwuklik otwiera rzecz tak, jak otwiera się wszędzie: okno pływa nad Startem, praca wchodzi żywa. Karteczka pisze się na sobie.
- Karteczkę i obrazek widzi każdy, kto wejdzie do Jaskini (Start gościa to ten sam widok); pole pisania i pytanie o plik mówią to wprost.
- Rodzina idzie za miejscem, a nie odwrotnie: najpierw ruch na planszy, którą widać, potem przynależność (`rodzinyPo`). Taca nie kłamie:
  kto w niej stoi, ten do niej należy, także po zamianie. W „drobnych” i w jednej mozaice tacy nie ma, więc rodzina zostaje.
- Skrót, karteczka i obrazek nie wchodzą do rodziny od samego położenia (`celDla`); daje je tam menu albo upuszczenie na nazwę.
- Kto nie ma rodziny, nie zostaje paskiem (`bezPaskow`): blok samych luźnych kroi się od nowa, a za wąski poszerza się kosztem sąsiada.
  Linia pociągnięta ręką jest jego (`reka: 1` na cięciu) i tego nikt nie poprawia.
- Napis przy ręce (`opisCelu`) mówi, co się stanie, zanim się stanie. „Puść luzem” to wzór „Pulpit” wzięty z tego, co widać, a wzór „Ikony”
  stawia projekty w kolumnach od lewej. Układ zrobiony z mozaiki pamięta, z której (`zrodlo`), więc jeden guzik chodzi w obie strony.
- `regula.tlo` (`tlo.mjs`): barwa, obrazek albo „Za oknem”, który rysuje się z prawdziwej daty: słońce dla 52° N, faza księżyca, pora roku.
  Raz na kwadrans jedna klatka. W mozaice gaśnie, bo w szczelinach byłoby tylko szumem.
- Kto nie ma rodziny, jest w mozaice własną dzielnicą `luzem:<id>` bez nazwy. Do 24 XII „Bez rodziny” była rodziną sklejoną jak inne. Przy
  krawędzi tacy (26 px albo 16% jej boku) kafel staje obok całej rodziny (`D:<strona>`), przy krawędzi okna (6 px) obok wszystkiego (`K:<strona>`).
- Okna otwarte nad Startem stoją na jego dolnym pasku (`startPasRysuj`): klik na wierzch, drugi chowa, trzeci oddaje takie, jakie było; D
  chowa wszystkie i oddaje wszystkie. Schowane śpią tak, jak okno wyniesione za brzeg (`L.closed` z `pas: 1`), więc gra gra dalej.
- Okno niesione do krawędzi staje na połowie, na górze na całym ekranie, w rogu na ćwiartce, i mówi to przed puszczeniem; odciągnięte wraca do
  swojej wielkości. Wyniesione w większej części dalej znika za krawędzią (jego 15 XII: „aż zniknie”). Miejsca: `MIEJSCA` w `10-model.js`.
- **Pulpit od agenta** (jego 15 XII, do Astry: „do tego taki pulpit możesz zostawic i dać mi przejąć pracę”). Agent kładzie w domu `widok/1` z samym
  `uklad.szkic`: wzór, tło i rzeczy w częściach okna. Nie zna okna Jozza ani jego projektów z tamtej chwili, więc położenia liczy twarz (`zeSzkicu`):
  tam, gdzie wskazał, a gdy zajęte, najbliżej. `/jaskinia/#start~<id>` pokazuje go jako podgląd na prawdziwych kaflach; `#start~ikony` tak samo pokazuje wzór.
  Bierze guzik albo pierwszy dotyk, „Nie teraz” oddaje jego układ i okna. Wzięty jest kopią (`uklad.szkicu`), szkic agenta zostaje nietknięty.
- **Pulpit na telefonie** (`telefon.mjs`): ten sam układ jako ekran z ikonami. Trzy kolumny, karteczka i obrazek na całą szerokość, na górze to, co położył,
  niżej rodzina po rodzinie. Zapisuje się sama kolejność (`regula.telefon` = [id]), nie piksele, więc nic na nic nie zachodzi i pasuje każda szerokość, a miejsca
  z komputera (`uklad.miejsca`) telefon czyta, ale ich nie rusza. Palec przewija; przytrzymany 0,36 s niesie, 0,56 s otwiera menu; stuknięcie otwiera to, co położone.
  Pulpit zrobiony na telefonie dostaje miejsca policzone dla okna komputera. Mozaika na telefonie ma jak dotąd własne drzewo (`drzewa.pion`).
- Nie ma jeszcze: rzeczy dołożonej przez agenta do układu, który już stoi, i teczki (kilka rzeczy w jednej).

- `t`, kamera, lupa i zaznaczenie to stan oka: zostają w przeglądarce i wracają po odświeżeniu na tym urządzeniu.
- Gość czyta tę samą rzecz i widzi układ właściciela; jego ruchy zostają w pamięci karty i pasek mówi to wprost.
- Agent czyta układ jako dane z tego samego adresu co wszystko w domu; opis słowami („co gdzie leży i dlaczego”) dochodzi
  w warstwie 4 razem z Polami.

**Po ataku drugiej linii (10 XII).** (W1) Propozycja agenta jako cały układ przeterminowuje się przy pierwszym zapisie ręki
właściciela (przyjęcie odpowiada 409), więc przed warstwą 4 propozycja układu staje się łatą: tylko zmienione wpisy i wersja
podstawy, nakładana tym samym scalaniem co spór dwóch urządzeń. (W2) Pole jako widok w widoku mieści się w formacie, ale
przynależność rzeczy do Pola wymaga nowej nieobowiązkowej cechy reguły (robocza nazwa `regula.zbior`), strażników cykli w domu
i ruchu „wiele położeń naraz”. (W3) Koszt układu to bajty historii (każdy zapis to pełna wersja), więc wydalanie historii musi
zostawiać widokom co najmniej `STOS_WERSJI` (50) ostatnich wersji i każdą wersję wskazaną przez punkt.

## 6. Ręka

Zasady twarde (jego słowa, nie do negocjacji przez budujących):

- **Zero widocznych uchwytów i obwódek.** Możliwość ruchu pokazuje kursor. Rozmiar z każdego boku i rogu.
- **Lewy** zaznacza i niesie, **środkowy** przesuwa widok, **kółko** przybliża do kursora, **prawy** otwiera menu, **dwuklik**
  otwiera rzecz na 90% okna. Klik w „Zagraj” gra, nigdy nie zaznacza ani nie niesie karty.
- **Drugie naciśnięcie wyłącza to, co włączyło pierwsze** (guzik i klawisz).
- **Nic nie rusza się samo.** Sąsiad ustępuje odrobinę od strony styku i wraca; po dowolnej liczbie ruchów wszystko dalej
  reaguje tak samo.
- **Rodzina w stanie stałym** (24 XII, z jego nagrania): kafel odniesiony od swoich dalej niż 48 px wychodzi z rodziny, a położony między cudzymi do nich
  wchodzi; ramki pokazują to jeszcze w locie, a całość jest jednym Ctrl+Z (`rodzinaWRece`). Kto nie ma rodziny, leży bez ramki. Kafel, który zmienił
  rodzinę, zostawia na półce swoje puste miejsce, więc reszta stoi.
- **Kamera stanu stałego:** jeśli przed zmianą kształtu okna widać było wszystko, widać dalej; przybliżony kawałek zostaje, jaki był.
- **Żaden parametr nie zabiera ręki.** Przy `t` poniżej progu (dana, domyślnie 0,5) ręka kładzie rzeczy na miejsca: rzecz
  niesiona idzie za kursorem, po puszczeniu jej miejsce stałe to punkt puszczenia, a widok dociąga ją w stronę mozaiki
  w stopniu przejścia (wygładzone `t`: przy 0,3 to ok. 22% drogi); cień lądowania pokazuje to miejsce, zanim puści. Od progu w górę ręka układa mozaikę (zamiana,
  wstawienie); linie cięć łapie się, gdy kafle się stykają.

W oknie:

- **Pasek okna, mały i ściśnięty** (duże narzędzia mają małe UI): przełącznik stały | ciekły, suwak `t`, „Rozmiar według”,
  szukanie (niepasujące gasną w miejscu, nic się nie przestawia), stan zapisu jednym zdaniem. Tryby jako małe guziki:
  co rusza ręka (mozaika osobno albo razem z miejscami) i jak reaguje otoczenie (sąsiad ustępuje albo stoi).
- **Menu pod prawym** na rzeczy (Karta, Zagraj, „Leży tu, bo”, Wróć pod regułę, Rozmiar z miary, GitHub), na grupie i na
  pustym miejscu (Pokaż wszystko, Nadmuchaj od nowa, Ułóż od nowa według reguły, czyli reset układu z cofnięciem).
  Menu ma miejsce na pozycje innych nurtów („Zapytaj agentów o to” dojdzie z rozmową).
  **Słowo prosto z serca (11 XII, próba):** „Zostaw słowo przy tym” (rzecz), „…przy zaznaczonych (N)” (rzecz w zaznaczeniu i puste
  miejsce, gdy coś jest zaznaczone) i „…przy rodzinie (N)” otwierają to samo okno pisania co Ctrl+. (`55-feedback.js`, z napisem
  „przy: …”); Ctrl+. z kursorem albo fokusem w oknie Przestrzeni i z zaznaczeniem robi to samo. Zdolności powłoki: `slowo(ids, rodzaj)`
  i `slowoMozna(ids)` (zdanie, gdy się nie da: właściciel, a rzecz bez identyfikatora w domu; pozycja jest wtedy szara). Słowo to
  `slowo/1`: `dotyczy` = rzeczy w domu, `oko` = to, co składa Ctrl+., plus `widok` i `stan.przestrzen {t, kamera, lupa, zaznaczone}`
  (czysto: `slowo.mjs`, test `worker/przestrzen-slowo.test.mjs`). Gość i strona bez domu: uwaga zostaje w przeglądarce, jak pod Ctrl+.
  Zaznacza się Shiftem (Ctrl+klik wchodzi w głąb grupy), nie Ctrl.
- **„Zagraj” ma trzy zachowania** jak w powłoce: w oknie, z Shift obok, z Ctrl w karcie. Martwy link widać na karcie od razu.
- **Drobne:** kliknięcie w dzielnicę drobnych przybliża ją (lupa), drugie kliknięcie wraca.
- **Trzy sygnały na najmniejszym szczeblu:** „czeka na Ciebie”, „nowe od ostatniej wizyty”, „da się zagrać”.
- Cofanie spięte z powłoką (Ctrl+Z i ponów), także po przeładowaniu (wersje widoku). Po przeładowaniu jednostką cofania jest **zapis do domu, nie ruch ręki** (ruchy w jednej ciszy i odstępie idą jednym zapisem, a zapis na każdy ruch zjadłby wspólny dobowy budżet zapisów konta); dlatego jedno Ctrl+Z może wrócić kilka ruchów naraz, a zdanie po cofnięciu mówi, ile (pole `ruchow` we wpisie stosu).
- Gdy zmiana z drugiego urządzenia wygrała z jego ruchem, pasek mówi, co ustąpiło, i daje „przywróć moje”.
- Telefon: ta sama gramatyka (przytrzymanie niesie, dwa palce przybliżają), stan ciekły w kolumnie.

## 7. Oko i odczucie

Jego zdanie z 10 XII: design trzeba mocno zmienić. Wersja 2 tej umowy kazała odtworzyć dzisiejszy wygląd; to był błąd.
Kierunek z jego słów (księga prób, sekcje 4–6):

- **Mięsistość przy każdej interakcji, z przyczyną w geście i z wariacją z prawdziwego ruchu** (`twarz/przestrzen/odczucie.mjs`,
  czysty moduł: z kinematyki gestu do parametrów efektu; zerowy gest daje zerowy efekt; ten sam gest daje ten sam efekt).
  Efekty: przysiad wciśniętej, uniesienie i lekki wzrost niesionej, przechył z miejsca chwytu i prędkości, ugięcie sąsiada
  od strony i siły styku, osiadanie po puszczeniu z prędkości puszczenia, błysk wspólnej krawędzi przy przyleganiu, płynięcie
  kafli falą od miejsca gestu. Pył przy styku tylko jako warstwa z liczbą i kierunkiem z uderzenia. Każdy efekt ma
  wyłącznik; jeden suwak „Mięsistość” skaluje wszystkie; presety Spokój, Rzemiosło, Soczyście; wszystko jako pokrętła
  (dane), z „Kopiuj dla agentów”.
- **Informacje zamiast efektu,** domyślnie wyłączone: współrzędne i odległości przy przesuwaniu, wymiary przy rozmiarze.
- **Jedna rzecz mówi naraz.** Barwa niesie prawdę (zieleń życie, czerwień ostrzega); pełna barwa tylko tam, gdzie coś
  się dzieje, reszta spokojna; pusta przestrzeń jest częścią kompozycji. Mierzymy różnicę barwy między najżywszą
  a najstarszą rzeczą wobec starej twarzy (stara: 176).
- **Szczerość, detal, złożoność:** żadnej animacji bez przyczyny, żadnego udawanego życia; rzecz budowana nosi w interfejsie
  znak „w budowie”, a nie udaje gotowej.
- **Standardy jakości jako lista ze sprawdzianem:** stany (spoczynek, najechanie, wciśnięcie, zaznaczenie, niesienie,
  wyłączone), fokus z klawiatury, skróty, kursor dla każdej możliwości, brak skoków układu, klatka przy 300 rzeczach.
- **Samowytłumaczalność:** „?” w pasku włącza tryb, w którym każdy element mówi, czym jest i jakim gestem się go rusza;
  język gestów Przestrzeni dopisany do okna „Jak to działa”.
- **Wejście „Start”:** układ z Przestrzenią w miejscu Mapy i z oczami Przeglądu obok (Puls, Kataster), na cały ekran.
  Dochodzi jako nowa zakładka, jego zakładki zostają nietknięte. Gdy warstwa 1a przejdzie ręce, Jaskinia otwiera się
  na „Start”, a jeden guzik w pasku przywraca dawne wejście.

## 8. Warstwy, po kolei (każda dochodzi do jego ręki osobno)

| Warstwa | Co dostaje do ręki | Wiersze listy 100% i testy, które musi spełnić |
| --- | --- | --- |
| 1a. Powierzchnia | § 1, § 4, § 6 w całości; układ „Start” z oczami Przeglądu; mięsistość podstawowa z suwakiem i wyłącznikami; zapis w domu; gość; telefon | S1, S2, S4, S12, R1–R7, R9, R10, R13–R15, R17, R18, O1, O3, O4, G1, G7, Z1, Z2, Z7; testy 1–6, 8, 11–14, 16, 18 |
| 1b. Oko | okno strojenia z presetami, informacje przy przesuwaniu, lista standardów ze scenami (fokus z klawiatury, skróty, kursor dla każdej możliwości), „?”, kompozycja i barwa | O1, O2, O5–O7, T1, T4–T6, S10, Z4, Z5 |
| 2. Grupy i karteczki (karteczki, okna i skróty stoją od 24 XII) | grupa jako rzecz (nazwa, ton, rozmiar, wyjęcie i powrót, menu), karteczki, przeciąganie między oknami | R2, R8, R16, R19 |
| 3. Układy (stoi od 24 XII) | kopia pod nazwą, punkt powrotu, wzory z podglądem na żywo, pulpit z prowadnicami; brakuje: wiadomości o poprawie wzoru, suwaka czasu, wyboru, ile wersji zostaje | R11, S4, T6 |
| 4. Pola | widok w widoku z prawem, propozycja agenta jako warstwa, obecność z wyłącznikiem, opis słowami dla agenta | A3, S8; testy 7, 9, 15, 17 |
| 5. Skład i szczebel | każda część rzeczy: zawsze, gdy się zmieści, nigdy; przypięcie szczebla; drabina edytowana na rzeczy, nie formularzem | O9, R14 |
| 6. Głębia | wnętrze projektu: wersje do zagrania z obrazem, rodowód, dwie obok z jednym wejściem | S3, S5, G2–G5 |

Kolejność w tabeli jest kolejnością budowy: następna warstwa rusza, gdy poprzednia przejdzie ręce. Budują pomocnicy Fable;
warstwę 1b weźmie linia, która robiła starą twarz, jeśli wróci. Dawcy dla warstw 2–6 są spisani w księdze tygodnia
(`pokrycie.md`, `wykopaliska/kod-i-galezie.md`). Warstwy 2–6 nie mają jeszcze zlecenia: to kolejka, nie obietnica na tydzień.

Słowo przy rzeczy (S6, K2, test 10) buduje nurt rozmowy; menu rzeczy ma na nie miejsce od warstwy 1a. Resztę twarzy
(góra ekranu, zakładki, menu, motywy, ręka w pozostałych oknach) prowadzi osobny nurt powłoki; Przestrzeń jest pierwszym
oknem w nowym języku, nie całą rewolucją designu.

## 9. Sprawdzanie

- Testy czystych modułów w `worker/przestrzen-*.test.mjs` (własności z § 4, § 5, § 7).
- Ręka w prawdziwej przeglądarce z prawdziwą myszą (środkowy przycisk, kółko) na lokalnym domu, potem pod adresem: sceny
  z testów „Przegrywa, jeśli…”, z podłogi ręki i oka, scena „po dwudziestu ruchach wszystko dalej reaguje”, scena telefonu.
- Przed linkiem dla właściciela, w tej kolejności: przejście sumienia po wierszach warstwy (pomocnik na tańszym modelu,
  wynik w księdze pokrycia), ręka innej linii, potem jego ręka. Zielony test nie zastępuje ręki.
- Format danych (§ 5) dostaje atak drugiej linii przed scaleniem.
- Scena emergencji przed każdym linkiem: zrobić w Jaskini coś, czego nikt nie zaplanował, z samych istniejących części
  (rzecz z Przestrzeni na okno gry, dwa okna Przestrzeni obok siebie, Przestrzeń obok statystyk), i zapisać, gdzie się nie dało.
- Krytyka innej rodziny modeli wchodzi, gdy ta linia wróci, także po linku: jako poprawki kolejnej warstwy.

## 10. Wolne pole i granice

Śmiałe próby w ręce, oku i mięsistości są mile widziane: jego słowa to „nie bój się odważnie eksperymentować”. Warunki:
próba ma przyczynę w tym, co robi ręka, daje się wyłączyć, domyślnie nie zasłania, stoi obok umowy (nie zamiast) i jest
opisana w raporcie. Nie wolno natomiast: widocznych uchwytów i obwódek, pasków przewijania kradnących miejsce, blokad okna
przy krawędzi, efektu dla efektu (fala, neon, stały pył, losowy obrót), grafik i ikonek jako odpowiedzi na brak funkcji,
udawanych funkcji, haseł na wejściu, odsyłania do starej Jaskini.

## 11. Co ocenia jego ręka

Nie pytamy go o technikę. Te rzeczy mają rozsądne ustawienie domyślne i wyłącznik, a rozstrzyga je to, co powie po
użyciu: tryb wiązania mozaiki z miejscami, zamiana z wagami przy rzeczach, próg ręki na suwaku, barwa w mozaice.
Stare okna `mapa` i `sciana` oraz martwe strony usuwamy sami, gdy Przestrzeń przejdzie jego rękę (zgodę na sprzątanie
reszty twarzy dał 8 XII); dawcy w `public/` zostają.
