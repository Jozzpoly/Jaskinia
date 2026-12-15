# FM1a — natywna pamięć kompozycji Pracowni

**Status:** implementacja eksperymentalna; pełny CI zielony na tym samym kodzie w commitcie `839844a714a27279c679801d2a5df22132b009c9` (run `49493725941`). Ręczny odbiór właściciela pozostaje otwarty.
**Baza:** `main`, commit `af252d030e5872bda1954457027de3f08046d40a`.
**Nie jest to Owner UX PASS ani zgoda na wdrożenie.** Nie zmieniano `main`.

## Cel wycinka

Przenieść trwałość kompozycji stanowiska Pracowni do nowego Miejsca, bez przenoszenia całej starej powłoki i bez mieszania modeli:

- zakładki i ich tożsamość;
- drzewo podziałów paneli wraz z proporcjami;
- położenia okien pływających;
- identyfikatory paneli, które pozwalają odtworzyć kompozycję.

Wbudowane panele Pracowni nie stają się rzeczami `okno/2`. `okno/2` nadal oznacza konkretną instancję organu-gościa `gosc/1`; ten wycinek nie wdraża FM1b.

## Miejsce prawdy

Jedna rzecz `widok/1` o nazwie `Pracownia`, z markerem `frame-maker-pracownia/1`, leży w niegłównym obszarze właściciela `Twoja Jaskinia`.

Wybór obszaru jest fail-closed:
- musi istnieć dokładnie jeden obszar o tej nazwie;
- musi mieć prawidłowy identyfikator;
- brak albo wieloznaczność oznacza tryb lokalny, bez zapisu do obszaru głównego.

Widok jest odnajdywany po nazwie i dokładnym markerze. Inna rzecz o podobnej nazwie nie jest przejmowana.

Tożsamość nie jest wyprowadzana z samego `localStorage` ani z istnienia ciasteczka. Worker/Miejsce musi zwrócić właściciela z pewnością `klucz`. Żądania używają `credentials: 'same-origin'`, więc działają również przez istniejącą sesję Drzwi/passkey. Stary Bearer po 401 jest usuwany tylko wtedy, gdy nadal jest tym samym kluczem, który zawiódł; żądanie jest ponawiane raz. Ponowiony POST zachowuje identyczny `op` i treść.

## Kontrakt danych

Rozszerzenie jest przechowywane w `widok/1.cechy.uklad.pracownia`, w formacie `v: 1`.

Wspólny dokument zachowuje:
- identyfikator i nazwę zakładki;
- topologię podziałów drzewa oraz udział podziału;
- identyfikator i rodzaj panelu;
- referencję do rzeczy projektu, gdy panel jej potrzebuje;
- proporcjonalną geometrię okna pływającego.

Nie przechowuje:
- dowolnych URL-i;
- tekstu Notatek;
- szkiców Uwag / feedbacku;
- sekretów ani przypadkowych pól domenowych.

Adres świata jest ponownie rozwiązywany z referencji do projektu. Pływające prostokąty są normalizowane do wymiarów obszaru, dlatego nie kodują pikseli konkretnego monitora.

Prywatne szkice paneli zostają w lokalnej pamięci urządzenia i są odtwarzane wyłącznie po zgodnym identyfikatorze i rodzaju panelu. Nie są wysyłane do Miejsca.

Obecny scalacz `stanPrzestrzeni` rozumie mapy `miejsca` i `grupy`, a nieznane pole rozszerzenia traktuje jako jedną jednostkę. Konflikt dwóch drzew `uklad.pracownia` jest zatem konfliktem całej kompozycji, nie automatycznym scalaniem poszczególnych paneli. To ograniczenie jest jawne.

## Konflikty i ciągłość lokalna

Trwała kopia bieżącego układu należy do Pracowni (`jaskinia:pracownia:stol:v1`). Adapter nie utrwala drugiego, niezależnego dokumentu w cache ogólnego silnika `stanPrzestrzeni`; pełna kopia robocza i kolejka zapisu są sesyjne. To celowe: po awarii lub przeładowaniu silnik nie może sam odtworzyć starego dokumentu i wysłać go przed porównaniem ze stanem w Miejscu.

Jest jeden wąski wyjątek: przegrana wartość konfliktu dla rozszerzenia `uklad.pracownia` pozostaje w localStorage jako dziennik odzyskiwania (`v: 2` + `ustapione.reszta`). Dziennik przechowuje tylko gałąź `nasze`; zwycięską gałąź pobieramy ponownie z Miejsca. Nie zawiera bieżącego dokumentu, przodka, wersji ani kolejki. To pojedynczy slot dla jednej nierozstrzygniętej przegranej kompozycji, nie magazyn historii. Slot jest niezmienny do chwili jawnego rozstrzygnięcia: żadna karta nie może zastąpić istniejącego wpisu inną przegraną wartością ani wskrzesić wpisu, który inna karta usunęła. Gdy pojawi się kolejny konflikt przy zajętym slocie, jego lokalna kompozycja pozostaje w jedynym trwałym stole Pracowni; warstwa doganiania nie przykrywa jej automatycznie zwycięskim zapisem Miejsca. Po ponownym wejściu taka rozbieżność lokalny stół–Miejsce wymaga osobnego wyboru. Po rozstrzygnięciu tej różnicy wcześniejszy dziennik nadal zostaje do osobnej decyzji. Po ponownym uruchomieniu silnik najpierw pobiera aktualny dokument z Miejsca, a właściciel dostaje jawne „Przywróć moje” albo „Użyj nowszego”. Obie decyzje ponownie sprawdzają najnowszy akt tuż przed wykonaniem. Odzyskanie najpierw odtwarza i weryfikuje zapis lokalnego stołu, dopiero potem usuwa dziennik. Odmowa zapisu pozostawia dziennik nietknięty. Zwykłe odtwarzanie z Miejsca może działać w pamięci, gdy `localStorage` jest niedostępny; twarda weryfikacja zapisu dotyczy tylko odzyskiwania. `localStorage` nie daje atomowego compare-and-swap, więc idealnie równoczesnych pierwszych zapisów dwóch kart ta reguła nie rozstrzyga. Licznik dziennego budżetu silnika również pozostaje trwały.


Są dwa różne przypadki i oba wymagają jawnego wyboru:

1. **Równoległa zmiana już synchronizowanej kompozycji:** stan Przestrzeni zachowuje przegraną wartość. UI udostępnia „Użyj nowszego” i „Przywróć moje”.
2. **Lokalna kompozycja z okresu przed wejściem/synchronizacją różni się od kompozycji w Miejscu:** start nie wybiera żadnej automatycznie. Pokazuje „Użyj układu w Miejscu” i „Zachowaj ten układ”. W trakcie oczekiwania gesty zapisują się lokalnie, ale nie aktualizują widoku w Miejscu. Przyjęcie układu z Miejsca najpierw dogania najnowszy akt.

Nieznana, nowsza wersja dokumentu widoku pozostaje tylko do odczytu. API `ustawPoleUkladu` respektuje ten tryb.

## Zmodyfikowane / dodane pliki

- `twarz/przestrzen/stan.mjs`: `ustawPoleUkladu`, walidacja nazwy i rozmiaru, blokada read-only.
- `public/jaskinia/przestrzen/stan.mjs`: kopia wygenerowana ze źródła.
- `public/wspolne/stan-widoku.mjs`: wspólny opublikowany moduł do użycia przez nowe twarze.
- `tools/twarz-zbuduj.mjs`: generator i kontrola zgodności katalogu `public/wspolne/`.
- `public/pracownia/uklad-widoku.mjs`: czysty serializer / hydrator kompozycji.
- `public/pracownia/pamiec.mjs`: bezpieczne podłączenie prywatnego widoku, synchronizacja, statusy i rozstrzyganie konfliktów.
- `public/pracownia/pracownia.mjs`, `index.html`, `pracownia.css`: połączenie zapisu, istniejące Drzwi i widoczny stan synchronizacji.
- testy: `worker/pracownia.test.mjs`, `worker/pracownia-pamiec.test.mjs`, `worker/przestrzen-stan.test.mjs`, `worker/twarz-zbudowana.test.mjs`.

## Dowody wykonane w tej kampanii

- Adapter kompozycji wykonano w izolowanym runtime: prywatne teksty i URL-e zostały usunięte; geometria pływająca wróciła w proporcjach innego ekranu; referencja projektu rozwiązała się do adresu wynikającego z Miejsca.
- Adapter pamięci uruchomiono w izolowanym runtime z rzeczywistym `stanPrzestrzeni`: utworzył widok w wskazanym obszarze prywatnym, zapisał rozszerzenie kompozycji i odczytał stan.
- Scenariusze lokalny/zdalny uruchomiono w izolowanym runtime z rzeczywistym `stanPrzestrzeni`: przed wyborem brak POST; zachowanie lokalnej wersji zapisało ją jako jedną aktualizację; przyjęcie zdalnej wersji odtworzyło ją bez zapisu.
- Dziennik przegranej kompozycji przetrwał nową sesję bez kopii bieżącego dokumentu; po ponownym wejściu działa jawne odzyskanie oraz jawne odrzucenie dziennika. Odzyskanie najpierw zapisuje i weryfikuje lokalny stół, dopiero potem usuwa dziennik; odmowa zapisu go zachowuje. Wybór między lokalnym stołem a Miejscem nie kasuje równoległego dziennika — właściciel rozstrzyga te dwie sprawy osobno.
- Testy wielokartowe obejmują adaptery pamięci uruchomione przed powstaniem dziennika i już po nim. Sprawdzają ochronę slotu odzyskiwania oraz zachowanie kompozycji w magazynie stołu; nie uruchamiają dwóch pełnych instancji DOM Pracowni.
- Druga kompozycja po przeładowaniu wraca jako jawna rozbieżność lokalny stół–Miejsce; po wyborze tej strony wcześniejszy dziennik pozostaje osobną decyzją. Test cyklu idzie dalej: odzyskuje drugą kompozycję, symuluje kolejne wejście, zachowuje ją w Miejscu, a następnie odzyskuje pierwszą kompozycję i potwierdza usunięcie jej dziennika dopiero po osobnym geście. To pojedynczy slot odzyskiwania, nie kolejka wielu niezależnych dzienników.
- `localStorage` nie zapewnia compare-and-swap ani transakcji obejmującej odczyt i zapis, więc testy nie dowodzą bezpieczeństwa dwóch idealnie równoczesnych pierwszych zapisów. Zwykłe odtwarzanie z Miejsca nadal działa przy odmowie trwałego zapisu lokalnego; tylko odzyskiwanie przegranej wartości wymaga potwierdzonego zapisu.
- Sprawdzono składnię 12 zmienionych modułów/testów przez parser V8 po usunięciu składni import/export do próby parsowania.
- `twarz/przestrzen/stan.mjs`, `public/jaskinia/przestrzen/stan.mjs` i `public/wspolne/stan-widoku.mjs` były byte-for-byte identyczne przy ostatnim porównaniu.
- GitHub Actions push run [#1720](https://github.com/Jozzpoly/Jaskinia/actions/runs/49564895490) i PR run [#1721](https://github.com/Jozzpoly/Jaskinia/actions/runs/49564915463) na commicie `a4433701f0a53a675ea506f968b14602705220d6`: `node --test` — 1101/1101 PASS; `node tools/straznik.mjs --tree HEAD` — PASS; `node tools/drogi.mjs --raport DROGI.md` — 26/26 dokumentów osiągalnych; `git diff --exit-code DROGI.md` — PASS. W logu Strażnika pozostało 1018 dopuszczonych uwag.
- Cloudflare Preview dla aktualnego HEAD `a443370`: `https://38853fb6-jaskinia.jozzpoly.workers.dev/pracownia/`; potwierdzono odpowiedź trasy i powłokę `Jaskinia · Pracownia`. Nie jest to Owner UX PASS ani test synchronizacji dwóch rzeczywistych urządzeń.
- Kontrola autoryzacji w źródłach Workera: `opisDane` zwraca `pewnosc: 'klucz'` po potwierdzonym Bearerze albo sesji Drzwi/passkey; Worker przekazuje tożsamość i poświadczenie sesji do Miejsca, które sprawdza jego aktualność.

## Czego NIE wykonano

- Nie wykonano testu w prawdziwej przeglądarce ani na drugim urządzeniu; CI i izolowany runtime nie zastępują ręcznego Owner UX PASS.
- Testy adaptera nie są testem dwóch jednocześnie używanych, pełnych okien Pracowni w tej samej przeglądarce. `pracownia.mjs` przechowuje bieżący stół pod jednym kluczem `jaskinia:pracownia:stol:v1`, a `zapiszStol()` zapisuje całą kopię trzymaną w pamięci karty. Nie znaleziono obsługi zdarzenia `storage` synchronizującej drugą otwartą kartę. Wniosek z przeglądu źródła: starsza karta może przy następnym zapisie zastąpić nowszy lokalny stół; to osobne ryzyko wielokartowe, którego ten PR nie rozwiązuje.
- Nie uzyskano ręcznego Owner UX PASS.
- Nie sprawdzono jeszcze zachowania przy realnym limicie budżetu, konflikcie dwóch prawdziwych sesji oraz awarii sieci w trakcie zapisu.
- Nie wykonano merge ani deploy; `main` pozostał nietknięty.

### Pierwsze uruchomienie na kolejnym urządzeniu

Jeżeli urządzenie nie ma jeszcze lokalnie zapisanego stołu Pracowni, domyślny układ startowy nie jest traktowany jako konkurencyjna praca. Istniejąca kompozycja z prywatnego Miejsca jest odtwarzana bez fałszywego konfliktu. Konflikt lokalny/zdalny pokazujemy dopiero wtedy, gdy urządzenie ma własny zapis kompozycji albo użytkownik zmienił układ podczas inicjalizacji.

## Warunek następnego etapu

Przed podniesieniem statusu do Owner UX PASS trzeba wykonać ręczny odbiór w prawdziwej przeglądarce i na drugim urządzeniu:

1. właściciel wchodzi istniejącym passkey;
2. nowa kompozycja zapisuje się w `Twoja Jaskinia`;
3. zamknięcie i ponowne otwarcie zachowuje zakładki oraz drzewo;
4. drugie urządzenie odtwarza tę samą kompozycję;
5. równoległa zmiana pokazuje obie decyzje i nie nadpisuje pracy przed wyborem;
6. Notatki i szkice Uwag pozostają lokalne;
7. gość i niejednoznaczny obszar nie wykonują zapisu.

Dopiero po tym odbiorze można rozważać FM1b: prawdziwy `gosc/1` jako `okno/2`. 
