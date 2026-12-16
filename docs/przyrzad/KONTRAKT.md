# Kontrakt przyrządu w oknie Jaskini

**Status:** umowa robocza dla prób i narzędzi-gości. Nie oznacza, że wszystkie twarze Jaskini udostępniają wszystkie możliwości.

## Granica zaufania

Przyrząd działa w ramce `iframe`. Jaskinia przyjmuje jego wiadomości tylko wtedy, gdy `event.source` odpowiada ramce, którą sama otworzyła i nadal ma w rejestrze `LIVE`. Wiadomości gościa są przekazywane przez wspólnego gospodarza okna; przyrząd nie otrzymuje przez to dostępu do DOM, pamięci strony, sieci ani zapisu w Miejscu.

Piaskownica gościa nie dostaje `allow-downloads`. Nie należy dodawać tego uprawnienia tylko po to, aby pojedynczy przyrząd mógł zapisać wynik. Pobieranie pliku jest zdolnością gospodarza, uruchamianą wyraźnym gestem osoby korzystającej z Jaskini.

## Wiadomości

Wiadomości mają pole `jaskinia: 1` i pole `type`. Przyrząd może zgłosić `hello`, `state`, `signals`, `event` i `flag`. Gospodarz może odesłać `hi`, `look`, odpowiedzi `result` i inne jawnie obsługiwane zdarzenia. Wiadomości przyrządu są deklaracjami samego przyrządu; Jaskinia pokazuje je jako dane, nie wykonuje jako kod.

W `hi.umie` twarz wymienia zdolności, które udostępnia konkretnemu oknu. To deklaracja bieżącego gospodarza, nie kompletna lista możliwości całej Jaskini. Nowa funkcja nie jest użyteczna dla organu, dopóki nie pozna jej przez ten kontrakt. Obecna twarz próby ogłasza `look` i `export_file`.

## Odczyt i zapis

- `okno/2` udostępnia wybrane odczyty z Miejsca.
- `okno/3` może dodatkowo udostępnić wybrane ruchy, jeśli pozwalają na to prawa, klucz właściciela i konkretna twarz.
- Odpowiedź na żądanie ma postać `{ type: 'result', id, ok, data? , error? }`.
- `okno/3` nie oznacza automatycznie, że każda twarz pozwala pisać. Obecna twarz `/jaskinia/` ma `GOSC_PISZE = false`.

## Odczyt niezmiennego pliku: `read plik`

Twarz może jawnie włączyć odczyt przez `czytania: [..., 'plik']` i callback `czytajBajty`. Gospodarz ogłasza wtedy w `hi.umie` zdolność `read_file`. Nie jest to domyślna zdolność wszystkich okien.

Przyrząd najpierw odczytuje zwykłą rzecz `plik/1`, a potem prosi o dokładne bajty wskazane przez jej identyfikator i odcisk:

```js
window.parent.postMessage({
  jaskinia: 1,
  type: 'read',
  id: ++licznikZadan,
  what: 'plik',
  rzecz: plik.id,
  odcisk: plik.cechy.tresc,
}, '*');
```

Odpowiedź `result.data` niesie `{ rzecz, odcisk, typ, bajty: ArrayBuffer }`. Przyrząd może utworzyć z nich lokalny `Blob`; sieć, localStorage i DOM gospodarza pozostają niedostępne.

**Granica praw:** gospodarza endpoint odczytuje z nagłówkiem `X-Gosc`. Miejsce liczy widoczność jako słabszą z dwóch par oczu: organu i osoby, która go otworzyła. Klucz właściciela nie daje organowi dostępu do pliku, którego sam organ nie widzi. Identyfikator i odcisk muszą pasować do tej samej, niezmiennej rzeczy; zły albo niezgodny odcisk daje odmowę.

Ograniczenia próby:
- wyłącznie `plik/1` i dokładny odcisk 64 znaków szesnastkowych;
- maksymalnie 1 500 000 bajtów na plik;
- dozwolone typy wyłącznie z zamkniętej listy `plik/1` (fonty, obrazy rastrowe, audio i `application/octet-stream`);
- łącznie 12 MiB odczytanych plików na jedną załadowaną stronę Jaskini;
- bez dowolnych adresów, bez tokenu w iframe, bez zapisu i bez przyznawania sieci gościowi.

To jest odczyt materiału, nie zapis projektu ani jego historia. Nie zapewnia jeszcze katalogów, wielu plików naraz, strumieniowania, większych zasobów ani zapisu edycji do Miejsca.

## Wskazówka o zmianach: `changed`

Niektóre organy mogą zadeklarować w `hello.wants` zainteresowanie zmianami w Miejscu (obecnie `rzeczy`). Gdy ich okno jest widoczne, twarz może wysłać `changed` z numerem najnowszego aktu, najwyżej raz na minutę. Okno schowane dostaje sygnał po ponownym pokazaniu. To opt-in, gruby sygnał „coś się zmieniło”; organ musi sam odczytać różnicę i ustalić, czy ma znaczenie. Nie jest to semantyczna uwaga skierowana do właściwego mieszkańca ani budzenie uśpionego runtime'u.

## Eksport pliku: `export_file`

Przyrząd może poprosić gospodarza o przyjęcie lokalnie wytworzonego pliku:

```js
const blob = new Blob([wynik], { type: 'image/png' });
const id = ++licznikZadan;
window.parent.postMessage({
  jaskinia: 1, type: 'export_file', id, nazwa: 'render.png', blob,
}, '*');
```

Odpowiedź `result` potwierdza przyjęcie pliku do paska gospodarza albo podaje przyczynę odmowy. Blob nie wraca do przyrządu i nie jest zapisywany w Miejscu.

Bieżące ograniczenia próby:

- maksymalnie **64 MiB** na plik;
- najwyżej **jeden oczekujący plik** na stronę Jaskini; następny wymaga pobrania poprzedniego;
- nazwa jest oczyszczana z separatorów ścieżek, znaków sterujących i znaków kierunku tekstu; odrzucane są też końcowe kropki/spacje, nazwy urządzeń Windows i znane aktywne rozszerzenia;
- deklarowane typy MIME HTML, JavaScript, SVG, WebAssembly i podobne są odrzucane;
- **gospodarz nie analizuje sygnatur bajtów**: `Blob.type` jest deklaracją narzędzia, a nie dowodem formatu. Nie wolno używać tej kontroli jako skanera treści ani ufać rozszerzeniu przy imporcie;
- gospodarz tworzy przycisk „Pobierz”; dopiero kliknięcie użytkownika inicjuje pobranie;
- plik i sesja pozostają lokalne; nie ma zapisu do Miejsca ani wysyłania pliku do sieci.

To jest celowo wąski most. Nie jest jeszcze umową na wiele plików, katalogi, strumieniowanie, współdzielony projekt ani trwałe przechowywanie dużych źródeł. Te zdolności trzeba mierzyć osobno, zamiast rozszerzać tę wiadomość bez dowodów.

## Czego nie zakładać

- Rozszerzenie pliku nie jest dowodem jego formatu; przy imporcie należy rozpoznawać zawartość.
- `Blob` to wyjście do przekazania, nie źródło prawdy edytowalnego projektu.
- Nazwa i MIME są metadanymi podanymi przez nadawcę. Gospodarz je normalizuje i odrzuca znane niebezpieczne przypadki, ale nie dowodzi, jaki format zawierają bajty pliku.
- Wynik testu jednostkowego nie potwierdza działania w prawdziwej ramce, telefonie ani ergonomii ręki właściciela.
- Odmowa lub ograniczenie jednej twarzy nie musi oznaczać, że dana zdolność jest niemożliwa w całej Jaskini; najpierw ustal, gdzie leży granica i kto jest jej właścicielem.

## Plik źródłowy

Obecna implementacja gospodarza: [`public/gospodarz-okna.mjs`](../../public/gospodarz-okna.mjs).
Integracja narzędzi: [`twarz/jaskinia/52-przyrzady.js`](../../twarz/jaskinia/52-przyrzady.js).
Rejestr próby: [`TYMCZASOWE.md`](../../TYMCZASOWE.md).
