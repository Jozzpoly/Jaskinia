# F1 — GIF Maker

**Status: próba F1 przenoszona selektywnie na gałąź `experiment/sequence-workbench-bridge` 14 XII 2026.** Pierwotny dawca `probe/frame-maker-gif-now` pozostaje zachowany. To nadal eksperyment, nie fundament.

## Pytanie

Czy Jaskinia może dać gościom prosty GIF Maker do lokalnego łączenia renderowanych klatek PNG, bez konta, bez uploadu renderów i bez zewnętrznych usług?

## Co już jest w prototypie

- import wielu plików PNG, wybór katalogu i przeciąganie plików;
- analiza numeracji, propozycje grup, luki, duplikaty i niejednoznaczności;
- ręczna sekwencja i poprawianie kolejności;
- podgląd, przewijanie, FPS, reverse i ping-pong;
- eksport GIF z globalną paletą kolorów, opcjonalnym ditheringiem, przezroczystością 1-bitową, skalą i dopasowaniem obrazu;
- kodowanie w module Worker z lokalnym fallbackiem;
- anulowanie, postęp i pobranie wyniku.

GIF Maker jest statyczną stroną pod `/narzedzia/gif-maker/`. Worker nie zapisuje plików w Jaskini ani w Durable Object. Render źródłowy jest przekazywany do lokalnego Workera przeglądarki, nie do serwera.

## Biblioteka i licencja

Enkoder `gifenc 1.0.3` został vendoryzowany do `public/narzedzia/gif-maker/vendor/gifenc/` razem z jego licencją MIT. Nie ma CDN ani instalowania zależności w trakcie używania. Kod ditheringu i orkiestracji jest osobną warstwą próby.

## Ograniczenia, których nie ukrywamy

- GIF obsługuje maksymalnie 256 kolorów oraz przezroczystość 1-bitową; półprzezroczyste krawędzie są progowane.
- Czas klatki GIF jest kwantowany do 10 ms; algorytm rozkłada zaokrąglenie na całą sekwencję.
- Paleta jest wyznaczana z maksymalnie 64 równomiernie próbkowanych klatek w pomniejszonym rozmiarze. Każda klatka pełnej rozdzielczości jest potem dekodowana i kodowana osobno.
- Enkoder trzyma wynikowy strumień GIF w pamięci aż do utworzenia pliku Blob. Nie jest to jeszcze zapis strumieniowy na dysk; bardzo długie lub duże animacje mogą zużyć dużo RAM.
- Jedna klatka wyjściowa ma limit 16 megapikseli; domyślna skala i ograniczenie rozmiaru mają chronić przeglądarkę przed przypadkowym wyczerpaniem pamięci.
- MP4 i WebM nie są w tej wersji zaimplementowane.
- Nie sprawdziliśmy jeszcze jakości na rzeczywistych renderach 3D właściciela, na telefonie ani pełnego profilu zużycia pamięci.
- Brak ruchu zewnętrznego jest założeniem architektury i polityki CSP; końcowy audyt musi potwierdzić ruch w produkcyjnej stronie i podczas eksportu.

## Wynik pierwszego testu przeglądarkowego — 7 XII 2026

Na osobnym podglądzie gałęzi Cloudflare Workers Preview uruchomiono samosprawdzian w Chromium na trzech syntetycznych przezroczystych PNG 48×48, nazwanych poza kolejnością. **17/17 kontroli zakończyło się PASS**:

- rozpoznanie sekwencji i uporządkowanie 001, 002, 003;
- dekodowanie trzech źródeł i podgląd klatki;
- dostępność ręcznych przycisków zmiany kolejności;
- utworzenie pliku `image/gif`, nagłówek GIF89a, znacznik końca i trzy obrazy w strumieniu;
- niezależny odczyt pierwszej klatki przez parser GIF/LZW: wymiar 48×48, flaga przezroczystości, indeks 255 i przezroczysty piksel w lewym górnym rogu;
- obecność linku pobierania oraz brak zasobów z obcych domen przed eksportem i po eksporcie; CSP ma `connect-src 'none'` i blokuje `fetch`/XHR/WebSocket.

W tym przebiegu powstał plik 3-klatkowy, 24 FPS, około 1,4 KB. To dowód działania ścieżki syntetycznej w tej przeglądarce, nie ocena jakości na renderach 3D ani test na telefonie. Podgląd jest odrębnym adresem próbnym; nie jest to jeszcze wdrożenie na głównym adresie Jaskini.

## Sprawdziany

`gif-engine.test.mjs` sprawdza:
- dokładność czasu GIF;
- normalną, odwrotną i ping-pongową kolejność;
- wspólną paletę oraz zarezerwowany indeks alfa;
- mapowanie kolorów z ditheringiem i bez;
- nagłówek GIF89a, przezroczyste tło i znacznik końca.

Testy Node są uruchamiane przez `npm test`. Sam wynik CI nie zastępuje testu w prawdziwej przeglądarce ani oceny właściciela.

## Warunki dalszego rozwoju

1. Sprawdzić plik pobrany przez użytkownika w zewnętrznym odtwarzaczu i na rzeczywistym turnaroundzie 3D.
2. Ocenić jakość ditheringu, gradientów, cieni i krawędzi na oryginalnych renderach.
3. Zmierzyć pamięć i czas przy dużej sekwencji oraz sprawdzić anulowanie i ponowne uruchomienie.
4. Sprawdzić import z różnych rzeczywistych katalogów, różne rozdzielczości i błędne PNG.
5. Powtórzyć na telefonie; dopiero potem porównać drugi enkoder i rozważyć awans. Nie awansować `gifenc` tylko dlatego, że syntetyczny eksport działa.

## Materiały

- [Strona narzędzia](../../public/narzedzia/gif-maker/index.html)
- [Aplikacja](../../public/narzedzia/gif-maker/app.mjs)
- [Style](../../public/narzedzia/gif-maker/styles.css)
- [Silnik GIF](../../public/narzedzia/gif-maker/gif-engine.mjs)
- [Worker](../../public/narzedzia/gif-maker/gif-worker.mjs)
- [Analizator nazw](../../public/narzedzia/gif-maker/sequence-names.mjs)
- [Zegar animacji](../../public/narzedzia/gif-maker/playback.mjs)
- [Testy silnika](../../public/narzedzia/gif-maker/gif-engine.test.mjs)
- [Vendor gifenc i jego licencja](../../public/narzedzia/gif-maker/vendor/gifenc/)


## Port do bieżącej linii F1 — 14 XII 2026

Kod warsztatu został skopiowany selektywnie z gałęzi dawcy do `public/narzedzia/gif-maker/` w gałęzi `experiment/sequence-workbench-bridge`. Nie scalano ani nie rebase'owano całej gałęzi dawcy, która jest znacząco opóźniona względem `main`. Zachowano oryginalną gałąź i jej historię jako punkt porównania.

Strona jest dostępna pod `/narzedzia/gif-maker/`; root medium otrzymuje jawne wejście do przyrządu. Port obejmuje aplikację, silnik, worker, analizator nazw, zegar, testy i vendor `gifenc` z licencją MIT. Nie dodano zależności npm ani zewnętrznego CDN.

**Status w chwili portu:** wynik CI dla nowej gałęzi i działanie jej preview są jeszcze do potwierdzenia. Historyczny selftest 17/17 wykonano na preview dawcy, nie na świeżym preview po przeniesieniu. MP4/WebM nadal nie są zaimplementowane.


## Jednoplikowy przyrząd-gość Jaskini — 14 XII 2026

Źródło do publikacji `kod/1` powstaje jako `public/narzedzia/gif-maker/guest.html`. Plik generuje skrypt `tools/buduj-gif-maker-gosc.mjs`: 

```bash
node tools/buduj-gif-maker-gosc.mjs
```

Wersja gościa jest jednym HTML: silnik GIF i analizator sekwencji są wbudowane, a przetwarzanie odbywa się w głównym wątku. To celowe — CSP gościa ma `worker-src 'none'`, więc zwykły `gif-worker.mjs` nie może być uruchomiony bez osłabiania izolacji.

Gotowy GIF jest sprawdzany bajtowo (`GIF89a`, trailer `0x3b`, MIME i limit 64 MiB), po czym przekazywany przez `export_file` do paska gospodarza. Gość nie ma `allow-downloads`, nie zapisuje pliku sam i nie wysyła źródeł przez sieć. Użytkownik klika „Pobierz” w pasku Jaskini.

Próba integracyjna: `public/proby/gif-maker-gosc/index.html`. Uruchamia gościa w sandboxie bez `allow-downloads` i `allow-same-origin`; mock host odpowiada kontraktem `okno/2` i sprawdza odebrany Blob. W fixture działa `?selftest=1&hosttest=1`: gość sam tworzy trzy syntetyczne PNG i oczekuje ACK od gospodarza.

## Odtwarzalność, importer i test gościa — 14 XII 2026, 12:36 UTC

Generator `tools/buduj-gif-maker-gosc.mjs` ma jawny, ograniczony bundler modułów F1. Wygenerowany HTML zawiera jeden inline `<script type="module">` (wbudowany samosprawdzian używa top-level `await`), bez importów ESM, zewnętrznych skryptów/stylów, Workera i ruchu sieciowego. CSP pozostaje z `worker-src 'none'` oraz `connect-src 'none'`. Test generatora porównuje wygenerowany HTML byte-for-byte z zapisanym `guest.html`.

### Import rozstrzyga bajtowa sygnatura

Importer nie filtruje już plików po `File.type` ani rozszerzeniu i selektory nie ograniczają `accept` do `.png`. Każdy wybrany plik jest sprawdzany po ośmiu bajtach sygnatury PNG przed `createImageBitmap`. Nieprawidłowe wejścia pozostają widoczne jako błędne zamiast znikać bez śladu. Ręczna sekwencja mówi o wszystkich wybranych plikach, nie tylko o PNG.

Regresja jest sprawdzana dwiema drogami:
- Node: `hasPngFileSignature` akceptuje prawdziwy PNG z MIME `application/octet-stream` i rozszerzeniem `.frame`.
- Opera: selftest tworzy trzy pliki `.frame` z MIME `application/octet-stream`, importuje je przez tę samą ścieżkę co użytkownik i sprawdza dekodowanie oraz wynik GIF.

CI [49287258821](https://github.com/Jozzpoly/Jaskinia/actions/runs/49287258821) dla SHA `9b9743a9ba3dbe7f3cb3d451cfa1aab1c0ebafda`: **1099/1099 testów Node PASS**, strażnik drzewa PASS (1033 uwagi informacyjne przepuszczone), `DROGI.md` 29/29 PASS. Pierwsze uruchomienie zatrzymało się wyłącznie na nieaktualnym anchorze checkpointu. Po jego przesunięciu pełny rerun [49287951437](https://github.com/Jozzpoly/Jaskinia/actions/runs/49287951437) dla SHA `2053e6013e305111410495acf1759bafcca5295a` zakończył się **SUCCESS**: wszystkie 1099 testów, strażnik, graf dokumentacji, raport DROGI i walidator KONTYNUACJA PASS.

W Operze na preview tej samej gałęzi:
- standalone selftest: **18/18 PASS** na trzech syntetycznych PNG 48×48, wszystkie `.frame` / `application/octet-stream`;
- fixture `/proby/gif-maker-gosc/`: **PASS** w sandboxie bez `allow-downloads` i `allow-same-origin`; handshake `hello/hi`, jeden Blob GIF89a, ACK gospodarza; sam gość potwierdza `hostExportAcknowledged: OK`.

**Produkcja:** Miejsce zawiera już rekord `gosc/1` GIF Maker (ID `vtr3h5gm8bk8x7a4s6vemdyygt`), wskazujący kod `6c8e55c2dc575358bc2debc748ada5f03b91a4615d55610d2d9fabeee5c116cb`. Produkcyjne `/api/zdrowie` ostatnio potwierdzało build z 14 XII 07:14:36 UTC. Nie potwierdziliśmy, że zapisany produkcyjnie `kod/1` jest identyczny z artefaktem z SHA `9b9743a9`; synchronizacja i test na prawdziwej twarzy produkcyjnej pozostają otwarte.

**Ograniczenia:** nie wykonano fizycznego pobrania z produkcyjnego paska na dysk, nie oceniono rzeczywistych renderów 3D, nie zmierzono dużych sekwencji i nie zaimplementowano MP4/WebM. Sam test syntetyczny nie jest akceptacją Właściciela.
