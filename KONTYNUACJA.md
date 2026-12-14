# KONTYNUACJA — F1: Warsztat sekwencji obrazów

> Ten widok jest generowany z KONTYNUACJA.json. Edytuj JSON, a następnie uruchom node tools/kontynuacja.mjs --render. CI sprawdza zgodność obu plików i spójność punktu wznowienia.

## Karta przekazania

- Run: `JASKINIA-F1-CONTINUITY-20261214-02` (ACTIVE_WORK)
- Repozytorium medium: [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)
- Gałąź robocza: `experiment/sequence-workbench-bridge`
- Anchor stanu: `ae7e6848080100a0ed52378eaa1351d10ff6cabb`
- Baza: `main` @ `4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9`
- Zapisano: 2026-12-14T02:28:30Z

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
- Status pracy: `ACTIVE`; status produktu: `PROTOTYPE`
- Cel: Przenieść i rozwijać istniejący warsztat sekwencji obrazów z gałęzi dawcy do aktualnej gałęzi pracy, zachowując pierwotną ambicję F1. Najpierw utrzymać wiarygodny lokalny GIF workflow; następnie zweryfikować jakość na rzeczywistych renderach, duże sekwencje i dopiero potem rozstrzygać ścieżkę wideo.

### Co zostało zrobione

- Odzyskano pierwotną specyfikację F1 z gałęzi probe/frame-maker-first-probe: lokalny import, analiza nazw i grup, jawna korekta kolejności, model czasu, podgląd, GIF i wideo, prywatność, pamięć i falsyfikatory.
- Odnaleziono późniejszy donor probe/frame-maker-gif-now z gotową statyczną stroną /narzedzia/gif-maker/ oraz modułami app, gif-engine, worker, playback, sequence-names i testami.
- Potwierdzono, że donor GIF Maker ma CI 1038 PASS dla SHA 01f06f4e4a6d582f152ebd445575eece46396dcc.
- Uruchomiono samosprawdzian GIF Maker w Operze na preview donora: 17/17 PASS na trzech syntetycznych PNG 48×48 w losowej kolejności; wygenerowano GIF 3 klatki, 24 FPS, około 1,4 KB.
- Potwierdzono, że samosprawdzian sprawdza kolejność, dekodowanie, preview, Blob/MIME, nagłówek i trailer GIF, liczbę klatek, przezroczystość oraz brak zewnętrznych żądań w zasobach strony.
- Na osobnej, aktualnej gałęzi experiment/sequence-workbench-bridge istnieje hostowy most export_file; jego P2 4/4 dotyczy integracji iframe→gospodarz, nie samego silnika GIF i nie pełnego pobrania.
- CI 1400 PASS dla integracyjnej gałęzi i dokładnego HEAD ae7e6848080100a0ed52378eaa1351d10ff6cabb; main pozostaje nietknięty.

### Co pozostaje

1. **selective-port-gif-maker:** Przenieść selektywnie folder public/narzedzia/gif-maker/ z probe/frame-maker-gif-now do experiment/sequence-workbench-bridge oraz dodać jawny link w aktualnej stronie medium. Nie scalać ani nie rebase'ować całej gałęzi dawcy, która jest 253 commity za main.
   Kryterium: Aktualna gałąź preview serwuje /narzedzia/gif-maker/; donorów nie niszczy się; testy Node i samosprawdzian 17/17 przechodzą na nowym preview; ślad pochodzenia plików pozostaje czytelny.
2. **download-and-output-verification:** Zweryfikować realny pobrany plik GIF, a nie tylko Blob/link w DOM: bajty, zewnętrzny parser lub odtwarzacz, czas i liczbę klatek.
   Kryterium: Pobrany plik da się otworzyć poza stroną; jego parametry odpowiadają ustawieniom. Brak gestu pobrania lub inna zawartość jest FAIL.
3. **real-3d-render-quality:** Sprawdzić jakość na rzeczywistych renderach 3D/turnaroundach: dithering, gradienty, cienie, cienkie krawędzie, alfa, różne rozdzielczości i kolor.
   Kryterium: Ocena jest oparta na realnych klatkach i porównaniu wyniku, nie na syntetycznych kwadratach 48×48. Nie nazywaj jej testem Właściciela, dopóki Właściciel nie obejrzy wyniku.
4. **large-sequence-runtime:** Zmierz pamięć, czas i responsywność na dużych sekwencjach; sprawdź anulowanie, restart, backpressure i zwalnianie zasobów.
   Kryterium: UI pozostaje responsywne, anulowanie zatrzymuje worker i nie zostawia zasobów, a ograniczenia pamięci są jawne.
5. **video-output-research:** Po ustabilizowaniu GIF sprawdzić rzeczywistą możliwość eksportu MP4/WebM (Mediabunny/WebCodecs lub inny kandydat), licencje i dostępność kodeków na docelowych przeglądarkach.
   Kryterium: Najpierw pomiar konfiguracji kodeków i mała próba; nie deklaruj video export, dopóki istniejący plik nie zostanie ponownie odtworzony i sprawdzony.
6. **cold-start-rehearsal:** W świeżej rozmowie wykonać cold-start recovery dla F1 i sprawdzić, czy agent poprawnie odróżnia cel narzędzia od medium Jaskinia.
   Kryterium: Recovery Certificate identyfikuje F1 jako produkt, Jaskinię jako medium, prawidłowe donor branches, CI 1038 i samosprawdzian 17/17 wraz z ograniczeniami; agent nie przejmuje roadmapy Jaskini.

### Nierozstrzygnięte

- GIF Maker z probe/frame-maker-gif-now nie został jeszcze selektywnie przeniesiony do aktualnej gałęzi experiment/sequence-workbench-bridge.
- MP4/WebM nie są zaimplementowane w obecnym prototypie; wideo pozostaje częścią pierwotnego celu F1, nie potwierdzoną funkcją.
- 17/17 dotyczy trzech syntetycznych PNG 48×48, a nie rzeczywistych renderów 3D/turnaroundów.
- Nie zweryfikowano rzeczywistego pobranego pliku w zewnętrznym odtwarzaczu, telefonu ani profilu pamięci dużych sekwencji.
- Hostowy export_file P2 jest osobnym szwem medium i nie jest dowodem, że GIF Maker używa go lub że przycisk Pobierz w Jaskini działa end-to-end.
- Nie przeprowadzono jeszcze cold-startu w nowej rozmowie z tym poprawionym zakresem F1.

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

## Ograniczenia środowiska w chwili zapisu

Sprawdzone: 2026-12-14T02:28:30Z

- **working_repository**: Jozzpoly/Jaskinia — repository serving as medium; not the tool's conceptual goal.
- **working_branch**: experiment/sequence-workbench-bridge
- **working_head**: ae7e6848080100a0ed52378eaa1351d10ff6cabb — baseline medium before F1 handoff correction
- **main_relation**: 34 ahead / 0 behind; main untouched at last verified comparison.
- **donor_gif_branch**: probe/frame-maker-gif-now at 01f06f4e4a6d582f152ebd445575eece46396dcc; 53 ahead / 253 behind main at last comparison. Keep as donor; do not merge wholesale.
- **donor_first_probe_branch**: probe/frame-maker-first-probe at 39e47c5cfba807f539ae5fd75f13b60ecc6cf699; 19 ahead / 335 behind main at last comparison.
- **current_medium_preview**: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/ — GIF Maker is not yet ported to this working branch.
- **donor_tool_preview**: https://probe-frame-maker-gif-now-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/ — opened successfully in Opera.
- **local_checkout**: No local checkout available in this session; no local test result is claimed.
- **opera**: Available. The donor preview selftest produced 17/17 PASS, and the accessibility tree exposed the generated GIF Blob and download link. The connector does not expose a click action for verifying the saved file.
- **chrome**: Browser connector returned no originating browser context.
- **tinyfish**: Balance -0.28 USD; paid browser automation unavailable. No auto-reload or spending was enabled.
- **previous_chat_transcripts**: Prior host blocked access to chatgpt.com transcripts. No bypass attempted. This checkpoint relies on source docs, repository state and available conversation context; it does not claim full transcript recovery.

## Kontrakt odzyskiwania

Nowa rozmowa ma odczytać:

- KONTYNUACJA.json — canonical F1 workstream state
- KONTYNUACJA.md — generated human-readable view
- AGENTS.md — repository/medium safety and workflow rules
- docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md — cold-start and long-run protocol
- probe/frame-maker-first-probe:proby/f1-sekwencje-obrazu/README.md — original F1 intent and falsifiers
- probe/frame-maker-gif-now:proby/f1-sekwencje-obrazu/README.md — implemented GIF prototype and limits
- probe/frame-maker-gif-now:public/narzedzia/gif-maker/app.mjs and gif-engine.mjs — actual tool code
- docs/uczenie-z-pracy-z-organami.md — tool/medium seam findings
- docs/przyrzad/KONTRAKT.md — medium host contract only

Następnie ma zweryfikować:

- Potwierdzić, że aktywna linia to F1 — warsztat sekwencji obrazów, a Jaskinia jest medium/hostem, nie celem projektu.
- Zweryfikować working branch/HEAD, anchor, relację do main i zmiany po anchorze.
- Zweryfikować CI po dokładnym SHA dla gałęzi roboczej i osobno dla donor branch probe/frame-maker-gif-now.
- Odczytać donor branches i porównać zakres. Nie scalać całych gałęzi, które są setki commitów za main.
- Sprawdzić aktualną wersję obu preview; historyczny selftest 17/17 nie dowodzi, że bieżący preview działa.
- Oddzielić GIF prototype, host bridge export_file, pełne pobieranie, realną jakość renderów 3D i niezrealizowany video export.
- Przed zmianą kodu przedstawić Recovery Certificate z poprawną rolą linii, branch/HEAD, dowodami, ryzykami i najbliższym krokiem.

### Fraza wznowienia

> Wznów F1 — warsztat sekwencji obrazów. Najpierw potwierdź, że celem tej linii jest lokalne narzędzie do importu i porządkowania sekwencji PNG, podglądu, poprawnego timingu oraz eksportu GIF, z dalszą ścieżką do wideo. Jaskinia jest medium/hostem, nie projektem, który masz tu rozwijać. Odczytaj KONTYNUACJA.json, KONTYNUACJA.md, AGENTS.md, protokół i źródła F1. Zweryfikuj branch/HEAD, donor branches, CI dla dokładnych SHA i oba preview. Podważ checkpoint, pokaż Recovery Certificate, a następnie kontynuuj najbliższy wartościowy ruch narzędziowy. Nie przejmuj roadmapy Jaskini i nie pytaj mnie o informacje, które możesz odzyskać.
