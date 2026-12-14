# KONTYNUACJA — F1: Warsztat sekwencji obrazów

> Ten widok jest generowany z KONTYNUACJA.json. Edytuj JSON, a następnie uruchom node tools/kontynuacja.mjs --render. CI sprawdza zgodność obu plików i spójność punktu wznowienia.

## Karta przekazania

- Run: `JASKINIA-F1-GOSC-HTML-20261214` (ACTIVE_WORK)
- Repozytorium medium: [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)
- Gałąź robocza: `experiment/sequence-workbench-bridge`
- Anchor stanu: `9a92d946e1d928e2d00d4856ac422173e5036b17`
- Baza: `main` @ `4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9`
- Zapisano: 2026-12-14T07:20:00Z

### Jawny zakres zmian po anchorze

- KONTYNUACJA.json
- KONTYNUACJA.md
- public/narzedzia/gif-maker/guest.html
- public/proby/gif-maker-gosc/index.html
- proby/f1-sekwencje-obrazu/README.md
- tools/buduj-gif-maker-gosc.mjs
- tools/buduj-gif-maker-gosc.test.mjs
- TYMCZASOWE.md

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

- Faza: `jednoplikowy-gosc-f1-z-testem-sandbox`
- Status pracy: `ACTIVE`; status produktu: `GUEST_BUNDLE_PENDING_CI_AND_BROWSER`
- Cel: Dostarczyć F1 jako jednoplikowy, samowystarczalny przyrząd-gość Jaskini. Zachować źródłowy standalone GIF Maker, nie osłabiać CSP, eksportować Blob przez ogólny export_file i przygotować autoryzowaną publikację kod/1 + gosc/1.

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
- Zaprojektowano postać gosc/1: pojedynczy HTML z wbudowanym silnikiem GIF, analizą sekwencji, playback i UI; bez zewnętrznych skryptów, arkuszy, CDN i żądań sieciowych.
- W wariancie gościa usunięto Worker i użyto istniejącego fallbacku encodeGif w głównym wątku, ponieważ CSP_GOSCIA ma worker-src 'none'.
- Dodano handshake okno/2: hello → hi, rozpoznawanie umiejętności export_file, walidację bajtów GIF89a i przekazanie Blob do paska gospodarza; sam gość nie ma allow-downloads.
- Przygotowano fixture z sandboxem allow-scripts allow-pointer-lock, bez allow-downloads i allow-same-origin, z mock hostem sprawdzającym Blob oraz ACK.

### Co pozostaje

1. **guest-bundle-ci:** Potwierdzić CI i test odtwarzalności wygenerowanego guest.html z aktualnych modułów F1.
   Kryterium: node --test i pełny CI przechodzą; builder nie pozostawia importów ESM, nie tworzy Workerów i nie dodaje sieci ani zewnętrznych zasobów.
2. **guest-browser-fixture:** Otworzyć /proby/gif-maker-gosc/ w Operze i wykonać hosttest=1.
   Kryterium: Sandbox bez allow-downloads i allow-same-origin; 3 syntetyczne PNG; gość zgłasza hello, odbiera hi, wysyła prawidłowy Blob GIF89a, odbiera result ACK; fixture PASS.
3. **production-host-deployment:** Sprawdzić, czy produkcyjny Worker wdrożył main merge af252d030e5872bda1954457027de3f08046d40a z export_file.
   Kryterium: /api/zdrowie zgłasza nową wersję i prawdziwa produkcyjna twarz wysyła hi.umie zawierające export_file; preview CI nie wystarczy.
4. **miejsce-publication:** Opublikować guest.html jako kod/1, następnie zapisać powiązany gosc/1 dla GIF Maker przez autoryzowany zapis Miejsce.
   Kryterium: Po wejściu do https://jaskinia.jozzpoly.workers.dev/jaskinia/ przyrząd pojawia się w Narzędziach od agentów; rekord prowadzi do właściwego kodu i nie wymaga kluczy/secrets dla użytkownika.
5. **real-export-owner-quality:** Wykonać prawdziwy import folderu renderów 3D, przekazać GIF do paska gospodarza i fizycznie pobrać plik; ocenić jakość, duże sekwencje i responsywność.
   Kryterium: Pobrany GIF otwiera się poza stroną; timing/liczba klatek się zgadzają; Właściciel może obejrzeć wynik na rzeczywistym materiale. Nie nazywaj syntetycznego fixture testem Właściciela.

### Nierozstrzygnięte

- Jednoplikowy guest.html i generator zostały przygotowane w tej zmianie, ale CI i rzeczywisty test Opery jeszcze ich nie zweryfikowały.
- Nie zweryfikowano, czy produkcyjny Worker odświeżył się po merge main af252d030e5872bda1954457027de3f08046d40a; ostatni odczyt raportował stary build z 13 XII.
- Nie opublikowano jeszcze kod/1 ani gosc/1 w produkcyjnym Miejscu: w tej sesji API raportowało access:false i zmienneAccess:false, a dostępne przeglądarki są tylko do odczytu.
- Nie wykonano fizycznego pobrania pliku z paska gospodarza ani oceny na realnych renderach 3D.
- Eksport MP4/WebM nadal pozostaje przyszłym etapem F1, nie funkcją gotową.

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

Sprawdzone: 2026-12-14T07:20:00Z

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
- **f1_working_branch**: experiment/sequence-workbench-bridge
- **f1_anchor_before_guest**: f4543499fc8e17a14ce563ec3a0985d2132a1b48
- **production_main_merge**: af252d030e5872bda1954457027de3f08046d40a
- **production_host_export_status**: Merged and CI 1420 PASS; last production /api/zdrowie check still showed old Worker build (2026-12-13T22:03:43.877967Z), so live deployment is not confirmed.
- **miejsce_write_status**: Production API reports access:false and zmienneAccess:false in this session; no Miejsce write attempted.

## Kontrakt odzyskiwania

Nowa rozmowa ma odczytać:

- KONTYNUACJA.json and KONTYNUACJA.md — canonical F1 state
- AGENTS.md and docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md
- proby/f1-sekwencje-obrazu/README.md
- public/narzedzia/gif-maker/ — standalone ESM source
- public/narzedzia/gif-maker/guest.html — generated kod/1 candidate
- tools/buduj-gif-maker-gosc.mjs and its .test.mjs
- public/proby/gif-maker-gosc/index.html — sandbox fixture
- docs/przyrzad/KONTRAKT.md — host export_file contract
- docs/uczenie-z-pracy-z-organami.md — tool/medium seam
- main PR #212 — production host capability and exact merge commit

Następnie ma zweryfikować:

- Confirm F1 is the product line and Jaskinia is only the medium/host.
- Verify branch/HEAD, baseline anchor and exact expected_changes.
- Run CI 1420 on main merge af252d03 and check production Worker build timestamp/version.
- Run generator test and ensure guest.html equals current ESM sources.
- Open /proby/gif-maker-gosc/ in Opera; require sandbox without allow-downloads/same-origin and Blob→ACK success.
- Do not claim production guest publication until both kod/1 and gosc/1 are present in Miejsce and visible in Narzędzia od agentów.
- Perform real file download and quality check on render sequences after publication.

### Fraza wznowienia

> Wznów F1 — warsztat sekwencji obrazów. Jaskinia jest medium/hostem, nie celem tej linii. Odczytaj KONTYNUACJA.json, KONTYNUACJA.md, guest.html, generator i fixture. Zweryfikuj branch/HEAD, CI, reproducibility generatora, preview hosttest i produkcyjny build hosta. Rozróżnij przygotowany kod guest.html od nieopublikowanych rekordów kod/1 i gosc/1. Do Miejsca zapisuj tylko autoryzowanym mechanizmem; nie obchodź access:false ani nie używaj sekretów z przeglądarki. Po publikacji sprawdź obecność przyrządu w produkcyjnej liście i pobranie GIF z paska gospodarza.
