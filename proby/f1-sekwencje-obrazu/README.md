# F1 — sekwencje obrazów i eksport animacji

**Status: próba przed budową narzędzia.** Ten dokument nie ustanawia fundamentu ani nie wybiera ostatecznych bibliotek. Ma zebrać falsyfikatory dla pierwszego rzeczywistego eksperymentu.

## Pytanie

Czy da się zbudować w Jaskini lokalne narzędzie, które przyjmuje nieuporządkowany lub częściowo uporządkowany zestaw obrazów, pozwala go sprawdzić i poprawić, a następnie tworzy poprawnie taktowaną animację GIF lub wideo — bez wysyłania plików użytkownika poza przeglądarkę i bez trzymania całej rozpakowanej sekwencji w pamięci?

Pierwszym rzeczywistym zastosowaniem są sekwencje renderów 3D (turnaroundy), ale model nie może zakładać, że każde źródło będzie miało jedną nazwę, numerację lub rozdzielczość.

## Granice próby

W próbie sprawdzamy tylko to, co może przewrócić cały kierunek:

1. import wielu PNG, w tym katalogu, z zachowaniem nazw i względnych ścieżek;
2. grupowanie i kolejność dla różnych konwencji nazw, z wykrywaniem luk, duplikatów i niejednoznaczności;
3. podgląd klatka-po-klatce oraz animacji z jednym modelem czasu;
4. eksport GIF oraz wideo z czasem liczonym z indeksu klatki, nie z szybkości odświeżania ekranu;
5. przezroczystość, obrazy o różnych wymiarach i zachowanie barw;
6. przetwarzanie partiami, backpressure, anulowanie i zwalnianie zasobów;
7. potwierdzenie braku połączeń sieciowych zainicjowanych przez import lub eksport.

Nie budujemy jeszcze edytora montażowego, dźwięku, napisów, wielu ścieżek, przejść, filtrów artystycznych ani trwałej biblioteki projektów.

## Model wejścia — nie zakładamy nazewnictwa

Import powinien zachować dla każdego pliku co najmniej:

- oryginalną nazwę;
- względną ścieżkę, jeżeli przeglądarka ją udostępnia;
- uchwyt do lokalnego obiektu `File` na czas bieżącej sesji;
- rozpoznane wymiary i wynik dekodowania;
- proponowaną grupę i pozycję;
- ostrzeżenia, np. powtórzony numer lub brakujący numer.

Kandydaci do sprawdzenia:

- `render_001.png`, `render_002.png`, `render_010.png`;
- `frame-1.png`, `frame-2.png`, `frame-10.png`;
- `turntable0001.png`, `turntable0002.png`;
- `0001.png`, `0002.png`;
- `model_front_001.png`, `model_side_001.png`;
- kilka sekwencji w jednym katalogu;
- ten sam basename w dwóch różnych katalogach;
- nazwy bez numerów, mieszane rozszerzenia i pliki spoza rozpoznanej sekwencji.

Kolejność importu nie jest dowodem kolejności animacji. Naturalne sortowanie może być bezpiecznym sposobem prezentacji listy, ale nie może po cichu rozstrzygać niejednoznacznej sekwencji.

Rozpoznawanie sekwencji ma działać jako osobna warstwa:
- analizuje możliwe bloki numeracji w nazwach;
- szuka wspólnych części przed i po numerze;
- grupuje wyłącznie w obrębie rozpoznanej ścieżki/katalogu;
- wykrywa duplikaty, luki i kilka konkurencyjnych interpretacji;
- pokazuje pewność i powód propozycji;
- pozwala człowiekowi wybrać wzorzec, połączyć/rozłączyć grupy i zmienić kolejność;
- nie usuwa, nie przemianowuje i nie scala plików źródłowych.

Jeżeli przeglądarka nie ujawnia katalogu źródłowego (np. dla pojedynczych plików bez ścieżki względnej), analizator oznacza taki katalog jako nieznany. Podobieństwo nazw nie jest dowodem wspólnego pochodzenia; taka propozycja wymaga ręcznego potwierdzenia.

Kolejność ręczna jest osobnym stanem sesji. Zmiana kolejności nie modyfikuje oryginalnych nazw ani plików.

## Wspólny model klatek i czasu

Silnik sekwencji nie zna formatu wyjściowego. Dostaje uporządkowane klatki i parametry transformacji, a adapter wyjściowy dostaje kolejne obrazy z jawnym czasem prezentacji.

Na pierwszą próbę wystarczy stałe FPS i następujące tryby kolejności:
- normalnie;
- od tyłu;
- ping-pong, bez niepotrzebnego podwajania klatki na nawrocie.

Czas wideo wynika z indeksu klatki i wybranego FPS; nie z opóźnień pętli renderowania ani zegara `requestAnimationFrame`. Dla GIF opóźnienia są kwantowane do setnych sekundy, więc trzeba rozdzielić błąd zaokrąglenia pomiędzy klatki i kontrolować łączny czas animacji.

Model powinien później dopuścić indywidualny czas klatki, bez zmiany formatu projektu.

## Ryzyka obrazu, które trzeba sprawdzić

- **Wymiary:** pliki mogą mieć różne szerokości i wysokości. Nie wolno ich automatycznie deformować. Próba porówna tryb dopasowania, wypełnienia i kadrowania.
- **Przezroczystość:** GIF ma tylko jedną przezroczystą pozycję palety, bez półprzezroczystych pikseli; potrzebne będzie jawne progowanie albo spłaszczenie na wybranym tle. H.264/typowe MP4 nie zachowuje kanału alfa. VP9/WebM może go zachować, ale odbiornik — w tym Safari — może nie wyświetlać go poprawnie.
- **Kolor:** sprawdzić profile PNG i różnice pomiędzy podglądem przeglądarki a plikiem wynikowym. Nie obiecywać zachowania dowolnego profilu, dopóki nie ma pomiaru.
- **Krawędzie:** sprawdzić dithering GIF na renderach 3D, szczególnie na cienkich krawędziach, gradiencie cienia i półprzezroczystych pikselach.
- **Uszkodzone pliki:** jeden błędny PNG nie może bez wyjaśnienia wywrócić całego importu; powinien zostać wskazany i pominięty dopiero po świadomej decyzji.

## Pamięć i przetwarzanie

Nie dekodować wszystkich klatek do tablic RGBA naraz. Plik 3840 × 2160 w RGBA zajmuje około 31,6 MiB po dekodowaniu, więc już kilkadziesiąt klatek może przekroczyć komfortowe limity pamięci urządzenia.

Hipoteza do sprawdzenia:
- przechowywać źródłowe obiekty `File`, a nie duplikować ich bajty;
- dekodować ograniczoną liczbę obrazów;
- przesyłać `ImageBitmap` do Workera, jeśli pozwala to uniknąć kosztownych kopii;
- przetwarzać i kodować sekwencję partiami;
- respektować backpressure enkodera i strumienia zapisu;
- zamykać `ImageBitmap`/ `VideoFrame` i zwalniać URL-e po użyciu;
- zatrzymywać pracę po anulowaniu i nie pozostawiać działających workerów.

## Kandydaci — do porównania, nie do awansu

### Wideo: Mediabunny

Ma adaptery MP4 i WebM, źródła obrazu/canvas, precyzyjne znaczniki czasu, kontrolę backpressure oraz `StreamTarget` kompatybilny z `FileSystemWritableFileStream`. Kodek nadal musi być wykryty w przeglądarce przez rzeczywistą konfigurację WebCodecs. Biblioteka jest na licencji MPL-2.0; trzeba zachować jej warunki i uwzględnić to przy ewentualnym rozpowszechnianiu narzędzia.

Źródła:
- https://mediabunny.dev/guide/introduction
- https://mediabunny.dev/guide/media-sources
- https://mediabunny.dev/guide/writing-media-files
- https://mediabunny.dev/guide/output-formats
- https://mediabunny.dev/api/StreamTarget
- https://mediabunny.dev/api/VideoEncodingConfig
- https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Codec_selection

### GIF: gifenc

Mały, MIT, działa w przeglądarce i potrafi używać workerów, ale architekturę workerów i składanie fragmentów trzeba przygotować samodzielnie. Należy sprawdzić, czy to nadal najlepszy kompromis między kontrolą nad pamięcią, przezroczystością i jakością.

Źródło: https://github.com/mattdesl/gifenc

### GIF: modern-gif

Ma API wyższego poziomu, obsługuje worker URL i ma MIT. Przykład worker URL w dokumentacji używa składni Vite, więc trzeba sprawdzić integrację z docelowym buildem Jaskini. Ma mniejszą bazę użytkowników i mniej niezależnych kontrybutorów niż gifenc; nie przyjmować go bez porównania na tych samych obrazach.

Źródło: https://github.com/qq15725/modern-gif

Żadna z tych bibliotek nie trafia do fundamentu na podstawie opisu lub benchmarku autora.

## Plan doświadczenia

### Zestaw A — nazwy i kolejność

Testy czysto deterministyczne na syntetycznych nazwach: natural sorting, kilka sekwencji, indeks w środku nazwy, różne katalogi, duplikaty, luki, Unicode, rozszerzenia i niejednoznaczność. Oczekiwany wynik: algorytm nie gubi pliku ani nie wymyśla pewności.

### Zestaw B — obraz

Ten sam mały zestaw testowy zapisany jako:
- nieprzezroczysty obiekt na tle;
- obiekt z ostrymi krawędziami;
- obiekt z miękkimi cieniami i kanałem alfa;
- zestaw z różnymi wymiarami;
- duże obrazy;
- jeden uszkodzony plik.

Oceniać wizualnie i pomiarem: kolory, krawędzie, alfa, proporcje, poprawność liczby klatek.

### Zestaw C — czas i formaty

Dla identycznej sekwencji:
- GIF z kilkoma FPS, w tym 24;
- MP4/H.264, jeśli wspierany;
- WebM/VP9 z alfą, jeśli wspierany.

Po eksporcie sprawdzić ponownie plik jako odbiorca: długość, liczbę klatek, kolejność, przezroczystość i zgodność odtwarzania. Sam brak błędu podczas eksportu nie jest dowodem poprawnego pliku.

### Zestaw D — zasoby i prywatność

Przetworzyć rosnące zestawy, anulować w połowie, uruchomić ponownie, porównać pamięć i responsywność UI. W zakładce Network sprawdzić, czy podczas importu i eksportu nie pojawiają się żądania zewnętrzne ani żądania z danymi plików. Test powtórzyć po zbudowaniu produkcyjnej paczki, nie tylko na środowisku deweloperskim.

## Warunki obalenia kierunku

Próbę należy zatrzymać lub zmienić podejście, gdy:
1. nie da się zachować stabilnej kolejności w niejednoznacznych zestawach bez zgadywania;
2. biblioteka GIF nie daje akceptowalnej jakości na renderach 3D lub wymusza ładowanie całej dekodowanej sekwencji;
3. wideo nie daje się kodować bez utraty synchronizacji czasowej, a poprawny fallback wymaga nieproporcjonalnie ciężkiego runtime;
4. duże zestawy regularnie powodują wyczerpanie pamięci lub blokowanie interfejsu;
5. nie można potwierdzić lokalności przetwarzania i braku niepotrzebnej komunikacji sieciowej.

## Co będzie wynikiem próby

Nie „ładny ekran”, lecz:
- działający prototyp importu i podglądu;
- zestaw testów rozpoznawania nazw;
- co najmniej jeden sprawdzony eksport GIF i jeden eksport wideo na wspieranym środowisku;
- testowy plik wynikowy ponownie odtworzony i sprawdzony;
- pomiar pamięci i responsywności;
- zapis ograniczeń, licencji i kosztu zależności;
- rekomendacja: awansować, zmienić bibliotekę albo zburzyć próbę.

## Materiały próby

- [Ekran prototypu](./index.html) i [style](./styles.css).
- [Import, dekodowanie i podgląd](./app.mjs).
- [Analizator nazw i grup](./sequence-names.mjs) oraz [jego testy](./sequence-names.test.mjs).
- [Zegar animacji](./playback.mjs) oraz [jego testy](./playback.test.mjs).

## Stan po pierwszej iteracji

- Cel i granica lokalnego przetwarzania: wynikają z rozmowy z właścicielem.
- `sequence-names.mjs`: propozycje wzorców numeracji, kolejność liczbowa, grupowanie po katalogu i rozszerzeniu, luki, duplikaty, niespójne zera wiodące oraz konkurencyjne interpretacje. Nieznany katalog wymaga ręcznego potwierdzenia.
- `playback.mjs`: niezależny zegar klatek liczony z czasu i FPS; nie zależy od liczby wywołań `requestAnimationFrame`. Uwzględnia loop, reverse i ping-pong, także przy starcie z bieżącej klatki.
- Testy czystych modułów: **18/18 przechodzi lokalnie w Node 22** (10 analizatora nazw, 8 zegara). Nie jest to jeszcze wynik CI.
- Prototyp przeglądarkowy: `index.html`, `styles.css`, `app.mjs`. Ma import wielu PNG, wybór katalogu, drag-and-drop plików, rozpoznane grupy, sekwencję ręczną, ręczne przesuwanie klatek, dekodowanie obrazu, podgląd oraz odtwarzanie. Nieczytelne PNG pozostają widoczne na liście; można je pominąć w bieżącej sekwencji bez kasowania źródła.
- Import sprawdza obrazy z maksymalnie dwoma równoległymi dekoderami i zamyka `ImageBitmap` po odczytaniu wymiarów. Podgląd tworzy i zwalnia tymczasowe adresy Blob. To jeszcze nie jest dowód skalowalności dla wielkich zestawów.
- W prototypie jest samosprawdzian `?selftest=1` z syntetycznymi PNG 64×64. **Nie został jeszcze uruchomiony w przeglądarce**: Chromium w bieżącym środowisku testowym nie kończyło startu nawet z trybem headless/Xvfb. Nie twierdzimy więc, że interfejs przeszedł test przeglądarkowy.
- Eksport GIF i wideo, pamięć dużych zestawów, dostępność kodeków i pełny test ruchu sieciowego: **jeszcze niesprawdzone**.
- Biblioteki GIF i wideo: kandydaci, nie decyzje. Rzeczywiste rendery właściciela nie zostały jeszcze użyte.
- Ten kod i dokumentacja pozostają próbą na gałęzi `probe/frame-maker-first-probe`; nie weszły do `main` ani na używany adres Jaskini.
