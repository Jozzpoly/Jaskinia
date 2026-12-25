# Zamknięte wpisy rejestru tymczasowości

Wpisy, które wyszły z [TYMCZASOWE.md](../../TYMCZASOWE.md), bo przestały mówić prawdę o dzisiejszej Jaskini. Przy każdym: kiedy i dlaczego, co z niego
zostało otwarte i wiersz słowo w słowo, taki, jaki stał w chwili zamknięcia (poprawione są tylko ścieżki odnośników). Zamknięcie wpisu samo nie usuwa kodu; gdy coś przy nim odeszło, jest to napisane razem z drogą powrotu.

## Node 22 w CI

**Zamknięty 25 XII 2026.** Każdy przepływ, który stawia Node, bierze 24 (`node-version: 24` w `ci.yml`, `reka.yml` i `sprzatanie-galezi.yml`), a `package.json` wymaga `>=24`.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Node 22 w CI | tymczasowe | stabilna wersja LTS | wersja zgodna z podpinanymi światami (np. 24.x) | przy pierwszym świecie podpiętym adapterem |

## Pusty blok `previews` w `wrangler.jsonc`

**Zamknięty 25 XII 2026.** Blok niesie wiązanie `MIEJSCE`, `version_metadata` i własne zmienne podglądu (jawne klucze próbne, `MIEJSCE_NAZWA`, sufit zapisów). Warunek powrotu (pierwsze wiązanie) zaszedł w połowie listopada.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Pusty blok `previews` w `wrangler.jsonc` | tymczasowe | Worker Previews go wymagają; podgląd gałęzi nie ma wiązań ani sekretów, bo nie ma jeszcze danych | podglądy z własnymi zasobami testowymi (KV, D1) | gdy Worker dostanie pierwsze wiązanie. **Na gałęzi `fable/rdzen-krok-1` (15 XI) blok nie jest już pusty: niesie wiązanie `MIEJSCE` i klucze próbne; ten wiersz dotyczy `main`** |

## Zmiany w jądrze z 17 XI 2026, format wywozu `miejsce-2`

**Zamknięty 25 XII 2026.** Dom wywozi dziś `miejsce-3`, a wwozi `miejsce-1`, `-2` i `-3` (`WERSJA` i `WERSJE_WWOZU` w `worker/miejsce.mjs`). Format z tego wiersza jest starszym pokoleniem, które dom dalej czyta.

**Zostaje:** Stare przestrzenie głów `jozz:`, `wspolne:` i `agent:` dalej liczą prawo do ruchu z nazwy (`GLOWA` w `worker/miejsce.mjs`).

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Zmiany w jądrze z 17 XI 2026: format wywozu `miejsce-2` (ślad ciała przy akcie, rodzaj z pokoleniem jak `rzecz/2`, głowy `rzecz:<id>` ruszane tylko przez warstwę środowiska), wwóz przyjmuje `miejsce-1` i `miejsce-2`; trzy indeksy; właściciel z ustawienia `WLASCICIEL` zamiast stałej; położenie (zapis i głowa) jako jedna czynność | próba | tożsamość rzeczy, pokolenia i indeksy najtaniej dołożyć, zanim są dane; po danych byłaby to zmiana istniejącej kości | prawo do ruchu w całości z danych (dziś stare przestrzenie głów `jozz:`, `wspolne:`, `agent:` liczą je z nazwy), widoczność bez rodzaju `wiadomosc` wpisanego na sztywno, cofanie przez tożsamość | zaraz po dowodach D0–D2; do `main` tylko po decyzji właściciela |

## Moduły kroku 1: `worker/stos-cofania.mjs` i funkcje o `op` w `worker/ksztalty.mjs`

**Zamknięty 25 XII 2026.** Budowa według tej umowy stanęła 16 XI, a cofanie poszło inną drogą (ruchy `cofnij` i `cofnij-gest` w `worker/srodowisko.mjs`). `stos-cofania.mjs` woła tylko jego własny test. Zdanie „nikt tych modułów jeszcze nie woła” nie jest już prawdą o drugim pliku: `opKlienta` z `ksztalty.mjs` sprawdza każdy ruch.

**Zostaje:** Moduł `stos-cofania.mjs` zostaje w repozytorium jako dawca; zamknięty jest wpis, nie plik. Z `ksztalty.mjs` dom woła tylko `opKlienta`, reszta służy stosowi.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Moduły kroku 1 budowane paczkami według [docs/krok-1-umowa.md](../krok-1-umowa.md); na razie `worker/stos-cofania.mjs` i funkcje o `op` w `worker/ksztalty.mjs` | próba | 15 XI 2026: cofnięcie ruchu właściciela ma działać po przeładowaniu i z drugiego urządzenia, więc stos liczy się z samych aktów. Paczka była też próbą generalną budowy z pomocnikami: sprawdziany przed kodem, osobny pomocnik od psucia | inny sposób cofania, jeśli rdzeń dostanie akt łączący zapis z przesunięciem albo jeśli okno 200 aktów okaże się za ciasne; `ksztalty.mjs` zostanie scalony z resztą kształtów z paczki P0 | **Nikt tych modułów jeszcze nie woła.** Wracamy, gdy powstaną drzwi przestrzeni (paczka P3) i sprawdzian pod adresem pokaże cofanie z dwóch urządzeń. Scalenie do `main` razem z resztą kroku 1: decyzja o fundamencie, tylko po słowie właściciela **16 XI 2026: budowa według tej umowy jest wstrzymana, a sama umowa nie jest już kierunkiem; moduły zostają jako dawcy do czasu zatwierdzenia nowego planu.** |

## Czysty JavaScript (moduły `.mjs`) bez TypeScriptu

**Zamknięty 25 XII 2026.** To decyzja, nie obejście: w repozytorium nie ma ani jednego pliku `.ts` i żadnej konfiguracji TypeScriptu, a ten sam moduł biegnie w Node, w Workerze i w przeglądarce bez budowania.

**Zostaje:** Kto zechce typów, zaczyna od nowego wpisu z powodem.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Czysty JavaScript (moduły `.mjs`) bez TypeScriptu | tymczasowe | zero zależności, ten sam kod w Node i przeglądarce | TypeScript albo JSDoc z typami | przed pierwszym kodem o statusie fundamentu |

## Druga noc środowiska (17 XI 2026)

**Zamknięty 25 XII 2026.** To dziennik jednej nocy, nie rozwiązanie tymczasowe. Wszystko z niego jest w kodzie na `main`, a pilnuje go `worker/psucie.test.mjs`. Z listy zamienników doszły od tamtej pory widoczność z danych, gospodarze obszaru i cofanie całego gestu.

**Zostaje:** Wygasanie propozycji nie istnieje; stoi w ziarnach domu jako zdolność `wygasanie` ze stanem `brak`.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Druga noc środowiska (17 XI 2026), po niezależnym ataku i po psuciu: format wywozu `miejsce-3` (`op` jednoznaczny w obrębie uczestnika, wywóz z metą; wwóz przyjmuje `miejsce-1`, `-2` i `-3`); stare drzwi `/api/miejsce/…` tylko dla właściciela; prawo liczone w obszarze źródłowym i docelowym; ruch zastrzeżony dla właściciela jako propozycja do niego; propozycję przyjmuje tylko ten, kto sam mógłby zrobić ten ruch ze skutkiem; kształt z rzeczami zmienia się tylko zgodnie; odkładanie, przywracanie i cofanie rzeczy; kolejny numer wersji obok znacznika; klucz w kształcie (tożsamość z cech); pytanie po cechach i szukanie; ziarna o stałej tożsamości, odświeżane, dopóki nikt ich nie ruszył; kolejka zapisów; `worker/psucie.test.mjs` (52 sprawdziany pomocnika od psucia) | próba | pomocnik na innym modelu znalazł dziesięć błędów formatu i praw, a psujący 35 czerwonych sprawdzianów na 52 (m.in. agent mógł przyjąć cudzą propozycję i podmienić rzecz właściciela; wwóz własnego wywozu kładł środowisko); wszystko tanie, póki nie ma danych | widoczność z danych i tożsamość gościa przy czytaniu (most okna czyta dziś sesją strony); prawa osobne dla każdego uczestnika; wygasanie propozycji; cofanie całego gestu; jedna czynność na parę aktów zamiast dwóch aktów, jeśli pomiar zapisanych wierszy pokaże, że warto | przed pierwszą rzeczą prywatną i przed wejściem do `main`; na podglądach właściciel próbny nazywa się `probny-wlasciciel`, a `MIEJSCE_NAZWA: dom-2` zaczyna czyste Miejsce (dane pierwszej nocy zostają nietknięte pod nazwą `dom`) |

## Sprawdzian spójności (`worker/spojnosc.mjs`)

**Zamknięty 25 XII 2026.** Dziura, którą miał pokazywać, jest zamknięta u źródła od 17 XI (`worker/spojnosc.test.mjs`: SP2, SP3, SP5), więc przebieg jest sprawdzianem regresji i zostaje jako oko na następne reguły tego rodzaju (SP8).

**Zostaje:** Drzwi `GET /api/srodowisko/spojnosc` stoją bez zmian.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| Sprawdzian spójności (`worker/spojnosc.mjs`, drzwi `GET /api/srodowisko/spojnosc`): przebieg tylko do czytania, który liczy rzeczy niezgodne ze swoim własnym kształtem — leżące w innym obszarze niż rzecz wskazana przez `lezy_z` oraz nieprzechodzące dzisiejszego sprawdzenia cech. Liczy na żądanie, z budżetem rzeczy i kursorem (`pomin`); przy urwaniu mówi to wprost. Niczego nie naprawia | próba | `lezy_z` mówi o sobie "zawsze", a jest przeliczane tylko w `_poloz`: przeniesienie rzeczy, od której obszar pochodzi, a także `cofnij` i `przyjmij`, zostawiają rzecz w stanie, który kształt uznaje za niemożliwy — po cichu (zmierzone na podglądzie gałęzi Startu 17 XI, wspólna pamięć agentów, `rundy/2026-11-17-dowody-srodowiska.md`). Kształt dołożony po rzeczach tego rodzaju też wchodzi bez sprawdzenia zgodności z leżącymi (sprawdzian SP5). Środowisko umiało powiedzieć, ile ma rzeczy i ile kosztuje czytanie, a nie umiało powiedzieć, co w nim samym jest zepsute | zamknięcie dziury u źródła (wspólne wyliczanie obszaru z `lezy_z` dla `poloz`, `cofnij` i `przyjmij` oraz decyzja, co się dzieje z zależnymi, gdy rodzic zmienia obszar) — wtedy ten przebieg przestaje być potrzebny jako alarm i zostaje najwyżej jako sprawdzian regresji; albo sprawdzian wyprowadzony z kształtów jako dane, nie z kodu | gdy dziura u źródła zostanie zamknięta, ALBO gdy przebieg przestanie się mieścić w budżecie wierszy przy pełnym Miejscu (dziś liczy na żądanie i nie wchodzi do `/co-tu-jest`, żeby nie obciążać każdego odczytu). **Nie jest naprawą i nie wolno go za nią uznać:** mówi, że coś jest krzywe, i nic więcej. **17 XI, dopisał Fable:** dziura jest zamknięta u źródła (obszar rzeczy z `lezy_z` wynika z rzeczy wskazanej na każdej drodze zapisu i przy jej przeniesieniu; pierwszy kształt musi opisywać leżące rzeczy), więc reguła 1 jest odtąd sprawdzianem regresji (SP2, SP3, SP8), a przebieg zostaje jako oko na następne reguły tego rodzaju |

## Próba n1: serwer MCP na stdio (`proby/n1-narzedzia-agenta`)

**Zamknięta i usunięta 25 XII 2026.** Proces na komputerze agenta, który z rejestru czasowników robił narzędzia MCP; odszedł, bo to samo daje od 9 XII sam dom pod `/mcp` (jej własny warunek zburzenia), a odzyskasz go przez `git checkout 82e4d88d -- proby/n1-narzedzia-agenta`.

**Zostaje:** Rdzeń narzędzi (`worker/mcp-narzedzia.mjs`), którym chodzi `/mcp`, i sprawdziany próby, bo pilnowały właśnie jego, m.in. zasłaniania klucza i odmowy wysłania go otwartym tekstem: `worker/mcp-rdzen.test.mjs`. Kto ma ten proces wpięty w swój program, przepina się na adres domu z `/mcp`.

| Co | Status | Dlaczego teraz | Co może to zastąpić | Kiedy wracamy |
| --- | --- | --- | --- | --- |
| `proby/n1-narzedzia-agenta`: serwer MCP na stdio, który z rejestru czasowników (`worker/opis.mjs`) robi narzędzia agenta (Z3, poz. 112) | próba | żeby agent każdej linii wołał Jaskinię z własnej listy narzędzi bez czytania opisu; tanio, bez zależności, poza Workerem | drzwi MCP w samym Workerze (także dla czatu, z dynamiczną rejestracją klienta) | gdy któraś linia użyje go w prawdziwej sesji albo najpóźniej 19 XII 2026 |
