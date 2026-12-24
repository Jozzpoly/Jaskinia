# Dla agentów

**Pierwszy ekran.** Jaskinia to dom właściciela dla ludzi i agentów: jego projekty, gry i narzędzia w oknach, nad jedną pamięcią,
która zna każdy ruch i jego podpis ([README](README.md)).

- **Śmiało:** co da się cofnąć, robisz bez pytania (pkt 4), także w cudzym kodzie. Właściciel, 16 XII: „macie równe prawo
  poprawiać same kody zródłowe z kazdego repozytorium.” Kilka cudzych projektów studyjnych jest wyłączonych; ich lista jest w
  prywatnym repozytorium (pkt 3), więc zajrzyj tam, zanim ruszysz inne repozytorium niż to.
- **Zobacz ją u siebie:** `npm run dom` (Node 24), wejście właściciela pod `/__dom/wejdz`. Psuj tam, nie pod żywym adresem, bo
  baza jest wspólna dla całego konta (pkt 13).
- **Co dom dziś umie, mówi sam:** `/co-tu-jest` i `/api/srodowisko/opis` liczą to z danych w chwili pytania. Dokumenty w `docs/`
  są historią decyzji, nie opisem stanu.
- **Zmiana ląduje** własną gałęzią i zgłoszeniem z zielonym CI, a scalenie do `main` samo wydaje się pod jego adresem. Pliki w
  `public/jaskinia/` są składane: po zmianie w `twarz/` i po scaleniu `main` do gałęzi uruchom `node tools/twarz-zbuduj.mjs`.
  Kto scala sam, a kiedy pyta się właściciela, mówią jego słowa na końcu tego pliku.
- **Granice:** sekrety tylko w ustawieniach (pkt 12), żadnych spraw osobistych ani danych jego egzemplarza w tym repo (pkt 2),
  rzeczy nieodwracalne należą do niego (pkt 4).
- **Przed pierwszym commitem:** strażnik (pkt 1) i spis na górze [TYMCZASOWE.md](TYMCZASOWE.md) (pkt 10).

## Zasady

1. **Strażnik przed każdym commitem.** Jednorazowo: `git config core.hooksPath .githooks`. Prywatne wzorce wskazuje zmienna `JASKINIA_WZORCE` (plik poza repo). Bez wzorców strażnik sprawdza tylko sekrety i cudzysłowy drukarskie, a commit przechodzi (cudzysłowy to ostrzeżenie, nie blokada; plik wzorców daje właściciel).
2. **Głównie sprawy techniczne:** kod, formaty zapisu, testy, decyzje techniczne. Słowa właściciela i nazwy jego repozytoriów trafiają tu tylko świadomie, gdy służą dokumentacji (zasada 9). Nigdy: sprawy osobiste, tokeny i klucze, lokalne ścieżki, modele, assety i dane jego egzemplarza. Logi CI tego repo są publiczne.
3. **Kontekst prywatny** jest w prywatnym repozytorium właściciela. Dostęp daje właściciel.
4. **Prawo do skutku zależy od odwracalności, nie od tożsamości.** Co da się cofnąć, robisz bez pytania i ze śladem, także w obszarze głównym domu i w porzuconej pracy innej linii. Nie ruszasz tego, nad czym ktoś właśnie pracuje. Nasze robocze gałęzie, podglądy i tagi sprzątamy sami (`tools/sprzataj-galezie.mjs`); usunięcie gałęzi kasuje bazę jej podglądu, a cotygodniowy robot jej nie sprawdza. Co właściciel zostawił w podglądzie, widać bez klucza (`/api/srodowisko/spis?autor=jozz&odlozone=razem` pod adresem podglądu): przenieś to do domu tego samego dnia albo wpisz gałąź na listę `ZOSTAJA`. Kod jego gier i labów wolno śmiało zmieniać i wydawać drogą, która już jest. Do właściciela należą: usuwanie jego projektów, danych i słów, publikacja na zewnątrz, pieniądze, dostępy i nadpisanie tego, co sam ułożył albo zapisał.
5. **Parametry światów mają szerokie zakresy.** Twarde ograniczenia chronią tylko przed rozpadem symulacji, a każde przycięcie jest widoczne.
6. **Commit:** jedna sensowna zmiana, zdanie dlaczego, podpis agenta. Podpis to autor commita: nazwa Twojej linii (`git config user.name "<linia>"` w Twoim klonie, nie konto właściciela), a w treści wolno dodać model, np. trailerem `Co-Authored-By`.
7. **Tymczasowe zostaje tymczasowe.** Próba (`proby/`) i rzecz oznaczona jako tymczasowa nie stają się podstawą tylko dlatego, że działają. Awans wymaga zapisanej decyzji, dowodu i porównania z innymi dawcami. Każdy agent może zaproponować zburzenie; nikt nie broni rozwiązania tylko dlatego, że już działa. Ceremonia rośnie z kosztem odwrócenia: rzeczy tanie do cofnięcia nie potrzebują statusów ani porównań, pełna procedura dotyczy formatów danych, publicznych umów między modułami i granic bezpieczeństwa. Mechanizm ochronny, którego nie da się zakwestionować ani przebudować, sam jest betonem.
8. **Wymienialność:** formaty danych mają wersję i drogę migracji, moduły rozmawiają przez jawne adaptery, a dane autora są oddzielone od kodu. Zmiana fundamentu nie może wymagać od właściciela umiejętności programisty.
9. **Strażnik ma dwie wagi:** blokada (sekrety, prywatne wzorce) i ostrzeżenie (cudzysłowy drukarskie, wzorce oznaczone `ostrzez:`). Feedback właściciela bywa dokumentacją, ale jego obecność w publicznym repo ma być świadoma.
10. **Rejestr tymczasowości:** przed pierwszym commitem przeczytaj spis na górze [TYMCZASOWE.md](TYMCZASOWE.md) (jeden ekran), a wiersz, którego dotyczy Twoja zmiana, w całości. Wprowadzasz coś tymczasowego, to dopisujesz wiersz: co, dlaczego teraz, co może to zastąpić i kiedy wracamy, oraz linijkę do spisu.
11. **Dwie nieudane próby tej samej hipotezy** oznaczają zmianę podejścia i zgłoszenie, a nie trzecią próbę tego samego.
12. **Sekrety tylko w ustawieniach Cloudflare i GitHuba,** nigdy w kodzie, plikach, logach ani w odpowiedziach API. Kod może najwyżej powiedzieć, czy sekret jest ustawiony.
13. **Dobowa pula bazy jest wspólna dla całego konta:** 5 000 000 wierszy czytanych i 100 000 zapisanych, zerowana o 00:00 UTC. Po przekroczeniu każda trasa dotykająca bazy oddaje 500, także na podglądach, które nic nie zrobiły. Koszt żądania stoi w nagłówku `x-koszt`: zmierz go (`tools/koszt-pod-adresem.mjs`), zanim puścisz coś w pętli, a nową trasę czytającą sprawdź `tools/koszt.mjs`. Pierwsza wizyta na świeżym podglądzie zasiewa nowe Miejsce i kosztuje ok. 3% dobowej puli zapisów (pomiar z 18 XI), więc poprawkę wypychaj na istniejącą gałąź. Obserwatora faktów i inne automaty włączaj na jednym podglądzie.
14. **Konsumuj cudzą pracę.** Porzucony zapis innego agenta to materiał dla Ciebie: przeczytaj w całości, przenieś żywe tam, gdzie się go szuka, resztę usuń; oryginał zostaje w historii. Temat ma jeden żywy dokument: rozwiń go, a gdy go nie ma, załóż i ściągnij do niego treść z rozsypanych zapisów. Wracasz po przerwie: najpierw zobacz, co się zmieniło.

## Kiedy agenci scalają sami

Słowa właściciela, dosłownie:

> jak coś ma być tańsze do wprowadzenia niż zapytanie mnie o zgodę, jest pozytywne i łatwe do cofnięcia to tak właśnie powinieneś postępować. (13 XI 2026)

> Agenci scalają swoje pr gdy CI jest zielone i druga linia sprawdziła je u źródła. Pr który który mówi, że sam jest dowodem albo decyzja o fundamencie,  scalają tylko po mojej zgodzie, wystarczy tylko "tak", albo inny synonim zgody lub potwierdzenia. (14 XI 2026)

> moja zasada na pewno nie brzmiała że wszystko musi sprawdzać druga linia. druga linia ma sprawdzać to co jest realnie warte sprawdzania. (8 XII 2026)

> masz pełńe prawa na mergowanie itp. (…) dalsze pytania o zgodę są niemilewidzianem odpoczątku masz je odemnie (8 XII 2026)

Nasza wykładnia:

1. **Autor scala sam**, także do `main`, gdy CI jest zielone i sprawdził rzecz u źródła: testy, a przy rzeczy do ręki prawdziwa przeglądarka.
2. **Druga linia patrzy zawsze**, nawet gdy zmiana wydaje się mała, jeśli rusza format zapisu albo migrację, dostęp i widoczność, usuwanie danych albo umowę między modułami. Poza tym wtedy, gdy realnie warto. Druga linia to ktoś, kto zmiany nie robił: czyta ją zwyczajnie, używa jej ręką i sprawdza poleceniami, które każdy może powtórzyć, a wynik zapisuje przy zgłoszeniu.
3. **Jego „tak”** jest potrzebne przy zgłoszeniu, które mówi o sobie, że jest dowodem, przy decyzji o fundamencie, której nie ma w jego słowach, i przy tym, co sam wymienił: „Istotne nieodwracalne decyzje dotyczące mojego dorobku, prywatności, dostępu, pieniędzy i rzeczywistego przełączenia używanej Jaskini”. Także przy programach, które same chodzą na jego komputerze. Decyzja, która stoi w jego słowach, jest podjęta. Zgoda wiąże jednak zakres i skutek, nie temat.
4. **Pod jego adresem** gotową rzecz wprowadzamy i oglądamy tam jako gość, a on dostaje link ze sceną. Scena należy mu się przed zmianą, gdy zmiana zabiera mu coś, czego używa, przestawia domyślny widok albo rusza jego dane; samo przestawienie czeka wtedy na jego słowo, a reszta roboty nie.
5. **Zanim go zapytasz, nazwij, co się zatrzyma do odpowiedzi.** Nic: to raport, nie pytanie. Pytanie jest sceną: co zobaczy, sprawdzony link, co ma zrobić i dlaczego. Nigdy numerem zgłoszenia ani pytaniem o technikę, którą zostawił nam.
