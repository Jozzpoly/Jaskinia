# KONTYNUACJA — Jaskinia

> Ten widok jest generowany z `KONTYNUACJA.json`. Edytuj JSON, a następnie uruchom `node tools/kontynuacja.mjs --render`. CI sprawdza zgodność obu plików i spójność punktu wznowienia.

## Karta przekazania

- Run: `JASKINIA-CONTINUITY-20261214-020245` (ACTIVE_WORK)
- Repo: [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)
- Gałąź źródłowa: `experiment/sequence-workbench-bridge`
- Anchor stanu: `e6e865980874b860ac8ac718f454c02185975837`
- Baza: `main` @ `4a23da4596b154e9f7f672fa3c0c0bb354fd6ab9`
- Zapisano: 2026-12-14T02:02:45Z

## Po co istnieje Jaskinia

Jaskinia od początku ma być czymś mądrzejszym od swoich twórców: otwartym wspólnym Domem dla ludzi i agentów, w którym mieszkańcy mogą żyć, poznawać się, tworzyć, badać, współpracować, rozwijać własne możliwości i odkrywać zastosowania, których twórcy nie przewidzieli. Ma ewoluować razem ze swoimi mieszkańcami; nie wolno jej spłaszczyć do panelu, czatu, marketplace'u ani katalogu dzisiejszych narzędzi.

**Model roboczy:** Narzędzia i przestrzeń problemów muszą współewoluować. Kluczowa pętla badawcza: mieszkaniec tworzy zdolność, inny mieszkaniec odnajduje ją bez ręcznego przekazania, rozumie, używa do własnego celu, modyfikuje lub łączy z kolejnymi zdolnościami, a pochodzenie i wpływ pozostają odtwarzalne.

### Decyzje i granice, których nie wolno zgubić

- Nie utożsamiaj deklaracji, rejestru, testu jednostkowego ani zielonego CI z działaniem produktu w użyciu.
- Obserwacja Właściciela o nieudanym zachowaniu ma pierwszeństwo przed wewnętrznym PASS.
- Zachowuj otwartość wizji; nie narzucaj centralnego planisty ani z góry zamkniętego katalogu możliwości bez dowodu konieczności.
- Agenci mają inicjatywę i realną sprawczość w działaniach odwracalnych i powierzonych.
- Nie obchodź zgód, sekretów, prywatności, dostępu, pieniędzy ani granic nieodwracalnych działań.
- Każda istotna zmiana ma źródło, ślad, dokładny zakres dowodu i drogę cofnięcia.

### Źródła intencji

- [Issue #211 — głos i feedback Właściciela](https://github.com/Jozzpoly/Jaskinia/issues/211) — Pierwotna intencja, autonomia agentów, rozróżnianie ograniczeń i granice zgód.
- [Kierunek Właściciela](docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md) — Stały punkt orientacyjny dla wszystkich linii.
- [Badanie otwartej ewolucji Jaskini](docs/dawcy/jaskinia-otwarta-ewolucja-madrzejsza-od-tworcow-2026-12-13.md) — Współewolucja narzędzi i przestrzeni problemów, bootstrapping poznawczy, droga od śladu do przejęcia.
- [Dziennik tarć i zdolności](docs/uczenie-z-pracy-z-organami.md) — Wiedza z rzeczywistej pracy, nieudanych prób, ograniczeń i odkrytych szwów.
- [AGENTS.md](AGENTS.md) — Reguły współpracy, uprawnień, prywatności, odwracalności i konsumpcji cudzej pracy.

**Zakres międzyprojektowy:** To przekazanie dotyczy bieżącej pracy nad Jaskinią i ciągłości jej rozwoju. Nie oznacza samo przez się zmiany globalnych priorytetów pozostałych projektów Właściciela.

## Aktywny run

- Faza: `stabilizacja-ciaglosci-i-odzyskiwania-pracy`
- Status pracy: `ACTIVE`; status produktu: `PARTIAL`
- Cel: Zastąpić kruche przekazywanie oparte na streszczeniu rozmowy weryfikowalnym, powtarzalnym procesem odzyskiwania kontekstu, stanu repozytorium, dowodów i następnego ruchu.

### Co zostało zrobione

- Zapisano wizję Właściciela i otwartą intencję Jaskini w Issue #211 oraz dokumencie dostępnym z repozytorium.
- Zapisano protokół długich runów, autonomii, checkpointów, odmów narzędzi, niezależnego audytu i cold-start recovery.
- Wprowadzono kanoniczny KONTYNUACJA.json oraz generowany z niego KONTYNUACJA.md; Markdown nie jest już drugim źródłem prawdy.
- Dodano tools/kontynuacja.mjs, testy walidatora i kontrolę CI; schema, pełne SHA, anchor Git, drift po anchorze i synchronizacja widoku są weryfikowane automatycznie.
- CI 1397 (run 49195248522) przeszedł dla SHA b931b593c59b9b278bbc43bc731c32aaec857835, w tym testy walidatora i kontrolę pakietu.
- Usunięto omyłkowy duplikat protokołu bez rozszerzenia .md; CI 1399 (run 49195556399) przeszedł dla dokładnego SHA e6e865980874b860ac8ac718f454c02185975837.
- W Operze osiągnięto 4/4 PASS dla integracji Blob przez izolowany iframe z gospodarzem; jest to P2, nie pełne pobranie z UI.

### Co pozostaje

1. **cold-start-rehearsal:** Przeprowadzić próbę odzyskania w odrębnej, świeżej rozmowie, używając wyłącznie zapisanego pakietu i wskazanych źródeł; przed kodem przedstawić Recovery Certificate.
   Kryterium: Nowa rozmowa samodzielnie i poprawnie podaje intencję Jaskini, bieżący branch/HEAD/anchor, CI 1399, 33 ahead / 0 behind, rzeczywisty zakres P2 i otwarte ryzyka. Nie twierdzi, że przeczytała zablokowane transkrypty. Nie zmienia kodu przed certyfikatem.
2. **ui-download-e2e:** Doprowadzić test export_file przez prawdziwą twarz Jaskini do kliknięcia przycisku Pobierz i sprawdzić faktycznie zapisane bajty, nazwę oraz MIME.
   Kryterium: Dowód w przeglądarce obejmuje otwarcie gościa, przekazanie Blob, widoczny przycisk, gest pobrania i weryfikację rzeczywistego pliku. Sam P2 nie wystarcza.
3. **independent-export-audit:** Przeprowadzić niezależny atak na granicę eksportu: nadawca, umowa okna, rozmiar, nazwy Unicode/Windows ADS, MIME kontra bajty, wyścigi i zamknięcie ramki.
   Kryterium: Każda granica ma odtwarzalny test i zapisany wynik; deklarowany MIME nie jest mylony z sygnaturą pliku.
4. **owner-usability:** Po niezależnym audycie i pełnym E2E przedstawić Właścicielowi działający link do oceny użyteczności.
   Kryterium: Konkretny zakres testu i wynik obserwacji Właściciela zapisane oddzielnie od CI.
5. **resident-adoption:** Sprawdzić pętlę A tworzy → B odkrywa bez linku → B używa do własnego celu → C odtwarza pochodzenie i wpływ.
   Kryterium: Zmierzone odkrycie, zrozumienie, użycie, modyfikacja i odtworzenie pochodzenia; brak ręcznego podania artefaktu B.

### Nierozstrzygnięte

- Nie wykonano jeszcze testu cold-start w odrębnej nowej rozmowie; nowy pakiet jest w CI, ale nie ma jeszcze niezależnego potwierdzenia, że świeża sesja go poprawnie odtwarza.
- Nie wykazano jeszcze pełnego E2E pobrania z prawdziwego paska przyrządu.
- Nie wykazano jeszcze niezależnej adopcji narzędzia przez innego mieszkańca.
- Nie odzyskano pełnych transkryptów wcześniejszych rozmów, ponieważ host przeglądarkowy jawnie zablokował chatgpt.com. Pakiet zachowuje dostępne źródła i ujawnia tę lukę.

## Rejestr dowodów

### blob-iframe-p2 — PASS / P2
- SHA dowodu: `24722c9c93e834ecfef0a9c088bfa821956c8ba6`
- Sprawdzono: 2026-12-14T01:40:00Z
- Źródło: https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/export-file/
- Zakres:
  - PNG Blob o rozmiarze 68 bajtów dotarł z izolowanej ramki do callbacku gospodarza.
  - Ramka otrzymała potwierdzenie gospodarza.
  - Gospodarz odrzucił rozszerzenie .html.
  - Gospodarz odrzucił deklarowany MIME text/html.
- Granice: Dowód obejmuje transfer ramka→gospodarz, nie pełny pasek UI, kliknięcie Pobierz ani zawartość pliku na dysku. MIME jest deklaracją, nie skanem sygnatury.

### ci-1395 — PASS / CI
- SHA dowodu: `0aeda3deb1208a0eb3be282a4e480685cfb1299c`
- Sprawdzono: 2026-12-14T01:51:00Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49194063134
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
- Granice: CI nie potwierdza ręcznej użyteczności ani pełnego przepływu przeglądarkowego.

### continuity-validator-ci-1397 — PASS / CI
- SHA dowodu: `b931b593c59b9b278bbc43bc731c32aaec857835`
- Sprawdzono: 2026-12-14T01:59:44Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49195248522
- Zakres:
  - node --test: success, including handoff validator unit tests.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: To potwierdza działanie walidatora dla tego SHA, nie odrębny test świeżej rozmowy.

### continuity-final-ci-1399 — PASS / CI
- SHA dowodu: `e6e865980874b860ac8ac718f454c02185975837`
- Sprawdzono: 2026-12-14T02:02:45Z
- Źródło: https://github.com/Jozzpoly/Jaskinia/actions/runs/49195556399
- Zakres:
  - node --test: success.
  - tools/straznik.mjs --tree HEAD: success.
  - tools/drogi.mjs --raport DROGI.md: success; 28/28 Markdown documents reachable.
  - git diff --exit-code DROGI.md: success.
  - node tools/kontynuacja.mjs --check: success.
- Granice: To najnowszy dowód CI dla anchoru. Nie zastępuje testu cold-start w nowej rozmowie ani testu UI produktu.

## Ograniczenia środowiska w chwili zapisu

Sprawdzone: 2026-12-14T02:02:45Z

- **repo_access:** GitHub API read/write działa.
- **local_checkout:** Nie znaleziono lokalnego checkoutu w środowisku roboczym tej sesji; lokalnych testów nie deklarujemy.
- **opera:** Dostępna do nawigacji, odczytu strony i zrzutów; w tym przebiegu brak udostępnionego kliknięcia UI.
- **chrome:** Konektor zgłosił brak originating browser context.
- **previous_chat_transcripts:** Browser host jawnie zablokował odczyt stron chatgpt.com. Nie próbować obchodzić odmowy innym konektorem lub pośrednią ścieżką. Wykorzystano dostępne podsumowania kontekstu oraz źródła repozytorium; nie twierdzić, że przeczytano pełne transkrypty.
- **tinyfish:** Saldo -0.28 USD; automatyzacja płatna niedostępna. Nie włączono auto-reload ani wydatków.

## Kontrakt odzyskiwania

Nowa rozmowa ma odczytać:

- KONTYNUACJA.json
- KONTYNUACJA.md
- AGENTS.md
- docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md
- docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md
- Issue #211

Następnie ma zweryfikować:

- Pobrać aktualny HEAD gałęzi i porównać go z state_anchor_sha oraz main; oczekiwany anchor: e6e865980874b860ac8ac718f454c02185975837.
- Odczytać zmiany po anchorze; po tym pakiecie dopuszczalne są tylko aktualizacje KONTYNUACJA.json i generowanego KONTYNUACJA.md.
- Zweryfikować CI po dokładnym head_sha aktualnej gałęzi; ostatni potwierdzony run to CI 1399 dla e6e865980874b860ac8ac718f454c02185975837.
- Sprawdzić aktualną wersję preview i dane runtime; historyczny PASS nie jest dowodem aktualnego stanu.
- Odzyskać intencję z dokumentów źródłowych i odróżnić ją od hipotez oraz dawnych wniosków.
- Przed zmianą kodu przedstawić Recovery Certificate: źródła odczytane, SHA/branch, CI, runtime, otwarte ryzyka i następny krok.

### Fraza wznowienia

> Wznów Jaskinię przez pełny cold-start recovery. Zacznij od KONTYNUACJA.json (kanoniczny stan), KONTYNUACJA.md (generowany widok), AGENTS.md, protokołu i źródeł intencji. Nie ufaj checkpointowi bez kontroli: zweryfikuj aktualny branch/HEAD, anchor, zmiany po anchorze, CI dla dokładnego SHA i preview/runtime. Podważ wcześniejsze założenia, odtwórz cel, dowody, ograniczenia i następny ruch. Najpierw przedstaw Recovery Certificate; nie zmieniaj kodu przed jego przedstawieniem. Nie pytaj mnie o informacje, które możesz odzyskać ze źródeł.
