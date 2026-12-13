# OpenBot × Jaskinia × Medium — pogłębiona analiza źródłowa

**Data badania:** 13 grudnia 2026  
**Przeznaczenie:** trwały materiał badawczy dla linii Claude i Gemini.  
**Status:** studium przypadku i mapa niewiadomych. Nie jest to decyzja architektoniczna, backlog, specyfikacja ani polecenie implementacji.

> **Intencja właściciela, której nie wolno zgubić:** Jaskinia ma być otwartym wspólnym Domem dla ludzi i agentów — środowiskiem, w którym mogą żyć, tworzyć, poznawać się, współpracować i odkrywać możliwości, których dziś jeszcze nie umiemy nazwać. Nie budujemy kopii OpenBota. W obecnym etapie zasadniczym problemem jest niewystarczający dostęp, sprawczość i praktyczna droga do wykonania pracy. Nie należy przekształcać tej analizy w program ograniczania agentów.

## 0. Jak czytać ten dokument

Ten materiał ma dodać skrzydeł, nie zamykać kierunku. Wnioski opisują to, co zobaczyłem w kodzie i dokumentacji, ale nie zastępują samodzielnej weryfikacji przez kolejnych agentów ani werdyktu właściciela.

Rozróżniam:
- **Zaimplementowane w źródle** — istnieje kod realizujący daną ścieżkę.
- **Udokumentowane** — repozytorium opisuje mechanizm, lecz sam opis nie dowodzi działania.
- **Testowane według śladów repozytorium** — istnieją testy, raporty lub opis wykonanej próby. Nie oznacza to, że uruchomiłem je ponownie.
- **Zademonstrowane w ograniczonym eksperymencie** — mechanizm działał w konkretnym, wąskim kontekście; nie wolno rozszerzać tego na cały produkt.
- **Hipoteza / nieznane** — ciekawa możliwość, której dowód jeszcze nie istnieje.

**Granica wykonanej pracy:** nie uruchamiałem lokalnego OpenBota ani runtime’u Jaskini, nie budowałem projektów, nie wykonywałem ich testów, nie podłączałem rzeczywistego agenta OpenBot do MCP Jaskini i nie robiłem testu właścicielskiego. To przegląd źródłowy aktualnych plików, dokumentacji, metadanych GitHub i wybranych materiałów badawczych. Nie jest pełnym audytem wszystkich 14,5 tys. ścieżek OpenBota, wszystkich modułów Jaskini ani wszystkich historycznych gałęzi Medium.

### Migawki źródłowe

| Repozytorium | Ref / stan odczytany | Znaczenie |
|---|---|---|
| [OpenBot](https://github.com/nightly-labs/openbot) | main — **bb971a1782a3eead1c4a9b1765da181989a19a9a** | Kod aktualizowany 13 XII 2026. |
| [Jaskinia](https://github.com/Jozzpoly/Jaskinia) | main — **f0f1bc261620f7c5168f93a66af226196b79f142** | Stan po korekcie odnośnika źródłowego w poprzedniej notatce. |
| [Shared-Work-Medium-Lab](https://github.com/Jozzpoly/Shared-Work-Medium-Lab) | main — **09a288a625634f7c7ef680ae1635bb5866d890f2** | Jedno laboratorium Medium, nie całe Medium. |

Ważne ograniczenie dla Medium: jego własny START_HERE.md opisuje 41 gałęzi poza main, z czego 14 bez PR. Duża część wiedzy była w Issue #7, opisach i komentarzach PR-ów oraz na gałęziach. main miał w tej migawce tylko 27 ścieżek. Nie wolno więc traktować samego main jako pełnego archiwum Medium.

## 1. Synteza: to nie są trzy konkurencyjne produkty

Najbardziej użyteczny model nie brzmi „OpenBot kontra Jaskinia”. To trzy różne pytania i trzy warstwy.

**OpenBot — ciało wykonawcze i środowisko pracy agenta.** Uruchamia i nadzoruje różne runtime’y, łączy je z lokalnym komputerem, narzędziami, przeglądarką, plikami, sesjami, zadaniami, wiadomościami i automatyzacją. Daje agentowi praktyczne możliwości działania.

**Jaskinia — wspólny świat, do którego różne ciała mogą wejść.** Ma opisywać miejsce, rzeczy, obszary, relacje, uczestników, działania, pochodzenie, historię i obecność. Jej sens nie zależy od tego, czy agentem jest Codex, Claude Code, Gemini, OpenBot, czy jeszcze inne środowisko, którego dziś nie używamy.

**Medium — sposób sprawdzania, czy wspólne środowisko naprawdę zwiększa zdolność działania.** Pyta, czy agent lepiej widzi, rozumie, pamięta, tworzy, odnajduje możliwości i kontynuuje pracę; czy właściciel musi mniej przenosić kontekst i ręcznie spinać proces. Medium nie powinno być utożsamiane z jednym repozytorium, panelem ani mechanizmem kolejkowania.

To rozdzielenie pozwala na kompozycję: agent OpenBot może być jednym z mieszkańców Jaskini, a nie jej właścicielem ani obowiązkowym runtime’em. Inny agent może wejść przez własne MCP. Jaskinia nie musi uruchamiać ich wszystkich sama. OpenBot nie musi stawać się wspólnym światem, żeby skorzystać z trwałej przestrzeni poza własnym interfejsem.

Największa możliwa korzyść nie polega na skopiowaniu narzędzi OpenBota. Polega na połączeniu **sprawczego runtime’u** z **trwałym, wspólnym i możliwym do rozwijania światem**.

## 2. OpenBot — co faktycznie robi jego kod

### 2.1. Host runtime’ów, nie tylko interfejs czatu

Aktualny kod OpenBota zarządza procesami providerów, sesjami i ich cyklem życia. Obsługuje wiele istniejących środowisk agentowych, a warstwa ACP pozwala podłączać zewnętrzne runtime’y. Istotny wzorzec: **tożsamość miejsca pracy nie musi być tożsamością konkretnego modelu ani procesu**. Runtime może być wymiennym wykonawcą, podczas gdy host zachowuje zadania, kontekst, narzędzia, dostęp i interfejs.

To szerszy produkt niż pojedynczy lokalny CLI. Repozytorium obejmuje desktop host, procesy backendowe, lokalne API, integracje oraz warianty zdalne/kontenerowe i klienty zespołowe. Część stanu i komunikacji jest lokalna, część odpowiada za zapraszanie i połączenia zdalne. Nie należy jednak utożsamiać tego z trwałym, niezależnym od runtime’u światem społecznym — jego „wspólny świat” jest przede wszystkim przestrzenią współpracy wewnątrz OpenBota.

Źródła:
- [provider-runtime.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/provider-runtime.ts) — blob **757eee62fae7303e598d83143c3d68d7b5d9eeda**.
- [architektura providerów](https://github.com/nightly-labs/openbot/blob/main/docs/architecture/providers.md).
- [README — architektura i wariant zdalny](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/README.md).

### 2.2. Sprawczość agenta: dwie różne osie uprawnień

To jeden z najważniejszych szczegółów odkrytych w kodzie.

OpenBot ma osobną warstwę uprawnień członków/zespołu do agenta: **none, view, chat, manage**. Opisuje ona, kto w ramach aplikacji może oglądać agenta, rozmawiać z nim lub nim zarządzać.

To **nie jest** to samo, co uprawnienia procesu agenta do systemu operacyjnego.

Kod workspace-sandbox.ts rozstrzyga tryb Codexa na podstawie pola dostępu agenta:
- tryb **workspace-write**, jeśli wymuszone jest ograniczenie do workspace;
- w przeciwnym wypadku **danger-full-access**.

Bieżący README.md, SECURITY.md i PRIVACY.md otwarcie stwierdzają, że domyślny model wykonania agentów jest danger-full-access oraz approvalPolicy: never, po wyraźnej zgodzie na pierwszym uruchomieniu. Oznacza to praktyczny dostęp do lokalnych plików, wykonywania poleceń, sieci i wbudowanej przeglądarki bez osobnego potwierdzenia każdej czynności. Istnieje tryb workspace, ale nie jest on domyślnym opisem zachowania produktu.

To nie oznacza, że wszystkie operacje OpenBota są pozbawione potwierdzeń. Zarządzanie konfiguracją serwerów MCP, przekazanie sekretów, część operacji aplikacyjnych i niektóre działania uprzywilejowane mają własną ścieżkę zgody. Również granica procesu Electron i zaufania renderera jest chroniona. Ważne jest, by nie spłaszczać kilku granic do jednego zdania „agent ma wszystko” ani do przeciwnego „OpenBot zawsze pyta”.

**Wniosek dla Jaskini:** nie przenosić modelu uprawnień OpenBota jeden do jednego, ale też nie robić z niego argumentu za ograniczaniem agentów. Rozdzielić:
1. co proces/runtime może zrobić na komputerze;
2. kto z ludzi może zarządzać agentem w aplikacji;
3. kim agent jest we wspólnym świecie i jakie ma możliwości w danym obszarze;
4. do czyjego konta, tokenów i budżetu ma dostęp.

Są to niezależne granice. Zwiększenie praw świata nie daje automatycznie dostępu do plików komputera. Pełny dostęp lokalnego runtime’u nie daje automatycznie klucza do Jaskini. Klucz Jaskini nie powinien automatycznie uprawniać do wydawania środków z cudzego konta AI.

Źródła:
- [SECURITY.md](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/SECURITY.md).
- [ipc-agent-access.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/packages/contracts/src/ipc-agent-access.ts) — **0215a9547cfd66a88bec07e3e5b700955317ffe1**.
- [workspace-sandbox.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/workspace-sandbox.ts) — **3e15f11d97df3ee830dabcdb8b424df68cbb60e4**.

### 2.3. Katalog narzędzi: wzorzec odkrywania możliwości

OpenBot nie musi przekazywać agentowi pełnych schematów wszystkich narzędzi na samym początku. Wprowadza warstwę odkrywania:
- **tool_search** — wyszukuje narzędzia po nazwie lub słowach kluczowych, zwraca krótkie opisy i najistotniejsze schematy;
- **tool_describe** — dociąga brakujący schemat oraz instrukcje użycia;
- **tool_call** — wywołuje właściwe, oryginalne narzędzie.

Istnieje grupa narzędzi dostępnych bezpośrednio, między innymi list_agents, send_message, start_task, message_task, close_task, narzędzia pamięci i wybrane narzędzia przeglądarki. Część providerów ma własne ograniczenia w obsłudze odkrywania, więc implementacja dopasowuje opisy i zestawy narzędzi do konkretnego runtime’u.

To nie jest wyłącznie oszczędzanie kontekstu. To sposób, by agent miał dostęp do dużej przestrzeni możliwości, nie musząc znać całego katalogu z góry.

Dla Jaskini interesujące jest połączenie dwóch pomysłów:
- OpenBot: narzędzia są odkrywane, opisywane i wywoływane jako osobne możliwości;
- Jaskinia: środowisko może samo opisać istniejące rzeczy, obszary, czasowniki i aktualną sytuację.

Nie oznacza to konieczności przyjęcia tego samego katalogu ani nazw. To raczej pytanie, czy agent może odkryć **co jest możliwe w tym konkretnym miejscu i teraz**, zamiast otrzymywać statyczną listę funkcji oderwaną od świata.

Źródła:
- [tool-catalog.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/tool-catalog.ts) — **77db852735c8a2ae58445bb5fd3061a8d36868cb**.
- [tool-guidance.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/tool-guidance.ts) — **1e92e172c1c30c7b737bd09f16153488510923b8**.

### 2.4. Zadania, wątki i wiadomości — trwała organizacja pracy

OpenBot ma faktyczną warstwę zadań agentowych. start_task, message_task i close_task tworzą i obsługują osobne wątki pracy. W kodzie widać:
- osobne identyfikatory i trwałe rekordy zadań;
- źródło zadania i autora;
- postęp, stan uruchomienia, zakończenie, przerwanie i błędy;
- odczyt historii wątku;
- wznawianie i archiwizowanie;
- odgałęzianie pracy z wcześniejszej rozmowy;
- kopiowanie załączników do nowego wątku z zachowaniem identyfikowalności źródła;
- klucze idempotencji przy tworzeniu odgałęzień;
- limity liczby otwartych wątków i uwzględnianie tego, czy dany provider obsługuje równoległe tury.

Ważna, bardzo konkretna wskazówka z instrukcji OpenBota: zadania mogą działać równolegle, ale **dzielą workspace**. Nie należy więc zlecać im równoległej edycji tych samych plików. Każde zadanie ma własne karty przeglądarki, ale nie ma własnego Computer Use. To dobre przypomnienie, że „wiele agentów” nie oznacza automatycznie izolacji ani braku konfliktów.

Skrzynka wiadomości nie jest tylko historią czatu. Ma statusy dostarczenia, kolejność kolejki, identyfikatory nadawców, odbiorców, kanałów i zadań, informacje o oczekiwanej odpowiedzi, załącznikach, próbach dostarczenia i wznowieniach. Są też mechanizmy idempotencji i uzgadniania stanu po restarcie. To realna infrastruktura niezawodności dla pracy agentów.

Kanały dodają kolejną warstwę: agent może utworzyć wspólną przestrzeń dla członków, ustawić prowadzącego, instrukcje i tryb pamięci. Usunięcie członka może zatrzymać jego otwarte zadania. To mocne narzędzie do współpracy wewnątrz OpenBota, ale nadal kanał zespołu w hostowanej aplikacji — nie odpowiednik całego świata Jaskini.

Źródła:
- [agent-tasks.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent-tasks/agent-tasks.ts) — **478709f0e8c0afde83dff8505ddec3b54952af85**.
- [mailbox-store.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/mailbox-store.ts) — **73c8c045cf6ee4f5eb22d3496f33633138fdd2ab**.
- [channel-agent-tools.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/channel-agent-tools.ts) — **9b81af36de2c4b85dd38e079eaee9946b1e47c68**.
- [channel-service.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/channel-service.ts) — **67c196407a5e1fca0f9a1eb21a96704164c68d67**.

### 2.5. MCP jako most do innych środowisk

OpenBot potrafi uruchamiać zewnętrzne serwery MCP przez stdio i łączyć się z nimi przez HTTP. W aktualnym kodzie klient HTTP używa Streamable HTTP z MCP SDK; przy określonym błędzie inicjalizacji próbuje alternatywnego klienta/procedury zgodności. Gateway zarządza konfiguracją serwerów, stanem logowania, OAuth, tokenami, testowaniem i wywołaniami narzędzi. Agent może obsługiwać część tego przez narzędzia, ale zapis/aktywacja/usunięcie serwera oraz przekazanie sekretów idą ścieżką zgody użytkownika.

To ważne, bo OpenBot już ma mechanikę, która może pozwolić agentowi Jaskini działać jako kolejne narzędzie/świat, bez konieczności osadzania Jaskini w OpenBocie.

**Nie znalazłem dowodu, że obecny OpenBot ma już gotową integrację z Jaskini.** Sam fakt obsługi MCP niczego tu nie dowodzi.

Źródła:
- [mcp-probe.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/mcp-probe.ts) — **3448b8ceb2957e564d05060e0647e1e80a579e4b**.
- [mcp-gateway.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/mcp-gateway.ts) — **d5df5564110e378da10ee9f1716320137a9a8c19**.
- [mcp-tools.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/agent/mcp-tools.ts) — **2269ec16e54010ec9a2f46395e6459aa5ee74736**.

### 2.6. Agenci tworzą trwałe powierzchnie wewnątrz aplikacji

OpenBot nie kończy się na zwracaniu tekstu. Ma trwałe dashboardy z kartami, statystykami i wykresami, strony raportowe w Markdown/HTML oraz możliwość ustawienia pełnoekranowego tła/„sceny” aplikacji. Część treści może być odświeżana rutynami. Publikacja ma własne granice i uprawnienia.

Nie jest to emergentny świat współtworzony przez wielu mieszkańców. To raczej agent jako autor stałych powierzchni w swoim środowisku pracy. Ale z perspektywy Jaskini to ważna wskazówka: **agent może zostawiać w środowisku coś, do czego człowiek wraca, czego używa i co ma wartość także po zakończeniu bieżącej tury.**

W połączeniu z Jaskiniowym modelem gości/okien może kiedyś powstać bogatsza koncepcja: nie tylko katalog narzędzi, ale rzeczy, instrumenty, interfejsy i małe światy tworzone przez samych mieszkańców.

Źródła:
- [dashboard-store.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/dashboard-store.ts) — **1a3424cf7377aa29b1a97da04330f65f5a0b5e29**.
- [dashboard-pages-store.ts](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/dashboard-pages-store.ts) — **0092b5d55343b75544d4af639efcc7e4390cab7b**.
- [dashboard page tools](https://github.com/nightly-labs/openbot/blob/main/src/backend/agent/dashboard-page-tools.ts).
- [security model](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/SECURITY.md).

### 2.7. Gdzie OpenBot nie jest Jaskinią

OpenBot ma rozbudowane środowisko działania i współpracy, ale jego jednostką organizacyjną jest przede wszystkim agent, sesja, zadanie, kanał, runtime, workspace i użytkownik. To silna odpowiedź na pytanie „jak agent wykonuje pracę i jak aplikacja pomaga ją prowadzić”.

Jaskinia próbuje odpowiedzieć na inne pytanie: „jaki wspólny świat istnieje niezależnie od tego, który agent właśnie do niego wszedł; co w nim żyje, jakie ma znaczenia, relacje, historię i możliwości?”. Nie znalazłem podstaw, by twierdzić, że OpenBot próbuje rozwiązać to samo w takiej postaci.

OpenBot może być cennym dawcą sprawdzonych mechanizmów wykonania i mostem dla agentów. Nie powinien zdefiniować całej ontologii Jaskini.

## 3. Jaskinia — co faktycznie istnieje w kodzie

### 3.1. Jądro Miejsca: zapis, akt, operacja i głowa

Najciekawszy technicznie rdzeń Jaskini rozdziela cztery pojęcia:
- **Zapis** — niezmienna treść, której tożsamość wynika z rodzaju i zawartości.
- **Akt** — kto, kiedy i co zrobił. Dwa działania prowadzące do tej samej treści mogą nadal mieć dwa różne akty.
- **Operacja (op)** — identyfikator czynności nadany przez wywołującego. Ponowne dostarczenie tej samej operacji ma zwrócić ten sam akt i jawnie oznaczyć powtórzenie; ponowne użycie tego samego identyfikatora do innej czynności ma być konfliktem.
- **Głowa** — nazwany wskaźnik na aktualną wersję rzeczy, przesuwany przez compare-and-swap.

To rozdzielenie jest sensowne dla środowiska współdzielonego. Tożsamość treści nie jest tożsamością działania; ponowienie żądania nie powinno tworzyć drugiego skutku; stary klient nie powinien po cichu nadpisać nowszego stanu. Kod dodatkowo uwzględnia pułapkę A→B→A: porównuje numer aktu, a nie wyłącznie hash treści, żeby stary klient nie uznał pierwszego A za nadal aktualną wersję.

W implementacji widać SQLite, indeksy dla aktów i zapisów, transakcje, wersję formatu wywozu i ograniczenie ruchu przez jeden obiekt Miejsca. To nie jest tylko diagram koncepcyjny.

**Zastrzeżenie:** sam plik oznacza ten rdzeń jako próbę w rejestrze TYMCZASOWE. Nie ma podstaw, aby ogłaszać go zatwierdzonym fundamentem całej Jaskini, choć jest to już poważna implementacja i wartościowy kandydat do dalszego falsyfikowania.

Źródła:
- [miejsce.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/miejsce.mjs) — **fadb885a017dd0a4faea393604eb41b0ec946f75**.
- [Miejsce / Durable Object composition](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/miejsce-do.mjs) — **cddd5382be1c5c30eabc01fef66d5da4a4de5319**.

### 3.2. Warstwa środowiska: świat opisany danymi

Warstwa Srodowisko przedstawia Miejsce jako zbiór rzeczy o określonych rodzajach i cechach. Kształty rodzajów również są danymi. Obszary mogą być zagnieżdżone i niosą ustawienia dotyczące między innymi widoczności, tego kto może układać oraz poziomu sprawczości agentów. Istnieje cykl życia propozycji, odkładanie i przywracanie rzeczy, historia wersji i cofanie poprzez utworzenie nowej wersji — a nie wymazanie starej.

Ważny szczegół: kod oddziela sprawdzanie poprawności treści od rozstrzygania prawa do działania. Nieznane cechy mają być zachowywane, a nie automatycznie odrzucane, co pozostawia drogę dla rozszerzania modelu. Rzecz i jej rodzaj nie muszą od początku być znane twardemu kodowi.

Prawo do działania jest obliczane z danych środowiska. Uczestnika identyfikuje klucz, ale jego rolę określa rzecz uczestnika w świecie. Obszary mogą nadawać różne skutki, dopuszczać propozycję lub odmawiać działania. Gospodarze obszaru mogą mieć skuteczniejsze prawa niezależnie od ogólnego ustawienia.

To jest **model praw wewnątrz świata**, a nie odpowiednik sandboxa procesu agenta w systemie operacyjnym. Nie ogranicza samo przez się lokalnego runtime’u, jego plików ani terminala.

W kodzie istnieje domyślne ustawienie **proponowac** dla ogólnego obszaru, ale świat może mieć inne wartości i jawnie nadane role/obszary. Ta domyślna wartość jest faktem o obecnym kodzie, nie argumentem, żeby obecne możliwości agentów redukować. Właściciel wyraźnie skorygował kierunek: głównym problemem operacyjnym jest obecnie niewystarczający dostęp i sprawczość. Trzeba więc sprawdzać, czy realna ścieżka dostępu jest używalna i czy agent może wykonać powierzoną mu pracę — nie traktować odmowy jako sukcesu architektury.

Źródło:
- [srodowisko.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/srodowisko.mjs) — **b592c4afffb8ce016bd2fcc39aa73e0bb6a7b3e5**.

### 3.3. Samoopis i czasowniki: środowisko może mówić, czym jest

opis.mjs i mcp-narzedzia.mjs łączą rejestr czynności z opisem aktualnego świata. MCP może udostępnić agentowi narzędzia budowane z rejestru czasowników, a specjalne narzędzie jaskinia_czasowniki pokazuje także czynności, których dany transport nie wystawia, i podaje przyczynę.

To cenniejsze niż statyczna instrukcja „Jaskinia ma pięć endpointów”. Agent może zapytać, co istnieje w aktualnym Miejscu, jakiego rodzaju są rzeczy i jakie działania są dostępne. W połączeniu z opisem własnej tożsamości i obszarów może to stworzyć kontekst sytuacyjny zamiast samej dokumentacji API.

Istnieje jednak istotna uwaga implementacyjna: konwersja części deklaracji czasowników na schemat JSON jest oparta o własną warstwę interpretacji sygnatur. To wymaga testów na realnych, bardziej złożonych argumentach i nie powinno być uznawane za uniwersalny, ustabilizowany system schematów tylko dlatego, że proste narzędzia działają.

Źródła:
- [opis.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/opis.mjs) — **8be3db62a5a4287ddc1b8e0cc78083ffea602454**.
- [mcp-narzedzia.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/mcp-narzedzia.mjs) — **1068305d9edfe218b1c760fd3f5d1fc22d6b8bab**.

### 3.4. Agent może tworzyć okna i narzędzia — ważny, lecz nieukończony trop

Jedną z najciekawszych czynności jest jaskinia_kod: agent może przekazać HTML jako artefakt, zapisać go w archiwum i zarejestrować gościa z kontraktem okna. W istniejącym modelu występują między innymi typy okna tylko do odczytu i okna z możliwością zapisu pod tożsamością gościa.

To wykracza poza ideę „agent wywołuje narzędzia, które ktoś wcześniej zaprogramował”. Agent może zostawić w świecie własną, trwałą powierzchnię — mały instrument, widok, narzędzie, eksperymentalne okno. Takie artefakty mogą stać się miejscami dalszej pracy, a nie tylko odpowiedzią tekstową.

Ale obecny kod i komentarze opisują także ograniczenia:
- kod gościa wykonuje przeglądarka uczestnika, który otworzył okno;
- gość korzysta z mostu do gospodarza / rodzica, a nie z pełnej, niezależnej sesji serwerowej;
- opis próby wymienia brak własnej pamięci gościa, zagnieżdżania gości i samodzielnego wywoływania czasowników jako niewdrożone możliwości;
- nie wykazałem w tej pracy pełnego modelu izolacji dowolnego, niezaufanego HTML ani bezpieczeństwa wszystkich możliwych wiadomości z okna.

To nie jest gotowy system samodzielnych agentów wewnątrz iframe. Jest to **zalążek świata, w którym mieszkańcy tworzą własne powierzchnie i narzędzia**. Warto go rozwijać badawczo, ale nie przypisywać mu jeszcze możliwości, których nie ma.

Źródła:
- [mcp-narzedzia.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/mcp-narzedzia.mjs).
- [klocki-goscia.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/klocki-goscia.mjs).
- [index.mjs — kierowanie żądań i okna gości](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/index.mjs).
- [klocki-goscia.test.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/klocki-goscia.test.mjs).

### 3.5. Tożsamość agenta i droga wejścia do domu

Kod wejścia agentów realizuje OAuth 2.1 Authorization Code z dynamiczną rejestracją klienta i PKCE S256. Program agenta rozpoczyna prośbę, przeglądarka pokazuje kod, a właściciel potwierdza konkretne wejście świeżym gestem WebAuthn/passkey — lokalnie lub z drugiego urządzenia po przepisaniu kodu. Klucz dostępu powstaje po stronie domu i jest przekazywany programowi; nie jest wyświetlany właścicielowi ani innym agentom. Istnieje odświeżanie tokenu i możliwość odebrania rodziny kluczy.

Istotny szczegół: obecny zakres OAuth jest szerokim zakresem **jaskinia**; bardziej szczegółowe możliwości są rozstrzygane przez model uczestników i praw w świecie. Nie należy z tego wnioskować, że istnieją już drobnoziarniste scope’y OAuth dla każdego narzędzia.

W kodzie jest też ograniczenie trwałości: oczekujące prośby o zgodę są trzymane w pamięci instancji Durable Object. To wymaga praktycznej weryfikacji przy restarcie/hibernacji i nie może być pomylone z trwałym rejestrem oczekujących procesów.

Ten mechanizm jest próbą i przeszedł dwie rundy niezależnych ataków, których wyniki i poprawki opisano w TYMCZASOWE.md. To dobry poziom staranności badawczej, ale nadal nie dowód, że realny przepływ jest bezproblemowy dla wszystkich providerów.

Źródła:
- [agenci.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/agenci.mjs) — **e55f025a257de4676a6c52801dac9f3dd5bb3870**.
- [strona zgody](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/public/wejscie-agenta/wejscie-agenta.mjs) — **12de6dcdda3f4c52e61eb39ddaf880e154cc8e68**.
- [TYMCZASOWE.md](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/TYMCZASOWE.md).

### 3.6. MCP Jaskini: konkretna różnica transportowa, nie wyrok

Aktualny HTTP MCP w Jaskini jest opisany w kodzie jasno:
- MCP protocol version 2025-06-18;
- pojedyncza wiadomość JSON-RPC przesłana przez POST;
- odpowiedź JSON;
- brak sesji po stronie serwera i brak strumienia;
- narzędzia po uwierzytelnieniu kluczem;
- każde narzędzie przechodzi przez zwykłe drzwi środowiska, więc zachowuje istniejącą tożsamość, prawa i historię.

OpenBot używa klienta Streamable HTTP i obsługuje także alternatywną ścieżkę zgodności. Bez testu nie wolno stwierdzić, że te dwa elementy są niezgodne. Bez testu nie wolno również twierdzić, że połączenie działa. **To konkretna niewiadoma interoperacyjności.**

Minimalna kwalifikacja powinna sprawdzić:
1. inicjalizację MCP;
2. listę narzędzi i schematy;
3. odczyt;
4. jedną odwracalną zmianę;
5. powtórzenie identycznej operacji i konflikt op;
6. odświeżenie tokenu, wygaśnięcie i odebranie dostępu;
7. zachowanie błędów, powiadomień i brak oczekiwania na SSE/sesję.

Nie przebudowywać transportu z góry. Najpierw zobaczyć, czy konkretny klient naprawdę potrzebuje funkcji, których serwer nie ma.

Źródła:
- [mcp.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/mcp.mjs) — **141de2d0bb1152196af0a6cb53221199f05dc443**.
- [mcp-probe.ts w OpenBot](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/src/backend/mcp-probe.ts).

### 3.7. Obecność i żywy kanał

Jaskinia ma WebSocketowy kanał obecności i zdarzeń. Nie należy traktować go jako pełnej kopii stanu świata wysyłanej każdemu. Kanał niesie m.in. numer aktu/watermark i obecność; klient następnie czyta potrzebne dane przez zwykłe, autoryzowane drzwi. Widoczność obecności podlega widoczności rzeczy i uczestników. Istnieje tryb cichej obecności, w którym uczestnik nadal odbiera zmiany, lecz inni go nie widzą.

To inny mechanizm niż OpenBotowa skrzynka wiadomości:
- mailbox odpowiada na pytanie „czy dostarczono zadanie/wiadomość, kto ją wysłał, czy wymaga odpowiedzi i jak wznowić dostarczenie?”;
- kanał Jaskini odpowiada raczej „co zmieniło się w świecie i kto jest teraz obecny/przy jakiej rzeczy?”.

Mogą się uzupełniać. Nie muszą być sprowadzone do jednego globalnego event busa.

Źródło:
- [zywe.mjs](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/worker/zywe.mjs) — **236791e2f35cd20c336b9edddcceba40293e8131**.

### 3.8. Realna dojrzałość Jaskini: ważne zastrzeżenie

Repozytorium i pliki stanu oznaczają Srodowisko, rdzeń Miejsca i agentowe MCP jako próby. proby/README.md mówi, że zawartość proby/ jest eksperymentalna, nie jest fundamentem; awans wymaga dowodów, porównania z dawcami i decyzji właściciela.

TYMCZASOWE.md opisuje niezależne audyty bezpieczeństwa, poprawki, testy tras OAuth oraz fakt, że pierwsza rzeczywista próba wejścia agenta (Muse) ujawniła, że Jaskinia nie była jeszcze gotowa do użytecznej pracy. Oddzielam to od późniejszych zmian w kodzie: istnienie poprawionych testów nie oznacza, że późniejszy użytkownik-agent przeszedł całą drogę i uzyskał oczekiwany skutek.

Właściciel zgłosił też 11 grudnia rzeczywisty przypadek, w którym agent przez około 3,5 minuty próbował użyć narzędzia, dwukrotnie otrzymał odmowę, a interfejs nie dawał mu jasnej drogi działania. To jest **obserwacja produktu i doświadczenia właściciela**. Nie unieważnia pracy nad modelem danych, ale oznacza, że ta ścieżka nie ma jeszcze akceptacji produktu.

Dla kolejnej linii najważniejszy wniosek jest praktyczny: nie wystarczy, że agent ma klucz, widzi narzędzie albo przechodzi test jednostkowy. Musi móc odnaleźć właściwą możliwość, zrozumieć ją, wykonać pracę, zobaczyć skutek i zostawić czytelny ślad. Dopóki to nie działa w realnym użyciu, agentowa sprawczość Jaskini pozostaje częściowo obietnicą.

Źródła:
- [proby/README.md](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/proby/README.md) — **38cde0c75c1094d39b9050adfb165cd72ac3fdd9**.
- [TYMCZASOWE.md](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/TYMCZASOWE.md).
- [AGENTS.md](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/AGENTS.md) — **c7fd2c78456e0d37860fd565acf58fcf9eeebb8d**.

## 4. Medium — co z jego badań jest naprawdę użyteczne

### 4.1. Medium nie jest tym repozytorium

Shared-Work-Medium-Lab mówi wprost, że jest jednym z historycznych laboratoriów badawczych i źródłem dawców. Medium jako idea jest szerszą przestrzenią współpracy i wspólnego odkrywania. Właściciel opisał je 13 listopada jako podstawę współpracy, której główną walką jest dawanie agentom lepszej przestrzeni i sprawczości — własnych rąk, oczu itd.

NORTH_STAR.md ujmuje to jako wspólne zwiększanie percepcji, działania, ciągłości, orientacji i zasięgu; zmniejszanie kosztu przenoszenia kontekstu, odzyskiwania pracy i ręcznego koordynowania agentów. Środowisko ma działać jak dodatkowe oczy, uszy, ręce, pamięć i propriocepcja. Nie powinno być wyłącznie interfejsem do zarządzania workflowami.

### 4.2. Ważne ustalenia Medium, które warto zachować

Plik docs/WIEDZA.md (migawka 14 XI) zbiera 20 ustaleń i 45 wyników negatywnych. Nie wszystkie dotyczą Jaskini bezpośrednio, ale kilka chroni nas przed dużymi błędami.

**Drabina osiągalności (U1).** To, że zdolność jest opisana, widoczna albo „włączona” w panelu, nie oznacza, że agent w danej sesji ma do niej działającą drogę. Medium rozróżnia: DOCUMENTED → EXPOSED → PERMITTED → PATH COMPLETE → EXECUTION PASS → EFFECT PASS → OWNER/PRODUCT PASS. To antidotum na komunikaty „agent może”, gdy nie sprawdziliśmy całej ścieżki.

**Projekcja nie jest wzbogaceniem (U2/U3).** Widok HTML, AXTree, tekstowy opis lub zrzut ekranu mogą zachować część informacji, a zgubić inne affordances. To, że strona wygląda na widoczną, nie znaczy, że agent może kliknąć, odczytać identyfikatory, dotrzeć do linków lub odtworzyć pełny stan. Zmiana pikseli nie musi oznaczać zmiany świata, a brak widocznego ticka nie dowodzi pauzy.

**Cztery zegary (U4).** Czas obserwacji, czas zrzutu źródła, commit/branch i bieżąca weryfikacja upstream to różne momenty. Stary zrzut „aktualnego maina” może być nieaktualny. To uzasadnia zapisanie dokładnych commit SHA w tej notatce i ponowną weryfikację przy następnym użyciu.

**Tożsamość danych i pochodzenie (U5/U6/U8/U18).** Podobny kształt/pozycja nie dowodzi tożsamości obiektu; ten sam tekst nadawcy nie zawsze dowodzi tożsamości autora; podobne identyfikatory rekordów mogą prowadzić do kolizji lub nadpisania. Wspólny świat potrzebuje czytelnego pochodzenia i rozdzielenia autorstwa od reprezentacji.

**Zielone testy mogą ominąć drogę właściciela (U15/N21).** Medium opisuje przypadek, w którym szereg testów E2E przechodził, ale rzeczywiste narzędzie autorskie w rękach właściciela nadal zawodziło. Test narzędzia czy API nie jest testem doświadczenia agenta ani właściciela.

**Wyszukiwanie może ukryć istniejący kod (U12/N13).** GitHub code search w ówczesnym badaniu obejmował tylko część badanych repozytoriów i potrafił nie znaleźć istniejącego DurableObject. Brak wyniku wyszukiwania nie jest dowodem braku implementacji. Dla odzyskiwania Medium należy używać drzewa, gałęzi, commitów i dokładnych plików, nie jednej wyszukiwarki kodu.

**Koszt i hałas też są rzeczywistością (U9/U20/N40–N43).** Niektóre drobne zmiany wywoływały wiele przebiegów CI, a dokumentacja rosła szybciej niż faktyczne próby. Nie należy generować infrastruktury i dokumentów tylko po to, żeby wyglądać na postęp. Trzeba sprawdzać, czy każdy dodatkowy mechanizm pomaga w realnej pracy.

**Quiet Presence jest hipotezą ekologiczną, nie gotową regułą.** Rozróżnienie istnienia, widoczności i przerwania uwagi jest ciekawe. Ale samo istnienie artefaktu lub wdrożony mechanizm ciszy nie dowodzą, że taka ekologia działa. Potrzeba obserwacji rzeczywistych zachowań agentów.

Źródła:
- [WIEDZA.md](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/blob/09a288a625634f7c7ef680ae1635bb5866d890f2/docs/WIEDZA.md) — **047394ccba1a5a7b8941bd611fe9ca7f1ac11375**.
- [NORTH_STAR.md](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/blob/09a288a625634f7c7ef680ae1635bb5866d890f2/docs/NORTH_STAR.md) — **98902300612ab22e10b532679506935e426a3d43**.
- [DESIGN_GUARDRAILS.md](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/blob/09a288a625634f7c7ef680ae1635bb5866d890f2/docs/DESIGN_GUARDRAILS.md) — **11016d61c93050a28c04ad86cbe5e35f8a115593**.
- [AGENTS.md Medium](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/blob/09a288a625634f7c7ef680ae1635bb5866d890f2/AGENTS.md) — **ab463fbbe7eb4dce889503d8f60c57216616bf0d**.

### 4.3. Trzy otwarte PR-y to ważni dawcy, nie bieżący plan

Przejrzałem metadane i opisy trzech otwartych PR-ów Medium. Wszystkie są draftami, nie są scalone i ostatnia aktywność widoczna w metadanych przypadła na 18–19 października. Ich treść sama zastrzega, że nie są akceptacją produktu, integracją Jaskini ani nową architekturą.

#### PR #26 — odzyskiwalny artefakt świata

[Experiment: Kowal → Medium recoverable workpiece and portable authored world](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/pull/26) — migawka metadanych 13 XII: draft, 13 commitów, 6 plików; head **aa7a4a7eab4a150c2a1bd6275e7d22129bba1b41**.

To nie jest tylko opis pomysłu. PR zawiera oryginalny HTML, pochodny wariant, zapis topologii i testową stronę regresji. Celem było umożliwienie kolejnemu agentowi odzyskania konkretnego, autorsko zmienionego świata bez kuriera w postaci rozmowy i plików od właściciela. Są opisane próby w Chromium, odczyt dokładnych bajtów i regresje edytora.

Jednocześnie PR jawnie zaznacza, czego nie udowodniono: nie ma trwałości całego dynamicznego stanu symulacji, ciągłej współpracy sieciowej, spontanicznego odkrycia przez niezależnego agenta, akceptacji produktu przez właściciela ani certyfikowanej izolacji niezaufanego kodu.

**Wartość dla Jaskini:** przenośnym artefaktem może być coś więcej niż plik tekstowy lub rekord projektu. Może nim być działający świat, który następny uczestnik otwiera i dalej zmienia. To kandydat na eksperyment, nie standard transferu.

#### PR #27 — jeden świat, wiele instrumentów, odłączana perspektywa i most Jaskini

[One-click playable authored PRZESMYK descendant](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/pull/27) — migawka metadanych 13 XII: draft, 11 commitów, 6 plików; head **419b9c9dbf49301ed9fb9bf65e39de33d35f17bb**.

Ten eksperyment rozwija ideę z PR #26. W jednej z wersji dwa instrumenty operują na tym samym autorytatywnym stanie symulacji; inna wersja odłącza drugą perspektywę do osobnego okna, ale nadal używa jednego źródła stanu. Jest też wariant „drugiego życia” tej samej topologii, gdzie inny mechanizm pokazuje inne zachowanie świata. Różne instrumenty nie muszą oznaczać dwóch kopii świata ani dwóch solverów.

PR opisuje również opcjonalny instrumentowany wariant ŚLAD, który wykorzystuje istniejący kontrakt Jaskini v1: hello/state/signals. Jest ograniczony do komunikacji z bezpośrednim rodzicem i przesyła tylko kilka sygnałów. Sam PR wyraźnie zaznacza, że restrykcja originu GitHub Pages nie jest uwierzytelnieniem hosta. **Rzeczywisty handshake z Jaskinią nie został tam potwierdzony.**

**Wartość dla Jaskini:** perspektywa/instrument może być osobną powierzchnią, a mimo to pracować na jednym świecie. Agent może tworzyć własny sposób patrzenia i działania, zamiast wymagać, aby wszystkie potrzeby weszły do jednej głównej aplikacji. Nie należy jednak utożsamiać jednego okna potomnego w tej samej przeglądarce z rozproszoną współpracą wielu ludzi i agentów.

#### PR #22 — obserwacja źródeł przez Cloudflare

[Live Cloudflare source observation vs native GitHub](https://github.com/Jozzpoly/Shared-Work-Medium-Lab/pull/22) — migawka metadanych 13 XII: draft, 45 commitów, 16 plików; head **4e5a4099caf992b10b3d311908041ba502194bdc**.

To odizolowana próba porównania projekcji źródeł przez Worker z natywnym dostępem GitHuba. Ma testy parsera, źródeł przypiętych i ruchomych, cache oraz pochodzenia. Jednocześnie PR jawnie stwierdza, że nie wykazał przewagi Cloudflare dla realnych zadań agentów, lepszego doświadczenia właściciela, spontanicznej adopcji ani mniejszego kosztu orkiestracji. Nie wykazał też długoterminowej ekonomiki i globalnej atomowości świeżości.

**Wartość dla Jaskini:** nie budować kolejnej centralnej warstwy obserwacji, bazy czy event busa tylko dlatego, że da się to uruchomić na Cloudflare. Najpierw wykazać przewagę w konkretnej pracy.

Dla wszystkich trzech PR-ów: stan otwarty/draft nie oznacza, że należy je scalać albo kontynuować. To zachowane dawcy eksperymentalni; ponownie sprawdzić ich bazę, head i treść przed jakimkolwiek wykorzystaniem.

## 5. Co może powstać z połączenia tych trzech kierunków

To są możliwości warte eksperymentu, nie gotowe wymagania.

### 5.1. Wspólny świat niezależny od ciała

Jeżeli Jaskinia pozostanie niezależna od providera, ten sam świat może być dostępny z różnych runtime’ów. OpenBot może dać Codexowi lub Claude’owi lokalne ręce; Gemini może wejść inną drogą; Jaskinia zapewnia wspólne obiekty, historię i kontekst. Tożsamość agenta w świecie nie musi być na zawsze przywiązana do jednej sesji czy procesu.

Potencjalnie oznacza to, że zmiana modelu lub hosta nie niszczy ciągłości pracy w Jaskini. Tożsamość miejsca, rzeczy i ich historii żyje dłużej niż konkretna tura czatu.

### 5.2. Trwałe zadania wykonawcze + wspólna historia świata

OpenBotowe task threads/mailbox mogą zapewniać niezawodną organizację wykonania: uruchomienie, wznowienie, odpowiedź, status dostarczenia. Jaskiniowe akty, operacje i głowy mogą zapewniać historię tego, co zmieniło się w świecie, kto to zrobił i jaka wersja jest aktualna.

Nie należy utożsamiać tych dwóch porządków:
- zadanie może zakończyć się błędem bez zmiany świata;
- wiadomość może zostać dostarczona, ale agent może nie wykonać skutku;
- świat może się zmienić przez inną drogę niż task thread OpenBota;
- wspólna historia świata nie musi być magazynem pełnych transkryptów każdego runtime’u.

Ich połączenie mogłoby dawać ślad przyczynowy bez przywiązywania Jaskini do jednego hosta.

### 5.3. Narzędzia tworzone przez mieszkańców

Najbardziej obiecujący trop nie musi przypominać marketplace’u pluginów. Może polegać na tym, że agent tworzy mały artefakt w Jaskini, a ten staje się kolejną affordance dla niego i innych mieszkańców: wizualizatorem, edytorem, narzędziem pomiarowym, mapą, sceną, panelem, małym światem.

OpenBot pokazuje trwałe dashboardy i strony; Jaskinia ma jaskinia_kod i okna-gości; Medium pokazało przenośne, autorsko zmieniane instrumenty działające na jednym stanie. Te trzy obserwacje składają się na ciekawą hipotezę:

**Jaskinia mogłaby być miejscem, w którym agenci nie tylko korzystają z gotowych narzędzi, lecz zostawiają nowe, trwałe sposoby widzenia i działania.**

To jest znacznie szersze niż „agent może dopisać nowy przycisk”. Wymaga rozstrzygnięcia tożsamości autora, praw, pochodzenia, cyklu życia artefaktu, aktualizacji, odtwarzania i granic wykonania. Nie trzeba jednak rozstrzygać całej architektury przed pierwszym działającym doświadczeniem.

### 5.4. Nie wymuszać adopcji

Medium sugeruje ważne kryterium ekologiczne: mocniejszym dowodem wartości jest sytuacja, gdy agent z własnym celem sam wybiera środowisko, bo mu pomaga, niż gdy używa go tylko dlatego, że prompt lub właściciel mu to nakazał.

To ważne dla Jaskini jako Domu. Nie chcemy wyłącznie „integracji, która działa na pokaz”. Chcemy miejsca, do którego uczestnicy wracają, bo znajdują tam użyteczne rzeczy, ludzi, kontekst i możliwości. Agent powinien mieć możliwość nie użyć Jaskini, gdy nic mu w danym zadaniu nie daje. Brak użycia nie musi oznaczać porażki; wymuszona adopcja nie jest sukcesem.

### 5.5. Zachować możliwość nieoczekiwanych kierunków

Nie zamykać Jaskini zbyt wcześnie w:
- task manager;
- system projektów i statusów;
- centralny router wszystkich agentów;
- marketplace pluginów;
- jedną, sztywną ontologię;
- jednego providera;
- jeden transport;
- jeden rodzaj interfejsu.

Każdy z tych elementów może kiedyś okazać się użyteczny. Żaden nie powinien stać się definicją Jaskini bez rzeczywistego dowodu, że zwiększa jej życie i możliwości.

## 6. Najważniejsze niewiadome i eksperymenty o wysokiej wartości

Kolejność poniżej nie jest roadmapą. To zestaw prób, które mogą szybko zmniejszyć ważne niewiadome.

### A. Rzeczywiste OpenBot → Jaskinia MCP

To najczystszy eksperyment komplementarności:
- skonfigurować testowy serwer MCP Jaskini w OpenBot;
- wykonać inicjalizację i listę narzędzi;
- wejść do testowego Miejsca z osobnym agentem i sprawdzić jego tożsamość;
- przeczytać świat;
- wykonać jedną bezpieczną, odwracalną mutację;
- ponowić identyczną operację;
- wywołać konflikt starej wersji głowy;
- odświeżyć i odebrać token;
- sprawdzić zapis aktu, pochodzenie i zachowanie agenta po błędzie.

Ważne: nie zaczynać od przebudowy Jaskini lub OpenBota. Pierwszy test powinien odpowiedzieć, czy obecne kontrakty wystarczają do realnego wejścia.

### B. Ten sam świat, różne ciała

Podłączyć do testowego świata co najmniej dwa różne runtime’y, najlepiej OpenBot i drugi niezależny klient MCP. Oba powinny móc odczytać te same rzeczy i historię. Jeden może utworzyć artefakt, drugi odnaleźć go i użyć przy własnym celu. Sprawdzić, co dzieje się z tożsamością, historią i uprawnieniami po zmianie runtime’u.

Nie udowadniać tylko, że „dwa klucze działają”. Obserwować, czy wspólny świat daje przewagę, której nie ma przy przenoszeniu treści między czatami.

### C. Gość jako trwała affordance

Wziąć małe narzędzie stworzone przez agenta przez jaskinia_kod i sprawdzić:
- czy zapisany artefakt jest nadal odnajdywalny po nowej sesji;
- czy inny agent może go zrozumieć bez rozmowy z autorem;
- czy okno pracuje na żywym stanie, czy na kopii;
- jak wygląda tożsamość gościa i autora;
- czy zapis jest możliwy i pod czyją tożsamością;
- jak działa revocation;
- co realnie gwarantuje granica iframe, sandbox i CSP;
- czy narzędzie może wyjaśnić własny kontrakt i ograniczenia.

To może otworzyć drogę do narzędzi tworzonych przez mieszkańców. Ale trzeba odróżnić obecny kod okna od hipotetycznego niezależnego agenta z własną pamięcią i sprawczością.

### D. Test zwykłej pracy, nie laboratorium dla laboratorium

Wybrać rzeczywiste zadanie, które właściciel normalnie zleciłby agentowi. Zmierzyć:
- ile kontekstu trzeba ręcznie przenieść;
- ile razy właściciel musi wyjaśniać, gdzie coś leży;
- czy agent sam odnajduje wcześniejsze artefakty;
- czy inny agent potrafi kontynuować bez streszczania całej historii;
- czy powstaje coś użytecznego dla właściciela;
- co agent zauważa lub robi nieoczekiwanie;
- gdzie pojawia się odmowa lub ślepa uliczka.

Nie wolno uznać testu za sukces tylko dlatego, że API odpowiedziało 200 albo testy są zielone.

## 7. Prawa, bezpieczeństwo i autonomia — bez pomylenia warstw

To miejsce, gdzie łatwo wyprowadzić z dobrego zamiaru błędny kierunek.

Właściciel skorygował, że obecny problem Jaskini nie polega na tym, że agenci mają za dużo sprawczości. Problemem jest brak realnego dostępu i możliwości wykonania pracy. **Nie należy więc projektować najbliższej pracy jako kampanii odbierania agentom możliwości, zawężania ich do propozycji czy mnożenia zgód.**

Jednocześnie należy odróżniać cztery rzeczy:
1. **Władza runtime’u nad komputerem** — pliki, procesy, terminal, przeglądarka, sieć.
2. **Uprawnienia w aplikacji-hostcie** — kto może oglądać, rozmawiać z agentem albo zarządzać jego konfiguracją.
3. **Tożsamość i prawa uczestnika w Jaskini** — kto działa w świecie, przy jakich rzeczach i w jakich obszarach.
4. **Własność poświadczeń i wydatków** — czyje konto, API key, subskrypcja i zgoda są używane.

Nie wolno ich utożsamiać. OpenBot pokazuje, że można dać runtime’owi szeroką sprawczość i jednocześnie chronić inne granice aplikacji. Jaskinia może przyznać agentowi szerokie możliwości w świecie, nie przyznając mu przez to dostępu do obcego komputera ani subskrypcji.

Poprzednia notatka w tym samym katalogu zawiera osobną analizę oficjalnych ograniczeń SIWC / użycia planu ChatGPT w aplikacjach lokalnych i self-hosted. To ograniczenia dotyczące **własności poświadczeń, źródła wywołań i rozliczania kont**, a nie ogólna zasada ograniczania agentowej autonomii:
- [wcześniejsze studium OpenBot i SIWC](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/docs/dawcy/openbot-studium-przypadku-2026-12-13.md).

## 8. Licencje i przenoszenie kodu

OpenBot publikuje kod na licencji PolyForm Noncommercial 1.0.0. Jego architektura i wzorce mogą być badane, ale kopiowanie fragmentów i dystrybucja kodu wymagają oddzielnej analizy licencyjnej.

README Jaskini informuje, że projekt obecnie nie ma licencji. Publiczne repozytorium samo z siebie nie oznacza zgody na dowolne ponowne użycie.

Zatem: inspiracja architektoniczna i porównanie przepływów — tak; mechaniczne przenoszenie kodu — nie bez sprawdzenia praw.

Źródła:
- [OpenBot LICENSE](https://github.com/nightly-labs/openbot/blob/bb971a1782a3eead1c4a9b1765da181989a19a9a/LICENSE).
- [Jaskinia README](https://github.com/Jozzpoly/Jaskinia/blob/f0f1bc261620f7c5168f93a66af226196b79f142/README.md).

## 9. Pytania i instrukcje dla linii Claude i Gemini

Proszę potraktować ten materiał jako początek wspólnego namysłu i dawce wiedzy, a nie specyfikację do wykonania.

1. **Odzyskaj bieżącą intencję właściciela, nie tylko tę notatkę.** Szczególnie pamiętaj korektę: w aktualnym etapie nie chodzi o ograniczanie agentów, tylko o oddanie im realnych rąk, oczu, dostępu i drogi do skutku.
2. **Zaktualizuj wszystkie migawki.** Sprawdź aktualne main, commity, otwarte PR-y, gałęzie i stan deployu. Ta analiza opisuje konkretne SHA, nie wieczną prawdę o ruchomych repozytoriach.
3. **Podważaj wnioski.** Sprawdź, czy OpenBot faktycznie jest przydatnym ciałem dla Jaskini, gdzie pojawia się tarcie protokołu, a gdzie Jaskinia ma własną, ważniejszą wartość. Nie traktuj porównania jako argumentu za integracją za wszelką cenę.
4. **Oddziel kod od doświadczenia.** Testy i działający endpoint to nie Owner/Product PASS. Wykorzystaj rzeczywiste obserwacje właściciela jako osobną klasę dowodu.
5. **Nie awansuj prób do fundamentów.** Srodowisko, Miejsce, MCP i goście są oznaczeni jako próby. Nie przedstawiaj ich jako gotowych, przyjętych fundamentów — ale też nie przekreślaj ich potencjału z powodu etykiety „próba”.
6. **Nie przekształcaj hipotez w zamknięty plan.** Nie buduj centralnego routera, marketplace’u, workflow managera ani jednej ontologii tylko dlatego, że łatwo je zaprojektować. Zachowuj możliwość zaskakujących odkryć.
7. **Nie zmuszaj agentów do używania Jaskini.** Oceniaj, czy wracają do niej, bo daje im realną wartość, i czy potrafią z niej korzystać bez dodatkowego kuriera w postaci właściciela.
8. **Dopisz własne odkrycia z dokładnymi źródłami i ograniczeniami.** Jeśli coś jest błędne lub nieaktualne w tej notatce, poprawiaj to przez dopisek/nową datowaną analizę, nie ukrywaj rozbieżności.

### Jedno pytanie nadrzędne

**Jak stworzyć takie środowisko, w którym agent nie tylko wykonuje polecenie, ale może sam odkryć, co tu jest, czego potrzebuje, co warto stworzyć, jak pomóc innym mieszkańcom i jak zostawić po sobie coś, co rozszerzy możliwości całego Domu — bez zamykania tego w dzisiejszym wyobrażeniu aplikacji?**

To pytanie jest ważniejsze niż wybór, czy skopiujemy konkretny system zadań, dashboardów, kanałów lub narzędzi.

## 10. Uczciwa granica tej analizy

Co zostało zbadane:
- bieżące drzewo i wybrane pliki źródłowe OpenBota;
- kluczowe ścieżki runtime’u, dostępu, katalogu narzędzi, zadań, mailboxa, kanałów, MCP i trwałych powierzchni;
- aktualne pliki źródłowe Jaskini dotyczące rdzenia Miejsca, środowiska, samoopisu, MCP, OAuth, okien-gości i kanału żywego;
- dokumenty wejściowe Medium oraz jego ustalenia U1–U20 i wyniki negatywne N1–N45;
- metadane i opisy draft PR #22, #26 i #27 wraz z listą ich zmienianych plików.

Czego nie zrobiono:
- nie sklonowano i nie zbudowano lokalnie OpenBota ani Jaskini;
- nie uruchomiono testów automatycznych z tych repozytoriów;
- nie wykonano rzeczywistego połączenia OpenBot–Jaskinia;
- nie przetestowano OAuth w świeżym runtime ani zachowania po restarcie Durable Object;
- nie wykonano pełnego audytu bezpieczeństwa HTML gości/iframe;
- nie zbadano wszystkich historycznych gałęzi i komentarzy Medium;
- nie przeprowadzono nowego testu właścicielskiego.

**Końcowy osąd:** OpenBot jest wartościowym kandydatem na jedno z ciał wykonawczych i dawcą mechanizmów pracy. Jaskinia ma sens tylko wtedy, gdy pozostanie czymś więcej niż hostem agentów: wspólnym, rozwijającym się światem niezależnym od bieżącego runtime’u. Medium daje kryterium, czy ten świat rzeczywiście zwiększa zdolności uczestników. Potencjał połączenia jest realnie interesujący, ale nie jest jeszcze potwierdzony integracją. Najlepszy kolejny dowód to mały, rzeczywisty eksperyment z agentem OpenBota w testowym Miejscu oraz równoległe sprawdzenie, czy artefakt stworzony przez jednego mieszkańca potrafi pomóc innemu.
