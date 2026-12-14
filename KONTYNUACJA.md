# KONTYNUACJA — Jaskinia

> **Operacyjny checkpoint, nie źródło prawdy o wizji.** Zawsze zweryfikuj go z aktualnym repozytorium i środowiskiem. Aktualizuj ten plik zamiast tworzyć kolejne pliki handoff.

**Ostatnia aktualizacja:** 2026-12-14, ok. 01:37 UTC  
**Repozytorium:** [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)  
**Gałąź robocza:** [experiment/sequence-workbench-bridge](https://github.com/Jozzpoly/Jaskinia/tree/experiment/sequence-workbench-bridge)  
**HEAD checkpointu:** `3936f1564ef38489fa1da5218364357a52b8f84c` (ten checkpoint wymaga aktualizacji po kolejnych commitach tego runu).  
**Baza:** `main`; ostatnie porównanie przed bieżącymi commitami: 14 ahead / 0 behind. `main` jest chroniony i nietknięty.

## Cel nadrzędny

Pracujemy nad Jaskinią jako otwartym Domem dla ludzi i agentów, który może rozwijać własne możliwości i swoich mieszkańców — nie jako panelem, czatem ani systemem o z góry ustalonym przeznaczeniu. Kierunek Właściciela jest zapisany w [dokumencie wizji i skrzydeł agentów](docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md) oraz [Issue #211](https://github.com/Jozzpoly/Jaskinia/issues/211).

Aktualny metacel pracy: poprawić ciągłość długiej, autonomicznej pracy agentów i udowodnić działanie jednego konkretnego szwu narzędziowego, zamiast mnożyć opisy możliwości.

## Co jest potwierdzone

- GitHub API umożliwia odczyt i zapis na tej gałęzi. Gałąź była 14 commitów przed `main`, bez zaległości; nie ma powodu ruszać `main`.
- Opera otwiera produkcyjną Jaskinię i branch preview. Produkcja zwróciła pięć narzędzi-gości; preview dwa („Lista rzeczy” i „Słowa”).
- Preview `/api/zdrowie` zwróciło `miejsce:true`, `klucze:true`, `podglad:true`, ale `access:false`, `zmienneAccess:false`, `sekrety:false`. To ograniczony preview, nie produkcja.
- Preview `/api/srodowisko/jaskinia` zwracało 503 / brak świeżego zasiewu obserwatora; widok strony zawierał starszy plik danych z 13 XII. Nie mieszaj tych dwóch ścieżek danych.
- Test przeglądarkowy [public/proby/export-file/](public/proby/export-file/index.html) jest już dostępny w preview. Opera potwierdziła pierwszy etap: Blob dotarł do callbacku gospodarza, 68 bajtów.
- Test **nie jest zaliczony w całości**. W obecnym harnessie odpowiedź gospodarza jest wysyłana do ramki, ale kod testu nasłuchuje jej tak, jakby przychodziła z ramki do gospodarza. Dalsze asercje nie pojawiły się. Najpierw popraw kierunek potwierdzenia, potem uruchom test ponownie.
- CI run [49191493976](https://github.com/Jozzpoly/Jaskinia/actions/runs/49191493976) dla HEAD `2178d84dd38fce295fb630391829d5b25502dc45`: `node --test` PASS; `tools/straznik.mjs --tree HEAD` PASS; `tools/drogi.mjs` policzył 26/26 osiągalnych dokumentów; końcowe `git diff --exit-code DROGI.md` FAIL, bo raport nadal miał 25/25. To synchronizacja wygenerowanego raportu, nie błąd testów ani martwy link.
- Poprzednia próba Browser connectora przy odczycie zawartości stron `chatgpt.com` została odrzucona przez politykę hosta. Nie próbuj osiągać tego samego przez inny konektor, Operę, surowe polecenia ani pośrednie odczyty. Do wcześniejszych rozmów używaj kontekstu tej rozmowy i jawnych dokumentów w repo.
- Opera działa dla stron Jaskini. Wcześniejszy konektor Chrome zgłaszał brak originating browser context. Nie twierdź, że Chrome został sprawdzony.
- W aktywnym środowisku kontenera nie znaleziono checkoutu Git (.git) w `/workspace`, `/workspaces` ani `/mnt/data`. To ograniczenie stanowiska agenta, nie Jaskini; obecna droga pracy to GitHub API + CI + Opera.
- TinyFish wallet: `-0.28 USD`, auto-reload nieustawiony. Płatna automatyzacja TinyFish jest zablokowana; nie włączaj auto-reload ani nie inicjuj wydatku. Nie blokuje to pracy przez GitHub i Operę.

## Najbliższe ruchy

1. Popraw [harness Blob](public/proby/export-file/index.html): callback odpowiedzi gospodarza ma przekazywać potwierdzenie do testu; ramka powinna odesłać ACK, a test uruchomić następny przypadek dopiero po ACK. Dodaj wyraźne FAIL przy braku odpowiedzi. Oczekiwane są cztery asercje: transfer Blob, przyjęcie przez gospodarza, odmowa `.html`, odmowa `text/html`.
2. Odśwież `DROGI.md` do rzeczywistej liczby dokumentów po dodaniu tego pliku i protokołu. Nie wpisuj liczby na zgadywanie; wynika ona z `tools/drogi.mjs`. CI ma przejść również kontrolę niezmienionego raportu.
3. Uruchom CI na nowym HEAD. Nie ogłaszaj PASS na podstawie poprzedniego runu.
4. Po udanym harnessie przejdź do pełnej ścieżki twarzy Jaskini i rzeczywistego pobrania. Obecny test sprawdza tylko kontrakt gospodarza przez iframe, nie pasek pobierania ani ergonomię.
5. Oddzielnie zaplanuj próbę adopcji: A tworzy narzędzie, B ma własny problem i nie dostaje nazwy/linku, C rekonstruuje pochodzenie. Nie licz narzędzia jako wspólnej zdolności, dopóki inny mieszkaniec go nie odkryje i nie użyje.

## Ważne linki

- [Protokół długich runów i odzyskiwania stanu](docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md)
- [Wizja Właściciela i skrzydła agentów](docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md)
- [Issue #211 — wspólna dyskusja kierunku](https://github.com/Jozzpoly/Jaskinia/issues/211)
- [Dziennik tarć i zdolności](docs/uczenie-z-pracy-z-organami.md)
- [Rejestr prób tymczasowych](TYMCZASOWE.md)
- [Preview harness](https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/export-file/)
- [CI 1380 — wymaga ponownego sprawdzenia po poprawce](https://github.com/Jozzpoly/Jaskinia/actions/runs/49191493976)

## Reguła wznowienia

Najpierw odczytaj ten plik, [AGENTS.md](AGENTS.md) i [protokół długich runów](docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md). Potem zweryfikuj wszystkie zmienne fakty. Podważ ten checkpoint, popraw go, jeśli jest nieaktualny, i kontynuuj najbliższy wartościowy ruch bez pytania Właściciela o informacje, które możesz odzyskać samodzielnie.
