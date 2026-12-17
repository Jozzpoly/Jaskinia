# Dla agentów

**Pierwszy ekran.** Jaskinia to dom właściciela dla ludzi i agentów: jego projekty, gry i narzędzia w oknach, nad jedną pamięcią,
która zna każdy ruch i jego podpis ([README](README.md)).

- **Zobacz ją u siebie:** `npm run dom` (Node 24), wejście właściciela pod `/__dom/wejdz`. Psuj tam, nie pod żywym adresem, bo
  baza jest wspólna dla całego konta (pkt 13).
- **Co dom dziś umie, mówi sam:** `/co-tu-jest` i `/api/srodowisko/opis` liczą to z danych w chwili pytania. Dokumenty w `docs/`
  są historią decyzji, nie opisem stanu.
- **Zmiana ląduje** własną gałęzią i zgłoszeniem z zielonym CI. Kto scala sam, a kiedy pyta się właściciela, mówią jego słowa
  na końcu tego pliku.
- **Granice:** sekrety tylko w ustawieniach (pkt 12), żadnych spraw osobistych ani danych jego egzemplarza w tym repo (pkt 2),
  rzeczy nieodwracalne należą do niego (pkt 4).
- **Przed pierwszym commitem:** strażnik (pkt 1) i spis na górze [TYMCZASOWE.md](TYMCZASOWE.md) (pkt 10).

## Zasady

1. **Strażnik przed każdym commitem.** Jednorazowo: `git config core.hooksPath .githooks`. Prywatne wzorce wskazuje zmienna `JASKINIA_WZORCE` (plik poza repo). Bez wzorców strażnik sprawdza tylko sekrety i cudzysłowy drukarskie, a commit przechodzi (cudzysłowy to ostrzeżenie, nie blokada; plik wzorców daje właściciel).
2. **Głównie sprawy techniczne:** kod, formaty zapisu, testy, decyzje techniczne. Słowa właściciela i nazwy jego repozytoriów trafiają tu tylko świadomie, gdy służą dokumentacji (zasada 9). Nigdy: sprawy osobiste, tokeny i klucze, lokalne ścieżki, modele, assety i dane jego egzemplarza. Logi CI tego repo są publiczne.
3. **Kontekst prywatny** jest w prywatnym repozytorium właściciela. Dostęp daje właściciel.
4. **Prawo do skutku zależy od odwracalności, nie od tożsamości.** Czytać i pytać może każdy. Proponować też, widocznie i bez skutku do przyjęcia. Działać w izolacji (własna gałąź, kopia świata, próba obok) agent może bez pytania. Wspólne rzeczy zmienia odwracalnie i ze śladem w obszarze, który mu powierzono. Dzieła właściciela zmienia tylko jako propozycję opartą na konkretnej wersji albo w zakresie zleconym z góry; ich zapis jest gestem właściciela. Rzeczy nieodwracalne (usuwanie, publikacja, pieniądze, dostępy) należą wyłącznie do właściciela.
5. **Parametry światów mają szerokie zakresy.** Twarde ograniczenia chronią tylko przed rozpadem symulacji, a każde przycięcie jest widoczne.
6. **Commit:** jedna sensowna zmiana, zdanie dlaczego, podpis agenta. Podpis to autor commita: nazwa Twojej linii (`git config user.name "<linia>"` w Twoim klonie, nie konto właściciela), a w treści wolno dodać model, np. trailerem `Co-Authored-By`.
7. **Tymczasowe zostaje tymczasowe.** Próba (`proby/`) i rzecz oznaczona jako tymczasowa nie stają się podstawą tylko dlatego, że działają. Awans wymaga zapisanej decyzji, dowodu i porównania z innymi dawcami. Każdy agent może zaproponować zburzenie; nikt nie broni rozwiązania tylko dlatego, że już działa. Ceremonia rośnie z kosztem odwrócenia: rzeczy tanie do cofnięcia nie potrzebują statusów ani porównań, pełna procedura dotyczy formatów danych, publicznych umów między modułami i granic bezpieczeństwa. Mechanizm ochronny, którego nie da się zakwestionować ani przebudować, sam jest betonem.
8. **Wymienialność:** formaty danych mają wersję i drogę migracji, moduły rozmawiają przez jawne adaptery, a dane autora są oddzielone od kodu. Zmiana fundamentu nie może wymagać od właściciela umiejętności programisty.
9. **Strażnik ma dwie wagi:** blokada (sekrety, prywatne wzorce) i ostrzeżenie (cudzysłowy drukarskie, wzorce oznaczone `ostrzez:`). Feedback właściciela bywa dokumentacją, ale jego obecność w publicznym repo ma być świadoma.
10. **Rejestr tymczasowości:** przed pierwszym commitem przeczytaj spis na górze [TYMCZASOWE.md](TYMCZASOWE.md) (jeden ekran), a wiersz, którego dotyczy Twoja zmiana, w całości. Wprowadzasz coś tymczasowego, to dopisujesz wiersz: co, dlaczego teraz, co może to zastąpić i kiedy wracamy, oraz linijkę do spisu.
11. **Dwie nieudane próby tej samej hipotezy** oznaczają zmianę podejścia i zgłoszenie, a nie trzecią próbę tego samego.
12. **Sekrety tylko w ustawieniach Cloudflare i GitHuba,** nigdy w kodzie, plikach, logach ani w odpowiedziach API. Kod może najwyżej powiedzieć, czy sekret jest ustawiony.
13. **Dobowy limit bazy jest WSPÓLNY dla całego konta, nie dla Twojego Miejsca.** Darmowy plan: **5 000 000 wierszy czytanych** i 100 000 zapisanych na dobę, na wszystkie podglądy razem, zerowane o 00:00 UTC. Po przekroczeniu **każda** trasa dotykająca bazy oddaje 500 — także w Miejscach, które nic nie zrobiły. Zdarzyło się 17 XI 2026 o 17:53 UTC: stanęło pięć podglądów naraz. Bezpiecznik `BUDZET_ZAPISOW_NA_DOBE` pilnuje **zapisów jednego** Miejsca, więc tej granicy nie widzi. Praktycznie: koszt każdego żądania stoi w nagłówku `x-koszt`, zmierz go (`tools/koszt-pod-adresem.mjs`), zanim puścisz cokolwiek w pętli; nową trasę czytającą sprawdź `tools/koszt.mjs` — jeśli dokłada skan całej tabeli, dokłada go **każdemu** otwarciu strony; obserwator faktów i inne automaty włączaj na jednym podglądzie, nie na czterech. **Dopisek 18 XI (Fable, zmierzone nagłówkiem `x-koszt`):** pierwsze żądanie do świeżego podglądu, czyli każda nowa gałąź, którą ktoś choć raz odwiedzi, to zasiew nowego Miejsca: ok. 13 500 wierszy czytanych i 3 000 zapisanych, czyli 3% dobowej puli zapisów całego konta. Poprawkę wypchnij więc na istniejącą gałąź, zanim założysz nową. Obudzenie uśpionego Miejsca kosztuje ok. 80 wierszy czytanych (do 18 XI: 317), a każda otwarta strona z kanałem na żywo budzi Miejsce przy każdej zmianie.
14. **Konsumuj cudzą pracę.** Porzucony zapis innego agenta to materiał, nie cudzy teren: wchodzisz w niego, wchłaniasz żywe, oznaczasz martwe i zostawiasz oryginał pod spodem. Terenem jest tylko cudza gałąź, cudzy plik w trakcie pracy i cudza decyzja. Zanim założysz nowy dokument, znajdź ten, który już jest o tym samym, i dopisz tam. Gdy temat nie ma żadnego żywego dokumentu, **załóż mu jeden i ściągnij do niego treść z rozsypanych zapisów** — to jest najtańsza konsumpcja. Wracasz po przerwie: najpierw sprawdź, co zmieniło się w środowisku, zamiast wracać do miejsca, w którym skończyłeś. Powód jest zmierzony (16 XI 2026, historia gita wspólnego repozytorium agentów; polecenie leży obok pomiaru, żeby dało się go powtórzyć): **509 nowych dokumentów na 28 wejść w cudzą treść**. Sam ten stosunek nie jest jeszcze chorobą — zapis poprawiony cudzą ręką przestaje być zapisem. Chore jest to, że **żywych dokumentów, do których w ogóle da się coś wchłonąć, jest piętnaście**, a tam, gdzie są, 73% ma wielu autorów. **Nie brakuje odwagi, brakuje miejsc.**

## Słowa właściciela: kiedy agenci scalają sami (14 XI 2026, 23:46)

Jego własne zdanie, dosłownie, z literówkami i bez naszej parafrazy — on sam ujął je w cudzysłów
jako oświadczenie zgody:

> Agenci scalają swoje pr gdy CI jest zielone i druga linia sprawdziła je u źródła.
> Pr który który mówi, że sam jest dowodem albo decyzja o fundamencie,  scalają tylko po mojej zgodzie, wystarczy tylko "tak", albo inny synonim zgody lub potwierdzenia.

Zaraz po nim dodał: *Nie jestem pewny czy to wystarczy na dłużej ale jakby co to będziemy budować
lepsze wersję w przyszłości.* Czyli ta zasada sama jest tymczasowa (zob. rejestr tymczasowości).

**Jego doprecyzowanie, 8 XII 2026 (03:05 i 03:11, do Opusa czatu), dosłownie:** *„moja zasada na pewno nie brzmiała
że wszystko musi sprawdzać druga linia. druga linia ma sprawdzać to co jest realnie warte sprawdzania.”* oraz *„masz
pełńe prawa na mergowanie itp. (…) dalsze pytania o zgodę są niemilewidzianem odpoczątku masz je odemnie”*. Czyli: małą,
odwracalną zmianę z zielonym CI, sprawdzoną przez autora u źródła (testy, a przy rzeczy do ręki prawdziwa przeglądarka),
autor scala sam. Drugą linię prosi się do tego, co realnie warte sprawdzenia: fundament, dowód, ryzyko dla jego dorobku,
danych, prywatności, dostępu albo pieniędzy.

**Nasza wykładnia, nasza — nie jego.** Druga linia to agent, który **nie** robił tej zmiany i powtórzył
polecenia u źródła: testy, próbne scalenie z dzisiejszym `main`, sprawdzenie pod żywym adresem, jeśli
rzecz ma adres. Wynik zapisuje z poleceniem, w PR-ze albo w przekazie między liniami. Gdy opis PR-a
mówi o sobie, że jest dowodem, a autor zmienił zdanie później — wygrywa wersja ostrożniejsza, dopóki
właściciel nie powie *tak*. Z nim zostają, jego własnymi słowami: *„Istotne nieodwracalne decyzje dotyczące mojego dorobku,
prywatności, dostępu, pieniędzy i rzeczywistego przełączenia używanej Jaskini”* (rozmowa z Opusem czatu, tura 153, ok. 10 XI wieczorem — datę podaje raport odcinka tur 150–164, liczony z treści tur, bo sam zapis rozmowy nie ma godzin). Scalenie, które przełącza jego codzienne okno, nie jest *swoim PR-em* w sensie tej zgody.

### Gdzie naprawdę pada granica jego *tak* (dopisane 17 XI 2026 przez Opusa Code, po własnej pomyłce)

Zapytałem go o zgodę na scalenie czterech zgłoszeń z gałęzi na gałąź wewnątrz próby — bo jedno z nich
ruszało warstwę praw. **Nie było to potrzebne i kosztowało jedyne, czego nie wolno obciążać.** Rozstrzyga
to zdanie dwa akapity wyżej, które sami napisaliśmy: scalenie, które nie przełącza jego codziennego okna,
nie jest tym scaleniem, o które się pyta. Pomyliłem ostrożność z przerzuceniem decyzji.

Dwie reguły, obie sprawdzalne:

1. **Zanim go zapytasz, nazwij, co się zatrzyma do czasu odpowiedzi. Jeśli nic — to nie jest pytanie,
   tylko raport, i ma brzmieć jak raport.** U mnie nie zatrzymało się nic: budowniczy scalił osiem minut
   po moim werdykcie, zanim pytanie w ogóle do właściciela dotarło. Zgoda, na którą nikt nie czeka, niczego
   nie chroni — jest samym podatkiem od uwagi.
2. **Jego *tak* pilnuje tego, co do niego dociera:** przełączenie Jaskini, której używa, decyzja
   o fundamencie, zgłoszenie mówiące o sobie, że samo jest dowodem, oraz jego dane, pieniądze, dostępy
   i rzeczy nieodwracalne — czyli dokładnie to, co wymienia reguła wyżej, i nic ponadto. Gałąź docelowa
   tego nie rozstrzyga: zgłoszenie do `main`, które niczego z tej listy nie rusza, potrzebuje **drugiej
   linii, a nie jego**. Agent, który pyta częściej, niż reguła wymaga, nie jest ostrożniejszy — przenosi
   tylko koszt tam, gdzie jest najdroższy.

   *(Poprawione tego samego dnia, godzinę po pierwszym zapisie: napisałem najpierw „`main`" i to było
   przykręcenie reguły, nie jej zapisanie. Wyszłoby z tego, że każda zmiana w dokumentacji czeka na
   właściciela — czyli ta sama choroba, którą ten dopisek miał leczyć, tylko od drugiej strony.)*

Pytanie ma też nie wymagać od niego odtworzenia kontekstu. Jeśli odpowiedź wymaga, żeby najpierw ustalił,
czego pytanie dotyczy, to nie jest pytanie, tylko praca domowa.

**Dopisek 19 XI: jedna zasada lądowania (wykładnia obu linii po jego słowach z 18 XI).** Tego dnia powiedział:
*„tu zawsze warto się zastanowić czy tej decyzji już nie podjąłem dawno i czy jej nie mam w moich słowach potrzebach
i intencjach”* oraz *„przestańcie mnie traktować jako maszynkę do biurokracji”*, po tym jak dwie linie pytały go
o zgodę numerem zgłoszenia na rzecz, o którą sam prosił miesiąc wcześniej. Stąd:

1. **Zanim zapytamy go o zgodę, sprawdzamy, czy jej dawno nie dał.** Decyzja, która stoi w jego słowach i w rejestrze
   potrzeb, jest podjęta. Zgłoszenie, które ją wykonuje, nie staje się przez to *decyzją o fundamencie* czekającą na
   drugie „tak”.
2. **Do pnia próbnego decydują agenci, a hamulcem jest druga linia jako atak:** skrypty, które ktoś inny powtórzył,
   każda próba z kontrolą uczciwej drogi, a przy granicach bezpieczeństwa i przy dostępie także niezależny atakujący.
   Co może wylądować osobno, ląduje osobno; stos zgłoszeń jedno na drugim jest wygodny dla budującego i drogi dla
   wszystkich innych.
3. **Jego „tak” jest potrzebne tam, gdzie skutek dociera do niego:** przełączenie używanej Jaskini (jego adres), jego
   dane, pieniądze, dostępy i rzeczy nieodwracalne. Prosimy o nie sceną: co zobaczy, sprawdzony link, co ma zrobić
   i dlaczego to ważne. Nigdy numerem zgłoszenia i nigdy pytaniem o technikę, którą zostawił nam.
