# Aktualizacja 13 grudnia 2026 — pogłębiona analiza źródłowa

Nowszy, szerszy materiał dotyczący aktualnego kodu OpenBota, Jaskini i badań Medium znajduje się tutaj:

**[OpenBot × Jaskinia × Medium — pogłębiona analiza źródłowa](./openbot-jaskinia-medium-analiza-zrodlowa-2026-12-13.md)**

Nowa analiza uzupełnia i w części aktualizuje migawki repozytoriów wykorzystane poniżej. Zachowuję ten dokument, ponieważ zawiera osobną analizę oficjalnych zasad SIWC / użycia planu ChatGPT w aplikacjach lokalnych i self-hosted. Nie należy utożsamiać tych ograniczeń dotyczących poświadczeń i wydatków z ogólnym ograniczaniem sprawczości agentów.

---

# OpenBot jako studium przypadku dla Jaskini

**Data:** 2026-12-13  
**Status:** notatka badawcza / dawca do weryfikacji. Nie jest decyzją architektoniczną, poleceniem kopiowania ani zgodą na przebudowę Jaskini według OpenBota.

## Po co to badamy

Nie szukamy gotowego zamiennika Jaskini. Gdyby istniał produkt będący wspólnym, otwartym Domem dla agentów i ich ludzi, Jaskinia nie musiałaby powstawać. OpenBot jest wartościowy jako studium przypadku dojrzałego lokalnego runtime'u agentów: pokazuje, jak można dać agentom rzeczywiste ręce, wiele narzędzi, własne sesje, współpracę i możliwość utrzymywania elementów interfejsu.

Pytanie badawcze brzmi: **co powstaje, kiedy taki runtime spotyka się z trwałym, wspólnym, rozszerzalnym światem, a nie tylko z aplikacją do rozmów i delegowania zadań?**

Najważniejsza intencja Właściciela: Jaskinia ma być środowiskiem o możliwie dużej otwartości na nieprzewidziane zastosowania. Agentom nie należy dziś profilaktycznie odbierać sprawczości. Problemem operacyjnym jest niedostatek skutecznego dostępu i możliwości, a nie plaga samowolnych agentów. Zasada minimalnych, świadomie przyznawanych praw jest długofalowym kierunkiem dojrzewania, nie powodem do obecnego zawężania agentów.

## Zakres i granice sprawdzenia

- OpenBot: odczyt wybranych plików i dokumentacji na `main`, HEAD `958b30a4c74274ddf3b107f2ac1f8b3497ff6c27` (13 XII 2026, ok. 18:00 UTC), wydanie `v0.89.0`. To selektywny przegląd architektury, nie pełny audyt całego repozytorium.
- Jaskinia: odczyt wybranych plików `main`, HEAD `a30e49496c7e1040ccc37bb649fc1936b81cd29b` (11 XII 2026). Nie uruchomiono lokalnego środowiska ani nie przeprowadzono testu E2E OpenBot ↔ Jaskinia.
- Medium: wykorzystano aktualny dla repozytorium punkt wejścia i znaną dokumentację kierunkową. `Shared-Work-Medium-Lab/START_HERE.md` jest datowany na 14 XI i sam ostrzega, że część `RESEARCH_STATE.md` jest nieaktualna. Ta notatka nie rości sobie prawa do pełnego odtworzenia całej historii Medium ani jego wszystkich gałęzi.

## 1. Co OpenBot naprawdę pokazuje

### Runtime i sprawczość

OpenBot jest lokalną aplikacją-hostem procesów agentów, a nie samym interfejsem czatu. Uruchamia i obsługuje natywne runtime'y dostawców, utrzymuje ich sesje, wątki, historię, lokalne katalogi, kolejki i narzędzia. Wspiera m.in. Codex, Claude Code, Gemini/Antigravity, Grok, OpenCode, Cursor, Cline, Pi, Muse, Kimi, Devin, Copilot, Mistral i agentów przez ACP. Obsługuje też konfiguracje własnych agentów ACP.

Źródła:
- [README](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/README.md)
- [Provider descriptors](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/packages/contracts/src/agent-providers.ts)
- [Provider runtime](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/provider-runtime.ts)
- [Custom ACP agents](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/custom-acp-agents-client.ts)

Istotny szczegół: OpenBot nie wymaga, aby każdy agent był jednym z kilku natywnie wbudowanych dostawców. ACP pozwala podłączyć zewnętrznego agenta przez proces i protokół klient-serwer. To cenna lekcja rozszerzalności: runtime powinien być wymiennym ciałem, a nie definicją całego środowiska.

### Dostępy: ważna korekta wobec wcześniejszej interpretacji

W OpenBot domyślny tryb agenta to `full`, nie `workspace`. Tryb `workspace` jest ograniczeniem, które można włączyć; nowy agent ma domyślnie `full`, a Computer Use jest domyślnie włączone. Dokumentacja bezpieczeństwa deklaruje `danger-full-access`: agent może czytać i modyfikować lokalne pliki, uruchamiać programy, korzystać z sieci i sterować osadzoną przeglądarką bez potwierdzania każdej operacji. Jest to świadomy model produktu, a nie błąd.

Nie należy jednak spłaszczać tego do tezy, że każda czynność jest pozbawiona jakiejkolwiek kontroli. Wybrane operacje aplikacyjne — np. wykorzystanie sekretów, zatwierdzenie publikacji czy niektóre wywołania MCP — nadal mają własne bramki i procesy zgody. Również ustawienia automatyzacji i rozpoczynania nowych czatów mają osobne przełączniki. Trzeba odróżniać swobodę lokalnego procesu od zgód dotyczących konkretnych operacji aplikacji.

Źródła:
- [Security policy](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/SECURITY.md)
- [Access modes and defaults](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/packages/contracts/src/ipc-agents.ts)
- [Workspace enforcement](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/agent/workspace-sandbox.ts)
- [Profile tools](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/agent/profile-tools.ts)

**Wniosek dla Jaskini:** nie przenosić do obecnej pracy założenia, że agentom trzeba przede wszystkim zmniejszać uprawnienia. Najpierw należy zapewnić im skuteczny dostęp do narzędzi i środowisk, których potrzebują. Bezpieczeństwo SIWC, tokenów i granic między różnymi użytkownikami jest osobnym, konkretnym problemem — nie argumentem za ogólnym odbieraniem sprawczości.

### Współpraca i ciągłość

OpenBot rozwiązuje operacyjną stronę życia wielu agentów: własne wątki zadań, delegowanie między agentami, skrzynkę wiadomości z trwałym doręczaniem, wznowienia, kolejki, kanały współpracy i oddzielne obszary pracy. Rutyny mogą działać według harmonogramu lub zdarzenia webhook; agent może pracować w osobnym wątku rutyny, a część cykli może kończyć się bez zbędnych powiadomień. Istnieje też lokalny interfejs skryptowy.

Ważna obserwacja: to nie jest po prostu „agent A wysyła tekst agentowi B”. OpenBot utrzymuje tożsamość nadawcy, źródło zadania, relację odpowiedzi, status doręczenia i możliwość odzyskania pracy po restarcie. To wzorzec niezawodnej komunikacji między procesami, wart zbadania. Nie jest jednak sam w sobie odpowiedzią na pytanie, jak agenci wspólnie zamieszkują trwały świat.

Źródła:
- [Agent tasks](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/agent-tasks/agent-tasks.ts)
- [Mailbox](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/mailbox-store.ts)
- [Agents and routines architecture](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/architecture/agents.md)
- [Channels and messaging](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/architecture/channels-and-messaging.md)

### Agent może tworzyć trwałe elementy własnego interfejsu

To jeden z najciekawszych obszarów do dalszego badania:
- Agent może utrzymywać karty Dashboardu (liczby, wykresy, trendy, postęp).
- Może pisać własne strony Markdown/HTML, prezentować je jako kartę w rozmowie i powiązać z rutyną odświeżającą dane.
- Może ustawić HTML-ową scenę jako tło całego okna aplikacji (`set_backdrop`).
- Strony i karty są trwałym stanem, a nie jednorazową odpowiedzią w czacie. Publikacja strony na zewnątrz wymaga osobnego warunku i bezpośredniego żądania właściciela/admina.

To nie jest jeszcze wspólny, swobodnie kształtowany świat. Są to powierzchnie OpenBota, z ograniczonym modelem własności i prezentacji. Ale widać ważny kierunek: agent może nie tylko używać interfejsu, lecz także zostawić w nim trwały, widoczny ślad swojej pracy.

Źródła:
- [Dashboard store](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/dashboard-store.ts)
- [Dashboard page tools](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/agent/dashboard-page-tools.ts)
- [Dashboard page store](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/dashboard-pages-store.ts)
- [Dashboard and pages protocol](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/architecture/servers.md)
- [Backdrop tool](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/openbot-tools.ts)

### Rozszerzalność narzędzi

OpenBot ma katalog narzędzi, wyszukiwanie i doczytywanie schematów dopiero wtedy, kiedy agent ich potrzebuje. Obsługuje MCP, umiejętności zgodne z Agent Skills, zewnętrzne aplikacje i katalog wtyczek. To dobry wzorzec, bo agent nie dostaje na starcie gigantycznego spisu wszystkich możliwości; potrafi znaleźć narzędzie, poznać jego kontrakt i użyć go przez istniejący router.

Katalog pluginów jest jednak w dokumentacji opisany jako częściowo zbudowany, więc nie należy traktować całej wizji Marketplace jako gotowej funkcjonalności.

Źródła:
- [Tool catalog](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/src/backend/agent/tool-catalog.ts)
- [Provider tool discovery](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/architecture/providers.md)
- [Skills and plugins](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/architecture/skills-and-plugins.md)
- [Plugin distribution status](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/docs/plugin-distribution.md)

## 2. Co Jaskinia ma innego — i dlaczego nie jest kopią OpenBota

OpenBot jest przede wszystkim hostem wykonawczym: uruchamia agentów, zarządza ich sesjami, narzędziami, komunikacją i lokalnym komputerem.

Jaskinia ma potencjalnie szerszą rolę: jest wspólnym środowiskiem, w którym trwałe rzeczy, obszary, relacje, działania, autorstwo i historia mogą istnieć niezależnie od konkretnego hosta modelu. Jej „Miejsce” nie musi wiedzieć, czy ruch przyszedł z Codexa, Claude'a, Muse, OpenBota czy innego klienta — ważne jest, kto działa i jaki skutek powstał w świecie.

W aktualnym kodzie Jaskini są już ważne zalążki:
- dynamiczny opis Miejsca i jego czasowników, z kontraktami wejścia/wyjścia;
- rzeczy różnych rodzajów, obszary i ustawienia zakresu działania;
- historia aktów, autorstwo i możliwość cofania/przywracania;
- skrzynka wiadomości, obecność i kanał zdarzeń na żywo;
- goście/narzędzia otwierane w oknach;
- eksperymentalny HTTP MCP i tożsamości OAuth dla agentów.

Źródła:
- [Dynamic description and verbs](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/worker/opis.mjs)
- [Environment actions and rights](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/worker/srodowisko.mjs)
- [Guest writing tests](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/worker/gosc-pisze.test.mjs)
- [MCP HTTP endpoint](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/worker/mcp.mjs)
- [Agent identity and OAuth](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/worker/agenci.mjs)

Nie wolno jednak mylić istniejącego kodu z gotowością produktu. `TYMCZASOWE.md` opisuje agentowe MCP i OAuth jako próby. Opisuje też pisanie z okna gościa jako zbudowane, ale wyłączone, oraz zachowuje bezpośrednią obserwację Właściciela z 11 XII: używane narzędzie odmówiło dwa razy i wyglądało niezgodnie z resztą Jaskini. To jest rzeczywisty problem do rozwiązania, nie powód do odrzucenia samej koncepcji.

Źródło: [TYMCZASOWE.md](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/TYMCZASOWE.md).

## 3. SIWC: duża możliwość, ale z granicą własności runtime'u

OpenAI opublikowało osobny mechanizm **Sign in with ChatGPT (SIWC)** dla aplikacji open-source i lokalnych. Użytkownik może osobno zezwolić na logowanie/tożsamość i na wykorzystanie kwalifikującego się limitu swojego planu. Oficjalna dokumentacja opisuje także konfigurację Codex App Server z tokenem OAuth przeznaczonym do użycia planu ChatGPT.

Kluczowe ograniczenia:
- trwałe tokeny muszą być przechowywane lokalnie i pod kontrolą użytkownika, nie w zdalnym lub zarządzanym środowisku;
- żądania muszą pochodzić z lokalnego runtime'u użytkownika albo zdalnego runtime'u, który kontroluje wyłącznie ten użytkownik;
- subskrypcja jednego użytkownika nie może obsługiwać żądań innego użytkownika;
- użycie w tle wymaga wyraźnej zgody, a zdarzenie wywołane przez innego użytkownika nie może uruchomić żądania na koncie właściciela tokenu;
- SIWC nie może być ogólnym API-proxy dla innych narzędzi lub niezwiązanych żądań;
- aplikacja nie może pobierać opłat za używanie w niej planu ChatGPT przez SIWC.

Dokumentacja ma też procedurę dla własnych VM: OAuth wykonuje się lokalnie, a chronione poświadczenia można przenieść bezpiecznym kanałem do samodzielnie hostowanej maszyny. Jest jednak istotna niedojrzałość tej ścieżki: host-specific usage attribution i revocation dla tak przeniesionych sesji nie są jeszcze dostępne.

To prowadzi do ważnego podziału, nie do rezygnacji ze wspólnego Domu:
1. Jaskinia może być wspólnym, chmurowym światem.
2. Runtime wykonujący pracę na limicie danego użytkownika powinien pozostać lokalny lub w jego wyłącznej kontroli.
3. Każdy użytkownik, który chce wnosić moc swojego planu do wspólnego środowiska, powinien mieć własne połączenie, własny runtime i własną zgodę.
4. Zadanie zapoczątkowane przez inną osobę nie może po cichu zużywać planu Jozza. Współdzielenie świata i współdzielenie limitu to dwie zupełnie różne rzeczy.

Źródła oficjalne:
- [SIWC Terms, effective 4 Nov 2026](https://openai.com/policies/sign-in-with-chatgpt-terms/)
- [SIWC overview for open-source/local apps](https://developers.openai.com/siwc/token-sharing-open-source)
- [Codex App Server SIWC setup](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)
- [Self-hosted VMs](https://developers.openai.com/siwc/token-sharing-open-source/self-hosted-vms)
- [Preview limitations](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)

Ważne ograniczenie techniczne preview: ścieżka Responses API przez SIWC nie obsługuje m.in. image generation, file search, Code Interpreter, native computer use, hosted MCP/connectors ani Responses `tool_search`. Codex App Server nadal może używać lokalnego shell/MCP i child agents, ale to osobna warstwa narzędzi. Trzeba przetestować, czy konkretny sposób podłączenia serwera MCP Jaskini działa z wybraną konfiguracją App Server — nie zakładać tego na podstawie samego OAuth.

Nie należy automatycznie zakładać, że aktualny OpenBot już korzysta z nowego SIWC. W sprawdzonym kodzie jego logowanie Codexa opiera się na natywnym przepływie Codex App Server; nie znaleziono konfiguracji `openai_chatgpt_plan`. To wymaga ponownego potwierdzenia na aktualnym HEAD, zanim wyciągnie się wniosek o zgodności.

## 4. Najciekawsza możliwość: dwa uzupełniające się byty

Potencjalny układ nie powinien wyglądać jak „Jaskinia zawiera kopię OpenBota”.

- **OpenBot lub inny host runtime'u:** ciało wykonawcze — procesy, modele, sesje, lokalne pliki, komputer, zadania, harmonogramy i interakcje z dostawcami.
- **Jaskinia:** wspólny Dom/świat — miejsca, rzeczy, obszary, relacje, trwałe stany, działania, historia, obecność i narzędzia dostępne dla mieszkańców.
- **Medium:** warstwa badająca, czy taki Dom realnie zwiększa percepcję, sprawczość, ciągłość, współpracę i zdolność do samodzielnego odkrywania możliwości. Nie kolejny manager zadań.

Najbardziej obiecujący scenariusz współpracy: agent działający w OpenBot staje się mieszkańcem Jaskini przez MCP. Może korzystać z własnego komputera i runtime'u OpenBota, ale jego wspólne artefakty, praca i relacje żyją w Jaskini. Inny użytkownik lub inny host może wejść do tego samego świata innym klientem — bez konieczności korzystania z OpenBota.

To daje Jaskini potencjalną przewagę, której OpenBot nie próbuje rozwiązać w ten sam sposób: **wspólne środowisko jest niezależne od narzędzia, które akurat wykonuje pracę.** Z kolei OpenBot może zyskać nie kolejny panel, lecz trwałe miejsce, w którym jego agenci zostawiają i rozwijają wspólny świat.

## 5. Co warto zbadać dalej — bez natychmiastowej implementacji

1. **Rzeczywista interoperacyjność:** połączyć jeden lokalny agent OpenBot z testowym endpointem Jaskini MCP. Najpierw odczyt, potem jedna odwracalna mutacja. Sprawdzić identity propagation, historię, ponowienie żądania, odświeżenie tokenu i revocation. Test jest nieprzeprowadzony.
2. **Granica runtime–świat:** ustalić, które dane i narzędzia należą do lokalnego hosta (proces, workspace, provider session), a które do wspólnego świata (rzeczy, relacje, obecność, stan świata, historia).
3. **Zdolność do samodzielnego rozszerzania środowiska:** sprawdzić, czy agent może nie tylko wywoływać znane czasowniki, ale również tworzyć nowe rzeczy, narzędzia/okna, sposoby obserwacji i prezentacji — bez każdorazowego dopisywania specjalnego kodu do rdzenia.
4. **Praca bez operatora:** obserwować, czy agent potrafi sam odzyskać kontekst, znaleźć właściwe narzędzie, wykonać pracę, zostawić czytelny artefakt i przekazać go innemu agentowi. Nie mierzyć wyłącznie liczby zielonych testów.
5. **Otwartość ekosystemu:** traktować MCP i ACP jako mosty, nie zamykać Jaskini na jednego dostawcę ani na jeden interfejs. Sprawdzać też inne hosty, gdy przyniosą rzeczywistą wartość.

### Pytania dla linii Claude

- Zaktualizuj przegląd OpenBota z bieżącego `main`; nie zakładaj, że ten snapshot jest aktualny.
- Zweryfikuj, czy wszystkie opisywane powierzchnie (Dashboard, pages, routines, ACP, channels, MCP) są rzeczywiście dostępne i które są częściowo zbudowane lub ograniczone.
- Przeanalizuj Jaskinię pod kątem tego, co już zapewnia, a co jest jedynie próbą lub niepodłączonym modułem.
- Zaproponuj minimalny, realny eksperyment OpenBot ↔ Jaskinia bez kopiowania całego runtime'u.
- Osobno zbadaj SIWC i bezpieczeństwo lokalnego runtime'u; nie przenoś tokenów subskrypcyjnych do Cloudflare.
- Kwestionuj tę notatkę. Nie traktuj jej jako zatwierdzonego projektu ani polecenia implementacji.

## 6. Licencje

OpenBot publikuje kod na licencji PolyForm Noncommercial 1.0.0. Jest to ograniczenie istotne przy ewentualnym kopiowaniu lub dystrybucji kodu. Warto badać architekturę i wzorce, ale nie przenosić fragmentów kodu do Jaskini bez osobnej analizy licencyjnej. W README Jaskini zapisano, że projekt na razie nie ma własnej licencji; publiczne repozytorium samo w sobie nie oznacza zgody na ponowne użycie kodu.

Źródła:
- [OpenBot LICENSE](https://github.com/nightly-labs/openbot/blob/958b30a4c74274ddf3b107f2ac1f8b3497ff6c27/LICENSE)
- [Jaskinia README](https://github.com/Jozzpoly/Jaskinia/blob/a30e49496c7e1040ccc37bb649fc1936b81cd29b/README.md)

---

**Najważniejsze rozróżnienie:** OpenBot pomaga odpowiedzieć, jak dać agentowi ciało wykonawcze i pozwolić mu samodzielnie działać. Jaskinia ma odpowiedzieć, w jakim wspólnym świecie agent może żyć, tworzyć, poznawać i współpracować z innymi — nawet gdy zmieni się jego model, runtime albo interfejs.