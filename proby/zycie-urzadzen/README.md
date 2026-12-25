# Życie na kilku urządzeniach

**Pytanie:** czy to, co Jozz ustawi, napisze albo usunie na jednym urządzeniu, stoi potem na wszystkich, także gdy w tym czasie druga karta albo telefon robi swoje, zasięg znika, a przeglądarkę ktoś zabija?

**Jak:** `swiat.mjs` bierze prawdziwe funkcje strony (wycięte z `twarz/jaskinia/`) i prawdziwy `twarz/stan-w-domu.mjs`, a udaje ekran, zegar, sieć i dom. `zycie.mjs` losuje ruchy ręki i pamięta, który był ostatni. Na końcu wszyscy wracają do sieci i wyrocznia patrzy, czy to stoi. Kilkadziesiąt żyć idzie z każdym `node --test`; więcej puszczasz ręką:

```
node proby/zycie-urzadzen/zycie.mjs notatki 1500
node proby/zycie-urzadzen/zycie.mjs ustawienia 400 1 skos,dwie
GLOSNO=1 node proby/zycie-urzadzen/zycie.mjs ustawienia 1 5350 dwie   # jedno życie krok po kroku
node proby/zycie-urzadzen/zycie.mjs notatki 300 1 "" ../inne-drzewo   # ta sama próba na innej wersji strony
```

**Wynik (25 XII 2026):** strona z ranka tego dnia (`49b8f60`) gubiła notatkę w 20 z 300 żyć: dwie karty na komputerze, a na telefonie coś się zapisało w tych samych kilku sekundach. Dwie przyczyny, obie w scalaniu z domem: karta brała wspólnego przodka, którego zapisała już druga karta, a jej stanu jeszcze nie znała; i brała przodka nowszego niż odpowiedź domu, na którą czekała. Po poprawce 0 z 1500.

Trzecie życie, `gosc`, to cudza przeglądarka: ktoś ustawia ją po swojemu, a potem wchodzi on w tej samej karcie, w nowej albo w dwóch naraz. Zanim wybór gościa sam mówił, czyj jest (`g`), szedł na jego urządzenia w 172 z 200 żyć, bo karty gościa zostawały otwarte; teraz w 0 z 1000.

**Granice:** nie ma tu pulpitów z okien (`twarz/pulpity-w-domu.mjs`), prawdziwej przeglądarki ani prawdziwego domu; te sprawdzają próby w `proby/reka/` (`stara-karta`, `ustawienia`, `nowe-urzadzenie`). Usunięta notatka wraca, gdy ktoś zmieniał ją w tym samym czasie na innym urządzeniu: to wybór, tekst jest ważniejszy niż usunięcie. Własny motyw wybrany na jednym urządzeniu i usunięty na drugim, które jeszcze o tym nie wiedziało, zostawia każde przy innym wyglądzie, aż do następnego wyboru.

**Kiedy to wyrzucić:** gdy stan przestanie chodzić całą rzeczą i każda notatka będzie w domu osobno.
