# Frame Maker Studio — mapa intencji i kampanii R&D

**Stan rozpoznania: 15 grudnia 2026.**  
**Status:** plan badawczy oparty na odzyskanych źródłach właścicielskich i repozytoriach. Nie jest zatwierdzonym GDD, finalnym modelem danych ani zgodą na merge/deploy. Nowsze decyzje Właściciela oraz aktualne wyniki Opusa, Astry i Muse mają pierwszeństwo.

## 0. Rozstrzygnięcie nadrzędne

Nie budujemy GIF Makera, który rozrasta się do Blendera. Nie budujemy też jednego monolitycznego edytora, który zmusza każdą domenę do tych samych warstw, klatek, rigów i osi czasu.

**Celem jest jedno ciągłe środowisko twórcze — Studio — osadzone w Domu Jaskini, ale składające się z wielu wyspecjalizowanych pracowni i reprezentacji.** Wspólna ma być ciągłość pracy: projekty i dokumenty, przestrzeń stanowiska, nawigacja między widokami, odzyskiwanie, historia, pochodzenie, komunikacja i możliwość zmiany instrumentu. Właściwy model danych i język authoringu pozostają domenowe.

Studio ma zwiększać sprawczość autora: umożliwiać bezpośrednie kształtowanie źródła, relacji i zachowania, oglądanie skutków w rzeczywistym kontekście, cofanie decyzji oraz zmianę sposobu pracy bez utraty dzieła. Agent może tworzyć nowe instrumenty, ale nie może przejąć autorstwa ani wymuszać technicznego języka na człowieku.

**Najważniejszy test postępu:** czy Właściciel może wykonać nową, sensowną czynność twórczą, której wcześniej nie mógł wykonać bez walki z narzędziem — i czy może bezpiecznie wrócić do tej pracy później?

## 1. Intencja i obserwacje właścicielskie

- Ręczne oglądanie i scrubowanie klatek jest częścią myślenia i decyzji artystycznych. Automatyczny playback jest pomocą, nie zamiennikiem własnego rytmu.
- Przestrzeń stanowiska jest częścią authoringu. W pierwszym Asset Lab pierwszym naturalnym odruchem było zmienianie granic paneli, zanim rozpoczęła się właściwa edycja.
- Ręczna grafika i zachowanie proceduralne mają współistnieć. Autor musi móc zmienić materiał źródłowy, zakotwiczenie, relacje i zachowanie, obserwując wynik w świecie.
- Użytkownik nie chce kontynuować pracy w Asset Lab 02. To zamknięty eksperyment-dawca i materiał do regresji, nie baza następnego produktu.
- Wcześniejszy Owner FAIL dla Jaskini Materiały/Ruch v6.4 pozostaje FAIL mimo późniejszych technicznych poprawek. Nie znamy w pełni przyczyny gestu, więc nie będziemy jej zgadywać ani unieważniać przez CI.
- Nie wolno interpretować powolnego kursora, pauz ani przeglądania jako braku produktywności. Nie wolno też zgadywać intencji psychologicznych z telemetrii.
- Jaskinia ma być jednym Domem, ale jej jedność jest doświadczeniem i ciągłością pracy, nie wymogiem jednej implementacji, jednego runtime ani jednego schematu danych.
- „Kontynuuj” daje mandat do następnych odwracalnych i bezpiecznych kroków. Nie daje zgody na merge, deploy, migrację prywatnych danych ani nieodwracalne decyzje.

### Asset Lab 01/02 — czego się nauczyliśmy i dlaczego nie wracamy do jego rozwoju

Asset Lab 02 udowodnił w wąskim zakresie: import starszego materiału, niezależne czasy warstw, ręczną edycję pikseli, powiększenie płótna z kotwicą, wydzielenie fragmentu do warstwy, undo/redo, podgląd i zapis/odczyt JSON. Właściciel użył go do pracy nad własnym statkiem.

Postmortem ujawnił jednak istotniejsze braki niż brak kolejnych narzędzi: niezależna animacja nie oznacza niezależnej manipulacji; wydzielony fragment nie ma naturalnej pętli przesuwania/kopiowania/transformacji; warstwy są pełnowymiarowymi planszami; układ paneli jest lokalną imitacją Jaskini; localStorage nie jest profesjonalnym zapisem projektu; PNG sheet jest spłaszczonym wynikiem, a nie źródłem. Pierwszy ZIP również zawiódł mimo wcześniejszych PASS.

**Decyzja robocza:** zamknięte jest rozwijanie Asset Lab 02 i Żywego Ognia jako osobnych produktów. Zachowujemy kod, wyniki, regresje, źródła i negatywne świadectwa. Nie prosimy Właściciela o kolejne kosmetyczne beta-testy tej samej wersji.

Źródła:
- [Asset Lab 02 — README i granice](https://github.com/Jozzpoly/Jozz-Commons/blob/main/eksperymenty/2026-11-09-asset-lab-02/README.md)
- [Postmortem i plan kampanii C](https://github.com/Jozzpoly/Jozz-Commons/blob/main/eksperymenty/2026-11-10-asset-lab-02-postmortem-i-plan-kampanii.md)
- [Audyt sesji Właściciela](https://github.com/Jozzpoly/Jozz-Commons/blob/main/eksperymenty/2026-11-10-asset-lab-02-owner-session-video-audit.md)

## 2. Dawcy: co istnieje, co udowodniono, czego nie wolno scalać

| Linia | Co wnosi | Granica dowodu |
|---|---|---|
| **F1 / GIF Maker** | Import gotowych klatek, analiza numeracji, poprawianie kolejności, tempo, reverse/ping-pong, eksport GIF. W gałęzi istnieje JSON-safe manifest sekwencji v1. | Obróbka gotowych obrazów, nie authoring przyczyn ruchu ani edycja modelu 3D. Syntetyczny browser selftest nie jest testem Właściciela. |
| **Sekwencja / Czas / Materiał / Przepis (Muse)** | Wyodrębnione, czytelne zdolności: inspekcja wejścia, analiza kolejności, mapowanie czasu, recipe/provenance. | Samodzielne UI i metadata nie dowodzą transferu danych między wyspami. Łańcuch pozostaje hipotezą. Materiał nie miał jeszcze realnego import PASS. |
| **Studio R2** | Ręczne źródłowe klatki pixel-art oraz oddzielny żywy świat/instancje cząstek, dwa zegary, zmiana źródła bez resetu czasu świata. Natywny shell Jaskini w testach. | Syntetyczny płomień. CI PASS nie jest Owner UX PASS. Układ pływających okien nie dowodzi wygodnego stanowiska autorskiego. Branch jest eksperymentalny i rozbieżny z main; nie scalać w ciemno. |
| **Jaskinia Materiały/Ruch v6.4** | Wcześniejsza próba autorskiego wskazywania części i ruchu w modelach 3D. | **Owner FAIL.** Nie używać jej jako UX baseline ani nie opowiadać, że problem rozwiązały poprawki v6.4.1. Potrzeba nowej próby na rzeczywistym, nieprzygotowanym układzie relacji. |
| **JURE** | Owner-tested fundament wizualnego rigowania: SOURCE, authored RIG, RigElement/RigFrame, Move/Rotate, world/local, preview/commit/cancel, undo/redo, deterministyczny dokument i pochodzenie źródła. | RigFrame to lokalna rama przestrzenna, nie klatka animacji. BIND-00 sfalsyfikował model pojedynczego wiązania jako finalny; wiele reprezentacji wymaga osobnego projektu. JURE pozostaje osobną linią. |
| **public/warsztat/** | Powierzchnia katalogu/pracowni i odkrywania. | Nie jest gotowym wspólnym edytorem ani dowodem ciągłości sesji. |
| **Feniks-Studio** | Materiały koncepcyjne o komponowalnym Studio i autorstwie. | Linia została wstrzymana przez Właściciela. Nie reaktywować dawnego projektu ani jego roadmapy przez podobieństwo nazwy. |
| **TAKT** | Właściciel wskazał tę nazwę jako osobną linię do kontynuacji. | Nie odzyskano jeszcze jednoznacznego, kanonicznego repozytorium/pliku/gałęzi ani pełnej intencji. Nie utożsamiać TAKT z wyspą Czas, timerem, tickiem ani globalnym timeline. |

### Ważne rozdzielenia pojęć

- **Animation/Image Frame** — obraz/stan w sekwencji, ma porządek i czas ekspozycji.
- **RigFrame** — lokalna sztywna rama geometryczna/pivot w rig.
- **Source Asset/Revision** — dokładna wersja źródłowego obrazu/modelu/pliku.
- **Authored Rig / Relations** — intencjonalnie zdefiniowana struktura części i relacji.
- **Authored Motion/Animation** — przebieg zmian w czasie, oddzielony od neutralnego rig.
- **Evaluated Instance / World Simulation** — wynik zastosowania zachowania w konkretnym świecie.
- **Rendered Frame / Export Artifact** — pochodny obraz/wideo, nie źródłowa prawda.
- **Recipe / Provenance** — zapis operacji, źródeł, wersji narzędzi i ustawień; same nazwy plików nie gwarantują odtwarzalności.
- **Workspace Session** — otwarte widoki, układ, aktywny kontekst i narzędzia; nie jest tym samym co dokument ani symulacja.

Tak samo różne są zegary: edycji/wyboru klatki, globalnego playheadu, lokalnych sekwencji/warstw, playbacku, symulacji świata i renderowania. Mogą być jawnie synchronizowane, ale nie są jednym domyślnym zegarem.

## 3. Zasada architektury

**Jeden Dom, wiele pracowni; wspólna ciągłość, domenowe prawdy.**

Wspólny Dom powinien stopniowo zapewnić:
- przestrzeń i układy pracy, panele/okna, focus, presety i przywracanie stanowiska;
- nawigację między projektem, dokumentem, źródłem, widokiem i żywym konsumentem;
- stabilne identyfikatory/revizje, undo/redo transakcji, odzyskiwanie i jawne konflikty;
- bezpieczny host/adapter, uruchomienie, podgląd, import/export i kontrolowany transfer danych;
- odkrywanie narzędzi, provenance, diagnostics i informację zwrotną.

Nie budować od razu:
- uniwersalnego formatu świata/assetów;
- jednego obowiązkowego modelu warstw, obiektów, klatek, rigów i topologii;
- generycznego node graphu, plug-in kernela, RPC lub własnego menedżera okien bez dwóch–trzech rzeczywistych przypadków, które go wymuszą;
- systemu telemetrii próbującego odczytywać myśli z ruchu kursora.

Studio ma używać natywnej przestrzeni Jaskini, a nie pisać jej konkurencyjny substytut. Laboratoria mogą mieć izolowany tryb developerski, lecz nie mają zamieniać go w drugi produkt ani duplikować hosta. Każdy adapter do Jaskini ma być cienki, jawny i zgodny z aktualnym kierunkiem Opusa/Astry; nie zakładać, że stary shell API v1 jest docelowym kontraktem.

## 4. Kampanie R&D — kolejność i bramki

Kampanie są zależne, ale nie muszą przebiegać linearnie. W każdym etapie wybieramy jeden rozstrzygający eksperyment. Nie realizujemy całej listy jako backlogu funkcji.

### FM0 — odzyskanie intencji, TAKT i aktualnego Domu

**Cel:** odzyskać prawdziwe znaczenie linii TAKT oraz sprawdzić aktualne fundamenty Jaskini budowane przez Opusa/Astrę i równoległe organy Muse.

1. Przeszukać archiwa/Commons/rozmowy po oryginalnym kontekście nazwy TAKT; znaleźć pierwszą definicję, problem, eksperyment lub artefakt, nie tylko późniejsze wzmianki.
2. Ustalić, czy TAKT oznacza osobny instrument, model czasu, metodę authoringu, rytm symulacji czy coś innego. Do czasu znalezienia źródła pozostaje nierozstrzygnięty.
3. Porównać istniejące kontrakty hosta Jaskini z R1/R2 i obecnym kierunkiem Opusa/Astry. Nie tworzyć drugiego kontraktu.
4. Odświeżyć status donorów i dokładne SHAs; starszy green nie oznacza aktualnej kompatybilności.

**Bramka:** jasna mapa intencji, właścicieli, aktualnych kontraktów i zakresów repo.  
**FAIL:** projektowanie TAKT z samej nazwy albo reaktywacja Feniks-Studio przez domysł.

### FM1 — stanowisko autorskie jako część narzędzia

**Cel:** wykazać, że Studio jest rzeczywiście jednym ciągłym stanowiskiem, a nie zbiorem stron lub okien ułożonych przypadkowo.

Próby:
- dwa widoki tego samego dokumentu/revision (np. źródło + żywy wynik);
- przestawienie i resize paneli, focus/fullscreen, zapis układu, close/reopen;
- niezależność cyklu życia: zamknięcie widoku nie usuwa dokumentu ani symulacji;
- własne tempo pracy: scrub i wybór klatki nie są resetowane przez playback drugiego widoku;
- globalne i lokalne skróty nie kradną gestów (w tym Opera/Alt).

**Bramka:** używany jest prawdziwy host Jaskini; jeden document context ma kilka widoków; nie powstaje drugi window manager; powrót do stanowiska nie wymaga odtwarzania go przez agenta.  
R1/R2 dowodzą części technicznych szwów w starym shellu, ale nie dowodzą jeszcze Owner UX dla docelowej przestrzeni ani aktualnej kompatybilności z nowym Domem.

**Doprecyzowanie po audycie kodu, 15 XII 2026:** `/pracownia/` z PR #214 ma własny `uklad.mjs`, drzewo podziałów i cykl życia okien. FM1a zapisuje tę kompozycję do prywatnego `widok/1`, ale nie używa natywnego menedżera okien twarzy `/jaskinia/`; pozostaje eksperymentem nad trwałością osobnej strony, nie zaliczeniem bramki FM1. W istniejącym shellu natywny typ `przestrzen` jest już rejestrowany w `twarz/jaskinia/54-przestrzen.js` i korzysta z `50-shell.js`, lecz jego `widok/1` zapisuje układ rzeczy wewnątrz jednego okna, nie zewnętrzny układ okien powłoki. Przestrzeń również pozostaje próbą i nie jest jeszcze edytorem FMS. Pełny audyt: Wpis 017 w `docs/uczenie-z-pracy-z-organami.md` na tej gałęzi, commit `7c0af0996e33e1aaa37de7ca89b6cefc5a2e518c`.

**Wybrany pierwszy pionowy eksperyment FMS:** w istniejącym shellu Jaskini otworzyć jeden dokument Sekwencji w dwóch natywnych oknach: autorowanie źródła/kolejności oraz niezależny podgląd. Ręczna zmiana kolejności jest zmianą dokumentu i jedną transakcją; scrub i odtwarzanie należą do widoku/preview i nie tworzą rewizji dokumentu. Oba okna wskazują ten sam `documentId`, ale mają własny cykl życia. Import nie usuwa wejść, także nierozpoznanych; analiza numeracji jest propozycją, nie prawdą dokumentu. Manifest zapisuje ścieżki, hash i metadane źródeł, nie same bajty. Pierwsza próba nie wysyła lokalnych renderów do serwera: po ponownym otwarciu brakujące pliki muszą być jawnie ponownie wskazane i zweryfikowane odciskiem. Dopiero rzeczywiste użycie rozstrzygnie, czy i gdzie potrzebny jest trwalszy magazyn bajtów.


### FM2 — nowa bezpośrednia sprawczość: edycja przyczyny zachowania (R3)

**Pierwszy pionowy eksperyment o dużej wartości.**

Scena robocza: ręcznie autorska grafika (np. statek/płomień), poruszający się obiekt i żywe instancje efektu. Twórca widzi, że ślad ognia/dymu jest źle zakotwiczony lub ma niewłaściwy kierunek. Zamiast wpisywać offset.x, wskazuje emiter/relację w widoku świata, przeciąga punkt zaczepienia albo kierunek, od razu widzi zmianę i cofa całą czynność jednym gestem.

Dwa jawne warianty semantyki:
- **LIVE BINDING** — istniejące instancje korzystają z aktualnego źródła/reguły;
- **SNAPSHOT AT EMISSION** — istniejące instancje zachowują stan z chwili emisji, a nowe używają zmian.

Nie ma jednej globalnej odpowiedzi. Porównanie ma ujawnić, co jest czytelne i właściwe dla konkretnego efektu. Możliwe są też semantyki FUTURE ONLY i jawny REBUILD, jeśli realny przypadek ich wymaga.

**Bramka:** autor zmienia przyczynę/relację bez technicznego panelu jako jedynej drogi; istniejący świat nie resetuje się ukradkiem; operację można cofnąć; źródło pozostaje edytowalne.  
**Kontrpróba:** jeśli bezpośredni gest jest mniej czytelny niż jawny inspektor, zachować oba i nie fetyszyzować gesture-only.

**Stan po pierwszej natywnej próbie (14 XII 2026):** eksperyment R3 przeszedł CI na gałęzi experiment/studio-r3-emitter-authoring-2026-12-14, SHA 767c6e61c64841be535e0448ebd24fe7751ebb3d, run [49377619455](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49377619455). Test uruchamia skompilowaną starą Jaskinię i dwa natywne okna; potwierdza bezpośrednią edycję kotwicy i kierunku emitera, pojedyncze undo/redo, zmianę źródła oraz semantykę LIVE/SNAPSHOT. Regresje R2 i starego układu powłoki również przeszły. To **P2 / techniczny native CI na syntetycznej scenie**, nie Owner UX, nie nowy host Jaskini i nie rzeczywisty model 3D.

Istotne ograniczenie: test stabilizuje układ odniesienia przez pauzę całego świata na czas gestu, po czym wznawia symulację. Nie dowodzi jeszcze, że autor może wygodnie przeciągać kotwicę względem poruszającego się obiektu, gdy świat nadal żyje. To powinno być kolejną próbą, nie ukrytym założeniem.

Istotne ograniczenie pierwszego PASS pozostaje prawdziwe dla SHA 767c6e6: tam test stabilizował układ odniesienia przez pauzę całego świata. **R3b rozwiązało techniczny problem globalnej pauzy, ale nie rozstrzygnęło ergonomii gestu.** Na gałęzi Jozz-Cave-Workbench, SHA `50a9cde51bc956aa000326c845c2ee23fb84ea80`, podczas gestu zamrażana jest wyłącznie faza ruchu obiektu odniesienia; czas świata, emisja i ruch istniejących cząstek trwają. Po commicie ruch automatyczny wznawia się z zachowaną fazą. CI [49403342946](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49403342946) zakończyło się **SUCCESS**: job `verify` oraz cały workflow przeszły. **Poziom dowodu nadal P2 — syntetyczny test modelu i natywny shell starej Jaskini.** Nie jest to Owner UX PASS, test nowego hosta ani próba 3D.

Następna próba nie powinna polegać na dalszym polerowaniu samego uchwytu. Porównujemy na tej samej scenie dwa języki authoringu: (A) wybór obiektu, edycja origin/transform i jawny inspektor relacji; (B) bezpośrednie uchwyty kotwicy/kierunku. W obu wariantach świat pozostaje żywy, układ odniesienia jest widoczny, jedna intencjonalna zmiana daje jedną transakcję undo, a autor może odróżnić ruch obiektu od zmiany relacji. Wynik ma wskazać, czy gest bezpośredni jest rzeczywiście bardziej czytelny, czy powinien współistnieć z inspektorem.

### FM3 — model animacji i manipulacji: warstwy kontra obiekty/relacje

**Pytanie badawcze:** czy problem rozwiązują niezależne bitmapy/cels, czy potrzebne są ruchome i zakotwiczone obiekty/części z własnymi sekwencjami?

Porównać małe A/B na jednym kontrolowanym materiale:
- A: klasyczne warstwy/cels, własne klatki/czasy;
- B: fragmenty/obiekty z własnym źródłem, sekwencją, offsetem i kotwicą względem obiektu nadrzędnego.

Test rozstrzygający z kampanii Asset Lab: przesunąć silnik o 2 px i wydłużyć dym 2–3× bez ręcznego powtarzania tej samej zmiany w każdej klatce kadłuba. Zachować możliwość swobodnego malowania i porzucenia/zmiany reprezentacji w środku pracy. Nie zamrażać „części” jako obowiązkowej ontologii wszystkiego.

**Bramka:** można zmienić relację lub czas bez destrukcji źródła, a model nie utrudnia bezpośredniej edycji pikseli. Jeśli B zwiększa tarcie, pozostać przy A lub hybrydzie.

### FM4 — źródło 2D i żywy świat jako dwie różne domeny czasu

**Cel:** wykorzystać najlepszy dowód R2, ale nie uznać jego semantyki za uniwersalną.

Próby:
- oddzielna edycja/wybór klatki i niezależny playback;
- globalny playhead kontra lokalne tempo warstw;
- pauza świata przy edycji źródła;
- jawny wybór, czy istniejące instancje śledzą zmianę, zachowują snapshot, czy wymagają rebuild;
- ręczny scrub pozostaje dostępny i nie jest mylony z czasem świata.

**Bramka:** różne zegary są czytelne, jawnie synchronizowane i testowane; zamknięcie widoku nie gasi świata; zapis projektu nie wymusza działania runtime.

### FM5 — kolejna domena jako falsyfikator (3D/JURE/Ruch albo Coopege)

Nie przenosić pixelartowego schematu na 3D. Wybrać jeden rzeczywisty przypadek relacji części:
- zidentyfikować źródło i jego dokładną rewizję;
- zdefiniować authored neutral truth/rig niezależnie od reprezentacji źródłowej;
- utworzyć co najmniej dwa jednoczesne mapowania reprezentacji, jeśli przypadek tego wymaga;
- wprowadzić/zmienić relację prostym gestem i sprawdzić wynik kinematyczny;
- undo/redo, diagnostyka, zapis i reset.

JURE jest dawcą dobrego rozdzielenia SOURCE/AUTHOR/EVALUATED, lecz BIND-00 pokazał, że singleton binding jest niewystarczający. Materiały/Ruch v6.4 ma Owner FAIL; należy porównać nowe gramatyki gestu, nie odświeżać jego suwaków. Coopege jest kolejnym możliwym falsyfikatorem semantyki: definicja przyszłego spawnu, konkretna żywa instancja i rebuild świata to różne operacje.

**Bramka:** wspólne Studio pomaga w innej domenie bez wymuszania wspólnego modelu danych.

### FM6 — dokument, zapis, pochodzenie i powrót do pracy

**Cel:** dzieło pozostaje edytowalne i odzyskiwalne; eksport nie zastępuje źródła.

Manifest/projekt ma z czasem potrafić jawnie opisać:
- źródłowe assety i dokładne rewizje/hash;
- authored dokument/rig/relacje/animacje;
- mapowania do reprezentacji;
- kamerę/transformacje/tempa/klatki;
- parametry ewaluacji i semantykę istniejących instancji;
- wersje narzędzi/algorytmów i wynikowe artefakty;
- pochodzenie zmian, autora/aktora i historię rewizji.

Metadane i bajty źródłowe są odrębne. Ścieżka lokalna ani sourceIndex nie jest trwałą tożsamością pliku. Zapis niedopuszczalnego runtime powinien być możliwy jako dzieło; walidator może odmówić uruchomienia, nie zapisu. Brak źródła ma być jawny, nie „zielony”. Testować dwie karty, retry, conflict, crash/reload i migrację; nie obiecywać trwałości na podstawie localStorage.

**Bramka:** można otworzyć projekt w nowej sesji, odzyskać źródło lub jednoznacznie wskazać brak, wrócić do edycji i odtworzyć wynik w granicach wersji/środowiska.

### FM7 — współpraca człowiek–agent i tworzenie instrumentów

Agent nie jest tylko wykonawcą na żądanie. Powinien móc zauważyć brak narzędzia, zaproponować lub stworzyć ograniczony instrument, przetestować go, opisać wejścia/wyjścia i wersję, opublikować w bezpiecznym obszarze; inny agent/człowiek powinien go odnaleźć, zrozumieć, użyć, zmienić albo odrzucić.

Oddzielne testy:
- niezależny agent niż Muse potrafi utworzyć i opublikować organ bez klucza Właściciela;
- drugi uczestnik odkrywa go bez ręcznie podanego ID/linku;
- provenance i uprawnienia są prawdziwe;
- aktualizacja/rollback nie nadpisuje cudzego źródła;
- użycie zostawia wiedzę o pochodzeniu, ale telemetria pozostaje świadoma i jawna.

Nie budować tego frameworka przed sprawdzeniem dwóch–trzech realnych organów i konsumentów.

## 5. Rola linii TAKT — źródło odzyskane, semantyka zachowana

Korekta na podstawie oryginalnego artefaktu `takt-warsztat-czasu.html`, przekazanego w rozmowie Właściciela 14 XII 2026: **TAKT jest osobistym warsztatem pomiaru i rozliczania czasu pracy**, a nie edytorem timeline, zegarem symulacji ani narzędziem animacji.

Potwierdzone w źródle:
- stoper z pauzą, wznowieniem, zerowaniem i zapisaniem sesji;
- ręczne dodawanie czasu w minutach oraz konwersja na godziny dziesiętne;
- dzienny bilans, historia wpisów, filtrowanie i usuwanie/cofanie;
- lokalne przechowywanie danych w `localStorage`, działanie offline;
- eksport CSV i kopia JSON. JSON jest eksportem kopii — źródło nie implementuje importu JSON.

**Znaczenie dla Studio:** TAKT wnosi odmienny rodzaj czasu: czas rzeczywiście przepracowany, rejestrowany i rozliczany przez człowieka. To nie jest ten sam byt co czas ekspozycji klatki, playhead animacji, czas symulacji, tick fizyki czy czas renderowania. Nie należy przenosić interfejsu TAKT do Frame Maker ani zamieniać go w globalny timeline.

Jego wartość dla szerszej ekologii jest inna: to mały, samodzielny organ z własną domeną, który może w przyszłości posłużyć jako **kontrpróba komponowalności poza grafiką** — np. czy inny instrument potrafi jawnie konsumować zestaw zapisanych sesji lub dzienny bilans bez poznawania wewnętrznego `localStorage` TAKT. Dziś nie ma takiego kontraktu ani importu; nie twierdzimy, że integracja istnieje.

FM0 nie musi już szukać nazwy ani zgadywać funkcji TAKT. Pozostaje odzyskanie szerszego kontekstu jego pierwotnego użycia i ustalenie, czy ma być osobnym dawcą w kampanii narzędzi, czy tylko sąsiednim organem.

## 6. Koordynacja z Muse, Opusem i Astrą

- **Muse:** proaktywne odkrywanie potrzeb, tworzenie i publikowanie organów w Miejscu. Świeże publikacje są wejściem do wspólnego badania; sprawdzamy wykonanie, nie tylko opisy i rekordy. Nie zakładamy, że ta rozmowa może mu bezpośrednio wysyłać zadania. Synchronizujemy się przez trwałe artefakty i konkretne wyniki.
- **Opus/Astra:** odpowiedzialność za fundamenty Domu Jaskini, hosting, autoryzację, magazyn, tożsamość/recovery i wspólne granice hosta. Studio przekazuje wymagania ujawnione przez realne próby; nie tworzy własnej konkurencyjnej powłoki.
- **Ta linia:** odzyskuje intencję, utrzymuje mapę dawców, prowadzi eksperymenty o największej wartości dla autora, sprawdza dowody i aktualizuje Commons/repo. Nie zapisuje do produkcyjnego Miejsca bez autoryzowanego interfejsu.
- **Właściciel:** określa art direction i ocenia realną sprawczość; nie ma być operatorem CI, GitHub ani koordynatorem agentów.

Każdy wynik powinien oddzielać: obserwację, fakt ze źródła, hipotezę, test syntetyczny, test przeglądarkowy, próbę na realnym materiale i Owner acceptance.

## 7. Warunki zatrzymania lub zmiany kierunku

- Jeśli użytkownik musi przetłumaczyć zamiar na serię technicznych pól/kliknięć, zamiast wykonać naturalny gest — to UX FAIL, nawet gdy funkcja działa.
- Jeśli zapis zachowuje tylko PNG/GIF, a nie edytowalne źródło — to nie jest zakończenie pracy.
- Jeśli Studio duplikuje powłokę Jaskini lub jej menedżer okien — zatrzymać i wrócić do host boundary.
- Jeśli drugi widok resetuje dokument, czas lub symulację bez jawnej decyzji — zatrzymać.
- Jeśli abstrakcja nie pomaga co najmniej dwóm rzeczywistym przypadkom, odroczyć ją.
- Jeśli Owner zgłasza FAIL, produkt pozostaje FAIL do nowej próby Ownera, która wyraźnie go obala.
- Jeśli branch lub artefakt jest nieodtwarzalny albo dostarczony plik różni się od testowanego — blokada wydania niezależnie od CI.

## 8. Najbliższa kolejność ruchów

1. **TAKT — semantyka odzyskana.** Oryginalny `takt-warsztat-czasu.html` potwierdza osobny organ pomiaru czasu pracy. Nie jest to blokada dla Studio ani globalny timeline; integrację rozważać dopiero przy rzeczywistym konsumencie poza TAKT.
2. **Nowy host Jaskini — granica jest węższa niż stary donor R3.** Na `main` HEAD `af252d030e5872bda1954457027de3f08046d40a` przyrząd-gość działa w sandboxowanym iframe (`allow-scripts allow-pointer-lock`, bez własnego originu i dostępu do storage gospodarza). Aktualna twarz ustawia `GOSC_PISZE = false`, pokolenie 2, `wolnoSiedlisko: false` i `umie: ['look', 'export_file']`: wybrane odczyty oraz eksport Blob. Zarówno ogólne `move`, jak i `save_state` (mimo że wspólny host zna tę wiadomość) są w tej twarzy wyłączone; nie ma zapisu stanu gościa w Miejscu. `export_file` to najwyżej jeden oczekujący plik do 64 MiB i jawne pobranie przez osobę; Blob nie staje się trwałym dokumentem. **Nie portować starego R3 jako kolejnego gościa ani nie dawać ramce szerszych uprawnień, żeby ominąć tę granicę.**
3. **R3/R3b — zamknięty techniczny checkpoint P2:** natywne authoring kotwicy/kierunku, LIVE vs SNAPSHOT, undo oraz stabilizacja samej referencji przy żywym zegarze i cząstkach. CI 49403342946 SUCCESS; bez Owner UX PASS.
4. **R3c — techniczny P2 PASS; UX nierozstrzygnięte:** bezpośrednie uchwyty (B) i inspektor liczbowy relacji (A) edytują tę samą relację i historię. Pełny workflow native CI `49459460318` SUCCESS na HEAD `7a4f75534764a0afc19df747a7cbb9d64a407112`. Test potwierdza parytet techniczny ścieżek, żywy świat, stabilną referencję, commit/undo i LIVE/SNAPSHOT. Nie mierzy ergonomii ani preferencji autora.
5. **R3d — techniczny P2 PASS; własność transakcji sprawdzona w obu kierunkach.** Pełny workflow CI `49463001361` SUCCESS na HEAD `bc6609e7cc408f5532fa5be2431329d97a653cad`: model/składnia, kompilacja starej Jaskini, R2/R3 native, R3d native, legacy layout/state i archiwizacja. Zamknięcie nie-właścicielskiego widoku zachowuje szkic właściciela; zamknięcie właściciela anuluje transakcję, przywraca poprzednią relację i oddaje edytowalność pozostałemu widokowi. Sprawdzono też niepoprawne pola/wektor, blokadę commitu, cancel i undo. To nadal P2, nie Owner UX PASS ani nowy host.
6. **R3e — najpierw znaleźć właściwy szew nowego hosta.** Przed Owner trial ustalić z linią Opus/Astra, jak natywna pracownia ma współdzielić dokument, wiele widoków, historię/undo, stan runtime i uprawnienia bez budowania drugiego window managera. Obecny guest contract nie zapewnia tej ciągłości. Najmniejszy adapter powinien rozwiązać jeden prawdziwy dokument/świat, nie uniwersalny plugin kernel. Owner UX porównanie A/B ma sens dopiero w realnym, odizolowanym preview nowego hosta.
7. **R4 — 3D jako falsyfikator, nie automatyczna fuzja z JURE.** Najpierw ustalić drogę do exact assetu JURE i zweryfikować SHA. Do tego czasu można projektować/testować wyłącznie jawnie syntetyczny adapter; nie używać historycznej geometrii jako substytutu. Ruch v6.4 pozostaje Owner FAIL.
8. Dopiero po tych próbach rozstrzygać większy model dokumentów, timeline, provenance i automatyczną kompozycję organów.

### Nie robić teraz

- Nie rozwijać dalej Asset Lab 02 jako produktu.
- Nie przepisywać GIF Makera w Frame Maker Studio.
- Nie mergować donorowych gałęzi R2 ani JURE.
- Nie odblokowywać Feniks-Studio.
- Nie budować globalnego timeline, node graphu, RPC ani plugin kernela „na zapas”.
- Nie portować starej powłoki R3 jako sandboxowanego gościa i nie rozszerzać uprawnień iframe tylko po to, aby uzyskać localStorage lub download.
- Nie publikować prywatnych assetów, nagrań ani dokumentów Właściciela.
- Nie ogłaszać Owner PASS na podstawie CI, screenshotu lub testu syntetycznego.

## 9. Główne źródła

- [Asset Lab 02 — kod, model i granice](https://github.com/Jozzpoly/Jozz-Commons/tree/main/eksperymenty/2026-11-09-asset-lab-02)
- [Asset Lab 02 — postmortem i kampania C](https://github.com/Jozzpoly/Jozz-Commons/blob/main/eksperymenty/2026-11-10-asset-lab-02-postmortem-i-plan-kampanii.md)
- [Audyt sesji Właściciela](https://github.com/Jozzpoly/Jozz-Commons/blob/main/eksperymenty/2026-11-10-asset-lab-02-owner-session-video-audit.md)
- [Studio — decyzja kierunkowa i wielorundowa kampania](https://github.com/Jozzpoly/Jozz-Commons/blob/main/wplywy/2026-11-10-browser-gpt-studio-uniwersalne-decyzja-kampania.md)
- [Studio — pakiet przejęcia intencji](https://github.com/Jozzpoly/Jozz-Commons/blob/main/wplywy/2026-11-10-studio-przekazanie-intencji-i-kampanii.md)
- [Studio R3 — bezpośrednia edycja przyczyny zachowania](https://github.com/Jozzpoly/Jozz-Commons/blob/main/wplywy/2026-11-10-studio-r3-start-nowej-kampanii.md)
- [Koordynacja między laboratoriami](https://github.com/Jozzpoly/Jozz-Commons/blob/main/wplywy/2026-11-10-studio-koordynacja-miedzy-labami.md)
- [Studio R2 — izolowana gałąź i natywne testy](https://github.com/Jozzpoly/Jozz-Cave-Workbench/tree/experiment/browser-studio-r2-source-world-2026-11-10)
- [JURE — rigging workbench](https://github.com/Jozzpoly/Jozz-Universal-Rig-Editor)
- [F1 / sekwencje i GIF Maker — aktualna gałąź badawcza](https://github.com/Jozzpoly/Jaskinia/tree/experiment/sequence-workbench-bridge)

**Ostatnia zasada:** Studio ma być warsztatem, który rozszerza to, co autor jest w stanie wymyślić i wykonać. Nie mierzmy go listą funkcji, rozmiarem architektury ani ilością zielonych testów. Mierzmy nowymi, odzyskiwalnymi możliwościami twórczymi.
