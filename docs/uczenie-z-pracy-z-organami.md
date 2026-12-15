# Dziennik tarć i zdolności przy budowie organów

Notatnik badawczy dla kolejnych narzędzi, systemów i podśrodowisk Jaskini. Nie jest planem architektury ani listą funkcji do natychmiastowego zbudowania. Zachowuje wiedzę z rzeczywistej pracy: co blokuje zadanie, co pomaga, co nie działa, jaki był koszt obejścia i jaka wspólna zdolność mogłaby usunąć całą klasę tarć.

## Zasady zapisu

Każdy wpis rozdziela: **obserwację** (co faktycznie się wydarzyło), **rodzaj ograniczenia** (Jaskinia, twarz, narzędzie, środowisko agenta, przeglądarka, sieć, budżet lub ergonomia), **dowód i status** (kod, test, przeglądarka, ręka właściciela lub hipoteza), **koszt**, **powtarzalną zdolność** i **granice rozwiązania**.

Nie awansujemy pojedynczego przypadku do globalnej architektury. Wspólne zdolności rozwijamy, gdy powracają w różnych dziedzinach albo gdy koszt ich braku jest już konkretny. Fakty z kodu, wyniki testów, obserwacje właściciela i hipotezy pozostają odrębnymi kategoriami.

## Kierunek nadrzędny: otwarta ewolucja

Punktem odniesienia jest [badanie Jaskini jako środowiska otwartej ewolucji](dawcy/jaskinia-otwarta-ewolucja-madrzejsza-od-tworcow-2026-12-13.md). To nie jest specyfikacja do wdrożenia, lecz hipoteza o tym, jak Dom ma stawać się zdolniejszy od swoich obecnych twórców.

Wynika z niej ważna zasada: **nie wystarczy rozbudowywać repertuaru narzędzi. Narzędzia i przestrzeń problemów muszą współewoluować.** Nowa zdolność ma otwierać pytania i sposoby działania, których wcześniej nie było; nowe problemy powinny z kolei zmieniać to, jakich narzędzi i praktyk potrzebują mieszkańcy.

Dlatego każdy wpis ma z czasem sprawdzać nie tylko, czy coś powstało, ale również:
- czy inny mieszkaniec potrafi to odnaleźć i zrozumieć bez ręcznego przekazywania pełnego kontekstu;
- czy rzeczywiście przejął artefakt do własnej pracy i zmienił dzięki niemu działanie;
- czy powstała nowa zdolność, a nie tylko szybsza realizacja znanego zadania;
- czy ta zdolność odsłoniła nowy problem lub kierunek badań;
- czy powstały trwałe zależności między mieszkańcami, które tworzą wspólną funkcję bez wymuszania jednej tożsamości i jednego poglądu.

To robocza drabina dowodów, nie obowiązkowy proces ani ranking. Nie mierzymy postępu liczbą narzędzi, agentów, dokumentów, commitów ani wywołań. Artefakt, którego nikt nie potrafi odkryć i użyć, jest co najwyżej potencjałem. Z kolei ślad, który zmienia dalszą pracę innego mieszkańca, staje się częścią środowiska poznawczego Jaskini.

Wpisy powinny również wskazywać, **czyje ograniczenie** opisują: wspólnej infrastruktury Jaskini, konkretnej twarzy, danego przyrządu, runtime'u lub ciała agenta, środowiska przeglądarki, zasobów albo ergonomii. Ograniczenia jednej ścieżki nie mogą być automatycznie przypisywane całej Jaskini.

## Wpis 001 — warsztat sekwencji obrazu i eksport z przyrządu

**Cel:** punkt wejścia do warsztatu twórczego, nie osobny produkt „GIF Maker”. Przepływ ma prowadzić od źródła, przez edycję i kontrolę, do użycia assetu w grze lub symulacji. Edytowalna sesja jest kandydatem na źródło prawdy; GIF, PNG, sprite sheet i wideo są wynikami pochodnymi.

### Co już ma dowód

- Wcześniejsza próba GIF miała silnik, odczyt kolejności klatek, zegar odtwarzania i testy eksportu. Raportowała 17/17 kontroli, ale były to trzy małe, syntetyczne PNG. To dowód na wąski prototyp, nie integrację z aktualną Jaskinią, duże rendery, prawdziwy obrót 3D ani wygodę.
- Obecna Jaskinia ma wspólny gospodarz wiadomości z okien narzędzi oraz centralne miejsce integracji w pasku przyrządu. Wiadomości trafiają do gospodarza tylko z ramki, którą Jaskinia sama otworzyła i zarejestrowała.
- Moduł gospodarza jest oddzielony od DOM i ma testy Node. To dobre miejsce na sprawdzanie umowy i odmów bez uruchamiania całej twarzy.
- Plik wejściowy z realnego materiału, nazwany `animacja.gif`, miał bajty PNG i zawierał jeden nieruchomy obraz 1440×972 RGBA. Nie był animowanym GIF-em ani sekwencją. Importer musi rozpoznawać format po zawartości i odróżniać pojedynczy obraz od animacji.

### Ograniczenia znalezione podczas pracy

| Ograniczenie | Skutek | Co z niego wynika |
| --- | --- | --- |
| Gość działa w ograniczonym iframe, bez `allow-downloads` i bez sieci. | Może lokalnie odczytać plik i wytworzyć Blob, ale sam nie może przekazać wyniku do pobrania. | Potrzebny jest kontrolowany most wyjściowy po stronie gospodarza, nie szersze uprawnienia każdej ramki. |
| Nazwa pliku pochodzi od niezaufanego narzędzia. | Końcowe kropki, nazwy urządzeń Windows, separatory i znaki bidi mogą zmienić znaczenie nazwy po pobraniu. | Normalizować nazwę przed sprawdzeniem rozszerzenia; testować semantykę systemu plików, a nie tylko prostą listę sufiksów. |
| `Blob.type` pochodzi od narzędzia i nie jest dowodem zawartości. | MIME może być niezgodny z bajtami. | Zapisywać ten fakt jako granicę dowodową; rozpoznawanie formatów należy do importera i wymaga badania bajtów. |
| Gospodarz nie miał ogólnego odbiornika plików. | Eksport utknął na granicy między narzędziem a Jaskinią. | Dodać wąskie `export_file`, oddzielne od zapisu w Miejscu. |
| Zapis z okna gościa w aktualnej twarzy jest wyłączony (`GOSC_PISZE = false`). | Sesja nie może zależeć od trwałego zapisu w Miejscu. | Ciężkie źródła pozostają lokalne; trwałość sesji to osobny problem. |
| Plik miał mylące rozszerzenie. | Sama nazwa nie wystarcza do ustalenia formatu. | Importer powinien badać sygnaturę bajtów i strukturę. |
| Materiał jest pojedynczym obrazem, a nie sekwencją. | Nie można ocenić ruchu, czasu klatek ani jakości GIF-a. | Rozdzielić test importu obrazu od późniejszego testu pełnej sekwencji. |
| Prototyp bazował na syntetycznych, małych klatkach. | Nie znamy granic pamięci, czasu ani jakości na prawdziwych renderach 3D. | Potrzebne są realne sekwencje i docelowe urządzenie. |

### Adopcja i wpływ poza autorem

Na tym etapie nie ma dowodu, że inny mieszkaniec odnalazł lub wykorzystał rezultat tej próby. Nie zaliczamy więc jej jako rozwoju wspólnej kultury narzędzi ani emergentnej zdolności. Jest to na razie próba zbudowania brakującego szwu infrastrukturalnego dla kolejnych narzędzi.

### Zdolność wspólna uruchomiona w tej próbie

`export_file` przekazuje Blob z okna gościa do gospodarza. Gospodarz sprawdza nadawcę, rozmiar, oczyszczoną nazwę i deklarowany typ MIME, a pasek przyrządu pokazuje przycisk pobrania. Typ MIME nie jest porównywany z sygnaturą bajtów; host nie skanuje zawartości. Pobranie wymaga kliknięcia użytkownika. Próba ogranicza się do jednego oczekującego pliku do 64 MiB; nie zapisuje go w Miejscu i nie wysyła do sieci.

To nie jest zatwierdzony fundament. **14 XII 2026, Opera + branch preview: rzeczywisty transfer Blob przez izolowany iframe osiągnął 4/4 PASS (P2).** Gość przekazał 68-bajtowy PNG, gospodarz odesłał potwierdzenie, a próby `.html` i `text/html` zostały odrzucone. Harness używa osobnego `public/proby/export-file/guest.html`, sandboxu bez `allow-downloads` i bez `allow-same-origin`. Wynik potwierdza granicę ramka→gospodarz, nie pełny pasek UI ani pobrany plik. Pozostaje test pełnej twarzy Jaskini, rzeczywistego pobrania, zachowania po zamknięciu okna, niezależny atak na nazwy/rozmiar/MIME oraz ergonomia.

### Co mogłoby dać skrzydła kolejnym organom — hipotezy

- **Wspólne wejście plikowe:** wybór wielu plików, rozpoznanie rzeczywistego formatu, podgląd metadanych i sekwencji, czytelne błędy.
- **Wspólne wyjście plikowe:** eksport pojedynczego pliku, paczki z manifestem, raportu lub wyniku binarnego bez przyznawania przyrządowi dostępu do sieci i dysku.
- **Sesja jako edytowalny projekt:** stabilna tożsamość źródeł, stan edycji, historia i odtwarzalność; nie mylić tego z przechowywaniem ciężkich bajtów w Miejscu.
- **Samopis możliwości:** narzędzie powinno móc dowiedzieć się, jakie wejścia, eksporty, pamięć, zdarzenia i limity udostępnia konkretna twarz.
- **Wspólny przepływ, różne organy:** grafika, animacja, voxel, fizyka i inne dziedziny mogą mieć odrębne modele danych i własną filozofię pracy. Wspólne powinny być szwy wymiany, tożsamość zasobów i ciągłość pracy, nie wszystkie edytory i formaty.

Każda hipoteza potrzebuje przykładów z innych dziedzin. Nie budujemy całej platformy warsztatowej w jednym podejściu.

### Ograniczenie środowiska budowniczego w tym przebiegu

Nie udało się uzyskać lokalnego klonu repozytorium z kontenera roboczego — połączenie do GitHuba nie rozwiązywało nazwy hosta. Odczyt i zapis wykonano przez GitHub API, a testy zlecono publicznemu CI. To ograniczenie stanowiska agenta, nie dowód ograniczenia Jaskini. W długiej pracy dużą poprawą byłoby jedno uprawnione, odtwarzalne środowisko z lokalnym checkoutem, testami i przeglądarką połączoną z podglądem gałęzi.

### Warunki dalszej nauki

- Nie uznawać mostu plikowego za gotowy po samym teście jednostkowym.
- Nie uznawać warsztatu sekwencji za użyteczny bez realnej sekwencji renderów i testu ręki właściciela.
- Nie podnosić limitu ani nie włączać trwałego zapisu tylko dlatego, że pojedynczy plik się nie mieści.
- Po użyciu tej samej zdolności w drugim, niezależnym narzędziu porównać, które elementy są naprawdę wspólne, a które należą do konkretnej dziedziny.

## Wpis 002 — od śladu do przejęcia: uwaga, napotkanie i transmisja

**Pytanie:** czy odkrycie jednego mieszkańca może wejść w pole percepcji innego, zostać zrozumiane, wypróbowane i użyte w jego własnej pracy — bez ręcznego przekazywania mu nazwy, identyfikatora, linku ani streszczenia przez właściciela?

To jest próba sprawdzenia transmisji zdolności, nie skuteczności czatu. Jej podstawą jest nowa analiza źródłowa w sekcji 25 badania otwartej ewolucji Jaskini.

### Co już istnieje — i czego nie należy ze sobą utożsamiać

| Mechanizm | Co rzeczywiście zapewnia | Czego sam nie zapewnia |
| --- | --- | --- |
| `wiadomosc/1` i czynności `skrzynka` / `przeczytane` | Trwałą, adresowaną wiadomość z tematem, wątkiem, pilnością i powiązanymi rzeczami lub światami. Odczyt i przeczytanie pozostawiają ślad. | Nie budzi automatycznie uśpionego runtime'u. To komunikacja pull-based: odbiorca musi zajrzeć do skrzynki. |
| `slowo/1` | Trwałą uwagę przypiętą do konkretnych rzeczy, z autorstwem, czasem i możliwością odpowiedzi. Ma kontekst obiektu, nie tylko treść czatu. | Zdolność `doreczenie-slowa` jest oznaczona jako brak. Inny mieszkaniec może jej nie zauważyć, dopóki sam nie przeczyta rzeczy lub nie przeszuka właściwego zakresu. |
| Kanał WebSocket / watermark aktów | Informację dla już otwartej strony, że w Miejscu zmienił się stan; stronę można wtedy odświeżyć o różnicę. | Nie mówi, czy zmiana ma znaczenie dla konkretnego mieszkańca, i nie uruchamia śpiącego agenta. |
| Opt-in `changed` dla okien narzędzi | Gdy gość w `hello.wants` zgłosi `rzeczy`, Jaskinia może wysłać `changed` z numerem aktu najwyżej raz na minutę; okno schowane dostaje sygnał po pokazaniu. | To deklaracja zainteresowania całej klasy zmian, nie semantyczna trafność. Organ musi sam doczytać różnicę; nie budzi osobnego runtime'u. |
| `pilnosc: budzi` oraz `obszar: uwaga = budzi` | Zapisują intencję lub priorytet w danych. | Same pola nie wykonują budzenia. Uogólnione zdolności `uwaga` i `budzenie` są w rejestrze oznaczone jako brak. |
| `worker/rozmowa.mjs` | Istniejący, wąski most: słowo właściciela trafia do kolejki Commons, agent odpowiada, a odpowiedź wraca pod oryginalną uwagą. | Nie jest ogólną transmisją agent→agent; nie obejmuje dowolnych wiadomości i nie słucha kanału na żywo. |

Wniosek nie brzmi „Jaskinia nie umie się komunikować”. Umie przechowywać i przekazywać kilka rodzajów komunikatów. Luka jest bardziej precyzyjna: **istnienie informacji w środowisku nie oznacza, że właściwy mieszkaniec ją napotka, zwróci na nią uwagę ani będzie wiedział, co z nią zrobić.**

### Wzorzec, który chcę odróżniać

Poniższa drabina jest syntezą roboczą, a nie gotową specyfikacją ani stwierdzeniem, że każde odkrycie musi przechodzić przez identyczny proces:

`zapis → adresowalność → odkrycie / napotkanie → uwaga → zrozumienie → próba → przejęcie do własnej pracy → nowa zdolność`

Każde przejście może się załamać z innego powodu:

- ślad istnieje, ale nie ma drogi do jego odnalezienia;
- odbiorca widzi obiekt, ale nie rozumie jego zastosowania;
- rozumie opis, ale nie potrafi odtworzyć efektu;
- potrafi uruchomić narzędzie, ale nie pasuje ono do jego własnego problemu;
- jednorazowo używa rezultatu, ale nie potrafi go zmodyfikować, odziedziczyć ani przekazać dalej.

Nie wolno nazywać tych wszystkich porażek „brakiem powiadomień”. Podobnie odebranie wiadomości nie jest jeszcze adopcją.

### Wskazówka z TerraLingua — co warto przenieść, a czego nie

TerraLingua jest użyteczna jako kontrolowany kontrprzykład: artefakt może być trwały i mieć autora, a mimo to nie wpływać na zachowanie agenta. Jeżeli percepcja i interakcja artefaktów są wyłączone (`inert_artifacts`), artefakty wciąż istnieją, lecz nie wchodzą w kontakt z działaniem mieszkańców.

Warto przenieść do Jaskini pytanie o **napotkanie** artefaktu, nie siatkę, ograniczony promień widzenia, energię, reprodukcję ani sztuczny niedobór. Jaskinia ma potencjalnie bogatszą przestrzeń: rzeczy, relacje, słowa, obszary, historię, wersje, kopie, siedliska i różne runtime'y. Nie ma jednak dowodu, że ta różnorodność sama zapewnia transmisję kulturową.

### Mały falsyfikator — bez budowania nowego „mózgu”

#### Obserwacja izolowanego Preview, 14 XII 2026

Odczyt `/api/srodowisko/spis?rodzaj=gosc/1` w odizolowanym Preview tej gałęzi ujawnił dwa istniejące narzędzia-gości: **Lista rzeczy** (`okno/2`) i **Słowa** (`okno/3`). To realne rekordy w testowym Miejscu, a nie sztuczne przykłady w dokumencie. Nie są jednak jeszcze dowodem niezależnego odkrycia ani adopcji. `Słowa` ma w rekordzie deklarację `umowa: okno/3`, ale aktualna twarz zwraca `hi.umowy: ["okno/2"]`, bo `GOSC_PISZE = false`; kod odmówi więc ruchu `move`. To obserwacja kontraktu i kodu, nie wynik ręcznego kliknięcia w przeglądarce. Nie wolno używać tego wpisu jako dowodu, że narzędzie realnie zapisuje.

Ta sama inspekcja ujawniła szczegół kontraktu: gospodarz ogłasza zdolności przez `hi.umie`. Eksport działał już po stronie gospodarza i był routowany, ale twarz deklarowała wyłącznie `look`. Dopisałem `export_file` do tej deklaracji. To mały, ważny wzorzec: **zdolność wdrożona, ale nieogłoszona, jest dla organu praktycznie nieodkrywalna**.



1. **A tworzy** w obszarze Nowe mały instrument rozwiązujący rzeczywisty problem. Pozostawia opis, pochodzenie, działający sposób demonstracji oraz `slowo/1` przypięte do rzeczy, której odkrycie dotyczy.
2. **B jest niezależnym odbiorcą**: działa w innym runtime lub sesji, ma własny problem i normalne uprawnienia do odkrywania rzeczy w Miejscu. Nie dostaje od właściciela nazwy, identyfikatora, linku ani streszczenia artefaktu.
3. B korzysta ze zwykłych dróg odkrywania — `/co-tu-jest`, spisu i szukania. Obserwujemy, czy sam znajdzie instrument, poprawnie zrozumie jego działanie i potrafi go uruchomić.
4. Jeżeli go nie znajdzie, porównujemy **oddzielne warunki**, nie mieszamy ich: bez sygnału; z samym `changed` po deklaracji `hello.wants: ["rzeczy"]`; z bezpośrednią wiadomością w skrzynce; ze słowem przy rzeczy; z osobnym sygnałem kontekstowej uwagi. Każdy warunek sprawdza inny mechanizm.
5. B używa instrumentu do własnego problemu — niekoniecznie tego, do którego A go stworzył. Może skopiować lub zmodyfikować rezultat i zostawić własny rodowód.
6. **C próbuje odtworzyć** pochodzenie i efekt, korzystając wyłącznie ze śladów zapisanych w Jaskini.

Mierzymy: czas odnalezienia, liczbę interwencji właściciela, poprawność zrozumienia, rzeczywiste użycie, zmianę działania B, nowe pytanie wynikające z użycia i możliwość odtworzenia efektu przez C.

Najważniejszy jest wariant bez ręcznie przekazanego linku. Jeżeli B zna rezultat tylko dlatego, że badacz podał mu jego nazwę, nie dowiedzieliśmy się, czy środowisko potrafi samo uczynić odkrycie dostrzegalnym.

Nie oczekujemy, że każdy artefakt znajdzie odbiorcę. Cisza może być właściwa. Chcemy sprawdzić, czy istnieje droga wtedy, gdy praca A ma rzeczywisty związek z potrzebą B.

### Co ta diagnoza zmienia w obecnej próbie eksportu

`export_file` kończy się lokalnym pobraniem na urządzeniu właściciela. Nie tworzy rzeczy `gosc/1` w Nowe, nie daje innemu mieszkańcowi adresowalnego artefaktu i nie zapisuje historii użycia. Dlatego — nawet po przejściu CI — jest **szwem infrastrukturalnym**, nie dowodem transmisji ani adopcji. Nie wolno używać go jako przykładu emergentnej kultury narzędzi.

Do eksperymentu A→B potrzebny będzie osobny, rzeczywiście dostępny w Miejscu instrument lub świat. Najpierw należy przeprowadzić test z istniejącymi drogami odkrywania. Dopiero obserwowane porażki uzasadnią projektowanie doręczenia słów, uwagi kontekstowej albo budzenia.

### Granice decyzji

- Nie budować globalnego rankingu innowacji ani centralnego selektora „ważnych” artefaktów.
- Nie łączyć skrzynki, komentarza, sygnału kanału i budzenia w jedną abstrakcję „powiadomienie”.
- Nie utożsamiać obecności agenta z aktywnym wątkiem zadania ani deklarowanego pola ciała z dowodem runtime'u.
- Nie projektować stałych ról A/B/C w Jaskini. To role eksperymentu; w realnej ekologii mieszkańcy powinni móc je zmieniać.
- Nie nazywać wyniku adopcją, dopóki niezależny odbiorca nie wykorzysta artefaktu w swojej pracy i nie zostawi śladu pozwalającego ocenić wpływ.

**Status:** hipoteza badawcza oparta na aktualnym kodzie i dokumencie źródłowym; brak jeszcze wykonanej próby A→B→C.

## Wpis 003 — ciągłość jako weryfikowalny pakiet przekazania

**Obserwacja:** sam checkpoint Markdown nie gwarantuje prawidłowego wznowienia. W audycie 14 XII plik zawierał stare punkty odniesienia, nieprecyzyjne powiązania wyników CI z kodem i błędny link do starszego runu. Problem nie był w braku kolejnego streszczenia, lecz w braku kontroli jego integralności.

**Hipoteza:** nowa rozmowa powinna dostać nie tylko opis stanu, lecz pakiet, który potrafi zweryfikować. Stan kanoniczny jest maszynowo czytelnym JSON-em, Markdown jest generowanym widokiem, a Git zachowuje historię kolejnych wersji. Walidator sprawdza pełne SHA, relację anchor/base, dowody z przodków anchoru, brak niejawnego driftu kodu po anchorze, synchronizację widoku i czystość sprawdzanego checkoutu.

**Granica:** walidator repozytorium nie weryfikuje sam z siebie aktualnego CI, preview ani pełnego zachowania produktu. Nowa rozmowa nadal musi sprawdzić remote CI po dokładnym SHA, runtime i stan narzędzi. Wynik `RECOVERABLE` oznacza integralność pakietu, nie ukończenie produktu ani odzyskanie wszystkich transkryptów.

**Zasada:** ciągłość ma być podtrzymywana w trakcie pracy. Run powinien być bezpieczny do zatrzymania po każdym istotnym checkpointcie, nie dopiero wtedy, kiedy agent przewiduje koniec kontekstu.


## Wpis 004 — F1: warsztat sekwencji obrazów jako właściwy produkt tej linii

**Korekta zakresu (14 XII 2026):** agent tej linii odpowiada za F1 — warsztat sekwencji obrazów. Jaskinia jest medium/hostem, nie celem rozwoju. Poprzedni checkpoint błędnie przeniósł nadrzędną wizję Jaskini na linię narzędziową; został skorygowany w `KONTYNUACJA.json` i protokole. Issue #211 pozostaje źródłem dla linii platformowej.

**Pierwotny cel F1:** lokalne narzędzie, które przyjmuje wiele obrazów/renderów, analizuje możliwe grupy i kolejność, ujawnia luki, duplikaty i niejednoznaczności, pozwala ręcznie poprawić sekwencję, podglądać ją według jawnego modelu czasu i eksportować poprawnie taktowany GIF lub wideo. Pierwsze zastosowanie: turnaroundy i sekwencje renderów 3D. Bez uploadu źródeł, bez ukrytego zgadywania kolejności i bez trzymania całej dużej sekwencji w pamięci.

**Co jest faktem w donorze `probe/frame-maker-gif-now`:** istnieje strona `/narzedzia/gif-maker/` z importem plików i folderu, analizą numeracji, sekwencją ręczną, podglądem/FPS/reverse/ping-pong oraz eksportem GIF przez Worker z lokalnym fallbackiem. Wykorzystuje vendoryzowany `gifenc 1.0.3` z licencją MIT.

**Co sprawdziła Opera 14 XII:** `?selftest=1` osiągnęło 17/17 PASS na trzech syntetycznych PNG 48×48. Sprawdzono kolejność, dekodowanie, preview, strukturę GIF89a, liczbę klatek, transparent index i brak zewnętrznych żądań widzianych przez Resource Timing. To nie jest realny turnaround, test telefonu ani weryfikacja pobranego pliku poza stroną.

**Granice prototypu:** MP4/WebM nie są zaimplementowane; wynikowy strumień GIF pozostaje w pamięci do Blob; jest limit 16 megapikseli na klatkę; GIF ma 256 kolorów i przezroczystość 1-bitową. Nie zmieniaj tych ograniczeń z opisu na obietnicę.

**Status portu, gościa i importera (14 XII 2026, 12:36 UTC):** kod F1 został selektywnie skopiowany do `public/narzedzia/gif-maker/` na gałąź `experiment/sequence-workbench-bridge`; gałąź dawcy pozostaje zachowana. Jednoplikowy guest jest odtwarzalny z generatora: jeden inline `type=module`, bez zewnętrznych zasobów i Workera, z CSP `connect-src 'none'` / `worker-src 'none'`. CI dla exact SHA `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`: 1099/1099 testów Node PASS, strażnik i raport dokumentacji PASS; workflow zatrzymał się wyłącznie na nieaktualnym anchorze; po jego korekcie pełne CI 49287951437 dla SHA 2053e6013e305111410495acf1759bafcca5295a przeszło: 1099/1099 testów, strażnik, raport 29/29 i walidator ciągłości PASS. Opera: 18/18 selftest na prawdziwych PNG o rozszerzeniu `.frame` i MIME `application/octet-stream`; izolowany fixture hello/hi → Blob GIF89a → ACK PASS, bez `allow-downloads` i `allow-same-origin`. Importer nie filtruje po MIME/rozszerzeniu; rozpoznaje sygnaturę bajtów i pokazuje złe wejścia zamiast je po cichu pomijać. Produkcyjny rekord `gosc/1` istnieje, ale nie ma dowodu, że jego `kod/1` odpowiada temu artefaktowi; trzeba go zsynchronizować i przetestować na prawdziwej twarzy. Nadal brak fizycznego pobrania na dysk, jakości na realnych renderach 3D i pomiaru dużych sekwencji. MP4/WebM pozostaje osobnym etapem F1.

**Wniosek z feedbacku Muse (14 XII 2026):** nie utożsamiać GIF Makera z całą ambicją F1. Podstawową rzeczą roboczą jest **Sekwencja**; GIF jest jednym eksporterem. Wewnętrzne części F1 (Materiał, Sekwencja, Czas, Paleta, Enkoder, Eksport, Przepis, Sonda) powinny mieć jawne wejścia/wyjścia i dać się wyodrębniać, osadzać lub wypinać, ale nie należy z góry budować uniwersalnego edytora nodów ani abstrakcyjnego kernela. Wyspy mają wyłaniać się z rzeczywistego użycia, z rodowodem, kosztem i sondą.

**Granica odpowiedzialności:** linia F1 rozwija warsztat sekwencji i jego organy. `import_file`, wywoływanie czasowników gości, uwaga/budzenie, osadzanie gościa w gościu i ogólny system wzrostu Jaskini należą do linii medium. F1 może dostarczać konkretne przypadki i korzystać z tych zdolności, ale nie przejmuje ich roadmapy. `export_file` przekazuje jeden Blob do gospodarza; nie czyni wyniku trwałą rzeczą w Miejscu ani nie uruchamia deklarowanego `zloz-gif` programowo.

**Reguła rozwoju:** najpierw użyteczny warsztat i rzeczywiste sekwencje, potem najmniejszy organ z rzeczywistym kontraktem oraz sondą; uogólnienie dopiero po drugim niezależnym konsumencie.

**Dopisek — tożsamość Materiału (14 XII 2026):** rozszerzenie i MIME są etykietami od dostawcy pliku, nie dowodem formatu. Przy imporcie rozstrzyga podpis bajtów, potem dekoder, a następnie jawne metadane rzeczy (wymiary, nazwa/ścieżka i ewentualne ostrzeżenia). Nie należy usuwać źródeł, które nie weszły do aktualnej Sekwencji. To pierwszy konkretny kontrakt organu Materiał: przyjmuje dowolne pliki, klasyfikuje je na podstawie zawartości i zwraca jawny wynik poprawny/błędny, bez ukrywania wejścia.

## Wpis 005 — kampanie organów i ekologia Jaskini (14 XII 2026)

### Dwie skale, których nie wolno pomylić

Jaskinia ma ambicję być czymś więcej niż katalogiem narzędzi: środowiskiem, w którym zdolności, narzędzia, wiedza i relacje mogą powstawać, być odkrywane, używane, przekształcane i przekazywane. Nie należy jednak utożsamiać tej wizji z konkretną linią F1. **F1 pozostaje warsztatem sekwencji obrazów; Jaskinia pozostaje medium i osobną linią platformową.** Wspólny eksperyment może dostarczyć platformie dowodów, ale nie przejmuje jej roadmapy.

Robocza hipoteza nadrzędna: inteligencja środowiska nie wynika z liczby agentów ani liczby zapisanych narzędzi. Musi istnieć zamknięta pętla: potrzeba → powstanie zdolności → zrozumiały opis i pochodzenie → odkrycie przez innego uczestnika → użycie w jego własnej pracy → modyfikacja lub dalsze przekazanie → możliwość odtworzenia, skąd wziął się rezultat. Każde ogniwo wymaga osobnego dowodu.

### Co dziś rzeczywiście wiemy

- GIF Maker importuje istniejący moduł `sequence-names.mjs`; nowa strona `/narzedzia/sekwencja/` również importuje ten sam plik. To **współdzielenie źródła i funkcji przez statyczny import ESM**, nie wywoływanie jednego gościa przez drugiego.
- Nowa strona Sekwencja została zapisana na gałęzi w commicie `fba40ceb84ceaba3bafe8b80e0f3b06578702892`. Jej adres zwrócił 404 podczas pierwszej kontroli preview. Nie ma jeszcze dowodu, że ten widok działa w przeglądarce; testy kodu nie zastępują tej kontroli.
- Odczytane produkcyjne strony wysp Sekwencja i Czas pokazywały opis/placeholder, a nie działający przepływ wejście → wykonanie → wynik. Rekord z deklarowanym czasownikiem nie wystarcza do uznania zdolności za wykonaną.
- `gospodarz-okna.mjs` implementuje m.in. powitanie, czytanie, stan, zdarzenia i `export_file`. W sprawdzonym kodzie nie znaleziono ogólnego wywołania czasownika innego gościa. Nie wolno deklarować RPC ani kompozycyjności runtime bez znalezienia i przetestowania konkretnej drogi.
- `export_file` przekazuje pojedynczy Blob do gospodarza i kończy się gestem pobrania. Nie tworzy trwałej rzeczy w Miejscu, nie zapisuje przepisu i samo nie dowodzi transmisji wiedzy między mieszkańcami.

Rozróżniamy zatem cztery poziomy: **(1) współdzielenie kodu, (2) wymianę danych według kontraktu, (3) wywoływanie zdolności w runtime, (4) niezależne odkrycie i adopcję przez innego uczestnika.** Przejście jednego poziomu nie dowodzi następnego.

### Kampanie i bramki decyzyjne

**K0 — integralność i odzyskiwalność.** Utrzymać jedną gałąź eksperymentalną, nie dotykać `main` bez potrzeby, wiązać każdy wynik z dokładnym SHA, testować nowy widok w rzeczywistej przeglądarce i nie awansować statusu na podstawie samego CI. Checkpoint ma być poprawny po każdej istotnej zmianie. Nie tworzyć kolejnych gałęzi-preview bez potrzeby: każda nowa przestrzeń ma koszt.

**K1 — Sekwencja jako działający organ.** Doprowadzić nową stronę do działania na preview; sprawdzić pliki/katalogi, wejście tekstowe, grupowanie, luki, duplikaty, niejednoznaczności i niedopasowane wejścia. Rozdzielić czysty analizator od UI i ustalić stabilny, serializowalny wynik. Nie ukrywać plików nierozpoznanych. To ma być realny instrument, nie opis wyspy.

**K2 — drugi niezależny konsument.** Dopiero po K1 zbudować małego konsumenta, który ma własny cel, ale używa tego samego analizatora/kontraktu. Najbardziej naturalna hipoteza do sprawdzenia to arkusz kontaktowy/storyboard dla turnaroundu: szybkie porównanie orientacji i klatek bez tworzenia GIF-a. To propozycja, nie założenie o wymaganiu Właściciela. Jeżeli nie daje realnej wartości, odrzucić ją zamiast produkować narzędzie dla samej abstrakcji. GIF Maker i ten konsument mają wykazać, że kodu analizy kolejności nie trzeba kopiować.

**K3 — minimalny kontrakt i rodowód.** Z rzeczywistego użycia wyprowadzić wersjonowany kształt Sekwencji: źródła, ścieżki, kolejność i jej pochodzenie, ostrzeżenia, decyzje ręczne, metadane klatek oraz wersję analizatora. Dodać przepis operacji i sondę, która pozwala sprawdzić wynik. Oddzielić referencje do lokalnych File/Blob od serializowalnego opisu. Nie projektować uniwersalnego edytora nodów ani ogólnego kernela zanim drugi konsument nie wymusi konkretnych potrzeb.

**K4 — kompozycyjność medium.** Osobno zbadać, jak Miejsce, rekord `gosc/1`, rekord `kod/1`, deklarowane czasowniki, ramka i gospodarz łączą się w wykonaniu. Odpowiedzieć dowodem na pytania: kto może uruchomić zdolność, jak przekazuje argumenty, gdzie odbiera wynik, jak obsługiwane są błędy/limity/uprawnienia i czy rezultat zostawia rodowód. Jeśli wywołanie gościa przez gościa nie istnieje, najpierw sprawdzić, czy wspólny moduł, jawny adapter lub przepływ przez gospodarza rozwiązuje prawdziwy przypadek. RPC jest jedną z hipotez, nie celem.

**K5 — odkrywanie i adopcja.** Wykonać kontrolowaną próbę A→B→C z rzeczywistymi narzędziami i niezależnymi uczestnikami. A tworzy zdolność dla własnej potrzeby; B nie dostaje z góry nazwy, ID ani linku, tylko ma zwykłe możliwości odkrywania; C odtwarza pochodzenie i efekt z zapisanych śladów. Mierzyć odkrycie, zrozumienie, użycie, zmianę działania i koszt interwencji człowieka. Oddzielać brak odkrycia od braku potrzeby. Nie wymuszać adopcji ani nie tworzyć centralnego rankingu innowacji.

**K6 — pętla uczenia i utrzymania.** Dopiero gdy K5 da dane, porównać mechanizmy sygnału, słowa, historii, uwagi i powiadomień. Zachować rozdział między kodem, artefaktem, pamięcią, historią i uprawnieniami. Uczyć się także z porażek: nieużywany instrument może być poprawny; znaleziony instrument może być niezrozumiały; użyty instrument może nie zmienić niczego.

**K7 — F1 jako produkt użytkowy.** Równolegle, lecz bez mieszania odpowiedzialności platformowej, sprawdzić realny turnaround, fizyczne pobranie GIF, jakość ditheringu/przezroczystości, telefon oraz limity pamięci i anulowanie. Dopiero potem badać MP4/WebM i alternatywne enkodery. Akceptacja syntetyczna, CI i akceptacja Właściciela pozostają odrębnymi poziomami.

### Rozdział pracy z Muse i niezależny audyt

Muse powinien wnosić drugą linię myślenia, a nie tylko równoległą implementację. Najbardziej wartościowe zadania dla niego to: (a) niezależnie podważyć twierdzenia o działaniu produkcyjnych wysp i sposobie ich uruchamiania; (b) wskazać UX-owe braki na realnym procesie turnaroundu; (c) sprawdzić, czy drugi konsument ma rzeczywisty sens; (d) przed akceptacją wskazać błędy, których autor implementacji nie zauważył. Każdy wkład powinien zawierać źródło, dokładny artefakt/SHA, obserwację, ograniczenia i możliwy falsyfikator. Nie przypisujemy Muse wykonanych działań, dopóki nie pojawi się jego wynik.

Podział roboczy: ta linia utrzymuje mapę zależności, prawdziwość kontraktów, checkpointy i integrację dowodów; Muse może niezależnie atakować architekturę, runtime i użyteczność. Przy rozbieżności nie głosujemy na autorytet agenta — odtwarzamy próbę u źródła.

### Zasada przewodnia

Nie budujemy najpierw infrastruktury dla wyobrażonego ekosystemu, ale też nie redukujemy Jaskini do kolejnych stron HTML. Każda kampania ma wytworzyć realną zdolność i dowód, który otwiera następne pytanie. Najpierw działający organ i drugi konsument; potem minimalny kontrakt; następnie rzeczywista kompozycja i niezależna adopcja. Architektura ma wyłaniać się z udokumentowanego użycia, a nie zastępować je.


## Wpis 006 — korekta obrazu produkcyjnych wysp i pierwszy browser PASS Sekwencji (14 XII 2026)

### Korekta wcześniejszego audytu

Pierwszy odczyt stron wysp przez ekstraktor HTML pokazywał jedynie początkowy markup (np. „Gotowa.”), co doprowadziło do zbyt mocnego wniosku, że Sekwencja i Czas są placeholderami. Bezpośrednia inspekcja dynamicznego interfejsu w Operze skorygowała tę ocenę:

- **Sekwencja produkcyjna** przyjęła nieuporządkowane nazwy `turn_003.png`, `turn_001.png`, `turn_002.png` oraz `notatka.txt`; wynik zawierał jeden uporządkowany kandydat `turn_{frame}.png`, a `notatka.txt` pozostawała niedopasowana.
- **Czas produkcyjny** dla 30 klatek, 6 FPS i trybu loop wyświetlił mapowanie indeksów 0–11. Nie dowodzi to jeszcze integracji z GIF Makerem ani użycia tego samego modułu, ale jest działającą zdolnością UI.
- **Przepis produkcyjny** generuje JSON zawierający typ przepisu, nazwy klatek, FPS, tryb, zapętlenie, listę eksporterów i opisowy rodowód.

Nie należy zatem traktować istniejących wysp jako czystych placeholderów. Działają jako samodzielne, interaktywne przyrządy. Nadal nie ma dowodu, że jedna wyspa uruchamia czasownik drugiej w runtime.

### Istotna granica przepisu

Przepis jest obecnie serializowalnym opisem części ustawień, nie dowiedzionym, odtwarzalnym projektem. Same nazwy plików nie gwarantują, że inny uczestnik ma dostęp do źródłowych bajtów. Widoczny JSON nie obejmuje jeszcze dowiedzionej tożsamości treści źródeł, czasu per klatka, pełnych parametrów transformacji/koloru ani wersji algorytmu. `export_file` przekazuje Blob do toolbaru gospodarza; dokumentowany kontrakt nie zapisuje go w Miejscu. **„Przepis wygenerowany” ≠ „proces da się odtworzyć”.** To zadanie kampanii K3, nie powód do odrzucenia samej idei przepisu.

### Eksperyment branchowy potwierdzony

Strona `/narzedzia/sekwencja/` w gałęzi `experiment/sequence-workbench-bridge`, commit `fba40ceb84ceaba3bafe8b80e0f3b06578702892`, została otwarta w Operze na exact branch preview. Wbudowany samosprawdzian wyświetlił **SELFTEST PASS**: cztery pozycje wejściowe, jeden kandydat, luka numeracji 3, jeden unmatched `notes.txt`. To synthetic P3, nie ocena na plikach właściciela.

GIF Maker i nowa strona Sekwencja importują ten sam `sequence-names.mjs`. To rzeczywista reużywalność na poziomie modułu ESM pomiędzy dwoma widokami/stronami. Nie jest to jeszcze drugi niezależny cel użytkowy, RPC ani uruchamianie wyspy przez wyspę. Produkcyjna Sekwencja ma osobny hash kodu Miejsca; nie twierdzimy, że jest byte-for-byte identyczna z modułem branchowym.

### Most eksportu — oddzielić fixture od pełnej twarzy

PR #212 (`af252d030e5872bda1954457027de3f08046d40a`) został scalony do `main` i dodaje kontrakt `export_file`. W Operze produkcyjny fixture `/proby/export-file/` wykazał **4/4 PASS**: Blob dotarł do callbacku gospodarza, gość otrzymał ACK, rozszerzenie `.html` oraz MIME `text/html` zostały odrzucone. Pliki gospodarza i integracji twarzy w `main` oraz eksperymentalnej gałęzi mają identyczne blob SHA.

Przepis otwarty bezpośrednio jako top-level karta zwrócił „ta wersja Jaskini nie udostępnia export_file”. To oczekiwane: samodzielna karta nie ma gospodarza Jaskini. Nie wolno z tego wnioskować o błędzie mostu ani o działaniu mostu w pełnej twarzy. Test osadzonego Recipe w `/jaskinia/`, obejmujący `hi.umie`, przyjęcie Blob i pojawienie się przycisku `Pobierz`, pozostaje otwarty. Automatyzacja tego testu nie wystartowała z powodu niewystarczającego salda TinyFish; nie wykonano żadnych kliknięć w pełnej twarzy ani pobrań.

### Zmiana kolejności kampanii

1. **Najpierw pełna twarz i Przepis** — zweryfikować rzeczywiste ogłoszenie i przyjęcie `export_file` w oknie gospodarza. Fixture nie zamyka tej bramki.
2. **Potem odtwarzalność przepisu** — ustalić, czy istnieją źródła, do których da się wrócić, i czy JSON zawiera wystarczający opis operacji.
3. **Następnie drugi konsument** — wybrać rzeczywiście inny cel, np. contact sheet/storyboard turnaroundu, ale nie budować go wyłącznie po to, aby uzasadnić abstrakcję.
4. **Dopiero z użycia wyprowadzać kompozycję runtime** — odróżnić współdzielenie modułu, wymianę danych, wywołanie czasownika i adopcję przez innego uczestnika.

### Uwaga o ciągłości

CI `49295691253` potwierdziło testy Node, strażnika drzewa i graf DROGI; jedyny błąd dotyczył różnicy białych znaków między ręcznie odtworzonym `KONTYNUACJA.md` i źródłowym rendererem `tools/kontynuacja.mjs`. Przy kolejnych aktualizacjach należy używać dokładnych wcięć źródłowego renderera, nie własnej parafrazy jego formatowania.


## Wpis 007 — manifest danych sekwencji v1 (14 XII 2026)

### Dlaczego rozdzielamy analizę od transportu

Audyt `sequence-names.mjs` ujawnił świadomy, ale dotąd niewyodrębniony kompromis. `analyzeSequenceNames(inputs)` zachowuje `input` w każdym rozpoznanym/niedopasowanym elemencie. GIF Maker przekazuje tam natywne obiekty `File`; dzięki temu UI może odszukać oryginalny obiekt i dekodować jego bajty bez odtwarzania mapowania po samych nazwach. Jest to dobre dla lokalnego wykonania, ale nie jest stabilnym formatem przekazywania wyniku między narzędziami.

Dodano `createSequenceManifest(inputs)`, który wywołuje ten sam analizator, a następnie projektuje osobny, czysty dokument:

- `schema: "jaskinia.sequence-analysis"`, `version: 1`;
- `files`, `candidates`, `unmatched`, `ambiguous` jako serializowalne dane;
- `sourceIndex` łączy klatkę z pozycją w pierwotnej liście wejściowej;
- brak caller-owned `input`, natywnych File i Blob w manifeście.

Dotychczasowy `analyzeSequenceNames()` zachowuje referencje dla wewnętrznego UI. Nowa strona `/narzedzia/sekwencja/` używa już manifestu; GIF Maker nadal korzysta z bogatszego wyniku roboczego.

### Co ten dokument gwarantuje — i czego nie

Manifest odtwarza **interpretację nazw i kolejności w ramach tej konkretnej listy wejściowej**. Nie przechowuje źródłowych bajtów, nie gwarantuje rozwiązywalności ścieżki na innym urządzeniu, nie uwierzytelnia źródła i nie opisuje jeszcze kompletnego render pipeline. `sourceIndex` jest referencją pozycyjną, więc bez zachowania listy źródeł nie jest globalną tożsamością pliku. To transport manifestu v1, nie archiwum projektu ani pełny przepis renderowania.

### Sprawdziany dodane w repo

Nowy `sequence-names.test.mjs` obejmuje:
- sortowanie numerowanej sekwencji, wykrycie luki i zachowanie wejścia poza grupami;
- zachowanie referencji do obiektu wejściowego w wyniku roboczym;
- JSON round-trip manifestu bez przecieku obiektów caller-owned;
- odrębność sekwencji z różnych katalogów;
- cztery nakładające się interpretacje numeracji, które powinny pozostać oznaczone jako niejednoznaczne, a nie być po cichu rozstrzygnięte.

**Status po commicie:** implementacja i testy są na gałęzi `experiment/sequence-workbench-bridge`; pełne CI dla najnowszego commitu testowego `1ca4235eb5dcb9cbcd940fe9ff85e28bd5a0eb70` jest jeszcze do potwierdzenia. Samosprawdzian przeglądarkowy nowej strony przeszedł na poprzednim SHA implementacji manifestu `222b91a6fb09131e6a9ee356043c8400f337c3b7`.


## Wpis 008 — synchronizacja artefaktu gościa po zmianie shared module (14 XII 2026)

Zmiana `sequence-names.mjs` wpływa nie tylko na strony ESM. Jednoplikowy gość GIF Makera jest budowany przez `tools/buduj-gif-maker-gosc.mjs` i zawiera inline bundle tych modułów; test `tools/buduj-gif-maker-gosc.test.mjs` porównuje wygenerowany wynik z zapisanym `guest.html` byte-for-byte.

Pierwszy CI po zmianie manifestu wykrył drift artefaktu: 1102/1103 testów przeszło, a jedynym błędem była rozbieżność wygenerowanego HTML z `guest.html`. Przyczyna była prawidłowa — dodany eksport `createSequenceManifest`, indeksy źródeł i bezpieczna projekcja nie mogły pojawić się w starym inline bundle.

Zaktualizowano blok osadzonego modułu `sequence-names` w `guest.html` zgodnie z transformacją exportów z generatora. Nie zmieniano pozostałych modułów, CSS ani kontraktu hosta. Zmiana jest w commicie `9f10157b0229bee5781dfea7770a0df1b534363f`. **Nie nazywamy tego jeszcze potwierdzonym artefaktem generatora** — oczekujemy na test CI, który uruchamia rzeczywisty generator i porównuje cały plik byte-for-byte.

To jest istotna właściwość ekosystemu narzędzi: wspólny moduł wymaga utrzymania wszystkich form dystrybucji, w tym bundle'ów samodzielnych, a nie tylko importów ESM w preview.


## Wpis 009 — Materiał i hipoteza pierwszego łańcucha organów (14 XII 2026)

Świeży odczyt produkcyjnego Miejsca, akt **6387**, wykazał nową wyspę opublikowaną przez `agent-muse-2` o 13:29:21 UTC:

- Materiał — kod `387b20aee3b1db4d049693ca5fd68cbabe822fa1933b94dd6bdf22fa3bfe4e2d`;
- deklarowane wejście: lokalne pliki;
- deklarowany test: prawdziwy PNG o nietypowej nazwie przechodzi, fałszywy `.png` odpada;
- deklarowany wynik: obrazy z nazwą, MIME, sygnaturą, wymiarami i rodowodem.

Opera potwierdziła, że strona ma przycisk wyboru plików i opis przepływu. Nie wykonano selekcji żadnego pliku i nie odczytano wyniku, więc Materiał jest **opublikowanym organem z widocznym interfejsem, ale bez P2 funkcjonalnego PASS**. Nie wiemy jeszcze, czy jego wyjście jest dostępne dla Sekwencji, czy opiera się o oddzielną kopię mechaniki importu.

### Hipoteza łańcucha — pierwsza sensowna struktura zamiast katalogu wysp

Pojawia się możliwy przepływ:

1. **Materiał** — przyjęcie plików, rozpoznanie bajtów, metadane źródła i inspekcja.
2. **Sekwencja** — grupowanie, kolejność, luki, duplikaty, niejednoznaczność i jawne decyzje człowieka.
3. **Czas** — mapowanie czasu na indeks klatki w wybranym trybie.
4. **GIF Maker** — przetworzenie uporządkowanych klatek i eksport.
5. **Przepis** — zapis parametrów i opisu pochodzenia operacji.

To jest obecnie **hipoteza organizacji kompetencji**, nie istniejący pipeline. Samodzielne strony i deklarowane czasowniki nie dowodzą transferu danych. W szczególności nie wykazano wywołania `analizuj-sekwencje`, `graj-czas` ani `przyjmij-material` z innego organu. Jedynym udowodnionym wspólnym kodem jest statyczny import modułu ESM `sequence-names.mjs` przez GIF Maker i nowy widok Sekwencji w gałęzi eksperymentalnej. `export_file` przenosi Blob do toolbaru gospodarza, nie do innego gościa ani do trwałego magazynu Miejsca.

### Co wymaga sprawdzenia jako pierwsze

Nie projektować RPC na podstawie samego diagramu. Najpierw zbadać Materiał na prawdziwych plikach i znaleźć jego rzeczywisty typ wyjściowy. Następnie sprawdzić, czy Sekwencja może przyjąć ten sam opis wejść bez rekonstruowania go z nazw, oraz czy Przepis może zapisać źródła w sposób, który inny uczestnik potrafi odtworzyć. Gdy pojawi się dwa niezależne, rzeczywiste przypadki użycia, dopiero wtedy wyprowadzać minimalną wspólną warstwę transportu.

**Status repozytorium:** CI `49299764157` dla commit `b118869773c17c3872c90adfbdcc9bf22ed193d7` zakończone PASS — 1103/1103 testów Node, byte-for-byte test wygenerowanego `guest.html`, tree guard, DROGI i KONTYNUACJA. To pierwszy stabilny checkpoint po dodaniu manifestu Sekwencji v1.


## Wpis 010 — zdolność agentów do tworzenia i utrzymywania organów (14 XII 2026)

### To jest osobna kampania platformowa, nie podzadanie GIF Makera

Jeżeli Jaskinia ma być środowiskiem, które przekracza możliwości pojedynczego agenta, nie może zależeć od tego, że tylko jeden wyspecjalizowany uczestnik umie zostawić trwałe narzędzie w domu. **Zdolność do tworzenia organów musi sama stać się organem/platformową umiejętnością**: odkrywalną, udokumentowaną, ograniczoną uprawnieniami i dostępną niezależnym agentom.

Dostępne dowody są na razie niepełne: rekordy produkcyjne pokazują, że `agent-muse-2` opublikował i aktualizował wiele `gosc/1` (w tym GIF Maker v4, Sekwencję, Czas, Przepis i Materiał). W widocznym spisie `kod/1` nie było osobnych rekordów. To nie dowodzi, że publikacja jest wyłącznie uprawnieniem Muse — może istnieć inna ścieżka autoryzacji lub zapis kodu w samym rekordzie gościa. Nie wolno robić z obserwacji wniosku o prawach bez sprawdzenia mechanizmu.

### Kampania A — odtworzyć pełną drogę autora

Prześledzić od pustej potrzeby do aktualizacji istniejącego gościa:
1. jak agent odkrywa kontrakt i wzorce okna;
2. jak tworzy kod i wiąże go z hash/wersją;
3. jak uzyskuje uprawnienie do zapisu w Miejscu;
4. jak publikuje rekord `gosc/1` i jak wiąże go z obszarem, opisem i czasownikami;
5. jak aktualizuje własny organ bez nadpisywania cudzego;
6. jak właściciel widzi autora, zmiany, zgodność i możliwość cofnięcia wersji.

Każdy krok ma wskazać konkretny endpoint, kontrakt, rolę i dowód wykonania. Dokumentacja lub opis API nie zastępują próby.

### Kampania B — niezależny agent jako autor

Przeprowadzić mały eksperyment z innym agentem niż Muse (np. Opus lub Gemini), bez ręcznego przekazywania mu prywatnego klucza właściciela. Nie zakładamy bezwarunkowego prawa zapisu dla każdego agenta. Sprawdzamy, czy istnieje bezpieczna, delegowana ścieżka:
- tożsamość agenta i pochodzenie artefaktu;
- wąski zakres uprawnień (własny gość/obszar, nie cały dom);
- limit rozmiaru, zasobów i dozwolonych kontraktów;
- status roboczy/wersja próbna przed publikacją;
- jawna akceptacja lub polityka publikacji;
- aktualizacja, rollback i ślad audytowy.

Warunek sukcesu: agent, który nie jest Muse, potrafi samodzielnie przygotować, przetestować, opublikować i później poprawić mały użyteczny organ, bez ujawniania mu klucza właściciela i bez ręcznej interwencji w każdym kroku. Jeśli to niemożliwe, potrzebujemy nazwać dokładne ograniczenie i zaprojektować najmniejszy bezpieczny most.

### Kampania C — autorstwo jako pętla uczenia

Po publikacji sprawdzić, czy inne organy i agenci mogą znaleźć nowe narzędzie, zrozumieć jego wejścia/wyjścia, użyć go i zostawić informację zwrotną. Autorstwo nie kończy się na stworzeniu pliku. Pełny cykl to: potrzeba → prototyp → próba → publikacja → odkrycie → adopcja → poprawa → utrzymanie albo wycofanie.

Ta kampania jest jednym z warunków realizacji szerszej wizji Jaskini. Nie powinna być mieszana z F1 ani blokować jego eksperymentów. F1 może dostarczyć przykładowego organu; platforma ma nauczyć się, jak wielu niezależnych uczestników może takie organy tworzyć i utrzymywać.

## Wpis 011 — odzyskana linia Studio: klatki, rig, ruch i granice wspólnego modelu (14 XII 2026)

### Najpierw korekta mapy

„Frame Maker Studio” nie jest nazwą jednego odnalezionego repozytorium. Znalazłem jednak kilka realnych linii, które rozwiązują różne części problemu. Nie wolno ich zlewać:

1. **F1 / GIF Maker** — importuje gotowe obrazy-klatki, rozpoznaje kolejność, pozwala poprawić sekwencję, ustawia tempo i eksportuje GIF. To warsztat przetwarzania istniejących klatek, nie edytor źródłowej animacji ani rig.
2. **Studio R2 w Jozz-Cave-Workbench** — pozwala ręcznie rysować klatki źródłowe, dobierać ich czas, obserwować animację i oglądać jej żywy efekt w osobnym natywnym oknie świata. Edytowany dokument i symulacja żyją niezależnie od widoków.
3. **Jaskinia Materiały / Ruch** — dotyczy rzeczywistych modeli Blockbench/glTF, części, osi, pivotów i ręcznie wskazywanego ruchu. Wersja v6.4 jest opisana przez samych autorów jako próba, nie ostateczny język Studio; jest kinematyczna, nie fizyczna.
4. **Jozz Universal Rig Editor (JURE)** — odrębny, praktyczny warsztat wizualnego rigowania rzeczywistych assetów. Ma własny, owner-tested fundament i jawnie rozdziela źródło, authored rig, reprezentację, ewaluację i runtime.
5. **public/warsztat/ w Jaskini** — jest powierzchnią katalogu/projektowego warsztatu z filtrem Studio, nie dowodem istnienia gotowego Frame Maker Studio.
6. **Feniks-Studio** — osobne repozytorium, wstrzymane na polecenie Właściciela. Nie reaktywować dawnego planu bez nowej, jawnej decyzji.

### Studio R2 — technicznie dojrzały dawca, ale nadal syntetyczny

Gałąź Jozzpoly/Jozz-Cave-Workbench:
experiment/browser-studio-r2-source-world-2026-11-10

- HEAD: 08d3599c624975529c8f0407d6a87c5b8cefa1c6.
- Izolowany CI: https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/42878283069 — **SUCCESS**.
- Log potwierdza test modelu, uruchomienie skompilowanej prawdziwej Jaskini i dwa natywne okna, potem regresje powłoki: **52/52 layout i 76/76 state**.
- Model źródła: dokument 24×32, 4 przykładowe klatki z osobnymi czasami, edycje pikseli, historia i walidacja.
- Okno Źródło: ręczne malowanie, gumka, pipeta, wybór klatki, czas klatki, niezależny żywy podgląd, undo/redo, import/eksport JSON.
- Okno Świat: osobna symulacja statku i cząstek, pauza, sterowanie, zachowanie stanu przy zamykaniu i ponownym otwieraniu widoku.
- Krytyczny dowód: zmiana pikseli źródła aktualizuje istniejące instancje płomienia, nie resetując zegara świata, liczby emisji i pozycji/życia cząstek. Jednocześnie zegar edytora i zegar świata nie są tym samym zegarem.
- Test obejmuje rzeczywisty shell Jaskini, nie mock okien: focus, pointer events, maximize, zamknięcie/ponowne otwarcie okna, reload, eksport JSON, konflikt dwóch kart i blokadę cichego nadpisania.

To jest mocny dowód architektury dokumentu/życia widoku/symulacji. **Nie jest** jeszcze dowodem użyteczności na materiałach Właściciela: fixture płomienia jest syntetyczny. Nie ma pełnego importu dawnych assetów, warstw, pivotów, retimingu wielu warstw, efektów warunkowych, globalnego timelinu wielu warstw ani profesjonalnego magazynu wielourządzeniowego. R2 zakłada też, że stare instancje używają aktualnego źródła; alternatywa „snapshot przy emisji” pozostaje otwartą decyzją semantyczną.

Gałąź R2 jest rozbieżna względem aktualnego main Jozz-Cave-Workbench (30 commitów naprzód i 37 w tyle na ostatnim porównaniu). README jawnie zabrania traktowania jej jako gotowego wydania lub automatycznego merge. **Zachować ją jako zweryfikowanego dawcę dowodów; nie scalać jej w ciemno.**

### JURE — ważny, odrębny fundament 3D

Repozytorium: https://github.com/Jozzpoly/Jozz-Universal-Rig-Editor, main HEAD d971b8bef5dd7c65b78884b6b449e1f5ab0e7425, ostatni widoczny commit 15 VIII 2026.

README i docs/STATUS.md określają JURE jako praktyczny, wizualny warsztat rigowania assetów; fundament jest owner-tested, a projekt jest świadomie zatrzymany przed następną fundamentalną fazą projektową. Udowodnione elementy:
- rigid RigElement i lokalny RigFrame;
- Move/Rotate, world/local, preview/commit/cancel i undo/redo;
- deterministyczny RigDocument save/open;
- read-only SOURCE glTF/GLB z SHA-256 i deterministycznymi locatorami;
- niezależne wybory SOURCE i authored RIG;
- przestrzenny, responsywny warsztat i swobodna kamera.

BIND-00 na rzeczywistym glTF udowodnił pojedynczy rigid binding, ale **sfalsyfikował model singletona**: drugie wiązanie zastępuje pierwsze. Nie należy „naprawiać” tego przez ślepe zmienienie jednego pola w tablicę. Następna faza ma zaprojektować pełną ścieżkę: inspect → authored rig/frames/relations → wiele mapowań reprezentacji → diagnostyka → test kinematyczny → reset/save. Oryginalny plik użyty w teście nie jest canonical w repo; do reprodukcji potrzebny jest dokładny asset SHA fc1e8bd0e298a66fa79c43324708e281073ea8fb7a7aad2728702653705c0ee1, nie historyczny substytut.

**Istotna kolizja pojęć:** JURE RigFrame to sztywna lokalna rama/punkt odniesienia (pivot, oś, mocowanie, hardpoint), nie klatka animacji. Nie współdzielić ich nazwy jako jednego typu ani nie zlewać schematów. Równie ważne: pochodzenie SOURCE jest czymś innym niż mapowanie reprezentacji; authored neutral truth jest czymś innym niż evaluated motion. JURE nie powinien automatycznie dziedziczyć UI, modelu danych ani nieudowodnionych ograniczeń R2.

### TAKT — nierozpoznana referencja

Przeszukałem dostępne repozytoria Jaskinia, Jozz-Cave-Workbench, JURE, FrameMatter-Lab, Jozz-Commons, Shared-Work-Medium-Lab i Feniks-Studio pod nazwą TAKT/„takt”. Nie znalazłem potwierdzonego repo, pliku, gałęzi ani dokumentu o tej nazwie. Nie utożsamiam więc TAKT z wyspą Czas, stoperem ani time engine. To osobna referencja do odzyskania ze źródła, nie luka do wypełnienia zgadywaniem.

### Wniosek projektowy: Studio nie może mieć jednego znaczenia słowa „frame”

Potrzebne są osobne, typowane byty i adaptery:

- **Animation/Image Frame** — obraz/stan klatki w sekwencji, ma kolejność i czas ekspozycji.
- **RigFrame** — lokalna sztywna rama geometryczna w authored rig, ma właściciela i transformację.
- **Source Asset/Revision** — konkretne źródło (plik/model/obraz), jego tożsamość i dokładna wersja.
- **Rig Representation Binding** — jawne mapowanie authored elementów na części źródłowej reprezentacji; potencjalnie wiele równocześnie.
- **Authored Animation / Motion** — ręcznie tworzony przebieg zmian w czasie, oddzielony od neutralnego rig.
- **Evaluated Instance / World Simulation** — wynik zastosowania animacji/ruchu w świecie; ma własny cykl życia i czas.
- **Rendered Frame / Export Artifact** — wynik renderowania lub kodowania, nie źródłowa prawda projektu.
- **Recipe / Provenance** — opis kroków, wersji narzędzi, ustawień i źródeł; nazwy plików same w sobie nie zapewniają odtwarzalności.

Z tego wynika też podział zegarów: czas edycji/wyboru klatki, playback animacji, czas symulacji świata i czas renderowania/eksportu nie mogą przypadkowo sterować sobą nawzajem. Mogą być jawnie synchronizowane przez konkretne operacje, ale nie są jednym globalnym zegarem.

### Kampanie rozwoju Frame Maker Studio

**FM0 — odzyskanie intencji i nazewnictwa.** Odzyskać konkretny kontekst linii TAKT i dokładne znaczenie Frame Maker Studio. Nie odblokowywać Feniks-Studio przez podobieństwo nazwy. Zestawić realne użycia Właściciela (3D turnaround, voxel/vehicle, ręczne klatki, rigowanie) z istniejącymi dawcami.

**FM1 — trzy prawdy, jeden warsztat.** Zaprojektować granicę pomiędzy SOURCE, AUTHOR i EVALUATED/WORLD. Sprawdzić model R2 dwóch widoków i dwóch zegarów, bez kopiowania go jako uniwersalnej architektury. W JURE zachować rozdział authored neutral truth i representation/evaluation.

**FM2 — prawdziwy przepływ 3D → klatki.** Wybrać jeden rzeczywisty asset i jeden krótki, ręcznie kontrolowany ruch. Autor ustala pivot/relację, przebieg/pozycje i kamerę; narzędzie renderuje klatki do sekwencji. Klatki można ręcznie przeglądać, poprawiać kolejność/czas i eksportować. Nie zastępować autorskich decyzji proceduralną automatyzacją. Najpierw falsyfikować przepływ na pojedynczym obiekcie, nie budować od razu systemu animacji całej gry.

**FM3 — drugi rodzaj źródła.** Sprawdzić, czy ten sam warsztat potrafi użyć źródłowej animacji 2D/pixel (dawca R2) obok importowanych renderów 3D, bez udawania, że ich wewnętrzne formaty są identyczne. Wspólny ma być workflow i kontrakt operacji, niekoniecznie struktura pikseli.

**FM4 — czas i semantyka instancji.** Wyodrębnić jawne operacje scrub/playback/loop/reverse/ping-pong, retiming oraz synchronizację playbacku z symulacją. Zbadać, kiedy istniejąca instancja świata śledzi aktualne źródło, a kiedy zachowuje snapshot z chwili utworzenia. Decyzję podejmować zależnie od domeny (np. ogień/live source vs asset history), nie jednym globalnym przełącznikiem bez uzasadnienia.

**FM5 — zapis, pochodzenie i odtwarzanie.** Zaprojektować projekt/manifest łączący identyfikatory źródeł, hash/revision, rig, animację, mapowania reprezentacji, kamerę, sekwencję klatek, ustawienia renderu i wersje eksporterów. Oddzielić metadane od bajtów assetów. Wykrywać zewnętrzne zmiany i blokować ciche nadpisanie. Recipe ma odtwarzać pracę lub jawnie wskazywać brakujące źródła — nie tylko wypisywać nazwy plików.

**FM6 — dojrzewanie platformy i niezależni autorzy.** Po sprawdzeniu rzeczywistego przepływu przenieść potrzebne mechanizmy do wspólnych organów Jaskini. Niezależny agent ma móc stworzyć, sprawdzić, opublikować i utrzymać własny organ w ograniczonym obszarze, bez otrzymywania klucza Właściciela. Inny agent ma go odnaleźć i zaadoptować bez ręcznie dostarczonego linku. Nie budować generycznego RPC/node editor/plug-in kernel przed realnym przypadkiem wymagającym takiej warstwy.

### Pierwsza kolejność prac — bez wielkiej fuzji

1. Zachować obecne green checkpointy F1 i R2 jako oddzielne dowody.
2. Rozpoznać TAKT z właściwego kontekstu; na razie nie projektować go z nazwy.
3. Zestawić JURE RigDocument, Studio R2 source-v1, sekwencję F1 i model Materiały/Ruch na poziomie granic i adapterów, nie wspólnego monolitycznego schematu.
4. Wybrać jeden niewielki rzeczywisty przepływ 3D → ręcznie przeglądane klatki → eksport, z możliwością cofnięcia każdego kroku.
5. Dopiero po takim teście określić, jaki wspólny obiekt projektu/timeline i jakie mosty są konieczne.

**Zasada:** Frame Maker Studio powinno zwiększać sprawczość autora: precyzję, widoczność, możliwość cofania, eksperymentowania i ponownego użycia. Nie powinno zmuszać do wyboru między ręczną kontrolą a inteligentną pomocą, ani spłaszczać obrazu, geometrii, rigowania, ruchu i czasu do jednego pojęcia.


## Wpis 012 — przywrócenie nadrzędnej linii Frame Maker Studio (14 XII 2026)

Wcześniejsza praca F1 nad GIF Makerem, Sekwencją i manifestem była wartościowym eksperymentem reużywalności, ale nadmiernie przesunęła środek ciężkości na analizę sekwencji. Odzyskane źródła właścicielskie i Commons pokazują, że to nie jest główna linia Studio.

**Nadrzędna decyzja pozostaje: nowy rdzeń Studio korzysta z Jaskini jako jednego Domu, ale wspiera wiele wyspecjalizowanych pracowni i domenowych modeli.** Nie budujemy drugiej Jaskini, nie kontynuujemy Asset Lab 02 jako produktu i nie zamrażamy uniwersalnego schematu klatek/rigów/światów. Najpierw należy dowieść jakościowo nowej sprawczości autora w realnym kontekście.

Najbliższy mocny eksperyment to R3: bezpośrednia zmiana przyczyny zachowania — wskazanie i przeciągnięcie anchoru/direction emitera w widoku świata, przy zachowaniu niezależnego źródła, cofania gestu i jawnego porównania LIVE BINDING kontra SNAPSHOT AT EMISSION. Równolegle trzeba potwierdzić, że to rzeczywiście stanowisko pracy w natywnym Domu Jaskini, a nie osobna aplikacja z własnym window managerem.

Dodano nadrzędną mapę i kampanie do [docs/frame-maker-studio/PLAN_KAMPANII.md](../docs/frame-maker-studio/PLAN_KAMPANII.md). Obejmuje ona FM0–FM7, odzyskanie TAKT, host/workspace, R3, A/B warstw kontra obiekt/relacja, rozdział zegarów, falsyfikację przez 3D/JURE/Coopege, odtwarzalność projektu i autorstwo organów.

**Korekta po odzyskaniu artefaktu:** poprzednie zdanie o nierozpoznanym TAKT jest nieaktualne. Plik `takt-warsztat-czasu.html` potwierdza osobisty warsztat czasu pracy: stoper, wpisy ręczne, dzienny bilans, historię oraz eksport CSV/JSON, z lokalnym zapisem offline. Nie ma importu JSON. TAKT pozostaje odrębnym organem czasu pracy; nie jest timeline animacji ani symulacji. Szczegóły i granice opisano w sekcji 5 planu kampanii.

Zmiana zakresu: kolejne działania tej linii powinny priorytetowo służyć odzyskaniu TAKT, świeżemu audytowi hosta Jaskini i przygotowaniu R3. F1 pozostaje zachowanym dawcą i testem pipeline'u, ale nie jest już domyślną osią całego Studio.


## Wpis 013 — R3: pierwszy natywny PASS i nierozstrzygnięta ergonomia ruchomej referencji (14 XII 2026)

### Co zostało sprawdzone

Repozytorium dawcy: Jozzpoly/Jozz-Cave-Workbench  
Gałąź: experiment/studio-r3-emitter-authoring-2026-12-14  
HEAD: 767c6e61c64841be535e0448ebd24fe7751ebb3d  
CI: [49377619455 — SUCCESS](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49377619455)

Log dokładnego runu potwierdza:
- testy składni i modelu źródła;
- kompilację prawdziwej starej Jaskini;
- natywną regresję Studio R2;
- natywny test R3: bezpośrednie authoring kotwicy i kierunku emitera, undo jednym gestem, semantyka LIVE vs SNAPSHOT;
- regresje układu i stanu starej powłoki;
- archiwizację zrzutów CI.

**Poziom dowodu:** P2 — syntetyczny scenariusz E2E w skompilowanym, natywnym shellu starej Jaskini. Nie jest to P3 na aktualnym produkcyjnym Domu, test Opery ani P4 Owner acceptance. Nie ma jeszcze porównania z inspektorem ani próby na rzeczywistym modelu 3D.

### Co naprawdę rozstrzygnęliśmy

Bezpośredni gest nie jest już tylko obrazkiem na canvasie: test potwierdza rozpoczęcie i zakończenie transakcji, zmianę kotwicy/kierunku oraz cofnięcie i ponowienie. Źródło i żywy świat pozostają odrębne; zmiana źródła nie ma prawa po cichu resetować świata, a LIVE/SNAPSHOT jest jawną semantyką istniejących emisji.

### Czego jeszcze nie wiemy

Test zatrzymuje cały świat na czas przeciągania, aby statek nie poruszał się pod wskaźnikiem. To uczciwy sposób ustabilizowania układu odniesienia w teście, ale może być zbyt kosztowny jako codzienny gest autora. Nie wiemy jeszcze, czy:
- autor powinien móc przypiąć/ustabilizować tylko ramę odniesienia obiektu, pozostawiając cząstki i zegar symulacji w ruchu;
- lepszy jest uchwyt kotwicy/kierunku, czy transformacja obiektu i jego origin plus inspektor;
- gest w widoku świata pozostaje czytelny, gdy obiekt porusza się, obraca albo ma więcej niż jedną relację.

Nie wdrażać automatycznie „zamrażania tylko referencji”. Najpierw porównać warianty na identycznej scenie i rozdzielić: ruch obiektu, ruch wskaźnika, transformację lokalną, preview gestu oraz commit transakcji. To nowa hipoteza ergonomii, nie wynik obecnego CI.

### Następny ruch

Przygotować mały A/B na tym samym emiterze:
- A: wybór obiektu → edycja origin/transform → jawny parametr kierunku;
- B: bezpośrednie uchwyty kotwicy i kierunku;
- oba: jeden gest, natychmiastowy preview, jeden undo, brak utraty źródła, obserwacja istniejących instancji;
- dodatkowa próba: obiekt w ruchu, bez globalnej pauzy, z jawnym pokazaniem układu odniesienia.

Kryterium nie jest „mniej kliknięć”. Jest nim mniejszy koszt przejścia od zauważonego skutku do właściwej przyczyny, bez utraty orientacji w świecie i bez niejawnego resetowania symulacji.

### R3b — stabilna referencja, żywy świat (CI PASS; Owner UX nierozstrzygnięte)

Po pierwszym PASS globalna pauza okazała się zbyt topornym sposobem stabilizacji układu odniesienia. Na gałęzi Jozz-Cave-Workbench, SHA `50a9cde51bc956aa000326c845c2ee23fb84ea80`, zmieniono model: podczas transakcji kotwicy/kierunku faza ruchu statku zostaje chwilowo zamrożona, ale zegar symulacji, emisja i ruch istniejących cząstek nadal trwają. Faza ruchu jest osobnym zegarem; w zwykłym trybie podąża za czasem świata także przy sterowaniu ręcznym, a gest pauzuje wyłącznie ten tor, zachowując dotychczasową semantykę auto/manual.

Interfejs komunikuje „EDYCJA RELACJI · OBIEKT STABILNY”. Test modelu sprawdza wzrost czasu świata, trwające emisje, stabilność referencji i wznowienie ruchu automatycznego po commicie. Test natywny wykonuje gest bez globalnej pauzy.

CI [49403342946](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49403342946) zakończyło się **SUCCESS**; jedyny job `verify` również ma `success`. To **P2 — syntetyczny test modelu i natywnego shellu starej Jaskini**. Nie jest to Owner UX PASS, próba w nowym hostcie ani transfer na rzeczywisty model 3D.

**Wniosek:** można utrzymać stabilną referencję bez zatrzymywania całego świata. Nie wiemy jeszcze, czy „obiekt stabilny podczas gestu” jest naturalnym modelem interakcji dla autora, czy tylko technicznym obejściem. Nie wolno uznać samego zielonego CI za rozstrzygnięcie UX.

### Następny eksperyment — bezpośredni uchwyt kontra origin/inspektor

Na identycznej scenie porównać:
- **A — obiekt/origin/inspektor:** wybór obiektu, edycja origin/transform i jawna zmiana relacji/kierunku;
- **B — bezpośrednie uchwyty:** przeciąganie kotwicy i kierunku w widoku świata.

Oba warianty muszą zachować: żywy czas świata i cząstki, widoczny układ odniesienia, natychmiastowy preview, jedną odwracalną transakcję, brak utraty źródła i czytelne rozróżnienie ruchu obiektu od zmiany relacji. Nie optymalizujemy liczby kliknięć. Rozstrzygamy, który język pozwala szybciej i pewniej przejść od zauważonego skutku do właściwej przyczyny. Możliwe, że najlepszy warsztat zachowa oba sposoby, jeśli służą różnym skalom precyzji.


## Wpis 014 — R3c: bezpośrednie uchwyty kontra inspektor relacji (15 XII 2026)

### Intencja

R3b pokazało technicznie, że można stabilizować lokalny obiekt odniesienia bez zatrzymywania zegara świata i istniejących cząstek. Nie rozstrzygnęło jednak, czy bezpośredni gest jest najlepszym językiem authoringu. R3c sprawdza alternatywę bez zmiany modelu domenowego.

### Implementacja na gałęzi dawcy

Repozytorium: [Jozz-Cave-Workbench](https://github.com/Jozzpoly/Jozz-Cave-Workbench)  
Gałąź: `experiment/studio-r3c-inspector-ab-2026-12-15`  
HEAD w chwili wpisu: `7a4f75534764a0afc19df747a7cbb9d64a407112`  
Draft PR: [#24 — direct handles vs numeric relation inspector](https://github.com/Jozzpoly/Jozz-Cave-Workbench/pull/24)  
CI: [49459460318](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49459460318) — **IN PROGRESS**; model/syntax, compile, R2 native and R3c native steps passed; legacy layout/state regressions are still running.

Dodano inspektor liczbowy kotwicy i kierunku obok bezpośrednich uchwytów. Oba sposoby modyfikują tę samą relację emitera, używają tej samej transakcji i historii undo. Edycja inspektora ma roboczy preview; zatwierdzenie zapisuje jeden gest, anulowanie przywraca stan. Podczas edycji świat ma pozostać żywy, a sam obiekt odniesienia stabilny. Wejście liczbowe jest walidowane; pointer gesture nie może połączyć się z aktywnym szkicem inspektora.

### Zakres dowodu i ograniczenia

CI [49459460318](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49459460318) zakończyło się **SUCCESS** dla HEAD `7a4f75534764a0afc19df747a7cbb9d64a407112`. Wszystkie kroki: model/składnia, kompilacja starej Jaskini, R2 native, R3c native, legacy layout/state i archiwizacja — `success`. Poziom dowodu: **P2 — syntetyczny test E2E w natywnym shellu starej Jaskini**. Nie jest Owner UX PASS, nie dotyczy aktualnego hosta Jaskini ani rzeczywistego assetu 3D.

Pierwsza próba ujawniła, że inspektor został wstawiony pod płótnem i nachodził na obszar uchwytu kierunku; po przeniesieniu do układu obok sceny gest znów jest dostępny. Kolejny błąd testu wynikał z odwołania do zmiennej Node z predykatu uruchamianego w kontekście strony; przekazano wartość jako argument Playwright. Następna awaria dotyczyła testu LIVE: zmieniał on pojedynczy piksel wyłącznie w klatce 1, choć cząstki mogły w danym momencie wyświetlać inne klatki. Test aktualizuje teraz ten sam punkt we wszystkich czterech klatkach. Te awarie nie zostały zamaskowane — każda doprowadziła do korekty kompozycji lub scenariusza testowego.

### Kryterium rozstrzygnięcia

Nie chodzi o wybór jednego zwycięzcy na siłę. Bezpośrednie uchwyty mogą być lepsze do intuicyjnego, przestrzennego kształtowania relacji; inspektor może być lepszy do precyzyjnego strojenia, powtarzalności i dostępności. Obecny test dowodzi tylko, że oba kanały technicznie edytują tę samą relację i historię. Nie mierzy kosztu poznawczego, intuicyjności ani preferencji autora; te pytania pozostają otwarte. Draft [PR #24](https://github.com/Jozzpoly/Jozz-Cave-Workbench/pull/24) zachowuje to rozróżnienie.


### Granica dalszego transferu do 3D — JURE (odczyt 15 XII 2026)

JURE pozostaje osobnym, świadomie wstrzymanym projektem; w tej linii odczytano wyłącznie jego kanoniczne README, STATUS i ARCHITECTURE, bez zmian w repozytorium. Jego owner-tested fundament rozdziela SOURCE, authored RIG, representation binding i evaluated motion. BIND-00 wykazał, że jeden rigid binding działa na jednym prawdziwym skin joint, ale singleton binding nie obsługuje wielu mapowań i nie jest modelem docelowym.

Ważna blokada dowodowa: dokładny glTF użyty w owner-tested BIND-00 (OneSided_Steering_Suspension_Rig.gltf, SHA-256 `fc1e8bd0e298a66fa79c43324708e281073ea8fb7a7aad2728702653705c0ee1`) nie jest przechowywany kanonicznie w repo JURE. Repo wymaga uzyskania dokładnego assetu ze źródła Właściciela i weryfikacji SHA; nie wolno podmieniać go historycznym modelem JV. `src/fixtures/synthetic-rig.ts` jest tylko syntetycznym dokumentem rig, nie zastępuje źródłowej geometrii.

Dlatego kolejny transfer do 3D ma dwie odrębne ścieżki: (1) można przygotować syntetyczny adapter/test interakcji bez udawania realnego assetu; (2) realną falsyfikację na JURE wolno zaliczyć dopiero po uzyskaniu dokładnego źródła i weryfikacji SHA. Nie modyfikować JURE ani nie „naprawiać” BIND-00 przez zamianę singletona na tablicę. Najpierw porównać kompletną ścieżkę SOURCE → authored frames/relations → wiele mapowań → evaluated view → reset/save.


### R3c — domknięcie checkpointu i ścieżka do 3D (15 XII 2026)

Po poprawkach pełny CI `49459460318` przeszedł. Rozwiązane problemy testu nie zostały ukryte: inspektor przeniesiono z obszaru nachodzącego na płótno do układu obok sceny; argument predykatu Playwright jawnie przekazuje wartość z kontekstu Node; test LIVE zmienia wspólny piksel we wszystkich czterech klatkach, by nie zależeć od przypadkowego wieku cząstek. Dodano też walidację pustych pól i niezerowego kierunku; niepoprawny szkic pozostaje widoczny, blokuje commit i może być anulowany.

**Ważna korekta interpretacji:** to nie jest pełne A/B UX obiektu/origin kontra gest. A jest inspektorem liczbowym relacji emitera, B bezpośrednimi uchwytami kotwicy/kierunku. Test bada ich techniczny parytet na tej samej relacji, nie to, która metoda jest łatwiejsza dla człowieka. Ostateczny wybór pozostaje otwarty.

W PR [#24](https://github.com/Jozzpoly/Jozz-Cave-Workbench/pull/24) utrzymano Draft, bez merge i bez deploy. `main` pozostaje nietknięty. Brak Owner UX PASS.

**3D/JURE:** odczytane README/STATUS/ARCHITECTURE JURE potwierdzają owner-tested rigid rig foundation i BIND-00, które wykazało działanie jednego exact glTF skin-joint binding oraz sfalsyfikowało singleton jako architekturę wielu reprezentacji. Źródłowy asset `OneSided_Steering_Suspension_Rig.gltf` o SHA-256 `fc1e8bd0e298a66fa79c43324708e281073ea8fb7a7aad2728702653705c0ee1` nie jest w repo JURE. Bez exact assetu nie wolno ogłaszać realnej reprodukcji ani używać historycznej geometrii jako substytutu. Można przygotować syntetyczny test interakcji/adaptera, ale musi pozostać oznaczony jako synthetic; prawdziwa falsyfikacja wymaga dokładnego źródła i SHA. W tej linii JURE pozostaje read-only.


## Wpis 015 — R3d: własność transakcji i cykl życia widoku (15 XII 2026)

### Dlaczego ten test był konieczny

R3c wykazało, że inspektor i gest bezpośredni mogą edytować tę samą relację. R3d bierze na cel mniej widoczny, ale fundamentalny problem stanowiska: transakcja ma właściciela. Zamknięcie jednego widoku nie może anulować cudzej pracy ani pozostawić osieroconego szkicu, który blokuje kolejne widoki.

### Zmiana i zakres testu

Repo: [Jozzpoly/Jozz-Cave-Workbench](https://github.com/Jozzpoly/Jozz-Cave-Workbench)  
Gałąź: `experiment/studio-r3c-inspector-ab-2026-12-15`  
HEAD: `bc6609e7cc408f5532fa5be2431329d97a653cad`  
Draft PR: [#24 — direct handles vs numeric relation inspector](https://github.com/Jozzpoly/Jozz-Cave-Workbench/pull/24)  
CI: [49463001361 — SUCCESS](https://github.com/Jozzpoly/Jozz-Cave-Workbench/actions/runs/49463001361).

Test natywny sprawdza oba kierunki własności:
- właściciel szkicu otwiera drugie okno; jego pola inspektora są zablokowane;
- zamknięcie nie-właścicielskiego okna pozostawia szkic, wartość roboczą i kontrolki właściciela;
- zamknięcie właściwego właściciela anuluje szkic, przywraca poprzednią relację i odblokowuje pozostały widok.

Dodatkowo testuje puste pola, zerowy wektor, brak możliwości commitu niepoprawnego szkicu, anulowanie, undo, LIVE/SNAPSHOT, żywy czas świata i stabilną referencję. Pełny CI przeszedł: model/składnia, kompilacja starej Jaskini, R2 native, R3d native, legacy layout/state i archiwizacja.

### Granice dowodu

To **P2 — syntetyczne E2E w natywnym shellu starej Jaskini**. Nie jest Owner UX PASS, nowym hostem ani realnym 3D. Zrzut końcowy pokazuje źródło i toast zamknięcia okna, nie panel inspektora; za działanie inspektora i cykl życia odpowiadają asercje testu, nie obrazek. PR #24 pozostaje Draft, bez merge/deploy. `main` jest nietknięty.

### Wniosek

Nie każda operacja może być po prostu globalnym stanem edytora. Gdy kilka widoków współdzieli jeden dokument/świat, trzeba oddzielić: kto posiada szkic, kto może go zatwierdzić/anulować i co oznacza disposal widoku. To nadal lokalny kontrakt eksperymentu, nie uogólnione API całej Jaskini. Uogólniać dopiero wtedy, gdy kolejny niezależny organ wykaże tę samą potrzebę.

### Następny krok

R3e: Owner UX A/B na dostępnym, odizolowanym preview. Dopiero po faktycznej ocenie ergonomii zdecydować, czy utrzymać oba kanały, zmienić ich hierarchię czy odrzucić jeden. R4/3D pozostaje oddzielną kontrpróbą; JURE exact source nie jest kanonicznie obecny w repo i wymaga SHA-verified retrieval.


## Wpis 016 — audyt granicy nowej Jaskini dla Frame Maker Studio (15 XII 2026)

### Źródła i exact stan

- Nowa Jaskinia `main`: HEAD `af252d030e5872bda1954457027de3f08046d40a`.
- `docs/przyrzad/KONTRAKT.md`: blob `c5fd27e88aace6c9f3bbad993488184558149cd6`.
- `twarz/jaskinia/52-przyrzady.js`: blob `026e7c3afc5d078f63583c80819cfba269dd7370`.
- `public/gospodarz-okna.mjs`: blob `b7898f18379b2ee5ecf86432c77bfa81052c2df2`.

### Co obecna twarz naprawdę udostępnia

Przyrząd jest stroną w `iframe`, a nie natywnym typem okna z dostępem do DOM/workspace gospodarza. Gość z Miejsca używa `sandbox="allow-scripts allow-pointer-lock"`: bez `allow-same-origin`, bez `allow-downloads` i bez dostępu do pamięci/DOM strony gospodarza. Okno może pozostać załadowane podczas zmiany układu, ale to tylko żywy runtime w bieżącej sesji, nie trwały dokument projektu.

Obecna twarz `/jaskinia/` ma w kodzie `GOSC_PISZE = false`, uruchamia gospodarza w pokoleniu 2, ustawia `wolnoSiedlisko: false` i deklaruje `umie: ['look', 'export_file']`. Gość może korzystać z ograniczonych odczytów `okno/2`. Wspólny host zna również `move` oraz `save_state` (przez `mostSiedliska.zapiszStan`), ale bieżąca konfiguracja twarzy odmawia obu ścieżek: ruchu nie dopuszcza `wolnoRuch`, a zapis siedliska jest wyłączony przez `wolnoSiedlisko:false`/pokolenie 2. Nie zakładać, że istnienie handlera w gospodarzu oznacza dostępność zapisu w każdym oknie.

### Dlaczego export_file nie wystarcza dla Studio

`export_file` przyjmuje Blob do paska gospodarza i kończy się jawnym gestem pobrania. Limit próby: 64 MiB, jeden oczekujący plik na całą twarz; wynik nie jest zapisywany w Miejscu i nie wraca do przyrządu. Gospodarz normalizuje nazwę i sprawdza deklarowany MIME, ale nie analizuje sygnatur bajtów. To dobry wąski most dla eksportu GIF/obrazu, lecz nie zapis źródłowego dokumentu, nie historia rewizji, nie wspólna sesja dwóch widoków i nie odzyskiwanie pracy po odświeżeniu.

### Decyzja dla linii R3 / Frame Maker Studio

R3 z `Jozz-Cave-Workbench` jest eksperymentem w starej, natywnej powłoce Jaskini. Nie można go „opublikować” jako zwykłego gościa i twierdzić, że zachowano jego semantykę: guest iframe nie ma wspólnego runtime/DOM, a obecna twarz nie daje mu trwałego zapisu. Nie dodawać `allow-same-origin` ani `allow-downloads` jako obejścia.

Następny szew jest po stronie platformy: albo natywny, pierwszostronny sposób uruchomienia pracowni w oknach Jaskini, albo jawna, wąska zdolność dokumentu/projektu z tożsamością, rewizją, kontrolą uprawnień i zapisem/odtworzeniem. Nie projektować obu naraz i nie tworzyć plugin kernela. Wyprowadzić minimalny kontrakt z jednego realnego przypadku: ten sam dokument źródłowy, drugi widok świata, odwracalna zmiana relacji, zamknięcie/ponowne otwarcie i odzyskanie pracy. To wymaganie przekazać linii Opus/Astra jako granicę hosta; nie implementować w tej gałęzi konkurencyjnego gospodarza.

Owner UX trial R3e pozostaje wstrzymany, dopóki nie ma odizolowanego preview w rzeczywistym nowym hoście. P2 native CI starej powłoki nie zastępuje tego testu.


## Wpis 017 — krytyczny audyt podstawy FM1: Pracownia / Przestrzeń / natywny shell (15 XII 2026)

### Pytanie

Czy FM1a w `/pracownia/` rozwija jedno stanowisko twórcze w istniejącym Domu, czy tworzy drugi menedżer okien obok istniejącego shellu Jaskini?

### Fakty z kodu nowej Jaskini — exact `main` `af252d030e5872bda1954457027de3f08046d40a`

**Natywna Przestrzeń istnieje naprawdę w istniejącym shellu.**

- `twarz/jaskinia/40-types.js` deklaruje bazowe `TYPES`, a `twarz/jaskinia/54-przestrzen.js` rozszerza je przez `Object.assign(TYPES, ...)`. Ten porządek jest celowy: plik 54 musi wykonać się po 40, bo wcześniejszy dostęp do `const TYPES` trafiłby w temporal dead zone.
- `twarz/jaskinia/50-shell.js` zapewnia Przestrzeni ten sam cykl życia co pozostałym oknom: `renderWin`, `dispose`, `onDispose`, `onSt`, `busy`, `openType`, split/floating/focus i wspólny zapis powłoki. Przestrzeń nie ma własnego drzewa podziałów okien.
- `twarz/jaskinia/54-przestrzen.js` ładuje model, stan, DOM, istniejącą Rękę i jej wskaźnik; rejestruje `przestrzen` jako rodzaj okna. `twarz/przestrzen/dom.mjs` rysuje i obsługuje rękę; `model.mjs` jest bez DOM i bez sieci; `stan.mjs` utrzymuje dokument widoku.
- Przestrzeń korzysta z jednego `widok/1` o nazwie `Start`; jej położenia, grupy i reguła są jedną wersjonowaną treścią widoku. Zapis ma scalanie trójstronne, jawne ustąpienia oraz lokalną kopię awaryjną. To są fakty implementacyjne, nie Owner UX PASS.

**Ważne ograniczenia Przestrzeni:**

- Karta `Start` powłoki jest dokładana lokalnie raz do `jaskinia:v3` (`jaskinia:start:dolozony`), a decyzja, czy Jaskinia otwiera się na tej zakładce, też jest lokalna. To nie jest jeszcze zdalny zapis całej kompozycji okien powłoki.
- Adapter `przZapisStart` szuka już istniejącego `widok/1` o nazwie `Start`. Jeżeli go nie znajdzie, uruchamia `bezDomu`: układ Przestrzeni zostaje lokalny, bez zapisu do Miejsca. Ten kod nie zakłada nowego widoku. Nie sprawdzono tutaj, czy prywatny rekord `Start` istnieje w aktualnym Miejscu Właściciela.
- Dokument i okna są oddzielone: zewnętrzny shell zarządza oknami, a `widok/1` przechowuje układ rzeczy wewnątrz okna Przestrzeni.
- `dom.mjs` ma jawny komunikat „w budowie: warstwy 1a i 1b”. W `TYMCZASOWE.md` pozostaje próba: cofanie po przeładowaniu przez `stan.cofnijWersje` jest opisane jako niepodłączone; rysowanie DOM przy setkach rzeczy i przeciąganie między oknami są dalszą pracą. Strojenie Przestrzeni nadal informuje, że jego ustawienia żyją w localStorage, nie w Domu.
- Sama obecność typu `przestrzen` w shellu nie oznacza jeszcze natywnego warsztatu animacji, rigowania ani edycji źródeł. Przestrzeń jest dziś powierzchnią projektów i ich układu, nie gotowym Frame Maker Studio.

### Fakty z osobnej Pracowni — PR #214

- `/pracownia/` ma własny `uklad.mjs`, drzewo podziałów, okna pływające, własne rodzaje paneli i własny model życia okien. To niezależny menedżer wewnątrz osobnej strony.
- FM1a zapisuje tę kompozycję do prywatnego `widok/1` przez adapter `pamiec.mjs`; poprawka świeżego urządzenia i regresja są w Draft PR [#214](https://github.com/Jozzpoly/Jaskinia/pull/214).
- CI dla HEAD `5ccb2fcd530268d2e1bc3d039ecd7b34f661b3b1` przeszedł, a preview się renderowało. Nie wykonano jednak odczytu/zapisu prywatnego widoku Właściciela, zamknięcia/odtworzenia ani testu dwóch prawdziwych urządzeń. Owner UX PASS: NIE.
- FM1a może być poprawnym eksperymentem nad trwałością kompozycji strony `/pracownia/`, lecz sam w sobie nie jest dowodem spełnienia warunku FM1 z planu: „prawdziwy host Jaskini”, „jeden document context ma kilka widoków” i „nie powstaje drugi window manager”.

### Decyzja architektoniczna

**Nie rozwijać dalej drugiego menedżera okien jako domyślnej podstawy FMS.** Zostawić PR #214 Draft jako eksperyment/dawca adaptera i zachować jego kod oraz testy. Nie scalać ani nie przenosić automatycznie całego `uklad.mjs` do głównego shellu.

Właściwa hipoteza dla dalszej pracy: specjalistyczne okna twórcze powinny być rodzajami okien istniejącej twarzy Jaskini, korzystając z jej split/floating/focus/disposal i jednej kompozycji stanowiska. Wspólna Przestrzeń może być powierzchnią do odkrywania i układania rzeczy, ale nie jest automatycznie dokumentem edytora. Źródło, model domenowy, widoki i wynik ewaluacji muszą pozostać odrębnymi prawdami.

Ta decyzja nie oznacza, że należy teraz portować starą powłokę albo stare API `window.Jaskinia v1` jako nowy kontrakt. `58-api.js` i biblioteka Materiałów są dawcami możliwości oraz testów; goście nowej twarzy pozostają odizolowani, a stary Ruch v6.4 ma Owner FAIL.

### Następny rozstrzygający eksperyment

Zamiast dodawać kolejne funkcje do `/pracownia/`, wybrać jeden rzeczywisty przypadek FMS i wykazać go w istniejącym shellu:
1. jeden źródłowy asset/dokument o jawnej tożsamości i rewizji;
2. dwa natywne okna tego samego dokumentu, np. źródło + widok wyniku;
3. zmiana w jednym widoku aktualizuje drugi bez zamknięcia/utraty czasu i stanu jego własnego podglądu;
4. close/reopen przywraca dokument i stanowisko, a nie tylko jego wygląd;
5. jedna czynność autora daje jeden odwracalny akt;
6. test na rzeczywistym materiale, nie tylko syntetyczny fixture.

Najmniejszym sensownym wejściem jest organ źródłowy 2D/sekwencji z ręcznym wyborem klatek, ponieważ jego rzeczywiste wejścia już istnieją w F1. Nie należy jednak zaczynać od ogólnego modelu dokumentu ani od kolejnego API. Najpierw należy wskazać konkretny asset i drugi widok, a następnie wydzielić tylko stan wspólny, który ten eksperyment faktycznie wymusi.

### Poziom dowodu

To audyt kodu i dokumentacji na exact SHA; nie wykonano w tej rundzie nowego testu przeglądarkowego Przestrzeni ani Owner UX. Status Przestrzeni pozostaje `próba`; PR #214 pozostaje Draft; `main` nie zmieniono.

## Wpis 018 — pierwszy pionowy eksperyment FM1/F1: jeden dokument Sekwencji, dwa natywne widoki (15 XII 2026)

### Dlaczego właśnie Sekwencja

To realny organ i realny przypadek twórczy, nie nowy abstrakcyjny edytor:

- public/narzedzia/sekwencja/index.html na tej gałęzi (blob 6a38cc1c42787aba1522bf80a3c0482d8464cf9f) analizuje pliki i ścieżki, proponuje grupy numeracji, ujawnia luki, duplikaty, wieloznaczności i niedopasowane wejścia. Zachowuje wejścia, nie wybiera niejednoznacznej interpretacji po cichu.
- Wspólny silnik public/narzedzia/gif-maker/sequence-names.mjs (blob c656209bbf0adbc20fbc62e3116f4a4580351b88) tworzy JSON-safe manifest jaskinia.sequence-analysis/1. Manifest celowo nie przechowuje bajtów. sourceIndex jest pozycją w danej tablicy wejściowej, a nie trwałą tożsamością źródła — nie wolno używać go jako ID dokumentu lub pliku.
- public/narzedzia/gif-maker/app.mjs (blob 7fce82bb5b5e2b472fe3f5003243d6732be72db0) ma już techniczne wzorce dla prawdziwego importu lokalnego: sygnatura PNG przed dekodowaniem, ograniczona równoległość inspekcji, ręczna zmiana kolejności, pomijanie błędnej klatki bez usuwania źródła, podgląd, scrub, FPS oraz playback oparty o czas, nie o liczbę odświeżeń. Są to dawcy logiki; nie należy kopiować monolitycznego DOM aplikacji do nowego okna.
- Obecny organ Sekwencja i GIF Maker są osobnymi stronami/wyspami. Ten eksperyment nie może wprowadzić ich własnego menedżera okien do powłoki.

### Minimalna semantyka dokumentu

**Dokument Sekwencji** powinien rozdzielać:

1. **Źródła:** stabilny identyfikator treści (SHA-256), pierwotna ścieżka względna/nazwa, rozmiar, wykryty format, wymiary, status dekodowania i ostrzeżenia. Identyczne bajty mogą mieć ten sam hash; powtórzenie pliku na liście sekwencji może być świadomym powtórzeniem, więc sama lista źródeł i lista klatek nie są tym samym.
2. **Analizę:** propozycje wzorców numeracji, grupy, luki, duplikaty, wieloznaczności i unmatched. Analiza jest dowodem/diagnozą, nie automatycznym autorstwem kolejności.
3. **Autorowanie:** jawna tablica kolejności źródłowych ID, decyzje włączenia/pominięcia, ręczne korekty i parametry sekwencji. Zmiana kolejności jest jedną zmianą dokumentu i powinna dać się cofnąć; oryginalne źródła pozostają nietknięte.
4. **Czas:** FPS/tryb/zapętlenie należą do definicji odtwarzania dokumentu, ale bieżący playhead i aktywny playback są stanem widoku. Tick odtwarzania i scrub nie mogą produkować nowych rewizji dokumentu ani przestawiać kolejności.
5. **Pochodzenie:** wersja analizatora, wersje reguł i źródeł, hash wejścia, ręczne decyzje autora i dokładny wynikowy manifest.

Nie należy wciskać wszystkich tych prawd do widok/1: widok stanowiska nie jest dokumentem Sekwencji. Nie należy też używać samej nazwy pliku lub indeksu w tablicy jako tożsamości źródła.

### Dwa natywne widoki

- **Sekwencja / Author:** wybór lokalnych plików lub katalogu; pełna lista wejść; analiza jako propozycja; ręczna kolejność; jasne oddzielenie błędnych i unmatched źródeł. Żadnego cichego usuwania.
- **Podgląd / Preview:** drugi rodzaj natywnego okna z documentId, pokazujący bieżącą sekwencję; własny playhead, scrub, pauzę i playback. Powinien odświeżać się po zmianie dokumentu, ale nie powinien być przebudowywany ani resetowany przez gest w drugim oknie.

Oba okna są rodzajami w istniejącym TYPES powłoki /jaskinia/, używają 50-shell.js do split/floating/focus/disposal i nie mają własnego drzewa okien. Zamknięcie jednego widoku nie usuwa dokumentu ani nie niszczy drugiego. W pierwszej próbie nie tworzymy globalnego API ani RPC: mały, jawny dokument i jeden adapter wystarczą.

### Źródła i granice odzyskania

- Lokalne bajty renderów zostają lokalne — pierwsza próba nie wysyła PNG do Miejsca.
- Dokument może zapisywać manifest źródeł, hash, kolejność i ustawienia, ale sam manifest nie odzyskuje bajtów. Po nowej sesji autor ponownie wskazuje katalog/pliki; narzędzie dopasowuje je po hashach, ujawnia brakujące/zmienione i nie przypina innego pliku pod starą tożsamością.
- Jeśli nie ma lokalnego źródła, dokument ma nadal dać się otworzyć jako edytowalna struktura z jawnym statusem missing-source, nie udawać pełnej rekonstrukcji.
- plik/1 PLK1 z PR #216 może czytać małe, jawnie udostępnione pliki Miejsca, ale limit 1,5 MB nie jest magazynem renderów/assetów. Nie rozwijać go w taki magazyn na potrzeby tej próby.
- Trwały zapis manifestu do Miejsca i odtworzenie dokumentu jest osobną bramką. Trzeba użyć rzeczywistej tożsamości sekwencja/1 (lub innego prawidłowego modelu domenowego), a nie nadużywać widok/1 ani projekt/1.

### Bramka testowa przed Owner UX

1. Wczytać zestaw PNG z realnymi nazwami — do testów automatycznych można użyć fixture; nie deklarować Owner PASS.
2. Pokazać kandydaty oraz wszystkie wejścia nierozpoznane; sprawdzić, że błędny plik nie znika.
3. Ręcznie zmienić kolejność, wykonać undo/redo i sprawdzić, że źródłowe pliki/bajty są nietknięte.
4. Otworzyć podgląd z tego samego documentId; zmiana kolejności w Author musi zmienić Preview.
5. Podczas playbacku Preview zmiana ustawień/układu okna Author nie może resetować zegara Preview. Scrub zmienia playhead, nie rewizję dokumentu.
6. Zamknąć Author: Preview nadal działa. Zamknąć Preview: dokument i historia nie znikają. Otworzyć nowy widok tego samego dokumentu.
7. Reload/reopen: odtworzyć manifest, poprosić o relink źródeł, hash-matchować, pokazać brakujące i zmienione bez cichej podmiany.
8. Dopiero po niezależnym przeglądzie kodu i testach w realnym shellu dopuścić próbę Właściciela.

**Nie zalicza:** sam import, analiza nazw, odtwarzanie GIF, test dwóch osobnych stron, dwa niezależne zestawy File lub manifest, którego nie można bezpiecznie powiązać z rzeczywistymi bajtami.

### Decyzja o kolejności

Najpierw natywny pionowy przepływ **import → analiza → ręczna kolejność → drugi widok → preview**. Dopiero po nim trwale zapisać model dokumentu i pochodzenie. Nie rozszerzać osobnej /pracownia/, nie scalać jej menedżera okien i nie budować ogólnego systemu assetów. PR #214 pozostaje eksperymentem/dawcą adaptera; PR #216 pozostaje niezależną próbą wąskiego odczytu pliku-gościa. Żaden z nich sam nie zamyka FM1.

