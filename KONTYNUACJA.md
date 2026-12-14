# KONTYNUACJA — F1: Warsztat sekwencji obrazów

> Ten widok jest generowany z KONTYNUACJA.json. Edytuj JSON, a następnie uruchom node tools/kontynuacja.mjs --render. CI sprawdza zgodność obu plików i spójność punktu wznowienia.

## Karta przekazania

- Run: `JASKINIA-F1-IMPORT-HARDENED-20261214` (ACTIVE_WORK)
- Repozytorium medium: [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)
- Gałąź robocza: `experiment/sequence-workbench-bridge`
- Anchor stanu: `9a92d946e1d928e2d00d4856ac422173e5036b17`
- Baza: `main` @ `4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9`
- Zapisano: 2026-12-14T02:53:13.697Z

### Jawny zakres zmian po anchorze

- (brak dodatkowych plików)

## Zakres tej linii

- ID: `F1-sekwencje-obrazu`
- Linia: Warsztat sekwencji obrazów
- Medium: **Jaskinia**
- Rola medium: Jaskinia jest medium/hostem: dostarcza adres, środowisko uruchomienia, wejścia/wyjścia i ewentualne mosty do narzędzi-gości. Ta linia nie rozwija Jaskini jako platformy ani nie przejmuje jej roadmapy.

## Cel F1 — warsztat sekwencji obrazów

Zbudować sprawny, lokalny warsztat, który zamienia rzeczywiste sekwencje obrazów — szczególnie rendery 3D i turnaroundy — w poprawnie uporządkowane, podglądane i taktowane animacje GIF, a następnie wideo. Ma zachować kontrolę nad niejednoznacznością, jakością obrazu, czasem i kosztami pamięci; nie może wymagać uploadu renderów.

**Odpowiedzialność linii:** Projektowanie, implementacja i weryfikacja lokalnego narzędzia, które przyjmuje wiele renderów/obrazów, rozpoznaje możliwe sekwencje, pozwala poprawić ich kolejność, podgląda animację według jawnego modelu czasu i eksportuje poprawnie taktowany GIF; docelowo także wideo.

**Model pracy:** Pliki lokalne → analiza nazw/ścieżek i propozycje grup → jawna weryfikacja kolejności → wspólny model klatek i czasu → podgląd → eksport GIF (wideo jako otwarta, jeszcze niezaimplementowana ścieżka) → ponowne odczytanie i sprawdzenie pliku wynikowego.

**Rezultat docelowy:** Użyteczny warsztat PNG → animacja, przede wszystkim dla sekwencji renderów 3D i turnaroundów; GIF jest już prototypowany, MP4/WebM pozostają niezaimplementowaną częścią pierwotnego pytania F1.

### Granice narzędzia

- Przetwarzanie źródeł lokalnie w przeglądarce; renderów nie wysyłamy na serwer ani do usług zewnętrznych.
- Import wielu PNG i katalogów z zachowaniem nazw oraz dostępnych ścieżek względnych.
- Rozpoznawanie wzorców numeracji i grup z ujawnieniem luk, duplikatów i niejednoznaczności; nigdy nie rozstrzygać ich po cichu.
- Ręczna korekta sekwencji i kolejności bez modyfikowania źródłowych plików.
- Jeden jawny model czasu klatek niezależny od szybkości odświeżania UI.
- Podgląd klatka po klatce i animacji, z kontrolą FPS oraz trybów loop/reverse/ping-pong.
- Eksport GIF z uczciwie pokazanymi ograniczeniami palety, przezroczystości i czasu.
- Batching, backpressure, anulowanie, zwalnianie zasobów i pomiar pamięci dla większych sekwencji.
- Wideo (MP4/WebM) jest częścią pierwotnej ambicji F1, ale wymaga osobnego sprawdzenia kodeków, bibliotek, licencji i urządzeń.
- To nie jest pełny edytor wideo: dźwięk, napisy, wiele ścieżek, przejścia i filtry nie należą do obecnego zakresu.

### Zasady, których nie wolno zgubić

- Jaskinia jest medium/hostem, nie celem tej linii; głównym produktem jest warsztat sekwencji obrazów F1.
- Nie wysyłaj plików właściciela poza urządzenie; lokalność musi być sprawdzana, a nie tylko deklarowana.
- Nie zgaduj kolejności niejednoznacznych klatek; pokaż luki, duplikaty i konkurencyjne interpretacje.
- Nie zmieniaj źródłowych nazw ani plików podczas porządkowania sekwencji.
- Nie deformuj obrazów i nie ukrywaj decyzji o dopasowaniu, kadrowaniu, tle lub przezroczystości.
- Czas animacji wynika z indeksu klatki/FPS, nie z liczby wywołań requestAnimationFrame.
- Nie dekoduj i nie przechowuj całej dużej sekwencji RGBA naraz; kontroluj pamięć, backpressure, anulowanie i zwalnianie zasobów.
- Nie przedstawiaj syntetycznego testu jako jakości na rzeczywistych renderach 3D ani jako testu ręki Właściciela.
- Nie twierdź, że MP4/WebM działa: obecny prototyp implementuje GIF; wideo pozostaje otwartą częścią F1.
- Nie awansuj dawcy lub biblioteki do fundamentu tylko dlatego, że przechodzi testy.

### Źródła intencji F1 i kontekstu medium

- [F1 — pierwotne pytanie i kryteria próby](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-first-probe/proby/f1-sekwencje-obrazu/README.md) — Pierwotna ambicja: import, grupowanie, czas, GIF i wideo, lokalność, pamięć i falsyfikatory.
- [F1 — stan prototypu GIF Maker](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-gif-now/proby/f1-sekwencje-obrazu/README.md) — Faktyczny zakres, ograniczenia i wyniki prototypu GIF.
- [GIF Maker — aplikacja](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-gif-now/public/narzedzia/gif-maker/app.mjs) — Import, analiza sekwencji, kolejność, preview, export, worker i samosprawdzian.
- [GIF Maker — silnik](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-gif-now/public/narzedzia/gif-maker/gif-engine.mjs) — Paleta, mapowanie kolorów, przezroczystość, dithering i kodowanie GIF.
- [GIF Maker — testy silnika](https://github.com/Jozzpoly/Jaskinia/blob/probe/frame-maker-gif-now/public/narzedzia/gif-maker/gif-engine.test.mjs) — Testy czasu, kolejności, palety i struktury wyjściowego GIF.
- [Dziennik F1 i szwów narzędziowych](docs/uczenie-z-pracy-z-organami.md) — Rozdzielenie ograniczeń narzędzia od ograniczeń medium; wpis 001 opisuje warsztat sekwencji i export_file.
- [Kontrakt przyrządu w oknie](docs/przyrzad/KONTRAKT.md) — Kontrakt medium dla ewentualnego osadzenia narzędzia-gościa; nie definiuje celu F1.
- [AGENTS.md](AGENTS.md) — Polityka repo, prywatności, odwracalności, testów i tymczasowości.
- [Issue #211 — kontekst linii rozwijającej Jaskinię](https://github.com/Jozzpoly/Jaskinia/issues/211) — Kontekst dla innych agentów rozwijających medium. Nie jest nadrzędnym celem ani backlogiem linii F1.
- [Badanie otwartej ewolucji Jaskini](docs/dawcy/jaskinia-otwarta-ewolucja-madrzejsza-od-tworcow-2026-12-13.md) — Kontekst ideowy platformy; przydatny tylko przy pytaniu o relację organu do medium.

**Czego ta linia nie przejmuje:** Rozwój Jaskini jako całego Domu, Medium jako programu badawczego, systemu agentów, pamięci, odkrywania między mieszkańcami czy globalnej architektury. Wspólne szwy medium badamy tylko wtedy, gdy są potrzebne temu narzędziu.

**Granica projektowa:** To przekazanie dotyczy wyłącznie F1 — warsztatu sekwencji obrazów. Jaskinia jest medium, w którym narzędzie może być hostowane lub uruchamiane. Wizja Jaskini i feedback o skrzydłach agentów zostały zapisane osobno dla linii platformowej; nie wolno przenosić ich na cel F1 ani przedstawiać tej linii jako odpowiedzialnej za rozwój Jaskini.

## Aktywny run

- Faza: `odzyskanie-wlasciwego-zakresu-i-rozwoj-F1`
- Status pracy: `ACTIVE`; status produktu: `PORTED_HARDENED_SYNTHETIC_VALIDATED`
- Cel: Dalej rozwijać F1 jako lokalny warsztat sekwencji obrazów. Najbliżej: zweryfikować rzeczywiste pobranie GIF na dysk i przejść z syntetycznych 48×48 do rzeczywistych renderów 3D/turnaroundów. Następnie zmierzyć duże sekwencje i dopiero potem rozstrzygać ścieżkę MP4/WebM.

### Co zostało zrobione

- Odzyskano pierwotną specyfikację F1 z gałęzi probe/frame-maker-first-probe: lokalny import, analiza nazw i grup, jawna korekta kolejności, model czasu, podgląd, GIF i wideo, prywatność, pamięć i falsyfikatory.
- Odnaleziono późniejszy donor probe/frame-maker-gif-now z gotową statyczną stroną /narzedzia/gif-maker/ oraz modułami app, gif-engine, worker, playback, sequence-names i testami.
- Potwierdzono CI 1038 PASS dla donor SHA 01f06f4e4a6d582f152ebd445575eece46396dcc.
- Samosprawdzian w Operze na donor preview: 17/17 PASS na trzech syntetycznych PNG 48×48; wygenerowano GIF 3 klatki, 24 FPS, około 1,4 KB.
- Selektywnie przeniesiono aplikację, silnik GIF, Worker, playback, analizator nazw, testy i vendor gifenc z licencją MIT do public/narzedzia/gif-maker/ na gałąź experiment/sequence-workbench-bridge. Donor branch pozostał nietknięty.
- Dodano stronę narzędzia pod /narzedzia/gif-maker/ oraz wejście z root strony medium.
- CI 1405 PASS dla exact port SHA 056c3264c2bd6f18114648594219dc90cd3352ab.
- Preview aktualnej gałęzi wykonał 17/17 samosprawdzian: 3/3 syntetyczne PNG, GIF 3 klatki / 24 FPS / około 1,4 KB, Blob image/gif oraz link pobrania. Resource Timing nie wykazał zewnętrznych żądań w zakresie selftestu.
- Zahardowano import: kontrola rzeczywistej sygnatury PNG przed createImageBitmap; MIME i rozszerzenie nie są uznawane za dowód formatu.
- Dodano token generacji importu, który unieważnia starszy import po rozpoczęciu nowszego, aby opóźniona operacja nie nadpisywała świeżego wyboru.
- Ujednolicono cache-bust silnika GIF w aplikacji i Workerze oraz zabezpieczono finishExport(jobId), aby starsze zadanie nie czyściło stanu nowszego eksportu.
- CI 1407 PASS dla exact hardening SHA 9a92d946e1d928e2d00d4856ac422173e5036b17: node --test, strażnik, graf dokumentacji, raport DROGI i walidator przekazania przeszły.
- Po hardeningu ponownie uruchomiono preview selftest na aktualnej gałęzi: 17/17 PASS; strona nadal wygenerowała Blob i link Pobierz GIF.

### Co pozostaje

1. **download-and-output-verification:** Zweryfikować realny pobrany plik GIF na dysku i w zewnętrznym parserze lub odtwarzaczu.
   Kryterium: Plik faktycznie zapisany przez przeglądarkę otwiera się poza stroną; bajty, nazwa, MIME, liczba klatek i timing odpowiadają ustawieniom. Obecny konektor Opery nie umożliwiał kliknięcia linku, więc potrzebna jest inna dozwolona ścieżka weryfikacji. Sam Blob i link nie wystarczą.
2. **real-3d-render-quality:** Sprawdzić jakość na rzeczywistych renderach 3D i turnaroundach: dithering, gradienty, cienie, cienkie krawędzie, alfa, różne rozdzielczości i kolor.
   Kryterium: Ocena jest oparta na rzeczywistych klatkach i porównaniu wyniku, nie na syntetycznych kwadratach 48×48. Nie nazywaj jej testem Właściciela, dopóki Właściciel nie obejrzy wyniku.
3. **large-sequence-runtime:** Zmierz pamięć, czas i responsywność na dużych sekwencjach; sprawdź anulowanie, restart, backpressure i zwalnianie zasobów.
   Kryterium: UI pozostaje responsywne, anulowanie kończy zadanie bez pozostawionych zasobów, a ograniczenia pamięci są jawne.
4. **video-output-research:** Po ustabilizowaniu GIF sprawdzić eksport MP4/WebM (Mediabunny/WebCodecs lub inny kandydat), licencje i dostępność kodeków na docelowych przeglądarkach.
   Kryterium: Mała próba na docelowych przeglądarkach, sprawdzone kodeki i licencje oraz rzeczywisty plik do odtworzenia. Nie deklaruj video export, dopóki plik nie zostanie wygenerowany i odtworzony.
5. **cold-start-rehearsal:** W świeżej rozmowie wykonać cold-start recovery F1.
   Kryterium: Nowa rozmowa identyfikuje F1 jako produkt, Jaskinię jako medium, odtwarza donor/working branches, CI 1407 i preview selftest 17/17 wraz z ograniczeniami; nie przejmuje roadmapy Jaskini.

### Nierozstrzygnięte

- Nie zweryfikowano rzeczywistego pobranego pliku GIF na dysk ani odtworzenia go poza stroną; potwierdzono tylko Blob i link.
- 17/17 dotyczy trzech syntetycznych PNG 48×48, a nie rzeczywistych renderów 3D/turnaroundów.
- Samosprawdzian oznacza proponowaną grupę jako wymagającą sprawdzenia, ponieważ katalog źródłowy jest nieznany; niczego nie usuwa. Trzeba to sprawdzić na realnym imporcie folderu.
- Nie zweryfikowano telefonu ani profilu pamięci dużych sekwencji.
- MP4/WebM nie są zaimplementowane; to dalsza część pierwotnej ambicji F1.
- Hostowy export_file P2 jest osobnym szwem medium i nie jest dowodem, że GIF Maker go używa.
- Nie przeprowadzono jeszcze cold-startu w nowej rozmowie z poprawionym zakresem F1.

## Rejestr dowodów

### gif-maker-browser-selftest — PASS / P3-synthetic
- SHA dowodu: `01f06f4e4a6d582f152ebd445575eece46396dcc`
- Ref dowodu: `probe/frame-maker-gif-now`
- Sprawdzono: 2026-12-14T02:14:00Z
- Źródło: https://probe-frame-maker-gif-now-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/?selftest=1
- Zakres:
  - Samosprawdzian w Operze: 17/17 PASS.
  - Trzy syntetyczne PNG 48×48 nazwane poza kolejnością zostały rozpoznane i uporządkowane.
  - Import/decoding, preview, kontrolki kolejności i FPS przeszły.
  - Powstał GIF Blob z MIME image/gif, nagłówkiem GIF89a, trailerem 0x3b i trzema klatkami.
  - Sprawdzono pobieralny link, odczyt pierwszej klatki, transparent index 255 i przezroczysty narożnik.
  - Samosprawdzian nie wykrył zewnętrznych żądań przed ani po eksporcie; strony deklarują lokalne przetwarzanie.
- Granice: To syntetyczny selftest na donor preview, nie rzeczywisty render 3D, nie kliknięcie linku i weryfikacja pliku na dysku, nie test telefonu ani dużej pamięci. Nie jest to P4 ani obserwacja Właściciela.

### gif-maker-donor-ci-1038 — PASS / CI
- SHA dowodu: `01f06f4e4a6d582f152ebd445575eece46396dcc`
- Ref dowodu: `probe/frame-maker-gif-now`
- Sprawdzono: 2026-12-07T05:30:00Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/47755688387
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
- Granice: CI nie potwierdza jakości na rzeczywistych klatkach, pobranego pliku na dysku ani użyteczności Właścicielskiej.

### current-medium-ci-1400 — PASS / CI-medium
- SHA dowodu: `ae7e6848080100a0ed52378eaa1351d10ff6cabb`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:05:08Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49195976272
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: To CI istniejącej gałęzi medium/host i pakietu przekazania. Nie uruchamia testów GIF Maker, bo jego źródła nie znajdują się jeszcze na tej gałęzi.

### host-export-file-p2 — PASS / P2-medium-only
- SHA dowodu: `24722c9c93e834ecfef0a9c088bfa821956c8ba6`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T01:40:00Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/export-file/
- Zakres:
  - PNG Blob (68 bajtów) dotarł z izolowanej ramki do callbacku gospodarza.
  - Ramka otrzymała potwierdzenie gospodarza.
  - Gospodarz odrzucił rozszerzenie .html i deklarowany MIME text/html.
- Granice: To test hostowego mostu ramka→gospodarz, nie silnika GIF i nie dowód, że GIF Maker używa export_file lub że pełne pobranie z UI działa.

### integration-medium-ci-1404 — PASS / CI-medium
- SHA dowodu: `1e3e13fb70a82bce996981c65a4aa810a0829efc`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:40:29.813Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49199182677
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: To bazowe CI medium i pakietu F1 przed portem; nie obejmuje jeszcze kodu GIF Makera, który wchodzi do następnego commitu.

### integration-gif-ci-1405 — PASS / CI-tool-port
- SHA dowodu: `056c3264c2bd6f18114648594219dc90cd3352ab`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:41:54Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49200041911
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: CI potwierdza testy i strukturę na exact port SHA; nie potwierdza jakości na rzeczywistych renderach ani pobrania pliku na dysk.

### integration-gif-preview-selftest — PASS / P3-synthetic-on-port-preview
- SHA dowodu: `056c3264c2bd6f18114648594219dc90cd3352ab`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:44:25.093Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/?selftest=1
- Zakres:
  - Opera otworzyła świeży preview narzędzia na aktualnej gałęzi.
  - 17/17 kontroli selftest: recognized, decoded, fileCount, reorderControls, noExternalRequests, preview, resultCreated, gifMime, gifHeader, gifTrailer, gifSize, gifFrames, downloadLink, gifDecoded, transparentFlag, transparentCorner i noExternalRequestsAfterExport — wszystkie OK.
  - Odczytano 3/3 obrazy; wygenerowany GIF ma 3 klatki, 24 FPS i około 1,4 KB.
  - Strona pokazała Blob image/gif i link „Pobierz GIF”.
  - Selftest nie wykazał zewnętrznych żądań przed ani po eksporcie.
- Granice: Trzy syntetyczne PNG 48×48. Katalog źródłowy był nieznany, więc grupa została oznaczona „wymaga sprawdzenia; niczego nie usunięto”. Accessibility tree potwierdził Blob i link, ale nie kliknięcie linku ani rzeczywisty zapis pliku na dysku. Nie jest to realny render 3D ani test Właściciela.

### integration-f1-baseline-ci-1406 — PASS / CI-checkpoint
- SHA dowodu: `b7958d4983c491973157720a352ef01d594a41e4`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T03:00:00Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49200477297
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: To CI potwierdza checkpoint po porcie F1; następna poprawka importu jest oddzielnym, jeszcze niezweryfikowanym commitem.

### integration-f1-import-hardening-ci-1407 — PASS / CI-tool-hardening
- SHA dowodu: `9a92d946e1d928e2d00d4856ac422173e5036b17`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:53:13.697Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49200903572
- Zakres:
  - node --test: success, including PNG signature tests and import-generation guard tests.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: CI potwierdza testy i strukturę na exact SHA. Nie zastępuje testu fizycznego pobrania ani jakości na rzeczywistych renderach.

### integration-f1-import-hardening-preview — PASS / P3-synthetic-after-hardening
- SHA dowodu: `9a92d946e1d928e2d00d4856ac422173e5036b17`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T02:53:13.697Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/?selftest=1
- Zakres:
  - Opera otworzyła preview GIF Maker na aktualnej gałęzi po hardeningu.
  - Selftest: 17/17 PASS — recognized, decoded, fileCount, reorderControls, noExternalRequests, preview, resultCreated, gifMime, gifHeader, gifTrailer, gifSize, gifFrames, downloadLink, gifDecoded, transparentFlag, transparentCorner oraz noExternalRequestsAfterExport.
  - Odczytano 3/3 syntetyczne PNG 48×48; wygenerowano GIF 3 klatki / 24 FPS / około 1,4 KB.
  - Strona pokazała Blob image/gif i link „Pobierz GIF”.
  - Samosprawdzian nie wykazał zewnętrznych żądań.
- Granice: Nie kliknięto linku ani nie zweryfikowano pliku na dysku. To syntetyczne klatki 48×48, nie realny render 3D ani test Właściciela. Nie jest to dowód MP4/WebM.

## Ograniczenia środowiska w chwili zapisu

Sprawdzone: 2026-12-14T02:53:13.697Z

- **working_repository**: Jozzpoly/Jaskinia — repository serving as medium; not the tool's conceptual goal.
- **working_branch**: experiment/sequence-workbench-bridge
- **working_head**: 9a92d946e1d928e2d00d4856ac422173e5036b17
- **main_relation**: 41 ahead / 0 behind before this checkpoint-only commit; main untouched.
- **donor_gif_branch**: probe/frame-maker-gif-now at 01f06f4e4a6d582f152ebd445575eece46396dcc; 53 ahead / 253 behind main at last comparison. Keep as donor; do not merge wholesale.
- **donor_first_probe_branch**: probe/frame-maker-first-probe at 39e47c5cfba807f539ae5fd75f13b60ecc6cf699; 19 ahead / 335 behind main at last comparison.
- **current_medium_preview**: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/ — opened after hardening; selftest 17/17 PASS on the current branch.
- **donor_tool_preview**: https://probe-frame-maker-gif-now-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/ — opened successfully in Opera.
- **local_checkout**: No local checkout available in this session; no local test result is claimed.
- **opera**: Available for navigation, accessibility tree and screenshots. Verified hardening preview selftest 17/17, Blob and download link; the connector exposes no click action for verifying the saved file on disk.
- **chrome**: Browser connector returned no originating browser context.
- **tinyfish**: Balance -0.28 USD; paid browser automation unavailable. No auto-reload or spending was enabled.
- **previous_chat_transcripts**: Prior host blocked access to chatgpt.com transcripts. No bypass attempted. This checkpoint relies on source docs, repository state and available conversation context; it does not claim full transcript recovery.
- **working_head_before_port**: 1e3e13fb70a82bce996981c65a4aa810a0829efc

## Kontrakt odzyskiwania

Nowa rozmowa ma odczytać:

- KONTYNUACJA.json — canonical F1 workstream state
- KONTYNUACJA.md — generated human-readable view
- AGENTS.md — repository/medium safety and workflow rules
- docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md — cold-start and long-run protocol
- proby/f1-sekwencje-obrazu/README.md — local F1 scope, results and falsifiers
- public/narzedzia/gif-maker/app.mjs and gif-engine.mjs — actual tool code
- public/narzedzia/gif-maker/gif-engine.test.mjs — encoder tests
- probe/frame-maker-first-probe:proby/f1-sekwencje-obrazu/README.md — original F1 intent and falsifiers
- probe/frame-maker-gif-now:proby/f1-sekwencje-obrazu/README.md — donor status and limitations
- docs/uczenie-z-pracy-z-organami.md — tool/medium seam findings
- docs/przyrzad/KONTRAKT.md — medium host contract only

Następnie ma zweryfikować:

- Potwierdzić, że aktywna linia to F1 — warsztat sekwencji obrazów, a Jaskinia jest medium/hostem.
- Zweryfikować aktualny branch/HEAD, anchor 9a92d946e1d928e2d00d4856ac422173e5036b17, relację do main i brak niejawnego driftu po anchorze.
- Zweryfikować CI po dokładnym SHA 9a92d946e1d928e2d00d4856ac422173e5036b17; ostatni run CI 1407 to 49200903572 i powinien być PASS.
- Otworzyć aktualny preview /narzedzia/gif-maker/ i uruchomić ?selftest=1; historyczny donor PASS nie wystarcza.
- Odczytać F1 README i kod; odróżnić lokalny GIF workflow od host bridge export_file.
- Oddzielić syntetyczny selftest, fizyczne pobranie, jakość renderów 3D, folder source warning i niezrealizowany video export.
- Przed zmianą kodu przedstawić Recovery Certificate z poprawną rolą linii, branch/HEAD, dowodami, ryzykami i najbliższym krokiem.

### Fraza wznowienia

> Wznów F1 — warsztat sekwencji obrazów. Jaskinia jest medium/hostem, nie celem tej linii. Odczytaj KONTYNUACJA.json, KONTYNUACJA.md, AGENTS.md, protokół, F1 README i kod public/narzedzia/gif-maker/. Zweryfikuj branch/HEAD, anchor 9a92d946e1d928e2d00d4856ac422173e5036b17, CI 1407 dla dokładnego SHA i preview /narzedzia/gif-maker/?selftest=1. Podważ checkpoint, pokaż Recovery Certificate, a następnie kontynuuj najbliższy wartościowy ruch narzędziowy. Nie twierdź, że GIF został pobrany na dysk — tego nadal nie zweryfikowano. Nie nazywaj syntetycznego selftestu testem Właściciela. Nie przejmuj roadmapy Jaskini.
