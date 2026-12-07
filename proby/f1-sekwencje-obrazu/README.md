# F1 — GIF Maker

**Status: próba na gałęzi `probe/frame-maker-gif-now`.** Nie jest fundamentem i nie jest jeszcze częścią głównego adresu Jaskini.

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

## Sprawdziany

`gif-engine.test.mjs` sprawdza:
- dokładność czasu GIF;
- normalną, odwrotną i ping-pongową kolejność;
- wspólną paletę oraz zarezerwowany indeks alfa;
- mapowanie kolorów z ditheringiem i bez;
- nagłówek GIF89a, przezroczyste tło i znacznik końca.

Testy Node są uruchamiane przez `npm test`. Sam wynik CI nie zastępuje testu w prawdziwej przeglądarce ani oceny właściciela.

## Warunki dalszego rozwoju

1. Potwierdzić działanie importu, podglądu i eksportu w przeglądarce na syntetycznych PNG.
2. Zrobić niezależny odtworzeniowy odczyt wyeksportowanego GIF i sprawdzić liczbę klatek, czas, przezroczystość oraz kolejność.
3. Ocenić jakość na rzeczywistym turnaroundzie 3D i dużym zestawie klatek.
4. Zmierzyć pamięć, anulowanie, zachowanie po błędnym pliku oraz telefon.
5. Dopiero potem porównać jakość i pamięć z drugim enkoderem; nie awansować `gifenc` do fundamentu tylko dlatego, że pierwszy eksport działa.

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
