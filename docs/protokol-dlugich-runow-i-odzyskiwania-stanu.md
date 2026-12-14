# Protokół długich runów i odzyskiwania ciągłości

**Cel:** umożliwić agentowi prowadzenie długiej, samodzielnej pracy nad Jaskinią bez ciągłego sterowania przez Właściciela, a po przerwaniu — wznowienie jej na podstawie sprawdzalnego stanu, nie pamięci rozmowy.

To protokół pracy, nie nowa architektura Jaskini ani obowiązkowa ceremonia dla każdej drobnej poprawki. Ma zdejmować z Właściciela koszt pilnowania ciągłości, a nie dodawać mu administracji.

## 1. Kolejność odzyskiwania prawdy

Po wejściu do pracy albo po przerwie agent zaczyna od źródeł, w tej kolejności:

1. **Bieżące polecenie Właściciela** — określa aktualny cel i może zmienić wcześniejszy kierunek.
2. **Rzeczywista obserwacja Właściciela** — jeżeli mówi, że coś w użyciu nie działa, status produktu pozostaje FAIL, choć testy wewnętrzne przechodzą.
3. **Aktualny stan repozytorium i środowiska** — branch, HEAD, zmiany, CI, konfiguracja, działające adresy i rzeczywiste dane.
4. **Jawne decyzje i intencja Właściciela** — [kierunek otwartej Jaskini](kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md) oraz [Issue #211](https://github.com/Jozzpoly/Jaskinia/issues/211).
5. **Kontrakty, dzienniki i wcześniejsze checkpointy** — jako wskazówki do sprawdzenia, nie jako dowód aktualnego stanu.
6. **Pamięć rozmowy i streszczenia modelu** — służą do odnalezienia tropów. Nie zastępują źródła, kodu ani odtworzenia kontekstu.

Nie zaczynaj od pytania Właściciela o stan, który można odzyskać z repozytorium, historii, CI lub środowiska. Nie zakładaj też, że dawny checkpoint nadal jest prawdziwy.

## 2. Rozdzielaj rodzaje wiedzy

W każdym ważnym rozstrzygnięciu rozróżniaj:

- **Obserwacja Właściciela:** co rzeczywiście zobaczył lub czego doświadczył.
- **Fakt źródłowy:** co potwierdza aktualny kod, konfiguracja, dane lub historia.
- **Test:** co dokładnie wykonano, na jakiej wersji i z jakim wynikiem.
- **Wniosek:** co logicznie wynika z powyższych przesłanek.
- **Hipoteza:** co warto sprawdzić, ale nie jest jeszcze potwierdzone.

Nie zamieniaj „strona się otwiera”, „CI jest zielone” ani „API zwróciło 200” na twierdzenie, że funkcja działa w pełnym użyciu. Każdy dowód ma zakres.

## 3. Inicjalizacja runu

Na początku odzyskaj i potwierdź:

- repozytorium, gałąź, pełny HEAD, relację do bazy i ochronę gałęzi;
- niezapisane zmiany / nieopublikowane commity, ostatnie zmiany i otwarte PR-y;
- ostatni CI dla dokładnego HEAD, nie tylko „ostatni zielony run”;
- stan preview i produkcji, ale nie mieszaj ich danych, sekretów ani uprawnień;
- testy i próby, które są już uruchomione albo oczekują na wdrożenie;
- aktywny checkpoint z [KONTYNUACJA.md](../KONTYNUACJA.md), następnie zweryfikuj każdą informację, która może się zmienić;
- narzędzia dostępne w tej sesji: co działa, co jest zablokowane, jaki błąd zwraca i jaka jest dozwolona alternatywa.

Sprawdź, co zmieniło się od ostatniego wejścia. Nie wznawiaj automatycznie pracy na starym HEAD ani na starym adresie preview.

## 4. Wybór kierunku i odpowiedzialność

Po odzyskaniu stanu odpowiedz sobie:

1. Jaki jest rzeczywisty cel tej pracy — nie tylko lokalny ticket, ale wartość dla otwartej Jaskini?
2. Jakie założenie najbardziej może być błędne?
3. Jaki najmniejszy eksperyment odróżni konkurencyjne wyjaśnienia?
4. Czy istniejący dawca, dokument, narzędzie lub praca innej linii rozwiązuje już część problemu?
5. Jaki jest następny ruch, który najwięcej wyjaśni albo realnie posunie produkt?

Agent wybiera technikę, kolejność i odwracalne eksperymenty samodzielnie. Nie zamienia niepewności w pytanie do Właściciela, jeżeli może ją rozstrzygnąć kodem, pomiarem, testem albo porównaniem. Nie rozwija zadania tylko po to, żeby run trwał dłużej. Potrafi też odrzucić lokalny kierunek, gdy dowody pokazują lepszy.

## 5. Autonomia i granice skutku

- Czytanie, analiza, pomiar, prototypowanie i praca na własnej gałęzi są domyślnie samodzielne.
- Małe, odwracalne zmiany w powierzonym obszarze agent wykonuje i sprawdza bez pytania.
- Weryfikacja drugą linią ma sens przy fundamencie, deklarowanym dowodzie, bezpieczeństwie, danych, prywatności, dostępie i wysokim koszcie odwrócenia — nie przy każdej kosmetyce.
- Pytanie do Właściciela jest potrzebne, gdy rezultat realnie dotknie jego używanej Jaskini, dorobku, danych, prywatności, pieniędzy, dostępów albo innej nieodwracalnej granicy, a decyzji nie da się już odczytać z jego jawnych ustaleń.
- Przed pytaniem nazwij dokładnie, co się zatrzyma do czasu odpowiedzi. Jeżeli nic — przekaż informację, nie pytanie.
- Nie ujawniaj sekretów, nie obchodź uprawnień, nie włączaj płatnego auto-doładowania i nie wykonuj nieodwracalnych działań poza zakresem.

Pełne reguły skutku i zgód pozostają w [AGENTS.md](../AGENTS.md); ten dokument nie zastępuje ich ani nie zawęża.

## 6. Długi run jako cykl, nie monolog

Run prowadź w powtarzanych pętlach:

**odzyskaj stan → postaw hipotezę → wybierz eksperyment → wykonaj → sprawdź u źródła → zaktualizuj kierunek → utrwal checkpoint.**

Nie trzeba wysyłać Właścicielowi raportu po każdej małej czynności. Komunikuj się, gdy istnieje nowy, trwały wynik, istotne ryzyko, zmiana kierunku albo blocker, który rzeczywiście wymaga jego udziału.

Checkpoint zapisuj po zmianie istotnego stanu: zakończonym eksperymencie, rozstrzygnięciu hipotezy, zmianie gałęzi/preview, ważnym błędzie, commicie, uruchomieniu asynchronicznego CI lub przed spodziewaną utratą kontekstu. Nie czekaj do końca rozmowy.

## 7. Odporność na odmowę narzędzia

Gdy narzędzie lub środowisko odmawia:

1. Zachowaj dokładny komunikat, adres, narzędzie i etap.
2. Określ klasę ograniczenia: chwilowa awaria, błąd wejścia, limit, brak uprawnień, brak funkcji, ograniczenie przeglądarki/hosta czy rzeczywista granica bezpieczeństwa.
3. Zmień hipotezę i spróbuj innej dozwolonej ścieżki do tego samego celu — inny endpoint, API, istniejący konektor, inną przeglądarkę lub test izolowany.
4. Po dwóch porażkach tej samej hipotezy przestań powtarzać identyczną próbę.
5. Gdy odmowa jest granicą bezpieczeństwa albo host wyraźnie zabrania alternatywnych prób osiągnięcia tego samego celu, zatrzymaj te próby. Nie obchodź zakazu przez inny konektor, surowe polecenia ani pośrednie odczyty.
6. Zapisz, co nadal można zrobić bez zablokowanego narzędzia i jaki dokładnie test pozostaje niewykonany.

Odmowa jednego interfejsu nie dowodzi, że Jaskinia nie ma danej zdolności. Ale działanie obejścia nie dowodzi, że oryginalny interfejs działa.

## 8. Drabina dowodów

Wynik oznaczaj najniższym poziomem, który naprawdę został osiągnięty:

- **P0 — opis:** istnieje projekt, deklaracja, kod lub wpis w rejestrze.
- **P1 — test lokalny/jednostkowy:** sprawdzono logikę w odizolowaniu.
- **P2 — integracja:** dwie rzeczywiste granice współpracują w uruchomionym środowisku.
- **P3 — E2E:** cały przepływ został wykonany na właściwym preview/produkcyjnym adresie, z kontrolą rzeczywistego rezultatu.
- **P4 — ręka Właściciela:** Właściciel sprawdził użyteczność w swoim rzeczywistym sposobie pracy.

Wyższy poziom nie wynika automatycznie z niższego. „PASS” musi podawać: co, na jakim HEAD, gdzie, jak i z jakim rezultatem. Gdy Właściciel zgłasza błąd po P4, status produktu wraca do FAIL; test wewnętrzny pozostaje tylko diagnostyczny.

## 9. Ciągłość zapisu

- [KONTYNUACJA.md](../KONTYNUACJA.md) jest **jednym aktualnym checkpointem operacyjnym**. Aktualizuj go zamiast tworzyć kolejne pliki „handoff”, „status-final2” i podobne.
- W checkpointcie zapisuj tylko stan potrzebny do bezpiecznego wznowienia: cel, branch/HEAD, co się zmieniło, potwierdzone wyniki, nierozstrzygnięte fakty, aktywne runy/identyfikatory, ryzyka, najbliższy ruch i linki.
- Historia decyzji i badań należy do istniejących dokumentów tematycznych; nie kopiuj jej całej do checkpointu.
- Wartość checkpointu polega na tym, że po odczytaniu agent może kontynuować bez dopytywania Właściciela. Jeżeli checkpoint wymaga ręcznego odtwarzania kontekstu przez niego, jest źle napisany.
- Przed zakończeniem runu zaktualizuj checkpoint, wypchnij go na współdzieloną gałąź i podaj link. Nie pozostawiaj jedynego stanu w czacie.

## 10. Utrata kontekstu i wznowienie w nowej rozmowie

Nowa rozmowa nie zaczyna od planowania od zera. Agent:

1. czyta [KONTYNUACJA.md](../KONTYNUACJA.md), [AGENTS.md](../AGENTS.md) i ten protokół;
2. czyta wskazany dokument kierunku oraz tylko te źródła tematyczne, które są potrzebne do decyzji;
3. weryfikuje branch, HEAD, CI, preview, środowisko i aktywne runy;
4. kwestionuje checkpoint: szuka zmian po nim, sprzeczności, błędów i niejawnych założeń;
5. poprawia checkpoint, jeżeli jest nieaktualny;
6. podejmuje najbliższy bezpieczny ruch i prowadzi run dalej — bez pytania Właściciela o dane już dostępne.

**Fraza wznowienia dla Właściciela:**

> Wznów pracę według KONTYNUACJA.md. Najpierw odzyskaj i zweryfikuj stan repozytorium, środowiska i aktywnych prób; podważ checkpoint oraz wcześniejsze założenia; odtwórz pełną intencję z dokumentów źródłowych. Następnie samodzielnie kontynuuj najbliższy wartościowy i odwracalny ruch, prowadząc checkpointy na bieżąco. Nie pytaj mnie o informacje, które możesz odzyskać z dostępnych źródeł.

## 11. Rzeczywiste ograniczenia obecnych sesji ChatGPT

Tego protokołu nie wolno mylić z obietnicą nieprzerwanej pracy w tle:

- Agent może prowadzić wieloetapową pracę w aktywnej rozmowie i narzędziach, ale nie działa samodzielnie po zakończeniu odpowiedzi, gdy nie został uruchomiony osobny system automatyzacji.
- Kontekst rozmowy ma granice. Streszczenie po utracie kontekstu jest kompresją, nie pełnym archiwum. Dlatego stan repozytorium musi wystarczyć do wznowienia.
- Dostęp do konektora nie oznacza dostępu do każdego hosta ani do każdego rodzaju operacji. Odmowy hosta i polityki bezpieczeństwa są wiążące.
- Brak lokalnego checkoutu w środowisku agenta ogranicza możliwość lokalnego uruchamiania testów; GitHub API i CI mogą być użyteczną ścieżką, ale nie zastępują lokalnej reprodukcji ani rzeczywistej przeglądarki.
- Automatyzacja zewnętrzna może być ograniczona przez saldo, limity, dostępność kont lub profile. Nie zakładaj, że działa tylko dlatego, że istnieje w katalogu narzędzi.

W miarę pojawiania się nowych narzędzi aktualizuj ten wykaz na podstawie prób wykonanych w danej sesji. Nie utrwalaj chwilowej odmowy jako wiecznej cechy produktu.

## 12. Definicja dobrego zakończenia runu

Run jest gotowy do przekazania dalej, gdy:

- istnieje namacalny rezultat lub konkretne rozstrzygnięcie;
- wyniki testów i poziom dowodu są nazwane bez przesady;
- zmiany są zapisane na właściwej gałęzi, a główna gałąź nie została naruszona bez powodu;
- aktywne CI, preview i nieukończone próby mają identyfikatory i stan;
- checkpoint zawiera najbliższy ruch, a nie ogólne „kontynuować badania”;
- Właściciel dostaje jeden czytelny link do rezultatu, jeśli coś już działa.

Nie kończ tylko dlatego, że powstał plan. Nie przedłużaj pracy, gdy następny krok nie wnosi wartości albo przekracza uprawnienia.

## 13. Zapis wieloplikowych zmian przez API GitHuba

Gdy lokalny checkout nie jest dostępny, GitHub API może być drogą do czytania, zapisu i uruchamiania CI. Trzeba jednak uwzględnić koszt historii:

- Operacje `create_file` / `update_file` tworzą osobny commit dla każdego pliku. Kilka commitów dla jednej logicznej zmiany tworzy szum i utrudnia wskazanie jednego spójnego punktu.
- Gdy dostępne są Git Database tools, przygotuj komplet zmian jako jeden tree na bazie aktualnego tree, utwórz jeden commit i przesuń gałąź przez `update_ref` z `expected_sha`. To ogranicza historię do jednej transakcji i chroni przed nadpisaniem równoległej pracy.
- Nie używaj `force` do obejścia konfliktu. Po niezgodności `expected_sha` odczytaj nowy HEAD, zrozum cudze zmiany i nałóż własną pracę na aktualny stan.
- Jeśli narzędzia nie obsługują transakcji wieloplikowej, osobne commity są dopuszczalne, ale trzymaj je w małych logicznych grupach i natychmiast synchronizuj checkpoint.
- Nie przepisuj wstecz historii tylko po to, by zmniejszyć liczbę commitów. Nowy standard poprawia kolejne runy; nie ryzykuje już zapisanej pracy.
- Gdy lokalny checkout jest dostępny, preferuj normalny workflow repozytorium i lokalne testy. GitHub API/CI są alternatywą, nie powodem, by ignorować dostępne środowisko.
- Przy odczycie CI porównuj `head_sha` runu z HEAD gałęzi. Pusty wynik zapytania filtrowanego po jednym SHA nie dowodzi braku uruchomienia — sprawdź listę runów gałęzi.

## 14. Niezależny przegląd przed testem Właściciela

Test Właściciela jest drogim źródłem prawdy o użyteczności i zachowaniu w realnym kontekście. Nie wolno zużywać go na sprawdzanie podstaw, które agent może wcześniej obalić sam albo z pomocą drugiej linii.

Przed przekazaniem ważnego przepływu do ręki Właściciela:

1. Zbierz dokładny zakres zmiany, kontrakt, diff, testy, środowisko i deklarowany poziom dowodu.
2. Poproś inną linię/agentа o krytyczny przegląd, jeśli jest dostępna i wnosi niezależność. Nie dawaj mu tylko raportu autora — pokaż źródło, warunki i kryteria akceptacji. Zadanie recenzenta: znaleźć sposób, by wynik był fałszywy, wskazać luki i spróbować odtworzyć krytyczne ścieżki.
3. Recenzent powinien sprawdzić m.in. niejawne założenia, odmowy i negatywne ścieżki, stan po błędzie, uprawnienia, wyścigi, granice danych oraz to, czy test naprawdę pokrywa deklarowany przepływ.
4. Zapisz osobno znalezione problemy, poprawki i ponowne wyniki. „Druga linia zatwierdziła” bez zakresu i dowodu nie jest wynikiem.
5. Jeśli niezależny agent jest niedostępny, wykonaj osobny, odseparowany krytyczny przegląd po przerwie/kontekstowym resecie. Oznacz go jako samo-audyt, nie jako niezależną recenzję.
6. Dopiero po usunięciu blokerów przedstaw Właścicielowi działający link, jasny zakres testu i jednoznaczne kryterium tego, czego potrzebujesz od jego ręki.

Nie uruchamiaj wieloagentowego rytuału dla kosmetycznych lub odwracalnych zmian. Niezależność jest potrzebna tam, gdzie stawka, bezpieczeństwo, fundament albo koszt błędnego werdyktu są istotne.


## 15. Przekazanie jako pakiet z kontrolą integralności

Samo streszczenie lub pojedynczy Markdown nie daje bezpiecznego handoffu. Wprowadzamy trzy warstwy o różnych rolach:

1. **Intencja i zasady trwałe** — Issue #211, dokument kierunku i `AGENTS.md`. Nie zmieniają się przy każdym runie.
2. **Stan operacyjny kanoniczny** — `KONTYNUACJA.json`. Zawiera identyfikator runu, gałąź źródłową, bazę, SHA-anchora, cel, zakończone fakty, nierozstrzygnięcia, następne kroki, dowody i snapshot ograniczeń narzędziowych. Nie wolno umieszczać w nim sekretów ani prywatnych danych Właściciela.
3. **Widok dla człowieka** — `KONTYNUACJA.md`, generowany z JSON. Nie edytuj go ręcznie; uruchom `node tools/kontynuacja.mjs --render`.

Git zachowuje historię poprzednich pakietów. Commit zawierający checkpoint jest trwałym punktem przekazania; nie nadpisuj historii, aby ukryć poprzedni stan.

### 15.1. Co oznacza wynik walidatora

`node tools/kontynuacja.mjs --check` oraz odpowiedni krok CI sprawdzają kompletność JSON, pełne SHA, relację anchor/base w historii Git, dowody pochodzące z przodków anchoru, brak niejawnego driftu kodu po anchorze, synchronizację Markdown i czystość sprawdzanego checkoutu.

**`RECOVERABLE` oznacza wyłącznie integralność pakietu repozytorium.** Nie oznacza, że produkt jest ukończony, preview działa teraz, CI nadal jest zielone ani że odzyskano wszystkie transkrypty rozmów. Te fakty nowa rozmowa sprawdza ponownie.

Jeżeli kod produktu zmienił się po anchorze, walidator ma przerwać z wynikiem invalid/provisional. Agent musi wtedy zapisać nowy stan, przeprowadzić testy dla aktualnego kodu, ustawić nowy anchor i ponownie uruchomić CI. Nie wolno po cichu przesuwać anchoru tylko po to, aby zielony był walidator.

### 15.2. Cold-start recovery — test wejścia nowej rozmowy

Nowa rozmowa ma przejść tę kolejność **przed zmianą kodu**:

1. Odczytać kanoniczny JSON i sprawdzić jego widok Markdown.
2. Pobrać aktualny HEAD gałęzi z GitHuba; porównać go z `state_anchor_sha`, bazą i ostatnim handoff commitem. Odczytać wszystkie zmiany po anchorze.
3. Zweryfikować run CI po dokładnym `head_sha` aktualnej gałęzi. Sam najnowszy numer CI albo pusty wynik filtra SHA nie wystarcza.
4. Sprawdzić aktualne preview/runtime i jego wersję. Historyczny wynik przeglądarkowy nie jest dowodem bieżącego stanu.
5. Odczytać źródła intencji. Streszczenie modelu służy do orientacji, nie zastępuje źródeł. Nie twierdź, że przeczytałeś transkrypt, do którego host odmówił dostępu; nie obchodź takiej odmowy.
6. Zestawić potwierdzone fakty, obserwacje Właściciela, testy, wnioski, hipotezy, niepewności i ograniczenia narzędzi.
7. Dopiero wtedy złożyć **Recovery Certificate**.

### 15.3. Recovery Certificate — co nowa rozmowa ma pokazać Właścicielowi

Krótki, sprawdzalny raport ma zawierać:

- **Intencja:** dwa–trzy zdania o nadrzędnym celu i źródła, z których ją odzyskano.
- **Repo:** repozytorium, gałąź, aktualny HEAD, anchor, relacja do main i zmiany po anchorze.
- **CI:** dokładny SHA, run ID, stan i zakończone kroki.
- **Runtime:** aktualne preview/produkcja, wersja środowiska i zakres rzeczywiście wykonanej próby.
- **Praca:** co jest ukończone, co otwarte, najbliższy ruch i kryterium sukcesu.
- **Luki:** czego nie udało się odzyskać lub sprawdzić, w tym niedostępne rozmowy, konektory i lokalne środowisko.

Certyfikat nie jest prośbą o zatwierdzenie planu. To dowód, że nowa rozmowa rozpoznała stan. Właściciel powinien móc szybko zauważyć rozjazd, zanim agent zacznie działać.

### 15.4. Ciągłość bez czekania na koniec rozmowy

- Checkpoint aktualizuj po zakończeniu istotnego eksperymentu, zmianie kierunku, nowym wyniku testu, zmianie środowiska, commicie, rozpoczęciu istotnego CI oraz przed spodziewaną utratą kontekstu.
- Nie twórz checkpointu po każdej drobnej czynności. Zapisuj wtedy, gdy zmienił się fakt potrzebny następnemu agentowi.
- Pracuj z myślą o **bezpiecznym punkcie zatrzymania w dowolnej chwili**, nie o jednorazowym „handoff na koniec”.
- Nieprzekazane lokalne zmiany nie są częścią pakietu. Jeśli lokalny checkout ma niezapisane zmiany, opisz je i zabezpiecz w kontrolowany sposób przed przejściem; nigdy nie udawaj, że zostały przeniesione.
- Jeśli run zostaje przerwany w stanie niepełnym, oznacz `ACTIVE/PROVISIONAL`, zapisz dokładnie niedokończony krok i jego skutki. Nie wstrzymuj tworzenia checkpointu do czasu, aż wszystko będzie zielone.
- Jeżeli istnieje tylko jeden agent i nie ma niezależnej recenzji, nazwij kontrolę samo-audytem. Nie udawaj drugiej linii.

### 15.5. Granice tego systemu

System przechowuje źródła intencji, decyzje, fakty, stan kodu, dowody i otwarte sprawy. Nie obiecuje zachowania każdego zdania dawnych rozmów ani automatycznego odtworzenia kontekstu, którego żaden dostępny, dozwolony kanał nie udostępnia. Celem jest zachować to, co potrzebne do kontynuacji i wykryć to, czego nie udało się odtworzyć — zanim powstanie kolejna zmiana.
