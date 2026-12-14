# KONTYNUACJA — F1: Warsztat sekwencji obrazów

> Ten widok jest generowany z KONTYNUACJA.json. Edytuj JSON, a następnie uruchom node tools/kontynuacja.mjs --render. CI sprawdza zgodność obu plików i spójność punktu wznowienia.

## Karta przekazania

- Run: `JASKINIA-F1-SIGNATURE-FIRST-IMPORT-20261214` (ACTIVE_WORK)
- Repozytorium medium: [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)
- Gałąź robocza: `experiment/sequence-workbench-bridge`
- Anchor stanu: `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`
- Baza: `main` @ `4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9`
- Zapisano: 2026-12-14T13:57:31.029Z

### Jawny zakres zmian po anchorze

- KONTYNUACJA.json
- KONTYNUACJA.md
- proby/f1-sekwencje-obrazu/README.md
- TYMCZASOWE.md
- docs/uczenie-z-pracy-z-organami.md
- docs/frame-maker-studio/PLAN_KAMPANII.md
- public/narzedzia/sekwencja/index.html
- public/narzedzia/gif-maker/sequence-names.mjs
- public/narzedzia/gif-maker/sequence-names.test.mjs
- public/narzedzia/gif-maker/guest.html

## Zakres tej linii

- ID: `F1-sekwencje-obrazu`
- Linia: Warsztat sekwencji obrazów
- Medium: **Jaskinia**
- Rola medium: Jaskinia jest medium/hostem: dostarcza adres, środowisko uruchomienia, wejścia/wyjścia i ewentualne mosty do narzędzi-gości. Ta linia nie rozwija Jaskini jako platformy ani nie przejmuje jej roadmapy.

## Cel F1 — warsztat sekwencji obrazów

Zbudować sprawny, lokalny warsztat, który zamienia rzeczywiste sekwencje obrazów — szczególnie rendery 3D i turnaroundy — w poprawnie uporządkowane, podglądane i taktowane animacje GIF, a następnie wideo. Ma zachować kontrolę nad niejednoznacznością, jakością obrazu, czasem i kosztami pamięci; nie może wymagać uploadu renderów.

**Odpowiedzialność linii:** Projektowanie, implementacja i weryfikacja lokalnego narzędzia, które przyjmuje wiele renderów/obrazów, rozpoznaje możliwe sekwencje, pozwala poprawić ich kolejność, podgląda animację według jawnego modelu czasu i eksportuje poprawnie taktowany GIF; docelowo także wideo.

**Model pracy:** Lokalne pliki → Materiał (format, dekodowanie i rodowód) → Sekwencja jako jawna rzecz robocza (grupy, numeracja, luki, ręczna kolejność) → Czas (FPS i tryb odtwarzania) → podgląd → wymienny eksporter (GIF dziś; APNG/sprite sheet/wideo później) → wynik z przepisem, który pozwala odtworzyć operację. Nie utożsamiaj sekwencji z GIF-em.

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
- Sekwencja klatek jest podstawową rzeczą roboczą; GIF jest jednym eksporterem, nie źródłem prawdy sekwencji.
- Rozdzielaj organy, gdy istnieje rzeczywisty kontrakt wejścia/wyjścia i sonda; nie buduj z góry uniwersalnego edytora nodów ani całego kernela emergencji.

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

- Faza: `sequence-manifest-v1; generated-guest-sync-pass; map-muse-organs`
- Status pracy: `ACTIVE`; status produktu: `SEQUENCE_PREVIEW_SELFTEST_PASS_P3; MANIFEST_V1; CI_1103_OF_1103_PASS; GENERATED_GUEST_BYTE_MATCH_PASS; MUSE_PRODUCTION_ORGANS_OBSERVED; MATERIAL_INPUT_NOT_TESTED; FULL_FACE_EXPORT_AND_OWNER_RENDER_PENDING`
- Cel: Doprowadzić F1 jako lokalny warsztat sekwencji do używalnego produktu. Import ma rozpoznawać rzeczywisty format z zawartości, nie z etykiet pliku. Generator i izolowany przepływ Blob są odtwarzalne i sprawdzone; dalej: synchronizacja produkcyjnego kod/1, realny turnaround i fizyczne pobranie, pomiar dużych sekwencji oraz wyodrębnienie Sekwencji jako najmniejszego reużywalnego organu wynikającego z użycia.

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
- Naprawiono generator: dodano ograniczony bundler ESM oparty na jawnej mapie modułów/ID, z kontrolą nierozpoznanych importów i nieprzetworzonego ESM.
- Generator emituje dokładnie jeden inline <script type="module">; zachowuje top-level await samosprawdzianu i CSP gościa z worker-src 'none', connect-src 'none', bez zewnętrznych skryptów/stylów i bez Workera.
- Test generatora porównuje wygenerowany HTML byte-for-byte z guest.html w repozytorium; sprawdza module script, brak import/export, brak Workerów i samowystarczalność.
- CI 49254899067 PASS dla exact SHA 3e0d3f67c678b0d0aa9dd0cfd5584eb6a815613c: node --test 1098/1098, strażnik drzewa, raport DROGI, diff DROGI i walidator ciągłości.
- Opera, preview gałęzi: samosprawdzian GIF Maker 17/17 PASS na trzech syntetycznych PNG 48×48; wynik 3 klatki, 24 FPS, około 1,4 KB.
- Opera, fixture /proby/gif-maker-gosc/: PASS przy sandbox allow-scripts allow-pointer-lock, bez allow-downloads i allow-same-origin; handshake hello/hi, dokładnie jeden Blob image/gif z nagłówkiem GIF89a i trailerem 0x3b, ACK gospodarza.
- Odczytano produkcyjne Miejsce: rekord gosc/1 GIF Maker istnieje (ID vtr3h5gm8bk8x7a4s6vemdyygt), ma deklarowany czasownik zloz-gif i kod SHA 6c8e55c2dc575358bc2debc748ada5f03b91a4615d55610d2d9fabeee5c116cb; produkcyjne /api/zdrowie zgłasza build z 14 XII 07:14:36Z.
- Usunięto filtr importu oparty o MIME i rozszerzenie. Każdy wybrany plik przechodzi kontrolę bajtowej sygnatury PNG przed createImageBitmap; błędne lub nie-PNG wejścia są widoczne jako nieprawidłowe, a nie po cichu pomijane.
- Usunięto accept=.png z selektorów plików/katalogów, ponieważ przeglądarkowy filtr uniemożliwiał wybór pliku PNG z nietypowym rozszerzeniem; opis UI wyjaśnia, że format jest sprawdzany po zawartości.
- Rozszerzono przeglądarkowy selftest: trzy syntetyczne PNG mają rozszerzenie .frame i MIME application/octet-stream. Nowy warunek mimeAndExtensionAgnostic sprawdza realny import, dekodowanie i zachowanie wszystkich 3 klatek.
- Dodano regresyjny test Node: prawdziwy PNG z ogólnym MIME i rozszerzeniem .frame przechodzi hasPngFileSignature; test generatora pilnuje obecności tej próby w gościu.
- GitHub Actions dla dokładnego SHA 9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda: node --test 1099/1099 PASS; strażnik drzewa PASS (1033 uwagi informacyjne przepuszczone); raport DROGI 29/29 i brak diffu DROGI PASS. Pierwsze uruchomienie zatrzymało się wyłącznie na walidatorze ciągłości, bo anchor nie obejmował pięciu nowych plików; checkpoint jest teraz przesunięty na ten SHA i uruchomi ponowne CI.
- Opera, preview gałęzi: przeglądarkowy samosprawdzian 18/18 PASS na trzech PNG o rozszerzeniu .frame i MIME application/octet-stream; GIF 3 klatki, 24 FPS, około 1,4 KB.
- Opera, fixture /proby/gif-maker-gosc/: PASS przy sandbox allow-scripts allow-pointer-lock, bez allow-downloads i allow-same-origin; hello/hi, poprawny Blob GIF89a, ACK gospodarza; gość zgłosił hostExportAcknowledged: OK.
- Pełne CI 49287951437 PASS dla exact checkpoint SHA 2053e6013e305111410495acf1759bafcca5295a: node --test 1099/1099, strażnik drzewa PASS, raport DROGI 29/29, brak diffu DROGI i walidator ciągłości PASS.
- Dodano standalone /narzedzia/sekwencja/ jako pierwszy widok korzystający z tego samego sequence-names.mjs co GIF Maker; implementacja w commit fba40ceb84ceaba3bafe8b80e0f3b06578702892. Pierwsze CI potwierdziło testy Node, strażnik i raport DROGI; walidator ciągłości wykrył tylko brak ujęcia nowego pliku w expected_changes. Test przeglądarkowy adresu preview zwrócił 404, więc runtime PASS nie jest potwierdzony.
- Opera na exact branch preview: /narzedzia/sekwencja/?selftest=1&rev=fba40ceb84ceaba3bafe8b80e0f3b06578702892 wyświetlił SELFTEST PASS. Cztery wejścia (turn_0001.png, turn_0002.png, turn_0004.png, notes.txt) dały jeden kandydat turn_{frame}.png, uporządkowane trzy klatki, wykrytą lukę 3 i jeden plik niedopasowany. To syntetyczny test organu, nie Owner acceptance.
- Bezpośrednia obserwacja produkcyjnych wysp w Operze: Sekwencja (kod c.d. rekordu fd1192da...) przyjęła nieuporządkowane nazwy i zwróciła posortowany kandydat turn_{frame}.png oraz unmatched notatka.txt; Czas (58817a8c...) dla 30 klatek/6 FPS/loop zwrócił indeksy 0–11. Oba interfejsy wykonują obliczenia. Wcześniejszy odczyt HTML opisywał tylko bazowy markup i pominął dynamiczny JS.
- Bezpośrednia obserwacja produkcyjnej wyspy Przepis (kod 75c9c389...): pola klatek/FPS/trybu i przycisk Zrób przepis generują JSON z listą klatek, FPS, trybem, pętlą, listą eksporterów i opisowym rodowodem. Test Przekaż gospodarzowi wykonany poza twarzą Jaskini zwrócił brak export_file, co jest oczekiwane dla top-level page bez nadrzędnego gospodarza; nie jest to dowód awarii hosta ani pełnej integracji.
- Produkcjonalny fixture /proby/export-file/ w Operze: 4/4 PASS — Blob 68 bajtów dotarł do callbacku gospodarza, ramka otrzymała ACK, rozszerzenie .html i aktywny MIME text/html zostały odrzucone. Gospodarz/kontrakt z PR #212 jest na main; pliki public/gospodarz-okna.mjs, twarz/jaskinia/52-przyrzady.js, public/jaskinia/jaskinia.js i docs/przyrzad/KONTRAKT.md mają identyczne blob SHA na main i gałęzi eksperymentalnej. Nie jest to jeszcze test całej twarzy z gościem Recipe.
- Rozstrzygnięcie architektoniczne: GIF Maker i nowa strona /narzedzia/sekwencja/ importują ten sam moduł ESM sequence-names.mjs w ramach preview branch. To potwierdza reużywalność kodu na poziomie statycznego modułu, nie RPC, wywołanie gościa przez gościa ani niezależnego drugiego celu użytkowego. Produkcyjna wyspa Sekwencja ma odrębny kod hashowany w Miejscu; nie ma dowodu, że jest to byte-for-byte ten sam moduł.
- CI run 49295691253 na commit 2b55424...: testy Node, strażnik drzewa i raport DROGI PASS; jedyna odmowa to KONTYNUACJA.md is stale. Powodem był ręcznie renderowany Markdown, który nie zachował dokładnego wcięcia używanego przez tools/kontynuacja.mjs. Widok jest teraz generowany według źródłowego renderera; należy ponowić CI.
- Dodano createSequenceManifest(inputs) do sequence-names.mjs. Funkcja tworzy wersjonowany JSON-safe dokument schema jaskinia.sequence-analysis v1; usuwa caller-owned input/File references, zachowuje sourceIndex w plikach/klatkach/unmatched i pozostawia ostrzeżenia/kandydatów/ambiguous. analyzeSequenceNames() zachowuje dotychczasowe referencje dla UI GIF Makera.
- Nowy widok /narzedzia/sekwencja/ korzysta już z createSequenceManifest(), a browser selftest na exact preview SHA 222b91a6fb09131e6a9ee356043c8400f337c3b7 przeszedł w Operze po zmianie importu. Dodano sequence-names.test.mjs z testami kolejności, luk, unmatched, JSON round-trip, zachowania referencji lokalnych i odrębnych katalogów; czwarty test sprawdza wieloznaczne interpretacje.
- Po rozszerzeniu sequence-names.mjs generator-test wskazał, że jednoplikowy guest.html jest artefaktem wygenerowanym i wymaga aktualizacji. Zaktualizowano wyłącznie osadzony blok bundlowanego modułu sequence-names, zachowując pozostałą zawartość. Commit 9f10157b0229bee5781dfea7770a0df1b534363f; pełna zgodność zostanie uznana dopiero po przejściu niezależnego testu generatora w CI.
- Najnowszy CI run 49299764157 dla SHA b118869773c17c3872c90adfbdcc9bf22ed193d7 zakończył się SUCCESS: 1103/1103 testów Node, generator guest artifact byte-for-byte PASS (test 89), tree guard PASS, DROGI bez diffu i KONTYNUACJA --check PASS.
- Świeży odczyt produkcyjnego Miejsca (akt 6387) wykazał nowy rekord Materiał (wyspa), id 8ky4kqpx14yj5s7x276c3fpm19, kod 387b20aee3b1db4d049693ca5fd68cbabe822fa1933b94dd6bdf22fa3bfe4e2d, opublikowany przez agent-muse-2 o 13:29:21Z. Opis deklaruje sygnaturowy import PNG i wyniki z rodowodem. Opera potwierdziła istnienie widoku/wyboru plików, ale nie przeprowadzono importu ani nie zobaczono wyniku; to obserwacja interfejsu, nie PASS funkcjonalny.
- Zmapowano roboczą hipotezę łańcucha zdolności: Materiał (przyjęcie i inspekcja źródeł) → Sekwencja (porządek i ostrzeżenia) → Czas (indeks klatki z czasu i trybu) → GIF Maker (transformacja/eksport) → Przepis (opis procesu). Wszystkie te elementy istnieją jako rekordy/strony albo kod, ale przekazanie danych między nimi pozostaje nieudowodnione.
- Dodano Wpis 011 do docs/uczenie-z-pracy-z-organami.md: rozdziela F1/GIF Maker, Studio R2, Jaskinia Materiały/Ruch, JURE, public/warsztat i zamrożone Feniks-Studio; potwierdza izolowany PASS R2 (CI 42878283069, 52/52 layout i 76/76 state); zapisuje krytyczną kolizję RigFrame vs AnimationFrame oraz szerokie kampanie Frame Maker Studio.
- Przeanalizowano JURE main, HEAD d971b8b...: owner-tested rigging baseline, wyraźny podział SOURCE/AUTHOR/EVALUATED, BIND-00 potwierdzający pojedyncze wiązanie i falsyfikujący singleton jako model finalny. JURE pozostaje osobnym projektem wstrzymanym przed następną fazą; nie wykonano w nim zmian.
- Sprawdzono nazwy TAKT/takt w dostępnych repozytoriach Jaskinia, Jozz-Cave-Workbench, JURE, FrameMatter-Lab, Jozz-Commons, Shared-Work-Medium-Lab i Feniks-Studio; nie znaleziono potwierdzonego repo/file/branch. Nie utożsamiać TAKT z Czas ani stoperem.

### Co pozostaje

1. **material-organ-verification**: Uruchomić Materiał jako osadzony gość i przetestować rzeczywiste pliki: poprawny PNG z rozszerzeniem .data i MIME application/octet-stream, fałszywy plik .png oraz zwykły PNG. Sprawdzić wynik z sygnaturą, MIME, wymiarami i pochodzeniem.
   Kryterium: Rzeczywista próba potwierdza akceptację/odrzucenie po bajtach, widoczne błędy i stabilny opis wyjścia. Ustalić, czy wynik jest rzeczywiście możliwy do przekazania Sekwencji, czy to tylko ekran.
2. **full-face-recipe-export**: Uruchomić Przepis wewnątrz pełnej twarzy Jaskini, potwierdzić że hi.umie zawiera export_file, nacisnąć Przekaż gospodarzowi i sprawdzić pojawienie się przycisku Pobierz w pasku gospodarza. Nie klikać Pobierz bez potrzeby.
   Kryterium: W pełnym oknie, nie w top-level guest page, host przyjmuje JSON Blob i pokazuje go w toolbarze; gość odbiera result ACK. Zachować rozróżnienie między testem fixture a testem pełnej twarzy.
3. **recipe-source-identity**: Połączyć przepis z jawnie wersjonowanym manifestem Sekwencji. Określić sposób rozpoznania/ponownego dostarczenia źródeł (hash, ścieżka, źródło-local ID lub artefakt) oraz brakujące parametry odtworzenia: timing, transformacje, kolor/alpha, exporter i wersję algorytmu.
   Kryterium: Nowa sesja potrafi zweryfikować i odtworzyć źródła lub jasno raportuje, czego nie posiada; recipe nie obiecuje reprodukowalności na podstawie samych nazw plików.
4. **second-consumer**: Zaprojektować minimalnego drugiego konsumenta analizatora z niezależnym celem; pierwsza hipoteza to contact sheet/storyboard dla turnaroundu, który porównuje ujęcia i orientacje bez eksportowania GIF-a. Zbudować dopiero po wykazaniu realnej użyteczności.
   Kryterium: Drugi konsument używa wspólnego modułu lub jawnego kontraktu bez kopiowania algorytmu, rozwiązuje inną czynność niż GIF Maker, ma własny test i nie wymaga ogólnego edytora nodów.
5. **guest-runtime-composition**: Zbadać, czy istnieje rzeczywisty mechanizm wywołania czasownika innego gościa albo wymiany typed payload przez gospodarza. Rozróżnić statyczne importy ESM, interfejsy samodzielnych wysp, host bridge export_file i RPC.
   Kryterium: Wskazany dokładny kod i wykonany test end-to-end albo jednoznaczny dowód braku RPC; żadna deklaracja czasownika w metadanych nie jest mylona z implementacją.
6. **owner-real-render**: Sprawdzić GIF Maker na rzeczywistym turnaroundzie 3D: import, prawdziwe pobranie z paska gospodarza, odtwarzanie pliku z dysku poza Jaskinią, dithering, gradienty, alpha i krawędzie. Potem telefon i profil dużej sekwencji.
   Kryterium: Rzeczywisty plik pobrany i odtworzony poprawnie, jawna ocena jakości oraz pomiar pamięci/czasu; bez uznawania syntetycznego selftestu za akceptację Właściciela.
7. **video-export-research**: Po zamknięciu kosztów GIF zbadać realną drogę MP4/WebM i alternatywne enkodery, z uwzględnieniem ograniczeń przeglądarek, kodeków i pamięci.
   Kryterium: Porównanie z aktualną obsługą przeglądarek i konkretnym profilem turnaroundu; decyzja oparta o wynik, nie o samą listę formatów.

### Nierozstrzygnięte

- Nie wykonano testu Przepis osadzonego w pełnej twarzy Jaskini; test samodzielnej karty nie ma hosta, więc brak export_file jest w tym kontekście oczekiwany. Automatyzacja pełnej twarzy nie wystartowała z powodu ujemnego salda TinyFish; nie wykonano interakcji.
- Nie wykonano fizycznego pobrania pliku z paska gospodarza na dysk ani odtworzenia pobranego pliku poza stroną.
- Nie przetestowano rzeczywistych renderów 3D/turnaroundu właściciela, telefonu ani jakości ditheringu na gradiencie/cieniu/krawędzi.
- Nie zmierzono pamięci i responsywności na dużych sekwencjach; gość koduje w głównym wątku z powodu worker-src 'none'.
- MP4/WebM nie są zaimplementowane.
- Nie wykazano wywołania czasownika jednego gościa z runtime drugiego gościa. export_file jest jednokierunkowym transferem Blob do paska gospodarza, nie trwałym zapisem w Miejscu ani wspólną pamięcią.
- Nie ma jeszcze drugiego niezależnego konsumenta o odrębnym celu użytkowym; nowa strona Sekwencja i GIF Maker współdzielą moduł, ale służą na razie analizie i eksportowi tej samej sekwencji.
- Manifest v1 przenosi strukturę kolejności, ostrzeżenia i referencje pozycyjne, lecz nie zawiera bajtów źródłowych ani gwarancji, że ścieżki będą rozwiązywalne na innym urządzeniu. Pełna reprodukowalność recipe pozostaje otwarta.
- Produkcjne wyspy Sekwencja i Czas działają w UI, ale nie ustalono, czy ich kod jest dokładnie współdzielony z branchowym sequence-names.mjs i playback.mjs.
- Brak Owner acceptance nowego branchowego widoku i brak rzeczywistej oceny F1 na materiałach właściciela.
- Niezależna kontrola generatora guest.html po zmianie shared sequence-names.mjs pozostaje w CI; do czasu PASS nie uznawać wbudowanego artefaktu za zsynchronizowany.
- Nowy organ Materiał jest opublikowany i ma interfejs wyboru plików, ale nie wykonano próby rzeczywistym PNG ani testu fałszywego .png; nie wiadomo jeszcze, czy jego wyjście można przekazać Sekwencji.
- Hipotetyczny pipeline Materiał → Sekwencja → Czas → GIF Maker → Przepis nie ma wykazanego end-to-end transferu danych; obecnie to oddzielne interfejsy/rekordy i współdzielony kod tylko w branchowym preview.
- Dokładna tożsamość i intencja linii TAKT pozostaje nieodzyskana w dostępnych repozytoriach; nie projektować jej na podstawie samej nazwy.
- Frame Maker Studio nie występuje jako jedno kanoniczne repozytorium lub branch. R2, JURE, Ruch i F1 są odrębnymi dawcami; brak decyzji o wspólnym produkcie i pierwszym źródle testowym.
- Studio R2 jest syntetycznym dowodem technicznym, nie Owner UX PASS; nie importowano jeszcze realnego modelu ani materiałów Właściciela.
- JURE wymaga nowej fazy projektu reprezentacji/assembly dla wielu jednoczesnych bindingów; BIND-00 singleton jest sfalsyfikowany. Dokładny glTF z testu nie znajduje się w repo.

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

### guest-bundle-ci-1098 — PASS / CI-current-branch
- SHA dowodu: `3e0d3f67c678b0d0aa9dd0cfd5584eb6a815613c`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T09:31:45Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49254899067
- Zakres:
  - node --test: 1098 tests, 1098 pass, 0 fail, 0 skipped.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md and git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success on this code commit before the checkpoint-only follow-up.
  - The added generator test verifies one inline ES-module script, no unresolved import/export, no Worker, no external scripts/styles and exact equality between generated and checked-in guest.html.
- Granice: CI proves repository tests and generated-artifact reproducibility for this SHA. It does not prove real-render quality, physical disk download or production Miejsce record parity.

### guest-selftest-preview-17 — PASS / P3-synthetic
- SHA dowodu: `3e0d3f67c678b0d0aa9dd0cfd5584eb6a815613c`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T09:31:30Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/guest?selftest=1&hosttest=1
- Zakres:
  - Opera loaded the updated generated guest directly from the current branch preview.
  - Browser selftest reported 17/17 PASS on three synthetic PNG files 48×48 imported out of order.
  - GIF output was image/gif, 3 frames, 24 FPS, approximately 1.4 KB; sequence detection, preview, GIF header/trailer, decoded first frame, transparency and resource timing checks passed.
- Granice: Standalone selftest was outside the sandbox (GUEST_MODE=false). It does not prove host bridge; that is recorded separately as P2. Synthetic files do not assess actual 3D render quality.

### guest-hosttest-opera-p2 — PASS / P2-preview-host-bridge
- SHA dowodu: `3e0d3f67c678b0d0aa9dd0cfd5584eb6a815613c`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T09:32:00Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/gif-maker-gosc/
- Zakres:
  - Opera fixture reported PASS with sandbox allow-scripts allow-pointer-lock, without allow-downloads and allow-same-origin.
  - The guest's hello was received; fixture returned hi with okno/2 and export_file.
  - Exactly one Blob was received; MIME was image/gif, bytes began GIF89a and ended with trailer 0x3b.
  - Host ACK was sent and received by the guest; fixture counted exactly one export request.
- Granice: Preview integration test on three synthetic 48×48 PNGs. It proves guest-to-host Blob transfer and ACK in this fixture, not production deployment, physical disk download, real 3D quality or Owner acceptance.

### signature-first-ci-code-1099 — PARTIAL_PASS / CI-code
- SHA dowodu: `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T12:35:53Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49287258821
- Zakres:
  - node --test: 1099 tests, 1099 pass, 0 fail, 0 skipped.
  - tools/straznik.mjs --tree HEAD: success; it emitted 1033 informational warnings, which the project guard explicitly permits.
  - tools/drogi.mjs --raport DROGI.md: all 29/29 documents reachable; git diff --exit-code DROGI.md: success.
  - The final tools/kontynuacja.mjs --check rejected five code files as uncheckpointed drift because the old anchor was still 3e0d3f67; the current checkpoint advances the anchor to this exact tested SHA.
- Granice: This run is not a full workflow PASS. All code/tests/guard/docs steps passed; only the stale handoff anchor failed. A new CI run is required after this checkpoint commit.

### signature-first-selftest-18 — PASS / P3-synthetic
- SHA dowodu: `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T12:35:00Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/guest?selftest=1&rev=9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda
- Zakres:
  - Opera loaded preview containing the exact source changes from this SHA.
  - Browser selftest reported 18/18 PASS on three synthetic PNGs, each named with .frame rather than .png and carrying MIME application/octet-stream.
  - Importer accepted and decoded all 3 files from their PNG byte signatures; sequence sorted correctly; output GIF was image/gif, 3 frames, 24 FPS, approximately 1.4 KB.
- Granice: Synthetic 48×48 PNGs. This validates the import gate and GIF selftest, not real render quality, phone behavior, large-memory behavior or physical disk download.

### signature-first-hosttest-p2 — PASS / P2-preview-host-bridge
- SHA dowodu: `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T12:36:00Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/gif-maker-gosc/?rev=9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda
- Zakres:
  - Opera fixture reported PASS with sandbox allow-scripts allow-pointer-lock, without allow-downloads and allow-same-origin.
  - Outer host received hello, returned hi with okno/2 and export_file, accepted one Blob whose MIME was image/gif and bytes began GIF89a and ended with trailer 0x3b, then sent ACK.
  - Guest selftest also reported hostExportAcknowledged: OK.
- Granice: Preview fixture with three synthetic images. Proves guest-to-host Blob transfer and ACK; it does not prove production parity, physical disk download or Owner acceptance.

### signature-first-full-ci-1099 — PASS / CI-full-checkpoint
- SHA dowodu: `2053e6013e305111410495acf1759bafcca5295a`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T12:39:18Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49287951437
- Zakres:
  - node --test: 1099 tests, 1099 pass, 0 fail, 0 skipped.
  - tools/straznik.mjs --tree HEAD: success; 1033 informational warnings were explicitly permitted.
  - tools/drogi.mjs --raport DROGI.md: all 29/29 documents reachable; git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success; anchor ancestry, expected doc-only changes, synchronized JSON/Markdown and clean working tree all passed.
- Granice: CI proves repository tests, guardrails and continuity. It does not prove real 3D render quality, phone behavior, large-sequence memory, production Miejsce parity or physical disk download.

### sequence-organ-selftest — PASS / P3-synthetic
- SHA dowodu: `fba40ceb84ceaba3bafe8b80e0f3b06578702892`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T13:33:13.965Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/sekwencja/?selftest=1&rev=fba40ceb84ceaba3bafe8b80e0f3b06578702892
- Zakres:
  - Opera screenshot on exact branch preview showed SELFTEST PASS.
  - Four inputs produced one ordered candidate with the expected missing index 3 and one unmatched notes.txt.
  - The same sequence-names.mjs source is imported by GIF Maker and the standalone Sequence page.
- Granice: Synthetic names only, not a file-content import test, not a second independent consumer, not a cross-guest RPC test and not Owner acceptance.

### production-export-file-fixture — PASS / P2-production-host-fixture
- SHA dowodu: `af252d030e5872bda1954457027de3f08046d40a`
- Ref dowodu: `main`
- Sprawdzono: 2026-12-14T13:33:13.965Z
- Źródło: https://jaskinia.jozzpoly.workers.dev/proby/export-file/
- Zakres:
  - Opera observed 4/4 PASS in the production Worker sandbox fixture.
  - A valid 68-byte Blob reached the host callback and the guest received an ACK.
  - The host rejected .html active extension and text/html active MIME.
- Granice: The fixture uses its own host implementation; it does not prove that the current full Jaskinia face sends export_file in hi.umie, that Recipe is embedded successfully, or that a user completed a physical disk download.

### sequence-manifest-v1-preview — PASS / P3-synthetic
- SHA dowodu: `222b91a6fb09131e6a9ee356043c8400f337c3b7`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T13:37:58.166Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/sekwencja/?selftest=1&rev=222b91a6fb09131e6a9ee356043c8400f337c3b7
- Zakres:
  - Opera screenshot showed SELFTEST PASS after the Sequence page imported createSequenceManifest().
  - One candidate was sorted from three frame names; gap 3 and unmatched notes.txt were reported.
- Granice: Synthetic filenames, not real PNG source bytes, not a second-purpose consumer, no full-face guest composition and no Owner acceptance.

### sequence-manifest-ci-pass — PASS / P1-CI
- SHA dowodu: `b118869773c17c3872c90adfbdcc9bf22ed193d7`
- Ref dowodu: `experiment/sequence-workbench-bridge`
- Sprawdzono: 2026-12-14T13:43:52.658Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49299764157
- Zakres:
  - Node test suite: 1103/1103 passed.
  - Checked-in one-file GIF Maker guest artifact reproduced byte-for-byte from current sources (generator test 89 PASS).
  - Tree guard and DROGI validation passed; DROGI had no generated diff.
  - KONTYNUACJA.md matched KONTYNUACJA.json according to the source continuity validator.
- Granice: CI is code/documentation evidence only. It does not test the current full Jaskinia face with Recipe or Material, real render quality, phone behavior, user disk download or Owner acceptance.

## Ograniczenia środowiska w chwili zapisu

Sprawdzone: 2026-12-14T13:57:31.029Z

- **working_repository**: Jozzpoly/Jaskinia — repository serving as medium; not the tool's conceptual goal.
- **working_branch**: experiment/sequence-workbench-bridge
- **working_head**: 9f10157b0229bee5781dfea7770a0df1b534363f (ostatni commit kodu i osadzonego guest.html); checkpoint dokumentacji został zaktualizowany po walidacji
- **main_relation**: 41 ahead / 0 behind before this checkpoint-only commit; main untouched.
- **donor_gif_branch**: probe/frame-maker-gif-now at 01f06f4e4a6d582f152ebd445575eece46396dcc; 53 ahead / 253 behind main at last comparison. Keep as donor; do not merge wholesale.
- **donor_first_probe_branch**: probe/frame-maker-first-probe at 39e47c5cfba807f539ae5fd75f13b60ecc6cf699; 19 ahead / 335 behind main at last comparison.
- **current_medium_preview**: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/ — opened after hardening; selftest 17/17 PASS on the current branch.
- **donor_tool_preview**: https://probe-frame-maker-gif-now-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/ — opened successfully in Opera.
- **local_checkout**: No local checkout available in this session; no local test result is claimed.
- **opera**: Connected Opera inspected current preview directly. Standalone selftest reports 18/18 including MIME/extension agnosticism. Sandboxed fixture independently reports PASS and guest reports hostExportAcknowledged: OK.
- **chrome**: Browser connector returned no originating browser context.
- **tinyfish**: Used only for static HTML/endpoint inspection; no dynamic PASS claim was based on it.
- **previous_chat_transcripts**: Prior host blocked access to chatgpt.com transcripts. No bypass attempted. This checkpoint relies on source docs, repository state and available conversation context; it does not claim full transcript recovery.
- **working_head_before_port**: 1e3e13fb70a82bce996981c65a4aa810a0829efc
- **f1_working_branch**: experiment/sequence-workbench-bridge
- **f1_anchor_before_guest**: f4543499fc8e17a14ce563ec3a0985d2132a1b48
- **production_main_merge**: af252d030e5872bda1954457027de3f08046d40a
- **production_host_export_status**: Merged and CI 1420 PASS; last production /api/zdrowie check still showed old Worker build (2026-12-13T22:03:43.877967Z), so live deployment is not confirmed.
- **miejsce_write_status**: Production API reports access:false and zmienneAccess:false in this session; no Miejsce write attempted.
- **branch_relation_to_main**: 47 ahead / 1 behind; feature branch remains diverged because main has an independent merge commit; main is untouched.
- **current_ci**: Run 49299764157 dla HEAD b118869773c17c3872c90adfbdcc9bf22ed193d7 zakończony SUCCESS: Node 1103/1103, test byte-for-byte guest artifact PASS, tree guard PASS, DROGI PASS / brak diffu, KONTYNUACJA --check PASS.
- **preview**: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/gif-maker-gosc/ — Opera fixture PASS; sandbox lacks allow-downloads and allow-same-origin; hello/hi, one valid GIF Blob and host ACK verified.
- **standalone_preview**: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/narzedzia/gif-maker/guest?selftest=1&rev=9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda — Opera selftest 18/18 PASS on 3 synthetic PNG 48×48 with .frame extension and application/octet-stream MIME; not an Owner quality test.
- **production**: Production /api/zdrowie last observed build id 05b1ee2c-c4e9-40e4-a1d4-ce4025e7, uploaded 2026-12-14T07:14:36.586383Z. Production Miejsce lists gosc/1 GIF Maker and code SHA 6c8e55c2..., but exact parity with current GitHub artifact is unverified.
- **place_write_access**: No Jaskinia/Miejsce write action is exposed in the connected tool set in this session. No access boundary was bypassed; production record was only read.
- **sequence_preview**: Opera, exact branch preview: /narzedzia/sekwencja/?selftest=1&rev=222b91a6fb09131e6a9ee356043c8400f337c3b7 wyświetlił SELFTEST PASS po przejściu widoku na createSequenceManifest(); 4 wejścia, 1 kandydat, luka 3, 1 unmatched.
- **production_islands**: Miejsce akt 6387: GIF Maker id vtr3... code c4d18a6b... v4; Przepis id q0h... code 75c9c389...; Materiał id 8ky... code 387b20ae... utworzony przez agent-muse-2 2026-12-14T13:29:21.795Z; Sekwencja id nm9... code fd1192da...; Czas id 5y... code 58817a8c...; no kod/1 records listed. Opera dynamic UI confirmed outputs in Sequence, Time and Recipe; Material only shows file picker and description, no import test.
- **host_export**: Main commit af252d030e5872bda1954457027de3f08046d40a (PR #212) implements export_file; host-related source blob SHAs in main and branch are identical. Production /proby/export-file/ fixture passed in Opera 4/4. Full-face test with embedded Recipe remains pending. /api/zdrowie last reported Worker build 05b1ee2c... uploaded 2026-12-14T07:14:36Z; not used alone as proof that an opened Jaskinia page has refreshed assets.
- **automation_limit**: TinyFish full-face automation request did not start because wallet balance was -0.28 USD; no click, file download or persistent change was performed. Opera was used only for direct read/screenshot and the fixture was allowed to run itself.
- **chain_hypothesis**: Materiał -> Sekwencja -> Czas -> GIF Maker -> Przepis. Hypothesis for a coherent image-sequence workflow, not implemented runtime orchestration. Known real link: branch GIF Maker + branch Sequence page share ESM sequence-names.mjs; export_file transfers Blob to host toolbar, not to another island.
- **studio_donor**: Jozzpoly/Jozz-Cave-Workbench branch experiment/browser-studio-r2-source-world-2026-11-10 HEAD 08d3599c624975529c8f0407d6a87c5b8cefa1c6; CI 42878283069 SUCCESS, native Jaskinia build + R2 source/world test + layout regressions 52/52 and state regressions 76/76. Experimental donor, do not merge into main; synthetic flame, no Owner assets.
- **jure**: Jozzpoly/Jozz-Universal-Rig-Editor main HEAD d971b8bef5dd7c65b78884b6b449e1f5ab0e7425. README/STATUS: owner-tested rigid RigElement/RigFrame foundation; separate SOURCE provenance, authored truth, representation binding, evaluated motion/runtime. BIND-00 proved one exact binding and falsified singleton as final model. Next design phase paused. Do not equate RigFrame with animation frame.
- **takt**: Search of accessible repo/file/branch references in Jaskinia, Jozz-Cave-Workbench, JURE, FrameMatter-Lab, Jozz-Commons, Shared-Work-Medium-Lab and Feniks-Studio found no confirmed TAKT line. Not the same as Czas by inference.
- **frame_maker_studio**: No canonical Frame Maker Studio repo/branch found. Current evidence donors: F1 PNG sequence/GIF; Studio R2 hand-authored pixel animation + separate live simulation; Jaskinia v6.4 Materiały/Ruch 3D kinematics; JURE practical rig workbench; public/warsztat is a catalogue surface. Feniks-Studio remains frozen by prior Owner direction.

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
