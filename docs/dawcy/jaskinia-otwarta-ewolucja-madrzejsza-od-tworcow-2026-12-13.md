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
