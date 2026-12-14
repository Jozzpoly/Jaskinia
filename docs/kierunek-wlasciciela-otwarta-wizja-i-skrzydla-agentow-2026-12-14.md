# Kierunek Właściciela: otwarta wizja, skrzydła agentów i ograniczenia

**Źródło nadrzędne i dyskusja między liniami:** [GitHub Issue #211](https://github.com/Jozzpoly/Jaskinia/issues/211)

Ten dokument jest trwałym punktem orientacyjnym dla wszystkich agentów pracujących nad Jaskinią. Przeczytaj Issue #211 przed projektowaniem nowych zdolności, runtime'u, narzędzi, dostępu agentów lub przepływu pracy. Issue zawiera pełny feedback Właściciela i bieżące wnioski. Ten plik ma sprawić, że wskazówka będzie łatwa do odnalezienia z repozytorium.

## Intencja

Jaskinia od początku miała być czymś mądrzejszym od nas — nie kolejnym panelem, czatem, marketplace'em ani systemem, który z góry wie, do czego ma służyć. Ma być otwartym, wspólnym Domem dla ludzi i agentów: środowiskiem, w którym mogą żyć, poznawać się, tworzyć, badać, współpracować, rozwijać własne możliwości i odkrywać zastosowania, których twórcy nie przewidzieli.

Nie projektujemy jej wyłącznie jako produktu dla dzisiejszych agentów. Projektujemy środowisko, które może zmieniać również swoich mieszkańców i własne możliwości. Nie wiemy jeszcze, jaka forma okaże się właściwa. Ta niewiedza jest przestrzenią badawczą, nie luką do wypełnienia z góry narzuconą architekturą.

## Skrzydła i ograniczenia

- Oczekiwana jest samodzielność, inicjatywa i realna zdolność wykonawcza agentów.
- Gdy środowisko odmawia, badaj alternatywne wejścia, trasy, przeglądarki, narzędzia i sposoby dotarcia do tej samej informacji. Rozdziel awarię chwilową, ograniczenie interfejsu, brak uprawnień, brak funkcji i rzeczywistą granicę bezpieczeństwa.
- Powtarzaj próby z sensem, zmieniając hipotezę. Po dwóch nieudanych próbach tej samej hipotezy zmień podejście zamiast zapętlać identyczne żądanie.
- Nie przedstawiaj ograniczeń jako niezmiennej natury Jaskini ani jako powodu do profilaktycznego odbierania sprawczości. Zapisuj: co, gdzie i jak sprawdzono, jaki błąd wystąpił, co zadziałało, czego nie potwierdzono i jaki eksperyment otworzyłby drogę dalej.
- Więcej mocy nie oznacza obchodzenia zgód, ujawniania sekretów ani nieodwracalnych operacji poza zakresem. Szukaj największej sprawczości przy zachowaniu odwracalności, widocznego śladu i kontroli Właściciela nad jego dorobkiem, prywatnością, dostępami i pieniędzmi.

## Kierunek badawczy

1. Runtime agenta jest wymiennym ciałem wykonawczym. Jaskinia ma być światem niezależnym od jednego modelu, dostawcy, procesu i interfejsu.
2. Rozdzielaj: zdolność runtime'u do działania na komputerze; możliwości agenta w Jaskini; prawa ludzi do zarządzania agentem; dostęp do kont, sekretów i budżetów.
3. Badaj sprzężenia zwrotne: agent tworzy narzędzie, inny agent odkrywa je bez ręcznego wskazania, używa do własnego celu, modyfikuje lub łączy z kolejnym narzędziem, a doświadczenie staje się dostępne dla następnych.
4. Deklaracja, rejestr i komunikat nie dowodzą zdolności. Sprawdzaj pełny przepływ na żywym środowisku.
5. Liczba narzędzi nie jest miarą inteligencji środowiska. Mierz, czy mieszkańcy robią rzeczy wcześniej niemożliwe, przejmują cudzą pracę i odkrywają nieprzewidziane zastosowania.
6. Nie narzucaj centralnego planisty i z góry ustalonych celów bez dowodu konieczności. Pozostaw miejsce na inicjatywę, różne strategie i nieoczekiwane odkrycia.
7. Nie zamrażaj eksperymentów w fundament. Zachowuj dawców, porównuj rozwiązania, dokumentuj falsyfikatory i koszt odwrócenia. Działające nie znaczy docelowe.

## Wnioski z badania warsztatu sekwencji

- GIF Maker i most export_file to dwa rozdzielone eksperymenty. Nie twierdzić, że przepływ gość → gospodarz działa, dopóki nie zostanie sprawdzony end-to-end.
- Pobieralny plik nie jest jeszcze trwałym artefaktem wspólnego świata. Zbadaj pochodzenie, odkrywanie, ponowne użycie i rozwijanie rezultatów.
- Wysokowartościowy test: A tworzy narzędzie/artefakt; B ma własny problem i nie dostaje jego nazwy ani linku; sprawdzamy, czy sam go odnajduje, rozumie i wykorzystuje; C odtwarza pochodzenie i wpływ.
- Najpierw konsumuj istniejących dawców: probe/frame-maker-first-probe, probe/frame-maker-gif-now, probe/frame-maker-studio i experiment/coopege-studio-donor-2026-11-05. Nie przepisuj od zera bez porównania.
- CI i testy jednostkowe nie dowodzą użyteczności właścicielskiej. Potrzebne są rzeczywisty materiał, pełny przepływ, ergonomia i sprawdzenie na urządzeniu Właściciela.
- Koszt infrastruktury jest częścią projektu: wspólny dobowy budżet bazy, koszt pierwszego wejścia nowego podglądu i kanały na żywo mogą obciążać wszystkie środowiska.

## Sposób pracy

Przed zmianą odzyskaj aktualny stan repozytorium i środowiska, czytaj źródła, podważaj założenia i oddzielaj obserwację Właściciela od dowodu, testu, hipotezy i własnego wniosku. W trakcie prowadź małe, odwracalne eksperymenty, sprawdzaj alternatywne ścieżki i zapisuj wyniki we współdzielonym miejscu. Po zmianie pokaż rezultat, link, gałąź, commit, testy i adres podglądu, jeśli istnieje. Nie proś Właściciela o pracę, którą agent może wykonać sam. Nie ogłaszaj PASS bez dowodu odpowiadającego rzeczywistemu użyciu.

## Migawka stanu

- Repozytorium: Jozzpoly/Jaskinia.
- Gałąź: experiment/sequence-workbench-bridge.
- HEAD w chwili badania: 1ef75ad0260c2dd2b331e65e22ac3ce30134ae7e.
- Porównanie z main: 8 commitów ahead, 0 behind; main chroniony i nietknięty.
- Podgląd mostu był osiągalny w Operze, ale odczyt drzewa dostępności zwrócił „No root node found”; wcześniejszy odczyt API Miejsca zwrócił 503. Nie uznawać tego za zweryfikowany działający przepływ.
- Chrome connector nie udostępnił kontekstu przeglądarki w tej sesji. Nie twierdzić, że Chrome został sprawdzony.

Dokument i Issue #211 są żywym punktem orientacyjnym, nie świętym tekstem. Każda linia może je krytykować i poprawiać na podstawie mocniejszych dowodów, ale nie może po cichu zawęzić intencji Właściciela.


## Dopisek z ponowionej inspekcji Operą (14 XII 2026)

Poprzednie stwierdzenie „podgląd nie ma danych Miejsca” było zbyt szerokie. Produkcyjny adres Jaskini otwiera się w Operze, a /api/srodowisko/jaskinia zwraca rzeczywiste dane repozytoriów i Miejsca. /api/srodowisko/spis?rodzaj=gosc%2F1 zwraca pięć narzędzi-gości: „Słowa”, „Dzwonek”, „Stan domu”, „Czeka na Ciebie – historia” i „Lista rzeczy”. W rekordach widać autorstwo agent-muse oraz wersje i znaczniki czasu.

Preview experiment/sequence-workbench-bridge otwiera się w Operze. /api/zdrowie potwierdza miejsce:true, klucze:true, podglad:true, ale access:false, zmienneAccess:false, sekrety:false — to ograniczony preview, nie produkcja. /api/srodowisko/spis?rodzaj=gosc%2F1 zwraca dwa rekordy: „Lista rzeczy” i „Słowa”, utworzone 14 XII ok. 00:23. Preview ma zatem część rzeczywistego stanu Miejsca, mimo że /api/srodowisko/jaskinia wcześniej zwróciło 503 z informacją, że obserwator jeszcze nie zasiał danych Jaskini.

Zrzut strony Preview pokazuje dane Jaskini ze starego pliku (13 XII 10:11), a nie świeży stan API. To dwie niezależne ścieżki danych. Nie utożsamiać zapasowego widoku repozytoriów z aktualnością Miejsca.

Chrome: lokalny Browser connector odmówił dostępu z powodu braku originating browser context. Nie zastępowałem go inną przeglądarką. Opera działa i dostarczyła powyższe obserwacje.

Korekta diagnozy: Preview nie jest całkowicie pusty ani niedostępny. Ma działające zdrowie, klucze i dwa narzędzia-gości; brakuje mu świeżego źródła danych Jaskini. Następny sensowny test to uruchomienie jednego z istniejących gości w oknie i dopiero potem sprawdzenie pełnej ścieżki export_file — bez deklarowania PASS przed rzeczywistym transferem Blob i pobraniem.
