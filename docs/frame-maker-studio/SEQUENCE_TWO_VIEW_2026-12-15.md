# Frame Maker Studio — Sekwencja w dwóch natywnych oknach

**Stan:** eksperyment implementacyjny na gałęzi `experiment/fms-native-sequence-two-view-2026-12-15`, oparty bezpośrednio na `main`.  
**Nie jest:** ukończonym Studio, trwałym magazynem assetów, Owner UX PASS ani zgodą na merge/deploy.

## Cel

Sprawdzić na rzeczywistym przypadku F1/FM1, czy jeden dokument twórczy może być obsługiwany przez dwa niezależne, natywne okna istniejącej twarzy `/jaskinia/`:

- **Sekwencja / Author** — materiały wejściowe, analiza, ręczne ustalanie kolejności i decyzje;
- **Podgląd / Preview** — drugi widok tego samego dokumentu, z własnym playheadem, scrubem i zegarem odtwarzania.

Oba okna są rodzajami `TYPES` wspólnego shellu `50-shell.js`. Nie tworzą własnego menedżera okien ani osobnej strony z własnym drzewem podziałów. Zamknięcie jednego widoku nie usuwa dokumentu i nie niszczy drugiego.

## Model dokumentu

Kod: `public/narzedzia/sekwencja/dokument.mjs`.

Dokument `jaskinia.frame-sequence/2` oddziela:

- **sources** — stabilne ID, nazwa/ścieżka, rozmiar, hash SHA-256, wymiary, status dekodowania i ostrzeżenia;
- **proposals** — proponowane grupy numeracji, luki, duplikaty i wieloznaczności;
- **order** — kolejność przyjęta przez autora;
- **fps/mode** — parametry odtwarzania;
- **history** — do 50 stanów autorowania dla undo/redo.

Kolejność początkowa jest kolejnością wejścia. Analizator tylko proponuje zmianę; zastosowanie propozycji jest jawnym gestem autora. Wyłączenie źródła z aktywnej sekwencji nie usuwa go z dokumentu; można je ponownie dodać.

**Zegary są rozdzielone:** kolejność, FPS i tryb odtwarzania są danymi dokumentu. Bieżący playhead i aktywny playback należą do konkretnego okna Preview. Zmiana kolejności w Author aktualizuje Preview bez resetowania jego zegara.

## Pliki i odzyskiwanie

- Surowe obiekty `File` i ich bajty pozostają w pamięci bieżącej karty. Nie są wysyłane do serwera i nie są serializowane w manifeście.
- Lokalnie trwały jest wyłącznie mały manifest dokumentu, pod kluczem `jaskinia:sekwencja:v2:<id>`, z limitem 1,5 MB. Przekroczenie limitu albo odmowa `localStorage` jest jawnie pokazywana jako tryb „tylko ta karta”.
- Manifest można ponownie znaleźć przez listę „Zapisane dokumenty” po otwarciu nowego okna Sekwencji.
- Ręczny backup manifestu jest eksportowany do JSON i może być zaimportowany w innej przeglądarce/na innym urządzeniu. Import nigdy nie nadpisuje dokumentu o tym samym ID; konflikt wymaga osobnej decyzji. JSON nie zawiera bajtów źródłowych. Import pliku JSON ma limit 8 MiB; trwały zapis w `localStorage` nadal ma limit 1,5 MB, więc większy manifest może działać tylko w bieżącej karcie.
- Po przeładowaniu źródła trzeba ponownie wskazać. Łączenie używa SHA-256 oraz ścieżki jako rozstrzygnięcia dla identycznych treści. Niejednoznaczny hash nie jest przypinany automatycznie; brakujące źródła pozostają jawne.
- Hash liczymy dla plików do 128 MiB. Większe pliki mogą być użyte w bieżącej sesji, ale nie otrzymują w tej próbie odcisku do relinkowania.
- Importer sprawdza bajtową sygnaturę PNG i nagłówek IHDR; nie ufa MIME ani rozszerzeniu. Limit dekodowania wynosi 16 megapikseli na klatkę. Pliki niebędące prawidłowym PNG zostają w źródłach z błędem, ale nie wchodzą do automatycznych propozycji.
- Eksport GIF bierze aktywną kolejność i FPS/tryb dokumentu z migawki chwili uruchomienia; podgląd ma osobny zegar i nie jest zatrzymywany. Wynik wymaga jawnego kliknięcia „Pobierz GIF”. Limit eksperymentu: 500 klatek, 250 mln pikseli wynikowych łącznie i 16 MP na klatkę; skala wyjścia 12,5–100%.

To **nie jest jeszcze zapis projektu, archiwum bajtów ani synchronizacja między urządzeniami**. Sam manifest nie potrafi odtworzyć źródłowych renderów.

## Kod

- `twarz/jaskinia/60-sekwencja.js` — dwa natywne typy okien i adapter do shellu;
- `public/narzedzia/sekwencja/dokument.mjs` — dokument v2, historia, lokalny zapis, bezpieczny import/eksport manifestu, subskrypcje, relink;
- `public/narzedzia/sekwencja/sequence-names.mjs` — analizator i JSON-safe manifest analizy, selektywnie przejęty z eksperymentu F1;
- `public/narzedzia/sekwencja/png-inspect.mjs` — kontrola sygnatury i wymiarów PNG przed dekodowaniem;
- `public/narzedzia/sekwencja/gif-engine.mjs` oraz `vendor/gifenc/` — lokalny enkoder GIF z zachowaną licencją MIT, przejęty selektywnie z dawcy F1; `gif-worker.mjs` używa OffscreenCanvas, z fallbackiem w karcie.
- pliki `*.test.mjs` obok modułów — regresje dokumentu, analizatora i inspekcji PNG.

Serwowany `public/jaskinia/jaskinia.js` jest generowany z uporządkowanych plików `twarz/jaskinia/*.js`; test `worker/twarz-zbudowana.test.mjs` wymaga zgodności bundle ze źródłami.

## Bramy przed Owner UX

1. CI na dokładnym SHA przechodzi razem z kontrolą zgodności zbudowanego bundle.
2. Preview uruchamia oba rodzaje okien w istniejącym shellu `/jaskinia/`.
3. Dwa okna korzystają z jednego `documentId`; ręczna zmiana kolejności aktualizuje drugi widok.
4. Playback Preview nie resetuje się od resize/focus ani ruchu w Author; scrub nie tworzy rewizji dokumentu.
5. Undo/redo cofa jedną intencjonalną zmianę kolejności; źródłowe bajty pozostają nietknięte.
6. Zamknięcie Author nie zatrzymuje Preview; zamknięcie Preview nie usuwa dokumentu.
7. Reload/reopen odzyskuje manifest, pokazuje brakujące źródła i dopasowuje wyłącznie zgodne hashe.

Do czasu rzeczywistego testu w Operze na prawdziwych renderach i oceny Właściciela status pozostaje eksperymentalny. CI, builder check ani sam render strony nie są Owner UX PASS.
