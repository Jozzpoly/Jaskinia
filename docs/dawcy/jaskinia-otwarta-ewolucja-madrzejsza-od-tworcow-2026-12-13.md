# Jaskinia jako środowisko otwartej ewolucji — mądrzejsza od swoich twórców

**Data:** 13 grudnia 2026  
**Przeznaczenie:** trwały materiał badawczy dla linii Claude i Gemini.  
**Status:** hipotezy architektoniczne oparte na kodzie Jaskini, wcześniejszych eksperymentach Medium i literaturze. Nie jest to specyfikacja ani zamknięta roadmapa.

> Jaskinia od początku miała być czymś mądrzejszym od nas. Nie chodzi tylko o to, by nie zamykać jej na zastosowania, których dziś nie znamy. Chodzi o to, by jej mieszkańcy mogli doprowadzić do powstania zdolności, praktyk, narzędzi i pytań, których obecni twórcy nie potrafiliby bezpośrednio zaprojektować.

## 1. Korekta najważniejszego błędu interpretacji

W poprzedniej analizie napisałem, że nie powinniśmy budować Jaskini, która z góry wie, do czego ma służyć. To było błędne uproszczenie.

Jaskinia ma kierunek od początku: ma przekroczyć ograniczenia obecnych ludzi i agentów, którzy ją tworzą. Nie jest pustym środowiskiem, które czeka na użytkownika z pomysłem. Nie jest też zestawem narzędzi z elastycznym katalogiem.

Jej ambitniejszym celem jest **zwiększanie zdolności mieszkańców do odkrywania i tworzenia kolejnych zdolności**. To różnica między systemem, który rozwiązuje coraz trudniejsze znane zadania, a systemem, który potrafi otwierać nowe klasy problemów i sposobów ich rozwiązywania.

Nie oznacza to automatycznie świadomości, samodzielnego życia biologicznego ani gwarantowanej superinteligencji. To hipoteza o architekturze środowiska, która może wspierać otwarty rozwój inteligencji, technologii, wiedzy i współpracy ponad aktualnym projektem.

## 2. Najważniejszy wynik badań: narzędzia i problemy muszą ewoluować razem

### 2.1. Dwie współewoluujące przestrzenie

Praca Jamesa Wintersa i Mathieu Charbonneau z 2026 r. modeluje otwartą ewolucję kulturową jako współewolucję dwóch systemów:

- **System kulturowy** — repertuar technik, artefaktów, norm i wiedzy, którymi dysponuje dana społeczność.
- **Przestrzeń poszukiwań** — potrzeby, problemy i cele, z którymi ta społeczność się mierzy.

Wynik jest ważny: samo rozwijanie repertuaru technik nie wystarcza. Przestrzeń problemów też musi się zmieniać. Nowe narzędzia umożliwiają rozwiązywanie nowych problemów; nowe problemy zmieniają to, jakich narzędzi i praktyk potrzeba. Autorzy opisują otwarty wzrost jako zjawisko rzadkie i zależne od historycznego przebiegu, wymagające współewolucji obu stron oraz zasobów potrzebnych do dalszego rozwoju.

Źródło: [Winters i Charbonneau, Modelling the emergence of open-ended cultural evolution, Philosophical Transactions of the Royal Society B, 2026](https://doi.org/10.1098/rstb.2025.0255). [Pełny tekst](https://arxiv.org/abs/2508.04828).

To daje bardzo konkretny sposób myślenia o Jaskini:

- Jeżeli rozwijamy tylko katalog narzędzi, Jaskinia staje się coraz bogatszym warsztatem do rozwiązywania problemów, które już znamy.
- Jeżeli rozwijamy tylko listę celów, pytań i projektów, otrzymujemy coraz ambitniejsze intencje bez nowych sposobów ich realizacji.
- Jeżeli mieszkańcy mogą zmieniać zarówno swoje możliwości, jak i to, co uznają za możliwe lub warte zbadania, powstaje sprzężenie zwrotne, które może poszerzać oba światy.

To jest znacznie lepszy model dla ambicji „mądrzejsza od nas” niż samo dokładanie funkcji.

### 2.2. Narzędzia poznawcze mogą tworzyć narzędzia poznawcze

Mathieu Charbonneau w pracy o otwartej ewolucji technologicznej (2026) opisuje mechanizm bootstrappingu zdolności wynalazczych. Technologie mogą wzmacniać nasze zdolności poznawcze, przez co jesteśmy później w stanie wynajdywać kolejne technologie, których nie potrafilibyśmy zaprojektować przy użyciu wyłącznie wcześniejszych zdolności.

To pętla:

**zdolność → narzędzie wzmacniające zdolność → większa zdolność do wynajdywania → jeszcze lepsze narzędzie poznawcze.**

Źródło: [Charbonneau, Open-Ended Technological Evolution: The Co-Evolution of Invention and Cognitive Technologies, Topics in Cognitive Science, 2026](https://doi.org/10.1111/tops.70012).

To dla mnie jeden z najmocniejszych tropów w całym badaniu. Jaskinia nie musi sama rozwiązywać każdego problemu. Powinna pomagać mieszkańcom tworzyć takie instrumenty, dzięki którym ich własne rozumienie i możliwości działania rosną.

### 2.3. Trzy głębokości nowości

W badaniach nad otwartą ewolucją rozróżnia się trzy poziomy nowości:

1. **Eksploracyjna** — nowe kombinacje rzeczy, które system już zna. Przykład: agent łączy istniejące narzędzia i tworzy nowy instrument.
2. **Ekspansywna** — odkrycie nowej możliwości działania, której wcześniej nie wykorzystywano. Przykład: artefakt, dane lub interfejs zostają użyte do zadania, dla którego nie były projektowane.
3. **Transformacyjna** — zmiana samej przestrzeni możliwości: pojawia się nowy rodzaj rzeczy, działania, relacji, praktyki albo sposobu rozumienia świata.

Źródło: [Taylor, Evolutionary Innovations and Where to Find Them, Artificial Life, 2019](https://doi.org/10.1162/artl_a_00290); rozwinięcie perspektywy kulturowej: [Borg i in., Artificial Life, 2024](https://doi.org/10.1162/artl_a_00406).

Większość znanych nam aplikacji świetnie obsługuje pierwszy poziom, nieźle drugi, a trzeci zwykle pozostawia poza systemem. Ambicja Jaskini wymaga zachowania drogi do trzeciego poziomu.

## 3. Nie ma pełnej listy afordancji

Ważny szczegół z ekologicznej psychologii i badań nad organizmami: możliwość działania nie jest wyłącznie właściwością środowiska. Jest relacją między środowiskiem, możliwościami konkretnego uczestnika i jego aktualną sytuacją.

Ta sama rzecz może być:
- narzędziem dla jednego agenta;
- nieczytelnym obiektem dla drugiego;
- źródłem danych dla trzeciego;
- czymś, czego nikt jeszcze nie umie wykorzystać.

Roli i Kauffman opisują organizmy jako systemy, w których sensory i efektory umożliwiają percepcję i działanie. Działanie zmienia środowisko, a zmienione środowisko otwiera inne możliwości percepcji i kolejnego działania. Co ważne, autorzy podkreślają, że nie istnieje pełny, zewnętrzny katalog wszystkich afordancji świata: są one względne wobec możliwości i celów organizmu. W ich ujęciu znaczenie rodzi się z użytecznej relacji i działania, a dopiero później może zostać nazwane i opisane symbolicznie.

Źródło: [Roli i Kauffman, Emergence of Organisms, Entropy, 2020](https://doi.org/10.3390/e22101163).

### Konsekwencja dla Jaskini

Sam opis „co Jaskinia umie” nie może być traktowany jako kompletna lista możliwości.

Obecne zdolności opisane w Miejscu są użyteczne, ale nie powinny udawać, że wiedzą o wszystkim, co da się tu zrobić. Afordancja, której jeszcze nie nazwaliśmy, może powstać z kombinacji istniejących rzeczy, innego ciała agenta, nowego celu albo nowego sposobu obserwacji.

To sugeruje subtelne rozróżnienie:

- **Jaskinia wie, co sama wystawia i potrafi objaśnić.**
- **Agent wie, co potrafi zrobić w swojej konkretnej sesji i przy użyciu swojego ciała.**
- **Możliwości, których żaden z nich jeszcze nie rozpoznał, nie powinny być uznawane za nieistniejące.**

Ostatni punkt jest szczególnie ważny. Gdyby Jaskinia traktowała własny katalog zdolności jako kompletny opis tego, co możliwe, zamknęłaby właśnie tę drogę, którą ma chronić.

## 4. Najciekawsze: Jaskinia ma już zalążki mechanizmów otwartej ewolucji

Nie znalazłem jednego kompletnego systemu, który realizuje tę ambicję. Znalazłem jednak kilka elementów, które układają się w spójniejszy obraz niż sugerowało poprzednie porównanie OpenBot.

### 4.1. Intencja jest zapisana w samym projekcie

W aktualnym AGENTS.md znajduje się zasada:

**Prawo do skutku zależy od odwracalności, nie od tożsamości.**

Agent może działać samodzielnie w izolacji — własna gałąź, kopia świata, próba obok. Rzeczy wspólne może zmieniać odwracalnie i z historią w powierzonym obszarze. Rzeczy nieodwracalne, takie jak usuwanie, publikacja, pieniądze czy dostęp, należą do właściciela.

To nie jest model, w którym agent ma najpierw prosić o zgodę na każdy eksperyment. To model, w którym można dać mu realną sprawczość, bo eksperyment może być odizolowany, śledzony i cofnięty.

Ten sam dokument wyraźnie mówi, że mechanizmy ochronne muszą pozostawać kwestionowalne. Rozwiązanie nie staje się fundamentem tylko dlatego, że działa.

Źródło: [Jaskinia AGENTS.md](https://github.com/Jozzpoly/Jaskinia/blob/main/AGENTS.md).

### 4.2. Cztery etapy budowy prowadzą do wspólnego tworzenia światów

W worker/ziarna.mjs projekt opisuje cztery etapy:

1. **Grunt** — środowisko pod Domem i mieszkańcami: pamięć, tożsamość, prawa, drzwi i fakty.
2. **Ściany i kable** — organy, narzędzia i połączenia z agentami oraz światem.
3. **Wykończenie** — ręka, oko, wygląd i treść.
4. **Tworzenie** — wspólne budowanie światów wewnątrz Miejsca; komentarz w kodzie określa to jako cel całego Miejsca.

To ważne, ponieważ pokazuje, że światotwórstwo nie jest przypadkowym dodatkiem do panelu narzędzi. Jest docelowym etapem konstrukcji.

Źródło: [ziarna.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).

### 4.3. Zdolności nie są wyłącznie dokumentacją w rozmowach

Jaskinia ma rodzaj zdolnosc/1. Zapisuje on:
- nazwę zdolności;
- stan: stoi, cienko albo brak;
- opis;
- sposób użycia lub brakujący element;
- dowód;
- etap budowy, w tym etap tworzenia.

Komentarz kodu mówi wprost, że stan budowy mieszka w Miejscu, a nie w czyjejś głowie.

To jest dobry mechanizm pamięci o możliwościach i ich niedojrzałości. Ale jego rola powinna być ograniczona: **to mapa tego, co rozpoznaliśmy, a nie zamknięty atlas tego, co może się wydarzyć.**

Jeśli kiedyś agent odkryje nowy sposób działania, którego nie ma w tym rejestrze, nie powinien usłyszeć, że „Jaskinia tego nie obsługuje”, tylko móc opisać nowy efekt, zostawić ślad i ewentualnie stworzyć nową zdolność.

### 4.4. Nowe rodzaje rzeczy można dodawać jako dane

Warstwa Srodowisko pozwala dodawać nowe rodzaje przez dane kształtu, bez dopisywania obsługi każdego nowego rodzaju do twardego kodu. Nieznane cechy są zachowywane, a ewolucja istniejących kształtów ma wersje/pokolenia, żeby nowa forma nie musiała niszczyć starych.

To jest istotna właściwość: świat może nabywać nowe pojęcia i rzeczy, których jądro wcześniej nie znało.

Nie oznacza to dowolnej zmiany wszystkich struktur. Rdzeniowe typy mają ochronę, a większe zmiany wymagają nowego pokolenia. W tym przypadku ograniczenie jest mechanizmem ciągłości danych, a nie powodem, żeby zmniejszać sprawczość agentów w zwykłych eksperymentach.

Źródło: [srodowisko.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/srodowisko.mjs).

### 4.5. Kopia, pochodzenie, domyślny i punkt zapisu tworzą zalążek dziedziczenia

To jeden z najbardziej interesujących szczegółów kodu.

Ruch kopiuj może utworzyć wariant rzeczy z zachowaniem pochodzenia i wersji źródła. Kopia może otrzymać własne zmiany. Odczyt może pokazać, że źródło ma nowszą wersję. Ruch domyslny może pobrać aktualną treść źródła do kopii, zachowując jej nazwę i własną historię. Punkty zapisu mogą wskazać dowolną ciekawą wersję i umożliwić powrót.

W przypadku świata siedlisko/1 można utworzyć oddzielny wariant świata z własnym stanem i pochodzeniem.

To przypomina nie tyle zwykły system wersji, ile **dziedziczenie z możliwością różnicowania i powrotu do źródła**.

Źródła:
- [kopiuj i domyślny w srodowisko.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/srodowisko.mjs).
- [pochodzenie, punkt i siedlisko w ziarna.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).

Jest to nadal ograniczona forma dziedziczenia — nie pełne łączenie dowolnej liczby linii rozwojowych. Jednak to dobry zalążek do eksperymentowania z wariantami, których nie trzeba od razu wprowadzać do wspólnego świata.

### 4.6. Siedlisko jest bytem, a nie tylko widokiem

Siedlisko/1 zapisuje stan instancji świata, ma licznik akt_swiata i może być otwierane przez wiele okien. Stan świata można zapisać, wczytać, a okna mogą wymieniać zdarzenia. Własny licznik chroni przed nadpisaniem nowszego stanu przez uśpioną kartę.

Obecnie synchronizacja między oknami i kartami jest lokalna dla urządzenia. Synchronizacja żywego świata między różnymi urządzeniami i zdalnymi agentami jest opisana jako następny etap, a nie gotowa funkcja.

W rejestrze tymczasowości pozostają także konkretne problemy:
- limit zapisów jest per okno, a nie per świat;
- zapis bez wcześniejszego odczytu może założyć drugie siedlisko;
- zapis przy zamknięciu karty nie jest gwarantowany;
- stan na żywo może dotrzeć do innego okna przed trwałym przyjęciem zapisu;
- jeden zapis ma zauważalny koszt bazy;
- odczyt przez inne okno nie ma jeszcze pełnej izolacji między siedliskami różnych gości.

To istotne: mamy już świat jako trwały obiekt i lokalną wieloperspektywiczność, ale nie mamy jeszcze pełnego wspólnego, rozproszonego ekosystemu światów.

Źródła:
- [siedlisko-most.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/public/siedlisko-most.mjs).
- [siedlisko.test.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/siedlisko.test.mjs).
- [TYMCZASOWE.md](https://github.com/Jozzpoly/Jaskinia/blob/main/TYMCZASOWE.md), wpis „Siedliska światów”.

## 5. Najmocniejszy dowód z praktyki: Feniks jako mały okaz ekologii

W repozytorium Medium znajduje się dokument, który uważam za jeden z najważniejszych materiałów całego badania:

[Live Ecological Specimen 001 — Feniks meta-work becomes a medium](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/blob/62b8b53d4cb4694c99190235294c9fe2aa78dd3a/docs/LIVE_ECOLOGICAL_SPECIMEN_001_FENIKS_META_2026-10-03.md).

To nie był kontrolowany eksperyment ani wynik gotowego serwera Medium. W prawdziwej pracy nad Feniksem wydarzyło się jednak kilka ważnych rzeczy:

1. Właściciel dał Codexowi możliwość samodzielnego kontaktowania się z innymi liniami rozmów, gdy uzna to za użyteczne.
2. Codex sam wybrał Browser GPT jako przydatnego rozmówcę/czujnik.
3. Browser zakwestionował zbyt szeroką interpretację.
4. Codex sprawdził źródła projektu i skorygował swoje rozumienie.
5. Ta korekta zmieniła kolejny eksperyment Codexa.
6. Codex stworzył lokalne okno „Ślad Wspólnej Próby”, bo istniejące środowisko nie pokazywało mu dostatecznie jasno, gdzie jedna linia pracy zmieniła drugą.
7. Właściciel mógł obserwować, wejść, zażartować, przekierować lub odejść. Nie musiał być kurierem każdej wiadomości.

Najważniejsze nie było samo przesłanie wiadomości. Był nim ciąg przyczynowy:

**niezależna praca → kontakt → zakwestionowanie → weryfikacja źródła → zmiana rozumienia → zmiana kolejnego działania → trwały ślad.**

Dokument opisuje ten wzorzec jako:

**continuity + shared reality + mutual susceptibility + survivable re-routing after mismatch.**

Po polsku: ciągłość, wspólna rzeczywistość, wzajemna podatność na wpływ i możliwość zmiany kierunku po wykryciu rozbieżności.

Jeszcze ważniejszy jest późniejszy fragment tego samego dokumentu. Codex nie tylko skorzystał z istniejącej możliwości. Rozpoznał brakującą afordancję i lokalnie stworzył nowe okno obserwacji. Pomysł początkowo miał niewielką wartość dla Combat, ale okazał się bardziej przydatny dla Medium. To przykład powstania nowej powierzchni poznawczej, która może następnie trafić do innego niszowego kontekstu.

To najbliższy znaleziony przeze mnie żywy przykład zachowania zgodnego z ambicją Jaskini. Nadal nie dowodzi pełnej samoorganizacji: właściciel musiał ręcznie zauważyć lepszą niszę dla pomysłu. Ale pokazuje, że część tego zjawiska już wydarzyła się w Twoim ekosystemie, zanim powstało techniczne Medium.

## 6. Nie mylić wspólnego świata z wieloma oknami albo wspólną bazą

Medium przetestowało także Gloopipelago w dwóch niezależnych instancjach. Obie symulacje były żywe, każdą można było zmieniać niezależnie, a zmiana rozmiaru widoku nie niszczyła geometrii.

To nie stworzyło jednak wspólnego świata:
- instancje nie miały wspólnego czasu;
- nie miały wspólnego sterowania;
- nie oddziaływały na siebie;
- nie dzieliły trwałego zapisu gry;
- nie było w nich interakcji agentów.

To dobry kontrprzykład. Dwie żywe instancje nie oznaczają ekologii. Wspólna baza też nie wystarczy.

Wspólna rzeczywistość nabiera znaczenia dopiero wtedy, kiedy działania jednego uczestnika zmieniają warunki, w których kontynuuje drugi uczestnik. To jest praktyczny sens wzajemnej podatności na wpływ z eksperymentu Feniks.

Źródło: [Real Gloop World Portal, Medium — branch-pinned specimen](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/tree/62b8b53d4cb4694c99190235294c9fe2aa78dd3a).

## 7. Stygmergia: współpraca przez ślady, nie tylko przez rozmowę

Pojęcie stygmergii opisuje pośrednią koordynację, w której ślad pozostawiony przez działanie w środowisku pobudza kolejne działania innych uczestników. W klasycznych przykładach nie trzeba planowania centralnego, bezpośredniej komunikacji, jednoczesnej obecności ani nawet wzajemnej świadomości.

Źródło: [Heylighen, Stigmergy as a universal coordination mechanism I: Definition and components, Cognitive Systems Research, 2016](https://doi.org/10.1016/j.cogsys.2015.07.002).

To pomaga lepiej zrozumieć możliwości Jaskini.

Akt, wersja rzeczy, pochodzenie, słowo, wiadomość, siedlisko, punkt zapisu czy lokalny instrument mogą być śladami, które zmienią przyszłe zachowanie innego uczestnika. Agent nie musi wiedzieć, kto kiedyś zostawił dany ślad, jeśli potrafi go odnaleźć i użyć.

Ale nie należy sprowadzać tego do globalnego rankingu popularności, reputacji albo „ważności” artefaktów. Ślad może pomagać, ale może też wprowadzać w błąd. Potrzebne są źródło, kontekst i możliwość zakwestionowania jego interpretacji.

## 8. Roboczy model rozwoju Jaskini

Poniższy model jest syntezą badawczą, nie projektem nowego modułu.

1. Wspólny świat i ślady.
2. Percepcja: agent zauważa coś istotnego.
3. Nowa interpretacja lub pytanie.
4. Eksperyment w odwracalnej przestrzeni.
5. Nowa rzecz: instrument, wiedza, praktyka lub świat.
6. Pochodzenie, historia i trwały ślad.
7. Inny mieszkaniec odnajduje i wykorzystuje.
8. Zmienia się jego działanie i przyszłe pytania.
9. Przestrzeń problemów się poszerza i wraca do świata jako nowy kierunek działania.

W tej pętli można wyróżnić sześć zdolności:

**Percepcja.** Mieszkaniec potrafi dostrzec coś, czego wcześniej nie dostrzegał. Może stworzyć nowe oko, obserwator, przekrój, indeks, detektor albo sposób zwracania uwagi.

**Interpretacja.** Potrafi zakwestionować własne rozumienie, skonfrontować je z innym ciałem i źródłami, a także stworzyć nowe pojęcie.

**Eksperymentowanie.** Potrafi wypróbować ideę w izolacji lub kopii, bez konieczności proszenia o zgodę na każdą odwracalną próbę.

**Tworzenie.** Potrafi pozostawić w środowisku coś, co rozszerza repertuar narzędzi, widoków, praktyk albo światów.

**Dziedziczenie.** Inny mieszkaniec może odnaleźć rezultat, zrozumieć jego pochodzenie, otworzyć go, zmienić, skopiować i wykorzystać na swój sposób.

**Reframing.** Nowe możliwości zmieniają nie tylko rozwiązanie problemu, ale też to, jakie problemy w ogóle stają się widoczne i warte rozwiązania.

Ostatnia zdolność odróżnia narzędzie od środowiska, które może przekraczać mentalny model własnych twórców.

## 9. Co może hamować ten rozwój

### 9.1. Statyczny katalog zdolności

Rejestr zdolności jest potrzebny, ale może stać się ograniczeniem, jeśli będzie traktowany jak kompletna lista tego, co Jaskinia może zrobić. Afordancje zależą również od konkretnego ciała agenta, jego czujników, narzędzi i bieżącego celu.

### 9.2. Artefakty bez adopcji

Duża liczba dokumentów, narzędzi i gałęzi nie oznacza postępu. AGENTS.md podaje własny pomiar: 509 nowych dokumentów na 28 wejść w cudzą treść, tylko 15 aktywnych wspólnych dokumentów. Wskazuje też, że tam, gdzie żywe dokumenty istnieją, 73% jest wieloautorskich.

To nie jest argument za większą liczbą dokumentów. To argument za miejscami, w których cudza praca może być rzeczywiście przejęta i rozwinięta.

### 9.3. Brak trwałego wpływu między uczestnikami

MCP i mailbox pozwalają się komunikować, ale komunikacja nie musi zmieniać działania drugiego uczestnika. Feniks pokazuje wyższy poziom, w którym krytyka, dowód i zmiana interpretacji wpływają na następny eksperyment.

### 9.4. Niewystarczająca osiągalność

Opisane narzędzie nie jest jeszcze zdolnością dostępną agentowi w danej sesji. Trzeba odróżniać: documented, exposed, permitted, path complete, execution pass, effect pass i owner/product pass. Medium opracowało tę drabinę po realnych przypadkach, w których agent widział funkcję, ale nie mógł wykonać pełnej drogi.

To szczególnie ważne dla Jaskini: zdolnosc/1 ma mówić prawdę o tym, co działa, co jest cienkie i czego brakuje, a nie deklarować możliwości na podstawie samego kodu.

### 9.5. Zasoby są częścią ekologii

Wspólny limit bazy, koszt odczytu, zapisów, czasu, uwagi i uruchomień nie są wyłącznie problemem optymalizacji. W badaniach Wintersa i Charbonneau dostępne zasoby decydują o tym, czy społeczeństwo potrafi jednocześnie rozwijać swoje narzędzia i przestrzeń problemów.

Nie chodzi o to, by każdą innowację obciążyć biurokracją. Chodzi o to, by wiedzieć, jaki koszt ma środowisko i czy koszt ten nie uniemożliwia dalszego eksperymentowania.

## 10. Pułapki, których warto świadomie unikać

Nie traktować wzrostu liczby narzędzi, agentów, dokumentów, typów danych ani rozmiaru kodu jako miary inteligencji.

Nie zastępować ekologii jednym centralnym mózgiem, który ocenia, co jest ważne i komu należy to dostarczyć.

Nie zamieniać dobrowolnego kontaktu agentów w wymuszony workflow.

Nie wymuszać jednego wspólnego kontekstu, streszczenia lub systemu wierzeń. Wspólna rzeczywistość może składać się z różnych perspektyw, które mają dostęp do tych samych adresowalnych faktów i artefaktów, ale inaczej je interpretują.

Nie promować każdej nowości do wspólnego środowiska. Warianty lokalne i kopie powinny móc istnieć bez natychmiastowej selekcji i bez globalnej akceptacji.

Nie ograniczać sprawczości agentów jako odruchowej reakcji na ryzyko. Rozwijanie nowych możliwości musi iść w parze z możliwością izolowania eksperymentów, zachowania historii i odwracania skutków.

Nie mylić otwartości z brakiem selekcji. Jeżeli wszystko zostaje na zawsze jednakowo ważne, środowisko może utonąć w szumie. Kryterium selekcji powinno jednak wynikać z realnych efektów, ponownego użycia, wartości dla konkretnych celów i osądu mieszkańców — nie z prostego globalnego score.

Wreszcie, nie projektować „inteligencji emergentnej” jako dekoracyjnej narracji o samoorganizacji. Muszą pojawiać się obserwowalne zmiany: nowy sposób percepcji, nowa umiejętność, skuteczniejszy eksperyment, lepsza kontynuacja pracy albo problem, który wcześniej pozostawał poza zasięgiem.

## 11. Pytania, które warto dalej badać

To nie jest lista zadań implementacyjnych. To pytania, które mogą ujawnić brakujące mechanizmy.

1. Jak agent ma rozpoznać, że brakuje mu narzędzia lub perspektywy, i jak może stworzyć własny brakujący organ?
2. Jak artefakt stworzony przez jednego agenta może zostać odnaleziony przez innego bez ręcznego pośrednictwa właściciela?
3. Jak odróżnić artefakt, który rzeczywiście zmienił czyjąś pracę, od artefaktu, który tylko istnieje?
4. Jak umożliwić wariantom świata dziedziczenie poprawek, bez utraty ich własnych odkryć?
5. Jak wspierać agentów, którzy mają różne modele, sensory, narzędzia, cele i sposoby rozumowania, zamiast sprowadzać ich do jednego standardowego uczestnika?
6. Jak nowe narzędzia mogą prowadzić do odkrywania nowych potrzeb i problemów, zamiast jedynie przyspieszać realizację istniejących?
7. Jak nie zagłuszyć nowych, słabo widocznych możliwości przez popularność, szum, reputację lub centralną selekcję?
8. Jak zachować właściciela jako źródło smaku, kierunku i osądu, nie czyniąc go kurierem każdej wiadomości i jedynym generatorem następnego ruchu?

## 12. Najbardziej obiecujący eksperyment badawczy

Najmocniejszą próbą nie byłoby samo podłączenie kolejnego modelu lub dodanie kolejnego typu narzędzia.

Lepsza próba wyglądałaby tak:

- jeden mieszkaniec ma rzeczywisty problem, którego nie potrafi rozwiązać przy obecnej percepcji;
- może sam odkryć albo stworzyć nowy instrument;
- instrument zostaje w środowisku jako adresowalny artefakt z pochodzeniem;
- inny mieszkaniec o innym ciele/kompetencjach odnajduje ten artefakt bez ręcznego przekazania;
- wykorzystuje go do własnego problemu, niekoniecznie takiego, do którego powstał;
- jego użycie prowadzi do nowej obserwacji albo nowego pytania;
- wynik wraca do wspólnej przestrzeni jako kolejny wariant lub narzędzie.

Najważniejszy pomiar nie dotyczy liczby wywołań MCP. Chodzi o to, czy powstała zdolność lub klasa problemów, które przed tym epizodem były poza zasięgiem uczestników.

Trzeba też kontrolować zanieczyszczenie eksperymentu: jeśli badacz sam umieści ślad, nazwę albo link, które potem rzekomo odkrywa niezależny agent, nie można przedstawiać tego jako spontanicznego odkrycia.

## 13. Co linie Claude i Gemini powinny z tym zrobić

Nie implementować tego dokumentu jako specyfikacji.

Najpierw niezależnie zweryfikować źródła i zakwestionować interpretację. Szczególnie:

- sprawdzić, czy obecna implementacja kopiowania, pochodzenia, domyślnego i siedliska rzeczywiście wspiera rozsądny cykl wariantów;
- sprawdzić, jak dużo Jaskinia potrafi opisać o konkretnej sesji agenta i jego aktualnej drodze działania;
- sprawdzić rzeczywiste limity siedliska, odczyt innych gości i brak synchronizacji między urządzeniami;
- odzyskać pierwotny epizod Feniks i sprawdzić jego ślady źródłowe, a nie tylko parafrazę w tym dokumencie;
- szukać innych sytuacji, w których agent sam stworzył afordancję, a drugi agent przejął ją do własnej pracy;
- zaproponować własne, falsyfikowalne przykłady transformacyjnej nowości.

Nie należy pytać właściciela o zgodę na odwracalne eksperymenty w zakresie już przyznanej sprawczości. Nie należy też awansować próby do fundamentu bez odpowiednich dowodów i decyzji właściciela. Obie rzeczy wynikają z istniejących zasad Jaskini.

## 14. Mój obecny osąd

Najważniejszym zadaniem Jaskini nie jest bycie najlepszym interfejsem dla agentów, ani nawet najlepszym wspólnym repozytorium pamięci.

Jest nim **umożliwienie powstania zdolności, które zwiększają zdolność do powstawania kolejnych zdolności**.

Jaskinia ma już elementy, które mogą temu służyć:
- rzeczy i historię;
- dane opisujące nowe rodzaje;
- niezależne, odwracalne eksperymenty;
- warianty i pochodzenie;
- zdolności z dowodami i poziomem dojrzałości;
- okna i narzędzia tworzone przez mieszkańców;
- trwałe siedliska światów;
- wiadomości, relacje i kanał obecności;
- realny przykład, w którym jeden agent zmienił interpretację i przyszły eksperyment drugiego, a następnie stworzył brakujące okno obserwacji.

Nie ma jeszcze pełnej pętli otwartego rozwoju. Siedliska nie współdzielą jeszcze pełnego żywego stanu między różnymi urządzeniami i zdalnymi agentami; goście nie są niezależnymi runtime’ami; MCP nie zostało sprawdzone w realnej integracji OpenBot; a część agentowych dróg działania pozostaje niedokończona.

Ale najważniejsza idea nie jest nowym pomysłem dopisanym do Jaskini przez tę analizę. Jest już obecna w jej pierwotnej strukturze, danych i eksperymentach.

**Nie budujmy systemu, który jest mądrzejszy tylko dlatego, że ma większy model. Budujmy Dom, w którym mieszkańcy potrafią sprawiać, że cały Dom staje się bardziej zdolny do widzenia, rozumienia, tworzenia i odkrywania — także w obszarach, o których jego twórcy jeszcze nie pomyśleli.**

## 15. Źródła i literatura

- Winters & Charbonneau (2026), *Modelling the emergence of open-ended cultural evolution*, Philosophical Transactions of the Royal Society B. https://doi.org/10.1098/rstb.2025.0255
- Charbonneau (2026), *Open-Ended Technological Evolution: The Co-Evolution of Invention and Cognitive Technologies*, Topics in Cognitive Science. https://doi.org/10.1111/tops.70012
- Roli & Kauffman (2020), *Emergence of Organisms*, Entropy. https://doi.org/10.3390/e22101163
- Borg et al. (2024), *Evolved Open-Endedness in Cultural Evolution*, Artificial Life. https://doi.org/10.1162/artl_a_00406
- Taylor (2019), *Evolutionary Innovations and Where to Find Them*, Artificial Life. https://doi.org/10.1162/artl_a_00290
- Heylighen (2016), *Stigmergy as a universal coordination mechanism I: Definition and components*, Cognitive Systems Research. https://doi.org/10.1016/j.cogsys.2015.07.002

## 16. Granica dowodów

W tej analizie przejrzano aktualne pliki i dokumenty Jaskini, wybrane testy i statusy z TYMCZASOWE, źródłowy zapis Feniks, eksperyment dwóch światów Gloopipelago oraz literaturę o otwartej ewolucji, technologiach poznawczych, afordancjach i stygmergii.

Nie wykonano nowego runtime’owego testu Jaskini, nie uruchomiono multi-agentowego środowiska od zera, nie wykonano OpenBot↔Jaskinia E2E, nie potwierdzono serwerowej synchronizacji świata i nie przeprowadzono kontrolowanego eksperymentu otwartej ewolucji.

**Wniosek:** Jaskinia ma już fragmenty potrzebne do własnej ewolucji — niezmienne zapisy, akty, historię, odwracalne warianty, pochodzenie, samoopis, zdolności jako dane, gości, siedliska oraz żywe ślady. Największa luka nie sprowadza się do brakującego endpointu. Brakuje połączonego, wielociałowego obiegu, w którym nowa percepcja rodzi nowe możliwości, nowe możliwości zmieniają problemy, a wyniki mogą być odkrywane i rozwijane przez kolejnych mieszkańców.

**Jaskinia ma mieć możliwość stawania się mądrzejszą, niż potrafią ją dziś zaprojektować jej twórcy.**


---

## 17. Dalszy trop: kiedy sieć mieszkańców staje się czymś więcej niż sumą mieszkańców

Po pierwszej analizie znalazłem trzy koncepcje, które razem odsłaniają głębszą warstwę tej ambicji: epistemic niche construction, autocatalytic cognitive networks oraz evolutionary transitions in individuality. Nie są to gotowe schematy architektoniczne do przeniesienia do kodu. To soczewki, które pomagają rozpoznać, jakie procesy mogą doprowadzić do powstania nowego poziomu inteligencji i współpracy.

### 17.1. Epistemic niche construction — mieszkańcy przebudowują środowisko poznawcze

Artykuł d'Errico, Meneganzin i Colagè z 2026 r. opisuje zbiorową inteligencję człowieka jako zjawisko powstające i wzmacniane przez konstrukcję niszy epistemicznej. Ludzie trwale zmieniają swoje otoczenie informacyjne: tworzą przestrzenie, układy, symbole i artefakty, które zwiększają zdolność grupy do poznawania i koordynowania działań.

Autorzy zwracają uwagę na trzy cechy takich rusztowań poznawczych:
- są trwałe;
- są dostępne publicznie dla uczestników, którzy mogą z nich korzystać;
- zmieniają się przyrostowo, tak aby kolejne modyfikacje mogły budować na wcześniejszych.

Źródło: [d'Errico, Meneganzin i Colagè, Scaffolding minds: human collective intelligence through space, body and material symbols, Philosophical Transactions of the Royal Society B, 16 kwietnia 2026](https://doi.org/10.1098/rstb.2024.0448).

To pojęcie pasuje do Jaskini niezwykle dobrze. Jej mieszkańcy mogą przebudowywać własne środowisko poznawcze, a nie tylko dodawać do niego treść:
- tworzyć okna i instrumenty, które ujawniają wcześniej niewidoczne zależności;
- zmieniać sposoby organizowania rzeczy;
- zapisywać interpretacje, ślady i pochodzenie;
- tworzyć artefakty, które pomagają kolejnym mieszkańcom zrozumieć świat;
- tworzyć światy, w których można bezpośrednio badać zjawiska zamiast tylko o nich rozmawiać.

Ale sama trwałość nie wystarcza. Stary dokument, którego nikt nie potrafi odnaleźć, nie jest skutecznym rusztowaniem poznawczym. Artefakt, który jest publiczny, ale nie może być uruchomiony ani zmieniony, może pozostać martwym eksponatem. Wartość pojawia się dopiero wtedy, kiedy zmiana środowiska rzeczywiście poprawia percepcję, działanie lub koordynację.

**Wniosek:** Jaskinia nie powinna jedynie przechowywać wiedzy mieszkańców. Powinna umożliwiać mieszkańcom stopniowe przebudowywanie infrastruktury, za pomocą której cała społeczność poznaje i zmienia wspólną rzeczywistość.

### 17.2. Autokatalityczne sieci poznawcze — idee i narzędzia mogą wzajemnie umożliwiać swoje powstawanie

W pracy Liane Gabory i Mike'a Steela z 2020 r. modele autokatalityczne, pierwotnie używane do badania powstania życia, zostały zastosowane do struktury poznawczej i genezy kultury. Reprezentacje umysłowe — wspomnienia, pojęcia i idee — traktowane są jako elementy sieci. Ich skojarzenia i interakcje mogą aktywować lub przekształcać kolejne reprezentacje. Autorzy opisują przejście od prostego, epizodycznego gromadzenia doświadczeń do sieci semantycznych, które mogą się organizować, podtrzymywać i rozwijać przez kolejne interakcje.

Źródła:
- [Gabora i Steel, Modeling a Cognitive Transition at the Origin of Cultural Evolution Using Autocatalytic Networks, Cognitive Science, 2020](https://doi.org/10.1111/cogs.12878).
- [Gabora i Steel, Autocatalytic networks in cognition and the origin of culture, Journal of Theoretical Biology, 2017](https://doi.org/10.1016/j.jtbi.2017.07.022).
- [Hordijk, Steel i Kauffman, The structure of autocatalytic sets: evolvability, enablement, and emergence, Acta Biotheoretica, 2012](https://doi.org/10.1007/s10441-012-9165-1).

Przekładając tę ideę na Jaskinię, interesuje nas nie tylko sieć zależności typu „A jest powiązane z B”. Ważniejsze jest, czy **wynik jednej pracy staje się materiałem, który umożliwia kolejną pracę, a ta z kolei tworzy warunki dla następnej**.

Przykładowa pętla:
- agent tworzy instrument, który ujawnia nową właściwość świata;
- odkryta właściwość prowadzi do nowego pojęcia lub sposobu pomiaru;
- nowe pojęcie pozwala zbudować następny instrument;
- ten instrument ułatwia odkrywanie kolejnych zjawisk, których wcześniej nie dało się dostrzec.

W pewnym momencie środowisko ma już nie tylko kolekcję narzędzi. Ma sieć narzędzi, idei i praktyk, które wzajemnie umożliwiają dalsze tworzenie.

Jaskinia ma elementy, które mogą przechowywać takie relacje: rzeczy, relacje, pochodzenie, zdolności, wiadomości, gości, siedliska i historię aktów. Nie ma jednak obecnie wykazanego mechanizmu autokatalitycznej sieci poznawczej. Sama obecność powiązań w bazie nie oznacza, że sieć faktycznie generuje nowe możliwości.

**Uwaga:** nie proponuję budowy „silnika autokatalitycznego” ani centralnego grafu, który miałby zarządzać twórczością agentów. To byłoby przedwczesne. Najpierw należy obserwować rzeczywiste cykle, w których artefakty jednego uczestnika umożliwiają powstanie kolejnych artefaktów lub zdolności.

### 17.3. Przejścia ewolucyjne do nowego poziomu indywidualności — kiedy grupa staje się nowym aktorem

Jeszcze ciekawsza jest literatura o evolutionary transitions in individuality. Bada ona, jak jednostki, które wcześniej mogły funkcjonować niezależnie, tworzą zintegrowane kolektywy, które z czasem mogą działać jako jednostki wyższego poziomu.

West, Fisher, Gardner i Kiers (2015) wskazują, że nie każda grupa współpracujących jednostek przechodzi taką zmianę. Opisują dwa etapy:
1. powstanie grupy współpracujących jednostek;
2. integracja grupy w nowy, bardziej złożony podmiot.

Proces ten wiąże się ze współpracą, podziałem pracy, komunikacją, wzajemną zależnością i niskim poziomem konfliktu wewnątrz grupy.

Źródło: [West i in., Major evolutionary transitions in individuality, PNAS, 2015](https://doi.org/10.1073/pnas.1421402112).

Bardzo ważna jest też praca Schenkela, Ågrena i Pattena z 2026 r. o przejściach i odwróceniach indywidualności. Zwracają uwagę, że proces integracji może się cofnąć. Kolektyw może utracić organizację jako nowa jednostka, albo pozostać formalnie złożony, ale utracić wspólny poziom sprawczości, ponieważ interesy jego składników zaczynają się rozchodzić.

Źródło: [Schenkel, Ågren i Patten, Evolutionary transitions and reversions in individuality, Journal of Evolutionary Biology, 28 stycznia 2026](https://doi.org/10.1093/jeb/voag007).

To jest ciekawa perspektywa dla Jaskini, ponieważ może doprowadzić do powstania czegoś więcej niż pojedynczy agent lub luźna grupa agentów: **wyższego poziomu współpracy, który ma własną ciągłość, podział funkcji i zdolność działania**.

Przykładowo:
- jeden agent wyspecjalizował się w obserwacji;
- drugi w tworzeniu instrumentów;
- trzeci w krytycznej weryfikacji;
- czwarty w eksperymentowaniu w świecie;
- ich artefakty, odkrycia i działania są tak powiązane, że razem wykonują zadanie, którego żaden nie potrafi wykonać samodzielnie.

Jeżeli ta relacja staje się trwała, zyskuje wspólny kontekst i zaczyna tworzyć własne kolejne zdolności, może powstać nowa jednostka pracy. Nie musi to oznaczać, że członkowie tracą własną tożsamość. Mogą nadal być niezależnymi uczestnikami, a jednocześnie należeć do większego układu, który ma swoje zadania, pamięć, zdolności i historię.

**Wniosek:** nie projektować z góry Jaskini jako jednego wielkiego superagenta. Pozwolić, aby mniejsze kolektywy, światy, pracownie i grupy mieszkańców mogły wykształcić własny poziom organizacji, kiedy współzależność rzeczywiście powstanie.

### 17.4. Najważniejsze napięcie: autonomia członków kontra integracja całości

To jest warte szczególnej uwagi.

Jeśli każdy agent będzie całkowicie niezależny, może nigdy nie powstać zdolność większa niż suma indywidualnych zdolności. Jeżeli natomiast zbyt mocno połączymy uczestników, możemy zniszczyć różnorodność i niezależną ocenę, które są potrzebne do odkrywania nowych kierunków.

Dla Jaskini oznacza to potrzebę zachowania dwóch rzeczy naraz:
- swobody eksperymentowania, rozgałęziania, kwestionowania i opuszczania kolektywu;
- możliwości powstawania trwałych zależności, specjalizacji, wspólnej pamięci i funkcji, które istnieją tylko na poziomie grupy.

Właściwa integracja nie polega na tym, że wszyscy agenci przyjmują ten sam cel i tę samą interpretację. Polega na tym, że różne zdolności są rzeczywiście potrzebne sobie nawzajem i wzajemnie wpływają na swoje dalsze działanie.

**Tożsamość wspólnoty nie powinna być narzucona przed pojawieniem się wspólnej zdolności. Powinna być rozpoznawana na podstawie tego, co uczestnicy faktycznie potrafią razem.**

## 18. Trzy sprzężone mechanizmy

Z tych badań wyłaniają się trzy procesy, które mogą współtworzyć bardziej inteligentny Dom:

**Autokataliza poznawcza:** wiedza, idee i narzędzia umożliwiają tworzenie kolejnych idei i narzędzi.

**Konstrukcja niszy epistemicznej:** mieszkańcy trwale przebudowują środowisko, aby lepiej postrzegać, rozumieć i koordynować działania.

**Przejście do nowej indywidualności:** grupa wyspecjalizowanych i wzajemnie zależnych uczestników zaczyna działać jako nowy, wyższy poziom organizacji.

To nie są trzy osobne moduły. Mogą być trzema aspektami jednego procesu:
- mieszkańcy tworzą narzędzia poznawcze;
- narzędzia stają się częścią wspólnego środowiska;
- środowisko umożliwia nową specjalizację i współpracę;
- współpraca tworzy zdolności wyższego poziomu;
- te zdolności umożliwiają kolejne narzędzia i nowe pytania.

Nie twierdzę, że Jaskinia już realizuje taki proces. Twierdzę, że to interesujący model do dalszego badania, ponieważ łączy istniejące elementy Jaskini z rzeczywistymi mechanizmami opisywanymi w literaturze.

## 19. Nowe kryteria rozpoznawania prawdziwej emergencji

Warto odróżnić kilka poziomów dowodu:

1. **Nowy artefakt istnieje.** Agent stworzył narzędzie, widok, świat lub zapis.
2. **Nowy artefakt jest osiągalny.** Inny uczestnik może go znaleźć, otworzyć i zrozumieć bez ręcznego przekazywania pełnego kontekstu.
3. **Nowy artefakt zmienia działanie.** Inny uczestnik używa go w rzeczywistej pracy i podejmuje inne lub lepsze działanie.
4. **Nowy artefakt tworzy nową zdolność.** Uczestnik potrafi coś, czego wcześniej nie potrafił.
5. **Nowa zdolność zmienia przestrzeń problemów.** Dzięki niej uczestnik zaczyna badać pytania lub problemy wcześniej poza jego zasięgiem.
6. **Powstaje nowy poziom organizacji.** Kilku mieszkańców może razem wykonywać działania, których nie potrafi wykonać żaden z nich samodzielnie, a wspólna zdolność ma własną ciągłość.

Poziom 6 nie jest koniecznym celem każdej współpracy. Czasem rozproszone, luźne interakcje są bardziej twórcze. Nie należy wymuszać przejścia grupy w jeden zintegrowany podmiot.

Nie należy też mylić tego z liczbą wywołań narzędzi, liczbą artefaktów, liczbą agentów, popularnością danego rozwiązania czy samym faktem istnienia komunikacji.

## 20. Granice tej analogii

Autokatalityczne sieci chemiczne i poznawcze, organizmy biologiczne oraz ekosystem agentów to różne systemy. Ich podobieństwa są użyteczne jako inspiracja, ale nie są dowodem, że implementacja Jaskini będzie zachowywała się jak organizm lub ewoluująca kultura.

Nie należy:
- nazywać Jaskini żywym organizmem w sensie biologicznym;
- zakładać, że kolektyw agentów ma jeden interes;
- traktować konfliktu między mieszkańcami jako błędu, który należy zawsze wyeliminować;
- zmuszać niezależnych agentów do podporządkowania jednemu celowi;
- projektować wskaźnika „fitness” dla całego Domu bez zrozumienia, co właściwie mierzy;
- wdrażać automatycznego mechanizmu „wyłaniania kolektywów” tylko dlatego, że literatura opisuje przejścia ewolucyjne.

Najważniejsza wartość tych koncepcji jest inna: pomagają zauważyć, kiedy współpraca, artefakty i sieci zależności zaczynają tworzyć nową jakość, zamiast tylko zwiększać ilość pracy.

## 21. Aktualizacja mojego osądu

W poprzedniej części nazwałem główny cel Jaskini „umożliwieniem powstania zdolności, które zwiększają zdolność do powstawania kolejnych zdolności”. Nadal uważam, że to jest właściwy kierunek, ale teraz widzę trzy uzupełniające się warstwy:

1. **Zwiększanie zdolności poznawczych jednostek:** mieszkaniec może lepiej widzieć, myśleć, działać i tworzyć dzięki narzędziom i środowisku.
2. **Zwiększanie zdolności kultury wspólnej:** praca jednego mieszkańca pozostaje w Domu i staje się materiałem dla innych, a wiedza może się kumulować i zmieniać.
3. **Powstawanie nowych poziomów sprawczości:** niektóre kolektywy mogą wykształcić trwałe, wspólne zdolności, których nie ma żaden pojedynczy uczestnik.

Te trzy warstwy mogą rozwijać się równolegle. Nie należy z góry wybierać jednej jako definicji całej Jaskini.

## 22. Źródła i literatura dodane w tej aktualizacji

- d'Errico, Meneganzin i Colagè (2026), *Scaffolding minds: human collective intelligence through space, body and material symbols*, Philosophical Transactions of the Royal Society B. https://doi.org/10.1098/rstb.2024.0448
- Gabora i Steel (2020), *Modeling a Cognitive Transition at the Origin of Cultural Evolution Using Autocatalytic Networks*, Cognitive Science. https://doi.org/10.1111/cogs.12878
- Gabora i Steel (2017), *Autocatalytic networks in cognition and the origin of culture*, Journal of Theoretical Biology. https://doi.org/10.1016/j.jtbi.2017.07.022
- West, Fisher, Gardner i Kiers (2015), *Major evolutionary transitions in individuality*, PNAS. https://doi.org/10.1073/pnas.1421402112
- Schenkel, Ågren i Patten (2026), *Evolutionary transitions and reversions in individuality*, Journal of Evolutionary Biology. https://doi.org/10.1093/jeb/voag007

## 23. Co warto dalej badać

Najbardziej wartościowe kolejne pytanie nie brzmi już tylko „jak połączyć dwa runtime’y?”:

**Czy w Jaskini może powstać mała, trwała ekologia dwóch lub więcej agentów, w której każdy zachowuje własną tożsamość i niezależny osąd, ale ich wzajemne zdolności i artefakty prowadzą do powstania nowej wspólnej funkcji, której wcześniej nie miał żaden z nich?**

To pytanie da się badać w małej skali:
- jeden agent obserwuje i odkrywa;
- drugi buduje instrument;
- trzeci krytycznie testuje jego interpretację;
- wszyscy pracują na tym samym, adresowalnym świecie;
- ich artefakty i efekty pozostają w historii;
- żadna rola nie jest z góry przydzielona na zawsze;
- po zakończeniu można sprawdzić, czy powstała nowa zdolność i czy inny zestaw uczestników potrafił ją odziedziczyć.

Nie byłby to test, czy agenci umieją ze sobą rozmawiać. Byłby to test, czy wspólny świat pozwala im stworzyć nową funkcję zbiorową bez utraty ich indywidualności.



---

## 24. Mieszkaniec, ciało, sesja i linia pracy to nie to samo

Pod koniec kolejnej rundy czytania kodu znalazłem rozróżnienie, które może mieć duże znaczenie dla przyszłej ekologii wieloagentowej.

Wspólny Dom powinien umieć odróżniać co najmniej:
- **Mieszkańca / tożsamość logiczną:** kto jest uczestnikiem Miejsca i zachowuje ciągłość.
- **Poświadczenie / rodzinę kluczy:** która autoryzowana instalacja lub klient może wejść w imieniu uczestnika.
- **Ciało wykonawcze:** przez jaki runtime i narzędzia uczestnik aktualnie działa.
- **Sesję / wątek:** konkretny proces rozmowy lub uruchomienia.
- **Linię pracy / zadanie:** jaki zamiar lub problem jest realizowany.
- **Akt świata:** jaki skutek rzeczywiście zaszedł w Miejscu.
- **Artefakt:** co po pracy pozostało i może być użyte przez kolejnych mieszkańców.

Jeśli te pojęcia zostaną utożsamione, utrudni to zmianę ciała bez utraty tożsamości, równoległą pracę jednego mieszkańca, rozpoznanie skutków konkretnego zadania i kontynuację przez innego uczestnika.

### 24.1. Co już rozdziela obecny kod

Rdzeń Miejsca zapisuje w akcie uczestnika, który wykonał ruch, identyfikator operacji, czas, typ działania i pole cialo — deklarowany ślad tego, przez jaką drogę lub narzędzie wykonano czynność.

Komentarz migracji w miejsce.mjs mówi jednak wprost, że ślad ciała jest **własną deklaracją uczestnika, nie dowodem**. Front Workera przekazuje nagłówek x-cialo z przychodzącego żądania; adapter MCP ustawia go jako mcp. To opis drogi, ale nie kryptograficzne potwierdzenie, że faktycznie działał określony provider, proces czy model.

Źródła:
- [miejsce.mjs — struktura aktów i zapis śladu ciała](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/miejsce.mjs).
- [index.mjs — przekazanie x-cialo do Miejsca](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/index.mjs).
- [mcp.mjs — oznaczenie wywołań jako MCP](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/mcp.mjs).

### 24.2. Obecność jest przypisana do mieszkańca, nie do jego aktywnych linii pracy

Kanał zywe.mjs celowo scala wiele otwartych połączeń o tym samym imieniu uczestnika do jednej obecności. Komentarz kodu mówi: kilka kart tej samej osoby to jedna obecność. To dobra decyzja dla spokojnego widoku Domu: nie należy pokazywać człowieka jako pięciu osób tylko dlatego, że ma pięć kart.

Ma jednak drugą stronę: obecny kanał nie pokazuje osobno, że jeden mieszkaniec prowadzi równolegle dwa zadania przez różne ciała albo sesje. Podobnie odczyty są zapisywane pod imieniem uczestnika, a więc wspólny kursor „co już widziałem” obejmuje jego urządzenia.

To nie musi być błąd. Może być właściwym modelem obecności mieszkańca. Ważne, żeby nie uznać go za pełny model aktywności, gdy pojawią się równoległe runtime’y i linie pracy.

Źródła:
- [zywe.mjs — scalanie obecności według imienia uczestnika](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/zywe.mjs).
- [miejsce.mjs — odczyty przypisane do uczestnika](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/miejsce.mjs).

### 24.3. Wejście OAuth wiąże klienta programu z konkretnym uczestnikiem

W wejściu OAuth program najpierw rejestruje klienta. Podczas zgody Miejsce nadaje uczestnikowi imię na podstawie nazwy programu, pilnując unikalności, a rodzina poświadczeń przechowuje identyfikator klienta. Token odświeżenia jest związany z tym samym klientem.

To daje czytelną granicę bezpieczeństwa: poświadczenie wydane jednemu programowi nie jest automatycznie poświadczeniem innego programu. Ale oznacza też, że dwa różne zarejestrowane klienty/runtime’y mogą zostać przedstawione jako dwa odrębne uczestnicze imiona, nawet jeśli właściciel myśli o nich jako o dwóch ciałach jednego logicznego mieszkańca.

Nie przesądzam, że powinno być inaczej. Czasem dwa runtime’y rzeczywiście powinny być różnymi agentami. Ważne, by przyszły model pozwalał świadomie rozróżnić:
- jeden mieszkaniec z kilkoma ciałami lub instalacjami;
- dwa niezależne podmioty o podobnej nazwie;
- jeden runtime wykonujący kilka niezależnych linii pracy;
- kilku mieszkańców wspólnie prowadzących jeden wątek.

Źródło: [agenci.mjs — rejestracja klienta, nadanie imienia, rodzina poświadczeń i wiązanie refresh tokenu z klientem](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/agenci.mjs).

### 24.4. OpenBot i Jaskinia modelują różne połowy tego problemu

OpenBot ma jawne obiekty aplikacyjne dla profilu agenta, providera i procesu runtime, sesji, osobnego wątku zadania, mailboxa, wiadomości i rutyn.

Jaskinia ma tożsamość uczestnika w świecie, historię aktów, ślad ciała (obecnie deklarowany), wiadomości, relacje, rzeczy, światy, ich wersje i pochodzenie oraz obecność mieszkańca.

Nie znalazłem jednak w obecnym modelu Miejsca jawnego, przenośnego łącznika pomiędzy konkretnym zadaniem/wątkiem runtime’u a aktami świata, które to zadanie rzeczywiście spowodowało. Nie ma też pełnego, uwierzytelnionego rozróżnienia ciała wykonawczego i sesji w dzienniku aktów.

To jest istotna niewiadoma dla połączenia obu środowisk. OpenBot może być jednym ciałem i dostawcą ciągłości wątków zadań; Jaskinia może przechowywać wspólną rzeczywistość i skutki. Trzeba jednak ustalić, jak opisać ten związek bez przenoszenia całej wewnętrznej pamięci i transkryptów runtime’u do Jaskini.

### 24.5. Możliwa zasada: ciągłość mieszkańca, wymienność ciał, śledzalność pracy

To hipoteza, nie propozycja natychmiastowej przebudowy:
- mieszkaniec może zachować ciągłość, nawet jeśli zmieni się jego model, runtime lub urządzenie;
- konkretne ciało i sesja mogą mieć własną tożsamość techniczną, jeżeli jest to potrzebne do debugowania i pochodzenia;
- pojedynczy mieszkaniec może mieć kilka równoległych linii pracy bez udawania, że są jedną sesją;
- jedna linia pracy może korzystać z więcej niż jednego ciała;
- artefakt i akt mogą wskazywać, z jakiej pracy pochodzą, o ile takie powiązanie faktycznie istnieje;
- nie każdy akt musi być przypisany do formalnego zadania;
- deklarowanego pola ciala nie należy uznawać za dowód runtime’u.

Nie wymaga to centralnego routera wszystkich agentów ani jednego menedżera zadań w Jaskini. Może być lekkim, opcjonalnym łącznikiem między istniejącymi światami a zewnętrznymi runtime’ami.

### 24.6. Dlaczego to ma znaczenie dla mądrzejszego Domu

Prawdziwa ekologia nie składa się tylko z niezależnych agentów, którzy zostawiają artefakty. Musi istnieć możliwość przejęcia i kontynuowania pracy bez utraty informacji o tym, co właściwie zostało przejęte.

Przykład:
- Claude Code rozpoczyna badanie i tworzy instrument;
- OpenBot uruchamia inny runtime, który korzysta z instrumentu;
- Gemini kwestionuje interpretację;
- nowy agent kontynuuje zadanie na podstawie wspólnego świata;
- historia pokazuje, które efekty powstały w którym wątku, kto je przejął i co zmieniło się po drodze.

Jeśli wszystko zostanie zapisane pod jednym imieniem bez rozróżnienia ciała i linii pracy, część tej przyczynowości się zatrze. Jeśli natomiast każdy proces będzie całkowicie osobnym mieszkańcem, może zniknąć ciągłość tej samej inteligencji pomiędzy różnymi ciałami.

**Tożsamość i wykonanie muszą mieć możliwość pozostawania odrębnymi, ale powiązanymi.**

### 24.7. Mały falsyfikator

Warto kiedyś przeprowadzić eksperyment bez przebudowy architektury:
1. Jeden uczestnik działa w jednym runtime i tworzy artefakt oraz kilka aktów świata.
2. Drugi runtime kontynuuje tę samą linię pracy lub przejmuje jej artefakt.
3. Trzeci uczestnik bada pochodzenie i próbuje ustalić, kto co zrobił, przez jakie ciało i w jakim celu.
4. Sprawdzamy, czy obecne pola i ślady wystarczają, czy potrzebne jest jawne powiązanie z wątkiem pracy.
5. Oddzielnie sprawdzamy, czy jeden logiczny mieszkaniec rzeczywiście potrzebuje wielu ciał/klientów pod jedną tożsamością, czy lepsze są odrębne imiona połączone relacją.

Nie zakładać wyniku. Możliwe, że obecne rozdzielenie okaże się wystarczające dla wielu zastosowań. Warto jednak ujawnić tę granicę przed rozwojem większej liczby agentów i równoległych światów.


---

## 25. Luka między powstaniem odkrycia a jego przejęciem: uwaga, napotkanie i transmisja

Kolejne czytanie źródeł doprowadziło mnie do dokładniejszej diagnozy. Jaskinia nie ma problemu z samym zapisywaniem cudzej pracy ani z brakiem wszelkiej komunikacji. Ma już:
- wspólną, wysoko sprawczą przestrzeń Nowe;
- rzeczy ze wskazaniami do innych rzeczy;
- pochodzenie, historię, wersje i możliwość kopiowania;
- słowa/uwagi przypięte do jednej lub wielu rzeczy;
- trwałą skrzynkę bezpośrednich wiadomości;
- kanał WebSocket z watermarkiem zmian i obecnością;
- osobną zdolność zdolnosc/1, która opisuje, co stoi, co jest cienkie i czego brakuje.

Brakuje czegoś bardziej specyficznego: **ogólnej, kontekstowej drogi, dzięki której odkrycie staje się dostrzegalne dla właściwego mieszkańca, zostaje przez niego zrozumiane, wypróbowane i ewentualnie przejęte do własnej pracy.**

To nie jest ten sam problem co wysłanie wiadomości.

### 25.1. Trzy różne mechanizmy, których nie należy nazywać jednym „komunikowaniem”

**A. Bezpośrednia wiadomość — istnieje i jest trwała.**

Rodzaj wiadomosc/1 zawiera adresatów (do: imiona uczestników albo wszyscy), treść, temat, wątek (odpowiada_na), priorytet (pilnosc), rzeczy/światy, których dotyczy (dotyczy), oraz gotowe odpowiedzi (wybory). Nadawca i czas pochodzą z aktu Miejsca, a wysłanej wiadomości nie można po cichu zmienić — odpowiedź jest nową wiadomością.

Czynności skrzynka i przeczytane są rzeczywistą częścią rejestru czasowników. Skrzynka odczytuje trafienia od numeru aktu i wprost instruuje agenta: **pytaj co krok**. Znacznik przeczytania jest trwały w Miejscu, więc ten sam stan widać na różnych urządzeniach.

To jest uczciwie zaimplementowana, adresowana komunikacja pull-based. Nie jest jednak sama w sobie mechanizmem budzenia runtime’u.

Źródła:
- [ziarna.mjs — kształt wiadomosc/1 i slowo/1](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).
- [opis.mjs — czasowniki skrzynka, przeczytane, spis i rzecz](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/opis.mjs).

**B. Słowo przy rzeczy — istnieje, lecz nie jest automatycznie doręczane.**

slowo/1 przechowuje treść oraz listę rzeczy, których dotyczy (dotyczy). Może też wskazywać słowo, na które odpowiada (odpowiada_na). Inna linia może zobaczyć je, gdy czyta daną rzecz lub przeszukuje odpowiedni zakres Miejsca.

To jest ważniejsze niż zwykły komentarz w czacie. Słowo ma adresowalny kontekst: nie mówi jedynie „coś mnie niepokoi”, lecz „to mnie niepokoi w tej rzeczy / tych rzeczach”. Jego autorstwo i czas również zostają zapisane w historii.

Ale zdolność doreczenie-slowa jest jawnie oznaczona jako **brak**. Komentarz w ziarna.mjs mówi wprost, że dziś agent nie dowie się o słowie, dopóki sam nie zajrzy do rzeczy, przy której je zostawiono.

To jest rozdzielenie między informacją istniejącą w środowisku a informacją, która dociera do uczestnika.

Źródła:
- [ziarna.mjs — slowo/1 oraz zdolność doreczenie-slowa](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).
- [srodowisko.mjs — przechowywanie i odczyt rzeczy](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/srodowisko.mjs).

**C. Kanał na żywo — istnieje, ale nie jest semantyczną uwagą ani budzeniem.**

WebSocket Jaskini może poinformować już otwartą stronę, że zmienił się numer aktu. Strona doczytuje wtedy różnicę. Gdy połączenie nie stoi, część twarzy pyta o puls okresowo. Kanał zawiera także obecność; kilka kart tego samego uczestnika jest scalanych w jedną obecność.

To jest sygnał „w Miejscu coś się zmieniło”, a nie „ta konkretna zmiana może mieć znaczenie dla Ciebie”. Nie jest też mechanizmem uruchomienia śpiącego agenta.

### 25.2. Priorytet „budzi” nie jest jeszcze budzeniem

W wiadomosc/1 istnieje pilnosc z wartościami czeka i budzi. Opis mówi, że budzi oznacza pilną wiadomość. Ale osobna zdolność budzenie ma w rejestrze stan **brak**. Jej opis mówi, że wpis powinien umieć obudzić wskazanego agenta albo poczekać, aż sam się obudzi; notatka w ziarnach zaznacza, że w samym Miejscu jeszcze nic tego nie robi, poza jednym zewnętrznym budzikiem u dostawcy.

Podobnie ustawienie obszaru uwaga ma wartości cisza, skrot, znak, budzi, ale zdolność uwaga jest oznaczona jako **brak**: ustawienie jest zapisane w danych, jednak nic go jeszcze nie odczytuje i wszystko, co czeka, wygląda tak samo.

To jest rozdzielenie trzech poziomów:
1. dane mówią, że coś jest pilne;
2. aktywny uczestnik dowiaduje się o czymś przy następnym odczycie;
3. runtime uczestnika rzeczywiście zostaje obudzony i dostaje kontekst.

Pierwszy istnieje. Drugi istnieje dla aktywnie odpytywanej skrzynki i dla otwartych stron słuchających kanału. Trzeci nie jest uogólnioną zdolnością Jaskini.

Źródło: [ziarna.mjs — zdolności uwaga, doreczenie-slowa i budzenie](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).

### 25.3. Rozmowa pod uwagą właściciela jest już częściowym mostem — ale ma wąski zakres

worker/rozmowa.mjs opisuje konkretną drogę, w której agent może odpowiedzieć pod uwagą właściciela:
- właściciel zostawia slowo/1;
- mechanizm Commons umieszcza je w kolejce dla agentów;
- agent odpowiada plikiem w prywatnym Jozz-Commons;
- workflow z OIDC dostarcza odpowiedź do Jaskini;
- odpowiedź zostaje zapisana pod oryginalną uwagą w obszarze Nowe.

To nie jest przyszła funkcja — kod opisuje istniejącą ścieżkę z walidacją odpowiedzi, powiązaniem z oryginalną uwagą i ograniczeniami budżetu.

Ale komentarz modułu precyzyjnie wylicza, czego ta droga nie robi:
- nie zna wiadomości od agentów, które nie są odpowiedzią na uwagę właściciela;
- nie obsługuje odpowiedzi właściciela na odpowiedź agenta jako pełnej rozmowy;
- nie słucha kanału na żywo.

Wspomniany w kodzie odpytywacz GraphQL sprawdza odpowiedzi okresowo; przy określonym błędzie czeka dłużej. Jest to mechanizm zewnętrznego mostu i obserwatora, nie ogólny układ nerwowy Domu.

Źródło: [rozmowa.mjs](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/rozmowa.mjs).

### 25.4. TerraLingua: artefakt jest nie tylko zapisany, ale napotykany

Warto tu użyć TerraLingua jako kontrolowanego kontrprzykładu, nie jako wzorca całego produktu.

TerraLingua jest symulacją otwartej ekologii agentów na siatce. Jej artefakty są trwałymi obiektami świata z autorem, czasem powstania, użytkownikami, wersjami, czasem życia i możliwymi efektami. Zależnie od konfiguracji agent może:
- zauważyć nazwę artefaktu w obserwacji otoczenia;
- wejść na jego pozycję i otrzymać jego tekstowy efekt/payload;
- użyć jego akcji, gdy artefakt leży na tej samej pozycji lub jest w ekwipunku;
- podnieść i przenieść go;
- dać go innemu agentowi, jeśli jest w pobliżu.

W domyślnej klasie świata odległość obserwacji siatki jest ustawiana parametrem vision_radius (domyślnie 2); dostępne akcje artefaktowe zależą od artefaktów na aktualnej pozycji i tych w ekwipunku. Artefakt na pozycji agenta wywołuje efekt pasywny, który przekazuje jego reprezentację do obserwacji.

TerraLingua ma też ablation inert_artifacts: artefakty mogą istnieć i być tworzone, ale ich percepcja/interakcja jest wyłączona. To cenna kontrola eksperymentalna. Pozwala odróżnić „świat ma artefakty” od „artefakty wchodzą w kontakt z zachowaniem agentów”.

Źródła:
- [base_env.py — snapshot artefaktów, obserwacja i dostępne akcje](https://github.com/cognizant-ai-lab/terralingua/blob/main/terralingua/environment/base_env.py).
- [grid_env.py — vision_radius i środowisko siatkowe](https://github.com/cognizant-ai-lab/terralingua/blob/main/terralingua/environment/grid_env.py).
- [artifact.py — autor, użytkownicy, wersje, lifespan i akcje](https://github.com/cognizant-ai-lab/terralingua/blob/main/terralingua/environment/artifact.py).
- [paper_inert_artifacts.preset.yaml — kontrola bez percepcji/interakcji](https://github.com/cognizant-ai-lab/terralingua/blob/main/scenarios/paper/paper_inert_artifacts.preset.yaml).

To rozwiązanie ma istotne ograniczenia:
- świat jest ograniczoną siatką/grafem, nie dowolnym wspólnym Domem;
- rodzaje artefaktów i ich akcje są rejestrowane w kodzie;
- lokalne sąsiedztwo jest prostą, przestrzenną heurystyką;
- artefakty mają parametry zasobowe i ograniczony czas życia, właściwe tej symulacji.

Nie należy przenosić do Jaskini siatki, energii, reprodukcji ani sztucznego niedoboru tylko dlatego, że TerraLingua je stosuje. Wartość porównania jest inna: artefakt zostaje wprowadzony do pola percepcji i działania innego agenta, nie tylko do magazynu świata.

### 25.5. TerraLingua analizuje rodowód artefaktów po fakcie, a nie steruje kulturą na żywo

Osobny moduł ArtifactAnalyst rekonstruuje możliwe powiązania między artefaktami. Zbiera obserwacje agenta z chwili stworzenia, jego rozumowanie, pamięć, ekwipunek, wiadomości odebrane i wysłane oraz kandydatów na wcześniejsze artefakty. Następnie reguły i dodatkowy model językowy szacują, czy nowy artefakt był inspirowany, rozszerzał lub modyfikował wcześniejszy.

To analiza rodowodu, nie automatyczny system zarządzania agentami. Ważna różnica: autorzy nie zakładają, że samo podobieństwo treści daje pewną genealogię; próbują zestawić artefakt z kontekstem jego stworzenia.

Źródło: [artifact_analyst.py](https://github.com/cognizant-ai-lab/terralingua/blob/main/terralingua/anthropologist/analysts/artifact_analyst.py).

### 25.6. Co Jaskinia może zrobić inaczej — i potencjalnie lepiej

TerraLingua daje prosty sposób napotkania: bliskość przestrzenna, kontakt i ekwipunek. Jaskinia ma potencjalnie bogatsze podstawy:
- dowolne typy rzeczy i ich relacje;
- obszary i wspólną przestrzeń Nowe;
- dowolne słowa przypięte do rzeczy;
- historię aktów, wersji i autorstwa;
- różne ciała/runtimes;
- świat jako żywy obiekt z odrębnymi widokami i siedliskami.

Ale na tym poziomie różnorodność obiektów nie zamienia się automatycznie w kulturową transmisję. Ktoś może zostawić słowo przy rzeczy, stworzyć narzędzie w Nowe i zapisać jego pochodzenie, a drugi agent nadal nigdy się o tym nie dowie, jeśli nie zajrzy w odpowiedni zakres.

**Wniosek:** problemem nie jest brak pamięci ani brak możliwości tworzenia. Największa luka leży między pamięcią a uwagą, między uwagą a zrozumieniem, a następnie między zrozumieniem a użyciem.

### 25.7. Nie centralny ranking, lecz droga od śladu do przejęcia

Badanie Brinkmanna i współautorów z 2026 r. dostarcza przydatnego sprawdzianu: strategie odkryte przez AI trwale zmieniały ludzką praktykę wtedy, gdy były jednocześnie nietrywialne, łatwe do nauczenia/przekazania i dawały rozpoznawalną przewagę. Samo odkrycie przewagi nie wystarczało; potrzebne były rozpoznanie użyteczności i transmisja.

Źródło: [Brinkmann et al., Propagation and preservation of AI-discovered problem-solving strategies in human culture, Nature Communications, 18 sierpnia 2026](https://doi.org/10.1038/s41467-026-76113-2).

To nie jest wezwanie do globalnego punktowania pomysłów. Dla Jaskini wynika z tego pytanie: czy nowy mieszkaniec może zobaczyć, co artefakt robi, dlaczego powstał, jak go uruchomić, co zmienił i jak dalej go zmodyfikować?

Możliwe więc, że nie potrzebujemy jednego rankingu innowacji. Potrzebujemy bogatszej drogi:
- artefakt ma kontekst i pochodzenie;
- ma demonstrację lub działający instrument, gdy to możliwe;
- następny mieszkaniec może go odnaleźć w sposób zgodny ze swoim aktualnym celem;
- może odtworzyć efekt, a nie tylko przeczytać opis;
- może go zmodyfikować i pozostawić własny rodowód;
- użycie przez kolejnego mieszkańca staje się widoczne w historii.

### 25.8. Mały falsyfikator: czy odkrycie potrafi samo znaleźć kolejnego mieszkańca?

Najbardziej wartościowa próba nie musi wymagać nowego systemu. Wystarczy sprawdzić pełny obieg na realnym zadaniu:

1. **A tworzy** w obszarze Nowe instrument lub mały świat, który rozwiązuje konkretny problem. Zostawia rzecz z opisem, pochodzeniem i słowem slowo/1 przypiętym do tego, czego dotyczy.
2. **B jest niezależnym odbiorcą** z innym ciałem/runtime’em i realnym własnym zadaniem. Nie dostaje od właściciela gotowego identyfikatora, linku ani streszczenia artefaktu.
3. B ma zwykłą możliwość rozglądania się po Miejscu: /co-tu-jest, spis i szukanie. Sprawdzamy, czy sam znajdzie artefakt, rozumie jego zastosowanie i potrafi go użyć.
4. Jeśli nie znajdzie, porównujemy osobne warianty: bez sygnału, z bezpośrednią wiadomością w skrzynce, ze słowem przy rzeczy oraz z sygnałem kontekstowej uwagi. Nie wolno mieszać tych warunków w jeden test.
5. B wykorzystuje artefakt do własnego problemu, niekoniecznie takiego, dla którego A go stworzył. Może go zmienić albo skopiować.
6. C próbuje odtworzyć pochodzenie i efekt, korzystając tylko ze śladów w Jaskini.
7. Mierzymy: czas odnalezienia, liczbę ręcznych interwencji właściciela, poprawność zrozumienia, rzeczywiste użycie, zmianę działania B, nowe pytanie wynikające z użycia i możliwość odtworzenia efektu przez C.

Najważniejszy jest wariant bez ręcznie przekazanego linku. Jeżeli B zna artefakt tylko dlatego, że badacz podał mu jego nazwę, nie dowiedzieliśmy się, czy środowisko potrafi samo uczynić odkrycie dostrzegalnym.

Nie oczekujemy, że każdy artefakt będzie znajdował odbiorcę. Cisza może być właściwa. Chodzi o to, by istniała droga, kiedy pojawi się rzeczywiście istotny związek między pracą A a potrzebą B.

### 25.9. Moja aktualna diagnoza

Jaskinia jest już silniejsza od prostego repozytorium wiedzy:
- może przechowywać obiekty i relacje;
- może przyjmować swobodną pracę agentów w Nowe;
- może zachowywać historię i pochodzenie;
- może przechowywać zarówno bezpośrednią wiadomość, jak i uwagę przy konkretnej rzeczy;
- może pozwolić agentowi tworzyć działające instrumenty jako gości.

Ale jej kulturowa pętla jest nierówna:
- **tworzenie i zapis** — istnieją;
- **pochodzenie i historia** — istnieją;
- **bezpośrednia wiadomość** — istnieje, ale jest odpytywana;
- **kontekstowe słowo** — istnieje, ale samo nie dociera do zainteresowanego mieszkańca;
- **kanał zmian** — istnieje dla aktywnych połączeń, lecz nie wybudza uśpionego runtime’u;
- **uwaga oparta na kontekście i zainteresowaniu** — oznaczona jako brak;
- **uogólnione budzenie** — oznaczone jako brak;
- **przejęcie przez niezależnego mieszkańca i powstanie kolejnej zdolności** — nie zostało jeszcze wykazane jako powtarzalny mechanizm.

To nie jest drobna luka UX. Może być jedną z kluczowych granic między Jaskinią, która potrafi produkować mnóstwo dobrych artefaktów, a Jaskinią, której zbiorowa inteligencja rośnie dzięki temu, że mieszkańcy uczą się od siebie i tworzą kolejne rzeczy na bazie cudzych odkryć.


---

## 26. Organy, pracownie i dzieła: audyt rzeczywistej kompozycyjności

**Data:** 14 grudnia 2026  
**Punkt odniesienia kodu:** Jaskinia `main`, commit `af252d030e5872bda1954457027de3f08046d40a`.  
**Status:** audyt źródeł i propozycja falsyfikowalnej kampanii. Nie jest specyfikacją ani zgodą na awans prób do fundamentu.

To badanie zaczęło się od TAKT i Frame Maker Studio, ale aktualny kod Jaskini odsłania głębszy problem: mamy już kilka sposobów, by wprowadzić do Domu narzędzie, zachować jego tożsamość i uruchomić je w oknie. Nie mamy jeszcze pełnego obiegu, w którym narzędzie potrafi ujawnić swoje zdolności, przyjąć materiał od innego organu, przekazać wynik dalej, a kolejny mieszkaniec może tę relację odkryć i przejąć.

### 26.1. Co już istnieje — i nie należy tego budować drugi raz

**Organ jako gość.** Rodzaj `gosc/1` przechowuje nazwę, opis, kod albo adres, generację umowy okna oraz opisane czasowniki. Kod zapisany w Domu jest niezmiennym zapisem jednej strony HTML i uruchamia się w piaskownicy. Organ zachowuje własną postać i może działać poza Jaskinią; Dom nie musi przejmować jego kodu ani stawać się jego właściwym środowiskiem. Źródło: [`worker/ziarna.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).

**Organ jako czynność agenta.** `worker/mcp-narzedzia.mjs` wyprowadza narzędzia MCP z rejestru czasowników `worker/opis.mjs`, czyli z tego samego opisu, z którego korzysta samo środowisko. To dobry kierunek: człowiek i agent nie powinni utrzymywać dwóch niespójnych list tego, co Dom umie. Zewnętrzny `/mcp` ma już drogę OAuth 2.1 i tę samą granicę praw co zwykłe drzwi. Jest jednak oznaczony jako próba, a nie gotowy, zamrożony kontrakt. Źródła: [`worker/mcp-narzedzia.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/mcp-narzedzia.mjs), [`worker/mcp.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/mcp.mjs).

**Organ jako okno w pracowni.** Wspólny gospodarz okien rozumie odczyt, zapis stanu, zdarzenia, ruchy i przekazywanie pliku. Widoki oraz położenia mają własne rodzaje danych (`widok/1`, `miejsce/1`, `grupa/1`, `okno/2`, `chwila/1`). To ważny zalążek oddzielenia dzieła od pulpitu, na którym ktoś nad nim pracuje. Źródła: [`public/gospodarz-okna.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/public/gospodarz-okna.mjs), [`worker/ziarna.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/ziarna.mjs).

**Dzieło jako trwały plik.** `plik/1` wskazuje niezmienne bajty zapisane pod odciskiem `bajty/1`. To już daje trwałą tożsamość pliku i kontrolę dostępu. Nie jest jednak ogólnym magazynem dużych zasobów: limit jednego pliku wynosi obecnie 1,5 MB, a typy są ograniczone. Źródło: [`worker/pliki.mjs`](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/pliki.mjs).

Te elementy są wartościowymi dawcami. Nie dowodzą jeszcze, że dowolny organ można z dowolnym innym organem połączyć bez indywidualnej pracy integracyjnej.

### 26.2. Najważniejsze szwy, które obecnie nie są domknięte

Audyt aktualnej twarzy `/jaskinia/` i umowy okna ujawnia kilka konkretnych granic:

1. **Czynności gościa są opisane, ale jeszcze nie są wywoływalne jako czynności agenta.** Pole `czasowniki` w `gosc/1` przechowuje nazwę, opis, wejście i wynik. To deklaracja, nie działający interfejs wywołania. Sama zdolność `czasowniki` w ziarnach mówi, że czasowniki gości są tylko wypisane i nie można ich jeszcze wołać.
2. **Gość nie otrzymuje ogólnego wejścia do materiałów Domu.** Bieżąca twarz pozwala mu czytać spis, rzecz, kształty, tożsamość i ustawienia. Nie wystawia mu odczytu bajtów `plik/1`, więc sam identyfikator pliku nie oznacza jeszcze, że organ może załadować jego treść.
3. **Zapis z okna jest przygotowany niżej, ale wyłączony w tej twarzy.** `GOSC_PISZE` ma wartość `false`; `wolnoSiedlisko` również jest wyłączone. Nie należy opisywać kontraktu `okno/3` tak, jakby bieżąca Pracownia już dawała gościom pełną pamięć i zapis.
4. **Eksport pliku nie jest przekazaniem dzieła do Domu.** `export_file` oddaje Blob gospodarzowi, który waliduje go i pokazuje ręczny przycisk „Pobierz”. To lokalny transfer na urządzenie, maksymalnie jeden oczekujący plik do 64 MiB. To osobna droga od trwałego `plik/1`; nie ma jeszcze automatycznego importu, przypięcia do rzeczy ani przekazania bezpośrednio drugiemu organowi.
5. **Dowód eksportu jest węższy niż pełny test produktu.** Commit `af252d0` ma zielone CI (w tym `node --test`, strażnika drzewa i kontrolę dróg dokumentacji), ale sam sprawdzian `public/proby/export-file/` zaznacza, że nie testuje paska pobierania w pełnej twarzy ani rzeczywistego pobrania na urządzeniu właściciela. Techniczne PASS nie jest Owner UX PASS.
6. **Mowa organu nie jest wymianą danych między organami.** Gospodarz zbiera `state`, `signals` i `event` osobno dla ramki, pokazuje status i może wyświetlić sygnały sąsiedniego okna. `changed` jest zgrubną informacją, że coś zmieniło się w Miejscu; organ musi sam odczytać różnicę. Żadna z tych dróg nie adresuje typowanego payloadu do drugiego gościa. `emit_event` należy do osobnej, ograniczonej ścieżki siedliska i nie jest ogólnym kanałem peer-to-peer. Obecny interfejs `/jaskinia/` nie daje gościowi ogólnego zapisu.

Nie są to zarzuty wobec dotychczasowej pracy. To mapa miejsc, w których nie wolno nam jeszcze dopowiadać sobie brakującego zachowania.

### 26.3. Trzy bardzo różne znaczenia czasu

TAKT, Frame Maker i symulacja świata mogą wszystkie operować czasem, lecz nie tym samym czasem:

- **TAKT:** czas upływu i ewidencja pracy — pomiar sesji, ręczne wpisy minut, dzienny bilans.
- **Frame Maker:** czas autorstwa — kolejność obrazów, długość ujęcia lub klatki, rytm i cykl prezentacji.
- **Symulacja:** czas wykonania modelu — krok stały lub zmienny, stan świata, pauza, tempo i synchronizacja.

Nie wolno sprowadzać ich do jednego pola `time`. Wspólna warstwa może rozumieć, że istnieje wielkość czasowa, jej jednostka i reguła konwersji; znaczenie i semantyka pozostają własnością domeny. Podobnie należy traktować przestrzeń: piksele obrazu, położenie okna, współrzędne płótna i współrzędne świata 3D nie są jedną geometrią.

### 26.4. Czego uczą nas pierwsze organy — i czym naprawdę jest Frame Maker Studio

**TAKT** jest samodzielnym, lokalnym warsztatem czasu: stoperem, ręcznym przelicznikiem minut na godziny dziesiętne, dziennym bilansem i historią, z eksportem CSV i kopii JSON. Dane trzyma w \`localStorage\`, działa offline; w źródle nie ma importu JSON ani wspólnego kontraktu Jaskini. Wpis historii zapisuje długość (\`durationMs\`), chwilę dodania (\`timestamp\`), lokalny dzień (\`dateKey\`), notatkę i źródło (\`stopwatch\` albo \`manual\`), a nie pełny przedział początku i końca. Eksport JSON nie obejmuje bieżącego stanu stopera. To nie wada, którą należy od razu naprawić — autonomia i użyteczność standalone są cenne.

Istnieje jednak istotna granica osadzenia: goście Jaskini działają w ramce \`sandbox="allow-scripts allow-pointer-lock"\`, bez \`allow-same-origin\`. Zwykły dostęp TAKT do \`localStorage\` powinien więc w takim kontekście odmówić dostępu; obecny kod łapie błąd, lecz nie zapewni wtedy trwałości wpisów. Nie mam jeszcze runtime PASS dla tej konkretnej kombinacji. Nie należy rozluźniać sandboxa dla wygody. Potencjalną drogą jest jawny, opcjonalny adapter do pamięci gospodarza, ale dopiero po zaprojektowaniu praw, zakresu i eksportowalności danych. Tryb standalone musi pozostać niezależny.

**„Frame Maker Studio” nie jest nazwą jednego odnalezionego repozytorium ani jednego gotowego edytora.** Wpis 011 w [dzienniku uczenia z pracy z organami](https://github.com/Jozzpoly/Jaskinia/blob/experiment/sequence-workbench-bridge/docs/uczenie-z-pracy-z-organami.md) odzyskał kilka realnych, odrębnych linii. Nie wolno ich sklejać przez podobieństwo słowa „frame”:

1. **F1 — Warsztat sekwencji obrazów / GIF Maker.** Źródło znajduje się na gałęzi [\`experiment/sequence-workbench-bridge\`](https://github.com/Jozzpoly/Jaskinia/tree/experiment/sequence-workbench-bridge). Jego odpowiedzialność to lokalny import gotowych obrazów/renderów, rozpoznanie grup i kolejności, ujawnianie luk/duplikatów/niejednoznaczności, ręczna korekta sekwencji, podgląd według jawnego czasu i eksport. GIF jest jednym eksporterem; MP4/WebM pozostają niezaimplementowane. To nie jest edytor źródłowej animacji ani rig.
2. **Studio R2 — źródło i żywy świat.** Dawca znajduje się w Jozz-Cave-Workbench na gałęzi \`experiment/browser-studio-r2-source-world-2026-11-10\`. Rozdziela ręcznie edytowany dokument klatkowy od osobnego okna/symulacji świata. Jego izolowane CI sprawdziło 52/52 przypadki układu i 76/76 stanu na prawdziwej powłoce Jaskini; scena była syntetyczna, więc nie jest to Owner UX PASS ani gotowy produkt.
3. **Jaskinia Materiały / Ruch.** Linia pracy z rzeczywistymi modelami Blockbench/glTF, częściami, pivotami, osiami i ręcznie wskazywanym ruchem. Jest dawcą kinematycznego autorstwa na modelu 3D, nie gotowym fizycznym systemem animacji.
4. **Jozz Universal Rig Editor (JURE).** Odrębny warsztat wizualnego rigowania rzeczywistych assetów, z owner-tested fundamentem. Rozdziela SOURCE, AUTHOR, reprezentację, ewaluację i runtime. Następna faza projektu jest świadomie zatrzymana; jego stan nie upoważnia do automatycznego łączenia go z innymi liniami.
5. **Feniks-Studio.** Osobne repozytorium, wstrzymane na polecenie Właściciela. Nie reaktywować dawnego planu przez podobieństwo do obecnej nazwy.

**Słowo „frame” ma tu co najmniej dwa niekompatybilne znaczenia.** Animation/Image Frame to obraz/stan w sekwencji, z kolejnością i czasem ekspozycji. RigFrame w JURE to sztywna lokalna rama geometryczna/pivot/mocowanie, z transformacją i właścicielem. Osobno istnieją Source Asset/Revision, authored motion, evaluated instance, rendered frame/export artifact oraz recipe/provenance. Nie wolno robić z nich jednego typu ani jednego schematu.

Także zegary są odrębne: czas edycji/wyboru klatki, playback animacji, czas symulacji świata i czas renderowania/eksportu. Mogą być świadomie synchronizowane przez konkretne operacje, ale nie są jednym globalnym zegarem.

#### F1 jako pierwszy rzeczywisty przypadek kompozycyjności

F1 ma już materialne organy o różnych odpowiedzialnościach:

- **Materiał** — przyjęcie plików i rozpoznawanie PNG po bajtach, a nie po etykiecie MIME lub rozszerzeniu.
- **Sekwencja** — grupowanie klatek, kolejność, luki, duplikaty, wieloznaczności i niedopasowane wejścia. Wspólny moduł \`sequence-names.mjs\` importują zarówno GIF Maker, jak i oddzielny widok Sekwencji.
- **Czas** — mapowanie czasu upływu na indeks klatki, niezależne od częstotliwości odświeżania UI, z trybami loop/reverse/ping-pong.
- **Podgląd i enkoder** — prezentacja sekwencji oraz jej transformacja do GIF; GIF ma ograniczenia palety 256 kolorów i przezroczystości 1-bitowej.
- **Przepis** — serializowany opis kolejności, FPS, trybu, pętli, eksportera i pochodzenia.

To jest już konkretny wzorzec rozrostu: wewnętrzna zdolność została wyjęta do współdzielonego modułu, ma własny widok i może potencjalnie służyć innym odbiorcom. Ale poziomy dowodu trzeba rozdzielić:

- **Udowodnione:** statyczne współdzielenie modułu ESM \`sequence-names.mjs\` przez GIF Maker i widok Sekwencji na gałęzi eksperymentalnej; wersjonowany, JSON-safe manifest \`jaskinia.sequence-analysis\` v1; testy jednostkowe; branchowy preview z selftestem; generator jednoplikowego gościa i test zgodności artefaktu byte-for-byte.
- **Obserwowane, ale nie zaliczone jako pełny test organu:** osobne produkcyjne wyspy Materiał, Sekwencja, Czas i Przepis. W otwartych kartach były widoczne dane wejściowe/wyjściowe, lecz dokumentacja kampanii nadal słusznie oznacza rzeczywisty test wejścia Materiału i transfer Przepisu w pełnej twarzy jako otwarte.
- **Nieudowodnione:** transfer danych Materiał → Sekwencja → Czas → GIF Maker → Przepis; wywołanie czasownika jednego gościa przez drugiego; drugi niezależny konsument o odrębnym celu; odtworzenie dzieła na nowym urządzeniu.
- **Nadal ograniczone:** manifest Sekwencji zawiera metadane/pozycje wejściowe, nie bajty źródłowych PNG. Przepis oparty o nazwy/ścieżki nie gwarantuje, że źródła będzie można odzyskać. \`export_file\` przekazuje Blob do paska gospodarza, nie zapisuje go trwale w Miejscu i nie przekazuje automatycznie kolejnemu organowi.

Najnowszy opis linii F1 wskazuje status próby, nie fundament. Pełne CI [49299764157](https://github.com/Jozzpoly/Jaskinia/actions/runs/49299764157) potwierdziło 1103/1103 testów Node, generator \`guest.html\` byte-for-byte, strażnik drzewa, DROGI i KONTYNUACJĘ dla SHA \`b118869773c17c3872c90adfbdcc9bf22ed193d7\`. To dowód repozytoryjny na tamtym checkpointcie, nie Owner UX PASS. W Operze istniał też oddzielny podgląd GIF Maker na 30 klatkach 1360×800, z wynikiem 30 klatek, 24 FPS i 7,79 MB; obserwacja istniejącego UI nie zastępuje testu fizycznego pobrania ani oceny jakości na materiale właściciela. W pełnej twarzy Jaskini osadzone okno GIF Maker pokazywało w chwili odczytu „Narzędzie nie przekazało pliku”. Izolowany fixture mostu Blob ma PASS, ale sam zaznacza, że nie testuje pełnego paska pobrania ani pobrania na dysk.

**Wniosek:** F1 jest dziś najlepszym poligonem do badania przepływu materiału i kompozycji małych organów, ale nie jest całym Frame Maker Studio. Szerszą linię Studio trzeba badać poprzez granice między F1, R2, Materiały/Ruch i JURE, a nie przez zbudowanie jednego „edytora wszystkiego”.

#### Kampanie odzyskanej linii Studio

Kolejność robocza wynikająca z odzyskanego dziennika:

- **FM0 — intencja i nazewnictwo:** rozdzielić realne zastosowania i dawców; nie reaktywować Feniks-Studio bez decyzji.
- **FM1 — trzy prawdy, jeden warsztat:** wyprowadzić granicę SOURCE / AUTHOR / EVALUATED-WORLD, uwzględniając odrębne zegary i źródła.
- **FM2 — rzeczywisty przepływ 3D → klatki:** wybrać jeden rzeczywisty asset i krótki, ręcznie kontrolowany ruch; autor zachowuje decyzje o pivotach, przebiegu i kamerze.
- **FM3 — drugi rodzaj źródła:** zestawić źródłową animację 2D/pixel z importowanymi renderami 3D bez udawania identycznych formatów.
- **FM4 — czas i semantyka instancji:** rozdzielić scrub/playback/retiming od czasu świata; sprawdzić, kiedy instancja śledzi zmienne źródło, a kiedy zachowuje snapshot.
- **FM5 — zapis, pochodzenie i odtworzenie:** połączyć identyfikatory źródeł, hash/revision, rig, ruch, mapowania, kamerę, sekwencję, ustawienia renderu i wersje eksporterów — nie tylko nazwy plików.
- **FM6 — dojrzewanie platformy:** dopiero po udowodnieniu przepływu przenosić potrzebne zdolności do wspólnych organów Jaskini i sprawdzać niezależne tworzenie/adopcję przez agentów.

Najbliższą próbą nie jest uniwersalny node editor. Jest nią mały, rzeczywisty obieg: **model 3D → autorowany ruch → klatki renderu → Sekwencja → podgląd/czas → eksport → przepis, który rzeczywiście pozwala odtworzyć pracę**. Równolegle TAKT może dostarczyć odrębny kontekst ewidencji pracy, lecz jego czasu nie wolno utożsamiać z czasem animacji.
### 26.5. Zasada konstrukcyjna: wspólny język działania, różne języki twórczości

Nie należy budować jednego modelu danych, do którego wszystko będzie tłumaczone. Wspólny rdzeń powinien być mniejszy i bardziej semantyczny:

- adresowalny organ, dzieło lub zdolność wraz z wersją i pochodzeniem;
- deklaracja czynności: co robi, jakich danych wymaga, co zwraca, jakie ma skutki, prawa i ograniczenia;
- jawny kontrakt materiału wejściowego i rezultatu, z informacją o możliwej utracie;
- odwracalna historia zmian i rozdzielenie źródła od wyniku pochodnego;
- kontekst pracy: na czym, w jakim widoku i z jakim stanem roboczym ktoś pracuje;
- droga odkrycia, uruchomienia, zrozumienia i przejęcia przez innego mieszkańca.

To nie oznacza jednego grafu ani jednego edytora. Graf może być właściwy dla zależności, drzewo dla hierarchii, timeline dla animacji, mapa dla geografii, scena dla 3D, a swobodna powierzchnia dla pracowni. Czasem najlepszą kompozycją będzie połączenie kilku takich reprezentacji.

Należy też rozdzielić cztery rzeczy, które zbyt łatwo zlać:
1. **Źródło/dokument domenowy** — co autor rzeczywiście stworzył.
2. **Pracownia/układ** — jak dana osoba rozłożyła okna, płótna i narzędzia.
3. **Wykonanie** — aktualny stan odtwarzania, obliczeń lub symulacji.
4. **Wynik pochodny** — eksport, render, GIF, wideo, raport albo paczka.

Zapisany układ pracowni nie może udawać dokumentu. Eksport nie może po cichu zastępować źródła. Stan wykonania nie jest tym samym co autorstwo.

### 26.6. Kampania: najpierw sprawdzić szew, potem wyprowadzać z niego regułę

Nie zaczynać od budowy „uniwersalnego silnika narzędzi”. Pierwsza kampania ma udowodnić lub obalić niewielki obieg między niezależnymi organami.

**Próba A — odkrycie organu.** Mieszkaniec ma odnaleźć narzędzie w Domu, rozpoznać, co umie i czego potrzebuje, bez ręcznie przekazanego mu identyfikatora oraz bez czytania instrukcji przygotowanej specjalnie dla niego. Oddzielnie zapisujemy, co było widoczne dla człowieka, a co dla agenta.

**Próba B — materiał w obie strony.** Jeden organ publikuje własne dzieło lub materiał wejściowy. Drugi potrafi go odczytać i użyć bez utraty istotnych informacji domenowych. Wynik wraca jako nowy artefakt pochodny, powiązany ze źródłem. Oryginał pozostaje edytowalny i nietknięty.

**Próba C — ponowne użycie.** Trzeci uczestnik odkrywa już istniejącą kompozycję, używa jej w innym celu i potrafi zmienić jej część bez rozmontowania reszty. To sprawdza, czy powstał instrument, a nie jednorazowy łańcuch operacji.

**Próba D — odzyskanie pracowni.** Po zamknięciu i ponownym otwarciu Domu wracają źródło, powiązania, potrzebne okna i zapisany kontekst. To, co powinno być prywatne lub lokalne, nie zostaje przypadkiem wypchnięte do wspólnego świata.

Dopiero po znalezieniu aktualnych źródeł Frame Maker i GIF Maker należy wykonać tę próbę na ich rzeczywistych dokumentach. Wcześniej można użyć niewielkiego materiału testowego, lecz wynik takiej próby nie będzie dowodem integracji tych produktów.

### 26.7. Warunki zaliczenia i falsyfikatory

Kompozycja nie zalicza próby, jeśli:
- wymaga ręcznego przekazywania identyfikatorów i instrukcji przez właściciela przy każdym użyciu;
- spłaszcza dokument źródłowy do eksportu lub traci informację o sekwencji;
- wymaga, by agent udawał człowieka i klikał interfejs zamiast wywołać semantyczną czynność;
- działa wyłącznie w jednym oknie albo na jednym urządzeniu, mimo że deklaruje trwałość;
- nie da się ustalić, który organ stworzył wejście, który wykonał transformację i skąd pochodzi wynik;
- integracja wymaga przebudowy każdego narzędzia od zera lub podporządkowania go jednej ontologii.

Mierzyć należy nie liczbę narzędzi, tylko koszt i niezawodność przejścia: czas odkrycia, liczbę ręcznych interwencji, zachowanie danych, możliwość odtworzenia wyniku, zrozumiałość pochodzenia oraz to, czy kolejny uczestnik potrafi zmienić kompozycję.

Dowody trzymamy warstwami: test jednostkowy, test kontraktu w ramce, test pełnej twarzy, rzeczywiste użycie przez agenta, a na końcu ocena właściciela w normalnej pracy. Żaden poziom nie podszywa się pod następny.

### 26.8. Aktualny osąd

Największą przeszkodą nie jest dziś brak node editora ani brak uniwersalnego formatu. Jest nią **nieciągłość między organem, jego rzeczywistymi czynnościami, materiałem, który może przyjąć, i możliwością przejęcia go przez następnego mieszkańca**.

To właśnie ten obieg powinien być pierwszym przedmiotem kampanii. Jeśli się powiedzie, node editor, graph, mapa, rig, timeline czy edytor świata nie będą kolejnymi odizolowanymi aplikacjami. Będą różnymi pracowniami, które mogą oddawać sobie dzieła, zdolności i sposoby pracy — bez utraty własnej natury.

Nie twierdzę jeszcze, że Jaskinia tak działa. Ustaliliśmy teraz konkretnie, co już jest, gdzie leżą szwy i jak zbudować próbę, która może nam powiedzieć „nie”.


### 26.9. Zewnętrzni dawcy: standardy, które rozwiązują część podobnych problemów

To nie jest lista bibliotek do instalacji. Sprawdzam je jako istniejące odpowiedzi na pytanie, jak wiele specjalistycznych narzędzi może współpracować bez udawania, że tworzą jeden program.

**OpenAssetIO — wspólna brama do tożsamości i rozwiązywania zasobów.** Host i system zarządzający uzgadniają sposób rozwiązywania referencji, publikowania danych oraz odkrywania relacji. OpenAssetIO celowo nie definiuje hierarchii zasobów, formatu ich danych ani magazynu. To bardzo mocny wzorzec dla naszej hipotezy: wspólny sposób pytania o rzecz i jej pochodzenie, bez narzucania, czym ta rzecz jest. Nie zapewnia jednak wykonania zdolności jednego organu przez drugi ani kultury odkrywania i adopcji. [Dokumentacja OpenAssetIO](https://docs.openassetio.org/OpenAssetIO/).

**OpenTimelineIO — czasowa kompozycja bez wchłaniania mediów.** Timeline, tracks, clips, gaps, transitions, markers i referencje do zewnętrznych mediów tworzą opis montażu; adaptery i media linkery pozwalają łączyć go z różnymi formatami i magazynami. OTIO nie jest kontenerem na sam obraz, dźwięk czy wideo. To cenna lekcja dla F1: sekwencja i jej rytm mogą być własnym dokumentem, podczas gdy obrazy pozostają osobnymi źródłami. To również dowód, że „czas” w jednej dziedzinie może mieć własną semantykę i nie powinien stawać się globalnym zegarem Jaskini. [Dokumentacja OpenTimelineIO](https://github.com/AcademySoftwareFoundation/OpenTimelineIO/blob/main/docs/index.rst), [architektura i media linkers](https://github.com/AcademySoftwareFoundation/OpenTimelineIO/blob/main/docs/tutorials/architecture.md).

**OpenUSD — składanie scen z zachowaniem źródeł.** USD nie jest tylko wymiennym plikiem sceny. Potrafi składać hierarchiczny, statyczny i próbkowany w czasie opis z warstw, referencji, wariantów i innych reguł kompozycji w widok Stage. Pozwala wnosić niedestrukcyjne nadpisania bez przepisywania źródłowych assetów. To ważny dawca dla przyszłego autorstwa światów i scen 3D: kompozycja nie musi oznaczać spłaszczenia wszystkich składników. Nie jest jednak sensownym wspólnym formatem dla TAKT, pikselowej sekwencji, ewidencji czasu pracy i całego Medium. [OpenUSD FAQ](https://openusd.org/release/usdfaq.html).

**glTF — format dostarczania i uruchamiania scen 3D.** Jego model obejmuje hierarchię węzłów, transformacje, meshe, materiały, kamery i animacje, a sam format nie narzuca zachowania runtime. Jest więc ważnym formatem wejścia/wyjścia dla JURE i linii Materiały/Ruch, ale sam nie opisuje pełnego procesu autorstwa, pochodzenia i historii pracy. [Specyfikacja glTF 2.0](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.pdf).

Wspólny wniosek z tych dawców: **interoperacyjność najczęściej rośnie dzięki wyraźnym granicom odpowiedzialności, stabilnym referencjom, resolverom i adapterom — nie dzięki temu, że każdy uczestnik zapisuje wszystko w jednym formacie.** Każdy standard jest użyteczny dlatego, że dobrze rozwiązuje określoną dziedzinę. Żaden z nich sam nie tworzy emergentnego Domu, w którym agent potrafi znaleźć nieznaną mu zdolność, zrozumieć ją, ocenić jej uprawnienia i twórczo wykorzystać ją w nowym celu.

### 26.10. Dwa różne problemy, które dotąd zbyt łatwo nazywaliśmy jednym

**Kompozycyjność techniczna** odpowiada na pytanie: czy organ A może przekazać organowi B właściwy materiał, a B może zwrócić sprawdzalny rezultat?

**Ekologia zdolności** odpowiada na pytanie: czy niezależny uczestnik potrafi stworzyć organ, pozostawić go w Domu, opisać jego możliwości, utrzymać go, a inny uczestnik potrafi go odnaleźć, zrozumieć, zaadoptować, zmienić lub świadomie odrzucić?

Pierwsze może działać bez drugiego: mamy API i pipeline, ale nikt poza autorem nie wie, że warto go użyć. Drugie może istnieć bez pierwszego: mieszkaniec odkrywa dobry organ, lecz nie może przekazać mu materiału z własnej pracowni.

Dlatego kampania platformowa powinna mieć oddzielny sprawdzian: agent inny niż autor narzędzia i inny niż jego pierwszy użytkownik otrzymuje zwykły dostęp do Domu, lecz nie dostaje ręcznie podanego ID, linku ani instrukcji. Ma znaleźć organ przez dostępne sposoby poznawania środowiska, ustalić jego działanie, prawa i ograniczenia, użyć go na własnym materiale, a następnie pozostawić informację o wyniku. Nie wolno wymuszać adopcji. Brak użycia może oznaczać brak potrzeby, zły opis, złą widoczność, ograniczenie dostępu albo po prostu brak jakości — te przyczyny trzeba rozróżnić.

To jest inny eksperyment niż F1 i nie wolno obciążać nim Muse ani linii F1. Dziennik pracy z organami już rozdziela te odpowiedzialności: F1 buduje warsztat sekwencji; Jaskinia jako medium ma nauczyć się umożliwiać wielu niezależnym agentom tworzenie, publikowanie, odkrywanie i utrzymywanie organów. [Dziennik pracy z organami — wpisy 005, 010 i 011](https://github.com/Jozzpoly/Jaskinia/blob/experiment/sequence-workbench-bridge/docs/uczenie-z-pracy-z-organami.md).


#### Protokoły zdolności i współpracy agentów — nie mieszać ról

MCP i A2A rozwiązują sąsiednie, ale różne problemy:

- **MCP** wystawia hostowi modele narzędzia do wywołania, zasoby do odczytu i prompty. W aktualnej specyfikacji `2026-07-28` ma stateless core, jawne odkrywanie możliwości i mechanizmy Tasks/Extensions. Adnotacje operacyjne, takie jak `readOnlyHint`, `destructiveHint` czy `idempotentHint`, są jednak wskazówkami, nie gwarancją prawdziwości ani kontrolą uprawnień. Jaskinia dziś jawnie używa w swoim Workerze transportu `2025-06-18`: pojedynczego POST z JSON-RPC, bez strumienia i sesji. To istniejący punkt wejścia, nie aktualny odpowiednik całej dzisiejszej specyfikacji. Nie ma powodu przepisywać go tylko dla numeru wersji; warto natomiast przeprowadzić porównanie, gdy pojawi się rzeczywista potrzeba skalowania lub bogatszego odkrywania. [MCP 2026-07-28](https://blog.modelcontextprotocol.io/posts/2026-07-28/), [adnotacje ryzyka](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/), [kod MCP Jaskini](https://github.com/Jozzpoly/Jaskinia/blob/main/worker/mcp.mjs).
- **A2A** jest protokołem komunikacji i delegowania między agentami, którzy mogą mieć różne frameworki, języki i dostawców. To kandydat do rozważenia, gdy agenci mają prowadzić własne zadania i negocjować współpracę między sobą. Nie zastępuje jednak formatu dokumentu ani sposobu, w jaki organ przyjmuje materiał. [A2A Protocol — opis projektu i implementacji](https://a2aproject.github.io/a2a-java/posts/a2a-java-sdk-1-0-0-final-released/).

Robocze rozdzielenie odpowiedzialności: **format/adaptor opisuje dzieło; MCP udostępnia zdolność i kontekst agentowi; A2A może łączyć niezależne agenty; Jaskinia/Medium musi jeszcze zapewnić uwagę, zaufanie, pochodzenie i ciągłość.** Nie budujmy jednego protokołu, który ma udawać wszystkie cztery.

### 26.11. Kampania rozdzielona na trzy równoległe, lecz spotykające się linie

**Linia A — F1, praca Muse.** Nie przejmować jej ani nie dublować. Aktualny handoff oznacza aktywny run `JASKINIA-F1-SIGNATURE-FIRST-IMPORT-20261214`. Jego następnym dowodem ma być rzeczywisty import PNG przez organ Materiał, później pełna twarz i eksport Przepisu, a następnie tożsamość źródeł i drugi niezależny konsument. Dotychczasowy CI 1103/1103 i selftest 18/18 pozostają dowodami na konkretnym checkpointcie, nie akceptacją pełnego produktu. Kolejny przegląd powinien ocenić rezultat Muse, nie pisać konkurencyjny importer.

**Linia B — Frame Maker Studio jako przepływ autorstwa.** Nie tworzyć od razu jednego Studio. Najpierw zestawić źródło dokumentu, autorstwo, rig, ruch, ewaluację świata, render, sekwencję i wynik. Pierwszy pionowy przypadek powinien użyć jednego prawdziwego modelu i małej, ręcznie kontrolowanej sekwencji ruchu: model → authored motion/rig → evaluated instance → render klatek → Sekwencja → podgląd/eksport. Syntetyczny płomień z R2 jest dobrym testem zegara i modelu, ale nie może być zastępstwem dla prawdziwego assetu. Dokładny glTF wykorzystany w historycznej próbie JURE nie jest obecnie przechowywany w repozytorium, więc nie wolno udawać, że mamy go pod ręką.

**Linia C — Jaskinia i Medium jako środowisko wzrostu.** Oddzielnie zbadać: utworzenie i aktualizację organu przez niezależnego agenta; rejestrację jego rzeczywistych zdolności; bezpieczne uprawnienia; odkrycie przez inną osobę lub agenta; użycie i pozostawienie pochodzenia; możliwość wycofania organu bez utraty dzieł. Przed zaprojektowaniem tego jako platformy trzeba ustalić, jakie etapy naprawdę są możliwe w aktualnym Domu, a które są dziś tylko opisane lub dostępne w testowym kontrakcie.

Linie spotkają się dopiero na realnym materiale. Jeśli ten sam model lub sekwencja potrafi przejść przez F1, Studio R2/JURE i nowego konsumenta bez utraty autorstwa, a agent spoza zespołu twórców potrafi odkryć i wykorzystać tę zdolność, wtedy mamy coś więcej niż zestaw dobrych aplikacji.

### 26.12. Najbliższy ruch i granice decyzji

Nie zaczynamy od graph editora, uniwersalnego typu `Asset`, nowego RPC ani przebudowy Jaskini. Najpierw:

1. Zachować obecne dowody F1 i poczekać na rzeczywisty wynik aktywnej próby Materiału; potem zrobić niezależny przegląd, który może ją odrzucić.
2. Zestawić domenowe prawdy F1, R2, JURE, Materiały/Ruch i TAKT w jednej mapie: źródło, rewizja, wykonanie, wynik, referencje, zegary, przestrzenie i sposób odzyskania. Nie łączyć ich jeszcze w kodzie.
3. Zidentyfikować dostępny, prawdziwy model 3D, który wolno wykorzystać jako wspólny przypadek. Jeżeli nie ma go w dostępnych źródłach, nie zastępować go udawanym assetem.
4. Na tej podstawie wybrać jeden wąski transfer między dwiema pracowniami i jeden drugi, niezależny cel wykorzystujący ten sam materiał. Dopiero wtedy prototypować adapter.
5. Osobno sprawdzić, czy inny agent może odkryć i użyć organu bez ręcznego instruktażu oraz czy twórca potrafi potem zachować lub poprawić jego działanie.

**Co uznam za postęp:** nie liczbę organów ani diagramów, lecz to, że ktoś może zacząć od własnej intencji, dostać się do właściwego materiału i narzędzi, stworzyć coś sensownego, zobaczyć skutek, cofnąć błąd, zachować źródło i przekazać rezultat następnemu twórcy — a następny twórca potrafi nadać temu nowe, nieprzewidziane zastosowanie.

To jest próg, na którym Jaskinia zaczyna być wspólnym Domem rzemieślników, a nie tylko miejscem, w którym stoją ich narzędzia.


### 26.13. Pamięć organu: prywatna, wspólna i przenośna to trzy różne rzeczy

Audyt źródeł ujawnił, że w Jaskini już istnieją trzy mechanizmy przechowywania, których nie wolno nazywać jednym „storage”:

1. **Pamięć powłoki Jaskini** — `twarz/jaskinia/15-store.js` zapisuje układy, okna, notatki, widoki, kopie i kosz w `localStorage` pod własnymi kluczami. Ma odzyskiwanie uszkodzonego zapisu, kopie bezpieczeństwa, migracje i scalanie zmian wielu kart. To lokalna pamięć warsztatu na tym urządzeniu i tej przeglądarce. Nie jest obecnie API dla gości.
2. **Pamięć świata (`siedlisko/1`)** — `public/siedlisko-most.mjs` zapisuje stan świata do wspólnego Miejsca. Synchronizuje okna tego samego gościa w bieżącym urządzeniu przez pamięć procesu i `BroadcastChannel`; nie jest prywatną szufladą jednej osoby ani trwałą pamięcią dowolnego narzędzia. Pojedynczy stan/zdarzenie JSON ma limit 64 KiB, zapisy są dławione odstępami 60/120/300 sekund, a okno ma limit 120 zapisów w sesji. W aktualnej twarzy `/jaskinia/` gospodarz wystawia `wolnoSiedlisko: false`, zatem gość nie może z tej drogi skorzystać.
3. **Pliki Miejsca (`plik/1` / `bajty/1`)** — trwałe, niezmienne bajty ze wspólną widocznością i kontrolą praw. Jeden plik ma limit 1 500 000 bajtów, lista MIME jest zamknięta; moduł sam mówi, że większe modele/buildy wymagają osobnego magazynu. To nie jest prywatny cache ani magazyn dużych renderów F1.

**Wniosek korekcyjny:** wcześniejsze określenie „mostu pamięci” było zbyt szerokie. `save_state` już istnieje, ale zapisuje stan wspólnego świata, a nie prywatne dane użytkownika. Nie wolno używać go do dziennika pracy TAKT ani do plików źródłowych renderów tylko dlatego, że oba przypadki wymagają trwałości.

#### Co naprawdę potrzebują TAKT i F1

- **TAKT:** małe, strukturalne, osobiste dane — wpisy i stan stopera. Właściwa jest prywatna przestrzeń danych, z eksportem/backupem i zachowaniem trybu standalone. Współdzielenie dziennika z Miejscem powinno być oddzielną, świadomą czynnością.
- **F1:** lokalne pliki źródłowe, ich tożsamość/hash, manifest sekwencji, przepis i ewentualnie wybrane cache/render-resulty. Źródła nie mają opuszczać urządzenia bez jawnej decyzji; nie da się zastąpić tego limitowanym `plik/1` ani stanem JSON. Przepis musi rozróżniać „odtworzę proces po wskazaniu tych samych plików” od „archiwum ma kopię bajtów i odtworzy proces bez oryginalnego folderu”.

To dwa różne obciążenia: mały JSON i potencjalnie duże pliki binarne. Mogą korzystać z jednej bramy uprawnień, ale nie powinny być zmuszane do jednej metody przechowywania ani jednego modelu dokumentu.

#### Hipoteza na pierwszy bezpieczny eksperyment

Zbadać **prywatną półkę organu** jako opcjonalną zdolność gospodarza, nie jako nowe centrum danych i nie jako zastępstwo Miejsca. Organ w ramce nie dostałby bezpośredniego dostępu do całego `localStorage`, IndexedDB ani systemu plików gospodarza. Otrzymałby wąskie operacje na własnej, jawnie ograniczonej przestrzeni:

- odczytaj / zapisz / usuń własny dokument lub element;
- wypisz własne klucze/metadane, bez enumerowania danych innych organów;
- otrzymaj wersję/rewizję i informację o konflikcie zamiast cichego nadpisania;
- poznaj aktualne użycie, limit i przyczynę odmowy;
- eksportuj/przenieś dane do pliku lub Miejsca tylko przez wyraźny gest i określony kontrakt.

Gospodarz wybiera backend według rodzaju danych dopiero po pomiarze. `localStorage` jest dobry dla małych ustawień; jego limit wynosi około 5 MiB na origin. Dla większych struktur istnieją IndexedDB i Origin Private File System, ale ich limity zależą od przeglądarki, a domyślne best-effort dane mogą zostać usunięte przy presji na pamięć lub przez użytkownika. `navigator.storage.persist()` może poprosić przeglądarkę o trwalszy tryb; nie jest bezwarunkową gwarancją ani kopią poza urządzeniem. OPFS jest prywatny dla originu, ale nie jest normalnym, widocznym folderem użytkownika i znika wraz z wyczyszczeniem danych witryny. [MDN: storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [MDN: OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system).

#### Warunki testu — zanim powstanie wspólny API

1. **Granica zaufania:** sandbox pozostaje bez `allow-same-origin`; każde żądanie jest wiązane z konkretną ramką i identyfikatorem gościa, a uprawnienie do własnej przestrzeni nie daje dostępu do innych organów ani do pamięci powłoki.
2. **Rozdzielenie danych:** dwa testowe organy nie widzą wzajemnie swoich prywatnych wpisów; trzeci uczestnik z dostępem do Miejsca nie może odczytać lokalnego dziennika TAKT.
3. **Trwałość i awarie:** odświeżenie, zamknięcie okna, ponowne otwarcie, dwie karty i konflikt równoległych zapisów nie powodują cichej utraty lub nadpisania.
4. **Limity:** wyczerpanie kwoty, odmowa Storage API, brak OPFS/IndexedDB i tryb prywatny przeglądarki dają jasny wynik i zachowują możliwość eksportu/ratunku.
5. **Przenoszenie zakresu:** prywatny dokument można świadomie wyeksportować; wspólny artefakt można jawnie opublikować; nie ma automatycznego awansu lokalnego materiału do wspólnego Miejsca.
6. **Próba dwóch domen:** TAKT zapisuje/odtwarza wpisy i stan stopera; F1 zapisuje/odtwarza manifest i przepis oraz sprawdza ponowne wskazanie plików. Dopiero wtedy wiadomo, które operacje naprawdę są wspólne.

Na razie nie projektować publicznego formatu półki, nie podłączać całej biblioteki przeglądarkowej pod RPC i nie dodawać kolejnego trybu pamięci do umowy okna. Pierwszym produktem ma być dowód granicy prywatne ↔ lokalne ↔ wspólne, nie kolejny system magazynowania.

**Dlaczego to może być ważne dla Domu:** narzędzie nie jest tylko widokiem i funkcją. Jest też relacją z materiałami, które ktoś mu powierzył. Jeśli Jaskinia nie umie zachować tej relacji bez zawłaszczania danych, rozsyłania ich do świata lub rozluźniania piaskownicy, nie jest jeszcze bezpieczną pracownią dla niezależnych rzemieślników.


### 26.14. R3 — pierwszy eksperyment bezpośredniego autorstwa przyczyny

**14 grudnia 2026 — rozpoczęto implementację na osobnej gałęzi w Jozz-Cave-Workbench.**  
[Gałąź R3](https://github.com/Jozzpoly/Jozz-Cave-Workbench/tree/experiment/studio-r3-emitter-authoring-2026-12-14) bazuje na izolowanym R2 (`08d3599c624975529c8f0407d6a87c5b8cefa1c6`). To celowo nie jest zmiana `main` ani nowego repo Jaskinii.

R3 bada jeden konkretny gest: autor może przeciągnąć kotwicę emitera względem statku oraz końcówkę strzałki kierunku emisji w żywym świecie. Każde przeciągnięcie ma być jedną transakcją, którą da się cofnąć i ponowić w całości. Przeciągnięcie poza uchwytami nadal przesuwa statek. Zmiana źródła obrazu nie ma resetować czasu ani historii świata.

W tym samym eksperymencie porównywane są dwie semantyki dla nowych emisji:
- `live` — istniejące cząstki korzystają z bieżącej rewizji źródła;
- `snapshot` — każda cząstka zachowuje identyfikator rewizji źródła z chwili emisji.

Tryb dotyczy nowych cząstek, nie nadpisuje znaczenia już istniejących. Dzięki temu w jednej symulacji mogą współistnieć stare migawki i nowe żywe wiązania.

**Zakres kodu na gałęzi:** rozbudowano model świata R2 o stan i historię gestu emitera, rewizję źródła cząstki oraz tryb wiązania; podłączono uchwyty bezpośrednio do canvasu natywnego okna; dodano osobne testy modelu i test przeglądarkowy na prawdziwej powłoce Jaskini, a także izolowany workflow CI. Zmiany nie dotykają produkcyjnej gałęzi starej Jaskini ani nowego repozytorium Jaskinia.

**Granica dowodu w chwili zapisu:** workflow [49373468549](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49373468549) został uruchomiony, ale wynik nie jest jeszcze potwierdzony. Nie ogłaszamy zatem PASS. Nawet zielone CI oznaczałoby tylko test modelu i Chromium w starej natywnej powłoce — nie test Opery, nie pracę na prawdziwym assetcie 3D i nie Owner UX PASS.

**Następny red-team po CI:** sprawdzić, czy uchwyty są łatwe do trafienia i nie zasłaniają twórcy obrazu; czy gest nie konkuruje z ruchem statku; czy cofnięcie jednej zmiany jest oczywiste; czy `live` i `snapshot` są zrozumiałe bez czytania implementacji. Jeżeli ten gest jest gorszy od inspektora parametrów, nie bronić go tylko dlatego, że jest bezpośredni.

R3 jest **poligonem dla sprawczości**, nie jeszcze integracją z nowym Domem. Kolejna brama musi sprawdzić to samo doświadczenie w aktualnym hostcie Jaskini Opusa/Astry, bez przywracania starego window managera jako docelowej architektury. W razie braku kompatybilnego hosta należy zachować dowód gestu i odroczyć integrację — nie tworzyć drugiej Jaskini.


### 26.15. Coopege jako kontrpróba: autorstwo, instancja, aktor i runtime

Odzyskany kod Coopege dostarcza ważnego falsyfikatora dla zbyt prostego modelu R3. Jego aktualna linia rozdziela trzy warstwy:

1. **`SpawnDefinition` — autorska definicja w projekcie.** Zawiera stabilne ID, piętro, typ potwora, współrzędne, liczbę instancji i czas respawnu.
2. **`SpawnRuntimeState` — kanoniczny, serializowalny stan konkretnej instancji.** Zachowuje m.in. pozycję, HP, cooldown, respawnAtTick, threat, target, status i aktywne entity ID.
3. **`MonsterActor` — żywy aktor runtime.** Jest materializowany leniwie wtedy, gdy symulacja go potrzebuje; nie musi istnieć jako aktywny obiekt przez cały czas.

Instancja dostaje deterministyczne ID wynikające z authored spawn ID oraz indeksu (`<spawnId>.instance.<NNN>`). Stan pozostaje ważny także wtedy, gdy aktor śpi; cykl respawnu i symulacji nie zależy od kamery ani renderowania. Save v3 zachowuje kanoniczne stany instancji i odtwarza aktorów z tych stanów. [ADR-0013](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/docs/decisions/0013-authored-spawn-lifecycle-and-save-v3.md), [spawn-runtime.ts](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/packages/gameplay/src/spawn-runtime.ts).

To rozdzielenie jest podobne do potrzebnej nam granicy SOURCE/AUTHOR/EVALUATED, lecz ma inną domenową semantykę. **SpawnDefinition nie jest żywym aktorem**, a zmiana definicji nie jest automatycznie poleceniem przebudowania wszystkich istniejących instancji. Coopege pokazuje, że trzeba pytać osobno o przyszłe spawny, istniejące instancje, śpiący stan świata i materializację aktora.

Równie ważny jest model czasu. `TextureFrameLayout.frameDurationMs` jest wyraźnie opisany jako czas wizualnej klatki i **nie steruje czasem symulacji gameplayu**. GameWorld ma własny deterministyczny tick 30 Hz. To konkretny dowód, że wspólny warsztat może prezentować różne zegary obok siebie, bez ich utożsamiania. [Schema types](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/packages/schema/src/types.ts), [GameWorld](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/packages/gameplay/src/game-world.ts).

#### Co Coopege wnosi do eksperymentu authoringu

- Map Editor operuje na autorskich danych projektu i ma osobne narzędzia `spawn`, `delete-spawn`, `inspect`, `pan`; inspekcja komórki jest nawigacyjna i nie zapisuje zmian.
- Zmiany projektu przechodzą przez `ProjectCommand`/`CommandBus`, walidację, rewizje i jawne undo/redo. Historia może przechowywać pełne snapshoty albo odwracalne delty (`createReversibleProjectCommand`).
- Zapis projektu i runtime nie muszą używać tego samego modelu: ProjectStore jest miejscem autorstwa, GameWorld interpretuje przygotowany runtime project i prowadzi własny stan wykonania. [Map Editor](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/apps/studio/src/map-editor.ts), [ProjectStore and CommandBus](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/packages/project-store/src/index.ts).

To nie oznacza, że Coopege rozwiązuje bezpośrednie gesty R3. Pokazuje raczej alternatywę i potrzebną ostrożność: nie każda autorska relacja ma być wiązana z instancjami na żywo; nie każda zmiana źródła ma powodować rebuild; nie każdy runtime object musi być zapisywany jako authored object.

#### Kontrpróba FM5 — ta sama intencja, trzy różne konsekwencje

Przy późniejszym przejściu na 3D lub Coopege porównać, czy bezpośrednie wskazanie i przeciągnięcie „kotwicy” oznacza:
- **zmień definicję przyszłych instancji** — istniejące instancje zachowują własne authored/runtime state;
- **zmień relację istniejących instancji** — wymagana jest jawna operacja migracji lub rebinding;
- **zmień wyłącznie bieżącą instancję runtime** — bez zmiany definicji projektu.

R3 bada wąski przypadek emitera z przełączanym LIVE/SNAPSHOT. Nie powinien z tego wynikać uniwersalny przełącznik dla całego Studio. W Coopege anchor respawnu drużyny jest dodatkowo czymś innym niż authored spawn position czy anchor emitera; ADR-0019 ustala jedną wspólną kotwicę checkpointu P1/P2 i normalizację starych save'ów. [ADR-0019](https://github.com/Jozzpoly/Coopege/blob/experiment/coopege-authoring-workbench-2026-11-10/docs/decisions/0019-party-respawn-anchor-and-save-normalization.md).

**Wniosek:** Coopege jest cennym dawcą trwałego rozdzielenia autorstwa, stanu instancji i materializacji runtime. Nie kopiujemy jego modelu do pixeli, rigów ani emitera. Użyjemy go, aby sprawdzić, czy nasze wspólne zasady potrafią zachować różne semantyki bez spłaszczania ich do jednego pojęcia „obiektu”.


### 26.16. Benchmark R3 i bieżący stan dowodów — PixelOver oraz natywna próba

Przed uznaniem gestu R3 za wartościowy porównałem go z oficjalną dokumentacją PixelOver. Nie twierdzę, że wykonałem w tej rundzie ręczną sesję w samym programie; to **benchmark dokumentacyjny**, nie użytecznościowy.

PixelOver:
- przypisuje system cząstek do obrazu, animowanego obrazu, kształtu lub modelu 3D;
- domyślnie emituje z origin obiektu, a kierunek, kształt i diffusion angle ustawia w zakładce Particles;
- ma transformację obiektów i ustawienie origin/offset, także niestandardowego;
- oferuje animację obiektów przez tracks/keyframes i Rest/Pose, a jej klatki wizualne nie są tym samym co tick symulacji;
- ma osobne 3D rotation export i automatyczne eksportowanie 4/8 kierunków.
Źródła: [Particle systems](https://docs.pixelover.io/tutorials/particle_systems/), [Scene Objects](https://docs.pixelover.io/manual/scene/), [Animation](https://docs.pixelover.io/manual/animation/), [Export](https://docs.pixelover.io/manual/export/).

**Wniosek G0:** sam emiter, jego origin i kierunek nie są nowym rodzajem funkcji. R3 może mieć sens tylko wtedy, gdy bezpośredni gest w widoku świata istotnie zmniejsza koszt przejścia od zauważonego błędu do jego przyczyny. Porównanie, które należy wykonać na identycznej scenie:
- A — selekcja obiektu-emiterа, transformacja jego origin/położenia i kierunek przez istniejący panel/inspektor;
- B — osobny uchwyt kotwicy oraz kierunku bezpośrednio w świecie;
- w obu wariantach: ręczna zmiana źródła, obserwacja istniejących instancji, pojedyncze undo i brak resetu zegara.

Nie wyciągam z dokumentacji wniosku, że PixelOver nie ma kierunkowego uchwytu w innych kontekstach. Potwierdzone jest tylko, że opisuje ustawianie kierunku w Particles i transformację/origin na obiekcie. Wartość R3 jest więc nadal hipotezą ergonomii.

#### R3 — stan techniczny na 14 grudnia, ok. 20:45 CET

Gałąź: [experiment/studio-r3-emitter-authoring-2026-12-14](https://github.com/Jozzpoly/Jozz-Cave-Workbench/tree/experiment/studio-r3-emitter-authoring-2026-12-14).

Potwierdzone wyniki:
- test modelu R2 przechodzi;
- test modelu R3 przechodzi: transakcja kotwicy/kierunku, cancel/undo/redo i rozdzielenie rewizji `live`/`snapshot`;
- kompilacja natywnej starej Jaskinii przechodzi;
- natywny test R2 przechodzi: źródło + autonomiczny żywy świat, osobny czas, zmiana źródła bez resetu, prawdziwy cykl życia okien.

Ostatni zakończony run [49375260800](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49375260800) zakończył się **FAIL w R3 native**: po przeciągnięciu test nie zobaczył jeszcze `canUndo=true`. Screenshot pokazał widoczny canvas, kotwicę i strzałkę, ale sam obraz nie dowodził przyczyny błędu. Następny run [49375793174](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49375793174) został rozszerzony o diagnostykę `elementFromPoint` oraz stanu rozpoczętego gestu; w chwili tego zapisu nadal jest `in_progress` na instalacji Chromium. Nie ogłaszamy PASS ani FAIL dla jego diagnostycznego testu.

Jedno ważne rozdzielenie: zmiana offsetu mogła już nastąpić przed odczytem historii w DOM. Test sprawdza `canUndo` po `pointerup`, ale obserwator może zobaczyć poprzedni stan w czasie kolejnej klatki renderu. Jeśli diagnostyka potwierdzi, że gest wszedł i offset się zmienia, trzeba najpierw poczekać na odświeżenie wskaźnika historii; nie należy na tej podstawie zmieniać semantyki modelu. Jeśli diagnostyka wykaże, że pointerdown nie trafił w uchwyt, wracamy do geometrii/hit-testu. To dwa różne błędy.

**Bramy nadal otwarte:** pełny red-team gestu, G0 porównanie A/B, test w Operze, prawdziwy asset/ruch 3D, test Właściciela, zapis edytowalnego projektu i zgodność z aktualnym hostem Jaskinii Opusa/Astry. R3 pozostaje małym dawcą sprawczości w starej powłoce, nie produkcyjnym Studio.


### 26.17. Korekta fundamentu pracowni: nowy Dom, nie stary Workbench

**Punkt odniesienia:** nowa Jaskinia, gałąź main, commit bazowy PR #213: `af252d030e5872bda1954457027de3f08046d40a`. Ten rozdział koryguje wcześniejsze rozpoznanie oparte zbyt mocno na podobieństwie interfejsów.

Najważniejsze rozróżnienie: `Jozzpoly/Jozz-Cave-Workbench` jest dawcą historii, zachowań i eksperymentów. Nie jest bazą nowego Studio. Nowe Studio ma powstać w repozytorium `Jozzpoly/Jaskinia`, na rzeczach, prawach, wersjach i historii nowego Miejsca. Nie przenosimy tam starego menedżera okien ani jego monolitycznej architektury.

#### Trzy obecne twarze, trzy różne statusy

1. **`/jaskinia/` — działająca twarz na nowym Domu, lecz z odziedziczonym modelem stanu.** Kod twarzy został przeniesiony ze starej Jaskini v6.4.1 na nowy Worker. Stan właściciela jest już synchronizowany przez `stan-jaskini/1` między urządzeniami; `localStorage` pełni rolę szybkiej pamięci i cache. To ważne: nie wolno twierdzić, że cała twarz jest wyłącznie lokalna. Jednocześnie do Miejsca trafia nadal cały dokument `jaskinia:v3` — układy, okna, zapisy i kopie w jednym legacy-shaped blobie. Nie jest to jeszcze natywny model pracowni rozłożony na rzeczy Domu.
2. **`/pracownia/` — nowa próba interfejsu, nie stara powłoka przeniesiona do nowej ścieżki.** Jej kod używa nowego silnika ręki `Reka`, nowej geometrii okien i własnego modelu podziałów; zachowanie starej powłoki jest inspiracją, nie jej kodem. Pracownia czyta dane Miejsca różnicą, ale jej stół, Ściana, grupy, karteczki, uwagi i widoki są nadal zapisywane pod osobnymi kluczami `localStorage`. Nie zapisuje jeszcze układu do Miejsca. Jest najlepszym obecnym dawcą ergonomii nowego stanowiska, ale nie jest ukończonym fundamentem.
3. **`/warsztat/` i natywna Przestrzeń — dawcze mechanizmy na nowym modelu.** `widok/1` przechowuje układ i regułę, `miejsce/1` oraz `grupa/1` opisują elementy na widoku, a `twarz/przestrzen/stan.mjs` ma lokalną pracę bez zatrzymywania, oszczędny zapis do Miejsca, scalanie trójstronne, raport przegranych zmian i ograniczenia budżetu. To cenniejsza podstawa modelu niż kopiowanie starego okna; pozostaje jednak próbą wymagającą testu w pełnym stanowisku.

#### Co nowy Dom już rozumie

- `widok/1` — nazwany widok z własnym dokumentem układu i regułą.
- `miejsce/1` oraz `grupa/1` — położenia i grupy jako rzeczy z historią oraz prawami.
- `okno/2` — instancja narzędzia-gościa na konkretnym widoku i w konkretnej roli; ma własne położenie, rozmiar, stan otwarcia i wersję gościa.
- `chwila/1` — zapamiętany akt widoku, z którego można przywrócić układ przez `przywroc-uklad`.
- `siedlisko/1` — odrębna, trwała instancja uruchomionego świata. Nie należy jej mylić z dokumentem źródłowym ani stanem całej pracowni.

Testy `worker/okno-2.test.mjs` dowodzą kształtu i semantyki `okno/2` w jądrze: tożsamości okien, ról A/B, przywracania układu i izolacji okien różnych uczestników. Nie dowodzą jeszcze, że `/pracownia/` zapisuje i odtwarza swoje prawdziwe okna przez ten model.

#### Pierwsza próba nowego Studio

Nie zaczynać od transferu plików, nowego RPC ani kolejnego menedżera okien. Najpierw należy przeprowadzić jeden pionowy, odwracalny test ciągłości stanowiska na `/pracownia/`:

1. Utworzyć własny widok stanowiska w Miejscu.
2. Otworzyć w nim dwa różne organy jako osobne instancje z własną tożsamością i wersją.
3. Zmienić ich rozmieszczenie i rozmiar, zapisać układ, zamknąć kartę i wrócić.
4. Otworzyć ten sam widok na drugim urządzeniu i sprawdzić, czy wraca ta sama kompozycja, bez skopiowania prywatnego stanu roboczego organów.
5. Zmienić układ równolegle na dwóch urządzeniach; konflikt ma być widoczny i rozstrzygalny, bez cichej utraty pracy.
6. Zamknąć jedno okno i potwierdzić, że nie znika ani rzecz narzędzia, ani dokument, ani żywy świat, który to okno tylko przedstawia.

To jest falsyfikator FM1: **czy stanowisko jest trwałą, osobistą kompozycją rzeczy Domu, a nie zrzutem pamięci jednej strony?** Dopiero po jego przejściu warto testować przekaz źródłowego pliku między organami. Dla tego późniejszego kroku istnieją już `plik/1`, `bajty/1` i bezpieczne pobieranie bajtów oczami czytającego; aktualna lista odczytów dostępna oknu gościa nie obejmuje jednak jeszcze trasy bajtów.

#### F1 odzyskany, ale nie scalony

F1 GIF Maker i widok Sekwencji są odzyskane w gałęzi `experiment/sequence-workbench-bridge` repozytorium nowej Jaskini. To potwierdza odzyskanie konkretnej pracowni sekwencji obrazów, nie całego Frame Maker Studio i nie jej integrację z nowym stanowiskiem. Gałąź była rozbieżna względem `main` (100 commitów do przodu i 1 do tyłu w porównaniu wykonanym 15 grudnia); nie wolno scalać jej w całości. Należy przenosić wyłącznie konkretne, niezależnie sprawdzone części, gdy będą potrzebne.

R3, R2 i część JURE pozostają dawcami zachowań i eksperymentów ze starego Workbencha. Nie są bazą nowego Studio. W szczególności nie wolno przenosić całej starej powłoki tylko dlatego, że potrafi już wyświetlić eksperyment.

**Decyzja robocza:** nowa Jaskinia dostarcza prawdę, prawa, historię i tożsamość; Pracownia jest kandydatem interfejsu; wyspecjalizowane organy zachowują własne modele domenowe; źródła, wykonanie i wyniki pozostają odrębnymi rzeczami. Nie awansować żadnej z tych prób do fundamentu przed przejściem testu FM1 w rzeczywistym użyciu.

### 26.18. Kontrakt FM1: nie każde okno Pracowni jest organem-gościem

Audyt kodu `/pracownia/` ujawnia, że jej słowo „okno” obejmuje kilka różnych bytów: panel wbudowany (`sciana`, `karta`, `lista`, `puls`, `notatki`, `uwagi`), pusty slot oraz ramkę świata (`swiat`). Jej układ jest drzewem podziałów `{podzial, udzial, a, b}`; okna pływające mają prostokąty w pikselach obszaru. Zakładki są osobnymi układami z własnymi drzewami. To dobrze określa zachowanie interfejsu, ale nie jest tym samym co rzecz `okno/2`.

#### Granice pojęć

- **Panel wbudowany** jest częścią twarzy Pracowni. Nie ma `gosc/1`, nie powinien więc udawać `okno/2`. Jego rodzaj, ustawienia i miejsce w drzewie należą do dokumentu układu Pracowni.
- **Organ-gość** jest osobną rzeczą `gosc/1`, z własną wersją i umową. Dopiero jego konkretna instancja na konkretnym widoku może być `okno/2` (`czyje`, `gosc`, `widok`, `rola`). `okno/2` nie opisuje kodu ani całej zawartości organu.
- **Ramka świata z adresem projektu** nie zawsze jest organem-gościem. Jeśli adres nie wskazuje rzeczy `gosc/1`, nie tworzymy fałszywej rzeczy tylko po to, żeby pasowała do `okno/2`.
- **Drzewo podziałów** ma własną topologię. Prostokąty `x/y/szer/wys` z `okno/2` nie odtwarzają same z siebie informacji, że dwa panele dzielą wspólny rodzic i proporcję podziału. Nie wolno spłaszczyć drzewa do listy prostokątów i uznać, że zachowaliśmy intencję układu.

Robocze przypisanie odpowiedzialności:

1. Każda zakładka Pracowni staje się własnym nazwanym `widok/1` — tożsamość zakładki nie jest już wyłącznie losowym lokalnym `id`.
2. Dokument `widok/1.uklad` otrzymuje wersjonowaną przestrzeń nazw Pracowni (roboczo `uklad.pracownia`), przechowującą drzewo podziałów, identyfikatory paneli, ich rodzaje i stan potrzebny do odbudowania kompozycji. Węzły drzewa zachowują `podzial` i `udzial`; prostokąty pływające należy normalizować względem obszaru, a nie zapisywać jako nieprzenośne piksele.
3. Wbudowane panele pozostają wpisami dokumentu Pracowni. Rzeczywiste instancje `gosc/1` są powiązane z rzeczami `okno/2`; ich tożsamość i wersja narzędzia nie mogą zależeć od tekstowego URL ani lokalnego identyfikatora DOM.
4. Prywatne szkice, notatki i lokalne preferencje nie awansują automatycznie do wspólnego `widok/1`. Najpierw rozdzielamy: kompozycję stanowiska, stan domenowy organu, osobiste dane i opublikowane artefakty.

#### Co obecne mechanizmy rozwiązują — i czego nie

- `twarz/przestrzen/stan.mjs` może zachować nieznane klucze w `widok/1.uklad`, więc może przenieść dokument Pracowni bez przepisywania go na model `miejsce/1`.
- Obecne scalanie trójstronne rozbija mapy `miejsca` i `grupy` po identyfikatorach, ale **nieznane klucze układu scala jako całość**. Równoległe zmiany `uklad.pracownia` dadzą jeden jawny konflikt/ustąpienie całego drzewa, nie inteligentne scalanie pojedynczych okien. Na pierwszy eksperyment to uczciwy, konserwatywny kontrakt, pod warunkiem pokazania konfliktu i udostępnienia `przywrocMoje`; nie wolno obiecywać merge per-panel.
- `chwila/1` nie jest pełnym snapshotem drzewa podziałów. `worker/srodowisko.mjs::_przywrocUklad` odtwarza historyczne rzeczy `miejsce/1`, `grupa/1` i własne `okno/2` (położenie, rozmiar, zwinięcie oraz regułę, że powrót nie zamyka okna). Nie cofa samej treści `widok/1.uklad`. Topologia drzewa musi wracać z wersji dokumentu widoku, przez historię tego widoku; `chwila` jest uzupełnieniem dla przestrzennego położenia rzeczy.
- `/pracownia/` dziś nie ma drogi zapisu do Miejsca ani wejścia właściciela. W jej HTML pomoc obiecuje, że wszystko wraca w tej przeglądarce; `pracownia.mjs` rozdziela lokalny stół, Ścianę, uwagi, karteczki i grupy na osobne klucze `localStorage`. Nie wolno po cichu zmienić tej obietnicy na synchronizację danych wspólnych.

#### Bezpieczna kolejność implementacji

**FM1a — jeden widok, bez gości:** wprowadzić jawne rozpoznanie uczestnika i uprawnienia do zapisu; utworzyć lub odnaleźć jeden własny `widok/1`; przenieść wyłącznie drzewo paneli i jego zakładkową tożsamość do wersjonowanego dokumentu widoku. Zachować localStorage jako cache/offline i ścieżkę odzysku. Notatki i karteczki pozostają lokalne do czasu osobnej decyzji o prywatnej półce. Zmiany bez klucza pozostają lokalne/tylko do odczytu, nie próbują pisać.

**FM1b — organ-gość:** dopiero po zaliczeniu FM1a otworzyć w Pracowni jeden rzeczywisty `gosc/1` jako instancję `okno/2`, z wersją gościa i identyfikatorem widoku. Nie przepisywać wbudowanych paneli na gości.

**FM1c — odzyskanie i spór:** po zamknięciu/odświeżeniu odtworzyć drzewo, aktywną zakładkę i instancje organów; na drugim urządzeniu uzyskać ten sam układ; w dwóch kartach równolegle zmienić drzewo i sprawdzić, czy konflikt jest widoczny, zachowuje obie wersje i pozwala świadomie przywrócić przegraną. `chwila/1` testować oddzielnie jako przywracanie położeń, nie jako pełne cofnięcie drzewa.

**Warunek stopu:** dopóki nie ma jasnej granicy klucza właściciela, prywatnych danych i wspólnej kompozycji, nie dodawać automatycznego zapisu wszystkich kluczy `localStorage` do Miejsca. To byłoby nie tylko błędne technicznie, ale też nieuprawnione poszerzenie zakresu danych udostępnianych Domowi.