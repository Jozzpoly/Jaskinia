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

To nie jest zatwierdzony fundament. Testy jednostkowe i CI sprawdzają logikę gospodarza; pozostaje sprawdzenie komunikacji Blob przez rzeczywisty iframe, pobrania w przeglądarce, zachowania po zamknięciu okna i ergonomii.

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
