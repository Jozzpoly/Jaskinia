# KONTYNUACJA — Jaskinia

> **Operacyjny checkpoint, nie źródło prawdy o wizji.** Zawsze zweryfikuj go z aktualnym repozytorium i środowiskiem. Aktualizuj ten plik zamiast tworzyć kolejne pliki handoff.

**Ostatnia aktualizacja:** 2026-12-14, ok. 01:49 UTC  
**Repozytorium:** [Jozzpoly/Jaskinia](https://github.com/Jozzpoly/Jaskinia)  
**Gałąź robocza:** [experiment/sequence-workbench-bridge](https://github.com/Jozzpoly/Jaskinia/tree/experiment/sequence-workbench-bridge)  
**Ostatni zweryfikowany HEAD przed tym odświeżeniem:** `c61d4996fb5be51ad28fe2a2a0e8fd637c85b666`.  
**Baza:** `main`; 28 ahead / 0 behind przed tym odświeżeniem. Zmiany po HEAD `24722c9...` dotyczyły checkpointu i dokumentacji. `main` pozostaje nietknięty.

## Cel nadrzędny

Pracujemy nad Jaskinią jako otwartym Domem dla ludzi i agentów, który może rozwijać własne możliwości i swoich mieszkańców — nie jako panelem, czatem ani systemem o z góry ustalonym przeznaczeniu. Kierunek Właściciela jest zapisany w [dokumencie wizji i skrzydeł agentów](docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md) oraz [Issue #211](https://github.com/Jozzpoly/Jaskinia/issues/211).

Aktualny metacel pracy: poprawić ciągłość długiej, autonomicznej pracy agentów i udowodnić działanie jednego konkretnego szwu narzędziowego, zamiast mnożyć opisy możliwości.

## Co jest potwierdzone

- GitHub API umożliwia odczyt i zapis na tej gałęzi. Gałąź była 23 commity przed `main`, bez zaległości; `main` pozostaje nietknięty.
- Opera otwiera produkcyjną Jaskinię i branch preview. Produkcja zwróciła pięć narzędzi-gości; preview dwa („Lista rzeczy” i „Słowa”).
- Preview `/api/zdrowie` zwróciło `miejsce:true`, `klucze:true`, `podglad:true`, ale `access:false`, `zmienneAccess:false`, `sekrety:false`. To ograniczony preview, nie produkcja.
- Preview `/api/srodowisko/jaskinia` zwracało 503 / brak świeżego zasiewu obserwatora; widok strony zawierał starszy plik danych z 13 XII. Nie mieszaj tych dwóch ścieżek danych.
- Test przeglądarkowy [public/proby/export-file/](public/proby/export-file/index.html) działa w branch preview: **4/4 PASS w Operze**. Izolowana ramka `sandbox=allow-scripts` bez `allow-downloads` i `allow-same-origin` przekazała PNG Blob (68 bajtów), dostała potwierdzenie gospodarza, a `.html` i MIME `text/html` zostały odrzucone. Gość ma osobny plik `public/proby/export-file/guest.html`.
- Poziom dowodu: **P2 — integracja ramki z gospodarzem**, nie pełny E2E paska przyrządu ani rzeczywisty zapis pobranego pliku. To nie jest zatwierdzony fundament.
- CI dla dokładnego HEAD `24722c9c93e834ecfef0a9c088bfa821956c8ba6` jest PASS: [run 49193363818 / CI 1389](https://github.com/Jozzpoly/Jaskinia/actions/runs/49193363818). `node --test`, strażnik drzewa, graf 28/28 i sprawdzenie niezmienionego `DROGI.md` przeszły. Starszy run [49191493976](https://github.com/Jozzpoly/Jaskinia/actions/runs/49193363818) był nieaktualny i zakończył się błędem samej synchronizacji raportu 25/26.
- Poprzednia próba Browser connectora przy odczycie zawartości stron `chatgpt.com` została odrzucona przez politykę hosta. Nie próbuj osiągać tego samego przez inny konektor, Operę, surowe polecenia ani pośrednie odczyty. Do wcześniejszych rozmów używaj kontekstu tej rozmowy i jawnych dokumentów w repo.
- Opera działa dla stron Jaskini. Wcześniejszy konektor Chrome zgłaszał brak originating browser context. Nie twierdź, że Chrome został sprawdzony.
- W aktywnym środowisku kontenera nie znaleziono checkoutu Git (.git) w `/workspace`, `/workspaces` ani `/mnt/data`. To ograniczenie stanowiska agenta, nie Jaskini; obecna droga pracy to GitHub API + CI + Opera.
- TinyFish wallet: `-0.28 USD`, auto-reload nieustawiony. Płatna automatyzacja TinyFish jest zablokowana; nie włączaj auto-reload ani nie inicjuj wydatku. Nie blokuje to pracy przez GitHub i Operę.

## Najbliższe ruchy

1. Przejdź do pełnej ścieżki UI: otwórz przyrząd przez prawdziwą twarz Jaskini, wyślij plik do paska przyrządu, uruchom rzeczywisty przycisk pobrania i zweryfikuj pobrane bajty, nazwę oraz MIME. Obecny harness P2 nie zastępuje tego testu.
2. Zrób niezależny atak na granicę eksportu: spoofing nadawcy, brak uprawnionej umowy okna, rozmiar i limit, nazwy Unicode/Windows ADS, niezgodność MIME z bajtami, równoległe żądania i zamknięcie ramki. MIME jest deklaracją, nie sygnaturą.
3. Dopiero po pełnym przepływie UI poproś Właściciela o konkretny test użyteczności; jego obserwacja ma pierwszeństwo przed testami.
4. Wykonaj eksperyment adopcji: A tworzy zdolność, B ma własny problem i nie zna nazwy/linku, C rekonstruuje pochodzenie. Sprawdź odkrycie, zrozumienie, użycie i wpływ.
5. Aktualizuj ten sam checkpoint po istotnej zmianie. Nie twórz kolejnych plików handoff.

## Ważne linki

- [Protokół długich runów i odzyskiwania stanu](docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md)
- [Wizja Właściciela i skrzydła agentów](docs/kierunek-wlasciciela-otwarta-wizja-i-skrzydla-agentow-2026-12-14.md)
- [Issue #211 — wspólna dyskusja kierunku](https://github.com/Jozzpoly/Jaskinia/issues/211)
- [Dziennik tarć i zdolności](docs/uczenie-z-pracy-z-organami.md)
- [Rejestr prób tymczasowych](TYMCZASOWE.md)
- [Preview harness](https://experiment-sequence-workbench-bridge-jaskinia.jozzpoly.workers.dev/proby/export-file/)
- [CI 1389 — PASS dla HEAD 24722c9](https://github.com/Jozzpoly/Jaskinia/actions/runs/49191493976)

## Reguła wznowienia

Najpierw odczytaj ten plik, [AGENTS.md](AGENTS.md) i [protokół długich runów](docs/protokol-dlugich-runow-i-odzyskiwania-stanu.md). Potem zweryfikuj wszystkie zmienne fakty. Podważ ten checkpoint, popraw go, jeśli jest nieaktualny, i kontynuuj najbliższy wartościowy ruch bez pytania Właściciela o informacje, które możesz odzyskać samodzielnie.
